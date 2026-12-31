// הרציף של נמל המכולות (מכונה 82, r5-port): משטח בטון עם קיר, פגושי גומי, עמודי קשירה, מסילות העגורנים, סימוני הנתיבים
// (docs/v2/r5-port.md), כניסת ויציאת משאיות מרחוב הרציף, מעבר הגוררים שחוצה אותו, ודרך הגוררים למסוף הרכבת.
// הכול באריחים הסטטיים של העיר (env.geo) — בלי קריאת ציור, חומר או טקסטורה משלו.
// הקרקע כאן שטוחה (2.6 מ') וקו המים ישר (shared/terrain.js, SEA_CTRL), כך שמה שרואים הוא מה שעומדים עליו; כל משטח רשום
// ב-QUAY_LIFTS, ו-city.standLift (areas.js) מרים את הנעליים והצללים בדיוק אליו.
import * as THREE from 'three';
import { col, mixCol } from './geo.js';
import { K } from './materials.js';
import { FONT } from './brands.js';
import { ROAD_LIFT, CURB_H } from './roads.js';
import { buildPortYard } from './portyard.js';
import { buildImportYard } from './importyard.js';

export const QUAY = { x0: 1193.6, x1: 1212, z0: 2566, z1: 3040, wallZ0: 2575, wallZ1: 3000 };
/** הערימה החיה: גושי המכולות הקבועים שמרכזם כאן לא מצוירים (landmarks.js), והסימון הישן של החצר מדלג על האזור (areas.js) */
export const LIVE_YARD = { x0: 1217, x1: 1251, z0: 2600, z1: 2778, box: { minX: 1226.2, maxX: 1237.7, minZ: 2612, maxZ: 2765 } };
export const inLiveYard = (x, z) => x > LIVE_YARD.x0 && x < LIVE_YARD.x1 && z > LIVE_YARD.z0 && z < LIVE_YARD.z1;
/** משטחים מצוירים מעל קרקע הפיזיקה: { poly, lift } — נקרא מ-surfaceLift (areas.js) */
export const QUAY_LIFTS = [];

const LIFT = 0.07, M = 0.014; // גובה הבטון (כמו חצר המכולות), והסימונים מעליו
const PM = [K.PLAIN, 0, 3, 0], CONC = [K.CONCRETE, 0, 3, 0], ASPH = [K.ASPHALT, 0, 3, 0];

export function buildPortQuay(world, env, board, cranes) {
  QUAY_LIFTS.length = 0;
  const H = env.H, net = env.net || {};
  const white = col('#E8E8E0'), yellow = col('#F0B818'), black = col('#1D1F21'), red = col('#C8312B'), steel = col('#8C9298');
  const conc = col('#B4AFA5'), concD = col('#8F8B83'), asph = col('#45484b'), worn = col('#8d8a83');
  const y0 = 2.6 + LIFT;
  // מרובע שפונה למעלה: ארבע פינות [x, z] סביב, והגובה מ-yf
  const flat = (g, p, yf, c, par = PM) => {
    const P = p.map(([x, z]) => [x, typeof yf === 'number' ? yf : yf(x, z), z]);
    const ux = P[2][0] - P[0][0], uz = P[2][2] - P[0][2], wx = P[3][0] - P[1][0], wz = P[3][2] - P[1][2]; // לפי האלכסונים (קצה חתוך — משולש)
    if (uz * wx - ux * wz >= 0) g.quadAuto(P[0], P[1], P[2], P[3], c, par); else g.quadAuto(P[0], P[3], P[2], P[1], c, par);
  };
  const rect = (g, xa, xb, za, zb, yf, c, par) => flat(g, [[xa, za], [xb, za], [xb, zb], [xa, zb]], yf, c, par);
  const mark = (xa, xb, za, zb, c, y = y0 + M) => { // סימון, מחולק לאורך כדי שכל חלק יישב באריח שלו
    const st = 60, n = Math.max(1, Math.ceil((zb - za) / st));
    for (let i = 0; i < n; i++) { const a = za + ((zb - za) * i) / n, b = za + ((zb - za) * (i + 1)) / n; rect(env.geo((xa + xb) / 2, (a + b) / 2, 'marks'), xa, xb, a, b, y, c); }
  };
  const dashes = (x, za, zb, w, c, on = 3, off = 5) => { for (let z = za; z + on <= zb; z += on + off) mark(x - w / 2, x + w / 2, z, z + on, c); };
  // חץ כיוון לאורך z (d=‎1 דרומה, ‎-1 צפונה) או לאורך x
  const arrow = (x, z, d, along = 'z', y = y0 + M, c = white) => {
    const g = env.geo(x, z, 'marks'), T = (a, b) => (along === 'z' ? [x + b, z + a * d] : [x + a * d, z + b]);
    flat(g, [T(-2, -0.11), T(0.5, -0.11), T(0.5, 0.11), T(-2, 0.11)], y, c);
    const A = T(0.5, -0.5), B = T(2, 0), D = T(0.5, 0.5); flat(g, [A, B, D, T(0.5, 0)], y, c);
  };
  // פסים אלכסוניים בתוך מלבן ("אין לעמוד"): נחתכים לגבולות
  const hatch = (xa, xb, za, zb, c, y = y0 + M, w = 0.35, gap = 1.6) => {
    const W = xb - xa, g = env.geo((xa + xb) / 2, (za + zb) / 2, 'marks');
    const cl = (z) => Math.max(za, Math.min(zb, z));
    for (let z = za - W; z < zb; z += gap) {
      const p = [[xa, z], [xb, z + W], [xb, z + W + w * 1.4], [xa, z + w * 1.4]];
      if (z >= za && z + W + w * 1.4 <= zb) { flat(g, p, y, c); continue; }
      // קצה: הקו נחתך לפי z (החלק שבפנים בלבד)
      const t0 = Math.max(0, (za - z) / W), t1 = Math.min(1, (zb - z) / W);
      if (t1 - t0 < 0.08) continue;
      const X0 = xa + W * t0, X1 = xa + W * t1;
      flat(g, [[X0, cl(z + W * t0)], [X1, cl(z + W * t1)], [X1, cl(z + W * t1 + w * 1.4)], [X0, cl(z + W * t0 + w * 1.4)]], y, c);
    }
    for (const [a, b, e, f] of [[xa, xa + 0.15, za, zb], [xb - 0.15, xb, za, zb], [xa, xb, za, za + 0.15], [xa, xb, zb - 0.15, zb]]) rect(g, a, b, e, f, y + 0.002, c);
  };

  // ---------- המשטח: לוחות בטון עם גוון שונה מעט ----------
  const { x0, x1, z0, z1, wallZ0, wallZ1 } = QUAY;
  for (let z = z0, i = 0; z < z1; z += 12, i++) {
    const zb = Math.min(z1, z + 12);
    for (let j = 0; j < 2; j++) {
      const xa = j ? 1202.8 : x0, xb = j ? x1 : 1202.8, t = (((i * 7 + j * 13) % 11) / 11) * 0.16;
      rect(env.geo((xa + xb) / 2, (z + zb) / 2, 'ground'), xa, xb, z, zb, y0, mixCol(conc, concD, t), CONC);
    }
  }
  QUAY_LIFTS.push({ poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], lift: LIFT });
  // תפר ניקוז בין הרציף לחצר
  mark(x1 - 0.18, x1 + 0.18, z0, z1, col('#5c5e5f'));

  // ---------- קיר הרציף, שפה מוגבהת צהוב־שחור, פגושים ועמודי קשירה ----------
  const wallC = col('#8b877e'), tide = col('#4b5047');
  for (let z = wallZ0; z < wallZ1; z += 25) {
    const zb = Math.min(wallZ1, z + 25), g = env.geo(x0, (z + zb) / 2, 'walls');
    const W = (ya, yb, c, x = x0) => g.quadAuto([x, ya, z], [x, ya, zb], [x, yb, zb], [x, yb, z], c, PM);
    W(-4, 0.75, tide); W(0.75, 1.95, wallC); W(1.95, y0, mixCol(wallC, conc, 0.5));
    g.quadAuto([x0 - 0.02, 0.75, z], [x0 - 0.02, 0.75, z + 0.12], [x0 - 0.02, y0, z + 0.12], [x0 - 0.02, y0, z], tide, PM);
  }
  for (let z = wallZ0, i = 0; z < wallZ1; z += 2.5, i++) {
    const c = i % 2 ? black : yellow, g = env.geo(x0, z, 'walls'), zb = Math.min(wallZ1, z + 2.5), h = y0 + 0.2, xi = x0 + 0.42;
    g.quadAuto([x0, y0, z], [x0, y0, zb], [x0, h, zb], [x0, h, z], c, PM);
    g.quadAuto([x0, h, z], [x0, h, zb], [xi, h, zb], [xi, h, z], c, PM);
    g.quadAuto([xi, h, z], [xi, h, zb], [xi, y0, zb], [xi, y0, z], c, PM);
  }
  const rubber = col('#1b1c1e'), face = col('#2c5d8f');
  for (let z = wallZ0 + 6; z < wallZ1 - 2; z += 12) {
    const g = env.geo(x0, z, 'walls');
    g.box(x0 - 0.28, 0.55, z, 0.56, 1.3, 1.5, 0, rubber, PM);
    g.box(x0 - 0.66, 0.2, z, 0.2, 2.1, 2.15, 0, face, PM, { topCol: steel });
    g.box(x0 - 0.77, 0.35, z, 0.03, 0.16, 1.85, 0, white, PM);
  }
  for (let z = wallZ0 + 12; z < wallZ1 - 4; z += 24) {
    const x = x0 + 1.35, g = env.geo(x, z, 'walls');
    g.cyl(x, y0, z, 0.42, 0.42, 0.06, 7, steel, PM);
    g.cyl(x, y0 + 0.06, z, 0.24, 0.2, 0.42, 7, yellow, PM, { noTop: true });
    g.cyl(x, y0 + 0.48, z, 0.34, 0.3, 0.2, 7, black, PM, { topCol: yellow });
    env.addCollider({ minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.3, maxZ: z + 0.3, h: 0.7, id: 'port-bollard', y0, y1: y0 + 0.7 }, null);
  }
  // סולמות חילוץ בקיר, אחד לכל 60 מ'
  for (let z = wallZ0 + 24; z < wallZ1; z += 60) {
    const g = env.geo(x0, z, 'walls'), x = x0 - 0.1;
    for (const e of [-0.25, 0.25]) g.quadAuto([x, -0.5, z + e - 0.04], [x, -0.5, z + e + 0.04], [x, y0 + 0.2, z + e + 0.04], [x, y0 + 0.2, z + e - 0.04], red, PM);
    for (let y = -0.2; y < y0; y += 0.4) g.quadAuto([x, y, z - 0.25], [x, y, z + 0.25], [x, y + 0.07, z + 0.25], [x, y + 0.07, z - 0.25], red, PM);
  }

  // ---------- מסילות העגורנים (תעלה כהה, פס פלדה), עצירות בקצוות ----------
  if (cranes.length) {
    const xs = [cranes[0].x - 7.5, cranes[0].x + 7.5], za = 2580, zb = 2992;
    for (const x of xs) {
      mark(x - 0.42, x + 0.42, za, zb, col('#55585a')); mark(x - 0.09, x + 0.09, za, zb, col('#c3c8cc'), y0 + M + 0.012);
      for (const e of [za, zb]) { const g = env.geo(x, e, 'walls'); g.box(x, y0, e, 0.9, 0.9, 1.0, 0, red, PM, { topCol: black }); env.addCollider({ minX: x - 0.45, maxX: x + 0.45, minZ: e - 0.45, maxZ: e + 0.45, h: 1, id: 'port-stop', y0, y1: y0 + 1 }, null); }
    }
    // קו בטיחות אדום־לבן ואזור "אין לעמוד" בין המים למסילה מול כל עגורן
    for (const c of cranes) hatch(x0 + 2.6, xs[0] - 1.6, c.z - 12, c.z + 12, yellow);
    mark(x0 + 2.2, x0 + 2.34, wallZ0 + 2, wallZ1 - 2, red);
  }

  // ---------- נתיבי הגוררים ----------
  const LN = 2603, LS = 3035;
  for (const x of [1205.6, 1210.4]) rect2(x, LN, LS); // צבע הבלאי של הגלגלים
  function rect2(x, a, b) { for (const e of [-0.95, 0.95]) mark(x + e - 0.32, x + e + 0.32, a, b, mixCol(conc, worn, 0.75), y0 + 0.006); }
  mark(1203.0, 1203.16, LN, LS, white); mark(1212.72, 1212.88, LN, 2787, white);
  dashes(1208, LN, LS, 0.16, white);
  for (let z = 2612; z < LS; z += 46) { arrow(1205.6, z, 1); arrow(1210.4, z + 23, 1); }
  // עצירה מתחת לכל עגורן: תיבה צהובה וקו עצירה
  for (const c of cranes) {
    for (const [a, b, d, e] of [[1204.1, 1204.24, c.z - 8, c.z + 8], [1206.96, 1207.1, c.z - 8, c.z + 8], [1204.1, 1207.1, c.z - 8, c.z - 7.8], [1204.1, 1207.1, c.z + 7.6, c.z + 8]]) mark(a, b, d, e, yellow);
  }
  // x=1215 מדרום לערימה החיה
  rect2(1215, 2790, LS); mark(1217.3, 1217.44, 2790, LS, white); dashes(1212.8, 2790, LS, 0.16, white);
  for (let z = 2805; z < LS; z += 46) arrow(1215, z, 1);

  // ---------- הערימה החיה: מסלולי מנוף החצר, הנתיב הפנימי, משבצות הערימה, נתיב המשאיות ----------
  const R = 1232, za = 2604, zb = 2788, runway = col('#77746d');
  for (const x of [R - 13, R + 13]) { mark(x - 0.8, x + 0.8, za, zb, runway, y0 + 0.008); for (const e of [-0.95, 0.8]) mark(x + e, x + e + 0.15, za, zb, yellow); }
  mark(1220.6, 1220.72, LN, 2782, white); mark(1224.5, 1224.62, LN, 2782, white); rect2(1222.5, LN, 2782);
  for (let z = 2620; z < 2780; z += 40) arrow(1222.5, z, -1);
  const S = LIVE_YARD.box;
  for (const x of [S.minX, 1229.05, 1231.95, 1234.85, S.maxX]) mark(x - 0.06, x + 0.06, S.minZ, S.maxZ, white);
  for (const z of [S.minZ, S.maxZ]) mark(S.minX, S.maxX, z - 0.08, z + 0.08, white);
  for (const [a, b] of [[2606, S.minZ - 1], [S.maxZ + 1, 2778]]) hatch(S.minX, S.maxX, a, b, yellow, y0 + M, 0.35, 2.2);
  mark(1239.35, 1239.49, 2597, 2770, white); mark(1243.45, 1243.59, 2600, 2765, white); rect2(1241.5, 2597, 2769);
  for (let z = 2615; z < 2760; z += 40) arrow(1241.5, z, -1);

  // ---------- כניסה ויציאה של משאיות, ומעבר הגוררים ברחוב הרציף ----------
  // הכבישים שליד הנמל, לפי הקו והרוחב שלהם (הרשתות של net עוד לא מלאות בשלב הזה): מרחק מהציר → אספלט או מדרכה
  const segs = [];
  for (const q of net.E || []) for (let i = 0; i + 1 < (q.pts || []).length; i++) { const a = q.pts[i], b = q.pts[i + 1]; if (Math.max(a[0], b[0]) > 1190 && Math.min(a[0], b[0]) < 1420 && Math.max(a[1], b[1]) > 2540 && Math.min(a[1], b[1]) < 3110) segs.push([a[0], a[1], b[0], b[1], q.hw, q.sw || 0]); }
  const kindAt = (x, z) => { // 0 אין · 1 מדרכה · 2 אספלט
    let k = 0;
    for (const s of segs) { const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(s[0] + dx * t - x, s[1] + dz * t - z); if (d <= s[4]) return 2; if (d <= s[4] + s[5]) k = 1; }
    return k;
  };
  const near = (x, z) => (kindAt(x, z) === 2 ? H(x, z) + ROAD_LIFT : null);
  const walkY = (x, z) => (kindAt(x, z) === 1 ? H(x, z) + ROAD_LIFT + CURB_H : null);
  // הגובה המצויר: כביש, מדרכה או קרקע
  const top = (x, z) => { const h = H(x, z), w = walkY(x, z), r = near(x, z); return Math.max(h + LIFT, w != null ? w + 0.02 : 0, r != null ? r + 0.02 : 0); };
  // ירידה מונמכת: מ-xa (החצר) אל xb (שפת הכביש); מרצפים רק עד האספלט, עם שיפוע קצר במקום אבן השפה
  const drive = (xa, xb, a, b, c = asph) => {
    const d = Math.sign(xb - xa), xsn = [xa];
    // שפת הכביש: סוף המדרכה (הרחוק ביותר מבין שלושה חתכים), ובלי מדרכה — האספלט הראשון
    let edge = null, first = xb;
    for (const z of [a, (a + b) / 2, b]) for (let x = xa + d * 0.25; d * (xb - x) > 0; x += d * 0.25) {
      const h = H(x, z);
      if (walkY(x, z) != null && (edge == null || d * (x - edge) > 0)) edge = x;
      if (near(x, z) != null && d * (first - x) > 0) first = x;
    }
    edge = edge == null ? first : edge + d * 0.2;
    for (let x = xa + d * 1; d * (edge - 0.2 * d - x) > 0; x += d * 1) xsn.push(x);
    xsn.push(edge - d * 0.12, edge + d * 0.75);
    const zs = []; for (let z = a; z < b - 0.01; z += Math.min(3, b - a)) zs.push(z); zs.push(b);
    // פרופיל אחד לכל הרוחב: הגובה הגבוה ביותר בכל x, כדי שהמדרכה לא תבצבץ
    const yx = xsn.map((x, i) => { let y = -1e9; for (const z of zs) y = Math.max(y, i === xsn.length - 1 ? H(x, z) + 0.112 : top(x, z)); return y; });
    for (let i = 0; i + 1 < xsn.length; i++) {
      const g = env.geo((xsn[i] + xsn[i + 1]) / 2, (a + b) / 2, 'ground');
      flat(g, [[xsn[i], a], [xsn[i + 1], a], [xsn[i + 1], b], [xsn[i], b]], (x) => (Math.abs(x - xsn[i]) < 1e-6 ? yx[i] : yx[i + 1]), c, ASPH);
      const mg = env.geo((xsn[i] + xsn[i + 1]) / 2, (a + b) / 2, 'marks'), yy = (x) => (Math.abs(x - xsn[i]) < 1e-6 ? yx[i] : yx[i + 1]) + M;
      for (const e of [a + 0.1, b - 0.25]) flat(mg, [[xsn[i], e], [xsn[i + 1], e], [xsn[i + 1], e + 0.15], [xsn[i], e + 0.15]], yy, yellow);
      // דופן קטן בצדדים, שלא רואים מתחת
      for (const e of [a, b]) g.quadAuto([xsn[i], yx[i] - 0.3, e], [xsn[i + 1], yx[i + 1] - 0.3, e], [xsn[i + 1], yx[i + 1], e], [xsn[i], yx[i], e], concD, CONC);
    }
    const lo = Math.min(...yx.slice(0, -1)) - 2.6;
    QUAY_LIFTS.push({ poly: [[xa, a], [edge, a], [edge, b], [xa, b]], lift: Math.max(LIFT, lo) });
    return edge;
  };
  for (const [z, d] of [[2767.5, -1], [2597.5, 1]]) { // d — כיוון הנסיעה על x: כניסה מערבה, יציאה מזרחה
    drive(1288, 1300, z - 3.4, z + 3.4);
    for (const e of [-2.3, 2.3]) for (let x = 1244.5; x < 1287; x += 22) rect(env.geo(x + 10, z, 'marks'), x, Math.min(1287.8, x + 22), z + e - 0.07, z + e + 0.07, y0 + M, white);
    for (const x of [1248, 1272]) arrow(x, z, d, 'x');
  }
  buildImportYard({ env, board, flat, rect, arrow, top, M, lift: (poly, h) => QUAY_LIFTS.push({ poly, lift: h }) }); // מגרש היבוא (r9-import)
  buildPortYard({ env, board, y0, M, drive, rect, arrow }); // השערים, הלולאה הדרומית, עמדת הדלק, מגרש הרכבים, המחסן והתאורה
  // מעבר הגוררים: פסי אזהרה על הכביש, עצירה לכל כיוון, ותמרור לכל צד
  const cz0 = 3028.5, cz1 = 3038, cm = (cz0 + cz1) / 2;
  drive(1288, 1300, cz0, cz1); drive(1312, 1300, cz0, cz1);
  {
    const g = env.geo(1300, cm, 'marks'), ry = (x, z) => { const h = H(x, z), r = near(x, z); return (r != null ? r : h + 0.1) + 0.016; };
    let xa = 1300, xb = 1300; while (xa > 1290 && near(xa - 0.25, cm) != null) xa -= 0.25; while (xb < 1310 && near(xb + 0.25, cm) != null) xb += 0.25;
    xa += 0.8; xb -= 0.8;
    for (let x = xa; x < xb - 0.5; x += 1.5) for (const [a, b] of [[cz0, cz0 + 1.3], [cz1 - 1.3, cz1]]) { const e = Math.min(xb, x + 0.75), k = 0.5; flat(g, [[x, a], [e, a], [Math.min(xb, e + k), b], [Math.min(xb, x + k), b]], ry, yellow); }
    for (let z = cz0 + 1.9; z < cz1 - 1.6; z += 1.9) flat(g, [[xa, z], [xb, z], [xb, z + 0.22], [xa, z + 0.22]], ry, yellow);
    const sign = board.cell(384, 256, (c, w, h) => {
      c.fillStyle = '#F0B818'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1D1F21'; c.lineWidth = 12; c.strokeRect(10, 10, w - 20, h - 20);
      c.fillStyle = '#1D1F21'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl';
      c.font = `900 84px ${FONT}`; c.fillText('זהירות', w / 2, 78, w - 50); c.font = `800 50px ${FONT}`; c.fillText('גוררי נמל', w / 2, 148, w - 50); c.fillText('חוצים', w / 2, 202, w - 50);
    });
    for (const [x, z, f] of [[xb + 1.5, cz1 + 3, 0], [xa - 1.5, cz0 - 3, Math.PI]]) { // f — הפנים אל מי שמגיע
      const y = top(x, z), gg = env.geo(x, z, 'walls');
      gg.cyl(x, y - 0.2, z, 0.06, 0.06, 3.3, 6, steel, PM);
      gg.box(x, y + 2.05, z, 1.42, 0.05, 0.98, 0, steel, PM);
      board.add(sign, new THREE.PlaneGeometry(1.36, 0.92), x, y + 2.54, z + (f ? -0.07 : 0.07), f, [0.06, 0.55]);
      gg.box(x, y + 3.1, z, 0.34, 0.2, 0.3, 0, col('#FF9D14'), [K.GLOW, 0, 3, 0]);
      env.addCollider({ minX: x - 0.12, maxX: x + 0.12, minZ: z - 0.12, maxZ: z + 0.12, h: 3, id: 'port-sign', y0: y, y1: y + 3 }, null);
    }
  }

  // ---------- דרך הגוררים למסוף הרכבת: אספלט שהולך לפי הקרקע, בלי לדרוך על המסילה ----------
  const track = ((world.rail && world.rail.freight && world.rail.freight.pts) || []).filter((p) => p[1] < 3140 && p[0] > 1180);
  const railD = (x, z) => { let d = 1e9; for (let i = 0; i + 1 < track.length; i++) { const a = track[i], b = track[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return d; };
  const road = (xa, xb, a, b, lift = 0.09) => {
    const nx = Math.ceil((xb - xa) / 2.5), nz = Math.ceil((b - a) / 2.5), yf = (x, z) => H(x, z) + lift;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const X0 = xa + ((xb - xa) * i) / nx, X1 = xa + ((xb - xa) * (i + 1)) / nx, Z0 = a + ((b - a) * j) / nz, Z1 = a + ((b - a) * (j + 1)) / nz;
      if (railD((X0 + X1) / 2, (Z0 + Z1) / 2) < 3.4) continue;
      rect(env.geo((X0 + X1) / 2, (Z0 + Z1) / 2, 'ground'), X0, X1, Z0, Z1, yf, asph, ASPH);
    }
    QUAY_LIFTS.push({ poly: [[xa, a], [xb, a], [xb, b], [xa, b]], lift });
  };
  // רחבת מלגזת המכולות מצפון למסילה: בטון, רק איפה שאין כביש ומדרכה
  const free = (x, z) => { const h = H(x, z); return near(x, z) == null && walkY(x, z) == null; };
  for (let x = 1254; x < 1385; x += 3) for (let z = 3040; z < 3066.5; z += 3) {
    const xb = Math.min(1385, x + 3), zb = Math.min(3066.6, z + 3);
    if (x < 1312 && z < 3052) continue;
    let ok = true; for (const u of [x, (x + xb) / 2, xb]) for (const v of [z, (z + zb) / 2, zb]) if (!free(u, v)) ok = false;
    if (ok) { rect(env.geo(x, z, 'ground'), x, xb, z, zb, (p, q) => H(p, q) + LIFT, mixCol(conc, concD, (((x * 7 + z * 3) % 11) / 11) * 0.12), CONC); QUAY_LIFTS.push({ poly: [[x, z], [xb, z], [xb, zb], [x, zb]], lift: LIFT }); }
  }
  road(1385, 1405, 3026, 3094); road(1370, 1385, 3073, 3094); road(1246, 1256, 3073, 3094);
  const line = (xa, xb, a, b, c = white) => { // קו לפי הקרקע
    const L = Math.max(xb - xa, b - a), n = Math.ceil(L / 2.5), alongX = xb - xa > b - a;
    for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, X0 = alongX ? xa + (xb - xa) * t0 : xa, X1 = alongX ? xa + (xb - xa) * t1 : xb, Z0 = alongX ? a : a + (b - a) * t0, Z1 = alongX ? b : a + (b - a) * t1; if (railD((X0 + X1) / 2, (Z0 + Z1) / 2) > 3.6) rect(env.geo((X0 + X1) / 2, (Z0 + Z1) / 2, 'marks'), X0, X1, Z0, Z1, (x, z) => H(x, z) + 0.09 + M, c); }
  };
  line(1404.5, 1404.65, 3026.4, 3093.6); line(1385.4, 1385.55, 3040.5, 3064); line(1370.4, 1404.5, 3093.4, 3093.55); line(1246.3, 1246.45, 3078, 3093.6); line(1255.5, 1255.65, 3074, 3093.6);
  for (let z = 3030; z < 3090; z += 8) line(1395, 1395.15, z, z + 3.5);
}
