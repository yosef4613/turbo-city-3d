// בית מרקחת הגפן: לבן וירוק, ומאחור — ארון רוקחים ישן מעץ (מגירות וצלוחיות). מכתש ענק, משקל עמוד, ובקבוקי ראווה צבעוניים מוארים.
import { row, along, faced, vol, rr, bottle } from '../goods.js';
import { travelKit, salts } from './shapes_stock.js';
row('apoth', (g, w, h, r) => { // צלוחיות רוקחים: חרסינה לבנה, זכוכית חומה, כחולה וירוקה
  along(w, r, 38, 46, 7, (x, ww, i) => {
    const t = i % 4;
    if (t === 0 || t === 2) { const bh = h * 0.66, y = h - bh; g.fillStyle = '#f6f4ea'; rr(g, x, y, ww, bh, 7); g.fill(); g.fillStyle = t ? '#2f6fa8' : '#2c8a58'; g.fillRect(x, y + bh * 0.28, ww, bh * 0.4); g.fillStyle = '#f7e7b0'; g.fillRect(x + 6, y + bh * 0.36, ww - 12, bh * 0.24); vol(g, x, y, ww, bh, 1.1); g.fillStyle = '#e9e4d2'; rr(g, x + 3, y - 9, ww - 6, 10, 4); g.fill(); g.beginPath(); g.arc(x + ww / 2, y - 13, 6, 0, 7); g.fill(); } else bottle(g, x + 3, h, ww - 6, h * 0.9, t === 1 ? '#8a4a1c' : '#1f4fa0', '#f3ead0', t === 1 ? '#5a2f12' : '#cfe0f4', { glass: 1, neck: 0.42 });
  });
});
row('meds', (g, w, h, r) => { // קופסאות תרופות: לבן עם פס צבע
  const f = faced(r, [['#2c9a5f', '#2c9a5f'], ['#2f7fc8', '#9fd0ee'], ['#e8862a', '#f2c230'], ['#2c9a5f', '#8fd0a8'], ['#c8392b', '#f0a8a0'], ['#1f8a9a', '#9fdce0']], 2, 4);
  along(w, r, 34, 54, 3, (x, ww) => { const [a, b] = f(), n = r() < 0.45 ? 2 : 1, bh = h * (0.5 + r() * 0.36) / n; for (let k = 0; k < n; k++) { const y = h - bh * (k + 1); g.fillStyle = '#f8f9f5'; g.fillRect(x, y, ww, bh - 1); g.fillStyle = a; g.fillRect(x, y + bh * 0.52, ww, bh * 0.34); g.fillStyle = b; g.beginPath(); g.arc(x + ww * 0.8, y + bh * 0.28, Math.min(8, bh * 0.2), 0, 7); g.fill(); g.fillStyle = 'rgba(30,50,60,.6)'; g.fillRect(x + 5, y + bh * 0.2, ww * 0.5, Math.max(3, bh * 0.1)); vol(g, x, y, ww, bh - 1, 0.55); } });
});

export default {
  id: 'pharmacy', W: 9, D: 9, H: 3.5,
  floor: ['#e4ece2', 11, 60], wall: '#fbfdf8', back: '#4aa074', wains: { h: 1.0, c: '#2f8059', k: 11 }, ceil: '#f6f7f2', trim: '#174a34', frame: '#174a34',
  build(K, o) {
    const { S, COL, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2, old = '#7a4a28', brass = '#c08a34', brassL = '#dba94e';
    // פס ירוק ברצפה — מוביל אל הדלפק
    for (const x of [-1.02, 0.9]) K.floor(x, 1.5, x + 0.12, D - 3.2, '#2f8059', S.tile, 60, H, 0.008);
    // ארון הרוקחים: מגירות עץ, מעליהן צלוחיות, ובקצות הגג בקבוקי ראווה מוארים
    const L = Math.min(7.2, W - 3.4), cd = 0.5, top = 2.62;
    K.back(0, () => {
      geo.box(-L / 2, 0, -cd, L / 2, 1.86, 0, old, S.wood); geo.box(-L / 2 - 0.05, 1.86, -cd - 0.05, L / 2 + 0.05, 1.93, 0, '#9a6538', S.wood);
      const n = Math.round(L / 0.42), cw = (L - 0.12) / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const x = -L / 2 + 0.06 + cw * (i + 0.5), y = 0.98 + j * 0.215; K.panel(x, y, -cd - 0.012, cw - 0.05, 0.175, (i + j) % 2 ? '#a8713f' : '#95602f', S.wood, { aoB: 0.75 }); K.panel(x, y + 0.095, -cd - 0.02, cw * 0.42, 0.055, '#f3e6c4', S.plain); K.panel(x, y + 0.03, -cd - 0.03, 0.055, 0.045, brass, S.gloss); }
      geo.box(-L / 2, 1.93, -0.04, L / 2, top, 0, '#4a2c18', S.wood);
      const m = Math.max(2, Math.round(L / 1.5)); for (let i = 0; i <= m; i++) { const x = -L / 2 + 0.03 + (L - 0.06) * i / m; geo.box(x - 0.03, 1.93, -0.36, x + 0.03, top, 0, old, S.wood); }
      geo.box(-L / 2, 2.26, -0.34, L / 2, 2.29, 0, old, S.wood);
      for (const y of [1.93, 2.29]) K.row('apoth', -L / 2 + 0.08, L / 2 - 0.08, y, -0.26, { sc: 0.82 });
      K.led(-L / 2 + 0.06, 2.235, -0.33, L / 2 - 0.06, '#ffe0a8', 0.9); K.led(-L / 2 + 0.06, top - 0.04, -0.33, L / 2 - 0.06, '#ffe0a8', 0.9);
      geo.box(-L / 2 - 0.08, top, -0.44, L / 2 + 0.08, top + 0.1, 0, '#9a6538', S.wood);
      ['#d8342c', '#2a7fe0', '#22a85a', '#e8a020'].forEach((c, i) => { const x = (i < 2 ? -1 : 1) * (L / 2 - 0.22 - (i % 2) * 0.48), y = top + 0.1; geo.cyl(x, y, -0.22, 0.08, 0.06, brass, S.gloss, { seg: 8 }); geo.ball(x, y + 0.24, -0.22, 0.19, c, S.glow, { e: 60, seg: 9, rings: 6 }); geo.cyl(x, y + 0.41, -0.22, 0.045, 0.13, '#dfeef0', S.gloss, { seg: 7 }); });
      const sh = Math.min(0.62, H - top - 0.3), sw = Math.min(L - 2.1, sh * K.labels.ratio(o.logo)); K.sign(o.logo, 0, top + 0.17, -0.2, sw, sw / K.labels.ratio(o.logo), 0.85);
      K.solid(-L / 2, -cd, L / 2, 0, top); K.light(0, -0.9, 1.2, 0.7, [1, 0.8, 0.52], L * 0.8, 0);
    });
    // הדלפק: לבן־ירוק, מאזני פליז וצלוחיות
    const cw = Math.min(4.4, W * 0.42);
    K.at(0, D - 2.35, 0, () => {
      K.counter(cw, { c: '#f4f6f0', k: S.gloss, accent: '#2f8059', top: '#2a6e4d', topK: S.marble, till: -cw * 0.3, logo: o.logo, wx: -0.35 });
      K.at(cw * 0.28, 0, 0, () => {
        geo.cyl(0, 1.07, 0, 0.15, 0.05, brass, S.gloss, { seg: 10 }); geo.cyl(0, 1.1, 0, 0.025, 0.56, brass, S.gloss, { seg: 6 }); geo.ball(0, 1.69, 0, 0.045, brass, S.gloss, { seg: 6, rings: 4 }); geo.rod([-0.36, 1.6, 0], [0.36, 1.6, 0], 0.018, brass, S.gloss);
        for (const s of [-1, 1]) { for (const q of [-0.11, 0.11]) geo.rod([s * 0.35, 1.6, 0], [s * 0.35 + q, 1.3, 0], 0.007, brass, S.gloss, { seg: 3 }); geo.cyl(s * 0.35, 1.26, 0, 0.09, 0.05, brass, S.gloss, { seg: 10, r2: 0.15 }); }
      });
    });
    K.at(0, D - 2.35, 0, () => { travelKit(K, -0.62, 1.07, -0.12); ['#f08a1d', '#2f9a55', '#e0567a', '#f08a1d'].forEach((c, i) => salts(K, 0.1 + i * 0.085, 1.07, -0.18 + (i % 2) * 0.07, c)); }); // ערכת נסיעות ומלחי שתייה
    // מדפים לבנים מוארים לאורך הקירות, עם כותרת ירוקה
    if (D > 11) for (const s of [-1, 1]) K.at(s * W * 0.22, D * 0.67, 0, () => K.gondola(1.5, ['meds', 'cleaning', 'meds'], ['apoth', 'meds', 'meds'], { h: 1.4, n: 3, d: 0.34, c: '#fbfcf8', k: S.gloss, backC: '#2f8059', topC: '#2f8059', price: '#2f8059', ends: 0 }));
    const z0 = 1.75, z1 = D - 2.5, bay = (side, a, b, goods) => K[side]((a + b) / 2, () => { K.shelf(b - a - 0.05, goods, { h: 2.25, n: 5, d: 0.4, c: '#fbfcf8', k: S.gloss, backC: '#cfe6d6', led: '#f4fff0', price: '#2f8059' }); geo.box(-(b - a) / 2 + 0.02, 2.28, -0.4, (b - a) / 2 - 0.02, 2.52, 0, '#2f8059', S.gloss); });
    const mid = (z0 + z1) / 2;
    bay('left', z0, mid, ['cleaning', 'meds', 'meds', 'apoth', 'meds']); bay('left', mid, z1, ['meds', 'meds', 'cleaning', 'meds', 'apoth']); bay('right', mid - 0.3, z1, ['cleaning', 'meds', 'apoth', 'meds', 'meds']);
    // פינת ההמתנה והמשקל הישן
    K.right((z0 + mid - 0.3) / 2, () => { K.picture('pic0', 1.75, 1.1, 0.78); for (const x of [-0.42, 0.42]) K.at(x, -0.36, 0, () => K.chair({ c: '#2f8059', k: S.gloss, frame: COL.chrome, sit: x < 0 ? 1 : 0, act: 'wait' })); });
    K.at(-w + 0.95, D - 1.75, -0.35, () => {
      geo.box(-0.27, 0, -0.34, 0.27, 0.12, 0.26, '#1f6b48', S.gloss); geo.box(-0.2, 0.12, -0.28, 0.2, 0.135, 0.08, '#2a2e33', S.metal); geo.box(-0.09, 0.12, 0.08, 0.09, 1.42, 0.22, '#1f6b48', S.gloss); geo.box(-0.31, 1.36, 0.02, 0.31, 1.98, 0.26, '#1f6b48', S.gloss); geo.box(-0.33, 1.98, 0, 0.33, 2.04, 0.28, brass, S.gloss); K.card('clock', 0, 1.4, 0.005, 0.54, 0.54); K.solid(-0.3, -0.34, 0.3, 0.28, 1.9);
    });
    // המכתש הענק על כן
    K.at(W * 0.25, D * 0.46, 0, () => {
      geo.cyl(0, 0, 0, 0.56, 0.5, '#f4f6f0', S.gloss, { seg: 14 }); geo.cyl(0, 0.38, 0, 0.575, 0.08, '#2f8059', S.gloss, { seg: 14, caps: '' });
      geo.cyl(0, 0.5, 0, 0.3, 0.1, brass, S.gloss, { seg: 12, r2: 0.2 }); geo.cyl(0, 0.6, 0, 0.24, 0.6, brass, S.gloss, { seg: 14, r2: 0.44, top: '#6a4a1c' }); geo.torus(0, 1.2, 0, 0.43, 0.045, brassL, S.gloss, { seg: 14 });
      geo.rod([-0.02, 1.0, 0], [0.42, 1.88, 0.1], 0.06, brassL, S.gloss, { seg: 7 }); geo.ball(0.44, 1.92, 0.1, 0.11, brassL, S.gloss, { seg: 8, rings: 5 }); K.solid(-0.5, -0.5, 0.5, 0.5, 1.2); K.light(0, -0.4, 1.3, 0.5);
    });
    K.at(-W * 0.25, D * 0.46, 0, () => K.table(1.5, 1.05, ['@disinfect|bandage', 'meds', '@bandage|disinfect'], { c: '#f7f8f3', k: S.gloss, sc: 0.8 }));
    K.at(-W * 0.25, D * 0.46, 0, () => { geo.box(-0.7, 0.3, -0.478, 0.7, 0.42, 0.478, '#2f8059', S.gloss, { skip: 'tb' }); geo.box(-0.756, 0.715, -0.53, 0.756, 0.765, 0.53, '#2f8059', S.gloss, { skip: 'tb' }); });
    K.light(0, D / 2, W * 0.62, 0.3, [1, 0.97, 0.9], 0, D); // אור מילוי אחיד לכל החדר (בלי תפרים בין כתמי האור)
    if (o.city) K.at(w - 0.6, 0.85, 0, () => K.plant({ kind: 'bush', s: 1.1, pot: '#f4f6f0' }));
    for (const x of [-W * 0.25, W * 0.25]) for (const z of [D * 0.27, D * 0.56]) K.pendant(x, z, H - 0.75, { style: 'globe', r: 0.27, lr: 2.3, i: 0.85, c: [1, 0.92, 0.76] });
    K.lampPanel(0, D * 0.42, 0.5, D * 0.5, { r: 2.2, i: 0.55, c: [1, 0.95, 0.84] }); for (const s of [-1, 1]) { K.lampPanel(s * (w - 1.1), mid, 0.22, z1 - z0, { r: 1.5, i: 0.55, c: [1, 0.96, 0.88] }); K.light(s * (w - 0.9), D - 0.7, 1.3, 0.75, [1, 0.94, 0.8]); }
    for (const s of [-1, 1]) K.light(s * (w - 0.8), mid, 1.2, 0.5, [0.95, 1, 0.9], 0, z1 - z0);
    K.person(1.35, D - 1.12, { kind: 'worker', act: 'stock', yaw: Math.PI }); K.person(0.95, D - 3.45, { kind: 'queue', act: 'wait', yaw: Math.PI }); K.person(-w + 1.25, mid - 0.9, { yaw: -Math.PI / 2, act: 'browse' });
  },
};
