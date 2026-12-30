// יודאיקה טורבו: אבן ירושלמית ועץ אגוז, גומחות וויטרינות כסף מוארות, ספרי קודש, טליתות מקופלות וחנוכיית פליז גדולה. בלי כיתוב של פסוקים ובלי שמות קודש.
import { row, along, vol } from '../goods.js';
import { challah } from './shapes_food.js';
row('tallit', (g, w, h, r) => { // ערמות טליתות מקופלות: לבן עם פסים, ופתילים בקצה
  along(w, r, 86, 96, 9, (x, ww, i) => { const n = 3 + (i % 2), c = ['#1b1d22', '#1f3f86', '#1b1d22', '#6b6f77'][i % 4], th = 19; for (let k = 0; k < n; k++) { const y = h - (k + 1) * th; g.fillStyle = k % 2 ? '#f1ede0' : '#fbf9f1'; g.fillRect(x + (k % 2) * 2, y, ww - 4, th - 1); g.fillStyle = c; for (const [a, b] of [[0.1, 9], [0.24, 4], [0.32, 4], [0.78, 9]]) g.fillRect(x + ww * a, y, b, th - 1); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, y + th - 4, ww - 2, 3); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(x, y, ww - 4, 2); } g.strokeStyle = '#fbf9f1'; g.lineWidth = 2; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x + ww - 5 + k * 1.5, h - n * th + 6); g.lineTo(x + ww - 4 + k * 2, h - 4); g.stroke(); } vol(g, x, h - n * th, ww, n * th, 0.35); });
});

export default {
  id: 'judaica', W: 9, D: 9.2, H: 3.6,
  floor: ['#a88a5e', 9, 8], wall: '#eddcb8', wallK: 23, back: '#eddcb8', backK: 23, wains: { h: 1.05, c: '#4e2e1a' }, ceil: '#efe4cc', trim: '#2e1a0e', frame: '#2e1a0e',
  build(K, o) {
    const { S, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2, wal = '#5a351d', dark = '#3a2110', gold = '#d6a848', blue = '#1f2f5c', silver = '#dfe4e8';
    K.rug(-1.35, 1.7, 1.35, D - 2.95, '#14204a', '#24386e'); for (const s of [-1, 1]) K.floor(s * 1.12 - 0.03, 1.95, s * 1.12 + 0.03, D - 3.2, gold, S.carpet, 0, H, 0.02);
    // קיר אחורי: שלוש קשתות אבן; באמצע השלט, בצדדים כסף מואר
    const arch = (aw, y0, y1, fill) => { // קשת: גומחה כהה/מוארת, מסגרת אבן בהירה
      const r = aw / 2, n = 8, yc = y1 - r; geo.box(-r, y0, -0.03, r, yc, 0, fill, S.fabric, { skip: 'k', aoB: 0.8 });
      for (let i = 0; i < n / 2; i++) { const t = (k) => k / n * Math.PI, P = (k) => [Math.cos(t(k)) * r, yc + Math.sin(t(k)) * r, -0.03]; geo.quad(P(i), P(n - i), P(n - i - 1), P(i + 1), [0, 0, -1], fill, S.fabric); }
      let p = null; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI, q = [Math.cos(t) * (r + 0.06), yc + Math.sin(t) * (r + 0.06), -0.06]; if (p) geo.rod(p, q, 0.085, '#f0e2c0', S.marble, { seg: 4 }); p = q; } for (const s of [-1, 1]) { geo.box(s * (r + 0.06) - 0.085, 0, -0.16, s * (r + 0.06) + 0.085, yc, 0, '#f0e2c0', S.marble); geo.box(s * (r + 0.06) - 0.12, yc - 0.1, -0.2, s * (r + 0.06) + 0.12, yc, 0, '#fbf0d4', S.marble); }
    };
    const top = Math.min(H - 0.25, 3.5), aw = Math.min(1.9, W * 0.19), ax = Math.min(W * 0.33, w - aw / 2 - 0.35);
    for (const s of [-1, 1]) K.back(s * ax, () => { arch(aw, 0.4, top, blue); for (let i = 0; i < 4; i++) { const y = 0.95 + i * 0.47; if (y > top - 0.75) break; geo.box(-aw / 2 + 0.02, y - 0.04, -0.34, aw / 2 - 0.02, y, 0, wal, S.wood); K.row('silver', -aw / 2 + 0.08, aw / 2 - 0.08, y, -0.24, { sc: 0.95, glow: 0.25, deep: 0 }); K.led(-aw / 2 + 0.06, y - 0.06, -0.3, aw / 2 - 0.06, '#ffe0a0', 1); } geo.box(-aw / 2, 0, -0.38, aw / 2, 0.9, 0, wal, S.wood); K.solid(-aw / 2 - 0.1, -0.4, aw / 2 + 0.1, 0, 2.6); K.light(0, -0.8, 1.2, 0.8, [1, 0.84, 0.55], aw, 0); });
    K.back(0, () => { const mw = Math.min(3.4, 2 * (ax - aw / 2 - 0.42)); const sh = mw / K.labels.ratio(o.logo), y = Math.min(2.5, H - sh - 0.35); geo.box(-mw / 2 - 0.07, y - 0.07, -0.1, mw / 2 + 0.07, y + sh + 0.07, 0, gold, S.gloss); K.sign(o.logo, 0, y, -0.11, mw, sh, 0.85); K.shelf(mw, ['tallit', 'kippot', 'tallit'], { h: 2.2, n: 3, y0: 0.85, d: 0.42, c: wal, led: '#ffd9a0', glow: 0.06 }); });
    // מדפי ספרי קודש לאורך הקירות
    const a = 1.75, b = D - 2.0, n = Math.max(2, Math.round((b - a) / (D > 11 ? 3.3 : 2.3))), L = (b - a) / n;
    const crown = (l) => { geo.box(-l / 2 - 0.02, 2.5, -0.44, l / 2 + 0.02, 2.62, 0, dark, S.wood); geo.box(-l / 2, 2.44, -0.42, l / 2, 2.5, 0, gold, S.gloss); };
    for (let i = 0; i < n; i++) { K.right(a + L * (i + 0.5), () => { K.shelf(L - 0.05, ['sefarim', 'sefarim', 'sefarim', 'sefarim', 'sefarim'], { h: 2.42, n: 5, d: 0.38, c: wal, led: '#ffd090', price: gold }); crown(L - 0.05); }); K.left(a + L * (i + 0.5), () => { K.shelf(L - 0.05, i === n - 1 ? ['tallit', 'tallit', 'silver', 'silver'] : ['sefarim', 'sefarim', 'silver', 'silver'], { h: 2.42, n: 4, d: 0.42, c: wal, led: '#ffe0a8', price: gold, backC: blue }); crown(L - 0.05); }); }
    // ויטרינות הכסף משני צדי השביל
    const cases = [D > 11 ? 0.34 : 0.42]; if (D > 11) for (const s of [-1, 1]) K.at(s * W * 0.235, D * 0.57, 0, () => K.table(1.8, 1.05, s < 0 ? ['tallit', 'sefarim', 'tallit'] : ['silver', 'tallit', 'silver'], { c: wal, sc: 0.9 }));
    for (const f of cases) for (const s of [-1, 1]) K.at(s * W * 0.235, D * f + (s < 0 ? 0 : 0.0), 0, () => { K.display(1.7, ['silver', 'silver'], { c: wal, k: S.wood, h: 1.3, d: 0.8, top: '#f0e2c0', sc: 1 }); for (const q of [-1, 1]) geo.box(q * 0.86 - 0.03, 0.4, -0.41, q * 0.86 + 0.03, 1.3, 0.42, wal, S.wood); geo.box(-0.86, 0.4, 0.39, 0.86, 1.3, 0.425, wal, S.wood); K.panel(0, 0.42, 0.34, 1.68, 0.87, '#2c4488', S.fabric); geo.box(-0.87, 0.2, -0.42, 0.87, 0.24, -0.4, gold, S.gloss); });
    // על הוויטרינה: זוג פמוטים גדולים עם להבות
    const stick = (x, y, s) => { geo.cyl(x, y, 0, 0.13 * s, 0.05 * s, silver, S.chrome, { seg: 10, r2: 0.09 * s }); geo.cyl(x, y + 0.05 * s, 0, 0.035 * s, 0.2 * s, silver, S.chrome, { seg: 7, r2: 0.05 * s, caps: '' }); geo.ball(x, y + 0.27 * s, 0, 0.075 * s, silver, S.chrome, { seg: 8, rings: 4 }); geo.cyl(x, y + 0.31 * s, 0, 0.03 * s, 0.14 * s, silver, S.chrome, { seg: 7, r2: 0.09 * s }); geo.cyl(x, y + 0.45 * s, 0, 0.034 * s, 0.24 * s, '#fbf7ea', S.plain, { seg: 7 }); geo.ball(x, y + 0.75 * s, 0, 0.032 * s, '#ffb03a', S.glow, { e: 255, seg: 5, rings: 4, sy: 2 }); };
    K.at(W * 0.235, D * cases[0], 0, () => { stick(-0.35, 1.34, 1); stick(0.35, 1.34, 1); K.light(0, -0.4, 1.4, 0.5, [1, 0.72, 0.4]); });
    // החנוכייה הגדולה על כן שיש
    K.at(-W * 0.235, D * cases[0], 0, () => K.at(0, 0, 0, () => {
      const y0 = 1.34, cy = y0 + 0.62; geo.cyl(0, y0, 0, 0.2, 0.06, gold, S.gloss, { seg: 10, r2: 0.13 }); geo.cyl(0, y0 + 0.06, 0, 0.035, 0.7, gold, S.gloss, { seg: 7 });
      for (let k = 1; k <= 4; k++) { const r = k * 0.15; let p = null; for (let i = 0; i <= 8; i++) { const t = Math.PI + i / 8 * Math.PI, q = [Math.cos(t) * r, cy + Math.sin(t) * r * 0.82, 0]; if (p) geo.rod(p, q, 0.022, gold, S.gloss, { seg: 4 }); p = q; } }
      for (let k = -4; k <= 4; k++) { const y = cy + (k ? 0 : 0.14); geo.cyl(k * 0.15, y, 0, 0.03, 0.05, gold, S.gloss, { seg: 6, r2: 0.05 }); geo.cyl(k * 0.15, y + 0.05, 0, 0.02, 0.15, '#fbf7ea', S.plain, { seg: 5 }); geo.ball(k * 0.15, y + 0.245, 0, 0.026, '#ffb03a', S.glow, { e: 255, seg: 5, rings: 3, sy: 2 }); } K.light(0, -0.4, 1.4, 0.5, [1, 0.72, 0.4]);
    }));
    // הדלפק
    K.at(0, D - 2.15, 0, () => { K.counter(2.9, { c: wal, top: dark, topK: S.wood, accent: gold, logo: o.logo, till: 1.0 }); geo.box(-1.2, 1.07, -0.24, -0.6, 1.13, 0.16, blue, S.fabric); geo.cyl(-0.9, 1.13, -0.04, 0.09, 0.03, silver, S.chrome, { seg: 9, r2: 0.03 }); geo.cyl(-0.9, 1.16, -0.04, 0.022, 0.1, silver, S.chrome, { seg: 6, caps: '' }); geo.cyl(-0.9, 1.26, -0.04, 0.05, 0.16, silver, S.chrome, { seg: 9, r2: 0.085, top: '#5a1020' }); });
    // על הדלפק: נרות שבת ומגש חלות
    K.at(0, D - 2.15, 0, () => { const y = 1.07; geo.box(-0.46, y, -0.16, -0.16, y + 0.09, 0.02, blue, S.gloss, { skip: 'b' }); geo.box(-0.45, y + 0.02, -0.165, -0.17, y + 0.07, -0.16, '#f7ecd0', S.plain, { skip: 'kbtlr' }); for (let i = 0; i < 6; i++) geo.cyl(-0.435 + i * 0.05, y + 0.05, -0.1 + (i % 2) * 0.05, 0.015, 0.16, '#fbf7ea', S.plain, { seg: 5 }); geo.box(0.02, y, -0.22, 0.5, y + 0.015, 0.1, silver, S.chrome, { skip: 'b' }); for (const s of [-1, 1]) geo.box(0.26 + s * 0.27 - 0.035, y + 0.012, -0.12, 0.26 + s * 0.27 + 0.035, y + 0.03, 0, silver, S.chrome); challah(K, 0.26, y + 0.015, -0.06, 0.36); });
    // נברשת פליז
    const chand = (x, z) => { const y = H - 0.95; geo.rod([x, y, z], [x, H, z], 0.02, gold, S.gloss, { seg: 4 }); geo.torus(x, y, z, 0.48, 0.022, gold, S.gloss, { seg: 12, tube: 3 }); geo.ball(x, y + 0.02, z, 0.1, gold, S.gloss, { seg: 7, rings: 4 }); for (let i = 0; i < 6; i++) { const t = i * Math.PI / 3, X = x + Math.cos(t) * 0.48, Z = z + Math.sin(t) * 0.48; geo.rod([x, y + 0.02, z], [X, y, Z], 0.013, gold, S.gloss, { seg: 3 }); geo.cyl(X, y + 0.02, Z, 0.045, 0.1, '#fbf7ea', S.plain, { seg: 6, r2: 0.06 }); geo.ball(X, y + 0.17, Z, 0.055, '#fff0cc', S.lamp, { seg: 5, rings: 3 }); } K.light(x, z, 2.7, 1.0, [1, 0.82, 0.54], 0.9, 0.9); };
    chand(0, D * 0.42);
    for (const s of [-1, 1]) for (const f of [0.24, 0.62]) K.pendant(s * W * 0.25, D * f, H - 0.72, { style: 'cone', color: gold, r: 0.2, lr: 1.9, i: 0.85 });
    for (const s of [-1, 1]) K.light(s * (w - 0.8), (a + b) / 2, 1.1, 0.5, [1, 0.82, 0.54], 0, b - a);
    K.light(0, D / 2, W * 0.62, 0.26, [1, 0.88, 0.66], 0, D); // אור מילוי אחיד לכל החדר (בלי תפרים בין כתמי האור)
    if (o.city) K.at(w - 0.65, 0.85, 0, () => K.plant({ kind: 'bush', s: 1.1, pot: '#d9c6a0' }));
    K.person(w - 1.2, D * 0.55, { yaw: Math.PI / 2, act: 'browse' }); K.person(-0.55, D - 3.3, { kind: 'queue', act: 'wait', yaw: Math.PI }); K.person(-W * 0.235 - 0.1, D * cases[0] - 1.05, { yaw: Math.PI, act: 'browse', kind: 'kid', role: 'kid' });
  },
};
