// "משקפי המגדלים": חנות בהירה — קירות מסגרות מוארים מאחור, מראות גבוהות, משקפי ענק על הקיר, עמדת בדיקת ראייה עם לוח אותיות, וכורסה חרדלית.
import { row } from '../goods.js';
import { text } from '../labels.js';
import { ring, disc, mirror, drum, wash } from './shapes_r1.js';
import { specCase } from './shapes_stock.js';

// שורה: 8×2 משקפיים על רשת קבועה (כל תא 64 פיקסל) — אפשר לחתוך לפי עמודות בלי משקף חצוי
row('frames', (g, w, h, r) => {
  const C = [['#16181c', '#cfe3ec'], ['#7a4a24', '#e4d6b8'], ['#c22f2a', '#dcebf0'], ['#1f4fa8', '#cfe3ec'], ['#16181c', '#2b3038'], ['#c99a2e', '#5a3a1c'], ['#1f7a5c', '#d8ece2'], ['#8a939b', '#33506b']];
  for (let l = 0; l < 2; l++) for (let i = 0; i < 8; i++) {
    const [c, lens] = C[(i * 3 + l * 5 + (r() < 0.3 ? 1 : 0)) % 8], x = i * 64 + 32, y = h - 21 - l * 46, sq = (i + l) % 3 === 0;
    g.lineWidth = 5; g.strokeStyle = c; for (const s of [-1, 1]) { g.beginPath(); if (sq) g.rect(x + s * 14.5 - 11, y - 10, 22, 19); else g.ellipse(x + s * 14.5, y, 11.5, 11.5, 0, 0, 7); g.fillStyle = lens; g.fill(); g.stroke(); g.beginPath(); g.moveTo(x + s * 26, y - 5); g.lineTo(x + s * 30, y - 9); g.stroke(); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x + s * 14.5 - 7, y - 6, 5, 4); }
    g.beginPath(); g.moveTo(x - 4, y - 3); g.lineTo(x + 4, y - 3); g.stroke();
  }
});
/** משקפיים על מדף: עמודות שלמות בלבד. sc=1 → עמודה 0.25 מ' */
function specs(K, x0, x1, y, z, sc = 1) { const cw = 0.25 * sc, n = Math.floor((x1 - x0 + 0.02) / cw), p = (x0 + x1) / 2 - n * cw / 2; for (let i = 0; i < n;) { const u = Math.floor(K.rnd() * 7), m = Math.min(n - i, 8 - u, 4); K.card('frames', p + (i + m / 2) * cw, y, z, m * cw, 0.375 * sc, { u0: u / 8, u1: (u + m) / 8, aoB: 0.9 }); i += m; } }
export default {
  id: 'optics', W: 9, D: 9, H: 3.4,
  floor: ['#d3b88f', 10], wall: '#fdfcf7', back: '#bfe3d6', ceil: '#ffffff', trim: '#c9b48e', frame: '#0c2a55',
  views: [{ name: '', x: 0, z: 2.5, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: 0.2, z: 5.0, yaw: Math.PI * 1.22, pitch: 0 }, { name: 'c', x: 0.4, z: 5.4, yaw: Math.PI * 0.62, pitch: -0.02 }],
  build(K, o) {
    const { S, geo, labels } = K, W = K.W, D = K.D, H = K.H, navy = '#0f2f63', gold = '#f2b632', wood = '#c99f68';
    K.label('optics_chart', 168, 244, (g, w, h) => {
      g.fillStyle = '#fbfaf4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#23262b'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
      [['ש', 92, 54], ['ב ר', 58, 116], ['ל מ ח', 42, 160], ['ק ד ט נ', 30, 196], ['א צ ג פ ת', 21, 226]].forEach(([t, s, y]) => text(g, t, w / 2, y, w - 20, s, '#14161a', 'center', 900));
    });
    // ---- קירות המסגרות: לוחות מוארים מאחור, וביניהם מראות גבוהות ----
    const bay = 1.7, gap = 0.72;
    const wall = (put, z0, z1) => { let z = z0; while (z + bay <= z1 + 0.01) { const c = z + bay / 2; put(c, () => {
      geo.box(-bay / 2, 0.62, -0.05, bay / 2, 2.66, 0, '#b9ad92', S.glow, { e: 0, skip: 'k' }); geo.box(-bay / 2 - 0.05, 2.66, -0.28, bay / 2 + 0.05, 2.78, 0, wood, S.wood); for (const s of [-1, 1]) geo.box(s * bay / 2 - 0.05, 0, -0.28, s * bay / 2 + 0.05, 2.66, 0, wood, S.wood);
      geo.box(-bay / 2, 0, -0.34, bay / 2, 0.6, 0, wood, S.wood); geo.box(-0.012, 0.06, -0.352, 0.012, 0.56, -0.34, '#6e5230');
      for (let i = 0; i < 4; i++) { const y = 0.74 + i * 0.47; geo.box(-bay / 2 + 0.05, y - 0.03, -0.16, bay / 2 - 0.05, y, -0.05, '#f7f3e6', S.gloss); specs(K, -bay / 2 + 0.06, bay / 2 - 0.06, y, -0.12, 1.12); }
      K.led(-bay / 2 + 0.05, 2.62, -0.24, bay / 2 - 0.05, '#fff2d2', 1); K.solid(-bay / 2 - 0.05, -0.34, bay / 2 + 0.05, 0.05, 2.7); wash(K, 0, -0.9, 1.2, 1.0, 0.75, [1, 0.9, 0.72]);
    });
    if (z + bay + gap <= z1 + 0.1) put(z + bay + gap / 2, () => mirror(K, 0, 0.35, gap - 0.24, 2.05, navy));
    z += bay + gap; } };
    wall(K.left, 1.9, D - 1.2); wall(K.right, 1.9, D - 2.8);
    for (const p of [K.left, K.right]) p(D * 0.55, () => wash(K, 0, -1.0, D - 2, 1.6, 0.4, [1, 0.94, 0.82])); wash(K, 0, D - 0.9, W - 2, 1.5, 0.45, [1, 0.94, 0.82]);
    // ---- הקיר האחורי: משקפי ענק, שם החנות ----
    const cx = -W * 0.14, gy = Math.min(H - 0.52, 3.2), R = 0.4;
    K.back(cx, () => {
      geo.box(-1.9, 0, -0.05, 1.9, H, 0, navy, S.gloss, { skip: 'kt' }); geo.box(-1.96, 0, -0.07, -1.9, H, 0, gold, S.metal); geo.box(1.9, 0, -0.07, 1.96, H, 0, gold, S.metal);
      for (const s of [-1, 1]) { disc(K, s * 0.52, gy, -0.1, R, '#9fd4ea', S.glow, { seg: 16, sx: 1.08 }); ring(K, s * 0.52, gy, -0.15, R, 0.055, gold, S.gloss, { seg: 16, sx: 1.08, tube: 5 }); geo.rod([s * 0.95, gy + 0.12, -0.15], [s * 1.5, gy + 0.2, -0.05], 0.05, gold, S.gloss); }
      geo.rod([-0.12, gy + 0.08, -0.16], [0.12, gy + 0.08, -0.16], 0.05, gold, S.gloss);
      const lw = 2.7, lh = lw / labels.ratio(o.logo); K.sign(o.logo, 0, gy - R - 0.14 - lh, -0.07, lw, lh, 0.7); wash(K, 0, -0.8, 2.4, 1.1, 0.6, [1, 0.88, 0.66]);
    });
    K.at(cx, D - 1.95, 0, () => K.counter(2.7, { c: '#f3efe4', k: S.gloss, top: wood, topK: S.wood, accent: gold, logo: o.logo, led: '#ffe9bd' }));
    K.at(cx, D - 1.95, 0, () => { specCase(K, -1.12, 1.07, -0.1, '#7c1f2b'); specCase(K, -0.88, 1.07, -0.1, '#1f3a6b', true); specCase(K, -0.64, 1.07, -0.1, '#5b3a22'); for (const x of [-0.36, -0.16]) { geo.box(x - 0.07, 1.07, -0.14, x + 0.07, 1.09, 0.02, x < -0.2 ? gold : '#8fd0e8', S.fabric, { skip: 'b' }); geo.cyl(x, 1.09, -0.06, 0.03, 0.11, '#bfe6f2', S.gloss, { seg: 7, caps: '' }); geo.cyl(x, 1.12, -0.06, 0.031, 0.05, navy, S.gloss, { seg: 7, caps: '' }); geo.cyl(x, 1.2, -0.06, 0.02, 0.05, '#ffffff', S.gloss, { seg: 5 }); } }); // נרתיקים קשיחים וערכות ניקוי עדשות
    // ---- עמדת בדיקת הראייה: לוח מואר, כיסא בדיקה, זרוע עם מכשיר העדשות ----
    const ex = W / 2 - 1.45;
    K.back(ex, () => { geo.box(-0.62, 1.12, -0.12, 0.62, 2.86, 0, '#23262b', S.gloss, { skip: 'k' }); K.sign('optics_chart', 0, 1.18, -0.13, 1.12, 1.62, 0.85); wash(K, 0, -0.7, 0.8, 0.9, 0.7, [1, 0.96, 0.85]); });
    K.rug(ex - 0.85, D - 3.05, ex + 0.85, D - 0.5, '#7fa79b', '#8fb8ab');
    K.at(ex + 0.05, D - 2.35, Math.PI, () => {
      geo.cyl(0, 0, 0, 0.36, 0.06, '#c9ced3', S.chrome, { seg: 12 }); geo.cyl(0, 0.05, 0, 0.09, 0.32, '#c9ced3', S.chrome, { seg: 8, caps: '' });
      geo.box(-0.32, 0.36, -0.34, 0.32, 0.5, 0.3, navy, S.gloss); geo.box(-0.3, 0.5, 0.2, 0.3, 1.18, 0.36, navy, S.gloss); geo.box(-0.17, 1.22, 0.22, 0.17, 1.46, 0.34, navy, S.gloss);
      for (const s of [-1, 1]) geo.box(s * 0.36 - 0.05, 0.64, -0.24, s * 0.36 + 0.05, 0.7, 0.26, '#23262b', S.gloss);
      geo.cyl(-0.72, 0, 0.1, 0.16, 0.05, '#23262b', S.metal, { seg: 10 }); geo.cyl(-0.72, 0.05, 0.1, 0.045, 1.6, '#dfe3e6', S.metal, { seg: 6 }); geo.rod([-0.72, 1.62, 0.1], [-0.1, 1.62, -0.42], 0.032, '#dfe3e6', S.metal);
      K.at(0, -0.42, Math.PI, () => { for (const s of [-1, 1]) drum(K, s * 0.17, 1.42, 0.04, 0.17, 0.1, '#23262b', S.gloss, { seg: 12 }); });
      K.at(0, -0.5, 0, () => { for (const s of [-1, 1]) { drum(K, s * 0.17, 1.42, 0.04, 0.17, 0.08, '#23262b', S.gloss, { seg: 12 }); disc(K, s * 0.17, 1.42, -0.045, 0.06, '#9fd4ea', S.glow, { seg: 8 }); } });
      K.solid(-0.4, -0.35, 0.4, 0.38, 1.0); K.person(0, 0, { kind: 'sit', act: 'wait' });
    });
    // ---- שולחנות מדידה: שולחן בהיר, מראה עגולה, מסגרות ----
    const tx = Math.min(2.35, W / 2 - 2.1);
    for (let z = 3.35, i = 0; z < D - 3.6 + (i ? 0 : 1); z += 2.5, i++) for (const s of [-1, 1]) {
      if (s > 0 && z > D - 4.4) continue;
      if (s > 0 && i === 0) { // פינת ישיבה
        K.at(tx + 0.1, z + 0.1, 0.55, () => K.sofa(0.9, '#e0a52c', { k: S.fabric, sit: 0 })); K.at(tx - 0.95, z - 0.45, 0, () => { geo.cyl(0, 0.46, 0, 0.26, 0.04, '#ffffff', S.gloss, { seg: 12 }); geo.cyl(0, 0, 0, 0.03, 0.46, navy, S.metal, { seg: 6, caps: '' }); geo.cyl(0, 0, 0, 0.16, 0.025, navy, S.metal, { seg: 10 }); K.solid(-0.2, -0.2, 0.2, 0.2, 0.4); }); continue;
      }
      K.at(s * tx, z, 0, () => {
        geo.box(-0.8, 0.74, -0.42, 0.8, 0.8, 0.42, wood, S.wood); geo.box(-0.72, 0, -0.34, 0.72, 0.74, 0.34, '#f5f2ea', S.gloss); K.led(-0.7, 0.7, -0.38, 0.7, '#ffe9bd', 0.7);
        specs(K, -0.76, 0.28, 0.8, -0.24); K.at(0, 0, Math.PI, () => specs(K, -0.28, 0.76, 0.8, -0.24));
        geo.cyl(0.54, 0.8, 0, 0.12, 0.03, gold, S.metal, { seg: 10 }); geo.cyl(0.54, 0.83, 0, 0.022, 0.16, gold, S.metal, { seg: 5, caps: '' }); disc(K, 0.54, 1.2, -0.02, 0.21, '#cfe2ea', S.gloss, { seg: 14 }); ring(K, 0.54, 1.2, -0.01, 0.22, 0.026, gold, S.metal, { seg: 14, tube: 4 }); K.at(0.54, 0.0, Math.PI, () => disc(K, 0, 1.2, -0.02, 0.21, '#8a6a34', S.metal, { seg: 14 }));
        K.solid(-0.8, -0.42, 0.8, 0.42, 0.9); K.person(-0.2, 0.85, { act: 'browse' });
      });
    }
    // תאורה: כדורים חמים מעל השולחנות, פנלים במעבר
    for (const x of [-tx, tx]) for (let z = 3.35; z < D - 2.4; z += 2.5) K.pendant(x, z, H - 0.95, { style: 'globe', r: 0.27, lr: 1.9, i: 0.85, color: gold });
    for (let z = 2.4; z < D - 1; z += 2.4) K.lampPanel(0, z, 0.24, 1.5, { r: 1.8, i: 0.6 });
    if (o.city) for (const s of [-1, 1]) K.at(s * (W / 2 - 0.6), 0.85, 0, () => K.plant({ kind: 'bush', s: 0.95, pot: '#ffffff' }));
    K.person(-W / 2 + 1.15, 2.9, { yaw: Math.PI / 2, act: 'browse' }); K.person(cx + 0.5, D - 3.3, { yaw: Math.PI, act: 'wait' });
  },
};
