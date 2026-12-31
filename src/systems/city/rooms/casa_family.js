// הבית המשפחתי בפרברים (r9-homes): שתי קומות — סלון עם פסנתר, מטבח, חדר משחקים עם רכבת, סדנה, ולמעלה חדרי השינה והנוף אל המגדלים.
import { house, P, m, PI, H2, wood, flat, spot, lit, piano, bathroom, art, act } from './casa_common.js';
import { bunk } from './apt_parts_b.js';

const OAK = wood('#c0905c', 0.35), WHT = flat('#f7f4ea', { gloss: 0.4 }), PL = m('plaster', '#f8f2e2'), FL = m('wood', '#c39a68', { gloss: 0.35 }), TER = '#c9653f', BLU = '#3f7f9a', YEL = '#eab744', GRN = '#6c9a5e', CR = '#f3ead6';
const ST = [-1.3, -8.6, -0.2, -3.6];
const TRK = { x: 5.0, z: -2.3, rx: 1.35, rz: 0.95 };

export default (pl) => house(pl, {
  style: 'wood', deal: { room: 'hall', at: [1.0, -1.0], wall: [1.12, -0.09, PI], agent: [0.95, -2.2, 0.4] },
  pitch: ['רחוב שקט, שכנים טובים, ומאחור כל המגדלים.', 'בחדר המשחקים יש רכבת. גם אני שיחקתי, רק חמש דקות.', 'שלוש דקות מבית הספר. חמש, אם עוצרים ליד הכלב.'],
  wear: { room: 'parents', at: [3.8, -6.6] }, cook: { room: 'kitchen', at: [-4.0, -2.4] }, eat: { room: 'kitchen', at: [-2.6, -3.9] }, meal: [-3.3, 0.76, -4.9, 'kitchen'],
  storeys: [
    { id: 'g', y: 0, h: 3, rooms: [
      { id: 'hall', name: 'המבואה', r: [-1.4, -11.1, 1.6, 0], h: 3.3, floor: FL, wall: PL, dado: m('wood', '#efe6d2'), dadoH: 1.0, base: WHT, light: 1.25, ceilHole: ST, link: 'landing', windows: [{ side: 'n', a: 0.9, b: 2.1, y0: 0.8, y1: 2.3 }], lamps: [spot(0.6, -1), spot(0.7, -3), lit(0.7, -6.4, 1.1), spot(0.4, -9.8)] },
      { id: 'living', name: 'הסלון', r: [1.6, -11.1, 8.4, -4.8], floor: FL, wall: PL, dado: null, base: WHT, light: 1.25, walls: { e: m('plaster', '#c7d6c4') }, windows: [{ side: 'n', a: 1.0, b: 5.8, y0: 0.6, y1: 2.5 }], lamps: [lit(5, -8.2, 1.3, 3.6), spot(2.6, -5.8), spot(7.4, -5.8)] },
      { id: 'play', name: 'חדר המשחקים', r: [1.6, -4.8, 8.4, 0], floor: m('carpet', '#d9c79c'), wall: m('plaster', '#f6e4b8'), dado: null, base: WHT, light: 1.3, windows: [{ side: 's', a: 1.8, b: 4.2, y0: 0.8, y1: 2.3 }], lamps: [lit(5, -2.4, 1.3, 3.4), spot(2.4, -4)] },
      { id: 'kitchen', name: 'המטבח', r: [-5.2, -6.2, -1.4, 0], floor: m('tile', '#e3dac6'), wall: PL, dado: null, base: WHT, light: 1.3, windows: [{ side: 's', a: 1.2, b: 2.8, y0: 1.1, y1: 2.3 }], lamps: [lit(-3.3, -4.9, 1.2), spot(-4.1, -1.6), spot(-2.4, -1.6)] },
      { id: 'shop', name: 'הסדנה', r: [-5.2, -11.1, -1.4, -6.2], floor: m('concrete', '#c0b6a4'), wall: m('plaster', '#e2dccb'), dado: null, base: OAK, light: 1.25, windows: [{ side: 'n', a: 1.1, b: 2.7, y0: 1.2, y1: 2.3 }], lamps: [lit(-3.3, -8.8, 1.3)] },
    ], doors: [{ at: [0, 0], w: 1.2, h: 2.2, kind: 'swing', color: '#2f6f9a' }, { at: [1.6, -9.4], w: 1.8, h: 2.4, kind: 'open', frame: true, frameColor: '#f7f4ea' }, { at: [1.6, -2.4], w: 1.1, h: 2.2, kind: 'open', frame: true, frameColor: '#f7f4ea' }, { at: [-1.4, -1.9], w: 1.4, h: 2.3, kind: 'open', frame: true, frameColor: '#f7f4ea' }, { at: [-1.4, -9.9], w: 1.1, h: 2.1, color: '#c0905c' }], stairs: [{ r: ST, dir: 'n', rise: 3.3, room: 'hall' }] },
    { id: 'u', y: 3.3, h: 2.8, rooms: [
      { id: 'landing', name: 'קומת החדרים', r: [-1.4, -11.1, 1.6, 0], floor: FL, wall: PL, dado: null, base: WHT, light: 1.25, floorHole: ST, link: 'hall', windows: [{ side: 's', a: 0.9, b: 2.2, y0: 0.8, y1: 2.2 }], lamps: [spot(0.7, -1.6), lit(0.7, -6, 1.1), spot(0, -10)] },
      { id: 'parents', name: 'חדר ההורים', r: [1.6, -11.1, 8.4, -5.4], floor: FL, wall: m('plaster', '#e4e8dc'), dado: null, base: WHT, light: 1.25, windows: [{ side: 'n', a: 1.2, b: 5.4, y0: 0.6, y1: 2.4 }], lamps: [lit(5, -8.4, 1.2, 3.4), spot(2.6, -6.2)] },
      { id: 'boys', name: 'חדר הבנים', r: [1.6, -5.4, 8.4, 0], floor: FL, wall: m('plaster', '#cfe0e6'), dado: null, base: WHT, light: 1.25, windows: [{ side: 's', a: 2, b: 4.4, y0: 0.8, y1: 2.2 }], lamps: [lit(5, -2.7, 1.3, 3.4)] },
      { id: 'wash', name: 'חדר המים', r: [-5.2, -5, -1.4, 0], floor: m('tile', '#dfe6e2'), wall: m('tile', '#f4f6f0'), dado: null, base: WHT, light: 1.25, windows: [{ side: 's', a: 1.2, b: 2.4, y0: 1, y1: 2.1 }], lamps: [lit(-3.3, -2.5, 1.1)] },
      { id: 'study', name: 'חדר הלימוד', r: [-5.2, -11.1, -1.4, -5], floor: FL, wall: m('plaster', '#ead9b4'), dado: null, base: OAK, light: 1.2, windows: [{ side: 'n', a: 1.0, b: 2.8, y0: 0.7, y1: 2.3 }], lamps: [lit(-3.3, -8, 1.2)] },
    ], doors: [{ at: [1.6, -9.6], w: 1.1, h: 2.1, color: '#c0905c' }, { at: [1.6, -2.4], w: 1.1, h: 2.1, color: '#c0905c' }, { at: [-1.4, -1.6], w: 1.1, h: 2.1, color: '#c0905c' }, { at: [-1.4, -9.8], w: 1.1, h: 2.1, color: '#c0905c' }] },
  ],
  furnish: {
    hall(K) {
      P.rug(K, 0.35, -1.6, 1.3, 2.0, { color: BLU, border: CR, bw: 0.09 }); K.put([1.5, -4.6, -H2], 1.3, 0.34, 0.5, (g) => { g.box(0, 0, 0, 1.3, 0.46, 0.34, OAK, { bev: 0.01 }); for (let i = 0; i < 3; i++) g.box(-0.42 + i * 0.42, 0.46, 0, 0.36, 0.07, 0.3, m('fabric', [TER, YEL, BLU][i]), { bev: 0.02 }); });
      K.put([1.57, -4.6, -H2], 0, 0, 0, (g) => { P.beam(g, [-0.65, 1.7, 0], [0.65, 1.7, 0], 0.03, 0.12, OAK); for (let i = 0; i < 5; i++) { g.rod([-0.52 + i * 0.26, 1.68, 0], [-0.52 + i * 0.26, 1.71, -0.09], 0.012, P.BRASS, 6); if (i % 2 === 0) g.box(-0.52 + i * 0.26, 1.08, -0.09, 0.3, 0.6, 0.09, m('fabric', [BLU, YEL, TER][i / 2]), { bev: 0.04 }); } });
      P.art(K, [1.58, -6.9, -H2], { key: 'fa-tree', draw: art.tree, w: 0.8, h: 0.95, y: 1.2, frame: OAK }); K.plant([1.2, -10.7, 0], { s: 1.1, pot: BLU });
    },
    living(K) {
      P.sofa(K, [5.4, -5.65, 0], { w: 2.6, color: '#8ea6a8', pil: [YEL, CR, TER], legs: OAK, throw: YEL }); P.sofa(K, [7.65, -7.9, -H2], { w: 1.9, color: '#8ea6a8', pil: [CR, BLU], legs: OAK }); P.rug(K, 5.2, -7.7, 3, 2.2, { color: CR, border: GRN, bw: 0.12 }); P.coffee(K, [5.2, -7.6, 0], { w: 1.2, d: 0.7, top: OAK, leg: OAK, shelf: true, set: (g, h) => { P.pile(g, -0.3, h, 0, 3, 4); P.bowl(g, 0.25, h, 0, 1, BLU, true); } });
      piano(K, [2.05, -7.0, H2]); P.bookcase(K, [8.2, -10.0, -H2], { w: 1.8, h: 2.2, m: WHT, cols: 3, rows: 5, seed: 8 }); P.tree(K, [2.2, -10.6, 0], { s: 1.2, kind: 'ficus' }); P.drapes(K, 'n', 0.8, 6.0, { h: 2.75, color: CR, w: 0.5 }); P.pendant(K, 5.2, -7.7, 2.2, 'rings', { rings: [[0.55, 0], [0.36, 0.2]] }); P.art(K, [8.38, -7.9, -H2], { key: 'fa-hills', draw: art.hills, w: 1.3, h: 0.75, y: 1.4, frame: OAK });
    },
    play(K) {
      // מסילה סגלגלה, תחנה, גשר וקוביות; שולחן ציור נמוך ואוהל
      P.rug(K, TRK.x, TRK.z, 3.4, 2.6, { color: '#7fa95e', border: '#5f8a48', bw: 0.1 }); K.put([TRK.x, TRK.z, 0], 0, 0, 0, (g) => { const N = 40, q = (i, k) => [Math.cos(i / N * PI * 2) * (TRK.rx + k), 0.035, Math.sin(i / N * PI * 2) * (TRK.rz + k)]; for (let i = 0; i < N; i++) { for (const k of [-0.05, 0.05]) g.rod(q(i, k), q(i + 1, k), 0.009, P.STEEL, 4); g.rod(q(i, -0.09), q(i, 0.09), 0.012, OAK, 4); } g.box(0.35, 0.02, 0.1, 0.5, 0.22, 0.26, flat(TER), { bev: 0.01 }); g.box(0.35, 0.24, 0.1, 0.6, 0.05, 0.36, flat(BLU)); for (let i = 0; i < 5; i++) { g.cyl(-0.5 + i * 0.16, 0.02, -0.25 + (i % 2) * 0.35, 0.015, 0.015, 0.1, OAK, 5); g.cyl(-0.5 + i * 0.16, 0.1, -0.25 + (i % 2) * 0.35, 0.07, 0.01, 0.2, flat('#3f7a45'), 7); } });
      for (let i = 0; i < 3; i++) K.prop('car' + i, [TRK.x, TRK.z, 0], (g) => { const c = flat(['#c8372d', '#2f6f9a', '#eab744'][i], { gloss: 0.5 }); g.box(0, 0.03, 0, 0.24, 0.1, 0.12, c, { bev: 0.012, bottom: true }); if (!i) { g.cyl(0.07, 0.13, 0, 0.03, 0.035, 0.08, P.BLACK, 8); g.box(-0.06, 0.13, 0, 0.1, 0.08, 0.12, c); } for (const x of [-0.07, 0.07]) for (const z of [-0.06, 0.06]) g.ball(x, 0.03, z, 0.026, 0.026, 0.01, P.BLACK, 8, 5); });
      P.bookcase(K, [8.2, -2.4, -H2], { w: 2.6, h: 1.3, m: WHT, cols: 4, rows: 3, seed: 3, pal: [TER, BLU, YEL, GRN] }); K.put([2.6, -4.2, 0], 0.9, 0.6, 0.5, (g) => { g.box(0, 0.46, 0, 0.9, 0.04, 0.6, WHT, { bev: 0.01, bottom: true }); for (const x of [-0.38, 0.38]) for (const z of [-0.24, 0.24]) g.cyl(x, 0, z, 0.025, 0.025, 0.46, OAK, 6); g.box(-0.1, 0.5, 0, 0.3, 0.006, 0.21, flat('#ffffff')); for (let i = 0; i < 5; i++) g.rod([0.2 + i * 0.03, 0.51, -0.1], [0.24 + i * 0.03, 0.51, 0.08], 0.007, flat([TER, BLU, YEL, GRN, '#8c6fd0'][i]), 5); });
      K.put([2.55, -0.65, 0], 1.1, 0.8, 0.9, (g) => { const c = [TER, YEL, BLU, GRN]; [[-0.3, 0, 0], [0, 0, 0.1], [0.3, 0, -0.05], [-0.15, 0.22, 0.05], [0.15, 0.22, 0], [0, 0.44, 0]].forEach(([x, y, z], i) => g.box(x, y, z, 0.22, 0.22, 0.22, flat(c[i % 4], { gloss: 0.3 }), { bev: 0.015 })); }); P.pendant(K, 5, -2.3, 2.1, 'cone', { m: P.BRASS, s: 1.5 }); P.art(K, [6.0, -4.78, PI], { key: 'fa-lines', draw: art.lines(['#fbf6e8', TER, YEL, GRN, BLU]), w: 1.2, h: 0.75, y: 1.3, frame: WHT });
    },
    kitchen(K) {
      P.kitchen(K, [-4.86, -2.4, H2], { w: 4.2, m: flat('#7fa3b0', { gloss: 0.35 }), top: wood('#d0a770'), k: P.BRASS, upper: 'cab', splash: m('tile', '#fbf8ee'), sinks: 2 }); P.fridge(K, [-4.75, -5.75, H2], { m: WHT, k: P.BRASS });
      P.dining(K, [-3.0, -4.9, 0], { w: 1.9, d: 0.95, n: 3, top: OAK, leg: OAK, chair: { wood: OAK, color: YEL } }); P.pendant(K, -3.0, -4.9, 1.8, 'dome', { m: flat(YEL, { gloss: 0.4 }), s: 1.4 }); P.art(K, [-3.0, -6.18, PI], { key: 'fa-sea', draw: art.sea, w: 1.1, h: 0.65, y: 1.4, frame: OAK });
    },
    shop(K) {
      K.put([-4.8, -8.7, H2], 3.0, 0.66, 0.9, (g) => { g.box(0, 0.84, 0, 3.0, 0.07, 0.66, OAK, { bev: 0.012, bottom: true }); for (const x of [-1.4, 0, 1.4]) for (const z of [-0.27, 0.27]) g.box(x, 0, z, 0.09, 0.84, 0.09, OAK); g.box(0, 0.3, 0, 2.8, 0.04, 0.56, OAK, { bottom: true }); g.box(1.1, 0.91, 0, 0.3, 0.16, 0.2, m('metal', '#3d6187', { gloss: 0.4 }), { bev: 0.02 }); g.box(-0.2, 0.91, 0, 0.36, 0.2, 0.26, wood('#e0bd88')); g.quad([-0.38, 1.11, -0.17], [-0.38, 1.11, 0.17], [-0.2, 1.28, 0.17], [-0.2, 1.28, -0.17], [-0.7, 0.7, 0], flat(TER), [[0, 0], [1, 0], [1, 1], [0, 1]]); g.quad([-0.02, 1.11, -0.17], [-0.02, 1.11, 0.17], [-0.2, 1.28, 0.17], [-0.2, 1.28, -0.17], [0.7, 0.7, 0], flat(TER), [[0, 0], [1, 0], [1, 1], [0, 1]]); g.box(-1.1, 0.34, 0, 0.5, 0.3, 0.4, flat('#b8453a'), { bev: 0.02 }); });
      K.put([-5.17, -8.7, H2], 0, 0, 0, (g) => { g.box(0, 1.25, -0.01, 2.8, 1.1, 0.03, m('perf', '#d9cdb4'), { bottom: true }); for (let i = 0; i < 9; i++) { const x = -1.2 + i * 0.3, h = 0.3 + (i % 3) * 0.12; g.rod([x, 1.45, -0.05], [x, 1.45 + h, -0.05], 0.016, i % 2 ? flat(TER) : OAK, 6); g.box(x, 1.45 + h, -0.05, 0.12 - (i % 3) * 0.03, 0.09, 0.03, P.STEEL); } });
      K.rackShelf([-1.75, -7.2, -H2], { w: 1.5, d: 0.5, h: 2, n: 4, color: '#7a5233' }); P.stool(K, [-3.7, -8.6, 0], { h: 0.55, wood: OAK }); P.pendant(K, -4.6, -8.7, 1.95, 'bar', { w: 1.6, m: P.IRON });
    },
    landing(K) { P.rug(K, 0.75, -6.2, 0.95, 4.4, { color: BLU, border: CR, bw: 0.08 }); P.bookcase(K, [0.6, -10.9, PI], { w: 1.5, h: 1.2, m: WHT, cols: 3, rows: 3, seed: 6 }); K.plant([1.2, -0.5, 0], { s: 0.9, pot: TER }); P.art(K, [1.58, -6, -H2], { key: 'fa-boat', draw: art.boat, w: 0.9, h: 0.65, y: 1.3, frame: OAK }); },
    parents(K) {
      P.bed(K, [7.25, -8.4, -H2], { w: 1.8, frame: OAK, headc: '#a9bcae', wide: 3.2, hh: 1.25, color: CR, throw: GRN, pillow: YEL }); for (const z of [-9.75, -7.05]) P.nightstand(K, [8.15, z, -H2], { m: OAK, seed: 3 }); P.rug(K, 5.2, -8.4, 2, 2.6, { color: CR, border: GRN, bw: 0.1 });
      P.wardrobe(K, [4.0, -5.74, 0], { w: 3.3, h: 2.35, m: WHT }); P.lounge(K, [3.0, -10.3, 2.4], { wood: OAK, color: GRN }); P.drapes(K, 'n', 1.0, 5.6, { h: 2.6, color: CR, w: 0.5 }); P.pendant(K, 5, -8.4, 2.05, 'bulbs', { n: 5 });
    },
    boys(K) { bunk(K, [7.3, -4.45, 0], {}); P.bed(K, [7.25, -1.3, -H2], { w: 0.95, frame: OAK, head: 'wood', color: BLU, throw: YEL, hh: 0.95 }); P.rugRound(K, 4.6, -2.8, 1.2, [[1, BLU], [0.78, CR], [0.45, YEL]]); K.desk([3.0, -4.6, 0], { w: 1.3, color: '#c0905c', chair: BLU, pc: false }); P.bookcase(K, [1.82, -0.95, H2], { w: 1.3, h: 1.7, m: WHT, cols: 2, rows: 4, seed: 5, pal: [TER, BLU, YEL, GRN] }); },
    wash(K) { bathroom(K, [-4.75, -2.8, H2], [-2.6, -4.65, PI], { w: 1.5, color: '#c0905c' }); P.rug(K, -3.4, -2.8, 0.9, 1.5, { color: YEL, border: CR, bw: 0.05 }); P.tree(K, [-4.8, -0.5, 0], { s: 0.8, kind: 'ficus' }); },
    study(K) {
      for (const z of [-6.3, -8.7]) P.bookcase(K, [-5.0, z, H2], { w: 2.3, h: 2.5, m: wood('#8a5a34', 0.35), cols: 3, rows: 6, seed: 20 + (z | 0), pal: ['#7a2f2a', '#5a3a24', '#23486e', '#2f4f3a', '#8a6a2a'] }); K.table([-2.9, -8.0, H2], { w: 1.8, d: 0.9, chairs: 2, color: '#8a5a34' }); K.put([-2.9, -8.0, 0], 0, 0, 0, (g) => { for (const z of [-0.45, 0.4]) { g.box(0, 0.755, z, 0.44, 0.05, 0.3, flat('#7a2f2a'), { bev: 0.01 }); g.box(0, 0.805, z, 0.4, 0.012, 0.27, flat('#f7efd9')); } }); P.pendant(K, -2.9, -8, 1.85, 'dome', { m: P.BRASS, s: 1.2 }); P.rug(K, -3.1, -8, 2.4, 2.6, { color: '#7a3b2a', border: '#d9b46a', bw: 0.12 });
    },
  },
  start(R) { R._tr = 0; R._run = false; train(R); },
  step(R, dt) { if (R._run) { R._tr += dt * 0.9; train(R); if (R._tr > R._end) R._run = false; } },
  actions: () => [act.play('living', [3.1, -7.0]), { id: 'train', room: 'play', at: [4.2, -3.7], r: 1.3, text: (R) => (R._run ? 'לעצור את הרכבת' : 'להפעיל את הרכבת'), run: (R) => { R._run = !R._run; R._end = R._tr + 40; R.sfx('ding', { volume: 0.4 }); } },
    { id: 'work', room: 'shop', at: [-3.9, -7.9], r: 1.0, text: 'לבנות בסדנה', run: (R) => { R.sfx('step', { volume: 0.4 }); R.work(3, 'מודדים, מנסרים, מדביקים…', () => { R.mem.built = (R.mem.built || 0) + 1; R.toast(['בית לציפורים, עם גג אדום', 'מדף חדש לחדר הבנים', 'ארגז לקוביות'][(R.mem.built - 1) % 3] + ' — מוכן!', 'toolbox'); }); } },
    act.read('study', [-4.2, -7.5], ['״ושננתם לבניך ודברת בם״ — דברים ו, ז', '״חנך לנער על פי דרכו״ — משלי כב, ו', '״כי נר מצוה ותורה אור״ — משלי ו, כג'])],
});
function train(R) { for (let i = 0; i < 3; i++) { const o = R.props['car' + i]; if (!o) continue; const a = R._tr - i * 0.24, x = Math.cos(a) * TRK.rx, z = Math.sin(a) * TRK.rz; o.position.x = TRK.x + x; o.position.z = TRK.z + z; o.rotation.y = -Math.atan2(Math.cos(a) * TRK.rz, -Math.sin(a) * TRK.rx); } }
