// מספר הגרסה מופיע תמיד על המסך (הבעלים, 23.12): בטעינה, בתפריט, במשחק, בטלפון ובמפה. TC3D_DIST=<תיקיית בנייה>
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIST = path.resolve(process.env.TC3D_DIST || 'dist');
const SHOTS = process.env.TC3D_SHOTS || '';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]).replace(/^\/play\/?/, '/');
  if (u === '/BUILD_ID.txt') { r.writeHead(200, { 'content-type': 'text/plain' }); return r.end('v2.0.8-abcd1234\n'); }
  const f = path.join(DIST, u === '/' ? 'index.html' : u);
  if (!f.startsWith(DIST) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
await new Promise((res) => srv.listen(0, '127.0.0.1', res));
let bad = 0;
const ok = (n, c, x = '') => { console.log((c ? '✓ ' : '✗ ') + n + (c ? '' : ' — ' + x)); if (!c) bad++; };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const look = () => page.evaluate(() => {
  const e = document.getElementById('tc-ver'); if (!e) return null;
  const r = e.getBoundingClientRect(), c = getComputedStyle(e);
  return { text: e.textContent, on: r.width > 20 && r.height > 6 && r.left >= 0 && r.bottom <= innerHeight && c.visibility === 'visible' && +c.opacity > 0.5, z: +c.zIndex, box: [r.left, r.top, r.width, r.height].map(Math.round) };
});
const check = async (n) => { const v = await look(); ok(n, v && v.on && v.text === 'גרסה 2.0.8', JSON.stringify(v)); if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'ver_' + n.replace(/[^א-ת]+/g, '_') + '.png'), timeout: 170000 }); return v; };
await page.goto(`http://127.0.0.1:${srv.address().port}/play/?test=ui&nosave&tod=11`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => (document.getElementById('tc-ver') || {}).textContent, null, { timeout: 60000 });
await check('במסך הטעינה');
await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
const st = (f) => page.evaluate(f);
await st(() => window.__TC3D.step(10));
const v = await check('במשחק');
const hit = await st(() => {
  const a = document.getElementById('tc-ver').getBoundingClientRect(), out = [];
  for (const e of document.querySelectorAll('.tcui .kline, .tcui .district')) { const r = e.getBoundingClientRect(); if (r.width && r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top) out.push(e.className); }
  const m = document.querySelector('.tcui .minimap').getBoundingClientRect(), cx = (m.left + m.right) / 2, cy = (m.top + m.bottom) / 2; // המפה עגולה
  const dx = Math.max(a.left - cx, 0, cx - a.right), dy = Math.max(a.top - cy, 0, cy - a.bottom);
  if (Math.hypot(dx, dy) < m.width / 2) out.push('minimap ' + Math.hypot(dx, dy).toFixed(1) + '/' + (m.width / 2).toFixed(1));
  return out;
});
ok('לא עולה על המפה הקטנה והמקשים', hit.length === 0, JSON.stringify([hit, v && v.box]));
await st(() => { const T = window.__TC3D; T.api('ui').openPhone('home'); T.step(20); });
await check('עם הטלפון');
ok('אין שגיאות', errors.length === 0, errors.slice(0, 3).join(' | '));
await b.close(); srv.close();
process.exit(bad ? 1 : 0);
