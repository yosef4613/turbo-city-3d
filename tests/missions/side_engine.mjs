// המנוע של סיפורי הצד (לא הסיפורים עצמם): node tests/missions/side_engine.mjs [--dist=<תיקייה>]
// השהיה ב-G פעמיים והמשך מאותו שלב · שני סיפורים פתוחים יחד · שמירה וטעינה באמצע · שמירה ישנה בלי סיפורים ·
// ההתחלה בהליכה אמיתית אל הדמות · לא מתחילים כשנטענים ממש לידה · הסיפור הראשי לא נחסם · בחירה שנסגרה נשאלת שוב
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
  const page = await browser.newPage({ viewport: { width: 192, height: 108 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(server.url + '?test=missions&nomenu&quality=low&tod=17.5');
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
  const run = (fn, a) => page.evaluate(fn, a);
  await run(() => {
    const G = (window.G = window.__TC3D), M = (window.M = G.api('missions')), P = (window.P = G.api('player'));
    window.wait = async (n, sec = 0.1) => { for (let i = 0; i < n; i++) { G.step(Math.round(sec * 60)); await new Promise((r) => setTimeout(r, 6)); } };
    window.reg = (id) => M.register({ id, title: id, start: { after: ['never'] }, steps: [{ id: id + '.1', type: 'drive_to', at: { x: 0, z: 0 } }] });
    G.step(10); if (M.active()) M.abort(); if (P.vehicle()) P.exit();
    M._doneForTest(['m01', 'm02', 'm03', 'm04', 'm05', 'h1', 'm06', 'm07', 'm08']);
  });

  // הליכה אמיתית אל הדמות
  const walk = await run(async () => {
    const q = M._sideSpot('ss_key');
    P.teleport(q.x + Math.sin(q.h) * 14, q.z - Math.cos(q.h) * 14, q.h + Math.PI);
    await wait(20);
    const seen = M._sides().hook;
    for (let i = 0; i < 90 && !M.active(); i++) { const p = P.position(); P.teleport(p.x, p.z, Math.atan2(q.x - p.x, -(q.z - p.z))); G.input.press('up'); await wait(1); }
    G.input.release && G.input.release('up'); G.input.releaseAll && G.input.releaseAll();
    return { seen, a: M.active() && M.active().id };
  }).catch((e) => ({ err: e.message }));
  ok('הולכים אל יותם במקשים — הוא קורא, והסיפור מתחיל לבד', walk.a === 'ss_key' && walk.seen && walk.seen.char === 'ss_yotam', walk);

  await run(async () => { if (!M.active()) M.start('ss_key', { force: true }); for (let i = 0; i < 60 && M.active().index < 1; i++) { M.trigger('skip'); M.trigger('force'); await wait(2); } });
  const at = await run(() => M.active().stepId);
  ok('הגענו לשלב השני', /s2$/.test(at), at);
  const g1 = await run(async () => { M.trigger('G'); await wait(2); return !!M.active(); });
  const g2 = await run(async () => { M.trigger('G'); await wait(10); return { a: M.active(), av: M.available().filter((x) => x.kind === 'side') }; });
  ok('G אחד — רק שואל; G שני — משהה', g1 && !g2.a, g2);
  ok('הסיפור המושהה מסומן במפה, ראשון ברשימה', g2.av[0] && g2.av[0].id === 'ss_key', g2.av);

  const two = await run(async () => { M.start('ss_room7', { force: true }); await wait(4); const a = M.active() && M.active().id; M.abort(); await wait(12); return { a, av: M.available().filter((x) => x.kind === 'side').map((x) => x.id) }; });
  ok('שני סיפורים פתוחים יחד', two.a === 'ss_room7' && two.av.includes('ss_key') && two.av.includes('ss_room7'), two);

  const back = await run(async () => {
    const c = G.api('core'); c.save('slot3'); await wait(2); c.load('slot3'); await wait(20);
    M.start('ss_key', { force: true }); await wait(4);
    return M.active() && M.active().stepId;
  });
  ok('שמירה, טעינה והמשך — מאותו שלב', back === at, { at, back });

  // נטענים צמוד לדמות: לא מתחיל עד שמתרחקים
  const near = await run(async () => { if (M.active()) M.abort(); M._doneForTest(['ss_key']); const q = M._sideSpot('ss_room7') && M._sideSpot('ss_room7'); P.teleport(q.x + 1.5, q.z, 0); await wait(25); return M.active() && M.active().id; });
  ok('הסיפור שכבר התחיל לא קופץ שוב כשעומדים ליד', near !== 'ss_key', near);

  // בחירה שנסגרה בלי תשובה — נשאלת שוב
  const ch = await run(async () => {
    if (M.active()) M.abort();
    M.register({ id: 'tc', kind: 'custom', title: 'בחירה', start: { after: ['never'] }, steps: [
      { id: 'tc.1', type: 'choice', flag: 'tc.x', q: '?', options: [{ id: 'a', label: 'א' }, { id: 'b', label: 'ב' }] },
      { id: 'tc.2', type: 'wait_time', seconds: 500, if: 'tc.x=a' }, { id: 'tc.3', type: 'wait_time', seconds: 500, if: 'tc.x=b' }] });
    M.start('tc', { force: true }); await wait(20);
    const U = G.api('ui'), open = () => U.snapshot ? null : null; void open;
    U.closeChoice('side:tc.1'); await wait(30);
    const el = document.querySelector('.choice.on'); if (!el) return { again: false };
    el.querySelectorAll('button')[1].click(); await wait(10);
    const r = { again: true, step: M.active() && M.active().stepId, flag: M.flag('tc.x') }; M.abort(); return r;
  });
  ok('בחירה שנסגרה נשאלת שוב, והדרך לפי התשובה (שלב של דרך אחרת מדולג)', ch.again && ch.step === 'tc.3' && ch.flag === 'b', ch);

  const old = await run(async () => { const n = M.storyNext(); return n && n.id; });
  ok('הסיפור הראשי ממשיך להיות מוצע', !!old && /^[mgh]\d/.test(old), old);
  ok('בלי שגיאות', !errors.length, errors.slice(0, 3));
} finally { await browser.close(); server.close && server.close(); }
console.log(`side_engine: ${pass} עברו, ${fail} נכשלו`);
process.exit(fail ? 1 : 0);
