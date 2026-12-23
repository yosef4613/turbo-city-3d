#!/usr/bin/env node
// הצינור החדש של medium/high נשבר בכוונה (‏?pipefail=…) — המשחק ממשיך בצינור הישן, עם תמונה, בלי מסך שחור (r4-fast2x).
//   link — שיידר שלא נקשר · throw — חריגה בציור · black — כל התמונה שחורה · rect — מלבן שחור על 80% מהמסך
// ובמצב תקין (יום, לילה, פנים) — אף פעם לא עוברים. node tests/perf/gpu/pipe_fallback.mjs  ‏(TC3D_DIST — בנייה אחרת)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
// ‏--only fault,ok,mem — חלק מהבדיקות (כל קבוצה ~דקה)
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : ['fault', 'ok', 'mem'];
const has = (g) => ONLY.includes(g);
let fails = 0;
const ok = (n, c, i = '') => { if (!c) fails++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
async function run(params, { inside = false, context = null, envCheck = false } = {}) {
  const page = await (context || browser).newPage(context ? undefined : { viewport: { width: 240, height: 135 }, deviceScaleFactor: 1.25 });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  await page.goto(server.url + '?test&nomenu&nosave&rstill&rsoft=0&rq=high&rweak=1&weather=clear&' + params);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 120000 });
  const r = await page.evaluate(async ({ inside, envCheck }) => {
    const r0 = Number(new URLSearchParams(location.search).get('tod')), T = window.__TC3D, R = T.api('render'), ren = R.renderer(), gl = ren.getContext();
    const nap = () => new Promise((s) => setTimeout(s, 5));
    if (inside) {
      const o = T.api('city').mall(), P = T.api('player');
      if (P.mode() === 'drive') { P.exit(); T.step(40); }
      const pr = Promise.resolve(o.enter()).catch(() => 0);
      for (let i = 0; i < 400 && !o.inside(); i++) { await new Promise((s) => setTimeout(s, 50)); if (i % 5 === 4) T.step(2); }
      await Promise.race([pr, nap()]);
    }
    const black = () => { const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); let n = 0; for (let i = 0; i < b.length; i += 4) if (b[i] + b[i + 1] + b[i + 2] <= 3) n++; return n / (w * h); };
    let at = -1;
    for (let i = 0; i < 50; i++) { T.render(); await nap(); if (at < 0 && T.state().render.pipe !== 'new') at = i + 1; }
    // עדכון פרוס של מפת הסביבה (שעה קדימה בצעד קטן) — בלי אף תוכנית חדשה
    const n0 = ren.info.programs.length, ids = new Set(ren.info.programs.map((p) => p.id)), c = T.api('core');
    T.step(2); if (envCheck) c.setTime((window.__TC3D.state().time?.tod ?? r0) + 0.3); for (let i = 0; i < (envCheck ? 60 : 0); i++) T.render();
    const fresh = ren.info.programs.filter((p) => !ids.has(p.id) && /PMREM|Sky/.test(p.name)).map((p) => p.name);
    const x0 = T.state().player; T.render(); const b = black();
    T.step(20); T.render();
    const s = T.state().render;
    return { fresh, pipe: s.pipe, fault: s.pipeFault, checks: s.pipeChecks, at, black: b, calls: s.calls, api: R.pipe && R.pipe().name, inside: inside ? T.api('city').mall().inside() : null, x0: !!x0, w: ren.domElement.width };
  }, { inside, envCheck });
  await page.close();
  return { ...r, errs };
}
if (has('fault')) for (const k of ['link', 'throw', 'black', 'rect']) {
  const r = await run('tod=12&pipefail=' + k);
  ok(`תקלה בכוונה (${k}): עוברים לצינור הישן, ויש תמונה`, r.pipe === 'old' && !!r.fault && r.black < 0.1 && r.calls > 20 && (k !== 'link' || (/לא נקשר/.test(r.fault) && r.at === 1)), `${r.fault} · אחרי ${r.at} פריימים · ${(r.black * 100).toFixed(0)}% שחור`);
}
if (has('ok')) for (const [n, p, o] of [['יום', 'tod=12', { envCheck: true }], ['לילה', 'tod=2'], ['פנים', 'tod=22', { inside: true }]]) {
  const r = await run(p, o);
  ok(`תקין (${n}): נשארים בצינור החדש, והבדיקה רצה`, r.pipe === 'new' && r.checks >= 3 && r.errs.length === 0 && r.fresh.length === 0 && (!(o && o.inside) || r.inside), `${r.checks} בדיקות · ${(r.black * 100).toFixed(0)}% שחור ${r.fresh.join()} ${r.errs.slice(0, 2).join(' | ')}`);
}
if (has('mem')) {
  const context = await browser.newContext({ viewport: { width: 240, height: 135 }, deviceScaleFactor: 1.25 });
  await run('tod=12&pipemem&pipefail=black', { context });
  const a = await run('tod=12&pipemem', { context }), b = await run('tod=12&pipemem&pipe=new', { context });
  ok('נכשל פעם אחת: בטעינה הבאה ישר לישן, ו-?pipe=new מנסה שוב', a.pipe === 'old' && a.at === 1 && /מהפעם הקודמת/.test(a.fault) && b.pipe === 'new', a.fault);
  await context.close();
}
if (has('ok')) { const r = await run('tod=12&pipe=old'); ok('‏?pipe=old — הצינור הישן ביד', r.pipe === 'old' && !r.fault && r.errs.length === 0, r.errs.slice(0, 2).join(' | ')); }
await browser.close(); await server.close();
console.log(fails ? `נכשלו ${fails}` : 'הכול עבר');
process.exit(fails ? 1 : 0);
