#!/usr/bin/env node
// עלות הציור של קירות הבניינים בלבד (city-walls + city-detail), שתי בנייות לסירוגין באותו דפדפן — כך רעש המכונה נחתך.
// node tests/city/bld_cost.mjs <dist לפני> <dist אחרי> [--q low] [--n 15]   SwiftShader: יחס בלבד, לא מהירות של כרטיס אמיתי.
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const DS = process.argv.slice(2, 4), Q = arg('--q', 'low'), N = Number(arg('--n', 15));
const ONLY = arg('--only', '').split(',').filter(Boolean);
const CAMS = { square: [1985, 2.2, 1745, 2090, 34, 1640], apts: [2912, 2, 1692, 2856, 11, 1690], old: [1300, 1.7, 1955, 1355, 7, 1928], houses: [1587, 2, 2569, 1612, 4.5, 2622], port: [1395, 5, 2801, 1500, 7, 2806], above: [2150, 95, 1900, 1990, 25, 1700], hills: [3427, 30, 572, 1961, 40, 1721] };
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let sa = 0, sb = 0;
for (const tod of arg('--t', '11,21.5').split(',').map(Number)) {
  const P = await Promise.all(DS.map(async (d) => {
    const srv = await serve(d, 0), page = await browser.newPage({ viewport: { width: 640, height: 360 } });
    await page.goto(`${srv.url}?test&tod=${tod}&rq=${Q}&weather=clear`);
    await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
    return { page, srv };
  }));
  for (const [id, c] of Object.entries(CAMS).filter((e) => !ONLY.length || ONLY.includes(e[0]))) {
    for (const p of P) await p.page.evaluate((c) => {
      const T = window.__TC3D, W = T.api('world'), R = T.api('render'), H = (x, z) => W.heightAt(x, z) || 0, [x, y, z, lx, ly, lz] = c, dl = Math.hypot(lx - x, lz - z);
      T.api('player').teleport(x - (lx - x) / dl * 25, z - (lz - z) / dl * 25, 0);
      R.setCameraOverride({ x, y: H(x, z) + y, z, lx, ly: H(lx, lz) + ly, lz, fov: 60 });
      T.step(20); T.render();
      const ren = R.renderer(), sc = R.scene(), cam = R.camera(), keep = [];
      sc.traverse((o) => { if (o.isMesh && /^city-(walls|detail)/.test(o.name)) { let v = o.visible, q = o.parent; while (q) { v = v && q.visible; q = q.parent; } if (v) keep.push(o); } });
      window.__m = () => {
        const gl = ren.getContext(), px = new Uint8Array(4), hid = [], sh = ren.shadowMap.autoUpdate;
        sc.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !keep.includes(o)) { o.visible = false; hid.push(o); } });
        ren.shadowMap.autoUpdate = false;
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const t0 = performance.now(); ren.render(sc, cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t = performance.now() - t0;
        for (const o of hid) o.visible = true; ren.shadowMap.autoUpdate = sh; return t;
      };
      window.__m(); return keep.length;
    }, c);
    const t = [[], []];
    for (let i = 0; i < N; i++) for (const k of i % 2 ? [0, 1] : [1, 0]) t[k].push(await P[k].page.evaluate(() => window.__m()));
    const med = t.map((a) => a.sort((x, y) => x - y)[Math.floor(N / 3)]);
    sa += med[0]; sb += med[1];
    console.log(`${tod < 12 ? 'יום ' : 'לילה'} ${id.padEnd(8)} ${med[0].toFixed(1)} → ${med[1].toFixed(1)} מ"ש ×${(med[1] / med[0]).toFixed(2)}`);
  }
  for (const p of P) { await p.page.close(); await p.srv.close(); }
}
console.log(`סה"כ ${sa.toFixed(0)} → ${sb.toFixed(0)} ×${(sb / sa).toFixed(3)}`);
await browser.close();
