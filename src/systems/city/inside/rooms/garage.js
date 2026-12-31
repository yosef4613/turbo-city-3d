// מוסך השכונה: רכב על ליפט, רכב עם מכסה מנוע פתוח, קיר כלים, ארון אדום, צמיגים, חביות, תריס גלילה ומשרד עם חלון.
// כאן גם ה"רכב מהערכה" (car) והכלים הקטנים face / disc — משמשים גם את taxi.js ואת fuelshop.js.
import { S, shade } from '../kit.js';
import { text, plate } from '../labels.js';
import { insideCar } from '../../street/real_car.js';
import { wipers } from './shapes_stock.js';

// ---------- כלים ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** מרובע חופשי: הנורמל מחושב, ופונה הרחק מ-ref (נקודה שבתוך הגוף). ao — מספר או [4] */
export function face(K, a, b, c, d, ref, col, k, ao = 1, o = null) {
  let n = norm(cross(sub(b, a), sub(c, a))); if (Math.hypot(...cross(sub(b, a), sub(c, a))) < 1e-6) n = norm(cross(sub(c, a), sub(d, a)));
  const m = [(a[0] + b[0] + c[0] + d[0]) / 4 - ref[0], (a[1] + b[1] + c[1] + d[1]) / 4 - ref[1], (a[2] + b[2] + c[2] + d[2]) / 4 - ref[2]];
  if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) { n = [-n[0], -n[1], -n[2]]; [b, d] = [d, b]; if (Array.isArray(ao)) ao = [ao[0], ao[3], ao[2], ao[1]]; }
  K.geo.quad(a, b, c, d, n, col, k, ao, o);
  return n;
}
const AX = { '-z': [[-1, 0, 0], [0, 1, 0]], '+z': [[1, 0, 0], [0, 1, 0]], '-x': [[0, 0, 1], [0, 1, 0]], '+x': [[0, 0, -1], [0, 1, 0]], '+y': [[1, 0, 0], [0, 0, -1]], '-y': [[1, 0, 0], [0, 0, 1]] };
/** עיגול מלא שפונה לאחד הצירים. o.seg זוגי; o.sq — מעיכה בציר השני; o.jag — שפה לא סדירה (כתם) */
export function disc(K, x, y, z, dir, r, col, k, o = {}) {
  const [u, v] = AX[dir], n = cross(u, v), seg = o.seg || 12, sq = o.sq || 1;
  const P = (i) => { const a = i / seg * Math.PI * 2, q = r * (o.jag ? 1 - o.jag * (0.5 + 0.28 * Math.sin(2 * a + x * 7) + 0.22 * Math.sin(3 * a + z * 5)) : 1), c = Math.cos(a) * q, s = Math.sin(a) * q * sq; return [x + u[0] * c + v[0] * s, y + u[1] * c + v[1] * s, z + u[2] * c + v[2] * s]; };
  for (let i = 0; i < seg; i += 2) K.geo.quad([x, y, z], P(i), P(i + 1), P(i + 2), n, col, k, o.ao == null ? 1 : o.ao, o);
}
/** פס אזהרה שחור־צהוב אלכסוני על הרצפה, לאורך x */
export function hazard(K, x0, z0, x1, z1, y = 0.012) {
  const { geo } = K, d = z1 - z0; geo.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], '#1d1e20', S.plain);
  for (let x = x0; x < x1 - 0.12; x += 0.36) { const a = Math.min(x1, x + 0.18), s = Math.min(d, x1 - a); geo.quad([x, y + 0.003, z1], [a, y + 0.003, z1], [Math.min(x1, a + s), y + 0.003, z0], [Math.min(x1, x + s), y + 0.003, z0], [0, 1, 0], '#e2ab14', S.plain); }
}

// ---------- רכב ----------
/** רכב אמיתי (street/real_car.js). o: {type, c, hood: מכסה פתוח, out: בחוץ (S.out), solid} */
export function car(K, o = {}) {
  insideCar(K.geo, S, o.type || 'sedan', o.c || '#b3261e', { hood: !!o.hood, out: !!o.out });
  if (o.solid !== 0) for (let i = 0; i < 6; i++) K.solid(-0.8, -2.35 + i * 0.78, 0.8, -1.57 + i * 0.78, 1.2); // בפרוסות — כדי שגם רכב באלכסון ייחסם בצורתו
}
/** ערימת צמיגים (גב קצר, חור במרכז) */
export function tireStack(K, x, z, n = 4, r = 0.33) {
  const { geo } = K, h = 0.21;
  for (let i = 0; i < n; i++) { const dx = (i % 2) * 0.03 - 0.015, y = i * h; geo.cyl(x + dx, y, z, r * 0.88, h * 0.5, '#2a2c30', S.gloss, { r2: r, caps: '', seg: 12, aoB: 0.45, aoT: 0.95 }); geo.cyl(x + dx, y + h * 0.5, z, r, h * 0.5, '#2f3236', S.gloss, { r2: r * 0.88, caps: i === n - 1 ? 't' : '', seg: 12, aoB: 0.95, aoT: 0.6 }); }
  disc(K, x, n * h + 0.004, z, '+y', r * 0.56, '#0c0d0e', S.plain, { seg: 10 }); K.solid(x - r, z - r, x + r, z + r, n * h);
}
const drum = (K, x, z, c) => { const { geo } = K; geo.cyl(x, 0, z, 0.29, 0.88, c, S.gloss, { seg: 12, top: shade(c, 0.75) }); for (const y of [0.28, 0.57]) geo.cyl(x, y, z, 0.302, 0.035, shade(c, 0.8), S.gloss, { seg: 12, caps: '' }); geo.cyl(x + 0.14, 0.88, z, 0.04, 0.03, '#c9ced3', S.chrome, { seg: 6 }); K.solid(x - 0.29, z - 0.29, x + 0.29, z + 0.29, 0.9); };

export default {
  id: 'garage', W: 12, D: 11, H: 4.6,
  floor: ['#8f9293', S.concrete], wall: '#d3cdbf', back: '#d3cdbf', wains: { h: 1.25, c: '#33424c', k: S.gloss }, ceil: '#a9adae', trim: '#22292e', frame: '#e07b1f',
  build(K, o) {
    const { geo } = K, W = K.W, D = K.D, H = K.H, or = '#e07b1f';
    // פס כתום סביב, ורצפה: פסים צהובים וכתמי שמן
    geo.box(-W / 2, 1.30, 0, -W / 2 + 0.02, 1.48, D, or, S.gloss); geo.box(W / 2 - 0.02, 1.30, 0, W / 2, 1.48, D, or, S.gloss); geo.box(-W / 2, 1.30, D - 0.02, W / 2, 1.48, D, or, S.gloss);
    const Y = '#e0ab1a'; for (const x of [-1.25, 1.05]) K.floor(x - 0.05, 1.5, x + 0.05, 7.3, Y, S.concrete, 0, H, 0.012); K.floor(-1.25, 7.25, 1.05, 7.35, Y, S.concrete, 0, H, 0.012);
    for (const [x, z, r] of [[1.75, 4.45, 0.42], [4.3, 6.5, 0.42], [-2.5, 2.7, 0.5], [0.5, 5.9, 0.2]]) disc(K, x, 0.014, z, '+y', r, '#2f2e2d', S.carpet, { seg: 20, jag: 0.55, sq: 0.75 });

    // ---- הליפט והרכב שעליו ----
    K.at(3.75, 5.7, 0.42, () => {
      const lb = '#1f5f9a', y = 1.62;
      for (const s of [-1, 1]) {
        const x = s * 1.42; geo.box(x - 0.15, 0, 0.0, x + 0.15, 3.75, 0.30, lb, S.gloss); geo.box(x - 0.30, 0, -0.22, x + 0.30, 0.05, 0.52, '#2a3036', S.metal);
        geo.box(x - 0.19, y + 0.02, -0.04, x + 0.19, y + 0.72, 0.34, or, S.gloss); geo.box(x - 0.155, 0.9, -0.012, x + 0.155, 1.05, 0.0, '#e2ab14', S.plain, { skip: 'k' });
        for (const z of [-0.95, 1.2]) { geo.rod([x, y + 0.14, 0.15], [s * 0.72, y + 0.14, z], 0.055, '#30373d', S.metal, { seg: 5 }); geo.cyl(s * 0.72, y + 0.12, z, 0.09, 0.10, '#17191b', S.plain, { seg: 8 }); }
        K.solid(x - 0.2, -0.1, x + 0.2, 0.4, 2);
      }
      geo.box(-1.57, 3.75, 0.04, 1.57, 3.90, 0.26, lb, S.gloss);
      K.at(0, 0, 0, () => car(K, { type: 'hatch', c: '#c0281f', solid: 0 }), y); K.shadow(-0.8, -1.9, 0.8, 1.9, 0.5);
      hazard(K, -1.45, -2.62, 1.45, -2.42); hazard(K, -1.45, 2.5, 1.45, 2.7);
      // קולט שמן מתחת
      geo.cyl(0.0, 0, -1.1, 0.05, 0.9, '#8a9198', S.metal, { seg: 6 }); geo.cyl(0, 0.9, -1.1, 0.10, 0.16, '#d9a41c', S.gloss, { r2: 0.30, seg: 10, top: '#1a1512' }); geo.cyl(0, 0.05, -1.1, 0.26, 0.42, '#d9a41c', S.gloss, { seg: 10 }); K.solid(-0.26, -1.36, 0.26, -0.84, 0.8);
      K.light(0, -0.4, 1.7, 0.75, [1, 0.92, 0.78]);
    });
    // ---- רכב עם מכסה מנוע פתוח ----
    K.at(-3.85, 5.25, -0.5, () => { car(K, { type: 'sedan', c: '#2a8f80', hood: 1 }); K.light(0, -1.9, 1.3, 0.55, [1, 0.9, 0.7]); });
    // ---- קיר הכלים, שולחן עבודה, ארון אדום ----
    K.back(3.35, () => {
      for (const x of [-1.28, 1.28]) { geo.box(x - 1.27, 1.52, -0.06, x + 1.27, 2.86, 0, '#6b4a2e', S.wood, { skip: 'k' }); K.card('toolwall', x, 1.57, -0.065, 2.46, 1.24); }
      geo.box(-2.5, 0.84, -0.78, 1.3, 0.92, 0, '#a9743f', S.wood); geo.box(-2.45, 0.22, -0.7, 1.25, 0.28, 0, '#5b6166', S.metal); for (const x of [-2.45, -0.62, 1.2]) geo.box(x, 0, -0.72, x + 0.07, 0.84, 0, '#4a5258', S.metal);
      K.row(['parts', 'tools'], -2.35, 1.2, 0.28, -0.5, { sc: 0.95 }); K.row('tools', -2.3, -0.7, 0.92, -0.35, { sc: 0.85 });
      geo.box(0.1, 0.92, -0.7, 0.42, 1.10, -0.35, '#1f5f9a', S.metal); geo.box(0.05, 1.05, -0.78, 0.47, 1.16, -0.66, '#7d858c', S.metal); // מלחציים
      K.solid(-2.5, -0.78, 1.3, 0, 0.9); for (const x of [-1.3, 1.2]) K.light(x, -0.7, 1.5, 0.8, [1, 0.88, 0.66], 1.6, 0);
      K.led(-2.5, 2.92, -0.25, 2.5, '#fff0cc', 1); geo.box(-2.54, 2.94, -0.32, 2.54, 3.0, 0, '#33424c', S.metal);
    });
    K.at(5.0, D - 0.42, 0, () => { // ארון כלים אדום על גלגלים
      geo.box(-0.52, 0.12, -0.30, 0.52, 0.98, 0.30, '#c4201a', S.gloss); geo.box(-0.44, 0.98, -0.26, 0.44, 1.42, 0.28, '#d42a22', S.gloss); geo.box(-0.55, 0.96, -0.33, 0.55, 1.0, 0.33, '#1c1e21', S.metal);
      for (let i = 0; i < 4; i++) geo.box(-0.46, 0.18 + i * 0.2, -0.312, 0.46, 0.20 + i * 0.2, -0.30, '#e8ecee', S.chrome, { skip: 'k' }); for (let i = 0; i < 2; i++) geo.box(-0.38, 1.10 + i * 0.16, -0.272, 0.38, 1.12 + i * 0.16, -0.26, '#e8ecee', S.chrome, { skip: 'k' });
      for (const x of [-0.42, 0.42]) geo.cyl(x, 0, -0.2, 0.06, 0.12, '#17191b', S.plain, { seg: 6 }); K.solid(-0.55, -0.33, 0.55, 0.33, 1.4);
    });
    // ---- השלט ----
    K.back(0.1, () => { const w = 4.0, h = w / K.labels.ratio(o.logo); geo.box(-w / 2 - 0.08, 3.24, -0.10, w / 2 + 0.08, 3.40 + h, 0, '#22292e', S.metal); K.sign(o.logo, 0, 3.32, -0.11, w, h, 0.75); K.light(0, -0.6, 1.6, 0.6, null, 3, 0); });
    // ---- המשרד בפינה ----
    const ox = -W / 2 + 3.2, oz = D - 2.5, oh = 2.6, fr = '#33424c';
    geo.box(-W / 2, 0, oz - 0.05, ox, 0.95, oz + 0.05, '#c9713a', S.wood); geo.box(-W / 2, 0.95, oz - 0.08, ox, 1.02, oz + 0.08, fr, S.metal); geo.box(-W / 2, 2.35, oz - 0.06, ox, oh, oz + 0.06, fr, S.metal);
    for (const x of [-W / 2 + 0.04, -W / 2 + 1.55, ox - 0.04]) geo.box(x - 0.04, 0, oz - 0.06, x + 0.04, oh, oz + 0.06, fr, S.metal); K.glass.box(-W / 2, 1.0, oz - 0.01, ox, 2.35, oz + 0.01, '#ffffff');
    geo.box(ox - 0.05, 0, oz + 1.05, ox + 0.05, oh, D, '#d3cdbf', S.plaster); geo.box(-W / 2, oh, oz - 0.1, ox + 0.1, oh + 0.08, D, '#5b6166', S.metal);
    K.seg(-W / 2, oz, ox, oz, 0.12); K.seg(ox, oz, ox, D, 0.12); K.shadow(-W / 2, oz - 0.05, ox, oz + 0.05, 0.8);
    K.label('garage_office', 508, 100, (g, w, h) => plate(g, w, h, 'קבלת רכב · משרד', '', '#e07b1f', '#ffffff', '#22292e')); K.at((ox - W / 2) / 2, oz - 0.07, 0, () => K.sign('garage_office', 0, 2.36, 0, 1.15, 0.226, 0.6));
    K.at(-W / 2 + 1.4, oz + 1.2, 0, () => { geo.box(-0.8, 0.72, -0.35, 0.8, 0.78, 0.35, '#a9743f', S.wood); geo.box(-0.75, 0, -0.33, 0.75, 0.72, 0.33, '#6b4a2e', S.wood); K.till(0.3, 0.78, 0); K.row('files', -0.7, 0.1, 0.78, 0.1, { sc: 0.8 }); });
    K.back(-W / 2 + 1.4, () => K.shelf(2.2, ['files', 'files', 'parts'], { h: 2.0, n: 3, d: 0.3, solid: 0 })); K.light(-W / 2 + 1.6, D - 1.4, 1.5, 1.15, [1, 0.84, 0.55]);
    geo.cyl(-W / 2 + 1.5, oh - 0.3, oz + 1.2, 0.26, 0.2, or, S.gloss, { r2: 0.08, seg: 10 }); geo.cyl(-W / 2 + 1.5, oh - 0.31, oz + 1.2, 0.2, 0.01, '#fff0d0', S.lamp, { caps: 'b', seg: 10 });
    for (let i = 0; i < 5; i++) K.at(0, 0, 0, () => tireStack2(K, -W / 2 + 0.45 + i * 0.62, D - 0.5 - (i % 2) * 0.25, 1 + (i * 2) % 3), oh + 0.08);
    // ---- הדלפק ----
    K.at(-0.85, 8.3, 0, () => K.counter(2.3, { c: '#33424c', k: S.gloss, top: '#a9743f', topK: S.wood, accent: or, logo: o.logo, wx: 0.1 })); K.at(-0.85, 8.3, 0, () => { K.row('@repairkit|bulbs', -1.1, -0.62, 1.07, -0.14, { sc: 0.9 }); wipers(K, -0.48, 1.07, -0.1, 0.4); wipers(K, -0.28, 1.07, -0.08, 0.4); K.row('motoroil', 0.88, 1.12, 1.07, -0.14, { sc: 0.7, u: 0 }); }); // מהתפריט
    K.back(-1.55, () => { K.sign(o.menu, 0, 1.55, -0.05, 1.75, 1.75 / K.labels.ratio(o.menu), 0.55); });
    // ---- תריס גלילה (קיר ‎+x) ----
    K.right(5.4, () => {
      const w = 1.8, h = 3.3; for (let i = 0; i < 15; i++) K.panel(0, i * h / 15, -0.05, w * 2, h / 15, '#b9bfc3', S.metal, { ao: 1, aoB: 0.55 });
      for (const s of [-1, 1]) { geo.box(s * w - 0.09, 0, -0.14, s * w + 0.09, h, 0, '#1d1e20', S.gloss); for (let i = 0; i < 8; i++) K.panel(s * w, 0.05 + i * 0.41, -0.145, 0.18, 0.2, '#e2ab14', S.plain); }
      geo.box(-w - 0.1, h, -0.42, w + 0.1, h + 0.42, 0, '#5b6166', S.metal); K.panel(0, 0, -0.06, w * 2, 0.12, '#1d1e20', S.plain);
      K.label('garage_gate', 508, 100, (g, a, b) => { g.fillStyle = '#e2ab14'; g.fillRect(0, 0, a, b); g.fillStyle = '#1d1e20'; for (let x = -40; x < a; x += 44) { g.beginPath(); g.moveTo(x, b); g.lineTo(x + 22, b); g.lineTo(x + 34, b - 16); g.lineTo(x + 12, b - 16); g.fill(); g.beginPath(); g.moveTo(x, 16); g.lineTo(x + 22, 16); g.lineTo(x + 34, 0); g.lineTo(x + 12, 0); g.fill(); } text(g, 'זהירות — כניסת רכב', a / 2, b / 2 + 2, a - 40, 54, '#1d1e20', 'center', 900); }); K.sign('garage_gate', 0, h + 0.03, -0.43, 1.9, 0.374, 0.5);
    }, 0.02);
    // ---- קיר ‎-x: מדף שמנים וצמיגים ----
    K.left(2.2, () => K.shelf(2.2, ['tires', 'motoroil', '@repairkit', '@bulbs'], { h: 2.3, n: 4, d: 0.42, c: '#4a5258', k: S.metal, price: '#e2ab14' }));
    K.left(6.9, () => { K.clock(2.9, 0.34); });
    // ---- צמיגים, חביות ----
    tireStack(K, W / 2 - 0.5, 1.0, 5); tireStack(K, W / 2 - 1.22, 0.75, 4); tireStack(K, W / 2 - 0.62, 1.78, 3); tireStack(K, -2.55, 8.02, 5); tireStack(K, -3.28, 8.1, 3);
    drum(K, W / 2 - 0.45, 8.3, '#1f5f9a'); drum(K, W / 2 - 0.45, 8.98, '#c4201a'); drum(K, W / 2 - 1.05, 8.62, '#1f5f9a'); drum(K, -W / 2 + 0.5, 0.95, '#e2ab14'); drum(K, -W / 2 + 1.15, 0.8, '#1f5f9a');
    // ---- תקרה: קורות, צינור אוורור ומנורות פס ----
    for (const z of [2.2, 5.4, 8.6]) { geo.box(-W / 2, H - 0.30, z - 0.07, W / 2, H - 0.02, z + 0.07, '#7e2f22', S.metal); geo.box(-W / 2, H - 0.33, z - 0.13, W / 2, H - 0.29, z + 0.13, '#8f3828', S.metal); }
    geo.rod([-W / 2, H - 0.26, D - 0.42], [W / 2, H - 0.26, D - 0.42], 0.2, '#b4bbc0', S.metal, { seg: 8 }); for (let i = 0; i < 6; i++) geo.box(-W / 2 + 1 + i * 2 - 0.03, H - 0.48, D - 0.64, -W / 2 + 1 + i * 2 + 0.03, H, D - 0.2, '#7d858c', S.metal);
    for (const x of [-3.9, 1.0, 4.6]) for (const z of [3.8, 7.0]) K.lampPanel(x, z, 0.24, 1.7, { y: H - 0.42, r: 2.5, i: 0.62, frame: '#e8ecee', c: [1, 0.95, 0.84] });
    // ---- אנשים ----
    K.person(1.75, 5.1, { kind: 'worker', act: 'stock', yaw: Math.PI / 2 + 0.1 }); K.person(-0.75, 6.65, { yaw: Math.PI, kind: 'queue', act: 'wait' }); K.person(-2.05, 5.75, { yaw: -Math.PI / 2, act: 'browse' });
  },
};
function tireStack2(K, x, z, n) { const { geo } = K, r = 0.29, h = 0.19; for (let i = 0; i < n; i++) geo.cyl(x, i * h, z, r, h - 0.02, '#26282b', S.gloss, { seg: 10, r2: r * 0.94, caps: i === n - 1 ? 't' : '', aoB: 0.5 }); }
