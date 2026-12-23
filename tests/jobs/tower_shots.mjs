#!/usr/bin/env node
// צילומי "מגדל הפיקוח" ל-docs/v2/r5-careers. שימוש: node tests/jobs/tower_shots.mjs [low|high] [--out dir] [--only landing,special,gate]
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { openGame, ROOT } from './career_helpers.mjs';

const argv = process.argv.slice(2), Q = argv[0] === 'high' ? 'high' : 'low';
const OUT = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : path.join(ROOT, 'docs/v2/r5-careers');
fs.mkdirSync(OUT, { recursive: true });
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : ['gate', 'landing', 'taxi', 'special'];
const G = await openGame(`?test&seed=3&tod=10&nomenu&quality=${Q}&rq=${Q}`, { width: 1280, height: 720 });
const { page, errors } = G;
page.on('console', (m) => { if (/^y /.test(m.text())) console.log(m.text()); });
await page.addScriptTag({ content: fs.readFileSync(path.join(ROOT, 'tests/jobs/tower_bot.js'), 'utf8') });
await page.evaluate(() => { const T = window.__TC3D; window.__jobs.prepare(); T.api('economy').unlock('jobs:tower'); T.api('player').exit(true); T.api('player').teleport(2250, 3390, Math.PI); T.step(300); });
const snap = async (name) => {
  await page.evaluate(() => { for (let i = 0; i < 4; i++) window.__TC3D.render(); }); await page.waitForTimeout(300);
  const png = path.join(OUT, `${name}_${Q}.png`), jpg = png.replace('.png', '.jpg');
  await page.screenshot({ path: png });
  spawnSync('convert', [png, '-quality', '82', jpg]); fs.unlinkSync(png);
  console.log(jpg, Math.round(fs.statSync(jpg).size / 1024) + 'KB', await page.evaluate(() => { const i = window.__TC3D.api('render').renderer().info.render; return JSON.stringify({ calls: i.calls, tris: i.triangles }); }));
};
for (const mode of only) {
  await page.evaluate(async (mode) => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), C = window.__career('tower');
    if (M.active()) { M.abort(); T.step(200); }
    window.__force('tower', mode === 'gate' ? 'landing' : mode); M.startJob('tower');
    for (let i = 0; i < 200 && M.active().intro; i++) T.step(10);
    P.teleport(2250, 3389, Math.PI); T.step(60);
    if (mode === 'gate') { T.step(300); console.log('y', JSON.stringify(P.position()), T.api('world').heightAt(2250, 3389), T.api('city').standLift(2250, 3389)); return; }
    P.teleport(2250, 3398.6, Math.PI); T.step(5);
    const until = { landing: 74, taxi: 26, special: 47 }[mode];
    for (let i = 0; i < until; i++) { window.__towerBot(C.debug(), 'good'); T.step(60); if (i % 10 === 0) await new Promise((q) => setTimeout(q, 0)); }
    const d = C.debug(), want = { landing: (q) => ['rollout', 'flare', 'taxi_in'].includes(q.p.phase), taxi: (q) => q.p.phase === 'pushback' || q.p.phase === 'taxi_out', special: (q) => q.tag === 'doctor' }[mode];
    d.st.sel = d.shift.active().find(want) || d.shift.active()[0];
    for (const it of d.shift.active()) if (it !== d.st.sel) it.hold = 6;
    T.step(140);
  }, mode);
  await snap('tower_' + mode);
}
console.log('שגיאות:', errors.length, errors.slice(0, 3));
await G.close();
