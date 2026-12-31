// בית הדייגים בנמל האי (r9-homes): חדר אחד גדול עם אח ומטבח, חדר שינה ופינת רשתות. 8.3 × 8.6 מ', כמו מבחוץ.
import { house, P, m, PI, H2, wood, flat, fab, spot, lit, hearth, art, act } from './casa_common.js';

const PINE = wood('#c79a63'), BLUE = wood('#3f7f9a', 0.35), WALL = m('plaster', '#f6f1e4'), PLK = m('wood', '#d8d3c4', { gloss: 0.15 }), FL = m('wood', '#b98d5e', { gloss: 0.3 }), ROPE = fab('#cdb68a'), IR = P.IRON;
const buoy = (g, x, y, z, c) => { g.ball(x, y, z, 0.1, 0.13, 0.1, flat(c), 10, 7); g.cyl(x, y - 0.03, z, 0.104, 0.104, 0.05, flat('#f7f3e8'), 12); g.rod([x, y + 0.12, z], [x, y + 0.34, z], 0.008, ROPE, 4); };

export default (pl) => house(pl, {
  style: 'wood', deal: { room: 'hall', at: [-1.6, -1.0], wall: [-1.75, -0.09, PI], agent: [2.6, -1.0, 0.6] },
  pitch: ['קטן? חם! ומהחלון רואים את המפרץ.', 'הדייג שגר כאן עבר לגור ליד הנכדים. את הרשתות הוא השאיר.', 'מכאן לסירות חמש דקות הליכה. בלי פקקים.'],
  wear: { room: 'sleep', at: [0.05, -6.6] }, cook: { room: 'hall', at: [3.7, -2.9] }, eat: { room: 'hall', at: [1.2, -3.05] }, meal: [1.75, 0.76, -3.05, 'hall'],
  storeys: [{ id: 'g', y: 0, h: 2.75, rooms: [
    { id: 'hall', name: 'הסלון', r: [-3.3, -4.9, 5, 0], floor: FL, wall: WALL, dado: PLK, dadoH: 1.05, base: BLUE, ceil: PLK, light: 1.15, windows: [{ side: 's', a: 1.0, b: 2.3, y0: 0.95, y1: 2.15 }, { side: 'e', a: 3.0, b: 4.3, y0: 1.1, y1: 2.15 }], lamps: [lit(-1.6, -2.8, 1.1), lit(1.8, -3.0, 1.2), spot(0, -0.8), spot(4.1, -3.2), spot(4.1, -1.4)] },
    { id: 'sleep', name: 'חדר השינה', r: [-3.3, -8.6, 1.2, -4.9], floor: FL, wall: m('plaster', '#dfe9ea'), dado: PLK, dadoH: 1.05, base: BLUE, ceil: PLK, light: 1.1, windows: [{ side: 'n', a: 1.7, b: 3.5, y0: 0.9, y1: 2.2 }], lamps: [lit(-0.8, -6.7, 1.1), spot(0.5, -5.6)] },
    { id: 'nets', name: 'פינת הרשתות', r: [1.2, -8.6, 5, -4.9], floor: m('wood', '#a87f55'), wall: PLK, base: BLUE, ceil: PLK, light: 1.1, windows: [{ side: 'n', a: 1.0, b: 2.9, y0: 0.95, y1: 2.15 }], lamps: [lit(3.1, -6.8, 1.2)] },
  ], doors: [{ at: [0, 0], w: 1.2, h: 2.2, kind: 'swing', color: '#3f7f68' }, { at: [0.45, -4.9], w: 0.95, h: 2.1, kind: 'swing', color: '#3f7f9a' }, { at: [3.6, -4.9], w: 1.2, h: 2.15, kind: 'open', frame: true, frameColor: '#3f7f9a' }] }],
  furnish: {
    hall(K, R, L) {
      P.beams(K, 'x', 4, PINE);
      hearth(K, [-2.98, -3.4, H2], { w: 1.5, m: m('brick', '#e9e2d4'), trim: PINE });
      P.sofa(K, [-1.45, -4.35, 0], { w: 1.8, color: '#3f6f8c', pil: ['#f3efe2', '#d8632a'], legs: PINE, throw: '#e9dfc4' }); P.rug(K, -1.3, -3.1, 2.2, 1.5, { color: '#ece4d0', border: '#3f7f9a', bw: 0.09 });
      P.coffee(K, [-1.2, -3.15, 0], { round: true, w: 0.75, top: PINE, leg: IR, set: (g, h) => { P.pile(g, -0.1, h, 0.05, 2, 4); P.mug(g, 0.16, h, -0.08, '#3f7f9a'); } });
      P.lounge(K, [-2.8, -1.95, 1.3], { wood: PINE, color: '#d9b98a', rock: true });
      // מטבח לאורך הקיר הימני
      P.kitchen(K, [4.66, -2.75, -H2], { w: 3, m: BLUE, top: wood('#d9b98a'), k: P.BRASS, upper: 'shelf', splash: m('tile', '#f2f5f3'), shelfm: PINE, sinks: 2 }); P.fridge(K, [4.65, -0.62, -H2], { m: flat('#f1ead8', { gloss: 0.5 }), h: 1.85, k: P.BRASS });
      P.dining(K, [1.75, -3.05, 0], { w: 1.2, round: true, n: 4, top: PINE, leg: BLUE, chair: { wood: PINE, color: '#3f7f9a' } });
      P.pendant(K, 1.75, -3.05, 1.75, 'basket', { color: '#e3c48e', s: 1.2 }); P.pendant(K, -1.2, -2.6, 2.0, 'dome', { m: BLUE });
      // כניסה: מתלה עם מעיל גשם ומגפיים, הגה על הקיר, מצופים
      K.put([2.0, -0.12, PI], 0, 0, 0, (g) => { P.beam(g, [-0.6, 1.7, 0], [0.6, 1.7, 0], 0.03, 0.12, PINE); for (let i = 0; i < 4; i++) g.rod([-0.45 + i * 0.3, 1.68, 0], [-0.45 + i * 0.3, 1.71, -0.1], 0.013, P.BRASS, 6); g.box(-0.45, 0.95, -0.1, 0.38, 0.72, 0.1, fab('#e3b23c'), { bev: 0.04 }); g.cyl(-0.15, 1.6, -0.1, 0.15, 0.09, 0.09, fab('#e3b23c'), 12); g.box(0.45, 1.15, -0.09, 0.32, 0.5, 0.08, fab('#2f5d7c'), { bev: 0.04 }); for (const x of [-0.5, -0.33]) { g.box(x, 0, -0.16, 0.11, 0.06, 0.27, flat('#2f6b57', { gloss: 0.5 })); g.cyl(x, 0.05, -0.1, 0.055, 0.065, 0.33, flat('#2f6b57', { gloss: 0.5 }), 9); } });
      P.art(K, K.wall('n', 1.9, 0.02), { key: 'fish-sea', draw: art.sea, w: 1.05, h: 0.62, y: 1.4, frame: PINE });
      K.put([1.75, -4.84, PI], 0, 0, 0, (g) => { buoy(g, -0.35, 1.5, -0.1, '#e8694a'); buoy(g, -0.08, 1.35, -0.1, '#f2b63c'); buoy(g, 0.2, 1.56, -0.1, '#3f7f9a'); });
      K.plant([4.6, -4.55, 0], { s: 0.8, pot: '#c8714a' }); if (L.owned) K.clock(K.wall('w', 1.0, 0.03));
    },
    sleep(K) {
      P.beams(K, 'x', 3, PINE);
      P.bed(K, [-2.2, -7.48, PI], { w: 1.5, frame: PINE, head: 'wood', color: '#3f6f8c', throw: '#ece4d0', pillow: '#f2b63c', hh: 1.1 }); P.nightstand(K, [-1.12, -8.3, PI], { m: PINE }); P.rug(K, -0.6, -6.7, 1.3, 1.9, { color: '#ece4d0', border: '#d8632a', bw: 0.07 });
      P.wardrobe(K, [0.85, -6.7, -H2], { w: 1.65, h: 2.05, m: flat('#eef0ea', { gloss: 0.3 }) }); P.drapes(K, 'n', 1.5, 3.7, { h: 2.3, color: '#dfe6e4', w: 0.4 });
      P.art(K, K.wall('w', 1.2, 0.02), { key: 'fish-boat', draw: art.boat, w: 0.75, h: 0.55, y: 1.4, frame: PINE }); K.box([-2.9, -5.5, H2], 0.8, 0.45, 0.45, wood('#8a5a34'), { bev: 0.02 });
    },
    nets(K) {
      // שולחן עבודה: רשת שמתקנים, חכות על הקיר, חבית וחבלים
      K.put([3.1, -8.2, PI], 2.6, 0.66, 0.88, (g) => { g.box(0, 0.82, 0, 2.6, 0.06, 0.66, PINE, { bev: 0.01, bottom: true }); for (const x of [-1.2, 1.2]) for (const z of [-0.26, 0.26]) g.box(x, 0, z, 0.08, 0.82, 0.08, PINE); g.box(0, 0.25, 0, 2.4, 0.04, 0.55, PINE, { bottom: true }); for (let i = 0; i < 9; i++) g.rod([-0.9 + i * 0.13, 0.89, -0.3], [-0.6 + i * 0.09, 0.9, 0.28], 0.008, flat('#4f8f8a'), 4); for (let i = 0; i < 5; i++) g.rod([-0.95, 0.9, -0.25 + i * 0.12], [0.2, 0.9, -0.2 + i * 0.11], 0.008, flat('#4f8f8a'), 4); g.cyl(0.75, 0.88, 0.05, 0.13, 0.13, 0.12, ROPE, 14); g.box(0.4, 0.88, -0.1, 0.3, 0.12, 0.2, flat('#d8632a'), { bev: 0.02 }); g.box(-0.7, 0.29, 0, 0.6, 0.3, 0.4, wood('#c08a4e')); g.box(0.3, 0.29, 0, 0.55, 0.26, 0.4, BLUE); });
      K.put([4.9, -6.7, -H2], 0, 0, 0, (g) => { for (const y of [0.9, 1.7]) g.box(0, y, -0.03, 1.9, 0.08, 0.06, PINE, { bottom: true }); for (let i = 0; i < 5; i++) { const x = -0.75 + i * 0.36; g.rod([x, 0.35, -0.1], [x + 0.1, 2.35, -0.08], 0.013, flat(['#8a5a34', '#2f5d7c', '#2b2f33', '#8a5a34', '#b8453a'][i]), 6); g.cyl(x + 0.02, 0.72, -0.13, 0.04, 0.04, 0.05, P.STEEL, 10); } });
      K.put([1.75, -7.4, 0.3], 0.6, 0.6, 0.8, (g) => { g.cyl(0, 0, 0, 0.27, 0.3, 0.42, wood('#8a5a34'), 14, { noTop: true }); g.cyl(0, 0.42, 0, 0.3, 0.27, 0.4, wood('#8a5a34'), 14); for (const y of [0.12, 0.66]) g.cyl(0, y, 0, 0.305, 0.305, 0.05, IR, 14); buoy(g, 0.05, 0.95, 0, '#e8694a'); });
      P.stool(K, [3.0, -7.35, 0], { h: 0.5, wood: PINE }); P.pendant(K, 3.1, -7.8, 1.8, 'dome', { m: IR });
    },
  },
  actions: () => [
    act.fire('hall', [-2.2, -3.3]),
    { id: 'mend', room: 'nets', at: [3.0, -7.2], r: 1.2, text: 'לתקן רשת', run: (R) => { R.work(2.6, 'קושרים קשר ועוד קשר…', () => { R.mem.nets = (R.mem.nets || 0) + 1; R.toast(R.mem.nets === 1 ? 'הרשת שלמה. קשר דייגים אחד כבר למדת' : `כבר ${R.mem.nets} רשתות מתוקנות`, 'fish'); }); } },
    { id: 'window', room: 'sleep', at: [-0.55, -7.9], r: 0.8, text: 'להביט אל המפרץ', run: (R) => { R.shot({ x: -0.7, y: 1.6, z: -7.7, fov: 62 }, { x: -0.7, y: 1.45, z: -12 }, 4); } },
  ],
});
