// גאומטריה ועזרים למחולל העיר
export const r1 = v => Math.round(v * 10) / 10;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function pointSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
  let t = L ? ((px - ax) * dx + (pz - az) * dz) / L : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = ax + t * dx, z = az + t * dz;
  return { d: Math.hypot(px - x, pz - z), t, x, z };
}
export function segDist(px, pz, ax, az, bx, bz) { return pointSeg(px, pz, ax, az, bx, bz).d; }
export function segInter(ax, az, bx, bz, cx, cz, dx, dz) {
  const rX = bx - ax, rZ = bz - az, sX = dx - cx, sZ = dz - cz;
  const den = rX * sZ - rZ * sX;
  if (Math.abs(den) < 1e-9) return null;
  const qx = cx - ax, qz = cz - az;
  const t = (qx * sZ - qz * sX) / den, u = (qx * rZ - qz * rX) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { t, u, x: ax + t * rX, z: az + t * rZ };
}
export function segSegDist(a, b, c, d) {
  if (segInter(a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1])) return 0;
  return Math.min(segDist(a[0], a[1], c[0], c[1], d[0], d[1]), segDist(b[0], b[1], c[0], c[1], d[0], d[1]),
    segDist(c[0], c[1], a[0], a[1], b[0], b[1]), segDist(d[0], d[1], a[0], a[1], b[0], b[1]));
}
export function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
export function polyArea(p) { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] * p[i][1] - p[i][0] * p[j][1]); return a / 2; }
export function polyCentroid(p) {
  let cx = 0, cz = 0, a = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const f = p[j][0] * p[i][1] - p[i][0] * p[j][1]; a += f; cx += (p[j][0] + p[i][0]) * f; cz += (p[j][1] + p[i][1]) * f; }
  if (Math.abs(a) < 1e-9) { let sx = 0, sz = 0; for (const q of p) { sx += q[0]; sz += q[1]; } return [sx / p.length, sz / p.length]; }
  return [cx / (3 * a), cz / (3 * a)];
}
export function polyDist(x, z, poly) { // מרחק לשפת המצולע
  let d = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const v = segDist(x, z, poly[j][0], poly[j][1], poly[i][0], poly[i][1]); if (v < d) d = v; }
  return d;
}
export function polyBBox(p) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const q of p) { if (q[0] < a) a = q[0]; if (q[1] < b) b = q[1]; if (q[0] > c) c = q[0]; if (q[1] > d) d = q[1]; } return [a, b, c, d]; }
export function plLength(pts) { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; }
export function catmull(pts, step, closed = false) {
  const n = pts.length, out = [];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const g = k => closed ? pts[(k + n) % n] : pts[clamp(k, 0, n - 1)];
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const k = Math.max(1, Math.ceil(L / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  if (!closed) out.push([pts[n - 1][0], pts[n - 1][1]]);
  return out;
}
export function resample(pts, step) {
  const out = [[pts[0][0], pts[0][1]]];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const ax = pts[i - 1][0], az = pts[i - 1][1], bx = pts[i][0], bz = pts[i][1];
    const L = Math.hypot(bx - ax, bz - az);
    let s = step - carry;
    while (s < L) { out.push([ax + (bx - ax) * s / L, az + (bz - az) * s / L]); s += step; }
    carry = L - (s - step);
  }
  const last = pts[pts.length - 1], lo = out[out.length - 1];
  if (Math.hypot(last[0] - lo[0], last[1] - lo[1]) > step * 0.3) out.push([last[0], last[1]]);
  else out[out.length - 1] = [last[0], last[1]];
  return out;
}
// נקודה ומשיק לאורך קו לפי מרחק
export function plAt(pts, s) {
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const ax = pts[i - 1][0], az = pts[i - 1][1], bx = pts[i][0], bz = pts[i][1];
    const L = Math.hypot(bx - ax, bz - az);
    if (acc + L >= s || i === pts.length - 1) {
      const t = L ? clamp((s - acc) / L, 0, 1) : 0;
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, tx: L ? (bx - ax) / L : 1, tz: L ? (bz - az) / L : 0, i };
    }
    acc += L;
  }
  return { x: pts[0][0], z: pts[0][1], tx: 1, tz: 0, i: 1 };
}
export function offsetLine(pts, d) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    out.push([pts[i][0] - tz * d, pts[i][1] + tx * d]);
  }
  return out;
}
export function rectPoly(cx, cz, tx, tz, w, d) { // מלבן: מרכז, ציר רוחב (tx,tz), רוחב w, עומק d
  const nx = -tz, nz = tx, hw = w / 2, hd = d / 2;
  return [[cx - tx * hw - nx * hd, cz - tz * hw - nz * hd], [cx + tx * hw - nx * hd, cz + tz * hw - nz * hd], [cx + tx * hw + nx * hd, cz + tz * hw + nz * hd], [cx - tx * hw + nx * hd, cz - tz * hw + nz * hd]];
}
export function ellipsePoly(cx, cz, rx, rz, n = 20, rot = 0) {
  const out = [], c = Math.cos(rot), s = Math.sin(rot);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, x = Math.cos(a) * rx, z = Math.sin(a) * rz; out.push([cx + x * c - z * s, cz + x * s + z * c]); }
  return out;
}
// חפיפה בין מצולעים קמורים (SAT), עם מרווח
export function convexOverlap(A, B, gap = 0) {
  for (const P of [A, B]) {
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      let nx = -(b[1] - a[1]), nz = b[0] - a[0]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity;
      for (const q of A) { const v = q[0] * nx + q[1] * nz; if (v < amin) amin = v; if (v > amax) amax = v; }
      for (const q of B) { const v = q[0] * nx + q[1] * nz; if (v < bmin) bmin = v; if (v > bmax) bmax = v; }
      if (amax + gap <= bmin || bmax + gap <= amin) return false;
    }
  }
  return true;
}
// מרחק בין מצולע לקטע (0 אם חותך או בפנים)
export function polySegDist(poly, ax, az, bx, bz) {
  if (pointInPoly(ax, az, poly) || pointInPoly(bx, bz, poly)) return 0;
  let d = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const v = segSegDist(p, q, [ax, az], [bx, bz]);
    if (v < d) d = v;
    if (d === 0) return 0;
  }
  return d;
}
export function angNorm(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
export function angDiff(a, b) { return Math.abs(angNorm(a - b)); }

// רשת מרחבית פשוטה
export class Grid {
  constructor(cell = 50) { this.cell = cell; this.m = new Map(); }
  key(ix, iz) { return (ix + 1000) * 100000 + (iz + 1000); }
  insert(id, minx, minz, maxx, maxz) {
    const c = this.cell;
    for (let ix = Math.floor(minx / c); ix <= Math.floor(maxx / c); ix++)
      for (let iz = Math.floor(minz / c); iz <= Math.floor(maxz / c); iz++) {
        const k = this.key(ix, iz); let a = this.m.get(k); if (!a) { a = []; this.m.set(k, a); } a.push(id);
      }
  }
  query(minx, minz, maxx, maxz) {
    const c = this.cell, out = new Set();
    for (let ix = Math.floor(minx / c); ix <= Math.floor(maxx / c); ix++)
      for (let iz = Math.floor(minz / c); iz <= Math.floor(maxz / c); iz++) {
        const a = this.m.get(this.key(ix, iz)); if (a) for (const id of a) out.add(id);
      }
    return out;
  }
}
// תור עדיפויות (ערימה בינארית)
export class PQ {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(item, pr) {
    const a = this.a; a.push([pr, item]); let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
  }
  pop() {
    const a = this.a; const top = a[0]; const last = a.pop();
    if (a.length) {
      a[0] = last; let i = 0;
      for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; }
    }
    return top[1];
  }
}
