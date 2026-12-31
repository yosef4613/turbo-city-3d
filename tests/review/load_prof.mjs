#!/usr/bin/env node
// לאן הולך זמן הטעינה (מכונה 91): פרופיל של החוט הראשי מהכתובת ועד "מוכן לנהיגה", ‏init ו-prewarm לכל מערכת.
//   node tests/review/load_prof.mjs <בנייה בלי מזעור> [--rate 5.2] [--json קובץ] [--n 40] [--menu — עד מסך הפתיחה] [--rq low — רמה קבועה; בלי: כמו שהמשחק בוחר] [--gaps — איפה מחכים] [--net — ‏20Mbps/40ms]
// ציור מבוטל, מטמון ריק, בלי האטת רשת. ההשוואה בין בניות: שני קבצי ‎--json ל-load_cmp.mjs. "כולל" — כל פונקציה פעם אחת בכל מחסנית.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const argv = process.argv.slice(2), DIST = path.resolve(argv[0]), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const RATE = Number(arg('--rate', 5.2)), N = Number(arg('--n', 40)), out = arg('--json', null);
const marks = new Map();
for (const f of fs.readdirSync(path.join(DIST, 'assets')).filter((x) => x.endsWith('.js') && !x.startsWith('pack_'))) { const m = []; fs.readFileSync(path.join(DIST, 'assets', f), 'utf8').split('\n').forEach((l, i) => { const r = /^\s*\/\/(?:#region)? (?:\S*?\/)??((?:src|node_modules)\/\S+)/.exec(l); if (r) m.push([i, r[1]]); }); marks.set(f, m); }
const src = (cf) => { const f = (cf.url || '').split('/').pop().split('?')[0]; let s = f || 'native'; for (const [i, p] of marks.get(f) || []) { if (i <= cf.lineNumber) s = p; else break; } return s.replace(/^src\/(systems\/)?/, '').replace(/^node_modules\/(three)\/.*/, '$1').replace(/^three-.*\.js$/, 'three').replace(/-[\w-]{8}\.js$/, '.js'); };
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
await page.addInitScript(() => { const P = WebGL2RenderingContext.prototype; for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) P[k] = function () {}; });
const cdp = await page.context().newCDPSession(page);
if (argv.includes('--warm')) { await page.goto(server.url + '?nosave&nomenu'); await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000, polling: 100 }); await page.waitForTimeout(3000); } // ‎--warm: פתיחה שנייה, אחרי שהמטמון התמלא (core/boot_cache.js)
await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
if (argv.includes('--net')) { await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 20 * 125000, uploadThroughput: 625000 }); }
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); await cdp.send('Profiler.start');
await page.goto(server.url + (argv.includes('--menu') ? '' : '?nosave&nomenu' + (arg('--rq', '') ? '&rq=' + arg('--rq', '') : '')), { waitUntil: 'commit' });
if (argv.includes('--menu')) await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => /משחק חדש/.test(b.textContent) && b.offsetParent !== null), null, { timeout: 300000, polling: 100 });
else await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000, polling: 100 });
const wall = await page.evaluate(() => performance.now());
const sysMs = await page.evaluate(() => { const T = window.__TC3D; try { return { q: T.api('render').quality(), init: T.initTimes && T.initTimes(), pre: T.prewarmTimes && T.prewarmTimes() }; } catch { return null; } });
const { profile: P } = await cdp.send('Profiler.stop');
await browser.close(); await server.close();
if (arg('--raw', '')) { for (const n of P.nodes) n.s = src(n.callFrame); fs.writeFileSync(arg('--raw', ''), JSON.stringify(P)); }
const by = new Map(P.nodes.map((n) => [n.id, n])), self = new Map(); P.samples.forEach((id, i) => self.set(id, (self.get(id) || 0) + P.timeDeltas[i] / 1000));
for (const n of P.nodes) { n.k = (n.callFrame.functionName || '(בלי שם)').replace(/\$\d+$/, '') + ' @ ' + src(n.callFrame); for (const c of n.children || []) by.get(c).p = n; }
const inc = {}, slf = {}; let idle = 0;
for (const [id, ms] of self) { const n = by.get(id); if (/^\((idle|root)\)/.test(n.k)) { idle += ms; continue; } slf[n.k] = (slf[n.k] || 0) + ms; const seen = new Set(); for (let q = n; q; q = q.p) if (!seen.has(q.k)) { seen.add(q.k); inc[q.k] = (inc[q.k] || 0) + ms; } }
if (argv.includes('--gaps')) { // איפה החוט הראשי מחכה: רווחים מעל 60 מ"ש, ומה רץ לפניהם ואחריהם
  const isI = (id) => /^\((idle|root|program)\)/.test(by.get(id).k), path0 = (id) => { const l = []; for (let q = by.get(id); q && q.p; q = q.p) if (!/three$|native/.test(q.k)) l.push(q.k); return l.slice(0, 4).join(' ← '); };
  let t = 0, g = 0, prev = null; P.samples.forEach((id, i) => { const d = P.timeDeltas[i] / 1000; t += d; if (isI(id)) g += d; else { if (g > 60) console.log(`${((t - g) / 1000).toFixed(2)} שנ': המתנה ${Math.round(g)} מ"ש\n   לפני: ${prev ? path0(prev) : '-'}\n   אחרי: ${path0(id)}`); g = 0; prev = id; } });
}
const busy = Object.values(slf).reduce((a, b) => a + b, 0), files = {}; for (const k in slf) { const f = k.split(' @ ')[1]; files[f] = (files[f] || 0) + slf[k]; }
console.log(`${(wall / 1000).toFixed(1)} שנ' עד מוכן · החוט הראשי עסוק ${(busy / 1000).toFixed(1)} · פנוי ${(idle / 1000).toFixed(1)}`);
const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${Math.round(v).toString().padStart(6)} ${k}`).join('\n');
if (N > 0) console.log('כולל:\n' + top(inc, N) + '\nעצמי:\n' + top(slf, N));
if (out) fs.writeFileSync(out, JSON.stringify({ sysMs, wall, busy, idle, inc, slf, files }));
