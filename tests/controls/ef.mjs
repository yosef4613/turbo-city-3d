#!/usr/bin/env node
// המקשים כמו במשחק הקודם (בקשת הבעלים 13.12): E (וגם Enter) — כניסה ויציאה מרכב; F — "תפריט המקום" ופעולה במשימה.
// "כשאני רק קרוב למוסך עם הרכב נפתח לי התפריט של המוסך וזה משבש את הכפתורים של הנהיגה" — כאן בודקים, עם מקלדת אמיתית (?test&keys):
//  1) ברכב: F לא מוציא מהרכב; E מוציא; E ליד הרכב — נכנסים.
//  2) המוסך: עוצרים לידו 6 שנ' — לא נפתח כלום, רק הנחיה קטנה "F — המוסך של טורבו" (וגם בשורת המקשים); W נוסע;
//     F פותח את מסך המוסך; W ממשיך לנסוע כשהוא פתוח; מתרחקים — נסגר לבד; F שוב / Esc — סוגרים; E ליד המוסך — יוצאים
//     מהרכב (לא תפריט); ברגל F פותח; E ליד הרכב — נכנסים.
//  3) הבית (כלל הבעלים 23.12 — נכנסים ויוצאים בהליכה, core/walkdoor.js): F ו-E ליד הדלת לא עושים כלום, בחוץ ובפנים;
//     W דרך הדלת — פנימה והחוצה; רכב צמוד — E לרכב; ברכב שעצר — "E — לצאת מהרכב", F לא מכניס.
//  4) במשימה: ליד המוסך עם מטרה "F — צלם" — F עושה את הפעולה במשימה (לא המוסך); E יוצא מהרכב — המטרה
//     "היכנס לרכב (E)"; E ליד הרכב — חוזרים לנהיגה.
// שימוש: node tests/controls/ef.mjs [--no-build] · TC3D_DIST — תיקיית הבנייה (ברירת מחדל dist)
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = path.resolve(ROOT, process.env.TC3D_DIST || 'dist');
if (!process.argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(240000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test&keys&nosave&nomenu&quality=low&tod=12&blur=0');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });

  const ev = (fn, arg) => page.evaluate(fn, arg);
  const step = (n) => ev((k) => window.__TC3D.step(k), n);
  // מקש אמיתי (keydown+keyup) ואחריו n צעדים
  const press = async (code, n = 3) => { await page.keyboard.press(code); await step(n); };
  // החזקת מקש אמיתי n צעדים
  const hold = async (code, n) => { await page.keyboard.down(code); await step(n); await page.keyboard.up(code); await step(1); };

  await ev(() => {
    const T = window.__TC3D, A = (id) => T.api(id);
    const H = (window.__H = {});
    H.prompt = () => { const e = document.querySelector('.tcui .actprompt.on'); return e ? e.textContent : null; };
    H.small = () => { const e = document.querySelector('.tcui .actprompt.on'); return !!(e && e.classList.contains('sm')); };
    H.s = () => {
      const s = T.state(), P = A('player'), p = P.position();
      return { mode: P.mode(), vid: P.vehicle(), kmh: Math.round(Math.abs(p.kmh || 0) * 10) / 10, app: s.ui.phoneApp, open: s.ui.open, place: s.ui.place, placeOpen: s.ui.placeOpen, prompt: H.prompt(), small: H.small(), bar: (s.ui.help && s.ui.help.barKeys) || [] };
    };
    // עוצרים את הרכב (בלם + בלם יד) עד שהוא עומד
    H.stop = () => { const V = A('vehicles'), P = A('player'); for (let i = 0; i < 60; i++) { const v = P.vehicle() && V.get(P.vehicle()); if (!v || Math.abs(v.speed) < 0.2) break; T.input.hold('down'); T.input.hold('handbrake'); T.step(5); } T.input.clear(); T.step(2); };
    A('traffic').setDensity(0);
    const PO = A('police'); if (PO && PO.setEnabled) PO.setEnabled(false);
    if (A('missions').active()) A('missions').abort();
    A('economy').unlock('garage');
    A('economy').add(5000, 'test');
    T.step(5);
  });

  // ===== 1) ברכב: F לא מוציא, E מוציא, E ליד הרכב — נכנסים =====
  const s10 = await ev(() => window.__H.s());
  ok('מתחילים ברכב', s10.mode === 'drive' && !!s10.vid, JSON.stringify(s10));
  await press('KeyF', 40);
  const s11 = await ev(() => window.__H.s());
  ok('F ברכב — לא יוצאים מהרכב', s11.mode === 'drive', s11.mode);
  await press('KeyE', 120);
  const s12 = await ev(() => window.__H.s());
  ok('E — יוצאים מהרכב', s12.mode === 'foot', s12.mode);
  await ev((vid) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), v = V.get(vid); P.teleport(v.x + Math.cos(v.heading) * 2.4, v.z + Math.sin(v.heading) * 2.4, 0); T.step(3); }, s10.vid);
  await press('KeyE', 200);
  const s13 = await ev(() => window.__H.s());
  ok('E ליד הרכב — נכנסים', s13.mode === 'drive' && s13.vid === s10.vid, JSON.stringify({ mode: s13.mode, vid: s13.vid }));
  await ev(() => { const T = window.__TC3D; for (let i = 0; i < 80 && T.state().player.state !== 'drive'; i++) T.step(5); T.step(5); });
  await press('Enter', 120);
  const s14 = await ev(() => window.__H.s());
  ok('Enter — גם יוצא מהרכב (כמו E)', s14.mode === 'foot', s14.mode);
  await ev((vid) => { const T = window.__TC3D; T.api('player').enter(vid); T.step(150); }, s10.vid);

  // ===== 2) המוסך =====
  const toGarage = () => ev(() => {
    const T = window.__TC3D, A = (id) => T.api(id);
    A('ui').closePhone();
    const g = A('world').poi('garage_turbo');
    A('player').teleport(g.x, g.z, Number.isFinite(g.heading) ? g.heading : 0);
    T.input.clear(); T.step(3); window.__H.stop();
  });
  await toGarage();
  await step(360); // 6 שנ' עומדים ליד המוסך
  const g1 = await ev(() => window.__H.s());
  ok('עצירה ליד המוסך (6 שנ\') — שום תפריט לא נפתח', g1.mode === 'drive' && g1.open === null && g1.app === null, JSON.stringify({ open: g1.open, app: g1.app }));
  ok('ליד המוסך: הנחיה קטנה אחת "F — המוסך של טורבו"', g1.place === 'garage' && /^F/.test(g1.prompt || '') && /המוסך של טורבו/.test(g1.prompt || '') && g1.small, JSON.stringify({ place: g1.place, prompt: g1.prompt, small: g1.small }));
  ok('ובשורת המקשים: "F — המוסך של טורבו"', g1.bar.some((t) => t === 'F — המוסך של טורבו'), JSON.stringify(g1.bar));
  const nPrompts = await ev(() => document.querySelectorAll('.tcui .actprompt.on').length);
  ok('הנחיה אחת בלבד על המסך', nPrompts === 1, String(nPrompts));
  await hold('KeyW', 60);
  const g2 = await ev(() => window.__H.s());
  ok('W ליד המוסך — נוסעים (ההנחיה לא תופסת מקשי נהיגה)', g2.kmh > 5 && g2.open === null, JSON.stringify({ kmh: g2.kmh, open: g2.open }));
  await toGarage();
  await step(20);
  await press('KeyF', 6);
  const g3 = await ev(() => window.__H.s());
  ok('F ליד המוסך — מסך המוסך נפתח', g3.app === 'garage' && g3.placeOpen === 'garage', JSON.stringify({ app: g3.app, placeOpen: g3.placeOpen }));
  const evOpen = await ev(() => !!window.__TC3D.api('economy').garageView().open);
  ok('economy יודע שהמוסך פתוח (garageView().open)', evOpen);
  await hold('KeyW', 60);
  const g4 = await ev(() => window.__H.s());
  ok('המסך פתוח — W ממשיך לנסוע (הרכב לא קפוא)', g4.kmh > 5 && g4.mode === 'drive', JSON.stringify({ kmh: g4.kmh, app: g4.app }));
  await ev(() => { const T = window.__TC3D, A = (id) => T.api(id), g = A('world').poi('garage_turbo'); A('player').teleport(g.x + 140, g.z + 140, 0); T.step(30); });
  const g5 = await ev(() => window.__H.s());
  ok('מתרחקים מהמוסך — התפריט שנפתח ב-F נסגר לבד, וההנחיה נעלמת', g5.open === null && g5.placeOpen === null && g5.place === null, JSON.stringify({ open: g5.open, placeOpen: g5.placeOpen, place: g5.place }));
  await toGarage();
  await step(20);
  await press('KeyF', 6);
  const g6a = await ev(() => window.__H.s());
  await press('KeyF', 6);
  const g6 = await ev(() => window.__H.s());
  ok('F שוב — סוגר את מסך המוסך', g6a.app === 'garage' && g6.open === null, JSON.stringify({ before: g6a.app, after: g6.open }));
  await press('KeyF', 6);
  await press('Escape', 6);
  const g7 = await ev(() => window.__H.s());
  ok('Esc — סוגר את מסך המוסך', g7.open === null && g7.mode === 'drive', JSON.stringify({ open: g7.open }));
  await press('KeyE', 150);
  const g8 = await ev(() => window.__H.s());
  ok('E ליד המוסך — יוצאים מהרכב, ושום תפריט לא נפתח', g8.mode === 'foot' && g8.open === null, JSON.stringify({ mode: g8.mode, open: g8.open }));
  await step(12);
  const g9 = await ev(() => window.__H.s());
  ok('ברגל ליד המוסך — ההנחיה "F — המוסך של טורבו"', g9.place === 'garage' && /המוסך של טורבו/.test(g9.prompt || ''), JSON.stringify({ place: g9.place, prompt: g9.prompt }));
  await press('KeyF', 6);
  const g10 = await ev(() => window.__H.s());
  ok('ברגל: F פותח את מסך המוסך', g10.app === 'garage', String(g10.app));
  await press('KeyF', 6);
  await ev((vid) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), v = V.get(vid); P.teleport(v.x + Math.cos(v.heading) * 2.4, v.z + Math.sin(v.heading) * 2.4, 0); T.step(3); }, s10.vid);
  await press('KeyE', 200);
  const g11 = await ev(() => window.__H.s());
  ok('E ליד הרכב (ליד המוסך) — נכנסים לרכב, לא תפריט', g11.mode === 'drive' && g11.open === null, JSON.stringify({ mode: g11.mode, open: g11.open }));

  // ===== 3) הבית =====
  // W (מקש אמיתי) עד ש-inside() מגיע למצב המבוקש
  const walkDoorW = async (want) => {
    const at = () => ev(() => window.__TC3D.api('home').inside());
    await page.keyboard.down('KeyW');
    for (let i = 0; i < 80 && (await at()) !== want; i++) { await step(4); await page.waitForTimeout(16); }
    await page.keyboard.up('KeyW'); await step(4);
    return (await at()) === want;
  };
  const where = () => ev(() => ({ inside: window.__TC3D.api('home').inside(), mode: window.__TC3D.api('player').mode() }));
  const h1 = await ev(async (vid) => {
    const T = window.__TC3D, A = (id) => T.api(id), P = A('player'), V = A('vehicles'), Hm = A('home'), H = window.__H;
    for (let i = 0; i < 40 && !(Hm.info && Hm.info()); i++) T.step(5);
    const i = Hm.info();
    if (P.mode() === 'drive') { P.exit(); T.step(120); }
    V.teleport(vid, { x: i.parking.x + 60, z: i.parking.z + 60, heading: 0 }); T.step(5); // הרכב רחוק מהדלת
    P.teleport(i.door.x, i.door.z + 0.6, i.door.heading); T.step(6);
    return { prompt: H.prompt(), mode: P.mode() };
  }, s10.vid);
  ok('ליד דלת הבית: בלי כפתור כניסה', !/להיכנס/.test(h1.prompt || ''), String(h1.prompt));
  await press('KeyE', 12);
  const h2 = await where();
  ok('E ליד הדלת (בלי רכב) — לא קורה כלום', !h2.inside && h2.mode === 'foot', JSON.stringify(h2));
  await press('KeyF', 12);
  await page.waitForTimeout(150);
  const h2f = await where();
  ok('F ליד הדלת — לא קורה כלום', !h2f.inside && h2f.mode === 'foot', JSON.stringify(h2f));
  await ev(() => { window.__TC3D.api('ui').closePhone(); window.__TC3D.step(3); });
  ok('W דרך הדלת — נכנסים הביתה', await walkDoorW(true));
  await ev(() => { const T = window.__TC3D, H = T.api('home'), w = H.walker(); window.__H.entry = { x: w.x, z: w.z }; H.walkTo(w.x, w.z - 0.6, Math.PI, 0); T.step(3); });
  await page.waitForTimeout(2100); // אחרי מעבר בדלת, מי שקרוב אליה "דרוך" רק כעבור 2 שנ'
  await step(4);
  const prIn = await ev(() => window.__H.prompt());
  await press('KeyE', 12);
  const h3 = await where();
  await press('KeyF', 12);
  const h3f = await where();
  ok('בפנים ליד הדלת: בלי כפתור יציאה, E ו-F לא מוציאים', !/לצאת/.test(prIn || '') && h3.inside && h3f.inside, JSON.stringify({ prompt: prIn, e: h3.inside, f: h3f.inside }));
  await ev(() => { window.__TC3D.api('ui').closePhone(); window.__TC3D.step(3); });
  const outW = await walkDoorW(false);
  const h4 = await where();
  ok('W דרך הדלת — יוצאים, ברגל', outW && !h4.inside && h4.mode === 'foot', JSON.stringify(h4));
  await ev((vid) => { const T = window.__TC3D, A = (id) => T.api(id), i = A('home').info(); A('vehicles').teleport(vid, { x: i.parking.x, z: i.parking.z, heading: i.parking.heading }); T.step(20); A('player').teleport(i.door.x, i.door.z + 0.6, i.door.heading); T.step(6); }, s10.vid);
  const h5p = await ev(() => window.__H.prompt());
  await press('KeyE', 150); await step(300); // הולכים מסביב לרכב אל דלת הנהג (עד 6 שנ') ונכנסים
  const h5 = await where();
  ok('רכב צמוד לדלת: בלי כפתור כניסה לבית, ו-E נכנס לרכב (לא הביתה)', !/להיכנס/.test(h5p || '') && h5.mode === 'drive' && !h5.inside, JSON.stringify({ prompt: h5p, ...h5 }));
  await step(5);
  const h6p = await ev(() => window.__H.prompt());
  await press('KeyF', 12);
  const h6 = await where();
  ok('ברכב שעצר ליד הבית: "E — לצאת מהרכב", ו-F לא מכניס', /לצאת מהרכב/.test(h6p || '') && !h6.inside && h6.mode === 'drive', JSON.stringify({ prompt: h6p, ...h6 }));
  await ev(() => { window.__TC3D.api('ui').closePhone(); window.__TC3D.step(3); });
  await press('KeyE', 150);
  const h7 = await where();
  await page.waitForTimeout(2100);
  await ev(() => { const T = window.__TC3D, i = T.api('home').info(); T.api('player').teleport(i.door.x, i.door.z + 0.6, i.door.heading); T.step(6); });
  const h8 = await walkDoorW(true);
  const carWaits = await ev((vid) => { const T = window.__TC3D, v = T.api('vehicles').get(vid); const w = !!v && v.driver !== 'player'; T.api('home').exit(); T.step(5); return w; }, s10.vid);
  ok('E יוצא מהרכב, הליכה דרך הדלת — הביתה, הרכב מחכה', h7.mode === 'foot' && !h7.inside && h8 && carWaits, JSON.stringify({ h7, h8, carWaits }));

  // ===== 4) במשימה =====
  // פעולה במשימה ליד המוסך: המטרה "F — צלם" — F מצלם (המשימה קודמת לתפריט המקום), והמוסך לא נפתח
  const f0 = await ev((vid) => {
    const T = window.__TC3D, A = (id) => T.api(id), M = A('missions'), P = A('player');
    if (P.mode() !== 'drive') { P.enter(vid); T.step(150); }
    const g = A('world').poi('garage_turbo');
    P.teleport(g.x, g.z, 0); T.step(3); window.__H.stop(); T.step(20);
    const before = T.state().ui.place;
    const def = { id: 'test:ef', kind: 'photo', job: 'photo', title: 'בדיקת F', chapter: 0, start: {}, done: [], steps: [{ id: 'test.ef.s1', type: 'manual', trigger: 'photo', interact: true, objective: 'F — צלם: המוסך' }], reward: { money: 1 } };
    M.start('test:ef', { def, force: true }); T.step(12);
    const a = M.active();
    return { before, obj: a && a.objective, place: T.state().ui.place, prompt: window.__H.prompt() };
  }, s10.vid);
  ok('ליד המוסך עם פעולת משימה ("F — צלם") — בלי הנחיה של המוסך', f0.before === 'garage' && /^F — צלם/.test(f0.obj || '') && f0.place === null, JSON.stringify(f0));
  await press('KeyF', 10);
  const f1 = await ev(() => { const T = window.__TC3D; return { active: !!T.api('missions').active(), app: T.state().ui.phoneApp }; });
  ok('F — מבצע את הפעולה במשימה (המשימה הושלמה), והמוסך לא נפתח', !f1.active && f1.app === null, JSON.stringify(f1));
  await step(20);
  const f2 = await ev(() => window.__TC3D.state().ui.place);
  ok('אחרי המשימה — ההנחיה "F — המוסך של טורבו" חוזרת', f2 === 'garage', String(f2));
  const m0 = await ev((vid) => {
    const T = window.__TC3D, A = (id) => T.api(id), P = A('player');
    A('ui').closePhone();
    if (P.mode() !== 'drive') { P.enter(vid); T.step(150); }
    const s = A('missions').start('m03', { force: true }); T.step(10);
    const a = A('missions').active();
    return { started: !!s || !!a, a };
  }, s10.vid);
  ok('משימה 3 התחילה', m0.started, JSON.stringify(m0.a));
  // הפתיח (אם יש) — מדלגים עליו כדי להגיע לשלב הנסיעה
  await ev(() => { const T = window.__TC3D, M = T.api('missions'); for (let i = 0; i < 5 && M.active() && (M.active().intro || M.active().type === 'talk'); i++) { M.advance(); T.step(5); } });
  await press('KeyE', 150);
  const m1 = await ev(() => ({ mode: window.__TC3D.api('player').mode(), a: window.__TC3D.api('missions').active() }));
  ok('במשימה: E יוצא מהרכב — המטרה "היכנס לרכב (E)"', m1.mode === 'foot' && m1.a && m1.a.need === 'vehicle' && /\(E\)/.test(m1.a.objective || ''), JSON.stringify({ mode: m1.mode, need: m1.a && m1.a.need, obj: m1.a && m1.a.objective }));
  const m1bar = await ev(() => (window.__TC3D.state().ui.help || {}).barKeys || []);
  ok('במשימה: שורת המקשים — "E — היכנס לרכב"', m1bar.some((t) => t === 'E — היכנס לרכב'), JSON.stringify(m1bar));
  await ev((vid) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), v = V.get(vid); P.teleport(v.x + Math.cos(v.heading) * 2.4, v.z + Math.sin(v.heading) * 2.4, 0); T.step(3); }, s10.vid);
  await press('KeyE', 200);
  const m2 = await ev(() => ({ mode: window.__TC3D.api('player').mode(), a: window.__TC3D.api('missions').active() }));
  ok('במשימה: E ליד הרכב — חוזרים לנהיגה, המשימה ממשיכה', m2.mode === 'drive' && m2.a && !m2.a.need, JSON.stringify({ mode: m2.mode, need: m2.a && m2.a.need }));
  await ev(() => { const T = window.__TC3D; T.api('missions').abort(); T.step(5); });

  ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.close();
} catch (e) {
  ok('הבדיקה רצה עד הסוף', false, e && (e.stack || e.message));
}
await browser.close();
server.close && server.close();
const fail = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - fail}/${results.length} עברו`);
process.exit(fail ? 1 : 0);
