// הפרטים של דגמי היוקרה והעל (r6-luxury, specs_lux.js): אותו צינור, אותם חומרים ואותן רשתות כמו trim.js — לא קריאת ציור ולא שיידר.
// נבנים בכל רמה שרואים מקרוב (L0 ו-L1): הדגם החונה (L1) לא משנה צורה כשהוא הופך לרכב אמיתי.
import { onTrunk } from './mesh_trunk.js';
const lerp = (a, b, t) => a + (b - a) * t;

/** h: { patch, fixed, paint, ellipsoid, A } מ-trim.js; lod — 0 מלא, 1 ביניים */
export function luxFeat(S, info, B, sf, lod, h) {
  const { patch, fixed, paint, ellipsoid, A } = h, dm = info.d, feat = new Set(info.ds.feat || []), L = S.L, W = S.W, lo = lod > 0;
  const { T, SD } = h.sf || { T: sf.T, SD: sf.S }, UP = [0, 1, 0], z = (d) => d - L / 2;
  const BLACK = fixed('#0b0c0e'), dark = lo ? B.shell : B.detail, gloss = lo ? BLACK : A.gloss, deep = lo ? BLACK : A.grille;
  const slat = lo ? fixed('#2a2d31') : A.satin;

  // תריסי המנוע: משטח כהה על המכסה האחורי, וצלעות לרוחב
  if (feat.has('louvers')) {
    const engFront = S.k2 + (S.k3 - S.k2) * (info.id === 'rearsport' ? 0.86 : 0.42), d0 = engFront, d1 = L - Math.max(0.2, S.recTopR + 0.16);
    const hw = (d) => Math.min(W * 0.27, S.section(d).pts[19][0] * 0.62) * (info.id === 'superv12' ? lerp(1.15, 0.7, (d - d0) / (d1 - d0)) : 1);
    if (d1 - d0 > 0.2) {
      patch(dark, (u, v) => { const d = lerp(d0, d1, v); return T(d, (u - 0.5) * 2 * hw(d)); }, lo ? 2 : 6, lo ? 3 : 10, lo ? 0.01 : 0.006, deep, UP);
      const n = lo ? 4 : 7;
      for (let k = 0; k < n; k++) { const c = (k + 0.5) / n; patch(dark, (u, v) => { const d = lerp(d0, d1, c) + (v - 0.5) * ((d1 - d0) / n) * 0.42; return T(d, (u - 0.5) * 1.92 * hw(d)); }, lo ? 1 : 4, 1, lo ? 0.018 : 0.018, slat, UP); }
    }
  }
  // שני גבנונים בצבע הרכב מאחורי המושבים (רודסטר־על), ומאחוריהם רשת מנוע
  if (feat.has('humps')) {
    const d0 = S.k3 - 0.04, y = S.ytop(S.k3 + 0.12) - 0.02;
    for (const sx of [-1, 1]) ellipsoid(B.shell, [sx * W * 0.19, y, z(d0 + 0.3)], 0.2, 0.17, 0.62, paint, [0.07, 0, 0], lo ? 8 : 14, lo ? 4 : 7, [0, Math.PI * 2], [0, Math.PI / 2]);
    for (const sx of [-1, 1]) ellipsoid(dark, [sx * W * 0.19, y + 0.02, z(d0 - 0.12)], 0.15, 0.13, 0.2, gloss, [0, 0, 0], lo ? 6 : 10, lo ? 3 : 5, [0, Math.PI * 2], [0, Math.PI / 2]);
    const a = d0 + 0.55, b = L - 0.42;
    if (b > a + 0.15) for (let k = 0; k < 4; k++) patch(dark, (u, v) => T(lerp(a, b, (k + 0.2 + v * 0.55) / 4), (u - 0.5) * W * 0.36), lo ? 1 : 4, 1, 0.012, deep, UP);
  }
  // שפת זנב ("זנב ברווז"): עולה מהמכסה עצמו ועוקבת אחרי הרוחב שלו
  if (feat.has('ducktail')) {
    const n0 = { shell: B.shell.n };
    const d1 = L - S.recTopR - (S.nu ? 0.13 : 0.045), d0 = d1 - 0.26, // (זנב מעוגל: מעט פנימה, שם המכסה עדיין רחב)
      hw = Math.min(W * 0.43, S.section(d1).pts[19][0] * 0.97), nu = lo ? 4 : 12;
    const up = (u) => 0.05 * (1 - Math.pow(Math.abs(u - 0.5) * 2, 6)) + 0.004, top = (u) => { const p = T(d1, (u - 0.5) * 2 * hw); return p && [p[0], p[1] + up(u), p[2] + 0.045]; };
    patch(B.shell, (u, v) => { const p = T(d0, (u - 0.5) * 2 * hw * 0.96), q = top(u); return p && q ? [lerp(p[0], q[0], v), lerp(p[1] + 0.003, q[1], v * v), lerp(p[2], q[2], v)] : null; }, nu, lo ? 2 : 4, 0, paint, UP);
    patch(B.shell, (u, v) => { const p = T(d1 + 0.02, (u - 0.5) * 2 * hw), q = top(u); return p && q ? [q[0], lerp(p[1] - 0.012, q[1], v), lerp(p[2], q[2], v)] : null; }, nu, 1, 0, paint, [0, 0, 1]);
    if (!lo) { // מלמטה — נראה כשהתא פתוח
      patch(B.shell, (u, v) => { const p = T(d0, (u - 0.5) * 2 * hw * 0.96), q = top(u); return p && q ? [lerp(p[0], q[0], v), lerp(p[1] - 0.004, q[1] - 0.004, v), lerp(p[2], q[2], v)] : null; }, 6, 1, 0, paint, [0, -1, 0]);
      onTrunk(B, n0, S, info);
    }
  }
  // כונס אוויר על הגג: תעלה נמוכה ורחבה עם פתח כהה מלפנים, שנמסה אל המכסה האחורי
  if (feat.has('roofScoop')) {
    const d0 = S.k1 + 0.16, d1 = S.k2 + 0.62, w = (v) => lerp(0.24, 0.1, v), h = (v) => 0.1 * Math.pow(1 - v, 0.8) + 0.004, nv = lo ? 4 : 8;
    const at = (v, x, k) => { const p = T(lerp(d0, d1, v), x); return p && [p[0], p[1] + h(v) * k - (1 - k) * 0.01, p[2]]; };
    patch(B.shell, (u, v) => at(v, (u - 0.5) * 1.7 * w(v), 1), 4, nv, 0, paint, UP);
    for (const sx of [-1, 1]) patch(B.shell, (u, v) => at(v, sx * lerp(0.85, 1, u) * w(v), 1 - u), 1, nv, 0, paint, [sx, 0.4, 0]);
    patch(dark, (u, v) => { const x = (u - 0.5) * 2 * w(0) * lerp(1, 0.85, v), p = T(d0, x); return p && [p[0], p[1] - 0.005 + v * (h(0) + 0.004), p[2] - 0.004]; }, 2, 1, 0, deep, [0, 0, -1]);
  }
  // להב צד: קו C כהה מאחורי הדלת, מהגג אל הסף, עם שפה בהירה — החתימה של ההיפר־קאר
  if (feat.has('blade')) for (const sx of [-1, 1]) {
    const y0 = dm.gc + 0.1, y1 = dm.belt - 0.02, e = S.dB - S.ra - 0.05;
    const front = (v) => e - 0.52 + 0.3 * Math.pow(Math.abs(v - 0.42) / 0.58, 1.8), back = (v) => e - 0.02 - 0.12 * Math.max(0, v - 0.7);
    patch(B.shell, (u, v) => SD(lerp(front(v), back(v), u), lerp(y0, y1, v), sx), lo ? 2 : 4, lo ? 4 : 10, lo ? 0.009 : 0.005, BLACK, [sx, 0, 0]);
    patch(dark, (u, v) => SD(front(v) + (u - 0.5) * 0.028, lerp(y0, y1, v), sx), 1, lo ? 4 : 10, lo ? 0.014 : 0.009, lo ? fixed('#c9ced3') : A.chrome, [sx, 0, 0]);
    if (!lo) for (const q of [0.28, 0.45, 0.62]) patch(dark, (u, v) => SD(lerp(front(q) + 0.12, back(q) - 0.04, u), lerp(y0, y1, q) + (v - 0.5) * 0.016, sx), 3, 1, 0.012, A.satin, [sx, 0, 0]);
  }
  // רק ברמת הביניים: מה ש-trim.js מצייר ב-L0 ורואים מהצד ומאחור — כנף, שפת זנב וגבול הפגוש
  if (lo) {
    if (feat.has('spoiler')) { const d = L - 0.1, y = S.ytop(d) + 0.006; patch(B.shell, (u, v) => [(u - 0.5) * W * 0.8, y + 0.03 * v, z(d) - 0.03 + v * 0.1], 2, 1, 0, paint, UP); patch(B.shell, (u, v) => [(u - 0.5) * W * 0.8, y + 0.03 * v, z(d) + 0.07], 2, 1, 0, paint, [0, 0, 1]); }
    if (feat.has('wing')) {
      const d = L - 0.3, y = S.ytop(d) + 0.24;
      B.shell.box(0, y, z(d), W * 0.86, 0.022, 0.27, BLACK, 0, -0.1);
      for (const sx of [-1, 1]) { B.shell.box(sx * W * 0.43, y - 0.02, z(d), 0.012, 0.1, 0.3, BLACK); B.shell.box(sx * 0.32, y - 0.12, z(d) + 0.04, 0.025, 0.22, 0.09, BLACK); }
    }
    if (feat.has('sideIntake')) for (const sx of [-1, 1]) { const z1 = S.dB - S.ra - 0.1, y0 = dm.gc + 0.27, y1 = dm.gc + 0.52; patch(B.shell, (u, v) => SD(lerp(z1 - lerp(0.5, 0.26, v), z1, u), lerp(y0, y1, v), sx), 2, 1, 0.008, BLACK, [sx, 0, 0]); }
  }
}
