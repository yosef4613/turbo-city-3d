// "המתכון האבוד" — חדר הבריחה הקל (r9-escape-easy): מפעל השוקולד קוביה, ועוד שלושה חדרים מאחור. התפאורה: escape/choco/set.js · המשחק: escape/choco/game.js.
// נכנסים רק מ-escape/choco.def.js. choco.js (המפעל הרגיל, המשימה m46) לא משתנה.
import { m } from './kit_mat.js';
import { LOGO } from './entrance_make.js';
import { PI, LOCKS } from '../../escape/choco/data.js';
import { furnish, GOLD, DKW } from '../../escape/choco/set.js';
import { createGame, fresh } from '../../escape/choco/game.js';
// נחי בן שמונה: נמוך, חולצה תכולה, והכיפה שלו נתפרת על הראש ב-escape/choco/kippah.js
const NACHI = {
  id: 'choco-nachi', height: 1.2, age: 8, build: { width: 0.93, belly: 0 }, skin: '#ddb08c', hair: { style: 'slick', color: '#4a3220' }, beard: { style: 'none' },
  outfit: { top: 'shirt', shirt: '#4fa3dc', main: '#2f3b4a', trousers: '#2f3b4a', shoes: '#1c1512' },
  accessories: ['peyot'], anim: { posture: 0.05, energy: 0.95, gesture: 'lively' },
};

const tile = (c) => m('tile', c), wall = (c) => m('plaster', c);
const lamps = (xs, zs, y, o = {}) => xs.flatMap((x) => zs.map((z) => ({ x, z, w: 0.7, d: 0.7, y, round: true, color: '#ffe0ab', power: 2.8, range: 8.5, ...o })));
const door = (id, x, z, w, color) => ({ id, at: [x, z], w, h: 2.4, kind: 'double', color });

export default (place) => {
  let G = null; const act = (id, room, x, z, r, text, o = {}) => ({ id, room, at: [x, z], r, first: true, text, ...o });
  return {
    id: 'recipe', style: 'lobby', ambience: null, camRoom: true, world: place.world,
    storeys: [{ id: 'g', y: 0, h: 3.8, rooms: [
      { id: 'shop', name: 'חנות המפעל', r: [-6, -7, 6, 0], h: 3.8, floor: m('marble', '#d9c3a0'), wall: wall('#c99a62'), dado: m('veneer', '#3d2012'), dadoH: 1.2, rail: GOLD, base: DKW, ceil: m('panel', '#5a3018'), lamps: [-4, -1.4, 1.2, 3.9].map((x) => ({ x, z: -2.7, w: 0.34, d: 0.34, y: 2.6, round: true, color: '#ffd99a', power: 2.6, range: 6.5 })), windows: [{ side: 's', a: 0.7, b: 4.1, y0: 0.6, y1: 2.8 }, { side: 's', a: 7.9, b: 11.3, y0: 0.6, y1: 2.8 }] },
      { id: 'hall', name: 'אולם השוקולד', r: [-16, -24, 10, -7], h: 5.4, floor: tile('#c79b68'), wall: wall('#e9cf9f'), dado: tile('#7a3f1c'), dadoH: 1.6, rail: GOLD, base: null, ceil: m('wood', '#8a5a34'), lamps: lamps([-12.4, -6.6, -0.8, 5], [-11.6, -18.6], 4.3), windows: [{ side: 'w', n: 3, y0: 2.4, y1: 4.4 }] },
      { id: 'pack', name: 'האריזה', r: [10, -25, 24, -8], h: 4.2, floor: tile('#e2cfa8'), wall: wall('#f4e3c0'), dado: tile('#a62a22'), dadoH: 1.1, rail: GOLD, base: null, ceil: m('wood', '#8a5a34'), lamps: lamps([13, 17, 21], [-11, -16, -21.5], 3.7, { power: 2.4, range: 7 }), windows: [{ side: 'e', n: 3, y0: 2.0, y1: 3.4 }] },
      { id: 'pipes', name: 'הצינורות', r: [-16, -36, 0, -24], h: 4.6, floor: tile('#cfb58a'), wall: wall('#dbe6df'), dado: tile('#3f7f78'), dadoH: 1.3, rail: GOLD, base: null, ceil: m('concrete', '#b7a88c'), lamps: lamps([-13, -8.5, -4], [-27, -32.5], 4.0, { power: 2.4, range: 7.5 }) },
      { id: 'boiler', name: 'הדוד הגדול', r: [0, -44, 20, -24], h: 9.2, floor: tile('#a9744a'), wall: wall('#d9a468'), dado: tile('#5a2c14'), dadoH: 2.2, rail: GOLD, base: null, ceil: m('wood', '#6b4427'), lamps: lamps([3.5, 10, 16.5], [-27.5, -33.5], 5.6, { power: 3.4, range: 12, w: 1, d: 1 }) },
    ], doors: [{ at: [0, 0], w: 2.8, h: 2.7, kind: 'slide' }, { at: [2.9, -7], w: 2.6, h: 2.8, kind: 'open' }, door('toPack', 10, -9.6, 1.9, '#a62a22'), door('toPipes', -14.4, -24, 1.9, '#3f7f78'), door('toBoiler', 0, -30, 2.0, '#7a3f1c')] }],
    furnish: { shop: (K, R) => furnish.shop(K, R, { ...place, logo: LOGO.cube }), hall: (K, R) => furnish.hall(K, R, { ...place, logo: LOGO.cube }), pack: furnish.pack, pipes: furnish.pipes, boiler: furnish.boiler },
    people: [
      { id: 'kid', look: NACHI, room: 'hall', at: [-14.7, -7.75, PI / 2], name: 'נחי', title: 'יודע איפה הכול', speed: 2.1, lines: () => [G ? G.kidSays() : 'רגע.'] },
      { id: 'levi', role: 'cook', v: 4, room: 'boiler', at: [3.0, -29.0, PI / 2], name: 'לוי השוקולטייר', title: 'טועם רשמי', lines: ['ארבעים שנה הוא ישן. אני הייתי ילד כשסבא כיבה את האור.', 'עכשיו הוא ער, ורוצה ארוחת בוקר. גם אני.'] },
    ],
    actions: () => [],
    start(R) { const M = R.mem; if (!M.run || M.run.done) M.run = fresh(); G = createGame(R, M.run, place); R.choco = G; for (const a of G.actions(act)) R.addAction(a);
      for (const [id, key, x, z] of LOCKS) R.addAction(act('lock_' + id, null, x, z, 1.25, 'הדלת נעולה', { first: false, any: true, sub: G.lockText(key), when: () => !!G && G.free() && !G.S.solved[key], run: () => { G.knock(); } }));
      G.begin();
    },
    step(R, dt) { if (G) G.step(dt); }, frame() { if (G) G.frame(); },
    stop(R) { if (G) { const q = G; G = null; q.stop(); } R.choco = null; },
  };
};
