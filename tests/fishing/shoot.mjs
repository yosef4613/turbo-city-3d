#!/usr/bin/env node
// צילום דף התצוגה: node tests/fishing/shoot.mjs <תיקיית פלט> "<שם>:<פרמטרים>[:רוחב×גובה]" …
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { createServer } from 'vite';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), out = path.resolve(process.argv[2]); fs.mkdirSync(out, { recursive: true });
const srv = await createServer({ root: ROOT, configFile: false, logLevel: 'error', server: { port: 0, host: '127.0.0.1' }, optimizeDeps: { entries: ['tests/fishing/gallery.html'], include: ['three'] }, cacheDir: path.join(out, '.vite') }); await srv.listen(); const port = srv.httpServer.address().port;
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] }); let bad = 0;
for (const a of process.argv.slice(3)) {
  const [name, qs, sz = '1600x900'] = a.split(':'), [w, h] = sz.split('x').map(Number), p = await b.newPage({ viewport: { width: w, height: h } }), err = [];
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|ReadPixels/.test(m.text())) err.push(m.text().slice(0, 900)); }); p.on('pageerror', (e) => err.push('pageerror ' + e.stack.slice(0, 600)));
  await p.goto(`http://127.0.0.1:${port}/tests/fishing/gallery.html?${qs}`); await p.waitForFunction(() => window.__ready, null, { timeout: 60000 }).catch(() => err.push('timeout'));
  await p.screenshot({ path: path.join(out, name + '.jpg'), type: 'jpeg', quality: 88 }); console.log(name, await p.evaluate(() => [window.__calls, window.__tris, window.__programs].join(' / ')), err.slice(0, 3).join('\n')); bad += err.length; await p.close();
}
await b.close(); await srv.close(); process.exit(bad ? 1 : 0);
