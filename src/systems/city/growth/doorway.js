// הפתחים של המוסך הישן. לא ב-art.js: הוא בחבילה של החומרים (city-mat), שאסור לה לייבא את דגמי הרכב — נוצר מעגל טעינה
import { paintCar, carShade, roomView } from '../street/car_picture.js';

// פתח פתוח של מוסך (ציור עומק, 4.8 × 4 מ'): לדלתות של המוסך הישן, שהקיר שלהן אטום — חדר בפרספקטיבה אמיתית, כלים, אור מהתקרה,
// ורכב אמיתי מהדגמים של העיר (street/car_picture.js): 0 — על מתקן הרמה, 1 — על הרצפה
export const doorway = (n = 0) => (g, w, h) => {
  const V = roomView(w, h, 4.8, 4), Z = 7, eye = [0, 1.65, -7], poly = (c, ...p) => { g.fillStyle = c; g.beginPath(); for (const q of p) { const r = V(...q); g.lineTo(r[0], r[1]); } g.closePath(); g.fill(); };
  const X = 2.4, wall = (x, y0, y1, c0, c1) => { const q = g.createLinearGradient(V(x, 0, 0)[0], 0, V(x, 0, Z)[0], 0); q.addColorStop(0, c0); q.addColorStop(1, c1); poly(q, [x, y0, 0], [x, y1, 0], [x, y1, Z], [x, y0, Z]); };
  poly('#5d6972', [-X, 4, 0], [X, 4, 0], [X, 4, Z], [-X, 4, Z]); poly('#e9e3d4', [-X, 0, Z], [X, 0, Z], [X, 4, Z], [-X, 4, Z]);
  { const q = g.createLinearGradient(0, V(0, 0, Z)[1], 0, h); q.addColorStop(0, '#a3abb0'); q.addColorStop(1, '#79828a'); poly(q, [-X, 0, 0], [X, 0, 0], [X, 0, Z], [-X, 0, Z]); }
  for (const s of [-1, 1]) { wall(s * X, 1.2, 4, '#bdb7a8', s < 0 ? '#ddd7c8' : '#d3cdbe'); wall(s * X, 0, 1.2, '#263f57', '#35536f'); }
  poly('#35536f', [-X, 0, Z], [X, 0, Z], [X, 1.0, Z], [-X, 1.0, Z]); poly('#f5b700', [-X, 1.0, Z], [X, 1.0, Z], [X, 1.07, Z], [-X, 1.07, Z]);
  for (let i = 0; i < 4; i++) { const z = 0.9 + i * 1.6; for (const x of [-1.1, 1.1]) { poly('rgba(255,246,220,.3)', [x - 0.5, 3.99, z - 0.15], [x + 0.5, 3.99, z - 0.15], [x + 0.5, 3.99, z + 0.95], [x - 0.5, 3.99, z + 0.95]); poly('#fff8e4', [x - 0.3, 3.98, z], [x + 0.3, 3.98, z], [x + 0.3, 3.98, z + 0.8], [x - 0.3, 3.98, z + 0.8]); } }
  for (const x of [-1.75, 1.75]) poly('#e8b91f', [x - 0.05, 0, 0.1], [x + 0.05, 0, 0.1], [x + 0.05, 0, 6.6], [x - 0.05, 0, 6.6]);
  // הקיר האחורי: לוח כלים, מדפים עם פחיות וארון כלים אדום
  const at = (x0, y0, x1, y1, c, z = Z - 0.05) => poly(c, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
  at(-2.1, 1.6, -0.5, 2.9, '#6b4a2c'); for (let i = 0; i < 7; i++) { const x = -1.98 + i * 0.21, l = 0.35 + ((i * 7) % 5) * 0.1; at(x, 2.75 - l, x + 0.05, 2.75, '#dfe3e6'); at(x - 0.04, 2.68 - l, x + 0.09, 2.78 - l, i % 3 ? '#aab2b8' : '#c8312b'); }
  for (let r = 0; r < 2; r++) { at(0.3, 1.75 + r * 0.6, 2.1, 1.8 + r * 0.6, '#4a3622'); for (let i = 0; i < 8; i++) at(0.36 + i * 0.21, 1.8 + r * 0.6, 0.5 + i * 0.21, 2.02 + r * 0.6 + ((i * 5 + r) % 3) * 0.05, ['#c8312b', '#1f5fa8', '#e0a020', '#3f7a4a', '#d9d4c6'][(i * 2 + r) % 5]); }
  for (let i = 0; i < 3; i++) { const z = 5.6; at(1.35, i * 0.32, 2.15, 0.3 + i * 0.32, '#c22d27', z); at(1.45, 0.2 + i * 0.32, 2.05, 0.23 + i * 0.32, '#f1f1ee', z); }
  const lift = n ? 0 : 1.25, type = n ? 'crossover' : 'sedan', zc = 3.1; carShade(g, V, [0, 0, zc], 1.8, 4.2, n ? 0.62 : 0.34);
  const post = (x) => { poly('#b98508', [x - 0.13, 0, zc + 0.1], [x + 0.13, 0, zc + 0.1], [x + 0.13, 3.1, zc + 0.1], [x - 0.13, 3.1, zc + 0.1]); poly('#f0bd22', [x - 0.13, 0, zc - 0.1], [x + 0.13, 0, zc - 0.1], [x + 0.13, 3.1, zc - 0.1], [x - 0.13, 3.1, zc - 0.1]); };
  if (!n) { post(-1.5); post(1.5); for (const s of [-1, 1]) for (const z of [-1.1, 1.1]) poly('#2b3036', [s * 1.4, lift + 0.12, zc - 0.05], [s * 1.4, lift + 0.22, zc - 0.05], [s * 0.6, lift + 0.22, zc + z], [s * 0.6, lift + 0.12, zc + z]); }
  paintCar(g, type, n ? '#2f7fd1' : '#d9dde0', V, { at: [0, lift, zc], yaw: n ? 0.16 : -0.05, eye });
};
