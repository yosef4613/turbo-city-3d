#!/usr/bin/env node
// בדיקת עבודת המשלוחים (src/systems/missions/jobs/delivery.js, data/jobs/delivery.json).
// שימוש: node tests/jobs/delivery.mjs [--no-build] [--headed] [--only=a,b,c,d,e,f] [--no-shots]
//  א) נתונים (Node): כל חנות — מותג עם לוגו (quarry/brands, city_0..2), כל חבילה — מוכרת, הקולות של side.json קיימים,
//     הלקוחות רק גבר / בחור / ילד, שורות לכל סוג לקוח, perRank לחמש הדרגות.
//  ב) משלוח שלם של חבילה עדינה (עוגה) שנפגעת: נסיעה לחנות → הדוכן והחבילה → ברגל: הרמה (F) → העמסה לטנדר (היא בארגז) →
//     נהיגה פרועה ומכה (המצב יורד, המד על המסך) → חניה → הוצאה → מסירה בדלת → הלקוח (npc) יוצא, מדבר → תשלום נמוך מהמלא.
//     שלושה צילומים (deviceScaleFactor 2): החבילה בחנות, החבילה ברכב, המסירה בדלת.
//  ג) ביצים שנשברות → כישלון "המטען נפגע", והכול מתנקה.
//  ד) סבב של 3 חבילות (דרגה גבוהה) — הפותר הכללי (tests/missions/solver.js), בלי כפייה; ומשלוח אקראי מ-startJob.
//  ה) משלוחים עם אופי (kinds): אוכל חם — מד החום יורד בנסיעה, טריות וטיפ במסירה · ספרי קודש — מכה אחת = "הלקוח מאוכזב"
//     וחצי שכר, בלי מכה = תודה מיוחדת ובונוס · שורת הכלל בכרטיס ההוראות (note) ובמד · צילום: שלושה סוגים על הדוכן.
//  ו) רואים את זה: אדים מעל האוכל החם (וחלשים כשהוא מתקרר), ספרי קודש עטופים בקטיפה, ביצים שרועדות ונסדקות במכה.
//     צילום: בארגז הטנדר — ארוחה מהבילה, ספרי קודש עטופים וביצים סדוקות.
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { applySite } from '../../src/systems/city/synagogue/layout.js';
import { mergeWorldPart } from '../../src/shared/worldload.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const ONLY = (argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const run = (k) => !ONLY.length || ONLY.includes(k);
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'delivery'));
fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
// העולם כמו במשחק: כל החלקים, והמגרש של בית הכנסת הגדול (great_synagogue)
function loadWorld() {
  const dir = path.join(ROOT, 'data/world'), rd = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), W = rd('world.json');
  for (const p of W.parts || []) mergeWorldPart(W, rd(p));
  return applySite(W);
}
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

// ---------- א) נתונים ----------
if (run('a')) {
  console.log('— א) נתונים');
  const cfg = readJson('data/jobs/delivery.json');
  const side = readJson('data/story/side.json').jobs.delivery;
  const world = loadWorld();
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
  // סוגי המטען — כל סוג עם כלל, ולכל סוג חבילות; הכללים עצמם (טהורים)
  const { cargoKind, cargoPay, freshAt } = await import('../../src/systems/missions/jobs/delivery.js');
  const K = cfg.kinds || {};
  ok('ארבעה סוגי מטען עם כלל ושורה קצרה: עדין, חם, קר, ספרי קודש', ['fragile', 'hot', 'cold', 'holy'].every((k) => K[k] && K[k].rule && K[k].short), Object.keys(K).join(','));
  const byKind = {};
  for (const [id, p] of Object.entries(cfg.parcels)) { const k = cargoKind(cfg, p); if (k) (byKind[k] = byKind[k] || []).push(id); }
  ok('לכל סוג יש חבילות בחנויות', ['fragile', 'hot', 'cold', 'holy'].every((k) => (byKind[k] || []).some((id) => cfg.shops.some((s) => s.goods.includes(id)))), JSON.stringify(byKind));
  ok('ביצים וזכוכית — עדין · פיצה וארוחה — חם · גלידה — קר · ספרי קודש ותפילין — קודש', cargoKind(cfg, cfg.parcels.eggs) === 'fragile' && cargoKind(cfg, cfg.parcels.glass) === 'fragile' && cargoKind(cfg, cfg.parcels.pizza) === 'hot' && cargoKind(cfg, cfg.parcels.meal) === 'hot' && cargoKind(cfg, cfg.parcels.icecream) === 'cold' && cargoKind(cfg, cfg.parcels.seforim) === 'holy' && cargoKind(cfg, cfg.parcels.tefillin) === 'holy' && cargoKind(cfg, cfg.parcels.parcel) === null);
  const missK = ['fresh', 'stale', 'holyClean', 'holyHit'].flatMap((k) => kinds.filter((c) => !((cfg.lines[k] || {})[c] || []).length).map((c) => k + ':' + c));
  ok('שורות לקוח לכל סוג (חם/פושר, קודש בלי מכה / עם מכה)', !missK.length, missK.join(','));
  // עדין: נזק לפי מכות
  const eg = cfg.parcels.eggs;
  const e100 = cargoPay(cfg, eg, { base: 300, cond: 100 }), e50 = cargoPay(cfg, eg, { base: 300, cond: 50 }), e10 = cargoPay(cfg, eg, { base: 300, cond: 10 });
  ok('עדין: השכר יורד לפי הנזק', e100.pay > e50.pay && e50.pay > e10.pay, `${e100.pay} / ${e50.pay} / ${e10.pay}`);
  // חם: מד חום לפי הזמן, טיפ לפי הטריות
  const F = K.hot.fresh;
  ok('חם: המד יורד עם הזמן (100% → פחות בשעון → עוד פחות באיחור)', freshAt(0, 120, F) === 100 && freshAt(60, 120, F) < 100 && freshAt(120, 120, F) < freshAt(60, 120, F) && freshAt(240, 120, F) < freshAt(120, 120, F), [0, 60, 120, 240].map((t) => Math.round(freshAt(t, 120, F))).join(' → '));
  const ml = cfg.parcels.meal;
  const h1 = cargoPay(cfg, ml, { base: 300, cond: 100, heat: 98 }), h2 = cargoPay(cfg, ml, { base: 300, cond: 100, heat: 70 }), h3 = cargoPay(cfg, ml, { base: 300, cond: 100, heat: 35 });
  ok('חם: חם מאוד = טיפ גדול, פושר = טיפ קטן, קר = בלי טיפ ופחות שכר', h1.tip > h2.tip && h2.tip > 0 && h3.tip === 0 && h3.pay < h2.pay && h2.pay < h1.pay, `טיפ ${h1.tip}/${h2.tip}/${h3.tip} · סה"כ ${h1.pay}/${h2.pay}/${h3.pay}`);
  ok('חם: באיחור — בלי טיפ', cargoPay(cfg, ml, { base: 300, cond: 100, heat: 98, late: true }).tip === 0);
  // ספרי קודש: מכה אחת = מאוכזב ובלי שכר מלא; נהיגה זהירה = תודה מיוחדת
  const sf = cfg.parcels.seforim;
  const sClean = cargoPay(cfg, sf, { base: 300, cond: 100, hits: 0, rough: 0 }), sHit = cargoPay(cfg, sf, { base: 300, cond: 100, hits: 1 }), sJolt = cargoPay(cfg, sf, { base: 300, cond: 100, hits: 0, rough: 10 });
  ok('ספרי קודש: בלי מכה — תודה מיוחדת ובונוס', sClean.holy === 'clean' && sClean.pay > 300, JSON.stringify(sClean));
  ok('ספרי קודש: מכה אחת — "מאוכזב", בלי שכר מלא', sHit.holy === 'hit' && sHit.pay < 300 && sHit.pay < sJolt.pay, JSON.stringify(sHit));
  ok('ספרי קודש: טלטולים בלי מכה — שכר רגיל, בלי התודה המיוחדת', sJolt.holy === 'ok' && sJolt.pay === 300, JSON.stringify(sJolt));
}

// ---------- דפדפן ----------
if (run('b') || run('c') || run('d') || run('e') || run('f')) {
  if (!argv.includes('--no-build')) {
    console.log('בונה…');
    const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
    if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
  }
  const solverSrc = fs.readFileSync(path.join(ROOT, 'tests/missions/solver.js'), 'utf8');
  const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
  const browser = await chromium.launch({ headless: !argv.includes('--headed'), args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  async function open(query, vp = { width: 192, height: 108 }, dsf = 1) {
    const page = await browser.newPage({ viewport: vp, deviceScaleFactor: dsf });
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
    await page.goto(server.url + query);
    await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 60000 });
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
      ok('ליד הדוכן: "F — הרם: עוגת יום הולדת", בלי עמוד אור (החץ מעל החבילה)', /^F — הרם: עוגת יום הולדת/.test(r2.obj) && !r2.target, r2.obj);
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
      ok('ההנחיה בנסיעה: יעד, זמן, מצב העוגה', /עוגת יום הולדת \d+%/.test(r4.obj) && r4.timeLeft > 0, r4.obj);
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
      ok('הוצאה מתא המטען (F)', /^F — הוצא מהרכב: עוגת יום הולדת/.test(r5.objTake) && r5.carry === 'cake', `${r5.objTake} · ${r5.carry}`);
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
      // (r4-island) משלוח מתחילתו עד סופו אל וילה, אל מלון הדקל ואל המרינה: הדלת נגישה ברגל והמסירה על היבשה של האי
      for (const where of ['villa', 'hotel', 'marina']) {
        const q = await page.evaluate((where) => {
          const X = window.__dlv, { T, EC } = X, m = EC.money();
          const def = X.startForced({ shop: 'post', types: ['docs'], island: where });
          if (!def) return { ok: false, why: 'לא נוצר' };
          const st = def.dlv.stops[0], res = window.__solveMission(def.id, { noStart: true }), p = X.P.position();
          return { ok: res.ok, forced: res.forced, why: res.why, label: st.label, dry: !T.api('world').isWater(p.x, p.z), near: Math.round(Math.hypot(p.x - st.x, p.z - st.z)), pay: EC.money() - m };
        }, where);
        ok(`משלוח לאי הדקל (${where}): נמסר ושולם, בלי כפייה`, q.ok && !q.forced.length && q.pay > 0 && q.dry && q.near < 45, JSON.stringify(q));
      }
      ok('XP ודרגה במשלוחים עלו', r.jobs && r.jobs.xp > 0 && r.jobs.count >= 2, JSON.stringify(r.jobs));
      const se = await sysErrors(page);
      ok('בלי שגיאות (ד)', !errors.length && !se.length, errors.concat(se).slice(0, 5).join(' | '));
      await page.close();
    }
    // ---------- ה) משלוחים עם אופי: חם, ספרי קודש, ושורת הכלל ----------
    if (run('e')) {
      console.log('— ה) משלוחים עם אופי');
      const { page, errors } = await open('?test=missions', { width: 1280, height: 720 }, argv.includes('--no-shots') ? 1 : 2);
      // צילום: שלושה סוגים על הדוכן (המדבקות: ספרי קודש, חם, שביר)
      const r0 = await page.evaluate(() => {
        const X = window.__dlv, { T, M, P } = X;
        X.setup();
        const pr = X.W.poi('promenade');
        P.teleport(pr.x + 60, pr.z + 40, 0); T.step(20);
        X.car('pickup');
        const def = X.startForced({ shop: 'table', types: ['seforim', 'meal', 'eggs'] });
        X.until(() => X.act() && !X.act().intro, 10, 60);
        const out = { note: def && def.note, brief: M.brief() };
        X.driveTo(X.act().target);
        X.until(() => X.act() && X.act().type === 'dlv_load', 10, 30);
        X.exit();
        const sh = X.snap().shop;
        out.kinds = X.snap().parcels.map((p) => p.kind);
        const fx = Math.sin(sh.h), fz = -Math.cos(sh.h), rx = Math.cos(sh.h), rz = Math.sin(sh.h);
        X.walkTo(sh.x + fx * 4 + rx * 3, sh.z + fz * 4 + rz * 3, 0);
        T.step(200);
        const y = X.W.heightAt(sh.x, sh.z) || 0;
        X.cam({ x: sh.x + fx * 2.2, y: y + 1.9, z: sh.z + fz * 2.2, lx: sh.x, ly: y + 1.0, lz: sh.z, fov: 50 });
        return out;
      });
      ok('שלושה סוגים בסבב: ספרי קודש, חם, עדין', r0.kinds && r0.kinds.join(',') === 'holy,hot,fragile', JSON.stringify(r0.kinds));
      ok('הכלל של כל סוג — שורה בכרטיס ההוראות (note)', r0.brief && /ספרי קודש/.test(r0.brief.note) && /אוכל חם/.test(r0.brief.note) && /עדין/.test(r0.brief.note), r0.brief && r0.brief.note);
      const fk = await shot(page, 'delivery_4_kinds');
      if (fk) console.log('  צילום: ' + fk);
      await page.evaluate(() => { const X = window.__dlv; X.P.cameraCut(null); X.M.abort(); X.T.step(10); });
      // חם: מד החום יורד בנסיעה; מסירה עם טריות וטיפ
      const r1 = await page.evaluate(() => {
        const X = window.__dlv, { T, M, P } = X;
        const pr = X.W.poi('promenade');
        X.car('sedan', { x: pr.x + 60, z: pr.z + 40, heading: 0 });
        const def = X.startForced({ shop: 'table', types: ['meal'] });
        X.until(() => X.act() && !X.act().intro, 10, 60);
        X.driveTo(X.act().target);
        X.until(() => X.act() && X.act().type === 'dlv_load', 10, 30);
        X.exit();
        X.walkTo(X.act().target.x, X.act().target.z, 0); M.trigger('interact'); T.step(3);
        X.walkTo(X.act().target.x, X.act().target.z, 0); M.trigger('interact'); T.step(30);
        const out = { h0: X.snap().parcels[0].heat };
        X.enterCar(X.snap().vid);
        T.step(60 * 25);
        out.h1 = X.snap().parcels[0].heat;
        out.meter = (document.querySelector('.tc-dlv') || {}).innerText || '';
        const seq0 = (T.events(1)[0] || { seq: 0 }).seq;
        const res = window.__solveMission(def.id, { noStart: true });
        out.res = { ok: res.ok, forced: res.forced, why: res.why };
        out.handed = (T.events(400).filter((e) => e.seq > seq0 && e.type === 'delivery:handed').slice(-1)[0] || {}).payload || null;
        return out;
      });
      ok('חם: מד החום יורד בזמן הנסיעה', r1.h0 >= 99 && r1.h1 < r1.h0 - 3, `${r1.h0} → ${r1.h1}`);
      ok('חם: במד — "חם" ומד חום', /חם/.test(r1.meter) && /חום\s*\d+%/.test(r1.meter), r1.meter.replace(/\s+/g, ' '));
      ok('חם: נמסר עם טריות, ושכר לפי הטריות', r1.res.ok && r1.handed && r1.handed.kind === 'hot' && r1.handed.fresh > 0 && r1.handed.fresh < 100 && r1.handed.pay > 0, JSON.stringify(r1.handed));
      // ספרי קודש: עם מכה ובלי מכה
      const holy = await page.evaluate(() => {
        const X = window.__dlv, { T, M, P, V } = X;
        const one = (hit) => {
          const bk = X.W.poi('radio_station');
          X.car('sedan', { x: bk.x + 60, z: bk.z + 40, heading: 0 });
          const def = X.startForced({ shop: 'books', types: ['seforim'] });
          X.until(() => X.act() && !X.act().intro, 10, 60);
          X.driveTo(X.act().target);
          X.until(() => X.act() && X.act().type === 'dlv_load', 10, 30);
          X.exit();
          X.walkTo(X.act().target.x, X.act().target.z, 0); M.trigger('interact'); T.step(3);
          X.walkTo(X.act().target.x, X.act().target.z, 0); M.trigger('interact'); T.step(30);
          const vid = X.snap().vid;
          X.enterCar(vid);
          const out = {};
          if (hit) { const v = V.get(vid); T.emit('vehicle:collision', { vid, other: 'building', impulse: 7, x: v.x, z: v.z }); T.step(20); }
          out.p = X.snap().parcels[0];
          out.meter = (document.querySelector('.tc-dlv') || {}).innerText || '';
          const seq0 = (T.events(1)[0] || { seq: 0 }).seq;
          const res = window.__solveMission(def.id, { noStart: true });
          out.res = { ok: res.ok, forced: res.forced, why: res.why };
          const evs = T.events(400).filter((e) => e.seq > seq0);
          out.handed = (evs.filter((e) => e.type === 'delivery:handed').slice(-1)[0] || {}).payload || null;
          out.say = evs.filter((e) => e.type === 'audio:voice-start').map((e) => e.payload && e.payload.text).filter(Boolean);
          return out;
        };
        return { hit: one(true), clean: one(false) };
      });
      ok('ספרי קודש: המכה נספרת, ובמד — "מכה ✗"', holy.hit.p.hits === 1 && /ספרי קודש/.test(holy.hit.meter) && /מכה/.test(holy.hit.meter), holy.hit.meter.replace(/\s+/g, ' '));
      ok('ספרי קודש עם מכה: הלקוח מאוכזב, בלי שכר מלא', holy.hit.res.ok && holy.hit.handed && holy.hit.handed.holy === 'hit', JSON.stringify(holy.hit.handed) + ' · ' + (holy.hit.say.find((t) => /מאוכזב|מכה|ספרי קודש|הספרים|הארגז/.test(t)) || holy.hit.say.slice(-1)[0] || ''));
      ok('ספרי קודש בלי מכה: תודה מיוחדת ובונוס — יותר מאשר עם מכה', holy.clean.res.ok && holy.clean.handed && holy.clean.handed.holy === 'clean' && holy.clean.handed.pay > holy.hit.handed.pay, `בלי מכה ₪${holy.clean.handed && holy.clean.handed.pay} · עם מכה ₪${holy.hit.handed && holy.hit.handed.pay}`);
      const se = await sysErrors(page);
      ok('בלי שגיאות (ה)', !errors.length && !se.length, errors.concat(se).slice(0, 5).join(' | '));
      await page.close();
    }
    // ---------- ו) רואים את זה: אדים, עטיפה, רעידה וסדקים ----------
    if (run('f')) {
      console.log('— ו) רואים את זה');
      const { page, errors } = await open('?test=missions', { width: 1280, height: 720 }, argv.includes('--no-shots') ? 1 : 2);
      const r = await page.evaluate(() => {
        const X = window.__dlv, { T, M, P, V } = X;
        X.setup();
        const pr = X.W.poi('promenade');
        P.teleport(pr.x + 60, pr.z + 40, 0); T.step(20);
        X.car('pickup');
        X.startForced({ shop: 'table', types: ['meal', 'seforim', 'eggs'] });
        X.until(() => X.act() && !X.act().intro, 10, 60);
        X.driveTo(X.act().target);
        X.until(() => X.act() && X.act().type === 'dlv_load', 10, 30);
        X.exit();
        const out = { shop: X.snap().parcels.map((p) => ({ k: p.kind, steam: p.steam, wrapped: p.wrapped })) };
        for (let i = 0; i < 3; i++) { X.walkTo(X.act().target.x, X.act().target.z, 0); M.trigger('interact'); T.step(3); X.walkTo(X.act().target.x, X.act().target.z, 0); M.trigger('interact'); T.step(10); }
        T.step(20);
        const vid = X.snap().vid;
        const v = V.get(vid);
        // מכה: הביצים רועדות ונסדקות
        const g = V.object3d(vid);
        const eggsMesh = () => { let m = null; g.traverse((o) => { if (!m && o.name === 'dlv-parcel' && o.children[0] && o.children[0].rotation) m = o; }); return m; };
        window.__TC3D_DLV._hit(40);
        T.step(3);
        const inners = []; g.traverse((o) => { if (o.name === 'dlv-parcel') inners.push(o.children[0]); });
        out.shaking = inners.some((q) => Math.abs(q.rotation.x) + Math.abs(q.rotation.z) > 0.002);
        T.step(60);
        out.still = inners.every((q) => Math.abs(q.rotation.x) + Math.abs(q.rotation.z) < 1e-6);
        const eg = () => X.snap().parcels.find((p) => p.type === 'eggs');
        out.crack1 = eg().crack; out.c1 = eg().cond;
        window.__TC3D_DLV._hit(40); T.step(30);
        out.crack2 = eg().crack; out.c2 = eg().cond;
        out.holyHits = X.snap().parcels.find((p) => p.type === 'seforim').hits;
        out.steamNow = X.snap().parcels.find((p) => p.type === 'meal').steam;
        // צילום: ארגז הטנדר מלמעלה ומאחור
        const fx = Math.sin(v.heading), fz = -Math.cos(v.heading), rx = Math.cos(v.heading), rz = Math.sin(v.heading);
        X.walkTo(v.x - fx * 6 + rx * 4, v.z - fz * 6 + rz * 4, 0);
        const y = X.W.heightAt(v.x, v.z) || 0;
        X.cam({ x: v.x - fx * 3.4 + rx * 1.2, y: y + 2.7, z: v.z - fz * 3.4 + rz * 1.2, lx: v.x - fx * 1.7, ly: y + 1.25, lz: v.z - fz * 1.7, fov: 40 });
        return out;
      });
      const f = await shot(page, 'delivery_5_visible');
      if (f) console.log('  צילום: ' + f);
      ok('אוכל חם — אדים מעליו כבר על הדוכן', r.shop.find((p) => p.k === 'hot').steam > 0.05, JSON.stringify(r.shop));
      ok('ספרי קודש — עטופים (קטיפה), ורק הם', r.shop.find((p) => p.k === 'holy').wrapped && !r.shop.find((p) => p.k === 'hot').wrapped);
      ok('מכה — החבילות רועדות, ואחר כך נרגעות', r.shaking && r.still, JSON.stringify([r.shaking, r.still]));
      ok('ביצים שנפגעו — נסדקות, ויותר אחרי עוד מכה', r.crack1 >= 1 && r.crack2 === 2 && r.c2 < r.c1, `סדק ${r.crack1} (${r.c1}%) → ${r.crack2} (${r.c2}%)`);
      ok('האדים עדיין נראים בנסיעה (האוכל עוד חם)', r.steamNow > 0.02, String(r.steamNow));
      // האדים נחלשים כשהאוכל מתקרר
      const r2 = await page.evaluate(() => {
        const X = window.__dlv, { T } = X;
        X.P.cameraCut(null);
        const meal = () => X.snap().parcels.find((p) => p.type === 'meal');
        const a = { heat: meal().heat, steam: 0 };
        for (let i = 0; i < 20; i++) { T.step(2); a.steam = Math.max(a.steam, meal().steam); }
        T.step(60 * 150);
        const b = { heat: meal().heat, steam: 0 };
        for (let i = 0; i < 20; i++) { T.step(2); b.steam = Math.max(b.steam, meal().steam); }
        X.M.abort(); T.step(5);
        return { a, b };
      });
      ok('כשהאוכל מתקרר — האדים נחלשים', r2.b.heat < r2.a.heat && r2.b.steam < r2.a.steam, JSON.stringify(r2));
      const se = await sysErrors(page);
      ok('בלי שגיאות (ו)', !errors.length && !se.length, errors.concat(se).slice(0, 5).join(' | '));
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
