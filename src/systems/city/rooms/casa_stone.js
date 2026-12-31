// בית האבן בעיר העתיקה (r9-homes): קירות אבן, קשתות, רצפה מצוירת, אח וספרייה קטנה בנישה. החצר עם הלימון — בחוץ, בצד הבית.
import { house, SLEEP, P, m, PI, H2, wood, flat, spot, lit, hearth, art, act } from './casa_common.js';
import { tiles, rib, armchair, homeBed, chest, jug, potPlant, COPPER } from './apt_parts_b.js';

const WAL = wood('#7a5233', 0.35), BL = wood('#2f6f9a', 0.35), ST = m('stone', '#e2cfa6'), PL = m('plaster', '#f6ead2'), CR = '#f2e6cb', RED = '#a8432f', FL = m('terrazzo', '#e3d2ac');

export default (pl) => house(pl, {
  style: 'lobby', deal: { room: 'hall', at: [1.0, -1.0], wall: [1.35, -0.09, PI], agent: [1.35, -2.2, -0.6] },
  pitch: ['הקירות האלה עבים. בקיץ לא צריך מזגן.', 'הלימון בחצר נותן פרי כל השנה. בדקתי, חמוץ.', 'שוק, מאפייה ובית כנסת — הכול בהליכה.'],
  wear: { room: 'sleep', at: [0.9, -6.7] }, cook: { room: 'kitchen', at: [-4.7, -8.0] }, eat: { room: 'hall', at: [-1.35, -3.1] }, meal: [-0.4, 0.76, -3.9, 'hall'],
  storeys: [{ id: 'g', y: 0, h: 3.15, rooms: [
    { id: 'hall', name: 'סלון הקשתות', r: [-5.8, -5.6, 2.1, 0], floor: FL, wall: ST, dado: null, base: m('stone', '#b89a68'), light: 1.2, walls: { w: PL }, windows: [{ side: 's', a: 4.4, b: 6.1, y0: 0.8, y1: 2.4 }, { side: 'w', a: 1.6, b: 3.6, y0: 0.7, y1: 2.4 }], lamps: [lit(-3.6, -2.9, 1.2, 3.4), lit(-0.4, -3.9, 1.1), spot(0, -0.9), spot(1.3, -2.4)] },
    { id: 'kitchen', name: 'המטבח', r: [-5.8, -10.3, -2.2, -5.6], floor: FL, wall: PL, dado: m('tile', '#4f8fa8'), dadoH: 1.0, base: m('stone', '#b89a68'), light: 1.25, windows: [{ side: 'w', a: 1.9, b: 3.5, y0: 1.2, y1: 2.4 }], lamps: [lit(-3.9, -8, 1.2), spot(-3, -6.4)] },
    { id: 'sleep', name: SLEEP, r: [-2.2, -10.3, 2.1, -5.6], floor: m('herring', '#b98350', { gloss: 0.35 }), wall: PL, dado: null, base: WAL, light: 1.15, walls: { n: ST }, windows: [{ side: 'n', a: 2.6, b: 3.9, y0: 0.9, y1: 2.4 }], lamps: [lit(0, -7.8, 1.1), spot(1.4, -6.3)] },
  ], doors: [{ at: [0, 0], w: 1.2, h: 2.25, kind: 'swing', color: '#2f6f9a' }, { at: [-4.25, -5.6], w: 1.2, h: 2.4, kind: 'open' }, { at: [0.6, -5.6], w: 1.1, h: 2.2, color: '#7a5233' }] }],
  furnish: {
    hall(K) {
      tiles(K, -5.2, -4.9, 1.5, -1.1, 0.55, { base: flat('#efe0bd', { gloss: 0.3 }), a: flat('#2f6f9a', { gloss: 0.3 }), b: flat('#a8432f', { gloss: 0.3 }), ring: flat('#efe0bd'), core: true, dot: flat('#d9b46a'), band: flat('#2f6f9a', { gloss: 0.3 }), line: flat('#efe0bd') });
      rib(K, -5.8, 2.1, -2.35, 3.15, 2.0, 0.85, 0.34, m('stone', '#d9c294'), m('stone', '#c9ae7c'));
      hearth(K, [-5.45, -4.35, H2], { w: 1.6, m: ST, trim: WAL });
      P.sofa(K, [-2.55, -4.98, 0], { w: 1.9, color: CR, pil: [RED, '#2f6f9a', '#d9b46a'], legs: WAL, throw: '#d9b46a' }); armchair(K, [-4.9, -1.35, 2.5], { color: RED }); P.rug(K, -3.4, -3.6, 2.4, 1.6, { color: RED, border: '#e6c98a', bw: 0.14 });
      P.coffee(K, [-3.3, -3.65, 0], { w: 0.95, d: 0.6, top: WAL, leg: P.BRASS, set: (g, h) => { P.bowl(g, 0.18, h, 0, 0.9, '#2f6f9a', true); P.pile(g, -0.22, h, 0, 2, 3); } });
      P.dining(K, [-0.4, -3.9, 0], { w: 1.25, round: true, n: 4, top: WAL, leg: WAL, chair: { wood: WAL, color: '#2f6f9a' } }); P.pendant(K, -0.4, -3.9, 1.85, 'dome', { m: COPPER, s: 1.3 });
      P.bookcase(K, [1.9, -3.2, -H2], { w: 1.5, h: 2.1, d: 0.3, m: WAL, cols: 2, rows: 5, seed: 6 }); potPlant(K, [1.7, -4.95, 0], { s: 1.1 }); P.art(K, K.wall('s', 6.9, 0.02), { key: 'st-tree', draw: art.tree, w: 0.75, h: 0.95, y: 1.15, frame: WAL });
      P.pendant(K, -3.3, -3.3, 2.05, 'basket', { color: '#e6b060', s: 1.4 });
    },
    kitchen(K) {
      P.kitchen(K, [-5.46, -8.0, H2], { w: 3.6, m: BL, top: m('marble', '#f3ead6'), k: P.BRASS, upper: null, hood: null, sinks: 2, splash: m('tile', '#f3e3bd'), pot: '#c8714a' }); P.fridge(K, [-2.62, -9.85, PI], { m: flat('#f1e6cc', { gloss: 0.5 }), h: 1.95, k: P.BRASS });
      P.shelf(K, 'n', 1.6, 1.5, 1.6, { m: WAL, set: (g, y) => { for (let i = 0; i < 4; i++) jug(g, -0.6 + i * 0.4, y, 0, 0.9, i % 2 ? COPPER : flat('#2f6f9a', { gloss: 0.5 })); } }); K.put([-3.0, -7.4, 0], 0.7, 1.4, 0.9, (g) => { g.box(0, 0.86, 0, 0.7, 0.05, 1.4, WAL, { bev: 0.01, bottom: true }); for (const x of [-0.29, 0.29]) for (const z of [-0.62, 0.62]) g.box(x, 0, z, 0.06, 0.86, 0.06, WAL); g.box(0, 0.28, 0, 0.62, 0.04, 1.3, WAL, { bottom: true }); P.bowl(g, 0, 0.91, 0.3, 1.2, '#d9b46a', true); P.sprig(g, 0.05, 0.91, -0.4, 1.4); jug(g, 0, 0.32, 0, 1.2, COPPER); });
    },
    sleep(K) {
      homeBed(K, [-1.2, -9.2, PI], { w: 1.5 }); P.nightstand(K, [-0.15, -10.0, PI], { m: WAL }); P.wardrobe(K, [1.78, -7.2, -H2], { w: 1.65, h: 2.2, m: WAL }); P.rug(K, 0.3, -8.6, 1.1, 1.9, { color: '#2f6f9a', border: CR, bw: 0.07 }); chest(K, [-1.85, -6.6, H2], { w: 1.1 });
      P.art(K, K.wall('w', 1.6, 0.02), { key: 'st-hills', draw: art.hills, w: 1.1, h: 0.7, y: 1.3, frame: WAL }); P.pendant(K, 0.1, -7.9, 2.15, 'globe', {}); P.drapes(K, 'n', 2.4, 4.1, { h: 2.6, color: CR, w: 0.35 });
    },
  },
  actions: () => [act.fire('hall', [-4.7, -4.1]), act.read('hall', [1.2, -2.9], ['״אם ה׳ לא יבנה בית שוא עמלו בוניו בו״ — תהילים קכז, א', '״הנה מה טוב ומה נעים שבת אחים גם יחד״ — תהילים קלג, א', '״יהי שלום בחילך שלוה בארמנותיך״ — תהילים קכב, ז']),
    { id: 'lemon', room: 'hall', at: [-5.1, -2.7], r: 1.0, text: 'להביט אל החצר', run: (R) => { R.shot({ x: -4.3, y: 1.6, z: -2.6, fov: 60 }, { x: -10, y: 1.3, z: -2.6 }, 4); } }],
});
