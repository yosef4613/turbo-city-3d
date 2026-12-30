#!/usr/bin/env node
// זיכרון בכניסות, ביציאות ובעבודות (r8-smooth): אותם מקומות שוב ושוב, ואחרי כל סיבוב — מה נשאר חי אחרי איסוף. בלי ציור.
// הסיבוב הראשון בונה דברים שנשמרים בכוונה; מה שגדל מהסיבוב השני והלאה הוא דליפה.   node tests/perf/mem_loop.mjs [--n 5] [--q low] [--what in,jobs] [--ids mall,home] [--who]   (TC3D_DIST)
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d), WHAT = arg('--what', 'in,jobs').split(',');
const server = await serve(process.env.TC3D_DIST || 'dist', 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(() => {
  const P = WebGL2RenderingContext.prototype, no = function () {};
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear', 'blitFramebuffer']) P[k] = no;
  // מי יצר כל טקסטורה וחוצץ שעוד חיים בכרטיס (--who)
  window.__live = new Map(); window.__cyc = 0;
  for (const [mk, del, k] of [['createTexture', 'deleteTexture', 'טקסטורה'], ['createBuffer', 'deleteBuffer', 'חוצץ']]) {
    const c = P[mk], d = P[del];
    P[mk] = function () { const t = c.call(this); window.__live.set(t, [k, window.__cyc, new Error().stack]); return t; };
    P[del] = function (t) { window.__live.delete(t); return d.call(this, t); };
  }
  Error.stackTraceLimit = 40;
  // המידות: הטקסטורה שקשורה עכשיו
  let bound = null; const bt = P.bindTexture, ts = P.texStorage2D; P.bindTexture = function (t, x) { bound = x; return bt.call(this, t, x); };
  P.texStorage2D = function (t, l, f, w, h) { const e = bound && window.__live.get(bound); if (e) e[0] += ` ${w}×${h} (0x${f.toString(16)})`; return ts.call(this, t, l, f, w, h); };
  const ge = P.getExtension; P.getExtension = function (n) { const x = ge.call(this, n); if (x && n === 'WEBGL_multi_draw') { const X = Object.getPrototypeOf(x); for (const k of Object.getOwnPropertyNames(X)) if (/^multiDraw/.test(k)) X[k] = no; } return x; };
});
await page.goto(server.url + `?test&run&realidle&nosave&nomenu&rq=${arg('--q', 'low')}&tod=12&seed=3`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 200000 });
const cdp = await page.context().newCDPSession(page);
await page.waitForTimeout(3000);
const mem = async () => { await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage'); const u = await cdp.send('Runtime.getHeapUsage');
  const i = await page.evaluate(() => { const r = window.__TC3D.api('render').renderer().info; let n = 0; window.__TC3D.api('render').scene().traverse(() => n++); return { geo: r.memory.geometries, tex: r.memory.textures, prog: r.programs.length, objects: n }; });
  return { heap: +(u.usedSize / 1048576).toFixed(1), buffers: +((u.backingStorageSize || 0) / 1048576).toFixed(1), ...i }; };
const rows = [];
console.log('התחלה', JSON.stringify(await mem()));
for (let c = 1; c <= Number(arg('--n', 5)); c++) {
  const t0 = Date.now();
  await page.evaluate((c) => { window.__cyc = c; }, c);
  const bad = await page.evaluate(async ([WHAT, IDS]) => {
    const T = window.__TC3D, A = (i) => T.api(i), P = A('player'), wait = (ms) => new Promise((r) => setTimeout(r, ms)), bad = [];
    const until = async (f, ms) => { const t = performance.now(); while (!f() && performance.now() - t < ms) await wait(40); return f(); };
    try { A('police').clear('perf'); } catch { /* */ }
    if (WHAT.includes('in')) {
      if (P.mode() === 'drive') P.exit();
      const C = A('city');
      for (const id of IDS.filter((q) => C.rooms().has(q))) { try { await C.rooms().enter(id); await wait(400); C.rooms().exit(); await wait(500); } catch (e) { bad.push(id + ' ' + e.message); } }
      for (const [k, X] of [['mall', () => C.mall()], ['terminal', () => C.terminal()], ['home', () => ({ enter: () => A('home').enter(), exit: () => A('home').exit(), inside: () => A('home').inside() })],
        ['skytower', () => C.skytower()], ['synagogue', () => { const q = C.synagogue(); return { enter: () => q.enter(), exit: () => q.exit(), inside: () => q.state() === 'in' }; }], ['neighbor', () => { const q = A('home').neighbor; return { enter: () => q.enter(), exit: () => q.exit(), inside: () => A('home').inside() || q.inside?.() }; }],
        ['garage', () => { const G = A('growth').interior(), id = G.places()[0].id; return { enter: () => G.enter(id), exit: () => G.exit(), inside: () => !!G.inside() }; }]].filter((q) => IDS.includes(q[0]))) {
        const I = X(); try { I.enter(k === 'skytower' ? 'lobby' : undefined); if (!await until(() => !!I.inside(), 30000)) bad.push(k + ' לא נכנס'); await wait(400); I.exit(); await until(() => !I.inside(), 5000); await wait(500); } catch (e) { bad.push(k + ' ' + e.message); }
      }
    }
    if (WHAT.includes('jobs')) {
      const M = A('missions');
      for (const id of ['jobs:delivery', 'jobs:taxi', 'jobs:tow']) try { A('economy').unlock(id); } catch { /* */ }
      for (const j of ['delivery', 'taxi', 'tow']) { try { if (!M.startJob(j)) bad.push(j + ' לא התחיל'); await wait(2500); M.abort(); await wait(1200); } catch (e) { bad.push(j + ' ' + e.message); } }
    }
    await wait(1500); return bad;
  }, [WHAT, arg('--ids', 'hospital,police,fire,mall,terminal,home').split(',')]);
  const m = await mem(); rows.push(m);
  console.log(`סיבוב ${c} (${((Date.now() - t0) / 1000).toFixed(0)} שנ')`, JSON.stringify(m), bad.length ? bad.join(' | ') : '');
}
const d = (k) => (rows[rows.length - 1][k] - rows[1][k]) / Math.max(1, rows.length - 2);
console.log(`גידול לסיבוב מהשני והלאה: ערימה ${d('heap').toFixed(2)} מ"ב · מאגרים ${d('buffers').toFixed(2)} מ"ב · גאומטריות ${d('geo').toFixed(1)} · טקסטורות ${d('tex').toFixed(1)} · עצמים ${d('objects').toFixed(1)}`);
if (argv.includes('--who')) {
  const L = await page.evaluate((n) => { const m = {}; for (const [k, c, st] of window.__live.values()) { if (c < 2 || c > n - 1) continue; const s = k + ': ' + st.split('\n').slice(2).map((l) => (/at (?:async )?(?:Object\.)?([\w.$<>]+)/.exec(l) || [])[1]).filter((x) => x && !/^(WebGL|SingleUniform|setProgram|render|Object|uploadTexture|initTexture)/.test(x)).slice(0, 12).join(' < '); (m[s] = m[s] || []).push(c); } return m; }, rows.length);
  console.log('נוצרו בסיבובים 2 עד הלפני אחרון, ועוד חיים:');
  for (const [k, v] of Object.entries(L).sort((a, b) => b[1].length - a[1].length).slice(0, 14)) console.log(`  ×${v.length} (סיבובים ${[...new Set(v)].join(',')}) ${k.slice(0, 330)}`);
}
if (errs.length) console.log('שגיאות: ' + errs.slice(0, 3).join(' | '));
await browser.close(); await server.close();
