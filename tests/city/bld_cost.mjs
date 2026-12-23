#!/usr/bin/env node
// עלות מילוי יחסית של החזיתות (r4-gfx-buildings): זמן ציור ב-SwiftShader (מעבד) באותן מצלמות, שתי בנייות לסירוגין.
// node tests/city/bld_cost.mjs <dist לפני> <dist אחרי> [--t 11,21.5] — יחס בלבד; לא מהירות של כרטיס אמיתי
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const [A, B] = process.argv.slice(2);
const CAMS = { square: [1985, 2.2, 1745, 2090, 34, 1640], apts: [2912, 2, 1692, 2856, 11, 1690], old: [1300, 1.7, 1955, 1355, 7, 1928], houses: [1587, 2, 2569, 1612, 4.5, 2622], hills: [3427, 30, 572, 1961, 40, 1721] };
const ti = process.argv.indexOf('--t'); const TODS = (ti > 0 ? process.argv[ti + 1] : '11,21.5').split(',');
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const res = {};
for (const tod of TODS) for (let rep = 0; rep < 2; rep++) for (const [k, d] of [['לפני', A], ['אחרי', B]]) {
  const srv = await serve(d, 0); const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  await page.goto(`${srv.url}?test&tod=${tod}&rq=low&weather=clear`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
  for (const [id, c] of Object.entries(CAMS)) {
    const ms = await page.evaluate(async (c) => {
      const T = window.__TC3D, W = T.api('world'), H = (x, z) => W.heightAt(x, z) || 0, [x, y, z, lx, ly, lz] = c, dl = Math.hypot(lx - x, lz - z);
      T.api('player').teleport(x - (lx - x) / dl * 25, z - (lz - z) / dl * 25, 0);
      T.api('render').setCameraOverride({ x, y: H(x, z) + y, z, lx, ly: H(lx, lz) + ly, lz, fov: 60 });
      T.step(20);
      const gl = T.api('render').renderer().getContext(), px = new Uint8Array(4), t = [];
      for (let i = 0; i < 9; i++) { const t0 = performance.now(); T.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - t0); }
      return t.sort((a, b) => a - b)[3];
    }, c);
    const key = `${tod} ${id}`; (res[key] ??= {})[k] = Math.min((res[key][k] ?? 1e9), ms);
  }
  await page.close(); await srv.close();
}
for (const [k, r] of Object.entries(res)) console.log(k.padEnd(14), `לפני ${r['לפני'].toFixed(0)} · אחרי ${r['אחרי'].toFixed(0)} מ"ש · ×${(r['אחרי'] / r['לפני']).toFixed(2)}`);
await browser.close();
