// מלון שדה התעופה מבפנים (r8-lobbies): קבלה 24 שעות, טרקלין עם לוח טיסות, וחדר ללינה. המחיר והשינה — כמו במלון המפרש (hotel.js: ₪120, קמים ב-07:00).
import { m } from './kit_mat.js';
import { liftDoor } from './kit_lift.js';
import * as P from './apt_parts_c.js';

const PI = Math.PI, PRICE = 120, F = '"Rubik","Assistant","Arial Hebrew",Arial,sans-serif', PURPLE = '#2b2440', GOLD = '#e2c27a';
const FL = [['TC 204', 'חיפה הישנה', '40'], ['TC 118', 'אילת', '65'], ['TC 330', 'גבעת הצפון', '90'], ['TC 071', 'האי הרחוק', '125']];
const flights = (g, w, h, t, R) => {
  g.fillStyle = '#0d1420'; g.fillRect(0, 0, w, h); g.fillStyle = GOLD; g.fillRect(0, 0, w, h * 0.16); g.direction = 'rtl'; g.textBaseline = 'middle'; g.fillStyle = PURPLE; g.textAlign = 'center'; g.font = `800 ${h * 0.1}px ${F}`; g.fillText('הטיסות הבאות', w / 2, h * 0.085);
  const now = Math.floor((R && R.tod ? R.tod() : 12) * 60);
  FL.forEach(([n, to, d], i) => { const y = h * (0.29 + i * 0.18), at = (Math.ceil(now / 15) * 15 + +d) % 1440; if (i % 2) { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, y - h * 0.09, w, h * 0.18); } g.fillStyle = '#f3efe4'; g.textAlign = 'right'; g.font = `600 ${h * 0.09}px ${F}`; g.fillText(to, w * 0.95, y, w * 0.45); g.textAlign = 'center'; g.fillText(n, w * 0.38, y); g.fillStyle = GOLD; g.textAlign = 'left'; g.fillText(`${Math.floor(at / 60)}:${String(at % 60).padStart(2, '0')}`, w * 0.05, y); });
};
const GO = m('metal', '#d0a24a', { gloss: 0.8 }), ST = m('metal', '#c3cbd0', { gloss: 0.8 }), DK = m('flat', '#1d1f24', { gloss: 0.4 });
const bag = (g, x, y, z, w, h, d, c) => { const b = m('flat', c, { gloss: 0.45 }); g.box(x, y, z, w, h, d, b, { bev: 0.045, bottom: true }); for (let i = 0; i < 4; i++) g.box(x - w * 0.33 + i * w * 0.22, y + 0.05, z - d / 2 - 0.006, 0.02, h - 0.12, 0.012, m('flat', c, { gloss: 0.8 })); g.box(x, y + h, z, 0.14, 0.03, 0.03, DK); };
export default {
  style: 'lobby',
  storeys: [
    { id: 'g', y: 0, h: 4, rooms: [{ id: 'lobby', name: 'הקבלה', r: [-9, -12, 9, 0], h: 4, floor: m('marble', '#d8cdb8'), wall: m('plaster', '#efe6d4'), dado: m('veneer', '#5b4632'), dadoH: 1.1, windows: [{ side: 's', a: 1, b: 6, y0: 0.5, y1: 3 }, { side: 's', a: 12, b: 17, y0: 0.5, y1: 3 }], lamps: 'spot' }], doors: [{ at: [0, 0], w: 2.6, h: 2.6, kind: 'slide' }] },
    { id: 'r', y: 5, h: 2.9, rooms: [
      { id: 'room', name: 'חדר 12', r: [-3, -7, 3, 0], h: 2.9, floor: m('carpet', '#6b5f86'), wall: m('plaster', '#efe8dc'), windows: [{ side: 'n', n: 2 }], lamps: 'spot' }] },
  ],
  furnish: {
    lobby(K) {
      // הקבלה: קיר פסי עץ מואר, דלפק ארוך, ושטיח שמוביל אליו מהדלת
      P.slatWall(K, 'n', 4.6, 13.4, { h: 3.7, m: m('veneer', '#7a4f30', { gloss: 0.25 }) }); K.counter([0, -9.0, PI], { w: 5.4, n: 2, color: PURPLE, top: '#efe9dc', glow: GOLD, tex: 'veneer' });
      K.sign({ text: 'מלון השדה · קבלה 24 שעות', x: 0, z: -11.78, y: 2.6, w: 5.2, h: 0.8, yaw: PI, bg: PURPLE, fg: GOLD }); K.put([0, -11.86, PI], 0, 0, 0, (g) => { for (const y of [2.52, 3.42]) g.box(0, y, 0, 5.5, 0.05, 0.08, GO, { bottom: true }); }); liftDoor(K, 'n', 2.2, 'לחדרים');
      P.rug(K, 0, -4.3, 2.5, 6.6, { color: '#4a3a6e', border: GOLD, bw: 0.14 }); for (const s of [-1, 1]) P.sconce(K, 'n', 9 + s * 4.7, 1.9, GO);
      P.cove(K, { w: 0.9, drop: 0.2 }); for (const x of [-3.1, 3.1]) for (const z of [-2.9, -5.9]) K.column([x, z, 0], { round: true, w: 0.46, color: '#efe6d4' }); P.pendant(K, 0, -4.6, 2.95, 'rings', { m: GO, rings: [[0.95, 0], [0.66, 0.25], [0.38, 0.48]] });
      // הטרקלין: ספות סביב שולחן, מול לוח הטיסות
      K.tv(K.wall('e', 3.4, 0.04), { w: 3.0, h: 1.8, y: 1.4, id: 'flights', fps: 0.5, draw: flights });
      P.rug(K, 5.9, -3.3, 4.2, 4.2, { color: '#e8dcc4', border: '#6b4f8a', bw: 0.16 }); for (const [z, a] of [[-1.55, 0], [-5.05, PI]]) P.sofa(K, [5.7, z, a], { w: 2.6, color: '#6b4f8a', pil: [GOLD, '#efe6d4', '#2f8a84'], legs: GO }); P.lounge(K, [4.05, -3.3, -PI / 2], { color: '#2f8a84', tex: 'leather' });
      P.coffee(K, [5.9, -3.3, 0], { round: true, w: 1.25, top: m('marble', '#f3eee2', { gloss: 0.8 }), leg: GO, set: (g, h) => { P.vase(g, 0.1, h, 0.05, 1.1, '#6b4f8a', true); P.pile(g, -0.3, h, 0.1, 3, 5); for (const [x, z] of [[0.35, -0.2], [-0.15, -0.35]]) P.mug(g, x, h, z, '#ffffff'); } }); P.floorLamp(K, [8.2, -5.7, 0], { m: GO }); P.tree(K, [8.3, -1.0, 0], { s: 1.45, kind: 'ficus', pot: PURPLE }); P.tree(K, [8.2, -7.6, 0], { s: 1.3, kind: 'olive', pot: GOLD, seed: 9 });
      // פינת הבוקר: בר קפה, שולחנות עגולים וכיסאות מרופדים
      K.put([-8.45, -5.0, -PI / 2], 3.2, 0.6, 1.0, (g) => { g.box(0, 0, 0, 3.1, 0.9, 0.55, m('veneer', '#5b4632'), { front: m('slats', '#7a4f30') }); g.box(0, 0.9, -0.03, 3.2, 0.05, 0.64, m('marble', '#f3eee2', { gloss: 0.8 }), { bottom: true, bev: 0.012 }); g.box(-1.0, 0.95, 0.05, 0.62, 0.46, 0.4, ST, { bev: 0.04 }); g.box(-1.0, 1.05, -0.16, 0.5, 0.12, 0.03, DK); for (const x of [-1.12, -0.88]) g.rod([x, 1.2, -0.14], [x, 1.14, -0.26], 0.018, DK, 6); for (let i = 0; i < 8; i++) P.mug(g, -0.45 + (i % 4) * 0.13, 0.95, i < 4 ? -0.02 : 0.12, i % 3 ? '#ffffff' : '#6b4f8a'); g.cyl(0.45, 0.95, 0, 0.2, 0.2, 0.02, ST, 20); for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.045 * Math.sqrt(i) * 1.3; g.ball(0.45 + Math.cos(a) * r, 1.0, Math.sin(a) * r, 0.062, 0.04, 0.05, m('flat', i % 2 ? '#c9803a' : '#e0a85a'), 9, 6); } for (let i = 0; i < 9; i++) g.ball(1.08 + ((i % 3) - 1) * 0.1, 1.02 + (i > 6 ? 0.08 : 0), (((i / 3) | 0) - 1) * 0.1, 0.055, 0.055, 0.055, m('flat', ['#d8452f', '#e8a02e', '#6fa03a'][i % 3], { gloss: 0.4 }), 9, 7); });
      P.shelf(K, 'w', 5.0, 1.75, 2.8, { set: (g, y) => { for (let i = 0; i < 10; i++) g.cyl(-1.2 + i * 0.26, y, 0, 0.055, 0.045, 0.2 + (i % 3) * 0.05, m('flat', ['#6b4f8a', '#e2c27a', '#2f8a84', '#efe6d4'][i % 4], { gloss: 0.6 }), 12); } });
      K.sign({ text: 'קפה של בוקר · גם בלילה', x: -8.9, z: -5.0, y: 2.35, w: 2.8, h: 0.42, yaw: -PI / 2, bg: PURPLE, fg: GOLD });
      for (const [x, z] of [[-5.6, -2.3], [-6.0, -5.6]]) { K.put([x, z, 0], 0.8, 0.8, 0.75, (g) => { g.cyl(0, 0, 0, 0.28, 0.26, 0.03, GO, 20); g.cyl(0, 0.03, 0, 0.035, 0.035, 0.68, GO, 10); g.cyl(0, 0.71, 0, 0.48, 0.48, 0.04, m('marble', '#f3eee2', { gloss: 0.8 }), 28, { bottom: true }); P.vase(g, 0, 0.75, 0, 0.55, '#2f8a84', true); P.mug(g, 0.25, 0.75, 0.1, '#ffffff'); }); for (const a of [0.4, 2.5, 4.6]) P.chair(K, [x + Math.sin(a) * 0.82, z + Math.cos(a) * 0.82, a], { color: '#6b4f8a' }); P.pendant(K, x, z, 2.15, 'dome', { m: GO, s: 1.2 }); }
      K.vending([-8.45, -8.4, -PI / 2], { color: PURPLE }); K.clock(K.wall('w', 2.0, 0.03)); P.tree(K, [-8.2, -0.9, 0], { s: 1.45, kind: 'ficus', pot: PURPLE, seed: 3 });
      for (const [a, b] of [[0.7, 6.3], [11.7, 17.3]]) P.drapes(K, 's', a, b, { color: '#8a72a8', rod: GO, w: 0.75, h: 3.5 });
      // מטוס נוסעים תלוי מעל הטרקלין
      K.put([-4.6, -3.9, 0.7], 0, 0, 0, (g) => { const y = 3.05, W = m('flat', '#f7f5ef', { gloss: 0.6 }), V = m('flat', '#6b4f8a', { gloss: 0.6 }); g.ball(0, y, 0, 0.17, 0.17, 1.15, W, 16, 12); g.ball(0, y + 0.06, -0.93, 0.08, 0.06, 0.12, DK, 10, 6); for (const s of [-1, 1]) { P.beam(g, [s * 0.08, y - 0.05, -0.05], [s * 1.15, y + 0.03, 0.42], 0.3, 0.025, W); P.beam(g, [s * 0.04, y + 0.05, 0.92], [s * 0.42, y + 0.07, 1.1], 0.16, 0.02, V); g.ball(s * 0.46, y - 0.13, 0.02, 0.07, 0.07, 0.17, V, 10, 7); g.rod([s * 0.3, y, 0.1], [s * 0.3, 4, 0.1], 0.005, DK, 3); } P.beam(g, [0, y + 0.1, 0.85], [0, y + 0.52, 1.12], 0.03, 0.24, V, [0, 0, 1]); });
      // עגלת המזוודות של שמריה, ומזוודות שמחכות
      K.put([3.8, -7.9, 0.3], 1.1, 0.65, 1.7, (g) => { g.box(0, 0.12, 0, 1.1, 0.06, 0.62, GO, { bottom: true }); for (const s of [-1, 1]) { g.rod([s * 0.5, 0.15, 0], [s * 0.5, 1.5, 0], 0.022, GO, 8); for (const z of [-0.24, 0.24]) g.ball(s * 0.44, 0.06, z, 0.06, 0.06, 0.03, DK, 10, 7); } let q = [-0.5, 1.5, 0]; for (let i = 1; i <= 10; i++) { const a = PI - (i / 10) * PI, t = [Math.cos(a) * 0.5, 1.5 + Math.sin(a) * 0.3, 0]; g.rod(q, t, 0.022, GO, 8); q = t; } bag(g, -0.24, 0.18, 0, 0.44, 0.62, 0.28, '#7a4a2a'); bag(g, 0.25, 0.18, 0, 0.4, 0.46, 0.26, '#2f5d8a'); bag(g, 0.2, 0.67, 0, 0.36, 0.28, 0.22, '#c8392b'); });
      for (const [x, z, c, h, a] of [[3.9, -1.0, '#2f8a84', 0.62, 0.2], [4.35, -0.8, '#e2a83a', 0.5, -0.1], [-3.9, -10.6, '#c8392b', 0.66, 0.4]]) K.put([x, z, a], 0.46, 0.3, 0.7, (g) => { bag(g, 0, 0.05, 0, 0.42, h, 0.26, c); for (const s of [-1, 1]) { g.rod([s * 0.1, h, 0.09], [s * 0.1, h + 0.36, 0.09], 0.009, ST, 5); g.ball(s * 0.15, 0.03, 0, 0.03, 0.03, 0.03, DK, 8, 5); } g.rod([-0.1, h + 0.36, 0.09], [0.1, h + 0.36, 0.09], 0.016, DK, 6); });
    },
    room(K) {
      K.bed([-1.4, -5.2, PI], { w: 1.6, color: '#6b4f8a' }); K.desk([2.2, -4.8, PI / 2], { w: 1.4, color: '#a9743f', body: '#5b4632', chair: '#6b4f8a' }); K.shelf(K.wall('e', 1.4, 0.25), { kind: 'cabinet', w: 1.6, h: 2.0 }); K.plant([-2.6, -0.6, 0], { s: 0.9 }); K.rug(-0.2, -3.2, 2.2, 2.4, { color: '#c9b6e0' }); liftDoor(K, 's', 1.5, 'מעלית');
    },
  },
  people: [
    { id: 'clerk', role: 'clerk', v: 2, room: 'lobby', at: [0, -9.9, PI], do: 'talk', name: 'פקיד הקבלה, אלחנן', lines: ['ברוך הבא למלון השדה. חדר שקט, או חדר עם מטוסים?', 'המיטה עולה 120, והשקט חינם.'] },
    { id: 'porter', role: 'worker', v: 3, room: 'lobby', at: [2.6, -6.8, PI + 0.6], name: 'הסבל, שמריה', lines: ['המזוודה הכי כבדה שסחבתי? ספרים. תמיד ספרים.'] },
    { id: 'guest', role: 'visitor', v: 2, room: 'lobby', at: [-4.2, -3.4, 0.6], name: 'אורח', lines: ['הטיסה שלי רק בבוקר. בינתיים התה פה מצוין.'], extra: true },
  ],
  actions: [
    { id: 'book', room: 'lobby', at: [0, -7.7], r: 1.8, text: (R) => (R.mem.booked ? 'לעלות לחדר 12' : `לשכור חדר ללילה · ₪${PRICE}`), run: (R) => { if (!R.mem.booked) { if (!R.pay(PRICE, 'night')) return; R.mem.booked = 1; R.sfx('ding'); R.say('clerk', 'חדר 12, הנה המפתח. לילה טוב!'); } R.travel({ x: -1.5, z: -1.4, yaw: 0 }, 1, 'חדר 12'); } },
    { id: 'lift', room: 'lobby', at: [-6.8, -10.8], r: 1.4, text: 'מעלית — לחדרים', run: (R) => { if (!R.mem.booked) { R.say('clerk', 'קודם לוקחים חדר אצלי, בדלפק.'); return; } R.travel({ x: -1.5, z: -1.4, yaw: 0 }, 1, 'חדר 12'); } },
    { id: 'board', room: 'lobby', at: [7.4, -3.4], r: 1.5, text: 'לראות את לוח הטיסות', run: (R) => { R.shot({ x: 5.4, y: 2.0, z: -3.4, fov: 50 }, { x: 8.9, y: 2.3, z: -3.4 }, 3.6); } },
    { id: 'sleep', room: 'room', at: [0.1, -5.0], r: 1.6, storey: 1, text: 'לישון עד הבוקר', sub: 'חדר 12', run: (R) => { const why = R.call('missions', 'noSleep'); if (why) return why; R.work(2.4, 'ישנים…', () => { R.mem.booked = 0; R.call('core', 'setTime', 7, (R.ctx.clock && R.ctx.clock.day ? R.ctx.clock.day : 1) + 1); R.toast('בוקר טוב! 07:00, והמטוס הראשון כבר באוויר'); }); } },
    { id: 'down', room: 'room', at: [-1.5, -1.0], r: 1.3, storey: 1, text: 'מעלית — לקבלה', run: (R) => { R.travel({ x: -5, z: -9.8, yaw: PI }, 0, 'הקבלה'); } },
  ],
};
