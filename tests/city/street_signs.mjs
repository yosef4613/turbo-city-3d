#!/usr/bin/env node
// שלטי הרחובות (city/brands/streets.js): אחרי קפיצות מהירות בין אזורים, התוכן של כל תא באטלס הוא הטקסט של השלט שמשתמש בו.
// התקלה שהבדיקה תופסת: תא שעבר לשלט אחר נדרס בציור ישן שעוד חיכה בתור. node tests/city/street_signs.mjs (‏TC3D_DIST — בנייה אחרת)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await b.newPage({ viewport: { width: 320, height: 180 } });
await page.goto(server.url + '?test&nomenu&nosave&rstill&rq=low&tod=12');
await page.waitForFunction(() => window.__TC3D && window.__TC3D.state && window.__TC3D.state().render, null, { timeout: 200000 });
const r = await page.evaluate(async () => {
  const T = window.__TC3D, W = T.api('world'), P = T.api('player'), R = T.api('render');
  let B = null; R.scene().traverse((o) => { if (o.userData && o.userData.brands) B = o.userData.brands; });
  if (!B || !B.streets()) return { err: 'אין userData.brands בסצנה' };
  const at = ['city_square', 'port_containers', 'old_town_market', 'hills_lookout', 'airport_terminal', 'port_containers', 'city_square', 'port_containers'].map((id) => W.poi(id)).filter(Boolean);
  // קפיצות בלי לחכות שתור הציור יתרוקן, ואז מחכים לו
  for (const p of at) { P.teleport(p.x, p.z, 0); T.step(32); await new Promise((z) => setTimeout(z, 0)); }
  let n = 0; for (; n < 6000 && B.atlas().queue; n++) { T.step(1); if (n % 20 === 0) await new Promise((z) => setTimeout(z, 0)); }
  const s = B.streets(); return { used: s.inPool, assigned: s.assigned, wrong: s.wrong, queue: B.atlas().queue, steps: n };
});
await b.close(); await server.close();
if (r.err) { console.log('✗ ' + r.err); process.exit(1); }
const ok = r.used >= 4 && r.assigned >= 20 && !r.queue && !r.wrong.length;
console.log(`${ok ? '✓' : '✗'} ${r.used} שלטים עם תא (${r.assigned} הקצאות, תור ${r.queue}), תוכן שגוי: ${r.wrong.length ? r.wrong.slice(0, 5).join(' · ') : 'אין'}`);
process.exit(ok ? 0 : 1);
