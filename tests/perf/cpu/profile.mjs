#!/usr/bin/env node
// r6-cpu: פרופיל CPU אמיתי של מערכות המשחק — נהיגה במרכז העסקים בשעת העומס, עם משטרה (2 כוכבים) ובזמן משימה.
// node tests/perf/cpu/profile.mjs [--build] [--sec 60] [--mode all|timing|cpu|alloc] [--json <file>] [--top 40]
//   --build — בנייה בלי כיווץ ועם מפות מקור (‏/tmp/r6cpu/dist_prof), כדי שכל פונקציה תשויך לקובץ המקור שלה.
//   ‏TC3D_DIST — בנייה קיימת (למשל ‏dist_prof של לפני/אחרי). בלי מפות מקור — השיוך לפי קובץ הבנייה בלבד.
// שלושה מעברים בזה אחר זה (כל אחד ממשיך את אותה נסיעה):
//   timing — זמן לכל מערכת (update לצעד, frame לפריים) + השיא והאחוזון 99 של כל מערכת בפריים בודד (קפיצות, למשל ui)
//   cpu    — Chrome CPU profile (CDP, דגימה כל 100µs): זמן עצמי לפי קובץ מקור ולפי פונקציה, ומה שבתחום r6-cpu
//   alloc  — דגימת הקצאות (V8 sampling heap profiler): ק"ב לצעד לפי קובץ מקור ולפי פונקציה
// הקצב: 45 fps — 4 צעדי סימולציה לכל 3 פריימים (1,1,2), פריים ציור אחרי כל קבוצה (כמו במשחק אמיתי ב-45 fps).
// הנהג: אוטומטי לאורך city.route בתוך מרכז העסקים (כמו tests/vehicles/citydrive.mjs). הקוד שלו רץ מ"סקריפט הבדיקה"
// ולא משויך לאף מערכת.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { SourceMapConsumer } from 'source-map-js';
import { serve } from '../../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const SEC = Number(arg('--sec', 60));
// הפרופילים ארוכים מאוד ב-SwiftShader (~0.3 שנ' לפריים) — מעברי הפרופיל קצרים יותר (פרופיל של 15 דק' הפיל את הדף)
const CPU_SEC = Number(arg('--cpu-sec', Math.min(SEC, 20)));
const ALLOC_SEC = Number(arg('--alloc-sec', Math.min(SEC, 10)));
const MODE = arg('--mode', 'all');
const TOP = Number(arg('--top', 40));
const TOD = Number(arg('--tod', 17.5));
const jsonOut = arg('--json', null);
const MISSION = arg('--mission', 'm02');
const WANTED = Number(arg('--wanted', 2));
let DIST = process.env.TC3D_DIST || path.join(ROOT, 'dist');
if (argv.includes('--build')) {
  DIST = arg('--out', '/tmp/r6cpu/dist_prof');
  console.log('בונה בלי כיווץ, עם מפות מקור →', DIST);
  const b = spawnSync('npx', ['vite', 'build', '--minify', 'false', '--sourcemap', 'true', '--outDir', DIST, '--emptyOutDir', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}

// ---------- מפות מקור ----------
const maps = new Map(); // שם קובץ הבנייה → SourceMapConsumer | null
function consumerFor(url) {
  const base = (url || '').split('?')[0].split('/').pop();
  if (!base || !base.endsWith('.js')) return null;
  if (maps.has(base)) return maps.get(base);
  let c = null;
  const f = path.join(DIST, 'assets', base + '.map');
  try { if (fs.existsSync(f)) c = new SourceMapConsumer(JSON.parse(fs.readFileSync(f, 'utf8'))); } catch { c = null; }
  maps.set(base, c);
  return c;
}
const srcCache = new Map();
// מיקום בבנייה → {file, fn}: קובץ המקור (יחסית ל-src/ או node_modules/<חבילה>) ושם הפונקציה
function where(cf) {
  const url = cf.url || '';
  const key = url + ':' + cf.lineNumber + ':' + cf.columnNumber + ':' + cf.functionName;
  if (srcCache.has(key)) return srcCache.get(key);
  let file = url ? url.split('/').pop() : '(native)';
  if (!url) file = cf.functionName && /^\(/.test(cf.functionName) ? cf.functionName : '(native)';
  else if (!/\/assets\//.test(url)) file = '(test-script)';
  let line = cf.lineNumber + 1;
  const c = url && /\/assets\//.test(url) ? consumerFor(url) : null;
  if (c) {
    const o = c.originalPositionFor({ line: cf.lineNumber + 1, column: cf.columnNumber });
    if (o && o.source) {
      const s = o.source.replace(/\\/g, '/');
      const m = s.match(/(?:^|\/)(src\/.*)$/) || s.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/);
      file = m ? (m[1].startsWith('src/') ? m[1] : 'node_modules/' + m[1]) : s;
      line = o.line;
    }
  }
  const r = { file, fn: `${cf.functionName || '(anon)'} ${file.split('/').slice(-2).join('/')}:${line}` };
  srcCache.set(key, r);
  return r;
}
// התחום של r6-cpu (לסיכום "המערכות שלי")
const MINE = /^src\/systems\/(vehicles|traffic|police|player|ui|audio|missions|economy|home)\//;
const sysOf = (file) => { const m = file.match(/^src\/systems\/([^/]+)\//); return m ? m[1] : file.startsWith('src/core') ? 'core' : file.startsWith('src/ui') ? 'src/ui' : file.startsWith('node_modules/three') ? 'three' : file; };

// ---------- הדפדפן ----------
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 }, deviceScaleFactor: 1 });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
await page.goto(server.url + `?test&nosave&nomenu&rq=low&tod=${TOD}&seed=7`);
await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 300000 });
// הקול: אצל הבעלים ה-AudioContext פתוח (לחיצה ראשונה) — המנועים, הרדיו והמאזין עולים CPU. ‏--no-audio — בלי
if (!argv.includes('--no-audio')) { await page.mouse.click(4, 4); await page.keyboard.press('ShiftLeft'); }

const WARM = Number(arg('--warm', 75));
const setup = await page.evaluate(({ MISSION, WANTED, WARM }) => {
  const T = window.__TC3D, A = (id) => T.api(id), V = A('vehicles'), P = A('player'), C = A('city'), W = A('world');
  const dt = (W.districts ? W.districts() : []).find((d) => d.id === 'downtown');
  const poly = dt && dt.poly ? dt.poly : [[1583, 1161], [2460.5, 1109.4], [2513.2, 2006.9], [1635.8, 2058.5]];
  const inside = (x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
  let cx = 0, cz = 0; for (const p of poly) { cx += p[0]; cz += p[1]; } cx /= poly.length; cz /= poly.length;
  let rs = 7; const rnd = () => ((rs = (rs * 1664525 + 1013904223) >>> 0) / 4294967296);
  // משימה פעילה (GPS, סמנים, מטרה) — מתחילים אותה ואז עוברים לנסיעה במרכז העסקים
  let mission = null;
  try { const M = A('missions'); if (M && M.start && M.start(MISSION, { force: true })) { T.step(30); const a = M.active(); mission = a ? a.id : null; } } catch (e) { mission = 'error: ' + e.message; }
  if (P.mode() === 'drive') P.exit();
  T.step(90);
  const nr = C.nearestRoad(cx, cz, 300);
  P.teleport(nr.x + 4, nr.z + 4, nr.heading);
  T.step(5);
  const vid = V.spawn('sedan', { x: nr.x, z: nr.z, heading: nr.heading }, { driver: 'none' });
  T.step(5);
  P.enter(vid);
  for (let i = 0; i < 60 && P.mode() !== 'drive'; i++) T.step(10);
  T.step(30);
  // משטרה: רמת חיפוש — ניידות במרדף
  try { A('police').setWanted(WANTED, 'profile'); } catch { /* */ }
  const Q = (window.__PR = { vid, route: null, wp: 0, stuckT: 0, recT: 0, recSteer: 1, near: [], n: 0, dist: 0, last: null });
  Q.pickRoute = () => {
    const me = P.position();
    for (let k = 0; k < 40; k++) {
      const x = poly[0][0] + rnd() * 950, z = poly[0][1] - 80 + rnd() * 1000;
      if (!inside(x, z)) continue;
      const r = C.nearestRoad(x, z, 120);
      if (!r || !inside(r.x, r.z) || Math.hypot(r.x - me.x, r.z - me.z) < 250) continue;
      const route = C.route({ x: me.x, z: me.z }, { x: r.x, z: r.z });
      if (route && route.length > 2) { Q.route = route; Q.wp = 0; return true; }
    }
    return false;
  };
  // החלטה אחת של הנהג (כל 4 צעדים)
  Q.drive = () => {
    const I = T.input;
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const me = P.position(), kmh = Math.abs(me.kmh);
    if (!Q.route || Q.wp >= Q.route.length - 1) Q.pickRoute();
    const R = Q.route;
    if (!R) return;
    while (Q.wp < R.length - 1 && Math.hypot(R[Q.wp][0] - me.x, R[Q.wp][1] - me.z) < 10) Q.wp++;
    if (Q.wp >= R.length - 1 && Math.hypot(R[R.length - 1][0] - me.x, R[R.length - 1][1] - me.z) < 14) Q.wp = R.length;
    const look = 6 + (kmh / 3.6) * 0.35;
    let px = me.x, pz = me.z, rem = look, i = Math.min(Q.wp, R.length - 1), tx = R[i][0], tz = R[i][1];
    for (; i < R.length; i++) { const d = Math.hypot(R[i][0] - px, R[i][1] - pz); if (d >= rem) { tx = px + ((R[i][0] - px) * rem) / d; tz = pz + ((R[i][1] - pz) * rem) / d; break; } rem -= d; px = R[i][0]; pz = R[i][1]; tx = px; tz = pz; }
    const err = wrap(Math.atan2(tx - me.x, -(tz - me.z)) - me.heading);
    let vT = 70, acc = Math.hypot(R[Math.min(Q.wp, R.length - 1)][0] - me.x, R[Math.min(Q.wp, R.length - 1)][1] - me.z);
    for (let j = Math.max(1, Q.wp); j < R.length - 1 && acc < 90; j++) {
      const h0 = Math.atan2(R[j][0] - R[j - 1][0], -(R[j][1] - R[j - 1][1])), h1 = Math.atan2(R[j + 1][0] - R[j][0], -(R[j + 1][1] - R[j][1]));
      const a = Math.abs(wrap(h1 - h0));
      const vc = (a > 1.2 ? 22 : a > 0.7 ? 32 : a > 0.35 ? 45 : 70) / 3.6;
      vT = Math.min(vT, Math.sqrt(vc * vc + 2 * 6 * Math.max(0, acc - 4)) * 3.6);
      acc += Math.hypot(R[j + 1][0] - R[j][0], R[j + 1][1] - R[j][1]);
    }
    if (Math.abs(err) > 0.5) vT = Math.min(vT, 22);
    // הרכבים הקרובים — רשימה מתעדכנת כל 16 צעדים (vehicles.list מקצה; לא רוצים שהנהג ישלוט בהקצאות)
    if (Q.n % 4 === 0) { Q.near = []; for (const o of V.list()) if (o.id !== Q.vid && (o.x - me.x) ** 2 + (o.z - me.z) ** 2 < 3600) Q.near.push(o.id); }
    const fx = Math.sin(me.heading), fz = -Math.cos(me.heading);
    for (const id of Q.near) {
      const o = V.get(id); if (!o) continue;
      const dx = o.x - me.x, dz = o.z - me.z; if (dx * dx + dz * dz > 1600) continue;
      const along = dx * fx + dz * fz, side = Math.abs(dx * -fz + dz * fx);
      if (along > 0 && along < 8 + kmh * 0.5 && side < 2.4) vT = Math.min(vT, Math.max(0, (along - 8) * 2.2));
    }
    I.clear();
    if (Q.recT > 0) { Q.recT -= 4 / 60; I.hold('down'); I.hold(Q.recSteer > 0 ? 'right' : 'left'); }
    else {
      if (kmh < vT - 2) I.hold('up'); else if (kmh > vT + 6) I.hold('down');
      const dead = kmh > 50 ? 0.025 : 0.05;
      if (err > dead) I.hold('right'); else if (err < -dead) I.hold('left');
      if (kmh < 2 && vT > 5) Q.stuckT += 4 / 60; else Q.stuckT = Math.max(0, Q.stuckT - 4 / 60);
      if (Q.stuckT > 2.5) { Q.recT = 1.4; Q.recSteer = -(Math.sign(err) || 1); Q.stuckT = 0; }
    }
    if (Q.last) Q.dist += Math.hypot(me.x - Q.last.x, me.z - Q.last.z);
    Q.last = { x: me.x, z: me.z };
    Q.n++;
  };
  // "45 fps": קבוצה של 4 צעדים ב-3 פריימים (1,1,2); החלטת נהג בתחילת כל קבוצה
  Q.run = (groups, perFrame) => {
    for (let g = 0; g < groups; g++) {
      Q.drive();
      T.step(1); if (perFrame) perFrame();
      T.step(1); if (perFrame) perFrame();
      T.step(2); if (perFrame) perFrame();
    }
  };
  Q.run(WARM); // התייצבות: תנועה, ניידות, אריחים (‏--warm N קבוצות של 4 צעדים; ברירת מחדל 75 = 5 שנ׳)
  const au = T.state().audio || {};
  return { vid, mode: P.mode(), mission, wanted: A('police').wanted(), traffic: A('traffic').count(), vehicles: V.list().length, pos: P.position(), audio: au.ctx || 'none' };
}, { MISSION, WANTED, WARM });
console.log('הכנה:', JSON.stringify(setup));

const GROUPS = Math.round((SEC * 60) / 4);
const out = { setup, sec: SEC };
const fmt = (x, d = 3) => (Number.isFinite(x) ? x.toFixed(d) : String(x));

// ---------- מעבר 1: זמן לכל מערכת (+ השיא בפריים) ----------
if (MODE === 'all' || MODE === 'timing') {
  const r = await page.evaluate((GROUPS) => {
    const T = window.__TC3D, Q = window.__PR;
    T.timing(true); T.takeTiming();
    const per = {}; // id → {u, f, frames:[]}
    let frames = 0, steps = 0;
    const take = (n) => {
      const tm = T.takeTiming();
      frames++; steps += n;
      for (const id in tm) {
        const s = per[id] || (per[id] = { u: 0, f: 0, fr: [] });
        s.u += tm[id].u; s.f += tm[id].f; s.fr.push(tm[id].u + tm[id].f);
      }
    };
    const t0 = performance.now();
    for (let g = 0; g < GROUPS; g++) {
      Q.drive();
      T.step(1); take(1);
      T.step(1); take(1);
      T.step(2); take(2);
    }
    const wall = performance.now() - t0;
    T.timing(false);
    const res = {};
    for (const id in per) {
      const s = per[id];
      // fr — זמן המערכת בכל פריים (update של הצעדים שלפניו + frame). trim — ממוצע בלי האחוז העליון (קפיצות של
      // SwiftShader / בנייה חד־פעמית מזיזות את הממוצע הרגיל), p50 — החציון
      const n0 = s.fr.length;
      while (s.fr.length < frames) s.fr.push(0);
      const a = s.fr.sort((x, y) => x - y);
      const cut = Math.floor(a.length * 0.99);
      let tr = 0; for (let i = 0; i < cut; i++) tr += a[i];
      res[id] = { u: s.u / steps, f: s.f / frames, trim: cut ? tr / cut : 0, p50: a[Math.floor(a.length / 2)] || 0, p99: a[cut] || 0, max: a[a.length - 1] || 0, n0 };
    }
    const A = (id) => T.api(id);
    return { res, frames, steps, wallPerFrame: wall / frames, wanted: A('police').wanted(), units: A('police').units(), traffic: A('traffic').count(), dist: Q.dist, ui: T.state().ui ? { frameMs: T.state().ui.frameMs, frameMaxMs: T.state().ui.frameMaxMs, perf: T.state().ui.perf } : null };
  }, GROUPS);
  out.timing = r;
  const spf = 60 / 45;
  console.log(`\n=== זמן לכל מערכת (${r.frames} פריימים, ${r.steps} צעדים; משטרה ${r.wanted}★ ${r.units} ניידות, תנועה ${r.traffic}, ${Math.round(r.dist)} מ') ===`);
  console.log('מערכת        update/צעד  frame/פריים  CPU/פריים@45  בלי 1% עליון  חציון   p99/פריים  שיא/פריים');
  let mine = 0, all = 0, mineT = 0;
  for (const [id, v] of Object.entries(r.res).sort((a, b) => (b[1].u * spf + b[1].f) - (a[1].u * spf + a[1].f))) {
    const cpu = v.u * spf + (id === 'render' ? 0 : v.f);
    if (id !== 'render') all += cpu;
    const isMine = /^(vehicles|traffic|police|player|npc|ui|audio|missions|economy|home)$/.test(id);
    if (isMine) { mine += cpu; mineT += v.trim; }
    console.log(`${id.padEnd(12)}${fmt(v.u).padStart(10)}${fmt(v.f).padStart(12)}${fmt(cpu).padStart(14)}${fmt(v.trim).padStart(14)}${fmt(v.p50).padStart(8)}${fmt(v.p99, 2).padStart(11)}${fmt(v.max, 2).padStart(10)}`);
  }
  console.log(`סה"כ CPU לפריים (בלי render): ${fmt(all)} מ"ש · המערכות של r6-cpu: ${fmt(mine)} מ"ש (בלי האחוז העליון: ${fmt(mineT)}) · ui: ${JSON.stringify(r.ui)}`);
  out.mineCpu = mine; out.allCpu = all; out.mineTrim = mineT;
}

const cdp = await page.context().newCDPSession(page);
const runGroups = (n) => page.evaluate((n) => window.__PR.run(n), n);

// ---------- מעבר 2: Chrome CPU profile ----------
if (MODE === 'all' || MODE === 'cpu') {
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 250 });
  await cdp.send('Profiler.start');
  const CG = Math.round((CPU_SEC * 60) / 4);
  for (let g = 0; g < CG; g += 75) await runGroups(Math.min(75, CG - g));
  const { profile } = await cdp.send('Profiler.stop');
  await cdp.send('Profiler.disable');
  const cnt = new Map();
  for (const id of profile.samples) cnt.set(id, (cnt.get(id) || 0) + 1);
  const us = (profile.endTime - profile.startTime) / profile.samples.length; // מיקרו־שניות לדגימה
  const byFile = new Map(), byFn = new Map(), bySys = new Map();
  let tot = 0;
  for (const n of profile.nodes) {
    const c = cnt.get(n.id) || 0;
    if (!c) continue;
    if (/^\((program|idle|garbage collector)\)$/.test(n.callFrame.functionName)) { bySys.set(n.callFrame.functionName, (bySys.get(n.callFrame.functionName) || 0) + c); continue; }
    const w = where(n.callFrame);
    tot += c;
    byFile.set(w.file, (byFile.get(w.file) || 0) + c);
    byFn.set(w.fn, (byFn.get(w.fn) || 0) + c);
    const s = sysOf(w.file);
    bySys.set(s, (bySys.get(s) || 0) + c);
  }
  const frames = CG * 3;
  const ms = (c) => (c * us) / 1000 / frames; // מ"ש לפריים
  console.log(`\n=== CPU profile — זמן עצמי, מ"ש לפריים (${profile.samples.length} דגימות, ${fmt(us, 0)}µs) ===`);
  console.log('-- לפי מערכת / ספרייה:');
  for (const [k, v] of [...bySys].sort((a, b) => b[1] - a[1]).slice(0, 20)) console.log(`  ${fmt(ms(v)).padStart(7)}  ${k}`);
  console.log('-- לפי קובץ:');
  for (const [k, v] of [...byFile].sort((a, b) => b[1] - a[1]).slice(0, TOP)) console.log(`  ${fmt(ms(v)).padStart(7)}  ${k}`);
  console.log('-- הפונקציות הכבדות בתחום r6-cpu:');
  const mineFns = [...byFn].filter(([k]) => / (vehicles|traffic|police|player|npc|ui|apps|audio|lib|missions|economy|home|airport)\//.test(k) || /systems\//.test(k)).sort((a, b) => b[1] - a[1]);
  for (const [k, v] of mineFns.slice(0, TOP)) console.log(`  ${fmt(ms(v)).padStart(7)}  ${k}`);
  console.log('-- הפונקציות הכבדות בכלל:');
  for (const [k, v] of [...byFn].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`  ${fmt(ms(v)).padStart(7)}  ${k}`);
  out.cpu = {
    usPerSample: us, frames,
    bySys: Object.fromEntries([...bySys].map(([k, v]) => [k, +ms(v).toFixed(4)])),
    byFile: Object.fromEntries([...byFile].sort((a, b) => b[1] - a[1]).slice(0, 80).map(([k, v]) => [k, +ms(v).toFixed(4)])),
    byFn: Object.fromEntries([...byFn].sort((a, b) => b[1] - a[1]).slice(0, 150).map(([k, v]) => [k, +ms(v).toFixed(4)])),
    mineMs: +ms([...byFile].filter(([k]) => MINE.test(k)).reduce((a, [, v]) => a + v, 0)).toFixed(3),
  };
  console.log(`זמן עצמי בקבצים של r6-cpu: ${out.cpu.mineMs} מ"ש לפריים`);
}

// ---------- מעבר 3: הקצאות ----------
if (MODE === 'all' || MODE === 'alloc') {
  const AG = Math.round((ALLOC_SEC * 60) / 4);
  await cdp.send('HeapProfiler.enable');
  await cdp.send('HeapProfiler.startSampling', { samplingInterval: 1024, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  for (let g = 0; g < AG; g += 75) await runGroups(Math.min(75, AG - g));
  const { profile } = await cdp.send('HeapProfiler.stopSampling');
  await cdp.send('HeapProfiler.disable');
  const steps = AG * 4;
  const byFile = new Map(), byFn = new Map();
  let tot = 0;
  const walk = (n, stack) => {
    const w = where(n.callFrame);
    if (n.selfSize) {
      tot += n.selfSize;
      // שיוך: הפונקציה עצמה, ואם היא בספרייה (three/מערך מובנה) — הקורא הראשון שבקוד שלנו
      let own = w;
      if (!w.file.startsWith('src/')) for (let i = stack.length - 1; i >= 0; i--) if (stack[i].file.startsWith('src/')) { own = stack[i]; break; }
      byFile.set(own.file, (byFile.get(own.file) || 0) + n.selfSize);
      const k = own === w ? w.fn : `${own.fn}  ←  ${w.fn}`;
      byFn.set(k, (byFn.get(k) || 0) + n.selfSize);
    }
    stack.push(w);
    for (const c of n.children || []) walk(c, stack);
    stack.pop();
  };
  walk(profile.head, []);
  const kb = (b) => b / steps / 1024;
  console.log(`\n=== הקצאות — ק"ב לצעד (כולל הפריימים; ${steps} צעדים) — סה"כ ${fmt(kb(tot), 1)} ===`);
  console.log('-- לפי קובץ (הקורא הראשון בקוד שלנו):');
  for (const [k, v] of [...byFile].sort((a, b) => b[1] - a[1]).slice(0, 30)) console.log(`  ${fmt(kb(v), 2).padStart(8)}  ${k}`);
  console.log('-- לפי פונקציה:');
  for (const [k, v] of [...byFn].sort((a, b) => b[1] - a[1]).slice(0, TOP)) console.log(`  ${fmt(kb(v), 2).padStart(8)}  ${k}`);
  out.alloc = {
    totalKBPerStep: +kb(tot).toFixed(2),
    mineKBPerStep: +kb([...byFile].filter(([k]) => MINE.test(k)).reduce((a, [, v]) => a + v, 0)).toFixed(2),
    byFile: Object.fromEntries([...byFile].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([k, v]) => [k, +kb(v).toFixed(3)])),
    byFn: Object.fromEntries([...byFn].sort((a, b) => b[1] - a[1]).slice(0, 120).map(([k, v]) => [k, +kb(v).toFixed(3)])),
  };
  console.log(`הקצאות בקבצים של r6-cpu: ${out.alloc.mineKBPerStep} ק"ב לצעד`);
}

const st = await page.evaluate(() => { const T = window.__TC3D; return { errors: T.errors(), dist: window.__PR.dist }; });
out.errors = [...errs.slice(0, 5), ...Object.keys(st.errors || {})];
if (out.errors.length) console.log('שגיאות:', out.errors.join(' | '));
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out, null, 1));
await browser.close(); await server.close();
process.exit(out.errors.length ? 1 : 0);
