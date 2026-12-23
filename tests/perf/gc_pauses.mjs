#!/usr/bin/env node
// עצירות איסוף הזבל (GC) בחוט הראשי, עם מעבד מואט (CDP Emulation.setCPUThrottlingRate).
// node tests/perf/gc_pauses.mjs [--q low] [--seg drive,mall,police] [--sec 60] [--rate 4] [--limit 30] [--json out.json] [--raw] [--draw]
//   ברירת מחדל: קריאות הציור של WebGL (draw*) מבוטלות בזמן המדידה — כל ה-JS של three.js והמשחק רץ ומקצה כרגיל, רק
//   הרסטור ב-SwiftShader נחסך (אחרת 60 שנ' משחק עם x4 = כ-10 דקות). ‏--draw — עם ציור אמיתי.
//   ‏TC3D_DIST — בנייה אחרת. ‏--sec — שניות משחק של קטע drive (45 פריימים לשנייה, כמו cpu_drive).
//   ‏--seg: drive (נסיעה בין מקומות), mall (כניסה לקניון), police (מרדף ~25 שנ'), terminal.
// יוצא ב-1 אם יש איסוף מעל ‎--limit מ"ש.
// מה נמדד: אירועי Tracing של V8 בחוט הראשי בלבד; אירוע GC שמקונן בתוך אירוע GC לא נספר שוב.
// ‏gc() ידני (לפני ואחרי הנסיעה, לגודל הערימה החיה) נעשה מחוץ להקלטה ולא נספר.
// הפריימים מופרדים ב-MessageChannel, כדי שמשימות הסימון ההדרגתי של V8 ירוצו ביניהם כמו בלולאת המשחק.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const Q = arg('--q', 'low'), SEC = Number(arg('--sec', 60)), RATE = Number(arg('--rate', 4)), LIMIT = Number(arg('--limit', 30));
const SEGS = arg('--seg', 'drive').split(',');
const FORCE = Number(arg('--force', 0));
const jsonOut = arg('--json', null), DRAW = argv.includes('--draw');
const DIST = process.env.TC3D_DIST || path.join(ROOT, 'dist');

const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const page = await browser.newPage({ viewport: { width: 160, height: 90 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(() => {
  for (const P of [globalThis.WebGL2RenderingContext?.prototype, globalThis.WebGLRenderingContext?.prototype]) {
    if (!P) continue;
    for (const k of Object.getOwnPropertyNames(P).filter((n) => /^(multiD|d)raw(Arrays|Elements|RangeElements)/.test(n))) {
      const f = P[k]; P[k] = function (...a) { if (!globalThis.__noDraw) return f.apply(this, a); };
    }
    const ge = P.getExtension;
    P.getExtension = function (name) {
      const x = ge.call(this, name);
      if (name === 'WEBGL_multi_draw' && x && !x.__wrapped) {
        const pr = Object.getPrototypeOf(x);
        for (const k of Object.getOwnPropertyNames(pr).filter((n) => n.startsWith('multiDraw'))) { const f = pr[k]; pr[k] = function (...a) { if (!globalThis.__noDraw) return f.apply(this, a); }; }
        x.__wrapped = true;
      }
      return x;
    };
  }
});
const tLoad = Date.now();
await page.goto(server.url + `?test&realidle&nosave&nomenu&rq=${Q}&tod=12&seed=3`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const loadSec = (Date.now() - tLoad) / 1000;

await page.evaluate(() => {
  const T = window.__TC3D; const A = (id) => T.api(id);
  let acc = 0;
  const ch = new MessageChannel(); let wake = null; ch.port1.onmessage = () => wake();
  const yieldTask = () => new Promise((r) => { wake = r; ch.port2.postMessage(0); });
  const S = window.__GCP = {
    T, A, steps: 0, frames: 0, track: [],
    async frame() {
      acc += 60 / 45; const k = Math.floor(acc); acc -= k; // ‏45 fps: צעד או שניים לפריים
      T.stepOnly(k); S.steps += k; S.frames++; S.track.push(performance.now(), S.steps);
      await yieldTask();
    },
    async run(n, each) { for (let i = 0; i < n; i++) { if (each && each(i) === false) break; await S.frame(); } },
    async until(max, cond) { for (let i = 0; i < max; i++) { if (cond()) return true; await new Promise((r) => setTimeout(r, 0)); await S.frame(); } return cond(); },
    calm() { try { const PO = A('police'); PO.clear('perf'); PO.setWanted(0, 'perf'); } catch (e) { /* */ } T.input.clear(); },
  };
});

// קטעים (כמו ב-cpu_drive). כל אחד: prep — הגעה למקום (לא נמדד), body — הנמדד
const SEG = {
  drive: async (SEC) => {
    const S = window.__GCP, T = S.T, A = S.A, P = A('player'), V = A('vehicles'), C = A('city'), W = A('world');
    const STOPS = ['garage_turbo', 'old_town_market', 'city_square', 'mall', 'hospital', 'gas_station_3', 'airport_terminal', 'port_gate', 'port_containers', 'promenade', 'marina', 'island_bridge', 'hills_lookout'];
    const pts = [];
    for (let i = 0; i + 1 < STOPS.length; i++) {
      const a = W.poi(STOPS[i]), b = W.poi(STOPS[i + 1]); if (!a || !b) continue;
      for (const p of C.route({ x: a.x, z: a.z }, { x: b.x, z: b.z }) || []) pts.push(p);
    }
    if (P.mode() !== 'drive') { const vid = V.nearest(P.position().x, P.position().z, 60); if (vid) { P.enter(vid); T.step(30); } }
    const vid = P.vehicle();
    let i = 0; const SPD = 25 / 60;
    const n0 = C.nearestRoad(pts[0][0], pts[0][1], 200) || { x: pts[0][0], z: pts[0][1] };
    V.teleport(vid, { x: n0.x, z: n0.z, heading: 0 }); T.step(60);
    return async () => {
      await S.run(Math.round(SEC * 45), () => {
        let rem = SPD * (60 / 45), x = pts[i][0], z = pts[i][1];
        while (rem > 0 && i + 1 < pts.length) {
          const nx = pts[i + 1][0], nz = pts[i + 1][1]; const d = Math.hypot(nx - x, nz - z);
          if (d <= rem) { rem -= d; i++; x = nx; z = nz; } else { x += (nx - x) * rem / d; z += (nz - z) * rem / d; pts[i] = [x, z]; rem = 0; }
        }
        if (i + 1 >= pts.length) return false;
        V.teleport(vid, { x, z, heading: Math.atan2(pts[i + 1][0] - x, -(pts[i + 1][1] - z)) });
      });
    };
  },
  mall: async () => {
    const S = window.__GCP, T = S.T, A = S.A, P = A('player'); S.calm();
    const m = A('city').mall(); const d = m.door();
    if (P.mode() === 'drive') { P.exit(); T.step(40); }
    P.teleport(d.x + 3, d.z + 3, 0); T.step(30);
    return async () => {
      m.enter(); const ok = await S.until(400, () => m.inside());
      await S.run(450, (k) => { if (k === 20) T.input.hold('up'); if (k === 150) T.input.release('up'); });
      T.input.clear(); m.exit(); await S.until(300, () => !m.inside() && P.controlEnabled()); await S.run(90);
      return { ok };
    };
  },
  terminal: async () => {
    const S = window.__GCP, T = S.T, A = S.A, P = A('player'); S.calm();
    const tm = A('city').terminal(); const d = tm.door();
    if (P.mode() === 'drive') { P.exit(); T.step(40); }
    P.teleport(d.x + 3, d.z + 3, 0); T.step(60);
    return async () => {
      tm.enter(); const ok = await S.until(400, () => tm.inside());
      await S.run(450, (k) => { if (k === 20) T.input.hold('up'); if (k === 150) T.input.release('up'); });
      T.input.clear(); tm.exit(); await S.until(300, () => tm.state() === 'out' && P.controlEnabled()); await S.run(90);
      return { ok };
    };
  },
  police: async () => {
    const S = window.__GCP, T = S.T, A = S.A, P = A('player'), V = A('vehicles'), C = A('city'), W = A('world'), PO = A('police');
    if (P.mode() !== 'drive') { const me = P.position(); const vid = V.nearest(me.x, me.z, 80); if (vid) { const v = V.get(vid); P.teleport(v.x + 1.2, v.z, v.heading); T.step(1); P.enter(vid); } }
    const p = W.poi('city_square'); const n = C.nearestRoad(p.x, p.z, 300);
    if (P.vehicle()) V.teleport(P.vehicle(), { x: n.x, z: n.z, heading: n.heading || 0 });
    T.step(60);
    return async () => {
      PO.setWanted(3, 'mission');
      T.input.hold('up');
      await S.run(45 * 25, (k) => { if (k % 300 === 150) T.input.hold('left'); if (k % 300 === 175) T.input.release('left'); });
      T.input.clear();
      PO.clear('test'); await S.run(90);
      return {};
    };
  },
};

const cdp = await page.context().newCDPSession(page);
// חימום: צעדים אמיתיים בפריימים (אופטימיזציה של V8, טעינות ראשונות) לפני ההאטה
await page.evaluate(async () => { const S = window.__GCP, T = S.T; T.input.hold('up'); await S.run(240); T.input.clear(); });
await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
// כיול (לוודא שההאטה פועלת, גם על האיסוף עצמו): לולאה קבועה ו-gc() מלא, ‏x1 מול xRATE, חציון של 3. לא נספר בתוצאות.
const median = async (fn) => { const v = []; for (let i = 0; i < 3; i++) v.push(await page.evaluate(fn)); return v.sort((a, b) => a - b)[1]; };
const spinFn = () => { const t = performance.now(); let x = 0; for (let i = 0; i < 3e7; i++) x += i & 7; window.__spin = x; return performance.now() - t; };
const gcFn = () => { const t = performance.now(); gc(); return performance.now() - t; };
await page.evaluate(spinFn); await page.evaluate(gcFn);
const calib = {};
for (const [k, rate] of [['full', 1], ['slow', RATE]]) {
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  calib[k] = { spin: await median(spinFn), gc: await median(gcFn) };
}
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

const GC_RE = /^(MinorGC|MajorGC|V8\.GC|BlinkGC|CppGC)/;
const NOISE = /EXTERNAL_(PROLOGUE|EPILOGUE)/;
let raw = [];
cdp.on('Tracing.dataCollected', ({ value }) => { for (const e of value) if (e.name === 'TimeStamp' || (GC_RE.test(e.name) && !NOISE.test(e.name))) raw.push(e); });

const results = {};
for (const seg of SEGS) {
  if (!SEG[seg]) { console.log('קטע לא מוכר: ' + seg); continue; }
  // ‏--force <מ"ב> — זבל נוסף לכל פריים, ששורד עד הערימה הישנה: הרבה איסופים גדולים בריצה קצרה (סטטיסטיקה על משך האיסוף,
  // שתלוי בערימה החיה של המשחק). בלי זה יש איסוף גדול אחד או שניים בדקה, והמספר קופץ בין ריצות
  if (FORCE) await page.evaluate((mb) => {
    const S = window.__GCP, f = S.frame, ring = new Array(24).fill(null); let k = 0;
    S.frame = async function (...a) { const o = new Array(Math.round(mb * 131072 / 16)); for (let i = 0; i < o.length; i++) o[i] = [i, i]; ring[k++ % ring.length] = o; return f.apply(this, a); };
  }, FORCE);
  await page.evaluate(`(async () => { window.__body = await (${SEG[seg].toString()})(${SEC}); window.__noDraw = ${!DRAW}; gc(); gc(); window.__GCP.steps = 0; window.__GCP.frames = 0; window.__GCP.track = []; })()`);
  const live0 = await cdp.send('Runtime.getHeapUsage');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
  raw = [];
  const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { recordMode: 'recordAsMuchAsPossible', includedCategories: ['v8', 'devtools.timeline', 'disabled-by-default-v8.gc'], excludedCategories: ['*'] } });
  const t0 = Date.now();
  const info = await page.evaluate(async () => {
    console.timeStamp('gcp-start');
    const a = performance.now();
    const extra = await window.__body();
    console.timeStamp('gcp-end');
    const t = window.__GCP.track, track = []; for (let i = 0; i < t.length; i += 2) track.push([(t[i] - a) / 1000, t[i + 1]]);
    return { wall: (performance.now() - a) / 1000, steps: window.__GCP.steps, frames: window.__GCP.frames, track, extra };
  });
  await cdp.send('Tracing.end'); await done;
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.evaluate(() => { gc(); gc(); window.__noDraw = false; });
  const live1 = await cdp.send('Runtime.getHeapUsage');
  results[seg] = { ...analyze(raw, info), live0, live1, ...info, sec: (Date.now() - t0) / 1000 };
}
await browser.close(); await server.close();

function analyze(ev, info) {
  const mark = ev.find((e) => e.name === 'TimeStamp' && e.args?.data?.message === 'gcp-start');
  if (!mark) throw new Error('לא נמצא סימן ההתחלה בהקלטה');
  const main = ev.filter((e) => e.pid === mark.pid && e.tid === mark.tid && e.name !== 'TimeStamp').sort((a, b) => a.ts - b.ts);
  // B/E → מרווחים
  const iv = [], stack = new Map();
  for (const e of main) {
    if (e.ph === 'X') iv.push({ name: e.name, ts: e.ts, end: e.ts + (e.dur || 0), args: e.args || {} });
    else if (e.ph === 'B') { if (!stack.has(e.name)) stack.set(e.name, []); stack.get(e.name).push(e); } else if (e.ph === 'E') {
      const b = stack.get(e.name)?.pop(); if (b) iv.push({ name: e.name, ts: b.ts, end: e.ts, args: { ...b.args, ...e.args } });
    }
  }
  iv.sort((a, b) => a.ts - b.ts || b.end - a.end);
  const top = [];
  for (const x of iv) {
    const t = top[top.length - 1];
    if (t && x.ts < t.end) { t.inner.push(x); t.end = Math.max(t.end, x.end); } else top.push({ ...x, inner: [] });
  }
  const pauses = top.map((t) => {
    const all = [t, ...t.inner];
    const has = (re) => all.find((x) => re.test(x.name));
    const major = has(/^MajorGC$/), minor = has(/^MinorGC$/);
    const kind = major ? 'MajorGC' : minor ? 'MinorGC' : has(/INCREMENTAL|Incremental/i) ? 'סימון הדרגתי' : t.name;
    const g = major || minor;
    let reason = '';
    for (const x of all) { const r = x.args.type || x.args.reason || x.args['gc reason'] || x.args.gcReason; if (r) { reason = String(r); break; } }
    return {
      kind, name: t.name, ms: (t.end - t.ts) / 1000, at: (t.ts - mark.ts) / 1e6, reason,
      before: g?.args.usedHeapSizeBefore ?? null, after: g?.args.usedHeapSizeAfter ?? null,
      inner: [...new Set(t.inner.map((x) => x.name))].slice(0, 12),
      // פירוט העצירה: זמן מצטבר לכל שלב פנימי (מקוננים — לא לסכום)
      parts: (t.end - t.ts) > 15000 ? Object.entries(t.inner.reduce((a, x) => { a[x.name] = (a[x.name] || 0) + (x.end - x.ts) / 1000; return a; }, {})).filter((x) => x[1] >= 1).sort((a, b) => b[1] - a[1]).slice(0, 16).map(([k, v]) => [k, Math.round(v * 10) / 10]) : undefined,
    };
  }).filter((p) => p.at >= 0 && p.at <= info.wall + 1);
  return { pauses };
}

const r1 = (x) => Math.round(x * 10) / 10;
const pct = (a, p) => (a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : 0);
const MB = (b) => r1(b / 1048576);
console.log(`GC — ${Q}, ${DRAW ? 'עם ציור' : 'בלי רסטור'}, האטה x${RATE}, טעינה ${loadSec.toFixed(0)} שנ'`);
console.log(`כיול (x1 → x${RATE}, מ"ש): לולאה ${calib.full.spin.toFixed(0)} → ${calib.slow.spin.toFixed(0)} (x${r1(calib.slow.spin / calib.full.spin)}) · gc() מלא (לא נספר) ${calib.full.gc.toFixed(0)} → ${calib.slow.gc.toFixed(0)} (x${r1(calib.slow.gc / calib.full.gc)})`);
let over = 0;
for (const [seg, r] of Object.entries(results)) {
  const gameSec = r.steps / 60;
  // הקצאה: כמה גדלה הערימה בין איסוף לאיסוף (מהאיסוף הראשון עד האחרון), חלקי הצעדים שביניהם
  const sized = r.pauses.filter((p) => p.before != null && p.after != null);
  const stepAt = (t) => { let k = 0; for (const [at, st] of r.track) { if (at > t) break; k = st; } return k; };
  let alloc = 0; for (let i = 1; i < sized.length; i++) alloc += Math.max(0, sized[i].before - sized[i - 1].after);
  const nSteps = sized.length > 1 ? stepAt(sized[sized.length - 1].at) - stepAt(sized[0].at) : 0;
  r.kbPerStep = nSteps ? r1(alloc / nSteps / 1024) : null;
  // מגמה: שיפוע (ריבועים פחותים) של הערימה אחרי איסוף מול צעדי משחק
  const after = sized.map((p) => [stepAt(p.at) / 3600, p.after]);
  let slope = 0;
  if (after.length > 2) {
    const n = after.length, mx = after.reduce((a, v) => a + v[0], 0) / n, my = after.reduce((a, v) => a + v[1], 0) / n;
    const den = after.reduce((a, v) => a + (v[0] - mx) ** 2, 0);
    slope = after.reduce((a, v) => a + (v[0] - mx) * (v[1] - my), 0) / den;
  }
  r.slopeMBperMin = r1(slope / 1048576);
  console.log(`\n== ${seg}: ${r.frames} פריימים, ${r.steps} צעדים (${r1(gameSec)} שנ' משחק, ${r1(r.wall)} שנ' שעון) ${r.extra ? JSON.stringify(r.extra) : ''}`);
  const hu = (h) => `ערימת V8 ${MB(h.usedSize)} + מאגרים ${MB(h.backingStorageSize || 0)} מ"ב`;
  console.log(`ק"ב לצעד ${r.kbPerStep ?? '—'} · חי אחרי gc: לפני ${hu(r.live0)}; אחרי ${hu(r.live1)}`);
  console.log(`מגמת הערימה אחרי איסוף: ${r.slopeMBperMin} מ"ב לדקת משחק (${after.length} נקודות${after.length ? `, ${MB(Math.min(...after.map((v) => v[1])))}–${MB(Math.max(...after.map((v) => v[1])))}` : ''})`);
  console.log('סוג            כמות  לדקת-משחק  סה"כ-מ"ש   p50    p95   מרבי  מעל ' + LIMIT);
  const kinds = [...new Set(r.pauses.map((p) => p.kind))].sort();
  r.table = {};
  for (const k of [...kinds, 'סה"כ']) {
    const ms = r.pauses.filter((p) => k === 'סה"כ' || p.kind === k).map((p) => p.ms).sort((a, b) => a - b);
    const row = { n: ms.length, perMin: r1(ms.length / gameSec * 60), sum: r1(ms.reduce((a, b) => a + b, 0)), p50: r1(pct(ms, 0.5)), p95: r1(pct(ms, 0.95)), max: r1(ms[ms.length - 1] || 0), over: ms.filter((x) => x > LIMIT).length };
    r.table[k] = row;
    console.log(`${k.padEnd(14)} ${String(row.n).padStart(4)} ${String(row.perMin).padStart(10)} ${String(row.sum).padStart(9)} ${String(row.p50).padStart(6)} ${String(row.p95).padStart(6)} ${String(row.max).padStart(6)} ${String(row.over).padStart(6)}`);
  }
  over += r.table['סה"כ'].over;
  console.log('הארוכים ביותר:');
  for (const p of [...r.pauses].sort((a, b) => b.ms - a.ms).slice(0, 8)) console.log(`  ${r1(p.ms)} מ"ש ${p.kind}${p.reason ? ` [${p.reason}]` : ''}${p.before != null ? ` ${MB(p.before)}→${MB(p.after)} מ"ב` : ''} @${r1(p.at)}ש' (${p.name})`);
  // ‏--detail — ממה מורכבות העצירות הארוכות
  if (argv.includes('--detail')) for (const p of [...r.pauses].filter((x) => x.parts && x.kind === 'MajorGC').sort((a, b) => b.ms - a.ms).slice(0, 3)) console.log(`  פירוט ${r1(p.ms)} מ"ש: ${p.parts.map(([k, v]) => `${k.replace('V8.GC', '')} ${v}`).join(' · ')}`);
  const reasons = {};
  for (const p of r.pauses) { const k = `${p.kind} ${p.reason || '—'}`; reasons[k] = (reasons[k] || 0) + 1; }
  console.log('סיבות: ' + Object.entries(reasons).map(([k, v]) => `${k} ×${v}`).join(' · '));
  if (argv.includes('--raw')) console.log('שמות אירועים:', [...new Set(r.pauses.flatMap((p) => [p.name, ...p.inner]))].join(', '));
}
if (errs.length) console.log('שגיאות בעמוד:', errs.slice(0, 5).join(' | '));
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ Q, DRAW, RATE, LIMIT, loadSec, calib, results }, null, 1));
console.log(over ? `\nנכשל: ${over} איסופים מעל ${LIMIT} מ"ש` : `\nעבר: אין איסוף מעל ${LIMIT} מ"ש`);
process.exit(over ? 1 : 0);
