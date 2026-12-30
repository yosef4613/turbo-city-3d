#!/usr/bin/env node
// ההישגים (systems/goals, ui/apps/goals.js) בדפדפן: נספר ממה שבאמת קורה במשחק, שמירה וטעינה, שחקן קיים מקבל הודעה אחת, המסכים במקשים אמיתיים.
//   node tests/goals/goals.mjs [--part=a|b] [--shots=<תיקייה>] · TC3D_DIST      a — מה נספר, ההודעות והשמירה · b — המסכים
import fs from 'node:fs';
import { SIZES, launch, open } from '../ui/lib/menus_kit.mjs';
const SHOTS = (process.argv.find((a) => a.startsWith('--shots=')) || '').split('=')[1]; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const PART = (process.argv.find((a) => a.startsWith('--part=')) || '').split('=')[1] || 'ab'; let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const L = await launch();
const errs = async (G) => ok('אין שגיאות', !G.errors.length && !(await G.ev(() => Object.keys(window.__TC3D.errors()).length)), G.errors.slice(0, 3).join(' | '));
async function counting() {
  const G = await open(L, { q: '&goals' }), got = () => G.ev(() => { const T = window.__TC3D; T.api('goals').check(); return T.api('goals').list().filter((g) => g.on).map((g) => g.id); });
  const card = () => G.ev(() => { const n = document.querySelector('.tcui .notif.on'), b = document.querySelector('.tcui .banner.on'); return { notif: n ? n.textContent : '', pic: !!document.querySelector('.tcui .notif.on canvas, .tcui .banner.on canvas'), banner: b && getComputedStyle(b).opacity > 0.2 ? b.textContent : '' }; });
  const calm = async () => { for (let i = 0; i < 40; i++) { if (await G.ev(() => window.__TC3D.api('ui').quiet())) return true; await G.step(10, 250); } return false; };
  await G.ev(() => { const P = window.__TC3D.api('player'); if (P.mode() === 'drive') P.exit(); window.__TC3D.stepOnly(140); const F = window.__TC3D.api('fishing'); return F.load ? F.load().then(() => 1) : 0; });
  ok('המערכת עלתה, והחוזה מלא', await G.ev(() => window.__TC3D.statuses().goals === 'ok' && !Object.keys(window.__TC3D.contract()).length));
  let a = await got(); ok('לא מקבלים הישגים שלא הרווחנו', a.every((x) => x === 'money-100k'), a.join()); // 400,000 של הבדיקה
  // דברים שבאמת קורים
  await G.ev(() => { const T = window.__TC3D, E = T.api('economy'), q = E.businesses().find((x) => !x.owned && x.group === 'biz' && x.chapter === 1); E.buyBusiness(q.id); /* available — רק אחרי משימה 2; buyBusiness היא הקנייה של הסיפור, בלי התנאי */ T.api('fishing').land({ id: 'FS-SE-03', name: 'דניס', size: 3, len: 61, kg: 3.4, value: 500, keep: true }, { water: 'shore' }); T.stepOnly(4); });
  a = await got(); ok('עסק ודג שיא', ['biz-1', 'fish-first', 'fish-trophy', 'fish-valuable'].every((x) => a.includes(x)), a.join());
  const drove = await G.ev(() => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); const v = V.list().find((q) => q.driver === 'player') || V.list()[0]; P.enter(P.lastVehicle() || v.id, true); T.stepOnly(200); const id = P.vehicle(), n0 = T.state().goals.n.driveM || 0; let x = V.get(id).x; const z = V.get(id).z; for (let i = 0; i < 45; i++) { x += i % 2 ? 40 : -40; V.teleport(id, { x, z, heading: 0 }); T.stepOnly(30); } return (T.state().goals.n.driveM || 0) - n0; });
  a = await got(); ok('נסיעה נמדדת בקירוב הנכון', drove > 1300 && drove < 2100 && a.includes('road-1k'), Math.round(drove) + " מ'");
  await G.ev(() => { const T = window.__TC3D, P = T.api('player'); P.exit(); T.stepOnly(200); }); const w0 = await G.ev(() => window.__TC3D.state().goals.n.driveM); await G.ev(() => { const T = window.__TC3D; T.api('player').teleport(T.api('player').position().x + 900, T.api('player').position().z, 0); T.stepOnly(90); }); ok('קפיצה במפה לא נספרת כהליכה או נסיעה', await G.ev((w) => { const n = window.__TC3D.state().goals.n; return n.driveM === w && (n.walkM || 0) < 60; }, w0));
  const emit = (t, p) => G.ev(([t, p]) => { window.__TC3D.emit(t, p); window.__TC3D.stepOnly(2); }, [t, p]);
  for (const b of ['archive', 'port', 'fire', 'radio', 'mega', 'police', 'market', 'port']) await emit('rooms:enter', { building: b }); ok('אותו מקום נספר פעם אחת', !(await got()).includes('explore-8') && (await G.ev(() => window.__TC3D.api('goals').seen('places').length)) >= 7);
  await emit('inside:entered', { brand: 'x' }); ok('8 מקומות', (await got()).includes('explore-8'));
  // ההודעה: כמה יחד — כרטיס אחד, רק כשפנוי
  await G.wait(300); await calm(); await G.step(400, 500); await G.wait(5500); await G.ev(() => { const T = window.__TC3D; for (const k of ['1', '2', '3', '4', '5']) T.emit('mall:bought', { shop: k, item: 'x', price: 1 }); T.emit('cablecar:arrived', {}); T.api('goals').check(); T.stepOnly(2); }); await calm(); await G.step(70, 900); let c = await card(); ok('כמה הישגים יחד — כרטיס אחד עם ציור', /הישגים חדשים/.test(c.notif + c.banner) && c.pic, c.notif || c.banner); if (SHOTS) await G.shot(SHOTS + '/card.jpg');
  await G.wait(5200); await emit('rail:depart', {}); await got(); await calm(); await G.step(130, 900); c = await card(); ok('הישג אחד: שם, ומה עשית', /הבא בתור/.test(c.notif) && /נסעת ברכבת/.test(c.notif) && c.pic, c.notif); if (SHOTS) await G.shot(SHOTS + '/card_one.jpg');
  // הדרגה הכללית
  ok('כל הישג נותן ניסיון לדרגה הכללית', await G.ev(() => window.__TC3D.api('goals').xp() === window.__TC3D.api('goals').count().have * 25 && window.__TC3D.api('economy').career().xp >= window.__TC3D.api('goals').xp()));
  // משימה מיוחדת: דרך האירועים האמיתיים של עבודה
  const sp = await G.ev(() => { const T = window.__TC3D, E = T.api('economy'), g = T.api('goals'); for (const j of ['jobs:tow', 'jobs:taxi']) E.unlock(j); const job = (pay) => { T.emit('job:started', { job: 'tow', id: 'job:tow' }); T.emit('job:completed', { job: 'tow', pay, id: 'job:tow' }); };
    const r0 = g.arm('tow'); job(4000); const r1 = g.careers().find((j) => j.id === 'tow').special, armed = g.arm('tow'), m0 = E.money(); T.emit('job:started', { job: 'tow', id: 'job:tow' }); T.api('player').enter(T.api('player').lastVehicle(), true); T.stepOnly(240); T.emit('vehicle:collision', { vid: T.api('player').vehicle(), other: 'wall', impulse: 9 }); T.emit('job:completed', { job: 'tow', pay: 500, id: 'job:tow' }); const still = g.careers().find((j) => j.id === 'tow').armed, m1 = E.money(); job(500); return { r0, r1, armed, still, d1: m1 - m0, d2: E.money() - m1, did: g.careers().find((j) => j.id === 'tow').did }; });
  ok('משימה מיוחדת: נפתחת בדרגה 2; עם פגיעה נשארת פתוחה; נקייה — פי 2', sp.r0 === false && sp.r1 === 2 && sp.armed && sp.still && sp.did.join() === '2' && sp.d2 - sp.d1 === 500, JSON.stringify(sp));
  // שמירה וטעינה
  const before = await got(); await G.ev(() => window.__TC3D.save('goals_t')); await G.ev(() => { window.__TC3D.emit('ui:newgame', {}); }); await G.ev(() => { window.__TC3D.load('goals_t'); window.__TC3D.stepOnly(10); }); const af = await got(); ok('נשמר ונטען', before.length > 6 && before.every((x) => af.includes(x)) && (await G.ev(() => window.__TC3D.api('goals').careers().find((j) => j.id === 'tow').did.length)) === 1, af.length);
  // שחקן קיים: שמירה בלי goals
  await G.wait(6500);
  await G.ev(() => { const T = window.__TC3D, M = T.api('missions'); for (const id of ['m01', 'm02', 'm03', 'm04', 'm05', 'm06']) { M.start(id, { force: true }); M.complete(); } T.stepOnly(60); M.abort(); });
  const n1 = await G.ev(() => { const T = window.__TC3D; T.emit('ui:newgame', {}); /* בלי החלק של goals: כמו שמירה מלפני הגרסה הזאת */ T.emit('core:loaded', { slot: 'old' }); T.stepOnly(130); return { got: T.api('goals').count().have, tell: T.state().goals.tell, places: T.api('goals').seen('places') }; });
  ok('שחקן קיים: מקבל מיד את מה שהרוויח', n1.got >= 8 && n1.tell === n1.got && n1.places.includes('room_radio'), JSON.stringify(n1));
  await G.ev(() => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); window.__TC3D.stepOnly(30); }); await calm(); await G.step(400, 600); await G.wait(700); c = await card(); ok('ובהודעה אחת מסכמת', new RegExp(`${n1.got} הישגים כבר שלך`).test(c.banner) && (await G.ev(() => window.__TC3D.state().goals.tell)) === 0, c.banner); if (SHOTS) await G.shot(SHOTS + '/existing.jpg');
  await G.wait(6500); await G.step(300, 300); c = await card(); ok('ואחריה שקט', !/הישג/.test(c.notif + c.banner), c.notif + c.banner);
  // המחיר: הבדיקה לא רצה בכל צעד
  const cost = await G.ev(() => { const T = window.__TC3D; T.timing(true); T.takeTiming(); T.stepOnly(1200); const t = T.takeTiming().goals; T.timing(false); return (t.u + t.f) / 1200; }); ok('קל: פחות מ-0.02 מ"ש לצעד בממוצע', cost < 0.02, cost.toFixed(4) + ' מ"ש');
  await errs(G); await G.page.close();
}
async function screens() {
  const G = await open(L, { q: '&goals' }); await G.ev(() => { const T = window.__TC3D, P = T.api('player'), E = T.api('economy'); if (P.mode() === 'drive') P.exit(); T.stepOnly(140); for (const j of ['tow', 'taxi', 'delivery']) { E.unlock('jobs:' + j); T.emit('job:completed', { job: j, pay: j === 'tow' ? 22000 : 1500, id: 'job:' + j }); } for (const b of ['a', 'b', 'c', 'd', 'e', 'f']) T.emit('rooms:enter', { building: b }); const F = T.api('fishing'); return F.load ? F.load().then(() => 1) : 0; });
  await G.ev(() => window.__TC3D.api('goals').check());
  // המסכים, במקשים
  await G.ev(() => window.__TC3D.api('ui').openPhone('goals')); await G.wait(900);
  for (const t of ['near', 'all', 'jobs', 'sum']) {
    if (t !== 'near') await G.key('ArrowLeft', 4); await G.wait(500); ok(`חץ שמאלה עובר ל"${t}"`, (await G.ev(() => document.querySelector('.gl-list').className)) === 'gl-list ' + t);
    for (const k of ['s', 'l']) { await G.page.setViewportSize(SIZES[k]); await G.step(4, 300); const s = await G.scan('.tcui .phone'), n = await G.ev(() => [document.querySelectorAll('.gl-list > button, .gl-list > .gl-card').length, document.querySelectorAll('.gl-list .ph-pic canvas').length]); ok(`"${t}" · ${SIZES[k].width}: הטקסט שלם, ולכל שורה ציור`, !s.cut.length && !s.small.length && n[0] > 3 && n[1] >= n[0], `${n.join('/')} ${[...s.cut, ...s.small].slice(0, 4).join(' ; ')}`); if (SHOTS) await G.shot(`${SHOTS}/${t}_${SIZES[k].width}.jpg`); } await G.page.setViewportSize(SIZES.s); await G.step(2, 150);
  }
  await G.key('ArrowDown', 4); await G.key('KeyF', 6); await G.wait(400); ok('F על תחום פותח את המסך שלו', (await G.ev(() => window.__TC3D.state().ui.phoneApp)) === 'team', await G.ev(() => window.__TC3D.state().ui.phoneApp)); await G.key('Backspace', 6); await G.wait(300); ok('וחזרה — לאותו מקום', (await G.ev(() => document.querySelector('.gl-list')?.className)) === 'gl-list sum');
  await G.key('KeyE', 6); await G.wait(300); ok('E סוגר', !(await G.ev(() => window.__TC3D.state().ui.phoneApp)));
  await errs(G); await G.page.close();
}
try { if (PART.includes('a')) await counting(); if (PART.includes('b')) await screens(); } catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e.stack || e).slice(0, 500)); }
await L.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר.'); process.exit(bad ? 1 : 0);
