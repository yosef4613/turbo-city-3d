#!/usr/bin/env node
// כמה הפארק עצמו עולה לפריים (step + frame שלו, בתוך הפריים האמיתי ולא בלולאה חמה), מכמה מקומות. 45 fps, בלי ציור, ממוצע של 10 קבוצות מתוך 12 (בלי הקצוות; השעון בדפדפן מעוגל ל-0.1 מ"ש, וחציון היה קופץ).
//   node tests/perf/funpark_tick.mjs <בנייה> [--shots <תיקייה>] [--max 0.02]      מודדים לבד במכונה
import fs from 'node:fs'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const a = process.argv.slice(2), arg = (k) => (a.includes(k) ? a[a.indexOf(k) + 1] : null), shots = arg('--shots'), max = +(arg('--max') || 0);
// הטיילת מחוץ לשער: מול הפארק, לאורך הרחוב, ומצפון לו; ובתוך הפארק להשוואה (לא נספר ביעד)
const AT = { gate: [905, 1486, -1.57], along: [903, 1530, 0], north: [903, 1330, 3.4], poi: [800, 2000, -0.1], inside: [850, 1492, -1.0] };
const server = await serve(a[0], 0), br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await br.newPage({ viewport: { width: shots ? 1280 : 640, height: shots ? 720 : 360 } }), errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(() => { const P = WebGL2RenderingContext.prototype; window.__ND = 0; for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) { const f = P[k]; P[k] = function (...x) { if (!window.__ND) return f.apply(this, x); }; } });
await page.goto(server.url + '?test&nosave&nomenu&rq=low&tod=12&seed=7' + (shots ? '&rstill' : '')); await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
if (shots) await page.addStyleTag({ content: '.tcui{visibility:hidden!important}' });
let bad = 0;
// --parts: גם כל מתקן, האנשים והדוכנים בנפרד (מיקרו-שניות לפריים)
if (a.includes('--parts')) await page.evaluate(() => { const C = window.__TC3D.api('city').funpark(), O = (window.__PT = {}), w = (o, k, n) => { const f = o && o[k]; if (!f) return; O[n] = 0; o[k] = function (...x) { const t = performance.now(), r = f.apply(this, x); O[n] += performance.now() - t; return r; }; }; for (const R of C.all) { w(R, 'step', R.id + '.s'); w(R, 'draw', R.id + '.d'); } w(C.games, 'draw', 'games.d'); w(C.games, 'step', 'games.s'); for (const f of ['flush', 'key', 'blend', 'direct']) w(C.movers, f, f); w(C.crowd, 'step', 'crowd.s'); w(C.crowd, 'frame', 'crowd.d'); });
// קודם 40 שניות משחק מול השער: אצל שחקן הקוד כבר חם, ובלי זה נמדדת בעיקר ההתחממות
if (!shots) await page.evaluate(async ({ at, WARM }) => { const T = window.__TC3D, P = T.api("player"); window.__ND = 1; if (P.vehicle()) P.exit(true); P.teleport(at[0], at[1], at[2]); for (let i = 0; i < WARM; i++) { T.stepOnly(1 + (i % 3 === 0)); T.render(); if (i % 60 === 0) await new Promise((q) => setTimeout(q, 0)); } }, { at: AT.gate, WARM: +(arg("--warm") || 1800) });
for (const [id, at] of Object.entries(AT).filter(([k]) => !arg("--only") || arg("--only").split(",").includes(k))) {
  const r = await page.evaluate(async ({ at, still }) => {
    const T = window.__TC3D, P = T.api('player'), C = T.api('city').funpark(); window.__ND = still ? 0 : 1; if (P.vehicle()) P.exit(true); P.teleport(at[0], at[1], at[2]); if (P.view) P.view(at[2], 0);
    for (let i = 0; i < (still ? 60 : 200); i++) { T.stepOnly(2); if (i % 10 === 0) await new Promise((q) => setTimeout(q, 0)); } if (still) { T.render(); return null; }
    for (const k in window.__PT || {}) window.__PT[k] = 0; const v = [], cal = { t: 0, n: 0 }; let acc = 0; /* cal — כמה עולה קריאת השעון עצמה, באותו פריים קר */ for (let b = 0; b < 12; b++) { C.clock = { step: 0, steps: 0, frame: 0, frames: 0 }; for (let i = 0; i < 60; i++) { acc += 4 / 3; const k = Math.floor(acc); acc -= k; T.stepOnly(k); T.render(); for (let z = 0; z <= k; z++) { const c0 = performance.now(); if (c0) { cal.t += performance.now() - c0; cal.n++; } } } const c = C.clock; v.push([(c.step + c.frame) / 60, c.step / 60, c.frame / 60]); await new Promise((q) => setTimeout(q, 0)); }
    C.clock = null; v.sort((x, y) => x[0] - y[0]); const mean = [0, 1, 2].map((k) => v.slice(1, 11).reduce((q, x) => q + x[k], 0) / 10); return mean.concat(v[0][0], C.state().dist, C.crowd.stats().far + C.crowd.stats().near, cal.t / 720,  Object.entries(window.__PT || {}).map(([k, x]) => k + ' ' + (x / 0.72).toFixed(0)).join(' · '));
  }, { at, still: !!shots });
  if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: `${shots}/${id}.png` }); continue; }
  if (max && id !== 'inside' && r[0] > max) bad++;
  console.log(`${id.padEnd(7)} ${r[0].toFixed(4)} מ"ש לפריים (צעד ${r[1].toFixed(4)} · פריים ${r[2].toFixed(4)} · הטוב ${r[3].toFixed(4)}) · ${r[4].toFixed(0)} מ' · ${r[5]} אנשים · מתוכם שעון ${r[6].toFixed(4)}`); if (r[7]) console.log('   ' + r[7]);
}
if (errs.length) { bad++; console.log('שגיאות', errs.slice(0, 3)); } await br.close(); if (server.close) server.close(); if (max) console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
