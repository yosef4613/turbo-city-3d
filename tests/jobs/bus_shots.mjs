#!/usr/bin/env node
// צילומי "נהג אוטובוס" ל-docs/v2/r5-careers: עלייה בתחנה, ילדי תלמוד התורה, והעמסת מזוודות. שימוש: node tests/jobs/bus_shots.mjs [low|high] [--out dir] [--only line]
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { openGame, ROOT } from './career_helpers.mjs';

const argv = process.argv.slice(2), Q = argv[0] === 'high' ? 'high' : 'low';
const OUT = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : path.join(ROOT, 'docs/v2/r5-careers');
fs.mkdirSync(OUT, { recursive: true });
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : ['line', 'school', 'airport'];
const G = await openGame(`?test&seed=3&tod=9.5&nomenu&quality=${Q}&rq=${Q}`, { width: 1280, height: 720 });
const { page, errors } = G;
await page.evaluate(() => { const T = window.__TC3D; window.__jobs.prepare(); T.api('economy').unlock('jobs:bus'); T.api('missions').license.grant('LIC-05'); if (T.setTime) T.setTime(10); });
const snap = async (name) => {
  const png = path.join(OUT, `${name}_${Q}.png`), jpg = png.replace('.png', '.jpg');
  await page.screenshot({ path: png });
  spawnSync('convert', [png, '-quality', '82', jpg]); fs.unlinkSync(png);
  console.log(jpg, Math.round(fs.statSync(jpg).size / 1024) + 'KB');
};
for (const mode of only) {
  await page.evaluate(async (mode) => {
    const T = window.__TC3D, M = T.api('missions'), V = T.api('vehicles'), P = T.api('player'), H = window.__jobs, C = window.__career('bus'), dbg = C.debug;
    if (M.active()) { M.abort(); T.step(30); }
    window.__force('bus', mode); H.startJob('bus');
    for (let i = 0; i < 30; i++) { T.step(3); await new Promise((q) => setTimeout(q, 40)); }
    const run = async (i, until) => { for (let k = 0; k < 400 && dbg() && !(dbg().i === i && until(dbg())); k++) {
      const d = dbg(), a = M.active();
      if (d.phase === 'drive' && d.stop) { V.teleport(P.vehicle(), { x: d.dock.x, z: d.dock.z, heading: d.dock.heading }); T.step(25); if (dbg().docked && !(i === d.i && until(dbg()))) M.trigger('interact'); T.step(5); }
      else { if (/^F — (העמס|הורד)|F — סגור/.test(a.objective)) M.trigger('interact'); T.step(12); }
      if (k % 10 === 0) { T.render(); await new Promise((q) => setTimeout(q, 0)); }
    } };
    if (mode === 'line') { await run(1, (d) => d.phase === 'board' && d.waiting === 2); T.step(24); }
    else if (mode === 'school') await run(1, (d) => d.phase === 'board' && d.waiting === 2);
    else { await run(1, (d) => d.phase === 'board' && d.bags.includes('hold') && d.waiting === 0 && d.bags.filter((b) => b === 'curb').length === 2); M.trigger('interact'); T.step(20); }
    const d = dbg(), v = V.get(P.vehicle()), f = d.dock.f, r = d.dock.r;
    window.__cam = (fx, rx, y, lf, lr, ly, fov = 50) => { P.cameraCut({ x: v.x + f.x * fx + r.x * rx, y: v.y + y, z: v.z + f.z * fx + r.z * rx, lx: v.x + f.x * lf + r.x * lr, ly: v.y + ly, lz: v.z + f.z * lf + r.z * lr, duration: 60, then: 'hold', fov, hard: true }); T.step(1); for (let i = 0; i < 6; i++) T.render(); };
    if (mode === 'airport') window.__cam(-3.5, 6.2, 2.3, 2.2, 1.2, 0.9, 58); else if (mode === 'school') window.__cam(11, 3.6, 2.3, 3.5, 1.6, 1.1, 56); else window.__cam(12.5, 6.5, 2.7, 3.2, 1.6, 1.2);
    try { T.api('ui').closeBrief(); T.api('ui').closePhone && T.api('ui').closePhone(); } catch { /* */ }
    for (let i = 0; i < 4; i++) T.render();
  }, mode);
  await page.waitForTimeout(300);
  await snap('bus_' + mode);
  console.log(await page.evaluate(() => { const R = window.__TC3D.api('render'), i = R.renderer().info.render; return JSON.stringify({ calls: i.calls, tris: i.triangles }); }));
  if (argv.includes('--more')) { await page.evaluate(() => { const T = window.__TC3D; T.api('player').cameraCut(window.__curb || null); }); await page.evaluate(() => { window.__cam(-1, 7.5, 2.2, -1, 0, 1.6); }); await snap('x_bus_' + mode + '_side'); await page.evaluate(() => { const P = window.__TC3D.api('player'); P.cameraCut(null, { jump: true }); for (let i = 0; i < 10; i++) { window.__TC3D.step(2); window.__TC3D.render(); } }); await snap('x_bus_' + mode + '_chase'); }
}
console.log('שגיאות:', errors.length, errors.slice(0, 3));
await G.close();
