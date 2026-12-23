// מספרת השדרה: כיסאות ספר ישנים מעור אדום וכרום מול מראות עם נורות, עמוד ספר מסתובב, רצפת שחמט וקיר כחול־ירוק עם פסי אדום־לבן־כחול.
import { cell } from '../goods.js';
cell('mirror', 256, 256, (g, w, h) => { // השתקפות מטושטשת של חדר חמים (למראות)
  let q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#e9e4d6'); q.addColorStop(0.28, '#cfd6d2'); q.addColorStop(0.3, '#9fb4b6'); q.addColorStop(0.66, '#7f989c'); q.addColorStop(0.7, '#6a6660'); q.addColorStop(1, '#a39c8e'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  for (const [x, y, r] of [[60, 34, 44], [176, 26, 52], [120, 62, 30]]) { q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,246,220,1)'); q.addColorStop(0.3, 'rgba(255,236,190,.75)'); q.addColorStop(1, 'rgba(255,230,180,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
  g.fillStyle = 'rgba(230,240,245,.75)'; g.fillRect(24, 96, 62, 74); g.fillStyle = 'rgba(70,52,40,.5)'; g.fillRect(150, 104, 80, 72); g.fillStyle = 'rgba(60,44,36,.4)'; g.fillRect(100, 128, 40, 50);
  g.fillStyle = 'rgba(255,255,255,.26)'; g.beginPath(); g.moveTo(30, h); g.lineTo(150, 0); g.lineTo(196, 0); g.lineTo(76, h); g.fill(); g.beginPath(); g.moveTo(100, h); g.lineTo(220, 0); g.lineTo(234, 0); g.lineTo(114, h); g.fill();
});

export default {
  id: 'barber', W: 8.8, D: 9.4, H: 3.5,
  floor: ['#f0ebdf', 14, 5], wall: '#3f8790', back: '#3f8790', wains: { h: 1.0, c: '#6a2f1e' }, ceil: '#ece4d2', trim: '#3a1a12', frame: '#7a1c20',
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: 1.6, z: 6.6, yaw: -Math.PI * 0.32, pitch: -0.02 }],
  build(K, o) {
    const { S, COL, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2, RED = '#c4202a', WH = '#f7f5ee', BL = '#1f4fa8', lea = '#a81f24';
    // פסי אדום־לבן־כחול סביב החדר
    const yb = Math.min(2.72, H - 0.7); [RED, WH, BL].forEach((c, i) => { const y = yb + i * 0.09, y1 = y + 0.09; geo.box(-w, y, 0.1, -w + 0.02, y1, D, c, S.gloss, { skip: 'lbtk' }); geo.box(w - 0.02, y, 0.1, w, y1, D, c, S.gloss, { skip: 'rbtk' }); geo.box(-w, y, D - 0.02, w, y1, D, c, S.gloss, { skip: 'kbt' }); });
    // עמוד ספר: פסים אלכסוניים אמיתיים (צבע לכל משבצת), כדור מואר למעלה
    const pole = (r, y0, h, turns = 1.5) => {
      const n = 12, m = 8, C = [RED, WH, BL, WH], tw = turns * Math.PI * 2 / m;
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const t = (k, l) => k / n * Math.PI * 2 + l * tw, ya = y0 + h * j / m, yc = y0 + h * (j + 1) / m, am = t(i + 0.5, j + 0.5), P = (a, y) => [Math.cos(a) * r, y, Math.sin(a) * r]; geo.quad(P(t(i, j), ya), P(t(i, j + 1), yc), P(t(i + 1, j + 1), yc), P(t(i + 1, j), ya), [Math.cos(am), 0, Math.sin(am)], C[Math.floor(i / 3)], S.glow, 1, { e: 12 }); }
      geo.cyl(0, y0 - 0.14, 0, r * 1.5, 0.14, COL.chrome, S.chrome, { seg: 12, r2: r * 1.25 }); geo.cyl(0, y0 + h, 0, r * 1.25, 0.12, COL.chrome, S.chrome, { seg: 12, r2: r * 1.4 }); geo.ball(0, y0 + h + 0.12 + r * 0.95, 0, r * 1.1, '#fff2d8', S.lamp, { seg: 9, rings: 6 });
    };
    // כיסא ספר (פונה ל-‎-z): בסיס כרום, מושב וגב מעור עם כפתורים, משענות לבנות והדום
    const chair = (sit) => {
      geo.cyl(0, 0, 0, 0.36, 0.05, COL.chrome, S.chrome, { seg: 14 }); geo.cyl(0, 0.05, 0, 0.11, 0.24, COL.chrome, S.chrome, { seg: 9, r2: 0.075, caps: '' });
      geo.box(-0.3, 0.28, -0.3, 0.3, 0.34, 0.28, COL.chrome, S.chrome); geo.box(-0.27, 0.34, -0.31, 0.27, 0.46, 0.24, lea, S.gloss);
      // גב נטוי: שלוש כריות
      for (let i = 0; i < 3; i++) { const y = 0.48 + i * 0.2, z = 0.25 + i * 0.03; geo.box(-0.27, y, z, 0.27, y + 0.185, z + 0.12, i % 2 ? '#b8262c' : lea, S.gloss); } geo.box(-0.25, 0.5, 0.36, 0.25, 1.06, 0.42, '#7d1519', S.gloss); for (const s of [-1, 1]) geo.box(s * 0.285 - 0.03, 0.4, 0.34, s * 0.285 + 0.03, 1.1, 0.43, COL.chrome, S.chrome);
      for (const s of [-1, 1]) geo.box(s * 0.03 - 0.012 + s * 0.04, 1.08, 0.33, s * 0.03 + 0.012 + s * 0.04, 1.2, 0.36, COL.chrome, S.chrome); geo.box(-0.15, 1.18, 0.28, 0.15, 1.34, 0.4, lea, S.gloss);
      for (const s of [-1, 1]) { geo.box(s * 0.34 - 0.055, 0.68, -0.28, s * 0.34 + 0.055, 0.75, 0.26, WH, S.gloss); geo.box(s * 0.34 - 0.03, 0.3, -0.04, s * 0.34 + 0.03, 0.68, 0.06, COL.chrome, S.chrome); }
      for (const s of [-1, 1]) geo.rod([s * 0.2, 0.3, -0.28], [s * 0.2, 0.16, -0.62], 0.022, COL.chrome, S.chrome, { seg: 4 }); geo.box(-0.25, 0.12, -0.78, 0.25, 0.17, -0.54, COL.chrome, S.chrome);
      K.solid(-0.36, -0.34, 0.36, 0.4, 1.0);
      if (sit) K.person(0, -0.02, sit);
    };
    // עמדות: מדף, מראה עם נורות סביב, בקבוקים
    const a = 1.9, b = D - 1.4, n = Math.min(4, Math.max(3, Math.floor((b - a) / 1.75))), st = (b - a) / n;
    for (let i = 0; i < n; i++) K.left(a + st * (i + 0.5), () => {
      const mw = Math.min(st > 2.2 ? 1.8 : 1.25, st - 0.42), y0 = 1.16, y1 = Math.min(2.55, yb - 0.1);
      geo.box(-st / 2 + 0.06, 0.8, -0.42, st / 2 - 0.06, 0.87, 0, '#f1ede2', S.marble); geo.box(-st / 2 + 0.12, 0.42, -0.36, st / 2 - 0.12, 0.8, 0, '#7d3b24', S.wood); for (const s of [-1, 1]) K.panel(s * st * 0.2, 0.47, -0.37, st * 0.34, 0.28, '#97502f', S.wood);
      geo.box(-mw / 2 - 0.13, y0 - 0.12, -0.07, mw / 2 + 0.13, y1 + 0.13, 0, COL.brass, S.gloss); K.card('mirror', 0, y0, -0.075, mw, y1 - y0, { ao: 1 });
      const bulb = (x, y) => geo.box(x - 0.04, y - 0.04, -0.13, x + 0.04, y + 0.04, -0.07, '#fff0cc', S.lamp, { skip: 'k' });
      for (let k = 0; k < 4; k++) bulb(-mw / 2 + mw * (k + 0.5) / 4, y1 + 0.065); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) bulb(s * (mw / 2 + 0.065), y0 + 0.1 + (y1 - y0 - 0.1) * k / 3.2);
      K.row('bottles', -st / 2 + 0.2, st / 2 - 0.55, 0.87, -0.12, { sc: 0.62, deep: 0 }); geo.cyl(st / 2 - 0.3, 0.87, -0.2, 0.05, 0.2, '#6fc0d8', S.gloss, { seg: 8 }); geo.box(-0.12, 0.87, -0.36, 0.3, 0.93, -0.2, WH, S.fabric);
      K.solid(-st / 2 + 0.06, -0.42, st / 2 - 0.06, 0.05, 0.9); K.light(0, -0.6, 1.0, 0.75, [1, 0.86, 0.6], mw, 0);
      // הכיסא מול המראה: האמצעי — של השחקן (role שלא קיים במאגר — שום קונה לא מתיישב שם)
      K.at(0, -1.42, Math.PI, () => chair(i === 1 ? { kind: 'sit', tag: 'service', role: 'service' } : i % 2 === 0 && i < 3 ? { kind: 'sit', act: 'wait' } : null));
      if (i === 2) K.person(0.12, -2.28, { kind: 'worker', act: 'stock', yaw: Math.PI });
    });
    // הדלפק מאחור, השלט, ושני עמודי ספר
    const cx = W * 0.16;
    K.back(cx, () => { const sw = Math.min(3.2, W * 0.36), sh = sw / K.labels.ratio(o.logo), y = 1.95; geo.box(-sw / 2 - 0.08, y - 0.08, -0.08, sw / 2 + 0.08, y + sh + 0.08, 0, COL.brass, S.gloss); K.sign(o.logo, 0, y, -0.09, sw, sh, 0.85); K.shelf(sw, ['bottles', 'folded'], { h: 1.6, n: 2, y0: 0.92, d: 0.3, c: '#7d3b24', led: '#ffd9a0', solid: 0 }); K.light(0, -0.7, 1.4, 0.6, [1, 0.85, 0.6], sw, 0); });
    K.at(cx, D - 1.75, 0, () => K.counter(2.3, { c: '#7d3b24', top: '#f1ede2', accent: COL.brass, logo: o.logo, till: 0.7 }));
    K.at(cx + 1.75, D - 1.85, 0, () => { geo.cyl(0, 0, 0, 0.3, 0.06, COL.chrome, S.chrome, { seg: 12 }); geo.cyl(0, 0.06, 0, 0.06, 0.4, COL.chrome, S.chrome, { seg: 7, caps: '' }); pole(0.17, 0.58, 1.3); K.solid(-0.28, -0.28, 0.28, 0.28, 1.9); K.light(0, 0, 0.9, 0.5); });
    // ספסל ההמתנה מעור, קולב כובעים, שולחן עיתונים
    const zs = a + 1.35;
    K.right(zs, () => { K.at(0, -0.46, 0, () => K.sofa(2.2, '#7a1c20', { k: S.gloss })); K.person(0.55, -0.54, { kind: 'sit', act: 'chat' }); geo.box(-1.05, 1.62, -0.03, 1.05, 2.36, 0, '#f0e6cc', S.wood); geo.box(-1.05, 1.86, -0.3, 1.05, 1.9, 0, '#7d3b24', S.wood); K.row('hats', -0.95, 0.95, 1.9, -0.2, { sc: 0.95, deep: 0 }); for (let i = 0; i < 6; i++) geo.box(-0.85 + i * 0.34 - 0.02, 1.7, -0.12, -0.85 + i * 0.34 + 0.02, 1.78, 0, COL.brass, S.gloss); });
    K.right(zs + 2.35, () => { K.picture('pic2', 1.85, 1.15, 0.82); K.at(0, -0.45, 0, () => { K.table(1.1, 0.55, null, { h: 0.55, c: '#7d3b24', legs: 1 }); for (let i = 0; i < 3; i++) geo.box(-0.42 + i * 0.3, 0.55, -0.16, -0.18 + i * 0.3, 0.565 + i * 0.012, 0.14, ['#e9e4d6', '#d8d2c0', '#f4f1e8'][i], S.plain); }); });
    if (D > 11) K.right(zs + 4.7, () => { K.at(0, -0.46, 0, () => K.sofa(2.2, '#7a1c20', { k: S.gloss })); K.picture('pic1', 1.85, 1.15, 0.82); });
    K.back(-W * 0.24, () => { geo.box(-0.85, 1.2, -0.04, 0.85, 2.45, 0, '#f0e6cc', S.wood); for (const y of [1.24, 1.66]) { geo.box(-0.8, y - 0.04, -0.3, 0.8, y, 0, '#7d3b24', S.wood); for (let i = 0; i < 5; i++) for (let j = 0; j < 2 + (i % 2); j++) geo.rod([-0.74 + i * 0.3, y + 0.055 + j * 0.1, -0.15], [-0.5 + i * 0.3, y + 0.055 + j * 0.1, -0.15], 0.052, (i + (y > 1.5)) % 3 === 1 ? '#c8dfe6' : WH, S.fabric, { seg: 6 }); } K.at(0, 0, 0, () => K.clock(2.22, 0.2)); K.light(0, -0.6, 1.4, 0.8, [1, 0.88, 0.66], 1.2, 0); });
    K.right(D - 1.1, () => { K.sign(o.menu, 0, 1.2, -0.03, 1.25, 1.25 / K.labels.ratio(o.menu), 0.5); });
    K.light(0, D / 2, W * 0.62, 0.26, [1, 0.92, 0.78], 0, D); // אור מילוי אחיד לכל החדר (בלי תפרים בין כתמי האור)
    if (W > 10.5) for (const z of D > 11 ? [zs, zs + 4.7] : [zs]) K.at(w - 2.35, z, Math.PI / 2, () => { K.table(1.2, 0.6, null, { h: 0.42, c: '#7d3b24', legs: 1 }); for (let i = 0; i < 3; i++) geo.box(-0.45 + i * 0.32, 0.42, -0.16, -0.2 + i * 0.32, 0.44 + i * 0.012, 0.14, ['#e9e4d6', '#d8d2c0', '#f4f1e8'][i], S.plain); });
    if (o.city) { K.at(w - 0.62, 0.8, 0, () => K.plant({ kind: 'palm', s: 1.15, pot: '#7a1c20' })); K.at(-w + 0.55, 0.8, 0, () => { geo.cyl(0, 0, 0, 0.26, 0.06, COL.chrome, S.chrome, { seg: 12 }); geo.cyl(0, 0.06, 0, 0.05, 0.6, COL.chrome, S.chrome, { seg: 6, caps: '' }); pole(0.15, 0.78, 1.0, 1.2); K.solid(-0.25, -0.25, 0.25, 0.25, 1.9); }); }
    for (const x of [-W * 0.16, W * 0.2]) for (const z of [D * 0.3, D * 0.56, D * 0.8]) K.pendant(x, z, H - 0.7, { style: 'globe', r: 0.25, lr: 2.0, i: 0.8 });
  },
};
