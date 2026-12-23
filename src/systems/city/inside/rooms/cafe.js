// בית קפה: לבנים מסוידות, קיר לוחות עץ, תקרה כהה, מכונת אספרסו גדולה עם מגדל נחושת, לוח גיר ענק, שולחנות עגולים ועציצים תלויים.
import { row } from '../goods.js';
import { text } from '../labels.js';
import { bottle3, stool, strip } from './food_parts.js';
import { takeBox, goCup, tumbler } from './shapes_stock.js';
row('cakes', (g, w, h, r) => {
  const C = [['#f7ecd0', '#d8332a', '#e8c48a'], ['#4a2413', '#f7ecd0', '#6b3517'], ['#f2c230', '#fffaf0', '#d9a35a'], ['#fffaf0', '#7a4f9e', '#d9a35a'], ['#8a4a22', '#f0e0c0', '#5d2f17']];
  for (let i = 0; i < 5; i++) {
    const x = i * 102 + 6, ww = 88, [c, t, b] = C[i];
    g.fillStyle = '#c9ced3'; g.fillRect(x + ww / 2 - 5, h - 16, 10, 14); g.beginPath(); g.ellipse(x + ww / 2, h - 3, 20, 4, 0, 0, 7); g.fill(); g.fillStyle = '#f4f7f8'; g.beginPath(); g.ellipse(x + ww / 2, h - 17, ww / 2 + 2, 5, 0, 0, 7); g.fill();
    g.fillStyle = b; g.fillRect(x + 5, h - 52, ww - 10, 33); g.fillStyle = c; g.fillRect(x + 5, h - 60, ww - 10, 20); g.fillRect(x + 5, h - 34, ww - 10, 5);
    for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(x + 13 + k * 12.5, h - 40, 6, 5 + r() * 7, 0, 0, 7); g.fill(); }
    g.beginPath(); g.ellipse(x + ww / 2, h - 60, ww / 2 - 5, 7, 0, 0, 7); g.fill(); g.fillStyle = t; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(x + 14 + k * 12, h - 64 - (k % 2) * 3, 5, 0, 7); g.fill(); }
    const q = g.createLinearGradient(x, 0, x + ww, 0); q.addColorStop(0, 'rgba(255,255,255,.2)'); q.addColorStop(0.5, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = q; g.fillRect(x + 5, h - 60, ww - 10, 41);
  }
});
export default {
  id: 'cafe', W: 9.2, D: 9.6, H: 3.6,
  floor: ['#b98a5a', 10], wall: '#eadac2', wallK: 23, back: '#9a663c', backK: 26, ceil: '#5a4c42', trim: '#2f241c', frame: '#1f2a28',
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: -0.9, z: 6.2, yaw: Math.PI * 0.8, pitch: -0.04 }],
  build(K, o) {
    const { S, COL, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2, wood = '#a8703f', teal = '#2c5a52', cop = '#c8743a';
    // ---- הדלפק: אריחים לבנים ומשטח עץ, ויטרינת עוגות ומכונת הקפה
    const cz = D - 2.35;
    K.at(1.0, cz, 0, () => { K.counter(3.7, { d: 0.85, c: '#efe8da', k: S.tile, top: wood, topK: S.wood, till: -0.35, wx: -0.4, led: '#ffcf8a' }); const q = K.labels.ratio(o.logo); K.sign(o.logo, 0, 0.36, -0.44, 2.3, 2.3 / q, 0.45); });
    K.at(-2.0, cz, 0, () => K.display(2.1, ['cakes', 'pastry'], { c: teal, k: S.gloss, sc: 1, h: 1.35, d: 0.85, top: wood }));
    // על הוויטרינה: קופסאות מאפים, אספרסו לדרך, קפה קר וכוסות תרמיות (התפריט)
    K.at(-2.0, cz, 0, () => { const y = 1.39; takeBox(K, -0.76, y, 0.02, 0.34, 0.11, 0.26, '#e9a9b6', '#fff4ee', '#8a4a22'); takeBox(K, -0.76, y + 0.11, 0.02, 0.32, 0.11, 0.25, teal, '#f7ecd4', '#c67f33'); for (let i = 0; i < 4; i++) goCup(K, -0.42 + i * 0.1, y, -0.12 + (i % 2) * 0.1, '#f7f3ea', cop); for (let i = 0; i < 3; i++) goCup(K, 0.12 + i * 0.12, y, -0.1 + (i % 2) * 0.1, ['#c69a6c', '#a87444', '#d9b48a'][i], null, { s: 1.3, lid: '#eef4f6', straw: '#2c8a5a' }); [teal, '#c8392b', '#e0a83a', '#2b2f36'].forEach((c, i) => tumbler(K, 0.52 + i * 0.12, y, -0.1 + (i % 2) * 0.09, c, 0.24)); });
    // מכונת האספרסו: גוף כרום עם לוחות אדומים, ידיות, כוסות למעלה; לצידה מגדל נחושת ושתי מטחנות
    K.at(2.0, cz, 0, () => {
      const y = 1.07, r = '#b3261e';
      geo.box(-0.62, y + 0.06, -0.2, 0.62, y + 0.2, 0.34, '#3a3f44', S.metal); geo.box(-0.62, y + 0.2, 0.02, 0.62, y + 0.5, 0.36, COL.chrome, S.chrome); geo.box(-0.62, y + 0.42, -0.24, 0.62, y + 0.66, 0.36, r, S.gloss); geo.box(-0.62, y + 0.5, -0.246, 0.62, y + 0.56, -0.24, COL.chrome, S.chrome, { skip: 'k' });
      for (const s of [-1, 1]) geo.box(s * 0.65 - 0.035, y, -0.26, s * 0.65 + 0.035, y + 0.7, 0.38, COL.chrome, S.chrome);
      for (const x of [-0.36, 0, 0.36]) { geo.cyl(x, y + 0.33, -0.12, 0.06, 0.09, COL.chrome, S.chrome, { seg: 7, caps: 'b' }); geo.rod([x, y + 0.36, -0.14], [x, y + 0.33, -0.4], 0.02, COL.black, S.gloss, { seg: 4 }); }
      for (let i = 0; i < 6; i++) geo.cyl(-0.5 + i * 0.2, y + 0.66, 0.0 + (i % 2) * 0.12, 0.055, 0.1, i % 3 ? '#f7f3ea' : teal, S.gloss, { seg: 7, r2: 0.07 });
      geo.box(-0.12, y + 0.2, -0.17, -0.04, y + 0.28, -0.09, '#f7f3ea', S.gloss);
    });
    K.at(0.98, cz + 0.05, 0, () => { const y = 1.07; geo.cyl(0, y, 0, 0.21, 0.08, '#8a5a2a', S.metal, { seg: 12 }); geo.cyl(0, y + 0.08, 0, 0.185, 0.5, cop, S.metal, { seg: 12, caps: '' }); for (const t of [0.12, 0.5]) geo.cyl(0, y + t, 0, 0.2, 0.045, '#e0b04a', S.metal, { seg: 12, caps: '' }); geo.ball(0, y + 0.58, 0, 0.19, cop, S.metal, { seg: 10, rings: 4, half: true }); geo.ball(0, y + 0.82, 0, 0.055, '#e0b04a', S.metal, { seg: 6, rings: 4 }); geo.rod([0, y + 0.3, -0.18], [0, y + 0.27, -0.36], 0.022, COL.black, S.gloss, { seg: 4 }); });
    // ---- הקיר האחורי: לוח גיר ענק, שני מדפים עם כוסות וקפה, פסי אור
    K.label('cafe_board', 500, 300, (g, a, b) => {
      g.fillStyle = '#20302b'; g.fillRect(0, 0, a, b); g.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 9; i++) g.fillRect((i * 97) % a, (i * 53) % b, 150, 24);
      g.strokeStyle = '#b07a45'; g.lineWidth = 14; g.strokeRect(7, 7, a - 14, b - 14); text(g, 'היום בקפה', a / 2 + 60, 50, 320, 54, '#ffe08a', 'center', 800); g.fillStyle = '#e9e4d6'; g.fillRect(170, 82, 300, 3);
      const it = o.items.slice(0, 4); it.forEach((q, i) => { text(g, q[0], a - 34, 112 + i * 46, 230, 36, '#f7f3e6', 'right', 600); text(g, '₪' + q[1], 160, 112 + i * 46, 80, 38, '#ffb27a', 'left', 800); });
      g.strokeStyle = '#f7f3e6'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(36, 150); g.lineTo(44, 212); g.quadraticCurveTo(78, 236, 112, 212); g.lineTo(120, 150); g.closePath(); g.stroke(); g.beginPath(); g.arc(124, 178, 17, -1.4, 1.5); g.stroke(); g.beginPath(); g.moveTo(24, 246); g.lineTo(132, 246); g.stroke();
      g.strokeStyle = '#ffb27a'; for (const x of [58, 78, 98]) { g.beginPath(); g.moveTo(x, 132); g.quadraticCurveTo(x + 14, 114, x, 100); g.quadraticCurveTo(x - 12, 86, x + 2, 70); g.stroke(); }
    });
    K.back(1.9, () => { geo.box(-1.42, 1.86, -0.07, 1.42, H - 0.16, 0, '#6b4426', S.wood); K.sign('cafe_board', 0, 1.9, -0.08, 2.75, 1.65 * Math.min(1, (H - 2.1) / 1.65), 0.5); K.light(0, -0.5, 1.3, 0.5); });
    K.back(-1.6, () => {
      for (const [y, g] of [[1.5, 'mugs'], [2.02, 'coffee'], [2.54, 'jars']]) { geo.box(-1.75, y - 0.05, -0.34, 1.75, y, 0, wood, S.wood); K.row(g, -1.7, 1.7, y, -0.26, { sc: 1 }); K.led(-1.7, y - 0.075, -0.26, 1.7, '#ffcf8a', 0.8); }
      for (const x of [-1.6, 0, 1.6]) geo.box(x - 0.02, 1.1, -0.05, x + 0.02, 3.0, 0, COL.black, S.metal);
      geo.box(-1.75, 0, -0.5, 1.75, 0.9, 0, teal, S.wood); geo.box(-1.78, 0.9, -0.53, 1.78, 0.95, 0, wood, S.wood); K.solid(-1.75, -0.5, 1.75, 0.05, 0.9); strip(K, 0, -0.5, 1.2, 0.55, null, 3, 0);
    });
    // ---- שולחנות עגולים
    const Ch = { chair: '#9a6236', c: '#f1ece0', r: 0.44 };
    const zs = []; for (let z = 3.0; z < cz - 1.7; z += 2.15) zs.push(z);
    zs.forEach((z, i) => { K.at(-w + 1.45, z + 0.25, 0, () => K.cafeTable({ ...Ch, n: i ? 3 : 4, rot: i ? 0.5 : 0.8, foodC: '#b8702f' })); if (i < 1) K.at(w - 1.75, z, 0, () => K.cafeTable({ ...Ch, n: 3, rot: 2.6, foodC: '#4a2413' })); });
    // פינת ספה ושולחן נמוך על שטיח
    K.at(w - 1.6, 5.25, 0, () => K.rug(-1.35, -1.2, 1.4, 1.2, '#7a2f22', '#9c4630'));
    K.right(5.3, () => K.sofa(1.9, '#b0622c', { k: S.gloss }), 0.5);
    K.at(w - 1.95, 5.3, 0, () => { geo.cyl(0, 0.38, 0, 0.38, 0.05, wood, S.wood, { seg: 12 }); geo.cyl(0, 0, 0, 0.2, 0.38, COL.dark, S.metal, { seg: 7, r2: 0.05, caps: '' }); geo.cyl(0.08, 0.43, 0, 0.05, 0.08, '#f7f3ea', S.gloss, { seg: 7 }); geo.box(-0.26, 0.43, -0.16, -0.04, 0.46, 0.1, '#1f4d7a', S.plain); K.solid(-0.32, -0.32, 0.32, 0.32, 0.4); });
    // השלט העגול של הכוס על הלבנים, ומדף צמחים
    K.label('cafe_cup', 244, 244, (g, a) => { g.fillStyle = '#c8743a'; g.beginPath(); g.arc(a / 2, a / 2, a / 2 - 1, 0, 7); g.fill(); g.fillStyle = '#f7ecd4'; g.beginPath(); g.arc(a / 2, a / 2, a / 2 - 15, 0, 7); g.fill(); g.fillStyle = '#3b2015'; g.beginPath(); g.moveTo(58, 112); g.lineTo(168, 112); g.quadraticCurveTo(166, 180, 134, 184); g.lineTo(92, 184); g.quadraticCurveTo(60, 180, 58, 112); g.fill(); g.lineWidth = 13; g.strokeStyle = '#3b2015'; g.beginPath(); g.arc(172, 138, 20, -1.5, 1.7); g.stroke(); g.fillRect(48, 192, 132, 11); g.strokeStyle = '#c8743a'; g.lineWidth = 10; g.lineCap = 'round'; for (const x of [88, 113, 138]) { g.beginPath(); g.moveTo(x, 98); g.quadraticCurveTo(x + 15, 82, x, 68); g.quadraticCurveTo(x - 12, 56, x + 3, 44); g.stroke(); } });
    K.left(6.05, () => { K.sign('cafe_cup', 0, 1.5, -0.05, 1.6, 1.6, 0.5); K.light(0, -0.5, 1.2, 0.45); }); K.right(5.3, () => K.picture('pic2', 2.0, 1.5, 1.05));
    K.left(3.0, () => { geo.box(-0.8, 2.0, -0.3, 0.8, 2.05, 0, wood, S.wood); for (const x of [-0.5, 0.05, 0.55]) { geo.cyl(x, 2.05, -0.15, 0.1, 0.17, '#c8683a', S.gloss, { seg: 7, r2: 0.13 }); K.leafCard('leaf', x, 2.12, -0.15, 0.5, 0.48, x * 3); } });
    // עציצים תלויים ועציצי רצפה
    for (const [x, z, y] of [[-1.15, 4.6, 2.35], [1.3, 3.4, 2.5], [w - 0.7, 7.3, 2.3], [-w + 0.6, 7.6, 2.4]]) { geo.cyl(x, y, z, 0.1, 0.2, '#e9e0cc', S.gloss, { seg: 8, r2: 0.17, caps: 'tb', top: '#3a2a1c' }); for (let i = 0; i < 3; i++) K.at(x, z, i * 1.05, () => { K.card('palm', 0, y - 0.32, 0, 1.0, 0.92, { tint: '#d8ecc4' }); K.at(0, 0, Math.PI, () => K.card('palm', 0, y - 0.32, 0, 1.0, 0.92, { tint: '#d8ecc4' })); }); for (const s of [-1, 1]) geo.rod([x + s * 0.15, y + 0.2, z], [x, y + 0.75, z], 0.008, '#d9c9a0', S.plain, { seg: 3 }); geo.rod([x, y + 0.75, z], [x, H, z], 0.008, '#d9c9a0', S.plain, { seg: 3 }); }
    K.at(-w + 0.55, 1.35, 0, () => K.plant({ kind: 'palm', s: 1.2, pot: '#e9e0cc' })); K.at(w - 0.6, 7.2, 0, () => K.plant({ kind: 'bush', s: 1.1, pot: teal }));
    // בר לאורך החלון עם שרפרפים גבוהים
    for (const s of [-1, 1]) { const a = s * 1.35, b = s * (w - 0.95); geo.box(a, 1.0, 0.22, b, 1.05, 0.62, wood, S.wood); for (const x of [a + s * 0.1, b - s * 0.1]) geo.box(x - 0.03, 0, 0.3, x + 0.03, 1.0, 0.36, COL.black, S.metal); K.solid(Math.min(a, b), 0.2, Math.max(a, b), 0.62, 1); for (const t of [0.28, 0.75]) stool(K, a + (b - a) * t, 0.88, 0, '#9a6236', { h: 0.76 }); }
    // שקי קפה
    for (const [x, z, h] of [[-w + 0.65, D - 2.6, 0.55], [-w + 0.6, D - 3.15, 0.45]]) { geo.cyl(x, 0, z, 0.27, h, '#b99a68', S.fabric, { seg: 9, r2: 0.24, top: '#3b2015' }); geo.torus(x, h, z, 0.23, 0.045, '#cdb07c', S.fabric, { seg: 9, tube: 4 }); } K.solid(-w + 0.3, D - 3.4, -w + 0.95, D - 2.3, 0.6);
    bottle3(K, -0.55, 1.07, cz - 0.1, '#c98a2a', '#f7ecd4', 0.9); bottle3(K, -0.42, 1.07, cz - 0.05, '#7a2f22', '#f7ecd4', 0.9);
    // קורות ומנורות
    for (let z = 2.2; z < D - 0.5; z += 2.4) geo.box(-w, H - 0.16, z - 0.08, w, H, z + 0.08, '#33291f', S.wood, { skip: 'tlr' });
    for (const x of [1.0, 2.3]) K.light(x, cz - 0.3, 1.6, 0.8); for (const x of [-3.3, -2.0, -0.7]) K.pendant(x, cz - 0.15, 2.45, { style: 'cone', color: cop, r: 0.2, lr: 1.6, i: 0.8 });
    const globe = (x, z) => { geo.rod([x, 2.5, z], [x, H, z], 0.012, COL.black, S.plain, { seg: 3 }); geo.ball(x, 2.3, z, 0.17, '#ffc26a', S.glow, { seg: 9, rings: 6, e: 130 }); geo.cyl(x, 2.42, z, 0.1, 0.1, '#c79a45', S.metal, { seg: 8, r2: 0.03 }); K.light(x, z, 2.0, 0.95, [1, 0.82, 0.58], 0.2, 0.2); };
    for (const z of zs) globe(-w + 1.45, z + 0.25); globe(w - 1.75, zs[0]); K.pendant(w - 1.9, 5.3, 2.35, { style: 'dome', color: teal, r: 0.32, lr: 1.9, i: 0.95 });
    K.light(0, 4, 2.2, 0.35); K.person(0.4, cz - 1.15, { yaw: Math.PI, kind: 'queue', act: 'wait' });
  },
};
