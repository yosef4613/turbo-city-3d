#!/usr/bin/env node
// הזרימה בטיסה (r5-fly-perf): מסלולים דטרמיניסטיים מעל העיר, בתקציבי המשחק האמיתיים (?test&budget — כמו tests/perf/drive.mjs).
// node tests/air/perf.mjs --scn fly:heli:80:city [--q low] [--tod 12] [--json out.json] [--top 12] [--build] [--marks]
//   TC3D_DIST=<תיקייה> (ברירת מחדל /tmp/perf_dist; ‎--build בונה אליה קודם). אפשר להריץ שניים במקביל: לפני ואחרי באותו זמן.
// תרחישים:
//   fly:<heli|plane>:<גובה>:<city|coast> — קלט אמיתי (W, הגה, Shift/רווח) לאורך נקודות הדרך במהירות מלאה, 45 פריימים בשנייה.
//       city: הבית → מרכז העסקים → העיר העתיקה → הנמל · coast: הנמל → הים → שדה התעופה → מרכז העסקים
//   spots:<גבהים, 0 = רחוב>[:<מקומות>] — בכל מקום ובכל גובה, 4 כיוונים: קריאות ומשולשים (המקסימום מ-2 ציורים — מפת הצל כל פריים שני)
//   land:<heli> — ירידה מ-250 מ' אל הרחוב במרכז: כמה פרטי רחוב קרובים חסרים בזמן הירידה, והפריימים הכבדים
// CPU = סימולציה + frame (בלי זמן הציור: ב-SwiftShader הוא המתנה לכרטיס בתוכנה) + עבודה דחויה + משימות בין פריימים.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const Q = arg('--q', 'low'), TOD = Number(arg('--tod', 12)), TOP = Number(arg('--top', 12)), jsonOut = arg('--json', null);
const DIST = path.resolve(process.env.TC3D_DIST || '/tmp/perf_dist');
if (argv.includes('--build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'error', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1); }
const SCN = arg('--scn', 'fly:heli:80:city');
const kindSync = SCN.startsWith('spots'); // תחנות: הכול נבנה מיד (‎?test), כדי למדוד את המצב היציב
const PLACES = { home: [3320, 870], center: [2050, 1500], old: [1335, 1832], port: [1400, 2800], airport: [1900, 3500], sea: [500, 3300] };
const PATHS = { south: ['old', 'port', 'airport'], city: ['home', 'center', 'old', 'port'], coast: ['port', 'sea', 'airport', 'center'] };

const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
// זמן ה-JS של המשחק בין פריימים (הודעות Worker, טיימרים) — כמו ב-drive.mjs
// הציור עצמו מנוטרל (אלא אם --draw), כמו ב-stall_drive.mjs: קריאות/משולשים נספרים ב-renderer.info, וקומפילציות והעלאות נשארות אמיתיות
await page.addInitScript((DRAW) => {
  const G = window.WebGL2RenderingContext && window.WebGL2RenderingContext.prototype;
  if (!DRAW && G) for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear', 'blitFramebuffer']) G[n] = function () {};
  window.__tk = 0;
  const wrap = (fn) => function (...a) { const t = performance.now(); try { return fn.apply(this, a); } finally { window.__tk += performance.now() - t; } };
  const OW = window.Worker;
  if (OW) window.Worker = class extends OW {
    set onmessage(f) { super.onmessage = typeof f === 'function' ? wrap(f) : f; }
    get onmessage() { return super.onmessage; }
    addEventListener(t, f, o) { return super.addEventListener(t, typeof f === 'function' ? wrap(f) : f, o); }
  };
  const st = window.setTimeout; window.setTimeout = (f, d, ...a) => st(typeof f === 'function' ? wrap(f) : f, d, ...a);
}, argv.includes('--draw'));
const t00 = Date.now();
await page.goto(server.url + `?test${kindSync ? '' : '&budget'}&nomenu&seed=7&rq=${Q}&tod=${TOD}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const loadSec = (Date.now() - t00) / 1000;

// --prof — פרופיל CDP: הפונקציות הכבדות בכל הטיסה, ובכל פריים כבד. צריך בנייה עם ‎--minify false
const PROF = argv.includes('--prof'), cdp = PROF ? await page.context().newCDPSession(page) : null;
let tp0 = 0;
if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 400 }); const a = await page.evaluate(() => performance.now()); await cdp.send('Profiler.start'); tp0 = (a + await page.evaluate(() => performance.now())) / 2; }
const out = await page.evaluate(async ({ SCN, PLACES, PATHS, MAXS }) => {
  const T = window.__TC3D, R = T.api('render'), V = T.api('vehicles'), P = T.api('player'), C = T.api('city'), A = V.air, info = R.renderer().info;
  const ch = new MessageChannel(); let wake = null; ch.port1.onmessage = () => { const w = wake; wake = null; if (w) w(); };
  const yieldNow = () => new Promise((r) => { wake = r; ch.port2.postMessage(0); });
  const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const mem = () => (performance.memory ? performance.memory.usedJSHeapSize : 0);
  const settle = async (n = 60) => { for (let f = 0; f < 700; f++) { await yieldNow(); T.render(); if (f > 8 && !T.loopStats().pending) break; } for (let f = 0; f < n; f++) { await yieldNow(); T.step(1); } };
  // מי מצייר: משולשים וקריאות לפי קבוצה בסצנה (הפריים האחרון, בלי הצל) — לפי מה שגלוי ובחרוט
  const [kind, a1, a2, a3] = SCN.split(':');
  const res = { scn: SCN };
  const flyIn = (type, x, z, heading, alt) => { A.setGate(null); const id = A.spawn(type === 'plane' ? 'plane_light' : 'heli_light', { x, z, heading, alt }); if (!id) throw new Error('spawn'); if (P.mode() === 'drive') { P.exit(); T.step(20); } P.enter(id); T.step(2); if (P.vehicle() !== id) throw new Error('enter'); V.teleport(id, { x, z, heading, alt }); return id; };
  const two = () => { let c = 0, t = 0; for (let i = 0; i < 2; i++) { T.render(); const s = R.stats(); if (s.calls > c) c = s.calls; if (s.triangles > t) t = s.triangles; } return [c, t]; };

  if (kind === 'spots') {
    const alts = a1.split(',').map(Number); res.rows = [];
    for (const [name, [px, pz]] of Object.entries(PLACES)) if (!a2 || a2.split(',').includes(name)) for (const alt of alts) {
      if (alt === 0 && name === 'sea') continue;
      const row = { name, alt, calls: [], tris: [] };
      let x = px, z = pz, id = null;
      if (alt === 0) { const n = C.nearestRoad(px, pz, 400) || { x, z }; x = n.x; z = n.z; if (P.mode() === 'drive') P.exit(); P.teleport(x, z, 0); } else id = flyIn('heli', x, z, 0, alt);
      for (let h = 0; h < 4; h++) {
        const heading = h * Math.PI / 2;
        if (id) V.teleport(id, { x, z, heading, alt }); else P.teleport(x, z, heading);
        await settle(h ? 12 : 60); T.render();
        const [c, t] = two(); row.calls.push(c); row.tris.push(t);
      }
      if (id) { row.y = Math.round(R.camera().position.y); row.far = Math.round(R.camera().far); V.teleport(id, { x: 2560, z: 3440, heading: 0 }); T.step(5); P.exit(); T.step(2); V.despawn(id); }
      res.rows.push(row);
    }
    return res;
  }

  // ---- טיסה / נחיתה ----
  const type = kind === 'land' ? 'heli' : a1, alt = kind === 'land' ? 250 : Number(a2);
  const wp = (kind === 'land' ? [[2420, 1330], [2150, 1460]] : PATHS[a3 || 'city'].map((k) => PLACES[k]));
  const h0 = Math.atan2(wp[1][0] - wp[0][0], -(wp[1][1] - wp[0][1]));
  const id = flyIn(type, wp[0][0], wp[0][1], h0, alt);
  await settle(30);
  V.teleport(id, { x: wp[0][0], z: wp[0][1], heading: h0, alt });
  const base = V.get(id) && A.state(id).y;
  const progs0 = info.programs.length;
  const out0 = {}; const frames = [], heavy = [], sys = {}, seen = [];
  let acc = 0, idx = 1, stuck = 0, jumps = 0, pg = progs0, g = info.memory.geometries, tx = info.memory.textures, h = mem(), hC = T.loopStats().hookCity || 0, hW = T.loopStats().hookWorld || 0;
  T.timing(true); T.takeTiming(); if (T.clearMarks) T.clearMarks();
  const markSum = {};
  const hold = (k, on) => (on ? T.input.hold(k) : T.input.release(k));
  let landed = 0;
  // המסלול כל 10 מ', ופרופיל הגובה: alt מעל הקרקע, ומעל גגות שבדרך עם 10 מ' מרווח — מתחילים לטפס מראש (הטייס לא נעצר מול קיר)
  const path = [];
  for (let i = 0; i + 1 < wp.length; i++) { const [ax, az] = wp[i], [bx, bz] = wp[i + 1], L = Math.hypot(bx - ax, bz - az); for (let q = 0; q < L; q += 10) path.push({ x: ax + (bx - ax) * q / L, z: az + (bz - az) * q / L, nx: -(bz - az) / L, nz: (bx - ax) / L, i: i + 1 }); }
  const W = T.api('world'), down = { x: 0, y: -1, z: 0 };
  for (const q of path) { let y = Math.max(0, W.heightAt(q.x, q.z)) + alt; for (const o of [0, 9, -9, 20, -20]) { const h = C.raycast({ x: q.x + q.nx * o, y: 700, z: q.z + q.nz * o }, down, 700); if (h && h.point.y + 10 > y) y = h.point.y + 10; } q.y = y; }
  for (let i = path.length - 2; i >= 0; i--) path[i].y = Math.max(path[i].y, path[i + 1].y - (type === 'plane' ? 0.7 : 1.1)); // שיפוע הטיפוס (~7–9 מ"ש)
  V.teleport(id, { x: wp[0][0], z: wp[0][1], heading: h0, alt: Math.max(2, path[0].y - base + alt) });
  let pi = 0;
  const landPts = kind === 'land' ? C.nearestRoad(PLACES.center[0], PLACES.center[1], 300) : null;
  for (let f = 0; f < 45 * MAXS; f++) {
    const s = A.state(id);
    while (pi < path.length - 1 && Math.hypot(path[pi + 1].x - s.x, path[pi + 1].z - s.z) <= Math.hypot(path[pi].x - s.x, path[pi].z - s.z)) pi++;
    const last = pi >= path.length - 6; idx = path[pi].i;
    if (last && kind !== 'land') break;
    const aim = path[Math.min(path.length - 1, pi + (type === 'plane' ? 14 : 10))], tg = last ? [landPts.x, landPts.z] : [aim.x, aim.z];
    const dx = tg[0] - s.x, dz = tg[1] - s.z, d = Math.hypot(dx, dz);
    const err = wrap(Math.atan2(dx, -dz) - s.heading);
    hold('right', err > 0.05); hold('left', err < -0.05);
    let cmd = 0;
    if (kind === 'land' && last) {
      const v = s.kmh / 3.6; hold('up', d > 12 && v < Math.min(50, d * 0.3)); hold('down', v > Math.min(50, d * 0.3) + 3);
      cmd = s.agl > 2 + d * 0.55 || d < 14 ? -1 : 0;
    } else {
      hold('up', true); hold('down', false);
      const want = path[Math.min(path.length - 1, pi + 3)].y;
      cmd = s.y < want - 1 ? 1 : s.y > want + 6 ? -1 : 0;
    }
    hold('boost', cmd > 0); hold('handbrake', cmd < 0);
    // נתקע מול בניין בגובה נמוך — 40 מ' קדימה על המסלול (נרשם)
    stuck = kind === 'fly' && s.kmh < 25 && f > 90 ? stuck + 1 : 0;
    if (stuck > 30) { const hd = Math.atan2(dx, -dz), v0 = 40; V.teleport(id, { x: s.x + dx / d * v0, z: s.z + dz / d * v0, heading: hd, y: s.y, alt: 0.01 }); const a2 = A.state(id); if (Math.abs(a2.y - s.y) > 4) V.teleport(id, { x: s.x + dx / d * v0, z: s.z + dz / d * v0, heading: hd, alt: Math.max(3, s.y - a2.y) }); stuck = 0; jumps++; }
    acc += 60 / 45; const n = Math.floor(acc); acc -= n;
    const tk0 = window.__tk; await yieldNow(); const tasks = window.__tk - tk0;
    if (f === 0) { T.takeTiming(); if (T.clearMarks) T.clearMarks(); }
    const tS = performance.now(); if (!f) out0.tA = tS;
    T.stepOnly(n); out0.tB = performance.now();
    const ls = T.loopStats(), tm = T.takeTiming(), st = R.stats(), mk = T.takeMarks ? T.takeMarks() : {};
    const dC = (ls.hookCity || 0) - hC, dW = (ls.hookWorld || 0) - hW; hC = ls.hookCity || 0; hW = ls.hookWorld || 0;
    if (tm.render) tm.render.f = Math.max(0, tm.render.f - dC - dW);
    if (tm.city) tm.city.f += dC; if (tm.world) tm.world.f += dW;
    let u = 0, fr = 0; const per = [];
    for (const k in tm) { const ff = k === 'render' ? Math.max(0, tm[k].f - ls.drawMs) : tm[k].f; u += tm[k].u; fr += ff; const v = tm[k].u + ff, a = sys[k] || (sys[k] = { sum: 0, max: 0 }); a.sum += v; if (v > a.max) a.max = v; if (v > 0.8) per.push([k, v]); }
    for (const k in mk) markSum[k] = (markSum[k] || 0) + mk[k];
    const cpu = u + fr + ls.idleMs + tasks;
    const pg2 = info.programs.length, g2 = info.memory.geometries, tx2 = info.memory.textures, h2 = mem();
    frames.push([+cpu.toFixed(2), +u.toFixed(2), +fr.toFixed(2), +ls.idleMs.toFixed(2), +tasks.toFixed(2), st.calls, st.triangles, ls.pending, pg2 - pg, g2 - g, tx2 - tx, h2 < h - 524288 ? 1 : 0, idx, Math.round(s.agl), s.kmh]);
    if (cpu > 12 || pg2 > pg) heavy.push({ t0: tS, t1: out0.tB, f: frames.length - 1, x: Math.round(s.x), z: Math.round(s.z), agl: Math.round(s.agl), cpu: +cpu.toFixed(1), idle: +ls.idleMs.toFixed(1), tasks: +tasks.toFixed(1), pg: pg2 - pg, geo: g2 - g, tex: tx2 - tx, gc: h2 < h - 524288 ? +((h - h2) / 1048576).toFixed(1) : 0, top: per.sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '), marks: Object.entries(mk).filter((e) => e[1] > 0.8).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '), key: T.idle().frameKey, prog: pg2 > pg ? info.programs.slice(-(pg2 - pg)).map((q) => q.name).join('|') : '' });
    pg = pg2; g = g2; tx = tx2; h = h2;
    if (kind === 'land' && f % 90 === 0) { const S0 = T.state(), cs = S0.city, pd = S0.peds; seen.push([+(f / 45).toFixed(1), Math.round(s.agl), Math.round(d), cs ? cs.detailTiles : -1, st.calls, st.triangles, pd ? pd.count : -1, S0.traffic ? S0.traffic.traffic : -1]); }
    if (kind === 'land' && last && s.ground && ++landed > 90) break;
  }
  T.timing(false); T.input.clear();
  const e = A.state(id);
  return { ...res, ...out0, frames, heavy, sys, markSum, seen, jumps, progs0, progs: info.programs.length, idle: T.idle(), end: [e.x, e.z, e.agl], base, state: Object.fromEntries(['peds', 'traffic', 'city', 'world'].map((k) => [k, T.state()[k]])), errors: T.errors() };
}, { SCN, PLACES, PATHS, MAXS: Number(arg('--max', SCN.startsWith('land') ? 70 : 45)) }).catch((e) => ({ err: e.message }));
if (cdp && !out.err && out.heavy) {
  const { profile } = await cdp.send('Profiler.stop'), byId = new Map(profile.nodes.map((n) => [n.id, n])), par = new Map();
  for (const n of profile.nodes) for (const c of n.children || []) par.set(c, n);
  const nm = (n) => n.callFrame.functionName || '(anon:' + n.callFrame.lineNumber + ')';
  const agg = (t0, t1) => { const m = new Map(); let t = 0, tot = 0; for (let i = 0; i < profile.samples.length; i++) { t += profile.timeDeltas[i]; const at = tp0 + t / 1000; if (at < t0 || at > t1) continue; let n = byId.get(profile.samples[i]); if (/^\((idle|program)\)$/.test(nm(n))) continue; tot++; const p = par.get(n.id), q = p && par.get(p.id), k = nm(n) + ' < ' + (p ? nm(p) : '') + ' < ' + (q ? nm(q) : ''); m.set(k, (m.get(k) || 0) + 1); } return [tot, [...m].sort((a, b) => b[1] - a[1])]; };
  for (const h of [...out.heavy].sort((a, b) => b.cpu - a.cpu).slice(0, 10)) { const [t, l] = agg(h.t0, h.t1); h.prof = l.slice(0, 5).map(([k2, v]) => `${Math.round(100 * v / t)}% ${k2}`).join(' ; '); }
  const [t, l] = agg(out.tA, out.tB); console.log('פרופיל כל הטיסה: ' + l.slice(0, 40).map(([k2, v]) => `\n   ${(100 * v / t).toFixed(1)}% ${k2}`).join(''));
}
await browser.close(); await server.close();
if (out.err) { console.log('נכשל: ' + out.err.slice(0, 600)); process.exit(1); }

const pct = (arr, p) => { const a = [...arr].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : 0; };
const r1 = (x) => Math.round(x * 10) / 10, avg = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length), k = (x) => Math.round(x / 1000);
console.log(`${SCN} — ${Q}, ${TOD}:00 · טעינה ${r1(loadSec)} שנ' · SwiftShader`);
if (out.rows) {
  for (const r of out.rows) console.log(`  ${r.name.padEnd(8)} ${String(r.alt).padStart(4)}מ' · קריאות ${r.calls.join('/')} (מרבי ${Math.max(...r.calls)}) · אלפי משולשים ${r.tris.map(k).join('/')} (מרבי ${k(Math.max(...r.tris))})${r.far ? ` · far ${r.far}` : ''}`);
} else {
  const F = out.frames, col = (i) => F.map((f) => f[i]), cpu = col(0);
  out.sum = {
    frames: F.length, avg: r1(avg(cpu)), p50: r1(pct(cpu, 0.5)), p95: r1(pct(cpu, 0.95)), p99: r1(pct(cpu, 0.99)), max: r1(Math.max(...cpu)), over12: cpu.filter((x) => x > 12).length, over25: cpu.filter((x) => x > 25).length,
    sim: r1(avg(col(1))), frame: r1(avg(col(2))), idle: Math.round(avg(col(3)) * 100) / 100, calls: Math.round(avg(col(5))), callsMax: Math.max(...col(5)), trisK: k(avg(col(6))), trisMaxK: k(Math.max(...col(6))), pendingMax: Math.max(...col(7)),
    progs: col(8).reduce((a, x) => a + Math.max(0, x), 0), geo: col(9).reduce((a, x) => a + Math.max(0, x), 0), tex: col(10).reduce((a, x) => a + Math.max(0, x), 0), gc: col(11).reduce((a, x) => a + x, 0), kmh: Math.round(avg(col(14))), jumps: out.jumps,
  };
  const S = out.sum;
  console.log(`  ${S.frames} פריימים, ${S.kmh} קמ"ש בממוצע, קפיצות ${S.jumps}, סוף ${out.end.map(Math.round)} · CPU ממוצע ${S.avg} p50 ${S.p50} p95 ${S.p95} p99 ${S.p99} מרבי ${S.max} · >12: ${S.over12} >25: ${S.over25} · sim ${S.sim} frame ${S.frame} idle ${S.idle}`);
  console.log(`  קריאות ${S.calls} (מרבי ${S.callsMax}) · אלפי משולשים ${S.trisK} (מרבי ${S.trisMaxK}) · תוכניות +${S.progs} (${out.progs0}→${out.progs}) · גאו' +${S.geo} · טקס' +${S.tex} · GC ${S.gc} · תור דחוי מרבי ${S.pendingMax}`);
  console.log('  מערכות (ממוצע/מרבי): ' + Object.entries(out.sys).map(([s, a]) => [s, a.sum / F.length, a.max]).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([s, a, m]) => `${s} ${a.toFixed(2)}/${m.toFixed(1)}`).join(' · '));
  console.log('  מקטעים (ממוצע): ' + Object.entries(out.markSum).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([s, a]) => `${s} ${(a / F.length).toFixed(2)}`).join(' · '));
  for (const s of [...out.heavy].sort((a, b) => b.cpu - a.cpu).slice(0, TOP)) console.log(`    #${s.f} (${s.x},${s.z}) ${s.agl}מ' CPU ${s.cpu}${s.idle > 1 ? ` דחויה ${s.idle} [${s.key}]` : ''}${s.tasks > 1 ? ` משימות ${s.tasks}` : ''}${s.pg ? ` +${s.pg} תוכניות (${s.prog})` : ''}${s.geo > 0 ? ` +${s.geo} גאו'` : ''}${s.tex > 0 ? ` +${s.tex} טקס'` : ''}${s.gc ? ` GC ${s.gc}` : ''} · ${s.top} · ${s.marks}${s.prof ? '\n        ' + s.prof : ''}`);
  if (out.seen.length) for (const s of out.seen) console.log(`    ${s[0]}שנ' agl ${s[1]} מרחק ${s[2]} · תאי פרטים ${s[3]} · הולכי רגל ${s[6]} · רכבי תנועה ${s[7]} · קריאות ${s[4]} · ${k(s[5])}k`);
}
if (Object.keys(out.errors || {}).length) console.log('שגיאות מערכות: ' + JSON.stringify(out.errors).slice(0, 500));
if (errs.length) console.log('שגיאות בעמוד: ' + errs.slice(0, 5).join(' | '));
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ q: Q, tod: TOD, loadSec, ...out }));
