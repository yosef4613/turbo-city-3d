#!/usr/bin/env node
// הבית החי (home/life): מטבח מקצה לקצה דרך המקשים, שולחן ונרות לפי השעון, בלי דליפות ובלי שגיאות.
// שימוש: node tests/home/life.mjs --no-build (TC3D_DIST — הבנייה)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0), page = await browser.newPage({ viewport: { width: 480, height: 270 } }); page.setDefaultTimeout(180000);
const errors = []; page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(server.url + '?test&nosave&nomenu&quality=low'); await page.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''), null, { timeout: 180000 });
await page.evaluate(() => {
  const T = window.__TC3D, H = T.api('home'), L = T.engine.loop; if (T.api('player').mode() === 'drive') { T.api('player').exit(); T.step(120); }
  window.G = {
    T, H, life: () => H.life(), warn: [],
    in(l, tod = 11, day = 2, e = l) { if (H.inside()) H.exit(); H.setLevels(e, l); L.step(2, false); T.setTime(tod, day, true); const f = H.info(); T.api('player').teleport(f.door.x, f.door.z, 0); L.step(4, false); H.enter(); L.step(3, false); return H.inside(); },
    at(k) { const a = H.interior().actions.find((q) => q.act === k || q.k === k); if (!a) return false; H.walkTo(a.x, a.z, 0, a.f); L.step(3, false); return true; },
    tap(a = 'action') { T.input.tap(a); L.step(2, false); },
    run(sec, until, tap) { for (let i = 0; i < sec * 30; i++) { if (tap && i % 18 === 9) T.input.tap('action'); L.step(2, false); if (i % 6 === 0 && H.inside()) H.viewSettle(0.04); if (until && until(H.life())) return +(i / 30).toFixed(1); } return -1; },
    pick(name) { const m = H.life().menu; const i = m ? m.indexOf(name) : -1; if (i < 0) return false; T.emit('ui:choice', { id: window.G.menuId(), choice: i }); L.step(2, false); return true; },
    menuId: () => H.life().menuId,
  };
});
const E = (f, a) => page.evaluate(f, a);
try {
  for (const lv of [1, 4, 8]) {
    const r = await E((lv) => {
      const { H, T } = G; const o = { in: G.in(lv) }; const P = H.pantry(); P.load(null); P.add('chicken', 2); P.add('rice', 2);
      o.at = G.at('stove'); G.tap(); o.menu = (G.life().menu || []).length; o.pick = G.pick('עוף עם אורז'); o.busy = G.life().busy; o.t = G.run(40, (i) => !i.busy, true); o.hold = G.life().holding; o.rice = P.count('rice');
      o.store = G.at('fridge') && (G.tap(), G.run(4, (i) => !i.busy), P.dishes().length); o.good = P.dishes()[0];
      o.table = G.at('eat'); G.tap(); o.eatMenu = G.life().menu; o.pick2 = G.pick('עוף עם אורז'); o.eatT = G.run(25, (i) => !i.busy); o.fed = P.fed(); o.left = P.dishes().length; o.cut = T.api('player').cutNow() ? 1 : 0; o.vigor = T.api('player').setVigor(P.fed() ? P.fed().k : 0);
      return o;
    }, lv);
    ok(`רמה ${lv}: בישול — תפריט, חיתוך, בחישה, מנה בידיים`, r.in && r.at && r.menu === 10 && r.pick && r.busy && r.busy.kind === 'cook' && r.t > 3 && r.t < 22 && r.hold === 'chicken' && r.rice === 1, JSON.stringify([r.menu, r.busy, r.t, r.hold]));
    ok(`רמה ${lv}: נשמר במקרר, ומי שלחץ בקצב קיבל "מצוין"`, r.store === 1 && r.good.good === 1);
    ok(`רמה ${lv}: ליד השולחן בוחרים, אוכלים, ומקבלים אנרגיה`, r.table && r.eatMenu && r.pick2 && r.eatT > 3 && r.eatT < 16 && r.fed && r.fed.k > 0.1 && r.left === 0 && !r.cut, JSON.stringify([r.eatMenu, r.eatT, r.fed]));
  }
  const b = await E(() => { // בלי לגעת במקש — זה מתקדם לבד; יציאה באמצע לא מאבדת כלום
    const o = {}; G.in(4); const P = G.H.pantry(); P.load(null); G.H.cook('salad'); o.auto = G.run(30, (i) => !i.busy); o.hold = G.life().holding; G.H.exit(); G.T.engine.loop.step(3, false); o.saved = P.dishes().length; o.out = !G.H.inside() && G.T.api('player').controlEnabled() && !G.T.api('player').action();
    G.in(4); const e0 = P.count('egg'); G.H.cook('omelet'); G.run(1.5); G.H.exit(); G.T.engine.loop.step(3, false); o.back = P.count('egg') === e0; o.act = G.T.api('player').action(); o.cut = G.T.api('player').cutNow() ? 1 : 0; return o;
  });
  ok('בלי מקשים הבישול מתקדם לבד', b.auto > 3 && b.auto < 20 && b.hold === 'salad', String(b.auto)); ok('יציאה עם מנה ביד — היא במקרר; יציאה באמצע — המצרכים חוזרים', b.saved === 1 && b.back && b.out && !b.act && !b.cut, JSON.stringify(b));
  const s = await E(() => { const o = {}; G.in(4, 11, 2); o.week = G.life().room; G.in(4, 12, 6); o.set = G.life().room; G.in(4, 17.3, 6); o.lit = G.life().room; G.in(4, 16.97, 6); o.pre = G.life().room.flames; G.T.engine.loop.step(260, false); o.post = G.life().room.flames; G.in(4, 20, 7); o.after = G.life().room; return o; });
  ok('יום חול / שישי / סמוך לשקיעה / מוצאי שבת', s.week.stage === 'week' && s.set.stage === 'set' && !s.set.flames && s.lit.stage === 'lit' && s.lit.flames >= 2 && s.after.stage === 'week', JSON.stringify(Object.values(s))); ok('הנרות נדלקים גם כשנמצאים בפנים', s.pre === 0 && s.post >= 2);
  const f = await E(() => { const { T } = G, P = G.H.pantry(); G.H.exit(); P.load(null); P.eat('family', 1); T.engine.loop.step(60, false); return { fed: P.fed() }; });
  ok('האנרגיה נשמרת ונספרת לפי השעון', f.fed && f.fed.left > 5);
  const g = await E(() => { const { T } = G, i = T.api('farm'); const P = G.H.pantry(); P.load({ ing: { pasta: 1 } }); return { no: P.can('pasta'), has: typeof i.useAtHome === 'function', n: i.useAtHome('tomato', 1) }; }); ok('החווה מחוברת למטבח', !g.no && g.has && g.n === 0);
  const m = await E(async () => { const r = G.T.api('render').renderer(); G.in(4); G.T.render(); G.H.exit(); G.T.render(); const a = r.info.memory.geometries, p = r.info.programs.length; for (let i = 0; i < 4; i++) { G.in(4, i % 2 ? 17.3 : 11, i % 2 ? 6 : 2); G.H.pantry().load(null); G.H.cook('salad'); G.run(12, (q) => !q.busy); G.T.render(); G.H.exit(); G.T.render(); } return [a, r.info.memory.geometries, G.life().meshes, p, r.info.programs.length]; });
  ok('ארבע כניסות ובישולים: בלי גאומטריות שנשארו ובלי שיידר חדש', m[2] === 0 && m[1] - m[0] < 16 && m[4] === m[3], m.join(' '));
  ok('בלי שגיאות', !errors.length, errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.message); }
await browser.close(); console.log(bad ? `${bad} נכשלו` : 'הכול עבר'); process.exit(bad ? 1 : 0);
