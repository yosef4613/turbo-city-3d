// הסמל הקטן של טורבו ממשולשים, לדמויות בלי טקסטורה (העובדים בחצר והמכונאים): טבעת פלדה, גלגל ענבר וברק. צורת הברק — shared/turbo_logo.js
import { BOLT_PTS } from '../../../shared/turbo_logo.js';
import { col } from '../geo.js';
import { K } from '../materials.js';

const P0 = [K.PLAIN, 0, 3, 0], Z = [0, 0], RINGS = [[1, '#15161a'], [0.9, '#d6d9de'], [0.74, '#e07f0a']];
/** על החזה או הגב: (x, y, z) המרכז, r הרדיוס, dir ‎-1 פונה קדימה (‎-z), ‎1 אחורה */
export function badge(g, x, y, z, r, dir = -1) {
  const N = [0, 0, dir], at = (a, b, k) => [x + dir * a * r, y + b * r, z + dir * k * 0.0025];
  const fan = (pts, k, c) => { for (let i = 1; i + 1 < pts.length; i++) { g.tri(at(...pts[0], k), at(...pts[i], k), at(...pts[i + 1], k), N, c, Z, Z, Z, P0); } };
  RINGS.forEach(([q, c], k) => fan(Array.from({ length: 10 }, (_, i) => [Math.cos(i * 0.62832) * q, Math.sin(i * 0.62832) * q]), k, col(c)));
  const b = BOLT_PTS.map(([a, c]) => [a * 0.95, c * 0.95]), w = col('#fff6c8');
  for (const t of [[5, 1, 0], [5, 4, 1], [4, 2, 1], [4, 3, 2]]) fan(t.map((i) => b[i]), 3, w);
}
