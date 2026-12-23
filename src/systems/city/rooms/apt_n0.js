// טיילת הדקלים 12 — שתי דירות מול המרינה (r5-biz-inside).
// A "דירת המפרשים": דירה ימית קטנה — פנל עץ לבן, כחול, חבלים ודגמי סירות. B "הפנטהאוז הלבן": אבן בהירה, פליז וזכוכית מקיר לקיר.
import { m } from './kit_mat.js';
import { bizBuilding, liftDoor } from './biz_common.js';

const PI = Math.PI;
const OAKL = m('wood', '#d2b58c'), WHITEP = m('slats', '#f2efe8', { scale: 0.7 }), NAVY = m('plaster', '#28506e'), CREAM = m('plaster', '#f4ede0'), ROPE = m('fabric', '#cbb083'), BRASS = m('metal', '#c79a45', { gloss: 0.85 }), SAIL = m('fabric', '#f6f2e8');
const MARB = m('marble', '#efe9df'), WARM = m('veneer', '#a47a50'), DK = m('flat', '#2a2f34');

/** דגם של מפרשית על כן */
function boat(g, s, hull) { g.box(0, 0, 0, 0.34 * s, 0.03, 0.12 * s, WARM, { bev: 0.005 }); g.ball(0, 0.11 * s, 0, 0.3 * s, 0.075 * s, 0.08 * s, hull, 12, 6); g.box(0, 0.12 * s, 0, 0.5 * s, 0.012, 0.13 * s, OAKL); g.rod([0, 0.1 * s, 0], [0, 0.85 * s, 0], 0.008, WARM, 5); const q = (a, b, c) => { g.quad([a[0], a[1], 0.004], [b[0], b[1], 0.004], [c[0], c[1], 0.004], [c[0], c[1], 0.004], [0, 0, 1], SAIL, [[0, 0], [1, 0], [1, 1], [0, 1]]); g.quad([b[0], b[1], -0.004], [a[0], a[1], -0.004], [c[0], c[1], -0.004], [c[0], c[1], -0.004], [0, 0, -1], SAIL, [[0, 0], [1, 0], [1, 1], [0, 1]]); }; q([0.02, 0.18 * s], [0.27 * s, 0.18 * s], [0.02, 0.82 * s]); q([-0.24 * s, 0.18 * s], [-0.02, 0.18 * s], [-0.02, 0.7 * s]); }
/** וילונות משני צדי חלון רחב */
const drapes = (K, z, x0, x1, h, color) => { for (const [a, b] of [[x0, x0 + 0.7], [x1 - 0.7, x1]]) K.curtain([a, z], [b, z], { h, color, y: 0.05 }); };

const A = {
  h: 2.9, hall: 'hall', at: [0, -1.5, 0], deal: [-1.1, -2.2],
  rooms: (L) => [
    { id: 'hall', name: 'הכניסה', r: [-1.8, -3, 1.8, 0], style: 'wood', wall: CREAM, dado: WHITEP, floor: OAKL, lamps: 'spot' },
    { id: 'living', name: 'הסלון', r: [-5.6, -9.6, 3.4, -3], floor: L.level ? m('herring', '#c9a678') : OAKL, wall: CREAM, dado: WHITEP, dadoH: 1.0, walls: L.level ? { w: NAVY } : undefined, frameDark: L.level > 1, windows: [{ side: 'n', a: 0.7, b: 8.3, y0: 0.45, y1: 2.6 }], lamps: [{ x: -3.4, z: -6.2, w: 0.5, d: 0.5, round: true, y: 2.1, power: 1.2 }, { x: 1.2, z: -6.4, w: 0.9, d: 0.9, round: true, power: 1.1 }, { x: 1.2, z: -4.2, w: 0.2, d: 0.2, round: true, power: 0.7 }, { x: -1.5, z: -8.6, w: 0.2, d: 0.2, round: true, power: 0.6 }] },
    { id: 'bed', name: 'חדר השינה', r: [3.4, -9.6, 8, -3], floor: OAKL, wall: m('plaster', '#dfe9ee'), dado: null, walls: { e: L.level ? NAVY : m('plaster', '#b9cfda') }, windows: [{ side: 'n', a: 0.9, b: 3.7, y0: 0.8, y1: 2.45 }], lamps: [{ x: 5.7, z: -6.2, w: 0.6, d: 0.6, round: true, power: 0.9 }] },
  ],
  doors: () => [{ at: [0, -3], w: 2.4, kind: 'open' }, { at: [3.4, -4.4], w: 0.95, color: '#e9e4d8' }],
  furnish: {
    hall(K, R, L) {
      liftDoor(K, 's', 1.8, 'טיילת הדקלים 12'); const p = K.wall('w', 1.5, 0.2);
      K.put([p.x, p.z, p.yaw], 1.1, 0.34, 0.85, (g) => { g.box(0, 0.8, 0, 1.1, 0.05, 0.34, WARM, { bottom: true, bev: 0.01 }); for (const x of [-0.5, 0.5]) for (const z of [-0.12, 0.12]) g.box(x, 0, z, 0.04, 0.8, 0.04, WARM); g.ball(0.3, 0.92, 0, 0.11, 0.07, 0.11, m('flat', '#e8e2d2', { gloss: 0.6 }), 10, 6); g.at(p.x, p.z, p.yaw, 0.85); boat(g, 0.55, NAVY); g.at(p.x, p.z, p.yaw, 0); });
      K.rug(0, -1.6, 1.3, 2.2, { color: '#3f6f8c' }); K.plant(K.wall('e', 0.7, 0.35), { s: 0.9 });
      K.picture(K.wall('e', 1.9, 0.03), { w: 0.9, h: 0.65, draw: sea }); void L;
    },
    living(K, R, L) {
      const lv = L.level;
      drapes(K, -9.42, -5.0, 2.8, 2.72, lv ? '#2f5d7c' : '#e6ddc8');
      // פינת ישיבה מול החלון
      K.sofa([-0.2, -6.0, 0], { w: 2.4, color: lv > 1 ? '#e9e2d2' : lv ? '#2f5d7c' : '#6f8fa3', n: 3 }); K.rug(0.2, -7.4, 3.4, 2.6, { color: lv ? '#c8d6dc' : '#d8c49a' });
      K.put([0.2, -7.6, 0], 1.1, 0.6, 0.42, (g) => { g.box(0, 0.36, 0, 1.1, 0.05, 0.6, lv > 1 ? MARB : WARM, { bottom: true, bev: 0.015 }); for (const x of [-0.45, 0.45]) for (const z of [-0.22, 0.22]) g.cyl(x, 0, z, 0.022, 0.03, 0.36, lv > 1 ? BRASS : WARM, 8); g.box(-0.25, 0.41, 0.05, 0.3, 0.03, 0.22, NAVY); g.box(-0.24, 0.44, 0.04, 0.27, 0.025, 0.2, m('flat', '#e8d6b0')); g.cyl(0.25, 0.41, 0, 0.05, 0.06, 0.09, SAIL, 10); });
      for (const [x, y] of [[1.95, -1.0], [2.0, 0]]) if (!y || lv) K.chair([x + 0.4, -7.2 + y, -PI / 2 - 0.3], { kind: 'visitor', color: '#c98a4a' });
      // מטבח לאורך הקיר השמאלי, אי, ושולחן אוכל
      const kc = lv > 1 ? '#1f4258' : lv ? '#e7eef0' : '#dcd3bd';
      K.kitchen(K.wall('w', 3.2, 0.31), { w: 3.6, color: kc }); K.fridge(K.wall('w', 5.4, 0.36), { color: lv ? '#c8ced3' : '#eeeae0' });
      const h = K.wall('w', 3.2, 0.18); K.put([h.x, h.z, h.yaw], 0, 0, 0, (g) => { for (const y of lv ? [1.5, 1.95] : [1.55]) { g.box(0, y, 0, 3.4, 0.04, 0.3, WARM, { bottom: true }); for (let i = 0; i < 11; i++) { const c = ['#e8e2d2', '#2f5d7c', '#c98a4a', '#8fb3c4'][i % 4]; g.cyl(-1.5 + i * 0.3, y + 0.04, 0, 0.06, 0.07, 0.1 + (i % 3) * 0.06, m('flat', c, { gloss: 0.5 }), 9); } } });
      if (lv) K.put([-3.35, -5.0, PI / 2], 1.8, 0.75, 0.94, (g) => { g.box(0, 0, 0.05, 1.7, 0.88, 0.55, lv > 1 ? NAVY : WHITEP); g.box(0, 0.88, 0, 1.85, 0.05, 0.78, lv > 1 ? MARB : WARM, { bottom: true, bev: 0.015 }); g.ball(0.4, 1.0, 0, 0.17, 0.08, 0.17, m('flat', '#e8e2d2', { gloss: 0.6 }), 12, 6); for (let i = 0; i < 5; i++) g.ball(0.4 + Math.cos(i * 1.3) * 0.08, 1.06, Math.sin(i * 1.3) * 0.08, 0.045, 0.045, 0.045, m('flat', ['#e0a030', '#d8652a', '#8fae3a'][i % 3], { gloss: 0.4 }), 8, 5); });
      K.table([-3.4, -7.9, 0], { w: 1.5, d: 0.85, n: 4, round: false, color: '#b78a5a' });
      // קיר הימין: ספרייה, דגמי סירות והגה
      const s = K.wall('e', 4.9, 0.2);
      K.put([s.x, s.z, s.yaw], 2.2, 0.36, 2.0, (g) => { const w = lv ? NAVY : WHITEP; for (const x of [-1.08, 1.08]) g.box(x, 0, 0, 0.05, 2.0, 0.36, w); for (const y of [0.05, 0.52, 1.0, 1.48, 1.96]) g.box(0, y, 0, 2.2, 0.04, 0.36, w, { bottom: true }); g.box(0, 0.05, 0.16, 2.1, 1.9, 0.02, lv ? m('plaster', '#1d3d54') : CREAM); for (const [x, y, n] of [[-0.75, 0.56, 1], [0.55, 0.56, 1], [-0.2, 1.52, 1], [0.7, 1.04, 1]]) { g.box(x, y, 0.02, 0.62, 0.3, 0.2, m('books', '#ffffff', { scale: 0.8 })); void n; } });
      for (const [lx, y, sc, c] of [[0.6, 1.52, 0.42, '#b8453a'], [-0.55, 1.04, 0.42, '#28506e'], [0.0, 0.56, 0.4, '#3f7a5a']]) { const q = K.pt(s, lx, -0.02); K.put([q.x, q.z, s.yaw], 0, 0, 0, (g) => boat(g, sc, m('flat', c, { gloss: 0.6 })), { y }); }
      if (!lv) K.picture(K.wall('s', 1.6, 0.03), { w: 1.3, h: 0.85, y: 1.3, draw: sea });
      else { const q = K.wall('s', 1.5, 0.05); K.put([q.x, q.z, q.yaw], 0, 0, 0, (g) => wheel(g, 0, 1.6, 0.62)); K.picture(K.wall('w', 6.2, 0.03), { w: 0.55, h: 0.7, y: 1.35, draw: sea }); }
      K.plant([2.7, -9.0, 0], { s: lv ? 1.5 : 1.1 }); if (lv) K.plant([-5.0, -9.0, 0], { s: 1.2 });
      // משקפת על חצובה מול הים
      K.put([-1.7, -8.75, 0], 0.5, 0.5, 1.4, (g) => { for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; g.rod([0, 1.12, 0], [Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32], 0.018, WARM, 6); } g.rod([0, 1.18, 0.26], [0, 1.36, -0.34], 0.05, BRASS, 10); g.rod([0, 1.16, 0.34], [0, 1.18, 0.26], 0.03, DK, 8); });
      // הזחה של אור: מנורת חבל מעל השולחן
      G2(K, -3.4, -6.2, 2.1, lv);
    },
    bed(K, R, L) {
      const lv = L.level; K.bed(K.wall('e', 3.6, 1.05), { w: 1.5, l: 2.05, color: lv ? '#28506e' : '#8fb0c2' });
      for (const u of [2.4, 4.8]) { const p = K.wall('e', u, 0.22); K.put([p.x, p.z, p.yaw], 0.45, 0.4, 0.5, (g) => { g.box(0, 0.08, 0, 0.45, 0.42, 0.38, WARM, { bev: 0.01 }); g.box(0, 0.3, -0.195, 0.4, 0.012, 0.01, DK); g.cyl(0, 0.5, 0, 0.05, 0.06, 0.12, BRASS, 10); g.cyl(0, 0.62, 0, 0.13, 0.09, 0.17, m('flat', '#ffe9c4', { glow: 0.75 }), 12); }); }
      const w = K.wall('s', 2.9, 0.32); K.put([w.x, w.z, w.yaw], 2.4, 0.6, 2.3, (g) => { g.box(0, 0, 0, 2.4, 2.3, 0.58, lv ? WHITEP : m('veneer', '#d9c6a2'), { bev: 0.01 }); for (const x of [-0.4, 0.4]) g.box(x, 0.05, -0.3, 0.012, 2.2, 0.01, DK); for (const x of [-0.5, -0.3, 0.5]) g.box(x, 1.0, -0.31, 0.02, 0.24, 0.03, BRASS); });
      K.rug(5.6, -6.3, 2.2, 2.6, { tex: 'carpet', color: lv ? '#c8d6dc' : '#a9bcc6' }); drapes(K, -9.42, 4.0, 7.4, 2.6, lv ? '#e9e2d2' : '#c5d4db'); K.picture(K.wall('w', 4.2, 0.03), { w: 0.9, h: 0.65, draw: sea }); K.plant([7.5, -9.1, 0], { s: 0.9 });
    },
  },
  people: (L) => (L.owned ? [{ id: 'tenant', role: 'visitor', v: 2, room: 'living', at: [0.6, -8.7, 0], name: 'הדייר, יורם', lines: ['כל בוקר אני סופר מפרשים. היום — אחד־עשר.', 'שכר הדירה בקופה. ותודה על הנוף!', L.level ? 'מאז השיפוץ אשתי לא מפסיקה לארח.' : 'אם תשפץ פעם את המטבח, אני לא אתנגד.'], roam: [[0.6, -8.7, 0], [-2.4, -5.0, -PI / 2]], wait: [8, 16] }] : [{ id: 'agent', role: 'clerk', v: 1, room: 'living', at: [1.4, -5.2, -0.6], name: 'המתווך, זלמן', lines: ['תסתכל על החלון, לא על המחיר.', 'בשקיעה כל המרינה זהובה. זה כלול.'] }]),
  actions: () => [
    { id: 'scope', room: 'living', at: [-1.7, -8.0], r: 1.0, text: 'להביט במשקפת', run: (R) => R.shot({ x: -1.7, y: R.st.y + 1.5, z: -9.3, fov: 24 }, { x: -1.9, y: R.st.y + 0.9, z: -20 }, 4) },
    { id: 'sofa', room: 'living', at: [0.2, -6.7], r: 0.9, text: 'לשבת מול הים', run: (R) => R.sit({ x: -0.2, z: -6.0, yaw: 0 }) },
  ],
};
function G2(K, x, z, y, lv) { K.put([x, z, 0], 0, 0, 0, (g) => { const c = lv > 1 ? BRASS : ROPE; g.cyl(0, y, 0, 0.32, 0.18, 0.3, c, 14, { noTop: true, bottom: true }); g.rod([0, y + 0.3, 0], [0, K.R.h, 0], 0.012, c, 5); }); }
function wheel(g, x, y, r) { for (let i = 0; i < 16; i++) { const a = i * PI / 8, b = a + PI / 8; g.rod([x + Math.cos(a) * r * 0.74, y + Math.sin(a) * r * 0.74, 0], [x + Math.cos(b) * r * 0.74, y + Math.sin(b) * r * 0.74, 0], 0.032, WARM, 6); } for (let i = 0; i < 8; i++) { const a = i * PI / 4 + 0.39; g.rod([x, y, 0], [x + Math.cos(a) * r, y + Math.sin(a) * r, 0], 0.02, WARM, 6); } g.ball(x, y, -0.02, 0.09, 0.09, 0.05, BRASS, 10, 6); }
function sea(g, w, h) { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#f4c98a'); l.addColorStop(0.5, '#f7e3c0'); l.addColorStop(0.52, '#4d8fa8'); l.addColorStop(1, '#1f506b'); g.fillStyle = l; g.fillRect(0, 0, w, h); g.fillStyle = '#fff6df'; g.beginPath(); g.arc(w * 0.68, h * 0.44, h * 0.09, 0, 7); g.fill(); g.fillStyle = '#fbf7ec'; for (const [x, s] of [[0.3, 1], [0.52, 0.6], [0.82, 0.45]]) { g.beginPath(); g.moveTo(w * x, h * (0.6 - 0.34 * s)); g.lineTo(w * x + h * 0.18 * s, h * 0.6); g.lineTo(w * x, h * 0.6); g.fill(); g.fillStyle = '#7a3a2a'; g.fillRect(w * x - h * 0.12 * s, h * 0.6, h * 0.32 * s, h * 0.04 * s); g.fillStyle = '#fbf7ec'; } }

export default (pl) => bizBuilding(pl, [A, { ...A, deal: [-1.1, -2.2] }], {});
