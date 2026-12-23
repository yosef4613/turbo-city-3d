#!/usr/bin/env node
// (r5-story-drives) m05.s8: הנוסע נשאר לעמוד במטה המשטרה — "רוץ אחריו" חייב להוביל אליו ליד הרכב בטרמינל. שימוש: node tests/missions/m05_forgot.mjs <dist>
import { open } from './probe_lib.mjs';
const h = await open(process.argv[2] || 'dist');
const r = await h.ev(() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), N = T.api('npc'), t = T.api('world').poi('airport_terminal');
  P.teleport(t.x, t.z, 0); T.step(60); M.start('m05', { force: true, from: 7 }); T.step(5); M.abort(); T.step(20); P.teleport(t.x, t.z, 0); T.step(60);
  N.spawn('rider_client', { x: 2388, z: 1865, heading: 0 });
  const ix = M.list ? 8 : 8; M.start('m05', { force: true, from: ix }); T.step(90);
  const a = M.active(), g = N.get('rider_client'), p = P.position();
  return { step: a && a.stepId, d: g ? Math.round(Math.hypot(g.x - p.x, g.z - p.z)) : null };
});
const ok = r.step === 'm05.s8' && r.d != null && r.d < 40; console.log(ok ? '✓' : '✗', 'הנוסע ליד הרכב', JSON.stringify(r)); await h.close(); process.exit(ok ? 0 : 1);
