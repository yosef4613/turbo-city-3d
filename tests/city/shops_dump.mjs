#!/usr/bin/env node
// שומר את כל החנויות והדלתות של העיר לקובץ, בשביל tools/shop_plan.mjs ולטבלת "לפני ואחרי" (r9-shops).
//   node tests/city/shops_dump.mjs <out.json>        TC3D_DIST=<תיקיית build>
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const s = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 640, height: 360 } });
await p.goto(s.url + '?test&nosave&nomenu&quality=low&tod=12'); await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 300000 });
const r = await p.evaluate(() => { const T = window.__TC3D, C = T.api('city'); T.step(30); const I = C.inside(); return { shops: C.shops(), open: I.open(), all: I.doors().length, biz: T.api('economy').businesses().map((q) => ({ id: q.id, brand: q.brand, total: q.total, building: q.building, income: q.income, price: q.price })) }; });
fs.writeFileSync(process.argv[2] || 'shops.json', JSON.stringify(r)); console.log(`${r.shops.length} חנויות, ${r.all} דלתות, ${r.open.length} פתוחות`);
await b.close(); await s.close(); process.exit(0);
