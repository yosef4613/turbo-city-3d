// לובי מלון: שיש, עמודים עם כותרות זהב, נברשת טבעות, קבלה ארוכה עם תאי מפתחות, מעליות מוזהבות, שטיח גדול ועגלת מזוודות.
import { S, shade } from '../kit.js';
import { text } from '../labels.js';
import { disc } from './garage.js';
import { hand } from './taxi.js';   // וגם רושם את שורת 'keys' באטלס

const GOLD = '#d0a044', GOLD2 = '#a87a2a', NAVY = '#1d2c52', IVORY = '#efe4cf', WD = '#6b3f22';

function column(K, x, z) {
  const { geo } = K, H = K.H;
  geo.box(x - 0.42, 0, z - 0.42, x + 0.42, 0.34, z + 0.42, '#8a5a3c', S.marble); geo.cyl(x, 0.34, z, 0.37, 0.10, GOLD, S.metal, { r2: 0.31, seg: 14, caps: '' });
  geo.cyl(x, 0.44, z, 0.30, H - 1.12, '#e9dcc3', S.marble, { r2: 0.27, seg: 14, caps: '', aoB: 0.75 }); geo.cyl(x, H - 0.68, z, 0.29, 0.08, GOLD, S.metal, { seg: 14, caps: 'b' });
  geo.cyl(x, H - 0.60, z, 0.28, 0.28, GOLD, S.metal, { r2: 0.46, seg: 14, caps: '' }); geo.box(x - 0.48, H - 0.32, z - 0.48, x + 0.48, H - 0.14, z + 0.48, IVORY, S.marble);
  K.solid(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 2);
}
function chandelier(K, x, z, y) {
  const { geo } = K; geo.cyl(x, K.H - 0.16, z, 0.34, 0.16, GOLD, S.metal, { r2: 0.42, seg: 12, caps: 'b' }); geo.rod([x, y + 0.2, z], [x, K.H, z], 0.03, GOLD, S.metal, { seg: 5 }); geo.ball(x, y + 0.05, z, 0.16, GOLD, S.metal, { seg: 8 }); 
  for (const [R, dy, n, r] of [[1.15, 0, 10, 0.12], [0.68, 0.42, 6, 0.11]]) {
    geo.torus(x, y + dy, z, R, 0.04, GOLD, S.metal, { seg: 20, tube: 4 });
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2, px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R; geo.cyl(px, y + dy + 0.03, pz, 0.05, 0.10, GOLD, S.metal, { seg: 5, caps: '' }); geo.ball(px, y + dy + 0.21, pz, r, '#ffe9bd', S.lamp, { seg: 7, rings: 5 }); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4; geo.rod([x + Math.cos(a) * R, y + dy, z + Math.sin(a) * R], [x, y + dy + 0.5, z], 0.014, GOLD, S.metal, { seg: 3 }); }
  }
  K.light(x, z, 3.6, 1.05, [1, 0.83, 0.56], 1.8, 1.8);
}
function luggageCart(K) {
  const { geo } = K, w = 0.56, d = 0.34; geo.box(-w, 0.20, -d, w, 0.27, d, GOLD, S.metal); geo.box(-w + 0.04, 0.27, -d + 0.04, w - 0.04, 0.29, d - 0.04, '#7a1f2b', S.carpet);
  for (const x of [-w + 0.08, w - 0.08]) { for (const z of [-d + 0.08, d - 0.08]) { geo.cyl(x, 0, z, 0.08, 0.2, '#1c1a18', S.plain, { seg: 6 }); } for (const s of [-1, 1]) geo.rod([x, 0.27, s * (d - 0.04)], [x, 1.55, s * (d - 0.04)], 0.024, GOLD, S.metal, { seg: 6 }); }
  for (const s of [-1, 1]) { let p = null; for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI, q = [Math.cos(a) * (w - 0.08), 1.55 + Math.sin(a) * 0.34, s * (d - 0.04)]; if (p) geo.rod(p, q, 0.024, GOLD, S.metal, { seg: 5 }); p = q; } } geo.rod([0, 1.88, -d], [0, 1.88, d], 0.022, GOLD, S.metal, { seg: 5 });
  const bag = (x, y, bw, bh, bd, c) => { geo.box(x - bw / 2, y, -bd / 2, x + bw / 2, y + bh, bd / 2, c, S.fabric); for (const t of [0.28, 0.72]) geo.box(x - bw / 2 + bw * t - 0.02, y - 0.002, -bd / 2 - 0.008, x - bw / 2 + bw * t + 0.02, y + bh + 0.006, bd / 2 + 0.008, '#e0c08a', S.plain); geo.box(x - 0.07, y + bh, -0.02, x + 0.07, y + bh + 0.05, 0.02, '#2a1c12', S.plain); };
  bag(-0.12, 0.29, 0.72, 0.42, 0.42, '#7a4522'); bag(0.06, 0.72, 0.62, 0.34, 0.38, '#26426b'); bag(-0.05, 1.07, 0.44, 0.26, 0.3, '#8a2430'); K.solid(-w, -d, w, d, 1.4);
}
function armchair(K, c) { const { geo } = K; geo.box(-0.42, 0.12, -0.38, 0.42, 0.42, 0.36, c, S.fabric); geo.box(-0.30, 0.42, -0.36, 0.30, 0.50, 0.18, shade(c, 1.2), S.fabric); geo.box(-0.42, 0.42, 0.18, 0.42, 1.02, 0.40, c, S.fabric); for (const s of [-1, 1]) geo.box(s * 0.42 - 0.09, 0.12, -0.40, s * 0.42 + 0.09, 0.66, 0.38, shade(c, 0.85), S.fabric); for (const s of [-1, 1]) geo.box(s * 0.40 - 0.03, 0, -0.34, s * 0.40 + 0.03, 0.12, -0.28, GOLD, S.metal); K.solid(-0.5, -0.4, 0.5, 0.4, 0.8); }

export default {
  id: 'hotel', W: 13, D: 12, H: 4.6,
  floor: ['#e2d3ba', S.stone, 12], wall: '#ecdcbf', back: '#ecdcbf', wains: { h: 1.15, c: '#7b4a2b', k: S.wood }, ceil: '#f3ead8', trim: '#4a2a18', frame: '#8a6424',
  build(K, o) {
    const { geo } = K, W = K.W, D = K.D, H = K.H;
    // רצפה: מסגרת שיש כהה, ושטיח גדול עם שוליים ומדליון
    const bd = '#6e4a34'; for (const [a, b, c, d] of [[-W / 2 + 0.45, 0.5, W / 2 - 0.45, 0.85], [-W / 2 + 0.45, D - 0.8, W / 2 - 0.45, D - 0.45], [-W / 2 + 0.45, 0.85, -W / 2 + 0.8, D - 0.8], [W / 2 - 0.8, 0.85, W / 2 - 0.45, D - 0.8]]) K.floor(a, b, c, d, bd, S.stone, 60, H, 0.008);
    K.floor(-2.35, 1.9, 2.35, 8.1, '#c9a24e', S.carpet, 0, H, 0.012); K.floor(-2.2, 2.05, 2.2, 7.95, NAVY, S.carpet, 0, H, 0.016); K.floor(-1.86, 2.4, 1.86, 7.6, '#c9a24e', S.carpet, 0, H, 0.02); K.floor(-1.78, 2.48, 1.78, 7.52, '#7e1f2c', S.carpet, 0, H, 0.024);
    disc(K, 0, 0.028, 5.0, '+y', 1.45, '#c9a24e', S.carpet, { seg: 24 }); disc(K, 0, 0.032, 5.0, '+y', 1.34, NAVY, S.carpet, { seg: 24 }); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, s = Math.sin(a), c = Math.cos(a), r = i % 2 ? 0.8 : 1.2; geo.quad([0, 0.036, 5], [s * 0.34 - c * 0.17, 0.036, 5 + c * 0.34 + s * 0.17], [s * r, 0.036, 5 + c * r], [s * 0.34 + c * 0.17, 0.036, 5 + c * 0.34 - s * 0.17], [0, 1, 0], i % 2 ? '#e6cf96' : '#c9a24e', S.carpet); }
    // כרכוב זהב, ותקרה עם שקעים
    for (const [a, b, c, d] of [[-W / 2, 0, -W / 2 + 0.16, D], [W / 2 - 0.16, 0, W / 2, D], [-W / 2, D - 0.16, W / 2, D]]) { geo.box(a, H - 0.42, b, c, H - 0.18, d, IVORY, S.plaster); geo.box(a, H - 0.48, b, c, H - 0.42, d, GOLD, S.metal); }
    for (const z of [3.2, 7.5]) geo.box(-W / 2, H - 0.16, z - 0.26, W / 2, H, z + 0.26, '#e4d4b5', S.plaster); for (const x of [-3.8, 3.8]) geo.box(x - 0.26, H - 0.155, 0, x + 0.26, H, D, '#e4d4b5', S.plaster);
    for (const s of [-1, 1]) { column(K, s * 3.45, 3.2); column(K, s * 4.15, 7.5); }
    chandelier(K, 0, 5.0, 3.42);

    // ---- הקבלה: קיר עץ, תאי מפתחות, שעון, דלפק שיש ארוך ----
    K.back(0, () => {
      geo.box(-3.0, 0, -0.10, 3.0, H - 0.5, 0, WD, S.wood); for (const x of [-3.0, 3.0]) geo.box(x - 0.14, 0, -0.18, x + 0.14, H - 0.5, 0, '#4a2a18', S.wood); geo.box(-3.14, H - 0.62, -0.22, 3.14, H - 0.48, 0, GOLD, S.metal);
      // תאים: 4 שורות × 10
      const x0 = -2.3, x1 = 2.3, y0 = 1.30, rh = 0.35, n = 4, m = 11; geo.box(x0 - 0.08, y0 - 0.08, -0.42, x1 + 0.08, y0, -0.1, '#8a5630', S.wood); geo.box(x0, y0, -0.12, x1, y0 + n * rh, -0.1, '#2a1a10', S.plain, { skip: 'k' });
      for (let i = 0; i <= n; i++) if (i) geo.box(x0 - 0.08, y0 + i * rh - 0.025, -0.42, x1 + 0.08, y0 + i * rh + 0.015, -0.1, '#a56a3c', S.wood); for (let i = 0; i <= m; i++) { const x = x0 + (x1 - x0) * i / m; geo.box(x - 0.018, y0, -0.41, x + 0.018, y0 + n * rh, -0.11, '#a56a3c', S.wood, { skip: 'tbk' }); }
      for (let i = 0; i < n; i++) K.row('keys', x0 + 0.03, x1 - 0.03, y0 + i * rh + 0.01, -0.30, { sc: 0.86, deep: 0, jit: 0, u: (i * 0.21) % 0.6 }); K.led(x0, y0 + n * rh + 0.03, -0.3, x1, '#ffd58a', 1);
      const w = 4.0, h = w / K.labels.ratio(o.logo); geo.box(-w / 2 - 0.07, 2.98, -0.16, w / 2 + 0.07, 3.12 + h, -0.08, GOLD2, S.metal); K.sign(o.logo, 0, 3.05, -0.165, w, h, 0.7); K.light(0, -0.8, 1.8, 0.85, [1, 0.8, 0.5], 4.4, 0);
    });
    K.at(0, D - 2.35, 0, () => {
      K.counter(5.4, { c: WD, top: '#f1e8d6', d: 0.8, h: 1.08, till: 1.5, wx: -0.4, r: 3.2, led: '#ffcf80' });
      for (let i = 0; i < 5; i++) { const x = -2.12 + i * 1.06; geo.box(x - 0.44, 0.20, -0.425, x + 0.44, 0.90, -0.40, '#8f5a34', S.wood, { skip: 'k' }); geo.box(x - 0.36, 0.28, -0.44, x + 0.36, 0.82, -0.42, i % 2 ? '#25602f' : '#1f4f3a', S.marble, { skip: 'k' }); } geo.box(-2.74, 0.08, -0.45, 2.74, 0.16, -0.40, GOLD, S.metal);
      geo.cyl(-1.1, 1.13, -0.18, 0.10, 0.02, GOLD, S.metal, { seg: 10 }); geo.ball(-1.1, 1.15, -0.18, 0.085, GOLD, S.metal, { seg: 8, half: 1, rings: 3 }); geo.box(-0.25, 1.13, -0.28, 0.35, 1.16, 0.12, '#f7f2e4', S.plain); // פעמון וספר אורחים
      for (const x of [-2.35, 2.35]) { geo.cyl(x, 1.13, 0, 0.07, 0.34, GOLD, S.metal, { r2: 0.03, seg: 8 }); geo.cyl(x, 1.45, 0, 0.20, 0.24, '#ffe2a8', S.glow, { r2: 0.12, seg: 10, caps: '', e: 110 }); K.light(x, -0.2, 0.9, 0.5, [1, 0.8, 0.5]); }
      K.at(1.0, 0, 0, () => K.leafCard('leaf', 0, 1.2, 0, 0.55, 0.5, 0.2)); geo.cyl(1.0, 1.13, 0, 0.07, 0.18, '#f7f2e4', S.gloss, { r2: 0.10, seg: 8 });
    });
    // ---- שתי מעליות (מאחור משמאל) ----
    K.label('hotel_lift', 254, 120, (g, w, h) => { g.fillStyle = '#17120c'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffc04a'; g.beginPath(); g.moveTo(54, 26); g.lineTo(88, 90); g.lineTo(20, 90); g.fill(); text(g, '3', w - 74, h / 2 + 4, 100, 110, '#ffc04a', 'center', 900); });
    K.back(4.75, () => {
      geo.box(-1.55, 0, -0.10, 1.55, 3.2, 0, '#5a3526', S.marble); geo.box(-1.6, 3.2, -0.16, 1.6, 3.32, 0, GOLD, S.metal);
      for (const c of [-0.74, 0.74]) {
        geo.box(c - 0.62, 0, -0.16, c + 0.62, 2.48, -0.08, GOLD2, S.metal); geo.box(c - 0.52, 0.02, -0.168, c + 0.52, 2.38, -0.155, '#1c140c', S.plain, { skip: 'k' });
        for (const s of [-1, 1]) { geo.box(c + s * 0.262 - 0.252, 0.03, -0.185, c + s * 0.262 + 0.252, 2.37, -0.165, '#dcb055', S.metal, { skip: 'k', aoB: 0.8 }); for (const y of [0.32, 1.36]) geo.box(c + s * 0.262 - 0.16, y, -0.19, c + s * 0.262 + 0.16, y + 0.82, -0.184, '#b88a38', S.metal, { skip: 'k' }); }
        K.sign('hotel_lift', c, 2.56, -0.17, 0.72, 0.34, 0.95);
      }
      geo.box(-0.05, 1.05, -0.13, 0.05, 1.35, -0.09, GOLD, S.metal); geo.box(-0.025, 1.22, -0.14, 0.025, 1.27, -0.13, '#ffb040', S.glow, { e: 150 }); K.light(0, -0.9, 1.3, 0.8, [1, 0.84, 0.58], 2, 0);
    });
    // ---- פינת הכבוד מאחור מימין: אח ותמונה ----
    K.back(-4.75, () => {
      geo.box(-1.3, 0, -0.5, 1.3, 1.25, 0, '#f0e6d4', S.marble); geo.box(-1.45, 1.25, -0.6, 1.45, 1.38, 0, '#e2d3ba', S.marble); geo.box(-0.72, 0.08, -0.51, 0.72, 0.95, -0.49, '#17110d', S.plain); geo.box(-0.72, 0.95, -0.53, 0.72, 1.02, -0.5, GOLD, S.metal); for (const s of [-1, 1]) geo.box(s * 0.75 - 0.04, 0, -0.53, s * 0.75 + 0.04, 1.02, -0.5, GOLD, S.metal);
      for (let i = 0; i < 5; i++) { const x = -0.44 + i * 0.22, h = 0.34 + (i % 2) * 0.2 + (i === 2 ? 0.12 : 0); geo.quad([x + 0.15, 0.2, -0.52], [x - 0.15, 0.2, -0.52], [x - 0.01, 0.2 + h, -0.52], [x + 0.01, 0.2 + h, -0.52], [0, 0, -1], i % 2 ? '#ff7a1e' : '#ffb03a', S.glow, 1, { e: 170 }); } for (const s of [-0.24, 0.24]) geo.rod([s - 0.3, 0.15, -0.55], [s + 0.3, 0.17, -0.55], 0.06, '#4a2c1a', S.wood, { seg: 6 });
      K.picture('pic1', 2.35, 2.0, 1.4, -0.03); geo.box(-1.1, 1.6, -0.045, 1.1, 1.66, -0.02, GOLD, S.metal); K.solid(-1.45, -0.6, 1.45, 0, 1.4); K.light(0, -1.2, 1.5, 1.0, [1, 0.6, 0.28]);
    });
    // ---- פינות ישיבה ----
    const lounge = (x, z, f) => { K.floor(x - 1.35, z - 1.5, x + 1.35, z + 1.5, '#c9a24e', S.carpet, 0, H, 0.012); K.floor(x - 1.25, z - 1.4, x + 1.25, z + 1.4, f, S.carpet, 0, H, 0.016); geo.cyl(x, 0.40, z, 0.5, 0.05, '#f1e8d6', S.marble, { seg: 16, caps: 'tb' }); geo.cyl(x, 0, z, 0.26, 0.40, GOLD, S.metal, { r2: 0.10, seg: 10, caps: '' }); K.solid(x - 0.42, z - 0.42, x + 0.42, z + 0.42, 0.4); geo.cyl(x + 0.1, 0.45, z, 0.06, 0.14, NAVY, S.gloss, { r2: 0.09, seg: 8 }); K.at(x + 0.1, z, 0.6, () => K.leafCard('leaf', 0, 0.55, 0, 0.42, 0.36, 0)); };
    lounge(4.95, 4.9, '#2a4a44'); lounge(-4.95, 4.9, '#2a4a44');
    K.right(4.9, () => K.sofa(2.3, '#1f5a50', { sit: 0 }), 0.55); K.person(W / 2 - 0.62, 4.45, { kind: 'sit', act: 'phone', yaw: -Math.PI / 2 });
    K.at(4.75, 3.35, Math.PI, () => armchair(K, '#a8322c')); K.at(-4.75, 3.35, Math.PI, () => armchair(K, '#a8322c')); K.left(4.9, () => K.sofa(2.3, '#1f5a50', { sit: 0 }), 0.55); K.at(-4.75, 6.4, 0, () => armchair(K, '#a8322c'));
    // תמונות ומנורות קיר
    for (const side of ['left', 'right']) { K[side](4.9, () => K.picture(side === 'left' ? 'pic0' : 'pic2', 2.3, 1.7, 1.15)); for (const z of [2.6, 7.2]) K[side](z, () => { geo.cyl(0, 2.05, -0.12, 0.04, 0.2, GOLD, S.metal, { seg: 6 }); geo.cyl(0, 2.22, -0.14, 0.15, 0.24, '#ffe2a8', S.glow, { r2: 0.09, seg: 10, caps: '', e: 130 }); K.light(0, -0.5, 1.1, 0.7, [1, 0.8, 0.5]); }); }
    // שעון עומד, עגלת מזוודות, צמחים גדולים, מתלה עיתונים
    K.at(2.95, 5.0, -0.5, () => luggageCart(K));
    K.right(8.9, () => { geo.box(-0.32, 0, -0.36, 0.32, 0.4, 0, '#4a2a18', S.wood); geo.box(-0.25, 0.4, -0.3, 0.25, 1.6, 0, WD, S.wood); geo.box(-0.34, 1.6, -0.36, 0.34, 2.3, 0, '#4a2a18', S.wood); geo.box(-0.38, 2.3, -0.4, 0.38, 2.42, 0, GOLD, S.metal); disc(K, 0, 1.95, -0.365, '-z', 0.27, GOLD, S.metal, { seg: 16 }); disc(K, 0, 1.95, -0.37, '-z', 0.23, '#fbf5e4', S.plain, { seg: 16 }); hand(K, 0, 1.95, -0.376, 5.2, 0.13, 0.018); hand(K, 0, 1.95, -0.378, 1.0, 0.2, 0.013); geo.box(-0.14, 0.6, -0.31, 0.14, 1.45, -0.3, '#1c120a', S.gloss, { skip: 'k' }); geo.rod([0, 1.4, -0.32], [0, 0.85, -0.32], 0.014, GOLD, S.metal, { seg: 4 }); disc(K, 0, 0.82, -0.325, '-z', 0.09, GOLD, S.metal, { seg: 10 }); K.solid(-0.38, -0.4, 0.38, 0, 2); });
    for (const [x, z, s, kd] of [[-W / 2 + 0.75, 1.35, 1.35, 'tree'], [W / 2 - 0.75, 1.35, 1.35, 'tree'], [-3.05, D - 0.75, 1.15, 'palm'], [W / 2 - 0.55, 10.1, 1.0, 'palm']]) K.at(x, z, 0, () => K.plant({ kind: kd, s, pot: kd === 'tree' ? '#e6d9c0' : NAVY }));
    // ---- תאורה ----
    for (const x of [-4.95, 4.95]) for (const z of [3.0, 5.6, 9.0]) K.lampPanel(x, z, 0.7, 0.7, { r: 2.0, i: 0.62, c: [1, 0.86, 0.62], frame: GOLD }); for (const z of [1.6, 8.6]) K.lampPanel(0, z, 0.8, 0.8, { r: 2.0, i: 0.6, c: [1, 0.86, 0.62], frame: GOLD });
    // ---- אנשים ----
    K.person(1.0, D - 3.65, { yaw: Math.PI, kind: 'queue', act: 'wait' }); K.person(3.3, 10.2, { yaw: Math.PI * 0.85, act: 'wait' }); K.person(-W / 2 + 0.62, 5.4, { kind: 'sit', act: 'chat', yaw: Math.PI / 2 });
  },
};
