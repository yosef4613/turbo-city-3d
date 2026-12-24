#!/usr/bin/env node
// מרכז ההפצה (rooms/distribution.js) — המטרה מההתחלה עד הסוף: משמרת מיון נקייה עם המקשים, השכר, "פעם ביום", טעויות, סיום מוקדם, שיא ושמירה; החבילה האבודה והרציף.
// שימוש: TC3D_DIST=<בנייה> node tests/city/places23_distribution.mjs
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'); let pass = 0, fail = 0;
const ok = (n, c, i = '') => { c ? pass++ : fail++; console.log(`${c ? '✓' : '✗'} ${n} — ${typeof i === 'string' ? i : JSON.stringify(i)}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }), errs = []; page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || /חדרים|\[rooms\]/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(server.url + '?test&nosave&nomenu&rstill&quality=low&rq=low&tod=10'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  const ev = (f, a) => page.evaluate(f, a);
  await ev(async () => {
    const T = window.__TC3D, RM = T.api('city').rooms(), H = (window.__H = { RM, D: () => RM.R().dist, money: () => T.api('economy').money(), s: (n) => T.stepOnly(n) }); await RM.enter('distribution', { force: true });
    H.at = (id) => { const a = RM.actions().find((q) => q.id === id); RM.walkTo(a.x, a.z, 0, a.storey); H.s(3); return RM.near(); };
    H.act = (id) => { const n = H.at(id); T.input.tap('action'); H.s(3); return n; };
    // שחקן: מסתכל על החבילה הראשונה בקו ולוחץ ימינה/שמאלה. wrong(i) — לשלוח בכוונה לכלוב אחר
    H.play = (wrong = () => false, until = 1e9) => { let n = 0; while (H.D().G.on && n++ < 1500) { const G = H.D().G, l = G.items.find((q) => q.lane == null), i = G.ok + G.bad; if (i >= until) return; if (l) { const want = wrong(G.items.indexOf(l) + i) ? (l.dest + 1) % 3 : l.dest; if (G.sel !== want) T.input.tap(G.sel < want ? 'right' : 'left'); } H.s(6); } };
  });
  let r = await ev(() => { const H = window.__H, m0 = H.money(), a = H.D().sim.s; H.s(60); const near = H.act('shift'); H.s(20); return { m0, near, on: H.D().G.on, moving: H.D().sim.s !== a, parcels: H.D().sim.list.length, lanes: H.D().G.lanes.map((l) => l.id) }; });
  ok('הלולאה נוסעת, ו-F ליד העמדה מתחיל משמרת', r.near === 'shift' && r.on && r.moving && r.parcels > 8 && new Set(r.lanes).size === 3, r); const m0 = r.m0;
  r = await ev(() => { const H = window.__H, T = window.__TC3D; H.play(); H.s(5); const s = !!H.RM.R()._sheet, G = H.D().G; H.s(30); T.input.tap('action'); H.s(20); return { ok: G.ok, bad: G.bad, money: H.money(), slip: s, closed: !H.RM.R()._sheet, locked: H.RM.R().locked, mem: { ...H.RM.mem('distribution') } }; });
  ok('משמרת נקייה: 24/24, שכר 24×12+60', r.ok === 24 && r.bad === 0 && r.money - m0 === 348, { ok: r.ok, bad: r.bad, got: r.money - m0 }); ok('תלוש שנפתח ונסגר ב-F, והשליטה חוזרת', r.slip && r.closed && !r.locked, r); ok('השיא נשמר', r.mem.best === 24 && r.mem.n === 1, r.mem);
  r = await ev(() => { const H = window.__H, m = H.money(); H.act('shift'); H.s(10); return { on: H.D().G.on, same: H.money() === m }; }); ok('משמרת שנייה באותו יום — לא', !r.on && r.same, r);
  r = await ev(() => { const H = window.__H, T = window.__TC3D, m = H.money(); { const C = H.RM.R().ctx.clock; C.set(9, C.day + 1); H.s(3); } H.act('shift'); H.play((i) => i % 4 === 3, 8); const G = H.D().G, a = { ok: G.ok, bad: G.bad }; T.input.tap('use'); H.s(5); const on = H.D().G.on; H.s(30); T.input.tap('action'); H.s(20); return { ...a, on, got: H.money() - m, best: H.RM.mem('distribution').best, last: H.RM.mem('distribution').last }; });
  ok('למחרת: טעויות מנכות, E מסיים מוקדם, בלי בונוס, והשיא נשאר', !r.on && r.bad >= 1 && r.got === r.last.ok * 12 - r.last.bad * 6 && r.best === 24, r);
  r = await ev(() => { const H = window.__H, m = H.money(); H.at('mystery'); const d = H.RM.R().ctx.clock.day, a = [0, 1, 2, 3, 4, 5][(d * 5 + 1) % 6], n = H.D().AREAS[a].name; H.act('mystery'); const c = H.RM.choose(new RegExp('^' + n + '$')); H.s(5); const g = H.money() - m; H.act('mystery'); return { n, c, g, menu2: !!H.RM.menu() }; }); ok('החבילה בלי הכתובת: ₪40, פעם ביום', r.c && r.g === 40 && !r.menu2, r);
  r = await ev(() => { const H = window.__H, m = H.money(); for (let i = 0; i < 3; i++) { H.act('loadbox'); H.act('putbox'); H.s(70); } return { g: H.money() - m }; }); ok('שלושה ארגזים לטנדר: טיפ ₪30', r.g === 30, r);
  r = await ev(async () => { const H = window.__H, T = window.__TC3D; T.save('p23'); H.RM.mem('distribution').best = 0; T.load('p23'); T.step(5); await new Promise((q) => setTimeout(q, 80)); T.step(5); return { best: H.RM.mem('distribution').best, day: H.RM.mem('distribution').day, inside: H.RM.inside() }; }); ok('שמירה וטעינה', r.best === 24 && !r.inside, r);
  ok('בלי שגיאות', !errs.length, errs.slice(0, 3).join(' | '));
} finally { await browser.close(); server.close && server.close(); }
console.log(`\n${pass}/${pass + fail}`); process.exit(fail ? 1 : 0);
