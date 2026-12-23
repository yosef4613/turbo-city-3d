// "סוליה": קיר נעליים מואר מלמעלה עד למטה, במה עגולה עם נעל ענק, ספסלי מדידה מעור כתום, מראות נמוכות, וקיר קופסאות עם סולם.
import { row, tone } from '../goods.js';
import { text } from '../labels.js';
import { shade } from '../kit.js';
import { shoe, mirror, tube, wash } from './shapes_r1.js';

// שורה: נעליים גדולות וברורות (כל נעל 0.36 מ') — נעלי עור, מגפיים ונעלי הליכה
row('bigshoes', (g, w, h, r) => {
  const L = [['#7a3f1d', '#e9d9bd', 0], ['#1c1d22', '#0c0c0e', 0], ['#e9e5da', '#c9793a', 1], ['#2b5fa8', '#f4f4f0', 1], ['#b9742e', '#5a3a20', 2], ['#c8392b', '#f4f4f0', 1], ['#3a2417', '#141010', 0], ['#4d5a3a', '#e0d3b4', 2]];
  let last = -1; for (let x = 8; x < w - 92; x += 101) {
    let i; do { i = Math.floor(r() * L.length); } while (i === last); last = i; const [c, s, t] = L[i], b = h - 3, u = 86, top = t === 2 ? 82 : 50;
    g.fillStyle = s; g.beginPath(); g.moveTo(x, b - 12); g.lineTo(x + u, b - 9); g.quadraticCurveTo(x + u + 3, b, x + u - 5, b); g.lineTo(x + (t === 1 ? 0 : 30), b); g.lineTo(x + (t === 1 ? 0 : 28), b - (t === 1 ? 0 : 5)); g.lineTo(x + 25, b); g.lineTo(x, b); g.fill();
    const p = () => { g.beginPath(); g.moveTo(x + 1, b - 11); g.quadraticCurveTo(x - 2, b - top * 0.6, x + 3, b - top); g.lineTo(x + 33, b - top + 2); g.quadraticCurveTo(x + 40, b - 40, x + 56, b - 32); g.quadraticCurveTo(x + u + 3, b - 30, x + u, b - 9); g.closePath(); };
    p(); g.fillStyle = c; g.fill(); g.save(); p(); g.clip(); g.fillStyle = 'rgba(255,255,255,.26)'; g.beginPath(); g.ellipse(x + 66, b - 27, 17, 5, 0.25, 0, 7); g.fill(); g.fillRect(x + 6, b - top, 6, top); g.fillStyle = 'rgba(0,0,0,.26)'; g.fillRect(x, b - 17, u + 4, 8); g.fillStyle = tone(c, 0.55); g.fillRect(x, b - top, 36, 6); if (t === 1) { g.fillStyle = s; g.beginPath(); g.moveTo(x + 24, b - 12); g.lineTo(x + 38, b - 36); g.lineTo(x + 46, b - 34); g.lineTo(x + 34, b - 12); g.fill(); } g.restore();
    g.strokeStyle = t === 1 ? '#ffffff' : '#f0dcb0'; g.lineWidth = 3; for (let k = 0; k < (t === 2 ? 5 : 3); k++) { const yy = b - 34 - k * (t === 2 ? 9 : 5), xx = x + (t === 2 ? 40 - k * 2.5 : 48 - k * 7); g.beginPath(); g.moveTo(xx - 7, yy - 2); g.lineTo(xx + 3, yy + 4); g.stroke(); }
  }
});
export default {
  id: 'shoes', W: 9, D: 9, H: 3.5,
  floor: ['#8c6847', 10], wall: '#d9cbb6', back: '#b9601c', ceil: '#e9e1d2', trim: '#2a2b30', frame: '#1b1c20',
  views: [{ name: '', x: 0, z: 2.5, yaw: Math.PI, pitch: -0.03 }, { name: 'b', x: 0, z: 4.9, yaw: Math.PI * 1.42, pitch: -0.03 }, { name: 'c', x: 0.4, z: 5.4, yaw: Math.PI * 0.62, pitch: -0.05 }],
  build(K, o) {
    const { S, geo, labels } = K, W = K.W, D = K.D, H = K.H, org = '#e88a1c', dark = '#26272c', wood = '#b98550', pi = Math.PI;
    K.label('shoes_step', 256, 96, (g, w, h) => { g.fillStyle = '#e88a1c'; g.fillRect(0, 0, w, h); text(g, 'נעליים לכל צעד', w / 2, 38, w - 24, 42, '#ffffff', 'center', 900); text(g, 'מדידה חינם, בלי לחץ', w / 2, 76, w - 24, 22, '#2a1a08', 'center', 800); });
    // ---- קיר הנעליים המואר (‎-x — ימין המסך) וחלקו על הקיר האחורי ----
    const lit = (L, n = 5) => {
      const top = 0.42 + n * 0.5; geo.box(-L / 2, 0.3, -0.04, L / 2, top, 0, '#c4a877', S.glow, { e: 0, skip: 'k' }); geo.box(-L / 2 - 0.06, 0, -0.4, L / 2 + 0.06, 0.3, 0, dark, S.gloss); geo.box(-L / 2 - 0.06, top, -0.4, L / 2 + 0.06, top + 0.1, 0, dark, S.gloss);
      for (const s of [-1, 1]) geo.box(s * (L / 2 + 0.03) - 0.03, 0.3, -0.36, s * (L / 2 + 0.03) + 0.03, top, 0, dark, S.gloss);
      for (let i = 0; i < n; i++) { const y = 0.36 + i * 0.5; if (i) geo.box(-L / 2, y - 0.045, -0.32, L / 2, y, -0.02, wood, S.wood, { aoB: 0.95 }); const m = Math.floor((L - 0.1) / 0.4); for (let j = 0, q = -1; j < m; j++) { let u; do { u = Math.floor(K.rnd() * 5); } while (u === q); q = u; K.card('bigshoes', -L / 2 + L * (j + 0.5) / m, y, -0.2, 0.396, 0.376, { u0: (4 + u * 101) / 512, u1: (105 + u * 101) / 512, aoB: 0.85 }); } }
      K.led(-L / 2, top - 0.03, -0.34, L / 2, '#ffe2b0', 1); K.solid(-L / 2, -0.4, L / 2, 0.05, top); wash(K, 0, -0.95, L * 0.8, 1.1, 0.85, [1, 0.84, 0.58]);
    };
    const SL = Math.min(2.9, (D - 3.4) / 2 - 0.1); for (let z = 1.9 + SL / 2; z + SL / 2 < D - 1.2; z += SL + 0.16) K.left(z, () => lit(SL));
    // ---- הקיר האחורי ----
    K.back(-0.2, () => { const lw = Math.min(4.4, W * 0.36), lh = lw / labels.ratio(o.logo); K.sign(o.logo, 0, Math.min(2.45, H - lh - 0.22), -0.04, lw, lh, 0.8); geo.box(-lw / 2 - 0.1, 2.28, -0.05, lw / 2 + 0.1, 2.32, 0, org, S.glow, { e: 90 }); wash(K, 0, -0.8, 2.6, 1.1, 0.6, [1, 0.8, 0.5]); });
    for (const x of [-1.6, 0, 1.2]) K.back(x - 0.2, () => { geo.box(-0.62, 1.42, -0.3, 0.62, 1.47, 0, wood, S.wood); K.led(-0.6, 1.39, -0.28, 0.6, '#ffe2b0', 0.8); for (const s of [-0.3, 0.3]) K.at(s, -0.16, 0, () => shoe(K, 0.36, ['#7a3f1d', '#e88a1c', '#c9c2b2'][Math.round(Math.abs(x)) % 3], { sole: '#1a1612' }), 1.47); });
    K.at(-0.2, D - 2.2, 0, () => { K.counter(2.7, { c: dark, k: S.gloss, top: wood, topK: S.wood, accent: org, logo: o.logo, led: '#ffd08a' }); K.at(-0.95, 0, 0.3, () => { geo.box(-0.2, 0, -0.14, 0.2, 0.14, 0.14, org, S.plain); geo.box(-0.21, 0.14, -0.15, 0.21, 0.19, 0.15, dark, S.plain); }, 1.07); });
    // ---- קיר הקופסאות (‎+x — שמאל המסך): ערימות קופסאות אמיתיות, וסולם ----
    const BC = ['#e88a1c', '#26272c', '#efe7d6', '#b5471f', '#c9a678', '#3b5a78'], bl = D - 3.6;
    K.right(1.9 + bl / 2, () => {
      const L = bl, cw = Math.max(0.44, bl / 17), n = Math.floor(L / cw), x0 = -L / 2; geo.box(x0 - 0.05, 0, -0.06, x0 + L + 0.05, 2.72, 0, '#3a2c20', S.wood, { skip: 'k' }); for (const y of [0, 0.88, 1.76, 2.64]) geo.box(x0 - 0.05, y, -0.42, x0 + L + 0.05, y + 0.07, 0, wood, S.wood);
      for (let i = 0; i <= Math.round(L / 1.9); i++) { const x = x0 + L * i / Math.round(L / 1.9); geo.box(x - 0.03, 0, -0.42, x + 0.03, 2.7, 0, wood, S.wood); }
      for (let s = 0; s < 3; s++) for (let i = 0; i < n; i++) { const m = K.rnd() < 0.12 ? 2 : 4, x = x0 + 0.05 + i * (L - 0.1) / n; const c = BC[Math.floor(K.rnd() * 6)], h = 0.185 * m, y = 0.07 + s * 0.88, zz = -0.36 - K.rnd() * 0.03; geo.box(x + 0.015, y, zz, x + cw - 0.02, y + h, -0.08, c, S.plain, { skip: 'kblr', aoB: 0.8 }); for (let j = 1; j <= m; j++) { const yy = y + j * 0.185; geo.box(x + 0.015, yy - 0.055, zz - 0.012, x + cw - 0.02, yy - 0.045, zz, shade(c, 0.5), S.plain, { skip: 'kbtlr' }); if (j < m) geo.box(x + 0.015, yy - 0.004, zz - 0.012, x + cw - 0.02, yy + 0.008, zz, shade(c, 0.5), S.plain, { skip: 'kbtlr' }); geo.box(x + 0.14, yy - 0.15, zz - 0.008, x + 0.28, yy - 0.075, zz, '#f7f3e8', S.plain, { skip: 'kbtlr' }); } }
      const lx = -L * 0.16; for (const s of [-1, 1]) geo.rod([lx + s * 0.24, 0, -0.95], [lx + s * 0.24, 2.9, -0.4], 0.03, org, S.gloss, { seg: 4 }); for (let i = 1; i < 8; i++) { const t = i / 8.3; geo.box(lx - 0.24, 2.9 * t - 0.018, -0.95 + 0.55 * t - 0.04, lx + 0.24, 2.9 * t + 0.018, -0.95 + 0.55 * t + 0.04, org, S.gloss); } tube(K, [[x0, 2.86, -0.42], [x0 + L, 2.86, -0.42]], 0.028, '#c9ced3', S.chrome, 5);
      K.solid(x0, -0.44, x0 + L, 0.05, 2.7); K.solid(lx - 0.26, -0.95, lx + 0.26, -0.4, 1); wash(K, 0, -1.0, L * 0.8, 1.1, 0.75, [1, 0.85, 0.62]);
    });
    // ---- הבמה העגולה עם נעל הענק ----
    const px = Math.min(2.15, W / 2 - 2.25); K.at(px, 3.55, 0, () => {
      geo.cyl(0, 0, 0, 1.0, 0.16, dark, S.gloss, { seg: 20, top: '#3a3b42' }); geo.torus(0, 0.17, 0, 1.0, 0.025, '#ffd08a', S.glow, { seg: 20, tube: 4, e: 160 }); geo.cyl(0, 0.16, 0, 0.66, 0.3, '#efe7d6', S.gloss, { seg: 20 });
      K.at(0, 0, -0.35 + pi, () => shoe(K, 1.25, org, { kind: 'boot', laces: 1, sole: '#4a2a12', lace: '#fff6e2' }), 0.46);
      for (const [a, c] of [[0.2, '#7a3f1d'], [pi / 2 + 0.6, '#1c1d22'], [pi + 0.25, '#2b5fa8'], [-0.95, '#c8392b']]) K.at(Math.cos(a) * 0.83, -Math.sin(a) * 0.83, a + pi / 2, () => shoe(K, 0.33, c), 0.16);
      K.solid(-0.85, -0.85, 0.85, 0.85, 1.4); K.light(0, 0, 1.3, 1.1, [1, 0.82, 0.55], 0.5, 0.5);
    });
    geo.cyl(px, H - 0.16, 3.55, 1.05, 0.16, dark, S.gloss, { seg: 20, caps: '' }); geo.cyl(px, H - 0.13, 3.55, 0.95, 0.02, '#ffe9c8', S.lamp, { seg: 20, caps: 'b' });
    // ---- ספסלי מדידה: עור כתום על שטיח, מד רגל, מראה נמוכה נוטה ----
    const bench = (x, z) => K.at(x, z, 0, () => {
      K.rug(-1.15, -1.0, 1.15, 0.75, '#3b3c43', '#55565e'); geo.box(-0.9, 0.16, -0.24, 0.9, 0.3, 0.3, dark, S.gloss); for (const s of [-0.45, 0.45]) geo.box(s - 0.43, 0.3, -0.27, s + 0.43, 0.48, 0.33, org, S.gloss, { aoB: 0.7 }); for (const s of [-0.8, 0.8]) geo.box(s - 0.04, 0, -0.18, s + 0.04, 0.16, 0.24, wood, S.wood);
      K.solid(-0.9, -0.27, 0.9, 0.33, 0.5); K.person(-0.42, -0.02, { kind: 'sit', act: 'chat' });
      K.at(0.5, -0.62, 0, () => shoe(K, 0.34, '#7a3f1d')); K.at(0.42, -0.86, 0.2, () => shoe(K, 0.34, '#7a3f1d'));
    });
    const bx = -Math.min(1.95, W / 2 - 2.35); bench(bx, 3.35); if (D > 11) { bench(bx, 6.6); bench(px, 7.0); }
    const mir = (x, z, rot) => K.at(x, z, rot, () => { mirror(K, 0, 0.06, 0.62, 0.62, org, { tilt: 0.24 }); K.at(0, 0, pi, () => geo.box(-0.33, 0, -0.32, 0.33, 0.05, 0.02, dark, S.gloss)); K.solid(-0.3, -0.05, 0.3, 0.3, 0.5); });
    mir(bx - 0.2, 5.0, 0); K.back(W / 2 - 1.1, () => { mirror(K, 0, 0.2, 0.9, 2.0, org); }); mir(px + 0.1, 5.35, -0.4);
    K.back(-W / 2 + 1.35, () => { K.sign('shoes_step', 0, 1.5, -0.03, 1.8, 0.68, 0.5); geo.box(-0.8, 0, -0.42, 0.8, 0.5, -0.02, wood, S.wood); K.row('shoeboxes', -0.75, 0.75, 0.5, -0.36, { sc: 1.6 }); K.solid(-0.8, -0.42, 0.8, 0.05, 1.1); });
    for (const x of [-2.2, 0]) for (let z = 2.6; z < D - 1.4; z += D > 11 ? 3.6 : 2.5) K.pendant(x, z, H - 0.9, { style: 'dome', color: org, r: 0.26, lr: 2.0, i: 0.8 });
    if (D > 11) for (let z = 2.8; z < D; z += 2.4) for (const x of [-3, 0, 3]) K.light(x, z, 2.1, 0.45, [1, 0.85, 0.62]);
    if (D > 11) K.track(1.2, W / 2 - 1.2, 7.0, 4); K.track(1.4, W / 2 - 0.9, D - 3.4, 3, { r: 1.6 });
    K.person(W / 2 - 1.3, 5.9, { yaw: -pi / 2, act: 'browse' }); K.person(0.5, D - 3.45, { yaw: pi, act: 'wait' });
  },
};
