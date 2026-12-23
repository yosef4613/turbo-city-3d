// בית הכנסת מבפנים — בונה הגאומטריה: מאגר אחד של קודקודים עם אינדקסים, דחוס (32 בתים לקודקוד), בלי three (רץ ב-Worker), ועליו כלים לנגרות ולאבן:
// גוף סיבוב, משטח פרמטרי, כרכוב לאורך קו (עם פינות מגויסות), קשת בקיר, קופסה. לכל קודקוד: צבע, הצללה (ao), סוג משטח,
// שכבת עיטור (tex.js) ואור אפוי (נברשות / חלונות) שמחושב ב-bake אחרי הבנייה.

const cache = new Map(), lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
// hex → שורש הצבע הליניארי בבתים (בשיידר — בריבוע): דיוק טוב גם בכהים
function rgb(h) {
  let a = cache.get(h);
  if (!a) { a = [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255)).map((v) => Math.min(255, Math.round(Math.sqrt(v) * 255))); cache.set(h, a); }
  return a;
}
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const TAU = Math.PI * 2;

export class Geo {
  constructor(cap = 20000) {
    this.n = 0; this.cap = cap; this.idx = [];
    this.pos = new Float32Array(cap * 3); this.nor = new Int8Array(cap * 4); this.col = new Uint8Array(cap * 4);
    this.aux = new Uint8Array(cap * 4); this.uv = new Float32Array(cap * 2);
    this.c = [255, 255, 255]; this.k = 0; this.l = 0; this.ao = 1;
    this.st = []; this.M = null;
  }
  grow() {
    const cap = this.cap * 2, g = (A, s) => { const b = new A.constructor(cap * s); b.set(A); return b; };
    this.pos = g(this.pos, 3); this.nor = g(this.nor, 4); this.col = g(this.col, 4); this.aux = g(this.aux, 4); this.uv = g(this.uv, 2); this.cap = cap;
  }
  get tris() { return this.idx.length / 3; }
  // החומר הנוכחי: צבע, סוג, שכבת עיטור, הצללה
  mat(c, k = 0, l = 0, ao = 1) { this.c = rgb(c); this.k = k; this.l = l; this.ao = ao; return this; }
  // מערכת מקומית: הזזה, סיבוב סביב Y, קנה מידה (sx שלילי — ראי)
  push(x, y, z, ry = 0, s = 1, sx = 1) {
    const c = Math.cos(ry), q = Math.sin(ry), m = [c * s * sx, q * s, -q * s * sx, c * s, x, y, z, s]; // x' = c·x + q·z, z' = -q·x + c·z
    const p = this.M;
    if (p) { // הרכבה
      const X = p[0] * x + p[1] * z + p[4], Z = p[2] * x + p[3] * z + p[6], Y = p[7] * y + p[5];
      this.st.push(p);
      this.M = [p[0] * m[0] + p[1] * m[2], p[0] * m[1] + p[1] * m[3], p[2] * m[0] + p[3] * m[2], p[2] * m[1] + p[3] * m[3], X, Y, Z, p[7] * s];
    } else { this.st.push(null); this.M = m; }
    return this;
  }
  pop() { this.M = this.st.pop(); return this; }
  v(p, n, u = 0, w = 0, ao = 1) {
    if (this.n >= this.cap) this.grow();
    const i = this.n++, M = this.M;
    let x = p[0], y = p[1], z = p[2], a = n[0], b = n[1], c = n[2];
    if (M) {
      const X = M[0] * x + M[1] * z + M[4], Z = M[2] * x + M[3] * z + M[6]; y = y * M[7] + M[5]; x = X; z = Z;
      const A = M[0] * a + M[1] * c, C = M[2] * a + M[3] * c, B = b * M[7], l = Math.hypot(A, B, C) || 1; a = A / l; b = B / l; c = C / l;
    }
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.nor[i * 4] = a * 127; this.nor[i * 4 + 1] = b * 127; this.nor[i * 4 + 2] = c * 127;
    this.col[i * 4] = this.c[0]; this.col[i * 4 + 1] = this.c[1]; this.col[i * 4 + 2] = this.c[2]; this.col[i * 4 + 3] = Math.max(0, Math.min(255, this.ao * ao * 255));
    this.aux[i * 4] = this.k; this.aux[i * 4 + 1] = this.l;
    this.uv[i * 2] = u; this.uv[i * 2 + 1] = w;
    return i;
  }
  f(a, b, c) { this.idx.push(a, b, c); }
  // מרובע: p0..p3 מסביב; uv — [u0, v0, u1, v1] (p0 = פינה ראשונה, p1 לאורך u); ao — מספר או ארבעה
  quad(p0, p1, p2, p3, n = null, uv = null, ao = 1) {
    if (!n) n = norm(cross([p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], [p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]]));
    let q = uv;
    if (!q) { const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]), H = Math.hypot(p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]); q = [0, 0, L, H]; }
    const A = Array.isArray(ao) ? ao : [ao, ao, ao, ao];
    const a = this.v(p0, n, q[0], q[1], A[0]), b = this.v(p1, n, q[2], q[1], A[1]), c = this.v(p2, n, q[2], q[3], A[2]), d = this.v(p3, n, q[0], q[3], A[3]);
    this.f(a, b, c); this.f(a, c, d);
  }
  // קופסה לפי פינות. skip — מחרוזת פאות להשמטה: 't' 'b' 'l' (‎-x) 'r' (‎+x) 'f' (‎-z) 'k' (‎+z); uv במטרים
  box(x0, y0, z0, x1, y1, z1, skip = 'b', ao = 1, aoB = ao) {
    const s = skip, S = [aoB, aoB, ao, ao];
    if (!s.includes('f')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [x1, y0, x0, y1], S);
    if (!s.includes('k')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [x0, y0, x1, y1], S);
    if (!s.includes('l')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [z0, y0, z1, y1], S);
    if (!s.includes('r')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [z1, y0, z0, y1], S);
    if (!s.includes('t')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [x0, z1, x1, z0], ao);
    if (!s.includes('b')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], [x0, z0, x1, z1], aoB);
  }
  // משטח פרמטרי: fn(u, v) → [x, y, z], u/v ב-0..1; הנורמל — מהרשת. ao(u, v) רשות
  surf(nu, nv, fn, { flip = false, uv = [0, 0, 1, 1], ao = null, closed = false } = {}) {
    const P = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(fn(i / nu, j / nv));
    const W = nu + 1, base = this.n, sg = flip ? -1 : 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const iL = closed ? (i - 1 + nu) % nu : Math.max(0, i - 1), iR = closed ? (i + 1) % nu : Math.min(nu, i + 1);
      const a = P[j * W + iL], b = P[j * W + iR], c = P[Math.max(0, j - 1) * W + i], d = P[Math.min(nv, j + 1) * W + i];
      const n = norm(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - c[0], d[1] - c[1], d[2] - c[2]]));
      const u = i / nu, w = j / nv;
      this.v(P[j * W + i], [n[0] * sg, n[1] * sg, n[2] * sg], uv[0] + (uv[2] - uv[0]) * u, uv[1] + (uv[3] - uv[1]) * w, ao ? ao(u, w) : 1);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * W + i;
      if (flip) { this.f(a, a + W, a + 1); this.f(a + 1, a + W, a + W + 1); } else { this.f(a, a + 1, a + W); this.f(a + 1, a + W + 1, a + W); }
    }
  }
  // גוף סיבוב סביב Y במרכז (x, z): פרופיל [r, y, ao?]…; פינה חדה בפרופיל — כשהזווית גדולה
  lathe(x, z, prof, seg = 12, { a0 = 0, a1 = TAU, uvr = 1, y = 0 } = {}) {
    const m = prof.length, nr = [];
    for (let i = 0; i + 1 < m; i++) { const dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], l = Math.hypot(dr, dy) || 1; nr.push([dy / l, -dr / l]); }
    for (let i = 0; i + 1 < m; i++) {
      const p = prof[i], q = prof[i + 1];
      if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) < 1e-5) continue;
      const avg = (a, b) => (a && b && a[0] * b[0] + a[1] * b[1] > 0.72 ? norm([a[0] + b[0], a[1] + b[1], 0]) : a);
      const n0 = avg(nr[i], nr[i - 1]), n1 = avg(nr[i], nr[i + 1]);
      const base = this.n;
      for (let s = 0; s <= seg; s++) {
        const a = a0 + (a1 - a0) * s / seg, c = Math.cos(a), t = Math.sin(a), u = s / seg * uvr;
        this.v([x + c * p[0], y + p[1], z + t * p[0]], [c * n0[0], n0[1], t * n0[0]], u, p[1], p[2] ?? 1);
        this.v([x + c * q[0], y + q[1], z + t * q[0]], [c * n1[0], n1[1], t * n1[0]], u, q[1], q[2] ?? 1);
      }
      for (let s = 0; s < seg; s++) {
        const a = base + s * 2;
        if (p[0] > 1e-4) this.f(a, a + 1, a + 2);
        if (q[0] > 1e-4) this.f(a + 1, a + 3, a + 2);
      }
    }
  }
  /**
   * כרכוב: פרופיל לאורך קו במישור. pl = {O, A, B, N}: נקודה = O + A·a + B·b + N·n.
   * path — [[a, b]…]; prof — [[w, n, ao?]…]: w — היסט במישור (שמאלה מהכיוון), n — בליטה.
   */
  sweep(pl, path, prof, { closed = false, uv = 1, vLen = null, flip = false } = {}) {
    const n = path.length, sg = flip ? -1 : 1, segs = closed ? n : n - 1, dir = [], len = [];
    for (let i = 0; i < segs; i++) { const p = path[i], q = path[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1; dir.push([dx / l, dy / l]); len.push(l); }
    const mit = (i, d0, d1) => { // וקטור הגירוש בנקודה
      if (!d0) d0 = d1; if (!d1) d1 = d0;
      const nx = -(d0[1] + d1[1]), ny = d0[0] + d1[0], l2 = nx * nx + ny * ny || 1, k = 2 / l2;
      return [nx * k, ny * k];
    };
    let pl0 = 0; const pc = [0];
    for (let j = 1; j < prof.length; j++) pc.push(pl0 += Math.hypot(prof[j][0] - prof[j - 1][0], prof[j][1] - prof[j - 1][1]));
    const at = (a, b, m) => [pl.O[0] + pl.A[0] * a + pl.B[0] * b + pl.N[0] * m, pl.O[1] + pl.A[1] * a + pl.B[1] * b + pl.N[1] * m, pl.O[2] + pl.A[2] * a + pl.B[2] * b + pl.N[2] * m];
    const vec = (a, b, m) => norm([pl.A[0] * a + pl.B[0] * b + pl.N[0] * m, pl.A[1] * a + pl.B[1] * b + pl.N[1] * m, pl.A[2] * a + pl.B[2] * b + pl.N[2] * m]);
    let L = 0;
    for (let i = 0; i < segs; i++) {
      const p = path[i], q = path[(i + 1) % n], d = dir[i];
      const dp = closed ? dir[(i - 1 + segs) % segs] : dir[i - 1], dn = closed ? dir[(i + 1) % segs] : dir[i + 1];
      const m0 = mit(i, dp, d), m1 = mit(i + 1, d, dn);
      const s0 = dp && dp[0] * d[0] + dp[1] * d[1] > 0.8 ? norm([m0[0], m0[1], 0]) : [-d[1], d[0]];
      const s1 = dn && dn[0] * d[0] + dn[1] * d[1] > 0.8 ? norm([m1[0], m1[1], 0]) : [-d[1], d[0]];
      for (let j = 0; j + 1 < prof.length; j++) {
        const a = prof[j], b = prof[j + 1];
        const dw = b[0] - a[0], dm = b[1] - a[1], l = Math.hypot(dw, dm); if (l < 1e-6) continue;
        const nw = -dm / l * sg, nn = dw / l * sg; // נורמל הפאה: (w, n)
        const N0 = vec(s0[0] * nw, s0[1] * nw, nn), N1 = vec(s1[0] * nw, s1[1] * nw, nn);
        const v0 = vLen ? pc[j] / pl0 * vLen : pc[j] * uv, v1 = vLen ? pc[j + 1] / pl0 * vLen : pc[j + 1] * uv, u0 = L * uv, u1 = (L + len[i]) * uv;
        const A = this.v(at(p[0] + m0[0] * a[0], p[1] + m0[1] * a[0], a[1]), N0, u0, v0, a[2] ?? 1), B = this.v(at(q[0] + m1[0] * a[0], q[1] + m1[1] * a[0], a[1]), N1, u1, v0, a[2] ?? 1);
        const C = this.v(at(q[0] + m1[0] * b[0], q[1] + m1[1] * b[0], b[1]), N1, u1, v1, b[2] ?? 1), D = this.v(at(p[0] + m0[0] * b[0], p[1] + m0[1] * b[0], b[1]), N0, u0, v1, b[2] ?? 1);
        this.f(A, B, C); this.f(A, C, D);
      }
      L += len[i];
    }
  }
  /**
   * קיר מישורי עם פתח מקושת. pl — כמו ב-sweep (N — הנורמל). הפתח: מרכז a, חצי רוחב w, תחתית hb0, תחילת הקשת hs; ry — גובה הקשת.
   * div — חלוקה (מ') לאור אפוי. ao(a, b) רשות.
   */
  archWall(pl, a0, a1, b0, b1, h, { seg = 14, div = 3, ao = null } = {}) {
    const P = (a, b) => [pl.O[0] + pl.A[0] * a + pl.B[0] * b, pl.O[1] + pl.A[1] * a + pl.B[1] * b, pl.O[2] + pl.A[2] * a + pl.B[2] * b];
    const o = ao || (() => 1), N = pl.N;
    const Q = (x0, y0, x1, y1) => { // מלבן מחולק
      if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4) return;
      const nx = Math.max(1, Math.round((x1 - x0) / div)), ny = Math.max(1, Math.round((y1 - y0) / div));
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const xa = x0 + (x1 - x0) * i / nx, xb = x0 + (x1 - x0) * (i + 1) / nx, ya = y0 + (y1 - y0) * j / ny, yb = y0 + (y1 - y0) * (j + 1) / ny;
        this.quad(P(xa, ya), P(xb, ya), P(xb, yb), P(xa, yb), N, [xa, ya, xb, yb], [o(xa, ya), o(xb, ya), o(xb, yb), o(xa, yb)]);
      }
    };
    if (!h) { Q(a0, b0, a1, b1); return; }
    Q(a0, b0, h.a - h.w, b1); Q(h.a + h.w, b0, a1, b1);
    if (h.b0 > b0) Q(h.a - h.w, b0, h.a + h.w, h.b0);
    const ry = h.ry ?? h.w;
    for (let i = 0; i < seg; i++) {
      const t0 = Math.PI - Math.PI * i / seg, t1 = Math.PI - Math.PI * (i + 1) / seg;
      const x0 = h.a + Math.cos(t0) * h.w, x1 = h.a + Math.cos(t1) * h.w, y0 = h.hs + Math.sin(t0) * ry, y1 = h.hs + Math.sin(t1) * ry;
      const A = this.v(P(x0, y0), N, x0, y0, o(x0, y0) * 0.9), B = this.v(P(x1, y1), N, x1, y1, o(x1, y1) * 0.9), C = this.v(P(x1, b1), N, x1, b1, o(x1, b1)), D = this.v(P(x0, b1), N, x0, b1, o(x0, b1));
      this.f(A, B, C); this.f(A, C, D);
    }
  }
  // קו הקשת (לכרכובים סביב פתח): מלמטה משמאל, מעל, ולמטה מימין
  static archPath(h, seg = 14, legs = true) {
    const p = [], ry = h.ry ?? h.w;
    if (legs) p.push([h.a - h.w, h.b0]);
    for (let i = 0; i <= seg; i++) { const t = Math.PI - Math.PI * i / seg; p.push([h.a + Math.cos(t) * h.w, h.hs + Math.sin(t) * ry]); }
    if (legs) p.push([h.a + h.w, h.b0]);
    return p;
  }
  // משטח חיצוני של פתח (עובי הקיר): מהקו אל עומק d (שלילי — פנימה), עם הרחבה sp
  reveal(pl, h, d0, d1, sp = 0, seg = 14, aoIn = 0.7) { this.sweep(pl, Geo.archPath(h, seg), [[0, d0, 1], [-sp, d1, aoIn]]); }
  // צינור לאורך נקודות תלת־ממד
  tube(pts, r, seg = 6, r1 = r) {
    const n = pts.length, base = this.n; let ref = [0, 1, 0];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], t = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      if (Math.abs(t[1]) > 0.95) ref = [1, 0, 0]; else if (i === 0) ref = [0, 1, 0];
      const s = norm(cross(t, ref)), q = cross(s, t), rr = r + (r1 - r) * i / (n - 1);
      for (let j = 0; j <= seg; j++) { const w = j / seg * TAU, c = Math.cos(w), d = Math.sin(w), N = [s[0] * c + q[0] * d, s[1] * c + q[1] * d, s[2] * c + q[2] * d]; this.v([pts[i][0] + N[0] * rr, pts[i][1] + N[1] * rr, pts[i][2] + N[2] * rr], N, j / seg, i); }
    }
    for (let i = 0; i + 1 < n; i++) for (let j = 0; j < seg; j++) { const a = base + i * (seg + 1) + j, b = a + seg + 1; this.f(a, b, a + 1); this.f(a + 1, b, b + 1); }
  }
  // טיפת בדולח: דו־פירמידה של n צלעות, פאות שטוחות
  drop(x, y, z, r, up, dn, n = 3, rot = 0) {
    for (let i = 0; i < n; i++) {
      const a = rot + i / n * TAU, b = rot + (i + 1) / n * TAU, m = (a + b) / 2;
      const A = [x + Math.cos(a) * r, y, z + Math.sin(a) * r], B = [x + Math.cos(b) * r, y, z + Math.sin(b) * r];
      const N0 = norm([Math.cos(m), r / up, Math.sin(m)]), N1 = norm([Math.cos(m), -r / dn, Math.sin(m)]);
      this.f(this.v(A, N0, i, 1), this.v([x, y + up, z], N0, i, 1), this.v(B, N0, i, 1));
      this.f(this.v(A, N1, i, 0), this.v(B, N1, i, 0), this.v([x, y - dn, z], N1, i, 0));
    }
  }
  // המערכים הסופיים (להעברה מה-Worker): חתוכים, עם כדור חוסם
  data() {
    const n = this.n, P = this.pos; let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9], r = 0;
    for (let i = 0; i < n * 3; i++) { const k = i % 3; if (P[i] < a[k]) a[k] = P[i]; if (P[i] > b[k]) b[k] = P[i]; }
    const c = [0, 1, 2].map((k) => (a[k] + b[k]) / 2); for (let i = 0; i < n; i++) r = Math.max(r, (P[i * 3] - c[0]) ** 2 + (P[i * 3 + 1] - c[1]) ** 2 + (P[i * 3 + 2] - c[2]) ** 2);
    return { n, tris: this.tris, pos: P.slice(0, n * 3), nor: this.nor.slice(0, n * 4), col: this.col.slice(0, n * 4), aux: this.aux.slice(0, n * 4), uv: this.uv.slice(0, n * 2), idx: n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), sphere: [...c, Math.sqrt(r)] };
  }
}
export { norm, cross, TAU };
