// שירותי הקרקע — דלתות המטוס: פתח כהה עם פנים מוארים, וכנף דלת שזזה. הכול בערכה הקטנה (בלי קריאת ציור נוספת).
// המקום, הגודל והעקמומיות — מהצורה האמיתית של הגוף (planes_q.js: fusShape), אותן נוסחאות שמציירות את קו הדלת.
//   DOORS[type] → [{ key, sd (‎-1 שמאל, 1 ימין), u (מקום לאורך), y0, y1, hw, z, top (דלת מטען: ציר למעלה), v (היקף, לצבע) }]
//   מפתחות: L1, R1 (נוסעים, קדמית משמאל ומימין), L2 (אחורית), C1 (מטען קדמית, ימין), C2 (מטען אחורית, ימין), M (הדלת הראשית של מטוס מטען)
import { TYPES, fusShape } from '../../planes_q.js';
import { C, M } from './kit.js';
import { REG } from './atlas.js';

const CARGO_U = [0.22, 0.72];   // ברירת המחדל; לרחבי־הגוף — t.cd (planes_q.js), לפי המקום שבו המסוע והמעמיס נעצרים
const cl = (x, a, b) => Math.max(a, Math.min(b, x));
function shape(id) {
  const t = Object.assign({}, TYPES[id], { id }); t.L *= t.fit[0];
  const F = fusShape(t), yN = t.yn || 0.17 * t.L;
  return { t, F, yN, X: (a, y) => { const r = F(a), k = cl((y - r.zm) / r.rv, -0.999, 0.999); return r.rs * Math.sqrt(1 - k * k); }, V: (a, y) => { const r = F(a); return Math.acos(cl((y - r.zm) / r.rv, -1, 1)) / 6.28319; } };
}
export const DOORS = {}, SHAPES = {};
for (const id of Object.keys(TYPES)) {
  const S = SHAPES[id] = shape(id), { t, F, yN } = S, L = t.L, Rz = F.Rz, sill = t.zb + 0.84 * Rz, top = Math.min(sill + 1.86, F.zc + 0.9 * Rz), hw = t.fw > 3.5 ? 0.45 : 0.38, D = [];
  const add = (key, sd, u, y0, y1, w, hinge) => { if (y1 - y0 > 0.6) D.push({ key, sd, u, y0, y1, hw: w, z: u * L - yN, top: hinge, v: sd < 0 ? S.V(u * L, (y0 + y1) / 2) : 1 - S.V(u * L, (y0 + y1) / 2) }); };
  if (!t.cargo && t.doors.length) { add('L1', -1, t.doors[0], sill, top, hw, false); add('R1', 1, t.doors[0], sill, top, hw, false); add('L2', -1, t.doors[t.doors.length - 1], sill, top, hw, false); }
  if (!t.high && !t.ga) { const cd = t.cd || CARGO_U, y0 = t.zb + 0.16 * Rz, h = Math.min(1.5, 0.55 * Rz), w = Math.min(1.25, 0.45 * Rz); add('C1', 1, cd[0], y0, y0 + h, w, true); add('C2', 1, cd[1], y0, y0 + h, w, true); }
  if (t.door1) { add('A1', -1, t.door1, t.zb + 0.5 * Rz, F.zc + 0.86 * Rz, 0.4, false); D[D.length - 1].drop = true; }   // סילון מנהלים: הדלת יורדת והופכת למדרגות
  if (t.bigDoor) add('M', -1, t.bigDoor[0], t.zb + 0.32 * Rz, F.zc + 0.78 * Rz, t.bigDoor[1], true);
  else if (t.cargo && !t.visor) add('M', -1, 0.25, sill, F.zc + 0.9 * Rz, 1.7, true);
  DOORS[id] = D;
}

/** הדגמים. הראשית: אמצע הסף על דופן הגוף (דלת נוסעים) או אמצע הציר העליון (דלת מטען) */
export function buildDoors(b) {
  for (const [id, D] of Object.entries(DOORS)) for (const d of D) {
    const S = SHAPES[id], L = S.t.L, a0 = d.u * L - d.hw, a1 = d.u * L + d.hw, am = d.u * L, n = 5, oy = d.top ? d.y1 : d.y0, ox = S.X(am, oy);
    const P = (a, y, o) => [d.sd * (S.X(a, y) + o - ox), y - oy, a - am], Y = Array.from({ length: n + 1 }, (_, i) => d.y0 + (d.y1 - d.y0) * i / n);
    const reg = REG[d.top ? 'hold' : 'galley'];
    b.model(`h:${id}:${d.key}`);
    for (let i = 0; i < n; i++) {
      const v0 = reg[3] + (reg[1] - reg[3]) * i / n, v1 = reg[3] + (reg[1] - reg[3]) * (i + 1) / n, u0 = d.sd < 0 ? reg[0] : reg[2], u1 = d.sd < 0 ? reg[2] : reg[0];
      b.face([P(a0, Y[i], 0.024), P(a1, Y[i], 0.024), P(a1, Y[i + 1], 0.024), P(a0, Y[i + 1], 0.024)], C.black, null, [d.sd, 0, 0], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], M.cabin);
    }
    b.face([P(a0 - 0.05, d.y0 - 0.06, 0.03), P(a1 + 0.05, d.y0 - 0.06, 0.03), P(a1 + 0.05, d.y0, 0.04), P(a0 - 0.05, d.y0, 0.04)], C.alu, null, [d.sd, 0, 0]);
    b.model(`s:${id}:${d.key}`);
    for (let i = 0; i < n; i++) b.face([P(a0, Y[i], 0.03), P(a1, Y[i], 0.03), P(a1, Y[i + 1], 0.03), P(a0, Y[i + 1], 0.03)], '#ffffff', null, [d.sd, 0, 0], null, M.tint);
    b.grp();
    for (let i = 0; i < n; i++) b.face([P(a0, Y[i], -0.09), P(a1, Y[i], -0.09), P(a1, Y[i + 1], -0.09), P(a0, Y[i + 1], -0.09)], '#c6ccc6', null, [-d.sd, 0, 0], null, M.matte);
    b.grp();
    for (const a of [a0, a1]) for (let i = 0; i < n; i++) b.face([P(a, Y[i], 0.03), P(a, Y[i], -0.09), P(a, Y[i + 1], -0.09), P(a, Y[i + 1], 0.03)], C.white2, null, [0, 0, a - am], null, M.matte);
    for (const [y, s] of [[d.y0, -1], [d.y1, 1]]) b.face([P(a0, y, 0.03), P(a1, y, 0.03), P(a1, y, -0.09), P(a0, y, -0.09)], C.white2, null, [0, s, 0], null, M.matte);
    if (d.drop) for (const q of [0.32, 0.68, 1.04, 1.38]) b.box(d.sd * (S.X(am, oy + q) - ox - 0.2), q, 0, 0.24, 0.035, 0.62, C.trim, M.matte);   // המדרגות שעל הצד הפנימי
    if (!d.top) { b.grp(); const y = d.y0 + (d.y1 - d.y0) * 0.68; b.face([P(am - 0.1, y, 0.037), P(am + 0.1, y, 0.037), P(am + 0.1, y + 0.3, 0.037), P(am - 0.1, y + 0.3, 0.037)], C.glass, null, [d.sd, 0, 0]); }
    b.cur.at = { ox: d.sd * ox, oy };
  }
}
/** איפה כנף הדלת כשהיא פתוחה ב-k: {x, y, z, roll} במערכת המטוס */
export function slab(id, d, k, out) {
  const S = SHAPES[id], am = d.u * S.t.L, oy = d.top ? d.y1 : d.y0, ox = S.X(am, oy);
  out.hx = d.sd * ox; out.hy = oy; out.hz = d.z;
  if (d.top) { out.x = d.sd * (ox + 0.03); out.y = oy + 0.02; out.z = d.z; out.roll = d.sd * k * 2.7; }                 // דלת מטען: מסתובבת למעלה סביב הציר
  else if (d.drop) { out.x = d.sd * (ox + 0.02); out.y = oy - 0.02; out.z = d.z; out.roll = -d.sd * k * 2.45; }
  else { const a = Math.min(1, k * 4), m = Math.max(0, (k - 0.25) / 0.75), e = m * m * (3 - 2 * m), dz = e * (d.hw * 2 + 0.14), xn = S.X(am - dz, (d.y0 + d.y1) / 2) - S.X(am, (d.y0 + d.y1) / 2); out.x = d.sd * (ox + a * 0.13 + Math.max(xn, -0.06) * 0.6); out.y = oy; out.z = d.z - dz; out.roll = 0; }   // דלת נוסעים: החוצה ואז קדימה
  return out;
}

/** שני המושבים בתא הטייס, על פני השמשה: [{ x, y, z, yaw, pitch }] (במערכת המטוס) — לצלליות של הטייסים */
const SEATS = new Map();
export function seats(id) {
  let q = SEATS.get(id); if (q) return q;
  if (!SHAPES[id] || !SHAPES[id].F.cab) { SEATS.set(id, q = []); return q; }   // מטוס קל: חלונות אחרים
  const { F, yN } = SHAPES[id], [kx, , kz] = F.ck, C0 = F.cab, zs = F.zc + C0.zs * kz, zh = F.zc + C0.zh * kz, k = Math.min(1, (zh - zs) / 0.42), y = zs + 0.02, ym = (zs + zh) / 2, x = 0.46 * Math.min(1, kx);
  const g = (X, Y, a) => { const r = F(a); return (X / r.rs) ** 2 + ((Y - r.zm) / r.rv) ** 2; }, on = (X, Y) => { let a = 0.02, b = F.xN; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (g(X, Y, m) > 1) a = m; else b = m; } return b; };
  const a0 = on(x, y), a1 = on(x, zh - 0.02), am = on(x, ym), e = 0.05, side = on(x + e, ym) - on(x - e, ym);
  q = [-1, 1].map((sd) => ({ x: sd * x, y, z: a0 - yN - 0.035, yaw: -sd * Math.atan2(side, 2 * e), pitch: Math.atan2(a1 - a0, zh - y), k }));
  void am; SEATS.set(id, q); return q;
}
