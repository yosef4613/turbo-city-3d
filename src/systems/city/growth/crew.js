// מוסך טורבו גדל — העובדים שבחוץ: כל האנשים של אתר אחד ברשת אחת (קריאת ציור אחת). ההולכים צועדים במסלול סגור, והמכונאים עובדים
// במקום. האנימציה על המעבד: מסובבים רק את הקודקודים (כ-800 לאדם), רק כשהמצלמה קרובה, עד 30 פעם בשנייה.
// person: { suit, vest, role: 'walk' | 'work' | 'stand', path: [[x, z], …] (עולם) | at: [x, z], yaw, y: (x, z) => גובה, speed }
import * as THREE from 'three';
import { Geo, col } from '../geo.js';
import { K } from '../materials.js';
import { badge } from './badge.js';

const P0 = [K.PLAIN, 0, 3, 0];
const SKIN = ['#c99673', '#b98a66', '#d6a582', '#a87a58'], HAIR = ['#2e241d', '#1e1713', '#6b5440', '#8d8a84'];
// גוף מעוגל לאורך y: טבעות [y, rx, rz, x, z, צבע?]
function loft(g, rings, seg, c) {
  const at = (r, k) => { const a = (k / seg) * 6.28319; return [(r[3] || 0) + Math.cos(a) * r[1], r[0], (r[4] || 0) + Math.sin(a) * r[2]]; };
  for (let i = 0; i + 1 < rings.length; i++) {
    const A = rings[i], B = rings[i + 1], cc = A[5] || c, sl = ((A[1] + A[2]) - (B[1] + B[2])) / 2 / (Math.abs(B[0] - A[0]) || 0.02), l = Math.hypot(1, sl);
    for (let k = 0; k < seg; k++) {
      const n = (t) => { const a = (t / seg) * 6.28319; return [Math.cos(a) / l, sl / l, Math.sin(a) / l]; };
      const a0 = at(A, k), a1 = at(A, k + 1), b0 = at(B, k), b1 = at(B, k + 1), n0 = n(k), n1 = n(k + 1);
      const V = (p, q) => g.v(p[0], p[1], p[2], q[0], q[1], q[2], cc[0], cc[1], cc[2], 0, 0, K.PLAIN, 0, 3, 0);
      V(a0, n0); V(b1, n1); V(a1, n1); V(a0, n0); V(b0, n0); V(b1, n1);
    }
  }
}
// חלקי הגוף של אדם אחד: 0 גוף וראש, 1–2 רגליים (ציר בירך), 3–4 ידיים (ציר בכתף). פונה ל-‎-z
const HIP = 0.9, SHO = 1.38;
function person(n, o) {
  const parts = [], part = () => { const g = new Geo(700); parts.push(g); return g; };
  const sc = col(o.suit || '#2d5f8a'), sd = col(o.suit || '#2d5f8a', 0.7), skin = col(SKIN[n % 4]), hair = col(HAIR[(n * 3) % 4]), boot = col('#1e1a16');
  const vest = o.vest ? col(o.vest) : sc, cap = col(o.cap || '#F5B700'), light = col('#f2f2e6');
  const b = part();
  { const q = (x, z) => [x, 0.03, z], N = [0, 1, 0], Z = [0, 0]; b.quad(q(-0.3, -0.22), q(-0.3, 0.22), q(0.3, 0.22), q(0.3, -0.22), N, [0.05, 0.05, 0.055], Z, Z, Z, Z, P0); } // צל מגע (במקום הטלת צל)
  loft(b, [[0.86, 0.16, 0.115, 0, 0, sd], [1.0, 0.178, 0.122, 0, 0, vest], [1.28, 0.205, 0.125, 0, 0, vest], [1.42, 0.17, 0.105, 0, 0, vest], [1.49, 0.06, 0.06]], 8, sc);
  if (o.vest) for (const y of [1.06, 1.2]) loft(b, [[y, 0.196, 0.131], [y + 0.045, 0.2, 0.133]], 8, light); // פסים מחזירי אור
  loft(b, [[1.45, 0.052, 0.055], [1.53, 0.05, 0.055, 0, -0.01], [1.58, 0.082, 0.096, 0, -0.008], [1.7, 0.09, 0.108]], 8, skin);
  if (n % 3 !== 1) loft(b, [[1.5, 0.035, 0.045, 0, -0.045], [1.555, 0.079, 0.093, 0, -0.018], [1.6, 0.088, 0.1, 0, -0.006]], 8, hair); // זקן
  loft(b, [[1.6, 0.0925, 0.07, 0, 0.045], [1.7, 0.096, 0.095, 0, 0.02]], 8, hair);
  loft(b, [[1.69, 0.099, 0.119], [1.77, 0.088, 0.106], [1.815, 0.001, 0.001]], 8, cap);
  badge(b, 0.082, 1.345, -0.118, 0.036); badge(b, 0, 1.335, 0.13, 0.072, 1); // הסמל על החזה ועל הגב
  b.box(0, 1.69, -0.155, 0.16, 0.1, 0.014, 0, cap, P0); b.box(0, 1.605, -0.118, 0.028, 0.03, 0.045, 0, skin, P0);
  for (const s of [-1, 1]) b.box(s * 0.036, 1.652, -0.104, 0.024, 0.012, 0.014, 0, col('#1a1512'), P0);
  for (const s of [-1, 1]) { const g = part(); loft(g, [[0.07 - HIP, 0.056, 0.064, s * 0.1], [0.46 - HIP, 0.066, 0.074, s * 0.098, -0.01], [0.94 - HIP, 0.09, 0.105, s * 0.085]], 6, sd); g.box(s * 0.1, -HIP, -0.045, 0.11, 0.28, 0.09, 0, boot, P0); }
  for (const s of [-1, 1]) { const g = part(); loft(g, [[-0.68, 0.026, 0.034, s * 0.225, -0.02, skin], [-0.58, 0.036, 0.04, s * 0.225, -0.01, sc], [-0.28, 0.046, 0.05, s * 0.225], [0.03, 0.058, 0.062, s * 0.215], [0.06, 0.001, 0.001, s * 0.2]], 6, sc); if (o.role === 'work' && s > 0) g.box(s * 0.225, -0.71, -0.09, 0.03, 0.22, 0.02, 0, col('#c9ced2'), P0); }
  return parts;
}

export class Crew {
  constructor(H) { this.H = H; this.list = []; this.mesh = null; this.acc = 0; }
  add(o) { this.list.push(o); }
  finish(mat) { const it = this.finishSteps(mat); let r = it.next(); while (!r.done) r = it.next(); return r.value; }
  /** אותה בנייה, אדם אחד בכל צעד */
  *finishSteps(mat) {
    if (!this.list.length) return null;
    const all = new Geo(4096); this.seg = [];
    for (const [n, o] of this.list.entries()) {
      const seg = { o, parts: [], phase: n * 1.7, s: (n * 7.3) % 5, rate: 2 + (n % 3) * 0.5 };
      if (o.path) { const p = o.path.concat([o.path[0]]); seg.acc = [0]; for (let i = 1; i < p.length; i++) seg.acc.push(seg.acc[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); seg.pts = p; seg.len = seg.acc[p.length - 1]; seg.s = (n * 11.3) % seg.len; seg.hd = null; }
      for (const g of person(n, o)) { seg.parts.push([all.count, all.count + g.count]); all.append(g); }
      this.seg.push(seg); yield;
    }
    const g = all.build(true), n = all.count; yield;
    this.p0 = all.p.slice(0, n * 3); this.n0 = all.n.slice(0, n * 3);
    this.P = g.attributes.position; this.N = g.attributes.normal; this.P.setUsage(THREE.DynamicDrawUsage); this.N.setUsage(THREE.DynamicDrawUsage);
    this.pose(0);
    // תחום קבוע (המסלולים לא יוצאים ממנו)
    const b = new THREE.Box3();
    for (const s of this.seg) for (const [x, z] of (s.pts || [s.o.at])) b.expandByPoint(new THREE.Vector3(x, this.H(x, z), z));
    b.expandByScalar(2.5); g.boundingBox = b; g.boundingSphere = b.getBoundingSphere(new THREE.Sphere());
    this.mesh = new THREE.Mesh(g, mat); this.mesh.name = 'growth-crew'; this.mesh.castShadow = false; this.mesh.receiveShadow = false; this.mesh.userData.shadow = false; this.mesh.userData.tcShadowSet = true;
    this.mesh.onBeforeRender = () => { this.seen = true; }; // r8-fast: מחוץ לתמונה לא מחשבים תנועה ולא מעלים קודקודים
    this.center = b.getCenter(new THREE.Vector3());
    return this.mesh;
  }
  // d — מרחק המצלמה ממרכז הצוות. מעבר ל-170 מ' עומדים במקום, מעבר ל-300 לא מציירים
  frame(dt, d, cam = null) {
    if (!this.mesh) return; this.cam = cam;
    const vis = d < 300; if (this.mesh.visible !== vis) this.mesh.visible = vis;
    if (!vis || d > 170) return;
    this.acc += dt; if (this.acc < 0.032 || !this.seen) return; this.seen = false;
    this.pose(Math.min(0.1, this.acc)); this.acc = 0;
    this.P.needsUpdate = true; this.N.needsUpdate = true;
  }
  pose(step) {
    this.T = (this.T || 0) + step; let dt = 0;
    const P = this.P.array, N = this.N.array, p0 = this.p0, n0 = this.n0;
    const C = this.cam; this.k = (this.k || 0) + 1;
    for (let q = 0; q < this.seg.length; q++) {
      const s = this.seg[q], o = s.o; dt = s.dt = (s.dt || 0) + step;
      // r8-fast: מעל 24 מ' מהמצלמה כל איש זז בתורו, 15 פעמים בשנייה; מעל 60 מ' — 8
      if (C && s.at) { const d2 = (s.at[0] - C.x) ** 2 + (s.at[1] - C.z) ** 2; if (d2 > 576 && (this.k + q) % (d2 > 3600 ? 4 : 2)) continue; }
      s.dt = 0; let x, z, yaw, legs = 0, aL = 0, aR = 0, bob = 0;
      if (s.pts) {
        s.s = (s.s + (o.speed || 1.25) * dt) % s.len;
        let i = 1; while (i < s.acc.length - 1 && s.acc[i] < s.s) i++;
        const a = s.pts[i - 1], b = s.pts[i], f = (s.s - s.acc[i - 1]) / (s.acc[i] - s.acc[i - 1] || 1);
        x = a[0] + (b[0] - a[0]) * f; z = a[1] + (b[1] - a[1]) * f;
        const want = Math.atan2(b[0] - a[0], -(b[1] - a[1]));
        if (s.hd == null) s.hd = want; let dh = want - s.hd; dh -= Math.round(dh / 6.28319) * 6.28319; s.hd += dh * Math.min(1, dt * 5); yaw = s.hd;
        const w = s.s * 4.3; legs = Math.sin(w) * 0.5; aL = -legs * 0.7; aR = legs * 0.7; bob = Math.abs(Math.cos(w)) * 0.025;
      } else {
        [x, z] = o.at; yaw = o.yaw || 0; const w = this.T * s.rate + s.phase;
        if (o.role === 'work') { aR = 1.15 + Math.sin(w) * 0.35; aL = 0.9 + Math.sin(w * 0.5 + 1) * 0.2; } else { yaw += Math.sin(w * 0.11) * 0.5; aR = 0.25 + Math.max(0, Math.sin(w * 0.3)) * 0.8; aL = 0.05; }
      }
      const L = s.at || (s.at = [0, 0]); L[0] = x; L[1] = z;
      const y = (o.y != null ? o.y : this.H(x, z)) + bob, c = Math.cos(yaw), sn = Math.sin(yaw);
      for (let k = 0; k < 5; k++) {
        const r = k === 1 ? legs : k === 2 ? -legs : k === 3 ? aL : k === 4 ? aR : 0, py = y + (k === 0 ? 0 : k < 3 ? HIP : SHO), cr = Math.cos(r), sr = Math.sin(r);
        for (let i = s.parts[k][0] * 3, e = s.parts[k][1] * 3; i < e; i += 3) {
          // סיבוב סביב x (קדימה = ‎-z), ואז סיבוב הכיוון
          let vy = p0[i + 1] * cr - p0[i + 2] * sr, vz = p0[i + 1] * sr + p0[i + 2] * cr, vx = p0[i];
          P[i] = x + vx * c - vz * sn; P[i + 1] = py + vy; P[i + 2] = z + vx * sn + vz * c;
          vy = n0[i + 1] * cr - n0[i + 2] * sr; vz = n0[i + 1] * sr + n0[i + 2] * cr; vx = n0[i];
          N[i] = (vx * c - vz * sn) * 127; N[i + 1] = vy * 127; N[i + 2] = (vx * sn + vz * c) * 127;
        }
      }
    }
  }
}
