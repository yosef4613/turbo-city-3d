// הצלילה — הצורות: אלמוגים, סלעים, עשב ים, מדוזה, תמנון, האונייה הישנה והדברים שאוספים. הכול מצויר בקוד, צבע לקודקוד.
// aSway — כמה הקודקוד מתנודד בזרם. צבע לבן = הגוון של המופע (instanceColor); צבע כהה נשאר כמו שהוא, מוכפל בו.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
export const C = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const rnd = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const hash2 = (x, z, s = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const noise2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = (t) => t * t * (3 - 2 * t), l = (a, b, k) => a + (b - a) * k; return l(l(hash2(i, j), hash2(i + 1, j), s(u)), l(hash2(i, j + 1), hash2(i + 1, j + 1), s(u)), s(v)); };
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k], mixc = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.s = []; this.i = []; }
  /** גאומטריה של three, עם מקום, סיבוב ומתיחה. col — צבע או fn(x, y, z, nx, ny, nz) במקומי; sway — מספר או fn(x, y, z) */
  add(g, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}, col = [1, 1, 1], sway = 0) {
    const P = g.attributes.position, N = g.attributes.normal, I = g.index, base = this.p.length / 3, S = typeof s === 'number' ? [s, s, s] : s;
    _m.compose(_v.set(...p), _q.setFromEuler(_e.set(...r)), new THREE.Vector3(...S)); _n.getNormalMatrix(_m);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
      _v.set(x, y, z).applyMatrix4(_m); this.p.push(_v.x, _v.y, _v.z); const wy = _v.y; _v.set(nx, ny, nz).applyMatrix3(_n).normalize(); this.n.push(_v.x, _v.y, _v.z);
      this.c.push(...(typeof col === 'function' ? col(x, y, z, nx, ny, nz, wy) : col)); this.s.push(typeof sway === 'function' ? sway(x, y, z) : sway);
    }
    if (I) for (let i = 0; i < I.count; i++) this.i.push(base + I.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(base + i);
    g.dispose(); return this;
  }
  rod(a, b, r0, r1, col, seg = 5, sway = 0) { // גליל בין שתי נקודות
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length() || 1e-3, g = new THREE.CylinderGeometry(r1, r0, L, seg, 1); g.translate(0, L / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return this.add(g, { p: a }, col, sway);
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (a, k) => new THREE.Float32BufferAttribute(a, k); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('aSway', f(this.s, 1)); g.setIndex(this.i); g.userData.tris = this.i.length / 3; return g;
  }
}
const lumpy = (r, d, amp, seed) => { let g = new THREE.IcosahedronGeometry(r, d); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { _v.fromBufferAttribute(P, i); const k = 1 + amp * (noise2(_v.x * 2.1 / r + seed, _v.z * 2.1 / r + _v.y * 1.7 / r) - 0.5) * 2; P.setXYZ(i, _v.x * k, _v.y * k, _v.z * k); } g.computeVertexNormals(); return g; };
const W = [1, 1, 1];

export const PROTO = {
  rock() { const G = new Geo(), a = C('#8b8474'), b = C('#3f4648'), gr = C('#5f7d46'), pk = C('#a56a78'); G.add(lumpy(1, 4, 0.36, 3), { s: [1, 0.72, 1] }, (x, y, z, nx, ny) => { const n = noise2(x * 3.2 + 9, z * 3.2 + y * 2), q = noise2(x * 7 + 3, z * 7 + y * 5); return mul(mixc(mixc(mixc(b, a, 0.5 + 0.5 * ny), gr, ny > -0.1 ? Math.max(0, Math.min(1, (n - 0.45) * 5)) * 0.75 : 0), pk, q > 0.66 ? 0.6 : 0), 0.75 + 0.5 * q); }); return G.build(); },
  brain() { const G = new Geo(); G.add(lumpy(0.5, 3, 0.1, 8), { p: [0, 0.18, 0], s: [1.1, 0.8, 1.1] }, (x, y, z) => mul(W, 0.55 + 0.6 * Math.abs(Math.sin(x * 22 + 3 * Math.sin(z * 13)) * Math.cos(z * 19 + 2 * Math.sin(x * 11 + y * 9))))); return G.build(); },
  branch() { // אלמוג ענפים
    const G = new Geo(), R = rnd(5), go = (p, d, L, r, k) => { const q = [p[0] + d[0] * L, p[1] + d[1] * L, p[2] + d[2] * L]; G.rod(p, q, r, r * 0.74, (x, y, z, a, b, c, wy) => mul(W, 0.42 + 0.75 * Math.min(1, wy)), 4); if (!k) { G.add(new THREE.IcosahedronGeometry(r * 0.95, 0), { p: q }, mul(W, 1.35)); return; } const n = k > 1 ? 3 : 2; for (let i = 0; i < n; i++) { const a = R() * TAU, s = 0.45 + R() * 0.3, e = [d[0] + Math.cos(a) * s, d[1] * 0.9 + 0.25, d[2] + Math.sin(a) * s], l = Math.hypot(...e); go(q, e.map((v) => v / l), L * 0.78, r * 0.74, k - 1); } };
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.4; go([Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06], [Math.cos(a) * 0.42, 0.9, Math.sin(a) * 0.42], 0.36, 0.065, 2); } return G.build();
  },
  table() { const G = new Geo(), g = new THREE.CylinderGeometry(0.75, 0.5, 0.09, 18, 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x), k = 1 + 0.12 * Math.sin(a * 5) + 0.07 * Math.sin(a * 11); P.setXYZ(i, x * k, P.getY(i) + r * r * 0.18, z * k); } g.computeVertexNormals(); G.add(g, { p: [0, 0.46, 0] }, (x, y, z, nx, ny) => mul(W, (ny > 0 ? 0.75 : 0.35) + 0.45 * noise2(x * 14, z * 14))); G.rod([0, -0.1, 0], [0, 0.48, 0], 0.16, 0.24, mul(W, 0.4), 8); return G.build(); },
  tubes() { const G = new Geo(), R = rnd(12); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, r = 0.13 + R() * 0.1, h = 0.45 + R() * 0.65, t = 0.07 + R() * 0.035, x = Math.cos(a) * r, z = Math.sin(a) * r, dx = Math.cos(a) * h * 0.22, dz = Math.sin(a) * h * 0.22; G.rod([x, -0.05, z], [x + dx, h, z + dz], t * 0.8, t * 1.25, (px, y) => mul(W, 0.5 + 0.55 * y / h), 8); G.add(new THREE.CircleGeometry(t * 0.95, 8), { p: [x + dx, h + 0.004, z + dz], r: [-Math.PI / 2, 0, 0] }, mul(W, 0.12)); } return G.build(); },
  fan() { // מניפת ים: רשת ענפים במישור אחד
    const G = new Geo(), R = rnd(21), go = (x, y, a, L, r, k) => { const X = x + Math.sin(a) * L, Y = y + Math.cos(a) * L; G.rod([x, y, 0], [X, Y, (R() - 0.5) * 0.03], r, r * 0.7, mul(W, 0.55 + 0.5 * Y), 3, Y * 0.35); if (!k) return; for (const s of [-1, 0.15, 1]) go(X, Y, a + s * (0.42 + R() * 0.16), L * 0.76, r * 0.68, k - 1); };
    go(0, 0, 0, 0.3, 0.032, 3); return G.build();
  },
  anemone() { const G = new Geo(), R = rnd(31); G.add(new THREE.CylinderGeometry(0.26, 0.18, 0.2, 12), { p: [0, 0.08, 0] }, mul(W, 0.45)); for (let i = 0; i < 26; i++) { const q = Math.sqrt(R()) * 0.23, a = i * 2.4, x = Math.cos(a) * q, z = Math.sin(a) * q, o = q * 1.3, h = 0.3 + R() * 0.14; G.rod([x, 0.15, z], [x + Math.cos(a) * o, 0.15 + h, z + Math.sin(a) * o], 0.03, 0.022, (px, y) => mixc(mul(W, 0.7), [1.3, 1.3, 1.3], Math.max(0, y) / h), 4, (px, y) => Math.max(0, y) * 1.3); } return G.build(); },
  grass() { const G = new Geo(), R = rnd(41), p = (q) => q; for (let i = 0; i < 11; i++) { const a = R() * TAU, r = R() * 0.28, h = 0.6 + R() * 1.1, x = Math.cos(a) * r, z = Math.sin(a) * r, g = new THREE.PlaneGeometry(0.07, h, 1, 4); g.translate(0, h / 2, 0); G.add(g, { p: [x, -0.05, z], r: [0, R() * TAU, (R() - 0.5) * 0.3] }, (px, y) => mixc(C('#1f4a2c'), C('#8bb347'), Math.max(0, y) / 1.7), (px, y) => (Math.max(0, y) ** 1.5) * 0.7); } return p(G.build()); },
  jelly() {
    const G = new Geo(), g = new THREE.SphereGeometry(0.42, 18, 8, 0, TAU, 0, Math.PI * 0.56); g.scale(1, 0.82, 1); G.add(g, { p: [0, 0, 0] }, W); G.add(new THREE.SphereGeometry(0.2, 10, 6), { p: [0, 0.05, 0], s: [1, 0.7, 1] }, [1.5, 1.2, 1.3]);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, thick = i % 3 === 0, r = thick ? 0.12 : 0.36, L = thick ? 0.75 : 1.25, q = new THREE.PlaneGeometry(thick ? 0.1 : 0.022, L, 1, 7); q.translate(0, -L / 2, 0); G.add(q, { p: [Math.cos(a) * r, -0.06, Math.sin(a) * r], r: [0, -a, 0] }, thick ? [1.3, 1.1, 1.15] : W, (x, y) => 0.02 + Math.min(1, -y / 1.25)); } return G.build();
  },
  octopus() { // הגוף לבן: הצבע מהמופע, והוא משתנה כשהתמנון נבהל. (3.5) זרועות רכות שמתעקלות בקצה, עם כפתורי הצמדה, קרום ביניהן, מעטפת עם כתמים וסיפון
    const G = new Geo(), sk = (x, y, z) => mul(W, 0.66 + 0.62 * noise2(x * 21 + 3, z * 21 + y * 13)), pale = [1.5, 1.32, 1.2];
    // צינור מתמשך: נקודות, רדיוסים, והצבע לפי הכיוון (למטה — בהיר)
    const tube = (P, r, n, sway) => { const K = P.length, pos = [], nor = [], col = [], sw = [], I = [], up = new THREE.Vector3(0, 1, 0); for (let i = 0; i < K; i++) { const t = new THREE.Vector3(...P[Math.min(K - 1, i + 1)]).sub(new THREE.Vector3(...P[Math.max(0, i - 1)])).normalize(), s = new THREE.Vector3().crossVectors(t, up).normalize(), u = new THREE.Vector3().crossVectors(s, t); for (let j = 0; j < n; j++) { const a = (j / n) * TAU, c = Math.cos(a), q = Math.sin(a), nx = s.x * c + u.x * q, ny = s.y * c + u.y * q, nz = s.z * c + u.z * q, k = r[i] * (q < 0 ? 0.8 : 1); pos.push(P[i][0] + nx * k, P[i][1] + ny * k, P[i][2] + nz * k); nor.push(nx, ny, nz); col.push(...(q < -0.4 ? pale : sk(P[i][0] + nx * 0.1, P[i][1], P[i][2] + nz * 0.1))); sw.push(sway(i / (K - 1))); } } for (let i = 0; i + 1 < K; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + ((j + 1) % n); I.push(a, b, a + n, b, b + n, a + n); } const o = G.p.length / 3; G.p.push(...pos); G.n.push(...nor); G.c.push(...col); G.s.push(...sw); for (const q of I) G.i.push(o + q); };
    // המעטפת (השק) נוטה לאחור, הראש לפניה, ותחתיו חצאית הקרום
    const lump = (g, k, f) => { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), e = 1 + k * (noise2(x * f + 5, z * f + y * f * 1.3) - 0.5); P.setXYZ(i, x * e, y * e, z * e); } g.computeVertexNormals(); return g; };
    G.add(lump(new THREE.SphereGeometry(0.235, 16, 11), 0.12, 9), { p: [0, 0.37, -0.15], s: [0.86, 0.96, 1.22], r: [-0.62, 0, 0] }, sk); G.add(lump(new THREE.SphereGeometry(0.155, 12, 8), 0.1, 12), { p: [0, 0.2, 0.06], s: [1, 0.95, 1] }, sk);
    { const g = new THREE.CylinderGeometry(0.12, 0.27, 0.13, 32, 2, true), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), y = P.getY(i), a = Math.atan2(z, x), low = (0.065 - y) / 0.13, r = Math.hypot(x, z) * (1 + 0.24 * low * Math.cos((a - 0.2) * 8)); P.setXYZ(i, Math.cos(a) * r, y - 0.012 * low * Math.cos((a - 0.2) * 8), Math.sin(a) * r); } g.computeVertexNormals(); G.add(g, { p: [0, 0.095, 0.05] }, sk); } // הקרום בין הזרועות
    for (const s of [-1, 1]) { G.add(new THREE.SphereGeometry(0.052, 9, 6), { p: [s * 0.098, 0.292, 0.115], s: [1, 1.05, 1] }, mul(W, 1.08)); G.add(new THREE.SphereGeometry(0.0335, 9, 6), { p: [s * 0.122, 0.3, 0.139] }, [1.7, 1.45, 0.75]); G.add(new THREE.SphereGeometry(0.03, 8, 4), { p: [s * 0.1305, 0.301, 0.1475], s: [1, 0.36, 1], r: [0, 0, s * 0.12] }, [0.015, 0.015, 0.02]); G.add(new THREE.SphereGeometry(0.0062, 4, 3), { p: [s * 0.142, 0.314, 0.168] }, [2.4, 2.4, 2.4]); }
    G.rod([0.05, 0.19, 0.17], [0.075, 0.16, 0.235], 0.03, 0.021, (x, y, z) => mul(W, 1.05), 8); // הסיפון
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2, sg = i % 2 ? 1 : -1, K = 12, L = 0.66 + 0.1 * hash2(i, 4), P = [], r = [], lift = i % 3 === 0 ? 0.13 : 0; let h = a - sg * 0.3, x = Math.cos(a) * 0.1, z = Math.sin(a) * 0.1 + 0.05;
      for (let k = 0; k <= K; k++) { const t = k / K; r.push(0.054 * Math.pow(1 - t, 0.8) + 0.0045); P.push([x, Math.max(r[k] * 0.82, 0.115 - 0.32 * t + 0.3 * t * t) + lift * Math.sin(Math.max(0, t - 0.45) * 2.6) ** 2 + 0.02 * Math.sin(t * 7 + i) * t, z]); h += sg * (0.07 + 0.78 * t ** 4); x += (Math.cos(h) * L) / K; z += (Math.sin(h) * L) / K; } // הקצה מסתלסל
      tube(P, r, 6, (t) => t * t * 0.32);
      for (let k = 1; k < 9; k++) for (const e of [-1, 1]) { const q = P[k], w = P[k + 1], dx = w[0] - q[0], dz = w[2] - q[2], l = Math.hypot(dx, dz) || 1, R = r[k]; if (R < 0.011) continue; G.add(new THREE.CircleGeometry(R * 0.36, 5), { p: [q[0] + (-dz / l) * e * R * 1.0, q[1] - R * 0.22, q[2] + (dx / l) * e * R * 1.0], r: [0, Math.atan2((-dz / l) * e, (dx / l) * e), 0] }, [2.1, 1.85, 1.6], (k / K) ** 2 * 0.32); } // כפתורי ההצמדה
    }
    return G.build();
  },
  // ---------- מה שאוספים ----------
  shell() { const G = new Geo(), n = 13, V = [], a = C('#fff0dc'), b = C('#ff9c86'); const g = new THREE.BufferGeometry(), I = []; V.push(0, 0.02, 0.1); for (let i = 0; i < n; i++) { const t = (i / (n - 1) - 0.5) * 2.5; V.push(Math.sin(t) * 0.17, 0.02 + (i % 2) * 0.022, 0.1 - Math.cos(t) * 0.21, Math.sin(t) * 0.1, 0.075 + (i % 2) * 0.012, 0.1 - Math.cos(t) * 0.12); } for (let i = 0; i + 1 < n; i++) { const o = 1 + i * 2, q = 3 + i * 2; I.push(0, q + 1, o + 1, o + 1, q + 1, q, o + 1, q, o); } g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals(); G.add(g, {}, (x, y, z) => mixc(b, a, Math.min(1, Math.max(0, (0.1 - z) * 5)) * (0.6 + 0.4 * Math.sin(Math.atan2(x, 0.1 - z) * 16)))); G.add(new THREE.SphereGeometry(0.035, 8, 6), { p: [0, 0.03, 0.1] }, b); return G.build(); },
  coin() { const G = new Geo(), au = C('#f2b91f'), dk = C('#a87408'); G.add(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 18), { p: [0, 0.03, 0], r: [0.25, 0, 0.1] }, (x, y, z, nx, ny) => (Math.abs(ny) > 0.5 ? au : dk)); G.add(new THREE.TorusGeometry(0.1, 0.013, 5, 18), { p: [0, 0.03, 0], r: [Math.PI / 2 + 0.25, 0.1, 0] }, [1, 0.86, 0.35]); G.add(new THREE.CylinderGeometry(0.04, 0.05, 0.03, 5), { p: [0, 0.035, 0], r: [0.25, 0, 0.1] }, [1, 0.8, 0.25]); return G.build(); },
};
// ששת החלקים של האונייה "כוכב הצפון"
const BR = C('#d9a441'), BD = C('#8a5f1e'), WD = C('#7a5230'), IR = C('#59626a'), RU = C('#8a4f2c');
export const PARTS = [
  { id: 'wheel', name: 'הגה האונייה', geo() { const G = new Geo(); G.add(new THREE.TorusGeometry(0.34, 0.035, 7, 24), {}, WD); G.add(new THREE.TorusGeometry(0.3, 0.012, 5, 24), { p: [0, 0, 0.03] }, BR); G.add(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 12), { r: [Math.PI / 2, 0, 0] }, BR); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; G.rod([Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0], [Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0], 0.018, 0.024, WD, 6); } return G.build(); }, tilt: [-1.1, 0.4, 0], y: 0.22 },
  { id: 'bell', name: 'הפעמון של הסיפון', geo() { const G = new Geo(), g = new THREE.LatheGeometry([[0.02, 0.36], [0.1, 0.35], [0.14, 0.28], [0.16, 0.12], [0.22, 0.02], [0.23, 0]].map((q) => new THREE.Vector2(...q)), 20); G.add(g, {}, (x, y) => (y < 0.05 || Math.abs(y - 0.2) < 0.02 ? BD : BR)); G.add(new THREE.TorusGeometry(0.05, 0.015, 6, 12), { p: [0, 0.4, 0] }, BR); G.add(new THREE.SphereGeometry(0.045, 8, 6), { p: [0, 0, 0] }, IR); return G.build(); }, tilt: [0.5, 0, 0.9], y: 0.2 },
  { id: 'compass', name: 'המצפן', geo() { const G = new Geo(); G.add(new THREE.CylinderGeometry(0.17, 0.2, 0.12, 20), { p: [0, 0.06, 0] }, BR); G.add(new THREE.CircleGeometry(0.145, 20), { p: [0, 0.124, 0], r: [-Math.PI / 2, 0, 0] }, [0.92, 0.9, 0.82]); G.add(new THREE.ConeGeometry(0.02, 0.12, 4), { p: [0, 0.135, -0.055], r: [-Math.PI / 2, 0, 0] }, [0.8, 0.08, 0.05]); G.add(new THREE.ConeGeometry(0.02, 0.12, 4), { p: [0, 0.135, 0.055], r: [Math.PI / 2, 0, 0] }, [0.08, 0.1, 0.16]); return G.build(); }, tilt: [0.3, 0.7, 0.1], y: 0.04 },
  { id: 'lantern', name: 'פנס הסיפון', geo() { const G = new Geo(); for (const y of [0, 0.3]) G.add(new THREE.CylinderGeometry(0.12, 0.14, 0.05, 12), { p: [0, y + 0.02, 0] }, BD); G.add(new THREE.CylinderGeometry(0.095, 0.095, 0.26, 12), { p: [0, 0.17, 0] }, [0.75, 0.9, 0.62]); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; G.rod([Math.cos(a) * 0.115, 0.03, Math.sin(a) * 0.115], [Math.cos(a) * 0.115, 0.31, Math.sin(a) * 0.115], 0.009, 0.009, BR, 5); } G.add(new THREE.ConeGeometry(0.11, 0.1, 12), { p: [0, 0.39, 0] }, BD); G.add(new THREE.TorusGeometry(0.07, 0.01, 5, 14), { p: [0, 0.48, 0] }, BR); return G.build(); }, tilt: [0, 0, 0.7], y: 0.12 },
  { id: 'anchor', name: 'העוגן הקטן', geo() { const G = new Geo(); G.rod([0, 0, 0], [0, 0.78, 0], 0.04, 0.032, IR, 7); G.rod([-0.24, 0.64, 0], [0.24, 0.64, 0], 0.028, 0.028, RU, 6); G.add(new THREE.TorusGeometry(0.075, 0.018, 6, 14), { p: [0, 0.85, 0] }, IR); G.add(new THREE.TorusGeometry(0.33, 0.042, 7, 16, Math.PI), { p: [0, 0.32, 0], r: [0, 0, Math.PI] }, (x, y) => (y < 0.12 ? RU : IR)); for (const s of [-1, 1]) G.add(new THREE.ConeGeometry(0.085, 0.17, 4), { p: [s * 0.33, 0.37, 0], r: [0, 0, -s * 0.25] }, IR); return G.build(); }, tilt: [1.15, 0.5, 0], y: 0.12 },
  { id: 'plate', name: 'לוח השם "כוכב הצפון"', geo() { const G = new Geo(); G.add(new THREE.BoxGeometry(0.95, 0.24, 0.045), {}, WD); for (const y of [-0.1, 0.1]) G.add(new THREE.BoxGeometry(0.93, 0.02, 0.055), { p: [0, y, 0] }, BR); for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + Math.PI / 2; G.add(new THREE.ConeGeometry(0.03, 0.08, 4), { p: [-0.36 + Math.cos(a) * 0.045, Math.sin(a) * 0.045, 0.03], r: [0, 0, a - Math.PI / 2], s: [1, 1, 0.3] }, BR); } for (let i = 0; i < 9; i++) G.add(new THREE.BoxGeometry(0.035 + (i % 3) * 0.012, i % 4 === 3 ? 0.05 : 0.1, 0.02), { p: [-0.2 + i * 0.075, i % 4 === 3 ? 0.02 : 0, 0.03] }, BR); return G.build(); }, tilt: [-1.0, 0.2, 0.12], y: 0.1 },
];

/** האונייה הישנה: שלד צלעות מעוקלות עם קרשים בצד אחד, תורן שנפל, חביות ושרשרת. אורך 17 מ', המרכז בראשית, הקרקעית y=0 */
export function wreckGeo() {
  const G = new Geo(), R = rnd(77), L = 17, wd = (k = 1) => (x, y, z, nx, ny, nz, wy) => mul(mixc(C('#5b4630'), C('#7f7a5a'), noise2(x * 3 + wy * 4, z * 2)), k * (0.75 + 0.3 * ny)), half = (t) => 2.6 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t * 2 - 0.9), 2.6)), 0.6);
  const P = (t, s, a) => { const w = half(t), y = 2.9 * (1 - Math.cos(a)) + 0.12, x = s * w * Math.sin(a) * 1.05; return [x, y, (t - 0.5) * L]; };
  G.rod([0, 0.1, -L * 0.46], [0, 0.1, L * 0.47], 0.17, 0.17, wd(0.8), 6);
  for (let i = 1; i < 14; i++) { const t = i / 14; for (const s of [-1, 1]) { const top = s < 0 ? 1.4 : 0.55 + R() * 0.75, n = 5; let a = P(t, s, 0.05); for (let k = 1; k <= n; k++) { const b = P(t, s, 0.05 + (top * k) / n); G.rod(a, b, 0.11 - k * 0.006, 0.105 - k * 0.006, wd(), 5); a = b; } } }
  // לוחות הדופן: שמאל כמעט שלם, ימין רק למטה; כאן ושם חסר קרש
  for (const s of [-1, 1]) for (let r = 0; r < (s < 0 ? 9 : 4); r++) for (let i = 0; i < 13; i++) { if (hash2(i, r, s < 0 ? 5 : 6) < (s < 0 ? 0.16 : 0.34)) continue; const a0 = 0.14 + r * 0.148, t0 = (i + 0.55) / 14, t1 = (i + 1.6) / 14, A = P(t0, s, a0), B = P(t1, s, a0), A2 = P(t0, s, a0 + 0.135), B2 = P(t1, s, a0 + 0.135), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...B, ...B2, ...A2], 3)); g.setIndex(s < 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]); g.computeVertexNormals(); const k = 0.75 + 0.4 * hash2(i, r, 9); G.add(g, {}, (x, y, z) => mul(mixc(C('#6b5236'), C('#59704c'), noise2(z * 1.3, y * 2.4)), k)); }
  for (let i = 0; i < 5; i++) { const z = -L * 0.32 + i * 1.5, w = half((z / L) + 0.5); G.add(new THREE.BoxGeometry(w * 1.7, 0.07, 0.42), { p: [-0.15, 2.05 + 0.1 * Math.sin(i * 2), z], r: [0, 0.05 * Math.sin(i), 0.05] }, wd(0.95)); } // שאריות הסיפון בחרטום
  G.rod([0.4, 1.2, 1.5], [7.6, 0.35, 4.2], 0.2, 0.12, wd(1.05), 8); G.rod([4.6, 0.35, 1.7], [5.6, 1.0, 5.2], 0.08, 0.06, wd(), 6); // התורן
  G.rod([0, 2.6, L * 0.44], [0, 3.6, L * 0.56], 0.13, 0.08, wd(), 6);
  for (const [x, z, r, y] of [[3.6, -2.6, 0.2, 0.42], [4.5, -3.1, 1.4, 0.36], [-0.5, 1.8, 0.4, 0.5]]) { const g = new THREE.LatheGeometry([[0, -0.5], [0.28, -0.5], [0.38, 0], [0.28, 0.5], [0, 0.5]].map((q) => new THREE.Vector2(...q)), 12); G.add(g, { p: [x, y, z], r: [Math.PI / 2, 0, r] }, (px, py) => (Math.abs(Math.abs(py) - 0.32) < 0.08 ? mul(IR, 0.7) : mul(WD, 1))); }
  for (let i = 0; i < 16; i++) G.add(new THREE.TorusGeometry(0.11, 0.028, 5, 9), { p: [-3 - i * 0.17, 0.1 + 0.05 * Math.sin(i), -6 + Math.sin(i * 0.5) * 0.5], r: [i % 2 ? Math.PI / 2 : 0.2, 0, Math.PI / 2] }, RU);
  const g = G.build(); return g;
}
