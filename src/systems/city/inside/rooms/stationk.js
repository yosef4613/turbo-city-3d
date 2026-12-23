// קיוסק התחנה — צר ועמוס: ביתן עיתונים וחטיפים עם גגון, לוח רכבות דולק, שעון תחנה גדול, חלון אל הרציף עם רכבת, מכונת כרטיסים, מקרר שתייה וספסל המתנה.
import { text } from '../labels.js';
import { ring, disc } from './shapes_r1.js';
import { fill, plaque } from './shapes_food.js';

const BLUE = '#1f4fa0', YEL = '#ffc928', GREEN = '#1d5a4c';
export default {
  id: 'stationk', W: 6.4, D: 7.6, H: 3.5,
  floor: ['#b9bcc0', 11, 40], wall: '#f4f3ec', wallK: 11, back: '#f4f3ec', backK: 11, wains: { h: 1.05, c: GREEN, k: 11 }, ceil: '#e9ecee', trim: '#153f35', frame: BLUE,
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: 0 }, { name: 'b', x: 0.45, z: 3.3, yaw: Math.PI * 0.8, pitch: -0.03 }],
  build(K, o) {
    const { S, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2;
    fill(K, 0.26, [1, 0.96, 0.88]);
    // פס כחול־צהוב לאורך הקירות, ופס אזהרה צהוב מחוספס על הרצפה — כמו ברציף
    for (const s of [-1, 1]) { geo.box(s * w - 0.03, 1.1, 0, s * w + 0.03, 1.2, D, YEL, S.gloss); geo.box(s * w - 0.03, 2.98, 0, s * w + 0.03, 3.14, D, BLUE, S.gloss); }
    for (const s of [-1, 1]) K.floor(s * 1.12 - 0.14, 1.3, s * 1.12 + 0.14, D - 2.6, '#f2c21e', S.tile, 10, H, 0.008);
    // ---- הביתן: עמודים, גגון עם השלט, דלפק עטוף עיתונים
    const cz = D - 2.2, cw = 3.3;
    K.at(0, cz, 0, () => {
      K.counter(cw, { d: 0.62, c: BLUE, k: S.gloss, top: '#e9ecee', till: 0.98, wx: 0.05, led: 0 });
      // מתקן העיתונים בחזית: שלוש מדרגות
      for (let i = 0; i < 3; i++) { const y = 0.1 + i * 0.3, z = -0.66 + i * 0.1; geo.box(-cw / 2, y - 0.05, z, cw / 2, y, -0.31, '#c9ced3', S.metal); K.row('press', -cw / 2 + 0.04, cw / 2 - 0.04, y, z + 0.02, { sc: 0.86, deep: 0, u: i * 0.21 }); geo.box(-cw / 2, y, z - 0.012, cw / 2, y + 0.06, z, YEL, S.gloss, { skip: 'k' }); }
      for (const s of [-1, 1]) geo.box(s * cw / 2 - 0.02, 0, -0.68, s * cw / 2 + 0.02, 1.0, -0.3, BLUE, S.gloss); K.solid(-cw / 2, -0.7, cw / 2, -0.3, 1);
      // על הדלפק: ממתקים וחטיפים משני הצדדים, המוכר באמצע
      for (const [a, b, n] of [[-1.62, -0.55, 0], [0.5, 0.82, 1]]) { geo.box(a, 1.07, -0.2, b, 1.13, 0.24, '#c9ced3', S.metal); K.row(n ? 'candy' : ['candy', 'snacks'], a + 0.02, b - 0.02, 1.13, -0.17, { sc: 0.72 }); if (!n) { geo.box(a, 1.13, 0.02, b, 1.34, 0.24, '#c9ced3', S.metal); K.row(['snacks', 'candy'], a + 0.02, b - 0.02, 1.34, 0.05, { sc: 0.72 }); } }
      for (const s of [-1, 1]) { geo.box(s * (cw / 2 + 0.08) - 0.08, 0, -0.42, s * (cw / 2 + 0.08) + 0.08, 2.4, 0.34, BLUE, S.gloss); geo.box(s * (cw / 2 + 0.08) - 0.03, 0.2, -0.43, s * (cw / 2 + 0.08) + 0.03, 2.3, -0.42, YEL, S.gloss, { skip: 'k' }); }
      // הגגון והשלט המואר; שקיות חטיפים תלויות מתחתיו
      geo.box(-cw / 2 - 0.3, 2.28, -0.72, cw / 2 + 0.3, 2.98, 0.36, BLUE, S.gloss, { aoB: 0.95 }); geo.box(-cw / 2 - 0.32, 2.22, -0.74, cw / 2 + 0.32, 2.3, 0.38, YEL, S.gloss, { skip: '' }); geo.box(-cw / 2 - 0.32, 2.96, -0.74, cw / 2 + 0.32, 3.02, 0.38, YEL, S.gloss);
      const q = K.labels.ratio(o.logo), lh = 0.56; K.sign(o.logo, 0, 2.35, -0.73, Math.min(3.3, lh * q), lh, 0.9);
      for (const [a, b] of [[-1.6, -0.72], [0.62, 1.6]]) K.row('snacks', a, b, 1.86, -0.5, { sc: 0.98 });
      K.led(-cw / 2, 2.19, -0.6, cw / 2, '#fff1d0', 1); K.light(0, -1.0, 1.5, 0.8, [1, 0.94, 0.8]); K.light(0, 0.6, 1.4, 0.7, [1, 0.92, 0.74]);
    });
    K.back(0, () => K.shelf(cw, ['paper', 'cases', 'coffee', 'candy', 'juice'], { h: 2.3, n: 5, d: 0.36, c: '#dfe4e7', k: S.metal, backC: '#b9c6d8', price: YEL, led: '#fff1d0' }));
    // ---- לוח הרכבות: תלוי מהתקרה, פונה אל הדלת
    K.label('st_board', 508, 300, (g, a, b) => {
      g.fillStyle = '#0c0f13'; g.fillRect(0, 0, a, b); g.fillStyle = BLUE; g.fillRect(0, 0, a, 58); text(g, 'רכבות יוצאות', a - 16, 31, 300, 40, '#ffffff', 'right', 900); text(g, 'רציף', 96, 31, 90, 30, YEL, 'center', 800);
      const T = [['12:04', 'שדה התעופה', '2', 1], ['12:11', 'הנמל', '1'], ['12:19', 'העיר העתיקה', '2'], ['12:26', 'הקניון', '1'], ['12:34', 'הפרברים', '2']];
      T.forEach(([t, n, p, now], i) => { const y = 84 + i * 47; if (now) { g.fillStyle = '#2a2208'; g.fillRect(4, y - 23, a - 8, 46); } const c = now ? '#8dff7a' : '#ffb52e'; text(g, t, a - 18, y, 120, 40, c, 'right', 800); text(g, n, a - 142, y, 240, 38, c, 'right', 700); text(g, p, 96, y, 60, 40, c, 'center', 800); if (now) { g.fillStyle = '#8dff7a'; g.beginPath(); g.arc(28, y, 11, 0, 7); g.fill(); } });
    });
    K.at(1.92, 3.65, 0, () => { geo.box(-0.98, 1.98, -0.02, 0.98, 3.12, 0.14, '#20262d', S.gloss, { skip: '' }); K.sign('st_board', 0, 2.03, -0.03, 1.86, 1.04, 1); for (const s of [-0.7, 0.7]) geo.rod([s, 3.1, 0.06], [s, H, 0.06], 0.025, '#20262d', S.metal, { seg: 4 }); K.light(0, -0.6, 1.1, 0.3, [1, 0.78, 0.4]); });
    // ---- שעון התחנה: שתי פנים, מסגרת כחולה, תלוי מהתקרה
    const face2 = () => { disc(K, 0, 0, -0.07, 0.44, '#fffdf2', S.glow, { seg: 20, e: 60 }); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r0 = i % 3 ? 0.36 : 0.31; geo.rod([Math.sin(a) * r0, Math.cos(a) * r0, -0.08], [Math.sin(a) * 0.41, Math.cos(a) * 0.41, -0.08], i % 3 ? 0.012 : 0.02, '#17191c', S.plain, { seg: 3 }); } ring(K, 0, 0, -0.04, 0.46, 0.05, BLUE, S.gloss, { seg: 18, tube: 4 });
      geo.rod([0, 0, -0.095], [-0.1, 0.315, -0.095], 0.018, '#17191c', S.plain, { seg: 3 }); geo.rod([0, 0, -0.095], [-0.008, 0.23, -0.095], 0.026, '#17191c', S.plain, { seg: 3 }); geo.rod([0, -0.08, -0.105], [0.27, 0.2, -0.105], 0.009, '#d2281e', S.gloss, { seg: 3 }); };
    K.at(-1.85, 3.65, 0, () => { K.at(0, 0, 0, face2, 2.55); K.at(0, 0, Math.PI, () => disc(K, 0, 2.55, -0.05, 0.46, '#fffdf2', S.glow, { seg: 18, e: 50 })); geo.box(-0.045, 3.0, -0.045, 0.045, H, 0.045, BLUE, S.metal); });
    // ---- החלון אל הרציף (משמאל במסך): רכבת עומדת עם חלונות דולקים
    plaque(K, 'st_plat', 250, 72, BLUE, '#ffffff', 'רציף 2', { rim: YEL, lw: 6 });
    K.right(2.95, () => {
      const L = 3.1, y0 = 1.28, y1 = 2.6; K.panel(0, y0, -0.012, L, y1 - y0, '#b4d8ee', S.out, { e: 12 }); K.panel(0, y0, -0.016, L, 0.24, '#a4a9ae', S.out, { e: 20 }); K.panel(0, y0 + 0.2, -0.018, L, 0.05, YEL, S.out, { e: 30 });
      K.panel(-0.15, y0 + 0.3, -0.02, L - 0.3, 0.82, '#f4f7f9', S.out, { e: 40 }); K.panel(-0.15, y0 + 0.3, -0.024, L - 0.3, 0.24, '#2a62bf', S.out, { e: 60 }); K.panel(-0.15, y0 + 0.54, -0.024, L - 0.3, 0.045, YEL, S.out, { e: 60 }); // הקרון
      for (const x of [-1.28, -0.72, 0.42, 0.98]) K.panel(x, y0 + 0.66, -0.028, 0.44, 0.34, '#ffe9a8', S.glow, { e: 60 }); for (const x of [-0.29, -0.03]) { K.panel(x, y0 + 0.32, -0.028, 0.24, 0.7, '#ccd4da', S.out, { e: 40 }); K.panel(x, y0 + 0.62, -0.032, 0.16, 0.34, '#ffe9a8', S.glow, { e: 60 }); }
      for (const [a, b, c, d] of [[-L / 2 - 0.08, y0 - 0.08, L / 2 + 0.08, y0], [-L / 2 - 0.08, y1, L / 2 + 0.08, y1 + 0.08], [-L / 2 - 0.08, y0, -L / 2, y1], [L / 2, y0, L / 2 + 0.08, y1], [-0.86 - 0.14, y0, -0.94, y1], [0.7, y0, 0.76, y1]]) geo.box(a, b, -0.1, c, d, 0, '#2a3036', S.metal, { skip: 'k' });
      K.glass.box(-L / 2, y0, -0.075, L / 2, y1, -0.07, '#ffffff'); K.sign('st_plat', 0, 2.72, -0.05, 0.86, 0.25, 0.8); K.light(0, -0.7, 1.4, 0.35, [0.85, 0.94, 1]);
    });
    K.at(w - 0.52, 2.95, Math.PI / 2, () => K.bench(2.2, { c: '#b07a45', n: 1, act: 'phone' }));
    // ---- מכונת הכרטיסים (מימין במסך), מקרר שתייה ומכונת קפה
    plaque(K, 'st_tick', 250, 72, YEL, BLUE, 'כרטיסים', {});
    K.left(4.35, () => {
      geo.box(-0.42, 0, -0.52, 0.42, 1.92, 0, BLUE, S.gloss); geo.box(-0.46, 1.92, -0.56, 0.46, 2.22, 0, YEL, S.gloss); K.sign('st_tick', 0, 1.95, -0.57, 0.84, 0.24, 0.8);
      K.panel(0, 1.12, -0.53, 0.66, 0.62, '#dfe5ea', S.gloss); K.card('screen', 0, 1.22, -0.54, 0.54, 0.42, { glow: 0.7 }); for (let i = 0; i < 6; i++) geo.box(-0.26 + (i % 3) * 0.1, 0.92 - Math.floor(i / 3) * 0.09, -0.54, -0.19 + (i % 3) * 0.1, 0.98 - Math.floor(i / 3) * 0.09, -0.52, '#dfe5ea', S.gloss, { skip: 'k' }); geo.box(0.1, 0.9, -0.54, 0.32, 0.95, -0.52, '#17191c', S.plain, { skip: 'k' }); geo.box(-0.24, 0.42, -0.53, 0.24, 0.62, -0.51, '#0f1a2c', S.plain, { skip: 'k' }); geo.box(-0.12, 0.44, -0.6, 0.06, 0.45, -0.52, '#ffffff', S.plain, { skip: 'k' }); K.solid(-0.44, -0.56, 0.44, 0, 2); K.light(0, -0.9, 0.9, 0.4, [1, 0.95, 0.8]);
    });
    K.label('st_drink', 500, 66, (g, a, b) => { g.fillStyle = '#c8281e'; g.fillRect(0, 0, a, b); text(g, 'שתייה קרה', a / 2, b / 2 + 2, a - 40, 48, '#ffffff', 'center', 900); });
    K.left(2.35, () => K.fridge(1.9, ['bottles', 'juice', 'bottles', 'dairy'], { h: 2.05, n: 4, head: '#c8281e', sign: 'st_drink', byShelf: true }));
    K.label('st_map', 250, 176, (g, a, b) => { // מפת הקווים: לולאה אחת סביב העיר ושמונה תחנות
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, a, b); g.fillStyle = BLUE; g.fillRect(0, 0, a, 32); text(g, 'מפת הקו', a / 2, 18, 200, 24, '#ffffff', 'center', 900); g.fillStyle = '#bfe0f2'; g.fillRect(0, 128, a, 48); g.strokeStyle = '#d2281e'; g.lineWidth = 9; g.beginPath(); g.ellipse(a / 2, 100, 92, 48, 0, 0, 7); g.stroke();
      for (let i = 0; i < 8; i++) { const t = i / 8 * Math.PI * 2; g.fillStyle = '#17191c'; g.beginPath(); g.arc(a / 2 + Math.cos(t) * 92, 100 + Math.sin(t) * 48, 10, 0, 7); g.fill(); g.fillStyle = i ? '#ffffff' : YEL; g.beginPath(); g.arc(a / 2 + Math.cos(t) * 92, 100 + Math.sin(t) * 48, 6, 0, 7); g.fill(); }
    });
    K.left(5.9, () => { geo.box(-0.66, 1.28, -0.05, 0.66, 2.24, 0, '#20262d', S.gloss, { skip: 'k' }); K.sign('st_map', 0, 1.32, -0.06, 1.24, 0.873, 0.5); });
    // ערימות עיתונים קשורות על הרצפה, ומתקן מפות ליד הביתן
    for (const [x, z, n] of [[-1.98, D - 3.1, 3], [2.3, D - 2.95, 2]]) { for (let i = 0; i < n; i++) { geo.box(x - 0.2 + i * 0.012, i * 0.14, z - 0.15, x + 0.2 + i * 0.012, i * 0.14 + 0.13, z + 0.15, i % 2 ? '#e9e6dc' : '#dcd8cc', S.plain); geo.box(x - 0.015, i * 0.14, z - 0.155, x + 0.015, i * 0.14 + 0.135, z + 0.155, '#3a5a8a', S.plain, { skip: 'lrb' }); } K.shadow(x - 0.2, z - 0.15, x + 0.2, z + 0.15, 0.4); }
    K.right(D - 1.15, () => K.shelf(1.7, ['press', 'press', 'books1', 'press'], { h: 2.1, n: 4, d: 0.34, c: BLUE, k: S.gloss, backC: '#16386f', price: YEL }));
    for (const z of [2.0, 4.6]) K.lampPanel(0, z, 0.24, 1.7, { r: 1.9, i: 0.55, c: [1, 0.96, 0.88], color: '#fffaf0' });
    K.person(0.72, cz - 1.45, { yaw: Math.PI, kind: 'queue', act: 'wait' }); K.person(-1.6, 2.75, { yaw: -Math.PI / 2, act: 'browse' });
  },
};
