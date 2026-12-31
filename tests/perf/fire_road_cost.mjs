#!/usr/bin/env node
// כמה עולה שריפה פעילה ליד השחקן, וכמה עולה הפתעת דרך — מול אותה נקודה בדיוק בלי כלום (3.2). מעבד לפריים, קריאות ציור ומשולשים.
// לסירוגין: בלי, עם, בלי. קריאות ה-GL מבוטלות (כמו cpu_ab.mjs) — הכרטיס לא נמדד. להריץ לבד על המכונה.
//   node tests/perf/fire_road_cost.mjs [תיקיית בנייה] [--q low] [--k 3] [--n 240] [--shows=house,duck,…]
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const av = process.argv.slice(2), arg = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d), Q = arg('--q', 'low'), K = +arg('--k', 3), N = +arg('--n', 240), only = ((av.find((a) => a.startsWith('--shows=')) || '').slice(8) || '').split(',').filter(Boolean);
const srv = await serve(av[0] && !av[0].startsWith('--') ? av[0] : process.env.TC3D_DIST || 'dist', 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } }); page.setDefaultTimeout(900000); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(() => { const G = WebGL2RenderingContext.prototype; for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear', 'blitFramebuffer']) G[n] = function () {}; const ge = G.getExtension; G.getExtension = function (n) { const e = ge.call(this, n); if (e && n === 'WEBGL_multi_draw' && !e.__off) { e.__off = 1; for (const k in Object.getPrototypeOf(e)) if (/^multiDraw/.test(k)) e[k] = function () {}; } return e; }; });
await page.goto(`${srv.url}?test&realidle&nomenu&nosave&rsoft=0&rq=${Q}&tod=12&seed=3`); await page.waitForFunction(() => document.body.dataset.state === 'ready');
const ev = (f, a) => page.evaluate(f, a);
await ev((K) => {
  const T = window.__TC3D, A = T.api, R = A('render').renderer(), P = A('player'), V = A('vehicles');
  window.H = { T, P, V, L: A('life'), F: () => A('traffic').fire(), roads: A('world').data().roads.edges };
  H.meas = (n) => { const st = [], rn = []; let calls = 0, tris = 0; const I = R.info, was = I.autoReset; I.autoReset = false; for (let i = 0; i < n; i++) { I.reset(); const a = performance.now(); T.stepOnly(K); const b = performance.now(); T.render(); const c = performance.now(); st.push(b - a); rn.push(c - b); calls += I.render.calls; tris += I.render.triangles; } I.autoReset = was; return { st, rn, calls: calls / n, tris: tris / n }; };
  // מצלמה קבועה: אותה תמונה בדיוק עם ובלי
  H.cam = (x, z, d, y) => { const p = P.position(), dx = p.x - x, dz = p.z - z, l = Math.hypot(dx, dz) || 1, g = A('world').heightAt(x, z), k = l + 7; A('render').setCameraOverride({ x: x + (dx / l) * k, y: g + y, z: z + (dz / l) * k, lx: x, ly: g + d, lz: z }); };
  H.face = (x, z) => { const p = P.position(), h = Math.atan2(x - p.x, -(z - p.z)); const v = P.vehicle(); if (v) V.teleport(v, { x: p.x, z: p.z, heading: h }); else P.teleport(p.x, p.z, h); };
}, K);
const q = (a, k) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(k * a.length))], avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const line = (n, M) => { const f = M.flatMap((m) => m.st.map((x, i) => x + m.rn[i])); console.log(`${n.padEnd(26)} ממוצע ${avg(f).toFixed(2)} · חציון ${q(f, 0.5).toFixed(2)} · p95 ${q(f, 0.95).toFixed(2)} · מרבי ${q(f, 1).toFixed(1)} | סימולציה ${avg(M.flatMap((m) => m.st)).toFixed(2)} ציור ${avg(M.flatMap((m) => m.rn)).toFixed(2)} | קריאות ${avg(M.map((m) => m.calls)).toFixed(0)} · משולשים ${Math.round(avg(M.map((m) => m.tris)) / 1000)}K`); return avg(f); };
const meas = (n = N) => ev((n) => H.meas(n), n);

// ---------- שריפה: השחקן עומד ברחוב, 26 מ' מהבניין, ומסתכל אליו ----------
console.log(`שריפה (${Q}, ${K} צעדים לפריים):`);
const at = await ev(() => { if (H.P.mode() === 'drive') H.P.exit(true); H.P.teleport(1335, 1832, 0); H.T.stepOnly(60); for (let i = 0; i < 40 && !H.F().state(); i++) H.F().start(1335, 1832, 40, 260); const s = H.F().state(); if (!s) return null; const h = s.halt, x = h.x - h.tx * 20, z = h.z - h.tz * 20; H.P.teleport(x, z, 0); H.T.stepOnly(4); H.face(s.x, s.z); H.cam(s.x, s.z, 5, 4); H.T.stepOnly(60); return { x, z, fx: s.x, fz: s.z, id: s.id }; });
if (!at) { console.log('✗ לא נמצאה שריפה'); process.exit(1); }
const go = (p, max) => ev(async ([p, max]) => { for (let i = 0; i < max * 6; i++) { H.T.stepOnly(10); const s = H.F().state(); if (!s || p.includes(s.phase)) return s && s.phase; if (i % 20 === 0) await new Promise((r) => setTimeout(r, 0)); } return 'timeout'; }, [p, max]);
await meas(60); const F = {}; F.drive = await meas(N / 2); const ph = await go(['fight'], 140); await ev((a) => { H.P.teleport(a.x, a.z, 0); H.T.stepOnly(4); H.face(a.fx, a.fz); H.T.stepOnly(60); }, at); F.fight = await meas();
const st = await ev(() => H.F().state()); await ev(() => { H.F().clear(); H.F().setNext(9e5); H.T.stepOnly(240); }); await ev((a) => { H.P.teleport(a.x, a.z, 0); H.T.stepOnly(64); }, at); F.none = await meas(); F.none2 = await meas();
line('בדרך (הכבאית נוסעת)', [F.drive]); const a1 = line('הכבאים מכבים', [F.fight]), a0 = line('אותה נקודה, בלי שריפה', [F.none, F.none2]); console.log(`תוספת בשיא: ${(a1 - a0).toFixed(2)} מ"ש  (שלב ${ph}, חום ${JSON.stringify(st && st.heat)})`);

// ---------- הפתעות: הרכב עומד לפני ההפתעה, פעם איתה ופעם בלעדיה ----------
console.log('\nהפתעות דרך:');
const ids = (await ev(() => H.L.roadList().map((s) => s.id))).filter((i) => !only.length || only.includes(i)); const W = [], O = [];
await ev(() => { H.runs = H.roads.filter((e) => !e.bridge && ['avenue', 'street'].includes(e.cls) && e.pts.length > 1).map((e) => { let len = 0; for (let i = 1; i < e.pts.length; i++) len += Math.hypot(e.pts[i][0] - e.pts[i - 1][0], e.pts[i][1] - e.pts[i - 1][1]); const [a, b] = e.pts; return { x: a[0], z: a[1], h: Math.atan2(b[0] - a[0], -(b[1] - a[1])), len }; }).filter((q) => q.len > 260);
  H.put = (x, z, h) => { const o = H.P.vehicle(); if (o) { H.P.exit(true); H.T.stepOnly(2); H.V.despawn(o); } H.P.teleport(x, z, h); H.T.stepOnly(2); const v = H.V.spawn('sedan', { x, z, heading: h }); H.P.enter(v, true); H.T.stepOnly(20); }; });
for (const id of ids) {
  const r = await ev((id) => { H.L.roadEnd(); for (let k = 0; k < H.runs.length; k++) { const q = H.runs[(k * 13 + 5) % H.runs.length]; H.put(q.x + Math.cos(q.h) * 2.4, q.z + Math.sin(q.h) * 2.4, q.h); if (!H.L.roadStart(id)) continue; H.T.stepOnly(2); const a = H.L.road().at; if (!a) continue; const p = { ...H.P.position() }, d = Math.hypot(a.x - p.x, a.z - p.z) || 1, k2 = Math.max(0, d - 32) / d; H.put(p.x + (a.x - p.x) * k2, p.z + (a.z - p.z) * k2, Math.atan2(a.x - p.x, -(a.z - p.z))); H.T.stepOnly(30); const s = H.L.road(); if (s.id && s.shown && s.at && s.near < 70) { H.cam(s.at.x, s.at.z, 1.5, 3.5); return { near: Math.round(s.near) }; } H.L.roadEnd(); } return null; }, id);
  if (!r) { console.log(`${id}: לא נמצא מקום`); continue; }
  await meas(N / 3); // חימום: העיר מסביב לרכב שהועבר נטענת
  const w = await meas(N / 2), still = await ev(() => H.L.road().id); await ev(() => { H.L.roadEnd(); H.T.stepOnly(30); }); const o = await meas(N / 2); W.push(w); O.push(o);
  const f = (m) => avg(m.st) + avg(m.rn); console.log(`${id.padEnd(9)} ${r.near} מ' · איתה ${f(w).toFixed(2)} · בלעדיה ${f(o).toFixed(2)} · קריאות ${w.calls.toFixed(0)} / ${o.calls.toFixed(0)}${still ? '' : ' (נגמרה באמצע)'}`);
}
if (W.length) { const b1 = line('עם הפתעה, כולן', W), b0 = line('אותן נקודות, בלי', O); console.log(`תוספת: ${(b1 - b0).toFixed(2)} מ"ש`); }
if (errs.length) console.log('שגיאות:', errs.slice(0, 3).join(' | ')); await browser.close(); process.exit(errs.length ? 1 : 0);
