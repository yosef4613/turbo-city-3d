// "דלק טורבו" — חנות תחנת הדלק: קיר מקררים קר, אי חטיפים, מדף שמנים, פינת קפה, דלפק עם מסך משאבות; בחוץ — הגגון והמשאבות.
import { S } from '../kit.js';
import { text } from '../labels.js';
import { car } from './garage.js';
import { jerry } from './shapes_stock.js';

/** מכונת קפה (גב ב-z=0): גוף כהה, חזית כרום, ידיות, כוס. גם ב-taxi.js */
export function coffeeMachine(K, x, y, z, c = '#1f2226') {
  K.at(x, z, 0, () => {
    const { geo } = K; geo.box(-0.26, y, -0.40, 0.26, y + 0.08, 0, '#3a3f44', S.metal); geo.box(-0.26, y + 0.08, -0.16, 0.26, y + 0.42, 0, '#101214', S.gloss); geo.box(-0.26, y + 0.40, -0.40, 0.26, y + 0.66, 0, c, S.gloss);
    geo.box(-0.20, y + 0.46, -0.41, 0.06, y + 0.60, -0.40, '#7fd0ff', S.glow, { e: 60, skip: 'k' }); geo.box(0.11, y + 0.47, -0.412, 0.2, y + 0.59, -0.40, '#ff9a3a', S.glow, { e: 80, skip: 'k' });
    for (const s of [-0.12, 0.12]) { geo.box(s - 0.03, y + 0.31, -0.33, s + 0.03, y + 0.40, -0.25, '#d6dadd', S.chrome); geo.cyl(s, y + 0.08, -0.29, 0.036, 0.11, '#f7f5ee', S.gloss, { r2: 0.046, seg: 7, top: '#3a2416' }); }
    geo.cyl(-0.12, y + 0.66, -0.2, 0.09, 0.2, '#5a3a22', S.gloss, { r2: 0.13, seg: 8 }); geo.cyl(0.12, y + 0.66, -0.2, 0.09, 0.2, '#5a3a22', S.gloss, { r2: 0.13, seg: 8 });
  });
}
const RED = '#c8201c', YEL = '#f2b817';

// ---------- מה שבחוץ (הכול S.out) ----------
function pump(K, x, z, n) {
  const { geo } = K, k = S.out;
  K.at(x, z, Math.PI, () => { // פונה לחלון
    geo.box(-0.42, -0.02, -0.28, 0.42, 1.02, 0.28, '#eceae4', k, { e: 80 }); geo.box(-0.42, 1.02, -0.26, 0.42, 1.72, 0.26, RED, k, { e: 90 }); geo.box(-0.46, 1.72, -0.3, 0.46, 1.95, 0.3, YEL, k, { e: 90 });
    geo.box(-0.31, 1.14, -0.275, 0.31, 1.56, -0.26, '#10202a', k, { skip: 'k' }); geo.box(-0.25, 1.36, -0.28, 0.25, 1.50, -0.27, '#7fe0b0', k, { e: 160, skip: 'k' }); geo.box(-0.25, 1.20, -0.28, 0.1, 1.30, -0.27, '#ffd060', k, { e: 160, skip: 'k' });
    geo.box(-0.30, 0.2, -0.29, 0.30, 0.85, -0.28, '#c9c6bd', k, { skip: 'k' });
    for (const s of [-1, 1]) { geo.box(s * 0.44 - 0.05, 0.9, -0.12, s * 0.44 + 0.05, 1.28, 0.06, n % 2 ? '#1c7a3a' : '#23262b', k); geo.rod([s * 0.48, 1.0, -0.1], [s * 0.62, 0.35, -0.22], 0.03, '#17191b', k, { seg: 4 }); geo.rod([s * 0.62, 0.35, -0.22], [s * 0.50, 1.66, -0.02], 0.03, '#17191b', k, { seg: 4 }); }
  });
}
function forecourt(K) {
  const { geo } = K, k = S.out, y = 3.06; geo.box(-9, y - 0.34, -7.25, 9, y + 0.02, -7.15, RED, k, { e: 110 }); geo.box(-9, y - 0.42, -7.25, 9, y - 0.34, -7.14, YEL, k, { e: 150 });
  geo.box(-9, y, -7.2, 9, y + 0.8, -1.9, '#f4f2ec', k, { e: 40 }); geo.box(-9.04, y + 0.12, -1.9, 9.04, y + 0.62, -1.86, RED, k, { e: 110 }); geo.box(-9.04, y + 0.62, -1.9, 9.04, y + 0.72, -1.85, YEL, k, { e: 160 });
  geo.quad([-9, y - 0.004, -7.2], [9, y - 0.004, -7.2], [9, y - 0.004, -1.9], [-9, y - 0.004, -1.9], [0, -1, 0], '#cfccc2', k, 1, { e: 60 });
  for (const x of [-5.2, -1.7, 1.7, 5.2]) geo.quad([x - 0.7, y - 0.012, -4.4], [x + 0.7, y - 0.012, -4.4], [x + 0.7, y - 0.012, -3.5], [x - 0.7, y - 0.012, -3.5], [0, -1, 0], '#fffdf2', k, 1, { e: 255 });
  for (const x of [-3.6, 3.6]) { geo.box(x - 1.3, -0.12, -4.45, x + 1.3, 0.02, -3.35, '#d8d4c8', k, { e: 70 }); geo.box(x - 1.32, -0.11, -3.36, x + 1.32, 0.0, -3.32, YEL, k); geo.box(x + (x > 0 ? 1.0 : -1.25), 0, -4.05, x + (x > 0 ? 1.25 : -1.0), y, -3.8, '#e6e3da', k, { e: 80 }); }
  pump(K, -3.4, -3.95, 1); pump(K, 3.4, -3.95, 2);
  geo.quad([-9, -0.105, -1.9], [9, -0.105, -1.9], [9, -0.105, -7.2], [-9, -0.105, -7.2], [0, 1, 0], '#8f8d86', k, 1, { e: 75 });
  for (const x of [-1.5, 1.5]) geo.box(x - 0.06, -0.115, -7, x + 0.06, -0.108, -1.2, '#efe9d6', k);
  K.at(-3.2, -5.5, Math.PI / 2, () => car(K, { type: 'crossover', c: '#2f6fa8', out: 1, solid: 0 }), -0.12);
}

export default {
  id: 'fuelshop', W: 10.5, D: 8.8, H: 3.4,
  floor: ['#cfd3d3', S.stone, 6], wall: '#f3f1ea', back: '#f3f1ea', wains: { h: 0.9, c: '#dfe3e4', k: S.tile }, ceil: '#f4f3ee', trim: '#8f1512', frame: '#b51d19',
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: -0.02 }, { name: 'win', x: -0.6, z: 5.0, yaw: 0, pitch: -0.02 }, { name: 'b', x: -0.4, z: 5.2, yaw: Math.PI * 0.55, pitch: -0.02 }],
  build(K, o) {
    const { geo } = K, W = K.W, D = K.D, H = K.H;
    // רצועת המותג סביב התקרה: אדום זוהר עם פס צהוב — כמו הגגון
    for (const [a, b, c, d] of [[-W / 2, 0.02, -W / 2 + 0.22, D], [W / 2 - 0.22, 0.02, W / 2, D], [-W / 2, D - 0.22, W / 2, D]]) { geo.box(a, 2.66, b, c, 3.16, d, RED, S.glow, { e: 10, aoB: 1 }); }
    geo.box(-W / 2 + 0.22, 2.60, 0.02, -W / 2 + 0.25, 2.68, D, YEL, S.glow, { e: 110 }); geo.box(W / 2 - 0.25, 2.60, 0.02, W / 2 - 0.22, 2.68, D, YEL, S.glow, { e: 110 }); geo.box(-W / 2, 2.60, D - 0.25, W / 2, 2.68, D - 0.22, YEL, S.glow, { e: 110 });
    // שטיח שירות מול הדלפק
    K.rug(-W / 2 + 2.4, 2.65, -W / 2 + 3.75, 5.75, YEL, RED);

    // ---- קיר המקררים (מאחור) ----
    K.label('fuelshop_cold', 508, 100, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#0d4f8a'); q.addColorStop(1, '#1f8fd0'); g.fillStyle = q; g.fillRect(0, 0, w, h); text(g, 'שתייה קרה', w / 2, h / 2 + 3, w - 60, 74, '#ffffff', 'center', 900); });
    K.back(2.0, () => { K.fridge(6.0, ['bottles', 'juice', 'cans', 'bottles', 'dairy', 'juice'], { h: 2.12, n: 4, d: 0.75, head: '#0f5c9c', c: '#e9edef' }); K.sign('fuelshop_cold', 0, 2.13, -0.79, 1.5, 0.295, 0.9); });
    K.back(-3.35, () => K.shelf(2.9, ['motoroil', 'motoroil', 'parts', 'motoroil', 'cleaning'], { h: 2.5, n: 5, d: 0.45, c: '#2b2f34', k: S.metal, price: YEL, led: '#fff0c8' }));
    // הלוגו — על הרצועה מעל המקררים
    { const w = 4.2, h = w / K.labels.ratio(o.logo); K.back(-0.4, () => { geo.box(-w / 2 - 0.07, 2.50, -0.92, w / 2 + 0.07, 2.64 + h, -0.2, '#8f1512', S.gloss); K.sign(o.logo, 0, 2.57, -0.93, w, h, 0.85); }, 0); }

    // ---- הדלפק: פונה לאולם, המוכר בצד הקיר ----
    K.at(-W / 2 + 1.75, 4.2, -Math.PI / 2, () => {
      K.counter(3.1, { c: '#f0eee8', k: S.gloss, accent: YEL, top: '#c8201c', topK: S.gloss, logo: o.logo, till: 0.75, wx: 0.2 });
      geo.box(-1.4, 1.07, -0.34, -0.45, 1.12, 0.0, '#2b2f34', S.metal); K.row('candy', -1.38, -0.47, 1.12, -0.30, { sc: 0.62 }); K.row('snacks', -1.38, -0.47, 1.12, -0.12, { sc: 0.8, deep: 0 });
    });
    K.label('fuelshop_pumps', 508, 300, (g, w, h) => {
      g.fillStyle = '#0d1a22'; g.fillRect(0, 0, w, h); g.fillStyle = '#c8201c'; g.fillRect(0, 0, w, 48); text(g, 'לוח המשאבות', w / 2, 26, w - 40, 36, '#fff', 'center', 800);
      const P = [['1', 'מתדלקת', '#f2b817', '₪142'], ['2', 'פנויה', '#3fd07a', ''], ['3', 'פנויה', '#3fd07a', ''], ['4', 'מתדלקת', '#f2b817', '₪67']];
      P.forEach((p, i) => { const x = w - 12 - ((i % 2) + 1) * 242, y = 58 + Math.floor(i / 2) * 120; g.fillStyle = '#173240'; g.fillRect(x, y, 234, 112); g.fillStyle = p[2]; g.fillRect(x + 170, y + 8, 56, 96); text(g, p[0], x + 198, y + 58, 50, 78, '#0d1a22', 'center', 900); text(g, p[1], x + 160, y + 38, 145, 42, p[2], 'right', 800); if (p[3]) text(g, p[3], x + 160, y + 82, 145, 36, '#fff', 'right', 700); });
    });
    K.left(4.2, () => { geo.box(-1.12, 1.20, -0.10, 1.12, 2.50, 0, '#17191b', S.gloss); K.sign('fuelshop_pumps', 0, 1.25, -0.105, 2.12, 1.25, 0.95); K.light(0, -0.6, 1.3, 0.35, [0.8, 0.92, 1], 1.6, 0); });
    K.left(6.35, () => K.shelf(1.5, ['gifts', 'candy', 'snacks', 'coffee'], { h: 2.3, n: 4, d: 0.32, c: '#e9edef', k: S.metal, price: YEL }));
    K.left(2.05, () => K.shelf(1.0, ['parts', 'candy', 'candy', 'snacks'], { h: 2.0, n: 4, d: 0.32, c: '#e9edef', k: S.metal, price: YEL }));

    // ---- איי החטיפים ----
    for (const z of [3.5, 5.75]) K.at(1.55, z, 0, () => { K.gondola(2.3, ['snacks', 'candy', 'snacks', 'cereal'], ['pastry', 'snacks', 'candy', 'snacks'], { h: 1.3, d: 0.36, n: 3, c: '#e4e6e6', price: RED, topC: RED }); K.row(z < 4 ? 'cereal' : 'snacks', -1.05, 1.05, 1.33, -0.18, { sc: 0.85 }); K.at(0, 0, Math.PI, () => K.row(z < 4 ? 'snacks' : 'cereal', -1.05, 1.05, 1.33, -0.18, { sc: 0.85, deep: 0 })); });
    // ---- פינת הקפה (קיר ‎+x) ----
    K.label('fuelshop_coffee', 508, 110, (g, w, h) => { g.fillStyle = '#3a2214'; g.fillRect(0, 0, w, h); text(g, 'קפה לדרך', w / 2 - 34, h / 2 + 3, w - 160, 80, '#f7dfae', 'center', 900); g.fillStyle = '#f7f5ee'; g.beginPath(); g.moveTo(w - 96, 26); g.lineTo(w - 38, 26); g.lineTo(w - 46, 96); g.lineTo(w - 88, 96); g.fill(); g.fillStyle = '#c8201c'; g.fillRect(w - 92, 48, 50, 24); g.fillStyle = '#23262b'; g.fillRect(w - 100, 16, 66, 12); });
    K.right(5.35, () => {
      geo.box(-1.7, 0.9, -0.05, 1.7, 2.5, 0, '#6b4226', S.slats); geo.box(-1.65, 0, -0.62, 1.65, 0.90, 0, '#7a4b2a', S.wood); geo.box(-1.70, 0.90, -0.68, 1.70, 0.96, 0, '#2a2422', S.marble);
      for (const x of [-0.55, 0, 0.55]) geo.box(x - 0.012, 0.08, -0.63, x + 0.012, 0.86, -0.62, '#3a2214', S.plain, { skip: 'k' });
      coffeeMachine(K, 0.95, 0.96, -0.08, '#b51d19'); coffeeMachine(K, 0.30, 0.96, -0.08, '#1f2226');
      for (let i = 0; i < 3; i++) geo.cyl(-0.28 - i * 0.13, 0.96, -0.30, 0.045, 0.34 - i * 0.05, '#f7f5ee', S.gloss, { r2: 0.052, seg: 8 }); K.row(['coffee', 'jars'], -1.6, -0.72, 0.96, -0.32, { sc: 0.8 }); geo.box(-1.55, 1.55, -0.26, -0.1, 1.59, 0, '#c99a63', S.wood); K.row('mugs', -1.5, -0.15, 1.59, -0.2, { sc: 0.9, deep: 0 });
      geo.box(-1.05, 2.02, -0.14, 1.05, 2.50, 0, '#24150c', S.wood); K.sign('fuelshop_coffee', 0, 2.05, -0.145, 1.96, 0.425, 0.75); K.led(-1.6, 2.0, -0.12, 1.6, '#ffcf8a', 1); K.light(0, -0.9, 1.4, 0.75, [1, 0.72, 0.42], 2.4, 0); K.solid(-1.7, -0.68, 1.7, 0, 1);
    });
    K.right(2.5, () => K.sign(o.menu, 0, 1.15, -0.04, 1.5, 1.5 / K.labels.ratio(o.menu), 0.6));
    // ---- מבצע ליד הכניסה: ארגזי מים ושמן, ומגבים ----
    K.at(3.3, 1.15, 0.0, () => { geo.box(-0.75, 0, -0.42, 0.75, 0.14, 0.42, '#b98a50', S.wood); K.row('bottles', -0.7, 0.7, 0.14, -0.36, { sc: 1 }); geo.box(-0.72, 0.14, -0.2, 0.72, 0.52, 0.36, '#2f8fd0', S.gloss); K.row('bottles', -0.6, 0.6, 0.52, -0.12, { sc: 0.95 }); geo.box(-0.6, 0.52, 0.04, 0.6, 0.60, 0.34, '#1f7ab8', S.gloss); K.at(0, 0, Math.PI, () => { K.row('bottles', -0.7, 0.7, 0.14, -0.40, { sc: 1, deep: 0 }); K.row('bottles', -0.6, 0.6, 0.52, -0.33, { sc: 0.95 }); }); K.solid(-0.75, -0.42, 0.75, 0.42, 0.9); });
    K.at(4.55, 1.15, 0, () => { jerry(K, -0.2, 0, 0.1); jerry(K, 0.2, 0, 0.12); jerry(K, 0, 0, -0.2, '#c8201c'); K.solid(-0.38, -0.3, 0.38, 0.22, 0.5); }); // מיכלי דלק 10 ליטר
    K.at(-W / 2 + 1.75, 4.2, -Math.PI / 2, () => { for (let i = 0; i < 3; i++) { const x = -0.3 + i * 0.17; geo.box(x - 0.065, 1.07, -0.24, x + 0.065, 1.27, -0.14, '#5fc0ee', S.gloss, { skip: 'b' }); geo.box(x - 0.05, 1.11, -0.245, x + 0.05, 1.2, -0.24, '#ffffff', S.plain, { skip: 'kbtlr' }); geo.cyl(x + 0.02, 1.27, -0.19, 0.022, 0.05, '#1f5aa6', S.gloss, { seg: 6 }); } }); // נוזל שמשות
    K.at(-W / 2 + 0.55, 0.8, 0, () => K.plant({ kind: 'bush', s: 0.95, pot: RED }));
    // ---- תאורה: פנלים מרובעים קרירים ----
    for (const x of [-2.9, 0.2, 3.3]) for (const z of [2.3, 4.7, 7.0]) K.lampPanel(x, z, 1.1, 0.5, { r: 2.1, i: 0.62, c: [1, 0.96, 0.88], color: '#fffaf0', frame: '#ffffff' });
    forecourt(K);
    K.person(3.45, 5.2, { yaw: Math.PI / 2, act: 'browse' }); K.person(-0.05, D - 1.75, { yaw: Math.PI, act: 'browse' }); K.person(-2.25, 4.9, { yaw: -Math.PI / 2, kind: 'queue', act: 'wait' });
  },
};
