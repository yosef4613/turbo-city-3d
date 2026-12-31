// התנוחות של יוסף באוויר (player.setAction('custom', { pose })). מרחב הדמות: Y למעלה, מבט אל ‎-Z, האגן ב-0.95 (סביבו מסובבים את הגוף — main.js · body).
import { KL, KR, putHand, aimHand, fingers } from '../player/animator.js';
const lerp = (a, b, t) => a + (b - a) * t, cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

/** M: mode — fall | canopy | land | hold | rail · open 0..1 · side, fwd ‎-1..1 (מוחלקים) · flare 0..1 · sway */
export function skyPose(M) {
  return (p, k, t) => {
    const set = (n, v) => { p[n] = lerp(p[n], v, k); };
    if (M.mode === 'fall') return fall(p, k, t, M, set);
    if (M.mode === 'canopy') return canopy(p, k, t, M, set);
    if (M.mode === 'land') return land(p, k, t, M, set);
    if (M.mode === 'rail') return rail(p, k, t, M, set);
  };
}
// בטן למטה, קשת בגב, ידיים ורגליים פתוחות ורועדות ברוח. צלילה (fwd=1): ידיים צמודות ורגליים ישרות
function fall(p, k, t, M, set) {
  const d = cl(M.fwd), br = cl(-M.fwd), f = Math.sin(t * 19) * 0.012 + Math.sin(t * 31) * 0.008, s = M.side;
  set('hx', 0); set('hy', 0.95); set('hz', 0); set('hr', 0); set('hyaw', 0); set('hp', lerp(1.5, 1.5, d));
  set('sp', lerp(-0.1, 0.02, d)); set('cp', lerp(-0.14, 0, d)); set('np', lerp(-0.34, -0.2, d)); set('hdp', lerp(-0.7, -0.4, d)); set('hdy', -s * 0.25); set('sy', 0); set('cy', -s * 0.08);
  for (const [x, y, z, pi, sx] of [['lx', 'ly', 'lz', 'lp', -1], ['rx', 'ry', 'rz', 'rp', 1]]) {
    const q = f * sx + (sx === Math.sign(s) ? -0.06 * Math.abs(s) : 0);
    set(x, sx * lerp(0.25 + 0.05 * br, 0.09, d)); set(y, lerp(1.17 + 0.05 * br, 0.98, d) + q); set(z, lerp(0.63, 0.82, d)); set(pi, lerp(-2.15, -2.7, d));
  }
  set('kneeL', lerp(-0.35, 0, d)); set('kneeR', lerp(0.35, 0, d)); set('lyaw', 0.06); set('ryaw', -0.06);
  for (const K of [KL, KR]) {
    const x = K.sx, dn = x === Math.sign(s) ? 0.13 * Math.abs(s) : 0;
    putHand(p, K, k, x * lerp(0.56 + 0.06 * br, 0.27, d), lerp(1.13 + 0.05 * br - dn, 0.96, d) + f * x, lerp(-0.62, -0.02, d), lerp(0.5, 0.1, d) * x);
    aimHand(p, K, k, lerp(0.5 * x, 0.02 * x, d), lerp(0.2, -0.05, d), lerp(-0.84, 0.99, d), 0.05 * x, -1, 0.05); fingers(p, K, k, 0.08, 0.1, 0);
  }
}
// תלוי ברתמה: הידיים על ידיות ההיגוי ליד הרצועות, הצד שפונים אליו נמשך למטה; הרגליים רפויות ומתנדנדות
function canopy(p, k, t, M, set) {
  const sw = M.sway, o = M.open, fl = M.flare, s = M.side, br = cl(-M.fwd);
  set('hx', 0); set('hy', 0.95); set('hz', 0); set('hr', 0); set('hyaw', 0); set('hp', -0.12 + 0.05 * Math.sin(t * 0.9) - 0.12 * fl); set('sp', 0.08); set('cp', 0.04); set('np', 0.04); set('hdp', lerp(-0.35, 0.16, o) - 0.1 * fl); set('hdy', -s * 0.35); set('sy', 0); set('cy', -s * 0.06);
  for (const [x, y, z, pi, sx] of [['lx', 'ly', 'lz', 'lp', -1], ['rx', 'ry', 'rz', 'rp', 1]]) { const a = 0.24 + 0.1 * Math.sin(t * 1.3 + sx) + sw * 0.4 + 0.42 * fl; set(x, sx * 0.12); set(y, 0.95 - Math.cos(a) * 0.8 + 0.04 * sx * Math.sin(t * 1.1)); set(z, -Math.sin(a) * 0.8 + 0.03 * sx); set(pi, -0.5 + 0.75 * fl); }
  set('kneeL', 0.08); set('kneeR', -0.08); set('lyaw', 0.08); set('ryaw', -0.08);
  for (const K of [KL, KR]) {
    const x = K.sx, pull = cl(Math.max(0, s * x) * 0.75 + br * 0.6 + fl), y = lerp(1.72, 1.86 - 0.62 * pull, o);
    putHand(p, K, k, x * (0.235 + 0.09 * pull), y, -0.1 - 0.1 * pull, 0.35 * x); aimHand(p, K, k, 0.02 * x, 1, -0.1, -x, 0, 0.1); fingers(p, K, k, 0.92, 0.7, 0);
  }
}
// הנחיתה: ברכיים סופגות ומתיישרים, הידיים מורידות את הידיות
function land(p, k, t, M, set) {
  const c = M.crouch; set('hy', 0.95 - 0.26 * c); set('hp', 0.1 + 0.45 * c); set('sp', 0.05 + 0.18 * c); set('hdp', -0.1 * c); set('hz', 0.08 * c);
  for (const K of [KL, KR]) { putHand(p, K, k, K.sx * 0.33, lerp(1.0, 0.86, c), -0.24, 0.3 * K.sx); aimHand(p, K, k, 0, -0.6, -0.8, -K.sx, 0, 0); fingers(p, K, k, 0.5, 0.4, 0); }
}
// עומד בסל או ליד מעקה: יד אחת על השפה, והשנייה — על ידית המבער (up 0..1)
function rail(p, k, t, M, set) {
  const u = M.up || 0, h = M.rail || 1.08; set('hdp', 0.06 - 0.35 * u);
  putHand(p, KL, k, -0.3, h, -0.36, -0.3); aimHand(p, KL, k, 0.1, -0.25, -0.95, 0, -1, 0.2); fingers(p, KL, k, 0.55, 0.3, 0);
  putHand(p, KR, k, lerp(0.3, 0.16, u), lerp(h, 1.98, u), lerp(-0.36, -0.12, u), 0.3); aimHand(p, KR, k, -0.05, lerp(-0.25, 1, u), lerp(-0.95, -0.1, u), lerp(0, -1, u), lerp(-1, 0, u), 0.1); fingers(p, KR, k, lerp(0.55, 0.9, u), 0.5, 0);
}
