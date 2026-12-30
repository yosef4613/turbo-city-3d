// "דלק טורבו" של השחקן (r5-biz-inside): מה שמשתנה בחנות התחנה המערבית לפי רמת השדרוג. fuel.js קורא מכאן.
// 1 — שיפוץ: רצפת טרצו בהירה, מאפים חמים בוויטרינה, פסי אור, עציצים. 2 — יוקרה: רצפת אבן, תקרת עץ, טרקלין נהגים עם כורסאות עור, טבעות אור ושלט ניאון.
import { m } from './kit_mat.js';

const PI = Math.PI, BRASS = m('metal', '#d0a24a', { gloss: 0.85 }), WARM = m('flat', '#ffdca0', { glow: 1 }), NEON = m('flat', '#ffc21a', { glow: 1 }), DARK = m('flat', '#1d2227', { gloss: 0.4 }), BUN = ['#c98a3e', '#a8622a', '#d9a45a'].map((c) => m('flat', c, { gloss: 0.3 }));
export const FUEL_BIZ = { id: 'fuel', place: 'fuel_1', storey: 0, name: 'דלק טורבו' };
export const fuelLook = (L, level) => (level < 1 ? L : level < 2 ? { ...L, floor: m('terrazzo', '#d9d2c4'), wall: m('plaster', '#fbf3df'), dado: m('veneer', '#a5713f'), ceil: m('panel', '#f7f5ee'), top: '#efe6d2' }
  : { ...L, floor: m('marble', '#c9bfa9', { gloss: 0.8 }), wall: m('plaster', '#5b87a6'), dado: m('veneer', '#5a3a24'), ceil: m('veneer', '#d3a675'), accent: '#1f3446', top: '#efe9dc' });

export function furnishFuel(K, level) {
  if (!level) return; const G = K.G;
  // ויטרינת מאפים חמים בקיר האחורי
  K.put([0.36, -8.5, PI], 1.5, 0.6, 1.5, (g) => {
    g.box(0, 0, 0, 1.5, 0.72, 0.6, m('veneer', level > 1 ? '#3a2618' : '#a5713f'), { bev: 0.015 }); g.box(0, 0.72, 0, 1.54, 0.04, 0.64, level > 1 ? BRASS : m('metal', '#cfd5da', { gloss: 0.7 })); g.box(0, 0.76, 0.27, 1.5, 0.72, 0.04, m('flat', '#fff0d0', { glow: 0.55 })); g.box(0, 1.48, 0, 1.54, 0.05, 0.62, DARK, { bottom: true });
    for (const s of [-1, 1]) g.box(s * 0.74, 0.76, 0, 0.025, 0.72, 0.56, DARK); g.box(0, 1.12, 0.05, 1.44, 0.02, 0.4, m('metal', '#cfd5da', { gloss: 0.8 }), { bottom: true }); g.box(0, 1.44, -0.2, 1.4, 0.03, 0.04, WARM, { bottom: true });
    for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) g.ball(-0.62 + i * 0.177, (r ? 1.17 : 0.81), -0.04 + (i % 2) * 0.12, 0.085, 0.05, 0.06, BUN[(i + r) % 3], 8, 5);
  });
  K.glass(0.36, 0.76, -8.19, 1.46, 0.7, 0); K.sign({ text: 'חם מהתנור', x: 0.36, z: -8.84, y: 2.28, w: 1.4, h: 0.32, yaw: PI, bg: level > 1 ? '#1d2227' : '#b4573a', fg: '#ffe2a6', glow: 1 });
  // פס אור לאורך הקירות מתחת לפס הצבע, ועציצים
  G.at(0, 0, 0, 0); for (const s of [-1, 1]) G.box(s * 6.86, 2.82, -4.5, 0.04, 0.05, 8.6, WARM, { bottom: true }); G.box(0, 2.82, -8.86, 13.6, 0.05, 0.04, WARM, { bottom: true });
  for (const p of [[6.45, -4.55, 0], [-3.05, -8.5, 0]]) K.plant(p, { s: level > 1 ? 1.35 : 1.1, pot: level > 1 ? '#2a2f34' : '#e7e2d8' });
  if (level < 2) return;
  // טרקלין הנהגים מול החלון הימני: שתי כורסאות, שולחן ושטיח
  K.rug(5.7, -3.0, 2.0, 2.4, { color: '#c8b48a' });
  K.sofa([6.3, -3.05, -PI / 2], { w: 1.9, color: '#6b3a22', tex: 'leather', n: 2 });
  K.put([5.25, -3.05, 0], 0.55, 0.55, 0.45, (g) => { g.cyl(0, 0, 0, 0.2, 0.16, 0.42, BRASS, 14); g.cyl(0, 0.42, 0, 0.3, 0.3, 0.03, m('marble', '#efe9dc'), 18); g.cyl(0.08, 0.45, 0, 0.04, 0.05, 0.1, m('flat', '#f4f2ec'), 10); });
  K.sign({ text: 'טרקלין הנהגים', x: 6.88, z: -3.05, y: 1.95, w: 2.1, h: 0.42, yaw: -PI / 2, bg: '#14202b', fg: '#ffc21a', glow: 1 });
  // טבעות אור תלויות מעל המעברים, ורצועות פליז ברצפה
  for (const [x, z] of [[-0.1, -2.4], [-0.1, -6.2], [4.3, -4.8]]) { K.put([x, z, 0], 0, 0, 0, (g) => { for (let i = 0; i < 16; i++) { const a = i * PI / 8, b = a + PI / 8; g.rod([Math.cos(a) * 0.62, 2.72, Math.sin(a) * 0.62], [Math.cos(b) * 0.62, 2.72, Math.sin(b) * 0.62], 0.028, NEON, 5); } for (const a of [0.4, 2.5, 4.6]) g.rod([Math.cos(a) * 0.62, 2.73, Math.sin(a) * 0.62], [0, 3.4, 0], 0.006, DARK, 3); }); }
  for (const x of [-3.3, 3.0]) G.flat(x - 0.03, -8.2, x + 0.03, -0.3, 0.013, BRASS, true);
}
