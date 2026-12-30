#!/usr/bin/env node
// (r5-story-drives) h2, h3: "G — דלג הביתה" בדרך הארוכה: מוצע אחרי 12 שנ', קופץ לכביש 650 מ' לפני הבית, והמשימה ממשיכה עם המטען.
// שימוש: node tests/missions/home_hop.mjs <dist>
import fs from 'node:fs';
import { open } from './probe_lib.mjs';
const SOLVER = fs.readFileSync(new URL('./solver.js', import.meta.url), 'utf8');
const h = await open(process.argv[2] || process.env.TC3D_DIST || 'dist'); let bad = 0;
await h.page.evaluate(SOLVER);
for (const id of ['h2', 'h3']) {
  const r = await h.ev((id) => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), C = T.api('city');
    if (M.active()) M.abort(); T.step(30); if (P.vehicle()) { P.exit(); T.step(90); } P.teleport(1420, 2176, 0); T.step(20);
    const q = C.nearestRoad(1414, 2170, 60), vid = V.spawn('minivan', { x: q.x, z: q.z, heading: q.heading }, { driver: 'none' }); T.step(5); P.enter(vid, true); T.step(60);
    window.__solveMission(id, { untilStep: id + '.s1', untilPhase: 'drop', maxTicks: 60 * 240 }); T.step(20);
    if (!P.vehicle()) { P.enter((M.active() || {}).needVid || vid, true); T.step(60); }
    { const g = C.nearestRoad(1414, 2170, 60); V.teleport(P.vehicle(), { x: g.x, z: g.z, heading: g.heading }); T.step(30); }
    const early = (M.active() || {}).objective; T.step(60 * 14); const o = (M.active() || {}).objective, p0 = P.position(); M.trigger('G'); T.step(90); const p = P.position(), t = { x: 3361.4, z: 803.4 };
    return { early, o, step: (M.active() || {}).stepId, phase: (M.active() || {}).phase, from: Math.round(Math.hypot(p0.x - t.x, p0.z - t.z)), to: Math.round(Math.hypot(p.x - t.x, p.z - t.z)), road: Math.round((() => { const r = C.nearestRoad(p.x, p.z, 60); return Math.hypot(r.x - p.x, r.z - p.z); })()), inCar: !!P.vehicle(), after: (M.active() || {}).objective };
  }, id);
  const ok = /דלג הביתה/.test(r.o || '') && r.from > 900 && r.to < 700 && r.road < 8 && r.inCar && r.step === id + '.s1'; if (!ok) bad++;
  console.log(`${ok ? '✓' : '✗'} ${id} — ${JSON.stringify(r)}`);
}
if (h.errors.length) console.log('קונסול:', h.errors.slice(0, 3).join(' | ')); await h.close(); process.exit(bad ? 1 : 0);
