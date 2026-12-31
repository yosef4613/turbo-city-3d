#!/usr/bin/env node
// רכב עם שדרוגים ומדבקות באולם התצוגה: node tests/vehicles/look/tuned.mjs <תיקייה> '<[{"n":"שם","m":"sedan","c":"#...","v":0,"cam":[x,y,z,tx,ty,tz],"custom":{…}}]>'
import { createServer } from 'vite';
import { chromium } from 'playwright';
import fs from 'node:fs';
const out = process.argv[2], L = JSON.parse(process.argv[3]); fs.mkdirSync(out, { recursive: true });
const v = await createServer({ logLevel: 'error', server: { port: 0, host: '127.0.0.1' } }); await v.listen(); const port = v.httpServer.address().port;
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] }), p = await b.newPage({ viewport: { width: 900, height: 560 } }); p.on('pageerror', (e) => console.log('שגיאה', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 600)); });
await p.goto(`http://127.0.0.1:${port}/showroom.html?ui=0&still=1&q=high&t=12`); await p.waitForFunction(() => window.__showroomReady, null, { timeout: 90000 });
for (const q of L) { const r = await p.evaluate(async (q) => { const S = window.__showroom; await S.set({ m: q.m, c: q.c, v: q.v || 0, custom: q.custom || null, door: q.door || 0, lod: q.lod || 0 }); await new Promise((r) => setTimeout(r, q.wait || 900)); await S.set({ v: q.v || 0 }); const { LOOK } = await import('/src/systems/vehicles/geo.js'); return (LOOK.get(q.m) || {}).places; }, q); if (q.log) console.log(q.m, JSON.stringify(r)); else console.log(q.m, r ? Object.keys(r).join(' ') : '—'); await p.screenshot({ path: `${out}/${q.n || q.m}.jpg`, type: 'jpeg', quality: 86 }); }
await b.close(); await v.close(); process.exit(0);
