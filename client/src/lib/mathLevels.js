import { mulberry32, randInt } from './gameProgress.js';

export const MATH_QUESTIONS_PER_LEVEL = 5;

const BANDS = [
  'Single-digit addition',
  'Subtraction & teen addition',
  'Times tables & 2-digit sums',
  'Division & 2-digit × 1-digit',
  'Order of operations',
  'Percentages, negatives & missing numbers',
  'Simple equations & squares',
  'Multi-step & factors',
  'Both-sides equations & ratios',
  'Two-digit products, powers & remainders',
];

export function mathTopic(level) {
  return BANDS[Math.min(9, Math.floor((level - 1) / 10))];
}

function band0(s, rng) {
  const max = 3 + s;
  const a = randInt(rng, 1, max);
  const b = randInt(rng, 1, max);
  return { prompt: `${a} + ${b}`, answer: a + b };
}

function band1(s, rng) {
  if (s < 5) {
    const a = randInt(rng, 6 + s, 12 + s * 2);
    const b = randInt(rng, 2, a - 1);
    return { prompt: `${a} − ${b}`, answer: a - b };
  }
  const a = randInt(rng, 10, 20 + s * 3);
  const b = randInt(rng, 2, 9);
  return { prompt: `${a} + ${b}`, answer: a + b };
}

function band2(s, rng) {
  if (s < 5) {
    const a = randInt(rng, 2, 5 + s);
    const b = randInt(rng, 2, 9);
    return { prompt: `${a} × ${b}`, answer: a * b };
  }
  const a = randInt(rng, 25, 60 + s * 4);
  const b = randInt(rng, 10, 40);
  return rng() < 0.5
    ? { prompt: `${a} + ${b}`, answer: a + b }
    : { prompt: `${a + b} − ${b}`, answer: a };
}

function band3(s, rng) {
  if (s < 5) {
    const b = randInt(rng, 2, 9);
    const q = randInt(rng, 2, 5 + s * 2);
    return { prompt: `${b * q} ÷ ${b}`, answer: q };
  }
  const a = randInt(rng, 11, 19 + s);
  const b = randInt(rng, 3, 9);
  return { prompt: `${a} × ${b}`, answer: a * b };
}

function band4(s, rng) {
  const kind = s % 3;
  if (kind === 0) {
    const a = randInt(rng, 3, 9);
    const b = randInt(rng, 3, 9);
    const c = randInt(rng, 5, 30);
    const plus = rng() < 0.5;
    return {
      prompt: `${a} × ${b} ${plus ? '+' : '−'} ${c}`,
      answer: plus ? a * b + c : a * b - c,
    };
  }
  if (kind === 1) {
    const a = randInt(rng, 3, 15);
    const b = randInt(rng, 3, 9);
    const c = randInt(rng, 3, 9);
    return { prompt: `${a} + ${b} × ${c}`, answer: a + b * c };
  }
  const a = randInt(rng, 3, 9);
  const b = randInt(rng, 3, 9);
  const c = randInt(rng, 2, 6);
  return { prompt: `(${a} + ${b}) × ${c}`, answer: (a + b) * c };
}

function percentOf(rng, small) {
  const pools = [
    [10, [20, 40, 60, 80, 120, 200]],
    [20, [25, 50, 75, 100, 150, 200]],
    [25, [40, 80, 120, 160, 200, 240]],
    [50, [18, 46, 72, 90, 130, 250]],
    [75, [40, 80, 120, 160, 200, 240]],
  ];
  if (!small) pools.push([5, [60, 80, 140, 180, 220, 300]]);
  const [p, bases] = pools[randInt(rng, 0, pools.length - 1)];
  const base = bases[randInt(rng, 0, bases.length - 1)];
  return { prompt: `What is ${p}% of ${base}?`, answer: (p * base) / 100 };
}

function band5(s, rng) {
  const kind = s % 4;
  if (kind === 0) return percentOf(rng, true);
  if (kind === 1) {
    const a = randInt(rng, 1, 9);
    const b = randInt(rng, a + 1, a + 15);
    return { prompt: `${a} − ${b}`, answer: a - b };
  }
  if (kind === 2) {
    const x = randInt(rng, 3, 12 + s);
    const a = randInt(rng, 4, 20);
    return { prompt: `x + ${a} = ${x + a}. What is x?`, answer: x };
  }
  return percentOf(rng, false);
}

function band6(s, rng) {
  const kind = s % 4;
  if (kind === 0 || kind === 3) {
    const x = randInt(rng, 2, 6 + s);
    const a = randInt(rng, 2, 3 + (s % 6));
    const b = randInt(rng, 1, 12);
    if (kind === 0) {
      return { prompt: `Solve for x:  ${a}x + ${b} = ${a * x + b}`, answer: x };
    }
    return { prompt: `Solve for x:  ${a}x − ${b} = ${a * x - b}`, answer: x };
  }
  if (kind === 1) {
    const n = randInt(rng, 2, 10 + s);
    return { prompt: `${n}²`, answer: n * n };
  }
  const n = randInt(rng, 2, 12 + s);
  return { prompt: `√${n * n}`, answer: n };
}

const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));

function band7(s, rng) {
  const kind = s % 4;
  if (kind === 0) {
    const a = randInt(rng, 3, 12);
    const b = randInt(rng, 2, 9);
    const c = randInt(rng, 2, 6);
    const d = randInt(rng, 2, 9);
    return { prompt: `(${a} + ${b}) × ${c} − ${d}`, answer: (a + b) * c - d };
  }
  if (kind === 1) {
    const base = rng() < 0.6 ? 2 : 3;
    const n = randInt(rng, 2, base === 2 ? 5 + (s % 4) : 3 + (s % 3));
    return { prompt: `${base}^${n}`, answer: base ** n };
  }
  const a = randInt(rng, 2, 12);
  const b = randInt(rng, 2, 12);
  if (kind === 2) return { prompt: `LCM(${a}, ${b})`, answer: (a * b) / gcd(a, b) };
  return { prompt: `GCD(${a}, ${b})`, answer: gcd(a, b) };
}

function band8(s, rng) {
  const kind = s % 4;
  if (kind === 0) {
    const x = randInt(rng, 2, 5 + s);
    const c = randInt(rng, 1, 3);
    const gap = randInt(rng, 2, 3 + (s % 4));
    const a = c + gap;
    const b = randInt(rng, 1, 15);
    const d = gap * x + b;
    return { prompt: `Solve for x:  ${a}x + ${b} = ${c}x + ${d}`, answer: x };
  }
  if (kind === 1) {
    const [p, pairs] = [
      [10, [50, 100, 150, 200, 250, 300]],
      [20, [40, 60, 80, 120, 150, 200]],
      [25, [40, 80, 120, 160, 200, 240]],
      [50, [30, 46, 70, 90, 110, 130]],
    ][randInt(rng, 0, 3)];
    const from = pairs[randInt(rng, 0, pairs.length - 1)];
    const to = from + (from * p) / 100;
    return { prompt: `A price rises from $${from} to $${to}. By what percent did it rise?`, answer: p };
  }
  if (kind === 2) {
    const r1 = randInt(rng, 1, 4);
    const r2 = randInt(rng, r1 + 1, r1 + 4);
    const k = randInt(rng, 3, 9 + (s % 4));
    const total = (r1 + r2) * k;
    return {
      prompt: `$${total} is split in the ratio ${r1}:${r2}. What is the larger share?`,
      answer: r2 * k,
    };
  }
  const x = randInt(rng, 3, 9 + s);
  const a = randInt(rng, 2, 20);
  return { prompt: `If x² + ${a} = ${x * x + a}, what is x?`, answer: x };
}

function band9(s, rng) {
  const kind = s % 5;
  if (kind === 0) {
    const a = randInt(rng, 3, 9 + s);
    const b = randInt(rng, 2, 9);
    return { prompt: `(${a} + ${b})²`, answer: (a + b) ** 2 };
  }
  if (kind === 1) {
    const b = randInt(rng, 3, 12);
    const a = randInt(rng, 50 + s * 10, 180 + s * 20);
    return { prompt: `What is the remainder when ${a} is divided by ${b}?`, answer: a % b };
  }
  if (kind === 2) {
    const a = randInt(rng, 12, 25 + s);
    const b = randInt(rng, 12, 20 + s);
    return { prompt: `${a} × ${b}`, answer: a * b };
  }
  if (kind === 3) {
    const n = randInt(rng, 2, 5);
    const m = randInt(rng, 2, 3);
    return { prompt: `2^${n} + 3^${m}`, answer: 2 ** n + 3 ** m };
  }
  const avg = randInt(rng, 12, 30 + s * 3);
  const d1 = randInt(rng, -7, 7);
  let d2 = randInt(rng, -7, 7);
  if (d2 === d1) d2 += 3;
  const nums = [avg + d1, avg + d2, avg - d1 - d2];
  const shown = nums.every((n) => n > 0) ? nums : [avg - d1, avg - d2, avg + d1 + d2];
  return { prompt: `What is the average of ${shown.join(', ')}?`, answer: avg };
}

export function mathQuestion(level, rng) {
  const clamped = Math.min(100, Math.max(1, Math.round(level)));
  const band = Math.floor((clamped - 1) / 10);
  const s = (clamped - 1) % 10;
  const maker = [band0, band1, band2, band3, band4, band5, band6, band7, band8, band9][band];
  return maker(s, rng);
}

export function generateMathLevel(level) {
  const rng = mulberry32(0x51a7 + level * 2654435761);
  const seen = new Set();
  const out = [];
  let guard = 0;
  while (out.length < MATH_QUESTIONS_PER_LEVEL && guard < 80) {
    guard += 1;
    const q = mathQuestion(level, rng);
    if (seen.has(q.prompt)) continue;
    seen.add(q.prompt);
    out.push(q);
  }
  return out;
}
