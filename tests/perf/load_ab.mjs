#!/usr/bin/env node
// זמן הפתיחה כמו אצל השחקן: פתיחה קרה, ואחריה פתיחות חמות באותו פרופיל של דפדפן (מטמון הרשת, הקוד המהודר, IndexedDB ו-localStorage נשמרים ביניהן).
// node tests/perf/load_ab.mjs <בנייה> [--save קובץ.json — localStorage] [--warm 2] [--rate 1 — האטת מעבד] [--mbps 0 — בלי הגבלה] [--rq low] [--json קובץ.jsonl] [--label שם] [--sys]
// לכל פתיחה: עד התפריט, לפי שלבים (נתונים, מערכות, הכנה, התייצבות), מ"ב מהרשת, כמה זמן הפס עמד על אותו אחוז, ועצירות ב-15 השניות שאחרי הכניסה.
// בלי ‎--expose-gc: עם gc חשוף המשחק מפעיל אותו אחרי כל מערכת (core/systems.js · heapNow), והטעינה מתארכת בכמה שניות.
// הציור עצמו מבוטל (אין כרטיס מסך במכונה), הידור השיידרים אמיתי. מודדים לבד במכונה, ולסירוגין בין בניות.
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib'; import { chromium } from 'playwright';
const [dist, ...a] = process.argv.slice(2), arg = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d), ROOT = path.resolve(dist), MB = +arg('--mbps', 0), Z = new Map(), Q = []; let sent = 0;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  if (!Z.has(f)) Z.set(f, zlib.gzipSync(fs.readFileSync(f), { level: 6 })); const b = Z.get(f), tag = `"${b.length}"`, h = { 'Cache-Control': /\.html$/.test(f) ? 'no-cache' : 'max-age=86400', ETag: tag };
  if (req.headers['if-none-match'] === tag) { res.writeHead(304, h); res.end(); return; }
  sent += b.length; res.writeHead(200, { ...h, 'Content-Type': MIME[path.extname(f)] || 'text/plain; charset=utf-8', 'Content-Encoding': 'gzip', 'Content-Length': b.length });
  if (!MB) res.end(b); else setTimeout(() => Q.push({ r: res, b, o: 0 }), 40);
});
if (MB) setInterval(() => { let left = MB * 1250; while (left > 1 && Q.length) { const n = Q.length, part = Math.max(1024, Math.ceil(left / n)); for (let i = 0; i < n && left > 0; i++) { const q = Q.shift(), k = Math.min(part, q.b.length - q.o, Math.ceil(left)); q.r.write(q.b.subarray(q.o, q.o + k)); q.o += k; left -= k; if (q.o >= q.b.length) q.r.end(); else Q.push(q); } } }, 10).unref();
await new Promise((r) => srv.listen(0, r));
const URL0 = `http://localhost:${srv.address().port}/` + (arg('--rq') ? '?rq=' + arg('--rq') : ''), dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'tc3d-load-')), save = arg('--save') ? JSON.parse(fs.readFileSync(arg('--save'), 'utf8')) : null;
let bad = 0;
for (let run = 0; run <= +arg('--warm', 2); run++) {
  const br = await chromium.launchPersistentContext(dir, { viewport: { width: 640, height: 360 }, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] }), page = br.pages()[0] || (await br.newPage()), errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.addInitScript((s) => {
    const P = WebGL2RenderingContext.prototype; for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) P[k] = function () {};
    if (s && !localStorage.getItem('__seed')) { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); localStorage.setItem('__seed', '1'); }
    window.__LT = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__LT.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
    window.__BAR = []; const t = setInterval(() => { const b = document.querySelector('.ld-bar i'); if (!b) return; const w = (new DOMMatrix(getComputedStyle(b).transform).a).toFixed(2), L = window.__BAR; if (!L.length || L[L.length - 1][1] !== w) L.push([performance.now(), w, document.querySelector('.ld-msg')?.textContent]); if (document.body.dataset.state === 'ready') { window.__READY = performance.now(); clearInterval(t); } }, 16);
  }, save);
  if (a.includes('--bare')) await page.addInitScript(() => { delete window.DecompressionStream; window.__BARE = 1; }); // בלי הלוגו החי של מסך הטעינה — כמה הוא עולה
  if (+arg('--rate', 1) > 1) { const c = await br.newCDPSession(page); await c.send('Emulation.setCPUThrottlingRate', { rate: +arg('--rate', 1) }); }
  sent = 0; await page.goto(URL0, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__READY && [...document.querySelectorAll('button')].some((b) => /משחק חדש/.test(b.textContent) && b.offsetParent !== null), null, { timeout: 240000, polling: 50 });
  const mb = sent / 1e6; await page.waitForTimeout(run ? 15000 : 8000);
  const r = await page.evaluate(() => {
    const k = Object.keys(localStorage).find((q) => /loadprof/.test(q)), p = JSON.parse(localStorage.getItem(k)), B = window.__BAR, q = p.data ? p : p.v || p; let stuck = 0, at = '';
    for (let i = 0; i < B.length; i++) { const d = (B[i + 1] ? B[i + 1][0] : window.__READY) - B[i][0]; if (d > stuck) { stuck = d; at = B[i][1] + ' ' + B[i][2]; } }
    const L = window.__LT.filter((e) => e[0] > window.__READY + 200);
    return { ready: window.__READY, first: B[0] && B[0][0], data: q.data, sys: q.sys, prewarm: q.prewarm, settle: q.settle, stuck, at, late: L.length, lateAt: L.map((e) => [Math.round(e[0] - window.__READY), Math.round(e[1])]), lateMax: Math.max(0, ...L.map((e) => e[1])), heap: performance.memory.usedJSHeapSize / 1e6 };
  });
  const S = Object.entries(r.sys).sort((x, y) => y[1] - x[1]), row = { label: arg('--label', path.basename(dist)), run: run ? 'warm' : 'cold', save: !!save, rate: +arg('--rate', 1), mb, ...r, errs };
  console.log(`${row.label} ${row.run} · עד התפריט ${(r.ready / 1000).toFixed(2)} שנ' · עד הקוד ${Math.round(r.ready - r.data - r.prewarm - r.settle - S.reduce((s, x) => s + x[1], 0))} · נתונים ${r.data} · מערכות ${S.reduce((s, x) => s + x[1], 0)} · הכנה ${r.prewarm} · התייצבות ${r.settle} · ${mb.toFixed(1)} מ"ב · הפס עמד ${Math.round(r.stuck)} (${r.at}) · עצירות אחרי ${r.late}, עד ${Math.round(r.lateMax)} · ערימה ${Math.round(r.heap)}`);
  if (a.includes('--sys')) console.log('   ' + S.map((x) => x.join(' ')).join(' · '));
  if (errs.length) { bad = 1; console.log('✗ ' + errs.slice(0, 2)); }
  if (arg('--json')) fs.appendFileSync(arg('--json'), JSON.stringify(row) + '\n');
  await br.close();
}
fs.rmSync(dir, { recursive: true, force: true }); srv.close(); process.exit(bad);
