#!/usr/bin/env node
// מה מצויר כשנמצאים בתוך בית השחקן: קריאות ציור, משולשים, מעבר הצל, הזמן המוערך של הכרטיס ו-CPU של כל מערכת, בכמה נקודות ובכמה רמות,
// ומי מהאובייקטים בסצנה עולה (--who). שימוש: TC3D_DIST=<בנייה> node tests/home/inside_cost.mjs --no-build [--q=low] [--levels=1,4,8] [--tod=12] [--who]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const a = process.argv.find((q) => q.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } }); page.setDefaultTimeout(300000);
await page.goto(server.url + `?test&nosave&nomenu&quality=${arg('q', 'low')}&tod=${arg('tod', 12)}`);
await page.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''), null, { timeout: 300000 });
let S0 = 0, C0 = 0, T0 = 0;
for (const lv of arg('levels', '1,4,8').split(',').map(Number)) for (const [k, yaw] of [['wear', 0], ['sleep', Math.PI], ['fridge', 0], ['sit', Math.PI / 2]]) {
  const r = await page.evaluate(([lv, k, yaw, who]) => {
    const T = window.__TC3D, H = T.api('home'), R = T.api('render');
    if (H.inside()) H.exit(); H.setLevels(lv, lv); T.step(2); const i = H.info(); T.api('player').teleport(i.door.x, i.door.z, 0); T.step(30); H.enter(); T.step(2);
    const a = H.interior().actions.find((q) => q.act === k); if (!a) return null; H.walkTo(a.x, a.z, yaw, a.f); H.viewSettle(1.5); for (let n = 0; n < 8; n++) T.stepOnly(1);
    let c = 0, t = 0, gpu = null, sh = 0; for (let n = 0; n < 4; n++) { T.render(); const s = R.stats(); if (s.calls >= c) { c = s.calls; gpu = s.gpu; } t = Math.max(t, s.triangles); sh = Math.max(sh, s.gpu.shadowMs || 0); }
    T.timing(true); T.takeTiming(); for (let n = 0; n < 60; n++) T.stepOnly(1); const tm = T.takeTiming(); T.timing(false);
    const o = { c, t, gpu, sh, tm }; if (who) { const L = {}; R.scene().traverseVisible((m) => { if (!m.isMesh && !m.isPoints) return; const f0 = m.onBeforeRender; m.onBeforeRender = function (...q) { const g = m.geometry, n = (Math.min(g.drawRange.count, (g.index || g.attributes.position).count) / 3) * (m.isInstancedMesh ? m.count : 1); let p = m, nm = m.name; while (!nm && p.parent) { p = p.parent; nm = p.name; } L[nm || '?'] = L[nm || '?'] || [0, 0]; L[nm || '?'][0]++; L[nm || '?'][1] += Math.round(n); return f0 && f0.apply(this, q); }; }); T.render(); o.who = Object.entries(L).sort((p, q) => q[1][1] - p[1][1]).slice(0, 28); }
    return o;
  }, [lv, k, yaw, process.argv.includes('--who')]);
  if (!r) continue; S0++; C0 += r.c; T0 += r.t;
  console.log(`רמה ${lv} ${k}: ${r.c} קריאות · ${Math.round(r.t / 1000)} אלף משולשים · צל ${r.sh} · כרטיס (מוערך) ${JSON.stringify(r.gpu)}`);
  if (r.who) { console.log('   ' + r.who.map((q) => `${q[0]}:${q[1][0]}×/${Math.round(q[1][1] / 1000)}k`).join(' ')); console.log('   ' + JSON.stringify(r.tm).slice(0, 1500)); }
}
console.log(`ממוצע: ${(C0 / S0).toFixed(1)} קריאות · ${Math.round(T0 / S0 / 1000)} אלף משולשים`);
await browser.close(); server.close && server.close(); process.exit(0);
