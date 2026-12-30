// דיג — בונה רשתות קטן (אינדקסים, נורמלים חלקים) לכל הדגמים: דגים, חכות, סלילים, פיתיונות, צידנית וציפורים.
// לכל קודקוד: מקום, uv באטלס, צבע (ליניארי), aSf — פני השטח, aMv — איך הוא זז בשיידר (mat.js).
import * as THREE from 'three';

const _c = new Map();
// צבע hex → ליניארי
export function lin(hex) {
  let c = _c.get(hex);
  if (!c) { const t = new THREE.Color(hex); _c.set(hex, (c = [t.r, t.g, t.b])); }
  return c;
}
export const mulc = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// הטקסל הלבן של האטלס: כל מה שאינו דג
export const WHITE_UV = [0.5, 1022 / 1024];
// aSf = (חספוס, מתכתיות, קשקשים לאורך הגוף, אור שעובר דרך — סנפיר)
export const SF = {
  matte: [0.85, 0, 0, 0], wood: [0.62, 0, 0, 0], cork: [0.9, 0, 0, 0], foam: [0.95, 0, 0, 0], rubber: [0.75, 0, 0, 0],
  paint: [0.28, 0, 0, 0], gloss: [0.12, 0, 0, 0], metal: [0.32, 0.9, 0, 0], chrome: [0.14, 1, 0, 0], alu: [0.4, 0.75, 0, 0],
  ice: [0.1, 0, 0, 0.5], net: [0.8, 0, 0, 0.3], eye: [0.05, 0, 0, 0], skin: [0.35, 0, 0, 0],
};
const STILL = [0, 0, 0, 0];

export class MB {
  constructor() { this.p = []; this.uv = []; this.c = []; this.sf = []; this.mv = []; this.i = []; this.col = [1, 1, 1]; this.surf = SF.matte; this.move = null; }
  get tris() { return this.i.length / 3; }
  set(col, surf = this.surf) { this.col = typeof col === 'string' ? lin(col) : col; this.surf = surf; return this; }
  v(x, y, z, uv = WHITE_UV, col = this.col, sf = this.surf, mv = null) {
    const n = this.p.length / 3, m = mv || (this.move ? this.move(x, y, z) : STILL);
    this.p.push(x, y, z); this.uv.push(uv[0], uv[1]); this.c.push(col[0], col[1], col[2]); this.sf.push(sf[0], sf[1], sf[2], sf[3]); this.mv.push(m[0], m[1], m[2], m[3]);
    return n;
  }
  t(a, b, c) { this.i.push(a, b, c); }
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  // גוף סיבוב לאורך ציר מ-a ל-b: prof = [[t לאורך הציר, רדיוס, צבע?], …]; חד — קודקודים כפולים בכל טבעת
  lathe(a, b, prof, n = 8, { hard = false, caps = true, squash = 1, up = null, arc = null } = {}) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1, D = d.map((q) => q / L);
    let U = up || (Math.abs(D[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]);
    let W = [D[1] * U[2] - D[2] * U[1], D[2] * U[0] - D[0] * U[2], D[0] * U[1] - D[1] * U[0]]; const l = Math.hypot(...W) || 1; W = W.map((q) => q / l);
    U = [W[1] * D[2] - W[2] * D[1], W[2] * D[0] - W[0] * D[2], W[0] * D[1] - W[1] * D[0]];
    const ring = (t, r, col) => { const o = []; for (let i = 0; i < n; i++) { const g = (i / n) * Math.PI * 2, c = Math.cos(g) * r, s = Math.sin(g) * r * squash; o.push(this.v(a[0] + d[0] * t + W[0] * c + U[0] * s, a[1] + d[1] * t + W[1] * c + U[1] * s, a[2] + d[2] * t + W[2] * c + U[2] * s, WHITE_UV, col || this.col)); } return o; };
    let prev = null;
    for (let k = 0; k < prof.length; k++) {
      const [t, r, col] = prof[k], cc = col ? (typeof col === 'string' ? lin(col) : col) : this.col;
      if (r <= 1e-6) {
        const v = this.v(a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t, WHITE_UV, cc);
        if (prev) for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.t(prev[i], prev[j], v); }
        prev = { tip: v, cc, t }; prev.isTip = true; continue;
      }
      let R = ring(t, r, cc);
      if (prev && prev.isTip) for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.t(prev.tip, R[j], R[i]); }
      else if (prev) for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.q(prev[i], prev[j], R[j], R[i]); }
      else if (caps) { const o = ring(t, r, cc), v = this.v(a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t, WHITE_UV, cc); for (let i = 0; i < n; i++) this.t(v, o[(i + 1) % n], o[i]); }
      if (k === prof.length - 1 && caps) { const o = ring(t, r, cc), v = this.v(a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t, WHITE_UV, cc); for (let i = 0; i < n; i++) this.t(v, o[i], o[(i + 1) % n]); }
      if (hard && k < prof.length - 1) R = ring(t, r, cc);
      prev = R;
    }
    return this;
  }
  // צינור לאורך נקודות, רדיוס לכל נקודה (שפם, תיל, ידית)
  tube(P, R, n = 4) {
    let prev = null, U = null;
    for (let k = 0; k < P.length; k++) {
      const a = P[Math.max(0, k - 1)], b = P[Math.min(P.length - 1, k + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1, D = d.map((q) => q / L);
      const ref = U || (Math.abs(D[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]);
      let W = [D[1] * ref[2] - D[2] * ref[1], D[2] * ref[0] - D[0] * ref[2], D[0] * ref[1] - D[1] * ref[0]]; const l = Math.hypot(...W) || 1; W = W.map((q) => q / l);
      U = [W[1] * D[2] - W[2] * D[1], W[2] * D[0] - W[0] * D[2], W[0] * D[1] - W[1] * D[0]];
      const r = Array.isArray(R) ? R[k] : R, o = [];
      if (r <= 1e-6) { const v = this.v(...P[k]); if (prev) for (let i = 0; i < n; i++) this.t(prev[i], prev[(i + 1) % n], v); prev = null; continue; }
      for (let i = 0; i < n; i++) { const g = (i / n) * Math.PI * 2, c = Math.cos(g) * r, s = Math.sin(g) * r; o.push(this.v(P[k][0] + W[0] * c + U[0] * s, P[k][1] + W[1] * c + U[1] * s, P[k][2] + W[2] * c + U[2] * s)); }
      if (prev) for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.q(prev[i], prev[j], o[j], o[i]); }
      prev = o;
    }
    return this;
  }
  // תיבה (פינות קשות), מרכז + חצאי מידות; open — בלי המכסה; skip — אילו פאות לדלג ('t','b')
  box(x, y, z, hx, hy, hz, skip = '') {
    const F = [['r', [1, 0, 0], [0, 0, -1], [0, 1, 0]], ['l', [-1, 0, 0], [0, 0, 1], [0, 1, 0]], ['t', [0, 1, 0], [1, 0, 0], [0, 0, -1]], ['b', [0, -1, 0], [1, 0, 0], [0, 0, 1]], ['f', [0, 0, 1], [1, 0, 0], [0, 1, 0]], ['k', [0, 0, -1], [-1, 0, 0], [0, 1, 0]]];
    const h = [hx, hy, hz], o = [x, y, z];
    for (const [k, n, u, w] of F) {
      if (skip.includes(k)) continue;
      const P = (a, b) => this.v(...[0, 1, 2].map((q) => o[q] + (n[q] + u[q] * a + w[q] * b) * h[q]));
      this.q(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1));
    }
    return this;
  }
  // הוספת בונה אחר בהזזה/סיבוב/קנה מידה (Matrix4)
  add(o, M = null) {
    const n = this.p.length / 3, v = new THREE.Vector3();
    for (let i = 0; i < o.p.length; i += 3) { v.set(o.p[i], o.p[i + 1], o.p[i + 2]); if (M) v.applyMatrix4(M); this.p.push(v.x, v.y, v.z); }
    this.uv.push(...o.uv); this.c.push(...o.c); this.sf.push(...o.sf); this.mv.push(...o.mv);
    for (const k of o.i) this.i.push(k + n);
    return this;
  }
  build(name = '') {
    const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k);
    g.setAttribute('position', F(this.p, 3)); g.setAttribute('uv', F(this.uv, 2)); g.setAttribute('color', F(this.c, 3));
    g.setAttribute('aSf', F(this.sf, 4)); g.setAttribute('aMv', F(this.mv, 4));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(this.i), 1));
    g.computeVertexNormals(); g.computeBoundingSphere(); g.name = name;
    return g;
  }
}
