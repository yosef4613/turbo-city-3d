#!/usr/bin/env node
// תחילת משימה 1 אחרי הסרט: איפה יוסף, הטנדר של הסרט, הטנדר של המשימה והסמן — כמה טנדרים כחולים יש ליד הטרמינל?
import { start } from './lib.mjs';
const g = await start({ query: 'steps&seed=5', view: [1366, 625] });
await g.page.waitForFunction(() => { window.__TC3D.emit('opening:query'); return window.__TC3D.events(4).some((e) => e.type === 'opening:status'); }, null, { polling: 400 });
await g.ev(() => window.__TC3D.emit('opening:film', { slot: 'slot1' }));
await g.page.waitForTimeout(2500);
await g.ev(() => window.__TC3D.emit('opening:skip'));
await g.page.waitForTimeout(3000);
const dump = () => g.ev(() => { const T = window.__TC3D, V = T.api('vehicles'), p = T.api('player').position(); const a = T.api('missions').active();
  const near = (V.list ? V.list() : []).map((v) => (typeof v === 'object' ? v : V.get(v))).filter((v) => v && Math.hypot(v.x - p.x, v.z - p.z) < 130).map((v) => [v.id ?? v.vid, v.type, v.x.toFixed(0), v.z.toFixed(0), v.color, Math.hypot(v.x - p.x, v.z - p.z).toFixed(0)]);
  return { p: [p.x, p.z, p.heading], a: a && { t: a.target, need: a.need, needVid: a.needVid, obj: a.objective }, near, tod: T.state().tod }; });
await g.step(60); console.log(JSON.stringify(await dump())); await g.shot('m01_a');
await g.end();
