// וילת המזח באי הדקל (r9-homes): מודרנית ולבנה. מהסלון יוצאים בדלת הזכוכית אל הבריכה והמזח האמיתיים, ולמעלה חדר שינה מול המים.
import { house, SLEEP, P, m, PI, H2, wood, flat, fab, spot, lit, aquarium, bathroom, art, act } from './casa_common.js';

const OAK = wood('#c9a678', 0.45), DARK = wood('#4a3a2e', 0.5), WHITE = flat('#f8f6f0', { gloss: 0.5 }), PL = m('plaster', '#faf8f2'), SEA = m('plaster', '#bcd8dc'), FL = m('marble', '#efeae0', { gloss: 0.7 }), MARB = m('marble', '#f4f1ea', { gloss: 0.7 }), TEAL = '#2e8f98', SAND = '#e6d9bf', COR = '#e8764f', IR = P.IRON;
const ST = [-1.0, -3.6, 2.9, -2.5];
// האקווריום: בין הסלון לחדר השייט, על הקיר השמאלי
const TANK = { x: -5.55, z: -4.4, yaw: H2, w: 2.2, y: 0.8, h: 0.8 };

export default (pl) => house(pl, {
  style: 'lobby', deal: { room: 'hall', at: [1.25, -1.0], wall: [1.7, -0.09, PI], agent: [2.6, -1.4, 0.8] },
  pitch: ['היאכטה בחוץ? באה עם הבית. לא טעות.', 'מהספה עד הסירה: שלושים צעדים. ספרתי.', 'הבריכה לצד אחד, הים לצד השני. צריך רק להחליט.'],
  wear: { room: 'closet', at: [-4.2, -5.0] }, cook: { room: 'kitchen', at: [-3.9, -1.35] }, eat: { room: 'living', at: [2.0, -4.35] }, meal: [2.2, 0.76, -5.2, 'living'], tank: TANK,
  storeys: [
    { id: 'g', y: 0, h: 3, rooms: [
      { id: 'hall', name: 'המבואה', r: [-1.9, -2.4, 3.7, 0], floor: FL, wall: PL, dado: null, base: MARB, light: 1.3, lamps: [spot(0, -1), spot(2.4, -1), lit(0.8, -1.5, 0.8)] },
      { id: 'living', name: 'סלון הים', r: [-5.9, -6.4, 3.7, -2.4], h: 3.3, floor: FL, wall: PL, dado: null, base: MARB, light: 1.35, ceilHole: ST, link: 'landing', walls: { w: SEA }, windows: [{ side: 'n', a: 0.35, b: 2.7, y0: 0.15, y1: 2.6 }, { side: 'n', a: 5.1, b: 9.2, y0: 0.15, y1: 2.6 }], lamps: [lit(-3.6, -4.8, 1.3, 3.6), lit(2.2, -5.2, 1.1), spot(-1.4, -5.8), spot(-5, -3), spot(-2.2, -3)] },
      { id: 'kitchen', name: 'המטבח', r: [-5.9, -2.4, -1.9, 0], floor: FL, wall: PL, dado: null, base: MARB, light: 1.3, windows: [{ side: 's', a: 1.5, b: 3.4, y0: 1.15, y1: 2.3 }], lamps: [spot(-5, -1.2), spot(-3.9, -1.2), spot(-2.8, -1.2)] },
      { id: 'boat', name: 'חדר השייט', r: [-8.6, -6.4, -5.9, 0], floor: m('wood', '#b98d5e', { gloss: 0.35 }), wall: m('slats', '#d8c3a0'), dado: null, base: DARK, light: 1.2, windows: [{ side: 'w', a: 2, b: 4.2, y0: 0.9, y1: 2.3 }], lamps: [lit(-7.2, -3.2, 1.2), spot(-7.2, -1), spot(-7.2, -5.6)] },
    ], doors: [
      { at: [0, 0], w: 1.3, h: 2.3, kind: 'swing', color: '#a87647' }, { at: [-2, -6.4], w: 2.2, h: 2.6, kind: 'slide' },
      { at: [-0.9, -2.4], w: 1.7, h: 2.6, kind: 'open' }, { at: [-3.9, -2.4], w: 2.9, h: 2.6, kind: 'open' }, { at: [-1.9, -1.6], w: 1.1, h: 2.4, kind: 'open' }, { at: [-5.9, -1.65], w: 1.1, h: 2.2, kind: 'swing', color: '#c9a678' },
    ], stairs: [{ r: ST, dir: 'w', rise: 3.3, room: 'living' }] },
    { id: 'u', y: 3.3, h: 2.9, rooms: [
      { id: 'landing', name: 'קומת הים', r: [-2.4, -3.7, 3.7, 1.1], floor: OAK, wall: PL, dado: null, base: MARB, light: 1.3, floorHole: ST, link: 'living', windows: [{ side: 's', a: 1, b: 4.6, y0: 0.9, y1: 2.3 }], lamps: [spot(-1.7, -3), spot(0, -0.6), spot(2.6, -0.6), lit(1, -1.2, 0.9)] },
      { id: 'master', name: SLEEP, r: [-2.4, -7, 3.7, -3.7], floor: OAK, wall: PL, dado: null, base: MARB, light: 1.3, walls: { e: SEA }, windows: [{ side: 'n', a: 0.5, b: 5.6, y0: 0.15, y1: 2.6 }], lamps: [lit(1.4, -5.2, 1.2, 3.4), spot(-1.8, -4.3), spot(-1.8, -6.4)] },
      { id: 'closet', name: 'הארון וחדר המים', r: [-5.9, -7, -2.4, -3], floor: m('marble', '#e6e0d4', { gloss: 0.6 }), wall: m('plaster', '#eef3f1'), dado: null, base: MARB, light: 1.3, windows: [{ side: 'n', a: 0.8, b: 2.7, y0: 0.9, y1: 2.3 }], lamps: [lit(-4.2, -5, 1.1), spot(-5.2, -3.6), spot(-3.1, -6.4)] },
      { id: 'study', name: 'חדר העבודה', r: [-5.9, -3, -2.4, 1.1], floor: OAK, wall: SEA, dado: null, base: MARB, light: 1.3, windows: [{ side: 's', a: 0.8, b: 2.8, y0: 0.9, y1: 2.3 }], lamps: [lit(-4.2, -0.9, 1.1), spot(-3, -2.4)] },
    ], doors: [{ at: [-1.75, -3.7], w: 1.1, h: 2.2, color: '#c9a678' }, { at: [-2.4, -4.4], w: 1.1, h: 2.2, color: '#c9a678' }, { at: [-2.4, -0.4], w: 1.1, h: 2.2, color: '#c9a678' }] },
  ],
  furnish: {
    hall(K) {
      P.rug(K, 0, -1.25, 1.4, 1.7, { color: SAND, border: TEAL, bw: 0.07 }); P.credenza(K, [3.48, -1.25, -H2], { w: 1.5, d: 0.36, m: OAK, k: IR, set: (g, h) => { P.vase(g, 0.45, h, 0, 1.2, '#f4f1ea', true); P.bowl(g, -0.35, h, 0, 1, TEAL); } }); P.art(K, [3.68, -1.25, -H2], { key: 'wt-lines', draw: art.lines(['#f6f1e4', '#2e8f98', '#8fc6c8', '#e6d9bf', '#e8764f']), w: 1.1, h: 0.85, y: 1.2, frame: OAK });
      P.slatWall(K, 'n', 2.1, 5.5, { h: 3, m: OAK }); P.pendant(K, 1.1, -1.2, 2.2, 'globe', { s: 1.2 });
    },
    living(K) {
      aquarium(K, [TANK.x, TANK.z, TANK.yaw], { w: TANK.w, h: TANK.h, y: TANK.y, m: OAK });
      P.sofa(K, [-3.3, -3.05, PI], { w: 2.2, color: '#f0ebdf', pil: [TEAL, COR, SAND], throw: '#8fc6c8', legs: OAK }); P.lounge(K, [-4.75, -5.75, 1.0], { wood: OAK, color: TEAL, head: '#f7f3ea' }); P.rug(K, -3.3, -4.5, 2.5, 1.9, { color: '#f1ece0', border: '#8fc6c8', bw: 0.1 }); P.coffee(K, [-3.2, -4.45, 0], { w: 1.15, d: 0.65, top: MARB, leg: P.BRASS, set: (g, h) => { P.pile(g, -0.25, h, 0, 3, 11); P.bowl(g, 0.25, h, 0, 0.9, '#f4f1ea', true); } });
      P.dining(K, [2.2, -5.2, 0], { w: 1.9, d: 0.95, n: 2, ends: false, top: OAK, leg: IR, chair: { wood: OAK, color: TEAL } }); P.pendant(K, 2.2, -5.2, 1.85, 'bar', { w: 1.3 });
      P.drape(K, 'n', 0.12, 0.5, { h: 2.85, color: '#f3efe6' }); P.drape(K, 'n', 9.1, 9.5, { h: 2.85, color: '#f3efe6' }); P.tree(K, [-0.3, -6.0, 0], { s: 1.15, kind: 'ficus', pot: '#f4f1ea' });
    },
    kitchen(K) {
      P.kitchen(K, [-3.6, -0.42, 0], { w: 3.3, m: WHITE, top: MARB, k: IR, upper: null, hood: null, sinks: 2, splash: m('tile', '#dfeceb') }); P.fridge(K, [-5.45, -0.45, 0], { m: OAK, h: 2.3, k: IR }); P.island(K, [-3.9, -2.0, 0], { w: 1.0, d: 0.5, m: OAK, top: MARB, n: 0 });
      for (const x of [-4.3, -3.5]) P.pendant(K, x, -1.95, 1.95, 'cone', { m: P.BRASS });
    },
    boat(K) {
      // קיר השייט: הגה, חליפות הצלה, קשרים, מפת המפרץ; ושולחן עם דגם מפרשית
      K.put([-7.25, -6.3, PI], 0, 0, 0, (g) => { P.beam(g, [-1.1, 1.85, 0], [1.1, 1.85, 0], 0.04, 0.12, DARK); for (let i = 0; i < 4; i++) { const x = -0.84 + i * 0.56; g.rod([x, 1.83, 0], [x, 1.86, -0.12], 0.013, P.BRASS, 6); g.box(x, 1.1, -0.12, 0.42, 0.62, 0.14, fab(i % 2 ? '#f2b63c' : COR), { bev: 0.05 }); g.box(x, 1.36, -0.2, 0.42, 0.06, 0.01, flat('#f7f3e8')); g.box(x, 1.12, -0.2, 0.05, 0.56, 0.01, flat('#2b2f33')); } });
      K.prop('helm', [-8.42, -4.9, H2], (g) => { P.ring(g, 0, 0, 0, 0.42, 0.034, DARK, 'z', 26, 6); P.ring(g, 0, 0, 0, 0.12, 0.03, P.BRASS, 'z', 16, 5); for (let i = 0; i < 8; i++) { const a = i * PI / 4; g.rod([Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0], [Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0], 0.018, DARK, 6); } }, { y: 1.55 });
      P.art(K, [-8.58, -1.2, H2], { key: 'wt-boat', draw: art.boat, w: 1.1, h: 0.8, y: 1.2, frame: DARK });
      K.put([-7.0, -2.9, 0], 1.5, 0.75, 0.8, (g) => { g.box(0, 0.74, 0, 1.5, 0.06, 0.75, OAK, { bev: 0.012, bottom: true }); for (const x of [-0.62, 0.62]) for (const z of [-0.28, 0.28]) g.box(x, 0, z, 0.07, 0.74, 0.07, OAK); g.ball(0, 0.93, 0, 0.42, 0.09, 0.11, flat('#22415f', { gloss: 0.6 }), 16, 8); g.box(0, 0.955, 0, 0.66, 0.02, 0.15, OAK); g.rod([0.05, 0.96, 0], [0.05, 1.72, 0], 0.01, DARK, 6); P.face(g, [0.03, 1.02, 0], [-0.36, 1.02, 0.03], [0.03, 1.68, 0], [0.03, 1.68, 0], [0, 0, 1], fab('#fbf6ea')); P.face(g, [0.03, 1.02, 0], [-0.36, 1.02, 0.03], [0.03, 1.68, 0], [0.03, 1.68, 0], [0, 0, -1], fab('#fbf6ea')); P.face(g, [0.08, 1.02, 0], [0.36, 1.0, 0.02], [0.08, 1.58, 0], [0.08, 1.58, 0], [0, 0, 1], fab(COR)); P.face(g, [0.08, 1.02, 0], [0.36, 1.0, 0.02], [0.08, 1.58, 0], [0.08, 1.58, 0], [0, 0, -1], fab(COR)); g.box(0, 0.8, 0, 0.4, 0.04, 0.16, DARK); });
      K.box([-8.2, -0.5, 0], 0.7, 0.5, 0.6, OAK, { bev: 0.02 }); K.put([-6.4, -0.45, 0], 0.5, 0.5, 0.5, (g) => { for (let i = 0; i < 5; i++) P.ring(g, 0, 0.05 + i * 0.07, 0, 0.2, 0.035, fab(i % 2 ? '#e6d9bf' : '#cdb68a'), 'y', 16, 5); });
    },
    landing(K) { P.rug(K, 0.6, -0.8, 2.6, 1.5, { color: SAND, border: TEAL, bw: 0.08 }); P.sofa(K, [3.15, -0.7, -H2], { w: 1.8, color: '#dfe9e6', pil: [COR, SAND], legs: OAK }); P.bookcase(K, [-0.2, 0.92, 0], { w: 2.4, h: 0.95, m: OAK, cols: 3, rows: 2, seed: 5 }); P.tree(K, [3.2, 0.65, 0], { s: 0.9, kind: 'olive' }); P.pendant(K, 0.8, -0.9, 2.15, 'rings', { rings: [[0.45, 0], [0.3, 0.18]] }); },
    master(K) {
      P.bed(K, [2.55, -5.3, -H2], { w: 1.8, frame: OAK, headc: '#8fc6c8', wide: 3.0, hh: 1.3, color: '#f4f1ea', throw: TEAL, pillow: COR }); for (const z of [-6.65, -3.98]) P.nightstand(K, [3.45, z, -H2], { m: OAK, k: IR, seed: 5 }); P.rug(K, 1.2, -5.3, 2.6, 2.4, { color: '#f1ece0', border: '#8fc6c8', bw: 0.08 });
      P.lounge(K, [-1.7, -6.2, -0.7], { wood: OAK, color: TEAL }); P.drapes(K, 'n', 0.12, 5.95, { h: 2.75, color: '#f3efe6', w: 0.5 }); P.pendant(K, 0.8, -5.2, 2.15, 'bulbs', { n: 5 }); P.art(K, [0.6, -3.72, 0], { key: 'wt-sea', draw: art.sea, w: 1.4, h: 0.75, y: 1.3, frame: OAK });
    },
    closet(K) { P.wardrobe(K, [-4.4, -3.35, 0], { w: 2.4, h: 2.4, m: OAK, k: IR }); bathroom(K, [-4.7, -6.45, 0], [-5.6, -4.9, H2], { w: 1.2, color: '#c9a678', k: IR }); P.rug(K, -3.9, -5.4, 1.3, 0.8, { color: SAND, border: TEAL, bw: 0.05 }); P.tree(K, [-2.8, -6.55, 0], { s: 0.8, kind: 'ficus' }); },
    study(K) { K.desk([-4.3, -0.7, PI], { w: 1.7, color: '#c9a678', body: '#f0ece2', chair: '#2e8f98', lamp: true }); P.bookcase(K, [-5.7, -1.4, H2], { w: 2.4, h: 2.2, m: OAK, cols: 3, rows: 5, seed: 8, led: true }); P.art(K, [-4.2, -2.97, PI], { key: 'wt-tree', draw: art.tree, w: 0.8, h: 0.95, y: 1.1, frame: OAK }); P.tree(K, [-2.85, 0.6, 0], { s: 0.8, kind: 'ficus' }); },
  },
  actions: (L) => [
    act.feed('living', [-4.7, -4.4]),
    { id: 'helm', room: 'boat', at: [-7.7, -4.9], r: 1, text: 'לסובב את ההגה', run: (R) => { const o = R.props.helm; if (!o) return null; const a = o.rotation.z; o.rotation.order = 'YXZ'; P.tween(2.2, (e) => { o.rotation.z = a + Math.sin(e * PI) * 2.4; }); R.sfx('step', { volume: 0.25 }); return L.owned ? 'הסירה עצמה מחכה במזח שמאחורי הבית' : 'הגה של אונייה ישנה. הוא נשאר עם הבית'; } },
    { id: 'seaview', room: 'master', at: [-0.6, -6.4], r: 0.9, text: 'להביט אל המים', run: (R) => { R.shot({ x: 0.4, y: R.st.y + 1.6, z: -5.6, fov: 62 }, { x: 0.2, y: R.st.y + 1.0, z: -12 }, 4.5); } },
    act.read('study', [-4.95, -1.6], ['״יורדי הים באניות עושי מלאכה במים רבים״ — תהילים קז, כג', '״לה׳ הים והוא עשהו״ — תהילים צה, ה', 'מדריך הקשרים: קשר מוט לסירה, קשר שמינית לקצה החבל']),
  ],
});
