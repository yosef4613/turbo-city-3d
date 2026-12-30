#!/usr/bin/env node
// כל מה שעולה לכרטיס בטעינה — אותו דבר בשתי בניות? (מכונה 91) טביעת אצבע של כל טקסטורה וכל מאגר מעל 4 ק"ב, עד "מוכן".
//   node tests/review/gpu_hash.mjs <בנייה א> <בנייה ב> [--q low]   — מדפיס מה יש רק באחת. שתי ריצות של אותה בנייה נותנות את הרעש
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const [a, b] = process.argv.slice(2, 4), Q = process.argv.includes('--q') ? process.argv[process.argv.indexOf('--q') + 1] : 'low';
async function run(dist) {
  const s = await serve(dist, 0), br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const p = await br.newPage({ viewport: { width: 320, height: 180 } });
  await p.addInitScript(() => {
    const H = window.__H = {}, h = (u8) => { let x = 2166136261; const n = u8.length, st = n > 4e6 ? 4 : 1; for (let i = 0; i < n; i += st) { x ^= u8[i]; x = Math.imul(x, 16777619); } return (x >>> 0).toString(16); };
    const P = WebGL2RenderingContext.prototype;
    for (const k of ['texImage2D', 'texImage3D', 'texSubImage2D', 'texSubImage3D', 'bufferData', 'bufferSubData']) {
      const f = P[k]; P[k] = function (...z) { for (const v of z) if (ArrayBuffer.isView(v) && v.byteLength > 4096) { const key = k.replace('Sub', '').slice(0, 3) + ':' + v.byteLength + ':' + h(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)); H[key] = (H[key] || 0) + 1; } return f.apply(this, z); };
    }
  });
  await p.goto(s.url + `?test&nosave&nomenu&rq=${Q}&tod=12&seed=3`);
  await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 200000 });
  const r = await p.evaluate(() => window.__H); await br.close(); await s.close(); return r;
}
const [A, B] = await Promise.all([run(a), run(b)]);
const only = (x, y) => Object.keys(x).filter((k) => !(k in y));
const oa = only(A, B), ob = only(B, A);
console.log(`${Object.keys(A).length} / ${Object.keys(B).length} · רק בראשונה ${oa.length}, רק בשנייה ${ob.length}`);
for (const [n, l] of [['א', oa], ['ב', ob]]) for (const k of l.slice(0, 20)) console.log(' ', n, k);
process.exit(oa.length || ob.length ? 1 : 0);
