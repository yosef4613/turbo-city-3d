// בונה גאומטריה מצטבר: משולשים עם צבע ומאפיינים לחזית (aFac, aPar) — נאסף לפי אריח ושכבה, ונבנה ל-BufferGeometry אחד.
// aFac = (u, v): u — מספר "מפרצים" (חלונות) לאורך הקיר, v — גובה במטרים מבסיס הבניין (או אורך לאורך שיפוע הגג).
// aPar = (kind, seed, floorH, extra): kind — סוג המשטח בשיידר (ראו materials.js, K).
import * as THREE from 'three';
import { hypot3 } from '../../shared/hypot.js';
import { free } from '../../shared/free.js';

const Z2 = [0, 0]; // קואורדינטת חזית ריקה (קריאה בלבד)

// ריבוע הצלע הארוכה של משולש (i — הקודקוד הראשון)
export function triMaxEdge2(src, i) {
  const P = src.p, a = i * 3;
  let x = P[a] - P[a + 3], y = P[a + 1] - P[a + 4], z = P[a + 2] - P[a + 5];
  let m = x * x + y * y + z * z;
  x = P[a + 3] - P[a + 6]; y = P[a + 4] - P[a + 7]; z = P[a + 5] - P[a + 8];
  m = Math.max(m, x * x + y * y + z * z);
  x = P[a + 6] - P[a]; y = P[a + 7] - P[a + 1]; z = P[a + 8] - P[a + 2];
  return Math.max(m, x * x + y * y + z * z);
}

export class Geo {
  constructor(cap = 1024) {
    this.cap = cap;
    this.p = new Float32Array(cap * 3); this.n = new Float32Array(cap * 3); this.c = new Float32Array(cap * 3);
    this.f = new Float32Array(cap * 2); this.q = new Float32Array(cap * 4);
    this.count = 0;
  }
  /** מהמערכים של Geo אחר (roads_job.js, אחרי המעבר מה-Worker) */
  static of({ cap, count, p, n, c, f, q }) {
    if (!count) return new Geo();
    const g = Object.create(Geo.prototype); g.cap = cap; g.p = p; g.n = n; g.c = c; g.f = f; g.q = q; g.count = count;
    return g;
  }
  grow() {
    const cap = this.cap * (this.cap < 16384 ? 4 : 2); // (r4-load) פחות העתקות בדרך — build() ממילא חותך לגודל המדויק
    const g = (a, k) => { const b = new Float32Array(cap * k); b.set(a); free(a); return b; };
    this.p = g(this.p, 3); this.n = g(this.n, 3); this.c = g(this.c, 3); this.f = g(this.f, 2); this.q = g(this.q, 4);
    this.cap = cap;
  }
  // קודקוד אחד
  v(x, y, z, nx, ny, nz, r, g, b, fu, fv, k, s, fh, ex) {
    if (this.count >= this.cap) this.grow();
    const i = this.count++;
    const i3 = i * 3, i2 = i * 2, i4 = i * 4;
    const P = this.p, N = this.n, C = this.c, F = this.f, Q = this.q;
    P[i3] = x; P[i3 + 1] = y; P[i3 + 2] = z;
    N[i3] = nx; N[i3 + 1] = ny; N[i3 + 2] = nz;
    C[i3] = r; C[i3 + 1] = g; C[i3 + 2] = b;
    F[i2] = fu; F[i2 + 1] = fv;
    Q[i4] = k; Q[i4 + 1] = s; Q[i4 + 2] = fh; Q[i4 + 3] = ex;
  }
  // קודקוד מנקודה [x,y,z] ומקואורדינטת חזית [u,v] (r3-buildings-gfx: בלי פירוק מערכים ובלי בדיקת קיבולת לכל קודקוד —
  // שכבת הפרטים נבנית תוך כדי נסיעה, וזה החלק החם שלה)
  _pv(p, f, nx, ny, nz, r, g, b, k, s, fh, ex) {
    const i = this.count++;
    const i3 = i * 3, i2 = i * 2, i4 = i * 4;
    const P = this.p, N = this.n, C = this.c, F = this.f, Q = this.q;
    P[i3] = p[0]; P[i3 + 1] = p[1]; P[i3 + 2] = p[2];
    N[i3] = nx; N[i3 + 1] = ny; N[i3 + 2] = nz;
    C[i3] = r; C[i3 + 1] = g; C[i3 + 2] = b;
    F[i2] = f[0]; F[i2 + 1] = f[1];
    Q[i4] = k; Q[i4 + 1] = s; Q[i4 + 2] = fh; Q[i4 + 3] = ex;
  }
  // מרובע: ארבע נקודות (a,b,c,d) נגד כיוון השעון כשמסתכלים מהצד של הנורמל
  quad(a, b, c, d, nrm, col, fa, fb, fc, fd, par) {
    while (this.count + 6 > this.cap) this.grow();
    const nx = nrm[0], ny = nrm[1], nz = nrm[2], r = col[0], g = col[1], bl = col[2], k = par[0], s = par[1], fh = par[2], ex = par[3];
    this._pv(a, fa, nx, ny, nz, r, g, bl, k, s, fh, ex);
    this._pv(b, fb, nx, ny, nz, r, g, bl, k, s, fh, ex);
    this._pv(c, fc, nx, ny, nz, r, g, bl, k, s, fh, ex);
    this._pv(a, fa, nx, ny, nz, r, g, bl, k, s, fh, ex);
    this._pv(c, fc, nx, ny, nz, r, g, bl, k, s, fh, ex);
    this._pv(d, fd, nx, ny, nz, r, g, bl, k, s, fh, ex);
  }
  tri(a, b, c, nrm, col, fa, fb, fc, par) {
    while (this.count + 3 > this.cap) this.grow();
    const nx = nrm[0], ny = nrm[1], nz = nrm[2], r = col[0], g = col[1], bl = col[2], k = par[0], s = par[1], fh = par[2], ex = par[3];
    this._pv(a, fa, nx, ny, nz, r, g, bl, k, s, fh, ex);
    this._pv(b, fb, nx, ny, nz, r, g, bl, k, s, fh, ex);
    this._pv(c, fc, nx, ny, nz, r, g, bl, k, s, fh, ex);
  }
  // משולש עם נורמל מחושב (כיוון לפי סדר הנקודות)
  // (r4-load: כאן ובמרובע — בלי הקצאות ובלי Math.hypot; אותם מספרים בדיוק)
  triAuto(a, b, c, col, par, fa = Z2, fb = Z2, fc = Z2) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const L = hypot3(nx, ny, nz) || 1;
    nx /= L; ny /= L; nz /= L;
    while (this.count + 3 > this.cap) this.grow();
    const r = col[0], g = col[1], bl = col[2], k = par[0], s = par[1], fh = par[2], ex = par[3];
    this._pv(a, fa, nx, ny, nz, r, g, bl, k, s, fh, ex);
    this._pv(b, fb, nx, ny, nz, r, g, bl, k, s, fh, ex);
    this._pv(c, fc, nx, ny, nz, r, g, bl, k, s, fh, ex);
  }
  quadAuto(a, b, c, d, col, par, fa = Z2, fb = Z2, fc = Z2, fd = Z2) {
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2];
    const wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const L = hypot3(nx, ny, nz) || 1;
    nx /= L; ny /= L; nz /= L;
    while (this.count + 6 > this.cap) this.grow();
    const r = col[0], g = col[1], bl = col[2], k = par[0], s = par[1], fh = par[2], ex = par[3];
    this._pv(a, fa, nx, ny, nz, r, g, bl, k, s, fh, ex);
    this._pv(b, fb, nx, ny, nz, r, g, bl, k, s, fh, ex);
    this._pv(c, fc, nx, ny, nz, r, g, bl, k, s, fh, ex);
    this._pv(a, fa, nx, ny, nz, r, g, bl, k, s, fh, ex);
    this._pv(c, fc, nx, ny, nz, r, g, bl, k, s, fh, ex);
    this._pv(d, fd, nx, ny, nz, r, g, bl, k, s, fh, ex);
  }
  // תיבה מסובבת סביב Y: מרכז (x,y0 בבסיס,z), מידות (w לאורך הכיוון ang, d לרוחב), גובה h
  box(x, y0, z, w, d, h, ang, col, par, opts = {}) {
    const c = Math.cos(ang), s = Math.sin(ang);
    const hw = w / 2, hd = d / 2;
    const P = (lx, lz, y) => [x + lx * c - lz * s, y, z + lx * s + lz * c];
    const y1 = y0 + h;
    const p0 = P(-hw, -hd, 0), p1 = P(hw, -hd, 0), p2 = P(hw, hd, 0), p3 = P(-hw, hd, 0);
    const ring = [p0, p1, p2, p3];
    const fh = par[2] || 3.2;
    for (let i = 0; i < 4; i++) {
      const a = ring[i], b = ring[(i + 1) % 4];
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const nx = (b[2] - a[2]) / (len || 1), nz = -(b[0] - a[0]) / (len || 1);
      const bays = opts.bays ? Math.max(1, Math.round(len / opts.bays)) : len;
      this.quad([b[0], y0, b[2]], [a[0], y0, a[2]], [a[0], y1, a[2]], [b[0], y1, b[2]],
        [nx, 0, nz], col, [bays, 0], [0, 0], [0, h], [bays, h], par);
    }
    if (!opts.noTop) {
      const tc = opts.topCol || col;
      const tp = opts.topPar || par;
      this.quad([p0[0], y1, p0[2]], [p3[0], y1, p3[2]], [p2[0], y1, p2[2]], [p1[0], y1, p1[2]], [0, 1, 0], tc,
        [0, 0], [0, 0], [0, 0], [0, 0], tp);
    }
    if (opts.bottom) {
      this.quad([p0[0], y0, p0[2]], [p1[0], y0, p1[2]], [p2[0], y0, p2[2]], [p3[0], y0, p3[2]], [0, -1, 0], col,
        [0, 0], [0, 0], [0, 0], [0, 0], par);
    }
  }
  // תיבה בין שתי נקודות בתלת־ממד (קורה/כבל): חתך ריבועי בעובי t
  beam(ax, ay, az, bx, by, bz, t, col, par) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const L = Math.hypot(dx, dy, dz) || 1;
    const d = [dx / L, dy / L, dz / L];
    let up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let u = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]];
    let ul = Math.hypot(...u) || 1; u = u.map((x) => x / ul);
    let w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    const h = t / 2;
    const corner = (cx, cy, cz, i) => {
      const su = (i === 0 || i === 3) ? -h : h, sw = (i < 2) ? -h : h;
      return [cx + u[0] * su + w[0] * sw, cy + u[1] * su + w[1] * sw, cz + u[2] * su + w[2] * sw];
    };
    const A = [0, 1, 2, 3].map((i) => corner(ax, ay, az, i));
    const B = [0, 1, 2, 3].map((i) => corner(bx, by, bz, i));
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.quadAuto(A[i], A[j], B[j], B[i], col, par);
    }
  }
  // גליל/מנסרה אנכית: מרכז, רדיוס תחתון/עליון, גובה, מספר צלעות
  cyl(x, y0, z, r0, r1, h, seg, col, par, opts = {}) {
    const y1 = y0 + h;
    const per = 2 * Math.PI * r0;
    const bays = opts.bays ? Math.max(1, Math.round(per / opts.bays)) : seg;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const am = (a0 + a1) / 2;
      const slope = (r0 - r1) / (h || 1);
      const nl = Math.hypot(1, slope);
      const nrm = [Math.cos(am) / nl, slope / nl, Math.sin(am) / nl], first = this.count;
      const u0 = (i / seg) * bays, u1 = ((i + 1) / seg) * bays;
      this.quad([x + c0 * r0, y0, z + s0 * r0], [x + c0 * r1, y1, z + s0 * r1], [x + c1 * r1, y1, z + s1 * r1], [x + c1 * r0, y0, z + s1 * r0],
        nrm, col, [u0, 0], [u0, h], [u1, h], [u1, 0], par);
      // עמוד עגול (10 צלעות ומעלה, חומר חלק): נורמל לכל קודקוד — בלי פאות גלויות ובלי משולש נוסף. הסדר: a b c a c d
      if (seg >= (opts.smooth ? 3 : 10) && (par[0] === 0 || par[0] === 5) && !opts.flat) for (let q = 0; q < 6; q++) { const e = q === 2 || q > 3 ? 1 : 0, o = (first + q) * 3; this.n[o] = (e ? c1 : c0) / nl; this.n[o + 2] = (e ? s1 : s0) / nl; }
      if (!opts.noTop && r1 > 0) this.tri([x, y1, z], [x + c1 * r1, y1, z + s1 * r1], [x + c0 * r1, y1, z + s0 * r1], [0, 1, 0], opts.topCol || col, [0, 0], [0, 0], [0, 0], opts.topPar || par);
    }
  }
  // בחירת משולשים ל-append: sel — 0 הכול, 1 רק אופקיים (|ny| ≥ 0.7), 2 רק "אנכיים" (השאר), או פונקציה (src, i) → bool
  // (i — הקודקוד הראשון של המשולש)
  static pick(src, sel, i) {
    if (typeof sel === 'function') return sel(src, i);
    return (Math.abs(src.n[i * 3 + 1]) >= 0.7) === (sel === 1);
  }
  static countSel(src, sel) {
    if (!sel) return src.count;
    let n = 0;
    for (let i = 0; i < src.count; i += 3) if (Geo.pick(src, sel, i)) n += 3;
    return n;
  }
  // הוספת המשולשים של Geo אחר (סבב 4 — איחוד שכבות לרשת אחת לאריח). kind — דורס את aPar.x (סוג המשטח בשיידר)
  append(src, sel = 0, kind = null) {
    if (!src || !src.count) return;
    // (r4-load) יש מקום לכל המקור — בלי מעבר ספירה (הבחירה עצמה נבדקת פעם אחת לכל משולש)
    const need = this.count + src.count <= this.cap ? 0 : this.count + Geo.countSel(src, sel);
    while (this.cap < need) this.grow();
    const o = this.count;
    if (!sel) {
      const n = src.count;
      this.p.set(src.p.subarray(0, n * 3), o * 3); this.n.set(src.n.subarray(0, n * 3), o * 3); this.c.set(src.c.subarray(0, n * 3), o * 3);
      this.f.set(src.f.subarray(0, n * 2), o * 2); this.q.set(src.q.subarray(0, n * 4), o * 4);
      this.count += n;
    } else {
      // (r4-load) רצף של משולשים שנבחרו מועתק בבת אחת (קודם — עשר תצוגות זמניות לכל משולש)
      const n = src.count;
      for (let i = 0; i < n;) {
        if (!Geo.pick(src, sel, i)) { i += 3; continue; }
        let e = i + 3;
        while (e < n && Geo.pick(src, sel, e)) e += 3;
        copyVerts(src, i, e, this, this.count);
        this.count += e - i;
        i = e + 3; // המשולש e כבר נבדק ולא נבחר
      }
    }
    if (kind != null) for (let i = o; i < this.count; i++) this.q[i * 4] = kind;
  }
  /** append(src) בצעדים (הכול, בלי בחירה) */
  *appendSteps(src, m = 24000) {
    if (!src || !src.count) return; while (this.cap < this.count + src.count) { this.grow(); yield; }
    for (let i = 0; i < src.count; i += m) { const e = Math.min(src.count, i + m); copyVerts(src, i, e, this, this.count); this.count += e - i; yield; }
  }
  // r3-perf3: אותה בנייה בשלבים (מחולל) — כל מאפיין בשלב משלו, כדי שתא פרטים גדול (medium/high: עד ~16 מ"ש) יתחלק
  // על פני כמה פריימים. התוצאה זהה ל-build()
  *buildSteps() {
    const g = new THREE.BufferGeometry();
    const n = this.count;
    g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, n * 3), 3));
    yield;
    g.setAttribute('normal', yield* packNormalSteps(this.n, n));
    yield;
    g.setAttribute('color', yield* packColorSteps(this.c, n));
    yield;
    g.setAttribute('aFac', new THREE.BufferAttribute(this.f.slice(0, n * 2), 2)); yield;
    g.setAttribute('aPar', new THREE.BufferAttribute(this.q.slice(0, n * 4), 4));
    yield;
    yield* boundSteps(g);
    return g;
  }
  // own — (r4-load) הבונה לא ישמש שוב לכתיבה: כשהוא מלא בדיוק, המאפיינים לוקחים את המערכים שלו בלי העתקה
  build(noBounds = false, own = false) {
    const g = new THREE.BufferGeometry();
    const n = this.count;
    const take = (a, k) => (own && a.length === n * k ? a : a.slice(0, n * k));
    g.setAttribute('position', new THREE.BufferAttribute(take(this.p, 3), 3));
    // זיכרון GPU (סבב 3): נורמל ב-Int8 מנורמל (3 בתים במקום 12), צבע ב-Uint16 מנורמל (6 במקום 12) כשהוא בטווח 0..1.
    // השיידר מקבל אותם כ-float כרגיל (normalized) — אותה תמונה; כל העיר — כ-25% פחות זיכרון גיאומטריה.
    g.setAttribute('normal', packNormals(this.n, n));
    g.setAttribute('color', packColors(this.c, n));
    g.setAttribute('aFac', new THREE.BufferAttribute(take(this.f, 2), 2));
    g.setAttribute('aPar', new THREE.BufferAttribute(take(this.q, 4), 4));
    if (!noBounds) { g.computeBoundingSphere(); g.computeBoundingBox(); }
    if (own) { const A = g.attributes; free(this.n, this.c); for (const [a, k] of [[this.p, 'position'], [this.f, 'aFac'], [this.q, 'aPar']]) if (A[k].array !== a) free(a); }
    return g;
  }
}

// הקודקודים [i, e) של src אל d ב-dst; רצף קצר — לולאה (זול מתצוגות), ארוך — העתקת בלוק
function copyVerts(src, i, e, dst, d) {
  const sp = src.p, sn = src.n, sc = src.c, sf = src.f, sq = src.q, dp = dst.p, dn = dst.n, dc = dst.c, df = dst.f, dq = dst.q;
  if (e - i > 24) {
    dp.set(sp.subarray(i * 3, e * 3), d * 3); dn.set(sn.subarray(i * 3, e * 3), d * 3); dc.set(sc.subarray(i * 3, e * 3), d * 3);
    df.set(sf.subarray(i * 2, e * 2), d * 2); dq.set(sq.subarray(i * 4, e * 4), d * 4);
    return;
  }
  for (let a = i * 3, b = d * 3; a < e * 3; a++, b++) { dp[b] = sp[a]; dn[b] = sn[a]; dc[b] = sc[a]; }
  for (let a = i * 2, b = d * 2; a < e * 2; a++, b++) df[b] = sf[a];
  for (let a = i * 4, b = d * 4; a < e * 4; a++, b++) dq[b] = sq[a];
}
// אותם חישובים בצעדים של CH מספרים (r8-smooth: רשת של 200 אלף קודקודים לא עוצרת פריים); אותה תוצאה בדיוק
const CH = 90000;
function* packNormalSteps(src, n) {
  const out = new Int8Array(n * 3);
  for (let a = 0; a < n * 3; a += CH) { const e = Math.min(n * 3, a + CH); for (let i = a; i < e; i++) { const v = src[i]; out[i] = Math.round((v > 1 ? 1 : v < -1 ? -1 : v) * 127); } if (e < n * 3) yield; }
  return new THREE.BufferAttribute(out, 3, true);
}
function* packColorSteps(src, n) {
  for (let a = 0; a < n * 3; a += CH * 3) { const e = Math.min(n * 3, a + CH * 3); for (let i = a; i < e; i++) { const v = src[i]; if (!(v >= 0 && v <= 1)) return new THREE.BufferAttribute(src.slice(0, n * 3), 3); } if (e < n * 3) yield; }
  const out = new Uint16Array(n * 3);
  for (let a = 0; a < n * 3; a += CH) { const e = Math.min(n * 3, a + CH); for (let i = a; i < e; i++) out[i] = Math.round(src[i] * 65535); if (e < n * 3) yield; }
  return new THREE.BufferAttribute(out, 3, true);
}
function* boundSteps(g) { // כמו computeBoundingBox ואז computeBoundingSphere של three
  const P = g.attributes.position.array, n = P.length, b = new THREE.Box3(), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let a = 0; a < n; a += CH) { const e = Math.min(n, a + CH); for (let i = a; i < e; i += 3) for (let k = 0; k < 3; k++) { const v = P[i + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } if (e < n) yield; }
  b.min.fromArray(lo); b.max.fromArray(hi); g.boundingBox = b; const s = new THREE.Sphere(); b.getCenter(s.center); let r = 0; const { x, y, z } = s.center;
  for (let a = 0; a < n; a += CH) { const e = Math.min(n, a + CH); for (let i = a; i < e; i += 3) { const d = (P[i] - x) ** 2 + (P[i + 1] - y) ** 2 + (P[i + 2] - z) ** 2; if (d > r) r = d; } if (e < n) yield; }
  s.radius = Math.sqrt(r); g.boundingSphere = s;
}
function packNormals(src, n) {
  const out = new Int8Array(n * 3);
  for (let i = 0; i < n * 3; i++) { const v = src[i]; out[i] = Math.round((v > 1 ? 1 : v < -1 ? -1 : v) * 127); }
  return new THREE.BufferAttribute(out, 3, true);
}
function packColors(src, n) {
  let ok = true;
  for (let i = 0; i < n * 3; i++) { const v = src[i]; if (!(v >= 0 && v <= 1)) { ok = false; break; } }
  if (!ok) return new THREE.BufferAttribute(src.slice(0, n * 3), 3);
  const out = new Uint16Array(n * 3);
  for (let i = 0; i < n * 3; i++) out[i] = Math.round(src[i] * 65535);
  return new THREE.BufferAttribute(out, 3, true);
}

// צבע hex → [r,g,b] לינארי (הצבעים בטבלת העיצוב הם sRGB)
const _c = new THREE.Color();
export function col(hex, mul = 1) {
  _c.set(hex);
  return [_c.r * mul, _c.g * mul, _c.b * mul];
}
export function mixCol(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

// (r7-roads) שום עמוד או רגל לא עומדים על כביש. onRoad — על משטח הכביש, או קרוב לשפה פחות מ-min מ'.
export function onRoad(env, x, z, min = 0.3) {
  const r = env.roadDist ? env.roadDist(x, z) : null;
  if (r && r.dist < min) return true;
  const F = env.net && env.net.FP;
  return !!F && F.yAt(x, z, null) != null;
}
// באמצע משטח כביש (גם 0.3 מ' לכל צד), בגובה y — קטע מעקה כאן חוסם נתיב
export function inRoad(F, x, z, y, m = 0.3) {
  return !!F && [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]].every(([i, j]) => F.yAt(x + i, z + j, y) != null);
}
// קטעי ה-t‏ (0..1) של מעקה a→b שאינם חוצים כביש; קטע שכולו בצד — [[0, 1]] (אותה גאומטריה בדיוק)
export function railSpans(F, ax, az, ay, bx, bz, by) {
  if (!F) return [[0, 1]];
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.25)), out = [];
  let from = -1, cut = false;
  for (let i = 0; i <= n; i++) {
    const t = i / n, bad = inRoad(F, ax + (bx - ax) * t, az + (bz - az) * t, ay + (by - ay) * t, 0.08);
    if (bad) cut = true;
    if (!bad && from < 0) from = t;
    if ((bad || i === n) && from >= 0) { const to = bad ? (i - 1) / n : 1; if ((to - from) * Math.hypot(bx - ax, bz - az) > 0.4) out.push([from, to]); from = -1; }
  }
  return cut ? out : [[0, 1]];
}
// הנקודה הקרובה ביותר שאינה על כביש (ו-ok מסכים לה); אין כזאת עד maxR — הנקודה המקורית
export function offRoad(env, x, z, min = 0.6, maxR = 14, ok = null) {
  for (let r = 0; r <= maxR; r += 0.5) for (let k = 0; k < (r ? 16 : 1); k++) {
    const a = (k / 16) * Math.PI * 2, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r;
    if (!onRoad(env, X, Z, min) && (!ok || ok(X, Z))) return [X, Z];
  }
  return [x, z];
}
// הקרקע שעומדים עליה: על סיפון של גשר / גשרון (עד 5 מ' מפני השטח — מעבר לזה זה כביש שעובר מעל) הסיפון, אחרת פני השטח.
// בלי זה פנסים וריהוט שעל הגשר נבנו בגובה הקרקע שמתחתיו — שקועים מטר־שניים בתוך הסיפון
export function standY(env, x, z) {
  const h = env.H(x, z), d = env.deckAt ? env.deckAt(x, z) : null;
  return d != null && Math.abs(d - h) < 5 ? d : h;
}

// אקראי דטרמיניסטי מקומי (לבנייה — לא לסימולציה)
export function hash1(n) {
  let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
export function rngOf(seed) {
  let a = (seed | 0) + 0x6d2b79f5;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
