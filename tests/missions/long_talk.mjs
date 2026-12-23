#!/usr/bin/env node
// שיחה פנים אל פנים ארוכה (מעל 90 שנ') נשמעת עד השורה האחרונה — rescue.js לא חותך שיחה שמתקדמת.
import { openGame } from './human/human.mjs';
const h = await openGame({ quiet: true, dist: process.env.TC3D_DIST });
const r = await h.ev(() => {
  const T = window.__TC3D, N = T.api('npc'), P = T.api('player'), p = P.position();
  P.exit(); window.__H.step(200);
  let lines = 0, end = null, seq = T.events(1)[0].seq;
  const text = 'זאת שורה ארוכה במיוחד של ראש העיר, שמדבר ומדבר על תולדות המגדלורים ולא עוצר לרגע, כי ככה הוא אוהב לדבר תמיד.';
  const c = N.converse('mayor', Array.from({ length: 20 }, (_, i) => ({ id: 'test.long.' + i, char: 'mayor', text })), { at: { x: p.x, z: p.z, heading: p.heading } });
  let t = 0;
  for (; t < 60 * 300 && !c.done; t += 30) { window.__H.step(30); for (const e of T.events(60)) if (e.seq > seq) { seq = e.seq; if (e.type === 'npc:line') lines++; if (e.type === 'npc:converse-end') end = e.payload; } }
  return { lines, end, sec: Math.round(t / 60), control: P.controlEnabled() };
});
const ok = r.lines === 20 && r.end && !r.end.cancelled && r.sec > 95 && r.control;
console.log(`${ok ? '✓' : '✗'} שיחה של ${r.sec} שנ׳: ${r.lines}/20 שורות, בוטלה=${r.end && r.end.cancelled}, השליטה חזרה=${r.control}`);
await h.close(); process.exit(ok ? 0 : 1);
