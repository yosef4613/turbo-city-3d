// (r4-gfx-streets) הדגמים של פנסי הרחוב והרמזורים (קודם — בתוך props.js). אותו מיקום, גובה ואורך זרוע; אותם סוגי LAMP
// (ראש הפנס — נצבע בצבע המופע) ו-K_LENS (עדשות). יש אלפי פנסים, לכן כל משולש נספר: מודרני 60 → ~80, קלאסי 84 → ~95.
import { col } from '../geo.js';
import { K } from '../materials.js';
import { K_LENS } from '../pull.js';
import { Fb } from './furniture_kinds.js';

const PL = [K.PLAIN, 0, 3, 0], LAMP_P = [K.LAMP, 0, 3, 0];
const lum = (c, f) => [c[0] * f, c[1] * f, c[2] * f];
const wrap = (fn) => (g) => { const b = new Fb(g); fn(b, g); };

// פנס מודרני: בסיס יצוק, טבעת, עמוד מתחדד, זרוע מעוקלת (3 קטעים) של 2.0 מ' לכיוון +x וראש שטוח; הראש (LAMP) ב-(1.75, 8.44)
export const lampModern = wrap((b) => {
  const c = col('#5B6166'), d = lum(c, 0.62), l = lum(c, 1.25);
  b.cyl(0, -0.3, 0, 0.21, 0.15, 1.0, 6, d, false);           // בסיס
  b.cyl(0, 0.66, 0, 0.175, 0.12, 0.09, 6, l, false);         // טבעת
  b.cyl(0, 0.7, 0, 0.1, 0.07, 7.2, 5, c, false);             // עמוד
  b.rod([0, 7.86, 0], [0.22, 8.36, 0], 0.062, c, 4);         // הזרוע המעוקלת
  b.rod([0.2, 8.33, 0], [0.75, 8.6, 0], 0.055, c, 4);
  b.rod([0.72, 8.59, 0], [1.45, 8.62, 0], 0.05, c, 3);
  b.box(1.75, 8.52, 0, 0.98, 0.13, 0.36, l, 'fblrt', { taper: 0.06, top: lum(c, 1.5) });
  b.box(1.75, 8.44, 0, 0.82, 0.08, 0.3, [1, 1, 1], 'fblru', { par: LAMP_P });
});

// פנס קלאסי: בסיס מדורג, טבעות, עמוד דק, טבעת מתחת לראש (לא מוט רוחבי: מרחוק הוא נראה כמו צלב), ראש זכוכית משושה עם גג וכדור
export const lampClassic = wrap((b) => {
  const c = col('#2B2F2C'), d = lum(c, 0.7), l = lum(c, 1.7);
  b.cyl(0, -0.3, 0, 0.25, 0.17, 0.57, 6, d, false);
  b.cyl(0, 0.25, 0, 0.16, 0.085, 0.62, 6, c, false);
  b.cyl(0, 0.84, 0, 0.12, 0.09, 0.08, 6, l, false);
  b.cyl(0, 0.9, 0, 0.065, 0.05, 3.3, 5, c, false);
  b.cyl(0, 3.82, 0, 0.09, 0.07, 0.09, 5, l, false);
  b.cyl(0, 4.16, 0, 0.07, 0.24, 0.2, 6, c, false);
  b.cyl(0, 4.35, 0, 0.2, 0.25, 0.6, 6, [1, 1, 1], false);
  for (let i = b.g.count - 36; i < b.g.count; i++) b.g.q[i * 4] = K.LAMP;
  b.cyl(0, 4.95, 0, 0.33, 0.1, 0.24, 6, c, false);
  b.cyl(0, 5.19, 0, 0.09, 0.02, 0.2, 4, l, false);
});

// הגרסאות הרחוקות: צללית, ראש זוהר ועדשות בלבד (מודרני 24, קלאסי 24, רמזור ~30 משולשים)
export const lampModernFar = wrap((b) => {
  const c = col('#5B6166');
  b.cyl(0, -0.3, 0, 0.15, 0.07, 8.6, 3, c, false);
  b.rod([0, 8.2, 0], [1.5, 8.62, 0], 0.07, c, 3);
  b.box(1.75, 8.44, 0, 0.95, 0.2, 0.34, [1, 1, 1], 'fblru', { par: LAMP_P });
});
export const lampClassicFar = wrap((b) => {
  const c = col('#2B2F2C');
  b.cyl(0, -0.3, 0, 0.13, 0.06, 4.6, 3, c, false);
  b.cyl(0, 4.35, 0, 0.2, 0.25, 0.6, 4, [1, 1, 1], false);
  for (let i = b.g.count - 24; i < b.g.count; i++) b.g.q[i * 4] = K.LAMP;
  b.cyl(0, 4.95, 0, 0.33, 0.04, 0.4, 4, c, false);
});

const LENS_Y = [0.36, 0, -0.36]; // אדום, צהוב, ירוק (יחסית למרכז הראש)
const LENS_C = [col('#ff2a1a'), col('#ffb000'), col('#19e07a')];
// רמזור: עמוד עם ראש קטן (3 מ'), זרוע באורך arm לכיוון +x, ראש עליון עם לוח רקע בשפה צהובה, כובע מעל כל עדשה, וראש
// להולכי הרגל (פונה אל הכביש, +x; דולק הפוך: אדום לרכב = ירוק להולך הרגל). העדשות דולקות לפי צבע המופע (pull.js)
export const signalPole = (arm) => wrap((b, g) => {
  const c = col('#3E4347'), dk = col('#15181C'), l = lum(c, 1.35);
  b.cyl(0, -0.3, 0, 0.27, 0.16, 0.66, 6, lum(c, 0.65), false);
  b.cyl(0, 0.3, 0, 0.13, 0.11, 5.86, 6, c, true, l);
  b.box(0, 1.12, -0.14, 0.17, 0.26, 0.1, col('#E8B21E'), 'flrtu'); b.box(0, 1.2, -0.195, 0.08, 0.08, 0.02, dk, 'f'); // לחצן להולכי רגל
  // גוף + לוח רקע (שפה צהובה בראש הגדול) + כובעים + עדשות
  const head = (x, yc, zf, s, w, d, h, rim) => {
    b.box(x, yc - h / 2, zf + d / 2 + 0.03, w, h, d, dk, 'blrtu');
    if (rim) b.q([x + w / 2 + 0.13, yc - h / 2 - 0.1, zf + 0.035], [x - w / 2 - 0.13, yc - h / 2 - 0.1, zf + 0.035], [x - w / 2 - 0.13, yc + h / 2 + 0.1, zf + 0.035], [x + w / 2 + 0.13, yc + h / 2 + 0.1, zf + 0.035], [0, 0, -1], rim, null, PL);
    const m = rim ? 0.085 : 0.04;
    b.q([x + w / 2 + m, yc - h / 2 - m * 0.6, zf + 0.02], [x - w / 2 - m, yc - h / 2 - m * 0.6, zf + 0.02], [x - w / 2 - m, yc + h / 2 + m * 0.6, zf + 0.02], [x + w / 2 + m, yc + h / 2 + m * 0.6, zf + 0.02], [0, 0, -1], dk);
    if (rim) b.q([x - w / 2 - 0.13, yc - h / 2 - 0.1, zf + 0.04], [x + w / 2 + 0.13, yc - h / 2 - 0.1, zf + 0.04], [x + w / 2 + 0.13, yc + h / 2 + 0.1, zf + 0.04], [x - w / 2 - 0.13, yc + h / 2 + 0.1, zf + 0.04], [0, 0, 1], dk);
    for (let i = 0; i < 3; i++) {
      const y = yc + LENS_Y[i] * s, r = 0.125 * s, n = 8;
      b._w();
      for (let j = 1; j + 1 < n; j++) {
        const A = (q) => { const a = (q / n) * Math.PI * 2 + 0.3; return [x + Math.cos(a) * r, y + Math.sin(a) * r, zf]; };
        g.tri(A(0), A(j + 1), A(j), [0, 0, -1], LENS_C[i], [0, 0], [0, 0], [0, 0], [K_LENS, i, 3, 0]);
      }
      b._w();
      // כובע: גג וצדדים קצרים שבולטים קדימה
      const v = 0.19 * s, R = r * 1.12, yt = y + R, ys = y + R * 0.1, hc = lum(dk, 1.6);
      b.q([x + R, yt, zf], [x - R, yt, zf], [x - R, yt - 0.02, zf - v], [x + R, yt - 0.02, zf - v], [0, 1, 0], hc);
      b.q([x + R, yt - 0.01, zf], [x - R, yt - 0.01, zf], [x - R, yt - 0.03, zf - v], [x + R, yt - 0.03, zf - v], [0, -1, 0], dk);
      for (const e of [-1, 1]) for (const o of [1, -1]) { b._w(); const p = [[x + e * R, yt, zf], [x + e * R, ys, zf], [x + e * R, yt - 0.02, zf - v]]; const f = (e > 0) === (o > 0); g.tri(p[0], f ? p[2] : p[1], f ? p[1] : p[2], [e * o, 0, 0], o > 0 ? hc : dk, [0, 0], [0, 0], [0, 0], PL); b._w(); }
    }
  };
  head(0, 2.9, -0.42, 0.8, 0.32, 0.24, 1.0, null);
  b.rod([0, 6.0, 0], [arm, 6.0, 0], 0.07, c, 4);
  if (arm > 1.6) b.rod([0, 5.35, 0], [Math.min(1.3, arm * 0.4), 5.96, 0], 0.04, c, 3); // תמיכה אלכסונית
  head(arm, 6.0 - 0.575, -0.38, 1, 0.34, 0.26, 1.15, col('#F2C230', 0.9));
  // ראש להולכי רגל
  b.box(0.21, 2.42, 0.02, 0.2, 0.62, 0.3, dk, 'fbrtu');
  for (const [y, k, slot] of [[2.76, LENS_C[0], 2], [2.46, LENS_C[2], 0]]) b.q([0.315, y, 0.12], [0.315, y, -0.08], [0.315, y + 0.21, -0.08], [0.315, y + 0.21, 0.12], [1, 0, 0], k, null, [K_LENS, slot, 3, 0]);
});
export const signalFar = (arm) => wrap((b, g) => {
  const c = col('#3E4347'), dk = col('#15181C');
  b.cyl(0, -0.3, 0, 0.16, 0.1, 6.4, 3, c, false);
  b.rod([0, 6.0, 0], [arm, 6.0, 0], 0.08, c, 3);
  b.box(arm, 6.0 - 1.15, -0.2, 0.5, 1.2, 0.26, dk, 'fblr');
  b._w();
  for (let i = 0; i < 3; i++) {
    const y = 6.0 - 0.575 + LENS_Y[i], r = 0.13, P = [[arm + r, y - r, -0.38], [arm - r, y - r, -0.38], [arm - r, y + r, -0.38], [arm + r, y + r, -0.38]];
    for (const [p, q, t] of [[0, 1, 2], [0, 2, 3]]) g.tri(P[p], P[q], P[t], [0, 0, -1], LENS_C[i], [0, 0], [0, 0], [0, 0], [K_LENS, i, 3, 0]);
  }
  b._w();
});
