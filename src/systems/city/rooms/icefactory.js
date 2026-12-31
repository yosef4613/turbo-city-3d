// בית החרושת לגלידה מבפנים: דלפק טעימות ורוד, אולם ייצור בצבע מנטה עם דודים, צינורות ומנהרת הקפאה שגביעים יוצאים ממנה, ומקפיא תעשייתי כחול עם שלג אמיתי.
// המטרה: יוסף ממציא טעם (בסיס, תוספת, שם) — הדוד מתערבל בצבע שלו, והטעם נכנס לדלפק ולשלט. במקפיא: לובשים אפוד פוך, ובונים איש שלג לפני שקופאים.
import { m } from './kit_mat.js';
import { PI, C, drum, disc, belt, puff, txt, fill, hider, ease, clamp, lerp } from './make_parts.js';

const PINK = m('flat', '#f58fb0', { gloss: 0.4 }), ROSE = m('flat', '#d8577c', { gloss: 0.4 }), MINT = m('flat', '#9fdcc8', { gloss: 0.35 }), CRM = m('flat', '#fbeccf', { gloss: 0.3 }), CONE = m('slats', '#d59a4e', { scale: 0.35 }), SNOW = m('flat', '#f4faff', { gloss: 0.15 }), ICE = m('flat', '#bfe6fb', { gloss: 0.9, glow: 0.12 }), STAIN = m('metal', '#dfe5e9', { gloss: 0.85 });
const BASE = [['וניל', '#fbe9b8'], ['תות', '#f0708f'], ['שוקולד', '#6b3a22'], ['פיסטוק', '#a9c96b'], ['אוכמניות', '#6b5bb0'], ['לימון', '#f7e14c']];
const ADD = [['עוגיות', '#3b2a22'], ['סוכריות', '#35a7e0'], ['קרמל', '#c9792a'], ['אגוזים', '#a8743a'], ['פלפל. סתם רעיון', '#d8352a']];
const NAME = ['ענן על גלגלים', 'קפוא בצומת', 'הפנצ׳ר המתוק', 'טורבו כפול'];
const VX = -3.4, VZ = -14.6, TUN = { x: -4, z: -20.8 }, SNX = 13.2, SNZ = -17.4;
const colorOf = (R, i) => (R && R.mem.mix ? (i ? ADD[R.mem.mix.a][1] : BASE[R.mem.mix.b][1]) : i ? '#f58fb0' : '#fbeccf');

/** גביע: כדורים בצבעים */
function cone(g, x, y, z, k, cs) { g.cyl(x, y, z, 0.012 * k, 0.05 * k, 0.17 * k, CONE, 8, { noTop: true }); cs.forEach((c, i) => g.ball(x, y + (0.2 + i * 0.075) * k, z, (0.058 - i * 0.006) * k, 0.052 * k, (0.058 - i * 0.006) * k, m('flat', c, { gloss: 0.25 }), 8, 5)); }

function bar(K, R, place) {
  // דלפק עם 12 מיכלי צבע, כיסאות גבוהים, וגביע ענק בפינה
  K.put([0.6, -4.6, PI], 6.4, 0.95, 1.15, (g) => { g.box(0, 0, 0.04, 6.3, 0.9, 0.8, ROSE, { front: m('slats', '#f58fb0') }); g.box(0, 0.9, 0.05, 6.4, 0.05, 0.94, C.white, { bev: 0.012, bottom: true }); for (let i = 0; i < 12; i++) { const c = BASE.concat(ADD)[i % 11][1], x = -2.75 + i * 0.5; g.box(x, 0.95, 0.06, 0.42, 0.03, 0.62, STAIN); for (const [a, b] of [[-0.09, -0.14], [0.09, 0.02], [-0.06, 0.18]]) g.ball(x + a, 0.99, 0.06 + b, 0.12, 0.055, 0.12, m('flat', c, { gloss: 0.25 }), 8, 4); } });
  K.glass(0.6, 0.98, -4.12, 6.2, 0.38, PI);
  for (const x of [-1.8, -0.6, 0.6, 1.8]) K.put([x + 0.6, -2.9, 0], 0.42, 0.42, 0.75, (g) => { g.cyl(0, 0, 0, 0.2, 0.18, 0.03, STAIN, 14); g.cyl(0, 0.03, 0, 0.035, 0.035, 0.66, STAIN, 8); g.cyl(0, 0.69, 0, 0.19, 0.19, 0.08, x < 0 ? MINT : PINK, 16); }, { a: 0.4 });
  K.put([-4.9, -5.4, 0], 1.3, 1.3, 3.2, (g) => { g.cyl(0, 0, 0, 0.55, 0.55, 0.1, ROSE, 20); g.cyl(0, 0.1, 0, 0.12, 0.62, 1.75, CONE, 18); g.ball(-0.24, 2.05, 0, 0.52, 0.45, 0.5, m('flat', '#f0708f', { gloss: 0.25 }), 14, 9); g.ball(0.3, 2.1, -0.05, 0.5, 0.45, 0.48, m('flat', '#a9c96b', { gloss: 0.25 }), 14, 9); g.ball(0.03, 2.58, 0, 0.47, 0.42, 0.47, CRM, 14, 9); g.ball(0.05, 3.02, 0, 0.12, 0.12, 0.12, m('flat', '#d8352a', { gloss: 0.8 }), 10, 7); });
  // קיר הטעמים: גביעים על רקע ורוד, והטעם של יוסף בראש
  K.tv([1.9, -6.86, PI], { w: 4.6, h: 1.5, y: 1.55, id: 'iceMenu', fps: 0.3, draw: (g, w, h, t, Q) => { fill(g, w, h, '#8f1e30'); const M = Q && Q.mem.mix; txt(g, M ? 'הטעם החדש!' : 'הטעם הבא: שלך?', w * 0.5, h * 0.16, h * 0.15, '#ffc9d6'); txt(g, M ? NAME[M.n] : '???', w * 0.42, h * 0.46, h * 0.29, '#fff', 'center', 900, w * 0.7); txt(g, M ? `${BASE[M.b][0]} עם ${ADD[M.a][0]}` : 'הדוד הגדול מחכה באולם', w * 0.42, h * 0.78, h * 0.13, '#fbeccf', 'center', 700, w * 0.7); for (let i = 0; i < 3; i++) { g.fillStyle = colorOf(Q, i % 2); g.beginPath(); g.arc(w * 0.88, h * (0.52 - i * 0.13), h * (0.14 - i * 0.02), 0, 7); g.fill(); } g.fillStyle = '#d59a4e'; g.beginPath(); g.moveTo(w * 0.84, h * 0.6); g.lineTo(w * 0.92, h * 0.6); g.lineTo(w * 0.88, h * 0.94); g.fill(); } });
  K.table([-3.7, -1.9, 0], { round: true, w: 0.8, chairs: 2, color: '#fbeccf', chairKind: 'visitor', chairColor: '#f58fb0' });
  // סוכך מפוספס מעל הדלפק, כדורי גלידה תלויים, קיר תוספות בצנצנות, וספסל ורוד לאורך הקיר
  K.put([0.6, -4.75, 0], 0, 0, 0, (g) => { g.oy += 0.42; const n = 16, w = 6.6 / n; for (let i = 0; i < n; i++) { const x0 = -3.3 + i * w, x1 = x0 + w, mt = i % 2 ? C.white : ROSE; g.quad([x0, 2.62, 1.15], [x1, 2.62, 1.15], [x1, 3.2, -0.1], [x0, 3.2, -0.1], [0, 0.9, 0.42], mt, [[0, 0], [w, 0], [w, 1.4], [0, 1.4]]); g.quad([x0, 3.2, -0.1], [x1, 3.2, -0.1], [x1, 2.62, 1.15], [x0, 2.62, 1.15], [0, -0.9, -0.42], mt, [[0, 0], [w, 0], [w, 1.4], [0, 1.4]], 0.85); g.quad([x0, 2.4, 1.15], [x1, 2.4, 1.15], [x1, 2.62, 1.15], [x0, 2.62, 1.15], [0, 0, 1], mt, [[0, 0], [w, 0], [w, 0.2], [0, 0.2]]); g.cyl((x0 + x1) / 2, 2.32, 1.14, w * 0.1, w * 0.47, 0.09, mt, 12); } g.oy -= 0.42; for (const x of [-3.25, 3.25]) g.rod([x, 0, 0.95], [x, 3.07, 1.05], 0.035, STAIN, 9); });
  for (const [x, z, y, c, r] of [[-3.9, -3.4, 2.9, '#f58fb0', 0.24], [-2.7, -1.3, 3.05, '#8fd8c0', 0.2], [-1.0, -1.5, 2.85, '#ffe08a', 0.22], [2.6, -1.3, 2.95, '#c9a0e0', 0.22], [4.4, -2.0, 2.8, '#f58fb0', 0.25], [5.0, -3.6, 3.0, '#8fd8c0', 0.19]]) K.put([x, z, 0], 0, 0, 0, (g) => { g.ball(0, y, 0, r, r, r, m('flat', c, { gloss: 0.4, glow: 0.12 }), 18, 12); g.rod([0, y + r, 0], [0, 3.8, 0], 0.006, C.dark, 3); });
  K.put(K.wall('w', 3.1, 0.14), 2.9, 0.28, 2.3, (g) => { for (let j = 0; j < 3; j++) { const y = 1.25 + j * 0.42; g.box(0, y, 0, 2.8, 0.035, 0.24, C.white, { bottom: true, bev: 0.01 }); for (let i = 0; i < 9; i++) { const c = BASE.concat(ADD)[(i * 2 + j * 3) % 11][1]; g.cyl(-1.24 + i * 0.31, y + 0.035, 0, 0.1, 0.1, 0.22, m('flat', c, { gloss: 0.7 }), 14); g.cyl(-1.24 + i * 0.31, y + 0.255, 0, 0.085, 0.07, 0.05, C.white, 14); } } }, { noCol: true });
  K.put(K.wall('w', 3.1, 0.35), 2.9, 0.6, 1.0, (g) => { g.box(0, 0, 0, 2.8, 0.44, 0.55, ROSE, { bev: 0.05 }); g.box(0, 0.44, 0.2, 2.8, 0.5, 0.14, PINK, { bev: 0.05 }); for (let i = 0; i < 4; i++) g.box(-1.05 + i * 0.7, 0.44, -0.05, 0.64, 0.09, 0.42, C.white, { bev: 0.04 }); });
  K.sign({ x: 5.86, z: -3.4, y: 1.3, w: 2.9, h: 1.9, yaw: -PI / 2, key: 'ice-logo', px: 480, draw: (g, w, h) => { fill(g, w, h, '#fbeccf'); if (!place.logo(g, w * 0.08, h * 0.08, w * 0.84, h * 0.84)) txt(g, 'גלידת הכפר', w / 2, h / 2, h * 0.2, '#8f1e30'); } });
}

function plant(K) {
  const G = K.G;
  // ===== הדוד הגדול: פתוח מלמעלה, עם מערבל; ושלושה דודים סגורים =====
  K.put([VX, VZ, 0], 3.2, 3.2, 1.2, (g) => { g.cyl(0, 0.25, 0, 1.2, 1.4, 0.85, STAIN, 28, { noTop: true }); g.cyl(0, 0.3, 0, 1.25, 1.3, 0.62, CRM, 28); for (let i = 0; i < 5; i++) { const a = i * 1.2566; g.cyl(Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1, 0.07, 0.07, 0.3, C.dark, 8); } g.cyl(0, 1.06, 0, 1.44, 1.44, 0.06, ROSE, 28, { noTop: true }); });
  for (let i = 0; i < 6; i++) K.prop('soup' + i, [VX, VZ, 0], (g) => g.cyl(0, 0, 0, 1.33, 1.33, 0.01, m('flat', BASE[i][1], { gloss: 0.5 }), 28), { y: 0.93 });
  for (let i = 0; i < 5; i++) K.prop('swirl' + i, [VX, VZ, 0], (g) => { for (let q = 0; q < 26; q++) { const a = q * 0.42, r = 0.16 + q * 0.042; g.box(Math.cos(a) * r, 0, Math.sin(a) * r, 0.17 + q * 0.004, 0.05, 0.12, m('flat', ADD[i][1], { gloss: 0.3 }), { bev: 0.01 }); } }, { y: 0.945 });
  K.prop('paddle', [VX, VZ, 0], (g) => { g.cyl(0, 0, 0, 0.06, 0.06, 2.4, STAIN, 10); for (const s of [-1, 1]) { g.box(s * 0.5, 0.02, 0, 0.9, 0.34, 0.05, STAIN, { bottom: true }); } }, { y: 0.78 });
  G.at(0, 0, 0, 0); G.box(VX, 3.1, VZ, 0.7, 0.55, 0.7, MINT, { bev: 0.08, bottom: true }); G.box(VX, 3.65, VZ, 4.6, 0.16, 0.2, MINT, { bottom: true }); for (const s of [-1, 1]) G.box(VX + s * 2.25, 0, VZ, 0.16, 3.65, 0.16, MINT);
  K.put([VX + 2.4, VZ + 1.9, PI + 0.5], 0.8, 0.5, 1.2, (g) => { g.box(0, 0, 0, 0.7, 0.95, 0.4, ROSE, { bev: 0.04 }); g.quad([0.36, 1.2, 0.2], [-0.36, 1.2, 0.2], [-0.36, 0.95, -0.22], [0.36, 0.95, -0.22], [0, 0.86, -0.5], CRM, [[0, 0], [0.7, 0], [0.7, 0.4], [0, 0.4]]); BASE.forEach(([, c], i) => g.cyl(-0.24 + (i % 3) * 0.24, 1.02 + Math.floor(i / 3) * 0.11, -0.08 + Math.floor(i / 3) * 0.17, 0.06, 0.06, 0.04, m('flat', c, { gloss: 0.6, glow: 0.25 }), 10)); });
  for (const [x, z, c] of [[-11.8, -10.4, '#f0708f'], [-11.8, -13.6, '#a9c96b'], [-11.8, -16.8, '#6b5bb0']]) { K.put([x, z, 0], 2.3, 2.3, 4, (g) => { for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; g.cyl(Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8, 0.07, 0.07, 0.6, C.dark, 8); } g.cyl(0, 0.35, 0, 0.35, 1.1, 0.4, STAIN, 24); g.cyl(0, 0.75, 0, 1.1, 1.1, 2.5, STAIN, 24, { noTop: true }); g.ball(0, 3.25, 0, 1.1, 0.42, 1.1, STAIN, 24, 7); g.cyl(0, 1.5, 0, 1.115, 1.115, 0.5, m('flat', c, { gloss: 0.4 }), 24, { noTop: true }); g.cyl(1.02, 2.3, 0.35, 0.16, 0.16, 0.05, C.white, 12); }); G.at(0, 0, 0, 0); G.rod([x, 3.6, z], [x, 4.7, z], 0.09, STAIN, 10); G.rod([x, 4.7, z], [VX, 4.7, z], 0.09, STAIN, 10); }
  G.rod([VX, 4.7, -10.4], [VX, 4.7, -16.8], 0.12, STAIN, 10); G.rod([VX + 0.55, 4.7, VZ], [VX + 0.55, 1.5, VZ], 0.07, STAIN, 8);
  // ===== מנהרת ההקפאה והמסוע =====
  K.put([TUN.x, TUN.z, 0], 15, 1.2, 1.3, (g) => belt(g, 15, 0.8, 0.95, MINT, m('flat', '#e8eef0')));
  K.put([TUN.x - 1.5, TUN.z, 0], 5.2, 1.7, 2.4, (g) => { g.box(0, 1.45, 0, 5.2, 0.85, 1.7, C.white, { bev: 0.12, bottom: true }); for (const s of [-1, 1]) g.box(0, 0.35, s * 0.74, 5.2, 1.1, 0.2, C.white, { bev: 0.03 }); g.box(0, 1.6, 0.87, 4.4, 0.4, 0.02, m('flat', '#35a7e0', { gloss: 0.5 })); for (const e of [-1, 1]) for (let i = 0; i < 7; i++) g.box(e * 2.61, 1.0, -0.42 + i * 0.14, 0.02, 0.46, 0.12, m('flat', '#cfeaf7', { gloss: 0.6 }), { bottom: true }); for (let i = 0; i < 9; i++) g.cyl(-2.1 + i * 0.52, 1.18, 0.85, 0.002, 0.035, 0.27, ICE, 6); });
  K.sign({ x: TUN.x - 1.5, z: TUN.z + 0.885, y: 1.64, w: 3.4, h: 0.32, yaw: PI, text: 'מנהרת הקור · מינוס 30', bg: '#35a7e0' });
  for (let i = 0; i < 8; i++) K.prop('cone' + i, [TUN.x, TUN.z, 0], (g) => { g.cyl(0, 0, 0, 0.11, 0.09, 0.07, MINT, 12); cone(g, 0, 0.03, 0, 1.9, [BASE[i % 6][1], BASE[(i + 2) % 6][1]]); }, { y: 0.95 });
  // שקי סוכר, דליים, ואופנוע קרח לא… ארגזי גביעים
  K.put([5.6, -10.0, 0], 2.6, 1.6, 1.8, (g) => { for (let j = 0; j < 3; j++) for (let i = 0; i < 3 - (j > 1 ? 1 : 0); i++) { g.box(-0.85 + i * 0.85 + (j % 2) * 0.05, j * 0.58, 0, 0.8, 0.56, 1.3, m('paper', '#e0bd8c'), { bev: 0.015 }); g.box(-0.85 + i * 0.85 + (j % 2) * 0.05, j * 0.58 + 0.16, -0.655, 0.45, 0.22, 0.01, PINK); } });
  ADD.forEach(([, c], i) => K.put([1.6 + i * 0.75, -22.9, PI], 0.62, 0.6, 1.5, (g) => { g.cyl(0, 0.5, 0, 0.05, 0.26, 0.3, STAIN, 14, { noTop: true }); g.cyl(0, 0.8, 0, 0.26, 0.26, 0.7, m('flat', c, { gloss: 0.3 }), 14, { top: STAIN }); g.box(0, 0, 0, 0.4, 0.5, 0.4, C.dark); }));
  K.sign({ x: 3.1, z: -23.86, y: 2.4, w: 3.6, h: 0.45, yaw: PI, text: 'תוספות. הכפית נעלמה שוב', bg: '#8f1e30', fg: '#fbeccf' });
  // קולב מעילים ליד דלת המקפיא
  K.put([7.72, -11.0, -PI / 2], 2.0, 0.4, 2, (g) => { g.box(0, 1.75, 0.1, 2.0, 0.1, 0.06, C.walnut, { bottom: true }); for (let i = 0; i < 4; i++) { const c = m('fabric', i % 2 ? '#e8603a' : '#2f6fb3'); g.box(-0.72 + i * 0.48, 0.75, -0.02, 0.38, 0.9, 0.22, c, { bev: 0.08, bottom: true }); g.ball(-0.72 + i * 0.48, 1.62, -0.02, 0.17, 0.1, 0.15, SNOW, 8, 5); } });
  // אפוד הפוך שיוסף לובש: רוכב עליו (step)
  K.prop('vest', [7.4, -11.0, 0], (g) => { const c = m('fabric', '#e8603a'), d = m('fabric', '#c44a28'); for (let i = 0; i < 4; i++) g.ball(0, 1.03 + i * 0.115, 0.01, 0.235 + i * 0.008, 0.085, 0.175 + i * 0.004, i % 2 ? d : c, 14, 6); g.ball(0, 1.45, 0.01, 0.17, 0.055, 0.13, SNOW, 12, 5); g.box(0, 0.98, -0.176, 0.02, 0.44, 0.02, STAIN, { bottom: true }); });
  K.sign({ x: 7.86, z: -14.2, y: 2.62, w: 2.8, h: 0.5, yaw: -PI / 2, text: 'מקפיא · רק עם אפוד פוך', bg: '#1f6f9f', fg: '#eaf8ff' });
}

function freezer(K) {
  const G = K.G;
  // מדפי קופסאות מכוסות כפור, נטיפים, ערימות שלג
  for (const z of [-10.2, -23.2]) K.put([13.2, z, z > -15 ? 0 : PI], 8.6, 1.0, 3.0, (g) => { for (let i = 0; i < 5; i++) for (const s of [-0.42, 0.42]) g.box(-4.2 + i * 2.1, 0, s, 0.09, 3.0, 0.09, ICE); for (let j = 0; j < 3; j++) { const y = 0.25 + j * 0.95; g.box(0, y, 0, 8.6, 0.07, 1.0, ICE, { bottom: true }); for (let i = 0; i < 10; i++) { const c = BASE[(i + j * 2) % 6][1]; if ((i * 5 + j) % 7 === 0) continue; g.cyl(-3.85 + i * 0.855, y + 0.07, -0.05, 0.3, 0.32, 0.52, m('flat', c, { gloss: 0.2 }), 12, { top: SNOW }); } g.box(0, y + 0.07, -0.44, 8.5, 0.05, 0.08, SNOW, { bev: 0.02 }); } });
  G.at(0, 0, 0, 0); for (let i = 0; i < 34; i++) { const x = 8.5 + ((i * 37) % 95) / 10, z = -23.4 + ((i * 53) % 136) / 10, h = 0.25 + ((i * 29) % 10) / 16; G.cyl(x, 3.8 - h, z, 0.003, 0.05, h, ICE, 6); }
  for (const [x, z, r] of [[17.2, -11.8, 1.1], [17.0, -21.6, 1.3], [8.9, -21.2, 0.8], [16.9, -16.6, 0.7]]) K.put([x, z, 0], r * 1.5, r * 1.5, r * 0.5, (g) => { g.ball(0, 0, 0, r, r * 0.55, r * 0.9, SNOW, 14, 8); g.ball(r * 0.5, 0, r * 0.3, r * 0.6, r * 0.35, r * 0.6, SNOW, 12, 6); });
  // איש השלג נבנה בשלבים
  K.prop('sn1', [SNX, SNZ, 0], (g) => g.ball(0, 0.42, 0, 0.55, 0.5, 0.55, SNOW, 16, 10)); K.prop('sn2', [SNX, SNZ, 0], (g) => { g.ball(0, 1.12, 0, 0.4, 0.37, 0.4, SNOW, 16, 10); for (const y of [1.0, 1.18]) g.ball(0, y, 0.39, 0.035, 0.035, 0.025, C.black, 8, 5); for (const s of [-1, 1]) { g.rod([s * 0.36, 1.2, 0], [s * 0.82, 1.5, 0.1], 0.022, C.walnut, 5); g.rod([s * 0.7, 1.42, 0.08], [s * 0.74, 1.62, 0.02], 0.014, C.walnut, 4); } });
  K.prop('sn3', [SNX, SNZ, 0], (g) => { g.ball(0, 1.66, 0, 0.28, 0.27, 0.28, SNOW, 16, 10); for (const s of [-1, 1]) g.ball(s * 0.1, 1.72, 0.25, 0.03, 0.035, 0.02, C.black, 8, 5); g.rod([0, 1.65, 0.26], [0, 1.63, 0.5], 0.035, m('flat', '#ee7c22'), 7); g.cyl(0, 1.86, 0, 0.12, 0.26, 0.34, CONE, 14); g.cyl(0, 1.38, 0, 0.27, 0.25, 0.1, ROSE, 14); g.box(0.16, 1.05, 0.33, 0.1, 0.36, 0.05, ROSE, { bottom: true }); });
  K.prop('breath', [SNX, SNZ, 0], puff('#eaf6ff'), { y: 1.6 }); K.sign({ x: 17.86, z: -14.0, y: 1.7, w: 2.6, h: 0.95, yaw: -PI / 2, text: 'שיא הקור: 4 דקות\n(זאבי. לא מרגיש אף אוזן)', bg: '#1f6f9f', fg: '#eaf8ff' });
}

export default (place) => ({
  id: place.id, style: 'tiled',
  storeys: [{ id: 'g', y: 0, h: 3.8, rooms: [
    { id: 'bar', name: 'דלפק הטעימות', r: [-6, -7, 6, 0], h: 3.8, floor: m('checker', '#f7c6d5'), wall: m('plaster', '#fde3ea'), dado: m('slats', '#f58fb0'), dadoH: 1.1, rail: C.white, base: null, ceil: m('flat', '#fff6f0'), lamps: [-3.6, 0, 3.6].map((x) => ({ x, z: -2.9, w: 0.6, d: 0.6, y: 2.75, round: true, color: '#fff0e0', power: 2.4, range: 7 })), windows: [{ side: 's', a: 0.7, b: 4.0, y0: 0.6, y1: 2.8 }, { side: 's', a: 8.0, b: 11.3, y0: 0.6, y1: 2.8 }] },
    { id: 'plant', name: 'אולם הייצור', r: [-14, -24, 8, -7], h: 5.6, floor: m('epoxy', '#d8ebe4'), wall: m('tile', '#e8f5ef'), dado: m('tile', '#7cc7ae'), dadoH: 1.5, base: null, ceil: m('panel', '#e4ecea'), lamps: 'strip', lampStep: 4, windows: [{ side: 'w', n: 3, y0: 3.2, y1: 4.8 }] },
    { id: 'freezer', name: 'המקפיא', r: [8, -24, 18, -9.4], h: 3.8, light: 0.9, floor: m('flat', '#e6f3fb', { gloss: 0.6 }), wall: m('panel', '#a8d6ee'), dado: m('flat', '#e9f6fd'), dadoH: 0.7, base: null, ceil: m('panel', '#bfe2f4'), lamps: [[11, -13.4], [15.4, -13.4], [11, -20], [15.4, -20]].map(([x, z]) => ({ x, z, w: 1.5, d: 0.3, color: '#cfeeff', power: 1.7, range: 7 })) },
  ], doors: [{ at: [0, 0], w: 2.8, h: 2.7, kind: 'slide' }, { at: [-2.6, -7], w: 2.4, h: 2.7, kind: 'open' }, { at: [8, -14.2], w: 1.8, h: 2.4, kind: 'swing', color: '#cfd8de' }] }],
  furnish: { bar: (K, R) => bar(K, R, place), plant, freezer },
  people: [
    { id: 'scoop', role: 'cook', v: 2, room: 'bar', at: [0.4, -5.6, PI], name: 'מנדי מהדלפק', lines: ['כדור אחד זה טעימה. שלושה זה ארוחה. ארבעה זה סוד.', 'הטעם הכי נמכר? וניל. הטעם הכי מדובר? פלפל.'] },
    { id: 'boss', role: 'worker', v: 6, room: 'plant', at: [VX + 1.4, VZ + 2.4, 0], name: 'גלידמן, המנהל', title: 'ממציא טעמים', lines: ['פעם המצאנו טעם "מים". נמס מהר מדי.', 'גלידה טובה צריכה שלושה דברים: חלב, קור, ואומץ.', 'הדוד הזה מערבל מהבוקר. גם אני קצת.'] },
    { id: 'line', role: 'worker', v: 3, room: 'plant', at: [TUN.x + 4.6, TUN.z + 1.3, 0], name: 'קופל מהמסוע', lines: ['אם גביע נופל — אוכלים אותו. זה הנוהל. אני כתבתי אותו.'] },
    { id: 'cold', role: 'firegear', v: 2, room: 'freezer', at: [15.0, -14.6, -PI / 2], name: 'זאבי מהמקפיא', lines: ['ב-ב-ברוך הבא. נ-נעים פה, נכון?', 'בקיץ כולם רוצים את העבודה שלי. בחורף אף אחד לא נפרד.'] },
    { id: 'kid', role: 'boy', v: 6, room: 'bar', at: [2.4, -1.5, -0.3], name: 'חיימי', lines: ['אבא אמר כדור אחד. הוא לא אמר באיזה גודל.'] }, { id: 'dad', role: 'visitor', v: 5, room: 'bar', at: [3.4, -1.9, -0.6], extra: true },
  ],
  actions: [
    { id: 'taste', room: 'bar', at: [0.6, -2.4], r: 1.6, text: 'לקנות גלידה', sub: (R) => (R.mem.mix ? 'יש גם את הטעם שלך!' : ''), run: (R) => R.menu('דלפק הטעימות', (R.mem.mix ? [[NAME[R.mem.mix.n], 0, [colorOf(R, 0), colorOf(R, 1)], 'הטעם שלך, על חשבון הבית']] : []).concat(BASE.slice(0, 5).map(([n, c], i) => [`גביע ${n}`, 14 + (i % 3) * 2, [c, BASE[(i + 1) % 6][1]], 'שני כדורים, גביע פריך'])).map(([n, p, cs, note]) => ({ label: p ? `${n} · ₪${p}` : n, item: { name: n, price: p, note, art: { kind: 'cone', c: cs[0], c2: cs[1] } }, run: () => { if (p && !R.pay(p, 'ice')) return; R.sfx('pop'); R.mem.ate = (R.mem.ate || 0) + 1; R.say('scoop', p ? 'קח מפית. קח שתיים. קח את כל הקופסה.' : 'הממציא בעצמו! על חשבון הבית.'); } }))) },
    { id: 'bigcone', room: 'bar', at: [-4.2, -4.3], r: 1.3, text: 'ללקק את הגביע הענק', run: (R) => { R.sfx('pop', { volume: 0.4 }); R.mem.lick = (R.mem.lick || 0) + 1; R.say('kid', R.mem.lick % 2 ? 'הוא מפלסטיק! גם אני ניסיתי!' : 'עדיין מפלסטיק. בדקתי בבוקר.'); } },
    { id: 'mix', room: 'plant', at: [VX + 1.75, VZ + 3.0], r: 1.8, first: true, when: (R) => R.ic && !R.ic.job, text: 'להמציא טעם', sub: 'בסיס, תוספת ושם', run: (R) => R.ic.pick() },
    { id: 'conefix', room: 'plant', at: [TUN.x + 5.6, TUN.z + 1.5], r: 1.5, text: 'לחטוף גביע מהמסוע', run: (R) => { R.sfx('pop'); R.mem.ate = (R.mem.ate || 0) + 1; R.ic.grab = 1; R.say('line', R.mem.ate % 4 ? 'ראיתי. לא אמרתי כלום.' : 'זה כבר לא טעימה, זה מחסור.'); } },
    { id: 'coat', room: 'plant', at: [6.7, -11.0], r: 1.4, text: (R) => (R.ic.coat ? 'להחזיר את האפוד' : 'ללבוש אפוד פוך'), run: (R) => { R.ic.coat = !R.ic.coat; R.ic.hide('vest', !R.ic.coat); R.sfx('whoosh', { volume: 0.3 }); return R.ic.coat ? 'אפוד פוך עם צווארון פרווה. עכשיו אפשר למקפיא' : 'האפוד חזר לקולב'; } },
    { id: 'snow', room: 'freezer', at: [SNX, SNZ + 1.5], r: 1.7, first: true, when: (R) => R.ic && !R.ic.busy, text: (R) => ['לגלגל כדור שלג גדול', 'כדור שני, למעלה', 'ראש, גזר וכובע־גביע', 'ללחוץ לאיש השלג יד'][R.mem.snow || 0], run: (R) => R.ic.snow() },
    { id: 'icicle', room: 'freezer', at: [10.4, -20.6], r: 1.6, text: 'לנגן על הנטיפים', run: (R) => { for (let i = 0; i < 4; i++) R.after(i * 0.22, () => R.sfx('ding', { volume: 0.45, rate: [1.2, 1.5, 1.8, 2.4][i] })); R.after(1.1, () => R.say('cold', 'ז-זה השיר היחיד שאני מכיר. חורף, חלק א׳.')); } },
  ],
  start(R) {
    const hide = hider(R), P = R.props, S = (R.ic = { job: null, coat: false, busy: false, v: 1, cold: 0, grab: 0, hide });
    const show = (M) => { for (let i = 0; i < 6; i++) hide('soup' + i, !M || M.b !== i); for (let i = 0; i < 5; i++) hide('swirl' + i, !M || M.a !== i); }; show(R.mem.mix);
    const sn = () => { const n = R.mem.snow || 0; for (let i = 1; i < 4; i++) hide('sn' + i, i > n); }; sn(); hide('breath', true); hide('vest', true);
    const tub = (c, d, k = -1) => ({ kind: 'flavortub', c, d, k }); // הדוד עם התוספת, מצולם בסטודיו
    S.pick = () => R.menu('מה הבסיס?', BASE.map(([n, c], b) => ({ label: n, item: { name: n, verb: 'לשפוך', art: tub(c) }, run: () => R.after(0.05, () => R.menu('ומה מוסיפים?', ADD.map(([q, d], a) => ({ label: q, item: { name: q, verb: 'להוסיף', art: tub(c, d, a) }, run: () => R.after(0.05, () => R.menu('ואיך קוראים לזה?', NAME.map((t, n2) => ({ label: t, item: { name: t, verb: 'לקרוא', art: tub(c, d, a) }, run: () => S.make({ b, a, n: n2 }) })))) })))) })));
    S.make = (M) => { S.job = { t: 0, M, st: 0 }; show(null); hide('soup' + M.b, false); R.sfx('whoosh', { volume: 0.5 }); R.shot({ x: VX + 2.7, y: 3.3, z: VZ + 3.4, fov: 50 }, { x: VX, y: 0.9, z: VZ }, 5.4, () => { S.job = null; R.mem.mix = M; R.mem.mixes = (R.mem.mixes || 0) + 1; show(M); R.redraw('iceMenu'); R.sfx('cheer', { volume: 0.4 }); R.emit('ice:flavor', { name: NAME[M.n] }); R.say('boss', M.a === 4 ? `"${NAME[M.n]}"? ${BASE[M.b][0]} עם פלפל? …אני בוכה. מהתרגשות. או מהפלפל.` : `"${NAME[M.n]}"! ${BASE[M.b][0]} עם ${ADD[M.a][0]}. זה הולך ישר לדלפק.`, 6); }); };
    S.snow = () => { const n = R.mem.snow || 0; if (n >= 3) { S.shake = 1.5; R.sfx('ding', { volume: 0.4 }); return 'היד שלו קרה. גם שלך'; } S.busy = true; R.sfx('step', { volume: 0.5 }); const id = 'sn' + (n + 1); hide(id, false); S.grow = { id, t: 0 }; R.shot({ x: SNX + 2.2, y: 1.9, z: SNZ + 3.2, fov: 48 }, { x: SNX, y: 1.0, z: SNZ }, 2.2, () => { S.busy = false; S.grow = null; P[id].scale.setScalar(1); P[id].position.set(SNX, 0, SNZ); R.mem.snow = n + 1; if (n === 2) { R.sfx('cheer', { volume: 0.4 }); R.earn(40, 'snowman'); R.say('cold', 'ס-סוף סוף מישהו לדבר איתו! קח 40 שקל, מהקופה הקפואה.', 5.5); } }); };
  },
  step(R, dt) {
    const S = R.ic, P = R.props, t = R.t(); if (!S || !P.paddle) return;
    const J = S.job; if (J) { J.t += dt; if (J.st === 0 && J.t > 2.2) { J.st = 1; S.hide('swirl' + J.M.a, false); R.sfx('plop', { volume: 0.6 }); } } S.v += ((J ? 7 : 1.1) - S.v) * Math.min(1, dt * 1.6); P.paddle.rotation.y += S.v * dt; for (let i = 0; i < 5; i++) { const o = P['swirl' + i]; if (!o.hidden) { o.rotation.y += S.v * dt * 0.8; const k = J && J.st ? clamp((J.t - 2.2) / 2.4) : 1; o.scale.set(0.3 + 0.7 * k, 1, 0.3 + 0.7 * k); } }
    for (let i = 0; i < 8; i++) { const k = (t * 0.035 + i / 8) % 1, x = lerp(TUN.x - 7.2, TUN.x + 7.2, k), o = P['cone' + i]; o.position.set(x, 0.95, TUN.z); o.rotation.y = t * 0.6 + i; o.scale.y = x < TUN.x - 4 ? 0.8 : 1; }
    if (S.grow) { S.grow.t += dt; const k = ease(clamp(S.grow.t / 1.5)), o = P[S.grow.id]; o.scale.setScalar(0.3 + 0.7 * k); o.position.set(SNX + (1 - k) * 1.6, Math.sin(k * PI) * 0.4, SNZ); }
    if (S.shake > 0) { S.shake -= dt; P.sn3.rotation.y = Math.sin(t * 12) * 0.2 * Math.max(0, S.shake); }
    if (S.coat) { const p = R.pos(); P.vest.position.set(p.x, 0, p.z); P.vest.rotation.y = -p.yaw; }
    // במקפיא: אדים מהפה. בלי מעיל — אחרי 12 שניות זאבי שולח החוצה
    const inF = R.room() === 'freezer'; if (inF) { const k = (t * 0.4) % 1, p = R.pos(); S.hide('breath', false); P.breath.position.set(p.x + Math.sin(p.yaw) * (0.3 + k * 0.35), 1.45 + k * 0.2, p.z - Math.cos(p.yaw) * (0.3 + k * 0.35)); P.breath.scale.setScalar(0.12 + k * 0.4); S.cold += dt; if (!S.coat && !S.busy) { if (S.cold > 2 && !S.told) { S.told = 1; R.say('cold', 'ב-בלי אפוד?! הקולב ממש מחוץ לדלת!'); } if (S.cold > 14 && S.told < 2) { S.told = 2; R.toast('קר מדי בלי אפוד… הם תלויים ליד הדלת, מבחוץ', 'info'); } } } else { S.cold = 0; S.told = 0; if (!P.breath.hidden) S.hide('breath', true); }
  },
});
void drum; void disc;
