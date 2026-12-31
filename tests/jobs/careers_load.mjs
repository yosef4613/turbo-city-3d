#!/usr/bin/env node
// כל הקריירות החדשות: טעינת שמירה באמצע משמרת, ושמירה באמצע משמרת — השליטה, המצלמה, הסצנה והמסך חוזרים נקיים; והעלות בציור.
// שימוש: node tests/jobs/careers_load.mjs [--no-build] [--only bus,tower]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { setQuality } from './quality.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2), only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
if (!argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'error'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1); }
let bad = 0, n = 0;
const ok = (name, c, info = '') => { n++; if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test&seed=5&tod=11');
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 200000 });
  await setQuality(page, 'low');
  await page.addScriptTag({ content: fs.readFileSync(path.join(ROOT, 'tests/jobs/helpers.js'), 'utf8') });
  const ids = await page.evaluate(() => {
    const T = window.__TC3D, A = (i) => T.api(i);
    window.__jobs.prepare(); if (A('missions').start('m49', { force: true })) A('missions').complete(); /* נהג קטר */ T.step(60); for (const l of ['LIC-02', 'LIC-03', 'LIC-05', 'LIC-06', 'LIC-07']) A('missions').license.grant(l, 'history');
    T.setTime(11); T.step(120); T.save('clean');
    const kids = () => { const s = A('render').scene(), out = []; for (const c of s.children) out.push(c.name || c.type); return out; };
    window.L = {
      look() { for (let i = 0; i < 4; i++) { T.step(6); T.render(); } const r = A('render').renderer().info.render; return { calls: r.calls, tris: r.triangles }; },
      kids, hud: () => [...document.querySelectorAll('.tc-bus,.tc-wh,.tc-crr,.tc-tw,.tc-loco,.tc-lic')].filter((e) => e.offsetWidth > 0 && getComputedStyle(e).display !== 'none' && +getComputedStyle(e).opacity > 0).map((e) => e.className),
    };
    return A('missions').careers().map((c) => c.id);
  });
  for (const id of ids.filter((x) => !only || only.includes(x))) {
    const r = await page.evaluate(async (id) => {
      const T = window.__TC3D, A = (i) => T.api(i), M = A('missions'), P = A('player'), o = {}, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      T.load('clean'); T.step(60); const k0 = L.kids(), v0 = A('vehicles').list ? A('vehicles').list().length : 0, p0 = P.position();
      o.start = M.startJob(id); if (!o.start) return o;
      window.__jobs.enterRole(); for (let i = 0; i < 24; i++) { T.step(30); T.render(); await sleep(20); }
      // מגדל הפיקוח: נכנסים באמת למשמרת (המצלמה במגדל והמכ"ם על המסך)
      if (id === 'tower') for (let k = 0; k < 3 && M.active() && M.active().target; k++) { const g = M.active().target; if (P.vehicle()) { P.exit(); T.step(60); } P.teleport(g.x, g.z, 0); for (let i = 0; i < 10; i++) { T.step(20); T.render(); await sleep(30); } }
      if (id === 'loco') { if (P.vehicle()) { P.exit(); T.step(60); } for (let k = 0; k < 3; k++) { const g = M.active() && M.active().target; if (!g) break; P.teleport(g.x, g.z, 0); T.step(20); T.input.tap('action'); T.step(20); } }
      o.act = !!M.active(); o.obj = o.act ? M.active().objective : null; o.mid = L.look(); o.extra = L.kids().filter((x) => !k0.includes(x)); o.hudMid = L.hud();
      T.save('mid');
      o.load = T.load('clean'); for (let i = 0; i < 12; i++) { T.step(20); T.render(); await sleep(15); }
      const p = P.position(); o.after = { act: !!M.active(), ctl: P.controlEnabled(), left: L.kids().filter((x) => !k0.includes(x) && !/^vehicle|^npc|^ch4-sea|Group|Mesh/.test(x)), hud: L.hud(), d: Math.round(Math.hypot(p.x - p0.x, p.z - p0.z)), open: A('ui').isOpen() };
      o.end = L.look();
      // שמירה מאמצע המשמרת: נטענת, בלי עבודה תקועה
      o.loadMid = T.load('mid'); for (let i = 0; i < 12; i++) { T.step(20); T.render(); await sleep(10); }
      o.after2 = { act: !!M.active(), ctl: P.controlEnabled(), hud: L.hud(), mode: P.mode() };
      T.input.hold('up'); T.step(120); T.input.release('up'); const q = P.position(); o.moved = Math.round(Math.hypot(q.x - P.position().x, 0) * 10) / 10;
      return o;
    }, id);
    ok(`${id}: התחילה`, r.start && r.act, JSON.stringify({ obj: r.obj, hud: r.hudMid, extra: r.extra, ...r.mid }));
    if (!r.start) continue;
    ok(`${id}: טעינת שמירה באמצע המשמרת — הכול נקי והשליטה חוזרת`, r.load && !r.after.act && r.after.ctl && !r.after.left.length && !r.after.hud.length && r.after.d < 5, JSON.stringify(r.after));
    ok(`${id}: שמירה שנעשתה באמצע המשמרת נטענת`, r.loadMid && !r.after2.act && r.after2.ctl && !r.after2.hud.length, JSON.stringify(r.after2));
  }
  ok('אין שגיאות בקונסול', !errors.length, errors.slice(0, 3).join(' | ').slice(0, 500));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.message.slice(0, 500)); }
await browser.close(); await server.close();
console.log(`\n${n - bad}/${n} עברו`);
process.exit(bad ? 1 : 0);
