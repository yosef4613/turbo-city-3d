// הצד של העיר — אצווה של לוחות שלטים (רשת אחת עם UV לתאים באטלס signs.js): panel() — לוח שטוח עם מסגרת כהה מאחוריו,
// box() — קופסה בצבע קבוע (תא "dark"/"metal"/"white" באטלס — בלי טקסטורה אחרת, כך שהכול באותו חומר).
// face: כיוון הנורמל של הלוח (nx, nz) — הקורא רואה אותו מצד הנורמל; "ימין" של הלוח = (nz, ‎-nx).
import * as THREE from 'three';

export function createSignBatch(uvOf) {
  const P = [], N = [], UV = [];
  const pt = (name) => { const u = uvOf(name); return [(u[0] + u[2]) / 2, (u[1] + u[3]) / 2]; };
  function quad(a, b, c, d, n, uv) {
    const t = Array.isArray(uv[0]) ? [uv, uv, uv, uv] : [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]];
    for (const [p, q] of [[a, t[0]], [b, t[1]], [c, t[2]], [a, t[0]], [c, t[2]], [d, t[3]]]) { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); UV.push(q[0], q[1]); }
  }
  /** קופסה: מרכז (cx,cy,cz), מידות w (ציר מקומי x) × h (גובה) × d (ציר מקומי z), סיבוב ang סביב Y. cell — שם תא לצבע */
  function box(cx, cy, cz, w, h, d, ang, cell = 'dark') {
    const uv = pt(cell), c = Math.cos(ang), s = Math.sin(ang);
    const L = (lx, lz) => [cx + lx * c - lz * s, cz + lx * s + lz * c];
    const hw = w / 2, hd = d / 2, y0 = cy - h / 2, y1 = cy + h / 2;
    const p = [L(-hw, -hd), L(hw, -hd), L(hw, hd), L(-hw, hd)];
    for (let i = 0; i < 4; i++) {
      const a = p[i], b = p[(i + 1) % 4];
      const nx = (b[1] - a[1]), nz = -(b[0] - a[0]), l = Math.hypot(nx, nz) || 1;
      quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [nx / l, 0, nz / l], uv);
    }
    quad([p[0][0], y1, p[0][1]], [p[3][0], y1, p[3][1]], [p[2][0], y1, p[2][1]], [p[1][0], y1, p[1][1]], [0, 1, 0], uv);
    quad([p[0][0], y0, p[0][1]], [p[1][0], y0, p[1][1]], [p[2][0], y0, p[2][1]], [p[3][0], y0, p[3][1]], [0, -1, 0], uv);
  }
  /** לוח שטוח: מרכז (x,y,z), רוחב w וגובה h, נורמל (nx,nz), תא באטלס; frame — עובי מסגרת כהה מאחור (0 = בלי) */
  function panel(x, y, z, w, h, nx, nz, cell, frame = 0.12, double = false) {
    const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    const rx = nz, rz = -nx, hw = w / 2, hh = h / 2, off = 0.03;
    const uv = uvOf(cell); if (!uv) return;
    const mk = (sgn) => {
      const fx = nx * sgn, fz = nz * sgn, ax = fz, az = -fx;
      const cx = x + fx * (frame / 2 + off), cz = z + fz * (frame / 2 + off);
      quad([cx - ax * hw, y - hh, cz - az * hw], [cx + ax * hw, y - hh, cz + az * hw], [cx + ax * hw, y + hh, cz + az * hw], [cx - ax * hw, y + hh, cz - az * hw], [fx, 0, fz], uv);
    };
    mk(1);
    if (double) mk(-1);
    if (frame > 0) box(x, y, z, w + 0.16, h + 0.16, frame, Math.atan2(-nx, nz), 'dark');
  }
  function build() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    geo.computeBoundingSphere();
    return geo;
  }
  return { panel, box, build, count: () => P.length / 9 };
}
