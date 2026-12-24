#!/usr/bin/env node
// לאן הולך זמן המעבד של הציור (r4-stall-gc): כמה בניות באותו דפדפן, לסירוגין, כמו cpu_ab.mjs — ובנוסף פירוק של renderer.render:
// מטריצות, hooks (הסתרה, רמות פירוט, מטילי צל), projectObject ("p: project"), מפת הצל, קריאות הציור; כמה עצמים נראים, וכמה מבנים של V8
//   node tests/perf/render_parts.mjs שם=תיקייה שם=תיקייה … [--q low] [--rounds 6] [--sec 6] [--k 3]
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const av = process.argv.slice(2), arg = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d);
const B = av.filter((a) => /^[^-].*=/.test(a)).map((a) => a.split('=')), Q = arg('--q', 'low'), ROUNDS = +arg('--rounds', 10), SEC = +arg('--sec', 8), K = +arg('--k', 3), TH = +arg('--th', 25), PROF = av.includes('--prof');
const ROUTE = arg('--route', 'city_square,old_town_market,mall,hospital,city_square').split(',');
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc --allow-natives-syntax'] });
const P = [];
for (const [name, dir] of B) {
  const srv = await serve(dir, 0), page = await browser.newPage({ viewport: { width: 640, height: 360 } }); page.setDefaultTimeout(900000);
  await page.addInitScript(() => { const G = WebGL2RenderingContext.prototype; for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear', 'blitFramebuffer']) G[n] = function () {};
    const ge = G.getExtension; G.getExtension = function (n) { const e = ge.call(this, n); if (e && n === 'WEBGL_multi_draw' && !e.__off) { e.__off = 1; for (const k in Object.getPrototypeOf(e)) if (/^multiDraw/.test(k)) e[k] = function () {}; } return e; }; });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const t0 = Date.now(); await page.goto(`${srv.url}?test&realidle&rstill&nomenu&nosave&rsoft=0&rq=${Q}&tod=12&seed=3`); await page.waitForFunction(() => document.body.dataset.state === 'ready');
  const load = (Date.now() - t0) / 1000;
  await page.evaluate(({ ROUTE, K }) => {
    const T = window.__TC3D, A = (i) => T.api(i), Pl = A('player'), V = A('vehicles'), C = A('city'), W = A('world'), pts = [];
    const ids = ROUTE.map((i) => W.poi(i)).filter(Boolean); for (let i = 0; i + 1 < ids.length; i++) for (const p of C.route({ x: ids[i].x, z: ids[i].z }, { x: ids[i + 1].x, z: ids[i + 1].z }) || []) pts.push([p[0], p[1]]);
    const posOf = Pl.position.bind(Pl); let on = false; Pl.position = (...a) => { const o = posOf(...a); if (on && o && Pl.mode() === 'drive') { o.speed = 25; o.kmh = 90; } return o; };
    const p0 = Pl.position(); let vid = V.nearest(p0.x, p0.z, 300); if (!vid) vid = V.spawn('sedan', { x: pts[0][0], z: pts[0][1], heading: 0 }); const v = V.get(vid); Pl.teleport(v.x + 1.2, v.z, v.heading); T.stepOnly(5); Pl.enter(vid); T.stepOnly(200);
    { const ren = A('render').renderer(), sc = typeof A('render').scene === 'function' ? A('render').scene() : A('render').scene, add = (k, v) => { const p = window.__PT || (window.__PT = {}); p[k] = (p[k] || 0) + v; };
      const wrap = (o, m, k, cnt) => { const f = o[m]; o[m] = function (...a) { if (!on) return f.apply(this, a); const t = performance.now(); try { return f.apply(this, a); } finally { add(k, performance.now() - t); if (cnt) add(k + ' #', 1); } }; };
      wrap(sc, 'updateMatrixWorld', 'r: matrices'); wrap(sc, 'onBeforeRender', 'r: hooks'); wrap(ren.shadowMap, 'render', 'r: shadowMap'); wrap(ren, 'renderBufferDirect', 'r: bufferDirect', true); { let tH = 0, tS = 0, d0 = 0; const h = sc.onBeforeRender, s = ren.shadowMap.render, r = ren.render, bd = ren.renderBufferDirect; 
      sc.onBeforeRender = function (...a) { h.apply(this, a); tH = performance.now(); };
      ren.shadowMap.render = function (...a) { if (on && a[1] === sc) add('p: project', performance.now() - tH); s.apply(this, a); tS = performance.now(); d0 = 0; };
      ren.renderBufferDirect = function (...a) { const t = performance.now(); const x = bd.apply(this, a); d0 += performance.now() - t; return x; };
      ren.render = function (a, b) { const m = a === sc && on; const t = performance.now(); r.call(this, a, b); if (m) { add('p: after shadow', performance.now() - tS); add('p: after shadow, in draws', d0); add('p: main render', performance.now() - t); } else if (on) add('p: other renders', performance.now() - t); }; }
      wrap(ren, 'render', 'r: render (all)', true);
      const E = T.engine || (window.__eng); void E;
      window.__cnt = () => { let v = 0, all = 0, m = 0; const go = (o) => { if (!o.visible) return; v++; if (o.isMesh) m++; for (const c of o.children) go(c); }; go(sc); sc.traverse(() => all++); add('n: visible', v * 1); add('n: visible mesh', m); add('n: all', all); add('n: samples', 1); }; }
    let pi = 0, pos = pts[0].slice();
    window.__ab = (sec) => { window.__PT = {}; const st = [], rn = [], big = []; on = true;
      for (let f = 0, F = Math.round(sec * 60 / K); f < F; f++) {
        let rem = 25 * K / 60; for (let g = 0; rem > 0 && g < 500; g++) { const n = pts[(pi + 1) % pts.length], d = Math.hypot(n[0] - pos[0], n[1] - pos[1]); if (d <= rem) { rem -= d; pi = (pi + 1) % pts.length; pos = n.slice(); } else { pos[0] += (n[0] - pos[0]) * rem / d; pos[1] += (n[1] - pos[1]) * rem / d; rem = 0; } }
        const n = pts[(pi + 1) % pts.length]; if (Pl.vehicle()) V.teleport(Pl.vehicle(), { x: pos[0], z: pos[1], heading: Math.atan2(n[0] - pos[0], -(n[1] - pos[1])) });
        if (f % 40 === 0) window.__cnt(); const a = performance.now(); T.stepOnly(K); const b = performance.now(); T.render(); const c = performance.now(); st.push(b - a); rn.push(c - b); if (c - a > 15) big.push([Math.round(pos[0]), Math.round(pos[1]), +(b - a).toFixed(1), +(c - b).toFixed(1)]);
      } on = false; try { A('police').setWanted(0, 'perf'); } catch { /* */ } const PT = window.__PT; window.__PT = {}; return { st, rn, big, mode: Pl.mode(), PT }; };
  }, { ROUTE, K });
  const cdp = await page.context().newCDPSession(page);
  P.push({ name, page, cdp, errs, load, st: [], rn: [], big: [], per: [], prof: new Map(), n: 0 });
  console.log(`${name}: נטען ב-${load.toFixed(1)} שנ'`);
}
for (const p of P) { await p.page.evaluate(() => window.__ab(6)); console.log(p.name, JSON.stringify(await p.page.evaluate(() => { const T = window.__TC3D, R = T.api('render'), sc = typeof R.scene === 'function' ? R.scene() : R.scene; const slow = {}, F = new Function('o', 'return %HasFastProperties(o)'), H = new Function('a','b','return %HaveSameMap(a,b)'); let n = 0, s = 0; const maps = []; let mv = [];
 sc.traverse((o) => { n++; if (!F(o)) { s++; const k = o.type + ':' + (o.name || '').slice(0, 14); slow[k] = (slow[k] || 0) + 1; } if (!maps.some((m) => H(m, o))) maps.push(o); });
 const go = (o) => { if (!o.visible) return; if (!mv.some((m) => H(m, o))) mv.push(o); for (const c of o.children) go(c); }; go(sc);
 return { n, slow: s, shapes: maps.length, visShapes: mv.length, top: Object.entries(slow).sort((a, b) => b[1] - a[1]).slice(0, 12) }; }))); }
for (let r = 0; r < ROUNDS; r++) for (const p of r % 2 ? [...P].reverse() : P) {
  await p.page.bringToFront();
  if (PROF) { await p.cdp.send('Profiler.enable'); await p.cdp.send('Profiler.setSamplingInterval', { interval: 400 }); await p.cdp.send('Profiler.start'); }
  const q = await p.page.evaluate((s) => window.__ab(s), SEC);
  if (PROF) { const { profile } = await p.cdp.send('Profiler.stop'), m = new Map(profile.nodes.map((n) => [n.id, n])); profile.samples.forEach((id, i) => { const n = m.get(id), k = `${(['','up','update','frame','begin','get','sync'].includes(n.callFrame.functionName)?n.callFrame.functionName+':'+(n.callFrame.lineNumber+1):n.callFrame.functionName)} @ ${n.callFrame.url.split('/').pop().replace(/-[\w-]{8}\.js$/, '')}`; p.prof.set(k, (p.prof.get(k) || 0) + profile.timeDeltas[i] / 1000); }); }
  p.PT = p.PT || {}; for (const k in q.PT) p.PT[k] = (p.PT[k] || 0) + q.PT[k]; p.st.push(...q.st); p.rn.push(...q.rn); p.big.push(...q.big); p.n += q.st.length; p.mode = q.mode; const f = q.st.map((x, i) => x + q.rn[i]); p.per.push(f.reduce((a, b) => a + b, 0) / f.length);
}
const q = (a, k) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(k * a.length))].toFixed(2), av1 = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2);
console.log(`\n${Q}, ${K} צעדים לפריים, ${P[0].n} פריימים לכל בנייה (מ"ש, בלי האטה)`);
for (const p of P) { const f = p.st.map((x, i) => x + p.rn[i]); console.log(`${p.name.padEnd(8)} פריים: ממוצע ${av1(f)} · חציון ${q(f, 0.5)} · p95 ${q(f, 0.95)} · p99 ${q(f, 0.99)} · מרבי ${q(f, 1)} | סימולציה ${av1(p.st)} · ציור ${av1(p.rn)} | מעל ${TH}: ${f.filter((x) => x > TH).length} | לפי סבב: ${p.per.map((x) => x.toFixed(1)).join(' ')}${p.mode === 'drive' ? '' : ' | לא בנסיעה: ' + p.mode}${p.errs.length ? ' | שגיאות: ' + p.errs[0] : ''}`);
  for (const b of p.big.sort((a, c) => c[2] + c[3] - a[2] - a[3]).slice(0, 5)) console.log(`     (${b[0]},${b[1]}) סימולציה ${b[2]} ציור ${b[3]}`); }
if (PROF && P.length > 1) { const a = P[0], b = P[P.length - 1], rows = [...new Set([...a.prof.keys(), ...b.prof.keys()])].map((k) => [k, (a.prof.get(k) || 0) / a.n, (b.prof.get(k) || 0) / b.n]).sort((x, y) => Math.abs(y[2] - y[1]) - Math.abs(x[2] - x[1])); console.log(`\nהפרש לפי פונקציה, מ"ש לפריים: ${a.name} ← ${b.name}`); for (const r of rows.slice(0, 40)) console.log(`  ${(r[2] - r[1] >= 0 ? '+' : '') + (r[2] - r[1]).toFixed(3)}  (${r[1].toFixed(3)} ← ${r[2].toFixed(3)})  ${r[0]}`); }
{ const ks=[...new Set(P.flatMap((p)=>Object.keys(p.PT||{})))].map((k)=>[k,...P.map((p)=>(p.PT[k]||0)/p.n)]).sort((a,b)=>b[b.length-1]-a[a.length-1]); for (const r of ks) console.log(r[0].padEnd(22)+r.slice(1).map((x)=>x.toFixed(3).padStart(8)).join('')); }
await browser.close(); process.exit(0);
