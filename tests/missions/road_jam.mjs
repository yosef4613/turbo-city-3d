#!/usr/bin/env node
// (r5-story-drives) פקק באמצע נסיעה של משימה: השחקן עומד — התנועה מידלדלת, ומישהו מדבר ולא שתיקה; בסוף השלב התנועה חוזרת.
// שימוש: node tests/missions/road_jam.mjs <dist>
import { open } from './probe_lib.mjs';
const h = await open(process.argv[2] || process.env.TC3D_DIST || 'dist');
const r = await h.ev(() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), C = T.api('city'), TR = T.api('traffic'), out = { ease: [], said: [] };
  const U = T.api('ui'), sub0 = U.subtitle; let heard = []; U.subtitle = (who, t, ...z) => { if (t) heard.push(t); return sub0.call(U, who, t, ...z); };
  const real = TR.ease; TR.ease = (k) => { out.ease.push(k); return real(k); };
  if (P.vehicle()) { P.exit(); T.step(90); }
  const g = T.api('world').poi('garage_turbo'); P.teleport(g.x + 10, g.z, 0); T.step(20);
  M.start('g2', { force: true, from: 6 }); T.step(30);
  const q = C.nearestRoad(1160, 2262, 60); P.teleport(q.x + 3, q.z, 0); T.step(10);
  const vid = V.spawn('sedan', { x: q.x, z: q.z, heading: q.heading }, { driver: 'none' }); T.step(5); P.enter(vid, true); T.step(90);
  out.step = M.active() && M.active().stepId; out.need = M.active() && M.active().need;
  let gap = 0; out.gap = 0;
  for (let i = 0; i < 480; i++) { T.step(15); const v = V.get(vid); if (Math.hypot(v.x - q.x, v.z - q.z) > 4) V.teleport(vid, { x: q.x, z: q.z, heading: q.heading });
for (const e of T.events(40)) if (e.type === 'audio:voice-start' && e.payload && e.payload.text && !out.said.some((x) => x[1] === e.payload.text.slice(0, 60))) heard.push(e.payload.text);
    if (heard.length) { for (const t of heard) out.said.push([Math.round(i / 4), t.slice(0, 60)]); heard = []; gap = 0; } else { gap += .25; out.gap = Math.max(out.gap, gap); } }
  M.abort(); T.step(30); out.end = out.ease[out.ease.length - 1]; return out;
});
const ok = (n, c, i) => { console.log(`${c ? '✓' : '✗'} ${n} — ${JSON.stringify(i)}`); return c; };
const a = ok('עומדים בפקק: יש שיחה, והשקט לא עובר 60 שנ׳', r.said.length >= 3 && r.gap <= 60, { step: r.step, need: r.need, gap: r.gap, said: r.said });
const b = ok('התנועה מידלדלת בפקק וחוזרת בסוף השלב', r.ease[0] < 1 && r.end === 1, r.ease);
if (h.errors.length) console.log('קונסול:', h.errors.slice(0, 3).join(' | '));
await h.close(); process.exit(a && b ? 0 : 1);
