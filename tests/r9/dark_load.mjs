#!/usr/bin/env node
// m54: באמצע ההחשכה טוענים שמירה נקייה, או מפסיקים את המשימה — והעיר חייבת להיות מוארת. TC3D_DIST=<בנייה> node tests/r9/dark_load.mjs
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const server = await serve(process.env.TC3D_DIST || 'dist', 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), page = await b.newPage({ viewport: { width: 160, height: 90 } }); page.setDefaultTimeout(100000); let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n} — ${i}`); };
await page.goto(server.url + '?test&rstill&nosave&flow&q=low&tod=21'); await page.waitForFunction(() => document.body.dataset.state === 'ready');
const r = await page.evaluate(async () => { const T = window.__TC3D, M = T.api('missions'), G = T.api('city').grid(), lv = () => [0, 1, 2, 3, 4, 5].map((i) => +G.level(i).toFixed(2)), z = (ms) => new Promise((q) => setTimeout(q, ms)), out = {}; await T.save('clean9'); const dark = async (from) => { M.start('m54', { force: true, from }); for (let i = 0; i < 20 && Math.max(...lv()) > 0.05; i++) { T.stepOnly(40); await z(60); } return lv(); };
  out.d1 = await dark(1); await T.load('clean9'); T.stepOnly(150); out.l1 = lv(); out.a1 = !!M.active(); out.d2 = await dark(2); M.abort(true); T.stepOnly(150); out.l2 = lv(); return out; });
ok('חשוך באמצע המשימה', Math.max(...r.d1, ...r.d2) < 0.05, JSON.stringify([r.d1, r.d2])); ok('אחרי טעינת שמירה נקייה — מואר', Math.min(...r.l1) > 0.95, JSON.stringify(r.l1) + (r.a1 ? ' המשימה פעילה' : '')); ok('אחרי הפסקת המשימה — מואר', Math.min(...r.l2) > 0.95, JSON.stringify(r.l2));
await b.close(); server.close && server.close(); process.exit(bad ? 1 : 0);
