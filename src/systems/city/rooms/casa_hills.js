// וילת הנוף בגבעות (r9-homes): שתי קומות, 17.4 × 12.5 מ' כמו מבחוץ. הסלון וחדר השינה פונים אל העיר, ומהמדרגות יוצאים אל מרפסת הגג האמיתית.
import { house, SLEEP, P, m, PI, H2, wood, flat, spot, lit, hearth, bathroom, art, act } from './casa_common.js';

const OAK = wood('#b98756', 0.4), WAL = wood('#6e4a30', 0.4), STONE = m('stone', '#e3d5b6'), PL = m('plaster', '#f7f1e4'), SAGE = m('plaster', '#c9d3bd'), HB = m('herring', '#c08f5c', { gloss: 0.5 }), TILE = m('terrazzo', '#e6dfd0'), CR = '#efe6d2', TER = '#c2683f', GRN = '#5d7a55';
const ST = [-2.05, -9.6, -0.85, -4.6];

export default (pl) => house(pl, {
  style: 'lobby', deal: { room: 'hall', at: [1.2, -1.1], wall: [1.55, -0.09, PI], agent: [1.4, -2.2, 0.5] },
  pitch: ['תעלו למרפסת. אחר כך נדבר על המחיר.', 'בלילה כל העיר דולקת לכם מתחת לחלון.', 'הספרייה? הבעלים הקודם קרא הכול, פעמיים.'],
  wear: { room: 'master', at: [4.4, -4.9] }, cook: { room: 'kitchen', at: [-6.6, -1.5] }, eat: { room: 'kitchen', at: [-4.3, -4.0] }, meal: [-4.8, 0.76, -4.4, 'kitchen'],
  storeys: [
    { id: 'g', y: 0, h: 3.2, rooms: [
      { id: 'hall', name: 'המבואה', r: [-2.2, -12.5, 2.2, 0], h: 3.5, floor: TILE, wall: PL, dado: null, base: OAK, light: 1.25, ceilHole: ST, link: 'landing', windows: [{ side: 'n', a: 1.2, b: 3.2, y0: 0.5, y1: 2.6 }], lamps: [spot(0, -1.2), spot(1, -3.4), lit(0.9, -6.5, 1.2), spot(1, -9), spot(0, -11.4)] },
      { id: 'living', name: 'סלון הנוף', r: [2.2, -12.5, 8.7, 0], floor: HB, wall: PL, dado: null, base: OAK, light: 1.25, walls: { n: SAGE }, windows: [{ side: 'e', a: 1.0, b: 5.4, y0: 0.35, y1: 2.8 }, { side: 'e', a: 6.4, b: 11.2, y0: 0.35, y1: 2.8 }, { side: 's', a: 1.2, b: 4.4, y0: 0.5, y1: 2.6 }], lamps: [lit(5.4, -9.4, 1.3, 3.6), lit(5.4, -3.2, 1.2, 3.4), spot(3.2, -6.2), spot(7.6, -6.2), spot(3, -11.6), spot(7.8, -11.6), spot(3, -0.8)] },
      { id: 'kitchen', name: 'המטבח', r: [-8.7, -6, -2.2, 0], floor: TILE, wall: PL, dado: null, base: OAK, light: 1.25, windows: [{ side: 's', a: 1.6, b: 4.9, y0: 1.15, y1: 2.6 }, { side: 'w', a: 1.6, b: 4.2, y0: 0.9, y1: 2.6 }], lamps: [lit(-4.8, -4.4, 1.2), spot(-7.6, -1.4), spot(-5.4, -1.4), spot(-3.2, -1.4), lit(-5.6, -2.5, 0.9)] },
      { id: 'library', name: 'הספרייה', r: [-8.7, -12.5, -2.2, -6], floor: HB, wall: m('plaster', '#b9c3a8'), dado: m('veneer', '#6e4a30'), dadoH: 1.0, base: WAL, light: 1.15, windows: [{ side: 'n', a: 1.6, b: 4.4, y0: 0.7, y1: 2.6 }], lamps: [lit(-5.4, -9.4, 1.2, 3.6), spot(-7.9, -7.4), spot(-3, -7.4), spot(-7.9, -11.6)] },
    ], doors: [{ at: [0, 0], w: 1.3, h: 2.3, kind: 'swing', color: '#8a5a34' }, { at: [2.2, -2.9], w: 2.4, h: 2.6, kind: 'open', frame: true, frameColor: '#b98756' }, { at: [-2.2, -3.1], w: 1.8, h: 2.5, kind: 'open', frame: true, frameColor: '#b98756' }, { at: [-2.2, -10.9], w: 1.5, h: 2.4, kind: 'double', color: '#6e4a30' }], stairs: [{ r: ST, dir: 'n', rise: 3.5, room: 'hall' }] },
    { id: 'u', y: 3.5, h: 3, rooms: [
      { id: 'landing', name: 'קומת השינה', r: [-2.2, -12.5, 2.2, -3.6], floor: HB, wall: PL, dado: null, base: OAK, light: 1.25, floorHole: ST, link: 'hall', windows: [{ side: 's', a: 2.6, b: 4.1, y0: 0.15, y1: 2.5 }], lamps: [spot(1, -5), lit(0.9, -7.6, 1.1), spot(0, -11)] },
      { id: 'master', name: SLEEP, r: [2.2, -12.5, 8.7, -3.6], floor: m('carpet', '#e4dccb'), wall: PL, dado: null, base: OAK, light: 1.2, walls: { w: SAGE }, windows: [{ side: 'e', a: 1.2, b: 7.6, y0: 0.3, y1: 2.6 }], lamps: [lit(5.4, -8, 1.2, 3.6), spot(3, -4.4), spot(7.8, -4.4), spot(7.8, -11.6), spot(3, -11.6)] },
      { id: 'kids', name: 'חדר הילדים', r: [-8.7, -8, -2.2, -3.6], floor: HB, wall: m('plaster', '#f3e3bd'), dado: null, base: OAK, light: 1.2, windows: [{ side: 'w', a: 1, b: 3.4, y0: 0.7, y1: 2.4 }, { side: 's', a: 2, b: 4.6, y0: 0.8, y1: 2.4 }], lamps: [lit(-5.4, -5.8, 1.2, 3.4), spot(-3, -7.4)] },
      { id: 'wash', name: 'חדר המים', r: [-8.7, -12.5, -2.2, -8], floor: m('marble', '#e9e2d4'), wall: m('tile', '#eef2ec'), dado: null, base: m('marble', '#cfc4ad'), light: 1.2, windows: [{ side: 'n', a: 2, b: 4.6, y0: 0.9, y1: 2.3 }], lamps: [lit(-5.4, -10.4, 1.1), spot(-3.2, -9), spot(-7.8, -9)] },
    ], doors: [{ at: [2.2, -5.45], w: 1.1, h: 2.2, color: '#b98756' }, { at: [-2.2, -11.4], w: 1.1, h: 2.2, color: '#b98756' }, { at: [-2.2, -4.15], w: 1.1, h: 2.2, color: '#b98756' }] },
  ],
  furnish: {
    hall(K) {
      P.rug(K, 0, -1.9, 1.7, 2.6, { color: TER, border: CR, bw: 0.1 }); P.credenza(K, [1.97, -5.6, -H2], { w: 1.7, d: 0.38, m: OAK, set: (g, h) => { P.vase(g, -0.55, h, 0, 1.2, GRN, true); P.bowl(g, 0.3, h, 0, 1, CR, true); } });
      P.art(K, [2.18, -5.6, -H2], { key: 'hl-hills', draw: art.hills, w: 1.3, h: 0.8, y: 1.35, frame: OAK }); P.tree(K, [1.6, -11.8, 0], { s: 1.2, kind: 'olive', pot: '#c8714a' }); P.pendant(K, 0.9, -7, 2.3, 'rings', { rings: [[0.45, 0], [0.3, 0.2]] }); K.bench([1.75, -8.6, -H2], { n: 2, color: '#8a5a34' });
    },
    living(K) {
      hearth(K, [5.45, -12.15, PI], { w: 2.1, m: STONE, trim: OAK });
      P.sofa(K, [3.15, -9.0, H2], { w: 2.9, color: '#d9cfba', pil: [TER, GRN, CR], throw: '#c98f5e' }); P.sofa(K, [5.4, -7.0, 0], { w: 2.1, color: '#d9cfba', pil: [GRN, TER] }); P.lounge(K, [7.4, -10.7, -2.3], { wood: OAK, color: GRN });
      P.rug(K, 5.2, -9.3, 3.4, 2.7, { color: '#efe6d2', border: TER, bw: 0.12 }); P.coffee(K, [5.1, -9.1, 0], { w: 1.3, d: 0.75, top: OAK, leg: P.IRON, shelf: true, set: (g, h) => { P.pile(g, -0.3, h, 0, 3, 7); P.bowl(g, 0.3, h, 0, 0.9, '#7f9a6e', true); } }); P.floorLamp(K, [3.0, -11.6, 0.6], { m: P.BRASS });
      // פינת הקריאה מול העיר
      P.rugRound(K, 6.7, -3.2, 1.35, [[1, TER], [0.86, CR], [0.4, TER]]); for (const [z, a] of [[-2.4, 1.2], [-4.1, 1.95]]) P.lounge(K, [6.3, z, a], { wood: OAK, color: '#e6dcc6', head: '#f7f3ea' }); P.coffee(K, [7.2, -3.25, 0], { round: true, w: 0.55, top: OAK, set: (g, h) => { P.mug(g, 0.08, h, 0, TER); P.mug(g, -0.1, h, 0.06, CR); } });
      P.bookcase(K, [2.42, -5.6, H2], { w: 2.2, h: 2.3, m: OAK, cols: 3, rows: 5, seed: 4 }); P.tree(K, [8.1, -6.0, 0], { s: 1.4, kind: 'ficus', pot: '#e7e1d5' }); P.tree(K, [2.85, -0.7, 0], { s: 1, kind: 'olive', pot: '#c8714a' });
      P.drapes(K, 'e', 0.7, 5.7, { h: 2.95, color: '#e9e0cc', w: 0.5 }); P.drapes(K, 'e', 6.2, 11.5, { h: 2.95, color: '#e9e0cc', w: 0.5 }); P.pendant(K, 5.1, -9.1, 2.3, 'bulbs', { n: 7 }); P.pendant(K, 6.7, -3.2, 2.2, 'basket', { s: 1.3 });
      P.art(K, K.wall('n', 1.0, 0.02), { key: 'hl-tree', draw: art.tree, w: 0.7, h: 0.95, y: 1.2, frame: OAK });
    },
    kitchen(K) {
      P.kitchen(K, [-5.45, -0.42, 0], { w: 4.8, m: flat('#8fa283', { gloss: 0.35 }), top: m('marble', '#f1ebdf'), k: P.BRASS, upper: null, hood: null, sinks: 2, splash: m('tile', '#f5efe0') }); P.fridge(K, [-8.3, -0.45, 0], { m: flat('#8fa283', { gloss: 0.35 }), k: P.BRASS });
      P.island(K, [-5.6, -2.45, PI], { w: 2.2, m: OAK, top: m('marble', '#f1ebdf'), n: 0 }); for (const x of [-6.2, -5.0]) P.pendant(K, x, -2.45, 1.95, 'dome', { m: P.BRASS });
      P.dining(K, [-4.8, -4.75, 0], { w: 2.3, d: 1, n: 3, top: OAK, leg: OAK, slab: true, chair: { wood: OAK, color: TER } }); P.pendant(K, -4.8, -4.75, 1.85, 'bar', { w: 1.5 });
      P.shelf(K, 'e', 1.3, 1.5, 1.1, { m: OAK, set: (g, y) => { P.sprig(g, -0.35, y, 0, 1); P.vase(g, 0, y, 0, 0.8, TER); P.sprig(g, 0.35, y, 0, 1.1); } }); K.plant([-8.2, -5.5, 0], { s: 1.1, pot: '#c8714a' });
    },
    library(K) {
      for (const z of [-7.55, -9.9]) P.bookcase(K, [-8.5, z, H2], { w: 2.25, h: 2.7, m: WAL, cols: 3, rows: 6, led: true, seed: 3 + (z | 0), top: true }); P.bookcase(K, [-4.6, -6.22, PI], { w: 3.6, h: 2.7, m: WAL, cols: 4, rows: 6, led: true, seed: 9, top: true });
      K.desk([-5.2, -10.6, PI], { w: 1.9, color: '#6e4a30', body: '#5a3a24', chair: '#7a3b2a', pc: false, lamp: true }); P.rug(K, -5.4, -8.7, 3.2, 2.4, { color: '#7a3b2a', border: '#d9b46a', bw: 0.14 }); P.lounge(K, [-6.3, -8.5, 0.6], { wood: WAL, color: '#7a3b2a', tex: 'leather' }); P.lounge(K, [-4.4, -8.5, -0.6], { wood: WAL, color: '#7a3b2a', tex: 'leather' }); P.coffee(K, [-5.35, -9.0, 0], { round: true, w: 0.6, top: WAL, set: (g, h) => P.pile(g, 0, h, 0, 3, 2) });
      K.put([-2.9, -8.6, -H2], 0.5, 0.5, 1.2, (g) => { for (let i = 0; i < 3; i++) { const a = i * 2.094; g.rod([0, 0.62, 0], [Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24], 0.02, WAL, 6); } P.ring(g, 0, 0.86, 0, 0.27, 0.014, P.BRASS, 'z', 24, 4); }); K.prop('globe', [-2.9, -8.6, 0], (g) => { g.ball(0, 0, 0, 0.23, 0.23, 0.23, flat('#3f7f9a', { gloss: 0.5 }), 18, 12); for (const [a, b, r] of [[0.4, 0.4, 0.1], [2.2, 0.1, 0.13], [3.6, 0.5, 0.09], [5, -0.4, 0.1], [1.2, -0.6, 0.07]]) g.ball(Math.cos(a) * Math.cos(b) * 0.185, Math.sin(b) * 0.185, Math.sin(a) * Math.cos(b) * 0.185, r, r * 0.8, r, flat('#b9a25e'), 10, 6); }, { y: 0.86 });
    },
    landing(K, R, L) {
      void R; P.rug(K, 1.1, -7.2, 1.2, 4.2, { color: GRN, border: CR, bw: 0.08 }); P.credenza(K, [1.97, -10.6, -H2], { w: 1.5, d: 0.36, m: OAK, set: (g, h) => { P.vase(g, 0.4, h, 0, 1.1, TER, true); P.pile(g, -0.3, h, 0, 3, 5); } }); P.art(K, [2.18, -10.6, -H2], { key: 'hl-lines', draw: art.lines(['#f3ead6', '#c2683f', '#e3b36a', '#5d7a55', '#8fa283']), w: 1.1, h: 0.75, y: 1.35, frame: OAK }); P.tree(K, [-1.5, -11.9, 0], { s: 1, kind: 'ficus' }); if (L.owned) K.clock([-2.17, -11.0, H2]);
      // היציאה למרפסת: מסגרת סביב החלון הגבוה
      K.put([0.95, -3.72, 0], 0, 0, 0, (g) => { for (const s of [-1, 1]) g.box(s * 0.82, 0, 0, 0.09, 2.6, 0.1, OAK); g.box(0, 2.55, 0, 1.73, 0.1, 0.1, OAK, { bottom: true }); g.box(0, 0, 0, 0.05, 2.55, 0.06, OAK); g.box(0.12, 1.05, 0.06, 0.03, 0.22, 0.05, P.BRASS); });
    },
    master(K) {
      P.bed(K, [3.42, -8, H2], { w: 1.8, frame: OAK, headc: '#c9b79a', wide: 3.4, hh: 1.35, color: '#f3ecdc', throw: TER, pillow: GRN }); for (const z of [-9.35, -6.65]) P.nightstand(K, [2.55, z, H2], { m: OAK, seed: z | 0 }); P.rug(K, 4.6, -8, 3, 3.6, { color: '#f0e8d6', border: '#c9b79a', bw: 0.1 });
      P.wardrobe(K, [4.4, -3.95, 0], { w: 3.2, h: 2.5, m: OAK }); P.lounge(K, [7.4, -5.4, 1.1], { wood: OAK, color: GRN, head: '#f7f3ea' }); P.floorLamp(K, [8.2, -4.5, 0], {}); P.credenza(K, [5.6, -12.25, PI], { w: 2.2, m: OAK, set: (g, h) => { P.vase(g, 0.7, h, 0, 1.2, TER, true); P.sprig(g, -0.7, h, 0, 1.2); } });
      P.art(K, K.wall('n', 3.2, 0.02), { key: 'hl-calm', draw: art.lines(['#efe6d2', '#d9c7a2', '#8fa283', '#c98f5e']), w: 1.4, h: 0.8, y: 1.25, frame: OAK }); P.drapes(K, 'e', 0.8, 8, { h: 2.8, color: '#e6dcc6', w: 0.7 }); P.pendant(K, 5.6, -8, 2.2, 'rings', { rings: [[0.55, 0], [0.36, 0.2]] });
    },
    kids(K) {
      for (const [x, c] of [[-7.9, '#3f7f9a'], [-5.7, TER]]) P.bed(K, [x, -6.85, PI], { w: 0.95, frame: OAK, head: 'wood', color: c, throw: CR, hh: 0.95 }); P.nightstand(K, [-6.8, -7.65, PI], { m: OAK }); P.rugRound(K, -5.6, -4.9, 1.1, [[1, '#3f7f9a'], [0.75, CR], [0.4, '#f2b63c']]);
      P.bookcase(K, [-3.4, -7.8, PI], { w: 1.8, h: 1.5, m: OAK, cols: 3, rows: 3, seed: 12, pal: ['#c2683f', '#3f7f9a', '#f2b63c', '#5d7a55'] }); K.put([-4.6, -4.7, 0.3], 0.6, 0.5, 0.4, (g) => { [['#c2683f', 0, 0], ['#f2b63c', 0.2, 0], ['#3f7f9a', 0.1, 0.18], ['#5d7a55', -0.22, 0.05]].forEach(([c, x, y]) => g.box(x, y, 0, 0.17, 0.17, 0.17, flat(c), { bev: 0.01 })); }); K.put([-8.35, -4.5, H2], 1.1, 0.5, 0.7, (g) => { g.box(0, 0.62, 0, 1.1, 0.05, 0.5, OAK, { bottom: true }); for (const x of [-0.5, 0.5]) g.box(x, 0, 0, 0.05, 0.62, 0.45, OAK); P.pile(g, 0.25, 0.67, 0, 3, 8); });
    },
    wash(K) { bathroom(K, [-5.4, -11.95, 0], [-7.9, -8.3, 0], { w: 1.4, color: '#b98756' }); K.sink([-6.2, -8.3, 0], { w: 1.2, color: '#b98756' }); P.rug(K, -5.4, -10.9, 1.8, 0.9, { color: CR, border: GRN, bw: 0.06 }); P.tree(K, [-8.2, -11.9, 0], { s: 0.9, kind: 'ficus' }); K.put([-2.4, -9.4, -H2], 0, 0, 0, (g) => { for (const y of [0.9, 1.3, 1.7]) { g.rod([-0.4, y, -0.06], [0.4, y, -0.06], 0.013, P.BRASS, 6); g.box(0, y - 0.34, -0.06, 0.6, 0.35, 0.04, m('carpet', y > 1.2 ? CR : TER), { bev: 0.012, bottom: true }); } }); },
  },
  actions: () => [
    act.deck('casa_hills', 'landing', [0.95, -4.4], { storey: 1, sub: 'טלסקופ ונוף אמיתי על כל העיר' }), act.fire('living', [5.45, -11.2]),
    act.read('library', [-7.7, -8.7], ['״טוב שם משמן טוב״ — קהלת ז, א', '״בחכמה יבנה בית ובתבונה יתכונן״ — משלי כד, ג', '״דרכיה דרכי נעם וכל נתיבותיה שלום״ — משלי ג, יז']),
    { id: 'globe', room: 'library', at: [-3.5, -8.6], r: 0.9, text: 'לסובב את הגלובוס', run: (R) => { const o = R.props.globe, a = o.rotation.y; P.tween(2.6, (e) => { o.rotation.y = a + e * 9; }); R.sfx('step', { volume: 0.2 }); } },
    { id: 'city', room: 'living', at: [7.8, -8.6], r: 1.1, text: 'לעמוד מול העיר', run: (R) => { R.shot({ x: 7.2, y: 1.65, z: -8.6, fov: 60 }, { x: 14, y: 1.4, z: -8.4 }, 4.5); } },
  ],
});
