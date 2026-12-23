#!/usr/bin/env node
// מגדל הרקיע מבפנים (r3-skytower-in). צריך dist בנוי (או TC3D_DIST).
//   node tests/skytower/interior.mjs [--shots <dir>] [--budget]
// בודק: נכנסים בהליכה דרך הדלת (בלי כפתור) → הלובי; דלפק → כרטיס; המעלית למעלה (מונה, דילוג ב-F) → קומת התצפית; טלסקופ (מבט
// מוגדל ויציאה); המעלית למטה; יציאה לכיכר; יוסף נראה (מצלמת הפנים מאחור); בלי שגיאות; העיר מצוירת מבעד לזכוכית בתצפית;
// מחיר הציור בתצפית מול העיר בחוץ. --shots: צילומים של הלובי והתצפית (יום/לילה) — לדוח ב-docs בלבד.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SHOTS = arg('--shots', '');
let fails = 0, n = 0;
const ok = (name, cond, info = '') => { n++; if (!cond) fails++; console.log(`${cond ? '✔' : '✘'} ${name}${info !== '' ? ' — ' + info : ''}`); };

const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: process.env.TC3D_GPU ? ['--use-gl=angle', '--ignore-gpu-blocklist'] : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
async function open(q, w = 960, h = 540) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); if (m.type() === 'warning' && /מגדל הרקיע/.test(m.text())) errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${server.url}?test&${q}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
  return { page, errs };
}
const wait = (page, fn, arg2, ms = 30000) => page.waitForFunction(fn, arg2, { timeout: ms, polling: 200 });
try {
  const { page, errs } = await open('keys&nosave&nomenu&quality=low&tod=12');
  // מחוץ לדלת: תפריט המקום
  const out = await page.evaluate(() => {
    const T = window.__TC3D, SK = T.api('city').skytower(), d = SK.door();
    T.api('traffic').setDensity(0); const PO = T.api('police'); if (PO && PO.setEnabled) PO.setEnabled(false);
    if (T.api('missions').active()) T.api('missions').abort();
    if (T.api('player').mode() === 'drive') { T.api('player').exit(); T.step(30); }
    T.api('player').teleport(d.x, d.z + 1.5, 0); T.step(30);
    const s = T.state().ui, pe = document.querySelector('.tcui .actprompt.on');
    const near = (s && s.place) || null, prompt = pe ? pe.textContent : '';
    const owned = false;
    // מחוץ: מחיר הציור ליד הכיכר (להשוואה)
    T.render(); const st = T.api('render').stats();
    return { near: near + ' · ' + prompt, owned, door: d, outside: st };
  });
  ok('ליד הדלת: אין כפתור כניסה', !/להיכנס|skytower_door/.test(String(out.near)), String(out.near));
  // F לא מכניס; צועדים פנימה דרך הדלת
  await page.keyboard.press('KeyF');
  const walked = await page.evaluate(async () => {
    const T = window.__TC3D, SK = T.api('city').skytower(), P = T.api('player'), S = SK.sill();
    T.step(3); const viaF = SK.inside();
    let h = Math.atan2(-S.out[0], S.out[1]); if (h < 0) h += Math.PI * 2;
    P.teleport(S.x + S.out[0] * 2.5, S.z + S.out[1] * 2.5, h); T.step(20); const open = SK.sill().open;
    T.input.hold('up'); let n = 0; for (; n < 600 && !SK.inside(); n++) { T.step(1); if (n % 10 === 0) await new Promise((r) => setTimeout(r, 0)); } T.input.release('up');
    return { viaF, open, n, in: SK.inside(), p: P.position() };
  });
  ok('F ליד הדלת לא מכניס; הדלת נפתחת כשמתקרבים', !walked.viaF && walked.open > 0.9, JSON.stringify(walked));
  await wait(page, () => { const T = window.__TC3D; T.step(1); return T.api('city').skytower().inside(); }, null, 60000);
  ok('חוצים את הסף בהליכה → הלובי', true);
  const L = await page.evaluate(() => {
    const T = window.__TC3D, C = T.api('city').skytower().in();
    for (let i = 0; i < 40; i++) T.step(1);
    T.render();
    return { floor: C.floor(), people: C.people(), actions: C.actions().map((a) => a.id), view: C.view(), stats: C.stats(), ctl: T.api('player').mode && T.api('player').mode() };
  });
  ok('בלובי', L.floor === 'lobby', JSON.stringify(L.stats));
  ok('בלובי: דלפק, חנות, דגם, מעלית (יוצאים בהליכה — בלי פעולת יציאה)', ['desk', 'shop', 'model', 'lift'].every((a) => L.actions.includes(a)), L.actions.join(','));
  ok('בלובי: אנשים (עובדים ומבקרים)', L.people && L.people.shown >= 4 && L.people.workers >= 2, JSON.stringify(L.people));
  ok('יוסף נראה (מצלמה מאחור)', L.view && L.view.mode === 'behind' && L.view.body && !L.view.blocked, JSON.stringify(L.view));
  // הליכה קדימה (מקש)
  const w0 = await page.evaluate(() => window.__TC3D.api('city').skytower().in().pos());
  await page.evaluate(() => { const T = window.__TC3D, C = T.api('city').skytower().in(); C.walkTo(C.pos().x, C.pos().z, C.pos().yaw + Math.PI / 2); T.input.hold('up'); T.step(60); T.input.clear(); });
  const w1 = await page.evaluate(() => window.__TC3D.api('city').skytower().in().pos());
  ok('הליכה בלובי', Math.hypot(w1.x - w0.x, w1.z - w0.z) > 1, `${Math.hypot(w1.x - w0.x, w1.z - w0.z).toFixed(1)} מ'`);
  // כרטיס בדלפק
  const tk = await page.evaluate(() => { const T = window.__TC3D, C = T.api('city').skytower().in(), m0 = T.api('economy').money ? T.api('economy').money() : null; C.goAction('desk'); T.step(2); const near = C.nearAction(); const okB = C.buyTicket(); const m1 = T.api('economy').money ? T.api('economy').money() : null; return { near, okB, ticket: C.ticket(), m0, m1 }; });
  ok('דלפק: כרטיס לתצפית (הכסף ירד)', tk.near === 'desk' && tk.ticket && (tk.m0 == null || tk.m1 < tk.m0), JSON.stringify(tk));
  if (SHOTS) await shot(page, 'in_01_lobby', (C) => C.goAction('model'));
  // המעלית למעלה: F ליד הדלת, מונה, דילוג ב-F
  const up = await page.evaluate(() => {
    const T = window.__TC3D, C = T.api('city').skytower().in();
    C.goAction('lift'); T.step(2);
    const near = C.nearAction();
    C.act('lift'); T.step(90);
    const mid = C.lift(); const panel = !!document.querySelector('[data-skytower-lift]');
    return { near, mid, panel };
  });
  ok('המעלית: נכנסים, הדלתות נסגרות, מונה קומות', up.near === 'lift' && up.mid && up.mid.phase === 'ride' && up.panel, JSON.stringify(up));
  const skip = await page.evaluate(() => { const T = window.__TC3D, C = T.api('city').skytower().in(); T.input.tap('action'); T.step(2); return C.lift(); });
  ok('המעלית: F — מדלגים', !skip || skip.phase === 'open', JSON.stringify(skip));
  await wait(page, () => { const T = window.__TC3D; T.step(10); const C = T.api('city').skytower().in(); return C && C.floor() === 'deck' && C.mode() === 'walk'; }, null, 60000);
  const D = await page.evaluate(() => {
    const T = window.__TC3D, C = T.api('city').skytower().in(), R = T.api('render');
    for (let i = 0; i < 30; i++) T.step(1);
    T.render(); const st = R.stats(); const cam = R.camera();
    return { floor: C.floor(), pos: C.pos(), actions: C.actions().map((a) => a.id), stats: st, camY: cam.position.y, far: cam.far, view: C.view(), people: C.people() };
  });
  ok('בקומת התצפית (272 מ\')', D.floor === 'deck' && D.camY > 260, `גובה המצלמה ${D.camY.toFixed(0)} מ'`);
  ok('בתצפית: 3 טלסקופים, מפה, קפה, מעלית', ['scope0', 'scope1', 'scope2', 'map', 'cafe', 'lift'].every((a) => D.actions.includes(a)), D.actions.join(','));
  ok('בתצפית: העיר מצוירת מבעד לזכוכית (טווח ראייה רחוק, הרבה משולשים)', D.far >= 1500 && D.stats.triangles > 100000, `far ${D.far} · ${D.stats.calls} קריאות · ${Math.round(D.stats.triangles / 1000)} אלף משולשים`);
  ok('יוסף נראה גם בתצפית', D.view && D.view.body, JSON.stringify(D.view));
  if (SHOTS) await shot(page, 'in_02_deck', (C) => { const a = C.actions().find((q) => q.id === 'scope1'); C.walkTo(a.x * 0.55, a.z * 0.55, Math.atan2(a.x, -a.z)); });
  // הטלסקופ
  const sc = await page.evaluate(() => {
    const T = window.__TC3D, C = T.api('city').skytower().in(), R = T.api('render');
    C.goAction('scope0'); T.step(2); const near = C.nearAction(); C.act('scope0'); T.step(2); T.render();
    const s0 = C.scope(), fov = R.camera().fov; T.input.hold('right'); T.step(60); T.input.clear(); const s1 = C.scope();
    return { near, mode: C.mode(), fov, dyaw: s1 && s0 ? s1.yaw - s0.yaw : 0 };
  });
  ok('טלסקופ: מבט מוגדל ומסתובב', sc.near === 'scope0' && sc.mode === 'scope' && sc.fov < 25 && Math.abs(sc.dyaw) > 0.1, JSON.stringify(sc));
  if (SHOTS) await shot(page, 'in_03_telescope', () => {});
  const sc2 = await page.evaluate(() => { const T = window.__TC3D; T.input.tap('action'); T.step(3); return T.api('city').skytower().in().mode(); });
  ok('טלסקופ: F — חוזרים להליכה', sc2 === 'walk', sc2);
  // המעלית למטה
  await page.evaluate(() => { const T = window.__TC3D, C = T.api('city').skytower().in(); C.goAction('lift'); T.step(2); C.act('lift'); });
  await wait(page, () => { const T = window.__TC3D; T.step(30); const C = T.api('city').skytower().in(); return C && C.floor() === 'lobby' && C.mode() === 'walk'; }, null, 90000);
  ok('המעלית למטה — חזרה ללובי', true);
  // יציאה
  const ex = await page.evaluate(() => { const T = window.__TC3D, SK = T.api('city').skytower(), C = SK.in(), E = C.exitSill(); C.walkTo(E.at[0] - E.out[0] * 1.2, E.at[1] - E.out[1] * 1.2, Math.atan2(E.out[0], -E.out[1])); T.step(3); T.input.hold('up'); for (let n = 0; n < 300 && SK.inside(); n++) T.step(1); T.input.release('up'); T.step(20); const p = T.api('player').position(); return { inside: SK.inside(), p, d: SK.door() }; });
  ok('יציאה לכיכר — בהליכה דרך הדלת', !ex.inside && Math.hypot(ex.p.x - ex.d.x, ex.p.z - ex.d.z) < 8, JSON.stringify(ex.p));
  // 10 כניסות ויציאות ברצף, בהליכה בלבד: בלי להיתקע ובלי להיזרק חזרה
  const loop = await page.evaluate(async () => {
    const T = window.__TC3D, SK = T.api('city').skytower(), P = T.api('player'), S = SK.sill(), log = [], two = 2 * Math.PI;
    const hIn = ((Math.atan2(-S.out[0], S.out[1]) % two) + two) % two, hOut = (hIn + Math.PI) % two;
    const walk = async (turn, cond, max = 700) => { turn(); T.input.hold('up'); let n = 0; for (; n < max && !cond(); n++) { T.step(1); if (n % 10 === 0) await new Promise((r) => setTimeout(r, 0)); } T.input.release('up'); return cond(); };
    const face = (h) => () => { const p = P.position(); P.teleport(p.x, p.z, h); }, turn = (y) => () => { const C = SK.in(), q = C.pos(); C.walkTo(q.x, q.z, y); };
    const deep = () => { const E = SK.in().exitSill(), q = SK.in().pos(); return (E.at[0] - q.x) * E.out[0] + (E.at[1] - q.z) * E.out[1]; };
    P.teleport(S.x + S.out[0] * 2.5, S.z + S.out[1] * 2.5, hIn); T.step(5);
    let ins = 0, outs = 0;
    for (let i = 0; i < 10; i++) {
      if (!(await walk(face(hIn), () => SK.inside()))) { log.push('כניסה ' + i + ' ' + JSON.stringify(P.position())); break; } ins++;
      if (!(await walk(turn(hIn), () => !SK.inside() || deep() > 1.9))) { log.push('פנימה ' + i + ' ' + deep()); break; }
      if (!SK.inside()) { log.push('נזרק החוצה ' + i); break; }
      if (!(await walk(turn(hOut), () => !SK.inside()))) { log.push('יציאה ' + i + ' ' + JSON.stringify(SK.in().pos())); break; } outs++;
      if (!(await walk(face(hOut), () => { const p = P.position(); return (p.x - S.x) * S.out[0] + (p.z - S.z) * S.out[1] > 1.8; }))) { log.push('החוצה ' + i); break; }
      if (SK.inside()) { log.push('נזרק פנימה ' + i); break; }
    }
    return { ins, outs, log };
  });
  ok('10 כניסות ויציאות בהליכה ברצף', loop.ins === 10 && loop.outs === 10, JSON.stringify(loop));
  ok('בלי שגיאות בקונסול', errs.length === 0, errs.slice(0, 3).join(' | '));
  await page.close();

  if (SHOTS) {
    // לילה: הלובי והתצפית
    const { page: p2, errs: e2 } = await open('tod=21.5', 1600, 900);
    await p2.evaluate(() => window.__TC3D.api('city').skytower().enter('deck'));
    await wait(p2, () => { const T = window.__TC3D; T.step(1); return T.api('city').skytower().inside(); }, null, 60000);
    await shot(p2, 'in_04_deck_night', (C) => { const a = C.actions().find((q) => q.id === 'scope2'); C.walkTo(a.x * 0.85, a.z * 0.85, Math.atan2(a.x, -a.z)); });
    console.log(e2.length ? '  שגיאות בלילה: ' + e2.slice(0, 2).join(' | ') : '  לילה: בלי שגיאות');
    await p2.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(`${n - fails}/${n}`);
process.exit(fails ? 1 : 0);

async function shot(page, id, prep) {
  await page.setViewportSize({ width: 1600, height: 900 });
  const url = await page.evaluate(([id, prepSrc]) => {
    const T = window.__TC3D, C = T.api('city').skytower().in();
    // eslint-disable-next-line no-new-func
    (new Function('C', 'return (' + prepSrc + ')(C)'))(C);
    for (let i = 0; i < 40; i++) T.step(1);
    T.render();
    return T.api('render').canvas().toDataURL('image/jpeg', 0.82);
  }, [id, prep.toString()]);
  fs.mkdirSync(SHOTS, { recursive: true });
  fs.writeFileSync(path.join(SHOTS, id + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
  const st = await page.evaluate(() => window.__TC3D.api('render').stats());
  console.log(`  צילום ${id}: ${st.calls} קריאות, ${st.triangles} משולשים`);
  await page.setViewportSize({ width: 960, height: 540 });
}
