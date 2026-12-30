// השכרת סירות ומרינה: סיפון עץ בהיר, קיאקים צבעוניים על הקיר ובבריכת תצוגה, סירת משוטים תלויה מהתקרה, קיר אפודי הצלה כתומים,
// מפת חוף ענקית, הגה, דגלוני איתות, משוטים, חבלים ולוח שעות ליד הדלפק.
import { text } from '../labels.js';
import { Q, tube, ring, disc, wash } from './shapes_r1.js';
import { planks, hull, kayak, oar, ropeLamp } from './shapes_sit.js';

const NAVY = '#1d4a72', ORANGE = '#f0762a', WHITE = '#f1f3ef', WOOD = '#b98c5a', ROPE = '#d8bd86', RED = '#cf3a2b';

/** מפת חוף: ים, קו חוף, אי, מגדלור, מרינה ומסלולי שיט מקווקווים */
function coastMap(g, w, h) {
  const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#2f86ae'); q.addColorStop(1, '#8fd0d8'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1.5; for (let x = 0; x < w; x += 42) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 42) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  const land = (d, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(w, 0); g.lineTo(330 - d, 0); g.bezierCurveTo(300 - d, 90, 400 - d, 130, 360 - d, 200); g.bezierCurveTo(330 - d, 260, 420 - d, 300, 380 - d, h); g.lineTo(w, h); g.fill(); }; land(16, '#bfe6e2'); land(0, '#e9d69c'); land(-26, '#a9c47c');
  const isle = (x, y, a, b) => { for (const [k, c] of [[14, '#bfe6e2'], [0, '#e9d69c'], [-12, '#a9c47c']]) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a + k, b + k, -0.3, 0, 7); g.fill(); } }; isle(120, 128, 54, 36); isle(168, 292, 32, 22);
  g.setLineDash([13, 9]); g.lineWidth = 5; for (const [c, p] of [['#e2492f', [[352, 214], [240, 160], [180, 140]]], ['#fff6d8', [[352, 214], [270, 290], [205, 292]]], ['#1d3f63', [[180, 140], [60, 200], [130, 292]]]]) { g.strokeStyle = c; g.beginPath(); g.moveTo(...p[0]); g.quadraticCurveTo(...p[1], ...p[2]); g.stroke(); } g.setLineDash([]);
  const mark = (x, y, n, tx, ty, s = 25) => { g.fillStyle = '#e2492f'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); g.lineWidth = 6; text(g, n, tx, ty, 160, s, '#16324a', 'center', 900); }; mark(352, 214, 'המרינה', 430, 214, 30); mark(120, 128, 'האי', 120, 100); mark(168, 292, 'המגדלור', 168, 330); mark(376, 90, 'הטיילת', 446, 88);
  g.save(); g.translate(56, 318); g.fillStyle = '#fff6d8'; for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -36); g.lineTo(8, 0); g.lineTo(-8, 0); g.fill(); } g.restore();
  g.fillStyle = '#1d3f63'; g.fillRect(0, 0, w, 46); text(g, 'מפת החוף', w / 2, 24, w - 40, 36, '#ffe08a', 'center', 900); g.strokeStyle = '#1d3f63'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
}
/** אפוד הצלה תלוי: פונה ל-‎-z, הקולב ב-(x, y) (כ-70) */
function vest(K, x, y, c) {
  const { S, geo } = K, b = y - 0.72; for (const s of [-1, 1]) { geo.box(x + s * 0.115 - 0.095, b, -0.17, x + s * 0.115 + 0.095, y - 0.2, -0.03, c, S.fabric); geo.box(x + s * 0.135 - 0.055, y - 0.2, -0.15, x + s * 0.135 + 0.055, y - 0.04, -0.05, c, S.fabric); geo.box(x + s * 0.115 - 0.096, y - 0.33, -0.175, x + s * 0.115 + 0.096, y - 0.27, -0.168, '#f4f6f2', S.gloss, { skip: 'k' }); }
  geo.box(x - 0.2, b + 0.16, -0.18, x + 0.2, b + 0.2, -0.172, '#17191c', S.plain, { skip: 'k' }); geo.box(x - 0.03, b + 0.145, -0.195, x + 0.03, b + 0.215, -0.18, '#17191c', S.gloss, { skip: 'k' }); geo.rod([x, y - 0.03, -0.1], [x, y + 0.07, -0.1], 0.01, '#9aa2a9', S.metal, { seg: 3 });
}
/** הגה ספינה: פונה ל-‎-z (כ-260) */
function helm(K, x, y, r) {
  const { S, geo } = K, z = -0.16; ring(K, x, y, z, r, 0.045, '#8a5a30', S.wood, { seg: 16, tube: 5 }); ring(K, x, y, z - 0.045, r, 0.012, '#d3a94f', S.metal, { seg: 16, tube: 3 }); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.2, c = Math.cos(a), s = Math.sin(a); geo.rod([x + c * r * 0.16, y + s * r * 0.16, z], [x + c * r * 1.34, y + s * r * 1.34, z], 0.028, '#a06a3c', S.wood, { seg: 4 }); geo.rod([x + c * r * 1.14, y + s * r * 1.14, z], [x + c * r * 1.36, y + s * r * 1.36, z], 0.042, '#8a5a30', S.wood, { seg: 5 }); } disc(K, x, y, z - 0.06, r * 0.2, '#d3a94f', S.metal, { seg: 10 }); geo.rod([x, y, z - 0.058], [x, y, 0], r * 0.2, '#a06a3c', S.wood, { seg: 10 });
}
/** שרשרת דגלוני איתות בין שני קירות */
function flags(K, z, y, sag, n = 13) {
  const { S, geo } = K, w = K.W / 2, F = [['#d8362a', '#f4f6f2'], ['#f2c62e', '#1f55a0'], ['#1f55a0', '#f4f6f2'], ['#f4f6f2', '#d8362a'], ['#f2c62e', '#17191c'], ['#1f55a0', '#f2c62e']], p = (t) => [-w + t * 2 * w, y - Math.sin(t * Math.PI) * sag, z]; let a = p(0);
  for (let i = 1; i <= 10; i++) { const b = p(i / 10); geo.rod(a, b, 0.01, ROPE, S.fabric, { seg: 3 }); a = b; }
  for (let i = 0; i < n; i++) { const [x, yy] = p((i + 0.5) / n), [c, d] = F[i % 6], s = 0.17, h = 0.3; for (const [za, nn] of [[z - 0.012, -1], [z + 0.012, 1]]) { Q(K, [x - s, yy - h, za], [x + s, yy - h, za], [x + s, yy - 0.01, za], [x - s, yy - 0.01, za], [0, 0, nn], c, S.fabric, [0.85, 0.85, 1, 1]); const e = za + nn * 0.006; if (i % 3 === 0) Q(K, [x - s, yy - h * 0.66, e], [x + s, yy - h * 0.66, e], [x + s, yy - h * 0.34, e], [x - s, yy - h * 0.34, e], [0, 0, nn], d, S.fabric); else if (i % 3 === 1) Q(K, [x, yy - h, e], [x + s, yy - h, e], [x + s, yy - 0.01, e], [x, yy - 0.01, e], [0, 0, nn], d, S.fabric); else Q(K, [x - s * 0.5, yy - h * 0.74, e], [x + s * 0.5, yy - h * 0.74, e], [x + s * 0.5, yy - h * 0.26, e], [x - s * 0.5, yy - h * 0.26, e], [0, 0, nn], d, S.fabric); } }
}
export default {
  id: 'boats', W: 10.4, D: 10.2, H: 4.2,
  floor: ['#b7ab98', 10], wall: '#dde5e6', wains: { h: 1.0, c: NAVY, k: 2 }, back: '#dde5e6', ceil: '#cfd6d6', ceilK: 2, trim: '#f1f3ef', frame: '#f1f3ef',
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: 0.0 }, { name: 'b', x: -1.0, z: 5.6, yaw: Math.PI * 0.62, pitch: 0 }, { name: 'c', x: 0.6, z: 4.6, yaw: Math.PI * 1.38, pitch: 0.02 }],
  build(K, o) {
    const { S, geo, labels } = K, W = K.W, D = K.D, H = K.H, w = W / 2, cz = D - 2.3, LC = [1, 0.94, 0.82];
    planks(K, 1.3, H - 0.1, 0.32, '#a7b6ba'); for (let z = 1.6; z < D; z += 2.05) { geo.box(-w, H - 0.22, z - 0.08, w, H, z + 0.08, WOOD, S.wood, { skip: 'tlr' }); }
    // ---- הקיר האחורי: שם החנות, מפת החוף מימין, הגה וגלגלי הצלה משמאל
    K.back(0.1, () => { const lw = 4.0, lh = lw / labels.ratio(o.logo), y = 2.72; geo.box(-lw / 2 - 0.14, y - 0.12, -0.08, lw / 2 + 0.14, y + lh + 0.12, 0, WOOD, S.wood, { skip: 'k' }); K.sign(o.logo, 0, y, -0.09, lw, lh, 0.7); tube(K, [[-lw / 2 - 0.14, y - 0.14, -0.1], [lw / 2 + 0.14, y - 0.14, -0.1]], 0.03, ROPE, S.fabric, 4); tube(K, [[-lw / 2 - 0.14, y + lh + 0.13, -0.1], [lw / 2 + 0.14, y + lh + 0.13, -0.1]], 0.03, ROPE, S.fabric, 4); wash(K, 0, -0.9, 3.4, 1.3, 0.55, LC); });
    K.label('boats_map', 508, 372, coastMap); K.back(-3.62, () => { geo.box(-1.42, 1.12, -0.07, 1.42, 3.2, 0, WOOD, S.wood, { skip: 'k' }); K.sign('boats_map', 0, 1.2, -0.08, 2.66, 1.92, 0.5); K.light(0, -0.8, 1.4, 0.7, LC); });
    K.back(3.55, () => { helm(K, 0, 2.3, 0.62); K.light(0, -0.8, 1.4, 0.65, LC); });
    // לוח השעות: על עמוד עץ בקצה הדלפק
    K.label('boats_hours', 300, 236, (g, a, b) => { g.fillStyle = '#17364f'; g.fillRect(0, 0, a, b); g.strokeStyle = '#e9d9b4'; g.lineWidth = 9; g.strokeRect(5, 5, a - 10, b - 10); text(g, 'שעות היציאה', a / 2, 36, a - 40, 36, '#ffe08a', 'center', 900); [['קיאק', 'כל שעה'], ['סירת משוטים', '10:00'], ['סיור לאי', '12:30'], ['שיט שקיעה', '18:15']].forEach(([n, t], i) => { text(g, n, a - 22, 84 + i * 36, 160, 28, '#ffffff', 'right', 700); text(g, t, 22, 84 + i * 36, 96, 28, '#8fe0ee', 'left', 800); }); });
    // ---- הדלפק: קרשי מזח, פס כתום, חבל עבה ופגושי סירה
    K.at(0.3, cz, 0, () => {
      K.counter(3.7, { d: 0.75, c: WHITE, top: WOOD, topK: S.wood, till: 1.0, wx: 0.1, led: 0, r: 2.8 }); for (const y of [0.32, 0.56, 0.8]) geo.box(-1.86, y, -0.384, 1.86, y + 0.022, -0.374, '#9fb0b4', S.plain, { skip: 'k' }); geo.box(-1.87, 0.1, -0.39, 1.87, 0.24, -0.37, NAVY, S.gloss, { skip: 'k' }); tube(K, [[-1.9, 0.94, -0.44], [-0.95, 0.88, -0.45], [0, 0.94, -0.44], [0.95, 0.88, -0.45], [1.9, 0.94, -0.44]], 0.042, ROPE, S.fabric, 5);
      for (const x of [-1.5, 1.5]) { geo.cyl(x, 0.2, -0.52, 0.1, 0.46, ORANGE, S.gloss, { seg: 9 }); geo.ball(x, 0.66, -0.52, 0.1, ORANGE, S.gloss, { seg: 8, rings: 3, half: true }); geo.rod([x, 0.74, -0.52], [x, 0.93, -0.45], 0.012, ROPE, S.fabric, { seg: 3 }); }
      ring(K, 0, 0.55, -0.44, 0.24, 0.062, WHITE, S.gloss, { seg: 12, tube: 5, c2: ORANGE, every: 2 }); K.row('lures', -1.75, -0.95, 1.07, -0.2, { sc: 0.7, deep: 0 }); K.row('@rope', -0.52, -0.2, 1.07, -0.18, { sc: 0.85 }); K.row('@sunscreen|sunscreen|map', 0.06, 0.62, 1.07, -0.18, { sc: 0.72 }); // חבל עגינה, קרם הגנה ומפה
      geo.box(-1.5, 1.07, 0.1, -1.44, 1.35, 0.16, WOOD, S.wood); geo.box(-0.76, 1.07, 0.1, -0.7, 1.35, 0.16, WOOD, S.wood); geo.box(-1.62, 1.33, 0.08, -0.58, 2.15, 0.13, WOOD, S.wood); K.sign('boats_hours', -1.1, 1.37, 0.07, 0.94, 0.74, 0.6);
    });
    // ---- שמאל המסך: קיר אפודי ההצלה
    K.right(3.9, () => { const L = 4.4; geo.box(-L / 2, 1.15, -0.05, L / 2, 2.95, 0, WOOD, S.wood, { skip: 'k' }); for (const y of [2.02, 2.9]) geo.rod([-L / 2, y, -0.1], [L / 2, y, -0.1], 0.022, '#9aa2a9', S.metal, { seg: 5 }); for (let i = 0; i < 9; i++) { vest(K, -L / 2 + 0.28 + i * 0.48, 2.84, i % 4 === 3 ? '#f2c62e' : ORANGE); if (i % 2 === 0) vest(K, -L / 2 + 0.28 + i * 0.48, 1.96, i % 4 === 2 ? RED : ORANGE); } wash(K, 0, -0.9, 3.6, 1.2, 0.75, LC); });
    // ---- בריכת התצוגה עם קיאק כתום (שמאל, לפני האפודים)
    K.at(2.35, 4.0, Math.PI / 2, () => { const L = 3.9, b = 0.62; geo.box(-L / 2, 0, -b, L / 2, 0.24, b, WOOD, S.wood, { skip: 'bt' }); for (const s of [-1, 1]) { geo.box(-L / 2 - 0.04, 0.22, s * b - 0.06, L / 2 + 0.04, 0.29, s * b + 0.06, '#d9b98a', S.wood); geo.box(s * L / 2 - 0.06, 0.22, -b, s * L / 2 + 0.06, 0.29, b, '#d9b98a', S.wood); } geo.quad([-L / 2, 0.2, b], [L / 2, 0.2, b], [L / 2, 0.2, -b], [-L / 2, 0.2, -b], [0, 1, 0], '#4fb3c8', S.gloss, 1); for (let i = 0; i < 8; i++) { const x = -1.8 + (i * 0.97) % 3.5, z = -0.48 + (i % 4) * 0.3; geo.quad([x, 0.206, z + 0.02], [x + 0.36, 0.206, z + 0.02], [x + 0.36, 0.206, z], [x, 0.206, z], [0, 1, 0], '#c9f0f2', S.gloss, 1); }
      K.at(0, 0, 0.05, () => kayak(K, 3.3, ORANGE), 0.16); oar(K, [-0.95, 0.56, -0.34], [1.0, 0.6, 0.3], NAVY, { two: 1 }); K.solid(-L / 2 - 0.05, -b - 0.05, L / 2 + 0.05, b + 0.05, 0.5); });
    // ---- ימין המסך: שני קיאקים על זיזים, ומשוטים ביניהם
    K.left(4.7, () => { for (const [y, c] of [[1.5, '#f2c62e'], [2.45, '#2f9fb5']]) { for (const x of [-1.0, 1.0]) { geo.box(x - 0.04, y - 0.06, -0.62, x + 0.04, y + 0.0, 0, '#5a6167', S.metal); geo.box(x - 0.04, y - 0.06, -0.66, x + 0.04, y + 0.16, -0.6, '#5a6167', S.metal); geo.box(x - 0.06, y - 0.35, -0.04, x + 0.06, y + 0.2, 0, '#5a6167', S.metal); } K.at(0, -0.32, 0, () => kayak(K, 3.5, c, y > 2 ? '#f1f3ef' : RED), y); } K.solid(-1.75, -0.66, 1.75, 0, 1.4); wash(K, 0, -1.0, 3.2, 1.2, 0.6, LC);
      for (const [x, c] of [[-1.55, RED], [-1.2, NAVY], [1.2, ORANGE], [1.55, '#2f9fb5']]) { oar(K, [x, 0.03, -0.3], [x + 0.02, 1.42, -0.08], c); } });
    // ---- סירת משוטים תלויה מהתקרה
    K.at(-1.95, 4.9, Math.PI / 2 - 0.12, () => { hull(K, 3.0, 0.6, 0.46, WHITE, { n: 9, stern: 1, bot: RED, c2: WHITE, rim: NAVY, rimR: 0.045 }); for (const x of [-0.55, 0.45]) geo.box(x - 0.11, 0.32, -0.5, x + 0.11, 0.36, 0.5, WOOD, S.wood); for (const x of [-1.0, 0.85]) for (const s of [-1, 1]) geo.rod([x, 0.5, s * 0.46], [x, H - 2.9, s * 0.1], 0.02, ROPE, S.fabric, { seg: 4 }); }, 2.9);
    // ---- דגלונים, גלילי חבל, עמודי קשירה, מצופים
    flags(K, 2.9, H - 0.3, 0.42); flags(K, 6.6, H - 0.28, 0.4);
    const bollard = (x, z) => { geo.cyl(x, 0, z, 0.2, 0.1, '#2a2d31', S.metal, { seg: 10 }); geo.cyl(x, 0.1, z, 0.13, 0.36, '#2a2d31', S.metal, { seg: 9, caps: '' }); geo.cyl(x, 0.44, z, 0.21, 0.12, '#3a3f44', S.metal, { seg: 10, r2: 0.18 }); geo.torus(x, 0.2, z, 0.17, 0.04, ROPE, S.fabric, { seg: 9, tube: 4 }); geo.torus(x, 0.28, z, 0.17, 0.04, ROPE, S.fabric, { seg: 9, tube: 4 }); K.solid(x - 0.18, z - 0.18, x + 0.18, z + 0.18, 0.5); }; bollard(-w + 0.6, 1.3); bollard(w - 0.6, 1.2);
    for (let i = 0; i < 4; i++) geo.torus(3.7, 0.05 + i * 0.085, D - 1.0, 0.36 - (i % 2) * 0.03, 0.05, ROPE, S.fabric, { seg: 11, tube: 4 }); K.solid(3.35, D - 1.35, 4.05, D - 0.65, 0.4); for (const [x, z, r, c] of [[4.55, D - 0.75, 0.26, ORANGE], [4.5, D - 1.35, 0.2, WHITE], [4.75, D - 1.1, 0.16, RED]]) geo.ball(x, r, z, r, c, S.gloss, { seg: 8, rings: 5 }); K.solid(4.25, D - 1.55, w, D - 0.4, 0.5);
    K.at(-3.6, D - 0.55, 0, () => { K.shelf(2.5, ['fishing'], { h: 0.95, n: 1, d: 0.42, c: WOOD, price: 0 }); K.row('@rope|sunscreen|map', -1.15, 1.15, 0.98, -0.25, { sc: 0.85 }); });
    // ספסל עם תיקים אטומים למים (לפני הקיאקים)
    K.at(-2.75, 6.3, 0.12, () => { K.bench(1.9, { c: WOOD, back: 0, n: 0 }); for (const [x, r, h, c] of [[-0.62, 0.17, 0.44, ORANGE], [-0.18, 0.15, 0.36, '#2f9fb5'], [0.6, 0.18, 0.4, '#f2c62e']]) { geo.cyl(x, 0.47, 0, r, h, c, S.gloss, { seg: 9, caps: '', aoB: 0.8 }); geo.cyl(x, 0.47 + h, 0, r, 0.07, c, S.gloss, { seg: 9, r2: r * 0.45 }); geo.box(x - r * 0.62, 0.53 + h, -0.03, x + r * 0.62, 0.58 + h, 0.03, '#17191c', S.gloss); } });
    // ---- אור: פנסי חבל ומילוי
    for (const [x, z] of [[0.55, 3.4], [0.55, 6.0], [-3.6, 7.2], [3.4, 7.0]]) ropeLamp(K, x, z, 3.05, { r: 0.19, lr: 2.3, i: 0.85, lc: LC }); for (const x of [-3.4, 0, 3.4]) for (const z of [1.5, 4.4]) K.light(x, z, 2.3, 0.5, LC); for (const x of [-1.4, 0.4, 2.2]) K.light(x, cz - 0.9, 1.8, 0.6, LC);
    K.person(3.75, 5.0, { yaw: -Math.PI / 2, act: 'browse' }); K.person(1.35, cz - 1.4, { yaw: Math.PI, kind: 'queue', act: 'wait' }); K.person(-3.3, D - 1.75, { yaw: Math.PI, act: 'browse' });
  },
};
