// מאפיית הגחלת מבפנים: חנות קטנה עם מדפי לחם, ומאחוריה אולם אפייה עם תנור אבן בוער. יוסף אופה חלה מההתחלה: לש, קולע, מכניס במרדה, מחכה ומוציא.
import { m } from './kit_mat.js';
import { PI, C, disc, sack, puff, txt, fill, hider, ease, lerp, clamp, arch } from './make_parts.js';

const BRICK = m('brick', '#c98a62'), DOUGH = m('flat', '#f3e3bf'), CRUST = m('flat', '#c47a2c', { gloss: 0.35 }), CRUST2 = m('flat', '#a55f1f', { gloss: 0.3 }), SEED = m('flat', '#fbeecb'), FLOUR = m('fabric', '#efe4cc'), FIRE = m('flat', '#ff8a2a', { glow: 1, kind: 3 }), FIRE2 = m('flat', '#ffd25a', { glow: 1, kind: 3 }), SOOT = m('flat', '#24140d'), MARB = m('marble', '#e9e4da'), GREEN = m('flat', '#3d6b52', { gloss: 0.3 });
const OV = { x: 0, z: -20.2 }, TB = { x: 0.3, z: -13.2 }, MX = { x: -6.4, z: -12.4 };

/** חלה קלועה לאורך x */
export function challah(g, x, y, z, k = 1, mt = CRUST, fine = false) { const n = fine ? 6 : 4, a = fine ? 10 : 6, b = fine ? 6 : 3; for (let i = 0; i < n; i++) { const q = i - (n - 1) / 2, t = (q / n) * 2, r = (1 - t * t * 0.62) * 0.105 * k; for (const s of fine ? [-1, 1] : [i % 2 ? 1 : -1]) g.ball(x + q * (0.57 / n) * k + s * 0.012, y + r * 0.72, z + s * r * (fine ? 0.55 : 0.22), r * (fine ? 0.98 : 1.1), r * 0.8, r * (fine ? 0.75 : 1.05), i % 2 === (s > 0 ? 1 : 0) ? mt : mt === CRUST ? CRUST2 : mt, a, b); } if (fine && mt === CRUST) for (let i = 0; i < 14; i++) g.box(x + (((i * 37) % 23) / 23 - 0.5) * 0.42 * k, y + 0.148 * k, z + (((i * 53) % 17) / 17 - 0.5) * 0.09 * k, 0.014, 0.008, 0.009, SEED); }
const loaf = (g, x, y, z, k = 1) => { g.ball(x, y + 0.075 * k, z, 0.17 * k, 0.1 * k, 0.11 * k, CRUST2, 8, 4); for (const q of [-0.06, 0.06]) g.box(x + q * k, y + 0.155 * k, z, 0.018, 0.02, 0.1 * k, DOUGH); };
const bun = (g, x, y, z) => g.ball(x, y + 0.035, z, 0.055, 0.045, 0.055, CRUST, 6, 3);

function shop(K) {
  // הדלפק: זכוכית עם מגשים, וקופה
  K.put([-1.7, -4.0, PI], 4.6, 0.8, 1.1, (g) => {
    g.box(0, 0, 0, 4.6, 0.34, 0.76, C.walnut, { bev: 0.02 }); g.box(0, 0.34, 0.33, 4.5, 0.62, 0.05, C.walnut); g.box(0, 0.96, 0.05, 4.66, 0.06, 0.72, MARB, { bottom: true, bev: 0.012 }); for (const x of [-2.27, -0.75, 0.75, 2.27]) g.box(x, 0.34, -0.32, 0.05, 0.62, 0.05, C.brass);
    g.box(0, 0.62, 0, 4.45, 0.025, 0.55, C.pine, { bottom: true }); for (let j = 0; j < 2; j++) for (let i = 0; i < 14; i++) { const x = -2.05 + i * 0.315, y = j ? 0.645 : 0.345; if (i % 5 < 2) for (const z of [-0.14, 0.06]) bun(g, x, y, z); else if (i % 5 === 2) loaf(g, x, y, -0.04, 0.8); else challah(g, x, y, -0.03, 0.55); }
    g.box(1.85, 1.02, 0.1, 0.36, 0.2, 0.34, C.dark, { bev: 0.03 }); g.box(1.85, 1.2, 0.18, 0.32, 0.16, 0.04, C.dark, { bottom: true });
  });
  K.glass(-1.7, 0.36, -3.64, 4.4, 0.58, PI);
  // קיר הלחמים מאחורי הדלפק: סלסילות משופעות
  K.put(K.wall('n', 2.6, 0.24), 4.2, 0.44, 2.4, (g) => { g.box(0, 0, 0.14, 4.2, 2.4, 0.06, C.walnut); for (let r = 0; r < 4; r++) { const y = 0.5 + r * 0.48; g.quad([-2.05, y + 0.12, 0.12], [2.05, y + 0.12, 0.12], [2.05, y, -0.2], [-2.05, y, -0.2], [0, 0.94, -0.33], C.pine, [[0, 0], [4, 0], [4, 0.4], [0, 0.4]]); g.box(0, y - 0.03, -0.21, 4.1, 0.08, 0.02, C.walnut, { bottom: true }); for (let i = 0; i < 9; i++) { const x = -1.8 + i * 0.45; if (r === 1) challah(g, x, y + 0.04, -0.05, 0.78); else if (r === 3) for (const q of [-0.1, 0.1]) bun(g, x + q, y + 0.05, -0.05); else loaf(g, x, y + 0.04, -0.05, r ? 1.05 : 1.2); } } });
  // ליד החלון: שולחן עגול לשני אנשים, ושקי קמח לקישוט
  K.table([3.7, -2.1, 0], { round: true, w: 0.95, chairs: 2, color: '#8a5a33' }); K.put([3.7, -2.1, 0], 0, 0, 0, (g) => { g.cyl(-0.12, 0.75, 0, 0.13, 0.13, 0.012, C.white, 14); bun(g, -0.12, 0.76, 0); g.cyl(0.2, 0.75, 0.1, 0.035, 0.045, 0.09, C.white, 10); });
  K.put([-4.35, -1.0, 0.3], 0.9, 0.8, 0.7, (g) => { sack(g, -0.2, 0, 0, FLOUR); sack(g, 0.24, 0, 0.08, m('fabric', '#dcc9a0'), 0.9); });
  K.sign({ x: 4.9, z: -4.6, y: 1.25, w: 1.7, h: 1.6, yaw: -PI / 2, key: 'bk-menu', px: 420, draw: (g, w, h) => { fill(g, w, h, '#26312b'); txt(g, 'היום בתנור', w / 2, h * 0.12, h * 0.12, '#ffd98a'); [['חלה', 14], ['לחם כפרי', 9], ['לחמניות', 12], ['רוגלך', 28], ['בורקס', 12]].forEach(([s, p], i) => { txt(g, s, w * 0.92, h * (0.29 + i * 0.14), h * 0.095, '#f7f2e4', 'right'); txt(g, '₪' + p, w * 0.08, h * (0.29 + i * 0.14), h * 0.095, '#ffb868', 'left'); }); } });
}

function bake(K, R, place) {
  const G = K.G;
  // ===== תנור האבן: כיפה מלבנים, פה בוער, מדף ומעשנה =====
  K.put([OV.x, OV.z, PI], 5.6, 2.8, 3.4, (g) => {
    g.box(0, 0, 0.1, 5.6, 1.0, 2.6, BRICK); g.box(0, 1.0, -0.1, 5.7, 0.1, 2.9, m('stone', '#b9a68c'), { bottom: true, bev: 0.02 });
    g.box(-1.85, 1.1, 0.2, 1.9, 1.35, 2.3, BRICK); g.box(1.85, 1.1, 0.2, 1.9, 1.35, 2.3, BRICK); g.box(0, 2.0, 0.2, 1.9, 0.6, 2.3, BRICK, { bottom: true });
    arch(g, 0, 1.1, 0.86, 1.14, -1.2, 0.3, [m('stone', '#e6cfa6'), m('stone', '#cdab80')], 11, BRICK, 2.62, 0.82); for (const s of [-1, 1]) g.box(s * 1.5, 1.1, -1.05, 0.74, 1.52, 0.24, BRICK);
    g.box(0, 1.1, 1.2, 1.9, 0.9, 0.05, SOOT); g.flat(-0.95, -0.95, 0.95, 1.2, 1.105, m('stone', '#6d4a35'), true); for (const s of [-1, 1]) g.box(s * 0.93, 1.1, 0.1, 0.03, 0.9, 2.1, SOOT); g.box(0, 1.98, 0.1, 1.9, 0.02, 2.1, SOOT, { bottom: true });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.rod([s * 0.6 - 0.25, 1.17 + (i % 2) * 0.08, 0.5 + i * 0.12], [s * 0.6 + 0.25, 1.17 + (i % 2) * 0.08, 0.62 + i * 0.1], 0.05, m('wood', '#3b2115'), 6);
    g.ball(0, 2.45, 0.2, 2.45, 0.95, 1.15, BRICK, 20, 8); g.box(0, 3.2, 0.4, 0.95, 1.6, 0.85, BRICK); g.box(0, 2.62, -0.96, 3.4, 0.14, 0.2, C.walnut, { bottom: true }); for (const [x, q] of [[-1.3, C.copper], [-0.9, C.steel], [1.0, C.copper], [1.35, m('flat', '#3d6b52', { gloss: 0.4 })]]) g.cyl(x, 2.76, -0.98, 0.11, 0.13, 0.22, q, 12);
    g.box(-1.9, 0.18, -1.24, 1.2, 0.55, 0.05, SOOT); for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) disc(g, -2.38 + i * 0.19, 0.27 + j * 0.17, -1.275, 0.085, 'z', -1, i % 2 ? C.oak : m('wood', '#8f5c30'), 10);
  });
  for (const [id, mt, y, h] of [['fireA', FIRE, 1.14, 0.42], ['fireB', FIRE2, 1.14, 0.28]]) K.prop(id, [OV.x, OV.z - 0.75, PI], (g) => { for (let i = 0; i < 6; i++) g.cyl(-0.68 + (i % 3) * 0.14 + (i > 2 ? 1.08 : 0), 0, (i % 2) * 0.12, 0.07, 0.005, h * (0.7 + ((i * 7) % 5) / 10), mt, 7); }, { y });
  // המרדה (כף ארוכה), והבצק בכל שלב
  K.prop('peel', [2.6, -18.55, 0], (g) => { g.rod([0, 0, 0.3], [0, 0, 2.3], 0.022, C.oak, 6); g.box(0, -0.012, 0.02, 0.4, 0.024, 0.62, C.pine, { bottom: true, bev: 0.008 }); }, { y: 1.17 });
  K.prop('ball', [TB.x, TB.z, 0], (g) => g.ball(0, 0.1, 0, 0.2, 0.13, 0.17, DOUGH, 14, 8), { y: 0.95 }); K.prop('raw', [TB.x, TB.z, 0], (g) => challah(g, 0, 0, 0, 1.15, DOUGH, true), { y: 0.95 }); K.prop('done', [TB.x, TB.z, 0], (g) => challah(g, 0, 0, 0, 1.25, CRUST, true), { y: 0.95 });
  K.prop('ropes', [TB.x, TB.z, 0], (g) => { for (const z of [-0.13, 0, 0.13]) { g.rod([-0.3, 0.035, z], [0.3, 0.035, z], 0.035, DOUGH, 8); for (const s of [-1, 1]) g.ball(s * 0.3, 0.035, z, 0.035, 0.035, 0.035, DOUGH, 6, 4); } }, { y: 0.95 });
  K.prop('steam', [TB.x, TB.z, 0], puff('#fff8e8'), { y: 1.15 });
  // ===== שולחן העבודה =====
  K.put([TB.x, TB.z, 0], 3.6, 1.3, 0.95, (g) => { g.box(0, 0.86, 0, 3.6, 0.09, 1.3, C.pine, { bev: 0.015, bottom: true }); for (const x of [-1.6, 1.6]) for (const z of [-0.5, 0.5]) g.box(x, 0, z, 0.12, 0.86, 0.12, C.walnut); g.box(0, 0.22, 0, 3.3, 0.05, 1.0, C.walnut, { bottom: true }); for (let i = 0; i < 4; i++) sack(g, -1.2 + i * 0.75, 0.27, 0, i % 2 ? FLOUR : m('fabric', '#dcc9a0'), 0.8);
    g.flat(-1.0, -0.45, 0.9, 0.45, 0.953, m('flat', '#f7efdc'), true); g.rod([1.0, 0.99, -0.35], [1.0, 0.99, 0.35], 0.045, C.oak, 10); for (const s of [-1, 1]) g.rod([1.0, 0.99, s * 0.35], [1.0, 0.99, s * 0.5], 0.02, C.walnut, 6); g.cyl(-1.4, 0.95, 0.2, 0.14, 0.2, 0.13, C.steel, 14, { top: m('flat', '#fffaf0') }); for (let i = 0; i < 3; i++) challah(g, 1.45, 0.95, -0.38 + i * 0.36, 0.7, DOUGH); });
  // ===== המיקסר הגדול: קערה וזרוע שמסתובבת =====
  K.put([MX.x, MX.z, PI / 2], 1.3, 1.5, 1.7, (g) => { g.box(0, 0, 0.45, 1.0, 1.5, 0.55, GREEN, { bev: 0.08 }); g.box(0, 1.35, -0.05, 0.7, 0.4, 1.35, GREEN, { bev: 0.08, bottom: true }); g.cyl(0, 0.06, -0.3, 0.4, 0.56, 0.72, C.steel, 22, { noTop: true }); g.cyl(0, 0.1, -0.3, 0.38, 0.5, 0.42, DOUGH, 18); g.cyl(0, 0, -0.3, 0.5, 0.5, 0.06, C.dark, 18); g.cyl(0.28, 1.75, 0.1, 0.05, 0.05, 0.04, C.go, 8); g.cyl(0.14, 1.75, 0.1, 0.05, 0.05, 0.04, C.stop, 8); });
  K.prop('hook', [MX.x + 0.3, MX.z, 0], (g) => { g.cyl(0, 0.75, 0, 0.05, 0.05, 0.62, C.steel, 8); g.rod([0, 0.76, 0], [0.26, 0.56, 0], 0.045, C.steel, 8); g.rod([0.26, 0.56, 0], [0.1, 0.36, 0.06], 0.045, C.steel, 8); g.ball(0.12, 0.55, 0, 0.2, 0.13, 0.2, DOUGH, 10, 6); });
  // עגלות מגשים, קורות עץ בתקרה, שקי קמח וסולם
  for (const [x, z, full] of [[6.9, -18.6, 1], [6.9, -16.9, 1], [-7.4, -17.4, 0]]) K.put([x, z, PI / 2], 0.8, 0.7, 1.9, (g) => { for (const a of [-0.36, 0.36]) for (const b of [-0.3, 0.3]) { g.box(a, 0.08, b, 0.04, 1.82, 0.04, C.steel); g.ball(a, 0.05, b, 0.05, 0.05, 0.05, C.dark, 6, 4); } for (let i = 0; i < 7; i++) { const y = 0.25 + i * 0.24; g.box(0, y, 0, 0.72, 0.02, 0.6, C.raw, { bottom: true }); if (full || i % 2) for (let k = 0; k < 4; k++) for (const q of [-0.13, 0.13]) if (i % 3) bun(g, -0.26 + k * 0.17, y + 0.02, q); else challah(g, 0, y + 0.02, q * 1.2, 0.95, full ? CRUST : DOUGH); } });
  G.at(0, 0, 0, 0); for (let i = 0; i < 6; i++) G.box(0, 4.35, -8.6 - i * 2.3, 18, 0.26, 0.24, C.walnut, { bottom: true });
  K.put([7.6, -10.2, 0], 2.2, 1.7, 1.3, (g) => { for (let j = 0; j < 3; j++) for (let i = 0; i < 3 - j; i++) { g.ball(-0.62 + i * 0.62 + j * 0.31, 0.2 + j * 0.34, 0.1 * (i % 2), 0.36, 0.2, 0.55, j % 2 ? FLOUR : m('fabric', '#dcc9a0'), 12, 6); } });
  K.sign({ x: 7.6, z: -7.13, y: 2.0, w: 2.6, h: 0.5, yaw: 0, text: 'קמח — לא לנשוף', bg: '#4a1f10', fg: '#ffe6b8' });
  K.sign({ x: -3.95, z: -21.85, y: 2.9, w: 2.7, h: 1.2, yaw: PI, key: 'bk-logo', px: 520, draw: (g, w, h) => { fill(g, w, h, '#4a1f10'); place.logo(g, w - h, h * 0.08, h * 0.9, h * 0.84); txt(g, 'הגחלת', (w - h) / 2, h * 0.38, h * 0.36, '#ffe6b8'); txt(g, 'לא כבתה אף פעם', (w - h) / 2, h * 0.72, h * 0.15, '#ffb868', 'center', 700, (w - h) * 0.9); } });
  K.put(K.wall('e', 11.2, 0.36), 4.6, 0.66, 2.3, (g) => { for (const x of [-2.25, -0.75, 0.75, 2.25]) for (const z of [-0.28, 0.28]) g.box(x, 0, z, 0.07, 2.3, 0.07, C.walnut); for (let j = 0; j < 4; j++) { const y = 0.42 + j * 0.52; g.box(0, y, 0, 4.6, 0.04, 0.62, C.pine, { bottom: true }); for (let i = 0; i < 8; i++) { const x = -1.98 + i * 0.565; if (j === 1) challah(g, x, y + 0.04, -0.04, 1.05); else if (j === 3) { g.cyl(x, y + 0.04, 0, 0.15, 0.2, 0.14, m('slats', '#c79a5a'), 10, { top: DOUGH }); } else loaf(g, x, y + 0.04, -0.04, j ? 1.2 : 1.45); } } });
  K.put(K.wall('s', 3.2, 0.12), 3.4, 0.2, 2.6, (g) => { g.box(0, 2.25, 0, 3.4, 0.1, 0.08, C.walnut, { bottom: true }); for (let i = 0; i < 9; i++) { const x = -1.5 + i * 0.375; if (i % 3 === 2) { g.rod([x, 2.25, -0.08], [x, 1.35, -0.08], 0.014, C.oak, 5); g.box(x, 1.05, -0.08, 0.2, 0.34, 0.02, C.pine, { bottom: true }); } else { g.rod([x, 2.25, -0.08], [x, 1.95, -0.08], 0.008, C.dark, 4); g.cyl(x, 1.9, -0.1, 0.13, 0.13, 0.05, i % 2 ? C.copper : C.steel, 14, { bottom: true }); } } });
  K.put([4.4, -9.4, 0], 1.4, 0.9, 1.0, (g) => { for (const x of [-0.35, 0.35]) { g.cyl(x, 0, 0, 0.27, 0.3, 0.42, C.walnut, 14); g.cyl(x, 0.42, 0, 0.3, 0.27, 0.42, C.walnut, 14, { top: x < 0 ? m('flat', '#fffaf0') : m('flat', '#e8c98a') }); for (const y of [0.12, 0.66]) g.cyl(x, y, 0, 0.3, 0.3, 0.05, C.dark, 14, { noTop: true }); } });
  // הלוח של יוסף: כמה חלות אפה
  K.tv(K.wall('e', 7.4, 0.05), { w: 2.1, h: 1.3, y: 1.55, id: 'bkTv', fps: 0.5, draw: (g, w, h, t, Q) => { fill(g, w, h, '#26312b'); const n = (Q && Q.mem.loaves) || 0; txt(g, 'החלות של יוסף', w / 2, h * 0.17, h * 0.15, '#ffd98a'); txt(g, String(n), w / 2, h * 0.52, h * 0.42, '#fff'); txt(g, n ? (n > 9 ? 'אופה מוסמך' : n > 4 ? 'שוליה מתקדם' : 'שוליה') : 'הסינר מחכה לך', w / 2, h * 0.86, h * 0.13, '#ffb868'); } });
  K.sink([-8.3, -9.6, PI / 2], { w: 1.0 }); K.clock(K.wall('w', 4, 0.05), {});
}

const STEP = { 0: 'ללוש בצק לחלה', 1: 'לגלגל שלושה חבלים', 2: 'לקלוע' };
export default (place) => ({
  id: place.id, style: 'tiled',
  storeys: [{ id: 'g', y: 0, h: 3.4, rooms: [
    { id: 'shop', name: 'החנות', r: [-5, -7, 5, 0], h: 3.4, floor: m('checker', '#e8d6b6'), wall: m('plaster', '#f3ddb5'), dado: m('tile', '#7a3a1e'), dadoH: 1.1, rail: C.walnut, base: C.walnut, ceil: m('wood', '#b98a58'), lamps: [-3.2, 0, 3.2].map((x) => ({ x, z: -2.6, w: 0.42, d: 0.42, y: 2.45, round: true, color: '#ffdfa0', power: 2.6, range: 6 })), windows: [{ side: 's', a: 0.6, b: 3.0, y0: 0.7, y1: 2.5 }, { side: 's', a: 7.0, b: 9.4, y0: 0.7, y1: 2.5 }] },
    { id: 'bake', name: 'אולם האפייה', r: [-9, -22, 9, -7], h: 4.7, floor: m('stone', '#b49a7c'), wall: m('plaster', '#ecd3a6'), dado: BRICK, dadoH: 1.5, base: null, ceil: m('wood', '#8a5c36'), lamps: [[-5.5, -11], [0, -13.2], [5.5, -11], [-5.5, -17], [5.5, -17]].map(([x, z]) => ({ x, z, w: 0.6, d: 0.6, y: 3.5, round: true, color: '#ffd592', power: 2.9, range: 8 })).concat([{ x: 0, z: -18.4, w: 1.2, d: 0.3, y: 1.6, color: '#ff9a3c', power: 1.6, range: 5, hide: true }]), windows: [{ side: 'w', a: 5.6, b: 8.2, y0: 1.5, y1: 2.9 }] },
  ], doors: [{ at: [0, 0], w: 2.2, h: 2.5, kind: 'slide' }, { at: [2.9, -7], w: 2.6, h: 2.7, kind: 'open' }] }],
  furnish: { shop, bake: (K, R) => bake(K, R, place) },
  people: [
    { id: 'seller', role: 'seller', v: 2, room: 'shop', at: [-1.2, -5.0, PI], name: 'פנחס מהדלפק', lines: ['בוקר, צהריים או ערב — כאן תמיד ארבע בבוקר.', 'הלחם של אתמול? אין דבר כזה. אתמול הוא נגמר.', 'רוצה חלה באמת טרייה? תכנס ותאפה אותה.'] },
    { id: 'baker', role: 'cook', v: 1, room: 'bake', at: [TB.x - 0.9, TB.z - 1.15, PI], name: 'רב־אופה זושא', title: 'אופה ארבעים שנה', lines: ['בצק מרגיש כשממהרים. גם אני.', 'סבא שלי הדליק את התנור. אנחנו רק לא כיבינו.', 'קולעים מהאמצע, ולא מהראש. הראש מסתבך.'] },
    { id: 'boy', role: 'boy', v: 3, room: 'bake', name: 'שימי השוליה', lines: ['נתנו לי לפזר שומשום! על הבצק. רוב השומשום.', 'ספרתי שקי קמח. יצא לי עטישה.'], roam: [[5.4, -17.6, PI / 2], [3.0, -14.9, PI], [-5.4, -16.8, -PI / 2]], wait: [5, 10] },
    { id: 'c1', role: 'elder', v: 1, room: 'shop', at: [1.4, -2.7, 0], name: 'ר׳ הלל', lines: ['אני קונה שתי לחמניות. אחת לדרך, ואחת לדרך חזרה.'] }, { id: 'c2', role: 'visitor', v: 4, room: 'shop', at: [-3.2, -2.6, 0], extra: true },
  ],
  actions: [
    { id: 'buy', room: 'shop', at: [-1.2, -2.7], r: 1.6, text: 'לקנות מאפה', sub: 'חם, מהתנור שמאחור', run: (R) => { R.menu('מאפיית הגחלת', [['חלה טרייה', 14], ['לחם כפרי', 9], ['לחמניות — חבילה', 12], ['רוגלך — מגש', 28], ['בורקס', 12]].map(([n, p]) => ({ label: `${n} · ₪${p}`, item: { name: n, price: p, note: 'יצא מהתנור לפני רגע' }, run: () => { if (!R.pay(p, 'bread')) return; R.sfx('coin', { volume: 0.5 }); R.mem.bought = (R.mem.bought || 0) + 1; R.say('seller', n === 'בורקס' ? 'חם! לנשוף קודם. לא על הקמח.' : `${n}, בשקית נייר. שיהיה לבריאות.`); } }))); } },
    { id: 'smell', room: 'shop', at: [3.7, -3.2], r: 1.1, text: 'לטעום מהצלחת על השולחן', run: (R) => { R.sfx('pop', { volume: 0.4 }); R.say('seller', 'זה לטעימה. גם השלישית.'); } },
    { id: 'dough', room: 'bake', at: [TB.x, TB.z + 1.2], r: 1.7, first: true, when: (R) => R.bk && R.bk.step < 3 && !R.bk.busy, text: (R) => STEP[R.bk.step], sub: (R) => `חלה משלך — שלב ${R.bk.step + 1} מתוך 4`, run: (R) => R.bk.next() },
    { id: 'oven', room: 'bake', at: [OV.x, OV.z + 2.35], r: 1.8, when: (R) => R.bk && !R.bk.busy && (R.bk.step === 3 || R.bk.step === 5 || R.bk.step === 0), text: (R) => (R.bk.step === 3 ? 'להכניס את החלה לתנור' : R.bk.step === 5 ? 'להוציא את החלה!' : 'להוסיף עצים לאש'), run: (R) => (R.bk.step ? R.bk.next() : R.bk.wood()) },
    { id: 'take', room: 'bake', at: [TB.x, TB.z + 1.2], r: 1.7, first: true, when: (R) => R.bk && R.bk.step === 6 && !R.bk.busy, text: 'מה עושים עם החלה?', run: (R) => R.bk.take() },
    { id: 'mixer', room: 'bake', at: [MX.x + 1.5, MX.z], r: 1.4, text: 'להריץ את המיקסר מהר', run: (R) => { R.bk.fast = 4; R.sfx('whoosh', { volume: 0.3 }); R.say('baker', 'לאט! פעם אחת הקמח הגיע עד הרחוב.'); } },
  ],
  anchors: { bakery_oven: { room: 'bake', x: OV.x, z: OV.z + 2.4, yaw: 0 }, bakery_table: { room: 'bake', x: TB.x, z: TB.z + 1.2, yaw: 0 } },
  start(R) {
    const P = R.props, hide = hider(R), B = (R.bk = { step: 0, busy: false, t: 0, fast: 0, fire: 1, anim: null });
    const only = (id) => { for (const q of ['ball', 'ropes', 'raw', 'done']) hide(q, q !== id); if (id !== 'done') hide('steam', true); }; only(null);
    const cam = (sec, done) => R.shot({ x: TB.x + 1.5, y: 2.05, z: TB.z + 1.9, fov: 44 }, { x: TB.x, y: 1.0, z: TB.z }, sec, done);
    const run = (sec, f, done) => { B.busy = true; B.anim = { t: 0, sec, f, done: () => { B.busy = false; done(); } }; };
    const cook = (out) => { // המרדה נכנסת לתנור או יוצאת ממנו; החלה רוכבת עליה
      const o = P[out ? 'done' : 'raw']; only(out ? 'done' : 'raw'); R.sfx('whoosh', { volume: 0.3 });
      R.shot({ x: OV.x + 2.3, y: 2.3, z: OV.z + 4.0, fov: 48 }, { x: OV.x, y: 1.35, z: OV.z + 0.4 }, 2.6);
      run(2.4, (k) => { const q = ease(clamp(k < 0.55 ? k / 0.55 : (1 - k) / 0.45)), z = lerp(OV.z + 3.0, OV.z - 0.05, q); P.peel.position.set(OV.x, 1.2, z); const on = out ? k > 0.55 : k < 0.55; o.position.set(OV.x, 1.22, on ? z + 0.03 : OV.z); }, () => { P.peel.position.set(2.6, 1.17, -18.55); if (out) { P.done.position.set(TB.x, 0.95, TB.z); hide('steam', false); B.step = 6; R.sfx('ding'); R.mem.loaves = (R.mem.loaves || 0) + 1; R.redraw('bkTv'); R.say('baker', R.mem.loaves === 1 ? 'חלה ראשונה! זהובה, קלועה, וכולה שלך.' : `חלה מספר ${R.mem.loaves}. התנור כבר מכיר אותך.`); } else { B.step = 4; B.t = 7; R.say('baker', 'בפנים. עכשיו מחכים, ולא פותחים. שבע שניות.'); } });
    };
    B.next = () => {
      if (B.step === 0) { only('ball'); cam(3.2); R.sfx('plop', { volume: 0.4 }); run(3, (k) => { const s = Math.abs(Math.sin(k * 16)); P.ball.scale.set(1 + s * 0.35, 1 - s * 0.42, 1 + s * 0.25); P.ball.rotation.y = k * 5; }, () => { P.ball.scale.set(1, 1, 1); B.step = 1; R.say('baker', 'יופי של בצק. רך כמו לחי.'); }); }
      else if (B.step === 1) { only('ropes'); cam(2.4); run(2.2, (k) => { P.ropes.scale.set(0.35 + 0.75 * k, 1.5 - 0.5 * k, 1); P.ropes.position.z = TB.z + Math.sin(k * 22) * 0.05; }, () => { P.ropes.scale.set(1, 1, 1); P.ropes.position.z = TB.z; B.step = 2; }); }
      else if (B.step === 2) { cam(2.6); R.sfx('pop', { volume: 0.35 }); run(2.4, (k) => { if (k < 0.5) { P.ropes.scale.z = 1 - k * 1.4; P.ropes.rotation.y = Math.sin(k * 26) * 0.18; } else { only('raw'); P.raw.position.set(TB.x, 0.95, TB.z); P.raw.scale.setScalar(0.8 + 0.4 * (k - 0.5)); } }, () => { P.ropes.scale.z = 1; P.ropes.rotation.y = 0; P.raw.scale.setScalar(1); B.step = 3; R.say('baker', 'קלועה כמו שצריך. לתנור — האש ישר לפניך.'); }); }
      else if (B.step === 3) cook(false); else if (B.step === 5) cook(true);
    };
    B.wood = () => { B.fire = 2.1; R.sfx('whoosh', { volume: 0.45 }); R.say('baker', 'שני עצים, לא שלושה. שלושה — והגג אופה גם הוא.'); };
    B.take = () => R.menu('החלה שלך מוכנה', [
      { label: 'למכור לפנחס — ₪18', item: { name: 'למכור לפנחס', art: { kind: 'challah' }, gain: 18, verb: 'למכור' }, run: () => { R.earn(18, 'challah'); R.sfx('coin'); B.step = 0; only(null); R.say('seller', 'חלה של יוסף? יש כבר תור.'); } },
      { label: 'לקחת אותה הביתה', item: { name: 'לקחת הביתה', art: { kind: 'challahtray' }, verb: 'לקחת' }, run: () => { R.mem.home = (R.mem.home || 0) + 1; B.step = 0; only(null); R.sfx('place'); return 'החלה ארוזה בנייר. בבית יריחו אותה עוד לפני שתיכנס'; } },
    ]);
  },
  step(R, dt) {
    const B = R.bk, P = R.props, t = R.t(); if (!B || !P.fireA) return;
    if (B.anim) { const a = B.anim; a.t += dt; const k = Math.min(1, a.t / a.sec); a.f(k); if (k >= 1) { B.anim = null; a.done(); } }
    if (B.step === 4 && (B.t -= dt) <= 0) { B.step = 5; R.sfx('ding'); R.say('baker', 'עכשיו! להוציא, לפני שהיא נעלבת ונשרפת.'); }
    B.fire += (1 - B.fire) * Math.min(1, dt * 0.35); P.fireA.scale.set(1, B.fire * (0.85 + 0.25 * Math.sin(t * 13)), 1); P.fireB.scale.set(1, B.fire * (0.9 + 0.3 * Math.sin(t * 17 + 1)), 1); P.fireB.position.x = OV.x + Math.sin(t * 5) * 0.03;
    B.fast = Math.max(0, B.fast - dt); P.hook.rotation.y -= dt * (B.fast > 0 ? 11 : 2.4);
    if (P.steam && !P.steam.hidden) { const k = (t * 0.45) % 1; P.steam.position.set(TB.x, 1.12 + k * 0.35, TB.z); P.steam.scale.setScalar(0.5 + k * 0.7); }
  },
});
