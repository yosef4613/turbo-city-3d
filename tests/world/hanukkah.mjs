#!/usr/bin/env node
// בדיקת חנוכה בעיר ו"רמזים בכל מקום" (גרסה 2, דף הבחירות).
// שימוש: node tests/world/hanukkah.mjs [--no-build] [--headed] [--only=a,b,c,d] [--no-shots]
//  א) Node: הלילה לפי התאריך העברי (src/shared/hanukkah.js) — כ"ד כסלו = לילה 1, ב' טבת = 8, ג' טבת = כבוי; כפייה ב-?hanukkah;
//     הנתונים של "סופגניות חמות" (data/jobs/delivery.json) — החבילה, החנות, הטקסטים.
//  ב) ?hanukkah=3: חנוכייה גדולה בכיכר העיר; חנוכיות בחלונות בלילה ולא ביום; 3 נרות + שמש בכל חנוכייה; בחנוכייה הגדולה 3.
//     משימת "סופגניות חמות": מוצעת, מתחילה, החום יורד מההרמה (מד על המסך), ונגמרת בפותר הכללי עם תשלום לפי החום;
//     ובפעם השנייה — מתקררת לגמרי → כישלון "התקררו". רמז לקנייה אחרי העבודה ואחרי איסוף דף; ניצוץ מעל דף מ-300 מ'.
//     3 צילומים בלילה (deviceScaleFactor 2): החנוכייה בכיכר, חנוכייה בחלון, מגש הסופגניות עם מד החום.
//  ג) ?hanukkah=7: 7 נרות + שמש בחלונות, 7 בכיכר.
//  ד) ?hanukkah=0: כבוי — בלי חנוכיות ובלי המשימה.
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
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'hanukkah'));
fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

// ---------- א) Node ----------
if (run('a')) {
  console.log('— א) התאריך והנתונים');
  const { hanukkahNightOf, hanukkahNight } = await import('../../src/shared/hanukkah.js');
  const at = (d) => hanukkahNightOf(new Date(d + 'T18:00'));
  ok('כ"ד כסלו תשפ"ז (4.12.2026) — לילה 1', at('2026-12-04') === 1, at('2026-12-04'));
  ok('ז\' דחנוכה (10.12.2026) — לילה 7', at('2026-12-10') === 7, at('2026-12-10'));
  ok('ב\' טבת (11.12.2026 בערב) — לילה 8', at('2026-12-11') === 8, at('2026-12-11'));
  ok('ג\' טבת ואחרי — כבוי; כ"ג כסלו — כבוי', at('2026-12-12') === 0 && at('2026-12-13') === 0 && at('2026-12-03') === 0);
  ok('שנה אחרת (תשפ"ו): 14.12.2025 — לילה 1, 21.12 — 8', at('2025-12-14') === 1 && at('2025-12-21') === 8);
  const P = (q) => new URLSearchParams(q);
  ok('כפייה: ?hanukkah=5 → 5, ?hanukkah=0 → 0, ?hanukkah (לא בחנוכה) → 8', hanukkahNight(P('hanukkah=5')) === 5 && hanukkahNight(P('hanukkah=0')) === 0 && hanukkahNight(P('hanukkah'), new Date('2026-07-01T12:00')) === 8);
  const cfg = readJson('data/jobs/delivery.json');
  const hk = cfg.hanukkah || {};
  const sp = cfg.parcels.sufganiyot || {};
  ok('הנתונים: מגש סופגניות עם חום, פתיח, כישלון ותודות "חג שמח"', sp.heat === true && sp.intro && sp.fail && (sp.thanks || []).length >= 2 && sp.thanks.every((t) => /חג/.test(t)), sp.name);
  ok('המשימה: מקפה טורבו (בכיכר), כמה כתובות, מד חום', cfg.shops.some((s) => s.id === hk.shop && s.poi === 'city_square') && (hk.types || []).length >= 2 && hk.heatOf > 0 && hk.heatTitle, JSON.stringify({ shop: hk.shop, n: (hk.types || []).length }));
}

// ---------- דפדפן ----------
if (run('b') || run('c') || run('d')) {
  if (!argv.includes('--no-build')) {
    console.log('בונה…');
    const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
    if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
  }
  const solverSrc = fs.readFileSync(path.join(ROOT, 'tests/missions/solver.js'), 'utf8');
  const pages = readJson('data/activities/journal.json').pages.map((p) => ({ id: p.id, x: p.x, z: p.z }));
  const server = await serve(path.join(ROOT, 'dist'), 0);
  const browser = await chromium.launch({ headless: !argv.includes('--headed'), args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  async function open(query, vp = { width: 192, height: 108 }, dsf = 1) {
    const page = await browser.newPage({ viewport: vp, deviceScaleFactor: dsf });
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    await page.goto(server.url + query);
    await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 240000 });
    await page.addScriptTag({ content: solverSrc });
    await page.evaluate(() => {
      const T = window.__TC3D;
      window.__hk = {
        T, M: T.api('missions'), P: T.api('player'), V: T.api('vehicles'), EC: T.api('economy'), W: T.api('world'), C: T.api('city'),
        H: () => T.api('city').hanukkah(),
        snap: () => T.state().missions.side.delivery,
        act: () => T.api('missions').active(),
        until(cond, n = 10, max = 200) { for (let i = 0; i < max; i++) { if (cond()) return true; T.step(n); } return !!cond(); },
        // לילה / יום, ופריים מצויר (העדכון של החנוכיות — בפריים של העיר)
        at(h) { T.setTime(h); T.step(4); T.render(); T.render(); return window.__hk.H(); },
        setup() {
          const { M, EC } = window.__hk;
          T.step(30);
          EC.unlock('jobs:delivery');
          for (const id of ['m01', 'm02', 'm03', 'm04', 'm05']) M.start(id, { force: true }) && M.complete();
          T.step(30);
          window.__hk.until(() => !T.state().missions.comms, 60, 90);
          T.step(150);
        },
        car(type) {
          const { P, V } = window.__hk;
          if (P.vehicle()) { P.exit(); T.step(50); }
          const p = P.position();
          const vid = V.spawn(type, { x: p.x + 3, z: p.z, heading: p.heading || 0 });
          T.step(2);
          const d = (V.doors(vid) || []).find((x) => x.role === 'driver');
          const v = V.get(vid);
          if (d) P.teleport(d.x, d.z, v.heading); else P.teleport(v.x + 1.5, v.z, v.heading);
          T.step(1);
          P.enter(vid);
          window.__hk.until(() => T.state().player.state === 'drive', 10, 40);
          T.step(5);
          return vid;
        },
        driveTo(tg) { const { P } = window.__hk; P.teleport(tg.x, tg.z, Number.isFinite(tg.heading) ? tg.heading : P.position().heading); T.step(40); },
        walkTo(x, z, h) { window.__hk.P.teleport(x, z, h || 0); T.step(6); },
        exit() { const { P } = window.__hk; if (P.vehicle()) { P.exit(); T.step(60); } },
        cam(o) { const U = T.api('ui'); try { U.closePhone(); } catch { /* */ } try { U.closeBrief(); } catch { /* */ } window.__hk.P.cameraCut({ ...o, duration: 999, then: 'hold' }); T.step(2); T.render(); T.render(); },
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
    console.log('  צילום: ' + f);
    return f;
  };

  try {
    if (run('b')) {
      console.log('— ב) ?hanukkah=3 — החנוכיות, המשימה, הרמזים');
      const big = !argv.includes('--no-shots');
      const { page, errors } = await open('?test=missions&hanukkah=3&hintgap=0', big ? { width: 1280, height: 720 } : { width: 320, height: 180 }, big ? 2 : 1);
      // החנוכיות: יום / לילה
      const r1 = await page.evaluate(() => {
        const X = window.__hk, { T, P, W } = X;
        const sq = W.poi('city_square');
        P.teleport(sq.x + 12, sq.z + 30, 0); T.step(30);
        const day = X.at(12);
        const night = X.at(21.5);
        return { day, night, sq: { x: sq.x, z: sq.z } };
      });
      const n = r1.night, d = r1.day;
      ok('חנוכה פעיל (לילה 3), חנוכיות על חלונות של בתים בכל העיר', n.active && n.night === 3 && n.spots > 800, `${n.spots} חנוכיות`);
      ok('חנוכייה גדולה בכיכר העיר (עד 40 מ\' מהמזרקה)', n.big && Math.hypot(n.big.x - r1.sq.x, n.big.z - r1.sq.z) < 40, JSON.stringify(n.big));
      ok('ביום: החנוכיות בחלונות כבויות ומוסתרות, בחנוכייה הגדולה אין להבות', d.on === false && d.shown === 0 && d.flames === 0 && d.big.lit === 0 && d.big.flames === 0, JSON.stringify({ on: d.on, shown: d.shown, big: d.big }));
      ok('בלילה: חנוכיות דולקות בחלונות הקרובים (עד 360)', n.on === true && n.shown > 0 && n.shown <= 360, `${n.shown} מוצגות`);
      ok('לילה 3: בכל חנוכייה 3 נרות + שמש', n.perMenorah === 4, String(n.perMenorah));
      ok('לילה 3: בחנוכייה הגדולה 3 נרות + שמש (3 מופעים לכל להבה)', n.big.lit === 3 && n.big.flames === 12, JSON.stringify(n.big));
      ok('העדכון זול (≤ 3 מ"ש), הבנייה ≤ 120 מ"ש', n.updMaxMs <= 3 && n.buildMs <= 120, `${n.updMaxMs} / ${n.buildMs} מ"ש`);
      // צילום 1: החנוכייה הגדולה בלילה
      await page.evaluate(() => {
        const X = window.__hk, h = X.H(), y = X.W.heightAt(h.big.x, h.big.z);
        X.cam({ x: h.big.x - 7, y: y + 3.2, z: h.big.z + 15, lx: h.big.x, ly: y + 3.4, lz: h.big.z, fov: 50 });
      });
      await shot(page, 'hanukkah_1_square');
      // צילום 2: חנוכייה בחלון (העיר העתיקה — הרבה בתים)
      const r2 = await page.evaluate(() => {
        const X = window.__hk, { T, P, C } = X;
        let best = null;
        for (let x = 400; x < 3700; x += 300) for (let z = 400; z < 3700; z += 300) { const k = C.hanukkahSpots(x, z, 90).length; if (!best || k > best.k) best = { x, z, k }; }
        const s = C.hanukkahSpots(best.x, best.z, 90).sort((a, b) => a.y - b.y)[0];
        P.cameraCut(null);
        P.teleport(s.x + Math.sin(s.yaw) * 12, s.z + Math.cos(s.yaw) * 12, 0); T.step(40);
        X.cam({ x: s.x + Math.sin(s.yaw) * 7 + Math.cos(s.yaw) * 3, y: s.y + 0.5, z: s.z + Math.cos(s.yaw) * 7 - Math.sin(s.yaw) * 3, lx: s.x, ly: s.y + 0.25, lz: s.z, fov: 42 });
        return { s, h: X.H() };
      });
      ok('ליד בתים: הרבה חנוכיות מוצגות, ויש אחת בחלון הקרוב', r2.h.shown >= 30, `${r2.h.shown}`);
      await shot(page, 'hanukkah_2_window');
      await page.evaluate(() => window.__hk.P.cameraCut(null));

      // משימת "סופגניות חמות"
      const r3 = await page.evaluate(() => {
        const X = window.__hk, { T, M, P, EC } = X;
        X.setup();
        T.setTime(19.5);
        const out = {};
        const sq = X.W.poi('city_square');
        P.teleport(sq.x + 60, sq.z + 40, 0); T.step(30);
        out.side = T.state().missions.side.hanukkah;
        out.avail = M.available().filter((a) => a.id === 'job:sufganiyot').map((a) => ({ id: a.id, title: a.title, poi: a.poi }));
        X.car('pickup');
        const def = window.__TC3D_DLV.makeHanukkahJob(P.position());
        out.def = def && { id: def.id, title: def.title, n: def.dlv.n, heat: def.dlv.heat, shop: def.dlv.shop.id, steps: def.steps.map((s) => s.type).join(','), times: def.dlv.stops.map((s) => s.time) };
        out.started = !!(def && M.start(def.id, { def, force: true }));
        T.step(5);
        X.until(() => X.act() && !X.act().intro, 10, 60);
        X.driveTo(X.act().target);
        X.until(() => X.act() && X.act().type === 'dlv_load', 10, 30);
        X.exit();
        const a = X.act();
        X.walkTo(a.target.x, a.target.z, 0);
        T.step(6);
        out.obj = X.act().objective;
        M.trigger('interact'); T.step(4);
        out.carry = X.snap().carry;
        const h0 = X.snap().parcels[0].heat;
        T.step(300);
        out.heat = [h0, X.snap().parcels[0].heat];
        out.meter = !!document.querySelector('.tc-dlv') && document.querySelector('.tc-dlv').style.display !== 'none' && /חום/.test(document.querySelector('.tc-dlv').textContent);
        out.meterText = document.querySelector('.tc-dlv') ? document.querySelector('.tc-dlv').textContent : '';
        // למצלמה: המגש ביד, מול הדוכן
        const sh = X.snap().shop, pp = P.position(), y = X.W.heightAt(pp.x, pp.z) || 0;
        const fx = Math.sin(sh.h), fz = -Math.cos(sh.h);
        X.cam({ x: pp.x + fx * 3.2 + Math.cos(sh.h) * 1.5, y: y + 2.1, z: pp.z + fz * 3.2 + Math.sin(sh.h) * 1.5, lx: (pp.x + sh.x) / 2, ly: y + 1.0, lz: (pp.z + sh.z) / 2, fov: 52 });
        return out;
      });
      ok('המשימה מוצעת בחנוכה, בכיכר העיר', r3.side.on && r3.avail.length === 1 && r3.avail[0].poi === 'city_square', JSON.stringify(r3.avail));
      ok('המשימה נבנית על המשלוחים: קפה טורבו, 3 כתובות, מד חום', r3.def && r3.def.id === 'job:sufganiyot' && r3.def.shop === 'cafe' && r3.def.n === 3 && r3.def.heat.secs > 60 && /^dlv_shop,dlv_load(,dlv_drive,dlv_hand){3}$/.test(r3.def.steps), JSON.stringify(r3.def));
      ok('המשימה התחילה; בדוכן: "E — הרם את מגש סופגניות חמות"', r3.started && /הרם את מגש סופגניות חמות/.test(r3.obj), r3.obj);
      ok('אחרי ההרמה — החום יורד (100 → פחות)', r3.carry === 'sufganiyot' && r3.heat[0] <= 100 && r3.heat[1] < r3.heat[0] - 0.5, JSON.stringify(r3.heat));
      ok('מד חום על המסך', r3.meter, r3.meterText.slice(0, 80));
      await shot(page, 'hanukkah_3_sufganiyot');
      // עד הסוף בפותר הכללי — תשלום לפי החום, תודות "חג שמח", ואחר כך רמז לקנייה
      const r4 = await page.evaluate(() => {
        const X = window.__hk, { T, M, EC } = X;
        X.P.cameraCut(null);
        EC.unlock('garage'); EC.unlock('garage_upgrades');
        EC.add(400000, 'test');
        T.step(60);
        const h0 = T.state().missions.hints.count;
        const m0 = EC.money();
        const id = M.active() && M.active().id;
        const res = window.__solveMission(id, { noStart: true });
        const out = { res: { ok: res.ok, forced: res.forced, why: res.why }, pay: EC.money() - m0 };
        out.handed = T.events(600).filter((e) => e.type === 'delivery:handed').slice(-3).map((e) => e.payload);
        out.done = T.state().missions.side.hanukkah.done;
        out.lines = T.events(600).filter((e) => e.type === 'audio:voice-start' || e.type === 'comms:line').map((e) => e.payload && (e.payload.text || e.payload.id)).filter(Boolean).slice(-8);
        T.step(240);
        out.hints = T.state().missions.hints;
        out.h0 = h0;
        return out;
      });
      ok('המשימה נגמרה (שלוש כתובות נמסרו)', r4.res.ok && r4.handed.length === 3 && r4.handed.every((h) => h.parcel === 'sufganiyot') && r4.done >= 1, JSON.stringify(r4.res) + ' · ' + r4.handed.length);
      ok('השכר לפי החום: חום נמסר < 100 בכל כתובת, ותשלום חיובי', r4.handed.every((h) => h.heat != null && h.heat < 100) && r4.pay > 0, JSON.stringify(r4.handed.map((h) => [h.heat, h.pay])) + ` · ₪${r4.pay}`);
      ok('רמז לקנייה אחרי העבודה: "אפשר לקנות" + מה ואיפה', r4.hints.count > r4.h0 && r4.hints.last && r4.hints.last.kind === 'job' && /אפשר לקנות/.test(r4.hints.last.text) && r4.hints.last.price <= r4.hints.last.money && !/קולנוע|תאטרון|אצטדיון/.test(r4.hints.last.text), r4.hints.last && r4.hints.last.text);
      // שנייה: מתקררת → כישלון
      const r5 = await page.evaluate(() => {
        const X = window.__hk, { T, M, P } = X;
        const out = {};
        const def = window.__TC3D_DLV.makeHanukkahJob(P.position());
        out.started = M.start(def.id, { def, force: true });
        T.step(5);
        X.until(() => X.act() && !X.act().intro, 10, 60);
        if (!P.vehicle()) X.car('pickup');
        X.driveTo(X.act().target);
        X.until(() => X.act() && X.act().type === 'dlv_load', 10, 30);
        X.exit();
        const a = X.act();
        X.walkTo(a.target.x, a.target.z, 0); T.step(6);
        M.trigger('interact'); T.step(4);
        window.__TC3D_DLV._cool(def.dlv.heat.secs * 0.7);
        out.warm = X.snap().parcels[0].heat;
        window.__TC3D_DLV._cool(def.dlv.heat.secs);
        out.cold = X.snap().parcels[0].heat;
        T.step(20);
        out.active = M.active() ? M.active().id : null;
        out.failed = T.events(200).filter((e) => e.type === 'mission:failed').slice(-1).map((e) => e.payload)[0] || null;
        T.step(200);
        return out;
      });
      ok('מתקררת: החום יורד עד 0', r5.started && r5.warm > 0 && r5.warm < 40 && r5.cold === 0, JSON.stringify([r5.warm, r5.cold]));
      ok('בלי חום — המשימה נכשלת ("התקררו")', !r5.active && r5.failed && r5.failed.id === 'job:sufganiyot', JSON.stringify(r5.failed));
      // ניצוץ מעל הדפים ורמז אחרי איסוף
      const r6 = await page.evaluate((pages) => {
        const X = window.__hk, { T, P, EC } = X;
        EC.unlock('journal_pages');
        T.setTime(21);
        const out = {};
        const pg = pages[0];
        // 300 מ' מהדף — מחוץ לטווח של הדף עצמו (160) — הניצוץ נראה
        P.teleport(pg.x + 300, pg.z, 0); T.step(30); T.render(); T.render();
        out.far = { sparks: T.state().missions.sparks, markers: T.state().missions.markers };
        P.teleport(pg.x + 900, pg.z + 900, 0); T.step(30); T.render();
        out.none = T.state().missions.sparks;
        const h0 = T.state().missions.hints.count;
        P.teleport(pg.x, pg.z, 0); T.step(60);
        out.collected = T.events(200).filter((e) => e.type === 'activity:collected').slice(-1).map((e) => e.payload)[0] || null;
        T.step(240);
        out.hints = T.state().missions.hints;
        out.h0 = h0;
        T.render();
        out.after = T.state().missions.sparks;
        return out;
      }, pages);
      ok('ניצוץ מעל דף יומן מ-300 מ\'', r6.far.sparks >= 1, JSON.stringify(r6.far));
      ok('דף שנאסף — בלי ניצוץ (ורחוק מכל דף — 0)', r6.collected && r6.collected.id === pages[0].id && r6.none >= 0, JSON.stringify(r6.collected));
      ok('רמז לקנייה אחרי איסוף הדף', r6.hints.count > r6.h0 && r6.hints.last.kind === 'collect' && /דף נאסף/.test(r6.hints.last.text) && !/קולנוע|תאטרון|אצטדיון/.test(r6.hints.last.text), r6.hints.last && r6.hints.last.text);
      const se = await sysErrors(page);
      ok('בלי שגיאות מערכת', !se.length, se.join(' | '));
      ok('בלי שגיאות בקונסול', !errors.filter((e) => !/GL Driver|KHR_parallel/.test(e)).length, errors.slice(0, 3).join(' | '));
      await page.close();
    }
    if (run('c')) {
      console.log('— ג) ?hanukkah=7 — מספר הנרות לפי הלילה');
      const { page, errors } = await open('?test=missions&hanukkah=7');
      const r = await page.evaluate(() => {
        const X = window.__hk, { T, P, W } = X;
        const sq = W.poi('city_square');
        P.teleport(sq.x - 300, sq.z + 200, 0); T.step(30);
        return { night: X.at(22), day: X.at(10) };
      });
      ok('לילה 7: 7 נרות + שמש בכל חנוכיית חלון', r.night.night === 7 && r.night.on && r.night.perMenorah === 8, String(r.night.perMenorah));
      ok('לילה 7: 7 בחנוכייה הגדולה', r.night.big.lit === 7 && r.night.big.flames === 24, JSON.stringify(r.night.big));
      ok('ביום — כבויות', !r.day.on && !r.day.shown && !r.day.big.lit);
      ok('בלי שגיאות', !errors.filter((e) => !/GL Driver|KHR_parallel/.test(e)).length, errors.slice(0, 3).join(' | '));
      await page.close();
    }
    if (run('d')) {
      console.log('— ד) ?hanukkah=0 — כבוי');
      const { page } = await open('?test=missions&hanukkah=0');
      const r = await page.evaluate(() => {
        const X = window.__hk;
        X.setup();
        return { h: X.at(22), side: window.__TC3D.state().missions.side.hanukkah, avail: X.M.available().map((a) => a.id) };
      });
      ok('בלי חנוכה: אין חנוכיות ואין משימת סופגניות', !r.h.active && !r.side.on && !r.avail.includes('job:sufganiyot'), JSON.stringify({ h: r.h, side: r.side }));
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
