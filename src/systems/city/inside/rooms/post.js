// "דואר טורבו": אדום ולבן — קיר תאי מיון מאחורי הדלפק, קיר תאי דואר עם מספרים, מסוע חבילות, משקל, תור בין חבלים ותיבת דואר אדומה.
import { row } from '../goods.js';
import { text, plate } from '../labels.js';
import { ropes, wash } from './shapes_r1.js';
import { tape, padded, stickers } from './shapes_stock.js';

// שורה: מעטפות וחבילות קטנות בתאי מיון
row('mail', (g, w, h, r) => {
  const env = (x, b, ew, eh, a, c) => { g.save(); g.translate(x + ew / 2, b - eh / 2); g.rotate(a); g.fillStyle = 'rgba(40,25,10,.35)'; g.fillRect(-ew / 2 + 3, -eh / 2 + 3, ew, eh); g.fillStyle = c; g.fillRect(-ew / 2, -eh / 2, ew, eh); g.strokeStyle = 'rgba(90,70,45,.75)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-ew / 2, -eh / 2); g.lineTo(0, eh * 0.12); g.lineTo(ew / 2, -eh / 2); g.stroke(); g.fillStyle = r() < 0.5 ? '#c4201c' : '#1f5aa6'; g.fillRect(ew / 2 - 14, -eh / 2 + 4, 10, 11); g.restore(); };
  for (let x = 4; x < w - 50;) {
    if (r() < 0.36) { const bw = 40 + r() * 14, bh = 40 + r() * 34; if (x + bw > w) break; g.fillStyle = r() < 0.5 ? '#c08d50' : '#d6b07a'; g.fillRect(x, h - bh, bw, bh); g.fillStyle = '#f4e6c4'; g.fillRect(x, h - bh * 0.62, bw, 8); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + bw - 5, h - bh, 5, bh); x += bw + 9; continue; }
    const ew = 52 + r() * 8, n = 1 + Math.floor(r() * 2); if (x + ew > w) break;
    for (let i = n; i >= 0; i--) env(x + i * 2, h - 5 - i * 15, ew, 36, (r() - 0.5) * 0.16, ['#fbf8ee', '#f0dfb4', '#dfeaf2'][Math.floor(r() * 3)]);
    x += ew + 9;
  }
});
export default {
  id: 'post', W: 9, D: 9, H: 3.4,
  floor: ['#d5d2ca', 9, 6], wall: '#f4f1ea', back: '#b81d1d', wains: { h: 0.95, c: '#c32322', k: 1 }, ceil: '#f6f4ee', trim: '#7c1212', frame: '#8f1717',
  views: [{ name: '', x: 0, z: 2.5, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: -0.4, z: 4.6, yaw: Math.PI * 1.4, pitch: -0.05 }, { name: 'c', x: 0.2, z: 4.9, yaw: Math.PI * 0.62, pitch: -0.03 }],
  build(K, o) {
    const { S, geo, labels } = K, W = K.W, D = K.D, H = K.H, red = '#c9211f', white = '#f6f4ee', yellow = '#ffd54a', card = ['#c79c63', '#b98a50', '#d6b07a'];
    K.label('post_boxes', 240, 240, (g, w, h) => { // תאי דואר: 6×6 דלתות מתכת עם מספר, חריץ ומנעול
      g.fillStyle = '#5b1212'; g.fillRect(0, 0, w, h); const c = w / 6, r = h / 6; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const x = i * c + 2.5, y = j * r + 2.5, a = c - 5, b = r - 5, hot = (i * 7 + j * 3) % 11 === 0; const q = g.createLinearGradient(x, y, x, y + b); q.addColorStop(0, hot ? '#ffe28a' : '#e9ecef'); q.addColorStop(1, hot ? '#e8b021' : '#a9b2ba'); g.fillStyle = q; g.fillRect(x, y, a, b); g.fillStyle = '#23262b'; g.fillRect(x + 7, y + 7, a - 14, 4); text(g, String(101 + j * 6 + i), x + a / 2 + 1, y + 23, a, 16, '#a31f1f', 'center', 900); g.fillStyle = '#23262b'; g.beginPath(); g.arc(x + a / 2, y + b - 5, 2.6, 0, 7); g.fill(); }
    });
    K.label('post_in', 256, 56, (g, w, h) => plate(g, w, h, 'קבלת חבילות', null, '#a31f1f', '#ffffff', '#ffd54a')); K.label('post_out', 256, 56, (g, w, h) => plate(g, w, h, 'מסירת דואר', null, '#a31f1f', '#ffffff', '#ffd54a'));
    // חבילה: קופסת קרטון עם סרט ותווית
    const parcel = (x, y, z, w, h, d, i = 0, rot = 0) => K.at(x, z, rot, () => { const c = card[i % 3]; geo.box(-w / 2, 0, -d / 2, w / 2, h, d / 2, c, S.plain, { aoB: 0.72 }); geo.box(-0.035, 0, -d / 2 - 0.004, 0.035, h + 0.004, d / 2 + 0.004, i % 4 === 3 ? red : '#efe0b8', S.gloss, { skip: 'blr' }); if (w > 0.3) geo.box(-w * 0.42, h * 0.4, -d / 2 - 0.006, -w * 0.12, h * 0.8, -d / 2, '#ffffff', S.plain, { skip: 'kbtlr' }); }, y);
    // ---- קיר תאי המיון (אחורי) ----
    const bw = Math.min(W - 1.6, 8.6), n = Math.round(bw / 0.62), ch = 0.46, y0 = 0.5, rows = 4;
    K.back(0, () => {
      geo.box(-bw / 2, 0, -0.04, bw / 2, y0 + rows * ch, 0, '#8d6b45', S.wood, { skip: 'k' }); geo.box(-bw / 2, 0, -0.42, bw / 2, y0, 0, white, S.gloss);
      for (let i = 0; i < rows; i++) { const y = y0 + i * ch; K.row('mail', -bw / 2 + 0.05, bw / 2 - 0.05, y + 0.02, -0.26, { sc: 1.02, deep: 0 }); geo.box(-bw / 2, y - 0.02, -0.4, bw / 2, y + 0.02, -0.02, white, S.gloss); }
      geo.box(-bw / 2 - 0.03, y0 + rows * ch - 0.02, -0.42, bw / 2 + 0.03, y0 + rows * ch + 0.05, 0, white, S.gloss);
      for (let i = 0; i <= n; i++) { const x = -bw / 2 + bw * i / n; geo.box(x - 0.02, y0, -0.4, x + 0.02, y0 + rows * ch, -0.02, white, S.gloss, { skip: 'kbt' }); }
      const lw = 3.7, lh = Math.min(H - 2.62, lw / labels.ratio(o.logo)); K.sign(o.logo, 0, 2.52 + (H - 2.52 - lh) / 2, -0.03, lh * labels.ratio(o.logo), lh, 0.85);
      K.solid(-bw / 2, -0.42, bw / 2, 0.05, 2.3); wash(K, 0, -0.9, bw + 0.6, 1.1, 0.95, [1, 0.9, 0.74]);
    });
    // ---- הדלפק הכפול: לבן עם פס אדום, משקל וחבילה, שלטים תלויים ----
    K.at(0, D - 2.35, 0, () => {
      const w = 5.0; K.counter(w, { c: white, k: S.gloss, top: red, topK: S.gloss, accent: red, logo: o.logo, led: '#ffe9c4', till: 0.35, wx: 1.1 }); K.person(-1.35, 0.77, { kind: 'worker', act: 'serve' });
      // משקל: בסיס, מגש מתכת, עמוד וצג
      K.at(1.72, 0, 0, () => { geo.box(-0.3, 1.07, -0.24, 0.3, 1.15, 0.22, '#3a4046', S.metal); geo.box(-0.34, 1.15, -0.27, 0.34, 1.18, 0.24, '#dfe4e8', S.chrome); geo.box(0.36, 1.07, 0.06, 0.42, 1.7, 0.12, '#3a4046', S.metal); geo.box(0.16, 1.58, 0.0, 0.62, 1.82, 0.1, '#16181b', S.gloss); for (let i = 0; i < 3; i++) geo.box(0.24 + i * 0.12, 1.64, -0.006, 0.31 + i * 0.12, 1.76, 0, '#ff5a3a', S.glow, { e: 160 }); parcel(-0.02, 1.18, 0, 0.46, 0.3, 0.36, 0, 0.2); });
      parcel(-2.05, 1.07, 0.05, 0.4, 0.26, 0.3, 3, -0.25); parcel(-2.05, 1.33, 0.05, 0.3, 0.17, 0.24, 1, 0.1);
      tape(K, -1.0, 1.07, -0.12); tape(K, -1.0, 1.12, -0.12, '#efe0b8'); tape(K, -0.86, 1.07, -0.18, '#c9211f'); padded(K, -0.62, 1.07, -0.12); padded(K, -0.56, 1.07, -0.075, 0.24, 0.33, '#c79a52'); stickers(K, -0.24, 1.07, -0.14); // סרט אריזה, מעטפות מרופדות, מדבקות כתובת
      for (const [x, s] of [[-2.12, 'post_in'], [2.12, 'post_out']]) { const y = Math.min(2.62, H - 0.7); geo.box(x - 0.72, y - 0.03, -0.03, x + 0.72, y + 0.34, 0.03, '#7c1212', S.gloss); K.sign(s, x, y, -0.04, 1.38, 0.31, 0.9); for (const d of [-0.6, 0.6]) geo.rod([x + d, y + 0.4, 0], [x + d, H, 0], 0.014, '#23262b', S.plain, { seg: 3 }); }
    });
    // ---- תאי הדואר (‎-x — ימין המסך) ----
    const Lb = 1.62; 
    for (let z = 1.75 + Lb / 2; z + Lb / 2 < D - 1.0; z += Lb + 0.06) K.left(z, () => {
      geo.box(-Lb / 2, 0, -0.36, Lb / 2, 0.36, 0, '#7c1212', S.gloss); geo.box(-Lb / 2 - 0.03, 0.36, -0.34, Lb / 2 + 0.03, 2.02, 0, '#7c1212', S.gloss, { skip: 'k' }); geo.box(-Lb / 2 - 0.03, 2.02, -0.38, Lb / 2 + 0.03, 2.12, 0, white, S.gloss); K.sign('post_boxes', 0, 0.38, -0.346, Lb - 0.02, 1.62, 0.12);
      K.solid(-Lb / 2, -0.38, Lb / 2, 0.05, 2.1); wash(K, 0, -0.9, 1.2, 0.95, 0.5, [1, 0.9, 0.76]);
    });
    // ---- המסוע (‎+x — שמאל המסך) ----
    const CL = D - 3.6; K.right(1.9 + CL / 2, () => {
      const L = CL, y = 0.78; geo.box(-L / 2, y - 0.16, -0.95, L / 2, y - 0.02, -0.15, '#4a525a', S.metal); geo.box(-L / 2 + 0.05, y - 0.02, -0.88, L / 2 - 0.05, y, -0.22, '#1b1d20', S.fabric); for (const z of [-0.95, -0.17]) geo.box(-L / 2, y - 0.04, z, L / 2, y + 0.07, z + 0.05, yellow, S.gloss);
      const m = Math.round(L / 1.6); for (let i = 0; i <= m; i++) { const x = -L / 2 + 0.12 + (L - 0.24) * i / m; for (const z of [-0.88, -0.24]) geo.box(x - 0.035, 0, z - 0.035, x + 0.035, y - 0.16, z + 0.035, '#4a525a', S.metal); }
      const q = Math.floor(L / 0.78); for (let i = 0; i < q; i++) { const a = K.rnd(), b = K.rnd(); parcel(-L / 2 + 0.5 + i * (L - 1) / Math.max(1, q - 1), y, -0.55, 0.42 + a * 0.2, 0.24 + b * 0.24, 0.4 + a * 0.12, i, (b - 0.5) * 0.5); }
      // הפתח בקיר: מסגרת צהובה־שחורה ורצועות גומי
      geo.box(L / 2 - 0.75, 0.62, -1.06, L / 2 + 0.05, 1.68, 0, '#7c1212', S.gloss); geo.box(L / 2 - 0.77, 0.8, -0.92, L / 2 - 0.74, 1.48, -0.18, '#101114', S.plain); for (let i = 0; i < 5; i++) geo.box(L / 2 - 0.79, 0.84, -0.9 + i * 0.145, L / 2 - 0.77, 1.48, -0.8 + i * 0.145, '#33383d', S.plain); geo.box(L / 2 - 0.79, 1.5, -1.0, L / 2 - 0.75, 1.62, -0.1, yellow, S.gloss); geo.ball(L / 2 - 0.35, 1.76, -0.5, 0.1, '#ff9a2a', S.lamp, { seg: 7, rings: 4 });
      // מדף חבילות מעל המסוע
      geo.box(-L / 2, 1.74, -0.5, L / 2 - 1.0, 1.8, 0, white, S.gloss); K.row('parcels', -L / 2 + 0.06, L / 2 - 1.05, 1.8, -0.4, { sc: 1.35 }); for (let i = 0; i <= m; i++) { const x = -L / 2 + 0.1 + (L - 1.2) * i / m; geo.box(x - 0.02, 1.5, -0.4, x + 0.02, 1.74, 0, '#7c1212', S.gloss); }
      K.solid(-L / 2, -1.0, L / 2, 0.05, 1.2); wash(K, -0.4, -1.2, L * 0.7, 1.1, 0.7, [1, 0.88, 0.68]);
    });
    // פס אדום־צהוב סביב הקירות, ומעטפת ענק מעל תאי הדואר
    for (const s of [-1, 1]) { const x = s * W / 2; geo.box(x, H - 0.5, 0, x - s * 0.025, H - 0.24, D, red, S.gloss); geo.box(x, H - 0.55, 0, x - s * 0.03, H - 0.5, D, yellow, S.gloss); }
    K.left(3.6, () => { const y = 2.24, w = 0.62, h = Math.min(0.78, H - 2.62); geo.box(-w - 0.07, y - 0.07, -0.07, w + 0.07, y + h + 0.07, 0, red, S.gloss); geo.box(-w, y, -0.1, w, y + h, 0, '#fffdf4', S.gloss); for (const s of [-1, 1]) { geo.rod([s * w, y + h, -0.11], [0, y + h * 0.38, -0.11], 0.026, red, S.gloss, { seg: 4 }); geo.rod([s * w, y, -0.11], [s * w * 0.3, y + h * 0.5, -0.11], 0.018, '#c9b48a', S.gloss, { seg: 4 }); } });
    // ---- תיבת הדואר האדומה ----
    const mx = Math.min(1.75, W / 2 - 2.6); K.at(mx + 0.75, 2.45, 0, () => {
      geo.cyl(0, 0, 0, 0.36, 0.14, '#23262b', S.gloss, { seg: 14 }); geo.cyl(0, 0.14, 0, 0.31, 1.12, red, S.gloss, { seg: 14, caps: '', aoB: 0.75 }); geo.cyl(0, 1.26, 0, 0.36, 0.08, '#8f1414', S.gloss, { seg: 14 }); geo.ball(0, 1.32, 0, 0.33, red, S.gloss, { half: 1, seg: 14, rings: 4, sy: 0.62 });
      geo.box(-0.2, 1.02, -0.335, 0.2, 1.1, -0.28, '#120606', S.plain); geo.box(-0.22, 1.1, -0.36, 0.22, 1.13, -0.27, '#8f1414', S.gloss); geo.box(-0.15, 0.52, -0.325, 0.15, 0.86, -0.28, '#ffffff', S.plain); geo.box(-0.11, 0.58, -0.33, 0.11, 0.8, -0.324, yellow, S.gloss); geo.box(-0.02, 0.6, -0.334, 0.02, 0.78, -0.329, red, S.gloss); K.solid(-0.34, -0.34, 0.34, 0.34, 1.4);
    });
    // ---- התור: חבלים אדומים ----
    const qx = 1.05, qz = D - 3.55; ropes(K, [[qx, qz - 2.1], [qx, qz - 1.05], [qx, qz]], '#c9a14a', red, S.metal); ropes(K, [[qx + 1.25, qz - 2.1], [qx + 1.25, qz - 1.05], [qx + 1.25, qz]], '#c9a14a', red, S.metal);
    for (let i = 0; i < 2; i++) K.person(qx + 0.62, qz - 0.25 - i * 1.05, { yaw: Math.PI, kind: 'queue', act: 'wait' });
    // ---- ערימת חבילות ועגלה ----
    K.at(-Math.min(1.95, W / 2 - 2.4), D - 4.9, 0.25, () => { geo.box(-0.52, 0.16, -0.36, 0.52, 0.21, 0.36, '#3a4046', S.metal); for (const x of [-0.42, 0.42]) for (const z of [-0.28, 0.28]) geo.cyl(x, 0, z, 0.07, 0.16, '#16181b', S.gloss, { seg: 6 }); for (const z of [-0.33, 0.33]) geo.rod([0.52, 0.2, z], [0.6, 1.05, z], 0.022, red, S.gloss); geo.rod([0.6, 1.05, -0.33], [0.6, 1.05, 0.33], 0.026, red, S.gloss); parcel(-0.2, 0.21, 0, 0.56, 0.42, 0.56, 1); parcel(0.29, 0.21, -0.05, 0.36, 0.34, 0.44, 2, 0.1); parcel(-0.16, 0.63, 0, 0.44, 0.3, 0.4, 3, 0.3); K.solid(-0.55, -0.4, 0.6, 0.4, 0.9); });
    if (D > 11) K.at(-Math.min(2.2, W / 2 - 2.6), 5.6, -0.3, () => { parcel(0, 0, 0, 0.7, 0.55, 0.6, 2); parcel(0.05, 0.55, 0, 0.5, 0.36, 0.44, 3, 0.4); parcel(0.75, 0, 0.1, 0.5, 0.42, 0.5, 0, -0.2); K.solid(-0.4, -0.35, 1.0, 0.4, 0.9); });
    for (const x of [-2.2, 0, 2.2]) for (let z = 2.3; z < D - 2.4; z += 2.3) K.lampPanel(x, z, 1.3, 0.34, { r: 2.0, i: 0.62, frame: red });
    K.back(-W / 2 + 0.55, () => K.clock(H - 0.42, 0.28));
    K.person(-W / 2 + 1.15, 3.7, { yaw: Math.PI / 2, act: 'browse' });
  },
};
