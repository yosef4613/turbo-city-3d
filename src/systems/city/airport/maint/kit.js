// אזור התחזוקה (r10-cargo) — הכלים המשותפים: צבעים, "מכחול" שמצייר לגאומטריה ורושם התנגשויות, ואפיית האור של הפנים.
// טהור (בלי document ובלי ctx): רץ גם ב-Worker של הפנים (core/interior_jobs.js · 'maint.geo').
import { col, mixCol, hash1 } from '../../geo.js';
import { K } from '../../materials.js';

export const G = 3; // הקרקע של השדה (shared/terrain.js · FLATS)
export const F = 0.115; // רצפת ההאנגרים מעל G: מעל הבטון של הרחבה, מתחת לקווי ההסעה
export const PL = [K.PLAIN, 0, 3, 0], IN = [K.INDOOR, 0, 3, 0], LIT = [K.INDOOR, 1, 3, 0] /* דולק תמיד, לא נאפה */, LAMP = [K.LAMP, 0, 3, 0], MET = [K.METAL, 0, 3, 0], CUR = (seed, h) => [K.CURTAIN, seed, h, 1];
export const C = {
  white: col('#EEF1F0'), off: col('#DDE2E2'), shell: col('#D3DADD'), teal: col('#17576B'), tealL: col('#2F7F96'), tealD: col('#0F3B49'), orange: col('#E8762A'), yellow: col('#F0B818'), black: col('#1B1D1F'), dark: col('#32383C'),
  steel: col('#858D93'), steelL: col('#B7BFC4'), alu: col('#C9D0D4'), red: col('#C4342B'), blue: col('#1F6FB0'), green: col('#2F8A5B'), lamp: col('#FFF7E4'), cool: col('#F4F8FF'), glass: col('#A9D2E4'), sky: col('#CFE6EF'),
  floor: col('#BCC4C6'), floorD: col('#A5AEB1'), conc: col('#B3AFA6'), wood: col('#A97F4D'), woodD: col('#7D5B35'), crate: col('#C39A63'), primer: col('#9DAE57'), primerD: col('#6E7E3B'), copper: col('#B0693C'), rubber: col('#17191B'), hose: col('#2C5FA0'), line: col('#F2F2EC'), titan: col('#8E8A84'), roof: col('#C6CED1'),
};
export { col, mixCol, hash1, K };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nrm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const Z2 = [0, 0];
/** גאומטריה שלא מציירת: אותה פריסה רצה בחוט הראשי רק בשביל ההתנגשויות */
export const noGeo = () => { const f = () => {}; return { count: 0, v: f, box: f, cyl: f, beam: f, quad: f, tri: f, quadAuto: f, triAuto: f, none: true }; };

/** המכחול. y — תמיד מעל G. sink — { solid(id, x0, x1, z0, z1, y1, y0), deck(ax, az, bx, bz, ya, yb, w) } או null (ב-Worker) */
export function brush(g, sink = null) {
  const b = { g, sink };
  b.bx = (x0, x1, y0, y1, z0, z1, c, par = PL, o) => g.box((x0 + x1) / 2, G + y0, (z0 + z1) / 2, x1 - x0, z1 - z0, y1 - y0, 0, c, par, o);
  b.box = (x, y, z, w, d, h, a, c, par = PL, o) => g.box(x, G + y, z, w, d, h, a, c, par, o);
  b.cyl = (x, y, z, r0, r1, h, n, c, par = PL, o) => g.cyl(x, G + y, z, r0, r1, h, n, c, par, o);
  b.beam = (x0, y0, z0, x1, y1, z1, t, c, par = PL) => g.beam(x0, G + y0, z0, x1, G + y1, z1, t, c, par);
  b.quad = (p, c, par = PL) => g.quadAuto(...p.map((q) => [q[0], G + q[1], q[2]]), c, par);
  /** צינור עגול חלק בין שתי נקודות; cap — פאות בקצוות */
  b.tube = (p, q, r, n, c, r1 = r, cap = false) => {
    if (g.none) return; const d = nrm(sub(q, p)), u = nrm(crs(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), w = crs(d, u), at = (o, rr, a) => { const cc = Math.cos(a) * rr, s = Math.sin(a) * rr; return [o[0] + u[0] * cc + w[0] * s, G + o[1] + u[1] * cc + w[1] * s, o[2] + u[2] * cc + w[2] * s]; }, N = (a) => [0, 1, 2].map((k) => u[k] * Math.cos(a) + w[k] * Math.sin(a));
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, e = ((i + 1) / n) * Math.PI * 2, A = at(p, r, a), B = at(p, r, e), D = at(q, r1, a), E = at(q, r1, e), na = N(a), ne = N(e), V = (P, m) => g.v(P[0], P[1], P[2], m[0], m[1], m[2], c[0], c[1], c[2], 0, 0, K.PLAIN, 0, 3, 0);
      V(A, na); V(B, ne); V(E, ne); V(A, na); V(E, ne); V(D, na); if (cap) { g.triAuto([p[0], G + p[1], p[2]], B, A, c, PL); g.triAuto([q[0], G + q[1], q[2]], D, E, c, PL); } }
  };
  b.pipe = (pts, r, c, n = 6) => { for (let i = 0; i + 1 < pts.length; i++) b.tube(pts[i], pts[i + 1], r, n, c); };
  /** גוף סיבוב סביב ציר z: טבעות [z, r, צבע?]; inside — הפנים פונים פנימה ; a0..a1 — קטע מהעיגול (0 = ‎+x, רבע = למעלה) */
  b.rev = (x, y, rings, n, c, { inside = false, a0 = 0, a1 = Math.PI * 2 } = {}) => {
    if (g.none) return;
    for (let i = 0; i + 1 < rings.length; i++) { const [z0, r0, c0 = c] = rings[i], [z1, r1, c1 = c0] = rings[i + 1], dz = z1 - z0, dr = r1 - r0, L = Math.hypot(dz, dr) || 1, sg = dz < 0 ? -1 : 1, io = inside ? -1 : 1, nr = (dz * sg * io) / L, nz = (-dr * sg * io) / L;
      for (let j = 0; j < n; j++) { const a = a0 + ((a1 - a0) * j) / n, e = a0 + ((a1 - a0) * (j + 1)) / n, P = (ang, z, r, k) => g.v(x + Math.cos(ang) * r, G + y + Math.sin(ang) * r, z, Math.cos(ang) * nr, Math.sin(ang) * nr, nz, k[0], k[1], k[2], 0, 0, K.PLAIN, 0, 3, 0);
        const flip = (sg < 0) !== inside; if (!flip) { P(a, z0, r0, c0); P(e, z0, r0, c0); P(e, z1, r1, c1); P(a, z0, r0, c0); P(e, z1, r1, c1); P(a, z1, r1, c1); } else { P(a, z0, r0, c0); P(e, z1, r1, c1); P(e, z0, r0, c0); P(a, z0, r0, c0); P(a, z1, r1, c1); P(e, z1, r1, c1); } } }
  };
  b.solid = (id, x0, x1, z0, z1, y1 = 3, y0 = -0.5) => sink && sink.solid(id, x0, x1, z0, z1, y1, y0);
  b.deck = (ax, az, bx, bz, ya, yb, w) => sink && sink.deck(ax, az, bx, bz, ya, yb, w);
  return b;
}

/** אור של אולם, אפוי: מלמעלה בהיר, מהצד בינוני, מלמטה כהה; ליד הרצפה מעט כהה. ‏flat — משטח ענק, בלי מעבר לפי גובה */
export function bake(g, from, flat = false) {
  const c = g.c, n = g.n, q = g.q, p = g.p;
  for (let i = from; i < g.count; i++) {
    const t = q[i * 4]; if ((t !== K.PLAIN && t !== K.INDOOR) || q[i * 4 + 1] === 1) continue;
    const ny = n[i * 3 + 1], h = p[i * 3 + 1] - G, side = 0.62 + 0.17 * Math.abs(n[i * 3]), f = (ny > 0 ? side + (0.98 - side) * ny : side + (side - 0.36) * ny) * (flat || ny > 0.7 ? 1 : 0.8 + 0.2 * Math.min(1, Math.max(0, h) / 2.2));
    c[i * 3] *= f; c[i * 3 + 1] *= f; c[i * 3 + 2] *= f; q[i * 4] = K.INDOOR;
  }
}
