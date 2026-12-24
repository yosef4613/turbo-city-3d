#!/usr/bin/env node
// מודל ה-fill של כרטיס משולב (r6-gpu): כמה פרגמנטים באמת מוצללים בכל קטגוריה, ובאיזו עלות.
// SwiftShader לא עושה early-Z (פרגמנט שמוסתר אחר כך עולה כמו פרגמנט שרואים), וכרטיס אמיתי (Intel HD 620, HiZ) — כן:
// פרגמנט שנכשל בבדיקת העומק לא מוצלל בכלל. לכן לכל קטגוריה (שמיים, מים, שטח, כבישים/בסיסים, צמחייה, עיר, רכבים):
//   · raster — כל הפרגמנטים שהרשתות שלה מייצרות (בלי בדיקת עומק) · shaded — רק אלה שעוברים את בדיקת העומק ברגע הציור
//     (בסדר הציור האמיתי) — נספרים ב-stencil (INCR על מעבר עומק) לתוך מאגר משלנו.
//   · visible — כמה פרגמנטים שלה נשארים בתמונה בסוף (ההפרש מ-shaded = overdraw שנשאר).
//   · זמן SwiftShader של הקטגוריה בלי בדיקת עומק (msRaster), ושל הקודקודים בלבד (scissor ריק: msVtx).
//   · הערכה = msVtx + (msRaster − msVtx) × shaded / raster  ("SwiftShader-ms עם early-Z"). במים (discard מעל היבשה):
//     raster/shaded נספרים עם חומר בסיסי (כל הפרגמנטים), ופרגמנט שנזרק נחשב 10% מהעלות.
// ועוד: מעבר הצל, העיבוד שאחרי (post) — הזמן כמו שהוא (אין שם בעיית סדר).
// --probe s4,s2,s8 (r4-fast2x): נקודות הצילום של ‏?gpuprobe ב-high בגודל המאגר הפנימי (1190×670), לפי אותן קבוצות כמו ‏&probescene:
//   קריאות, משולשים, פיקסלים שנצבעו ופיקסלים שנשארו בתמונה. בלי זמנים. להשוואה עם המ"ש של הכרטיס האמיתי.
// node tests/perf/gpu/fill.mjs [--json <file>] [--stops a,b] [--tod 12,22] [--params x=y] ‏· ‏TC3D_DIST — בנייה אחרת. להריץ לבד.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
import { PROBE_SPOTS } from '../../../src/systems/render/gpuprobe.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const STOPS = arg('--stops', 'city_square,old_town_market,river_bridge_suspension,port_containers,airport_terminal').split(',');
const TODS = arg('--tod', '12,22').split(',').map(Number);
const EXTRA = arg('--params', '');
const jsonOut = arg('--json', null);
const PROBE = arg('--probe', '').split(',').filter(Boolean).map((id) => PROBE_SPOTS.find((s) => s.id === id));
if (PROBE.length) TODS.splice(0, 99, 0);

const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const out = { runs: [] };
for (const tod of TODS) {
  const page = await browser.newPage({ ...(PROBE.length ? { viewport: { width: 1190, height: 670 } } : { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 }) });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await page.goto(server.url + `?test&rweak=1&rsoft=0&tod=${PROBE.length ? PROBE[0].day + '&rq=high&quality=high&rstill&nomenu&nosave&rscale=1' : tod}${EXTRA ? '&' + EXTRA : ''}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
  const r = await page.evaluate(async ({ STOPS, PROBE }) => {
    const T = window.__TC3D; const R = T.api('render'); const W = T.api('world'); const C = T.api('city');
    const ren = R.renderer(); const gl = ren.getContext(); const main = R.scene(); const cam = R.camera();
    const owner = (top) => {
      const n = (top.name || top.type || '').toLowerCase();
      if (n === 'tc-sky') return 'sky';
      if (n.startsWith('render:water') || n.startsWith('tc-water')) return 'water';
      if (n.startsWith('world')) return 'world';
      if (n.startsWith('city')) return 'city';
      if (/^(veh|car|player|yosef|npc|police|traffic|transit|plane|airport-fleet|mission|home)/.test(n)) return 'near';
      return 'other';
    };
    const seen = {};
    const catOf = (obj, mat) => {
      let top = obj;
      while (top.parent && !top.parent.isScene) top = top.parent;
      if (PROBE.length) { // כמו groupName ב-gpuprobe.js
        const t = top.name || '', mn = (mat.name || obj.name || mat.type).replace(/[-_ ]?\d+/g, '');
        return /^(city|world)/.test(t) ? `${/sheet/.test(obj.name) ? 'רחוקים ' : ''}${mn}` : t.replace(/[-_ ]?\d+/g, '') || mn;
      }
      const o = owner(top);
      const n = (obj.name || '') + ' ' + (mat.name || '');
      if (o === 'world') return /veg|tree|shrub|reed|grass/i.test(n) ? 'veg' : /ground|terrain/i.test(n) ? 'terrain' : 'world';
      if (o === 'city') return /city-(ground|base|marks)/i.test(n) ? 'cityflat' : 'city';
      return o;
    };
    const CATS = ['sky', 'water', 'terrain', 'cityflat', 'veg', 'city', 'near', 'world', 'other'];
    // סנכרון (readPixels מ-FB קטן משלנו)
    const sfb = gl.createFramebuffer(), stex = gl.createTexture(), px1 = new Uint8Array(4);
    gl.bindTexture(gl.TEXTURE_2D, stex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1); gl.bindTexture(gl.TEXTURE_2D, null);
    let sOk = false;
    const sync = () => {
      const p = gl.getParameter(gl.FRAMEBUFFER_BINDING);
      gl.bindFramebuffer(gl.FRAMEBUFFER, sfb);
      if (!sOk) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, stex, 0); sOk = true; }
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, p);
    };
    // המאגר שלנו: צבע + עומק/stencil בגודל הקנבס
    const w = ren.domElement.width, h = ren.domElement.height;
    const fb = gl.createFramebuffer(), ctex = gl.createTexture(), ds = gl.createRenderbuffer();
    gl.bindTexture(gl.TEXTURE_2D, ctex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindRenderbuffer(gl.RENDERBUFFER, ds); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH32F_STENCIL8, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ctex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, ds);
    const fbOk = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // תוכנית הספירה: משולש מסך מלא, ‎+1/255 ב-R
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision mediump float; out vec4 o; void main(){ o = vec4(1.0/255.0, 0.0, 0.0, 0.0); }'));
    gl.linkProgram(prog);
    const vao = gl.createVertexArray();
    const pix = new Uint8Array(w * h * 4);
    // resetState של three מחזיר את העומק ל"רגיל" (setReversed(false)) — מחזירים את העומק ההפוך
    const reset = () => { ren.resetState(); if (ren.capabilities.reversedDepthBuffer) ren.state.buffers.depth.setReversed(true); };
    const KMAX = 24;
    // בחירת המאגר שלנו בתוך three: renderTarget = null, אבל ה-FB האמיתי שלנו — עוקפים דרך bindFramebuffer בכל ציור
    let mode = null; // {cat, kind: 'shaded'|'raster'|'vtx'|'time', ms}
    // הקטגוריה של הציור הנוכחי — מ-renderBufferDirect; השינויים במצב ה-GL — מיד לפני קריאת הציור עצמה (אחרי ש-three
    // קבע את המצב שלו לחומר) ומוחזרים מיד אחריה, כך שהמטמון של three נשאר נכון
    let cur = null;
    const orig = ren.renderBufferDirect.bind(ren);
    // המים זורקים (discard) את רוב הפרגמנטים מעל היבשה — ה-stencil לא סופר פרגמנט שנזרק, אבל השיידר רץ עליו.
    // בספירה (לא במדידת הזמן) — חומר בסיסי על אותה רשת (הגלים בקודקודים קטנים — אותו כיסוי בערך)
    let Basic = null;
    main.traverse((o) => { if (!Basic && o.material && o.material.isMeshBasicMaterial) Basic = o.material.constructor; });
    const basics = new Map();
    const COUNT_OVR = new Set(['water']);
    ren.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
      const c = mode && scene === main ? catOf(object, material) : null;
      cur = c ? { mine: c === mode.cat } : null;
      if (c && mode.kind === 'list') { const e = seen[c] || (seen[c] = { calls: 0, tris: 0, meshes: {} }), all = geometry.index ? geometry.index.count : geometry.attributes.position ? geometry.attributes.position.count : 0, n = (Math.min(all, geometry.drawRange.count) / 3) * (object.isInstancedMesh ? object.count : 1); e.calls++; e.tris += n; e.meshes[object.name] = (e.meshes[object.name] || 0) + Math.round(n); }
      let m = material;
      if (c && Basic && COUNT_OVR.has(c) && (mode.kind === 'shaded' || mode.kind === 'count')) {
        m = basics.get(material.side);
        if (!m) { m = new Basic({ side: material.side }); basics.set(material.side, m); }
      }
      try { return orig(camera, scene, geometry, m, object, group); } finally { cur = null; }
    };
    const around = (draw) => {
      if (!cur) return draw();
      const fbPrev = gl.getParameter(gl.FRAMEBUFFER_BINDING);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      const vp = gl.getParameter(gl.VIEWPORT);
      gl.viewport(0, 0, w, h);
      const dt = gl.isEnabled(gl.DEPTH_TEST), st = gl.isEnabled(gl.STENCIL_TEST), sc = gl.isEnabled(gl.SCISSOR_TEST);
      const sm = gl.getParameter(gl.STENCIL_WRITEMASK);
      if (mode.kind === 'visible') {
        // מה שנשאר בתמונה בסוף: כל פרגמנט שעובר את בדיקת העומק כותב 1 (שלנו) או 0 (אחר) ל-stencil
        gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, cur.mine ? 1 : 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); gl.stencilMask(255);
        draw();
      } else if (mode.kind === 'shaded' || mode.kind === 'shadedReal') {
        if (cur.mine) { gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.stencilMask(255); } else gl.disable(gl.STENCIL_TEST);
        draw();
      } else if (cur.mine && mode.kind === 'count') {
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 0, 255); gl.stencilOp(gl.INCR, gl.INCR, gl.INCR); gl.stencilMask(255);
        draw();
      } else if (cur.mine) {
        gl.disable(gl.DEPTH_TEST);
        if (mode.kind === 'raster') { gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 0, 255); gl.stencilOp(gl.INCR, gl.INCR, gl.INCR); gl.stencilMask(255); } else gl.disable(gl.STENCIL_TEST);
        if (mode.kind === 'vtx') { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 0, 0); }
        sync();
        const t0 = performance.now();
        draw();
        sync();
        mode.ms += performance.now() - t0;
      }
      dt ? gl.enable(gl.DEPTH_TEST) : gl.disable(gl.DEPTH_TEST);
      st ? gl.enable(gl.STENCIL_TEST) : gl.disable(gl.STENCIL_TEST);
      sc ? gl.enable(gl.SCISSOR_TEST) : gl.disable(gl.SCISSOR_TEST);
      gl.stencilMask(sm);
      gl.viewport(vp[0], vp[1], vp[2], vp[3]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbPrev);
    };
    for (const fn of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) {
      const o = gl[fn].bind(gl);
      gl[fn] = (...a) => around(() => o(...a));
    }
    const md = gl.getExtension('WEBGL_multi_draw');
    if (md) for (const fn of Object.keys(Object.getPrototypeOf(md)).filter((k) => typeof md[k] === 'function')) {
      const o = md[fn].bind(md);
      md[fn] = (...a) => around(() => o(...a));
    }
    const count = () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h);
      gl.colorMask(true, true, true, true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST);
      gl.enable(gl.STENCIL_TEST); gl.stencilMask(0); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
      gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(prog); gl.bindVertexArray(vao);
      for (let k = 1; k <= KMAX; k++) { gl.stencilFunc(gl.LEQUAL, k, 255); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pix);
      let s = 0, sat = 0;
      for (let i = 0; i < pix.length; i += 4) { s += pix[i]; if (pix[i] >= KMAX) sat++; }
      gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      reset();
      return { frags: s, sat };
    };
    const clearAll = () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h);
      gl.colorMask(true, true, true, true); gl.depthMask(true); gl.stencilMask(255);
      gl.clearColor(0, 0, 0, 0); gl.clearDepth(ren.capabilities.reversedDepthBuffer ? 0 : 1); gl.clearStencil(0);
      gl.disable(gl.SCISSOR_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      reset();
    };
    const drawMain = () => {
      const ac = ren.autoClear, sa = ren.shadowMap.autoUpdate;
      ren.autoClear = false; ren.shadowMap.autoUpdate = false;
      ren.setRenderTarget(null);
      ren.render(main, cam);
      ren.autoClear = ac; ren.shadowMap.autoUpdate = sa;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      reset();
    };
    const measure = (cat) => {
      const res = { cat };
      const kinds = COUNT_OVR.has(cat) ? ['shaded', 'shadedReal', 'count', 'raster', 'raster', 'vtx', 'vtx'] : ['shaded', 'visible', 'raster', 'raster', 'vtx', 'vtx'];
      for (const kind of kinds) { // פעמיים: הראשונה מחממת (קומפילציה של SwiftShader למצב החדש)
        mode = { cat, kind, ms: 0 };
        clearAll();
        drawMain();
        const k = mode.kind, ms = mode.ms;
        mode = null;
        if (k === 'shaded') res.shaded = count().frags;
        else if (k === 'shadedReal') res.survived = count().frags;
        else if (k === 'visible') res.visible = count().frags;
        else if (k === 'count') res.raster = count().frags;
        else if (k === 'raster') { const c = count(); if (!COUNT_OVR.has(cat)) { res.raster = c.frags; res.sat = c.sat; } res.msRaster = ms; }
        else res.msVtx = ms;
      }
      const frag = Math.max(0, res.msRaster - res.msVtx);
      // שיידר שזורק בהתחלה (המים מעל היבשה): בכרטיס אמיתי פרגמנט שנזרק עולה מעט (~10%) — SwiftShader מריץ אותו עד הסוף
      const eff = res.survived != null ? res.survived + 0.1 * Math.max(0, res.shaded - res.survived) : res.shaded;
      res.est = res.msVtx + (res.raster ? frag * Math.min(1, eff / res.raster) : 0);
      return res;
    };
    // זמן מעבר הצל והעיבוד שאחרי (בציור הרגיל): עטיפה נפרדת
    const passTimes = () => {
      const acc = { shadow: 0, post: 0 };
      const o2 = ren.renderBufferDirect;
      ren.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
        if (scene === main) return o2.call(this, camera, scene, geometry, material, object, group);
        sync(); const t0 = performance.now();
        o2.call(this, camera, scene, geometry, material, object, group);
        sync();
        acc[scene === null ? 'shadow' : 'post'] += performance.now() - t0;
      };
      T.render(); T.render();
      ren.renderBufferDirect = o2;
      return { shadow: acc.shadow / 2, post: acc.post / 2 };
    };
    const stops = [];
    for (const s of PROBE) {
      const at = (a) => { const p = W.poi(a[0]), x = p.x + a[1], z = p.z + a[3]; return [x, (W.heightAt(x, z) || 0) + a[2], z]; }, a = at(s.from), b = at(s.to);
      if (T.setTime) T.setTime(s.day);
      T.api('player').teleport(a[0], a[2], 0); R.setCameraOverride({ x: a[0], y: a[1], z: a[2], lx: b[0], ly: b[1], lz: b[2], fov: s.fov });
      for (let i = 0; i < 90; i++) { T.step(1); if (i % 3 === 0) { T.render(); await new Promise((q) => setTimeout(q, 5)); } }
      for (const k in seen) delete seen[k];
      mode = { cat: '', kind: 'list', ms: 0 }; clearAll(); drawMain(); mode = null;
      const rows = [];
      for (const c of Object.keys(seen)) {
        const r = { c, calls: seen[c].calls, tris: Math.round(seen[c].tris), top: Object.entries(seen[c].meshes).sort((x, y) => y[1] - x[1]).slice(0, 3) };
        for (const kind of ['shaded', 'visible']) { mode = { cat: c, kind, ms: 0 }; clearAll(); drawMain(); mode = null; r[kind] = count().frags; }
        rows.push(r);
      }
      stops.push({ id: s.id, name: s.name, rows, px: w * h });
    }
    if (PROBE.length) return { stops, probe: true, canvas: [w, h], fbOk };
    for (const id of STOPS) {
      const p = W.poi(id);
      if (!p) { stops.push({ id, missing: true }); continue; }
      const n = C.nearestRoad(p.x, p.z, 400) || { x: p.x, z: p.z, heading: 0 };
      T.input.clear();
      T.api('player').teleport(n.x, n.z, n.heading || 0);
      T.step(120); T.input.hold('up'); T.step(60); T.input.release('up');
      T.render(); T.render();
      const cats = {};
      for (const c of CATS) { const m = measure(c); if (m.raster || m.msVtx > 0.5) cats[c] = m; }
      const pt = passTimes();
      const est = Object.values(cats).reduce((a, c) => a + c.est, 0) + pt.shadow + pt.post;
      const noZ = Object.values(cats).reduce((a, c) => a + c.msRaster, 0) + pt.shadow + pt.post;
      stops.push({ id, cats, ...pt, est, noZ, px: w * h });
    }
    T.input.clear();
    return { stops, canvas: [w, h], fbOk, rev: ren.capabilities.reversedDepthBuffer };
  }, { STOPS, PROBE });
  out.runs.push({ tod, ...r, errors: errs.slice(0, 5) });
  await page.close();
}
await browser.close(); await server.close();

const f0 = (v) => (v == null ? '—' : Math.round(v).toString());
const k = (v) => (v / 1000).toFixed(0) + 'k';
for (const run of out.runs) {
  console.log(`\n== ${run.tod}:00 · קנבס ${run.canvas.join('×')}${run.fbOk ? '' : ' · ⚠ המאגר לא תקין'}`);
  if (run.probe) {
    for (const s of run.stops) {
      const sum = (f) => s.rows.reduce((n, r) => n + r[f], 0);
      console.log(`\n${s.id} ${s.name}: ${sum('calls')} קריאות, ${k(sum('tris'))} משולשים, נצבעו ${(sum('shaded') / s.px).toFixed(2)}× המסך`);
      for (const r of s.rows.sort((a, b) => b.tris - a.tris)) if (r.tris > 1500 || r.shaded > s.px * 0.01) console.log(`  ${r.c}: ${r.calls} קר׳ · ${k(r.tris)} מש׳ · נצבעו ${(r.shaded / s.px).toFixed(2)} · נשארו ${(r.visible / s.px).toFixed(2)} · ${r.top.map((t) => t.join(' ')).join(', ')}`);
    }
    if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out, null, 1));
    process.exit(run.errors.length ? 1 : 0);
  }
  for (const s of run.stops) {
    if (s.missing) { console.log(`  ${s.id}: חסר`); continue; }
    const shadedAll = Object.values(s.cats).reduce((a, c) => a + c.shaded, 0);
    console.log(`  ${s.id}: הערכה ${f0(s.est)} (בלי early-Z ${f0(s.noZ)}) · מוצללים ${k(shadedAll)} = ${(shadedAll / s.px).toFixed(2)}× המסך · צל ${f0(s.shadow)} · post ${f0(s.post)}`);
    console.log('     ' + Object.values(s.cats).sort((a, b) => b.est - a.est).map((c) => `${c.cat} ${f0(c.est)} [${c.visible != null ? k(c.visible) + '/' : ''}${k(c.shaded)}/${k(c.raster)}, ק ${f0(c.msVtx)}]`).join(' · '));
  }
  if (run.errors.length) console.log('  שגיאות:', run.errors.join(' | '));
}
const all = out.runs.flatMap((r) => r.stops.filter((s) => !s.missing));
out.avgEst = all.reduce((a, s) => a + s.est, 0) / Math.max(1, all.length);
out.avgNoZ = all.reduce((a, s) => a + s.noZ, 0) / Math.max(1, all.length);
console.log(`\nממוצע: הערכה עם early-Z ${f0(out.avgEst)} · בלי ${f0(out.avgNoZ)} (SwiftShader-ms לפריים)`);
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out, null, 1));
