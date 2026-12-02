#!/usr/bin/env node
// [סבב 7, פרק 2, סוכן C] ביצועים באירועים של פרק 2 (גרסה של tests/perf/r6-flow/spike.mjs שעוקבת אחרי האירועים):
// התחלת משימה, הופעת דמות בשיחת scene, הספירה והזינוק (היריב, ניקוי קו הזינוק), מעבר שער, סיום מירוץ ומסך ההצלחה,
// ההתקנה במוסך, הקפיצה למסלול המירוצים, המעבר ללילה (m10), שמירה וטעינה.
// לכל פריים (1–2 צעדי סימולציה, קצב 45 fps): זמן קיר performance.now סביב T.step (כולל הציור), CPU של המשחק
// (Σupdate + Σframe בלי ה-frame של render — T.timing/T.takeTiming), הציור (render.frame), והמערכות הכבדות. פריים שעובר
// את הסף — Profiler של CDP: הפונקציות הכבדות (זמן עצמי) עם קובץ המקור.
// צריך בנייה בלי כיווץ: npx vite build --minify false --outDir /tmp/ch2/C/dist-nomin ואז TC3D_DIST=/tmp/ch2/C/dist-nomin
// שימוש: TC3D_DIST=… node tests/chapters/ch2/persist/spike_ch2.mjs [--min=40] [--prof] [--only=race,install]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../../../tools/serve.mjs';
import { DIST, OUT, arg } from './lib.mjs';
import os from 'node:os';

const MIN = Number(arg('--min', 40));
const PROF = !!arg('--prof', false);
const ONLY = arg('--only', '') ? String(arg('--only', '')).split(',') : null;
const W = Number(arg('--w', 320)), H = Number(arg('--h', 180));
const marks = new Map();
for (const f of fs.readdirSync(path.join(DIST, 'assets')).filter((x) => x.endsWith('.js'))) {
  const m = []; fs.readFileSync(path.join(DIST, 'assets', f), 'utf8').split('\n').forEach((l, i) => { const r = /^\/\/ (src\/\S+)/.exec(l); if (r) m.push([i + 1, r[1]]); }); marks.set(f, m);
}
const srcOf = (url, line) => { const f = (url || '').split('/').pop(); const m = marks.get(f); if (!m || !m.length) return f || '(native)'; let s = f; for (const [i, p] of m) { if (i <= line) s = p; else break; } return s.replace(/^src\/systems\//, '') + ':' + line; };
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
const tl = Date.now();
await page.goto(server.url + '?test&rstill&nosave&tod=9');
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
console.log(`עלה ב-${((Date.now() - tl) / 1000).toFixed(0)} שנ' · עומס המכונה ${os.loadavg().map((x) => x.toFixed(1)).join('/')}`);
const cdp = await page.context().newCDPSession(page);
await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 250 });
const ev = (fn, a) => page.evaluate(fn, a);

// עזרים בדף
await ev(() => {
  const T = window.__TC3D;
  window.__h = {
    M: T.api('missions'), P: T.api('player'), V: T.api('vehicles'), C: T.api('city'), W: T.api('world'),
    near(t, back = 30) { const n = this.C.nearestRoad(t.x, t.z, 200) || { x: t.x, z: t.z, heading: 0 }; const h = n.heading || 0; const vid = this.P.vehicle(); const pose = { x: n.x - Math.sin(h) * back, z: n.z + Math.cos(h) * back, heading: h }; if (vid) this.V.teleport(vid, pose); else this.P.teleport(pose.x, pose.z, h); },
    key() { const a = this.M.active(); return a ? a.id + '/' + a.stepId + '/' + (a.phase || '') : '-'; },
  };
  // לכל פריים: קיר + CPU + ציור + מערכות
  window.__frame = (k, pre) => {
    const T = window.__TC3D;
    if (pre) pre();
    const t0 = performance.now();
    T.step(k);
    const wall = performance.now() - t0;
    const tm = T.takeTiming();
    let u = 0, fr = 0, rf = 0;
    for (const s in tm) { u += tm[s].u; if (s === 'render') rf = tm[s].f; else fr += tm[s].f; }
    const top = Object.entries(tm).map(([s, v]) => [s, +(v.u + (s === 'render' ? 0 : v.f)).toFixed(1)]).sort((a, b) => b[1] - a[1]).slice(0, 3);
    return { wall: +wall.toFixed(1), cpu: +(u + fr).toFixed(1), render: +rf.toFixed(1), top, key: window.__h.key() };
  };
});

const results = []; // {event, frames, worstCpu, worstWall, who}
let acc = 0;
// n פריימים; pre — קוד בדף לפני הפריים הראשון (האירוע עצמו). מחזיר את הפריים הגרוע עם הפרופיל
async function frames(event, n, preFirst = null, { every = null } = {}) {
  if (ONLY && !ONLY.some((o) => event.includes(o))) { if (preFirst) await ev(preFirst); return null; }
  await ev(() => { window.__TC3D.timing(true); window.__TC3D.takeTiming(); });
  let worst = null, worstW = null;
  const all = [];
  for (let f = 0; f < n; f++) {
    acc += 60 / 45; const k = Math.floor(acc); acc -= k;
    if (PROF) await cdp.send('Profiler.start');
    const pre = f === 0 ? preFirst : every;
    const r = await page.evaluate(([k, src]) => window.__frame(k, src ? new Function('return (' + src + ')()') : null), [k, pre ? pre.toString() : null]);
    let prof = null;
    if (PROF) {
      const { profile } = await cdp.send('Profiler.stop');
      if (r.cpu >= MIN || r.wall >= 100) {
        const cnt = new Map(); for (const sid of profile.samples) cnt.set(sid, (cnt.get(sid) || 0) + 1);
        const agg = new Map(); let tot = 0;
        for (const nd of profile.nodes) {
          const c = cnt.get(nd.id) || 0; if (!c || /^\((idle|program)\)$/.test(nd.callFrame.functionName)) continue;
          tot += c;
          const k2 = `${nd.callFrame.functionName || '(anon)'} @ ${srcOf(nd.callFrame.url, nd.callFrame.lineNumber + 1)}`;
          agg.set(k2, (agg.get(k2) || 0) + c);
        }
        prof = [...agg].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k3, v]) => `${(100 * v / tot).toFixed(0)}% ${k3}`);
      }
    }
    r.f = f; r.prof = prof;
    all.push(r);
    if (!worst || r.cpu > worst.cpu) worst = r;
    if (!worstW || r.wall > worstW.wall) worstW = r;
  }
  await ev(() => window.__TC3D.timing(false));
  const over = all.filter((r) => r.cpu > 100).length, overW = all.filter((r) => r.wall > 100).length;
  const res = { event, n, worst, worstW, overCpu100: over, overWall100: overW, p50cpu: all.map((r) => r.cpu).sort((a, b) => a - b)[Math.floor(n / 2)], p50wall: all.map((r) => r.wall).sort((a, b) => a - b)[Math.floor(n / 2)] };
  results.push(res);
  console.log(`\n■ ${event} (${n} פריימים): CPU מרבי ${worst.cpu} מ"ש [#${worst.f} ${worst.top.map((x) => x.join(' ')).join(', ')}] · קיר מרבי ${worstW.wall} (ציור ${worstW.render}) [#${worstW.f}] · p50 CPU ${res.p50cpu} / קיר ${res.p50wall} · >100 CPU: ${over} · >100 קיר: ${overW} · ${worst.key}`);
  for (const r of all.filter((x) => x.prof)) { console.log(`   #${r.f} CPU ${r.cpu} קיר ${r.wall} ציור ${r.render}: ${r.top.map((x) => x.join(' ')).join(', ')}`); for (const l of r.prof) console.log('      ' + l); }
  return res;
}

try {
  // הגעה לפרק 2
  await ev(() => {
    const T = window.__TC3D, h = window.__h;
    for (const id of ['m01', 'm02', 'm03', 'm04', 'm05']) { h.M.start(id, { force: true }); T.step(5); h.M.complete(); T.step(5); }
    const p = h.W.poi('garage_turbo'); const n = h.C.nearestRoad(p.x, p.z, 200);
    const vid = h.V.spawn('oldpickup', { x: n.x, z: n.z, heading: n.heading || 0 }, { driver: 'none' }); T.step(2); h.P.teleport(n.x + 3, n.z, 0); T.step(3); h.P.enter(vid); T.step(60);
    for (let i = 0; i < 50 && !h.M.available().some((a) => a.id === 'm06'); i++) T.step(60);
  });
  await frames('נסיעה רגילה (בסיס, ליד המוסך)', 60);
  // 1. התחלת משימה (m06 — G)
  await frames('התחלת משימה m06 (G)', 30, () => { window.__h.M.trigger('G'); });
  // 2. שיחת scene — שוקי מופיע
  await ev(() => { const h = window.__h; h.near(h.M.active().target, 30); window.__TC3D.step(5); });
  await frames('הגעה לטיילת → שיחה עם שוקי (הופעת הדמות)', 60, () => { const h = window.__h; const t = h.M.active().target; const vid = h.P.vehicle(); h.V.teleport(vid, { x: t.x, z: t.z, heading: 0 }); });
  await ev(() => { const h = window.__h; for (let i = 0; i < 120 && h.M.active().stepId === 'm06.s2'; i++) window.__TC3D.step(30); });
  // 3. קו הזינוק → הספירה (היריב נוצר, ניקוי התנועה) → זינוק
  await ev(() => { const h = window.__h; const a = h.M.active(); h.near(a.target, 40); window.__TC3D.step(10); });
  await frames('קו הזינוק: הופעת היריב והספירה (setup)', 60, () => { const h = window.__h; const t = h.M.active().target; h.V.teleport(h.P.vehicle(), { x: t.x, z: t.z + 5, heading: 0 }); });
  await ev(() => { const h = window.__h; for (let i = 0; i < 20 && h.M.active().phase === 'count'; i++) window.__TC3D.step(10); });
  await ev(() => window.__TC3D.input.hold('up'));
  await frames('הזינוק: 3 שניות ראשונות של המירוץ (היריב, ה-AI, השערים)', 135);
  // 4. מעברי שערים: הרכב מוקפץ לשער הבא (קיצור למדידה) — כל שער פריים אירוע
  for (let g = 0; g < 3; g++) {
    await frames(`מעבר שער ${g + 1}`, 20, () => { const h = window.__h; const t = h.M.active().target; if (t) h.V.teleport(h.P.vehicle(), { x: t.x, z: t.z, heading: 0 }); });
  }
  await frames('המירוץ באמצע (יריב + שערים), 6 שניות', 270);
  // 5. סיום המירוץ: כל השערים → race:finished → מסך ההצלחה
  await ev(() => { const h = window.__h; let guard = 0; while (guard++ < 40) { const a = h.M.active(); if (!a || a.phase !== 'run') break; const cps = a.objective.match(/נקודה (\d+)\/(\d+)/); if (cps && +cps[1] >= +cps[2]) break; h.V.teleport(h.P.vehicle(), { x: a.target.x, z: a.target.z, heading: 0 }); window.__TC3D.step(3); } });
  await frames('השער האחרון → סיום המירוץ ומסך ההצלחה', 90, () => { const h = window.__h; const a = h.M.active(); if (a && a.target) h.V.teleport(h.P.vehicle(), { x: a.target.x, z: a.target.z, heading: 0 }); });
  await ev(() => window.__TC3D.input.clear());
  await ev(() => { const h = window.__h; if (h.M.active()) h.M.complete(); window.__TC3D.step(10); });
  // 6. שמירה (כמו השמירה האוטומטית בסוף משימה) וטעינה
  await frames('שמירה אוטומטית (save auto) — פריים השמירה', 10, () => { window.__TC3D.save('auto'); });
  await frames('טעינה (load) במקום — פריים הטעינה ואחריו', 30, () => { window.__TC3D.load('auto'); });
  // טעינה כשהשחקן רחוק מהמקום השמור (כמו "טען" בטלפון אחרי נסיעה): הקפצה 700 מ', 2 שנ', ואז load
  await ev(() => { const h = window.__h; const v = h.V.get(h.P.vehicle()); h.near({ x: v.x + 700, z: v.z }, 0); for (let i = 0; i < 4; i++) window.__TC3D.step(30); });
  await frames('טעינה (load) 700 מ\' מהמקום השמור — פריים הטעינה ואחריו', 30, () => { window.__TC3D.load('auto'); });
  // 7. m07 — שיחה עם שמואל ומנשה + עליית המטופל
  await ev(() => { const h = window.__h; for (let i = 0; i < 60 && !h.M.available().some((a) => a.id === 'm07'); i++) window.__TC3D.step(60); h.M.trigger('G'); window.__TC3D.step(5); h.near(h.M.active().target, 30); window.__TC3D.step(5); });
  await frames('הגעה לשוק → שיחה עם שמואל (הופעת הדמויות)', 60, () => { const h = window.__h; const t = h.M.active().target; h.V.teleport(h.P.vehicle(), { x: t.x, z: t.z, heading: 0 }); });
  await ev(() => { const h = window.__h; for (let i = 0; i < 120 && h.M.active() && h.M.active().stepId === 'm07.s2'; i++) window.__TC3D.step(30); });
  await frames('איסוף המטופל (onPickup)', 40, () => { const h = window.__h; const t = h.M.active().target; h.V.teleport(h.P.vehicle(), { x: t.x, z: t.z, heading: 0 }); });
  await ev(() => { const h = window.__h; if (h.M.active()) h.M.complete(); window.__TC3D.step(10); });
  // 8. m08 — ההתקנה במוסך והקפיצה למסלול
  await ev(() => { const h = window.__h; for (let i = 0; i < 60 && !h.M.available().some((a) => a.id === 'm08'); i++) window.__TC3D.step(60); h.M.trigger('G'); window.__TC3D.step(5); });
  await ev(() => { const h = window.__h; let g = 0; while (g++ < 12) { const a = h.M.active(); if (!a || a.stepId === 'm08.s3') break; h.V.teleport(h.P.vehicle(), { x: a.target.x, z: a.target.z, heading: 0 }); window.__TC3D.step(20); } });
  await frames('ההתקנה במוסך (תחילת ההמתנה, השליטה ננעלת)', 40, () => { const h = window.__h; const a = h.M.active(); if (a && a.target) h.V.teleport(h.P.vehicle(), { x: a.target.x, z: a.target.z, heading: 0 }); });
  await ev(() => { const h = window.__h; for (let i = 0; i < 80 && h.M.active() && h.M.active().stepId === 'm08.s3'; i++) window.__TC3D.step(30); });
  await frames('G — קפיצה למסלול המירוצים (fade + טלפורט)', 40, () => { window.__h.M.trigger('G'); });
  await frames('קו הזינוק במסלול המירוצים (setup)', 40, () => { const h = window.__h; const t = h.M.active().target; h.V.teleport(h.P.vehicle(), { x: t.x, z: t.z, heading: t.heading || 0 }); });
  await ev(() => { const h = window.__h; if (h.M.active()) h.M.complete(); window.__TC3D.step(10); for (let i = 0; i < 80 && !h.M.available().some((a) => a.id === 'm09'); i++) window.__TC3D.step(60); h.M.start('m09', { force: true }); window.__TC3D.step(5); h.M.complete(); window.__TC3D.step(5); });
  // 9. m10 — המעבר ללילה
  await ev(() => { const h = window.__h; window.__TC3D.setTime(10); for (let i = 0; i < 80 && !h.M.available().some((a) => a.id === 'm10'); i++) window.__TC3D.step(60); h.M.trigger('G'); window.__TC3D.step(5); h.M.start('m10', { force: true, from: 2 }); window.__TC3D.step(30); });
  await frames('m10: G — דילוג ללילה (fade, השעון, תאורת הלילה)', 90, () => { window.__h.M.trigger('G'); });
  await frames('נסיעה בלילה (בסיס)', 60);
} catch (e) { console.error(e); }
console.log(`\nעומס המכונה בסוף: ${os.loadavg().map((x) => x.toFixed(1)).join('/')}`);
console.log('\nסיכום (אירוע → CPU מרבי / קיר מרבי):');
for (const r of results) console.log(`  ${r.event}: CPU ${r.worst.cpu} (${r.worst.top.map((x) => x.join(' ')).join(', ')}) · קיר ${r.worstW.wall} (ציור ${r.worstW.render}) · פריימים >100: CPU ${r.overCpu100}, קיר ${r.overWall100}`);
if (errs.length) console.log('שגיאות:', errs.slice(0, 4).join(' | '));
fs.writeFileSync(path.join(OUT, 'spike_ch2.json'), JSON.stringify(results, null, 1));
await browser.close(); await server.close();
