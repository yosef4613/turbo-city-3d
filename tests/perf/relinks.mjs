#!/usr/bin/env node
// תוכניות שיידר שמהודרות שוב (r8-smooth): נכנסים ויוצאים מכמה מבנים, וסופרים linkProgram. בסיבוב השני אסור שתהיה אף אחת:
// כל השיידרים של המבנים כבר הודרו. בלי ציור. נכשל אם הודרו.   node tests/perf/relinks.mjs [--q low] [--ids hospital,police,fire]   (TC3D_DIST)
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const server = await serve(process.env.TC3D_DIST || 'dist', 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(() => {
  const P = WebGL2RenderingContext.prototype, L = P.linkProgram; window.__links = 0;
  P.linkProgram = function (p) { window.__links++; return L.call(this, p); };
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear', 'blitFramebuffer']) P[k] = function () {};
});
await page.goto(server.url + `?test&run&realidle&nosave&nomenu&rq=${arg('--q', 'low')}&tod=12&seed=3`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 200000 });
await page.waitForTimeout(3000);
let bad = 0;
for (const round of [1, 2]) for (const id of arg('--ids', 'hospital,police,fire').split(',')) {
  const r = await page.evaluate(async (id) => {
    const T = window.__TC3D, R = T.api('city').rooms(), n0 = window.__links, p0 = T.api('render').renderer().info.programs.length;
    try { T.api('police').clear('perf'); } catch { /* */ }
    if (T.api('player').mode() === 'drive') T.api('player').exit();
    const ok = await R.enter(id); await new Promise((r) => setTimeout(r, 1500)); R.exit(); await new Promise((r) => setTimeout(r, 1500));
    return { ok, links: window.__links - n0, programs: [p0, T.api('render').renderer().info.programs.length] };
  }, id);
  if (round === 2) bad += r.links; if (!r.ok) bad++;
  console.log(`סיבוב ${round} ${id}: ${JSON.stringify(r)}`);
}
await browser.close(); await server.close();
console.log(bad || errs.length ? `✗ הידורים חוזרים בסיבוב השני: ${bad} ${errs.slice(0, 3).join(' | ')}` : '✓ אפס הידורים בסיבוב השני');
process.exitCode = bad || errs.length ? 1 : 0;
