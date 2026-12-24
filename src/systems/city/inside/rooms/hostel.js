// אכסניית ההר: קורות עץ עבות, אח אבן עם אש עד התקרה, מיטות קומתיים מאחור, קיר תרמילים, מפת שבילים, חלון אל ההרים ושולחן ארוך משותף.
import { text, menuBoard } from '../labels.js';
import { Q, tube, disc } from './shapes_r1.js';
import { shade } from '../geom.js';
import { fire, plate } from './shapes_sit.js';
import { barrelV, stool } from './food_parts.js';
import './taxi.js'; // רושם את שורת 'keys'
import { glass } from './shapes_stock.js';
import { kettle } from './shapes_r5.js';

const LOG = '#a8743f', DK = '#5f3d22', STONE = ['#8f877b', '#a39a8b', '#7b746a', '#b0a693'], GREEN = '#3f6b4a', RUST = '#a8472a';

/** מפת שבילים: קווי גובה, פסגה, נחל ושלושה שבילים מסומנים */
function trailMap(g, w, h) {
  g.fillStyle = '#e6dfb8'; g.fillRect(0, 0, w, h); const P = [[170, 190, 1], [372, 150, 0.8], [330, 312, 0.55]];
  for (const [x, y, s] of P) for (let i = 6; i > 0; i--) { g.fillStyle = ['#8a6a46', '#a8895a', '#b7a56a', '#a9b574', '#b9c78a', '#ccd3a0'][i - 1]; g.beginPath(); for (let a = 0; a <= 40; a++) { const t = a / 40 * Math.PI * 2, r = i * 21 * s * (1 + 0.16 * Math.sin(t * 3 + x) + 0.08 * Math.sin(t * 5 + y)); g.lineTo(x + Math.cos(t) * r * 1.2, y + Math.sin(t) * r); } g.fill(); g.strokeStyle = 'rgba(90,60,30,.45)'; g.lineWidth = 2; g.stroke(); }
  g.strokeStyle = '#4f9fc4'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(270, 50); g.bezierCurveTo(250, 160, 300, 230, 220, 290); g.bezierCurveTo(170, 330, 150, 340, 130, h); g.stroke();
  g.setLineDash([12, 9]); g.lineWidth = 7; for (const [c, p] of [['#c8281f', [[440, 330], [330, 250], [250, 300], [170, 190]]], ['#1f55a0', [[440, 330], [470, 220], [420, 160], [372, 150]]], ['#1f7a3a', [[440, 330], [380, 350], [300, 340], [120, 300]]]]) { g.strokeStyle = c; g.beginPath(); g.moveTo(...p[0]); g.bezierCurveTo(...p[1], ...p[2], ...p[3]); g.stroke(); } g.setLineDash([]);
  g.fillStyle = '#3a2a18'; for (const [x, y] of [[170, 190], [372, 150]]) { g.beginPath(); g.moveTo(x, y - 20); g.lineTo(x + 18, y + 10); g.lineTo(x - 18, y + 10); g.fill(); } text(g, 'הפסגה', 170, 222, 120, 26, '#2a1c10', 'center', 900); text(g, 'התצפית', 372, 182, 120, 24, '#2a1c10', 'center', 900);
  g.fillStyle = '#c8281f'; g.fillRect(426, 318, 28, 22); g.beginPath(); g.moveTo(418, 320); g.lineTo(440, 300); g.lineTo(462, 320); g.fill(); text(g, 'האכסניה', 432, 356, 110, 24, '#c8281f', 'center', 900);
  g.fillStyle = '#3f5a34'; g.fillRect(0, 0, w, 46); text(g, 'מפת השבילים', w / 2, 24, w - 40, 34, '#ffe9a8', 'center', 900);
}
/** תרמיל טיול תלוי: פונה ל-‎-z, המתלה ב-(x, y) (כ-110) */
function pack(K, x, y, c, s = 1) {
  const { S, geo } = K, d = shade(c, 0.62), b = y - 0.72 * s; geo.box(x - 0.17 * s, b, -0.3 * s, x + 0.17 * s, y - 0.14 * s, -0.05, c, S.fabric); geo.box(x - 0.18 * s, y - 0.2 * s, -0.32 * s, x + 0.18 * s, y - 0.07 * s, -0.04, d, S.fabric); geo.box(x - 0.13 * s, b + 0.05 * s, -0.37 * s, x + 0.13 * s, b + 0.28 * s, -0.3 * s, shade(c, 1.2), S.fabric, { skip: 'k' }); for (const q of [-1, 1]) { geo.box(x + q * 0.21 * s - 0.045 * s, b + 0.03, -0.24 * s, x + q * 0.21 * s + 0.045 * s, b + 0.27 * s, -0.08, d, S.fabric); geo.box(x + q * 0.09 * s - 0.014, b + 0.26 * s, -0.326 * s, x + q * 0.09 * s + 0.014, y - 0.18 * s, -0.3 * s, '#e8d9b0', S.plain, { skip: 'k' }); }
  geo.rod([x - 0.2 * s, y + 0.0, -0.17 * s], [x + 0.2 * s, y + 0.0, -0.17 * s], 0.075 * s, c === GREEN ? RUST : '#3f6f9a', S.fabric, { seg: 7 }); geo.rod([x, y + 0.02, -0.03], [x, y + 0.12, -0.12], 0.012, '#4a4540', S.metal, { seg: 3 });
}
/** מיטת קומתיים: אורך 2.0 לאורך x, עומק 0.9, גב ב-z=0 (כ-230) */
function bunk(K, c1, c2) {
  const { S, geo } = K, L = 2.05, d = 0.92; for (const x of [-L / 2, L / 2]) for (const z of [-d, -0.06]) geo.box(x - 0.05, 0, z - 0.03, x + 0.05, 2.05, z + 0.05, LOG, S.wood);
  for (const [y, c] of [[0.36, c1], [1.36, c2]]) { geo.box(-L / 2, y - 0.1, -d, L / 2, y + 0.04, 0, DK, S.wood, { aoB: 0.7 }); geo.box(-L / 2 + 0.05, y + 0.04, -d + 0.05, L / 2 - 0.05, y + 0.17, -0.03, '#efe8d8', S.fabric); geo.box(-L / 2 + 0.05, y + 0.1, -d + 0.02, L / 2 - 0.62, y + 0.205, -0.03, c, S.fabric); geo.box(-L / 2 + 0.05, y + 0.12, -d + 0.012, -L / 2 + 0.42, y + 0.215, -0.03, shade(c, 1.3), S.fabric); geo.box(L / 2 - 0.5, y + 0.17, -d + 0.14, L / 2 - 0.1, y + 0.29, -0.16, '#fbf8f0', S.fabric); }
  geo.box(-L / 2, 1.62, -d - 0.02, L / 2 - 0.55, 1.7, -d + 0.03, LOG, S.wood); for (const s of [0, 0.38]) geo.box(L / 2 - 0.44 + s - 0.03, 0, -d - 0.09, L / 2 - 0.44 + s + 0.03, 1.8, -d - 0.04, LOG, S.wood); for (let i = 0; i < 5; i++) geo.box(L / 2 - 0.44, 0.3 + i * 0.3, -d - 0.085, L / 2 - 0.06, 0.345 + i * 0.3, -d - 0.045, LOG, S.wood); K.solid(-L / 2 - 0.05, -d - 0.08, L / 2 + 0.05, 0, 2);
}
export default {
  id: 'hostel', W: 10.4, D: 10.8, H: 4.2,
  floor: ['#a9825a', 10], wall: '#c0925c', wallK: 2, back: '#b5874f', backK: 2, ceil: '#8f6a44', ceilK: 2, trim: '#5f3d22', frame: '#6b4628',
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: 0.0 }, { name: 'b', x: -0.8, z: 5.8, yaw: Math.PI * 0.68, pitch: -0.02 }, { name: 'c', x: 0.2, z: 4.6, yaw: Math.PI * 1.36, pitch: -0.02 }],
  build(K, o) {
    const { S, geo, labels } = K, W = K.W, D = K.D, H = K.H, w = W / 2, WL = [1, 0.8, 0.54], FL = [1, 0.58, 0.26];
    // ---- קירות בולי עץ, קורות ואלכסונים
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const y = 0.35 + i * 0.7; geo.rod([s * (w - 0.02), y, 0.05], [s * (w - 0.02), y, D - 0.05], 0.1, i % 2 ? LOG : '#b27d47', S.wood, { seg: 6 }); }
    for (let z = 1.7; z < D - 1; z += 2.25) { geo.box(-w, H - 0.34, z - 0.13, w, H - 0.06, z + 0.13, DK, S.wood, { skip: 'lr' }); for (const s of [-1, 1]) { geo.box(s * (w - 0.13) - 0.13, 0, z - 0.13, s * (w - 0.13) + 0.13, H, z + 0.13, DK, S.wood, { skip: 'tb' }); geo.rod([s * (w - 0.2), H - 1.15, z], [s * (w - 1.0), H - 0.3, z], 0.08, DK, S.wood, { seg: 4 }); } }
    // ---- האח: אבן עד התקרה, מדף עץ עבה, אש אמיתית למראה
    K.back(1.7, () => {
      let k = 5; const rn = () => (k = (k * 16807) % 2147483647) / 2147483647; const wA = (y) => (y < 1.7 ? 1.45 : 1.02);
      geo.box(-1.4, 0, -0.62, -0.62, 1.55, 0, STONE[2], S.concrete); geo.box(0.62, 0, -0.62, 1.4, 1.55, 0, STONE[2], S.concrete); geo.box(-0.62, 1.12, -0.62, 0.62, 1.55, 0, STONE[2], S.concrete); geo.box(-0.62, 0, -0.12, 0.62, 1.12, -0.1, '#1c1512', S.plain, { skip: 'k' }); for (const s of [-1, 1]) geo.box(s * 0.62 - 0.005, 0, -0.6, s * 0.62 + 0.005, 1.12, -0.1, '#3a2a20', S.plain); geo.box(-0.95, 1.55, -0.5, 0.95, H, 0, STONE[2], S.concrete);
      for (let y = 0.02, r = 0; y < H - 0.12; r++) { const hh = 0.24 + rn() * 0.12, a = wA(y) - (y < 1.7 ? 0.05 : 0.08), z = y < 1.5 ? -0.62 : -0.5; for (let x = -a; x < a - 0.05;) { const ww = Math.min(0.28 + rn() * 0.26, a - x); if (!(y < 1.1 && x + ww > -0.62 && x < 0.62) && !(y > 1.36 && y < 1.66)) geo.box(x + 0.012, y, z - 0.03 - rn() * 0.045, x + ww - 0.012, y + hh - 0.02, z, STONE[Math.floor(rn() * 4)], S.plaster, { skip: 'k' }); x += ww; } y += hh; }
      geo.box(-1.62, 1.5, -0.82, 1.62, 1.68, 0, DK, S.wood); geo.box(-1.5, 0, -1.1, 1.5, 0.09, 0, STONE[0], S.concrete); fire(K, 0, 0.13, -0.32, 0.95, 0.72); geo.box(-0.5, 0.09, -0.62, 0.5, 0.13, -0.58, '#23201e', S.metal); for (let i = 0; i < 5; i++) geo.box(-0.42 + i * 0.2, 0.09, -0.6, -0.39 + i * 0.2, 0.3, -0.57, '#23201e', S.metal, { skip: 'tb' });
      // על המדף: פנסים, קומקום ואצטרובלים; ערימת עצים ליד
      for (const x of [-1.25, 1.25]) { geo.box(x - 0.09, 1.68, -0.5, x + 0.09, 1.72, -0.32, '#23201e', S.metal); geo.cyl(x, 1.72, -0.41, 0.065, 0.17, '#ffcf80', S.lamp, { seg: 7, caps: '' }); geo.cyl(x, 1.89, -0.41, 0.09, 0.08, '#23201e', S.metal, { seg: 7, r2: 0.03 }); } geo.cyl(-0.8, 1.68, -0.44, 0.11, 0.16, RUST, S.gloss, { seg: 9, r2: 0.08 });
      K.solid(-1.45, -1.05, 1.45, 0, 2); K.light(0, -1.5, 2.4, 1.15, FL); K.light(0, -0.7, 1.2, 1.0, FL); K.floor(-1.5, -2.9, 1.5, -1.35, '#7a2f22', S.carpet, 0, H, 0.012); K.floor(-1.35, -2.75, 1.35, -1.5, '#c9a45a', S.carpet, 0, H, 0.016); K.floor(-1.2, -2.6, 1.2, -1.65, '#7a2f22', S.carpet, 0, H, 0.02);
    }, 0.02);
    K.at(3.68, D - 0.45, 0, () => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4 - (j > 2 ? 1 : 0); i++) { const x = -0.3 + i * 0.2 + (j % 2) * 0.09, y = 0.1 + j * 0.17; geo.rod([x, y, 0.3], [x, y, -0.25], 0.095, '#6b4628', S.wood, { seg: 7 }); disc(K, x, y, -0.252, 0.09, '#d9b47c', S.wood, { seg: 8 }); } K.solid(-0.42, -0.28, 0.5, 0.4, 0.7); });
    // ---- הקבלה (ימין המסך): דלפק בולי עץ, מפתחות, השלט מעל
    const cx = -3.05, cz = D - 2.35;
    K.at(cx, cz, 0, () => { K.counter(3.0, { d: 0.75, c: DK, top: '#c08a50', topK: S.wood, till: 0.95, wx: -0.3, led: 0, r: 2.7 }); for (let i = 0; i < 4; i++) geo.rod([-1.5, 0.2 + i * 0.235, -0.4], [1.5, 0.2 + i * 0.235, -0.4], 0.115, i % 2 ? LOG : '#b27d47', S.wood, { seg: 7 }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) disc(K, s * 1.38, 0.2 + i * 0.235, -0.52, 0.04, '#d9b47c', S.wood, { seg: 6 }); geo.ball(-0.75, 1.07, -0.15, 0.08, '#d3a94f', S.metal, { seg: 8, rings: 3, half: true }); geo.box(-0.35, 1.07, -0.25, 0.2, 1.1, 0.1, '#f4ecd6', S.plain); geo.cyl(-1.2, 1.07, 0, 0.09, 0.2, GREEN, S.gloss, { seg: 8 }); for (let i = 0; i < 4; i++) geo.rod([-1.2, 1.2, 0], [-1.26 + i * 0.05, 1.5, -0.05 + (i % 2) * 0.1], 0.012, '#c99a5a', S.wood, { seg: 3 }); });
    K.back(cx, () => { geo.box(-1.3, 1.25, -0.16, 1.3, 2.35, 0, DK, S.wood); for (let i = 0; i < 3; i++) { geo.box(-1.22, 1.3 + i * 0.35, -0.2, 1.22, 1.33 + i * 0.35, -0.16, LOG, S.wood); K.row('keys', -1.2, 1.2, 1.33 + i * 0.35, -0.18, { sc: 0.82, deep: 0, jit: 0, u: i * 0.2 }); } K.light(0, -0.9, 1.6, 0.75, WL); });
    { const q = labels.ratio(o.logo), lw = 3.0, lh = lw / q, y = 2.72; K.at(cx + 0.1, cz + 0.35, 0, () => { geo.box(-lw / 2 - 0.12, y - 0.1, 0, lw / 2 + 0.12, y + lh + 0.1, 0.08, DK, S.wood); K.sign(o.logo, 0, y, -0.01, lw, lh, 0.7); for (const s of [-1, 1]) tube(K, [[s * 1.3, y + lh + 0.1, 0.04], [s * 1.3, H, 0.04]], 0.02, '#d8bd86', S.fabric, 4); K.light(0, -0.8, 1.5, 0.45, WL); }); }
    K.at(cx, cz, 0, () => K.row('@map', 0.28, 0.56, 1.07, -0.16, { sc: 0.95 })); // מפת שבילים מקופלת; התה על השולחן הארוך
    K.at(2.05, 3.75, Math.PI / 2, () => { kettle(K, 0.75, 0.785, 0.02, 0.105, '#c8452f'); glass(K, 0.98, 0.785, -0.06, '#c8782a'); glass(K, 0.98, 0.785, 0.08, '#c8782a'); });
    // ---- מיטות קומתיים מאחור משמאל
    K.right(D - 1.35, () => bunk(K, RUST, '#3f6f9a'), 0.08); K.right(D - 3.75, () => bunk(K, GREEN, '#c9912e'), 0.08);
    // ---- השולחן הארוך: עץ גס, ספסלים, אוכל חם
    K.at(2.05, 3.75, Math.PI / 2, () => { const L = 3.3; geo.box(-L / 2, 0.7, -0.42, L / 2, 0.78, 0.42, '#b98550', S.wood, { aoB: 0.7 }); for (const s of [-1, 1]) { const x = s * (L / 2 - 0.35); geo.rod([x, 0, -0.34], [x, 0.7, 0.3], 0.05, DK, S.wood, { seg: 4 }); geo.rod([x, 0, 0.34], [x, 0.7, -0.3], 0.05, DK, S.wood, { seg: 4 }); } K.solid(-L / 2, -0.4, L / 2, 0.4, 0.75); geo.box(-L / 2 + 0.1, 0.78, -0.12, L / 2 - 0.1, 0.785, 0.12, '#8a2f22', S.fabric);
      geo.cyl(0, 0.785, 0, 0.17, 0.2, '#2a2d31', S.metal, { seg: 11, r2: 0.19, top: '#c8702f' }); for (const s of [-1, 1]) geo.box(s * 0.2 - 0.03, 0.92, -0.05, s * 0.2 + 0.03, 0.95, 0.05, '#2a2d31', S.metal); for (const [x, z] of [[-1.1, -0.25], [-0.35, 0.26], [0.5, -0.26], [1.15, 0.25]]) { plate(K, x, 0.78, z, '#d08a3a', 0.12); geo.cyl(x + 0.22, 0.78, z, 0.042, 0.09, [RUST, GREEN, '#3f6f9a', '#e8dcc0'][Math.round(x + 1.2) % 4], S.gloss, { seg: 7, top: '#3b2015' }); } geo.cyl(-0.65, 0.78, 0, 0.12, 0.05, '#a8703f', S.wood, { seg: 8, r2: 0.15, top: '#d9a35a' });
      for (const [r, z, n] of [[0, 0.82, 3], [Math.PI, -0.82, 3]]) K.at(0, z, r, () => K.bench(3.0, { c: '#a8743f', back: 0, n, act: 'eat' })); });
    for (const z of [2.7, 4.8]) { const x = 2.05, y = 2.45; geo.torus(x, y, z, 0.42, 0.045, '#4a3a2c', S.wood, { seg: 14, tube: 4 }); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, px = x + Math.cos(a) * 0.42, pz = z + Math.sin(a) * 0.42; geo.cyl(px, y + 0.03, pz, 0.035, 0.12, '#f4e6c8', S.plain, { seg: 5, caps: '' }); geo.ball(px, y + 0.19, pz, 0.045, '#ffcf80', S.lamp, { seg: 5, rings: 3, sy: 1.5 }); } for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; geo.rod([x + Math.cos(a) * 0.42, y, z + Math.sin(a) * 0.42], [x, y + 0.75, z], 0.012, '#4a3a2c', S.metal, { seg: 3 }); } geo.rod([x, y + 0.75, z], [x, H, z], 0.014, '#4a3a2c', S.metal, { seg: 3 }); K.light(x, z, 2.2, 1.05, WL, 0.6, 0.6, true); }
    // ---- ימין המסך: תרמילים על ווים, ספסל נעליים, מפת שבילים
    K.left(2.85, () => { geo.box(-1.75, 2.06, -0.14, 1.75, 2.2, 0, DK, S.wood); [RUST, '#3f6f9a', GREEN, '#c9912e'].forEach((c, i) => pack(K, -0.8 + i * 0.53, 1.98, c, i % 2 ? 0.92 : 1.05)); geo.box(-1.7, 0.4, -0.5, 1.7, 0.46, -0.12, '#c08a50', S.wood); for (const x of [-1.6, 0, 1.6]) geo.box(x - 0.04, 0, -0.46, x + 0.04, 0.4, -0.14, DK, S.wood); K.row('bigshoes', -1.65, 1.65, 0.02, -0.4, { sc: 0.95, deep: 0 }); K.solid(-1.72, -0.5, 1.72, 0, 0.8); K.light(0, -0.9, 1.5, 0.75, WL); K.light(1.2, -0.9, 1.3, 0.4, WL); });
    K.left(7.3, () => { geo.box(-0.95, 2.06, -0.14, 0.95, 2.2, 0, DK, S.wood); ['#c9912e', '#7a4f7e', RUST].forEach((c, i) => pack(K, -0.6 + i * 0.6, 1.98, c, i % 2 ? 1.05 : 0.95)); K.light(0, -0.9, 1.3, 0.6, WL); });
    K.back(-0.75, () => { K.clock(2.75, 0.3); geo.box(-0.8, 1.55, -0.3, 0.8, 1.61, 0, DK, S.wood); K.row('books1', -0.75, 0.35, 1.61, -0.22, { sc: 0.85 }); geo.cyl(0.56, 1.61, -0.15, 0.1, 0.16, RUST, S.gloss, { seg: 8, r2: 0.12, top: '#3a2a1c' }); K.leafCard('leaf', 0.56, 1.72, -0.15, 0.42, 0.4, 0.4); K.light(0, -0.8, 1.3, 0.5, WL); });
    K.label('hostel_map', 508, 372, trailMap); K.left(5.08, () => { geo.box(-0.98, 1.3, -0.16, 0.98, 2.78, -0.08, DK, S.wood); K.sign('hostel_map', 0, 1.35, -0.17, 1.86, 1.362, 0.5); K.light(0, -0.9, 1.5, 0.75, WL); });
    // מחירון ליד הקבלה: מיטה ללילה (index.js · ACTS.night) ומה שבתפריט. אחרי המפה: היא צריכה את המקום שליד התפריט באטלס
    K.label('hostel_rates', 320, 236, (g, a, b) => menuBoard(g, a, b, [['חדר ללילה', 120], ...o.items], { title: 'מחירון', bg: '#2a1c12', frame: '#8a5a30', ac: '#ffd98a' })); K.left(9.2, () => { geo.box(-0.62, 1.4, -0.16, 0.62, 2.34, -0.08, DK, S.wood); K.sign('hostel_rates', 0, 1.44, -0.17, 1.16, 0.856, 0.55); K.light(0, -0.8, 1.2, 0.5, WL); });
    // ---- חלון אל ההרים (שמאל המסך)
    K.right(3.6, () => { const O = S.out, z = -0.13, W2 = 1.35, y0 = 1.35, y1 = 2.95; ['#cfe4ee', '#a9d0e6', '#86bcde'].forEach((c, i) => K.panel(0, y0 + 0.35 + i * 0.42, z, W2 * 2, 0.43, c, O)); K.panel(0, y0, z, W2 * 2, 0.36, '#5f8f52', O); const mt = (x, b, h, c, zz, sn) => { Q(K, [x - b, y0 + 0.3, zz], [x + b, y0 + 0.3, zz], [x, y0 + 0.3 + h, zz], [x, y0 + 0.3 + h, zz], [0, 0, -1], c, O); if (sn) Q(K, [x - b * 0.3, y0 + 0.3 + h * 0.7, zz - 0.004], [x + b * 0.3, y0 + 0.3 + h * 0.7, zz - 0.004], [x, y0 + 0.3 + h, zz - 0.004], [x, y0 + 0.3 + h, zz - 0.004], [0, 0, -1], '#ffffff', O); }; mt(-0.55, 0.78, 0.98, '#7f93ab', z - 0.005, 1); mt(0.5, 0.84, 1.12, '#6b8099', z - 0.01, 1); mt(0.0, 0.7, 0.55, '#5d7a6a', z - 0.016); for (let i = 0; i < 9; i++) mt(-1.2 + i * 0.3, 0.12, 0.05 + (i % 3) * 0.1, '#2f5a3a', z - 0.022);
      for (const x of [-W2, 0, W2]) geo.box(x - 0.05, y0 - 0.05, -0.2, x + 0.05, y1 + 0.02, -0.1, DK, S.wood); for (const y of [y0 - 0.05, 2.15, y1]) geo.box(-W2 - 0.05, y - 0.04, -0.2, W2 + 0.05, y + 0.05, -0.1, DK, S.wood); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) geo.box(s * (W2 + 0.12 + i * 0.12) - 0.06, y0 - 0.2, -0.24 - (i % 2) * 0.04, s * (W2 + 0.12 + i * 0.12) + 0.06, y1 + 0.14, -0.14, i % 2 ? RUST : shade(RUST, 1.18), S.fabric); geo.rod([-1.85, y1 + 0.16, -0.22], [1.85, y1 + 0.16, -0.22], 0.025, DK, S.wood, { seg: 5 }); K.light(0, -0.8, 1.5, 0.4); });
    // ---- פינת דמקה: חבית, לוח ושני שרפרפים
    K.at(-2.75, 5.0, 0, () => { barrelV(K, 0, 0, 0, 0.32, 0.7, '#8a5a30'); geo.box(-0.3, 0.7, -0.3, 0.3, 0.73, 0.3, '#ead9b0', S.wood); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) { const x = -0.27 + i * 0.09, z = -0.27 + j * 0.09; geo.quad([x, 0.732, z + 0.09], [x + 0.09, 0.732, z + 0.09], [x + 0.09, 0.732, z], [x, 0.732, z], [0, 1, 0], '#5a3420', S.wood); if (j < 2 || j > 3) geo.cyl(x + 0.045, 0.732, z + 0.045, 0.034, 0.016, j < 2 ? '#1c1a18' : '#b3301f', S.gloss, { seg: 6 }); } stool(K, 0, 0.72, 0, RUST); stool(K, 0, -0.72, Math.PI, GREEN); K.light(0, 0, 1.6, 0.45, WL); });
    // ---- קישוט, מילוי ואנשים
    K.at(-w + 0.65, 1.0, 0, () => K.plant({ kind: 'tree', s: 1.05, pot: '#7a5230' })); K.at(w - 0.7, 1.1, 0, () => K.plant({ kind: 'bush', s: 1.2, pot: '#7a5230' }));
    for (const x of [-3.3, -1.0, 1.4, 3.6]) for (const z of [1.7, 4.2, 6.8]) K.light(x, z, 2.1, 0.42, WL); K.light(3.9, D - 2.4, 2.0, 0.6, WL); K.light(cx, cz - 0.9, 1.9, 0.65, WL); for (const [x, z] of [[-0.55, 3.2], [-0.55, 6.1]]) K.pendant(x, z, 3.0, { style: 'dome', color: GREEN, r: 0.28, lr: 2.2, i: 0.9, c: WL });
    K.person(-1.75, cz - 1.25, { yaw: Math.PI, kind: 'queue', act: 'wait' }); K.person(3.1, D - 2.1, { yaw: Math.PI * 0.78, act: 'chat' });
  },
};
