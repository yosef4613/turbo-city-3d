// בונה קופסאות צבועות לרשתות הקטנות של הצד של העיר (זרועות המחסום — barrier.js). הרכבים החונים עצמם — street/yard_cars.js.
import * as THREE from 'three';

export function builder() {
  const P = [], N = [], C = [];
  const v = (p, n, c) => { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); C.push(c[0], c[1], c[2]); };
  const quad = (a, b, c, d, col) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; const n = [nx / l, ny / l, nz / l];
    for (const p of [a, b, c, a, c, d]) v(p, n, col);
  };
  // תיבה אנכית מרוכזת מעוצבת: קצוות x0..x1, y0..y1, z0..z1 (צבע אחד לכל הפנים)
  const box = (x0, y0, z0, x1, y1, z1, col) => {
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col);       // +z
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col);       // -z
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col);       // +x
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col);       // -x
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col);       // up
    quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col);       // down
  };
  // תא נוסעים: חתך טרפז (x: חזית/אחור, y: גובה), רוחב ±w — צדדים בזכוכית, גג בצבע הגוף
  const cabin = (xb0, xb1, xt0, xt1, yb, yt, w, glass, roof, wt = w * 0.86) => {
    const f = (xb, xt, k) => ({ xb, xt, k });
    // צד ‎+z
    quad([xb0, yb, w], [xb1, yb, w], [xt1, yt, wt], [xt0, yt, wt], glass);
    // צד ‎-z
    quad([xb1, yb, -w], [xb0, yb, -w], [xt0, yt, -wt], [xt1, yt, -wt], glass);
    // שמשה קדמית (‎+x) ואחורית (‎-x)
    quad([xb1, yb, w], [xb1, yb, -w], [xt1, yt, -wt], [xt1, yt, wt], glass);
    quad([xb0, yb, -w], [xb0, yb, w], [xt0, yt, wt], [xt0, yt, -wt], glass);
    // גג
    quad([xt0, yt, wt], [xt1, yt, wt], [xt1, yt, -wt], [xt0, yt, -wt], roof);
  };
  // גלגל: מנסרה בעלת 8 צלעות סביב ציר z
  const wheel = (cx, cy, cz, r, hw, col) => {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      const p0 = [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r], p1 = [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r];
      quad([p0[0], p0[1], cz + hw], [p1[0], p1[1], cz + hw], [p1[0], p1[1], cz - hw], [p0[0], p0[1], cz - hw], col);
      for (const s of [-1, 1]) {
        const z = cz + s * hw;
        const t = [[cx, cy, z], s > 0 ? [p0[0], p0[1], z] : [p1[0], p1[1], z], s > 0 ? [p1[0], p1[1], z] : [p0[0], p0[1], z]];
        for (const q of t) v(q, [0, 0, s], col);
      }
    }
  };
  const build = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.computeBoundingSphere();
    return g;
  };
  return { box, cabin, wheel, quad, build, count: () => P.length / 3 };
}
