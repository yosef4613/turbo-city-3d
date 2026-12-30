// כלי רכב — סירת גומי ומפרשית לחנות הסירות (מכונה 86), על הערכות של מכונה 76 (mesh_boat_kit.js, mesh_boats5_kit.js).
//   buildDinghy(info, custom) — "גומי 380": צינורות מתנפחים, רצפת עץ, מנוע קטן עם ידית היגוי. שדרוגים: engine, tank, design.
//   buildSail(info, custom)   — "רוח 720": מפרשית עם תא בחרטום. שדרוגים: engine, tank, fishing 0–2, elec, design.
// → {shell, glass, detail, lights, glows, wheels} כמו buildBoat5; ובמפרשית גם sail: {geo, pivot} — המנור והמפרש הראשי, יחסית לציר התורן
//   (three), כשהמנור ישר לירכתיים. הבטן של הבד לצד ימין (+x): לרוח מהצד השני — scale.x = ‎-1. SEAT6 / NAV6 — הערכים ל-specs.js.
// ציר הסירה: x לאורך (+ לחרטום), y לרוחב (+ ימין), z למעלה מקו המים → three: (y, z, ‎-x).
import { GeoBuilder } from './geo.js';
import { B3, lerp, clamp } from './mesh_boat_kit.js';
import { hull5, levels, upOf } from './mesh_boats5_kit.js';

export const SEAT6 = { boat_r380: [-0.8, 0.34, 0.24], boat_s720: [-2.75, 0, 0.52] };
export const NAV6 = {
  boat_r380: { mast: [-1.4, -0.42, 1.2], side: [0.72, 0.655, 0.65], stern: [-1.62, -0.67, 0.65] },
  boat_s720: { mast: [0.5, 0, 9.42], side: [2.55, 0.56, 1.27], stern: [-3.45, 0.72, 1.06] },
};
const PI = Math.PI, UP = [0, 1, 0], same = (P, r) => P.map(() => r); // same — אותו חתך [גובה, רוחב, חזקה] לאורך כל המסלול
const lvOf = (info, custom) => (custom && custom.stripe ? { ...info.b.lv, stripe: custom.stripe } : info.b.lv);
// צבע המנוע לפי הדרגה — כמו בשאר הסירות: 0 אפור, 1 שחור עם פס כתום, 2 לבן עם פס אדום
const cowlOf = (T, e) => { const C = T.C; return { cowl: e === 2 ? C('#f4f6f7', 0.05, 0.25) : e === 1 ? C('#14161a', 0.25, 0.22) : C('#c9cfd4', 0.35, 0.3), band: e === 2 ? T.red : e === 1 ? T.org : T.vin }; };

// ---------- סירת גומי ----------
const TB = { x0: 0.52, bow: 1.15, y: 0.67, r: 0.2, z: 0.35, end: -1.88 };
// מסלול הצינור מירכתיים משמאל, סביב החרטום, לירכתיים מימין. out — הזזה החוצה, dz — למעלה
function tubePath(out = 0, dz = 0) {
  const S = [], n0 = 6;
  for (let i = 0; i <= n0; i++) { const t = (PI / 2) * (1 - i / n0), c = Math.cos(t); S.push([TB.x0 + TB.bow * Math.sin(t), TB.y * c ** 0.8]); }
  for (const x of [0, -0.8, -1.6]) S.push([x, TB.y]);
  const n = S.length, P = [], z = (x) => TB.z + 0.2 * clamp(x / 1.67, 0, 1) ** 2;
  for (let k = -(n - 1); k < n; k++) { const q = S[Math.abs(k)]; P.push([q[0], (k < 0 ? -1 : 1) * q[1], z(q[0])]); }
  return P.map((p, i) => { const a = P[Math.max(0, i - 1)], c = P[Math.min(P.length - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1; return [p[0] + (dy / l) * out, p[1] - (dx / l) * out, p[2] + dz]; });
}
export function buildDinghy(info, custom = null) {
  const lv = lvOf(info, custom), up = upOf(info.id, custom), e = up.engine, zf = 0.24, wide = up.design === 2;
  // הגוף הקשיח צר וקצר מהסירה: הצינור יושב עליו ובולט החוצה
  const T = hull5({ ...info, b: { ...info.b, L: 2.9, B: 1.3, fb: 0.3, draft: 0.2, shape: { bow: 0.32, stern: 0.04, tr: 0.98, sheer: 0.1, bp: 2, bq: 0.45 } } }, lv, up, {
    hull: { rake: 0.4, flare: 0.3 }, zf, rimW: 0.1, xFore: 9, rub: ['#30373d', 0.1, 0.6], inner: ['#8d9499', 0, 0.7], flat: true, mastUp: 0, navK: 0.62,
    topZ: (x, sh) => 0.38 + sh, lev: ({ keel, bootZ, boot, gel }) => [[(x) => keel(x) * 0.98, boot], [() => bootZ, gel], [(x, T0) => T0, null]],
  });
  const { C, D, Sh, paint, white, dark, black, vin, steel, alu, rubber, floor, box, tube, cylB, sw, cb, f4, outboard, pennant } = T;
  const wood = C('#b98750', 0, 0.62), wood2 = C('#a97a46', 0, 0.62), P = tubePath(), N = P.length - 1, r = TB.r, z0 = P[0][2];
  floor(-1.33, 1.2, wood, wood2, 4);
  // הצינור: גוף אחד מירכתיים לירכתיים, קונוסים בקצוות
  const cone = (y) => [[TB.end, y, z0], [TB.end + 0.11, y, z0]];
  sw(Sh, [...cone(-TB.y), ...P, ...cone(TB.y).reverse()], [0.075, 0.15, ...P.map(() => r), 0.15, 0.075], paint, { seg: 10, ref: UP, cap0: 'flat', cap1: 'flat' });
  sw(D, tubePath(r + 0.003, -0.015), same(P, [0.045, 0.024, 3]), rubber, { seg: 4, ref: UP, cap0: 'flat', cap1: 'flat' });
  // רצועות סביב הצינור (תפר), חבל אחיזה בין טבעות גומי
  const collar = (i, w, m) => { const a = P[i], q = P[i + 1], l = Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]), at = (u) => [0, 1, 2].map((j) => lerp(a[j], q[j], u)); sw(D, [at(0.5 - w / l / 2), at(0.5 + w / l / 2)], r * 1.014, m, { seg: 10, ref: UP }); };
  for (const i of [1, N - 2]) collar(i, 0.16, vin); for (const i of [3, N - 4]) collar(i, 0.07, dark);
  const R = tubePath(r * 0.78, r * 0.66);
  for (let i = 2; i < N - 1; i++) { box(D, R[i][0] - 0.035, R[i][0] + 0.035, R[i][1] - 0.035, R[i][1] + 0.035, R[i][2] - 0.02, R[i][2] + 0.014, dark, { s: 1, tf: 0.01, tb: 0.01, ty: 0.01 }); if (i < N - 2) { tube([R[i][0], R[i][1], R[i][2] + 0.018], [R[i + 1][0], R[i + 1][1], R[i + 1][2] + 0.018], 0.012, white, 3); } }
  // לוח הירכתיים מעץ, ספסל אחורי מוגבה (0.42 מ' מעל הרצפה) ולוח ישיבה באמצע
  box(D, -1.5, -1.42, -0.5, 0.5, 0.04, 0.62, wood, { s: 0.7, top: wood2 }); box(D, -1.51, -1.41, -0.15, 0.15, 0.34, 0.65, dark, { s: 0.9 });
  box(D, -0.95, -0.65, -0.6, 0.6, 0.6, 0.64, white, { bot: true, s: 0.85 }); for (const sd of [1, -1]) box(D, -0.93, -0.67, sd * 0.56 - 0.03, sd * 0.56 + 0.03, 0.42, 0.6, alu, { s: 0.7 });
  box(D, 0.09, 0.35, -0.68, 0.68, 0.55, 0.585, wood, { bot: true, s: 0.85 }); for (const sd of [1, -1]) box(D, 0.185, 0.255, sd * 0.6 - 0.1, sd * 0.6 + 0.1, 0.57, 0.597, dark, { s: 1 });
  cb(D, -0.8, 0.32, 0.653, 0.26, 0.46, 0.03, 0.012, vin); // כרית הנהג
  // כיסוי בד בחרטום — עליו הפנס וטבעת הגרירה
  { const m = wide ? T.stripe : C('#343b42', 0, 0.8), q = (x, y, z) => B3(x, y, z), S = [[0.95, 0.5, 0.55, 0.16], [1.2, 0.42, 0.6, 0.12], [1.5, 0.24, 0.67, 0.05]], U = [-1, -0.5, 0, 0.5, 1], g = ([x, w, z, h], u) => q(x, u * w, z + h * (1 - u * u));
    const tgt = wide ? Sh : D; for (let i = 0; i < 2; i++) for (let k = 0; k < 4; k++) f4(tgt, [g(S[i], U[k]), g(S[i], U[k + 1]), g(S[i + 1], U[k + 1]), g(S[i + 1], U[k])], UP, m); for (let k = 0; k < 4; k++) f4(D, [q(0.95, U[k] * 0.5, 0.46), q(0.95, U[k + 1] * 0.5, 0.46), g(S[0], U[k + 1]), g(S[0], U[k])], [0, 0, 1], dark, { s: [0.6, 0.6, 0.9, 0.9] }); }
  // משוטים לאורך הצינורות
  for (const sd of [1, -1]) { const y = sd * 0.6, z = 0.575; tube([-0.55, y, z], [0.62, y * 0.96, z + 0.03], 0.016, alu, 6); box(D, -0.9, -0.54, y - 0.065, y + 0.065, z - 0.01, z + 0.012, T.org, { s: 0.8, tb: 0.05, ty: 0.02 }); box(D, 0.03, 0.09, y - 0.03, y + 0.03, z - 0.04, z + 0.02, black, { s: 1 }); }
  // המנוע עם ידית ההיגוי (הנהג יושב לימינה), ומוט הפנס
  const s = [0.55, 0.66, 0.78][e], M = outboard(0, { s, z: 0.66, ...cowlOf(T, e) });
  tube([M.x + 0.2 * s, 0.02, 0.72], [-1.16, 0.05, 0.84], 0.018, dark, 6); tube([-1.16, 0.05, 0.84], [-0.98, 0.055, 0.865], 0.026, rubber, 7);
  const nv = info.nav.mast; tube([nv[0], nv[1], 0.5], [nv[0], nv[1], nv[2] - 0.106], 0.016, steel, 5);
  // שדרוגים
  for (let i = 0; i < up.tank; i++) { const y = i ? -0.3 : 0.02, x = i ? -1.14 : -0.42, red = T.red; cb(D, x, y, zf + 0.115, 0.34, 0.24, 0.22, 0.04, red); cylB(x + 0.08, y, zf + 0.245, 0.03, 0.03, 0.04, 'y', black, 8); tube([x - 0.06, y - 0.07, zf + 0.25], [x - 0.06, y + 0.07, zf + 0.25], 0.013, black, 4); tube([x - 0.12, y, zf + 0.2], [-1.4, 0.09, 0.56], 0.011, rubber, 4); }
  if (up.design === 1) for (const i of [4, N / 2 - 1, N / 2, N - 5]) collar(i, 0.13, vin);
  if (wide) pennant(-1.4, 0.6, 0.75, vin);
  return T.finish([1.24, 0.76]);
}

// ---------- מפרשית ----------
export function buildSail(info, custom = null) {
  const lv = lvOf(info, custom), up = upOf(info.id, custom), zD = 0.93, zf = 0.52, wide = up.design === 2;
  const T = hull5({ ...info, b: { ...info.b, draft: 0.36, shape: { bow: 0.52, stern: 0.32, tr: 0.78, sheer: 0.3, bp: 1.75, bq: 0.78 } } }, lv, up, {
    hull: { rake: 0.38, flare: 0.16 }, zf, rimW: 0.22, xFore: -1.0, rub: ['#c9a77a', 0, 0.6], inner: ['#efece4', 0, 0.55], flat: true, mastUp: 0.05, navK: 0.7,
    topZ: (x, sh) => zD + sh, lev: levels(wide, 0.66, 0.08),
  });
  const { C, D, Sh, Gl, L, gel, white, dark, chrome, vin, stripe, steel, alu, floor, foredeck, rails, box, tube, cylB, wheel, at, topZ, loft, sw, cb, slab, house, f4, gear, racing, pennant, flag, outboard, cleat, stem, gauges } = T;
  const teak = C('#c39a63', 0, 0.68), teak2 = C('#b48a55', 0, 0.68), canvas = C(lv.stripe, 0, 0.85), cloth = C('#fcfbf6', 0, 0.8), cloth2 = C('#f1f0ea', 0, 0.8), rope = C('#e9e4d4', 0, 0.85), xs = -L / 2;
  floor(xs + 0.12, -1.0, teak, teak2, 7); const fz = foredeck(-1.0, 0.05, gel); stem(steel);
  // תחתית: סנפיר עם משקולת, והגה תלוי על הירכתיים
  const foil = (z, xf, xa, w) => [[xf, 0, z], [lerp(xf, xa, 0.12), w * 0.7, z], [lerp(xf, xa, 0.35), w, z], [lerp(xf, xa, 0.7), w * 0.6, z], [xa, 0, z]], boot = C(lv.boot, 0.1, 0.6);
  loft(D, [foil(-0.25, 0.7, -0.45, 0.07), foil(-0.64, 0.6, -0.35, 0.06)], boot); sw(D, [[0.75, 0, -0.68], [0.5, 0, -0.68], [0, 0, -0.68], [-0.6, 0, -0.68]], [0.03, 0.09, 0.1, 0.02], boot, { seg: 8 });
  loft(D, [foil(0.74, xs - 0.02, xs - 0.24, 0.03), foil(0.05, xs - 0.02, xs - 0.3, 0.035), foil(-0.62, xs - 0.06, xs - 0.26, 0.02)], (i) => (i ? boot : white), { cap0: white, cap1: boot });
  // תא ההגה: ספסלים עם כריות, שפה, כננות
  for (const sd of [1, -1]) {
    const S = [-2.12, -1.6, -1.02].map((x) => [x, at(x)[0] - 0.21]), zs = 0.91, q = (x, y, z) => B3(x, sd * y, z), yi = 0.44;
    for (let i = 0; i < 2; i++) { const [x0, w0] = S[i], [x1, w1] = S[i + 1]; f4(D, [q(x0, yi, zf), q(x1, yi, zf), q(x1, yi, zs), q(x0, yi, zs)], [-sd, 0, 0], white, { s: [0.55, 0.55, 0.95, 0.95] }); f4(D, [q(x0, yi, zs), q(x1, yi, zs), q(x1, w1, zs), q(x0, w0, zs)], UP, teak); if (!i) f4(D, [q(x0, yi, zf), q(x0, w0, zf), q(x0, w0, zs), q(x0, yi, zs)], [0, 0, 1], white, { s: [0.55, 0.55, 0.95, 0.95] }); }
    cb(D, -1.56, sd * 0.66, 0.935, 1.0, 0.38, 0.06, 0.022, canvas);
    const cm = (x) => at(x)[0] - 0.17, X = [-3.05, -2.4, -1.7, -0.95]; sw(D, X.map((x) => [x, sd * cm(x), topZ(x, 0) + 0.07]), same(X, [0.1, 0.05, 3.5]), gel, { seg: 8, ref: UP, cap0: 'flat' });
    const y = sd * cm(-1.75), z = topZ(-1.75, 0) + 0.16; cylB(-1.75, y, z + 0.025, 0.065, 0.058, 0.05, 'y', dark, 9); cylB(-1.75, y, z + 0.09, 0.045, 0.042, 0.1, 'y', chrome, 9); cylB(-1.75, y, z + 0.145, 0.055, 0.055, 0.025, 'y', chrome, 9);
  }
  // עמדת ההגה: עמוד, גלגל, שעונים; ספסל ההגאי לרוחב הירכתיים (0.42 מ' מעל הרצפה)
  cb(D, -2.16, 0, zf + 0.33, 0.15, 0.2, 0.66, 0.03, white); cb(D, -2.17, 0, 1.27, 0.11, 0.26, 0.13, 0.025, dark, { rx: -0.3 }); gauges(-2.235, [-0.065, 0.065], 1.28, 0.038, 0.5);
  wheel(-2.34, 0, 1.2, 0.24, 0.2);
  box(D, -3.05, -2.52, -0.72, 0.72, zf, 0.88, white, { s: 0.55, top: teak }); cb(D, -2.78, 0, 0.91, 0.42, 0.8, 0.06, 0.022, canvas);
  { const w = at(-3.3)[0] - 0.22; box(D, xs + 0.12, -3.05, -w, w, zf, 0.75, white, { s: 0.55, top: teak }); }
  // סולם רחצה מקופל על הירכתיים
  for (const y of [0.34, 0.58]) tube([xs - 0.03, y, 0.2], [xs - 0.03, y, zD + 0.06], 0.013, chrome, 5); for (const z of [0.28, 0.45, 0.62]) tube([xs - 0.03, 0.34, z], [xs - 0.03, 0.58, z], 0.013, chrome, 4);
  // התא: קירות נמוכים משופעים, חלון ארוך כהה, גג מקומר, פתחים ומאחזי טיק
  const zb = fz(0) - 0.04, H = [[-1.03, 0.72], [0.3, 0.74], [1.15, 0.6], [1.75, 0.38], [2.05, 0.16], [2.12, 0]], O = { zb, lean: 1.4, tum: 0.22 }, zr = zb + 0.4;
  house(Sh, H, [zb - 0.05, zb + 0.12, zb + 0.28, zr], gel, { ...O, s: (i) => [0.65, 0.9, 1, 1][i] });
  house(Gl, [[-0.72, 0.726], [0.28, 0.745], [0.95, 0.635], [1.3, 0.535]], [zb + 0.12, zb + 0.27], { t: 1 }, { ...O, lean: 0, zb });
  const rm = wide ? stripe : gel, roof = slab([[-1.06, 0.62], [-0.97, 0.67], [0.25, 0.68], [0.9, 0.56], [1.3, 0.36], [1.55, 0.15]], zr - 0.02, 0.04, 0.06, rm, rm);
  box(D, -1.05, -1.01, -0.66, 0.66, zf + 0.2, zr, white, { s: 0.75 }); box(D, -1.07, -1.03, -0.23, 0.23, zf + 0.06, zr - 0.02, C('#4b3423', 0, 0.55), { s: 0.7 });
  cb(D, -0.72, 0, roof(-0.72) + 0.012, 0.6, 0.5, 0.04, 0.012, C('#3a424a', 0.1, 0.25)); cb(D, 1.12, 0, roof(1.12) + 0.012, 0.34, 0.34, 0.04, 0.012, dark); cb(D, 2.4, 0, fz(2.4) + 0.01, 0.36, 0.36, 0.04, 0.012, dark);
  for (const sd of [1, -1]) sw(D, [[-0.25, sd * 0.54, roof(-0.25, 0.8) + 0.03], [0.3, sd * 0.54, roof(0.3, 0.8) + 0.03], [0.85, sd * 0.44, roof(0.85, 0.8) + 0.03]], 0.015, teak, { seg: 5 });
  // גגון בד מעל הפתח
  { const arc = (x, h, w) => { const s = []; for (let k = 0; k <= 4; k++) { const a = (k / 4) * (PI / 2); s.push([x, w * Math.sin(a) ** 0.85, zr + 0.02 + h * Math.cos(a) ** 0.6]); } return s; }, S = [arc(-0.35, 0.03, 0.56), arc(-0.55, 0.26, 0.62), arc(-0.85, 0.38, 0.67), arc(-1.25, 0.4, 0.68)]; loft(D, S, (i, k) => (i === 0 && k < 3 ? dark : canvas), { creaseS: [1] }); loft(D, S, C('#7d8286', 0, 0.8), { inv: true }); const E = S[3]; sw(D, [...E].reverse().concat(E.slice(1).map(([x, y, z]) => [x, -y, z])), 0.013, chrome, { seg: 5, ref: [0, 0, 1] }); }
  // התורן והכבלים. הזרועות נטויות חזק לאחור ולמעלה
  const mx = 0.5, zm = roof(mx) - 0.02, zt = 9.32, ws = 0.009, hs = [mx - 0.42, 0.5, 5.75];
  sw(D, [[mx, 0, zm], [mx, 0, 6], [mx, 0, zt]], [[0.062, 0.05], [0.058, 0.046], [0.042, 0.034]], alu, { seg: 9, ref: [0, 0, 1], cap1: 'flat' }); cylB(mx, 0, zm + 0.025, 0.11, 0.1, 0.04, 'y', steel, 9);
  for (const sd of [1, -1]) {
    const c = [mx - 0.22, sd * (at(mx)[0] - 0.08), topZ(mx, at(mx)[1]) + 0.02], a = [hs[0], sd * hs[1], hs[2]]; sw(D, [[mx - 0.02, sd * 0.04, 5.2], a], [[0.01, 0.035], [0.008, 0.024]], alu, { seg: 5, ref: UP, cap1: 'flat' });
    tube(c, a, ws, steel, 3); tube(a, [mx, sd * 0.03, zt - 0.08], ws, steel, 3); tube([c[0] + 0.1, c[1], c[2]], [mx, sd * 0.04, 5.1], ws, steel, 3); cb(D, c[0] + 0.05, c[1], c[2] + 0.05, 0.24, 0.025, 0.12, 0.008, steel);
    tube([xs + 0.15, sd * 0.72, zD + 0.02], [-1.9, 0, 4.6], ws, steel, 3);
  }
  tube([-1.9, 0, 4.6], [mx - 0.04, 0, zt - 0.04], ws, steel, 3); cylB(mx, 0, zt + 0.0, 0.03, 0.03, 0.05, 'y', steel, 6);
  // חלוץ על גליל, מיושר לאמצע (נשאר חלק מהגוף)
  const bow = [L / 2 - 0.16, 0, topZ(L / 2 - 0.15, at(L / 2 - 0.15)[1]) + 0.05], hd = [mx + 0.06, 0, 8.7], on = (k) => [0, 1, 2].map((j) => lerp(bow[j], hd[j], k));
  tube(bow, hd, 0.016, alu, 5); cylB(...on(0.02), 0.075, 0.075, 0.09, 'y', dark, 10);
  // בד: fn(u, v) → [x, y, z]; שני צדדים, נורמלים חלקים
  function cloth3(tgt, fn, nu, nv, mat) {
    const h = 0.02, nn = (u, v) => { const a = B3(...fn(Math.max(0, u - h), v)), b = B3(...fn(Math.min(1, u + h), v)), c = B3(...fn(u, Math.max(0, v - h))), d = B3(...fn(u, Math.min(1, v + h))), p = b.map((w, i) => w - a[i]), q = d.map((w, i) => w - c[i]); const n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], l = (Math.hypot(...n) || 1) * (n[0] < 0 ? -1 : 1); return n.map((w) => w / l); };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [a / nu, b / nv]), p = q.map(([u, v]) => B3(...fn(u, v))), n = q.map(([u, v]) => nn(u, v)), m = mat(i, j); f4(tgt, p, [1, 0, 0], m, { n }); f4(tgt, p, [-1, 0, 0], m, { n: n.map((w) => w.map((k) => -k)) }); }
  }
  { const ck = [mx + 0.42, 0.05, 2.06], t = on(0.86), jib = (u, v) => { const a = on(0.04 + v * 0.82), w = [0, 1, 2].map((j) => lerp(ck[j], t[j], v)), k = 1 - 0.985 * v; return [lerp(a[0], w[0], u), lerp(a[1], w[1], u) + Math.sin(PI * u ** 0.75) * 0.16 * k, lerp(a[2], w[2], u) - Math.sin(PI * u) * 0.09 * k]; };
    cloth3(D, jib, 6, 9, (i, j) => (i === 5 || (up.design === 1 && j > 5) ? canvas : j % 2 ? cloth : cloth2)); for (const sd of [1, -1]) tube(ck, [-0.95, sd * 0.94, zD + 0.12], 0.007, rope, 3); }
  // המנור והמפרש הראשי — גאומטריה נפרדת, יחסית לציר על התורן
  const zo = 2.2, px = mx - 0.07, S6 = new GeoBuilder(), bl = 2.72, z1 = 8.95 - zo;
  sw(S6, [[-0.02, 0, 0], [-bl * 0.5, 0, 0.02], [-bl, 0, 0.05]], same([0, 0, 0], [0.052, 0.036]), alu, { seg: 8, ref: UP, cap0: 'flat', cap1: 'flat' }); cylB(px + 0.01, 0, zo, 0.03, 0.03, 0.14, 'y', steel, 7);
  const line = (a, b, rr, m) => sw(S6, [a, b], rr, m, { seg: 4 });
  line([-0.02, 0, -0.42], [-0.75, 0, -0.03], 0.016, alu); for (const d of [0, 0.12]) line([-1.72 - d, 0, 0], [-1.72 - d * 0.4, 0, zD + 0.35 - zo], 0.009, rope); // תומך וגלגלות
  const main = (u, v) => { const c = lerp(bl - 0.12, 0.22, v) + 0.5 * Math.sin(PI * Math.min(1, v * 0.96)) ** 0.9, s = u * c; return [-0.02 - s, Math.sin(PI * u ** 0.75) * c * 0.1, lerp(0.1, z1, v) + u * 0.08 * (1 - v)]; };
  cloth3(S6, main, 7, 12, (i, j) => (wide && j > 8 ? canvas : j % 2 ? cloth : cloth2));
  for (const v of [2, 4, 7, 9]) for (let i = 0; i < 7; i++) for (const o of [0.012, -0.012]) { const a = main(i / 7, v / 12), b = main((i + 1) / 7, v / 12); f4(S6, [B3(a[0], a[1] + o, a[2] - 0.016), B3(b[0], b[1] + o, b[2] - 0.016), B3(b[0], b[1] + o, b[2] + 0.016), B3(a[0], a[1] + o, a[2] + 0.016)], [Math.sign(o), 0, 0], canvas); } // קרשי החיזוק
  for (let k = 0; k < 3; k++) { const a = main(0.985, 0.25 + k * 0.22); line(a, [a[0] - 0.24, a[1] + 0.02, a[2] - 0.04], 0.01, T.red); } // סרטי רוח
  // מעקה, קליטים, מגני דופן, עוגן, גלגל הצלה, דגל
  rails(xs + 0.35, L / 2 - 0.32, 0.5, 7, true, 0.05, true, 0.012);
  for (const sd of [1, -1]) { for (const x of [2.85, -3.05]) cleat(x, sd * (at(x)[0] - 0.09), topZ(x, at(x)[1]) + 0.015); for (const x of [-2.5, 0]) { const w = at(x)[0] + 0.075; sw(D, [[x, sd * w, 0.32], [x, sd * w, 0.38], [x, sd * w, 0.72], [x, sd * w, 0.78]], [0.035, 0.08, 0.08, 0.035], canvas, { seg: 8, cap0: 'flat', cap1: 'flat' }); tube([x, sd * (w - 0.1), zD + 0.5], [x, sd * w, 0.78], 0.009, rope, 3); } }
  box(D, L / 2 - 0.22, L / 2 + 0.06, -0.04, 0.04, bow[2] - 0.04, bow[2] - 0.01, chrome, { bot: true }); tube([L / 2 + 0.04, 0, bow[2] - 0.04], [L / 2 - 0.08, 0, bow[2] - 0.25], 0.02, steel, 5); cb(D, L / 2 - 0.05, 0, bow[2] - 0.22, 0.06, 0.18, 0.11, 0.015, steel, { rx: 0.6 });
  T.ring(xs + 0.34, -0.74, zD + 0.34, 0.16, 0.04, T.org, 'z', 14); flag(xs + 0.06, zD, 0.65);
  { const e = up.engine; outboard(-0.48, { s: [0.5, 0.6, 0.72][e], z: 0.75, ...cowlOf(T, e) }); } // מנוע עזר
  if (up.design === 1) racing(fz, (x) => at(x)[0] - 0.2, 2.62, 3.32, 0.12, 0.26, T.race(true), 6, Sh, 0.2);
  if (wide) pennant(3.3, topZ(3.3, at(3.3)[1]), 0.8, vin);
  gear({ ...up, fishing: Math.min(2, up.fishing) }, {
    k: 0.7, tank: [[-0.15, 0.95, zD + 0.03], [-0.15, -0.95, zD + 0.03]], bait: [-3.24, 0.3, 0.75], rods: [[-3.25, 0.86, zD + 0.3, 0.14], [-3.25, -0.86, zD + 0.3, -0.14]], rig: { x: -2.9, y: 0.9, z: zD + 0.24, len: 2.3 },
    roofRods: { x: -3.24, z: zD + 0.5, ys: [-0.62, 0.62] }, screen: [-2.19, 0, 1.46, 0.26, 0.16, 0.2], ant: [-3.2, 0.36, zD + 0.52], whips: [[-3.2, -0.36, zD + 0.52, 1.4], [mx - 0.03, 0.03, zt - 0.05, 0.6]], dome: [mx + 0.25, 0, 3.3, 0.19],
  });
  return { ...T.finish([mx + 0.09, 3.0]), sail: { geo: S6.build('detail'), pivot: B3(px, 0, zo) } };
}
