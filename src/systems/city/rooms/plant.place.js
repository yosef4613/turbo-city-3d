// בית הזיקוק — מחסן 235, רחוב המנופים, בין המוסך לנמל. הלוגו מהמשחק הקודם (quarry/brands · plant). הפנים: plant.js
// מעל הגג: שלושה מגדלי זיקוק, צינורות ולפיד קטן, שרואים מהכביש (בתוך הגאומטריה של העיר, בלי קריאת ציור).
import { front } from './entrance_make.js';
import { col } from '../geo.js';
import { K } from '../materials.js';
export default (h) => {
  const p = front(h, {
    bid: 235, i: 0, logo: 'plant', world: h.world, sign: { text: 'בית הזיקוק', sub: 'חדר בקרה · מגדלים · מילוי מכליות', bg: '#0b1729', fg: '#f3d6ac', fg2: '#d66724', ac: '#d66724', w: 8.6, h: 1.7 },
    id: 'plant', name: 'בית הזיקוק', row: ['בקרה', 'מגדלים', 'מכלית'], icon: '🏭', bg: 'radial-gradient(ellipse at 50% 40%,#a8551c 0%,#3a2a2a 50%,#0b1729 100%)',
    hello: 'בית הזיקוק. בחדר הבקרה מחזיקים את החום, ובמפרץ ממלאים מכליות עד הקו. לא טיפה יותר.', door: { w: 4.6, view: 'depot', color: '#0b1729', accent: '#d66724' },
  });
  const b = (h.world.buildings || []).find((q) => q.id === 235);
  if (p && b && h.env.geo) {
    const d = p.doors[0], g = h.env.geo(d.wx, d.wz, 'walls'), y = h.H(d.x, d.z) + b.h - 1.6, W = (u, o) => [d.wx - d.nz * u - d.nx * o, d.wz + d.nx * u - d.nz * o], PL = [K.PLAIN, 0, 3, 0], LM = [K.LAMP, 0, 3, 0], st = col('#cfd6da'), or = col('#d66724'), dk = col('#4a545c');
    for (const [u, o, r, t] of [[-6, 9, 1.0, 13], [-2.4, 11, 0.75, 16.5], [1.2, 9.5, 1.15, 10.5]]) { const [x, z] = W(u, o); g.cyl(x, y, z, r, r, t, 12, st, PL); g.cyl(x, y + t, z, r, r * 0.25, r * 0.8, 12, st, PL); for (let k = 1; k < t / 3; k++) g.cyl(x, y + k * 3, z, r + 0.45, r + 0.45, 0.14, 12, k % 2 ? or : dk, PL); g.box(x, y + t + r * 0.8, z, 0.25, 0.25, 0.3, 0, col('#ff4a2a'), LM); }
    const P = (u, o, v) => { const [x, z] = W(u, o); return [x, y + v, z]; }, pipe = (a, c, w, q) => { const A = P(...a), B = P(...c); g.beam(A[0], A[1], A[2], B[0], B[1], B[2], w, q, PL); };
    pipe([-6, 9, 7], [-2.4, 11, 7], 0.28, or); pipe([-2.4, 11, 11], [1.2, 9.5, 8], 0.28, st); pipe([1.2, 9.5, 5], [6.5, 9.5, 5], 0.24, or); pipe([6.5, 9.5, 5], [6.5, 9.5, 0], 0.24, or);
    { const [x, z] = W(8.6, 11); g.cyl(x, y, z, 0.4, 0.26, 12, 8, dk, PL); g.cyl(x, y + 12, z, 0.3, 0.55, 0.5, 8, dk, PL); g.cyl(x, y + 12.4, z, 0.42, 0.03, 1.7, 7, col('#ffb04a'), LM); }
  }
  return p;
};
