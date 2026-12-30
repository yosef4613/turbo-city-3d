// מכולת 40 רגל (r4-crit-look, סבב 8): הנמל ומסוף רכבת המשא. אותם חמישה מרובעים כמו קופסה — המסגרת, הדלתות עם מוטות הנעילה
// ומספר המכולה מצוירים בשיידר (materials.js, K.CONTAINER עם ex): ex = מספר הצלעות בדופן; 8 — הקצה עם הדלתות, 8.5 — הקצה הסגור.
import { mixCol } from './geo.js';
import { K } from './materials.js';

export const CONT = { L: 12.2, W: 2.44, H: 2.59 };
const TOP = [K.CONTAINER, 0, 3, 0];
/** hide — פאות מוסתרות שלא בונים: ביט 0..3 הדפנות לפי הסדר, ביט 4 הגג */
export function containerBox(g, x, y, z, ang, c, seed, hide = 0) {
  const co = Math.cos(ang), s = Math.sin(ang), hw = CONT.L / 2, hd = CONT.W / 2, y1 = y + CONT.H, sd = (seed % 200) + 1;
  const P = (a, b) => [x + a * co - b * s, z + a * s + b * co], R = [P(-hw, -hd), P(hw, -hd), P(hw, hd), P(-hw, hd)];
  for (let i = 0; i < 4; i++) {
    if (hide & (1 << i)) continue;
    const a = R[i], b = R[(i + 1) % 4], l = i % 2 ? CONT.W : CONT.L, n = i % 2 ? 8 : 41;
    g.quad([b[0], y, b[1]], [a[0], y, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [(b[1] - a[1]) / l, 0, -(b[0] - a[0]) / l], c, [n, 0], [0, 0], [0, CONT.H], [n, CONT.H], [K.CONTAINER, sd, 3, i % 2 ? (i === 1 ? 8 : 8.5) : 41]);
  }
  if (!(hide & 16)) g.quad([R[0][0], y1, R[0][1]], [R[3][0], y1, R[3][1]], [R[2][0], y1, R[2][1]], [R[1][0], y1, R[1][1]], [0, 1, 0], mixCol(c, [0, 0, 0], 0.08), [0, 0], [0, 0], [0, 0], [0, 0], TOP);
}

// הלוח של חברת המטען על דופן ארוכה: רקע לבן וסמל בצבע החברה. side: 1 / ‎-1 — הדופן
export const CARGO = [['בוקסליין', '#1f4f9a'], ['קרייטווי', '#1F8A70'], ['פליקרגו', '#C8312B'], ['סוויפטפאק', '#E06A1A']];
export function cargoArt(c, W, H, name, hex, FONT) {
  c.fillStyle = '#eef0ee'; c.fillRect(0, 0, W, H); c.fillStyle = hex; c.fillRect(W - H * 0.98, H * 0.12, H * 0.76, H * 0.76);
  c.fillStyle = '#eef0ee'; c.beginPath(); c.moveTo(W - H * 0.86, H * 0.68); c.lineTo(W - H * 0.6, H * 0.28); c.lineTo(W - H * 0.34, H * 0.68); c.lineTo(W - H * 0.46, H * 0.68); c.lineTo(W - H * 0.6, H * 0.47); c.lineTo(W - H * 0.74, H * 0.68); c.fill();
  c.fillStyle = hex; c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'middle'; let q = H * 0.72; do { c.font = `900 ${q}px ${FONT}`; q -= 3; } while (q > 12 && c.measureText(name).width > W - H * 1.25);
  c.fillText(name, (W - H) / 2 + H * 0.04, H * 0.54);
}
