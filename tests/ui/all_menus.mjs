#!/usr/bin/env node
// כל התפריטים, החלונות והמסכים במשחק: נפתחים במקש אמיתי, הטקסט שלם ונקרא (12 פיקסלים לפחות), אין חפיפה עם הנחיה אחרת, המקשים אחידים
// (F — לבחור, E ו-Esc — לצאת, חצים / WASD, מספרים, עכבר), ואחרי היציאה הולכים.
//   node tests/ui/all_menus.mjs [--part=screens|phone|small|cars|a|b|c|d] [--all] [--shots=<תיקייה>] [--no-build] · TC3D_DIST — בנייה אחרת
//   כל חלק רץ לבד בערך דקה. --all — כל פעולה בכל מבנה (ארוך), ולא רק אלה שברשימה.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { ROOT, SIZES, launch, open, drivers } from './lib/menus_kit.mjs';
const arg = (n) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || '').split('=')[1], PART = arg('part'), SHOTS = arg('shots'), ALL = process.argv.includes('--all'), want = (p) => !PART || PART.split(',').includes(p);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
if (!process.argv.includes('--no-build') && !process.env.TC3D_DIST && spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' }).status) process.exit(1);
// התפריטים בתוך המבנים: סוג:מקום → פעולות
const MENUS = {
  a: { 'room:hotel': ['lift_up', 'lift_down', 'sleep', 'eat'], 'room:archive': ['catalog', 'map_table'], 'room:cityhall': ['ticket', 'city_model', 'council', 'info'], 'room:customs': ['declare', 'crate'], 'room:tech': ['arm', 'drone', 'hue', 'shopm'] },
  b: { 'room:hospital': ['info', 'buyph', 'lift0'], 'room:hq': ['lift1', 'board'], 'room:port': ['scan', 'weigh', 'radio'], 'room:lighthouse': ['log', 'deck'], 'room:mega': ['price', 'paint', 'bell'], 'room:off_hq': ['off_hq12_pal'], 'room:off_sq': ['off_sq6_head'], 'room:marina': ['desk'] },
  c: { 'room:radio': ['record', 'listen', 'station', 'ideas'], 'room:station': ['coffee'], 'room:police': ['desk', 'quiz', 'lift0'], 'room:palmhotel': ['checkin', 'coffee', 'lift'], 'room:fire': ['calls'], 'room:fuel_1': ['buy'], 'room:twins': ['board', 'book', 'lift'], 'room:apt_n0': ['lift0'] },
  d: { terminal: ['info', 'hotel', 'rental', 'cafe', 'gate-3'], mall: ['shop-fishing', 'dept-clothes'], 'sky:lobby': ['desk', 'shop', 'lift'], 'sky:deck': ['cafe'], 'shop:bakery': ['*'] },
};
let bad = 0; const t0 = Date.now(), ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const L = await launch(), list = (a, n = 4) => a.slice(0, n).join(' ; ');
const clean = (s) => !s.cut.length && !s.small.length && !s.over.length, tell = (s) => [s.cut.length && 'חתוך: ' + list(s.cut), s.small.length && 'קטן: ' + list(s.small), s.over.length && 'חופף: ' + list(s.over)].filter(Boolean).join(' | ');
try {
  if (want('screens')) {
    const G = await open(L), both = async (n, only) => { for (const k of ['s', 'l']) { await G.page.setViewportSize(SIZES[k]); await G.step(6, 220); const s = await G.scan(only); ok(`${n} · ${SIZES[k].width}`, clean({ ...s, over: only ? [] : s.over }), tell({ ...s, over: only ? [] : s.over })); if (SHOTS) await G.shot(`${SHOTS}/${n.replace(/[^\p{L}\d]+/gu, '_')}_${k}.jpg`); } };
    const ui = () => G.ev(() => { const u = window.__TC3D.state().ui; return { open: u.open, menu: u.menu }; });
    await both('נהיגה'); await G.key('Escape', 6); await G.wait(200); ok('Esc פותח הפסקה', (await ui()).menu === 'pause'); await both('הפסקה', '.tcui .menu');
    await G.key('KeyS', 2); await G.key('KeyS', 2); await G.key('KeyF', 6); ok('S ואז F: הגדרות', (await ui()).menu === 'settings');
    const tabs = await G.ev(() => [...document.querySelectorAll('.set-nav [data-tab]')].map((e) => e.dataset.tab)); for (const t of tabs) { await G.page.locator(`.set-nav [data-tab="${t}"]`).click(); await both('הגדרות ' + t, '.tcui .menu'); }
    await G.key('KeyE', 6); ok('E חוזר להפסקה', (await ui()).menu === 'pause'); await G.key('KeyE', 6); await G.wait(150); ok('E שוב חוזר למשחק', !(await ui()).menu && (await G.ev(() => window.__TC3D.api('core').mode())) === 'play');
    await G.key('F1', 6); await both('F1', '.tcui .helpscr'); await G.key('Escape', 6); await G.wait(250); ok('Esc סוגר את F1', await G.ev(() => !document.querySelector('.helpscr.on')));
    await G.key('KeyM', 8); ok('M פותח מפה', (await ui()).open === 'map'); await G.wait(700); /* העיגול נעלם בהדרגה */ await both('מפה'); await G.key('Escape', 6); ok('Esc סוגר את המפה', !(await ui()).open); ok('אין שגיאות (מסכים)', !G.errors.length, list(G.errors)); await G.page.close();
  }
  if (want('phone')) {
    const G = await open(L), ui = () => G.ev(() => { const u = window.__TC3D.state().ui; return { open: u.open, app: u.phoneApp }; });
    await G.ev(() => { const E = window.__TC3D.api('economy'); E.unlock('garage'); E.unlock('garage_upgrades'); const P = window.__TC3D.api('player'); if (P.mode() === 'drive') P.exit(); window.__TC3D.stepOnly(140); }); await G.key('KeyP', 10); await G.wait(450);
    const apps = await G.ev(() => [...document.querySelectorAll('.ph-app')].map((e) => e.dataset.id)); ok('P פותח את הטלפון', (await ui()).open === 'phone' && apps.length > 10, apps.join(','));
    for (const k of ['s', 'l']) { await G.page.setViewportSize(SIZES[k]); await G.step(6, 200); const s = await G.scan('.tcui .phone'); ok('מסך הבית של הטלפון · ' + SIZES[k].width, clean({ ...s, over: [] }), tell({ ...s, over: [] })); } await G.page.setViewportSize(SIZES.s);
    for (const a of apps) {
      await G.page.locator(`.ph-app[data-id="${a}"]`).click(); await G.wait(320); await G.step(6, 100); if (a === 'map') await G.wait(200);
      if (a === 'escape') { // מסך מלא ולא אפליקציה: חדרי הבריחה (tests/escape/hall.mjs). E סוגר
        const up = await G.page.locator('.eschall').waitFor({ timeout: 20000 }).then(() => true, () => false); ok('טלפון: escape — נפתח מסך חדרי הבריחה', up); const s = await G.scan('.eschall'); ok('חדרי בריחה: שלם', clean({ ...s, over: [] }), tell({ ...s, over: [] })); await G.key('KeyE', 4); await G.wait(300); ok('E סוגר את חדרי הבריחה', !(await G.page.locator('.eschall').count())); await G.ev(() => window.__TC3D.api('ui').openPhone('home')); await G.wait(200); continue;
      }
      if (a === 'camera') { // לא מסך בטלפון: הטלפון עולה ורואים דרכו (tests/goals/camera.mjs). Backspace מחזיר לטלפון
        ok('טלפון: camera — נפתחת המצלמה', (await ui()).open === 'camera'); await G.key('Backspace', 6); await G.wait(200); ok('Backspace מהמצלמה חוזר לטלפון', (await ui()).open === 'phone' && (await ui()).app === 'home'); continue;
      }
      const u = await ui(), s = await G.scan('.tcui .phone');
      if (a === 'msg') s.cut = []; /* תקציר של הודעה — ההמשך בפנים */ ok(`טלפון: ${a}`, u.app === a && clean({ ...s, over: [] }), tell({ ...s, over: [] })); if (SHOTS) await G.shot(`${SHOTS}/phone_${a}.jpg`); await G.key('Backspace', 4); await G.wait(120); if ((await ui()).app !== 'home') { ok('Backspace חוזר מ-' + a, false); await G.ev(() => window.__TC3D.api('ui').openPhone('home')); await G.wait(200); }
    }
    await G.key('ArrowLeft', 2); const f = await G.ev(() => (document.querySelector('.ph-app.focus') || {}).dataset?.id); await G.key('KeyF', 6); await G.wait(250); ok('F פותח את האפליקציה שבחרו בחצים', !!f && (await ui()).app === f, f);
    await G.key('KeyE', 6); await G.wait(300); ok('E סוגר את הטלפון', !(await ui()).open); ok('ואז הולכים', await walks(G)); ok('אין שגיאות (טלפון)', !G.errors.length, list(G.errors)); await G.page.close();
  }
  if (want('small')) {
    const G = await open(L); await G.ev(() => { window.__CH = []; window.__TC3D.events; const P = window.__TC3D.api('player'); if (P.mode() === 'drive') P.exit(); window.__TC3D.stepOnly(140); const T = window.__TC3D; (T.on || T.ctx?.on)?.call(T.ctx || T, 'ui:choice', (e) => window.__CH.push(e)); });
    const ask = (id, q, o, x) => G.ev(([id, q, o, x]) => { window.__TC3D.api('ui').choice(id, q, o, x); window.__TC3D.stepOnly(8); }, [id, q, o, x]), last = () => G.ev(() => { const L = window.__TC3D.events(400).filter((e) => e.type === 'ui:choice'); const e = L[L.length - 1]; const q = e && (e.payload || e.data || e); return q ? { id: q.id, choice: q.choice ?? null } : null; });
    const foc = () => G.ev(() => { const L = [...document.querySelectorAll('.choice.on [data-nav]')]; return L.findIndex((e) => e.classList.contains('focus')); });
    await ask('t1', 'לשכור חדר ללילה?', ['כן, לשכור', 'לראות קודם', 'לסגור']); await G.wait(300); let s = await G.scan('.tcui .choice.on'), c = await G.choice(); ok('חלון קטן: עד שלוש אפשרויות', c.mode === 'small' && clean(s), tell(s));
    await G.key('KeyS', 2); ok('S מזיז', (await foc()) === 1); await G.key('ArrowUp', 2); ok('חץ מזיז', (await foc()) === 0); await G.key('KeyF', 3); ok('F בוחר', !(await G.choice()) && (await last()).choice === 0, JSON.stringify(await last()));
    await ask('t2', 'לשכור חדר?', ['כן', 'לסגור']); await G.key('KeyE', 3); ok('E יוצא', !(await G.choice()) && (await last()).choice === 1); await ask('t3', 'לשכור חדר?', ['כן', 'אולי']); await G.key('Escape', 4); ok('Esc יוצא גם בלי "לסגור", בלי הפסקה', !(await G.choice()) && !(await G.ev(() => window.__TC3D.state().ui.menu)));
    await ask('t4', 'לשכור חדר?', ['כן', 'לסגור']); await G.key('Digit1', 3); ok('מספר בוחר', (await last()).id === 't4' && (await last()).choice === 0); await ask('t5', 'לשכור חדר?', ['כן', 'לסגור']); await G.page.locator('.choice.on .btn').first().click(); await G.step(3); ok('עכבר בוחר', (await last()).id === 't5' && (await last()).choice === 0);
    await ask('side:x', 'למי מוסרים את המפתח?', ['לזאב', 'לשוקי'], { keep: true }); for (let i = 0; i < 4; i++) await G.page.keyboard.press('KeyF'); ok('החלטה בסיפור: F ברצף (דילוג על דיבור) לא בוחר', !!(await G.choice())); await G.key('KeyE', 3); ok('ו-E לא סוגר החלטה בסיפור', !!(await G.choice())); await G.wait(900); await G.step(50); await G.wait(200); await G.key('KeyF', 3); ok('אחרי רגע F בוחר', !(await G.choice()));
    await ask('missions:retry', 'משלוח ראשון — לנסות שוב מנקודת הביקורת?', ['נסה שוב', 'לא עכשיו']); await G.key('KeyE', 3); ok('"לנסות שוב?": E — לא עכשיו', !(await G.choice()));
    await ask('t6', 'איזו קומה?', ['קומה 1', 'קומה 2', 'קומה 3', 'הגג', 'לסגור']); await G.wait(500); c = await G.choice(); s = await G.scan('.tcui .choice.on'); s.over = s.over.filter((q) => !/wallet|toast|notif|speedo|footbox/.test(q)); ok('יותר משלוש אפשרויות: לוח הצד', c.mode === 'side' && c.n === 4 && clean(s), tell(s)); if (SHOTS) await G.shot(SHOTS + '/side_floors.jpg'); await G.key('KeyE', 3); ok('E יוצא מלוח הצד', !(await G.choice()));
    // כתובית והנחיה יחד עם חלון
    await G.ev(() => { const U = window.__TC3D.api('ui'); U.prompt({ keys: ['F'], text: 'להזמין מעלית', sub: 'קומת הכניסה' }); (U.subtitle || (() => {}))('zeev', 'תעלה לקומה השלישית, תפנה שמאלה, ותחפש את הדלת הכחולה. אם היא נעולה, תדפוק פעמיים ותחכה לשמואל.', 60000); window.__TC3D.step(4); }); await G.wait(400); s = await G.scan(); ok('הנחיה מעל כתובית של שתי שורות', !s.over.length, tell(s));
    await ask('t7', 'לשכור חדר?', ['כן', 'לסגור']); await G.wait(400); s = await G.scan(); ok('חלון קטן, כתובית והנחיה: לא זה על זה', !s.over.length && !s.panels.some((p) => p.n === '.actprompt'), tell(s)); await G.key('KeyE', 3);
    await ask('t8', 'איזו קומה?', ['קומה 1', 'קומה 2', 'קומה 3', 'הגג']); await G.wait(400); s = await G.scan(); ok('לוח הצד וכתובית: לא זה על זה', !s.over.some((q) => /choice/.test(q) && /sub|objective|minimap/.test(q)), list(s.over)); if (SHOTS) await G.shot(SHOTS + '/side_subtitle.jpg'); await G.key('KeyE', 3);
    ok('אחרי הכול הולכים', await walks(G)); ok('אין שגיאות (חלונות)', !G.errors.length, list(G.errors)); await G.page.close();
  }
  if (want('cars')) {
    // מה שמוכר הרבה: מסך הרכבים, המוסך (שדרוגים, צבע, הרכבים שלי), הנכסים והבית. שום שם או תיאור לא חתוך — בכל הרשימה, לא רק במה שנראה עכשיו
    const G = await open(L), cutIn = (sel) => G.ev((sel) => { const out = []; for (const e of document.querySelectorAll(sel)) { if (!e.offsetParent || !e.textContent.trim()) continue; const c = getComputedStyle(e), box = e.closest('button,.gr-card,.ch-card') || e.parentElement, r = document.createRange(); r.selectNodeContents(e); const a = r.getBoundingClientRect(), b = box.getBoundingClientRect(); if ((c.overflowX !== 'visible' && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 3)) || a.left < b.left - 1 || a.right > b.right + 1 || a.bottom > b.bottom + 2) out.push(e.textContent.trim().slice(0, 40)); } return out; }, sel);
    await G.ev(() => { const T = window.__TC3D, E = T.api('economy'); E.unlock('garage'); E.unlock('garage_upgrades'); E.buyVehicle('motorbike'); for (const k of ['tow_truck', 'boat_motor', 'race_car', 'classic_eagle']) E.unlock('vehicle:' + k); const g = T.api('world').poi('garage_turbo'); T.api('player').teleport(g.x + 3, g.z + 3); T.stepOnly(30); });
    const TXT = '.ch-card b, .ch-card small, .ch-card .pr, .ch-card .lk span, .ch-card .st', GR = '.phone .gr-in b, .phone .gr-in small, .phone .gr-in span, .phone .gr-in .t';
    await G.ev(() => { window.__TC3D.api('ui').carHall({ place: 'סוכנות הרכב' }); window.__TC3D.stepOnly(2); });
    for (const k of ['s', 'l']) { await G.page.setViewportSize(SIZES[k]); await G.step(3, 200); const c = await cutIn(TXT), s = await G.scan('.tcui .carhall'), n = await G.ev(() => document.querySelectorAll('.ch-card').length); ok(`מסך הרכבים · ${SIZES[k].width} · ${n} כרטיסים`, n >= 60 && !c.length && clean({ ...s, over: [] }), [...c.slice(0, 4), tell({ ...s, over: [] })].filter(Boolean).join(' | ')); if (SHOTS) { for (let i = 0; i < 40 && (await G.ev(() => window.__TC3D.state().ui.hall.ready)) < 12; i++) await G.step(1, 60); await G.shot(`${SHOTS}/hall_${k}.jpg`); } }
    { const c = await G.ev(() => { const b = document.querySelector('.ch-card b'); b.style.cssText = 'white-space:nowrap;overflow:hidden;width:30px'; return 1; }).then(() => cutIn(TXT)); ok('והבדיקה עצמה תופסת שם חתוך', c.length === 1, list(c)); }
    await G.key('KeyE', 3); await G.ev(() => { window.__TC3D.api('ui').openPhone('garage'); window.__TC3D.stepOnly(4); });
    for (const t of ['upgrades', 'paint', 'cars', 'repair']) { await G.ev((k) => document.querySelector(`[data-id="tab_${k}"]`).click(), t); for (const k of ['s', 'l']) { await G.page.setViewportSize(SIZES[k]); await G.step(4, 200); const c = await cutIn(GR), s = await G.scan('.tcui .phone'); ok(`המוסך: ${t} · ${SIZES[k].width}`, !c.length && clean({ ...s, over: [] }), [...c.slice(0, 4), tell({ ...s, over: [] })].filter(Boolean).join(' | ')); if (SHOTS) { for (let i = 0; i < 40 && (await G.ev(() => document.querySelectorAll('.gr-shot:not(.ready)').length)); i++) await G.step(1, 60); await G.shot(`${SHOTS}/garage_${t}_${k}.jpg`); } } }
    await G.key('KeyE', 4); for (const a of ['stuff', 'house', 'business']) { await G.ev((a) => { window.__TC3D.api('ui').openPhone(a); window.__TC3D.stepOnly(4); }, a); if ((await G.ev(() => window.__TC3D.state().ui.phoneApp)) !== a) { ok('נפתח: ' + a, false); continue; } for (const k of ['s', 'l']) { await G.page.setViewportSize(SIZES[k]); await G.step(3, 200); const c = await cutIn('.phone .view b, .phone .view small, .phone .view span'); ok(`${a} · ${SIZES[k].width}: הכול שלם, בכל הרשימה`, !c.length, list(c, 6)); if (SHOTS) await G.shot(`${SHOTS}/${a}_${k}.jpg`); } }
    // וגם מה שבתוך כל קטגוריה של "הדברים שלי"
    await G.ev(() => { window.__TC3D.api('ui').openPhone('stuff'); window.__TC3D.stepOnly(4); }); await G.page.setViewportSize(SIZES.s); const ids = await G.ev(() => [...document.querySelectorAll('.phone .st-cat')].map((e) => e.dataset.id));
    for (const id of ids) { await G.ev((id) => { document.querySelector(`.phone [data-id="${id}"]`).click(); window.__TC3D.stepOnly(3); }, id); await G.wait(150); const c = await cutIn('.phone .view b, .phone .view small, .phone .view span'), n = await G.ev(() => document.querySelectorAll('.phone .st-item').length); ok(`הדברים שלי: ${id} (${n})`, !c.length, list(c, 6)); if (SHOTS && id === 'st_vehicles') await G.shot(`${SHOTS}/stuff_vehicles.jpg`); await G.key('Backspace', 3); }
    ok('אין שגיאות (רכבים)', !G.errors.length, list(G.errors)); await G.page.close();
  }
  for (const part of ['a', 'b', 'c', 'd']) if (want(part)) {
    const G = await open(L); await drivers(G); let n = 0;
    for (const [w, ids] of Object.entries(MENUS[part])) {
      const [k, id] = w.split(':'); if (!(await G.ev(([k, id]) => window.__DR.enter(k, id), [k, id]))) { ok('נכנסים · ' + w, false); continue; }
      const have = (await G.ev((k) => window.__DR.acts(k), k)).map((a) => a.id), L0 = ALL ? have : ids[0] === '*' ? have.slice(0, 1) : ids;
      for (const a of L0) {
        const real = have.includes(a) ? a : have.find((x) => x.startsWith(a)); if (!real) { ok(`${w} · ${a}`, false, 'אין פעולה כזו: ' + have.slice(0, 40).join(',')); continue; }
        if (!(await G.ev((k) => window.__DR.D[k].on(), k))) await G.ev(([k, id]) => window.__DR.enter(k, id), [k, id]);
        const p = await G.ev(([k, id]) => window.__DR.stand(k, id), [k, real]); if (!p) { if (!ALL) ok(`${w} · ${a}`, false, 'אין הנחיה ליד הפעולה'); continue; }
        await G.key('KeyF', 4); for (let i = 0; i < 24 && !(await G.choice()); i++) { await G.step(20, 30); if (i === 11) await G.key('KeyF', 4); } const c = await G.choice(); if (!c) { if (!ALL) ok(`${w} · ${a}`, false, 'F לא פתח תפריט'); await G.step(120, 20); continue; }
        await G.wait(350); await G.step(2); const s = await G.scan('.tcui .choice.on'), over = s.over.filter((q) => /choice|actprompt/.test(q) && !/wallet|toast|notif|footbox|hud-tr/.test(q)), err = []; n++;
        if (!clean({ ...s, over })) err.push(tell({ ...s, over })); const cards = c.opts.length; if (c.mode === 'small' && cards > 4) err.push('יותר משלוש אפשרויות בחלון קטן');
        if (SHOTS) await G.shot(`${SHOTS}/${k}_${id || ''}_${real}.jpg`); if (cards > 1) { const f = () => G.ev(() => [...document.querySelectorAll('.choice.on [data-nav]')].findIndex((e) => e.classList.contains('focus'))), f0 = await f(); await G.key('KeyS', 2); let f1 = await f(); if (f1 === f0) { await G.key('KeyA', 2); f1 = await f(); } if (f1 === f0) err.push('S ו-A לא מזיזים'); }
        const esc = n % 3 === 0; await G.key(esc ? 'Escape' : 'KeyE', 6); if (await G.choice()) { err.push((esc ? 'Esc' : 'E') + ' לא יוצא'); await G.ev(() => window.__TC3D.api('ui').closeChoice()); } if (await G.ev(() => window.__TC3D.state().ui.menu)) { err.push('Esc פתח גם הפסקה'); await G.key('Escape', 4); }
        ok(`${w} · ${a} (${c.mode}, ${cards}) ${c.title.slice(0, 34)}`, !err.length, err.join(' | ')); await G.step(20, 10);
      }
    }
    ok(`אין שגיאות (${part}, ${n} תפריטים)`, !G.errors.length, list(G.errors)); await G.page.close();
  }
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e.stack || e).slice(0, 500)); }
async function walks(G) { const p = () => G.ev(() => { const q = window.__TC3D.api('player').position(); return [q.x, q.z]; }), a = await p(); await G.page.keyboard.down('KeyW'); await G.step(50); await G.page.keyboard.up('KeyW'); let b = await p(); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.3) { await G.page.keyboard.down('KeyS'); await G.step(60); await G.page.keyboard.up('KeyS'); b = await p(); } return Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.3; }
await L.close(); console.log(`${bad ? `נכשלו ${bad}` : 'הכול עבר.'} (${((Date.now() - t0) / 1000).toFixed(0)} שנ׳)`); process.exit(bad ? 1 : 0);
