// ספרים ("דף ועט"): עץ כהה, ירוק בקבוק ואור חם — ספרייה ישנה: מדפים עד הפינה עם שלטי מדורים, סולם על מסילת פליז, פינת קריאה עם כורסה ומנורה,
// גלובוס גדול, שולחן "חדשים", ומתקן מסתובב של ירחונים. נבנה גם בקניון במידה אחרת (o.city === false — בלי שלטי מדורים, אין להם מקום באטלס שם).
import { strip } from './food_parts.js';
import { lamp } from './shapes_r5.js';
import { stack, globe, spinner, fill, plaque, brand } from './shapes_food.js';
import { notebook } from './shapes_stock.js';

export default {
  id: 'books', W: 9.5, D: 9.5, H: 3.7,
  floor: ['#8a5a36', 10], wall: '#35604f', back: '#35604f', wains: { h: 0.95, c: '#5b3a22' }, ceil: '#efe2c6', trim: '#3a2416', frame: '#3a2416',
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: -0.4, z: 4.9, yaw: Math.PI * 0.42, pitch: -0.05 }],
  build(K, o) {
    const { S, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2, wood = '#6e4527', dark = '#4a2c18', brass = '#c79a45';
    if (o.city) fill(K, 0.18, [1, 0.86, 0.66]);
    const B = [['books0', 'books1', 'books2', 'books1', 'books0'], ['books2', 'books0', 'books1', 'books2', 'books1'], ['books1', 'books2', 'books0', 'books0', 'books2']], sh = { h: 2.5, n: 5, d: 0.36, c: wood, led: '#ffd9a0' };
    const NAMES = ['סיפורת', 'ילדים ונוער', 'מדע וטבע', 'היסטוריה', 'מסעות']; if (o.city) NAMES.forEach((t, i) => plaque(K, 'bk_s' + i, 200, 56, '#24170e', '#f2d58a', t, { rim: brass, lw: 4 }));
    let sec = 0; const label = () => { if (!o.city) return; geo.box(-0.56, 2.56, -0.36, 0.56, 2.87, -0.3, brass, S.metal, { skip: '' }); K.sign('bk_s' + (sec++ % 5), 0, 2.575, -0.37, 1.0, 0.28, 0.45); };
    // ---- מדפי הקירות: מימין במסך לכל האורך, משמאל אחרי פינת הקריאה
    const run = (side, z0) => { const len = D - 0.95 - z0, n = Math.max(1, Math.round(len / 2.35)), L = len / n; for (let i = 0; i < n; i++) K[side](z0 + L * (i + 0.5), () => { K.shelf(L - 0.05, B[i % 3], sh); label(); }); return len; };
    const lenL = run('left', 1.7); run('right', 4.15);
    // ---- הקיר האחורי: מדפים לכל הרוחב, ומעליהם השלט של החנות
    const bl = W - 1.0, bn = Math.max(2, Math.round(bl / 2.6)); for (let i = 0; i < bn; i++) K.back(-bl / 2 + bl * (i + 0.5) / bn, () => K.shelf(bl / bn - 0.05, B[(i + 1) % 3], sh));
    K.back(0, () => { brand(K, o.logo, 2.72, Math.min(0.72, H - 3.0), 3.9, { c: dark, e: 0.85, z: -0.34 }); strip(K, 0, -0.9, 1.4, 0.5, [1, 0.84, 0.58], bl * 0.7, 0); });
    K.back(-w + 1.05, () => { K.card('clock', 0, 2.72, -0.36, 0.56, 0.56); });
    // ---- סולם על מסילת פליז לאורך המדפים שמימין
    K.left(1.7 + lenL / 2, () => {
      geo.rod([-lenL / 2 + 0.05, 2.32, -0.47], [lenL / 2 - 0.05, 2.32, -0.47], 0.022, brass, S.chrome, { seg: 5 }); for (let i = 0; i <= 4; i++) { const x = -lenL / 2 + 0.1 + (lenL - 0.2) * i / 4; geo.box(x - 0.02, 2.29, -0.47, x + 0.02, 2.35, -0.34, brass, S.metal); }
      const x = o.city ? 0.95 : 0.3; for (const s of [-1, 1]) { geo.rod([x + s * 0.24, 0.05, -1.02], [x + s * 0.21, 2.5, -0.46], 0.03, '#a8683a', S.wood, { seg: 4 }); geo.ball(x + s * 0.24, 0.05, -1.02, 0.05, brass, S.metal, { seg: 5, rings: 3 }); } for (let k = 1; k < 8; k++) geo.box(x - 0.22, k * 0.31 - 0.016, -1.02 + k * 0.0708 - 0.035, x + 0.22, k * 0.31 + 0.016, -1.02 + k * 0.0708 + 0.035, '#c08248', S.wood); K.solid(x - 0.26, -1.06, x + 0.26, -0.4, 0.6);
    });
    // ---- הדלפק: ערימות ספרים ומנורת קריאה ירוקה
    K.at(w - 2.5, D - 1.95, 0, () => { K.counter(2.5, { c: wood, top: '#3a2416', topK: S.wood, accent: brass, till: 0.55, wx: 0 }); for (const s of [-0.6, 0.6]) geo.box(s - 0.5, 0.36, -0.362, s + 0.5, 0.92, -0.35, '#7f5230', S.wood, { skip: 'k' }); lamp(K, -0.92, 1.07, 0.02, 1.15, '#2a5a44', '#ffe6ae'); K.light(-0.92, -0.2, 0.9, 0.4, [1, 0.8, 0.5]); stack(K, -0.45, 1.07, -0.05, 4, { k: 2 }); stack(K, 1.05, 1.07, 0.0, 3); ['#6b3a1c', '#1f2a44', '#7c1f2b'].forEach((c, i) => notebook(K, -0.22 + i * 0.17, 1.07, -0.14, c)); /* מחברות עור */ });
    // ---- שטיח, ושולחנות: "חדשים" ראשון
    K.rug(-W * 0.26, 1.75, W * 0.18, D - 2.7, '#6b1f24', '#7f2c2c'); if (o.city) plaque(K, 'bk_new', 330, 92, '#a8281e', '#fff1c8', 'חדשים!', { rim: '#f2d58a' });
    const tx = -1.55; for (const [i, z] of [4.35, 6.45, 8.6].entries()) if (z < D - 2.6) K.at(tx, z, 0, () => {
      K.table(1.9, 1.05, i ? ['books1', 'books2', 'books0'] : null, { c: '#9a6a3e', sc: 0.72 }); if (i) return;
      // ספרים עומדים על כנים וערימות נמוכות
      for (let k = 0; k < 4; k++) stack(K, -0.72 + k * 0.48, 0.78, -0.34, 2 + (k * 2) % 3, { k, w: 0.22 }); const C = ['#c8392b', '#1f5a9c', '#e0a81f', '#2f7a4a', '#7a3a8a']; geo.box(-0.9, 0.78, 0.0, 0.9, 0.98, 0.42, '#8a5a34', S.wood); for (let k = 0; k < 5; k++) { const x = -0.7 + k * 0.35; geo.box(x - 0.115, 0.98, 0.08, x + 0.115, 1.31, 0.12, C[k], S.gloss); geo.box(x - 0.08, 1.2, 0.074, x + 0.08, 1.25, 0.08, '#fff6dc', S.plain, { skip: 'k' }); geo.box(x - 0.06, 1.04, 0.074, x + 0.06, 1.15, 0.08, k % 2 ? '#ffe08a' : '#dff0f6', S.plain, { skip: 'k' }); K.at(x, 0.36, Math.PI, () => geo.box(-0.115, 0.98, 0, 0.115, 1.29, 0.04, C[(k + 2) % 5], S.gloss)); }
      if (o.city) for (const s of [0, Math.PI]) K.at(0, 0.24, s, () => { geo.box(-0.53, 1.44, -0.02, 0.53, 1.76, 0, dark, S.wood, { skip: 'k' }); K.sign('bk_new', 0, 1.46, -0.026, 1.0, 0.279, 0.6); }); if (o.city) for (const s of [-0.48, 0.48]) geo.box(s - 0.012, 0.98, 0.23, s + 0.012, 1.46, 0.25, brass, S.metal);
    });
    // ---- פינת הקריאה (משמאל במסך): כורסה, מנורה עומדת, שולחן קטן, תמונה וגלובוס
    const rz = 2.65; K.at(w - 1.35, rz, 0.6, () => K.rug(-1.15, -0.95, 1.15, 0.95, '#24483a', '#9a8552'));
    K.at(w - 1.0, rz + 0.1, Math.PI / 2 - 0.35, () => { K.sofa(0.78, '#8a4526', { k: S.gloss, sit: 0 }); geo.box(-0.39, 0.86, 0.2, 0.39, 1.08, 0.42, '#8a4526', S.gloss); K.person(0, -0.08, { kind: 'sit', act: 'read' }); geo.box(-0.2, 0.0, -1.0, 0.2, 0.34, -0.66, '#a85a34', S.gloss, { aoB: 0.6 }); });
    K.at(w - 0.62, rz + 1.12, 0, () => { geo.cyl(0, 0, 0, 0.17, 0.03, brass, S.metal, { seg: 10 }); geo.cyl(0, 0.03, 0, 0.018, 1.55, brass, S.chrome, { seg: 5, caps: '' }); geo.cyl(0, 1.5, 0, 0.27, 0.3, '#ffdf9e', S.lamp, { seg: 12, r2: 0.16, caps: '' }); K.light(0, -0.3, 1.7, 0.95, [1, 0.78, 0.46], 0.3, 0.3, true); });
    K.at(w - 0.62, rz - 0.78, 0, () => { geo.cyl(0, 0.52, 0, 0.27, 0.035, wood, S.wood, { seg: 11 }); geo.cyl(0, 0, 0, 0.03, 0.52, dark, S.wood, { seg: 5, caps: '' }); geo.cyl(0, 0, 0, 0.18, 0.03, dark, S.wood, { seg: 9 }); const y = stack(K, -0.06, 0.555, 0.02, 3, { k: 1 }); geo.box(-0.15, y, -0.09, 0.05, y + 0.02, 0.13, '#f7f0dc', S.plain); geo.cyl(0.15, 0.555, -0.1, 0.035, 0.08, '#f4efe2', S.gloss, { seg: 7, top: '#4a2c1a' }); K.solid(-0.25, -0.25, 0.25, 0.25, 0.6); });
    K.right(rz + 0.05, () => { K.picture('pic2', 2.1, 1.45, 1.0); }); globe(K, w - 2.65, rz + 0.95, 0.34);
    // ---- המתקן המסתובב ליד הכניסה (מימין במסך)
    spinner(K, -w + 2.0, 2.75, ['press', '@map', '@comics', 'books0'], '#24483a', 0.3);
    if (o.city) K.at(w - 0.55, 0.85, 0, () => K.plant({ kind: 'palm', s: 1.0 }));
    for (const x of [-1.7, 1.2]) for (const z of [2.7, 5.4, 8.1, 10.8]) if (z < D - 0.8) K.pendant(x, z, H - 1.1, { style: 'dome', color: '#1f3a30', r: 0.3, lr: 2.0, i: 0.75 });
    for (const s of [-1, 1]) strip(K, s * (w - 0.75), D * 0.55, 1.2, 0.42, [1, 0.82, 0.56], 0, D - 3);
    K.person(-w + 1.3, 6.9, { yaw: -Math.PI / 2, act: 'browse' }); K.person(tx - 0.62, 3.35, { yaw: Math.PI, act: 'browse' }); K.person(w - 1.35, 5.5, { yaw: Math.PI / 2, act: 'browse', role: 'kid', kind: 'kid' });
  },
};
