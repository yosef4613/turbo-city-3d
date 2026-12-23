// "קניון טורבו — חנות המותג": סגול כהה וזהב, במות תצוגה מוארות, שערי אור, ושעון יד ענק על הקיר — הרצועה מהרצפה ועד התקרה.
// נבנה גם בקניון (המעטפת משם) וגם כעסק רגיל. 1.4 המטרים הראשונים משני צדי הדלת פנויים (חלון הראווה של הקניון).
import { S, shade } from '../kit.js';
import { row, cell, rr, vol } from '../goods.js';
import { text } from '../labels.js';
import { disc } from './garage.js';
import { hand } from './taxi.js';

row('watches', (g, w, h, r) => { // שעוני יד על כריות תצוגה
  for (let i = 0; i < 10; i++) {
    const x = 26 + i * 51, st = ['#23262b', '#6b3a1e', '#c9ced3', '#d8ae4a', '#1f3f7a'][Math.floor(r() * 5)], cs = r() < 0.55 ? '#e2b84e' : '#dfe4e8', fc = r() < 0.5 ? '#f8f4e6' : r() < 0.5 ? '#17181d' : '#1f4a8a';
    g.fillStyle = '#8a6cbc'; g.beginPath(); g.moveTo(x - 20, h); g.lineTo(x - 14, 14); g.lineTo(x + 14, 14); g.lineTo(x + 20, h); g.fill();
    g.fillStyle = st; rr(g, x - 9, 4, 18, h - 8, 5); g.fill(); vol(g, x - 9, 4, 18, h - 8, 0.8); g.fillStyle = cs; g.beginPath(); g.arc(x, 46, 20, 0, 7); g.fill(); g.fillRect(x + 18, 42, 6, 8); g.fillStyle = fc; g.beginPath(); g.arc(x, 46, 15, 0, 7); g.fill();
    g.strokeStyle = fc === '#f8f4e6' ? '#17181d' : '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 8, 40); g.lineTo(x, 46); g.lineTo(x + 6, 34); g.stroke();
  }
});
row('dashcams', (g, w, h, r) => { // מצלמות דרך ומסכי ניווט
  for (let i = 0; i < 7; i++) {
    const x = 4 + i * 73;
    if (i % 2) { g.fillStyle = '#17181d'; rr(g, x, 22, 66, 48, 6); g.fill(); g.fillStyle = '#9fd4b0'; g.fillRect(x + 5, 27, 56, 38); g.fillStyle = '#5fa0e0'; g.fillRect(x + 5, 27, 17, 38); g.strokeStyle = '#f7d25a'; g.lineWidth = 6; g.beginPath(); g.moveTo(x + 30, 65); g.lineTo(x + 38, 44); g.lineTo(x + 61, 36); g.stroke(); g.fillStyle = '#d0301f'; g.beginPath(); g.arc(x + 38, 46, 6, 0, 7); g.fill(); g.fillStyle = '#3a3d44'; g.fillRect(x + 27, 70, 12, 14); g.fillRect(x + 14, 84, 38, 12); } else {
      g.fillStyle = '#3a3d44'; g.fillRect(x + 27, 8, 12, 20); g.fillRect(x + 14, 4, 38, 8); g.fillStyle = r() < 0.5 ? '#23262b' : '#4a4f58'; rr(g, x + 2, 26, 62, 44, 14); g.fill(); g.fillStyle = '#c9ced3'; g.beginPath(); g.arc(x + 25, 48, 19, 0, 7); g.fill(); g.fillStyle = '#0c1118'; g.beginPath(); g.arc(x + 25, 48, 15, 0, 7); g.fill(); g.fillStyle = '#3f86d0'; g.beginPath(); g.arc(x + 25, 48, 8, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(x + 18, 40, 5, 5); g.fillStyle = '#ff4a3a'; g.fillRect(x + 50, 36, 7, 7); g.fillStyle = '#e8e2f2'; g.fillRect(x + 6, 74, 54, 22);
    }
  }
});
cell('tote', 256, 256, (g, w, h) => { // תיק עור גדול עם אבזם זהב (רקע שקוף)
  g.strokeStyle = '#6e3a1a'; g.lineWidth = 15; g.beginPath(); g.arc(128, 100, 56, Math.PI, 0); g.stroke(); g.strokeStyle = '#a8643a'; g.lineWidth = 6; g.beginPath(); g.arc(128, 100, 58, Math.PI, 0); g.stroke();
  const q = g.createLinearGradient(20, 0, 236, 0); q.addColorStop(0, '#a85a2a'); q.addColorStop(0.3, '#d08a4e'); q.addColorStop(1, '#7a3c18'); g.fillStyle = q; g.beginPath(); g.moveTo(44, 92); g.lineTo(212, 92); g.lineTo(238, 238); g.quadraticCurveTo(238, 254, 222, 254); g.lineTo(34, 254); g.quadraticCurveTo(18, 254, 18, 238); g.fill();
  g.fillStyle = '#8a4820'; g.beginPath(); g.moveTo(42, 90); g.lineTo(214, 90); g.lineTo(206, 158); g.quadraticCurveTo(128, 190, 50, 158); g.fill(); g.strokeStyle = '#f0c98a'; g.lineWidth = 3; g.setLineDash([9, 6]); g.beginPath(); g.moveTo(52, 98); g.lineTo(58, 152); g.quadraticCurveTo(128, 180, 198, 152); g.lineTo(204, 98); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#efc255'; rr(g, 104, 146, 48, 40, 8); g.fill(); g.fillStyle = '#8a4820'; rr(g, 114, 156, 28, 20, 4); g.fill(); g.fillStyle = '#efc255'; g.fillRect(122, 152, 12, 30); for (const x of [68, 180]) { g.beginPath(); g.arc(x, 100, 9, 0, 7); g.fill(); }
});
const DK = '#1b1226', GOLD = '#d9ac48', GOLD2 = '#a57d2c';

export default {
  id: 'gadgets', W: 12, D: 14, H: 4.2,
  floor: ['#75668c', S.stone, 12], wall: '#6a479c', back: '#4b3178', ceil: '#4a3569', trim: GOLD2, frame: '#1b1226',
  build(K, o) {
    const { geo, COL } = K, W = K.W, D = K.D, H = K.H;
    // שערי אור: פס זהב זוהר על הקירות והתקרה
    const nG = Math.max(2, Math.round((D - 4) / 3.2)), zG = (i) => 2.6 + (D - 4.6) * i / (nG - 1);
    for (let i = 0; i < nG; i++) { const z = zG(i); for (const s of [-1, 1]) { geo.box(s * W / 2, 0, z - 0.16, s * (W / 2 - 0.55), H, z + 0.16, DK, S.gloss); geo.box(s * (W / 2 - 0.55) - 0.012, 0.1, z - 0.045, s * (W / 2 - 0.55) + 0.012, H - 0.22, z + 0.045, '#ffd98a', S.glow, { e: 150 }); K.solid(s > 0 ? W / 2 - 0.55 : -W / 2, z - 0.16, s > 0 ? W / 2 : -W / 2 + 0.55, z + 0.16, 2); } geo.box(-W / 2, H - 0.22, z - 0.16, W / 2, H, z + 0.16, DK, S.gloss); geo.box(-W / 2 + 0.55, H - 0.235, z - 0.045, W / 2 - 0.55, H - 0.215, z + 0.045, '#ffd98a', S.glow, { e: 150 }); K.light(0, z, 1.6, 0.42, [1, 0.84, 0.56], W - 2, 0.09); }
    // שביל כהה עם שוליים זוהרים מהדלת לדלפק
    K.floor(-0.95, 1.5, 0.95, D - 3.1, '#251a33', S.stone, 90, H, 0.008); for (const s of [-1, 1]) K.floor(s * 0.99 - 0.035, 1.5, s * 0.99 + 0.035, D - 3.1, GOLD, S.stone, 90, H, 0.012);

    // ---- השעון הענק ----
    K.back(0, () => {
      const cy = Math.min(2.55, H - 1.5), R = Math.min(1.28, H - cy - 0.2), sw = 0.62;
      geo.box(-1.9, 0, -0.06, 1.9, H, 0, '#1a1028', S.gloss, { skip: 'k' });
      geo.box(-sw, 0, -0.24, sw, H, -0.06, '#6e3a1c', S.fabric, { aoB: 0.8 }); for (const s of [-1, 1]) geo.box(s * (sw - 0.07) - 0.018, 0, -0.25, s * (sw - 0.07) + 0.018, H, -0.24, '#e0b878', S.plain, { skip: 'k' }); // הרצועה והתפר
      for (const s of [-1, 1]) for (const x of [-1, 1]) geo.box(x * sw - 0.10, cy + s * (R - 0.05) - 0.2, -0.36, x * sw + 0.10, cy + s * (R - 0.05) + 0.2, -0.08, GOLD, S.metal); // אוזניים
      // גוף עגול: טבעות לעומק
      const ring = (r0, z0, r1, z1, c, k) => { const n = 28; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, m = (a + b) / 2, p = (t, r, z) => [Math.cos(t) * r, cy + Math.sin(t) * r, z]; const nx = Math.abs(z1 - z0), nz = -Math.abs(r1 - r0), l = Math.hypot(nx, nz) || 1; geo.quad(p(b, r1, z1), p(b, r0, z0), p(a, r0, z0), p(a, r1, z1), [Math.cos(m) * nx / l, Math.sin(m) * nx / l, nz / l], c, k, 0.75 + 0.25 * Math.sin(m)); } };
      ring(R, -0.06, R, -0.34, GOLD2, S.metal); ring(R, -0.34, R * 0.94, -0.42, GOLD, S.metal); ring(R * 0.94, -0.42, R * 0.84, -0.40, '#f0cc74', S.metal);
      disc(K, 0, cy, -0.385, '-z', R * 0.85, '#fbf3dc', S.glow, { seg: 28, e: 5 }); disc(K, 0, cy, -0.39, '-z', R * 0.52, '#efe3c2', S.plain, { seg: 24 });
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, l = i % 3 ? 0.12 : 0.24, w = i % 3 ? 0.028 : 0.05, P = (r, t) => [-Math.sin(a) * r - Math.cos(a) * t, cy + Math.cos(a) * r - Math.sin(a) * t, -0.396], r1 = R * 0.80; geo.quad(P(r1 - l, -w), P(r1 - l, w), P(r1, w), P(r1, -w), [0, 0, -1], i % 3 ? '#4a3520' : '#a8761e', S.plain); }
      hand(K, 0, cy, -0.402, (10 + 9 / 60) / 12 * Math.PI * 2, R * 0.46, 0.055, '#22143a'); hand(K, 0, cy, -0.408, 9 / 60 * Math.PI * 2, R * 0.70, 0.038, '#22143a'); hand(K, 0, cy, -0.412, 35 / 60 * Math.PI * 2, R * 0.74, 0.012, '#c8281c'); disc(K, 0, cy, -0.416, '-z', 0.075, GOLD, S.chrome, { seg: 10 });
      geo.rod([-R, cy, -0.22], [-R - 0.2, cy, -0.22], 0.10, GOLD, S.metal, { seg: 8 }); geo.rod([-R + 0.06, cy + 0.6, -0.22], [-R - 0.02, cy + 0.68, -0.22], 0.06, GOLD, S.metal, { seg: 6 });
      K.light(0, -0.9, 2.0, 0.9, [1, 0.86, 0.62], 1.6, 0);
    }, 0.02);
    // ---- הלוגו ותיקים משני צדי השעון ----
    const bx = W / 2 - 2.05, bl = 2.9;
    for (const s of [1, -1]) K.back(s * bx, () => { K.shelf(bl, s > 0 ? ['bags', 'bags', 'bags'] : ['gadgets', 'dashcams', 'bags'], { h: 2.35, n: 3, d: 0.42, c: '#6d4f9c', k: S.gloss, led: '#ffd98a', price: GOLD2, topC: GOLD }); const w = 3.0, h = w / K.labels.ratio(o.logo); geo.box(-w / 2 - 0.05, 2.80, -0.14, w / 2 + 0.05, 2.90 + h, 0, GOLD2, S.metal); K.sign(o.logo, 0, 2.85, -0.145, w, h, 0.85); K.light(0, -0.6, 1.3, 0.5, [1, 0.86, 0.6], 2, 0); });
    // ---- הדלפק ----
    K.at(0, D - 2.35, 0, () => { K.counter(2.9, { c: '#5a3a8c', k: S.gloss, top: '#f1e8d8', accent: GOLD, led: '#ffd98a', logo: null, till: 0.95, wx: -0.2 }); for (let i = 0; i < 9; i++) geo.box(-1.3 + i * 0.325 - 0.02, 0.34, -0.365, -1.3 + i * 0.325 + 0.02, 0.92, -0.35, GOLD, S.metal, { skip: 'kb' }); geo.box(-1.15, 1.07, -0.25, -0.55, 1.12, 0.1, '#2a1942', S.fabric); K.row('watches', -1.12, -0.58, 1.12, -0.18, { sc: 0.7, deep: 0 }); });

    // ---- במות עגולות מוארות ----
    const stage = (x, z, r, h, top) => K.at(x, z, 0, () => { geo.cyl(0, 0, 0, r + 0.1, 0.09, GOLD2, S.metal, { seg: 16 }); geo.cyl(0, 0.09, 0, r, h - 0.15, '#5d3d92', S.gloss, { seg: 16, caps: '', aoB: 0.55 }); geo.cyl(0, h - 0.06, 0, r + 0.015, 0.045, '#e0c2ff', S.glow, { seg: 16, caps: '', e: 130 }); geo.cyl(0, h - 0.015, 0, r + 0.02, 0.03, '#f4eefb', S.marble, { seg: 16 }); K.solid(-r - 0.1, -r - 0.1, r + 0.1, r + 0.1, h); top(h + 0.015); K.light(0, -r * 0.9, 1.35, 0.75, [0.92, 0.80, 1], r, r); });
    const tote = (tint) => (y) => { geo.box(-0.27, y, -0.10, 0.27, y + 0.44, 0.10, shade(tint ? tint : '#8a4820', 0.8), S.fabric, { skip: 'b' }); K.card('tote', 0, y - 0.01, -0.115, 0.72, 0.74, { tint: tint || '#ffffff' }); K.at(0, 0, Math.PI, () => K.card('tote', 0, y - 0.01, -0.115, 0.72, 0.74, { tint: tint || '#ffffff' })); };
    const cam = (y) => { // מצלמת דרך גדולה — דגם תצוגה
      geo.cyl(0, y, 0, 0.16, 0.03, GOLD, S.metal, { seg: 10 }); geo.rod([0, y, 0], [0, y + 0.22, 0], 0.03, COL.chrome, S.chrome, { seg: 5 }); geo.box(-0.34, y + 0.2, -0.13, 0.34, y + 0.58, 0.13, '#2a2d34', S.gloss); geo.rod([0.08, y + 0.39, -0.12], [0.08, y + 0.39, -0.24], 0.17, '#c9ced3', S.metal, { seg: 12 }); disc(K, 0.08, y + 0.39, -0.24, '-z', 0.17, '#dfe4e8', S.chrome, { seg: 14 }); disc(K, 0.08, y + 0.39, -0.245, '-z', 0.135, '#0b0f16', S.gloss, { seg: 14 }); disc(K, 0.08, y + 0.39, -0.25, '-z', 0.075, '#3f8ae0', S.glow, { seg: 10, e: 60 }); geo.box(-0.27, y + 0.46, -0.14, -0.20, y + 0.52, -0.13, '#ff3a2a', S.glow, { e: 180 }); K.at(0, 0.135, Math.PI, () => K.card('screen', 0, y + 0.23, 0, 0.54, 0.31, { glow: 0.7 }));
    };
    const watch = (strap) => (y) => { // שעון יד גדול על מעמד
      geo.box(-0.10, y, -0.05, 0.10, y + 0.72, 0.07, strap, S.fabric); geo.box(-0.12, y + 0.0, -0.08, 0.12, y + 0.05, 0.12, GOLD, S.metal); geo.rod([0, y + 0.38, -0.04], [0, y + 0.38, -0.13], 0.21, GOLD, S.metal, { seg: 14 }); disc(K, 0, y + 0.38, -0.13, '-z', 0.21, '#f0cc74', S.metal, { seg: 16 }); disc(K, 0, y + 0.38, -0.135, '-z', 0.165, '#fbf5e4', S.glow, { seg: 16 }); hand(K, 0, y + 0.38, -0.139, 5.3, 0.09, 0.016); hand(K, 0, y + 0.38, -0.141, 0.95, 0.13, 0.011);
    };
    const zs = [], n = Math.max(2, Math.round((D - 6.2) / 2.5)); for (let i = 0; i < n; i++) zs.push(3.35 + (D - 7.6) * i / (n - 1));
    const L = [tote(), watch('#23262b'), cam], Rr = [cam, tote('#a9b8ff'), watch('#7a2f2a')];
    zs.forEach((z, i) => { stage(1.95, z, 0.44, 0.92 - (i % 2) * 0.14, L[i % 3]); stage(-1.95, z + 0.1, 0.44, 0.92 - ((i + 1) % 2) * 0.14, Rr[i % 3]); });

    // ---- מדפי הקיר: בין השערים ----
    const LF = [['bags', 'bags', 'bags'], ['watches', 'watches', 'watches', 'gifts'], ['bags', 'gifts', 'bags']], RT = [['dashcams', 'dashcams', 'gadgets', 'dashcams'], ['gadgets', 'phones', 'dashcams', 'cases'], ['watches', 'watches', 'gifts', 'watches']];
    for (let i = 0; i < nG - 1; i++) { const a = zG(i) + 0.2, b = zG(i + 1) - 0.2, L1 = b - a, oo = { h: 2.6, d: 0.42, c: '#6d4f9c', k: S.gloss, led: '#ffd98a', price: GOLD2, topC: GOLD, y0: 0.42 };
      K.right((a + b) / 2, () => { K.shelf(L1, LF[i % 3], { ...oo, n: LF[i % 3].length }); }); K.left((a + b) / 2, () => { K.shelf(L1, RT[i % 3], { ...oo, n: RT[i % 3].length }); }); }
    K.label('gadgets_a', 254, 60, (g, w, h) => { g.fillStyle = '#1b1226'; g.fillRect(0, 0, w, h); text(g, 'שעונים · תיקים', w / 2, h / 2 + 2, w - 16, 40, '#f0cc74', 'center', 800); }); K.label('gadgets_b', 254, 60, (g, w, h) => { g.fillStyle = '#1b1226'; g.fillRect(0, 0, w, h); text(g, 'מצלמות דרך', w / 2, h / 2 + 2, w - 16, 40, '#f0cc74', 'center', 800); });
    for (let i = 0; i < nG - 1; i++) { const z = (zG(i) + zG(i + 1)) / 2; K.right(z, () => K.sign('gadgets_a', 0, 2.82, -0.05, 1.9, 0.45, 0.8)); K.left(z, () => K.sign('gadgets_b', 0, 2.82, -0.05, 1.9, 0.45, 0.8)); }
    // ---- תאורה ----
    for (const x of [-1.95, 1.95]) K.at(x, 0, 0, () => { for (const z of zs) { geo.cyl(0, H - 0.34, z - 0.25, 0.09, 0.3, GOLD, S.metal, { seg: 8, caps: '' }); geo.cyl(0, H - 0.345, z - 0.25, 0.08, 0.01, '#fff0d8', S.lamp, { caps: 'b', seg: 8 }); K.light(0, z - 0.25, 1.4, 0.75, [1, 0.88, 0.7], 0.16, 0.16); } });
    for (const s of [-1, 1]) K.light(s * (W / 2 - 1.0), D / 2, 1.3, 0.55, [1, 0.84, 0.62], 0, D - 5);
    K.light(0, 1.2, 2.2, 0.5, [1, 0.88, 0.7], 3, 0);
    // ---- אנשים ----
    K.person(0.95, zs[0] + 1.2, { yaw: -Math.PI / 2 - 0.5, act: 'browse' }); K.person(-W / 2 + 1.35, D * 0.45, { yaw: -Math.PI / 2, act: 'browse' }); K.person(W / 2 - 1.35, D * 0.62, { yaw: Math.PI / 2, act: 'browse' });
  },
};
