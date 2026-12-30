#!/usr/bin/env node
// שער הביצועים הקבוע (סבב 4, יעד 45 fps על Intel HD 620) — כל מכונה מריצה לפני ואחרי שינוי.
// node tests/perf/gate.mjs [--strict] [--json <file>] [--quick] [--names] [--m01] [--no-m01] [--stops x/z,poi]
//   ‏--q medium — איכות אחרת · ‏TC3D_DIST — בנייה אחרת (לפני/אחרי) · ‏TC3D_GPU=1 — כרטיס מסך אמיתי במקום SwiftShader
//   ‏TC3D_GATE_QS — פרמטרים נוספים לכתובת (למשל ‎&growth=5 — כל שלבי מוסך טורבו בנויים)
//
// מסלול נסיעה קבוע באיכות low (ברירת המחדל במחשב של הבעלים), ביום (12:00) ובלילה (22:00):
//   מרכז העסקים (city_square) → העיר העתיקה (old_town_market) → הגשר התלוי (river_bridge_suspension) → הנמל (port_containers)
// בכל תחנה: נסיעה של STEPS צעדים, ומודדים —
//   · CPU לכל מערכת: update (מ"ש לצעד) ו-frame (מ"ש לפריים; ב-render — כולל הגשת הציור), ו"CPU לפריים" =
//     Σupdate × (60/45 צעדים לפריים ב-45 fps) + Σframe — בלי ה-frame של render: ב-SwiftShader החוט הראשי מחכה
//     שם ל-GPU בתוכנה, כך שהמספר לא מייצג. הגשת הציור נבדקת בנפרד: systems.render.frameMs (ותלויה בקריאות הציור).
//   · קריאות ציור ומשולשים (הפריים הכבד — כולל מעבר הצל), ולכל מערכת (מסתירים את הקבוצות שלה בסצנה ומודדים את ההפרש)
//   · תוכניות שיידר (אחרי כל המסלול), הקצאות זיכרון JS לצעד (בין איסופי זבל)
// מול התקציב הכתוב: data/perf/budget.json —
//   limit — התקרה הנוכחית ("אסור לרדת"): חריגה → כישלון (exit 1). מתעדכנת רק כלפי מטה, כשמשפרים.
//   target — היעד ל-45 fps על HD 620. ‏--strict: גם חריגה מהיעד = כישלון.
// זמני CPU תלויים במכונה: מודדים עומס JS קבוע (כיול) ומכפילים את תקרות ה-מ"ש ביחס למכונת הייחוס (בגבולות 0.5–4).
// מסלול m01 (סבב 4 — מה שהבעלים באמת משחק, tests/perf/m01.mjs): ברגל ליד הטרמינל של שדה התעופה ונסיעה עד המוסך,
// ב-1280×720 ‏dpr 1.5 — קריאות/משולשים בכל 150 מ' מול budget.m01 (calls = הגרוע, avgCalls = הממוצע). בשער המלא תמיד;
// ב-‎--quick רק עם ‎--m01. ‏‎--no-m01 — בלי.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { runM01 } from './m01.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const STRICT = argv.includes('--strict');
const QUICK = argv.includes('--quick');
const NAMES = argv.includes('--names');
// r2-perf1: ‏--q medium — איכות אחרת (ברירת מחדל low; התקציב כתוב ל-low, כך שב-medium החריגות הן מידע בלבד)
const Q = argv.includes('--q') ? argv[argv.indexOf('--q') + 1] : 'low';
const jsonOut = argv.includes('--json') ? argv[argv.indexOf('--json') + 1] : null;
const BUDGET = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/perf/budget.json'), 'utf8'));
const STEPS = QUICK ? 120 : 240;
// ‏--stops x/z,poi… — תחנות אחרות (נקודה, או מזהה POI): למשל ‎--stops 1246/1017 — הכביש שליד בריכת הדיג
const STOPS = argv.includes('--stops') ? argv[argv.indexOf('--stops') + 1].split(',') : ['city_square', 'old_town_market', 'river_bridge_suspension', 'port_containers'];
const TODS = QUICK ? [12] : [12, 22];
const FPS = BUDGET.fps || 45;
const M01 = !argv.includes('--no-m01') && (!QUICK || argv.includes('--m01'));

const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const gpuArgs = process.env.TC3D_GPU
  ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
  : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({ args: [...gpuArgs, '--enable-precise-memory-info', '--js-flags=--expose-gc'] });

// כיול: עומס JS קבוע (מספרים, מערכים, בלי DOM) — מ"ש, החציון מ-5 ריצות
async function calibrate(page) {
  return page.evaluate(() => {
    const run = () => {
      const t0 = performance.now();
      const a = new Float64Array(4096);
      let s = 0;
      for (let k = 0; k < 400; k++) for (let i = 0; i < 4096; i++) { a[i] = Math.sin(i * 0.01 + k) * a[(i * 7) & 4095] + 1; s += a[i]; }
      return [performance.now() - t0, s];
    };
    const r = [];
    for (let i = 0; i < 5; i++) r.push(run()[0]);
    r.sort((x, y) => x - y);
    return r[2];
  });
}

const runs = [];
let calibMs = null;
for (const tod of TODS) {
  // יחס 16:9 (כמו 1920×1080) — קריאות הציור תלויות בחרוט הראייה; קנבס קטן כדי שהציור בתוכנה לא ישלוט במדידת ה-CPU
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await page.goto(server.url + `?test&rq=${Q}&tod=${tod}` + (process.env.TC3D_GATE_QS || ''));
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
  if (calibMs == null) calibMs = await calibrate(page);
  const r = await page.evaluate(async ({ STOPS, STEPS, NAMES }) => {
    const T = window.__TC3D; const R = T.api('render'); const W = T.api('world'); const C = T.api('city');
    const ren = R.renderer(); const scene = R.scene();
    const mem = () => (performance.memory ? performance.memory.usedJSHeapSize : 0);
    // שיוך קבוצות בסצנה למערכות (לפי השם; מה שלא מזוהה — "other:<שם>")
    const owner = (o) => {
      const n = (o.name || o.type || '').toLowerCase();
      if (o.isLight) return null;
      if (n.startsWith('world')) return 'world';
      if (n.startsWith('city')) return 'city';
      if (n.startsWith('traffic') || n.startsWith('transit') || n.startsWith('plane') || n.startsWith('airport-fleet')) return 'traffic';
      if (n.startsWith('veh') || n.startsWith('car')) return 'vehicles';
      if (n.startsWith('yosef') || n.startsWith('player')) return 'player';
      if (n.startsWith('police')) return 'police';
      if (n.startsWith('npc')) return 'npc';
      if (n.startsWith('peds')) return 'peds'; // r3-pedestrians: הולכי הרגל
      if (n.startsWith('home')) return 'home';
      if (n.startsWith('missions') || n.startsWith('mission')) return 'missions';
      if (n.startsWith('tc-') || n.startsWith('render')) return 'render';
      return 'other:' + (o.name || o.type);
    };
    // הפריים הכבד: שני ציורים (ב-low מפת הצל מצוירת כל פריים שני) — המקסימום
    const heavy = () => {
      let c = 0, t = 0;
      for (let i = 0; i < 2; i++) { T.render(); const s = R.stats(); if (s.calls > c) { c = s.calls; t = s.triangles; } }
      return [c, t];
    };
    const stops = [];
    for (const id of STOPS) {
      const p = id.includes('/') ? { x: +id.split('/')[0], z: +id.split('/')[1] } : W.poi(id);
      if (!p) { stops.push({ id, missing: true }); continue; }
      const n = C.nearestRoad(p.x, p.z, 400) || { x: p.x, z: p.z, heading: 0 };
      T.input.clear();
      T.api('player').teleport(n.x, n.z, n.heading || 0);
      T.step(120);
      T.input.hold('up');
      T.step(30);
      T.timing(true); T.takeTiming();
      let alloc = 0, allocN = 0, cMax = 0, tMax = 0, cSum = 0, tSum = 0, nS = 0;
      for (let done = 0; done < STEPS; done += 30) {
        if (window.gc) window.gc();
        const m0 = mem();
        T.step(30);
        const m1 = mem();
        if (m1 >= m0) { alloc += m1 - m0; allocN += 30; }
        const s = R.stats();
        cSum += s.calls; tSum += s.triangles; nS++;
        if (s.calls > cMax) cMax = s.calls;
        if (s.triangles > tMax) tMax = s.triangles;
        if (done % 120 === 90) { T.input.hold('left'); T.step(15); T.input.release('left'); }
      }
      const tu = T.takeTiming();
      // ציור בלבד (בלי סימולציה) — 20 פריימים
      // 3 קבוצות של 10 פריימים, ולכל מערכת — החציון של הממוצעים (סבב 4): פריים בודד עם בניית אריח / איסוף זבל
      // לא מכריע את השער (עם ממוצע של 20 היו קפיצות של פי 5 בין ריצות)
      const RF = 10, RB = 3;
      const tfs = [];
      for (let b = 0; b < RB; b++) { for (let i = 0; i < RF; i++) T.render(); tfs.push(T.takeTiming()); }
      T.timing(false);
      const sys = {};
      const STEPN = STEPS + 15 * Math.ceil(STEPS / 120);
      for (const k in tu) (sys[k] || (sys[k] = {})).u = tu[k].u / STEPN;
      const fk = new Set(tfs.flatMap((t) => Object.keys(t)));
      for (const k of fk) { const v = tfs.map((t) => (t[k] ? t[k].f / RF : 0)).sort((a, b) => a - b); (sys[k] || (sys[k] = {})).f = v[1]; }
      // שיוך קריאות ומשולשים למערכות — ספירה ישירה בזמן הציור (סבב 4): עוטפים את renderBufferDirect ומשייכים כל
      // קריאה (גם במעבר הצל) לקבוצה העליונה בסצנה. קודם — הסתרה ומדידת ההפרש, שהושפעה מהמעבר המתחלף של הצל ומהבדיקה
      // של מטילי הצל (police ו-home יצאו שניהם בדיוק 6,749 משולשים)
      const topOf = (x) => { while (x && x.parent && x.parent !== scene) x = x.parent; return x; };
      const trisOf = (geometry, object, group) => {
        if (object.isBatchedMesh && object._multiDrawCounts) { let t = 0; for (let i = 0; i < object._multiDrawCount; i++) t += object._multiDrawCounts[i]; return Math.round(t / 3); }
        const idx = geometry.index, cnt = idx ? idx.count : geometry.attributes.position ? geometry.attributes.position.count : 0;
        const n = group ? group.count : Math.min(cnt, geometry.drawRange.count);
        return Math.round(n / 3) * (object.isInstancedMesh ? object.count : 1);
      };
      const origRBD = ren.renderBufferDirect;
      let rec = null;
      ren.renderBufferDirect = function (camera, sc, geometry, material, object, group) {
        if (rec) {
          const t = topOf(object);
          // r3-perf3: מה שלא בסצנה הראשית — מעברי ה-postfx (bloom: הקטנה/הגדלה, בהירות, האפקט) ואפיית השמיים —
          // של render (היו "other:Mesh"/"other:Scene" בלי בעלים; ב-medium ‏~12 קריאות לפריים)
          const o = t && t.parent !== scene && t !== scene && (t.isScene || !t.parent) ? 'render' : t ? owner(t) : null;
          if (o) { const e = rec[o] || (rec[o] = { calls: 0, tris: 0 }); e.calls++; e.tris += object.isPoints || object.isLine ? 0 : trisOf(geometry, object, group); }
        }
        return origRBD.call(this, camera, sc, geometry, material, object, group);
      };
      // הפריים הכבד (שני ציורים — ב-low מפת הצל כל פריים שני): המקסימום, והשיוך שלו
      let hc = 0, ht = 0, by = {};
      for (let i = 0; i < 2; i++) {
        rec = {};
        T.render();
        const st = R.stats();
        if (st.calls > hc) { hc = st.calls; ht = st.triangles; by = rec; }
      }
      rec = null;
      ren.renderBufferDirect = origRBD;
      const tops = [];
      if (NAMES) for (const c of scene.children) if (c.visible) tops.push(c.name || c.type);
      const progs = ren.info.programs.length;
      stops.push({
        id, calls: hc, tris: ht, callsMax: Math.max(cMax, hc), trisMax: Math.max(tMax, ht), callsAvg: Math.round(cSum / nS), trisAvg: Math.round(tSum / nS),
        allocKBPerStep: allocN ? (alloc / allocN) / 1024 : 0, programs: progs, sys, by, tops: NAMES ? tops : undefined,
      });
    }
    T.input.clear();
    return { stops, programs: Math.max(...stops.map((s) => s.programs || 0)), errors: T.errors ? Object.keys(T.errors()).length : 0 };
  }, { STOPS, STEPS, NAMES });
  runs.push({ tod, ...r, pageErrors: errs.slice(0, 5) });
  await page.close();
}
// מסלול m01 (אותו דפדפן, עמוד נפרד בגודל המסך של הבעלים)
const m01 = M01 ? await runM01(browser, server.url) : null;
await browser.close(); await server.close();

// ---------- סיכום מול התקציב ----------
const ref = BUDGET.calib && BUDGET.calib.refMs;
const k = ref ? Math.min(4, Math.max(0.5, calibMs / ref)) : 1;
const spf = 60 / FPS; // צעדי סימולציה לפריים ב-45 fps
const agg = { calls: 0, tris: 0, programs: 0, allocKBPerStep: 0, cpuMs: 0, sys: {} };
for (const run of runs) {
  agg.programs = Math.max(agg.programs, run.programs);
  for (const s of run.stops) {
    if (s.missing) continue;
    agg.calls = Math.max(agg.calls, s.callsMax);
    agg.tris = Math.max(agg.tris, s.trisMax);
    agg.allocKBPerStep = Math.max(agg.allocKBPerStep, s.allocKBPerStep);
    let cpu = 0;
    const ids = new Set([...Object.keys(s.sys), ...Object.keys(s.by)]);
    for (const id of ids) {
      const v = s.sys[id] || {};
      const b = s.by[id] || { calls: 0, tris: 0 };
      const a = agg.sys[id] || (agg.sys[id] = { updateMs: 0, frameMs: 0, calls: 0, tris: 0 });
      a.updateMs = Math.max(a.updateMs, v.u || 0);
      a.frameMs = Math.max(a.frameMs, v.f || 0);
      a.calls = Math.max(a.calls, b.calls);
      a.tris = Math.max(a.tris, b.tris);
      cpu += (v.u || 0) * spf + (id === 'render' ? 0 : (v.f || 0));
    }
    agg.cpuMs = Math.max(agg.cpuMs, cpu);
  }
}

const fails = [], misses = [];
const num = (x, d = 2) => (typeof x === 'number' ? +x.toFixed(d) : x);
function check(kind, where, key, val, lim, isMs) {
  if (lim == null) return;
  const L = isMs ? lim * k : lim;
  if (val > L + 1e-9) (kind === 'limit' ? fails : misses).push(`${where}.${key}: ${num(val)} > ${num(L)}${isMs && k !== 1 ? ` (${lim}×${num(k)})` : ''}`);
}
const m01Agg = m01 && m01.points.length ? {
  calls: Math.max(...m01.points.map((p) => p.calls)),
  avgCalls: Math.round(m01.points.reduce((a, p) => a + p.calls, 0) / m01.points.length),
  tris: Math.max(...m01.points.map((p) => p.tris)),
  canvasPx: m01.canvas.w * m01.canvas.h,
} : null;
for (const kind of ['limit', 'target']) {
  const B = BUDGET[kind];
  if (!B) continue;
  if (m01Agg && B.m01) for (const key of ['calls', 'avgCalls', 'tris', 'canvasPx']) check(kind, 'm01', key, m01Agg[key], B.m01[key]);
  const T = B.total || {};
  check(kind, 'total', 'calls', agg.calls, T.calls);
  check(kind, 'total', 'tris', agg.tris, T.tris);
  check(kind, 'total', 'programs', agg.programs, T.programs);
  check(kind, 'total', 'cpuMs', agg.cpuMs, T.cpuMs, true);
  check(kind, 'total', 'allocKBPerStep', agg.allocKBPerStep, T.allocKBPerStep);
  for (const [id, lim] of Object.entries(B.systems || {})) {
    const a = agg.sys[id] || { updateMs: 0, frameMs: 0, calls: 0, tris: 0 };
    check(kind, id, 'updateMs', a.updateMs, lim.updateMs, true);
    check(kind, id, 'frameMs', a.frameMs, lim.frameMs, true);
    check(kind, id, 'calls', a.calls, lim.calls);
    check(kind, id, 'tris', a.tris, lim.tris);
  }
}

console.log(`שער ביצועים — ${Q}, ${TODS.length > 1 ? 'יום ולילה' : 'יום'}, ${STOPS.length} תחנות × ${STEPS} צעדים · כיול ${num(calibMs)} מ"ש (מקדם ${num(k)})`);
for (const run of runs) {
  console.log(`\n— ${run.tod}:00 · תוכניות שיידר ${run.programs}${run.pageErrors.length ? ' · שגיאות: ' + run.pageErrors.join(' | ') : ''}`);
  for (const s of run.stops) {
    if (s.missing) { console.log(`  ${s.id}: לא נמצא`); continue; }
    const cpu = Object.entries(s.sys).reduce((x, [id, v]) => x + (v.u || 0) * spf + (id === 'render' ? 0 : (v.f || 0)), 0);
    console.log(`  ${s.id.padEnd(24)} קריאות ${s.callsMax} (ממוצע ${s.callsAvg}) · משולשים ${Math.round(s.trisMax / 1000)}k (ממוצע ${Math.round(s.trisAvg / 1000)}k) · CPU ${num(cpu)} מ"ש/פריים · הקצאות ${num(s.allocKBPerStep, 1)} ק"ב/צעד`);
    if (s.tops) console.log('     ', s.tops.join(', '));
  }
}
console.log('\nמערכת        update/צעד  frame/פריים  קריאות  משולשים');
for (const [id, a] of Object.entries(agg.sys).sort((x, y) => y[1].calls - x[1].calls)) {
  console.log(`${id.padEnd(14)}${String(num(a.updateMs, 3)).padStart(9)}${String(num(a.frameMs, 3)).padStart(12)}${String(a.calls).padStart(9)}${String(Math.round(a.tris / 1000) + 'k').padStart(10)}`);
}
console.log(`סה"כ (הגרוע במסלול): קריאות ${agg.calls} · משולשים ${Math.round(agg.tris / 1000)}k · תוכניות ${agg.programs} · CPU ${num(agg.cpuMs)} מ"ש/פריים · הקצאות ${num(agg.allocKBPerStep, 1)} ק"ב/צעד`);
if (m01) {
  const w = m01.points.reduce((a, p) => (p.calls > a.calls ? p : a), m01.points[0]);
  console.log(`\nm01 (טרמינל ברגל → המוסך, ${m01.route} מ', 1280×720 dpr 1.5, קנבס ${m01.canvas.w}×${m01.canvas.h}): קריאות — הגרוע ${m01Agg.calls} (${w.at}, ${w.d} מ'), ממוצע ${m01Agg.avgCalls} · משולשים ${Math.round(m01Agg.tris / 1000)}k${m01.errors.length ? ' · שגיאות: ' + m01.errors.join(' | ') : ''}`);
}
const T = (BUDGET.target && BUDGET.target.total) || {};
console.log(`היעד (45 fps ב-HD 620): קריאות ≤${T.calls} · משולשים ≤${Math.round((T.tris || 0) / 1000)}k · תוכניות ≤${T.programs} · CPU ≤${T.cpuMs} מ"ש · הקצאות ≤${T.allocKBPerStep} ק"ב/צעד`);
if (misses.length) console.log(`\nעדיין מעל היעד (${misses.length}):\n  ` + misses.join('\n  '));
if (fails.length) console.log(`\n✗ חריגה מהתקרה (limit) — ${fails.length}:\n  ` + fails.join('\n  '));
else console.log('\n✓ בתוך התקרה (limit)');
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ calibMs, k, agg, runs, m01, m01Agg, fails, misses }, null, 1));
const bad = fails.length || (STRICT && misses.length) || runs.some((r) => r.pageErrors.length) || (m01 && m01.errors.length);
process.exit(bad ? 1 : 0);
