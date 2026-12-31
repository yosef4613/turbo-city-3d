// כלי הבית שיוסף קנה (shared/belongings.js · HOME) — במקום שלהם בבית: סירים וקומקום על הכיריים, צלחות וכוסות על שולחן האוכל,
// אגרטל על השולחן הקטן, מנורה על השידה, ארגז לחם על השיש, שעון על קיר פנוי. הם מחליפים את החפץ הרגיל שעמד שם (לא עומדים
// בתוכו), חלק מאותה רשת ומאותו חומר של הפנים (interior8.js, ב-Worker) — בלי קריאת ציור נוספת ובלי לחסום הליכה.
// planKeep — לפני הבנייה: איזה פריט על איזה רהיט, לכל רמות הבית. draw* — נקראות מ-furniture8.js, במערכת המקומית של הרהיט.
import { K } from '../geom.js';
import { S, mul, mix } from '../inside.js';
import * as Pr from '../props.js';
import { HOME, GADGETS, PRIZES } from '../../../shared/belongings.js';

// הצבעים לפי סוג — מחושב בשימוש הראשון ולא בטעינת המודול (הנתונים יושבים בקובץ בנייה אחר, שנטען אולי אחרי זה)
let TAB = null;
const col = (kind) => { if (!TAB) { const h = (s) => parseInt(s.slice(1), 16); TAB = Object.fromEntries(HOME.concat(GADGETS, PRIZES).map((x) => [x.kind, { c: h(x.color), t: h(x.trim) }])); } return TAB[kind]; };
const kindOf = (id) => { const x = HOME.concat(GADGETS, PRIZES).find((q) => q.id === id); return x ? x.kind : null; };
const SB = { bottom: true };
const b0 = (B, w, h, d, x, y0, z, c, k, skip = null, ry = 0) => B.box(w, h, d, x, y0 + h / 2, z, c, k, ry, skip);

// הרהיטים שעליהם כל פריט יכול לעמוד, לפי הסדר
const TABLE = /^table\d/, big = (it) => TABLE.test(it.k) && it.x1 - it.x0 > 1.2;
const WANT = {
  pots: [(it) => it.k === 'stove'], kettle: [(it) => it.k === 'stove'],
  plates: [(it) => TABLE.test(it.k)], glasses: [big, (it) => it.k === 'cabinet'],
  vase: [(it) => it.k === 'coffee' && it.f === 0, big, (it) => it.k === 'cabinet', (it) => it.k === 'coffee'],
  lamp: [(it) => it.k === 'night', (it) => it.k === 'vanity', (it) => it.k === 'desk', (it) => it.k === 'cabinet'],
  carmodel: [(it) => it.k === 'cabinet'], deskbot: [(it) => it.k === 'cabinet'], horizon: [(it) => it.k === 'coffee' && it.f === 0, (it) => it.k === 'coffee', (it) => it.k === 'cabinet'], // מ"אופק טכנולוגיות"
  bread: [(it) => it.k === 'counter', (it) => it.k === 'island'], // בלי שניהם — ארון המילוי במטבח, ואם הוא צר — מעל המקרר (interior8 · kitchen)
};
/** gens — gen() של כל הקומות, own — מזהים מ-HOME, gone(it, f) — פריט שלא יצויר. מחזיר { on: Map(רהיט → {סוג: true}), clock, bread, spots } */
export function planKeep(gens, own, gone) {
  const kinds = new Set((own || []).map(kindOf).filter(Boolean)), on = new Map(), all = [];
  gens.forEach((g, f) => { for (const it of g.items) if (!gone(it, f) && !it.p) all.push(Object.assign(it, { f })); });
  const P = { on, clock: kinds.has('clock'), bread: false, fridge: null, spots: [] }; // spots — איפה כל פריט עומד (לבדיקות ולצילום)
  for (const kind of kinds) {
    if (!WANT[kind]) continue;
    let it = null; for (const w of WANT[kind]) if ((it = all.find((q) => w(q) && !(kind === 'glasses' && q.k === 'cabinet' && (on.get(q) || {}).vase)))) break;
    if (!it) { if (kind === 'bread') { P.bread = true; const fr = all.find((q) => q.k === 'fridge'); if (fr) { P.fridge = fr; on.set(fr, { top: true }); } } continue; }
    if (!on.has(it)) on.set(it, {}); on.get(it)[kind] = true;
  }
  // הפרסים מהפארק: כולם על מדף אחד — מעל המזנון, ובלעדיו על ארון נמוך
  const won = PRIZES.filter((x) => kinds.has(x.kind)).map((x) => x.kind);
  if (won.length) { const it = [(q) => q.k === 'cabinet', (q) => q.k === 'toys', (q) => q.k === 'shoes', (q) => q.k === 'books', (q) => q.k === 'seforim', (q) => q.k === 'night'].reduce((r, w) => r || all.find(w), null); if (it) { if (!on.has(it)) on.set(it, {}); on.get(it).prizes = won; P.prizes = it; } }
  return P;
}

// ---- הציור (המקור — מרכז הרהיט, h — פני הרהיט, החזית ל-‎+Z) ----
export function pots(B, w, h, small = true) { // שלושה סירי אמייל ירוקים עם מכסים וידיות
  const { c, t } = col('pots'), set = (x, z, r, hh) => {
    B.lathe(x, h, z, [[r * 0.9, 0], [r, 0.015], [r, hh - 0.012]], 14, c, S.carpaint); B.lathe(x, h + hh - 0.012, z, [[r * 1.03, 0], [r * 1.03, 0.012]], 14, Pr.SILVER, K.metal);
    B.lathe(x, h + hh, z, [[r * 0.98, 0], [r * 0.8, 0.018], [0.02, 0.03]], 14, mul(c, 1.12), S.carpaint); B.lathe(x, h + hh + 0.028, z, [[0.009, 0], [0.02, 0.012], [0.018, 0.024], [0, 0.028]], 8, t, S.rubber);
    for (const s of [-1, 1]) b0(B, 0.036, 0.013, 0.055, x + s * (r + 0.014), h + hh * 0.74, z, t, S.rubber);
  };
  set(-w / 4, -0.13, 0.1, 0.12); set(w / 4, -0.13, 0.115, 0.175); if (small) set(w / 4, 0.11, 0.078, 0.085);
}
export function kettle(B, x, y, z) { // קומקום אמייל אדום: גוף עגול, זרבובית, ידית קשת
  const { c, t } = col('kettle');
  B.lathe(x, y, z, [[0.082, 0], [0.094, 0.018], [0.09, 0.075], [0.066, 0.118], [0.045, 0.13]], 16, c, S.carpaint); B.lathe(x, y + 0.128, z, [[0.048, 0], [0.034, 0.014], [0.012, 0.02]], 12, mul(c, 1.12), S.carpaint); B.lathe(x, y + 0.146, z, [[0.007, 0], [0.015, 0.01], [0, 0.022]], 8, t, S.rubber);
  B.rod([x + 0.07, y + 0.06, z], [x + 0.125, y + 0.105, z], 0.016, c, S.carpaint, 8); B.rod([x + 0.122, y + 0.102, z], [x + 0.143, y + 0.132, z], 0.012, c, S.carpaint, 8);
  const P = [[-0.074, 0.1], [-0.068, 0.175], [-0.03, 0.215], [0.03, 0.215], [0.066, 0.175], [0.07, 0.108]]; for (let i = 0; i + 1 < P.length; i++) B.rod([x + P[i][0], y + P[i][1], z], [x + P[i + 1][0], y + P[i + 1][1], z], i === 2 ? 0.012 : 0.006, t, S.rubber, 6);
}
const dish = (B, x, y, z, r) => { const { c, t } = col('plates'); B.lathe(x, y, z, [[r * 0.58, 0], [r * 0.97, 0.014]], 16, c, S.carpaint); B.lathe(x, y + 0.014, z, [[r * 0.97, 0], [r, 0.003], [r * 0.82, -0.001]], 16, t, S.carpaint); B.lathe(x, y + 0.013, z, [[r * 0.82, 0], [r * 0.6, -0.006], [0, -0.006]], 16, c, S.carpaint); };
export function plates(B, w, d, h) { // צלחת עם פס כחול מול כל כיסא; בשולחן קטן — ערימה וקערה
  if (w >= 1) { const n = Math.max(1, Math.round(w / 0.75)); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const px = -w / 2 + (w * (i + 0.5)) / n, z = s * (d / 2 - 0.16); dish(B, px, h, z, 0.125); dish(B, px, h + 0.012, z, 0.088); } return; }
  const x = -w / 2 + 0.165, z = d / 2 - 0.17; for (let i = 0; i < 6; i++) dish(B, x, h + i * 0.012, z, 0.13);
}
export function glasses(B, x, h, z, across = false) { // מגש עץ: קנקן וארבע כוסות
  const { c, t } = col('glasses'), G = S.chrome, P = (a, b) => (across ? [x + b, z + a] : [x + a, z + b]);
  { const [px, pz] = P(0, 0); b0(B, across ? 0.23 : 0.33, 0.012, across ? 0.33 : 0.23, px, h, pz, t, K.wood, SB); }
  const y = h + 0.012, [jx, jz] = P(-0.09, 0), pale = mix(c, 0xffffff, 0.35);
  B.lathe(jx, y, jz, [[0.045, 0], [0.056, 0.02], [0.056, 0.11], [0.036, 0.165], [0.046, 0.205], [0.041, 0.205], [0.03, 0.165]], 14, c, G);
  const H = [[0.05, 0.05], [0.088, 0.075], [0.09, 0.13], [0.04, 0.17]]; for (let i = 0; i < 3; i++) B.rod([jx - (across ? 0 : H[i][0]), y + H[i][1], jz - (across ? H[i][0] : 0)], [jx - (across ? 0 : H[i + 1][0]), y + H[i + 1][1], jz - (across ? H[i + 1][0] : 0)], 0.006, c, G, 5);
  for (const [a, b] of [[0.03, -0.055], [0.03, 0.055], [0.115, -0.055], [0.115, 0.055]]) { const [px, pz] = P(a, b); B.lathe(px, y, pz, [[0.026, 0], [0.034, 0.095], [0.03, 0.095], [0.023, 0.012], [0, 0.012]], 10, pale, G); }
}
export function vase(B, x, y, z, s = 1) { // אגרטל כחול עם פס זהוב, זר של פרחים צהובים, לבנים ואדומים
  const { c, t } = col('vase');
  B.lathe(x, y, z, [[0.042 * s, 0], [0.066 * s, 0.05 * s], [0.07 * s, 0.09 * s], [0.045 * s, 0.155 * s], [0.032 * s, 0.185 * s], [0.045 * s, 0.215 * s], [0.03 * s, 0.2 * s]], 14, c, S.carpaint); B.lathe(x, y + 0.095 * s, z, [[0.0705 * s, 0], [0.067 * s, 0.014 * s]], 14, Pr.GOLD, K.metal);
  const F = [t, 0xfaf6ea, 0xd2463a, t, 0xfaf6ea, 0xe88a3a, t, 0xd2463a, 0xfaf6ea];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, q = (i ? 0.045 + 0.055 * Math.sqrt(i / 9) : 0) * s, yy = y + (0.4 - 0.1 * (q / (0.1 * s))) * s, px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q;
    B.rod([x + Math.cos(a) * q * 0.25, y + 0.19 * s, z + Math.sin(a) * q * 0.25], [px, yy, pz], 0.0035 * s, 0x4d7a38, K.leaf, 4);
    B.lathe(px, yy - 0.006 * s, pz, [[0.008 * s, 0], [0.034 * s, 0.014 * s], [0.03 * s, 0.022 * s], [0.012 * s, 0.018 * s]], 8, F[i], K.fabric); B.ball(0.012 * s, px, yy + 0.014 * s, pz, F[i] === t ? 0x8a5420 : 0xe9b52e, K.fabric, 6, 3);
  }
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4, r = 0.075 * s, yy = y + 0.25 * s, e = [x + Math.cos(a) * r, yy + 0.03 * s, z + Math.sin(a) * r], m = 0.02 * s, sx = -Math.sin(a) * m, sz = Math.cos(a) * m, o = [x + Math.cos(a) * 0.02 * s, y + 0.2 * s, z + Math.sin(a) * 0.02 * s], h2 = [(o[0] + e[0]) / 2, (o[1] + e[1]) / 2 + 0.014 * s, (o[2] + e[2]) / 2]; for (const q of [1, -1]) { const p = [h2[0] + sx * q, h2[1], h2[2] + sz * q]; B.tri(...(q > 0 ? [o, p, e] : [o, e, p]), [0, 1, 0], 0x5c8a40, K.leaf); } }
}
export function lamp(B, x, y, z, s = 1) { // מנורה: בסיס פליז, גוף קרמיקה טורקיז, אהיל רחב עם פסים
  const { c, t } = col('lamp');
  B.lathe(x, y, z, [[0.07 * s, 0], [0.07 * s, 0.012 * s], [0.03 * s, 0.022 * s]], 14, t, K.metal); B.lathe(x, y + 0.02 * s, z, [[0.03 * s, 0], [0.066 * s, 0.05 * s], [0.058 * s, 0.1 * s], [0.02 * s, 0.15 * s], [0.011 * s, 0.2 * s]], 14, c, S.carpaint);
  B.lathe(x, y + 0.205 * s, z, [[0.145 * s, 0], [0.095 * s, 0.19 * s]], 18, 0xffe9c0, K.lamp); for (const [r, q] of [[0.147, 0], [0.097, 0.182]]) B.lathe(x, y + (0.2 + q) * s, z, [[r * s, 0], [r * s * 0.985, 0.012 * s]], 18, c, K.fabric);
}
export function bread(B, x, y, z) { // ארגז עץ עם מכסה מעוגל, ידית וכיכר שמציצה
  const { c, t } = col('bread'), w = 0.38, d = 0.24, X = w / 2, Z = d / 2, n = 6, z0 = z - Z, P = [];
  b0(B, w, 0.02, d + 0.02, x, y, z, t, K.wood, SB); b0(B, w, 0.17, 0.014, x, y + 0.02, z0 + 0.007, c, K.wood, SB);
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI / 2; P.push([z0 + 0.02 + (d - 0.02) * Math.cos(a), y + 0.02 + 0.055 + 0.125 * Math.sin(a), Math.cos(a), Math.sin(a)]); }
  B.edge = 0; b0(B, w - 0.02, 0.055, 0.012, x, y + 0.02, z + Z - 0.004, c, K.wood, SB);
  for (let i = 0; i < n; i++) { const [za, ya, na, ma] = P[i], [zb, yb, nb, mb] = P[i + 1]; B.quad([x - X + 0.012, ya, za], [x + X - 0.012, ya, za], [x + X - 0.012, yb, zb], [x - X + 0.012, yb, zb], [0, (ma + mb) / 2, (na + nb) / 2], i % 2 ? mul(c, 0.93) : c, K.wood); }
  for (const s of [-1, 1]) { const px = x + s * X; for (let i = 0; i < n; i++) B.tri(...(s > 0 ? [[px, y + 0.02, z0], [px, P[i + 1][1] + 0.004, P[i + 1][0]], [px, P[i][1], P[i][0] + 0.004]] : [[px, y + 0.02, z0], [px, P[i][1], P[i][0] + 0.004], [px, P[i + 1][1] + 0.004, P[i + 1][0]]]), [s, 0, 0], t, K.wood); B.tri(...(s > 0 ? [[px, y + 0.02, z0], [px, P[0][1], P[0][0] + 0.004], [px, y + 0.02, z + Z]] : [[px, y + 0.02, z0], [px, y + 0.02, z + Z], [px, P[0][1], P[0][0] + 0.004]]), [s, 0, 0], t, K.wood); }
  B.edge = 1; B.rod([x - 0.05, y + 0.1, z + Z + 0.012], [x + 0.05, y + 0.1, z + Z + 0.012], 0.007, Pr.GOLD, K.metal, 6); for (const s of [-1, 1]) B.rod([x + s * 0.045, y + 0.1, z + Z - 0.006], [x + s * 0.045, y + 0.1, z + Z + 0.012], 0.005, Pr.GOLD, K.metal, 5);
}
export function clock(B) { // שעון קיר גדול: טבעת עץ, פס פליז (המקור — המרכז, על הקיר)
  const { c, t } = col('clock'); Pr.wallClock(B, 0.21, c, K.wood); const n = 24, r = 0.19; B.edge = 0;
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.28319, b = ((i + 1) / n) * 6.28319, P = (q, g) => [Math.cos(g) * q, Math.sin(g) * q, 0.0405]; B.quad(P(r - 0.012, a), P(r, a), P(r, b), P(r - 0.012, b), [0, 0, 1], t, K.metal); } B.edge = 1;
}
// ---- מ"אופק טכנולוגיות" ----
export function carmodel(B, x, y, z) { // המכונית המודפסת בכתום אופק, על כן לבן עם שכבות דקות
  const { c, t } = col('carmodel'); b0(B, 0.44, 0.024, 0.2, x, y, z, t, S.carpaint, SB); b0(B, 0.4, 0.004, 0.16, x, y + 0.024, z, 0x2b343d, S.rubber, SB); Pr.toyCar(B, x, y + 0.03, z, 0, c, 1.55); for (let i = 0; i < 3; i++) b0(B, 0.374, 0.002, 0.157, x, y + 0.05 + i * 0.016, z, mul(c, 0.8), K.plain, SB);
}
export function deskbot(B, x, y, z) { // רובוט קטן: גוף מעוגל, ראש עם שתי עיניים מאירות, זרועות ואנטנה
  const { c, t } = col('deskbot'); B.lathe(x, y, z, [[0.06, 0], [0.066, 0.012], [0.05, 0.03], [0.058, 0.05], [0.055, 0.12], [0.02, 0.135]], 14, c, S.carpaint); b0(B, 0.15, 0.09, 0.1, x, y + 0.14, z, c, S.carpaint, SB); b0(B, 0.13, 0.066, 0.006, x, y + 0.152, z + 0.051, 0x18222a, S.carpaint, SB);
  for (const s of [-1, 1]) { b0(B, 0.026, 0.03, 0.004, x + s * 0.03, y + 0.17, z + 0.055, t, K.lamp, SB); B.rod([x + s * 0.058, y + 0.1, z], [x + s * 0.095, y + 0.055, z + 0.03], 0.012, t, S.carpaint, 6); } B.rod([x, y + 0.23, z], [x, y + 0.268, z], 0.004, 0x6b757c, K.metal, 5); B.ball(0.012, x, y + 0.27, z, t, K.lamp, 7, 4);
}
export function horizon(B, x, y, z) { // טבעת אור עומדת, ובתוכה חצי שמש — הסמל של אופק
  const { c, t } = col('horizon'), n = 22, r = 0.1, yc = y + 0.13; B.lathe(x, y, z, [[0.06, 0], [0.06, 0.012], [0.02, 0.024]], 14, t, K.metal);
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.28319, b = ((i + 1) / n) * 6.28319; B.rod([x + Math.cos(a) * r, yc + Math.sin(a) * r, z], [x + Math.cos(b) * r, yc + Math.sin(b) * r, z], 0.009, c, K.lamp, 6); } for (let i = 0; i < 8; i++) { const a = (i / 8) * 3.14159, b = ((i + 1) / 8) * 3.14159; for (const s of [1, -1]) { const A = [x, yc, z + s * 0.004], P = [x + Math.cos(a) * 0.055, yc + Math.sin(a) * 0.055, z + s * 0.004], Q = [x + Math.cos(b) * 0.055, yc + Math.sin(b) * 0.055, z + s * 0.004]; B.tri(...(s > 0 ? [A, P, Q] : [A, Q, P]), [0, 0, s], 0xf07a24, K.lamp); } } B.rod([x - 0.095, yc, z], [x + 0.095, yc, z], 0.004, t, K.metal, 5);
}
// ---- הפרסים מפארק הטיילת ----
const PZ = {
  miniwheel(B, x, y, z, c, t) { b0(B, 0.14, 0.014, 0.07, x, y, z, 0x1e3a70, S.carpaint, SB); const cy = y + 0.13, n = 14, r = 0.085; for (const s of [-1, 1]) B.rod([x + s * 0.055, y + 0.012, z], [x, cy, z], 0.005, t, S.carpaint, 6); for (let i = 0; i < n; i++) { const a = (i / n) * 6.28319, b = ((i + 1) / n) * 6.28319; B.rod([x + Math.cos(a) * r, cy + Math.sin(a) * r, z], [x + Math.cos(b) * r, cy + Math.sin(b) * r, z], 0.0045, t, S.carpaint, 5); if (i % 2) { B.rod([x, cy, z], [x + Math.cos(a) * r, cy + Math.sin(a) * r, z], 0.0018, t, S.carpaint, 4); B.ball(0.011, x + Math.cos(a) * r, cy + Math.sin(a) * r - 0.008, z, i % 4 === 1 ? c : 0x129a94, S.carpaint, 7, 5); } } },
  snowglobe(B, x, y, z, c, t) { B.lathe(x, y, z, [[0.055, 0], [0.052, 0.035], [0.042, 0.042]], 14, t, S.carpaint); B.ball(0.056, x, y + 0.088, z, c, S.chrome, 14, 10); B.ball(0.012, x + 0.02, y + 0.115, z + 0.04, 0xffffff, S.carpaint, 7, 5); },
  bear(B, x, y, z, c, t) { B.ball(0.062, x, y + 0.06, z, c, K.fabric, 10, 7); B.ball(0.047, x, y + 0.148, z, c, K.fabric, 10, 7); B.ball(0.022, x, y + 0.138, z + 0.036, t, K.fabric, 7, 5); B.ball(0.036, x, y + 0.06, z + 0.034, t, K.fabric, 8, 5); for (const s of [-1, 1]) { B.ball(0.018, x + s * 0.036, y + 0.187, z, c, K.fabric, 7, 5); B.ball(0.024, x + s * 0.042, y + 0.022, z + 0.045, c, K.fabric, 7, 5); B.ball(0.021, x + s * 0.062, y + 0.085, z + 0.02, c, K.fabric, 7, 5); B.ball(0.006, x + s * 0.017, y + 0.16, z + 0.043, 0x1b1c20, S.rubber, 5, 4); } B.ball(0.007, x, y + 0.146, z + 0.056, 0x1b1c20, S.rubber, 5, 4); },
  lion(B, x, y, z, c, t) { PZ.bear(B, x, y, z, c, 0xf6e6c6); for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.283; B.ball(0.022, x + Math.cos(a) * 0.053, y + 0.15 + Math.sin(a) * 0.053, z - 0.012, t, K.fabric, 6, 4); } },
  goldball(B, x, y, z, c, t) { B.lathe(x, y, z, [[0.06, 0], [0.06, 0.03], [0.045, 0.04]], 14, t, K.wood); B.lathe(x, y + 0.04, z, [[0.016, 0], [0.012, 0.04], [0.03, 0.055]], 10, c, K.metal); B.ball(0.062, x, y + 0.148, z, c, K.metal, 14, 9); },
  pinwheel(B, x, y, z, c, t) { B.lathe(x, y, z, [[0.045, 0], [0.04, 0.03]], 12, 0x2c7fd0, S.carpaint); B.rod([x, y + 0.02, z], [x, y + 0.21, z], 0.005, 0xf4f1e6, K.wood, 6); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.26, q = a + 0.62, o = [x, y + 0.21, z + 0.012], p = [x + Math.cos(a) * 0.09, y + 0.21 + Math.sin(a) * 0.09, z + 0.012], r = [x + Math.cos(q) * 0.062, y + 0.21 + Math.sin(q) * 0.062, z + 0.03]; B.tri(o, p, r, [0, 0, 1], i % 2 ? t : c, S.carpaint); B.tri(o, r, p, [0, 0, -1], i % 2 ? t : c, S.carpaint); } B.ball(0.01, x, y + 0.21, z + 0.03, 0xf4f1e6, S.carpaint, 6, 4); },
  duck(B, x, y, z, c, t) { B.lathe(x, y, z, [[0.045, 0], [0.066, 0.025], [0.058, 0.055], [0.03, 0.075], [0, 0.08]], 14, c, S.carpaint); B.ball(0.036, x, y + 0.1, z + 0.026, c, S.carpaint, 10, 7); b0(B, 0.032, 0.01, 0.034, x, y + 0.092, z + 0.072, t, S.carpaint, SB); for (const s of [-1, 1]) B.ball(0.006, x + s * 0.016, y + 0.112, z + 0.056, 0x1b1c20, S.rubber, 5, 4); },
  sailboat(B, x, y, z, c, t) { b0(B, 0.17, 0.02, 0.07, x, y, z, 0x7a4e29, K.wood, SB); B.lathe(x, y + 0.02, z, [[0.03, 0], [0.062, 0.035]], 12, c, S.carpaint); b0(B, 0.15, 0.03, 0.05, x, y + 0.032, z, c, S.carpaint, SB); B.rod([x, y + 0.05, z], [x, y + 0.235, z], 0.0045, 0x7a4e29, K.wood, 6); for (const [s, h, w] of [[1, 0.165, 0.07], [-1, 0.13, 0.055]]) for (const q of [1, -1]) { const a = [x + s * 0.007, y + 0.066, z], b = [x + s * w, y + 0.066, z + 0.01], d = [x + s * 0.007, y + 0.066 + h, z]; B.tri(...(q * s > 0 ? [a, b, d] : [a, d, b]), [0, 0, q], s > 0 ? t : 0xd9342b, K.fabric); } },
  bell(B, x, y, z, c, t) { B.lathe(x, y, z, [[0.055, 0], [0.055, 0.02], [0.04, 0.026]], 14, t, K.wood); B.lathe(x, y + 0.045, z, [[0.066, 0], [0.056, 0.014], [0.046, 0.06], [0.03, 0.09], [0.008, 0.1]], 16, c, K.metal); B.rod([x, y + 0.026, z], [x, y + 0.05, z], 0.006, c, K.metal, 6); B.lathe(x, y + 0.143, z, [[0.008, 0], [0.013, 0.02], [0.01, 0.07], [0.015, 0.082], [0, 0.09]], 10, t, K.wood); },
  cup(B, x, y, z, c, t) { B.lathe(x, y, z, [[0.052, 0], [0.052, 0.035], [0.03, 0.04]], 14, t, S.carpaint); B.lathe(x, y + 0.04, z, [[0.026, 0], [0.01, 0.02], [0.01, 0.05], [0.04, 0.08], [0.058, 0.13], [0.062, 0.17], [0.054, 0.17], [0.045, 0.12]], 16, c, K.metal); for (const s of [-1, 1]) { const P = [[0.054, 0.155], [0.088, 0.15], [0.088, 0.11], [0.05, 0.095]]; for (let i = 0; i + 1 < P.length; i++) B.rod([x + s * P[i][0], y + 0.04 + P[i][1], z], [x + s * P[i + 1][0], y + 0.04 + P[i + 1][1], z], 0.006, c, K.metal, 6); } },
};
/** על המזנון (cab): מדרגת עץ נמוכה מאחור, מימין לאגרטל — מתחת לאדן החלון ולא לרוחבו. ברהיט אחר — ישר על פניו */
export function prizes(B, list, w, h, d, cab) {
  let y = h, z = 0, x0 = 0, W = Math.min(w * 0.94, Math.max(0.9, list.length * 0.2 + 0.1));
  if (cab) { W = w - 0.42; x0 = 0.19; y = h + 0.2; z = -d / 2 + 0.1; b0(B, W, 0.022, 0.17, x0, y - 0.022, z, 0x8a5a30, K.wood, SB); for (const s of [-1, 1]) b0(B, 0.022, 0.178, 0.17, x0 + s * (W / 2 - 0.011), h, z, 0x7a4e29, K.wood); }
  list.forEach((k, i) => { const { c, t } = col(k), x = x0 + (list.length > 1 ? -W / 2 + 0.09 + (i * (W - 0.18)) / (list.length - 1) : 0); PZ[k](B, x, y, z, c, t); });
}
