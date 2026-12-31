// מלון המפרש מבפנים: קומה 24 (מסדרון, החדר, חדר הרחצה) וקומה 33 (המסעדה והמטבח הפתוח). ‏r4-inside-towers.
// מהמשחק הקודם: לינה 120 ₪ (074v_places.js PLC_PRICE.night) — ישנים עד 07:00. גג התצפית — hotel.deck.js.
import { m } from './kit_mat.js';
import { ROOF } from './hotel.deck.js';
import { HOTEL } from './hotel_plan.js';

// לצילומים שבתפריט המעלית: הנוף מהגג אל העיר, והמלון מכיוון הגשר
const ROOFTOP = { x: ROOF.x + 9, y: ROOF.y + 2.6, z: ROOF.z + 4, lx: ROOF.x + 200, ly: ROOF.y - 40, lz: ROOF.z - 30, fov: 58 }, FROMSEA = { x: HOTEL.I[0] + 150, y: 26, z: HOTEL.Z + 120, lx: HOTEL.I[0], ly: 62, lz: HOTEL.Z, fov: 58 };
const TEAL = '#1e8c96', SAND = '#e8ddc6', BRASS = m('metal', '#c9a45a', { gloss: 0.8 }), WHITE = m('flat', '#f4f1e8'), LEAF = m('flat', '#4e8f4a');
const PRICE = 120;
const MENU = [['דג הים בתנור, תפוחי אדמה ורוזמרין', 48, '#d9a45a'], ['מרק היום — עגבניות וכוסמת', 22, '#c8502d'], ['סלט הבית', 18, '#5f9a4a'], ['לימונדה עם נענע', 9, '#f0e08a']];

const liftDoors = (K, up) => {
  for (const [x, u, t] of [[-1.4, 5.4, 'למטה · לובי'], [1.4, 2.6, up]]) {
    const w = K.wall('s', u, 0.05);
    K.box(w, 1.9, 2.35, 0.1, BRASS); for (const s of [-1, 1]) K.put(w, 0, 0, 0, (g) => g.box(s * 0.43, 0.04, -0.07, 0.83, 2.2, 0.03, m('metal', '#dfe5e6', { gloss: 0.9 })));
    K.sign({ text: t, x, z: -0.09, y: 2.52, w: 1.7, h: 0.26, yaw: 0, bg: '#17606b', fg: '#ffe6a6' });
  }
};
const numDoor = (K, side, u, n) => { const w = K.wall(side, u, 0.04); K.box(w, 1.12, 2.2, 0.07, m('veneer', '#8a5a33')); K.put(w, 0, 0, 0, (g) => { g.box(0, 0.03, -0.045, 0.94, 2.06, 0.02, m('veneer', '#a9774a')); g.box(0.36, 1.0, -0.075, 0.13, 0.03, 0.04, BRASS); g.box(-0.62, 1.5, -0.02, 0.02, 0.02, 0.02, BRASS); }); const f = K.pt(w, 0, -0.07); K.sign({ text: String(n), x: f.x, z: f.z, y: 1.62, w: 0.42, h: 0.2, yaw: w.yaw, bg: '#17606b', fg: '#fff' }); };

// תמונות המסדרון: הים בארבע שעות, ובכל אחת מפרשית אחרת
const sailPic = (i) => (g, w, h) => {
  const [a, b, sea, sail] = [['#f7c98a', '#fdeccb', '#3d8fa6', '#ffffff'], ['#6fb4e0', '#dff1fa', '#1f7f9f', '#e86a4a'], ['#5a4a86', '#f2a07a', '#2b4f7a', '#ffe2a6'], ['#1b2a55', '#3f5a8f', '#17335a', '#cfe0f5']][i], q = g.createLinearGradient(0, 0, 0, h * 0.62); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, w, h);
  g.fillStyle = i === 3 ? '#f4f1e0' : '#fff2c4'; g.beginPath(); g.arc(w * (0.22 + i * 0.17), h * (i === 2 ? 0.5 : 0.24), h * 0.08, 0, 7); g.fill(); g.fillStyle = sea; g.fillRect(0, h * 0.58, w, h * 0.42); g.fillStyle = 'rgba(255,255,255,.3)'; for (let k = 0; k < 26; k++) g.fillRect((k * 83) % w, h * (0.61 + ((k * 7) % 19) * 0.02), w * 0.06, 2);
  const x = w * [0.62, 0.4, 0.3, 0.55][i], y = h * 0.74, r = h * [0.42, 0.5, 0.36, 0.44][i]; g.fillStyle = sail; g.beginPath(); g.moveTo(x, y - r * 1.15); g.quadraticCurveTo(x + r * 0.75, y - r * 0.5, x + r * 0.62, y - r * 0.1); g.lineTo(x, y - r * 0.1); g.fill(); g.globalAlpha = 0.8; g.beginPath(); g.moveTo(x - r * 0.05, y - r); g.lineTo(x - r * 0.45, y - r * 0.1); g.lineTo(x - r * 0.05, y - r * 0.1); g.fill(); g.globalAlpha = 1; g.fillStyle = '#6d4527'; g.beginPath(); g.moveTo(x - r * 0.62, y - r * 0.05); g.lineTo(x + r * 0.72, y - r * 0.05); g.lineTo(x + r * 0.48, y + r * 0.16); g.lineTo(x - r * 0.42, y + r * 0.16); g.fill();
};
export default {
  id: 'hotel', style: 'lobby',
  storeys: [
    { id: 'f24', name: 'קומה 24', y: 0, h: 3, horizon: 10, rooms: [
      { id: 'lifts', name: 'מבואת המעליות · קומה 24', r: [-4, -5, 4, 0], lamps: 'spot', wall: m('plaster', '#f3ecdd'), dado: m('veneer', '#a9774a'), dadoH: 1.1 },
      { id: 'corridor', name: 'המסדרון', r: [-14, -7.6, 14, -5], lamps: 'spot', lampStep: 3.2, floor: m('carpet', '#2f7f88'), wall: m('plaster', '#efe4cf'), dado: m('panel', '#d8c6a2'), dadoH: 1, windows: [{ side: 'w', n: 1 }, { side: 'e', n: 1 }] },
      { id: 'suite', name: 'חדר 2407', r: [-5, -17, 6, -7.6], h: 3, lamps: [{ x: 0.5, z: -12.6, w: 0.9, d: 0.9, y: 2.55, round: true, power: 1.25, range: 9 }, { x: -4.5, z: -11.9, w: 0.3, d: 0.3, y: 0.95, round: true, power: 0.5, range: 3.5 }, { x: -4.5, z: -14.9, w: 0.3, d: 0.3, y: 0.95, round: true, power: 0.5, range: 3.5 }, { x: 3.4, z: -9.4, w: 0.5, d: 0.5, power: 0.7, range: 6 }], floor: m('wood', '#c79a66'), wall: m('plaster', '#f1e9d8'), walls: { w: m('fabric', '#2f8e99') }, ceil: m('plaster', '#fbf8f0'), windows: [{ side: 'n', a: 1.4, b: 9.6, y0: 0.15, y1: 2.75 }], light: 0.95 },
      { id: 'bath', name: 'חדר הרחצה', r: [6, -13, 10, -8.6], style: 'tiled', floor: m('tile', '#dfe9e8'), wall: m('tile', '#cfe6e6') },
    ], doors: [
      { at: [0, -5], w: 4, h: 2.6, kind: 'open' }, { at: [0.5, -7.6], w: 1.1, sign: '2407', color: '#a9774a' }, { at: [6, -10.8], w: 0.9, color: '#e8e2d4' },
    ] },
    { id: 'f33', name: 'קומה 33', y: 4.4, h: 4, horizon: 10, rooms: [
      { id: 'rlift', name: 'מבואת המסעדה', r: [-4, -5, 4, 0], lamps: 'spot', floor: m('marble', '#e9e2d4') },
      { id: 'restaurant', name: 'מסעדת המפרש', r: [-13, -20, 13, -5], h: 4, lamps: [{ x: -9.5, z: -17.4, w: 0.4, d: 0.4, y: 2.5, round: true, power: 0.85, range: 7 }, { x: -4.8, z: -17.6, w: 0.4, d: 0.4, y: 2.7, round: true, power: 0.85, range: 7 }, { x: 0, z: -17.4, w: 0.4, d: 0.4, y: 2.5, round: true, power: 0.85, range: 7 }, { x: 5, z: -17.6, w: 0.4, d: 0.4, y: 2.7, round: true, power: 0.85, range: 7 }, { x: 9.6, z: -17.4, w: 0.4, d: 0.4, y: 2.5, round: true, power: 0.85, range: 7 }, { x: -9.8, z: -12.4, w: 0.4, d: 0.4, y: 2.6, round: true, power: 0.85, range: 7 }, { x: -9.6, z: -8, w: 0.4, d: 0.4, y: 2.5, round: true, power: 0.85, range: 7 }, { x: 5.6, z: -12.6, w: 0.4, d: 0.4, y: 2.6, round: true, power: 0.85, range: 7 }, { x: 9.2, z: -8.4, w: 0.4, d: 0.4, y: 2.6, round: true, power: 0.85, range: 7 }, { x: -2.4, z: -11.6, w: 0.4, d: 0.4, y: 2.5, round: true, power: 0.85, range: 7 }, { x: 0, z: -7.2, w: 0.4, d: 0.4, round: true, power: 0.85, range: 7 }], floor: m('herring', '#b98556'), wall: m('plaster', '#f0e6d2'), walls: { s: m('slats', '#8a5a33') }, ceil: m('plaster', '#24566b'), windows: [{ side: 'n', a: 0.8, b: 25.2, y0: 0.2, y1: 3.5 }, { side: 'w', a: 1, b: 14, y0: 0.2, y1: 3.5 }], light: 0.95 },
      { id: 'kitchen', name: 'המטבח הפתוח', r: [13, -17, 21, -6], style: 'tiled', floor: m('tile', '#a9b8b6'), wall: m('tile', '#f3efe2'), dado: m('tile', '#2f8e99'), dadoH: 1.25, lamps: 'strip', glass: [{ side: 'w', a: 3, b: 9, y0: 1, y1: 2.6 }] },
    ], doors: [{ at: [0, -5], w: 4, h: 2.8, kind: 'open' }, { at: [13, -15.6], w: 1.1, kind: 'double', sign: 'צוות המטבח', color: '#7d8a8f' }] },
  ],
  anchors: { hotel_bed: { room: 'suite', at: [-1.9, -13.4], yaw: -Math.PI / 2 }, hotel_table: { room: 'restaurant', at: [0, -15.6], yaw: 0 } },
  furnish: {
    lifts(K) { liftDoors(K, 'למעלה · מסעדה וגג'); K.plant([-3.4, -4.4, 0], { s: 1.2 }); K.picture(K.wall('e', 2.5), { kind: 'sea', w: 1.6, h: 0.9 }); K.sofa([-3.45, -2.3, Math.PI / 2], { w: 1.9, color: TEAL, tex: 'fabric' }); K.table([3.4, -1.0, 0], { w: 0.7, round: true, h: 0.7 }); K.rug(0, -2.6, 4.6, 3, { color: '#d9c6a4', tex: 'carpet' }); },
    corridor(K) {
      [[2.2, 2401], [6.4, 2403], [20.6, 2411], [24.8, 2413]].forEach(([u, n]) => numDoor(K, 'n', u, n)); [[2.2, 2412], [6.4, 2410], [20.6, 2404], [24.8, 2402]].forEach(([u, n]) => numDoor(K, 's', u, n));
      [[4.3, 'n', 0], [17.6, 'n', 1], [4.3, 's', 2], [23, 's', 3], [9.2, 'n', 2], [8.6, 's', 1]].forEach(([u, side, i]) => K.picture(K.wall(side, u, 0.02), { w: 1.15, h: 0.78, y: 1.3, frame: '#a9774a', kind: 'sail' + i, draw: sailPic(i) }));
      for (const x of [-11.6, -7.6, 8, 12]) K.put([x, -7.5, Math.PI], 0, 0, 0, (g) => { g.cyl(0, 1.7, -0.1, 0.05, 0.11, 0.22, m('flat', '#ffe2a6', { glow: 1 }), 10); g.box(0, 1.66, -0.05, 0.05, 0.3, 0.1, BRASS); });
      // עגלת הסדרן: מגבות, מים, סבונים
      K.put([9.6, -7.05, Math.PI], 1.2, 0.55, 1.05, (g) => { g.box(0, 0.12, 0, 1.15, 0.05, 0.5, BRASS); g.box(0, 0.9, 0, 1.15, 0.04, 0.5, BRASS); for (const x of [-0.55, 0.55]) for (const z of [-0.22, 0.22]) g.rod([x, 0.05, z], [x, 1.02, z], 0.015, BRASS, 6); for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) g.box(-0.38 + i * 0.36, 0.17 + k * 0.1, 0, 0.32, 0.09, 0.36, k % 2 ? WHITE : m('fabric', '#8fc9d6')); for (let i = 0; i < 5; i++) g.cyl(-0.4 + i * 0.12, 0.94, 0.1, 0.035, 0.03, 0.2, m('flat', '#a9dbe6', { gloss: 0.5 }), 8); });
      K.plant([-13.4, -7, 0], { s: 1.1 }); K.plant([13.4, -5.6, 0], { s: 1.1 });
    },
    suite(K, R) {
      // המיטה הגדולה — גב מרופד, שמיכה וכריות
      K.put([-3.7, -13.4, Math.PI / 2], 2.1, 2.3, 0.6, (g) => {
        g.box(0, 0.08, 0, 2.05, 0.28, 2.2, m('veneer', '#7a5232')); g.box(0, 0.36, 0, 2.0, 0.22, 2.15, WHITE, { bev: 0.05 }); g.box(0, 0.42, -0.3, 2.06, 0.2, 1.55, m('fabric', '#dfe9e8'), { bev: 0.05 }); g.box(0, 0.63, -0.75, 2.08, 0.03, 0.55, m('fabric', TEAL), { bev: 0.01 });
        for (const x of [-0.5, 0.5]) { g.box(x, 0.58, 0.72, 0.75, 0.16, 0.42, WHITE, { bev: 0.06 }); g.box(x, 0.66, 0.5, 0.5, 0.3, 0.14, m('fabric', x < 0 ? '#c9a45a' : TEAL), { bev: 0.05 }); }
        for (let i = 0; i < 5; i++) g.box(-1.12 + i * 0.56, 0.3, 1.13, 0.54, 1.15, 0.12, m('fabric', '#e8ddc6'), { bev: 0.05 });
      });
      for (const z of [-11.9, -14.9]) K.put([-4.55, z, Math.PI / 2], 0.5, 0.45, 0.55, (g) => { g.box(0, 0, 0, 0.5, 0.52, 0.42, m('veneer', '#7a5232'), { front: m('drawers', '#9a6b42', { scale: 0.5 }) }); g.cyl(0, 0.52, 0, 0.09, 0.05, 0.16, BRASS, 10); g.cyl(0, 0.7, 0, 0.17, 0.12, 0.2, m('flat', '#ffe2a6', { glow: 1 }), 12); });
      K.rug(-0.6, -12.6, 5.6, 4.2, { color: '#e5d8bc', tex: 'carpet' });
      // פינת הישיבה מול הים
      K.sofa([3.6, -14.6, -Math.PI / 2 - 0.25], { w: 2, color: SAND, tex: 'fabric' }); K.table([2.0, -14.3, 0], { w: 0.85, round: true, h: 0.42, color: '#8a5a33' });
      K.put([2.0, -14.3, 0], 0, 0, 0, (g) => { g.cyl(0, 0.42, 0, 0.2, 0.24, 0.05, WHITE, 14); for (const [x, z, c] of [[-0.07, 0, '#d9502d'], [0.08, 0.04, '#e8b92b'], [0, -0.08, '#6fa344'], [0.02, 0.09, '#d9822b']]) g.ball(x, 0.5, z, 0.06, 0.06, 0.06, m('flat', c), 9, 7); });
      K.desk([3.5, -9.7, 0], { w: 1.5, pc: false, lamp: true, chair: '#2f8e99' });
      K.put(K.wall('s', 7.6, 0.33), 1.0, 0.6, 1.0, (g) => { g.box(0, 0, 0, 1.0, 1.0, 0.56, m('veneer', '#7a5232'), { front: m('veneer', '#a9774a') }); g.box(0, 1.0, 0, 1.04, 0.04, 0.6, m('marble', '#f1ece1')); g.box(-0.2, 1.04, 0, 0.26, 0.24, 0.2, m('metal', '#c9ced3', { gloss: 0.8 })); g.cyl(0.25, 1.04, 0, 0.05, 0.05, 0.12, WHITE, 10); g.cyl(0.38, 1.04, 0.05, 0.05, 0.05, 0.12, WHITE, 10); });
      K.shelf(K.wall('s', 9.6, 0.24), { kind: 'cabinet', w: 1.8, h: 2.2 }); K.picture(K.wall('w', 4.6), { kind: 'sea', w: 1.9, h: 0.8, y: 1.75 }); K.plant([5.3, -16.4, 0], { s: 1.5 });
      K.put([0.5, -12.6, 0], 0, 0, 0, (g) => { g.cyl(0, 2.55, 0, 0.45, 0.45, 0.16, m('flat', '#ffe8b8', { glow: 1 }), 20, { bottom: true }); g.cyl(0, 2.71, 0, 0.03, 0.03, 0.29, BRASS, 6); });
      // הווילון: שתי יריעות שנפתחות
      for (const [id, x] of [['curtL', -1.5], ['curtR', 2.5]]) K.prop(id, [x, -16.75, Math.PI], (g) => { for (let i = 0; i < 16; i++) g.box(-1.95 + i * 0.26, 0.05, (i % 2) * 0.07, 0.27, 2.75, 0.05, m('fabric', i % 2 ? '#e8ddc6' : '#d9c9a8')); });
      K.put([0.5, -16.75, 0], 0, 0, 0, (g) => g.rod([-4.6, 2.84, 0], [4.6, 2.84, 0], 0.025, BRASS, 8)); void R;
    },
    bath(K) { K.sink(K.wall('n', 2, 0.26), { w: 1.4 }); K.put([9.2, -9.8, -Math.PI / 2], 1.7, 0.85, 0.6, (g) => { g.box(0, 0, 0, 1.7, 0.58, 0.82, WHITE, { bev: 0.12 }); g.box(0, 0.575, 0, 1.45, 0.01, 0.58, m('flat', '#a9dbe6', { gloss: 0.7 })); g.rod([0.7, 0.58, 0.2], [0.7, 0.95, 0.2], 0.02, BRASS, 6); g.rod([0.7, 0.95, 0.2], [0.5, 0.92, 0.1], 0.02, BRASS, 6); }); K.put(K.wall('s', 3.2, 0.12), 0, 0, 0, (g) => { g.rod([-0.35, 1.3, 0], [0.35, 1.3, 0], 0.015, BRASS, 6); g.box(0, 0.75, 0, 0.5, 0.56, 0.05, m('fabric', '#8fc9d6')); }); K.plant([6.5, -12.5, 0], { s: 0.8 }); },
    rlift(K) {
      liftDoors(K, 'גג התצפית'); K.plant([-3.4, -0.9, 0], { s: 1.3 }); K.plant([3.4, -0.9, 0], { s: 1.3 });
      K.put([2.7, -4.2, Math.PI], 0.8, 0.5, 1.15, (g) => { g.box(0, 0, 0, 0.7, 1.05, 0.42, m('veneer', '#7a5232')); g.box(0, 1.05, -0.05, 0.8, 0.04, 0.55, m('veneer', '#a9774a')); g.box(0, 1.09, -0.05, 0.5, 0.02, 0.36, m('paper', '#ffffff')); });
      K.sign({ draw: (g, w, h) => { g.fillStyle = '#fbf6e6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b08a3a'; g.lineWidth = w * 0.02; g.strokeRect(w * 0.03, h * 0.025, w * 0.94, h * 0.95); g.fillStyle = '#17405a'; g.textAlign = 'center'; g.direction = 'rtl'; g.font = `900 ${h * 0.12}px Heebo, Arial`; g.fillText('תעודת כשרות', w / 2, h * 0.24); g.font = `700 ${h * 0.075}px Heebo, Arial`; ['מסעדת המפרש', 'כשרה למהדרין', 'דגים וחלבי', 'המשגיח במקום בכל שעות הפתיחה'].forEach((t, i) => g.fillText(t, w / 2, h * (0.42 + i * 0.13))); }, x: -3.9, z: -3.2, y: 1.2, w: 0.75, h: 1.0, yaw: Math.PI / 2 });
    },
    restaurant(K) {
      // שולחנות ערוכים מול החלון: מפה, צלחות, כוסות, אגרטל
      const set = (x, z, n, round) => {
        const t = K.table([x, z, 0], round ? { w: 1.35, round: true, chairs: n, chairColor: TEAL, color: '#f4f1e8' } : { w: 1.9, d: 0.95, chairs: n, chairColor: '#c9a45a', cloth: '#f4f1e8' });
        K.put([x, z, 0], 0, 0, 0, (g) => { const y = 0.76; g.cyl(0, y, 0, 0.05, 0.07, 0.2, m('flat', '#8fc9d6', { gloss: 0.5 }), 8); for (let k = 0; k < 5; k++) { const a = k * 1.26; g.rod([0, y + 0.18, 0], [Math.cos(a) * 0.1, y + 0.36, Math.sin(a) * 0.1], 0.006, LEAF, 4); g.ball(Math.cos(a) * 0.1, y + 0.37, Math.sin(a) * 0.1, 0.035, 0.035, 0.035, m('flat', k % 2 ? '#f0c04a' : '#e86a5a'), 7, 5); }
          const pl = round ? Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + 0.4; return [Math.sin(a) * 0.46, -Math.cos(a) * 0.46]; }) : [-1, 1].flatMap((s) => Array.from({ length: n }, (_, i) => [-0.95 + (1.9 * (i + 0.5)) / n, s * 0.3]));
          for (const [px, pz] of pl) { g.cyl(px, y + 0.002, pz, 0.13, 0.12, 0.012, WHITE, 16); g.cyl(px * 0.72 + 0.1, y, pz * 0.72, 0.03, 0.035, 0.11, m('flat', '#cfe9ef', { gloss: 0.8 }), 8); g.box(px + 0.17, y + 0.002, pz, 0.02, 0.006, 0.18, m('metal', '#dfe4e8', { gloss: 0.9 })); } });
        return t;
      };
      set(-9.5, -17.4, 4, true); set(-4.8, -17.6, 2); set(0, -17.4, 2); set(5, -17.6, 2); set(9.6, -17.4, 4, true); set(-9.8, -12.4, 2); set(-9.6, -8, 4, true); set(5.6, -12.6, 4, true); set(9.2, -8.4, 2);
      // מזנון סלטים ודגים באמצע: אי עם קרח, קערות ומכסה זכוכית
      K.put([-2.4, -11.6, 0], 4.4, 1.5, 0.95, (g) => {
        g.box(0, 0, 0, 4.2, 0.82, 1.3, m('slats', '#17606b')); g.box(0, 0.82, 0, 4.4, 0.06, 1.5, m('marble', '#f1ece1'), { bev: 0.02 });
        g.box(-1.15, 0.88, 0, 1.75, 0.07, 1.1, m('flat', '#e6f3f7', { gloss: 0.6 })); for (let i = 0; i < 5; i++) { g.ball(-1.8 + i * 0.33, 0.98, i % 2 ? 0.22 : -0.18, 0.13, 0.045, 0.3, m('flat', i % 2 ? '#e88f6a' : '#a9b7bf', { gloss: 0.5 }), 9, 5); g.cyl(-1.75 + i * 0.33, 0.95, i % 2 ? -0.35 : 0.42, 0.07, 0.07, 0.02, m('flat', '#f0d84a'), 9); }
        [['#c8372d', '#5f9a4a'], ['#7fae4f', '#e8b92b'], ['#e8ddc6', '#7a5232'], ['#8a2f5a', '#e6e0d0'], ['#d9822b', '#5f9a4a'], ['#efe9d2', '#4e8f4a']].forEach(([a, b], i) => { const x = 0.35 + (i % 3) * 0.62, z = i < 3 ? -0.34 : 0.34; g.cyl(x, 0.88, z, 0.16, 0.25, 0.13, WHITE, 16); g.cyl(x, 0.985, z, 0.22, 0.2, 0.03, m('flat', a), 14); for (let k = 0; k < 7; k++) g.ball(x + Math.cos(k * 2.4) * 0.12, 1.02, z + Math.sin(k * 2.4) * 0.12, 0.045, 0.035, 0.045, m('flat', k % 2 ? a : b), 6, 5); });
        for (const x of [-2, 2]) g.rod([x, 0.88, 0], [x, 1.5, 0], 0.02, BRASS, 6); g.box(0, 1.5, 0, 4.2, 0.03, 0.7, m('flat', '#cfe9ef', { gloss: 0.8 }), { bottom: true });
      });
      // נטילת ידיים: כיור אבן, נטלה ומגבות
      K.put(K.wall('s', 5.2, 0.3), 1.7, 0.55, 0.95, (g) => { g.box(0, 0, 0, 1.7, 0.82, 0.5, m('stone', '#cdbb98')); g.box(0, 0.82, 0, 1.76, 0.08, 0.56, m('marble', '#f1ece1')); g.box(-0.2, 0.895, -0.02, 0.9, 0.012, 0.32, m('flat', '#8fb7bf', { gloss: 0.6 })); g.rod([-0.2, 0.9, 0.2], [-0.2, 1.22, 0.2], 0.02, BRASS, 6); g.rod([-0.2, 1.22, 0.2], [-0.2, 1.16, 0.02], 0.02, BRASS, 6); for (let k = 0; k < 4; k++) g.box(0.6, 0.9 + k * 0.05, 0, 0.3, 0.045, 0.3, k % 2 ? WHITE : m('fabric', '#8fc9d6')); });
      { const w = K.wall('s', 5.2, 0.3), p = K.pt(w, -0.62, 0); K.prop('natla', [p.x, p.z, w.yaw], (g) => { g.cyl(0, 0, 0, 0.055, 0.075, 0.15, m('metal', '#c98a5a', { gloss: 0.8 }), 12); for (const s of [-1, 1]) g.box(s * 0.105, 0.03, 0, 0.02, 0.1, 0.02, BRASS); }, { y: 0.9 }); K.sign({ text: 'נטילת ידיים', x: w.x, z: -5.1, y: 1.75, w: 1.3, h: 0.28, yaw: 0, bg: '#17606b', fg: '#ffe6a6' }); }
      // תאורה: פעמוני פליז תלויים בגבהים שונים מעל השולחנות והמזנון
      for (const [x, z, y] of [[-9.5, -17.4, 2.5], [-4.8, -17.6, 2.7], [0, -17.4, 2.5], [5, -17.6, 2.7], [9.6, -17.4, 2.5], [-9.8, -12.4, 2.6], [-9.6, -8, 2.5], [5.6, -12.6, 2.6], [9.2, -8.4, 2.6], [-3.6, -11.6, 2.4], [-2.4, -11.6, 2.6], [-1.2, -11.6, 2.4]]) K.put([x, z, 0], 0, 0, 0, (g) => { g.cyl(0, y, 0, 0.24, 0.07, 0.2, BRASS, 14); g.cyl(0, y - 0.01, 0, 0.2, 0.2, 0.02, m('flat', '#ffe2a6', { glow: 1 }), 14, { bottom: true }); g.rod([0, y + 0.2, 0], [0, 4, 0], 0.01, BRASS, 4); });
      K.column([-5.2, -9, 0], { round: true, w: 0.5 }); K.column([2.6, -9, 0], { round: true, w: 0.5 }); for (const p of [[-12.4, -5.7], [12.4, -19.4], [-12.4, -19.4], [2.7, -5.6]]) K.plant([p[0], p[1], 0], { s: 1.4 });
      K.prop('plate', [0.47, -17.1, 0], (g) => { g.cyl(0, 0, 0, 0.15, 0.13, 0.02, WHITE, 18); g.ball(0, 0.035, 0, 0.1, 0.035, 0.05, m('flat', '#d9a45a'), 10, 6); g.ball(0.05, 0.03, 0.06, 0.03, 0.025, 0.03, LEAF, 7, 5); }, { y: 0.775 });
    },
    kitchen(K) {
      // קיר צפון: מדף עשבי תיבול בעציצים, לוח ההזמנות של השף. קיר דרום: סירי נחושת, קמח ומצרכים
      K.put(K.wall('n', 4.3, 0.18), 0, 0, 0, (g) => { g.box(0, 1.5, 0, 3.0, 0.05, 0.28, m('wood', '#8a5a33'), { bottom: true }); for (let i = 0; i < 7; i++) { const x = -1.26 + i * 0.42; g.cyl(x, 1.55, 0, 0.09, 0.07, 0.14, m('flat', i % 2 ? '#c8693a' : '#e8ddc6'), 10); for (let k = 0; k < 5; k++) g.ball(x + Math.cos(k * 1.3) * 0.06, 1.76 + (k % 2) * 0.05, Math.sin(k * 1.3) * 0.05, 0.055, 0.07, 0.055, m('flat', ['#4e8f4a', '#6fa344', '#3d7a45'][(i + k) % 3]), 6, 5); } });
      K.sign({ draw: (g, w, h) => { g.fillStyle = '#23352f'; g.fillRect(0, 0, w, h); g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = '#ffe6a6'; g.font = `900 ${h * 0.15}px Rubik, Heebo, Arial`; g.fillText('היום במטבח', w * 0.94, h * 0.14); g.fillStyle = '#f4f1e8'; g.font = `600 ${h * 0.105}px Rubik, Heebo, Arial`; ['מרק עגבניות', 'דג בתנור ולימון', 'פסטה ברוטב שמנת', 'עוגת גבינה (לא לנגוס!)'].forEach((t, i) => g.fillText('• ' + t, w * 0.94, h * (0.34 + i * 0.165))); }, x: 19.8, z: -16.87, y: 1.35, w: 1.9, h: 0.95, yaw: Math.PI, frame: '#8a5a33' });
      K.put(K.wall('s', 1.9, 0.3), 2.2, 0.55, 0.9, (g) => { g.box(0, 0, 0, 2.2, 0.86, 0.55, m('veneer', '#8a5a33'), { front: m('drawers', '#a9774a', { scale: 0.7 }) }); g.box(0, 0.86, 0, 2.26, 0.05, 0.6, m('marble', '#f1ece1')); for (let i = 0; i < 3; i++) { g.cyl(-0.8 + i * 0.36, 0.91, 0, 0.13, 0.13, 0.26 + i * 0.05, m('flat', ['#e8ddc6', '#d9a45a', '#c8502d'][i], { gloss: 0.4 }), 12); g.cyl(-0.8 + i * 0.36, 1.17 + i * 0.05, 0, 0.14, 0.14, 0.03, m('wood', '#8a5a33'), 12); } for (let i = 0; i < 9; i++) g.ball(0.45 + (i % 3) * 0.13, 0.98 + Math.floor(i / 6) * 0.08, -0.1 + Math.floor((i % 6) / 3) * 0.14, 0.07, 0.065, 0.07, m('flat', i % 2 ? '#d9502d' : '#e8b92b'), 8, 6); });
      K.put(K.wall('s', 1.9, 0.1), 0, 0, 0, (g) => { g.rod([-1.05, 2.15, 0], [1.05, 2.15, 0], 0.018, BRASS, 6); for (let i = 0; i < 6; i++) { const x = -0.9 + i * 0.36, r = 0.15 - i * 0.012; g.rod([x, 2.15, 0], [x, 1.95, 0], 0.01, BRASS, 4); g.cyl(x, 1.95 - r * 2, -0.02, r, r, 0.05, m('metal', '#c98a5a', { gloss: 0.8 }), 14); g.box(x, 1.95 - r, -0.02, r * 1.7, r * 1.7, 0.05, m('metal', '#c98a5a', { gloss: 0.8 }), { bev: 0.05, bottom: true }); } });
      K.sign({ text: 'חלבי ודגים בלבד', x: 17.3, z: -16.87, y: 2.3, w: 1.9, h: 0.3, yaw: Math.PI, bg: '#17606b', fg: '#ffe6a6' });
      K.kitchen(K.wall('e', 5.5, 0.34), { w: 7, color: '#c9d2d4' }); K.fridge(K.wall('n', 1.2, 0.38)); K.fridge(K.wall('n', 2.1, 0.38)); K.rackShelf(K.wall('s', 5, 0.36), { w: 2.6 });
      K.put([16.4, -11.4, Math.PI / 2], 3.4, 0.95, 0.92, (g) => { g.box(0, 0, 0, 3.3, 0.86, 0.85, m('metal', '#c4ccd0', { gloss: 0.6 })); g.box(0, 0.86, 0, 3.4, 0.05, 0.95, m('metal', '#dfe5e7', { gloss: 0.8 })); for (let i = 0; i < 3; i++) { const x = 0.3 + i * 0.5; g.cyl(x, 0.91, 0.15, 0.17, 0.17, 0.2, m('metal', i === 1 ? '#b8453a' : '#9aa4a9', { gloss: 0.7 }), 14); g.cyl(x, 1.06, 0.15, 0.15, 0.15, 0.02, m('flat', ['#c8502d', '#e8d9a0', '#6fa344'][i]), 12); } g.box(-1.0, 0.91, 0, 0.7, 0.04, 0.4, m('wood', '#c79a63')); for (let i = 0; i < 6; i++) g.cyl(-1.25 + i * 0.09, 0.95, 0.02, 0.05, 0.05, 0.025, m('flat', i % 2 ? '#d9502d' : '#efe9d2'), 9); });
      K.put([16.4, -11.4, Math.PI / 2], 0, 0, 0, (g) => { g.box(0, 2.3, 0, 2.6, 0.5, 0.9, m('metal', '#cfd6d9', { gloss: 0.6 }), { bottom: true }); for (let i = 0; i < 6; i++) { g.rod([-1.1 + i * 0.42, 2.3, -0.5], [-1.1 + i * 0.42, 2.05, -0.5], 0.008, BRASS, 4); g.cyl(-1.1 + i * 0.42, 1.83, -0.5, 0.1, 0.12, 0.09, m('metal', i % 2 ? '#c98a5a' : '#9aa4a9', { gloss: 0.8 }), 12); } });
    },
  },
  people: [
    { id: 'steward', role: 'clerk', v: 1, room: 'corridor', roam: [[7.8, -6.2], [-9, -6.3], [11.5, -6.2]], wait: [3, 7], name: 'הסדרן', lines: ['שלוש מגבות או ארבע? אני תמיד אומר ארבע.', 'חדר 2407? הנוף הכי יפה בקומה. אל תגלה ל־2411.'] },
    { id: 'guest', role: 'visitor', v: 2, room: 'lifts', at: [2.2, -3.4, 0], name: 'אורח', lines: ['המעלית מזכוכית. עליתי בעיניים עצומות. ירדתי בעיניים פקוחות.'] },
    { id: 'host', role: 'clerk', room: 'rlift', at: [2.7, -4.75, Math.PI], name: 'המארח', lines: ['ברוכים הבאים למסעדת המפרש. שולחן ליד החלון? יש, אם ממהרים.', 'שף אחד, שלושה סירים, ונוף אחד. מספיק.'] },
    { id: 'waiter', role: 'seller', v: 1, room: 'restaurant', roam: [[2.4, -14.6], [-6.6, -14.8], [11.2, -14.4], [-6.8, -9.6]], wait: [3, 8], name: 'המלצר', lines: ['הדג יצא מהים הבוקר. הלימון מהגינה. אני מהאוטובוס.'] },
    { id: 'chef', role: 'cook', room: 'kitchen', at: [15.4, -11.2, Math.PI / 2], name: 'השף', lines: ['לא מערבבים מרק נגד כיוון השעון. אל תשאל למה.'] },
    { id: 'mashgiach', role: 'elder', room: 'restaurant', at: [11.2, -10.6, -Math.PI / 2], name: 'המשגיח', lines: ['כל עלה חסה עובר אצלי. גם מי שנחמד.'] },
    { role: 'visitor', v: 1, room: 'restaurant', at: { x: -9.5 + Math.sin(0.4) * 0.995, z: -17.4 - Math.cos(0.4) * 0.995, yaw: 0.4 + Math.PI, sit: true } },
    { role: 'boy', room: 'restaurant', at: { x: -9.5 + Math.sin(1.97) * 0.995, z: -17.4 - Math.cos(1.97) * 0.995, yaw: 1.97 + Math.PI, sit: true }, name: 'ילד', lines: ['אבא, אני רואה מפה את הבית שלנו! ואת הטרקטור!'] },
    { role: 'visitor', v: 3, room: 'restaurant', at: { x: 5.6 + Math.sin(0.4) * 0.995, z: -12.6 - Math.cos(0.4) * 0.995, yaw: 0.4 + Math.PI, sit: true }, do: 'talk' },
    { role: 'elder', v: 1, extra: true, room: 'restaurant', at: { x: 5.6 + Math.sin(3.54) * 0.995, z: -12.6 - Math.cos(3.54) * 0.995, yaw: 3.54 + Math.PI, sit: true } },
  ],
  start(R) { R.props.plate.scale.setScalar(0.001); if (R.mem.curtains) R.curt(1, 0.01); },
  actions: (R) => {
    let open = false;
    R.curt = (k, sec) => { R.slide('curtL', { x: -1.5 - 2.35 * k }, sec); R.slide('curtR', { x: 2.5 + 2.35 * k }, sec); R.props.curtL.scale.x = R.props.curtR.scale.x = k ? 0.42 : 1; open = !!k; };
    const roof = () => { R.exit('main'); setTimeout(() => { const d = R.api('city').decks(); if (d) d.open('hotel_roof'); }, 60); };
    const up = (list) => () => R.menu('המעלית', list);
    return [
      { id: 'lift_lobby', room: 'lifts', at: [-1.4, -0.9], r: 1.3, text: 'מעלית — ללובי', run: up([{ label: 'הלובי', item: { art: { city: FROMSEA } }, run: () => { R.exit('main'); } }]) },
      { id: 'lift_up', room: 'lifts', at: [1.4, -0.9], r: 1.3, text: 'מעלית — למעלה', run: up([{ label: 'קומה 33 · מסעדת המפרש', item: { art: { view: { room: 'restaurant' } } }, run: () => R.travel({ x: 1.4, z: -1.6, yaw: 0 }, 1, 'קומה 33') }, { label: 'גג התצפית', item: { art: { city: ROOFTOP } }, run: roof }]) },
      { id: 'news', room: 'lifts', at: [-2.4, -2.4], r: 1.2, text: 'לשבת ולנוח רגע', run: () => { R.sit({ x: -3.4, z: -2.3, yaw: Math.PI / 2, sit: true }); return 'הספה רכה, והמעלית שרה דינג'; } },
      { id: 'lift_mid', room: 'rlift', at: [1.4, -0.9], r: 1.3, text: 'מעלית — לגג התצפית', run: up([{ label: 'גג התצפית · 134 מטר', item: { art: { city: ROOFTOP } }, run: roof }]) },
      { id: 'lift_down', room: 'rlift', at: [-1.4, -0.9], r: 1.3, text: 'מעלית — למטה', run: up([{ label: 'קומה 24 · החדרים', item: { art: { view: { room: 'suite' } } }, run: () => R.travel({ x: -1.4, z: -1.6, yaw: 0 }, 0, 'קומה 24') }, { label: 'הלובי', item: { art: { city: FROMSEA } }, run: () => { R.exit('main'); } }]) },
      { id: 'towel', room: 'corridor', at: [9.6, -6.1], text: 'עגלת הסדרן — לקחת מגבת', run: () => { R.say('steward', 'קח, קח. אבל מחזירים.'); R.people.go('steward', [8.4, -6.1, 0.6]); } },
      { id: 'window', room: 'corridor', at: [-12.9, -6.3], text: 'להציץ מהחלון', run: () => 'מכאן הגשר נראה כמו סרגל, והרכבים כמו צעצועים' },
      { id: 'curtains', room: 'suite', at: [0.5, -15.8], r: 1.8, text: () => (open ? 'לסגור את הווילון' : 'לפתוח את הווילון'), run: () => { R.curt(open ? 0 : 1, 1.4); R.mem.curtains = open ? 1 : 0; if (open) return 'הים כולו שלך'; } },
      { id: 'sleep', room: 'suite', at: [-2.1, -13.4], r: 1.5, text: 'לישון עד הבוקר', sub: () => (R.mem.booked ? 'החדר שלך' : `צריך לשכור חדר · ₪${PRICE}`), run: () => {
        { const why = R.call('missions', 'noSleep'); if (why) return why; }
        const go = () => R.work(2.4, 'ישנים…', () => { R.mem.booked = 0; R.call('core', 'setTime', 7, (R.ctx.clock && R.ctx.clock.day ? R.ctx.clock.day : 1) + 1); R.curt(1, 1.5); R.mem.curtains = 1; R.toast('בוקר טוב! 07:00, הים שקט, והקפה בלובי עלינו'); });
        if (R.mem.booked) return go(); R.menu('חדר 2407 פנוי הלילה', [{ label: `לשכור ולישון · ₪${PRICE}`, item: { name: 'סוויטה מול הים', say: 'מיטה רחבה, חלון מהרצפה עד התקרה, וארוחת בוקר בלובי', verb: 'לשכור ולישון', art: { view: { room: 'suite' } } }, run: () => { if (R.pay(PRICE, 'night')) go(); } }]); } },
      { id: 'coffee', room: 'suite', at: [-1.6, -9.0], r: 1.5, text: 'להכין קפה', run: () => R.work(2, 'הקפה מטפטף…', () => 'קפה חזק עם נוף. אין דבר שהם לא פותרים יחד') },
      { id: 'tub', room: 'bath', at: [7.9, -9.6], text: 'לפתוח את הברז', run: () => R.work(1.6, 'המים זורמים…', () => 'חמים בול. אבל אתה בבגדי עבודה, יוסף') },
      { id: 'mirror', room: 'bath', at: [8, -12.1], text: 'להסתכל במראה', run: () => 'קצת גריז על הלחי. סימן של יום טוב' },
      { id: 'eat', room: 'restaurant', at: [0.5, -16.2], r: 1.5, text: 'לשבת ולהזמין', sub: 'שולחן ליד החלון', run: () => R.menu('תפריט מסעדת המפרש', MENU.map(([n, p]) => ({ label: `${n} · ₪${p}`, run: () => {
        if (!R.pay(p, 'meal')) return; R.sit({ x: 0.475, z: -16.665, yaw: 0, sit: true }); R.locked = true; R.say('waiter', 'מיד מגיע!');
        R.people.go('waiter', [12.2, -14.6, Math.PI / 2], () => R.after(0.8, () => R.people.go('waiter', [1.7, -16.3, -Math.PI / 2], () => { R.props.plate.scale.setScalar(1); R.sfx('ding', { volume: 0.4 }); R.say('waiter', 'בתיאבון!'); R.after(3.6, () => { R.props.plate.scale.setScalar(0.001); R.locked = false; R.toast('הצלחת ריקה. השף מציץ מהמטבח ומחייך'); }); }))); R.after(28, () => { R.locked = false; }); } }))) },
      { id: 'wash', room: 'restaurant', at: [7.6, -6.4], r: 1.4, text: 'נטילת ידיים', run: () => { const q = R.props.natla, r0 = q.rotation.z; R.work(2.2, 'שופכים פעמיים על כל יד…', () => { q.rotation.z = r0; return 'המגבת משמאל'; }); q.rotation.z = r0 + 0.9; } },
      { id: 'salad', room: 'restaurant', at: [-2.4, -10.2], r: 1.7, text: 'מזנון הסלטים — לטעום', run: () => { R.people.go('waiter', [-0.2, -9.9, -Math.PI / 2], () => R.say('waiter', 'את החצילים אבא שלי עושה. אל תשאיר.')); return 'חציל, סלק, כרוב. מתחשק עוד סיבוב'; } },
      { id: 'soup', room: 'kitchen', at: [15.4, -10.0], r: 1.4, text: 'לטעום מהמרק', run: () => { R.say('chef', 'כף אחת! אחת! …נו? טעים?'); } },
      { id: 'fridge', room: 'kitchen', at: [14.8, -15.7], r: 1.3, text: 'להציץ למקרר', run: () => { R.say('chef', 'סגור את הדלת, הדגים מתקררים. כלומר, מתחממים.'); } },
    ];
  },
};
