// מוזיאון המדע — תשע התצוגות: מה קבוע (fixed), מה זז (parts), והצבה לפי pose() של הלוגיקה (pose).
// הכול במרחב הצופה: X ימינה, Y למעלה, Z אל מי שעומד מול התצוגה; 0 במרכז התיבה שבתוכנית, על הרצפה.
import { m } from './kit_mat.js';
import * as D from './museum_data.js';
import * as L from './museum_logic.js';
import { PLANETS, SIGNS } from './museum_text.js';
import { bx, disc, prism, bandBall, hoop, halo, cone, beam } from './museum_rig.js';
import { X, tintOf } from './museum_hall.js';

const TAU = Math.PI * 2, PI = Math.PI, F = (c, o) => m('flat', c, o), PL = (c) => m('plaster', c), cl = L.clamp;
const WHITE = F('#ffffff', { gloss: 0.2 }), LIT = F('#ffffff', { glow: 1 }), STEEL = X.steel, DARK = X.dark, OAK = X.oak, OAKD = X.oakD, GOLD = X.gold, RUB = F('#4a565c'), RED = F('#e8543f', { gloss: 0.35 }), BLUE = F('#4f93e6', { gloss: 0.35 }), GREEN = F('#4cbf7a', { gloss: 0.35 }), YEL = F('#ffc71f', { gloss: 0.35 }), CHROME = m('metal', '#eef2f4', { gloss: 0.9 }), COPPER = m('metal', '#e59a5c', { gloss: 0.7 }), HOT = F('#ffb23a', { glow: 1 });
const CUBES = ['#e8543f', '#ffc71f', '#4cbf7a', '#4f93e6', '#a878d8', '#ff934a', '#54c8d8', '#f07fa8'].map((c) => F(c, { gloss: 0.25 }));
// בסיס משותף: פודיום לבן עם פס צבע וקו אור
function base(g, w, d, h, id) { g.box(0, 0, 0, w, 0.09, d, DARK); g.box(0, 0.09, 0, w - 0.08, h - 0.09, d - 0.08, PL('#f7f2e6'), { bev: 0.03 }); const c = PL(tintOf(id)); g.box(0, h * 0.42, 0, w - 0.05, h * 0.3, d - 0.05, c, { noTop: true, bottom: true }); g.box(0, 0.1, d / 2 - 0.03, w - 0.2, 0.03, 0.03, X.rim, { bottom: true }); }
const board = (g, w, y0, y1, z, id, mt) => { bx(g, 0, (y0 + y1) / 2, z, w, y1 - y0, 0.08, mt || PL('#f7efdc'), 0.02); const c = PL(tintOf(id)); bx(g, 0, y1, z + 0.01, w + 0.12, 0.12, 0.14, c, 0.02); for (const s of [-1, 1]) bx(g, s * (w / 2), (y0 + y1) / 2, z + 0.01, 0.12, y1 - y0, 0.14, c, 0.02); };

// ===================== מנופים =====================
const levers = {
  fixed(g) {
    base(g, 7, 1.5, 0.12, 'levers'); board(g, 6.9, 0.12, 2.1, -0.66, 'levers', PL('#ffe3c4'));
    for (let i = -15; i <= 15; i++) { const big = i % 5 === 0; bx(g, i * 0.2, big ? 0.34 : 0.3, -0.6, big ? 0.045 : 0.025, big ? 0.36 : 0.22, 0.02, big ? RED : DARK); } // סרגל: כל 20 ס"מ
    bx(g, 0, 0.13, 0.62, 6.6, 0.03, 0.1, GOLD); for (const s of [-1, 1]) g.box(s * 2.9, 0.12, 0, 0.7, 0.05, 0.7, RUB, { bev: 0.02 });
    for (let k = 0; k < 9; k++) { const a = -0.42 + k * 0.105; g.rod([Math.cos(a) * 3.18, 0.86 + Math.sin(a) * 2.2, -0.6], [Math.cos(a) * 3.3, 0.86 + Math.sin(a) * 2.28, -0.6], 0.012, DARK, 4); }
  },
  parts(R) {
    R.part('lv_ful', (g) => { prism(g, [[-0.42, 0.12], [0.42, 0.12], [0.05, 0.79], [-0.05, 0.79]], -0.32, 0.32, RED); g.rod([0, 0.79, -0.36], [0, 0.79, 0.36], 0.045, CHROME, 10); });
    R.part('lv_beam', (g) => { bx(g, 0, 0.07, 0, 6, 0.12, 0.42, OAK, 0.02); bx(g, 0, 0.075, 0, 6.02, 0.045, 0.44, OAKD); for (const s of [-1, 1]) bx(g, s * 2.99, 0.07, 0, 0.06, 0.14, 0.46, GOLD); // הארגז של 60 ק"ג
      const c = -2.6, w = m('wood', '#c98e52'), e = m('veneer', '#8a5a33'); bx(g, c, 0.49, 0, 0.7, 0.7, 0.62, w); for (const s of [-1, 1]) { bx(g, c + s * 0.32, 0.49, 0, 0.09, 0.74, 0.66, e); bx(g, c, 0.49 + s * 0.31, 0, 0.74, 0.09, 0.66, e); } bx(g, c, 0.49, 0.325, 0.42, 0.26, 0.02, WHITE); for (let i = 0; i < 6; i++) bx(g, c - 0.15 + (i % 3) * 0.15, 0.545 - Math.floor(i / 3) * 0.11, 0.34, 0.11, 0.075, 0.012, RED); });
    for (let i = 0; i < 8; i++) R.part('lv_w' + i, (g) => { g.cyl(2.6, 0.13 + i * 0.125, 0, 0.25, 0.25, 0.11, [BLUE, STEEL][i % 2], 18, { bottom: true }); g.cyl(2.6, 0.24 + i * 0.125, 0, 0.06, 0.06, 0.02, DARK, 8); });
    R.part('lv_hand', (g) => { g.cyl(0, 0, 0, 0.02, 0.1, 0.18, F('#ffd23a', { glow: 0.8 }), 10); g.cyl(0, 0.18, 0, 0.045, 0.045, 0.2, F('#ffd23a', { glow: 0.8 }), 8); });
  },
  pose(R, p, s, t) {
    const T = { x: p.fulcrumX - p.fulcrumX * Math.cos(p.angle), y: p.pivot.y + 0.04 + p.fulcrumX * Math.sin(p.angle), rz: -p.angle }; R.set('lv_ful', { x: p.fulcrumX }); R.set('lv_beam', T); for (let i = 0; i < 8; i++) R.set('lv_w' + i, i < p.weights ? T : { off: 1 });
    R.set('lv_hand', { x: p.fulcrumX, y: 0.22 + Math.sin(t * 3) * 0.03, z: 0.62, rx: 0, s: 0.9 });
  },
  view: { cam: [0.5, 2.15, 6.3], look: [0, 0.72, 0], fov: 52 },
};

// ===================== גלגלי שיניים =====================
const GY = 2.12;
function gearGeo(g, n, mt, dk) {
  const r = L.pitchR(n), pts = L.gearOutline(n, 2), N = pts.length, z0 = -0.07, z1 = 0.07, rim = r * 0.86 - 0.02, web = r * 0.36 + 0.03;
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[(i + 1) % N], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy); if (len < 1e-5) continue; const ka = rim / Math.hypot(...a), kb = rim / Math.hypot(...b), A = [a[0] * ka, a[1] * ka], B = [b[0] * kb, b[1] * kb];
    g.quad([A[0], A[1], z1], [a[0], a[1], z1], [b[0], b[1], z1], [B[0], B[1], z1], [0, 0, 1], mt, [A, a, b, B]);
    g.quad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1], [dy / len, -dx / len, 0], dk, [[0, 0], [len, 0], [len, 0.14], [0, 0.14]], 0.85);
  }
  disc(g, 0, 0, 0.0, web * 0.8, rim + 0.005, 0.05, dk, 28); disc(g, 0, 0, 0.01, 0, web, 0.14, mt, 20); disc(g, 0, 0, 0.03, 0, 0.075, 0.18, CHROME, 12);
  const k = r > 0.55 ? 5 : 3; for (let i = 0; i < k; i++) { const a = (i / k) * TAU + 0.3, q = (web + rim) / 2, R1 = (rim - web) * 0.36; disc(g, Math.cos(a) * q, Math.sin(a) * q, 0.022, 0, R1, 0.012, F('#dff1f6'), 14); }
  prism(g, [[rim * 0.98 - 0.16 * r - 0.05, -0.07 - r * 0.03], [rim + 0.0, 0], [rim * 0.98 - 0.16 * r - 0.05, 0.07 + r * 0.03]], 0.05, 0.085, LIT); // חץ לבן: רואים כמה הסתובב
}
const gears = {
  fixed(g) { base(g, 9.2, 0.8, 0.3, 'gears'); board(g, 9, 0.3, 4, -0.28, 'gears', PL('#cfeaf2')); for (const q of L.GEARS) { disc(g, q.x, q.y + GY, -0.12, 0, 0.12, 0.2, STEEL, 12); hoop(g, q.x, q.y + GY, -0.235, q.r * 1.12, 0.012, PL('#8fc6d8'), 28, 'xy', 0, TAU, 3); } const y = L.GEARS[0]; bx(g, y.x - 0.05, 0.62, -0.02, 0.62, 0.42, 0.36, X.tealF, 0.04); g.box(y.x - 0.05, 0.84, -0.02, 0.2, 0.08, 0.2, DARK); },
  parts(R) { L.GEARS.forEach((q, i) => R.part('g' + i, (g) => { const c = ['#ffc71f', '#4f93e6', '#4cbf7a', '#fff6e0', '#a878d8', '#e8543f'][i], d = ['#e0a200', '#3a78c4', '#36a062', '#e2d3b2', '#8a5fb8', '#c43c2a'][i]; gearGeo(g, q.n, PL(c), PL(d)); if (i === 0) { g.rod([q.r * 0.62, 0, 0.06], [q.r * 0.62, 0, 0.34], 0.035, CHROME, 8); g.rod([q.r * 0.62, 0, 0.18], [q.r * 0.62, 0, 0.36], 0.06, RED, 10); } })); R.part('g_lamp', (g) => disc(g, 0, 0, 0, 0, 0.07, 0.04, F('#7dffa0'), 14)); R.part('g_halo', (g) => halo(g, 0.45, F('#ffd76a')), 'add'); },
  pose(R, p, s, t) { L.GEARS.forEach((q, i) => R.set('g' + i, { x: q.x, y: q.y + GY, rz: p.angles[i] })); const y = L.GEARS[0]; R.set('g_lamp', { x: y.x - 0.05, y: 0.62, z: 0.18, glow: p.motor ? 1 : 0, tint: p.motor ? '#ffffff' : '#7a8a84' }); const r = L.GEARS[5]; R.set('g_halo', p.motor || s.a !== s.to ? { x: r.x, y: r.y + GY, z: 0.12, s: 1.5 + Math.sin(t * 6) * 0.1 } : { off: 1 }); },
  view: { cam: [0.4, 2.3, 7.0], look: [0, 1.72, 0], fov: 52 },
};

// ===================== חשמל =====================
const EY = { top: 2.42, bot: 1.0, bulb: 1.55 }, EX = { bat: -2.15, fuse: -1.55, sw: -1.02, short: -0.6, buzz: -0.2, b: [0.5, 1.3, 2.1] }, EZ = -0.02;
const loops = { series: [[[EX.bat, 1.95], [EX.bat, EY.top], [0.16, EY.top], [0.16, EY.bulb], [2.42, EY.bulb], [2.42, EY.bot], [EX.bat, EY.bot], [EX.bat, 1.3]]], parallel: EX.b.map((x) => [[EX.bat, 1.95], [EX.bat, EY.top], [x, EY.top], [x, EY.bot], [EX.bat, EY.bot], [EX.bat, 1.3]]) };
const len = (P) => P.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - P[i][0], p[1] - P[i][1]), 0), along = (P, d) => { for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (d <= l || i === P.length - 1) { const k = cl(d / l); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k]; } d -= l; } return P[0]; };
const wire = (g, P, mt = COPPER, r = 0.03) => { for (let i = 1; i < P.length; i++) g.rod([P[i - 1][0], P[i - 1][1], EZ], [P[i][0], P[i][1], EZ], r, mt, 6); for (const p of P) g.ball(p[0], p[1], EZ, r * 1.15, r * 1.15, r * 1.15, mt, 8, 5); };
const electric = {
  fixed(g) {
    base(g, 5.2, 1.2, 0.68, 'electric'); board(g, 5.1, 0.68, 2.75, -0.16, 'electric', PL('#fff4cc'));
    wire(g, [[EX.bat, 1.95], [EX.bat, EY.top], [EX.fuse - 0.16, EY.top]]); wire(g, [[EX.fuse + 0.16, EY.top], [EX.sw - 0.16, EY.top]]); wire(g, [[EX.sw + 0.16, EY.top], [0.16, EY.top]]); wire(g, [[EX.bat, 1.3], [EX.bat, EY.bot], [0.4, EY.bot]]);
    // סוללה, נתיך, מתג, זמזם
    g.at(g.ox, g.oz, g.yaw); g.cyl(EX.bat, 1.28, 0.06, 0.19, 0.19, 0.5, RED, 20, { bottom: true }); g.cyl(EX.bat, 1.78, 0.06, 0.19, 0.19, 0.12, GOLD, 20); g.cyl(EX.bat, 1.9, 0.06, 0.07, 0.07, 0.07, CHROME, 12); bx(g, EX.bat, 1.84, 0.26, 0.12, 0.03, 0.02, WHITE); bx(g, EX.bat, 1.84, 0.26, 0.03, 0.12, 0.02, WHITE); bx(g, EX.bat, 1.42, 0.255, 0.12, 0.03, 0.02, WHITE);
    bx(g, EX.fuse, EY.top, -0.06, 0.42, 0.24, 0.1, DARK, 0.02); bx(g, EX.sw, EY.top, -0.06, 0.42, 0.24, 0.1, DARK, 0.02); for (const s of [-1, 1]) { bx(g, EX.fuse + s * 0.15, EY.top, 0.02, 0.07, 0.12, 0.1, CHROME); bx(g, EX.sw + s * 0.15, EY.top, 0.02, 0.07, 0.12, 0.1, CHROME); }
    wire(g, [[EX.buzz, EY.top], [EX.buzz, 1.92]], COPPER, 0.02); wire(g, [[EX.buzz, 1.5], [EX.buzz, EY.bot]], COPPER, 0.02);
    for (const x of EX.b) { bx(g, x, EY.bulb, -0.05, 0.4, 0.1, 0.12, DARK, 0.02); }
    for (const [x, c] of [[-1.6, RED], [-0.8, YEL], [0, BLUE], [0.8, GREEN], [1.6, F('#a878d8')]]) { g.cyl(x, 0.68, 0.42, 0.11, 0.1, 0.06, c, 16); }
  },
  parts(R) {
    R.part('e_ser', (g) => { wire(g, loops.series[0].slice(2, 6)); wire(g, [[0.4, EY.bot], [2.42, EY.bot]]); }); R.part('e_par', (g) => { for (const x of EX.b) wire(g, [[x, EY.top], [x, EY.bot]]); wire(g, [[0.16, EY.top], [2.1, EY.top]]); wire(g, [[0.4, EY.bot], [2.1, EY.bot]]); });
    R.part('e_fuse', (g) => { g.rod([-0.14, 0, 0], [0.14, 0, 0], 0.045, F('#dff6ff', { gloss: 0.8 }), 10); g.rod([-0.1, 0, 0.05], [0.1, 0, 0.05], 0.012, HOT, 5); }); R.part('e_fuseX', (g) => { for (const s of [-1, 1]) g.rod([-0.12, -0.12 * s, 0.08], [0.12, 0.12 * s, 0.08], 0.03, F('#ff3b2a', { glow: 1 }), 6); });
    R.part('e_main', (g) => { bx(g, 0.15, 0, 0, 0.34, 0.05, 0.04, CHROME); g.rod([0.24, 0, 0], [0.24, 0, 0.16], 0.035, RED, 8); }); R.part('e_short', (g) => { wire(g, [[0, EY.top], [0, EY.bot]], F('#ff5a3c', { gloss: 0.4 }), 0.045); });
    for (let i = 0; i < 3; i++) { R.part('e_b' + i, (g) => { g.cyl(0, 0.02, 0, 0.075, 0.075, 0.1, CHROME, 12); g.ball(0, 0.25, 0, 0.15, 0.17, 0.15, F('#fff3b8'), 16, 12); g.rod([-0.05, 0.12, 0], [-0.03, 0.27, 0], 0.01, DARK, 4); }); R.part('e_h' + i, (g) => halo(g, 0.6, F('#d9a030')), 'add'); R.part('e_s' + i, (g) => { bx(g, 0.11, 0, 0, 0.26, 0.05, 0.05, CHROME); bx(g, 0.22, 0, 0.05, 0.07, 0.09, 0.07, BLUE, 0.01); }); }
    for (let i = 0; i < 24; i++) R.part('e_d' + i, (g) => g.ball(0, 0, 0, 0.055, 0.055, 0.055, F('#1f6cff', { glow: 0.9 }), 10, 7));
    R.part('e_buzz', (g) => { disc(g, 0, 0, 0, 0, 0.2, 0.12, YEL, 20, DARK); disc(g, 0, 0, 0.065, 0, 0.12, 0.02, DARK, 16); disc(g, 0, 0, 0.08, 0, 0.05, 0.02, GOLD, 12); }); R.part('e_ring', (g) => { for (const r of [0.28, 0.36, 0.44]) hoop(g, 0, 0, 0, r, 0.012, F('#ffb23a'), 20, 'xy', -0.6, 0.6, 3); }, 'add');
  },
  pose(R, p, s) {
    const par = p.mode === 'parallel'; R.set('e_ser', par ? { off: 1 } : {}); R.set('e_par', par ? {} : { off: 1 }); R.set('e_fuse', { x: EX.fuse, y: EY.top, z: 0.08, ...(p.fuse ? {} : { rz: 0.9, y: EY.top - 0.2 }) }); R.set('e_fuseX', p.fuse ? { off: 1 } : { x: EX.fuse, y: EY.top }); R.set('e_main', { x: EX.sw - 0.15, y: EY.top, z: 0.1, rz: p.main ? 0 : 0.85 }); R.set('e_short', p.shorted ? { x: EX.short, z: 0.03 } : { off: 1 });
    EX.b.forEach((x, i) => { const b = p.bright[i]; R.set('e_b' + i, { x, y: EY.bulb, z: 0.03, glow: b * 0.8, tint: b > 0.02 ? '#ffe07a' : '#c9c4b0' }); R.set('e_h' + i, b > 0.02 ? { x, y: EY.bulb + 0.25, z: 0.24, s: 0.6 + b * 0.4, glow: b * 0.75 - 1 } : { off: 1 }); R.set('e_s' + i, { x: x - 0.12, y: EY.bulb - 0.24, z: 0.04, rz: s.sw[i] ? 0 : 0.8 }); });
    const P = par ? loops.parallel : loops.series; for (let i = 0; i < 24; i++) { const k = i % P.length, path = P[k], l = len(path), cnt = 24 / P.length, on = s.main && s.fuse && (par ? p.bulbs[k] > 0 : p.bulbs[0] > 0), q = along(path, (((Math.floor(i / P.length) / cnt) * l + p.flow * (par ? 1.3 / 3 : 3)) % l + l) % l); R.set('e_d' + i, on ? { x: q[0], y: q[1], z: 0.05 } : { off: 1 }); }
    R.set('e_buzz', { x: EX.buzz + p.buzzShake * 1.5, y: 1.71, z: 0.02 }); R.set('e_ring', p.buzzing ? { x: EX.buzz, y: 1.71, z: 0.06, s: 1 + Math.abs(p.buzzShake) * 14 } : { off: 1 });
  },
  view: { cam: [0.2, 2.1, 5.2], look: [0, 1.35, 0], fov: 50 },
};

// ===================== מים וגלים =====================
const WN = 56, WX = -3.65, WY = 1.28, DX = L.WATER.len / WN, WA = 1.5; // הגל מוגדל פי 1.5 כדי לראות אותו ממרחק
const wheelC = { x: 2.95, y: 1.18 };
const water = {
  fixed(g, K, P) {
    base(g, 7.6, 1.4, 0.72, 'water'); const w = L.WATER.len, cx = WX + w / 2; // המכל: מסגרת, רצפת חול וחוף קטן בקצה
    bx(g, cx, 0.78, 0, w + 0.24, 0.12, 1.06, PL('#dfeef4'), 0.02); bx(g, cx, 1.18, -0.5, w + 0.16, 0.86, 0.05, F('#bfe6f5')); for (const s of [-1, 1]) for (const z of [-0.5, 0.5]) bx(g, cx + s * (w / 2 + 0.08), 1.2, z, 0.07, 0.92, 0.07, STEEL); for (const z of [-0.5, 0.5]) bx(g, cx, 1.65, z, w + 0.2, 0.05, 0.07, STEEL); bx(g, cx, 0.86, 0.5, w + 0.2, 0.05, 0.07, STEEL);
    g.quad([WX + w - 0.7, 0.86, 0.46], [WX + w, 0.86, 0.46], [WX + w, 1.42, -0.46], [WX + w - 0.7, 0.86, -0.46], [-0.6, 0.8, 0], PL('#f0d9a4'), [[0, 0], [0.7, 0], [0.7, 0.9], [0, 0.9]]);
    // גלגל המים: מכל עליון, צינור, אגן
    bx(g, wheelC.x, 0.82, 0, 1.5, 0.2, 1, PL('#dfeef4'), 0.02); bx(g, wheelC.x, 0.925, 0, 1.36, 0.02, 0.86, F('#5cc4ef', { glow: 0.3, gloss: 0.6 })); for (const z of [-0.36, 0.36]) { g.rod([wheelC.x, wheelC.y, z], [wheelC.x - 0.3, 0.9, z], 0.03, STEEL, 6); g.rod([wheelC.x, wheelC.y, z], [wheelC.x + 0.3, 0.9, z], 0.03, STEEL, 6); }
    g.rod([3.62, 0.72, -0.3], [3.62, 2.3, -0.3], 0.06, STEEL, 10); g.rod([3.62, 2.3, -0.3], [3.62, 2.3, 0], 0.06, STEEL, 10); g.rod([3.65, 2.3, 0], [wheelC.x + 0.42, 2.3, 0], 0.06, STEEL, 10); g.cyl(wheelC.x + 0.42, 2.12, 0, 0.08, 0.06, 0.22, CHROME, 12, { bottom: true });
    g.rod([2.2, 0.8, -0.42], [2.2, 2.02, -0.42], 0.03, STEEL, 6); g.cyl(2.2, 1.98, -0.42, 0.08, 0.08, 0.07, DARK, 12); if (K) K.glass(P.x, 0.88, P.z, w + 0.1, 0.76, P.yaw);
  },
  parts(R) {
    for (let i = 0; i < WN; i++) R.part('w' + i, (g) => { g.quad([0, -1, 0.44], [1, -1, 0.44], [1, 0, 0.44], [0, 0, 0.44], [0, 0, 1], F('#1488d6', { glow: 0.12 }), [[0, 0], [1, 0], [1, 1], [0, 1]], [0.62, 0.62, 1, 1]); g.quad([0, 0, 0.44], [1, 0, 0.44], [1, 0, -0.46], [0, 0, -0.46], [0, 1, 0], F('#5cc8f2', { glow: 0.2, gloss: 0.4 }), [[0, 0], [1, 0], [1, 1], [0, 1]]); g.quad([0, -0.045, 0.446], [1, -0.045, 0.446], [1, 0.004, 0.446], [0, 0.004, 0.446], [0, 0, 1], F('#e8fbff', { glow: 0.7 }), [[0, 0], [1, 0], [1, 1], [0, 1]]); });
    R.part('w_pad', (g) => { bx(g, 0, 0.1, 0, 0.09, 0.86, 0.86, YEL, 0.02); g.rod([0, 0.5, 0], [0, 0.86, 0], 0.03, STEEL, 6); g.rod([0, 0.86, -0.42], [0, 0.86, 0.42], 0.035, RED, 8); });
    R.part('w_cork', (g) => { g.cyl(0, -0.08, 0, 0.13, 0.13, 0.17, F('#e2a05a'), 16, { bottom: true }); g.rod([0, 0.09, 0], [0, 0.46, 0], 0.012, DARK, 5); prism(g, [[0.01, 0.28], [0.24, 0.36], [0.01, 0.45]], -0.008, 0.008, RED); });
    R.part('w_wheel', (g) => { for (const z of [-0.26, 0.26]) { hoop(g, 0, 0, z, 0.5, 0.03, OAK, 20, 'xy'); hoop(g, 0, 0, z, 0.2, 0.025, OAKD, 14, 'xy'); } for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, c = Math.cos(a), s = Math.sin(a); g.quad([c * 0.2, s * 0.2, 0.27], [c * 0.55, s * 0.55, 0.27], [c * 0.55, s * 0.55, -0.27], [c * 0.2, s * 0.2, -0.27], [-s, c, 0], i ? OAK : RED, [[0, 0], [0.35, 0], [0.35, 0.5], [0, 0.5]]); g.quad([c * 0.55, s * 0.55, 0.27], [c * 0.2, s * 0.2, 0.27], [c * 0.2, s * 0.2, -0.27], [c * 0.55, s * 0.55, -0.27], [s, -c, 0], i ? OAKD : RED, [[0, 0], [0.35, 0], [0.35, 0.5], [0, 0.5]]); } g.rod([0, 0, -0.4], [0, 0, 0.4], 0.05, CHROME, 10); });
    R.part('w_jet', (g) => g.cyl(0, -1, 0, 0.05, 0.07, 1, F('#7fd8f7', { glow: 0.6 }), 10)); for (let i = 0; i < 6; i++) R.part('w_dr' + i, (g) => g.ball(0, 0, 0, 0.045, 0.06, 0.045, F('#c8f3ff', { glow: 0.8 }), 8, 6));
    R.part('w_tap', (g) => { for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; g.rod([0, 0, 0], [Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0], 0.025, RED, 6); } disc(g, 0, 0, 0, 0, 0.06, 0.08, RED, 12); });
    R.part('w_lamp', (g) => g.ball(0, 0, 0, 0.13, 0.15, 0.13, F('#fff3b8'), 14, 10)); R.part('w_halo', (g) => halo(g, 0.55, F('#d9a030')), 'add');
  },
  pose(R, p, s, t) {
    const y = p.surface; for (let i = 0; i < WN; i++) { const a = y[i] * WA, b = y[i + 1] * WA; R.set('w' + i, { x: WX + i * DX, y: WY + a, sx: DX, sy: WY + a - 0.86, k: (b - a) / DX }); }
    R.set('w_pad', { x: WX + 0.05, y: WY + p.paddle * WA }); R.set('w_cork', p.cork ? { x: WX + p.cork.x, y: WY + p.cork.y * WA + 0.02, z: 0.2, s: 1.35, rz: Math.sin(t * 2.2) * 0.12 } : { off: 1 });
    R.set('w_wheel', { x: wheelC.x, y: wheelC.y + 0.42, rz: -p.wheel }); const v = p.valve; R.set('w_jet', v ? { x: wheelC.x + 0.42, y: 2.12, sx: 0.5 + v * 0.35, sz: 0.5 + v * 0.35, sy: 0.42 } : { off: 1 });
    for (let i = 0; i < 6; i++) { const k = (t * 1.3 + i / 6) % 1; R.set('w_dr' + i, v ? { x: wheelC.x + 0.5 + Math.sin(i * 2.4) * 0.12, y: 1.66 - k * k * 0.7, z: Math.cos(i * 1.7) * 0.2, s: 0.7 + v * 0.2 } : { off: 1 }); }
    R.set('w_tap', { x: 3.62, y: 1.5, z: -0.2, rz: (v * PI) / 2 }); R.set('w_lamp', { x: 2.2, y: 2.18, z: -0.42, glow: p.lamp, tint: p.lamp > 0.03 ? '#ffffff' : '#c9c4b0' }); R.set('w_halo', p.lamp > 0.03 ? { x: 2.2, y: 2.18, z: -0.2, glow: p.lamp - 1, s: 0.6 + p.lamp * 0.7 } : { off: 1 });
  },
  view: { cam: [0.2, 2.35, 6.2], look: [0, 1.02, 0], fov: 54 },
};

// ===================== גשרים =====================
const BY = 1.32, BXS = { beam: -3.2, arch: 0, suspension: 3.2 }, BW = 0.62, BN = 12, BD = L.BRIDGE.L / BN, half = L.BRIDGE.L / 2;
const BC = { beam: '#ffc71f', arch: '#4f93e6', suspension: '#e8543f' };
const archY = (u) => -L.BRIDGE.rise * 0.92 * (2 * u - 1) ** 2, cabY = (u) => 0.12 + 0.78 * (2 * u - 1) ** 2;
const bridges = {
  fixed(g) {
    base(g, 9.6, 1.8, 0.66, 'bridges'); board(g, 9.5, 0.66, 2.15, -0.84, 'bridges', PL('#dff0fa')); // רקע: שמיים, גבעות ומים
    for (const id of L.BRIDGE.ids) { const x = BXS[id]; bx(g, x, 0.68, 0, 2.5, 0.05, 1.3, F('#5cc4ef', { gloss: 0.6, glow: 0.2 })); for (const s of [-1, 1]) { if (id === 'arch' && s > 0) continue; pier(g, x + s * (half + 0.2)); } for (let i = 0; i < 3; i++) g.ball(x - 0.9 + i * 0.9, 0.8, -0.82, 0.62, 0.45 + (i % 2) * 0.18, 0.05, PL(i % 2 ? '#a9d59a' : '#bfe2ac'), 14, 8); }
    const sx = BXS.suspension; for (const s of [-1, 1]) for (const z of [-0.33, 0.33]) { bx(g, sx + s * (half + 0.02), 1.62, z, 0.1, 1.5, 0.1, RED, 0.01); g.rod([sx + s * (half + 0.02), 2.34, z], [sx + s * (half + 0.36), 1.36, z], 0.018, DARK, 5); } for (const s of [-1, 1]) bx(g, sx + s * (half + 0.02), 2.28, 0, 0.1, 0.09, 0.76, RED);
  },
  parts(R) {
    R.part('b_wall', (g) => pier(g, 0, true));
    for (const id of L.BRIDGE.ids) {
      const c = PL(BC[id]), t = id[0]; for (let i = 0; i < BN; i++) R.part('b_' + t + i, (g) => { const h = id === 'beam' ? 0.11 : 0.07; g.box(0.5, -h, 0, 1, h, BW, c, { bottom: true, ao: 0.95, top: PL('#6f7d84') }); if (i % 2) g.box(0.5, 0, 0, 0.5, 0.006, 0.05, WHITE); for (const z of [-1, 1]) g.box(0.5, 0, z * (BW / 2 - 0.02), 1, 0.04, 0.03, WHITE); });
      R.part('b_t' + t, (g) => { bx(g, -0.05, 0.13, 0, 0.44, 0.06, 0.26, DARK); bx(g, 0.18, 0.24, 0, 0.17, 0.22, 0.27, GREEN, 0.03); bx(g, 0.225, 0.275, 0, 0.1, 0.09, 0.275, F('#d5f2fb', { gloss: 0.8 })); for (const x of [-0.17, 0.17]) for (const z of [-0.13, 0.13]) disc(g, x, 0.07, z, 0, 0.07, 0.05, F('#2c3338'), 12); });
      for (let i = 0; i < 11; i++) R.part('b_l' + t + i, (g) => bx(g, 0, 0, 0, 0.14, 0.085, 0.2, [YEL, F('#ff934a')][i % 2], 0.012));
      for (const s of [0, 1]) R.part('b_f' + t + s, (g) => { bx(g, 0.24, 0, 0, 0.48, 0.05, 0.05, F('#ff4a30', { glow: 0.8 })); prism(g, [[0.44, -0.11], [0.66, 0], [0.44, 0.11]], -0.03, 0.03, F('#ff4a30', { glow: 0.8 })); });
    }
    for (let i = 0; i < 9; i++) R.part('b_v' + i, (g) => { bx(g, 0, 0, 0, 0.31, 0.16, BW - 0.06, i % 2 ? PL('#7fb2ee') : PL('#a9ccf5'), 0.02); }); for (let i = 0; i < 4; i++) R.part('b_c' + i, (g) => bx(g, 0, 0, 0, 0.09, 1, BW - 0.14, PL('#7fb2ee')));
    for (let i = 0; i < BN; i++) R.part('b_m' + i, (g) => { for (const z of [-0.33, 0.33]) bx(g, 0.5, 0, z, 1.05, 0.035, 0.035, DARK); }); for (let i = 1; i < BN; i++) R.part('b_h' + i, (g) => { for (const z of [-0.33, 0.33]) g.box(0, 0, z, 0.016, 1, 0.016, DARK, { noTop: true }); });
  },
  pose(R, p, s, t) {
    for (const id of L.BRIDGE.ids) {
      const q = p[id], k = id[0], x0 = BXS[id] - half, dy = (i) => q.deck[i] * 1; for (let i = 0; i < BN; i++) R.set('b_' + k + i, { x: x0 + i * BD, y: BY + dy(i), sx: BD, k: (dy(i + 1) - dy(i)) / BD });
      const f = (q.truckX / L.BRIDGE.L) * BN, j = Math.min(BN - 1, Math.floor(f)), ty = BY + dy(j) + (dy(j + 1) - dy(j)) * (f - j), sl = Math.atan((dy(j + 1) - dy(j)) / BD), off = q.gone ? { off: 1 } : null; R.set('b_t' + k, off || { x: x0 + q.truckX, y: ty, z: 0, rz: sl });
      for (let i = 0; i < 11; i++) R.set('b_l' + k + i, off || i >= q.load ? { off: 1 } : { x: x0 + q.truckX - 0.19 + (i % 2) * 0.15, y: ty + 0.205 + Math.floor(i / 2) * 0.088, rz: sl });
      const h = Math.max(q.H, id === 'beam' ? q.R1 : 0), a = q.load && !q.fall ? 0.35 + Math.min(1, h / 9) * 0.75 : 0; for (const s2 of [0, 1]) { const d = s2 ? 1 : -1; R.set('b_f' + k + s2, !a ? { off: 1 } : id === 'beam' ? { x: BXS[id] + d * (half + 0.12), y: BY + 0.75, z: 0.42, rz: -PI / 2, s: a * 0.8 } : id === 'arch' ? { x: BXS[id] + d * (half - 0.02), y: BY - 0.4, z: 0.42, rz: s2 ? -0.35 : PI + 0.35, s: a } : { x: BXS[id] + d * (half + 0.02), y: BY + 0.98, z: 0.42, rz: s2 ? PI : 0, s: a }); }
    }
    const A = p.arch, xa = BXS.arch, w = A.spread ? 0.22 : 0; R.set('b_wall', { x: xa + half + 0.2 + w }); for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9, x = xa - half + u * L.BRIDGE.L, dk = -((A.deck[Math.round(u * 12)]) || 0), fall = A.fall * (0.55 + 0.35 * Math.sin(i * 2.1)), sl = Math.atan((-L.BRIDGE.rise * 0.92 * 4 * (2 * u - 1)) / L.BRIDGE.L); R.set('b_v' + i, { x: x + (A.spread ? (u - 0.5) * 0.2 : 0), y: Math.max(0.78, BY - 0.16 + archY(u) - Math.min(dk, 0.05) - fall), rz: sl + A.fall * Math.sin(i * 4.3) * 1.2 }); }
    [0.09, 0.24, 0.76, 0.91].forEach((u, i) => { const top = BY - 0.07, y = BY - 0.1 + archY(u); R.set('b_c' + i, A.fall > 0.05 ? { off: 1 } : { x: xa - half + u * L.BRIDGE.L, y: (top + y) / 2, sy: Math.max(0.02, top - y) }); });
    const Q = p.suspension, xs = BXS.suspension - half, cy = (i) => BY + cabY(i / BN) + (Q.deck[i]) * 0.92; for (let i = 0; i < BN; i++) R.set('b_m' + i, { x: xs + i * BD, y: cy(i), sx: BD, k: (cy(i + 1) - cy(i)) / BD }); for (let i = 1; i < BN; i++) R.set('b_h' + i, { x: xs + i * BD, y: BY + Q.deck[i], sy: cy(i) - BY - Q.deck[i] }); void t; void s;
  },
  view: { cam: [0.3, 2.5, 7.4], look: [0, 1.1, 0], fov: 52 },
};
function pier(g, x, loose) { const st = m('stone', loose ? '#f0c89a' : '#e6dcc6'); g.box(x, 0.66, 0, 0.38, 0.66, 0.84, st); bx(g, x, 1.3, 0, 0.44, 0.06, 0.9, PL('#f7f2e6'), 0.01); }

// ===================== מנוע =====================
const EC = { x: -0.25, y: 0.92 }, ER = L.ENGINE.r, BORE = 0.46, HEAD = EC.y + ER + L.ENGINE.l + 0.44;
const engine = {
  fixed(g) {
    base(g, 3.8, 1.6, 0.34, 'engine'); board(g, 3.6, 0.34, 3.12, -0.5, 'engine', PL('#e4eef2'));
    const x = EC.x, r = PL('#ee6a55'), rd = PL('#c94f3c'); // גוש המנוע חתוך: רואים פנימה
    for (const s of [-1, 1]) { bx(g, x + s * (BORE + 0.14), (HEAD + 1.56) / 2, -0.14, 0.24, HEAD - 1.56, 0.56, r, 0.02); bx(g, x + s * (BORE + 0.02), (HEAD + 1.56) / 2, 0.142, 0.05, HEAD - 1.56, 0.01, CHROME); for (let i = 0; i < 5; i++) bx(g, x + s * (BORE + 0.33), 1.75 + i * 0.2, -0.14, 0.16, 0.06, 0.5, rd); }
    bx(g, x, (HEAD + 1.56) / 2, -0.4, BORE * 2 + 0.3, HEAD - 1.56, 0.06, PL('#b9c4ca')); // הקיר האחורי של הצילינדר
    hoop(g, x, EC.y, -0.14, 0.62, 0.11, r, 30, 'xy', PI * 0.68, PI * 2.32, 8); bx(g, x, 0.4, -0.14, 1.5, 0.14, 0.7, rd, 0.03);
    for (const s of [-1, 1]) { bx(g, x + s * 0.6, HEAD + 0.12, -0.14, 0.42, 0.3, 0.56, r, 0.03); } bx(g, x, HEAD + 0.13, -0.14, 0.16, 0.3, 0.56, r); g.cyl(x, HEAD + 0.12, 0.08, 0.05, 0.05, 0.3, WHITE, 10); g.cyl(x, HEAD - 0.08, 0.08, 0.035, 0.05, 0.2, CHROME, 8); // המצת
    for (const e of [-0.2, 0.2]) g.rod([x, EC.y + e, -0.24], [x + 1.42, EC.y + 0.14 + e, -0.24], 0.022, DARK, 5); // רצועה אל גלגל התנופה
    // צינורות: כחול נכנס, אפור יוצא
    const pipe = (s, c) => { g.rod([x + s * 0.42, HEAD + 0.12, 0.02], [x + s * 1.25, HEAD + 0.28, 0.02], 0.13, c, 12); g.rod([x + s * 1.25, HEAD + 0.28, 0.02], [x + s * 1.42, HEAD + 0.28, 0.02], 0.17, c, 12); }; pipe(-1, BLUE); pipe(1, PL('#9aa6ad'));
  },
  parts(R) {
    R.part('n_gas', (g) => { bx(g, 0, 0.5, 0, BORE * 2 - 0.06, 1, 0.3, F('#ffffff', { glow: 0.6 })); });
    R.part('n_pis', (g) => { bx(g, 0, 0.06, 0, BORE * 2 - 0.06, 0.44, 0.42, CHROME, 0.02); for (const y of [0.2, 0.12, 0.04]) bx(g, 0, y, 0, BORE * 2 - 0.05, 0.025, 0.43, DARK); disc(g, 0, 0, 0.22, 0, 0.09, 0.04, GOLD, 14); });
    R.part('n_rod', (g) => { bx(g, 0, L.ENGINE.l / 2, 0, 0.13, L.ENGINE.l - 0.18, 0.1, YEL, 0.02); disc(g, 0, 0, 0, 0.07, 0.16, 0.12, YEL, 18); disc(g, 0, L.ENGINE.l, 0, 0.05, 0.12, 0.12, YEL, 16); });
    R.part('n_crank', (g) => { prism(g, [[-0.15, -0.42], [0.15, -0.42], [0.3, -0.2], [0.12, 0.44], [-0.12, 0.44], [-0.3, -0.2]], -0.06, 0.04, PL('#6f8fa0')); disc(g, 0, 0, 0.02, 0, 0.13, 0.2, CHROME, 18); disc(g, 0, ER, 0.05, 0, 0.09, 0.22, CHROME, 14); disc(g, 0, 0, -0.24, 0, 0.2, 0.08, GOLD, 18); });
    R.part('n_fly', (g) => { disc(g, 0, 0, 0, 0.52, 0.66, 0.1, PL('#5f7f90'), 36); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + PI / 2; g.rod([0, 0, 0], [Math.cos(a) * 0.54, Math.sin(a) * 0.54, 0], 0.04, PL('#5f7f90'), 6); } disc(g, 0, 0.59, 0.056, 0, 0.055, 0.012, LIT, 12); disc(g, 0, 0, 0, 0, 0.14, 0.14, CHROME, 16); disc(g, 0, 0, -0.34, 0, 0.2, 0.08, GOLD, 18); g.rod([0, 0, 0], [0, 0, -0.36], 0.05, CHROME, 8); });
    for (const k of ['i', 'e']) { R.part('n_v' + k, (g) => { prism(g, [[-0.15, 0], [0.15, 0], [0.03, 0.09], [-0.03, 0.09]], -0.1, 0.1, k === 'i' ? BLUE : PL('#9aa6ad')); g.rod([0, 0.05, 0], [0, 0.52, 0], 0.025, CHROME, 8); bx(g, 0, 0.52, 0, 0.16, 0.03, 0.12, DARK); }); R.part('n_c' + k, (g) => { disc(g, 0, 0, 0, 0, 0.11, 0.14, GOLD, 18); prism(g, [[-0.1, 0], [0, -0.21], [0.1, 0]], -0.07, 0.07, GOLD); disc(g, 0, 0, 0.08, 0, 0.04, 0.03, DARK, 10); }); }
    R.part('n_spark', (g) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, b = 0.3; prism(g, [[Math.cos(a - b) * 0.08, Math.sin(a - b) * 0.08], [Math.cos(a) * (i % 2 ? 0.2 : 0.34), Math.sin(a) * (i % 2 ? 0.2 : 0.34)], [Math.cos(a + b) * 0.08, Math.sin(a + b) * 0.08]], -0.02, 0.02, F('#fff6b0', { glow: 1 }), null, [0, 0]); } }); R.part('n_flash', (g) => halo(g, 1.1, F('#ffb040')), 'add');
    for (let i = 0; i < 6; i++) R.part('n_p' + i, (g) => g.ball(0, 0, 0, 0.12, 0.12, 0.12, F('#ffffff', { glow: 0.35 }), 10, 8));
  },
  pose(R, p, s, t) {
    const x = EC.x, y = EC.y, py = y + p.piston.y, top = py + 0.28; R.set('n_gas', { x, y: top, z: -0.2, sy: Math.max(0.02, HEAD - top), tint: p.gas, glow: p.glow * 0.4 }); R.set('n_pis', { x, y: py, z: -0.13 });
    const cx = x + p.crankPin.x, cy = y + p.crankPin.y; R.set('n_rod', { x: cx, y: cy, z: 0.12, rz: Math.atan2(cx - x, py - cy) }); R.set('n_crank', { x, y, z: 0.0, rz: -p.crank }); R.set('n_fly', { x: x + 1.42, y: y + 0.14, z: 0.1, rz: -p.crank });
    for (const [k, l, sx, ph] of [['i', p.intake, -0.3, 0], ['e', p.exhaust, 0.3, 0]]) { R.set('n_v' + k, { x: x + sx * 0.86, y: HEAD - 0.03 - l * 0.13, z: 0 }); R.set('n_c' + k, { x: x + sx * 0.86, y: HEAD + 0.63 - 0.0, z: 0, rz: -(p.cam - (k === 'i' ? PI / 4 : (7 * PI) / 4)) + ph }); }
    R.set('n_spark', p.spark ? { x, y: HEAD - 0.2, z: 0.16, s: 1 + Math.sin(t * 40) * 0.15, rz: t * 3 } : { off: 1 }); R.set('n_flash', p.glow > 0.05 ? { x, y: HEAD - 0.3, z: 0.2, glow: p.glow - 1, s: 0.8 + p.glow * 0.4 } : { off: 1 });
    const inn = p.stroke === 0, out = p.stroke === 3; for (let i = 0; i < 6; i++) { const k = (((p.crank % PI) / PI) * 1.6 + i / 6) % 1; R.set('n_p' + i, inn ? { x: x - 1.5 + k * 1.25, y: HEAD + 0.28 - k * 0.22 - (k > 0.85 ? (k - 0.85) * 2 : 0), z: 0.17, s: 0.55, tint: '#6fc4ff' } : out ? { x: x + 1.42 + k * 0.6, y: HEAD + 0.28 + k * 0.5, z: 0.1, s: 0.6 + k, tint: '#a9b2b6' } : { off: 1 }); } void s;
  },
  view: { cam: [0.4, 2.3, 5.9], look: [0, 1.5, 0], fov: 50 },
};

// ===================== אור וצבע =====================
const LX = -1.05, LZ = -1.55, SY = [1.02, 2.62], PRX = 1.55, PRY = 1.85; // מרכז המסך, הקיר האחורי, גובה המסך; לוח המנסרה
const NB = 7, light = {
  fixed(g) {
    const n = PL('#3a3f6e'), nn = PL('#2c3058'), w = 5.6, d = 3.6; g.flat(-w / 2, -d / 2, w / 2, d / 2, 0.02, m('carpet', '#4a4f88'), true); bx(g, 0, 1.55, -d / 2 + 0.06, w, 3.1, 0.12, n); for (const s of [-1, 1]) { bx(g, s * (w / 2 - 0.05), 1.55, -0.45, 0.1, 3.1, d - 0.9, nn); bx(g, s * (w / 2 - 0.05), 1.55, d / 2 - 0.94, 0.2, 3.1, 0.14, PL('#9a7fe0'), 0.02); }
    bx(g, 0, 3.12, -0.4, w + 0.1, 0.14, d - 0.8, nn); bx(g, 0, 3.0, d / 2 - 0.85, w + 0.1, 0.42, 0.14, PL('#9a7fe0'), 0.03); ['#ff5a4a', '#ff9d3a', '#ffe23a', '#4cd06a', '#4a90ff', '#a35ae8'].forEach((c, i) => bx(g, -2.0 + i * 0.8, 3.0, d / 2 - 0.77, 0.5, 0.14, 0.03, F(c, { glow: 0.85 }), 0.01));
    bx(g, LX, (SY[0] + SY[1]) / 2, LZ - 0.12, 3.16, SY[1] - SY[0] + 0.16, 0.06, PL('#8d92c8')); bx(g, PRX, PRY, LZ - 0.12, 1.96, 1.76, 0.06, PL('#8d92c8')); bx(g, PRX, PRY, LZ - 0.08, 1.8, 1.6, 0.04, F('#20243f'));
    g.cyl(LX, 0.02, LZ + 1, 0.16, 0.16, 0.05, DARK, 14); g.cyl(LX, 0.07, LZ + 1, 0.1, 0.1, 2.3, WHITE, 14); // העמוד שמטיל צל
    for (const l of L.LIGHT.lamps) { const x = LX + l.x; bx(g, x, 0.5, LZ + 3 - 0.16, 0.12, 0.96, 0.12, DARK); g.box(x, 0.02, LZ + 3 - 0.16, 0.36, 0.05, 0.36, DARK); }
    bx(g, PRX + 0.62, PRY - 0.12, LZ - 0.03, 0.1, 1.2, 0.05, F('#f4f6ff', { glow: 0.25 })); // פס לבן שעליו נופלים צבעי המנסרה
  },
  parts(R) {
    for (let i = 0; i < NB; i++) R.part('l_b' + i, (g) => bx(g, 0.5, 0, 0, 1, SY[1] - SY[0], 0.03, F('#ffffff'), 0));
    for (const l of L.LIGHT.lamps) { const c = { red: '#ff4a3a', green: '#45e06a', blue: '#4a78ff' }[l.id]; R.part('l_' + l.id, (g) => { g.rod([0, 0, 0.2], [0, 0, -0.16], 0.15, PL('#d8dcf4'), 16); disc(g, 0, 0, 0.2, 0, 0.15, 0.02, PL('#b9bee6'), 16); }); R.part('l_e' + l.id, (g) => { disc(g, 0, 0, 0, 0, 0.135, 0.03, F(c), 18); g.rod([0, 0, 0], [0, 0, 0.03], 0.13, F(c), 16); }); R.part('l_r' + l.id, (g) => { const mt = F(c); beam(g, [0, 0, 0], [0, 0, -2.75], 0.13, 1.4, [1, 0, 0], mt, 0.34, 0.1); beam(g, [0, 0, 0], [0, 0, -2.75], 0.13, 0.75, [0, 1, 0], mt, 0.3, 0.08); }, 'add'); R.part('l_t' + l.id, (g) => disc(g, 0, 0, 0, 0, 0.09, 0.03, F(c), 14)); }
    R.part('l_pr', (g) => prism(g, [[-0.32, -0.27], [0.32, -0.27], [0, 0.3]], -0.02, 0.1, F('#bfe6f5', { gloss: 0.9, glow: 0.25 }), F('#8fc9e0'))); R.part('l_w', (g) => bx(g, 0.5, 0, 0, 1, 0.035, 0.02, LIT)); L.SPECTRUM.forEach((q, i) => R.part('l_s' + i, (g) => bx(g, 0.5, 0, 0, 1, 0.04, 0.015, F(q.color, { glow: 1 })))); L.SPECTRUM.forEach((q, i) => R.part('l_q' + i, (g) => bx(g, 0, 0, 0, 0.13, 0.085, 0.02, F(q.color, { glow: 1 })))); R.part('l_ph', (g) => halo(g, 0.8, F('#a8c8ff')), 'add');
  },
  pose(R, p, s) {
    const any = s.red || s.green || s.blue; for (let i = 0; i < NB; i++) { const b = p.bands[i]; R.set('l_b' + i, b ? { x: LX + b.x0, y: (SY[0] + SY[1]) / 2, z: LZ - 0.06, sx: b.x1 - b.x0, tint: any ? (b.color === '#000000' ? '#14162a' : b.color) : '#6f74a4', glow: any ? 0.72 : 0 } : { off: 1 }); }
    for (const l of L.LIGHT.lamps) { const x = LX + l.x, a = Math.atan2(l.x, 3) * 0.0, on = s[l.id]; R.set('l_' + l.id, { x, y: 1.15, z: LZ + 2.86, ry: a, rx: 0.2 }); R.set('l_e' + l.id, { x, y: 1.183, z: LZ + 2.69, glow: on ? 1 : 0, tint: on ? '#ffffff' : '#8a8a9a' }); R.set('l_r' + l.id, on ? { x, y: 1.18, z: LZ + 2.68, rx: 0.23, ry: Math.atan2(l.x, 3) } : { off: 1 }); R.set('l_t' + l.id, { x, y: 1.15, z: LZ + 3.08, glow: on ? 1 : 0.1, tint: on ? '#ffffff' : '#9a9ab0' }); }
    const on = !!p.prism, z = LZ + 0.0; R.set('l_pr', { x: PRX - 0.25, y: PRY + 0.12, z, glow: on ? 0.3 : 0 }); R.set('l_ph', on ? { x: PRX - 0.2, y: PRY + 0.1, z: z + 0.14 } : { off: 1 }); const e0 = [PRX - 0.88, PRY - 0.12], e1 = [PRX - 0.4, PRY + 0.12]; R.set('l_w', on ? { x: e0[0], y: e0[1], z: z + 0.02, sx: Math.hypot(e1[0] - e0[0], e1[1] - e0[1]), rz: Math.atan2(e1[1] - e0[1], e1[0] - e0[0]) } : { off: 1 });
    // הזוויות לפי הסטייה האמיתית של כל צבע, ההפרש ביניהם מוגדל כדי שיראו
    const d0 = L.SPECTRUM[0].dev; L.SPECTRUM.forEach((q, i) => { const o = [PRX - 0.1, PRY + 0.12], a = -(0.02 + (q.dev - d0) * 0.17) - 0.12, l = (PRX + 0.57 - o[0]) / Math.cos(a); R.set('l_s' + i, on ? { x: o[0], y: o[1], z: z + 0.03 + i * 0.002, sx: l, rz: a } : { off: 1 }); R.set('l_q' + i, on ? { x: PRX + 0.62, y: o[1] + Math.tan(a) * (PRX + 0.57 - o[0]), z: z + 0.02 } : { off: 1 }); });
  },
  view: { cam: [0.35, 1.95, 4.9], look: [0.1, 1.45, -1.5], fov: 50 },
};

// ===================== סדנה =====================
const TY = L.BLOCK.tableY, workshop = {
  fixed(g) {
    g.box(0, TY - 0.09, 0, 6.2, 0.09, 1.7, OAK, { bev: 0.03, bottom: true }); for (const x of [-2.85, 0, 2.85]) for (const z of [-0.65, 0.65]) g.box(x, 0, z, 0.14, TY - 0.09, 0.14, PL('#5fc48a')); bx(g, 0, 0.2, 0, 5.8, 0.05, 1.3, OAKD); for (let i = 0; i < 6; i++) { bx(g, -2.3 + i * 0.92, 0.39, 0.12, 0.62, 0.32, 0.6, PL(['#f0a468', '#5cb4ea', '#f0c33c', '#ee7d6c', '#9a7fe0', '#5fc48a'][i]), 0.02); bx(g, -2.3 + i * 0.92, 0.42, 0.43, 0.24, 0.05, 0.02, WHITE); }
    board(g, 6.1, TY, 2.6, -0.8, 'workshop', PL('#e2f6e6')); for (let i = 0; i <= 10; i++) bx(g, -0.5 * 5 + i * 0.5, 1.7, -0.75, 0.012, 1.6, 0.01, PL('#b8dfc2')); for (let i = 0; i < 7; i++) bx(g, 0, 0.98 + i * 0.22, -0.75, 5.6, 0.01, 0.01, PL('#b8dfc2'));
    // קוביות משחק וכלים משני צדי המגדל
    const st = (x, z, k, n) => { for (let i = 0; i < n; i++) bx(g, x + Math.sin(i * 3 + k) * 0.03, TY + 0.1 + i * 0.2, z, 0.2, 0.2, 0.2, CUBES[(i + k) % 8], 0.02); }; st(-2.5, 0.2, 0, 4); st(-2.25, 0.35, 3, 2); st(-2.75, 0.4, 5, 1); st(2.5, 0.3, 2, 3); st(2.75, 0.1, 6, 1); g.cyl(2.2, TY, 0.45, 0.16, 0.16, 0.22, BLUE, 16); for (let i = 0; i < 4; i++) g.rod([2.2 + (i - 1.5) * 0.05, TY + 0.1, 0.45], [2.2 + (i - 1.5) * 0.09, TY + 0.46, 0.42], 0.016, CUBES[i], 5);
    bx(g, 0, TY + 0.012, 0, 0.62, 0.024, 0.62, DARK, 0.01); // המקום של הקובייה הראשונה
    for (const s of [-1, 1]) g.rod([s * 1.95, TY, -0.45], [s * 1.95, 3.0, -0.45], 0.04, STEEL, 8); g.rod([-1.95, 3.0, -0.45], [1.95, 3.0, -0.45], 0.05, STEEL, 8);
    // שני שרפרפים קטנים
    for (const x of [-1.6, 1.7]) { g.cyl(x, 0.4, 1.02, 0.2, 0.2, 0.06, CUBES[x > 0 ? 0 : 3], 16, { bottom: true }); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; g.rod([x + Math.cos(a) * 0.16, 0, 1.02 + Math.sin(a) * 0.16], [x + Math.cos(a) * 0.1, 0.4, 1.02 + Math.sin(a) * 0.1], 0.02, OAK, 5); } }
  },
  parts(R) {
    for (let i = 0; i < 9; i++) R.part('t' + i, (g) => { const B = L.BLOCK; bx(g, 0, 0, 0, B.w - 0.01, B.h - 0.008, 0.42, CUBES[i % 8], 0.02); bx(g, 0, 0, 0.212, B.w * 0.6, B.h * 0.42, 0.01, WHITE); });
    R.part('t_car', (g) => { bx(g, 0, 0, 0, 0.36, 0.12, 0.2, RED, 0.02); for (const s of [-1, 1]) disc(g, s * 0.11, 0.06, 0.12, 0, 0.05, 0.03, DARK, 10); }); R.part('t_rope', (g) => { g.box(0, -1, 0, 0.02, 1, 0.02, DARK, { noTop: true }); }); R.part('t_claw', (g) => { bx(g, 0, 0.03, 0, 0.5, 0.05, 0.16, YEL, 0.01); for (const s of [-1, 1]) bx(g, s * 0.255, -0.06, 0, 0.03, 0.2, 0.16, YEL); });
    R.part('t_com', (g) => { prism(g, [[-0.09, -0.16], [0.09, -0.16], [0, 0]], -0.02, 0.02, F('#ffffff', { glow: 0.9 })); }); R.part('t_edge', (g) => { bx(g, 0, 0, 0, L.BLOCK.w, 0.03, 0.03, F('#ffffff', { glow: 0.9 })); });
  },
  pose(R, p, s, t) {
    for (let i = 0; i < 8; i++) { const b = p.blocks[i]; R.set('t' + i, b ? { x: b.x, y: b.y + 0.02, z: 0, rz: b.rot } : { off: 1 }); }
    const G = p.ghost, sw = Math.sin(t * 2) * 0.01; R.set('t8', G ? { x: G.x + sw, y: G.y + 0.06, z: 0, tint: '#ffffff' } : { off: 1 }); const gx = G ? G.x : 0; R.set('t_car', { x: gx, y: 3.0, z: -0.45 }); const top = G ? G.y + 0.2 : 2.7; R.set('t_rope', { x: gx, y: 2.95, z: -0.3, sy: Math.max(0.05, 2.95 - top) }); R.set('t_claw', { x: gx + sw, y: top - 0.02, z: 0 });
    // מרכז הכובד של כל מה שמעל הקובייה התחתונה: חץ קטן, ירוק כשהוא מעליה ואדום כשיצא
    const up = s.xs.slice(1), c = up.length ? up.reduce((a, b) => a + b, 0) / up.length : 0, ok = Math.abs(c - s.xs[0]) <= 0.5; R.set('t_com', up.length ? { x: c * L.BLOCK.w, y: TY - 0.02, z: 0.88, tint: ok ? '#4cff88' : '#ff4a30' } : { off: 1 }); R.set('t_edge', { x: s.xs[0] * L.BLOCK.w, y: TY - 0.02, z: 0.87, tint: '#ffe58a' });
  },
  view: { cam: [0.45, 2.15, 4.9], look: [0.1, 1.42, 0], fov: 52 },
};

// ===================== כוכבי הלכת =====================
const O = D.ORRERY, TILT = 0.2, PK = 1.3, PB = [['#b9ae9f', '#9c9082', '#87796b'], ['#f7d27a', '#eec05c', '#dba53f'], ['#ffffff', '#3f92ec', '#2f80e0', '#4bb05c', '#2f80e0', '#3f92ec', '#ffffff'], ['#ffe6d4', '#e0602f', '#cc5226', '#e0602f'], ['#e8b074', '#cf8244', '#f2d3a6', '#b9683a', '#ecbf88', '#cf8244', '#f2d3a6', '#c47842'], ['#efcf7c', '#ddb657', '#f4deA0', '#cfa244', '#efcf7c'], ['#8fe0e4', '#6fd0d6', '#8fe0e4'], ['#5f86f2', '#3f68e2', '#7298fa', '#3f68e2']];
const planets = {
  y: O.y, tilt: TILT, // המודל כולו נטוי: הקצה הקרוב לכניסה גבוה, וכך רואים את העיגולים מהדלת
  fixed(g, K, P, top) {
    const c = Math.cos(TILT), s = Math.sin(TILT), T = (r, a) => [Math.cos(a) * r, O.y + Math.sin(a) * r * s, Math.sin(a) * r * c]; // כאן Z אל הכניסה
    O.orbit.forEach((r, i) => { const n = 40 + i * 6, mt = m('flat', i % 2 ? '#ffb81f' : '#f7a40a', { glow: 0.8 }); for (let k = 0; k < n; k++) g.rod(T(r, (k / n) * TAU), T(r, ((k + 1) / n) * TAU), 0.055, mt, 5); });
    g.rod([0, O.y + 1, 0], [0, top, 0], 0.07, GOLD, 10); g.ball(0, O.y + 1.5, 0, 0.22, 0.22, 0.22, GOLD, 14, 10); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.26, q = T(O.orbit[7], a); g.rod(q, [Math.cos(a) * 2, top - 0.6, Math.sin(a) * 2], 0.014, GOLD, 4); }
  },
  parts(R) {
    R.part('p_sun', (g) => { bandBall(g, O.sunR, [F('#ffd23a', { glow: 1 }), F('#ffc21f', { glow: 1 }), F('#ffdd55', { glow: 1 }), F('#ffb818', { glow: 1 }), F('#ffd23a', { glow: 1 })], 26, 20); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; for (const e of [0.35, -0.35]) if ((i + (e > 0)) % 2) g.rod([Math.cos(a) * 1.05, e, Math.sin(a) * 1.05], [Math.cos(a) * 1.5, e * 1.5, Math.sin(a) * 1.5], 0.035, HOT, 5); } });
    R.part('p_glow', (g) => halo(g, 3.4, F('#f2c96a'), 28), 'add');
    PLANETS.forEach((p, i) => {
      const r = O.size(p.km) * PK + 0.07; R.part('p' + i, (g) => { bandBall(g, r, PB[i].map((c) => F(c, { glow: 0.16, gloss: 0.3 })), 18, 14); if (i === 5) for (const [a, b, c] of [[1.25, 1.42, '#f4e0a8'], [1.45, 1.56, '#d8b878'], [1.59, 1.75, '#f0d9a0']]) { ringFlat(g, r * a, r * b, F(c, { glow: 0.3 })); } });
      R.part('p_a' + i, (g) => { g.rod([0, 0, 0], [1, 0, 0], 0.022, GOLD, 5); }); R.part('p_h' + i, (g) => hoop(g, 0, 0, 0, r + 0.28, 0.035, F('#ffffff', { glow: 1 }), 28, 'xy', 0, TAU, 5));
    });
    R.part('p_ptr', (g) => { g.cyl(0, 0, 0, 0.005, 0.16, 0.34, F('#ffffff', { glow: 1 }), 12); });
  },
  pose(R, p, s, t) {
    const c = Math.cos(TILT), sn = Math.sin(TILT); R.set('p_sun', { y: O.y, ry: t * 0.15 }); R.set('p_glow', { y: O.y, s: 1 + Math.sin(t * 1.3) * 0.03, rx: -0.12, z: 0.3 }); let sel = null;
    PLANETS.forEach((q, i) => { const a = -p.angles[i], r = O.orbit[i], x = Math.cos(a) * r, z0 = Math.sin(a) * r, y = O.y + z0 * sn, z = z0 * c, on = p.sel === i, k = on ? 1.35 : 1; R.set('p' + i, { x, y, z, rx: -0.3, ry: t * 0.6, s: k, glow: on ? 0.25 : 0 }); R.set('p_a' + i, { x: 0, y: O.y, z: 0, sx: r, ry: -Math.atan2(z, x), rz: Math.atan2(y - O.y, Math.hypot(x, z)) }); R.set('p_h' + i, on ? { x, y, z, s: 1.2 + Math.sin(t * 4) * 0.06, rx: -0.35 } : { off: 1 }); if (on) sel = { x, y: y + O.size(q.km) * PK * k + 0.35 + Math.sin(t * 3) * 0.08, z }; });
    R.set('p_ptr', sel || { off: 1 });
  },
  view: { cam: [0, 1.75, 17.4], look: [0, 5.1, 0], fov: 60 },
};
function ringFlat(g, r0, r1, mt, n = 32) { for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, P = (r, t) => [Math.cos(t) * r, 0, Math.sin(t) * r], u = [[0, 0], [0, 0], [0, 0], [0, 0]]; g.quad(P(r0, a), P(r0, b), P(r1, b), P(r1, a), [0, 1, 0], mt, u); g.quad(P(r0, b), P(r0, a), P(r1, a), P(r1, b), [0, -1, 0], mt, u); } }

/** אלומות רכות מטבעות האור שמעל התצוגות (לרשת החיבורית): חלק קבוע אחד */
export function spots(R, list) { R.part('spots', (g) => { for (const q of list) { g.at(q.x, q.z, 0, q.y); cone(g, q.r, q.r * 1.7, q.y - 0.1, F(q.c), 0.12, 20); } g.at(0, 0, 0, 0); }, 'add'); }
export const EX3 = { levers, gears, electric, water, bridges, engine, light, workshop, planets };
void LIT; void SIGNS;
