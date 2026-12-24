#!/usr/bin/env node
// מפת הפנסים (city/lamps.js, מכונה 91): עמודים נופלים וחוזרים — הטקסטורה בכרטיס זהה בכל רגע לנתונים, וההעלאה קטנה (לא כל 5 מ"ב).
//   node tests/review/lamp_map.mjs [בנייה]
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const s = await serve(path.resolve(process.argv[2] || process.env.TC3D_DIST || 'dist'), 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 320, height: 180 } });
await p.addInitScript(() => { const P = WebGL2RenderingContext.prototype, f = P.texSubImage2D; window.__up = []; P.texSubImage2D = function (...a) { if (a.length === 9 && a[7] === this.FLOAT) window.__up.push([a[4], a[5]]); return f.apply(this, a); }; });
await p.goto(s.url + '?test&nosave&nomenu&rq=low&tod=22&seed=7');
await p.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''), null, { timeout: 300000 });
const r = await p.evaluate(() => {
  const T = window.__TC3D, C = T.api('city'), P = T.api('player'), R = T.api('render').renderer(), gl = R.getContext(); gl.getExtension('EXT_color_buffer_float');
  if (P.mode() === 'drive') P.exit(); P.teleport(2260, 1143, 0); T.step(120);
  let tex = null; T.api('render').scene().traverse((o) => { if (tex) return; for (const m of [].concat(o.material || [])) { const u = R.properties.get(m).uniforms; if (u && u.uLampTex) tex = u.uLampTex.value; } });
  if (!tex) return { err: 'אין טקסטורה' };
  const W = tex.image.width, H = tex.image.height, D = tex.image.data, diff = () => { const px = new Float32Array(W * H * 4), fb = gl.createFramebuffer(), old = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, R.properties.get(tex).__webglTexture, 0); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, px); gl.bindFramebuffer(gl.FRAMEBUFFER, old); gl.deleteFramebuffer(fb); let d = 0; for (let i = 0; i < px.length; i++) if (px[i] !== D[i]) d++; return ok ? d : -1; };
  const neg = () => { let n = 0; for (let i = 3; i < D.length; i += 4) if (D[i] < 0) n++; return n; };
  const out = [{ at: 'התחלה', d: diff(), off: neg() }]; window.__up.length = 0;
  // הפנסים לפי מספר: 6 בפריים אחד, ואז 3 אחד־אחד, ובסוף שחזור
  let i = 40, n = 0; for (; n < 6 && i < 600; i++) if (C.breakProp('lamp:' + i)) n++; T.step(1); out.push({ at: `${n} עמודים בפריים אחד`, d: diff(), off: neg(), up: window.__up.splice(0) });
  for (let k = 0; k < 3 && i < 600; i++) if (C.breakProp('lamp:' + i)) { k++; T.step(3); out.push({ at: 'עוד עמוד', d: diff(), off: neg(), up: window.__up.splice(0) }); }
  T.step(60 * 150); out.push({ at: 'אחרי 150 שנ׳ משחק', d: diff(), off: neg(), up: window.__up.splice(0) });
  return { W, H, out };
});
await b.close(); await s.close();
if (r.err) { console.log('✗', r.err); process.exit(1); }
let bad = 0; for (const q of r.out) { const px = (q.up || []).reduce((a, u) => a + u[0] * u[1], 0), ok = q.d === 0 && px < 40000; if (!ok) bad++; console.log(`${ok ? '✓' : '✗'} ${q.at}: הבדלים ${q.d} · פנסים כבויים בתאים ${q.off}${q.up ? ` · ${q.up.length} העלאות, ${px} פיקסלים מתוך ${r.W * r.H}` : ''}`); }
if (!r.out.some((q) => q.off > 0)) { console.log('✗ אף עמוד לא נפל — הבדיקה לא בדקה כלום'); bad++; }
process.exit(bad ? 1 : 0);
