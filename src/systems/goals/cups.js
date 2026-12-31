// הגביעים: גאומטריה בלבד, בבונה של פנים הבית (home/inside.js — אותו חומר, קריאת ציור אחת לכל המדף, בלי שיידר חדש).
//   cup(B, tier, top) — גביע במקום הנוכחי של הבונה (y=0 — פני המדף), כ-20–25 ס"מ. top — מה עומד עליו (data/goals/goals.json).
import { K } from '../home/geom.js';
import { S } from '../home/inside.js';

const COL = [0, 0xb06a30, 0xb4bfc8, 0xe8ae22], DARK = 0x2a1f1a, PI = Math.PI;
const starPoly = (r, q = 0.42) => Array.from({ length: 10 }, (_, i) => { const a = (i * PI) / 5, k = i % 2 ? r * q : r; return [Math.sin(a) * k, -Math.cos(a) * k]; });
// צורה שטוחה שעומדת מול ‎+z: poly = [[x, y למעלה], …]
const stand = (B, poly, t, c, k) => { B.tilt(0, 0, 0, PI / 2, 'x'); B.prism(poly.map(([x, y]) => [x, -y]), -t / 2, t / 2, c, k, true, true); B.pop(); };
// מתכת מלוטשת: גוון לכל פאה לפי הכיוון שלה — פס בהיר, פס כהה והבהקה, כמו השתקפות של חדר (החומר של הפנים בלי אורות חיים)
const mixC = (a, b, k) => { const f = (q) => Math.round(((a >> q) & 255) * (1 - k) + ((b >> q) & 255) * k); return (f(16) << 16) | (f(8) << 8) | f(0); };
const tone = (c, nx, ny, nz) => { const a = Math.atan2(nx, nz), band = 0.5 + 0.5 * Math.cos(a * 3 - 0.9), up = 0.5 + 0.5 * ny, k = 0.62 * band + 0.38 * up; return k < 0.5 ? mixC(c, mixC(c, 0x1a120a, 0.72), (0.5 - k) * 1.7) : mixC(c, 0xffffff, Math.min(0.85, (k - 0.5) * (k > 0.86 ? 2 : 1.1))); };
let FINE = false; // הגביע שמחזיקים מקרוב: פרופיל חלק והרבה צלעות
const smooth = (P) => { const o = [P[0]]; for (let i = 0; i + 1 < P.length; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)], l = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), n = l < 0.007 ? 1 : 5; for (let k = 1; k <= n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t, f = (q) => 0.5 * (2 * p1[q] + (p2[q] - p0[q]) * t + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * t2 + (3 * p1[q] - p0[q] - 3 * p2[q] + p3[q]) * t3); o.push(n === 1 ? p2 : [Math.max(0, f(0)), f(1)]); } } return o; };
// מקרוב: אותן פסים, מעבר חד יותר, ושני הבהקים דקים
const shiny = (c, n) => { const a = Math.atan2(n[0], n[2]), k = tone(c, n[0], n[1], n[2]), g = (at, w) => Math.exp(-(((a - at) / w) ** 2)), d = 0.5 + 0.5 * Math.cos(a * 3 - 0.9); return mixC(mixC(k, 0x1a120a, 0.34 * (1 - d) ** 2), 0xffffff, Math.min(1, 0.95 * g(0.62, 0.075) + 0.6 * g(-0.85, 0.05))); };
function polish(B, x, y, z, prof, seg, c) {
  if (FINE) { seg = 72; prof = smooth(prof); }
  for (let i = 0; i + 1 < prof.length; i++) {
    const [r0, h0] = prof[i], [r1, h1] = prof[i + 1], dr = r1 - r0, dh = h1 - h0, l = Math.hypot(dr, dh); if (l < 1e-6) continue; const nr = dh / l, ny = -dr / l;
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * PI * 2, b = ((s + 1) / seg) * PI * 2, m = (a + b) / 2, n = [Math.sin(m) * nr, ny, Math.cos(m) * nr], q = FINE ? shiny(c, n) : tone(c, n[0], n[1], n[2]), P = (r, h, w) => [x + Math.sin(w) * r, y + h, z + Math.cos(w) * r], A = P(r0, h0, a), A2 = P(r0, h0, b), C = P(r1, h1, b), D = P(r1, h1, a);
      if (r0 > 1e-4) B.tri(A, A2, C, n, q, S.paint); if (r1 > 1e-4) B.tri(A, C, D, n, q, S.paint);
    }
  }
}
const FIG = {
  star: (B, c, m) => { B.at(0, 0.034, 0); stand(B, starPoly(0.036).map(([x, z]) => [x, -z]), 0.014, c, m); B.pop(); },
  wheel: (B, c, m) => { B.tilt(0, 0.034, 0, PI / 2, 'x'); B.lathe(0, 0, 0, [[0.022, -0.009], [0.034, -0.009], [0.034, 0.009], [0.022, 0.009], [0.022, -0.009]], 16, 0x23272b, S.rubber); B.lathe(0, 0, 0, [[0, 0.006], [0.007, 0.006], [0.007, -0.006], [0, -0.006]], 8, c, m); B.pop(); for (let i = 0; i < 5; i++) { const a = i * 1.257; B.rod([0, 0.034, 0], [Math.sin(a) * 0.023, 0.034 + Math.cos(a) * 0.023, 0], 0.003, c, m, 5); } },
  flag: (B, c, m) => { B.rod([-0.018, 0, 0], [-0.018, 0.078, 0], 0.0028, c, m, 6); for (const s of [1, -1]) B.quad(...(s > 0 ? [[-0.018, 0.04, 0.001], [0.034, 0.047, 0.004], [0.034, 0.077, 0.004], [-0.018, 0.074, 0.001]] : [[0.034, 0.047, 0.003], [-0.018, 0.04, 0], [-0.018, 0.074, 0], [0.034, 0.077, 0.003]]), [0, 0, s], 0xd8402f, S.fabric); },
  book: (B, c, m) => { for (const s of [-1, 1]) { B.tilt(s * 0.019, 0.02, 0, s * 0.3, 'z'); B.box(0.036, 0.012, 0.05, 0, 0, 0, 0xf3ead2, S.card); B.box(0.039, 0.003, 0.054, 0, -0.008, 0, 0x7a3a1c, S.leather); B.pop(); } B.rod([0, 0.004, -0.027], [0, 0.004, 0.027], 0.004, c, m, 6); },
  anchor: (B, c, m) => { B.rod([0, 0.004, 0], [0, 0.064, 0], 0.0038, c, m, 6); B.rod([-0.016, 0.054, 0], [0.016, 0.054, 0], 0.003, c, m, 6); let p = [-0.03, 0.026, 0]; for (let i = 1; i <= 8; i++) { const a = PI + (i / 8) * PI, q = [Math.cos(a) * 0.03, 0.03 + Math.sin(a) * 0.026, 0]; B.rod(p, q, 0.0038, c, m, 5); p = q; } B.ball(0.006, 0, 0.07, 0, c, m, 8, 4); },
  light: (B) => { B.lathe(0, 0, 0, [[0.019, 0, 0xf4f0e6], [0.0165, 0.018, 0xd8402f], [0.0145, 0.034, 0xf4f0e6], [0.0125, 0.05, 0xd8402f], [0.0115, 0.058]], 12, 0xf4f0e6, S.paint); B.lathe(0, 0.058, 0, [[0.016, 0], [0.016, 0.003], [0.009, 0.003]], 12, 0x2f3a44, K.metal); B.cyl(0.0085, 0.013, 0, 0.068, 0, 0xffe7a0, K.lamp, 10); B.lathe(0, 0.0745, 0, [[0.012, 0], [0, 0.011]], 12, 0xd8402f, S.paint); },
  shell: (B, c, m) => { const fan = (i, n, r) => { const a = PI * (1.02 - (i / n) * 1.04); return [Math.cos(a) * r, Math.sin(a) * r * 1.02]; }; B.at(0, 0.036, 0); stand(B, Array.from({ length: 29 }, (_, i) => fan(i, 28, i % 4 === 0 ? 0.0335 : i % 2 ? 0.0365 : 0.038)).concat([[0.009, -0.027], [0.013, -0.033], [-0.013, -0.033], [-0.009, -0.027]]), 0.012, c, m); for (const z of [0.0068, -0.0068]) for (let i = 0; i <= 7; i++) { const q = fan(i, 7, 0.0325); B.rod([q[0] * 0.12, -0.025, z], [q[0], q[1], z], 0.0016, 0xa8701a, m, 5); } B.pop(); },
  tower: (B, c, m) => { B.box(0.044, 0.044, 0.036, 0, 0.022, 0, c, m); B.box(0.05, 0.006, 0.042, 0, 0.046, 0, c, m); for (const x of [-0.02, -0.0067, 0.0067, 0.02]) for (const z of [-0.016, 0.016]) B.box(0.007, 0.01, 0.006, x, 0.054, z, c, m); B.box(0.014, 0.024, 0.002, 0, 0.012, 0.0186, DARK, S.wood); B.box(0.009, 0.03, 0.003, 0.0, 0.0, 0.021, 0x5fd0c8, S.carpaint); }, // המבצר והמים (r9-escape-hard)
  hook: (B, c, m) => { B.rod([0, 0.084, 0], [0, 0.05, 0], 0.0045, c, m, 6); let p = [0, 0.05, 0]; for (let i = 1; i <= 9; i++) { const a = PI / 2 - (i / 9) * PI * 1.4, q = [Math.cos(a) * 0.02, 0.03 + Math.sin(a) * 0.02, 0]; B.rod(p, q, 0.005, c, m, 6); p = q; } B.ball(0.009, 0, 0.084, 0, c, m, 8, 4); },
  badge: (B, c, m) => { B.at(0, 0.036, 0); stand(B, [[-0.028, 0.03], [0, 0.038], [0.028, 0.03], [0.028, -0.004], [0.016, -0.026], [0, -0.036], [-0.016, -0.026], [-0.028, -0.004]], 0.01, c, m); B.at(0, 0, 0.0065); stand(B, starPoly(0.018).map(([x, z]) => [x, -z]), 0.004, 0xfff2c4, m); B.pop(); B.pop(); },
  fish: (B, c, m) => { B.at(0, 0.034, 0); B.push(); B.pop(); stand(B, [[-0.036, 0.002], [-0.02, 0.018], [0.004, 0.02], [0.022, 0.007], [0.04, 0.021], [0.036, 0], [0.04, -0.019], [0.022, -0.005], [0.004, -0.017], [-0.02, -0.013]], 0.013, c, m); stand(B, [[-0.012, 0.018], [0.0, 0.03], [0.012, 0.028], [0.01, 0.016]], 0.005, c, m); B.pop(); B.ball(0.0032, -0.022, 0.039, 0.0068, DARK, S.paint, 6, 3); B.rod([0, 0, 0], [0, 0.018, 0], 0.003, c, m, 5); },
  leaf: (B, c, m) => { for (const [x, a] of [[-0.012, 0.24], [0, 0], [0.012, -0.24]]) { B.tilt(x, 0, 0, a, 'z'); B.rod([0, 0, 0], [0, 0.044, 0], 0.0022, c, m, 5); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) B.ball(0.0052, s * 0.0052, 0.04 + i * 0.0085, 0, c, m, 6, 3); B.ball(0.005, 0, 0.076, 0, c, m, 6, 3); B.pop(); } },
  bird: (B, c, m) => { B.at(0, 0.036, 0); stand(B, [[-0.034, 0.012], [-0.022, 0.019], [-0.012, 0.012], [0.016, 0.008], [0.042, 0.02], [0.03, -0.004], [0.006, -0.017], [-0.014, -0.012], [-0.022, 0.004]], 0.013, c, m); stand(B, [[-0.006, 0.006], [0.004, 0.036], [0.026, 0.03], [0.014, 0.004]], 0.005, c, m); B.pop(); B.rod([0, 0, 0], [0, 0.024, 0], 0.003, c, m, 5); },
  camera: (B, c, m) => { B.box(0.062, 0.036, 0.022, 0, 0.022, 0, c, m); B.box(0.022, 0.01, 0.016, 0, 0.045, 0, c, m); B.tilt(0, 0.022, 0.017, PI / 2, 'x'); B.cyl(0.0145, 0.014, 0, 0, 0, DARK, S.rubber, 16); B.cyl(0.0095, 0.018, 0, 0, 0, 0x8fc4e8, S.carpaint, 14); B.pop(); B.box(0.009, 0.006, 0.002, 0.022, 0.034, 0.012, 0xfff2c4, K.lamp); },
  house: (B, c, m) => { B.box(0.05, 0.032, 0.036, 0, 0.016, 0, c, m); B.at(0, 0.032, 0); stand(B, [[-0.033, 0], [0.033, 0], [0, 0.026]], 0.044, c, m); B.pop(); B.box(0.012, 0.018, 0.002, 0, 0.009, 0.0188, DARK, S.wood); for (const s of [-1, 1]) B.box(0.009, 0.009, 0.002, s * 0.016, 0.02, 0.0188, 0xffe7a0, K.lamp); },
  crown: (B, c, m) => { B.lathe(0, 0, 0, [[0.026, 0], [0.028, 0.004], [0.028, 0.02], [0.026, 0.02], [0.026, 0]], 16, c, m); for (let i = 0; i < 8; i++) { const a = (i * PI) / 4, x = Math.cos(a) * 0.027, z = Math.sin(a) * 0.027; B.lathe(x, 0.018, z, [[0.007, 0], [0, 0.026]], 5, c, m); B.ball(0.0045, x, 0.046, z, i % 2 ? 0xc8312b : 0x2f6fb0, S.carpaint, 6, 3); } },
  wrench: (B, c, m) => { B.tilt(0, 0.038, 0, -0.5, 'z'); stand(B, [[-0.006, -0.03], [0.006, -0.03], [0.007, 0.018], [0.017, 0.026], [0.017, 0.042], [0.007, 0.034], [-0.007, 0.034], [-0.017, 0.042], [-0.017, 0.026], [-0.007, 0.018]], 0.01, c, m); B.pop(); },
  // קוביית השוקולד המחייכת (r9-escape-easy)
  cube: (B, c, m) => { const e = 0x2a1208; B.box(0.052, 0.052, 0.052, 0, 0.028, 0, c, m); for (const x of [-0.0125, 0.0125]) for (const z of [-0.0125, 0.0125]) B.box(0.021, 0.005, 0.021, x, 0.0565, z, c, m); for (const s of [-1, 1]) { B.ball(0.0078, s * 0.0115, 0.036, 0.0255, 0xffffff, S.paint, 10, 6); B.ball(0.0042, s * 0.0108, 0.035, 0.0318, e, S.paint, 8, 5); } let p = null; for (let i = 0; i <= 6; i++) { const a = PI * (1.15 + (i / 6) * 0.7), q = [Math.cos(a) * 0.013, 0.0275 + Math.sin(a) * 0.0095, 0.027]; if (p) B.rod(p, q, 0.0016, e, S.paint, 5); p = q; } },
  // דגם הקטר של אקספרס חצות (r9-express): לא גביע אלא דגם שלם, ראו cup
  loco: (B, c, m) => { const D = 0x1d2126, R = 0x8a1c2c; B.box(0.112, 0.008, 0.034, 0, 0.018, 0, D, S.carpaint); B.tilt(-0.014, 0.044, 0, PI / 2, 'z'); B.lathe(0, -0.036, 0, [[0.019, 0], [0.019, 0.072]], 18, c, m); B.lathe(0, -0.037, 0, [[0.0205, 0], [0.0205, 0.005]], 18, D, S.carpaint); B.lathe(0, 0.0, 0, [[0.0203, 0], [0.0203, 0.004]], 18, 0xf0be3c, m); B.pop();
    B.box(0.034, 0.05, 0.04, 0.037, 0.047, 0, R, S.carpaint); B.box(0.044, 0.005, 0.048, 0.037, 0.0745, 0, D, S.carpaint); for (const s of [-1, 1]) B.box(0.018, 0.018, 0.001, 0.037, 0.055, s * 0.0205, 0xffe7a8, S.paint); B.lathe(-0.04, 0.062, 0, [[0.005, 0], [0.005, 0.014], [0.009, 0.02], [0.009, 0.023]], 12, D, S.carpaint); B.ball(0.008, -0.014, 0.064, 0, 0xf0be3c, m, 10, 5); B.ball(0.0055, -0.052, 0.058, 0, 0xffe7a8, S.paint, 8, 4);
    for (const s of [-1, 1]) for (const [x, r] of [[-0.036, 0.012], [-0.008, 0.012], [0.02, 0.012], [0.046, 0.009]]) { B.tilt(x, r + 0.001, s * 0.02, PI / 2, 'x'); B.cyl(r, 0.005, 0, 0, 0, R, S.carpaint, 16); B.cyl(r * 0.35, 0.007, 0, 0, 0, 0xf0be3c, m, 8); B.pop(); } for (const s of [-1, 1]) B.rod([-0.036, 0.012, s * 0.0245], [0.02, 0.012, s * 0.0245], 0.0018, 0xd8dee2, m, 5); },
};
export const TOPS = Object.keys(FIG);

export function cupFine(B, tier, top) { FINE = true; try { cup(B, tier, top); } finally { FINE = false; } }
export function cup(B, tier, top) {
  const c = COL[tier] || COL[1], m = K.metal, fig = FIG[top] || FIG.star, s = 1 + (tier - 1) * 0.07;
  if (top === 'loco') { B.box(0.12, 0.022, 0.066, 0, 0.011, 0, 0x5a3620, S.wood); B.box(0.05, 0.01, 0.003, 0, 0.011, 0.0342, COL[3], m); for (const z of [-0.02, 0.02]) B.box(0.116, 0.003, 0.003, 0, 0.0235, z, 0xb4bfc8, m); B.at(0, 0.025, 0); fig(B, tier > 2 ? COL[3] : 0x2f6a4c, m); B.pop(); return; }
  // כן שיש ותג
  B.box(0.078 * s, 0.03, 0.07, 0, 0.015, 0, DARK, S.marble); B.box(0.044, 0.014, 0.003, 0, 0.015, 0.0362, c, m);
  if (tier < 2) { // ארד: עמוד עם הדמות
    polish(B, 0, 0.03, 0, [[0.026, 0], [0.026, 0.006], [0.013, 0.014], [0.011, 0.062], [0.022, 0.072], [0.022, 0.078], [0, 0.078]], 20, c);
    B.at(0, 0.108, 0); fig(B, c, m); B.pop(); return;
  }
  // כסף וזהב: גביע עם ידיות, מכסה, והדמות עליו
  const h = 0.03, y = tier > 2 ? 0.024 : 0.018;
  polish(B, 0, h, 0, [[0.027 * s, 0], [0.027 * s, 0.006], [0.009, 0.016], [0.008, 0.016 + y], [0.017, 0.024 + y], [0.028 * s, 0.032 + y], [0.0355 * s, 0.046 + y], [0.0395 * s, 0.064 + y], [0.041 * s, 0.084 + y], [0.044 * s, 0.09 + y], [0.044 * s, 0.094 + y], [0.02, 0.102 + y], [0.013, 0.108 + y], [0, 0.108 + y]], 24, c);
  for (const e of [-1, 1]) { let p = [e * 0.038 * s, h + 0.082 + y, 0]; for (const [x, v] of [[0.056, 0.086], [0.064, 0.072], [0.058, 0.056], [0.034, 0.046]]) { const q = [e * x * s, h + v + y, 0]; B.rod(p, q, 0.0036, c, m, FINE ? 14 : 6, FINE); p = q; } }
  if (tier > 2) for (let i = 0; i < 9; i++) { const a = PI * 0.12 + (i / 8) * PI * 0.76; B.ball(0.0042, Math.cos(a) * 0.0405, h + 0.062 + y, Math.sin(a) * 0.0405, 0xfff2c4, m, 6, 3); }
  B.at(0, h + 0.108 + y, 0); fig(B, c, m); B.pop();
}
/** מקום ריק: כן כהה בלי גביע */
export const empty = (B) => { B.box(0.07, 0.012, 0.062, 0, 0.006, 0, 0x4a3a2c, S.wood); };
