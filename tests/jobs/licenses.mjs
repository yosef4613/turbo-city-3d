#!/usr/bin/env node
// בדיקת מרכז הרישוי (missions/licenses/center*.js) — כל חמשת המבחנים, בנהיגה אמיתית של נהג אוטומטי (licenses_driver.js: המקשים, לא הזזה):
//   מונית: תנאים (כסף, רחוק, רישיון חסר), האגרה, קונוס שנופל באמת, הנוסע, מעבר ורישיון, הרכב חוזר;  משאית: שמירה וטעינה באמצע (האגרה והרכב חוזרים), ואז מעבר;
//   אוטובוס: ביטול באמצע מנקה הכול, ואז מעבר בחצי מחיר;  גרר: נכשל בציון, "נסה שוב" מיד בחצי מחיר, ועובר;  חירום: התנגשות חזקה — נכשל, ניסיון חוזר ועובר.
//   ובסוף: שמירה וטעינה של הרישיונות, שמירה ישנה בלי lic (מי שעבד כבר מקבל), והסיפור לא נחסם ולא מתקדם מהמבחנים.
// שימוש: node tests/jobs/licenses.mjs [--no-build] [--only=taxi,truck]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), argv = process.argv.slice(2);
const only = ((argv.find((a) => a.startsWith('--only=')) || '').slice(7) || 'taxi,truck,bus,tow,emergency').split(',');
if (!argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' }); if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); } }
const results = [], t00 = Date.now();
const ok = (name, cond, info = '') => { results.push(!!cond); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + (typeof info === 'string' ? info : JSON.stringify(info)) : ''}`); };
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.setDefaultTimeout(900000);
  await page.goto(server.url + '?test&persist&nosave&seed=3&tod=11&quality=low');
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 600000 });
  await page.addScriptTag({ content: fs.readFileSync(path.join(ROOT, 'tests/jobs/licenses_driver.js'), 'utf8') });
  await page.evaluate(() => {
    const T = window.__TC3D, A = (n) => T.api(n), H = window.__lic, M = A('missions');
    const X = window.__x = {
      ID: { taxi: 'LIC-02', truck: 'LIC-03', bus: 'LIC-05', tow: 'LIC-06', emergency: 'LIC-07' },
      calm() { A('traffic').setDensity(0); try { A('peds').setDensity(0); } catch { /* */ } },
      money: () => A('economy').money(),
      async there() { A('player').teleport(2522.5, 2794, Math.PI); T.step(60); for (let i = 0; i < 200 && !M.license.center.ready(); i++) { await new Promise((r) => setTimeout(r, 50)); T.step(3); } T.step(20); return M.license.center.ready(); },
      // כל מה שמבחן מוסיף לעולם
      world() { const S = A('render').scene(); let dress = 0; S.traverse((o) => { if (o.name === 'license-dress') dress++; }); const V = A('vehicles').list(); return { cars: V.filter((v) => v.x > 2505 && v.x < 2613 && v.z > 2783 && v.z < 2863).length, dress, sheet: document.querySelectorAll('.tc-lic').length, rider: !!A('npc').get('license_rider'), queue: !!A('npc').get('license_queue_0'), active: !!M.active(), examiner: A('npc').get('license_examiner') ? (A('npc').riding('license_examiner') ? 'car' : 'stand') : null, cones: M.license.center.snapshot().cones, vtype: (A('vehicles').get(A('player').vehicle()) || {}).type || null }; },
      begin(k) { const r = M.license.center.start(X.ID[k]); if (r) H.wait(14, () => H.dbg() && H.dbg().phase !== 'board'); return r; },
      run(k, mid) { const legs = H.RUN[k](mid), d = H.dbg(); H.wait(9, () => !M.active()); T.step(5); const l = M.license.list().find((q) => q.id === X.ID[k]); return { bad: legs.filter((q) => !q.ok).map((q) => q.why), score: d && d.score, log: d && d.log, i: d && d.i, phase: d && d.phase, rides: d && d.rides, owned: l.state === 'owned', best: l.best, tries: l.tries, world: X.world() }; },
      failed: () => T.events(400).filter((e) => e.type === 'mission:failed').pop() || null,
    };
    X.calm();
  });
  const pre = await page.evaluate(async () => {
    const T = window.__TC3D, X = window.__x, M = T.api('missions'), C = M.license.center, o = {};
    T.step(30); o.far = C.canStart('LIC-02'); X.prog0 = JSON.stringify(M.progress().done); X.next0 = JSON.stringify((M.storyNext() || {}).id);
    o.ready = await X.there(); o.world = X.world(); o.snap = C.snapshot(); X.car0 = o.world.vtype;
    T.api('economy').spend(X.money() - 20, 't'); o.poor = C.canStart('LIC-02'); T.api('economy').add(3000, 't');
    o.need = C.canStart('LIC-06'); o.open = C.canStart('LIC-02'); o.sea = C.canStart('LIC-09');
    o.place = T.api('ui').placeNear(); T.api('ui').openPhone('licenses'); T.step(5); await new Promise((r) => setTimeout(r, 200)); o.cards = document.querySelectorAll('.lc-card').length; o.stamps = [...document.querySelectorAll('.lc-st')].map((e) => e.textContent).filter((t) => t === 'אפשר להיבחן').length; T.api('ui').closePhone();
    return o;
  });
  ok('המגרש נטען כשמתקרבים, הבוחן ליד הדוכן, קונוסים עומדים', pre.ready && pre.world.examiner === 'stand' && pre.world.cones > 15 && pre.snap.decks === 3, { tris: pre.snap.tris, cones: pre.world.cones });
  ok('תנאים: רחוק, בלי כסף, חסר רישיון, במרינה — כל אחד עם סיבה', /נוסעים/.test(pre.far) && /חסר כסף/.test(pre.poor) && /משאית/.test(pre.need) && pre.open === true && /מרינה/.test(pre.sea), pre);
  ok('F ליד הבוחן, ואפליקציית הרישיונות עם כל הכרטיסים', pre.place === 'מרכז הרישוי' && pre.cards === 12 && pre.stamps === 4, { cards: pre.cards, open: pre.stamps });
  const clean = (w, car) => w.dress === 0 && w.sheet === 0 && !w.rider && !w.queue && !w.active && w.cones > 15 && w.vtype === car && w.cars === 1;
  const car = pre.world.vtype;

  if (only.includes('taxi')) {
    const r = await page.evaluate(() => {
      const X = window.__x, H = window.__lic, T = window.__TC3D, o = {}, m0 = X.money(); o.start = X.begin('taxi'); o.fee = m0 - X.money(); o.mid = X.world(); o.busy = T.api('missions').license.center.canStart('LIC-03');
      // קונוס: נוגעים בראשון בכוונה — הוא נופל ושוכב
      H.drive([[15, 45], [13.6, 55], [15.4, 63.4], [20.5, 67.4], [30, 68], [33, 68]], { sp: 4, stop: true }); T.step(120);
      const S = T.api('missions').license.center._S.yard.cones.list[0], q = S.q; o.cone = { down: S.down, tilt: Math.round(Math.acos(1 - 2 * (q[0] * q[0] + q[2] * q[2])) * 57.3), score: H.dbg().score }; H.drive([[31, 68], [22, 67.6]], { sp: 3, rev: true, stop: true });
      return { ...o, ...X.run('taxi', true), paid: m0 - X.money() };
    });
    ok('מונית: האגרה (₪100), רכב מבחן, הבוחן יושב ליד הנהג, ואין מבחן שני במקביל', r.start && r.fee === 100 && r.mid.vtype === 'taxi' && r.mid.examiner === 'car' && r.mid.dress === 1 && r.busy !== true, r.mid);
    ok('קונוס שנפגע נופל באמת ושוכב, ויורדות נקודות', r.cone.down && r.cone.tilt > 60 && r.cone.score <= 95, r.cone);
    ok('מונית: כל ארבעת התרגילים בנהיגה — עבר, והרישיון בכיס', r.owned && !r.bad.length && r.best >= 70, { best: r.best, owned: r.owned, log: r.log, bad: r.bad, ...r.world });
    ok('מונית: בסוף הכול נקי והרכב של השחקן חזר; המבחן לא משלם', clean(r.world, car) && r.paid === 100, { ...r.world, paid: r.paid });
  }
  if (only.includes('truck')) {
    const s = await page.evaluate(async () => {
      const X = window.__x, T = window.__TC3D, M = T.api('missions'), o = {}, m0 = X.money(); o.start = X.begin('truck'); o.mid = X.world(); T.api('core').save('lic1'); o.m1 = X.money();
      o.inSave = JSON.parse(localStorage['tc3d.save.lic1']).systems.missions.lic.exam; o.load = T.api('core').load('lic1'); T.step(60); X.calm(); o.ready = await X.there(); o.world = X.world(); o.refund = X.money() - m0; o.taxi = M.license.owned('LIC-02'); o.truck = M.license.owned('LIC-03');
      return o;
    });
    ok('משאית: שמירה וטעינה באמצע — בלי מבחן תקוע, הרכב שלי חזר והאגרה הוחזרה', s.start && s.mid.vtype === 'truck' && s.inSave && s.load && s.refund === 0 && !s.truck && clean(s.world, car), { refund: s.refund, ...s.world });
    if (only.includes('taxi')) ok('הרישיון שכבר יש נשמר ונטען', s.taxi);
    const r = await page.evaluate(() => ({ start: window.__x.begin('truck'), ...window.__x.run('truck') }));
    ok('משאית: סלאלום, עצירה בקו, סיבוב רחב ורציף — עבר', r.start && r.owned && !r.bad.length && clean(r.world, car), { best: r.best, owned: r.owned, log: r.log, bad: r.bad, ...r.world });
  }
  if (only.includes('bus')) {
    const s = await page.evaluate(() => { const X = window.__x, M = window.__TC3D.api('missions'), o = {}, m0 = X.money(); o.start = X.begin('bus'); o.mid = X.world(); window.__lic.drive([[14, 44], [11, 53]], { sp: 4 }); M.trigger('G'); window.__TC3D.step(5); M.trigger('G'); window.__TC3D.step(40); o.world = X.world(); o.fee = m0 - X.money(); o.next = M.license.center.fee('LIC-05'); return o; });
    ok('אוטובוס: ביטול באמצע (G פעמיים) מנקה הכול, והניסיון הבא בחצי מחיר', s.start && s.mid.vtype === 'bus' && clean(s.world, car) && s.fee === 180 && s.next === 90, { fee: s.fee, next: s.next, ...s.world });
    const r = await page.evaluate(() => ({ start: window.__x.begin('bus'), ...window.__x.run('bus') }));
    ok('אוטובוס: סלאלום ארוך, תחנה, סיבוב רחב וחנייה ארוכה — עבר', r.start && r.owned && !r.bad.length && clean(r.world, car), { best: r.best, owned: r.owned, log: r.log, bad: r.bad, ...r.world });
  }
  if (only.includes('tow')) {
    const s = await page.evaluate(() => {
      const X = window.__x, H = window.__lic, T = window.__TC3D, M = T.api('missions'), o = {}; M.license.grant('LIC-03'); const m0 = X.money(); o.start = X.begin('tow'); o.fee = m0 - X.money();
      // ישר דרך כל הקונוסים, ובלי לעבור לצדדים — הציון נופל מתחת ל-70
      H.drive([[15, 45], [13.6, 55], [15.4, 63.4], [20.5, 67.4], [30, 68], [72, 68], [82, 68]], { sp: 5 }); o.after = H.dbg().score; const R = X.run('tow', true); o.r = R; o.ev = (X.failed() || {}).payload; o.choice = !!document.querySelector('.choice.on');
      const m1 = X.money(); o.retry = M.trigger('G'); H.wait(14, () => H.dbg() && H.dbg().phase !== 'board'); o.half = m1 - X.money(); return o;
    });
    ok('גרר: ציון מתחת ל-70 — נכשל, עם הסיבה והצעה לנסות שוב', s.start && s.fee === 160 && s.after < 70 && !s.r.owned && s.ev && s.ev.code === 'exam' && s.choice, { after: s.after, ev: s.ev, choice: s.choice, best: s.r.best });
    const r = await page.evaluate(() => window.__x.run('tow'));
    ok('גרר: "נסה שוב" מיד, בחצי מחיר — רוורס, חיבור, גרירה והורדה — עבר', s.retry && s.half === 80 && r.owned && !r.bad.length && clean(r.world, car), { half: s.half, best: r.best, log: r.log, bad: r.bad, ...r.world });
  }
  if (only.includes('emergency')) {
    const s = await page.evaluate(() => {
      const X = window.__x, H = window.__lic, T = window.__TC3D, M = T.api('missions'), o = {}; o.start = X.begin('emergency'); H.drive([[15, 45], [15, 57], [20, 63], [27, 60]], { sp: 6 }); H.free();
      // בכל הכוח אל הגדר
      H.drive([[36, 63], [60, 66], [90, 68], [112, 69]], { sp: 22, until: () => !M.active() }); T.step(40); o.ev = (X.failed() || {}).payload; o.world = X.world(); o.owned = M.license.owned('LIC-07'); o.retry = M.trigger('G'); H.wait(14, () => H.dbg() && H.dbg().phase !== 'board'); return o;
    });
    ok('חירום: התנגשות חזקה — נכשל מיד, והכול נקי', s.start && s.ev && s.ev.code === 'crash' && !s.owned && clean(s.world, car), { ev: s.ev, ...s.world });
    const r = await page.evaluate(() => window.__x.run('emergency'));
    ok('חירום: ניסיון חוזר — שערים עם כוס מים, בלימה, סלאלום ומיון — עבר', s.retry && r.owned && !r.bad.length && clean(r.world, car), { best: r.best, owned: r.owned, log: r.log, bad: r.bad, ...r.world });
  }
  const end = await page.evaluate(() => {
    const T = window.__TC3D, X = window.__x, M = T.api('missions'), o = {}, own = () => M.license.list().filter((l) => l.state === 'owned').map((l) => l.id).join();
    o.prog = JSON.stringify(M.progress().done) === X.prog0; o.next = JSON.stringify((M.storyNext() || {}).id) === X.next0; o.story = M.available().some((a) => a.kind === 'story') || !!M.storyNext();
    const a = own(); T.api('core').save('lic2'); const k = 'tc3d.save.lic2', d = JSON.parse(localStorage[k]); T.api('core').load('lic2'); T.step(20); o.same = own() === a; o.a = a;
    // שמירה ישנה: בלי lic, ועם עבודות מונית וגרר שכבר נעשו
    delete d.systems.missions.lic; delete d.systems.missions.desk; const J = d.systems.economy.jobs = d.systems.economy.jobs || {}; for (const j of ['taxi', 'tow']) J[j] = { ...(J[j] || {}), xp: 100, count: 3, earned: 500 };
    localStorage[k] = JSON.stringify(d); o.load = T.api('core').load('lic2'); T.step(20); o.old = own(); o.m01 = M.start('m01', { force: true }); T.step(10); o.act = (M.active() || {}).id; M.abort(); return o;
  });
  ok('שמירה וטעינה: אותם רישיונות', end.same, end.a);
  ok('שמירה ישנה בלי lic: נטענת, ומי שכבר עבד במונית ובגרר מקבל את הרישיונות', end.load && /LIC-01/.test(end.old) && /LIC-02/.test(end.old) && /LIC-06/.test(end.old), end.old);
  ok('הסיפור לא נחסם ולא התקדם מהמבחנים', end.prog && end.next && end.story && end.act === 'm01', end);
  ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.message); }
await browser.close(); await server.close();
const fail = results.filter((r) => !r).length;
console.log(`\n${results.length - fail}/${results.length} עברו · ${Math.round((Date.now() - t00) / 1000)} שנ'`);
process.exit(fail ? 1 : 0);
