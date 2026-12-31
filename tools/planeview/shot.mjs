#!/usr/bin/env node
// צילומי דגמים מהירים בלי המשחק. node tools/planeview/shot.mjs '<JSON של show>' --cams front,side,rear,top,cockpit,under --out <תיקייה> --name <שם> [--L אורך] [--w 1280 --h 720]
// או --cam "x,y,z:tx,ty,tz:fov" (אפשר כמה, מופרדים ב-;). כמה דגמים: כמה JSON. הפלט: JPG אחד לכל מצלמה, או --sheet: גיליון אחד
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createServer } from 'vite'; import { chromium } from 'playwright';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), av = process.argv.slice(2), opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : av[i + 1]; };
const shows = av.filter((a) => a.startsWith('{')).map((a) => JSON.parse(a)), out = path.resolve(opt('out', '/tmp/planeview')), W = +opt('w', 1280), H = +opt('h', 720); fs.mkdirSync(out, { recursive: true });
const CAM = (L, y0 = 0) => ({ front: [[-L * 0.62, L * 0.2 + y0, -L * 0.85], [0, L * 0.09 + y0, 0], 38], side: [[-L * 1.35, L * 0.12 + y0, 0], [0, L * 0.12 + y0, 0], 40], rear: [[L * 0.72, L * 0.26 + y0, L * 0.95], [0, L * 0.1 + y0, L * 0.05], 38], top: [[-L * 0.15, L * 1.4 + y0, L * 0.35], [0, y0, 0], 45], nose: [[-L * 0.17, L * 0.1 + y0, -L * 0.62], [0, L * 0.08 + y0, -L * 0.3], 38], eng: [[-L * 0.34, L * 0.05 + y0 + 0.8, -L * 0.3], [-L * 0.1, L * 0.055 + y0, 0], 38], tail: [[-L * 0.3, L * 0.16 + y0, L * 0.72], [0, L * 0.12 + y0, L * 0.4], 40], under: [[-L * 0.4, y0 - L * 0.3, -L * 0.6], [0, y0 + L * 0.05, 0], 45] });
const server = await createServer({ root: ROOT, configFile: path.join(ROOT, 'vite.config.js'), server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error', cacheDir: path.join(out, '.vite') }); await server.listen(); const port = server.httpServer.address().port;
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); page.setDefaultTimeout(180000);
  page.on('console', (m) => { if (m.type() === 'error') console.log('[error]', m.text().slice(0, 700)); }); page.on('pageerror', (e) => console.log('[pageerror]', (e.stack || e.message).slice(0, 700)));
  await page.goto(`http://127.0.0.1:${port}/tools/planeview/index.html`); await page.waitForFunction(() => window.viewReady);
  for (const [n, o] of shows.entries()) {
    const name = opt('name', o.id) + (shows.length > 1 ? '_' + (o.id || n) : ''), c = CAM(+opt('L', o.L || 14), o.air || 0);
    const cams = opt('cam') ? opt('cam').split(';').map((s, i) => { const [p, t, f] = s.split(':'); return ['c' + i, [p.split(',').map(Number), t.split(',').map(Number), +f || 40]]; }) : opt('cams', 'front,side,rear').split(',').map((k) => [k, c[k]]);
    await page.evaluate(([p, t, f]) => window.cam(p, t, f), cams[0][1]); const s = await page.evaluate((q) => window.show(q), o); console.log(o.id, JSON.stringify(s));
    if (av.includes('--sil')) await page.evaluate(() => window.sil(true)); if (opt('eval')) console.log('eval', JSON.stringify(await page.evaluate(opt('eval'))));
    for (const [k, q] of cams) { const r = await page.evaluate(([p, t, f]) => { window.cam(p, t, f); window.snap(); return window.snap(); }, q); const file = path.join(out, `${name}_${k}.jpg`); fs.writeFileSync(file, Buffer.from(r.url.split(',')[1], 'base64')); console.log(file, r.tris, r.calls); }
  }
} finally { await browser.close(); await server.close(); }
