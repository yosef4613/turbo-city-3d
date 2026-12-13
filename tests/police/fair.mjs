#!/usr/bin/env node
// r3-police-fair: משטרה הוגנת ו"נסה שוב" אחרי מעצר. בונה (אלא אם ‎--no-build), מגיש את dist ופותח בדפדפן.
// 1) פגיעה איטית ברכב חונה (מתחת ל-25 קמ"ש) — אין כוכב; נגיעה איטית בניידת — אין כוכב; 4 פגיעות של ~32 קמ"ש — כוכב,
//    וההודעה אומרת למה ("פגעת ברכב") ואיך בורחים.
// 2) משטרה רכה (m04): לכל היותר כוכב אחד; ניידת שמגיעה לשחקן העומד — אזהרה (police:warned), לא מעצר, והמשימה ממשיכה.
// 3) מעצר באמצע משימה רגילה (m25, שלב נסיעה): המשימה נכשלת, השחקן מועבר לתחנה, "נסה שוב" עדיין זמין שם,
//    ו-G מחזיר אותו לנקודה קרובה (≤150 מ') למקום שבו נעצר.
// 4) m18 (בריחה מהמשטרה): מתחילה ב-★★ עם חסד — השחקן שעומד במקום שורד 20 שנ' בלי להיתפס.
// שימוש: node tests/police/fair.mjs [--no-build] [--headed] [--only=1,3]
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

const server = await serve(path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({
  headless: !argv.includes('--headed'),
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
});
async function open(query) {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 240000 });
  // עזרים בתוך הדף
  await page.evaluate(() => {
    const T = window.__TC3D;
    window.__h = {
      // מתחילים משימה ומדלגים על הפתיח עד השלב הראשון
      start(id) {
        const M = T.api('missions');
        M.start(id, { force: true });
        let g = 0;
        while (M.active() && M.active().intro && g++ < 200) T.step(10);
        T.step(30);
        return M.active();
      },
      // מחכים לאירוע (צעדים של שנייה), מחזירים את האירוע או null
      until(type, maxSec) {
        for (let i = 0; i < maxSec; i++) {
          const e = T.events(400).find((x) => x.type === type && !x._seen);
          if (e) return e;
          T.step(60);
        }
        return null;
      },
      mark() { for (const e of T.events(400)) e._seen = true; },
    };
  });
  return { page, errors };
}

try {
  // 1) פגיעות
  if (want(1)) {
    const { page, errors } = await open('?test&tod=12&seed=3');
    const r = await page.evaluate(() => {
      const T = window.__TC3D, P = T.api('police'), Pl = T.api('player');
      const out = {};
      T.step(30);
      const vid = Pl.vehicle();
      out.inCar = !!vid;
      // "רכב חונה": רכב שאינו של traffic — מזהה שלא קיים בתנועה (המשטרה בודקת traffic.isAi)
      const parked = 'parked_test_1';
      // נגיעות איטיות: השחקן עומד, המכה 4–6 מ'/ש' (14–22 קמ"ש)
      for (let i = 0; i < 6; i++) { T.emit('vehicle:collision', { vid, other: 'vehicle', otherVid: parked + '_' + i, impulse: i % 2 ? 6 : 4 }); T.step(10); }
      T.step(5);
      out.slow = P.wanted();
      out.slowHeat = P.fair().heat;
      // בלי ניידת שרואה (הסיור יוצא אחרי 20 שנ'). מהר (~32 קמ"ש): 3 פגיעות — עדיין לא; הרביעית — כוכב
      for (let i = 0; i < 3; i++) { T.emit('vehicle:collision', { vid, other: 'vehicle', otherVid: 'parked_fast_' + i, impulse: 9 }); T.step(10); }
      out.three = P.wanted();
      T.emit('vehicle:collision', { vid, other: 'vehicle', otherVid: 'parked_fast_3', impulse: 9 });
      T.step(5);
      out.four = P.wanted();
      out.ev = T.events(100).filter((e) => e.type === 'police:wanted').map((e) => e.payload).pop();
      out.toast = [...document.querySelectorAll('.tcui .toast, .tcui [class*=toast]')].map((n) => n.textContent).join(' | ');
      P.clear('test');
      // נגיעה איטית בניידת (אם יש ניידת סיור; ניידת שרואה מכפילה חום — witnessFactor) — לא "תקיפת שוטר"
      for (let i = 0; i < 40 && !P.units(); i++) T.step(60);
      const s = T.step(1).police;
      const unit = s.list && s.list[0];
      out.unit = !!unit;
      if (unit) { T.emit('vehicle:collision', { vid, other: 'vehicle', otherVid: unit.vid, impulse: 4 }); T.step(5); }
      out.slowPolice = P.wanted();
      return out;
    });
    ok('בתוך רכב', r.inCar);
    ok('6 נגיעות איטיות ברכב חונה (14–22 קמ"ש) → אין כוכב ואין חום', r.slow === 0 && r.slowHeat === 0, `רמה ${r.slow}, חום ${r.slowHeat}`);
    if (r.unit) ok('נגיעה איטית בניידת → אין כוכב', r.slowPolice === 0, `רמה ${r.slowPolice}`);
    else console.log('~ אין ניידת סיור — דילוג על נגיעה בניידת');
    ok('3 פגיעות של ~32 קמ"ש → עדיין בלי כוכב', r.three === 0, `רמה ${r.three}`);
    ok('הפגיעה הרביעית → כוכב', r.four === 1, `רמה ${r.four}`);
    ok('האירוע אומר למה (hit) ובאיזו מהירות', r.ev && r.ev.reason === 'hit' && r.ev.kmh >= 25, JSON.stringify(r.ev));
    ok('הודעה: "פגעת ברכב" + "התרחק מהניידות"', /פגעת ברכב/.test(r.toast) && /התרחק מהניידות/.test(r.toast), r.toast.slice(0, 160));
    ok('אין שגיאות בקונסול (1)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // 2) משטרה רכה במשימה מוקדמת
  if (want(2)) {
    const { page, errors } = await open('?test&tod=12&seed=4');
    const r = await page.evaluate(() => {
      const T = window.__TC3D, P = T.api('police'), Pl = T.api('player'), M = T.api('missions'), H = window.__h;
      const out = {};
      T.step(30);
      const a = H.start('m04');
      out.started = a && a.id;
      out.fair = P.fair();
      const vid = Pl.vehicle();
      // הרבה עבירות — עדיין כוכב אחד בלבד
      for (let i = 0; i < 20; i++) { T.emit('vehicle:collision', { vid, other: 'vehicle', otherVid: 'pk_' + i, impulse: 14 }); T.step(10); }
      out.cap = P.wanted();
      H.mark();
      // עומדים במקום: הניידת מגיעה — אזהרה, לא מעצר
      const w = H.until('police:warned', 120);
      out.warned = !!w;
      out.busted = T.events(400).some((e) => e.type === 'police:busted' && !e._seen);
      T.step(60);
      out.after = P.wanted();
      out.active = M.active() && M.active().id;
      out.failed = T.events(400).some((e) => e.type === 'mission:failed' && !e._seen);
      return out;
    });
    ok('m04 התחילה, משטרה רכה (תקרה 1)', r.started === 'm04' && r.fair.soft && r.fair.cap === 1, JSON.stringify(r.fair));
    ok('20 עבירות במשימה רכה → כוכב אחד בלבד', r.cap === 1, `רמה ${r.cap}`);
    ok('ניידת הגיעה → אזהרה (police:warned), לא מעצר', r.warned && !r.busted, `warned ${r.warned}, busted ${r.busted}`);
    ok('אחרי האזהרה: 0 כוכבים והמשימה ממשיכה', r.after === 0 && r.active === 'm04' && !r.failed, `${r.after} · ${r.active} · failed ${r.failed}`);
    ok('אין שגיאות בקונסול (2)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // 3) מעצר באמצע משימה → "נסה שוב" בתחנה, וחזרה קרוב למקום המעצר
  if (want(3)) {
    const { page, errors } = await open('?test&tod=12&seed=5');
    const r = await page.evaluate(() => {
      const T = window.__TC3D, P = T.api('police'), Pl = T.api('player'), M = T.api('missions'), H = window.__h;
      const out = {};
      T.step(30);
      const a = H.start('m25');
      out.step = a && a.type;
      out.soft = P.fair().soft;
      const start = Pl.position();
      // נקודה על הכביש, באמצע הדרך ליעד (רחוק מנקודת הביקורת)
      const tg = a && a.target;
      const nodes = (T.api('city').roadGraph() || {}).nodes || [];
      let best = null, bd = Infinity;
      for (const n of nodes) {
        const ds = Math.hypot(n.x - start.x, n.z - start.z);
        if (ds < 450) continue;
        const d = tg ? Math.hypot(n.x - (start.x + tg.x) / 2, n.z - (start.z + tg.z) / 2) : Math.abs(ds - 600);
        if (d < bd) { bd = d; best = n; }
      }
      out.node = !!best;
      Pl.teleport(best.x, best.z, 0);
      T.step(30);
      const bustAt = Pl.position();
      out.fromStart = Math.round(Math.hypot(bustAt.x - start.x, bustAt.z - start.z));
      H.mark();
      P.setWanted(2, 'test');
      const b = H.until('police:busted', 150);
      out.busted = !!b;
      T.step(240); // המסך הכהה → התחנה
      const at = Pl.position();
      const hq = T.api('world').poi('police_hq');
      out.atHq = hq ? Math.round(Math.hypot(at.x - hq.x, at.z - hq.z)) : -1;
      out.failed = T.events(400).find((e) => e.type === 'mission:failed' && !e._seen);
      out.failed = out.failed && out.failed.payload.code;
      out.retry = T.state().missions.retry;
      T.step(600); // עוד 10 שנ' בתחנה — עדיין זמין
      out.retry10 = T.state().missions.retry;
      T.input.tap('mission');
      T.step(30);
      const g = M.active();
      out.again = g && g.id;
      const p2 = Pl.position();
      out.dist = Math.round(Math.hypot(p2.x - bustAt.x, p2.z - bustAt.z));
      return out;
    });
    ok('m25 בשלב נסיעה, לא משטרה רכה', r.step === 'drive_to' && !r.soft, `${r.step} · soft ${r.soft}`);
    ok('השחקן הועבר רחוק מנקודת הביקורת', r.node && r.fromStart > 300, `${r.fromStart} מ'`);
    ok('נתפסת → המשימה נכשלה (busted)', r.busted && r.failed === 'busted', `${r.busted} · ${r.failed}`);
    ok('הועבר לתחנה', r.atHq >= 0 && r.atHq < 200, `${r.atHq} מ' מהתחנה`);
    ok('"נסה שוב" זמין בתחנה (גם אחרי 10 שנ\')', r.retry === 'm25' && r.retry10 === 'm25', `${r.retry} · ${r.retry10}`);
    ok('G → המשימה חוזרת, ≤150 מ\' מהמקום שבו נעצר', r.again === 'm25' && r.dist <= 150, `${r.again} · ${r.dist} מ'`);
    ok('אין שגיאות בקונסול (3)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // 4) m18: חסד בהתחלה
  if (want(4)) {
    const { page, errors } = await open('?test&tod=21&seed=6');
    const r = await page.evaluate(() => {
      const T = window.__TC3D, P = T.api('police'), M = T.api('missions'), H = window.__h;
      const out = {};
      T.step(30);
      H.mark();
      const a = H.start('m18');
      out.type = a && a.type;
      out.stars = P.wanted();
      out.grace = P.fair().grace;
      let maxUnits = 0;
      for (let i = 0; i < 20; i++) { T.step(60); maxUnits = Math.max(maxUnits, P.units()); }
      out.busted = T.events(400).some((e) => e.type === 'police:busted' && !e._seen);
      out.active = M.active() && M.active().id;
      out.maxUnits = maxUnits;
      out.stillWanted = P.wanted();
      return out;
    });
    ok('m18 מתחילה בשלב בריחה עם ★★ וחסד', r.type === 'chase' && r.stars === 2 && r.grace > 5, `${r.type} · ★${r.stars} · חסד ${r.grace} שנ'`);
    ok('עומד במקום 20 שנ\' — לא נתפס, המשימה פעילה', !r.busted && r.active === 'm18', `busted ${r.busted} · ${r.active} · ניידות עד ${r.maxUnits} · ★${r.stillWanted}`);
    ok('אין שגיאות בקונסול (4)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
const fail = results.filter((x) => !x.pass);
console.log(`\n${results.length - fail.length}/${results.length} עברו`);
process.exit(fail.length ? 1 : 0);
