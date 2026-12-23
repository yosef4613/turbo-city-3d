// כלבו השדרה (סניף): חנות בגדי גברים קלאסית — קיר חליפות וחולצות על מתלים בצד ימין, כובעים ועניבות מאחור, תאי מדידה עם וילון ומראה גבוהה.
// בלי בובות ראווה: רק קולבים, מתלים ומעמדי ז'קט מעץ.
import { singles } from '../goods.js';
import { scarf, jerry } from './shapes_stock.js';
export default {
  id: 'clothes', W: 10, D: 9.6, H: 3.6,
  floor: ['#c79f6c', 10], wall: '#e9e1d0', back: '#5a7db4', ceil: '#f3eee2', trim: '#4a2f1c', frame: '#22304c',
  build(K, o) {
    const { S, COL, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2, oak = '#8a5a34', dark = '#4a2f1c', navy = '#22304c', wine = '#7c1f2b';
    // קיר מתלים: גומחות עץ עם מוט, שתי קומות, כתמי אור
    const bays = (L, top, bot) => {
      const n = Math.max(2, Math.round(L / 2.1)), bw = L / n, h = 2.62;
      geo.box(-L / 2, 0, -0.04, L / 2, h, 0, '#5f3d24', S.wood, { skip: 'k' }); geo.box(-L / 2 - 0.03, h, -0.68, L / 2 + 0.03, h + 0.16, 0, dark, S.wood); geo.box(-L / 2, 0, -0.62, L / 2, 0.14, 0, dark, S.wood);
      for (let i = 0; i <= n; i++) { const x = -L / 2 + 0.03 + (L - 0.06) * i / n; geo.box(x - 0.03, 0, -0.64, x + 0.03, h, 0, oak, S.wood); }
      for (let i = 0; i < n; i++) { const x = -L / 2 + bw * (i + 0.5), cw = bw - 0.12, tall = i % 3 === 2;
        if (tall) { for (let j = 0; j < 5; j++) { const y = 0.2 + j * 0.47; geo.box(x - cw / 2, y - 0.03, -0.56, x + cw / 2, y, 0, oak, S.wood); K.row(j === 4 ? 'hats' : 'folded', x - cw / 2 + 0.04, x + cw / 2 - 0.04, y, -0.48, { sc: 1 }); } } else for (const [y, nm] of [[2.42, top], [1.22, bot]]) {
          geo.box(x - cw / 2, y, -0.36, x + cw / 2, y + 0.035, -0.32, COL.chrome, S.chrome); const ch = Math.min(1.0, cw * 0.5); K.card(nm, x, y - ch + 0.04, -0.42, cw, ch, { aoB: 0.75 }); K.card(nm, x, y - ch + 0.04, -0.24, cw * 0.98, ch, { aoB: 0.5, ao: 0.6, tint: '#8a8a8a' }); K.led(x - cw / 2, y + 0.12, -0.5, x + cw / 2, COL.led, 0.8); if (y > 2) geo.box(x - cw / 2, 1.33, -0.56, x + cw / 2, 1.36, 0, oak, S.wood); } }
      K.solid(-L / 2, -0.66, L / 2, 0.05, h); K.light(0, -1.0, 1.1, 0.6, [1, 0.86, 0.62], L * 0.8, 0);
    };
    const a = 1.7, b = D - 1.9;
    K.left((a + b) / 2, () => bays(b - a, 'suits', 'suits'));
    // הקיר ממול: חולצות, ואחריהן תאי המדידה
    const fr = 2.5, sb = b - fr - 0.15;
    K.right((a + sb) / 2, () => bays(sb - a, 'shirts', 'shirts'));
    K.right(b - fr / 2 + 0.3, () => { // שני תאי מדידה: אחד סגור בווילון, אחד פתוח עם מראה ושרפרף
      const d = 1.25, h = 2.35; for (const x of [-fr / 2, 0, fr / 2]) geo.box(x - 0.05, 0, -d, x + 0.05, h, 0, oak, S.wood); geo.box(-fr / 2 - 0.05, h, -d - 0.05, fr / 2 + 0.05, h + 0.28, 0, dark, S.wood);
      K.label('clothes_fit', 320, 56, (g, lw, lh) => { g.fillStyle = '#3a2416'; g.fillRect(0, 0, lw, lh); g.fillStyle = '#f2dca0'; g.font = '800 40px Rubik,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('תאי מדידה', lw / 2, lh / 2 + 2); }); K.sign('clothes_fit', 0, h + 0.03, -d - 0.06, 1.25, 0.22, 0.8);
      const curtain = (x0, x1) => { const n = Math.max(3, Math.round((x1 - x0) / 0.1)); for (let i = 0; i < n; i++) { const xa = x0 + (x1 - x0) * i / n, xb = x0 + (x1 - x0) * (i + 1) / n, z = -d + 0.03 + (i % 2 ? 0.07 : 0); geo.box(xa, 0.12, z, xb, h - 0.12, z + 0.05, i % 2 ? '#5f1620' : '#96283a', S.fabric, { skip: 'kb', aoB: 0.7 }); } geo.rod([x0, h - 0.1, -d + 0.07], [x1, h - 0.1, -d + 0.07], 0.022, COL.brass, S.gloss); };
      curtain(-fr / 2 + 0.06, -0.06); curtain(fr / 2 - 0.36, fr / 2 - 0.06); K.card('mirror', fr / 4 - 0.1, 0.4, -0.02, 0.7, 1.75); geo.box(0.12, 0, -0.55, 0.52, 0.45, -0.15, wine, S.fabric); K.light(fr / 4, -d - 0.2, 0.9, 0.5);
      K.solid(-fr / 2 - 0.05, -d - 0.05, fr / 2 + 0.05, 0.05, h);
    });
    // קיר אחורי: שלט, כובעים על מדף ארוך, עניבות
    const cx = -W * 0.06;
    K.back(cx, () => {
      const sw = Math.min(3.8, W * 0.36), sh = sw / K.labels.ratio(o.logo), y = Math.min(H - sh - 0.2, 2.72); geo.box(-sw / 2 - 0.07, y - 0.07, -0.08, sw / 2 + 0.07, y + sh + 0.07, 0, COL.brass, S.gloss); K.sign(o.logo, 0, y, -0.09, sw, sh, 0.85);
      const L = Math.min(5.4, W * 0.5); K.shelf(L, ['folded', 'folded', 'caps', 'hats'], { h: 2.5, n: 4, y0: 0.78, d: 0.42, c: oak, led: '#ffd9a0', backC: '#e6d3ab' });
    });
    K.at(cx, D - 1.95, 0, () => { K.counter(2.7, { c: oak, top: dark, topK: S.wood, accent: COL.brass, logo: o.logo, till: 0.95 }); geo.box(-1.15, 1.07, -0.2, -0.25, 1.12, 0.2, dark, S.wood); K.row('ties', -1.12, -0.28, 1.12, -0.08, { sc: 0.85 }); singles(K, ['torch', 'powerbank', 'rope', 'umbrella'], -0.2, 0.74, 1.07, -0.12, 0.9); });
    K.back(cx + Math.min(5.4, W * 0.5) / 2 + 0.75, () => { geo.box(-0.62, 0.95, -0.03, 0.62, 2.42, 0, '#f0e6cc', S.wood); geo.box(-0.55, 2.3, -0.1, 0.55, 2.36, 0, COL.brass, S.gloss); K.row('ties', -0.5, 0.5, 1.72, -0.07, { sc: 1.5, deep: 0 }); geo.box(-0.55, 1.6, -0.1, 0.55, 1.66, 0, COL.brass, S.gloss); ['#8a8f98', '#7a2434', '#1f2a44', '#b98a5a'].forEach((c, i) => scarf(K, -0.39 + i * 0.26, 1.61, -0.08, c, 0.52)); }); // למטה: צעיפים
    // בפינה: "ציוד לדרך" — תיק צד, פנס, סוללה, חבל, מטרייה, ערכת תיקון ומיכל דלק (הדלפק השני של הכלבו)
    K.back(w - 0.75, () => { K.shelf(1.3, ['@repairkit', '@rope|umbrella', '@torch|powerbank', 'bags'], { h: 1.98, n: 4, d: 0.42, c: oak, led: '#ffd9a0', backC: '#e6d3ab' }); for (const x of [-0.32, 0.32]) jerry(K, x, 2.01, -0.2); });
    // שטיח ומרכז: שולחן חולצות מקופלות ומתלה עגול
    K.rug(-W * 0.3, 1.9, W * 0.2, D - 2.9, '#1c2a46', '#2b3f66');
    K.at(-Math.max(1.75, W * 0.17), D * 0.42, 0, () => K.table(1.7, 1.15, ['folded', 'folded', 'folded'], { c: oak, sc: 0.85 }));
    // מעמדי ז'קט מעץ (קולב על עמוד)
    const valet = (x, z, i, rot = 0) => K.at(x, z, rot, () => { geo.box(-0.2, 0, -0.16, 0.2, 0.05, 0.16, dark, S.wood); geo.rod([0, 0.05, 0], [0, 1.55, 0], 0.028, oak, S.wood); geo.rod([-0.24, 1.46, 0], [0.24, 1.46, 0], 0.03, oak, S.wood); const u0 = (i * 85 + 3) / 512, u1 = (i * 85 + 83) / 512; K.card('suits', 0, 0.62, -0.07, 0.62, 0.95, { u0, u1 }); K.at(0, 0, Math.PI, () => K.card('suits', 0, 0.62, -0.07, 0.62, 0.95, { u0, u1, tint: '#777777' })); geo.rod([0, 1.55, 0], [0, 1.68, 0], 0.014, COL.brass, S.gloss, { seg: 4 }); geo.box(-0.13, 1.66, -0.015, 0.13, 1.69, 0.015, COL.brass, S.gloss); K.solid(-0.25, -0.18, 0.25, 0.18, 1.2); });
    valet(W * 0.17, D * 0.32, 1); valet(W * 0.17, D * 0.55, 3, 0.25);
    // מראה גבוהה עומדת
    K.at(-W * 0.24, D - 2.6, 0.45, () => { geo.box(-0.48, 0.1, -0.03, 0.48, 2.14, 0.04, COL.brass, S.gloss); K.card('mirror', 0, 0.18, -0.04, 0.82, 1.88, { ao: 1 }); for (const s of [-1, 1]) geo.box(s * 0.44 - 0.04, 0, -0.3, s * 0.44 + 0.04, 0.1, 0.3, dark, S.wood); K.solid(-0.45, -0.12, 0.45, 0.14, 2); K.light(0, -0.5, 1, 0.6); });
    K.light(0, D / 2, W * 0.62, 0.22, [1, 0.92, 0.78], 0, D); // אור מילוי אחיד לכל החדר (בלי תפרים בין כתמי האור)
    if (o.city) K.at(w - 0.7, 0.85, 0, () => K.plant({ kind: 'palm', s: 1.2, pot: '#22304c' }));
    for (const s of [-1, 1]) K.at(s * (w - 1.75), (a + b) / 2, Math.PI / 2, () => K.track(-(b - a) / 2, (b - a) / 2, 0, 5, { color: '#2a2e33', r: 1.4, i: 0.55 }));
    for (const z of [D * 0.3, D * 0.56]) for (const x of [-W * 0.19, W * 0.17]) K.pendant(x, z, H - 0.8, { style: 'cone', color: COL.brass, r: 0.26, lr: 2.2, i: 0.95 }); for (const s of [-1, 1]) K.pendant(cx + s * 2.35, D - 2.2, H - 0.8, { style: 'cone', color: COL.brass, r: 0.24, lr: 1.8, i: 0.9 }); for (const s of [-1, 1]) K.light(s * (w - 1), D - 0.7, 1.4, 0.7, [1, 0.88, 0.66]);
    K.person(-W * 0.24 + 0.5, D - 3.55, { yaw: Math.PI - 0.35, act: 'browse' }); K.person(-w + 1.35, D * 0.33, { yaw: -Math.PI / 2, act: 'browse' }); K.person(0.65, D - 3.05, { kind: 'queue', act: 'wait', yaw: Math.PI });
  },
};
