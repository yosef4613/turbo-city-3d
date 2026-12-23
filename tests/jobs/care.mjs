#!/usr/bin/env node
// הטיפול ברכב (r5-careers): דלק ותדלוק (economy/fuel.js), שירות הגרירה (towservice.js), חישוקים וגג (style.js), ושמירה.
// שימוש: node tests/jobs/care.mjs [--no-build] [--shots <תיקייה>] [--q low|high] (האיכות נקבעת ב-quality.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { setQuality } from './quality.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
if (!argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'error'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1); }
// --part fuel,empty,tow,style,old — רק חלק מהבדיקה (כל חלק עומד בפני עצמו, אפשר להריץ במקביל)
const PARTS = arg('--part', 'fuel,empty,tow,style,old').split(',');
const OUT = arg('--shots', ''), Q = arg('--q', 'low');
if (OUT) fs.mkdirSync(OUT, { recursive: true });
let bad = 0, n = 0;
const ok = (name, c, info = '') => { n++; if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: OUT ? { width: 1280, height: 720 } : { width: 640, height: 360 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.exposeFunction('__shot', async (name) => { if (OUT) await page.screenshot({ path: path.join(OUT, `${name}_${Q}.jpg`), type: 'jpeg', quality: 80 }); });
  await page.goto(`${server.url}?test&persist&nosave&seed=3&tod=11`);
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 200000 });
  await setQuality(page, Q);
  await page.addScriptTag({ content: fs.readFileSync(path.join(ROOT, 'tests/jobs/helpers.js'), 'utf8') });
  await page.evaluate(() => {
    const T = window.__TC3D, A = (i) => T.api(i);
    window.C = {
      T, A, sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
      async shot(name, cam) { const R = A('render'); if (cam) R.setCameraOverride({ fov: 45, ...cam }); for (let i = 0; i < 3; i++) { T.render(); await C.sleep(20); } await window.__shot(name); if (cam) R.setCameraOverride(null); },
      car(type, x, z, h = 0, color = '#2F7FD1') { const id = A('vehicles').spawn(type, { x, z, heading: h }, { driver: 'none', color }); T.step(10); if (A('player').vehicle()) { A('player').exit(); T.step(60); } A('player').teleport(x + 2, z, 0); T.step(2); A('player').enter(id); T.step(90); return id; },
      drive(id, m, stepM = 6) { const V = A('vehicles'); const v = V.get(id); for (let i = 0; i < m / stepM; i++) { V.teleport(id, { x: v.x + (i % 2 ? 0 : stepM), z: v.z, heading: v.heading }); T.step(6); } },
    };
    T.step(30); for (const id of ['m01','m02','m03','m04','m05']) A('missions').start(id, { force: true }) && A('missions').complete(); A('economy').unlock('garage'); T.setTime(11); T.step(20);
  });

  const has = (k) => PARTS.includes(k);
  const needCar = () => page.evaluate(() => { if (C.id && C.A('vehicles').get(C.id)) return; const r = C.A('city').nearestRoad(2405, 1866, 300); C.id = C.car('sedan', r.x, r.z, r.heading); });
  // ---------- דלק ----------
  if (has('fuel')) {
  const F = await page.evaluate(async () => {
    const { T, A } = C, EC = A('economy'), P = A('player'), V = A('vehicles'), o = {};
    const s0 = EC.gasStation(); P.teleport(s0.x + 30, s0.z, 0); T.step(30); for (let i = 0; i < 40 && !(EC.gasStation().view || {}).man; i++) { await C.sleep(150); T.step(20); T.render(); }
    const s = EC.gasStation(); o.view = s.view;
    const id = C.car('sedan', s.px + 0.8, s.pz - 0.6, 0.98); C.id = id;
    o.full = EC.fuel().pct;
    EC.setFuel(id, 20); C.drive(id, 120, 12); o.drop = 20 - EC.fuel().pct;
    V.teleport(id, { x: s.px + 0.8, z: s.pz - 0.6, heading: 0.98 }); T.step(120);
    o.m0 = EC.money(); T.input.press ? 0 : 0;
    o.start = EC.refuel(); for (let i = 0; i < 40; i++) { T.step(4); T.render(); await C.sleep(30); }
    o.mid = EC.fuel(); o.viewMid = EC.gasStation().view;
    const v = V.get(id); await C.shot('fuel_hud', null); await C.shot('fuel_pump', { x: v.x + 6, y: v.y + 2.6, z: v.z - 5, lx: v.x, ly: v.y + 0.9, lz: v.z });
    T.step(500); o.end = EC.fuel().pct; o.paid = o.m0 - EC.money(); o.viewEnd = EC.gasStation().view;
    // אין כסף
    EC.setFuel(id, 0); T.step(12); EC.spend(EC.money(), 'test'); o.poor = EC.refuel(); o.poorPct = EC.fuel().pct; EC.add(5000, 'test');
    return o;
  });
  ok('המתדלק עומד בתחנה', F.view && F.view.man, JSON.stringify(F.view));
  ok('נסיעה מורידה דלק לאט (120 מ׳ ≈ 0.4%)', F.drop > 0.2 && F.drop < 0.9, F.drop.toFixed(2) + '%');
  ok('F ליד המשאבה: הצינור מחובר והמד עולה', F.start && F.mid.filling && F.mid.pct > 25 && F.viewMid.hose, JSON.stringify(F.viewMid));
  ok('מיכל מלא, ומחיר ₪4 לאחוז', F.end > 99 && F.paid > 300 && F.paid < 330, `${F.end.toFixed(0)}% · ₪${F.paid}`);
  ok('בסוף הצינור נעלם', F.viewEnd && !F.viewEnd.hose);
  ok('אין כסף ומיכל ריק — תדלוק חירום 5% חינם', F.poor && F.poorPct >= 4.9, String(F.poorPct));

  }
  if (has('empty')) { await needCar();
  const E = await page.evaluate(async () => {
    const { T, A } = C, EC = A('economy'), V = A('vehicles'), id = C.id, o = {}, M = A('missions');
    // מיכל ריק: זוחלים, ולא נתקעים
    const r = A('city').nearestRoad(2500, 3240, 300); V.teleport(id, { x: r.x, z: r.z, heading: r.heading }); T.step(30);
    EC.setFuel(id, 0); T.step(12); let top = 0;
    T.input.hold('up'); for (let i = 0; i < 25; i++) { T.step(12); top = Math.max(top, V.get(id).kmh); } T.input.release('up');
    o.limp = top; o.empty = EC.fuel().empty;
    await C.shot('fuel_empty', null);
    // F ליד הרכב: שלוש דרכים להמשיך; בוחרים "תדלוק חירום"
    T.input.hold('handbrake'); T.step(90); T.input.tap('action'); T.step(6); { const q = document.querySelectorAll('.choice .opts button, .opts button'); o.opts = q.length; await C.shot('fuel_choice', null); if (q[1]) q[1].click(); } T.input.release('handbrake'); T.step(12); o.emergency = EC.fuel().pct; T.input.hold('up'); T.step(240); o.free = V.get(id).kmh; T.input.release('up'); EC.setFuel(id, 0); T.step(10);
    // מיכל נייד
    o.can = EC.buyFuelCan(); o.used = EC.useFuelCan(); o.afterCan = EC.fuel().pct; for (let i = 0; i < 20; i++) { T.step(4); T.render(); await C.sleep(15); }
    { const v = V.get(id); await C.shot('fuel_can', { x: v.x + 5, y: v.y + 2, z: v.z + 5, lx: v.x, ly: v.y + 0.8, lz: v.z }); }
    // במשימה הדלק לא נגמר
    EC.setFuel(id, 6.1); o.job = M.startJob('delivery'); T.step(30); C.drive(id, 84, 12); o.inJob = EC.fuel().pct; o.act = !!M.active();
    EC.setFuel(id, 0); T.step(30); o.zeroInJob = EC.fuel().pct; M.abort(); T.step(30);
    o.bike = null; return o;
  });
  ok('מיכל ריק: הרכב זוחל (10–30 קמ״ש) ולא נעצר', E.empty && E.limp > 8 && E.limp < 32, E.limp.toFixed(0) + ' קמ״ש');
  ok('F כשהמיכל ריק: שלוש אפשרויות, ותדלוק חירום מחזיר את המנוע', E.opts === 3 && E.emergency > 4 && E.free > 35, `${E.opts} · ${(E.emergency || 0).toFixed(1)}% · ${(E.free || 0).toFixed(0)} קמ״ש`);
  ok('מיכל נייד: ‎+15%', E.can && E.used && Math.abs(E.afterCan - 15) < 1, String(E.afterCan));
  ok('בעבודה הדלק לא יורד מתחת לרצפה', E.job && E.act && E.inJob >= 5.9, E.inJob.toFixed(1) + '%');
  ok('עבודה שהתחילה בלי דלק — ממשיכים', E.zeroInJob >= 5.9, E.zeroInJob.toFixed(1) + '%');

  }
  // ---------- גרירה ----------
  if (has('tow')) { await needCar();
  const W = await page.evaluate(async () => {
    const { T, A } = C, EC = A('economy'), V = A('vehicles'), P = A('player'), id = C.id, o = {};
    const r = A('city').nearestRoad(2405, 1866, 300); V.teleport(id, { x: r.x, z: r.z, heading: r.heading }); T.step(60); EC.setFuel(id, 0); T.step(12);
    A('ui').openPhone('mycar'); T.step(4); await C.sleep(500); await C.shot('mycar', null); A('ui').closePhone(); T.step(10);
    o.why = EC.towReason(); o.q = EC.towQuote(); o.m0 = EC.money(); const c0 = T.state().clock ? T.state().clock.tod : 0;
    o.ok = EC.orderTow(); let hooked = false, moved = 0, x0 = null;
    for (let i = 0; i < 90 && EC.towBusy(); i++) { T.step(6); const tr = V.nearest(V.get(id).x, V.get(id).z, 15, (v) => v.type === 'tow'); if (tr) { hooked = true; const t = V.get(tr); if (!x0) x0 = t; moved = Math.max(moved, Math.hypot(t.x - x0.x, t.z - x0.z)); if (i === 34) await C.shot('tow', null); } }
    T.step(60); const g = A('world').poi('garage_turbo'), v = V.get(id), p = P.position();
    o.hooked = hooked; o.moved = moved; o.busy = EC.towBusy(); o.dCar = Math.hypot(v.x - g.x, v.z - g.z); o.dMe = Math.hypot(p.x - v.x, p.z - v.z); o.paid = o.m0 - EC.money(); o.fuel = EC.fuel(id).pct; o.ctl = P.controlEnabled();
    o.truck = V.nearest(v.x, v.z, 30, (q) => q.type === 'tow'); await C.shot('tow_end', null);
    return o;
  });
  ok('הגרר הגיע, הרים את הרכב ונסע איתו', W.ok && W.hooked && W.moved > 3, `${W.why || ''} ${W.moved.toFixed(0)} מ׳`);
  ok('הרכב והשחקן ליד המוסך, השליטה חזרה', !W.busy && W.dCar < 60 && W.dMe < 12 && W.ctl, `${W.dCar.toFixed(0)} / ${W.dMe.toFixed(0)}`);
  ok('המחיר: 150 + 1 לכל 10 מ׳, ורבע מיכל', W.paid === W.q.fee && W.q.full === 150 + Math.round(W.q.meters / 10) && W.fuel >= 24, `₪${W.paid} · ${W.fuel}%`);

  }
  // ---------- חישוקים וגג ----------
  if (has('style')) { await needCar();
  const R = await page.evaluate(async () => {
    const { T, A } = C, EC = A('economy'), V = A('vehicles'), P = A('player'), id = C.id, o = {};
    EC.unlock('garage'); P.enter(id); T.step(90);
    const c = EC.styleCatalog(); o.rims = c.rims.length; o.roofs = c.roofs.length;
    const geo = () => { const w = V.object3d(id).children.find((x) => x.isInstancedMesh); return w.geometry.uuid; };
    o.g0 = geo(); o.m0 = EC.money();
    A('ui').openPhone('garage'); T.step(4); await C.sleep(400); { const b = document.querySelector('[data-id="tab_style"]'); if (b) b.click(); } T.step(4); await C.sleep(300); await C.shot('garage_style', null);
    { const b = document.querySelector('[data-id="rim_chrome"]'); if (b) b.click(); } T.step(30); await C.sleep(300); await C.shot('rim_card', null); o.pv = EC.previewStyle('rim', 'chrome'); T.step(20); T.render(); await C.sleep(100); await C.shot('rim_preview', null); EC.endPreview(); A('ui').closePhone(); T.step(20);
    o.buy = EC.buyStyle('rim', 'chrome'); o.again = EC.buyStyle('rim', 'chrome'); o.roof = EC.buyStyle('roof', 'black'); T.step(5); T.render();
    o.paid = o.m0 - EC.money(); o.g1 = geo(); o.st = V.style(id);
    { const v = V.get(id); await C.shot('styled', { x: v.x + 5, y: v.y + 2.2, z: v.z + 5, lx: v.x, ly: v.y + 0.8, lz: v.z }); }
    o.bike = (() => { const b = V.spawn('scooter', { x: V.get(id).x + 8, z: V.get(id).z, heading: 0 }, { driver: 'none' }); const s = V.setStyle(b, { rim: 'chrome' }); V.despawn(b); return s; })();
    EC.setFuel(id, 42); T.save('care'); EC.setFuel(id, 90); V.setStyle(id, { rim: null, roof: null }); T.load('care'); T.step(90);
    const nv = P.vehicle() || P.lastVehicle(); o.after = V.style(nv); o.fuel = EC.fuel(nv).pct;
    const old = T.api('core'); void old; return o;
  });
  ok('8 סוגי חישוקים ו-13 אפשרויות גג', R.rims === 8 && R.roofs === 13, `${R.rims} · ${R.roofs}`);
  ok('תצוגה לפני קנייה', R.pv && R.pv.price === 120 && !R.pv.reason, JSON.stringify(R.pv));
  ok('קנייה: הגלגלים התחלפו, הגג נצבע, ₪220, ולא משלמים פעמיים', R.buy && !R.again && R.roof && R.g0 !== R.g1 && R.paid === 220, `₪${R.paid} ${JSON.stringify(R.st)}`);
  ok('דו־גלגלי — בלי חישוקי מוסך', R.bike === false);
  ok('שמירה וטעינה: החישוקים, הגג והדלק', R.after && R.after.rim === 'chrome' && !!R.after.roof && Math.abs(R.fuel - 42) < 1, `${JSON.stringify(R.after)} ${R.fuel}`);
  }
  // ---------- שמירות אמיתיות מלפני הדלק והרישיונות, ומשימת סיפור עם מיכל כמעט ריק ----------
  if (has('old')) {
    for (const f of ['v204_start', 'v204_middle', 'v204_end', 'v209_start', 'v209_middle', 'v209_end']) {
      const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/save/fixtures', f + '.json'), 'utf8')).raw;
      const o = await page.evaluate((raw) => {
        const { T, A } = C, EC = A('economy'), P = A('player'), V = A('vehicles'), M = A('missions');
        localStorage['tc3d.save.old'] = raw; const r = T.load('old'); T.step(30);
        const me = P.vehicle() || P.lastVehicle(), f0 = me ? EC.fuel(me) : null, p = P.position();
        const mine = EC.ownedVehicles().filter((v) => !v.boat).map((v) => { const vid = EC.takeVehicle(v.id); const q = vid && EC.fuel(vid); return q ? q.pct : null; }).filter((x) => x != null);
        const st = V.spawn('hatch', { x: p.x + 20, z: p.z + 20, heading: 0 }, { driver: 'none' }), street = EC.fuel(st).pct; V.despawn(st);
        const L = M.license;
        const miss = [['LIC-06', 'm04'], ['LIC-02', 'm05'], ['LIC-03', 'm05'], ['LIC-07', 'm07']].filter(([id, m]) => M.isDone(m) && !L.owned(id)).map((x) => x[0]);
        const blocked = M.jobs().filter((j) => ['taxi', 'delivery', 'tow', 'ambulance', 'ground'].includes(j.id) && !j.available && M.isDone({ taxi: 'm05', delivery: 'm05', tow: 'm04', ambulance: 'm07', ground: 'm07' }[j.id])).map((j) => j.id);
        return { r, me: f0 ? f0.pct : 100, mine, street, miss, blocked, own: L.list().filter((l) => l.state === 'owned').map((l) => l.id), done: M.progress().done.length };
      }, raw);
      ok(`${f}: כל רכב מתחיל עם מיכל מלא`, o.r && o.me > 99 && o.street > 99 && o.mine.every((x) => x > 99), JSON.stringify([o.me, o.mine, o.street]));
      ok(`${f}: הרישיונות של מקצועות שנפתחו — בכיס, ואף עבודה לא נחסמה`, !o.miss.length && !o.blocked.length, `${o.done} משימות · ${o.own.join(' ')}`);
    }
    // הדלק מחושב רק לרכב של השחקן: רכבי התנועה לא מקבלים מיכל ולא זוחלים
    const s = await page.evaluate(() => {
      const { T, A } = C, EC = A('economy'), P = A('player'), V = A('vehicles'), M = A('missions'), o = {};
      const id0 = M.list().find((m) => m.status !== 'done' && /^m\d+$/.test(m.id)) || { id: 'm06' };
      C.car('sedan', 1961, 1760, 0); o.id = id0.id; o.start = M.start(id0.id, { force: true }); T.step(30); window.__jobs.enterRole(); o.act = !!M.active();
      let id = P.vehicle(); if (!id) id = C.car('sedan', P.position().x, P.position().z, 0); o.type = V.get(id).type;
      EC.setFuel(id, 6.2); const v = V.get(id); o.min = 100; for (let i = 0; i < 40; i++) { V.teleport(id, { x: v.x + (i % 2 ? 0 : 12), z: v.z, heading: 0 }); T.step(6); if (P.vehicle() === id) o.min = Math.min(o.min, EC.fuel(id).pct); }
      o.same = P.vehicle() === id; o.pct = EC.fuel(id).pct; T.input.hold('up'); T.step(200); o.kmh = V.get(id).kmh; T.input.release('up'); M.abort(); return o;
    });
    ok('משימת סיפור עם מיכל כמעט ריק: הדלק לא יורד מתחת לרזרבה והרכב נוסע', s.start && s.act && s.same && s.min >= 5.9 && s.min < 6.21 && s.pct >= 5.9 && s.kmh > 25, JSON.stringify(s));
  }
  ok('אין שגיאות בקונסול', !errors.length, errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.message.slice(0, 600)); }
await browser.close(); await server.close();
console.log(`\n${n - bad}/${n} עברו`);
process.exit(bad ? 1 : 0);
