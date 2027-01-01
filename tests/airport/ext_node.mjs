// אזור התובלה וחניון המטוסים (189): בדיקת הפריסה בלי דפדפן. node tests/airport/ext_node.mjs
import { worldAt } from '../../tools/bake_world.mjs';
import { heightAt } from '../../src/shared/terrain.js';
import { railPath } from '../../src/shared/rail.js';
import { airportLayout, PLANE_INFO, filletPath, standOriginZ } from '../../src/systems/traffic/airport/layout.js';
import { airportLayout as cityLayout } from '../../src/systems/city/airport/layout.js';
import { CARGO, GA, GSE, MAINT, MAINT_STANDS, RING, PARK, PARK_STANDS, ROADS, FENCE, parkPose, parkIn, parkPush, parkOut } from '../../src/shared/airfield_ext.js';

let bad = 0; const ok = (name, pass, info = '') => { if (!pass) bad++; console.log((pass ? '✔ ' : '✘ ') + name + (info !== '' ? ' — ' + info : '')); };
const w = worldAt('data'), L = airportLayout(w);
ok('שני העותקים של הפריסה זהים', JSON.stringify(L) === JSON.stringify(cityLayout(w)));
const cargo = L.stands.filter((s) => s.cargo), nose = cargo.filter((s) => s.load === 'nose');
ok('5 עמדות מטען, שתיים דרך האף', cargo.length === 5 && nose.length === 2, `${cargo.length}, ${nose.length}`);
ok('40 עמדות חניון לפחות', PARK_STANDS.length >= 40, PARK_STANDS.length);
ok('6 מרוחקות, 10 פרטיים, 4 האנגרים, 5 מגרשי כלים', L.remote.length === 6 && L.ga.stands.length === 10 && L.maint.stands.length === 4 && L.gse.length === 5 && L.remote.every((s) => L.stands.includes(s)));

// התיבה של מטוס (הגדול מכל הסוגים של העמדה)
const big = (s) => { const I = s.ga ? [s.back ? { span: 11, L: 8.3 } : { span: 20.3, L: 21 }] : s.types.map((t) => PLANE_INFO[t]); return { span: Math.max(...I.map((i) => i.span)), L: Math.max(...I.map((i) => i.L)) }; };
const boxOf = (s) => { const b = big(s), c = Math.cos(s.h || 0); return { x0: s.x - b.span / 2, x1: s.x + b.span / 2, z0: Math.min(s.zNose, s.zNose + c * b.L), z1: Math.max(s.zNose, s.zNose + c * b.L) }; };
const gap = (a, b) => Math.max(a.x0 - b.x1, b.x0 - a.x1, a.z0 - b.z1, b.z0 - a.z1);
const all = [...L.stands, ...GA.stands, ...PARK_STANDS].map((s) => ({ s, b: boxOf(s) })).filter((q) => q.s.cargo || q.s.remote || q.s.ga || q.s.park || q.s.gate === 1);
let min = { d: 1e9 };
for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const d = gap(all[i].b, all[j].b), m = all[i].s.ga && all[j].s.ga ? 2.2 : all[i].s.id + all[j].s.id === 'K1K2' ? 3.5 : 5; /* K1, K2 — המרווח הקיים */ if (d - m < min.d) min = { d: d - m, t: `${all[i].s.id}–${all[j].s.id}: ${d.toFixed(1)} מ'` }; }
ok('מרווח בין מטוסים שכנים (5 מ\', קלים 2.2)', min.d >= 0, 'הקטן: ' + min.t);
// מבנים: האולם, המשרד, הטרמינל, והאחרים של העולם (חוץ משני ההאנגרים שהוחלפו)
const bb = (p) => ({ x0: Math.min(...p.map((q) => q[0])), x1: Math.max(...p.map((q) => q[0])), z0: Math.min(...p.map((q) => q[1])), z1: Math.max(...p.map((q) => q[1])) });
const H = CARGO.hall, blds = [...w.buildings.filter((b) => b.id !== H.bld && b.id !== CARGO.office.bld).map((b) => ({ id: b.id, ...bb(b.poly) })), { id: 'hall', ...H }, { id: 'office', ...bb(CARGO.office.poly) }, ...MAINT.hangars, { id: 'store', ...MAINT.store }];
const hit = []; for (const q of all) if (q.s.gate !== 1 && q.s.id[0] !== 'R') for (const b of blds) if (gap(q.b, b) < 5) hit.push(q.s.id + '/' + b.id + ':' + gap(q.b, b).toFixed(1));
ok('כל מטוס 5 מ\' ויותר ממבנה', !hit.length, hit.join(' '));
// הציר של החניון: כנף של הגדול ביותר עוברת בין הזנבות
const half = 73.3 / 2, t = Math.min(...PARK_STANDS.map((s) => { const b = boxOf(s); return Math.min(Math.abs(b.z0 - PARK.lane), Math.abs(b.z1 - PARK.lane)); }));
ok('הענק עובר בציר החניון בין הזנבות', t >= half + 4, `${(t - half).toFixed(1)} מ' מקצה הכנף`);
ok('הזנבות של השורה הצפונית רחוקים מהמסלול', Math.min(...PARK_STANDS.map((s) => boxOf(s).z0)) - (L.runway.z + L.runway.w / 2) > 45);
// מסלולים: כל עמדה, כל סוג — מגיעים בדיוק לגלגל האף, בלי רדיוס שקורס
let pb = [], run = 0, west = 1e9; const RW = L.runway, onRun = (q, I) => { if (q.x > RW.x0 - 15 && q.x < RW.x1 + 15 && Math.abs(q.z - RW.z) < RW.w / 2 + 20) run++; west = Math.min(west, q.x - I.span / 2 - FENCE.x0, L.field.x1 - q.x - I.span / 2); };
for (const s of [...PARK_STANDS, ...MAINT_STANDS]) for (const ty of s.types) {
  const I = PLANE_INFO[ty], tz = I.span > 66 ? L.taxi.zH + 3 : I.span > 50 ? L.taxi.zH : L.taxi.z, P = parkPose(s, I);
  const a = filletPath(parkIn(s, I, [1900, tz], tz), [0, 30, 30, 25, 0], 2), e = a[a.length - 1]; if (Math.hypot(e.x - P.nx, e.z - P.nz) > 0.1 || Math.abs(Math.sin(e.h - s.h)) > 0.02 || Math.cos(e.h - s.h) < 0) pb.push(s.id + ty + ' in');
  const b = filletPath(parkPush(s, I), 34, 1.5), f = b[b.length - 1]; if (Math.abs(f.z - PARK.lane) > 0.1 || Math.abs(f.h - 1.5 * Math.PI) > 0.02) pb.push(s.id + ty + ' push');
  for (const q of [...a, ...b]) onRun(q, I);
  const g = L.stands[2], c = filletPath(parkOut(s.x, g, standOriginZ(g, ty), tz), [0, 30, 30, 25, 0], 2); if (c[c.length - 1].h > 0.01 && c[c.length - 1].h < 6.27) pb.push(s.id + ty + ' out'); for (const q of c) onRun(q, I);
}
ok('כניסה, דחיפה ויציאה לכל עמדה ולכל סוג', !pb.length, pb.slice(0, 5).join(' '));
ok('אף מסלול לא חוצה את מסלול ההמראה', !run, run); ok('בקצוות: כנף הענק רחוקה מהגדר', west >= 5, west.toFixed(1) + ' מ\'');
const mb = []; for (const s of MAINT_STANDS) for (const ty of s.types) { const I = PLANE_INFO[ty], h = MAINT.hangars.find((q) => q.id === s.id); if (I.span + 5 > s.w || h.z1 - 4 - I.L < h.z0 - 0.5 || I.H + 2 > h.h) mb.push(s.id + ty); } ok('המטוסים נכנסים להאנגרים שלהם', !mb.length, mb.join(' '));
const gs = L.gse.flatMap((g) => g.rows.flatMap((r) => r.slots.map((q) => ({ g, k: r.kind, ...q })))), gb = gs.filter((q) => q.x < q.g.x0 + 1 || q.x > q.g.x1 - 1 || q.z < q.g.z0 || q.z > q.g.z1 || all.some((a) => a.s.id !== 'K2' && gap(a.b, { x0: q.x - 1.3, x1: q.x + 1.3, z0: q.z - 4, z1: q.z + 4 }) < 1)); ok('מגרשי הכלים: בתוך השטח ולא מתחת למטוס', !gb.length, `${gs.length} מקומות ${gb.slice(0, 5).map((q) => q.g.id + q.k + q.x).join(' ')}`);
// הקרקע: ישרה בכל הריצוף החדש ובתוך הגדר
let lo = 9, hi = -9; for (let x = 872; x <= 2788; x += 11) for (let z = 3452; z <= 3932; z += 9) { const h = heightAt(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
ok('הקרקע ישרה, 3.0', hi - lo < 0.02, `${lo.toFixed(2)}–${hi.toFixed(2)}`);
// הדרכים: לא על מבנה, לא במים, והחצייה היחידה של המסילה — במחסום
const F = railPath(w.rail.freight), P2 = railPath(w.rail), rb = []; let crossN = 0;
for (const [r, hw] of [[ROADS.cargo.a, 8.1], [ROADS.cargo.b, 8.1], [ROADS.cargo.c, 8.1], [ROADS.park.a, 8.1], [ROADS.park.b, 8.1], [CARGO.drive, 4]]) for (const p of filletPath(r, 12, 3)) {
  for (const b of blds) if (p.x > b.x0 - hw && p.x < b.x1 + hw && p.z > b.z0 - hw && p.z < b.z1 + hw) rb.push(`בניין ${b.id} ב-${p.x | 0},${p.z | 0}`);
  if (heightAt(p.x, p.z) < 1.5) rb.push(`ים ${p.x | 0},${p.z | 0}`);
  const d = F.nearest(p.x, p.z).d; if (Math.hypot(p.x - ROADS.cross.x, p.z - ROADS.cross.z) < 16) { if (d < 1.6) crossN++; } else if (d < hw + 2.6 && r !== CARGO.drive) rb.push(`מסילה ${p.x | 0},${p.z | 0} (${d.toFixed(1)})`);
  if (r !== CARGO.drive) for (let i = 0; i + 1 < L.fence.length; i++) { const [a, c] = [L.fence[i], L.fence[i + 1]], dx = c[0] - a[0], dz = c[1] - a[1], t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (dx * dx + dz * dz))); if (Math.hypot(a[0] + dx * t - p.x, a[1] + dz * t - p.z) < 8.3) rb.push(`גדר ${p.x | 0},${p.z | 0}`); }
  if (P2.nearest(p.x, p.z).d < 9 && P2.at(P2.nearest(p.x, p.z).s).y < 8) rb.push(`קו הנוסעים ${p.x | 0},${p.z | 0}`);
}
ok('הדרכים פנויות, ומחסום אחד', !rb.length && crossN > 0, [...new Set(rb)].slice(0, 8).join(' · '));
console.log(bad ? `\n${bad} נפלו` : '\nהכול עבר'); process.exit(bad ? 1 : 0);
