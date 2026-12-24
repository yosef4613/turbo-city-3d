// מצב יציב: מ"ש לפריים — סימולציה, הכנת הפריים והגשת הציור (render), ובסוגריים בלי render, כמו ב-gate.mjs — אחרי חימום של 600 צעדים בכל תחנה. משלים את gate.mjs, שמודד 120 צעדים מיד אחרי ההגעה.
// node tests/perf/steady.mjs <בנייה א> <בנייה ב> [חזרות] — לסירוגין (א ב ב א …), רבעון תחתון: הפרעות במכונה רק מוסיפות זמן. למדידת הרעש: אותה בנייה פעמיים
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const [A, B, R = '3'] = process.argv.slice(2), STOPS = ['city_square', 'old_town_market', 'river_bridge_suspension', 'port_containers'], res = { a: {}, b: {} }, bare = { a: {}, b: {} }, sys = { a: {}, b: {} };
const med = (L) => L.slice().sort((x, y) => x - y)[Math.floor(L.length / 4)];
const run = async (dist) => {
  const server = await serve(dist, 0), br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), page = await br.newPage({ viewport: { width: 320, height: 180 } });
  await page.goto(server.url + '?test&rq=low&tod=12&seed=7'); await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 }); const out = {};
  for (const id of STOPS) out[id] = await page.evaluate((id) => {
    const T = window.__TC3D, p = T.api('world').poi(id), n = T.api('city').nearestRoad(p.x, p.z, 400) || p; T.input.clear(); T.api('player').teleport(n.x, n.z, n.heading || 0);
    for (let i = 0; i < 60; i++) T.step(10); T.timing(true); T.takeTiming(); const S = 900, F = 120; T.engine.loop.step(S, false); const u = T.takeTiming(); for (let i = 0; i < F; i++) T.step(1); /* צעד אחד וציור אחד */ const f = T.takeTiming(); T.timing(false);
    const o = {}; for (const k in u) o[k] = (u[k].u / S) * (4 / 3); for (const k in f) o[k] = (o[k] || 0) + f[k].f / F; return o; }, id);
  await br.close(); if (server.close) server.close(); return out;
};
for (let i = 0; i < +R; i++) for (const [k, d] of i % 2 ? [['b', B], ['a', A]] : [['a', A], ['b', B]]) { const o = await run(d); for (const id of STOPS) { (res[k][id] = res[k][id] || []).push(Object.values(o[id]).reduce((x, y) => x + y, 0)); (bare[k][id] = bare[k][id] || []).push(Object.entries(o[id]).reduce((x, [q, y]) => x + (q === 'render' ? 0 : y), 0)); for (const s in o[id]) ((sys[k][id] = sys[k][id] || {})[s] = sys[k][id][s] || []).push(o[id][s]); } }
for (const id of STOPS) { const a = med(res.a[id]), b = med(res.b[id]); console.log(`${id.padEnd(24)} ${a.toFixed(2)} → ${b.toFixed(2)} מ"ש  ${((b / a - 1) * 100).toFixed(0)}%  (בלי render: ${med(bare.a[id]).toFixed(2)} → ${med(bare.b[id]).toFixed(2)})  [${res.a[id].map((q) => q.toFixed(2))}] [${res.b[id].map((q) => q.toFixed(2))}]`);
  for (const s of Object.keys(sys.b[id])) { const x = med(sys.a[id][s] || [0]), y = med(sys.b[id][s]); if (Math.abs(x - y) > 0.03) console.log(`     ${s} ${x.toFixed(2)} → ${y.toFixed(2)}`); } }
process.exit(0);
