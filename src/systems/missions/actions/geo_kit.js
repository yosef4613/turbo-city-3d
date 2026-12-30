// בנאי גאומטריה קטן לתפאורת המשימות: הכול נכנס לרשת אחת (קריאת ציור אחת) עם צבעי קודקוד, הצללה אפויה ומשבצות מאטלס קנבס.
//   const g = geo(ATLAS); g.at(x, y, z, heading); g.box(…); g.cyl(…); g.ball(…); const mesh = new THREE.Mesh(g.build(), material)
// המערכת המקומית: x ימינה, y למעלה, ‎-z קדימה (כמו heading: 0 = צפון). o: { cell, col, ao (0–1: כמה כהה למטה), tile (מטרים למשבצת) }
import * as THREE from 'three';

const C = new THREE.Color();
const RGB = new Map();
export function rgb(c) {
  if (Array.isArray(c)) return c;
  if (!RGB.has(c)) { C.set(c); RGB.set(c, [C.r, C.g, C.b]); }
  return RGB.get(c);
}

export function geo(atlas) {
  const pos = [], nor = [], uv = [], col = [];
  let ox = 0, oy = 0, oz = 0, cs = 1, sn = 0;
  const W = (p) => [ox + p[0] * cs - p[2] * sn, oy + p[1], oz + p[0] * sn + p[2] * cs];
  const cellOf = (n) => atlas.cells[n || 'white'];
  function vert(p, n, u, v, k, f) { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); uv.push(u, v); col.push(k[0] * f, k[1] * f, k[2] * f); }
  const g = {
    pos, col, uv,
    count: () => pos.length / 3,
    at(x, y, z, h = 0) { ox = x; oy = y; oz = z; cs = Math.cos(h); sn = Math.sin(h); return g; },
    // מרובע a,b,c,d נגד כיוון השעון מבחוץ; a — שמאל למטה, b — ימין למטה. f: מכפילי אור [a,b,c,d] · n — נורמל מקומי (ברירת מחדל: שטוח)
    quad(a, b, c, d, o = {}) {
      const A = W(a), B = W(b), D = W(d), E = W(c), k = rgb(o.col || '#ffffff'), f = o.f || [1, 1, 1, 1];
      // לפי האלכסונים — נכון גם כשצלע אחת מתכווצת לנקודה (קוטב, מכסה)
      const ux = E[0] - A[0], uy = E[1] - A[1], uz = E[2] - A[2], vx = D[0] - B[0], vy = D[1] - B[1], vz = D[2] - B[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
      const N = o.n ? o.n.map((q) => [q[0] * cs - q[2] * sn, q[1], q[0] * sn + q[2] * cs]) : [[nx, ny, nz], [nx, ny, nz], [nx, ny, nz], [nx, ny, nz]];
      const [x, y, w, h] = cellOf(o.cell), S = atlas.size, u0 = x / S, u1 = (x + w) / S, v0 = 1 - (y + h) / S, v1 = 1 - y / S;
      const r = o.uv || [0, 0, 1, 1], U0 = u0 + (u1 - u0) * r[0], U1 = u0 + (u1 - u0) * r[2], V0 = v0 + (v1 - v0) * r[1], V1 = v0 + (v1 - v0) * r[3];
      vert(A, N[0], U0, V0, k, f[0]); vert(B, N[1], U1, V0, k, f[1]); vert(E, N[2], U1, V1, k, f[2]);
      vert(A, N[0], U0, V0, k, f[0]); vert(E, N[2], U1, V1, k, f[2]); vert(D, N[3], U0, V1, k, f[3]);
      return g;
    },
    // קיר מ-p (שמאל למטה) לרוחב u ולגובה h, מחולק למשבצות של tile מ'
    wall(p, u, h, o = {}) {
      const w = Math.hypot(u[0], u[2]), t = o.tile || 0, nx = t ? Math.max(1, Math.round(w / t)) : 1, ny = t ? Math.max(1, Math.round(h / t)) : 1, ao = o.ao ?? 0.3;
      const fy = (j) => 1 - ao * Math.max(0, 1 - ((h / ny) * j) / (o.aoH || 1.4)) - (o.top || 0) * Math.max(0, 1 - (h - (h / ny) * j) / 0.6);
      const P = (i, j) => [p[0] + (u[0] * i) / nx, p[1] + (h * j) / ny, p[2] + (u[2] * i) / nx];
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) g.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), { ...o, f: [fy(j), fy(j), fy(j + 1), fy(j + 1)] });
      return g;
    },
    // תיבה: מרכז התחתית (x,y,z), רוחב w, גובה h, עומק d. skip: 'tbfnlr' — פאות שלא מצוירות (top,bottom,front(-z),near(+z),left,right)
    box(x, y, z, w, h, d, o = {}) {
      const a = w / 2, b = d / 2, s = o.skip || 'b';
      if (!s.includes('n')) g.wall([x - a, y, z + b], [w, 0, 0], h, o);
      if (!s.includes('f')) g.wall([x + a, y, z - b], [-w, 0, 0], h, o);
      if (!s.includes('r')) g.wall([x + a, y, z + b], [0, 0, -d], h, o);
      if (!s.includes('l')) g.wall([x - a, y, z - b], [0, 0, d], h, o);
      const c = { cell: o.topCell || o.cell, col: o.topCol || o.col };
      if (!s.includes('t')) g.quad([x - a, y + h, z + b], [x + a, y + h, z + b], [x + a, y + h, z - b], [x - a, y + h, z - b], c);
      if (!s.includes('b')) g.quad([x - a, y, z - b], [x + a, y, z - b], [x + a, y, z + b], [x - a, y, z + b], { ...c, f: [0.55, 0.55, 0.55, 0.55] });
      return g;
    },
    // גליל / חרוט: r0 למטה, r1 למעלה, n צלעות; cap — מכסה עליון; rot — סיבוב (פירמידה: n=4, rot=π/4)
    cyl(x, y, z, r0, r1, h, n, o = {}) {
      const P = (i, r, yy) => { const t = (i / n) * Math.PI * 2 + (o.rot || 0); return [x + Math.cos(t) * r, yy, z + Math.sin(t) * r]; };
      const sl = (r0 - r1) / (h || 1), ao = 1 - (o.ao ?? 0.3), rep = o.rep || 1;
      for (let i = 0; i < n; i++) {
        const t0 = (i / n) * Math.PI * 2 + (o.rot || 0), t1 = ((i + 1) / n) * Math.PI * 2 + (o.rot || 0), q = 1 / Math.hypot(1, sl);
        const N0 = [Math.cos(t0) * q, sl * q, Math.sin(t0) * q], N1 = [Math.cos(t1) * q, sl * q, Math.sin(t1) * q];
        const u0 = ((i * rep) / n) % 1, u1 = u0 + rep / n;
        // i עולה = נגד כיוון השעון במבט מלמעלה (z דרומה): מבחוץ — מימין לשמאל
        g.quad(P(i + 1, r0, y), P(i, r0, y), P(i, r1, y + h), P(i + 1, r1, y + h), { cell: o.cell, col: o.col, uv: o.uv || [u0, 0, Math.min(1, u1), 1], f: [ao, ao, 1, 1], n: o.flat ? null : [N1, N0, N0, N1] });
        if (o.cap !== false && r1 > 0.001) {
          const c = [x, y + h, z], kk = { cell: o.capCell || o.cell, col: o.capCol || o.col, uv: o.capUv || [0.4, 0.4, 0.6, 0.6] };
          g.quad(c, P(i + 1, r1, y + h), P(i, r1, y + h), c, kk);
        }
      }
      return g;
    },
    // כדור מעוך (כיכר לחם, סלע): rx, ry, rz; n רוחב, m גובה; jag — שינוי אקראי קבוע (פונקציה)
    ball(x, y, z, rx, ry, rz, o = {}) {
      const n = o.n || 7, m = o.m || 4, r = o.ry0 || 0, c0 = Math.cos(r), s0 = Math.sin(r), J = o.jag;
      const V = (i, j) => {
        const t = ((i % n) / n) * Math.PI * 2, a = (j / m) * Math.PI - Math.PI / 2, k = J ? J(i % n, j) : 1;
        const lx = Math.cos(t) * Math.cos(a) * rx * k, lz = Math.sin(t) * Math.cos(a) * rz * k;
        return [x + lx * c0 - lz * s0, y + Math.sin(a) * ry * k, z + lx * s0 + lz * c0];
      };
      const f = (j) => 0.6 + 0.4 * (j / m);
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) g.quad(V(i + 1, j), V(i, j), V(i, j + 1), V(i + 1, j + 1), { cell: o.cell, col: o.col, f: [f(j), f(j), f(j + 1), f(j + 1)], uv: o.uv });
      return g;
    },
    // מוט בין שתי נקודות (מרובע בחתך)
    bar: (a, b, r, o) => g.strut(a, b, r, o),
    strut(a, b, r, o = {}) {
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1, D = [dx / L, dy / L, dz / L];
      const up = Math.abs(D[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      let s = [D[1] * up[2] - D[2] * up[1], D[2] * up[0] - D[0] * up[2], D[0] * up[1] - D[1] * up[0]];
      const sl = Math.hypot(...s); s = s.map((q) => (q / sl) * r);
      const t = [D[1] * s[2] - D[2] * s[1], D[2] * s[0] - D[0] * s[2], D[0] * s[1] - D[1] * s[0]];
      const K = [[1, 1], [-1, 1], [-1, -1], [1, -1]], V = (p, k) => [p[0] + s[0] * k[0] + t[0] * k[1], p[1] + s[1] * k[0] + t[1] * k[1], p[2] + s[2] * k[0] + t[2] * k[1]];
      for (let i = 0; i < 4; i++) { const k0 = K[i], k1 = K[(i + 1) % 4]; g.quad(V(a, k0), V(a, k1), V(b, k1), V(b, k0), o); }
      if (o.ends !== false) { g.quad(V(a, K[3]), V(a, K[2]), V(a, K[1]), V(a, K[0]), o); g.quad(V(b, K[0]), V(b, K[1]), V(b, K[2]), V(b, K[3]), o); }
      return g;
    },
    build() {
      const b = new THREE.BufferGeometry();
      b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      b.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      b.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      b.computeBoundingSphere();
      return b;
    },
  };
  return g;
}
