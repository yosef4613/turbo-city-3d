// חנות הטלפונים "אנטנה": קירות כחול־לילה, תקרה כהה עם משושי אור, שולחנות לבנים צפים עם מכשירים דולקים, קיר מסך ענק וקיר כיסויים.
import { text, rr } from '../labels.js';
import { Q, tube, wash } from './shapes_r1.js';
import { headphones } from './shapes_stock.js';

const SCR = [['#25c3f5', '#1747c9'], ['#ffb02e', '#e0372f'], ['#2fe39a', '#0d6f8f'], ['#8d5bff', '#1c2b8f']];
export default {
  id: 'phones', W: 9, D: 9.5, H: 3.5,
  floor: ['#c3ccd6', 9, 11], wall: '#2c4f8c', back: '#1d3767', ceil: '#2c3f63', trim: '#0a1226', frame: '#10151c',
  views: [{ name: '', x: 0, z: 2.5, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: 0.6, z: 6.0, yaw: Math.PI * 0.62, pitch: -0.03 }, { name: 'c', x: -0.6, z: 5.2, yaw: Math.PI * 1.42, pitch: -0.03 }],
  build(K, o) {
    const { S, geo, labels } = K, W = K.W, D = K.D, H = K.H, white = '#eef2f6', cy = '#43c8f2', cold = [0.74, 0.88, 1];
    // ארבעה מסכי טלפון בתא אחד (כל טלפון לוקח רבע)
    K.label('phones_ui', 256, 128, (g, w, h) => { for (let i = 0; i < 4; i++) { const x = i * 64, q = g.createLinearGradient(x, 0, x + 40, h); q.addColorStop(0, SCR[i][0]); q.addColorStop(1, SCR[i][1]); g.fillStyle = q; g.fillRect(x, 0, 64, h); g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.arc(x + 46, 92, 34, 0, 7); g.fill(); text(g, '12:00', x + 32, 26, 54, 21, '#fff', 'center', 800); g.fillStyle = 'rgba(255,255,255,.92)'; for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) { rr(g, x + 9 + a * 17, 72 + b * 18, 12, 12, 3); g.fill(); } g.fillRect(x + 20, 116, 24, 3); } });
    K.label('phones_wall', 384, 128, (g, w, h) => {
      const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#0b3fb8'); q.addColorStop(0.55, '#1591e0'); q.addColorStop(1, '#4fe0ea'); g.fillStyle = q; g.fillRect(0, 0, w, h);
      g.lineWidth = 9; for (let i = 0; i < 4; i++) { g.strokeStyle = `rgba(255,255,255,${0.75 - i * 0.16})`; g.beginPath(); g.arc(58, 96, 16 + i * 21, -Math.PI * 0.42, -0.08); g.stroke(); } g.fillStyle = '#fff'; g.beginPath(); g.arc(58, 96, 8, 0, 7); g.fill();
      text(g, 'תמיד בקליטה', w - 22, 48, 230, 50, '#fff', 'right', 900); text(g, 'הדגמים החדשים כאן', w - 22, 92, 230, 26, '#e6fbff', 'right', 700);
    });
    const slice = (i) => { const u = labels.uv('phones_ui'), a = u[0] + (u[2] - u[0]) * (i % 4) / 4 + 0.001, b = u[0] + (u[2] - u[0]) * (i % 4 + 1) / 4 - 0.001; return [a, u[1], b, u[3]]; };
    // מכשיר תצוגה על השולחן: נוטה לאחור, מסך דולק
    const phone = (x, y, z, i, s = 1) => {
      const w = 0.105 * s, h = 0.36 * s, t = 0.17 * s, m = 0.016 * s, p = (dx, k, dz) => [x + dx, y + 0.03 + h * k, z + t * k + dz];
      Q(K, p(-w - m, -0.04, 0.006), p(w + m, -0.04, 0.006), p(w + m, 1.04, 0.006), p(-w - m, 1.04, 0.006), [0, 0.3, -1], '#0b0d11', S.gloss);
      Q(K, p(w + m, -0.04, 0.01), p(-w - m, -0.04, 0.01), p(-w - m, 1.04, 0.01), p(w + m, 1.04, 0.01), [0, 0, 1], '#39414d', S.metal);
      Q(K, p(w, 0, 0), p(-w, 0, 0), p(-w, 1, 0), p(w, 1, 0), [0, 0.3, -1], '#ffffff', S.sign, 1, { uv: slice(i), e: 210 });
      geo.box(x - 0.07 * s, y, z - 0.02, x + 0.07 * s, y + 0.025, z + 0.16 * s, '#aeb7c2', S.metal);
    };
    // ---- הקיר האחורי: מסך ענק ושם החנות מעליו ----
    const sw = Math.min(W - 2.6, 6.2), sh = sw / 3, sy = Math.min(1.28, H - sh - 0.95);
    K.back(0, () => {
      geo.box(-sw / 2 - 0.08, sy - 0.08, -0.1, sw / 2 + 0.08, sy + sh + 0.08, 0, '#05070c', S.gloss); K.sign('phones_wall', 0, sy, -0.11, sw, sh, 0.85);
      for (let i = 1; i < 4; i++) geo.box(-sw / 2 + sw * i / 4 - 0.012, sy, -0.118, -sw / 2 + sw * i / 4 + 0.012, sy + sh, -0.105, '#05070c');
      const lh = Math.min(0.62, H - sy - sh - 0.22); K.sign(o.logo, 0, sy + sh + 0.13, -0.05, lh * labels.ratio(o.logo), lh, 0.75);
      for (const s of [-1, 1]) for (const d of [0.28, 0.44]) geo.box(s * (sw / 2 + d) - 0.025, 0.1, -0.06, s * (sw / 2 + d) + 0.025, H - 0.1, -0.02, cy, S.glow, { e: 120 });
      wash(K, 0, -0.9, sw, 1.1, 0.5, [0.45, 0.8, 1]);
    });
    // ---- הדלפק: לבן, קו אור תכלת ----
    K.at(0, D - 2.15, 0, () => { K.counter(3.0, { c: white, k: S.gloss, top: '#ffffff', topK: S.gloss, led: cy, logo: o.logo }); phone(-1.1, 1.07, -0.15, 0, 0.9); phone(-0.75, 1.07, -0.15, 2, 0.9); K.row('@cable', -0.52, 0.0, 1.07, -0.12, { sc: 0.85 }); headphones(K, 0.24, 1.07, -0.08); headphones(K, 1.24, 1.07, -0.05, '#eef2f6', '#f0a63a'); /* מטען מהיר, אוזניות */ });
    for (const x of [-1.05, 0, 1.05]) K.pendant(x, D - 2.15, H - 1.05, { style: 'cone', color: '#f0a63a', r: 0.17, lr: 1.2, i: 0.75, c: [1, 0.76, 0.45] });
    // ---- שולחנות התצוגה (שני טורים, מעבר פנוי באמצע) ----
    const tw = Math.min(2.4, W / 2 - 2.35), tx = 1.05 + tw / 2; let n = 0;
    for (let z = 3.0; z < D - 3.4; z += 2.35) for (const s of [-1, 1]) K.at(s * tx, z, 0, () => {
      const d = 0.95, h = 0.86;
      geo.box(-tw / 2, h - 0.09, -d / 2, tw / 2, h, d / 2, white, S.gloss, { aoB: 0.85 }); for (const e of [-1, 1]) geo.box(e * tw / 2, 0, -d / 2 + 0.05, e * (tw / 2 - 0.08), h - 0.09, d / 2 - 0.05, white, S.gloss);
      geo.box(-tw / 2 + 0.1, 0.02, -0.03, tw / 2 - 0.1, h - 0.1, 0.03, '#22406f', S.gloss); K.led(-tw / 2 + 0.03, h - 0.125, -d / 2 + 0.03, tw / 2 - 0.03, cy, 0.9);
      const m = Math.round(tw / 0.42); for (let i = 0; i < m; i++) { const x = -tw / 2 + tw * (i + 0.5) / m; phone(x, h, -0.38, n + i, 1); K.at(0, 0, Math.PI, () => phone(x, h, -0.38, n + i + 1, 1)); }
      n++; K.solid(-tw / 2, -d / 2, tw / 2, d / 2, h); K.shadow(-tw / 2, -d / 2, tw / 2, d / 2, 0.3);
    });
    // ---- משושי האור בתקרה ----
    for (let z = 2.2, i = 0; z < D - 1.2; z += 1.62, i++) for (const x of i % 2 ? [-1.87, 0, 1.87] : [-0.94, 0.94]) {
      const r = 0.92, p = []; for (let a = 0; a <= 6; a++) p.push([x + Math.sin(a * Math.PI / 3) * r, H - 0.09, z + Math.cos(a * Math.PI / 3) * r]);
      tube(K, p, 0.035, '#dcefff', S.lamp, 4); K.light(x, z, 1.7, 0.62, cold, 1.1, 1.1);
    }
    // ---- קיר הכיסויים (‎+x — שמאל המסך) ----
    for (let z = 2.75; z < D - 2.2; z += 2.1) K.right(z, () => {
      const L = 1.9; geo.box(-L / 2, 0.32, -0.06, L / 2, 2.62, 0, '#dfe7ee', S.glow, { e: 0, skip: 'k' }); geo.box(-L / 2 - 0.04, 0.24, -0.1, L / 2 + 0.04, 0.32, 0, cy, S.glow, { e: 60 }); geo.box(-L / 2 - 0.04, 2.62, -0.34, L / 2 + 0.04, 2.7, 0, white, S.gloss);
      for (let i = 0; i < 5; i++) K.row('cases', -L / 2 + 0.05, L / 2 - 0.05, 0.4 + i * 0.44, -0.1, { sc: 1.08, deep: 0 });
      K.solid(-L / 2, -0.16, L / 2, 0.05, 2.6); wash(K, 0, -0.8, 1.4, 1.1, 0.7, [1, 0.9, 0.74]);
    });
    // ---- מכשירי ענק (‎-x — ימין המסך) ומדף אוזניות מתחת ----
    let k = 0; for (let z = 2.35; z < D - 2.6; z += 1.45) { const i = k++; K.left(z, () => {
      const w = 0.98, h = 1.9, y = 0.72; geo.box(-w / 2 - 0.06, y - 0.06, -0.16, w / 2 + 0.06, y + h + 0.06, 0, '#aeb9c6', S.metal, { skip: 'k' }); geo.box(-w / 2 - 0.02, y - 0.02, -0.175, w / 2 + 0.02, y + h + 0.02, -0.15, '#06080c', S.gloss, { skip: 'k' });
      K.panel(0, y + 0.04, -0.18, w - 0.05, h - 0.08, '#ffffff', S.sign, { uv: slice(i), e: 190 }); K.light(0, -0.7, 0.8, 0.45, i % 4 === 1 ? [1, 0.7, 0.4] : [0.5, 0.8, 1], 0.6, 0);
    }); }
    K.left((2.35 + D - 2.9) / 2, () => { const L = D - 3.6; geo.box(-L / 2, 0, -0.42, L / 2, 0.42, 0, white, S.gloss); K.led(-L / 2, 0.02, -0.43, L / 2, cy, 0.6); K.row('gadgets', -L / 2 + 0.1, L / 2 - 0.1, 0.42, -0.3, { sc: 0.72, deep: 0 }); K.solid(-L / 2, -0.44, L / 2, 0.05, 0.6); });
    // שבילי אור ברצפה אל הדלפק
    for (const s of [-1, 1]) geo.box(s * 0.92 - 0.02, 0, 1.6, s * 0.92 + 0.02, 0.012, D - 2.9, cy, S.glow, { e: 40 });
    K.person(tx - 0.2, 4.15, { yaw: Math.PI, act: 'browse' }); K.person(-W / 2 + 1.05, 4.6, { yaw: Math.PI / 2, act: 'browse' }); K.person(-tx, 5.35 + 0.95, { yaw: 0, act: 'browse' });
  },
};
