#!/usr/bin/env node
// לכל משימה מתחילים עם רכב (r5-player-fix): אחרי משימה 8 השחקן הועבר למוסך ברגל, והרכב שלו נשאר 2.3 ק"מ משם, במסלול המירוצים.
// עוברים על כל הסיפור לפי הסדר (m01–m30, g2–g5, h1–h3) עם המעברים האמיתיים (?test&flow). לפני כל מעבר עם קפיצה (bridge.cut) השחקן
// נוהג ברכב רחוק, והמעבר רץ. אחריו: הוא ברכב, או שרכב פנוי עומד עד 60 מ' ממנו. m30 מתחילה ברגל בכוונה (רכב המירוץ נותן השלב).
// שימוש: node tests/missions/start_car.mjs [--no-build]   (TC3D_DIST)
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT, readJson } from './world_node.mjs';
if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'error'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1); }
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const cuts = {};
for (const ch of readJson('data/story/chapters.json').chapters) for (const m of readJson(ch.file).missions) { const c = m.start.bridge && m.start.bridge.cut; if (c) cuts[m.id] = c; }
for (const f of ['growth', 'home']) for (const m of readJson(`data/story/missions_${f}.json`).missions) { const c = m.start.bridge && m.start.bridge.cut; if (c) cuts[m.id] = c; }
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 192, height: 108 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(server.url + '?test&flow&rstill');
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  const seen = [];
  for (let i = 0; i < 60; i++) {
    const r = await page.evaluate(async (cuts) => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
      if (M.active()) M.complete();
      T.step(31);
      const n = M.storyNext();
      if (!n) return null;
      const cut = cuts[n.id];
      if (!cut) { M.start(n.id, { force: true }); T.step(3); if (!M.active() || M.active().id !== n.id) return { id: n.id, stuck: true }; M.complete(); T.step(3); return { id: n.id }; }
      // נוהג רחוק: במסלול המירוצים או בנמל — מה שרחוק יותר מהיעד
      const at = typeof cut.at === 'string' ? T.api('world').poi(cut.at) : cut.at, far = [T.api('world').poi('racetrack'), T.api('world').poi('port_gate')].sort((a, b) => Math.hypot(b.x - at.x, b.z - at.z) - Math.hypot(a.x - at.x, a.z - at.z))[0];
      if (P.mode() === 'drive') P.exit(true);
      T.step(10);
      const vid = V.spawn('oldpickup', { x: far.x, z: far.z, heading: 0 });
      P.teleport(far.x + 3, far.z, 0); P.enter(vid, true); T.step(30);
      let k = 0;
      for (; k < 240 && !(M.active() && M.active().id === n.id); k++) { if (k % 8 === 7) T.input.tap('mission'); T.step(30); if (k % 20 === 0) await new Promise((q) => setTimeout(q)); }
      const a = M.active();
      if (!a || a.id !== n.id) return { id: n.id, cut, stuck: true };
      T.step(60);
      const p = P.position(), free = V.list().filter((v) => v.driver !== 'ai' && v.driver !== 'traffic' && (v.damage || 0) < 0.95 && (V.spec(v.type) || {}).kind !== 'boat').map((v) => ({ id: v.id, type: v.type, driver: v.driver, d: Math.round(Math.hypot(v.x - p.x, v.z - p.z)) })).sort((x, y) => x.d - y.d);
      const own = V.get(vid);
      return { id: n.id, cut, mode: P.mode(), near: free[0], own: own ? Math.round(Math.hypot(own.x - p.x, own.z - p.z)) : null, moved: Math.round(Math.hypot(p.x - far.x, p.z - far.z)) };
    }, cuts);
    if (!r) break;
    seen.push(r.id);
    if (r.stuck) { ok(`${r.id} מתחילה`, false); break; }
    if (!r.cut) continue;
    if (r.cut.foot) { ok(`${r.id}: מתחילה ברגל בכוונה`, r.mode === 'foot'); continue; }
    ok(`${r.id}: ${r.cut.car ? 'מתחילה בתוך הרכב' : 'הרכב של השחקן ליד'}`, r.cut.car ? r.mode === 'drive' : r.mode === 'drive' || (r.own != null && r.own < 60), `${r.mode}, הרכב שלו ${r.own} מ', הקרוב ${r.near ? r.near.type + ' ' + r.near.d + " מ'" : 'אין'}, זז ${r.moved} מ'`);
  }
  ok('כל המעברים נבדקו', Object.keys(cuts).every((id) => seen.includes(id)), `${seen.length} משימות, ${Object.keys(cuts).length} מעברים`);
  ok('0 שגיאות בקונסול', !errors.length, errors.slice(0, 3).join(' | '));
} finally { await browser.close(); server.close && server.close(); }
process.exit(bad ? 1 : 0);
