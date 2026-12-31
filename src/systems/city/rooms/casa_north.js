// הבית בכפר האגם (r9-homes): בקתת עץ חמה — קורות, אח אבן גדולה, מטבח ירוק ופינת טלסקופ מול היער.
import { house, SLEEP, P, m, PI, H2, wood, flat, spot, lit, hearth, bathroom, art, act } from './casa_common.js';

const LOG = wood('#b07a45'), PINE = wood('#d0a067', 0.3), LOGW = m('wood', '#c99a63', { gloss: 0.15 }), FL = m('wood', '#8f6238', { gloss: 0.35 }), GRN = '#3f6b4a', GK = wood('#4f7d5a', 0.35), RED = '#a83c2c', CR = '#f0e6d0', STN = m('stone', '#a9a59b'), CEIL = m('wood', '#dbb586', { gloss: 0.1 });

export default (pl) => house(pl, {
  style: 'wood', deal: { room: 'hall', at: [1.35, -1.0], wall: [1.55, -0.09, PI], agent: [2.0, -1.9, -0.4] },
  pitch: ['בחורף האח דולקת, ובחוץ ריח של אורן.', 'האגם? רבע שעה ברגל, חמש דקות באופניים.', 'שקט. תקשיבו… זהו, זה השקט.'],
  wear: { room: 'sleep', at: [-2.0, -6.4] }, cook: { room: 'hall', at: [5.0, -3.2] }, eat: { room: 'hall', at: [2.6, -4.4] }, meal: [2.3, 0.76, -3.3, 'hall'],
  storeys: [{ id: 'g', y: 0, h: 3.1, rooms: [
    { id: 'hall', name: 'סלון העץ', r: [-6.5, -5.4, 6.5, 0], floor: FL, wall: LOGW, dado: null, base: LOG, ceil: CEIL, light: 1.25, windows: [{ side: 's', a: 1.6, b: 3.4, y0: 0.9, y1: 2.3 }, { side: 's', a: 9.6, b: 11.4, y0: 0.9, y1: 2.3 }], lamps: [lit(-4, -2.9, 1.3, 3.6), lit(2.3, -3.3, 1.2), spot(0, -0.9), spot(5.3, -1.6), spot(5.3, -4)] },
    { id: 'sleep', name: SLEEP, r: [-6.5, -10, -1.2, -5.4], floor: FL, wall: LOGW, dado: null, base: LOG, ceil: CEIL, light: 1.2, walls: { n: m('plaster', '#dfe3d2') }, windows: [{ side: 'n', a: 0.5, b: 1.7, y0: 0.9, y1: 2.3 }, { side: 'n', a: 3.9, b: 5.0, y0: 0.9, y1: 2.3 }], lamps: [lit(-3.6, -7.6, 1.2), spot(-1.9, -6)] },
    { id: 'den', name: 'פינת היער', r: [-1.2, -10, 3, -5.4], floor: FL, wall: m('plaster', '#6f8a6c'), dado: LOGW, dadoH: 1.0, base: LOG, ceil: CEIL, light: 1.2, windows: [{ side: 'n', a: 0.5, b: 3.7, y0: 0.5, y1: 2.5 }], lamps: [lit(0.9, -7.6, 1.2), spot(2.4, -6)] },
    { id: 'wash', name: 'חדר המים', r: [3, -10, 6.5, -5.4], floor: m('tile', '#c9cec4'), wall: m('tile', '#eef0e6'), dado: null, base: STN, ceil: CEIL, light: 1.2, windows: [{ side: 'n', a: 1.1, b: 2.5, y0: 1.1, y1: 2.3 }], lamps: [lit(4.7, -7.6, 1.1)] },
  ], doors: [{ at: [0, 0], w: 1.2, h: 2.25, kind: 'swing', color: '#2f6f8f' }, { at: [-2.2, -5.4], w: 1.1, h: 2.15, color: '#a9713f' }, { at: [0.6, -5.4], w: 1.9, h: 2.4, kind: 'open', frame: true, frameColor: '#a9713f' }, { at: [4.4, -5.4], w: 1.1, h: 2.15, color: '#a9713f' }] }],
  furnish: {
    hall(K) {
      P.beams(K, 'x', 5, LOG, { w: 0.22, t: 0.24 }); hearth(K, [-6.12, -2.75, H2], { w: 2.3, m: STN, trim: LOG });
      P.sofa(K, [-4.15, -4.75, 0], { w: 2.1, color: GRN, pil: [RED, CR, '#d9a441'], legs: LOG, throw: RED }); P.sofa(K, [-1.55, -2.65, -H2], { w: 1.7, color: GRN, pil: [CR], legs: LOG }); P.lounge(K, [-4.9, -1.1, 2.7], { wood: LOG, color: RED, rock: true });
      P.rug(K, -3.7, -2.9, 2.6, 1.9, { color: RED, border: CR, bw: 0.13 }); P.coffee(K, [-3.7, -2.95, 0], { w: 1.1, d: 0.65, top: LOG, leg: P.IRON, shelf: true, set: (g, h) => { P.pile(g, -0.25, h, 0, 3, 5); P.mug(g, 0.2, h, 0.05, RED); P.mug(g, 0.33, h, -0.1, GRN); } });
      K.put([-6.1, -4.75, H2], 0.7, 0.5, 0.7, (g) => { for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) g.rod([(i - (3 - r) / 2) * 0.17, 0.09 + r * 0.15, -0.22], [(i - (3 - r) / 2) * 0.17, 0.09 + r * 0.15, 0.22], 0.08, wood((i + r) % 2 ? '#8a5a34' : '#a9763f'), 8); });
      P.kitchen(K, [6.16, -2.9, -H2], { w: 3.6, m: GK, top: wood('#c9965a'), k: P.BRASS, upper: 'shelf', splash: m('tile', '#f0ead8'), shelfm: LOG, sinks: 2, pot: '#a83c2c' }); P.fridge(K, [6.15, -0.6, -H2], { m: flat('#f0e6d0', { gloss: 0.5 }), h: 1.9, k: P.BRASS });
      P.dining(K, [2.3, -3.3, 0], { w: 1.8, d: 0.9, n: 2, ends: false, top: LOG, leg: LOG, slab: true, chair: { wood: LOG, color: GRN } }); P.pendant(K, 2.3, -3.3, 1.85, 'dome', { m: flat(RED, { gloss: 0.4 }), s: 1.3 }); P.pendant(K, -3.6, -2.8, 2.2, 'rings', { m: P.IRON, rings: [[0.5, 0]] });
      K.put([-1.3, -0.12, PI], 0, 0, 0, (g) => { P.beam(g, [-0.6, 1.7, 0], [0.6, 1.7, 0], 0.03, 0.12, LOG); for (let i = 0; i < 4; i++) g.rod([-0.45 + i * 0.3, 1.68, 0], [-0.45 + i * 0.3, 1.72, -0.1], 0.014, P.IRON, 6); g.box(-0.45, 0.95, -0.1, 0.4, 0.72, 0.12, m('fabric', GRN), { bev: 0.05 }); g.box(0.15, 1.1, -0.1, 0.16, 0.6, 0.06, m('fabric', RED), { bev: 0.02 }); });
      P.art(K, [-4.1, -5.38, PI], { key: 'nt-hills', draw: art.hills, w: 1.3, h: 0.75, y: 1.45, frame: LOG }); K.plant([3.4, -0.6, 0], { s: 1.1, pot: '#a83c2c' });
    },
    sleep(K) {
      P.beams(K, 'x', 4, LOG, { w: 0.2, t: 0.2 }); P.bed(K, [-3.9, -8.85, PI], { w: 1.7, frame: LOG, head: 'wood', color: RED, throw: CR, pillow: GRN, hh: 1.25 }); for (const x of [-5.1, -2.7]) P.nightstand(K, [x, -9.7, PI], { m: LOG, seed: 3 }); P.rug(K, -3.9, -7.0, 2.6, 1.5, { color: CR, border: GRN, bw: 0.1 });
      P.wardrobe(K, [-1.55, -7.2, -H2], { w: 1.65, h: 2.1, m: LOG, k: P.IRON }); K.box([-6.1, -6.3, H2], 1.1, 0.5, 0.5, LOG, { bev: 0.02 }); P.art(K, [-6.48, -7.6, H2], { key: 'nt-tree', draw: art.tree, w: 0.7, h: 0.9, y: 1.2, frame: LOG });
    },
    den(K) {
      P.rugRound(K, 0.9, -7.6, 1.25, [[1, GRN], [0.82, CR], [0.4, RED]]); P.lounge(K, [-0.2, -7.4, 0.5], { wood: LOG, color: '#d9a441', head: CR }); P.floorLamp(K, [-0.85, -6.6, 0], { m: P.IRON }); P.bookcase(K, [2.82, -7.0, -H2], { w: 1.9, h: 2.2, m: LOG, cols: 3, rows: 5, seed: 15 });
      K.put([1.6, -9.0, 0], 0.6, 0.6, 1.3, (g) => { for (let i = 0; i < 3; i++) { const a = i * 2.094; g.rod([0, 1.05, 0], [Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32], 0.02, LOG, 6); } g.rod([0, 1.08, 0.4], [0, 1.38, -0.42], 0.06, flat('#f2efe6', { gloss: 0.5 }), 12); g.rod([0, 1.36, -0.36], [0, 1.41, -0.5], 0.075, P.BRASS, 12); g.rod([0, 1.0, 0.36], [0, 1.08, 0.5], 0.03, P.BLACK, 8); });
    },
    wash(K) { bathroom(K, [4.75, -9.45, 0], [6.15, -7.4, -H2], { w: 1.2, color: '#b07a45' }); P.rug(K, 4.6, -8.3, 1.4, 0.8, { color: GRN, border: CR, bw: 0.05 }); P.tree(K, [3.5, -6.3, 0], { s: 0.8, kind: 'ficus' }); },
  },
  actions: () => [act.fire('hall', [-5.1, -2.2], { r: 1.0 }), act.read('den', [2.1, -7.0], ['״שמעו הרים את ריב ה׳״ — מיכה ו, ב', '״ישמח ישראל בעשיו״ — תהילים קמט, ב', 'מדריך היער: אורן מזהים לפי המחטים, אלון לפי הבלוטים']),
    { id: 'scope', room: 'den', at: [1.4, -8.1], r: 1, text: 'להביט בטלסקופ', sub: 'אל היער', run: (R) => { R.shot({ x: 1.0, y: 1.55, z: -9.2, fov: 34 }, { x: 0.8, y: 1.6, z: -16 }, 4.5); } }],
});
