#!/usr/bin/env node
// נסיעת הזרימה (r3-perf3) — "שהנהיגה תרגיש חלקה, בלי תקיעות". מצב מדידה עם תקציבי המשחק האמיתיים (?test&budget):
// העבודה הדחויה רצה בתקציב של פריים (לא מתרוקנת בכל צעד), city/world בונים בתקציב, וה-HUD מצייר בקצב שלו.
// node tests/perf/drive.mjs [--q low|medium] [--sec 180] [--tod 12] [--json out.json] [--top 15]
//   מסלול: מרכז העיר (city_square) → מגדל הרקיע (אם קיים ב-POI; אחרת הקניון, mall) → הנמל (port_containers) →
//   שדה התעופה (airport_terminal). נהיגה אמיתית בקלט (גז/היגוי) לאורך city.route — טייס פשוט עם מבט קדימה; אם הרכב
//   נתקע (מהירות < 1 מ'/ש 2 שנ') — מקפיצים אותו 25 מ' קדימה על המסלול (נרשם).
//   קצב: 45 fps (1 או 2 צעדי סימולציה לפריים). לפני המדידה — "מסך טעינה": פריימים בלי סימולציה עד שהתור ריק והציור יציב.
// לכל פריים: CPU של המשחק = Σupdate + Σframe (בלי זמן הציור עצמו ב-render: ב-SwiftShader זו המתנה ל-GPU בתוכנה) +
//   העבודה הדחויה + משימות בין פריימים (בין פריים לפריים חוזרים ללולאת האירועים — תוצאות ה-Workers, טיימרים, rAF;
//   נמדדות בעטיפה של המטפלים, בלי ההמתנה של הדפדפן לציור). "תקיעה" — פריים עם CPU > 50 מ"ש, או קומפילציית שיידר (ב-GPU אמיתי — עשרות מ"ש).
//   הגורם: שיידר חדש · הופעה ראשונה של דגם רכב (נבנה בחוט הראשי) · עבודה דחויה (המפתח שלה) · אריח/גאומטריה חדשה ·
//   טקסטורה חדשה (אטלס) · איסוף זבל (ירידה בערימה) · אחרת — המערכת הכבדה בפריים.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const Q = arg('--q', 'low'), TOD = Number(arg('--tod', 12)), SEC = Number(arg('--sec', 180)), TOP = Number(arg('--top', 15));
const jsonOut = arg('--json', null);
// --stops a,b,c — מסלול אחר (מזהי POI), לבדיקה ממוקדת של קטע
const STOPS = arg('--stops', null);
const STALL = 50;
const LIST = Number(arg('--list', 8)); // פריימים מעל זה נרשמים עם הגורם (לדוח), גם אם אינם תקיעה

const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
// TC3D_GPU=1 — כרטיס מסך אמיתי (במחשב של הבעלים): אז גם "קפיצות בזמן הציור" (העלאות, קומפילציה) בעלות משמעות
const GPU = !!process.env.TC3D_GPU;
const gpuArgs = GPU
  ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
  : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({ args: [...gpuArgs, '--enable-precise-memory-info'] });
const page = await browser.newPage({ viewport: GPU ? { width: 1280, height: 720 } : { width: 320, height: 180 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
// זמן ה-JS של המשחק בין פריימים: עוטפים את ההודעות מה-Workers, הטיימרים ו-rAF (window.__tk — מ"ש מצטבר). כך
// נמדדות רק המשימות של המשחק, ולא ההמתנה של הדפדפן לציור (ב-SwiftShader — מאות מ"ש)
await page.addInitScript(() => {
  window.__tk = 0;
  window.__tkm = new Map(); // לפי מטפל: [מ"ש, פעמים, מרבי] — לדוח
  const wrap = (fn, kind) => function (...a) {
    const t = performance.now();
    try { return fn.apply(this, a); } finally {
      const d = performance.now() - t; window.__tk += d;
      const k = kind + ':' + (fn.name || '') + ' ' + String(fn).slice(0, 70).replace(/\s+/g, ' ');
      let e = window.__tkm.get(k); if (!e) { e = [0, 0, 0]; window.__tkm.set(k, e); } e[0] += d; e[1]++; if (d > e[2]) e[2] = d;
    }
  };
  const OW = window.Worker;
  if (OW) {
    window.Worker = class extends OW {
      set onmessage(f) { super.onmessage = typeof f === 'function' ? wrap(f, 'worker') : f; }
      get onmessage() { return super.onmessage; }
      addEventListener(t, f, o) { return super.addEventListener(t, typeof f === 'function' ? wrap(f, 'worker') : f, o); }
    };
  }
  const st = window.setTimeout, si = window.setInterval, raf = window.requestAnimationFrame;
  window.setTimeout = (f, d, ...a) => st(typeof f === 'function' ? wrap(f, 'timer') : f, d, ...a);
  window.setInterval = (f, d, ...a) => si(typeof f === 'function' ? wrap(f, 'interval') : f, d, ...a);
  window.requestAnimationFrame = (f) => raf(wrap(f, 'raf'));
});
const tLoad = Date.now();
await page.goto(server.url + `?test&budget&rq=${Q}&tod=${TOD}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const loadSec = (Date.now() - tLoad) / 1000;
// כיול כמו בשער (tests/perf/gate.mjs): עומס JS קבוע; מקדם = refMs / הזמן כאן. "במכונת הייחוס" = מ"ש × מקדם
const REF = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/perf/budget.json'), 'utf8')).calib.refMs;
const calibMs = await page.evaluate(() => {
  const run = () => { const t0 = performance.now(); const a = new Float64Array(4096); let s = 0;
    for (let k = 0; k < 400; k++) for (let i = 0; i < 4096; i++) { a[i] = Math.sin(i * 0.01 + k) * a[(i * 7) & 4095] + 1; s += a[i]; }
    return performance.now() - t0 + s * 0; };
  const r = []; for (let i = 0; i < 5; i++) r.push(run()); r.sort((a, b) => a - b); return r[2];
});
const K = REF / calibMs;

const out = await page.evaluate(async ({ SEC, STALL, LIST, DBG, STOPS }) => {
  const dbg = [];
  // חזרה מהירה ללולאת האירועים (MessageChannel — בלי ההשהיה המינימלית של setTimeout)
  const ch = new MessageChannel(); let wake = null; ch.port1.onmessage = () => { const w = wake; wake = null; if (w) w(); };
  const yieldNow = () => new Promise((r) => { wake = r; ch.port2.postMessage(0); });
  const T = window.__TC3D; const W = T.api('world'); const C = T.api('city'); const R = T.api('render'); const P = T.api('player');
  const VA = T.api('vehicles');
  const ren = R.renderer(); const info = ren.info;
  const mem = () => (performance.memory ? performance.memory.usedJSHeapSize : 0);
  const poi = (ids) => { for (const id of ids) { const p = W.poi(id); if (p) return { id, x: p.x, z: p.z }; } return null; };
  const stops = (STOPS ? STOPS.split(',').map((id) => poi([id])) : [poi(['city_square']), poi(['sky_tower', 'skytower', 'tower_sky', 'sky', 'mall']), poi(['port_containers']), poi(['airport_terminal'])]).filter(Boolean);
  // המסלול: city.route בין התחנות (נקודות כביש)
  const path = [];
  for (let i = 0; i + 1 < stops.length; i++) {
    const r = C.route(stops[i], stops[i + 1]);
    for (const q of r) { const l = path[path.length - 1]; if (!l || Math.hypot(l[0] - q[0], l[1] - q[1]) > 2) path.push([q[0], q[1], i]); }
  }
  let routeLen = 0; for (let i = 1; i < path.length; i++) routeLen += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  const pos = () => P.positionInto(posO); const posO = {};
  const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  // התחלה: על הכביש בתחילת המסלול, בכיוון הנקודה הבאה
  const h0 = Math.atan2(path[1][0] - path[0][0], -(path[1][1] - path[0][1]));
  T.input.clear(); P.teleport(path[0][0], path[0][1], h0);
  // "מסך הטעינה": פריימים בלי סימולציה עד שהתור ריק והציור יציב (כמו settleFrames בליבה), ואז 2 שנ' עמידה
  const sig = () => info.programs.length * 1e8 + info.memory.geometries * 1e4 + info.memory.textures;
  let last = -1, same = 0;
  for (let f = 0; f < 600; f++) { await yieldNow(); T.render(); const s = sig(); same = s === last ? same + 1 : 0; last = s; if (f > 3 && same >= 3 && !T.loopStats().pending) break; }
  for (let f = 0; f < 90; f++) { await yieldNow(); T.step(1); }
  for (let f = 0; f < 600 && T.loopStats().pending; f++) { await yieldNow(); T.render(); }
  const progs0 = info.programs.length;
  const geoSync0 = (VA.perf && VA.perf().geo) ? VA.perf().geo.sync : 0;

  const frames = []; // [cpu, sim, frameNoDraw, idle, draw, newProgs, newGeo, newTex, gc, leg, x, z]
  const stalls = [];
  const sysAcc = {};
  let acc = 0, steps = 0, idx = 0, stuckT = 0, jumps = 0, leg = 0;
  T.timing(true); T.takeTiming(); window.__tkm.clear();
  let pg = info.programs.length, g = info.memory.geometries, tx = info.memory.textures, h = mem(), gs = geoSync0;
  let hC = T.loopStats().hookCity || 0, hW = T.loopStats().hookWorld || 0;
  const NF = Math.round(SEC * 45);
  const tWall = performance.now();
  for (let f = 0; f < NF; f++) {
    // הטייס: נקודת יעד 14–30 מ' קדימה על המסלול
    const p = pos();
    // מתקדמים כשהנקודה קרובה, או כשכבר עברנו אותה (ההיטל על הקטע הבא חיובי)
    while (idx + 1 < path.length && (Math.hypot(path[idx][0] - p.x, path[idx][1] - p.z) < 12 ||
      (path[idx + 1][0] - path[idx][0]) * (p.x - path[idx][0]) + (path[idx + 1][1] - path[idx][1]) * (p.z - path[idx][1]) > 0)) idx++;
    if (idx >= path.length - 1 && Math.hypot(path[path.length - 1][0] - p.x, path[path.length - 1][1] - p.z) < 15) break; // הגענו
    let j = idx, dAcc = 0; const look = 14 + Math.min(16, Math.abs(p.speed || 0));
    while (j + 1 < path.length && dAcc < look) { dAcc += Math.hypot(path[j + 1][0] - path[j][0], path[j + 1][1] - path[j][1]); j++; }
    const tgt = path[j]; leg = path[idx][2];
    const err = wrap(Math.atan2(tgt[0] - p.x, -(tgt[1] - p.z)) - p.heading);
    const sp = Math.abs(p.speed || 0);
    const vMax = Math.abs(err) > 0.6 ? 8 : Math.abs(err) > 0.3 ? 14 : 30;
    if (err > 0.06) { T.input.hold('right'); T.input.release('left'); } else if (err < -0.06) { T.input.hold('left'); T.input.release('right'); } else { T.input.release('left'); T.input.release('right'); }
    if (sp < vMax) { T.input.hold('up'); T.input.release('down'); } else if (sp > vMax + 4) { T.input.release('up'); T.input.hold('down'); } else { T.input.release('up'); T.input.release('down'); }
    stuckT = sp < 1 ? stuckT + 1 : 0;
    if (stuckT > 90) { // נתקע — 25 מ' קדימה על המסלול
      let k = idx, d = 0; while (k + 1 < path.length && d < 25) { d += Math.hypot(path[k + 1][0] - path[k][0], path[k + 1][1] - path[k][1]); k++; }
      const k2 = Math.min(path.length - 1, k + 1);
      P.teleport(path[k][0], path[k][1], Math.atan2(path[k2][0] - path[k][0], -(path[k2][1] - path[k][1])));
      idx = k; stuckT = 0; jumps++;
    }
    if (DBG && f % 45 === 0) dbg.push(`${(f / 45) | 0}s idx ${idx} p ${p.x.toFixed(0)},${p.z.toFixed(0)} h ${p.heading.toFixed(2)} sp ${sp.toFixed(1)} err ${err.toFixed(2)} tgt ${tgt[0].toFixed(0)},${tgt[1].toFixed(0)}`);
    acc += 60 / 45; const n = Math.floor(acc); acc -= n;
    if (f === 0 && T.clearMarks) T.clearMarks();
    // בין פריימים — חזרה ללולאת האירועים, כמו במשחק (rAF): תוצאות ה-Workers (דגמי רכב, לוגואים, אריחי קרקע),
    // טיימרים והבטחות רצים כאן. הזמן שלהם (מעבר לחזרה ריקה) נספר בפריים כ"משימות בין פריימים" (tasks)
    const tk0 = window.__tk || 0;
    await yieldNow();
    const tasks = (window.__tk || 0) - tk0;
    T.step(n); steps += n;
    const ls = T.loopStats();
    const tm = T.takeTiming();
    // city/world שרצו בתוך renderer.render (onBeforeRender / updateMatrixWorld): מועברים מ-render למערכת שלהם
    const dC = (ls.hookCity || 0) - hC, dW = (ls.hookWorld || 0) - hW; hC = ls.hookCity || 0; hW = ls.hookWorld || 0;
    if (tm.render) tm.render.f = Math.max(0, tm.render.f - dC - dW);
    if (dC) (tm.city || (tm.city = { u: 0, f: 0 })).f += dC;
    if (dW) (tm.world || (tm.world = { u: 0, f: 0 })).f += dW;
    let u = 0, fr = 0, rf = 0, topS = '', topV = 0;
    for (const s in tm) {
      const v = tm[s].u + (s === 'render' ? Math.max(0, tm[s].f - ls.drawMs) : tm[s].f);
      u += tm[s].u; if (s === 'render') rf = tm[s].f; else fr += tm[s].f;
      const a = sysAcc[s] || (sysAcc[s] = { sum: 0, max: 0 }); a.sum += v; if (v > a.max) a.max = v;
      if (v > topV) { topV = v; topS = s; }
    }
    const frNoDraw = fr + Math.max(0, rf - ls.drawMs);
    const cpu = u + frNoDraw + ls.idleMs + tasks;
    const pg2 = info.programs.length, g2 = info.memory.geometries, tx2 = info.memory.textures, h2 = mem();
    const gc = h2 < h - 512 * 1024 ? 1 : 0;
    frames.push([cpu, u, frNoDraw, ls.idleMs, ls.drawMs, pg2 - pg, g2 - g, tx2 - tx, gc, leg, tasks]);
    const heavy = cpu > LIST || pg2 > pg;
    const mk = heavy && T.takeMarks ? T.takeMarks() : null;
    if (!heavy && T.clearMarks) T.clearMarks();
    if (heavy) {
      const id = T.idle();
      // רק בפריים כבד (perf() של vehicles מקצה — לא בכל פריים, כדי לא לנפח את איסוף הזבל)
      const geo2 = VA.perf ? VA.perf().geo : null, gs2 = geo2 ? geo2.sync : gs;
      const syncKey = gs2 > gs && geo2.syncKeys ? geo2.syncKeys.slice(gs).join(',') : '';
      gs = gs2;
      const marks = Object.entries(mk || {}).filter(([, v]) => v > 0.5).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ');
      const top = Object.entries(tm).map(([s, v]) => [s, v.u + (s === 'render' ? Math.max(0, v.f - ls.drawMs) : v.f)]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([s, v]) => `${s} ${v.toFixed(1)}`).join(', ');
      let cause;
      if (pg2 > pg) cause = `שיידר חדש (+${pg2 - pg})`;
      else if (syncKey) cause = `הופעה ראשונה של דגם רכב (${syncKey}, נבנה בחוט הראשי)`;
      else if (tasks > cpu * 0.5) cause = 'משימות בין פריימים (Worker/טיימר/הבטחה)';
      else if (ls.idleMs > cpu * 0.5) cause = `עבודה דחויה: ${id.frameKey || '?'} (${id.frameMs.toFixed(1)})`;
      else if (gc && topV < cpu * 0.5) cause = 'איסוף זבל';
      else if (tx2 > tx && (topS === 'city' || topS === 'render')) cause = `טקסטורה חדשה (+${tx2 - tx}, ${topS})`;
      else if (g2 > g && (topS === 'city' || topS === 'world')) cause = `אריח/גאומטריה (+${g2 - g}, ${topS})`;
      else cause = `${topS}${topS === 'audio' ? ' (קול)' : ''}`;
      stalls.push({ f: frames.length - 1, t: +((frames.length - 1) / 45).toFixed(1), leg, x: Math.round(p.x), z: Math.round(p.z), cpu: +cpu.toFixed(1), draw: +ls.drawMs.toFixed(1), idle: +ls.idleMs.toFixed(1), tasks: +tasks.toFixed(1), progs: pg2 - pg, geo: g2 - g, tex: tx2 - tx, gc, top, cause, marks, idleKey: id.frameKey, compile: pg2 > pg });
    }
    pg = pg2; g = g2; tx = tx2; h = h2;
  }
  T.timing(false); T.input.clear();
  const end = pos();
  return { stops, routeLen: Math.round(routeLen), reached: idx, pathN: path.length, frames, stalls, steps, jumps, sysAcc, progs0, programs: info.programs.length, idle: T.idle(), wallSec: (performance.now() - tWall) / 1000, end: { x: Math.round(end.x), z: Math.round(end.z) }, geo: VA.perf ? VA.perf().geo : null, dbg, tasksTop: [...window.__tkm.entries()].sort((a, b) => b[1][0] - a[1][0]).slice(0, 6).map(([k, e]) => `${k} — ${e[0].toFixed(0)} מ"ש ב-${e[1]}, מרבי ${e[2].toFixed(1)}`) };
}, { SEC, STALL, LIST, DBG: !!process.env.DRIVE_DBG, STOPS });
await browser.close(); await server.close();

const r1 = (x) => Math.round(x * 10) / 10;
const pct = (arr, p) => { const a = [...arr].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : 0; };
const cpu = out.frames.map((f) => f[0]);
const avg = cpu.reduce((a, b) => a + b, 0) / Math.max(1, cpu.length);
const nG = out.frames.reduce((a, f) => a + Math.max(0, f[6]), 0), nT = out.frames.reduce((a, f) => a + Math.max(0, f[7]), 0);
const gc = out.frames.reduce((a, f) => a + f[8], 0), min = out.frames.length / 45 / 60;
const over50 = out.stalls.filter((s) => s.cpu > STALL);
const compiles = out.stalls.filter((s) => s.compile);
const legName = (i) => (out.stops[i] ? `${out.stops[i].id}→${out.stops[i + 1] ? out.stops[i + 1].id : ''}` : '?');
console.log(`נסיעה — ${Q}, ${TOD}:00, ?test&budget (תקציבי המשחק) · טעינה ${r1(loadSec)} שנ' · מסלול ${out.stops.map((s) => s.id).join(' → ')} (${out.routeLen} מ')`);
console.log(`  ${out.frames.length} פריימים (${r1(out.frames.length / 45)} שנ' משחק, ${r1(out.wallSec)} שנ' אמת) · הגיע לנקודה ${out.reached}/${out.pathN - 1} (סוף ${out.end.x},${out.end.z}) · קפיצות טייס ${out.jumps}`);
console.log(`  כיול: ${r1(calibMs)} מ"ש מול ${REF} במכונת הייחוס — מקדם ×${K.toFixed(2)} (מכונת הייחוס: p99 ${r1(pct(cpu, 0.99) * K)}, מרבי ${r1(Math.max(...cpu) * K)}, > 50: ${cpu.filter((x) => x * K > 50).length})`);
console.log(`  CPU לפריים: ממוצע ${r1(avg)} · p50 ${r1(pct(cpu, 0.5))} · p95 ${r1(pct(cpu, 0.95))} · p99 ${r1(pct(cpu, 0.99))} · מרבי ${r1(Math.max(...cpu))} מ"ש · > 25: ${cpu.filter((x) => x > 25).length} · > 50: ${over50.length}`);
console.log(`  קומפילציות בנסיעה: ${compiles.reduce((a, s) => a + s.progs, 0)} תוכניות ב-${compiles.length} פריימים (אחרי הטעינה ${out.progs0}, בסוף ${out.programs}) · גאומטריות חדשות ${nG} · טקסטורות ${nT} · איסופי זבל ${gc} (${r1(gc / Math.max(min, 1e-6))}/דקה)`);
console.log(`  עבודה דחויה: רצו ${out.idle.ran}, מרבי לפריים ${r1(out.idle.maxMs)} מ"ש, משימות מעל 2 מ"ש: ${out.idle.over}${out.idle.slow ? ` (הכבדה: ${out.idle.slow} ${r1(out.idle.slowMs)})` : ''} · דגמים בחוט הראשי: ${out.geo ? out.geo.sync : '?'}`);
const sys = Object.entries(out.sysAcc).map(([s, a]) => [s, a.sum / out.frames.length, a.max]).sort((a, b) => b[1] - a[1]);
console.log('  לפי מערכת (ממוצע/מרבי מ"ש לפריים): ' + sys.map(([s, a, m]) => `${s} ${a.toFixed(2)}/${m.toFixed(1)}`).join(' · '));
console.log('  משימות בין פריימים (המטפלים הכבדים): ' + (out.tasksTop.join(' · ') || 'אין'));
const causes = {};
for (const s of out.stalls) { const k = s.cause.replace(/\s*\(.*$/, '').replace(/^עבודה דחויה: .*/, (m) => m); causes[k] = (causes[k] || 0) + 1; }
console.log(`  הפריימים הכבדים (> ${LIST}) לפי גורם: ` + (Object.entries(causes).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ×${v}`).join(' · ') || 'אין'));
console.log(`  הפריימים הכבדים (CPU > ${LIST} או שיידר; תקיעה = מעל ${STALL}):`);
for (const s of [...out.stalls].sort((a, b) => b.cpu - a.cpu).slice(0, TOP)) console.log(`    ${String(s.t).padStart(6)}שנ' ${legName(s.leg).padEnd(30)} (${s.x},${s.z}) CPU ${s.cpu}${s.idle > 1 ? ` (דחויה ${s.idle})` : ''}${s.tasks > 1 ? ` (בין פריימים ${s.tasks})` : ''}${s.progs ? ` · +${s.progs} תוכניות, ציור ${s.draw}` : ''}${s.geo > 0 ? ` · +${s.geo} גאו'` : ''}${s.tex > 0 ? ` · +${s.tex} טקס'` : ''}${s.gc ? ' · GC' : ''} · ${s.cause} · ${s.top}${s.marks ? ` [${s.marks}]` : ''}`);
// קפיצות בזמן הציור (העלאות לכרטיס: גאומטריות/טקסטורות חדשות, קומפילציה) — מול החציון הנע של 45 הפריימים הקודמים.
// ב-SwiftShader זה זמן אמת של העלאה/ציור בתוכנה — מראה *איפה* יש העלאה כבדה, לא כמה היא תעלה בכרטיס אמיתי.
const draws = out.frames.map((f) => f[4]);
const dsp = [];
for (let i = 45; i < draws.length; i++) {
  const w = draws.slice(i - 45, i).sort((a, b) => a - b), med = w[22];
  if (draws[i] > med * 2 + 15) dsp.push({ i, t: r1(i / 45), d: r1(draws[i]), med: r1(med), geo: out.frames[i][6], tex: out.frames[i][7], progs: out.frames[i][5], leg: out.frames[i][9] });
}
// ב-SwiftShader הציור אסינכרוני (חוסם לפעמים לשניות כשהתור מתמלא) — לא משמעותי לפריים בודד; רק עם TC3D_GPU
if (GPU) console.log(`  קפיצות בזמן הציור (> פי 2 מהחציון + 15 מ"ש): ${dsp.length}` + (dsp.length ? ` · עם גאומטריה חדשה ${dsp.filter((x) => x.geo > 0).length}, טקסטורה ${dsp.filter((x) => x.tex > 0).length}, שיידר ${dsp.filter((x) => x.progs > 0).length}` : ''));
if (GPU) for (const x of dsp.sort((a, b) => b.d - a.d).slice(0, 8)) console.log(`    ${String(x.t).padStart(6)}שנ' ${legName(x.leg).padEnd(30)} ציור ${x.d} (חציון ${x.med})${x.geo > 0 ? ` · +${x.geo} גאו'` : ''}${x.tex > 0 ? ` · +${x.tex} טקס'` : ''}${x.progs ? ` · +${x.progs} תוכניות` : ''}`);
if (out.dbg.length) console.log(out.dbg.join('\n'));
if (errs.length) console.log('שגיאות בעמוד:', errs.slice(0, 5).join(' | '));
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ q: Q, tod: TOD, loadSec, ...out, frames: out.frames.map((f) => f.map((v) => (typeof v === "number" ? Math.round(v * 100) / 100 : v))), drawSpikes: dsp, calibMs, K, cpu: { avg, p50: pct(cpu, 0.5), p95: pct(cpu, 0.95), p99: pct(cpu, 0.99), max: Math.max(...cpu), over25: cpu.filter((x) => x > 25).length, over50: over50.length }, gcPerMin: gc / Math.max(min, 1e-6) }, null, 1));
