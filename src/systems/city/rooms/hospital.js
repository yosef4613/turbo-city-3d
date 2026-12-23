import { m, TEX } from './kit_mat.js';
import { stretcherGeo } from './kit_furn.js';
void TEX;
const lobbyFloor = m('terrazzo', '#dfe7e4');
export default {
  id: 'hospital', style: 'clinic',
  storeys: [
    { id: 'g', name: 'קומת כניסה', y: 0, h: 3.1, rooms: [
      { id: 'lobby', name: 'אולם הכניסה', r: [-10, -12, 10, 0], h: 4.2, floor: lobbyFloor, lamps: 'grid', lampStep: 3.4, windows: [{ side: 's', a: 1, b: 7.2, y0: 0.35, y1: 3.4 }, { side: 's', a: 12.8, b: 19, y0: 0.35, y1: 3.4 }] },
      { id: 'pharmacy', name: 'בית המרקחת', r: [-22, -12, -10, 0], windows: [{ side: 's', n: 3 }] },
      { id: 'wait', name: 'המתנה למיון', r: [10, -12, 22, 0], windows: [{ side: 's', n: 3 }] },
      { id: 'bay', name: 'כניסת האמבולנסים', r: [22, -12, 32, 0], style: 'clinic', floor: m('epoxy', '#b9c4c6') },
      { id: 'hall', name: 'המסדרון', r: [-22, -15.6, 32, -12], lamps: 'strip' },
      { id: 'lifts', name: 'מבואת המעליות', r: [-29, -17, -22, -11], lamps: 'spot' },
      { id: 'er', name: 'המיון', r: [10, -29, 32, -15.6], h: 3.4 },
      { id: 'xray', name: 'הרנטגן', r: [0, -24, 10, -15.6], glass: [{ side: 'w', a: 1.5, b: 5, y0: 1, y1: 2.2 }] },
      { id: 'xctl', name: 'חדר הבקרה', r: [-6, -24, 0, -15.6], light: 0.75 },
      { id: 'lab', name: 'המעבדה', r: [-22, -24, -6, -15.6], windows: [{ side: 'n', n: 4 }] },
    ], doors: [
      { at: [0, 0], w: 2.6, h: 2.6, kind: 'slide' }, { at: [27, 0], w: 4, h: 2.7, kind: 'slide' },
      { at: [-10, -6], w: 1.8, kind: 'slide', sign: 'בית מרקחת' }, { at: [10, -6], w: 2.4, kind: 'open', h: 2.5, sign: 'מיון' },
      { at: [0, -12], w: 4, kind: 'open', h: 2.8 }, { at: [16, -12], w: 1.8, kind: 'double', color: '#4f8f8c' }, { at: [27, -12], w: 3, h: 2.4, kind: 'slide' },
      { at: [-22, -13.8], w: 2.4, kind: 'open', h: 2.5 }, { at: [21, -15.6], w: 3, h: 2.4, kind: 'slide', sign: 'חדר המיון' }, { at: [5, -15.6], w: 1.3, sign: 'רנטגן', color: '#d8b13c' }, { at: [-3, -15.6], w: 1.1, sign: 'צוות בלבד' }, { at: [-14, -15.6], w: 1.2, sign: 'מעבדה' },
    ] },
  ],
  furnish: {
    lobby(K) {
      const c = K.counter({ x: 0, z: -8.4, yaw: Math.PI }, { w: 5, color: '#c79a63', n: 2 });
      K.sign({ text: 'מודיעין וקבלה', x: 0, z: -11.9, y: 2.95, w: 3, h: 0.5, yaw: Math.PI, bg: '#1f6b78' });
      for (const s of [-1, 1]) { K.bench({ x: s * 7, z: -3, yaw: s > 0 ? -Math.PI / 2 : Math.PI / 2 }, { n: 4 }); K.plant([s * 9.2, -0.9, 0], { s: 1.3 }); K.column([s * 5, -6, 0], { round: true, w: 0.55 }); }
      K.vending(K.wall('w', 2, 0.42)); void c;
    },
    pharmacy(K) { K.counter([-16, -7, 0 + Math.PI], { w: 6, n: 2 }); for (let i = 0; i < 5; i++) K.shelf([-21 + i * 2.4, -11.6, Math.PI], { kind: 'bottles', w: 2.2, h: 2.1 }); K.bench(K.wall('w', 2.5, 0.35), { n: 3 }); },
    wait(K) { for (const z of [-3, -5.5, -8]) K.bench([15, z, 0], { n: 5, color: '#4a8f8b' }); K.tv(K.wall('e', 6), {}); K.plant([21.2, -0.9, 0]); K.cooler(K.wall('n', 1.5, 0.3)); },
    bay(K) { K.stretcher([24, -6, 0]); K.cart(K.wall('e', 3, 0.3), { color: '#c8372d' }); K.prop('gurney', [29, -5, 0], (g) => stretcherGeo(g, { lying: true })); },
    er(K, R) {
      for (let i = 0; i < 5; i++) { const x = R.x0 + 2.4 + i * 4.3; const b = K.bed([x, -27.7, Math.PI], { lying: i === 1 || i === 3, blanket: '#8fc0bd' }); void b; K.monitor([x + 0.95, -28.4, Math.PI], { v: i }); K.iv([x - 0.8, -28.3, 0]); if (i) K.curtain([x - 2.15, -28.8], [x - 2.15, -25.4]); }
      K.counter([21, -20.4, 0], { w: 6, n: 2, color: '#5e9d99' });
    },
    xray(K) { K.box([5, -20, 0], 0.9, 0.85, 2.2, m('flat', '#e8ecee', { gloss: 0.5 }), { bev: 0.05 }); K.box([5, -22.6, 0], 1.2, 2.2, 0.7, m('flat', '#dfe6e9', { gloss: 0.5 }), { bev: 0.08 }); },
    xctl(K) { K.desk([-3, -18.5, Math.PI / 2], { w: 2.2 }); },
    lab(K) { K.table([-14, -20, 0], { w: 5, d: 1.1, h: 0.92, tex: 'marble', color: '#e9ecec', metal: true }); K.kitchen(K.wall('n', 8, 0.32), { w: 6, upper: false }); K.shelf(K.wall('w', 4, 0.2), { kind: 'bottles', w: 2.4 }); K.fridge(K.wall('e', 1.5, 0.36)); },
    lifts(K) { K.sign({ text: 'מעליות', x: -28.9, z: -14, y: 2.5, w: 1.4, h: 0.3, yaw: Math.PI / 2 }); K.box(K.wall('w', 3, 0.05), 2.2, 2.2, 0.08, m('metal', '#c9ced3', { gloss: 0.8 })); },
    hall(K) { K.bench(K.wall('s', 40, 0.35), { n: 3 }); K.picture(K.wall('s', 42), { kind: 'sea' }); K.picture(K.wall('n', 11.5), { kind: 'hills' }); },
  },
  people: [
    { id: 'reception', role: 'clerk', room: 'lobby', at: [-1.2, -9.3, Math.PI], name: 'פקיד הקבלה', lines: ['המיון מימין, בית המרקחת משמאל, והמעליות בקצה המסדרון.'] },
    { role: 'doctor', room: 'er', v: 1, roam: [[14, -25], [21, -22], [27, -25], [18, -18]] }, { role: 'nurse', room: 'er', v: 1, at: [21, -19.4, Math.PI] },
    { role: 'patient', room: 'er', at: { x: 16.7, z: -26.82, y: 0.56, yaw: Math.PI, lie: true } }, { role: 'visitor', v: 1, room: 'wait', at: { x: 14, z: -5.5, yaw: 0, sit: true } }, { role: 'elder', room: 'wait', at: { x: 16, z: -3, yaw: 0, sit: true } }, { role: 'boy', v: 2, room: 'lobby', roam: [[-4, -3], [4, -4], [2, -13.8], [-8, -13.8]] },
    { role: 'nurse', v: 2, room: 'hall', roam: [[-18, -13.8], [8, -13.6], [28, -13.8]] }, { role: 'seller', room: 'pharmacy', at: [-15, -8, Math.PI], name: 'הרוקח' },
  ],
  actions: [{ id: 'ask', room: 'lobby', at: [0, -7.2], text: 'מודיעין', run: (R) => R.menu('מודיעין', [{ label: 'איפה המיון?', run: () => 'ימינה, אחרי ההמתנה' }]) }],
};
