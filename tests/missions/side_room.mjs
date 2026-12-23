// סיפור צד באמצע חדר אמיתי: G פעמיים אחרי פעולה אחת, ואז ממשיכים — מאותה פעולה, והסמן ליד דלת המבנה.
//   node tests/missions/side_room.mjs [--dist=<תיקייה>]
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3);
let pass = 0, fail = 0;
const ok = (n, c, i = '') => { if (c) pass++; else fail++; console.log(`${c ? '✓' : '✗'} ${n}${c ? '' : ' — ' + JSON.stringify(i)}`); };
const server = await serve(path.resolve(arg('dist') || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 192, height: 108 } }), errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(server.url + '?test&nosave&nomenu&rstill&quality=low&rq=low&tod=11');
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
  const run = (fn, a) => page.evaluate(fn, a);
  await run(() => {
    const G = (window.G = window.__TC3D), M = (window.M = G.api('missions')), P = (window.P = G.api('player')); window.RM = G.api('city').rooms();
    window.wait = async (n, k = 6) => { for (let i = 0; i < n; i++) { G.step(k); await new Promise((r) => setTimeout(r, 12)); } };
    window.goIn = async (b) => { const d = RM.door(b); if (P.vehicle()) P.exit(); P.teleport(d.x, d.z, d.heading); G.step(5); await RM.enter(b, { door: d.id, force: true }); await wait(40); };
    window.quietNow = async () => { for (let i = 0; i < 60; i++) { const q = M._room(); if (q && !q.speaking && !q.busy && q.ids.length) return; M.trigger('skip'); await wait(2, 10); } };
    G.step(10); if (M.active()) M.abort(); M._doneForTest(['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07']);
  });
  const a = await run(async () => {
    M.start('ss_key', { force: true });
    for (let i = 0; i < 90 && !/s4$/.test(M.active().stepId); i++) { M.trigger('skip'); M.trigger('force'); await wait(2); }
    await goIn('fire'); await quietNow();
    const q = M._room(), act = RM.actions().find((x) => x.id === q.ids[0]); RM.walkTo(act.x, act.z, 0, act.storey); G.step(6); RM.run(act.id); await wait(3); await quietNow();
    return { step: M.active().stepId, n: M._room().n, ids: M._room().ids };
  });
  ok('בתחנת הכיבוי, אחרי פעולה אחת', /s4$/.test(a.step) && a.n === 1, a);
  const b = await run(async () => {
    M.trigger('G'); await wait(2); M.trigger('G'); await wait(10);
    const off = M.active(), av = M.available().find((x) => x.id === 'ss_key'), d = RM.door('fire');
    RM.exit(); await wait(30); const p = P.position(); void p;
    return { off, av, far: av ? Math.hypot(av.x - d.x, av.z - d.z) : null };
  });
  ok('G פעמיים — הסיפור מושהה, והסמן ליד הדלת', !b.off && b.far != null && b.far < 25, b);
  const c = await run(async () => { M.start('ss_key', { force: true }); await wait(10); const s0 = M.active() && M.active().stepId; await goIn('fire'); await quietNow(); return { s0, n: M._room() && M._room().n, ids: M._room() && M._room().ids }; });
  ok('ממשיכים מאותה פעולה', c.s0 === a.step && c.n === 1 && c.ids[0] === a.ids[0], { a, c });
  ok('בלי שגיאות', !errors.length, errors.slice(0, 3));
} finally { await browser.close(); server.close && server.close(); }
console.log(`side_room: ${pass} עברו, ${fail} נכשלו`);
process.exit(fail ? 1 : 0);
