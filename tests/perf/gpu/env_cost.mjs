#!/usr/bin/env node
// העדכון המחזורי של מפת הסביבה (render/envbake.js) ואפיית השמיים (sky.js) ב-low: כמה עבודה יש בפריים הכבד (r4-low).
// סופר לכל פריים את הציורים למאגרי הקוביות (PMREM, שמיים) — פיקסלים × דגימות (GGX — לפי השיידר, אינטגרציה 768) — וזמן SwiftShader שלהם
// (סנכרון ב-readPixels). ובסוף: התמונה אחרי שהמנות נגמרו מול התמונה אחרי עדכון מלא באותה שעה, ומול הרעש
// (אותם שני פריימים בלי עדכון), במרכז העסקים.
// node tests/perf/gpu/env_cost.mjs [--frames 130] ‏· TC3D_DIST. להריץ לבד (זמן).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2), N = Number(argv[argv.indexOf('--frames') + 1]) || 130;
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
{
  const name = process.env.TC3D_DIST || 'dist';
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.setDefaultTimeout(900000);
  page.on('pageerror', (e) => console.log('שגיאה:', e.message));
  await page.goto(server.url + '?test&nosave&rstill&rweak=1&rsoft=0&tod=16');
  await page.waitForFunction(() => document.body.dataset.state === 'ready');
  const r = await page.evaluate(async (N) => {
    const T = window.__TC3D, R = T.api('render'), ren = R.renderer(), gl = ren.getContext();
    T.step(60);
    const fb = gl.createFramebuffer(), tx = gl.createTexture(), px = new Uint8Array(4);
    gl.bindTexture(gl.TEXTURE_2D, tx); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1); gl.bindTexture(gl.TEXTURE_2D, null); ren.resetState(); if (ren.capabilities.reversedDepthBuffer) ren.state.buffers.depth.setReversed(true);
    const sync = () => { const p = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, p); };
    let f = null; const o = ren.renderBufferDirect.bind(ren);
    ren.renderBufferDirect = function (c, s, g, m, ob, gr) {
      const rt = ren.getRenderTarget();
      if (!f || !rt || !rt.isWebGLCubeRenderTarget) return o(c, s, g, m, ob, gr);
      const vp = gl.getParameter(gl.VIEWPORT), sc = gl.isEnabled(gl.SCISSOR_TEST) ? gl.getParameter(gl.SCISSOR_BOX) : vp;
      const n = sc[2] * sc[3], k = /Integration/.test(m.name) ? 768 : /GGXConv/.test(m.name) ? (m.uniforms.roughness.value < 0.001 ? 1 : Number((/GGX_SAMPLES (\d+)/.exec(m.fragmentShader) || [0, 256])[1])) : 1;
      sync(); const t = performance.now(); o(c, s, g, m, ob, gr); sync();
      f.ms += performance.now() - t; f.px += n; f.fetch += n * k; f.n++;
      if (/Sky/.test(m.name)) f.sky += n;
    };
    const fr = [], C = T.api('core');
    let tod = 16;
    for (let i = 0; i < N; i++) {
      if (i === 40) { tod += 0.21; C.setTime(tod); } // השעה זזה כמו אחרי ~12 שנ'
      f = { ms: 0, px: 0, fetch: 0, n: 0, sky: 0 }; T.step(1); fr.push(f); f = null;
    }
    ren.renderBufferDirect = o;
    // המנות מול עדכון מלא
    const sq = T.api('world').poi('city_square'), y = T.api('world').heightAt(sq.x, sq.z), W = ren.domElement.width, H = ren.domElement.height;
    R.setCameraOverride({ x: sq.x, y: y + 4, z: sq.z, lx: sq.x + 30, ly: y + 14, lz: sq.z - 50, fov: 65 });
    T.step(30); T.render();
    const grab = () => { ren.setRenderTarget(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); ren.render(R.scene(), R.camera()); const p = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; };
    const cmp = (a, b) => { let mx = 0, s = 0, n4 = 0, lum = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); s += d; lum += a[i]; if (d > mx) mx = d; if (d > 4) n4++; } return { mean: +(s / a.length).toFixed(3), max: mx, lum: Math.round(lum / a.length), n4: +(100 * n4 / a.length).toFixed(3) }; };
    const a = grab(); T.render(); T.render(); const b = grab();
    C.setTime(tod + 1); T.render(); C.setTime(tod); T.render(); const c = grab();
    return { fr, noise: cmp(a, b), diff: cmp(b, c) };
  }, N).then((q) => { console.log(name + ': מנות מול עדכון מלא ' + JSON.stringify(q.diff) + ' · רעש ' + JSON.stringify(q.noise)); return q.fr; });
  const mx = (k) => Math.max(...r.map((x) => x[k])), sum = (k) => r.reduce((s, x) => s + x[k], 0), avg = (k) => sum(k) / r.length;
  console.log(`${name}: הפריים הכבד — ${(mx('fetch') / 1e6).toFixed(1)}M דגימות, ${(mx('px') / 1e3).toFixed(0)}k פיקסלים (שמיים מלאים ${(mx('sky') / 1e3).toFixed(0)}k), ${mx('n')} ציורים, ${mx('ms').toFixed(0)} מ"ש SwiftShader · סה"כ ${(sum('fetch') / 1e6).toFixed(1)}M דגימות · שמיים בממוצע ${(avg('sky') / 1e3).toFixed(1)}k פיקסלים לפריים · פריימים עם עבודה ${r.filter((x) => x.n).length}/${r.length}`);
  await page.close();
}
await browser.close(); await server.close();
