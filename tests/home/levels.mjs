#!/usr/bin/env node
// בית השחקן — 8 הרמות (r3-home8). בונה, מגיש את dist, פותח ?test ובודק דרך __TC3D:
//   · שני בתים: "הבית שלי" (player_home, המגרש החדש) ובית השכן (neighbor_home, הבית של יוסף — לא השתנה); שניהם במפה.
//   · רמה 1 בהתחלה; כל 8 רמות החוץ נבנות (הבניינים, הקומות, מספר החניות 1,2,4,5,7,8,10,12, בריכה מרמה 5, מנחת ב-7–8),
//     בתקציב: רחוק ≤ 3,000 משולשים, קרוב ≤ 45,000, עד 3 קריאות ציור.
//   · קנייה: מחירי המשחק הקודם (4,200 … 80,000), הכסף יורד, הרמה עולה, חוץ ופנים בנפרד, בלי כסף — לא; "הצץ" — מצלמה,
//     בלי לקנות, E חוזר; שמירה וטעינה של הרמות.
//   · המוסך: רכב שנקנה (economy.buyVehicle) חונה באמת בחניה בבית (vehicles.get ליד חניה).
//   · הדלת: נכנסים ויוצאים בהליכה (F ו-E לא מכניסים ולא מוציאים); ליד המיטה F → חלון שינה/שמירה; "לנוח שעתיים" מקדם את השעון ושומר. בית השכן: נכנסים ויוצאים, בלי שינה.
//   · אין שגיאות. ‏--shots: צילומי 8 רמות החוץ (וגם "לפני" — אם TC3D_BEFORE מצביע על בנייה ישנה) ל-docs/v2/home8/.
// שימוש: node tests/home/levels.mjs [--no-build] [--shots]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const SHOTS = argv.includes('--shots') ? path.join(ROOT, 'docs/v2/home8') : null;
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const GARAGE = [1, 2, 4, 5, 7, 8, 10, 12];
const PRICES = [0, 4200, 9000, 17000, 28000, 35000, 55000, 80000];

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(240000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=11');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 240000 });

  // ---- 1) שני בתים, רמה 1 ----
  const s1 = await page.evaluate(() => {
    const T = window.__TC3D; T.step(5);
    const H = T.api('home'), W = T.api('world');
    const ui = T.state().ui;
    return { st: T.statuses().home, contract: T.contract().home || null, poi: H.poi(), pois: H.pois(), info: H.info(), lv: H.levels(), n: H.neighbor.info(), wp: W.poi('player_home'), map: ui && ui.map, trees: (() => { const i = H.info(); return W.query(i.x, i.z, 12).trees; })() };
  });
  ok('המערכת עלתה, החוזה מלא', s1.st === 'ok' && !s1.contract, s1.st);
  ok('"הבית שלי" (player_home) ובית השכן (neighbor_home)', s1.poi && s1.poi.id === 'player_home' && s1.pois.length === 2 && s1.pois[1].id === 'neighbor_home' && s1.pois[1].name === 'בית השכן', JSON.stringify(s1.pois.map((p) => p.id + ':' + p.name)));
  ok('הבית החדש במגרש נפרד (≥ 25 מ\' מבית השכן)', s1.info && s1.n && Math.hypot(s1.info.x - s1.n.x, s1.info.z - s1.n.z) > 25, `${Math.round(Math.hypot(s1.info.x - s1.n.x, s1.info.z - s1.n.z))} מ'`);
  ok('world.poi(player_home) = הבית החדש', s1.wp && Math.hypot(s1.wp.x - s1.poi.x, s1.wp.z - s1.poi.z) < 0.5, JSON.stringify(s1.wp));
  ok('בהתחלה: חוץ 1, פנים 1, חניה אחת', s1.lv && s1.lv.ext === 1 && s1.lv.int === 1 && s1.info.stalls.length === 1, JSON.stringify(s1.lv));
  ok('בלי עצים של העולם במגרש', s1.trees === 0, String(s1.trees));
  const mp = await page.evaluate(() => { const T = window.__TC3D; T.api('ui').openMap(); T.step(2); const m = T.state().ui.map; T.api('ui').closeMap(); T.step(1); return m; });
  ok('"הבית שלי" במפה', mp && mp.home === true, JSON.stringify(mp));

  // ---- 2) כל 8 רמות החוץ ----
  const lv = await page.evaluate(() => {
    const T = window.__TC3D, H = T.api('home'), out = [];
    for (let n = 1; n <= 8; n++) {
      const t0 = performance.now();
      H.setLevels(n, 1); T.step(2);
      const i = H.info(), s = H.stats();
      out.push({ n, ms: Math.round(performance.now() - t0), sites: i.sites, stalls: i.stalls.length, aqua: i.aqua, pad: i.pad, far: s.far, near: s.near, calls: s.calls, stallsY: i.stalls.every((q) => Number.isFinite(q.y)) });
    }
    H.setLevels(1, 1); T.step(2);
    return out;
  });
  for (const r of lv) {
    ok(`רמה ${r.n}: ${r.sites.join('+')}, ${r.stalls} חניות${r.aqua ? ', בריכה' : ''}${r.pad ? ', מנחת' : ''}`, r.stalls === GARAGE[r.n - 1] && r.aqua === r.n >= 5 && r.pad === r.n >= 7 && r.stallsY, `בנייה ${r.ms} מ"ש`);
    ok(`רמה ${r.n}: רחוק ${r.far} ≤ 3000, קרוב ${r.near} ≤ 45000, ≤ 3 קריאות`, r.far <= 3000 && r.near <= 45000 && r.calls <= 3);
  }
  ok('רמות 7–8: אגפים (אחוזה + אגף, ארמון + 2 אגפים)', lv[6].sites.includes('PH7W') && lv[7].sites.filter((s) => s === 'PH8W').length === 2, lv[7].sites.join(','));

  // ---- 3) קנייה, הצצה, שמירה ----
  const b = await page.evaluate(() => {
    const T = window.__TC3D, H = T.api('home'), E = T.api('economy');
    const m0 = E.money();
    const poor = H.canBuy('ext');
    const noMoney = m0 < 4200 ? !H.buyLevel('ext') : true;
    E.add(400000, 'test');
    const m1 = E.money();
    const peek = H.peek('ext'); T.step(20);
    const pk = H.peeking(), cam = T.state().render && T.state().render.cameraOverride;
    const lvDuring = H.levels().ext;
    T.input.tap('action'); T.step(3);
    const after = H.peeking();
    const ok1 = H.buyLevel('ext'); T.step(2);
    const m2 = E.money();
    const ok2 = H.buyLevel('int'); T.step(2);
    const m3 = E.money();
    const lv = H.levels(), st = H.info().stalls.length;
    const ev = T.events(40).map((e) => e.type);
    const save = T.saveData ? T.saveData() : null;
    return { m0, poor, noMoney, m1, peek, pk, lvDuring, after, ok1, ok2, m2, m3, lv, st, ev, cam: !!cam };
  });
  ok('בלי מספיק כסף — אי אפשר לקנות', b.noMoney && (b.m0 >= 4200 || (b.poor && !b.poor.ok)), JSON.stringify(b.poor));
  ok('"הצץ": רמה 2 מוצגת בלי לקנות, E חוזר', b.peek && b.pk && b.pk.n === 2 && b.lvDuring === 1 && !b.after, JSON.stringify(b.pk));
  ok('קניית חוץ רמה 2: ₪4,200, 2 חניות', b.ok1 && b.m1 - b.m2 === PRICES[1] && b.lv.ext === 2 && b.st === 2, `${b.m1} → ${b.m2}`);
  ok('קניית פנים רמה 2 בנפרד: ₪4,200', b.ok2 && b.m2 - b.m3 === PRICES[1] && b.lv.int === 2, `${b.m2} → ${b.m3}`);
  ok('אירוע home:upgraded', b.ev.includes('home:upgraded'));
  // כל המחירים עד 8
  const all = await page.evaluate(() => {
    const T = window.__TC3D, H = T.api('home'), E = T.api('economy'), out = [];
    for (let n = 3; n <= 8; n++) { const m = E.money(); const r = H.buyLevel('ext'); out.push({ n, r, paid: m - E.money() }); }
    const last = H.canBuy('ext');
    return { out, last, lv: H.levels() };
  });
  ok('מחירי השדרוג 3–8 כמו במשחק הקודם (9,000 … 80,000)', all.out.every((o) => o.r && o.paid === [0, 0, 0, 9000, 17000, 28000, 35000, 55000, 80000][o.n]) && all.lv.ext === 8 && !all.last.ok, JSON.stringify(all.out.map((o) => o.paid)));
  // שמירה וטעינה
  const sv = await page.evaluate(() => {
    const T = window.__TC3D, H = T.api('home');
    const slice = T.systems && T.systems.save ? null : null;
    const core = T.api('core');
    const saved = core.save('save3');
    H.setLevels(3, 5); T.step(2);
    const mid = H.levels();
    const loaded = core.load('save3'); T.step(3);
    return { saved, mid, loaded, lv: H.levels() };
  });
  ok('שמירה וטעינה: הרמות חוזרות (8 / 2)', sv.saved && sv.loaded && sv.mid.ext === 3 && sv.lv.ext === 8 && sv.lv.int === 2, JSON.stringify(sv));

  // ---- 4) המוסך: רכב שנקנה חונה בבית ----
  const g = await page.evaluate(() => {
    const T = window.__TC3D, H = T.api('home'), E = T.api('economy'), V = T.api('vehicles'), P = T.api('player');
    E.add(300000, 'test');
    const cat = E.vehicleCatalog().filter((v) => !v.owned);
    const bought = [];
    for (const c of cat) { if (bought.length >= 2) break; if (E.unlock) { try { E.unlock('garage'); } catch (e) { /* */ } } if (E.buyVehicle(c.id)) bought.push(c.id); }
    const i = H.info();
    // השחקן מגיע הביתה ברגל
    if (P.mode() === 'drive') { P.exit(); T.step(60); }
    P.teleport(i.door.x, i.door.z + 3, 0); T.step(5);
    H.syncCars(); T.step(30);
    const parked = H.parkedCars();
    const stalls = H.info().stalls;
    const near = parked.map((p) => { const v = V.get(p.vid); if (!v) return 99; return Math.min(...stalls.map((s) => Math.hypot(v.x - s.x, v.z - s.z))); });
    return { bought, owned: E.ownedVehicles().length, parked, near };
  });
  ok('רכבים של השחקן חונים בחניות בבית', g.parked.length >= 1 && g.near.every((d) => d < 2.5), JSON.stringify(g));

  // ---- 5) הדלת: נכנסים בהליכה (F ו-E לא עושים כלום); בפנים: הולכים, מדרגות, מיטה → חלון שינה; "לנוח שעתיים"; יציאה ----
  const d = await page.evaluate(async () => {
    const T = window.__TC3D, H = T.api('home'), P = T.api('player'), nap = (ms) => new Promise((r) => setTimeout(r, ms));
    const walkUntil = async (done) => { T.input.hold('up'); for (let k = 0; k < 80 && !done(); k++) { T.step(4); await nap(16); } T.input.release('up'); T.step(4); return done(); };
    const keys = async () => { const was = H.inside(), o = {}; for (const k of ['action', 'use']) { T.input.tap(k); T.step(12); await nap(120); o[k] = H.inside() === was; try { T.api('ui').closePhone(); } catch { /* */ } } return o; };
    T.setTime(14); T.step(1);
    const i = H.info();
    P.teleport(i.door.x, i.door.z + 0.6, 0); T.step(10);
    const near = H.nearDoor();
    const pr = T.state().ui.prompt;
    const kOut = await keys();
    const stillOut = !H.inside() && P.mode() === 'foot';
    await walkUntil(() => H.inside());
    const inside = H.inside(), st = H.stats(), ctrl = P.controlEnabled();
    const w0 = H.interior().walker;
    const entry = { x: w0.x, z: w0.z }; // נקודת הכניסה — מטר פנימה מהדלת
    const wk = H.walker(); const wkOk = !!(wk && wk.house === 'player' && Number.isFinite(wk.eyeY) && wk.climbing === null && wk.free(wk.x, wk.z) === true && wk.free(wk.x + 500, wk.z) === false);
    T.input.hold('up'); T.step(60); T.input.release('up'); T.step(1);
    const w1 = H.interior().walker;
    const toBed = H.goToAction('sleep'); T.step(2);
    const prBed = T.state().ui.prompt;
    T.input.tap('action'); T.step(3);
    const choice = !!document.querySelector('.choice.on') && T.events(10).some((e) => e.type === 'home:door-menu');
    T.api('ui').closeChoice('home8-door'); T.step(1);
    const r = H.sleepFor('h2'); T.step(2);
    const tod = T.state().tod, ev = T.events(30).map((e) => e.type);
    // ליד הדלת מבפנים: F ו-E לא מוציאים; יוצאים בהליכה
    H.walkTo(entry.x, entry.z - 0.6, Math.PI, 0); T.step(2);
    await nap(2100); T.step(4);
    const prIn = T.state().ui.prompt;
    const kIn = await keys();
    const stillIn = H.inside();
    const x = await walkUntil(() => !H.inside()); T.step(3);
    const p = P.position();
    return { kOut, stillOut, kIn, stillIn, prIn, near, pr, inside, st, ctrl, wkOk, walked: Math.hypot(w1.x - w0.x, w1.z - w0.z), toBed, prBed, choice, r, tod, ev, x, out: !H.inside(), atDoor: Math.hypot(p.x - i.door.x, p.z - i.door.z), ctrl2: P.controlEnabled(), interiorAfter: H.stats().interior };
  });
  ok('בדלת: בלי כפתור כניסה, F ו-E לא עושים כלום', d.near && !/להיכנס/.test(JSON.stringify(d.pr || '')) && d.kOut.action && d.kOut.use && d.stillOut, JSON.stringify({ pr: d.pr, ...d.kOut }));
  ok('הולכים דרך הדלת — נכנסים (הפנים נבנה, שליטת השחקן כבויה)', d.inside && d.st.interior > 1000 && d.ctrl === false, `פנים ${d.st.interior} משולשים`);
  ok('הולכים בפנים', d.walked > 0.8, d.walked.toFixed(2));
  ok('api: home.walker() — מצב ההולך ובדיקת חסימה (למצלמה המשותפת)', d.wkOk);
  ok('ליד המיטה: "לישון", F → חלון שינה', d.toBed && JSON.stringify(d.prBed || '').includes('לישון') && d.choice, JSON.stringify(d.prBed));
  ok('"לנוח שעתיים": 14:00 → 16:00 ונשמר', d.r && Math.abs(d.tod - 16) < 0.1 && d.ev.includes('home:slept') && d.ev.includes('core:saved'), `tod=${d.tod}`);
  ok('ליד הדלת מבפנים: בלי כפתור יציאה, F ו-E לא מוציאים', !/לצאת/.test(JSON.stringify(d.prIn || '')) && d.kIn.action && d.kIn.use && d.stillIn, JSON.stringify({ pr: d.prIn, ...d.kIn }));
  ok('יציאה בהליכה: בדלת, עם שליטה, הפנים משוחרר', d.x && d.out && d.atDoor < 1.5 && d.ctrl2 && d.interiorAfter === 0, JSON.stringify({ at: d.atDoor, i: d.interiorAfter }));

  // ---- 5ב) כל 8 רמות הפנים: נכנסים, יש מיטה, מדרגות עובדות (עלייה וירידה), יוצאים ----
  const inn = await page.evaluate(() => {
    const T = window.__TC3D, H = T.api('home'), P = T.api('player'), out = [];
    for (let n = 1; n <= 8; n++) {
      H.setLevels(n, n); T.step(2);
      const i = H.info();
      P.teleport(i.door.x, i.door.z, 0); T.step(3);
      const e = H.enter(); T.step(2);
      const I = H.interior();
      const beds = I.actions.filter((a) => a.act === 'sleep').length;
      // מדרגות: לכל מהלך — מגיעים לתחתית (goToAction לא מכיר מדרגות; משתמשים ב-API הבדיקה של ההולך)
      let climbed = 0;
      for (let f = 0; f < I.floors - 1; f++) {
        const ok = H.stairsTest ? H.stairsTest(f) : false;
        if (ok) climbed++;
      }
      const x = H.exit(); T.step(2);
      out.push({ n, e, x, tris: I.tris, floors: I.floors, flights: I.flights, beds, acts: I.actions.length, climbed });
    }
    H.setLevels(1, 1); T.step(2);
    return out;
  });
  for (const r of inn) ok(`פנים רמה ${r.n}: ${r.floors} קומות, ${r.acts} נקודות פעולה, מיטות ${r.beds}, מדרגות ${r.climbed}/${r.flights}`, r.e && r.x && r.beds >= 1 && r.climbed === r.flights && r.tris > 3000 && r.tris < 90000, `${r.tris} משולשים`);
  // הצצה בפנים
  const pi = await page.evaluate(() => {
    const T = window.__TC3D, H = T.api('home');
    const p = H.peek('int'); T.step(20);
    const pk = H.peeking(), st = { peek: (H.interior() || {}).tris || 0 };
    T.input.tap('action'); T.step(3);
    return { p, pk, tris: st.peek, after: H.peeking(), interior: H.stats().interior };
  });
  ok('"הצץ" בפנים: הפנים ברמה הבאה נבנה ומוצג, E חוזר ומשחרר', pi.p && pi.pk && pi.pk.kind === 'int' && pi.tris > 3000 && !pi.after && pi.interior === 0, JSON.stringify(pi));

  // ---- 6) בית השכן: ביקור, בלי שינה ----
  const n = await page.evaluate(() => {
    const T = window.__TC3D, H = T.api('home');
    const e = H.neighbor.enter(); T.step(5);
    const inside = H.inside();
    const x = H.neighbor.exit(); T.step(3);
    return { e, inside, x, out: !H.inside() };
  });
  ok('בית השכן: נכנסים ויוצאים', n.e && n.inside && n.x && n.out, JSON.stringify(n));

  // ---- צילומים ----
  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true });
    await page.evaluate(() => { const s = document.createElement('style'); s.textContent = '.tcui{display:none!important}'; document.head.appendChild(s); });
    for (let lvN = 1; lvN <= 8; lvN++) {
      for (const [name, e, l, fov, tod] of [['ext', [-20, 22, 34], [4, 2, -1], 55, 10.5], ['night', [-14, 12, 30], [2, 3, -2], 55, 21.5]]) {
        if (name === 'night' && ![1, 5, 8].includes(lvN)) continue;
        await page.evaluate(([n, e, l, fov, tod]) => {
          const T = window.__TC3D, H = T.api('home');
          if (H.levels().ext !== n) H.setLevels(n, 1);
          const i = H.info(), O = [3374, 803];
          T.setTime(tod);
          T.api('player').teleport(O[0] - 26, O[1] + 1, 1.57);
          T.api('render').setCameraOverride({ x: O[0] + e[0], y: i.y0 + e[1], z: O[1] + e[2], lx: O[0] + l[0], ly: i.y0 + l[1], lz: O[1] + l[2], fov });
          T.step(40);
        }, [lvN, e, l, fov, tod]);
        await page.evaluate(() => window.__TC3D.render && window.__TC3D.render());
        await page.screenshot({ path: path.join(SHOTS, `${name}_${lvN}.jpg`), type: 'jpeg', quality: 82 });
      }
    }
    // הפנים: לכל רמה — הסלון ועוד חדר (חדר ההורים / המטבח), בערב
    for (let lvN = 1; lvN <= 8; lvN++) for (const [what, flip] of [['sit', 0], ['sleep', 1], ['cook', 0]]) {
      if (what === 'cook' && lvN % 2) continue;
      if (what === 'sleep' && !(lvN % 2)) continue;
      await page.evaluate(([n, what, flip]) => {
        const T = window.__TC3D, H = T.api('home'), P = T.api('player');
        if (H.inside()) H.exit();
        H.setLevels(n, n); T.setTime(19.5); T.step(2);
        const i = H.info(); P.teleport(i.door.x, i.door.z, 0); T.step(2);
        H.enter(); T.step(2);
        H.goToAction(what);
        const w = H.interior().walker;
        H.walkTo(w.x, w.z, Math.atan2(i.x - w.x, -(i.z - w.z)) + (flip ? Math.PI : 0), w.f);
        T.step(12);
      }, [lvN, what, flip]);
      await page.evaluate(() => window.__TC3D.render && window.__TC3D.render());
      await page.screenshot({ path: path.join(SHOTS, `in_${lvN}_${what}.jpg`), type: 'jpeg', quality: 82 });
    }
    await page.evaluate(() => { const H = window.__TC3D.api('home'); if (H.inside()) H.exit(); });
    await page.evaluate(() => window.__TC3D.api('render').setCameraOverride(null));
    console.log('צילומים: ' + SHOTS);
  }
  ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.close();
} catch (e) {
  ok('הבדיקה רצה עד הסוף', false, e && e.stack);
}
await browser.close();
server.close && server.close();
const fail = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - fail}/${results.length} עברו`);
process.exit(fail ? 1 : 0);
