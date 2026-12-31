// דפוס אות וצבע מבפנים: סטודיו לבן עם פוסטרים, ומאחורי זכוכית אולם הדפוס — מכונה בארבעה צבעים, מכבש אותיות עופרת וגיליוטינה.
// המטרה: יוסף בוחר כיתוב וצבעים, המכונה מדפיסה באמת (הגיליונות רצים עם השלט שלו), והשלט נתלה בסטודיו ונשמר.
import { m } from './kit_mat.js';
import { PI, C, F, drum, disc, txt, fill, hider, clamp, line } from './make_parts.js';
import { sheet, sheetStep } from './civic_build.js';

const INK = [['#19a7d8', 'כחול'], ['#e0357b', 'ורוד'], ['#f5c518', 'צהוב'], ['#22252b', 'שחור']], PAPER = m('flat', '#fbfaf4', { gloss: 0.2 }), GREY = m('flat', '#d8dde1', { gloss: 0.35 }), SLATE = m('flat', '#3a424c', { gloss: 0.3 }), LEAD = m('metal', '#7c858d', { gloss: 0.45 });
const PX = -7, PZ = -15.6, LP = { x: 5.2, z: -16.4 };
const TEXTS = ['ברוכים הבאים', 'הבית של יוסף', 'כאן מתקנים הכול', 'סליחה, אנחנו באמצע תה', 'חניה שמורה לטורבו'];
const PAL = [['ים', '#0f6fa8', '#ffffff', '#f5c518'], ['שקיעה', '#e4572e', '#fff3d6', '#7a1f3d'], ['יער', '#1f5b3f', '#f3efd8', '#e9b44c'], ['לילה', '#1b2140', '#ffe28a', '#5fc6e8']];
/** השלט של יוסף */
function poster(g, w, h, q) {
  const S = q || { text: 'השלט שלך?', pal: 3 }, [, bg, fg, ac] = PAL[S.pal] || PAL[0]; fill(g, w, h, bg); g.fillStyle = ac; g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * 0.62); g.lineTo(w, h * 0.86); g.lineTo(w, h); g.fill(); g.globalAlpha = 0.25; g.beginPath(); g.arc(w * 0.12, h * 0.16, h * 0.3, 0, 7); g.fill(); g.globalAlpha = 1;
  g.strokeStyle = fg; g.lineWidth = h * 0.018; g.strokeRect(w * 0.03, h * 0.05, w * 0.94, h * 0.9); txt(g, S.text, w / 2, h * 0.44, h * 0.3, fg, 'center', 900, w * 0.84); txt(g, 'אות וצבע', w * 0.94, h * 0.88, h * 0.075, bg, 'right');
}
const SAMPLES = [(g, w, h) => { fill(g, w, h, '#f5c518'); txt(g, 'א', w / 2, h * 0.5, h * 0.95, '#17181c', 'center', 900); }, (g, w, h) => { fill(g, w, h, '#f6f1e2'); for (const [i, c] of ['#19a7d8', '#e0357b', '#f5c518'].entries()) { g.globalAlpha = 0.85; g.fillStyle = c; g.beginPath(); g.arc(w * (0.36 + i * 0.14), h * (0.38 + (i % 2) * 0.16), w * 0.21, 0, 7); g.fill(); } g.globalAlpha = 1; txt(g, 'יריד הצבע', w / 2, h * 0.83, h * 0.1, '#17181c'); }, (g, w, h) => { fill(g, w, h, '#0f3f5c'); g.fillStyle = '#f2ead2'; g.beginPath(); g.moveTo(w * 0.2, h * 0.62); g.lineTo(w * 0.8, h * 0.62); g.lineTo(w * 0.7, h * 0.74); g.lineTo(w * 0.3, h * 0.74); g.fill(); g.beginPath(); g.moveTo(w * 0.5, h * 0.18); g.lineTo(w * 0.5, h * 0.58); g.lineTo(w * 0.76, h * 0.56); g.fill(); txt(g, 'שיט בוקר', w / 2, h * 0.88, h * 0.1, '#f5c518'); }, (g, w, h) => { fill(g, w, h, '#c4245f'); for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#ffd9e6' : '#fff'; g.fillRect(w * 0.12, h * (0.12 + i * 0.07), w * (0.76 - (i % 3) * 0.12), h * 0.03); } txt(g, 'הזמנה', w / 2, h * 0.86, h * 0.13, '#fff'); }];

function studio(K, R, place) {
  K.counter([-2.9, -4.7, PI], { w: 3.6, color: '#19a7d8', tex: 'flat', body: '#f4f2ea', top: '#fbfaf5', n: 2, glow: '#bfe9f8' });
  // פוסטרים בשורה, וריצוף צבע: ארבעה פסי דיו נמרחים מהדלת עד המכונה
  SAMPLES.forEach((draw, i) => K.picture(K.wall('e', 1.5 + i * 1.65, 0.03), { w: 1.25, h: 1.7, y: 0.95, draw, key: 'pr-s' + i, frame: '#17181c' }));
  INK.forEach(([c], i) => line(K, 1.0 + i * 0.34, -8.95, 1.28 + i * 0.34, -0.2, c));
  // דוגמאות נייר: מניפת גלילים צבעוניים
  K.put([5.9, -7.7, -PI / 2 + 0.3], 1.5, 0.6, 1.5, (g) => { for (let i = 0; i < 7; i++) { const c = ['#19a7d8', '#e0357b', '#f5c518', '#3fae6a', '#f08a3c', '#7a4fb0', '#f6f1e2'][i]; g.cyl(-0.6 + i * 0.2, 0.2, 0, 0.085, 0.085, 1.0 + (i % 3) * 0.14, m('paper', c), 12); } g.box(0, 0, 0, 1.5, 0.26, 0.5, SLATE, { bev: 0.02 }); });
  K.sofa([-6.2, -2.2, PI / 2], { w: 1.8, color: '#e0357b', tex: 'fabric' }); K.table([-4.9, -2.2, 0], { w: 0.6, d: 0.9, h: 0.42, color: '#f4f2ea' });
  // אותיות ענק, מכלי דיו, חבל גיליונות טריים מתחת לתקרה, ושטיח (r9-inside)
  K.put([0, 0, 0], 0, 0, 0, (g) => { INK.forEach(([c], i) => { const z = -1.3 - i * 1.9; g.rod([-6.8, 3.5, z], [6.8, 3.5, z], 0.045, m('flat', c, { gloss: 0.5 }), 8); for (let k = 0; k < 7; k++) { const x = -5.7 + k * 1.9 + (i % 2) * 0.5, mt = m('flat', INK[(i + k) % 4][0]), wv = 0.06 * ((k + i) % 3 - 1); for (const s of [-1, 1]) g.quad(...(s < 0 ? [[x + 0.42, 2.72, z + wv], [x - 0.42, 2.72, z + wv], [x - 0.42, 3.46, z - 0.01], [x + 0.42, 3.46, z - 0.01]] : [[x - 0.42, 2.72, z + wv + 0.01], [x + 0.42, 2.72, z + wv + 0.01], [x + 0.42, 3.46, z], [x - 0.42, 3.46, z]]), [0, 0, s], (k + i) % 3 ? mt : m('flat', '#fbf7ec'), [[0, 0], [0.8, 0], [0.8, 0.7], [0, 0.7]]); } }); g.flat(-6.7, -3.4, -4.1, -1.0, 0.01, m('carpet', '#17536b'), true); g.flat(-6.5, -3.2, -4.3, -1.2, 0.014, m('carpet', '#f5c518'), true); });
  INK.forEach(([c], i) => K.put([-6.35, -4.9 - i * 0.92, 0], 0.8, 0.8, 1.15, (g) => { const mt = m('flat', c, { gloss: 0.7 }); g.cyl(0, 0, 0, 0.37, 0.37, 0.82, mt, 24); for (const y of [0.05, 0.4, 0.74]) g.cyl(0, y, 0, 0.385, 0.385, 0.045, C.steel, 24); g.cyl(0, 0.82, 0, 0.13, 0.1, 0.16, C.dark, 14); g.ball(0, 1.05, 0, 0.12, 0.12, 0.12, mt, 14, 9); g.box(0, 0.5, -0.375, 0.3, 0.16, 0.01, PAPER, { bottom: true }); }));
  K.put([4.35, -3.9, -0.35], 1.9, 0.75, 1.9, (g) => { const E = m('flat', '#e0357b', { gloss: 0.5 }), Q = m('flat', '#19a7d8', { gloss: 0.5 }); g.box(0, 0, 0, 1.9, 0.22, 0.75, C.dark, { bev: 0.03 }); // א ו-ב תלת־ממדיות
    const bar = (a, b, w, mt) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = (-dy / L) * w / 2, ny = (dx / L) * w / 2, P = [[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]], d = 0.17, uv = [[0, 0], [w, 0], [w, L], [0, L]]; g.quad(...P.map(([x, y]) => [x, y, d]), [0, 0, 1], mt, uv); g.quad(...P.map(([x, y]) => [x, y, -d]).reverse(), [0, 0, -1], mt, uv); for (let i = 0; i < 4; i++) { const p = P[i], q = P[(i + 1) % 4], ex = q[0] - p[0], ey = q[1] - p[1], l = Math.hypot(ex, ey); g.quad([p[0], p[1], d], [p[0], p[1], -d], [q[0], q[1], -d], [q[0], q[1], d], [ey / l, -ex / l, 0], mt, uv, 0.8); } };
    bar([0.12, 1.62], [0.82, 0.24], 0.25, E); bar([0.86, 1.62], [0.86, 1.2], 0.2, E); bar([0.9, 1.26], [0.55, 0.98], 0.18, E); bar([0.12, 0.24], [0.12, 0.66], 0.2, E); bar([0.08, 0.6], [0.4, 0.9], 0.18, E); bar([-0.95, 0.36], [-0.2, 0.36], 0.24, Q); bar([-0.9, 1.5], [-0.34, 1.5], 0.24, Q); bar([-0.42, 1.6], [-0.42, 0.4], 0.24, Q); });
  // השלט של יוסף תלוי מול הכניסה, מעל הזכוכית
  K.tv([-3.0, -8.86, PI], { w: 3.4, h: 1.0, y: 2.45, id: 'mySign', fps: 0.2, draw: (g, w, h, t, Q) => poster(g, w, h, Q && Q.mem.sign) });
  void place;
}

function press(K, R, place) {
  const G = K.G;
  // ===== מכונת הדפוס: ארבעה מגדלי צבע לאורך x, מזין נייר מימין ומגש יציאה משמאל =====
  K.put([PX + 1, PZ, 0], 12.6, 2.2, 2.4, (g) => {
    g.box(0, 0, 0, 12.4, 0.42, 1.9, SLATE, { bev: 0.04 }); g.box(0, 0.42, 0, 12.2, 0.3, 1.5, GREY);
    INK.forEach(([c], i) => { const x = 3.0 - i * 2.05, q = m('flat', c, { gloss: 0.5 }); for (const s of [-1, 1]) g.box(x, 0.42, s * 0.86, 1.5, 1.75, 0.16, GREY, { bev: 0.05 }); g.box(x, 2.1, 0, 1.35, 0.3, 1.7, GREY, { bev: 0.06, bottom: true }); g.box(x, 2.4, 0, 0.9, 0.16, 1.3, q, { bev: 0.03 }); g.box(x, 0.78, 0.95, 1.1, 0.55, 0.02, q); drum(g, x + 0.33, 1.62, 0, 0.2, 1.5, 'z', q, C.steel, 14); });
    g.box(5.35, 0.42, 0, 1.35, 0.72, 1.35, PAPER, { bev: 0.01 }); for (const s of [-1, 1]) g.box(5.35, 0.3, s * 0.82, 1.6, 1.9, 0.08, GREY, { bev: 0.03 }); g.box(5.35, 2.05, 0, 1.6, 0.12, 1.7, SLATE, { bottom: true });
    g.box(-5.2, 0.42, 0, 1.7, 0.18, 1.5, C.steel); for (const s of [-1, 1]) g.box(-5.2, 0.42, s * 0.8, 1.7, 0.6, 0.05, GREY); g.box(-6.15, 0.42, 0.95, 0.5, 0.95, 0.4, SLATE, { bev: 0.04 }); g.cyl(-6.25, 1.37, 0.95, 0.05, 0.05, 0.04, C.go, 10); g.cyl(-6.05, 1.37, 0.95, 0.05, 0.05, 0.04, C.stop, 10);
  });
  INK.forEach(([c], i) => K.prop('roll' + i, [PX + 4.0 - i * 2.05, PZ, 0], (g) => { drum(g, 0, 0, 0, 0.27, 1.52, 'z', m('metal', '#c9cfd4', { gloss: 0.9 }), C.steel, 18); g.box(0, 0.262, 0, 0.12, 0.02, 1.45, m('flat', c)); g.box(0, -0.282, 0, 0.12, 0.02, 1.45, m('flat', c)); }, { y: 1.18 }));
  for (let i = 0; i < 4; i++) K.prop('sheet' + i, [PX, PZ, 0], (g) => { g.box(0, 0, 0, 1.05, 0.008, 0.8, PAPER, { bottom: true }); });
  K.prop('stack', [PX - 4.2, PZ, 0], (g) => { g.box(0, 0, 0, 1.05, 0.3, 0.8, PAPER); }, { y: 0.6 });
  // מה מודפס עכשיו: מסך ליד יציאת הגיליונות
  K.tv([PX - 7.6, PZ + 1.3, PI / 2], { w: 2.4, h: 0.9, y: 1.5, id: 'job', fps: 6, draw: (g, w, h, t, Q) => { const S = Q && Q.pr, k = S && S.job ? S.job.k : 1, s = (S && S.job && S.job.sign) || (Q && Q.mem.sign); fill(g, w, h, '#fbfaf4'); INK.forEach(([c], i) => { const q = clamp(k * 4 - i); if (q <= 0) return; g.globalAlpha = 0.18; g.fillStyle = c; g.fillRect(w * (1 - q), 0, w * q, h); }); g.globalAlpha = clamp(k * 1.3); poster(g, w, h, s); g.globalAlpha = 1; } });
  // ===== מכבש אותיות ישן: ברזל, ידית ארוכה, מגש אותיות =====
  K.put([LP.x, LP.z, 0], 1.5, 1.3, 1.9, (g) => { const I = m('flat', '#2b3a34', { gloss: 0.4 }); for (const s of [-1, 1]) { g.box(s * 0.6, 0, 0, 0.16, 1.7, 0.4, I, { bev: 0.04 }); g.box(s * 0.6, 0, 0, 0.26, 0.12, 1.1, I, { bev: 0.03 }); } g.box(0, 1.62, 0, 1.5, 0.26, 0.42, I, { bev: 0.06, bottom: true }); g.box(0, 0.72, 0.05, 1.0, 0.1, 1.2, C.steel, { bottom: true }); g.cyl(0, 1.88, 0, 0.12, 0.08, 0.14, C.brass, 12); disc(g, 0, 1.75, -0.215, 0.11, 'z', -1, C.brass, 16); for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) g.box(-0.36 + i * 0.145, 0.82, -0.2 + j * 0.17, 0.12, 0.05, 0.14, LEAD); });
  K.prop('platen', [LP.x, LP.z, 0], (g) => { g.cyl(0, 0.08, 0, 0.09, 0.09, 0.5, C.steel, 12); g.box(0, 0, 0, 0.95, 0.09, 0.62, C.dark, { bottom: true, bev: 0.02 }); }, { y: 1.18 });
  K.prop('lever', [LP.x + 0.2, LP.z - 0.2, 0], (g) => { g.rod([0, 0, 0], [0.75, 0.12, 0.45], 0.03, C.steel, 8); g.ball(0.8, 0.13, 0.48, 0.06, 0.06, 0.06, C.walnut, 10, 6); }, { y: 1.45 });
  // ארונות אותיות עופרת עם אות ענקית על כל מגירה
  for (let j = 0; j < 3; j++) K.put([7.62, -19.4 + j * 1.55, -PI / 2], 1.45, 0.55, 1.35, (g) => { g.box(0, 0.06, 0, 1.45, 1.1, 0.5, C.walnut, { bev: 0.02, front: m('drawers', '#8a5a33') }); g.quad([0.72, 1.38, 0.24], [-0.72, 1.38, 0.24], [-0.72, 1.16, -0.25], [0.72, 1.16, -0.25], [0, 0.91, -0.41], C.oak, [[0, 0], [1.4, 0], [1.4, 0.5], [0, 0.5]]); for (let a = 0; a < 7; a++) for (let b = 0; b < 3; b++) g.box(-0.6 + a * 0.2, 1.19 + b * 0.065, -0.17 + b * 0.145, 0.13, 0.05, 0.1, LEAD); });
  K.sign({ x: 7.88, z: -17.85, y: 1.75, w: 4.6, h: 0.75, yaw: -PI / 2, key: 'pr-abc', px: 700, draw: (g, w, h) => { fill(g, w, h, '#f6f1e2'); 'אבגדהוזחט'.split('').forEach((c, i) => txt(g, c, w * (0.94 - i * 0.11), h * 0.54, h * 0.78, INK[i % 4][0], 'center', 900)); } });
  // ===== גיליוטינה =====
  K.put([-15.6, -11.0, PI / 2], 1.7, 1.2, 1.7, (g) => { g.box(0, 0, 0, 1.6, 0.85, 1.1, GREY, { bev: 0.04 }); g.box(0, 0.85, 0, 1.7, 0.06, 1.2, C.steel); for (const s of [-1, 1]) g.box(s * 0.78, 0.9, 0.1, 0.14, 0.75, 0.3, m('flat', '#e0357b', { gloss: 0.4 }), { bev: 0.03 }); g.box(0, 1.55, 0.1, 1.7, 0.2, 0.34, m('flat', '#e0357b', { gloss: 0.4 }), { bev: 0.04, bottom: true }); g.box(0, 0.91, 0.12, 0.9, 0.16, 0.7, PAPER); });
  K.prop('blade', [-15.5, -11.0, PI / 2], (g) => g.box(0, 0, 0.1, 1.38, 0.2, 0.03, C.steel, { bottom: true }), { y: 1.35 });
  // גלילי נייר ענקיים, קופסאות דיו ומשטח חבילות
  K.put([-15.3, -18.6, 0], 2.6, 3.0, 2.2, (g) => { for (const [x, y, z] of [[-0.62, 0.55, -0.7], [0.62, 0.55, -0.7], [0, 1.58, -0.7], [-0.62, 0.55, 0.8], [0.62, 0.55, 0.8]]) { drum(g, x, y, z, 0.55, 1.35, 'z', PAPER, m('paper', '#e8dfc6'), 20); disc(g, x, y, z + 0.69, 0.13, 'z', 1, C.dark, 12); } });
  INK.forEach(([c], i) => K.put([-2.3 + i * 0.9, -21.4, PI], 0.72, 0.6, 1.15, (g) => { for (let j = 0; j < 3; j++) { g.cyl(0, j * 0.37, 0, 0.27, 0.27, 0.34, C.steel, 16, { top: m('flat', c, { gloss: 0.7 }) }); g.cyl(0, 0.08 + j * 0.37, 0, 0.275, 0.275, 0.18, m('flat', c, { gloss: 0.4 }), 16, { noTop: true }); } if (i % 2) g.ball(0.04, 1.11, 0, 0.12, 0.05, 0.1, m('flat', c, { gloss: 0.8 }), 8, 4); }));
  K.put([3.0, -11.2, 0.15], 1.5, 1.2, 0.95, (g) => { for (const z of [-0.45, 0, 0.45]) g.box(0, 0, z, 1.45, 0.12, 0.12, C.pine); for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) g.box(-0.48 + (i % 3) * 0.48, 0.13 + j * 0.26, i > 2 ? 0.28 : -0.28, 0.45, 0.24, 0.52, m('paper', ['#d8b48a', '#e4d6b8', '#c7986a'][(i + j) % 3]), { bev: 0.01 }); });
  // משטחי נייר צבעוני, שולחן אור עם הגהות, ועגלת גיליונות
  for (const [x, z, c, n] of [[-9.6, -10.6, '#bfe3f2', 9], [-7.9, -10.6, '#f7c6d9', 6], [-6.2, -10.6, '#fbe9a4', 11]]) K.put([x, z, 0], 1.3, 0.95, n * 0.1 + 0.14, (g) => { for (const q of [-0.36, 0, 0.36]) g.box(0, 0, q, 1.3, 0.12, 0.11, C.pine); for (let i = 0; i < n; i++) g.box((i % 2) * 0.02, 0.13 + i * 0.1, 0, 1.2, 0.09, 0.85, m('paper', c)); });
  K.put([-1.6, -12.6, 0], 2.6, 1.3, 0.95, (g) => { g.box(0, 0.8, 0, 2.6, 0.1, 1.3, SLATE, { bev: 0.02, bottom: true }); g.box(0, 0.895, 0, 2.3, 0.012, 1.05, m('flat', '#f4fbff', { glow: 0.8 })); for (const x of [-1.15, 1.15]) for (const z of [-0.5, 0.5]) g.box(x, 0, z, 0.09, 0.8, 0.09, C.steel); for (const [x, z, c] of [[-0.75, 0.1, '#19a7d8'], [0.05, -0.12, '#e0357b'], [0.75, 0.12, '#f5c518']]) { g.box(x, 0.908, z, 0.55, 0.006, 0.42, m('flat', c)); g.box(x + 0.05, 0.914, z, 0.3, 0.004, 0.24, PAPER); } g.cyl(0.4, 0.91, 0.36, 0.05, 0.06, 0.06, C.black, 12); });
  K.sign({ x: -4.5, z: -9.14, y: 3.2, w: 21, h: 1.1, yaw: 0, key: 'pr-stripe', px: 700, draw: (g, w, h) => { INK.forEach(([c], i) => { g.fillStyle = c; g.beginPath(); g.moveTo(w * i / 4 - h, 0); g.lineTo(w * (i + 1) / 4, 0); g.lineTo(w * (i + 1) / 4 - h, h); g.lineTo(w * i / 4 - h * 2, h); g.fill(); }); g.fillStyle = INK[3][0]; g.fillRect(w * 0.985, 0, w * 0.015, h); } });
  // קווי ייבוש עם דפים תלויים
  G.at(0, 0, 0, 0); for (const z of [-19.6, -20.4]) { G.rod([-11.5, 2.75, z], [1.5, 2.75, z], 0.01, C.dark, 4); for (let i = 0; i < 9; i++) { const x = -10.8 + i * 1.4 + (z < -20 ? 0.6 : 0); G.box(x, 2.02, z, 0.95, 0.72, 0.01, m('flat', [PAL[i % 4][1], '#fbfaf4', INK[i % 3][0]][i % 3]), { bottom: true }); for (const s of [-0.35, 0.35]) G.box(x + s, 2.7, z, 0.03, 0.09, 0.03, C.pine, { bottom: true }); } }
  line(K, -14.0, PZ + 1.55, 1.2, PZ + 1.63); K.sign({ x: PX, z: -21.88, y: 3.55, w: 7.5, h: 0.95, yaw: PI, key: 'pr-logo', px: 900, draw: (g, w, h) => { fill(g, w, h, '#17181c'); place.logo(g, w - h * 1.1, h * 0.06, h, h * 0.88); txt(g, 'קודם קוראים, אחר כך מדפיסים', (w - h) / 2, h * 0.52, h * 0.44, '#f4f2ea', 'center', 800, (w - h) * 0.92); } });
}

export default (place) => ({
  id: place.id, style: 'office',
  storeys: [{ id: 'g', y: 0, h: 3.8, rooms: [
    { id: 'studio', name: 'הסטודיו', r: [-7, -9, 7, 0], h: 3.8, floor: m('concrete', '#dcdcd6', { gloss: 0.35 }), wall: m('plaster', '#f1e6d0'), walls: { n: m('plaster', '#17536b'), w: m('plaster', '#f0b83a') }, dado: m('flat', '#17181c', { gloss: 0.3 }), dadoH: 0.9, rail: m('flat', '#e0357b', { gloss: 0.4 }), base: m('flat', '#17181c'), ceil: m('panel', '#3a4048'), lamps: 'strip', lampStep: 2.6, windows: [{ side: 's', a: 0.6, b: 5.2, y0: 0.5, y1: 2.8 }, { side: 's', a: 8.8, b: 13.4, y0: 0.5, y1: 2.8 }], glass: [{ side: 'n', a: 1.0, b: 6.4, y0: 0.8, y1: 2.3 }] },
    { id: 'press', name: 'אולם הדפוס', r: [-17, -22, 8, -9], h: 5, floor: m('epoxy', '#a9b0b3'), wall: m('panel', '#e9ebea'), dado: m('concrete', '#5b646d'), dadoH: 1.2, base: null, ceil: m('metal', '#7a838b'), lamps: 'strip', lampStep: 4.2, windows: [{ side: 'w', n: 3, y0: 2.6, y1: 4.2 }] },
  ], doors: [{ at: [0, 0], w: 2.6, h: 2.6, kind: 'slide' }, { at: [1.6, -9], w: 2.4, h: 2.7, kind: 'open' }] }],
  furnish: { studio: (K, R) => studio(K, R, place), press: (K, R) => press(K, R, place) },
  people: [
    { id: 'owner', role: 'clerk', v: 5, room: 'studio', at: [-2.2, -5.65, PI], name: 'גוטמן, בעל הדפוס', lines: ['פעם הדפסנו אלף הזמנות עם התאריך של אתמול. מאז קוראים פעמיים.', 'צבע הוא מילה. ורוד הוא מילה בקול רם.', 'לחץ בדפוס זה דבר טוב. בלי לחץ הדף נשאר לבן.'] },
    { id: 'printer', role: 'tech', v: 4, room: 'press', at: [PX - 5.2, PZ + 2.0, 0], name: 'ליפא המדפיס', lines: ['ארבעה צבעים, ומהם יוצא כל העולם. חוץ מהחולצה שלי, היא רק כחול.', 'כשהמכונה שרה בקצב — הכול בסדר. כשהיא שותקת, אני שר.'] },
    { id: 'old', role: 'elder', v: 3, room: 'press', at: [LP.x + 0.2, LP.z + 1.6, 0], name: 'ר׳ יעקב הסדר', lines: ['אני מסדר אותיות עופרת מימין לשמאל. גם את המשקפיים.', 'האות ל׳ תמיד בורחת. היא הכי גבוהה, היא רואה את הדלת.'] },
    { id: 'help', role: 'worker', v: 2, room: 'press', roam: [[-13.2, -13.2, 0], [1.4, -12.6, PI / 2], [-13.4, -17.6, -PI / 2]], wait: [5, 11], extra: true },
  ],
  actions: [
    { id: 'print', room: 'press', at: [PX - 4.6, PZ + 1.9], r: 1.9, first: true, when: (R) => R.pr && !R.pr.job, text: (R) => (R.mem.sign ? 'להדפיס שלט חדש — ₪30' : 'להדפיס שלט משלך — ₪30'), sub: 'בוחרים מילים וצבעים', run: (R) => R.pr.pick() },
    { id: 'order', room: 'studio', at: [-2.9, -3.5], r: 1.5, text: 'להזמין שלט', run: (R) => { R.say('owner', R.mem.sign ? 'השלט שלך כבר תלוי. רוצה עוד? ליפא ליד המכונה, מאחורי הזכוכית.' : 'שלט? יופי. עוקבים אחרי פסי הצבע שעל הרצפה, ישר למכונה.'); } },
    { id: 'see', room: 'studio', at: [-3.0, -7.4], r: 1.4, when: (R) => !!R.mem.sign, text: 'להסתכל על השלט שלך', run: (R) => { sheet(R, { w: 1000, h: 300, draw: (g, w, h) => poster(g, w, h, R.mem.sign) }); } },
    { id: 'letter', room: 'press', at: [LP.x, LP.z + 1.25], r: 1.4, when: (R) => R.pr && !(R.pr.lev > 0), text: 'למשוך בידית של המכבש הישן', sub: 'כרטיס אחד, אות אחת', run: (R) => { R.pr.lev = 2.2; R.sfx('ratchet', { volume: 0.4 }); R.shot({ x: LP.x + 1.6, y: 2.0, z: LP.z + 2.2, fov: 46 }, { x: LP.x, y: 1.0, z: LP.z }, 2.4, () => { R.mem.cards = (R.mem.cards || 0) + 1; const n = R.mem.cards, c = 'אבגדהוזחטיכלמנסעפצקרשת'[(n - 1) % 22]; sheet(R, { w: 460, h: 620, draw: (g, w, h) => { fill(g, w, h, '#f6efdc'); g.strokeStyle = '#2b3a34'; g.lineWidth = 6; g.strokeRect(18, 18, w - 36, h - 36); txt(g, c, w / 2, h * 0.45, h * 0.58, '#22252b', 'center', 900); txt(g, `כרטיס ${n} · הודפס ביד`, w / 2, h * 0.89, 30, '#8a5a33'); } }); }); } },
    { id: 'cut', room: 'press', at: [-13.9, -11.0], r: 1.4, text: 'לחתוך חבילת נייר', run: (R) => { R.pr.cut = 1.3; R.after(0.45, () => R.sfx('clank', { volume: 0.5 })); R.mem.cuts = (R.mem.cuts || 0) + 1; if (R.mem.cuts % 3 === 1) R.say('printer', 'ישר כמו סרגל. שתי ידיים על הכפתורים, ככה אף אצבע לא מתקצרת.'); } },
    { id: 'ink', room: 'press', at: [-0.9, -20.3], r: 1.7, text: 'לערבב דיו', run: (R) => { const i = (R.mem.mix = (R.mem.mix || 0) + 1) % 3; R.sfx('plop'); return ['כחול וצהוב: ירוק של דשא אחרי גשם', 'ורוד וצהוב: כתום של שקיעה', 'כחול וורוד: סגול. ליפא: "אצלי קוראים לזה טעות יפה"'][i]; } },
  ],
  start(R) {
    const hide = hider(R), S = (R.pr = { job: null, lev: 0, cut: 0, spin: 0, v: 0.35, hide }); for (let i = 0; i < 4; i++) hide('sheet' + i, false);
    const go = (text, pal) => { if (!R.pay(30, 'sign')) return; S.job = { t: 0, k: 0, sign: { text, pal } }; R.mem.sign = { text, pal }; R.sfx('whoosh', { volume: 0.4 }); R.say('printer', 'אוזניים! המכונה מתחילה.', 2.5); R.shot({ x: PX - 7.8, y: 3.1, z: PZ + 4.0, fov: 58 }, { x: PX - 1.2, y: 1.0, z: PZ }, 6.2, () => { S.job = null; R.mem.prints = (R.mem.prints || 0) + 1; R.redraw('mySign'); R.redraw('job'); R.sfx('ding'); R.emit('print:sign', { text }); sheet(R, { w: 1000, h: 300, draw: (g, w, h) => poster(g, w, h, R.mem.sign), done: () => R.toast('השלט שלך תלוי בסטודיו, מול הכניסה', 'check', 4600) }); }); };
    S.pick = () => R.menu('מה לכתוב?', TEXTS.map((t) => ({ label: t, item: { name: t, verb: 'לבחור', art: { draw: (c) => poster(c.getContext('2d'), c.width, c.height, { text: t, pal: 0 }) } }, run: () => { R.after(0.05, () => R.menu('באילו צבעים?', PAL.map((p, i) => ({ label: `${p[0]} · ₪30`, item: { name: p[0], price: 30, verb: 'להדפיס', art: { draw: (c) => poster(c.getContext('2d'), c.width, c.height, { text: t, pal: i }) } }, run: () => go(t, i) })))); } })));
  },
  step(R, dt) {
    const S = R.pr, P = R.props; if (!S || !P.roll0) return; sheetStep(R, false);
    if (S.job) { S.job.t += dt; S.job.k = clamp(S.job.t / 5.6); }
    S.v += ((S.job ? 3.2 : 0.5) - S.v) * Math.min(1, dt * 2); S.spin += S.v * dt;
    for (let i = 0; i < 4; i++) { P['roll' + i].rotation.z = S.spin * 2.4; const k = (S.spin * 0.16 + i / 4) % 1, x = PX + 5.8 - k * 10; P['sheet' + i].position.set(x, 0.92 + Math.sin(k * PI * 8) * 0.03, PZ); }
    if (S.lev > 0) { S.lev -= dt; const k = 1 - Math.max(0, S.lev) / 2.2, q = Math.sin(clamp(k) * PI); P.platen.position.y = 1.18 - q * 0.3; P.lever.rotation.y = q * 1.25; }
    if (S.cut > 0) { S.cut -= dt; P.blade.position.y = 1.35 - Math.sin(clamp(1 - S.cut / 1.3) * PI) * 0.36; }
  },
  stop(R) { if (R._sheet) R._sheet.close(true); },
});
void F;
