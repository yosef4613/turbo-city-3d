#!/usr/bin/env node
// רישיון הסירה (מכונה 87) עם חנות הסירות (76) ותיק הרישיונות (89), במקש E אמיתי. רץ רק כששתי המערכות בבנייה —
// בענף שאין בו אחת מהן מדפיס "דילוג" ויוצא בהצלחה. שימוש: node tests/fishing/boat_licence.mjs [--no-build] · TC3D_DIST
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const BERTHS = path.join(ROOT, 'src/systems/boats/berths.js');
if (!fs.existsSync(BERTHS) || !fs.existsSync(path.join(ROOT, 'src/systems/missions/licenses/index.js'))) { console.log('boat_licence: דילוג — אין בענף חנות סירות או תיק רישיונות'); process.exit(0); }
const { BERTHS: B, boardPose } = await import(BERTHS);
const { BOAT_LOCK } = await import('../../src/systems/fishing/life/boat_licence.js');
const { chromium } = await import('playwright');
const { serve } = await import('../../tools/serve.mjs');
if (!process.argv.includes('--no-build') && spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' }).status !== 0) process.exit(1);

let bad = 0, n = 0;
const ok = (t, c, i = '') => { n++; if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${t}${i !== '' ? ' — ' + (typeof i === 'string' ? i : JSON.stringify(i)) : ''}`); };
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
try {
  await page.goto(server.url + '?test&nosave&nomenu&keys&tod=10');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });
  const ev = (fn, a) => page.evaluate(fn, a);
  const step = (k = 1) => ev((q) => window.__TC3D.step(q), k);
  const st = () => ev(() => {
    const T = window.__TC3D, P = T.api('player'), Bo = T.api('boats'), V = T.api('vehicles'), L = T.api('missions').license, o = Bo.owned()[0];
    return { mode: P.mode(), vid: P.vehicle(), o, lock: o && o.vid ? (V.moored(o.vid) || {}).lock || null : null, a: !!L && L.owned('LIC-09'), b: !!L && L.owned('LIC-10'), fish: T.api('fishing').licence('BOAT-B') };
  });
  await step(120);
  await ev(() => { const T = window.__TC3D, P = T.api('player'); if (P.mode() === 'drive') P.exit(true); T.api('economy').add(60000, 'test'); T.api('boats').buy('M-600', 0); T.api('boats').hurry(120); T.step(30); });
  let s = await st();
  const at = boardPose(B.find((q) => q.n === s.o.berth));
  await ev((p) => { window.__TC3D.api('player').teleport(p.x, p.z, p.heading); window.__TC3D.step(150); }, at);
  s = await st();
  ok('סירה שנקנתה בלי רישיון — החבל נעול, עם הסבר', s.fish !== 'owned' && s.lock === BOAT_LOCK, s.lock);
  ok('בתיק הרישיונות אין עדיין רישיון סירה', !s.a && !s.b);
  await page.keyboard.press('KeyE'); await step(90); s = await st();
  ok('E ליד הסירה בלי רישיון — לא עולים', s.mode === 'foot', s.mode);
  await ev(() => { window.__TC3D.api('fishing').grantLicence('BOAT-B'); window.__TC3D.step(90); });
  s = await st();
  ok('עבר את מבחן השיט — LIC-09 ו-LIC-10 בתיק', s.a && s.b, { a: s.a, b: s.b });
  ok('הנעילה ירדה', s.lock === null, s.lock || '');
  await page.keyboard.press('KeyE'); await step(90); s = await st();
  ok('E — עולים לסירה', s.mode === 'drive' && s.vid === s.o.vid, s.mode);
  const saved = await ev(() => window.__TC3D.api('missions').license.list().filter((l) => l.state === 'owned').map((l) => l.id));
  ok('הרישיון ברשימה של הטלפון', saved.includes('LIC-10'), saved);
  ok('בלי שגיאות בקונסול', !errors.length, errors.slice(0, 3));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e && e.stack || e)); }
await browser.close();
server.close?.();
console.log(`boat_licence: ${n - bad}/${n}`);
process.exit(bad ? 1 : 0);
