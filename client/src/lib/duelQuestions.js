import { generateMathLevel } from './mathLevels.js';
import { generateReasoningLevel } from './reasoningLevels.js';
import { mulberry32, randInt, shuffled } from './gameProgress.js';

export const DUEL_QUESTION_COUNT = 8;
export const DUEL_QUESTION_SECONDS = 15;

function numericOptions(answer, rng) {
  const options = new Set([String(answer)]);
  const spread = Math.max(2, Math.round(Math.abs(answer) * 0.3) + 3);
  let guard = 0;
  while (options.size < 4 && guard < 60) {
    guard += 1;
    const delta = randInt(rng, 1, spread) * (rng() < 0.5 ? -1 : 1);
    const candidate = String(answer + delta);
    if (!options.has(candidate)) options.add(candidate);
  }
  let filler = 1;
  while (options.size < 4) {
    const candidate = String(answer + spread + filler);
    if (!options.has(candidate)) options.add(candidate);
    filler += 1;
  }
  return shuffled([...options], rng);
}

function mathToMcq(question, rng) {
  const options = numericOptions(question.answer, rng);
  return {
    text: question.prompt,
    options,
    correctIndex: options.indexOf(String(question.answer)),
    timeLimit: DUEL_QUESTION_SECONDS,
  };
}

function reasoningToMcq(question) {
  return {
    text: question.prompt,
    options: [...question.options],
    correctIndex: question.options.indexOf(question.answer),
    timeLimit: DUEL_QUESTION_SECONDS,
  };
}

export function buildDuelQuestions(count = DUEL_QUESTION_COUNT, seed = Date.now() >>> 0) {
  const rng = mulberry32(seed >>> 0);
  const pool = [];
  for (let round = 0; round < 4 && pool.length < count * 3; round += 1) {
    const level = randInt(rng, 8, 100);
    for (const question of generateReasoningLevel(level)) pool.push(reasoningToMcq(question));
    for (const question of generateMathLevel(level)) pool.push(mathToMcq(question, rng));
  }
  const seen = new Set();
  const out = [];
  for (const question of shuffled(pool, rng)) {
    if (question.correctIndex < 0 || seen.has(question.text)) continue;
    seen.add(question.text);
    out.push(question);
    if (out.length >= count) break;
  }
  return out;
}