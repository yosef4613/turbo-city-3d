// צורות עזר לחדרים phones · optics · fishing · post · bank · shoes (לא חדר — אין כאן export default, ולכן לא נרשם).
// הכול במערכת המקומית של K: פונה ל-‎-z, ‏y למעלה.

/** מרובע מ-4 נקודות כלשהן: הנורמל מחושב, והכיוון מתהפך לפי hint (וקטור "החוצה") */
export function Q(K, a, b, c, d, hint, col, k = 0, ao = 1, o = {}) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  let n = cr(u, w); if (Math.hypot(...n) < 1e-7) n = cr(w, v);
  const l = Math.hypot(...n) || 1; n = n.map((t) => t / l);
  if (n[0] * hint[0] + n[1] * hint[1] + n[2] * hint[2] >= 0) K.geo.quad(a, b, c, d, n, col, k, ao, o);
  else K.geo.quad(d, c, b, a, n.map((t) => -t), col, k, Array.isArray(ao) ? ao.slice().reverse() : ao, o);
}
/** צינור לאורך נקודות */
export function tube(K, pts, r, c, k = 0, seg = 4, o = {}) { for (let i = 1; i < pts.length; i++) K.geo.rod(pts[i - 1], pts[i], r, c, k, { seg, ...o }); }
/** טבעת אנכית שפונה ל-‎-z (גלגל הצלה, מסגרת משקפיים). c2 — צבע שני בכל every קטעים */
export function ring(K, x, y, z, R, r, c, k = 0, o = {}) {
  const n = o.seg || 16, sx = o.sx || 1; const P = (i) => { const a = (i / n) * Math.PI * 2 + (o.a || 0); return [x + Math.cos(a) * R * sx, y + Math.sin(a) * R, z]; };
  for (let i = 0; i < n; i++) K.geo.rod(P(i), P(i + 1), r, o.c2 && Math.floor(i / (o.every || 2)) % 2 ? o.c2 : c, k, { seg: o.tube || 5, e: o.e });
}
/** עיגול מלא שפונה ל-‎-z */
export function disc(K, x, y, z, r, c, k = 0, o = {}) {
  const n = o.seg || 16, sx = o.sx || 1, P = (i) => { const a = (i / n) * Math.PI * 2; return [x - Math.cos(a) * r * sx, y + Math.sin(a) * r, z]; };
  for (let i = 0; i < n; i += 2) K.geo.quad([x, y, z], P(i), P(i + 1), P(i + 2), [0, 0, -1], c, k, o.ao || 1, { e: o.e || 0 });
}
/** גליל אופקי (תוף) מ-z פנימה עד z-d, עם פנים */
export function drum(K, x, y, z, r, d, c, k = 0, o = {}) { K.geo.rod([x, y, z], [x, y, z - d], r, o.side || c, k, { seg: o.seg || 16, ao: 0.8 }); disc(K, x, y, z - d, r, c, k, o); }
/** עמודי חבל: pts — [[x,z]…] */
export function ropes(K, pts, metal, rope, k = 4) {
  for (const [x, z] of pts) { K.geo.cyl(x, 0, z, 0.17, 0.035, metal, k, { seg: 9 }); K.geo.cyl(x, 0.03, z, 0.028, 0.9, metal, k, { seg: 5, caps: '' }); K.geo.ball(x, 0.96, z, 0.055, metal, k, { seg: 5, rings: 4 }); }
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], p = (t) => [ax + (bx - ax) * t, 0.86 - Math.sin(t * Math.PI) * 0.2, az + (bz - az) * t];
    tube(K, [p(0), p(0.2), p(0.5), p(0.8), p(1)], 0.03, rope, 5, 4); K.seg(ax, az, bx, bz, 0.08); K.shadow(Math.min(ax, bx) - 0.05, Math.min(az, bz) - 0.05, Math.max(ax, bx) + 0.05, Math.max(az, bz) + 0.05, 0.12);
  }
}
// פרופיל הנעל: [מיקום לאורך, גובה, חצי רוחב] — העקב ב-0, האף ב-1
const SHOE = { shoe: [[0, 0.34, 0.12], [0.1, 0.40, 0.14], [0.34, 0.37, 0.14], [0.5, 0.29, 0.15], [0.68, 0.20, 0.17], [0.86, 0.17, 0.16], [0.97, 0.12, 0.10], [1, 0.07, 0.06]], boot: [[0, 0.88, 0.14], [0.12, 0.92, 0.16], [0.38, 0.88, 0.16], [0.45, 0.52, 0.15], [0.56, 0.36, 0.16], [0.72, 0.27, 0.18], [0.88, 0.24, 0.17], [0.98, 0.15, 0.10], [1, 0.08, 0.06]] };
/** נעל אמיתית באורך L (האף ל-‎+x), כולל סוליה, עקב ושרוכים (גדולה בלבד) */
export function shoe(K, L, c, o = {}) {
  const P = SHOE[o.kind || 'shoe'], k = o.k == null ? 1 : o.k, s = o.sole || '#f4f0e6', y0 = 0.075 * L, big = !!o.laces;
  const pt = (i, top, sd) => { const [t, h, w] = P[i]; return [(t - 0.5) * L, top ? h * L : y0, sd * (top ? w * 0.62 : w) * L]; };
  for (let i = 0; i < P.length - 1; i++) {
    for (const sd of [-1, 1]) { Q(K, pt(i, 0, sd), pt(i + 1, 0, sd), pt(i + 1, 1, sd), pt(i, 1, sd), [0.1, 0.2, sd], c, k, [0.72, 0.72, 1, 1]); }
    Q(K, pt(i, 1, -1), pt(i + 1, 1, -1), pt(i + 1, 1, 1), pt(i, 1, 1), [0.2, 1, 0], i < 2 ? (o.inner || '#2a1c14') : c, k);
    if (big) for (const sd of [-1, 1]) { const a = pt(i, 0, sd * 1.06), b = pt(i + 1, 0, sd * 1.06); Q(K, [a[0], 0, a[2]], [b[0], 0, b[2]], b, a, [0, 0, sd], s, 0, 0.9); }
  }
  Q(K, pt(0, 0, -1), pt(0, 0, 1), pt(0, 1, 1), pt(0, 1, -1), [-1, 0, 0], c, k, [0.7, 0.7, 1, 1]);
  if (!big) K.box(-0.5 * L, 0, -0.14 * L, 0.46 * L, y0, 0.14 * L, s); else { K.box(-0.52 * L, 0, -0.15 * L, -0.2 * L, y0 * 1.1, 0.15 * L, s); for (let i = 0; i < 5; i++) { const t = o.kind === 'boot' ? [0.40 + i * 0.045, 0.80 - i * 0.115] : [0.36 + i * 0.055, 0.385 - i * 0.035]; K.geo.rod([(t[0] - 0.5) * L, t[1] * L, -0.11 * L], [(t[0] - 0.5) * L, t[1] * L, 0.11 * L], 0.013 * L, o.lace || '#fff6e2', 0, { seg: 4 }); } }
}
/** מראה: מסגרת + זכוכית מבריקה (גב ב-z=0). tilt — הטיה לאחור */
export function mirror(K, x, y, w, h, frame, o = {}) {
  const t = o.tilt || 0, z = -0.05, f = 0.045;
  const p = (dx, yy, dz) => [x + dx, yy, z + dz + t * (yy - y) / h];
  Q(K, p(-w / 2 - f, y - f, 0.01), p(w / 2 + f, y - f, 0.01), p(w / 2 + f, y + h + f, 0.01), p(-w / 2 - f, y + h + f, 0.01), [0, 0, -1], frame, 3);
  // פס כהה, פס בהיר — כך נראית השתקפות גם בלי השתקפות
  const g = ['#a9c4d0', '#dcebf0', '#bcd3dd', '#f2f8fa'], n = 4;
  for (let i = 0; i < n; i++) { const a = -w / 2 + (w * i) / n, b = a + w / n, s = w * 0.16, e = i === n - 1 ? 0 : s, q = i === 0 ? 0 : s; Q(K, p(a - q * 0.5, y, 0), p(b - e * 0.5, y, 0), p(b + e * 0.5, y + h, 0), p(a + q * 0.5, y + h, 0), [0, 0, -1], g[i], 1, [0.72, 0.72, 1, 1]); }
}
/** שטיפת אור לאורך קיר (x — מרכז, L — אורך): שרשרת כתמים, כי כתם אחד רחב נחתך ב-roommap.lamp ברדיוס 1.75·r ומשאיר קו חד */
export function wash(K, x, z, L, r, i, c) { const n = Math.max(1, Math.ceil(L / (r * 1.1))), s = L / n; for (let j = 0; j < n; j++) K.light(x - L / 2 + s * (j + 0.5), z, r, n > 1 ? i * Math.min(1, s / (1.5 * r)) : i, c); }
