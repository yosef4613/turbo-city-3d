#!/usr/bin/env node
// צילומי פנים (סבב 4, r4-gfx-inside1): הקניון (כל חנות וכל אזור) והעסקים בעיר — אותה מצלמה בכל ריצה, להשוואת לפני/אחרי.
// שימוש: node tests/inside/shots.mjs --out <תיקייה> [--q low] [--tod 12] [--only regex] [--places id,id|all] [--no-mall] [--json f]
//   ‏TC3D_DIST=<בנייה> — חובה כשרצות כמה בדיקות במקביל (כל אחת עם outDir משלה). צילום: JPG ‏1280×720.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const av = process.argv.slice(2), opt = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d);
const OUT = path.resolve(opt('--out', path.join(ROOT, 'docs/v2/r4-gfx-inside1')));
const Q = opt('--q', 'low'), TOD = opt('--tod', '12'), ONLY = opt('--only') ? new RegExp(opt('--only')) : null;
const PLACES = opt('--places', ''), JSONF = opt('--json');
fs.mkdirSync(OUT, { recursive: true });
const PI = Math.PI;
// [שם, x, z, yaw, pitch] במרחב המקומי של הקניון (yaw 0 = צפונה, אל הכניסה; PI = דרומה, פנימה)
const MALL = [
  ['atrium', 0, 3.2, PI, 0.05], ['atrium_back', 0, 24.5, 0, 0.08], ['street_w', -2, 32, -PI / 2, 0.04], ['street_e', 2, 32, PI / 2, 0.04], ['street_end', -44, 30, PI / 2, 0.05],
  ['food', 0, 40, PI, 0], ['super_in', 50, 30, PI / 2, 0], ['super_aisle', 55.5, 14.5, PI / 2, 0], ['super_veg', 50.5, 38, 2.2, -0.1], ['super_till', 55.5, 24, -0.9, -0.05],
  ['dept_in', -50, 32, -PI / 2, 0], ['dept_wear', -59, 26, -0.6, 0], ['dept_home', -56, 37, -2.4, 0],
  ...[['books', -42], ['antenna', -30], ['brand', -18], ['sole', 18], ['eyes', 30], ['fishing', 42]].flatMap(([id, x]) => [['shop_' + id, x, 24.2, 0, -0.03], ['front_' + id, x, 31.5, 0, 0.02]]),
  ...[['post', -42.3], ['bay', -31], ['vine', -19.7], ['flowers', 19.7], ['haircut', 31], ['cellar', 42.3]].flatMap(([id, x]) => [['shop_' + id, x, 39.8, PI, -0.03], ['front_' + id, x, 32.5, PI, 0.02]]),
  // הגלריה העליונה (סבב 4): [.., מפלס]
  ['up_bridge', 0, 24.6, 0, -0.12, 1], ['up_west', -13, 24.2, -PI / 2, -0.05, 1], ['up_street', -31, 33, PI / 2, -0.1, 1],
  ...[['suits', -30], ['toys', -18], ['judaica', 18], ['tools', 30]].map(([id, x]) => ['up_' + id, x, 20.6, 0, -0.03, 1]), ['up_bakery', -19.7, 43.4, PI, -0.03, 1], ['up_cafe', 19.7, 43.4, PI, -0.03, 1], ['up_bags', -31, 43.4, PI, -0.03, 1], ['up_home', -42.3, 43.4, PI, -0.03, 1],
];
const dist = process.env.TC3D_DIST || path.join(ROOT, 'dist');
const server = await serve(dist, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const info = { q: Q, tod: TOD, shots: {} };
let errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(300000);
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); else if (m.type() === 'warning' && /קניון|עסק|inside|THREE/.test(m.text())) console.log('  ⚠', m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + '\n' + String(e.stack).slice(0, 600)));
  await page.goto(`${server.url}?test&nosave&nomenu&quality=${Q}&tod=${TOD}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error');
  const shot = async (name) => {
    await page.evaluate(() => { const T = window.__TC3D; T.step(2); T.render && T.render(); });
    await page.waitForTimeout(150);
    let q = 82, buf;
    do { buf = await page.screenshot({ type: 'jpeg', quality: q }); q -= 8; } while (buf.length > 245000 && q > 40);
    const f = path.join(OUT, `${name}${opt('--level') ? '_L' + opt('--level') : ''}_${Q}_${TOD}.jpg`);
    fs.writeFileSync(f, buf);
    const r = await page.evaluate(() => { const i = window.__TC3D.api('render').renderer().info; return { calls: i.render.calls, tris: i.render.triangles, prog: (i.programs || []).length }; });
    info.shots[name] = r;
    console.log('📷', path.basename(f), JSON.stringify(r));
  };
  await page.evaluate(() => {
    const T = window.__TC3D, A = (id) => T.api(id);
    try { A('traffic').setDensity(0); } catch { /* */ } try { A('police').setEnabled(false); } catch { /* */ }
    T.step(5); if (A('player').mode() === 'drive') { A('player').exit(); T.step(40); }
    document.querySelectorAll('.tcui').forEach((e) => { e.style.opacity = window.__KEEPUI ? 1 : 0; });
  });
  const list = MALL.filter((p) => !ONLY || ONLY.test(p[0]));
  if (!av.includes('--no-mall') && list.length) {
    if (opt('--level')) await page.evaluate((n) => window.__TC3D.api('city').rooms().bizLevel(n), +opt('--level'));
    await page.evaluate(() => { const m = window.__TC3D.api('city').mall(); m.enter(); });
    await page.waitForFunction(() => { window.__TC3D.step(1); return window.__TC3D.api('city').mall().inside(); }, null, { polling: 300 });
    await page.waitForTimeout(1500);
    console.log('בנייה', JSON.stringify(info.mall = await page.evaluate(() => window.__TC3D.api('city').mall().stats())));
    for (const [n, x, z, yaw, pitch, lv = 0] of list) {
      await page.evaluate(([x, z, yaw, pitch, lv]) => { const T = window.__TC3D, m = T.api('city').mall(); m.walkTo(x, z, yaw, pitch, lv); for (let i = 0; i < 9; i++) T.step(10); }, [x, z, yaw, pitch, lv]);
      await shot('mall_' + n);
    }
    await page.evaluate(() => window.__TC3D.api('city').mall().exit());
    await page.waitForTimeout(800);
  }
  if (PLACES) {
    if (opt('--level')) await page.evaluate((n) => window.__TC3D.api('city').inside().level(n), +opt('--level')); // רמת השדרוג (inside/upgrade.js)
    const ids = PLACES === 'all' ? await page.evaluate(() => window.__TC3D.api('city').inside().kinds()) : PLACES.split(',');
    for (const id of ids) {
      const okIn = await page.evaluate((id) => window.__TC3D.api('city').inside().enter(id), id);
      await page.waitForFunction(() => { window.__TC3D.step(1); return window.__TC3D.api('city').inside().inside(); }, null, { polling: 200 }).catch(() => {});
      await page.waitForTimeout(1300);
      const v = await page.evaluate(() => { const T = window.__TC3D, I = T.api('city').inside(); for (let i = 0; i < 9; i++) T.step(10); return { stats: I.stats(), views: I.views() }; });
      console.log(id, okIn, JSON.stringify(v.stats));
      info[id] = v.stats;
      for (const w of v.views) {
        await page.evaluate((w) => { const T = window.__TC3D; T.api('city').inside().walkTo(w.x, w.z, w.yaw, w.pitch || 0); for (let i = 0; i < 9; i++) T.step(10); }, w);
        await shot(`${id}${w.name ? '_' + w.name : ''}`);
      }
      await page.evaluate(() => window.__TC3D.api('city').inside().exit());
      await page.waitForTimeout(700);
    }
  }
} catch (e) { console.error('✗', e.message); errors.push(e.message); } finally { await browser.close(); await server.close(); }
if (JSONF) fs.writeFileSync(JSONF, JSON.stringify(info, null, 1));
if (errors.length) { console.log('שגיאות:', errors.slice(0, 6).join('\n')); process.exitCode = 1; }
