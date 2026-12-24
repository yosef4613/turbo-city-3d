// שוק העיר — היכל שוק מקורה: קמרון ברזל ירוק־ים עם חלון ענק מקושת, ארבעה דוכנים עם סוככי פסים, ערימות פירות וירקות, שקי תבלינים עם קונוסים,
// חביות זיתים, מאזניים תלויים, ומחרוזות נורות מצד לצד.
import { shade } from '../geom.js';
import { awning, face, barrelV, strip } from './food_parts.js';
import { heap, tag, sack, hangScale, bulbs, pennants, fill, plaque, brand } from './shapes_food.js';

const TEAL = '#2b7f7c', CREAM = '#f6efdc';
export default {
  id: 'market', W: 11, D: 12.4, H: 4.9,
  floor: ['#c4b394', 11, 45], wall: '#ecd9b0', back: '#ecd9b0', wains: { h: 1.0, c: '#a5623e', k: 23 }, ceil: '#3f7472', trim: '#5a3a26', frame: TEAL,
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: 0.2, z: 5.6, yaw: Math.PI * 0.76, pitch: -0.1 }],
  build(K, o) {
    const { S, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2;
    fill(K, 0.27, [1, 0.94, 0.82]);
    // ---- קורות הברזל, וחלון גג לאורך ההיכל
    for (const s of [-1, 1]) geo.quad([s * 1.35 - 0.75, H - 0.02, 1.0], [s * 1.35 + 0.75, H - 0.02, 1.0], [s * 1.35 + 0.75, H - 0.02, D - 0.8], [s * 1.35 - 0.75, H - 0.02, D - 0.8], [0, -1, 0], '#ffffff', S.sky, 1);
    for (const s of [-2.1, -0.6, 0.6, 2.1]) geo.box(s - 0.04, H - 0.1, 0.9, s + 0.04, H, D - 0.7, TEAL, S.gloss, { skip: 't' });
    for (let z = 2.2; z < D - 0.8; z += 2.5) {
      const y0 = 3.95, y1 = H - 0.12; geo.box(-w, y0 - 0.07, z - 0.06, w, y0 + 0.07, z + 0.06, TEAL, S.gloss, { aoB: 1 }); geo.box(-w, y1, z - 0.05, w, y1 + 0.1, z + 0.05, TEAL, S.gloss);
      const n = 8, st = W / n; for (let i = 0; i < n; i++) geo.rod([-w + st * i, i % 2 ? y1 : y0, z], [-w + st * (i + 1), i % 2 ? y0 : y1, z], 0.03, shade(TEAL, 1.2), S.gloss, { seg: 4 });
      for (const s of [-1, 1]) { geo.box(s * (w - 0.1) - 0.09, 0, z - 0.09, s * (w - 0.1) + 0.09, y0, z + 0.09, TEAL, S.gloss); face(geo, [s * (w - 0.2), y0 - 0.8, z], [s * (w - 0.2), y0 - 0.06, z], [s * (w - 1.0), y0 - 0.06, z], [s * (w - 0.3), y0 - 0.32, z], [0, 0, -1], TEAL, S.gloss); }
    }
    // ---- הקיר האחורי: חלון מקושת, ומתחתיו השלט
    K.back(0, () => {
      const R = 2.35, y = 3.02, n = 12, P = (i, r) => { const a = Math.PI * i / n; return [Math.cos(a) * r, y + Math.sin(a) * r * 0.72, -0.03]; };
      for (let i = 0; i < n; i += 2) face(geo, [0, y, -0.03], P(i, R), P(i + 1, R), P(i + 2, R), [0, 0, -1], '#ffffff', S.sky, 1);
      for (let i = 0; i < n; i++) { const a = P(i, R), b = P(i + 1, R); geo.rod([a[0], a[1], -0.07], [b[0], b[1], -0.07], 0.07, TEAL, S.gloss, { seg: 4 }); }
      for (let i = 2; i < n; i += 2) { const a = P(i, R); geo.rod([0, y, -0.06], [a[0], a[1], -0.06], 0.028, TEAL, S.gloss, { seg: 4 }); }
      geo.box(-R - 0.1, y - 0.1, -0.14, R + 0.1, y, 0, TEAL, S.gloss);
      brand(K, o.logo, 2.2, 0.66, 3.6, { c: '#5a3018', e: 0.85, z: -0.12 }); strip(K, 0, -0.7, 1.7, 0.5, [1, 0.9, 0.7], 3, 0);
    });
    // ---- ארבעת הדוכנים. מסגרת של קיר: x לאורך הקיר, ‎-z אל המעבר
    plaque(K, 'mk_veg', 250, 78, '#b7281e', '#fff6d8', 'ירקות', { rim: '#fff6d8' }); plaque(K, 'mk_fruit', 250, 78, '#1f6f3a', '#ffe48a', 'פירות', { rim: '#ffe48a' }); plaque(K, 'mk_olive', 250, 78, '#1c4f86', '#fff6d8', 'זיתים', { rim: '#fff6d8' }); plaque(K, 'mk_nuts', 250, 78, '#c26a10', '#fffbe8', 'פיצוחים', { rim: '#fffbe8' });
    const L = 3.7, zB = -1.0, zF = -2.1; // zB — גב הדוכן, zF — שפת המעבר
    const stall = (side, zc, c1, sign, body) => K[side](zc, () => {
      geo.box(-L / 2, 0, zF + 0.1, L / 2, 0.52, zB, '#8a5a32', S.wood); for (let i = 0; i < 5; i++) { const x = -L / 2 + L * (i + 0.5) / 5; geo.box(x - L / 10 + 0.03, 0.08, zF + 0.075, x + L / 10 - 0.03, 0.46, zF + 0.1, '#b07a45', S.wood, { skip: 'k' }); }
      geo.box(-L / 2, 0.52, zB - 0.06, L / 2, 1.02, zB, '#7a4c28', S.wood);
      for (const s of [-1, 1]) { face(geo, [s * L / 2, 0.5, zF + 0.1], [s * L / 2, 0.5, zB], [s * L / 2, 1.02, zB], [s * L / 2, 0.66, zF + 0.1], [s, 0, 0], '#8a5a32', S.wood, 0.9); geo.box(s * L / 2 - 0.035, 0, zF - 0.02, s * L / 2 + 0.035, 2.4, zF + 0.05, CREAM, S.gloss); geo.box(s * L / 2 - 0.035, 0, zB - 0.03, s * L / 2 + 0.035, 2.85, zB + 0.04, CREAM, S.gloss); }
      body();
      awning(K, -L / 2 - 0.15, L / 2 + 0.15, 2.9, zB + 0.1, 2.42, zF - 0.35, c1, CREAM, 9, 0.2); face(geo, [-L / 2 - 0.15, 2.41, zF - 0.34], [L / 2 + 0.15, 2.41, zF - 0.34], [L / 2 + 0.15, 2.89, zB + 0.1], [-L / 2 - 0.15, 2.89, zB + 0.1], [0, -1, 0], shade(c1, 0.6), S.fabric, 0.9);
      for (const s of [-1, 1]) face(geo, [s * (L / 2 + 0.15), 2.42, zF - 0.35], [s * (L / 2 + 0.15), 2.9, zB + 0.1], [s * (L / 2 + 0.15), 2.42, zB + 0.1], [s * (L / 2 + 0.15), 2.42, zF - 0.1], [s, 0, 0], shade(c1, 0.9), S.fabric);
      geo.box(-0.74, 2.17, zF - 0.42, 0.74, 2.66, zF - 0.365, '#5a3018', S.wood, { skip: '' }); K.sign(sign, 0, 2.2, zF - 0.43, 1.4, 0.437, 0.7);
      K.solid(-L / 2 - 0.04, zF, L / 2 + 0.04, zB, 1.1); strip(K, 0, zF + 0.3, 1.2, 0.6, [1, 0.92, 0.74], L * 0.75, 0);
    });
    const bins = (list) => () => { const n = list.length, b = L / n; list.forEach((i, k) => { const x0 = -L / 2 + b * k, x1 = x0 + b; heap(K, x0 + 0.03, x1 - 0.03, 0.6, zF + 0.12, 1.1, zB - 0.06, i, 3); if (k) geo.box(x0 - 0.018, 0.5, zF + 0.1, x0 + 0.018, 0.7, zB - 0.06, '#b98348', S.wood, { aoB: 1 }); tag(K, (x0 + x1) / 2, 0.86, zF + 0.16, k % 2 ? '#ffffff' : '#ffe14a'); }); };
    stall('right', 3.75, '#c8281e', 'mk_veg', () => { bins([0, 1, 7, 3, 6])(); hangScale(K, 1.3, zF + 0.05, 1.72, 2.5); K.person(-0.7, -0.55, { kind: 'worker', act: 'serve' }); });
    stall('left', 3.75, '#1f7a42', 'mk_fruit', () => { bins([2, 7, 5, 4, 2])(); hangScale(K, -1.3, zF + 0.05, 1.72, 2.5, '#1f6f3a'); });
    stall('right', 8.2, '#1f5f9c', 'mk_olive', () => { // קערות זיתים, חמוצים וגבינות
      geo.box(-L / 2, 0.52, zF + 0.1, L / 2, 0.74, zB - 0.4, '#a87242', S.wood); const C = ['#4a5a1e', '#2a1a22', '#7a9a2a', '#c8392b', '#8aa83a', '#5a3a4a'];
      for (let k = 0; k < 6; k++) { const x = -L / 2 + 0.33 + k * 0.605, z = zF + 0.42; geo.cyl(x, 0.74, z, 0.2, 0.16, k % 2 ? '#e9e2d0' : '#2f6fa5', S.gloss, { seg: 10, r2: 0.27, caps: '' }); geo.ball(x, 0.85, z, 0.25, C[k], S.gloss, { seg: 9, rings: 2, half: true, sy: 0.55 }); }
      K.row('cheese', -L / 2 + 0.05, L / 2 - 0.05, 1.02, zB - 0.02, { sc: 0.9 });
    });
    stall('left', 8.2, '#e08a1a', 'mk_nuts', () => { // מגשי פיצוחים ופירות יבשים, ומעליהם צנצנות
      const C = ['#b5762f', '#e2c48a', '#7a4422', '#c85a1e', '#5a2e1a', '#d9a04a', '#8a2a34']; for (let k = 0; k < 7; k++) { const x = -L / 2 + 0.27 + k * 0.527; geo.box(x - 0.23, 0.52, zF + 0.12, x + 0.23, 0.72, zB - 0.36, k % 2 ? '#d9b27a' : '#c49a5c', S.wood); geo.cyl(x, 0.72, (zF + zB) / 2 - 0.1, 0.235, 0.24, C[k], S.plain, { seg: 8, r2: 0.03, caps: '', aoB: 0.7 }); tag(K, x, 0.9, zF + 0.13, '#ffffff', '#8a5a30', 0.8); }
      K.row(['candy', 'jars'], -L / 2 + 0.05, L / 2 - 0.05, 1.02, zB - 0.02, { sc: 0.9 });
    });
    // ---- במת שקי התבלינים, ומולה חביות החמוצים
    const spice = ['#c8281e', '#e8a81e', '#8a4a1e', '#d9601a', '#5f7a2a', '#f0cf4a', '#6b2a22', '#b8902e'];
    K.at(1.75, 5.85, 0, () => { geo.box(-0.72, 0, -1.3, 0.72, 0.14, 1.3, '#9a6a3a', S.wood); for (let k = 0; k < 8; k++) { const x = (k % 2 ? 0.35 : -0.35), z = -0.96 + Math.floor(k / 2) * 0.64, y = 0.14; sack(K, x, y, z, 0.28, 0.38 + Math.floor(k / 2) * 0.05, spice[k], { scoop: k % 3 === 0, cone: 0.32 }); tag(K, x + 0.02, y + 0.62 + Math.floor(k / 2) * 0.05, z - 0.24, '#fffbe8', '#5a3018', 0.8); } K.solid(-0.74, -1.32, 0.74, 1.32, 0.9); });
    K.at(-1.75, 5.7, 0, () => { const C = ['#7a9a2a', '#3a4a1a', '#c8a03a', '#9ab83a']; for (let k = 0; k < 4; k++) { const x = k % 2 ? 0.36 : -0.32, z = -0.75 + Math.floor(k / 2) * 0.86 + (k % 2) * 0.12; barrelV(K, x, 0, z, 0.33, 0.8, k % 2 ? '#a06a38' : '#8a5a30', { seg: 9, top: '#3a2414' }); geo.ball(x, 0.79, z, 0.255, C[k], S.gloss, { seg: 8, rings: 2, half: true, sy: 0.4 }); } });
    // ---- הדלפק: משטח עץ, מאזניים, ולצידיו פרחים ולחם
    K.at(0, D - 2.35, 0, () => {
      K.counter(2.9, { d: 0.72, c: '#1f6f3a', k: S.gloss, top: '#d9a868', topK: S.wood, till: 0.55, wx: 0, led: 0 });
      for (let i = 0; i < 7; i++) geo.box(-1.4 + i * 0.41, 0.1, -0.372, -1.05 + i * 0.41, 0.98, -0.36, i % 2 ? CREAM : '#2b8a4c', S.wood, { skip: 'k' });
      for (let k = 0; k < 2; k++) K.at(-0.95 + k * 0.62, 0.06, 0, () => { geo.box(-0.27, 1.07, -0.24, 0.27, 1.22, 0.24, '#c08a50', S.wood); heap(K, -0.25, 0.25, 1.2, -0.23, 1.3, 0.22, k ? 2 : 0, 4); });
      hangScale(K, 1.18, 0.05, 1.75, 3.9); K.light(0, -0.9, 1.7, 0.55, [1, 0.88, 0.66]);
    });
    K.back(-w + 1.5, () => K.sign(o.menu, 0, 1.2, -0.08, 1.75, 1.75 / K.labels.ratio(o.menu), 0.55));
    K.back(-w + 1.5, () => { geo.box(-0.9, 0, -0.55, 0.9, 0.5, 0, '#8a5a32', S.wood); K.row('bread', -0.85, 0.85, 0.5, -0.48, { sc: 1.1 }); K.solid(-0.9, -0.55, 0.9, 0, 0.8); });
    K.back(w - 1.6, () => { const F = [0.32, 0.62, 0.92]; F.forEach((y, i) => { geo.box(-1.05, 0, -0.95 + i * 0.32, 1.05, y, -0.63 + i * 0.32, '#7a4c28', S.wood); K.row('flowers', -1.0, 1.0, y, -0.86 + i * 0.32, { sc: 1.25 }); }); K.solid(-1.05, -0.95, 1.05, 0, 1.2); });
    // מאחורי המוכר: לחם שכונתי, ערכות ניקיון ומארזים לבית הספר (התפריט)
    K.back(0, () => K.shelf(2.9, ['jars', '@cleankit', 'bread', '@school|cleankit'], { h: 2.03, n: 4, d: 0.4, c: '#a5703f', backC: '#e9d9b4', price: CREAM, led: '#ffd9a0' }));
    // ---- מחרוזות הנורות, ומנורות מעל הדוכנים
    for (const [z, s] of [[2.9, 1], [5.4, -1], [7.9, 1]]) bulbs(K, [-w + 0.3, 3.85, z - 0.6 * s], [w - 0.3, 3.85, z + 0.6 * s], 0.42, 11);
    for (const x of [-1.3, 1.3]) K.pendant(x, D - 2.5, 3.0, { style: 'cone', color: '#c8281e', r: 0.26, top: 3.9, lr: 1.8, i: 0.7 });
    const FL = ['#c8281e', '#ffe14a', '#1f7a42', '#f6efdc', '#1f5f9c', '#e08a1a']; for (const s of [-1, 1]) for (const [a, b] of [[2.3, 4.6], [4.8, 7.1], [7.3, 9.6], [9.8, D - 0.1]]) pennants(K, [s * (w - 0.08), 3.8, a], [s * (w - 0.08), 3.8, b], 0.28, 6, FL);
    K.person(2.95, 4.1, { yaw: Math.PI / 2, act: 'browse' }); K.person(-2.95, 4.4, { yaw: -Math.PI / 2, act: 'browse' }); K.person(-2.75, 5.35, { yaw: -Math.PI / 2, kind: 'kid', role: 'kid', act: 'browse' });
    K.person(0.95, D - 3.6, { yaw: Math.PI, kind: 'queue', act: 'wait' });
  },
};
