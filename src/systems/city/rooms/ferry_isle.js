// נמל הדייגים באי, מבנה 12: אולם ההגעה של המעבורת, משרד הנמל, ומחסן הדייגים — סירת דיג שלמה על עריסה, רשתות מהתקרה ומסגרת לתיקון רשתות.
// תיקון רשת — העבודה מהמשחק הקודם (074zzP_places · WORK): 45 דקות, 75 ש"ח, פעם ביום. סוגרים ארבעה קרעים אחד אחרי השני. אין כאן דיג (מערכת הדיג — מכונה אחרת).
import { m } from './kit_mat.js';
import { C, NAVY, WHITE, COP, ORG, ROPE, STEEL, BLK, LAMP, TEAK, T, logo, sailBoard, bayMap, lifebuoy, coil } from './ferry_art.js';
import { FARE, SIDES, buyTicket, ticketOf, sailings, hm } from './ferry_link.js';
import { clockNow, clockTo } from './trip.js';

const PI = Math.PI, STONE = m('stone', '#d6c7a6'), PLANK = m('slats', '#8f7048'), NET = m('perf', '#3f8f8a'), FISHB = m('flat', '#2f8fae', { gloss: 0.6 }), CRATE = m('veneer', '#b98a58');
export const NET_JOB = { mins: 45, pay: 75 };
const HOLES = [[-6.75, 1.5, 0.2, 0.5], [-5.35, 1.15, 0.41, 0.66], [-3.95, 1.7, 0.62, 0.4], [-2.55, 1.25, 0.83, 0.6]]; // x בעולם, גובה, ומקום בציור (u, v)
const NETB = { x0: -7.6, x1: -1.7, z: -17.9, y: 0.45, h: 2.3 };
/** רשת תלויה: בד רפוי בין נקודות, בצבע ים */
function drape(g, x0, x1, z, y, sag, h, mt, nx = 10) { for (let i = 0; i < nx; i++) { const u0 = i / nx, u1 = (i + 1) / nx, X = (u) => x0 + (x1 - x0) * u, Y = (u) => y - Math.sin(u * PI) * sag, Z = (u) => z + Math.sin(u * PI * 3) * 0.1; for (const s of [1, -1]) { const a = [X(u0), Y(u0) - h * (0.75 + 0.25 * Math.sin(u0 * 9)), Z(u0) + 0.12], b = [X(u1), Y(u1) - h * (0.75 + 0.25 * Math.sin(u1 * 9)), Z(u1) + 0.12], c = [X(u1), Y(u1), Z(u1)], d = [X(u0), Y(u0), Z(u0)]; if (s > 0) g.quad(a, b, c, d, [0, 0, 1], mt, [[u0 * 6, 0], [u1 * 6, 0], [u1 * 6, h], [u0 * 6, h]], 0.95); else g.quad(b, a, d, c, [0, 0, -1], mt, [[u1 * 6, 0], [u0 * 6, 0], [u0 * 6, h], [u1 * 6, h]], 0.8); } g.rod([X(u0), Y(u0), Z(u0)], [X(u1), Y(u1), Z(u1)], 0.022, ROPE, 4); if (i % 2) g.ball(X(u0), Y(u0) + 0.02, Z(u0), 0.07, 0.07, 0.07, ORG, 7, 5); } }
/** סירת דיג בגודל מלא (8.6 מ'), החרטום אל ‎-z המקומי */
function boat(g) {
  const L = 8.6, n = 12, half = (t) => 1.35 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (0.42 - t) / 0.42), 2.2))) * (t > 0.9 ? 1 - (t - 0.9) * 0.9 : 1), top = (t) => 2.05 + 0.55 * Math.pow(Math.max(0, 0.5 - t) * 2, 2), keel = (t) => 0.75 + 0.55 * Math.pow(Math.max(0, 0.3 - t) / 0.3, 2), Z = (t) => -L / 2 + L * t;
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; for (const s of [-1, 1]) { const w0 = half(a), w1 = half(b), rows = [[0, keel], [0.62, (t) => keel(t) + (top(t) - keel(t)) * 0.42], [1, top]]; for (let r = 0; r < 2; r++) { const p = (t, w, q) => [s * w * rows[q][0], rows[q][1](t), Z(t)], A = p(a, w0, r), B = p(b, w1, r), D = p(b, w1, r + 1), E = p(a, w0, r + 1), nn = [s * 0.9, r ? 0.1 : -0.4, -0.2], mt = r ? FISHB : m('flat', '#b8372a', { gloss: 0.4 }), uv = [[0, 0], [1, 0], [1, 1], [0, 1]]; if (s > 0) g.quad(B, A, E, D, nn, mt, uv); else g.quad(A, B, D, E, nn, mt, uv); }
    const E = [s * w0, top(a), Z(a)], D = [s * w1, top(b), Z(b)]; g.rod(E, D, 0.055, WHITE, 5); if (i > 1) g.quad([0, 1.75, Z(a)], [0, 1.75, Z(b)], [s * w1 * 0.95, 1.75, Z(b)], [s * w0 * 0.95, 1.75, Z(a)], [0, 1, 0], TEAK, [[0, 0], [0, 1], [1, 1], [1, 0]]); } }
  g.box(0, 0.62, 0.4, 0.14, 0.3, 6.4, m('flat', '#8a2a20')); g.box(0, 1.1, L / 2 - 0.04, 2.3, 0.95, 0.1, FISHB, { bottom: true });
  // בית ההגה, תורן ומנוף
  g.box(0, 1.75, 1.5, 1.7, 1.15, 1.9, WHITE, { bev: 0.03 }); g.box(0, 2.9, 1.5, 1.74, 0.75, 1.94, m('flat', '#27465a', { gloss: 0.9 })); for (const x of [-0.85, 0, 0.85]) for (const z of [0.55, 2.45]) g.box(x, 2.88, z, 0.09, 0.8, 0.09, WHITE); g.box(0, 3.65, 1.5, 2.0, 0.1, 2.2, ORG, { bev: 0.02, bottom: true }); g.rod([0, 3.7, 2.1], [0, 5.0, 2.1], 0.05, STEEL, 6); g.cyl(0, 5.0, 2.1, 0.07, 0.05, 0.12, LAMP, 8); g.rod([0, 1.8, -0.6], [0, 3.9, -0.6], 0.07, COP, 6); g.rod([0, 3.7, -0.6], [0.2, 3.1, -2.8], 0.04, COP, 5);
  for (const s of [-1, 1]) lifebuoy(g, s * 0.0 + s * 0.62, 2.32, 0.5, 0.22); g.cyl(0, 1.76, -2.6, 0.3, 0.3, 0.5, STEEL, 12); coil(g, -0.6, 1.76, -1.6, 0.26, 4);
  // העריסה
  for (const z of [-2.4, 0.2, 2.8]) { g.box(0, 0, z, 3.0, 0.28, 0.34, PLANK); for (const s of [-1, 1]) { g.rod([s * 1.35, 0.25, z], [s * 0.85, 1.25, z], 0.08, PLANK, 5); } g.box(0, 0.28, z, 0.4, 0.36, 0.34, PLANK); }
}
function mapNet(g, w, h, R) { // הרשת שעל המסגרת: מעוינים, וקרעים שעוד לא תוקנו
  g.clearRect(0, 0, w, h); const done = R.netJob ? R.netJob.done : R.mem.net === R.ctx.clock.day ? 15 : 0, hole = (x, y) => HOLES.some((q, i) => !(done & (1 << i)) && ((x - q[2] * w) / (w * 0.062)) ** 2 + ((y - (1 - q[3]) * h) / (h * 0.17)) ** 2 < 1), fixed = (x, y) => HOLES.some((q, i) => done & (1 << i) && ((x - q[2] * w) / (w * 0.066)) ** 2 + ((y - (1 - q[3]) * h) / (h * 0.18)) ** 2 < 1), S = h / 15;
  for (let i = -1; i < w / S + 1; i++) for (let j = 0; j < 15; j++) for (const d of [1, -1]) { const x0 = i * S, y0 = j * S + (d < 0 ? S : 0), x1 = x0 + S, y1 = j * S + (d < 0 ? 0 : S), mx = (x0 + x1) / 2, my = (y0 + y1) / 2; if (hole(mx, my)) continue; const f = fixed(mx, my); g.strokeStyle = f ? '#ffb04a' : '#5fb5ae'; g.lineWidth = f ? 4.6 : 3.6; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
  HOLES.forEach((q, i) => { if (done & (1 << i)) return; g.strokeStyle = '#e8c27a'; g.lineWidth = 4; for (let k = 0; k < 9; k++) { const a = k * 0.7 + i; g.beginPath(); g.moveTo(q[2] * w + Math.cos(a) * w * 0.06, (1 - q[3]) * h + Math.sin(a) * h * 0.165); g.lineTo(q[2] * w + Math.cos(a + 0.2) * w * 0.043, (1 - q[3]) * h + Math.sin(a + 0.2) * h * 0.115); g.stroke(); } });
}

export default (place) => {
  let sway = 0;
  const next = (R) => { const s = sailings('isle', R.tod(), 1)[0]; return s ? hm(s.min) : '05:40'; }, free = (R) => R.mem.net !== R.ctx.clock.day, left = (R) => (R.netJob ? HOLES.filter((q, i) => !(R.netJob.done & (1 << i))).length : 4);
  const mend = (i) => ({ id: 'net' + i, room: 'store', at: [HOLES[i][0], -16.9], r: 0.85, text: 'לתקן את הקרע', sub: (R) => `נשארו ${left(R)} · בסוף ₪${NET_JOB.pay}`, when: (R) => free(R) && !(R.netJob && R.netJob.done & (1 << i)), run: (R) => { R.netJob = R.netJob || { done: 0 }; R.work(1.9, 'מחט, חוט, קשר דייגים…', () => { R.netJob.done |= 1 << i; R.redraw('net'); R.sfx('click'); if (R.netJob.done !== 15) return; R.netJob = null; R.mem.net = R.ctx.clock.day; R.mem.nets = (R.mem.nets || 0) + 1; clockTo(R.ctx, clockNow(R.ctx) + NET_JOB.mins); R.earn(NET_JOB.pay, 'net'); R.sfx('coin'); R.redraw('net'); R.emit('ferry:net', { pay: NET_JOB.pay, day: R.mem.net }); R.say('mender', `יפה! ארבעה קרעים, אף חור. הנה ₪${NET_JOB.pay}. מחר תהיה רשת חדשה.`); }); } });
  return {
    id: place.id, style: 'wood',
    storeys: [{ id: 'g', y: 0, h: 4.2, horizon: 10, rooms: [
      { id: 'arrive', name: 'אולם ההגעה', r: [-8, -8.5, 6, 0], h: 4.2, floor: m('stone', '#b9ac8e'), wall: STONE, dado: m('slats', '#1f5f7c'), dadoH: 1.1, rail: TEAK, base: BLK, ceil: m('slats', '#cdb58a'), windows: [{ side: 's', a: 0.7, b: 4.0, y0: 0.9, y1: 2.9 }, { side: 's', a: 9.0, b: 13.2, y0: 0.9, y1: 2.9 }, { side: 'w', a: 0.8, b: 3.8, y0: 0.9, y1: 2.9 }], lamps: 'spot' },
      { id: 'office', name: 'משרד הנמל', r: [6, -8.5, 14, 0], h: 3.6, floor: m('wood', '#8a5f3b'), wall: m('plaster', '#e4eef0'), dado: m('slats', '#e9e2d0'), dadoH: 1.0, rail: NAVY, ceil: m('slats', '#efe6d0'), windows: [{ side: 'e', n: 2, w: 3.2, y0: 0.9, y1: 2.8 }, { side: 's', n: 1, w: 3 }], glass: [{ side: 'w', a: 4.2, b: 6.6, y0: 1.0, y1: 2.6 }], lamps: 'grid' },
      { id: 'store', name: 'מחסן הדייגים', r: [-8, -20, 14, -8.5], h: 6.2, floor: m('concrete', '#8f8f86'), wall: PLANK, dado: m('stone', '#b9ac8e'), dadoH: 1.0, base: BLK, ceil: m('slats', '#6f5637'), windows: [{ side: 'e', n: 3, w: 2.6, y0: 1.3, y1: 4.2 }, { side: 'n', a: 11, b: 14.5, y0: 1.4, y1: 4.4 }, { side: 'n', a: 16.5, b: 20, y0: 1.4, y1: 4.4 }], lamps: [-5, 0, 5, 10].flatMap((x) => [-11.5, -16.5].map((z) => ({ x, z, w: 0.7, d: 0.7, round: true, y: 4.7, power: 1.45, range: 4.2 }))) },
    ], doors: [{ at: [0, 0], w: 2.6, h: 2.6, kind: 'slide' }, { at: [6, -2.4], w: 1.1, sign: 'משרד הנמל', signBg: C.navy, color: '#1f5f7c' }, { at: [-1, -8.5], w: 3.4, h: 3.0, kind: 'open', frame: true, frameColor: '#5a3f24', sign: 'מחסן הדייגים', signBg: C.navy }] }],
    furnish: {
      arrive(K) {
        const G = K.G; for (const z of [-2.4, -5.6]) { G.box(-1, 3.75, z, 13.8, 0.3, 0.26, TEAK, { bottom: true }); for (const s of [-1, 1]) G.rod([s < 0 ? -7.9 : 5.9, 2.7, z], [s < 0 ? -6.7 : 4.7, 3.8, z], 0.08, TEAK, 5); }
        // סירת עץ חתוכה שהיא הדלפק של המעבורת
        K.put([-5.2, -5.4, PI / 2 + 0.0], 3.2, 0.9, 1.05, (g) => { for (let i = 0; i < 5; i++) g.box(0, 0.08 + i * 0.17, -0.32 + i * 0.012, 3.1 - Math.abs(2 - i) * 0.04, 0.155, 0.08, i % 2 ? m('flat', '#2f8fae') : WHITE); g.box(0, 0, 0.05, 3.0, 0.94, 0.6, m('veneer', '#7d5230')); g.box(0, 0.94, 0, 3.3, 0.06, 0.95, TEAK, { bev: 0.02 }); g.box(-1.2, 1.0, 0.1, 0.4, 0.2, 0.3, BLK); }); K.sign({ text: 'מעבורת · כרטיסים', x: -7.86, z: -5.4, y: 2.75, w: 3.2, h: 0.46, yaw: PI / 2, bg: C.navy, fg: '#ffe2b0', glow: 1 });
        K.tv(K.wall('n', 2.6, 0.04), { w: 3.2, h: 2.05, y: 1.35, id: 'sail', fps: 0.5, px: 620, draw: sailBoard('isle') }); K.sign({ x: 4.2, z: -8.38, y: 1.4, w: 2.5, h: 1.97, yaw: PI, px: 380, draw: logo, key: 'ferry-logo' });
        K.bench([3.6, -1.2, 0], { n: 4, color: '#1f5f86' }); K.bench([-5.4, -1.2, 0], { n: 3, color: '#1f5f86' }); K.sign({ text: 'ברוכים הבאים לאי\nמי שממהר — טעה במעבורת', x: 1.0, z: -4.0, y: 2.95, w: 3.6, h: 0.72, yaw: PI, bg: C.navy, fg: C.cream, fg2: '#ffd9a0' }); K.sign({ text: 'להתראות בטיילת\nלא לשכוח את הסל', x: 1.0, z: -3.9, y: 2.95, w: 3.6, h: 0.72, yaw: 0, bg: C.navy, fg: C.cream, fg2: '#ffd9a0' }); G.at(0, 0, 0, 0); for (const x of [-0.7, 2.7]) G.rod([x, 3.67, -3.95], [x, 4.2, -3.95], 0.02, ROPE, 4);
        K.put([4.6, -5.6, 0.2], 1.1, 0.8, 1.2, (g) => { for (const [x, y, z, w, h, d] of [[-0.25, 0, 0, 0.6, 0.4, 0.5], [0.35, 0, 0.05, 0.5, 0.55, 0.5], [-0.2, 0.4, 0, 0.5, 0.36, 0.42]]) { g.box(x, y, z, w, h, d, CRATE, { bev: 0.015 }); g.box(x, y + h * 0.4, z - d / 2 - 0.006, w, 0.05, 0.01, m('veneer', '#7d5730')); } g.ball(-0.2, 0.82, 0, 0.17, 0.09, 0.14, m('flat', '#f0b52e'), 8, 5); }); K.plant([5.2, -0.8, 0], { s: 1.1, pot: '#1f5f7c' }); for (const u of [5.2, 6.4]) K.put(K.wall('w', u, 0.1), 0, 0, 0, (g) => lifebuoy(g, 0, 1.75, 0, 0.3));
      },
      office(K) {
        K.desk([10.4, -4.6, PI / 2], { w: 2.1, color: '#8a5a33', body: '#6b3f22', chair: '#12314f', lamp: true }); K.tv(K.wall('n', 2.9, 0.04), { w: 3.6, h: 2.2, y: 1.0, id: 'bay', fps: 1, px: 640, draw: bayMap('isle') });
        // קשר, ולוח דגלי האיתות
        K.put(K.wall('n', 6.2, 0.3), 1.6, 0.6, 1.4, (g) => { g.box(0, 0, 0, 1.6, 0.78, 0.55, m('slats', '#6b3f22')); g.box(0, 0.78, 0, 1.64, 0.04, 0.6, TEAK); g.box(-0.3, 0.82, 0.05, 0.8, 0.42, 0.36, m('flat', '#39434d', { gloss: 0.4 }), { bev: 0.02 }); for (let i = 0; i < 4; i++) g.cyl(-0.58 + i * 0.19, 0.9, -0.15, 0.035, 0.035, 0.05, i ? STEEL : ORG, 8); g.box(-0.3, 1.05, -0.14, 0.6, 0.12, 0.01, m('flat', '#7fe08a', { glow: 0.8 })); g.box(0.5, 0.82, 0, 0.09, 0.2, 0.09, BLK); g.rod([0.5, 0.86, 0.06], [0.1, 0.84, 0.2], 0.012, BLK, 4); });
        K.sign({ x: 13.88, z: -4.25, y: 2.9, w: 3.0, h: 0.5, yaw: -PI / 2, px: 420, key: 'flags', draw: (g, w, h) => { g.fillStyle = '#e4eef0'; g.fillRect(0, 0, w, h); const F = [['#c8372d', '#fff'], ['#f2c230', '#12314f'], ['#fff', '#2f6fb5'], ['#12314f', '#f2c230'], ['#2f9b57', '#fff'], ['#fff', '#c8372d'], ['#2f6fb5', '#fff']]; F.forEach(([a, b], i) => { const x = w * (0.02 + i * 0.14), s = w * 0.115; g.fillStyle = a; g.fillRect(x, h * 0.12, s, h * 0.76); g.fillStyle = b; if (i % 3 === 0) g.fillRect(x + s / 2, h * 0.12, s / 2, h * 0.76); else if (i % 3 === 1) g.fillRect(x, h * 0.4, s, h * 0.22); else g.fillRect(x + s * 0.25, h * 0.32, s * 0.5, h * 0.36); }); } });
        K.shelf(K.wall('s', 1.2, 0.22), { kind: 'files', w: 1.3, h: 1.4, color: '#1f5f7c' }); K.shelf(K.wall('w', 7.6, 0.2), { kind: 'books', w: 1.4, h: 2.0 }); K.board(K.wall('s', 6.4, 0.03), { w: 1.6, h: 1.0 }); K.clock(K.wall('w', 3.4, 0.03)); K.sofa([12.6, -1.0, 0], { w: 1.7, color: '#1f5f86' });
        K.put([12.9, -6.9, -0.6], 0.6, 0.6, 1.6, (g) => { for (let i = 0; i < 3; i++) { const a = i * 2.09; g.rod([0, 1.2, 0], [Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38], 0.022, TEAK, 5); } g.rod([-0.05, 1.32, 0.35], [0.05, 1.42, -0.4], 0.055, COP, 10); }); // טלסקופ
      },
      store(K) {
        const G = K.G; for (const x of [-4.4, 1.2, 6.8, 12]) { G.box(x, 5.2, -14.25, 0.28, 0.34, 11.4, TEAK, { bottom: true }); G.rod([x, 5.3, -14.25], [x, 6.2, -14.25], 0.1, TEAK, 5); }
        K.put([5.2, -14.4, 0.35], 3.0, 8.4, 4, boat); K.sign({ text: 'שחף', x: 3.35, z: -13.48, y: 1.7, w: 0.95, h: 0.3, yaw: 0.35 - PI / 2, bg: '#2f8fae', fg: '#ffffff' });
        // הרשתות מהתקרה
        drape(G, -7.6, -1.0, -10.2, 4.9, 0.7, 1.1, NET); drape(G, -1.0, 4.0, -9.4, 5.0, 0.6, 1.0, m('perf', '#c98a3a')); drape(G, 7.4, 13.6, -10.0, 4.9, 0.8, 1.2, m('perf', '#4f7fae')); G.at(0, 0, 0, 0);
        // המסגרת והרשת לתיקון
        const F = NETB, w = F.x1 - F.x0; K.put([(F.x0 + F.x1) / 2, F.z + 0.12, 0], w + 0.3, 0.3, 2.9, (g) => { for (const s of [-1, 1]) { g.box(s * (w / 2 + 0.06), 0, 0, 0.12, 2.95, 0.12, TEAK); g.rod([s * (w / 2 + 0.06), 1.6, -0.02], [s * (w / 2 + 0.06), 0, -0.6], 0.04, TEAK, 5); } g.box(0, 2.8, 0, w + 0.24, 0.12, 0.12, TEAK, { bottom: true }); g.box(0, 0.32, 0, w + 0.24, 0.08, 0.08, TEAK, { bottom: true }); for (let i = 0; i <= 12; i++) g.ball(-w / 2 + (w * i) / 12, 2.78, 0.06, 0.055, 0.055, 0.055, ORG, 7, 5); });
        K.screen({ x: (F.x0 + F.x1) / 2, z: F.z + 0.2, y: F.y, w, h: F.h, yaw: PI, px: 900, fps: 0.3, id: 'net', round: true, draw: (g, W, H, t, R) => mapNet(g, W, H, R) }); K.sign({ text: 'פינת הרשתות', x: (F.x0 + F.x1) / 2, z: -19.86, y: 3.5, w: 2.8, h: 0.44, yaw: PI, bg: C.navy, fg: '#ffe2b0' });
        for (const x of [-6.9, -3.6]) K.chair([x, -15.4, 0], { kind: 'stool', color: '#8a5a33', tex: 'veneer' }); K.put([-5.2, -15.2, 0], 0.7, 0.5, 0.6, (g) => { g.box(0, 0, 0, 0.7, 0.42, 0.45, CRATE); for (let i = 0; i < 3; i++) g.cyl(-0.2 + i * 0.2, 0.42, 0, 0.07, 0.07, 0.14, [NET, ORG, ROPE][i], 10); });
        // ארגזים, חביות, מצופים וחבלים
        for (let i = 0; i < 7; i++) K.put([11.0 + (i % 3) * 0.95, -18.9 + Math.floor(i / 3) * 0.0, 0], i < 3 ? 0.85 : 0, i < 3 ? 0.62 : 0, 0.9, (g) => { const y = Math.floor(i / 3) * 0.4; g.box(0, y, 0, 0.84, 0.36, 0.6, i % 2 ? CRATE : m('flat', '#2f8fae'), { bev: 0.02 }); g.box(0, y + 0.3, 0, 0.74, 0.02, 0.5, m('flat', '#dfeff4')); });
        for (let i = 0; i < 9; i++) G.rod([-7.6 + i * 0.32, 3.1 - (i % 3) * 0.2, -8.75], [-7.6 + i * 0.32, 3.4, -8.62], 0.012, ROPE, 4), G.ball(-7.6 + i * 0.32, 2.95 - (i % 3) * 0.2, -8.78, 0.13, 0.16, 0.13, [ORG, WHITE, m('flat', '#f2c230')][i % 3], 9, 6);
        for (const [x, z] of [[-7.2, -12.4], [-6.5, -12.9], [0.8, -19.2]]) K.put([x, z, 0], 0.62, 0.62, 0.95, (g) => { g.cyl(0, 0, 0, 0.27, 0.31, 0.45, m('veneer', '#7d5230'), 14); g.cyl(0, 0.45, 0, 0.31, 0.27, 0.45, m('veneer', '#7d5230'), 14); for (const y of [0.18, 0.7]) g.cyl(0, y, 0, 0.312, 0.312, 0.05, STEEL, 14); }); K.put([9.4, -10.0, 0], 1.0, 1.0, 0.5, (g) => { coil(g, 0, 0, 0, 0.42, 7); }); K.put([8.0, -9.4, 0], 0.8, 0.8, 0.5, (g) => { coil(g, 0, 0, 0, 0.34, 5); });
        K.put(K.wall('e', 9.4, 0.45), 3.4, 0.85, 1.6, (g) => { g.box(0, 0.8, 0, 3.4, 0.08, 0.8, TEAK, { bottom: true }); for (const x of [-1.55, 1.55]) g.box(x, 0, 0, 0.12, 0.8, 0.7, TEAK); g.box(-1.0, 0.88, 0, 0.5, 0.3, 0.3, m('flat', '#c8372d'), { bev: 0.02 }); g.cyl(0.2, 0.88, 0.1, 0.12, 0.12, 0.2, COP, 10); g.box(0.95, 0.88, 0, 0.7, 0.14, 0.4, m('flat', '#3d6187'), { bev: 0.02 }); }); K.prop('lamp', [1.2, -14.2, 0], (g) => { g.rod([0, 0.3, 0], [0, 1.0, 0], 0.012, ROPE, 4); g.cyl(0, 0, 0, 0.12, 0.12, 0.26, m('flat', '#ffd98a', { glow: 0.9 }), 10); g.cyl(0, 0.26, 0, 0.16, 0.04, 0.12, COP, 10); }, { y: 4.1 });
      },
    },
    people: [
      { id: 'clerk', role: 'seller', v: 4, room: 'arrive', at: [-6.25, -5.0, PI / 2], do: 'talk', name: 'סימון מהרציף', lines: (R) => (ticketOf(R.ctx) ? [`הכרטיס שלך בסדר. יוצאים ב-${next(R)}.`] : ['הגעתם לאי. השעון כאן הולך, אבל לא רץ.', `חזרה לטיילת? ארבעים שקל, והבאה ב-${next(R)}.`]) },
      { id: 'brother', role: 'elder', v: 2, room: 'arrive', at: { x: 3.32, z: -1.2, yaw: 0, sit: true }, name: 'סבא מרדכי', lines: ['אני מחכה לאח שלי. הוא תמיד בהפלגה הבאה.'] }, { id: 'kid', role: 'boy', v: 4, room: 'arrive', roam: [[1.0, -6.4, 0], [-2.6, -2.4, PI / 2], [-1, -10.4, 0]], wait: [3, 7], name: 'שמעון הקטן', lines: ['הסירה במחסן? היא של אבא. היא ישנה בחורף.'] },
      { id: 'master', role: 'officer', v: 3, room: 'office', at: { x: 9.65, z: -4.6, yaw: PI / 2, sit: true }, do: 'type', name: 'מנהל הנמל, עמרם', lines: ['כל סירה שיוצאת נרשמת. כל סירה שחוזרת — מקבלת תה.', 'שישה מעגנים, שבע סירות. אל תשאל.'] },
      { id: 'mender', role: 'worker', v: 6, room: 'store', at: [-1.1, -16.4, -PI / 2], name: 'שלמה מתקן הרשתות', lines: (R) => (free(R) ? ['ארבעה קרעים. דג גדול, או סלע קטן. תן יד, יש שכר.', 'מחט מלמעלה, חוט מלמטה, וקשר אחד שלא מתווכח.'] : ['הרשת שלמה. מחר הים יקרע אותה שוב, ברוך השם.']) },
      { id: 'carp', role: 'worker', v: 7, room: 'store', roam: [[2.4, -12.6, PI / 2], [8.3, -15.6, -PI / 2], [2.7, -17.6, PI / 2]], wait: [5, 10], name: 'הנגר, ששון', lines: ['ה"שחף" בת שלושים. מחליפים לה קרש, לא אופי.'] },
      { id: 'hand', role: 'worker', v: 2, room: 'store', at: [11.2, -17.9, 0], do: 'talk', extra: true },
    ],
    actions: [
      { id: 'back', room: 'arrive', at: [-3.9, -5.4], r: 1.4, text: (R) => (ticketOf(R.ctx) ? 'לשאול מתי יוצאים' : `כרטיס חזרה לטיילת — ₪${FARE}`), sub: (R) => 'ההפלגה הבאה: ' + next(R), run: (R) => { if (ticketOf(R.ctx)) { R.say('clerk', `ב-${next(R)}. יש זמן לראות את המחסן.`); return; } if (buyTicket(R, 'isle')) R.say('clerk', `כרטיס אל ${SIDES.city.name}. ב-${next(R)} מהרציף.`); } },
      { id: 'sailb', room: 'arrive', at: [-5.2, -7.4], r: 1.2, text: 'לקרוא בלוח ההפלגות', run: (R) => { R.shot({ x: -5.4, y: 2.2, z: -4.9, fov: 48 }, { x: -5.4, y: 2.4, z: -8.4 }, 4); } },
      { id: 'sit', room: 'arrive', at: [3.6, -2.0], r: 1.2, text: 'לשבת רגע', run: (R) => R.sit({ x: 3.88, z: -1.2, yaw: 0, outX: 3.88, outZ: -2.1 }) },
      { id: 'radio', room: 'office', at: [12.0, -7.3], r: 1.2, text: 'להקשיב בקשר', run: (R) => { R.sfx('click'); const L = ['"דג הזהב לנמל: שלושה ארגזים ושחף אחד על הסיפון."', '"נמל, כאן המעבורת. רוח קלה, נוסעים רעבים."', '"הדקל לנמל: מישהו ראה את הכובע שלי?"']; return L[(R.mem.rad = (R.mem.rad || 0) + 1) % L.length]; } },
      { id: 'map', room: 'office', at: [8.9, -7.4], r: 1.2, text: 'לעיין במפת המפרץ', run: (R) => { R.shot({ x: 8.9, y: 2.0, z: -5.4, fov: 50 }, { x: 8.9, y: 2.1, z: -8.4 }, 5); } },
      { id: 'tele', room: 'office', at: [12.4, -6.2], r: 0.9, text: 'להציץ בטלסקופ', run: (R) => { R.shot({ x: 12.9, y: 1.7, z: -6.6, fov: 26 }, { x: 18, y: 1.75, z: -6.2 }, 4.5); return 'הטיילת, הגלגל, ומישהו שמנופף. אולי אליך.'; } },
      ...HOLES.map((q, i) => mend(i)),
      { id: 'boat', room: 'store', at: [2.6, -13.2], r: 1.5, text: 'להבריש את הסירה', run: (R) => R.work(2.2, 'מברישים את הדופן…', () => { R.sfx('click'); R.say('carp', ['עוד שכבה, והיא תברח לים לבד.', 'יפה. עכשיו גם אתה כחול.'][(R.mem.br = (R.mem.br || 0) + 1) % 2]); }) },
      { id: 'look', room: 'store', at: [8.6, -11.8], r: 1.4, text: 'להקיף את ה"שחף" במבט', run: (R) => { R.shot({ x: 1.6, y: 3.4, z: -9.6, to: { x: 9.6, y: 3.2, z: -10.4 }, fov: 55 }, { x: 5.2, y: 1.8, z: -14.2 }, 5); } },
    ],
    start(R) { sway = 0; R.netJob = null; },
    step(R, dt) { sway += dt; const o = R.props.lamp; o.rotation.z = Math.sin(sway * 1.1) * 0.09; },
  };
};
void T;
