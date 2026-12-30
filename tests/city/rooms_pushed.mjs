#!/usr/bin/env node
// רכב עובר ודוחף במקום שבו עומד הגוף של יוסף בזמן שהוא בתוך מבנה: הוא לא זז, המבנה לא נסגר, ויוצאים ליד הדלת. ובחוץ — רכב עדיין דוחף. TC3D_DIST=<בנייה> node tests/city/rooms_pushed.mjs [מבנה…]
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), ids = process.argv.slice(2).filter((a) => !a.startsWith('--')); let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }), errs = []; page.setDefaultTimeout(200000); page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(server.url + '?test&nosave&nomenu&rstill&quality=low&rq=low&tod=12'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  // הרכב עובר לאורך הקיר ב-2 מ"ש דרך הנקודה, ומנסה לגרור איתו את הגוף
  await page.evaluate(() => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'); if (P.mode() === 'drive') { P.exit(); T.step(30); }
    window.H = (sweep) => { const p0 = { ...P.position() }, h = p0.heading || 0, tx = Math.cos(h), tz = Math.sin(h), id = V.spawn('van', { x: p0.x - tx * 5, z: p0.z - tz * 5, heading: h + Math.PI / 2 }, {}); let far = 0; for (let i = 0; i < 240; i++) { const s = -5 + i * 0.075; V.teleport(id, { x: p0.x + tx * s, z: p0.z + tz * s, heading: h + Math.PI / 2 }); T.step(1); const p = P.position(); far = Math.max(far, Math.hypot(p.x - p0.x, p.z - p0.z)); } V.despawn(id); return far; }; });
  for (const id of ids.length ? ids : ['distribution', 'metal']) {
    const r = await page.evaluate(async (id) => { const T = window.__TC3D, RM = T.api('city').rooms(), P = T.api('player'), d = RM.door(id); P.teleport(d.x, d.z, d.heading); T.step(5); const out = window.H(); P.teleport(d.x, d.z, d.heading); T.step(5); await RM.enter(id, { force: true }); T.step(5); const far = window.H(), inside = RM.inside(); RM.exit(); T.step(8); const p = P.position(); return { out, far, inside, d: Math.hypot(p.x - d.x, p.z - d.z), left: !RM.inside() }; }, id);
    ok(`${id}: בחוץ הרכב דוחף (הבדיקה באמת פוגעת בגוף)`, r.out > 1.5, r.out.toFixed(1)); ok(`${id}: בפנים הגוף לא זז והמבנה נשאר פתוח`, r.inside && r.far < 0.05, JSON.stringify(r)); ok(`${id}: יוצאים ליד הדלת`, r.left && r.d < 1.5, r.d.toFixed(2));
  }
  ok('בלי שגיאות', !errs.length, errs.slice(0, 3).join(' | '));
} finally { await browser.close(); server.close && server.close(); }
process.exit(bad ? 1 : 0);
