// בית הכנסת הגדול — ערכת הבנייה: קירות אבן עם פתחים מקושתים עמוקים, כרכובים, שיניות וכדורים מוזהבים, לתוך Geo של העיר
// (אותו חומר ואותה תוכנית שיידר כמו כל הבניינים — בלי קומפילציה חדשה כשמתקרבים).
// נקודה מקומית: [v, y, s] (מזרח, למעלה, דרום). לכל קודקוד: צבע × הצללה אפויה (ao), ואור לילה אפוי (nl) ב-aPar.z.
import { K } from '../materials.js';
import { SYN, F, G0 } from './layout.js';

const ca = Math.cos(SYN.ang), sa = Math.sin(SYN.ang);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const ST = { ashlar: 0, smooth: 1, glass: 2, gold: 3 };

export class Kit {
  constructor(g) { this.g = g; this.main = g; this.small = null; this.col = [0.7, 0.6, 0.45]; this.ex = 0; this.seed = 3; }
  /** פרטים קטנים: נאספים ל-Geo נפרד ומצוירים רק מקרוב (אותו חוצץ, טווח ציור אחר) */
  fine(fn) { const was = this.g; if (this.small) this.g = this.small; try { return fn(); } finally { this.g = was; } }
  // אור הלילה: זרקורים חמים מלמטה, שדועכים עם הגובה, ועוד תאורה עדינה מאחורי השיניות
  nl(p) {
    const y = p[1];
    if (y < F - 0.05) return 0.42 * Math.exp(-(y - G0) / 3.2);
    const h = y - F;
    return 0.80 * Math.exp(-h / 8.5) + 0.10 + 0.30 * clamp((h - 27) / 5, 0, 1) * clamp((46 - h) / 14, 0, 1);
  }
  _v(p, n, c, ao, nl, f0, f1, k, ex) {
    const x = SYN.C[0] + p[0] * ca + p[2] * sa, z = SYN.C[1] - p[0] * sa + p[2] * ca;
    this.g.v(x, p[1], z, n[0] * ca + n[2] * sa, n[1], -n[0] * sa + n[2] * ca, c[0] * ao, c[1] * ao, c[2] * ao, f0, f1, k, this.seed, 1 + nl, ex);
  }
  /** מרובע a,b,c,d; o: { out: כיוון החוצה, col, k, ex, ao: מספר|[4], nl: מספר|[4], uv: [[u,v]×4] } */
  quad(a, b, c, d, o = {}) {
    let nx = (c[1] - a[1]) * (d[2] - b[2]) - (c[2] - a[2]) * (d[1] - b[1]);
    let ny = (c[2] - a[2]) * (d[0] - b[0]) - (c[0] - a[0]) * (d[2] - b[2]);
    let nz = (c[0] - a[0]) * (d[1] - b[1]) - (c[1] - a[1]) * (d[0] - b[0]);
    const L = Math.hypot(nx, ny, nz); if (L < 1e-7) return;
    nx /= L; ny /= L; nz /= L;
    let P = [a, b, c, d], I = [0, 1, 2, 3];
    const out = o.out;
    if (out && nx * out[0] + ny * out[1] + nz * out[2] < 0) { nx = -nx; ny = -ny; nz = -nz; P = [a, d, c, b]; I = [0, 3, 2, 1]; }
    const n = [nx, ny, nz], col = o.col || this.col, k = o.k == null ? K.ASHLAR : o.k, ex = o.ex == null ? this.ex : o.ex;
    const flat = Math.abs(ny) > 0.7, hl = Math.hypot(nx, nz) || 1, tv = nz / hl, ts = -nx / hl;
    const tri = (i) => {
      const p = P[i], j = I[i];
      const ao = Array.isArray(o.ao) ? o.ao[j] : o.ao == null ? 1 : o.ao;
      const nl = Array.isArray(o.nl) ? o.nl[j] : o.nl == null ? this.nl(p) * (flat && ny > 0 ? 0.45 : 1) : o.nl;
      const f0 = o.uv ? o.uv[j][0] : flat ? p[0] : p[0] * tv + p[2] * ts;
      const f1 = o.uv ? o.uv[j][1] : flat ? p[2] : p[1] - G0;
      this._v(p, n, col, ao, nl, f0, f1, k, ex);
    };
    tri(0); tri(1); tri(2); tri(0); tri(2); tri(3);
  }
  tri(a, b, c, o = {}) { this.quad(a, b, c, c, { ...o, tri: 1 }); }

  /** תיבה מקבילה לצירים; o.skip: מחרוזת של פאות שלא מציירים מתוך "vVsSyY" (קטן — הצד השלילי) */
  box(v0, v1, s0, s1, y0, y1, o = {}) {
    const sk = o.skip || '', aoB = o.aoB == null ? 0.86 : o.aoB, W = { ...o, ao: [aoB, aoB, 1, 1] };
    if (!sk.includes('S')) this.quad([v0, y0, s1], [v1, y0, s1], [v1, y1, s1], [v0, y1, s1], { ...W, out: [0, 0, 1] });
    if (!sk.includes('s')) this.quad([v0, y0, s0], [v1, y0, s0], [v1, y1, s0], [v0, y1, s0], { ...W, out: [0, 0, -1] });
    if (!sk.includes('V')) this.quad([v1, y0, s0], [v1, y0, s1], [v1, y1, s1], [v1, y1, s0], { ...W, out: [1, 0, 0] });
    if (!sk.includes('v')) this.quad([v0, y0, s0], [v0, y0, s1], [v0, y1, s1], [v0, y1, s0], { ...W, out: [-1, 0, 0] });
    if (!sk.includes('Y')) this.quad([v0, y1, s0], [v1, y1, s0], [v1, y1, s1], [v0, y1, s1], { ...o, ao: o.aoT == null ? 1.04 : o.aoT, out: [0, 1, 0] });
    if (sk.includes('b')) this.quad([v0, y0, s0], [v1, y0, s0], [v1, y0, s1], [v0, y0, s1], { ...o, ao: 0.62, out: [0, -1, 0] });
  }
  /** שן פשוטה לגוש הרחוק: קופסה שמתחדדת למעלה (10 משולשים), כולה בתוך השן המפורטת */
  taper(v, s, a, b, y0, ka, kb, y1) {
    const o = { col: this.col, ex: 0, ao: [0.84, 0.84, 1, 1] }, L = [[-a, -b], [a, -b], [a, b], [-a, b]], U = L.map((p) => [p[0] * ka, p[1] * kb]);
    [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach((n, i) => { const j = (i + 1) % 4; this.quad([v + L[i][0], y0, s + L[i][1]], [v + L[j][0], y0, s + L[j][1]], [v + U[j][0], y1, s + U[j][1]], [v + U[i][0], y1, s + U[i][1]], { ...o, out: [n[0], 0.1, n[1]] }); });
    this.quad([v + U[0][0], y1, s + U[0][1]], [v + U[1][0], y1, s + U[1][1]], [v + U[2][0], y1, s + U[2][1]], [v + U[3][0], y1, s + U[3][1]], { ...o, ao: 1.04, out: [0, 1, 0] });
  }
  /** פרופיל מסביב למלבן: prof = [[בליטה, y], …] מלמטה למעלה; sides — אילו צלעות ("NSEW") */
  skirt(r, prof, o = {}) {
    const [v0, v1, s0, s1] = r, sides = o.sides || 'NSEW';
    for (let i = 0; i + 1 < prof.length; i++) {
      const [d0, y0, a0 = 1] = prof[i], [d1, y1, a1 = 1] = prof[i + 1];
      const c = (d, y) => [[v0 - d, y, s0 - d], [v1 + d, y, s0 - d], [v1 + d, y, s1 + d], [v0 - d, y, s1 + d]];
      const A = c(d0, y0), B = c(d1, y1), up = Math.abs(y1 - y0) < 1e-6 ? (d1 < d0 ? 1 : -1) : 0;
      const tilt = up ? 0 : (d0 - d1) / Math.max(1e-6, y1 - y0);
      [['N', 0, 1, [0, 0, -1]], ['E', 1, 2, [1, 0, 0]], ['S', 2, 3, [0, 0, 1]], ['W', 3, 0, [-1, 0, 0]]].forEach(([k, i0, i1, n]) => {
        if (!sides.includes(k)) return;
        this.quad(A[i0], A[i1], B[i1], B[i0], { ...o, ao: [a0, a0, a1, a1], out: up ? [0, up, 0] : [n[0], tilt, n[2]] });
      });
    }
  }
  /** מעקה גג: ארבעה קירות בעובי t בתוך המלבן */
  parapet(r, t, y0, y1, o = {}) {
    const [v0, v1, s0, s1] = r;
    this.box(v0, v1, s0, s0 + t, y0, y1, o); this.box(v0, v1, s1 - t, s1, y0, y1, o);
    this.box(v0, v0 + t, s0 + t, s1 - t, y0, y1, { ...o, skip: 'sS' }); this.box(v1 - t, v1, s0 + t, s1 - t, y0, y1, { ...o, skip: 'sS' });
  }
  /** כדור (מוזהב) */
  ball(v, y, s, r, seg = 8, rows = 5, o = {}) {
    const g = o.col || this.gold, pt = (i, j) => { const a = (i / seg) * Math.PI * 2, b = -Math.PI / 2 + (j / rows) * Math.PI; return [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]; };
    const nl = o.nl == null ? 0.9 : o.nl, ex = o.ex == null ? ST.gold : o.ex;
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
      const q = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)];
      const put = (n) => this._v([v + n[0] * r, y + n[1] * r, s + n[2] * r], n, g, 0.8 + 0.25 * n[1], nl, 0, 0, K.ASHLAR, ex);
      if (j < rows - 1) { put(q[0]); put(q[2]); put(q[1]); }
      if (j > 0) { put(q[0]); put(q[3]); put(q[2]); }
    }
  }
  /** גליל אנכי (עמוד) עם נורמלים חלקים */
  cyl(v, s, y0, y1, r0, r1, seg = 10, o = {}) {
    const col = o.col || this.col, ex = o.ex == null ? 1 : o.ex;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const n0 = [Math.cos(a0), 0, Math.sin(a0)], n1 = [Math.cos(a1), 0, Math.sin(a1)];
      const p = (n, r, y) => [v + n[0] * r, y, s + n[2] * r];
      const u0 = a0 * r0, u1 = a1 * r0, k = o.k == null ? K.ASHLAR : o.k;
      const put = (n, r, y, u, ao) => { const q = p(n, r, y); this._v(q, n, col, ao, o.nl == null ? this.nl(q) : o.nl, u, y - G0, k, ex); };
      put(n0, r0, y0, u0, 0.8); put(n0, r1, y1, u0, 1); put(n1, r1, y1, u1, 1);
      put(n0, r0, y0, u0, 0.8); put(n1, r1, y1, u1, 1); put(n1, r0, y0, u1, 0.8);
    }
  }

  // ---------- קיר עם פתחים ----------
  /** מישור קיר מ-a ל-b (משמאל לימין כשמסתכלים מבחוץ): P(u, y, d) — d>0 החוצה */
  plane(a, b) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, us = (b[1] - a[1]) / L, n = [-us, 0, ux];
    return { L, n, u: [ux, 0, us], P: (u, y, d = 0) => [a[0] + ux * u + n[0] * d, y, a[1] + us * u + n[2] * d] };
  }
  /** לוח קיר חלק מחולק לגובה (להצללה ולאור האפוי) */
  panel(W, u0, u1, y0, y1, o = {}) {
    if (u1 - u0 < 0.01 || y1 - y0 < 0.01) return;
    const n = Math.max(1, Math.round((y1 - y0) / (o.step || 6)));
    const ao = o.aoFn || (() => 1);
    for (let i = 0; i < n; i++) {
      const a = y0 + ((y1 - y0) * i) / n, b = y0 + ((y1 - y0) * (i + 1)) / n;
      this.quad(W.P(u0, a), W.P(u1, a), W.P(u1, b), W.P(u0, b), { ...o, out: W.n, ao: [ao(u0, a), ao(u1, a), ao(u1, b), ao(u0, b)] });
    }
  }
  /**
   * קיר עם פתחים: openings [{ u, w, y0, ys, d, seg, fill: 'glass'|'door'|'none'|'blind', trim, mull, glow }] — קשת חצי עגולה מעל ys.
   * כמה פתחים באותו u — זה מעל זה.
   */
  wall(a, b, y0, y1, openings = [], o = {}) {
    const W = this.plane(a, b), groups = new Map();
    for (const q of openings) { const k = q.u.toFixed(2); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(q); }
    const cols = [...groups.values()].map((l) => ({ u: l[0].u, w: Math.max(...l.map((q) => q.w)), l: l.sort((p, q) => p.y0 - q.y0) })).sort((p, q) => p.u - q.u);
    const aoFn = o.aoFn || ((u, y) => 0.80 + 0.20 * clamp((y - y0) / 5, 0, 1) - 0.13 * clamp(1 - (y1 - y) / 2.5, 0, 1));
    const po = { ...o, aoFn };
    let x = 0;
    for (const c of cols) {
      this.panel(W, x, c.u - c.w / 2, y0, y1, po);
      let y = y0;
      for (const q of c.l) {
        this.panel(W, c.u - c.w / 2, c.u + c.w / 2, y, q.y0, po);
        if (q.w < c.w - 0.01) { this.panel(W, c.u - c.w / 2, c.u - q.w / 2, q.y0, q.ys + q.w / 2 + 0.4, po); this.panel(W, c.u + q.w / 2, c.u + c.w / 2, q.y0, q.ys + q.w / 2 + 0.4, po); }
        y = this.opening(W, q, po);
      }
      this.panel(W, c.u - c.w / 2, c.u + c.w / 2, y, y1, po);
      x = c.u + c.w / 2;
    }
    this.panel(W, x, W.L, y0, y1, po);
    return W;
  }
  opening(W, q, o) {
    const r = q.w / 2, n = q.seg || 12, d = q.d == null ? 0.8 : q.d, top = q.ys + r + 0.4, out = W.n;
    const arc = (i, rr = r) => { const t = Math.PI * (1 - i / n); return [q.u + Math.cos(t) * rr, q.ys + Math.sin(t) * rr]; };
    // הקיר מעל הקשת
    for (let i = 0; i < n; i++) {
      const A = arc(i), B = arc(i + 1);
      this.quad(W.P(A[0], A[1]), W.P(B[0], B[1]), W.P(B[0], top), W.P(A[0], top), { ...o, out, ao: [0.94, 0.94, 1, 1] });
    }
    // עומק הפתח
    if (d > 0.01) {
      const RV = { ...o, ex: ST.smooth, col: o.trimCol || o.col, ao: [0.92, 0.5, 0.5, 0.92] };
      const lit = q.glow || ((q.fill || 'glass') === 'glass' ? 0.8 : 0);
      if (lit) RV.nl = [this.nl(W.P(q.u, q.y0)) * 0.8, lit, lit, this.nl(W.P(q.u, q.ys)) * 0.8];
      const L = q.u - r, R = q.u + r;
      this.quad(W.P(L, q.y0), W.P(L, q.y0, -d), W.P(L, q.ys, -d), W.P(L, q.ys), { ...RV, out: W.u });
      this.quad(W.P(R, q.y0), W.P(R, q.y0, -d), W.P(R, q.ys, -d), W.P(R, q.ys), { ...RV, out: [-W.u[0], 0, -W.u[2]] });
      if (!q.noSill) this.quad(W.P(L, q.y0), W.P(L, q.y0, -d), W.P(R, q.y0, -d), W.P(R, q.y0), { ...RV, ao: [1.05, 0.7, 0.7, 1.05], out: [0, 1, 0] });
      for (let i = 0; i < n; i++) {
        const A = arc(i), B = arc(i + 1), mx = q.u - (A[0] + B[0]) / 2, my = q.ys - (A[1] + B[1]) / 2;
        this.quad(W.P(A[0], A[1]), W.P(A[0], A[1], -d), W.P(B[0], B[1], -d), W.P(B[0], B[1]), { ...RV, out: [W.u[0] * mx, my, W.u[2] * mx] });
      }
    }
    const fill = q.fill || 'glass';
    if (fill === 'glass' || fill === 'blind') this.pane(W, q, -d, fill === 'blind' ? { ...o, ex: ST.ashlar, ao: 0.72 } : { col: [1, 1, 1], ex: ST.glass, ao: 1 }, n);
    if (q.trim) this.archivolt(W, q, o, n);
    if (q.mull && fill === 'glass') this.mullions(W, q, -d, o);
    return top;
  }
  // שמשה מקושתת במישור d
  pane(W, q, d, o, n = 12) {
    const r = q.w / 2, g = q.glow == null ? 1 : q.glow, isG = o.ex === ST.glass, rows = isG ? 2 : 1;
    const nl = (y) => (isG ? g * (0.62 + 0.6 * clamp((y - q.y0) / (q.ys + r - q.y0), 0, 1)) : this.nl(W.P(q.u, y)) * 0.7);
    const Q = (p, u) => ({ ...o, out: W.n, nl: p.map((e) => nl(e[1])), uv: isG ? p.map((e) => [e[0] - q.u, e[1] - q.y0]) : u });
    const put = (p) => this.quad(W.P(p[0][0], p[0][1], d), W.P(p[1][0], p[1][1], d), W.P(p[2][0], p[2][1], d), W.P(p[3][0], p[3][1], d), Q(p));
    for (let i = 0; i < rows; i++) { const a = q.y0 + ((q.ys - q.y0) * i) / rows, b = q.y0 + ((q.ys - q.y0) * (i + 1)) / rows; put([[q.u - r, a], [q.u + r, a], [q.u + r, b], [q.u - r, b]]); }
    for (let i = 0; i < n / 2; i++) {
      const t0 = (Math.PI / 2) * (i / (n / 2)), t1 = (Math.PI / 2) * ((i + 1) / (n / 2));
      const c0 = Math.cos(t0) * r, c1 = Math.cos(t1) * r, y0 = q.ys + Math.sin(t0) * r, y1 = q.ys + Math.sin(t1) * r;
      put([[q.u - c0, y0], [q.u + c0, y0], [q.u + c1, y1], [q.u - c1, y1]]);
    }
  }
  // מסגרת אבן בולטת סביב הפתח, אבן ראשה וסף
  archivolt(W, q, o, n) {
    const r = q.w / 2, t = q.trim === true ? 0.55 : q.trim, p = q.trimOut || 0.28, R = r + t, T = { ...o, col: o.trimCol || o.col, ex: ST.smooth }, out = W.n;
    const pt = (i, rr) => { const a = Math.PI * (1 - i / n); return [q.u + Math.cos(a) * rr, q.ys + Math.sin(a) * rr]; };
    for (const m of [-1, 1]) {
      const a = q.u + m * r, b = q.u + m * R;
      this.quad(W.P(a, q.y0, p), W.P(b, q.y0, p), W.P(b, q.ys, p), W.P(a, q.ys, p), { ...T, out, ao: [0.95, 0.95, 1.06, 1.06] });
      this.quad(W.P(b, q.y0, 0), W.P(b, q.y0, p), W.P(b, q.ys, p), W.P(b, q.ys, 0), { ...T, out: [W.u[0] * m, 0, W.u[2] * m], ao: [0.7, 0.9, 0.9, 0.7] });
      this.quad(W.P(a, q.y0, 0), W.P(a, q.y0, p), W.P(a, q.ys, p), W.P(a, q.ys, 0), { ...T, out: [-W.u[0] * m, 0, -W.u[2] * m], ao: 0.88 });
    }
    for (let i = 0; i < n; i++) {
      const a = pt(i, r), b = pt(i + 1, r), c = pt(i + 1, R), d = pt(i, R), mx = (c[0] + d[0]) / 2 - q.u, my = (c[1] + d[1]) / 2 - q.ys;
      this.quad(W.P(a[0], a[1], p), W.P(b[0], b[1], p), W.P(c[0], c[1], p), W.P(d[0], d[1], p), { ...T, out, ao: 1.06 });
      this.quad(W.P(d[0], d[1], 0), W.P(d[0], d[1], p), W.P(c[0], c[1], p), W.P(c[0], c[1], 0), { ...T, out: [W.u[0] * mx, my, W.u[2] * mx], ao: [0.75, 1.02, 1.02, 0.75] });
      this.quad(W.P(a[0], a[1], 0), W.P(a[0], a[1], p), W.P(b[0], b[1], p), W.P(b[0], b[1], 0), { ...T, out: [-W.u[0] * mx, -my, -W.u[2] * mx], ao: 0.72 });
    }
    if (q.key !== false) this.lump(W, q.u, q.ys + r - 0.1, 0.32 + t * 0.3, t + 0.45, p + 0.22, T);
    if (!q.noSill) this.lump(W, q.u, q.y0 - 0.45, R + 0.25, 0.45, p + 0.25, T);
  }
  // גוש אבן על מישור הקיר: מרכז u, תחתית y, חצי רוחב hw, גובה h, בליטה p
  lump(W, u, y, hw, h, p, o = {}, d0 = 0) {
    const A = [u - hw, u + hw], Y = [y, y + h], out = W.n, m = [-W.u[0], 0, -W.u[2]];
    this.quad(W.P(A[0], Y[0], p), W.P(A[1], Y[0], p), W.P(A[1], Y[1], p), W.P(A[0], Y[1], p), { ...o, out, ao: [0.94, 0.94, 1.05, 1.05] });
    this.quad(W.P(A[0], Y[0], d0), W.P(A[0], Y[0], p), W.P(A[0], Y[1], p), W.P(A[0], Y[1], d0), { ...o, out: m, ao: [0.72, 0.9, 0.95, 0.8] });
    this.quad(W.P(A[1], Y[0], d0), W.P(A[1], Y[0], p), W.P(A[1], Y[1], p), W.P(A[1], Y[1], d0), { ...o, out: W.u, ao: [0.72, 0.9, 0.95, 0.8] });
    this.quad(W.P(A[0], Y[1], d0), W.P(A[0], Y[1], p), W.P(A[1], Y[1], p), W.P(A[1], Y[1], d0), { ...o, out: [0, 1, 0], ao: 1.05 });
    this.quad(W.P(A[0], Y[0], d0), W.P(A[0], Y[0], p), W.P(A[1], Y[0], p), W.P(A[1], Y[0], d0), { ...o, out: [0, -1, 0], ao: 0.55 });
  }
  // חלוקת אבן בחלון: עמודונים אנכיים, קורה, וטבעת בראש הקשת
  mullions(W, q, d, o) {
    const T = { ...o, col: o.trimCol || o.col, ex: ST.smooth }, r = q.w / 2, m = typeof q.mull === 'number' ? q.mull : 1, p = d + 0.24;
    for (let i = 1; i <= m; i++) {
      const u = q.u - r + (q.w * i) / (m + 1);
      this.quad(W.P(u - 0.11, q.y0, p), W.P(u + 0.11, q.y0, p), W.P(u + 0.11, q.ys, p), W.P(u - 0.11, q.ys, p), { ...T, out: W.n, ao: 0.86 });
      for (const k of [-1, 1]) this.quad(W.P(u + k * 0.11, q.y0, d), W.P(u + k * 0.11, q.y0, p), W.P(u + k * 0.11, q.ys, p), W.P(u + k * 0.11, q.ys, d), { ...T, out: [W.u[0] * k, 0, W.u[2] * k], ao: 0.6 });
    }
    for (const y of q.bars || [q.ys]) this.lump(W, q.u, y - 0.14, r, 0.28, p, { ...T, ao: 0.86 }, d);
    this.ring(W, q.u, q.ys + r * 0.46, r * 0.26, r * 0.26 + 0.2, p, d, T, 10);
  }
  // טבעת אבן במישור הקיר
  ring(W, u, y, r0, r1, p, d, o, n = 16) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, e = (t, r) => [u + Math.cos(t) * r, y + Math.sin(t) * r];
      const A = e(a, r0), B = e(b, r0), C = e(b, r1), D = e(a, r1), mx = Math.cos((a + b) / 2), my = Math.sin((a + b) / 2);
      this.quad(W.P(A[0], A[1], p), W.P(B[0], B[1], p), W.P(C[0], C[1], p), W.P(D[0], D[1], p), { ...o, out: W.n, ao: 1 });
      this.quad(W.P(A[0], A[1], d), W.P(A[0], A[1], p), W.P(B[0], B[1], p), W.P(B[0], B[1], d), { ...o, out: [-W.u[0] * mx, -my, -W.u[2] * mx], ao: 0.62 });
      this.quad(W.P(D[0], D[1], d), W.P(D[0], D[1], p), W.P(C[0], C[1], p), W.P(C[0], C[1], d), { ...o, out: [W.u[0] * mx, my, W.u[2] * mx], ao: 0.7 });
    }
  }
  /** חלון עגול גדול (רוזטה) בתוך ריבוע קיר [u±h, y±h], עם כוכב אבן בן שש פינות */
  rose(W, u, y, r, h, d, o, glow = 1) {
    const n = 32, c = (i, rr) => { const t = (i / n) * Math.PI * 2; return [u + Math.cos(t) * rr, y + Math.sin(t) * rr]; };
    const sq = (i) => { const t = (i / n) * Math.PI * 2, C = Math.cos(t), S = Math.sin(t), m = h / Math.max(Math.abs(C), Math.abs(S)); return [u + C * m, y + S * m]; };
    const T = { ...o, col: o.trimCol || o.col, ex: ST.smooth };
    for (let i = 0; i < n; i++) {
      const A = c(i, r), B = c(i + 1, r), C = sq(i + 1), D = sq(i), mx = -(A[0] + B[0] - 2 * u), my = -(A[1] + B[1] - 2 * y);
      this.quad(W.P(A[0], A[1]), W.P(B[0], B[1]), W.P(C[0], C[1]), W.P(D[0], D[1]), { ...o, out: W.n });
      this.quad(W.P(A[0], A[1]), W.P(A[0], A[1], -d), W.P(B[0], B[1], -d), W.P(B[0], B[1]), { ...T, out: [W.u[0] * mx, my, W.u[2] * mx], ao: [0.9, 0.5, 0.5, 0.9] });
      this.quad(W.P(A[0], A[1], -d), W.P(B[0], B[1], -d), W.P(u, y, -d), W.P(u, y, -d), { col: [1, 1, 1], ex: ST.glass, out: W.n, nl: glow, uv: [[A[0] - u, A[1] - y], [B[0] - u, B[1] - y], [0, 0], [0, 0]] });
    }
    this.ring(W, u, y, r, r + 0.7, 0.34, 0, T, n);
    this.ring(W, u, y, r * 0.24, r * 0.24 + 0.2, -d + 0.26, -d, T, 12);
    // כוכב: שני משולשים ממוטות אבן
    for (let k = 0; k < 2; k++) for (let i = 0; i < 3; i++) {
      const t0 = Math.PI / 2 + k * Math.PI + (i * Math.PI * 2) / 3, t1 = t0 + (Math.PI * 2) / 3;
      this.bar(W, u + Math.cos(t0) * r * 0.97, y + Math.sin(t0) * r * 0.97, u + Math.cos(t1) * r * 0.97, y + Math.sin(t1) * r * 0.97, 0.13, -d + 0.26 + k * 0.02, -d, T);
    }
  }
  bar(W, u0, y0, u1, y1, w, p, d, o) {
    const L = Math.hypot(u1 - u0, y1 - y0), nx = (-(y1 - y0) / L) * w, ny = ((u1 - u0) / L) * w;
    this.quad(W.P(u0 - nx, y0 - ny, p), W.P(u1 - nx, y1 - ny, p), W.P(u1 + nx, y1 + ny, p), W.P(u0 + nx, y0 + ny, p), { ...o, out: W.n, ao: 1 });
    for (const m of [-1, 1]) this.quad(W.P(u0 + nx * m, y0 + ny * m, d), W.P(u0 + nx * m, y0 + ny * m, p), W.P(u1 + nx * m, y1 + ny * m, p), W.P(u1 + nx * m, y1 + ny * m, d), { ...o, out: [W.u[0] * nx * m, ny * m, W.u[2] * nx * m], ao: 0.62 });
  }

  // ---------- שיניות מדורגות עם כדור מוזהב ----------
  /** שורת שיניות על מלבן r=[v0,v1,s0,s1], מבסיס y: w רוחב, h גובה, t עובי, gap; far — קופסה אחת לשן, מכווצת */
  merlons(r, y, { w = 2.5, h = 1.7, t = 1.1, gap = 1.7, ball = 0.4, sides = 'NSEW', far = false, o = {}, seg = 6, corners = true } = {}) {
    const [v0, v1, s0, s1] = r, e = far ? 0.22 : 0;
    const one = (v, s, along) => {
      const dv = along ? w / 2 : t / 2, ds = along ? t / 2 : w / 2;
      const B = (k, kt, a, b) => this.box(v - dv * (along ? k : kt) + e, v + dv * (along ? k : kt) - e, s - ds * (along ? kt : k) + e, s + ds * (along ? kt : k) - e, a, b - e, { ...o, aoB: 0.82 });
      if (far) { this.taper(v, s, dv - e, ds - e, y, along ? 0.58 : 0.9, along ? 0.9 : 0.58, y + h * 1.5); return; }
      B(1, 1, y, y + h); B(1.07, 1.12, y + h, y + h + 0.16); B(0.62, 0.86, y + h + 0.16, y + h * 1.5); B(0.34, 0.7, y + h * 1.5, y + h * 1.78);
      if (ball) this.ball(v, y + h * 1.78 + ball * 0.86, s, ball, seg, 4);
    };
    const row = (L) => { const n = Math.max(1, Math.round((L - w) / (w + gap))); return Array.from({ length: n + 1 }, (_, i) => w / 2 + ((L - w) * i) / n); };
    const V = row(v1 - v0), S = row(s1 - s0), i0 = corners ? 0 : 1;
    for (const [side, s] of [['N', s0 + t / 2], ['S', s1 - t / 2]]) if (sides.includes(side)) for (let i = i0; i < V.length - i0; i++) one(v0 + V[i], s, true);
    for (const [side, v] of [['W', v0 + t / 2], ['E', v1 - t / 2]]) if (sides.includes(side)) for (let i = 1; i < S.length - 1; i++) one(v, s0 + S[i], false);
  }
}
