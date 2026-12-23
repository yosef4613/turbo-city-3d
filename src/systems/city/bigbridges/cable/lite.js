// גשר המיתרים מרחוק (מעל ~330 מ' ב-low): העמוד השבור והסיפון בלבד, בחומר החזיתות — לתוך הרשת המשותפת של ../far.js.
// המיתרים עצמם ממשיכים להיות מצוירים ברשת הקווים שלהם (base.js buildLines).
import { B, flood, plain } from '../tower/parts.js';

export function liteGeo(P, g) {
  const b = new B(g), white = flood('#F2F4F6', 0.34, 2806), side = flood('#DDE2E6', 0.2, 2806), under = plain('#AEB6BC');
  // העמוד: חתכים מלבניים לאורך השדרה (mast(h) → מרכז, חצי עומק לאורך u, חצי רוחב לאורך e)
  const [ux, uz] = P.u, [ex, ez] = P.e, hs = [P.base.y - 0.5, P.spine[1][2], (P.spine[1][2] + P.top) / 2, P.top];
  const ring = hs.map((h) => { const m = P.mast(h), q = (a, c) => [m.x + ux * m.hl * a + ex * m.hw * c, h, m.z + uz * m.hl * a + ez * m.hw * c]; return [q(1, 1), q(1, -1), q(-1, -1), q(-1, 1)]; });
  const face = (m, p, q, r, s, cx, cz) => { // פונה החוצה מהמרכז
    const ax = q[0] - p[0], az = q[2] - p[2], ay = r[1] - q[1], nx = -az * ay, nz = ax * ay, ox = (p[0] + q[0]) / 2 - cx, oz = (p[2] + q[2]) / 2 - cz;
    if (nx * ox + nz * oz >= 0) b.quad(m, p, q, r, s); else b.quad(m, q, p, s, r);
  };
  for (let i = 0; i + 1 < ring.length; i++) for (let k = 0; k < 4; k++) {
    const lo = ring[i], hi = ring[i + 1], j = (k + 1) % 4, cx = (lo[0][0] + lo[2][0]) / 2, cz = (lo[0][2] + lo[2][2]) / 2;
    face(k % 2 ? side : white, lo[k], lo[j], hi[j], hi[k], cx, cz);
  }
  // הסיפון: שתי דפנות, פני המסילה ובטן
  const K = P.C, N = 12;
  for (let i = 0; i < N; i++) {
    const s0 = K.s0 + ((K.s1 - K.s0) * i) / N, s1 = K.s0 + ((K.s1 - K.s0) * (i + 1)) / N, f = P.at(s0), h = P.at(s1);
    const W = (q, o, dy) => [q.x + q.nx * o, q.y + dy, q.z + q.nz * o], mx = (f.x + h.x) / 2, mz = (f.z + h.z) / 2;
    for (const o of [-4.8, 8.4]) face(white, W(f, o, -0.9), W(h, o, -0.9), W(h, o, 0.4), W(f, o, 0.4), mx, mz);
    const up = (m, p, q, r, s, dir) => { const ny = (r[2] - p[2]) * (s[0] - q[0]) - (r[0] - p[0]) * (s[2] - q[2]); if (ny * dir >= 0) b.quad(m, p, q, r, s); else b.quad(m, p, s, r, q); };
    up(plain('#A9ABAC'), W(f, -4.8, 0.05), W(h, -4.8, 0.05), W(h, 8.4, 0.05), W(f, 8.4, 0.05), 1);
    up(under, W(f, -4.8, -0.9), W(h, -4.8, -0.9), W(h, 8.4, -0.9), W(f, 8.4, -0.9), -1);
  }
}
