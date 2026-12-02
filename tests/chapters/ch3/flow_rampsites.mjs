#!/usr/bin/env node
// [r7-ch3, מסלול] m14 — בדיקה במשחק של מקומות חלופיים לרמפה (מ-flow_rampsite.mjs): לכל מקום — מתחילים 400 מ' לפני
// הרמפה על הכביש, נוסעים במקלדת אמיתית (W + ניטרו בקטעים ישרים, האטה בפניות) לאורך המסלול של ה-GPS דרך הנקודה,
// ורושמים את המהירות המרבית ±8 מ' מהנקודה. בלי משימה — רק "אפשר להגיע ל-120?".
// שימוש: node tests/chapters/ch3/flow_rampsites.mjs [--no-build] [--car=oldpickup] [--sites=x,z,h;x,z,h]
import { build, openGame, installBot } from './flow_lib.mjs';
import { loadWorld } from '../../missions/world_node.mjs';
import { createRoadNet } from '../../../src/systems/missions/roadnet.js';

const argv = process.argv.slice(2);
const opt = (k, d) => { const a = argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
if (!argv.includes('--no-build')) build();
const CAR = opt('car', 'oldpickup');
const SITES = opt('sites', '3390.1,668.5,1.579;2984.5,752.1,3.593;3529.9,760.6,4.603;3440.6,670.1,4.854').split(';').map((s) => s.split(',').map(Number));
const net = createRoadNet(loadWorld().roads);
const route = (a, b) => (net.route(a, b, { cost: (e, L) => L }) || []).map((p) => (Array.isArray(p) ? p : [p.x, p.z]));
const { page, errors, close } = await openGame('?test&rstill&keys&nosave&tod=12', { w: 192, h: 108 });
await installBot(page);
for (const [x, z, h] of SITES) {
  const fx = Math.sin(h), fz = -Math.cos(h);
  // נקודת ההתחלה: 400 מ' אחורה (על הכביש הקרוב), והמסלול דרך הרמפה ו-80 מ' אחריה
  const s0 = net.nearest(x - fx * 400, z - fz * 400, { maxDist: 250 });
  const s1 = net.nearest(x + fx * 80, z + fz * 80, { maxDist: 60 });
  const pts = [...route({ x: s0.x, z: s0.z }, { x, z }), [x, z], ...route({ x, z }, { x: s1.x, z: s1.z })];
  const r = await page.evaluate(async ([car, pts, x, z]) => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles');
    const cur = P.vehicle();
    if (cur) { P.exit(); T.step(40); V.despawn(cur); }
    const h0 = Math.atan2(pts[1][0] - pts[0][0], -(pts[1][1] - pts[0][1]));
    const vid = V.spawn(car, { x: pts[0][0], z: pts[0][1], heading: h0 });
    T.step(2); P.teleport(pts[0][0] + 2, pts[0][1], h0); T.step(2); P.enter(vid); T.step(60);
    const out = await window.__bot.drive(pts, { speed: 60, race: true, boost: true, rec: true, ignoreStep: true, max: 60 * 60, noUnstuck: true });
    const near = out.speeds.filter((q) => Math.hypot(q[0] - x, q[1] - z) < 8);
    return { kmh: near.length ? Math.max(...near.map((q) => q[2])) : null, closest: Math.round(Math.min(...out.speeds.map((q) => Math.hypot(q[0] - x, q[1] - z)))), maxK: out.maxK, why: out.why, len: Math.round(out.total), prof: out.speeds.filter((q, i) => i % 8 === 0).map((q) => q.join(',')).join(' ') };
  }, [CAR, pts, x, z]);
  console.log(`${CAR} @ ${x},${z} (כיוון ${h}): ${r.kmh ?? '—'} קמ"ש ברמפה (הכי קרוב ${r.closest} מ'), שיא ${r.maxK}, מסלול ${r.len} מ' (${r.why})`);
  console.log('   ', r.prof);
}
console.log('קונסול:', errors.filter((e) => !/GL Driver|GPU stall/.test(e)).slice(0, 3).join(' | ') || 'אין');
await close();
