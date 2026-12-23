// עולם הצעצועים: קירות תכלת עם עננים, מדפים בכל הצבעים, רכבת על מסילה גבוהה סביב החדר, דובי ענק, מגדלי קוביות אותיות ובלונים.
import { rcCar, puzzle } from './shapes_stock.js';
const C = ['#e23b34', '#f7b91e', '#2fa657', '#2f7fd8', '#f07a24', '#8a4fc4'];
export default {
  id: 'toys', W: 9.6, D: 9.2, H: 3.8,
  floor: ['#e8c890', 10], wall: '#a6e2ff', back: '#a6e2ff', wains: { h: 0.55, c: '#f7c52e', k: 1 }, ceil: '#fbf7ea', trim: '#e23b34', frame: '#e23b34',
  build(K, o) {
    const { S, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2, ty = Math.min(2.72, H - 0.95), tx = Math.max(1.78, W * 0.2);
    // שטיח "כביש" עגול ושביל צבעוני אל הדלפק
    const path = ['#e23b34', '#f7b91e', '#2fa657', '#2f7fd8']; const n0 = Math.floor((D - 4.6) / 0.75); for (let i = 0; i < n0; i++) K.floor(-0.75, 1.7 + i * 0.75, 0.75, 2.4 + i * 0.75, path[i % 4], S.carpet, 0, H, 0.012);
    // עננים על הקירות
    const cloud = (x, y, s) => { for (const [dx, dy, r] of [[-0.3, 0, 0.2], [0, 0.08, 0.28], [0.32, 0, 0.19]]) { const q = 8, z = -0.01 - (dx + 0.3) * 0.01; for (let i = 0; i < q / 2; i++) { const t = (k) => k / q * Math.PI * 2, P = (k) => [x + (dx + Math.cos(t(k)) * r) * s, y + (dy + Math.sin(t(k)) * r) * s, z]; geo.quad(P(q - i), P(q - i - 1), P(i + 1), P(i), [0, 0, -1], '#ffffff', S.glow); } } };
    for (const side of ['left', 'right']) for (const [z, s] of [[2.3, 0.9], [D * 0.5, 1.15], [D - 2, 0.9]]) K[side](z, () => cloud(0, H - 0.42, s), 0.01);
    // מדפים: כל תא בצבע אחר, הסחורה על רקע בהיר
    const bay = (L, c, goods) => { K.shelf(L, goods, { h: 2.1, n: 4, d: 0.44, c, k: S.gloss, backC: '#fff3d6', price: '#ffffff', topC: c }); };
    const a = 1.75, b = D - 2.1, n = Math.max(3, Math.round((b - a) / (D > 11 ? 2.1 : 1.55))), L = (b - a) / n;
    for (let i = 0; i < n; i++) { K.left(a + L * (i + 0.5), () => bay(L - 0.05, C[i % 6], ['toys', i % 2 ? 'gifts' : 'toys', 'toys', 'toys'])); if (i > 0) K.right(a + L * (i + 0.5), () => bay(L - 0.05, C[(i + 3) % 6], ['toys', 'toys', i % 2 ? 'toys' : 'gifts', 'toys'])); }
    for (const s of [-1, 1]) K.light(s * (w - 0.9), (a + b) / 2, 1.2, 0.75, [1, 0.94, 0.8], 0, b - a);
    // המסילה הגבוהה: מדף סביב שלושת הקירות, אדנים, ורכבת צבעונית
    const rail = (L2) => { geo.box(-L2 / 2, ty - 0.07, -0.5, L2 / 2, ty, -0.08, '#c98a4a', S.wood); for (const z of [-0.38, -0.2]) geo.box(-L2 / 2, ty, z - 0.015, L2 / 2, ty + 0.03, z + 0.015, '#8a929b', S.metal, { skip: 'b' }); const m = Math.round(L2 / 2.2); for (let i = 0; i <= m; i++) { const x = -L2 / 2 + 0.2 + (L2 - 0.4) * i / m; geo.box(x - 0.03, ty - 0.32, -0.12, x + 0.03, ty - 0.07, 0, '#e23b34', S.gloss); geo.box(x - 0.03, ty - 0.12, -0.44, x + 0.03, ty - 0.07, 0, '#e23b34', S.gloss); } };
    K.left(D / 2 + 0.7, () => rail(D - 1.6), 0.02); K.right(D / 2 + 0.7, () => rail(D - 1.6), 0.02); K.back(0, () => rail(W - 0.2), 0.02);
    const wheels = (xs) => { for (const x of xs) geo.rod([x, ty + 0.1, -0.47], [x, ty + 0.1, -0.11], 0.075, '#23262b', S.gloss, { seg: 6 }); };
    const loco = (x) => K.at(x, 0, 0, () => { wheels([-0.26, -0.02, 0.24]); geo.box(-0.36, ty + 0.12, -0.43, 0.36, ty + 0.2, -0.15, '#23262b', S.gloss); geo.rod([-0.42, ty + 0.34, -0.29], [0.1, ty + 0.34, -0.29], 0.135, '#e23b34', S.gloss, { seg: 9 }); geo.box(-0.44, ty + 0.24, -0.39, -0.41, ty + 0.44, -0.19, '#f7b91e', S.gloss); geo.box(0.08, ty + 0.2, -0.45, 0.36, ty + 0.58, -0.13, '#2f7fd8', S.gloss); geo.box(0.04, ty + 0.58, -0.48, 0.4, ty + 0.63, -0.1, '#f7b91e', S.gloss); K.panel(0.22, ty + 0.38, -0.455, 0.16, 0.14, '#fff3c8', S.glow); geo.cyl(-0.28, ty + 0.45, -0.29, 0.045, 0.16, '#23262b', S.gloss, { seg: 7, r2: 0.075 }); geo.ball(-0.08, ty + 0.49, -0.29, 0.06, '#f7b91e', S.gloss, { seg: 6, rings: 4 }); });
    const car = (x, c, load) => K.at(x, 0, 0, () => { wheels([-0.18, 0.18]); geo.box(-0.3, ty + 0.12, -0.43, 0.3, ty + 0.34, -0.15, c, S.gloss, { top: '#3a2a1c' }); geo.rod([-0.42, ty + 0.16, -0.29], [-0.28, ty + 0.16, -0.29], 0.02, '#23262b', S.metal, { seg: 4 }); if (load) load.forEach((q, i) => geo.box(-0.24 + i * 0.17, ty + 0.3, -0.38, -0.1 + i * 0.17, ty + 0.44 + (i % 2) * 0.05, -0.2, q, S.gloss)); });
    K.back(0, () => { loco(1.75); car(2.5, '#2fa657', ['#f7b91e', '#e23b34', '#2f7fd8']); car(3.24, '#f07a24', ['#8a4fc4', '#2fa657', '#f7b91e']); if (w > 4.4) car(3.98, '#2f7fd8', ['#e23b34', '#f7b91e', '#e23b34']); }, 0.02);
    K.left(D * 0.6, () => { car(0.8, '#8a4fc4', ['#f7b91e', '#2fa657', '#f07a24']); loco(0); }, 0.02);
    // מתחת למחירון: מכונית שלט ופאזלים (התפריט)
    K.right(a + L * 0.5, () => { const q = L - 0.14, h = 0.6, pw = Math.min(0.4, (q - 0.84) / 2); geo.box(-q / 2, 0, -0.42, q / 2, h - 0.04, 0, '#2f7fd8', S.gloss); geo.box(-q / 2 - 0.03, h - 0.04, -0.45, q / 2 + 0.03, h, 0, '#ffffff', S.gloss); rcCar(K, -q / 2 + 0.26, h, -0.24); puzzle(K, q / 2 - pw * 1.5 - 0.09, h, -0.2, 'pic1', C[5], pw, pw * 0.74); puzzle(K, q / 2 - pw * 0.5 - 0.04, h, -0.24, 'pic0', C[4], pw, pw * 0.74); K.solid(-q / 2, -0.45, q / 2, 0.05, 0.9); });
    // הדלפק עם גגון פסים, ומעליו השלט
    const cx = -W * 0.06;
    K.at(cx, D - 1.9, 0, () => {
      const cw = 3.0; K.counter(cw, { c: '#2f7fd8', k: S.gloss, top: '#ffffff', topK: S.gloss, accent: '#f7b91e', logo: o.logo, till: 1.05 });
      for (const s of [-1, 1]) geo.box(s * (cw / 2 + 0.02) - 0.04, 0, -0.36, s * (cw / 2 + 0.02) + 0.04, 2.0, -0.28, '#ffffff', S.gloss);
      const N = 10, X = (i) => -cw / 2 - 0.2 + (cw + 0.4) * i / N; for (let i = 0; i < N; i++) { const c = i % 2 ? '#ffffff' : '#e23b34'; geo.quad([X(i + 1), 1.98, -0.62], [X(i), 1.98, -0.62], [X(i), 2.36, -0.05], [X(i + 1), 2.36, -0.05], [0, 0.83, -0.55], c, S.fabric, [0.9, 0.9, 1, 1]); K.panel((X(i) + X(i + 1)) / 2, 1.8, -0.62, X(1) - X(0), 0.18, c, S.fabric); }
    });
    K.back(cx, () => { K.shelf(3.4, ['toys', 'gifts', 'toys', 'toys'], { h: 2.2, n: 4, d: 0.36, c: '#f7b91e', k: S.gloss, backC: '#fff3d6', price: '#ffffff' }); });
    { const r = K.labels.ratio(o.logo), sw = Math.min(3.0, W * 0.32), sh = sw / r; K.at(cx, D - 2.45, 0, () => { K.sign(o.logo, 0, 2.42, 0.36, sw, sh, 0.9); geo.box(-sw / 2 - 0.05, 2.37, 0.37, sw / 2 + 0.05, 2.47 + sh, 0.42, '#f7b91e', S.gloss); }); }
    // דובי: כדורים. s — קנה מידה (1 = יושב בגובה 1.35 מ')
    const bear = (c, c2, s, bow) => { const B = (x, y, z, r, cc, q = {}) => geo.ball(x * s, y * s, z * s, r * s, cc, S.fabric, { seg: 7, rings: 4, ...q }); B(0, 0.42, 0, 0.42, c, { seg: 9, rings: 5, sy: 1.08 }); B(0, 0.42, -0.14, 0.32, c2, { sy: 1.05 }); B(0, 1.02, -0.02, 0.32, c, { seg: 9, rings: 5 }); B(0, 0.95, -0.25, 0.15, c2, { sy: 0.8 }); B(0, 1.0, -0.38, 0.05, '#23262b', { seg: 6, rings: 4 }); for (const q of [-1, 1]) { B(q * 0.24, 1.28, 0, 0.12, c, { seg: 6, rings: 4 }); B(q * 0.24, 1.28, -0.06, 0.075, c2, { seg: 5, rings: 3 }); B(q * 0.12, 1.09, -0.29, 0.038, '#17181b', { seg: 4, rings: 3 }); B(q * 0.42, 0.56, -0.12, 0.15, c, { seg: 6, rings: 4, sy: 1.6 }); B(q * 0.28, 0.16, -0.42, 0.17, c, { seg: 6, rings: 4, sz: 1.5 }); B(q * 0.28, 0.17, -0.65, 0.11, c2, { seg: 6, rings: 3, sz: 0.5 }); } geo.box(-0.2 * s, 0.7 * s, -0.36 * s, -0.03 * s, 0.82 * s, -0.3 * s, bow, S.gloss); geo.box(0.03 * s, 0.7 * s, -0.36 * s, 0.2 * s, 0.82 * s, -0.3 * s, bow, S.gloss); K.solid(-0.5 * s, -0.6 * s, 0.5 * s, 0.4 * s, 1.3 * s); };
    K.at(W * 0.27, D - 2.75, -0.25, () => { geo.cyl(0, 0, -0.08, 0.95, 0.22, '#e23b34', S.gloss, { seg: 16, top: '#f7b91e' }); K.at(0, 0, 0, () => bear('#b5763a', '#ecc792', 1.45, '#e23b34'), 0.22); K.solid(-0.85, -0.9, 0.85, 0.75, 1.5); K.light(0, -1, 1.7, 0.7); });
    // מגדלי קוביות עם אותיות
    K.label('toys_abc', 256, 64, (g, lw, lh) => { ['א', 'ב', 'ג', 'ד'].forEach((t, i) => { g.fillStyle = '#fff8e4'; g.fillRect(i * 64, 0, 64, lh); g.fillStyle = C[i]; g.font = '900 54px Rubik,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, i * 64 + 32, lh / 2 + 4); }); });
    const uv = K.labels.uv('toys_abc'); const cube = (x, y, z, s, c, l, a) => K.at(x, z, a, () => { geo.box(-s / 2, 0, -s / 2, s / 2, s, s / 2, c, S.gloss, { aoB: 0.8 }); const u = uv[0] + (uv[2] - uv[0]) * l / 4, u1 = u + (uv[2] - uv[0]) / 4 * 0.98; for (const r of [0, Math.PI / 2, -Math.PI / 2]) K.at(0, 0, r, () => K.panel(0, s * 0.14, -s / 2 - 0.006, s * 0.72, s * 0.72, '#ffffff', S.sign, { uv: [u, uv[1], u1, uv[3]], e: 70 })); }, y);
    const tower = (x, z, s, list) => K.at(x, z, 0, () => { let y = 0; list.forEach((c, i) => { cube((i % 2 ? 0.04 : -0.03), y, 0, s, c, i % 4, (i * 0.37) % 0.5 - 0.2); y += s; }); K.solid(-s / 2, -s / 2, s / 2, s / 2, y); });
    tower(W * 0.21, D * 0.34, 0.42, [C[0], C[3], C[1], C[2]]); tower(W * 0.21 + 0.55, D * 0.34 + 0.22, 0.42, [C[4], C[5]]); K.at(W * 0.21 + 0.1, D * 0.34 - 0.5, 0, () => cube(0, 0, 0, 0.42, C[2], 2, 0.4)); K.solid(W * 0.21 - 0.1, D * 0.34 - 0.75, W * 0.21 + 0.35, D * 0.34 - 0.25, 0.4);
    // שולחן משחק נמוך עם קופסאות ורכבת עץ
    K.at(-tx, D * 0.42, 0, () => { K.table(1.7, 1.15, ['toys', 'toys', 'toys'], { h: 0.62, c: '#2fa657', k: S.gloss, sc: 1 }); });
    K.light(0, D / 2, W * 0.62, 0.3, [1, 0.95, 0.82], 0, D); // אור מילוי אחיד לכל החדר (בלי תפרים בין כתמי האור)
    if (D > 11) for (const s of [-1, 1]) K.at(s * tx, D * 0.62 + s * 0.2, 0, () => K.table(1.9, 1.2, ['toys', 'gifts', 'toys'], { h: 0.62, c: s < 0 ? '#e23b34' : '#f7b91e', k: S.gloss, sc: 1 }));
    // בלונים
    for (const [x, z, yb] of [[-tx, D * 0.42 + 0.3, 0.8], [W * 0.21, D * 0.34, 1.7]]) for (let i = 0; i < 4; i++) { const t = i * 2.094, r = i ? 0.26 : 0, X2 = x + Math.cos(t) * r, Z2 = z + Math.sin(t) * r, y = H - 0.55 - (i % 2) * 0.2; geo.ball(X2, y, Z2, 0.17, C[(i + (x > 0 ? 2 : 0)) % 6], S.gloss, { seg: 6, rings: 4, sy: 1.2 }); geo.rod([X2, y - 0.2, Z2], [x, yb, z], 0.006, '#ffffff', S.plain, { seg: 3 }); }
    for (const s of [-1, 1]) K.light(s * (w - 0.8), D - 0.7, 1.5, 0.7, [1, 0.94, 0.8]); K.light(0, D - 0.6, 1.2, 0.5, [1, 0.94, 0.8], W * 0.5, 0);
    // קופסת קפיץ־הפתעות ליד החלון (רק בעיר)
    if (o.city) K.at(w - 0.75, 1.0, 0, () => cube(0, 0, 0, 0.5, C[5], 0, 0.3));
    K.right(a + L * 0.5, () => { K.sign(o.menu, 0, 0.95, -0.03, Math.min(1.35, L - 0.1), Math.min(1.35, L - 0.1) / K.labels.ratio(o.menu), 0.5); });
    [[-W * 0.22, 0.26], [W * 0.22, 0.26], [-W * 0.22, 0.6], [W * 0.24, 0.72]].forEach(([x, z], i) => K.pendant(x, D * z, H - 0.62, { style: 'dome', color: C[i], r: 0.3, lr: 2.2, i: 0.95, c: [1, 0.9, 0.72] }));
    K.person(-tx + 1.2, D * 0.46, { kind: 'kid', role: 'kid', yaw: -Math.PI / 2, act: 'browse' }); K.person(W * 0.27 - 1.25, D - 3.3, { kind: 'kid', role: 'kid', yaw: Math.PI * 0.62, act: 'browse' }); K.person(cx - 0.7, D - 3.05, { kind: 'queue', act: 'wait', yaw: Math.PI }); K.person(-w + 1.2, D * 0.62, { yaw: -Math.PI / 2, act: 'browse' });
  },
};
