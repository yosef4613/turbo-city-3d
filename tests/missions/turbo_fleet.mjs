#!/usr/bin/env node
// (r5-story-drives) כלי של צי טורבו במשימות: הגרר והאמבולנס של טורבו נחשבים גרר ואמבולנס (engine.js, sameType),
// ומשאית השיירה (g4) שנפלה למים חוזרת לכביש במקום להיכשל (ch7_fleet.js, dryOut). שימוש: node tests/missions/turbo_fleet.mjs <dist>
import { open } from './probe_lib.mjs';
const h = await open(process.argv[2] || process.env.TC3D_DIST || 'dist');
const r = await h.ev(() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), out = {};
  const g = T.api('world').poi('garage_turbo');
  if (P.vehicle()) { P.exit(); T.step(90); }
  P.teleport(2300, 1158, 0); T.step(20); M.start('m04', { force: true, from: 1 }); T.step(20);
  const before = M.active() && M.active().need;
  const p = P.position(), vid = V.spawn('turbo_tow', { x: p.x + 4, z: p.z, heading: 0 }, { driver: 'none' }); T.step(5); P.enter(vid, true); T.step(60);
  out.tow = { before, need: M.active() && M.active().need, type: V.get(P.vehicle()).type }; P.exit(); T.step(60); M.abort(); T.step(30); const f0 = T.events(300).filter((e) => e.type === 'mission:failed').length;
  P.teleport(g.x + 10, g.z, 0); T.step(20); M.start('g4', { force: true, from: 3 }); T.step(60);
  const t = M.active().target, tr = V.nearest(t.x, t.z, 6); P.enter(tr, true); T.step(200);
  V.teleport(tr, { x: 1118, z: 2278, heading: 3 }); T.step(20); const fell = !!V.telemetry(tr).inWater || V.telemetry(tr).kmh; let wet = 0;
  for (let i = 0; i < 40; i++) { T.step(15); if (V.telemetry(tr).inWater) wet += .25; }
  const v = V.get(tr), a = M.active(); out.water = { fell, wet, inWater: !!V.telemetry(tr).inWater, dmg: v.damage, active: a && a.stepId, inTruck: P.vehicle() === tr, x: Math.round(v.x), z: Math.round(v.z), fails: T.events(300).filter((e) => e.type === 'mission:failed').length - f0 };
  return out;
});
const ok = (n, c, i) => { console.log(`${c ? '✓' : '✗'} ${n} — ${JSON.stringify(i)}`); return c; };
const a = ok('הגרר של טורבו נחשב גרר ב-m04', r.tow.need !== 'role' && r.tow.type === 'turbo_tow', r.tow);
const b = ok('g4: משאית במים חוזרת לכביש, והמשימה ממשיכה', !r.water.inWater && r.water.active === 'g4.s4' && !r.water.fails && r.water.wet > 0, r.water);
if (h.errors.length) console.log('קונסול:', h.errors.slice(0, 3).join(' | '));
await h.close(); process.exit(a && b ? 0 : 1);
