// צי הרכבות (r7-trains): מה נוסע, מאיזה דגם, ובאיזה לוח זמנים. הדגמים: train_mesh (עירונית), train_ic (בינעירונית), train_steam (קיטור), train_freight (משא).
// הקו הוא לולאה של שתי מסילות; נוסעים בימין. בכל מסילה כמה רכבות אחת אחרי השנייה, במרווח בטוח (train.js · headway):
//   כיוון ‎+1: עירונית A · עירונית C · בינעירונית I (עוצרת רק בתחנות הגדולות)
//   כיוון ‎−1: עירונית B · עירונית D · ומקום אחד מתחלף: רכבת הקיטור לתיירים ביום (9:00–17:00), ורכבת משא ארוכה בשאר השעות.
// ההחלפה — רק כשהרכבת רחוקה מהשחקן, כך שאף פעם לא רואים אותה קורית.
import * as THREE from 'three';
import { buildTrainCar, prepSigns, setSigns } from './train_mesh.js';
import { buildICCar } from './train_ic.js';
import { buildSteamLoco, buildSteamTender, buildSteamCoach, spinSteam, chimney } from './train_steam.js';
import { buildFreightLoco, buildFlat, buildTank, buildAuto, buildHopper, buildBox } from './train_freight.js';

export const KINDS = {
  urban: { name: 'עירונית', full: 'הרכבת העירונית', vmax: 17, acc: 0.75, brk: 0.9, dwell: 22, stops: null, sound: 'urban', color: '#1597AD' },
  ic: { name: 'בינעירונית', full: 'הבינעירונית — קו שדה התעופה', vmax: 25, acc: 0.8, brk: 0.95, dwell: 24, stops: ['st_airport', 'st_port', 'st_center', 'st_mall', 'st_sports'], sound: 'ic', color: '#D3202E' },
  steam: { name: 'קיטור', full: 'רכבת הנוסטלגיה', vmax: 11.5, acc: 0.42, brk: 0.7, dwell: 28, stops: ['st_port', 'st_oldtown', 'st_park', 'st_suburbs'], sound: 'steam', color: '#7d2430' },
  cargo: { name: 'משא', full: 'רכבת משא', vmax: 11, acc: 0.3, brk: 0.55, dwell: 0, stops: [], sound: 'diesel', color: '#E06A1F' },
};
export const STEAM_HOURS = [9, 17];
/** מי במקום המתחלף בשעה tod */
export const slotKind = (tod) => (tod >= STEAM_HOURS[0] && tod < STEAM_HOURS[1] ? 'steam' : 'cargo');
export const LINES = [
  { id: 'A', dir: 1, kinds: ['urban'], at: 0.01 }, { id: 'B', dir: -1, kinds: ['urban'], at: 0.5 },
  { id: 'C', dir: 1, kinds: ['urban'], at: 0.52 }, { id: 'D', dir: -1, kinds: ['urban'], at: 0.98 },
  { id: 'I', dir: 1, kinds: ['ic'], at: 0.76 }, { id: 'S', dir: -1, kinds: ['steam', 'cargo'], at: 0.24 },
];

const L = 19.5, D = [-L / 4, L / 4], GAP = 0.8;
const first = () => { const q = buildSteamCoach(false); return { ...q, plan: { ...q.plan, gang: [false, true] } }; }; // הקרון הראשון: אין מעבר אל הטנדר
const consist = {
  urban: (n) => [() => buildTrainCar(L, true, false, D, n), () => buildTrainCar(L, false, false, D, n + 1), () => buildTrainCar(L, false, true, D, n + 2)],
  ic: (n) => [() => buildICCar(true, false, n), () => buildICCar(false, false, n + 1), () => buildICCar(false, true, n + 2)],
  steam: () => [() => ({ ...buildSteamLoco(), chimney }), buildSteamTender, first, () => buildSteamCoach(false), () => buildSteamCoach(true)],
  cargo: () => [buildFreightLoco, () => buildTank(0), () => buildTank(1), () => buildAuto(0), () => buildHopper(0), () => buildHopper(1), () => buildBox(0), () => { const f = buildFlat(1); return { geo: f.mk(false, true), far: f.full(), L: f.L, gap: f.gap }; }],
};
const cache = new Map(); // דגם אחד לכל סוג קרון: הנורמלים, הצבעים והגרסה הרחוקה משותפים לכל הרכבות
function typeOf(kind, k, n) {
  const key = kind + k; let T = cache.get(key);
  if (!T) { T = consist[kind](n)[k](); T.leaves = T.leaves || []; T.signs = T.signs || []; T.gap = T.gap ?? GAP; prepSigns(T.geo, T.signs); cache.set(key, T); }
  return T;
}
/** רכבת אחת מוכנה: { kind, units: [{ grp, geo, L, off (מהחזית למרכז), plan, … }], len }. הכנפיים והשלטים — לכל קרון משלו */
export function buildConsist(kind, id, mat, seed = 0) {
  const units = [], n = consist[kind](0).length; let off = 0;
  for (let k = 0; k < n; k++) {
    const T = typeOf(kind, k, k + 1), A = T.geo.attributes, own = T.leaves.length || T.wheels, geo = own || T.signs.length ? new THREE.BufferGeometry() : T.geo;
    if (geo !== T.geo) { geo.setAttribute('position', own ? A.position.clone() : A.position); geo.setAttribute('normal', A.normal); geo.setAttribute('color', A.color); geo.setAttribute('uv', T.signs.length ? A.uv.clone() : A.uv); geo.boundingSphere = T.geo.boundingSphere.clone(); geo.userData.signFlip = T.geo.userData.signFlip; }
    const body = new THREE.Mesh(geo, mat); body.castShadow = true;
    const grp = new THREE.Group(); grp.add(body); grp.name = `train-${id}-${k}`; grp.userData.farParts = T.far; grp.userData.farAll = true;
    units.push({ grp, geo, base: A.position.array, L: T.L, off: off + T.L / 2, leaves: T.leaves, signs: T.signs, plan: T.plan || null, T, wheels: T.wheels || null, mains: T.mains || null, chimney: T.chimney || null, open: 0, x: 0, y: 0, z: 0, h: 0, p: 0 });
    off += T.L + (k < n - 1 ? T.gap : 0);
  }
  void seed;
  return { kind, units, len: off };
}
/** מצב הדלתות: רק הקודקודים של כנפי צד הרציף, ורק כשזזות */
export function setDoors(u, open) {
  const o = Math.round(open * 100) / 100; if (o === u.open || !u.leaves.length) return; u.open = o;
  const at = u.geo.attributes.position, a = at.array; at.clearUpdateRanges();
  for (const l of u.leaves) { for (let i = l.i0 * 3 + 2, e = (l.i0 + l.n) * 3; i < e; i += 3) a[i] = u.base[i] + l.sgn * o; at.addUpdateRange(l.i0 * 3, l.n * 3); }
  at.needsUpdate = true;
}
export const showSigns = (C, i) => { for (const u of C.units) if (u.signs.length) setSigns(u.geo, u.signs, i); };
/** גלגלי הקיטור והמוטות (רק מקרוב): d — כמה מטרים נסעה */
export function spinWheels(u, d) { if (!u.wheels || Math.abs(d - (u.spun ?? 1e9)) < 0.015) return; u.spun = d; spinSteam(u, u.base, d); }
