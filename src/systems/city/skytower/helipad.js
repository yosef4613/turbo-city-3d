// מנחת המסוקים של מגדל הרקיע (r5-fly): דיסק תלוי בצפון המגדל עם מעבר, קורות תמיכה, סימון H ואורות. המקום — skytower/layout.js
// (אותו מקום גם למנחתים של הטיסה וגם למרפסת שהולכים עליה: rooms/skytower_pad.deck.js)
import { col } from '../geo.js';
import { K } from '../materials.js';
import { SKYPAD, skypadY } from './layout.js';

/** הסימון של מנחת על משטח: טבעת, H ונקודות אור. up — מעל המשטח */
export function padMarks(g, x, y, z, r, heading, { ring = '#F5F6F2', letter = '#F5B700', lamp = '#8CFFC0' } = {}) {
  const P = [K.PLAIN, 0, 3, 0], N = 32, w = col(ring), h = col(letter), s = Math.sin(heading), c = Math.cos(heading);
  const q = (a, b, d, e, cc) => { const ux = d[0] - a[0], uz = d[1] - a[1], wx = e[0] - b[0], wz = e[1] - b[1], Y = (p) => [p[0], y, p[1]]; if (uz * wx - ux * wz >= 0) g.quadAuto(Y(a), Y(b), Y(d), Y(e), cc, P); else g.quadAuto(Y(a), Y(e), Y(d), Y(b), cc, P); };
  const at = (a, R) => [x + Math.sin(a) * R, z - Math.cos(a) * R], L = (u, v) => [x + u * c - v * s, z + u * s + v * c];
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2; q(at(a, r * 0.8), at(b, r * 0.8), at(b, r * 0.73), at(a, r * 0.73), w); }
  const k = r * 0.32, t = r * 0.06;
  for (const e of [-1, 1]) q(L(e * k * 0.62 - t, -k), L(e * k * 0.62 + t, -k), L(e * k * 0.62 + t, k), L(e * k * 0.62 - t, k), h);
  q(L(-k * 0.62, -t), L(k * 0.62, -t), L(k * 0.62, t), L(-k * 0.62, t), h);
  for (let i = 0; i < 12; i++) { const p = at((i / 12) * Math.PI * 2, r * 0.93); g.box(p[0], y - 0.02, p[1], 0.24, 0.24, 0.12, 0, col(lamp), [K.LAMP, 0, 3, 0]); }
}

export function buildSkyHelipad(g, H) {
  const { x, z, r, dir, wall } = SKYPAD, y = skypadY(H), P = [K.PLAIN, 0, 3, 0], w = col('#E9EDEF'), dark = col('#3C464E'), steel = col('#C3CBD0');
  // הדיסק: שפה בהירה, משטח כהה, ותחתית מתחדדת
  g.cyl(x, y - 0.9, z, r - 1.2, r, 0.88, 32, w, P, { topCol: dark, topPar: [K.ROOF, 0, 3, 0], bottom: true });
  g.cyl(x, y - 2.2, z, 3.2, r - 1.6, 1.3, 24, steel, P, { noTop: true, bottom: true });
  g.cyl(x, y - 0.5, z, r + 0.06, r + 0.06, 0.16, 32, col('#D2E4FF'), [K.LAMP, 0, 3, 0], { noTop: true });
  padMarks(g, x, y + 0.03, z, r, SKYPAD.heading);
  // המעבר אל המגדל
  const D = Math.hypot(x - wall.x, z - wall.z), mid = (D - r + 1.4) / 2 - 0.5, L = D - r + 2.6, yaw = Math.atan2(dir.x, -dir.z), cx = wall.x + dir.x * mid, cz = wall.z + dir.z * mid;
  g.box(cx, y - 0.42, cz, 3.4, L, 0.4, -yaw, w, P, { bottom: true, topCol: dark, topPar: [K.ROOF, 0, 3, 0] });
  const at = (s, t, yy) => [wall.x + dir.x * s - dir.z * t, yy, wall.z + dir.z * s + dir.x * t];
  for (const t of [-1.65, 1.65]) {
    const a = at(-0.4, t, y + 1.05), b = at(D - r + 0.6, t, y + 1.05); g.beam(...a, ...b, 0.08, w, P);
    for (let s = 0.2; s < D - r + 0.6; s += 1.6) { const p = at(s, t, y); g.beam(p[0], y, p[2], p[0], y + 1.05, p[2], 0.05, steel, P); }
    // קורות אלכסון מהמגדל אל תחתית הדיסק
    const c0 = at(-0.6, t * 3.4, y - 15), c1 = at(D - 1.5, t * 2.6, y - 1.7); g.beam(...c0, ...c1, 0.55, w, P);
  }
  // הדלת במגדל
  const d = at(-0.05, 0, y); g.box(d[0], y, d[2], 2.6, 0.5, 2.6, -yaw, w, P); const e = at(0.25, 0, y); g.box(e[0], y, e[2], 1.8, 0.12, 2.2, -yaw, col('#1E8C96'), P); const l = at(0.3, 0, y); g.box(l[0], y + 2.3, l[2], 1.8, 0.1, 0.22, -yaw, col('#FFE6A6'), [K.LAMP, 0, 3, 0]);
}
