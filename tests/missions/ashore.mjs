// ירידה מהסירה כשהמשימה הבאה ביבשה (h2, g4) · הדרגה בסוף כל פרק, והמוסך כנכס · "מוצאי שבת" בפינה.
// שימוש: node tests/missions/ashore.mjs --dist=<בנייה> [--shots=<תיקייה>]
import fs from 'node:fs';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const SHOTS = opt('shots', null); if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const s = await serve(opt('dist', process.env.TC3D_DIST || 'dist'), 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const open = async () => {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  await p.goto(s.url + '?test&nosave&nomenu&quality=low&tod=12');
  await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
  await p.evaluate(() => { const T = window.__TC3D; T.api('traffic').setDensity(0); window.__done = (n) => { const M = T.api('missions'); for (let i = 1; i <= n; i++) { const id = 'm' + String(i).padStart(2, '0'); if (M.isDone(id)) continue; M.start(id, { force: true }); T.step(2); M.complete(); T.step(2); } for (let i = 0; i < 400 && T.state().missions.comms; i++) { M.trigger('interact'); T.step(10); } }; });
  return p;
};
try {
  let p = await open();
  let r = await p.evaluate(() => { const T = window.__TC3D; T.api('core').setTime(20.5, 7); T.step(30); return document.body.innerText.includes('מוצאי שבת'); });
  ok('שבת אחרי 19:30 — בפינה כתוב "מוצאי שבת"', r);
  // אותו נוסח גם במסך הבית של הטלפון ובשם השמירה (קודם: "יום שבת"). דף נפרד, עם שמירה
  { const q = await b.newPage({ viewport: { width: 960, height: 540 } }); await q.goto(s.url + '?test&persist&nomenu&quality=low&tod=12'); await q.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 180000 });
    await q.evaluate(() => { const T = window.__TC3D; T.api('core').setTime(20.5, 7); T.step(30); T.api('ui').openPhone(); T.step(30); T.api('core').save('slot3'); T.step(10); }); await q.waitForTimeout(500);
    const w = await q.evaluate(() => ({ d: (document.querySelector('.ph-hero .d') || {}).textContent || '', s: Object.keys(localStorage).map((k) => (/(מוצאי|יום) שבת · [^"]*/.exec(localStorage.getItem(k) || '') || [''])[0]).filter(Boolean) }));
    ok('גם בטלפון ובשם השמירה — "מוצאי שבת"', /^מוצאי שבת/.test(w.d) && w.s.length > 0 && w.s.every((x) => /^מוצאי שבת/.test(x)), JSON.stringify(w)); await q.close(); }
  r = await p.evaluate(() => { const T = window.__TC3D, M = T.api('missions'), E = T.api('economy'), o = {}; const x = []; for (const n of [5, 10, 20, 30]) { window.__done(n); const c = E.career(); x.push([n, Math.round(c.xp), c.rank]); } o.x = x; T.step(120); o.hud = !document.body.innerText.includes('אין נכסים עדיין'); return o; });
  ok('סוף פרק 1 — דרגה 2, פרק 2 — דרגה 3, פרק 4 — דרגה 4, סוף הסיפור — 5', r.x.map((q) => q[2]).join() === '2,3,4,5', JSON.stringify(r.x));
  ok('המוסך של טורבו נספר כנכס', r.hud);
  ok('בלי שגיאות', !p.errs.length, p.errs.slice(0, 2).join(' | ')); await p.close();
  for (const [id, n] of [['h2', 19], ['g4', 20]]) {
    p = await open();
    r = await p.evaluate(async ([id, n]) => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), o = {}; window.__done(n);
      if (P.vehicle()) P.exit(true); T.step(5);
      const B = V.spawn('motorboat', { x: 855, z: 1230, heading: 0 }, { driver: 'none' }); T.step(5); P.enter(B, true); T.step(30);
      M.start(id, { force: true }); for (let i = 0; i < 400 && (!M.active() || M.active().intro || M.active().type === 'grow'); i++) { M.trigger('interact'); T.step(20); }
      T.step(60); let a = M.active(); o.first = a && a.objective; o.need = a && a.need; o.tg = a && a.target && [Math.round(a.target.x), Math.round(a.target.z)];
      if (a && a.target) { V.teleport(B, { x: a.target.x, z: a.target.z, heading: 0 }); T.step(90); a = M.active(); o.near = a.objective; o.ctl = P.controlEnabled ? P.controlEnabled() : null; o.st = JSON.stringify(P.position()).slice(0, 160); for (let k = 0; k < 4 && P.vehicle(); k++) { o.taps = k + 1; T.input.tap('use'); T.step(60); } for (let i = 0; i < 20 && P.vehicle(); i++) T.step(20); T.step(120); }
      const q = P.position(); a = M.active(); o.foot = !P.vehicle(); o.dry = !T.api('world').isWater(q.x, q.z) || q.y > -0.2; o.after = a && a.objective;
      const c = V.nearest(q.x, q.z, 250, (v) => (V.spec(v.type) || {}).kind !== 'boat' && v.driver !== 'ai'), v = c && V.get(c); o.car = v ? Math.round(Math.hypot(v.x - q.x, v.z - q.z)) : null; return o;
    }, [id, n]);
    ok(`${id}: בסירה — "רד מהסירה"`, r.need === 'ashore' && /מזח|סירה/.test(r.first || ''), JSON.stringify(r));
    ok(`${id}: E בלחיצה אחת`, r.taps === 1, String(r.taps));
    ok(`${id}: E מוריד אל המזח, והמשימה ממשיכה`, r.foot && r.dry && !/סירה|המזח/.test(r.after || ''), r.after);
    ok(`${id}: רכב מחכה קרוב`, r.car != null && r.car < 200, String(r.car));
    ok('בלי שגיאות', !p.errs.length, p.errs.slice(0, 2).join(' | ')); await p.close();
  }
} finally { await b.close(); s.close && s.close(); }
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
