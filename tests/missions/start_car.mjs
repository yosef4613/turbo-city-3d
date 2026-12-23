#!/usr/bin/env node
// לכל משימה מתחילים עם רכב (r5-player-fix): אחרי משימה 8 השחקן הועבר למוסך ברגל, והרכב שלו נשאר 2.3 ק"מ משם, במסלול המירוצים.
// עוברים על כל הסיפור לפי הסדר (m01–m30, g2–g5, h1–h3) עם המעברים האמיתיים (?test&flow). לפני כל מעבר עם קפיצה (bridge.cut) השחקן
// נוהג ברכב רחוק, והמעבר רץ. אחריו: הוא ברכב, או שהרכב שלו חונה עד 60 מ' ממנו. m30 מתחילה ברגל בכוונה (רכב המירוץ נותן השלב).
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
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), S = (window.__s ||= {});
      const idle = () => new Promise((q) => setTimeout(q));
      // עוד לפני שהמשימה הקודמת נגמרת (יש מעבר בלי שום המתנה) השחקן נוהג רחוק, במסלול המירוצים
      const far = T.api('world').poi('racetrack');
      if (P.mode() === 'drive') P.exit(true);
      if (S.vid) V.despawn(S.vid);
      const vid = (S.vid = V.spawn('oldpickup', { x: far.x, z: far.z, heading: 0 }));
      P.teleport(far.x + 3, far.z, 0); T.step(5); P.enter(vid, true); T.step(10);
      if (M.active()) M.complete();
      M._comms.reset(); // השורות של המשימות שדילגנו עליהן — שלא יעכבו את המעבר (chain מחכה לסוף הדיבור)
      const n = M.storyNext();
      if (!n) return null;
      const cut = cuts[n.id];
      if (!cut) { M.start(n.id, { force: true }); T.step(3); await idle(); return M.active() && M.active().id === n.id ? { id: n.id } : { id: n.id, stuck: true }; }
      for (let k = 0; k < 240 && !(M.active() && M.active().id === n.id); k++) { if (((T.state().missions || {}).flow || {}).phase === 'ring') T.input.tap('mission'); // עונים לשיחה (ליד המסלול G מתחיל גם מירוץ)
        T.step(30); if (k % 10 === 0) await idle(); }
      if (!M.active() || M.active().id !== n.id) return { id: n.id, cut, stuck: true };
      T.step(60);
      const p = P.position(), own = V.get(vid);
      return { id: n.id, cut, mode: P.mode(), own: own ? Math.round(Math.hypot(own.x - p.x, own.z - p.z)) : null, moved: Math.round(Math.hypot(p.x - far.x, p.z - far.z)) };
    }, cuts);
    if (!r) break;
    seen.push(r.id);
    if (r.stuck) { ok(`${r.id} מתחילה`, false); break; }
    if (!r.cut) continue;
    if (r.cut.foot) { ok(`${r.id}: מתחילה ברגל בכוונה`, r.mode === 'foot'); continue; }
    ok(`${r.id}: ${r.cut.car ? 'מתחילה בתוך הרכב' : 'הרכב של השחקן ליד'}`, r.cut.car ? r.mode === 'drive' : r.mode === 'drive' || (r.own != null && r.own < 60), `${r.mode}, הרכב שלו ${r.own} מ' ממנו, המעבר זז ${r.moved} מ'`);
  }
  ok('כל המעברים נבדקו', Object.keys(cuts).every((id) => seen.includes(id)), `${seen.length} משימות, ${Object.keys(cuts).length} מעברים`);
  ok('0 שגיאות בקונסול', !errors.length, errors.slice(0, 3).join(' | '));
} finally { await browser.close(); server.close && server.close(); }
process.exit(bad ? 1 : 0);
