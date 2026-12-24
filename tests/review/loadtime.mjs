#!/usr/bin/env node
// זמן טעינה ברשת מדומה ובמעבד מואט: עד מסך הפתיחה (כתובת רגילה, הכפתור "משחק חדש" נראה) ועד שהמשחק מוכן לנהיגה (ready).
//   TC3D_DIST=… node tests/review/loadtime.mjs [--mbps 20] [--rtt 40] [--rate 5.2]
// קריאות הציור מבוטלות (זמן הציור ב-SwiftShader לא מייצג). מטמון ריק בכל ריצה.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const MBPS = Number(arg('--mbps', 20)), RTT = Number(arg('--rtt', 40)), RATE = Number(arg('--rate', 5.2));
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
async function once(query, wait) {
  const ctx = await browser.newContext({ viewport: { width: 640, height: 360 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => { const P = WebGL2RenderingContext.prototype; for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) P[k] = function () {}; const ge = P.getExtension; P.getExtension = function (n) { const e = ge.call(this, n); if (e && n === 'WEBGL_multi_draw' && !e.__off) { e.__off = 1; for (const k of ['multiDrawArraysWEBGL', 'multiDrawElementsWEBGL', 'multiDrawArraysInstancedWEBGL', 'multiDrawElementsInstancedWEBGL']) e[k] = function () {}; } return e; }; });
  const cdp = await ctx.newCDPSession(page);
  let bytes = 0;
  await cdp.send('Network.enable'); cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: RTT, downloadThroughput: MBPS * 125000, uploadThroughput: 5 * 125000 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
  await page.goto(server.url + query, { waitUntil: 'commit' });
  await wait(page);
  const t = await page.evaluate(() => performance.now());
  await ctx.close();
  return { sec: +(t / 1000).toFixed(1), mb: +(bytes / 1048576).toFixed(1) };
}
const menu = await once('', (p) => p.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => /משחק חדש/.test(b.textContent) && b.offsetParent !== null), null, { timeout: 600000, polling: 200 }));
const ready = await once('?nosave&nomenu', (p) => p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 600000, polling: 200 }));
console.log('LT ' + JSON.stringify({ menu: menu.sec, menuMB: menu.mb, ready: ready.sec, readyMB: ready.mb }));
await browser.close(); await server.close();
process.exit(0);
