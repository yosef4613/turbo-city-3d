// כלי טיס — כלי הגאומטריה: גוף מתחנות (סופר־אליפסות על עקומה חלקה), כנפיים מפרופיל אמיתי, וחיתוך משולשים לפי קו (חלונות, מסגרות,
// קווי דלת ופסי צבע חלקים — בלי תלות בצפיפות הרשת). הפלט נכתב ל-GeoBuilder של הרכבים, ולכן משתמש בחומרים ובתוכניות של הרכבים.
import { GeoBuilder } from '../geo.js';

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- קווים (מרחק מסומן, שלילי בפנים), במישור הצד (z, y) ----------
/** מצולע מעוגל: pts — [[z, y]…], r — רדיוס הפינות */
export function poly(pts, r = 0) {
  const n = pts.length;
  // מכווצים את המצולע ב-r (כל צלע פנימה) ומחזירים r — הפינות נעשות עגולות והצלעות נשארות במקום
  let A = 0; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; }
  const s = A > 0 ? 1 : -1;
  const P = r ? pts.map((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const e = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [-(v[1] - u[1]) / l * s, (v[0] - u[0]) / l * s]; };
    const n1 = e(a, p), n2 = e(p, b), k = r / Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [p[0] + (n1[0] + n2[0]) * k, p[1] + (n1[1] + n2[1]) * k];
  }) : pts;
  return (x, y, z) => {
    let d = 1e9, c = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const a = P[i], b = P[j], ex = b[0] - a[0], ey = b[1] - a[1], wx = z - a[0], wy = y - a[1];
      const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1), 0, 1), qx = wx - ex * t, qy = wy - ey * t;
      d = Math.min(d, qx * qx + qy * qy);
      if ((a[1] > y) !== (b[1] > y) && z < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return (c ? -1 : 1) * Math.sqrt(d) - r;
  };
}

// ---------- חיתוך וצביעה ----------
const mix = (a, b, k) => { const o = new Array(6); for (let i = 0; i < 6; i++) o[i] = a[i] + (b[i] - a[i]) * k; return o; };
/** חותך משולש [v, v, v] לפי d: מחזיר [החלק השלילי, החלק החיובי, הקצה המשותף] */
function split(t, d0, d1, d2) {
  if (d0 <= 0 && d1 <= 0 && d2 <= 0) return [[t], null, null];
  if (d0 >= 0 && d1 >= 0 && d2 >= 0) return [null, [t], null];
  const d = [d0, d1, d2];
  // הקודקוד היחיד בצד שלו
  let k = 0; const neg = d.map((q) => q < 0);
  for (let i = 0; i < 3; i++) if (neg[i] !== neg[(i + 1) % 3] && neg[i] !== neg[(i + 2) % 3]) k = i;
  const a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3], da = d[k], db = d[(k + 1) % 3], dc = d[(k + 2) % 3];
  const p = mix(a, b, da / (da - db)), q = mix(a, c, da / (da - dc));
  const one = [[a, p, q]], two = [[p, b, c], [p, c, q]];
  return neg[k] ? [one, two, [p, q]] : [two, one, [p, q]];
}
const cen = (t) => [0, 1, 2].map((i) => (t[0][i] + t[1][i] + t[2][i]) / 3);

/**
 * צובע משולשים לפי רשימת אזורים. אזור: { f(x, y, z), w0, w1, band, in, on? } —
 * f < −w0: פנים (in: { B, a, glass } או null = ממשיכים), ‏−w0..w1: פס (band: חומר), מעבר לזה — ממשיכים לאזור הבא.
 * o: { B, a, ao(v) } — או B: null עם lining: { B, a(p), t, test(p) } ו-jamb: רק הדופן הפנימית (משולשים הפוכים, מוזזים פנימה) ודופן החלון
 */
export function paintTris(tris, regions, o) {
  const put = (B, t, a) => { if (B) for (const v of t) B.vert(v[0], v[1], v[2], v[3], v[4], v[5], a, 0, 0, o.ao ? o.ao(v) : undefined); };
  const L = o.lining;
  const line = (t) => {
    if (!L || !L.test(cen(t))) return;
    const a = L.a(cen(t));
    for (const i of [0, 2, 1]) { const v = t[i]; L.B.vert(v[0] - v[3] * L.t, v[1] - v[4] * L.t, v[2] - v[5] * L.t, -v[3], -v[4], -v[5], a, 0, 0, o.inAo ? o.inAo(v) : 0.8); }
  };
  const jamb = (e, side) => {
    if (!L || !e || !L.test(e[0])) return;
    const [p, q] = e, t = L.t, p2 = [0, 1, 2].map((i) => p[i] - p[3 + i] * t), q2 = [0, 1, 2].map((i) => q[i] - q[3 + i] * t);
    const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], nx = -p[3], ny = -p[4], nz = -p[5];
    let mx = uy * nz - uz * ny, my = uz * nx - ux * nz, mz = ux * ny - uy * nx; const l = Math.hypot(mx, my, mz) || 1; mx /= l; my /= l; mz /= l;
    const s = (side[0] - p[0]) * mx + (side[1] - p[1]) * my + (side[2] - p[2]) * mz > 0;
    if (!s) { mx = -mx; my = -my; mz = -mz; }
    const v = (r) => L.B.vert(r[0], r[1], r[2], mx, my, mz, o.jamb, 0, 0, 0.8);
    if (s) { v(p); v(q); v(q2); v(p); v(q2); v(p2); } else { v(p); v(q2); v(q); v(p); v(p2); v(q2); }
  };
  // הערך של כל אזור נשמר בקודקוד עצמו (הקודקודים משותפים למשולשים השכנים) — לכן כל רשת נצבעת פעם אחת בלבד
  const val = (v, i, f) => { const q = v[6 + i]; return q !== undefined ? q : (v[6 + i] = f(v[0], v[1], v[2])); };
  const go = (t, i) => {
    for (; i < regions.length; i++) {
      const r = regions[i], f = r.f, w1 = r.w1 || 0, w0 = r.w0 || 0;
      const a = val(t[0], i, f), b = val(t[1], i, f), c = val(t[2], i, f);
      if (a >= w1 && b >= w1 && c >= w1) continue;
      if (a <= -w0 && b <= -w0 && c <= -w0) { if (!r.in) continue; put(r.in.B || o.B, t, r.in.a); if (!r.in.glass) line(t); return; }
      const [ins, out, edge] = split(t, a - w1, b - w1, c - w1);
      if (out) for (const q of out) go(q, i + 1);
      for (const q of ins || []) {
        const [core, band, e] = r.band ? split(q, f(q[0][0], q[0][1], q[0][2]) + w0, f(q[1][0], q[1][1], q[1][2]) + w0, f(q[2][0], q[2][1], q[2][2]) + w0) : [[q], null, null];
        if (band) for (const k of band) { put(r.B || o.B, k, r.band); line(k); }
        if (!r.band && edge && r.in && r.in.glass) jamb(edge, cen(q));
        if (core) for (const k of core) { if (!r.in) go(k, i + 1); else { put(r.in.B || o.B, k, r.in.a); if (!r.in.glass) line(k); } }
      }
      return;
    }
    put(o.B, t, o.a); line(t);
  };
  for (const t of tris) go(t, 0);
}

// ---------- גוף מתחנות ----------
/** st: [[z, bot, top, hw, nT, nB, yw]…] (מהחרטום אחורה) — nT/nB: כמה "מרובע" למעלה/למטה, yw: הגובה היחסי של הרוחב המרבי */
export function hull(st) {
  const n = st.length, K = 7;
  const D = st.map((s, i) => s.map((_, k) => {
    if (i === 0 || i === n - 1) { const a = i ? n - 2 : 0; return st[a + 1][k] - st[a][k]; }
    const a = s[k] - st[i - 1][k], b = st[i + 1][k] - s[k];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b) > 0 ? Math.min((a + b) / 2, 3 * Math.min(a, b)) : Math.max((a + b) / 2, 3 * Math.max(a, b));
  }));
  // הקצה מתחיל ברדיוס 0 עם שיפוע "אנכי": כיפה עגולה ולא חרוט
  const at = (t) => {
    const i = Math.min(n - 2, Math.max(0, Math.floor(t))), u = t - i, o = new Array(K), u2 = u * u, u3 = u2 * u;
    for (let k = 0; k < K; k++) o[k] = (2 * u3 - 3 * u2 + 1) * st[i][k] + (u3 - 2 * u2 + u) * D[i][k] + (3 * u2 - 2 * u3) * st[i + 1][k] + (u3 - u2) * D[i + 1][k];
    return o;
  };
  const pt = (s, a) => {
    const c = Math.cos(a), q = Math.sin(a), yw = s[1] + (s[2] - s[1]) * s[6], nn = q > 0 ? s[4] : s[5];
    const x = s[3] * Math.sign(c) * Math.abs(c) ** (2 / nn), y = q > 0 ? yw + (s[2] - yw) * q ** (2 / nn) : yw - (yw - s[1]) * (-q) ** (2 / nn);
    return [Math.abs(c) < 1e-9 ? 0 : x, y, s[0]];
  };
  const tz = (z) => { let a = 0, b = n - 1; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (at(m)[0] < z) a = m; else b = m; } return (a + b) / 2; };
  return {
    at, tz,
    /** חצי הרוחב של הגוף בנקודה (z, y) */
    x(z, y) {
      const s = at(tz(z)), yw = s[1] + (s[2] - s[1]) * s[6], v = y > yw ? (y - yw) / (s[2] - yw || 1) : (yw - y) / (yw - s[1] || 1), e = y > yw ? s[4] : s[5];
      return v >= 1 ? 0 : s[3] * (1 - v ** e) ** (1 / e);
    },
    /** rows — כמה חלוקות בכל מקטע; na — סביב (כפולה של 8); half — מהתחנה הזאת והלאה חצי מהצפיפות סביב (קורת הזנב) */
    tris(rows, na, half = 1e9) {
      const T = [];
      for (let i = 0; i < n - 1; i++) for (let k = 0; k < rows[i]; k++) T.push(i + k / rows[i]);
      T.push(n - 1);
      const G = T.map((t) => {
        const s = at(t), e = 0.004, s0 = at(Math.max(0, t - e)), s1 = at(Math.min(n - 1, t + e)), row = [];
        for (let j = 0; j < na; j++) {
          // קצת יותר צפוף במקומות הישרים (סופר־אליפסה דוחסת נקודות לפינות)
          const a = (j / na) * Math.PI * 2, p = pt(s, a), a0 = pt(s, a - 0.03), a1 = pt(s, a + 0.03), z0 = pt(s0, a), z1 = pt(s1, a);
          const ux = a1[0] - a0[0], uy = a1[1] - a0[1], uz = a1[2] - a0[2], vx = z1[0] - z0[0], vy = z1[1] - z0[1], vz = z1[2] - z0[2];
          let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz);
          if (l < 1e-9) { nx = 0; ny = 0; nz = t < 1 ? -1 : 1; l = 1; }
          row.push([p[0], p[1], p[2], nx / l, ny / l, nz / l]);
        }
        return row;
      });
      const out = [];
      for (let i = 0; i < G.length - 1; i++) for (let j = 0; j < na; j++) {
        const j1 = (j + 1) % na, a = G[i][j], b = G[i][j1], c = G[i + 1][j1], d = G[i + 1][j];
        const flat = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < 1e-6;
        const h0 = T[i] >= half, h1 = T[i + 1] >= half;
        if (h1) { // חצי צפיפות (ובטבעת המעבר — שלושה משולשים לכל זוג)
          if (j % 2) continue;
          const j2 = (j + 2) % na, e = G[i][j2], f = G[i + 1][j2], fl = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < 1e-6;
          if (!h0) { out.push([a, b, d], [b, e, f], [b, f, d]); continue; }
          const L = j < na / 4 || (j >= na / 2 && j < (3 * na) / 4);
          if (L) { if (!fl(a, e)) out.push([a, e, f]); if (!fl(f, d)) out.push([a, f, d]); } else { if (!fl(a, e)) out.push([a, e, d]); if (!fl(f, d)) out.push([e, f, d]); }
          continue;
        }
        // האלכסון סימטרי בין ימין לשמאל
        if (j < na / 4 || (j >= na / 2 && j < (3 * na) / 4)) { if (!flat(a, b)) out.push([a, b, c]); if (!flat(c, d)) out.push([a, c, d]); } else { if (!flat(a, b)) out.push([a, b, d]); if (!flat(c, d)) out.push([b, c, d]); }
      }
      return out;
    },
  };
}

// ---------- משטח כללי ----------
/** נורמלים חלקים עם קפל בזוויות חדות; tris: [[p, p, p]…] של [x, y, z] */
export function creased(tris, deg = 38) {
  const ang = (p, q, r) => { const ax = q[0] - p[0], ay = q[1] - p[1], az = q[2] - p[2], bx = r[0] - p[0], by = r[1] - p[1], bz = r[2] - p[2]; return Math.acos(clamp((ax * bx + ay * by + az * bz) / (Math.hypot(ax, ay, az) * Math.hypot(bx, by, bz) || 1), -1, 1)); };
  const N = tris.map(([a, b, c]) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z);
    return l < 1e-10 ? null : [x / l, y / l, z / l];
  });
  const M = new Map(), key = (p) => `${Math.round(p[0] * 2e3)},${Math.round(p[1] * 2e3)},${Math.round(p[2] * 2e3)}`, C = Math.cos((deg * Math.PI) / 180);
  tris.forEach((t, i) => { t.forEach((p, q) => { const k = key(p); let l = M.get(k); if (!l) M.set(k, l = []); if (N[i]) l.push(N[i], ang(p, t[(q + 1) % 3], t[(q + 2) % 3])); }); });
  const out = [];
  tris.forEach((t, i) => {
    const n = N[i]; if (!n) return;
    out.push(t.map((p) => {
      let x = 0, y = 0, z = 0;
      const l = M.get(key(p)); for (let j = 0; j < l.length; j += 2) { const m = l[j], w = l[j + 1]; if (m[0] * n[0] + m[1] * n[1] + m[2] * n[2] > C) { x += m[0] * w; y += m[1] * w; z += m[2] * w; } }
      const q = Math.hypot(x, y, z) || 1;
      return [p[0], p[1], p[2], x / q, y / q, z / q];
    }));
  });
  return out;
}
/** טבעות סגורות (מערך של מערכי נקודות באותו אורך) → משולשים; cap0/cap1 — סגירה */
export function rings(R, { cap0 = true, cap1 = true } = {}) {
  const T = [], n = R[0].length, add = (a, b, c) => T.push([a, b, c]);
  for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; add(R[i][j], R[i][k], R[i + 1][k]); add(R[i][j], R[i + 1][k], R[i + 1][j]); }
  const fan = (r, f) => { const c = [0, 1, 2].map((q) => r.reduce((s, p) => s + p[q], 0) / n); for (let j = 0; j < n; j++) { const a = r[j], b = r[(j + 1) % n]; if (f) add(c, b, a); else add(c, a, b); } };
  if (cap0) fan(R[0], true); if (cap1) fan(R[R.length - 1], false);
  return T;
}
const naca = (x, t) => 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1015 * x ** 4) + 0.004 * x;
/**
 * כנף / סנפיר / הגה מפרופיל אמיתי. secs: [{ p: [x, y, z] של שפת ההתקפה, c: מיתר, t: עובי יחסי }…]; vert — עומד (העובי ב-x)
 * x0..x1 — החלק של המיתר (לחיתוך הגאים); camber; n — נקודות לכל צד. מחזיר משולשים עם נורמלים.
 */
export function foil(secs, { x0 = 0, x1 = 1, n = 7, vert = false, camber = 0, cap0 = true, cap1 = true, deg = 40 } = {}) {
  const X = []; for (let i = 0; i <= n; i++) { const u = i / n; X.push(x0 + (x1 - x0) * (x0 > 0 ? u : 1 - Math.cos((u * Math.PI) / 2))); }
  const cam = (x) => (camber ? (x < 0.4 ? (camber / 0.16) * (0.8 * x - x * x) : (camber / 0.36) * (0.2 + 0.8 * x - x * x)) : 0);
  const R = secs.map((s) => {
    const r = [], put = (x, sg) => { const h = (cam(x) + sg * naca(x, s.t)) * s.c; r.push(vert ? [s.p[0] + h, s.p[1], s.p[2] + x * s.c] : [s.p[0], s.p[1] + h, s.p[2] + x * s.c]); };
    for (let i = n; i >= 0; i--) put(X[i], 1);
    for (let i = x0 > 0 ? 0 : 1; i <= n; i++) put(X[i], -1);
    return r;
  });
  return creased(outward(rings(R, { cap0, cap1 })), deg);
}
/** כיוון המשולשים החוצה (לפי הנפח המסומן סביב המרכז) */
export function outward(T) {
  const c = [0, 0, 0]; for (const t of T) for (const p of t) for (let i = 0; i < 3; i++) c[i] += p[i] / (T.length * 3);
  let V = 0;
  for (const [a, b, d] of T) { const q = [a, b, d].map((p) => [p[0] - c[0], p[1] - c[1], p[2] - c[2]]); V += q[0][0] * (q[1][1] * q[2][2] - q[1][2] * q[2][1]) + q[0][1] * (q[1][2] * q[2][0] - q[1][0] * q[2][2]) + q[0][2] * (q[1][0] * q[2][1] - q[1][1] * q[2][0]); }
  return V < 0 ? T.map((t) => [t[0], t[2], t[1]]) : T;
}
export const mirrorX = (tris) => tris.map((t) => [t[0], t[2], t[1]].map((v) => [-v[0], v[1], v[2], -v[3], v[4], v[5]]));
export const shift = (tris, dx, dy, dz) => tris.map((t) => t.map((v) => [v[0] + dx, v[1] + dy, v[2] + dz, v[3], v[4], v[5]]));

/** הדופן הפנימית של תא: רשת גסה, רק עם פתחי החלונות (קצת גדולים מהזכוכית — הקצה מוסתר במסגרת) */
export const lineCabin = (tris, windows, lining, jamb, inAo) => paintTris(tris, windows.map((f) => ({ f, w1: 0.004, in: { glass: true } })), { B: null, lining, jamb, inAo });

/** GeoBuilder של פרטים: ההצללה האפויה (ao) נכפלת בצבע */
export function finish(B, kind) {
  if (kind === 'detail') for (let i = 0; i < B.n; i++) { const a = B._ao[i]; if (a !== 1) { B._col[i * 3] *= a; B._col[i * 3 + 1] *= a; B._col[i * 3 + 2] *= a; } }
  return B.build(kind);
}
export { GeoBuilder };
