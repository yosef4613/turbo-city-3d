#!/usr/bin/env node
// r4-gfx-inside2 — כניסה ויציאה בהליכה בלבד (בלי כפתור) בכל המקומות: המוסך (כל השלבים), הבית, בית השכן, הטרמינל, מגדל הרקיע.
// כל מקום: הולכים אל הדלת → בפנים; מסתובבים ויוצאים → בחוץ, עם הגב למבנה; ‏--times פעמים ברצף, בלי להיתקע ובלי להיזרק חזרה.
// F ו-E ליד הדלת לא מכניסים ולא מוציאים. שימוש: TC3D_DIST=<בנייה> node tests/inside2/walkin.mjs [--times 10] [--only home8,terminal…]
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const TIMES = +arg('times', 3), only = arg('only', '') ? arg('only', '').split(',') : null;
const server = await serve(path.resolve(process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } }); page.setDefaultTimeout(600000);
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
let fail = 0, n = 0; const ok = (name, c, info = '') => { n++; if (!c) fail++; console.log(`${c ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=12');
await page.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''), null, { timeout: 300000 });
await page.evaluate(() => {
  const T = window.__TC3D, P = T.api('player'), W = (window.__W = {}); T.api('traffic').setDensity(0); try { T.api('police').setEnabled(false); } catch (e) { /* */ }
  if (P.vehicle()) { P.exit(); T.step(60); }
  const nap = (ms) => new Promise((r) => setTimeout(r, ms));
  const C = T.api('city'), tm = () => (typeof C.terminal === 'function' ? C.terminal() : C.terminal), sk = () => (typeof C.skytower === 'function' ? C.skytower() : C.skytower), H = T.api('home'), G = () => T.api('growth').interior();
  const garage = (stage, id) => ({ setup: async () => { T.api('growth').setStage(stage); T.step(10); for (let i = 0; i < 60; i++) { T.step(2); await nap(40); const s = T.api('growth').site(); if (s && (s.parts || stage === 1)) break; } }, door: () => G().places().find((p) => p.id === id).door, inside: () => G().inside(), yaw: () => 0, turn: () => { const p = G().pos(); G().walkTo(p.x, p.z, 0, 0); }, st: () => G().pos(), exit: () => G().exit() });
  W.places = {
    garage1: garage(1, 'old'), garage2: garage(2, 'old'), garage3: garage(3, 'branch'), garage4: garage(4, 'compound'), garage5: garage(5, 'compound'), garage5s: garage(5, 'showroom'), garage5f: garage(5, 'fast'),
    home8: { door: () => ({ ...H.info().door, heading: 0 }), inside: () => !!H.inside() && !!H.walker(), turn: () => { const w = H.walker(); H.walkTo(w.x, w.z, Math.PI, 0); }, exit: () => H.exit() },
    neighbor: { from: 2, back: 0.7 /* הדלת הראשית בחצר מוגבהת עם מעקה, 3 מ' מהדלת; מגיעים אליה במדרגות החוץ (tests/home/site7.mjs) */, door: () => { const d = H.neighbor.info().door; return { ...d, heading: d.heading + Math.PI }; }, inside: () => !!H.inside(), turn: () => H.walkTo(-6.2, 0.89, -Math.PI / 2, 'basement'), exit: () => H.exit() },
    terminal: { door: () => ({ ...tm().door(), heading: Math.PI }), inside: () => tm().inside(), turn: () => { const p = tm().pos(); tm().walkTo(p.x, p.z, 0, 0, 0); }, exit: () => tm().exit() },
    skytower: { door: () => { const d = sk().door(); return { x: d.x, z: d.z, heading: sk().info().heading }; }, inside: () => !!sk().in(), turn: () => { const c = sk().in(), p = c.pos(); c.walkTo(p.x, p.z, c.yawOut ? c.yawOut() : p.yaw + Math.PI); }, exit: () => sk().exit() },
  };
  const until = async (f, n2) => { for (let i = 0; i < n2; i++) { if (f()) return true; T.step(4); await nap(16); } return f(); };
  W.run = async (id, times, quick) => {
    const pl = W.places[id], r = { in: 0, out: 0, bounced: 0, fIn: false, log: [] };
    if (pl.setup) await pl.setup();
    const d = pl.door(), fx = Math.sin(d.heading), fz = -Math.cos(d.heading);
    // F ליד הדלת לא מכניס
    P.teleport(d.x - fx * 0.6, d.z - fz * 0.6, d.heading); T.step(20); T.input.tap('action'); T.step(12); await nap(120); r.fIn = pl.inside(); try { T.api('ui').closePhone(); } catch (e) { /* */ }
    const from = pl.from ?? 4; P.teleport(d.x - fx * from, d.z - fz * from, d.heading); T.step(30); await nap(100);
    for (let k = 0; k < times; k++) {
      const p0 = P.position(); // הולכים אל הדלת (בפעם השנייה — מסתובבים במקום שיצאנו אליו)
      if (k > 0) { const back = pl.back ?? (pl.from ? 0 : 2.2); P.teleport(p0.x - fx * back, p0.z - fz * back, d.heading); T.step(20); }
      T.input.hold('up'); const a = await until(pl.inside, 260); T.input.release('up'); T.step(4);
      if (!a) { const q = P.position(); r.log.push(`כניסה ${k + 1} נכשלה, מעבר לדלת: ${((q.x - d.x) * fx + (q.z - d.z) * fz).toFixed(2)}`); break; }
      r.in++; await until(() => false, 30); await nap(quick ? 1000 : 2100); T.step(4);
      if (!pl.inside()) { r.bounced++; r.log.push(`נזרק החוצה ${k + 1}`); continue; }
      if (!quick) { T.input.hold('up'); T.step(30); T.input.release('up'); T.step(2); }
      pl.turn(); T.step(4);
      T.input.hold('up'); const b = await until(() => !pl.inside(), 320); T.input.release('up'); T.step(4);
      if (!b) { r.log.push(`יציאה ${k + 1} נכשלה`); pl.exit(); break; }
      r.out++; await until(() => false, 30);
      const q = P.position(), h = Number.isFinite(q.heading) ? q.heading : 0; r.away = +(-(Math.sin(h) * fx - Math.cos(h) * fz)).toFixed(2);
      if (pl.inside()) { r.bounced++; r.log.push(`נזרק פנימה ${k + 1}`); pl.exit(); T.step(10); }
    }
    return r;
  };
});
for (const id of await page.evaluate(() => Object.keys(window.__W.places))) {
  if (only && !only.includes(id)) continue;
  const t0 = Date.now();
  try {
    const r = await page.evaluate(([i, t]) => window.__W.run(i, t), [id, TIMES]);
    ok(`${id}: נכנסים ויוצאים בהליכה ${TIMES} פעמים`, r.in === TIMES && r.out === TIMES && !r.bounced, `${r.in}/${r.out}, חזרות ${r.bounced} ${r.log.join(' · ')} (${((Date.now() - t0) / 1000).toFixed(0)} שנ')`);
    ok(`${id}: F ליד הדלת לא מכניס, ואחרי היציאה הגב למבנה`, !r.fIn && r.away > 0.7, `F ${r.fIn}, כיוון ${r.away}`);
    const q = await page.evaluate((i) => window.__W.run(i, 1, true), id);
    ok(`${id}: נכנסים, מסתובבים מיד במקום — ויוצאים`, q.in === 1 && q.out === 1 && !q.bounced, `${q.in}/${q.out} ${q.log.join(' · ')}`);
    if (arg('shots', '')) await page.screenshot({ path: path.join(arg('shots', ''), 'out_' + id + '.jpg'), type: 'jpeg', quality: 80 });
  } catch (e) { ok(id, false, e.message.slice(0, 200)); }
}
ok('אין שגיאות', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(fail ? `נכשלו ${fail} מתוך ${n}` : `הכול עבר (${n})`); await browser.close(); process.exit(fail ? 1 : 0);
