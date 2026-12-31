#!/usr/bin/env node
// תקיעות בנסיעה (סבב 4, מכונה 44): נסיעה ארוכה בכל אזורי העיר, הלוך וחזור, עם קפיצות F4, רכבל, רכבת, סירה ועבודות —
// ולכל פריים מעל הסף: כמה, איפה, ומה הסיבה (שרשרת הקריאות הכבדה מתוך פרופיל, איסוף זבל, זמן בתוך קריאות GL).
//   node tests/perf/stall_drive.mjs [--q low|high] [--throttle 4] [--min 20] [--seg drive,f4,cable,train,boat,ground] [--th 50]
//                                   [--prof] [--json out.json] [--tod 12] [--draw] [--fps 45]
// הבנייה: TC3D_DIST=<dir> (ל---prof — npx vite build --minify false --outDir <dir>).
// ‏?test&budget&realidle — התקציבים של המשחק. הציור עצמו (drawArrays/drawElements…) מנוטרל כברירת מחדל: SwiftShader לא
// חוסם את החוט הראשי, וכל פריים = עבודת ה-CPU של המשחק + three + העלאות/קומפילציות. ‏--draw — עם ציור אמיתי (איטי).
// ‏--throttle — האטת מעבד דרך CDP (החוט הראשי בלבד). הזמן שבין הפריימים (Workers, טיימרים, async) נספר גם הוא.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const Q = arg('--q', 'low'), THR = Number(arg('--throttle', 1)), MIN = Number(arg('--min', 20)), TH = Number(arg('--th', 50));
const SEGS = arg('--seg', 'drive,f4,cable,train,boat,ground').split(','), PROF = argv.includes('--prof'), DRAW = argv.includes('--draw');
const FPS = Number(arg('--fps', 45)), TOD = arg('--tod', '12'), jsonOut = arg('--json', null), LEGS = arg('--legs', null);
const DIST = process.env.TC3D_DIST || path.join(ROOT, 'dist');

const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(({ DRAW, GLALL }) => {
  const P = WebGL2RenderingContext.prototype;
  window.__gl = { ms: 0, by: {} }; window.__slowAll = [];
  // גם multiDraw (BatchedMesh): בלי זה SwiftShader הידר וצייר באמת, והעצירה שלו (170–200 מ"ש) נראתה כמו "קוד של הדפדפן"
  if (!DRAW) { const ge = P.getExtension; P.getExtension = function (n) { const x = ge.call(this, n); if (x && n === 'WEBGL_multi_draw') { const X = Object.getPrototypeOf(x); for (const k of Object.getOwnPropertyNames(X)) if (/^multiDraw/.test(k)) X[k] = function () {}; } return x; }; }
  if (!DRAW) for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'blitFramebuffer', 'clear']) P[k] = function () {};
  // זמן בתוך קריאות GL וקנבס (העלאות, קומפילציה, קריאה חזרה). קריאה אחת מעל 15 מ"ש — נרשמת עם מי שקרא לה
  const wrap = (proto, k, tag) => {
    const f = proto[k]; if (typeof f !== 'function') return;
    proto[k] = function (...a) {
      const t = performance.now(); const r = f.apply(this, a); const d = performance.now() - t;
      if (d > 0.3) { const G = window.__gl; G.ms += d; G.by[tag + k] = (G.by[tag + k] || 0) + d; if (d > 15) window.__slowAll.push([tag + k, d, new Error().stack.split('\n').slice(2, 9).map((l) => (/at (?:Object\.|async )?([\w.$<>]+) .*\/assets\/([^:]+:\d+)/.exec(l) || []).slice(1).join('@')).filter((x) => x && !/three-|variants/.test(x)).slice(0, 4).join(' ← ')]), (G.slow || (G.slow = [])).push(`${tag}${k} ${d.toFixed(0)}ms ← ${new Error().stack.split('\n').slice(2, 8).map((l) => l.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+\/assets\//, '')).join(' ← ')}`); }
      return r;
    };
  };
  // רק הקריאות הכבדות (‎--glall — הכול; עטיפה של אלפי קריאות קטנות בפריים מנפחת את הזמן, במיוחד עם האטה)
  const HEAVY = ['texImage2D', 'texSubImage2D', 'texStorage2D', 'texImage3D', 'texSubImage3D', 'generateMipmap', 'bufferData', 'bufferSubData', 'linkProgram', 'compileShader', 'getProgramParameter', 'getShaderParameter', 'getProgramInfoLog', 'getShaderInfoLog', 'readPixels', 'getError', 'getParameter', 'getActiveUniform', 'getExtension', 'checkFramebufferStatus'];
  for (const k of GLALL ? Object.getOwnPropertyNames(P) : HEAVY) { const de = Object.getOwnPropertyDescriptor(P, k); if (de && typeof de.value === 'function' && !/^(uniform|vertexAttrib|bindVertex|bindBuffer|constructor|draw)/.test(k)) wrap(P, k, ''); }
  for (const k of ['drawImage', 'getImageData', 'putImageData']) wrap(CanvasRenderingContext2D.prototype, k, '2d.');
  // עבודת JS של המשחק בין הפריימים (Workers, טיימרים, rAF): נמדדת בעטיפה. מה שהדפדפן עצמו עושה שם (הרכבת העמוד — בתוכנה
  // כאן, בכרטיס במחשב אמיתי) לא נספר בפריים, ומדווח בנפרד
  window.__tk = 0;
  const w2 = (fn) => function (...a) { const t = performance.now(); try { return fn.apply(this, a); } finally { window.__tk += performance.now() - t; } };
  const OW = window.Worker;
  window.Worker = class extends OW { set onmessage(f) { super.onmessage = typeof f === 'function' ? w2(f) : f; } get onmessage() { return super.onmessage; } addEventListener(t, f, o) { return super.addEventListener(t, typeof f === 'function' ? w2(f) : f, o); } };
  const st = window.setTimeout, si = window.setInterval, raf = window.requestAnimationFrame;
  window.setTimeout = (f, d, ...a) => st(typeof f === 'function' ? w2(f) : f, d, ...a);
  window.setInterval = (f, d, ...a) => si(typeof f === 'function' ? w2(f) : f, d, ...a);
  window.requestAnimationFrame = (f) => raf(w2(f));
}, { DRAW, GLALL: argv.includes('--glall') });
const tLoad = Date.now();
await page.goto(server.url + `?test&budget&realidle&nosave&nomenu&rq=${Q}&tod=${TOD}&seed=3`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
console.log(`נטען ב-${((Date.now() - tLoad) / 1000).toFixed(1)} שנ'`);
const cdp = await page.context().newCDPSession(page);
if (THR > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: THR });
if (PROF) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); }

const marks = new Map();
if (PROF || argv.includes('--alloc')) for (const f of fs.readdirSync(path.join(DIST, 'assets')).filter((x) => x.endsWith('.js'))) {
  const m = []; fs.readFileSync(path.join(DIST, 'assets', f), 'utf8').split('\n').forEach((l, i) => { const r = /^\/\/#region (\S+)/.exec(l) || /^\/\/ (src\/\S+)/.exec(l); if (r) m.push([i + 1, r[1]]); }); marks.set(f, m);
}
const srcOf = (url, line) => { const f = (url || '').split('/').pop(); const m = marks.get(f); if (!m || !m.length) return (f || 'native') + ':' + line; let s = f; for (const [i, p] of m) { if (i <= line) s = p; else break; } return s.replace(/^src\/systems\//, '').replace(/^node_modules\//, ''); };

await page.evaluate(({ TH, FPS, DRAW, NOFIN, NOYIELD, LEGSEC }) => {
  const T = window.__TC3D; const A = (id) => T.api(id);
  const info = A('render').renderer().info, gl = A('render').renderer().getContext();
  const mem = () => performance.memory.usedJSHeapSize;
  const ch = new MessageChannel(); let wake = null; ch.port1.onmessage = () => { const w = wake; wake = null; if (w) w(); };
  const yieldNow = NOYIELD ? async () => {} : () => new Promise((r) => { wake = r; ch.port2.postMessage(0); });
  let acc = 0, lastEnd = performance.now();
  const S = window.__SD = {
    browser: 0, LEGSEC, n: 0, simSec: 0, cpu: [], heavy: [], seg: '', last: { pg: info.programs.length, g: info.memory.geometries, tx: info.memory.textures, h: mem() },
    async frame(label) {
      if (S.fresh) { S.fresh = false; await yieldNow(); lastEnd = performance.now(); }
      acc += 60 / FPS; const k = Math.floor(acc); acc -= k;
      // כיול: עומס JS קבוע כל 300 פריימים, מחוץ למדידה — מהירות המכונה בענן נעה ב-±25% בין ריצות ובאמצע ריצה
      if (S.n % 300 === 0) { const t = performance.now(); let q = 0; for (let i = 1; i < 60000; i++) q += Math.sin(i) * Math.sqrt(i); S.calib.push(performance.now() - t + (q === 1 ? 1 : 0)); lastEnd = performance.now(); }
      const tk0 = window.__tk; await yieldNow(); const tasks = window.__tk - tk0;
      if (DRAW && !NOFIN) { gl.finish(); lastEnd = performance.now(); }
      const t0 = lastEnd; // כולל מה שרץ בין הפריימים
      const ts = performance.now();
      window.__gl.ms = 0; window.__gl.by = {}; window.__gl.slow = null;
      T.takeTiming(); if (T.clearMarks) T.clearMarks();
      T.stepOnly(k);
      const t1 = performance.now(); lastEnd = t1;
      const ms = t1 - ts + tasks; S.n++; if (ts - t0 - tasks > 50) S.browser++; S.simSec += k / 60; S.cpu.push(ms);
      const L = S.last, pg = info.programs.length, g = info.memory.geometries, tx = info.memory.textures, h = mem();
      const tm = T.takeTiming(); for (const s in tm) S.sys[s] = (S.sys[s] || 0) + tm[s].u + tm[s].f;
      if (ms > TH) {
        const id = T.idle(), p = A('player').position();
        const top = Object.entries(tm).map(([s, v]) => [s, v.u + v.f]).filter((x) => x[1] > 2).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([s, v]) => `${s} ${v.toFixed(0)}`).join(', ');
        const mk = Object.entries(T.takeMarks()).filter(([, v]) => v > 2).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([s, v]) => `${s} ${v.toFixed(0)}`).join(', ');
        S.heavy.push({ seg: S.seg, l: label, n: S.n, sim: +S.simSec.toFixed(1), x: Math.round(p.x), z: Math.round(p.z), t0, t1, ms: +ms.toFixed(1), between: +tasks.toFixed(1), k, top, mk, idle: `${id.frameKey || ''} ${(id.frameMs || 0).toFixed(1)}`, gl: +window.__gl.ms.toFixed(1), glBy: Object.entries(window.__gl.by).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([a, b]) => `${a} ${b.toFixed(0)}`).join(', '), slow: (window.__gl.slow || []).slice(0, 4), pg: pg - L.pg, g: g - L.g, tx: tx - L.tx, gc: h < L.h - 5e5 ? +((L.h - h) / 1048576).toFixed(1) : 0 });
        lastEnd = performance.now();
      }
      if (pg > L.pg) S.progs.push({ n: S.n, sim: +S.simSec.toFixed(1), seg: S.seg, l: label, ms: +ms.toFixed(0), list: S.progDiff(L.pg) });
      L.pg = pg; L.g = g; L.tx = tx; L.h = h;
    },
    async run(label, n, each) { for (let i = 0; i < n; i++) { if (each && each(i) === false) break; await S.frame(label); } },
    async until(label, max, cond) { for (let i = 0; i < max; i++) { if (cond()) return true; await S.frame(label); } return cond(); },
    // תוכניות חדשות: השם, וההבדל במפתח מול התוכנית הקיימת הכי דומה (כמה אורות, מיפוי טונים, מופעים…)
    progs: [], sys: {}, calib: [],
    progDiff(from) {
      const A0 = info.programs.map((p) => ({ name: p.name, k: p.cacheKey.split(',') }));
      return A0.slice(from).map((p) => { let best = null, bd = 1e9; for (let i = 0; i < from; i++) { const q = A0[i]; if (q.name !== p.name || q.k.length !== p.k.length) continue; let d = 0; for (let j = 0; j < q.k.length; j++) if (q.k[j] !== p.k[j]) d++; if (d < bd) { bd = d; best = q; } }
        return p.name + (best ? ' Δ' + p.k.map((v, j) => (v !== best.k[j] ? `${j}/${p.k.length}:${String(best.k[j]).slice(0, 24)}→${String(v).slice(0, 24)}` : null)).filter(Boolean).slice(0, 5).join(' ') : ' (חדשה)'); });
    },
    snapMem() { if (window.gc) { window.gc(); window.gc(); } lastEnd = performance.now(); return { sim: Math.round(S.simSec), heapMB: +(mem() / 1048576).toFixed(1), geo: info.memory.geometries, tex: info.memory.textures, prog: info.programs.length }; },
    calm() { try { const M = A('missions'); if (M.active()) M.abort(); } catch { /* */ } try { const PO = A('police'); PO.clear('perf'); PO.setWanted(0, 'perf'); } catch { /* */ } T.input.clear(); },
    // נוהגים (קלט אמיתי: גז, בלם, היגוי) לאורך מסלול כבישים; נתקענו — 25 מ' קדימה. עד maxSec שניות
    async drive(label, from, to, maxSec) {
      const C = A('city'), P = A('player'), V = A('vehicles');
      const r = C.route(from, to) || []; const path = [];
      for (const q of r) { const l = path[path.length - 1]; if (!l || Math.hypot(l[0] - q[0], l[1] - q[1]) > 2) path.push([q[0], q[1]]); }
      if (path.length < 2) return false;
      const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
      if (P.mode() !== 'drive') { const me = P.position(); const vid = V.nearest(me.x, me.z, 400); if (vid) { const v = V.get(vid); P.teleport(v.x + 1.2, v.z, v.heading); await S.frame(label); P.enter(vid); await S.run(label, 60); } }
      { const me = P.position(); if (Math.hypot(me.x - path[0][0], me.z - path[0][1]) > 60) P.teleport(path[0][0], path[0][1], Math.atan2(path[1][0] - path[0][0], -(path[1][1] - path[0][1]))); }
      let idx = 0, stuck = 0, jumps = 0; const o = {};
      await S.run(label, Math.round(maxSec * FPS), () => {
        const p = P.positionInto(o);
        while (idx + 1 < path.length && (Math.hypot(path[idx][0] - p.x, path[idx][1] - p.z) < 12 || (path[idx + 1][0] - path[idx][0]) * (p.x - path[idx][0]) + (path[idx + 1][1] - path[idx][1]) * (p.z - path[idx][1]) > 0)) idx++;
        if (idx >= path.length - 1) return false;
        let j = idx, d = 0; const sp = Math.abs(p.speed || 0), look = 14 + Math.min(16, sp);
        while (j + 1 < path.length && d < look) { d += Math.hypot(path[j + 1][0] - path[j][0], path[j + 1][1] - path[j][1]); j++; }
        const err = wrap(Math.atan2(path[j][0] - p.x, -(path[j][1] - p.z)) - p.heading), I = T.input;
        const vMax = Math.abs(err) > 0.6 ? 8 : Math.abs(err) > 0.3 ? 14 : 30;
        if (err > 0.06) { I.hold('right'); I.release('left'); } else if (err < -0.06) { I.hold('left'); I.release('right'); } else { I.release('left'); I.release('right'); }
        if (sp < vMax) { I.hold('up'); I.release('down'); } else if (sp > vMax + 4) { I.release('up'); I.hold('down'); } else { I.release('up'); I.release('down'); }
        stuck = sp < 1 ? stuck + 1 : 0;
        if (stuck > 60) { let k = Math.min(path.length - 2, idx); let q = 0; while (k + 2 < path.length && q < 25) { q += Math.hypot(path[k + 1][0] - path[k][0], path[k + 1][1] - path[k][1]); k++; } P.teleport(path[k][0], path[k][1], Math.atan2(path[k + 1][0] - path[k][0], -(path[k + 1][1] - path[k][1]))); idx = k; stuck = 0; jumps++; }
      });
      T.input.clear();
      return { reached: idx >= path.length - 1, jumps };
    },
    T, A,
  };
  T.timing(true);
}, { TH, FPS, DRAW, NOFIN: argv.includes('--nofinish'), NOYIELD: argv.includes('--noyield'), LEGSEC: Number(arg('--legsec', 150)) });

// הקטעים. כל אחד מתחלק ל"רגליים" קצרות, כדי שהפרופיל של כל אחת יהיה קטן
// --tour smooth — המסלול של r8-smooth: הכיכר, העיר העתיקה, גשר האי הלוך וחזור, הגשר התלוי, החווה, הכביש המהיר, שדה התעופה. או רשימת מקומות עם פסיקים
const SMOOTH = ['city_square', 'old_town_market', 'island_bridge', 'island_harbor', 'old_town_market', 'river_bridge_suspension', 'city_square', 'turbo_farm', 'ring_road_north', 'hospital', 'ring_road_south', 'airport_terminal', 'city_square'];
const TR = arg('--tour', null);
const TOUR = TR ? (TR === 'smooth' ? SMOOTH : TR.split(',')) : ['airport_terminal', 'hills_lookout', 'airport_terminal', 'port_gate', 'port_containers', 'promenade', 'marina', 'beach', 'island_harbor', 'lighthouse', 'island_bridge', 'old_town_market', 'city_square', 'sky_tower', 'mall', 'hospital', 'ring_road_north', 'hills_road_top', 'gas_station_2', 'science_museum', 'police_hq', 'racetrack', 'stadium', 'gas_station_4', 'ring_road_south', 'airport_terminal', 'garage_turbo', 'twin_towers', 'fire_station', 'port_gate', 'hills_lookout', 'city_square', 'airport_terminal'];
const legs = [];
for (const s of SEGS) {
  if (s === 'drive') {
    // הלוך, חזור, ושוב — עד MIN דקות
    const seq = []; while (seq.length < 400) seq.push(...TOUR, ...[...TOUR].reverse());
    for (let i = 0; i + 1 < seq.length; i++) if (seq[i] !== seq[i + 1]) legs.push(['drive', seq[i], seq[i + 1]]);
  } else legs.push([s]);
}
const FN = {
  // יממה שלמה וכל מצבי מזג האוויר, במקום אחד: אסור שאף תוכנית תתקמפל
  day: async () => { const S = window.__SD, T = S.T, R = S.A('render'); S.calm(); const n0 = R.renderer().info.programs.length;
    for (let h = 12; h <= 36; h += 0.25) { S.seg = 'day ' + (h % 24); T.setTime(h % 24); await S.run('שעה', 2); }
    // הדמדומים בקצב האמיתי של השעון: החלון שבו עוצמת האור ~0 קצר מדקת משחק (19:17, ובזריחה)
    for (const h of [19.2, 4.6, 5.0, 5.4]) { S.seg = 'twilight ' + h; T.setTime(h); await S.run('דמדומים', h > 19 ? 45 * 12 : 45 * 24); }
    const out = {}; for (const k of ['clear', 'cloudy', 'rain', 'storm', 'fog', 'clear']) { S.seg = 'weather ' + k; try { R.setWeather(k, 0.1); } catch (e) { out[k] = e.message; } await S.run('מזג', 60); T.setTime(22); await S.run('לילה', 20); T.setTime(12); await S.run('יום', 20); }
    return { programs: [n0, R.renderer().info.programs.length], ...out }; },
  // החלפת איכות באמצע נסיעה (הבקר האוטומטי עושה את זה לבד): כמה תוכניות מתקמפלות ובכמה זמן
  quality: async () => { const S = window.__SD, T = S.T, R = S.A('render'); S.calm(); const n = () => R.renderer().info.programs.length, out = [n()];
    for (const q of ['medium', 'low', 'medium', 'low']) { S.seg = 'quality ' + q; T.settings.set('quality', q); await S.run('איכות', 90); out.push(n()); } return { programs: out }; },
  // יוצאים מהשדה לפינה הצפון-מזרחית וחוזרים (השחזור של התקיעה בעבודת שירותי הקרקע, בלי ההמתנה)
  air: async () => { const S = window.__SD, W = S.A('world'), P = S.A('player'); S.calm(); S.seg = 'air'; const a = W.poi('airport_terminal'), b = W.poi('hills_lookout');
    await S.run('ליד', 60); P.teleport(b.x, b.z, 0); await S.run('רחוק', 45 * 6);
    for (let i = 0; i <= 45 * 14; i++) { const k = Math.min(1, i / (45 * 10)), x = b.x + (a.x - b.x) * k, z = b.z + (a.z - b.z) * k; P.teleport(x, z, Math.atan2(a.x - b.x, -(a.z - b.z))); await S.frame('חזרה ' + Math.round(Math.hypot(a.x - x, a.z - z) / 100) + '00'); } return true; },
  drive: async ([, a, b]) => { const S = window.__SD, W = S.A('world'); S.seg = `${a}→${b}`; return S.drive('drive', W.poi(a), W.poi(b), window.__SD.LEGSEC); },
  // קפיצות F4 — מקום למקום, כמו ui/warp.js jump, 4 שנ' בכל מקום, הלוך וחזור
  f4: async () => { const S = window.__SD, W = S.A('world'), C = S.A('city'), P = S.A('player'); S.calm(); S.seg = 'f4';
    const ids = ['airport_terminal', 'hills_lookout', 'port_containers', 'mall', 'lighthouse', 'sky_tower', 'marina', 'racetrack', 'garage_turbo', 'hospital'];
    for (const id of [...ids, ...ids.slice().reverse()]) { const p = W.poi(id); const r = C.nearestRoad(p.x, p.z, 300) || p; P.teleport(r.x, r.z, r.heading || 0); S.T.emit('debug:warp', { x: r.x, z: r.z }); await S.run('f4:' + id, 180); } return true; },
  cable: async () => { const S = window.__SD, P = S.A('player'), C = S.A('city').cablecar(); S.calm(); S.seg = 'cable'; if (!C) return false;
    if (P.mode() === 'drive') { P.exit(); await S.run('exitcar', 40); }
    const pl = C.platform('bottom', 12, 6.3); P.teleport(pl.x, pl.z, 0); await S.run('walk', 60);
    for (let k = 0, ok = false; k < 200 && !ok; k++) { C.setTime(40 + k * 0.5); ok = C.poses().some((p) => p.st === 'bottom' && !p.arr && p.a > 5 && p.a < 12 && p.door > 0.9); }
    try { C.board('bottom'); } catch { /* */ } await S.run('ride', 45 * 60); const mode = C.state().mode; try { C.abort('perf'); } catch { /* */ } await S.run('out', 60); return { mode }; },
  // הרכבת: לאורך קו הרכבת במהירות שלה (30 מ'/שנ') — השחקן מוצמד לקרון (מיקום), ההזרמה כמו בנסיעה
  train: async () => { const S = window.__SD, P = S.A('player'), W = S.A('world'); S.calm(); S.seg = 'train';
    const d = W.data(), rails = (d.rail && (d.rail.loop || d.rail.path || d.rail.points || d.rail.track || d.rail.line)) || (Array.isArray(d.rail) ? d.rail : null); if (!rails) return { keys: Object.keys(d.rail || {}) };
    const pts = rails.map((p) => (Array.isArray(p) ? [p[0], p[p.length - 1]] : [p.x, p.z])); if (P.mode() === 'drive') { P.exit(); await S.run('exitcar', 40); }
    let i = 0, f = 0; await S.run('train', 45 * 120, () => { let rem = 30 / 45; while (rem > 0 && i + 1 < pts.length) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; if ((1 - f) * L <= rem) { rem -= (1 - f) * L; i++; f = 0; } else { f += rem / L; rem = 0; } } if (i + 1 >= pts.length) return false; const a = pts[i], b = pts[i + 1]; P.teleport(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[0] - a[0], -(b[1] - a[1]))); }); return { pts: pts.length, i }; },
  // סירה: מעבר בים מהמרינה סביב האי ובחזרה, 15 מ'/שנ'
  boat: async () => { const S = window.__SD, P = S.A('player'), W = S.A('world'), V = S.A('vehicles'); S.calm(); S.seg = 'boat';
    const m = W.poi('marina'); let vid = null; try { const boat = V.list().find((v) => /boat|yacht|ship/.test(v.type + ' ' + (v.kind || ''))); vid = boat && boat.id; } catch { /* */ }
    if (P.mode() === 'drive') { P.exit(); await S.run('exitcar', 40); } if (vid) { P.enter(vid); await S.run('enter', 20); }
    const pts = [[m.x - 60, m.z], [500, 1300], [100, 1500], [60, 2300], [450, 2720], [800, 2500], [60, 2300], [100, 1500], [500, 1300], [m.x - 60, m.z]];
    let i = 0, f = 0; await S.run('boat', 45 * 200, () => { const a = pts[i], b = pts[i + 1]; if (!b) return false; f += (20 / 45) / Math.hypot(b[0] - a[0], b[1] - a[1]); if (f >= 1) { i++; f = 0; return; } const x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f, h = Math.atan2(b[0] - a[0], -(b[1] - a[1])); if (P.vehicle()) V.teleport(P.vehicle(), { x, z, heading: h }); else P.teleport(x, z, h); }); return { vid }; },
  ground: async () => { const S = window.__SD, T = S.T, P = S.A('player'), V = S.A('vehicles'), M = S.A('missions'), EC = S.A('economy'); const out = {};
    for (const id of ['jobs:delivery', 'jobs:taxi', 'jobs:ambulance', 'jobs:ground']) try { EC.unlock(id); } catch { /* */ }
    for (const job of ['delivery', 'taxi', 'ambulance', 'ground']) { S.calm(); S.seg = 'job:' + job; await S.run('pre', 20); let ok = false; try { ok = !!M.startJob(job); } catch (e) { out[job] = e.message; continue; }
      await S.until('intro', 400, () => !(M.active() && M.active().intro));
      for (let t = 0; t < 6; t++) { const a = M.active(); if (!a || (a.need !== 'role' && a.need !== 'vehicle')) break; const me = P.position(); const vid = a.needVid || V.nearest(me.x, me.z, 30); if (!vid) break; const v = V.get(vid); if (P.mode() === 'drive') { P.exit(); await S.run('exit', 10); } P.teleport(v.x + 1.2, v.z, v.heading); await S.frame('role'); P.enter(vid); await S.run('role', 4); }
      const a = M.active(), tg = a && a.target; if (tg && P.vehicle()) { await S.drive('drive', P.position(), tg, 60); try { M.trigger('interact'); } catch { /* */ } await S.run('arrive', 90); } else await S.run('run', 150);
      out[job] = ok ? (M.active() ? M.active().objective || 'active' : 'none') : 'no-start'; }
    S.calm(); await S.run('end', 30); return out; },
};
function printHeavy(h) {
  console.log(`#${h.n} ${h.sim}s ${h.seg}/${h.l} (${h.x},${h.z}) ${h.ms}ms${h.between > 5 ? ` בין ${h.between}` : ''} k${h.k} · ${h.top} · [${h.mk}] · idle ${h.idle} · gl ${h.gl} (${h.glBy})${h.pg ? ` +${h.pg}prog` : ''}${h.g ? ` g${h.g}` : ''}${h.tx ? ` t${h.tx}` : ''}${h.gc ? ` GC ${h.gc}MB` : ''}`);
  for (const x of h.slow) console.log(`     איטי: ${x}`);
  if (h.prof) { console.log(`     inc: ${h.prof.inc.join(' | ')}`); console.log(`     self: ${h.prof.self.join(' | ')} · gc ${h.prof.gc}`); }
}
const memSnaps = [await page.evaluate(() => window.__SD.snapMem())];
let nextMem = Math.min(120, Number(arg('--memevery', 240))), driveSec = 0, only = LEGS ? Number(LEGS) : Infinity, nLeg = 0;
const segOut = [];
// --alloc — מי מקצה בנסיעה (כולל מה שכבר נאסף), בתקציבים של המשחק: ק"ב לפריים, לפי פונקציה, לפי קובץ ולפי מערכת. לכל קטע בנפרד
const ALLOC = argv.includes('--alloc');
const HEAP = argv.includes('--heap'); // אחרי הקטע הראשון (חימום): דגימת הקצאות; בסוף — מה שנשאר חי, לפי מי שהקצה
let heapOn = false;
for (const leg of legs) {
  if (HEAP && !heapOn && segOut.length) { heapOn = true; await page.evaluate(() => window.__SD.snapMem()); await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 16384 }); }
  if (leg[0] === 'drive' && (driveSec > MIN * 60 || nLeg++ >= only)) continue;
  let tp0 = 0;
  if (PROF) { await cdp.send('Profiler.start'); tp0 = await page.evaluate(() => { const f = function tcSyncMark() { const t = performance.now(); while (performance.now() - t < 12); return t; }; return f(); }); }
  if (ALLOC) { await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 8192, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }); }
  const n0 = await page.evaluate(() => window.__SD.n);
  const s0 = await page.evaluate(() => window.__SD.simSec), h0 = await page.evaluate(() => window.__SD.heavy.length);
  await page.evaluate(() => { window.__SD.fresh = true; });
  let r; try { r = await page.evaluate(`(${FN[leg[0]].toString()})(${JSON.stringify(leg)})`); } catch (e) { r = { err: e.message.split('\n')[0] }; }
  const s1 = await page.evaluate(() => window.__SD.simSec); if (leg[0] === 'drive') driveSec += s1 - s0;
  if (PROF) {
    const { profile } = await cdp.send('Profiler.stop');
    const ts = []; let t = 0; for (const d of profile.timeDeltas) { t += d; ts.push(t / 1000); }
    // יישור השעונים: הדגימה הראשונה של tcSyncMark = הרגע שבו היא התחילה
    { const id = new Set(profile.nodes.filter((n) => n.callFrame.functionName === 'tcSyncMark').map((n) => n.id)); const k = profile.samples.findIndex((x) => id.has(x)); const off = tp0 - (k >= 0 ? ts[k] : 0); for (let i = 0; i < ts.length; i++) ts[i] += off; }
    const byId = new Map(profile.nodes.map((n) => [n.id, n])); for (const n of profile.nodes) for (const c of n.children || []) byId.get(c).parent = n;
    const heavy = await page.evaluate((h0) => window.__SD.heavy.slice(h0).map((h, i) => ({ i: i + h0, t0: h.t0, t1: h.t1 })), h0);
    const res = {};
    for (const h of heavy) {
      // זמן כולל (inclusive) לכל פונקציה, ושרשרת הקריאות הכבדה מלמעלה למטה
      const inc = new Map(), self = new Map(); let tot = 0, gc = 0;
      for (let k = 0; k < ts.length; k++) { if (ts[k] < h.t0 || ts[k] > h.t1) continue; const w = profile.timeDeltas[k] / 1000; let n = byId.get(profile.samples[k]); if (!n) continue; tot += w; if (n.callFrame.functionName === '(garbage collector)') gc += w;
        const sk = `${n.callFrame.functionName || '(anon)'} @ ${srcOf(n.callFrame.url, n.callFrame.lineNumber + 1)}`; self.set(sk, (self.get(sk) || 0) + w);
        const seen = new Set(); while (n) { if (n.callFrame.url) { const key = `${n.callFrame.functionName || '(anon)'} @ ${srcOf(n.callFrame.url, n.callFrame.lineNumber + 1)}`; if (!seen.has(key)) { seen.add(key); inc.set(key, (inc.get(key) || 0) + w); } } n = n.parent; } }
      const F = (m, c) => [...m].sort((a, b) => b[1] - a[1]).slice(0, c).map(([k, v]) => `${v.toFixed(0)} ${k}`);
      const skip = /testapi|page|evaluate|step @|stepOnly|stepOnce|frame @ \S*(systems|main)\.js|@ .*core\/(main|loop|systems)|UtilityScript|:0$|pptr|native/;
      res[h.i] = { inc: F(new Map([...inc].filter(([k]) => !skip.test(k))), 9), self: F(self, 4), gc: +gc.toFixed(0) };
    }
    await page.evaluate((res) => { for (const k in res) window.__SD.heavy[k].prof = res[k]; }, res);
  }
  if (ALLOC) {
    const { profile } = await cdp.send('HeapProfiler.stopSampling'); const nf = await page.evaluate(() => window.__SD.n) - n0;
    const self = new Map(), file = new Map(), inc = new Map(); let tot = 0; const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
    const walk = (n, st) => { const f = n.callFrame, k = `${f.functionName || '(anon)'} @ ${srcOf(f.url, f.lineNumber + 1)}`, s2 = [...st, k];
      if (n.selfSize) { tot += n.selfSize; add(self, s2.slice(-3).reverse().join(' ← '), n.selfSize); add(file, srcOf(f.url, f.lineNumber + 1), n.selfSize); for (const q of new Set(s2)) add(inc, q, n.selfSize); }
      for (const c of n.children || []) walk(c, s2); };
    walk(profile.head, []);
    const show = (t, m, c) => { console.log('    ' + t); for (const [k, v] of [...m].sort((a, b) => b[1] - a[1]).slice(0, c)) console.log(`      ${(v / 1024 / nf).toFixed(1).padStart(6)} ${k}`); };
    console.log(`    הקצאות: ${(tot / 1024 / nf).toFixed(0)} ק"ב לפריים (${nf} פריימים)`); show('לפי פונקציה', self, 45); show('לפי קובץ', file, 25); show('כולל מה שנקרא מתוכה', inc, 45);
  }
  segOut.push([leg.join(' '), +(s1 - s0).toFixed(0), r]);
  console.log(`  · ${leg.join(' ')} ${(s1 - s0).toFixed(0)} שנ' משחק ${JSON.stringify(r)}`);
  // הכבדים של הקטע — מיד (הרצה ארוכה שנקטעת לא הולכת לאיבוד)
  if (PROF) { const hv = await page.evaluate((h0) => window.__SD.heavy.slice(h0), h0); console.log(`    מעל ${TH}: ${hv.length}`); for (const h of hv.sort((a, b) => b.ms - a.ms).slice(0, Number(arg('--per', 8)))) printHeavy(h); }
  if (s1 >= nextMem) { memSnaps.push(await page.evaluate(() => window.__SD.snapMem())); nextMem = s1 + Number(arg('--memevery', 240)); }
}
memSnaps.push(await page.evaluate(() => window.__SD.snapMem()));
if (heapOn) {
  await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage');
  const { profile } = await cdp.send('HeapProfiler.stopSampling');
  const acc = []; let tot = 0;
  const walk = (n, st) => { const st2 = [...st, `${n.callFrame.functionName || '(anon)'} @ ${(n.callFrame.url || '').split('/').pop()}:${n.callFrame.lineNumber + 1}`]; if (n.selfSize) { acc.push([n.selfSize, st2.slice(-6).reverse().join(' ← ')]); tot += n.selfSize; } for (const c of n.children) walk(c, st2); };
  walk(profile.head, []);
  console.log(`נשאר חי מאז החימום: ${(tot / 1048576).toFixed(1)} מ"ב`);
  for (const [b, st] of acc.sort((a, b) => b[0] - a[0]).slice(0, 22)) console.log(`  ${(b / 1048576).toFixed(2)} מ"ב ${st}`);
}
const out = await page.evaluate(() => ({ calib: window.__SD.calib, sys: window.__SD.sys, browser: window.__SD.browser, cpu: window.__SD.cpu, heavy: window.__SD.heavy, progs: window.__SD.progs, slowAll: window.__slowAll, sim: window.__SD.simSec, idle: window.__TC3D.idle() }));
await browser.close(); await server.close();
const s = [...out.cpu].sort((a, b) => a - b), q = (p) => (s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1) : 0);
const o50 = s.filter((x) => x > 50).length, o100 = s.filter((x) => x > 100).length, mins = out.sim / 60;
console.log(`\nתקיעות — ${Q}, האטה ×${THR}, ${mins.toFixed(1)} דקות משחק, ${s.length} פריימים · p50 ${q(0.5)} p95 ${q(0.95)} p99 ${q(0.99)} מרבי ${q(1)} · מעל 50: ${o50} (${(o50 / mins).toFixed(2)} לדקה) · מעל 100: ${o100} · (הרכבת העמוד של הדפדפן מעל 50, לא נספר: ${out.browser})`);
{ const c = [...out.calib].sort((a, b) => a - b), md = c[c.length >> 1], n = out.cpu.map((x, i) => x * md / out.calib[Math.min(out.calib.length - 1, Math.floor(i / 300))]).sort((a, b) => a - b); const mean = out.cpu.reduce((a, x) => a + x, 0) / out.cpu.length;
  console.log(`כיול: חציון ${md.toFixed(2)} מ"ש (מ-${c[0].toFixed(2)} עד ${c[c.length - 1].toFixed(2)}) · ממוצע פריים ${mean.toFixed(1)} = ${(mean / md).toFixed(2)} יחידות כיול (להשוואה בין בניות) · מעל 50 אחרי יישור לחציון: ${n.filter((x) => x > 50).length}`); }
console.log('ממוצע לפריים לפי מערכת (מ"ש): ' + Object.entries(out.sys).map(([k, v]) => [k, v / s.length]).sort((a, b) => b[1] - a[1]).filter((x) => x[1] > 0.02).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(' · '));
console.log(`עבודה דחויה: הכבדה ${out.idle.slow} ${(out.idle.slowMs || 0).toFixed(1)} מ"ש, חרגו ${out.idle.over}`);
console.log('זיכרון: ' + memSnaps.map((m) => `${m.sim}שנ' ${m.heapMB}MB geo ${m.geo} tex ${m.tex} prog ${m.prog}`).join(' | '));
for (const h of [...out.heavy].sort((a, b) => b.ms - a.ms).slice(0, Number(arg('--list', 40)))) printHeavy(h);
{ const m = new Map(); for (const [k, d, st] of out.slowAll) { const e = m.get(k + ' ← ' + st) || [0, 0, 0]; e[0]++; e[1] += d; e[2] = Math.max(e[2], d); m.set(k + ' ← ' + st, e); }
  if (m.size) console.log('קריאות GL/קנבס חוסמות (> 15 מ"ש): פעמים, סך, מרבי'); for (const [k, e] of [...m].sort((a, b) => b[1][2] - a[1][2]).slice(0, 25)) console.log(`  ×${e[0]} ${e[1].toFixed(0)} ${e[2].toFixed(0)} ${k}`); }
if (out.progs.length) { console.log('שיידרים שקומפלו במשחק:'); for (const p of out.progs) console.log(`  ${p.sim}s ${p.seg}/${p.l} ${p.ms}ms ×${p.list.length}: ${p.list.slice(0, 8).join(' | ')}`); }
if (errs.length) console.log('שגיאות:', [...new Set(errs)].slice(0, 5).join(' | '));
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ Q, THR, segOut, memSnaps, ...out }));
if (out.progs.length) process.exitCode = 1; // תוכנית שיידר שמתקמפלת במשחק = תקיעה
