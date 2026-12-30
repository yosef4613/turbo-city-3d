// גלידרייה: ורוד ומנטה, רצפת שחמט ורודה, קיר פסים, ויטרינה ארוכה עם גבעות גלידה בכל הצבעים, גביע ענק, שרפרפי כרום וכדורי אור צבעוניים.
import { face, awning, stool, strip } from './food_parts.js';
import { tub, sorbet } from './shapes_stock.js';
const PINK = '#f29cb3', MINT = '#8fd8bf', CREAM = '#fff4e4', ROSE = '#e2557c';
const TASTE = ['#fff1cf', '#5b2c17', '#f58bab', '#9fdc8a', '#f7c23a', '#8b5aa8', '#ff9a4a', '#fffaf2', '#c98a45', '#d8324a', '#7cc7e8', '#f7d9a0'];
export default {
  id: 'icecream', W: 8.8, D: 8.8, H: 3.4,
  floor: ['#fff0ea', 9, 6], wall: '#ffc4d4', back: '#fff3ec', wains: { h: 1.0, c: '#9adcc6', k: 1 }, ceil: '#fff6f0', trim: ROSE, frame: '#f4f0ea',
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: -0.6, z: 4.7, yaw: Math.PI * 0.86, pitch: -0.12 }],
  build(K, o) {
    const { S, COL, geo, glass } = K, W = K.W, D = K.D, H = K.H, w = W / 2, s6 = 0.6;
    for (let i = Math.ceil(-w / s6); i < w / s6; i++) for (let j = 0; j < D / s6; j++) if ((i + j) % 2) K.floor(Math.max(-w, i * s6), j * s6, Math.min(w, (i + 1) * s6), Math.min(D, (j + 1) * s6), '#f08aa6', S.stone, 6, H, 0.006);
    // קיר אחורי בפסים
    const n = 22, sw = W / n; for (let i = 0; i < n; i += 2) K.at(0, D - 0.012, 0, () => K.panel(-w + sw * (i + 0.5), 1.0, 0, sw, H - 1.0, '#f28fab', S.plaster, { ao: 0.95 }));
    // ---- הויטרינה: גוף מעוגל, מגשים משופעים, שתי שורות של גבעות גלידה, זכוכית נטויה
    const cx = -0.75, cz = D - 2.35, L = 4.6;
    K.at(cx, cz, 0, () => {
      const P = [[-0.36, 0], [-0.5, 0.2], [-0.56, 0.45], [-0.55, 0.72], [-0.5, 0.86]];
      for (let i = 0; i < 4; i++) face(geo, [-L / 2, P[i][1], P[i][0]], [L / 2, P[i][1], P[i][0]], [L / 2, P[i + 1][1], P[i + 1][0]], [-L / 2, P[i + 1][1], P[i + 1][0]], [0, 0, -1], i === 2 ? CREAM : MINT, S.gloss, [0.6 + i * 0.1, 0.6 + i * 0.1, 0.7 + i * 0.1, 0.7 + i * 0.1]);
      for (const s of [-1, 1]) { face(geo, [s * L / 2, 0, -0.36], [s * L / 2, 0, 0.45], [s * L / 2, 1.42, 0.45], [s * L / 2, 0.86, -0.5], [s, 0, 0], MINT, S.gloss, 0.9); }
      geo.box(-L / 2, 0, 0.4, L / 2, 0.86, 0.45, CREAM, S.gloss);
      face(geo, [-L / 2, 0.84, -0.5], [L / 2, 0.84, -0.5], [L / 2, 1.02, 0.42], [-L / 2, 1.02, 0.42], [0, 1, 0], '#e9eef0', S.metal, 0.9);
      const m = 10, tw = (L - 0.1) / m;
      for (let r = 0; r < 2; r++) for (let i = 0; i < m; i++) {
        const x = -L / 2 + 0.05 + tw * (i + 0.5), z = -0.27 + r * 0.42, y = 0.89 + r * 0.085, c = TASTE[(i * 5 + r * 7) % TASTE.length];
        geo.box(x - tw / 2 + 0.015, y - 0.05, z - 0.19, x + tw / 2 - 0.015, y + 0.03, z + 0.19, '#c4ccd2', S.metal, { top: c, skip: 'bk' });
        geo.ball(x, y + 0.02, z, 0.19, c, S.gloss, { seg: 7, rings: 2, half: true, sx: 1, sy: 0.85 + (i % 3) * 0.12, sz: 0.88 });
        geo.ball(x + 0.05, y + 0.17, z + 0.02, 0.09, c, S.gloss, { seg: 5, rings: 2, half: true });
        if (i % 2) for (const [dx, dz] of [[-0.08, -0.09], [0.0, -0.14], [0.09, -0.07]]) geo.box(x + dx - 0.02, y + 0.13, z + dz - 0.02, x + dx + 0.02, y + 0.16, z + dz + 0.02, ['#d8324a', '#5b2c17', '#fff4e4'][(i + r) % 3], S.plain, { skip: 'lrkb' });
      }
      face(glass, [-L / 2, 0.86, -0.52], [L / 2, 0.86, -0.52], [L / 2, 1.42, -0.2], [-L / 2, 1.42, -0.2], [0, 0, -1], '#ffffff');
      geo.box(-L / 2 - 0.02, 1.42, -0.24, L / 2 + 0.02, 1.47, 0.47, CREAM, S.marble); K.led(-L / 2, 1.385, -0.12, L / 2, '#fff1d8', 1); for (const s of [-1, 0, 1]) geo.box(s * (L / 2 - 0.02) - 0.015, 0.95, 0.4, s * (L / 2 - 0.02) + 0.015, 1.42, 0.43, COL.chrome, S.chrome);
      // על הזכוכית: ערימות גביעים וכוסות
      for (let i = 0; i < 7; i++) geo.cyl(-1.9 + i * 0.17, 1.47, 0.18, 0.018, 0.26, i % 2 ? '#d99a4e' : '#c98238', S.plain, { seg: 6, r2: 0.075 });
      for (let i = 0; i < 5; i++) geo.cyl(1.2 + i * 0.19, 1.47, 0.16, 0.055, 0.12 + (i % 3) * 0.06, [ROSE, '#fffaf2', MINT][i % 3], S.gloss, { seg: 7, r2: 0.075 });
      K.solid(-L / 2, -0.55, L / 2, 0.47, 1.4); strip(K, 0, -0.8, 1.2, 0.65, [1, 0.93, 0.84], L * 0.8, 0); strip(K, 0, 0, 0.7, 0.6, [1, 0.95, 0.88], L * 0.9, 0);
      K.person(0.2, 0.95, { kind: 'worker', act: 'serve' });
    });
    // על הזכוכית: קופסאות משפחתיות וסורבה פירות (התפריט)
    K.at(cx, cz, 0, () => { const y = 1.47; tub(K, -0.62, y, 0.16, '#f58bab', ROSE); tub(K, -0.38, y, 0.16, '#5b2c17', MINT); tub(K, -0.5, y + 0.172, 0.17, '#9fdc8a', '#f7c23a'); sorbet(K, 0.72, y, 0.12, '#ff8a3a', '#f2d23a'); sorbet(K, 0.93, y, 0.14, '#d8324a', '#ff9ab0'); });
    K.at(2.55, cz + 0.05, 0, () => { K.counter(1.7, { d: 0.8, h: 1.05, c: ROSE, k: S.gloss, top: CREAM, till: 0.45, wx: 0.1, logo: o.logo, led: '#ffe0ea' }); geo.cyl(-0.45, 1.1, 0, 0.17, 0.03, COL.chrome, S.chrome, { seg: 10 }); for (const [a, c] of [[0, '#f58bab'], [2.1, '#5b2c17'], [4.2, '#fff1cf']]) { const x = -0.45 + Math.cos(a) * 0.09, z = Math.sin(a) * 0.09; geo.cyl(x, 1.13, z, 0.012, 0.17, '#d99a4e', S.plain, { seg: 6, r2: 0.05 }); geo.ball(x, 1.33, z, 0.062, c, S.gloss, { seg: 6, rings: 4 }); } });
    // סוכך פסים מעל, ומאחור צנצנות סוכריות והמחירון
    K.at(0, D - 0.06, 0, () => { const a = cx - L / 2 - 0.1, b = 3.5; K.at(0, 0, 0, () => awning(K, a, b, H - 0.14, -1.15, 2.58, -2.15, ROSE, '#fffaf4', 18, 0.2)); for (const x of [a, b]) geo.rod([x, 2.58, -2.15], [x, H, -2.1], 0.018, COL.chrome, S.chrome, { seg: 4 }); });
    K.back(-1.6, () => { for (const [y, g] of [[1.12, 'candy'], [1.62, 'candy'], [2.12, 'jars']]) { geo.box(-1.6, y - 0.04, -0.34, 1.6, y, 0, '#fffaf4', S.gloss); K.row(g, -1.55, 1.55, y, -0.26, { sc: 1 }); K.led(-1.55, y - 0.065, -0.27, 1.55, '#ffd6e2', 0.9); } geo.box(-1.6, 0, -0.45, 1.6, 0.92, 0, MINT, S.gloss); K.solid(-1.6, -0.45, 1.6, 0, 0.9); });
    K.back(1.35, () => { K.sign(o.menu, 0, 1.15, -0.06, 1.55, 1.55 / K.labels.ratio(o.menu), 0.6); });
    // ---- הגביע הענק
    const gx = w - 1.0, gz = 4.35;
    K.at(gx, gz, 0, () => {
      geo.cyl(0, 0, 0, 0.42, 0.16, MINT, S.gloss, { seg: 14 }); geo.cyl(0, 0.16, 0, 0.3, 0.1, CREAM, S.gloss, { seg: 12 });
      const y0 = 0.2, h = 1.3, r0 = 0.07, r1 = 0.46, nn = 12; geo.cyl(0, y0, 0, r0, h, '#dc9a48', S.plain, { seg: 14, r2: r1, caps: '', aoB: 0.75 });
      const p = (i, t) => { const a = i / nn * Math.PI * 2, r = r0 + (r1 - r0) * t + 0.006; return [Math.cos(a) * r, y0 + h * t, Math.sin(a) * r]; };
      for (let i = 0; i < nn; i++) for (const d of [-1, 1]) { geo.rod(p(i, 0.12), p(i + d * 0.8, 0.52), 0.012, '#a8642a', S.plain, { seg: 3 }); geo.rod(p(i + d * 0.8, 0.52), p(i + d * 1.6, 0.98), 0.014, '#a8642a', S.plain, { seg: 3 }); }
      geo.cyl(0, y0 + h - 0.06, 0, r1 + 0.03, 0.12, '#e8ae60', S.plain, { seg: 14 });
      geo.ball(0, 1.78, 0, 0.52, '#f77fa2', S.gloss, { seg: 11, rings: 6, sy: 0.88 }); for (let i = 0; i < 7; i++) { const a = i * 0.9; geo.ball(Math.cos(a) * 0.45, 1.56 - (i % 2) * 0.05, Math.sin(a) * 0.45, 0.12, '#f77fa2', S.gloss, { seg: 5, rings: 3, sy: 1.3 }); }
      geo.ball(0, 2.3, 0, 0.42, '#fff3d6', S.gloss, { seg: 12, rings: 6, sy: 0.9 }); geo.ball(0, 2.7, 0, 0.31, '#5b2c17', S.gloss, { seg: 10, rings: 6 }); geo.ball(0.04, 3.02, 0, 0.095, '#d8202f', S.gloss, { seg: 7, rings: 5 });
      for (let i = 0; i < 12; i++) { const a = i * 2.4, e = 0.5 + (i % 3) * 0.18; geo.box(Math.cos(a) * 0.4 * Math.cos(e) - 0.03, 2.3 + Math.sin(e) * 0.36, Math.sin(a) * 0.4 * Math.cos(e) - 0.03, Math.cos(a) * 0.4 * Math.cos(e) + 0.03, 2.35 + Math.sin(e) * 0.36, Math.sin(a) * 0.4 * Math.cos(e) + 0.03, [ROSE, '#4fb8e0', '#f7c23a', '#5fc48a'][i % 4], S.plain, { skip: 'kb' }); }
      geo.box(0.22, 2.72, -0.05, 0.34, 3.12, 0.05, '#dc9a48', S.plain); K.solid(-0.42, -0.42, 0.42, 0.42, 2.9); K.light(0, -0.6, 1.2, 0.5);
    });
    // ---- שולחנות ושרפרפים
    const tab = (x, z, k, c, kid) => K.at(x, z, 0, () => {
      geo.cyl(0, 0.72, 0, 0.42, 0.045, CREAM, S.marble, { seg: 16 }); geo.cyl(0, 0.7, 0, 0.435, 0.035, c, S.gloss, { seg: 16, caps: '' }); geo.cyl(0, 0.03, 0, 0.04, 0.68, COL.chrome, S.chrome, { seg: 7, caps: '' }); geo.cyl(0, 0, 0, 0.25, 0.03, COL.chrome, S.chrome, { seg: 11 });
      for (let i = 0; i < k; i++) { const a = i / k * Math.PI * 2 + 0.6; stool(K, Math.sin(a) * 0.72, Math.cos(a) * 0.72, a, c, { kid: kid === i }); }
      for (const [dx, dz, a, b] of [[-0.14, -0.1, '#f58bab', '#fff1cf'], [0.15, 0.08, '#5b2c17', '#9fdc8a']]) { geo.cyl(dx, 0.765, dz, 0.04, 0.09, '#eaf6fa', S.gloss, { seg: 8, r2: 0.085, caps: '' }); geo.ball(dx - 0.03, 0.87, dz, 0.055, a, S.gloss, { seg: 5, rings: 3 }); geo.ball(dx + 0.035, 0.875, dz + 0.02, 0.055, b, S.gloss, { seg: 5, rings: 3 }); }
      K.solid(-0.33, -0.33, 0.33, 0.33, 0.7);
    });
    tab(-w + 1.35, 3.1, 4, ROSE, 1); tab(-w + 1.35, 5.1, 3, '#4fb89a', 0); tab(w - 1.45, 2.35, 3, '#4fb89a', 2);
    // עיטורים: ניאון, סוכריות על הקיר, כדורי אור בצבעי גלידה, צמח
    K.label('icecream_neon', 500, 180, (g, a, b) => { g.font = '900 150px Rubik,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.lineJoin = 'round'; g.lineWidth = 26; g.strokeStyle = '#b81f55'; g.strokeText('גלידה', a / 2, b / 2 + 6); g.fillStyle = '#fff2f6'; g.fillText('גלידה', a / 2, b / 2 + 6); });
    K.left(6.0, () => { K.sign('icecream_neon', 0, 1.62, -0.05, 2.7, 0.97, 1); strip(K, 0, -0.5, 1.3, 0.5, [1, 0.6, 0.75], 1.6, 0); }); K.right(4.35, () => K.light(0, -0.6, 1.4, 0.5));
    for (const side of ['left', 'right']) for (let i = 0; i < 26; i++) K[side](1.4 + ((i * 0.618) % 1) * (D - 2.6), () => { const y = 1.35 + ((i * 0.377) % 1) * 1.8, h = 0.13, dx = (i % 3 - 1) * 0.05; if (side === 'left' && y > 1.6 && y < 2.75) return; face(geo, [-0.025 + dx, y, -0.012], [0.025 + dx, y, -0.012], [0.025 - dx, y + h, -0.012], [-0.025 - dx, y + h, -0.012], [0, 0, -1], ['#ffffff', ROSE, '#4fb8e0', '#f7c23a', '#5fc48a'][i % 5], S.plain); });
    const gl = [[-w + 1.35, 3.1, '#ff7fa4'], [-w + 1.45, 5.1, '#6fdcb4'], [w - 1.45, 2.35, '#ffd257'], [-1.35, 4.2, '#ffd257'], [1.35, 4.2, '#6fdcb4']];
    for (const s of [-1, 1]) strip(K, s * (w - 0.5), D * 0.45, 1.6, 0.6, [1, 0.92, 0.88], 0, D * 0.6); strip(K, 0, D - 0.3, 1.2, 1.75, [1, 0.94, 0.9], W * 0.9, 0); for (const z of [2.0, 4.4]) K.light(0, z, 1.9, 0.5, [1, 0.94, 0.86]);
    gl.forEach(([x, z, c], i) => { const y = 2.45 + (i % 2) * 0.12; geo.rod([x, y + 0.2, z], [x, H, z], 0.012, COL.chrome, S.chrome, { seg: 3 }); geo.ball(x, y, z, 0.2, c, S.glow, { seg: 9, rings: 5, e: 90 }); geo.cyl(x, y + 0.18, z, 0.1, 0.07, ROSE, S.gloss, { seg: 8, r2: 0.04 }); K.light(x, z, 2.1, 0.8, [1, 0.88, 0.76], 0.2, 0.2); });
    for (const x of [-2.6, -0.8, 1.0, 2.7]) K.light(x, cz + 0.6, 1.5, 0.6, [1, 0.92, 0.82]);
    K.person(-0.9, cz - 1.15, { yaw: Math.PI, kind: 'queue', act: 'wait' }); K.person(-1.6, cz - 1.05, { yaw: Math.PI, kind: 'kid', role: 'kid', act: 'browse' });
  },
};
