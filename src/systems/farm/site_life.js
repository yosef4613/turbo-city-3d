// החווה — מה שחי: פרות באחו (ראש זז, רועות), ומטע התפוחים (גזע וליבה ברשת הקירות, כרטיסי עלים באטלס השלטים, תפוחים ברשת משלהם).
import * as THREE from 'three';
import { ORCHARD, PADDOCK, FARM as F, farmW } from '../../shared/farm.js';
import { Geo, P0, col, hash1, createKit, toWorld } from './site_kit.js';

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

// ---------- הפרות ----------
export const COWS = [
  { u: -112, v: 168, h: 0.6, bw: 1, graze: 1 }, { u: -84, v: 160, h: -1.9, bw: 1, graze: 0 }, { u: -52, v: 172, h: 2.5, bw: 0, graze: 1 },
];
// גוף בגודל אמיתי, החזית ל-‎-z. מחזיר { body: Geo, head: Geo } סביב הראשית; ציר הצוואר ב-[0, 1.28, -0.78]
function cow(H, n, bw) {
  const k = createKit(H), W = col('#f1ece2'), B = col(bw ? '#1d1a18' : '#8a5030'), pink = col('#dca497'), hoof = col('#2b241e');
  const spot = (x, y, z) => { if (!bw) return Math.sin(x * 5 + z * 3 + n) > 0.93 ? W : B; const q = Math.sin(z * 4.1 + n * 2.3 + Math.sin(x * 3 + n) * 1.2) * Math.cos(y * 3.4 + x * 1.7 + n * 1.3); return q > 0.12 ? B : W; };
  const body = new Geo(1600), head = new Geo(900); k.g = body;
  const R = [[0, 1.12, 0.98, 0.1, 0.16], [0, 1.1, 0.9, 0.3, 0.33], [0, 1.05, 0.62, 0.36, 0.38], [0, 1.0, 0.2, 0.41, 0.43], [0, 1.0, -0.2, 0.4, 0.42], [0, 1.05, -0.55, 0.34, 0.4], [0, 1.15, -0.82, 0.22, 0.3], [0, 1.22, -0.95, 0.12, 0.2]];
  k.loft(R, 11, W, { capA: true, capB: true, color: (i, j) => { const a = ((j + 0.5) / 11) * 6.283, r = R[i]; return spot(Math.cos(a) * r[3], r[1] + Math.sin(a) * r[4], r[2]); } });
  for (const [x, z, f] of [[-0.23, 0.66, 1], [0.23, 0.66, 1], [-0.21, -0.58, 0], [0.21, -0.58, 0]]) { const c = bw ? W : col('#754225'); k.loft([[x, -0.02, z, 0.075, 0.085, hoof], [x, 0.1, z, 0.06, 0.07, c], [x, 0.45, z + (f ? 0.04 : 0), 0.062, 0.075, c], [x, 0.9, z, 0.13, 0.17, c]], 6, c, { up: true }); }
  k.loft([[0, 0.56, 0.4, 0.1, 0.13], [0, 0.72, 0.4, 0.17, 0.2]], 7, pink, { up: true, capA: true }); // עטין
  k.beam([0, 1.3, 1.0], [0.03, 0.72, 1.1], 0.05, B); k.box(0.03, 1.1, 0.55, 0.08, 0.08, 0.2, hoof);
  // הראש והצוואר (סביב ציר הצוואר): צוואר, גולגולת, חוטם ורוד, אוזניים, קרניים, עיניים, פעמון
  k.g = head; const nk = bw ? (n % 2 ? B : W) : B;
  k.loft([[0, -0.06, 0.12, 0.17, 0.26], [0, 0.06, -0.2, 0.14, 0.2], [0, 0.2, -0.44, 0.12, 0.16]], 8, nk, { capA: true });
  k.loft([[0, 0.24, -0.4, 0.1, 0.13, B], [0, 0.24, -0.52, 0.13, 0.15, bw ? W : B], [0, 0.17, -0.72, 0.1, 0.12, bw ? W : B], [0, 0.1, -0.88, 0.085, 0.09, pink], [0, 0.07, -0.96, 0.07, 0.07, pink]], 8, B, { capA: true, capB: true });
  for (const s of [-1, 1]) { k.box(s * 0.21, -0.46, 0.25, 0.18, 0.07, 0.09, B, P0, { bottom: true }); k.beam([s * 0.08, 0.36, -0.44], [s * 0.17, 0.5, -0.46], 0.045, '#e6dcc0'); k.box(s * 0.125, -0.6, 0.24, 0.03, 0.05, 0.05, '#120e0b'); k.box(s * 0.035, -0.965, 0.07, 0.025, 0.02, 0.025, '#6b3a34'); }
  k.box(0, -0.2, -0.2, 0.1, 0.08, 0.12, '#e0ae2a', P0, { bottom: true }); k.loft([[0, 0.05, -0.17, 0.155, 0.215], [0, 0.07, -0.215, 0.15, 0.205]], 8, '#b5321f');
  return { body, head };
}
export function* buildCows(k, H) {
  const all = new Geo(8192), parts = [];
  for (const [n, c] of COWS.entries()) { const q = cow(H, n, c.bw), [x, z] = farmW(c.u, c.v), a = all.count; all.append(q.body); const b = all.count; all.append(q.head); parts.push({ c, x, z, y: H(x, z), yaw: c.h, body: [a, b], head: [b, all.count] }); k.solid('cow' + n, c.u - 0.75, c.v - 0.75, c.u + 0.75, c.v + 0.75, 1.5); yield; }
  const p0 = all.p.slice(0, all.count * 3), n0 = all.n.slice(0, all.count * 3);
  let P = null, N = null, t = 0, acc = 1;
  // ראש: הטיה (רעייה) וסיבוב; גוף: קבוע
  const pose = (first) => {
    parts.forEach((q, i) => {
      const cy = Math.cos(q.yaw), sy = Math.sin(q.yaw), T = t * 0.6 + i * 9.7, g = q.c.graze ? 0.5 + 0.5 * Math.min(1, Math.max(-1, Math.sin(T * 0.22) * 4 + 1.5)) : Math.max(0, Math.sin(T * 0.17) * 3 - 2);
      const pitch = 1.32 * g + Math.sin(T * 2.6) * 0.05 * g + Math.sin(T * 0.9) * 0.05, yw = Math.sin(T * 0.5) * (0.45 - 0.3 * g), cp = Math.cos(pitch), sp = Math.sin(pitch), ch = Math.cos(yw), sh = Math.sin(yw);
      const put = (s, e, head) => { for (let j = s * 3; j < e * 3; j += 3) {
        let x = p0[j], y = p0[j + 1], z = p0[j + 2], a = n0[j], b = n0[j + 1], c = n0[j + 2];
        if (head) { let yy = y * cp + z * sp, zz = -y * sp + z * cp, xx = x * ch + zz * sh; zz = -x * sh + zz * ch; x = xx; y = yy + 1.26 - 0.24 * g; z = zz - 0.86; yy = b * cp + c * sp; zz = -b * sp + c * cp; xx = a * ch + zz * sh; zz = -a * sh + zz * ch; a = xx; b = yy; c = zz; }
        P[j] = q.x + x * cy + z * sy; P[j + 1] = q.y + y; P[j + 2] = q.z - x * sy + z * cy; N[j] = (a * cy + c * sy) * 127; N[j + 1] = b * 127; N[j + 2] = (-a * sy + c * cy) * 127;
      } };
      if (first) put(q.body[0], q.body[1], false); put(q.head[0], q.head[1], true);
    });
  };
  const geo = all.build(true); P = geo.attributes.position.array; N = geo.attributes.normal.array; geo.attributes.position.setUsage(THREE.DynamicDrawUsage); geo.attributes.normal.setUsage(THREE.DynamicDrawUsage); pose(true); geo.computeBoundingSphere(); geo.boundingSphere.radius += 1.5;
  let seen = true;
  return { geo, center: geo.boundingSphere.center, drawn() { seen = true; }, frame(dt, d) { if (d > 130) return; t += dt; acc += dt; if (acc < 0.033 || !seen) return; acc = 0; seen = false; pose(false); geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true; } };
}
export { PADDOCK, toWorld };
