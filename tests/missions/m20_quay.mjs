#!/usr/bin/env node
// (r5-story-drives) m20: מי שנוסע עם הרכב עד קצה הרציף ונופל למים לא נכשל — הוא עומד ברגל ביבשה, והמשימה ממשיכה אל הסירה.
// שימוש: node tests/missions/m20_quay.mjs <dist>
import { open } from './probe_lib.mjs';
const h = await open(process.argv[2] || process.env.TC3D_DIST || 'dist');
const r = await h.ev(() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
  if (P.vehicle()) { P.exit(); T.step(90); }
  P.teleport(980, 1236, 0); T.step(20); M.start('m20', { force: true, cut: true }); T.step(30);
  const vid = V.spawn('sedan', { x: 981, z: 1233, heading: 0 }, { driver: 'none' }); T.step(5); P.enter(vid, true); T.step(60);
  V.teleport(vid, { x: 918, z: 1208, heading: 4.7 }); let wet = 0;
  for (let i = 0; i < 60; i++) { T.step(15); const t = V.telemetry(vid); if (t && t.inWater) wet += .25; }
  const p = P.position(), a = M.active();
  return { wet, step: a && a.stepId, obj: a && a.objective, inCar: P.vehicle(), p: [Math.round(p.x), Math.round(p.z), +(p.y || 0).toFixed(1)], fails: T.events(400).filter((e) => e.type === 'mission:failed').length };
});
const ok = r.wet > 0 && !r.fails && r.step === 'm20.s0' && !r.inCar;
console.log(`${ok ? '✓' : '✗'} m20: רכב שנפל מהרציף לא מכשיל — ${JSON.stringify(r)}`);
if (h.errors.length) console.log('קונסול:', h.errors.slice(0, 3).join(' | '));
await h.close(); process.exit(ok ? 0 : 1);
