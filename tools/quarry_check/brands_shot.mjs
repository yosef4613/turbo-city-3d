// brands_shot.mjs — מריץ שרת קטן על שורש המאגר, פותח את tools/quarry_check/brands.html ב-Chromium ומצלם.
// usage: node tools/quarry_check/brands_shot.mjs <תיקיית צילומים> [set ...]   (set: brands teams liveries zoom:<kind>:<size>:<ids>)
// מדפיס לכל set: מספר הציורים, הבעיות (לא צויר / ריק), וזמן; ושומר <set>_grid.png ו-<set>_report.json בתיקיית הצילומים.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const OUT = path.resolve(process.argv[2] || 'shots');
const SETS = process.argv.slice(3).length ? process.argv.slice(3) : ['brands', 'teams', 'liveries'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8' };
fs.mkdirSync(OUT, { recursive: true });

const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
const PORT = 20000 + Math.floor(Math.random() * 20000);
await new Promise(r => server.listen(PORT, '127.0.0.1', r));
const port = PORT;
const browser = await chromium.launch();
let fail = 0;
for (const spec of SETS) {
  const page = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
  const errs = []; page.on('pageerror', e => errs.push(String(e))); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  let url, name;
  if (spec.startsWith('zoom:')) { const [, kind, size, ...rest] = spec.split(':'), ids = rest.join(':'); url = `set=zoom&kind=${kind}&size=${size}&ids=${ids}`; name = `${kind}_zoom${size}`; }
  else { url = `set=${spec}`; name = `${spec}_grid`; }
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/tools/quarry_check/brands.html?${url}`);
  await page.waitForFunction(() => window.__done === true, null, { timeout: 600000 });
  const rep = await page.evaluate(() => window.__report);
  const status = await page.textContent('#status');
  await page.screenshot({ path: path.join(OUT, name + '.png'), fullPage: true });
  fs.writeFileSync(path.join(OUT, name + '_report.json'), JSON.stringify(rep, null, 1));
  const bad = rep.filter(r => !r.ok || r.colors < 2);
  fail += bad.length + errs.length;
  console.log(`${name}: ${status} · ${((Date.now() - t0) / 1000).toFixed(1)}s` + (bad.length ? '\n  בעיות: ' + bad.map(r => r.key + (r.err ? ' (' + r.err + ')' : '')).join(', ') : '') + (errs.length ? '\n  שגיאות: ' + errs.slice(0, 5).join(' | ') : ''));
  await page.close();
}
await browser.close(); server.close();
process.exit(fail ? 1 : 0);
