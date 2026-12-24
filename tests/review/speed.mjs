#!/usr/bin/env node
// מסלול הבדיקה הקבוע של מבקר המהירות (סבב 4, מכונה 70).
// משחק אמיתי בזמן אמת, בהאטת מעבד מכוילת פי 4, ואותו תסריט על כל בנייה (גם ישנה, בלי הקופסה השחורה).
//   node tests/review/speed.mjs [--stations center,city,...] [--q low] [--reps 3] [--sec 180] [--json קובץ] [--label שם]
//   TC3D_DIST — הבנייה הנמדדת. תחנות: center, city, mission, police, rainnight, interiors, warps, soak
// קריאות הציור מבוטלות (כמו ב-tests/perf/blackbox.mjs): נמדד המעבד. עלות הכרטיס: tests/perf/gpu/hq.mjs ו-tests/perf/gate.mjs.
// להריץ לבד: דפדפן אחד במכונה ושום עבודה אחרת.
// הלקח (23.12): נסיעה בקפיצות teleport מאפסת את מהירות הרכב, והמשחק חושב שהשחקן עומד — טוען פנים, מקמפל, והתוצאה שקרית.
// לכן בזמן נסיעה מדווחים מהירות (speed > 1), ובתחילת כל נסיעה בודקים שהמשחק רואה אותה; אם לא — הריצה פסולה.
// אותו כלל לכל כלי חדש שנוסע.
// mem — 20 דקות נסיעה, זיכרון אחרי איסוף זבל כל 5 דקות. terminal — נסיעה ליד הטרמינל.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const STATIONS = arg('--stations', 'center,city,mission,police,rainnight,interiors,warps,soak').split(',');
const Q = arg('--q', 'low'), REPS = Number(arg('--reps', 3)), SEC = Number(arg('--sec', 180));
const SOAK = Number(arg('--soak', 3600));
const jsonOut = arg('--json', null), LABEL = arg('--label', '');
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
const REF = (JSON.parse(fs.readFileSync(path.join(ROOT, 'data/perf/budget.json'), 'utf8')).calib || {}).refMs || 0;

const server = await serve(DIST, 0);
const runs = [];

async function oneRun(rep) {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.addInitScript(() => {
    const P = WebGL2RenderingContext.prototype;
    for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) P[k] = function () {};
    const ge = P.getExtension;
    P.getExtension = function (n) { const e = ge.call(this, n); if (e && n === 'WEBGL_multi_draw' && !e.__off) { e.__off = 1; for (const k of ['multiDrawArraysWEBGL', 'multiDrawElementsWEBGL', 'multiDrawArraysInstancedWEBGL', 'multiDrawElementsInstancedWEBGL']) e[k] = function () {}; } return e; };
  });
  const cdp = await page.context().newCDPSession(page);
  // כיול המהירות על דף ריק, ואז האטה — כך שגם עליית המשחק נמדדת מואטת
  // כיול לפני ואחרי (דף ריק, בלי האטה; מדידה ראשונה לחימום ונזרקת). זז ביותר מ-5% — הריצה פסולה
  const calibOn = (pg) => pg.evaluate(() => {
    const run = () => { const t0 = performance.now(), a = new Float64Array(4096); let s = 0; for (let k = 0; k < 400; k++) for (let i = 0; i < 4096; i++) { a[i] = Math.sin(i * 0.01 + k) * a[(i * 7) & 4095] + 1; s += a[i]; } return [performance.now() - t0, s]; };
    for (let i = 0; i < 5; i++) run();
    const r = []; for (let i = 0; i < 11; i++) r.push(run()[0]);
    return r.sort((x, y) => x - y)[5];
  });
  const blank = async () => { const pg = await browser.newPage(); const v = await calibOn(pg); await pg.close(); return v; };
  const calib = await blank();
  const RATE = Number(arg('--rate', 0)) || 5.2; // קבוע: הכיול קפץ בין 31 ל-47 והאטה השתנתה בין ריצות (3.6 מול 5.2)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
  const t0 = Date.now();
  await page.goto(server.url + `?test&run&realidle&keys&kt&nomenu&nosave&rsoft=0&rq=${Q}&tod=12&seed=3`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 600000 });
  const loadMs = Date.now() - t0;
  await page.mouse.click(320, 180);
  await page.waitForTimeout(3000);
  const run = { rep, rate: +RATE.toFixed(2), calib: +calib.toFixed(1), loadMs, stations: {}, errs };
  await page.evaluate(() => {
    const T = window.__TC3D, A = (id) => T.api(id), P = A('player'), V = A('vehicles'), C = A('city'), W = A('world'), I = T.input;
    const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));
    const now = () => performance.now();
    const until = async (f, max) => { const e = now() + max * 1000; while (now() < e) { if (f()) return true; await sleep(0.05); } return !!f(); };
    // ---- רישום: כל פריים (rAF), משימות ארוכות, זיכרון ----
    let rec = null, last = 0;
    const R = A('render'), ren = R.renderer();
    const heap = () => (performance.memory ? performance.memory.usedJSHeapSize : 0);
    const tick = (t) => {
      if (rec && last) {
        rec.dt.push(t - last); rec.at.push(last);
        const h = heap(); if (h > rec.h) rec.alloc += h - rec.h; else if (h < rec.h - 1e6) rec.gc++; rec.h = h;
        if ((rec.dt.length & 15) === 0) { const s = R.stats(); rec.calls.push(s.calls || 0); rec.tris.push(s.triangles || s.tris || 0); }
      }
      last = t; requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    const calm = () => { try { A('police').clear('perf'); A('police').setWanted(0, 'perf'); } catch (e) { /* */ } I.clear(); };
    // הקפיצות של המסלול מאפסות את מהירות הרכב; בלי התיקון המשחק חושב שהשחקן עומד (וטוען פנים, מקמפל). בזמן נסיעה מדווחים 25 מ'/שנ'
    const posOf = P.position.bind(P);
    let driving = false;
    P.position = (...a) => { const o = posOf(...a); if (driving && o && P.mode() === 'drive') { o.speed = 25; o.kmh = 90; } return o; };
    async function intoCar() {
      if (P.mode() === 'drive') return true;
      const p = P.position(), vid = V.nearest(p.x, p.z, 150); if (!vid) return false;
      const v = V.get(vid); P.teleport(v.x + 1.2, v.z, v.heading); await sleep(0.2); P.enter(vid);
      return until(() => P.mode() === 'drive', 6);
    }
    const route = (names) => {
      const ids = names.map((i) => W.poi(i)).filter(Boolean), pts = [];
      for (let i = 0; i + 1 < ids.length; i++) for (const p of C.route({ x: ids[i].x, z: ids[i].z }, { x: ids[i + 1].x, z: ids[i + 1].z }) || []) pts.push([p[0], p[1]]);
      return pts;
    };
    // נסיעה לאורך הכבישים ב-25 מ'/שנ' (כמו ב-blackbox.mjs)
    async function drive(sec, names) {
      const pts = route(names);
      if (pts.length < 2 || !await intoCar()) return 'אין מסלול או רכב';
      let pi = 0, pos = pts[0].slice(), lt = now(); const end = lt + sec * 1000;
      V.teleport(P.vehicle(), { x: pos[0], z: pos[1], heading: 0 }); I.hold('up'); driving = true;
      if (!(P.position().speed > 1)) throw new Error('ריצה פסולה: המשחק לא רואה מהירות בנסיעה');
      while (now() < end) {
        await new Promise((r) => requestAnimationFrame(r));
        const t = now(); let rem = 25 * Math.min(0.25, (t - lt) / 1000); lt = t;
        for (let g = 0; rem > 0 && g < 500; g++) { const n = pts[(pi + 1) % pts.length], d = Math.hypot(n[0] - pos[0], n[1] - pos[1]); if (d <= rem) { rem -= d; pi = (pi + 1) % pts.length; pos = n.slice(); } else { pos[0] += (n[0] - pos[0]) * rem / d; pos[1] += (n[1] - pos[1]) * rem / d; rem = 0; } }
        const n = pts[(pi + 1) % pts.length], vid = P.vehicle(); if (!vid) break;
        V.teleport(vid, { x: pos[0], z: pos[1], heading: Math.atan2(n[0] - pos[0], -(n[1] - pos[1])) });
      }
      driving = false; I.clear(); return '';
    }
    const CENTER = ['city_square', 'old_town_market', 'mall', 'hospital', 'city_square'];
    const CITY = ['garage_turbo', 'old_town_market', 'city_square', 'mall', 'hospital', 'airport_terminal', 'port_gate', 'port_containers', 'promenade', 'marina', 'island_bridge', 'hills_lookout', 'garage_turbo'];
    const interiors = () => {
      const G = A('growth') && A('growth').interior && A('growth').interior(), H = A('home');
      const obj = (name, get, door, enter) => ({ name, get, door, enter });
      return [
        obj('mall', () => C.mall(), () => C.mall().door(), () => C.mall().enter()),
        obj('terminal', () => C.terminal(), () => C.terminal().door(), () => C.terminal().enter()),
        obj('skytower', () => C.skytower(), () => C.skytower().door(), () => C.skytower().enter('lobby')),
        obj('garage', () => G, () => G.places()[0].door, () => G.enter()),
        obj('home', () => H, () => H.info().door, () => H.enter()),
        obj('neighbor', () => H, () => H.neighbor.poi().door, () => H.neighbor.enter()),
      ];
    };
    const ST = {
      center: (sec) => drive(sec, CENTER),
      city: (sec) => drive(Math.max(sec, 600), CITY),
      mission: async (sec) => { A('missions').start('m01'); const w = await drive(sec, CITY); try { A('missions').abort(); } catch (e) { /* */ } return w; },
      police: async (sec) => { await intoCar(); A('police').setWanted(3, 'mission'); const w = await drive(sec, CENTER); calm(); return w; },
      terminal: (sec) => drive(sec, ['airport', 'airport_terminal', 'airport']),
      mem: (sec) => drive(sec, CITY),
      // "שחקן במחשב חלש": 20 דקות נסיעה, משימה, סערה, כניסות — עם רשימת כל התקיעות מעל 100 מ"ש
      p_drive: () => drive(1200, CITY),
      p_center: (sec) => drive(sec, CENTER),
      p_mission: async () => { A('missions').start('m01'); const w = await drive(180, CITY); try { A('missions').abort(); } catch (e) { /* */ } return w; },
      p_storm: async () => { A('render').setWeather('storm', 5); const w = await drive(240, CENTER); A('render').setWeather('clear', 0); return w; },
      p_interiors: () => ST.interiors(),
      rainnight: async (sec) => { A('render').setWeather('rain', 0); T.setTime(22); const w = await drive(sec, CENTER); T.setTime(12); A('render').setWeather('clear', 0); return w; },
      interiors: async () => {
        const out = {};
        calm(); if (P.mode() === 'drive') { P.exit(); await until(() => P.mode() !== 'drive', 5); }
        for (const x of interiors()) {
          try {
            const d = x.door(); P.teleport(d.x + 3, d.z + 3, 0); await sleep(3);
            const t = now(); Promise.resolve(x.enter()).catch(() => null);
            if (!await until(() => !!x.get().inside(), 60)) { out[x.name] = 'לא נכנס'; continue; }
            const inMs = Math.round(now() - t); await sleep(4);
            const t2 = now(); x.get().exit(); await until(() => !x.get().inside(), 30);
            out[x.name] = { inMs, outMs: Math.round(now() - t2) }; await sleep(2);
          } catch (e) { out[x.name] = e.message; }
        }
        return out;
      },
      // קפיצות F4: אותה פעולה כמו ui/warp.js — העברה לכל מקום ברשימה
      warps: async () => {
        calm(); const out = [];
        for (const p of (W.pois() || []).slice(0, 40)) {
          if (!Number.isFinite(p.x)) continue;
          const t = now(); const n = C.nearestRoad(p.x, p.z, 200) || p;
          if (P.mode() === 'drive') V.teleport(P.vehicle(), { x: n.x, z: n.z, heading: 0 }); else P.teleport(n.x, n.z, 0);
          await sleep(3); out.push([p.id, Math.round(now() - t - 3000)]);
        }
        return { n: out.length };
      },
      // שעה של משחק: מחזורים של נסיעה וכניסות, וזיכרון אחרי כל מחזור
      soak: async (sec) => {
        const mem = [], end = now() + sec * 1000;
        while (now() < end) { await drive(240, CITY); calm(); if (P.mode() === 'drive') { P.exit(); await sleep(1); } const m = ren.info.memory; mem.push({ min: Math.round((sec * 1000 - (end - now())) / 60000), heapMB: Math.round(heap() / 1048576), geo: m.geometries, tex: m.textures, prog: ren.info.programs.length }); await ST.interiors(); }
        return mem;
      },
    };
    window.__SPD = async (name, sec) => {
      calm();
      const long = [];
      let po = null; try { po = new PerformanceObserver((l) => { for (const e of l.getEntries()) long.push([e.startTime, e.duration]); }); po.observe({ type: 'longtask' }); } catch (e) { /* */ }
      const bb = T.blackbox; const since = bb ? (bb.data().stalls.slice(-1)[0] || { t: -1 }).t : -1;
      const stalls = []; let seen = since;
      const grab = () => { if (bb) for (const s of bb.data().stalls) if (s.t > seen) { stalls.push({ t: Math.round(s.t - at0 / 1000), ms: s.ms, cause: s.cause, what: s.what || '', sys: s.sys, idleKey: s.idleKey || '', idle: s.idle, gap: s.gap, sim: s.sim, frame: s.frame, dProg: s.dProg, gc: !!s.gc, top: s.loaf && s.loaf.top || '', topMs: s.loaf && s.loaf.topMs, at: s.w && (s.w.inside || s.w.place), x: s.w && s.w.x, z: s.w && s.w.z }); seen = s.t; } };
      const at0 = now();
      const timer = setInterval(grab, 1500);
      const prog0 = ren.info.programs.length;
      rec = { dt: [], at: [], calls: [], tris: [], alloc: 0, gc: 0, h: heap() };
      const t0 = now();
      let extra = null;
      try { extra = await ST[name](sec); } catch (e) { extra = 'שגיאה: ' + e.message; }
      const dur = (now() - t0) / 1000;
      const r = rec; rec = null; clearInterval(timer); grab(); if (po) po.disconnect(); I.clear();
      const s = r.dt.slice().sort((a, b) => a - b), pct = (p) => (s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0);
      const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
      const worst = stalls.sort((a, b) => b.ms - a.ms)[0];
      return {
        sec: Math.round(dur), frames: r.dt.length, fps: +(r.dt.length / dur).toFixed(1), p50: +pct(0.5).toFixed(1), p99: +pct(0.99).toFixed(1),
        o50: r.dt.filter((x) => x > 50).length, o100: r.dt.filter((x) => x > 100).length, o250: r.dt.filter((x) => x > 250).length,
        max: Math.round(s[s.length - 1] || 0),
        // פריימים >100 בחלונות של 10 שנ' מתחילת התחנה, וסיבות הקופסה השחורה (אם יש בבנייה)
        o100w: (() => { const w = new Array(Math.ceil(dur / 10) || 1).fill(0); r.dt.forEach((x, i) => { if (x > 100) w[Math.max(0, Math.min(w.length - 1, Math.floor((r.at[i] - t0) / 10000)))]++; }); return w.join(' '); })(),
        causes: (() => { const c = {}; for (const x of stalls) if (x.ms > 100) { const k = [x.cause, x.what, x.sys && x.sys[0] ? x.sys[0][0] : '', x.idleKey].join('|'); c[k] = (c[k] || 0) + 1; } return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => k + '×' + v).join('; '); })(), longMax: Math.round(Math.max(0, ...long.map((l) => l[1]))),
        cause: worst ? `${worst.cause}${worst.what ? ' ' + worst.what : ''} (${worst.ms})` : '',
        calls: med(r.calls), tris: med(r.tris), newPrograms: ren.info.programs.length - prog0, programs: ren.info.programs.length,
        allocKBf: Math.round(r.alloc / 1024 / Math.max(1, r.dt.length)), gc: r.gc, heapMB: Math.round(heap() / 1048576),
        geo: ren.info.memory.geometries, tex: ren.info.memory.textures, extra,
        list: name.startsWith('p_') ? stalls.filter((x) => x.ms > 100) : undefined,
      };
    };
  });
  console.log(`[${LABEL} #${rep}] עלייה ${(loadMs / 1000).toFixed(1)} שנ' · האטה פי ${RATE.toFixed(2)} (כיול ${calib.toFixed(0)})`);
  for (const name of STATIONS) {
    let res;
    if (name === 'mem') {
      const gcHeap = async () => { await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage'); return page.evaluate(() => { const r = window.__TC3D.api('render').renderer(); return { heapMB: Math.round(performance.memory.usedJSHeapSize / 1048576), geo: r.info.memory.geometries, tex: r.info.memory.textures, prog: r.info.programs.length }; }); };
      const list = [{ min: 0, ...await gcHeap() }];
      for (let k = 1; k <= 4; k++) { const d = await page.evaluate(() => window.__SPD('mem', 300)); list.push({ min: 5 * k, note: typeof d.extra === 'string' ? d.extra : '', ...await gcHeap() }); console.log(`[${LABEL} #${rep}] mem ${JSON.stringify(list[list.length - 1])}`); }
      res = { list };
    } else res = await page.evaluate(([n, s]) => window.__SPD(n, s), [name, name === 'soak' ? SOAK : SEC]).catch((e) => ({ error: e.message.split('\n')[0] }));
    run.stations[name] = res;
    const { extra, list, ...m } = res;
    if (list) {
      // מיקום בקובץ (loaf) → קובץ מקור, בבנייה בלי מזעור
      const src = (t) => String(t || '').replace(/\(([\w.-]+\.js):(\d+)\)/, (all, f, pos) => { try { const lines = fs.readFileSync(path.join(DIST, 'assets', f), 'utf8').slice(0, Number(pos)).split('\n'); for (let i = lines.length - 1; i >= 0; i--) { const r = /^\/\/ (src\/\S+|node_modules\/\S+)/.exec(lines[i]); if (r) return `(${r[1]})`; } } catch { /* */ } return all; });
      const by = new Map();
      for (const x of list) { x.top = src(x.top); const k = [x.cause, x.what, x.top, x.sys && x.sys[0] ? x.sys[0][0] : '', x.idleKey, x.dProg > 0 ? 'שיידר' : '', x.gc ? 'GC' : ''].join(' | '); const b = by.get(k) || { n: 0, ms: 0, max: 0, at: new Set() }; b.n++; b.ms += x.ms; b.max = Math.max(b.max, x.ms); b.at.add(x.at); by.set(k, b); }
      console.log(`[${LABEL} #${rep}] ${name} תקיעות >100 לפי סיבה (${list.length}):\n` + [...by].sort((a, b) => b[1].ms - a[1].ms).slice(0, 14).map(([k, b]) => `   ${b.n}× · ${b.ms} מ"ש · מרבי ${b.max} · ${k} · ${[...b.at].slice(0, 3).join(',')}`).join('\n'));
    }
    console.log(`[${LABEL} #${rep}] ${name}: ${JSON.stringify(m)}${extra ? ' · ' + JSON.stringify(extra).slice(0, 1500) : ''}`);
  }
  if (errs.length) console.log('שגיאות:', errs.slice(0, 3).join(' | '));
  await page.close();
  run.calibAfter = +(await blank()).toFixed(1);
  run.valid = Math.abs(run.calibAfter - run.calib) / run.calib <= 0.05;
  console.log(`[${LABEL} #${rep}] כיול לפני ${run.calib} אחרי ${run.calibAfter} ${run.valid ? 'תקפה' : 'פסולה'}`);
  await browser.close();
  return run;
}

for (let r = 1; r <= REPS; r++) {
  runs.push(await oneRun(Number(arg('--rep0', 0)) + r));
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ label: LABEL, q: Q, sec: SEC, runs }, null, 1));
}
await server.close();
process.exit(0);
