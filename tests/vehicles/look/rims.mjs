#!/usr/bin/env node
// גיליון של כל החישוקים של המוסך (wheels_shop.js): node tests/vehicles/look/rims.mjs <קובץ.jpg> ['{"fin":"gold","size":"x"}']
import { createServer } from 'vite';
import { chromium } from 'playwright';
const v = await createServer({ logLevel: 'error', server: { port: 0, host: '127.0.0.1' }, optimizeDeps: { include: ['three'] } }); await v.listen(); const port = v.httpServer.address().port;
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] }), p = await b.newPage({ viewport: { width: 1380, height: 1200 } }); p.on('pageerror', (e) => console.log('שגיאה', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 400)); });
await p.route('**/rims_sheet', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' })); await p.goto(`http://127.0.0.1:${port}/rims_sheet`);
const info = await p.evaluate(async (o) => { const m = await import('/tests/vehicles/look/rims_page.js'); return m.sheet(o); }, JSON.parse(process.argv[3] || '{}')); await p.locator('canvas').screenshot({ path: process.argv[2] || 'rims.jpg', type: 'jpeg', quality: 88 }); console.log(info.map((q) => q.join(':')).join(' ')); await b.close(); await v.close(); process.exit(0);
