// מסעדה ביתית: טרקוטה ועץ כהה, תאי ספסלים מרופדים בבורדו, מפות משובצות באדום, אור נמוך וחם — ומאחור מטבח פתוח ומואר עם כיריים, סירים ומחבתות נחושת.
import { row } from '../goods.js';
import { face, bottle3, strip } from './food_parts.js';
import { paperBag, takeBox, soup } from './shapes_stock.js';
row('copper', (g, w, h, r) => { // מחבתות וסירים תלויים על מוט
  g.fillStyle = '#5a3a20'; g.fillRect(0, 0, w, 7);
  for (let i = 0; i < 8; i++) {
    const x = 32 + i * 64, R = 20 + (i * 7 % 3) * 4, c = i % 4 === 3 ? ['#7d858c', '#d5dbe0'] : ['#a8522a', '#f0a468'];
    g.fillStyle = '#2a2320'; g.fillRect(x - 2.5, 4, 5, 34); g.fillStyle = c[0]; g.beginPath(); g.arc(x, h - R - 3, R, 0, 7); g.fill();
    const q = g.createRadialGradient(x - 7, h - R - 11, 2, x, h - R - 3, R); q.addColorStop(0, c[1]); q.addColorStop(0.6, c[0]); q.addColorStop(1, 'rgba(50,15,5,.9)'); g.fillStyle = q; g.beginPath(); g.arc(x, h - R - 3, R - 3, 0, 7); g.fill();
  }
  void r;
});
const RED = '#7e1f26';
export default {
  id: 'restaurant', W: 8.8, D: 10, H: 3.4,
  floor: ['#7d4c2d', 10], wall: '#c98a62', back: '#eee9dc', backK: 11, wains: { h: 1.05, c: '#5b3520' }, ceil: '#d9b98a', trim: '#33200f', frame: '#33200f',
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: 0.4, z: 5.6, yaw: Math.PI * 1.15, pitch: -0.02 }],
  build(K, o) {
    const { S, COL, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2, dk = '#5b3520', zp = D - 2.75;
    // ---- המחיצה: קיר עם פתח רחב למטבח, משקוף עץ והשלט
    const cx = 0, ow = 2.45, hy = 2.3;
    for (const [a, b] of [[-w, cx - ow], [cx + ow, w]]) { geo.box(a, 0, zp - 0.1, b, 1.05, zp + 0.1, dk, S.wood); geo.box(a, 1.05, zp - 0.1, b, H, zp + 0.1, '#c98a62', S.plaster); K.solid(a, zp - 0.1, b, zp + 0.1, 3); }
    for (const s of [-1, 1]) geo.box(cx + s * ow - 0.09, 0, zp - 0.16, cx + s * ow + 0.09, H, zp + 0.14, '#4a2b18', S.wood);
    geo.box(cx - ow, hy, zp - 0.14, cx + ow, H, zp + 0.1, dk, S.wood); geo.box(cx - ow - 0.15, hy - 0.08, zp - 0.2, cx + ow + 0.15, hy + 0.04, zp + 0.12, '#7a4a2a', S.wood);
    { const q = K.labels.ratio(o.logo), lh = Math.min(0.72, H - hy - 0.24); K.sign(o.logo, cx, hy + 0.14, zp - 0.16, lh * q, lh, 0.7); K.light(cx, zp - 0.7, 1.6, 0.5); }
    // הדלפק בפתח: מנות חמות תחת מנורות חימום
    K.at(cx, zp, 0, () => {
      K.counter(2 * ow - 0.2, { d: 0.75, h: 1.0, c: dk, top: '#c89a62', topK: S.wood, till: 1.75, wx: 0.9, led: '#ffb860' });
      geo.box(-2.1, 1.05, -0.3, 0.35, 1.12, 0.3, COL.steel, S.metal); K.row('dishes', -2.05, 0.3, 1.1, -0.22, { sc: 1.0, deep: 0, jit: 0, glow: 0.25, u: 0 }); K.row('dishes', -2.05, 0.3, 1.12, 0.06, { sc: 1.0, deep: 0, jit: 0, glow: 0.2, u: 0.2 });
      for (const x of [-1.7, -0.9, -0.1]) K.pendant(x, 0, 1.78, { style: 'cone', color: '#b5502f', r: 0.15, lr: 1.0, i: 0.8, c: [1, 0.66, 0.36], top: hy });
      for (let i = 0; i < 5; i++) geo.cyl(1.05, 1.05 + i * 0.022, 0.08, 0.13, 0.018, '#f7f3ea', S.gloss, { seg: 10 });
    });
    // מהתפריט: טייק־אוויי ארוז, מרק, קופסת קינוחים
    K.at(cx, zp, 0, () => { const y = 1.05; paperBag(K, 0.52, y, 0, 0.23, 0.3); takeBox(K, 0.79, y, -0.08, 0.24, 0.09, 0.2, '#c99a62', '#7a4a2a'); takeBox(K, 0.79, y + 0.09, -0.08, 0.23, 0.09, 0.19, '#c99a62', '#7a4a2a', '#e8902a'); takeBox(K, 1.29, y, -0.12, 0.22, 0.1, 0.18, '#f2a9b8', '#fff4f0', '#6b3517'); soup(K, 2.08, y, -0.1, '#d9601e', 0.12); });
    // ---- המטבח: כיריים עם להבות וסירים, קולט אדים, מחבתות תלויות, מדף כלים
    K.back(-0.35, () => {
      geo.box(-1.55, 0, -0.75, 1.55, 0.88, 0, COL.steel, S.metal); geo.box(-1.55, 0.88, -0.78, 1.55, 0.92, 0, '#23262b', S.metal);
      for (const x of [-1, 0, 1]) { geo.box(x - 0.42, 0.22, -0.765, x + 0.42, 0.62, -0.75, '#2b3036', S.gloss, { skip: 'k' }); geo.box(x - 0.36, 0.67, -0.8, x + 0.36, 0.7, -0.77, COL.chrome, S.chrome); }
      for (const [x, r, h, c] of [[-1.1, 0.27, 0.42, '#c3cad0'], [-0.4, 0.22, 0.27, '#b5482f'], [0.32, 0.3, 0.52, '#c3cad0'], [1.08, 0.24, 0.3, '#2f5f7a']]) {
        geo.cyl(x, 0.925, -0.4, r * 0.8, 0.05, '#ff8a2a', S.glow, { seg: 9, caps: '', e: 200 }); geo.cyl(x, 0.97, -0.4, r, h, c, S.metal, { seg: 12, top: '#d8893a' }); geo.torus(x, 0.97 + h, -0.4, r, 0.018, '#dfe4e8', S.chrome, { seg: 10, tube: 3 });
        for (const s of [-1, 1]) geo.box(x + s * (r + 0.05) - 0.05, 0.9 + h, -0.45, x + s * (r + 0.05) + 0.05, 0.94 + h, -0.35, '#23262b', S.gloss);
        K.light(x, -0.7, 0.8, 0.5, [1, 0.55, 0.25]);
      }
      const y0 = 2.12, y1 = 2.62, st = '#aab2b9'; // קולט
      face(geo, [-1.7, y0, -0.95], [1.7, y0, -0.95], [1.1, y1, -0.4], [-1.1, y1, -0.4], [0, 0, -1], st, S.metal, 1); for (const s of [-1, 1]) face(geo, [s * 1.7, y0, -0.95], [s * 1.7, y0, 0], [s * 1.1, y1, 0], [s * 1.1, y1, -0.4], [s, 0, 0], st, S.metal, 0.85);
      geo.box(-1.7, y0 - 0.1, -0.96, 1.7, y0, 0, '#c4ccd2', S.metal); geo.box(-1.5, y0 - 0.11, -0.7, 1.5, y0 - 0.1, -0.3, '#fff0d0', S.lamp); geo.box(-1.1, y1, -0.4, 1.1, H, 0, st, S.metal);
      K.row('copper', -1.65, 1.65, y0 - 0.5, -0.985, { sc: 1.08, deep: 0, jit: 0, u: 0 }); K.solid(-1.6, -0.8, 1.6, 0, 1); strip(K, 0, -1.0, 1.7, 1.0, [1, 0.9, 0.74], 2, 0);
    });
    K.back(w - 1.35, () => K.shelf(2.3, ['pots', 'plates', 'plates', 'jars', 'oil'], { h: 2.3, n: 5, d: 0.42, c: '#c4ccd2', k: S.metal, backC: '#dfe3e4', price: 0 }));
    K.back(-w + 1.0, () => { geo.box(-0.75, 0, -0.75, 0.75, 2.15, 0, '#c4ccd2', S.metal); geo.box(-0.01, 0.1, -0.765, 0.01, 2.1, -0.75, '#4a5258', S.plain); for (const s of [-1, 1]) geo.box(s * 0.08 - 0.02, 0.9, -0.81, s * 0.08 + 0.02, 1.5, -0.77, COL.chrome, S.chrome); K.solid(-0.75, -0.78, 0.75, 0, 2.1); });
    for (const x of [-2.2, 1.9]) K.lampPanel(x, D - 1.6, 1.3, 0.35, { r: 2.0, i: 0.95, c: [1, 0.95, 0.84] });
    K.person(-0.5, D - 1.3, { yaw: Math.PI, kind: 'worker', act: 'stock' });
    // ---- אוכל על שולחן: צלחות, מרק, לחם, קנקן
    const food = (a, b, t) => { const y = 0.785; for (const [x, z, c] of [[-a, 0, '#c8653a'], [a, 0.02, '#e0902a']]) { geo.cyl(x, y, z, 0.13, 0.018, '#fbf8f0', S.gloss, { seg: 10 }); geo.cyl(x, y + 0.018, z, 0.09, 0.035, c, S.plain, { seg: 8, r2: 0.06 }); } geo.cyl(0, y, b, 0.05, 0.2, t ? '#d88a2a' : '#7a1f2a', S.gloss, { seg: 7, r2: 0.035 }); geo.cyl(0.02, y, -b, 0.1, 0.06, '#a8703f', S.wood, { seg: 8, r2: 0.13, top: '#d9a35a' }); };
    // ---- תאי הספסלים (ימין המסך)
    const bench = () => { geo.box(-0.68, 0.08, -0.3, 0.68, 0.34, 0.26, '#3f2414', S.wood); geo.box(-0.68, 0.34, -0.32, 0.68, 0.47, 0.14, RED, S.gloss); for (let i = 0; i < 4; i++) geo.box(-0.67 + i * 0.336, 0.47, 0.08, -0.67 + (i + 1) * 0.336 - 0.02, 1.08, 0.2, i % 2 ? RED : '#8c2830', S.gloss, { skip: 'kb' }); geo.box(-0.7, 0.08, 0.2, 0.7, 1.1, 0.27, dk, S.wood); geo.box(-0.72, 1.08, 0.06, 0.72, 1.15, 0.29, '#7a4a2a', S.wood); K.solid(-0.7, -0.3, 0.7, 0.27, 1.1); for (const s of [-0.33, 0.33]) K.person(s, -0.06, { kind: 'sit', act: 'eat' }); };
    const bz = []; for (let z = 1.75; z + 1.75 < zp - 0.1; z += 1.98) bz.push(z);
    bz.forEach((z, i) => { const x = -w + 0.78; K.at(x, z, Math.PI, bench); K.at(x, z + 1.72, 0, bench); K.at(x, z + 0.86, 0, () => { geo.box(-0.66, 0.73, -0.36, 0.66, 0.785, 0.36, '#9a6236', S.wood); geo.box(-0.05, 0, -0.05, 0.05, 0.73, 0.05, COL.dark, S.metal); geo.box(-0.66, 0.785, -0.13, 0.66, 0.79, 0.13, '#efe6d2', S.fabric, { skip: 'b' }); food(0.36, 0.0, i % 2); K.solid(-0.66, -0.34, 0.66, 0.34, 0.75); }); K.pendant(x + 0.05, z + 0.86, 1.95, { style: 'dome', color: '#b5402a', r: 0.27, lr: 1.55, i: 1.15, c: [1, 0.72, 0.42] }); });
    // ---- שולחנות עם מפה משובצת (שמאל המסך)
    K.label('restaurant_cloth', 160, 160, (g, a) => { g.fillStyle = '#fbf5ea'; g.fillRect(0, 0, a, a); const s = a / 10; for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { const k = (i % 2) + (j % 2); if (k) { g.fillStyle = k === 2 ? '#c41f1f' : 'rgba(214,60,50,.62)'; g.fillRect(i * s, j * s, s, s); } } });
    const uv = K.labels.uv('restaurant_cloth'), cl = (r) => { const y = 0.785, e = 95, d = 0.3, u2 = uv ? [uv[0], uv[1], uv[2], uv[1] + (uv[3] - uv[1]) * 0.3] : null; if (!uv) return; geo.quad([-r, y, r], [r, y, r], [r, y, -r], [-r, y, -r], [0, 1, 0], '#ffffff', S.sign, 1, { uv, e }); for (let i = 0; i < 4; i++) K.at(0, 0, i * Math.PI / 2, () => geo.quad([r + 0.02, y - d, -r - 0.03], [-r - 0.02, y - d, -r - 0.03], [-r, y, -r], [r, y, -r], [0, 0, -1], '#ffffff', S.sign, [0.7, 0.7, 1, 1], { uv: u2, e: 70 })); };
    for (let z = 2.75, i = 0; z < zp - 0.9; z += 2.15, i++) K.at(w - 1.6, z, 0, () => {
      cl(0.48); geo.cyl(0, 0, 0, 0.26, 0.03, COL.dark, S.metal, { seg: 9 }); geo.cyl(0, 0.03, 0, 0.05, 0.7, '#3f2414', S.wood, { seg: 6, caps: '' }); K.solid(-0.42, -0.42, 0.42, 0.42, 0.75); food(0.24, 0.2, !(i % 2));
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; K.at(Math.sin(a) * 0.82, Math.cos(a) * 0.82, a, () => K.chair({ c: '#8a5230', act: 'eat', kid: i === 0 && k === 1 })); }
      K.pendant(0, 0, 2.05, { style: 'dome', color: '#e8c98a', r: 0.29, lr: 1.75, i: 1.15, c: [1, 0.72, 0.42] });
    });
    // ---- שולחן הסלטים באמצע: קערות צבעוניות על קרח, מתחת למנורה כפולה
    K.at(-1.72, 4.5, Math.PI / 2, () => {
      geo.box(-1.0, 0.1, -0.36, 1.0, 0.86, 0.36, dk, S.wood); geo.box(-0.95, 0, -0.31, 0.95, 0.1, 0.31, COL.black, S.plain); geo.box(-1.06, 0.86, -0.42, 1.06, 0.92, 0.42, '#c89a62', S.wood); geo.box(-0.98, 0.92, -0.34, 0.98, 0.95, 0.34, '#e4eef0', S.gloss);
      ['#d8332a', '#4f9a3a', '#f0b81e', '#7a2f63', '#ee7a1c', '#f1e6c4', '#7fb84a', '#a8452a', '#e8d9b0', '#3f7a34'].forEach((c, i) => { const x = -0.8 + (i % 5) * 0.4, z = i < 5 ? -0.17 : 0.17; geo.cyl(x, 0.94, z, 0.1, 0.09, '#fbf8f0', S.gloss, { seg: 9, r2: 0.155, caps: '' }); geo.ball(x, 1.0, z, 0.145, c, S.plain, { seg: 7, rings: 2, half: true, sy: 0.6 }); });
      for (const s of [-1, 1]) geo.box(s * 1.0 - 0.03, 0.92, -0.03, s * 1.0 + 0.03, 1.42, 0.03, '#c79a45', S.metal); geo.box(-1.03, 1.4, -0.12, 1.03, 1.45, 0.12, '#7a4a2a', S.wood); K.led(-0.95, 1.385, 0, 0.95, '#ffd9a0', 1);
      K.solid(-1.05, -0.42, 1.05, 0.42, 1); strip(K, 0, 0, 1.3, 0.95, [1, 0.78, 0.5], 1.6, 0);
    });
    // ---- קירות: תמונות, צלחות, מנורות קיר; תקרת קורות
    for (const [z, p] of [[2.9, 'pic0'], [4.95, 'pic2']]) K.right(z, () => K.picture(p, 1.85, 1.2, 0.85)); K.left(2.6, () => K.picture('pic2', 1.95, 1.05, 0.74)); K.left(4.6, () => K.picture('pic0', 1.95, 1.05, 0.74));
    for (const z of [3.92, 5.97]) K.right(z, () => { geo.box(-0.03, 1.8, -0.12, 0.03, 1.86, 0, '#c79a45', S.metal); geo.cyl(0, 1.84, -0.14, 0.1, 0.17, '#ffd9a0', S.lamp, { seg: 7, r2: 0.06, caps: '' }); K.light(0, -0.4, 1.0, 0.6, [1, 0.68, 0.36]); });
    K.at(w - 1.0, zp - 0.13, 0, () => { K.sign(o.menu, -0.15, 1.3, 0, 1.2, 1.2 / K.labels.ratio(o.menu), 0.5); });
    for (let z = 1.5; z < zp; z += 1.7) geo.box(-w, H - 0.18, z - 0.09, w, H, z + 0.09, '#5b3520', S.wood, { skip: 'tlr' });
    K.at(w - 0.55, 1.0, 0, () => K.plant({ kind: 'bush', s: 1.05, pot: '#b5502f' }));
    K.at(-w + 0.75, zp - 0.4, 0, () => { geo.box(-0.45, 0, -0.18, 0.45, 0.95, 0.2, dk, S.wood); for (const [x, c] of [[-0.25, '#7a1f2a'], [-0.08, '#c98a2a'], [0.12, '#7a1f2a']]) bottle3(K, x, 0.95, 0, c, '#f7ecd4', 1); K.solid(-0.45, -0.2, 0.45, 0.25, 1); });
    for (const z of [2.6, 4.9]) K.light(0, z, 1.9, 0.55, [1, 0.74, 0.48]);
  },
};
