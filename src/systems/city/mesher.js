// בונה גאומטריה במסגרת מקומית (a, y, b) עם אור אפוי בקודקודים — למבצר ולמגדל השעון (r4-fortress).
// נשען על Geo (אותן תכונות, אותו חומר city-facade — בלי תוכנית שיידר נוספת). נקודה מקומית: [a, y, b].
import { Geo } from './geo.js';
import { K } from './materials.js';

export const OUT = 1, IN = 9; // aPar.z — מצב האור (ראו K.ROCK ב-materials.js)

export class Mesher {
  // frame: { x, z, ax, az } כמו ב-shared/volumes.js. light(a, y, b, na, ny, nb) → עוצמת האור האפוי
  constructor(frame, geo = new Geo(8192)) { this.f = frame; this.g = geo; this.light = null; this.mode = OUT; this.tess = 0; this.kind = K.ASHLAR; this.pat = 0; this.shade = null; }
  // קביעת ברירות מחדל לקטע הבא
  set(o) { Object.assign(this, o); return this; }
  W(p) { const { x, z, ax, az } = this.f; return [x + ax * p[0] - az * p[2], p[1], z + az * p[0] + ax * p[2]]; }
  // מרובע p0→p1→p2→p3; הנורמל לפי הסדר, או לצד out (וקטור מקומי). uv במטרים: u לאורך p0→p1, v לאורך p0→p3
  quad(p0, p1, p2, p3, col, o = {}) {
    let A = [p0, p1, p2, p3];
    const e1 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]], e2 = [p3[0] - p1[0], p3[1] - p1[1], p3[2] - p1[2]];
    // המסגרת המקומית (a, y, b): ימנית כמו (x, y, z) — ax→x, b→z
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const L = Math.hypot(n[0], n[1], n[2]);
    if (L < 1e-9) return;
    n = [n[0] / L, n[1] / L, n[2] / L];
    let flip = false;
    if (o.out && n[0] * o.out[0] + n[1] * o.out[1] + n[2] * o.out[2] < 0) { flip = true; n = [-n[0], -n[1], -n[2]]; }
    const d = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    const U = Math.max(d(p0, p1), d(p3, p2)), V = Math.max(d(p0, p3), d(p1, p2));
    const t = o.tess ?? this.tess;
    const nu = t ? Math.max(1, Math.ceil(U / t)) : 1, nv = t ? Math.max(1, Math.ceil(V / t)) : 1;
    const kind = o.kind ?? this.kind, pat = o.pat ?? this.pat, mode = o.mode ?? this.mode, lf = o.light !== undefined ? o.light : this.light, sh = o.shade !== undefined ? o.shade : this.shade;
    const flatUV = Math.abs(n[1]) > 0.75, u0 = o.u0 || 0;
    const at = (i, j) => {
      const s = i / nu, r = j / nv, q = [0, 1, 2].map((k) => (A[0][k] * (1 - s) + A[1][k] * s) * (1 - r) + (A[3][k] * (1 - s) + A[2][k] * s) * r);
      const lt = typeof lf === 'function' ? lf(q[0], q[1], q[2], n[0], n[1], n[2]) : lf || 0;
      let c = col;
      if (sh) { const m = sh(q[0], q[1], q[2], n[0], n[1], n[2]); c = typeof m === 'number' ? [col[0] * m, col[1] * m, col[2] * m] : [col[0] * m[0], col[1] * m[1], col[2] * m[2]]; }
      return { w: this.W(q), uv: flatUV ? [q[0], q[2]] : [u0 + s * U, n[1] > 0.3 || n[1] < -0.3 ? r * V : q[1]], lt, c };
    };
    const { ax, az } = this.f, nx = ax * n[0] - az * n[2], nz = az * n[0] + ax * n[2], g = this.g;
    const v = (q) => g.v(q.w[0], q.w[1], q.w[2], nx, n[1], nz, q.c[0], q.c[1], q.c[2], q.uv[0], q.uv[1], kind, pat, mode, q.lt);
    let prev = null;
    for (let i = 0; i <= nu; i++) {
      const row = []; for (let j = 0; j <= nv; j++) row.push(at(i, j));
      if (prev) for (let j = 0; j < nv; j++) {
        const a = prev[j], b = row[j], c = row[j + 1], e = prev[j + 1];
        if (flip) { v(a); v(c); v(b); v(a); v(e); v(c); } else { v(a); v(b); v(c); v(a); v(c); v(e); }
      }
      prev = row;
    }
  }
  tri(p0, p1, p2, col, o = {}) { this.quad(p0, p1, p2, p2, col, { ...o, tess: 0 }); }
  // קיר אנכי מ-(a0,b0) ל-(a1,b1), מ-y0 עד y1 (אפשר y1b — ראש משופע), פונה ל-out
  wall(a0, b0, a1, b1, y0, y1, col, o = {}) { this.quad([a0, y0, b0], [a1, o.y0b ?? y0, b1], [a1, o.y1b ?? y1, b1], [a0, y1, b0], col, o); }
  top(a0, b0, a1, b1, y, col, o = {}) { this.quad([a0, y, b0], [a1, y, b0], [a1, y, b1], [a0, y, b1], col, { out: [0, 1, 0], ...o }); }
  bottom(a0, b0, a1, b1, y, col, o = {}) { this.quad([a0, y, b0], [a1, y, b0], [a1, y, b1], [a0, y, b1], col, { out: [0, -1, 0], ...o }); }
  // תיבה מקבילה לצירים; skip — מחרוזת פאות: a A b B y Y (קטן = מינוס). tc — צבע הראש
  box(a0, y0, b0, a1, y1, b1, col, o = {}) {
    const s = o.skip || '', tc = o.tc || col;
    if (!s.includes('a')) this.wall(a0, b0, a0, b1, y0, y1, col, { ...o, out: [-1, 0, 0] });
    if (!s.includes('A')) this.wall(a1, b0, a1, b1, y0, y1, col, { ...o, out: [1, 0, 0] });
    if (!s.includes('b')) this.wall(a0, b0, a1, b0, y0, y1, col, { ...o, out: [0, 0, -1] });
    if (!s.includes('B')) this.wall(a0, b1, a1, b1, y0, y1, col, { ...o, out: [0, 0, 1] });
    if (!s.includes('Y')) this.top(a0, b0, a1, b1, y1, tc, o.topO || o);
    if (s.includes('+y')) this.bottom(a0, b0, a1, b1, y0, col, o);
  }
  // קיר עבה לאורך קטע כלשהו (תיבה מסובבת): חצי עובי t
  slab(a0, b0, a1, b1, t, y0, y1, col, o = {}) {
    const l = Math.hypot(a1 - a0, b1 - b0) || 1, na = (-(b1 - b0) / l) * t, nb = ((a1 - a0) / l) * t, da = (a1 - a0) / l, db = (b1 - b0) / l;
    const y1b = o.y1b ?? y1, y0b = o.y0b ?? y0;
    this.quad([a0 + na, y0, b0 + nb], [a1 + na, y0b, b1 + nb], [a1 + na, y1b, b1 + nb], [a0 + na, y1, b0 + nb], col, { ...o, out: [na, 0, nb] });
    this.quad([a0 - na, y0, b0 - nb], [a1 - na, y0b, b1 - nb], [a1 - na, y1b, b1 - nb], [a0 - na, y1, b0 - nb], col, { ...o, out: [-na, 0, -nb] });
    this.quad([a0 - na, y1, b0 - nb], [a1 - na, y1b, b1 - nb], [a1 + na, y1b, b1 + nb], [a0 + na, y1, b0 + nb], o.tc || col, { ...o, out: [0, 1, 0] });
    if (!o.noEnds) {
      this.quad([a0 - na, y0, b0 - nb], [a0 + na, y0, b0 + nb], [a0 + na, y1, b0 + nb], [a0 - na, y1, b0 - nb], col, { ...o, out: [-da, 0, -db] });
      this.quad([a1 - na, y0b, b1 - nb], [a1 + na, y0b, b1 + nb], [a1 + na, y1b, b1 + nb], [a1 - na, y1b, b1 - nb], col, { ...o, out: [da, 0, db] });
    }
  }
  // קורה ישרה בין שתי נקודות בחתך ריבועי t
  beam(p, q, t, col, o = {}) {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d) || 1, D = d.map((x) => x / L);
    const up = Math.abs(D[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const cr = (m, n) => [m[1] * n[2] - m[2] * n[1], m[2] * n[0] - m[0] * n[2], m[0] * n[1] - m[1] * n[0]];
    let u = cr(D, up); const ul = Math.hypot(...u) || 1; u = u.map((x) => (x / ul) * t / 2);
    let w = cr(D, u); const wl = Math.hypot(...w) || 1; w = w.map((x) => (x / wl) * t / 2);
    const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const at = (o0, i) => [0, 1, 2].map((k) => o0[k] + u[k] * C[i][0] + w[k] * C[i][1]);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, m = [0, 1, 2].map((k) => u[k] * (C[i][0] + C[j][0]) + w[k] * (C[i][1] + C[j][1])); this.quad(at(p, i), at(q, i), at(q, j), at(p, j), col, { kind: K.FINE, ...o, out: m }); }
  }
  // גליל/חרוט אנכי; inside — הפאות פנימה. arc = [זווית התחלה, סוף]
  cyl(a, y0, b, r0, r1, h, seg, col, o = {}) {
    const [t0, t1] = o.arc || [0, Math.PI * 2], sg = o.inside ? -1 : 1;
    for (let i = 0; i < seg; i++) {
      const p = t0 + ((t1 - t0) * i) / seg, q = t0 + ((t1 - t0) * (i + 1)) / seg, m = (p + q) / 2;
      const P = (r, th, y) => [a + Math.cos(th) * r, y, b + Math.sin(th) * r];
      this.quad(P(r0, p, y0), P(r0, q, y0), P(r1, q, y0 + h), P(r1, p, y0 + h), col, { ...o, u0: ((t1 - t0) * i / seg) * r0, out: [Math.cos(m) * sg, 0, Math.sin(m) * sg] });
      if (o.cap) this.tri([a, y0 + h, b], P(r1, p, y0 + h), P(r1, q, y0 + h), o.tc || col, { ...o, out: [0, 1, 0] });
    }
  }
  // מצולע שטוח קעור־קמור (מניפה מהמרכז c)
  fan(poly, y, col, o = {}) {
    const c = o.c || poly.reduce((s, p) => [s[0] + p[0] / poly.length, s[1] + p[1] / poly.length], [0, 0]);
    for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; this.tri([c[0], y, c[1]], [p[0], y, p[1]], [q[0], y, q[1]], col, { out: [0, 1, 0], ...o }); }
  }
  // קיר עם פתח קשת: לאורך ציר ('a' או 'b') במקום הקבוע c, מ-s0 עד s1, y0..y1; הפתח במרכז m, רוחב w, תחילת הקשת ys. dir ±1 — לאן פונה
  arch(axis, c, s0, s1, y0, y1, m, w, ys, dir, col, o = {}) {
    const P = (s, y, k = c) => (axis === 'a' ? [s, y, k] : [k, y, s]);
    const out = axis === 'a' ? [0, 0, dir] : [dir, 0, 0], r = w / 2, N = o.seg || 10, yb = o.sill ?? y0;
    const q = (p0, p1, p2, p3, u0) => this.quad(p0, p1, p2, p3, col, { ...o, out, u0 });
    if (m - r > s0) q(P(s0, y0), P(m - r, y0), P(m - r, y1), P(s0, y1), s0);
    if (m + r < s1) q(P(m + r, y0), P(s1, y0), P(s1, y1), P(m + r, y1), m + r);
    if (yb > y0) q(P(m - r, y0), P(m + r, y0), P(m + r, yb), P(m - r, yb), m - r);
    const ring = [];
    for (let i = 0; i <= N; i++) { const t = Math.PI - (Math.PI * i) / N; ring.push([m + Math.cos(t) * r, ys + Math.sin(t) * r]); }
    for (let i = 0; i < N; i++) q(P(ring[i][0], ring[i][1]), P(ring[i + 1][0], ring[i + 1][1]), P(ring[i + 1][0], y1), P(ring[i][0], y1), ring[i][0]);
    if (o.depth) { // עובי הפתח (משקופים וקשת)
      const c1 = c - dir * o.depth, jc = o.jamb || col, seg = [[m - r, yb], ...ring, [m + r, yb]];
      for (let i = 0; i + 1 < seg.length; i++) { const [u, y] = seg[i], [u2, y2] = seg[i + 1]; const mid = [(u + u2) / 2 - m, (y + y2) / 2 - ys];
        const inn = i === 0 ? [1, 0] : i === seg.length - 2 ? [-1, 0] : [-mid[0], -mid[1]];
        this.quad(P(u, y), P(u2, y2), P(u2, y2, c1), P(u, y, c1), jc, { ...o, out: axis === 'a' ? [inn[0], inn[1], 0] : [0, inn[1], inn[0]] }); }
      if (yb > y0 || o.sillTop) this.quad(P(m - r, yb), P(m + r, yb), P(m + r, yb, c1), P(m - r, yb, c1), jc, { ...o, out: [0, 1, 0] });
    }
  }
}
