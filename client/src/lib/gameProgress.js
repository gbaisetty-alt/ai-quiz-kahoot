const KEY_PREFIX = 'quizblitz:game:';

export const LEVEL_COUNT = 100;

const read = (id) => {
  try {
    const raw = localStorage.getItem(`${KEY_PREFIX}${id}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export function loadGameProgress(id) {
  const data = read(id);
  const unlocked = Math.min(LEVEL_COUNT, Math.max(1, Number(data?.unlocked) || 1));
  const best = data && typeof data.best === 'object' && data.best ? data.best : {};
  return { unlocked, best };
}

export function loadAllProgress(ids) {
  const out = {};
  for (const id of ids) out[id] = loadGameProgress(id);
  return out;
}

export function saveLevelResult(id, level, { score = 0 } = {}) {
  const prev = loadGameProgress(id);
  const best = { ...prev.best };
  if (!(Number(best[level]) >= score)) best[level] = score;
  const next = {
    unlocked: Math.max(prev.unlocked, Math.min(LEVEL_COUNT, level + 1)),
    best,
  };
  try {
    localStorage.setItem(`${KEY_PREFIX}${id}`, JSON.stringify(next));
  } catch {
    // storage full or blocked — progress just won't persist
  }
  return next;
}

export function clearedCount(progress) {
  return Object.keys(progress?.best || {}).length;
}

export function resetGameProgress(id) {
  try {
    localStorage.removeItem(`${KEY_PREFIX}${id}`);
  } catch {
    // ignore
  }
}

export function mulberry32(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randInt(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

export function shuffled(list, rng) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
