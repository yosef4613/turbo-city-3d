#!/usr/bin/env node
// כלי (r6-flow): סטרימינג השטח בנסיעה — האם השטח גורם לפריים ארוך.
// node tests/perf/r6-flow/terrain_drive.mjs [--q low|medium|high] [--sync] [--km 2] [--speed 33] [--json <file>] [--alloc]
//   ‏TC3D_DIST — בנייה אחרת (לפני/אחרי; ל-‎--alloc: בנייה בלי כיווץ — npx vite build --minify false --outDir <dir>)
//
// המצלמה "נוסעת" בקו ישר (teleport של השחקן בכל פריים, ‏speed מ'/שנ', ‏60 צעדים לשנייה) לאורך km ק"מ, באלכסון
// דרך העיר — חוצה גבולות של אריחים (500 מ') ומעברי רמות פירוט. אחרי הנסיעה: "קפיצה" של 1.5 ק"מ (teleport רחוק).
// ברירת המחדל: ‎?test&tworker — המסלול האמיתי של המשחק (Workers, תקציבים); ‎--sync — מצב הבדיקה הרגיל (בנייה מיד).
// הפריימים מתוזמנים לזמן אמת (~16.7 מ"ש), כך שתוצאות ה-Workers מגיעות בין פריימים כמו במשחק. הקנבס מוסתר וקריאות
// הציור של WebGL ריקות (ראה למטה) — ב-SwiftShader הציור עצמו לא מייצג ממילא, והמדידה היא של צד ה-JS.
// לכל פריים: זמן ה-JS של world (update+frame, ‏timing של המערכות), זמן השטח (terrain.update + טיפול בהודעות
// ה-Worker), בתים שהועלו ל-GPU (bufferData/bufferSubData — הכול, ושל השטח), בניות סינכרוניות בחוט הראשי.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const Q = arg('--q', 'low');
const SYNC = argv.includes('--sync');
const ALLOC = argv.includes('--alloc');
const KM = Number(arg('--km', '2'));
const SPEED = Number(arg('--speed', '33'));
const jsonOut = arg('--json', null);

const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 }, deviceScaleFactor: 1 });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); else if (m.text().startsWith('[drive]')) console.error(m.text()); });
// זמן הטיפול בהודעות ה-Worker (כולל ה-microtasks שהן מפעילות) — עוטפים את onmessage של כל Worker
await page.addInitScript(() => {
  window.__terMsg = 0;
  const W = window.Worker;
  if (!W) return;
  window.Worker = class extends W {
    set onmessage(fn) {
      super.onmessage = function __terMsgWrap(e) {
        const t0 = performance.now();
        fn(e);
        queueMicrotask(() => { window.__terMsg += performance.now() - t0; });
      };
    }
    get onmessage() { return super.onmessage; }
  };
});
const tStart = Date.now();
const lap = (m) => console.error(`[${((Date.now() - tStart) / 1000).toFixed(1)} שנ'] ${m}`);
await page.goto(server.url + `?test&tod=12&rq=${Q}${SYNC ? '' : '&tworker'}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
lap('מוכן');

// הכנה בעמוד: עטיפת terrain.update והעלאות ה-GPU; עצירת לולאת ה-rAF (במצב בדיקה היא רק מציירת) — רק step()
await page.evaluate(({ ALLOC }) => {
  const T = window.__TC3D; const R = T.api('render');
  window.requestAnimationFrame = () => 0;
  // הקנבס מוסתר (visibility — הגודל וחרוט הראייה נשמרים): בלי זה כל פריים שמחכה לתור הוא ~1.5 שנ' של ציור
  // והרכבה ב-SwiftShader; המדידה כאן היא של צד ה-JS בלבד (זמן, בתים שנשלחים ל-GL)
  R.canvas().style.visibility = 'hidden';
  // ובלי הציור עצמו: קריאות הציור של WebGL ריקות (ההעלאות — bufferData — קורות לפניהן, ב-three, כרגיל).
  // אחרת תהליך ה-GPU (SwiftShader) מצייר כל פריים בתוכנה, וריצה של 2 ק"מ לוקחת שעה; זמני ה-JS לא תלויים בזה
  const glc = R.renderer().getContext();
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) if (glc[k]) glc[k] = function () {};
  const md = glc.getExtension('WEBGL_multi_draw');
  if (md) for (const k of Object.keys(Object.getPrototypeOf(md))) if (typeof md[k] === 'function') md[k] = function () {};
  const g = R.scene().getObjectByName('world-terrain');
  const ter = g && g.userData.terrain;
  if (!ter) throw new Error('אין group.userData.terrain (terrain_tiles)');
  const M = window.__M = { ter, upd: 0, bytes: 0, terBytes: 0, bufs: new WeakSet() };
  const reg = () => {
    for (const m of g.children) {
      const geo = m.geometry;
      if (!geo) continue;
      if (geo.index) M.bufs.add(geo.index.array.buffer);
      for (const k in geo.attributes) M.bufs.add(geo.attributes[k].array.buffer);
    }
  };
  const orig = ter.update;
  ter.update = ALLOC
    ? function __terUpdate(a, b, c, d, e) { orig.call(this, a, b, c, d, e); }
    : function __terUpdate(a, b, c, d, e) { const t0 = performance.now(); orig.call(this, a, b, c, d, e); M.upd += performance.now() - t0; reg(); };
  const gl = R.renderer().getContext();
  const bd = gl.bufferData, bs = gl.bufferSubData;
  const count = (data, off, len) => {
    if (typeof data === 'number') return [data, null];
    if (!data || data.BYTES_PER_ELEMENT === undefined) return [data ? data.byteLength || 0 : 0, data ? data.buffer || data : null];
    const n = len ? len : data.length - (off || 0);
    return [n * data.BYTES_PER_ELEMENT, data.buffer];
  };
  if (!ALLOC) {
    gl.bufferData = function (t, data, usage, off, len) {
      const [b, buf] = count(data, off, len);
      M.bytes += b; if (buf && M.bufs.has(buf)) M.terBytes += b;
      return bd.apply(gl, arguments);
    };
    gl.bufferSubData = function (t, dst, data, off, len) {
      const [b, buf] = count(data, off, len);
      M.bytes += b; if (buf && M.bufs.has(buf)) M.terBytes += b;
      return bs.apply(gl, arguments);
    };
  }
}, { ALLOC });

const cdp = ALLOC ? await page.context().newCDPSession(page) : null;

// נקודת ההתחלה, הכיוון: אלכסון (x+, z+) — heading ‏3π/4 (x += sin, z -= cos)
const START = { x: 760, z: 760 }, H = (3 * Math.PI) / 4;
const DX = Math.sin(H), DZ = -Math.cos(H);
const FRAMES = Math.round((KM * 1000 / SPEED) * 60);

// התייצבות בנקודת ההתחלה: עד שאין בנייה ממתינה (ולפחות 90 פריימים)
const settled = await page.evaluate(async ({ START, H }) => {
  const T = window.__TC3D; const M = window.__M;
  T.api('player').teleport(START.x, START.z, H);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 900; i++) {
    T.api('player').teleport(START.x, START.z, H);
    T.step(1);
    await sleep(16);
    const s = M.ter.stats;
    if (i > 90 && !s.pending && !(s.queued > 0)) return i;
  }
  return -1;
}, { START, H });
lap(`התייצבות: ${settled} פריימים`);
if (ALLOC) {
  await cdp.send('HeapProfiler.enable');
  await cdp.send('HeapProfiler.startSampling', { samplingInterval: 2048, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
}

// הנסיעה (ואחריה הקפיצה) — מדידה לכל פריים
const res = await page.evaluate(async ({ START, H, DX, DZ, FRAMES, SPEED, ALLOC }) => {
  const T = window.__TC3D; const M = window.__M; const P = T.api('player');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const stats = M.ter.stats;
  const work = () => stats.builds + stats.workerBuilds + (stats.uploads || 0);
  const rec = { work: [], wait: [], world: [], ter: [], bytes: [], terBytes: [], step: [], builds0: stats.builds, wb0: stats.workerBuilds, ticks0: stats.frames || 0, up0: stats.uploads || 0 };
  const frame = async (x, z) => {
    const t0 = performance.now();
    M.upd = 0; M.bytes = 0; M.terBytes = 0; window.__terMsg = 0;
    const w0 = work();
    P.teleport(x, z, H);
    if (!ALLOC) T.timing(true);
    T.step(1);
    const t1 = performance.now();
    if (!ALLOC) {
      const tm = T.takeTiming(); T.timing(false);
      const w = tm.world || { u: 0, f: 0 };
      rec.world.push(w.u + w.f);
      rec.step.push(t1 - t0);
    }
    // הודעות ה-Worker שהגיעו מאז הפריים הקודם — נזקפות לפריים הזה (הן רצות בין הפריימים, באותו חוט)
    rec.ter.push(M.upd + window.__terMsg);
    rec.bytes.push(M.bytes); rec.terBytes.push(M.terBytes);
    rec.work.push(work() - w0 + (M.terBytes > 0 ? 1 : 0));
    const ts = performance.now();
    await sleep(Math.max(0, 16.7 - (ts - t0)));
    rec.wait.push(performance.now() - ts);
  };
  for (let i = 1; i <= FRAMES; i++) {
    if (i % 600 === 0) console.log(`[drive] ${i}/${FRAMES}`);
    const d = (i * SPEED) / 60;
    await frame(START.x + DX * d, START.z + DZ * d);
  }
  const drive = { builds: stats.builds - rec.builds0, workerBuilds: stats.workerBuilds - rec.wb0, n: FRAMES, ticks: (stats.frames || 0) - rec.ticks0, uploads: (stats.uploads || 0) - rec.up0 };
  // קפיצה: 1.5 ק"מ בניצב לכיוון הנסיעה, ו-120 פריימים שם
  const end = { x: START.x + DX * (FRAMES * SPEED / 60), z: START.z + DZ * (FRAMES * SPEED / 60) };
  const J = { x: Math.min(3800, Math.max(200, end.x + DZ * 1500)), z: Math.min(3800, Math.max(200, end.z - DX * 1500)) };
  const b1 = stats.builds;
  // settled — הפריים שבו כל הפירוט במקום החדש מוצג (אין בקשות פתוחות, תור או מעברים שממתינים)
  let settled = -1;
  for (let i = 0; i < 120; i++) {
    await frame(J.x, J.z);
    if (settled < 0 && i > 0 && !stats.pending && !(stats.queued > 0)) settled = i + 1;
  }
  const jump = { builds: stats.builds - b1, at: J, settled };
  return { rec, drive, jump, end };
}, { START, H, DX, DZ, FRAMES, SPEED, ALLOC });

lap('הנסיעה הסתיימה');
const out = { q: Q, sync: SYNC, km: KM, speed: SPEED, frames: FRAMES, dist: process.env.TC3D_DIST || 'dist', errors: errs.slice(0, 5) };
const pct = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const summ = (a) => ({ max: +Math.max(...a).toFixed(2), p99: +pct(a, 0.99).toFixed(2), p95: +pct(a, 0.95).toFixed(2), mean: +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(3) });
const N = FRAMES;
const part = (a, from, to) => a.slice(from, to);
if (ALLOC) {
  const { profile } = await cdp.send('HeapProfiler.stopSampling');
  const agg = new Map();
  let tot = 0, terTot = 0;
  const walk = (n, stack) => {
    const k = `${n.callFrame.functionName || '(anon)'}:${n.callFrame.lineNumber + 1}`;
    const st = [...stack, k];
    if (n.selfSize) {
      tot += n.selfSize;
      if (st.some((s) => s.startsWith('__terUpdate') || s.startsWith('__terMsgWrap'))) {
        terTot += n.selfSize;
        const kk = st.slice(-3).reverse().join(' < ');
        agg.set(kk, (agg.get(kk) || 0) + n.selfSize);
      }
    }
    for (const c of n.children || []) walk(c, st);
  };
  walk(profile.head, []);
  const frames = N + 120;
  out.alloc = { totalKBperFrame: +(tot / frames / 1024).toFixed(2), terrainBytesPerFrame: +(terTot / frames).toFixed(1), top: [...agg].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => `${(v / frames).toFixed(1)} B/frame  ${k}`) };
} else {
  const r = res.rec;
  out.drive = {
    stepMs: summ(part(r.step, 0, N)), waitMs: summ(part(r.wait, 0, N)), worldMs: summ(part(r.world, 0, N)), terrainMs: summ(part(r.ter, 0, N)),
    gpuKB: summ(part(r.bytes, 0, N).map((b) => b / 1024)), terrainGpuKB: summ(part(r.terBytes, 0, N).map((b) => b / 1024)),
    terrainGpuMB: +(part(r.terBytes, 0, N).reduce((a, b) => a + b, 0) / 1048576).toFixed(2),
    framesTerrainOver4ms: part(r.ter, 0, N).filter((t) => t > 4).length,
    // הפריימים שבהם השטח עשה עבודה (בנייה/שילוב/העלאה) מול השאר — בשאר, קפיצה היא רעש של המכונה (עומס, איסוף זבל)
    terrainMsWithWork: summ(part(r.ter, 0, N).filter((t, i) => r.work[i] > 0).concat([0])),
    terrainMsNoWork: summ(part(r.ter, 0, N).filter((t, i) => !r.work[i]).concat([0])),
    framesWithWork: part(r.work, 0, N).filter((w) => w > 0).length,
    ticks: res.drive.ticks, budgetedSwitches: res.drive.uploads,
    // 5 הפריימים הכבדים של השטח: מספר הפריים, מ"ש, עבודה, וזמן הצעד כולו (קפיצה בכל המערכות יחד = עומס/איסוף זבל)
    worst: part(r.ter, 0, N).map((t, i) => [i, +t.toFixed(1), r.work[i], +r.step[i].toFixed(1)]).sort((a, b) => b[1] - a[1]).slice(0, 5),
    syncBuilds: res.drive.builds, workerBuilds: res.drive.workerBuilds,
  };
  out.jump = {
    worldMs: summ(part(r.world, N)), terrainMs: summ(part(r.ter, N)),
    terrainGpuKB: summ(part(r.terBytes, N).map((b) => b / 1024)), syncBuilds: res.jump.builds, settledFrame: res.jump.settled,
  };
}
console.log(JSON.stringify(out, null, 1));
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out, null, 1));
await browser.close(); await server.close();
