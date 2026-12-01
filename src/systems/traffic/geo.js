// תנועה — בונה גאומטריה קטן: קופסאות, גלילים ומנסרות עם צבע לכל קודקוד, ממוזגים ל-BufferGeometry אחת (קריאת ציור אחת לחלק).
import * as THREE from 'three';

export function createGB() {
  const P = [], N = [], C = [];
  const col = new THREE.Color();
  const v = new THREE.Vector3(), n = new THREE.Vector3();
  let mat = null; // מטריצה נוכחית (אופציונלי)
  const nm = new THREE.Matrix3();
  function push(px, py, pz, nx, ny, nz, c) {
    v.set(px, py, pz); n.set(nx, ny, nz);
    if (mat) { v.applyMatrix4(mat); n.applyMatrix3(nm).normalize(); }
    P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); C.push(c.r, c.g, c.b);
  }
  function quad(a, b, c2, d, color, shade = 1) {
    // a,b,c2,d — [x,y,z] נגד כיוון השעון כשמביטים מבחוץ
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    col.set(color); if (shade !== 1) col.multiplyScalar(shade);
    for (const p of [a, b, c2, a, c2, d]) push(p[0], p[1], p[2], nx, ny, nz, col);
  }
  function tri(a, b, c2, color, shade = 1) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const wx = c2[0] - a[0], wy = c2[1] - a[1], wz = c2[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    col.set(color); if (shade !== 1) col.multiplyScalar(shade);
    for (const p of [a, b, c2]) push(p[0], p[1], p[2], nx, ny, nz, col);
  }
  const api = {
    setMatrix(m) { mat = m; if (m) nm.getNormalMatrix(m); return api; },
    // קופסה במרכז (cx,cy,cz) בגודל (sx,sy,sz); taper — כיווץ החלק העליון (0..1) לגגות מעוגלים
    box(cx, cy, cz, sx, sy, sz, color, opt = {}) {
      const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
      const tx = (opt.taperX || 0) * sx / 2, tz = (opt.taperZ || 0) * sz / 2;
      const top = opt.top || color, bottom = opt.bottom || color;
      const A = [x0 + tx, y1, z0 + tz], B = [x1 - tx, y1, z0 + tz], Cc = [x1 - tx, y1, z1 - tz], D = [x0 + tx, y1, z1 - tz];
      const a = [x0, y0, z0], b = [x1, y0, z0], c = [x1, y0, z1], d = [x0, y0, z1];
      quad(D, Cc, B, A, top, 1);
      if (!opt.noBottom) quad(a, b, c, d, bottom, 0.6);
      quad(d, c, Cc, D, color, 0.95); // +z (אחור)
      quad(b, a, A, B, color, 0.95); // ‎-z (חזית)
      quad(c, b, B, Cc, color, 0.88); // +x
      quad(a, d, D, A, color, 0.88); // ‎-x
      return api;
    },
    // גליל לאורך ציר (axis: 'x'|'y'|'z')
    cyl(cx, cy, cz, r, len, axis, color, seg = 10, r2 = null) {
      const rr = r2 == null ? r : r2;
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
        const p = (a, t, rad) => {
          const u = Math.cos(a) * rad, w = Math.sin(a) * rad, s = (t - 0.5) * len;
          return axis === 'x' ? [cx + s, cy + u, cz + w] : axis === 'y' ? [cx + u, cy + s, cz + w] : [cx + u, cy + w, cz + s];
        };
        const A = p(a0, 0, r), B = p(a1, 0, r), Cc = p(a1, 1, rr), D = p(a0, 1, rr);
        if (axis === 'y') quad(A, D, Cc, B, color); else quad(A, B, Cc, D, color);
        // מכסים
        const c0 = axis === 'x' ? [cx - len / 2, cy, cz] : axis === 'y' ? [cx, cy - len / 2, cz] : [cx, cy, cz - len / 2];
        const c1 = axis === 'x' ? [cx + len / 2, cy, cz] : axis === 'y' ? [cx, cy + len / 2, cz] : [cx, cy, cz + len / 2];
        if (axis === 'y') { tri(c0, A, B, color, 0.7); tri(c1, Cc, D, color); }
        else { tri(c0, B, A, color, 0.85); tri(c1, D, Cc, color, 0.85); }
      }
      return api;
    },
    // מנסרה ממצולע בקומה (xz, נגד כיוון השעון במבט מלמעלה) בגובה y0..y1
    prism(poly0, y0, y1, color, topColor) {
      let area = 0;
      for (let i = 0; i < poly0.length; i++) { const a = poly0[i], b = poly0[(i + 1) % poly0.length]; area += a[0] * b[1] - b[0] * a[1]; }
      const poly = area > 0 ? poly0.slice().reverse() : poly0;
      const n = poly.length;
      for (let i = 0; i < n; i++) {
        const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % n];
        quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], color, 0.92);
      }
      // מכסה עליון (מניפה)
      col.set(topColor || color);
      const c0 = poly[0];
      for (let i = 1; i + 1 < n; i++) {
        push(c0[0], y1, c0[1], 0, 1, 0, col);
        push(poly[i][0], y1, poly[i][1], 0, 1, 0, col);
        push(poly[i + 1][0], y1, poly[i + 1][1], 0, 1, 0, col);
      }
      return api;
    },
    quad,
    tri,
    count: () => P.length / 3,
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      g.computeBoundingSphere();
      return g;
    },
  };
  return api;
}

// החלקה של קו שבור (Chaikin) — לפינות עגולות במסלולי תפאורה. closed: לולאה
export function chaikin(pts, iter = 3, closed = false) {
  let p = pts.map((q) => q.slice());
  for (let k = 0; k < iter; k++) {
    const out = [];
    const n = p.length;
    if (!closed) out.push(p[0]);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = p[i], b = p[(i + 1) % n];
      out.push(a.map((v, j) => v * 0.75 + b[j] * 0.25));
      out.push(a.map((v, j) => v * 0.25 + b[j] * 0.75));
    }
    if (!closed) out.push(p[n - 1]);
    p = out;
  }
  return p;
}

// מסלול: נקודות [x,y,z] (או [x,z]) → אורכים מצטברים ודגימה
export function makePath(pts3, closed = false) {
  const pts = pts3.map((q) => (q.length === 2 ? [q[0], 0, q[1]] : q.slice()));
  if (closed) pts.push(pts[0].slice());
  const cs = [0];
  for (let i = 1; i < pts.length; i++) cs.push(cs[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]));
  return { pts, cs, L: cs[cs.length - 1], closed };
}
export function samplePath(P, s, out) {
  const cs = P.cs, n = cs.length;
  if (P.closed) { s %= P.L; if (s < 0) s += P.L; } else s = Math.max(0, Math.min(P.L, s));
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cs[m] <= s) lo = m; else hi = m; }
  const a = P.pts[lo], b = P.pts[hi];
  const seg = cs[hi] - cs[lo] || 1;
  const t = (s - cs[lo]) / seg;
  out.x = a[0] + (b[0] - a[0]) * t;
  out.y = a[1] + (b[1] - a[1]) * t;
  out.z = a[2] + (b[2] - a[2]) * t;
  out.h = Math.atan2(b[0] - a[0], -(b[2] - a[2]));
  out.pitch = Math.atan2(b[1] - a[1], seg);
  out.i = lo; out.t = t;
  return out;
}
