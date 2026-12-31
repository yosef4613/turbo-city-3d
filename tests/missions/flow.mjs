#!/usr/bin/env node
// המעברים בין המשימות והרמזים (flow.js, goals.js) — ?test&flow, בדפדפן אמיתי, בצעדי סימולציה.
//  א) m02 משורשרת ל-m01 · m13 מחכה במרינה: עוצרים שם — והיא מתחילה לבד, בלי G ובלי מסך שחור
//  ב) m14 (שיחה): מצלצל כשפנוי, לא עונים → "לא נענתה" בלי עונש, מצלצל שוב, G עונה · לא מצלצל עם כוכבי משטרה
//  ג) השעה מתחלפת בהדרגה ולא במסך שחור · ד) outro לפני הסיום · ה) רמז אחרי חצי דקה בלי התקדמות, ולא כשמתקדמים
//  ו) "צא מהרכב" — הסמן נשאר
// שימוש: node tests/missions/flow.mjs [--no-build] [--part=1|2]  (1: א+ב, 2: ג–ו; אפשר במקביל)
//   (TC3D_DIST — תיקיית בנייה)
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT } from './world_node.mjs';

if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1); }
const res = [];
const ok = (n, c, i = '') => { res.push(!!c); console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 192, height: 108 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(server.url + '?test&flow&rstill');
await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
await page.evaluate(() => {
  const T = window.__TC3D;
  const seen = []; let seq = 0;
  const pull = () => { for (const e of T.events(300)) if (e.seq > seq) { seq = e.seq; seen.push({ type: e.type, p: e.payload, tick: T.state().tick }); } };
  const U = T.api('ui'); const fades = []; const f0 = U.fade; try { U.fade = (...a) => { fades.push([T.state().tick, ...a]); return f0.apply(U, a); }; } catch { /* */ }
  window.__f = {
    seen, pull, fades,
    M: T.api('missions'), P: T.api('player'), V: T.api('vehicles'),
    until(fn, sec, n = 10) { let k = 0; while (k < sec * 60) { T.step(n); k += n; pull(); if (k % 60 < n) T.api('ui').closePhone(); /* הטלפון נסגר לפי שעון אמיתי, והבדיקה רצה מהר ממנו */ if (fn()) return k / 60; } return -1; },
    count: (type, f) => seen.filter((e) => e.type === type && (!f || f(e.p))).length,
    flow: () => T.state().missions.flow, line: () => T.state().ui.storyNext || '',
    finish(id) { const M = T.api('missions'); M.start(id, { force: true, cut: true }); T.step(5); M.complete(); T.step(5); pull(); },
  };
});
const PART = (process.argv.find((x) => x.startsWith('--part=')) || '').slice(7);
const ev = (fn, a) => page.evaluate(fn, a);

if (PART !== '2') {
// א0: משימה משורשרת (m01 → m02, bridge.chain) — מתחילה לבד, בלי G ובלי שלט "הושלמה"
const a0 = await ev(() => {
  const T = window.__TC3D, f = window.__f;
  f.finish('m01');
  const done = f.seen.filter((e) => e.type === 'mission:completed' && e.p.id === 'm01').pop();
  const t = f.until(() => (f.M.active() || {}).id === 'm02', 40);
  return { t, quiet: !!(done && done.p.quiet) };
});
ok('א0. משימה משורשרת מתחילה לבד ובלי שלט באמצע', a0.t >= 0 && a0.quiet, JSON.stringify(a0));
// א: m13 — המשימה מחכה במרינה (start.at בלי bridge): מגיעים, עוצרים, והיא מתחילה לבד
const a = await ev(() => {
  const T = window.__TC3D, f = window.__f;
  if (f.M.active()) f.M.abort();
  for (const id of ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'm10', 'g2', 'h1', 'm11', 'm12']) f.finish(id);
  f.M._comms.reset(); // דילגנו על משימות — בלי עשרות השורות שנשארו בתור הדיבור
  if (f.P.vehicle()) { f.P.exit(true); T.step(30); }
  let av = null; const ready = f.until(() => !!(av = f.M.available().find((x) => x.id === 'm13')), 40); T.step(60);
  if (!av) return { st: f.flow(), wait: -1, ready, next: f.M.storyNext(), act: f.M.active() && f.M.active().id };
  const st = f.flow(), line = f.line(), far = f.until(() => (f.M.active() || {}).id === 'm13', 12);
  f.P.teleport(av.x + 3, av.z, 0);
  const n0 = f.fades.length;
  const wait = f.until(() => (f.M.active() || {}).id === 'm13', 40);
  return { st, far, wait, fades: f.fades.length - n0, line };
});
ok('א. מחכה במקום, ולא מתחילה מרחוק', a.st && a.st.kind === 'wait' && a.far < 0 && /מרינה/.test(a.line), JSON.stringify(a));
ok('א. m13 מתחילה לבד כשעומדים במקום', a.wait >= 0, a.wait + ' שנ׳');
ok('א. בלי מסך שחור', a.fades === 0, a.fades + ' השחרות');

// ב
const b = await ev(() => {
  const T = window.__TC3D, f = window.__f, POL = T.api('police');
  f.M.complete(); T.step(5);
  const out = {};
  POL.setEnabled(true); // במשימות ההדרכה (m01–m03) המשטרה כבויה — מדליקים לבדיקה
  POL.setWanted(1, 'test');
  // הכוכבים יורדים לבד כשמתחמקים — מחזיקים אותם, אחרת הצלצול שאחרי הרוגע נספר כטעות
  out.noRingPolice = f.until(() => { if (!POL.wanted()) POL.setWanted(1, 'test'); return f.count('story:ring', (p) => p.on && p.id === 'm14'); }, 30) < 0;
  POL.clear('test');
  out.ring = f.until(() => f.count('story:ring', (p) => p.on && p.id === 'm14') > 0, 120);
  T.step(5); out.line = f.line();
  out.missed = f.until(() => f.flow() && f.flow().phase === 'missed', 40);
  T.step(5); out.lineMissed = f.line(); out.active = f.M.active();
  out.again = f.until(() => f.count('story:ring', (p) => p.on && p.id === 'm14') > 1, 200);
  T.input.tap('mission'); T.step(3); f.until(() => !!f.M.active(), 3); // m14 נפתחת עם מעבר (bridge.cut): חצי שנייה של החשכה
  out.answered = (f.M.active() || {}).id;
  return out;
});
ok('ב. לא מצלצל כשהמשטרה רודפת', b.noRingPolice);
ok('ב. מצלצל כשהשחקן פנוי', b.ring >= 0, `${b.ring} שנ׳ · "${b.line}"`);
ok('ב. לא ענו — "לא נענתה", ושום משימה לא התחילה', b.missed >= 0 && !b.active, `"${b.lineMissed}"`);
ok('ב. מצלצל שוב', b.again >= 0, b.again + ' שנ׳');
ok('ב. G עונה', b.answered === 'm14', String(b.answered));

}
if (PART !== '1') {
// ו + ה
const h = await ev(() => {
  const T = window.__TC3D, f = window.__f, out = {};
  // כשחלק 1 רץ לפני כן: m14 עוד פעילה ושורות שלה בתור הדיבור — הן היו מאפסות את מונה הרמז
  if (f.M.active()) f.M.abort();
  f.M._comms.reset(); T.step(30);
  f.M.start('m04', { force: true });
  f.until(() => T.state().missions.comms > 0, 10); // שיחת הפתיחה התחילה; המונה מתחיל כשהיא נגמרת
  f.until(() => f.M.active() && !f.M.active().intro && !T.state().missions.comms, 90);
  // מונה הרמז עומד כשמישהו מדבר או כשהטלפון פתוח (engine.js · idle) — סופרים רק זמן שקט
  // השחקן עומד בכביש, ורכבים שדוחפים אותו אל היעד נספרים כהתקדמות (24 מ' נמדדו) — מחזירים אותו למקום
  const p0 = { ...f.P.position() }; let quiet = 0;
  out.wall = f.until(() => { const p = f.P.position(); if (Math.hypot(p.x - p0.x, p.z - p0.z) > 1) f.P.teleport(p0.x, p0.z, 0); if (!T.state().missions.comms && !T.api('ui').isOpen()) quiet += 10 / 60; return f.count('mission:hint') > 0; }, 180);
  out.hint = out.wall < 0 ? -1 : Math.round(quiet * 10) / 10;
  out.text = (f.seen.find((e) => e.type === 'mission:hint') || { p: {} }).p.text;
  return out;
});
ok('ה. רמז אחרי חצי דקה בלי התקדמות', h.hint >= 10 && h.hint <= 40, /* סופרים רק שקט; בזמן שמדברים המונה רץ חצי, ולכן יכול לצאת פחות מ-30 */ `${h.hint} שנ׳ של שקט (${Math.round(h.wall)} בסך הכול) · "${h.text}"`);
const h2 = await ev(() => {
  // מתקדמים: כל 20 שניות קרובים ב-60 מ' — אסור רמז
  const T = window.__TC3D, f = window.__f; const c0 = f.count('mission:hint');
  f.M.abort(); f.M.start('m12', { force: true, from: 2 }); T.step(5);
  if (!f.P.vehicle()) { const p = f.P.position(); const v = f.V.spawn('sedan', { x: p.x + 3, z: p.z, heading: 0 }, { driver: 'none' }); f.P.enter(v, true); T.step(5); }
  let n = 0;
  for (let k = 0; k < 8; k++) { const tg = (f.M.active() || {}).target; if (!tg) break; const p = f.P.position(), d = Math.hypot(tg.x - p.x, tg.z - p.z); if (d < 200) break; f.P.teleport(p.x + ((tg.x - p.x) / d) * 60, p.z + ((tg.z - p.z) / d) * 60, 0); for (let i = 0; i < 20; i++) T.step(60); n++; f.pull(); }
  return { hints: f.count('mission:hint') - c0, n };
});
ok('ה. אין רמז כשמתקדמים', h2.hints === 0 && h2.n >= 5, JSON.stringify(h2));

// ח: שגיאה בקוד של שלב לא מפילה את המשימות — מתחיל מחדש, ובפעם השנייה ממשיכים לשלב הבא
const nErr = errors.length;
const br = await ev(() => {
  const T = window.__TC3D, f = window.__f, out = {};
  if (f.M.active()) f.M.abort();
  f.M.start('m07', { force: true, from: 0, cut: true }); f.until(() => f.M.active() && !f.M.active().intro, 60);
  out.i0 = f.M.active().index;
  f.M._break(3); T.step(6); out.st1 = T.statuses().missions; out.i1 = (f.M.active() || {}).index; out.ctl = f.P.controlEnabled();
  f.M._break(3); T.step(6); out.st2 = T.statuses().missions; out.i2 = (f.M.active() || {}).index;
  out.log = T.state().missions.guard.repairs.slice(-2).map((r) => r.kind);
  return out;
});
errors.splice(nErr); // השגיאות כאן בכוונה
ok('ח. שגיאה בשלב: המשימות חיות, והשלב התחיל מחדש', br.st1 === 'ok' && br.i1 === br.i0 && br.ctl, JSON.stringify(br));
ok('ח. שגיאה שחוזרת: ממשיכים לשלב הבא, ונרשם', br.st2 === 'ok' && br.i2 === br.i0 + 1 && br.log.join() === 'kit-error-restart,kit-error-skip', JSON.stringify(br.log));

// ג
const c = await ev(() => {
  const T = window.__TC3D, f = window.__f;
  f.M.abort(); T.setTime(10); T.step(5);
  const n0 = f.fades.length;
  f.M.start('m16', { force: true });
  const tods = []; for (let k = 0; k < 40; k++) { T.step(5); tods.push(T.state().tod); }
  let jump = 0; for (let i = 1; i < tods.length; i++) jump = Math.max(jump, tods[i] - tods[i - 1]);
  return { end: tods[tods.length - 1], jump, fades: f.fades.length - n0 };
});
ok('ג. השעה מתחלפת בהדרגה ללילה (m16), בלי השחרה', c.end > 21 && c.end < 22 && c.jump < 1.5 && c.fades === 0, JSON.stringify(c));

// ד
const d = await ev(() => {
  const T = window.__TC3D, f = window.__f;
  f.M.abort(); T.step(5);
  f.M.register({ id: 'zz_outro', title: 'ניסיון', steps: [{ id: 'z1', type: 'timer', seconds: 0.2 }], outro: { kind: 'call', lines: [{ id: 'zz.1', char: 'zeev', text: 'עבודה יפה מאוד.' }] } });
  f.M.start('zz_outro', { force: true });
  const spoke = f.until(() => f.count('audio:voice-start', (p) => p.lineId === 'zz.1') > 0, 20, 2);
  const still = !!f.M.active();
  const end = f.until(() => !f.M.active(), 20, 2);
  return { spoke, still, end, done: f.count('mission:completed', (p) => p.id === 'zz_outro') };
});
ok('ד. השיחה של הסוף נשמעת לפני הסיום, והמשימה מסתיימת פעם אחת', d.spoke >= 0 && d.still && d.end >= 0 && d.done === 1, JSON.stringify(d));

// ז. מעבר פרק: החשכה, מקום ושעה חדשים, ברכב, וה-outro לפניו; פעולה עם after; שעון איטי
const z = await ev(() => {
  const T = window.__TC3D, f = window.__f, W = T.api('world');
  if (f.M.active()) f.M.abort();
  T.setTime(15); T.step(5);
  const L = (id, text) => ({ id, char: 'zeev', text });
  f.M.register({ id: 'zz_cut', title: 'ניסיון', start: { time: 'morning', clock: 0.5, bridge: { kind: 'chain', cut: { at: 'garage_turbo', time: 'morning', car: true } } }, steps: [{ id: 'c1', type: 'timer', seconds: 3 }], done: [{ do: 'call', after: 5, lines: [L('zz.2', 'עוד דבר אחד.')] }] });
  const p0 = f.P.position(), g = W.poi('garage_turbo'), day0 = T.api('core').time().day, n0 = f.fades.length;
  f.M.start('zz_cut', { force: true });
  const during = !!f.M.active();
  const on = f.until(() => (f.M.active() || {}).id === 'zz_cut', 5, 2);
  const p = f.P.position(), tm = T.api('core').time();
  const out = { during, on, moved: Math.round(Math.hypot(p.x - g.x, p.z - g.z)), from: Math.round(Math.hypot(p0.x - g.x, p0.z - g.z)), car: !!f.P.vehicle(), tod: tm.tod, days: tm.day - day0, fades: f.fades.slice(n0).map((x) => x[1]), scale: T.state().scale };
  const t0 = T.api('core').time().tod; T.step(60); out.rate = T.api('core').time().tod - t0;
  f.until(() => !f.M.active(), 10, 2);
  const t1 = T.api('core').time().tod; T.step(60); out.rate2 = T.api('core').time().tod - t1;
  out.early = f.count('audio:voice-start', (q) => q.lineId === 'zz.2');
  out.later = f.until(() => f.count('audio:voice-start', (q) => q.lineId === 'zz.2') > 0, 60);
  return out;
});
ok('ז. מעבר פרק: החשכה, המוסך, בוקר למחרת, ברכב', !z.during && z.on >= 0 && z.moved < 60 && z.car && z.tod > 8 && z.tod < 9 && z.days === 1 && z.fades[0] === true && z.fades.at(-1) === false, JSON.stringify(z));
ok('ז. השעון איטי במשימה וחוזר לרגיל אחריה', z.rate > 0 && Math.abs(z.rate2 / z.rate - 2) < 0.2, `${z.rate} / ${z.rate2}`);
ok('ז. פעולה עם after נאמרת אחר כך, כשהשחקן פנוי', z.early === 0 && z.later >= 3, z.later + ' שנ׳');

const nm = await ev(() => {
  const T = window.__TC3D, f = window.__f, D = document, U = T.api('ui');
  U.closePhone(); T.step(5);
  f.M.register({ id: 'zz_name', title: 'ניסיון', steps: [{ id: 'n1', type: 'talk', kind: 'call', lines: [{ id: 'zz.3', char: 'client', name: 'הרופא', text: 'תודה שהגעתם כל כך מהר.' }] }] });
  f.M.start('zz_name', { force: true });
  f.until(() => f.count('audio:voice-start', (q) => q.lineId === 'zz.3') > 0, 20, 2);
  const txt = D.querySelector('.tcui') ? D.querySelector('.tcui').textContent : '';
  return { has: txt.includes('הרופא'), open: U.isOpen() };
});
ok('ח. שם הדובר מהשורה ("הרופא") מוצג במקום "לקוח"', nm.has, JSON.stringify(nm));

const g = await ev(() => {
  const T = window.__TC3D, f = window.__f;
  f.M.start('m12', { force: true, from: 1 }); T.step(5);
  const p = f.P.position(); if (!f.P.vehicle()) { const v = f.V.spawn('sedan', { x: p.x + 3, z: p.z, heading: 0 }, { driver: 'none' }); f.P.enter(v, true); T.step(30); }
  // רחוק מהמקום נוסעים אליו; ליד המקום (20 מ') — "צא מהרכב"
  const t0 = (f.M.active() || {}).target; if (t0 && f.P.vehicle()) { f.P.teleport(t0.x + 20, t0.z, 0); T.step(40); }
  const x = f.M.active(); return x && { need: x.need, target: x.target };
});
ok('ו. "צא מהרכב" — הסמן נשאר על היעד', g && g.need === 'foot' && !!g.target, JSON.stringify(g));
}
const se = await ev(() => Object.entries(window.__TC3D.errors()).map(([k, v]) => [k, (v || []).filter((x) => !/^בדיקה: /.test(x.error))]).filter(([, v]) => v.length).map(([k, v]) => k + ': ' + JSON.stringify(v).slice(0, 200)));
ok('אין שגיאות', !se.length && !errors.length, [...se, ...errors].slice(0, 3).join(' | '));
await browser.close(); await server.close?.();
const bad = res.filter((x) => !x).length;
console.log(bad ? `\n${bad} נכשלו` : '\nהכול עבר');
process.exit(bad ? 1 : 0);
