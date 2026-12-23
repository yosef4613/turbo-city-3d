// כובעי הדר — חנות הכובעים: קיר מגבעות אמיתיות על מדפים מוארים, קיר כובעי מצחייה בצבעים, שולחן כיפות, קופסאות עגולות על המדף העליון,
// מראה משולשת, ופינת הכובען: קיטור מנחושת, ראשי עץ וכבש שוליים (F — לעצב את המגבעת). בלי בובות ראווה ובלי ראשים: מדפים, ווים וגושי עץ בלבד.
import { shade } from '../geom.js';
import { row, along, vol, tone } from '../goods.js';
import { mirror, tube } from './shapes_r1.js';
import { hat, cap, kippah, hatbox, block, txt } from './shapes_r5.js';
import { hatBrush } from './shapes_stock.js';

const pk = (r, a) => a[Math.floor(r() * a.length) % a.length];
row('caps', (g, w, h, r) => { along(w, r, 66, 70, 14, (x, ww, i) => { // כובעי מצחייה מלפנים-צד
  const c = ['#1f4f8f', '#c8392b', '#2b2f36', '#2f7a4a', '#e0a81f', '#6b4a2e', '#e9e4d6', '#5a3f7a'][(i * 3 + Math.floor(r() * 3)) % 8], b = h - 8, cx = x + ww * 0.42;
  g.fillStyle = tone(c, 0.7); g.beginPath(); g.moveTo(x + ww * 0.5, b - 15); g.quadraticCurveTo(x + ww * 0.95, b - 17, x + ww, b - 3); g.quadraticCurveTo(x + ww * 0.72, b - 8, x + ww * 0.4, b - 2); g.fill();
  g.fillStyle = c; g.beginPath(); g.moveTo(x, b - 3); g.quadraticCurveTo(x - 1, b - 52, cx, b - 54); g.quadraticCurveTo(x + ww * 0.8, b - 50, x + ww * 0.8, b - 12); g.quadraticCurveTo(x + ww * 0.4, b - 3, x, b - 3); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 1.6; for (const d of [-14, 4]) { g.beginPath(); g.moveTo(cx, b - 54); g.quadraticCurveTo(cx + d, b - 34, cx + d * 1.3, b - 5); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.ellipse(x + ww * 0.24, b - 34, 6, 14, 0.4, 0, 7); g.fill(); g.fillStyle = c === '#e9e4d6' ? '#1f4f8f' : '#fff3cf'; g.beginPath(); g.arc(x + ww * 0.58, b - 27, 6.5, 0, 7); g.fill(); g.fillStyle = c; g.fillRect(cx - 3, b - 57, 6, 4);
}); });
row('kippot', (g, w, h, r) => { along(w, r, 60, 66, 9, (x, ww, i) => { // ערימות כיפות: קטיפה, סרוגות עם שוליים
  const n = 3 + Math.floor(r() * 3), base = pk(r, ['#14161c', '#1c2f5c', '#14161c', '#5a5f68', '#efe9da', '#5b3a24', '#14161c', '#2f5a44']), rim = pk(r, ['#d9c08a', '#8fb4dc', '#f4f1e6']), knit = i % 3 === 2;
  for (let k = 0; k < n; k++) { const y = h - 4 - k * 13; g.fillStyle = k % 2 ? tone(base, 1.12) : base; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 3, y - 30, x + ww / 2, y - 31); g.quadraticCurveTo(x + ww - 3, y - 30, x + ww, y); g.closePath(); g.fill(); if (knit) { g.fillStyle = rim; for (let q = 3; q < ww - 5; q += 8) g.fillRect(x + q, y - 7, 5, 4); } else { g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x + 1, y - 3, ww - 2, 2); } g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y - 1, ww, 2); }
  g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.ellipse(x + ww * 0.35, h - 4 - (n - 1) * 13 - 21, 11, 4, -0.2, 0, 7); g.fill();
}); });
row('hatboxes', (g, w, h, r) => { along(w, r, 78, 92, 8, (x, ww, i) => { const bh = h * (0.56 + (i % 3) * 0.13), y = h - bh, [a, b] = pk(r, [['#efe2c4', '#7a2f3a'], ['#2f4a45', '#e6c98a'], ['#e7d2cf', '#5a3a4a'], ['#c9a05a', '#3a2418'], ['#33405e', '#e9dcc0']]); g.fillStyle = a; g.fillRect(x + 2, y + 14, ww - 4, bh - 14); g.fillStyle = tone(b, 0.95); for (let k = 0; k < 6; k++) g.fillRect(x + 6 + k * (ww - 12) / 6, y + 16, 5, bh - 16); vol(g, x + 2, y + 14, ww - 4, bh - 14, 1.1); g.fillStyle = b; g.fillRect(x, y, ww, 16); vol(g, x, y, ww, 16, 1.1); g.fillStyle = '#fbf6e6'; g.fillRect(x + ww / 2 - 15, y + bh * 0.48, 30, 18); g.fillStyle = b; g.fillRect(x + ww / 2 - 9, y + bh * 0.48 + 7, 18, 3); }); });

export default {
  id: 'hats', W: 8.6, D: 9.2, H: 3.7,
  floor: ['#a8743f', 10], wall: '#efe3c8', back: '#4a2f4f', backK: 5, wains: { h: 1.0, c: '#4a2a1a' }, ceil: '#f4ecd9', trim: '#2f1a10', frame: '#33203a',
  build(K, o) {
    const { S, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2, wal = '#6b3f22', dark = '#3a2114', gold = '#d9ad55', cream = '#f3e6c6', plum = '#4a2f4f', copper = '#d0793f';
    const BL = '#17181c', STRAW = ['#e6c67e', '#d9b266', '#f0d898'], felt = [BL, '#20232a', BL, '#3a3e47', BL, '#4b3524', BL, '#26304a'];
    // ---- קיר המגבעות (מימין במסך): ארון עץ עם גב שמנת מואר, 3 מדפים של כובעים אמיתיים, ומעליהם קופסאות עגולות
    const a = 1.7, b = D - 2.35, L = b - a;
    K.left((a + b) / 2, () => {
      const h = 2.62, d = 0.46, n = 3, bw = L / n; geo.box(-L / 2, 0, -0.04, L / 2, h, 0, cream, S.fabric, { skip: 'k', aoB: 0.85 });
      geo.box(-L / 2, 0, -d, L / 2, 0.5, 0, wal, S.wood); for (let i = 0; i < n * 2; i++) { const x = -L / 2 + (i + 0.5) * bw / 2; geo.box(x - bw / 4 + 0.04, 0.09, -d - 0.018, x + bw / 4 - 0.04, 0.43, -d, shade(wal, 1.15), S.wood, { skip: 'k' }); geo.box(x - 0.05, 0.26, -d - 0.035, x + 0.05, 0.28, -d - 0.015, gold, S.gloss); }
      for (let i = 0; i <= n; i++) { const x = -L / 2 + 0.03 + (L - 0.06) * i / n; geo.box(x - 0.035, 0.5, -d, x + 0.035, h, 0, wal, S.wood, { skip: 'k' }); }
      for (let r = 0; r < 3; r++) { const y = 0.58 + r * 0.67; geo.box(-L / 2 + 0.03, y - 0.035, -d + 0.02, L / 2 - 0.03, y, 0, wal, S.wood, { skip: 'k' }); K.led(-L / 2 + 0.07, y + 0.61, -0.1, L / 2 - 0.07, '#ffdf9e', 1);
        for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const x = -L / 2 + bw * (i + (j + 0.5) / 3) + (j - 1) * -0.02, q = i * 3 + j + r * 2, straw = r === 1 && i === 1, c = straw ? STRAW[j] : felt[(q + r) % 8]; geo.cyl(x, y, -0.23, 0.05, 0.08 + (j % 2) * 0.12, gold, S.gloss, { seg: 5, caps: '', r2: 0.03 }); hat(K, x, y + 0.08 + (j % 2) * 0.12, -0.23, c, { s: 1.5, seg: 8, band: straw ? ['#2f6b74', '#17181c', '#7a2f3a'][j] : c === BL ? '#3a3d44' : '#15161a', brim: r === 2 || straw ? 0.07 : 0.055, up: (q % 3) * 0.014 + 0.008, round: q % 4 === 3 }); } }
      geo.box(-L / 2 - 0.04, h, -d - 0.05, L / 2 + 0.04, h + 0.12, 0, dark, S.wood); geo.box(-L / 2 - 0.05, h + 0.09, -d - 0.07, L / 2 + 0.05, h + 0.13, 0, gold, S.gloss);
      const bx = [['#efe2c4', '#7a2f3a'], ['#2f4a45', '#e6c98a'], ['#e7d2cf', '#5a3a4a'], ['#c9a05a', '#3a2418'], ['#33405e', '#e9dcc0']]; for (let i = 0; i < 6; i++) { const q = bx[i % 5], x = -L / 2 + (i + 0.5) * L / 6; hatbox(K, x, h + 0.13, -0.27, 0.2, 0.24 + (i % 2) * 0.08, q[0], q[1]); if (i % 3 === 0) hatbox(K, x + 0.02, h + 0.37, -0.27, 0.16, 0.2, bx[(i + 2) % 5][0], bx[(i + 2) % 5][1]); }
      K.solid(-L / 2, -d - 0.02, L / 2, 0.05, 2.6); K.light(0, -0.9, 1.25, 0.85, [1, 0.86, 0.6], L * 0.85, 0);
      // סולם על מסילת פליז
      geo.rod([-L / 2, 2.42, -d - 0.08], [L / 2, 2.42, -d - 0.08], 0.018, gold, S.gloss, { seg: 4 }); const lx = L * 0.33; for (const s of [-1, 1]) geo.rod([lx + s * 0.2, 0, -d - 0.5], [lx + s * 0.2, 2.46, -d - 0.06], 0.024, wal, S.wood, { seg: 4 }); for (let i = 1; i < 8; i++) { const t = i / 8; geo.rod([lx - 0.2, 2.46 * t, -d - 0.5 + 0.44 * t], [lx + 0.2, 2.46 * t, -d - 0.5 + 0.44 * t], 0.017, wal, S.wood, { seg: 4 }); } K.solid(lx - 0.22, -d - 0.52, lx + 0.22, -d, 0.6);
    });
    // ---- קיר המצחיות (משמאל במסך): לוח צבעוני עם שורות כובעים ומדף כובעי ילדים
    const cb = 5.0, cl = cb - a; K.right((a + cb) / 2, () => {
      const h = 2.55; geo.box(-cl / 2, 0.62, -0.05, cl / 2, h, 0, '#2f6b74', S.fabric, { skip: 'k' }); geo.box(-cl / 2 - 0.05, h, -0.12, cl / 2 + 0.05, h + 0.1, 0, wal, S.wood);
      for (let r = 0; r < 4; r++) { const y = 0.78 + r * 0.44; geo.box(-cl / 2 + 0.06, y - 0.025, -0.24, cl / 2 - 0.06, y, 0, cream, S.wood); if (r === 1) { const n = 7; for (let i = 0; i < n; i++) cap(K, -cl / 2 + (i + 0.5) * cl / n, y + 0.005, -0.11, ['#1f4f8f', '#e0a81f', '#c8392b', '#2f7a4a', '#2b2f36', '#e9e4d6', '#d9731e'][i], { s: 1.12, mark: i === 5 ? '#1f4f8f' : '#fff3cf' }); } else K.row('caps', -cl / 2 + 0.08, cl / 2 - 0.08, y, -0.17, { sc: 1.0, deep: 0 }); }
      geo.box(-cl / 2, 0, -0.4, cl / 2, 0.62, 0, wal, S.wood); K.row('hatboxes', -cl / 2 + 0.1, cl / 2 - 0.1, 0.62, -0.34, { sc: 0.42, deep: 0 }); K.solid(-cl / 2, -0.42, cl / 2, 0.05, 1.2); K.light(0, -0.8, 1.15, 0.8, [1, 0.92, 0.76], cl * 0.8, 0);
      K.label('hats_caps', 320, 56, (g, lw, lh) => txt(g, lw, lh, '#2f6b74', '#fff3cf', 'מצחיות לגדולים ולקטנים')); K.sign('hats_caps', 0, h + 0.13, -0.06, 1.7, 0.3, 0.7);
    });
    // ---- פינת הכובען: קיטור מנחושת, ראשי עץ, כבש שוליים
    K.right(6.3, () => {
      const L2 = 2.0; geo.box(-L2 / 2, 0, -0.62, L2 / 2, 0.88, 0, wal, S.wood); geo.box(-L2 / 2 - 0.03, 0.88, -0.66, L2 / 2 + 0.03, 0.94, 0, dark, S.wood); for (let i = 0; i < 3; i++) { const x = -L2 / 2 + (i + 0.5) * L2 / 3; geo.box(x - 0.28, 0.5, -0.64, x + 0.28, 0.8, -0.62, shade(wal, 1.2), S.wood, { skip: 'k' }); geo.ball(x, 0.65, -0.655, 0.022, gold, S.gloss, { seg: 5, rings: 3 }); }
      // הדוד: גוף נחושת, כיפה, מד לחץ, צינור כפוף ופייה
      const sx = -0.52; geo.cyl(sx, 0.94, -0.3, 0.17, 0.05, dark, S.metal, { seg: 12 }); geo.cyl(sx, 0.99, -0.3, 0.15, 0.3, copper, S.gloss, { seg: 14, caps: '' }); geo.ball(sx, 1.29, -0.3, 0.15, copper, S.gloss, { seg: 14, rings: 3, half: true, sy: 0.8 }); for (const y of [1.0, 1.27]) geo.cyl(sx, y, -0.3, 0.157, 0.022, gold, S.gloss, { seg: 14, caps: '' });
      geo.cyl(sx, 1.4, -0.3, 0.02, 0.09, gold, S.gloss, { seg: 6 }); tube(K, [[sx + 0.1, 1.33, -0.3], [sx + 0.2, 1.48, -0.31], [sx + 0.36, 1.48, -0.32], [sx + 0.44, 1.36, -0.33]], 0.02, gold, S.gloss, 5); geo.cyl(sx + 0.44, 1.3, -0.33, 0.045, 0.06, copper, S.gloss, { seg: 8, r2: 0.022 });
      geo.box(sx - 0.05, 1.1, -0.47, sx + 0.05, 1.2, -0.445, '#f7f3e4', S.gloss); geo.rod([sx, 1.15, -0.475], [sx + 0.03, 1.185, -0.475], 0.005, '#c8392b', S.plain, { seg: 3 });
      block(K, sx + 0.46, 0.94, -0.33); hat(K, sx + 0.46, 1.1, -0.33, '#20232a', { s: 1.15, round: true, up: 0 }); block(K, 0.34, 0.94, -0.22, '#a5713f'); block(K, 0.62, 0.94, -0.36, '#c69a63');
      geo.box(0.76, 0.94, -0.42, 0.96, 0.97, -0.2, '#8a929b', S.metal); geo.box(0.8, 0.97, -0.38, 0.92, 1.05, -0.24, '#3a3f46', S.metal); geo.box(0.83, 1.09, -0.36, 0.89, 1.13, -0.26, wal, S.wood); // מגהץ כובענים
      geo.box(-L2 / 2, 1.62, -0.24, L2 / 2, 1.66, 0, wal, S.wood); for (let i = 0; i < 4; i++) block(K, -0.72 + i * 0.48, 1.66, -0.12, ['#b98a55', '#a5713f', '#c69a63', '#8f5f36'][i]);
      for (let i = 0; i < 6; i++) { geo.cyl(-0.8 + i * 0.32, 1.44, -0.03, 0.055, 0.05, ['#7c1f2b', '#1f3a6b', '#23262b', '#b98a2f', '#2c6b46', '#8a8f98'][i], S.gloss, { seg: 8 }); } // גלילי סרט
      K.label('hats_steam', 384, 72, (g, lw, lh) => txt(g, lw, lh, plum, '#f2d9a0', 'עיצוב מגבעות בקיטור')); K.sign('hats_steam', 0, 2.22, -0.03, 1.8, 0.34, 0.8); K.solid(-L2 / 2, -0.66, L2 / 2, 0.05, 1.3); K.service(0, -1.15, 1.35, 'steam'); K.steam(sx + 0.44, 1.24, -0.4, 0.085, true); K.light(0, -0.7, 1.1, 0.85, [1, 0.84, 0.58], 1.2, 0);
    });
    // ---- מרכז: שולחן עגול לכיפות, ולפניו עמודון מגבעות
    const tz = 3.55; K.at(0.15, tz, 0, () => {
      geo.cyl(0, 0, 0, 0.36, 0.06, dark, S.wood, { seg: 12 }); geo.cyl(0, 0.06, 0, 0.09, 0.68, wal, S.wood, { seg: 8, caps: '' }); geo.cyl(0, 0.74, 0, 0.78, 0.05, wal, S.wood, { seg: 20 }); geo.cyl(0, 0.79, 0, 0.7, 0.012, plum, S.fabric, { seg: 20 });
      geo.cyl(0, 0.8, 0, 0.36, 0.14, wal, S.wood, { seg: 14 }); geo.cyl(0, 0.94, 0, 0.17, 0.14, wal, S.wood, { seg: 10 });
      const kc = ['#14161c', '#1c2f5c', '#efe9da', '#5b3a24', '#14161c', '#5a5f68', '#2f5a44', '#1c2f5c', '#14161c']; for (let i = 0; i < 9; i++) { const t = i / 9 * Math.PI * 2, X = Math.sin(t) * 0.55, Z = Math.cos(t) * 0.55; for (let k = 0; k < (i % 3) + 1; k++) kippah(K, X, 0.805 + k * 0.022, Z, kc[i], { rim: i % 4 === 2 ? '#8fb4dc' : null, s: 1.1 }); }
      for (let i = 0; i < 5; i++) { const t = i / 5 * Math.PI * 2 + 0.3; kippah(K, Math.sin(t) * 0.26, 0.942, Math.cos(t) * 0.26, kc[(i + 2) % 9], { rim: i % 2 ? '#d9c08a' : null, s: 1.1 }); }
      hat(K, 0, 1.08, 0, BL, { s: 1.35, band: '#3a3d44', brim: 0.075 }); K.solid(-0.72, -0.72, 0.72, 0.72, 0.8);
    });
    // ---- קיר אחורי: ארון המותג, מדף קופסאות, מגבעות גדולות מוארות
    K.back(0.2, () => {
      const sw = 3.5, sh = sw / K.labels.ratio(o.logo), y = 2.86; geo.box(-sw / 2 - 0.06, y - 0.06, -0.08, sw / 2 + 0.06, y + sh + 0.06, 0, gold, S.gloss); K.sign(o.logo, 0, y, -0.09, sw, sh, 0.85);
      K.shelf(3.8, ['hatboxes', 'kippot', 'hatboxes'], { h: 2.65, n: 3, y0: 0.95, d: 0.4, c: wal, led: '#ffd9a0', backC: '#6b4a70', price: gold });
    });
    K.at(0.2, D - 1.95, 0, () => { K.counter(2.8, { c: wal, top: dark, topK: S.wood, accent: gold, logo: o.logo, till: 0.98 }); block(K, -1.1, 1.07, 0); hat(K, -1.1, 1.23, 0, '#a9d3e2', { s: 1.25, band: '#6fa9bf', k: S.gloss }); /* מגבעת בתוך כיסוי גשם, ולידה כיסויים ארוזים */ for (let i = 0; i < 2; i++) geo.box(-0.9 + i * 0.015, 1.07 + i * 0.03, -0.2, -0.76 + i * 0.015, 1.097 + i * 0.03, -0.02, i ? '#cfe8f0' : '#8fc4d6', S.gloss, { skip: 'b' }); hatBrush(K, 0.02, 1.07, -0.18); hatBrush(K, 0.3, 1.07, -0.12, '#6b3f22'); kippah(K, -0.62, 1.09, -0.08, '#1c2f5c', { s: 1.1 }); kippah(K, -0.36, 1.09, -0.02, '#14161c', { s: 1.1 }); });
    // ---- מראה משולשת לבדיקה מכל צד
    for (const [dx, rt] of [[-0.58, 0.55], [0, 0], [0.58, -0.55]]) K.at(-w + 1.35 + dx * 0.8, D - 0.62 - (dx ? 0.13 : 0), rt, () => { mirror(K, 0, 0.62, 0.5, 1.5, gold); geo.box(-0.28, 0, -0.06, 0.28, 0.56, 0, wal, S.wood); });
    K.at(-w + 1.35, D - 0.55, 0, () => { K.solid(-0.8, -0.35, 0.8, 0.3, 1.8); K.light(0, -0.7, 1.2, 0.8); });
    // ---- עץ כובעים ליד הדלת, שטיח ומנורות
    K.at(w - 0.62, 0.95, 0.4, () => { geo.cyl(0, 0, 0, 0.22, 0.05, dark, S.wood, { seg: 9 }); geo.cyl(0, 0.05, 0, 0.03, 1.72, wal, S.wood, { seg: 6 }); for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2, y = i % 2 ? 1.36 : 1.68, X = Math.sin(t) * 0.24, Z = Math.cos(t) * 0.24; geo.rod([0, y - 0.05, 0], [X, y + 0.03, Z], 0.013, gold, S.gloss, { seg: 4 }); if (i % 2) cap(K, X, y + 0.02, Z, ['', '#c8392b', '', '#2f7a4a', '', '#1f4f8f'][i], { s: 1.1 }); else hat(K, X, y + 0.02, Z, felt[(i + 3) % 8], { s: 1.15, seg: 9 }); } K.solid(-0.24, -0.24, 0.24, 0.24, 1.6); });
    K.rug(-1.35, 2.0, 1.65, D - 2.75, '#35182a', '#4a2238');
    for (const [x, z] of [[-1.3, 2.7], [1.5, 2.7], [-1.3, 5.2], [1.5, 5.2]]) K.pendant(x, z, H - 0.85, { style: 'globe', r: 0.2, lr: 2.3, i: 0.95 }); K.track(-1.1, 1.5, D - 2.4, 3, { color: gold, r: 1.5, i: 0.6 });
    K.light(0, D / 2, W * 0.62, 0.26, [1, 0.9, 0.7], 0, D);
    K.person(-1.75, 4.9, { yaw: Math.PI / 2 * -1, act: 'browse' }); K.person(1.9, 3.1, { yaw: Math.PI / 2, act: 'browse', kind: 'kid', role: 'kid' }); K.person(0.75, D - 3.05, { kind: 'queue', act: 'wait', yaw: Math.PI });
  },
};
