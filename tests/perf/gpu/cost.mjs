#!/usr/bin/env node
// עלות ה-GPU המוערכת לפריים נהיגה (r6-gpu) — כמו במחשב של הבעלים: 1280×720 CSS ב-dpr 1.5, כרטיס משולב (‏?rweak=1),
// איכות אוטומטית (low, רזולוציה התחלתית), ביום ובלילה. אין כאן GPU אמיתי, ולכן שני מדדים:
//  1. זמן SwiftShader לכל קריאת ציור (סנכרון ב-readPixels לפני ואחרי, פחות התקורה של סנכרון ריק) — הציור בתוכנה רץ על ה-CPU,
//     וזמנו בערך פיקסלים × עלות ה-fragment shader + קודקודים × עלות ה-vertex shader. מקובץ לפי קטגוריה: שמיים, קרקע,
//     צמחייה, מים, עיר, רכבים, מעבר הצל, עיבוד אחרי (post), מפת סביבה. החציון מכמה פריימים.
//  2. המודל האנליטי של render (‏R.stats().gpu — "עלות מוערכת", אותו מספר שמוצג ב-?diag): פיקסלים × מעברים, מפת צל,
//     משולשים וקריאות.
// node tests/perf/gpu/cost.mjs [--json <file>] [--frames N] [--stops a,b] [--tod 12,22] [--shots <dir>] [--q low]
//   ‏TC3D_DIST — בנייה אחרת (לפני/אחרי). להריץ לבד (לא במקביל לבדיקות דפדפן אחרות).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const FRAMES = Number(arg('--frames', 5));
const STOPS = (arg('--stops', 'city_square,old_town_market,river_bridge_suspension,port_containers,airport_terminal')).split(',');
const TODS = arg('--tod', '12,22').split(',').map(Number);
const SHOTS = arg('--shots', null);
const Q = arg('--q', '');
const EXTRA = arg('--params', '');
const jsonOut = arg('--json', null);
if (SHOTS && path.resolve(SHOTS).startsWith(ROOT + path.sep)) throw new Error('צילומים רק מחוץ למאגר');

const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

const out = { frames: FRAMES, runs: [] };
for (const tod of TODS) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await page.goto(server.url + `?test&rweak=1&rsoft=0&tod=${tod}${Q ? '&rq=' + Q : ''}${EXTRA ? '&' + EXTRA : ''}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
  const r = await page.evaluate(async ({ STOPS, FRAMES }) => {
    const T = window.__TC3D; const R = T.api('render'); const W = T.api('world'); const C = T.api('city');
    const ren = R.renderer(); const gl = ren.getContext(); const main = R.scene();
    const owner = (top) => {
      const n = (top.name || top.type || '').toLowerCase();
      if (n === 'tc-sky') return 'sky';
      if (n.startsWith('tc-water') || n.startsWith('water')) return 'water';
      if (n.startsWith('tc-rain')) return 'rain';
      if (n.startsWith('world')) return 'world';
      if (n.startsWith('city')) return 'city';
      if (n.startsWith('traffic') || n.startsWith('transit') || n.startsWith('plane') || n.startsWith('airport-fleet')) return 'traffic';
      if (n.startsWith('veh') || n.startsWith('car')) return 'vehicles';
      if (n.startsWith('yosef') || n.startsWith('player') || n.startsWith('npc')) return 'player';
      if (n.startsWith('police')) return 'police';
      if (n.startsWith('tc-') || n.startsWith('render')) return 'render';
      return 'other';
    };
    // הקטגוריה לפי הרשת: שמיים/קרקע/צמחייה בתוך world
    const cat = (obj, scene, mat) => {
      if (scene === null) return 'shadow';
      if (scene !== main) return 'pass:' + (mat.name || mat.type);
      let top = obj;
      while (top.parent && !top.parent.isScene) top = top.parent;
      const o = owner(top);
      if (o === 'world') {
        const n = (obj.name || '') + ' ' + (mat.name || '');
        if (/veg|tree|shrub|reed|grass/i.test(n)) return 'veg';
        if (/ground|terrain/i.test(n)) return 'ground';
        if (/water|sea|lake|river/i.test(n)) return 'water';
        return 'world';
      }
      return o;
    };
    // סנכרון: gl.finish לא מחכה בכרום; readPixels מ-FB קטן משלנו כן (SwiftShader מסיים את כל מה שבתור)
    const sfb = gl.createFramebuffer(), stex = gl.createTexture(), px = new Uint8Array(4);
    gl.bindTexture(gl.TEXTURE_2D, stex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1); gl.bindTexture(gl.TEXTURE_2D, null);
    const sync = () => {
      const p = gl.getParameter(gl.FRAMEBUFFER_BINDING);
      gl.bindFramebuffer(gl.FRAMEBUFFER, sfb);
      if (!sync.ok) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, stex, 0); sync.ok = true; }
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.bindFramebuffer(gl.FRAMEBUFFER, p);
    };
    const orig = ren.renderBufferDirect.bind(ren);
    let rec = null;
    let fin = 0;
    ren.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
      if (!rec) return orig(camera, scene, geometry, material, object, group);
      sync();
      const t0 = performance.now();
      orig(camera, scene, geometry, material, object, group);
      sync();
      const ms = Math.max(0, performance.now() - t0 - fin);
      const rt = ren.getRenderTarget();
      const k = cat(object, scene, material);
      const e = rec.cats[k] || (rec.cats[k] = { ms: 0, n: 0 });
      e.ms += ms; e.n++;
      const nm = k + ':' + (object.name || object.type) + '|' + (material.name || material.type);
      rec.objs[nm] = (rec.objs[nm] || 0) + ms;
      const tk = rt ? rt.width + 'x' + rt.height : 'canvas';
      rec.targets[tk] = (rec.targets[tk] || 0) + 1;
    };
    // התקורה של סנכרון ריק (מופחתת מכל קריאה)
    {
      const v = [];
      for (let i = 0; i < 30; i++) { sync(); const t0 = performance.now(); sync(); v.push(performance.now() - t0); }
      v.sort((a, b) => a - b); fin = v[15];
    }
    const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
    const stops = [];
    for (const id of STOPS) {
      const p = W.poi(id);
      if (!p) { stops.push({ id, missing: true }); continue; }
      const n = C.nearestRoad(p.x, p.z, 400) || { x: p.x, z: p.z, heading: 0 };
      T.input.clear();
      T.api('player').teleport(n.x, n.z, n.heading || 0);
      T.step(120);
      T.input.hold('up');
      T.step(60);
      T.input.release('up');
      for (let i = 0; i < 2; i++) T.render(); // חימום (קומפילציה, העלאות)
      const frames = [];
      // "פריים" = ממוצע של שני ציורים רצופים (ב-low מפת הצל מצוירת כל פריים שני)
      for (let f = 0; f < FRAMES; f++) {
        rec = { cats: {}, objs: {}, targets: {} };
        let wall = 0, calls = 0, tris = 0;
        for (let k = 0; k < 2; k++) {
          sync();
          const t0 = performance.now();
          T.render();
          sync();
          wall += performance.now() - t0;
          const s = R.stats();
          calls = Math.max(calls, s.calls); tris = Math.max(tris, s.triangles);
        }
        for (const c of Object.values(rec.cats)) { c.ms /= 2; c.n /= 2; }
        for (const k in rec.objs) rec.objs[k] /= 2;
        const s = R.stats();
        frames.push({ wall: wall / 2, rec, calls, tris, gpu: s.gpu || null });
        rec = null;
        T.step(1);
      }
      const catNames = [...new Set(frames.flatMap((f) => Object.keys(f.rec.cats)))];
      const cats = {};
      for (const c of catNames) cats[c] = { ms: med(frames.map((f) => (f.rec.cats[c] ? f.rec.cats[c].ms : 0))), n: Math.max(...frames.map((f) => (f.rec.cats[c] ? f.rec.cats[c].n : 0))) };
      const objAgg = {};
      for (const f of frames) for (const [k, v] of Object.entries(f.rec.objs)) (objAgg[k] || (objAgg[k] = [])).push(v);
      const top = Object.entries(objAgg).map(([k, v]) => [k, med(v.concat(new Array(Math.max(0, frames.length - v.length)).fill(0)))]).sort((a, b) => b[1] - a[1]).slice(0, 12);
      const sum = Object.values(cats).reduce((a, c) => a + c.ms, 0);
      stops.push({
        id, wall: med(frames.map((f) => f.wall)), sum, cats, top,
        calls: Math.max(...frames.map((f) => f.calls)), tris: Math.max(...frames.map((f) => f.tris)),
        gpu: frames[frames.length - 1].gpu, targets: frames[0].rec.targets,
      });
    }
    T.input.clear();
    const snap = T.state().render || {};
    return { stops, canvas: [ren.domElement.width, ren.domElement.height], pr: ren.getPixelRatio(), quality: snap.quality, weak: snap.weak, finMs: fin, programs: ren.info.programs.length };
  }, { STOPS, FRAMES });
  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true });
    for (const id of STOPS) {
      const ok = await page.evaluate((id) => {
        const T = window.__TC3D; const p = T.api('world').poi(id); if (!p) return false;
        const n = T.api('city').nearestRoad(p.x, p.z, 400) || { x: p.x, z: p.z, heading: 0 };
        T.api('player').teleport(n.x, n.z, n.heading || 0); T.step(120); T.input.hold('up'); T.step(60); T.input.release('up'); T.render(); T.render();
        return true;
      }, id);
      if (ok) await page.screenshot({ path: path.join(SHOTS, `${id}_${tod}.png`) });
    }
  }
  out.runs.push({ tod, ...r, errors: errs.slice(0, 5) });
  await page.close();
}
await browser.close(); await server.close();

// ---------- סיכום ----------
const f1 = (v) => (v == null ? '—' : v.toFixed(1));
for (const run of out.runs) {
  console.log(`\n== ${run.tod}:00 · קנבס ${run.canvas.join('×')} (pixelRatio ${run.pr}) · ${run.quality}${run.weak ? ' · weak' : ''} · תוכניות ${run.programs} · סנכרון ${run.finMs.toFixed(2)} מ"ש`);
  for (const s of run.stops) {
    if (s.missing) { console.log(`  ${s.id}: חסר`); continue; }
    const cats = Object.entries(s.cats).sort((a, b) => b[1].ms - a[1].ms).map(([k, v]) => `${k} ${f1(v.ms)}(${Math.round(v.n)})`).join(' · ');
    console.log(`  ${s.id}: סכום ${f1(s.sum)} מ"ש (פריים ${f1(s.wall)}) · קריאות ${s.calls} · משולשים ${(s.tris / 1e6).toFixed(2)}M${s.gpu ? ` · מוערך ${f1(s.gpu.estMs)} מ"ש` : ''}`);
    console.log(`     ${cats}`);
    console.log(`     הכבדים: ${s.top.slice(0, 6).map(([k, v]) => `${k} ${f1(v)}`).join(' · ')}`);
  }
  if (run.errors.length) console.log('  שגיאות:', run.errors.join(' | '));
}
const all = out.runs.flatMap((r) => r.stops.filter((s) => !s.missing));
const tot = all.reduce((a, s) => a + s.sum, 0) / Math.max(1, all.length);
const est = all.filter((s) => s.gpu).reduce((a, s) => a + s.gpu.estMs, 0) / Math.max(1, all.filter((s) => s.gpu).length);
out.avgSumMs = tot; out.avgEstMs = est;
console.log(`\nממוצע לכל התחנות: SwiftShader ${f1(tot)} מ"ש לפריים${est ? ` · מודל ${f1(est)} מ"ש` : ''}`);
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out, null, 1));
