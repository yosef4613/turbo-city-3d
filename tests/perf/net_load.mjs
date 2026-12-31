#!/usr/bin/env node
// טעינה ברשת אמיתית (r8-light): השרת מגיש כמו באתר (gzip), והרוחב של כל החיבורים יחד מוגבל. כולל ה-Workers, ש-‎--net של load_prof לא רואה.
// node tests/perf/net_load.mjs <בנייה> [--mbps 20] [--ms 40] [--runs 1] [--save קובץ.json — localStorage] [--files] [--again — גם פתיחה שנייה] — זמן עד התפריט, כמה ירד עד אז, ומה הכי גדול
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { chromium } from 'playwright';
const [dist, ...a] = process.argv.slice(2), arg = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d), RATE = +arg('--mbps', 20) * 125000, LAT = +arg('--ms', 40), Z = new Map();
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };
for (let run = 0; run < +arg('--runs', 1); run++) {
  const Q = [], log = []; let sent = 0; const t0 = Date.now();
  const tick = setInterval(() => { // כל 10 מ"ש: המכסה מתחלקת שווה בין החיבורים הפתוחים
    let left = RATE / 100; while (left > 1 && Q.length) { const n = Q.length, part = Math.max(1024, Math.ceil(left / n)); for (let i = 0; i < n && left > 0; i++) { const q = Q.shift(), k = Math.min(part, q.b.length - q.o, Math.ceil(left)); q.r.write(q.b.subarray(q.o, q.o + k)); q.o += k; left -= k; sent += k; if (q.o < q.b.length) Q.push(q); else { q.r.end(); log.push([q.b.length, Date.now() - t0, q.p]); } } }
  }, 10);
  const srv = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(path.resolve(dist), p);
    if (!f.startsWith(path.resolve(dist)) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
    if (!Z.has(f)) Z.set(f, zlib.gzipSync(fs.readFileSync(f), { level: 6 })); const b = Z.get(f);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'text/plain; charset=utf-8', 'Content-Encoding': 'gzip', 'Content-Length': b.length, 'Cache-Control': 'max-age=600' }); setTimeout(() => Q.push({ r: res, b, o: 0, p }), LAT); });
  await new Promise((r) => srv.listen(0, r));
  const br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), page = await br.newPage({ viewport: { width: 640, height: 360 } });
  await page.addInitScript((s) => { const P = WebGL2RenderingContext.prototype; for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) P[k] = function () {}; if (s && !localStorage.length) for (const k in s) localStorage.setItem(k, s[k]); }, a.includes('--save') ? JSON.parse(fs.readFileSync(arg('--save'), 'utf8')) : null);
  await page.goto(`http://localhost:${srv.address().port}/`, { waitUntil: 'commit' });
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => /משחק חדש/.test(b.textContent) && b.offsetParent !== null), null, { timeout: 180000, polling: 100 });
  console.log(`תפריט אחרי ${((Date.now() - t0) / 1000).toFixed(1)} שנ' · ירדו ${(sent / 1048576).toFixed(1)} מ"ב ב-${log.length} קבצים (${arg('--mbps', 20)} מגה-ביט)`);
  if (a.includes('--again')) { // פתיחה שנייה באותו דפדפן, כמו שחקן שחוזר: הקבצים במטמון של הדפדפן, והחישובים ב-boot_cache
    await page.waitForTimeout(12000); const b0 = sent; await page.goto('about:blank'); const t2 = Date.now(); await page.goto(`http://localhost:${srv.address().port}/`, { waitUntil: 'commit' });
    await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => /משחק חדש/.test(b.textContent) && b.offsetParent !== null), null, { timeout: 180000, polling: 100 });
    console.log(`  פתיחה שנייה: ${((Date.now() - t2) / 1000).toFixed(1)} שנ' · ירדו ${((sent - b0) / 1048576).toFixed(1)} מ"ב`);
  }
  if (a.includes('--files')) for (const [n, t, p] of log.sort((x, y) => y[0] - x[0]).slice(0, 45)) console.log(`${(n / 1024).toFixed(0).padStart(6)} ק"ב  ${(t / 1000).toFixed(1).padStart(5)} שנ'  ${p}`);
  clearInterval(tick); await br.close(); srv.closeAllConnections(); srv.close();
}
