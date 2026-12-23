#!/usr/bin/env node
// מה עולה הכי הרבה באיכות הגבוהה (r3-perf-gpu, v2.0.5) — high מול medium באותן תחנות, ביום / בלילה / בגשם.
// SwiftShader הוא GPU בתוכנה (על ה-CPU), ולכן לצד הזמן נמדדים גם מדדים דטרמיניסטיים:
//   קריאות ציור, משולשים, תוכניות שיידר, מעברים (כל renderer.render / יעד ציור), גודל יעדי הציור, פיקסלים שנכתבו
//   (פיקסלים × מעברי מסך מלא), וזמן SwiftShader לכל קבוצה (סנכרון readPixels לפני ואחרי כל קריאה — כמו cost.mjs).
// node tests/perf/gpu/hq.mjs [--q medium,high] [--stops a,b] [--conds day,night,rain] [--frames 3] [--json f] [--shots dir]
//   ‏--bench 'city-facade|city-ground' — מחיר השיידר של חומרים לפי שם (כל קריאה 5 פעמים, המהירה), ובשדה gaps — ציור ראשון מול חזרה: פער = כפל ציור: להשוות גרסאות של שיידר
//   ‏--params 'x=1&y=2' — פרמטרים לכתובת (השוואה: ‎--params wrefl=off) · ‏TC3D_DIST — בנייה אחרת.
// הקנבס: 1280×720 CSS ב-dpr 1.5 (כמו אצל הבעלים); high מצייר ב-pixelRatio 1.25 (‏1600×900), medium ב-1 (‏1280×720).
// להריץ לבד (דפדפן אחד במכונה בזמן מדידה).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const QS = arg('--q', 'medium,high').split(',');
const FRAMES = Number(arg('--frames', 4)); // זוגי (עבודה של כל פריים שני)
const CONDS = arg('--conds', 'day,night,rain').split(',');
const EXTRA = arg('--params', '');
const SHOTS = arg('--shots', null);
const jsonOut = arg('--json', null);
// ‏--size 960x540 — גודל החלון (CSS; dpr 1.5). SwiftShader: ב-1280×720 פריים high ~10+ שנ' — לסריקה מהירה חלון קטן
const [VW, VH] = arg('--size', '1280x720').split('x').map(Number);
// ‏--dpr 1.25 — הבעלים (1920×1080 ב-125%); עם ‎--params rweak=1 — הכרטיס המשולב שלו
const DPR = Number(arg('--dpr', 1.5));
const t00 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t00) / 1000).toFixed(0)}s]`, ...a);
const COND = { day: { tod: 12, wx: 'clear' }, night: { tod: 22, wx: 'clear' }, rain: { tod: 12, wx: 'rain' } };

// התחנות: איך מגיעים (בתוך page.evaluate — הפונקציה כטקסט). road — הכביש הקרוב ל-POI ונסיעה קצרה;
// look — מצלמה קבועה (x,y,z → מבט אל tx,ty,tz); inside — פנים (קניון / טרמינל).
const STOPS = {
  center: { poi: 'city_square', how: 'road' },
  skytower: { how: 'show' },
  port: { poi: 'port_containers', how: 'road' },
  airport: { poi: 'airport_terminal', how: 'road' },
  bay: { poi: 'promenade', how: 'look', look: [929, 0, 1650, 400, 4, 1700] }, // הטיילת מול הים — ההשתקפות במים
  hills: { poi: 'hills_lookout', how: 'look', look: [3452, 0, 552, 2000, 60, 1800] },
  oldtown: { poi: 'old_town_market', how: 'road' },
  suburb: { poi: 'home', how: 'road' }, // הרחוב של הבית (הפרברים) — צמחייה, חזיתות נמוכות
  alley: { poi: 'old_town_market', how: 'look', look: [1300, 0, 1955, 1355, 3, 1928] }, // סמטה מרוצפת (71)
  mall_in: { how: 'inside', place: 'mall' },
  terminal_in: { how: 'inside', place: 'terminal' },
};
const STOP_IDS = arg('--stops', Object.keys(STOPS).join(',')).split(',');

const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

async function placeAt(page, st) {
  return page.evaluate(async (st) => {
    const T = window.__TC3D; const W = T.api('world'); const C = T.api('city'); const P = T.api('player');
    T.input.clear();
    if (st.how === 'inside') {
      const ok = await window.__hqEnter(st.place);
      if (!ok) return { ok: false, why: 'כניסה ל-' + st.place + ' נכשלה' };
      T.step(90);
      return { ok: true };
    }
    if (st.how === 'show') {
      // מגדל הרקיע: מהתצפית ליד האגם אל המגדל, באמצע המופע (tests/city/skytower.mjs)
      const sk = C.skytower(); const inf = sk.info();
      const [vx, vz] = inf.view;
      P.teleport(vx, vz + 6, 0); T.step(30);
      sk.startShow(0); T.step(1); T.step(60 * 20);
      T.api('render').setCameraOverride({ x: vx, y: inf.ground + 8, z: vz + 6, lx: inf.x, ly: inf.ground + 120, lz: inf.z, fov: 60 });
      T.step(2);
      return { ok: true, show: sk.show() };
    }
    if (st.how === 'look') {
      const [x, , z, tx, ty, tz] = st.look;
      const g = W.heightAt ? W.heightAt(x, z) : 0;
      P.teleport(x, z, 0);
      T.step(30);
      T.api('render').setCameraOverride({ x, y: g + 8, z, lx: tx, ly: ty, lz: tz, fov: 60 });
      T.step(5);
      return { ok: true };
    }
    const p = st.poi === 'home' ? (T.api('home').info() || {}).door : W.poi(st.poi);
    if (!p) return { ok: false, why: 'אין POI ' + st.poi };
    const n = C.nearestRoad(p.x, p.z, 400) || { x: p.x, z: p.z, heading: 0 };
    P.teleport(n.x, n.z, n.heading || 0);
    T.step(120);
    T.input.hold('up'); T.step(60); T.input.release('up');
    T.step(30);
    return { ok: true };
  }, st);
}

async function measure(page) {
  return page.evaluate(async ([FRAMES, BENCH]) => {
    const T = window.__TC3D; const R = T.api('render');
    const ren = R.renderer(); const gl = ren.getContext(); const main = R.scene();
    const owner = (top) => {
      const n = (top.name || top.type || '').toLowerCase();
      if (n === 'tc-sky') return 'sky';
      if (n.startsWith('tc-water') || n.startsWith('render:water')) return 'water';
      if (n.startsWith('tc-rain')) return 'rain';
      if (n.startsWith('world')) return 'world';
      if (n.startsWith('city')) return 'city';
      if (n.startsWith('traffic') || n.startsWith('transit') || n.startsWith('plane') || n.startsWith('airport-fleet')) return 'traffic';
      if (n.startsWith('veh') || n.startsWith('car')) return 'vehicles';
      if (n.startsWith('peds')) return 'peds';
      if (n.startsWith('yosef') || n.startsWith('player') || n.startsWith('npc')) return 'player';
      if (n.startsWith('tc-') || n.startsWith('render')) return 'render';
      return 'other:' + n.slice(0, 16);
    };
    let curPass = 'main';
    const cat = (obj, scene, mat) => {
      if (scene === null) return 'shadow';
      if (scene !== main) return 'pass:' + (mat.name || mat.type).slice(0, 24);
      let top = obj;
      while (top.parent && !top.parent.isScene) top = top.parent;
      const o = owner(top);
      const pre = curPass === 'main' ? '' : curPass + ':';
      if (o === 'world') {
        const n = (obj.name || '') + ' ' + (mat.name || '');
        if (/veg|tree|shrub|reed|grass/i.test(n)) return pre + 'veg';
        if (/ground|terrain/i.test(n)) return pre + 'ground';
        return pre + 'world';
      }
      return pre + o;
    };
    const sfb = gl.createFramebuffer(), stex = gl.createTexture(), px = new Uint8Array(4);
    gl.bindTexture(gl.TEXTURE_2D, stex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1); gl.bindTexture(gl.TEXTURE_2D, null);
    const sync = () => {
      const p = gl.getParameter(gl.FRAMEBUFFER_BINDING);
      gl.bindFramebuffer(gl.FRAMEBUFFER, sfb);
      if (!sync.ok) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, stex, 0); sync.ok = true; }
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.bindFramebuffer(gl.FRAMEBUFFER, p);
    };
    let fin = 0;
    { const v = []; for (let i = 0; i < 30; i++) { sync(); const t0 = performance.now(); sync(); v.push(performance.now() - t0); } v.sort((a, b) => a - b); fin = v[15]; }
    let rec = null, bench = null;
    const origRBD = ren.renderBufferDirect.bind(ren);
    ren.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
      if (bench && scene === main && bench.re.test(material.name || material.type)) {
        // אותה קריאה כמה פעמים ברצף, והמהירה מביניהן: מחיר השיידר של החומר הזה, כמעט בלי רעש המכונה
        let m = Infinity, first = 0;
        for (let i = 0; i < bench.n; i++) { sync(); const t0 = performance.now(); origRBD(camera, scene, geometry, material, object, group); sync(); const dt = performance.now() - t0 - fin; if (!i) first = dt; m = Math.min(m, dt); }
        const on = (object.name || object.type) + '|' + (material.name || material.type); (bench.gap[on] || (bench.gap[on] = [0, 0]))[0] += first; bench.gap[on][1] += m;
        const k = material.name || material.type; bench.out[k] = (bench.out[k] || 0) + m;
        return undefined;
      }
      if (!rec) return origRBD(camera, scene, geometry, material, object, group);
      sync();
      const tr0 = ren.info.render.triangles, t0 = performance.now();
      origRBD(camera, scene, geometry, material, object, group);
      sync();
      const ms = Math.max(0, performance.now() - t0 - fin);
      const k = cat(object, scene, material);
      const e = rec.cats[k] || (rec.cats[k] = { ms: 0, n: 0, tris: 0 });
      const dt = ren.info.render.triangles - tr0;
      e.ms += ms; e.n++; e.tris += dt;
      const nm = k + ':' + (object.name || object.type).slice(0, 28) + '|' + (material.name || material.type).slice(0, 20);
      rec.objs[nm] = (rec.objs[nm] || 0) + ms;
      rec.otris[nm] = (rec.otris[nm] || 0) + dt;
    };
    // מעברים: כל renderer.render — עם היעד וגודלו (המים, מפת הסביבה, הצל עוברים דרך render או renderBufferDirect)
    // זיכרון לפריים (מ"ב, הערכה): מה שהכרטיס כותב וקורא במאגרים. בכרטיס משולב הזיכרון משותף עם המעבד (~20–40 ג'יגה לשנייה),
    // ו-SwiftShader לא מראה את זה. סצנה: פיקסלים × דגימות × (צבע + עומק) × ציור כפול 1.8, ועוד הפענוח של ה-MSAA; מסך מלא: כתיבה + קריאה
    const bpp = (rt) => (!rt ? 4 : rt.texture.type === 1016 ? 8 : 4); // HalfFloatType = 1016
    const passBytes = (scene, rt) => {
      const px = rt ? rt.width * rt.height : ren.domElement.width * ren.domElement.height, c = bpp(rt), s = Math.max(1, (rt && rt.samples) || 1);
      if (rt && rt.isWebGLCubeRenderTarget) return 0; // מפת הסביבה — עבודה תקופתית, נמדדת בנפרד
      if (scene === main) return (px * s * (c + 4) * 1.8 + (s > 1 ? px * (s * c + c) : 0)) / 1e6;
      return (px * c * 2) / 1e6;
    };
    const shadowBytes = () => { let b = 0; main.traverse((o) => { if (o.isLight && o.castShadow && o.shadow && o.shadow.autoUpdate && ren.shadowMap.autoUpdate) b += o.shadow.mapSize.x * o.shadow.mapSize.y * 4 * 1.5; }); return b / 1e6; };
    const origRender = ren.render.bind(ren);
    ren.render = function (scene, camera) {
      if (!rec) return origRender(scene, camera);
      const rt = ren.getRenderTarget();
      const key = (scene === main ? 'scene' : (scene.name || scene.type).slice(0, 20)) + '@' + (rt ? rt.width + 'x' + rt.height + (rt.samples ? 'm' + rt.samples : '') : 'canvas');
      rec.passes[key] = (rec.passes[key] || 0) + 1;
      rec.mem += passBytes(scene, rt);
      const prev = curPass;
      if (scene === main && rt && rt.texture && /refl/.test(rt.texture.name || '')) curPass = 'refl';
      else if (scene === main && rt && rt.isWebGLCubeRenderTarget) curPass = 'cube';
      const r = origRender(scene, camera);
      curPass = prev;
      return r;
    };
    // כיול: עבודת שיידר קבועה (לא תלויה בגרסת המשחק) — מהירות המכונה משתנה עד 20% בין ריצות. ‏fast2x.mjs מנרמל לפיה
    const calib = (() => {
      const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; };
      const pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }'));
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; uniform sampler2D t; out vec4 o; void main(){ vec3 c = vec3(0.0); vec2 u = gl_FragCoord.xy / 256.0; for (int i = 0; i < 12; i++) { c += texture(t, u + float(i) * 0.037).rgb; c = c * c * 0.5 + sin(c + float(i)) * 0.25; } o = vec4(c, 1.0); }'));
      gl.linkProgram(pr);
      const N = 512, fb = gl.createFramebuffer(), tx = gl.createTexture(), src = gl.createTexture(), vao = gl.createVertexArray();
      return () => {
        const st = { pr: gl.getParameter(gl.CURRENT_PROGRAM), fb: gl.getParameter(gl.FRAMEBUFFER_BINDING), vp: gl.getParameter(gl.VIEWPORT), va: gl.getParameter(gl.VERTEX_ARRAY_BINDING), at: gl.getParameter(gl.ACTIVE_TEXTURE), on: [gl.DEPTH_TEST, gl.BLEND, gl.CULL_FACE, gl.SCISSOR_TEST].map((c) => [c, gl.isEnabled(c)]), cm: gl.getParameter(gl.COLOR_WRITEMASK) };
        gl.activeTexture(gl.TEXTURE0);
        const tb = gl.getParameter(gl.TEXTURE_BINDING_2D);
        if (!calib.ok) {
          gl.bindTexture(gl.TEXTURE_2D, tx); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, N, N);
          gl.bindTexture(gl.TEXTURE_2D, src); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 64, 64);
          gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0);
          calib.ok = true;
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, N, N); gl.useProgram(pr); gl.bindVertexArray(vao); gl.bindTexture(gl.TEXTURE_2D, src); gl.colorMask(true, true, true, true);
        for (const [c] of st.on) gl.disable(c);
        const v = [];
        for (let i = 0; i < 6; i++) { sync(); const t0 = performance.now(); gl.drawArrays(gl.TRIANGLES, 0, 3); sync(); v.push(performance.now() - t0 - fin); }
        gl.bindTexture(gl.TEXTURE_2D, tb); gl.activeTexture(st.at); gl.useProgram(st.pr); gl.bindFramebuffer(gl.FRAMEBUFFER, st.fb); gl.viewport(...st.vp); gl.bindVertexArray(st.va); gl.colorMask(...st.cm);
        for (const [c, on] of st.on) if (on) gl.enable(c);
        return Math.min(...v.slice(1));
      };
    })();
    const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
    // חימום (קומפילציה, העלאות). בין הפריימים — חזרה לדפדפן, כמו במשחק: תשובה של שאילתת GPU (render/seen.js — האם רואים מים)
    // לא מגיעה בתוך אותה משימת JS
    const yieldTask = () => new Promise((r) => setTimeout(r, 0));
    for (let i = 0; i < 14; i++) { T.render(); await yieldTask(); }
    const frames = [], cal = [calib()];
    for (let f = 0; f < FRAMES; f++) {
      rec = { cats: {}, objs: {}, otris: {}, passes: {}, mem: 0 };
      ren.info.reset();
      sync();
      const t0 = performance.now();
      T.render();
      sync();
      const wall = performance.now() - t0;
      rec.mem += shadowBytes();
      const s = R.stats();
      frames.push({ wall, rec, calls: ren.info.render.calls, tris: ren.info.render.triangles, statsCalls: s.calls });
      rec = null;
      await yieldTask();
      // בלי T.step בין הפריימים: step מצייר פריים נוסף (לא נמדד), וכך כל הנמדדים יצאו באותה זוגיות — ועבודה שנעשית כל
      // פריים שני (שכבות הצל המדורגות, ההשתקפות) הייתה נמדדת תמיד או אף פעם. ‏FRAMES זוגי → בדיוק חצי מכל סוג.
    }
    cal.push(calib());
    const mats = {}, gaps = {}; // gaps — [ציור ראשון, חזרה]: פער גדול = כפל ציור (פיקסלים שהוצללו ואז הוסתרו)
    if (BENCH) {
      for (let r = 0; r < 3; r++) { bench = { re: new RegExp(BENCH), n: 5, out: {}, gap: {} }; T.render(); for (const k in bench.gap) { const g = gaps[k] || (gaps[k] = [Infinity, Infinity]); g[0] = Math.min(g[0], bench.gap[k][0]); g[1] = Math.min(g[1], bench.gap[k][1]); } for (const k in bench.out) mats[k] = Math.min(mats[k] || Infinity, bench.out[k]); bench = null; await yieldTask(); }
    }
    ren.renderBufferDirect = origRBD; ren.render = origRender;
    // הפריים השלם, סנכרון אחד בסוף ובלי מדידה סביב כל קריאה: זה הזמן שמשווים בו. ‏sum (סכום הקריאות) כולל תקורה קבועה לכל
    // קריאה — הסנכרון שובר את מעבר הציור — ולכן הוא מנפח קבוצות עם הרבה קריאות. הוא טוב רק לדירוג
    const wh = [];
    for (let f = 0; f < (BENCH ? 4 : 20); f++) { sync(); const t0 = performance.now(); T.render(); sync(); wh.push(performance.now() - t0); await yieldTask(); }
    const catNames = [...new Set(frames.flatMap((f) => Object.keys(f.rec.cats)))];
    const cats = {};
    // ממוצע (לא חציון): עם עדכון מדורג של שכבות הצל / השתקפות כל פריים שני — הפריימים מתחלפים, והממוצע הוא העלות האמיתית
    const mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
    for (const c of catNames) cats[c] = { ms: mean(frames.map((f) => (f.rec.cats[c] ? f.rec.cats[c].ms : 0))), n: Math.max(...frames.map((f) => (f.rec.cats[c] ? f.rec.cats[c].n : 0))), tris: mean(frames.map((f) => (f.rec.cats[c] ? f.rec.cats[c].tris : 0))) };
    const objAgg = {};
    for (const f of frames) for (const [k, v] of Object.entries(f.rec.objs)) (objAgg[k] || (objAgg[k] = [])).push(v);
    const top = Object.entries(objAgg).map(([k, v]) => [k, med(v.concat(new Array(Math.max(0, frames.length - v.length)).fill(0)))]).sort((a, b) => b[1] - a[1]).slice(0, 40);
    const sum = Object.values(cats).reduce((a, c) => a + c.ms, 0);
    const snap = T.state().render || {};
    const sh = ren.shadowMap;
    return {
      cal: mean(cal), whole: mean(wh),
      // המהירה מבין 5 רביעיות פריימים (רביעייה = מחזור מלא של שכבות הצל): המכונה משותפת, ורעש רק מוסיף זמן
      best: Math.min(...[0, 4, 8, 12, 16].filter((i) => i < wh.length).map((i) => mean(wh.slice(i, i + 4)))),
      wall: med(frames.map((f) => f.wall)), sum, cats, top,
      // משולשים לכל אובייקט, ממוצע לפריים (מדד בלי רעש — למצוא גיאומטריה מיותרת)
      topTris: Object.entries(frames.reduce((o, f) => { for (const [k, v] of Object.entries(f.rec.otris)) o[k] = (o[k] || 0) + v / frames.length; return o; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 40),
      calls: Math.max(...frames.map((f) => f.calls)), tris: Math.max(...frames.map((f) => f.tris)),
      mem: mean(frames.map((f) => f.rec.mem)),
      // עבודה תקופתית (מפת הסביבה: פעם בכמה שניות) — לא חלק מהפריים הרגיל; הסכום שלה והפריים הגרוע
      env: mean(frames.map((f) => Object.entries(f.rec.cats).reduce((a, [k, v]) => a + (/PMREM|TcSkyEnv/.test(k) ? v.ms : 0), 0))),
      mats, gaps: Object.entries(gaps).sort((a, b) => b[1][0] - b[1][1] - a[1][0] + a[1][1]).slice(0, 25), passes: frames[frames.length - 1].rec.passes,
      programs: ren.info.programs.length,
      canvas: [ren.domElement.width, ren.domElement.height], pr: ren.getPixelRatio(), quality: snap.quality,
      shadowOn: sh.enabled, water: snap.water || null,
    };
  }, [FRAMES, arg('--bench', '')]);
}

const out = { frames: FRAMES, params: EXTRA, runs: [] };
for (const q of QS) {
  for (const cn of CONDS) {
    const c = COND[cn];
    const page = await browser.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: DPR });
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
    await page.goto(server.url + `?test&nomenu&nosave&rstill&rsoft=0&rq=${q}&tod=${c.tod}&weather=${c.wx}${EXTRA ? '&' + EXTRA : ''}`);
    await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 900000 });
    log(q, cn, 'מוכן');
    await page.evaluate(() => {
      const T = window.__TC3D;
      const obj = (place) => (place === 'mall' ? T.api('city').mall() : T.api('city').terminal());
      window.__hqEnter = async (place) => {
        const P = T.api('player'); const o = obj(place); if (!o) return false;
        T.api('render').setCameraOverride(null);
        if (P.mode() === 'drive') { P.exit(); T.step(40); }
        const d = o.door(); P.teleport(d.x - 6, d.z - 9, 0); T.step(10);
        // enter() אסינכרוני (בונה את הפנים עם setTimeout) — מחכים לו בזמן אמת, ורק אז צעדים
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        const pr = Promise.resolve(o.enter()).catch(() => false);
        for (let i = 0; i < 600 && !o.inside(); i++) { await sleep(50); if (i % 5 === 4) T.step(2); }
        await Promise.race([pr, sleep(100)]);
        if (!o.inside()) return false;
        // נקודת מבט מייצגת: בקניון — המעבר הראשי; בטרמינל — אולם הצ'ק-אין מול הלוח
        if (place === 'mall') o.walkTo(0, 30, 0); else { const z = o.zones(); o.walkTo(z.checkin[0], z.checkin[1], 0); }
        return true;
      };
      window.__hqLeave = async () => {
        for (const place of ['mall', 'terminal']) {
          const o = obj(place); if (!o || !o.inside()) continue;
          const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
          Promise.resolve(o.exit()).catch(() => null);
          for (let i = 0; i < 600 && o.state() !== 'out'; i++) { await sleep(50); if (i % 5 === 4) T.step(2); }
        }
      };
    });
    const stops = [];
    for (const id of STOP_IDS) {
      const st = STOPS[id];
      if (!st) continue;
      const pl = await placeAt(page, st);
      log(q, cn, id, 'במקום', pl.ok ? '' : pl.why);
      if (!pl.ok) { stops.push({ id, missing: pl.why }); continue; }
      const m = await measure(page);
      if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, `${id}_${cn}_${q}.png`) }); }
      await page.evaluate(async () => { if (window.__hqLeave) await window.__hqLeave(); window.__TC3D.api('render').setCameraOverride && window.__TC3D.api('render').setCameraOverride(null); });
      stops.push({ id, ...m });
      log(`${q} ${cn} ${id}: ${m.sum.toFixed(0)} מ"ש (כיול ${m.cal.toFixed(1)}) · ${m.calls} קריאות · ${(m.tris / 1e6).toFixed(2)}M · ${m.programs} תוכניות`);
    }
    out.runs.push({ q, cond: cn, stops, errors: errs.slice(0, 5) });
    await page.close();
  }
}
await browser.close(); await server.close();

// ---------- סיכום ----------
const f0 = (v) => (v == null ? '—' : v.toFixed(0));
const find = (q, cn, id) => { const r = out.runs.find((x) => x.q === q && x.cond === cn); return r && r.stops.find((s) => s.id === id && !s.missing); };
for (const run of out.runs) {
  console.log(`\n== ${run.q} · ${run.cond}`);
  for (const s of run.stops) {
    if (s.missing) { console.log(`  ${s.id}: ${s.missing}`); continue; }
    const cats = Object.entries(s.cats).sort((a, b) => b[1].ms - a[1].ms).slice(0, 9).map(([k, v]) => `${k} ${f0(v.ms)}(${v.n})`).join(' · ');
    console.log(`  ${s.id}: ${f0(s.sum)} מ"ש · קנבס ${s.canvas.join('×')} · קריאות ${s.calls} · ${(s.tris / 1e6).toFixed(2)}M · תוכניות ${s.programs}`);
    console.log(`     ${cats}`);
    console.log(`     מעברים: ${Object.entries(s.passes).map(([k, v]) => k + (v > 1 ? '×' + v : '')).join(' · ')}`);
    console.log(`     הכבדים: ${s.top.slice(0, 5).map(([k, v]) => `${k} ${f0(v)}`).join(' · ')}`);
  }
  if (run.errors.length) console.log('  שגיאות:', run.errors.join(' | '));
}
if (QS.includes('medium') && QS.includes('high')) {
  console.log('\n== היחס high/medium (זמן SwiftShader · קריאות · משולשים)');
  let worst = 0;
  for (const cn of CONDS) for (const id of STOP_IDS) {
    const a = find('medium', cn, id), b = find('high', cn, id);
    if (!a || !b) continue;
    const r = b.sum / Math.max(1, a.sum); worst = Math.max(worst, r);
    console.log(`  ${cn} ${id}: ×${r.toFixed(2)} (${f0(a.sum)}→${f0(b.sum)}) · קריאות ${a.calls}→${b.calls} · ${(a.tris / 1e6).toFixed(2)}→${(b.tris / 1e6).toFixed(2)}M`);
  }
  console.log(`  הגרוע: ×${worst.toFixed(2)} (היעד ≤ ×1.6)`);
  out.worstRatio = worst;
}
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out, null, 1));
process.exit(0); // השרת מחזיק חיבורים פתוחים — בלי זה התהליך לא נגמר
