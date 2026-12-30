// תנוחת הצלילה של יוסף (setAction('custom', { pose })): בשחייה — גוף אופקי וישר, ידיים לצד הגוף ובעיטות סנפירים מהירך;
// בעצירה — כמעט זקוף, ידיים פתוחות שמאזנות ורגליים שדורכות לאט במים. M: sw — 0 עומד … 1 שוחה, ph — שלב הבעיטה, amp — עוצמתה.
// מרחב הדמות: Y למעלה, מבט אל ‎-Z, האגן בגובה 0.95 (סביבו מסובבים את הגוף ב-index.js).
import { KL, KR, putHand, aimHand, fingers } from '../../player/animator.js';

const lerp = (a, b, t) => a + (b - a) * t;
export function divePose(M) {
  return (p, k, t) => {
    const s = M.sw, br = Math.sin(t * 1.5), a = Math.sin(M.ph), lagA = Math.sin(M.ph - 0.9), set = (n, v) => { p[n] = lerp(p[n], v, k); };
    const lean = lerp(0.3, 1.46, s);
    set('hx', 0); set('hy', 0.95); set('hz', 0); set('hr', 0.03 * a * s); set('hyaw', 0.05 * a * s); set('hp', lean + 0.03 * br);
    set('sp', lerp(0.08, 0.02, s)); set('cp', lerp(0.05, -0.05, s)); set('np', lerp(-0.1, -0.34, s)); set('hdp', lerp(-0.16, -0.78, s)); set('hdy', 0); set('sy', -0.05 * a * s); set('cy', -0.04 * a * s);
    // רגל: כף הרגל על קשת סביב הירך. בשחייה מאחור, בעצירה מתחת ומעט מאחור
    const leg = (x, y, z, pi, q, qf, sx) => { const g = lerp(0.38, 1.45, s) + q * lerp(0.26, 0.24, s) * M.amp, L = lerp(0.79 - 0.05 * Math.max(0, q), 0.835 - 0.03 * Math.max(0, -q), s); set(x, sx * lerp(0.13, 0.09, s)); set(y, 0.93 - Math.cos(g) * L); set(z, Math.sin(g) * L); set(pi, lerp(-1.05, -2.72, s) + qf * lerp(0.2, 0.34, s) * M.amp); };
    leg('lx', 'ly', 'lz', 'lp', a, lagA, -1); leg('rx', 'ry', 'rz', 'rp', -a, -lagA, 1);
    set('kneeL', 0); set('kneeR', 0); set('lyaw', 0.04); set('ryaw', -0.04);
    for (const K of [KL, KR]) {
      const x = K.sx, w = Math.sin(t * 2.1 + (x > 0 ? 0.5 : 0));
      putHand(p, K, k, x * lerp(0.43 + 0.05 * w, 0.25, s), lerp(1.13 + 0.04 * Math.cos(t * 2.1), 0.86 + 0.012 * br, s), lerp(-0.34 + 0.05 * w, -0.02, s), lerp(0.35, 0.1, s) * x);
      aimHand(p, K, k, lerp(0.35 * x, 0.02 * x, s), lerp(-0.1, -0.12, s), lerp(-0.9, 0.99, s), lerp(-0.1 * x, -0.95 * x, s), lerp(-1, -0.2, s), 0); fingers(p, K, k, lerp(0.22, 0.16, s), 0.25, 0);
    }
  };
}
