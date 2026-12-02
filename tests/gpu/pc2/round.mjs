#!/usr/bin/env node
// סבב מדידת GPU במחשב pc2 (tests/gpu/LOCAL_ROUTINE.md) — כרטיס מסך אמיתי, Chromium של Playwright בלי swiftshader.
// node .pc2/round.mjs <mode> [--dist DIR] [--tag NAME] [--out DIR] [--w 1536 --h 864 --dpr 1.25] [...]
//   info   — מה ש-WebGL רואה (renderer, timer query)
//   play   — משחק רגיל ?nosave&nomenu, ‏--sec 60 מרגע העלייה: fps והפריים הארוך בכל שנייה, הרזולוציה שהאוטומטית בחרה
//   probe  — ?gpuprobe&nomenu&nosave&probenight, הדוח מ-localStorage['tc3d.gpuprobe.last']
//   drive  — ?test&run, נהג אוטומטי במסלול סגור במרכז העסקים, 3 שנ' יציאה + ‏--sec 60 מדידה. ‏--tod 12|22, ‏--aq
//   spots  — 8 הנקודות (tests/shots/shots.json): ‏2.5 שנ' חימום + 6 שנ' זמני פריים, יום ולילה. ‏--rq high
//   black  — מסך שחור: דגימה פעם בשנייה, ‏--sec 40 (‏--extra "&rq=high" / "&rdbg=nopost")
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFile } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

// שורש המאגר — התיקייה הראשונה למעלה שיש בה tools/serve.mjs (הסקריפט יכול לשבת ב-.pc2/ או ב-tests/gpu/pc2/)
let ROOT = path.dirname(fileURLToPath(import.meta.url));
while (!fs.existsSync(path.join(ROOT, 'tools', 'serve.mjs')) && path.dirname(ROOT) !== ROOT) ROOT = path.dirname(ROOT);
const { serve } = await import(pathToFileURL(path.join(ROOT, 'tools', 'serve.mjs')).href);
const argv = process.argv.slice(2);
const MODE = argv[0];
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const DIST = path.resolve(arg('--dist', path.join(ROOT, 'dist')));
const TAG = arg('--tag', 'cur');
const OUT = path.resolve(arg('--out', path.join(ROOT, '.pc2', 'out')));
const W = Number(arg('--w', 1536)), H = Number(arg('--h', 864)), DPR = Number(arg('--dpr', 1.25));
const SEC = Number(arg('--sec', MODE === 'black' ? 40 : 60));
const EXTRA = arg('--extra', '');
fs.mkdirSync(OUT, { recursive: true });

const GPU_ARGS = ['--use-angle=d3d11', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r1 = (x) => Math.round(x * 10) / 10;
const pct = (arr, p) => { if (!arr.length) return 0; const s = arr.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };

// שומר מסך: בדיקה כל 30 שנ' (תהליך ‎*.scr). באותה בדיקה — מי עוד משתמש בכרטיס המסך (typeperf, ‏GPU Engine לפי pid):
// כל תהליך חוץ מה-Chromium של Playwright (chrome-headless-shell), ‏dwm ו-claude — "זר"; ‏foreignMax = הסכום הגבוה ביותר
const saver = { checks: 0, hits: 0, gpuChecks: 0, foreignMax: 0, foreign: [] };
const OWN = /^(chrome-headless-shell|headless_shell|dwm|claude|node)\.exe$/i;
function saverCheck() {
  // קודם typeperf ואחר כך tasklist — כדי שתהליכים שנולדו בינתיים (ה-Chromium של הבדיקה) יקבלו שם
  execFile('typeperf', ['\\GPU Engine(*)\\Utilization Percentage', '-sc', '1'], { windowsHide: true }, (e2, o2) => {
    execFile('tasklist', ['/fo', 'csv', '/nh'], { windowsHide: true }, (err, out) => {
      if (err) return;
      saver.checks++;
      if (/\.scr"/i.test(out)) saver.hits++;
      const names = new Map();
      for (const line of out.split(/\r?\n/)) { const m = line.match(/^"([^"]+)","(\d+)"/); if (m) names.set(Number(m[2]), m[1]); }
      if (e2 || !o2) return;
      const lines = o2.split(/\r?\n/).filter((l) => l.startsWith('"'));
      if (lines.length < 2) return;
      const head = lines[0].split('","'), vals = lines[1].split('","');
      const by = {};
      for (let i = 1; i < head.length; i++) {
        const m = head[i].match(/pid_(\d+)_/); const v = parseFloat((vals[i] || '').replace(/"/g, ''));
        if (!m || !(v > 0)) continue;
        const n = names.get(Number(m[1])) || 'pid ' + m[1];
        if (OWN.test(n)) continue;
        by[n] = (by[n] || 0) + v;
      }
      saver.gpuChecks++;
      const sum = Object.values(by).reduce((a, b) => a + b, 0);
      if (sum > saver.foreignMax) saver.foreignMax = Math.round(sum * 10) / 10;
      if (sum > 5) { saver.foreign.push({ t: new Date().toISOString().slice(11, 19), by }); console.log(`⚠ תהליך אחר משתמש בכרטיס המסך: ${JSON.stringify(by)}`); }
    });
  });
}
saverCheck();
const saverTimer = setInterval(saverCheck, 30000);

// רושם פריימים: חותמת זמן של כל requestAnimationFrame מרגע טעינת הדף, ומתי העמוד הגיע ל-ready
const FRAME_REC = `(() => {
  const R = window.__FR = { t: [], ready: 0 };
  const f = (ts) => { R.t.push(ts); if (!R.ready && document.body && document.body.dataset.state === 'ready') R.ready = ts; requestAnimationFrame(f); };
  requestAnimationFrame(f);
})();`;

async function open(browser, query) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR });
  await ctx.addInitScript(FRAME_REC);
  const page = await ctx.newPage();
  const log = { errors: [], warnings: [], requests: [] };
  page.on('console', (m) => { if (m.type() === 'error') log.errors.push(m.text().slice(0, 300)); else if (m.type() === 'warning') log.warnings.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => log.errors.push('pageerror: ' + e.message.slice(0, 300)));
  const t0 = Date.now();
  page.on('request', (r) => log.requests.push({ t: Date.now() - t0, url: r.url().replace(/^https?:\/\/[^/]+\//, '') }));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 300000 });
  const st = await page.evaluate(() => document.body.dataset.state);
  if (st !== 'ready') throw new Error('המשחק לא עלה: ' + st + ' ' + log.errors.join(' | '));
  log.readyMs = Date.now() - t0;
  return { ctx, page, log };
}

// זמני הפריימים בחלון [from, to) (מ"ש של הדף); ‏from=null — מרגע ready
async function frames(page, from, to) {
  return page.evaluate(([a, b]) => {
    const R = window.__FR; const s = a == null ? R.ready : a; const e = b == null ? Infinity : b;
    const t = R.t.filter((x) => x >= s && x < e);
    return { ready: R.ready, t };
  }, [from, to]);
}
const now = (page) => page.evaluate(() => performance.now());
function frameStats(t) {
  const d = []; for (let i = 1; i < t.length; i++) d.push(t[i] - t[i - 1]);
  const span = t.length > 1 ? (t[t.length - 1] - t[0]) / 1000 : 0;
  return {
    frames: d.length, fps: span ? r1(d.length / span) : 0,
    low1: d.length ? r1(1000 / pct(d, 0.99)) : 0,
    p50: r1(pct(d, 0.5)), p95: r1(pct(d, 0.95)), p99: r1(pct(d, 0.99)),
    max: r1(d.length ? Math.max(...d) : 0), over100: d.filter((x) => x > 100).length, over50: d.filter((x) => x > 50).length, over250: d.filter((x) => x >= 250).length,
  };
}

const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: GPU_ARGS });
const result = { mode: MODE, tag: TAG, dist: DIST, viewport: `${W}×${H}@${DPR}`, extra: EXTRA, at: new Date().toISOString(), browser: browser.version() };
let code = 0;
try {
  if (MODE === 'info') {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR });
    const page = await ctx.newPage();
    await page.goto(server.url + 'data/manifest.json');
    result.info = await page.evaluate(() => {
      const c = document.createElement('canvas'); const gl = c.getContext('webgl2');
      if (!gl) return { webgl2: false };
      const i = gl.getExtension('WEBGL_debug_renderer_info');
      return {
        webgl2: true, renderer: gl.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : gl.RENDERER), vendor: gl.getParameter(i ? i.UNMASKED_VENDOR_WEBGL : gl.VENDOR),
        timerQuery: !!gl.getExtension('EXT_disjoint_timer_query_webgl2'), clipControl: !!gl.getExtension('EXT_clip_control'), maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE),
        ua: navigator.userAgent, dpr: devicePixelRatio, inner: innerWidth + '×' + innerHeight,
      };
    });
    console.log(JSON.stringify(result.info, null, 1));
  }

  if (MODE === 'play') {
    const { page, log } = await open(browser, '?nosave&nomenu' + EXTRA);
    const res = [];
    // רזולוציה: גודל הקנבס מול CSS, כל שנייה
    for (let s = 0; s < SEC; s++) {
      await sleep(1000);
      res.push(await page.evaluate(() => { const c = document.querySelector('canvas.tc-canvas') || document.querySelector('canvas'); return c ? [c.width, c.height, Math.round((c.width / innerWidth) * 100) / 100] : null; }));
    }
    const { ready, t } = await frames(page, null, null);
    const per = [];
    for (let s = 0; s < SEC; s++) {
      const a = ready + s * 1000, b = a + 1000;
      // הפריים שמסתיים בתוך השנייה (כולל זה שהתחיל לפניה)
      let n = 0, mx = 0;
      for (let i = 1; i < t.length; i++) if (t[i] >= a && t[i] < b) { n++; mx = Math.max(mx, t[i] - t[i - 1]); }
      per.push({ s: s + 1, fps: n, max: Math.round(mx), res: res[s] });
    }
    const bad = per.filter((x) => x.max >= 250);
    let calm = 0; for (let i = per.length - 1; i >= 0; i--) if (per[i].max >= 250) { calm = per[i].s + 1; break; }
    const after = per.filter((x) => x.s >= Math.max(calm, 3));
    result.play = {
      readyMs: log.readyMs, per, bad250: bad.length, badSecs: bad.map((x) => x.s), calmFrom: calm || 1,
      fpsAfterCalm: after.length ? r1(after.reduce((a, x) => a + x.fps, 0) / after.length) : 0,
      fpsAfterCalmMin: after.length ? Math.min(...after.map((x) => x.fps)) : 0,
      firstFrameMs: Math.round(t.length > 1 ? t[1] - t[0] : 0),
      stats: frameStats(t), resStart: res[0], resEnd: res[res.length - 1],
      errors: log.errors, warnings: log.warnings.slice(0, 20), lateRequests: log.requests.filter((r) => r.t > log.readyMs).slice(0, 40),
    };
    console.log(`ready ${log.readyMs} מ"ש · שניות עם פריים ≥250ms: ${bad.length}/${SEC} (${bad.map((x) => x.s).join(',')}) · נרגע משנייה ${calm || 1} · fps אחר כך ${result.play.fpsAfterCalm} (מינ' ${result.play.fpsAfterCalmMin}) · רזולוציה ${JSON.stringify(res[0])} → ${JSON.stringify(res[res.length - 1])}`);
    console.log(per.map((x) => `${x.s}:${x.fps}/${x.max}`).join(' '));
    console.log(`שגיאות ${log.errors.length}, אזהרות ${log.warnings.length}`);
  }

  if (MODE === 'probe') {
    const { page, log } = await open(browser, '?gpuprobe&nomenu&nosave&probenight' + EXTRA);
    const t0 = Date.now();
    let rep = null;
    while (Date.now() - t0 < 25 * 60000) {
      await sleep(5000);
      rep = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('tc3d.gpuprobe.last') || 'null'); } catch { return null; } });
      if (rep) break;
    }
    result.probe = { ms: Date.now() - t0, rep, errors: log.errors, warnings: log.warnings.slice(0, 20) };
    if (!rep) { console.log('הדוח לא הגיע'); code = 1; } else console.log(rep.report);
  }

  if (MODE === 'drive') {
    const tod = Number(arg('--tod', 12));
    const aq = argv.includes('--aq');
    const { page, log } = await open(browser, `?test&run&nosave&nomenu&seed=7&tod=${tod}${aq ? '&aq' : ''}${EXTRA}`);
    const setup = await page.evaluate(() => {
      const T = window.__TC3D, A = (id) => T.api(id), V = A('vehicles'), P = A('player'), C = A('city'), Wd = A('world');
      const sq = Wd.poi('city_square'), mall = Wd.poi('mall');
      const pts = [[sq.x, sq.z], [mall ? mall.x : 2260, mall ? mall.z : 1143], [2420, 1500], [2300, 1980], [1720, 1950], [1680, 1350], [sq.x, sq.z]];
      let route = [];
      for (let i = 1; i < pts.length; i++) {
        let r = null; try { r = C.route({ x: pts[i - 1][0], z: pts[i - 1][1] }, { x: pts[i][0], z: pts[i][1] }); } catch { r = null; }
        const seg = r && r.length >= 2 ? r.map((p) => (Array.isArray(p) ? p : [p.x, p.z])) : [pts[i - 1], pts[i]];
        route.push(...(route.length ? seg.slice(1) : seg));
      }
      let len = 0; for (let i = 1; i < route.length; i++) len += Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]);
      route = route.concat(route.slice(1)); // שתי הקפות
      if (P.mode() === 'drive') P.exit();
      T.step(30);
      const h0 = Math.atan2(route[1][0] - route[0][0], -(route[1][1] - route[0][1]));
      P.teleport(route[0][0] + 4, route[0][1] + 4, h0);
      T.step(5);
      const vid = V.spawn('sedan', { x: route[0][0], z: route[0][1], heading: h0 }, { driver: 'none' });
      T.step(5);
      P.enter(vid);
      for (let i = 0; i < 60 && P.mode() !== 'drive'; i++) T.step(10);
      const Q = (window.__DR = { route, wp: 1, dist: 0, last: null, stuckT: 0, recT: 0, recSteer: 1, recov: 0, on: true, lastTs: 0, kmhSum: 0, n: 0 });
      const I = T.input;
      const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      const tick = (ts) => {
        if (!Q.on) { I.clear(); return; }
        const dt = Q.lastTs ? Math.min(0.25, (ts - Q.lastTs) / 1000) : 1 / 60; Q.lastTs = ts;
        const me = P.position(), kmh = Math.abs(me.kmh || 0), R = Q.route;
        while (Q.wp < R.length - 1 && Math.hypot(R[Q.wp][0] - me.x, R[Q.wp][1] - me.z) < 10) Q.wp++;
        const look = 6 + (kmh / 3.6) * 0.35;
        let px = me.x, pz = me.z, rem = look, i = Math.min(Q.wp, R.length - 1), tx = R[i][0], tz = R[i][1];
        for (; i < R.length; i++) { const d = Math.hypot(R[i][0] - px, R[i][1] - pz); if (d >= rem) { tx = px + ((R[i][0] - px) * rem) / d; tz = pz + ((R[i][1] - pz) * rem) / d; break; } rem -= d; px = R[i][0]; pz = R[i][1]; tx = px; tz = pz; }
        const err = wrap(Math.atan2(tx - me.x, -(tz - me.z)) - me.heading);
        let vT = 70, acc = Math.hypot(R[Math.min(Q.wp, R.length - 1)][0] - me.x, R[Math.min(Q.wp, R.length - 1)][1] - me.z);
        for (let j = Math.max(1, Q.wp); j < R.length - 1 && acc < 90; j++) {
          const a0 = Math.atan2(R[j][0] - R[j - 1][0], -(R[j][1] - R[j - 1][1])), a1 = Math.atan2(R[j + 1][0] - R[j][0], -(R[j + 1][1] - R[j][1]));
          const a = Math.abs(wrap(a1 - a0));
          const vc = (a > 1.2 ? 22 : a > 0.7 ? 32 : a > 0.35 ? 45 : 70) / 3.6;
          vT = Math.min(vT, Math.sqrt(vc * vc + 2 * 6 * Math.max(0, acc - 4)) * 3.6);
          acc += Math.hypot(R[j + 1][0] - R[j][0], R[j + 1][1] - R[j][1]);
        }
        if (Math.abs(err) > 0.5) vT = Math.min(vT, 22);
        const fx = Math.sin(me.heading), fz = -Math.cos(me.heading);
        try { for (const o of V.list()) { if (o.id === Q.vid) continue; const dx = o.x - me.x, dz = o.z - me.z; if (dx * dx + dz * dz > 1600) continue; const along = dx * fx + dz * fz, side = Math.abs(dx * -fz + dz * fx); if (along > 0 && along < 8 + kmh * 0.5 && side < 2.4) vT = Math.min(vT, Math.max(0, (along - 8) * 2.2)); } } catch { /* */ }
        I.clear();
        if (Q.recT > 0) { Q.recT -= dt; I.hold('down'); I.hold(Q.recSteer > 0 ? 'right' : 'left'); }
        else {
          if (kmh < vT - 2) I.hold('up'); else if (kmh > vT + 6) I.hold('down');
          const dead = kmh > 50 ? 0.025 : 0.05;
          if (err > dead) I.hold('right'); else if (err < -dead) I.hold('left');
          if (kmh < 2 && vT > 5) Q.stuckT += dt; else Q.stuckT = Math.max(0, Q.stuckT - dt);
          if (Q.stuckT > 2.5) { Q.recT = 1.4; Q.recSteer = -(Math.sign(err) || 1); Q.stuckT = 0; Q.recov++; }
        }
        if (Q.last) Q.dist += Math.hypot(me.x - Q.last.x, me.z - Q.last.z);
        Q.last = { x: me.x, z: me.z }; Q.kmhSum += kmh; Q.n++;
        requestAnimationFrame(tick);
      };
      Q.vid = vid;
      requestAnimationFrame(tick);
      return { vid, mode: P.mode(), routePts: route.length, lapM: Math.round(len) };
    });
    await sleep(3000);
    const a = await now(page);
    const d0 = await page.evaluate(() => window.__DR.dist);
    const samples = [];
    for (let s = 0; s < SEC; s++) { await sleep(1000); samples.push(await page.evaluate(() => { const s = window.__TC3D.api('render').stats(); return [s.calls, s.triangles]; })); }
    const b = await now(page);
    const end = await page.evaluate(() => { const Q = window.__DR; Q.on = false; const T = window.__TC3D; const r = T.state().render; return { dist: Q.dist, recov: Q.recov, avgKmh: Q.kmhSum / Math.max(1, Q.n), q: r.quality, resScale: r.resScale, pr: r.pixelRatio, auto: r.auto, hist: (r.autoHistory || []).slice(-12), gpu: r.gpu, weak: r.weak, soft: r.soft, rz: r.reversedDepth, errs: T.errors() }; });
    const { t } = await frames(page, a, b);
    const st = frameStats(t);
    const calls = samples.map((x) => x[0]), tris = samples.map((x) => x[1]);
    result.drive = { tod, aq, setup, ...st, distM: Math.round(end.dist - d0), recov: end.recov, avgKmh: r1(end.avgKmh), callsAvg: Math.round(calls.reduce((x, y) => x + y, 0) / calls.length), callsMax: Math.max(...calls), trisAvgM: +(tris.reduce((x, y) => x + y, 0) / tris.length / 1e6).toFixed(2), render: end, errors: log.errors, warnings: log.warnings.slice(0, 20) };
    console.log(`נסיעה ${tod}:00${aq ? ' aq' : ''}: fps ${st.fps} · 1% נמוך ${st.low1} · הארוך ${st.max} מ"ש · מעל 100ms: ${st.over100} · ${result.drive.distM} מ' · קריאות ${result.drive.callsAvg} (מקס' ${result.drive.callsMax}) · משולשים ${result.drive.trisAvgM}M · ${end.q}@${end.resScale} pr ${end.pr} · חילוצים ${end.recov} · שגיאות ${log.errors.length}`);
  }

  if (MODE === 'spots') {
    const rq = arg('--rq', '');
    const { shots } = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'shots', 'shots.json'), 'utf-8'));
    const only = (arg('--only', '') || '').split(',').filter(Boolean);
    const { page, log } = await open(browser, `?test&run&nosave&nomenu&tod=12${rq ? '&rq=' + rq : ''}${EXTRA}`);
    const out = [];
    for (const shot of shots.filter((s) => !only.length || only.includes(s.id))) {
      for (const when of ['day', 'night']) {
        const ok = await page.evaluate(([s, h]) => {
          const T = window.__TC3D; const R = T.api('render');
          T.input.clear(); R.setCameraOverride(null); T.setTime(h);
          const P = (a) => { const p = T.api('world').poi(a.poi); if (!p) return null; const x = p.x + (a.dx || 0), z = p.z + (a.dz || 0); return { x, y: a.y != null ? a.y : (T.api('world').heightAt(x, z) || 0) + (a.dy || 0), z }; };
          if (s.chase) {
            const p = T.api('world').poi(s.chase.poi); if (!p) return 'אין POI';
            let x = p.x, z = p.z, hh = s.chase.heading || 0;
            const nr = T.api('city').nearestRoad(x, z, 60);
            if (nr && s.chase.right != null) { let rh = nr.heading; const dd = Math.atan2(Math.sin(hh - rh), Math.cos(hh - rh)); if (Math.abs(dd) > Math.PI / 2) rh += Math.PI; hh = rh; x = nr.x + Math.cos(hh) * s.chase.right; z = nr.z + Math.sin(hh) * s.chase.right; }
            T.api('player').teleport(x, z, hh); T.input.hold('up'); return 'ok';
          }
          const a = P(s.from), b = P(s.to); if (!a || !b) return 'אין POI';
          R.setCameraOverride({ x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov: s.fov }); return 'ok';
        }, [shot, shot[when]]);
        await sleep(2500);
        const a = await now(page);
        await sleep(3000);
        const mid = await page.evaluate(() => { const s = window.__TC3D.api('render').stats(); return [s.calls, s.triangles]; });
        await sleep(3000);
        const b = await now(page);
        const { t } = await frames(page, a, b);
        const st = frameStats(t);
        out.push({ id: shot.id, when, tod: shot[when], ok, ...st, calls: mid[0], tris: mid[1] });
        console.log(`${shot.id.padEnd(14)} ${when.padEnd(5)} ${String(st.fps).padStart(5)} fps · הארוך ${st.max} · p95 ${st.p95} · קריאות ${mid[0]} · ${Math.round(mid[1] / 1000)}k${ok !== 'ok' ? ' · ' + ok : ''}`);
      }
    }
    const rs = await page.evaluate(() => { const r = window.__TC3D.state().render; return { q: r.quality, resScale: r.resScale, pr: r.pixelRatio, errs: window.__TC3D.errors() }; });
    result.spots = { rq: rq || 'default', render: rs, rows: out, errors: log.errors, warnings: log.warnings.slice(0, 20) };
    console.log(`איכות ${rs.q}@${rs.resScale} (pixelRatio ${rs.pr}) · שגיאות ${log.errors.length}`);
  }

  if (MODE === 'black') {
    const { page, log } = await open(browser, '?nosave&nomenu' + EXTRA);
    const samples = [];
    for (let s = 0; s < SEC; s++) {
      const t0 = Date.now();
      const buf = await page.screenshot({ scale: 'css' });
      samples.push(r1(blackFrac(buf) * 100));
      const w = 1000 - (Date.now() - t0); if (w > 0) await sleep(w);
    }
    const black = samples.filter((x) => x > 50).length;
    result.black = { samples, black, n: samples.length, errors: log.errors };
    console.log(`מסך שחור${EXTRA ? ' (' + EXTRA + ')' : ''}: ${black}/${samples.length} · אחוז שחור לכל דגימה: ${samples.join(' ')}`);
  }
} catch (e) {
  console.error('שגיאה:', e && e.stack ? e.stack : e);
  result.fatal = String(e && e.message ? e.message : e);
  code = 1;
} finally {
  clearInterval(saverTimer);
  result.screensaver = saver;
  await browser.close().catch(() => {});
  await server.close().catch(() => {});
}
const name = `${TAG}_${MODE}${arg('--name', '') ? '_' + arg('--name', '') : ''}.json`;
fs.writeFileSync(path.join(OUT, name), JSON.stringify(result, null, 1));
console.log(`→ ${path.join(OUT, name)} · שומר מסך: ${saver.hits} מתוך ${saver.checks} בדיקות · GPU של תהליכים אחרים: עד ${saver.foreignMax}% (${saver.gpuChecks} בדיקות)`);
process.exit(code);

// ---------- PNG → אחוז הפיקסלים השחורים (r,g,b < 12) ----------
function blackFrac(buf) {
  let p = 8, w = 0, h = 0, ct = 6, bd = 8; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p); const type = buf.toString('ascii', p + 4, p + 8); const data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); bd = data[8]; ct = data[9]; } else if (type === 'IDAT') idat.push(data); else if (type === 'IEND') break;
    p += 12 + len;
  }
  if (bd !== 8) return -1;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const bpp = ct === 6 ? 4 : ct === 2 ? 3 : ct === 4 ? 2 : 1;
  const stride = w * bpp; let prev = Buffer.alloc(stride); const cur = Buffer.alloc(stride);
  let black = 0, n = 0;
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], o = y * (stride + 1) + 1;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0; let v = raw[o + x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      cur[x] = v & 255;
    }
    if (y % 2 === 0) for (let x = 0; x < w; x += 2) { const i = x * bpp; n++; if (bpp >= 3 ? cur[i] < 12 && cur[i + 1] < 12 && cur[i + 2] < 12 : cur[i] < 12) black++; }
    prev.set(cur);
  }
  return n ? black / n : 0;
}
