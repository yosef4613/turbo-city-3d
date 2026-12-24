// מאפייה: תנור אבן עם קשת, אש וארובת נחושת, קיר לחמים מואר עם כיכרות אמיתיות, סלי נצרים מלאי באגטים, שולחן חלות, עגלת מגשים, שקי קמח ולוח מחירים.
// נבנית גם בגלריה של הקניון ברוחב אחר (o.city === false): שם חלון הראווה תופס את 1.4 המטרים הראשונים משני צדי הדלת, ואין מקום לשלטים נוספים.
import { shade } from '../geom.js';
import { strip } from './food_parts.js';
import { oven, boule, challah, baguettes, basket, flour, fill, plaque, brand, tag, CRUST } from './shapes_food.js';
import { rugelach, burekas, babka, rollsBag } from './shapes_stock.js';

export default {
  id: 'bakery', W: 8.8, D: 9, H: 3.5,
  floor: ['#d8c6a4', 14, 5], wall: '#f6e4c0', back: '#a85a3a', backK: 23, wains: { h: 1.15, c: '#f4efe4', k: 11 }, ceil: '#f1e4ca', trim: '#7a4a2a', frame: '#5b3a22',
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: -0.3, z: 4.3, yaw: Math.PI * 1.17, pitch: -0.05 }],
  build(K, o) {
    const { S, COL, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2, wood = '#b07a45', dark = '#5b3a22';
    if (o.city) fill(K, 0.2, [1, 0.88, 0.68]);
    for (let z = 1.9; z < D - 0.6; z += 1.75) geo.box(-w, H - 0.2, z - 0.09, w, H, z + 0.09, dark, S.wood, { skip: 't', aoB: 0.95 }); // קורות תקרה
    // ---- התנור, ולצידו קיר הלחמים עד הפינה
    K.back(-w + 1.6, () => { oven(K); boule(K, -0.72, 1.12, -1.12, 0.12, CRUST[1]); boule(K, 0.76, 1.12, -1.12, 0.13, CRUST[0]); });
    const x0 = -w + 3.15, x1 = w - 0.2, L = x1 - x0, hs = 2.25, st = (hs - 0.22) / 4;
    K.back((x0 + x1) / 2, () => {
      K.shelf(L, ['bread', 'pastry', null, null], { h: hs, n: 4, d: 0.5, c: wood, led: '#ffc878', price: '#fff1d0' });
      const n = Math.min(o.city ? 17 : 14, Math.floor(L / 0.36)), sx = (L - 0.3) / n;
      for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const x = -L / 2 + 0.15 + sx * (i + 0.5), y = 0.16 + st * (j + 2), c = CRUST[(i * 3 + j) % 4]; if (Math.abs(((x + L / 2) % 2.2)) < 0.02) continue; if ((Math.floor(i / 3) + j) % 2) geo.ball(x, y, -0.27, 0.15, c, S.plain, { seg: 7, rings: 2, half: true, sx: 1.02, sz: 1.35, sy: 1.05 }); else boule(K, x, y, -0.29, 0.165, c, 2); }
      brand(K, o.logo, hs + 0.24, Math.min(0.68, H - hs - 0.5), Math.min(L - 0.3, 3.7), { c: '#3a2416', e: 0.85, z: -0.42 }); strip(K, 0, -0.95, 1.4, 0.5, [1, 0.8, 0.5], L * 0.7, 0);
    });
    // ---- דלפק וויטרינה; בחדר רחב — ויטרינה שנייה
    const cz = D - 2.75;
    K.at(-1.85, cz, 0, () => { K.display(3.1, ['pastry', 'pastry'], { c: '#f1e7d2', sc: 0.95 }); basket(K, -1.28, 1.29, 0.08, 0.24, 0.17); for (const [x, z] of [[-1.38, 0.02], [-1.2, 0.02], [-1.28, 0.16]]) geo.ball(x, 1.42, z, 0.09, CRUST[2], S.plain, { seg: 6, rings: 2, half: true }); for (const [x, c] of [[0.72, '#7a3f1e'], [1.24, '#f4ead4']]) { geo.cyl(x, 1.29, 0.08, 0.06, 0.1, '#eef1f2', S.gloss, { seg: 8, r2: 0.03, caps: '' }); geo.cyl(x, 1.39, 0.08, 0.2, 0.02, '#eef1f2', S.gloss, { seg: 11 }); geo.cyl(x, 1.41, 0.08, 0.165, 0.11, c, S.plain, { seg: 11, top: shade(c, 1.2) }); for (let i = 0; i < 5; i++) geo.ball(x + Math.cos(i * 1.257) * 0.11, 1.52, 0.08 + Math.sin(i * 1.257) * 0.11, 0.025, '#c8281e', S.gloss, { seg: 4, rings: 2 }); } });
    K.at(0.65, cz, 0, () => { K.counter(1.8, { d: 0.75, h: 1.1, c: wood, accent: COL.brass, till: 0.2, wx: 0 }); for (let i = 0; i < 5; i++) geo.box(-0.84 + i * 0.35, 0.36, -0.392, -0.56 + i * 0.35, 1.0, -0.375, i % 2 ? '#c08a50' : '#a06c3a', S.wood, { skip: 'k' }); challah(K, -0.52, 1.155, -0.05, 0.42); });
    // מה שבתפריט ונמצא רק כאן: מגש רוגלך, מגש בורקס ועוגת שמרים על הוויטרינה, שקית לחמניות על הדלפק
    K.at(-1.85, cz, 0, () => { rugelach(K, -0.7, 1.29, 0.02); burekas(K, -0.19, 1.29, 0.02); babka(K, 0.32, 1.29, 0.02, 0.32); }); K.at(0.65, cz, 0, () => rollsBag(K, 0.68, 1.155, -0.1));
    if (W > 10) K.at(3.35, cz, 0, () => K.display(2.6, ['pastry', 'bread'], { c: '#f1e7d2', sc: 0.95 }));
    // ---- סלי הבאגטים על מדרגת עץ (מימין במסך)
    K.at(-w + 2.05, 3.55, 0, () => { geo.box(-0.85, 0, -0.1, 0.75, 0.26, 0.62, wood, S.wood); baguettes(K, -0.42, 0.26, 0.26, 0.3, 0.42, 6); baguettes(K, 0.36, 0.26, 0.26, 0.3, 0.42, 6, { c: '#8f6230' }); basket(K, -0.02, 0, -0.42, 0.33, 0.32); for (const [x, z, r] of [[-0.14, -0.5, 0.12], [0.13, -0.52, 0.12], [0.0, -0.3, 0.13], [0.02, -0.43, 0.13]]) geo.ball(x, 0.25 + (r > 0.12 ? 0.05 : 0), z, r, CRUST[r > 0.12 ? 2 : 0], S.plain, { seg: 7, rings: 2, half: true }); K.solid(-0.86, -0.72, 0.76, 0.62, 0.8); });
    // ---- שולחן החלות עם מפה (משמאל במסך)
    if (o.city) plaque(K, 'bk_hala', 330, 92, '#7a2a1c', '#ffe9b8', 'חלות לשבת', { rim: '#e8b45a' });
    K.at(w - 1.95, 3.75, 0, () => {
      const a = 0.98, b = 0.55, h = 0.8; geo.box(-a, 0, -b, a, h - 0.03, b, dark, S.wood); geo.box(-a - 0.05, h - 0.3, -b - 0.05, a + 0.05, h, b + 0.05, '#f7f1e2', S.fabric, { aoB: 0.85 }); for (let i = 0; i < 6; i++) { const x = -a + 0.12 + i * 0.35; geo.box(x - 0.05, h - 0.3, -b - 0.054, x + 0.05, h + 0.003, b + 0.054, '#c8392b', S.fabric, { skip: 'lrb' }); }
      for (let i = 0; i < 6; i++) challah(K, -0.64 + (i % 3) * 0.64, h + 0.003, -0.3 + Math.floor(i / 3) * 0.32, 0.56, i % 2 ? '#c47a34' : '#a85c22'); geo.box(-0.9, h, 0.2, 0.9, h + 0.2, 0.5, wood, S.wood); for (let i = 0; i < 5; i++) boule(K, -0.72 + i * 0.36, h + 0.2, 0.34, 0.16, CRUST[i % 4]);
      if (o.city) for (const s of [0, Math.PI]) K.at(0, 0.5, s, () => { geo.box(-0.52, h + 0.52, -0.02, 0.52, h + 0.84, 0, dark, S.wood, { skip: 'k' }); K.sign('bk_hala', 0, h + 0.54, -0.025, 1.0, 0.279, 0.5); }); else for (const x of [-0.45, 0.45]) tag(K, x, h + 0.14, -0.5);
      if (o.city) for (const s of [-1, 1]) geo.box(s * 0.46 - 0.012, h, 0.49, s * 0.46 + 0.012, h + 0.54, 0.51, dark, S.wood);
      K.solid(-a - 0.05, -b - 0.05, a + 0.05, b + 0.05, h); K.light(0, -0.5, 1.4, 0.4, [1, 0.85, 0.58]);
    });
    // ---- הקיר הימני (במסך): מדף לחמים ועגלת מגשים חמים
    K.left(2.9, () => K.shelf(2.4, ['bread', 'bread', 'pastry', 'bread'], { h: 2.05, n: 4, d: 0.42, c: wood, led: '#ffc878' }));
    K.left(5.0, () => { K.shelf(1.15, ['pastry', 'bread', 'pastry', 'pastry', 'bread', 'pastry'], { h: 1.95, n: 6, d: 0.55, c: '#c3c9ce', k: S.metal, backC: '#8a939b', price: 0, sc: 0.75 }); for (const s of [-1, 1]) for (const z of [-0.5, -0.08]) geo.ball(s * 0.5, 0.05, z, 0.05, '#17191c', S.gloss, { seg: 5, rings: 3 }); });
    K.left(5.0, () => K.picture('pic0', 2.55, 1.0, 0.7));
    // ---- הקיר השמאלי: לוח המחירים, וארון נמוך עם צנצנות, קפה וסלים
    const rz = o.city ? 2.45 : 3.0;
    K.right(rz, () => { if (o.menu) { const mw = 1.85, mh = mw / K.labels.ratio(o.menu); geo.box(-mw / 2 - 0.08, 1.28, -0.07, mw / 2 + 0.08, 1.44 + mh, 0, wood, S.wood, { skip: 'k' }); K.sign(o.menu, 0, 1.36, -0.08, mw, mh, 0.6); } else K.picture('pic0', 2.05, 1.5, 1.05); });
    K.right(5.05, () => {
      K.shelf(2.3, ['jars', 'coffee'], { h: 1.02, n: 2, d: 0.42, c: wood, led: '#ffc878' }); for (const [x, k] of [[-0.75, 0], [0, 1], [0.75, 2]]) { basket(K, x, 1.05, -0.23, 0.23, 0.18, k === 1 ? '#8f6230' : '#a5763c'); for (let i = 0; i < 4; i++) geo.ball(x - 0.09 + (i % 2) * 0.18, 1.18, -0.31 + Math.floor(i / 2) * 0.16, 0.095, CRUST[(i + k) % 4], S.plain, { seg: 6, rings: 2, half: true }); }
      for (const s of [-1, 1]) { geo.rod([s * 0.62, 1.6, -0.05], [-s * 0.42, 2.44, -0.05], 0.02, '#c08a4a', S.wood, { seg: 4 }); geo.rod([-s * 0.42, 2.44, -0.05], [-s * 0.72, 2.69, -0.05], 0.09, '#d9a866', S.wood, { seg: 5 }); } // שני מרדים מוצלבים
    });
    // ---- שקי הקמח בפינה שליד הדלפק
    if (o.city) plaque(K, 'bk_flour', 120, 116, '#efe6d2', '#7a3a1c', 'קמח', { rim: '#7a3a1c', k: 0.5, lw: 5 });
    const fz = W > 10 ? 6.6 : cz - 0.1, fx = w - 0.55; for (const [x, y, z, s] of [[0, 0, 0, 1.15], [-0.6, 0, 0.02, 1.15], [-1.2, 0, 0.06, 1.0], [-0.3, 0, -0.5, 0.95]]) flour(K, fx + x, y, fz + z, s, o.city ? 'bk_flour' : null); K.solid(fx - 1.45, fz - 0.72, fx + 0.3, fz + 0.3, 0.8);
    K.light(0.65, cz - 0.7, 1.8, 0.6, [1, 0.84, 0.6]); for (const x of [-3.3, -2.05, -0.8]) K.pendant(x, cz - 0.35, H - 1.05, { style: 'cone', color: '#b5502f', r: 0.22, lr: 1.7, i: 0.8 });
    for (const x of [-w + 2.05, w - 1.95]) K.pendant(x, 3.4, H - 0.95, { style: 'dome', color: dark, r: 0.3, lr: 2.2, i: 0.75 });
    K.person(0.55, cz - 1.25, { yaw: Math.PI, kind: 'queue', act: 'wait' }); K.person(-w + 1.35, 5.0, { yaw: -Math.PI / 2, act: 'browse' }); K.person(w - 2.35, 2.62, { yaw: Math.PI, act: 'browse' }); K.person(w - 1.7, 2.7, { yaw: Math.PI, kind: 'kid', role: 'kid', act: 'browse' });
  },
};
