#!/usr/bin/env node
// סוס על הכביש, מול התנועה האמיתית (?test=traffic): מכונית שבאה מאחור עוצרת מאחוריו או עוקפת — ולא נוגעת בו. --no-build
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
if (!process.argv.includes('--no-build') && spawnSync('npx', ['vite', 'build', '--logLevel', 'error'], { cwd: ROOT, stdio: 'inherit' }).status !== 0) process.exit(1);
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 480, height: 270 } }), errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.goto(server.url + '?test=traffic&seed=2&tod=12&quality=low'); await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 90000 });
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const run = (city) => page.evaluate((city) => {
  const T = window.__TC3D, D = window.__TC3D_trafficDbg, V = T.api('vehicles'), TR = T.api('traffic'), P = T.api('player'), sq = T.api('world').poi('city_square'), nr = T.api('city').nearestRoad(300, 100, 400);
  const R = city ? D.singleLane(sq.x, sq.z, 150) : D.singleLane(nr.x, nr.z, 100), m = R.at(75), vid = V.spawn('horse', { x: m.x, z: m.z, heading: m.heading }, { driver: 'none' });
  P.teleport(m.x + 3, m.z, 0); T.step(5); P.enter(vid, true); T.step(20); TR.clearArea(m.x, m.z, 260); T.step(2); const c = TR.spawnAi('sedan', R.at(35)); let gap = 99, push = 0, over = false, saw = false, top = 0, end = 0;
  for (let i = 0; i < 60; i++) { T.step(12); const a = V.get(c), q = V.get(vid), g = D.agent(c); if (!a || !g) break; gap = Math.min(gap, Math.hypot(a.x - q.x, a.z - q.z)); push = Math.max(push, Math.abs(q.speed)); over = over || g.overtake; saw = saw || g.reason === 'player'; top = Math.max(top, a.speed); end = a.speed; }
  P.exit(true); V.despawn(vid); V.despawn(c); return { gap: +gap.toFixed(1), push: +push.toFixed(2), over, saw, top: +(top * 3.6).toFixed(0), end: +(end * 3.6).toFixed(0) };
}, city);
const a = await run(true); ok('ברחוב: מכונית מאחור מאטה ועוצרת, או עוקפת — בלי לגעת בסוס', a.saw && a.push < 0.4 && (a.over ? a.gap > 1.8 : a.gap > 4 && a.end < a.top / 3), JSON.stringify(a));
const b = await run(false); ok('בכביש החוף: כנ"ל', b.saw && b.push < 0.4 && (b.over ? b.gap > 1.8 : b.gap > 4 && b.end < b.top / 3), JSON.stringify(b));
ok('בלי שגיאות', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
