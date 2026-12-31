#!/usr/bin/env node
// בדיקת מערכת המשטרה (police): בונה (אלא אם ‎--no-build), מגיש את dist ופותח בדפדפן (Playwright).
// 1) ?test=police — הרצף הדטרמיניסטי (src/systems/police/scenario.js): עבירה ← כוכב ← מרדף ← הסלמה ל-5 (8 ניידות,
//    מסוק, מחסום) ← בריחה אמיתית (כוכב אחרי כוכב) ← "נתפסת" (קנס, חזרה ליד מטה המשטרה). בודק את הסדר, את ההוגנות
//    (אף ניידת לא נוצרה בטווח הראייה של השחקן), את עלות ה-update עם 8 ניידות (≤ 0.6 מ"ש), ואין שגיאות בקונסול.
// 2) דטרמיניזם: אותו רצף פעמיים (3,000 צעדים) → אותו מצב בדיוק.
// 3) ?test — כמו משימה 18: setWanted(3) ← ניידות ומסוק מגיעים, police:spotted / police:search; setEnabled(false) ← הכול נעלם;
//    addHeat / clear; עבירות דרך האירועים (traffic:hit, city:prop-broken, vehicle:collision מול ניידת).
// 4) ?test&failrun=police — מעבר לגיבוי בלי שגיאות; 5) ?test&fallback=<כל השאר> — המשטרה עובדת מול גרסאות הגיבוי.
// שימוש: node tests/police/police.mjs [--no-build] [--headed] [--only=1,3]
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
if (!argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const ONLY = (argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean).map(Number);
const want = (n) => !ONLY.length || ONLY.includes(n);
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
// מדידת זמן כשהמחשב עמוס (עומס > מספר הליבות): מדווחים ולא נכשלים, אלא אם TC3D_STRICT=1
const LOADED = !process.env.TC3D_STRICT && os.loadavg()[0] > os.cpus().length;
const timing = (name, cond, info = '') => (LOADED && !cond ? console.log(`~ ${name} — ${info} (המחשב עמוס: ${os.loadavg()[0].toFixed(1)} על ${os.cpus().length} ליבות — לא נספר)`) : ok(name, cond, info));

const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({
  headless: !argv.includes('--headed'),
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
});
async function open(query) {
  // חלון קטן: הציור בתוכנה איטי, והבדיקה היא של הסימולציה
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 240000 });
  return { page, errors };
}

try {
  // 1) הרצף המלא
  if (want(1)) {
    const { page, errors } = await open('?test=police&tod=22&seed=1');
    const r = await page.evaluate(() => {
      const T = window.__TC3D;
      const seenLevels = [];
      let s = null;
      let afterOffense = null, chaseUnits = 0, heli = false, peakUnits = 0, rb = false, levels5 = false;
      for (let i = 0; i < 1200; i++) {
        s = T.step(30).police;
        const sc = s.scenario;
        if (afterOffense == null && sc.phase === 'chase') afterOffense = s.wanted;
        if (sc.phase === 'chase' || sc.phase === 'escalate') chaseUnits = Math.max(chaseUnits, s.units);
        if (s.heli) heli = true;
        if (s.wanted === 5) levels5 = true;
        if (s.roles && s.roles.block) rb = true;
        peakUnits = Math.max(peakUnits, s.total);
        if (!seenLevels.length || seenLevels[seenLevels.length - 1] !== s.wanted) seenLevels.push(s.wanted);
        if (sc.phase === 'done') break;
      }
      s = T.step(150).police; // המסך הכהה של המעצר נגמר → ליד המטה
      const ev = T.events(400).map((e) => e.type);
      return { s, afterOffense, chaseUnits, heli, peakUnits, rb, levels5, seenLevels, ev, statuses: T.statuses(), contract: T.contract(), money: T.api('economy').money(), hq: T.api('world').poi('police_hq'), pl: T.api('player').position() };
    });
    const sc = r.s.scenario;
    const log = sc.log.map((l) => `[${l.t}] ${l.msg}`);
    console.log('   ' + log.filter((l) => /כוכבים|ברח|נתפס|בשיא|מרדף/.test(l)).join('\n   '));
    ok('police במצב ok', r.statuses.police === 'ok', JSON.stringify(r.statuses.police));
    ok('ה-api לפי החוזה', !r.contract.police, JSON.stringify(r.contract));
    ok('עבירה (4 פגיעות ברכבים) → כוכב אחד', r.afterOffense === 1, `רמה ${r.afterOffense}`);
    ok('מרדף: לפחות 2 ניידות', r.chaseUnits >= 2, `${r.chaseUnits}`);
    ok('הסלמה עד 5 כוכבים', r.levels5);
    ok('בשיא: 8 ניידות (כולל מחסום)', r.peakUnits >= 8, `${r.peakUnits}`);
    ok('מסוק משטרה ב-3+', r.heli);
    ok('מחסום ב-4+', r.rb);
    // הבריחה עצמה נבדקת ב-escape_rate.mjs --gate (24 נקודות, שיעור בטווח): זרע אחד כאן היה הטלת מטבע
    console.log('   בריחה מ-5 כוכבים בזרע הזה: ' + (sc.escaped && sc.escaped.prev === 5 ? 'ברח' : 'נעצר'));
    ok('נתפסת: police:busted עם קנס', sc.busted && sc.busted.fine > 0 && r.ev.includes('police:busted'), JSON.stringify(sc.busted));
    const hd = r.hq ? Math.hypot(r.pl.x - r.hq.x, r.pl.z - r.hq.z) : -1;
    ok('אחרי המעצר — ליד מטה המשטרה', hd >= 0 && hd < 160, `${Math.round(hd)} מ'`);
    const bad = (r.s.spawnLog || []).filter((x) => x.seen || (x.role !== 'block' && x.d < 150));
    ok('הוגנות: אף ניידת לא נוצרה מול השחקן', bad.length === 0, `${(r.s.spawnLog || []).length} יצירות, ${bad.length} בעייתיות`);
    const pf = r.s.perf;
    console.log(`   עלות update עם 8 ניידות: ממוצע ${pf.avg8} מ"ש · חציון ${pf.p50} · 95% ${pf.p95} · 99% ${pf.p99} (${pf.n8} צעדים)`);
    timing('ביצועים: ≤ 0.6 מ"ש לצעד עם 8 ניידות (ממוצע ו-95%)', pf.n8 > 300 && pf.avg8 <= 0.6 && pf.p95 <= 0.6, `ממוצע ${pf.avg8}, 95% ${pf.p95}`);
    ok('אין שגיאות בקונסול (רצף)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // 2) דטרמיניזם
  if (want(2)) {
    const run = async () => {
      const { page, errors } = await open('?test=police&tod=22&seed=4');
      const s = await page.evaluate(() => { const T = window.__TC3D; let st; for (let i = 0; i < 10; i++) st = T.step(300); return { p: st.police, pl: st.player, v: st.vehicles }; });
      await page.close();
      delete s.p.perf;
      return { s, errors };
    };
    const a = await run(), b = await run();
    ok('דטרמיניסטי: אותו רצף → אותו מצב (3,000 צעדים)', JSON.stringify(a.s) === JSON.stringify(b.s), `★${a.s.p.wanted} ${a.s.p.total} ניידות`);
    ok('אין שגיאות בקונסול (דטרמיניזם)', a.errors.length + b.errors.length === 0);
  }

  // 3) כמו משימה 18 + ה-api
  if (want(3)) {
    const { page, errors } = await open('?test&tod=21&seed=2');
    const r = await page.evaluate(() => {
      const T = window.__TC3D;
      const P = T.api('police');
      const out = {};
      T.step(10);
      P.setWanted(3, 'mission');
      out.w = P.wanted();
      out.wantedEv = T.events(50).filter((e) => e.type === 'police:wanted').map((e) => e.payload);
      let s;
      // r3-police-fair: משימה שמזעיקה — חסד של missionGrace (10) שנ' עד שהניידות יוצאות
      for (let i = 0; i < 18; i++) s = T.step(60).police;
      out.units = P.units();
      out.heli = !!s.heli;
      // השחקן עומד במקום — הניידות מגיעות, מקיפות, ו"נתפסת"
      for (let i = 0; i < 60 && !T.events(400).some((e) => e.type === 'police:busted'); i++) T.step(60);
      out.busted = T.events(400).find((e) => e.type === 'police:busted');
      T.step(120);
      const hq = T.api('world').poi('police_hq'), pp = T.api('player').position();
      out.hqDist = hq ? Math.hypot(pp.x - hq.x, pp.z - hq.z) : -1;
      out.ev = T.events(400).map((e) => e.type);
      // משימה בלי משטרה
      P.setEnabled(false);
      out.offW = P.wanted();
      for (let i = 0; i < 10; i++) s = T.step(60).police;
      out.offUnits = P.units();
      out.offTotal = s.total;
      for (const a of ['x1', 'x2', 'x3', 'x4']) T.emit('traffic:hit', { vid: T.api('player').vehicle(), aiVid: a, impulse: 9 });
      T.step(2);
      out.offHit = P.wanted();
      P.setEnabled(true);
      // עבירות דרך האירועים
      const vid = T.api('player').vehicle();
      // r3-police-fair: פגיעה ב-~32 קמ"ש (impulse 9 מ'/ש') = 3 חום; 4 פגיעות → כוכב
      for (const a of ['a1', 'a2', 'a3', 'a4']) { T.emit('traffic:hit', { vid, aiVid: a, impulse: 9 }); T.step(10); }
      T.step(2);
      out.hit2 = P.wanted();
      T.emit('city:prop-broken', { id: 'p1', kind: 'lamp', x: 0, z: 0, by: vid });
      P.addHeat(1, 'test');
      out.add1 = P.wanted();
      P.clear('test');
      out.cleared = P.wanted();
      out.search = P.searchArea();
      return out;
    });
    ok('setWanted(3) (משימה 18) → 3 כוכבים', r.w === 3 && r.wantedEv.some((e) => e.level === 3 && e.reason === 'mission'));
    ok('ניידות מגיעות אחרי setWanted', r.units >= 2, `${r.units}`);
    ok('מסוק ב-3 כוכבים', r.heli);
    ok('עומד במקום → נתפסת (קנס) וחזרה ליד המטה', r.busted && r.busted.payload.fine > 0 && r.hqDist >= 0 && r.hqDist < 160, `${r.busted ? JSON.stringify(r.busted.payload) : '-'} · ${Math.round(r.hqDist)} מ'`);
    ok('police:spotted / police:search נפלטו', r.ev.includes('police:spotted') || r.ev.includes('police:search'));
    ok('setEnabled(false) → אין כוכבים, הניידות עוזבות, עבירות לא נספרות', r.offW === 0 && r.offUnits === 0 && r.offHit === 0, `units ${r.offUnits}/${r.offTotal}`);
    ok('4 פגיעות ברכבים (traffic:hit) → כוכב', r.hit2 === 1, `${r.hit2}`);
    ok('addHeat(1) → כוכב נוסף', r.add1 === 2, `${r.add1}`);
    ok('clear() → 0, אין עיגול חיפוש', r.cleared === 0 && r.search === null);
    ok('אין שגיאות בקונסול (api)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // 4) כשל בזמן ריצה → גיבוי
  if (want(4)) {
    const { page, errors } = await open('?test&failrun=police');
    const r = await page.evaluate(() => { const T = window.__TC3D; T.api('police').setWanted(2, 't'); const s = T.step(90); return { st: s.systems.police, w: T.api('police').wanted(), c: T.contract() }; });
    ok('?failrun=police → גיבוי, ה-api ממשיך', r.st === 'fallback' && !r.c.police, `${r.st} ★${r.w}`);
    ok('אין שגיאות בקונסול (failrun)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // 5) המשטרה מול גרסאות הגיבוי של כל השאר
  if (want(5)) {
    const others = ['core', 'render', 'world', 'city', 'vehicles', 'player', 'traffic', 'economy', 'missions', 'audio', 'ui'];
    const { page, errors } = await open('?test&tod=22&fallback=' + others.join(','));
    const r = await page.evaluate(() => { const T = window.__TC3D; T.api('police').setWanted(4, 't'); let s; for (let i = 0; i < 7; i++) s = T.step(60); return { st: s.systems.police, units: T.api('police').units(), w: T.api('police').wanted() }; });
    ok('?fallback=<כל השאר>: המשטרה ok, ניידות במרדף', r.st === 'ok' && r.units >= 2, `${r.st} ${r.units} ★${r.w}`);
    ok('אין שגיאות בקונסול (גיבויים)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }
} catch (err) {
  ok('הבדיקה רצה עד הסוף', false, String(err && err.stack ? err.stack : err));
} finally {
  await browser.close();
  await server.close();
}
const failed = results.filter((r) => !r.pass);
console.log(failed.length ? `\nנכשלו ${failed.length} מתוך ${results.length}` : `\nהכול עבר (${results.length} בדיקות)`);
process.exit(failed.length ? 1 : 0);
