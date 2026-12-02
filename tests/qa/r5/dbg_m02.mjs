import { open } from './lib.mjs';
const g = await open('?test&rstill&nosave&tod=12', { w: 320, h: 180 });
const r = await g.page.evaluate(() => { const T = window.__TC3D, M = T.api('missions'); M.start('m02', { force: true }); T.step(60); const a = M.active(); const V = T.api('vehicles'); return { a, near: a.target ? V.list().filter((v) => Math.hypot(v.x - a.target.x, v.z - a.target.z) < 30).map((v) => v.id + ':' + v.type + ':' + v.driver) : null, pv: T.api('player').vehicle() }; });
console.log(JSON.stringify(r, null, 1).slice(0, 1500));
await g.close();
