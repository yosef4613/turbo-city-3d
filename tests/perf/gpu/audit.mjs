#!/usr/bin/env node
// ביקורת לכל קריאת ציור (r4-low): כמה משולשים היא שולחת, כמה פרגמנטים עוברים בדיקת עומק ברגע הציור (shaded — מה שכרטיס
// אמיתי מצליל), וכמה פיקסלים שלה נשארים בתמונה בסוף (visible). קריאה עם 0 visible = עבודה שאף אחד לא רואה.
// node tests/perf/gpu/audit.mjs [--stops a,b] [--tod 12,22] [--params x=y] [--json f] [--all] ‏· ‏TC3D_DIST — בנייה אחרת.
// תנאי הבעלים: 1280×720, ‏weak, ‏low 80%. הנקודות: תחנות cost.mjs, או מזהי צילום מ-tests/shots/shots.json (s1_…), או שם=x/z/כיוון (ברגל).
// הספירה דטרמיניסטית (stencil) — אפשר להריץ במקביל לבדיקות אחרות.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const STOPS = arg('--stops', 'city_square,old_town_market,river_bridge_suspension,port_containers,airport_terminal,s1_skyline,s2_promenade,s3_oldtown,s4_hills,s5_lighthouse,s6_port,s8_downtown').split(',');
const TODS = arg('--tod', '12').split(',').map(Number);
const EXTRA = arg('--params', ''), jsonOut = arg('--json', null), ALL = argv.includes('--all');
const { shots } = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/shots/shots.json'), 'utf-8'));
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const out = [];
for (const tod of TODS) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(900000);
  page.on('pageerror', (e) => console.log('שגיאה:', e.message));
  await page.goto(server.url + `?test&nosave&rstill&rweak=1&rsoft=0&tod=${tod}${EXTRA ? '&' + EXTRA : ''}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready');
  for (const id of STOPS) {
    const r = await page.evaluate(async ({ id, shot }) => {
      const T = window.__TC3D, R = T.api('render'), W = T.api('world'), C = T.api('city');
      const ren = R.renderer(), gl = ren.getContext(), main = R.scene(), cam = R.camera();
      const step = T.stepOnly || T.step;
      R.setCameraOverride(null);
      T.input.clear();
      if (shot && shot.from) {
        const P = (a) => { const p = W.poi(a.poi); const x = p.x + (a.dx || 0), z = p.z + (a.dz || 0); return { x, y: a.y != null ? a.y : (W.heightAt(x, z) || 0) + (a.dy || 0), z }; };
        const a = P(shot.from), b = P(shot.to);
        T.api('player').teleport(a.x, a.z, 0); step(30);
        R.setCameraOverride({ x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov: shot.fov });
        step(30);
      } else {
        const at = id.includes('=') && id.split('=')[1].split('/').map(Number), p = at ? null : W.poi(id); if (!at && !p) return null;
        const n = at ? { x: at[0], z: at[1], heading: at[2] } : C.nearestRoad(p.x, p.z, 400) || { x: p.x, z: p.z, heading: 0 };
        if (at) { T.api('player').teleport(n.x, n.z, n.heading); for (let i = 0; i < 60; i++) { step(3); await new Promise((r) => setTimeout(r, 4)); } }
        else {
        T.api('player').teleport(n.x, n.z, n.heading || 0);
        step(120); T.input.hold('up'); step(60); T.input.release('up'); }
      }
      T.render(); T.render();
      const w = ren.domElement.width, h = ren.domElement.height;
      if (!window.__aud) {
        const A = window.__aud = { cur: null, mode: null };
        A.fb = gl.createFramebuffer(); A.ctex = gl.createTexture(); A.ds = gl.createRenderbuffer();
        gl.bindTexture(gl.TEXTURE_2D, A.ctex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); gl.bindTexture(gl.TEXTURE_2D, null);
        gl.bindRenderbuffer(gl.RENDERBUFFER, A.ds); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH32F_STENCIL8, w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, A.fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, A.ctex, 0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, A.ds);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        // הספירה: מאגר צבע שני שחולק את אותו stencil; ‏8 מעברים (ביט בכל מעבר) → הערך ב-R
        A.fb2 = gl.createFramebuffer(); A.c2 = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, A.c2); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); gl.bindTexture(gl.TEXTURE_2D, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, A.fb2);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, A.c2, 0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, A.ds);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
        A.prog = gl.createProgram();
        gl.attachShader(A.prog, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }'));
        gl.attachShader(A.prog, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision mediump float; uniform float v; out vec4 o; void main(){ o = vec4(v, 0.0, 0.0, 0.0); }'));
        gl.linkProgram(A.prog); A.uv = gl.getUniformLocation(A.prog, 'v');
        A.vao = gl.createVertexArray(); A.pix = new Uint8Array(w * h * 4);
        const orig = ren.renderBufferDirect.bind(ren);
        ren.renderBufferDirect = function (camera, scene, g, m, o, gr) {
          if (!A.mode) return orig(camera, scene, g, m, o, gr);
          if (scene === null) { // צל
            if (A.mode === 'tris') { const cnt = g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0; A.sh.push([o.name || o.type, Math.round((gr ? gr.count : Math.min(cnt, g.drawRange.count)) / 3) * (o.isInstancedMesh ? o.count : 1), o.isInstancedMesh ? o.count : 0]); }
            return orig(camera, scene, g, m, o, gr);
          }
          if (scene !== main) return orig(camera, scene, g, m, o, gr);
          let top = o; while (top.parent && !top.parent.isScene) top = top.parent;
          if (A.mode === 'tris') return orig(camera, scene, g, m, o, gr);
          A.cur = { top: top.name || top.type, name: o.name || o.type, mat: m.name || m.type, inst: o.isInstancedMesh ? o.count : 0, tris: 0, px: 0, dw: m.depthWrite };
          try { return orig(camera, scene, g, m, o, gr); } finally { A.rows.push(A.cur); A.cur = null; }
        };
        A.count = () => {
          const P = gl.getParameter.bind(gl), s = { fb: P(gl.FRAMEBUFFER_BINDING), prog: P(gl.CURRENT_PROGRAM), vao: P(gl.VERTEX_ARRAY_BINDING), vp: P(gl.VIEWPORT), cm: P(gl.COLOR_WRITEMASK), cc: P(gl.COLOR_CLEAR_VALUE), be: [P(gl.BLEND_EQUATION_RGB), P(gl.BLEND_EQUATION_ALPHA)], bf: [P(gl.BLEND_SRC_RGB), P(gl.BLEND_DST_RGB), P(gl.BLEND_SRC_ALPHA), P(gl.BLEND_DST_ALPHA)] };
          const caps = [gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST, gl.STENCIL_TEST, gl.BLEND, gl.SAMPLE_ALPHA_TO_COVERAGE, gl.POLYGON_OFFSET_FILL].map((c) => [c, gl.isEnabled(c)]);
          for (const [c] of caps) gl.disable(c);
          gl.bindFramebuffer(gl.FRAMEBUFFER, A.fb2); gl.viewport(0, 0, w, h);
          gl.colorMask(true, true, true, true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
          gl.enable(gl.STENCIL_TEST); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
          gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE);
          gl.useProgram(A.prog); gl.bindVertexArray(A.vao);
          for (let b = 0; b < 8; b++) { gl.stencilFunc(gl.EQUAL, 1 << b, 1 << b); gl.uniform1f(A.uv, (1 << b) / 255); gl.drawArrays(gl.TRIANGLES, 0, 3); }
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, A.pix);
          let n = 0; const px = A.pix; for (let i = 0; i < px.length; i += 4) n += px[i];
          for (const [c, on] of caps) on ? gl.enable(c) : gl.disable(c);
          gl.colorMask(...s.cm); gl.clearColor(...s.cc); gl.blendEquationSeparate(...s.be); gl.blendFuncSeparate(...s.bf);
          gl.useProgram(s.prog); gl.bindVertexArray(s.vao); gl.viewport(...s.vp); gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb);
          return n;
        };
        const around = (draw, tris) => {
          const c = A.cur;
          if (!c) return draw();
          c.tris += tris;
          const fbP = gl.getParameter(gl.FRAMEBUFFER_BINDING), vp = gl.getParameter(gl.VIEWPORT);
          gl.bindFramebuffer(gl.FRAMEBUFFER, A.fb); gl.viewport(0, 0, w, h);
          const st = gl.isEnabled(gl.STENCIL_TEST), df = gl.getParameter(gl.DEPTH_FUNC), dm = gl.getParameter(gl.DEPTH_WRITEMASK);
          gl.stencilMask(255); gl.clearStencil(0); gl.clear(gl.STENCIL_BUFFER_BIT);
          gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
          if (A.mode === 'visible') { gl.depthMask(false); if (c.dw) gl.depthFunc(gl.EQUAL); }
          draw();
          gl.stencilMask(0);
          gl.depthMask(dm); gl.depthFunc(df);
          A.cur = null; c.px += A.count(); A.cur = c; // הציורים של הספירה עצמה לא נספרים
          st ? gl.enable(gl.STENCIL_TEST) : gl.disable(gl.STENCIL_TEST);
          gl.bindFramebuffer(gl.FRAMEBUFFER, fbP); gl.viewport(...vp);
        };
        for (const [fn, ci, ii] of [['drawElements', 1, -1], ['drawArrays', 2, -1], ['drawElementsInstanced', 1, 4], ['drawArraysInstanced', 2, 3], ['drawRangeElements', 3, -1]]) {
          const o = gl[fn].bind(gl);
          gl[fn] = (...a) => around(() => o(...a), (a[0] === gl.TRIANGLES ? a[ci] / 3 : 0) * (ii < 0 ? 1 : a[ii]));
        }
        const md = gl.getExtension('WEBGL_multi_draw');
        if (md) for (const fn of ['multiDrawElementsWEBGL', 'multiDrawArraysWEBGL', 'multiDrawElementsInstancedWEBGL']) {
          const o = md[fn].bind(md);
          md[fn] = (...a) => { let t = 0; const cs = fn.includes('Arrays') ? a[3] : a[1]; const n = a[a.length - 1]; for (let i = 0; i < n; i++) t += cs[i] / 3; return around(() => o(...a), t); };
        }
      }
      const A = window.__aud;
      A.sh = []; A.mode = 'tris'; ren.shadowMap.needsUpdate = true; T.render(); T.render(); A.mode = null;
      const stats = R.stats();
      const pass = (mode) => {
        A.rows = []; A.mode = mode;
        if (mode === 'shaded') {
          gl.bindFramebuffer(gl.FRAMEBUFFER, A.fb); gl.viewport(0, 0, w, h); gl.disable(gl.SCISSOR_TEST);
          gl.colorMask(true, true, true, true); gl.depthMask(true); gl.stencilMask(255);
          gl.clearDepth(ren.capabilities.reversedDepthBuffer ? 0 : 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          ren.resetState(); if (ren.capabilities.reversedDepthBuffer) ren.state.buffers.depth.setReversed(true);
        }
        const ac = ren.autoClear, sa = ren.shadowMap.autoUpdate, sn = ren.shadowMap.needsUpdate;
        ren.autoClear = false; ren.shadowMap.autoUpdate = false; ren.shadowMap.needsUpdate = false;
        ren.setRenderTarget(null); ren.render(main, cam);
        ren.autoClear = ac; ren.shadowMap.autoUpdate = sa; ren.shadowMap.needsUpdate = sn;
        A.mode = null; return A.rows;
      };
      const a = pass('shaded'), b = pass('visible');
      const rows = a.map((x, i) => ({ top: x.top, name: x.name, mat: x.mat, inst: x.inst, tris: Math.round(x.tris), shaded: x.px, visible: b[i] ? b[i].px : 0 }));
      const sh = {}; for (const [n, t, c] of A.sh) { const e = sh[n] || (sh[n] = { n: 0, tris: 0, inst: 0 }); e.n++; e.tris += t; e.inst += c; }
      return { id, px: w * h, calls: stats.calls, tris: stats.triangles, est: stats.gpu, far: cam.far, rows, shadow: sh };
    }, { id, shot: shots.find((s) => s.id === id) });
    if (!r) { console.log(id + ': חסר'); continue; }
    r.tod = tod; out.push(r);
    const f = (v) => v >= 1000 ? (v / 1000).toFixed(1) + 'k' : String(v);
    const S = (k) => r.rows.reduce((q, x) => q + x[k], 0);
    const dead = r.rows.filter((x) => x.visible === 0);
    console.log(`\n== ${id} ${tod}:00 · far ${r.far} · קריאות ${r.calls} · משולשים ${f(r.tris)} · מוצללים ${(S('shaded') / r.px).toFixed(2)}× · מוערך ${r.est && r.est.estMs} | בלי אף פיקסל: ${dead.length} קריאות, ${f(dead.reduce((q, x) => q + x.tris, 0))} משולשים, ${(dead.reduce((q, x) => q + x.shaded, 0) / r.px).toFixed(2)}×`);
    for (const x of r.rows.slice().sort((p, q) => q.tris - p.tris).slice(0, ALL ? 999 : 26)) console.log(`   ${f(x.tris).padStart(7)} מש' ${f(x.shaded).padStart(7)} → ${f(x.visible).padStart(7)}  ${x.top} / ${x.name} / ${x.mat}${x.inst ? ' ×' + x.inst : ''}`);
    console.log('   צל: ' + Object.entries(r.shadow).sort((p, q) => q[1].tris - p[1].tris).slice(0, 14).map(([n, e]) => `${n} ${e.n}ק ${f(e.tris)}${e.inst ? ' ×' + e.inst : ''}`).join(' · '));
  }
  await page.close();
}
await browser.close(); await server.close();
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out));
