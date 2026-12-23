// רחוב הגדה 4 — שתי דירות בבית אבן ישן בעיר העתיקה, מול הנהר (r5-biz-inside).
// A "בית האבן": קשתות, נישות, תנור אבן, כלי נחושת ורצפה מצוירת — כאן גר נחושתן. B "דירת הסופר": קירות ספרים, שולחן כתיבה מול הנהר וקלפים שמתייבשים.
import { m } from './kit_mat.js';
import { bizBuilding, liftDoor } from './biz_common.js';
import { PI, flat, lit, flame, ember, BRASS, COPPER, IRON, WHITE, DARK, SILVER, here, mover, show, archWindow, archFill, voussoirs, opening, rib, nicheWall, beams, tiles, carpet, homeBed, wardrobe, chest, armchair, cushions, drape, pendant, chandelier, lampOn, floorLamp, sconce, OLIVE, bush, vine, pot, potPlant, jug, bowl, pan, plates, books, oldTown, klaf } from './apt_parts_b.js';

const by = (lv, a) => a[Math.min(lv, a.length - 1)];
const WAL = m('veneer', '#7d5130'), OAK = m('veneer', '#b5834f'), PINE = m('veneer', '#c9a070');

// ================= A — בית האבן =================
const stone = (lv) => m('stone', by(lv, ['#d6cdb9', '#f4dfb4', '#fae8c2']), { scale: 0.55 }), trim = (lv) => m('stone', by(lv, ['#ded5c0', '#fbeccb', '#fff1d3']), { scale: 0.4 });
const wash = (lv) => m('plaster', by(lv, ['#ddd3bd', '#f8ecd2', '#fbf1dc'])), oldPaint = m('plaster', '#a9b3a0');
const G35 = { gloss: 0.35 }, G75 = { gloss: 0.75 };
const moss = (lv) => by(lv, [
  { a: m('tile', '#a59a88', { scale: 0.4 }), b: m('tile', '#8d8f88', { scale: 0.4 }), dot: m('tile', '#8f7a66'), core: 1, band: m('tile', '#9a8f7e'), bw: 0.16 },
  { a: flat('#c9683e', G35), b: flat('#4f86a0', G35), ring: flat('#f4e6c6', G35), core: 1, dot: flat('#d9a23c', G35), band: flat('#4f86a0', G35), line: flat('#f4e6c6', G35) },
  { a: flat('#23706e', G75), b: flat('#a8382f', G75), ring: flat('#fbeccb', G75), core: 1, dot: flat('#e0ab3c', G75), band: flat('#a8382f', G75), line: flat('#e8b84e', G75), bw: 0.3 },
]);
const floorA = (lv) => by(lv, [m('tile', '#b5aa96'), m('tile', '#ead9b6'), m('marble', '#f0dfbd')]);

/** ארון תחתון של מטבח כפרי: אבן, דלתות עץ ומשטח */
function countryBase(K, p, w, lv, o = {}) {
  const c = m('veneer', by(lv, ['#b9ad95', '#7a9a8c', '#356a66'])), top = by(lv, [m('veneer', '#a58a68'), m('veneer', '#b57f49', G35), m('marble', '#f3e8d2')]), s = trim(lv), n = Math.max(1, Math.round(w / 0.55));
  return K.put(p, w, 0.62, 0.92, (g) => {
    g.box(0, 0.08, 0.03, w, 0.79, 0.54, s); g.box(0, 0, 0.06, w - 0.04, 0.08, 0.48, DARK, { noTop: true }); g.box(0, 0.87, -0.01, w + 0.03, 0.06, 0.66, top, { bottom: true, bev: 0.015 });
    for (let i = 0; i < n; i++) { const q = (w - 0.1) / n, x = -w / 2 + 0.05 + q * (i + 0.5); g.box(x, 0.14, -0.26, q - 0.07, 0.68, 0.035, c, { bev: 0.008 }); g.box(x, 0.2, -0.283, q - 0.19, 0.56, 0.012, m('veneer', by(lv, ['#c5baa3', '#8dad9f', '#437d78'])), { bottom: true }); g.ball(x + (i % 2 ? -1 : 1) * (q / 2 - 0.08), 0.56, -0.3, 0.02, 0.02, 0.02, lv ? BRASS : IRON, 6, 4); }
    if (o.sink) { g.box(0, 0.66, -0.12, 0.74, 0.28, 0.44, WHITE, { bev: 0.02 }); g.box(0, 0.925, -0.1, 0.62, 0.02, 0.32, flat('#c9c6ba', { gloss: 0.5 })); const b = lv ? BRASS : IRON; g.rod([0, 0.93, 0.2], [0, 1.25, 0.2], 0.016, b, 6); g.rod([0, 1.25, 0.2], [0, 1.2, 0.0], 0.014, b, 6); }
  });
}
/** תנור אבן עם אש, ארובה ומדף */
function hearth(K, u, lv) {
  const st = trim(lv), pl = wash(lv), p = nicheWall(K, 'w', u, 1.75, 1.98, 0.86, [{ x: 0, w: 0.95, y0: 0.9, ys: 1.12 }], lv ? stone(lv) : pl, m('brick', '#6d4a38'), { trim: st });
  here(K, p, (g) => {
    g.box(0, 1.98, 0.02, 1.95, 0.09, 0.98, lv ? OAK : st, { bottom: true, bev: 0.02 }); g.box(0, 2.07, 0.12, 1.1, K.R.h - 2.07, 0.62, pl, { noTop: true }); g.box(0, 2.07, 0.08, 1.3, 0.16, 0.7, st, { bev: 0.03 });
    // ערימת העצים מתחת לתנור
    g.box(0, 0.18, -0.4, 0.98, 0.5, 0.08, st, { bottom: true, ao: 1 }); g.box(0, 0.22, -0.443, 0.86, 0.42, 0.005, DARK); for (let i = 0; i < 11; i++) { const r = i < 6 ? 0 : 1; g.ball(-0.34 + (i - r * 6) * 0.136 + r * 0.07, 0.3 + r * 0.13, -0.45, 0.066, 0.066, 0.03, i % 3 ? PINE : OAK, 8, 4); }
    // גחלים ולהבות קטנות
    for (let i = 0; i < 7; i++) g.ball(-0.27 + i * 0.09, 0.94, 0.2 + (i % 2) * 0.08, 0.06, 0.04, 0.05, i % 2 ? ember : flat('#4a2a20'), 6, 4); g.rod([-0.25, 0.98, 0.22], [0.2, 1.02, 0.28], 0.035, WAL, 6); g.rod([0.24, 0.97, 0.2], [-0.12, 1.04, 0.3], 0.03, WAL, 6);
    for (const [x, h] of [[-0.12, 0.22], [0.04, 0.3], [0.17, 0.18]]) g.cyl(x, 1.0, 0.24, 0.05, 0.003, h, flame, 6);
    // על המדף: כדים וצלחות
    jug(g, -0.75, 2.07, -0.25, 0.95, lv ? COPPER : flat('#a9674a')); plates(g, 0.74, 2.07, -0.28, 1); if (lv) jug(g, 0.76, 2.09, -0.26, 0.7, lv > 1 ? BRASS : flat('#4f86a0', { gloss: 0.5 }));
  });
  if (lv > 1) for (const s of [-1, 1]) sconce(K, { ...K.pt(p, s * 0.72, -0.44), yaw: p.yaw }, 1.55);
  return p;
}
const A = {
  h: 3.3, hall: 'hall', at: [0, -1.4, 0], deal: [-1.0, -2.7], anim: mover(),
  rooms: ({ level: lv }) => {
    const c = { wall: stone(lv), base: trim(lv), ceil: wash(lv), dado: lv ? null : oldPaint, dadoH: 1.15, rail: m('plaster', '#7f8a78'), floor: floorA(lv), frameDark: true }, H = { w: 0.3, d: 0.3, hide: true };
    return [
      { id: 'hall', name: 'מבואת האבן', r: [-1.7, -4, 1.7, 0], ...c, lamps: [{ x: 0, z: -2, ...H, power: 1.6, range: 3.4 }] },
      { id: 'living', name: 'חדר הקשתות', r: [-1.7, -10.4, 5.6, -4], ...c, windows: [0.55, 2.8, 5.05].map((a) => ({ side: 'n', a, b: a + 1.7, y0: 0.62, y1: 2.72 })), lamps: [{ x: 1.95, z: -6.6, ...H, power: 1.5, range: 4 }, { x: -0.4, z: -9.4, ...H, power: 0.8 }, { x: 4.6, z: -5.2, ...H, power: 1.0 }, { x: 4.6, z: -8.6, ...H, power: 0.7 }] },
      { id: 'kitchen', name: 'המטבח הכפרי', r: [-6.8, -10.4, -1.7, -4], ...c, walls: { s: wash(lv), n: wash(lv) }, windows: [{ side: 'n', a: 1.75, b: 3.35, y0: 1.15, y1: 2.7 }], lamps: [{ x: -4.0, z: -7.2, ...H, power: 1.5, range: 3.6 }, { x: -5.4, z: -7.2, ...H, power: 0.8 }, { x: -4, z: -4.9, ...H, power: 0.7 }] },
      { id: 'bed', name: 'חדר השינה', r: [1.7, -4, 6.9, 0], ...c, wall: wash(lv), walls: { n: stone(lv) }, windows: [{ side: 'e', a: 1.1, b: 2.9, y0: 0.8, y1: 2.6 }], lamps: [{ x: 4.3, z: -2, ...H, power: 1.4, range: 3.4 }] },
    ];
  },
  doors: ({ level: lv }) => [{ at: [0, -4], w: 2.3, kind: 'open' }, { at: [-1.7, -6.2], w: 3.1, kind: 'open' }, { at: [1.7, -1.5], w: 0.95, color: by(lv, ['#9a8a70', '#5f8f86', '#8a4f2a']), frameColor: '#7b5436' }],
  furnish: {
    hall(K, R, { level: lv }) {
      liftDoor(K, 's', 1.7, 'רחוב הגדה 4'); const S = stone(lv), T = trim(lv); opening(K, 0, -4, 'x', 2.3, 3.3, { rise: 0.95, top: 2.95, wall: S, trim: T });
      tiles(K, -1.2, -3.5, 1.2, -0.7, lv ? 0.4 : 0.6, moss(lv));
      // שולחן כניסה עם כד נחושת ומראה עגולה
      const p = K.wall('w', 1.55, 0.2); K.put(p, 1.15, 0.36, 0.85, (g) => { const w = lv ? WAL : PINE; g.box(0, 0.8, 0, 1.15, 0.05, 0.36, w, { bottom: true, bev: 0.01 }); g.box(0, 0.62, 0, 1.0, 0.18, 0.3, w, { bottom: true }); for (const x of [-0.52, 0.52]) for (const z of [-0.13, 0.13]) g.box(x, 0, z, 0.05, 0.8, 0.05, w, { noTop: true }); jug(g, 0.32, 0.85, 0, 0.95, lv ? COPPER : flat('#a9674a')); bowl(g, -0.25, 0.85, 0, 0.13, lv ? BRASS : flat('#b9ad95')); if (lv) bush(g, 0.32, 1.2, 0, 12, 0.18, 0.4, 0.035, OLIVE); });
      here(K, { ...K.pt(p, 0, 0.17), yaw: p.yaw }, (g) => { const f = lv ? BRASS : WAL; for (let i = 0; i < 16; i++) { const a = (i * PI) / 8, b = a + PI / 8; g.rod([Math.cos(a) * 0.36, 1.65 + Math.sin(a) * 0.36, 0], [Math.cos(b) * 0.36, 1.65 + Math.sin(b) * 0.36, 0], 0.03, f, 5); } g.ball(0, 1.65, 0, 0.35, 0.35, 0.012, flat('#c4d6d8', { gloss: 1 }), 16, 6); });
      const b = K.wall('e', 0.95, 0.24); K.put(b, 1.2, 0.42, 0.46, (g) => { g.box(0, 0, 0, 1.2, 0.4, 0.4, T, { noTop: true }); g.box(0, 0.4, 0, 1.26, 0.06, 0.46, lv ? OAK : T, { bev: 0.015, bottom: true }); if (lv) g.box(0, 0.46, 0, 1.14, 0.08, 0.38, m('fabric', by(lv, ['', '#c9683e', '#a8382f'])), { bev: 0.03 }); });
      here(K, { ...K.pt(b, 0, 0.23), yaw: b.yaw }, (g) => { g.box(0, 1.65, -0.02, 1.1, 0.1, 0.04, WAL, { bottom: true, bev: 0.01 }); for (let i = 0; i < 5; i++) g.rod([-0.44 + i * 0.22, 1.7, -0.03], [-0.44 + i * 0.22, 1.67, -0.12], 0.012, BRASS, 5); g.box(-0.22, 0.85, -0.1, 0.4, 0.84, 0.1, m('fabric', '#3d4a58'), { bev: 0.04, bottom: true }); g.cyl(0.42, 1.6, -0.14, 0.16, 0.12, 0.1, DARK, 14, { bottom: true }); g.cyl(0.42, 1.6, -0.14, 0.24, 0.24, 0.012, DARK, 16, { bottom: true }); });
      pendant(K, 0, -2, 2.35, lv ? { kind: 'lantern', r: 0.24, m: lv > 1 ? BRASS : IRON } : { kind: 'bulb' }); potPlant(K, K.wall('w', 3.3, 0.35), { kind: 'tall', s: 1.1, pot: '#b9694a' });
    },
    living(K, R, { level: lv }) {
      const S = stone(lv), T = trim(lv), W = wash(lv); for (const u of [1.4, 3.65, 5.9]) archWindow(K, 'n', u, 1.7, 0.62, 2.72, S, T);
      opening(K, -1.7, -6.2, 'z', 3.1, 3.3, { rise: 1.1, top: 3.05, wall: S, trim: T }); rib(K, -1.7, 5.6, -8.55, 3.3, 2.15, 0.98, 0.36, lv ? S : W, T);
      tiles(K, -0.6, -8.1, 4.5, -4.55, lv ? 0.5 : 0.85, moss(lv)); if (lv > 1) tiles(K, -1.1, -9.7, 5.0, -9.0, 0.35, { ...moss(lv), band: null });
      // נישות בקיר הימני: כלי נחושת, ספרים ונרות
      const N = [-1.15, 0, 1.15].map((x) => ({ x, w: 0.82, y0: 1.05, ys: 1.75 })), p = nicheWall(K, 'e', 4.35, 3.7, 2.75, 0.42, N, W, m('plaster', by(lv, ['#c2b89f', '#5d93a5', '#23706e'])), { trim: T, shelf: lv ? OAK : T, led: lv > 1 });
      here(K, p, (g) => {
        const C = lv ? COPPER : flat('#a9674a'); jug(g, -1.3, 1.06, 0, 1.15, C); if (lv) jug(g, -0.98, 1.06, -0.02, 0.8, BRASS); else pot(g, -0.98, 1.06, 0, 0.09, 0.14, '#8d8f88');
        books(g, 0.12, 1.06, 0.02, lv ? 6 : 4, { s: 1 }); bowl(g, -0.2, 1.06, 0, 0.13, lv ? BRASS : flat('#b9ad95')); g.ball(1.05, 1.27, 0.08, 0.2, 0.2, 0.03, C, 16, 6); jug(g, 1.36, 1.06, -0.03, 0.7, lv ? C : flat('#8d8f88'));
        // ספסל אבן מתחת לנישות
        g.box(0, 0, -0.45, 3.5, 0.4, 0.5, T, { noTop: true }); g.box(0, 0.4, -0.46, 3.56, 0.05, 0.56, lv ? OAK : T, { bottom: true, bev: 0.015 });
        if (lv) for (let i = 0; i < 4; i++) { g.box(-1.29 + i * 0.86, 0.45, -0.46, 0.83, 0.1, 0.48, m('fabric', by(lv, ['', '#d9b98a', '#a8382f'])), { bev: 0.04 }); if (i % 2 === 0 || lv > 1) g.box(-1.29 + i * 0.86, 0.54, -0.29, 0.4, 0.34, 0.13, m('fabric', by(lv, ['', i ? '#c9683e' : '#4f86a0', ['#e0ab3c', '#23706e', '#fbeccb', '#e0ab3c'][i]])), { bev: 0.05 }); }
      }); K.solid(5.6 - 0.95, -6.05, 0.56, 3.5, 0, 0.5);
      for (const [i, x] of [-1.36, -0.98, 0.42, 1.1].entries()) { const q = K.pt(p, x, -0.13); K.prop('n1a_f' + i, [q.x, q.z, p.yaw], (g) => { g.cyl(0, 0, 0, 0.03, 0.03, 0.09, WHITE, 8); g.ball(0, 0.125, 0, 0.016, 0.035, 0.016, lit('#ffcf70'), 6, 5); }, { y: 1.06 }); }
      // פינת ישיבה מול הנהר: ספה, מגש נחושת על רגליים, כורסאות
      const so = [1.95, -5.55, 0]; K.sofa(so, { w: 2.5, tex: 'fabric', color: by(lv, ['#9a8f7c', '#e6d3ae', '#2b7a77']) }); if (lv) cushions(K, so, [[-0.85, by(lv, ['', '#c9683e', '#e0ab3c'])], [0.85, by(lv, ['', '#4f86a0', '#a8382f'])], ...(lv > 1 ? [[-0.42, '#fbeccb', 0.05]] : [])]);
      if (lv) carpet(K, 1.95, -7.2, 3.3, 2.0, by(lv, ['', '#b5503a', '#8f2c2a']), by(lv, ['', '#c96a48', '#a8382f']), '#f1dcae'); else K.rug(1.95, -7.2, 2.2, 1.5, { tex: 'fabric', color: '#a79a82' });
      K.put([1.95, -7.15, 0], 1.0, 1.0, 0.45, (g) => { const c = lv ? COPPER : IRON; for (let i = 0; i < 6; i++) { const a = (i * PI) / 3; g.rod([Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34], [Math.cos(a + 0.9) * 0.34, 0.42, Math.sin(a + 0.9) * 0.34], 0.018, WAL, 5); } g.cyl(0, 0.42, 0, 0.5, 0.52, 0.035, lv ? c : PINE, 24, { bottom: true }); if (lv) { g.cyl(0, 0.456, 0, 0.4, 0.4, 0.003, BRASS, 20); jug(g, 0.12, 0.46, 0.1, 0.75, BRASS); } for (const [x, z] of [[-0.2, -0.12], [0.02, -0.24], [-0.26, 0.14]]) g.cyl(x, 0.458, z, 0.03, 0.04, 0.07, lv ? flat('#4f86a0', { gloss: 0.6 }) : WHITE, 8); bowl(g, 0.24, 0.456, -0.18, 0.1, lv ? c : WHITE, ['#8a3a4a', '#c98a3a']); });
      const ac = by(lv, ['#8a7d68', '#b5694a', '#d6b67a']), at = lv > 1 ? 'fabric' : 'leather'; armchair(K, [0.15, -7.1, PI / 2 - 0.25], { color: ac, tex: at }); if (lv) armchair(K, [3.65, -7.35, -PI / 2 - 0.25], { color: ac, tex: at });
      // ספסל אבן מתחת לחלונות
      here(K, [0, 0, 0], (g) => { g.box(2, 0, -10.02, 6, 0.42, 0.5, T, { noTop: true }); g.box(2, 0.42, -10.0, 6.06, 0.05, 0.56, lv ? OAK : T, { bottom: true, bev: 0.015 }); if (lv) for (let i = 0; i < 3; i++) g.box(-0.3 + i * 2.25, 0.47, -10.02, 1.6, 0.09, 0.46, m('fabric', by(lv, ['', '#d9b98a', '#23706e'])), { bev: 0.035 }); }); K.solid(2, -10.02, 6, 0.54, 0, 0.5);
      if (lv) for (const [x, c] of [[-0.85, 0], [2.5, 1], [3.6, 0], [4.75, 1]]) cushions(K, [x, -10.02, PI], [[0, by(lv, ['', ['#4f86a0', '#c9683e'][c], ['#e0ab3c', '#a8382f'][c]])]], 0.55, 0.12);
      // קיר הכניסה: שידת עץ ישנה ומעליה ציור
      const c = K.wall('s', 2.15, 0.26); chest(K, c, { w: 2.0, h: 0.92, d: 0.48, color: by(lv, ['#a58a68', '#8a5a33', '#5f3a22']), color2: by(lv, ['#b39a78', '#a06c40', '#7a4c2c']), rows: 3, cols: 3, knob: lv ? BRASS : IRON });
      here(K, c, (g) => { lampOn(g, -0.75, 0.92, 0, { s: 1.4, base: lv ? COPPER : flat('#8d8f88') }); jug(g, 0.72, 0.92, 0, 1.25, lv ? COPPER : flat('#a9674a')); if (lv > 1) jug(g, 0.4, 0.92, 0.02, 0.8, BRASS); bowl(g, 0.05, 0.92, 0, 0.16, lv ? COPPER : WHITE, ['#d8652a', '#e0a030']); });
      K.picture(K.wall('s', 2.15, 0.03), { w: 1.5, h: 0.85, y: 1.5, draw: oldTown, frame: lv > 1 ? '#c79a45' : '#6e4a2f' });
      // כדי חרס גדולים ועץ זית בפינה
      for (const [x, z, s] of [[-1.15, -9.35, 1.5], [-1.2, -4.45, 1.2]]) K.put([x, z, 0], 0.4, 0.4, 0.5, (g) => { const f = flat(lv ? '#c8764a' : '#a5826a'); g.cyl(0, 0, 0, 0.1 * s, 0.2 * s, 0.26 * s, f, 14, { noTop: true }); g.cyl(0, 0.26 * s, 0, 0.2 * s, 0.09 * s, 0.24 * s, f, 14, { noTop: true }); g.cyl(0, 0.5 * s, 0, 0.09 * s, 0.13 * s, 0.07 * s, f, 14, { top: DARK }); });
      if (lv) potPlant(K, [4.9, -9.25, 0], { kind: 'tree', s: 1.05, m: OLIVE, pot: '#c8764a' }); else potPlant(K, [4.95, -9.25, 0], { kind: 'tall', s: 1.2 });
      if (lv > 1) chandelier(K, 1.95, -6.7, 2.45, { n: 8, r: 0.62, m: COPPER }); else pendant(K, 1.95, -6.7, 2.25, lv ? { kind: 'lantern', r: 0.34, m: COPPER } : { kind: 'bulb' });
      if (lv > 1) for (const u of [2.52, 4.78]) sconce(K, K.wall('n', u, 0), 1.95, { m: COPPER });
    },
    kitchen(K, R, { level: lv }) {
      const T = trim(lv), W = wash(lv); archWindow(K, 'n', 2.55, 1.6, 1.15, 2.7, W, T, 0.7); beams(K, 'x', [-5.0, -6.3, -7.6, -8.9], m('veneer', by(lv, ['#8d7a62', '#7d5130', '#5f3a22'])), 0.18, 0.22);
      tiles(K, -5.55, -8.9, -2.3, -4.7, lv ? 0.45 : 0.7, moss(lv)); const h = hearth(K, 3.2, lv);
      countryBase(K, K.wall('w', 1.35, 0.33), 1.8, lv); countryBase(K, K.wall('w', 5.05, 0.33), 1.75, lv); countryBase(K, K.wall('n', 2.75, 0.33), 3.6, lv, { sink: true });
      // מדפי עץ עם כלי חרס, ומתחתיהם מתלה מחבתות
      const PC = by(lv, [['#a5826a', '#cfc6b2', '#8d8f88'], ['#c9683e', '#f4e6c6', '#4f86a0', '#d9a23c'], ['#23706e', '#fbeccb', '#a8382f', '#e0ab3c']]);
      for (const [u, w] of [[1.35, 1.7], [5.05, 1.55]]) here(K, K.wall('w', u, 0.15), (g) => { for (const y of lv ? [1.72, 2.12] : [1.75]) { g.box(0, y, 0, w, 0.045, 0.28, lv ? OAK : PINE, { bottom: true, ao: 1 }); for (const s of [-1, 1]) g.box(s * (w / 2 - 0.12), y - 0.16, 0.08, 0.04, 0.16, 0.12, lv ? IRON : PINE, { noTop: true }); for (let i = 0; i < 6; i++) { const x = -w / 2 + 0.16 + i * ((w - 0.3) / 5), f = flat(PC[(i + (y > 2 ? 1 : 0)) % PC.length], { gloss: 0.5 }); if (i % 3 === 1) jug(g, x, y + 0.045, 0, 0.62, f); else if (i % 3) g.cyl(x, y + 0.045, 0, 0.07, 0.085, 0.13 + (i % 2) * 0.05, f, 10); else g.cyl(x, y + 0.045, 0, 0.06, 0.11, 0.07, f, 12); } } });
      here(K, K.wall('w', 5.05, 0.06), (g) => { g.rod([-0.78, 1.62, -0.05], [0.78, 1.62, -0.05], 0.013, IRON, 5); for (const [i, r] of [0.13, 0.16, 0.11, 0.14].entries()) if (lv || i < 2) pan(g, -0.58 + i * 0.39, 1.62, -0.06, r, lv ? COPPER : IRON); });
      here(K, K.wall('w', 1.35, 0.3), (g) => { bowl(g, -0.5, 0.93, 0, 0.17, lv ? COPPER : WHITE, ['#c8452f', '#d8893a', '#7f9a3a']); for (let i = 0; i < 3; i++) { g.cyl(0.05 + i * 0.2, 0.93, 0.12, 0.07, 0.07, 0.16 - i * 0.02, flat(by(lv, ['#cfc6b2', '#f4e6c6', '#fbeccb']), { gloss: 0.4 }), 10); g.cyl(0.05 + i * 0.2, 1.09 - i * 0.02, 0.12, 0.074, 0.05, 0.03, OAK, 10); } });
      here(K, K.wall('w', 5.05, 0.3), (g) => { g.cyl(-0.3, 0.93, 0, 0.17, 0.17, 0.2, lv ? COPPER : IRON, 16); g.cyl(-0.3, 1.13, 0, 0.175, 0.05, 0.05, lv ? COPPER : IRON, 16); g.ball(-0.3, 1.2, 0, 0.025, 0.025, 0.025, BRASS, 7, 5); g.cyl(0.35, 0.93, 0.05, 0.06, 0.07, 0.18, flat('#a5826a'), 10); for (let i = 0; i < 4; i++) g.rod([0.35, 1.05, 0.05], [0.29 + i * 0.05, 1.34, 0.02 + (i % 2) * 0.06], 0.01, PINE, 4); });
      here(K, K.wall('n', 2.75, 0.33), (g) => { pot(g, 1.25, 0.93, 0.1, 0.1, 0.14); bush(g, 1.25, 1.06, 0.1, 14, 0.15, 0.2, 0.035); pot(g, -1.35, 0.93, 0.1, 0.09, 0.13, '#e9e2d2'); bush(g, -1.35, 1.05, 0.1, 14, 0.14, 0.24, 0.03, OLIVE); for (let i = 0; i < 4; i++) g.cyl(-0.65 - i * 0.12, 0.93, 0.02, 0.045, 0.045, 0.12, flat('#e8dcc0', { gloss: 0.4 }), 8); });
      // צרורות תבלינים ושום מהקורה
      if (lv) here(K, [0, 0, 0], (g) => { for (let i = 0; i < 6; i++) { const x = -5.7 + i * 0.32, z = -8.9; g.rod([x, 3.1, z], [x, 2.85, z], 0.006, PINE, 3); if (i % 2) for (let j = 0; j < 5; j++) g.ball(x + (j % 2) * 0.05 - 0.025, 2.82 - j * 0.055, z, 0.036, 0.034, 0.036, flat(i === 3 ? '#b8382c' : '#f0e8d8'), 6, 4); else for (let j = 0; j < 4; j++) { const a = j * 1.6; vine(g, x + Math.cos(a) * 0.02, 2.86, z + Math.sin(a) * 0.02, 0.26, 0.022, OLIVE, j, Math.cos(a) * 0.08, Math.sin(a) * 0.08); } } });
      // שולחן האיכרים וכיסאות
      const t = [-3.95, -6.85, PI / 2]; K.table(t, { w: 2.2, d: 0.95, chairs: 0, color: by(lv, ['#ab9070', '#a8713f', '#7d4c2a']), legs: by(lv, ['#93795a', '#7d5130', '#5f3a22']) }); const cc = by(lv, ['#a08564', '#8a5a33', '#6e4227']);
      for (const s of [-1, 1]) for (const e of lv ? [-0.7, 0, 0.7] : [-0.5, 0.5]) K.chair(K.pt(t, e, s * 0.78, s < 0 ? PI : 0), { kind: 'wood', wood: cc, color: by(lv, [undefined, '#c9683e', '#23706e']) });
      here(K, t, (g) => { if (lv) g.box(0, 0.752, 0, 1.5, 0.006, 0.4, m('fabric', by(lv, ['', '#f4e6c6', '#a8382f']))); bowl(g, -0.35, 0.76, 0, 0.19, lv ? COPPER : WHITE, ['#d8652a', '#c8372d', '#e0a030', '#8fae3a']); jug(g, 0.12, 0.76, 0.06, 0.9, lv ? BRASS : flat('#a5826a')); for (const [x, z] of [[0.75, 0.28], [0.75, -0.28], [-0.8, 0.28], [-0.8, -0.28]]) { g.cyl(x, 0.755, z, 0.08, 0.12, 0.015, flat(by(lv, ['#e2dccb', '#fdf6e4']), { gloss: 0.5 }), 14); g.cyl(x + 0.17, 0.755, z * 0.7, 0.03, 0.036, 0.09, flat('#c4dfe2', { gloss: 0.7 }), 8); } });
      if (lv > 1) for (const z of [-6.35, -7.35]) pendant(K, -3.95, z, 1.95, { kind: 'cone', m: COPPER, r: 0.27 }); else pendant(K, -3.95, -6.85, lv ? 1.95 : 2.1, lv ? { kind: 'cone', m: COPPER, r: 0.34 } : { kind: 'bulb' });
      // קיר הכניסה: מזנון צלחות ומקרר
      const C1 = by(lv, ['#b9ad95', '#7a9a8c', '#356a66']), b = K.wall('s', 3.2, 0.24); chest(K, b, { w: 1.7, h: 0.9, d: 0.44, color: C1, color2: by(lv, ['#c5baa3', '#8dad9f', '#437d78']), rows: 1, cols: 3, top: lv ? OAK : PINE });
      here(K, { ...K.pt(b, 0, 0.1), yaw: b.yaw }, (g) => { const c = m('veneer', C1), D = by(lv, [['#e2dccb'], ['#fdf6e4', '#4f86a0', '#d9a23c'], ['#fbeccb', '#a8382f', '#23706e']]); for (const s of [-0.83, 0.83]) g.box(s, 0.9, 0, 0.04, 1.25, 0.24, c); g.box(0, 0.9, 0.11, 1.66, 1.25, 0.02, m('veneer', by(lv, ['#d2c8b2', '#f1e4c6', '#fbeccb']))); g.box(0, 2.13, 0, 1.78, 0.06, 0.3, c, { bottom: true, bev: 0.015 }); for (const y of [1.3, 1.7]) { g.box(0, y, 0, 1.64, 0.03, 0.22, c, { bottom: true }); for (let i = 0; i < 5; i++) g.ball(-0.62 + i * 0.31, y + 0.16, 0.06, 0.13, 0.13, 0.02, flat(D[i % D.length], { gloss: 0.5 }), 14, 5); } for (let i = 0; i < 5; i++) g.cyl(-0.6 + i * 0.3, 0.92, 0, 0.04, 0.05, 0.1, lv ? COPPER : WHITE, 8); });
      K.fridge(K.wall('s', 4.55, 0.36), { color: by(lv, ['#e6e2d6', '#f1e4c6', '#b98a5a']) }); potPlant(K, K.wall('s', 1.75, 0.35), { kind: 'bush', s: 1.05, pot: '#c8764a' });
      // הלחם שיוצא מהתנור, והאש
      const o = K.pt(h, 0, 0.05); K.prop('n1a_bread', [o.x, o.z, PI / 2], (g) => { g.box(0, 0, 0, 0.62, 0.02, 0.42, PINE, { bottom: true, bev: 0.006 }); for (const [x, z] of [[-0.17, -0.08], [0.15, -0.09], [0, 0.1]]) { g.ball(x, 0.065, z, 0.13, 0.065, 0.075, flat('#d08c42', { gloss: 0.2 }), 10, 6); for (const q of [-0.05, 0.03]) g.box(x + q, 0.118, z, 0.014, 0.01, 0.07, flat('#f0cf94')); } }, { y: 0.94 });
      K.prop('n1a_fire', [o.x - 0.12, o.z, PI / 2], (g) => { for (const [x, s] of [[-0.28, 0.24], [-0.14, 0.34], [0, 0.4], [0.14, 0.32], [0.27, 0.24]]) { g.cyl(x, 0, 0, 0.075, 0.004, s, flame, 6); g.cyl(x, 0, 0.02, 0.04, 0.003, s * 0.6, m('flat', '#ffe07a', { glow: 1, kind: 3 }), 5); } }, { y: 0.97 });
    },
    bed(K, R, { level: lv }) {
      const T = trim(lv), W = wash(lv); archWindow(K, 'e', 2.0, 1.8, 0.8, 2.6, W, T, 0.8); beams(K, 'z', [2.9, 4.3, 5.7], m('veneer', by(lv, ['#8d7a62', '#7d5130', '#5f3a22'])), 0.16, 0.2); tiles(K, 2.3, -3.2, 6.3, -0.75, lv ? 0.5 : 0.8, moss(lv));
      homeBed(K, K.wall('n', 2.75, 1.1), { w: 1.55, head: lv > 1 ? 'panel' : 'iron', wood: '#6e4227', wood2: '#8f5a34', blanket: by(lv, ['#8f9a93', '#4f86a0', '#a8382f']), throw: by(lv, [undefined, '#e3c07a', '#f0ddb4']), cushion: by(lv, [undefined, '#c9683e', '#23706e']) });
      // קשת אבן מעל המיטה
      here(K, K.wall('n', 2.75, 0), (g) => { archFill(g, 0, 2.1, 1.5, 1.0, 2.52, -0.1, 0, T, 12); voussoirs(g, 0, 2.1, 1.5, 1.0, 0.16, -0.13, 0, T, 11); for (const s of [-1, 1]) g.box(s * 1.13, 0, -0.06, 0.18, 1.5, 0.12, T); g.plane(0, 0.1, -0.012, 2.08, 2.4, m('plaster', by(lv, ['#c2b89f', '#5d93a5', '#23706e']))); });
      const WD = by(lv, ['#a58a68', '#8a5a33', '#5f3a22']);
      for (const u of [1.62, 3.88]) { const p = K.wall('n', u, 0.24); chest(K, p, { w: 0.46, h: 0.55, d: 0.4, rows: 2, cols: 1, color: WD }); here(K, p, (g) => lampOn(g, 0, 0.55, 0, { base: lv ? COPPER : flat('#8d8f88'), s: 1.1 })); }
      if (lv) carpet(K, 4.45, -1.35, 2.6, 1.3, by(lv, ['', '#4f86a0', '#1d5c5a']), by(lv, ['', '#6b9fb5', '#23706e']), '#f1dcae', { n: 4 }); else K.rug(4.45, -1.3, 1.8, 0.9, { tex: 'fabric', color: '#a79a82' });
      wardrobe(K, K.wall('s', 1.6, 0.32), { w: 2.1, h: 2.3, color: WD, color2: by(lv, ['#b39a78', '#a5723f', '#7a4c2c']), crown: true, knob: lv ? COPPER : IRON });
      // תיבה ישנה שנפתחת
      const c = K.wall('s', 4.05, 0.3), k = lv ? COPPER : IRON; K.put(c, 0.95, 0.5, 0.5, (g) => { const w = m('veneer', '#8a5a33'); g.box(0, 0.02, 0, 0.95, 0.4, 0.5, w, { noTop: true }); g.flat(-0.45, -0.22, 0.45, 0.22, 0.3, m('fabric', '#a8382f'), true); for (const [x, z] of [[-0.25, 0.02], [0.05, -0.05], [0.28, 0.06]]) g.ball(x, 0.32, z, 0.1, 0.08, 0.09, x > 0 ? COPPER : BRASS, 9, 6); for (const x of [-0.36, 0, 0.36]) g.box(x, 0.02, -0.255, 0.05, 0.4, 0.012, k); });
      const l = K.pt(c, 0, 0.25); K.prop('n1a_lid', [l.x, l.z, c.yaw], (g) => { const w = m('veneer', '#99673b'); g.box(0, 0, -0.26, 0.98, 0.09, 0.54, w, { bottom: true, bev: 0.03 }); for (const x of [-0.36, 0, 0.36]) g.box(x, 0.0, -0.26, 0.05, 0.1, 0.56, k, { bev: 0.03 }); g.box(0, -0.06, -0.54, 0.12, 0.1, 0.02, BRASS, { bottom: true }); }, { y: 0.42 });
      const e = by(lv, ['#d8cdb4', '#f1dcae', '#ead3a0']); for (const [a, q] of [[-3.45, -3.0], [-1.0, -0.55]]) drape(K, a, q, 6.62, { axis: 'z', h: 2.75, color: e }); here(K, [0, 0, 0], (g) => g.rod([6.62, 2.78, -3.55], [6.62, 2.78, -0.45], 0.018, k, 6));
      K.picture(K.wall('w', 2.9, 0.03), { w: 0.75, h: 0.55, kind: 'hills' }); K.picture(K.wall('s', 4.05, 0.03), { w: 0.95, h: 0.6, y: 1.5, draw: oldTown, frame: lv > 1 ? '#c79a45' : '#6e4a2f' }); pendant(K, 4.3, -1.8, 2.3, lv ? { kind: 'lantern', r: 0.26, m: COPPER } : { kind: 'bulb' });
      if (lv > 1) armchair(K, [6.05, -1.9, -PI / 2], { color: '#d6b67a', tex: 'fabric' }); else potPlant(K, [6.35, -2.0, 0], { kind: 'tall', s: 0.9, pot: '#c8764a' });
    },
  },
  people: ({ owned, level }) => (owned
    ? [{ id: 'tenant', role: 'elder', v: 3, room: 'kitchen', at: [-5.75, -9.05, -PI / 2], name: 'ר׳ אליהו הנחושתן', title: 'הדייר', lines: ['כל סיר כאן — עבודת יד. רק את הריח עוד לא הצלחתי לרקוע.', 'הבית הזה עמד כאן לפני הגשר. הנהר עוד זוכר.', level ? 'ניקית את האבן, והבית חזר לנשום.' : 'אם תשפץ — רק אל תיגע בקשתות.', 'הלחם בתנור. תוציא אותו אתה, לי כבר חם.'], roam: [[-5.75, -9.05, -PI / 2], [-5.75, -5.3, -PI / 2], [-3.6, -9.3, 0]], wait: [9, 16] }]
    : [{ id: 'agent', role: 'clerk', v: 1, room: 'living', at: [-0.75, -8.0, 2.4], name: 'המתווך, זלמן', title: 'תיווך "מפתח הזהב"', lines: ['קירות של חצי מטר. בקיץ קריר, בחורף חם, ובאמצע — שקט.', 'שלוש קשתות, שלושה חלונות, נהר אחד. תספור לבד.', 'את הלחם שבתנור אני לא מוכר. אבל אפשר לטעום.'] }]),
  actions: () => [
    { id: 'bake', room: 'kitchen', at: [-5.15, -7.2], r: 1.0, text: () => (A.baked ? 'להחזיר את הלחם לתנור' : 'לאפות לחם בתנור האבן'), run: (R) => { if (A.baked) { A.baked = false; R.slide('n1a_bread', { ...A.oven, yaw: PI / 2 }, 1.4); return; } show(R, 'n1a_fire', true); R.work(3, 'הלחם באש…', () => { R.slide('n1a_bread', { x: -5.2, y: 1.05, z: -7.2, yaw: PI / 2 }, 0.8, () => R.slide('n1a_bread', { x: -3.95, y: 0.77, z: -7.55, yaw: PI }, 1.1, () => { show(R, 'n1a_fire', false); A.baked = true; R.sfx('ding'); R.toast('לחם חם על השולחן!', 'info'); })); }); } },
    { id: 'candles', room: 'living', at: [4.05, -6.0], r: 1.0, text: () => (A.lit ? 'לכבות את הנרות בנישות' : 'להדליק נרות בנישות'), run: (R) => { A.lit = !A.lit; const on = A.lit; for (let i = 0; i < 4; i++) R.after(i * 0.25, () => show(R, 'n1a_f' + i, on)); return on ? 'הנחושת מבריקה כמו זהב' : null; } },
    { id: 'river', room: 'living', at: [1.95, -9.35], r: 1.0, text: 'לשבת בחלון, מול הנהר', run: (R) => { R.sit({ x: 1.95, z: -9.95, yaw: PI, seatH: 0.52 }); } },
    { id: 'sofa', room: 'living', at: [2.9, -6.45], r: 0.8, text: 'לשבת על הספה', run: (R) => { R.sit({ x: 2.6, z: -5.6, yaw: 0 }); } },
    { id: 'chest', room: 'bed', at: [2.95, -1.05], r: 0.95, text: () => (A.open ? 'לסגור את התיבה' : 'לפתוח את התיבה הישנה'), run: (R) => { A.open = !A.open; A.anim.to(R.props.n1a_lid, { rx: A.open ? 1.42 : 0 }, 0.9); return A.open ? 'כלי נחושת ישנים, עטופים בבד אדום' : null; } },
  ],
  start(R) { A.anim.clear(); A.baked = A.lit = A.open = false; const b = R.props.n1a_bread; A.oven = { x: b.position.x, y: b.position.y, z: b.position.z }; show(R, 'n1a_fire', false); for (let i = 0; i < 4; i++) show(R, 'n1a_f' + i, false); },
  step(R, dt) { A.anim.step(dt); },
};

// ================= B — דירת הסופר =================
const DW = (lv) => m('veneer', by(lv, ['#a58d6c', '#8a5730', '#6b3a22']), { gloss: 0.3 }), parch = flat('#f0e2bd');
const wallB = (lv) => m('plaster', by(lv, ['#d5cda9', '#f0dcb0', '#7d9c86'])), floorB = (lv) => m('wood', by(lv, ['#a8977d', '#b97a44', '#8d5431']), { gloss: by(lv, [0.1, 0.4, 0.75]) });
const QUV = [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]];
/** יחידות ספרים: ישן — ארונות נמוכים ומעורבבים; אחרי שיפוץ — עד 2.55; יוקרה — ארונות למטה, כרכוב ומוט פליז */
function library(K, side, u0, n, w, lv) {
  for (let i = 0; i < n; i++) {
    const u = u0 + w * (i + 0.5), c = by(lv, [['#a58d6c', '#8f9a93', '#b39a78'][i % 3], '#8a5730', '#6b3a22']);
    if (lv < 2) { K.shelf(K.wall(side, u, 0.2), { w: w - (lv ? 0 : 0.08), h: lv ? 2.55 : 1.95 + (i % 2) * 0.18, d: 0.36, kind: 'books', color: c, n: lv ? 6 : 4 + (i % 2), gaps: !lv }); continue; }
    chest(K, K.wall(side, u, 0.25), { w, h: 0.8, d: 0.46, rows: 1, cols: 2, color: c, color2: '#7d4a2b' }); K.shelf(K.wall(side, u, 0.2), { w, h: 2.15, d: 0.34, y: 0.8, kind: 'books', color: c, n: 5, noShadow: true });
  }
  const L = n * w; if (lv) here(K, K.wall(side, u0 + L / 2, 0.2), (g) => { const t = lv > 1 ? 2.95 : 2.55; g.box(0, t, -0.03, L + 0.08, 0.1, 0.46, DW(lv), { bottom: true, bev: 0.03 }); if (lv > 1) { g.box(0, t + 0.1, -0.05, L + 0.14, 0.05, 0.52, DW(lv), { bev: 0.02 }); g.rod([-L / 2, 2.5, -0.23], [L / 2, 2.5, -0.23], 0.016, BRASS, 6); for (let i = 0; i <= n; i++) g.box(-L / 2 + i * w, 0.8, -0.18, 0.07, 2.15, 0.05, DW(lv)); } });
}
/** ספר פתוח */
const openBook = (g, x, y, z, s = 1) => { g.box(x, y, z, 0.4 * s, 0.02, 0.28 * s, flat('#5a2f24'), { bottom: true }); for (const e of [-1, 1]) { g.box(x + e * 0.096 * s, y + 0.018, z, 0.18 * s, 0.022, 0.25 * s, flat('#f6edd6')); for (let i = 0; i < 5; i++) g.flat(x + e * 0.096 * s - 0.07 * s, z - 0.09 * s + i * 0.042 * s, x + e * 0.096 * s + 0.07 * s, z - 0.075 * s + i * 0.042 * s, y + 0.0415, flat('#8d8474'), true); } };
/** נקודה יחסית לרהיט (בלי K) */
const seatOf = ([x, z, yaw], lx, lz) => { const c = Math.cos(yaw), s = Math.sin(yaw); return { x: x + lx * c - lz * s, z: z + lx * s + lz * c, yaw }; };
const DESK = [0.5, -8.1, PI + 0.45], RUGB = (lv) => [by(lv, ['', '#7a2f2a', '#23483a']), by(lv, ['', '#9c4236', '#356450']), '#ecd9ac'];
const B = {
  h: 3.3, hall: 'hall', at: [-1.9, -1.4, 0], deal: [-0.35, -1.7], fill: 0.3,
  rooms: ({ level: lv }) => {
    const c = { wall: wallB(lv), base: DW(lv), ceil: m('plaster', by(lv, ['#e4dcc4', '#fbf3df', '#fbf0d8'])), dado: lv ? DW(lv) : null, dadoH: 0.95, rail: m('veneer', by(lv, ['#a58d6c', '#a06a3c', '#8a5130'])), floor: floorB(lv), frameDark: lv > 0 }, H = { w: 0.3, d: 0.3, hide: true };
    return [
      { id: 'hall', name: 'מבואת הסופר', r: [-4.2, -3, 0.4, 0], ...c, lamps: [{ x: -1.9, z: -1.5, ...H, power: 1.5, range: 3.2 }, { x: -3.5, z: -1.5, ...H, power: 0.5 }] },
      { id: 'study', name: 'חדר הכתיבה', r: [-4.2, -9.8, 3.4, -3], ...c, windows: [{ side: 'n', a: 0.95, b: 6.65, y0: 0.7, y1: 2.8 }], lamps: [{ x: -0.5, z: -5.6, ...H, power: 1.5, range: 4 }, { x: 0.4, z: -8.0, ...H, power: 1.2 }, { x: -3.0, z: -4.6, ...H, power: 0.9 }, { x: -3.2, z: -7.6, ...H, power: 0.9 }, { x: 2.2, z: -5.2, ...H, power: 0.9 }] },
      { id: 'bed', name: 'חדר השינה', r: [3.4, -9.8, 7.8, -5], ...c, wall: m('plaster', by(lv, ['#d9d3bd', '#f3e3c2', '#c9a27c'])), windows: [{ side: 'n', a: 1.0, b: 3.4, y0: 0.85, y1: 2.6 }], lamps: [{ x: 5.6, z: -7.3, ...H, power: 1.4, range: 3.4 }] },
      { id: 'kitchen', name: 'המטבח', r: [3.4, -5, 7.8, -0.6], ...c, dado: null, floor: by(lv, [m('tile', '#b9b3a0'), m('checker', '#f3e6cc'), m('checker', '#fbeccf', { gloss: 0.9 })]), windows: [{ side: 'e', a: 0.9, b: 2.9, y0: 0.95, y1: 2.5 }], lamps: [{ x: 5.6, z: -2.8, ...H, power: 1.5, range: 3.4 }] },
    ];
  },
  doors: ({ level: lv }) => { const o = { w: 0.95, color: by(lv, ['#a58d6c', '#a06a3c', '#7d4a2b']), frameColor: '#7b5436' }; return [{ at: [-1.9, -3], w: 2.1, kind: 'open' }, { at: [3.4, -7.85], ...o }, { at: [3.4, -3.95], ...o }]; },
  furnish: {
    hall(K, R, { level: lv }) {
      liftDoor(K, 's', 2.3, 'רחוב הגדה 4'); opening(K, -1.9, -3, 'x', 2.1, 3.3, { top: 2.75, trim: DW(lv) }); library(K, 'w', 0.2, 2, 1.28, lv);
      if (lv) carpet(K, -1.9, -1.55, 2.0, 1.6, ...RUGB(lv), { n: 2 }); else K.rug(-1.9, -1.5, 1.4, 1.0, { tex: 'fabric', color: '#8f8468' });
      const b = K.wall('e', 1.0, 0.22), SH = flat('#1c1a1a', { gloss: 0.5 }); K.put(b, 1.1, 0.4, 0.46, (g) => { const w = DW(lv); g.box(0, 0.4, 0, 1.1, 0.05, 0.4, w, { bottom: true, bev: 0.012 }); for (const x of [-0.48, 0.48]) g.box(x, 0, 0, 0.06, 0.4, 0.34, w, { noTop: true }); if (lv) g.box(0, 0.45, 0, 1.04, 0.07, 0.36, m('leather', '#7a4630'), { bev: 0.03 }); for (const x of [-0.3, -0.12]) g.box(x, 0.0, 0, 0.13, 0.1, 0.28, SH, { bev: 0.03 }); });
      here(K, { ...K.pt(b, 0, 0.21), yaw: b.yaw }, (g) => { g.box(0, 1.68, -0.02, 1.0, 0.1, 0.04, DW(lv), { bottom: true, bev: 0.01 }); for (let i = 0; i < 4; i++) g.rod([-0.36 + i * 0.24, 1.72, -0.03], [-0.36 + i * 0.24, 1.7, -0.12], 0.012, BRASS, 5); g.box(-0.12, 0.8, -0.11, 0.44, 0.9, 0.12, flat('#26282d'), { bev: 0.05, bottom: true }); g.cyl(0.36, 1.62, -0.15, 0.17, 0.13, 0.11, flat('#17171a'), 14, { bottom: true }); g.cyl(0.36, 1.62, -0.15, 0.25, 0.25, 0.014, flat('#17171a'), 18, { bottom: true }); });
      K.sign({ text: 'ר׳ נתן הסופר\nתפילין · מזוזות · מגילות', x: -0.33, z: -2.9, y: 1.6, w: 0.66, h: 0.36, yaw: PI, bg: '#6b3a22', fg: '#ffe2a6', fg2: '#f4e6c6', frame: '#c79a45' });
      if (lv > 1) chandelier(K, -1.9, -1.5, 2.6, { n: 6, r: 0.42 }); else pendant(K, -1.9, -1.5, 2.45, lv ? { kind: 'globe', r: 0.17, m: BRASS } : { kind: 'bulb' });
    },
    study(K, R, { level: lv }) {
      const D = DW(lv), D2 = m('veneer', by(lv, ['#b39a78', '#a06a3c', '#8a5130'])), GL = by(lv, ['#c9bd98', '#7a2f2a', '#2f5a48']), CW = by(lv, ['#a58d6c', '#7d5130', '#6b3a22']), CC = by(lv, [undefined, '#7a2f2a', '#2f5a48']);
      library(K, 'w', 0.15, 5, 1.3, lv); library(K, 'e', 2.65, 2, 1.18, lv); library(K, 's', 0.15, 1, 1.25, lv);
      // ארון הקלפים המגולגלים ליד החלון
      K.put(K.wall('e', 0.78, 0.2), 1.3, 0.38, 1.9, (g) => { g.box(0, 0.05, 0.17, 1.3, 1.85, 0.03, D); for (const s of [-1, 1]) g.box(s * 0.64, 0, 0, 0.04, 1.9, 0.38, D); for (let i = 0; i <= 6; i++) g.box(0, 0.05 + i * 0.3, 0, 1.26, 0.03, 0.36, D, { bottom: true }); for (let i = 1; i < 4; i++) g.box(-0.64 + i * 0.32, 0.05, 0.01, 0.025, 1.8, 0.32, D); for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) for (let k = 0; k < (i * 5 + j * 3) % 4; k++) { const x = -0.48 + i * 0.32 + (k % 2 ? 0.055 : -0.055), y = 0.135 + j * 0.3 + (k > 1 ? 0.1 : 0); g.rod([x, y, -0.17], [x, y, 0.12], 0.045, parch, 8); g.ball(x, y, -0.17, 0.045, 0.045, 0.006, flat('#c9b27c'), 8, 3); } });
      // ארון זכוכית: מגילות במעילים, בתי מזוזות וכוסות כסף
      const v = K.wall('s', 2.25, 0.22); K.put(v, 1.3, 0.4, 2.0, (g) => { g.box(0, 0, 0, 1.3, 0.55, 0.4, D); for (const x of [-0.33, 0.33]) g.box(x, 0.06, -0.205, 0.6, 0.44, 0.02, D2, { bev: 0.008 }); g.box(0, 0.55, 0.18, 1.3, 1.4, 0.03, m('fabric', GL)); for (const x of [-0.63, 0.63]) for (const z of [-0.18, 0.18]) g.box(x, 0.55, z, 0.045, 1.4, 0.045, D); g.box(0, 1.95, 0, 1.36, 0.07, 0.44, D, { bottom: true, bev: 0.02 }); for (const y of [0.98, 1.42]) g.box(0, y, 0, 1.22, 0.018, 0.34, flat('#d3e4e6', { gloss: 0.9 }), { bottom: true }); for (let i = 0; i < 3; i++) { const x = -0.38 + i * 0.38; g.cyl(x, 0.57, 0, 0.075, 0.075, 0.3, m('fabric', ['#7a1f2b', '#22386a', '#2f5a3a'][i]), 12); for (const s of [-1, 1]) g.box(x + s * 0.045, 0.86, 0, 0.02, 0.1, 0.02, WAL); g.box(x, 0.68, -0.078, 0.07, 0.09, 0.006, BRASS); } for (let i = 0; i < 7; i++) g.box(-0.48 + i * 0.16, 1.0, 0, 0.05, 0.24 + (i % 3) * 0.03, 0.045, [SILVER, WAL, BRASS][i % 3], { bev: 0.012 }); for (let i = 0; i < 3; i++) { const x = -0.36 + i * 0.36; g.cyl(x, 1.44, 0, 0.055, 0.03, 0.04, SILVER, 10); g.cyl(x, 1.48, 0, 0.04, 0.075, 0.12, SILVER, 12, { top: DARK }); } });
      { const f = K.pt(v, 0, -0.205); K.glass(f.x, 0.58, f.z, 1.22, 1.36, v.yaw); }
      // שולחן הסופר: קלף מתוח, קסת, קולמוסים ומנורת בנקאים
      K.put(DESK, 2.4, 1.1, 0.8, (g) => {
        g.box(0, 0.74, 0, 2.4, 0.055, 1.1, D, { bottom: true, bev: 0.018 }); g.box(0, 0.795, 0, 2.2, 0.004, 0.9, m('leather', GL)); g.box(0, 0.2, -0.42, 1.34, 0.54, 0.03, D);
        for (const s of [-1, 1]) { g.box(s * 0.9, 0.06, 0.02, 0.5, 0.68, 0.96, D, { noTop: true }); g.box(s * 0.9, 0, 0.02, 0.46, 0.06, 0.9, DARK, { noTop: true }); g.box(s * 0.9, 0.16, -0.475, 0.36, 0.46, 0.015, D2, { bev: 0.006 }); for (let j = 0; j < 3; j++) { g.box(s * 0.9, 0.1 + j * 0.21, 0.505, 0.42, 0.18, 0.02, D2, { bev: 0.006 }); g.box(s * 0.9, 0.18 + j * 0.21, 0.525, 0.1, 0.02, 0.02, BRASS, { bottom: true }); } }
        g.box(0, 0.8, 0.14, 1.02, 0.018, 0.62, OAK, { bev: 0.004 });
        for (const [x, z, h, c] of [[0.66, 0.02, 0.07, '#22252b'], [0.78, 0.1, 0.055, '#3b2a20']]) { g.cyl(x, 0.8, z, 0.055, 0.045, h, flat(c, { gloss: 0.7 }), 10); g.cyl(x, 0.8 + h, z, 0.03, 0.03, 0.012, BRASS, 8); }
        g.cyl(0.72, 0.8, -0.2, 0.055, 0.065, 0.14, lv ? BRASS : flat('#8d8f88'), 10, { top: DARK }); for (let i = 0; i < 5; i++) { const a = i * 1.3, C = Math.cos(a), S = Math.sin(a), x = 0.72 + C * 0.09, z = -0.2 + S * 0.09, f = flat(i % 2 ? '#fbf6e8' : '#d9cdb4'), P = [[0.72 + C * 0.045, 1.0, -0.2 + S * 0.045], [x + 0.03, 1.1, z], [x + C * 0.04, 1.25, z + S * 0.04], [x - 0.035, 1.12, z]]; g.rod([0.72, 0.86, -0.2], [x, 1.12, z], 0.006, flat('#efe5cd'), 3); g.quad(...P, [0, 0.3, -0.95], f, QUV); g.quad(P[3], P[2], P[1], P[0], [0, 0.3, 0.95], f, QUV); }
        books(g, -0.95, 0.8, -0.3, 5, { s: 2 }); openBook(g, -0.82, 0.8, 0.18); for (let i = 0; i < 3; i++) g.rod([0.95 + i * 0.075, 0.84, -0.1], [0.95 + i * 0.075, 0.84, 0.4], 0.034, parch, 8);
        const gr = lv ? flat('#1f8a5c', { glow: 0.35, gloss: 0.8 }) : IRON, br = lv ? BRASS : IRON; g.cyl(-0.45, 0.8, -0.36, 0.1, 0.09, 0.025, br, 12); g.rod([-0.45, 0.82, -0.36], [-0.45, 1.2, -0.36], 0.014, br, 6); g.rod([-0.62, 1.2, -0.3], [-0.28, 1.2, -0.3], 0.07, gr, 10); g.box(-0.45, 1.125, -0.3, 0.32, 0.012, 0.09, lit('#ffe6a8'), { bottom: true });
      });
      { const s = K.pt(DESK, 0, 0.16); K.screen({ id: 'n1b_klaf', x: s.x, z: s.z, y: 0.824, w: 0.94, h: 0.52, yaw: DESK[2], flat: true, px: 384, fps: 0.5, draw: (g, w, h) => klaf(3, B.fill)(g, w, h) }); const p = K.pt(DESK, 0.12, 0.3); K.prop('n1b_quill', [p.x, p.z, DESK[2]], (g) => { const P = [[0.03, 0.1, 0.03], [0.12, 0.17, 0.05], [0.13, 0.36, 0.11], [0.02, 0.24, 0.07]], f = flat('#fbf6e8'); g.rod([0, 0, 0], [0.09, 0.26, 0.08], 0.006, flat('#efe5cd'), 4); g.quad(...P, [0, 0.2, -0.97], f, QUV); g.quad(P[3], P[2], P[1], P[0], [0, 0.2, 0.97], f, QUV); }, { y: 0.83 }); }
      K.chair(K.pt(DESK, 0, 0.92, 0), { kind: 'wood', wood: CW, color: CC });
      // חבל ייבוש: קלפים תלויים מול האור
      here(K, [0, 0, 0], (g) => { for (const x of [-3.35, -0.95]) { g.cyl(x, 0, -9.2, 0.16, 0.14, 0.03, D, 12); g.cyl(x, 0.03, -9.2, 0.022, 0.018, 2.25, D, 7); g.ball(x, 2.3, -9.2, 0.035, 0.035, 0.035, BRASS, 7, 5); } g.rod([-3.35, 2.2, -9.2], [-0.95, 2.2, -9.2], 0.007, flat('#8a6a42'), 3); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.box(-2.98 + i * 0.52 + s * 0.13, 2.12, -9.2, 0.022, 0.09, 0.035, OAK, { bottom: true }); });
      K.solid(-2.15, -9.2, 2.6, 0.2, 0, 0.5, { noShadow: true });
      for (let i = 0; i < 3; i++) K.sign({ x: -2.98 + i * 0.52, z: -9.2, y: 1.6, w: 0.42, h: 0.56, yaw: PI, key: 'klaf1', draw: klaf(1), px: 128 });
      K.prop('n1b_new', [-1.42, -9.2, PI], (g) => { g.plane(0, 0, 0, 0.42, 0.56, parch); for (let j = 0; j < 13; j++) g.plane(0, 0.07 + j * 0.035, -0.004, 0.3 - ((j * 3) % 4) * 0.012, 0.014, flat('#3a2f26')); }, { y: 1.6 });
      // סולם על הספרייה
      K.prop('n1b_ladder', [-3.62, -4.3, PI / 2], (g) => { const w = m('veneer', by(lv, ['#c9a070', '#b5834f', '#a8693a'])), t = by(lv, [2.0, 2.45, 2.55]); for (const s of [-0.22, 0.22]) { for (let i = 0; i < 6; i++) g.box(s, (t * i) / 6, -0.42 + 0.07 * (i + 0.5), 0.045, t / 6 + 0.02, 0.09, w, { noTop: true }); if (lv > 1) g.cyl(s, 0, -0.42, 0.045, 0.045, 0.05, BRASS, 8); } for (let i = 1; i < 8; i++) g.box(0, (t * i) / 8, -0.42 + (0.42 * i) / 8, 0.44, 0.03, 0.1, w, { bottom: true }); });
      // כורסת הלימוד, מנורת עמידה ושולחן צד
      armchair(K, [-2.35, -5.2, 0.75 + PI / 2], { wing: true, color: by(lv, ['#8f8468', '#8a4a2e', '#2f6650']), cushion: by(lv, [undefined, '#ecd29a', '#ead9b0']) }); floorLamp(K, [-2.75, -4.35, 0], { m: lv ? BRASS : IRON, shade: by(lv, ['#e4d3a8', '#ffdca0', '#ffd796']) });
      K.put([-1.75, -4.3, 0], 0.5, 0.5, 0.55, (g) => { g.cyl(0, 0.52, 0, 0.27, 0.28, 0.035, D, 16, { bottom: true }); g.cyl(0, 0.03, 0, 0.03, 0.03, 0.5, D, 7); g.cyl(0, 0, 0, 0.17, 0.12, 0.03, D, 12); books(g, -0.06, 0.555, 0, 3, { s: 1 }); g.cyl(0.17, 0.555, 0.08, 0.035, 0.042, 0.1, flat('#d9c9a0', { gloss: 0.6 }), 8); });
      if (lv) carpet(K, -0.55, -5.7, 3.0, 2.1, ...RUGB(lv)); else K.rug(-0.6, -5.7, 2.2, 1.6, { tex: 'fabric', color: '#8f8468' });
      if (lv > 1) K.put([-1.5, -5.95, 0.75], 0.5, 0.4, 0.4, (g) => { g.box(0, 0.12, 0, 0.55, 0.28, 0.42, m('leather', '#2f6650'), { bev: 0.06 }); for (const x of [-0.2, 0.2]) for (const z of [-0.14, 0.14]) g.box(x, 0, z, 0.05, 0.12, 0.05, D, { noTop: true }); });
      // שולחן החברותא: ספרים פתוחים
      const t = [1.0, -4.7, 0]; K.table(t, { w: 1.4, d: 0.85, color: by(lv, ['#ab9474', '#99622f', '#7d4a2b']), legs: by(lv, ['#8f7a5c', '#7d5130', '#5f3420']), chairs: 0 }); for (const s of [-0.3, 0.32]) K.chair(K.pt(t, s, -0.72, PI), { kind: 'wood', wood: CW, color: CC });
      here(K, t, (g) => { openBook(g, -0.24, 0.755, -0.2, 1.05); openBook(g, 0.28, 0.755, -0.2, 1.05); books(g, -0.45, 0.755, 0.2, lv ? 6 : 3); if (lv) lampOn(g, 0.05, 0.755, 0.22, { base: BRASS, s: 1.15 }); });
      // תאורת הספרייה (נדלקת ב-F)
      K.prop('n1b_glow', [0, 0, 0], (g) => { const y = by(lv, [2.0, 2.68, 3.08]), G1 = lit('#ffd894'); for (let i = 0; i < 5; i++) { if (!lv && i % 2) continue; const z = -3.8 - i * 1.3; g.box(lv ? -3.66 : -3.85, lv ? y - 0.02 : 1.95, z, 0.09, lv ? 0.05 : 0.1, lv ? 0.8 : 0.4, G1, { bottom: true, bev: 0.01 }); } for (let i = 0; i < (lv ? 2 : 0); i++) g.box(2.86, y - 0.02, -6.56 + i * 1.18, 0.09, 0.05, 0.75, G1, { bottom: true }); });
      if (lv > 1) { // תקרת קסטות
        here(K, [0, 0, 0], (g) => { for (let i = 1; i < 4; i++) { g.box(-0.4, 3.16, -9.8 + i * 1.7, 7.44, 0.14, 0.14, D, { bottom: true, noTop: true, ao: 1 }); g.box(-4.2 + i * 1.9, 3.16, -6.4, 0.14, 0.14, 6.64, D, { bottom: true, noTop: true, ao: 1 }); } }); chandelier(K, -0.4, -6.4, 2.5, { n: 10, r: 0.7 });
      } else pendant(K, -0.5, -6.0, 2.3, lv ? { kind: 'drum', r: 0.36, color: '#f4dca8', m: BRASS } : { kind: 'bulb' });
      const e = by(lv, ['#c9bd98', '#9c4236', '#2f6650']); drape(K, -3.62, -3.2, -9.58, { h: 2.95, color: e }); drape(K, 2.42, 2.95, -9.58, { h: 2.95, color: e }); here(K, [0, 0, 0], (g) => g.rod([-3.7, 2.98, -9.58], [3.05, 2.98, -9.58], 0.018, lv ? BRASS : IRON, 6));
    },
    bed(K, R, { level: lv }) {
      const D = by(lv, ['#a58d6c', '#8a5730', '#6b3a22']), D2 = by(lv, ['#b39a78', '#a06a3c', '#7d4a2b']);
      homeBed(K, K.wall('e', 2.35, 1.1), { w: 1.4, head: lv > 1 ? 'soft' : 'panel', headC: '#2f6650', wood: D, wood2: D2, blanket: by(lv, ['#a89f85', '#9c4236', '#2f6650']), throw: by(lv, [undefined, '#ecd29a', '#ead9b0']), cushion: by(lv, [undefined, '#ecd29a', '#ecd9ac']) });
      for (const u of [1.35, 3.35]) { const p = K.wall('e', u, 0.24); chest(K, p, { w: 0.46, h: 0.52, d: 0.4, rows: 2, cols: 1, color: D, color2: D2 }); here(K, p, (g) => { if (u < 2 || lv) lampOn(g, 0, 0.52, 0, { base: lv ? BRASS : IRON }); else books(g, 0, 0.52, 0, 4); }); }
      wardrobe(K, K.wall('s', 1.2, 0.32), { w: 1.9, h: 2.35, color: D, color2: D2, crown: true }); const s = K.wall('s', 3.1, 0.2); K.shelf(s, { w: 1.2, h: 1.4, kind: 'books', color: D }); here(K, s, (g) => { g.ball(-0.25, 1.62, 0, 0.17, 0.17, 0.17, flat('#5f93a8', { gloss: 0.5 }), 14, 9); g.cyl(-0.25, 1.4, 0, 0.1, 0.03, 0.07, BRASS, 10); books(g, 0.28, 1.4, 0, 4, { s: 3 }); });
      if (lv) carpet(K, 5.1, -7.35, 2.0, 2.6, ...RUGB(lv), { n: 3 }); else K.rug(5.0, -7.3, 1.2, 1.9, { tex: 'fabric', color: '#8f8468' });
      const e = by(lv, ['#d5cda9', '#f4dfae', '#ecd9ac']); drape(K, 3.95, 4.4, -9.58, { h: 2.8, color: e }); drape(K, 6.85, 7.3, -9.58, { h: 2.8, color: e }); here(K, [0, 0, 0], (g) => g.rod([3.85, 2.83, -9.58], [7.4, 2.83, -9.58], 0.016, lv ? BRASS : IRON, 6));
      K.picture(K.wall('w', 1.1, 0.03), { w: 0.8, h: 0.55, draw: oldTown }); pendant(K, 5.6, -7.3, 2.4, lv ? { kind: 'drum', r: 0.28, m: BRASS } : { kind: 'bulb' }); if (lv) armchair(K, [4.25, -8.95, 2.6], { color: by(lv, ['', '#c98a4a', '#2f6650']), tex: 'fabric' }); else K.chair([4.3, -9.0, 2.6], { kind: 'wood', wood: '#a58d6c' });
      if (lv > 1) for (const u of [1.0, 3.7]) sconce(K, K.wall('e', u, 0), 1.75);
    },
    kitchen(K, R, { level: lv }) {
      const c = by(lv, ['#c5bda3', '#b98a55', '#4a7d66']); K.kitchen(K.wall('s', 1.55, 0.32), { w: 2.9, color: c, top: by(lv, ['#7a756a', '#f0e6d0', '#f3e8d2']), splash: by(lv, ['#d5d0be', '#e9d3a2', '#e9dcbc']) }); K.fridge(K.wall('s', 3.5, 0.36), { color: by(lv, ['#e6e2d6', '#e9dcc0', '#c7b48e']) });
      // מיחם, כוסות וקופסאות תה
      here(K, K.wall('s', 1.55, 0.3), (g) => { const s = lv ? BRASS : SILVER; g.cyl(0, 0.91, 0.05, 0.09, 0.05, 0.05, s, 12); g.cyl(0, 0.96, 0.05, 0.08, 0.15, 0.24, s, 14); g.cyl(0, 1.2, 0.05, 0.15, 0.06, 0.06, s, 14); g.cyl(0, 1.26, 0.05, 0.045, 0.06, 0.07, flat('#fbf3df', { gloss: 0.5 }), 10); g.rod([0, 1.02, -0.06], [0, 1.0, -0.15], 0.014, s, 5); for (let i = 0; i < 4; i++) g.cyl(-1.28 + i * 0.1, 0.91, -0.05, 0.03, 0.035, 0.09, flat('#cfe3e4', { gloss: 0.8 }), 8); for (let i = 0; i < 3; i++) g.box(1.12 + i * 0.13, 0.91, 0.1, 0.11, 0.17 - i * 0.02, 0.1, flat(['#7a2f2a', '#2f5a48', '#d2a650'][i], { gloss: 0.3 }), { bev: 0.01 }); });
      const t = [6.45, -3.35, 0]; K.table(t, { round: true, w: 1.15, color: by(lv, ['#ab9474', '#99622f', '#7d4a2b']), legs: by(lv, ['#8f7a5c', '#7d5130', '#5f3420']), chairs: 3, chairColor: by(lv, [undefined, '#7a2f2a', '#2f5a48']) });
      here(K, t, (g) => { if (lv) g.cyl(0, 0.752, 0, 0.42, 0.42, 0.004, m('fabric', by(lv, ['', '#fbf3df', '#ecd9ac'])), 20); bowl(g, 0, 0.757, 0, 0.17, lv ? BRASS : WHITE, ['#c8372d', '#e0a030', '#7f9a3a']); for (const a of [0.8, 2.9, 4.9]) g.cyl(Math.cos(a) * 0.36, 0.757, Math.sin(a) * 0.36, 0.03, 0.038, 0.08, flat('#e7c58a', { gloss: 0.7 }), 8); });
      const p = K.wall('n', 2.6, 0.18); if (lv) here(K, p, (g) => { for (const y of [1.45, 1.85]) { g.box(0, y, 0, 1.7, 0.04, 0.26, DW(lv), { bottom: true, ao: 1 }); for (let i = 0; i < 7; i++) { const x = -0.7 + i * 0.235; if (i % 3 === 1) jug(g, x, y + 0.04, 0, 0.55, i % 2 ? BRASS : COPPER); else g.cyl(x, y + 0.04, 0, 0.06, 0.065, 0.14 + (i % 2) * 0.04, flat(['#7a2f2a', '#f0e2bd', '#2f5a48'][i % 3], { gloss: 0.4 }), 10); } } }); else K.picture(p, { w: 0.9, h: 0.6, kind: 'hills' });
      const q = K.wall('n', 2.6, 0.24); chest(K, q, { w: 1.6, h: 0.85, d: 0.42, color: c, color2: by(lv, ['#d0c8b0', '#c99a63', '#5b8f78']), rows: 2, cols: 3 }); here(K, q, (g) => { g.box(-0.4, 0.85, 0, 0.42, 0.04, 0.28, OAK, { bev: 0.01 }); g.ball(-0.4, 0.94, 0, 0.17, 0.07, 0.09, flat('#c98a45'), 10, 6); pot(g, 0.5, 0.85, 0, 0.09, 0.13, '#c8764a'); bush(g, 0.5, 0.97, 0, 14, 0.16, 0.22, 0.035); });
      pendant(K, 6.45, -3.35, 2.0, lv ? { kind: 'cone', r: 0.28, m: lv > 1 ? BRASS : m('metal', '#a8443a', { gloss: 0.5 }) } : { kind: 'bulb' }); K.clock(K.wall('w', 2.75, 0.02), { y: 1.9 }); potPlant(K, [7.4, -1.75, 0], { kind: 'tall', s: 1.0, pot: '#c8764a' });
    },
  },
  people: ({ owned, level }) => (owned
    ? [{ id: 'tenant', role: 'elder', v: 1, room: 'study', at: { ...seatOf(DESK, 0, 0.9), sit: true, desk: true }, do: 'type', name: 'ר׳ נתן הסופר', title: 'הדייר', lines: ['ששש… באמצע שורה. אות אחת עקומה, וכל היריעה מתחילה מחדש.', 'הנהר זורם, הדיו לא. ככה צריך להיות.', level ? 'האור החדש — עכשיו אני רואה גם את מה שלא כתבתי.' : 'המנורה מהבהבת קצת. גם אני.', 'קח קולמוס, תנסה. על הקלף של הטיוטות, כמובן.'] }]
    : [{ id: 'agent', role: 'clerk', v: 1, room: 'study', at: [2.2, -6.7, -2.4], name: 'המתווך, זלמן', title: 'תיווך "מפתח הזהב"', lines: ['אלפיים ספרים. ספרתי עד שנרדמתי.', 'הסופר משאיר את השולחן. אי אפשר להזיז אותו, ניסינו.', 'שקט כאן כמו בין שתי אותיות.'] }]),
  actions: () => { const w = seatOf(DESK, 0, -1.0); return [
    { id: 'write', room: 'study', at: [w.x, w.z], r: 1.0, text: 'לכתוב שורה על הקלף', sub: () => `היריעה מלאה ב-${Math.round(B.fill * 100)}%`, run: (R) => { const o = R.props.n1b_quill, { x, z } = B.q0; for (let i = 0; i < 6; i++) R.after(i * 0.45, () => R.slide(o, { x: x + (i % 2 ? 0 : -0.22), y: 0.83 + (i % 2) * 0.03, z: z + (i % 2 ? 0 : 0.1) }, 0.4)); R.work(3, 'כותבים לאט, אות אחרי אות…', () => { B.fill = Math.min(1, B.fill + 0.175); R.redraw('n1b_klaf'); if (B.fill > 0.99) { show(R, 'n1b_new', true); R.sfx('ding'); R.toast('היריעה מוכנה — תלינו אותה להתייבש ליד החלון', 'info'); R.after(1.5, () => { B.fill = 0; R.redraw('n1b_klaf'); }); } }); } },
    { id: 'ladder', room: 'study', at: [-3.0, -6.6], r: 1.2, text: 'לגלגל את הסולם לאורך הספרים', run: (R) => { B.far = !B.far; R.slide('n1b_ladder', { x: -3.62, z: B.far ? -8.4 : -4.3 }, 1.8); R.sfx('step'); } },
    { id: 'read', room: 'study', at: [-1.6, -5.2], r: 0.85, text: 'לשבת בכורסת הלימוד', run: (R) => { R.sit({ x: -2.3, z: -5.25, yaw: 0.75 + PI / 2 }); } },
    { id: 'glow', room: 'study', at: [2.4, -6.1], r: 1.0, text: () => (B.on ? 'לכבות את אורות הספרייה' : 'להדליק את אורות הספרייה'), run: (R) => { B.on = !B.on; show(R, 'n1b_glow', B.on); R.sfx('step'); } },
  ]; },
  start(R) { B.fill = 0.3; B.far = false; B.on = true; const q = R.props.n1b_quill.position; B.q0 = { x: q.x, z: q.z }; show(R, 'n1b_new', false); show(R, 'n1b_glow', true); R.redraw('n1b_klaf'); },
};

export default (pl) => bizBuilding(pl, [A, B], {});
