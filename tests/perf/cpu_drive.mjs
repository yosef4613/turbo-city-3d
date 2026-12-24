#!/usr/bin/env node
// כלי הגמגומים של ה-CPU (r3-perf-cpu, מכונה 41): נסיעה ארוכה בעיר ומעברים — ולכל פריים כבד: מי ולמה.
// node tests/perf/cpu_drive.mjs [--q high] [--seg drive,mall,terminal,home,garage,jobs,police,cable,quality] [--sec 60]
//                                [--json out.json] [--prof] [--th 12]
// ‏?test&realidle — צעדים ידניים בקצב 45 fps (1 או 2 צעדי סימולציה לפריים, כמו הלולאה האמיתית), העבודה הדחויה רצה
// בתקציב כמו במשחק (לא מתרוקנת בכל צעד), וההתייצבות שאחרי הטעינה מלאה.
// לכל פריים: לפני ואחרי — gl.finish() מחוץ למדידה (ה-GPU בתוכנה מתרוקן, כך שקריאות GL לא מחכות לפריים הקודם);
// cpu = כל הפריים פחות ה-frame של render (צעדים + עבודה דחויה + איסופי זבל שקרו בתוכם); render = ה-frame של render
// (ב-SwiftShader ב-high הוא נחסם בתוך קריאות GL, אז הוא נמדד בנפרד; קומפילציות/העלאות — לפי מספר התוכניות/הטקסטורות). הגורם לפריים כבד: המערכות הכבדות, קומפילציות
// (תוכניות חדשות), גאומטריות/טקסטורות חדשות (העלאות ל-GPU), ואיסוף זבל (ירידה בערימה).
// ‏--prof — גם פרופיל CDP לכל פריים כבד (הפונקציות הכבדות + קובץ המקור). צריך בנייה בלי כיווץ:
//   npx vite build --minify false --outDir <dir> ואז TC3D_DIST=<dir>. ‏TC3D_DIST — בנייה אחרת.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const Q = arg('--q', 'high'), SEC = Number(arg('--sec', 60)), TH = Number(arg('--th', 12)), PROF = argv.includes('--prof');
const SEGS = arg('--seg', 'drive,mall,terminal,home,garage,jobs,police,cable,quality').split(',');
const jsonOut = arg('--json', null);
const rawOut = arg('--raw', null);
const WALL = argv.includes('--wall'); // ‏--wall — פריים כבד לפי כל הפריים, כולל ה-frame של render (עם ‎--nodraw)
const DIST = process.env.TC3D_DIST || path.join(ROOT, 'dist');

const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
const tLoad = Date.now();
// ‏--nodraw — קריאות הציור מבוטלות (כמו ב-blackbox.mjs): כל ה-JS כולל הגשת הציור נמדד (עמודת הזמן הכולל), בלי זמן ה-GPU בתוכנה
const NODRAW = process.argv.includes('--nodraw');
if (NODRAW) await page.addInitScript(() => { const P = WebGL2RenderingContext.prototype; for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) P[k] = function () {}; const ge = P.getExtension; P.getExtension = function (n) { const e = ge.call(this, n); if (e && n === 'WEBGL_multi_draw' && !e.__off) { e.__off = 1; for (const k of ['multiDrawArraysWEBGL', 'multiDrawElementsWEBGL', 'multiDrawArraysInstancedWEBGL', 'multiDrawElementsInstancedWEBGL']) e[k] = function () {}; } return e; }; });
await page.goto(server.url + `?test&realidle&nosave&nomenu&rq=${Q}&tod=12&seed=3`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const perFrame = arg('--perframe', null); // ‏--perframe קובץ — מ"ש לכל מערכת בכל פריים (מי מאחורי ה-p99: tests/review/p99_who.mjs)
if (perFrame) await page.evaluate(() => { window.__CDPF = 1; });
const loadSec = (Date.now() - tLoad) / 1000;

// מיפוי שורות → קובץ מקור (בבנייה בלי כיווץ יש הערות "// src/...")
const marks = new Map();
if (PROF) for (const f of fs.readdirSync(path.join(DIST, 'assets')).filter((x) => x.endsWith('.js'))) {
  const m = []; fs.readFileSync(path.join(DIST, 'assets', f), 'utf8').split('\n').forEach((l, i) => { const r = /^\/\/ (src\/\S+)/.exec(l); if (r) m.push([i + 1, r[1]]); }); marks.set(f, m);
}
const srcOf = (url, line) => { const f = (url || '').split('/').pop(); const m = marks.get(f); if (!m || !m.length) return f || '(native)'; let s = f; for (const [i, p] of m) { if (i <= line) s = p; else break; } return s.replace(/^src\/systems\//, ''); };
const cdp = PROF ? await page.context().newCDPSession(page) : null;
if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: Number(arg('--us', 500)) }); }

// כלי עזר בתוך העמוד
await page.evaluate(({ TH, WALL }) => {
  const T = window.__TC3D; const A = (id) => T.api(id); const PF = window.__CDPF ? [] : null;
  const R = A('render'); const info = R.renderer().info; const gl = R.renderer().getContext();
  const mem = () => (performance.memory ? performance.memory.usedJSHeapSize : 0);
  let acc = 0;
  const S = window.__CD = {
    frames: [], heavy: [], sys: {}, TH, WALL, PF, gpuMs: 0,
    last: { pg: info.programs.length, g: info.memory.geometries, tx: info.memory.textures, h: mem() },
    // פריים אחד: 1 או 2 צעדים (45 fps), ומדידה
    frame(label, k) {
      if (k == null) { acc += 60 / 45; k = Math.floor(acc); acc -= k; }
      gl.finish(); // ה-GPU בתוכנה מתרוקן מחוץ למדידה — קריאות GL בפריים לא מחכות לפריים הקודם
      T.takeTiming();
      const t0 = performance.now();
      T.stepOnly(k);
      const wall = performance.now() - t0;
      const tf = performance.now(); gl.finish(); S.gpuMs += performance.now() - tf;
      const tm = T.takeTiming();
      let u = 0, fr = 0, rf = 0;
      for (const s in tm) { u += tm[s].u; if (s === 'render') rf = tm[s].f; else fr += tm[s].f; }
      // מ"ש לכל מערכת (update+frame), מצטבר
      for (const s in tm) S.sys[s] = (S.sys[s] || 0) + tm[s].u + tm[s].f;
      if (S.PF) { const o = { w: +wall.toFixed(2) }; for (const s in tm) { const x = tm[s].u + tm[s].f; if (x > 0.15) o[s] = +x.toFixed(2); } o.idle = +(wall - u - fr - rf).toFixed(2); const mk = T.takeMarks(); if ((o.city || 0) > 2.7) o.marks = Object.entries(mk).filter((e) => e[1] > 0.3).map((e) => e[0] + " " + e[1].toFixed(1)).join(", "); const I = T.idle(); if (I && I.frameMs > 1) o.job = [I.frameKey, +I.frameMs.toFixed(1)]; S.PF.push(o); }
      const L = S.last;
      const pg = info.programs.length, g = info.memory.geometries, tx = info.memory.textures, h = mem();
      const gc = h < L.h - 256 * 1024 ? Math.round((L.h - h) / 1048576 * 10) / 10 : 0;
      const cpu = wall - rf; // בלי ה-frame של render: ב-SwiftShader ב-high הוא נחסם בקריאות GL (התור של ה-GPU מתמלא בתוך הפריים)
      const rec = { l: label, t0, wall: +wall.toFixed(2), cpu: +cpu.toFixed(2), rf: +rf.toFixed(2), u: +u.toFixed(2), fr: +fr.toFixed(2), pg: pg - L.pg, g: g - L.g, tx: tx - L.tx, gc };
      S.frames.push([label, rec.cpu, rec.rf, rec.wall, rec.pg, rec.g, rec.tx, gc]);
      if ((S.WALL ? wall : cpu) > S.TH || pg > L.pg || (tx > L.tx && rf > S.TH)) {
        rec.f = S.frames.length - 1;
        rec.top = Object.entries(tm).map(([s, v]) => [s, s === 'render' && !S.WALL ? v.u : v.u + v.f]).filter((x) => x[1] > 0.5).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([s, v]) => `${s} ${v.toFixed(1)}`).join(', ');
        rec.idle = +(cpu - u - fr).toFixed(1);
        S.heavy.push(rec);
      }
      L.pg = pg; L.g = g; L.tx = tx; L.h = h;
      return rec;
    },
    run(label, n, each) { for (let i = 0; i < n; i++) { if (each && each(i) === false) break; S.frame(label); } },
    until(label, max, cond) { for (let i = 0; i < max; i++) { if (cond()) return true; S.frame(label); } return cond(); },
    // כמו until, אבל נותן ללולאת האירועים לרוץ בין הפריימים (כניסות לפנים — async עם setTimeout)
    // עבודה שרצה בין הפריימים (בנייה בתוך async — הדפדפן קפוא גם אז) נרשמת כ"פריים" נפרד עם התווית ‎:async
    async untilA(label, max, cond) {
      for (let i = 0; i < max; i++) {
        if (cond()) return true;
        const t0 = performance.now(); await new Promise((r) => setTimeout(r, 0)); const gap = performance.now() - t0;
        if (gap > S.TH) { S.frames.push([label + ':async', gap, 0, gap, 0, 0, 0, 0]); S.heavy.push({ l: label + ':async', t0, wall: gap, cpu: +gap.toFixed(1), rf: 0, f: S.frames.length - 1, top: 'בין פריימים (async)', idle: 0, pg: 0, g: 0, tx: 0, gc: 0 }); }
        S.frame(label);
      }
      return cond();
    },
    calm() { try { const PO = A('police'); PO.clear('perf'); PO.setWanted(0, 'perf'); } catch (e) { /* */ } T.input.clear(); },
    T, A,
  };
  T.timing(true);
}, { TH, WALL });

// קטע = פונקציה בעמוד (מחרוזת). כל קטע משתמש ב-__CD.run / frame / until
const SEG = {
  // נסיעה ארוכה במסלולי הכבישים בין המקומות — הרכב נע לאורך המסלול ב-~25 מ'/שנ' (העולם נטען כמו בנסיעה אמיתית)
  drive: (SEC) => {
    const S = window.__CD, T = S.T, A = S.A, P = A('player'), V = A('vehicles'), C = A('city'), W = A('world');
    const STOPS = ['garage_turbo', 'old_town_market', 'city_square', 'mall', 'hospital', 'gas_station_3', 'airport_terminal', 'port_gate', 'port_containers', 'promenade', 'marina', 'island_bridge', 'hills_lookout'];
    const pts = [];
    for (let i = 0; i + 1 < STOPS.length; i++) {
      const a = W.poi(STOPS[i]), b = W.poi(STOPS[i + 1]); if (!a || !b) continue;
      const r = C.route({ x: a.x, z: a.z }, { x: b.x, z: b.z }) || [];
      for (const p of r) pts.push(p);
    }
    if (P.mode() !== 'drive') { const vid = V.nearest(P.position().x, P.position().z, 60); if (vid) { P.enter(vid); T.step(30); } }
    const vid = P.vehicle();
    // הקפיצות מאפסות את מהירות הרכב; בלי זה המשחק חושב שהשחקן עומד (טוען פנים בנסיעה)
    if (!P.__spd) { const posOf = P.position.bind(P); P.__spd = 1; P.position = (...x) => { const o = posOf(...x); if (o && P.mode() === 'drive') { o.speed = 25; o.kmh = 90; } return o; }; }
    // הצעד לאורך הפוליליין
    let i = 0, f = 0; const SPD = 25 / 60;
    const n0 = C.nearestRoad(pts[0][0], pts[0][1], 200) || { x: pts[0][0], z: pts[0][1] };
    V.teleport(vid, { x: n0.x, z: n0.z, heading: 0 }); T.step(60);
    const N = Math.round(SEC * 45);
    S.run('drive', N, () => {
      let rem = SPD * (60 / 45);
      let x = pts[i][0], z = pts[i][1];
      while (rem > 0 && i + 1 < pts.length) {
        const nx = pts[i + 1][0], nz = pts[i + 1][1]; const d = Math.hypot(nx - x, nz - z);
        if (d <= rem) { rem -= d; i++; x = nx; z = nz; } else { x += (nx - x) * rem / d; z += (nz - z) * rem / d; pts[i] = [x, z]; rem = 0; }
      }
      if (i + 1 >= pts.length) return false;
      const h = Math.atan2(pts[i + 1][0] - x, -(pts[i + 1][1] - z));
      V.teleport(vid, { x, z, heading: h });
      f++;
    });
    return { frames: f, pts: pts.length, done: i + 1 >= pts.length };
  },
  mall: async () => {
    const S = window.__CD, T = S.T, A = S.A, P = A('player'); S.calm();
    const m = A('city').mall(); const d = m.door();
    if (P.mode() === 'drive') { P.exit(); S.run('mall:exitcar', 40); }
    P.teleport(d.x + 3, d.z + 3, 0); S.run('mall:walk', 30);
    m.enter(); const ok = await S.untilA('mall:enter', 400, () => m.inside());
    S.run('mall:inside', 200, (k) => { if (k === 20) T.input.hold('up'); if (k === 150) T.input.release('up'); });
    T.input.clear(); m.exit(); await S.untilA('mall:exit', 300, () => !m.inside() && P.controlEnabled()); S.run('mall:out', 90);
    return { ok };
  },
  terminal: async () => {
    const S = window.__CD, T = S.T, A = S.A, P = A('player'); S.calm();
    const tm = A('city').terminal(); const d = tm.door();
    if (P.mode() === 'drive') { P.exit(); S.run('term:exitcar', 40); }
    P.teleport(d.x + 3, d.z + 3, 0); S.run('term:walk', 60);
    tm.enter(); const ok = await S.untilA('term:enter', 400, () => tm.inside());
    S.run('term:inside', 200, (k) => { if (k === 20) T.input.hold('up'); if (k === 150) T.input.release('up'); });
    T.input.clear(); tm.exit(); await S.untilA('term:exit', 300, () => tm.state() === 'out' && P.controlEnabled()); S.run('term:out', 90);
    return { ok };
  },
  home: async () => {
    const S = window.__CD, T = S.T, A = S.A, P = A('player'), Hm = A('home'); S.calm();
    const d = Hm.info().door;
    if (P.mode() === 'drive') { P.exit(); S.run('home:exitcar', 40); }
    P.teleport(d.x, d.z, 0); S.run('home:walk', 60);
    T.input.tap('action'); const ok = await S.untilA('home:enter', 300, () => Hm.inside());
    S.run('home:inside', 150);
    Hm.exit(); await S.untilA('home:exit', 300, () => !Hm.inside() && P.controlEnabled()); S.run('home:out', 90);
    return { ok };
  },
  garage: async () => {
    const S = window.__CD, A = S.A; S.calm();
    const I = A('growth').interior();
    const p = I.enter('old');
    const ok = await S.untilA('garage:enter', 300, () => I.inside());
    if (p && p.then) await p;
    S.run('garage:inside', 150);
    I.exit(); await S.untilA('garage:exit', 300, () => !I.inside()); S.run('garage:out', 90);
    return { ok };
  },
  jobs: () => {
    const S = window.__CD, T = S.T, A = S.A, P = A('player'), V = A('vehicles'), M = A('missions'), EC = A('economy'); S.calm();
    const out = {};
    for (const id of ['jobs:delivery', 'jobs:taxi', 'jobs:ambulance', 'jobs:ground']) try { EC.unlock(id); } catch (e) { /* */ }
    for (const job of ['delivery', 'taxi', 'ambulance', 'ground']) {
      try { if (M.active()) M.abort(); } catch (e) { /* */ }
      S.run('job:' + job + ':pre', 20);
      let ok = false;
      try { ok = !!M.startJob(job); } catch (e) { out[job] = 'err ' + e.message; continue; }
      S.until('job:' + job + ':intro', 400, () => !(M.active() && M.active().intro));
      // תפקיד/רכב
      for (let t = 0; t < 6; t++) {
        const a = M.active(); if (!a || (a.need !== 'role' && a.need !== 'vehicle')) break;
        const me = P.position(); const vid = a.needVid || V.nearest(me.x, me.z, 30); if (!vid) break;
        const v = V.get(vid); if (P.mode() === 'drive') { P.exit(); S.run('job:' + job + ':exit', 10); }
        P.teleport(v.x + 1.2, v.z, v.heading); S.frame('job:' + job + ':role', 1); P.enter(vid); S.run('job:' + job + ':role', 4);
      }
      // נסיעה אל המטרה הראשונה (קפיצה בשלבים, כמו נסיעה מהירה)
      const a = M.active(); const tg = a && a.target;
      if (tg && P.vehicle()) {
        const me = P.position(); const steps = 30;
        for (let s = 1; s <= steps; s++) { const x = me.x + (tg.x - me.x) * s / steps, z = me.z + (tg.z - me.z) * s / steps; V.teleport(P.vehicle(), { x, z, heading: Math.atan2(tg.x - me.x, -(tg.z - me.z)) }); S.run('job:' + job + ':drive', 6); }
        try { M.trigger('interact'); } catch (e) { /* */ }
        S.run('job:' + job + ':arrive', 90);
      } else S.run('job:' + job + ':run', 150);
      out[job] = ok ? (M.active() ? (M.active().objective || 'active') : 'none') : 'no-start';
      try { if (M.active()) M.abort(); } catch (e) { /* */ }
      S.run('job:' + job + ':end', 30);
    }
    return out;
  },
  police: () => {
    const S = window.__CD, T = S.T, A = S.A, P = A('player'), V = A('vehicles'), C = A('city'), W = A('world');
    const PO = A('police');
    if (P.mode() !== 'drive') { const me = P.position(); const vid = V.nearest(me.x, me.z, 80); if (vid) { const v = V.get(vid); P.teleport(v.x + 1.2, v.z, v.heading); T.step(1); P.enter(vid); } }
    const p = W.poi('city_square'); const n = C.nearestRoad(p.x, p.z, 300);
    if (P.vehicle()) V.teleport(P.vehicle(), { x: n.x, z: n.z, heading: n.heading || 0 });
    S.run('police:pre', 30);
    PO.setWanted(3, 'mission');
    T.input.hold('up');
    S.run('police:chase', 45 * 25, (k) => { if (k % 300 === 150) T.input.hold('left'); if (k % 300 === 175) T.input.release('left'); });
    T.input.clear();
    const units = (PO.units && PO.units()) || [];
    PO.clear('test'); S.run('police:clear', 90);
    return { units: units.length != null ? units.length : units };
  },
  cable: () => {
    const S = window.__CD, T = S.T, A = S.A, P = A('player');
    S.calm(); const C = A('city').cablecar(); if (!C) return { ok: false };
    if (P.mode() === 'drive') { P.exit(); S.run('cable:exitcar', 40); }
    const pl = C.platform('bottom', 12, 6.3); P.teleport(pl.x, pl.z, 0); S.run('cable:walk', 40);
    let ok = false;
    for (let k = 0; k < 200 && !ok; k++) { C.setTime(40 + k * 0.5); ok = C.poses().some((p) => p.st === 'bottom' && !p.arr && p.a > 5 && p.a < 12 && p.door > 0.9); }
    try { C.board('bottom'); } catch (e) { /* */ }
    S.run('cable:ride', 45 * 30);
    try { C.abort('perf'); } catch (e) { /* */ }
    S.run('cable:out', 60);
    return { ok, mode: C.state().mode };
  },
  quality: (Q) => {
    const S = window.__CD, T = S.T;
    const seq = Q === 'high' ? ['medium', 'low', 'high'] : ['high', 'low', Q];
    for (const q of seq) { T.settings.set('quality', q); S.run('quality:' + q, 90); }
    return { seq };
  },
};

const GCT = process.argv.includes('--gctrace');
if (GCT) await browser.startTracing(page, { categories: ['devtools.timeline', 'v8', 'disabled-by-default-v8.gc'] });
const segRes = {};
for (const seg of SEGS) {
  if (!SEG[seg]) continue;
  const t0 = Date.now();
  let tp0 = 0;
  if (cdp) { const a = await page.evaluate(() => performance.now()); await cdp.send('Profiler.start'); const b = await page.evaluate(() => performance.now()); tp0 = (a + b) / 2; }
  try {
    segRes[seg] = await page.evaluate(`(${SEG[seg].toString()})(${JSON.stringify(seg === 'quality' ? Q : SEC)})`);
  } catch (e) { segRes[seg] = { err: e.message.split('\n')[0] }; }
  segRes[seg] = { ...segRes[seg], sec: (Date.now() - t0) / 1000 };
  if (cdp) {
    const { profile } = await cdp.send('Profiler.stop');
    if (rawOut) fs.writeFileSync(rawOut, JSON.stringify(profile)); // ‏--raw קובץ — הפרופיל המלא (tests/review/prof_tree.mjs)
    // זמני הדגימות (מיקרו־שניות מתחילת הפרופיל) → performance.now() של העמוד
    const ts = []; let t = 0; for (const d of profile.timeDeltas) { t += d; ts.push(tp0 + t / 1000); }
    const byId = new Map(profile.nodes.map((n) => [n.id, n]));
    const heavy = await page.evaluate((seg) => window.__CD.heavy.filter((h) => !h.prof && (window.__CD.WALL ? h.wall : h.cpu) > window.__CD.TH), seg);
    const profs = {};
    for (const h of heavy) {
      const agg = new Map(); let tot = 0;
      for (let k = 0; k < ts.length; k++) {
        if (ts[k] < h.t0 || ts[k] > h.t0 + h.wall) continue;
        const n = byId.get(profile.samples[k]); if (!n) continue;
        const fn = n.callFrame.functionName;
        if (fn === '(idle)' || fn === '(program)' || (n.callFrame.url === '' && fn !== '(garbage collector)')) continue;
        tot++;
        const key = `${fn || '(anon)'} @ ${srcOf(n.callFrame.url, n.callFrame.lineNumber + 1)}`;
        agg.set(key, (agg.get(key) || 0) + 1);
      }
      if (tot) profs[h.f] = [...agg].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k2, v]) => `${Math.round(100 * v / tot)}% ${k2}`);
    }
    await page.evaluate((profs) => { for (const h of window.__CD.heavy) if (profs[h.f]) h.prof = profs[h.f]; else if (h.prof == null) h.prof = 0; }, profs);
  }
  console.log(`  · ${seg}: ${JSON.stringify(segRes[seg])}`);
}
let gcMajor = null, gcMajorMs = null, gcMax = null;
if (GCT) {
  // MajorGC מגיע כזוג אירועים (B/E) או כאירוע אחד עם dur
  const all = JSON.parse((await browser.stopTracing()).toString()).traceEvents.filter((e) => e.name === 'MajorGC').sort((a, b) => a.ts - b.ts), open = new Map(), ev = [];
  for (const e of all) { const k = e.pid + ':' + e.tid; if (e.ph === 'X') ev.push({ dur: e.dur || 0 }); else if (e.ph === 'B') open.set(k, e.ts); else if (e.ph === 'E' && open.has(k)) { ev.push({ dur: e.ts - open.get(k) }); open.delete(k); } }
  gcMajor = ev.length; gcMajorMs = Math.round(ev.reduce((a, e) => a + e.dur, 0) / 1000); gcMax = Math.round(Math.max(0, ...ev.map((e) => e.dur)) / 1000);
}
const cdpH = await page.context().newCDPSession(page);
await cdpH.send('HeapProfiler.collectGarbage'); await cdpH.send('HeapProfiler.collectGarbage');
const heapMB = Math.round((await cdpH.send('Runtime.getHeapUsage')).usedSize / 1048576);
console.log(`זיכרון JS בסוף ${heapMB} מ"ב${GCT ? ` · איסופים גדולים ${gcMajor} (${gcMajorMs} מ"ש, מרבי ${gcMax})` : ''}`);
const out = await page.evaluate(() => { const S = window.__CD; return { sys: S.sys, frames: S.frames, heavy: S.heavy, idle: S.T.idle(), programs: S.A('render').renderer().info.programs.length }; });
if (perFrame) fs.writeFileSync(perFrame, JSON.stringify(await page.evaluate(() => window.__CD.PF)));
await browser.close(); await server.close();

const r1 = (x) => Math.round(x * 100) / 100;
const pct = (arr, p) => { const a = [...arr].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : 0; };
const stat = (fr) => { const c = fr.map((f) => f[NODRAW ? 3 : 1]); return { n: fr.length, mean: r1(c.reduce((a, b) => a + b, 0) / Math.max(1, c.length)), o50: c.filter((x) => x > 50).length, p50: r1(pct(c, 0.5)), p95: r1(pct(c, 0.95)), p99: r1(pct(c, 0.99)), max: r1(Math.max(0, ...c)), o12: c.filter((x) => x > 12).length, o25: c.filter((x) => x > 25).length, gc: fr.filter((f) => f[7]).length, gcMB: r1(fr.reduce((a, f) => a + f[7], 0)), progs: fr.reduce((a, f) => a + Math.max(0, f[4]), 0), tex: fr.reduce((a, f) => a + Math.max(0, f[6]), 0), rfP99: r1(pct(fr.map((f) => f[2]), 0.99)) }; };
console.log(`\nגמגומי CPU — ${Q}, ‏?realidle · טעינה ${loadSec.toFixed(1)} שנ' · תוכניות בסוף ${out.programs}`);
const groups = new Map();
for (const f of out.frames) { const g = f[0].split(':')[0]; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(f); }
const table = {};
console.log('קטע          פריימים  p50   p95   p99   מרבי  >12  >25  GC(פעמים/MB)  תוכניות  טקס׳  render-p99');
for (const [g, fr] of [...groups, ['סה"כ', out.frames]]) {
  const s = stat(fr); table[g] = s;
  console.log(`${g.padEnd(12)} ${String(s.n).padStart(7)} ${String(s.p50).padStart(5)} ${String(s.p95).padStart(5)} ${String(s.p99).padStart(5)} ${String(s.max).padStart(6)} ${String(s.o12).padStart(4)} ${String(s.o25).padStart(4)}  ${String(s.gc).padStart(4)}/${String(s.gcMB).padEnd(7)} ${String(s.progs).padStart(6)} ${String(s.tex).padStart(5)} ${String(s.rfP99).padStart(8)}`);
}
const idle = out.idle || {};
console.log(`עבודה דחויה: רצו ${idle.ran}, מרבי ${r1(idle.maxMs || 0)} מ"ש, חרגו מ-2 מ"ש: ${idle.over}${idle.slow ? ` (הכבדה: ${idle.slow} ${r1(idle.slowMs)})` : ''}`);
console.log(`הפריימים הכבדים (CPU > ${TH} מ"ש, או קומפילציה/העלאה):`);
for (const t of [...out.heavy].sort((a, b) => b.cpu - a.cpu).slice(0, 30)) {
  console.log(`  #${t.f} ${t.l} CPU ${t.cpu} (render ${t.rf}) · idle+gc ${t.idle}${t.gc ? ` · GC ${t.gc}MB` : ''}${t.pg ? ` · +${t.pg} תוכניות` : ''}${t.g > 0 ? ` · +${t.g} גאו'` : ''}${t.tx > 0 ? ` · +${t.tx} טקס'` : ''} · ${t.top}`);
  if (t.prof) for (const p of t.prof) console.log(`      ${p}`);
}
if (errs.length) console.log('שגיאות בעמוד:', errs.slice(0, 5).join(' | '));
if (table['סה"כ']) console.log(`סיכום: ממוצע ${table['סה"כ'].mean} · p50 ${table['סה"כ'].p50} · p99 ${table['סה"כ'].p99} · מעל 50: ${table['סה"כ'].o50} · מרבי ${table['סה"כ'].max}`);
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ Q, sys: Object.fromEntries(Object.entries(out.sys).map(([k, v]) => [k, +(v / Math.max(1, out.frames.length)).toFixed(4)])), loadSec, segRes, table, heavy: out.heavy, idle }, null, 1));
