#!/usr/bin/env node
// [r7-ch3, מסלול] ניתוח המסלולים של פרק 3 בלי דפדפן: לכל קטע — מסלול "כמו ה-GPS" (הקצר ביותר על רשת הכבישים),
// אורך, יחס לקו ישר, נקודות במים, לולאות (חזרה לאותה נקודה), גשרים, סוגי כביש; המרחק של כל יעד מהכביש
// (האם אפשר להגיע ברכב לרדיוס), נקודות ברגל — האם בתוך בניין; מסלולי הבריחה של m13 (fleePath עם סמטאות) לכל כיוון;
// והגיאומטריה של הגישה לרמפה של m14 (ישר? שיפוע?).
// שימוש: node tests/chapters/ch3/flow_routes.mjs [--json]
import { loadWorld, makeEnv, readJson } from '../../missions/world_node.mjs';
import { resolvePlace } from '../../../src/systems/missions/places.js';
import { polyLength } from '../../../src/systems/missions/roadnet.js';

const world = loadWorld();
const places = readJson('data/activities/places.json').places;
const env = makeEnv(world, places);
const net = env.net;
const ch3 = readJson('data/story/missions_ch3.json');
const stunts = readJson('data/activities/stunts.json').stunts;
const P = (spec, mode = 'road') => resolvePlace(spec, env, mode);
const R = (n) => Math.round(n);

// בניינים — רשת לחיפוש מהיר
const CELL = 50, bgrid = new Map();
for (const b of world.buildings) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const [x, z] of b.poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  for (let gx = Math.floor(x0 / CELL); gx <= Math.floor(x1 / CELL); gx++) for (let gz = Math.floor(z0 / CELL); gz <= Math.floor(z1 / CELL); gz++) {
    const k = gx * 1000 + gz; (bgrid.get(k) || bgrid.set(k, []).get(k)).push(b);
  }
}
const inPoly = (x, z, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
const buildingAt = (x, z) => (bgrid.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)) || []).find((b) => inPoly(x, z, b.poly)) || null;
const distBuilding = (x, z) => {
  let best = Infinity;
  for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) for (const b of bgrid.get((Math.floor(x / CELL) + gx) * 1000 + Math.floor(z / CELL) + gz) || []) {
    for (let i = 0, j = b.poly.length - 1; i < b.poly.length; j = i++) {
      const [ax, az] = b.poly[j], [bx, bz] = b.poly[i], dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1;
      let t = ((x - ax) * dx + (z - az) * dz) / L; t = Math.max(0, Math.min(1, t));
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
  }
  return best;
};
const district = (x, z) => (world.districts.find((d) => inPoly(x, z, d.poly)) || {}).id || '?';

// מסלול כמו ה-GPS (src/systems/ui/gps.js — A* על האורך בלבד, בלי עלות לפי סוג)
function gps(a, b) {
  const pts = net.route(a, b, { cost: (e, L) => L });
  return pts && pts.length ? pts.map((p) => (Array.isArray(p) ? p : [p.x, p.z])) : null;
}
function analyze(name, a, b, radius) {
  const pts = gps(a, b);
  if (!pts) return { name, error: 'אין מסלול' };
  const L = polyLength(pts), straight = Math.hypot(b.x - a.x, b.z - a.z);
  let wet = 0, inB = 0, loops = 0, bridges = 0;
  const cls = {};
  // דגימה כל 4 מ'
  const samp = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / 4));
    for (let k = 0; k < n; k++) samp.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  samp.push(pts[pts.length - 1]);
  for (const [x, z] of samp) {
    const q = net.nearest(x, z, { maxDist: 30 });
    if (q) { cls[q.cls] = (cls[q.cls] || 0) + 4; if (q.bridge) bridges += 4; }
    if (env.isWater(x, z) && !(q && q.bridge)) wet++;
    if (buildingAt(x, z)) inB++;
  }
  // לולאה: חוזרים לנקודה (פחות מ-6 מ') אחרי שנסענו 60 מ'+ ממנה
  let s = 0; const acc = [0];
  for (let i = 1; i < samp.length; i++) acc.push((s += Math.hypot(samp[i][0] - samp[i - 1][0], samp[i][1] - samp[i - 1][1])));
  for (let i = 0; i < samp.length; i += 5) for (let j = i + 1; j < samp.length; j += 3) if (acc[j] - acc[i] > 60 && Math.hypot(samp[j][0] - samp[i][0], samp[j][1] - samp[i][1]) < 6) { loops++; break; }
  // ברדיוס היעד — הכביש הקרוב ליעד
  const qEnd = net.nearest(b.x, b.z, { maxDist: 400 });
  const endGap = qEnd ? qEnd.dist : Infinity;
  return { name, from: [R(a.x), R(a.z)], to: [R(b.x), R(b.z)], len: R(L), straight: R(straight), ratio: +(L / Math.max(1, straight)).toFixed(2), wet: wet * 4, inBuilding: inB * 4, loops, bridges, cls, roadToTarget: +endGap.toFixed(1), radius, reachable: endGap <= (radius || 20) };
}

const poi = (id) => P(id);
const legs = [];
const M = Object.fromEntries(ch3.missions.map((m) => [m.id, m]));
const S = (mid, sid) => M[mid].steps.find((s) => s.id === sid);
const lookout = poi('hills_lookout'), garage = poi('garage_turbo'), archive = poi('archive');
legs.push(analyze('m11.s1 מהתצפית (סוף m10) → הארכיון', lookout, archive, 15));
legs.push(analyze('m11.s1 מהמוסך → הארכיון', garage, archive, 15));
const clock = P(S('m12', 'm12.s1').at), clue1 = P(S('m12', 'm12.s2').items[0], 'foot');
legs.push(analyze('m12.s1 ארכיון → מגדל השעון', archive, clock, 25));
const top = poi('hills_road_top'), marina = poi('marina'), clue2 = P(S('m12', 'm12.s6').items[0], 'foot');
legs.push(analyze('m12.s3 מגדל השעון → ראש הגבעה', clock, top, 40));
legs.push(analyze('m12.s4 ראש הגבעה → המרינה', top, marina, 25));
const otm = poi('old_town_market');
legs.push(analyze('m13 התחלה: המרינה → השוק', marina, otm, 20));
const rampAt = P(S('m14', 'm14.s1').at), land = P(S('m14', 'm14.s2').landAt), clue3 = P(S('m14', 'm14.s3').items[0], 'foot');
legs.push(analyze('m14.s1 העיר העתיקה → אתר הבנייה', otm, rampAt, 30));
legs.push(analyze('m15.s1 ראש הגבעה (הרמז) → המוסך', clue3, garage, 15));
// עם הרגל: הרמזים
const foot = [
  ['m12.s2 שושנת הרוח', clue1, clock],
  ['m12.s6 לוחית הברזל (המזח)', clue2, marina],
  ['m14.s3 השרטוט', clue3, land],
].map(([n, c, car]) => ({ name: n, at: [c.x, c.z], inBuilding: !!buildingAt(c.x, c.z), toWall: +distBuilding(c.x, c.z).toFixed(1), water: env.isWater(c.x, c.z), fromCarTarget: R(Math.hypot(c.x - car.x, c.z - car.z)), height: +env.heightAt(c.x, c.z).toFixed(1), district: district(c.x, c.z) }));
// יעדים: מרחק מהכביש, האם בתוך בניין
const targets = [['archive', archive, 15], ['clock', clock, 25], ['hills_road_top', top, 40], ['marina', marina, 25], ['old_town_market', otm, 20], ['m14 ramp-at', rampAt, 30], ['m14 landAt', land, 60], ['garage_turbo', garage, 15]].map(([n, p, r]) => {
  const q = net.nearest(p.x, p.z, { maxDist: 400 });
  return { name: n, at: [p.x, p.z], roadDist: q ? +q.dist.toFixed(1) : null, cls: q && q.cls, radius: r, ok: q && q.dist <= r - 2, inBuilding: !!buildingAt(p.x, p.z), district: district(p.x, p.z) };
});

// m13: מסלולי הבריחה (fleePath עם alleys) — לכל כיוון (8 זוויות), מה החלק של סמטאות וכמה בעיר העתיקה
const fleeFrom = P('old_town_market');
const flee = [];
for (let k = 0; k < 12; k++) {
  const a = (k / 12) * Math.PI * 2;
  const to = { x: Math.max(200, Math.min(3800, fleeFrom.x + Math.cos(a) * 1100)), z: Math.max(200, Math.min(3800, fleeFrom.z + Math.sin(a) * 1100)) };
  const cost = (e, L) => L * (e.cls === 'lane' ? 0.6 : e.cls === 'street' ? 0.85 : 1.4);
  const pts = net.route(fleeFrom, to, { cost });
  if (!pts || pts.length < 4) { flee.push({ deg: R((a * 180) / Math.PI), ok: false }); continue; }
  const pp = pts.map((p) => (Array.isArray(p) ? p : [p.x, p.z]));
  const cls = {}; let old = 0, wet = 0, n = 0, sharp = 0;
  for (let i = 1; i < pp.length; i++) {
    const [ax, az] = pp[i - 1], [bx, bz] = pp[i], d = Math.hypot(bx - ax, bz - az);
    const q = net.nearest((ax + bx) / 2, (az + bz) / 2, { maxDist: 20 });
    if (q) cls[q.cls] = R((cls[q.cls] || 0) + d);
    if (district((ax + bx) / 2, (az + bz) / 2) === 'oldtown') old += d;
    if (env.isWater((ax + bx) / 2, (az + bz) / 2) && !(q && q.bridge)) wet += d;
    n += d;
    if (i > 1) { const [cx, cz] = pp[i - 2]; const h1 = Math.atan2(ax - cx, -(az - cz)), h2 = Math.atan2(bx - ax, -(bz - az)); let dd = Math.abs(h2 - h1); if (dd > Math.PI) dd = 2 * Math.PI - dd; if (dd > 1.2 && d > 2) sharp++; }
  }
  flee.push({ deg: R((a * 180) / Math.PI), len: R(n), cls, oldtownPct: R((old / n) * 100), wet: R(wet), sharpTurns: sharp, end: pp[pp.length - 1].map(R) });
}

// m14: הגישה לרמפה — 400 מ' לפני הרמפה בכיוון ההפוך, האם יש כביש ישר, ושיפוע
const st = stunts.find((s) => s.mission === 'm14');
const ramp = st.ramp, fx = Math.sin(ramp.heading), fz = -Math.cos(ramp.heading);
const appr = [];
for (let d = -400; d <= 160; d += 20) {
  const x = ramp.x + fx * d, z = ramp.z + fz * d;
  const q = net.nearest(x, z, { maxDist: 60 });
  appr.push({ d, x: R(x), z: R(z), h: +env.heightAt(x, z).toFixed(1), road: q ? +q.dist.toFixed(1) : null, cls: q ? q.cls : null, heading: q ? +q.heading.toFixed(2) : null, bld: !!buildingAt(x, z), wall: +distBuilding(x, z).toFixed(0) });
}
const out = { legs, targets, foot, flee, ramp: { ...ramp, approach: st.approach, landing: st.landing, minSpeed: st.minSpeed, stepAt: [rampAt.x, rampAt.z], landAt: [land.x, land.z], profile: appr } };
if (process.argv.includes('--json')) console.log(JSON.stringify(out, null, 1));
else {
  console.log('== קטעי נסיעה (כמו ה-GPS) ==');
  for (const l of legs) console.log(`${l.name}: ${l.len} מ' (קו ישר ${l.straight}, יחס ${l.ratio}) · מים ${l.wet} · בבניין ${l.inBuilding} · לולאות ${l.loops} · גשרים ${l.bridges} · כביש→יעד ${l.roadToTarget} מ' (רדיוס ${l.radius}) ${l.reachable ? '✓' : '✗'} · ${JSON.stringify(l.cls)}`);
  console.log('== יעדים ==');
  for (const t of targets) console.log(`${t.name} ${t.at.map(R)} · כביש ${t.roadDist} מ' (${t.cls}) רדיוס ${t.radius} ${t.ok ? '✓' : '✗'}${t.inBuilding ? ' · בתוך בניין!' : ''} · ${t.district}`);
  console.log('== רמזים ברגל ==');
  for (const f of foot) console.log(`${f.name} ${f.at.map(R)} · בבניין ${f.inBuilding} · לקיר ${f.toWall} מ' · מים ${f.water} · מהיעד ברכב ${f.fromCarTarget} מ' · גובה ${f.height} · ${f.district}`);
  console.log('== m13 בריחה (alleys) ==');
  for (const f of flee) console.log(JSON.stringify(f));
  console.log('== m14 גישה לרמפה ==', JSON.stringify({ ramp, approach: st.approach, stepAt: out.ramp.stepAt, landAt: out.ramp.landAt }));
  for (const a of appr) console.log(`  ${String(a.d).padStart(5)} מ' (${a.x},${a.z}) גובה ${a.h} · כביש ${a.road} ${a.cls || ''} כיוון ${a.heading}${a.bld ? ' בניין!' : ''} קיר ${a.wall}`);
}
