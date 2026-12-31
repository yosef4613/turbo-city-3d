// בעלי החיים של החווה — דגמים מוכנים לשימוש (מכונה 108). פונקציה אחת לכל חיה, מחזירה BufferGeometry:
//   hen() · rooster() · sheep() · goat() · horse() · farmDog()   ובקובץ farm_more.js: cow() · donkey() · duck()
// והדרך הקצרה — להקה או עדר בקריאת ציור אחת, עם התנהגות פשוטה (אוכלים, מסתכלים, הולכים לאט, מתרחקים מהשחקן):
//   const H = farmHerd('sheep', [{ x, y, z, yaw?, r? (רדיוס השיטוט, מ'), rest? (רובצת) }, …], { seed, ground?: (x, z) => y });
//   scene.add(H.mesh);  H.frame(t, dt, { x, z } | null, night);  H.dispose();
// החומר אחד לכל בעלי החיים במשחק (sharedMaterial): אין תוכנית שיידר נוספת, והוא כבר בחימום של מסך הטעינה.
// קדימה = ‎+z, כמו rotation.y = yaw. הקרקע y=0. בלי צללים, בלי תמונות. פרטים: docs/v2/r7-animals.md
import * as THREE from 'three';
import { Body, RIG, FIX, TINT, COAT, ss, mix, hash, hex } from './kit.js';
import { quad, ear, dog } from './beasts.js';
import { headOf, face, SHEEP, GOAT, SMALL_FACE, bovMuscles } from './heads.js';
import { ATTRS, animalMesh, animalMaterial, put4, pack } from './material.js';

export const low = (T, dy, dz = 0) => T.map((s) => [s[0] + dz, s[1] - dy, s[2], s[3], s[4] || 0]);
// צפיפות חתכים: Catmull-Rom בין החתכים (לצמר)
export function dense(T, k) {
  const out = [], n = T.length, at = (i, j) => T[Math.max(0, Math.min(n - 1, i))][j] || 0;
  for (let i = 0; i + 1 < n; i++) for (let q = 0; q < k; q++) { const t = q / k; out.push([0, 1, 2, 3, 4].map((j) => { const a = at(i - 1, j), b = at(i, j), c = at(i + 1, j), d = at(i + 2, j); const v = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); return j === 2 || j === 3 ? Math.max(0.004, v) : v; })); }
  out.push(T[n - 1]); return out;
}
export const soft = (d) => 0.78 + 0.22 * ss(-0.95, 0.2, d[1]);
// רגליים מקופלות מתחת לגוף רובץ
const foldF = (z, x, r) => [[z - 0.02, 0.2, r * 2, r * 1.2, x], [z, 0.15, r * 1.6, r * 1.1, x], [z + 0.07, 0.085, r * 1.2, r, x], [z + 0.12, 0.045, r, r, x], [z + 0.07, 0.035, r * 0.9, r * 0.9, x], [z, 0.035, r * 0.95, r * 0.95, x], [z - 0.05, 0.035, r * 0.5, r * 0.5, x]];

export function sheep() { // גובה הגב 0.75 מ'; כבשה צמרית
  const HD = headOf({ at: [0.418, 0.822], dir: 0.43, rows: SHEEP }), HEAD = HD.table, dh = [0, -0.3, 0];
  const body = dense([[-0.5, 0.56, 0.03, 0.03], [-0.475, 0.56, 0.115, 0.105], [-0.39, 0.555, 0.19, 0.17], [-0.21, 0.545, 0.222, 0.208], [0, 0.535, 0.228, 0.215], [0.19, 0.545, 0.215, 0.2], [0.33, 0.575, 0.172, 0.158], [0.41, 0.61, 0.1, 0.095], [0.43, 0.625, 0.03, 0.03]], 2);
  const neck = [[0.26, 0.61, 0.15, 0.128], [0.34, 0.68, 0.124, 0.108], [0.41, 0.745, 0.1, 0.09], [0.455, 0.785, 0.079, 0.072], [0.47, 0.81, 0.052, 0.05]];
  const wool = (a) => (u, g, p) => a * (Math.sin(g * 5 + u * 40) * Math.sin(p[2] * 46 + g * 2) + 0.6 * Math.sin(g * 9 - p[2] * 61));
  const fore = [[0.28, 0.5, 0.07, 0.05, 0.095], [0.28, 0.38, 0.044, 0.036, 0.1], [0.285, 0.27, 0.029, 0.026, 0.1], [0.285, 0.15, 0.023, 0.021, 0.1], [0.29, 0.07, 0.027, 0.025, 0.1], [0.3, 0.035, 0.033, 0.029, 0.1], [0.305, 0.002, 0.036, 0.031, 0.1]];
  const hind = [[-0.32, 0.5, 0.1, 0.06, 0.1], [-0.32, 0.38, 0.068, 0.045, 0.108], [-0.345, 0.28, 0.038, 0.03, 0.11], [-0.368, 0.2, 0.027, 0.024, 0.11], [-0.357, 0.09, 0.024, 0.022, 0.11], [-0.345, 0.04, 0.031, 0.027, 0.11], [-0.335, 0.002, 0.036, 0.031, 0.11]];
  return quad({
    body, bodyB: low(body, 0.32), nBody: 16, bump: wool(0.011), neck, neckB: low(neck, 0.3), nNeck: 14, neckBump: wool(0.008), head: HEAD, headShape: HD.shape, nHead: 13, nLeg: 7, dHead: dh, piv: [0.62, 0.3, 0.32, 0.3],
    fore, foreB: foldF(0.24, 0.12, 0.03), hind, hindB: foldF(-0.28, 0.17, 0.032), hoof: hex('#2a2522'), hoofN: 2, lift: 0.7,
    tail: [[-0.47, 0.62, 0.04, 0.045], [-0.52, 0.585, 0.04, 0.045], [-0.545, 0.52, 0.035, 0.04], [-0.548, 0.45, 0.01, 0.012]], tailB: [[-0.47, 0.3, 0.04, 0.045], [-0.52, 0.265, 0.04, 0.045], [-0.545, 0.2, 0.035, 0.04], [-0.548, 0.13, 0.01, 0.012]], wag: 5,
    coat: (u, d, p, part) => [0, part === 'head' || part === 'ear' ? 1 : part === 'fore' || part === 'hind' ? ss(0.12, 0.3, u) : 0, soft(d) * (part === 'body' ? 0.94 + 0.12 * hash(p[2] * 7 + p[1] * 5 + p[0]) : 1)],
    sculpt: { k: 0.045, ao: 0.3, aoR: 0.04, part: { head: { k: 0.02 } }, muscles: bovMuscles(HD, SMALL_FACE.eye, 0.5) },
    extra: (m, hd, coat) => {
      ear(m, hd, [0.052, 0.815, 0.455], [0.15, 0.785, 0.45], 0.032, 0.012, hex('#8a6257'), coat, { round: true, face: [0, -0.4, 1] });
      m.blob([0, 0.86, 0.44], [0.055, 0.045, 0.06], { ...hd, n: 8, col: () => [0, 0, 1, COAT] }); // ציצת צמר על המצח
      face(m, hd, HD, { ...SMALL_FACE, lid: [0, 1, 0.6], lipCol: [0, 1, 0.85], dark: [0.05, 0.03, 0.03] });
    },
  }, 'sheep');
}

export function goat() { // גובה הגב 0.68 מ'; קרניים, זקן וזנב קצר זקוף
  const HD = headOf({ at: [0.418, 0.897], dir: 0.53, rows: GOAT }), HEAD = HD.table, dh = [0, -0.31, 0];
  const body = [[-0.44, 0.565, 0.02, 0.02], [-0.425, 0.562, 0.075, 0.066], [-0.36, 0.55, 0.13, 0.108], [-0.22, 0.525, 0.158, 0.135], [-0.02, 0.505, 0.17, 0.145], [0.16, 0.51, 0.162, 0.13], [0.28, 0.53, 0.138, 0.105], [0.345, 0.55, 0.09, 0.075], [0.365, 0.56, 0.02, 0.02], [0.368, 0.56, 0.0005, 0.0005]];
  const neck = [[0.22, 0.58, 0.12, 0.085], [0.3, 0.67, 0.092, 0.07], [0.37, 0.76, 0.074, 0.06], [0.42, 0.835, 0.06, 0.052], [0.44, 0.868, 0.04, 0.04]];
  const fore = [[0.24, 0.5, 0.07, 0.036, 0.075], [0.24, 0.39, 0.043, 0.031, 0.08], [0.243, 0.28, 0.027, 0.024, 0.08], [0.243, 0.16, 0.02, 0.019, 0.08], [0.248, 0.07, 0.024, 0.022, 0.08], [0.258, 0.035, 0.03, 0.026, 0.08], [0.264, 0.002, 0.034, 0.028, 0.08]];
  const hind = [[-0.3, 0.52, 0.1, 0.046, 0.075], [-0.3, 0.41, 0.068, 0.04, 0.082], [-0.325, 0.3, 0.036, 0.027, 0.084], [-0.357, 0.215, 0.025, 0.022, 0.084], [-0.347, 0.1, 0.021, 0.02, 0.084], [-0.335, 0.04, 0.029, 0.025, 0.084], [-0.326, 0.002, 0.034, 0.028, 0.084]];
  return quad({
    body, bodyB: low(body, 0.34), neck, neckB: low(neck, 0.31), head: HEAD, headShape: HD.shape, nHead: 13, nLeg: 7, dHead: dh, piv: [0.6, 0.26, 0.29, 0.26],
    fore, foreB: foldF(0.2, 0.095, 0.026), hind, hindB: foldF(-0.26, 0.13, 0.029), hoof: hex('#2b2622'), hoofN: 2, lift: 0.75,
    tail: [[-0.42, 0.62, 0.028, 0.03], [-0.455, 0.66, 0.026, 0.032], [-0.475, 0.71, 0.02, 0.026], [-0.478, 0.745, 0.003, 0.003]], tailB: [[-0.42, 0.28, 0.028, 0.03], [-0.455, 0.32, 0.026, 0.032], [-0.475, 0.37, 0.02, 0.026], [-0.478, 0.405, 0.003, 0.003]], wag: 7,
    coat: (u, d, p, part) => [0, part === 'body' ? 0.55 * ss(0.62, 0.35, u) * ss(0.2, 0.4, u) + 0.4 * ss(-0.3, -0.9, d[1]) : part === 'head' ? 0.9 * ss(0.5, 0.2, Math.abs(d[0])) * ss(-0.2, 0.3, d[1]) : part === 'tail' ? 0.7 : part === 'neck' ? 0.1 : 0.75 * ss(0.4, 0.7, u), soft(d)],
    sculpt: { k: 0.045, ao: 0.35, aoR: 0.045, part: { head: { k: 0.022 } }, muscles: [[0.1, 0.55, 0.22, 0.08, 0.11, 0.07, 0.008, 0.16], [0.095, 0.5, -0.3, 0.07, 0.11, 0.08, 0.009, 0.16], [0.12, 0.54, -0.16, 0.07, 0.08, 0.06, -0.008, 0.1], ...bovMuscles(HD, SMALL_FACE.eye, 0.5)] },
    extra: (m, hd, coat) => {
      ear(m, hd, [0.045, 0.885, 0.455], [0.125, 0.845, 0.445], 0.027, 0.01, hex('#9a6f62'), coat, { round: true, face: [0, -0.3, 1], droop: 0.02 });
      const H = [[0.468, 0.925, 0.02, 0.014, 0.022], [0.452, 0.975, 0.0185, 0.0125, 0.03], [0.42, 1.02, 0.0155, 0.0105, 0.041], [0.375, 1.05, 0.0115, 0.008, 0.054], [0.33, 1.055, 0.006, 0.005, 0.066], [0.315, 1.05, 0.001, 0.001, 0.07]];
      m.loft(H, { n: 7, mirror: true, piv: hd.piv, rig: hd.rig, B: hd.sh(H), col: (u) => [...mix(hex('#6d5c48'), hex('#3a3128'), u), FIX] });
      const Z = [[0.612, 0.735, 0.02, 0.016], [0.61, 0.7, 0.017, 0.014], [0.602, 0.66, 0.011, 0.009], [0.598, 0.632, 0.001, 0.001]];
      m.loft(Z, { n: 6, piv: hd.piv, rig: hd.rig, B: hd.sh(Z), col: () => [0, 0.95, 0.95, COAT] });
      face(m, hd, HD, { ...SMALL_FACE, lid: [0, 0, 0.6], lipCol: [0, 0.1, 0.8], dark: [0.06, 0.035, 0.03] });
    },
  }, 'goat');
}

import { horse, draft } from './horse.js';
export { horse, draft };
export const farmDog = () => dog({ farm: true });

function chicken(cock) { // תרנגולת 0.4 מ', תרנגול 0.55 מ' עם זנב קשתות וכרבולת גדולה
  const m = new Body(), P = [0.29, 0.07, 0.29, 0.07], red = hex('#b8231d'), R = hex('#a9713c'), DK = hex('#2a2320'), G = hex('#12332a'), Y = hex('#d9a03a');
  const rig = (a, b) => (u) => [RIG.head, ss(a, b, u), 1, 0], hd = { piv: P, rig: () => [RIG.head, 1, 1, 0] }, nz = (p) => 0.86 + 0.28 * hash(Math.round(p[2] * 60) * 3 + Math.round(p[1] * 60) * 7 + Math.round(p[0] * 60));
  m.loft([[-0.17, 0.29, 0.02, 0.02], [-0.15, 0.27, 0.06, 0.05], [-0.09, 0.235, 0.095, 0.08], [-0.02, 0.215, 0.108, 0.092], [0.05, 0.22, 0.103, 0.088], [0.085, 0.25, 0.076, 0.068], [0.092, 0.285, 0.03, 0.03]], { n: 12, col: (u, d, p) => { const k = nz(p), c = cock ? mix(DK, R, ss(-0.1, 0.5, d[1])) : R; return [c[0] * k, c[1] * k, c[2] * k, TINT]; } });
  m.loft([[0.05, 0.255, 0.085, 0.072], [0.085, 0.305, 0.06, 0.053], [0.1, 0.35, 0.04, 0.037], [0.106, 0.385 * (cock ? 1.05 : 1), 0.031, 0.029], [0.118, 0.41 * (cock ? 1.06 : 1), 0.03, 0.028], [0.138, 0.415 * (cock ? 1.06 : 1), 0.025, 0.023], [0.155, 0.41 * (cock ? 1.06 : 1), 0.013, 0.013], [0.158, 0.408 * (cock ? 1.06 : 1), 0.003, 0.003]], { n: 10, piv: P, rig: rig(0, 0.5), col: (u, d, p) => { const k = nz(p), c = u > 0.68 ? red : cock ? mix(Y, R, ss(0.1, 0.4, 0.4 - u)) : mix(R, Y, 0.3); return [c[0] * k, c[1] * k, c[2] * k, u > 0.68 ? FIX : TINT]; } });
  const hy = cock ? 0.435 : 0.411;
  m.loft([[0.15, hy, 0.011, 0.0095], [0.17, hy - 0.004, 0.008, 0.007], [0.186, hy - 0.011, 0.001, 0.001]], { n: 6, ...hd, col: () => [0.85, 0.62, 0.22, FIX] });
  m.eye([0.0235, hy + 0.008, 0.131], 0.0062, hex('#e08a22'), { ...hd, fwd: 0.1, pupil: 0.7, glint: false });
  const cb = cock ? 1.7 : 1; // כרבולת משוננת, וכפולות הסנטר
  for (let i = 0; i < 4; i++) { const z = 0.1 + i * 0.0165, h0 = (0.022 + 0.012 * Math.sin((i + 0.6) * 0.8)) * cb; m.loft([[z, hy + 0.015, 0.0125, 0.0055], [z - 0.002, hy + 0.024 + h0 * 0.5, 0.0095, 0.0045], [z - 0.006, hy + 0.024 + h0, 0.0015, 0.0015]], { n: 5, ...hd, col: () => [...red, FIX] }); }
  m.blob([0.0075, hy - 0.03 * (cock ? 1.25 : 1), 0.148], [0.0055, 0.017 * (cock ? 1.5 : 1), 0.0085], { ...hd, mirror: true, n: 6, k: 4, col: () => [...red, FIX] });
  // זנב
  if (cock) for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.012, a = i % 3, L = 0.18 + a * 0.045, S = []; for (let k = 0; k <= 5; k++) { const t = k / 5; S.push([-0.13 - L * 0.95 * t, 0.29 + 0.2 * Math.sin(t * 2.45) * (1 + a * 0.12), 0.024 * (1 - t * 0.6) + 0.001, 0.0075 * (1 - t * 0.8) + 0.0006, x * (1 + t * 1.4)]); } S[5][2] = 0.002; m.loft(S, { n: 6, rig: (u) => [RIG.tail, u * 0.35, 1.6, 0], col: (u) => [...mix(G, [0.05, 0.09, 0.13], u), FIX] }); }
  else m.loft([[-0.12, 0.275, 0.055, 0.045], [-0.17, 0.33, 0.055, 0.032], [-0.2, 0.385, 0.045, 0.02], [-0.212, 0.42, 0.004, 0.004]], { n: 8, col: (u, d, p) => { const c = mix(R, DK, ss(0.3, 0.8, u)), k = nz(p); return [c[0] * k, c[1] * k, c[2] * k, TINT]; } });
  // כנפיים: צמודות (A), פרושות מעט לנפנוף (B)
  m.loft([[0.07, 0.265, 0.025, 0.012, 0.068], [0.045, 0.26, 0.052, 0.022, 0.0855], [-0.01, 0.25, 0.062, 0.022, 0.0935], [-0.07, 0.247, 0.05, 0.016, 0.0855], [-0.13, 0.255, 0.028, 0.009, 0.065], [-0.165, 0.262, 0.003, 0.002, 0.052]], { n: 8, mirror: true, hint: [1, 0, 0], hintB: [0, 1, 0], pivMir: true, piv: [0.07, 0.28, 0, 0], rig: (u) => [RIG.wing, ss(0, 0.5, u), 0.5 * u, 0],
    B: [[0.03, 0.275, 0.05, 0.014, 0.06], [0.035, 0.285, 0.062, 0.014, 0.11], [0.03, 0.29, 0.062, 0.012, 0.16], [0.015, 0.292, 0.052, 0.009, 0.205], [-0.005, 0.292, 0.035, 0.006, 0.24], [-0.015, 0.292, 0.004, 0.002, 0.258]], col: (u, d, p) => { const c = mix(mix(R, DK, cock ? 0.1 : 0.25), cock ? G : DK, ss(0.55, 0.8, u)), k = nz(p); return [c[0] * k, c[1] * k, c[2] * k, TINT]; } });
  const col = [0.8, 0.58, 0.2, FIX], o = { mirror: true, offM: Math.PI, n: 6 }, lg = (u) => [RIG.leg, 0.2 + 0.8 * u, 0, 0.9], x = 0.042;
  m.loft([[0, 0.17, 0.035, 0.03, x], [0, 0.125, 0.018, 0.017, x], [-0.012, 0.09, 0.0075, 0.0075, x], [0, 0.01, 0.0065, 0.0065, x]], { ...o, rig: lg, col: (u) => (u < 0.3 ? [...R, FIX] : col) });
  for (const [a, l] of [[0.5, 0.9], [0, 1], [-0.5, 0.9], [3.14, 0.5]]) { const L = 0.058 * l, dx = Math.sin(a), dz = Math.cos(a); m.loft([[0, 0.009, 0.006, 0.006, x], [dz * L * 0.6, 0.0065, 0.005, 0.005, x + dx * L * 0.6], [dz * L, 0.003, 0.001, 0.001, x + dx * L]], { ...o, n: 4, rig: () => [RIG.leg, 1, 0, 0.9], col: () => col }); }
  return m.build(cock ? 'rooster' : 'hen');
}
export const hen = () => chicken(false);
export const rooster = () => chicken(true);

// ---------- גוונים: [ראשי, עוצמת גוון, שני, לבן] — sRGB; לכל מופע אחד מהם ----------
export const LOOKS = {
  hen: [['#ffffff', 0, '#ffffff', 0], ['#f4efe6', 0.95, '#ffffff', 0], ['#3a3230', 0.85, '#ffffff', 0], ['#c98f55', 0.5, '#ffffff', 0]],
  rooster: [['#ffffff', 0, '#ffffff', 0]],
  sheep: [['#e9e1cf', 0, '#2e2723', 0.5], ['#efe8da', 0, '#d9cbb5', 0.5], ['#5a4a3d', 0, '#2c2420', 0.5]],
  goat: [['#8a5a33', 0, '#f1ebdf', 0.6], ['#e8e1d2', 0, '#ffffff', 0.5], ['#3a302a', 0, '#efe8da', 0.55]],
  horse: [['#6b3a1e', 0, '#17110e', 0.5], ['#b98d56', 0, '#efe3c8', 0.5], ['#2b211c', 0, '#15100e', 0.5], ['#ece8de', 0, '#d2cbbd', 0.5], ['#8d8d92', 0, '#38383d', 0.5], ['#93501f', 0, '#ecd6a4', 0.5]],
  draft: [['#4a2a1a', 0, '#efe7d8', 0.5], ['#23201f', 0, '#f2ede2', 0.5], ['#8a4a22', 0, '#f0e2c4', 0.5], ['#77787d', 0, '#e9e7e2', 0.5]],
  gazelle: [['#b98352', 0, '#f3ece0', 0.55]], // m37 (st8_road.js): הדגם עצמו ב-wild2.js, מגיע ב-o.make
  farmDog: [['#1d1a19', 0, '#f2ede4', 0.6], ['#7a4422', 0, '#f2ede4', 0.55]],
};
const MAKE = { hen, rooster, sheep, goat, horse, draft, farmDog };
const lin = new THREE.Color();
export function setLook(g, i, look, seed) {
  lin.set(look[0]); const a = pack(lin.r, lin.g, lin.b); lin.set(look[2]);
  put4(g.iC, i, a, look[1], pack(lin.r, lin.g, lin.b), look[3] + (seed - 0.5) * 0.12);
}

let shared = null;
/** החומר המשותף (גם systems/animals משתמשת בו) */
export function sharedMaterial() { return shared || (shared = animalMaterial()); }

// מהירות, צעד (מ'), תדירות, ראש למטה באכילה, מרחק בריחה, קנה מידה
const GAIT = { hen: [0.35, 0.035, 9, 1.25, 2.4, 1], rooster: [0.3, 0.04, 8, 1.1, 2.4, 1], sheep: [0.55, 0.13, 5, 1.15, 3.5, 1], goat: [0.65, 0.13, 6, 1.1, 3, 1], gazelle: [0.95, 0.17, 6, 1.2, 0, 1.15], horse: [0.9, 0.3, 4, 1.35, 4, 1], draft: [0.8, 0.3, 3.6, 1.35, 4, 1], farmDog: [1.2, 0.13, 8, 0.5, 0, 1] };
/** עדר בקריאת ציור אחת. frame רצה רק כשקוראים לה (הקורא מחליט על הטווח); בלי הקצאות בפריים */
export function farmHerd(kind, spots, o = {}) {
  const geo = (o.make || MAKE[kind])(), n = spots.length, mesh = animalMesh(geo, sharedMaterial(), n, 'farm-' + kind), G = GAIT[kind], L = LOOKS[kind], at = geo.attributes, seed = o.seed || 1;
  const S = spots.map((s, i) => { const f = hash(seed + i * 3.7); setLook(at, i, L[Math.floor(hash(seed * 2 + i * 9.1) * L.length)], f); return { hx: s.x, hz: s.z, x: s.x, y: s.y || 0, z: s.z, yaw: s.yaw ?? f * 6.28, r: s.r ?? 4, rest: !!s.rest, tx: s.x, tz: s.z, st: 0, t: f * 6, ph: f * 6, amp: 0, eat: 0, look: 0, f, k: G[5] * (0.92 + 0.16 * hash(i + seed)) }; });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), C = new THREE.Vector3(); let k = 1;
  mesh.count = n;
  return {
    mesh, geo, list: S,
    frame(t, dt, player = null, night = false) {
      shared.userData.time.value = t % 1000;
      for (let i = 0; i < n; i++) {
        const a = S[i]; a.t -= dt; let sp = 0;
        if (!a.rest) {
          const dx = player ? a.x - player.x : 99, dz = player ? a.z - player.z : 99, d = Math.sqrt(dx * dx + dz * dz);
          if (d < G[4] && G[4] > 0) { a.st = 2; a.t = 1.2; const q = 1 / (d || 1); a.tx = a.x + dx * q * 3; a.tz = a.z + dz * q * 3; const ex = a.tx - a.hx, ez = a.tz - a.hz, e = Math.sqrt(ex * ex + ez * ez); if (e > a.r) { a.tx = a.hx + (ex / e) * a.r - dz * q; a.tz = a.hz + (ez / e) * a.r + dx * q; } }
          else if (a.t <= 0) { k = (k * 16807) % 2147483647; const h = k / 2147483647; if (a.st || h < 0.55 || night) { a.st = 0; a.t = 4 + h * 9; a.look = h; } else { a.st = 1; a.t = 6; const w = h * 40; a.tx = a.hx + Math.sin(w) * a.r * h; a.tz = a.hz + Math.cos(w) * a.r * h; } }
          if (a.st) { const ex = a.tx - a.x, ez = a.tz - a.z, e = Math.sqrt(ex * ex + ez * ez); if (e < 0.15) { a.st = 0; a.t = 5; } else { let w = Math.atan2(ex, ez) - a.yaw; w -= Math.round(w / 6.28318) * 6.28318; const m = a.st === 2 ? 4 : 1.6; a.yaw += Math.max(-m * dt, Math.min(m * dt, w)); sp = G[0] * (a.st === 2 ? 3 : 1) * Math.max(0.15, Math.cos(w)); a.x += Math.sin(a.yaw) * sp * dt; a.z += Math.cos(a.yaw) * sp * dt; if (o.ground) a.y = o.ground(a.x, a.z); } }
        }
        const q = Math.min(1, dt * 4); a.amp += ((sp > 0 ? G[1] * (a.st === 2 ? 1.4 : 1) : 0) - a.amp) * q; a.ph += dt * G[2] * (a.st === 2 ? 2 : 1); a.eat += ((!sp && !a.rest && a.look > 0.18 ? 1 : 0) - a.eat) * q * 0.5;
        const nib = kind === 'hen' || kind === 'rooster' ? 0.5 + 0.5 * Math.sin(t * 5 + a.f * 30) : 0.94 + 0.06 * Math.sin(t * 3 + a.f * 30);
        put4(at.iA, i, a.ph % 628.318, a.amp, a.rest ? 1 : 0, a.f); put4(at.iB, i, a.eat * G[3] * nib, (1 - a.eat) * 0.5 * Math.sin(t * 0.4 + a.f * 20), kind === 'horse' ? 0.05 : 0.03, 0);
        M.compose(P.set(a.x, a.y, a.z), Q.setFromAxisAngle(U, a.yaw), C.set(a.k, a.k, a.k)); M.toArray(mesh.instanceMatrix.array, i * 16);
      }
      mesh.instanceMatrix.needsUpdate = true; at.iA.needsUpdate = true; at.iB.needsUpdate = true;
    },
    dispose() { mesh.removeFromParent(); geo.dispose(); mesh.dispose(); },
  };
}
export { ATTRS };
