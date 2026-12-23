#!/usr/bin/env node
// r4-gfx-inside2 — צילומי המתחם של טורבו מבחוץ לפי שלב, תמיד מאותן מצלמות (להשוואה לפני ואחרי), עם קריאות ציור ומשולשים וזמן הבנייה.
// שימוש: node tests/inside2/compound_shots.mjs --dist <בנייה> --out <תיקייה> [--stages 2,3,4,5] [--tod 12|21] [--q low] [--view gate] [--cam "x,y,z,lx,ly,lz,fov;…"]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const DIST = path.resolve(arg('dist', 'dist')), OUT = path.resolve(arg('out', 'shots-out')), Q = arg('q', 'low'), TOD = +arg('tod', 12);
const stages = arg('stages', '2,3,4,5').split(',').map(Number), only = arg('view', '');
fs.mkdirSync(OUT, { recursive: true });
// [שם, עין x,y,z, מבט x,y,z, fov] — y מוחלט; במצלמות עם rel — y מעל הקרקע שמתחת
const LOT = [
  ['air', 1700, 32, 2928, 1626, 3, 3008, 60], ['yard', 1655, 9, 2966, 1615, 1.5, 3000, 60],
  ['gate', 1650, 1.75, 2957, 1632, 4.2, 3010, 68, true], ['street', 1716, 1.75, 2962, 1662, 4, 2990, 68, true],
  ['inside', 1652, 1.75, 2988, 1690, 5, 3022, 72, true], ['south', 1604, 1.75, 2962, 1612, 4, 3010, 68, true],
];
const OLD = [['street', 1452, 7, 2164, 1430, 2, 2194, 60, true], ['walk', 1440, 1.75, 2174, 1424, 3, 2192, 68, true], ['door', 1416, 1.75, 2178, 1412, 2.4, 2187, 72, true]];
const VIEWS = {
  1: OLD, 2: OLD,
  3: [['air', 2712, 14, 1372, 2648, 3, 1398, 58, true], ['walk', 2680, 1.75, 1409, 2648, 3.4, 1398, 68, true], ['yard', 2668, 5, 1384, 2640, 1.5, 1402, 70, true]],
  4: LOT, 5: LOT,
};
const cam = arg('cam', ''); if (cam) for (const s of stages) VIEWS[s] = cam.split(';').map((t, i) => { const c = t.split(',').map(Number); return [arg('name', 'cam') + i, ...c.slice(0, 6), c[6] || 60, true]; });
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.setDefaultTimeout(300000);
page.on('pageerror', (e) => console.log('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' || /warn/.test(m.type())) console.log('[' + m.type() + '] ' + m.text().slice(0, 300)); });
await page.goto(`${server.url}?test&nosave&nomenu&quality=${Q}&tod=${TOD}`);
await page.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''), null, { timeout: 300000 });
await page.evaluate(() => { const T = window.__TC3D; try { T.api('traffic').setDensity(0); T.api('police').setEnabled(false); } catch (e) { /* */ } const s = document.createElement('style'); s.textContent = '.tcui,[data-hud]{visibility:hidden!important}'; document.head.appendChild(s); });
const stats = {};
for (const st of stages) {
  const r = await page.evaluate(async ([st, v]) => {
    const T = window.__TC3D, G = T.api('growth'); T.api('player').teleport(v[1], v[3], 0); T.step(10);
    for (let i = 0; i < 20 && !(G.site() && G.site().parts); i++) { G.setStage(Math.max(2, st)); T.step(2); await new Promise((q) => setTimeout(q, 200)); }
    const t = performance.now(); G.setStage(st < 3 ? 3 : 2); const t1 = performance.now(); G.setStage(st); const t2 = performance.now();
    return { ms: Math.round(t2 - t1), site: G.site() };
  }, [st, VIEWS[st][0]]);
  const { fleet, parkCompound, parkBranch, exitPath, ...site } = r.site || {};
  stats['stage' + st] = { ms: r.ms, ...site }; console.log('stage' + st, 'בנייה ms', r.ms, JSON.stringify(site));
  for (const [n, x, y, z, lx, ly, lz, fov, rel] of VIEWS[st]) {
    if (only && !only.split(',').includes(n)) continue;
    const s = await page.evaluate(async ([x, y, z, lx, ly, lz, fov, rel]) => {
      const T = window.__TC3D, W = T.api('world'), R = T.api('render'), ey = rel ? W.heightAt(x, z) + y : y, ty = rel ? W.heightAt(lx, lz) + ly : ly;
      T.api('player').teleport(x + (x - lx) * 0.25, z + (z - lz) * 0.25, 0); // השחקן מאחורי המצלמה
      R.setCameraOverride({ x, y: ey, z, lx, ly: ty, lz, fov }); T.step(30);
      for (let i = 0; i < 10; i++) { await new Promise((q) => setTimeout(q, 150)); T.step(4); }
      const s = R.stats(); return { calls: s.calls, tris: s.triangles };
    }, [x, y, z, lx, ly, lz, fov, rel]);
    const name = `s${st}_${n}${TOD === 12 ? '' : '_t' + TOD}${Q === 'low' ? '' : '_' + Q}`;
    stats[name] = s; console.log(name, JSON.stringify(s));
    await page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 84 });
  }
}
fs.writeFileSync(path.join(OUT, `stats_t${TOD}_${Q}.json`), JSON.stringify(stats, null, 1));
await browser.close(); server.close && server.close(); process.exit(0);
