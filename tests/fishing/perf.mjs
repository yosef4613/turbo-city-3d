#!/usr/bin/env node
// כמה הדיג עולה למעבד, מול אותו משחק בלי הדיג: ליד המזח, ליד הבריכה ובמרכז העיר, כשלא דגים; ובנוסף בזמן דיג.
// ארבעה דפדפנים בסדר לפני, אחרי, אחרי, לפני, והמדידות לסירוגין: דפדפן שנפתח מאוחר יוצא איטי יותר גם באותה בנייה (נמדד), וכך זה מתקזז.
// התוצאה: ממוצע החציונים של שני הדפדפנים. בקרה: להריץ עם אותה בנייה פעמיים — ההפרש שיוצא הוא הרעש.
// node tests/fishing/perf.mjs <בנייה לפני> <בנייה אחרי> [--q=low] [--rounds=5]
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const [A, B] = process.argv.slice(2).filter((a) => !a.startsWith('--')), opt = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `=${d}`).split('=')[1], Q = opt('q', 'low'), ROUNDS = +opt('rounds', 5);
const med = (L) => { const s = [...L].sort((x, y) => x - y); return s[s.length >> 1]; };
async function boot(dir) {
  const server = await serve(path.resolve(dir), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] }), page = await browser.newPage({ viewport: { width: 160, height: 90 } });
  await page.goto(`${server.url}?test&nosave&nomenu&blur=0&seed=7&tod=12&rq=${Q}`); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
  await page.evaluate(() => { const T = window.__TC3D; T.api('player').exit(); T.engine.loop.step(150, false); });
  return { page, close: async () => { await browser.close(); server.close(); } };
}
const go = (g, x, z, h) => g.page.evaluate(([a, b, c]) => { const T = window.__TC3D; T.api('player').teleport(a, b, c); for (let i = 0; i < 20; i++) T.engine.loop.step(30, true); }, [x, z, h]);
const one = (g) => g.page.evaluate(() => {
  const T = window.__TC3D, L = T.engine.loop, R = T.api('render').renderer(), sum = (t, k) => Object.values(t).reduce((a, v) => a + (v[k] || 0), 0); if (window.gc) window.gc();
  T.timing(true); T.takeTiming(); L.step(400, false); const u = T.takeTiming(); let calls = 0, tris = 0; for (let i = 0; i < 16; i++) { L.step(0, true); calls += R.info.render.calls; tris += R.info.render.triangles; } const f = T.takeTiming(); T.timing(false);
  return { step: sum(u, 'u') / 400, frame: sum(f, 'f') / 16, fishU: ((u.fishing || {}).u || 0) / 400, fishF: ((f.fishing || {}).f || 0) / 16, calls: calls / 16, tris: tris / 16 };
});
const G4 = [await boot(A), await boot(B), await boot(B), await boot(A)], SIDE = [0, 1, 1, 0], G = [G4[0], G4[1]], F = (n, d = 2) => n.toFixed(d);
console.log(`איכות ${Q} · חציון של ${ROUNDS} מדידות לסירוגין · מ"ש\n${'מקום'.padEnd(18)}| צעד לפני → אחרי | פריים לפני → אחרי | קריאות | אלפי משולשים | הדיג עצמו (צעד/פריים)`);
for (const [name, x, z, h] of [['המזח', 862, 1139.5, 0], ['קצה המזח', 846, 1050, -1.57], ['הבריכה', 1222, 1017, 1.57], ['מזח הדיג', 850, 1590, -1.57], ['מרכז העיר', 1500, 1500, 0]]) {
  const r = [[], [], [], []]; for (const g of G4) await go(g, x, z, h);
  for (let k = 0; k < ROUNDS; k++) for (const i of k % 2 ? [3, 2, 1, 0] : [0, 1, 2, 3]) r[i].push(await one(G4[i]));
  const M4 = r.map((L) => Object.fromEntries(Object.keys(L[0]).map((k) => [k, med(L.map((q) => q[k]))]))), m = [0, 1].map((s) => { const L = M4.filter((_, i) => SIDE[i] === s); return Object.fromEntries(Object.keys(L[0]).map((k) => [k, (L[0][k] + L[1][k]) / 2])); });
  console.log(`${name.padEnd(18)}| ${F(m[0].step)} → ${F(m[1].step)} | ${F(m[0].frame)} → ${F(m[1].frame)} | ${F(m[0].calls, 0)} → ${F(m[1].calls, 0)} | ${F(m[0].tris / 1000, 0)} → ${F(m[1].tris / 1000, 0)} | ${F(m[1].fishU, 4)} / ${F(m[1].fishF, 4)}`);
}
// בזמן דיג (רק בבנייה החדשה): ממתינים לנשיכה במזח
if (A !== B) { const g = G[1]; await go(g, 841.5, 1050, -1.57); await g.page.evaluate(() => window.__TC3D.api('fishing').load().then(() => 1));
const r0 = await one(g); await g.page.evaluate(async () => { const T = window.__TC3D, I = T.input, L = T.engine.loop; T.api('fishing').start('marina_1'); await T.api('fishing').load(); await new Promise((r) => setTimeout(r, 200)); L.step(60, true); for (let i = 0; i < 5 && !['wait', 'bite'].includes(T.api('fishing').state().phase); i++) { L.step(90, false); I.hold('action'); L.step(40, false); I.release('action'); L.step(150, false); } });
const W = []; for (let k = 0; k < 3; k++) W.push(await g.page.evaluate(() => { const T = window.__TC3D, L = T.engine.loop; T.timing(true); T.takeTiming(); L.step(60, false); const u = T.takeTiming(); for (let i = 0; i < 16; i++) L.step(0, true); const f = T.takeTiming(); T.timing(false); return { ph: T.api('fishing').state().phase, u: ((u.fishing || {}).u || 0) / 60, f: ((f.fishing || {}).f || 0) / 16 }; }));
console.log(`בזמן דיג (${W.map((q) => q.ph).join(', ')}): הדיג עצמו ${F(med(W.map((q) => q.u)), 3)} מ"ש לצעד, ${F(med(W.map((q) => q.f)), 3)} מ"ש לפריים (לפני הדיג באותו מקום: ${F(r0.fishU, 4)} / ${F(r0.fishF, 4)})`); }
for (const q of G4) await q.close();
