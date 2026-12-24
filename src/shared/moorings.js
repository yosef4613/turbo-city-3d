// הסירות החונות (r6-moored) — רישום אחד לכל הסירות הציוריות שקשורות לרציף: המרינה (traffic/transit.js), מעגן המלון והווילות
// באי הדקל (city/island). מי שמצייר סירה רושם אותה כאן עם טווח הקודקודים שלה; systems/boats/moored.js מחליף אותה בסירה
// אמיתית כשיוסף עולה עליה. בלי three ובלי מערכות: נתונים, והסתרה של טווח קודקודים (משולשים בגודל אפס) — בלי קריאות ציור ובלי שיידר.
//
// סירה: { id, type, color, stripe, x, z, h (כיוון החרטום: ‎0 = ‎-Z), L, B, on (מצוירת עכשיו), parts }
// type — סוג הרכב ב-vehicles/specs.js; המידות L × B הן של הציור, והרכב נמתח אליהן (sizedBoat).
const slots = new Map(), order = [];
const piers = []; // מצולעים של רציפים ושובר גלים: [{ id, pts: [[x, z]…], top }]
let rev = 0;

export const MOOR = {
  list: () => order,
  get: (id) => slots.get(id) || null,
  piers: () => piers,
  /** עולה בכל פעם שנרשמו סירות או רציפים */
  get rev() { return rev; },
};

/** רישום סירה (אותו id שוב — מעדכן, המצב on נשמר) */
export function addMooring(o) {
  let s = slots.get(o.id);
  if (s) { Object.assign(s, o); return s; }
  s = { id: '', type: '', color: null, stripe: null, x: 0, z: 0, h: 0, L: 6, B: 2.4, on: true, ...o, parts: new Map() };
  slots.set(s.id, s); order.push(s); rev++;
  return s;
}
export function addPier(id, pts, top) { if (piers.some((p) => p.id === id)) return; piers.push({ id, pts, top }); rev++; }

const ZERO = new Map();
const zeros = (n) => { let z = ZERO.get(n); if (!z) { if (ZERO.size > 8) ZERO.clear(); ZERO.set(n, (z = new Float32Array(n))); } return z; };
function paint(p, on) {
  const a = p.geo.attributes.position, at = p.from * 3, n = (p.to - p.from) * 3;
  if (n <= 0 || a.array.length < at + n) return;
  if (on) { if (!p.keep) return; a.array.set(p.keep, at); p.keep = null; }
  else { if (p.keep) return; p.keep = a.array.slice(at, at + n); a.array.set(zeros(n), at); }
  a.addUpdateRange(at, n); a.needsUpdate = true;
}
/** הקודקודים [from, to) של הגאומטריה geo הם הסירה id. key — איזו רשת (מקרוב / מרחוק / חלונות); רשת חדשה מחליפה את הקודמת */
export function moorPart(id, key, geo, from, to) {
  const s = slots.get(id);
  if (!s) return;
  const p = { geo, from, to, keep: null };
  s.parts.set(key, p);
  if (!s.on) paint(p, false);
}
/** להראות / להסתיר את הסירה הציורית — בכל הרשתות שלה, באותו פריים */
export function showMooring(id, on) {
  const s = slots.get(id);
  if (!s || s.on === !!on) return;
  s.on = !!on;
  for (const p of s.parts.values()) paint(p, s.on);
}
/** המרחק מנקודה אל דופן הסירה (0 — בתוכה) */
export function moorDist(s, x, z) {
  const c = Math.cos(s.h), n = Math.sin(s.h), dx = x - s.x, dz = z - s.z;
  const u = Math.abs(dx * c + dz * n) - s.B / 2, v = Math.abs(-dx * n + dz * c) - s.L / 2;
  return Math.sqrt((u > 0 ? u * u : 0) + (v > 0 ? v * v : 0));
}
export function moorRing(s, grow = 0) {
  const c = Math.cos(s.h), n = Math.sin(s.h), b = s.B / 2 + grow, l = s.L / 2 + grow;
  return [[-b, -l], [b, -l], [b, l], [-b, l]].map(([x, z]) => [s.x + x * c - z * n, s.z + x * n + z * c]);
}
