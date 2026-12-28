import { mulberry32, randInt, pick, shuffled } from './gameProgress.js';

export const REASONING_QUESTIONS_PER_LEVEL = 5;

export function reasoningTopic(level) {
  if (level <= 20) return 'Warm-up patterns';
  if (level <= 40) return 'Series & odd one out';
  if (level <= 60) return 'Codes & hidden rules';
  if (level <= 80) return 'Two rules at once';
  return 'Brain-melter puzzles';
}

const difficultyOf = (level) => (level <= 33 ? 0 : level <= 66 ? 1 : 2);

const numOptions = (rng, answer, candidates) => {
  const out = [];
  const seen = new Set([String(answer)]);
  for (const c of shuffled(candidates, rng)) {
    const key = String(c);
    if (seen.has(key) || !Number.isFinite(Number(c))) continue;
    seen.add(key);
    out.push(key);
    if (out.length === 3) break;
  }
  let bump = 1;
  while (out.length < 3) {
    const candidate = String(Number(answer) + bump * 7);
    if (!seen.has(candidate)) {
      seen.add(candidate);
      out.push(candidate);
    }
    bump += 1;
  }
  return shuffled([String(answer), ...out], rng);
};

const signed = (n) => (n < 0 ? `\u2212${Math.abs(n)}` : String(n));

function seriesOptions(rng, answer, hints) {
  const spread = Math.max(1, Math.round(Math.abs(hints.step || 1)));
  const candidates = [
    answer + 1,
    answer - 1,
    answer + spread,
    answer - spread,
    answer + 2,
    answer - 2,
    answer + spread * 2,
    answer - spread * 2,
    ...hints.extra,
  ];
  return numOptions(rng, answer, candidates);
}

function seriesArithmetic(rng, d) {
  const start = randInt(rng, 1, 20 + d * 5);
  const step = randInt(rng, d === 0 ? 2 : d === 1 ? 3 : 5, d === 0 ? 9 : d === 1 ? 12 : 17);
  const terms = [0, 1, 2, 3].map((i) => start + step * i);
  return {
    type: 'series',
    prompt: `What number comes next?   ${terms.join(', ')}, ?`,
    answer: String(start + step * 4),
    options: seriesOptions(rng, start + step * 4, { step, extra: [start + step * 3] }),
  };
}

function seriesMultiply(rng, d) {
  const ratio = d === 0 ? 2 : d === 1 ? pick(rng, [2, 3]) : pick(rng, [3, 4]);
  const start = ratio >= 3 ? randInt(rng, 1, 3) : randInt(rng, 1, 5 + d * 2);
  const terms = [0, 1, 2, 3].map((i) => start * ratio ** i);
  const answer = start * ratio ** 4;
  return {
    type: 'series',
    prompt: `What number comes next?   ${terms.join(', ')}, ?`,
    answer: String(answer),
    options: seriesOptions(rng, answer, {
      step: terms[3] - terms[2],
      extra: [terms[3] + terms[2], answer * 2, terms[3] + (terms[3] - terms[2])],
    }),
  };
}

function seriesAlternating(rng, d) {
  const a = randInt(rng, 2, 5 + d * 2);
  const b = randInt(rng, a + 2, a + 5 + d * 2);
  const start = randInt(rng, 1, 12);
  const terms = [start];
  for (let i = 0; i < 3; i += 1) terms.push(terms[i] + (i % 2 === 0 ? a : b));
  const answer = terms[3] + a;
  return {
    type: 'series',
    prompt: `Two rules take turns:   ${terms.join(', ')}, ?`,
    answer: String(answer),
    options: seriesOptions(rng, answer, { step: a + b, extra: [terms[3] + b, terms[3] + a + b] }),
  };
}

function seriesSecondOrder(rng, d) {
  const start = randInt(rng, 2, 12 + d * 4);
  const first = randInt(rng, 1, 4 + d);
  const inc = randInt(rng, d === 0 ? 1 : 2, d === 0 ? 3 : 5);
  const terms = [start];
  let step = first;
  for (let i = 0; i < 3; i += 1) {
    terms.push(terms[i] + step);
    step += inc;
  }
  const answer = terms[3] + step;
  return {
    type: 'series',
    prompt: `The gap keeps growing:   ${terms.join(', ')}, ?`,
    answer: String(answer),
    options: seriesOptions(rng, answer, {
      step,
      extra: [terms[3] + step - inc, answer + inc],
    }),
  };
}

function seriesSquares(rng, d) {
  const offset = d === 0 ? 0 : randInt(rng, 0, 3 + d);
  const end = 5 + d;
  const terms = [0, 1, 2, 3].map((i) => (end - 3 + i) ** 2 + offset);
  const nNext = end + 1;
  const answer = nNext ** 2 + offset;
  return {
    type: 'series',
    prompt: `Square numbers are hiding here:   ${terms.join(', ')}, ?`,
    answer: String(answer),
    options: seriesOptions(rng, answer, {
      step: terms[3] - terms[2],
      extra: [answer - offset, answer + nNext * 2, terms[3] + (terms[3] - terms[2])],
    }),
  };
}

function seriesTimesPlus(rng, d) {
  const a = randInt(rng, 2, 3);
  const b = randInt(rng, 1, 4 + d * 3);
  const start = randInt(rng, 1, 3 + d);
  const terms = [start];
  for (let i = 0; i < 3; i += 1) terms.push(terms[i] * a + b);
  const answer = terms[3] * a + b;
  return {
    type: 'series',
    prompt: `Each step does two things:   ${terms.join(', ')}, ?`,
    answer: String(answer),
    options: seriesOptions(rng, answer, {
      step: terms[3] - terms[2],
      extra: [terms[3] * a, terms[3] + b, terms[3] * 2],
    }),
  };
}

function seriesInterleaved(rng, d) {
  const a0 = randInt(rng, 1, 9);
  const x0 = randInt(rng, 20, 40);
  const da = randInt(rng, 2, 5 + d);
  const dx = randInt(rng, 3, 6 + d * 2);
  const terms = [a0, x0, a0 + da, x0 + dx, a0 + 2 * da];
  const answer = x0 + 2 * dx;
  return {
    type: 'series',
    prompt: `Two sequences are mixed together:   ${terms.join(', ')}, ?`,
    answer: String(answer),
    options: seriesOptions(rng, answer, {
      step: dx,
      extra: [x0 + dx + da, answer + dx, answer - 2 * dx, a0 + 3 * da],
    }),
  };
}

function seriesFibonacci(rng, d) {
  const a = randInt(rng, 1, 4 + d * 2);
  const b = randInt(rng, a + 1, a + 5 + d * 2);
  const terms = [a, b, a + b, a + 2 * b, 2 * a + 3 * b];
  const answer = 3 * a + 5 * b;
  return {
    type: 'series',
    prompt: `Add the last two to get the next:   ${terms.join(', ')}, ?`,
    answer: String(answer),
    options: seriesOptions(rng, answer, {
      step: terms[4] - terms[3],
      extra: [terms[4] + terms[3] - terms[2], answer + b, 2 * a + 4 * b],
    }),
  };
}

function seriesCubes(rng, d) {
  const offset = randInt(rng, 0, 2 + d);
  const terms = [2, 3, 4, 5].map((n) => n ** 3 + offset);
  const answer = 6 ** 3 + offset;
  return {
    type: 'series',
    prompt: `A cube pattern:   ${terms.join(', ')}, ?`,
    answer: String(answer),
    options: seriesOptions(rng, answer, {
      step: terms[3] - terms[2],
      extra: [answer - offset, answer + 6 * 6, terms[3] + (terms[3] - terms[2])],
    }),
  };
}

const SERIES_MAKERS = [
  seriesArithmetic,
  seriesArithmetic,
  seriesAlternating,
  seriesSecondOrder,
  seriesSquares,
  seriesTimesPlus,
  seriesInterleaved,
  seriesFibonacci,
  seriesCubes,
  seriesMultiply,
];

function oddMultiples(rng, d) {
  const k = randInt(rng, d === 0 ? 3 : d === 1 ? 5 : 7, d === 0 ? 6 : d === 1 ? 9 : 12);
  const good = [];
  while (good.length < 3) {
    const n = k * randInt(rng, 2, 12);
    if (!good.includes(n)) good.push(n);
  }
  let bad = k * randInt(rng, 3, 9) + randInt(rng, 1, k - 1);
  if (bad % k === 0) bad += 1;
  const items = shuffled([...good, bad], rng);
  const answer = String(bad);
  return {
    type: 'odd',
    prompt: 'Which number does NOT belong?',
    answer,
    options: shuffled(items.map(String), rng),
  };
}

function oddSquares(rng) {
  const base = randInt(rng, 4, 12);
  const squares = [base ** 2, (base + 1) ** 2, (base + 2) ** 2];
  let bad = 0;
  do {
    bad = randInt(rng, squares[0] + 2, squares[2] - 2);
  } while (
    squares.includes(bad) ||
    Number.isInteger(Math.sqrt(bad))
  );
  const items = shuffled([...squares, bad], rng);
  return {
    type: 'odd',
    prompt: 'Which number is NOT a perfect square?',
    answer: String(bad),
    options: shuffled(items.map(String), rng),
  };
}

const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47];
const COMPOSITES = [
  [9, 15, 21, 25, 27, 33, 35, 39, 45, 49, 51, 55, 57, 63, 65, 69, 75, 77, 81, 85, 87, 91, 93, 95],
];

function oddPrimes(rng) {
  const primes = shuffled(PRIMES.filter((p) => p > 2), rng).slice(0, 3);
  const bad = pick(rng, COMPOSITES[0]);
  const items = shuffled([...primes, bad], rng);
  return {
    type: 'odd',
    prompt: 'Which number is NOT prime?',
    answer: String(bad),
    options: shuffled(items.map(String), rng),
  };
}

function oddPowers(rng) {
  const base = pick(rng, [2, 3]);
  const powers = [];
  let v = base;
  while (powers.length < 3) {
    powers.push(v);
    v *= base;
  }
  let bad = 0;
  do {
    bad = randInt(rng, powers[0] + 1, powers[2] - 1);
  } while (powers.includes(bad));
  const items = shuffled([...powers, bad], rng);
  return {
    type: 'odd',
    prompt: `Three of these are powers of ${base}. Which one is not?`,
    answer: String(bad),
    options: shuffled(items.map(String), rng),
  };
}

function oddDigitSum(rng) {
  const k = pick(rng, [9, 11]);
  const good = [];
  while (good.length < 3) {
    const n = randInt(rng, 12, 99);
    const ds = String(n).split('').reduce((s, c) => s + Number(c), 0);
    if (ds % k === 0 && !good.includes(n)) good.push(n);
  }
  let bad = randInt(rng, 12, 99);
  while (good.includes(bad) || String(bad).split('').reduce((s, c) => s + Number(c), 0) % k === 0) {
    bad = randInt(rng, 12, 99);
  }
  const items = shuffled([...good, bad], rng);
  return {
    type: 'odd',
    prompt: `The digits of three numbers add up to a multiple of ${k}. Which one does not fit?`,
    answer: String(bad),
    options: shuffled(items.map(String), rng),
  };
}

function oddOneOut(rng, d) {
  const makers = d === 0 ? [oddMultiples, oddSquares, oddPowers] : [oddMultiples, oddSquares, oddPrimes, oddPowers, oddDigitSum];
  return pick(rng, makers)(rng, d);
}

const letter = (i) => String.fromCharCode(65 + (((i % 26) + 26) % 26));

function letterSeries(rng, d) {
  const start = randInt(rng, 0, 15);
  const kind = d === 0 ? 0 : d === 1 ? pick(rng, [0, 1, 2]) : pick(rng, [1, 2, 3]);
  let seq;
  let next;
  let prompt;
  if (kind === 0) {
    const k = randInt(rng, d === 0 ? 1 : 2, d === 0 ? 4 : 6);
    seq = [0, 1, 2].map((i) => letter(start + k * i));
    next = letter(start + k * 3);
    prompt = `What letter comes next?   ${seq.join(', ')}, ?`;
  } else if (kind === 1) {
    const a = randInt(rng, 1, 4);
    const b = randInt(rng, a + 1, 6 + d);
    seq = [letter(start), letter(start + a), letter(start + a + b), letter(start + 2 * a + b)];
    next = letter(start + 2 * a + 2 * b);
    prompt = `Two steps take turns:   ${seq.join(', ')}, ?`;
  } else if (kind === 2) {
    const k = randInt(rng, 2, 5);
    seq = [0, 1, 2].map((i) => letter(start + 20 - k * i));
    next = letter(start + 20 - k * 3);
    prompt = `The alphabet walks backwards:   ${seq.join(', ')}, ?`;
  } else {
    const inc = randInt(rng, 1, 3);
    const steps = [1, 1 + inc, 1 + 2 * inc];
    let pos = start;
    seq = [];
    for (const step of steps) {
      seq.push(letter(pos));
      pos += step;
    }
    seq.push(letter(pos));
    pos += 1 + 3 * inc;
    next = letter(pos);
    prompt = `The jump gets bigger each time:   ${seq.join(', ')}, ?`;
  }
  const idx = next.charCodeAt(0) - 65;
  const candidates = [letter(idx + 1), letter(idx - 1), letter(idx + 2), letter(idx - 2), letter(idx + 3)];
  const options = [];
  const seen = new Set([next]);
  for (const c of shuffled(candidates, rng)) {
    if (seen.has(c)) continue;
    seen.add(c);
    options.push(c);
    if (options.length === 3) break;
  }
  return {
    type: 'letters',
    prompt,
    answer: next,
    options: shuffled([next, ...options], rng),
  };
}

const CODE_WORDS = ['CAT', 'DOG', 'SUN', 'MAP', 'PEN', 'BOX', 'CUP', 'HAT', 'RUN', 'TOP', 'FAN', 'JAM', 'OWL', 'RED', 'BAT', 'BUS', 'FOX', 'GEM', 'ICE', 'KEY', 'LOG', 'NET', 'OAK', 'PIE', 'SKY', 'TEA', 'VAN', 'WEB', 'ZIP', 'ARM', 'BAG', 'CAR'];

function codeWord(rng, d) {
  const shift = randInt(rng, d === 0 ? 1 : 2, d === 0 ? 2 : d === 1 ? 4 : 6);
  const shiftWord = (word, k) =>
    word
      .split('')
      .map((c) => letter(c.charCodeAt(0) - 65 + k))
      .join('');
  const words = shuffled(CODE_WORDS, rng);
  const [example, target] = words;
  const answer = shiftWord(target, shift);
  const candidates = [
    shiftWord(target, shift + 1),
    shiftWord(target, shift - 1),
    shiftWord(target, shift + 2),
    shiftWord(target, shift - 2),
  ];
  const options = [];
  const seen = new Set([answer]);
  for (const c of candidates) {
    if (seen.has(c) || c === example || c === target) continue;
    seen.add(c);
    options.push(c);
    if (options.length === 3) break;
  }
  return {
    type: 'code',
    prompt: `In a secret code, ${example} is written as ${shiftWord(example, shift)}. How is ${target} written?`,
    answer,
    options: shuffled([answer, ...options], rng),
  };
}

const ANALOGIES = [
  { prompt: 'Hand is to glove as foot is to ___', answer: 'sock', options: ['sock', 'shoe', 'toe', 'leg'] },
  { prompt: 'Bird is to nest as bee is to ___', answer: 'hive', options: ['hive', 'honey', 'flower', 'wing'] },
  { prompt: 'Doctor is to hospital as teacher is to ___', answer: 'school', options: ['school', 'book', 'student', 'pencil'] },
  { prompt: 'Hot is to cold as up is to ___', answer: 'down', options: ['down', 'high', 'top', 'sky'] },
  { prompt: 'Puppy is to dog as kitten is to ___', answer: 'cat', options: ['cat', 'mouse', 'paw', 'lion'] },
  { prompt: 'Pen is to write as knife is to ___', answer: 'cut', options: ['cut', 'sharp', 'kitchen', 'metal'] },
  { prompt: 'Author is to book as composer is to ___', answer: 'symphony', options: ['symphony', 'piano', 'violin', 'concert'] },
  { prompt: 'Fish is to swim as bird is to ___', answer: 'fly', options: ['fly', 'sing', 'feather', 'tree'] },
  { prompt: 'Eye is to see as ear is to ___', answer: 'hear', options: ['hear', 'sound', 'nose', 'loud'] },
  { prompt: 'Wheel is to car as sail is to ___', answer: 'boat', options: ['boat', 'wind', 'mast', 'water'] },
  { prompt: 'Library is to books as gallery is to ___', answer: 'paintings', options: ['paintings', 'artists', 'museum', 'frames'] },
  { prompt: 'Baker is to bread as tailor is to ___', answer: 'clothes', options: ['clothes', 'scissors', 'fabric', 'thread'] },
  { prompt: 'Day is to night as summer is to ___', answer: 'winter', options: ['winter', 'autumn', 'spring', 'sun'] },
  { prompt: 'Diamond is to hard as rubber is to ___', answer: 'soft', options: ['soft', 'bouncy', 'elastic', 'rubber'] },
  { prompt: 'Penguin is to Antarctica as camel is to ___', answer: 'desert', options: ['desert', 'Egypt', 'sand', 'oasis'] },
  { prompt: 'Novel is to chapter as house is to ___', answer: 'room', options: ['room', 'roof', 'brick', 'garden'] },
  { prompt: 'Clock is to time as thermometer is to ___', answer: 'temperature', options: ['temperature', 'weather', 'heat', 'mercury'] },
  { prompt: 'Sculptor is to clay as painter is to ___', answer: 'canvas', options: ['canvas', 'brush', 'paint', 'gallery'] },
  { prompt: 'Seed is to tree as egg is to ___', answer: 'bird', options: ['bird', 'yolk', 'nest', 'shell'] },
  { prompt: 'Singer is to song as dancer is to ___', answer: 'dance', options: ['dance', 'stage', 'music', 'ballet'] },
  { prompt: 'Map is to country as blueprint is to ___', answer: 'building', options: ['building', 'architect', 'ruler', 'paper'] },
  { prompt: 'Thirst is to water as hunger is to ___', answer: 'food', options: ['food', 'eat', 'stomach', 'meal'] },
  { prompt: 'Penny is to dollar as inch is to ___', answer: 'foot', options: ['foot', 'yard', 'meter', 'ruler'] },
  { prompt: 'Mask is to face as helmet is to ___', answer: 'head', options: ['head', 'bike', 'armour', 'shield'] },
];

function analogy(rng) {
  const item = pick(rng, ANALOGIES);
  return {
    type: 'analogy',
    prompt: item.prompt,
    answer: item.answer,
    options: shuffled(item.options, rng),
  };
}

const TYPE_WEIGHTS = [
  ['series', 34],
  ['odd', 20],
  ['letters', 18],
  ['code', 12],
  ['analogy', 16],
];

function pickType(rng, counts) {
  const pool = TYPE_WEIGHTS.map(([type, weight]) => {
    const used = counts[type] || 0;
    return [type, used >= 2 ? weight * 0.15 : used === 1 ? weight * 0.6 : weight];
  });
  const total = pool.reduce((sum, [, w]) => sum + w, 0);
  let roll = rng() * total;
  for (const [type, w] of pool) {
    roll -= w;
    if (roll <= 0) return type;
  }
  return 'series';
}

function makePuzzle(type, rng, d) {
  if (type === 'series') return pick(rng, SERIES_MAKERS)(rng, d);
  if (type === 'odd') return oddOneOut(rng, d);
  if (type === 'letters') return letterSeries(rng, d);
  if (type === 'code') return codeWord(rng, d);
  return analogy(rng);
}

export function generateReasoningLevel(level) {
  const clamped = Math.min(100, Math.max(1, Math.round(level)));
  const d = difficultyOf(clamped);
  const rng = mulberry32(0x7a11 + clamped * 40503);
  const counts = {};
  const seen = new Set();
  const out = [];
  let guard = 0;
  while (out.length < REASONING_QUESTIONS_PER_LEVEL && guard < 120) {
    guard += 1;
    const type = pickType(rng, counts);
    const puzzle = makePuzzle(type, rng, d);
    if (seen.has(puzzle.prompt)) continue;
    if (new Set(puzzle.options).size !== 4 || !puzzle.options.includes(puzzle.answer)) continue;
    seen.add(puzzle.prompt);
    counts[type] = (counts[type] || 0) + 1;
    out.push(puzzle);
  }
  return out;
}
