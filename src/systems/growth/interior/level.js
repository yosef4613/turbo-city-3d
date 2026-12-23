// סיום של רמת ציור אחת במוסך (r4-stall-doors) — חישוב טהור שרץ ב-Worker (core/interior_jobs.js, ‏garage.level):
// הרכבים ממוזגים לרשת, הרשת ממוינת (חפצים קודם), והאור נאפה למפה. kit.js רק אוסף את הנתונים ומרכיב את התוצאה.
// buildLevel({ geo: {p,n,c,f,q,count}, cars: [[type, color, o]…], bake: {rooms, walls, lamps, boxes, days, y0} }) → { geo, bake: {raw, ext, ceil} | null }
import { Geo } from '../../city/geo.js';
import { createBake, buildSorted } from '../../../shared/interior_surf.js';
import { addCar } from './cars.js';

export function buildLevel({ geo, cars, bake }) {
  const G = new Geo(16);
  if (geo.count) { G.p = geo.p; G.n = geo.n; G.c = geo.c; G.f = geo.f; G.q = geo.q; G.count = G.cap = geo.count; }
  for (const [type, color, o] of cars) addCar(G, type, color, o);
  return { geo: G.count ? buildSorted(G) : null, bake: bakeLevel(bake) };
}

// אפיית האור של רמה: תחום לפי החדרים (או הגאומטריה), מנורות, קירות, צללי מגע ואור יום
function bakeLevel(L) {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, hMax = 0;
  for (const r of L.rooms) { x0 = Math.min(x0, r[0]); z0 = Math.min(z0, r[1]); x1 = Math.max(x1, r[2]); z1 = Math.max(z1, r[3]); hMax = Math.max(hMax, r[4]); }
  for (const w of L.walls) { x0 = Math.min(x0, w[0], w[2]); z0 = Math.min(z0, w[1], w[3]); x1 = Math.max(x1, w[0], w[2]); z1 = Math.max(z1, w[1], w[3]); }
  for (const l of L.lamps) { x0 = Math.min(x0, l.x); z0 = Math.min(z0, l.z); x1 = Math.max(x1, l.x); z1 = Math.max(z1, l.z); }
  if (!(x1 > x0) || !(z1 > z0)) return null;
  const y0 = L.y0 || 0, B = createBake({ x0, z0, x1, z1, floors: [y0], cell: 0.13, max: 420 });
  const roomOf = (x, z) => { let b = null, s = 1e9; for (const r of L.rooms) if (x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]) { const a = (r[2] - r[0]) * (r[3] - r[1]); if (a < s) { s = a; b = r; } } return b; };
  for (const l of L.lamps) B.lamp(l.x, l.z, { w: l.w, d: l.d, h: l.y - y0, I: l.I, r: Math.min(l.r, 9), room: roomOf(l.x, l.z), shape: l.shape !== false });
  for (const w of L.walls) B.wall(w[0], w[1], w[2], w[3], { k: w[4] });
  for (const b of L.boxes) B.box(b[0], b[1], b[2], b[3], { yaw: b[4], k: b[5], soft: b[6] || 0.3 });
  for (const d of L.days) B.day(d[0], d[1], d[2], d[3], d[4], d[5], d[6]);
  return { raw: B.raw(), ext: [x0, z0, x1, z1], ceil: hMax || 3 };
}
