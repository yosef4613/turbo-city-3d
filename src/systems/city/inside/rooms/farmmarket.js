// חנות התוצרת של החווה — אסם עץ: גג משופע על קורות, דלת אסם אדומה עם איקס לבן, חבילות קש, ארגזי תפוחים מוטים, עגלת עץ עמוסה דלעות,
// מדפי ריבה עם מכסי בד, כדי חלב, כלי גינה על הקיר, מתקן שקיות זרעים ותרנגולת על הקש.
import { face, strip } from './food_parts.js';
import { tilted, heap, tag, hay, milkCan, jam, wheel, pumpkin, hen, gardenTool, sack, straw, fill, plaque, brand } from './shapes_food.js';
import { pickBasket } from './shapes_stock.js';

const WOOD = '#a8733f', DARK = '#6b4322', RED = '#a5301f', CREAM = '#f7f0dd';
export default {
  id: 'farmmarket', W: 9.8, D: 10.4, H: 4.8,
  floor: ['#a98f66', 13], wall: '#b47f48', wallK: 2, back: '#a87440', backK: 2, ceil: '#7a5230', ceilK: 2, trim: DARK, frame: DARK,
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: -0.4, z: 5.0, yaw: Math.PI * 1.26, pitch: -0.08 }],
  build(K, o) {
    const { S, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2, ey = 3.05, ry = H - 0.06; // ey — גובה הגג בקירות, ry — הרכס
    fill(K, 0.27, [1, 0.9, 0.72]);
    // ---- הגג המשופע והקורות
    for (const s of [-1, 1]) { const m = 3; for (let i = 0; i < m; i++) { const z0 = D * i / m, z1 = D * (i + 1) / m; face(geo, [s * w, ey, z0], [0, ry, z0], [0, ry, z1], [s * w, ey, z1], [0, -1, 0], i % 2 ? '#a06c3a' : '#96632f', S.wood, [0.72, 1, 1, 0.72]); }
      for (let z = 0.6; z < D; z += 1.12) geo.rod([s * w, ey - 0.02, z], [0, ry - 0.02, z], 0.055, '#7a4e28', S.wood, { seg: 4 }); // קורות הגג
      for (let z = 0.35; z < D; z += 0.62) geo.box(s * w - 0.028, 0.12, z - 0.03, s * w + 0.028, ey, z + 0.03, '#8a5a30', S.wood, { skip: 'btk' + (s > 0 ? 'r' : 'l') }); }
    for (let x = -w + 0.4; x < w; x += 0.62) if (Math.abs(x) > 2.05) geo.box(x - 0.03, 0.12, D - 0.028, x + 0.03, ey + (ry - ey) * (1 - Math.abs(x) / w), D, '#84552c', S.wood, { skip: 'btk' });
    geo.box(-0.1, ry - 0.24, 0, 0.1, ry - 0.02, D, DARK, S.wood);
    for (const z of [2.3, 5.0, 7.7]) {
      geo.box(-w, ey - 0.2, z - 0.09, w, ey, z + 0.09, DARK, S.wood, { aoB: 0.9 }); geo.box(-0.08, ey, z - 0.08, 0.08, ry - 0.1, z + 0.08, DARK, S.wood);
      for (const s of [-1, 1]) { if (z !== 5.0) geo.rod([s * (w - 0.2), ey - 0.85, z], [s * (w - 0.95), ey - 0.14, z], 0.055, DARK, S.wood, { seg: 4 }); geo.box(s * (w - 0.11) - 0.1, 0, z - 0.1, s * (w - 0.11) + 0.1, ey, z + 0.1, DARK, S.wood); geo.rod([s * 0.08, ey + 0.05, z], [s * w * 0.52, ey + (ry - ey) * 0.46, z], 0.06, DARK, S.wood, { seg: 4 }); }
    }
    // ---- הקיר האחורי: דלת האסם, ומעליה השלט
    K.back(0, () => {
      geo.box(-2.0, 0, -0.1, 2.0, 2.72, 0, CREAM, S.wood); for (const s of [-1, 1]) {
        const x0 = s > 0 ? 0.04 : -1.88, x1 = s > 0 ? 1.88 : -0.04; geo.box(x0, 0.05, -0.13, x1, 2.6, -0.09, RED, S.slats);
        for (const [a, b] of [[0.05, 0.2], [1.27, 1.4], [2.46, 2.6]]) geo.box(x0, a, -0.16, x1, b, -0.12, CREAM, S.wood, { aoB: 1 }); for (const x of [x0, x1 - 0.13]) geo.box(x, 0.05, -0.158, x + 0.13, 2.6, -0.12, CREAM, S.wood, { aoB: 0.95 });
        for (const [a, b] of [[0.2, 1.27], [1.4, 2.46]]) for (const f of [0, 1]) { const p = f ? x0 + 0.13 : x1 - 0.13, q = f ? x1 - 0.13 : x0 + 0.13; face(geo, [p - 0.07, a, -0.15], [p + 0.07, a, -0.15], [q + 0.07, b, -0.15], [q - 0.07, b, -0.15], [0, 0, -1], CREAM, S.wood); }
      }
      strip(K, 0, -0.6, 1.6, 0.5, [1, 0.86, 0.6], 2.6, 0);
    });
    // השלט תלוי בשרשראות מהקורה האמצעית — רואים אותו מיד מהדלת
    K.at(0, 5.0, 0, () => { brand(K, o.logo, 2.17, 0.56, 3.1, { c: DARK, e: 0.85, z: -0.04 }); for (const s of [-1.3, 1.3]) geo.rod([s, 2.78, 0], [s, ey - 0.18, 0], 0.02, '#2a2e33', S.metal, { seg: 4 }); });
    // ---- הדלפק: קרשים על חביות, ביצים, סלי תפוחים וצנצנות
    K.at(0, D - 2.15, 0, () => {
      K.counter(2.9, { d: 0.75, c: WOOD, k: S.wood, top: '#c8955a', topK: S.wood, till: 0.95, wx: 0.1, led: 0 });
      for (let i = 0; i < 6; i++) geo.box(-1.42 + i * 0.48, 0.1, -0.395, -0.98 + i * 0.48, 0.98, -0.37, i % 2 ? '#b98349' : '#96632f', S.wood, { skip: 'k' }); face(geo, [-1.4, 0.12, -0.402], [-1.24, 0.12, -0.402], [1.4, 0.96, -0.402], [1.24, 0.96, -0.402], [0, 0, -1], CREAM, S.wood); face(geo, [1.4, 0.12, -0.406], [1.24, 0.12, -0.406], [-1.4, 0.96, -0.406], [-1.24, 0.96, -0.406], [0, 0, -1], CREAM, S.wood);
      pickBasket(K, -1.05, 1.07, 0.0, 0.25, 0.19); for (const [x, z, r] of [[-1.15, -0.08, 0.07], [-0.98, -0.1, 0.075], [-1.05, 0.06, 0.08], [-0.92, 0.05, 0.07], [-1.18, 0.08, 0.07]]) geo.ball(x, 1.28, z, r, z > 0 ? '#c8281e' : '#d8482a', S.gloss, { seg: 6, rings: 3 });
      K.row('eggs', -0.62, -0.1, 1.07, -0.12, { sc: 0.95, u: 0 }); for (const [i, c] of [[0, '#8a1f2b'], [1, '#d9861e'], [2, '#5a2050']]) jam(K, 0.18 + i * 0.17, 1.07, -0.18, c, i % 2 ? '#2f6fa5' : '#c8281e');
      K.light(0, -0.9, 1.7, 0.6, [1, 0.84, 0.58]);
    });
    for (const s of [-1, 1]) { hay(K, s * 1.95, 0, D - 2.3, 0.85, 0.42, 0.55); milkCan(K, s * 1.75 + 0.02, 0.42, D - 2.3, 0.8); } K.solid(-2.4, D - 2.6, -1.5, D - 2.0, 1); K.solid(1.5, D - 2.6, 2.4, D - 2.0, 1);
    // ---- קיר התפוחים: שתי קומות של ארגזים מוטים (משמאל במסך)
    plaque(K, 'fm_apple', 420, 92, '#2f5a24', '#ffefb0', 'תפוחים מהמטע', { rim: '#e8cf7a' });
    K.right(4.35, () => {
      const L = 3.6; geo.box(-L / 2, 0, -1.02, L / 2, 0.28, 0, DARK, S.wood); geo.box(-L / 2, 0.28, -0.5, L / 2, 0.86, 0, '#8a5a30', S.wood);
      const A = [7, 5, 7, 2], B = [6, 7, 4, 5]; for (let k = 0; k < 4; k++) { const x = -L / 2 + L * (k + 0.5) / 4; tilted(K, x, 0.28, -0.5, 0.84, 0.56, A[k], { balls: 5 }); tilted(K, x, 0.86, -0.02, 0.84, 0.5, B[k], { balls: 5 }); tag(K, x + 0.2, 0.62, -1.05, '#fff6dc', '#2f5a24', 1.1); }
      geo.box(-1.3, 1.76, -0.26, 1.3, 2.35, -0.2, DARK, S.wood, { skip: '' }); K.sign('fm_apple', 0, 1.78, -0.27, 2.5, 0.55, 0.5); K.solid(-L / 2, -1.06, L / 2, 0, 1.3); strip(K, 0, -1.2, 1.2, 0.55, [1, 0.88, 0.64], L * 0.7, 0);
    });
    // כלי הגינה על הקיר, מתקן הזרעים, ושקי גרעינים מתחתיהם
    plaque(K, 'fm_tools', 250, 72, DARK, '#ffefb0', 'לגינה', {});
    K.right(7.75, () => { geo.box(-1.15, 2.2, -0.05, 1.15, 2.3, 0, DARK, S.wood); [['rake', -0.85], ['spade', -0.35], ['fork', 0.12], ['hoe', 0.6]].forEach(([k, x]) => gardenTool(K, x, k)); K.sign('fm_tools', 0, 2.42, -0.05, 1.3, 0.37, 0.4); for (let i = 0; i < 3; i++) sack(K, -0.72 + i * 0.68, 0, -0.42, 0.3, 0.52, ['#e8c65a', '#d9d2bc', '#8a5a2c'][i], { cone: 0.16 }); K.solid(-1.05, -0.74, 1.0, 0, 0.7); });
    // ---- קיר הריבות (מימין במסך): מדף עץ עבה, צנצנות תלת־ממדיות למעלה, ודבש
    plaque(K, 'fm_jam', 420, 92, '#8a1f2b', '#fff1d0', 'ריבות של סבא', { rim: '#ffd9a0' });
    K.left(5.55, () => {
      const L = 3.5; K.shelf(L, ['parcels', 'jars', 'jars', '@seeds|seeds|gloves'], { h: 1.95, n: 4, d: 0.46, c: WOOD, backC: '#5a3a1e', led: '#ffcf8a', price: '#fff1d0' });
      const C = ['#8a1f2b', '#d9861e', '#5a2050', '#c8392b', '#e8b02a', '#3a5a1e'], Lc = ['#c8281e', '#2f6fa5', '#f2d06a', '#2f8a4c']; for (let i = 0; i < 13; i++) jam(K, -L / 2 + 0.2 + i * 0.26, 1.98, -0.28, C[i % 6], Lc[i % 4], 1.45);
      geo.box(-1.2, 2.32, -0.28, 1.2, 2.86, -0.22, DARK, S.wood, { skip: '' }); K.sign('fm_jam', 0, 2.34, -0.29, 2.3, 0.5, 0.5);
    });
    K.left(8.35, () => { K.shelf(1.5, ['eggs', 'cheese', 'bread', '@gloves'], { h: 1.95, n: 4, d: 0.42, c: WOOD, backC: '#5a3a1e', led: '#ffcf8a', price: '#fff1d0' }); for (let i = 0; i < 3; i++) pickBasket(K, -0.48 + i * 0.48, 1.98, -0.22, 0.2, 0.17, ['#a5763c', '#c89a58', '#8f6230'][i]); }); // סלי קטיף
    // ---- ערימת הקש ליד הדלת, עם דלעות ותרנגולת
    K.left(2.55, () => { for (const [x, y, z, r] of [[-0.55, 0, -0.42, 0], [0.5, 0, -0.42, 0], [-0.1, 0, -1.02, 0.12], [-0.05, 0.42, -0.42, 0.06]]) hay(K, x, y, z, 1.0, 0.42, 0.56, r); pumpkin(K, 0.66, 0.42, -0.45, 0.2); pumpkin(K, 0.32, 0, -1.55, 0.17, '#f08a2a'); hen(K, -0.2, 0.84, -0.42, 0.5); hen(K, 0.95, 0, -1.2, 2.2, '#f1e8d8'); K.solid(-1.05, -1.3, 1.02, 0, 0.9); });
    for (const [x, z, r, n] of [[-3.2, 2.6, 0.95, 16], [1.9, 7.9, 0.7, 12], [-1.95, 5.0, 1.1, 18], [2.9, 2.0, 0.7, 14], [0.9, 4.4, 0.42, 12], [-1.95, 8.0, 0.7, 10]]) straw(K, x, z, r, n);
    // ---- עגלת העץ
    K.at(-1.95, 5.3, 0, () => {
      const a = 0.62, b = 1.05, y = 0.62; geo.box(-a, y - 0.06, -b, a, y, b, '#8a5a30', S.wood, { skip: '' });
      for (const s of [-1, 1]) { geo.box(s * a - 0.025, y, -b, s * a + 0.025, y + 0.3, b, '#a8733f', S.wood); geo.box(-a, y, s * b - 0.025, a, y + 0.26, s * b + 0.025, '#b98349', S.wood); K.at(s * (a + 0.09), 0.15, s > 0 ? -Math.PI / 2 : Math.PI / 2, () => wheel(K, 0, 0.5, 0, 0.47, RED)); geo.rod([s * 0.3, y - 0.05, -b], [s * 0.24, 0.12, -b - 0.85], 0.035, '#8a5a30', S.wood, { seg: 4 }); }
      heap(K, -a + 0.03, a - 0.03, y + 0.1, -b + 0.03, y + 0.36, -0.1, 7, 6); heap(K, -a + 0.03, a - 0.03, y + 0.3, -0.12, y + 0.42, b - 0.04, 1, 4);
      for (const [x, z, r] of [[-0.3, 0.25, 0.24], [0.28, 0.35, 0.27], [0.0, 0.7, 0.22]]) pumpkin(K, x, y + 0.3, z, r, z > 0.3 ? '#e8761e' : '#f09030');
      K.solid(-a - 0.16, -b - 0.5, a + 0.16, b, 1.0);
    });
    // ---- פנסי אסם
    for (const [x, z] of [[1.5, 3.4], [-1.5, 3.4], [1.5, 6.6], [-1.5, 6.6]]) { K.pendant(x, z, 2.62, { style: 'cone', color: '#2f3a34', r: 0.24, top: ey + (ry - ey) * (1 - 1.5 / w), lr: 1.9, i: 0.55, c: [1, 0.78, 0.46] }); }
    K.person(2.85, 4.9, { yaw: Math.PI / 2, act: 'browse' }); K.person(-3.35, 6.4, { yaw: -Math.PI / 2, act: 'browse' }); K.person(1.0, D - 3.45, { yaw: Math.PI, kind: 'queue', act: 'wait' }); K.person(2.8, 3.9, { yaw: Math.PI / 2, kind: 'kid', role: 'kid', act: 'browse' });
  },
};
