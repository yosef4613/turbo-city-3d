// החווה — מטע התפוחים והעצים: גזע וליבה ברשת הקירות, כרטיסי עלים באטלס השלטים, תפוחים ברשת משלהם. (החיות — herd.js)
import * as THREE from 'three';
import { ORCHARD, FARM as F, farmW } from '../../shared/farm.js';
import { Geo, P0, col, hash1 } from './site_kit.js';

// מקומות העצים (מקומי): אינדקס = שורה·cols + עמודה. site.trees נותן אותם למערכת
export function orchardTrees() {
  const o = ORCHARD, du = (o.u1 - o.u0) / o.cols, dv = (o.v1 - o.v0) / o.rows, out = [];
  for (let r = 0; r < o.rows; r++) for (let c = 0; c < o.cols; c++) { const i = r * o.cols + c; out.push({ i, u: o.u0 + (c + 0.5) * du + (hash1(i * 3 + 1) - 0.5) * 0.9, v: o.v0 + (r + 0.5) * dv + (hash1(i * 5 + 2) - 0.5) * 0.9, s: 0.92 + hash1(i * 7 + 3) * 0.22, a: hash1(i * 11 + 4) * 6.283 }); }
  return out;
}
export const APPLES = 12; // תפוחים לעץ

// עץ: גזע וענפים + ליבת צמרת כהה; כרטיסי העלים נאספים לפי גוון (cards[0..2])
export function tree(k, cards, u, v, s, a, seed, { h = 2.75, rx = 2.15, ry = 1.65, n = 20, trunk = 0.2 } = {}) {
  const y = k.HL(u, v), cy = y + h * s, R = rx * s, Q = ry * s, bark = '#75583c', P = (d, q = 1) => [u + d[0] * R * q, cy + d[1] * Q * q, v + d[2] * R * q];
  k.on('walls', () => {
    k.cyl(u, v, y - 0.3, trunk * 1.35 * s, trunk * 0.8 * s, 1.7 * s, 6, bark, P0, { noTop: true });
    k.on('detail', () => { for (let i = 0; i < 3; i++) { const b = a + i * 2.094; k.beam([u, y + 1.2 * s, v], [u + Math.cos(b) * R * 0.55, cy - Q * 0.15, v + Math.sin(b) * R * 0.55], 0.13 * s, bark); } });
    // ליבה: שתי טבעות וכיפה — צל מתחת ואור למעלה, כדי שהצמרת לא תהיה חלולה מרחוק
    const seg = 7, dk = col('#1b2c14'), md = col('#293e1d'), lt = col('#364c24'), ring = (yy, q) => Array.from({ length: seg }, (_, i) => { const b = a + (i / seg) * 6.283, w = q * (0.9 + 0.2 * hash1(seed * 7 + i + Math.round(yy * 10))); return [Math.cos(b) * w, yy, Math.sin(b) * w]; });
    const r0 = ring(-0.62, 0.52), r1 = ring(-0.05, 0.84), r2 = ring(0.52, 0.6), g = k.g;
    const V = (d, c) => { const p = P(d), l = Math.hypot(d[0], d[1] * 1.1 + 0.35, d[2]) || 1; g.v(p[0], p[1], p[2], d[0] / l, (d[1] * 1.1 + 0.35) / l, d[2] / l, c[0], c[1], c[2], 0, 0, 0, 0, 3, 0); };
    for (let i = 0; i < seg; i++) { const j = (i + 1) % seg, T = [0, 0.86, 0], B = [0, -0.5, 0]; for (const [p, q, x, c0, c1, c2] of [[r0[i], r1[i], r1[j], dk, md, md], [r0[i], r1[j], r0[j], dk, md, dk], [r1[i], r2[i], r2[j], md, lt, lt], [r1[i], r2[j], r1[j], md, lt, md], [r2[i], T, r2[j], lt, lt, lt], [r0[i], r0[j], B, dk, dk, dk]]) { V(p, c0); V(q, c1); V(x, c2); } }
  });
  // כרטיסי עלים על פני הצמרת (שני הצדדים), נורמל כדורי
  for (let i = 0; i < n; i++) {
    const yy = 0.95 - 1.62 * ((i + 0.5) / n), q = Math.sqrt(Math.max(0, 1 - yy * yy)), b = i * 2.399963 + a, d = [Math.cos(b) * q, yy, Math.sin(b) * q], c = P(d, 0.86), sz = (0.8 + 0.3 * hash1(seed * 13 + i)) * s * (rx / 2.15);
    const N = new THREE.Vector3(d[0] + (hash1(seed + i * 3) - 0.5) * 0.9, d[1] + (hash1(seed + i * 5) - 0.3) * 0.7, d[2] + (hash1(seed + i * 9) - 0.5) * 0.9).normalize(), t1 = new THREE.Vector3(-N.z, 0, N.x).normalize(), t2 = new THREE.Vector3().crossVectors(N, t1), rot = hash1(seed + i * 17) * 6.283;
    const e1 = t1.clone().multiplyScalar(Math.cos(rot)).addScaledVector(t2, Math.sin(rot)).multiplyScalar(sz), e2 = t2.clone().multiplyScalar(Math.cos(rot)).addScaledVector(t1, -Math.sin(rot)).multiplyScalar(sz);
    cards[yy > 0.35 ? 2 : yy > -0.2 ? 1 : 0].push({ c, e1, e2, n: [d[0], d[1] * 0.4 + 0.22, d[2]] });
  }
}
// הכרטיסים → גאומטריה בעולם, לתא אחד באטלס
export function cardGeometry(list, fr = null) { // fr — מסגרת אחרת (הספארי); בלי — החווה
  const { ca, sa } = fr || F, W = fr ? fr.W : farmW;
  const n = list.length * 12, P = new Float32Array(n * 3), N = new Float32Array(n * 3), T = new Float32Array(n * 2); let o = 0;
  const Q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const q of list) {
    const l = Math.hypot(...q.n), nx = q.n[0] / l, ny = q.n[1] / l, nz = q.n[2] / l, wn = [nx * ca + nz * sa, ny, -nx * sa + nz * ca];
    for (const i of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) {
      const [a, b] = Q[i], u = q.c[0] + q.e1.x * a + q.e2.x * b, y = q.c[1] + q.e1.y * a + q.e2.y * b, v = q.c[2] + q.e1.z * a + q.e2.z * b, [x, z] = W(u, v);
      P[o * 3] = x; P[o * 3 + 1] = y; P[o * 3 + 2] = z; N.set(wn, o * 3); T[o * 2] = (a + 1) / 2; T[o * 2 + 1] = (b + 1) / 2; o++;
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); return g;
}

export function* buildOrchard(k, cards) {
  const list = orchardTrees(), g = new Geo(4096), stride = [];
  for (const t of list) {
    if (t.i % 4 === 3) yield;
    tree(k, cards, t.u, t.v, t.s, t.a, t.i + 11);
    const y = k.HL(t.u, t.v) + 2.75 * t.s; stride.push(g.count);
    const on = k.g; k.g = g;
    for (let i = 0; i < APPLES; i++) { const yy = 0.55 - 1.2 * ((i + 0.5) / APPLES), q = Math.sqrt(1 - yy * yy), b = i * 2.399963 + t.a + 0.7, r = 0.93 + 0.07 * hash1(t.i * 5 + i); k.ball(t.u + Math.cos(b) * q * 2.15 * t.s * r, t.v + Math.sin(b) * q * 2.15 * t.s * r, y + yy * 1.65 * t.s * r, 0.12, col(i % 4 === 0 ? '#d8452f' : '#bf241d', 0.9 + 0.25 * hash1(i + t.i))); }
    k.g = on;
    k.solid('tree' + t.i, t.u - 0.24, t.v - 0.24, t.u + 0.24, t.v + 0.24, 3);
    // סל קטיף וסולם ליד חלק מהעצים
    if (t.i % 9 === 2) k.on('detail', () => { const u = t.u + 1.3, v = t.v + 1.2, yy = k.HL(u, v); k.cyl(u, v, yy - 0.03, 0.22, 0.32, 0.38, 9, '#b98a56', P0, { topCol: col('#5e4020') }); for (let i = 0; i < 7; i++) k.ball(u + Math.cos(i) * 0.16, v + Math.sin(i * 1.7) * 0.16, yy + 0.38, 0.09, '#c9201a', 5); });
    if (t.i % 13 === 4) k.on('detail', () => { const y0 = k.HL(t.u, t.v + 1.9); for (const e of [-0.25, 0.25]) k.beam([t.u + e, y0, t.v + 2.1], [t.u + e * 0.7, y0 + 3.2, t.v + 0.9], 0.07, '#c0996a'); for (let i = 1; i < 9; i++) k.box(t.u, t.v + 2.1 - (1.2 * i) / 9, y0 + (3.2 * i) / 9, 0.46, 0.05, 0.05, '#c0996a'); });
  }
  return { geo: g, stride, list };
}
