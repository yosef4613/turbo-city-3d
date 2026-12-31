// "מוניות טורבו — המשרד": דלפק מוקדן שנראה כמו חזית של מונית, מפת עיר מוארת, לוח מפתחות, שעונים, ובחוץ חונה מונית.
import { S } from '../kit.js';
import { text } from '../labels.js';
import { row } from '../goods.js';
import { car, disc } from './garage.js';
import { coffeeMachine } from './fuelshop.js';

// שורה: מפתחות תלויים על ווים, עם תגיות (גם לתאי המפתחות במלון)
row('keys', (g, w, h, r) => {
  for (let i = 0; i < 14; i++) {
    const x = 18 + i * 36.4, c = ['#f2b817', '#c8392b', '#f7f3e6', '#2f80c8'][Math.floor(r() * 4)]; if (r() < 0.12) continue;
    g.fillStyle = '#e8ecef'; g.fillRect(x - 3, 0, 6, 12); g.strokeStyle = '#d8b25a'; g.lineWidth = 4; g.beginPath(); g.arc(x, 20, 8, 0, 7); g.stroke();
    g.fillStyle = '#e0bd62'; g.save(); g.translate(x, 28); g.rotate(-0.16); g.fillRect(-9, 0, 6, 36); g.fillRect(-14, 24, 6, 5); g.fillRect(-14, 31, 6, 5); g.restore();
    g.save(); g.translate(x, 28); g.rotate(0.12); g.fillStyle = c; g.fillRect(-2, 2, 17, 40); g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(2, 16, 9, 12); g.restore();
  }
});
const Y = '#f2b817', BK = '#17181b';

function drawMap(g, w, h) {
  g.fillStyle = '#0c2233'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#14506e'; g.beginPath(); g.moveTo(0, 0); g.lineTo(96, 0); g.quadraticCurveTo(60, 90, 104, 150); g.quadraticCurveTo(140, 220, 84, h); g.lineTo(0, h); g.fill(); // הים
  g.save(); g.beginPath(); g.moveTo(104, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(94, h); g.quadraticCurveTo(150, 220, 112, 150); g.quadraticCurveTo(68, 90, 104, 0); g.clip();
  g.fillStyle = '#17384a'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f5a3f'; g.fillRect(300, 178, 92, 66); g.fillRect(166, 64, 60, 40);
  for (let x = 100; x < w; x += 34) for (let y = 4; y < h; y += 28) { g.fillStyle = ['#21506a', '#1b4359', '#28607c'][(x * 7 + y * 3) % 3]; if (!(x > 290 && x < 390 && y > 170 && y < 240)) g.fillRect(x + 4, y + 4, 26, 20); }
  g.strokeStyle = '#f7d25a'; g.lineWidth = 7; g.beginPath(); g.moveTo(126, 0); g.lineTo(150, 146); g.lineTo(128, h); g.moveTo(100, 172); g.lineTo(w, 144); g.stroke(); g.lineWidth = 5; g.strokeStyle = '#ffb347'; g.beginPath(); g.arc(306, 150, 88, 0, 7); g.stroke(); g.strokeStyle = '#9fd4ea'; g.lineWidth = 3; g.beginPath(); g.moveTo(240, 0); g.lineTo(260, h); g.moveTo(400, 0); g.lineTo(380, h); g.moveTo(130, 60); g.lineTo(w, 40); g.moveTo(130, 262); g.lineTo(w, 250); g.stroke(); g.restore();
  for (const [x, y, c] of [[206, 160, '#ffe14a'], [330, 60, '#ffe14a'], [430, 206, '#ffe14a'], [276, 236, '#ffe14a'], [452, 90, '#ffe14a'], [152, 100, '#ff5b4a'], [360, 150, '#ff5b4a']]) { g.fillStyle = 'rgba(255,240,160,.28)'; g.beginPath(); g.arc(x, y, 18, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill(); g.fillStyle = '#17181b'; g.fillRect(x - 4, y - 3, 8, 6); }
  g.fillStyle = Y; g.fillRect(w - 214, h - 46, 214, 46); text(g, 'טורבו סיטי', w - 107, h - 22, 196, 38, BK, 'center', 900);
}

export default {
  id: 'taxi', W: 9.4, D: 8.6, H: 3.9,
  floor: ['#6d7073', S.stone, 8], wall: '#5d626a', back: '#50555d', wains: { h: 1.0, c: '#e9ae14', k: S.gloss }, ceil: '#d6d1c4', trim: '#17181b', frame: '#17181b',
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: -0.02 }, { name: 'win', x: 0.4, z: 4.4, yaw: -0.25, pitch: -0.02 }],
  build(K, o) {
    const { geo } = K, W = K.W, D = K.D, H = K.H;
    // פס שחמט סביב הקירות ושביל שחמט מהדלת אל הדלפק
    // (חומר ה-checker נותן משבצת כהה חומה על צהוב — לכן פס צהוב ומעליו משבצות שחורות)
    const band = (a, b, c, d, n) => {
      const L = Math.hypot(c - a, d - b), m = Math.round(L / 0.19), q = 0.17, P = (t, y, e) => [a + (c - a) * t + n[0] * e, y, b + (d - b) * t + n[2] * e];
      geo.quad(P(0, 1.03, 0), P(1, 1.03, 0), P(1, 1.03 + q * 2, 0), P(0, 1.03 + q * 2, 0), n, Y, S.gloss, 0.95);
      for (let i = 0; i < m; i++) { const y = 1.03 + (i % 2) * q; geo.quad(P(i / m, y, 0.004), P((i + 1) / m, y, 0.004), P((i + 1) / m, y + q, 0.004), P(i / m, y + q, 0.004), n, BK, S.gloss, 0.95); }
    };
    band(-W / 2 + 0.056, D, -W / 2 + 0.056, 0, [1, 0, 0]); band(W / 2 - 0.056, 0, W / 2 - 0.056, D, [-1, 0, 0]); band(W / 2, D - 0.056, -W / 2, D - 0.056, [0, 0, -1]);
    K.floor(-0.96, 1.25, 0.96, 5.09, Y, S.stone, 60, H, 0.01); for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) K.floor(-0.96 + i * 0.48, 1.25 + j * 0.48, -0.48 + i * 0.48, 1.73 + j * 0.48, BK, S.stone, 60, H, 0.014); for (const s of [-1, 1]) K.floor(s * 1.02 - 0.06, 1.25, s * 1.02 + 0.06, 5.12, BK, S.stone, 60, H, 0.012);

    // ---- הדלפק: חזית של מונית ----
    K.at(0, 6.0, 0, () => {
      const w = 3.9, d = 0.8;
      K.counter(w, { d, h: 1.02, c: Y, k: S.gloss, top: BK, topK: S.gloss, led: 0, till: 1.35, wx: -0.15, r: 2.6 });
      const z = -d / 2 - 0.02; geo.box(-w / 2 - 0.04, 0.10, z - 0.12, w / 2 + 0.04, 0.30, z, '#3a3e43', S.gloss); geo.box(-w / 2 - 0.03, 0.17, z - 0.13, w / 2 + 0.03, 0.21, z - 0.11, '#e4e8ea', S.chrome, { skip: 'k' }); // פגוש
      geo.box(-0.82, 0.38, z - 0.03, 0.82, 0.86, z, BK, S.gloss); for (let i = 0; i < 5; i++) geo.box(-0.76, 0.43 + i * 0.086, z - 0.05, 0.76, 0.46 + i * 0.086, z - 0.03, '#dfe4e7', S.chrome, { skip: 'k' });
      for (const s of [-1, 1]) { disc(K, s * 1.38, 0.62, z - 0.035, '-z', 0.27, '#dfe4e7', S.chrome, { seg: 16 }); geo.box(s * 1.38 - 0.2, 0.42, z - 0.03, s * 1.38 + 0.2, 0.82, z, '#3a3e43', S.plain); disc(K, s * 1.38, 0.62, z - 0.045, '-z', 0.21, '#fff2c0', S.glow, { seg: 14, e: 150 }); geo.box(s * 1.82 - 0.05, 0.5, z - 0.03, s * 1.82 + 0.05, 0.74, z, '#ff8a1f', S.glow, { e: 60 }); K.light(s * 1.38, z - 0.7, 0.8, 0.5, [1, 0.9, 0.62]); }
      geo.box(-0.42, 0.13, z - 0.14, 0.42, 0.28, z - 0.13, '#f7f3e6', S.plain, { skip: 'k' });
      // מכשיר הקשר, מיקרופון ומסכים
      geo.box(0.30, 1.07, -0.18, 0.98, 1.37, 0.16, '#2b2f34', S.metal); geo.box(0.36, 1.13, -0.19, 0.62, 1.31, -0.18, '#ffb43a', S.glow, { e: 90, skip: 'k' }); for (const x of [0.72, 0.86]) { disc(K, x, 1.26, -0.19, '-z', 0.05, '#dfe4e7', S.chrome, { seg: 8 }); disc(K, x, 1.14, -0.19, '-z', 0.03, '#ff4a3a', S.glow, { seg: 6, e: 90 }); }
      geo.rod([0.98, 1.37, 0.1], [1.06, 2.0, 0.12], 0.012, '#dfe4e7', S.chrome, { seg: 4 }); geo.cyl(0.06, 1.07, -0.08, 0.07, 0.03, BK, S.gloss, { seg: 8 }); geo.rod([0.06, 1.1, -0.08], [0.0, 1.38, 0.04], 0.012, '#9aa2a9', S.chrome, { seg: 4 }); geo.ball(0.0, 1.40, 0.05, 0.05, BK, S.metal, { seg: 6, rings: 4 });
      for (const x of [-0.75, -1.4]) { geo.box(x - 0.27, 1.20, 0.02, x + 0.27, 1.56, 0.06, BK, S.gloss); geo.box(x - 0.04, 1.07, 0.02, x + 0.04, 1.2, 0.08, '#4a4f55', S.metal); geo.box(x - 0.1, 1.34, 0.012, x + 0.1, 1.42, 0.02, Y, S.plain, { skip: 'k' }); K.at(x, 0.062, Math.PI, () => K.card('screen', 0, 1.22, 0, 0.5, 0.32, { glow: 0.7 })); }
    });
    // ---- המפה המוארת והלוגו (הקיר האחורי) ----
    K.label('taxi_map', 508, 320, drawMap);
    K.back(1.45, () => { const w = 3.75, h = w * 320 / 508; geo.box(-w / 2 - 0.09, 1.36, -0.12, w / 2 + 0.09, 1.50 + h, 0, BK, S.gloss); K.sign('taxi_map', 0, 1.43, -0.125, w, h, 0.8); K.light(0, -0.8, 1.6, 0.5, [0.7, 0.9, 1], 2.6, 0); });
    K.back(-2.6, () => { const w = 3.2, h = w / K.labels.ratio(o.logo); geo.box(-w / 2 - 0.06, 2.98, -0.12, w / 2 + 0.06, 3.10 + h, 0, BK, S.gloss); K.sign(o.logo, 0, 3.04, -0.125, w, h, 0.85); });
    // לוח המפתחות
    K.back(-2.55, () => { geo.box(-1.42, 1.42, -0.06, 1.42, 2.80, 0, '#5b3a22', S.wood); geo.box(-1.36, 1.48, -0.066, 1.36, 2.74, -0.06, '#24211f', S.plain, { skip: 'k' }); for (let i = 0; i < 3; i++) { geo.box(-1.34, 1.86 + i * 0.41, -0.10, 1.34, 1.89 + i * 0.41, -0.066, '#b98a50', S.wood); K.row('keys', -1.32, 1.32, 1.48 + i * 0.41, -0.085, { deep: 0, jit: 0, u: 0 }); } K.led(-1.3, 2.80, -0.12, 1.3, '#ffe0a0', 0.8); K.light(0, -0.6, 1.2, 0.7, [1, 0.86, 0.6], 2.0, 0); });
    // ---- שלט מונית ענק תלוי מהתקרה ----
    K.label('taxi_roof', 508, 100, (g, w, h) => { g.fillStyle = '#ffd23a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) { g.fillStyle = BK; g.fillRect(i * 20, h - 24 + j * 12, 20, 12); } text(g, 'מוניות', w / 2, 40, w - 60, 72, BK, 'center', 900); });
    // ---- קיר ‎+x: שעונים, קפה ומים ----
    K.right(4.2, () => {
      const T = [[-1.25, 10, 10, 'טורבו סיטי'], [0, 8, 10, 'לונדון'], [1.25, 3, 10, 'ניו יורק']];
      for (const [x, hr, mn] of T) { disc(K, x, 2.62, -0.05, '-z', 0.42, BK, S.gloss, { seg: 18 }); disc(K, x, 2.62, -0.056, '-z', 0.36, '#fbf7ea', S.glow, { seg: 18, e: 0 }); hand(K, x, 2.62, -0.062, (hr + mn / 60) / 12 * Math.PI * 2, 0.2, 0.028); hand(K, x, 2.62, -0.064, mn / 60 * Math.PI * 2, 0.31, 0.02); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, cx = x + Math.sin(a) * 0.3, cy = 2.62 + Math.cos(a) * 0.3; geo.box(cx - 0.025, cy - 0.025, -0.064, cx + 0.025, cy + 0.025, -0.056, BK, S.plain, { skip: 'k' }); } }
      K.label('taxi_clocks', 508, 66, (g, w, h) => { g.fillStyle = BK; g.fillRect(0, 0, w, h); T.forEach((t, i) => text(g, t[3], w * (5 - i * 2) / 6, h / 2 + 2, w / 3 - 12, 40, Y, 'center', 800)); });
      K.sign('taxi_clocks', 0, 1.78, -0.05, 3.75, 0.36, 0.5);
      geo.box(-1.0, 0, -0.55, 1.0, 0.88, 0, '#2b2f34', S.gloss); geo.box(-1.04, 0.88, -0.6, 1.04, 0.94, 0, '#e9e4da', S.marble); coffeeMachine(K, 0.55, 0.94, -0.06, '#e9ae14'); K.row(['mugs'], -0.95, 0.1, 0.94, -0.36, { sc: 0.9 }); K.solid(-1.04, -0.6, 1.04, 0, 0.9); K.light(0, -0.9, 1.4, 0.7, [1, 0.84, 0.6], 2, 0);
      geo.box(1.35, 0, -0.42, 1.75, 1.0, 0, '#eef1f2', S.gloss); geo.cyl(1.55, 1.0, -0.2, 0.16, 0.42, '#6fb6dd', S.gloss, { seg: 10 }); geo.box(1.44, 0.66, -0.44, 1.66, 0.8, -0.42, '#33404a', S.plain, { skip: 'k' }); K.solid(1.35, -0.42, 1.75, 0, 1.2);
    });
    // ---- קיר ‎-x: ספת המתנה ----
    K.left(3.5, () => { K.sofa(2.6, '#3b4047', { k: S.gloss, sit: 0 }); for (const x of [-0.35, 0.95]) geo.box(x - 0.2, 0.5, 0.02, x + 0.2, 0.86, 0.16, Y, S.fabric); K.person(-0.7, -0.1, { kind: 'sit', act: 'phone' }); K.sign('taxi_roof', 0, 1.7, -0.32, 2.5, 0.49, 0.9); geo.box(-1.3, 1.66, -0.31, 1.3, 2.24, 0, '#d99a0c', S.gloss); K.light(0, -1.0, 1.5, 0.8, [1, 0.84, 0.45], 2.2, 0); });
    K.at(-W / 2 + 1.75, 3.5, 0, () => { geo.box(-0.32, 0.34, -0.55, 0.32, 0.38, 0.55, BK, S.gloss); for (const x of [-0.26, 0.26]) for (const z of [-0.48, 0.48]) geo.box(x - 0.02, 0, z - 0.02, x + 0.02, 0.34, z + 0.02, '#cfd4d8', S.chrome); geo.box(-0.18, 0.38, -0.35, 0.14, 0.40, 0.08, '#f1eee6', S.plain); geo.box(-0.12, 0.40, -0.3, 0.2, 0.415, 0.02, Y, S.plain); K.solid(-0.32, -0.55, 0.32, 0.55, 0.4); });
    K.left(6.3, () => { K.sign(o.menu, 0, 1.5, -0.05, 1.7, 1.7 / K.labels.ratio(o.menu), 0.55); });
    // מתחת למחירון: מפות העיר וכרטיסיות נסיעה
    K.left(6.3, () => { geo.box(-0.82, 0.98, -0.2, 0.82, 1.02, 0, BK, S.gloss); geo.box(-0.82, 1.02, -0.2, 0.82, 1.09, -0.185, Y, S.gloss); K.row('@map', -0.78, 0.02, 1.02, -0.14, { sc: 0.95 }); for (let i = 0; i < 4; i++) { const x = 0.16 + i * 0.17; geo.box(x - 0.07, 1.05, -0.13 + (i % 2) * 0.02, x + 0.07, 1.31, -0.11 + (i % 2) * 0.02, Y, S.gloss, { skip: 'b' }); geo.box(x - 0.07, 1.23, -0.134 + (i % 2) * 0.02, x + 0.07, 1.27, -0.13 + (i % 2) * 0.02, BK, S.plain, { skip: 'kbtlr' }); geo.box(x - 0.05, 1.14, -0.134 + (i % 2) * 0.02, x + 0.05, 1.19, -0.13 + (i % 2) * 0.02, '#ffffff', S.plain, { skip: 'kbtlr' }); } });
    K.at(-W / 2 + 0.6, 0.95, 0, () => K.plant({ kind: 'palm', s: 1.1, pot: BK })); K.at(W / 2 - 0.55, 0.9, 0, () => { cones(K); });
    // ---- תאורה ----
    for (const x of [-1.5, 0, 1.5]) K.pendant(x, 5.6, 3.22, { style: 'dome', color: Y, r: 0.24, lr: 1.8, i: 0.8 });
    for (const x of [-3.0, 0, 3.0]) for (const z of [2.0, 4.2]) K.lampPanel(x, z, 1.3, 0.28, { r: 2.2, i: 0.72, c: [1, 0.92, 0.76], frame: BK });
    // ---- המונית שבחוץ ----
    K.at(2.9, -3.1, Math.PI / 2, () => car(K, { type: 'turbo_taxi', c: '#f5b914', out: 1, solid: 0 }), -0.12);
    K.at(-3.6, -3.1, Math.PI / 2, () => car(K, { type: 'turbo_taxi', c: '#f5b914', out: 1, solid: 0 }), -0.12);
    K.person(1.85, 4.6, { yaw: Math.PI * 0.9, kind: 'queue', act: 'wait' }); K.person(3.0, 5.2, { yaw: -Math.PI / 2, act: 'chat' });
  },
};
/** מחוג שעון שפונה ל-‎-z: מרכז (x, y, z), זווית a עם כיוון השעון, אורך l, עובי t */
export function hand(K, x, y, z, a, l, t, c = BK) {
  const dx = -Math.sin(a), dy = Math.cos(a), P = (u, v) => [x + dx * u - dy * v, y + dy * u + dx * v, z];
  const q = [P(-l * 0.14, t), P(-l * 0.14, -t), P(l, -t * 0.5), P(l, t * 0.5)];
  if ((q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) > 0) q.reverse();
  K.geo.quad(...q, [0, 0, -1], c, S.plain);
}
// קונוסים כתומים בפינה
function cones(K) { const { geo } = K; for (const [x, z] of [[0, 0], [-0.55, 0.12]]) { geo.box(x - 0.19, 0, z - 0.19, x + 0.19, 0.04, z + 0.19, '#23262b', S.plain); geo.cyl(x, 0.04, z, 0.14, 0.52, '#ee6a1c', S.gloss, { r2: 0.03, seg: 10 }); geo.cyl(x, 0.24, z, 0.105, 0.12, '#f7f3e6', S.gloss, { r2: 0.078, seg: 10, caps: '' }); } K.solid(-0.75, -0.2, 0.2, 0.3, 0.5); }
