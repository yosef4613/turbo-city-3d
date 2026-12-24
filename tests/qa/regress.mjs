#!/usr/bin/env node
// בדיקות רגרסיה לתקלות הפתוחות ב-tests/qa/BUGS.md — כל בדיקה היא השחזור של התקלה.
// ✓ = התקלה לא משתחזרת (תוקנה) · ✗ = עדיין קיימת. צריך dist בנוי (npm run build).
// שימוש: node tests/qa/regress.mjs [--only B11,B09]  ·  TC3D_DIST=play — לבדוק את הגרסה שפורסמה
// סבב 5: R501–R503 (tests/qa/BUGS_r5.md). מקרה עם run(page) רץ ב-node (משחק רגיל / מקלדת אמיתית ב-&keys).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const oi = argv.indexOf('--only');
const only = oi >= 0 ? argv[oi + 1].split(',') : null;

// כל מקרה: id, תיאור, query, ופונקציה שרצה בדף ומחזירה {fixed:bool, info}
const CASES = [
  { id: 'B11', name: 'מקש E (action) לא מוציא מהרכב', q: '?test&nosave&tod=12', fn: () => {
    const T = window.__TC3D; T.step(60);
    const a = T.api('player').mode(); T.input.tap('action'); T.step(150); const b = T.api('player').mode();
    return { fixed: !(a === 'drive' && b === 'foot'), info: `${a}→${b}` };
  } },
  { id: 'B14', name: 'אין "null" בכרזת "משימה התחילה"', q: '?test&nosave&tod=12', fn: () => {
    const T = window.__TC3D; T.api('missions').start('m01', { force: true }); T.step(5);
    const e = document.querySelector('.banner');
    return { fixed: !e || !/null/.test(e.textContent), info: e ? e.textContent.slice(0, 60) : 'אין כרזה' };
  } },
  { id: 'B23', name: 'אין "בהטרמינל"/"בהנמל" בטקסט', q: '?test&nosave&tod=12', fn: () => {
    const T = window.__TC3D; T.step(600); T.api('ui').openMap(); T.step(2);
    const m = document.body.innerText.match(/ב(ה[א-ת]+)/g) || [];
    const bad = m.filter((w) => /^בה(טרמינל|נמל|מוסך|קניון|שוק)/.test(w));
    T.api('ui').closeMap();
    return { fixed: bad.length === 0, info: bad.slice(0, 3).join(', ') || '—' };
  } },
  { id: 'B09', name: 'לא נופלים מהגשר התלוי (מעקה)', q: '?test&nosave&tod=12', fn: () => {
    const T = window.__TC3D, P = T.api('player');
    P.teleport(2029, 2040, Math.PI); T.step(30); T.input.hold('up');
    let maxY = -99, minY = 99;
    for (let k = 0; k < 26; k++) { T.step(30); const m = P.position(); if (m.z > 2080 && m.z < 2170) { maxY = Math.max(maxY, m.y); minY = Math.min(minY, m.y); } }
    T.input.clear();
    const fell = maxY > 9 && minY < 3;
    return { fixed: !fell, info: `y על הגשר ${maxY.toFixed(1)}→${minY.toFixed(1)}` };
  } },
  { id: 'B12', name: 'יציאה מסירה בלב ים לא מעמידה על הקרקעית', q: '?test&nosave&tod=15&seed=5', fn: () => {
    const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), m = T.api('world').poi('marina');
    T.input.tap('use'); T.step(120);
    V.spawn('motorboat', { x: 885, z: m.z, heading: -Math.PI / 2 }, { driver: 'none' }); T.step(30);
    P.teleport(885, m.z + 2.5, 0); T.step(10); T.input.tap('use'); T.step(400);
    T.input.hold('up'); T.step(300); T.input.clear(); T.step(400); T.input.tap('use'); T.step(300);
    const s = P.position(), water = T.api('world').isWater(s.x, s.z);
    return { fixed: !(P.mode() === 'foot' && water && s.y < -2), info: `${P.mode()} y=${s.y.toFixed(1)} במים=${water}` };
  } },
  { id: 'B07', name: 'רכבי תנועה לא מתחת לגשרים', q: '?test&nosave&tod=12', fn: () => {
    const T = window.__TC3D, V = T.api('vehicles'), W = T.api('world'), out = {};
    for (const [x, z] of [[2060, 2110], [880, 2060]]) {
      T.api('player').teleport(x, z, 0);
      for (let k = 0; k < 160; k++) {
        T.step(30);
        for (const v of V.list()) {
          if (v.driver !== 'ai' || Math.hypot(v.x - x, v.z - z) > 150) continue;
          const g = W.raycastGround(v.x, v.z);
          if (v.y < g - 1.5 && !out[v.id]) out[v.id] = `${v.type}@${v.x.toFixed(0)},${v.z.toFixed(0)} y=${v.y.toFixed(1)}/${g.toFixed(1)}`;
        }
      }
    }
    const l = Object.values(out);
    return { fixed: l.length === 0, info: l.slice(0, 3).join(' | ') || '—' };
  } },
  { id: 'B16', name: 'אוטובוס לא תקוע בשדרות העצמאות (2025,1907)', q: '?test&nosave&tod=12', fn: () => {
    const T = window.__TC3D, V = T.api('vehicles');
    T.api('player').exit(); T.step(60); T.api('player').teleport(1990, 1880, 0);
    const seen = {}, stuck = new Set(); let t = 0;
    for (let k = 0; k < 400; k++) {
      T.step(30); t += 0.5;
      for (const v of V.list()) {
        if (v.driver !== 'ai') continue;
        const s = seen[v.id];
        if (!s || Math.hypot(v.x - s.x, v.z - s.z) > 2) seen[v.id] = { x: v.x, z: v.z, t };
        else if (t - s.t > 90) stuck.add(`${v.type}@${v.x.toFixed(0)},${v.z.toFixed(0)}`);
      }
    }
    return { fixed: stuck.size === 0, info: [...stuck].slice(0, 4).join(' | ') || '—' };
  } },
  { id: 'B10', name: 'ניידות לא מסלימות לבד (2★ בנהיגה)', q: '?test&nosave&tod=15&seed=1', fn: () => {
    const T = window.__TC3D, P = T.api('police'), C = T.api('city'), PL = T.api('player');
    const s = T.api('world').poi('ring_road_north'), nr = C.nearestRoad(s.x, s.z, 50);
    PL.teleport(nr.x + Math.cos(nr.heading) * 5, nr.z + Math.sin(nr.heading) * 5, nr.heading); T.step(30);
    P.setWanted(2, 'qa'); const route = C.route({ x: nr.x, z: nr.z }, { x: 3420, z: 578 }); let wp = 0;
    for (let k = 0; k < 240; k++) {
      const me = PL.position(); let [tx, tz] = route[Math.min(wp, route.length - 1)];
      while (Math.hypot(tx - me.x, tz - me.z) < 10 && wp < route.length - 1) { wp++; [tx, tz] = route[wp]; }
      const d = Math.atan2(Math.sin(Math.atan2(tx - me.x, -(tz - me.z)) - me.heading), Math.cos(Math.atan2(tx - me.x, -(tz - me.z)) - me.heading));
      T.input.clear(); T.input.hold('up'); if (d > 0.06) T.input.hold('right'); else if (d < -0.06) T.input.hold('left'); T.step(30);
    }
    T.input.clear();
    const hp = T.events(5000).filter((e) => e.type === 'police:wanted' && e.payload && e.payload.reason === 'hitPolice').length;
    return { fixed: hp === 0, info: `hitPolice: ${hp}, רמה: ${P.wanted()}` };
  } },
  // ===== סבב 5 (tests/qa/BUGS_r5.md) — במשחק הרגיל (בלי ?test, אין מסך פתיחה במצב בדיקה): run(page) רץ ב-node =====
  { id: 'R501', name: 'אחרי "משחק חדש" בעכבר יוסף לא הולך לבד (חץ למטה תקוע)', q: '?nosave', run: async (page) => {
    await page.getByText('משחק חדש').click(); await page.waitForTimeout(800);
    await page.getByText('משבצת ריקה').first().click();
    await page.waitForFunction(() => document.querySelector('.tco-film.on'), null, { timeout: 60000 });
    for (let i = 0; i < 20 && (await page.evaluate(() => !!document.querySelector('.tco-film.on'))); i++) { await page.waitForTimeout(2500); await page.keyboard.press('Enter'); }
    await page.waitForTimeout(6000);
    const kmh = await page.evaluate(() => { const m = document.getElementById('hud').innerText.match(/(\d+)\s*קמ"ש/); return m ? +m[1] : -1; });
    return { fixed: kmh <= 1, info: `בלי מקשים אחרי הדילוג: ${kmh} קמ"ש` };
  } },
  { id: 'R502', name: 'Enter על "משחק חדש" פותח את המשבצות / הסרט (לא ישר למשחק)', q: '?nosave', run: async (page) => {
    await page.waitForTimeout(1500);
    const foc = await page.evaluate(() => { const f = document.querySelector('.menu .focus'); return f ? f.textContent.trim() : '—'; });
    await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
    const r = await page.evaluate(() => ({ panel: !!document.querySelector('.tco-slots'), film: !!document.querySelector('.tco-film.on'), menu: !!document.querySelector('.menu.on') }));
    // r7-ux: Enter שני (על המשבצת הראשונה, שמסומנת לבד) → הסרט
    await page.keyboard.press('Enter');
    const film = await page.waitForFunction(() => document.querySelector('.tco-film.on'), null, { timeout: 30000 }).then(() => true, () => false);
    return { fixed: r.panel && film, info: `מיקוד: ${foc} · משבצות=${r.panel} סרט=${r.film} תפריט=${r.menu} · Enter שני → סרט=${film}` };
  } },
  { id: 'R503', name: 'חלון "נסה שוב" לא נשאר במשימה הבאה ולא חוסם נהיגה בחצים', q: '?test&rstill&keys&nosave&tod=12', run: async (page) => {
    const ev = (fn) => page.evaluate(fn);
    const kmh = () => ev(() => { const T = window.__TC3D, v = T.api('vehicles').get(T.api('player').vehicle()); return v ? Math.round(Math.abs(v.speed) * 3.6) : -1; });
    await ev(() => { const T = window.__TC3D, M = T.api('missions'); for (const id of ['m01', 'm02', 'm03']) { M.start(id, { force: true }); T.step(5); M.complete(); T.step(30); } M.start('m04', { force: true }); T.step(300); M.fail('qa'); T.step(60); T.api('player').setControlEnabled(true); });
    const open1 = await ev(() => !!document.querySelector('.choice.on'));
    // (setControlEnabled — הקיצורים complete/fail בתוך שיחת פנים אל פנים משאירים את השליטה כבויה; לא קשור לחלון)
    // r7-ux: החלון פתוח ונוסעים — W מתחיל, ואז ↑ ממשיך להאיץ (לא נבלע). בעמידה החצים בוחרים בחלון (כמו שכתוב בו)
    await page.keyboard.down('KeyW'); for (let i = 0; i < 10; i++) await ev(() => window.__TC3D.step(6)); await page.keyboard.up('KeyW');
    await page.keyboard.down('ArrowUp'); for (let i = 0; i < 30; i++) await ev(() => window.__TC3D.step(6));
    const up = await kmh();
    await page.keyboard.up('ArrowUp');
    await ev(() => { const T = window.__TC3D, M = T.api('missions'); M.start('m05', { force: true }); T.step(600); });
    const stale = await ev(() => !!document.querySelector('.choice.on'));
    return { fixed: open1 && !stale && up > 20, info: `חלון אחרי הכישלון=${open1} · ↑ בנסיעה עם החלון: ${up} קמ"ש · חלון של m04 פתוח בתוך m05=${stale}` };
  } },
];

const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let open = 0, errs = 0;
for (const c of CASES.filter((c) => !only || only.includes(c.id))) {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
  const ce = [];
  page.on('pageerror', (e) => ce.push(e.message));
  try {
    await page.goto(server.url + c.q);
    await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
    const r = c.run ? await c.run(page) : await page.evaluate(c.fn);
    if (!r.fixed) open++;
    console.log(`${r.fixed ? '✓ תוקן  ' : '✗ קיים  '} ${c.id} ${c.name} — ${r.info}${ce.length ? ' — שגיאה: ' + ce[0] : ''}`);
  } catch (e) {
    errs++;
    console.log(`? ${c.id} ${c.name} — הבדיקה נכשלה: ${e.message.split('\n')[0]}`);
  }
  await page.close();
}
await browser.close();
await server.close();
console.log(`\nפתוחות: ${open} · בדיקות שנכשלו: ${errs}`);
process.exit(open || errs ? 1 : 0);
