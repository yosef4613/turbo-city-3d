// מלון שדה התעופה מבפנים (r8-lobbies): קבלה 24 שעות, טרקלין עם לוח טיסות, וחדר ללינה. המחיר והשינה — כמו במלון המפרש (hotel.js: ₪120, קמים ב-07:00).
import { m } from './kit_mat.js';
import { liftDoor } from './kit_lift.js';

const PI = Math.PI, PRICE = 120, F = '"Rubik","Assistant","Arial Hebrew",Arial,sans-serif', PURPLE = '#2b2440', GOLD = '#e2c27a';
const FL = [['TC 204', 'חיפה הישנה', '40'], ['TC 118', 'אילת', '65'], ['TC 330', 'גבעת הצפון', '90'], ['TC 071', 'האי הרחוק', '125']];
const flights = (g, w, h, t, R) => {
  g.fillStyle = '#0d1420'; g.fillRect(0, 0, w, h); g.fillStyle = GOLD; g.fillRect(0, 0, w, h * 0.16); g.direction = 'rtl'; g.textBaseline = 'middle'; g.fillStyle = PURPLE; g.textAlign = 'center'; g.font = `800 ${h * 0.1}px ${F}`; g.fillText('הטיסות הבאות', w / 2, h * 0.085);
  const now = Math.floor((R && R.tod ? R.tod() : 12) * 60);
  FL.forEach(([n, to, d], i) => { const y = h * (0.29 + i * 0.18), at = (Math.ceil(now / 15) * 15 + +d) % 1440; if (i % 2) { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, y - h * 0.09, w, h * 0.18); } g.fillStyle = '#f3efe4'; g.textAlign = 'right'; g.font = `600 ${h * 0.09}px ${F}`; g.fillText(to, w * 0.95, y, w * 0.45); g.textAlign = 'center'; g.fillText(n, w * 0.38, y); g.fillStyle = GOLD; g.textAlign = 'left'; g.fillText(`${Math.floor(at / 60)}:${String(at % 60).padStart(2, '0')}`, w * 0.05, y); });
};
export default {
  style: 'lobby',
  storeys: [
    { id: 'g', y: 0, h: 4, rooms: [{ id: 'lobby', name: 'הקבלה', r: [-9, -12, 9, 0], h: 4, floor: m('marble', '#d8cdb8'), wall: m('plaster', '#efe6d4'), dado: m('veneer', '#5b4632'), dadoH: 1.1, windows: [{ side: 's', a: 1, b: 6, y0: 0.5, y1: 3 }, { side: 's', a: 12, b: 17, y0: 0.5, y1: 3 }], lamps: 'spot' }], doors: [{ at: [0, 0], w: 2.6, h: 2.6, kind: 'slide' }] },
    { id: 'r', y: 5, h: 2.9, rooms: [
      { id: 'room', name: 'חדר 12', r: [-3, -7, 3, 0], h: 2.9, floor: m('carpet', '#6b5f86'), wall: m('plaster', '#efe8dc'), windows: [{ side: 'n', n: 2 }], lamps: 'spot' }] },
  ],
  furnish: {
    lobby(K) {
      K.counter([0, -9.0, PI], { w: 5.4, n: 2, color: PURPLE, top: '#efe9dc', glow: GOLD, tex: 'veneer' });
      K.sign({ text: 'מלון השדה · קבלה 24 שעות', x: 0, z: -11.84, y: 2.6, w: 5.2, h: 0.8, yaw: PI, bg: PURPLE, fg: GOLD }); liftDoor(K, 'n', 2.2, 'לחדרים');
      K.tv(K.wall('e', 3.4, 0.04), { w: 3.0, h: 1.8, y: 1.4, id: 'flights', fps: 0.5, draw: flights });
      for (const z of [-2.0, -4.6]) K.sofa([5.6, z, z < -3 ? PI : 0], { w: 2.4, tex: 'leather', color: '#6b4f8a' }); K.rug(5.6, -3.3, 4, 3.4, { color: GOLD });
      for (const z of [-2.6, -5.0]) K.table([-5.6, z, 0], { w: 1.2, d: 1.2, chairs: 2, color: '#a9743f' }); K.vending([-8.45, -8.4, PI / 2], { color: PURPLE }); K.clock(K.wall('w', 2.4, 0.03));
      K.plant([-8.2, -0.9, 0], { s: 1.4 }); K.plant([8.2, -0.9, 0], { s: 1.4 }); K.plant([8.2, -11, 0], { s: 1.2 });
      K.put([3.8, -7.4, 0.3], 1.0, 0.6, 1.7, (g) => { g.box(0, 0.12, 0, 1.0, 0.06, 0.6, m('metal', '#d0a24a', { gloss: 0.8 }), { bottom: true }); for (const s of [-1, 1]) g.rod([s * 0.46, 0.15, 0], [s * 0.46, 1.65, 0], 0.02, m('metal', '#d0a24a', { gloss: 0.8 }), 6); g.rod([-0.46, 1.65, 0], [0.46, 1.65, 0], 0.02, m('metal', '#d0a24a', { gloss: 0.8 }), 6); g.box(-0.2, 0.18, 0, 0.5, 0.62, 0.3, m('leather', '#7a4a2a'), { bev: 0.04 }); g.box(0.25, 0.18, 0, 0.36, 0.44, 0.28, m('fabric', '#2f5d8a'), { bev: 0.04 }); });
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
