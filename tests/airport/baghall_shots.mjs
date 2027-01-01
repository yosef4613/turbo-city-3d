#!/usr/bin/env node
// צילומי אולם מיון המזוודות. node tests/airport/baghall_shots.mjs — TC3D_DIST (בנייה), TC3D_SHOTS (לאן), TC3D_ONLY, TC3D_Q (low), TC3D_DSF, TC3D_TOD, TC3D_T (שניות לפני)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = process.env.TC3D_SHOTS || '/tmp/baghall'; fs.mkdirSync(OUT, { recursive: true }); const E = process.env;
// [שם, x, z, yaw, pitch]
const P = Math.PI, SHOTS = [['1_bays', -158, 19.0, -P / 2 + 0.55, 0.02], ['2_walk', -176, 18.6, -0.35, 0.06], ['3_cart', -180.6, 17.6, 0.25, -0.05], ['4_xray', -156.2, 15.4, P - 0.75, -0.05], ['5_board', -155, 12.2, P / 2 - 0.35, 0.03], ['6_inbound', -195, 30.5, P / 2 - 0.1, -0.03], ['7_ramp', -198, 36, P - 0.2, 0.02], ['8_west', -186, 20, -P / 2 - 0.1, 0.05], ['9_door', -147, 3.6, -P / 2, 0.02], ['10_airdoor', -189.5, 38.5, -0.25, 0.08]];
const only = (E.TC3D_ONLY || '').split(',').filter(Boolean), server = await serve(E.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const seen = new Set(), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(E.TC3D_DSF || 1) }); page.setDefaultTimeout(90000); page.on('pageerror', (e) => console.log('שגיאה', e.message)); page.on('console', (m) => { const t = m.text().slice(0, 260); if ((m.type() === 'error' || m.type() === 'warning') && !seen.has(t)) { seen.add(t); console.log(t); } });
  await page.goto(`${server.url}?test&nosave&nomenu&quality=${E.TC3D_Q || 'low'}&tod=${E.TC3D_TOD || 11}`); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  await page.evaluate(() => { const T = window.__TC3D, Q = T.api('player'); T.step(5); if (Q.mode() === 'drive') { Q.exit(); T.step(40); } const tm = T.api('city').terminal(), d = tm.door(); Q.teleport(d.x, d.z, Math.PI); T.step(5); tm.enter(); });
  const until = (fn) => page.waitForFunction(`(() => { const T = window.__TC3D; T.step(1); T.render(); return (${fn})(T.api('city').terminal()); })()`, null, { polling: 50 });
  await until('(t) => t.inside()'); await page.evaluate((n) => { const T = window.__TC3D, t = T.api('city').terminal(); t.walkTo(-156, 18, 0, 0, 0); for (let i = 0; i < n; i++) T.step(60); }, +(E.TC3D_T || 150)); await until('(t) => t.bagHall().ready');
  // TC3D_BUSY — אולם מלא, כמו בקצב של 45 תנועות: טיסות לדוגמה במפרצים הפנויים (רק לצילום)
  if (E.TC3D_BUSY) await page.evaluate(() => { const T = window.__TC3D, B = T.api('city').terminal().bags(), t = B.now(), F = B.flow; ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8', 'R1', 'R2', 'R3'].forEach((s, i) => { if (!B.bay(i)) F.open({ plane: 'X' + i, stand: s, k: i, n: 14 + (i * 5) % 9, t0: t - 20 - (i * 37) % 90, t1: t + 150 }); const f = F.flights.get('X' + i); if (f) { f.train = true; f.p = { phase: 'parked', stand: { id: s, name: s[0] === 'G' ? 'שער ' + s[1] : 'מרוחקת ' + s[1] } }; } }); F.unload('XI', 20, 1, t + 50); for (let i = 0; i < 65; i++) T.step(60); });
  for (const [n, x, z, yaw, pitch] of SHOTS) {
    if (only.length && !only.some((o) => n.startsWith(o))) continue;
    const r = await page.evaluate(([x, z, yaw, pitch]) => { const T = window.__TC3D, t = T.api('city').terminal(); t.walkTo(x, z, yaw, pitch, 0); for (let i = 0; i < 30; i++) { T.step(2); T.render(); } return { s: t.stats(), h: t.bagHall(), p: t.pos() }; }, [x, z, yaw, pitch]);
    await page.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 84 }); console.log(n, 'קריאות', r.s.calls, 'משולשים', r.s.frameTris, JSON.stringify(r.h), r.p.x.toFixed(1), r.p.z.toFixed(1));
  }
  // מבחוץ: דלת הכבודה בחזית הרחבה, ורכבת שיוצאת
  if (!only.length || only.some((o) => o.startsWith('11'))) {
    const d = await page.evaluate(() => { const T = window.__TC3D, t = T.api('city').terminal(), B = t.bags(); t.exit(); T.step(5); T.api('player').teleport(1706, 3452, -0.28); let n = 0; for (; n < 9000 && !B.trains().some((q) => q.parts[0][1] > 46 && q.parts[0][1] < 62); n += 10) T.step(10); for (let i = 0; i < 10; i++) { T.step(2); T.render(); } return { n, tr: B.trains() }; });
    await page.screenshot({ path: path.join(OUT, '11_outside.jpg'), type: 'jpeg', quality: 84 }); console.log('11_outside', JSON.stringify(d).slice(0, 260));
  }
} finally { await browser.close(); await server.close(); }
