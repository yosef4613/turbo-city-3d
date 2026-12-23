// גשר המיתרים (r4-bridges) — המתכנן: פונקציות טהורות (בלי three), משותף לעיר (rail.js, bigbridges/cable) ולעולם (keepout).
// גשר בסגנון גשר הכניסה לירושלים על המסילה מעל שפך הנהר: עמוד לבן אחד "שבור" (כמו נבל) על הגדה הדרומית, מוסט לצד
// המזרחי (פנים העיקול), מיתרים ישרים אל קורת העיגון שבין המסילה למעבר, ומעבר להולכי רגל עם ירידה בשתי הגדות.
// מסגרת: s — לאורך המסילה (railPath), o — הסטה לרוחב (+ מזרחה), y מוחלט. y=0 של הסיפון = ראש המסילה.
import { heightAt } from './terrain.js';
import { railPath } from './rail.js';

// העמודים הרגילים שבקצוות (נשארים): s 1234.9 בדרום ו-1465.9 בצפון (לפני קשת 41). ביניהם — הגשר שלנו.
export const CABLE = {
  s0: 1234.9, s1: 1465.9,
  oW: -4.75, oIn: 5.3,           // שפת הסיפון במערב, וקצה קורת העיגון במזרח
  anchor: 4.9,                    // המיתרים: בקורת העיגון, מחוץ למעטפת הרכבת (±4.2)
  walkO: 7.25, walkHW: 1.9,       // ציר המעבר וחצי הרוחב הפנוי
  wA: 1300, wB: 1436,             // הקטע שבו המעבר צמוד לסיפון
  pyl: { s: 1328, o: 16.5 },      // בסיס העמוד
};

let memo = null;
/** התכנון, או null אם המסילה בנתונים אינה זו שהגשר נבנה לה (אז rail.js מצייר גשר רכבת רגיל) */
export function planCableBridge(world) {
  const R = world && world.rail;
  if (!R || R.version !== 2 || !R.loop || !R.y) return null;
  if (memo && memo.rail === R) return memo.plan;
  let plan = null;
  try { plan = build(R); } catch { plan = null; }
  memo = { rail: R, plan };
  return plan;
}

function build(R) {
  const P = railPath(R), C = CABLE, q = {}, a = {}, b = {};
  P.at(1384, q);
  if (Math.hypot(q.x - 1243.8, q.z - 2297.2) > 3 || !(q.y > 6.2 && q.y < 8.5)) return null;
  // נקודה לפי (s, o) — עם נורמל מוחלק (±2 מ', כמו ב-rail.js)
  const at = (s, o = 0, dy = 0) => {
    P.at(s, q); P.at(s - 2, a); P.at(s + 2, b);
    let tx = b.x - a.x, tz = b.z - a.z; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    return { x: q.x - tz * o, z: q.z + tx * o, y: q.y + dy, tx, tz, nx: -tz, nz: tx };
  };
  // ---- המעבר: מהקרקע בדרום, לאורך הסיפון, וקשת אל הגדה הצפונית ----
  const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const walk = []; // [x, z, y, deck?]
  const sS = 1238, up = 0.05;
  const gS = (() => { const p = at(sS, 10.6); return heightAt(p.x, p.z) + 0.06; })();
  for (let s = sS; s < C.wA - 0.1; s += 62 / 10) {
    const t = (s - sS) / (C.wA - sS), p = at(s, 10.6 + (C.walkO - 10.6) * smooth(t));
    const yTop = at(C.wA).y + up;
    walk.push([p.x, p.z, gS + (yTop - gS) * ramp(t), 0]);
  }
  for (let i = 0; i <= 17; i++) { const s = C.wA + ((C.wB - C.wA) * i) / 17, p = at(s, C.walkO, up); walk.push([p.x, p.z, p.y, 1]); }
  {
    const p = at(C.wB, C.walkO, up);
    // קשת ימינה (מזרחה) ברדיוס 11, ומשם לאורך שפת המים אל השטח הפתוח שבין הבניינים
    const r = 11, cx = p.x + p.nx * r, cz = p.z + p.nz * r, h0 = Math.atan2(p.z - cz, p.x - cx), turn = 1.62;
    const pts = [[p.x, p.z]];
    for (let i = 1; i <= 7; i++) { const h = h0 + (turn * i) / 7; pts.push([cx + Math.cos(h) * r, cz + Math.sin(h) * r]); }
    const e = pts[pts.length - 1], E = [1304.5, 2212.6];
    const M = [e[0] + 24, e[1] - 3.6]; // נקודת בקרה (עקומה ריבועית)
    for (let i = 1; i <= 9; i++) { const t = i / 9, u = 1 - t; pts.push([u * u * e[0] + 2 * u * t * M[0] + t * t * E[0], u * u * e[1] + 2 * u * t * M[1] + t * t * E[1]]); }
    let L = 0; const cs = [0];
    for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); cs.push(L); }
    const gE = heightAt(E[0], E[1]) + 0.06;
    for (let i = 1; i < pts.length; i++) walk.push([pts[i][0], pts[i][1], p.y + (gE - p.y) * (1 - ramp(1 - cs[i] / L)), 0]);
  }
  // ---- העמוד: לוח שבור — הרגל נוטה אחורה (הרחק מהנהר), והחלק העליון נשבר קדימה אל המיתרים ----
  const B = at(C.pyl.s, C.pyl.o), T = at(1395), T0 = at(1300);
  let ux = T.x - T0.x, uz = T.z - T0.z; { const l = Math.hypot(ux, uz); ux /= l; uz /= l; } // צפונה, לאורך הגשר
  const ex = -uz, ez = ux; // מזרחה
  const gy = heightAt(B.x, B.z);
  // מוקדים: [לאורך, לרוחב, גובה, חצי אורך החתך, חצי רוחב החתך]
  const spine = [
    [0, 0, gy - 0.6, 3.1, 2.3],
    [-15.5, 3.4, 45, 2.75, 1.75],
    [-11.0, 8.6, 95, 0.75, 0.7],
  ];
  const mast = (h) => { // נקודה על הציר לפי גובה מוחלט
    const k = h < spine[1][2] ? 0 : 1, A = spine[k], D = spine[k + 1], t = Math.max(0, Math.min(1, (h - A[2]) / (D[2] - A[2])));
    const al = A[0] + (D[0] - A[0]) * t, la = A[1] + (D[1] - A[1]) * t;
    return { x: B.x + ux * al + ex * la, z: B.z + uz * al + ez * la, y: h, hl: A[3] + (D[3] - A[3]) * t, hw: A[4] + (D[4] - A[4]) * t };
  };
  // ---- המיתרים: מפתח הנהר (צפונה) והמפתח האחורי (דרומה) ----
  const stays = [];
  const add = (s, h, side) => {
    const d = at(s, C.anchor, 0.42), m = mast(h);
    const f = side * m.hl * 0.86; // על הפאה שפונה אל המיתר
    stays.push({ s, h, side, a: [d.x, d.y, d.z], b: [m.x + ux * f - ex * m.hw * 0.25, h, m.z + uz * f - ez * m.hw * 0.25] });
  };
  const NM = 34, NB = 18;
  for (let i = 0; i < NM; i++) { const t = i / (NM - 1); add(1347 + (1459.5 - 1347) * t, 33 + (92.5 - 33) * Math.pow(t, 0.86), 1); }
  for (let i = 0; i < NB; i++) { const t = i / (NB - 1); add(1311 + (1241 - 1311) * t, 49 + (93.2 - 49) * Math.pow(t, 0.9), -1); }
  // ---- מדרגות מהסיפון אל הרחבה שלרגלי העמוד ----
  const stair = (() => {
    const o = 10.35, top = at(1315.6, o, up), end = at(1303.2, o), g = heightAt(end.x, end.z) + 0.06;
    return { o, hw: 0.95, s0: 1318.4, s1: 1314.8, sE: 1303.2, top, end: { ...end, y: g } };
  })();
  const keep = keepOut(walk, B, at, C);
  return { C, P, at, walk, mast, spine, base: { x: B.x, z: B.z, y: gy }, u: [ux, uz], e: [ex, ez], top: spine[2][2], stays, stair, keep,
    inRange: (s, m = 0) => s >= C.s0 - m && s <= C.s1 + m,
    pathS: [[walk[0][0], walk[0][1]], [1326.5, 2438], [1332.5, 2455.5]], pathN: [[1304.5, 2212.6], [1306.5, 2206], [1304.6, 2194.2]] };
}
// פרופיל רמפה: שיפוע אחיד עם קצוות מעוגלים (0→0, 1→1)
function ramp(t) { t = Math.max(0, Math.min(1, t)); const r = 0.08, k = 1 / (1 - r); return t < r ? (k * t * t) / (2 * r) : t > 1 - r ? 1 - (k * (1 - t) * (1 - t)) / (2 * r) : k * (t - r / 2); }

// בלי עצים: רצועה סביב הסיפון והמעבר (עד 7.5 מ' מציר המעבר) והרחבה של העמוד
function keepOut(walk, B, at, C) {
  const out = [];
  const w = 4.6;
  for (let i = 0; i + 1 < walk.length; i++) {
    const p = walk[i], r = walk[i + 1], l = Math.hypot(r[0] - p[0], r[1] - p[1]) || 1, nx = -(r[1] - p[1]) / l, nz = (r[0] - p[0]) / l;
    out.push([[p[0] + nx * w, p[1] + nz * w], [r[0] + nx * w, r[1] + nz * w], [r[0] - nx * w, r[1] - nz * w], [p[0] - nx * w, p[1] - nz * w]]);
  }
  for (let s = C.s0; s < 1350; s += 12) { const a = at(s, -7), b = at(s + 12, -7), c = at(s + 12, 8), d = at(s, 8); out.push([[a.x, a.z], [b.x, b.z], [c.x, c.z], [d.x, d.z]]); }
  const o = []; for (let i = 0; i < 12; i++) { const h = (i / 12) * Math.PI * 2; o.push([B.x + Math.cos(h) * 13, B.z + Math.sin(h) * 13]); }
  out.push(o);
  return out;
}
