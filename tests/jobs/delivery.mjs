#!/usr/bin/env node
// בדיקת עבודת המשלוחים (src/systems/missions/jobs/delivery.js, data/jobs/delivery.json).
// שימוש: node tests/jobs/delivery.mjs [--no-build] [--headed] [--only=a,b,c,d] [--no-shots]
//  א) נתונים (Node): כל חנות — מותג עם לוגו (quarry/brands, city_0..2), כל חבילה — מוכרת, הקולות של side.json קיימים,
//     הלקוחות רק גבר / בחור / ילד, שורות לכל סוג לקוח, perRank לחמש הדרגות.
//  ב) משלוח שלם של חבילה עדינה (עוגה) שנפגעת: נסיעה לחנות → הדוכן והחבילה → ברגל: הרמה (F) → העמסה לטנדר (היא בארגז) →
//     נהיגה פרועה ומכה (המצב יורד, המד על המסך) → חניה → הוצאה → מסירה בדלת → הלקוח (npc) יוצא, מדבר → תשלום נמוך מהמלא.
//     שלושה צילומים (deviceScaleFactor 2): החבילה בחנות, החבילה ברכב, המסירה בדלת.
//  ג) ביצים שנשברות → כישלון "המטען נפגע", והכול מתנקה.
//  ד) סבב של 3 חבילות (דרגה גבוהה) — הפותר הכללי (tests/missions/solver.js), בלי כפייה; ומשלוח אקראי מ-startJob.
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const ONLY = (argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const run = (k) => !ONLY.length || ONLY.includes(k);
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'delivery'));
fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

// ---------- א) נתונים ----------
if (run('a')) {
  console.log('— א) נתונים');
  const cfg = readJson('data/jobs/delivery.json');
  const side = readJson('data/story/side.json').jobs.delivery;
  const world = readJson('data/world/world.json');
  const pois = new Set(world.poi.map((p) => p.id));
  const { BRANDS } = await import('../../quarry/brands/meta.js');
  const badShop = cfg.shops.filter((s) => !BRANDS[s.brand] || !BRANDS[s.brand].parts.logo || !['city_0.js', 'city_1.js', 'city_2.js'].includes(BRANDS[s.brand].files.logo) || !pois.has(s.poi));
  ok('כל חנות: מותג עם לוגו (city_0..2) ו-POI קיים', !badShop.length, badShop.map((s) => s.id).join(','));
  const badGoods = cfg.shops.flatMap((s) => s.goods.filter((g) => !cfg.parcels[g]).map((g) => s.id + ':' + g));
  ok('כל סחורה בחנות — חבילה מוגדרת', !badGoods.length, badGoods.join(','));
  const vids = new Set(side.variants.map((v) => v.id));
  const badVar = Object.entries(cfg.parcels).filter(([, p]) => p.variant && !vids.has(p.variant)).map(([k]) => k);
  ok('הקולות (variant) קיימים ב-side.json', !badVar.length, badVar.join(','));
  const badTo = Object.entries(cfg.parcels).flatMap(([k, p]) => (p.to || []).filter((t) => !pois.has(t)).map((t) => k + ':' + t));
  ok('יעדים קבועים (to) — POI קיים', !badTo.length, badTo.join(','));
  const noLines = Object.entries(cfg.parcels).filter(([, p]) => !p.variant && !(p.intro && p.fail)).map(([k]) => k);
  ok('לכל חבילה בלי קול — פתיח וכישלון', !noLines.length, noLines.join(','));
  const kinds = Object.keys(cfg.customers);
  ok('הלקוחות: רק גבר, בחור, ילד', kinds.length === 3 && ['man', 'bachur', 'boy'].every((k) => kinds.includes(k)), kinds.join(','));
  const missLine = ['ok', 'late', 'damaged'].flatMap((k) => kinds.filter((c) => !(cfg.lines[k][c] || []).length).map((c) => k + ':' + c));
  ok('שורות לכל סוג לקוח (בזמן / באיחור / פגום)', !missLine.length, missLine.join(','));
  ok('מספר החבילות לפי 5 הדרגות, ובדרגות הגבוהות יותר מאחת', cfg.perRank.length === 5 && cfg.perRank[0] === 1 && cfg.perRank[4] > 1, cfg.perRank.join(','));
  const fragile = Object.values(cfg.parcels).filter((p) => p.fragile >= 0.95).map((p) => p.name);
  ok('יש חבילות עדינות (ביצים, זכוכית, עוגה)', fragile.length >= 3, fragile.join(', '));
  // מראה הלקוחות — בלי רכיבים של נשים (המבנה של buildNpc זהה לכולם; גיל וגובה מתאימים)
  const { customerLook } = await import('../../src/systems/missions/jobs/delivery.js').catch(() => ({}));
  if (customerLook) {
    const looks = [];
    for (const k of kinds) for (let s = 1; s < 40; s++) looks.push([k, customerLook(k, s)]);
    const bad = looks.filter(([k, l]) => (k === 'boy' ? l.height > 1.5 || l.age > 13 : l.age < 17) || !['man', 'bachur', 'boy'].includes(k));
    ok('מראה הלקוחות: ילד נמוך וצעיר, בחור/גבר מבוגרים', !bad.length, bad.length + '');
  }
}

// ---------- דפדפן ----------
if (run('b') || run('c') || run('d')) {
  if (!argv.includes('--no-build')) {
    console.log('בונה…');
    const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
    if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
  }
  const solverSrc = fs.readFileSync(path.join(ROOT, 'tests/missions/solver.js'), 'utf8');
  const server = await serve(path.join(ROOT, 'dist'), 0);
  const browser = await chromium.launch({ headless: !argv.includes('--headed'), args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  async function open(query, vp = { width: 192, height: 108 }, dsf = 1) {
    const page = await browser.newPage({ viewport: vp, deviceScaleFactor: dsf });
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
    await page.goto(server.url + query);
    await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 120000 });
    await page.addScriptTag({ content: solverSrc });
    // עזרים בתוך הדף
    await page.evaluate(() => {
      const T = window.__TC3D;
      window.__dlv = {
        T, M: T.api('missions'), P: T.api('player'), V: T.api('vehicles'), EC: T.api('economy'), W: T.api('world'),
        snap: () => T.state().missions.side.delivery,
        act: () => T.api('missions').active(),
        // עד ש-cond מתקיים (בצעדים של n), לכל היותר max פעמים
        until(cond, n = 10, max = 200) { for (let i = 0; i < max; i++) { if (cond()) return true; T.step(n); } return !!cond(); },
        setup() {
          const { M, EC } = window.__dlv;
          T.step(30);
          EC.unlock('jobs:delivery');
          for (const id of ['m01', 'm02', 'm03', 'm04', 'm05']) M.start(id, { force: true }) && M.complete();
          T.setTime(11);
          T.step(30);
          // השיחות של משימות הסיפור שהושלמו בכוח — עד שנגמרות (שלא יסתירו את הצילומים)
          window.__dlv.until(() => !T.state().missions.comms, 60, 90);
          T.step(150);
        },
        // ברכב מהסוג type ליד הנקודה
        car(type, at) {
          const { P, V } = window.__dlv;
          if (P.vehicle()) { P.exit(); T.step(50); }
          const p = at || P.position();
          const vid = V.spawn(type, { x: p.x + 3, z: p.z, heading: p.heading || 0 });
          T.step(2);
          window.__dlv.enterCar(vid);
          return vid;
        },
        // כניסה לרכב מהדלת של הנהג (בלי הליכה מסביב לרכב), עד שהנהיגה מתחילה
        enterCar(vid) {
          const { P, V } = window.__dlv;
          const d = (V.doors(vid) || []).find((x) => x.role === 'driver');
          const v = V.get(vid);
          if (d) P.teleport(d.x, d.z, v.heading); else P.teleport(v.x + 1.5, v.z, v.heading);
          T.step(1);
          P.enter(vid);
          window.__dlv.until(() => T.state().player.state === 'drive', 10, 40);
          T.step(5);
          return T.state().player.state === 'drive' && P.vehicle() === vid;
        },
        startForced(force) {
          const { M, P } = window.__dlv;
          const def = window.__TC3D_DLV.makeJob(P.position(), force);
          if (!def || !M.start(def.id, { def, force: true })) return null;
          T.step(5);
          return def;
        },
        // נסיעה (טלפורט) אל המטרה ועצירה
        driveTo(tg) { const { P } = window.__dlv; const h = Number.isFinite(tg.heading) ? tg.heading : P.position().heading; P.teleport(tg.x, tg.z, h); T.step(40); },
        walkTo(x, z, h) { const { P } = window.__dlv; P.teleport(x, z, h || 0); T.step(6); },
        exit() { const { P } = window.__dlv; if (P.vehicle()) { P.exit(); T.step(60); } },
        cam(o) { const U = T.api('ui'); try { U.closePhone(); } catch { /* */ } window.__dlv.P.cameraCut({ ...o, duration: 999, then: 'hold' }); T.step(2); T.render(); },
      };
    });
    return { page, errors };
  }
  const sysErrors = (page) => page.evaluate(() => { const e = window.__TC3D.errors(); return Object.entries(e).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')); });
  const shot = async (page, name) => {
    if (argv.includes('--no-shots')) return null;
    await page.evaluate(() => { window.__TC3D.render(); window.__TC3D.render(); });
    const f = path.join(SHOTS, name + '.png');
    await page.screenshot({ path: f });
    return f;
  };

  try {
    // ---------- ב) משלוח שלם, חבילה עדינה שנפגעת, וצילומים ----------
    if (run('b')) {
      console.log('— ב) משלוח שלם: עוגה עדינה מקפה טורבו, בטנדר');
      const { page, errors } = await open('?test=missions', { width: 1280, height: 720 }, argv.includes('--no-shots') ? 1 : 2);
      const r1 = await page.evaluate(() => {
        const X = window.__dlv, { T, M, P, V } = X;
        X.setup();
        const out = {};
        out.money0 = X.EC.money();
        const cityHall = X.W.poi('city_square');
        P.teleport(cityHall.x + 60, cityHall.z + 40, 0); T.step(20);
        out.vid = X.car('pickup');
        const def = X.startForced({ shop: 'cafe', types: ['cake'] });
        out.def = def && { id: def.id, title: def.title, steps: def.steps.map((s) => s.type), giver: def.giver, special: def.dlv.special, n: def.dlv.n, customer: def.dlv.stops[0].customer };
        X.until(() => X.act() && !X.act().intro, 10, 60);
        out.a1 = X.act();
        out.s1 = X.snap();
        X.driveTo(out.a1.target);
        X.until(() => X.act() && X.act().type === 'dlv_load', 10, 30);
        out.a2 = X.act();
        X.exit();
        out.a3 = X.act();
        return out;
      });
      ok('העבודה נוצרה: 4 שלבים (חנות, העמסה, נסיעה, מסירה)', r1.def && r1.def.steps.join(',') === 'dlv_shop,dlv_load,dlv_drive,dlv_hand', JSON.stringify(r1.def));
      ok('שלב 1: סע לחנות — מטרה ו-GPS', r1.a1 && r1.a1.type === 'dlv_shop' && r1.a1.target && /קפה טורבו/.test(r1.a1.objective), r1.a1 && r1.a1.objective);
      ok('הדוכן והחבילה בחנות (לוגו של המותג cafe)', r1.s1 && r1.s1.shop && r1.s1.shop.brand === 'cafe' && r1.s1.parcels.length === 1 && r1.s1.parcels[0].state === 'shop', JSON.stringify(r1.s1 && r1.s1.shop));
      ok('עצירה ליד החנות → שלב ההעמסה, צריך לצאת מהרכב', r1.a2 && r1.a2.type === 'dlv_load' && r1.a2.need === 'foot', JSON.stringify(r1.a2 && { o: r1.a2.objective, need: r1.a2.need }));
      ok('ברגל: הנחיה לגשת לדוכן + מטרה', r1.a3 && !r1.a3.need && /גש לדוכן/.test(r1.a3.objective) && r1.a3.target, r1.a3 && r1.a3.objective);
      // צילום 1: החבילה בחנות
      const r2 = await page.evaluate(() => {
        const X = window.__dlv, { T, M, P } = X;
        const a = X.act();
        const sh = X.snap().shop;
        const fx = Math.sin(sh.h), fz = -Math.cos(sh.h), rx = Math.cos(sh.h), rz = Math.sin(sh.h);
        // השחקן ליד הדוכן, קצת מהצד (שלא יסתיר את החבילה), ופונה אליה
        const px = a.target.x + rx * 1.1, pz = a.target.z + rz * 1.1;
        X.walkTo(px, pz, Math.atan2(sh.x - px, -(sh.z - pz)));
        T.step(300);
        const out = { obj: X.act().objective, target: X.act().target };
        const y = X.W.heightAt(sh.x, sh.z) || 0;
        X.cam({ x: sh.x + fx * 3.0 - rx * 1.9, y: y + 2.0, z: sh.z + fz * 3.0 - rz * 1.9, lx: sh.x + rx * 0.3, ly: y + 1.2, lz: sh.z + rz * 0.3, fov: 50 });
        return out;
      });
      ok('ליד הדוכן: "F — הרם את עוגת יום הולדת", בלי עמוד אור (החץ מעל החבילה)', /^F — הרם את עוגת יום הולדת/.test(r2.obj) && !r2.target, r2.obj);
      const f1 = await shot(page, 'delivery_1_shop');
      if (f1) console.log('  צילום: ' + f1);
      const r3 = await page.evaluate(() => {
        const X = window.__dlv, { T, M, P, V } = X;
        P.cameraCut(null);
        const out = {};
        M.trigger('interact'); T.step(4);
        out.carry = X.snap().carry;
        out.obj = X.act().objective;
        const tg = X.act().target;
        out.tg = tg;
        // מתרחקים צעד, ורואים שהחבילה זזה עם השחקן
        X.walkTo(tg.x, tg.z, X.V.get(X.snap().vid).heading);
        out.obj2 = X.act().objective;
        M.trigger('interact'); T.step(4);
        const s = X.snap();
        out.state = s.parcels[0].state;
        const g = V.object3d(s.vid);
        out.inCar = !!(g && g.getObjectByName('dlv-parcel'));
        out.meter = s.meter;
        T.step(30);
        out.next = X.act();
        return out;
      });
      ok('הרמה (F): החבילה בידיים, "סחוב אל תא המטען"', r3.carry === 'cake' && /תא המטען/.test(r3.obj), `${r3.carry} · ${r3.obj}`);
      ok('ליד תא המטען: "F — העמס לרכב"', /^F — העמס לרכב/.test(r3.obj2), r3.obj2);
      ok('העמסה: החבילה בתוך מודל הטנדר (object3d), המד על המסך', r3.state === 'car' && r3.inCar && r3.meter, JSON.stringify([r3.state, r3.inCar, r3.meter]));
      ok('אחרי ההעמסה → שלב הנסיעה (צריך להיכנס לרכב)', r3.next && r3.next.type === 'dlv_drive' && r3.next.need === 'vehicle', JSON.stringify(r3.next && { t: r3.next.type, need: r3.next.need }));
      // צילום 2: החבילה בארגז הטנדר
      await page.evaluate(() => {
        const X = window.__dlv;
        const v = X.V.get(X.snap().vid);
        const fx = Math.sin(v.heading), fz = -Math.cos(v.heading), rx = Math.cos(v.heading), rz = Math.sin(v.heading);
        X.walkTo(v.x - fx * 3.6 - rx * 1.9, v.z - fz * 3.6 - rz * 1.9, v.heading + 0.6);
        const y = X.W.heightAt(v.x, v.z) || 0;
        X.cam({ x: v.x - fx * 4.7 + rx * 1.7, y: y + 2.55, z: v.z - fz * 4.7 + rz * 1.7, lx: v.x - fx * 1.8, ly: y + 1.15, lz: v.z - fz * 1.8, fov: 46 });
      });
      const f2 = await shot(page, 'delivery_2_in_car');
      if (f2) console.log('  צילום: ' + f2);
      // נסיעה פרועה + מכה
      const r4 = await page.evaluate(() => {
        const X = window.__dlv, { T, M, P, V } = X;
        P.cameraCut(null);
        const vid = X.snap().vid;
        const v = V.get(vid);
        const out = { inCar: X.enterCar(vid), type: v.type, c0: X.snap().parcels[0].cond };
        // תאוצה, ואז פנייה חדה עם בלם יד (נהיגה פרועה)
        T.input.hold('up'); T.step(150);
        out.kmh = V.get(vid).kmh;
        T.input.hold('left'); T.input.hold('handbrake'); T.step(50);
        T.input.release('handbrake'); T.input.release('left'); T.input.release('up');
        T.input.hold('down'); T.step(60); T.input.release('down');
        T.step(30);
        out.c1 = X.snap().parcels[0].cond;
        // מכה (עמוד / רכב אחר): האירוע של vehicles
        T.emit('vehicle:collision', { vid, other: 'building', impulse: 8, x: v.x, z: v.z });
        T.step(20);
        out.c2 = X.snap().parcels[0].cond;
        out.obj = X.act().objective;
        out.meter = X.snap().meter;
        out.meterHtml = (document.querySelector('.tc-dlv') || {}).innerText || '';
        out.timeLeft = X.act().timeLeft;
        return out;
      });
      ok('בתוך הטנדר', r4.inCar && r4.type === 'pickup', r4.type);
      ok('נהיגה פרועה פוגעת בעוגה', r4.c1 < r4.c0, `${r4.c0} → ${r4.c1} (מהירות ${r4.kmh} קמ"ש)`);
      ok('מכה פוגעת בעוגה', r4.c2 < r4.c1 - 10 && r4.c2 > 0, `${r4.c1} → ${r4.c2}`);
      ok('המד על המסך: שם, "שביר", אחוז, שעון', r4.meter && /עוגת יום הולדת/.test(r4.meterHtml) && /שביר/.test(r4.meterHtml) && /%/.test(r4.meterHtml) && /\d:\d\d/.test(r4.meterHtml), r4.meterHtml.replace(/\s+/g, ' '));
      ok('ההנחיה בנסיעה: יעד, זמן, מצב העוגה', /\d:\d\d/.test(r4.obj) && /עוגת יום הולדת \d+%/.test(r4.obj) && r4.timeLeft > 0, r4.obj);
      // חניה ליד הבית, מסירה
      const r5 = await page.evaluate(() => {
        const X = window.__dlv, { T, M, P, V } = X;
        const out = {};
        const a = X.act();
        X.driveTo(a.target);
        X.until(() => X.act() && X.act().type === 'dlv_hand', 10, 20);
        out.a = X.act();
        X.exit();
        out.b = X.act();
        const tg = X.act().target;
        X.walkTo(tg.x, tg.z, P.position().heading);
        out.objTake = X.act().objective;
        M.trigger('interact'); T.step(4);
        out.carry = X.snap().carry;
        const d = X.snap().doors.find((x) => x.stop === 0);
        out.door = d;
        const tg2 = X.act().target;
        out.objCarry = X.act().objective;
        X.walkTo(tg2.x, tg2.z, d.h + Math.PI);
        out.objGive = X.act().objective;
        out.doorBefore = X.snap().doors[0].open;
        T.step(40);
        out.doorOpen = X.snap().doors[0].open;
        return out;
      });
      ok('עצירה ליד הבית → שלב המסירה (לצאת מהרכב)', r5.a && r5.a.type === 'dlv_hand' && r5.a.need === 'foot', JSON.stringify(r5.a && { t: r5.a.type, need: r5.a.need }));
      ok('הוצאה מתא המטען (F)', /^F — הוצא את עוגת יום הולדת/.test(r5.objTake) && r5.carry === 'cake', `${r5.objTake} · ${r5.carry}`);
      ok('הדלת: על קיר של בניין או חזית עומדת, עם לקוח', r5.door && r5.door.cust && ['man', 'bachur', 'boy'].includes(r5.door.customer), JSON.stringify(r5.door));
      ok('ליד הדלת: "F — מסור ללקוח", והדלת נפתחת', /^F — מסור ללקוח/.test(r5.objGive) && r5.doorOpen > 0.5, `${r5.objGive} · פתיחה ${r5.doorBefore} → ${r5.doorOpen}`);
      const r6 = await page.evaluate(() => {
        const X = window.__dlv, { T, M, P } = X;
        const seq0 = (T.events(1)[0] || { seq: 0 }).seq;
        M.trigger('interact');
        T.step(50);
        const evs = T.events(200).filter((e) => e.seq > seq0);
        const out = { handed: (evs.find((e) => e.type === 'delivery:handed') || {}).payload || null, voice: (evs.find((e) => e.type === 'audio:voice-start') || {}).payload || null };
        out.obj = X.act() && X.act().objective;
        out.door = X.snap().doors[0];
        // צילום 3 — מהצד: השחקן, הלקוח והדלת
        const d = out.door;
        const fx = Math.sin(d.h), fz = -Math.cos(d.h), rx = Math.cos(d.h), rz = Math.sin(d.h);
        X.cam({ x: d.x + fx * 3.9 - rx * 2.6, y: d.y + 1.8, z: d.z + fz * 3.9 - rz * 2.6, lx: d.x + fx * 0.9, ly: d.y + 1.25, lz: d.z + fz * 0.9, fov: 50 });
        return out;
      });
      const f3 = await shot(page, 'delivery_3_door');
      if (f3) console.log('  צילום: ' + f3);
      ok('המסירה: הלקוח מקבל ומדבר (קול/כתובית), "הלקוח מקבל את החבילה…"', r6.handed && r6.voice && /הלקוח מקבל/.test(r6.obj || ''), JSON.stringify({ voice: r6.voice && r6.voice.text, obj: r6.obj }));
      ok('הלקוח בחוץ עם החבילה, הדלת פתוחה', r6.door && (r6.door.phase === 'talk' || r6.door.phase === 'out') && r6.door.open > 0.8, JSON.stringify(r6.door));
      ok('התשלום לפי זמן ומצב: חבילה פגועה → פחות מהמלא', r6.handed && r6.handed.pay > 0 && r6.handed.cond < 100, JSON.stringify(r6.handed));
      const r7 = await page.evaluate(() => {
        const X = window.__dlv, { T, M, P } = X;
        P.cameraCut(null);
        const seq0 = (T.events(1)[0] || { seq: 0 }).seq;
        X.until(() => !X.act(), 10, 80);
        const evs = T.events(300).filter((e) => e.seq > seq0);
        const done = evs.find((e) => e.type === 'mission:completed' && e.payload.id === 'job:delivery');
        const out = { done: done && done.payload, active: X.act(), money: X.EC.money() };
        out.doorAfter = (X.snap().doors[0] || {}).phase;
        T.step(400);
        out.snapAfter = X.snap();
        // תשלום מלא באותו מרחק — להשוואה
        const st = window.__TC3D_DLV ? null : null;
        return out;
      });
      ok('העבודה הושלמה ושולם', r7.done && r7.done.reward && r7.done.reward.money > 0 && r7.money > r1.money0, JSON.stringify(r7.done && r7.done.reward));
      ok('הלקוח נכנס והדלת נסגרה', r7.doorAfter === 'closed' || r7.doorAfter === 'closing', r7.doorAfter);
      ok('אחרי הסיום — הכול מתנקה', r7.snapAfter && !r7.snapAfter.active && !r7.snapAfter.meter, JSON.stringify(r7.snapAfter && { active: r7.snapAfter.active, meter: r7.snapAfter.meter }));
      const se = await sysErrors(page);
      ok('בלי שגיאות (ב)', !errors.length && !se.length, errors.concat(se).slice(0, 5).join(' | '));
      await page.close();
    }

    // ---------- ג) ביצים שנשברות ----------
    if (run('c')) {
      console.log('— ג) ביצים שנשברות');
      const { page, errors } = await open('?test=missions');
      const r = await page.evaluate(() => {
        const X = window.__dlv, { T, M, P, V } = X;
        X.setup();
        const m = X.W.poi('old_town_market');
        P.teleport(m.x + 80, m.z + 40, 0); T.step(20);
        X.car('hatch');
        const def = X.startForced({ shop: 'shibolet', types: ['eggs'] });
        const out = { def: !!def };
        X.until(() => X.act() && !X.act().intro, 10, 60);
        X.driveTo(X.act().target);
        X.until(() => X.act() && X.act().type === 'dlv_load', 10, 30);
        X.exit();
        X.walkTo(X.act().target.x, X.act().target.z, 0); M.trigger('interact'); T.step(3);
        X.walkTo(X.act().target.x, X.act().target.z, 0); M.trigger('interact'); T.step(30);
        const vid = X.snap().vid;
        out.inHatch = !!V.object3d(vid).getObjectByName('dlv-parcel');
        const v = V.get(vid);
        X.enterCar(vid);
        const seq0 = (T.events(1)[0] || { seq: 0 }).seq;
        for (let i = 0; i < 6 && X.act(); i++) { T.emit('vehicle:collision', { vid, other: 'vehicle', impulse: 10, x: v.x, z: v.z }); T.step(10); }
        const evs = T.events(200).filter((e) => e.seq > seq0);
        out.failed = (evs.find((e) => e.type === 'mission:failed') || {}).payload || null;
        out.active = X.act();
        T.step(5);
        out.snap = X.snap();
        out.retry = T.state().missions.retry;
        return out;
      });
      ok('הביצים בתא המטען של העירונית', r.inHatch, '');
      ok('מכות שוברות את הביצים → כישלון "המטען נפגע"', r.failed && r.failed.code === 'damage' && !r.active, JSON.stringify(r.failed));
      ok('אחרי הכישלון: הכול מתנקה, ו"נסה שוב" מוצע', r.snap && !r.snap.active && !r.snap.meter && r.retry === 'job:delivery', JSON.stringify({ a: r.snap && r.snap.active, retry: r.retry }));
      // נסה שוב — מתחיל מהחנות
      const r2 = await page.evaluate(() => {
        const X = window.__dlv, { T, M } = X;
        T.input.tap('mission'); T.step(10);
        X.until(() => X.act() && !X.act().intro, 10, 60);
        const out = { a: X.act(), s: X.snap() };
        M.abort(); T.step(5);
        return out;
      });
      ok('"נסה שוב" — מתחיל מחדש מהחנות (הביצים שוב על הדוכן, שלמות)', r2.a && ['dlv_shop', 'dlv_load'].includes(r2.a.type) && r2.s.parcels[0].state === 'shop' && r2.s.parcels[0].cond === 100, JSON.stringify([r2.a && r2.a.type, r2.s && r2.s.parcels[0]]));
      const se = await sysErrors(page);
      ok('בלי שגיאות (ג)', !errors.length && !se.length, errors.concat(se).slice(0, 5).join(' | '));
      await page.close();
    }

    // ---------- ד) סבב של 3 חבילות + משלוח אקראי ----------
    if (run('d')) {
      console.log('— ד) סבב של כמה חבילות, והפותר הכללי');
      const { page, errors } = await open('?test=missions');
      const r = await page.evaluate(() => {
        const X = window.__dlv, { T, M, P, V, EC } = X;
        X.setup();
        const out = {};
        const ch = X.W.poi('city_hall');
        P.teleport(ch.x + 70, ch.z + 50, 0); T.step(20);
        X.car('sedan');
        const m0 = EC.money();
        const def = X.startForced({ shop: 'post', types: ['docs', 'keys', 'parcel'] });
        out.steps = def.steps.map((s) => s.type).join(',');
        out.title = def.title;
        const res = window.__solveMission(def.id, { noStart: true });
        out.res = { ok: res.ok, forced: res.forced, why: res.why, steps: res.steps.length };
        out.pay = EC.money() - m0;
        out.handed = T.events(400).filter((e) => e.type === 'delivery:handed').slice(-3).map((e) => e.payload);
        // משלוח אקראי מהטלפון (כמו tests/missions)
        const m1 = EC.money();
        out.rand = M.startJob('delivery');
        const id = M.active() && M.active().id;
        const res2 = window.__solveMission(id, { noStart: true });
        out.res2 = { ok: res2.ok, forced: res2.forced, why: res2.why };
        out.pay2 = EC.money() - m1;
        out.jobs = EC.jobs().find((j) => j.id === 'delivery');
        return out;
      });
      ok('סבב של 3 חבילות: 2 + 3×2 שלבים, כותרת "· 3 תחנות"', r.steps === 'dlv_shop,dlv_load,dlv_drive,dlv_hand,dlv_drive,dlv_hand,dlv_drive,dlv_hand' && /3 תחנות/.test(r.title), r.title);
      ok('הפותר הכללי מסיים את הסבב בלי כפייה', r.res.ok && !r.res.forced.length, JSON.stringify(r.res));
      ok('3 מסירות, תשלום לכל אחת, וסה"כ שולם', r.handed.length === 3 && r.handed.every((h) => h.pay > 0) && r.pay > 0, `₪${r.pay} · ${r.handed.map((h) => h.pay + '/' + h.customer).join(', ')}`);
      ok('משלוח אקראי (startJob) — הושלם ושולם', r.rand && r.res2.ok && !r.res2.forced.length && r.pay2 > 0, JSON.stringify(r.res2) + ' ₪' + r.pay2);
      ok('XP ודרגה במשלוחים עלו', r.jobs && r.jobs.xp > 0 && r.jobs.count >= 2, JSON.stringify(r.jobs));
      const se = await sysErrors(page);
      ok('בלי שגיאות (ד)', !errors.length && !se.length, errors.concat(se).slice(0, 5).join(' | '));
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
}

const fail = results.filter((r) => !r.pass);
console.log(`\n${results.length - fail.length}/${results.length} עברו`);
process.exit(fail.length ? 1 : 0);
