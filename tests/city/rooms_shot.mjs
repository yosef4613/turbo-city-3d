#!/usr/bin/env node
// צילום פנים של מבנים (ערכת החדרים). שימוש:
//   TC3D_DIST=<תיקיית בנייה> node tests/city/rooms_shot.mjs <מבנה> [--q low|high] [--tod 12] [--out תיקייה] [--view חדר:x,z,yawDeg[,pitch]]… [--all] [--first] [--eval "קוד"]
//   ‎--all — צילום אוטומטי לכל חדר (מהפינה אל המרכז). ‎--first — גוף ראשון (רחב יותר לראות חדר). בלי ‎--view/--all: נקודת הכניסה.
import path from 'node:path'; import fs from 'node:fs'; import { chromium } from 'playwright'; import { fileURLToPath } from 'node:url'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), av = process.argv.slice(2), id = av[0];
const opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : av[i + 1]; }, has = (k) => av.includes('--' + k), views = av.flatMap((a, i) => (a === '--view' ? [av[i + 1]] : []));
const out = opt('out', path.join(ROOT, 'docs', 'v2', 'r4-inside-kit')), q = opt('q', 'low'), tod = opt('tod', '12'); fs.mkdirSync(out, { recursive: true });
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }); page.setDefaultTimeout(300000);
  page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || /חדרים|\[rooms\]|shader|Shader/.test(t)) console.log('  [' + m.type() + ']', t.slice(0, 700)); }); page.on('pageerror', (e) => console.log('  [pageerror]', e.stack.slice(0, 600)));
  await page.goto(server.url + `?test&nosave&nomenu&rstill&quality=low&rq=low&tod=${tod}${has('first') ? '' : ''}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 240000 });
  if (!has('hud')) await page.addStyleTag({ content: '.tcui{display:none!important}' });
  if (has('first')) await page.evaluate(() => window.__TC3D.settings.set('interiorCam', 'first'));
  if (opt('level')) await page.evaluate((n) => window.__TC3D.api('city').rooms().bizLevel(n), +opt('level')); // רמת השדרוג של דירות ומשרדים (biz_props.js)
  const t0 = Date.now(), ok = await page.evaluate(async ({ id, door }) => { const r = window.__TC3D.api('city').rooms(); return r.enter(id, { force: true, door }); }, { id, door: opt('door', undefined) });
  console.log('כניסה:', ok, Date.now() - t0, 'ms', JSON.stringify(await page.evaluate(() => window.__TC3D.api('city').rooms().stats())));
  if (!ok) { console.log(await page.evaluate(() => window.__TC3D.api('city').rooms().err())); process.exitCode = 1; }
  const snap = async (name) => { await page.evaluate(() => { const T = window.__TC3D; T.stepOnly(2); for (let i = 0; i < 6; i++) T.stepOnly(12); T.render(); }); const f = path.join(out, `${id}_${name}${opt('level') ? '_L' + opt('level') : ''}_${q}${+tod > 19 || +tod < 6 ? '_night' : ''}.jpg`); await page.screenshot({ path: f, type: 'jpeg', quality: 80 }); const s = await page.evaluate(() => { const r = window.__TC3D.api('render').renderer().info.render, s = window.__TC3D.api('city').rooms().stats(); return { calls: r.calls, tris: r.triangles, vis: s.vis.length, people: s.people }; }); console.log('📷', f, JSON.stringify(s)); };
  // נטענים ב-low (העיר בחוץ כבדה לעיבוד בתוכנה) ועוברים לאיכות המבוקשת כשכבר בפנים
  if (q !== 'low') { await page.evaluate((q) => window.__TC3D.settings.set('quality', q), q); await page.waitForTimeout(500); }
  await page.waitForTimeout(300);
  if (opt('eval')) console.log('eval:', JSON.stringify(await page.evaluate(opt('eval'))));
  if (!views.length && !has('all')) await snap('enter');
  for (const v of views) { const [room, r] = v.split(':'), [x, z, yaw, pitch] = r.split(',').map(Number); await page.evaluate(({ room, x, z, yaw, pitch }) => { const R = window.__TC3D.api('city').rooms(), p = R.plan().find((s) => s.rooms.some((q) => q.id === room)); R.walkTo(x, z, (yaw * Math.PI) / 180, p ? p.i : 0, pitch); }, { room, x, z, yaw, pitch }); await snap(room + (views.filter((q) => q.startsWith(room + ':')).length > 1 ? '_' + views.indexOf(v) : '')); }
  if (has('all')) { const plan = await page.evaluate(() => window.__TC3D.api('city').rooms().plan()); for (const s of plan) for (const r of s.rooms) { if (opt('storey') && opt('storey') !== s.id) continue; await page.evaluate(({ r, i }) => { const R = window.__TC3D.api('city').rooms(), W = R.R().walker, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2; let b = null; for (const [ax, az] of [[r.x0 + 1.2, r.z1 - 1.2], [r.x1 - 1.2, r.z1 - 1.2], [r.x0 + 1.2, r.z0 + 1.2], [r.x1 - 1.2, r.z0 + 1.2], [cx, r.z1 - 1], [cx, cz]]) for (let k = 0; k < 5 && !b; k++) { const x = ax + ((cx - ax) * k) / 5, z = az + ((cz - az) * k) / 5; if (!W.blocked(x, z, i, 0.3)) b = [x, z]; } b = b || [cx, cz]; R.walkTo(b[0], b[1], Math.atan2(cx - b[0], -(cz - b[1])), i); }, { r, i: s.i }); await snap(r.id); } }
} finally { await browser.close(); server.close && server.close(); }
