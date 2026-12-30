// קפה הנהגים: דיינר של דרך — רצפת שחמט עם כביש מצויר מהדלת לדלפק, דלפק נירוסטה ארוך ושרפרפים, תאי ישיבה אדומים,
// קיר לוחיות רישוי, מפת כבישים ענקית, תמרורים ורמזור, מכונת קפה גדולה ומתלה תרמוסים.
import { text, rr } from '../labels.js';
import { stool, strip } from './food_parts.js';
import { disc, ring } from './shapes_r1.js';
import { booth, plate } from './shapes_sit.js';
import { takeBox, paperBag, barBox } from './shapes_stock.js';

const RED = '#b3231f', CREAM = '#efe6d4', STEEL = '#c3cad0';

const SIGNS = [ // תמרורים: ציור ב-120×120, שקוף מסביב
  (g) => { g.fillStyle = '#c81f1f'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; g.lineTo(60 + Math.cos(a) * 58, 60 + Math.sin(a) * 58); } g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); for (let i = 0; i < 9; i++) { const a = Math.PI / 8 + i * Math.PI / 4; g.lineTo(60 + Math.cos(a) * 50, 60 + Math.sin(a) * 50); } g.stroke(); text(g, 'עצור', 60, 62, 86, 38, '#ffffff', 'center', 900); },
  (g) => { g.fillStyle = '#c81f1f'; g.beginPath(); g.moveTo(60, 4); g.lineTo(118, 108); g.lineTo(2, 108); g.fill(); g.fillStyle = '#fdf6e0'; g.beginPath(); g.moveTo(60, 28); g.lineTo(98, 97); g.lineTo(22, 97); g.fill(); g.strokeStyle = '#17191c'; g.lineWidth = 9; g.beginPath(); g.moveTo(52, 94); g.bezierCurveTo(50, 76, 76, 72, 62, 48); g.stroke(); },
  (g) => { g.fillStyle = '#c81f1f'; g.beginPath(); g.arc(60, 60, 57, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(60, 60, 43, 0, 7); g.fill(); text(g, '90', 60, 63, 70, 58, '#17191c', 'center', 900); },
  (g) => { g.fillStyle = '#1f5fae'; rr(g, 6, 6, 108, 108, 10); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(34, 50); g.lineTo(82, 50); g.lineTo(76, 90); g.lineTo(40, 90); g.fill(); g.lineWidth = 7; g.beginPath(); g.arc(84, 65, 11, -1.4, 1.5); g.stroke(); g.fillRect(30, 94, 56, 6); g.lineWidth = 5; for (const x of [48, 66]) { g.beginPath(); g.moveTo(x, 42); g.quadraticCurveTo(x + 9, 34, x, 24); g.stroke(); } },
];
function roadMap(g, w, h) {
  g.fillStyle = '#dfe3bf'; g.fillRect(0, 0, w, h); g.fillStyle = '#8fc4d8'; g.beginPath(); g.moveTo(0, 0); g.lineTo(96, 0); g.bezierCurveTo(130, 90, 60, 150, 104, 230); g.bezierCurveTo(130, 290, 80, 330, 110, h); g.lineTo(0, h); g.fill();
  g.fillStyle = '#b9cf94'; for (const [x, y, a, b] of [[330, 70, 90, 46], [430, 270, 70, 54], [210, 300, 60, 34]]) { g.beginPath(); g.ellipse(x, y, a, b, 0.4, 0, 7); g.fill(); } g.fillStyle = '#e8d6a4'; g.beginPath(); g.ellipse(400, 170, 74, 34, -0.3, 0, 7); g.fill();
  const road = (pts, c, lw) => { for (const [cc, l] of [['#7a5a2a', lw + 5], [c, lw]]) { g.strokeStyle = cc; g.lineWidth = l; g.lineJoin = g.lineCap = 'round'; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); } };
  road([[170, 70], [300, 120], [390, 100], [480, 150]], '#f4e08a', 7); road([[150, 210], [260, 230], [330, 300], [470, 320]], '#f4e08a', 7); road([[300, 120], [290, 230], [250, 350]], '#f4e08a', 7); road([[390, 100], [400, 210], [330, 300]], '#ffffff', 6);
  road([[150, 0], [170, 70], [150, 210], [185, 300], [170, h]], '#e2492f', 13);
  for (const [x, y, n] of [[170, 70, '2'], [185, 300, '4'], [345, 110, '65'], [290, 180, '70']]) { g.fillStyle = '#1f5fae'; rr(g, x - 17, y - 13, 34, 26, 5); g.fill(); text(g, n, x, y + 1, 30, 20, '#fff', 'center', 900); }
  for (const [x, y, n, s] of [[150, 210, 'טורבו סיטי', 30], [480, 150, 'ההרים', 22], [470, 322, 'הכפר', 22], [250, 350, 'הנמל', 22]]) { g.fillStyle = '#17191c'; g.beginPath(); g.arc(x, y, s > 25 ? 11 : 7, 0, 7); g.fill(); text(g, n, Math.min(x + (s > 25 ? 95 : 0), w - 50), y + (s > 25 ? 4 : -22), 150, s, '#2a2018', 'center', 900); }
  g.fillStyle = '#c81f1f'; g.beginPath(); g.arc(290, 230, 13, 0, 7); g.fill(); g.beginPath(); g.moveTo(279, 236); g.lineTo(301, 236); g.lineTo(290, 256); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(290, 229, 5, 0, 7); g.fill(); text(g, 'אתם כאן', 345, 226, 90, 22, '#c81f1f', 'center', 900);
  g.fillStyle = RED; g.fillRect(0, 0, w, 40); text(g, 'מפת הדרכים', w / 2, 21, w - 40, 32, '#fff', 'center', 900);
}
export default {
  id: 'diner', W: 10, D: 9.6, H: 3.5,
  floor: ['#ddd6c8', 14, 5], wall: '#e6dcc6', wains: { h: 1.12, c: '#b9d3cd', k: 11 }, back: '#8fb5b0', backK: 11, ceil: '#dcd8ce', trim: '#2a2d31', frame: '#c3cad0',
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: -1.0, z: 5.2, yaw: Math.PI * 0.62, pitch: 0 }, { name: 'c', x: 0.5, z: 4.4, yaw: Math.PI * 1.4, pitch: -0.02 }],
  build(K, o) {
    const { S, COL, geo, labels } = K, W = K.W, D = K.D, H = K.H, w = W / 2, cz = D - 2.35, LC = [1, 0.92, 0.78];
    // ---- כביש מצויר מהדלת אל הדלפק
    K.floor(-0.82, 1.25, 0.82, cz - 0.95, '#4a4d52', S.carpet, 0, H, 0.01); for (const s of [-1, 1]) K.floor(s * 0.72 - 0.035, 1.25, s * 0.72 + 0.035, cz - 0.95, '#f0c52e', S.carpet, 0, H, 0.014); for (let z = 1.5; z < cz - 1.2; z += 0.85) K.floor(-0.045, z, 0.045, z + 0.48, '#f4f1e8', S.carpet, 0, H, 0.014);
    // ---- פסי אדום וניאון סביב החדר
    for (const s of [-1, 1]) { geo.box(s * (w - 0.02) - 0.02, 1.12, 0, s * (w - 0.02) + 0.02, 1.3, D, RED, S.gloss, { skip: 'k' }); geo.box(s * (w - 0.03) - 0.03, 1.3, 0, s * (w - 0.03) + 0.03, 1.34, D, COL.chrome, S.chrome, { skip: 'k' }); geo.box(s * (w - 0.05) - 0.02, H - 0.26, 0.1, s * (w - 0.05) + 0.02, H - 0.22, D - 0.1, '#ff5a48', S.glow, { e: 120 }); }
    // ---- הדלפק הארוך: נירוסטה בצלעות, משטח אדום, שרפרפים
    const CW = 7.2; K.at(0, cz, 0, () => {
      K.counter(CW, { d: 0.78, h: 1.04, c: STEEL, k: S.metal, top: RED, topK: S.gloss, till: 0.62, wx: -0.1, led: 0, r: 3.4 }); geo.box(-CW / 2 - 0.06, 1.035, -0.47, CW / 2 + 0.06, 1.06, -0.45, COL.chrome, S.chrome);
      for (let i = 0; i <= 26; i++) { const x = -CW / 2 + CW * i / 26; geo.box(x - 0.022, 0.12, -0.415, x + 0.022, 0.98, -0.39, '#eef2f4', S.chrome, { skip: 'ktb' }); } geo.box(-CW / 2, 0.44, -0.425, CW / 2, 0.62, -0.41, RED, S.gloss, { skip: 'k' }); geo.rod([-CW / 2, 0.2, -0.56], [CW / 2, 0.2, -0.56], 0.028, COL.chrome, S.chrome, { seg: 6 });
      for (const x of [-3.2, -2.45, -1.7, 1.7, 2.45, 3.2]) { stool(K, x, -0.92, 0, RED, { h: 0.78 }); K.solid(x - 0.14, -1.06, x + 0.14, -0.78, 0.7); }
      // על הדלפק: כיפת עוגה, מפיות, קטשופ וחרדל, צלחות
      const y = 1.09; geo.cyl(-1.35, y, 0, 0.07, 0.1, COL.chrome, S.chrome, { seg: 8, caps: '' }); geo.cyl(-1.35, y + 0.1, 0, 0.22, 0.02, COL.chrome, S.chrome, { seg: 12 }); geo.cyl(-1.35, y + 0.12, 0, 0.17, 0.12, '#8a4a22', S.plain, { seg: 12, top: '#f3e4c0' }); for (let i = 0; i < 6; i++) geo.ball(-1.35 + Math.cos(i * 1.05) * 0.12, y + 0.26, Math.sin(i * 1.05) * 0.12, 0.028, '#c81f1f', S.gloss, { seg: 5, rings: 3 });
      for (const x of [-2.45, 2.3]) { geo.box(x - 0.09, y, -0.1, x + 0.09, y + 0.15, 0.06, COL.chrome, S.chrome); geo.box(x - 0.06, y + 0.04, -0.106, x + 0.06, y + 0.12, -0.1, '#ffffff', S.plain, { skip: 'k' }); for (const [dx, c] of [[0.19, '#c81f1f'], [0.29, '#f0b81e']]) { geo.cyl(x + dx, y, -0.02, 0.035, 0.13, c, S.gloss, { seg: 7, caps: '' }); geo.cyl(x + dx, y + 0.13, -0.02, 0.035, 0.07, c, S.gloss, { seg: 7, r2: 0.008, caps: '' }); } }
      plate(K, -3.2, y, -0.12, '#c8702f', 0.14); plate(K, 1.72, y, -0.12, '#e0a94e', 0.14); geo.cyl(3.15, y, -0.12, 0.04, 0.1, '#ffffff', S.gloss, { seg: 8, top: '#3b2015' }); geo.cyl(-2.9, y, -0.12, 0.04, 0.1, '#ffffff', S.gloss, { seg: 8, top: '#3b2015' });
    });
    // לקחת לדרך: ארוחה ארוזה, מארז מים וחטיפי אנרגיה (התפריט)
    K.at(0, cz, 0, () => { const y = 1.09; takeBox(K, -0.88, y, -0.05, 0.3, 0.1, 0.22, '#c99a62', RED, '#e8a83a'); takeBox(K, -0.87, y + 0.1, -0.04, 0.29, 0.1, 0.21, '#c99a62', RED, '#6fa83a'); paperBag(K, -0.55, y, 0, 0.21, 0.27, '#d2ab74', RED); barBox(K, -0.2, y, -0.1, 0.34); K.row('@water6', 1.02, 1.54, y, -0.1, { sc: 0.95 }); });
    // ---- הקיר האחורי: משטח נירוסטה, מכונת קפה ענקית, תרמוסים, שלט, תפריט, רמזור
    K.back(0, () => { geo.box(-4.6, 0, -0.62, 4.6, 0.9, 0, STEEL, S.metal); geo.box(-4.64, 0.9, -0.66, 4.64, 0.95, 0, COL.chrome, S.chrome); K.solid(-4.6, -0.64, 4.6, 0, 1); for (let i = 0; i < 6; i++) geo.box(-4.4 + i * 1.5, 0.74, -0.65, -3.4 + i * 1.5, 0.77, -0.62, '#5a6167', S.metal, { skip: 'k' }); });
    K.back(2.05, () => { // המכונה: שני דוודים, לוח אדום, שעון לחץ, ידיות וקנקנים
      const y = 0.95; geo.box(-0.95, y, -0.55, 0.95, y + 0.1, -0.05, '#3a3f44', S.metal); geo.box(-0.95, y + 0.34, -0.55, 0.95, y + 0.62, -0.05, RED, S.gloss); geo.box(-0.95, y + 0.1, -0.24, 0.95, y + 0.34, -0.05, COL.chrome, S.chrome); geo.box(-0.97, y + 0.46, -0.56, 0.97, y + 0.5, -0.54, COL.chrome, S.chrome);
      for (const s of [-1, 1]) { geo.box(s * 0.97 - 0.03, y, -0.57, s * 0.97 + 0.03, y + 0.64, -0.03, COL.chrome, S.chrome); geo.cyl(s * 0.5, y + 0.62, -0.3, 0.24, 0.52, COL.chrome, S.chrome, { seg: 14, caps: '' }); for (const t of [0.66, 1.06]) geo.cyl(s * 0.5, y + t, -0.3, 0.255, 0.05, '#c79a45', S.metal, { seg: 14, caps: '' }); geo.ball(s * 0.5, y + 1.14, -0.3, 0.24, COL.chrome, S.chrome, { seg: 12, rings: 4, half: true, sy: 0.7 }); geo.ball(s * 0.5, y + 1.34, -0.3, 0.05, '#17191c', S.gloss, { seg: 6, rings: 3 }); }
      disc(K, 0, y + 0.82, -0.32, 0.16, '#c79a45', S.metal, { seg: 14 }); disc(K, 0, y + 0.82, -0.33, 0.13, '#fdf8ea', S.plain, { seg: 14 }); geo.rod([0, y + 0.82, -0.34], [0.08, y + 0.89, -0.34], 0.01, RED, S.plain, { seg: 3 }); geo.box(-0.03, y + 0.62, -0.33, 0.03, y + 0.7, -0.27, COL.chrome, S.chrome);
      for (const x of [-0.6, 0, 0.6]) { geo.rod([x, y + 0.4, -0.55], [x, y + 0.36, -0.74], 0.025, '#17191c', S.gloss, { seg: 5 }); geo.cyl(x, y + 0.1, -0.42, 0.1, 0.14, '#3b2015', S.gloss, { seg: 9, r2: 0.075 }); geo.box(x - 0.02, y + 0.12, -0.6, x + 0.02, y + 0.22, -0.5, '#e8662a', S.gloss); }
      K.light(0, -1.0, 1.4, 0.7, LC);
    });
    K.back(-2.1, () => { // מתלה תרמוסים: שלושה מדפי רשת
      const C = ['#c8392b', '#2f6fb0', '#2f8f57', '#e0a020', '#23262b', '#d8dde2']; for (const x of [-1.15, 1.15]) geo.box(x - 0.025, 0.95, -0.36, x + 0.025, 2.42, -0.02, '#23262b', S.metal);
      [1.02, 1.5, 1.98].forEach((y, j) => { geo.box(-1.15, y - 0.03, -0.36, 1.15, y, -0.02, '#5a6167', S.metal); geo.rod([-1.15, y + 0.1, -0.36], [1.15, y + 0.1, -0.36], 0.012, COL.chrome, S.chrome, { seg: 3 }); for (let i = 0; i < 7; i++) { const x = -0.96 + i * 0.32, c = C[(i * 2 + j) % 6]; geo.cyl(x, y, -0.2, 0.075, 0.24, c, S.gloss, { seg: 8, caps: '' }); geo.cyl(x, y + 0.24, -0.2, 0.075, 0.03, COL.chrome, S.chrome, { seg: 8, r2: 0.058, caps: '' }); geo.cyl(x, y + 0.27, -0.2, 0.058, 0.09, i % 2 ? '#17191c' : COL.chrome, S.gloss, { seg: 8 }); } });
      K.light(0, -0.8, 1.3, 0.65, LC);
    });
    K.back(0, () => { const q = labels.ratio(o.logo), lw = 4.3, lh = lw / q, y = 2.58; geo.box(-lw / 2 - 0.12, y - 0.1, -0.14, lw / 2 + 0.12, y + lh + 0.08, 0, '#23262b', S.gloss); K.sign(o.logo, 0, y - 0.01, -0.15, lw, lh, 0.8); for (const yy of [y - 0.1, y + lh + 0.06]) K.led(-lw / 2 - 0.12, yy, -0.16, lw / 2 + 0.12, '#ffcf4a', 1); for (const s of [-1, 1]) geo.box(s * (lw / 2 + 0.11) - 0.014, y - 0.1, -0.17, s * (lw / 2 + 0.11) + 0.014, y + lh + 0.08, -0.14, '#ffcf4a', S.glow, { e: 255 }); K.light(0, -0.9, 1.6, 0.5, LC); });
    K.back(4.02, () => { geo.box(-0.75, 1.3, -0.06, 0.75, 2.62, 0, COL.chrome, S.metal); K.sign(o.menu, 0, 1.35, -0.07, 1.42, 1.22, 0.5); });
    K.back(-4.2, () => { geo.box(-0.2, 1.5, -0.24, 0.2, 2.7, 0, '#23262b', S.gloss); [['#ff4a36', 2.48], ['#ffc02e', 2.1], ['#4fe07a', 1.72]].forEach(([c, y]) => { disc(K, 0, y, -0.25, 0.14, c, S.glow, { seg: 12, e: 130 }); geo.box(-0.17, y + 0.12, -0.36, 0.17, y + 0.15, -0.24, '#17191c', S.gloss); }); });
    // ---- תאי הישיבה האדומים (ימין המסך)
    for (let i = 0, z = 1.55; i < 2; i++, z += 2.35) {
      const x = -w + 0.86; K.at(x, z, Math.PI, () => booth(K, 1.5, RED, CREAM)); K.at(x, z + 1.78, 0, () => booth(K, 1.5, RED, CREAM));
      K.at(x, z + 0.89, 0, () => { geo.box(-0.72, 0.73, -0.36, 0.72, 0.78, 0.36, '#f4f0e6', S.gloss); geo.box(-0.73, 0.735, -0.375, 0.73, 0.775, 0.375, COL.chrome, S.chrome, { skip: 'tb' }); geo.cyl(0, 0, 0, 0.05, 0.73, COL.chrome, S.chrome, { seg: 7, caps: '' }); geo.cyl(0, 0, 0, 0.24, 0.04, COL.chrome, S.chrome, { seg: 9 }); K.solid(-0.72, -0.34, 0.72, 0.34, 0.75); plate(K, -0.34, 0.78, 0.14, '#c8702f'); plate(K, 0.36, 0.78, -0.12, '#e0a94e'); geo.cyl(-0.55, 0.78, 0, 0.035, 0.14, '#c81f1f', S.gloss, { seg: 6, r2: 0.012 }); geo.cyl(0.1, 0.78, 0.18, 0.04, 0.09, '#ffffff', S.gloss, { seg: 7, top: '#3b2015' }); });
      K.pendant(x + 0.1, z + 0.89, 2.1, { style: 'cone', color: RED, r: 0.24, lr: 1.8, i: 1.0, c: [1, 0.86, 0.62] });
    }
    // ---- מפת הכבישים (שמאל המסך), ולפניה שולחנות כרום
    K.label('diner_map', 508, 372, roadMap); K.right(4.35, () => { geo.box(-1.36, 1.36, -0.06, 1.36, 3.26, 0, '#6b4426', S.wood, { skip: 'k' }); K.sign('diner_map', 0, 1.41, -0.07, 2.62, 1.8, 0.45); strip(K, 0, -0.6, 1.3, 0.6, LC, 1.6, 0); });
    // לוחיות רישוי מעל התאים
    K.label('diner_plates', 508, 236, (g, a) => { const N = ['12-345-67', '770-18-613', '48-120-36', '26-770-11', '90-613-05', '318-40-226', '55-018-72', '64-331-80', '83-512-94', '200-15-770', '37-904-62', '71-226-48'], C = ['#f2c21c', '#f2c21c', '#f4f1e8', '#f2c21c', '#3f8f57', '#f2c21c', '#f2c21c', '#2f6fb0', '#f2c21c', '#f4f1e8', '#f2c21c', '#f2c21c']; N.forEach((n, i) => { g.save(); g.translate(86 + (i % 3) * 168, 31 + Math.floor(i / 3) * 58); g.rotate(((i * 7) % 5 - 2) * 0.022); const c = C[i], f = c === '#3f8f57' || c === '#2f6fb0' ? '#fff' : '#17191c'; g.fillStyle = c; rr(g, -76, -24, 152, 48, 7); g.fill(); g.strokeStyle = f; g.lineWidth = 3; rr(g, -73, -21, 146, 42, 5); g.stroke(); g.fillStyle = '#1f4fa0'; g.fillRect(-72, -20, 15, 40); g.fillStyle = f; g.font = '800 28px Rubik,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr'; g.fillText(n, 8, 2); g.restore(); }); void a; });
    K.left(4.35, () => { K.sign('diner_plates', 0, 1.62, -0.03, 3.2, 1.48, 0.35); strip(K, 0, -0.6, 1.2, 0.5, LC, 2.4, 0); });
    const T = { c: '#f4f0e6', k: S.gloss, r: 0.46, chair: RED, chairK: S.gloss, foodC: '#c8702f' }; K.at(3.35, 2.75, 0, () => K.cafeTable({ ...T, n: 4, rot: 0.78 })); K.at(3.45, 5.15, 0, () => K.cafeTable({ ...T, n: 3, rot: 0.3 }));
    // ---- תמרורים אמיתיים על עמודים ליד הדלפק ובכניסה
    for (const j of [0, 1]) K.label('diner_signs' + j, 216, 108, (g) => [0, 1].forEach((i) => { g.save(); g.scale(0.9, 0.9); g.translate(i * 120, 0); SIGNS[j * 2 + i](g); g.restore(); })); // שני זוגות: נכנסים לשאריות של שורות השלט והפתיח באטלס
    const sg = (i, x, y, z, s) => { const uv = labels.uv('diner_signs' + (i >> 1)); if (!uv) return; const du = (uv[2] - uv[0]) / 2; K.panel(x, y, z, s, s, '#ffffff', S.sign, { uv: [uv[0] + du * (i % 2), uv[1], uv[0] + du * (i % 2 + 1), uv[3]], e: 90 }); };
    const post = (x, z, r, list) => K.at(x, z, r, () => { geo.cyl(0, 0, 0, 0.2, 0.06, '#5a6167', S.metal, { seg: 9 }); geo.cyl(0, 0, 0, 0.03, 2.75, '#aab2b9', S.metal, { seg: 6 }); list.forEach(([i, y]) => sg(i, 0, y, -0.045, 0.66)); K.solid(-0.12, -0.12, 0.12, 0.12, 1); });
    post(w - 0.45, 6.55, Math.PI * 0.2, [[0, 2.05], [2, 1.35]]); post(-w + 0.42, 6.05, -Math.PI * 0.2, [[1, 2.05], [3, 1.35]]);
    // הגה משאית על הקיר
    K.right(1.75, () => { ring(K, 0, 2.2, -0.12, 0.4, 0.035, '#17191c', S.gloss, { seg: 16, tube: 4 }); disc(K, 0, 2.2, -0.13, 0.12, COL.chrome, S.chrome, { seg: 10 }); for (const a of [0.5, 2.64, 4.71]) geo.rod([0, 2.2, -0.12], [Math.cos(a) * 0.4, 2.2 + Math.sin(a) * 0.4, -0.12], 0.025, COL.chrome, S.chrome, { seg: 4 }); });
    // ---- תאורה: פנסי תקרה עגולים ומילוי
    for (const x of [-1.9, 1.9]) for (const z of [2.2, 4.8]) K.lampPanel(x, z, 0.9, 0.9, { r: 2.3, i: 0.72, c: LC, frame: COL.chrome }); for (const x of [-3, -1, 1, 3]) K.pendant(x, cz - 0.05, 2.35, { style: 'dome', color: RED, r: 0.24, lr: 1.7, i: 0.85, c: LC });
    for (const x of [-3.2, 0, 3.2]) { K.light(x, cz + 1.1, 1.8, 0.5, LC); K.light(x, 1.4, 1.9, 0.35, LC); }
    K.person(-0.35, cz - 1.5, { yaw: Math.PI, kind: 'queue', act: 'wait' });
  },
};
