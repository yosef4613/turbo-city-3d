// "קרס וחכה": ביתן דיג — קירות עץ בצבע ים, רצפת סיפון, קיר חכות, רשת עם מצופים, גלגל הצלה, דג ענק על הקיר וסירת משוטים מלאה בציוד.
import { row, tone } from '../goods.js';
import { text } from '../labels.js';
import { Q, tube, ring, disc, drum, wash } from './shapes_r1.js';
import { bait, fishScale, landingNet, fisherVest, folio } from './shapes_stock.js';

// שורה: מצופים ופתיונות תלויים (גדולים וצבעוניים — נראים גם מרחוק)
row('lures', (g, w, h, r) => {
  const C = ['#e2372b', '#f2c230', '#1f8ad0', '#3aa55d', '#ee7d2d', '#f4f1e8'];
  for (let x = 4, i = 0; x < w - 34; x += 37, i++) {
    const c = C[Math.floor(r() * C.length)], c2 = c === '#f4f1e8' ? '#e2372b' : '#f4f1e8', m = x + 16;
    g.fillStyle = '#8a939b'; g.fillRect(m - 1.5, 0, 3, 14);
    if (i % 3 === 0) { g.fillStyle = '#23262b'; g.fillRect(m - 2.5, 10, 5, 80); g.fillStyle = c2; g.beginPath(); g.arc(m, 50, 16, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(m, 50, 16, Math.PI, 0); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(m - 6, 43, 4, 0, 7); g.fill(); } else {
      g.fillStyle = c; g.beginPath(); g.ellipse(m, 44, 12, 27, 0, 0, 7); g.fill(); g.fillStyle = tone(c, 0.6); g.beginPath(); g.moveTo(m, 64); g.lineTo(m - 13, 88); g.lineTo(m + 13, 88); g.fill(); g.fillStyle = c2; g.fillRect(m - 11, 42, 22, 6); g.fillStyle = '#14161a'; g.beginPath(); g.arc(m, 27, 4.5, 0, 7); g.fill();
    }
  }
});
export default {
  id: 'fishing', W: 9, D: 9.5, H: 3.5,
  floor: ['#9c8f7c', 10], wall: '#3b7484', wallK: 2, back: '#2c6072', backK: 2, wains: { h: 1.0, c: '#d9cfb6', k: 26 }, ceil: '#7d6448', ceilK: 2, trim: '#5b4630', frame: '#4a3a28',
  views: [{ name: '', x: 0, z: 2.5, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: -0.7, z: 6.2, yaw: Math.PI * 1.55, pitch: -0.02 }, { name: 'c', x: 0.3, z: 4.6, yaw: Math.PI * 0.66, pitch: 0 }],
  build(K, o) {
    const { S, geo, labels } = K, W = K.W, D = K.D, H = K.H, wood = '#a57a4c', rope = '#d8bd86', red = '#cf3527', cream = '#f1e8d2';
    K.label('fishing_net', 256, 192, (g, w, h) => {
      g.strokeStyle = '#e3cf9e'; g.lineWidth = 4.5; const f = (x) => 26 + Math.sin(x / w * Math.PI) * 132 + Math.sin(x / 23) * 6;
      g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); for (let x = w; x >= 0; x -= 4) g.lineTo(x, f(x)); g.closePath(); g.clip();
      for (let k = -h; k < w + h; k += 21) { g.beginPath(); g.moveTo(k, 0); g.quadraticCurveTo(k + h * 0.4, h * 0.6, k + h, h); g.stroke(); g.beginPath(); g.moveTo(k + h * 0.2, 0); g.quadraticCurveTo(k - h * 0.25, h * 0.6, k - h * 0.7, h); g.stroke(); }
      g.restore(); g.lineWidth = 9; g.strokeStyle = '#c9a25a'; g.beginPath(); for (let x = 0; x <= w; x += 4) g.lineTo(x, f(x)); g.stroke(); g.fillStyle = '#c9a25a'; g.fillRect(0, 0, w, 8);
    });
    K.label('fishing_board', 256, 128, (g, w, h) => { g.fillStyle = '#1c2a2f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9a25a'; g.lineWidth = 9; g.strokeRect(5, 5, w - 10, h - 10); text(g, 'הים היום', w / 2, 36, w - 50, 38, '#f2c230', 'center', 900); text(g, 'גלים נמוכים, רוח קלה', w / 2, 74, w - 40, 26, '#fff', 'center', 700); text(g, 'פיתיון טרי במקרר', w / 2, 102, w - 40, 22, '#8fd4ee', 'center', 700); });
    // ---- קורות תקרה ופנסי סיפון ----
    for (let z = 1.9; z < D - 0.4; z += 1.9) geo.box(-W / 2, H - 0.24, z - 0.1, W / 2, H, z + 0.1, '#5e4630', S.wood, { skip: 't' });
    // ---- קיר החכות (‎-x — ימין המסך): לוח בהיר, חכות צבעוניות עומדות ----
    const R = ['#d8382a', '#1d4f8f', '#e8b021', '#23262b', '#2f8f57', '#e06a1f'], RL = D - 4.6;
    K.left(1.9 + RL / 2, () => {
      const L = RL; geo.box(-L / 2, 0.5, -0.04, L / 2, 2.95, 0, '#e6dcc2', S.wood, { skip: 'k' }); for (const y of [0.98, 2.05]) geo.box(-L / 2, y - 0.05, -0.16, L / 2, y + 0.05, -0.04, '#6d4c2e', S.wood);
      geo.box(-L / 2, 0, -0.42, L / 2, 0.36, 0, '#6d4c2e', S.wood); K.led(-L / 2 + 0.05, 2.9, -0.1, L / 2 - 0.05, '#ffe2b0', 0.9);
      const n = Math.min(20, Math.floor(L / 0.27)); for (let i = 0; i < n; i++) { const x = -L / 2 + 0.16 + i * (L - 0.32) / (n - 1), c = R[(i * 5 + 1) % 6], h = 2.72 + (i % 3) * 0.12; geo.rod([x, 0.36, -0.24], [x, 0.92, -0.2], 0.032, i % 2 ? '#c79a62' : '#1c1e22', S.gloss, { seg: 4 }); geo.rod([x, 0.92, -0.2], [x, h, -0.1], 0.022, c, S.gloss, { seg: 3 }); K.at(x, -0.26, 0, () => { drum(K, 0, 0.84, 0, 0.085, 0.07, '#cfd4d8', S.chrome, { seg: 6, side: '#23262b' }); }); }
      K.solid(-L / 2, -0.44, L / 2, 0.05, 2.5); wash(K, 0, -0.9, L * 0.8, 1.0, 0.75, [1, 0.86, 0.62]);
    });
    // ---- הסירה ----
    const bx = Math.min(2.05, W / 2 - 2.3);
    K.at(bx, 2.55, 0.1, () => {
      const L = 3.1, N = 8, sec = (i) => { const t = i / N, b = 0.62 * (t < 0.55 ? Math.pow(Math.sin(t / 0.55 * Math.PI / 2), 0.75) : 1 - 0.3 * ((t - 0.55) / 0.45) ** 2) + 0.015, y = 0.66 + 0.3 * Math.max(0, 1 - t / 0.45) ** 2 + 0.05 * Math.max(0, t - 0.7) * 3, kl = 0.14 + 0.46 * Math.max(0, 1 - t / 0.22) ** 2; return { z: t * L, b, y, kl, my: kl + (y - kl) * 0.5 }; };
      for (let i = 0; i < N; i++) { const a = sec(i), c = sec(i + 1); for (const s of [-1, 1]) {
        Q(K, [0, a.kl, a.z], [0, c.kl, c.z], [s * c.b * 0.84, c.my, c.z], [s * a.b * 0.84, a.my, a.z], [s, -0.6, 0], red, S.gloss, [0.5, 0.5, 0.85, 0.85]);
        Q(K, [s * a.b * 0.84, a.my, a.z], [s * c.b * 0.84, c.my, c.z], [s * c.b, c.y, c.z], [s * a.b, a.y, a.z], [s, 0, 0], cream, S.gloss, [0.9, 0.9, 1, 1]);
        Q(K, [s * a.b * 0.8, a.my, a.z], [s * c.b * 0.8, c.my, c.z], [s * c.b * 0.96, c.y, c.z], [s * a.b * 0.96, a.y, a.z], [-s, 0.1, 0], wood, S.wood, [0.6, 0.6, 1, 1]);
        geo.rod([s * a.b, a.y, a.z], [s * c.b, c.y, c.z], 0.035, '#1f5f86', S.gloss, { seg: 4 }); }
        Q(K, [-a.b * 0.8, a.my, a.z], [-c.b * 0.8, c.my, c.z], [c.b * 0.8, c.my, c.z], [a.b * 0.8, a.my, a.z], [0, 1, 0], '#8a6640', S.wood, 0.7); }
      const e = sec(N); Q(K, [-e.b, e.y, L], [e.b, e.y, L], [e.b * 0.8, e.my, L], [-e.b * 0.8, e.my, L], [0, 0, 1], cream, S.gloss); Q(K, [-e.b * 0.8, e.my, L], [e.b * 0.8, e.my, L], [0.02, e.kl, L], [-0.02, e.kl, L], [0, 0, 1], red, S.gloss, 0.7); Q(K, [-e.b * 0.96, e.y, L - 0.02], [e.b * 0.96, e.y, L - 0.02], [e.b * 0.8, e.my, L - 0.02], [-e.b * 0.8, e.my, L - 0.02], [0, 0, -1], wood, S.wood);
      for (const t of [0.42, 0.72]) geo.box(-0.58, 0.58, t * L - 0.12, 0.58, 0.63, t * L + 0.12, wood, S.wood); for (const z of [0.9, 2.4]) geo.box(-0.45, 0, z - 0.06, 0.45, 0.26, z + 0.06, '#4a3522', S.wood);
      // הציוד בתוך הסירה: תיבה, מצופים, ומשוט מונח לרוחב
      geo.box(-0.26, 0.42, 1.55, 0.26, 0.82, 1.95, '#1f8ad0', S.gloss); geo.box(-0.28, 0.8, 1.53, 0.28, 0.88, 1.97, '#ffffff', S.gloss); for (const [x, z, c, r] of [[0.1, 0.75, '#f2752a', 0.17], [-0.2, 0.95, '#f4f1e8', 0.15], [0.22, 1.08, '#f2c230', 0.14], [-0.15, 2.65, '#f2752a', 0.17], [0.2, 2.6, red, 0.15]]) geo.ball(x, 0.7, z, r, c, S.gloss, { seg: 7, rings: 4 });
      geo.rod([-0.75, 0.82, 2.9], [0.72, 1.02, 0.5], 0.03, '#d9b27c', S.wood); geo.rod([0.72, 1.02, 0.5], [0.95, 1.05, 0.12], 0.075, red, S.gloss, { seg: 4 });
      K.solid(-0.6, 0.05, 0.6, L, 0.9);
    });
    // ---- הקיר האחורי: דג ענק, שם החנות, גלגל הצלה, משוטים ----
    K.back(-0.4, () => {
      const lw = Math.min(4.2, W / 3), lh = lw / labels.ratio(o.logo), y = 1.75; geo.box(-lw / 2 - 0.12, y - 0.08, -0.06, lw / 2 + 0.12, y + lh + 0.08, 0, '#6d4c2e', S.wood, { skip: 'k' }); K.sign(o.logo, 0, y, -0.07, lw, lh, 0.7);
      const fy = Math.min(H - 0.55, 2.95), z = -0.16; // הדג — אף לשמאל המסך (‎+x)
      geo.ball(0.15, fy, z, 0.32, '#3f8fc0', S.gloss, { sx: 2.8, sz: 0.45, seg: 12, rings: 7 }); geo.ball(0.15, fy - 0.1, z - 0.02, 0.215, '#f2f4ee', S.gloss, { sx: 3.5, sz: 0.85, seg: 12, rings: 5 });
      for (const s of [1, -1]) Q(K, [-0.62, fy + 0.03 * s, z], [-1.15, fy + 0.4 * s, z], [-1.0, fy + 0.02 * s, z], [-0.7, fy, z], [0, 0, -1], '#1f6a96', S.gloss);
      Q(K, [0.45, fy + 0.25, z], [-0.25, fy + 0.25, z], [-0.35, fy + 0.46, z], [0.2, fy + 0.5, z], [0, 0, -1], '#1f6a96', S.gloss); Q(K, [0.42, fy + 0.0, z - 0.22], [0.1, fy - 0.01, z - 0.22], [-0.05, fy - 0.2, z - 0.22], [0.14, fy - 0.16, z - 0.22], [0, 0, -1], '#1f6a96', S.gloss);
      disc(K, 0.74, fy + 0.08, z - 0.16, 0.065, '#ffffff', S.gloss, { seg: 8 }); disc(K, 0.74, fy + 0.08, z - 0.17, 0.035, '#0c0e10', S.plain, { seg: 6 });
      wash(K, 0, -0.9, 2.4, 1.2, 0.6, [1, 0.85, 0.6]);
    });
    K.back(W / 2 - 1.25, () => { const y = 2.2; ring(K, 0, y, -0.14, 0.46, 0.125, '#f5f0e4', S.gloss, { seg: 16, tube: 6, c2: red, every: 2 }); ring(K, 0, y, -0.15, 0.62, 0.02, rope, S.fabric, { seg: 12, tube: 3 }); K.at(0, -0.02, 0, () => K.shelf(1.7, ['fishing', 'jars'], { h: 1.3, n: 2, d: 0.36, c: wood, led: '#ffe2b0' })); });
    K.back(-W / 2 + 1.0, () => { for (const s of [-1, 1]) { geo.rod([s * 0.5, 0.25, -0.08], [-s * 0.42, 2.6, -0.1], 0.03, '#d9b27c', S.wood); const p = (t, w) => [s * (0.5 - 0.92 * t) + w, 0.25 + 2.35 * t]; const a = p(0.02, -0.1), b = p(0.02, 0.1), c = p(0.3, 0.09), d = p(0.3, -0.09); Q(K, [a[0], a[1], -0.13], [b[0], b[1], -0.13], [c[0], c[1], -0.13], [d[0], d[1], -0.13], [0, 0, -1], s > 0 ? red : '#1f5f86', S.gloss); } });
    // ---- הדלפק: עץ עם חבל עבה ----
    K.at(-0.5, D - 2.2, 0, () => { K.counter(3.0, { c: '#8a5f38', top: '#c79a62', topK: S.wood, logo: o.logo, led: 0 }); for (const y of [0.16, 0.9]) tube(K, [[-1.55, y, -0.39], [-0.5, y - 0.03, -0.41], [0.5, y - 0.03, -0.41], [1.55, y, -0.39]], 0.04, rope, S.fabric, 5); K.row('lures', -1.4, -0.3, 1.07, -0.2, { sc: 0.8, deep: 0 }); [['#e6c88f', '#b5762f'], ['#ffd21f', '#2f8f57'], ['#c86a5a', '#8a2f2a'], ['#6f9a2a', '#3f5f1a'], ['#aebfc8', '#1f5aa6']].forEach((q, i) => bait(K, -0.14 + i * 0.125, 1.07, -0.2, q[0], q[1], 1.15)); fishScale(K, 1.24, 1.07, -0.1); }); // פיתיונות: לחם, תירס, תולעת, חגב, דגיג; ומשקל דיגיטלי
    // בין השלט לגלגל ההצלה: רשת הרמה, אפוד דייג ורישיון הדיג
    K.back((-0.4 + Math.min(4.2, W / 3) / 2 + W / 2 - 1.95) / 2, () => { landingNet(K, 0.36, 2.35, -0.08); fisherVest(K, -0.3, 2.42); if (o.city) { K.label('fishing_lic', 200, 128, (g, a, b) => { g.fillStyle = '#f4f8fa'; g.fillRect(0, 0, a, b); g.fillStyle = '#1f5f86'; g.fillRect(0, 0, a, 40); text(g, 'רישיון דיג', a / 2, 22, a - 20, 32, '#ffffff', 'center', 900); text(g, 'FISH-A', a / 2, 68, a - 40, 36, '#1f5f86', 'center', 900); text(g, 'דיג בסיסי', a / 2, 104, a - 40, 24, '#23262b', 'center', 700); }); geo.box(-0.52, 1.24, -0.03, -0.08, 1.54, 0, wood, S.wood, { skip: 'k' }); K.sign('fishing_lic', -0.3, 1.26, -0.035, 0.4, 0.256, 0.4); } });
    // ציוד חוף: צידנית ונרתיק על המדף, ומעמד חכה בקצה קיר החכות
    K.back(W / 2 - 1.25, () => { K.row('@cooler', -0.75, -0.2, 1.33, -0.2, { sc: 0.95 }); folio(K, 0.45, 1.33, -0.24, '#1f6a8a', 0.42, 0.26); });
    K.left(1.9 + RL + 0.42, () => { const y = 0.78; for (const [x, z] of [[-0.2, -0.12], [0.2, -0.12], [0, -0.5]]) geo.rod([x, 0, z], [0, y, -0.28], 0.018, '#c9ced3', S.metal, { seg: 4 }); geo.cyl(0, y - 0.02, -0.28, 0.035, 0.12, '#f2752a', S.gloss, { seg: 6 }); geo.rod([0, y + 0.05, -0.28], [0.05, 2.5, -0.1], 0.018, '#1d4f8f', S.gloss, { seg: 4 }); geo.rod([0, 0.35, -0.3], [0, y + 0.08, -0.28], 0.026, '#c79a62', S.wood, { seg: 4 }); K.solid(-0.2, -0.5, 0.2, 0, 1); });
    // ---- קיר הציוד (‎+x — שמאל המסך): מדפים, ומעליהם הרשת ----
    const SL = Math.min(2.6, (D - 3.6) / 2);
    for (let z = 1.95 + SL / 2; z + SL / 2 < D - 1.4; z += SL + 0.15) K.right(z, () => {
      K.shelf(SL, ['fishing', 'fishing', 'lures', 'lures'], { h: 2.0, n: 4, d: 0.42, c: wood, led: '#ffe2b0', backC: '#e6dcc2' });
      K.sign('fishing_net', 0, 1.9, -0.5, SL + 0.1, (SL + 0.1) * 0.56, 0.12); for (const [t, y, c] of [[-0.36, 2.5, red], [-0.12, 2.16, '#f4f1e8'], [0.14, 2.14, '#e8b021'], [0.38, 2.54, red]]) geo.ball(t * SL, y, -0.56, 0.12, c, S.gloss, { seg: 7, rings: 4 });
    });
    // ---- חביות, סלילי חבל, לוח הים ----
    const barrel = (x, z, h = 0.85) => { geo.cyl(x, 0, z, 0.27, h / 2, '#8a5f38', S.wood, { seg: 10, r2: 0.34, caps: '' }); geo.cyl(x, h / 2, z, 0.34, h / 2, '#8a5f38', S.wood, { seg: 10, r2: 0.27, top: '#5e4630' }); for (const y of [0.14, h - 0.2]) geo.cyl(x, y, z, 0.32, 0.06, '#3a3f46', S.metal, { seg: 10, caps: '' }); K.solid(x - 0.3, z - 0.3, x + 0.3, z + 0.3, h); };
    const px = -Math.min(1.75, W / 2 - 2.5);
    barrel(px, 3.6); barrel(px - 0.72, 3.9); for (let i = 0; i < 2; i++) geo.torus(px, 0.9 + i * 0.1, 3.6, 0.2 - i * 0.02, 0.06, rope, S.fabric, { seg: 9, tube: 4 });
    for (let i = 0; i < 5; i++) { const a = i * 1.3; geo.rod([px - 0.72 + Math.cos(a) * 0.08, 0.5, 3.9 + Math.sin(a) * 0.08], [px - 0.72 + Math.cos(a) * 0.3, 2.0 + (i % 2) * 0.2, 3.9 + Math.sin(a) * 0.26], 0.017, R[i], S.gloss, { seg: 4 }); }
    if (D > 11) { barrel(px - 0.2, 7.4); K.at(px - 0.1, 9.6, 0, () => K.crate(1.2, 0.8, 0.6, 'lures', wood)); }
    K.at(px + 0.15, 5.35, 0, () => { geo.box(-0.42, 0.55, -0.02, 0.42, 1.2, 0.03, wood, S.wood); K.sign('fishing_board', 0, 0.66, -0.03, 0.96, 0.48, 0.5); for (const s of [-1, 1]) geo.rod([s * 0.38, 0, 0.12], [s * 0.38, 1.2, 0], 0.025, wood, S.wood); K.solid(-0.4, -0.05, 0.4, 0.15, 0.6); });
    if (D > 11) { K.at(bx + 0.1, 7.6, 0.1, () => K.crate(1.3, 0.8, 0.62, 'fishing', wood)); K.at(bx + 0.1, 9.0, -0.08, () => K.crate(1.3, 0.8, 0.62, 'lures', wood)); }
    // פנסים (ובחנות עמוקה — עוד אור במעבר)
    if (D > 11) for (let z = 2.6; z < D; z += 2.4) for (const x of [-3, 0, 3]) K.light(x, z, 2.1, 0.5, [1, 0.82, 0.56]);
    for (const x of [-1.5, 1.5]) for (let z = 2.85; z < D - 1; z += D > 11 ? 3.6 : 2.4) { const y = H - 0.85; K.pendant(x, z, y, { style: 'globe', r: 0.2, lr: 2.0, i: 0.9, c: [1, 0.8, 0.52] }); geo.cyl(x, y + 0.13, z, 0.15, 0.09, '#c79a45', S.metal, { r2: 0.05, seg: 6, caps: '' }); geo.cyl(x, y - 0.2, z, 0.12, 0.05, '#c79a45', S.metal, { seg: 6, caps: 'b' }); }
    K.person(W / 2 - 1.25, 5.9, { yaw: -Math.PI / 2, act: 'browse' }); K.person(-W / 2 + 1.35, 4.7, { yaw: Math.PI / 2, act: 'browse' }); K.person(0.75, D - 3.4, { yaw: Math.PI, act: 'chat' });
  },
};
