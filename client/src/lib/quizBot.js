import { extractQuizJson, normalizeImportedQuiz } from './quizImport.js';

const STOPWORDS = new Set(
  `a about above after again against all also am an and any are as at be because been before being below between both but by can cannot could did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just may me might more most must my myself no nor not now of off on once only or other our ours ourselves out over own per same shall she should so some such than that the their theirs them themselves then there these they this those through to too under until up upon very via was we were what when where which while who whom why will with within without would you your yours yourself yourselves`.split(/\s+/),
);

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const shuffle = (items, rng) => {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

const clampText = (value, max) => {
  const s = String(value ?? '').replace(/\s+/g, ' ').trim();
  return s.length <= max ? s : '';
};

const capFirst = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export function splitSentences(text) {
  const out = [];
  for (const rawLine of String(text ?? '').replace(/\r/g, '').split(/\n+/)) {
    const line = rawLine.replace(/^\s*(?:[-*\u2022\u2013\u2014]+|\d+[.)])\s*/, '').trim();
    if (!line) continue;
    for (const part of line.split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/)) {
      const s = part.replace(/\s+/g, ' ').trim();
      if (s) out.push(s);
    }
  }
  return out;
}

const COMMAND_SENTENCE = /\b(?:make|create|generate|give me|write|build|add|replace|draft|prepare|put)\b[^.!?]{0,50}\b(?:questions?|qs?|quiz)\b/i;

function usableSentence(sentence) {
  if (sentence.length < 40 || sentence.length > 320) return false;
  if (COMMAND_SENTENCE.test(sentence)) return false;
  const words = sentence.split(/\s+/);
  if (words.length < 7) return false;
  const letters = (sentence.match(/[A-Za-z]/g) || []).length;
  if (letters / sentence.length < 0.45) return false;
  return true;
}

const WORD_RE = /[A-Za-z][A-Za-z'\u2019-]*|\d+(?:[.,]\d+)?%?/g;

function keyTerms(sentence) {
  const tokens = [];
  let m;
  WORD_RE.lastIndex = 0;
  while ((m = WORD_RE.exec(sentence))) {
    tokens.push({ value: m[0], start: m.index, end: m.index + m[0].length });
  }
  const merged = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i];
    if (/^[A-Z]/.test(t.value) && i > 0) {
      let j = i;
      let joined = t.value;
      while (
        j + 1 < tokens.length &&
        /^[A-Z]/.test(tokens[j + 1].value) &&
        sentence.slice(tokens[j].end, tokens[j + 1].start) === ' '
      ) {
        j += 1;
        joined += ` ${tokens[j].value}`;
      }
      if (j > i) {
        merged.push({ value: joined, start: t.start, end: tokens[j].end, phrase: true });
        i = j;
        continue;
      }
    }
    merged.push({ ...t, phrase: false });
  }
  const out = [];
  for (const t of merged) {
    const value = t.value.replace(/[.,;:]+$/, '');
    if (!value) continue;
    const numeric = /^\d/.test(value);
    if (!numeric) {
      const lower = value.toLowerCase();
      if (STOPWORDS.has(lower)) continue;
      if (value.length < 4 && /^[a-z]/.test(value)) continue;
      if (value.length < 3) continue;
    }
    out.push({
      value,
      start: t.start,
      end: t.start + value.length,
      numeric,
      cap: /^[A-Z]/.test(value),
      phrase: Boolean(t.phrase),
    });
  }
  return out;
}

const termKey = (value) => value.toLowerCase().replace(/[^a-z0-9%.]/g, '');

function definitionOf(sentence) {
  const m = sentence.match(/^(.{4,52}?)\s+(is|are|was|were|means|refers to)\s+(.{14,90}?)[.;]?$/i);
  if (!m) return null;
  const subject = m[1].trim().replace(/[.,;:]+$/, '');
  if (!subject || /^(this|that|these|those|there|it|they|he|she|here|which|who)$/i.test(subject)) return null;
  if (/\b(is|are|was|were)\b/i.test(subject) && subject.split(/\s+/).length <= 2) return null;
  const verb = m[2].toLowerCase();
  const answer = capFirst(m[3].trim().replace(/[.;,]+$/, ''));
  if (!answer || answer.length < 10 || answer.length > 80) return null;
  let question;
  if (verb === 'means') question = `What does ${subject} mean?`;
  else if (verb === 'refers to') question = `What does ${subject} refer to?`;
  else question = `What ${verb} ${subject}?`;
  if (question.length > 190) return null;
  return { question, answer };
}

function numericDistractors(answer, rng) {
  const suffix = answer.endsWith('%') ? '%' : '';
  const base = Number(answer.replace('%', '').replace(',', '.'));
  if (!Number.isFinite(base)) return [];
  const decimals = /\./.test(answer) ? 1 : 0;
  const deltas = [1, -1, 2, -2, 3, -3, 5, -5, 10, -10, 4, -4];
  const candidates = [];
  for (const d of deltas) {
    let v = base + d;
    if (v < 0) v = Math.abs(v) + (d > 0 ? 1 : 0);
    if (v === base) continue;
    const out = decimals ? v.toFixed(1) : String(Math.round(v));
    candidates.push(`${out}${suffix}`);
  }
  return shuffle(candidates, rng).slice(0, 3);
}

function pickWordDistractors(answer, pool, sentenceWords, rng, needed) {
  const answerKey = answer.toLowerCase();
  const sameClass = [];
  const others = [];
  for (const term of pool) {
    const key = term.toLowerCase();
    if (key === answerKey || sentenceWords.has(key)) continue;
    if (term.length < 3 || term.length > 80) continue;
    if (/^[A-Z]/.test(term) === /^[A-Z]/.test(answer) && term.length >= answer.length * 0.45 && term.length <= answer.length * 2.2) {
      sameClass.push(term);
    } else {
      others.push(term);
    }
  }
  const ranked = shuffle(sameClass, rng).concat(shuffle(others, rng));
  const picked = [];
  const seen = new Set([answerKey]);
  for (const term of ranked) {
    const k = term.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    picked.push(term);
    if (picked.length === needed) break;
  }
  return picked;
}

function deriveTitle(text, termsBySentence) {
  const freq = new Map();
  for (const terms of termsBySentence) {
    for (const t of terms) {
      if (t.numeric || t.value.length < 4) continue;
      const k = termKey(t.value);
      if (!k) continue;
      const prev = freq.get(k) || { count: 0, value: t.value };
      prev.count += 1;
      if (t.cap || t.phrase) prev.value = t.value;
      freq.set(k, prev);
    }
  }
  const best = [...freq.values()].sort((a, b) => b.count - a.count || b.value.length - a.value.length)[0];
  if (best) return `${capFirst(best.value)} quiz`.slice(0, 60);
  return 'Notes quiz';
}

export function generateQuestionsFromText(text, { count = 8, difficulty = 'medium', avoid = [] } = {}) {
  const source = String(text ?? '').trim();
  const wanted = Math.max(1, Math.min(30, count));
  const rng = mulberry32(hashString(`${source.slice(0, 4000)}|${wanted}|${difficulty}`));
  const sentences = splitSentences(source).filter(usableSentence);
  if (sentences.length < 2) {
    return { title: 'Notes quiz', questions: [], note: 'not enough sentences' };
  }

  const totalSentences = splitSentences(source).length;
  const termsBySentence = sentences.map((s) => keyTerms(s));
  const title = deriveTitle(source, termsBySentence);

  const df = new Map();
  const poolKeys = new Map();
  for (const terms of termsBySentence) {
    for (const t of terms) {
      const k = termKey(t.value);
      if (!k) continue;
      df.set(k, (df.get(k) || 0) + 1);
      if (!poolKeys.has(k)) poolKeys.set(k, t.value);
    }
  }
  const pool = [...poolKeys.values()];

  const scoreTerm = (t) => {
    const k = termKey(t.value);
    const dfScore = Math.min(2, Math.max(0, (df.get(k) || 1) - 1)) * 1.2;
    const lenScore = t.value.length >= 8 ? 1.5 : t.value.length >= 5 ? 0.8 : 0;
    return (t.numeric ? 3 : 0) + (t.cap ? 2 : 0) + (t.phrase ? 1.5 : 0) + lenScore + dfScore;
  };

  const avoidSet = new Set(avoid.map((q) => String(q).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()));
  const usedQuestions = new Set();
  const usedSentences = new Set();
  const questions = [];

  const timeLimit = difficulty === 'hard' ? 25 : 20;

  const addQuestion = (questionText, answer, distractors) => {
    const textOut = clampText(questionText, 200);
    const answerOut = clampText(answer, 80);
    if (!textOut || !answerOut) return false;
    const options = [answerOut, ...distractors.map((d) => clampText(d, 80)).filter(Boolean)];
    const unique = [...new Set(options.map((o) => o.toLowerCase()))];
    if (unique.length !== 4) return false;
    const finalOptions = [];
    const seen = new Set();
    for (const o of options) {
      const k = o.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      finalOptions.push(o);
    }
    if (finalOptions.length !== 4) return false;
    const key = textOut.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (usedQuestions.has(key) || avoidSet.has(key)) return false;
    const shuffled = shuffle(finalOptions, rng);
    questions.push({
      text: textOut,
      options: shuffled,
      correctIndex: shuffled.indexOf(answerOut),
      timeLimit,
      difficulty,
    });
    usedQuestions.add(key);
    return true;
  };

  const defSentences = [];
  for (const s of sentences) {
    const def = definitionOf(s);
    if (def) defSentences.push({ sentence: s, ...def });
  }

  if (defSentences.length >= 4) {
    for (const item of shuffle(defSentences, rng)) {
      if (questions.length >= wanted) break;
      const answersForKey = defSentences.filter((d) => d !== item).map((d) => d.answer);
      const distinct = [...new Map(answersForKey.map((a) => [a.toLowerCase(), a])).values()];
      const distractors = pickWordDistractors(item.answer, distinct, new Set(), rng, 3);
      if (distractors.length < 3) continue;
      if (addQuestion(item.question, item.answer, distractors)) usedSentences.add(item.sentence);
    }
  }

  for (const sentence of shuffle(sentences, rng)) {
    if (questions.length >= wanted) break;
    if (usedSentences.has(sentence)) continue;
    if (sentence.length > 181) continue;
    const terms = keyTerms(sentence).filter((t) => t.value.length >= 3);
    if (!terms.length) continue;
    const ranked = [...terms].sort((a, b) => scoreTerm(b) - scoreTerm(a) || b.value.length - a.value.length);
    for (const term of ranked) {
      const blanked = `${sentence.slice(0, term.start)}_____${sentence.slice(term.end)}`;
      const questionText = `Fill in the blank: ${blanked}`;
      if (questionText.length > 200) continue;
      const visibleWords = new Set(
        blanked
          .toLowerCase()
          .match(/[a-z0-9%.]+/g)
          ?.map((w) => w.replace(/[_,;:]+$/, '')) || [],
      );
      let distractors;
      if (term.numeric) {
        const numericPool = pool.filter((p) => /^\d/.test(p) && termKey(p) !== termKey(term.value));
        const pooled = shuffle(
          numericPool.filter((p) => !visibleWords.has(termKey(p)) && termKey(p) !== termKey(term.value)),
          rng,
        ).slice(0, 3);
        distractors = pooled.length >= 3 ? pooled : numericDistractors(term.value, rng);
      } else {
        distractors = pickWordDistractors(term.value, pool, visibleWords, rng, 3);
      }
      if (distractors.length < 3) continue;
      if (addQuestion(questionText, term.value, distractors.slice(0, 3))) {
        usedSentences.add(sentence);
        break;
      }
    }
  }

  const note =
    questions.length < wanted
      ? `I could only build ${questions.length} question${questions.length === 1 ? '' : 's'} from this material (you asked for ${wanted}) — add a few more sentences or a longer file for the rest.`
      : '';
  return { title, questions: questions.slice(0, wanted), note, sentenceCount: totalSentences };
}

export function summarizeText(text) {
  const sentences = splitSentences(text).filter(usableSentence);
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean).length;
  if (!sentences.length) {
    return `That text is about ${words} word${words === 1 ? '' : 's'}, but it has no full sentences I can work with.`;
  }
  const df = new Map();
  for (const s of sentences) {
    for (const t of keyTerms(s)) {
      const k = termKey(t.value);
      if (k) df.set(k, (df.get(k) || 0) + 1);
    }
  }
  const scored = sentences.map((s, i) => {
    const terms = keyTerms(s);
    const value = terms.reduce((sum, t) => sum + Math.min(3, df.get(termKey(t.value)) || 1), 0) / Math.sqrt(s.split(/\s+/).length);
    return { s, i, value };
  });
  const top = [...scored].sort((a, b) => b.value - a.value).slice(0, 3).sort((a, b) => a.i - b.i);
  const topics = [...df.entries()]
    .filter(([, c]) => c >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([k]) => k);
  const lines = [
    `Summary — ${words} words, ${sentences.length} sentences.`,
    topics.length ? `Key topics: ${topics.join(', ')}.` : '',
    'Key points:',
    ...top.map((t) => `• ${t.s}`),
  ];
  return lines.filter(Boolean).join('\n');
}

const HELP = [
  'Here is what I can do (all offline, on this device):',
  '• "make 10 hard questions" — draft from your notes or attached file',
  '• "make 5 easy" / "medium" — pick a difficulty',
  '• "add 8 more" — keep existing questions; "replace" — swap them out',
  '• "summarize this" — key points and topics from the material',
  '• "clear" — remove every question',
  'Attach PDF, DOCX, TXT, MD, CSV or JSON (up to 3 files), or paste text straight into the box.',
].join('\n');

export function parseCommand(input) {
  const text = String(input ?? '');
  const lower = text.toLowerCase();
  const countMatch =
    lower.match(/\b(\d{1,2})(?:\s+[a-z-]+){0,2}\s+(?:questions?|qs?)\b/) ||
    lower.match(/\b(?:make|generate|create|give|add|write|draft|build|replace(?:\s+with)?)\s+(?:me\s+)?(\d{1,2})\b/);
  let count = countMatch ? Number(countMatch[1]) : null;
  if (count !== null) count = Math.max(1, Math.min(30, Math.round(count)));
  const difficulty = /\b(easy|simple|basic)\b/.test(lower)
    ? 'easy'
    : /\b(hard|difficult|tough|challenging)\b/.test(lower)
      ? 'hard'
      : /\b(medium|normal|moderate)\b/.test(lower)
        ? 'medium'
        : null;
  const mode = /\breplace\b/.test(lower) ? 'replace' : /\b(add|append|more)\b/.test(lower) ? 'add' : null;
  const wantsHelp = /\b(help|commands?|what can you do)\b/.test(lower) && text.trim().split(/\s+/).length <= 8;
  const wantsClear = /\b(clear|wipe|remove all|delete all|start over|empty)\b/.test(lower);
  const wantsSummary = /\b(summar\w*|tl;?dr|key points?|gist|overview)\b/.test(lower);
  const looksJson = /^\s*(```|\{|\[)/.test(text) && /("questions"|"correctIndex"|correctIndex)/.test(text);
  return { count, difficulty, mode, wantsHelp, wantsClear, wantsSummary, looksJson };
}

function extractMaterial(input) {
  const remainder = String(input ?? '')
    .replace(
      /\b(?:please\s+)?(?:make|create|generate|give me|write|build|add|replace|draft|prepare|put)\b[^.!?\n]{0,60}\b(?:questions?|qs?|quiz)\b[^.!?\n]{0,30}/gi,
      ' ',
    )
    .replace(/\s+/g, ' ')
    .trim();
  const words = remainder ? remainder.split(/\s+/).length : 0;
  return { remainder, words };
}

export function runQuizBot({ input = '', filesText = '', defaultMode = 'add', existingTexts = [] } = {}) {
  const text = String(input ?? '');
  const cmd = parseCommand(text);
  const hasFiles = filesText.trim().length > 0;
  const material = extractMaterial(text);
  const corpus = [filesText, material.words >= 20 ? material.remainder : ''].filter(Boolean).join('\n\n').trim();

  if (cmd.wantsHelp) return { action: 'help', reply: HELP };
  if (cmd.wantsClear) return { action: 'clear', reply: 'Cleared — every question is gone. Paste notes or attach a file whenever you want new ones.' };
  if (cmd.looksJson) {
    try {
      const quiz = normalizeImportedQuiz(extractQuizJson(text));
      return {
        action: 'generate',
        mode: cmd.mode ?? defaultMode,
        draft: quiz,
        reply: `Imported ${quiz.questions.length} question${quiz.questions.length === 1 ? '' : 's'} from your JSON.`,
      };
    } catch (err) {
      return { action: 'none', reply: `I found JSON but could not use it: ${err.message}` };
    }
  }
  if (cmd.wantsSummary) {
    if (corpus.length < 40) return { action: 'none', reply: 'Attach a file or paste some text first, then I will summarize it for you.' };
    return { action: 'none', reply: summarizeText(corpus) };
  }
  if (!text.trim() && !hasFiles) {
    return { action: 'none', reply: 'Send me a command or some notes first.' };
  }
  if (!corpus) {
    return {
      action: 'none',
      reply:
        "I don't have any material yet. Paste your notes into the box or attach a file (PDF, DOCX, TXT, MD, CSV, JSON) and I'll turn it into quiz questions — for example: paste a paragraph, then type \"make 8 hard questions\" in the same message or after attaching.",
    };
  }
  const difficulty = cmd.difficulty ?? 'medium';
  const count = cmd.count ?? 8;
  const { title, questions, note } = generateQuestionsFromText(corpus, {
    count,
    difficulty,
    avoid: existingTexts,
  });
  if (!questions.length) {
    return {
      action: 'none',
      reply:
        "I could not build multiple-choice questions from that text yet. I need a few complete sentences with facts, names or numbers — paste a bit more or attach the full file.",
    };
  }
  return {
    action: 'generate',
    mode: cmd.mode ?? defaultMode,
    draft: { title, questions },
    requested: count,
    reply: note,
  };
}
