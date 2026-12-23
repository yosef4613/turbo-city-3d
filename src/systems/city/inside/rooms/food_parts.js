// חלקים משותפים לחדרי האוכל (מכולת, קפה, מסעדה, גלידה, דגים, מרתף) — מעל הערכה (kit.js). בלי export default: הקובץ לא נרשם כחדר.
import { shade } from '../geom.js';

/** מרובע מארבע נקודות כלשהן; dir — לאן הוא צריך לפנות (הסדר מתהפך לבד) */
export function face(geo, a, b, c, d, dir, col, k = 0, ao = 1, o = null) {
  const cr = (p, q, r) => { const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
  let n = cr(a, b, c), l = Math.hypot(...n); if (l < 1e-6) { n = cr(a, c, d); l = Math.hypot(...n); } if (l < 1e-9) return;
  n = n.map((x) => x / l);
  if (dir && n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] < 0) { [a, b, c, d] = [b, a, d, c]; n = n.map((x) => -x); if (Array.isArray(ao)) ao = [ao[1], ao[0], ao[3], ao[2]]; }
  geo.quad(a, b, c, d, n, col, k, ao, o);
}
/** אור לאורך קו (דלפק, קיר): שרשרת כתמים. אור אחד רחב נחתך במפת החדר ב-r×1.75, וגם מצייר השתקפות של מנורה שאיננה */
export function strip(K, x, z, r, i, c, w = 0, d = 0) {
  const L = Math.max(w, d), n = Math.max(1, Math.round(L / (r * 1.1)) + (L > 0 ? 1 : 0)), q = n > 1 ? i * Math.max(0.62, Math.min(1, L / (n - 1) / (r * 1.77))) : i;
  for (let k = 0; k < n; k++) { const t = n > 1 ? k / (n - 1) - 0.5 : 0; K.light(x + (w >= d ? L * t : 0), z + (w >= d ? 0 : L * t), r, q, c); }
}
/** סוכך פסים: מהקיר (y1, z1) יורד אל הקצה (y0, z0 — קדימה), עם שוליים תלויים */
export function awning(K, x0, x1, y1, z1, y0, z0, c1, c2, n = 12, drop = 0.2) {
  const { geo, S } = K, w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w, b = a + w, c = i % 2 ? c2 : c1;
    face(geo, [a, y0, z0], [b, y0, z0], [b, y1, z1], [a, y1, z1], [0, 1, -1], c, S.fabric, [1, 1, 0.8, 0.8]);
    geo.quad([b, y0 - drop, z0], [a, y0 - drop, z0], [a, y0, z0], [b, y0, z0], [0, 0, -1], shade(c, 0.94), S.fabric, 1);
    face(geo, [a, y0 - drop, z0], [b, y0 - drop, z0], [(a + b) / 2 + w * 0.2, y0 - drop - 0.06, z0], [(a + b) / 2 - w * 0.2, y0 - drop - 0.06, z0], [0, 0, -1], shade(c, 0.94), S.fabric, 0.95);
  }
}
/** חבית שוכבת: הציר לאורך z, הפנים ב-z (אל הדלת), מרכז (x, y) */
export function barrelH(K, x, y, z, r, L, c = '#8a5a30', o = {}) {
  const { geo, S } = K, n = o.seg || 10, hoop = o.hoop || '#4a4440';
  const P = [[0, 0.86, 1], [0.09, 0.9, 0], [0.32, 0.985, 1], [0.42, 1, 0], [1, 0.92, 0]];
  const pt = (t, k, i) => { const a = i / n * Math.PI * 2; return [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k, z + t * L]; };
  for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < n; i++) {
    const m = (i + 0.5) / n * Math.PI * 2, s = P[j][2];
    face(geo, pt(P[j][0], P[j][1], i), pt(P[j + 1][0], P[j + 1][1], i), pt(P[j + 1][0], P[j + 1][1], i + 1), pt(P[j][0], P[j][1], i + 1), [Math.cos(m), Math.sin(m), 0], s ? hoop : (i % 2 ? c : shade(c, 0.88)), s ? S.metal : S.wood, 0.72 + 0.28 * (Math.sin(m) * 0.5 + 0.5));
  }
  // הפנים: קרשים אנכיים, טבעת חיצונית וברז
  const f = (k, i, dz) => { const a = i / n * Math.PI * 2; return [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k, z + dz]; };
  for (let i = 0; i < n; i += 2) face(geo, [x, y, z + 0.03], f(0.84, i, 0.03), f(0.84, i + 1, 0.03), f(0.84, i + 2, 0.03), [0, 0, -1], shade(c, 1.16), S.wood, 0.95);
  for (const q of o.lines || [-0.45, -0.15, 0.15, 0.45]) { const hh = r * 0.8 * Math.sqrt(1 - q * q); K.panel(x + q * r, y - hh, z + 0.026, r * 0.035, hh * 2, shade(c, 0.5), S.plain); }
  if (o.tap) { geo.box(x - 0.03, y - r * 0.52, z - 0.14, x + 0.03, y - r * 0.44, z + 0.03, '#c79a45', S.metal); geo.box(x - 0.015, y - r * 0.44, z - 0.1, x + 0.015, y - r * 0.3, z - 0.07, '#c79a45', S.metal); }
  if (o.bar) geo.box(x - r * 0.8, y - 0.05, z + 0.005, x + r * 0.8, y + 0.05, z + 0.03, shade(c, 0.8), S.wood);
}
/** חבית עומדת (y — הרצפה שלה) */
export function barrelV(K, x, y, z, r = 0.34, h = 0.92, c = '#8a5a30', o = {}) {
  const { geo, S } = K, n = o.seg || 11, hp = o.hoop || '#4a4440';
  geo.cyl(x, y, z, r * 0.84, h / 2, c, S.wood, { seg: n, r2: r, caps: '' }); geo.cyl(x, y + h / 2, z, r, h / 2, c, S.wood, { seg: n, r2: r * 0.84, top: o.top || shade(c, 1.15), aoB: 1 });
  for (const t of [0.08, 0.36, 0.8]) { const k = 1 - 0.16 * Math.abs(t + 0.03 - 0.5) * 2; geo.cyl(x, y + h * t, z, r * k + 0.008, h * 0.06, hp, S.metal, { seg: n, caps: '', aoB: 1 }); }
  if (o.solid !== 0) K.solid(x - r * 0.85, z - r * 0.85, x + r * 0.85, z + r * 0.85, h);
}
/** שרפרף עגול; h ברירת מחדל 0.48 = אפשר לשבת (רושם נקודת ישיבה); high — גבוה, קישוט */
export function stool(K, x, z, rot, c = '#e2607f', o = {}) {
  K.at(x, z, rot, () => {
    const { geo, S } = K, h = o.h || 0.48;
    geo.cyl(0, 0, 0, 0.19, 0.03, '#cfd4d8', S.chrome, { seg: 9 }); geo.cyl(0, 0.03, 0, 0.03, h - 0.09, '#cfd4d8', S.chrome, { seg: 5, caps: '' });
    geo.cyl(0, h - 0.07, 0, 0.19, 0.03, '#cfd4d8', S.chrome, { seg: 10, caps: '' }); geo.cyl(0, h - 0.045, 0, 0.2, 0.05, c, S.gloss, { seg: 10, r2: 0.175 });
    if (h > 0.6) geo.torus(0, h * 0.4, 0, 0.13, 0.012, '#cfd4d8', S.chrome, { seg: 7, tube: 3 });
    K.shadow(-0.18, -0.18, 0.18, 0.18, 0.3);
    if (o.sit !== 0 && h < 0.6) K.person(0, 0, { kind: 'sit', act: o.act || 'eat', ...(o.kid ? { role: 'kid' } : {}) });
  });
}
/** נר דולק; r — רדיוס כתם האור (0 = בלי) */
export function candle(K, x, y, z, h = 0.14, r = 0.9) {
  const { geo, S } = K;
  geo.cyl(x, y, z, 0.028, h, '#f1e4c4', S.plain, { seg: 4, aoB: 0.8 }); geo.ball(x, y + h + 0.045, z, 0.03, '#ffb648', S.lamp, { seg: 4, rings: 2, sy: 1.8 });
  if (r) K.light(x, z, r, 0.45, [1, 0.62, 0.28]);
}
/** בקבוק תלת־ממדי */
export function bottle3(K, x, y, z, c = '#24161a', lab = '#f1e4c4', s = 1) {
  const { geo, S } = K;
  geo.cyl(x, y, z, 0.044 * s, 0.2 * s, c, S.gloss, { seg: 6, caps: '' }); geo.cyl(x, y + 0.2 * s, z, 0.044 * s, 0.06 * s, c, S.gloss, { seg: 6, r2: 0.017 * s, caps: '' }); geo.cyl(x, y + 0.26 * s, z, 0.018 * s, 0.09 * s, '#7c1f2b', S.gloss, { seg: 4 });
  geo.cyl(x, y + 0.06 * s, z, 0.047 * s, 0.09 * s, lab, S.plain, { seg: 6, caps: '' });
}
/** ערימת קרטונים: [[x, z, w, h, d], …] מונחים זה על זה לפי הסדר (y מצטבר כש-up) */
export function carton3(K, x, y, z, w, h, d, c = '#c49a62') {
  const { geo, S } = K; geo.box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, c, S.plain); geo.box(x - 0.04, y + 0.002, z - d / 2 - 0.004, x + 0.04, y + h + 0.004, z + d / 2 + 0.004, '#ead9b0', S.plain, { skip: 'lrb', aoB: 1 });
}
