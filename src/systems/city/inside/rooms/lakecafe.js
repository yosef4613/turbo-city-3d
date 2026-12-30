// "קפה האגם": סככת סירות שהפכה לבית קפה. דק עץ, קיר פתוח אל האגם, סירת משוטים תלויה מהתקרה, שולחנות פיקניק, פנסי ספינה, עמודי עגינה וחבלים.
// המלאי: B2-CAFE של המשחק הקודם — קפה האגם, לימונדה, כריך פיקניק, תרמוס קטן. את כולם רואים על הדלפק והמדף.
// o.level (0/1/2): כאן רק מה שמיוחד לחדר (גוון הדק, גל ניאון, שטיח ופנסים, ובסוף עמדת לימונדה ואח); העומק, פס האור והנברשת — upgrade.js. הכול לפי K.W / K.D.
import { singles } from '../goods.js';
import { text } from '../labels.js';
import { shade } from '../geom.js';
import { awning, face, strip } from './food_parts.js';
import { dress, bulbs, cups, ringV, levelOf } from './kiosk.js';

const TEAL = '#1f5f75', AQUA = '#5fa7b5', CREAM = '#f6eedb', WOOD = '#b07a45', DARK = '#4a3322', ROPE = '#dcc591', RED = '#c8452f';

/** פנס ספינה: בסיס, זכוכית זוהרת, כלוב וגג; hang — חוט אל התקרה */
function lantern(K, x, y, z, s = 1, o = {}) {
  const { geo, S, COL } = K, c = o.c || '#2b3138';
  geo.cyl(x, y, z, 0.12 * s, 0.045 * s, c, S.metal, { seg: 7, aoB: 1, caps: 'tb' }); geo.cyl(x, y + 0.045 * s, z, 0.075 * s, 0.2 * s, '#ffcf7a', S.lamp, { seg: 7, r2: 0.085 * s, caps: '' });
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78, q = 0.11 * s; geo.rod([x + Math.cos(a) * q, y + 0.03 * s, z + Math.sin(a) * q], [x + Math.cos(a) * q, y + 0.26 * s, z + Math.sin(a) * q], 0.009 * s, c, S.metal, { seg: 3 }); }
  geo.cyl(x, y + 0.245 * s, z, 0.145 * s, 0.11 * s, c, S.metal, { seg: 7, r2: 0.035 * s, aoB: 1 }); geo.ball(x, y + 0.385 * s, z, 0.03 * s, COL.brass, S.metal, { seg: 4, rings: 2 });
  if (o.hang) geo.rod([x, y + 0.38 * s, z], [x, K.H, z], 0.011, c, S.plain, { seg: 3 });
  K.light(x, z, o.r || 1.7, o.i || 0.75, [1, 0.8, 0.5], 0.16, 0.16, !!o.hang);
}
/** סירת משוטים לאורך z, מרכז (x, y — השדרית, z): גוף לוחות, פס צבע, שפה, מושבים ומשוטים, תלויה בחבלים */
function boat(K, x, y, z, L = 3.9, B = 0.62, h = 0.5, c = RED) {
  const { geo, S } = K, N = 8, prof = (t) => Math.max(0.03, Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.9)), 0.55));
  const P = (i, j) => { const t = i / N, ww = prof(t) * B, sh = 0.16 * Math.pow(Math.abs(t - 0.5) * 2, 2.4), q = [[0, 0], [0.62, 0.06], [0.92, 0.5], [1, 1]][j]; return [ww * q[0], y + sh * (0.55 + 0.45 * q[1]) + h * q[1], z - L / 2 + L * t]; };
  const col = ['#a8703c', c, '#fbf3e0'];
  for (const s of [-1, 1]) for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) {
    const m = (p) => [x + s * p[0], p[1], p[2]], q = [m(P(i, j)), m(P(i + 1, j)), m(P(i + 1, j + 1)), m(P(i, j + 1))], dir = j ? [s, -0.25, 0] : [s * 0.3, -1, 0];
    face(geo, ...q, dir, col[j], S.wood, j === 0 ? 0.72 : 0.92); face(geo, ...q, dir.map((v) => -v), '#c98f55', S.wood, 0.7);
  }
  for (const s of [-1, 1]) for (let i = 0; i < N; i++) { const a = P(i, 3), b = P(i + 1, 3); geo.rod([x + s * a[0], a[1], a[2]], [x + s * b[0], b[1], b[2]], 0.026, '#7a4c28', S.wood, { seg: 4 }); }
  for (const t of [0.3, 0.55, 0.78]) { const ww = prof(t) * B * 0.93, zz = z - L / 2 + L * t; geo.box(x - ww, y + h * 0.72, zz - 0.1, x + ww, y + h * 0.78, zz + 0.1, '#c98f55', S.wood); }
  for (const s of [-1, 1]) { const x0 = x + s * 0.2; geo.rod([x0, y + h + 0.05, z - L * 0.36], [x0 + s * 0.1, y + h + 0.06, z + L * 0.3], 0.02, '#e0b77a', S.wood, { seg: 4 }); geo.box(x0 + s * 0.1 - 0.07, y + h + 0.045, z + L * 0.28, x0 + s * 0.1 + 0.07, y + h + 0.075, z + L * 0.43, c, S.wood); }
  for (const t of [0.17, 0.83]) { const ww = prof(t) * B, zz = z - L / 2 + L * t; for (const s of [-1, 1]) geo.rod([x + s * ww, y + h + 0.05, zz], [x + s * 0.12, K.H, zz], 0.014, ROPE, S.fabric, { seg: 4 }); geo.rod([x - ww * 0.95, y + 0.1, zz], [x + ww * 0.95, y + 0.1, zz], 0.014, ROPE, S.fabric, { seg: 4 }); }
}
/** שולחן פיקניק עם ספסלים מחוברים, לאורך x. seats — מי יושב: [[x, צד ‎±1, ילד?]…] */
function picnic(K, seats, o = {}) {
  const { geo, S } = K, c = o.c || WOOD, L = 1.8;
  for (let i = 0; i < 4; i++) geo.box(-L / 2, 0.71, -0.37 + i * 0.187, L / 2, 0.755, -0.2 + i * 0.187, i % 2 ? c : shade(c, 1.1), S.wood, { aoB: 0.65 });
  for (const s of [-1, 1]) for (const d of [0, 0.15]) geo.box(-L / 2, 0.42, s * (0.6 + d) - 0.066, L / 2, 0.46, s * (0.6 + d) + 0.066, shade(c, 1.05), S.wood, { aoB: 0.65 });
  for (const x of [-0.62, 0.62]) { geo.box(x - 0.035, 0.37, -0.78, x + 0.035, 0.42, 0.78, shade(c, 0.7), S.wood); geo.box(x - 0.035, 0.66, -0.34, x + 0.035, 0.71, 0.34, shade(c, 0.7), S.wood); for (const s of [-1, 1]) geo.rod([x, 0.7, s * 0.2], [x, 0, s * 0.62], 0.038, shade(c, 0.78), S.wood, { seg: 4 }); }
  // רץ בד בפסים, ועליו קנקן לימונדה, צלחות כריך וכוסות
  geo.box(-0.3, 0.756, -0.375, 0.3, 0.762, 0.375, o.cloth || RED, S.fabric); for (const x of [-0.2, 0, 0.2]) geo.box(x - 0.03, 0.762, -0.376, x + 0.03, 0.764, 0.376, '#fffaf0', S.fabric);
  geo.cyl(0.02, 0.765, 0, 0.055, 0.17, '#f7d84a', S.gloss, { seg: 8, r2: 0.065 }); geo.cyl(0.02, 0.935, 0, 0.066, 0.02, '#fffbe0', S.gloss, { seg: 8 });
  for (const [x, z] of [[-0.45, -0.18], [0.5, 0.16]]) { geo.cyl(x, 0.757, z, 0.12, 0.014, '#f7f5ee', S.gloss, { seg: 9 }); geo.box(x - 0.08, 0.77, z - 0.035, x + 0.08, 0.83, z + 0.035, '#c98a45', S.plain); geo.box(x - 0.082, 0.79, z - 0.04, x + 0.082, 0.803, z + 0.04, '#5f9a3a', S.plain); }
  for (const [x, z, q] of [[0.36, -0.2, '#f7d84a'], [-0.5, 0.2, '#f7f3ea'], [0.72, -0.1, '#f7f3ea']]) geo.cyl(x, 0.757, z, 0.034, 0.1, q, S.gloss, { seg: 6, r2: 0.042 });
  K.solid(-L / 2, -0.8, L / 2, 0.8, 0.6);
  for (const [x, s, kid] of seats) K.at(x, s * 0.66, s > 0 ? 0 : Math.PI, () => K.person(0, 0, { kind: 'sit', act: kid ? 'eat' : 'chat', ...(kid ? { role: 'kid' } : {}) }));
}
/** עמוד עגינה עם כיפה או פנס */
function bollard(K, x, z, lamp = false, h = 0.85) { const { geo, S } = K; geo.cyl(x, 0, z, 0.1, h, '#7a5636', S.wood, { seg: 8, r2: 0.09 }); geo.cyl(x, h - 0.2, z, 0.108, 0.07, ROPE, S.fabric, { seg: 8, caps: '' }); geo.cyl(x, h, z, 0.115, 0.04, CREAM, S.gloss, { seg: 8 }); K.solid(x - 0.1, z - 0.1, x + 0.1, z + 0.1, 0.8); if (lamp) lantern(K, x, h + 0.04, z, 1.05, { r: 1.3, i: 0.5 }); }
function rope(K, a, b, sag = 0.18, r = 0.02) { let p = a; for (let i = 1; i <= 6; i++) { const t = i / 6, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; K.geo.rod(p, q, r, ROPE, K.S.fabric, { seg: 4 }); p = q; } }

export default {
  id: 'lakecafe', W: 9.8, D: 10.4, H: 3.8, runner: 0,
  floor: ['#b99468', 10], wall: '#dfe9e6', ceil: '#6b4e36', ceilK: 2, trim: '#1f4756', frame: '#1f4756',
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: 0 }, { name: 'b', x: -1.0, z: 5.6, yaw: Math.PI * 0.62, pitch: -0.03 }],
  build(K, o) {
    const lv = levelOf(o), { S, COL, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2, glowE = [0.5, 0.8, 1][lv];
    const cz = D - 2.35, cx = -0.9, f = (t) => 1.6 + (cz - 2.4 - 1.6) * t; // f — מיקום לאורך אולם הישיבה (0 ליד הדלת, 1 לפני הדלפק): נמתח כשהחדר גדל
    dress(K, { low: { h: 1.0, c: AQUA, k: S.slats }, cap: CREAM, wall: '#eef3ee', back: TEAL, backK: S.slats });
    // הדק: קרשים עם תפרים כהים
    { const c = ['#a8845c', '#bf8a55', '#c9925a'][lv]; K.floor(-w, 0, w, D, c, S.parquet, 0, H, 0.002); for (let z = 0.9; z < D; z += 1.62) K.floor(-w, z, w, z + 0.035, shade(c, 0.45), S.carpet, 0, H, 0.007); }

    // ---- הקיר הפתוח אל האגם (משמאל לנכנס): עמודים, מעקה ואדניות
    K.label('lc_view', 510, 438, (g, a, b) => {
      const q = g.createLinearGradient(0, 0, 0, 230); q.addColorStop(0, '#5fb0dc'); q.addColorStop(0.7, '#cfe9f0'); q.addColorStop(1, '#ffe9c0'); g.fillStyle = q; g.fillRect(0, 0, a, b);
      g.fillStyle = 'rgba(255,255,255,.9)'; for (const [x, y, k] of [[110, 62, 1.1], [300, 96, 0.8], [440, 44, 1]]) for (const [dx, dy, r2] of [[-30, 7, 14], [-8, 0, 20], [18, 3, 17], [38, 9, 11]]) { g.beginPath(); g.arc(x + dx * k, y + dy * k, r2 * k, 0, 7); g.fill(); }
      const ridge = (y, h, c, ph, n) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, 270); for (let x = 0; x <= a; x += 6) g.lineTo(x, y - h * Math.abs(Math.sin(x / a * 6.283 * n + ph)) - h * 0.35 * Math.sin(x / a * 6.283 * 3 + ph * 2)); g.lineTo(a, 270); g.fill(); }; ridge(222, 76, '#8fb0c4', 0.4, 1); ridge(236, 46, '#6a9a92', 1.7, 1); ridge(250, 22, '#3f7a54', 0.9, 2);
      for (let i = 0; i < 46; i++) { const x = (i * 47) % a, h2 = 16 + (i * 13) % 16; g.fillStyle = i % 2 ? '#2f6a44' : '#3f8050'; g.beginPath(); g.moveTo(x, 256 - h2); g.lineTo(x + 7, 258); g.lineTo(x - 7, 258); g.fill(); }
      const l = g.createLinearGradient(0, 256, 0, b); l.addColorStop(0, '#a8dbe2'); l.addColorStop(0.35, '#4fa9bd'); l.addColorStop(1, '#1f6f8c'); g.fillStyle = l; g.fillRect(0, 256, a, b); g.fillStyle = 'rgba(47,106,68,.3)'; g.fillRect(0, 256, a, 16); g.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 54; i++) { const y = 264 + (i * 41) % 170; g.fillRect((i * 97) % a, y, 12 + (y - 256) * 0.2, 1.6 + (y - 256) * 0.014); }
      g.fillStyle = '#7a5636'; g.beginPath(); g.moveTo(330, b); g.lineTo(420, b); g.lineTo(392, 316); g.lineTo(372, 316); g.fill(); g.fillStyle = 'rgba(0,0,0,.35)'; for (let y = 322; y < b; y += 5 + (y - 316) * 0.09) g.fillRect(325, y, 100, 1.8); g.fillStyle = '#5a3d24'; for (const [x, y, h2] of [[368, 318, 14], [396, 318, 14], [350, 360, 26], [408, 360, 26]]) g.fillRect(x - 2, y - h2 / 2, 5, h2);
      for (const [x, y, k, c] of [[120, 330, 1, RED], [230, 292, 0.55, '#f6eedb']]) { g.fillStyle = c; g.beginPath(); g.moveTo(x - 52 * k, y - 8 * k); g.quadraticCurveTo(x, y + 6 * k, x + 52 * k, y - 8 * k); g.quadraticCurveTo(x + 36 * k, y + 18 * k, x, y + 18 * k); g.quadraticCurveTo(x - 36 * k, y + 18 * k, x - 52 * k, y - 8 * k); g.fill(); g.strokeStyle = '#7a4c28'; g.lineWidth = 3 * k; g.beginPath(); g.moveTo(x - 18 * k, y); g.lineTo(x - 54 * k, y + 24 * k); g.moveTo(x + 14 * k, y); g.lineTo(x + 48 * k, y + 26 * k); g.stroke(); }
    });
    const vL = cz - 0.1; K.right(0.3 + vL / 2, () => {
      const L = vL, n = 4, y0 = 0.78, y1 = 3.12; for (let i = 0; i < 2; i++) K.sign('lc_view', -L / 4 + i * L / 2, y0, 0.03, L / 2, y1 - y0, 0.42);
      for (let i = 0; i <= n; i++) { const x = -L / 2 + L * i / n; geo.box(x - 0.07, 0, -0.14, x + 0.07, H - 0.2, 0.05, CREAM, S.wood); } geo.box(-L / 2 - 0.1, y1, -0.16, L / 2 + 0.1, y1 + 0.18, 0.05, CREAM, S.wood);
      geo.box(-L / 2, 0.98, -0.16, L / 2, 1.05, -0.04, WOOD, S.wood); geo.box(-L / 2, y0 - 0.08, -0.1, L / 2, y0, 0.05, CREAM, S.wood);
      for (let i = 0; i < n; i++) K.at(-L / 2 + L * (i + 0.5) / n, -0.2, 0, () => { geo.box(-0.72, 0.62, -0.13, 0.72, 0.86, 0.1, '#8a5f38', S.wood, { top: '#3a2a1c' }); for (const q of [-0.45, 0, 0.45]) K.leafCard('leaf', q, 0.72, 0, 0.62, 0.52, q * 4 + i); for (const [q, c] of [[-0.55, '#ff8fa8'], [-0.22, '#ffd45e'], [0.2, '#ffffff'], [0.52, '#ff8fa8']]) geo.ball(q, 1.02 + (q > 0 ? 0.06 : 0), -0.14, 0.05, c, S.gloss, { seg: 5, rings: 3 }); });
      strip(K, 0, -0.8, 1.6, 0.55, [0.92, 0.98, 1], L, 0); const p = geo.pt(-L / 2, -1.6), q = geo.pt(L / 2, 0); K.map.day(Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1]), 0.6, 1.4);
    });

    // ---- הדלפק: לוחות טורקיז כמו דופן סירה, שפת חבל, סוכך פסים
    K.at(cx, cz, 0, () => {
      K.counter(4.3, { d: 0.85, c: TEAL, k: S.slats, top: '#d9ae74', topK: S.wood, till: 0.2, wx: -0.25, led: lv ? '#9fe8ff' : '#ffcf8a' });
      for (const y of [0.98, 0.14]) geo.rod([-2.2, y, -0.46], [2.2, y, -0.46], 0.035, ROPE, S.fabric, { seg: 5 }); { const q = K.labels.ratio(o.logo), lw = 2.5; K.sign(o.logo, 0, 0.32, -0.445, lw, lw / q, glowE); }
      const y = 1.07;
      // מכונת אספרסו: גוף כרום וטורקיז
      geo.box(-1.95, y + 0.05, -0.18, -0.95, y + 0.17, 0.32, '#3a3f44', S.metal); geo.box(-1.95, y + 0.17, 0.04, -0.95, y + 0.46, 0.34, COL.chrome, S.chrome); geo.box(-1.95, y + 0.4, -0.22, -0.95, y + 0.64, 0.34, AQUA, S.gloss); geo.box(-1.95, y + 0.47, -0.226, -0.95, y + 0.53, -0.22, COL.chrome, S.chrome, { skip: 'k' }); for (const x of [-1.98, -0.92]) geo.box(x - 0.03, y, -0.24, x + 0.03, y + 0.67, 0.36, WOOD, S.wood);
      for (const x of [-1.7, -1.45, -1.2]) { geo.cyl(x, y + 0.31, -0.11, 0.055, 0.09, COL.chrome, S.chrome, { seg: 7, caps: 'b' }); geo.rod([x, y + 0.34, -0.13], [x, y + 0.31, -0.37], 0.018, COL.black, S.gloss, { seg: 4 }); } for (let i = 0; i < 5; i++) geo.cyl(-1.8 + i * 0.18, y + 0.64, 0.02 + (i % 2) * 0.13, 0.05, 0.09, i % 2 ? CREAM : TEAL, S.gloss, { seg: 7, r2: 0.065 });
      // קנקני לימונדה עם ברז, ולימונים בסלסלה
      for (const [x, c] of [[1.12, '#f7d84a'], [1.55, '#f59ab0']]) { geo.box(x - 0.17, y, -0.17, x + 0.17, y + 0.12, 0.17, WOOD, S.wood); geo.cyl(x, y + 0.12, 0, 0.14, 0.36, c, S.gloss, { seg: 10, r2: 0.15, caps: '' }); geo.cyl(x, y + 0.48, 0, 0.155, 0.05, COL.brass, S.metal, { seg: 10 }); geo.box(x - 0.02, y + 0.15, -0.21, x + 0.02, y + 0.2, -0.13, COL.brass, S.metal); for (const [a, h] of [[3.9, 0.26], [5.1, 0.4], [4.5, 0.18]]) geo.ball(x + Math.cos(a) * 0.115, y + 0.1 + h, Math.sin(a) * 0.115, 0.04, '#fff3a0', S.gloss, { seg: 5, rings: 3 }); }
      geo.cyl(1.95, y, -0.05, 0.13, 0.1, '#b97f3e', S.fabric, { seg: 9, r2: 0.18 }); for (const [dx, dz, h] of [[-0.07, 0, 0.13], [0.07, 0.03, 0.13], [0, -0.08, 0.13], [0, 0.02, 0.2]]) geo.ball(1.95 + dx, y + h, -0.05 + dz, 0.055, '#f7d23a', S.gloss, { seg: 6, rings: 4, sx: 1.2 }); for (let i = 0; i < 3; i++) cups(K, 0.78, y, -0.2 + i * 0.13, 5 - i, CREAM, TEAL);
    });
    K.at(2.35, cz, 0, () => { K.display(2.0, ['cakes', 'pastry'], { c: TEAL, sc: 1, h: 1.28, d: 0.85, top: '#d9ae74' }); geo.box(-0.9, 1.32, -0.2, 0.9, 1.35, 0.22, WOOD, S.wood); singles(K, 'sandwich', -0.88, 0.88, 1.35, -0.1, 1.15, { ao: 1 }); }); // כריכי פיקניק על המגש
    for (const x of [-3.2, 3.45]) { geo.box(x - 0.07, 0, cz - 0.55, x + 0.07, 3.0, cz - 0.41, CREAM, S.wood); K.solid(x - 0.07, cz - 0.55, x + 0.07, cz - 0.41, 1); }
    awning(K, -3.35, 3.6, 3.12, cz + 0.1, 2.62, cz - 0.95, TEAL, '#fbf6e8', 16, 0.18);
    // הקיר האחורי: ספלים, תרמוסים וקפה על מדפים; לוח התפריט
    K.back(-1.75, () => { for (const [y, g] of [[1.42, 'mugs'], [1.94, null], [2.46, 'coffee']]) { geo.box(-1.75, y - 0.05, -0.34, 1.75, y, 0, '#d9ae74', S.wood); if (g) K.row(g, -1.7, 1.7, y, -0.26, { sc: 1 }); else singles(K, 'thermos', -1.68, 1.68, y, -0.26, 1.12); K.led(-1.7, y - 0.075, -0.27, 1.7, '#ffcf8a', lv ? 1 : 0.7); } geo.box(-1.8, 0, -0.5, 1.8, 0.92, 0, AQUA, S.slats); geo.box(-1.84, 0.92, -0.53, 1.84, 0.97, 0, '#d9ae74', S.wood); K.solid(-1.8, -0.5, 1.8, 0.05, 0.9); });
    K.back(1.75, () => { geo.box(-1.14, 1.05, -0.05, 1.14, 2.98, 0, WOOD, S.wood); K.sign(o.menu, 0, 1.1, -0.06, 2.12, 1.82, 0.55); });
    strip(K, 0, D - 0.75, 1.6, 0.8, [1, 0.9, 0.7], 6.6, 0); strip(K, 0, cz - 0.8, 1.6, 0.8, [1, 0.9, 0.7], 6.4, 0);
    K.label('lc_open', 250, 140, (g, a, b) => { g.fillStyle = TEAL; g.fillRect(0, 0, a, b); g.strokeStyle = CREAM; g.lineWidth = 5; g.strokeRect(8, 8, a - 16, b - 16); text(g, 'שולחן ליד', a / 2, 48, a - 30, 44, '#ffffff', 'center', 800); text(g, 'המים', a / 2, 94, a - 30, 48, '#ffe08a', 'center', 900); });

    // ---- הסירה התלויה, שולחנות הפיקניק והמעגן
    const z1 = f(0.45), z2 = f(1) + 0.1, z3 = f(0.68), bz = f(0.92);
    boat(K, 0.15, 2.74, bz, 3.5, 0.62, 0.46, RED);
    K.at(2.95, z1, 0, () => picnic(K, [[-0.42, 1], [0.42, -1]], { cloth: RED })); K.at(2.95, Math.max(z2, z1 + 2.3), 0, () => picnic(K, [[0.35, 1], [-0.35, 1, true]], { cloth: TEAL })); K.at(-2.95, z3, 0, () => picnic(K, [[0.38, -1]], { cloth: '#d9a02b', c: '#a8784a' }));
    { const za = 1.9, zb = cz - 1.6, zm = (za + zb) / 2; bollard(K, 1.55, za, true); bollard(K, 1.55, zm); rope(K, [1.55, 0.7, za], [1.55, 0.7, zm], 0.16, 0.022); }
    // ---- הקיר שמימין: גלגל הצלה גדול, משוטים, שלט ותמונה; אדנית ועציצים
    K.left(z3, () => { ringV(K, 0, 2.02, -0.12, 0.44, 0.115, '#ffffff', RED, { step: 3, tube: 6 }); for (const s of [-1, 1]) { geo.rod([s * 0.95, 1.12, -0.07], [-s * 0.7, 2.98, -0.07], 0.027, '#d9ae74', S.wood, { seg: 5 }); geo.box(s * 0.98 - 0.1, 0.78, -0.1, s * 0.98 + 0.1, 1.3, -0.05, s > 0 ? TEAL : RED, S.gloss); } K.light(0, -0.6, 1.5, 0.6, [1, 0.9, 0.72]); });
    K.left(cz - 1.35, () => { K.picture('pic1', 2.05, 1.5, 1.05); K.light(0, -0.6, 1.2, 0.5, [1, 0.9, 0.72]); });
    K.left(1.35, () => { K.sign('lc_open', 0, 1.75, -0.05, 1.25, 0.7, 0.6); geo.box(-0.85, 0, -0.4, 0.85, 0.5, -0.02, '#8a5f38', S.wood, { top: '#3a2a1c' }); for (const q of [-0.55, 0, 0.55]) { K.leafCard('leaf', q, 0.42, -0.2, 0.75, 0.75, q * 3); K.leafCard('palm', q * 0.9, 0.45, -0.2, 0.9, 1.05, q * 2 + 1, '#e0f0cc'); } K.solid(-0.85, -0.4, 0.85, 0.02, 0.6); });
    for (const [x, z, y] of [[-w + 0.75, cz - 2.4, 2.55], [-w + 0.75, 2.5, 2.7], [w - 1.5, cz - 1.1, 2.65]]) { geo.cyl(x, y, z, 0.1, 0.2, CREAM, S.gloss, { seg: 8, r2: 0.17, top: '#3a2a1c', caps: 'tb' }); for (let i = 0; i < 3; i++) K.leafCard('palm', x, y - 0.3, z, 0.95, 0.9, i * 1.05, '#d8ecc4'); geo.rod([x, y + 0.2, z], [x, H, z], 0.01, ROPE, S.plain, { seg: 3 }); }
    K.at(-w + 0.6, cz - 0.7, 0, () => K.plant({ kind: 'palm', s: 1.35, pot: TEAL })); K.at(w - 0.6, D - 1.5, 0, () => K.plant({ kind: 'bush', s: 1.15, pot: '#c98a45' }));
    // ---- קורות, פנסים ונורות
    for (let z = 1.35; z < D - 0.4; z += 2.15) { geo.box(-w, H - 0.2, z - 0.08, w, H - 0.01, z + 0.08, DARK, S.wood, { skip: 'tlr' }); for (const s of [-1, 1]) geo.rod([s * (w - 0.05), H - 0.75, z], [s * (w - 0.62), H - 0.16, z], 0.045, DARK, S.wood, { seg: 4 }); }
    for (const [x, z] of [[2.9, z1], [2.9, Math.max(z2, z1 + 2.3)], [-2.95, z3]]) lantern(K, x, 2.42, z, 1.5, { hang: true, r: 2.0, i: 0.95, c: lv > 1 ? '#b98a35' : '#2b3138' });
    for (const x of [-2.4, -0.9, 0.7, 2.4]) lantern(K, x, 2.22, cz - 0.72, 0.95, { r: 1.2, i: 0.55 });
    bulbs(K, [-w + 0.1, 3.35, 1.4], [w - 0.1, 3.35, 2.4], 10, 0.24, { every: 3, i: 0.42 }); bulbs(K, [-w + 0.1, 3.35, cz - 1.5], [w - 0.1, 3.35, cz - 2.4], 10, 0.24, { every: 3, i: 0.42 });
    K.light(-0.4, 2.2, 2.2, 0.55, [1, 0.92, 0.76]); K.light(-0.6, f(0.9), 2.2, 0.6, [1, 0.9, 0.7]);
    // ---- רמה 1: שטיח כחול, עוד מעגן מואר, קיסוס וגל ניאון; רמה 2: עמדת לימונדה צבעונית ואח
    if (lv) {
      for (const [k, c, y] of [[0, '#f0e4c8', 0.012], [0.15, TEAL, 0.015], [0.29, '#2b7f96', 0.018]]) K.floor(-0.95 + k, 2.0 + k, 0.95 - k, cz - 1.5 - k, c, S.carpet, 0, H, y);
      for (let i = 0; i < 18; i++) geo.ball(-3.3 + i * 0.4, 2.56, cz - 0.98, 0.045, '#ffd98a', S.lamp, { seg: 4, rings: 2 });
      bollard(K, -1.5, 1.9, true); K.left(cz - 1.35, () => { for (const s of [-1.05, 1.05]) K.card('ivy', s, 1.05, -0.03, 0.5, 2.2); });
      K.back(0, () => { let p = null; for (let i = 0; i <= 16; i++) { const q = [-1.6 + i * 0.2, 3.38 + Math.sin(i * 0.95) * 0.07, -0.06]; if (p) geo.rod(p, q, 0.022, lv > 1 ? '#ffd45e' : '#9fe8ff', S.glow, { seg: 4, e: 255 }); p = q; } });
    }
    if (lv > 1) {
      K.left(cz - 1.95, () => K.at(0, -0.35, 0, () => { geo.box(-0.75, 0, -0.35, 0.75, 0.95, 0.3, '#f7d84a', S.slats); geo.box(-0.8, 0.95, -0.4, 0.8, 1.0, 0.34, CREAM, S.gloss); for (const [x, c] of [[-0.45, '#ffd92e'], [0, '#ff7fa0'], [0.45, '#8fe05a']]) { geo.cyl(x, 1.0, 0, 0.16, 0.5, c, S.glow, { seg: 10, r2: 0.18, e: 90 }); geo.cyl(x, 1.5, 0, 0.19, 0.06, COL.brass, S.metal, { seg: 10 }); } for (const s of [-1, 1]) geo.rod([s * 0.72, 1.0, 0], [s * 0.72, 2.1, 0], 0.025, CREAM, S.wood, { seg: 5 }); awning(K, -0.9, 0.9, 2.3, 0.3, 2.02, -0.5, '#f7d84a', '#fffaf0', 8, 0.14); K.solid(-0.8, -0.4, 0.8, 0.34, 1.6); K.light(0, -0.8, 1.3, 0.7, [1, 0.92, 0.6]); }));
      K.at(3.7, 1.0, 0, () => { geo.cyl(0, 0, 0, 0.42, 0.34, '#8f8a80', S.marble, { seg: 12 }); geo.cyl(0, 0.34, 0, 0.44, 0.06, '#5b5852', S.marble, { seg: 12 }); for (let i = 0; i < 5; i++) { const a = i * 1.257; geo.cyl(Math.cos(a) * 0.13, 0.4, Math.sin(a) * 0.13, 0.085, 0.3 + (i % 2) * 0.12, i % 2 ? '#ffb02e' : '#ff7a1e', S.glow, { seg: 5, r2: 0.005, e: 220 }); } geo.cyl(0, 0.4, 0, 0.1, 0.52, '#ffe07a', S.glow, { seg: 6, r2: 0.005, e: 255 }); K.solid(-0.42, -0.42, 0.42, 0.42, 0.7); K.light(0, 0, 2.0, 1.0, [1, 0.6, 0.25]); });
    }
    // ---- אנשים: מלצר שמסדר את המדף, לקוח בתור וילד ליד העוגות
    K.person(-2.6, D - 1.25, { yaw: Math.PI, kind: 'worker', act: 'stock' }); K.person(cx + 0.35, cz - 1.2, { yaw: Math.PI, kind: 'queue', act: 'wait' });
    K.person(2.1, cz - 1.0, { yaw: Math.PI, kind: 'kid', role: 'kid', act: 'browse' });
  },
};
