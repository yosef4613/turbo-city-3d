// מוסך טורבו גדל — חפצים קטנים בחומר החזיתות של העיר (צבע לקודקוד): זרועות מתקן ההרמה, ומכונאי בסרבל שמזיז ידיים (קבוצה: גוף + 2 זרועות על ציר הכתף). הכיוון המקומי: האורך לאורך z.
import { badge } from './badge.js';
import * as THREE from 'three';
import { Geo, col } from '../geo.js';
import { K } from '../materials.js';

const P0 = [K.PLAIN, 0, 3, 0];

// זרועות מתקן ההרמה: שתי קורות לאורך + 4 זרועות אל נקודות ההרמה (הרכב יושב עליהן) — נוספות לבונה g
export function liftArms(g) {
  const y = 0.06, c = col('#d9b52c'), d = col('#3a3f44');
  for (const s of [-1, 1]) {
    g.box(s * 1.32, 0, 0, 0.22, 0.6, 0.22, 0, d, P0);
    g.beam(s * 1.3, y + 0.1, 0, s * 0.75, y + 0.1, -1.25, 0.12, c, P0);
    g.beam(s * 1.3, y + 0.1, 0, s * 0.75, y + 0.1, 1.25, 0.12, c, P0);
    for (const z of [-1.25, 1.25]) g.cyl(s * 0.75, y + 0.06, z, 0.12, 0.12, 0.12, 8, d, P0);
  }
}
export function liftGeo() { const g = new Geo(256); liftArms(g); return g.build(); }

// מכונאי: גוף (רגליים, סרבל, ראש, כובע) + שתי זרועות שמזיזות כלים. update(T) — תנועת עבודה (לכל אחד קצב אחר)
const SKIN = ['#c99673', '#b98a66', '#d6a582', '#a87a58'];
let mechN = 0;
// גוף מעוגל לאורך y: טבעות [y, rx, rz, x, z, צבע?] — דמות בצורת אדם ולא בקופסאות (r4-gfx-inside2)
function loft(g, rings, seg, c) {
  const at = (r, k) => { const a = (k / seg) * 6.28319; return [(r[3] || 0) + Math.cos(a) * r[1], r[0], (r[4] || 0) + Math.sin(a) * r[2]]; };
  for (let i = 0; i + 1 < rings.length; i++) {
    const A = rings[i], B = rings[i + 1], cc = A[5] || c, sl = ((A[1] + A[2]) - (B[1] + B[2])) / 2 / (Math.abs(B[0] - A[0]) || 0.02);
    for (let k = 0; k < seg; k++) {
      const nn = (t) => { const a = (t / seg) * 6.28319, x = Math.cos(a), z = Math.sin(a), l = Math.hypot(1, sl); return [x / l, sl / l, z / l]; };
      const a0 = at(A, k), a1 = at(A, k + 1), b0 = at(B, k), b1 = at(B, k + 1), n0 = nn(k), n1 = nn(k + 1);
      const V = (p, n) => g.v(p[0], p[1], p[2], n[0], n[1], n[2], cc[0], cc[1], cc[2], 0, 0, K.PLAIN, 0, 3, 0);
      V(a0, n0); V(b1, n1); V(a1, n1); V(a0, n0); V(b0, n0); V(b1, n1);
    }
  }
}
const HAIR = ['#2e241d', '#1e1713', '#6b5440', '#8d8a84'];
export function mechanic(mat, suit = '#2d5f8a') {
  const n = mechN++;
  const grp = new THREE.Group();
  const g = new Geo(2048);
  const sc = col(suit), sd = col(suit, 0.72), skin = col(SKIN[n % SKIN.length]), boot = col('#1e1a16'), hair = col(HAIR[(n * 3) % 4]), S = 8;
  for (const s of [-1, 1]) {
    g.box(s * 0.105, 0, -0.045, 0.11, 0.28, 0.09, 0, boot, P0);
    loft(g, [[0.07, 0.062, 0.07, s * 0.105, 0], [0.45, 0.07, 0.078, s * 0.1, -0.01], [0.52, 0.075, 0.082, s * 0.098, -0.015], [0.86, 0.098, 0.11, s * 0.09, 0], [0.95, 0.09, 0.1, s * 0.08, 0]], S, sd);
  }
  loft(g, [[0.86, 0.175, 0.118], [0.97, 0.18, 0.125], [1.1, 0.19, 0.122], [1.28, 0.208, 0.125], [1.4, 0.19, 0.11], [1.47, 0.085, 0.075], [1.5, 0.055, 0.055]], 10, sc);
  g.box(0, 0.93, 0, 0.375, 0.262, 0.05, 0, col('#2a2119'), P0); g.box(0, 0.935, -0.135, 0.06, 0.012, 0.04, 0, col('#c9ced2'), P0);   // חגורה ואבזם
  g.box(0.15, 0.78, -0.1, 0.09, 0.05, 0.16, 0, col('#5a4028'), P0); g.box(0.16, 0.88, -0.115, 0.018, 0.018, 0.12, 0, col('#c9ced2'), P0); // נרתיק כלים
  g.box(0.085, 1.22, -0.122, 0.1, 0.014, 0.1, 0, sd, P0); badge(g, -0.085, 1.27, -0.129, 0.04); badge(g, 0, 1.28, 0.128, 0.085, 1);              // כיס, והסמל על החזה ועל הגב
  for (const s of [-1, 1]) g.box(s * 0.1, 1.0, -0.117, 0.035, 0.02, 0.42, 0, sd, P0);                                                 // כתפיות
  loft(g, [[1.44, 0.058, 0.06, 0, 0.005], [1.55, 0.056, 0.058, 0, 0]], S, skin);
  loft(g, [[1.52, 0.045, 0.055, 0, -0.022], [1.555, 0.074, 0.088, 0, -0.012], [1.62, 0.088, 0.104, 0, -0.002], [1.7, 0.092, 0.11], [1.74, 0.09, 0.108]], 10, skin);
  if (n % 3 !== 1) loft(g, [[1.505, 0.04, 0.05, 0, -0.04], [1.55, 0.079, 0.092, 0, -0.018], [1.6, 0.0905, 0.1, 0, -0.008]], 10, hair);     // זקן
  g.box(0, 1.6, -0.122, 0.028, 0.035, 0.05, 0, skin, P0);                                                                             // אף
  for (const s of [-1, 1]) { g.box(s * 0.035, 1.652, -0.106, 0.024, 0.012, 0.014, 0, col('#1a1512'), P0); g.box(s * 0.036, 1.676, -0.107, 0.04, 0.012, 0.009, 0, hair, P0); g.box(s * 0.094, 1.61, 0.005, 0.014, 0.035, 0.055, 0, skin, P0); }
  loft(g, [[1.6, 0.0925, 0.075, 0, 0.04], [1.7, 0.096, 0.095, 0, 0.02]], 10, hair);
  loft(g, [[1.69, 0.098, 0.118], [1.74, 0.1, 0.12], [1.79, 0.082, 0.1], [1.815, 0.03, 0.04], [1.818, 0.001, 0.001]], 10, sc);               // כובע
  g.box(0, 1.69, -0.155, 0.16, 0.1, 0.014, 0, sd, P0);
  const body = new THREE.Mesh(g.build(), mat);
  grp.add(body);
  const arm = () => {
    const a = new Geo(512);
    loft(a, [[-0.66, 0.02, 0.026, 0, -0.012, skin], [-0.6, 0.036, 0.042, 0, -0.008, skin], [-0.53, 0.032, 0.034, 0, 0, sd], [-0.5, 0.045, 0.047], [-0.28, 0.052, 0.054], [0, 0.064, 0.066], [0.05, 0.035, 0.036], [0.055, 0.001, 0.001]], S, sc);
    a.box(0, -0.68, -0.05, 0.022, 0.2, 0.012, 0, col('#c9ced2'), P0); a.box(0, -0.685, -0.155, 0.045, 0.045, 0.02, 0, col('#c9ced2'), P0); // מפתח ברגים
    const m = new THREE.Mesh(a.build(), mat);
    const piv = new THREE.Group(); piv.add(m); return piv;
  };
  const L = arm(), R = arm();
  L.position.set(-0.235, 1.37, 0); R.position.set(0.235, 1.37, 0);
  grp.add(L, R);
  const ph = n * 1.7, rate = 2.2 + (n % 3) * 0.6;
  return {
    group: grp,
    update(T) {
      const w = T * rate + ph;
      // עבודה מול הרכב: הזרועות קדימה (למעלה ולמטה), הגוף מתכופף מעט, ולפעמים מסתובב לכלים
      R.rotation.x = 1.15 + Math.sin(w) * 0.35;
      L.rotation.x = 0.9 + Math.sin(w * 0.5 + 1) * 0.2;
      body.rotation.x = -0.06 + Math.sin(w * 0.25) * 0.04;
      const turn = Math.sin(T * 0.11 + ph);
      L.rotation.z = 0.05; R.rotation.z = -0.05;
      if (turn > 0.92) { R.rotation.x = 0.3; L.rotation.x = 0.2; }
    },
  };
}
