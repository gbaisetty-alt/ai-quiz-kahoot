import express from 'express';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { isAvatarId, randomAvatarId } from '../shared/avatars.js';
import { SAMPLE_QUIZ } from './sampleQuiz.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const PORT = Number(process.env.PORT) || 3001;
const HOST_GRACE_MS = 25_000;

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '500kb' }));
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.get('/api/sample-quiz', (req, res) => res.json(SAMPLE_QUIZ));
app.get('/api/ai/status', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    enabled: Boolean(process.env.OPENAI_API_KEY),
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  });
});

const AI_RATE_LIMIT = 5;
const AI_RATE_WINDOW_MS = 10 * 60_000;
const aiRequests = new Map();

function aiRateLimited(ip) {
  const now = Date.now();
  const recent = (aiRequests.get(ip) ?? []).filter((t) => now - t < AI_RATE_WINDOW_MS);
  if (recent.length >= AI_RATE_LIMIT) {
    aiRequests.set(ip, recent);
    return true;
  }
  recent.push(now);
  aiRequests.set(ip, recent);
  if (aiRequests.size > 500) {
    for (const [key, stamps] of aiRequests) {
      if (!stamps.some((t) => now - t < AI_RATE_WINDOW_MS)) aiRequests.delete(key);
    }
  }
  return false;
}

const AI_PROMPT = `You write multiple-choice quiz questions for a live classroom game.
Return ONLY a JSON object shaped like:
{"title":"Short quiz title","questions":[{"text":"question","options":["option A","option B","option C","option D"],"correctIndex":0,"timeLimit":20,"difficulty":"medium"}]}
Rules:
- Produce exactly the requested number of questions.
- Each question has exactly 4 plausible options and exactly one correct answer.
- correctIndex is the 0-based index of the correct option.
- timeLimit is a whole number between 10 and 30 seconds.
- Label every question with difficulty as easy, medium, or hard; use the requested difficulty as the baseline.
- Question text is under 200 characters. Options are under 80 characters and contain no "A)" or "1." prefixes.
- Questions must be factual, unambiguous, and age-appropriate.
- If source material is provided, base the questions on it and use its facts and terminology.`;

app.post('/api/ai/quiz', async (req, res) => {
  if (!process.env.OPENAI_API_KEY) {
    res.status(503).json({
      ok: false,
      error: 'AI generation is not configured yet. Add an OPENAI_API_KEY to the server.',
    });
    return;
  }
  const topic = cleanText(req.body?.topic, 120);
  if (!topic) {
    res.status(400).json({ ok: false, error: 'Add a topic for the AI to build questions around.' });
    return;
  }
  if (aiRateLimited(req.ip)) {
    res.status(429).json({
      ok: false,
      error: 'Too many AI requests. Wait a few minutes and try again.',
    });
    return;
  }
  const count = Math.min(15, Math.max(3, Math.round(Number(req.body?.count)) || 8));
  const difficulty = ['easy', 'medium', 'hard'].includes(req.body?.difficulty)
    ? req.body.difficulty
    : 'medium';
  const existing = Array.isArray(req.body?.existing)
    ? req.body.existing
        .map((question) => cleanText(question, 200))
        .filter(Boolean)
        .slice(0, 20)
    : [];
  const source = cleanText(req.body?.source, 16_000);
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

  let upstream;
  try {
    upstream = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.7,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: AI_PROMPT },
          {
            role: 'user',
            content: `Topic: ${topic}\nQuestions: ${count}\nDifficulty: ${difficulty}${
              existing.length
                ? `\nDo not duplicate these questions already in the quiz:\n${existing
                    .map((question) => `- ${question}`)
                    .join('\n')}`
                : ''
            }${source ? `\n\nBase the questions on this source material:\n${source}` : ''}`,
          },
        ],
      }),
      signal: AbortSignal.timeout(45_000),
    });
  } catch (err) {
    console.error('[ai] request failed:', err?.message);
    res.status(502).json({ ok: false, error: 'Could not reach the AI service. Try again.' });
    return;
  }

  const body = await upstream.json().catch(() => null);
  if (!upstream.ok) {
    console.error('[ai]', upstream.status, body?.error?.message);
    let error = 'The AI service could not generate a quiz. Try again.';
    if (upstream.status === 401) {
      error = 'The OpenAI API key was rejected. Check OPENAI_API_KEY.';
    } else if (upstream.status === 429) {
      error = 'OpenAI is rate limiting requests right now. Try again shortly.';
    } else if (body?.error?.code === 'model_not_found') {
      error = `The model "${model}" is unavailable for this key. Set OPENAI_MODEL to a model you can use.`;
    }
    res.status(502).json({ ok: false, error });
    return;
  }

  let draft = null;
  try {
    draft = JSON.parse(body?.choices?.[0]?.message?.content ?? '');
  } catch {
    draft = null;
  }
  if (!draft) {
    res.status(502).json({ ok: false, error: 'The AI returned a malformed quiz. Try again.' });
    return;
  }
  try {
    res.json({ ok: true, quiz: normalizeQuiz(draft) });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: `The AI returned an invalid quiz: ${err.message} Try again.`,
    });
  }
});

if (existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res) => res.sendFile(path.join(DIST_DIR, 'index.html')));
}

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: true, methods: ['GET', 'POST'] },
});

/** @type {Map<string, Room>} */
const rooms = new Map();

function newError(message) {
  const err = new Error(message);
  err.expose = true;
  return err;
}

function cleanText(value, max) {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function makePin() {
  let pin;
  do {
    pin = String(Math.floor(100000 + Math.random() * 900000));
  } while (rooms.has(pin));
  return pin;
}

function normalizeQuiz(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const title = cleanText(source.title, 80) || 'Untitled Quiz';
  if (!Array.isArray(source.questions) || source.questions.length === 0) {
    throw newError('Add at least one question before hosting.');
  }
  if (source.questions.length > 50) {
    throw newError('Quizzes can have at most 50 questions.');
  }
  const questions = source.questions.map((q, i) => {
    const text = cleanText(q?.text, 200);
    if (!text) throw newError(`Question ${i + 1} needs a question.`);
    const rawOptions = Array.isArray(q?.options) ? q.options : [];
    if (rawOptions.length !== 4) {
      throw newError(`Question ${i + 1} needs exactly 4 answer options.`);
    }
    const options = rawOptions.map((opt) => cleanText(opt, 80));
    if (options.some((opt) => !opt)) {
      throw newError(`Question ${i + 1} has an empty answer option.`);
    }
    if (!Number.isInteger(q?.correctIndex) || q.correctIndex < 0 || q.correctIndex > 3) {
      throw newError(`Question ${i + 1} needs a correct answer selected.`);
    }
    const seconds = Number(q?.timeLimit);
    const timeLimit = Number.isFinite(seconds) ? Math.min(60, Math.max(10, Math.round(seconds))) : 20;
    const level = ['easy', 'medium', 'hard'].includes(q?.difficulty) ? q.difficulty : undefined;
    return { text, options, correctIndex: q.correctIndex, timeLimit, ...(level ? { difficulty: level } : {}) };
  });
  return { title, questions };
}

function activePlayers(room) {
  return [...room.players.values()].filter((p) => p.connected);
}

function publicPlayers(room) {
  return [...room.players.values()]
    .map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      score: p.score,
      connected: p.connected,
    }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

function answerCount(room) {
  return { answered: room.answers.size, total: activePlayers(room).length };
}

function destroyRoom(room) {
  clearTimeout(room.timer);
  clearTimeout(room.revealTimer);
  clearTimeout(room.hostGraceTimer);
  rooms.delete(room.pin);
}

function closeRoom(room, reason) {
  io.to(room.pin).emit('game:closed', { reason });
  destroyRoom(room);
  io.in(room.pin).socketsLeave(room.pin);
}

function questionPayload(room) {
  const q = room.quiz.questions[room.index];
  return {
    index: room.index,
    total: room.quiz.questions.length,
    question: q.text,
    options: q.options,
    timeLimit: q.timeLimit,
    difficulty: q.difficulty,
    endsAt: room.questionEndsAt,
    serverNow: Date.now(),
    answered: room.answers.size,
    playerCount: activePlayers(room).length,
  };
}

function startQuestion(room) {
  room.index += 1;
  const q = room.quiz.questions[room.index];
  if (!q) return;
  room.status = 'question';
  room.answers = new Map();
  room.questionStartedAt = Date.now();
  room.questionEndsAt = room.questionStartedAt + q.timeLimit * 1000;
  const payload = questionPayload(room);
  room.lastEvent = { type: 'question', payload };
  io.to(room.pin).emit('game:question', payload);
  clearTimeout(room.timer);
  room.timer = setTimeout(() => endQuestion(room, 'timeout'), q.timeLimit * 1000 + 120);
}

function maybeEndEarly(room) {
  if (room.status !== 'question') return;
  const players = activePlayers(room);
  if (players.length > 0 && players.every((p) => room.answers.has(p.id))) {
    clearTimeout(room.timer);
    clearTimeout(room.revealTimer);
    room.revealTimer = setTimeout(() => endQuestion(room, 'all-answered'), 400);
  }
}

function endQuestion(room, reason) {
  if (room.status !== 'question') return;
  clearTimeout(room.timer);
  room.status = 'reveal';
  const q = room.quiz.questions[room.index];
  const counts = [0, 0, 0, 0];
  const results = [];
  for (const player of room.players.values()) {
    const ans = room.answers.get(player.id);
    if (ans) counts[ans.choice] += 1;
    results.push({
      id: player.id,
      name: player.name,
      avatar: player.avatar,
      connected: player.connected,
      choice: ans ? ans.choice : null,
      correct: Boolean(ans?.correct),
      points: ans?.points ?? 0,
      score: player.score,
    });
  }
  const payload = {
    index: room.index,
    total: room.quiz.questions.length,
    question: q.text,
    options: q.options,
    correctIndex: q.correctIndex,
    counts,
    results: results.sort((a, b) => b.score - a.score),
    reason,
  };
  room.lastEvent = { type: 'reveal', payload };
  io.to(room.pin).emit('game:reveal', payload);
  io.to(room.pin).emit('room:players', publicPlayers(room));
}

function sendLeaderboard(room) {
  room.status = 'leaderboard';
  const payload = {
    index: room.index,
    total: room.quiz.questions.length,
    leaderboard: publicPlayers(room),
  };
  room.lastEvent = { type: 'leaderboard', payload };
  io.to(room.pin).emit('game:leaderboard', payload);
}

function sendPodium(room) {
  room.status = 'podium';
  const payload = {
    total: room.quiz.questions.length,
    leaderboard: publicPlayers(room),
  };
  room.lastEvent = { type: 'podium', payload };
  io.to(room.pin).emit('game:podium', payload);
}

function detachPlayerSocket(socket) {
  const pin = socket.data.playerPin;
  if (!pin) return;
  const room = rooms.get(pin);
  if (room) {
    const player = room.players.get(socket.data.playerId);
    if (player && player.socketId === socket.id) {
      if (room.status === 'lobby') room.players.delete(player.id);
      else {
        player.connected = false;
        player.socketId = null;
      }
      io.to(room.pin).emit('room:players', publicPlayers(room));
      io.to(room.pin).emit('game:answerCount', answerCount(room));
      maybeEndEarly(room);
    }
  }
  socket.leave(pin);
  delete socket.data.playerPin;
  delete socket.data.playerId;
}

function createRoom(socket, quiz) {
  const pin = makePin();
  const room = {
    pin,
    hostToken: randomUUID(),
    hostId: socket.id,
    quiz,
    status: 'lobby',
    index: -1,
    players: new Map(),
    answers: new Map(),
    questionStartedAt: 0,
    questionEndsAt: 0,
    timer: null,
    revealTimer: null,
    hostGraceTimer: null,
    lastEvent: null,
    createdAt: Date.now(),
  };
  rooms.set(pin, room);
  return room;
}

/** @type {Map<string, Duel>} */
const duels = new Map();

const DUEL_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const DUEL_REVEAL_MS = 1_800;
const DUEL_GRACE_MS = 20_000;
const DUEL_REMATCH_WINDOW_MS = 60_000;

function makeDuelCode() {
  let code;
  do {
    code = Array.from(
      { length: 5 },
      () => DUEL_CODE_ALPHABET[Math.floor(Math.random() * DUEL_CODE_ALPHABET.length)],
    ).join('');
  } while (duels.has(code));
  return code;
}

function normalizeDuelQuestions(raw) {
  const list = Array.isArray(raw) ? raw : [];
  if (list.length === 0) throw newError('A duel needs at least one question.');
  if (list.length > 20) throw newError('A duel can have at most 20 questions.');
  return list.map((q, i) => {
    const text = cleanText(q?.text, 200);
    if (!text) throw newError(`Question ${i + 1} needs a question.`);
    const rawOptions = Array.isArray(q?.options) ? q.options : [];
    if (rawOptions.length !== 4) {
      throw newError(`Question ${i + 1} needs exactly 4 answer options.`);
    }
    const options = rawOptions.map((opt) => cleanText(opt, 80));
    if (options.some((opt) => !opt)) {
      throw newError(`Question ${i + 1} has an empty answer option.`);
    }
    if (!Number.isInteger(q?.correctIndex) || q.correctIndex < 0 || q.correctIndex > 3) {
      throw newError(`Question ${i + 1} needs a correct answer selected.`);
    }
    const seconds = Number(q?.timeLimit);
    const timeLimit = Number.isFinite(seconds)
      ? Math.min(60, Math.max(5, Math.round(seconds)))
      : 15;
    return { text, options, correctIndex: q.correctIndex, timeLimit };
  });
}

function duelRoster(duel) {
  return [...duel.players.values()];
}

function duelStatePayload(duel) {
  const q = duel.questions[duel.index];
  return {
    code: duel.code,
    index: duel.index,
    total: duel.questions.length,
    question: q?.text ?? '',
    options: q?.options ?? [],
    timeLimit: q?.timeLimit ?? 0,
    endsAt: duel.questionEndsAt,
    matchEndsAt: duel.matchEndsAt,
    serverNow: Date.now(),
    players: duelRoster(duel).map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      score: p.score,
      connected: p.connected,
      answered: duel.answers.has(p.id),
    })),
  };
}

function clearDuelTimers(duel) {
  clearTimeout(duel.timer);
  clearTimeout(duel.revealTimer);
  clearTimeout(duel.matchTimer);
  clearTimeout(duel.graceTimer);
  clearTimeout(duel.deleteTimer);
}

function endDuel(duel, reason) {
  if (duel.status === 'ended') return;
  clearDuelTimers(duel);
  duel.status = 'ended';
  duel.endedAt = Date.now();
  const roster = duelRoster(duel);
  const [first, second] = roster;
  let winner = 'draw';
  if (first && second) {
    winner = first.score > second.score ? 'a' : second.score > first.score ? 'b' : 'draw';
  } else if (first) {
    winner = 'a';
  } else if (second) {
    winner = 'b';
  }
  io.to(duel.code).emit('duel:end', {
    code: duel.code,
    reason,
    winner,
    players: roster.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      score: p.score,
      connected: p.connected,
    })),
  });
  duel.deleteTimer = setTimeout(() => {
    if (duels.get(duel.code) === duel) duels.delete(duel.code);
  }, DUEL_REMATCH_WINDOW_MS);
}

function startDuelQuestion(duel) {
  duel.index += 1;
  const q = duel.questions[duel.index];
  if (!q) return endDuel(duel, 'finished');
  duel.status = 'question';
  duel.answers = new Map();
  duel.questionStartedAt = Date.now();
  duel.questionEndsAt = duel.questionStartedAt + q.timeLimit * 1000;
  io.to(duel.code).emit('duel:state', duelStatePayload(duel));
  clearTimeout(duel.timer);
  duel.timer = setTimeout(() => revealDuelQuestion(duel, 'timeout'), q.timeLimit * 1000 + 150);
}

function revealDuelQuestion(duel, reason) {
  if (duel.status !== 'question') return;
  clearTimeout(duel.timer);
  duel.status = 'reveal';
  const q = duel.questions[duel.index];
  io.to(duel.code).emit('duel:reveal', {
    code: duel.code,
    index: duel.index,
    total: duel.questions.length,
    question: q.text,
    options: q.options,
    correctIndex: q.correctIndex,
    reason,
    matchEndsAt: duel.matchEndsAt,
    players: duelRoster(duel).map((p) => {
      const ans = duel.answers.get(p.id);
      return {
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        score: p.score,
        choice: ans ? ans.choice : null,
        correct: Boolean(ans?.correct),
        points: ans?.points ?? 0,
      };
    }),
  });
  clearTimeout(duel.revealTimer);
  duel.revealTimer = setTimeout(() => {
    if (duels.get(duel.code) !== duel) return;
    if (duel.index + 1 >= duel.questions.length) endDuel(duel, 'finished');
    else startDuelQuestion(duel);
  }, DUEL_REVEAL_MS);
}

function beginDuel(duel) {
  duel.status = 'question';
  duel.index = -1;
  duel.startedAt = Date.now();
  const matchMs = duel.questions.reduce((sum, q) => sum + q.timeLimit * 1000, 0);
  duel.matchEndsAt = duel.startedAt + matchMs;
  clearTimeout(duel.matchTimer);
  duel.matchTimer = setTimeout(() => {
    if (duels.get(duel.code) === duel) endDuel(duel, 'time-up');
  }, matchMs + 200);
  startDuelQuestion(duel);
}

function detachDuelSocket(socket) {
  const code = socket.data.duelCode;
  if (!code) return;
  const duel = duels.get(code);
  if (duel) {
    const player = duel.players.get(socket.data.duelPlayerId);
    if (player && player.socketId === socket.id) {
      player.connected = false;
      player.socketId = null;
      io.to(code).emit('duel:state', duelStatePayload(duel));
      if (duel.status !== 'ended') {
        clearTimeout(duel.graceTimer);
        duel.graceTimer = setTimeout(() => {
          if (duels.get(code) === duel) endDuel(duel, 'opponent-left');
        }, DUEL_GRACE_MS);
      }
    }
  }
  socket.leave(code);
  delete socket.data.duelCode;
  delete socket.data.duelPlayerId;
}

io.on('connection', (socket) => {
  socket.on('host:create', (payload, ack) => {
    if (typeof ack !== 'function') return;
    try {
      const existingPin = socket.data.hostPin;
      const existingRoom = existingPin ? rooms.get(existingPin) : null;
      if (existingRoom && existingRoom.hostId === socket.id) {
        closeRoom(existingRoom, 'host-started-new-game');
      }
      delete socket.data.hostPin;
      const quiz = normalizeQuiz(payload?.quiz ?? payload);
      const room = createRoom(socket, quiz);
      socket.join(room.pin);
      socket.data.hostPin = room.pin;
      ack({
        ok: true,
        pin: room.pin,
        hostToken: room.hostToken,
        quizTitle: quiz.title,
        questionCount: quiz.questions.length,
      });
    } catch (err) {
      ack({ ok: false, error: err.expose ? err.message : 'Could not create the quiz.' });
    }
  });

  socket.on('host:rejoin', (payload, ack) => {
    if (typeof ack !== 'function') return;
    const pin = cleanText(payload?.pin, 6);
    const room = rooms.get(pin);
    if (!room || !payload?.hostToken || room.hostToken !== payload.hostToken) {
      return ack({ ok: false, error: 'Host session not found. Start a new game.' });
    }
    clearTimeout(room.hostGraceTimer);
    room.hostGraceTimer = null;
    room.hostId = socket.id;
    socket.data.hostPin = room.pin;
    socket.join(room.pin);
    socket.to(room.pin).emit('game:hostBack');
    ack({
      ok: true,
      pin: room.pin,
      status: room.status,
      quizTitle: room.quiz.title,
      questionCount: room.quiz.questions.length,
      index: room.index,
      players: publicPlayers(room),
      lastEvent: room.lastEvent,
    });
  });

  socket.on('host:start', (ack) => {
    const room = rooms.get(socket.data.hostPin);
    if (!room || room.hostId !== socket.id) return ack?.({ ok: false, error: 'Host session expired.' });
    if (room.status !== 'lobby') return ack?.({ ok: false, error: 'The game has already started.' });
    if (activePlayers(room).length === 0) return ack?.({ ok: false, error: 'Wait for at least one player to join.' });
    startQuestion(room);
    ack?.({ ok: true });
  });

  socket.on('host:next', (ack) => {
    const room = rooms.get(socket.data.hostPin);
    if (!room || room.hostId !== socket.id) return ack?.({ ok: false, error: 'Host session expired.' });
    if (room.status !== 'reveal') return ack?.({ ok: false, error: 'Not ready for the next step.' });
    if (room.index + 1 >= room.quiz.questions.length) sendPodium(room);
    else sendLeaderboard(room);
    ack?.({ ok: true });
  });

  socket.on('host:continue', (ack) => {
    const room = rooms.get(socket.data.hostPin);
    if (!room || room.hostId !== socket.id) return ack?.({ ok: false, error: 'Host session expired.' });
    if (room.status !== 'leaderboard') return ack?.({ ok: false, error: 'Not ready for the next question.' });
    startQuestion(room);
    ack?.({ ok: true });
  });

  socket.on('host:leave', () => {
    const room = rooms.get(socket.data.hostPin);
    if (!room || room.hostId !== socket.id) return;
    clearTimeout(room.hostGraceTimer);
    room.hostGraceTimer = setTimeout(() => {
      if (!rooms.has(room.pin)) return;
      closeRoom(room, 'host-left');
    }, 2500);
  });

  socket.on('host:end', (ack) => {
    const room = rooms.get(socket.data.hostPin);
    if (!room || room.hostId !== socket.id) {
      return ack?.({ ok: false, error: 'Host session expired.' });
    }
    closeRoom(room, 'host-ended');
    delete socket.data.hostPin;
    ack?.({ ok: true });
  });

  socket.on('player:join', (payload, ack) => {
    if (typeof ack !== 'function') return;
    const pin = cleanText(payload?.pin, 6);
    const room = rooms.get(pin);
    if (!room) return ack({ ok: false, error: 'No game found with that PIN.' });
    if (room.status !== 'lobby') return ack({ ok: false, error: 'That game is already in progress.' });
    if (socket.data.playerPin) detachPlayerSocket(socket);
    const name = cleanText(payload?.name, 16);
    if (!name) return ack({ ok: false, error: 'Pick a nickname to join.' });
    const taken = [...room.players.values()].some(
      (p) => p.connected && p.name.toLowerCase() === name.toLowerCase(),
    );
    if (taken) return ack({ ok: false, error: 'That nickname is taken. Try another.' });
    if (room.players.size >= 200) return ack({ ok: false, error: 'This room is full.' });

    const player = {
      id: randomUUID(),
      name,
      avatar: isAvatarId(payload?.avatar) ? payload.avatar : randomAvatarId(),
      score: 0,
      connected: true,
      socketId: socket.id,
      joinedAt: Date.now(),
    };
    room.players.set(player.id, player);
    socket.data.playerPin = room.pin;
    socket.data.playerId = player.id;
    socket.join(room.pin);
    ack({
      ok: true,
      playerId: player.id,
      name,
      avatar: player.avatar,
      pin: room.pin,
      quizTitle: room.quiz.title,
    });
    io.to(room.pin).emit('room:players', publicPlayers(room));
  });

  socket.on('player:rejoin', (payload, ack) => {
    if (typeof ack !== 'function') return;
    const pin = cleanText(payload?.pin, 6);
    const room = rooms.get(pin);
    if (!room) return ack({ ok: false, error: 'That game has ended.' });
    const player = room.players.get(String(payload?.playerId ?? ''));
    if (!player) return ack({ ok: false, error: 'Your spot in this game is gone.' });

    const previousSocket = player.socketId;
    player.socketId = socket.id;
    player.connected = true;
    socket.data.playerPin = room.pin;
    socket.data.playerId = player.id;
    socket.join(room.pin);
    if (previousSocket && previousSocket !== socket.id) {
      io.in(previousSocket).socketsLeave(room.pin);
    }
    const answered = room.answers.get(player.id);
    ack({
      ok: true,
      pin: room.pin,
      quizTitle: room.quiz.title,
      questionCount: room.quiz.questions.length,
      status: room.status,
      index: room.index,
      player: {
        id: player.id,
        name: player.name,
        avatar: player.avatar,
        score: player.score,
      },
      lastEvent: room.lastEvent,
      answeredChoice: answered ? answered.choice : null,
      answerCount: answerCount(room),
    });
    io.to(room.pin).emit('room:players', publicPlayers(room));
    io.to(room.pin).emit('game:answerCount', answerCount(room));
  });

  socket.on('player:answer', (payload, ack) => {
    if (typeof ack !== 'function') return;
    const room = rooms.get(socket.data.playerPin);
    if (!room) return ack({ ok: false, error: 'Game not found.' });
    const player = room.players.get(socket.data.playerId);
    if (!player) return ack({ ok: false, error: 'You are not in this game.' });
    if (room.status !== 'question') return ack({ ok: false, error: 'Answers are closed.' });
    if (room.answers.has(player.id)) return ack({ ok: false, error: 'You already answered.' });
    const choice = payload?.choice;
    if (!Number.isInteger(choice) || choice < 0 || choice > 3) {
      return ack({ ok: false, error: 'Invalid answer.' });
    }
    const now = Date.now();
    if (now > room.questionEndsAt + 250) return ack({ ok: false, error: 'Too late!' });

    const q = room.quiz.questions[room.index];
    const correct = choice === q.correctIndex;
    const remaining = Math.max(0, room.questionEndsAt - now);
    const points = correct ? Math.round(1000 * (remaining / (q.timeLimit * 1000))) : 0;
    room.answers.set(player.id, { choice, correct, points });
    player.score += points;
    ack({ ok: true, choice });
    io.to(room.pin).emit('game:answerCount', answerCount(room));
    maybeEndEarly(room);
  });

  socket.on('player:leave', () => {
    detachPlayerSocket(socket);
  });

  socket.on('duel:create', (payload, ack) => {
    if (typeof ack !== 'function') return;
    try {
      const name = cleanText(payload?.name, 16);
      if (!name) return ack({ ok: false, error: 'Pick a nickname to duel with.' });
      const questions = normalizeDuelQuestions(payload?.questions);
      if (socket.data.duelCode) detachDuelSocket(socket);
      const code = makeDuelCode();
      const duel = {
        code,
        questions,
        status: 'lobby',
        index: -1,
        players: new Map(),
        answers: new Map(),
        startedAt: 0,
        questionStartedAt: 0,
        questionEndsAt: 0,
        matchEndsAt: 0,
        endedAt: 0,
        timer: null,
        revealTimer: null,
        matchTimer: null,
        graceTimer: null,
        deleteTimer: null,
        createdAt: Date.now(),
      };
      const player = {
        id: randomUUID(),
        name,
        avatar: isAvatarId(payload?.avatar) ? payload.avatar : randomAvatarId(),
        score: 0,
        connected: true,
        socketId: socket.id,
      };
      duel.players.set(player.id, player);
      duels.set(code, duel);
      socket.join(code);
      socket.data.duelCode = code;
      socket.data.duelPlayerId = player.id;
      ack({
        ok: true,
        code,
        playerId: player.id,
        name: player.name,
        avatar: player.avatar,
        questionCount: questions.length,
      });
    } catch (err) {
      ack({ ok: false, error: err.expose ? err.message : 'Could not start the duel.' });
    }
  });

  socket.on('duel:join', (payload, ack) => {
    if (typeof ack !== 'function') return;
    const code = cleanText(payload?.code, 5).toUpperCase();
    const duel = duels.get(code);
    if (!duel) return ack({ ok: false, error: 'No duel found with that code.' });
    if (duel.status !== 'lobby') {
      return ack({ ok: false, error: 'That duel has already started.' });
    }
    if (duel.players.size >= 2) return ack({ ok: false, error: 'That duel is full.' });
    const name = cleanText(payload?.name, 16);
    if (!name) return ack({ ok: false, error: 'Pick a nickname to join.' });
    const taken = [...duel.players.values()].some(
      (p) => p.connected && p.name.toLowerCase() === name.toLowerCase(),
    );
    if (taken) return ack({ ok: false, error: 'That nickname is taken. Try another.' });
    if (socket.data.duelCode) detachDuelSocket(socket);
    const player = {
      id: randomUUID(),
      name,
      avatar: isAvatarId(payload?.avatar) ? payload.avatar : randomAvatarId(),
      score: 0,
      connected: true,
      socketId: socket.id,
    };
    duel.players.set(player.id, player);
    socket.data.duelCode = code;
    socket.data.duelPlayerId = player.id;
    socket.join(code);
    ack({ ok: true, code, playerId: player.id, name: player.name, avatar: player.avatar });
    beginDuel(duel);
  });

  socket.on('duel:rejoin', (payload, ack) => {
    if (typeof ack !== 'function') return;
    const code = cleanText(payload?.code, 5).toUpperCase();
    const duel = duels.get(code);
    if (!duel) return ack({ ok: false, error: 'That duel has ended.' });
    const player = duel.players.get(String(payload?.playerId ?? ''));
    if (!player) return ack({ ok: false, error: 'Your spot in this duel is gone.' });
    clearTimeout(duel.graceTimer);
    const previousSocket = player.socketId;
    player.socketId = socket.id;
    player.connected = true;
    socket.data.duelCode = code;
    socket.data.duelPlayerId = player.id;
    socket.join(code);
    if (previousSocket && previousSocket !== socket.id) {
      io.in(previousSocket).socketsLeave(code);
    }
    io.to(code).emit('duel:state', duelStatePayload(duel));
    ack({
      ok: true,
      code,
      playerId: player.id,
      status: duel.status,
      index: duel.index,
      player: { id: player.id, name: player.name, avatar: player.avatar, score: player.score },
      state: duelStatePayload(duel),
    });
  });

  socket.on('duel:answer', (payload, ack) => {
    if (typeof ack !== 'function') return;
    const duel = duels.get(socket.data.duelCode);
    if (!duel) return ack({ ok: false, error: 'Duel not found.' });
    const player = duel.players.get(socket.data.duelPlayerId);
    if (!player) return ack({ ok: false, error: 'You are not in this duel.' });
    if (duel.status !== 'question') return ack({ ok: false, error: 'Answers are closed.' });
    if (duel.answers.has(player.id)) return ack({ ok: false, error: 'You already answered.' });
    const choice = payload?.choice;
    if (!Number.isInteger(choice) || choice < 0 || choice > 3) {
      return ack({ ok: false, error: 'Invalid answer.' });
    }
    const now = Date.now();
    if (now > duel.questionEndsAt + 250) return ack({ ok: false, error: 'Too late!' });
    const q = duel.questions[duel.index];
    const correct = choice === q.correctIndex;
    const remaining = Math.max(0, duel.questionEndsAt - now);
    const points = correct ? Math.round(1000 * (remaining / (q.timeLimit * 1000))) : 0;
    duel.answers.set(player.id, { choice, correct, points });
    player.score += points;
    ack({ ok: true, points });
    io.to(duel.code).emit('duel:state', duelStatePayload(duel));
    const active = duelRoster(duel).filter((p) => p.connected);
    if (active.length >= 2 && active.every((p) => duel.answers.has(p.id))) {
      clearTimeout(duel.timer);
      duel.revealTimer = setTimeout(() => revealDuelQuestion(duel, 'all-answered'), 450);
    }
  });

  socket.on('duel:rematch', (payload, ack) => {
    if (typeof ack !== 'function') return;
    const duel = duels.get(socket.data.duelCode);
    if (!duel) return ack({ ok: false, error: 'That duel has ended.' });
    if (duel.status !== 'ended') return ack({ ok: false, error: 'The duel is still running.' });
    if (Date.now() - duel.endedAt > DUEL_REMATCH_WINDOW_MS) {
      return ack({ ok: false, error: 'That duel expired. Start a new one.' });
    }
    const roster = duelRoster(duel);
    if (roster.length !== 2 || roster.some((p) => !p.connected)) {
      return ack({ ok: false, error: 'Both duelists need to be here for a rematch.' });
    }
    let questions = duel.questions;
    if (Array.isArray(payload?.questions)) {
      try {
        questions = normalizeDuelQuestions(payload.questions);
      } catch {
        questions = duel.questions;
      }
    }
    clearTimeout(duel.deleteTimer);
    duel.questions = questions;
    for (const p of roster) p.score = 0;
    duel.status = 'lobby';
    beginDuel(duel);
    ack({ ok: true });
  });

  socket.on('duel:leave', () => {
    detachDuelSocket(socket);
  });

  socket.on('time:sync', (ack) => {
    if (typeof ack === 'function') ack({ serverNow: Date.now() });
  });

  socket.on('disconnect', () => {
    const hostRoom = rooms.get(socket.data.hostPin);
    if (hostRoom && hostRoom.hostId === socket.id) {
      io.to(hostRoom.pin).emit('game:hostAway');
      hostRoom.hostGraceTimer = setTimeout(() => {
        if (!rooms.has(hostRoom.pin)) return;
        closeRoom(hostRoom, 'host-left');
      }, HOST_GRACE_MS);
    }

    const playerRoom = rooms.get(socket.data.playerPin);
    if (playerRoom) {
      const player = playerRoom.players.get(socket.data.playerId);
      if (player && player.socketId === socket.id) {
        if (playerRoom.status === 'lobby') playerRoom.players.delete(player.id);
        else {
          player.connected = false;
          player.socketId = null;
        }
        io.to(playerRoom.pin).emit('room:players', publicPlayers(playerRoom));
        io.to(playerRoom.pin).emit('game:answerCount', answerCount(playerRoom));
        maybeEndEarly(playerRoom);
      }
    }

    const duel = duels.get(socket.data.duelCode);
    if (duel) {
      const player = duel.players.get(socket.data.duelPlayerId);
      if (player && player.socketId === socket.id) {
        player.connected = false;
        player.socketId = null;
        if (duel.status === 'lobby') {
          clearDuelTimers(duel);
          duels.delete(duel.code);
          if (socket.data.duelCode === duel.code) socket.data.duelCode = null;
          return;
        }
        io.to(duel.code).emit('duel:state', duelStatePayload(duel));
        if (duel.status !== 'ended') {
          clearTimeout(duel.graceTimer);
          duel.graceTimer = setTimeout(() => {
            if (duels.get(duel.code) === duel) endDuel(duel, 'opponent-left');
          }, DUEL_GRACE_MS);
        }
      }
    }
  });
});

const janitor = setInterval(() => {
  const cutoff = Date.now() - 6 * 60 * 60 * 1000;
  for (const room of rooms.values()) {
    if (room.createdAt < cutoff) {
      io.to(room.pin).emit('game:closed', { reason: 'expired' });
      destroyRoom(room);
    }
  }
  for (const duel of duels.values()) {
    if (duel.createdAt < cutoff) {
      clearDuelTimers(duel);
      io.to(duel.code).emit('duel:end', { code: duel.code, reason: 'expired', winner: null, players: [] });
      duels.delete(duel.code);
    }
  }
}, 30 * 60 * 1000);
janitor.unref();

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`QuizBlitz server listening on http://localhost:${PORT}`);
});
