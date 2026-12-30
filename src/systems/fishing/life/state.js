import * as prizes from './prizes.js';
// מה שנשמר מסביב לדיג (מכונה 87): יומן שיאים, מונים, רישיונות, הישגים, משמרות ודג הקיר. חישוב טהור — בלי three ובלי DOM.
export const SIZE_HE = ['קטן', 'בינוני', 'גדול', 'שיא'];
const SIZE_KEY = ['S', 'M', 'L', 'Trophy'];
export function sizeIndex(size) {
  if (Number.isFinite(size)) return Math.max(0, Math.min(3, size | 0));
  const a = SIZE_KEY.indexOf(size); if (a >= 0) return a;
  const b = SIZE_HE.indexOf(size); if (b >= 0) return b;
  return 1;
}

export const fresh = () => ({
  v: 1,
  log: {},       // id → {n, len, kg, value, size, day}
  counts: { total: 0, pond: 0, shore: 0, sea: 0 },
  trophies: [],  // הדגים הטובים ביותר (עד 4) — {id, len, kg, size, value, day}
  ach: {},       // id → יום
  sold: { count: 0, sum: 0 },
  shifts: { sorting: 0, nets: 0 },
  donated: 0,
  pz: prizes.fresh(), // הפרסים (prizes.js)
});

export function restore(s) {
  const d = fresh();
  if (!s || typeof s !== 'object') return d;
  for (const k of Object.keys(d)) {
    const v = s[k];
    if (v == null || k === 'v') continue;
    if (k === 'pz') d.pz = prizes.restore(v);
    else if (Array.isArray(d[k])) { if (Array.isArray(v)) d[k] = v.filter((x) => x && typeof x.id === 'string').slice(0, 4); }
    else if (typeof d[k] === 'object') { if (typeof v === 'object') Object.assign(d[k], v); }
    else if (Number.isFinite(v)) d[k] = v;
  }
  return d;
}

// בית הגידול של תפיסה: לפי נקודת הדיג, ואם אין — לפי המין
export function waterOf(spot, id, spots) {
  const s = spot && Array.isArray(spots) ? spots.find((q) => q.id === spot) : null;
  if (s && s.water) return s.water;
  if (typeof spot === 'string' && /^(sea|F3|boat)/i.test(spot)) return 'sea';
  return String(id).startsWith('FS-LK') ? 'pond' : 'shore';
}

// תפיסה חדשה: מעדכן את היומן, המונים ודגי הקיר. מחזיר {record, newSpecies, trophyWall}
export function record(S, e, water, day) {
  const id = e && e.id;
  if (!id) return { record: false, newSpecies: false, wall: false };
  const si = sizeIndex(e.size), len = Math.round(Number(e.len) || 0), kg = Number(e.kg) || 0, value = Math.round(Number(e.value) || 0);
  const r = S.log[id] || (S.log[id] = { n: 0, len: 0, kg: 0, value: 0, size: 0, day });
  const newSpecies = r.n === 0;
  r.n += 1;
  const prevLen = r.len, isRec = len > r.len;
  if (isRec) { r.len = len; r.day = day; }
  r.kg = Math.max(r.kg, kg); r.value = Math.max(r.value, value); r.size = Math.max(r.size, si);
  S.counts.total += 1;
  if (S.counts[water] != null) S.counts[water] += 1;
  // הקיר: דג אחד לכל מין, לפי דרגה ואז שווי
  const t = { id, len, kg, size: si, value, day };
  const better = (a, b) => b.size - a.size || b.value - a.value || b.len - a.len;
  const i = S.trophies.findIndex((q) => q.id === id);
  let wall = false;
  if (i < 0) { S.trophies.push(t); wall = true; }
  else if (better(S.trophies[i], t) > 0) { S.trophies[i] = t; wall = true; }
  S.trophies.sort(better);
  if (S.trophies.length > 4) S.trophies.length = 4;
  if (wall) wall = S.trophies.includes(t);
  // big — שיא ששווה גביע: ארוך מהקודם בעשרה אחוזים לפחות (בלי זה כל דג שני הוא 'שיא')
  return { record: isRec, big: !newSpecies && len >= prevLen * 1.1, newSpecies, wall };
}

export function stat(S, key) {
  if (key === 'total') return S.counts.total;
  if (key === 'trophy') return Object.values(S.log).some((r) => r.size >= 3) ? 1 : 0;
  if (key === 'bestValue') return Object.values(S.log).reduce((a, r) => Math.max(a, r.value), 0);
  if (key === 'pondSpecies') return Object.keys(S.log).filter((id) => id.startsWith('FS-LK') && S.log[id].n > 0).length;
  if (key === 'species') return Object.values(S.log).filter((r) => r.n > 0).length;
  if (key === 'bestKg') return Object.values(S.log).reduce((a, r) => Math.max(a, r.kg), 0);
  if (key === 'sea') return S.counts.sea;
  if (key === 'sold') return S.sold.sum;
  if (key === 'donated') return S.donated;
  if (key === 'shifts') return (S.shifts.sorting || 0) + (S.shifts.nets || 0);
  if (key === 'released') return S.pz ? S.pz.released : 0;
  if (key === 'orders') return S.pz ? S.pz.ordersDone : 0;
  if (key === 'dayfish') return S.pz ? S.pz.dayfish : 0;
  if (key === 'wins') return S.pz ? S.pz.wins : 0;
  return 0;
}

// הישגים שנפתחו עכשיו (ונרשמים)
export function unlock(S, defs, day) {
  const out = [];
  for (const d of defs || []) {
    if (S.ach[d.id] != null) continue;
    if (stat(S, d.stat) >= d.n) { S.ach[d.id] = day; out.push(d); }
  }
  return out;
}

// כמה חסר לרישיון (water — המונים של מערכת הדיג: {pond, shore, sea})
export function deepProgress(water, need) {
  const n = need || { pond: 15, shore: 10 };
  const pond = Math.min(water.pond || 0, n.pond), shore = Math.min(water.shore || 0, n.shore);
  const left = [n.pond - pond ? `${n.pond - pond} בבריכה` : '', n.shore - shore ? `${n.shore - shore} בחוף` : ''].filter(Boolean);
  return { pond, shore, needPond: n.pond, needShore: n.shore, ready: !left.length, missing: left.length ? 'חסרות תפיסות: ' + left.join(' ו-') : '' };
}
