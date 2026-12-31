// בית הזיקוק מבפנים (r9-inside): חדר בקרה עם לוח ענק וחלון אל האולם, אולם מגדלים וצינורות, ומפרץ מילוי מכליות.
// הבקרה: מחזיקים את חום המגדל בתחום הירוק (↑↓) עד שהמכל מתמלא. המפרץ: פותחים ברז ועוצרים בדיוק על הקו, שלוש מכליות. המעבדה: מה כבד יותר, ומה צף.
import { m } from './kit_mat.js';
import { sheetStep } from './civic_build.js';
import { PI, C, txt, fill, hider, ease, clamp, lerp, drum, fl, game, gameSay, gameStep, dropGame, day } from './up_parts.js';

const OR = fl('#d66724', { gloss: 0.4 }), NV = fl('#16263f', { gloss: 0.3 }), ST = m('metal', '#c3cbd0', { gloss: 0.7 }), GR = fl('#3f8a5a', { gloss: 0.4 }), BL = fl('#2f6fa8', { gloss: 0.4 }), YL = fl('#e8b93a', { gloss: 0.4 });
const PROD = [['גז', '#8fd8f2'], ['בנזין', '#f0c23c'], ['סולר', '#d6862a'], ['שמן', '#7a4a1c']], TK = { x: 17, z: -17.4 };
const pipe = (g, P, r, mt) => { for (let i = 1; i < P.length; i++) { g.rod(P[i - 1], P[i], r, mt, 10); if (i < P.length - 1) g.ball(...P[i], r * 1.06, r * 1.06, r * 1.06, mt, 10, 7); } };
const valve = (g, x, y, z, r = 0.2, mt = fl('#c8372d')) => { for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 * PI, b = ((i + 1) / 14) * 2 * PI; g.rod([x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z], 0.018, mt, 5); } for (let i = 0; i < 3; i++) { const a = i * 2.094; g.rod([x, y, z], [x + Math.cos(a) * r, y + Math.sin(a) * r, z], 0.012, mt, 4); } g.rod([x, y, z], [x, y, z + 0.14], 0.03, C.steel, 7); };

function control(K, R, place) {
  // הלוח: תרשים חי של המפעל
  K.tv(K.wall('w', 4.5, 0.04), { w: 5.2, h: 2.3, y: 1.0, id: 'plan', fps: 6, px: 640, draw: (g, w, h, t, Q) => {
    const S = Q && Q.pl, T = S ? S.T : 0.5, on = S && S.run; fill(g, w, h, '#081420'); txt(g, 'מגדל הזיקוק', w * 0.5, h * 0.09, h * 0.09, '#f3d6ac'); const x = w * 0.42, W = w * 0.16; g.fillStyle = '#33485e'; g.beginPath(); g.roundRect(x, h * 0.17, W, h * 0.74, 22); g.fill();
    PROD.forEach(([n, c], i) => { const y = h * (0.27 + i * 0.165); g.fillStyle = c; g.globalAlpha = on ? 0.9 : 0.35; g.fillRect(x + 8, y - h * 0.045, W - 16, h * 0.09); g.fillRect(x + W, y - 4, w * 0.14, 8); g.globalAlpha = 1; txt(g, n, w * 0.8, y, h * 0.085, c); if (on) for (let k = 0; k < 3; k++) { const u = (t * 0.7 + k / 3 + i * 0.2) % 1; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + W + u * w * 0.14, y, 5, 0, 7); g.fill(); } });
    const gx = w * 0.12, gy = h * 0.18, gh = h * 0.7; g.fillStyle = '#c8372d'; g.fillRect(gx, gy, 34, gh); g.fillStyle = '#2ecc71'; g.fillRect(gx, gy + gh * (1 - 0.64), 34, gh * 0.24); g.fillStyle = '#4a8fd8'; g.fillRect(gx, gy + gh * 0.6, 34, gh * 0.4); g.fillStyle = '#ffffff'; const ny = gy + gh * (1 - T); g.beginPath(); g.moveTo(gx + 40, ny); g.lineTo(gx + 72, ny - 15); g.lineTo(gx + 72, ny + 15); g.fill(); txt(g, `${Math.round(180 + T * 320)}°`, gx + 118, ny, h * 0.08, '#fff'); if (S && S.vol != null) { g.fillStyle = '#1c2c3c'; g.fillRect(w * 0.27, h * 0.93, w * 0.6, h * 0.04); g.fillStyle = '#f0c23c'; g.fillRect(w * 0.27, h * 0.93, w * 0.6 * S.vol, h * 0.04); }
  } });
  // הקונסולה: משטח עם ידיות, מד ענק וידית חום
  K.put([-3.4, -4.5, -PI / 2], 4.6, 1.0, 1.0, (g) => { g.box(0, 0, 0.1, 4.5, 0.74, 0.7, NV, { bev: 0.02 }); g.quad([2.25, 0.76, -0.4], [-2.25, 0.76, -0.4], [-2.25, 1.02, 0.45], [2.25, 1.02, 0.45], [0, 0.95, -0.3], fl('#2b3a4c', { gloss: 0.3 }), [[0, 0], [4.5, 0], [4.5, 1], [0, 1]]); for (let i = 0; i < 22; i++) { const u = -2.05 + (i % 11) * 0.41, v = i < 11 ? 0.3 : 0.62; if (Math.abs(u) < 0.3) continue; const y = 0.76 + v * 0.26, z = -0.4 + v * 0.85; g.cyl(u, y, z, 0.045, 0.04, 0.035, [C.go, C.stop, YL, ST][(i * 3) % 4], 10); } });
  K.prop('lever', [-3.4, -4.5, -PI / 2], (g) => { g.rod([0, 0, 0], [0, 0.42, 0], 0.02, ST, 7); g.ball(0, 0.46, 0, 0.06, 0.06, 0.06, C.stop, 12, 8); }, { y: 0.88 });
  K.desk([3.6, -1.9, 0], { w: 1.8, color: '#8a9aa8', chair: '#d66724' }); K.shelf(K.wall('e', 2.6, 0.26), { w: 2.2, h: 2.0, kind: 'lockers', color: '#d66724' }); K.sofa([5.6, -7.6, -PI / 2], { w: 1.9, color: '#16263f' });
  K.sign({ x: 2.9, z: -0.13, y: 1.75, w: 3.4, h: 1.0, yaw: 0, key: 'plt-logo', px: 512, draw: (g, w, h) => { fill(g, w, h, '#0b1729'); if (!place.logo || !place.logo(g, w - h * 1.3, h * 0.05, h * 1.2, h * 0.9)) txt(g, 'ז', w - h * 0.6, h / 2, h * 0.7, '#d66724'); txt(g, 'בית הזיקוק', (w - h * 1.3) / 2, h * 0.5, h * 0.36, '#f3d6ac', 'center', 900, w * 0.6); } });
  // רצפה צבועה, קיר צינורות צבעוני עם מדים, עוד עמדת צגים, ושולחן תדריך עם דגם של המפעל
  K.put([0, 0, 0], 0, 0, 0, (g) => { for (const [x0, z0, x1, z1, c] of [[-1.35, -8.8, 1.35, -0.2, '#2f6fa8'], [-1.2, -8.8, 1.2, -0.2, '#c9d5dc'], [-6.8, -7.6, -1.9, -1.6, '#24405e'], [2.2, -8.7, 6.8, -5.9, '#d66724']]) g.flat(x0, z0, x1, z1, c === '#c9d5dc' ? 0.014 : 0.009, fl(c, { gloss: 0.35 }), true);
    for (const [y, c, r] of [[3.42, OR, 0.1], [3.2, BL, 0.08], [3.02, GR, 0.06]]) { pipe(g, [[-6.8, y, -0.3 - (3.42 - y)], [-2.0, y, -0.3 - (3.42 - y)]], r, c); pipe(g, [[2.0, y, -0.3 - (3.42 - y)], [6.72, y, -0.3 - (3.42 - y)], [6.72 - (3.42 - y), y, -8.7]], r, c); } for (const z of [-3.6, -5.6]) g.box(6.72, 2.9, z, 0.2, 0.62, 0.06, NV, { bottom: true }); });
  K.put([4.5, -7.2, 0], 2.0, 1.3, 1.1, (g) => { g.box(0, 0, 0, 1.9, 0.8, 1.2, NV, { bev: 0.03 }); g.box(0, 0.8, 0, 2.0, 0.05, 1.3, OR, { bottom: true, bev: 0.012 }); g.box(0, 0.85, 0, 1.8, 0.03, 1.1, fl('#7f9a6a')); for (const [x, h, c] of [[-0.6, 0.5, OR], [-0.3, 0.62, YL], [0.02, 0.44, BL]]) { g.cyl(x, 0.88, 0.2, 0.09, 0.09, h, ST, 16); g.cyl(x, 0.88 + h, 0.2, 0.09, 0.03, 0.05, ST, 16); for (const k of [0.3, 0.7]) g.cyl(x, 0.88 + h * k, 0.2, 0.096, 0.096, 0.03, c, 16); } for (let i = 0; i < 4; i++) { g.cyl(-0.65 + i * 0.3, 0.88, -0.28, 0.11, 0.11, 0.13, C.white, 16); g.cyl(-0.65 + i * 0.3, 0.94, -0.28, 0.113, 0.113, 0.03, fl(PROD[i][1]), 16, { noTop: true }); } g.ball(0.62, 1.04, 0.18, 0.17, 0.17, 0.17, C.white, 16, 11); for (let i = 0; i < 5; i++) { const q = i * 1.257; g.rod([0.62 + Math.cos(q) * 0.15, 0.88, 0.18 + Math.sin(q) * 0.15], [0.62 + Math.cos(q) * 0.15, 1.04, 0.18 + Math.sin(q) * 0.15], 0.01, ST, 5); } pipe(g, [[-0.6, 1.3, 0.2], [-0.6, 1.3, 0.0], [0.62, 1.3, 0.0], [0.62, 1.2, 0.18]], 0.014, OR); g.box(0.55, 0.88, -0.3, 0.42, 0.16, 0.2, C.white); g.box(0.42, 0.88, -0.3, 0.12, 0.13, 0.2, OR); });
  for (const [z, k] of [[-6.8, 0], [-7.7, 1]]) K.tv(K.wall('w', -z, 0.04), { w: 0.78, h: 0.66, y: 1.3 + 0, id: 'mini' + k, fps: 1, px: 200, draw: (g, w, h, t) => { fill(g, w, h, '#0a1a28'); g.strokeStyle = k ? '#f0c23c' : '#2ecc71'; g.lineWidth = 5; g.beginPath(); for (let i = 0; i <= 24; i++) { const x = (w * i) / 24, y = h * 0.55 + Math.sin(i * 0.8 + t * 2 + k * 2) * h * 0.18 + Math.sin(i * 2.1) * h * 0.06; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); txt(g, k ? 'לחץ' : 'זרימה', w * 0.72, h * 0.16, h * 0.17, '#ffffff'); } });
  for (const x of [-6.3, 6.35]) K.plant([x, -0.75, 0], { s: 1.25 }); K.cooler([2.2, -0.6, 0]);
  // קסדות על המדף, ולוח בטיחות
  K.put(K.wall('e', 6.3, 0.16), 2.4, 0.3, 1.8, (g) => { g.box(0, 1.5, 0, 2.4, 0.04, 0.3, ST, { bottom: true }); for (let i = 0; i < 5; i++) { const x = -0.95 + i * 0.48, c = [YL, OR, C.white, BL, YL][i]; g.ball(x, 1.56, 0, 0.15, 0.14, 0.17, c, 14, 9); g.cyl(x, 1.54, 0, 0.19, 0.19, 0.015, c, 16); } }, { noCol: true, noShadow: true });
}
function tower(g, x, z, r, h, c) { g.cyl(x, 0, z, r + 0.15, r + 0.12, 0.4, m('concrete', '#8c9195'), 20); g.cyl(x, 0.4, z, r, r, h, ST, 24, { noTop: true }); g.cyl(x, h + 0.4, z, r, r * 0.3, r * 0.6, ST, 24); for (let k = 1; k * 1.7 < h; k++) { g.cyl(x, 0.4 + k * 1.7, z, r + 0.04, r + 0.04, 0.12, c, 24); if (k === 2 || k === 4) { g.cyl(x, 0.4 + k * 1.7 - 0.06, z, r + 0.75, r + 0.75, 0.05, m('perf', '#8f979d'), 22, { bottom: true }); for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * PI, b = ((i + 1) / 16) * 2 * PI, y = 1.4 + k * 1.7; g.rod([x + Math.cos(a) * (r + 0.72), y, z + Math.sin(a) * (r + 0.72)], [x + Math.cos(b) * (r + 0.72), y, z + Math.sin(b) * (r + 0.72)], 0.02, YL, 5); g.rod([x + Math.cos(a) * (r + 0.72), y - 1, z + Math.sin(a) * (r + 0.72)], [x + Math.cos(a) * (r + 0.72), y, z + Math.sin(a) * (r + 0.72)], 0.014, YL, 4); } } } for (let i = 0; i < Math.floor(h / 0.35); i++) g.rod([x - 0.2, 0.6 + i * 0.35, z + r + 0.1], [x + 0.2, 0.6 + i * 0.35, z + r + 0.1], 0.013, YL, 4); for (const s of [-1, 1]) g.rod([x + s * 0.2, 0.4, z + r + 0.1], [x + s * 0.2, h, z + r + 0.1], 0.016, YL, 4); }
function hall(K) {
  const T = [[-7.6, -21.6, 1.15, 7.4, OR], [-3.2, -23.2, 0.9, 7.9, YL], [1.2, -21.4, 1.3, 6.6, BL]]; for (const [x, z, r, h, c] of T) { K.put([x, z, 0], 0, 0, 0, (g) => tower(g, 0, 0, r, h, c)); K.solid(x, z, r * 2 + 0.3, r * 2 + 0.3, 0, 8); }
  K.put([0, 0, 0], 0, 0, 0, (g) => { pipe(g, [[-7.6, 6.2, -21.6], [-7.6, 6.2, -18.4], [-3.2, 6.2, -18.4], [-3.2, 6.2, -23.2]], 0.16, OR); pipe(g, [[-3.2, 4.4, -23.2], [-3.2, 4.4, -19.2], [1.2, 4.4, -19.2], [1.2, 4.4, -21.4]], 0.14, YL); pipe(g, [[1.2, 3.0, -21.4], [5.6, 3.0, -21.4], [5.6, 0.7, -21.4]], 0.16, BL); pipe(g, [[-11.8, 1.0, -12.2], [-6.0, 1.0, -12.2], [-6.0, 2.8, -12.2], [7.0, 2.8, -12.2], [7.0, 1.0, -12.2], [11.8, 1.0, -12.2]], 0.13, GR); pipe(g, [[-11.8, 7.0, -14.6], [11.8, 7.0, -14.6]], 0.2, OR); pipe(g, [[-11.8, 7.5, -15.2], [11.8, 7.5, -15.2]], 0.14, BL); for (const x of [-9, -3, 3, 9]) { g.box(x, 0, -14.9, 0.16, 7.8, 0.16, NV); g.box(x, 6.7, -14.9, 0.14, 0.14, 1.2, NV, { bottom: true }); } valve(g, -6.0, 1.9, -12.36); valve(g, 7.0, 1.8, -12.36, 0.24, YL); valve(g, 2.6, 2.8, -12.36); });
  // ארבעה מכלי תוצרת עם מד שקוף, ומשאבות
  PROD.forEach(([n, c], i) => { const x = -9.6 + i * 2.5, z = -16.6; K.put([x, z, 0], 1.7, 1.7, 2.2, (g) => { g.cyl(0, 0.25, 0, 0.8, 0.8, 1.9, C.white, 22); g.cyl(0, 2.15, 0, 0.8, 0.25, 0.3, C.white, 22); g.cyl(0, 1.5, 0, 0.812, 0.812, 0.34, fl(c, { gloss: 0.3 }), 22, { noTop: true }); for (let k = 0; k < 4; k++) g.box(Math.cos(k * 1.57 + 0.78) * 0.6, 0, Math.sin(k * 1.57 + 0.78) * 0.6, 0.1, 0.3, 0.1, NV); }); K.sign({ x, z: z + 0.83, y: 1.5, w: 0.75, h: 0.32, yaw: PI, text: n, bg: '#ffffff', fg: '#16263f' }); });
  for (const x of [5.4, 8.2]) K.put([x, -17.6, 0], 1.6, 0.9, 1.0, (g) => { g.box(0, 0, 0, 1.6, 0.18, 0.8, C.dark); drum(g, -0.3, 0.55, 0, 0.3, 0.8, 'x', OR, C.dark, 18); drum(g, 0.45, 0.55, 0, 0.36, 0.3, 'x', ST, C.dark, 18); g.rod([0.45, 0.9, 0], [0.45, 1.6, 0], 0.09, ST, 9); });
  // רצפה צבועה: שביל הליכה צהוב, ומשטח צבעוני מתחת לכל מגדל; גשר עליון עם מדרגות, מכל כדורי, מחליף חום, ולפיד בחלון
  K.put([0, 0, 0], 0, 0, 0, (g) => {
    g.flat(-1.6, -13.9, 1.6, -9.2, 0.008, fl('#3f8a6a', { gloss: 0.4 }), true); g.flat(-11.7, -14.6, 11.7, -12.9, 0.009, fl('#3f8a6a', { gloss: 0.4 }), true); for (const z of [-14.68, -12.82]) g.flat(-11.7, z - 0.05, 11.7, z + 0.05, 0.012, YL, true); for (const x of [-1.65, 1.65]) g.flat(x - 0.05, -12.8, x + 0.05, -9.2, 0.012, YL, true);
    for (const [x, z, r, c] of [[-7.6, -21.6, 2.3, '#e08a4a'], [-3.2, -23.2, 1.75, '#e8c25a'], [1.2, -21.4, 2.4, '#5a94c4']]) { g.cyl(x, 0, z, r, r, 0.012, fl(c, { gloss: 0.4 }), 36); g.cyl(x, 0.012, z, r - 0.12, r - 0.12, 0.004, fl('#dfe5e2', { gloss: 0.4 }), 36); }
    // הגשר: רצפת רשת, מעקה ורגליים לאורך הקיר הצפוני
    g.box(0, 4.9, -25.2, 23.4, 0.1, 1.3, m('perf', '#aab3b8'), { bottom: true }); for (const y of [5.5, 6.0]) g.rod([-11.7, y, -24.58], [11.7, y, -24.58], 0.03, YL, 7); for (let i = 0; i <= 12; i++) g.rod([-11.7 + i * 1.95, 4.95, -24.58], [-11.7 + i * 1.95, 6.0, -24.58], 0.025, YL, 6); for (const x of [-11.4, -5.7, 4.4, 11.4]) g.box(x, 0, -24.7, 0.16, 4.9, 0.16, NV);
    // קווי צינורות על הקירות
    for (const [y, c, r] of [[2.2, OR, 0.13], [2.6, YL, 0.1], [2.95, GR, 0.1], [7.6, BL, 0.18]]) pipe(g, [[-11.7, y, -9.6], [-11.7, y, -25.7], [-9.2, y, -25.7]], r, c); for (let i = 0; i < 5; i++) valve(g, -11.45, 1.6, -11.2 - i * 2.9, 0.18, [YL, OR, BL, YL, fl('#c8372d')][i]);
    for (const [y, c, r] of [[3.9, OR, 0.12], [4.25, BL, 0.12]]) pipe(g, [[11.7, y, -9.6], [11.7, y, -25.6]], r, c);
  });
  K.put([7.6, -21.5, 0], 3.2, 3.2, 4, (g) => { g.ball(0, 2.35, 0, 1.55, 1.55, 1.55, C.white, 28, 18); g.cyl(0, 2.12, 0, 1.56, 1.56, 0.46, OR, 28, { noTop: true }); for (let i = 0; i < 6; i++) { const q = i * 1.047; g.rod([Math.cos(q) * 1.4, 0, Math.sin(q) * 1.4], [Math.cos(q) * 1.4, 2.3, Math.sin(q) * 1.4], 0.08, NV, 9); } g.cyl(0, 3.86, 0, 0.32, 0.32, 0.12, ST, 18); pipe(g, [[0, 3.95, 0], [0, 4.6, 0], [-2.2, 4.6, 0]], 0.1, OR); }); K.sign({ x: 7.6, z: -19.92, y: 2.16, w: 1.6, h: 0.38, yaw: PI, text: 'גז · קר מאוד', bg: '#d66724', fg: '#ffffff' });
  K.put([-10.4, -22.0, PI / 2], 2.6, 1.2, 1.6, (g) => { for (const y of [0.55, 1.35]) { drum(g, 0, y, 0, 0.36, 2.2, 'x', y > 1 ? ST : BL, C.dark, 22); for (const x of [-0.7, 0, 0.7]) drum(g, x, y, 0, 0.385, 0.07, 'x', YL, YL, 22); } for (const x of [-0.8, 0.8]) g.box(x, 0, 0, 0.14, 1.0, 0.7, NV); pipe(g, [[-0.95, 0.9, 0], [-0.95, 1.7, 0], [-0.95, 2.4, 0.3]], 0.08, OR); });
  for (const [x, z, c] of [[10.9, -15.4, OR], [10.9, -16.2, BL], [10.2, -15.8, YL], [-10.9, -15.0, OR], [-10.3, -15.5, GR]]) K.put([x, z, 0], 0.62, 0.62, 0.9, (g) => { g.cyl(0, 0, 0, 0.29, 0.29, 0.88, c, 20); for (const y of [0.28, 0.58]) g.cyl(0, y, 0, 0.302, 0.302, 0.035, c, 20); g.cyl(0.13, 0.88, 0.05, 0.04, 0.04, 0.03, ST, 8); });
  K.sign({ x: 0, z: -25.86, y: 6.35, w: 7.4, h: 1.25, yaw: PI, key: 'plt-hall', px: 900, draw: (g, w, h) => { fill(g, w, h, '#0b1729'); PROD.forEach(([, c], i) => { g.fillStyle = c; g.fillRect((w * i) / 4, h * 0.88, w / 4, h * 0.12); }); txt(g, 'נפט נכנס · אור, חום ודרך יוצאים', w / 2, h * 0.44, h * 0.4, '#f3d6ac', 'center', 900, w * 0.92); } });
  // שולחן הדגימות
  K.table([7.6, -24.6, 0], { w: 2.6, d: 0.8, color: '#cfd8da', metal: true }); K.put([7.6, -24.6, 0], 0, 0, 0, (g) => { PROD.forEach(([, c], i) => { g.cyl(-0.9 + i * 0.36, 0.75, 0, 0.07, 0.07, 0.3, fl(c, { gloss: 0.9 }), 12); g.cyl(-0.9 + i * 0.36, 1.05, 0, 0.03, 0.03, 0.08, C.dark, 8); }); g.cyl(0.8, 0.75, 0, 0.15, 0.15, 0.03, C.dark, 16); }); PROD.forEach(([, c], i) => K.prop('ly' + i, [8.4, -24.6, 0], (g) => g.cyl(0, 0, 0, 0.115, 0.115, 0.1, fl(c, { gloss: 0.9 }), 16), { y: 0.78 + (3 - i) * 0.1 }));
  K.prop('steam', [-3.2, -23.2, 0], (g) => { for (let i = 0; i < 9; i++) g.ball(Math.sin(i * 2) * 0.12, i * 0.09, Math.cos(i * 2) * 0.12, 0.16 - i * 0.008, 0.12, 0.16 - i * 0.008, fl('#f1f3f3', { glow: 0.3 }), 8, 5); }, { y: 2.0 });
}
/** המכלית: אורך על ציר z, התא אל הדלת */
function truck(g) {
  const w = fl('#f4f2ea', { gloss: 0.5 }); g.box(0, 0.55, 0.4, 2.1, 0.25, 7.6, C.dark, { bottom: true }); const n = 24, L0 = -1.2, L1 = 4.1, X = (a) => Math.cos(a) * 1.15, Y = (a) => 1.85 + Math.sin(a) * 0.98; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, b = ((i + 1) / n) * 2 * PI; g.quad([X(b), Y(b), L0], [X(a), Y(a), L0], [X(a), Y(a), L1], [X(b), Y(b), L1], [Math.cos((a + b) / 2), Math.sin((a + b) / 2), 0], Math.abs(Math.sin((a + b) / 2)) < 0.25 ? OR : w, [[0, 0], [0.3, 0], [0.3, 5], [0, 5]], 0.75 + 0.25 * Math.sin(a)); for (const [z, s] of [[L0, -1], [L1, 1]]) { const p = [0, 1.85, z], A = [X(a), Y(a), z], B = [X(b), Y(b), z]; g.quad(...(s < 0 ? [p, p, A, B].reverse() : [p, p, A, B]), [0, 0, s], w, [[0, 0], [0, 0], [1, 0], [1, 1]]); g.quad(...(s < 0 ? [p, p, A, B] : [p, p, B, A]), [0, 0, s], w, [[0, 0], [0, 0], [1, 0], [1, 1]]); } }
  g.box(0, 0.65, -2.6, 2.2, 1.0, 1.9, OR, { bev: 0.05 }); g.box(0, 1.65, -2.45, 2.1, 1.05, 1.5, OR, { bev: 0.16 }); g.box(0, 1.75, -3.215, 1.9, 0.75, 0.03, fl('#9fd0e4', { gloss: 1 }), { bottom: true }); for (const s of [-1, 1]) { g.box(s * 1.06, 1.78, -2.5, 0.03, 0.62, 0.95, fl('#9fd0e4', { gloss: 1 }), { bottom: true }); g.box(s * 0.8, 0.85, -3.57, 0.32, 0.18, 0.04, C.lamp); for (const z of [-2.6, 2.2, 3.3]) drum(g, s * 0.98, 0.5, z, 0.5, 0.34, 'x', C.rubber, ST, 20); } g.box(0, 0.5, -3.6, 2.2, 0.28, 0.14, C.dark, { bottom: true }); g.cyl(0, 2.8, 1.2, 0.3, 0.3, 0.1, C.dark, 16); g.box(0, 2.86, 1.45, 0.5, 0.02, 3.2, m('perf', '#8f979d'));
}
function bay(K) {
  K.put([TK.x, TK.z, 0], 2.4, 8.0, 2.8, (g) => truck(g)); K.sign({ x: TK.x - 1.19, z: TK.z + 1.5, y: 1.55, w: 2.6, h: 0.5, yaw: -PI / 2, text: 'זהירות, מלא רעיונות', bg: '#d66724', fg: '#ffffff' });
  // זרוע המילוי והגשר
  K.put([0, 0, 0], 0, 0, 0, (g) => { for (const x of [TK.x - 2.2, TK.x + 2.2]) for (const z of [TK.z - 0.4, TK.z + 3.0]) g.box(x, 0, z, 0.18, 4.6, 0.18, YL); g.box(TK.x, 4.5, TK.z + 1.3, 4.7, 0.2, 3.7, NV, { bottom: true }); pipe(g, [[12.2, 5.2, TK.z + 1.2], [TK.x, 5.2, TK.z + 1.2], [TK.x, 4.4, TK.z + 1.2]], 0.15, OR); for (const s of [-1, 1]) g.box(TK.x + s * 1.75, 0.003, TK.z, 0.14, 0.01, 9.5, YL); });
  K.prop('arm', [TK.x, TK.z + 1.2, 0], (g) => { g.rod([0, 0, 0], [0, 1.7, 0], 0.11, ST, 14); g.cyl(0, -0.12, 0, 0.16, 0.13, 0.16, C.stop, 14, { bottom: true }); }, { y: 2.95 }); K.prop('spill', [TK.x, TK.z + 1.2, 0], (g) => { for (let i = 0; i < 14; i++) { const a = i * 0.45; g.ball(Math.cos(a) * 0.5, 0.05 - (i % 4) * 0.13, Math.sin(a) * 0.6, 0.11, 0.09, 0.11, fl('#d6862a', { gloss: 0.9 }), 8, 5); } }, { y: 2.92 });
  // המד הגדול: צינור שקוף עם קו אדום
  K.put([13.3, -12.6, PI / 2 + 0.5], 1.3, 0.5, 2.9, (g) => { g.box(0, 0, 0.1, 1.3, 2.9, 0.16, NV, { bev: 0.02 }); g.box(0, 0.4, -0.02, 0.5, 2.2, 0.08, fl('#0a121c'), { bottom: true }); for (let i = 0; i <= 10; i++) g.box(0.36, 0.42 + i * 0.215, -0.02, i % 5 ? 0.1 : 0.18, 0.012, 0.02, C.white); }); K.prop('lev', [13.3, -12.6, PI / 2 + 0.5], (g) => g.box(0, 0, -0.045, 0.44, 1, 0.05, fl('#f0a83a', { glow: 0.5 }), { bottom: true }), { y: 0.42 }); K.prop('mark', [13.3, -12.6, PI / 2 + 0.5], (g) => { g.box(0, 0, -0.08, 0.7, 0.035, 0.03, C.stop, { bottom: true }); g.box(0, -0.055, -0.075, 0.6, 0.145, 0.004, fl('#2ecc71', { glow: 0.5 }), { bottom: true }); }, { y: 2.0 });
  K.put([14.5, -11.0, PI / 2], 0.8, 0.5, 1.2, (g) => { g.box(0, 0, 0, 0.7, 1.05, 0.4, OR, { bev: 0.03 }); valve(g, 0, 0.95, -0.24, 0.24); });
  for (const [x, z] of [[13.0, -21.6], [13.8, -21.9], [13.1, -20.8]]) K.put([x, z, 0], 0.62, 0.62, 0.9, (g) => { g.cyl(0, 0, 0, 0.29, 0.29, 0.88, x > 13.5 ? BL : OR, 18); for (const y of [0.28, 0.58]) g.cyl(0, y, 0, 0.3, 0.3, 0.03, x > 13.5 ? BL : OR, 18); });
}

export default (place) => ({
  id: place.id, style: 'garage',
  storeys: [{ id: 'g', y: 0, h: 9, rooms: [
    { id: 'control', name: 'חדר הבקרה', r: [-7, -9, 7, 0], h: 3.8, style: 'tech', floor: m('epoxy', '#aab6bf'), wall: m('plaster', '#d9e6ec'), dado: m('veneer', '#8a5a34'), dadoH: 1.05, walls: { w: fl('#1d3a56') }, light: 1.2, windows: [{ side: 's', a: 8.8, b: 13.2, y0: 0.7, y1: 3.0 }], glass: [{ side: 'n', a: 0.8, b: 5.2, y0: 0.9, y1: 3.0 }, { side: 'n', a: 8.8, b: 13.2, y0: 0.9, y1: 3.0 }] },
    { id: 'hall', name: 'אולם המגדלים', r: [-12, -26, 12, -9], h: 9, floor: m('epoxy', '#b9c4c2'), wall: m('panel', '#d3dcdf'), dado: fl('#2f6f8a', { gloss: 0.25 }), dadoH: 1.5, base: m('hazard', '#ffffff'), light: 1.35, windows: [{ side: 'n', a: 2, b: 7.2, y0: 7.3, y1: 8.6 }, { side: 'n', a: 16.8, b: 22, y0: 7.3, y1: 8.6 }], lampStep: 4.2 },
    { id: 'bay', name: 'מפרץ המכליות', r: [12, -24, 22, -9], h: 6, floor: m('concrete', '#8c9195'), wall: m('brick', '#cdbba6'), base: m('hazard', '#ffffff'), lampStep: 4 },
  ], doors: [{ at: [0, 0], w: 2.6, h: 2.6, kind: 'slide' }, { at: [0, -9], w: 2.0, h: 2.5, kind: 'slide', sign: 'אולם המגדלים', signBg: '#0b1729' }, { at: [12, -13.4], w: 3.2, h: 3.4, kind: 'open', frame: true, sign: 'מפרץ המכליות', signBg: '#d66724' }] }],
  furnish: { control: (K, R) => control(K, R, place), hall, bay },
  people: [
    { id: 'boss', role: 'tech', v: 9, room: 'control', at: [-1.6, -6.2, -1.2], do: 'point', name: 'מנחם, מנהל המשמרת', title: 'מודד חום גם לתה', lines: ['החום עולה? מורידים. יורד? מעלים. כל השאר זה ניירת.', 'בירוק יוצאים בנזין וסולר. באדום יוצא מנחם מהדעת.', 'הכול מתחיל מאותו נפט. החום הוא שמפריד, כמו בבית ספר.'] },
    { id: 'op', role: 'tech', v: 1, room: 'control', at: [3.6, -1.15, 0], do: 'type', extra: true },
    { id: 'w1', role: 'firegear', v: 2, room: 'hall', at: [4.2, -16.0, 0.6], name: 'שאול מהצינורות', lines: ['כל צבע הוא צינור אחר. הכתום חם, הכחול קר, והירוק? נחמד.', 'אם הצינור שורק, הוא שמח. אם הוא שותק, אני רץ.'] },
    { id: 'w2', role: 'worker', v: 6, room: 'hall', roam: [[-9.6, -19.0, 0], [-1.0, -18.4, 0], [10.2, -18.7, PI]], wait: [4, 8], extra: true },
    { id: 'drv', role: 'worker', v: 4, room: 'bay', at: [14.4, -14.6, 0.9], name: 'גרשון נהג המכלית', title: 'שותה קפה, לא סולר', lines: ['עד הקו! הטיפה האחרונה תמיד נוחתת על הנעל שלי.', 'שלוש מכליות ביום, ואני עדיין עוצר לתדלק בדרך.'] },
  ],
  actions: [
    { id: 'heat', room: 'control', at: [-2.1, -4.5], r: 1.7, first: true, text: 'להפעיל את המגדל', sub: '↑ ↓ להחזיק את החום בירוק', run: (R) => heat(R) },
    { id: 'fillup', room: 'bay', at: [15.2, -11.4], r: 1.7, first: true, text: 'למלא מכליות', sub: 'F פותח, F סוגר. בדיוק על הקו', run: (R) => fillup(R) },
    { id: 'layers', room: 'hall', at: [8.2, -23.7], r: 1.6, text: 'לערבב את הדגימות', run: (R) => { R.pl.mix = 0.01; R.sfx('plop'); return 'מערבבים הכול… ומחכים. הכבד יורד, והקל צף. תמיד.'; } },
    { id: 'valve', room: 'hall', at: [2.6, -11.6], r: 1.4, text: 'לסובב ברז', run: (R) => { R.pl.hiss = 2.2; R.sfx('airBrake', { volume: 0.5 }); return ['פשששש! זה רק קיטור. אדים של מים.', 'סיבוב ימינה סוגר, שמאלה פותח. סובבת שמאלה.', 'שאול מסתכל. שאול לא אומר כלום. שאול רושם.'][(R.pl.vn = (R.pl.vn ?? -1) + 1) % 3]; } },
  ],
  start(R) { R.pl = { T: 0.4, run: 0, lvl: 0.15, mark: 0.7 }; const h = hider(R); h('spill', true); h('steam', true); },
  step(R, dt) {
    const S = R.pl, P = R.props, h = hider(R), t = R.t(); if (!P.lev) return; P.lev.scale.y = Math.max(0.01, S.lvl * 2.15); P.mark.position.y = 0.42 + S.mark * 2.15; P.lever.rotation.x = -(S.u || 0) * 0.45; P.arm.position.y = 2.95 + (S.up || 0) * 0.8;
    S.hiss = Math.max(0, (S.hiss || 0) - dt); h('steam', !(S.hiss || S.run)); if (S.hiss || S.run) { P.steam.position.y = 2.0 + ((t * 0.9) % 0.6); P.steam.scale.setScalar(0.7 + ((t * 0.9) % 0.6)); }
    if (S.mix) { S.mix += dt; const k = S.mix; for (let i = 0; i < 4; i++) { const o = P['ly' + i], home = 0.78 + (3 - i) * 0.1, mixy = 0.78 + ((i * 2 + Math.floor(k * 9)) % 4) * 0.1, q = ease(clamp((k - 1.6 - (3 - i) * 0.35) / 0.9)); o.position.y = k < 1.6 ? mixy : lerp(0.78 + ((i * 2 + 1) % 4) * 0.1, home, q); } if (k > 4.2) { S.mix = 0; R.sfx('ding', { volume: 0.4 }); R.toast('הסתדרו לבד: גז למעלה, בנזין, סולר, ושמן כבד בתחתית.', 'info', 4200); } }
    gameStep(R, dt); sheetStep(R, false);
  },
  stop(R) { dropGame(R); },
});
/** המגדל: החום בורח לבד, ומחזירים אותו לתחום הירוק (0.4–0.64) */
function heat(R) {
  const S = R.pl; S.T = 0.5; S.run = 1; S.vol = 0; S.v = 0.05; let push = 0.1, nxt = 1.5, bad = 0; R.sfx('engine', { volume: 0.15 });
  game(R, {
    cam: { x: -2.6, y: 2.15, z: -4.5, fov: 62 }, look: { x: -6.9, y: 2.05, z: -4.5 }, keys: ['↑', '↓'], text: 'לחמם או לקרר', sub: 'להישאר בירוק עד שהמכל מתמלא · E — לצאת',
    step(dt, G) {
      const I = R.ctx.input, u = (I.down('up') ? 1 : 0) - (I.down('down') ? 1 : 0); S.u = u; if (G.t > nxt) { nxt = G.t + 1.3 + Math.random() * 1.2; push = (Math.random() - 0.5) * (0.34 + S.vol * 0.24); if (Math.abs(push) < 0.08) push = 0.12; } S.v += (push + u * 0.42 - S.v) * Math.min(1, dt * 2.6); S.T = clamp(S.T + S.v * dt); const ok = S.T > 0.4 && S.T < 0.64; if (ok) S.vol = Math.min(1, S.vol + dt / 14); else { bad += dt; if (Math.floor(G.t * 2) !== S.bp) { S.bp = Math.floor(G.t * 2); R.sfx('portBeep', { volume: 0.25 }); } } R.alarm(S.T > 0.86);
      if (S.vol >= 1) { G.won = 1; return false; } if (S.T >= 1) { G.over = 1; return false; }
    },
    f() {}, end(G) {
      S.run = 0; S.u = 0; R.alarm(false); if (G.won) { const p = R.mem.heat !== day(R); R.mem.best = Math.min(R.mem.best || 99, Math.round(bad)); if (p) { R.mem.heat = day(R); R.earn(35, 'plant'); } R.sfx('cheer', { volume: 0.4 }); R.say('boss', `המכל מלא! ${Math.round(bad)} שניות מחוץ לירוק.${p ? ' ₪35, וקסדה וירטואלית.' : ''}`, 5); } else if (G.over) { S.hiss = 3; R.sfx('airBrake'); R.say('boss', 'חם מדי! הלפיד בחוץ שמח, אני פחות. עוד פעם?', 4.5); }
    },
  });
}
/** שלוש מכליות: F פותח, F סוגר. הקרוב לקו מנצח */
function fillup(R) {
  const S = R.pl, h = hider(R), Q = { n: 0, ok: 0, st: 0, t: 0, f: 0 }; const arm = () => { S.lvl = 0.04; S.mark = 0.52 + Math.random() * 0.38; Q.rate = 0.24 + Q.n * 0.09 + Math.random() * 0.05; Q.st = 0; h('spill', true); }; arm(); S.up = 0;
  game(R, {
    cam: { x: 15.9, y: 2.0, z: -11.5, fov: 60 }, look: { x: 13.9, y: 1.75, z: -14.0 }, text: 'לפתוח את הברז', sub: 'מכלית 1 מתוך 3 · E — לצאת',
    step(dt) {
      Q.t += dt; if (Q.st === 1) { Q.f = Math.min(1, Q.f + dt * 3); S.lvl += Q.rate * Q.f * dt; if (S.lvl >= 1) { S.lvl = 1; Q.st = 2; Q.t = 0; h('spill', false); R.sfx('splashSmall'); Q.good = 0; gameSay(R, 'אופס! גרשון מחליף נעל', '…'); } }
      else if (Q.st === 3) { Q.f = Math.max(0, Q.f - dt * 6); S.lvl = Math.min(1, S.lvl + Q.rate * Q.f * dt); if (Q.f <= 0) { const d = (S.lvl - S.mark) * 100; Q.good = Math.abs(d) < 3.4 ? 1 : 0; Q.st = 2; Q.t = 0; R.sfx(Q.good ? 'ding' : 'clank', { volume: 0.5 }); gameSay(R, Q.good ? 'בדיוק על הקו!' : d > 0 ? 'קצת יותר מדי' : 'חסר עוד קצת', '…'); } }
      else if (Q.st === 2 && Q.t > 1.6) { Q.ok += Q.good; if (++Q.n >= 3) return false; arm(); gameSay(R, 'לפתוח את הברז', `מכלית ${Q.n + 1} מתוך 3 · ${Q.ok} הצליחו`); }
    },
    f() { if (Q.st === 0) { Q.st = 1; Q.f = 0; R.sfx('splashSmall', { volume: 0.4 }); gameSay(R, 'עכשיו! לסגור על הקו', 'לא טיפה יותר'); } else if (Q.st === 1) { Q.st = 3; R.sfx('clank', { volume: 0.3 }); } },
    end() { h('spill', true); if (!Q.n) return; const k = Q.ok, p = k > (R.mem.fillDay === day(R) ? R.mem.fillN || 0 : 0), was = R.mem.fillDay === day(R) ? R.mem.fillN || 0 : 0; if (p) { R.mem.fillDay = day(R); R.mem.fillN = k; R.earn((k - was) * 10, 'tanker'); } R.say('drv', k === 3 ? `שלוש על הקו! הנעליים שלי יבשות, פעם ראשונה מחורף.${p ? ` ₪${(k - was) * 10}.` : ''}` : `${k} מתוך 3.${p ? ` ₪${(k - was) * 10} בשבילך.` : ''} השאר, נגיד שהתאדה.`, 5); },
  });
}
