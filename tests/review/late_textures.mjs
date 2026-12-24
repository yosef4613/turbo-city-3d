#!/usr/bin/env node
// האטלסים שעולים ברקע אחרי הטעינה (core/late_textures.js, מכונה 91): אחרי 14 שנ' כולם בכרטיס וזהים לקנבס שלהם, ורצועה אחת לפריים.
//   node tests/review/late_textures.mjs [בנייה] [--q '&realidle']
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const s = await serve(path.resolve((process.argv[2] && !process.argv[2].startsWith('-') && process.argv[2]) || process.env.TC3D_DIST || 'dist'), 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 320, height: 180 } });
await p.addInitScript(() => {
  const P = WebGL2RenderingContext.prototype, Q = window.__Q = { fr: [], n: 0, px: 0, f: 0 };
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) P[k] = function () {};
  const f = P.texSubImage2D; P.texSubImage2D = function (...a) { const c = a[a.length - 1]; if (c && c.width * c.height > 100000) { Q.n++; Q.px += c.width * c.height; } return f.apply(this, a); };
  const tick = () => { if (document.body && document.body.dataset.state === 'ready') { Q.f++; if (Q.n) Q.fr.push([Q.f, Q.n, Math.round(Q.px / 1024)]); } Q.n = Q.px = 0; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
});
await p.goto(s.url + '?test&run&nosave&nomenu&rq=low&tod=12&seed=7' + (process.argv.includes('--q') ? process.argv[process.argv.indexOf('--q') + 1] : ''));
await p.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''), null, { timeout: 300000 }); await p.waitForTimeout(14000);
const r = await p.evaluate(() => {
  const T = window.__TC3D, R = T.api('render').renderer(), gl = R.getContext(), out = [], seen = new Map();
  T.api('render').scene().traverse((o) => { for (const m of [].concat(o.material || [])) for (const k of ['map', 'emissiveMap']) { const t = m[k]; if (t && t.isCanvasTexture && t.image && t.image.width * t.image.height >= 524288) { let q = o; while (q && !q.name) q = q.parent; seen.set(t, q ? q.name : '?'); } } });
  for (const [t, name] of seen) {
    const W = t.image.width, H = t.image.height, h = R.properties.get(t).__webglTexture; if (!h) { out.push({ name, W, H, miss: true }); continue; }
    if (!t.image.getContext) { out.push({ name, W, H, d: null }); continue; }
    const px = new Uint8Array(W * H * 4), fb = gl.createFramebuffer(), old = gl.getParameter(gl.FRAMEBUFFER_BINDING);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, h, 0); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, old); gl.deleteFramebuffer(fb);
    const c = t.image.getContext('2d').getImageData(0, 0, W, H).data; let d = 0;
    for (let y = 0; y < H; y++) { const g = (t.flipY ? H - 1 - y : y) * W * 4, q = y * W * 4; for (let x = 0; x < W * 4; x += 4) if (c[q + x + 3] === 255 && Math.abs(px[g + x] - c[q + x]) + Math.abs(px[g + x + 1] - c[q + x + 1]) + Math.abs(px[g + x + 2] - c[q + x + 2]) > 12) d++; }
    out.push({ name, W, H, d });
  }
  return { out, fr: window.__Q.fr };
});
await b.close(); await s.close();
for (const q of r.out) console.log(`${q.miss || q.d ? '✗' : '✓'} ${q.name} ${q.W}×${q.H} — ${q.miss ? 'לא בכרטיס' : q.d == null ? 'בכרטיס (בלי קנבס להשוואה)' : 'פיקסלים שונים: ' + q.d}`);
console.log('פריימים עם העלאה (פריים/כמה/אלפי פיקסלים): ' + r.fr.map((x) => x.join('/')).join(' '));
process.exit(r.out.some((q) => q.miss || q.d) ? 1 : 0);
