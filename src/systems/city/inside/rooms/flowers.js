// פרחי השדה: דליי פרחים מדורגים לפי צבעים, עגלת פרחים עם גגון פסים, מקרר פרחים מואר, קיר ירוק ושולחן עטיפה עם גלילי נייר.
import { row } from '../goods.js';
import { herb } from './shapes_stock.js';
const BL = 5; // 5 זרים בשורה: ורדים · חמניות · צבעונים · חרציות לבנות · לבנדר
row('blooms', (g, w, h, r) => {
  const cw = 102, P = [['#c81f36', '#f0566a', '#8a1022'], ['#f2b61e', '#ffe070', '#6a3a14'], ['#f07fae', '#ffc4dc', '#c84a80'], ['#ffffff', '#ffffff', '#f2c230'], ['#7a48b8', '#b48ae6', '#4e2a86']];
  for (let i = 0; i < BL; i++) {
    const x0 = i * cw, [c, l, d] = P[i], cx = x0 + 51; g.save(); g.beginPath(); g.rect(x0 + 1, 0, cw - 2, h); g.clip();
    for (let k = 0; k < 26; k++) { const a = -Math.PI * (0.1 + 0.8 * r()); g.strokeStyle = k % 2 ? '#2f6b32' : '#4b8a3c'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx + (r() - 0.5) * 22, h); g.lineTo(cx + Math.cos(a) * 44, h - 26 + Math.sin(a) * 30); g.stroke(); }
    const n = i === 1 ? 9 : i === 4 ? 26 : 17;
    for (let k = 0; k < n; k++) {
      const a = r() * Math.PI * 2, q = Math.sqrt(r()), x = cx + Math.cos(a) * q * 38, y = 34 + Math.sin(a) * q * 24;
      if (i === 1) { g.fillStyle = c; for (let p = 0; p < 9; p++) { g.beginPath(); g.ellipse(x + Math.cos(p * 0.7) * 9, y + Math.sin(p * 0.7) * 9, 7, 4, p * 0.7, 0, 7); g.fill(); } g.fillStyle = d; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } else if (i === 3) { g.fillStyle = '#d8dcd4'; g.beginPath(); g.arc(x + 1, y + 2, 10, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.fillStyle = d; g.beginPath(); g.arc(x, y, 3.4, 0, 7); g.fill(); } else if (i === 4) { g.fillStyle = k % 2 ? c : l; g.beginPath(); g.ellipse(x, y - 4, 4.5, 14, (x - cx) * 0.012, 0, 7); g.fill(); } else { g.fillStyle = d; g.beginPath(); g.arc(x + 1, y + 2, 10, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.fillStyle = l; g.beginPath(); g.arc(x - 2, y - 3, 4, 0, 7); g.fill(); }
    }
    g.restore();
  }
});

export default {
  id: 'flowers', W: 9, D: 9, H: 3.5,
  floor: ['#c06a40', 11, 40], wall: '#f3e9d2', back: '#8fb07c', ceil: '#f4ecd8', trim: '#6b4a2e', frame: '#2f5a34',
  build(K, o) {
    const { S, COL, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2, wood = '#b98350';
    const bloom = (i, x, y, z, bw = 0.5, bh = 0.5, both = false, tint) => { const u0 = i * 102 / 512 + 0.004, u1 = u0 + 0.19; for (const a of both ? [0.4, 1.97, 0.4 + Math.PI, 1.97 + Math.PI] : [-0.45, 0.5]) K.at(x, z, a, () => K.card('blooms', 0, y, 0, bw, bh, { u0, u1, tint, aoB: 0.6 })); };
    const bucket = (i, x, y, z, s = 1, c = '#aab4b8') => { geo.cyl(x, y, z, 0.12 * s, 0.3 * s, c, S.metal, { seg: 8, r2: 0.165 * s, caps: '' }); bloom(i, x, y + 0.2 * s, z, 0.56 * s, 0.52 * s); };
    // מדרגות עץ עם דליים — כל קבוצה בצבע אחד, כך שהצבע נקרא גם מרחוק
    const stand = (L, order) => {
      const n = Math.max(3, Math.min(14, Math.round(L / 0.43)));
      for (let t = 0; t < 3; t++) { const z = -1.14 + t * 0.38, y = 0.16 + t * 0.32; geo.box(-L / 2, 0, z, L / 2, y, t === 2 ? 0 : z + 0.4, wood, S.wood, { skip: 'kb', aoB: 0.6 }); for (let i = 0; i < n; i++) bucket(order[(Math.floor(i / 2) + t * 2) % order.length], -L / 2 + L * (i + 0.5) / n, y, z + 0.19, 1, t === 1 ? '#3f7a58' : '#b4bec2'); }
      K.solid(-L / 2, -1.14, L / 2, 0, 0.9); K.light(0, -0.8, 1.1, 0.6, [1, 0.9, 0.7], L * 0.7, 0);
    };
    const a = 1.8, b = D - 2.7;
    K.right((a + b) / 2, () => { stand(b - a, [0, 3, 1, 2, 4]); }); K.right((a + b) / 2, () => { K.sign(o.menu, 0, 1.75, -0.03, 1.35, 1.35 / K.labels.ratio(o.menu), 0.4); });
    // המקרר המואר — בקיר השמאלי, ואחריו מדרגות קצרות
    K.label('flowers_fresh', 384, 64, (g, lw, lh) => { g.fillStyle = '#1f5a34'; g.fillRect(0, 0, lw, lh); g.fillStyle = '#fff6d8'; g.font = '800 42px Rubik,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('פרחים טריים', lw / 2, lh / 2 + 2); });
    const fl = Math.min(4.6, (b - a) * 0.56);
    K.left(b - fl / 2 + 0.1, () => K.fridge(fl, ['flowers', 'blooms', 'flowers'], { h: 2.1, n: 3, d: 0.75, c: '#e4ebe6', head: '#1f5a34', sign: 'flowers_fresh' }));
    const sl = b - fl - a - 0.1; if (sl > 1) K.left(a + sl / 2, () => stand(sl, [2, 1, 0, 4, 3]));
    // קיר ירוק עם השלט
    const gw = Math.min(6, W - 3), nx = Math.round(gw / 1.25), gh = Math.min(H - 0.35, 3.3), cx0 = 0.2;
    K.back(cx0, () => {
      for (let i = 0; i < nx; i++) for (let j = 0; j < 2; j++) K.card('ivy', -gw / 2 + gw * (i + 0.5) / nx, 0.7 + j * (gh - 0.7) / 2, -0.03, gw / nx, (gh - 0.7) / 2, { tint: '#d8f0c8' });
      geo.box(-gw / 2 - 0.08, 0.6, -0.08, gw / 2 + 0.08, 0.72, 0, wood, S.wood); geo.box(-gw / 2 - 0.08, gh, -0.08, gw / 2 + 0.08, gh + 0.1, 0, wood, S.wood); for (const s of [-1, 1]) geo.box(s * gw / 2 - 0.08 * (s < 0), 0, -0.08, s * gw / 2 + 0.08 * (s > 0), gh, 0, wood, S.wood);
      const sw = Math.min(3.0, gw * 0.62), sh = sw / K.labels.ratio(o.logo); geo.box(-sw / 2 - 0.06, gh - sh - 0.3, -0.12, sw / 2 + 0.06, gh - 0.18, -0.02, wood, S.wood); K.sign(o.logo, 0, gh - sh - 0.24, -0.13, sw, sh, 0.85);
      // גלילי נייר עטיפה וסרטים על מוטות
      ['#e8b7c4', '#f2dca0', '#c89a64', '#8fc6a0', '#e2574c'].forEach((c, i) => { const y = 1.24 + i * 0.2, x = 1.55; geo.rod([x - 0.55, y, -0.18], [x + 0.55, y, -0.18], 0.085, c, S.plain, { seg: 8 }); });
      for (const x of [0.96, 2.14]) geo.box(x - 0.03, 1.05, -0.24, x + 0.03, 2.16, 0, COL.woodDark, S.wood);
      ['#d0304a', '#f2c230', '#2f80c8', '#ffffff', '#8e5bb5', '#ee7d2d', '#3a9a5a'].forEach((c, i) => { const x = -2.0 + i * 0.15; geo.rod([x, 1.72, -0.16], [x + 0.11, 1.72, -0.16], 0.12, c, S.gloss, { seg: 9 }); geo.box(x + 0.02, 1.25 - (i % 3) * 0.09, -0.285, x + 0.09, 1.72, -0.275, c, S.gloss); });
      geo.box(-2.1, 1.7, -0.18, -0.9, 1.74, -0.14, COL.woodDark, S.wood); K.light(0, -0.8, 1.6, 0.75, [1, 0.92, 0.72], gw * 0.6, 0);
    });
    // זר ירוק מטפס בראש הקירות
    for (const side of ['left', 'right']) { const m = Math.round((D - 1) / 1.6); for (let i = 0; i < m; i++) K[side](0.5 + (D - 1) * (i + 0.5) / m, () => K.card('ivy', 0, H - 0.42 - (i % 2) * 0.1, -0.03, (D - 1) / m, 0.36 + (i % 2) * 0.1, { tint: '#e0f4d0' })); }
    // שולחן העטיפה
    K.at(cx0, D - 2.2, 0, () => {
      K.counter(3.0, { c: '#8f5c33', top: '#d9ae78', topK: S.wood, logo: null, accent: '#3f7a45', till: 1.1, d: 0.85 });
      K.at(-0.55, -0.05, 0.25, () => { geo.box(-0.5, 1.07, -0.3, 0.5, 1.08, 0.3, '#f0c6d0', S.plain); geo.rod([-0.5, 1.13, 0.32], [0.5, 1.13, 0.32], 0.055, '#f0c6d0', S.plain, { seg: 7 }); });
      geo.cyl(-1.2, 1.07, 0, 0.09, 0.26, '#3f7ab0', S.gloss, { seg: 9, r2: 0.13 }); bloom(0, -1.2, 1.25, 0, 0.62, 0.58, true); bloom(2, -0.5, 1.09, -0.02, 0.42, 0.36);
      [['#8fd06a', '#c0683a'], ['#a8c8b0', '#e9e0cc'], ['#c8e87a', '#3f7ab0']].forEach((q, i) => herb(K, 0.12 + i * 0.21, 1.07, -0.16, q[0], q[1], 1.15)); // עציצי תבלינים
    });
    // עגלת הפרחים
    K.at(-Math.max(1.95, W * 0.2 + 0.15), D * 0.47, 0.18, () => {
      const cw = 1.7, d = 0.95; geo.box(-cw / 2, 0.52, -d / 2, cw / 2, 0.8, d / 2, '#3f7a58', S.wood, { top: '#3a2a1c' }); geo.box(-cw / 2 - 0.03, 0.8, -d / 2 - 0.03, cw / 2 + 0.03, 0.85, -d / 2 + 0.03, '#f0e2c0', S.wood); geo.box(-cw / 2 - 0.03, 0.8, d / 2 - 0.03, cw / 2 + 0.03, 0.85, d / 2 + 0.03, '#f0e2c0', S.wood);
      for (const z of [-d / 2 - 0.06, d / 2 + 0.06]) { const r = 0.4, x = 0.36; let p = null; for (let i = 0; i <= 12; i++) { const t = i / 12 * Math.PI * 2, q = [x + Math.cos(t) * r, 0.42 + Math.sin(t) * r, z]; if (p) geo.rod(p, q, 0.032, '#c8862e', S.wood, { seg: 4 }); p = q; } for (let i = 0; i < 3; i++) { const t = i * Math.PI / 3; geo.rod([x - Math.cos(t) * r, 0.42 - Math.sin(t) * r, z], [x + Math.cos(t) * r, 0.42 + Math.sin(t) * r, z], 0.018, '#c8862e', S.wood, { seg: 4 }); } }
      for (const z of [-1, 1]) geo.box(-cw / 2 + 0.05, 0, z * d * 0.4 - 0.03, -cw / 2 + 0.11, 0.52, z * d * 0.4 + 0.03, '#c8862e', S.wood);
      for (const x of [-1, 1]) for (const z of [-1, 1]) geo.box(x * (cw / 2 - 0.04) - 0.025, 0.8, z * (d / 2 - 0.04) - 0.025, x * (cw / 2 - 0.04) + 0.025, 2.05, z * (d / 2 - 0.04) + 0.025, '#f0e2c0', S.wood);
      const N = 8, X = (i) => -cw / 2 - 0.12 + (cw + 0.24) * i / N, zf = d / 2 + 0.2;
      for (let i = 0; i < N; i++) { const c = i % 2 ? '#fbf6ea' : '#2f8a50'; for (const r of [0, Math.PI]) K.at(0, 0, r, () => { geo.quad([X(i + 1), 2.02, -zf], [X(i), 2.02, -zf], [X(i), 2.42, 0], [X(i + 1), 2.42, 0], [0, 0.86, -0.5], c, S.fabric, [0.85, 0.85, 1, 1]); K.panel((X(i) + X(i + 1)) / 2, 1.88, -zf, X(1) - X(0), 0.14, c, S.fabric); }); }
      for (let i = 0; i < 4; i++) { bloom([0, 1, 2, 4][i], -cw / 2 + 0.24 + i * 0.41, 0.74, -0.24, 0.62, 0.56, true); bloom([3, 0, 1, 2][i], -cw / 2 + 0.24 + i * 0.41, 0.86, 0.2, 0.62, 0.6, true); }
      K.solid(-cw / 2 - 0.05, -d / 2 - 0.1, cw / 2 + 0.05, d / 2 + 0.1, 1.2); K.light(0, -0.8, 1.6, 0.6);
    });
    if (D > 11) for (const s of [-1, 1]) K.at(s * W * 0.2, D * (s < 0 ? 0.68 : 0.5), 0, () => K.table(1.9, 1.15, ['flowers', 'flowers', 'flowers'], { c: wood, sc: 1, h: 0.6 }));
    // צמחים תלויים מהתקרה
    for (const [x, z, s] of [[w - 1.0, D * 0.68, 0.8], [-w + 1.15, D * 0.3, 0.75], [W * 0.27, D - 0.9, 0.95], [-W * 0.3, D - 0.9, 0.95]]) { const y = H - 0.8; geo.rod([x, y, z], [x, H, z], 0.012, COL.woodDark, S.plain, { seg: 3 }); geo.cyl(x, y - 0.16, z, 0.1 * s, 0.18, '#d9a066', S.fabric, { seg: 8, r2: 0.19 * s }); geo.ball(x, y + 0.08, z, 0.25 * s, '#4f8f3a', S.leaf, { seg: 8, rings: 4, sy: 0.75 }); for (const q of [0.3, 1.87]) K.leafCard('leaf', x, y - 0.42, z, 0.85 * s, 0.8, q); }
    for (const s of [-1, 1]) K.light(s * (w - 0.9), D - 0.8, 1.4, 0.7, [1, 0.9, 0.7]);
    K.light(0, D / 2, W * 0.62, 0.28, [1, 0.92, 0.76], 0, D); // אור מילוי אחיד לכל החדר (בלי תפרים בין כתמי האור)
    // עציצים גדולים ואדנית במרכז־ימין
    K.at(W * 0.22, D - 1.0, 0, () => { if (W > 9.5) K.plant({ kind: 'tree', s: 1.1, pot: '#d8cbb0' }); });
    K.at(-w + 0.75, D - 0.85, 0, () => K.plant({ kind: 'palm', s: 1.35, pot: '#b5502f' }));
    if (o.city) K.at(w - 0.7, 0.85, 0, () => K.plant({ kind: 'bush', s: 1.2, pot: '#d8cbb0' }));
    for (const [x, z] of [[-W * 0.22, D * 0.42], [W * 0.18, D * 0.48], [cx0 - 1.75, D - 2.5], [cx0 + 1.75, D - 2.5], [0, D * 0.2]]) K.pendant(x, z, H - 0.62, { style: 'dome', color: '#2f5a34', r: 0.27, lr: 2.1, i: 0.95 });
    K.person(cx0 + 0.6, D - 3.35, { kind: 'queue', act: 'wait', yaw: Math.PI }); K.person(w - 1.75, D * 0.42, { yaw: Math.PI / 2, act: 'browse' }); K.person(-W * 0.2 + 1.15, D * 0.5, { yaw: -Math.PI / 2, act: 'browse', kind: 'kid', role: 'kid' });
  },
};
