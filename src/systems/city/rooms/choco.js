// מפעל השוקולד מבפנים: חנות כהה עם זהב, אולם עם מפל שוקולד ובריכה, קו יציקה שקוביות נעות עליו, ותא ביקורת איכות עם מסוע מהיר.
// המטרה: יוסף יוצק חפיסה בצורה ובמילוי שהוא בוחר (רואים את השוקולד נשפך והמכסה נוחת). ובביקורת: ללחוץ F כשעוברת קוביה פגומה.
import { m } from './kit_mat.js';
import { PI, C, drum, belt, sack, txt, fill, hider, ease, clamp, lerp } from './make_parts.js';

const CH = m('flat', '#4e2611', { gloss: 0.75 }), CH2 = m('flat', '#6d3a1c', { gloss: 0.7 }), MILK = m('flat', '#a5673a', { gloss: 0.5 }), WHT = m('flat', '#f3e3c0', { gloss: 0.4 }), GOLD = m('metal', '#d6a043', { gloss: 0.9 }), DKW = m('veneer', '#3d2012', { gloss: 0.4 }), RED = m('flat', '#a62a22', { gloss: 0.45 }), JUTE = m('fabric', '#b99562'), STAIN = m('metal', '#d9dfe3', { gloss: 0.8 }), BAD = m('flat', '#7fae52', { gloss: 0.4 });
const FALL = { x: -9.6, z: -20.4 }, CAST = { x: 1.6, z: -13.6 }, QC = { x: 13.6, z: -13.2 };
const SHAPE = [['מכונית', 'car'], ['קוביות', 'cubes'], ['מפתח שוודי', 'key'], ['לב הקקאו', 'bean']], FILLS = [['קרמל', '#d08a35'], ['אגוזים', '#a8743a'], ['פטל', '#c9305a'], ['כלום. רק שוקולד', '#4e2611']], WRAP = [['אדום וזהב', '#a62a22', '#f2c25a'], ['כחול לילה', '#1d3a78', '#dfe9ff'], ['ירוק יער', '#1f5b3f', '#f6dcae']];

/** חפיסה בצורה */
function bar3(g, kind, y, mt) {
  if (kind === 'cubes') { g.box(0, y, 0, 0.56, 0.05, 0.36, mt, { bev: 0.01 }); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) g.box(-0.2 + i * 0.134, y + 0.05, -0.115 + j * 0.115, 0.115, 0.035, 0.1, mt, { bev: 0.015 }); }
  else if (kind === 'car') { g.box(0, y, 0, 0.58, 0.07, 0.26, mt, { bev: 0.02 }); g.box(-0.02, y + 0.07, 0, 0.32, 0.06, 0.22, mt, { bev: 0.03 }); for (const x of [-0.18, 0.18]) for (const z of [-0.13, 0.13]) g.cyl(x, y, z, 0.06, 0.06, 0.045, mt, 12); }
  else if (kind === 'key') { g.box(0, y, 0, 0.5, 0.06, 0.09, mt, { bev: 0.02 }); for (const s of [-1, 1]) for (const q of [-0.07, 0.07]) g.box(s * 0.27, y, q, 0.13, 0.065, 0.07, mt, { bev: 0.02 }); }
  else { g.ball(0, y + 0.05, 0, 0.27, 0.075, 0.17, mt, 16, 7); g.box(0, y + 0.115, 0, 0.42, 0.014, 0.02, mt); }
}
const giftBox = (g, x, y, z, w, h, d, c, r = GOLD) => { g.box(x, y, z, w, h, d, c, { bev: 0.008 }); g.box(x, y, z, 0.035, h + 0.006, d + 0.008, r); g.box(x, y, z, w + 0.008, h + 0.006, 0.035, r); g.ball(x, y + h + 0.02, z, 0.05, 0.03, 0.03, r, 8, 4); };

function shop(K, R, place) {
  K.put([-1.4, -4.3, PI], 5, 0.85, 1.1, (g) => { g.box(0, 0, 0, 5, 0.5, 0.8, DKW, { bev: 0.02, front: m('slats', '#5a3018') }); g.box(0, 0.5, 0.36, 4.9, 0.5, 0.05, DKW); g.box(0, 1.0, 0.04, 5.06, 0.05, 0.8, m('marble', '#e9dcc6'), { bottom: true, bev: 0.012 }); for (const x of [-2.45, 0, 2.45]) g.box(x, 0.5, -0.36, 0.04, 0.5, 0.04, GOLD); for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) { const x = -2.25 + i * 0.3, q = [CH, MILK, WHT, CH2][(i + j) % 4]; if (i % 4 === 3) g.ball(x, 0.56, -0.2 + j * 0.2, 0.075, 0.06, 0.075, q, 8, 5); else g.box(x, 0.505, -0.2 + j * 0.2, 0.13, 0.08, 0.12, q, { bev: 0.02 }); } });
  K.glass(-1.4, 0.52, -3.93, 4.8, 0.46, PI);
  // קיר קופסאות מתנה
  K.put(K.wall('n', 3.0, 0.2), 4.6, 0.4, 2.7, (g) => { g.box(0, 0, 0.14, 4.6, 2.7, 0.08, DKW); for (let j = 0; j < 5; j++) { const y = 0.25 + j * 0.5; g.box(0, y, 0, 4.5, 0.03, 0.36, GOLD, { bottom: true }); for (let i = 0; i < 8; i++) giftBox(g, -1.96 + i * 0.56, y + 0.03, 0, 0.4 - (i % 3) * 0.05, 0.14 + ((i + j) % 3) * 0.08, 0.26, [RED, m('flat', '#1d3a78', { gloss: 0.4 }), m('flat', '#1f5b3f', { gloss: 0.4 }), CH2, m('flat', '#e8d4ac', { gloss: 0.4 })][(i * 2 + j) % 5]); } });
  // פסל: קוביית שוקולד ענקית על כן מסתובב
  K.put([3.9, -2.5, 0], 1.5, 1.5, 1.4, (g) => { g.cyl(0, 0, 0, 0.72, 0.68, 0.34, DKW, 26); g.cyl(0, 0.34, 0, 0.62, 0.62, 0.03, GOLD, 26); });
  K.prop('cube', [3.9, -2.5, 0], (g) => { g.box(0, 0, 0, 0.8, 0.8, 0.8, CH, { bev: 0.09, bottom: true }); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * 0.19, 0.79, b * 0.19, 0.31, 0.05, 0.31, CH2, { bev: 0.04 }); g.box(0.411, 0.3, 0, 0.012, 0.09, 0.62, GOLD, { bottom: true }); g.box(-0.411, 0.3, 0, 0.012, 0.09, 0.62, GOLD, { bottom: true }); }, { y: 0.42 });
  K.tv(K.wall('e', 2.2, 0.05), { w: 2.4, h: 1.5, y: 1.35, id: 'chTv', fps: 0.3, draw: (g, w, h, t, Q) => { fill(g, w, h, '#33170b'); const b = Q && Q.mem.bar; txt(g, 'החפיסה של יוסף', w / 2, h * 0.14, h * 0.12, '#e0a553'); if (b) wrapArt(g, w * 0.14, h * 0.27, w * 0.72, h * 0.44, b); else txt(g, 'עוד לא נוצקה', w / 2, h * 0.5, h * 0.14, '#f6dcae'); txt(g, `ביקורת: שיא ${(Q && Q.mem.best) || 0} מתוך 6`, w / 2, h * 0.87, h * 0.1, '#f6dcae'); } });
  void place;
}

function hall(K, R, place) {
  const G = K.G;
  // ===== מפל השוקולד: שלוש מדרגות, בריכה ומעקה =====
  K.put([FALL.x, FALL.z, 0], 5.4, 5.4, 1.0, (g) => { g.cyl(0, 0, 0, 2.65, 2.55, 0.5, m('stone', '#c9a97c'), 32, { noTop: true }); g.cyl(0, 0.42, 0, 2.5, 2.5, 0.01, CH, 32); g.cyl(0, 0.5, 0, 2.7, 2.7, 0.08, GOLD, 32, { noTop: true }); });
  K.put([FALL.x, FALL.z, 0], 0, 0, 0, (g) => { for (const [r, y] of [[1.55, 1.25], [1.05, 2.25], [0.6, 3.1]]) { g.cyl(0, y - 0.12, 0, 0.3, r, 0.12, GOLD, 28); g.cyl(0, y, 0, r, r, 0.05, CH, 28); } g.cyl(0, 0.4, 0, 0.42, 0.24, 3.0, GOLD, 16); g.ball(0, 3.45, 0, 0.32, 0.36, 0.32, CH, 16, 9); });
  // וילון השוקולד: פסים אנכיים שנעים
  for (const q of [0, 1]) K.prop('flow' + q, [FALL.x, FALL.z, 0], (g) => { for (const [r, y0, y1] of [[1.56, 0.42, 1.28], [1.06, 1.3, 2.28], [0.61, 2.3, 3.13]]) { const n = Math.round(r * 15); for (let i = 0; i < n; i++) { if ((i + q) % 2) continue; const a = (i / n) * 2 * PI, w = 0.062; g.rod([Math.cos(a) * (r + 0.05), y0, Math.sin(a) * (r + 0.05)], [Math.cos(a) * r, y1, Math.sin(a) * r], w, i % 3 ? CH : CH2, 5); } } });
  // ===== קו היציקה: מסוע ארוך, ראש יציקה, ותבניות שנעות =====
  K.put([-4, -9.6, 0], 13, 1.1, 1.2, (g) => { belt(g, 13, 0.9, 0.9, GOLD, m('flat', '#efe4cd')); g.box(-3.6, 1.55, 0, 1.6, 0.75, 1.3, STAIN, { bev: 0.08, bottom: true }); g.cyl(-3.6, 2.3, 0, 0.6, 0.8, 0.55, STAIN, 18, { noTop: true }); g.cyl(-3.6, 2.6, 0, 0.72, 0.72, 0.03, CH, 18); for (const s of [-1, 1]) g.box(-3.6 + s * 0.7, 0, 0.68, 0.12, 1.6, 0.1, C.dark); for (let i = 0; i < 4; i++) g.cyl(-4.05 + i * 0.3, 1.36, 0, 0.03, 0.07, 0.2, STAIN, 8); g.box(3.2, 1.35, 0, 2.6, 0.8, 1.3, RED, { bev: 0.1, bottom: true }); g.box(3.2, 1.55, 0.66, 1.9, 0.4, 0.02, GOLD); for (const s of [-1, 1]) for (const z of [-0.6, 0.6]) g.box(3.2 + s * 1.2, 0, z, 0.12, 1.4, 0.12, C.dark); });
  K.sign({ x: -0.8, z: -8.92, y: 1.58, w: 1.8, h: 0.34, yaw: PI, text: 'עטיפה', bg: '#a62a22', fg: '#f2c25a' });
  for (let i = 0; i < 9; i++) K.prop('mold' + i, [-4, -9.6, 0], (g) => { g.box(0, 0, 0, 0.72, 0.03, 0.5, STAIN); bar3(g, ['cubes', 'car', 'bean'][i % 3], 0.03, [CH, MILK, CH2][i % 3]); }, { y: 0.9 });
  for (let i = 0; i < 4; i++) K.prop('drip' + i, [-7.6 - 0.45 + i * 0.3, -9.6, 0], (g) => g.cyl(0, 0, 0, 0.022, 0.03, 0.42, CH, 7), { y: 0.96 });
  // ===== שולחן היציקה של יוסף: סיר נחושת שמוטה, תבנית גדולה, מכבש קטן =====
  K.put([CAST.x, CAST.z, 0], 3.0, 1.2, 0.95, (g) => { g.box(0, 0.86, 0, 3.0, 0.09, 1.2, m('marble', '#e9dcc6'), { bottom: true, bev: 0.015 }); g.box(0, 0, 0, 2.8, 0.86, 1.0, DKW, { front: m('slats', '#5a3018'), back: m('slats', '#5a3018') }); g.box(0, 0.95, 0, 0.95, 0.04, 0.68, STAIN); for (const s of [-1, 1]) { g.box(s * 0.45, 0.99, 0, 0.05, 0.05, 0.68, STAIN); g.box(0, 0.99, s * 0.32, 0.95, 0.05, 0.05, STAIN); } FILLS.slice(0, 3).forEach(([, c], i) => { g.cyl(-1.2 + i * 0.27, 0.95, -0.34, 0.09, 0.12, 0.14, C.white, 14, { top: m('flat', c, { gloss: 0.6 }) }); }); WRAP.forEach(([, c], i) => g.box(1.15, 0.95 + i * 0.03, 0, 0.42 - i * 0.03, 0.025, 0.6, m('flat', c, { gloss: 0.5 }))); });
  K.prop('pot', [CAST.x - 0.95, CAST.z, 0], (g) => { g.cyl(0, -0.24, 0, 0.2, 0.29, 0.36, C.copper, 18, { noTop: true, bottom: true }); g.cyl(0, 0.07, 0, 0.27, 0.27, 0.01, CH, 18); g.rod([-0.28, 0.06, 0], [-0.68, 0.14, 0], 0.028, C.walnut, 7); }, { y: 1.35 });
  K.prop('pour', [CAST.x - 0.28, CAST.z, 0], (g) => g.cyl(0, 0, 0, 0.035, 0.05, 0.45, CH, 9), { y: 1.0 });
  SHAPE.forEach(([, k], i) => K.prop('my' + i, [CAST.x, CAST.z, 0], (g) => bar3(g, k, 0, CH), { y: 0.99 })); FILLS.forEach(([, c], i) => K.prop('fil' + i, [CAST.x, CAST.z, 0], (g) => { for (let q = 0; q < 9; q++) g.ball(-0.16 + (q % 3) * 0.16, 0, -0.08 + Math.floor(q / 3) * 0.08, 0.045, 0.02, 0.03, m('flat', c, { gloss: 0.6 }), 7, 4); }, { y: 1.1 }));
  WRAP.forEach(([, c, f], i) => K.prop('wrap' + i, [CAST.x, CAST.z, 0], (g) => { g.box(0, 0, 0, 0.66, 0.14, 0.42, m('flat', c, { gloss: 0.55 }), { bev: 0.015 }); g.box(0, 0.141, 0, 0.5, 0.006, 0.22, m('flat', f, { gloss: 0.5 })); for (const s of [-1, 1]) g.box(s * 0.36, 0.03, 0, 0.07, 0.08, 0.4, GOLD); }, { y: 0.99 }));
  // ===== פולי קקאו: שקים, ערימה, ומטחנת אבן שמסתובבת =====
  for (const [x, z] of [[7.6, -21.4], [8.6, -20.7], [7.2, -20.2], [8.4, -22.4]]) K.put([x, z, x], 0.7, 0.6, 0.7, (g) => { sack(g, 0, 0, 0, JUTE, 1.35); g.box(0, 0.35, -0.3, 0.3, 0.2, 0.01, CH2, { bottom: true }); });
  K.put([4.4, -21.0, 0], 2.6, 2.6, 1.0, (g) => { g.cyl(0, 0, 0, 1.2, 1.25, 0.55, m('stone', '#9d9488'), 28, { noTop: true }); g.cyl(0, 0.45, 0, 1.15, 1.15, 0.01, CH2, 28); g.cyl(0, 0.45, 0, 0.1, 0.1, 1.3, GOLD, 12); });
  K.prop('mill', [4.4, -21.0, 0], (g) => { g.rod([-1.0, 0.95, 0], [1.0, 0.95, 0], 0.05, GOLD, 8); for (const s of [-1, 1]) drum(g, s * 0.68, 0.95, 0, 0.48, 0.34, 'x', m('stone', '#b6ada0'), m('stone', '#8f867b'), 20); });
  // צינורות נחושת בתקרה, ומיכל קקאו תלוי
  G.at(0, 0, 0, 0); for (const z of [-11.4, -16.0]) G.rod([-15, 4.7, z], [9, 4.7, z], 0.1, C.copper, 10); G.rod([-7.6, 4.7, -11.4], [-7.6, 2.8, -9.6], 0.09, C.copper, 10); G.rod([FALL.x, 4.7, -16], [FALL.x, 3.9, FALL.z], 0.09, C.copper, 10); G.rod([4.4, 4.7, -16], [4.4, 2.0, -21.0], 0.09, C.copper, 10);
  K.put([-13.6, -12.6, PI / 2], 3.4, 1.5, 2.6, (g) => { drum(g, 0, 1.35, 0, 0.8, 3.0, 'x', C.copper, GOLD, 26); for (const s of [-1, 1]) { g.box(s * 1.1, 0, 0, 0.2, 0.9, 1.2, C.dark, { bev: 0.02 }); drum(g, s * 0.9, 1.35, 0, 0.82, 0.08, 'x', GOLD, GOLD, 26); } g.cyl(0, 2.1, 0, 0.2, 0.2, 0.4, C.copper, 14); });
  K.sign({ x: 0.6, z: -23.86, y: 3.1, w: 7.2, h: 1.1, yaw: PI, key: 'ch-logo', px: 900, draw: (g, w, h) => { fill(g, w, h, '#33170b'); place.logo(g, w - h * 1.15, h * 0.06, h * 1.05, h * 0.88); txt(g, 'קוביה אחת, ואז עוד אחת', (w - h) / 2, h * 0.52, h * 0.46, '#f6dcae', 'center', 900, (w - h * 1.3) * 0.96); } });
}

function qc(K) {
  // תא הביקורת: לבן, מסוע מהיר, כיסא גבוה, כפתור אדום ענק
  K.put([QC.x, QC.z, 0], 7.4, 1.0, 1.0, (g) => belt(g, 7.4, 0.7, 0.92, STAIN, m('flat', '#f6f3ea')));
  for (const s of [-1, 1]) K.put([QC.x + s * 3.35, QC.z, 0], 0.9, 1.3, 1.9, (g) => { g.box(0, 0.75, 0, 0.9, 1.05, 1.2, STAIN, { bev: 0.06, bottom: true }); for (let i = 0; i < 5; i++) g.box(-s * 0.46, 0.93, -0.28 + i * 0.14, 0.012, 0.42, 0.125, C.rubber, { bottom: true }); });
  for (let i = 0; i < 7; i++) { K.prop('good' + i, [QC.x, QC.z, 0], (g) => bar3(g, 'cubes', 0, CH), { y: 0.92 }); }
  K.prop('bad', [QC.x, QC.z, 0], (g) => { bar3(g, 'cubes', 0, BAD); for (const [x, z] of [[-0.1, 0.02], [0.12, -0.06], [0.05, 0.1]]) g.ball(x, 0.1, z, 0.05, 0.035, 0.05, m('flat', '#c9305a', { gloss: 0.4 }), 8, 5); }, { y: 0.92 });
  K.prop('pusher', [QC.x, QC.z - 0.75, 0], (g) => { g.box(0, 0.02, 0.14, 0.66, 0.16, 0.06, RED, { bev: 0.02 }); g.rod([0, 0.1, 0.1], [0, 0.1, -0.6], 0.035, STAIN, 8); }, { y: 0.92 }); K.put([QC.x, QC.z - 1.35, 0], 0.8, 0.7, 1.2, (g) => { g.box(0, 0, 0, 0.7, 1.2, 0.6, STAIN, { bev: 0.04 }); });
  K.put([QC.x, QC.z + 0.62, 0], 0.5, 0.3, 1.1, (g) => { g.box(0, 0, 0, 0.4, 0.96, 0.24, C.dark, { bev: 0.03 }); g.cyl(0, 0.96, 0, 0.17, 0.17, 0.05, C.white, 18); g.cyl(0, 1.01, 0, 0.13, 0.12, 0.06, C.stop, 18); });
  K.put([QC.x + 0.2, QC.z - 2.6, 0], 1.3, 1.1, 0.7, (g) => { g.box(0, 0, 0, 1.3, 0.65, 1.0, C.dark, { noTop: true, bev: 0.02 }); for (let i = 0; i < 8; i++) g.box(-0.4 + (i % 4) * 0.26, 0.5 + (i % 3) * 0.06, -0.25 + Math.floor(i / 4) * 0.4, 0.3, 0.07, 0.22, i % 2 ? BAD : CH2, { bev: 0.02 }); });
  K.tv([QC.x, -17.86, PI], { w: 3.4, h: 1.3, y: 1.75, id: 'qcTv', fps: 5, draw: (g, w, h, t, Q) => { fill(g, w, h, '#f6f3ea'); const G = Q && Q.ch && Q.ch.game; txt(g, G ? `תפוסים ${G.hit} · פוספסו ${G.miss}` : 'ביקורת איכות', w / 2, h * 0.25, h * 0.2, '#33170b', 'center', 900); for (let i = 0; i < 6; i++) { const v = G ? G.log[i] : null; g.fillStyle = v === 1 ? '#2ecc71' : v === 0 ? '#e5392c' : '#d9cdb4'; g.fillRect(w * (0.8 - i * 0.13), h * 0.48, w * 0.1, h * 0.26); } txt(g, G ? 'ירוקה? ללחוץ!' : 'F ליד הכפתור האדום', w / 2, h * 0.88, h * 0.12, '#7a3f1c'); } });
}

export default (place) => ({
  id: place.id, style: 'lobby',
  storeys: [{ id: 'g', y: 0, h: 3.8, rooms: [
    { id: 'shop', name: 'חנות המפעל', r: [-6, -7, 6, 0], h: 3.8, floor: m('marble', '#d9c3a0'), wall: m('plaster', '#c99a62'), dado: m('veneer', '#3d2012'), dadoH: 1.2, rail: GOLD, base: DKW, ceil: m('panel', '#5a3018'), lamps: [-4, -1.4, 1.2, 3.9].map((x) => ({ x, z: -2.7, w: 0.34, d: 0.34, y: 2.6, round: true, color: '#ffd99a', power: 2.6, range: 6.5 })), windows: [{ side: 's', a: 0.7, b: 4.1, y0: 0.6, y1: 2.8 }, { side: 's', a: 7.9, b: 11.3, y0: 0.6, y1: 2.8 }] },
    { id: 'hall', name: 'אולם השוקולד', r: [-16, -24, 10, -7], h: 5.4, floor: m('tile', '#c79b68'), wall: m('plaster', '#e9cf9f'), dado: m('tile', '#7a3f1c'), dadoH: 1.6, rail: GOLD, base: null, ceil: m('wood', '#8a5a34'), lamps: [-12.4, -6.6, -0.8, 5].flatMap((x) => [-11.6, -18.6].map((z) => ({ x, z, w: 0.7, d: 0.7, y: 4.3, round: true, color: '#ffe0ab', power: 2.8, range: 8.5 }))), windows: [{ side: 'w', n: 3, y0: 2.4, y1: 4.4 }] },
    { id: 'qc', name: 'ביקורת איכות', r: [10, -18, 19.2, -8.4], h: 3.6, floor: m('vinyl', '#eee7d8'), wall: m('tile', '#fbf7ec'), dado: m('tile', '#d6a043'), dadoH: 0.9, base: null, ceil: m('acoustic', '#f7f3ea'), lamps: 'strip', glass: [{ side: 'w', a: 5.6, b: 9.0, y0: 1.0, y1: 2.6 }] },
  ], doors: [{ at: [0, 0], w: 2.8, h: 2.7, kind: 'slide' }, { at: [2.9, -7], w: 2.6, h: 2.8, kind: 'open' }, { at: [10, -10.6], w: 1.7, h: 2.5, kind: 'open' }] }],
  furnish: { shop: (K, R) => shop(K, R, place), hall: (K, R) => hall(K, R, place), qc },
  people: [
    { id: 'seller', role: 'seller', v: 3, room: 'shop', at: [-1.0, -5.3, PI], name: 'מוטל מהחנות', lines: ['מריר, חלב או לבן? אין תשובה לא נכונה. יש רק תשובה טעימה.', 'אנחנו מוכרים לפי משקל. את הטעימות לא שוקלים.'] },
    { id: 'master', role: 'cook', v: 4, room: 'hall', at: [CAST.x + 1.0, CAST.z - 1.1, PI], name: 'רב־שוקולטייר לוי', title: 'טועם רשמי', lines: ['שוקולד טוב עושה "קנאק" כששוברים אותו. שוקולד רע עושה "פלוף".', 'שלושים ואחת מעלות. לא שלושים, לא שלושים ושתיים. גם אני לא יודע למה.', 'שאלו אותי אם נמאס לי משוקולד. עוד לא סיימתי לבדוק.'] },
    { id: 'pack', role: 'worker', v: 4, room: 'hall', at: [0.9, -8.2, 0], name: 'ברק מהעטיפה', lines: ['אלף חפיסות ביום. בלילה אני חולם על נייר זהב.'] },
    { id: 'bean', role: 'worker', v: 7, room: 'hall', roam: [[6.2, -19.4, PI], [-4.6, -17.6, -PI / 2], [-11.6, -16.4, 0]], wait: [5, 10], extra: true },
    { id: 'check', role: 'doctor', v: 2, room: 'qc', at: [QC.x + 1.6, QC.z + 1.35, 0], name: 'ד״ר טעים', title: 'ביקורת איכות', lines: ['קוביה ירוקה זה לא פיסטוק. זה ברוקולי שהלך לאיבוד.', 'אני רופא של שוקולד. התרופה והמחלה זה אותו דבר.'] },
    { id: 'kid', role: 'boy', v: 7, room: 'shop', at: [3.0, -1.4, 0.8], name: 'נחי', lines: ['אם אני מסתכל על הקוביה הרבה זמן, היא אולי תרד אליי.'] },
  ],
  actions: [
    { id: 'buy', room: 'shop', at: [-1.0, -2.9], r: 1.6, text: 'לקנות שוקולד', run: (R) => R.menu('קוביה', [['חפיסת מריר', 16, 0], ['חפיסת חלב', 14, 1], ['קופסת מתנה', 45, 2]].map(([n, p, i]) => ({ label: `${n} · ₪${p}`, item: { name: n, price: p, note: ['קנאק מובטח', 'רך וקרמי', 'שישה עשר טעמים, סרט זהב'][i], art: i === 2 ? { kind: 'chocbox' } : { kind: 'chocwrap', c: WRAP[i][1], f: WRAP[i][2], t: ['מריר', 'חלב'][i] } }, run: () => { if (!R.pay(p, 'choco')) return; R.sfx('coin'); R.mem.bought = (R.mem.bought || 0) + 1; R.say('seller', i === 2 ? 'מתנה? יפה. או שהמתנה היא לך? גם יפה.' : 'ארוז. לא להשאיר ליד המנוע.'); } }))) },
    { id: 'cube', room: 'shop', at: [3.4, -3.9], r: 1.3, text: 'לסובב את הקוביה הענקית', run: (R) => { R.ch.cv = 8; R.sfx('whoosh', { volume: 0.3 }); R.say('kid', 'מהר יותר! אולי ייפול פירור!'); } },
    { id: 'cast', room: 'hall', at: [CAST.x, CAST.z + 1.25], r: 1.7, first: true, when: (R) => R.ch && !R.ch.job, text: 'לצקת חפיסה משלך', sub: 'צורה, מילוי ועטיפה', run: (R) => R.ch.pick() },
    { id: 'dip', room: 'hall', at: [FALL.x + 1.4, FALL.z + 3.1], r: 1.6, text: 'לטבול תות במפל', run: (R) => { R.sfx('plop', { volume: 0.6 }); R.mem.dip = (R.mem.dip || 0) + 1; R.ch.fast = 2; return R.mem.dip % 3 ? 'תות עם מעיל שוקולד. נעלם בביס אחד' : 'התות נפל פנימה. לוי: "עכשיו יש לנו טעם חדש"'; } },
    { id: 'mill', room: 'hall', at: [4.4, -18.9], r: 1.5, text: 'לשפוך פולי קקאו למטחנה', run: (R) => { R.ch.mv = 5; R.sfx('ratchet', { volume: 0.4 }); return 'הפולים נטחנים לאט. הריח ממלא את האולם'; } },
    { id: 'bin', room: 'qc', at: [QC.x + 0.2, QC.z - 4.0], r: 1.4, text: 'להציץ בארגז הפסולות', run: (R) => { R.sfx('place', { volume: 0.4 }); R.mem.bin = (R.mem.bin || 0) + 1; R.say('check', R.mem.bin % 2 ? 'אל תיגע! זו עם הברוקולי.' : 'טוב, אחת מותר. היא רק עקומה.'); } },
    { id: 'game', room: 'qc', at: [QC.x, QC.z + 1.5], r: 1.6, first: true, text: (R) => (R.ch.game ? 'עכשיו! להעיף אותה' : 'להתחיל ביקורת — 6 פגומות'), sub: (R) => (R.ch.game ? 'רק כשהירוקה מול הכפתור' : '₪10 לכל תפיסה'), run: (R) => R.ch.press() },
  ],
  start(R) {
    const hide = hider(R), P = R.props, S = (R.ch = { job: null, cv: 0.5, mv: 0.8, fast: 0, game: null, push: 0, bx: 0, hide, mp: 0, rush: 0, own: false }); const only = (s, f, w) => { for (let i = 0; i < 4; i++) { hide('my' + i, i !== s); hide('fil' + i, i !== f); } for (let i = 0; i < 3; i++) hide('wrap' + i, i !== w); };
    only(-1, -1, -1); hide('pour', true); hide('bad', true); S.only = only;
    S.pick = () => R.menu('באיזו צורה?', SHAPE.map(([n], s) => ({ label: n, item: { name: n, verb: 'לבחור', art: { kind: 'chocshape', s } }, run: () => R.after(0.05, () => R.menu('מה בפנים?', FILLS.map(([q, col], f) => ({ label: q, item: { name: q, verb: 'למלא', art: { kind: 'chocshape', s, c: col } }, run: () => R.after(0.05, () => R.menu('ובאיזה נייר?', WRAP.map(([u], w) => ({ label: u, item: { name: u, verb: 'לעטוף', art: { kind: 'chocwrap', c: WRAP[w][1], f: WRAP[w][2], t: `${SHAPE[s][0]}${f < 3 ? ' · ' + q : ''}` } }, run: () => S.make({ s, f, w }) })))) })))) })));
    S.make = (b) => { S.job = { t: 0, b, st: 0 }; only(-1, -1, -1); R.sfx('plop', { volume: 0.5 }); R.shot({ x: CAST.x + 1.0, y: 2.1, z: CAST.z + 1.9, fov: 42 }, { x: CAST.x - 0.1, y: 1.05, z: CAST.z }, 6.4, () => { S.job = null; R.mem.bar = b; R.mem.bars = (R.mem.bars || 0) + 1; R.redraw('chTv'); R.sfx('ding'); R.emit('choco:bar', b); R.say('master', b.f === 3 ? 'רק שוקולד. אדם שיודע מה הוא רוצה.' : `${SHAPE[b.s][0]} עם ${FILLS[b.f][0]}. קנאק! שמעת? זה הצליל.`, 5.5); }); };
    S.press = () => { if (!S.game) { S.game = { n: 0, hit: 0, miss: 0, log: [], x: -1, v: 1.7, live: false, wait: 0.8 }; R.say('check', 'שש פגומות בדרך. ירוקה מול הכפתור — ללחוץ!', 3); return; } const G = S.game; S.push = 0.45; R.sfx('clank', { volume: 0.4 }); if (G.live && !G.done && Math.abs(G.x) < 0.42) { G.done = true; G.hit++; G.log.push(1); G.off = 0; R.sfx('ding', { volume: 0.6 }); } };
    S.end = () => { const G = S.game; S.game = null; hide('bad', true); const pay = G.hit * 10; if (pay) R.earn(pay, 'qc'); R.mem.best = Math.max(R.mem.best || 0, G.hit); R.redraw('chTv'); R.redraw('qcTv'); R.say('check', G.hit >= 5 ? `${G.hit} מתוך 6! עין של אלוף. קח ${pay} שקל.` : G.hit ? `${G.hit} מתוך 6. קח ${pay} שקל, ותנוח קצת לעיניים.` : 'אפס. עכשיו מישהו בעיר יאכל ברוקולי. נסה שוב.', 6); };
  },
  step(R, dt) {
    const S = R.ch, P = R.props, t = R.t(); if (!S || !P.flow0) return;
    S.cv += (0.5 - S.cv) * Math.min(1, dt); P.cube.rotation.y += S.cv * dt; S.mv += (0.8 - S.mv) * Math.min(1, dt * 0.6); P.mill.rotation.y += S.mv * dt; S.fast = Math.max(0, S.fast - dt);
    S.ph = (S.ph || 0) + dt * (S.fast ? 9 : 3.2 + S.rush * 8); const f = S.ph; P.flow0.rotation.y = Math.sin(f) * 0.045; P.flow1.rotation.y = 0.0 - Math.sin(f + 1.3) * 0.045; P.flow0.position.y = Math.sin(f * 1.7) * 0.012; P.flow1.position.y = -P.flow0.position.y;
    S.mp += dt * 0.03 * (S.rush < 0 ? 0 : 1 + S.rush * 9); if (S.own !== S.ownWas) { S.ownWas = S.own; for (let i = 0; i < 9; i++) S.hide('mold' + i, S.own); } // rush — הקו שהשתגע (m46): 0 רגיל, 1 מטורף, ‎-1 עומד. own — המשימה מציירת את התבניות
    for (let i = 0; i < 9; i++) { const k = (S.mp + i / 9) % 1; P['mold' + i].position.set(lerp(-10.2, 2.2, k), 0.9, -9.6); } const near = (S.mp % (1 / 9)) * 9; if (!S.own) for (let i = 0; i < 4; i++) P['drip' + i].scale.y = near < 0.45 && S.rush >= 0 ? 1 : 0.02;
    const J = S.job; if (J) { J.t += dt; const q = J.t, b = J.b, my = P['my' + b.s], fl = P['fil' + b.f], wr = P['wrap' + b.w];
      const tilt = ease(clamp(q / 0.6)) * (1 - ease(clamp((q - 2.2) / 0.6))); P.pot.rotation.z = -tilt * 1.15; P.pot.position.set(CAST.x - 0.95 + tilt * 0.38, 1.35 + tilt * 0.12, CAST.z); S.hide('pour', !(q > 0.55 && q < 2.3)); if (q > 0.6 && J.st < 1) { J.st = 1; S.only(b.s, -1, -1); } my.scale.y = clamp((q - 0.6) / 1.6, 0.05, 1);
      if (q > 2.9 && J.st < 2) { J.st = 2; S.only(b.s, b.f, -1); R.sfx('pop', { volume: 0.5 }); } if (J.st === 2) fl.position.y = 1.1 + (1 - ease(clamp((q - 2.9) / 0.5))) * 0.5; if (q > 4.3 && J.st < 3) { J.st = 3; S.only(b.s, b.f, b.w); R.sfx('whoosh', { volume: 0.4 }); } if (J.st === 3) { const k = ease(clamp((q - 4.3) / 0.7)); wr.position.y = 0.99 + (1 - k) * 0.8; wr.rotation.y = (1 - k) * 1.6; } }
    // ביקורת: שמונה מקומות על המסוע; הפגומה מחליפה קוביה רגילה
    const G = S.game, v = G ? G.v : 0.5; S.bx = (S.bx + v * dt) % 1; for (let i = 0; i < 7; i++) P['good' + i].position.set(QC.x - 3.5 + i + S.bx, 0.92, QC.z); S.push = Math.max(0, S.push - dt); P.pusher.position.z = QC.z - 0.75 + Math.sin(clamp(S.push / 0.45) * PI) * 0.55;
    if (G) { if (!G.live) { if ((G.wait -= dt) <= 0 && G.n < 6) { G.live = true; G.done = false; G.n++; G.x = -3.0; S.hide('bad', false); P.bad.rotation.y = 0; } else if (G.wait <= 0) S.end(); } else { if (G.done) { G.off += dt; P.bad.position.set(QC.x + G.x, 0.92 + G.off * 1.2 - G.off * G.off * 3.2, QC.z - 0.1 + G.off * 2.6); P.bad.rotation.y += dt * 9; if (G.off > 0.7) { G.live = false; S.hide('bad', true); G.wait = 0.4 + (G.n % 3) * 0.35; G.v += 0.28; } } else { G.x += G.v * dt; P.bad.position.set(QC.x + G.x, 0.925, QC.z); for (let i = 0; i < 7; i++) S.hide('good' + i, Math.abs(P['good' + i].position.x - P.bad.position.x) < 0.5); if (G.x > 3) { G.live = false; G.miss++; G.log.push(0); R.sfx('pop', { volume: 0.4 }); S.hide('bad', true); G.wait = 0.4 + (G.n % 3) * 0.35; } } } if (!G.live) for (let i = 0; i < 7; i++) S.hide('good' + i, false); }
  },
});
function wrapArt(g, x, y, w, h, b) { const [, c, f] = WRAP[b.w] || WRAP[0]; g.fillStyle = c; g.fillRect(x, y, w, h); g.fillStyle = '#d6a043'; g.fillRect(x - w * 0.04, y + h * 0.06, w * 0.05, h * 0.88); g.fillRect(x + w * 0.99, y + h * 0.06, w * 0.05, h * 0.88); g.fillStyle = f; g.fillRect(x + w * 0.08, y + h * 0.16, w * 0.84, h * 0.06); g.fillRect(x + w * 0.08, y + h * 0.78, w * 0.84, h * 0.06); txt(g, 'קוביה', x + w / 2, y + h * 0.45, h * 0.36, f, 'center', 900); txt(g, `${SHAPE[b.s][0]}${b.f != null && b.f < 3 ? ' · ' + FILLS[b.f][0] : ''}`, x + w / 2, y + h * 0.68, h * 0.13, f, 'center', 700, w * 0.8); }
