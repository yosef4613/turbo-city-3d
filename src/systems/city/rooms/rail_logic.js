// תחנת הרכבת — החישובים (בלי three ובלי דפדפן): התחנות לפי הסדר על הקו, הדרך הקצרה, מחיר, זמן, הרכבת האמיתית הבאה, ונקודת היציאה.
import { railPath } from '../../../shared/rail.js';

export const FARE = { base: 10, stop: 4, aboard: 5 }; // כרטיס: בסיס + לכל תחנה · תוספת אצל הכרטיסן בקרון (רכבל 20, מעבורת 40, כרטיסיית אוטובוס 40)
const SPEED = 15, DWELL = 24; // הרכבת שנוסעת בעיר: מהירות ממוצעת וזמן עצירה (traffic/train.js)
const cache = new WeakMap();

export function lineOf(world) {
  let L = cache.get(world); if (L) return L;
  const path = railPath(world.rail), st = (world.rail.stations || []).map((s) => ({ ...s, short: String(s.name).replace(/^תחנת /, '').replace(' — שדה התעופה', '') })).sort((a, b) => a.s - b.s);
  L = { path, L: path.L, st, idx: new Map(st.map((s, i) => [s.id, i])) }; cache.set(world, L); return L;
}
/** הנסיעה בין שתי תחנות בכיוון הקצר: {dir, dist, stops, via[], fare, mins, platform} */
export function trip(world, from, to) {
  const { L, st, idx } = lineOf(world), a = idx.get(from), b = idx.get(to), n = st.length; if (a == null || b == null || a === b) return null;
  const fwd = (((st[b].s - st[a].s) % L) + L) % L, dir = fwd <= L - fwd ? 1 : -1, dist = dir > 0 ? fwd : L - fwd, via = [];
  for (let i = (a + dir + n) % n; i !== b; i = (i + dir + n) % n) via.push(st[i].id);
  const stops = via.length + 1;
  return { from, to, dir, dist: Math.round(dist), stops, via, fare: FARE.base + FARE.stop * stops, mins: Math.round(dist / 60) + 3 * stops, platform: dir > 0 ? 1 : 2 };
}
/** בעוד כמה דקות משחק (שנייה = דקה) הרכבת הבאה בכיוון dir תעמוד בתחנה. trains — מ-traffic/train.js; בלי — לפי השעון. 0 — עומדת ברציף עכשיו */
export function nextTrain(world, id, dir, trains, tod = 12) {
  const { L, st, idx } = lineOf(world), S = st[idx.get(id)]; let best = null;
  for (const T of trains || []) {
    if (T.dir !== dir || (T.stops && !T.stops.includes(id))) continue; if (T.at && T.at.id === id) return 0;
    const d = (((dir > 0 ? S.s - T.s : T.s - S.s) % L) + L) % L; let stops = T.at ? 0.5 : 0;
    for (const q of st) { if (q.id === id || (T.at && T.at.id === q.id) || (T.stops && !T.stops.includes(q.id))) continue; const e = (((dir > 0 ? q.s - T.s : T.s - q.s) % L) + L) % L; if (e < d) stops++; }
    const m = Math.max(1, Math.round(d / SPEED + stops * DWELL)); if (best == null || m < best) best = m;
  }
  if (best != null) return best;
  const every = Math.round(L / SPEED + st.length * DWELL), off = Math.round(((dir > 0 ? S.s : L - S.s) / L) * every); return (((off - Math.round(tod * 60)) % every) + every) % every;
}
/** שורות הלוח: לכל יעד — רציף, הרכבת הבאה, משך ומחיר; לפי הסדר שיוצאים */
export function departures(world, id, trains, tod) {
  const eta = { 1: nextTrain(world, id, 1, trains, tod), [-1]: nextTrain(world, id, -1, trains, tod) };
  return lineOf(world).st.filter((s) => s.id !== id).map((s) => { const t = trip(world, id, s.id); return { ...t, name: s.short, eta: eta[t.dir] }; }).sort((a, b) => a.eta - b.eta || a.stops - b.stops);
}
/** משימה שנוסעים בה ברכב, נגד השעון או במרדף — הרכבת הייתה משאירה את הרכב מאחור ושוברת אותה. null — מותר, אחרת הסיבה */
const FREE = new Set(['talk', 'scene', 'home_scene', 'home_sleep', 'home_put', 'home_film', 'home_leave', 'legend']);
export function whyNot(api) {
  const call = (id, fn) => { try { const s = api(id); return s && s[fn] ? s[fn]() : null; } catch { return null; } };
  if ((call('police', 'wanted') || 0) > 0) return 'המשטרה מחפשת אותך. הכרטיסן לא סוגר דלתות.';
  const a = call('missions', 'active'); if (!a) return null;
  if (a.scene || a.locked) return 'רגע, עוד מדברים איתך.';
  if (a.timeLeft == null && FREE.has(a.type)) return null;
  return `באמצע משימה (${a.title}). מסיימים אותה ואז נוסעים.`;
}
/** איפה עומדים אחרי ההגעה: על השביל שבין היציאה של התחנה למדרכה. free(x, z) — בודק שהמקום פנוי */
export function exitSpot(st, free) {
  const e = st.exit, w = e.walk || [e.x, e.z - 6], L = Math.hypot(w[0] - e.x, w[1] - e.z) || 1, ux = (w[0] - e.x) / L, uz = (w[1] - e.z) / L, heading = (Math.atan2(ux, -uz) + Math.PI * 2) % (Math.PI * 2);
  for (let d = Math.min(3.6, L); d <= Math.max(L, 3.6) + 3; d += 0.4) for (const q of [0, 0.7, -0.7, 1.4, -1.4]) { const x = e.x + ux * d - uz * q, z = e.z + uz * d + ux * q; if (free(x, z)) return { x, z, heading }; }
  for (let r = 3; r < 26; r += 1) for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, x = w[0] + Math.cos(a) * (r - 3), z = w[1] + Math.sin(a) * (r - 3); if (free(x, z)) return { x, z, heading }; }
  return { x: w[0], z: w[1], heading };
}
