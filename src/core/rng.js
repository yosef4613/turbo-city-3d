// מחולל מספרים אקראיים דטרמיניסטי (mulberry32). בסימולציה אסור Math.random — רק ctx.rng(name).
// כל מערכת מקבלת זרם משלה לפי שם, כך שמערכת אחת לא משנה את המספרים של אחרת.

export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seed) {
  let a = (seed >>> 0) || 1;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + (hi - lo) * next(),
    int: (lo, hi) => lo + Math.floor((hi - lo + 1) * next()),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
    state: () => a,
    setState: (s) => { a = s | 0; },
  };
}

// זרמים לפי שם, מתוך זרע משותף
export function createRngHub(seed) {
  const streams = new Map();
  return (name = 'main') => {
    if (!streams.has(name)) streams.set(name, createRng((seed ^ hashStr(name)) >>> 0));
    return streams.get(name);
  };
}
