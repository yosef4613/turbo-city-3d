#!/usr/bin/env node
// "G — דלג" בנסיעות הארוכות של הסיפור: m08.s1 (אל התחנה, ובחזרה למוסך) ו-m05.s7 (הנוסע לשדה התעופה).
// מוצע רק אחרי 12 שנ', לא קורה לבד, ואחרי G נשארים כ-650 מ' לנסוע, על הכביש, עם הנוסע או המטען. שימוש: node tests/missions/story_hop.mjs <dist>
import fs from 'node:fs';
import { open } from './probe_lib.mjs';
const h = await open(process.argv[2] || process.env.TC3D_DIST || 'dist'); let bad = 0;
await h.page.evaluate(fs.readFileSync(new URL('./solver.js', import.meta.url), 'utf8'));
for (const [id, from, phase, word] of [['m08', 0, 'go', 'דלג לתחנה'], ['m08', 0, 'drop', 'דלג לעיר'], ['m05', 7, 'drop', 'דלג לשדה התעופה']]) {
  const r = await h.ev(async ([id, from, phase]) => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), C = T.api('city'), a = () => M.active() || {}, D = () => { const p = P.position(), t = a().target; return t ? Math.round(Math.hypot(p.x - t.x, p.z - t.z)) : null; };
    if (M.active()) M.abort(); T.step(30); if (P.vehicle()) P.exit(true);
    const base = id === 'm05' ? [2400, 1840] : [1414, 2170], q = C.nearestRoad(base[0], base[1], 90), vid = V.spawn('sedan', { x: q.x, z: q.z, heading: q.heading }, { driver: 'none' }); T.step(5); P.teleport(q.x + 2, q.z, 0); P.enter(vid, true); T.step(5);
    M.start(id, { force: true, from }); T.step(60); const step = a().stepId;
    if (phase === 'drop') { const s = window.__solveMission(id, { noStart: true, onlyStep: step, untilStep: step, untilPhase: 'drop', maxTicks: 60 * 240 }); if (s && s.then) await s; }
    T.step(20); if (!P.vehicle()) { P.enter(a().needVid || vid, true); T.step(60); }
    const p0 = P.position(); T.step(60 * 14); const o = a().objective, p1 = P.position(), from0 = D();
    M.trigger('G'); T.step(90); const p = P.position(), road = C.nearestRoad(p.x, p.z, 60);
    return { step, phase: a().phase, stayed: Math.round(Math.hypot(p1.x - p0.x, p1.z - p0.z)), o, from: from0, to: D(), road: road ? Math.round(Math.hypot(road.x - p.x, road.z - p.z)) : null, car: !!P.vehicle(), rider: id === 'm05' ? (T.api('npc').list().map((n) => (T.api('npc').riding(n) || {}).phase).filter(Boolean).join()) : undefined, same: a().stepId === step };
  }, [id, from, phase]);
  const ok = r.o && r.o.includes('G — ' + word) && r.phase === phase && r.stayed < 60 && r.from > 900 && r.to > 250 && r.to < 700 && r.road < 8 && r.car && r.same && (id !== 'm05' || /in/.test(r.rider)); if (!ok) bad++;
  console.log(`${ok ? '✓' : '✗'} ${id} ${phase} — ${JSON.stringify(r)}`);
}
if (h.errors.length) { bad++; console.log('קונסול:', h.errors.slice(0, 3).join(' | ')); } await h.close(); process.exit(bad ? 1 : 0);
