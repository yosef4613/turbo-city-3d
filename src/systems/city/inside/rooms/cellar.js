// מרתף הכרם: אבן ועץ כהה, קשתות אבן לרוחב החדר, קירות של בקבוקים שוכבים, חביות ענק, שולחן טעימות לאור נרות ונברשת גלגל עגלה.
// נבנה גם בקניון (גדול יותר, עם במת חלון ראווה ב-1.4 המטרים הראשונים) — הכול לפי K.W / K.D / K.H.
import { row } from '../goods.js';
import { face, barrelH, barrelV, candle, bottle3, strip } from './food_parts.js';
import { giftBasket } from './shapes_stock.js';
import { wineGlass } from './shapes_sit.js';
row('winerack', (g, w, h, r) => { // בקבוקים שוכבים: פקקים ותחתיות בתוך סריג אלכסוני
  g.fillStyle = '#2a170c'; g.fillRect(0, 0, w, h); const st = 24;
  for (let j = 0; j < 5; j++) for (let i = 0; i < 23; i++) {
    const x = i * st + (j % 2) * st / 2, y = 6 + j * 21; if (r() < 0.07) continue;
    const c = [['#3c6a42', '#86b880'], ['#6b2440', '#b8506c'], ['#7a5522', '#d0a858'], ['#2f4a56', '#7698a4']][Math.floor((i + j * 3) / 5) % 4];
    g.fillStyle = c[0]; g.beginPath(); g.arc(x, y, 9.4, 0, 7); g.fill(); g.strokeStyle = c[1]; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, 8, 3.2, 5.6); g.stroke();
    g.fillStyle = ['#b32536', '#c9a23a', '#e9dfc4', '#7c1f2b'][Math.floor((i + j * 3) / 5) % 4]; g.beginPath(); g.arc(x, y, 4.6, 0, 7); g.fill(); g.fillStyle = 'rgba(255,240,210,.55)'; g.beginPath(); g.arc(x - 1.5, y - 1.6, 1.5, 0, 7); g.fill();
  }
});
const ST = '#b39a78', WD = '#5a3820', DK = '#33200f';
export default {
  id: 'cellar', W: 8.8, D: 10, H: 3.6,
  floor: ['#8a7760', 9, 5], wall: '#a58c6c', wallK: 23, back: '#a58c6c', backK: 23, ceil: '#7a664e', trim: '#4a3826', frame: DK,
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: 0, z: 5.6, yaw: Math.PI * 0.74, pitch: -0.04 }],
  build(K, o) {
    const { S, COL, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2, am = [1, 0.66, 0.34];
    // ---- הקשתות: עמודים צמודים לקיר, אבני קשת, ומילוי עד התקרה
    const zA = 1.75, zB = D - 2.5, nb = Math.max(2, Math.round((zB - zA) / 2.5)), bl = (zB - zA) / nb, N = 10, th = 0.24, ys = Math.min(1.95, H - 1.4), px = 0.42;
    const arch = (z) => {
      const a = w - px * 0.62, top = H - 0.42, p = (i, k) => { const t = Math.PI * i / N; return [Math.cos(t) * (a + k), ys + Math.sin(t) * (top - ys + k)]; };
      for (const s of [-1, 1]) { geo.box(s * w, 0, z - th, s * (w - px), ys, z + th, ST, S.brick); geo.box(s * w, 0, z - th - 0.05, s * (w - px - 0.06), 0.3, z + th + 0.05, '#8f7a5c', S.stone); geo.box(s * w, ys - 0.12, z - th - 0.05, s * (w - px - 0.07), ys + 0.02, z + th + 0.05, '#cbb48e', S.plain); K.solid(s * w - (s > 0 ? px : 0), z - th, s * w + (s > 0 ? 0 : px), z + th, 3); }
      for (let i = 0; i < N; i++) {
        const A = p(i, 0), B = p(i + 1, 0), A2 = p(i, 0.3), B2 = p(i + 1, 0.3), c = i % 2 ? '#c9b189' : '#ab936e';
        face(geo, [A[0], A[1], z - th], [B[0], B[1], z - th], [B[0], B[1], z + th], [A[0], A[1], z + th], [0, -1, 0], '#9c8663', S.brick, 0.8);
        const cl = (q) => [Math.max(-w, Math.min(w, q[0])), Math.min(H, q[1])], a2 = cl(A2), b2 = cl(B2);
        for (const s of [-1, 1]) { const zz = z + s * (th + 0.03), z2 = z + s * th; face(geo, [A[0], A[1], zz], [B[0], B[1], zz], [b2[0], b2[1], zz], [a2[0], a2[1], zz], [0, 0, s], c, S.plaster, 0.95); face(geo, [a2[0], a2[1], z2], [b2[0], b2[1], z2], [b2[0], H, z2], [a2[0], H, z2], [0, 0, s], '#97815f', S.brick, 0.75); }
      }
    };
    for (let i = 0; i <= nb; i++) arch(zA + bl * i);
    // ---- בין הקשתות: קירות בקבוקים וערימות חביות לסירוגין
    const rackH = Math.min(2.3, H - 1.1), RL = bl - 2 * th - 0.16;
    const rack = () => {
      const n = 6, d = 0.46, st = (rackH - 0.2) / n; geo.box(-RL / 2, 0, -0.04, RL / 2, rackH, 0, DK, S.wood, { skip: 'k' }); for (const s of [-1, 1]) geo.box(s * RL / 2 - 0.05, 0, -d, s * RL / 2 + 0.05, rackH, 0, WD, S.wood); geo.box(-RL / 2, 0, -d, RL / 2, 0.16, 0, WD, S.wood);
      for (let i = 0; i < n; i++) { const y = 0.16 + i * st; K.row('winerack', -RL / 2 + 0.05, RL / 2 - 0.05, y, -d + 0.05, { sc: (st - 0.02) / 0.375, deep: 0, jit: 0 }); geo.box(-RL / 2, y + st - 0.035, -d - 0.02, RL / 2, y + st + 0.005, 0, '#7a4e2c', S.wood); }
      geo.box(-RL / 2 - 0.08, rackH, -d - 0.05, RL / 2 + 0.08, rackH + 0.07, 0, '#7a4e2c', S.wood); K.led(-RL / 2 + 0.05, rackH - 0.02, -d - 0.045, RL / 2 - 0.05, '#ffb45a', 0.9);
      K.row('wine0', -RL / 2 + 0.15, -RL / 2 + 0.75, rackH + 0.07, -0.3, { sc: 0.95 }); K.row('wine1', RL / 2 - 0.6, RL / 2 - 0.1, rackH + 0.07, -0.3, { sc: 0.95 });
      K.solid(-RL / 2 - 0.05, -d - 0.04, RL / 2 + 0.05, 0.05, rackH); strip(K, 0, -d - 0.35, 1.0, 0.95, am, RL * 0.8, 0);
    };
    const casks = () => { const r = Math.min(0.43, RL / 4.2); geo.box(-RL / 2, 0, -0.95, RL / 2, 0.12, -0.8, DK, S.wood); geo.box(-RL / 2, 0, -0.25, RL / 2, 0.12, -0.1, DK, S.wood); for (const [x, y] of [[-r * 1.05, 0.12 + r], [r * 1.05, 0.12 + r], [0, 0.12 + r * 2.72]]) barrelH(K, x, y, -1.0, r, 0.92, '#8f5c32', { seg: 9, tap: y < 1, bar: true }); K.solid(-RL / 2, -1.02, RL / 2, 0.05, 1.7); K.light(0, -1.4, 1.1, 0.85, am); geo.box(-0.1, 2.35, -0.16, 0.1, 2.4, 0, COL.black, S.metal); geo.ball(0, 2.5, -0.14, 0.1, '#ffc46a', S.lamp, { seg: 7, rings: 5 }); };
    for (let i = 0; i < nb; i++) { const z = zA + bl * (i + 0.5); K.left(z, i % 2 ? casks : rack); K.right(z, i % 2 ? rack : casks); }
    // ---- הקיר האחורי: שתי חביות ענק, ובאמצע ארון בקבוקים מואר והשלט
    const R = Math.min(1.02, (H - 0.75) / 2, W * 0.125), bx = w - R - 0.35;
    for (const s of [-1, 1]) { barrelH(K, s * bx, R + 0.22, D - 1.35, R, 1.25, '#94602f', { seg: 14, lines: [-0.6, -0.36, -0.12, 0.12, 0.36, 0.6], tap: true, bar: true, hoop: '#3a3532' }); geo.box(s * bx - R * 0.8, 0, D - 1.25, s * bx + R * 0.8, 0.36, D - 1.0, DK, S.wood); K.solid(s * bx - R * 0.9, D - 1.4, s * bx + R * 0.9, D, 2); K.light(s * bx, D - 1.8, 1.3, 0.95, am); }
    const cw = Math.max(1.9, 2 * (bx - R) - 0.35);
    K.back(0, () => { K.shelf(cw, ['wine0', 'wine1', 'wine0', 'wine1', 'gifts'], { h: 2.3, n: 5, d: 0.36, c: WD, backC: '#7a4a22', led: '#ffb45a', price: 0 }); const q = K.labels.ratio(o.logo), lw = Math.min(cw * 1.15, 3.2, (H - 2.75) * q); geo.box(-lw / 2 - 0.07, 2.42, -0.14, lw / 2 + 0.07, 2.56 + lw / q, -0.02, DK, S.wood); K.sign(o.logo, 0, 2.49, -0.15, lw, lw / q, 0.85); strip(K, 0, -0.9, 1.7, 0.7, am, 1, 0); });
    K.at(0, D - 2.25, 0, () => {
      K.counter(2.7, { d: 0.7, c: WD, top: '#7a4e2c', topK: S.wood, till: -0.85, wx: 0.2, led: '#ffb45a' }); for (const x of [-0.9, 0, 0.9]) geo.box(x - 0.38, 0.22, -0.37, x + 0.38, 0.82, -0.35, '#6e4526', S.wood, { skip: 'k' });
      for (const [x, c] of [[1.15, '#24161a'], [1.0, '#c9a03a'], [0.84, '#24161a']]) bottle3(K, x, 1.07, 0.02, c, '#f1e4c4', 1.1); candle(K, 0.5, 1.07, -0.12, 0.2, 0.9); giftBasket(K, -0.24, 1.07, 0, 1.15); K.row('@opener', 0.08, 0.32, 1.07, -0.12, { sc: 0.8 }); for (const x of [0.64, 0.73]) wineGlass(K, x, 1.07, -0.16, '#8a1f33'); /* סל מתנה, פותחן, זוג כוסות */
    });
    // ---- שולחן הטעימות: לוח עץ על שתי חביות, נרות, כוסות, בקבוקים וגבינה
    const tx = Math.min(w - 2.35, 2.1), tz = Math.min(4.6, zA + bl * 1.05);
    K.at(tx, tz, Math.PI / 2, () => {
      for (const x of [-0.72, 0.72]) barrelV(K, x, 0, 0, 0.33, 0.86, '#8a5a30', { solid: 0 }); geo.box(-1.25, 0.86, -0.42, 1.25, 0.94, 0.42, '#8a5a34', S.wood); K.solid(-1.22, -0.4, 1.22, 0.4, 0.95);
      const y = 0.94; geo.box(-0.12, y, -0.2, 0.42, y + 0.03, 0.12, '#c99a63', S.wood); geo.cyl(0.05, y + 0.03, -0.04, 0.12, 0.08, '#f2c84b', S.plain, { seg: 8 }); geo.box(0.22, y + 0.03, -0.12, 0.36, y + 0.1, 0.04, '#f7ecc8', S.plain); for (let i = 0; i < 5; i++) geo.ball(0.3 + (i % 3) * 0.05, y + 0.07 + (i % 2) * 0.03, 0.07, 0.035, '#5a2350', S.gloss, { seg: 5, rings: 3 });
      for (const [x, z, c] of [[-0.95, 0.15, '#24161a'], [-0.78, 0.2, '#3a5a34'], [0.95, 0.15, '#c9a03a']]) bottle3(K, x, y, z, c, '#f1e4c4', 1.15);
      for (const [x, z, c] of [[-0.55, -0.18, '#8a1f33'], [-0.35, 0.2, '#8a1f33'], [0.62, -0.2, '#e8c25a'], [0.7, 0.22, '#8a1f33']]) { geo.cyl(x, y, z, 0.05, 0.01, '#dfe8ea', S.gloss, { seg: 6, caps: 't' }); geo.cyl(x, y + 0.01, z, 0.009, 0.1, '#dfe8ea', S.gloss, { seg: 4, caps: '' }); geo.cyl(x, y + 0.11, z, 0.03, 0.06, c, S.gloss, { seg: 7, r2: 0.05 }); geo.cyl(x, y + 0.17, z, 0.05, 0.045, '#dfe8ea', S.gloss, { seg: 7, r2: 0.043, caps: '' }); }
      candle(K, -0.15, y, 0.22, 0.2, 0); candle(K, -1.1, y, -0.2, 0.14, 0); candle(K, 1.1, y, -0.12, 0.17, 0); strip(K, 0, 0, 1.5, 1.05, am, 1.6, 0);
    });
    // חבית־שולחן עגולה קטנה בצד השני עם נר
    const vx = -Math.min(w - 2.2, 2.0), vz = zA + bl * 1.0; barrelV(K, vx, 0, vz, 0.36, 0.98, '#7f5029'); geo.cyl(vx, 0.98, vz, 0.46, 0.05, '#8a5a34', S.wood, { seg: 12 }); candle(K, vx, 1.03, vz, 0.2, 1.3); bottle3(K, vx + 0.2, 1.03, vz + 0.1, '#24161a', '#f1e4c4', 1.1); bottle3(K, vx - 0.18, 1.03, vz + 0.18, '#c9a03a', '#f1e4c4', 1.1);
    // ---- נברשות גלגל עגלה
    for (let i = 0; i < nb; i++) { const z = zA + bl * (i + 0.5), y = H - 1.05, r = 0.55; if (i % 2 && nb > 3) continue;
      geo.torus(0, y, z, r, 0.045, '#5a3820', S.wood, { seg: 12, tube: 3 }); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; geo.rod([Math.cos(a) * r, y, z + Math.sin(a) * r], [-Math.cos(a) * r, y, z - Math.sin(a) * r], 0.022, '#5a3820', S.wood, { seg: 4 }); }
      for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; candle(K, Math.cos(a) * r, y + 0.04, z + Math.sin(a) * r, 0.12, 0); } geo.rod([0, y, z], [0, H, z], 0.018, COL.black, S.metal, { seg: 4 }); K.light(0, z, 2.5, 1.1, [1, 0.74, 0.44], 0.4, 0.4); }
    K.light(0, D - 3.2, 1.9, 0.6, am);
    K.person(tx - 0.85, tz - 0.35, { yaw: Math.PI / 2, act: 'chat' }); K.person(tx - 0.85, tz + 0.5, { yaw: Math.PI / 2, act: 'chat' }); K.person(vx + 0.2, vz + bl * 0.45, { yaw: -Math.PI / 2, act: 'browse' }); K.person(-0.5, D - 3.4, { yaw: Math.PI, kind: 'queue', act: 'wait' });
  },
};
