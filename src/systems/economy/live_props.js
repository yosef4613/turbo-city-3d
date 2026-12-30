// מה שרואים ליד עסק שקורה בו משהו: ארגזים של משלוח, ארון חשמל פתוח ומהבהב, שלולית ודלי. קנבס אחד, ובחומר של שלטי העיר
// (city/signs.js — אותה תוכנית שיידר). כל אירוע — רשת אחת; ארגז שמרימים — רשת קטנה משלו.
import * as THREE from 'three';
import { signMaterial, signGeometry } from '../city/signs.js';
import { order } from './owner_sign.js';

const S = 512, C = 128; // אטלס 4×4 תאים
const CELL = { side: [0, 0], top: [1, 0], front: [2, 0], metal: [3, 0], panel: [0, 1], water: [1, 1], lamp: [2, 1], bucket: [3, 1], cone: [0, 2],
  white: [1, 2], flame: [2, 2], leather: [3, 2], red: [0, 3], dark: [1, 3], blue: [2, 3], smoke: [3, 3] }; // r8-life: אלונקה, להבה, ארנק, כבלים
let mat = null, tex = null;

function paint(g) {
  const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const crate = (ox) => { R('#b98a52', ox, 0, C, C); for (let i = 0; i < 4; i++) { R(i % 2 ? '#c39660' : '#ad7f49', ox, i * 32, C, 30); R('#6d4a26', ox, i * 32 + 30, C, 2); } R('#8d6334', ox, 0, 13, C); R('#8d6334', ox + C - 13, 0, 13, C); for (const y of [16, 48, 80, 112]) { R('#e4d6b8', ox + 5, y, 3, 3); R('#e4d6b8', ox + C - 8, y, 3, 3); } };
  crate(0); crate(2 * C);
  R('#cda06a', C, 0, C, C); for (let i = 0; i < 5; i++) R('#6d4a26', C + i * 26 + 23, 0, 3, C); R('#8d6334', C, 54, C, 18);
  R('#f5efe0', 2 * C + 26, 34, 76, 58); R('#14161a', 2 * C + 34, 42, 60, 8); for (let i = 0; i < 13; i++) R('#14161a', 2 * C + 34 + i * 4.6, 60, i % 3 ? 2 : 3.4, 24); // תווית
  R('#8f989f', 3 * C, 0, C, C); R('#a7b0b6', 3 * C + 4, 4, C - 8, C - 8); // מתכת
  // ארון חשמל פתוח: מפסקים, חוטים, ושניים שקפצו
  R('#59626a', 0, C, C, C); R('#2a2f35', 8, C + 8, C - 16, C - 16);
  for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { const down = (r === 0 && i === 2) || (r === 1 && i === 4); R('#e9ecee', 16 + i * 16, C + 22 + r * 46, 12, 28); R(down ? '#d8402c' : '#2c3238', 19 + i * 16, C + (down ? 38 : 26) + r * 46, 6, 9); }
  g.lineWidth = 3; for (const [c, x, k] of [['#e0a21c', 40, 14], ['#2f74c4', 62, -16], ['#cf3b2c', 84, 10]]) { g.strokeStyle = c; g.beginPath(); g.moveTo(x, C + 98); g.quadraticCurveTo(x + k, C + 108, x + k / 2, C + 120); g.stroke(); }
  // מים: כתם עם שוליים שקופים (alphaTest של החומר)
  { const cx = C + 64, cy = C + 64; g.fillStyle = '#6f9fb8'; g.beginPath(); for (let i = 0; i <= 26; i++) { const a = (i / 26) * Math.PI * 2, r = 50 + 9 * Math.sin(a * 3 + 1) + 5 * Math.sin(a * 5); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.fill(); g.fillStyle = '#a9cfe0'; g.beginPath(); g.ellipse(cx - 14, cy - 16, 22, 9, -0.5, 0, 7); g.fill(); g.fillStyle = '#8fbdd2'; g.beginPath(); g.ellipse(cx + 18, cy + 18, 15, 6, 0.4, 0, 7); g.fill(); }
  { const q = g.createRadialGradient(2 * C + 64, C + 64, 6, 2 * C + 64, C + 64, 70); q.addColorStop(0, '#ffe9c9'); q.addColorStop(0.3, '#ff5a36'); q.addColorStop(1, '#a01a10'); g.fillStyle = q; g.fillRect(2 * C, C, C, C); }
  R('#2f7fc4', 3 * C, C, C, C); R('#5fa3dc', 3 * C + 20, C, 18, C); R('#1f5f98', 3 * C, C, C, 12);
  R('#e8641c', 0, 2 * C, C, C); R('#f6f2ea', 0, 2 * C + 44, C, 30);
  // r8-life (systems/life/things.js)
  R('#eceae2', C, 2 * C, C, C); for (let i = 0; i < 6; i++) R('#dcd9cf', C, 2 * C + 10 + i * 21, C, 3);
  { const x = 2 * C, y = 2 * C, f = (c, k, h) => { g.fillStyle = c; g.beginPath(); g.moveTo(x + 64 - 46 * k, y + 126); g.quadraticCurveTo(x + 64 - 58 * k, y + 126 - 60 * h, x + 64 - 26 * k, y + 126 - 82 * h); g.quadraticCurveTo(x + 64 - 24 * k, y + 126 - 60 * h, x + 64 - 10 * k, y + 126 - 66 * h); g.quadraticCurveTo(x + 64 - 14 * k, y + 126 - 100 * h, x + 64 + 8 * k, y + 126 - 122 * h); g.quadraticCurveTo(x + 64 + 6 * k, y + 126 - 90 * h, x + 64 + 24 * k, y + 126 - 74 * h); g.quadraticCurveTo(x + 64 + 32 * k, y + 126 - 84 * h, x + 64 + 34 * k, y + 126 - 92 * h); g.quadraticCurveTo(x + 64 + 62 * k, y + 126 - 50 * h, x + 64 + 46 * k, y + 126); g.fill(); }; f('#e2481a', 1, 1); f('#ff8a22', 0.72, 0.74); f('#ffd75a', 0.42, 0.48); }
  R('#6b3d1f', 3 * C, 2 * C, C, C); R('#8a5530', 3 * C + 8, 2 * C + 8, C - 16, C - 16); R('#4a2812', 3 * C + 8, 2 * C + 60, C - 16, 5); R('#e6c15a', 3 * C + 54, 2 * C + 52, 20, 20);
  R('#c62f28', 0, 3 * C, C, C); R('#24272c', C, 3 * C, C, C); R('#2c62b8', 2 * C, 3 * C, C, C); for (const [c, x, y, r] of [['#77787c', 64, 72, 44], ['#84858a', 36, 60, 28], ['#8b8c91', 92, 62, 30], ['#97989d', 62, 42, 32], ['#a7a8ad', 76, 36, 16]]) { g.fillStyle = c; g.beginPath(); g.arc(3 * C + x, 3 * C + y, r, 0, 7); g.fill(); } // ענן עשן (הרקע שקוף)
}
export function propMaterial() {
  if (mat) return mat;
  const cv = document.createElement('canvas'); cv.width = cv.height = S; paint(cv.getContext('2d'));
  tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  mat = signMaterial(tex);
  return mat;
}
export function builder() {
  const P = [], N = [], UV = [], E = [];
  let ox = 0, oy = 0, oz = 0, c = 1, s = 0;
  const T = (p) => [ox + p[0] * c - p[2] * s, oy + p[1], oz + p[0] * s + p[2] * c];
  const quad = (a, b, d, e, n, cell, em = 0.02) => {
    const [cx, cy] = CELL[cell], u0 = (cx * C + 1.5) / S, u1 = ((cx + 1) * C - 1.5) / S, v1 = 1 - (cy * C + 1.5) / S, v0 = 1 - ((cy + 1) * C - 1.5) / S;
    const Q = [a, b, d, e].map(T), W = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], nn = [n[0] * c - n[2] * s, n[1], n[0] * s + n[2] * c];
    for (const k of order(Q[0], Q[1], Q[2], nn)) { P.push(...Q[k]); N.push(...nn); UV.push(...W[k]); E.push(em, em); }
  };
  const B = {
    at(x, y, z, h = 0) { ox = x; oy = y; oz = z; c = Math.cos(h); s = Math.sin(h); return B; },
    // תיבה: מרכז התחתית. cells: [צדדים, למעלה, חזית (‎+z)]
    box(x, y, z, w, h, d, side, top = side, front = side, em) {
      const a = w / 2, b = d / 2, y1 = y + h;
      quad([x - a, y, z + b], [x + a, y, z + b], [x + a, y1, z + b], [x - a, y1, z + b], [0, 0, 1], front, em);
      quad([x + a, y, z - b], [x - a, y, z - b], [x - a, y1, z - b], [x + a, y1, z - b], [0, 0, -1], side, em);
      quad([x + a, y, z + b], [x + a, y, z - b], [x + a, y1, z - b], [x + a, y1, z + b], [1, 0, 0], side, em);
      quad([x - a, y, z - b], [x - a, y, z + b], [x - a, y1, z + b], [x - a, y1, z - b], [-1, 0, 0], side, em);
      quad([x - a, y1, z + b], [x + a, y1, z + b], [x + a, y1, z - b], [x - a, y1, z - b], [0, 1, 0], top, em);
      return B;
    },
    flat(x, y, z, r, cell) { quad([x - r, y, z + r], [x + r, y, z + r], [x + r, y, z - r], [x - r, y, z - r], [0, 1, 0], cell); return B; },
    tube(x, y, z, r0, r1, h, cell, n = 10) {
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, m = (a + b) / 2; quad([x + Math.cos(b) * r0, y, z + Math.sin(b) * r0], [x + Math.cos(a) * r0, y, z + Math.sin(a) * r0], [x + Math.cos(a) * r1, y + h, z + Math.sin(a) * r1], [x + Math.cos(b) * r1, y + h, z + Math.sin(b) * r1], [Math.cos(m), 0, Math.sin(m)], cell); }
      return B;
    },
    quad: (a, b, d, e, n, cell, em) => { quad(a, b, d, e, n, cell, em); return B; },
    mesh(name, shadow = false) { const m = new THREE.Mesh(signGeometry(P, N, UV, E), propMaterial()); m.name = name; m.castShadow = shadow; m.receiveShadow = true; m.userData.tcShadowSet = true; return m; },
  };
  return B;
}
export const CRATE = { w: 0.52, h: 0.36, d: 0.4 };
/** ארגז אחד, מרכזו בראשית (כמו חפץ של player.setAction) */
export const crateMesh = () => builder().box(0, -CRATE.h / 2, 0, CRATE.w, CRATE.h, CRATE.d, 'side', 'top', 'front').mesh('biz-crate');
/** ארגזים בערימות: list — [{x, y, z, h}] */
export function cratesMesh(list, shadow) {
  const B = builder();
  for (const q of list) B.at(q.x, q.y, q.z, q.h).box(0, 0, 0, CRATE.w, CRATE.h, CRATE.d, 'side', 'top', 'front');
  return B.mesh('biz-crates', shadow);
}
/** תקלה: 'box' — ארון חשמל על הקיר עם דלת פתוחה ונורה; 'leak' — צינור, שלולית, דלי וקונוס. h — הכיוון החוצה מהקיר (‎+z מקומי) */
export function faultMesh(kind, x, y, z, h) {
  const B = builder().at(x, y, z, h);
  if (kind === 'box') B.box(0, 1.0, 0.09, 0.62, 0.8, 0.18, 'metal', 'metal', 'panel').box(-0.6, 1.0, 0.2, 0.56, 0.8, 0.03, 'metal').box(0, 1.84, 0.1, 0.13, 0.12, 0.13, 'lamp', 'lamp', 'lamp', 1.5);
  else B.box(0, 0, 0.07, 0.09, 1.5, 0.09, 'metal').box(0.18, 1.42, 0.07, 0.45, 0.09, 0.09, 'metal').tube(0.42, 0, 0.42, 0.13, 0.17, 0.3, 'bucket').flat(0.2, 0.02, 0.85, 0.95, 'water');
  B.box(1.15, 0, 0.9, 0.36, 0.04, 0.36, 'cone').tube(1.15, 0.04, 0.9, 0.14, 0.03, 0.5, 'cone');
  return B.mesh('biz-fault');
}
/** הנורה / הטיפות: רשת קטנה שזזה או מהבהבת */
export const dropMesh = () => builder().box(0, 0, 0, 0.035, 0.07, 0.035, 'water').mesh('biz-drop');
export const glowMesh = () => builder().box(0, 0, 0, 0.17, 0.16, 0.17, 'lamp', 'lamp', 'lamp', 3).mesh('biz-glow');
