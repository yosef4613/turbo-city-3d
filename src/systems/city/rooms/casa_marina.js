// דירת הגג במרינה (r9-homes): לובי קטן ומעלית פרטית, דירה בקומה העשירית שכולה חלונות אל המזחים, ומדרגות אל הגג (rooms/homes.deck.js).
import { house, SLEEP, P, m, PI, H2, wood, flat, spot, lit, aquarium, bathroom, liftWall, art, act } from './casa_common.js';

const WASH = wood('#d8c6a8', 0.35), NAVY = flat('#21425c', { gloss: 0.4 }), NAV = '#21425c', PL = m('plaster', '#f7f7f2'), FL = m('wood', '#d6bd96', { gloss: 0.4 }), MARB = m('marble', '#f2f1ec', { gloss: 0.7 }), SEAW = m('plaster', '#c4dbe0'), CR = '#f3eee1', COR = '#e2684a', SKY = '#8fc0cc';
const TANK = { x: -8.05, z: -7.6, yaw: H2, w: 2.4, y: 0.8, h: 0.8 };

export default (pl) => house(pl, {
  style: 'lobby', deal: { room: 'lobby', at: [1.5, -1.2], wall: [2.0, -0.09, PI], agent: [1.9, -2.4, -0.3] },
  pitch: ['המעלית הזאת פרטית. רק אתם והקומה העשירית.', "על הגג יש ג'קוזי. לא אמרתי את זה קודם? יש ג'קוזי.", 'בבוקר רואים את הדייגים יוצאים, ובערב חוזרים.'],
  wear: { room: 'sleep', at: [2.4, -7.0] }, cook: { room: 'living', at: [-0.6, -6.0] }, eat: { room: 'living', at: [-2.9, -8.3] }, meal: [-2.4, 0.76, -9.3, 'living'], tank: TANK,
  storeys: [
    { id: 'g', y: 0, h: 3, rooms: [{ id: 'lobby', name: 'הלובי', r: [-3, -5.4, 3, 0], floor: MARB, wall: PL, dado: null, base: NAVY, light: 1.3, walls: { n: SEAW }, windows: [{ side: 's', a: 0.6, b: 2.0, y0: 0.4, y1: 2.4 }], lamps: [spot(-1.6, -1.6), spot(1.6, -1.6), lit(0, -3.4, 1.2)] }], doors: [{ at: [0, 0], w: 1.2, h: 2.25, kind: 'swing', color: '#24506b' }] },
    { id: 'p', y: 26.6, h: 3, horizon: 0.05, rooms: [
      { id: 'foyer', name: 'הכניסה', r: [-8.4, -2.8, 1.4, 0], floor: FL, wall: PL, dado: null, base: WASH, light: 1.3, walls: { s: SEAW }, lamps: [spot(-6, -1.4), spot(-3, -1.4), spot(0, -1.4)] },
      { id: 'living', name: 'סלון המרינה', r: [-8.4, -11, 1.4, -2.8], floor: FL, wall: PL, dado: null, base: WASH, light: 1.35, windows: [{ side: 'n', a: 0.4, b: 4.6, y0: 0.2, y1: 2.65 }, { side: 'n', a: 5.0, b: 9.4, y0: 0.2, y1: 2.65 }], lamps: [lit(-5.4, -7.6, 1.3, 3.8), lit(-1, -8.8, 1.2, 3.2), spot(-6, -3.8), spot(-0.6, -4.4), spot(-3, -4)] },
      { id: 'sleep', name: SLEEP, r: [1.4, -11, 8.4, -4.8], floor: m('carpet', '#e3ded0'), wall: PL, dado: null, base: WASH, light: 1.3, walls: { s: SEAW }, windows: [{ side: 'n', a: 0.7, b: 6.3, y0: 0.25, y1: 2.6 }], lamps: [lit(5, -7.8, 1.2, 3.6), spot(2.2, -5.6), spot(7.6, -5.6)] },
      { id: 'wash', name: 'חדר המים', r: [1.4, -4.8, 8.4, 0], floor: MARB, wall: m('tile', '#dbe8ea'), dado: null, base: MARB, light: 1.3, lamps: [lit(5, -2.4, 1.2), spot(2.4, -1.2)] },
    ], doors: [{ at: [-3.4, -2.8], w: 3.6, h: 2.7, kind: 'open' }, { at: [1.4, -9.2], w: 1.1, h: 2.2, color: '#d8c6a8' }, { at: [2.6, -4.8], w: 1.1, h: 2.2, color: '#d8c6a8' }] },
  ],
  furnish: {
    lobby(K) { liftWall(K, [0, -5.36, PI]); K.sign({ text: 'דירת הגג · מעלית פרטית', x: 0, z: -5.31, y: 2.62, w: 2.2, h: 0.24, yaw: PI, bg: NAV, fg: '#f2dfae' }); P.rug(K, 0, -2.4, 1.8, 3.2, { color: NAV, border: CR, bw: 0.1 }); P.sofa(K, [-2.45, -3.2, H2], { w: 1.8, color: CR, pil: [NAV, COR], legs: WASH }); P.tree(K, [2.4, -4.7, 0], { s: 1.3, kind: 'ficus', pot: '#f3eee1' }); P.tree(K, [-2.4, -0.7, 0], { s: 0.9, kind: 'olive' }); P.art(K, [2.97, -3.0, -H2], { key: 'ma-sea', draw: art.sea, w: 1.4, h: 0.8, y: 1.3, frame: WASH }); P.pendant(K, 0, -2.6, 2.15, 'rings', { rings: [[0.5, 0], [0.32, 0.2]] }); },
    foyer(K) {
      liftWall(K, [-3.4, -0.06, 0]); P.credenza(K, [0.2, -0.28, 0], { w: 1.8, d: 0.38, m: NAVY, set: (g, h) => { P.vase(g, 0.5, h, 0, 1.2, CR, true); P.bowl(g, -0.4, h, 0, 1, COR); } }); P.art(K, [0.2, -0.05, 0], { key: 'ma-boat', draw: art.boat, w: 1.0, h: 0.75, y: 1.3, frame: WASH }); P.rug(K, -3.4, -1.5, 2.4, 1.3, { color: CR, border: NAV, bw: 0.08 }); K.bench([-6.6, -0.45, 0], { n: 3, color: '#d8c6a8' });
    },
    living(K) {
      aquarium(K, [TANK.x, TANK.z, TANK.yaw], { w: TANK.w, h: TANK.h, y: TANK.y, m: NAVY });
      P.sofa(K, [-5.6, -6.0, 0], { w: 2.8, color: CR, pil: [NAV, COR, SKY], legs: WASH, throw: SKY }); P.lounge(K, [-6.9, -9.4, 0.9], { wood: WASH, color: NAV }); P.lounge(K, [-4.6, -9.6, -0.5], { wood: WASH, color: NAV }); P.rug(K, -5.6, -7.9, 3, 2.2, { color: SKY, border: CR, bw: 0.12 }); P.coffee(K, [-5.6, -7.8, 0], { round: true, w: 1.0, top: MARB, leg: P.BRASS, set: (g, h) => { P.pile(g, -0.15, h, 0.05, 3, 4); P.bowl(g, 0.2, h, -0.1, 0.8, COR, true); } });
      P.kitchen(K, [1.06, -5.2, -H2], { w: 3.6, m: NAVY, top: MARB, k: P.BRASS, upper: 'shelf', splash: m('tile', '#f4f6f2'), shelfm: WASH, sinks: 2 }); P.fridge(K, [0.95, -7.55, -H2], { m: NAVY, k: P.BRASS }); P.island(K, [-1.3, -5.2, H2], { w: 2.2, m: WASH, top: MARB, n: 3 });
      P.dining(K, [-1.7, -9.3, 0], { w: 2.0, d: 0.95, n: 3, top: WASH, leg: WASH, slab: true, chair: { wood: WASH, color: NAV } }); P.pendant(K, -1.7, -9.3, 1.8, 'bar', { w: 1.5 }); for (const z of [-4.6, -5.8]) P.pendant(K, -1.3, z, 1.95, 'globe', { s: 0.9 });
      // גרם המדרגות אל הגג
      K.put([-7.6, -4.3, 0], 1.3, 2.6, 2.9, (g) => { for (let i = 0; i < 11; i++) g.box(0, i * 0.265, 1.15 - i * 0.23, 1.1, 0.06, 0.26, WASH, { bottom: true, bev: 0.01 }); for (const s of [-1, 1]) { g.rod([s * 0.55, 0.0, 1.25], [s * 0.55, 2.92, -1.28], 0.03, P.IRON, 6); g.rod([s * 0.55, 0.9, 1.25], [s * 0.55, 2.98, -0.55], 0.02, P.BRASS, 6); } });
      P.tree(K, [0.8, -10.5, 0], { s: 1, kind: 'ficus' }); P.pendant(K, -5.6, -7.8, 2.25, 'bulbs', { n: 7 });
    },
    sleep(K) { P.bed(K, [5.0, -5.95, 0], { w: 1.8, frame: WASH, headc: SKY, wide: 3.2, hh: 1.35, color: CR, throw: NAV, pillow: COR }); for (const x of [3.65, 6.35]) P.nightstand(K, [x, -5.08, 0], { m: WASH, seed: 6 }); P.rug(K, 5.0, -7.7, 3, 2.2, { color: CR, border: SKY, bw: 0.1 }); P.wardrobe(K, [1.75, -6.4, H2], { w: 2.2, h: 2.4, m: WASH }); P.lounge(K, [7.4, -9.8, -0.6], { wood: WASH, color: NAV, head: CR }); P.drapes(K, 'n', 0.3, 6.7, { h: 2.8, color: CR, w: 0.5 }); P.pendant(K, 5, -7.8, 2.2, 'rings', { rings: [[0.5, 0], [0.34, 0.18]] }); },
    wash(K) { bathroom(K, [6.6, -1.0, 0], [3.4, -0.36, 0], { w: 1.4, color: '#21425c' }); K.sink([4.9, -0.36, 0], { w: 1.2, color: '#21425c' }); P.rug(K, 6.2, -2.4, 1.8, 0.9, { color: SKY, border: CR, bw: 0.06 }); P.tree(K, [7.8, -4.1, 0], { s: 1, kind: 'ficus' }); P.art(K, [8.37, -2.6, -H2], { key: 'ma-lines', draw: art.lines(['#f6f3ea', '#8fc0cc', '#21425c', '#e2684a']), w: 1.1, h: 0.75, y: 1.2, frame: WASH }); },
  },
  actions: () => [act.lift('up', 'lobby', [0, -4.5], [-3.4, -1.6], 1, 'מעלית — לקומה העשירית'), act.lift('down', 'foyer', [-3.4, -0.9], [0, -4.0, PI], 0, 'מעלית — ללובי', { storey: 1 }),
    act.deck('casa_marina', 'living', [-6.5, -3.5], { storey: 1, text: 'לעלות אל הגג', sub: "ג'קוזי, פינת ישיבה וים מכל צד" }), act.feed('living', [-7.1, -7.6], { storey: 1 }),
    { id: 'pier', room: 'living', storey: 1, at: [-3.2, -10.4], r: 0.9, text: 'להביט אל המזחים', run: (R) => { R.shot({ x: -3.2, y: R.st.y + 1.65, z: -9.8, fov: 62 }, { x: -3.2, y: R.st.y + 0.6, z: -16 }, 4.5); } }],
});
