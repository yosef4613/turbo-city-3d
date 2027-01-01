// אזור התובלה וחניון המטוסים (189): בדיקת הפריסה בלי דפדפן. node tests/airport/ext_node.mjs
import { worldAt } from '../../tools/bake_world.mjs';
import { heightAt } from '../../src/shared/terrain.js';
import { railPath } from '../../src/shared/rail.js';
import { airportLayout, PLANE_INFO, filletPath, standOriginZ } from '../../src/systems/traffic/airport/layout.js';
import { airportLayout as cityLayout } from '../../src/systems/city/airport/layout.js';
import { CARGO, GA_STANDS, PARK, PARK_STANDS, ROADS, FENCE, parkPose, parkIn, parkPush, parkOut } from '../../src/shared/airfield_ext.js';

let bad = 0; const ok = (name, pass, info = '') => { if (!pass) bad++; console.log((pass ? '✔ ' : '✘ ') + name + (info !== '' ? ' — ' + info : '')); };
const w = worldAt('data'), L = airportLayout(w);
ok('שני העותקים של הפריסה זהים', JSON.stringify(L) === JSON.stringify(cityLayout(w)));
const cargo = L.stands.filter((s) => s.cargo), nose = cargo.filter((s) => s.load === 'nose');
ok('6–8 עמדות מטען, לפחות שתיים דרך האף', cargo.length >= 6 && cargo.length <= 8 && nose.length >= 2, `${cargo.length}, ${nose.length}`);
ok('40 עמדות חניון לפחות', PARK_STANDS.length >= 40, PARK_STANDS.length);

// התיבה של מטוס (הגדול מכל הסוגים של העמדה)
const big = (s) => { const I = s.types.length ? s.types.map((t) => PLANE_INFO[t]) : [{ span: s.w - 3, L: 20, noseZ: -3 }]; return { span: Math.max(...I.map((i) => i.span)), L: Math.max(...I.map((i) => i.L)) }; };
const boxOf = (s) => { const b = big(s), c = Math.cos(s.h || 0); return { x0: s.x - b.span / 2, x1: s.x + b.span / 2, z0: Math.min(s.zNose, s.zNose + c * b.L), z1: Math.max(s.zNose, s.zNose + c * b.L) }; };
const gap = (a, b) => Math.max(a.x0 - b.x1, b.x0 - a.x1, a.z0 - b.z1, b.z0 - a.z1);
const all = [...L.stands, ...GA_STANDS, ...PARK_STANDS].map((s) => ({ s, b: boxOf(s) })).filter((q) => q.s.cargo || q.s.ga || q.s.park || q.s.gate === 1);
let min = { d: 1e9 };
for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const d = gap(all[i].b, all[j].b), m = all[i].s.ga && all[j].s.ga ? 2.5 : all[i].s.id + all[j].s.id === 'K1K2' ? 3.5 : 5; /* K1, K2 — המרווח הקיים */ if (d - m < min.d) min = { d: d - m, t: `${all[i].s.id}–${all[j].s.id}: ${d.toFixed(1)} מ'` }; }
ok('מרווח בין מטוסים שכנים (5 מ\', קלים 2.5)', min.d >= 0, 'הקטן: ' + min.t);
// מבנים: האולם, המשרד, הטרמינל, והאחרים של העולם (חוץ משני ההאנגרים שהוחלפו)
const bb = (p) => ({ x0: Math.min(...p.map((q) => q[0])), x1: Math.max(...p.map((q) => q[0])), z0: Math.min(...p.map((q) => q[1])), z1: Math.max(...p.map((q) => q[1])) });
const H = CARGO.hall, blds = [...w.buildings.filter((b) => b.id !== H.bld && b.id !== CARGO.office.bld).map((b) => ({ id: b.id, ...bb(b.poly) })), { id: 'hall', ...H }, { id: 'office', ...bb(CARGO.office.poly) }];
const hit = []; for (const q of all) if (q.s.gate !== 1) for (const b of blds) if (gap(q.b, b) < 5) hit.push(q.s.id + '/' + b.id + ':' + gap(q.b, b).toFixed(1));
ok('כל מטוס 5 מ\' ויותר ממבנה', !hit.length, hit.join(' '));
// הציר של החניון: כנף של הגדול ביותר עוברת בין הזנבות
const half = 73.3 / 2, t = Math.min(...PARK_STANDS.map((s) => { const b = boxOf(s); return Math.min(Math.abs(b.z0 - PARK.lane), Math.abs(b.z1 - PARK.lane)); }));
ok('הענק עובר בציר החניון בין הזנבות', t >= half + 4, `${(t - half).toFixed(1)} מ' מקצה הכנף`);
ok('הזנבות של השורה הצפונית רחוקים מהמסלול', Math.min(...PARK_STANDS.map((s) => boxOf(s).z0)) - (L.runway.z + L.runway.w / 2) > 45);
// מסלולים: כל עמדה, כל סוג — מגיעים בדיוק לגלגל האף, בלי רדיוס שקורס
let pb = [];
for (const s of PARK_STANDS) for (const ty of s.types) {
  const I = PLANE_INFO[ty], tz = I.span > 66 ? L.taxi.zH + 3 : I.span > 50 ? L.taxi.zH : L.taxi.z, P = parkPose(s, I);
  const a = filletPath(parkIn(s, I, [1900, tz], tz), [0, 26, 26, 25, 0], 2), e = a[a.length - 1]; if (Math.hypot(e.x - P.nx, e.z - P.nz) > 0.1 || Math.abs(Math.sin(e.h - s.h)) > 0.02 || Math.cos(e.h - s.h) < 0) pb.push(s.id + ty + ' in');
  const b = filletPath(parkPush(s, I), 34, 1.5), f = b[b.length - 1]; if (Math.abs(f.z - PARK.lane) > 0.1 || Math.abs(f.h - 1.5 * Math.PI) > 0.02) pb.push(s.id + ty + ' push');
  const g = L.stands[2], c = filletPath(parkOut(s.x, g, standOriginZ(g, ty), tz), [0, 28, 28, 25, 0], 2); if (c[c.length - 1].h > 0.01 && c[c.length - 1].h < 6.27) pb.push(s.id + ty + ' out');
}
ok('כניסה, דחיפה ויציאה לכל עמדה ולכל סוג', !pb.length, pb.slice(0, 5).join(' '));
// הקרקע: ישרה בכל הריצוף החדש ובתוך הגדר
let lo = 9, hi = -9; for (let x = 900; x <= 2780; x += 11) for (let z = 3392; z <= 3932; z += 9) { const h = heightAt(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
ok('הקרקע ישרה, 3.0', hi - lo < 0.02, `${lo.toFixed(2)}–${hi.toFixed(2)}`);
// הדרכים: לא על מבנה, לא במים, והחצייה היחידה של המסילה — במחסום
const F = railPath(w.rail.freight), P2 = railPath(w.rail), rb = []; let crossN = 0;
for (const [r, hw] of [[ROADS.cargo.a, 8.1], [ROADS.cargo.b, 8.1], [ROADS.park.a, 8.1], [ROADS.park.b, 8.1], [ROADS.park.c, 8.1], [CARGO.drive, 4]]) for (const p of filletPath(r, 12, 3)) {
  for (const b of blds) if (p.x > b.x0 - hw && p.x < b.x1 + hw && p.z > b.z0 - hw && p.z < b.z1 + hw) rb.push(`בניין ${b.id} ב-${p.x | 0},${p.z | 0}`);
  if (heightAt(p.x, p.z) < 1.5) rb.push(`ים ${p.x | 0},${p.z | 0}`);
  const d = F.nearest(p.x, p.z).d; if (Math.hypot(p.x - ROADS.cross.x, p.z - ROADS.cross.z) < 16) { if (d < 1.6) crossN++; } else if (d < hw + 2.6 && r !== CARGO.drive) rb.push(`מסילה ${p.x | 0},${p.z | 0} (${d.toFixed(1)})`);
  if (r !== CARGO.drive) for (let i = 0; i + 1 < L.fence.length; i++) { const [a, c] = [L.fence[i], L.fence[i + 1]], dx = c[0] - a[0], dz = c[1] - a[1], t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (dx * dx + dz * dz))); if (Math.hypot(a[0] + dx * t - p.x, a[1] + dz * t - p.z) < 8.3) rb.push(`גדר ${p.x | 0},${p.z | 0}`); }
  if (P2.nearest(p.x, p.z).d < 9 && P2.at(P2.nearest(p.x, p.z).s).y < 8) rb.push(`קו הנוסעים ${p.x | 0},${p.z | 0}`);
}
ok('הדרכים פנויות, ומחסום אחד', !rb.length && crossN > 0, [...new Set(rb)].slice(0, 8).join(' · '));
console.log(bad ? `\n${bad} נפלו` : '\nהכול עבר'); process.exit(bad ? 1 : 0);
