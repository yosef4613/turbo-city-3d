#!/usr/bin/env node
// זיכרון הטקסטורות בכרטיס וקנבסים בזיכרון הרגיל, ופירוט התאים של גיליון שלטי העיר (פיקסלים למטר בעולם). r4-stall-gc
// node tests/perf/texmem.mjs [--q low] [--min 1] (מיליוני פיקסלים) [--cells] [--json f] · ‏TC3D_DIST
import fs from 'node:fs';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const MIN = Number(arg('--min', 1)) * 1e6;
const server = await serve(process.env.TC3D_DIST || 'dist', 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 160, height: 90 } });
page.setDefaultTimeout(400000);
// כל הקצאת טקסטורה (texStorage / texImage) וכל קנבס — לפי הקריאות עצמן, לא לפי מה שמוצאים בסצנה
await page.addInitScript(() => {
  const P = WebGL2RenderingContext.prototype, bound = new Map(), M = (window.__tm = { tex: new Map(), canv: [] });
  const bpp = { 0x8058: 4, 0x8c43: 4, 0x881a: 8, 0x8814: 16, 0x8229: 1, 0x822b: 2, 0x822d: 2, 0x822f: 4, 0x8c3a: 4, 0x8cac: 4, 0x81a6: 4, 0x88f0: 4, 0x8230: 8, 0x822e: 4, 0x8051: 3, 0x8c41: 3 };
  let unit = 0; const at = P.activeTexture; P.activeTexture = function (u) { unit = u; return at.call(this, u); };
  const bt = P.bindTexture; P.bindTexture = function (t, x) { bound.set(unit + ':' + t, x); return bt.call(this, t, x); };
  const reg = (t, lv, f, w, h, d) => { const cube = t >= 0x8515 && t <= 0x851a ? 0x8513 : t, x = bound.get(unit + ':' + cube); if (!x) return; let px = 0, W = w, H = h; for (let i = 0; i < lv; i++) { px += W * H * d; W = Math.max(1, W >> 1); H = Math.max(1, H >> 1); } M.tex.set(x, { w, h, d, lv, f, mb: (px * (bpp[f] || 4) * (cube === 0x8513 ? 6 : 1)) / 1048576 }); };
  const s2 = P.texStorage2D; P.texStorage2D = function (t, l, f, w, h) { reg(t, l, f, w, h, 1); return s2.apply(this, arguments); };
  const s3 = P.texStorage3D; P.texStorage3D = function (t, l, f, w, h, d) { reg(t, l, f, w, h, d); return s3.apply(this, arguments); };
  const i2 = P.texImage2D; P.texImage2D = function (t, l, f, w, h) { if (l === 0 && arguments.length >= 9) reg(t, 1, f, w, h, 1); return i2.apply(this, arguments); };
  const dt = P.deleteTexture; P.deleteTexture = function (x) { M.tex.delete(x); return dt.call(this, x); };
  const ce = Document.prototype.createElement; Document.prototype.createElement = function (n) { const e = ce.apply(this, arguments); if (String(n).toLowerCase() === 'canvas') M.canv.push(new WeakRef(e)); return e; };
});
const t0 = Date.now();
await page.goto(server.url + `?test&realidle&nosave&tod=12&rq=${arg('--q', 'low')}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready');
const sec = (Date.now() - t0) / 1000;
const r = await page.evaluate(async (MIN) => {
  const T = window.__TC3D, R = T.api('render'), ren = R.renderer(), sc = R.scene();
  T.stepOnly(240); await new Promise((x) => setTimeout(x, 3000)); T.stepOnly(60); if (window.gc) window.gc();
  // שמות: טקסטורה → המפתח בחומר והרשת
  const names = new Map();
  const put = (t, n) => { if (t && t.isTexture && ren.properties.has(t)) { const g = ren.properties.get(t).__webglTexture; if (g && !names.has(g)) names.set(g, (t.name ? t.name + ' · ' : '') + n); } };
  sc.traverse((o) => { for (const m of [].concat(o.material || [])) { for (const k in m) put(m[k], `${o.name || o.parent?.name || o.type}.${k}`); for (const k in m.uniforms || {}) put(m.uniforms[k].value, `${o.name || o.type}.${k}`); const u = ren.properties.has(m) && ren.properties.get(m).uniforms; for (const k in u || {}) put(u[k] && u[k].value, `${o.name || o.parent?.name || o.type}.${k}`); } });
  const M = window.__tm, tex = [...M.tex].map(([g, t]) => ({ ...t, name: names.get(g) || '?' })).sort((a, b) => b.mb - a.mb);
  const canv = M.canv.map((w) => w.deref()).filter(Boolean).map((c) => ({ w: c.width, h: c.height, mb: (c.width * c.height * 4) / 1048576 })).sort((a, b) => b.mb - a.mb);
  const out = { max: ren.capabilities.maxTextureSize, gpuMB: tex.reduce((a, t) => a + t.mb, 0), nTex: tex.length, canvMB: canv.reduce((a, t) => a + t.mb, 0), nCanv: canv.length, tex: tex.filter((t) => t.w * t.h * t.d >= MIN), canv: canv.filter((c) => c.w * c.h >= MIN), cells: [] };
  sc.traverse((o) => {
    const b = o.userData && o.userData.board; if (!b || o.name !== 'city-signs') return;
    const P = o.geometry.attributes.position.array, UV = o.geometry.attributes.uv.array, W = b.tex.image.width || 2048, H = b.H;
    for (let i = 0; i < b.cells.length; i++) {
      const c = b.cells[i], its = b.items.filter((x) => x.cell === i); let best = 0, area = 0, at = null;
      for (const it of its) { let a = 0, ua = 0; for (let k = it.start; k < it.start + it.count; k += 3) { const e = [0, 1, 2].map((q) => [P[(k + q) * 3], P[(k + q) * 3 + 1], P[(k + q) * 3 + 2]]), f = [0, 1, 2].map((q) => [UV[(k + q) * 2] * W, UV[(k + q) * 2 + 1] * H]); const u = e[1].map((v, j) => v - e[0][j]), w = e[2].map((v, j) => v - e[0][j]); a += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2; ua += Math.abs((f[1][0] - f[0][0]) * (f[2][1] - f[0][1]) - (f[1][1] - f[0][1]) * (f[2][0] - f[0][0])) / 2; } const d = Math.sqrt(ua / Math.max(1e-6, a)); if (!best || d < best) best = d; area += a; if (!at) at = it.c; }
      out.cells.push({ i, pw: c.pw, ph: c.ph, tag: c.tag || '', n: its.length, ppm: Math.round(best), m2: Math.round(area * 10) / 10, at: at && at.map(Math.round), src: String(c.draw).replace(/\s+/g, ' ').slice(0, 90) });
    }
  });
  return out;
}, MIN);
console.log(`זיכרון טקסטורות בכרטיס ${r.gpuMB.toFixed(0)} מ"ב (${r.nTex}) · קנבסים בזיכרון ${r.canvMB.toFixed(0)} מ"ב (${r.nCanv}) · מרבי בכרטיס ${r.max} · עלייה ${sec.toFixed(1)} שנ'`);
for (const t of r.tex) console.log(`  ${t.mb.toFixed(1).padStart(6)} מ"ב  ${t.w}×${t.h}${t.d > 1 ? '×' + t.d : ''} רמות ${t.lv}  0x${t.f.toString(16)}  ${t.name}`);
console.log('קנבסים:'); for (const t of r.canv) console.log(`  ${t.mb.toFixed(1).padStart(6)} מ"ב  ${t.w}×${t.h}`);
if (argv.includes('--cells')) { console.log(`\nתאי גיליון השלטים (${r.cells.length}):`); for (const c of [...r.cells].sort((a, b) => b.pw * b.ph - a.pw * a.ph)) console.log(`${String(c.i).padStart(4)} ${(c.pw + '×' + c.ph).padEnd(10)} ${((c.pw * c.ph) / 1e6).toFixed(2)}M  ${String(c.ppm).padStart(4)} פיקסל/מ'  ${c.n} שלטים ${c.m2} מ"ר  ${JSON.stringify(c.at)}  ${c.src}`); }
if (arg('--json', null)) fs.writeFileSync(arg('--json'), JSON.stringify(r));
await browser.close(); await server.close();
