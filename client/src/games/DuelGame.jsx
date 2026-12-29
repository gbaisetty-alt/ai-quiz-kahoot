import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, LogOut, RotateCcw, Swords, Trophy, X } from 'lucide-react';
import Button from '../components/Button.jsx';
import Shape from '../components/Shape.jsx';
import Avatar from '../components/Avatar.jsx';
import { ANSWERS } from '../lib/answers.js';
import { AVATARS } from '../lib/avatars.js';
import { buildDuelQuestions } from '../lib/duelQuestions.js';
import { request, socket } from '../lib/socket.js';
import { useCountdown } from '../lib/useCountdown.js';

const SESSION_KEY = 'quizblitz:duel';

function loadSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(session) {
  try {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage unavailable */
  }
}

function formatClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function duelOutcome(end, myId) {
  const players = end.players ?? [];
  const mine = players.find((p) => p.id === myId);
  const other = players.find((p) => p.id !== myId);
  if (!mine || !other) return 'Duel over';
  if (mine.score > other.score) return 'You win the duel!';
  if (mine.score < other.score) return 'You lost the duel';
  return "It's a draw";
}

export default function DuelGame({ onExit }) {
  const [phase, setPhase] = useState('menu');
  const [me, setMe] = useState(null);
  const [code, setCode] = useState('');
  const [state, setState] = useState(null);
  const [reveal, setReveal] = useState(null);
  const [end, setEnd] = useState(null);
  const [locked, setLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [avatar, setAvatar] = useState('wizard');
  const [copied, setCopied] = useState(false);
  const resumed = useRef(false);

  const questionTimer = useCountdown(
    useMemo(
      () => ({ endsAt: state?.endsAt, timeLimit: (state?.timeLimit ?? 0) * 1000, serverNow: state?.serverNow }),
      [state],
    ),
  );
  const matchTimer = useCountdown(
    useMemo(
      () => ({
        endsAt: state?.matchEndsAt ?? reveal?.matchEndsAt,
        timeLimit: 1,
        serverNow: state?.serverNow,
      }),
      [state, reveal],
    ),
  );

  const opponent = useMemo(() => {
    if (!state || !me) return null;
    return state.players.find((p) => p.id !== me.id) ?? null;
  }, [state, me]);

  const createDuel = async () => {
    const clean = name.trim();
    if (!clean) return setError('Pick a nickname first.');
    setBusy(true);
    setError('');
    const res = await request('duel:create', { name: clean, avatar, questions: buildDuelQuestions() });
    setBusy(false);
    if (!res.ok) return setError(res.error ?? 'Could not start the duel.');
    setMe({ id: res.playerId, name: res.name, avatar: res.avatar });
    setCode(res.code);
    saveSession({ code: res.code, playerId: res.playerId });
    setPhase('waiting');
  };

  const joinDuel = async () => {
    const clean = name.trim();
    const cleanCode = joinCode.trim().toUpperCase();
    if (!clean) return setError('Pick a nickname first.');
    if (cleanCode.length < 4) return setError('Enter the 5-letter duel code.');
    setBusy(true);
    setError('');
    const res = await request('duel:join', { code: cleanCode, name: clean, avatar });
    setBusy(false);
    if (!res.ok) return setError(res.error ?? 'Could not join that duel.');
    setMe({ id: res.playerId, name: res.name, avatar: res.avatar });
    setCode(res.code);
    saveSession({ code: res.code, playerId: res.playerId });
    setPhase('live');
  };

  const rematch = async () => {
    setBusy(true);
    setError('');
    const res = await request('duel:rematch', { questions: buildDuelQuestions() });
    setBusy(false);
    if (!res.ok) return setError(res.error ?? 'Could not restart the duel.');
    setReveal(null);
    setEnd(null);
    setLocked(false);
    setPhase('live');
  };

  const answer = async (choice) => {
    if (locked || phase !== 'live') return;
    setLocked(true);
    const res = await request('duel:answer', { choice });
    if (!res.ok) {
      setLocked(false);
      setError(res.error ?? 'That answer did not go through.');
    }
  };

  const leaveDuel = () => {
    socket.emit('duel:leave');
    saveSession(null);
    setPhase('menu');
    setMe(null);
    setCode('');
    setState(null);
    setReveal(null);
    setEnd(null);
    setLocked(false);
    setError('');
  };

  useEffect(() => {
    const onState = (payload) => {
      if (payload?.code !== code) return;
      setState(payload);
      setReveal(null);
      setLocked(false);
      setPhase('live');
    };
    const onReveal = (payload) => {
      if (payload?.code !== code) return;
      setReveal(payload);
      setPhase('reveal');
    };
    const onEnd = (payload) => {
      if (payload?.code !== code) return;
      setEnd(payload);
      setPhase('ended');
    };
    socket.on('duel:state', onState);
    socket.on('duel:reveal', onReveal);
    socket.on('duel:end', onEnd);
    return () => {
      socket.off('duel:state', onState);
      socket.off('duel:reveal', onReveal);
      socket.off('duel:end', onEnd);
    };
  }, [code]);

  useEffect(() => {
    if (resumed.current) return;
    resumed.current = true;
    const session = loadSession();
    if (!session?.code) return;
    (async () => {
      const res = await request('duel:rejoin', session);
      if (!res.ok) return saveSession(null);
      setMe(res.player);
      setCode(res.code);
      setState(res.state ?? null);
      if (res.status === 'ended') setPhase('ended');
      else setPhase('live');
    })();
  }, []);

  if (phase === 'menu') {
    return (
      <div className="glass rounded-3xl p-5 sm:p-7">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-400/15 text-rose-300 ring-1 ring-inset ring-rose-300/25">
            <Swords className="h-6 w-6" />
          </span>
          <div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight">Duel Arena</h2>
            <p className="text-sm text-white/55">
              1v1 head-to-head. Same questions, same clock — fastest correct answer wins the round.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl bg-black/25 p-4 ring-1 ring-inset ring-white/10">
            <h3 className="font-display text-sm font-bold uppercase tracking-wide text-white/70">
              Create a duel
            </h3>
            <p className="mt-1 text-xs text-white/45">
              You get a 5-letter code. Share it and your challenger joins from their phone.
            </p>
            <Button className="mt-3 w-full" onClick={createDuel} loading={busy}>
              <Swords className="h-4 w-4" /> Create duel
            </Button>
          </div>
          <div className="rounded-2xl bg-black/25 p-4 ring-1 ring-inset ring-white/10">
            <h3 className="font-display text-sm font-bold uppercase tracking-wide text-white/70">
              Join a duel
            </h3>
            <label className="mt-2 block text-xs text-white/45" htmlFor="duel-code">
              Duel code
            </label>
            <input
              id="duel-code"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 5))}
              placeholder="ABC12"
              autoComplete="off"
              className="mt-1 w-full rounded-xl bg-white/10 px-3 py-2 font-mono text-lg font-bold uppercase tracking-[0.2em] text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-accent"
            />
            <Button variant="outline" className="mt-3 w-full" onClick={joinDuel} loading={busy}>
              Join duel
            </Button>
          </div>
        </div>

        <div className="mt-5">
          <label className="block text-xs font-semibold uppercase tracking-wide text-white/45" htmlFor="duel-name">
            Your nickname
          </label>
          <input
            id="duel-name"
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, 16))}
            placeholder="Who is dueling?"
            className="mt-1 w-full rounded-xl bg-white/10 px-3 py-2.5 text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-accent"
          />
          <div className="mt-3 flex flex-wrap gap-1.5">
            {AVATARS.slice(0, 10).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setAvatar(item.id)}
                aria-label={item.label}
                aria-pressed={avatar === item.id}
                className={`grid h-10 w-10 place-items-center rounded-xl text-lg transition ${
                  avatar === item.id ? 'ring-2 ring-accent' : 'opacity-70 hover:opacity-100'
                }`}
                style={{ backgroundColor: `${item.bg}33` }}
              >
                {item.emoji}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="mt-3 text-sm font-semibold text-[#ffb3c1]">{error}</p>}
        <button
          type="button"
          onClick={onExit}
          className="mt-4 text-xs font-semibold text-white/40 transition hover:text-white"
        >
          Back to the arcade
        </button>
      </div>
    );
  }

  if (phase === 'waiting') {
    return (
      <div className="glass rounded-3xl p-6 text-center sm:p-10">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-cyan-200/70">Duel code</p>
        <p className="mt-2 font-mono text-5xl font-black tracking-[0.3em] text-accent sm:text-6xl">
          {code}
        </p>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-white/75 ring-1 ring-inset ring-white/15 transition hover:bg-white/15 hover:text-white"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy code'}
        </button>
        <p className="mt-5 animate-pulse text-sm text-white/55">Waiting for a challenger to join…</p>
        <Button variant="outline" className="mt-6" onClick={leaveDuel}>
          <LogOut className="h-4 w-4" /> Cancel
        </Button>
      </div>
    );
  }

  const myPlayer = state?.players?.find((p) => p.id === me?.id) ?? null;
  const question = reveal?.question ?? state?.question;
  const options = reveal?.options ?? state?.options ?? [];
  const correctIndex = reveal?.correctIndex ?? -1;

  return (
    <div className="glass relative overflow-hidden rounded-3xl p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-rose-200/70">
            Duel · code {code}
          </p>
          <p className="mt-0.5 text-sm text-white/55">
            Round {Math.min((state?.index ?? reveal?.index ?? 0) + 1, state?.total ?? reveal?.total ?? 0)} of{' '}
            {state?.total ?? reveal?.total ?? 0}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-white/10 px-3 py-1 font-mono text-xs font-bold text-white/70">
            Match {formatClock(matchTimer.secondsLeft * 1000)}
          </span>
          <button
            type="button"
            onClick={leaveDuel}
            className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-white/60 ring-1 ring-inset ring-white/15 transition hover:bg-white/15 hover:text-white"
          >
            Quit
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        {[me, opponent].filter(Boolean).map((player) => {
          const live = state?.players?.find((p) => p.id === player.id);
          const isMe = player.id === me?.id;
          return (
            <div
              key={player.id}
              className={`flex items-center gap-2 rounded-2xl px-3 py-2 ring-1 ring-inset ${
                isMe ? 'bg-accent/15 ring-accent/30' : 'bg-white/[0.06] ring-white/10'
              }`}
            >
              <Avatar id={player.avatar} size={32} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white/85">
                  {player.name}
                  {isMe ? ' (you)' : ''}
                </p>
                <p className="font-mono text-xs text-white/50">
                  {live?.score ?? 0} pts
                  {!live?.connected ? ' · left' : live?.answered ? ' · answered' : ''}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-rose-400 to-accent transition-all duration-200"
          style={{ width: `${questionTimer.fraction * 100}%` }}
        />
      </div>

      <div className="mt-5 flex min-h-[86px] items-center justify-center rounded-2xl bg-black/30 px-4 py-5 text-center ring-1 ring-inset ring-white/10">
        <p className="font-display text-xl font-extrabold leading-snug tracking-tight sm:text-2xl">
          {question}
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        {options.map((option, index) => {
          const answer = ANSWERS[index];
          const isCorrect = reveal && index === correctIndex;
          const mine = reveal?.players?.find((p) => p.id === me?.id)?.choice === index;
          return (
            <button
              key={`${index}-${option}`}
              type="button"
              onClick={() => answer(index)}
              disabled={phase !== 'live' || locked}
              aria-label={`Answer ${answer.name}`}
              className={`flex min-h-[64px] items-center gap-2 rounded-2xl px-3 py-3 text-left font-display text-sm font-bold text-white transition active:translate-y-px disabled:cursor-not-allowed sm:text-base ${
                isCorrect
                  ? 'bg-answer-green ring-2 ring-white/70'
                  : mine && reveal
                    ? 'bg-answer-red ring-2 ring-white/40'
                    : `${answer.bg} ${answer.hover} disabled:opacity-60`
              }`}
            >
              <Shape type={answer.shape} className="h-5 w-5 shrink-0 opacity-90" />
              <span className="min-w-0 flex-1 leading-snug">{option}</span>
            </button>
          );
        })}
      </div>

      {phase === 'live' && (
        <p className="mt-3 text-center text-xs text-white/40">
          {locked
            ? 'Answer locked — waiting for the round to end.'
            : `${Math.ceil(questionTimer.secondsLeft)}s left on this question`}
        </p>
      )}

      {phase === 'reveal' && reveal && (
        <div className="mt-3 rounded-2xl bg-black/30 p-3 ring-1 ring-inset ring-white/10">
          <p className="text-center text-xs font-semibold uppercase tracking-wide text-white/45">
            {reveal.reason === 'timeout' ? "Time's up" : 'Round results'}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {reveal.players.map((player) => (
              <div
                key={player.id}
                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm ring-1 ring-inset ${
                  player.correct
                    ? 'bg-answer-green/20 text-[#9ef0b8] ring-answer-green/30'
                    : 'bg-white/[0.06] text-white/70 ring-white/10'
                }`}
              >
                {player.correct ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                <span className="min-w-0 flex-1 truncate font-semibold">{player.name}</span>
                <span className="font-mono text-xs">
                  +{player.points} · {player.score}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {phase === 'ended' && end && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-brand-night/92 px-6 text-center backdrop-blur-sm">
          <span
            className={`grid h-16 w-16 place-items-center rounded-2xl ${
              end.winner === 'draw' ? 'bg-white/10 text-white/70' : 'bg-accent/20 text-accent'
            }`}
          >
            {end.winner === 'draw' ? <Swords className="h-8 w-8" /> : <Trophy className="h-8 w-8" />}
          </span>
          <h3 className="font-display text-2xl font-extrabold">
            {end.reason === 'opponent-left'
              ? 'Your opponent left'
              : duelOutcome(end, me?.id)}
          </h3>
          <div className="mt-1 flex items-center gap-4">
            {(end.players ?? []).map((player) => (
              <div key={player.id} className="text-center">
                <p className="text-sm font-bold text-white/85">{player.name}</p>
                <p className="font-mono text-lg font-black text-accent">{player.score} pts</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <Button onClick={rematch} loading={busy}>
              <RotateCcw className="h-4 w-4" /> Rematch
            </Button>
            <Button variant="outline" onClick={leaveDuel}>
              New duel
            </Button>
            <Button variant="glass" onClick={onExit}>
              Arcade
            </Button>
          </div>
        </div>
      )}

      {error && <p className="mt-3 text-center text-sm font-semibold text-[#ffb3c1]">{error}</p>}
    </div>
  );
}