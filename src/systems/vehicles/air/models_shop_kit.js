// ערכת הבנייה של דגמי "טורבו אוויר": מאגר משולשים עם נורמלים חלקים, לופט מחתכים (superellipse), כנפיים עם פרופיל אמיתי,
// צינורות, גופי סיבוב, וחיתוך מדויק של אזורים על פני הגוף (חלונות, פס צבע, קווי פאנלים) — הכול צמוד לגוף, בלי הדבקות ובלי z-fighting.
// כל קודקוד: [x, y, z, nx, ny, nz]. כל משולש: { a, b, c, tag }. התג קובע לאיזה חומר/צבע המשולש שייך.
import * as THREE from 'three';

const { abs, sign, pow, cos, sin, PI, min, max, sqrt } = Math;
const hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c);
export const lerp = (a, b, t) => a + (b - a) * t;
const nrm = (v) => { const l = hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** אינטרפולציה מונוטונית (PCHIP) של טבלת מפתחות — עקומה חלקה בלי "גלים" */
export function curve(xs, ys) {
  const n = xs.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return (x) => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

// היטלים לחיתוך: צד (z,y), חזית (x,y), מלמעלה (x,z)
export const SIDE = (v) => [v[2], v[1]], FRONT = (v) => [v[0], v[1]], TOP = (v) => [v[0], v[2]];

/** פינות מעוגלות למצולע קמור */
export function round(pts, r, seg = 3) {
  const out = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], la = hypot(a[0] - p[0], a[1] - p[1]), lb = hypot(b[0] - p[0], b[1] - p[1]);
    const k = Array.isArray(r) ? r[i] : r; if (!k) { out.push(p); continue; }
    const da = min(k, la * 0.49), db = min(k, lb * 0.49), A = [p[0] + (a[0] - p[0]) / la * da, p[1] + (a[1] - p[1]) / la * da], B = [p[0] + (b[0] - p[0]) / lb * db, p[1] + (b[1] - p[1]) / lb * db];
    for (let j = 0; j <= seg; j++) { const t = j / seg, u = 1 - t; out.push([u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1]]); }
  }
  return out;
}
export const oval = (u, v, ru, rv, n = 14) => Array.from({ length: n }, (_, i) => [u + ru * cos(i / n * 2 * PI), v + rv * sin(i / n * 2 * PI)]);
const area = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - a[1] * b[0]; } return s / 2; };
const ccw = (p) => (area(p) < 0 ? p.slice().reverse() : p);
/** הרחבת מצולע קמור ב-w לכל צד */
export function grow(poly, w) {
  const p = ccw(poly), n = p.length;
  return p.map((q, i) => {
    const a = p[(i + n - 1) % n], b = p[(i + 1) % n];
    const e1 = [q[0] - a[0], q[1] - a[1]], e2 = [b[0] - q[0], b[1] - q[1]], l1 = hypot(...e1) || 1, l2 = hypot(...e2) || 1;
    const n1 = [e1[1] / l1, -e1[0] / l1], n2 = [e2[1] / l2, -e2[0] / l2], m = [n1[0] + n2[0], n1[1] + n2[1]], ml = hypot(...m) || 1, k = w / max(0.5, (m[0] * n1[0] + m[1] * n1[1]) / ml);
    return [q[0] + m[0] / ml * k, q[1] + m[1] / ml * k];
  });
}

export class Part {
  constructor() { this.t = []; }
  tri(a, b, c, tag) {
    const f = cross(sub(b, a), sub(c, a)); if (hypot(...f) < 1e-9) return;
    const s = f[0] * (a[3] + b[3] + c[3]) + f[1] * (a[4] + b[4] + c[4]) + f[2] * (a[5] + b[5] + c[5]);
    this.t.push(s < 0 ? { a, b: c, c: b, tag } : { a, b, c, tag });
  }
  quad(a, b, c, d, tag) { this.tri(a, b, c, tag); this.tri(a, c, d, tag); }
  add(p) { for (const t of p.t) this.t.push(t); return this; }
  map(f) { const o = new Part(); for (const t of this.t) o.tri(f(t.a), f(t.b), f(t.c), t.tag); return o; }
  mirror() { return this.map((v) => [-v[0], v[1], v[2], -v[3], v[4], v[5]]); }
  both() { return this.add(this.mirror()); }
  move(x, y, z) { return this.map((v) => [v[0] + x, v[1] + y, v[2] + z, v[3], v[4], v[5]]); }
  /** סיבוב סביב ציר ('x'|'y'|'z') */
  rot(ax, r) {
    const c = cos(r), s = sin(r), i = ax === 'x' ? 1 : ax === 'y' ? 2 : 0, j = (i + 1) % 3;
    return this.map((v) => { const o = v.slice(); o[i] = v[i] * c - v[j] * s; o[j] = v[i] * s + v[j] * c; o[i + 3] = v[i + 3] * c - v[j + 3] * s; o[j + 3] = v[i + 3] * s + v[j + 3] * c; return o; });
  }
  tag(t) { for (const q of this.t) q.tag = t; return this; }

  /** מחליף תג לכל מה שנמצא בתוך מצולע קמור בהיטל נתון. o: { side: ±1 רק צד אחד, from: תגים מותרים, ok(center) } */
  cut(poly, proj, tag, o = {}) {
    const P = ccw(poly), n = P.length, out = [];
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [u, v] of P) { u0 = min(u0, u); u1 = max(u1, u); v0 = min(v0, v); v1 = max(v1, v); }
    for (const t of this.t) {
      if (t.tag === tag || (o.from && !o.from.includes(t.tag))) { out.push(t); continue; }
      const cx = (t.a[0] + t.b[0] + t.c[0]) / 3; if (o.side && cx * o.side < 0) { out.push(t); continue; }
      if (o.ok && !o.ok([cx, (t.a[1] + t.b[1] + t.c[1]) / 3, (t.a[2] + t.b[2] + t.c[2]) / 3], [t.a[3] + t.b[3] + t.c[3], t.a[4] + t.b[4] + t.c[4], t.a[5] + t.b[5] + t.c[5]])) { out.push(t); continue; }
      const q = [proj(t.a), proj(t.b), proj(t.c)];
      if (min(q[0][0], q[1][0], q[2][0]) >= u1 || max(q[0][0], q[1][0], q[2][0]) <= u0 || min(q[0][1], q[1][1], q[2][1]) >= v1 || max(q[0][1], q[1][1], q[2][1]) <= v0) { out.push(t); continue; }
      let inside = [t.a, t.b, t.c]; const rest = [];
      for (let i = 0; i < n && inside.length > 2; i++) {
        const A = P[i], B = P[(i + 1) % n], ex = B[0] - A[0], ey = B[1] - A[1], el = hypot(ex, ey); if (el < 1e-9) continue;
        const D = []; let lo = 0, hi = 0; for (const v of inside) { const w = proj(v); let d = (ex * (w[1] - A[1]) - ey * (w[0] - A[0])) / el; if (abs(d) < 1e-5) d = 0; if (d < lo) lo = d; if (d > hi) hi = d; D.push(d); }
        if (lo >= 0) continue;
        if (hi <= 0) { inside = []; break; }
        const I = [], O = [];
        for (let k = 0; k < inside.length; k++) {
          const a = inside[k], b = inside[(k + 1) % inside.length], da = D[k], db = D[(k + 1) % inside.length];
          if (da >= 0) I.push(a); if (da <= 0) O.push(a);
          if (da * db < 0) { const s = da / (da - db), m = a.map((x, j) => x + (b[j] - x) * s); I.push(m); O.push(m); }
        }
        if (O.length > 2) rest.push(O); inside = I;
      }
      if (inside.length < 3) { out.push(t); continue; } // לא נחתך בפועל — המשולש נשאר שלם
      const em = (pl, tg) => { for (let k = 1; k < pl.length - 1; k++) { const f = cross(sub(pl[k], pl[0]), sub(pl[k + 1], pl[0])); if (hypot(...f) > 1e-8) out.push({ a: pl[0], b: pl[k], c: pl[k + 1], tag: tg }); } };
      for (const r of rest) em(r, t.tag); em(inside, tag);
    }
    this.t = out; return this;
  }
  /** חלון: מסגרת גומי דקה ובתוכה זכוכית */
  win(poly, proj, o = {}) { this.cut(grow(poly, o.w ?? 0.03), proj, o.frame || 'seal', o); return this.cut(poly, proj, 'glass', { ...o, from: [o.frame || 'seal'] }); }
  /** קו/רצועה לאורך מסלול: רוחב קבוע או רשימת רוחבים */
  line(pts, w, proj, tag = 'line', o = {}) {
    const n = pts.length, L = [], R = [], cl = o.closed;
    for (let i = 0; i < n; i++) {
      const a = pts[cl ? (i + n - 1) % n : max(0, i - 1)], b = pts[cl ? (i + 1) % n : min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, k = (Array.isArray(w) ? w[i] : w) / 2, nx = -(b[1] - a[1]) / l * k, ny = (b[0] - a[0]) / l * k;
      L.push([pts[i][0] + nx, pts[i][1] + ny]); R.push([pts[i][0] - nx, pts[i][1] - ny]);
    }
    const from = o.from || ['paint', 'accent'];
    for (let i = 0; i < (cl ? n : n - 1); i++) { const j = (i + 1) % n; this.cut([L[i], L[j], R[j], R[i]], proj, tag, { ...o, from }); }
    return this;
  }
  /** דילול: מאחד משולשים מיותרים (שברי החיתוך ושטחים ישרים) בלי לגעת בגבולות בין צבעים. eps — סטייה מותרת במטרים, epsB — בקו גבול */
  simplify(eps = 0.006, epsB = 0.003) {
    const X = [], M = [], key = new Map(), T = [], G = []; // X: x,y,z  M: נורמל
    const vid = (v) => {
      const l = hypot(v[3], v[4], v[5]) || 1, a = v[3] / l, b = v[4] / l, c = v[5] / l, k = ((Math.round(v[0] * 5e3) + 65536) * 131072 + Math.round(v[1] * 5e3) + 65536) * 131072 + Math.round(v[2] * 5e3) + 65536;
      let L = key.get(k); if (L === undefined) key.set(k, L = []); for (const i of L) if (M[i] * a + M[i + 1] * b + M[i + 2] * c > 0.9) return i / 3;
      const i = X.length; X.push(v[0], v[1], v[2]); M.push(a, b, c); L.push(i); return i / 3;
    };
    for (const t of this.t) { const a = vid(t.a), b = vid(t.b), c = vid(t.c); if (a !== b && b !== c && a !== c) { T.push([a, b, c]); G.push(t.tag); } }
    const nV = X.length / 3, ek = (a, b) => (a < b ? a * 65536 + b : b * 65536 + a), E = new Map(), add = (a, b, n) => { const e = ek(a, b); E.set(e, (E.get(e) || 0) + n); };
    // סגירת צמתי T: קודקוד שיושב על צלע פתוחה של שכן מפצל אותה — כך אין סדקים
    for (const q of T) { add(q[0], q[1], 1); add(q[1], q[2], 1); add(q[2], q[0], 1); }
    const op = new Uint8Array(nV); for (const [e, n] of E) if (n === 1) { op[Math.floor(e / 65536)] = 1; op[e % 65536] = 1; }
    const ol = []; for (let i = 0; i < nV; i++) if (op[i]) ol.push(i); ol.sort((a, b) => X[a * 3 + 2] - X[b * 3 + 2]); const oz = ol.map((i) => X[i * 3 + 2]);
    const lo = (z) => { let a = 0, b = oz.length; while (a < b) { const m = (a + b) >> 1; if (oz[m] < z) a = m + 1; else b = m; } return a; }, lim = T.length * 3;
    for (let i = 0; i < T.length && T.length < lim; i++) for (let k = 0; k < 3; k++) {
      const q = T[i], a = q[k], b = q[(k + 1) % 3], c = q[(k + 2) % 3]; if (E.get(ek(a, b)) !== 1) continue;
      const ax = X[a * 3], ay = X[a * 3 + 1], az = X[a * 3 + 2], dx = X[b * 3] - ax, dy = X[b * 3 + 1] - ay, dz = X[b * 3 + 2] - az, l2 = dx * dx + dy * dy + dz * dz, z1 = max(az, az + dz) + 2e-4; let hit = -1;
      for (let j = lo(min(az, az + dz) - 2e-4); j < ol.length && oz[j] <= z1; j++) {
        const m = ol[j]; if (m === a || m === b) continue; const x = X[m * 3] - ax, y = X[m * 3 + 1] - ay, z = X[m * 3 + 2] - az, t = (x * dx + y * dy + z * dz) / l2;
        if (t < 0 || t > 1 || t * t * l2 < 1e-7 || (1 - t) * (1 - t) * l2 < 1e-7) continue;
        if (abs(x - dx * t) < 2.5e-4 && abs(y - dy * t) < 2.5e-4 && abs(z - dz * t) < 2.5e-4 && M[m * 3] * M[a * 3] + M[m * 3 + 1] * M[a * 3 + 1] + M[m * 3 + 2] * M[a * 3 + 2] > 0.5) { hit = m; break; }
      }
      if (hit < 0 || hit === c) continue;
      const cx = X[c * 3] - ax, cy = X[c * 3 + 1] - ay, cz = X[c * 3 + 2] - az; if (hypot(cy * dz - cz * dy, cz * dx - cx * dz, cx * dy - cy * dx) < 1e-6) continue;
      add(a, b, -1); add(a, hit, 1); add(hit, b, 1); add(hit, c, 2); T[i] = [a, hit, c]; T.push([hit, b, c]); G.push(G[i]); k = -1;
    }
    const at = Array.from({ length: nV }, () => []), err = new Float32Array(nV), dead = new Uint8Array(T.length), stamp = new Int32Array(nV); T.forEach((q, i) => { at[q[0]].push(i); at[q[1]].push(i); at[q[2]].push(i); });
    let mark = 0, live = new Uint8Array(nV).fill(1);
    for (let pass = 0; pass < 7; pass++) {
      let n = 0; const next = new Uint8Array(nV);
      for (let v = 0; v < nV; v++) {
        const A = at[v]; if (!A.length || !live[v]) continue;
        const nb = [], ct = [], tg = [], F = []; // שכנים, כמה משולשים בצלע, האם אותו צבע משני הצדדים
        for (const i of A) for (const u of T[i]) if (u !== v) { const j = nb.indexOf(u); if (j < 0) { nb.push(u); ct.push(1); tg.push(G[i]); } else { ct[j]++; if (tg[j] !== G[i]) tg[j] = null; } }
        for (let j = 0; j < nb.length; j++) if (ct[j] !== 2 || tg[j] === null) F.push(j);
        const vx = X[v * 3], vy = X[v * 3 + 1], vz = X[v * 3 + 2]; let C = nb;
        if (F.length === 2) {
          const a = nb[F[0]] * 3, b = nb[F[1]] * 3, dx = X[b] - X[a], dy = X[b + 1] - X[a + 1], dz = X[b + 2] - X[a + 2], x = vx - X[a], y = vy - X[a + 1], z = vz - X[a + 2], l2 = dx * dx + dy * dy + dz * dz || 1, t = (x * dx + y * dy + z * dz) / l2;
          if (t < 0 || t > 1 || hypot(x - dx * t, y - dy * t, z - dz * t) > (ct[F[0]] === 1 || ct[F[1]] === 1 ? 5e-4 : epsB)) continue; C = [a / 3, b / 3];
        } else if (F.length) continue;
        let best = -1, bq = 0.004, be = 0;
        for (const u of C) {
          const ux = X[u * 3], uy = X[u * 3 + 1], uz = X[u * 3 + 2], mx = M[u * 3], my = M[u * 3 + 1], mz = M[u * 3 + 2]; if (mx * M[v * 3] + my * M[v * 3 + 1] + mz * M[v * 3 + 2] < 0.6) continue;
          let q = 1, e = 0, ok = true, sh = 0;
          for (let ii = 0; ii < A.length; ii++) {
            const t = T[A[ii]], k = t[0] === v ? 0 : t[1] === v ? 1 : 2, b = t[(k + 1) % 3], c = t[(k + 2) % 3]; if (b === u || c === u) { sh++; continue; }
            const bx = X[b * 3], by = X[b * 3 + 1], bz = X[b * 3 + 2], ex = X[c * 3] - bx, ey = X[c * 3 + 1] - by, ez = X[c * 3 + 2] - bz, px = vx - bx, py = vy - by, pz = vz - bz, rx = ux - bx, ry = uy - by, rz = uz - bz;
            const ox = ey * pz - ez * py, oy = ez * px - ex * pz, oz2 = ex * py - ey * px, nx = ey * rz - ez * ry, ny = ez * rx - ex * rz, nz = ex * ry - ey * rx, lo2 = hypot(ox, oy, oz2), ln = hypot(nx, ny, nz);
            if (ln < 1e-7 || (lo2 > 1e-5 && ox * nx + oy * ny + oz2 * nz < 0.93 * lo2 * ln) || nx * mx + ny * my + nz * mz < 0.3 * ln) { ok = false; break; }
            const d = abs(nx * (vx - ux) + ny * (vy - uy) + nz * (vz - uz)) / ln; if (d > e) e = d; if (e + err[v] > eps) { ok = false; break; }
            const sx = X[c * 3] - ux, sy = X[c * 3 + 1] - uy, sz = X[c * 3 + 2] - uz, L = max(ex * ex + ey * ey + ez * ez, rx * rx + ry * ry + rz * rz, sx * sx + sy * sy + sz * sz); if (ln / L < q) q = ln / L; if (q <= bq) { ok = false; break; }
          }
          if (!ok) continue;
          let cm = 0; mark++; for (const i of at[u]) { const t = T[i]; stamp[t[0]] = stamp[t[1]] = stamp[t[2]] = mark; } for (const x of nb) if (x !== u && stamp[x] === mark) cm++; if (cm > sh) continue;
          best = u; bq = q; be = e;
        }
        if (best < 0) continue; n++; err[best] = max(err[best], err[v] + be); for (const x of nb) { next[x] = 1; live[x] = 1; }
        for (const i of A) { const t = T[i]; if (t[0] === best || t[1] === best || t[2] === best) { dead[i] = 1; for (const x of t) if (x !== v) at[x].splice(at[x].indexOf(i), 1); } else { t[t.indexOf(v)] = best; at[best].push(i); } }
        at[v] = [];
      }
      if (n < 4) break; live = next;
    }
    const W = []; const vert = (i) => W[i] || (W[i] = [X[i * 3], X[i * 3 + 1], X[i * 3 + 2], M[i * 3], M[i * 3 + 1], M[i * 3 + 2]]);
    this.t = []; for (let i = 0; i < T.length; i++) if (!dead[i]) this.t.push({ a: vert(T[i][0]), b: vert(T[i][1]), c: vert(T[i][2]), tag: G[i] }); return this;
  }
  /** ציפוי פנימי: העתק הפוך של הגוף באזור התא */
  lining(z0, z1, off = 0.02, tag = 'lining') {
    const o = new Part(), f = (v) => [v[0] - v[3] * off, v[1] - v[4] * off, v[2] - v[5] * off, -v[3], -v[4], -v[5]];
    for (const t of this.t) { const z = (t.a[2] + t.b[2] + t.c[2]) / 3; if (t.tag !== 'glass' && z > z0 && z < z1) o.tri(f(t.a), f(t.b), f(t.c), tag); }
    return o.simplify(0.07, 0.035);
  }
}

/** רשת נקודות → משטח עם נורמלים חלקים. grid[i][j]; wrap — סגור ב-j; ctr(i) — מרכז החתך לקביעת הכיוון החוצה */
export function skin(grid, { wrap = true, tag = 'paint', ctr, capA = false, capB = false } = {}) {
  const o = new Part(), M = grid.length, N = grid[0].length, V = []; let s = 0;
  const C = grid.map((r, i) => (ctr ? ctr(i) : r.reduce((a, p) => [a[0] + p[0] / N, a[1] + p[1] / N, a[2] + p[2] / N], [0, 0, 0])));
  for (let i = 0; i < M; i++) {
    V.push([]);
    for (let j = 0; j < N; j++) {
      const p = grid[i][j], jp = wrap ? (j + 1) % N : min(N - 1, j + 1), jm = wrap ? (j + N - 1) % N : max(0, j - 1);
      let k = cross(sub(grid[min(M - 1, i + 1)][j], grid[max(0, i - 1)][j]), sub(grid[i][jp], grid[i][jm]));
      if (hypot(...k) < 1e-9) k = hypot(...sub(p, C[i])) < 1e-4 ? [0, 0, 0] : cross(sub(grid[min(M - 1, i + 1)][j], grid[max(0, i - 1)][j]), sub(grid[min(M - 1, i + 1)][jp], grid[min(M - 1, i + 1)][jm]));
      k = nrm(k); s += dot(k, sub(p, C[i])); V[i].push([...p, ...k]);
    }
  }
  if (s < 0) for (const r of V) for (const v of r) { v[3] *= -1; v[4] *= -1; v[5] *= -1; }
  // קוטב (כל החתך בנקודה אחת): הנורמל לאורך הציר
  for (const [i, k] of [[0, 1], [M - 1, M - 2]]) if (hypot(...sub(grid[i][0], grid[i][N >> 1])) < 1e-3) { const d = nrm(sub(C[i], C[k])); for (const v of V[i]) { v[3] = d[0]; v[4] = d[1]; v[5] = d[2]; } }
  for (let i = 0; i < M - 1; i++) for (let j = 0; j < (wrap ? N : N - 1); j++) { const q = (j + 1) % N; o.quad(V[i][j], V[i][q], V[i + 1][q], V[i + 1][j], tag); }
  for (const [on, i, k] of [[capA, 0, 1], [capB, M - 1, M - 2]]) if (on) {
    const d = nrm(sub(C[i], C[k])), c = [...C[i], ...d]; for (let j = 0; j < (wrap ? N : N - 1); j++) o.tri(c, [...grid[i][j], ...d], [...grid[i][(j + 1) % N], ...d], on === true ? tag : on);
  }
  return o;
}

/** גוף מטוס/מסוק. K: שורות [z, חצי־רוחב, yעליון, yתחתון, yרוחב־מרבי, מעריך]; nose/tail: { w, t, b, m } — עומק העיגול לרוחב/לגג/לבטן */
export function body(K, { rings = 34, N = 26, nose, tail, zs, tag = 'paint' } = {}) {
  const c = [1, 2, 3, 4, 5].map((k) => curve(K.map((r) => r[0]), K.map((r) => r[k]))), z0 = K[0][0], z1 = K[K.length - 1][0];
  const rnd = (d, L, p = 2) => { const t = min(1, max(0, d / L)); return pow(1 - pow(1 - t, p), 1 / p); };
  const at = (z) => {
    let [w, T, B, m, n] = c.map((f) => f(z)); const ym = m;
    if (nose) { const d = z - z0; w *= rnd(d, nose.w, nose.p); T = ym + (T - ym) * rnd(d, nose.t, nose.p); B = ym + (B - ym) * rnd(d, nose.b, nose.p); }
    if (tail) { const d = z1 - z; w *= rnd(d, tail.w); T = ym + (T - ym) * rnd(d, tail.t); B = ym + (B - ym) * rnd(d, tail.b); }
    return { w, T, B, m: ym, n, z };
  };
  if (!zs) {
    zs = []; const nl = nose ? max(nose.w, nose.t, nose.b) : 0, tl = tail ? max(tail.w, tail.t, tail.b) : 0, L = z1 - z0, kn = nose ? Math.round(rings * min(0.4, nl / L + 0.12)) : 0, kt = tail ? Math.round(rings * min(0.3, tl / L + 0.08)) : 0, km = rings - kn - kt;
    for (let i = 0; i < kn; i++) zs.push(z0 + nl * (1 - cos(i / kn * PI / 2)));
    for (let i = 0; i <= km; i++) zs.push(lerp(z0 + nl, z1 - tl, i / km));
    for (let i = 1; i <= kt; i++) zs.push(z1 - tl * (1 - sin(i / kt * PI / 2)));
  }
  const ring = (z) => { const s = at(z); return Array.from({ length: N }, (_, j) => { const a = (j + 0.5) / N * 2 * PI, C = cos(a), S = sin(a), e = 2 / s.n; return [s.w * sign(C) * pow(abs(C), e), s.m + (S > 0 ? s.T - s.m : s.m - s.B) * sign(S) * pow(abs(S), e), z]; }); };
  const S = zs.map(at), p = skin(zs.map(ring), { tag, ctr: (i) => [0, S[i].m, zs[i]] });
  p.at = at; p.ring = ring; p.zs = zs;
  /** מחיצה בתוך הגוף (פנים אל dir) */
  p.wall = (z, dir, tg = 'lining', k = 0.99) => { const s = at(z), o = new Part(), r = ring(z).map((v) => [v[0] * k, s.m + (v[1] - s.m) * k, z, 0, 0, dir]); for (let j = 0; j < N; j++) o.tri([0, s.m, z, 0, 0, dir], r[j], r[(j + 1) % N], tg); return o; };
  /** רצפה שטוחה שנגמרת בדיוק בדפנות */
  p.floor = (y, a, b, tg = 'floor', gap = 0.05, n = 5) => { const o = new Part(), W = (z) => { const s = at(z), h = y > s.m ? s.T - s.m : s.m - s.B; return max(0.05, s.w * pow(max(0, 1 - pow(min(1, abs(y - s.m) / h), s.n)), 1 / s.n) - gap); }; for (let i = 0; i < n; i++) { const z0 = lerp(a, b, i / n), z1 = lerp(a, b, (i + 1) / n), u = W(z0), v = W(z1); o.quad([-u, y, z0, 0, 1, 0], [u, y, z0, 0, 1, 0], [v, y, z1, 0, 1, 0], [-v, y, z1, 0, 1, 0], tg); } return o; };
  /** נקודה על פני הגוף: גובה הגג מעל x, ורוחב הדופן בגובה y */
  p.top = (x, z) => { const s = at(z); return s.m + (s.T - s.m) * pow(max(0, 1 - pow(min(1, abs(x) / s.w), s.n)), 1 / s.n); };
  p.wide = (y, z) => { const s = at(z), h = y > s.m ? s.T - s.m : s.m - s.B; return s.w * pow(max(0, 1 - pow(min(1, abs(y - s.m) / h), s.n)), 1 / s.n); };
  /** מגב/מוט צמוד לשמשה */
  p.wiper = (x0, z0, x1, z1) => tube([0, 0.5, 1].map((t) => { const x = lerp(x0, x1, t), z = lerp(z0, z1, t); return [x, p.top(x, z) + 0.012, z]; }), 0.011, { seg: 4 });
  /** ידית דלת */
  p.knob = (y, z, s, l = 0.16) => box(0.03, 0.035, l, s * (p.wide(y, z) + 0.004), y, z, 'metal');
  return p;
}
/** מסך טייס: אופק מלאכותי משמאל, מכשירי מנוע מימין */
export function screen(x, y, z, w = 0.34, h = 0.2, rx = 0.12) {
  const o = box(w + 0.03, h + 0.03, 0.012, 0, 0, 0, 'dark'), q = (a, b, c, d, t) => o.quad([a, b, 0.008, 0, 0, 1], [c, b, 0.008, 0, 0, 1], [c, d, 0.008, 0, 0, 1], [a, d, 0.008, 0, 0, 1], t), L = -w / 2, B = -h / 2;
  q(L, 0, L + w * 0.62, h / 2, 'sky'); q(L, B, L + w * 0.62, 0, 'ground'); q(L + w * 0.62, B, w / 2, h / 2, 'seal');
  for (let i = 0; i < 3; i++) { o.quad([L + w * 0.67, B + h * (0.14 + i * 0.28), 0.01, 0, 0, 1], [L + w * [0.92, 0.84, 0.95][i], B + h * (0.14 + i * 0.28), 0.01, 0, 0, 1], [L + w * [0.92, 0.84, 0.95][i], B + h * (0.26 + i * 0.28), 0.01, 0, 0, 1], [L + w * 0.67, B + h * (0.26 + i * 0.28), 0.01, 0, 0, 1], 'gauge'); }
  o.quad([L + w * 0.18, -0.005, 0.011, 0, 0, 1], [L + w * 0.44, -0.005, 0.011, 0, 0, 1], [L + w * 0.44, 0.005, 0.011, 0, 0, 1], [L + w * 0.18, 0.005, 0.011, 0, 0, 1], 'tip');
  return o.rot('x', -rx).move(x, y, z);
}
/** מסלול פס חלק: דוגם את הנקודות (ואת הרוחבים) על עקומה */
export function flowing(pts, n, ws) { const x = pts.map((p) => p[0]), f = curve(x, pts.map((p) => p[1])), g = ws && curve(x, ws), a = x[0], b = x[x.length - 1], z = Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); return { pts: z.map((q) => [q, f(q)]), w: ws && z.map(g), f }; }

// פרופיל כנף (NACA סימטרי עם קמירות קלה): מהשפה האחורית העליונה, סביב שפת ההתקפה, לשפה האחורית התחתונה
function foil(n, th, cam) {
  const o = [], y = (x) => 5 * th * (0.2969 * sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4), c = (x) => cam * 4 * x * (1 - x);
  for (let i = 0; i <= n; i++) { const x = 0.5 * (1 + cos(i / n * PI)); o.push([x, c(x) + y(x)]); }
  for (let i = 1; i <= n; i++) { const x = 0.5 * (1 - cos(i / n * PI)); o.push([x, c(x) - y(x)]); }
  return o;
}
/** כנף: תחנות { p: [x,y,z] שפת התקפה, c: מיתר, th: עובי יחסי, up: כיוון העובי, tw: פיתול }, הקצה מתעגל */
export function wing(st, { n = 7, cam = 0.015, tip = true, tag = 'paint', tipK = 0.35 } = {}) {
  const S = st.map((s) => ({ up: [0, 1, 0], tw: 0, th: 0.12, ...s }));
  if (tip) {
    const a = S[S.length - 2], b = S[S.length - 1], d = nrm(sub(b.p, a.p)), R = b.c * b.th * tipK * 2;
    for (const t of [0.5, 0.85, 1]) { const k = sqrt(max(0, 1 - t * t)), q = 1 - 0.16 * t * t * t; S.push({ ...b, p: [b.p[0] + d[0] * R * t, b.p[1] + d[1] * R * t, b.p[2] + d[2] * R * t + b.c * (1 - q) * 0.75], c: b.c * q, th: b.th * max(0.02, k) }); }
  }
  const g = S.map((s) => foil(n, s.th, cam).map(([x, y]) => { const zz = x * cos(s.tw) + y * sin(s.tw), yy = y * cos(s.tw) - x * sin(s.tw); return [s.p[0] + s.up[0] * yy * s.c, s.p[1] + s.up[1] * yy * s.c, s.p[2] + zz * s.c + s.up[2] * yy * s.c]; }));
  return skin(g, { wrap: false, tag, ctr: (i) => { const s = S[i]; return [s.p[0], s.p[1], s.p[2] + s.c * 0.4]; } });
}

/** גוף סיבוב סביב ציר מקביל ל-X/Y/Z. prof: [r, a] לאורך הציר; החוצה = כש-a גדל על פני הדופן החיצונית */
export function lathe(prof, { ax = 'z', at = [0, 0, 0], seg = 14, tag = 'dark', crease = 0.7, sy = 1 } = {}) {
  const o = new Part(), n = prof.length, E = []; const T = Array.isArray(tag) ? tag : null;
  for (let i = 0; i < n - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], da = prof[i + 1][1] - prof[i][1], l = hypot(dr, da) || 1; E.push([da / l, -dr / l]); }
  const N = (e, k) => { const q = E[e + k]; if (!q || E[e][0] * q[0] + E[e][1] * q[1] < crease) return E[e]; const s = [E[e][0] + q[0], E[e][1] + q[1]], l = hypot(...s) || 1; return [s[0] / l, s[1] / l]; };
  const P = (r, a, nr, na, t) => { const c = cos(t), s = sin(t); return ax === 'x' ? [at[0] + a, at[1] + r * c * sy, at[2] + r * s, na, nr * c, nr * s] : ax === 'y' ? [at[0] + r * c, at[1] + a, at[2] + r * s, nr * c, na, nr * s] : [at[0] + r * c, at[1] + r * s * sy, at[2] + a, nr * c, nr * s, na]; };
  for (let i = 0; i < n - 1; i++) {
    const A = N(i, -1), B = N(i, 1), [r0, a0] = prof[i], [r1, a1] = prof[i + 1];
    for (let j = 0; j < seg; j++) { const t0 = j / seg * 2 * PI, t1 = (j + 1) / seg * 2 * PI; o.quad(P(r0, a0, ...A, t0), P(r0, a0, ...A, t1), P(r1, a1, ...B, t1), P(r1, a1, ...B, t0), T ? T[i] : tag); }
  }
  return o;
}
/** צינור לאורך מסלול; r מספר או רשימה; flat — השטחה אנכית */
export function tube(path, r, { seg = 7, tag = 'dark', cap = true, flat = 1 } = {}) {
  const n = path.length; let up = null;
  const g = path.map((p, i) => {
    const d = nrm(sub(path[min(n - 1, i + 1)], path[max(0, i - 1)])); if (!up) up = abs(d[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
    const s = nrm(cross(d, up)), u = cross(s, d), R = Array.isArray(r) ? r[i] : r; up = u;
    return Array.from({ length: seg }, (_, j) => { const a = j / seg * 2 * PI, c = cos(a) * R, q = sin(a) * R * flat; return [p[0] + s[0] * c + u[0] * q, p[1] + s[1] * c + u[1] * q, p[2] + s[2] * c + u[2] * q]; });
  });
  return skin(g, { tag, ctr: (i) => path[i], capA: cap, capB: cap });
}
/** קופסה עם אפשרות להצרה למעלה */
export function box(w, h, l, x, y, z, tag = 'dark', { tw = 1, tl = 1, dz = 0, rx = 0 } = {}) {
  const o = new Part(), X = w / 2, H = h / 2, Z = l / 2, p = (a, b, c) => [a * X * (b > 0 ? tw : 1), b * H, c * Z * (b > 0 ? tl : 1) + (b > 0 ? dz : 0)];
  for (const [n, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) for (const s of [-1, 1]) {
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => p(...[0, 1, 2].map((k) => n[k] * s + u[k] * a + v[k] * b))); let f = nrm(cross(sub(q[1], q[0]), sub(q[2], q[0]))); if (dot(f, n) * s < 0) f = f.map((k) => -k);
    o.quad(...q.map((k) => [...k, ...f]), tag);
  }
  return (rx ? o.rot('x', rx) : o).move(x, y, z);
}
/** אליפסואיד קטן */
export function ball(rx, ry, rz, x, y, z, tag, { m = 5, n = 8 } = {}) {
  const g = []; for (let i = 0; i <= m; i++) { const a = i / m * PI; g.push(Array.from({ length: n }, (_, j) => { const b = j / n * 2 * PI; return [x + rx * sin(a) * cos(b), y + ry * sin(a) * sin(b), z - rz * cos(a)]; })); }
  return skin(g, { tag, ctr: () => [x, y, z] });
}
/** גלגל: צמיג מעוגל וחישוק, הציר לאורך X */
export function wheel(r, w, x, y, z, { seg = 14 } = {}) {
  const h = w / 2, R = r * 0.58;
  return lathe([[0.001, -h * 0.7], [R * 0.5, -h * 0.5], [R, -h * 0.62], [r * 0.82, -h], [r, -h * 0.45], [r, h * 0.45], [r * 0.82, h], [R, h * 0.62], [R * 0.5, h * 0.5], [0.001, h * 0.7]], { ax: 'x', at: [x, y, z], seg, crease: 0.6, tag: ['metal', 'chrome', 'rubber', 'rubber', 'rubber', 'rubber', 'rubber', 'chrome', 'metal'] });
}
/** מושב: כרית, משענת מוטה וראש */
export function seat(x, y, z, tag = 'leather', { w = 0.46, back = 0.62, head = true } = {}) {
  const o = box(w, 0.13, 0.48, x, y - 0.065, z - 0.06, tag, { tw: 0.92, tl: 0.94 }); o.add(box(w, back, 0.12, x, y + back / 2 - 0.02, z + 0.24, tag, { tw: 0.84, dz: 0.09 }));
  if (head) o.add(box(w * 0.55, 0.17, 0.08, x, y + back + 0.1, z + 0.35, tag, { tw: 0.8 }));
  return o.add(box(w * 0.7, 0.22, 0.34, x, y - 0.24, z - 0.02, 'dark'));
}

/** איחוד לפי צבע: מחזיר מערכים מוכנים (position/normal/index ו-color לפי התגים) */
export function bake(part, pick, colorOf) {
  const pos = [], nor = [], col = [], idx = [], key = new Map(), tags = [];
  for (const t of part.t) {
    if (!pick(t.tag)) continue; const c = colorOf ? colorOf(t.tag) : null;
    const id = [t.a, t.b, t.c].map((v) => {
      const n = nrm([v[3], v[4], v[5]]), k = `${Math.round(v[0] * 2e3)},${Math.round(v[1] * 2e3)},${Math.round(v[2] * 2e3)},${Math.round(n[0] * 40)},${Math.round(n[1] * 40)},${Math.round(n[2] * 40)},${colorOf ? t.tag : ''}`;
      let i = key.get(k); if (i === undefined) { i = pos.length / 3; key.set(k, i); pos.push(v[0], v[1], v[2]); nor.push(...n); if (c) { col.push(c.r, c.g, c.b); tags.push(t.tag); } } return i;
    });
    if (id[0] !== id[1] && id[1] !== id[2] && id[0] !== id[2]) idx.push(...id);
  }
  const acc = []; tags.forEach((t, i) => { if (t === 'accent') acc.push(i); });
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), col: colorOf ? new Float32Array(col) : null, idx: new Uint16Array(idx), acc, uv: null };
}
export function geom(b) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(b.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(b.nor, 3));
  if (b.col) g.setAttribute('color', new THREE.BufferAttribute(b.col.slice(), 3)); if (b.uv) g.setAttribute('uv', new THREE.BufferAttribute(b.uv, 2));
  g.setIndex(new THREE.BufferAttribute(b.idx, 1)); g.computeBoundingSphere(); return g;
}
