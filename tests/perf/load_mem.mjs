#!/usr/bin/env node
// מה הטעינה מחזיקה (r8-smooth): מאגרי הקודקודים והטקסטורות בכרטיס לפי מי שביקש להעלות, הגאומטריות בסצנה לפי קבוצה, והערימה החיה.
//   node tests/perf/load_mem.mjs <בנייה א> <בנייה ב>   — ההפרש ביניהן. להריץ על בניות בלי מזעור
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const run = async (dist) => {
  const server = await serve(dist, 0), br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
  const page = await br.newPage({ viewport: { width: 320, height: 180 } });
  await page.goto(server.url + '?test&realidle&nosave&nomenu&rq=low&tod=12&seed=7');
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
  await page.evaluate(async () => { const T = window.__TC3D; for (let i = 0; i < 200; i++) { T.stepOnly(2); if (i % 10 === 0) await new Promise((r) => setTimeout(r, 0)); } });
  const cdp = await page.context().newCDPSession(page); await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage');
  const u = await cdp.send('Runtime.getHeapUsage');
  const o = await page.evaluate(() => {
    const sc = window.__TC3D.api('render').scene(), seen = new Set(), tx = new Set(), cpu = {}, gpu = {}, tex = {};
    // שם: הקבוצה השנייה מתחת לסצנה ואז שם הרשת
    const nm = (x) => { const L = []; for (let q = x; q && q !== sc; q = q.parent) if (q.name) L.unshift(q.name.replace(/[-_:]?\d+/g, '#')); return L.slice(0, 2).join('/') + (L.length > 2 ? '/' + L[L.length - 1] : '') || '?'; };
    const add = (m, k, v) => { m[k] = (m[k] || 0) + v / 1048576; };
    sc.traverse((x) => {
      const g = x.geometry; const at = g ? [...Object.values(g.attributes), g.index].filter(Boolean) : []; if (x.isInstancedMesh) at.push(x.instanceMatrix, x.instanceColor);
      for (const a of at) { const q = a && (a.isInterleavedBufferAttribute ? a.data : a); if (!q || seen.has(q)) continue; seen.add(q); const b = q.array ? q.array.byteLength : 0; add(cpu, nm(x), b); add(gpu, nm(x), b || q.count * q.itemSize * 4); }
      for (const m of [].concat(x.material || [])) for (const k in m) { const t = m[k]; if (t && t.isTexture && t.image && !tx.has(t.source)) { tx.add(t.source); add(tex, nm(x) + ' ' + (t.name || k), (t.image.width || 0) * (t.image.height || 0) * (t.image.depth || 1) * 4); } }
    });
    return { cpu, gpu, tex };
  });
  await br.close(); await server.close();
  return { js: u.usedSize / 1048576, ab: u.backingStorageSize / 1048576, ...o };
};
const [a, b] = [await run(process.argv[2]), await run(process.argv[3])];
console.log(`ערימת JS ${a.js.toFixed(1)} → ${b.js.toFixed(1)} · מאגרים (ArrayBuffer) ${a.ab.toFixed(1)} → ${b.ab.toFixed(1)}`);
for (const [k, t] of [['gpu', 'מאגרי קודקודים, לפי רשת בסצנה'], ['cpu', 'מתוכם עוד בזיכרון הרגיל'], ['tex', 'טקסטורות']]) {
  const s = (o) => Object.values(o).reduce((x, y) => x + y, 0); console.log(`\n${t}: ${s(a[k]).toFixed(1)} → ${s(b[k]).toFixed(1)}`);
  for (const n of [...new Set([...Object.keys(a[k]), ...Object.keys(b[k])])].map((n) => [n, (b[k][n] || 0) - (a[k][n] || 0)]).filter((x) => Math.abs(x[1]) > 0.15).sort((x, y) => y[1] - x[1]).slice(0, 28)) console.log(`  ${n[1] > 0 ? '+' : ''}${n[1].toFixed(2)}  ${n[0]}  (${(b[k][n[0]] || 0).toFixed(2)})`);
}
