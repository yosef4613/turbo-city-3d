// כלי רכב — הטרקטור של חוות טורבו (r5-farm, מכונה 88). אותו מבנה כמו buildMoto (mesh_moto.js): shell (צבע + הנהג ב-aDoor = 3),
// detail (מנוע, שלדה, תא, מתכת), lights (פנסים, איתותים, לוחית, הכיתוב "טורבו" מהאטלס של plates.js) ו-glow. הגלגלים — mesh_wheel.js
// (סגנון 'tractor'): גאומטריה אחת בגודל הגלגל האחורי, והקדמי מוקטן במטריצה (tractorWheel). הצירים: x ימינה, y למעלה, z אחורה.
// בלי קבצי תמונה; ההצללה אפויה בצבעי הקודקודים, ולכן המראה זהה כמעט ב-low. רמות: 0 מלא (עד 8,000 משולשים) · 1 קרוב · 2 רחוק —
// הכול ב-shell, כי index.js מסתיר את detail מעל 70 מ'.
import { GeoBuilder, LG, LIGHT_COLORS, lin } from './geo.js';
import { decalUV, TURBO_WORD } from './plates.js';
import { tube, ell, disc, sheet, fender, panel, plate, rider, lightsOf, dim, amber, MAT as M, L_HEAD, L_TAIL } from './mesh_moto.js';

const SX = [-1, 1];
const paint = { c: [1, 1, 1], m: 1 }, paintLo = { c: [1, 1, 1], m: 1, ao: 0.45 };
const fx = (c, mr) => ({ c: lin(c), m: 0, mr: mr || [0, 0.6] });
const YEL = fx('#f2b705', [0, 0.34]), BAND = fx('#14161a', [0, 0.4]), IRON = fx('#2c2f33', [0.35, 0.55]), GRILL = fx('#0b0c0d', [0, 0.7]), MAT_F = fx('#1a1b1d', [0, 0.9]), ROOF = fx('#eceae2', [0, 0.45]);

// הקדמי ביחס לאחורי (0.95 / 1.5 מ'), חצי המפסק של כל סרן, ופתח הארובה
export const FRONT_K = 0.633;
const FX = 0.74, RX = 0.77;
export const EXHAUST = [0.255, 2.36, -0.86];
// נקודת החיבור לכלים: קצה הזרועות התחתונות והזרוע העליונה (במערכת הצירים של הרכב)
export const HITCH = { x: 0.38, y: 0.52, z: 1.93, topY: 0.98 };
// יוסף: השורש (רצפה) במושב; יחסית אליו — [ירך y, z, משענת, הגה x, y, z, רדיוס, נטייה] (drive_rigs.js)
const FLOOR = 0.86, SEAT_Z = 0.8;
export const RIG = [0.42, 0.02, 0.1, 0, 0.76, -0.4, 0.195, 0.62];

// המטריצה של גלגל מופע: בלי היפוך לשמאל (הגלגל דו־צדדי והשברונים מכוונים), הקדמי מוקטן, נוגע בקרקע ומסתובב מהר יותר
export function tractorWheel(m, w, y, v) {
  const k = w.front ? FRONT_K : 1, a = -w.spin / k, c = Math.cos(a) * k, s = Math.sin(a) * k, e = m.elements;
  const st = w.front ? -v.steer : 0, cy = Math.cos(st), sy = Math.sin(st), x = w.front ? FX : RX;
  // Ry(st) · Rx(a) · k
  e[0] = cy * k; e[1] = 0; e[2] = -sy * k; e[3] = 0;
  e[4] = sy * s; e[5] = c; e[6] = cy * s; e[7] = 0;
  e[8] = sy * c; e[9] = -s; e[10] = cy * c; e[11] = 0;
  e[12] = w.left ? -x : x; e[13] = y - v.info.r * (1 - k); e[14] = w.lz + v.ph.comZ; e[15] = 1;
  return m;
}

export function buildTractor(info, level = 0) {
  const lod = level | 0, sg = (a, b, c) => (lod === 2 ? a : lod ? b : c);
  const B = { shell: new GeoBuilder(lod ? 6000 : 16000), glass: new GeoBuilder(60), detail: new GeoBuilder(lod ? 6000 : 16000), lights: new GeoBuilder(900) };
  if (lod) for (const b of [B.shell, B.detail, B.lights]) b.cbox = (x, y, z, sx, sy, sz, r0, a, o = {}) => b.box(x, y, z, sx, sy, sz, a, o.ry || 0, o.rx || 0, o.rz || 0);
  const P = B.shell, D = lod === 2 ? P : B.detail, L = B.lights, glows = [];
  const flare = (p, n, size, g, col, omni) => glows.push({ p, n, size, g, col: col || LIGHT_COLORS[g], omni });
  const { zF, zR, r } = info, rf = r * FRONT_K, s2 = sg(5, 6, 10);

  // ---------- מכסה המנוע: דפנות ישרות, כתפיים מעוגלות, גב קמור; עולה מעט אל התא ----------
  const z0 = -1.7, z1 = -0.1, lerp = (a, b, t) => a + (b - a) * t;
  const hood = (u) => { const n = Math.max(0, 1 - u / 0.13), q = n * n; return { z: lerp(z0, z1, u), w: lerp(0.315, 0.365, u) - 0.035 * q, y0: lerp(0.86, 0.94, u), y1: lerp(1.42, 1.54, u) - 0.075 * q }; };
  const NV = sg(6, 8, 14);
  const hoodP = (u, v) => {
    const H = hood(u), t = v * 2 - 1, a = Math.abs(t), sgn = t < 0 ? -1 : 1, R = 0.15, ys = H.y1 - R;
    if (a > 0.62) return [sgn * H.w, lerp(ys, H.y0, (a - 0.62) / 0.38), H.z]; // הדופן
    if (a > 0.24) { const th = ((a - 0.24) / 0.38) * Math.PI / 2; return [sgn * (H.w - R + Math.sin(th) * R), ys + Math.cos(th) * R * 0.86, H.z]; }
    return [(t / 0.24) * (H.w - R), ys + R * 0.86 + 0.018 * (1 - (a / 0.24) ** 2), H.z];
  };
  sheet(P, (u, v) => hoodP(lod === 2 ? u : u * u * 0.4 + u * 0.6, v), sg(2, 4, 9), NV, paint, [0, 1, 0]);
  // החזית: מסגרת בצבע, גריל שחור שקוע עם פסים, פנסים משולבים משני הצדדים, ופס צהוב
  const nz = z0 + 0.012, fw = 0.28;
  panel(P, [[-fw, 0.88, nz], [-fw - 0.005, 1.2, nz], [-fw + 0.1, 1.345, nz], [fw - 0.1, 1.345, nz], [fw + 0.005, 1.2, nz], [fw, 0.88, nz]], [0, 0, -1], 0.03, paint);
  D.cbox(0, 1.02, z0 - 0.002, 0.46, 0.24, 0.03, 0.01, GRILL);
  if (lod < 2) for (let k = 0; k < sg(0, 4, 7); k++) D.box(0, 0.925 + k * sg(0, 0.062, 0.032), z0 - 0.022, 0.44, 0.011, 0.016, k % 2 ? IRON : M.steel);
  D.cbox(0, 1.215, z0 - 0.006, 0.5, 0.105, 0.036, 0.012, GRILL);
  for (const sx of SX) {
    L.cbox(sx * 0.165, 1.215, z0 - 0.026, 0.145, 0.074, 0.02, 0.012, L_HEAD);
    if (!lod) for (const yy of [1.173, 1.257]) D.box(sx * 0.165, yy, z0 - 0.026, 0.155, 0.009, 0.026, M.chrome);
    flare([sx * 0.165, 1.215, z0 - 0.06], [0, 0, -1], 0.55, LG.head);
  }
  P.cbox(0, 1.215, z0 - 0.03, 0.08, 0.05, 0.016, 0.006, YEL); // סמל קטן באמצע
  // הפסים: רצועה שחורה עם שני קווים צהובים לאורך הדופן, ובתוכה "טורבו"
  const side = (sx, u0, u1, y0, y1, a, off, slant = 0) => {
    sheet(D, (u, v) => { const H = hood(lerp(u0, u1, u)); return [sx * (H.w + off), lerp(y0, y1, v) + (H.y1 - 1.42) * 0.7, H.z + slant * (v - 0.5)]; }, 1, 1, a, [sx, 0, 0]);
  };
  for (const sx of SX) {
    side(sx, 0.14, 0.97, 1.02, 1.205, BAND, 0.004, 0.05);
    side(sx, 0.14, 0.97, 1.205, 1.235, YEL, 0.005, 0.01); side(sx, 0.14, 0.97, 0.99, 1.02, YEL, 0.005, 0.01);
    if (lod < 2) { // הכיתוב: רק האזור של המילה מתוך השלט הגדול של האטלס (plates.js · TURBO_WORD)
      const zc = -0.78, w = 0.44, X = (z) => hood((z - z0) / (z1 - z0)).w + 0.008, at = { c: [1, 1, 1], mr: [0, 0.4], g: 10 }, y0 = 1.028, y1 = 1.197;
      const q = (u, v) => { const k = decalUV('turbo', TURBO_WORD[0] + TURBO_WORD[2] * (sx > 0 ? 1 - u : u), TURBO_WORD[1] + TURBO_WORD[3] * v); const z = zc + (u - 0.5) * w; return [[sx * X(z), lerp(y0, y1, v) + (hood((z - z0) / (z1 - z0)).y1 - 1.42) * 0.7, z], k]; };
      const C = [q(0, 0), q(1, 0), q(1, 1), q(0, 1)], O = sx > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
      for (const i of O) L.vert(C[i][0][0], C[i][0][1], C[i][0][2], sx, 0, 0, at, C[i][1][0], C[i][1][1]);
    }
    // תריסי אוורור בדופן, מתחת לפס
    if (!lod) for (let k = 0; k < 6; k++) D.box(sx * (0.337 + 0.002 * k), 0.93 + 0.004 * k, -1.36 + k * 0.075, 0.012, 0.06, 0.03, GRILL, 0, 0.5);
  }
  if (!lod) { // תפר וידית במכסה
    D.cyl(-0.18, 1.5, -0.5, 0.045, 0.04, 0.03, 'y', M.black, 12); // פקק רדיאטור/דלק
    for (const sx of SX) D.cbox(sx * 0.35, 1.275, -0.32, 0.016, 0.03, 0.11, 0.006, M.black);
  }

  // ---------- שלדה, מנוע ותיבת הילוכים ----------
  D.cbox(0, 0.72, -0.72, 0.36, 0.34, 1.7, 0.03, M.engine, { bot: dim(M.engine, 0.35) });
  D.cbox(0, 0.68, 0.55, 0.44, 0.42, 1.3, 0.05, IRON, { bot: dim(IRON, 0.4) });
  if (lod < 2) {
    D.cbox(0, 0.9, -0.7, 0.5, 0.12, 1.1, 0.02, dim(M.engine, 0.6)); // הצל מתחת למכסה
    for (const sx of SX) tube(D, [sx * 0.21, 0.62, -1.6], [sx * 0.21, 0.62, 0.0], 0.035, IRON, s2); // קורות אורך
  }
  if (!lod) for (const sx of SX) {
    for (let k = 0; k < 4; k++) D.cbox(sx * 0.215, 0.79, -1.18 + k * 0.2, 0.09, 0.13, 0.12, 0.02, k % 2 ? M.alu : M.engine);
    tube(D, [sx * 0.27, 0.86, -1.25], [sx * 0.27, 0.86, -0.45], 0.026, M.pipe, 8);
    D.cyl(sx * 0.27, 0.7, -0.38, 0.055, 0.055, 0.17, 'y', sx < 0 ? YEL : M.black, 12); // מסנן שמן / דלק
    D.cyl(sx * 0.2, 0.7, -1.42, 0.1, 0.1, 0.04, 'x', M.steel, 14);
  }
  // ---------- סרן קדמי: קורה, צירי היגוי, מוט ----------
  D.cbox(0, rf + 0.03, zF, 1.12, 0.12, 0.15, 0.03, IRON, { bot: dim(IRON, 0.5) });
  for (const sx of SX) {
    tube(D, [sx * 0.55, rf - 0.09, zF], [sx * 0.55, rf + 0.17, zF], 0.045, M.engineD, s2);
    tube(D, [sx * 0.54, rf, zF], [sx * 0.66, rf, zF], 0.06, IRON, s2);
    if (!lod) { tube(D, [sx * 0.52, rf + 0.06, zF + 0.17], [0, rf + 0.08, zF + 0.17], 0.016, M.steel, 6); tube(D, [sx * 0.52, rf + 0.06, zF + 0.17], [sx * 0.55, rf + 0.06, zF], 0.018, M.black, 6); }
  }
  D.cbox(0, 0.6, -1.5, 0.3, 0.26, 0.42, 0.03, IRON, { bot: dim(IRON, 0.5) });
  // משקולות קדמיות: לוחות ברזל צמודים עם ידית, על מתלה
  D.cbox(0, 0.72, -1.72, 0.62, 0.05, 0.1, 0.01, M.black);
  if (lod === 2) P.box(0, 0.66, -1.84, 0.62, 0.3, 0.22, IRON);
  else for (let k = 0; k < 8; k++) {
    const x = -0.273 + k * 0.078;
    D.cbox(x, 0.655, -1.845, 0.062, 0.31, 0.2, 0.02, k === 3 || k === 4 ? YEL : IRON, { bot: dim(IRON, 0.6) });
    if (!lod) D.box(x, 0.8, -1.93, 0.03, 0.03, 0.03, GRILL);
  }
  // ---------- סרן אחורי, כנפיים, מדרגות ורצפה ----------
  for (const sx of SX) {
    D.cyl(sx * 0.36, r, zR, sx > 0 ? 0.17 : 0.12, sx > 0 ? 0.12 : 0.17, 0.42, 'x', IRON, sg(6, 10, 16));
    // הכנף: קשת רחבה, שפה כהה, ודופן פנימית עד הרצפה
    const R = r + 0.14, a0 = 0.3, a1 = 2.72, seg = sg(4, 8, 14), fxx = RX - 0.015;
    fender(P, zR, r, R, a0, a1, 0.56, paint, { seg, crown: 0.014, nx: lod ? 2 : 4, x: sx * fxx, under: fx('#0c0d0e') });
    const xi = sx * (fxx - 0.272);
    sheet(P, (u, v) => { const t = lerp(a0, a1, u), y = r + Math.sin(t) * (R - 0.012), z = zR - Math.cos(t) * (R - 0.012); return [xi, lerp(Math.min(y, 0.84), y, v), z]; }, seg, 1, paint, [-sx, 0, 0], fx('#0c0d0e'));
    if (!lod) {
      const ed = []; for (let k = 0; k <= 12; k++) { const t = lerp(a0, a1, k / 12); ed.push([sx * (fxx + 0.281), r + Math.sin(t) * (R - 0.016), zR - Math.cos(t) * (R - 0.016)]); }
      D.sweep(ed, ed.map(() => [0.011, 0.02]), M.black, { seg: 6, cap0: true, cap1: true });
      // ידית אחיזה על הכנף
      D.sweep([[sx * 0.62, 1.62, 0.7], [sx * 0.62, 1.7, 0.72], [sx * 0.62, 1.73, 0.95], [sx * 0.62, 1.7, 1.18], [sx * 0.62, 1.62, 1.2]], 0.013, M.chrome, { seg: 6 });
    }
    // פס צהוב על שפת הכנף
    if (lod < 2) fender(P, zR, r, R + 0.0035, 0.55, 2.5, 0.05, YEL, { seg, crown: 0, nx: 1, x: sx * (fxx + 0.2) });
    // פנס אחורי ואיתות בקצה הכנף, ופנס עבודה/איתות קדימה
    const by = 1.2, bz = zR + 0.79;
    D.cbox(sx * 0.8, by, bz + 0.005, 0.3, 0.13, 0.07, 0.015, M.black);
    L.cbox(sx * 0.73, by, bz + 0.045, 0.13, 0.085, 0.02, 0.008, L_TAIL); L.cbox(sx * 0.88, by, bz + 0.045, 0.09, 0.085, 0.02, 0.008, amber(sx));
    flare([sx * 0.73, by, bz + 0.08], [0, 0, 1], 0.36, LG.tail);
    L.cbox(sx * 0.93, 1.36, 0.44, 0.08, 0.06, 0.03, 0.01, amber(sx));
    // מדרגות: שני שלבים בין הגלגלים
    if (lod < 2) for (const [y, x0, x1] of [[0.42, 0.56, 0.86], [0.64, 0.52, 0.8]]) {
      D.cbox(sx * (x0 + x1) / 2, y, -0.02, x1 - x0, 0.03, 0.26, 0.008, M.black);
      if (!lod) for (let k = 0; k < 3; k++) D.box(sx * (x0 + x1) / 2, y + 0.018, -0.1 + k * 0.08, x1 - x0 - 0.03, 0.01, 0.02, M.steel);
    }
    if (lod < 2) for (const z of [-0.14, 0.1]) tube(D, [sx * 0.5, 0.84, z], [sx * 0.58, 0.41, z], 0.014, M.black, 5);
  }
  D.cbox(0, 0.83, 0.5, 0.98, 0.05, 1.3, 0.012, MAT_F, { bot: M.void }); // הרצפה
  D.cbox(0, 0.83, -0.02, 1.36, 0.05, 0.32, 0.012, MAT_F, { bot: M.void }); // משטח העלייה
  if (!lod) for (const sx of SX) for (let k = 0; k < 4; k++) D.box(sx * 0.42, 0.859, -0.12 + k * 0.07, 0.42, 0.008, 0.018, IRON);

  // ---------- תא הנהג: לוח שעונים, הגה, מושב, ידיות ----------
  D.cbox(0, 1.2, -0.06, 0.5, 0.72, 0.16, 0.03, M.black, { bot: M.void });
  D.cbox(0, 1.55, -0.02, 0.56, 0.2, 0.18, 0.04, M.gloss, { rx: -0.35 });
  if (!lod) {
    for (const [x, q] of [[-0.13, 0.052], [0, 0.062], [0.13, 0.052]]) { disc(D, [x, 1.585, 0.077], [0, 0.35, 1], q, M.chrome, 14); disc(D, [x, 1.5855, 0.0785], [0, 0.35, 1], q * 0.86, fx('#e9e6da'), 14); D.box(x + 0.01, 1.594, 0.081, 0.006, q, 0.003, M.spring, 0, -0.35, 0.5); }
    for (const [x, a] of [[0.33, M.spring], [0.39, YEL], [0.45, M.black]]) { tube(D, [x, 0.86, 0.42], [x + 0.03, 1.33, 0.52], 0.009, M.chrome, 5); ell(D, [x + 0.03, 1.35, 0.525], 0.024, 0.03, 0.024, a, 8, 6); }
    for (const x of [-0.2, 0.12, 0.2]) D.cbox(x, 0.95, 0.04, 0.07, 0.012, 0.1, 0.004, M.steel, { rx: -0.7 }); // דוושות
  }
  const wc = [RIG[3], FLOOR + RIG[4], SEAT_Z + RIG[5]], tl = RIG[7], WR = RIG[6];
  const wp = (a, q) => [wc[0] + Math.cos(a) * q, wc[1] + Math.sin(a) * Math.cos(tl) * q, wc[2] - Math.sin(a) * Math.sin(tl) * q];
  if (lod < 2) {
    tube(D, [0, 1.42, -0.0], [wc[0], wc[1] - 0.01, wc[2] - 0.02], 0.026, M.black, s2);
    const n = sg(0, 10, 22), rim = []; for (let k = 0; k <= n; k++) rim.push(wp((k / n) * Math.PI * 2, WR));
    D.sweep(rim, 0.0145, M.black, { seg: lod ? 4 : 7, ref: [0, Math.sin(tl), Math.cos(tl)] });
    for (const a of [Math.PI / 2 + Math.PI, 0.35, Math.PI - 0.35]) tube(D, wc, wp(a, WR), 0.011, M.steel, 5);
    ell(D, wc, 0.042, 0.03, 0.042, YEL, 10, 6);
  }
  // מושב: בסיס עם קפיץ, כרית ומשענת מעוגלות, בצהוב ושחור
  const sy = FLOOR + 0.33;
  D.cbox(0, 1.0, SEAT_Z + 0.03, 0.34, 0.3, 0.36, 0.03, M.black, { bot: M.void });
  D.cbox(0, sy - 0.02, SEAT_Z + 0.0, 0.5, 0.1, 0.48, 0.045, M.seat);
  D.cbox(0, sy + 0.24, SEAT_Z + 0.255, 0.48, 0.46, 0.09, 0.04, M.seat, { rx: -0.13 });
  if (!lod) {
    D.cbox(0, sy + 0.26, SEAT_Z + 0.216, 0.24, 0.34, 0.03, 0.012, YEL, { rx: -0.13 }); D.cbox(0, sy + 0.24, SEAT_Z + 0.306, 0.42, 0.4, 0.02, 0.008, M.black, { rx: -0.13 });
    for (const sx of SX) D.cbox(sx * 0.27, sy + 0.17, SEAT_Z + 0.06, 0.05, 0.045, 0.28, 0.02, M.seatD);
  }

  // ---------- ארבעה עמודים וגג ----------
  const top = 2.6, F = (sx) => [[sx * 0.52, 0.85, -0.13], [sx * 0.52, 1.5, -0.1], [sx * 0.54, top, 0.0]], K = (sx) => [[sx * 0.475, 0.85, 1.42], [sx * 0.475, 1.5, 1.42], [sx * 0.53, top, 1.36]];
  for (const sx of SX) for (const pl of [F(sx), K(sx)]) D.sweep(pl, [[0.03, 0.03, 4], [0.03, 0.03, 4], [0.026, 0.026, 4]], M.black, { seg: sg(4, 6, 8) });
  if (lod < 2) {
    for (const z of [0.0, 1.36]) tube(D, [-0.53, top, z], [0.53, top, z], 0.022, M.black, 6);
    for (const sx of SX) tube(D, [sx * 0.535, top, 0], [sx * 0.53, top, 1.36], 0.022, M.black, 6);
    tube(D, [-0.475, 1.5, 1.42], [0.475, 1.5, 1.42], 0.02, M.black, 6);
  }
  // הגג: לוח מעוגל בצבע, בטנה בהירה ופס צהוב סביב
  P.cbox(0, 2.685, 0.66, 1.36, 0.11, 1.78, 0.045, paint, { bot: paintLo });
  D.cbox(0, 2.622, 0.66, 1.24, 0.03, 1.66, 0.01, ROOF);
  P.cbox(0, 2.668, 0.66, 1.372, 0.028, 1.792, 0.01, YEL);
  if (lod < 2) P.cbox(0, 2.742, 0.66, 0.95, 0.02, 1.36, 0.008, paint);
  // פנסי עבודה על הגג, משואה כתומה, מראות
  for (const sx of SX) {
    if (lod < 2) {
      D.cbox(sx * 0.48, 2.565, -0.225, 0.17, 0.1, 0.06, 0.02, M.gloss); L.cbox(sx * 0.48, 2.565, -0.258, 0.14, 0.072, 0.012, 0.005, L_HEAD);
      D.cbox(sx * 0.48, 2.565, 1.54, 0.17, 0.1, 0.06, 0.02, M.gloss);
      tube(D, [sx * 0.53, 2.05, -0.05], [sx * 0.78, 2.1, -0.12], 0.011, M.black, 5);
      D.cbox(sx * 0.82, 2.05, -0.13, 0.15, 0.24, 0.035, 0.015, M.gloss); D.cbox(sx * 0.82, 2.05, -0.109, 0.125, 0.21, 0.008, 0.003, M.chrome);
    }
    flare([sx * 0.48, 2.565, -0.28], [0, 0, -1], 0.4, LG.head);
  }
  D.cyl(0.42, 2.76, 1.3, 0.055, 0.055, 0.04, 'y', M.black, sg(5, 8, 12)); L.cyl(0.42, 2.82, 1.3, 0.05, 0.036, 0.09, 'y', { c: lin('#e08a1a'), mr: [0.1, 0.2], g: LG.aux }, sg(5, 8, 12));
  flare([0.42, 2.84, 1.3], [0, 1, 0], 0.32, LG.aux, '#ffa030', true);

  // ---------- ארובת הפליטה: משתיק שחור, צינור כרום עם פה מוטה ----------
  const [ex, ey, ez] = EXHAUST;
  D.cyl(ex, 1.62, ez, 0.045, 0.045, 0.3, 'y', M.engineD, sg(5, 8, 12));
  D.sweep([[ex, 1.66, ez], [ex, 1.7, ez], [ex, 2.0, ez], [ex, 2.04, ez]], [0.05, 0.075, 0.075, 0.045], dim(M.can, 0.55), { seg: sg(6, 8, 14), cap1: 'flat' });
  D.sweep([[ex, 2.03, ez], [ex, 2.24, ez], [ex + 0.012, 2.31, ez + 0.015], [ex + 0.05, ey, ez + 0.05]], [0.036, 0.036, 0.037, 0.039], M.chrome, { seg: sg(5, 7, 12), cap1: 'flat' });
  if (!lod) { disc(D, [ex + 0.052, ey + 0.002, ez + 0.052], [0.6, 0.6, 0.6], 0.03, M.void, 10); D.cyl(-0.255, 1.63, -0.95, 0.03, 0.03, 0.24, 'y', M.black, 10); D.sweep([[-0.255, 1.74, -0.95], [-0.255, 1.78, -0.95], [-0.255, 1.86, -0.95], [-0.255, 1.9, -0.95]], [0.04, 0.08, 0.08, 0.05], M.black, { seg: 14, cap1: true }); } // מסנן אוויר

  // ---------- מאחור: שלוש נקודות חיבור, מעביר כוח, לוחית ----------
  D.cbox(0, 0.86, 1.3, 0.5, 0.42, 0.34, 0.04, IRON, { bot: dim(IRON, 0.5) });
  const Hx = HITCH.x, Hy = HITCH.y, Hz = HITCH.z;
  for (const sx of SX) {
    D.sweep([[sx * 0.24, 0.5, 1.2], [sx * 0.3, 0.49, 1.5], [sx * Hx, Hy, Hz - 0.02]], [[0.022, 0.045, 4], [0.022, 0.045, 4], [0.02, 0.036, 3]], lod === 2 ? IRON : M.gloss, { seg: sg(4, 6, 8), cap0: 'flat', cap1: true });
    if (lod === 2) continue;
    ell(D, [sx * Hx, Hy, Hz], 0.03, 0.05, 0.05, M.chrome, lod ? 6 : 10, lod ? 4 : 7);
    tube(D, [sx * 0.2, 1.02, 1.38], [sx * 0.31, 1.05, 1.68], 0.03, YEL, s2); tube(D, [sx * 0.31, 1.05, 1.68], [sx * 0.325, 0.5, 1.64], 0.017, M.chrome, 6);
  }
  tube(D, [0, 0.98, 1.44], [0, 0.99, 1.68], 0.026, M.gloss, s2); tube(D, [0, 0.99, 1.66], [0, HITCH.topY, Hz - 0.02], 0.018, M.chrome, s2);
  if (lod < 2) {
    D.cyl(0, 0.7, 1.52, 0.075, 0.09, 0.14, 'z', YEL, s2 + 2); D.cyl(0, 0.7, 1.62, 0.026, 0.026, 0.12, 'z', M.chrome, s2);
    D.cbox(0, 0.4, 1.5, 0.1, 0.035, 0.6, 0.01, M.black);
    if (!lod) { for (const [x, a] of [[-0.12, M.spring], [-0.04, fx('#2f7fd1')], [0.04, M.spring], [0.12, fx('#2f7fd1')]]) D.cyl(x, 1.02, 1.49, 0.02, 0.02, 0.06, 'z', a, 8); } // יציאות הידראוליקה
    // משולש "רכב איטי" על המוט האחורי, והלוחית
    const ty = 1.4, tz = 1.455, tr = (q, a, dz) => { const p = (t) => [Math.sin(t) * q, ty + Math.cos(t) * q, tz + dz]; const a1 = [p(0), p(-2.0944), p(2.0944)]; panel(D, a1, [0, 0, 1], 0.008, a, M.black); };
    tr(0.2, fx('#b5121b', [0, 0.3]), 0); tr(0.135, fx('#ff7a1c', [0, 0.35]), 0.003);
    plate({ detail: D, lights: L }, 1.16, 1.5);
  }
  // הנהג (לא יוסף): כובע קש
  if (lod < 2) {
    rider(P, { hip: [FLOOR + 0.42, SEAT_Z], hand: [WR * 0.97, wc[1] + 0.02, wc[2] + 0.01], foot: [0.15, FLOOR + 0.03, 0.1], knee: 0.2, lean: 0.06, open: true, col: { jacket: '#3f6fa8', pants: '#5a4a35', helmet: '#d9b978', trim: '#e9e4d2' } }, lod);
  }
  return {
    shell: P.build('paint'), glass: B.glass.build('plain'), detail: B.detail.build('detail'), lights: lightsOf(L),
    glows, wheels: [[-FX, rf, zF, true], [FX, rf, zF, true], [-RX, r, zR, false], [RX, r, zR, false]].map(([x, y, z, front]) => ({ x, y, z, r: front ? rf : r, front, left: x < 0 })),
    S: null, door: null, flame: null, seat: [FLOOR + 0.42, SEAT_Z], rig: RIG,
  };
}
