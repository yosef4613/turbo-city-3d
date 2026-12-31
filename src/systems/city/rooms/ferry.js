// מסוף המעבורת בטיילת: אולם המתנה מול הים עם קופה, לוח הפלגות ובריכה שבה שט דגם המעבורת; מרפסת ים; מזנון; וחדר הקפטן עם מפת המפרץ.
// הכרטיס: ferry_link.js (buyTicket). ההפלגה עצמה — של המעבורת שבים, לא כאן.
import { m } from './kit_mat.js';
import { C, NAVY, WHITE, COP, ORG, ROPE, STEEL, BLK, LAMP, TEAK, T, logo, sailBoard, bayMap, ferry, lifebuoy, coil } from './ferry_art.js';
import { FARE, SIDES, buyTicket, ticketOf, when } from './ferry_link.js';

const PI = Math.PI, W1 = m('slats', '#e9e2d0'), CREAM = m('plaster', '#f1e7d2'), WATER = m('flat', '#2a93b5', { gloss: 0.95, glow: 0.18 }), FOAM = m('flat', '#e6f6fa', { glow: 0.3 });
const beam = (g, x0, x1, z, y, h = 0.26) => g.box((x0 + x1) / 2, y, z, Math.abs(x1 - x0), h, 0.22, TEAK, { bottom: true });

export default (place) => {
  let ph = 0, boost = 0, gull = 0;
  const say = (R) => when(R.ctx, 'city', R.tod());
  return {
    id: place.id, style: 'wood',
    storeys: [{ id: 'g', y: 0, h: 5, horizon: 10, rooms: [
      { id: 'hall', name: 'אולם ההמתנה', r: [-9, -10, 9, 0], h: 5, floor: m('terrazzo', '#cfd6d4'), wall: CREAM, dado: m('slats', C.navy), dadoH: 1.15, rail: COP, base: BLK, ceil: m('slats', '#e8dcc2'), windows: [{ side: 's', a: 0.9, b: 6.8, y0: 0.8, y1: 3.6 }, { side: 's', a: 11.2, b: 17.1, y0: 0.8, y1: 3.6 }], glass: [{ side: 'n', a: 0.6, b: 6.9, y0: 0.35, y1: 3.9 }, { side: 'n', a: 11.1, b: 17.4, y0: 0.35, y1: 3.9 }], lamps: 'strip', lampStep: 3.4 },
      { id: 'deck', name: 'מרפסת הים', r: [-9, -15, 9, -10], h: 5, floor: m('wood', '#b08a5c'), wall: m('slats', '#f2eee2'), dado: null, base: TEAK, ceil: m('slats', '#d9c9a8'), windows: [{ side: 'n', n: 5, w: 3.3, y0: 0.55, y1: 4.5 }, { side: 'w', n: 1, w: 4.2, y0: 0.55, y1: 4.5 }, { side: 'e', n: 1, w: 4.2, y0: 0.55, y1: 4.5 }], light: 1.05, lamps: 'none' },
      { id: 'kiosk', name: 'המזנון', r: [-17, -8, -9, 0], h: 3.8, floor: m('checker', '#bcd4da'), wall: m('plaster', '#f7ecd4'), dado: m('tile', '#2f86a6'), dadoH: 1.2, rail: COP, ceil: m('slats', '#f2ead8'), windows: [{ side: 'w', n: 2, w: 2.6, y0: 0.9, y1: 3.0 }, { side: 's', n: 2, w: 2.4 }], lamps: 'spot' },
      { id: 'captain', name: 'חדר הקפטן', r: [9, -10, 17, 0], h: 3.8, floor: m('wood', '#7d5232'), wall: m('slats', '#a8713f'), dado: m('slats', '#6b3f22'), dadoH: 1.1, rail: COP, ceil: m('slats', '#c79a63'), windows: [{ side: 'e', n: 2, w: 3.4, y0: 0.9, y1: 3.0 }], lamps: 'spot', light: 0.95 },
    ], doors: [{ at: [0, 0], w: 2.8, h: 2.6, kind: 'slide' }, { at: [0, -10], w: 3.0, h: 2.8, kind: 'slide' }, { at: [-9, -2.6], w: 2.2, h: 2.6, kind: 'open', frame: true, frameColor: '#6b3f22', sign: 'המזנון', signBg: C.navy }, { at: [9, -2.2], w: 1.1, sign: 'הקפטן', signBg: C.navy, color: '#6b3f22' }] }],
    furnish: {
      hall(K) {
        const G = K.G; for (const z of [-2.2, -5, -7.8]) { beam(G, -8.9, 8.9, z, 4.55); for (const s of [-1, 1]) G.rod([s * 8.8, 3.2, z], [s * 7.2, 4.6, z], 0.07, TEAK, 5); }
        // הבריכה: שני רציפים קטנים, ודגם המעבורת שט ביניהם
        K.put([0, -5.4, 0], 5.6, 1.9, 0.95, (g) => { g.box(0, 0, 0, 5.6, 0.62, 1.9, m('slats', C.navy)); g.box(0, 0.62, 0, 5.7, 0.05, 2.0, COP); for (const s of [-1, 1]) { g.box(0, 0.67, s * 0.93, 5.6, 0.24, 0.06, COP); g.box(s * 2.77, 0.67, 0, 0.06, 0.24, 1.86, COP); } g.flat(-2.74, -0.9, 2.74, 0.9, 0.78, WATER, true); g.box(-2.3, 0.72, 0.1, 0.7, 0.16, 1.5, m('stone', '#cbb98f')); g.box(2.35, 0.72, -0.1, 0.65, 0.16, 1.5, m('grass', '#7fa05a')); for (let i = 0; i < 4; i++) { g.box(-2.45 + (i % 2) * 0.24, 0.88, -0.4 + i * 0.3, 0.16, 0.2 + i * 0.05, 0.18, i % 2 ? WHITE : m('flat', '#e0b98a')); g.box(2.45 - (i % 2) * 0.2, 0.88, -0.6 + i * 0.3, 0.16, 0.13, 0.16, [m('flat', '#6fa3b8'), m('flat', '#c96f52'), WHITE, m('flat', '#d9b46a')][i]); } g.cyl(2.2, 0.88, 0.5, 0.05, 0.035, 0.42, WHITE, 8); g.cyl(2.2, 1.3, 0.5, 0.045, 0.02, 0.06, LAMP, 8); for (let i = 0; i < 9; i++) g.box(-1.6 + i * 0.42, 0.782, ((i * 37) % 13) * 0.1 - 0.6, 0.2, 0.004, 0.02, FOAM); });
        K.prop('mini', [-1.4, -5.4, 0], (g) => ferry(g, 0, -0.02, 0, 0.0185)); K.sign({ text: 'הטיילת', x: -2.3, z: -4.42, y: 0.36, w: 0.9, h: 0.2, yaw: PI, bg: C.navy, fg: C.cream }); K.sign({ text: 'נמל הדייגים', x: 2.2, z: -4.42, y: 0.36, w: 1.1, h: 0.2, yaw: PI, bg: C.navy, fg: C.cream });
        // הקופה: חרטום של סירה
        K.put([6.6, -7.6, -PI / 2], 3.6, 0.9, 1.1, (g) => { g.box(0, 0, 0, 3.4, 0.98, 0.7, m('slats', '#1a4a72')); g.box(0, 0.72, -0.37, 3.5, 0.1, 0.06, ORG); g.box(0, 0.98, 0, 3.7, 0.06, 0.92, TEAK, { bev: 0.02 }); for (const s of [-1, 1]) g.box(s * 1.6, 1.04, 0, 0.1, 1.5, 0.1, TEAK); g.box(0, 2.5, 0, 3.7, 0.5, 0.3, NAVY, { bottom: true, bev: 0.03 }); for (const x of [-1.05, 1.05]) lifebuoy(g, x, 0.45, -0.4, 0.24); }); K.pc([6.75, -8.1, PI / 2], 1.04); K.sign({ text: 'קופת המעבורת', x: 6.43, z: -7.6, y: 2.56, w: 3.0, h: 0.38, yaw: -PI / 2, bg: C.navy, fg: '#ffe2b0', glow: 1 });
        K.sign({ x: 8.86, z: -7.6, y: 1.55, w: 2.9, h: 2.28, yaw: -PI / 2, px: 400, draw: logo, key: 'ferry-logo' }); K.tv(K.wall('w', 6.6, 0.04), { w: 3.6, h: 2.3, y: 1.5, id: 'sail', fps: 0.5, px: 640, draw: sailBoard('city') });
        for (const [x, z] of [[-6.2, -8.6], [-3.6, -8.6], [3.4, -8.6]]) K.bench([x, z, 0], { n: 4, color: '#1f5f86' }); K.bench([5.6, -1.2, 0], { n: 4, color: '#1f5f86' }); K.plant([-1.9, -0.8, 0], { s: 1.2, pot: C.navy }); K.plant([1.9, -0.8, 0], { s: 1.2, pot: C.navy }); K.rope([[5.3, -9.2], [5.3, -6.0]]);
        // עוגן ישן על רגל עץ
        K.put([-6.4, -2.2, 0.4], 1.3, 0.8, 1.9, (g) => { g.box(0, 0, 0, 1.3, 0.22, 0.8, TEAK, { bev: 0.03 }); const I = m('metal', '#3f4a52', { gloss: 0.4 }); g.rod([0, 0.3, 0], [0, 1.75, 0], 0.07, I, 8); g.rod([-0.42, 1.5, 0], [0.42, 1.5, 0], 0.05, I, 6); for (let i = 0; i < 6; i++) { const a = PI + (i / 6) * PI, b = PI + ((i + 1) / 6) * PI; g.rod([Math.cos(a) * 0.62, 0.95 + Math.sin(a) * 0.62, 0], [Math.cos(b) * 0.62, 0.95 + Math.sin(b) * 0.62, 0], 0.065, I, 6); } for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, b = ((i + 1) / 8) * 6.283; g.rod([Math.cos(a) * 0.13, 1.88 + Math.sin(a) * 0.13, 0], [Math.cos(b) * 0.13, 1.88 + Math.sin(b) * 0.13, 0], 0.03, I, 5); } coil(g, 0.36, 0.22, -0.1, 0.24, 3); });
      },
      deck(K) {
        const G = K.G; for (let i = 0; i < 7; i++) beam(G, -8.9, 8.9, -10.5 - i * 0.7, 4.7, 0.14); G.rod([-8.8, 1.05, -14.55], [8.8, 1.05, -14.55], 0.035, COP, 6); for (let i = 0; i <= 11; i++) G.rod([-8.8 + i * 1.6, 0, -14.55], [-8.8 + i * 1.6, 1.05, -14.55], 0.022, STEEL, 5); K.solid(0, -14.6, 17.8, 0.2, 0, 1.05);
        for (const x of [-5.4, 0.4, 5.6]) K.put([x, -11.4, PI], 2.2, 0.6, 0.45, (g) => { for (let i = 0; i < 4; i++) g.box(0, 0.4, -0.2 + i * 0.14, 2.2, 0.05, 0.11, TEAK, { bottom: true }); for (let i = 0; i < 3; i++) g.box(0, 0.55 + i * 0.16, 0.3, 2.2, 0.11, 0.04, TEAK, { bottom: true }); for (const s of [-1, 1]) { for (const z of [-0.18, 0.24]) g.box(s * 0.95, 0, z, 0.06, z > 0 ? 0.95 : 0.42, 0.06, BLK); g.box(s * 0.95, 0.36, 0.03, 0.06, 0.05, 0.48, BLK); } });
        // משקפת על עמוד, פעמון, וגלגלי הצלה
        K.put([3.2, -13.9, 0], 0.5, 0.5, 1.5, (g) => { g.cyl(0, 0, 0, 0.2, 0.12, 0.1, NAVY, 12); g.cyl(0, 0.1, 0, 0.05, 0.05, 1.15, NAVY, 10); g.box(0, 1.25, 0, 0.34, 0.24, 0.42, NAVY, { bev: 0.05 }); for (const s of [-1, 1]) { g.rod([s * 0.09, 1.37, -0.2], [s * 0.09, 1.37, -0.42], 0.06, COP, 10); g.rod([s * 0.07, 1.37, 0.2], [s * 0.07, 1.37, 0.27], 0.035, BLK, 8); } });
        K.put([-2.9, -13.8, 0], 0.5, 0.5, 2.3, (g) => { g.box(0, 0, 0, 0.16, 2.3, 0.16, TEAK); g.box(0, 2.2, -0.2, 0.12, 0.1, 0.55, TEAK, { bottom: true }); g.cyl(0, 1.78, -0.35, 0.17, 0.06, 0.24, COP, 14); g.ball(0, 1.77, -0.35, 0.04, 0.05, 0.04, BLK, 6, 5); g.rod([0, 1.76, -0.35], [0, 1.4, -0.35], 0.012, ROPE, 4); });
        for (const [s, z] of [['w', 0.45], ['e', 0.45]]) K.put(K.wall(s, z, 0.1), 0, 0, 0, (g) => lifebuoy(g, 0, 1.6, 0, 0.3)); K.put([-7.7, -11.2, 0], 0.9, 0.9, 0.5, (g) => { coil(g, 0, 0, 0, 0.4, 6); });
        K.prop('gull', [7.4, -14.55, -0.4], (g) => { g.ball(0, 0.16, 0, 0.09, 0.085, 0.19, WHITE, 8, 6); g.ball(0, 0.29, -0.14, 0.06, 0.06, 0.065, WHITE, 8, 6); g.box(0, 0.265, -0.235, 0.022, 0.02, 0.08, m('flat', '#f0b52e')); for (const s of [-1, 1]) { g.box(s * 0.085, 0.15, 0.05, 0.02, 0.08, 0.3, m('flat', '#9aa7b0'), { bev: 0.01 }); g.box(s * 0.045, 0.3, -0.185, 0.014, 0.014, 0.014, BLK); g.rod([s * 0.03, 0, 0], [s * 0.03, 0.1, 0], 0.008, m('flat', '#e8a02a'), 4); } }, { y: 1.08 });
      },
      kiosk(K) {
        K.counter([-13.4, -5.7, PI], { w: 5.0, n: 1, pcs: 1, tex: 'tile', color: '#2f86a6', top: '#f6f0e2', body: '#1f5f7c', glow: '#ffd9a0' }); K.kitchen(K.wall('n', 4, 0.32), { w: 5.2, color: '#e8dcc0' });
        K.put([-15.0, -5.7, PI], 0, 0, 0, (g) => { g.box(0, 1.08, 0, 1.4, 0.5, 0.5, m('flat', '#dff1f6', { gloss: 0.9 })); for (let i = 0; i < 4; i++) g.cyl(-0.5 + i * 0.33, 1.58, 0, 0.13, 0.13, 0.03, [m('flat', '#f6d7a0'), m('flat', '#e88a9a'), m('flat', '#8a5a3a'), m('flat', '#f7f3e6')][i], 12); }); // גלידה
        for (const [x, z] of [[-14.8, -2.0], [-11.6, -3.4]]) K.table([x, z, 0], { round: true, w: 0.95, chairs: 3, color: '#e8dcc0', chairColor: '#1f5f86' });
        K.sign({ x: -13.2, z: -7.88, y: 2.25, w: 4.6, h: 1.1, yaw: PI, px: 480, key: 'ferry-menu', draw: (g, w, h) => { g.fillStyle = '#12314f'; g.fillRect(0, 0, w, h); T(g, 'המזנון של הרציף', w / 2, h * 0.2, h * 0.19, '#ffe0a0'); [['גלידה', 16], ['לימונדה', 12], ['טוסט גבינה', 26], ['קפה', 13]].forEach(([a, p], i) => { const x = i % 2 ? w * 0.47 : w * 0.95, y = h * (0.52 + Math.floor(i / 2) * 0.25); T(g, a, x, y, h * 0.155, '#f4efe0', { align: 'right', weight: 600 }); T(g, '₪' + p, x - w * 0.4, y, h * 0.155, '#ffc04a', { align: 'left' }); }); } });
        K.put([-16.4, -7.2, 0], 0.6, 0.6, 1.6, (g) => { for (const s of [-1, 1]) { g.rod([s * 0.22, 0, 0.15], [s * 0.22, 1.5, -0.1], 0.02, STEEL, 5); } for (let i = 0; i < 3; i++) g.box(0, 0.3 + i * 0.42, 0, 0.5, 0.26, 0.3, [ORG, m('flat', '#f2c230'), NAVY][i], { bev: 0.04 }); }); K.bin([-9.6, -7.4, 0]);
      },
      captain(K) {
        K.tv(K.wall('n', 3.4, 0.04), { w: 4.2, h: 2.5, y: 0.95, id: 'bay', fps: 1, px: 720, draw: bayMap('city') });
        // ההגה הגדול על במה
        K.put([13.2, -5.4, 0], 2.4, 1.6, 1.7, (g) => { g.box(0, 0, 0, 2.4, 0.14, 1.8, TEAK, { bev: 0.02 }); g.box(0, 0.14, -0.2, 0.44, 0.95, 0.36, m('slats', '#6b3f22'), { bev: 0.03 }); g.cyl(0, 1.09, -0.2, 0.2, 0.24, 0.1, COP, 14); g.ball(0, 1.2, -0.2, 0.16, 0.1, 0.16, m('flat', '#cfe9f2', { gloss: 0.9 }), 12, 6); }); K.prop('wheel', [13.2, -5.02, 0], (g) => { const r = 0.52, n = 16; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, c = ((i + 1) / n) * 6.2832; g.rod([Math.cos(a) * r, Math.sin(a) * r, 0], [Math.cos(c) * r, Math.sin(c) * r, 0], 0.035, TEAK, 6); } for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.2832; g.rod([0, 0, 0], [Math.cos(a) * (r + 0.17), Math.sin(a) * (r + 0.17), 0], 0.02, COP, 5); } g.rod([0, 0, -0.06], [0, 0, 0.06], 0.08, COP, 10); }, { y: 1.12 });
        K.desk([11.6, -1.5, PI], { w: 1.8, color: '#6b3f22', body: '#4f2d18', pc: false, lamp: true, chair: '#12314f' }); K.shelf(K.wall('s', 5.6, 0.22), { kind: 'books', w: 2.4, h: 2.2, color: '#5b341c' });
        K.put([15.9, -1.4, 0], 1.3, 0.7, 1.1, (g) => { g.box(0, 0, 0, 1.3, 0.8, 0.6, m('slats', '#6b3f22')); g.box(0, 0.8, 0, 1.36, 0.04, 0.66, COP); ferry(g, 0, 0.86, 0, 0.026); }); for (const u of [1.4, 8.6]) K.picture(K.wall('e', u, 0.03), { w: 0.9, h: 0.7, y: 1.5, kind: 'sea' }); K.put([10.0, -8.9, 0], 0.7, 0.7, 0.6, (g) => { coil(g, 0, 0, 0, 0.32, 7); });
      },
    },
    people: [
      { id: 'cash', role: 'seller', v: 2, room: 'hall', at: [7.55, -7.0, -PI / 2], do: 'talk', name: 'יונה מהקופה', lines: (R) => (ticketOf(R.ctx) ? [`יש לך כרטיס. ההפלגה הבאה ${say(R)}.`] : [`ארבעים שקל, והים כלול. הבאה יוצאת ${say(R)}.`, 'רכב? זה תשעים. סוס לא לוקחים, כבר ניסו.']) },
      { id: 'w1', role: 'elder', v: 3, room: 'hall', at: { x: -6.48, z: -8.6, yaw: 0, sit: true }, name: 'סבא אליעזר', lines: ['אני נוסע לאי כל שבוע. הנכד חושב שאני קפטן. אני לא מתקן אותו.'] },
      { id: 'w2', role: 'boy', v: 2, room: 'hall', at: [-0.4, -3.9, 0], name: 'דודי', lines: ['המעבורת הקטנה תמיד מגיעה. הגדולה לפעמים מחכה לרוח.'] },
      { id: 'w3', role: 'visitor', v: 4, room: 'hall', roam: [[0.8, -2.2, 0], [-7.0, -5.0, -PI / 2], [0.6, -8.6, 0], [0.4, -12.6, 0]], wait: [4, 9] },
      { id: 'look', role: 'visitor', v: 8, room: 'deck', at: [-4.2, -13.9, 0], do: 'watch', name: 'אורח מהעיר', lines: ['אם מסתכלים מספיק זמן, האי מסתכל בחזרה.'], extra: true },
      { id: 'cook', role: 'cook', v: 3, room: 'kiosk', at: [-13.4, -6.75, PI], do: 'talk', name: 'רחמים מהמזנון', lines: ['גלידה לפני הפלגה, לימונדה אחרי. ככה הבטן מסכימה.', 'השחף? הוא לקוח קבוע. לא משלם.'] },
      { id: 'cap', role: 'officer', v: 2, room: 'captain', at: [13.2, -4.2, 0], name: 'קפטן נתן', lines: ['שלושים שנה על הקו. המרחק לא השתנה, הסיפורים כן.', 'הקו האדום במפה הוא הדרך שלנו. ימינה מדי זה שרטון.'] },
      { id: 'mate', role: 'worker', v: 3, room: 'captain', at: [11.6, -0.65, PI], do: 'type', extra: true },
    ],
    actions: [
      { id: 'buy', room: 'hall', at: [5.5, -7.4], r: 1.5, text: (R) => (ticketOf(R.ctx) ? 'לשאול מתי יוצאים' : `לקנות כרטיס לאי — ₪${FARE}`), sub: (R) => 'ההפלגה הבאה: ' + say(R), run: (R) => { if (ticketOf(R.ctx)) { R.say('cash', `ההפלגה הבאה ${say(R)}. עולים במזח: יוצאים בדלת, שמאלה ושוב שמאלה.`, 6); return; } if (buyTicket(R, 'city')) R.say('cash', `כרטיס אל ${SIDES.isle.name}. הבאה ${say(R)}. המזח: יוצאים בדלת, שמאלה ושוב שמאלה. סימנתי לך במפה.`, 7); } },
      { id: 'sailb', room: 'hall', at: [-7.4, -6.6], r: 1.3, text: 'לקרוא בלוח ההפלגות', run: (R) => { R.shot({ x: -5.2, y: 2.4, z: -6.6, fov: 48 }, { x: -8.9, y: 2.6, z: -6.6 }, 4); } },
      { id: 'mini', room: 'hall', at: [0.4, -3.8], r: 1.5, text: 'להפליג את הדגם', run: (R) => { boost = 7; R.sfx('boatHorn', { volume: 0.25 }); R.shot({ x: 0.6, y: 2.1, z: -3.2, fov: 50 }, { x: 0, y: 0.9, z: -5.4 }, 5); } },
      { id: 'sit', room: 'hall', at: [5.6, -2.0], r: 1.2, text: 'לשבת ולחכות', run: (R) => R.sit({ x: 5.88, z: -1.2, yaw: 0, outX: 5.88, outZ: -2.1 }) },
      { id: 'scope', room: 'deck', at: [3.2, -13.3], r: 1.2, text: 'להביט במשקפת', run: (R) => { R.shot({ x: 3.2, y: 1.55, z: -14.0, fov: 24 }, { x: 1.4, y: 1.62, z: -20 }, 5); return 'קו האופק, מפרש אחד, ואי שנראה קרוב מכפי שהוא.'; } },
      { id: 'bell', room: 'deck', at: [-2.9, -13.2], r: 1.2, text: 'לצלצל בפעמון', run: (R) => { R.sfx('ding'); R.after(0.5, () => R.sfx('ding')); gull = 1.6; return 'צלצול אחד — הגענו. שניים — הגלידה נגמרת.'; } },
      { id: 'food', room: 'kiosk', at: [-13.0, -4.6], r: 1.4, text: 'לקנות במזנון', run: (R) => R.menu('המזנון של הרציף', [['גלידה', 16, 'שני כדורים. השחף כבר ראה.'], ['לימונדה', 12, 'קרה כמו המים, מתוקה יותר.'], ['טוסט גבינה', 26, 'לאכול מהר, הרוח אוהבת מפיות.'], ['קפה', 13, 'חזק. נבדק על קפטנים.']].map(([a, p, s]) => ({ label: `${a} — ₪${p}`, run: () => { if (!R.pay(p, 'kiosk')) return; R.sfx('ding'); R.say('cook', s); } }))) },
      { id: 'ktable', room: 'kiosk', at: [-12.4, -2.6], r: 1.2, text: 'לשבת ליד השולחן', run: (R) => R.sit({ x: -11.6, z: -2.62, yaw: 0, outX: -12.4, outZ: -2.2 }) },
      { id: 'wheel', room: 'captain', at: [13.2, -4.6], r: 1.2, text: 'לסובב את ההגה', run: (R) => { const o = R.props.wheel, a = o.rotation.z, t = R.t(); const st = R.every(0.03, () => { const k = Math.min(1, (R.t() - t) / 1.8); o.rotation.z = a - k * k * (3 - 2 * k) * 4.2; if (k >= 1) st(); }); R.say('cap', 'לאט. ספינה מקשיבה רק למי שלא ממהר.'); } },
      { id: 'map', room: 'captain', at: [12.6, -8.2], r: 1.3, text: 'לעיין במפת המפרץ', run: (R) => { R.shot({ x: 12.4, y: 2.1, z: -6.6, fov: 50 }, { x: 12.4, y: 2.2, z: -9.9 }, 5); return 'מהטיילת אל נמל הדייגים, מסביב לשרטון.'; } },
    ],
    ambience: [{ id: 'crowd', volume: 0.04 }],
    start() { ph = 0; boost = 0; gull = 0; },
    step(R, dt) { // הדגם שט הלוך ושוב (מעבורת דו־כיוונית: לא מסתובבת)
      boost = Math.max(0, boost - dt); ph += dt * (boost > 0 ? 0.3 : 0.07); const u = ph % 2, go = u < 1 ? u : 2 - u, e = Math.min(1, Math.max(0, (go - 0.08) / 0.84)), s = e * e * (3 - 2 * e), o = R.props.mini; o.position.set(-1.45 + s * 2.95, 0.785 + Math.sin(ph * 22) * 0.004, -5.4 + Math.sin(s * PI) * 0.28); o.rotation.y = -Math.atan2(0.28 * PI * Math.cos(s * PI), 2.95);
      gull = Math.max(0, gull - dt); const g = R.props.gull; g.position.y = 1.08 + Math.sin(Math.min(1, gull / 1.6) * PI) * 1.4; g.rotation.y = 0.4 + Math.sin(R.t() * 0.7) * 0.5;
    },
  };
};
