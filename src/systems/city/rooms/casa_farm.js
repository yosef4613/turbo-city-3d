// בית החווה (r9-homes): מטבח כפרי גדול שיושבים בו, סלון, חדר שינה, ומזווה שהוא גם סדנה. המתבן והמנגל — בחוץ.
import { house, SLEEP, P, m, PI, H2, wood, flat, spot, lit, hearth, bathroom, art, act } from './casa_common.js';
import { jug, hangPot, COPPER } from './apt_parts_b.js';

const OAK = wood('#a9743f', 0.3), PINE = wood('#cfa36b', 0.3), CRM = flat('#f0e3c6', { gloss: 0.35 }), PL = m('plaster', '#f7eed8'), BRK = m('brick', '#c98f72'), FL = m('wood', '#a5754a', { gloss: 0.3 }), TL = m('tile', '#c98a5f'), RED = '#b04a32', YEL = '#e2b04a', BLU = '#4f7f9a', CR = '#f4e9cf';

export default (pl) => house(pl, {
  style: 'wood', deal: { room: 'hall', at: [-1.3, -1.0], wall: [-1.5, -0.09, PI], agent: [-2.5, -1.3, -0.6] },
  pitch: ['המטע שמסביב? פורח באביב. תבואו עם מצלמה.', 'במתבן יש מקום לטרקטור, ולעוד טרקטור.', 'השולחן הזה הכניס שבע־עשרה אורחים. ספרתי צלחות.'],
  wear: { room: 'sleep', at: [2.4, -5.9] }, cook: { room: 'hall', at: [-5.4, -2.5] }, eat: { room: 'hall', at: [-1.0, -3.9] }, meal: [-2.4, 0.76, -3.3, 'hall'],
  storeys: [{ id: 'g', y: 0, h: 2.95, rooms: [
    { id: 'hall', name: 'המטבח הכפרי', r: [-6.9, -5, 1.4, 0], floor: TL, wall: PL, dado: m('wood', '#e6d3ab'), dadoH: 1.0, base: OAK, light: 1.25, windows: [{ side: 's', a: 1.0, b: 3.6, y0: 1.15, y1: 2.3 }], lamps: [lit(-2.4, -3.3, 1.3, 3.4), spot(0, -0.9), spot(-5.4, -1.6), spot(-5.4, -3.8)] },
    { id: 'living', name: 'הסלון', r: [1.4, -5, 6.9, 0], floor: FL, wall: PL, dado: null, base: OAK, light: 1.2, walls: { e: BRK }, windows: [{ side: 's', a: 1.6, b: 3.9, y0: 0.85, y1: 2.3 }], lamps: [lit(4.0, -2.6, 1.3, 3.4), spot(2, -0.8)] },
    { id: 'pantry', name: 'המזווה והסדנה', r: [-6.9, -9.4, -2.6, -5], floor: m('concrete', '#b9ad97'), wall: BRK, dado: null, base: OAK, light: 1.2, windows: [{ side: 'n', a: 1.4, b: 3.0, y0: 1.2, y1: 2.3 }], lamps: [lit(-4.7, -7.2, 1.3)] },
    { id: 'wash', name: 'חדר המים', r: [-2.6, -9.4, 0.8, -5], floor: m('tile', '#e6dcc4'), wall: m('tile', '#f4efe0'), dado: null, base: OAK, light: 1.2, windows: [{ side: 'n', a: 1.0, b: 2.3, y0: 1.2, y1: 2.3 }], lamps: [lit(-0.9, -7.2, 1.1)] },
    { id: 'sleep', name: SLEEP, r: [0.8, -9.4, 6.9, -5], floor: FL, wall: m('plaster', '#e9ddc0'), dado: null, base: OAK, light: 1.2, windows: [{ side: 'n', a: 1.2, b: 4.4, y0: 0.8, y1: 2.35 }], lamps: [lit(3.4, -7.3, 1.2), spot(1.6, -5.8)] },
  ], doors: [{ at: [0, 0], w: 1.2, h: 2.2, kind: 'swing', color: '#8a4a2a' }, { at: [1.4, -2.6], w: 1.8, h: 2.3, kind: 'open', frame: true, frameColor: '#a9743f' }, { at: [-4.4, -5], w: 1.1, h: 2.1, color: '#a9743f' }, { at: [-0.9, -5], w: 1.1, h: 2.1, color: '#a9743f' }, { at: [3.0, -5], w: 1.1, h: 2.1, color: '#a9743f' }] }],
  furnish: {
    hall(K) {
      P.beams(K, 'z', 5, OAK, { w: 0.2, t: 0.2 });
      P.kitchen(K, [-6.56, -2.5, H2], { w: 4.2, m: CRM, top: wood('#c08a52'), k: P.BRASS, upper: 'shelf', splash: m('tile', '#f7efdb'), shelfm: OAK, sinks: 2, pot: '#b04a32' }); P.fridge(K, [-5.9, -4.62, 0], { m: flat('#c9d6cf', { gloss: 0.5 }), h: 1.9, k: P.BRASS });
      P.dining(K, [-2.4, -3.3, 0], { w: 2.7, d: 1.05, n: 4, ends: false, top: OAK, leg: OAK, slab: true, chair: { wood: OAK, color: RED } }); for (const x of [-3.2, -1.6]) P.pendant(K, x, -3.3, 1.8, 'dome', { m: COPPER, s: 1.2 });
      K.put([-2.4, -3.3, 0], 0, 0, 0, (g) => { jug(g, 0.55, 0.76, 0, 1.1, COPPER); P.bowl(g, -0.6, 0.76, 0, 1.2, BLU, true); });
      hangPot(K, -5.9, -0.55, 2.3, { r: 0.14, len: 0.5 }); P.shelf(K, 'n', 6.9, 1.45, 1.3, { m: OAK, br: P.IRON, set: (g, y) => { for (let i = 0; i < 5; i++) { g.cyl(-0.5 + i * 0.25, y, 0, 0.07, 0.07, 0.17, flat(['#d8632a', YEL, '#7fa95e', RED, '#e6d3ab'][i], { gloss: 0.6 }), 10); g.cyl(-0.5 + i * 0.25, y + 0.17, 0, 0.072, 0.072, 0.025, P.BRASS, 10); } } });
      K.put([0.95, -4.4, 0], 0.5, 0.5, 0.6, (g) => { g.cyl(0, 0, 0, 0.22, 0.26, 0.42, PINE, 14); for (let i = 0; i < 7; i++) g.ball(Math.cos(i * 2.4) * 0.13, 0.44 + (i % 2) * 0.05, Math.sin(i * 2.4) * 0.13, 0.055, 0.055, 0.055, flat(i % 3 ? '#e8862b' : '#c8371f', { gloss: 0.4 }), 8, 6); });
    },
    living(K) {
      hearth(K, [6.52, -2.5, -H2], { w: 1.9, m: m('stone', '#d3bf98'), trim: OAK }); P.sofa(K, [3.75, -0.62, 0], { w: 2.0, color: CR, pil: [RED, BLU, YEL], legs: OAK, throw: BLU }); P.lounge(K, [5.3, -4.2, -0.5], { wood: OAK, color: RED, rock: true }); P.rug(K, 3.9, -2.4, 2.5, 1.8, { color: BLU, border: CR, bw: 0.12 }); P.coffee(K, [3.8, -2.4, 0], { w: 1.0, d: 0.6, top: OAK, leg: OAK, set: (g, h) => { P.pile(g, -0.2, h, 0, 3, 9); P.vase(g, 0.25, h, 0, 0.9, RED, true); } });
      P.art(K, [4.9, -4.98, PI], { key: 'fm-hills', draw: art.hills, w: 1.2, h: 0.7, y: 1.4, frame: OAK }); P.tree(K, [6.3, -0.6, 0], { s: 1, kind: 'olive', pot: '#c8714a' }); P.pendant(K, 3.9, -2.4, 2.05, 'basket', { s: 1.4 });
    },
    pantry(K) {
      K.put([-4.7, -9.05, PI], 2.8, 0.6, 0.9, (g) => { g.box(0, 0.84, 0, 2.8, 0.07, 0.6, OAK, { bev: 0.01, bottom: true }); for (const x of [-1.3, 0, 1.3]) for (const z of [-0.24, 0.24]) g.box(x, 0, z, 0.08, 0.84, 0.08, OAK); g.box(-0.9, 0.91, 0, 0.34, 0.18, 0.2, m('metal', '#4a5a66', { gloss: 0.4 }), { bev: 0.02 }); g.box(0.2, 0.91, 0.02, 0.9, 0.03, 0.16, PINE); g.rod([0.7, 0.95, -0.1], [1.1, 0.95, 0.1], 0.018, OAK, 6); g.box(1.12, 0.92, 0.11, 0.1, 0.07, 0.05, P.STEEL); });
      K.put([-4.7, -9.34, PI], 0, 0, 0, (g) => { for (const [x, h, c] of [[-1.15, 0.5, OAK], [-0.95, 0.4, P.STEEL], [0.95, 0.45, P.IRON], [1.15, 0.55, OAK]]) { g.rod([x, 1.5, -0.04], [x, 1.5 + h, -0.04], 0.014, c, 6); g.box(x, 1.46, -0.05, 0.1, 0.1, 0.03, P.STEEL); } });
      for (const z of [-6.2, -7.7]) K.rackShelf([-6.55, z, H2], { w: 1.4, d: 0.5, h: 2.2, n: 4, color: '#7a5233', fill: ['#d8632a', '#e2b04a', '#7fa95e', '#b04a32', '#e6d3ab'] }); K.put([-3.1, -7.4, 0], 0.9, 0.9, 1.0, (g) => { for (const [x, z, y] of [[-0.2, -0.2, 0], [0.24, 0.12, 0], [0, 0, 0.36]]) g.box(x, y, z, 0.42, 0.34, 0.42, wood('#c08a4e'), { bev: 0.01 }); for (let i = 0; i < 6; i++) g.ball(Math.cos(i * 2.4) * 0.12, 0.74, Math.sin(i * 2.4) * 0.12, 0.055, 0.055, 0.055, flat('#e8862b', { gloss: 0.4 }), 8, 6); }); P.pendant(K, -4.7, -8.3, 1.95, 'dome', { m: P.IRON });
    },
    wash(K) { bathroom(K, [-1.5, -8.9, 0], [0.5, -6.6, -H2], { w: 1.2, color: '#a9743f', k: P.BRASS }); P.rug(K, -1.0, -7.8, 1.4, 0.8, { color: BLU, border: CR, bw: 0.05 }); P.tree(K, [0.35, -8.95, 0], { s: 0.7, kind: 'ficus' }); },
    sleep(K) {
      P.beams(K, 'x', 4, OAK, { w: 0.18, t: 0.18 }); P.bed(K, [5.75, -7.3, -H2], { w: 1.8, frame: OAK, head: 'wood', color: CR, throw: RED, pillow: BLU, hh: 1.2 }); for (const z of [-8.6, -6.0]) P.nightstand(K, [6.6, z, -H2], { m: OAK, seed: 4 }); P.rug(K, 3.9, -7.3, 1.8, 2.4, { color: YEL, border: CR, bw: 0.1 }); P.wardrobe(K, [1.7, -5.36, 0], { w: 1.65, h: 2.1, m: CRM });
      K.put([1.15, -7.6, H2], 1.2, 0.5, 0.75, (g) => { g.box(0, 0.7, 0, 1.2, 0.05, 0.5, OAK, { bottom: true, bev: 0.01 }); for (const x of [-0.54, 0.54]) for (const z of [-0.2, 0.2]) g.box(x, 0, z, 0.05, 0.7, 0.05, OAK); P.vase(g, 0.35, 0.75, 0, 1, YEL, true); P.pile(g, -0.25, 0.75, 0, 3, 2); }); P.drapes(K, 'n', 1.0, 4.6, { h: 2.6, color: '#f7efdb', w: 0.5 });
    },
  },
  actions: () => [act.fire('living', [5.5, -2.5]),
    { id: 'work', room: 'pantry', at: [-4.4, -8.3], r: 1.3, text: 'לבנות משהו בסדנה', run: (R) => { const L = ['קן ציפורים', 'כיסא קטן', 'ארגז לתפוזים', 'מעמד לעציצים']; R.menu('מה בונים?', L.map((n) => ({ label: n, item: { name: n, note: 'מנסרים, משייפים ומבריגים', verb: 'לבנות', art: { kind: 'toolbox' } }, run: () => { R.sfx('step', { volume: 0.4 }); R.work(3, 'בונים: ' + n, () => { R.mem.built = (R.mem.built || 0) + 1; R.toast(`${n} — גמור! ${R.mem.built === 1 ? 'העבודה הראשונה שלך בסדנה' : 'כבר ' + R.mem.built + ' עבודות יד'}`, 'toolbox'); }); } }))); } },
    { id: 'jam', room: 'pantry', at: [-5.8, -6.9], r: 1, text: 'לטעום ריבה מהמדף', run: (R) => { const L = ['ריבת תפוזים. מתוקה ומרירה, בדיוק כמו שצריך', 'ריבת תאנים, מהעץ שמאחורי הבית', 'חמוצים! לא ריבה, אבל טעים']; R._j = ((R._j ?? -1) + 1) % L.length; return L[R._j]; } }],
});
