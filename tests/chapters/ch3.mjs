#!/usr/bin/env node
// [r7-ch3, מסלול] פרק 3 (m11–m15) מההתחלה עד הסוף — כמו שחקן, במקלדת אמיתית (?test&rstill&keys, ‏page.keyboard), צעדים ידניים.
// מגיעים לפרק 3 ב-M.start(id,{force}) && M.complete() ל-m01–m10, ואז: הרכב של השחקן (הטנדר הישן) בתצפית בגבעות — שם נגמרת m10.
// לכל משימה: מחכים שתיפתח (delay), סמן ושלט "לחץ G" כשיש נקודת התחלה, G (התחלה / מענה), שיחות וכתוביות (audio:voice-start
// לכל שורה), טלפון (P פותח, P סוגר), נהיגה לאורך ה-GPS (רשת הכבישים, הקצר ביותר — כמו src/systems/ui/gps.js), F ליציאה/כניסה,
// הליכה אמיתית במקשים לרמזים (W/A/S/D יחסית למצלמה), מרדף (m13), קפיצה (m14), מסך ההצלחה, כסף, unlock, הבאה נפתחת.
// כישלונות מכוונים: m11 — השחקן מתמהמה עד שנגמר הזמן → "נסה שוב" (G) → נוסעים מהתצפית (הוגן?) → מסיימים;
//                  m14 — ניסיון איטי (≤95 קמ"ש) → מה השחקן שומע/רואה → ניסיון מלא עם ניטרו → מצליחה.
// בסוף: שגיאות מערכת/קונסול, זמן משחק לכל משימה. קוד יציאה ≠0 כשמשהו נכשל.
// שימוש: node tests/chapters/ch3.mjs [--no-build] [--from=m1X] [--upto=m1X] [--shots] [--seed=N] [--car=oldpickup] [--headed]
import fs from 'node:fs';
import path from 'node:path';
import { build, openGame, installBot, mkdir, fmt } from './ch3/flow_lib.mjs';
import { loadWorld } from '../missions/world_node.mjs';
import { createRoadNet } from '../../src/systems/missions/roadnet.js';

const argv = process.argv.slice(2);
const opt = (k, d) => { const a = argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const FROM = opt('from', 'm11'), UPTO = opt('upto', 'm15'), SEED = +opt('seed', 1), CAR = opt('car', 'oldpickup');
const SHOTS_ON = argv.includes('--shots');
const SHOTS = '/tmp/ch3/flow';
if (!argv.includes('--no-build')) build();
mkdir(SHOTS);

const world = loadWorld();
const net = createRoadNet(world.roads);
// מסלול כמו ה-GPS: הקצר ביותר על רשת הכבישים
function gpsPath(a, b) {
  const r = net.route(a, b, { cost: (e, L) => L });
  const pts = r && r.length ? r.map((p) => (Array.isArray(p) ? p : [p.x, p.z])) : [[a.x, a.z]];
  pts.push([b.x, b.z]);
  return pts;
}

const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond, info }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); return !!cond; };
const log = (...a) => console.log('   ', ...a);
const notes = [];
const timings = [];
let lastDone = 0;
let MYCAR = null; // הרכב של השחקן (לחזור אליו אחרי הליכה)

const { page, errors, close, loadS } = await openGame(`?test&rstill&keys&nosave&seed=${SEED}`, { w: 192, h: 108, headed: argv.includes('--headed') });
console.log(`העמוד עלה ב-${loadS.toFixed(0)} שנ' (seed=${SEED})`);
await installBot(page);
const ev = (fn, a) => page.evaluate(fn, a);
const step = (n) => ev((n) => { window.__TC3D.step(n); }, n);
const CODES = { use: 'KeyF', mission: 'KeyG', phone: 'KeyP', action: 'KeyE', map: 'KeyM', esc: 'Escape' };
const tap = async (a) => { await page.keyboard.down(CODES[a]); await page.keyboard.up(CODES[a]); };
const st = () => ev(() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
  const p = P.position(), vid = P.vehicle(), v = vid ? V.get(vid) : null, s = T.state();
  return { tick: s.tick, tod: s.tod, a: M.active(), avail: M.available(), p: { x: p.x, z: p.z, h: p.heading, kmh: p.kmh }, vid, vtype: v ? v.type : null, dmg: v ? v.damage : 0, money: T.api('economy').money(), retry: s.missions.retry, done: s.missions.done, ui: s.ui, unlocked: s.economy.unlocked, chapter: s.economy.chapter, flags: M.progress().flags, mchapter: M.progress().chapter };
});
let seq = await ev(() => (window.__TC3D.events(1)[0] || { seq: 0 }).seq);
const evlog = [];
async function pull() {
  const evs = await ev((s) => window.__TC3D.events(400).filter((e) => e.seq > s).map((e) => ({ seq: e.seq, type: e.type, p: e.payload })), seq);
  for (const e of evs) { seq = Math.max(seq, e.seq); evlog.push(e); }
  return evs;
}
const since = (s0, re) => evlog.filter((e) => e.seq > s0 && (!re || re.test(e.type)));
async function shot(name) {
  if (!SHOTS_ON) return;
  await page.setViewportSize({ width: 960, height: 540 });
  await ev(() => { window.__TC3D.render(); window.__TC3D.render(); });
  await page.screenshot({ path: path.join(SHOTS, name + '.png') });
  await page.setViewportSize({ width: 192, height: 108 });
}
const hudText = () => ev(() => (document.getElementById('hud') || document.body).innerText.replace(/\s+/g, ' '));
const choiceOpen = () => ev(() => { const c = document.querySelector('.choice'); return !!(c && (c.classList.contains('on') || getComputedStyle(c).display !== 'none') && c.innerText.trim()); });

// ---------- השחקן ----------
async function waitChange(maxTicks = 60 * 120, every = 30) {
  const k0 = await ev(() => window.__bot.key(window.__TC3D.api('missions').active()));
  let n = 0;
  while (n < maxTicks) {
    await step(every); n += every;
    const k = await ev(() => window.__bot.key(window.__TC3D.api('missions').active()));
    if (k !== k0) return n;
  }
  return n;
}
// הליכה אמיתית במקשים: כיוון יחסית למצלמה (render.camera) — W/S/A/D, Shift לריצה
async function walkTo(t, { run = true, max = 60 * 40, near = 1.4 } = {}) {
  const s = await st();
  if (s.vid) { await tap('use'); await step(100); }
  const r = await ev(async ([t, run, max, near]) => {
    const T = window.__TC3D, P = T.api('player'), R = T.api('render');
    const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
    const down = {};
    const set = async (c, v) => { if (!!down[c] !== !!v) { down[c] = !!v; await window.kbd(c, !!v); } };
    let n = 0, d0 = null, best = 1e9, stall = 0;
    for (; n < max; n += 4) {
      const p = P.position();
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      if (d0 == null) d0 = d;
      if (d < near) break;
      if (d < best - 0.3) { best = d; stall = 0; } else stall += 4;
      if (stall > 60 * 6) break;
      const cam = R.camera(), m = cam.matrixWorld.elements;
      const camYaw = Math.atan2(-m[8], m[10]);
      const rel = wrap(Math.atan2(t.x - p.x, -(t.z - p.z)) - camYaw);
      const f = Math.cos(rel), sd = Math.sin(rel);
      await set('KeyW', f > 0.38); await set('KeyS', f < -0.38); await set('KeyD', sd > 0.38); await set('KeyA', sd < -0.38);
      await set('ShiftLeft', run && d > 6);
      T.step(4);
    }
    for (const c of Object.keys(down)) await set(c, false);
    const p = P.position();
    return { ticks: n, d0, d: Math.hypot(t.x - p.x, t.z - p.z), x: p.x, z: p.z, mode: P.mode() };
  }, [t, run, max, near]);
  return r;
}
async function enterVehicle(vid) {
  const info = await ev((vid) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'); const v = V.get(vid); const p = P.position(); return v && { x: v.x, z: v.z, h: v.heading, d: Math.hypot(v.x - p.x, v.z - p.z), cur: P.vehicle() }; }, vid);
  if (!info) return false;
  if (info.cur === vid) return true;
  if (info.cur) { await tap('use'); await step(100); }
  // ליד הדלת השמאלית
  await walkTo({ x: info.x - Math.cos(info.h) * 2.2, z: info.z - Math.sin(info.h) * 2.2 }, { near: 1.8 });
  for (let k = 0; k < 3; k++) {
    await tap('use');
    await step(150);
    if ((await ev(() => window.__TC3D.api('player').vehicle())) === vid) return true;
  }
  notes.push('F ליד הרכב לא הכניס אליו — ' + vid);
  return false;
}
async function driveTo(t, o = {}) {
  const s = await st();
  const pts = gpsPath({ x: s.p.x, z: s.p.z }, t);
  return ev(([pts, o]) => window.__bot.drive(pts, o), [pts, o]);
}
// טלפון: P פותח, P סוגר
async function phoneCheck(id) {
  await tap('phone'); await step(20);
  const o = await ev(() => window.__TC3D.state().ui);
  await tap('phone'); await step(20);
  const c = await ev(() => window.__TC3D.state().ui);
  return ok(`${id}: הטלפון נפתח (P) ונסגר (P)`, o.phoneApp != null && c.phoneApp == null, `פתוח: ${o.phoneApp} · אחרי: ${c.phoneApp}`);
}

const MIS = JSON.parse(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), '../../data/story/missions_ch3.json'), 'utf8')).missions;
const DEF = Object.fromEntries(MIS.map((m) => [m.id, m]));
const lineIds = (g) => ((g && g.lines) || []).map((l) => l.id);

// ממתינים שהמשימה תיפתח; מחזיר שניות המתנה (זמן משחק)
async function waitAvail(id, max = 60 * 240) {
  let n = 0;
  for (;;) {
    const s = await st();
    if (s.avail.some((a) => a.id === id)) return n / 60;
    if (n >= max) return null;
    await step(60); n += 60;
  }
}

// ---------- שלב בשלב ----------
async function runSteps(id, ctx) {
  let guard = 0, last = '', same = 0;
  while (guard++ < 600) {
    const s = await st();
    if (!s.a || s.a.id !== id) return s;
    const a = s.a;
    const k = [a.stepId, a.phase, a.need, a.intro].join('|');
    if (k !== last) {
      log(`${((s.tick - ctx.t0) / 60).toFixed(0).padStart(4)} שנ׳ · ${a.stepId} ${a.type}${a.phase ? '/' + a.phase : ''}${a.need ? ' need=' + a.need : ''}${a.intro ? ' (פתיח)' : ''} — "${a.objective}"${a.target ? ` → ${Math.round(a.target.x)},${Math.round(a.target.z)} r${a.target.radius}` : ''}${a.timeLeft != null ? ` ⏱${a.timeLeft}` : ''}${s.ui.gps ? ` · GPS ${s.ui.gps.len} מ'${s.ui.gps.onRoads ? '' : ' (קו ישר!)'}` : a.target ? ' · בלי GPS!' : ''}`);
      if (a.target && !a.intro && !['chase'].includes(a.type)) {
        const g = s.ui.gps;
        const good = g && Math.hypot(g.x - a.target.x, g.z - a.target.z) < 3 && g.onRoads;
        ok(`${a.stepId}: GPS אל היעד, על הכבישים`, good, g ? `${g.x},${g.z} len ${g.len}` : 'אין GPS');
      }
      last = k; same = 0;
      ctx.stepT[a.stepId] = ctx.stepT[a.stepId] || s.tick;
      if (!a.intro && !ctx.shots[a.stepId]) {
        ctx.shots[a.stepId] = 1;
        await shot(`${a.stepId}_start`);
        // מה מסומן במפה (סמנים של ui + יעד המשימה + פריטים בתלת־ממד)
        const mk = await ev(() => window.__TC3D.api('ui').markers().map((m) => m.id + '@' + Math.round(m.x) + ',' + Math.round(m.z)));
        log(`      סמנים במפה: ${mk.join(' ') || '—'}`);
      }
    } else same++;
    if (same > (a.type === 'chase' ? 400 : 30)) { notes.push(`${id}: תקוע ב-${k}`); ok(`${id}: לא נתקע (${k})`, false); return s; }
    if (ctx.hook) { const r = await ctx.hook(s); if (r === 'continue') continue; if (r === 'stop') return s; }
    if (a.intro || a.type === 'talk') { await waitChange(60 * 90); continue; }
    if (a.need === 'foot' || a.need === 'exit') { await tap('use'); await step(100); continue; }
    if (a.need === 'vehicle' || a.need === 'role') {
      const car = a.needVid || ctx.car || MYCAR || (await ev((p) => window.__TC3D.api('vehicles').nearest(p.x, p.z, 80, (o) => o.driver !== 'ai'), s.p));
      if (car) { await enterVehicle(car); continue; }
    }
    if (a.target) {
      const tg = a.target;
      if (!s.vid) {
        const far = Math.hypot(tg.x - s.p.x, tg.z - s.p.z) > 120;
        if (far && (ctx.car || MYCAR)) { if (await enterVehicle(ctx.car || MYCAR)) continue; }
        const w = await walkTo({ x: tg.x, z: tg.z }, { near: Math.min(1.4, (tg.radius || 3) * 0.5) });
        log(`   הליכה: ${Math.round(w.d0)} מ' ב-${Math.round(w.ticks / 60)} שנ׳ (נשאר ${w.d.toFixed(1)} מ')`);
        if (w.d > Math.max(2, tg.radius || 2)) { notes.push(`${a.stepId}: ההליכה לא הגיעה (נשאר ${w.d.toFixed(1)} מ', ${Math.round(w.x)},${Math.round(w.z)})`); ok(`${a.stepId}: אפשר להגיע ברגל אל "${tg.label || ''}"`, false, `נשאר ${w.d.toFixed(1)} מ'`); }
        await waitChange(60 * 4);
        continue;
      }
      // ברכב, היעד דורש רגל (collect onFoot) — יוצאים כשמגיעים
      const r = await driveTo({ x: tg.x, z: tg.z }, { stopShort: Math.min(4, (tg.radius || 10) * 0.3), slowEnd: true, speed: ctx.speed || 19, N: 7 });
      log(`   נהיגה: ${r.s}/${r.total} מ' ב-${Math.round(r.ticks / 60)} שנ׳ משחק, שיא ${r.maxK} קמ"ש (${r.why}${r.unstuck ? ', חילוץ ×' + r.unstuck : ''}${r.revs ? ', רוורס ×' + r.revs : ''})`);
      if (r.unstuck) notes.push(`${a.stepId}: הרכב נתקע ${r.unstuck} פעמים (חילוץ) — ${JSON.stringify(r.trail.slice(-3))}`);
      if (r.why === 'end' || r.why === 'timeout') { await step(60); const s2 = await st(); if (s2.a && s2.a.stepId === a.stepId && !s2.a.need) { const dd = Math.hypot(tg.x - s2.p.x, tg.z - s2.p.z); if (dd > (tg.radius || 10)) { notes.push(`${a.stepId}: הנהג עצר ${Math.round(dd)} מ' מהיעד`); } } }
      continue;
    }
    await waitChange(60 * 30);
  }
  return st();
}

// ---------- משימה ----------
async function playMission(id, hooks = {}) {
  const def = DEF[id];
  await pull();
  const s0 = seq;
  let s = await st();
  const waited = await waitAvail(id);
  if (waited == null) { ok(`${id}: נפתחה`, false, 'לא נפתחה אחרי 4 דק׳'); return false; }
  s = await st();
  const sinceDone = (s.tick - lastDone) / 60, dl = def.start.delay || 0;
  ok(`${id}: נפתחה אחרי ההמתנה (delay ${dl} שנ׳)`, sinceDone >= dl - 1 && sinceDone <= dl + 15, `${Math.round(sinceDone)} שנ׳ מאז הסיום הקודם`);
  const av = s.avail.find((a) => a.id === id);
  await pull();
  log(`— ${id} "${def.name}": זמינה (${s.vid ? 'ברכב ' + s.vtype : 'ברגל'}, ${Math.round(s.p.x)},${Math.round(s.p.z)}${av.x != null ? ` · סמן ${Math.round(av.x)},${Math.round(av.z)}` : ' · שיחה — G לענות'})`);
  const unread0 = s.ui.unread;
  ok(`${id}: הודעה בטלפון ("לחץ G…")`, unread0 > 0 && evlog.some((e) => e.type === 'mission:available' && e.p.id === id), `unread ${unread0}`);
  if (av.x != null) {
    const mk = await ev((id) => window.__TC3D.api('ui').markers().find((m) => m.id === 'm:' + id), id);
    ok(`${id}: סמן התחלה במפה`, !!mk, mk ? `${Math.round(mk.x)},${Math.round(mk.z)} "${mk.label}"` : '');
    const d = Math.hypot(av.x - s.p.x, av.z - s.p.z);
    if (d > 20 && s.vid) { const r = await driveTo({ x: av.x, z: av.z }, { stopShort: 8, slowEnd: true }); log(`נסיעה לסמן: ${r.s} מ', ${Math.round(r.ticks / 60)} שנ׳ (${r.why})`); }
    await step(40);
    const s1 = await st();
    ok(`${id}: שלט "לחץ G" ליד הסמן`, /^לחץ G — /.test(s1.ui.objective || ''), `"${s1.ui.objective}" · ${Math.round(Math.hypot(av.x - s1.p.x, av.z - s1.p.z))} מ' מהסמן`);
    await shot(`${id}_start_marker`);
  }
  if (hooks.beforeG) await hooks.beforeG();
  s = await st();
  const t0 = s.tick, m0 = s.money;
  await pull();
  const sG = seq;
  await tap('mission');
  await step(5);
  s = await st();
  if (!ok(`${id}: G מתחיל/עונה`, s.a && s.a.id === id, s.a ? '' : JSON.stringify(s.ui.objective))) return false;
  if (def.intro && def.intro.kind === 'call') { await step(40); const u = await ev(() => window.__TC3D.state().ui); ok(`${id}: שיחה נכנסת על המסך (ui.call)`, !!u.call, String(u.call)); await shot(`${id}_call`); }
  const ctx = { t0, stepT: {}, shots: {}, car: s.vid, hook: hooks.hook, speed: hooks.speed };
  s = await runSteps(id, ctx);
  await pull();
  const evs = since(sG);
  const completed = evs.some((e) => e.type === 'mission:completed' && e.p.id === id);
  const failed = evs.filter((e) => e.type === 'mission:failed' && e.p.id === id).map((e) => e.p.code);
  const secs = Math.round((s.tick - t0) / 60);
  timings.push({ id, secs, failed });
  const banner = completed ? await hudText() : '';
  ok(`${id}: הושלמה (${fmt(secs)} משחק${failed.length ? ', כישלונות: ' + failed.join(',') : ''})`, completed, completed ? '' : JSON.stringify(s.a));
  if (!completed) return false;
  ok(`${id}: מסך ההצלחה ("המשימה הושלמה")`, /המשימה הושלמה/.test(banner), banner.slice(0, 80));
  await shot(`${id}_done`);
  const reward = (def.reward && def.reward.money) || 0;
  s = await st();
  ok(`${id}: כסף +₪${reward}`, s.money - m0 === reward, `${m0} → ${s.money}`);
  for (const u of (def.reward && def.reward.unlock) || []) ok(`${id}: נפתח ${u}`, s.unlocked.includes(u), s.unlocked.join(','));
  for (const d of def.done || []) if (d.do === 'unlock') ok(`${id}: נפתח ${d.what}`, s.unlocked.includes(d.what));
  for (const d of def.done || []) if (d.do === 'set_flag') ok(`${id}: דגל ${d.flag}=${d.value}`, s.flags[d.flag] === d.value, String(s.flags[d.flag]));
  // כל השורות של המשימה התנגנו (פתיח, שיחות, שלבים, done) — חוץ מ-failSay/onFar/onHalfTime שתלויים במהלך
  const all = [...lineIds(def.intro)];
  for (const st_ of def.steps) { if (st_.type === 'talk') all.push(...lineIds(st_)); if (st_.say) all.push(...lineIds(st_.say)); for (const a of st_.onDone || []) all.push(...lineIds(a)); }
  for (const a of def.done || []) all.push(...lineIds(a));
  lastDone = s.tick;
  await step(60 * 12); // הודעות ה-done (msg/radio) בזמן קריאה
  await phoneCheck(id);
  await pull();
  const played = new Set(since(sG, /^audio:voice-start$/).map((e) => e.p.lineId));
  const missing = all.filter((x) => !played.has(x));
  ok(`${id}: כל השורות התנגנו (${all.length})`, !missing.length, missing.length ? 'חסרות: ' + missing.join(',') : '');
  const tl = Object.entries(ctx.stepT).map(([k, t]) => `${k} ${Math.round((t - t0) / 60)}`).join(' · ');
  log(`   זמני שלבים (שנ׳ מהתחלה): ${tl}`);
  return true;
}

// ---------- להגיע לפרק 3 ----------
const order = ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'm10'];
try {
  await step(60);
  await ev((ids) => { const T = window.__TC3D, M = T.api('missions'); for (const id of ids) { M.start(id, { force: true }) && M.complete(); T.step(5); } }, order);
  // m11 ומעלה שלפני FROM — גם הן מסומנות כגמורות
  const pre = ['m11', 'm12', 'm13', 'm14', 'm15'].filter((x) => x < FROM);
  if (pre.length) await ev((ids) => { const T = window.__TC3D, M = T.api('missions'); for (const id of ids) { T.step(60 * 50); M.start(id, { force: true }) && M.complete(); T.step(5); } }, pre);
  // הטנדר הישן בתצפית (סוף m10) — או, עם --from, ליד המקום שבו נגמרת המשימה הקודמת
  const START = { m11: [3448, 548], m12: [1862, 1858], m13: [990, 1240], m14: [1330, 1800], m15: [3440, 676] }[FROM] || [3448, 548];
  const startPose = net.nearest(START[0], START[1], { maxDist: 200 });
  const car = await ev(([x, z, h, type]) => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles');
    if (P.vehicle()) { const old = P.vehicle(); P.exit(); T.step(60); V.despawn(old); }
    const vid = V.spawn(type, { x, z, heading: h });
    T.step(2); P.teleport(x - 3, z, 0); T.step(5); P.enter(vid); T.step(90);
    return P.vehicle();
  }, [startPose.x, startPose.z, startPose.heading, CAR]);
  const s = await st();
  MYCAR = car;
  lastDone = s.tick;
  ok(`פרק 3: ברכב (${CAR}) ב-${Math.round(s.p.x)},${Math.round(s.p.z)}`, s.vid === car && s.vtype, s.vtype);
  log(`כסף בתחילת הפרק: ₪${s.money} · פתוחים: ${s.unlocked.join(',')}`);
  await shot('00_ch3_start');

  const all = ['m11', 'm12', 'm13', 'm14', 'm15'].filter((x) => x >= FROM && x <= UPTO);
  for (const id of all) {
    let r = false;
    if (id === 'm11') r = await playM11();
    else if (id === 'm13') r = await playMission('m13', { speed: 22, hook: m13Hook() });
    else if (id === 'm14') r = await playMission('m14', { hook: m14Hook() });
    else r = await playMission(id);
    if (!r) {
      // לא נתקעים: כופים כדי להמשיך לבדוק את השאר
      notes.push(`${id}: לא הושלמה בנהיגה — הושלמה בכוח כדי להמשיך`);
      await ev((id) => { const M = window.__TC3D.api('missions'); if (M.active()) M.complete(); else { M.start(id, { force: true }); M.complete(); } }, id);
      await step(30);
    }
    if (id === 'm11') { await pull(); ok('m11: באנר "פרק 3" (story:chapter 3)', evlog.some((e) => e.type === 'story:chapter' && e.p.chapter === 3)); }
    if (id === 'm15') await endOfChapter();
  }
} catch (e) {
  console.error(e);
  ok('בלי חריגה בתסריט', false, e.message);
}

// ---------- m11: מתמהמהים → נגמר הזמן → נסה שוב → נוסעים ----------
async function playM11() {
  let attempt = 0, retried = false;
  const hook = async (s) => {
    const a = s.a;
    if (a.stepId !== 'm11.s1' || a.intro) return null;
    attempt++;
    if (attempt === 1) {
      // ניסיון 1: השחקן מתמהמה (קורא את הטלפון) עד שנגמר הזמן
      log('   ניסיון 1: מחכים בלי לנסוע — נגמר הזמן?');
      let half = false;
      for (let n = 0; n < 60 * 200; n += 60) {
        await step(60);
        await pull();
        if (!half && evlog.some((e) => e.type === 'audio:voice-start' && e.p.lineId === 'm11.03')) { half = true; log(`   חצי הזמן: ריבי (m11.03) אחרי ${Math.round(n / 60)} שנ׳`); }
        const s2 = await st();
        if (!s2.a) break;
      }
      await pull();
      const f = evlog.filter((e) => e.type === 'mission:failed' && e.p.id === 'm11').pop();
      ok('m11: נגמר הזמן → כישלון "נגמר הזמן"', f && f.p.code === 'time', f ? f.p.reason : 'לא נכשלה');
      ok('m11: הודעת חצי הזמן (m11.03) התנגנה', half);
      await step(30);
      const s3 = await st();
      ok('m11: "נסה שוב" מוצע (retry + חלון בחירה)', s3.retry === 'm11' && (await choiceOpen()), `retry=${s3.retry}`);
      await shot('m11_fail_retry');
      const before = s3.p;
      await tap('mission');
      await step(30);
      const s4 = await st();
      retried = !!(s4.a && s4.a.id === 'm11');
      ok('m11: G → נסה שוב (המשימה חזרה, הטיימר מאופס)', retried && s4.a.timeLeft > 170, s4.a ? `⏱${s4.a.timeLeft} · מ-${Math.round(before.x)},${Math.round(before.z)} אל ${Math.round(s4.p.x)},${Math.round(s4.p.z)}` : '');
      return 'continue';
    }
    if (attempt === 2) {
      // ניסיון 2: נוסעים מהתצפית (נקודת הביקורת) — האם 180 שנ' מספיקות?
      const t0 = s.tick, tl = a.timeLeft;
      const r = await driveTo({ x: a.target.x, z: a.target.z }, { stopShort: 4, slowEnd: true, speed: 24 });
      await step(30);
      const s2 = await st();
      await pull();
      const failed = evlog.filter((e) => e.type === 'mission:failed' && e.p.id === 'm11' && e.seq > 0).length > 1;
      const used = Math.round((s2.tick - t0) / 60);
      log(`   ניסיון 2 (מהתצפית): ${r.s}/${r.total} מ' ב-${used} שנ׳ (היו ${tl}), שיא ${r.maxK} קמ"ש, ${r.why}`);
      ok(`m11: הטיימר (180 שנ') הוגן מהתצפית — סוף m10 (${r.total} מ')`, !failed && s2.a && s2.a.stepId !== 'm11.s1', failed ? `נגמר הזמן אחרי ${r.s} מ' מתוך ${r.total} — צריך ממוצע ${Math.round((r.total / 180) * 3.6)} קמ"ש` : `נשארו ${tl - used} שנ׳`);
      if (failed) {
        // השחקן מוותר על "נסה שוב", נוסע לעיר ועונה שוב (G) קרוב לארכיון
        await step(60 * 22);
        const near = net.nearest(a.target.x - 260, a.target.z + 120, { maxDist: 150 });
        const r2 = await driveTo({ x: near.x, z: near.z }, { stopShort: 6, slowEnd: true, speed: 20, ignoreStep: true });
        log(`   נוסעים קרוב לארכיון: ${r2.s} מ' (${r2.why})`);
        await step(60 * 3);
        await tap('mission'); await step(10);
        const s5 = await st();
        ok('m11: אחרי "לא עכשיו" — G עונה שוב (מתחילים מחדש)', s5.a && s5.a.id === 'm11', JSON.stringify(s5.retry));
      }
      return 'continue';
    }
    return null;
  };
  return playMission('m11', { hook });
}

// ---------- m13: מרדף ----------
function m13Hook() {
  let started = null;
  return async (s) => {
    const a = s.a;
    if (a.type !== 'chase' || a.intro) return null;
    if (!started) started = { t: s.tick };
    // רודפים: כל 2 שנ' מסלול חדש אל הרכב האפור; מודדים מרחק, טלפורטים של המטרה, תקיעות
    const res = { samples: [], jumps: [], stuckT: 0, minD: 1e9, maxD: 0 };
    let shotDone = false, mapDone = false;
    for (let k = 0; k < 120; k++) {
      const sx = await st();
      if (!sx.a || sx.a.stepId !== 'm13.s1') break;
      const tg = sx.a.target;
      if (!tg) { await step(30); continue; }
      const d = Math.hypot(tg.x - sx.p.x, tg.z - sx.p.z);
      res.minD = Math.min(res.minD, d); res.maxD = Math.max(res.maxD, d);
      res.samples.push([Math.round((sx.tick - started.t) / 60), Math.round(tg.x), Math.round(tg.z), Math.round(d), Math.round(sx.p.kmh)]);
      if (SHOTS_ON && !shotDone && k === 6) { shotDone = true; await shot('m13_chase_alley'); }
      if (SHOTS_ON && !mapDone && k === 10) { mapDone = true; await tap('map'); await step(10); await shot('m13_chase_map'); await tap('map'); await step(10); }
      const pts = gpsPath({ x: sx.p.x, z: sx.p.z }, tg);
      // נוסעים 2 שנ' לאורך המסלול, וכל צעד בודקים אם המטרה קפצה
      const r = await ev(async ([pts]) => {
        const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
        const a = M.active();
        const before = a && a.target, t0 = T.state().tick;
        const out = await window.__bot.drive(pts, { speed: 26, race: true, max: 120, ignoreStep: false, N: 5, watchTarget: true });
        const after = M.active() && M.active().target;
        return { out: { why: out.why, jumps: out.jumps, still: out.still, revs: out.revs, unstuck: out.unstuck }, before, after, dt: (T.state().tick - t0) / 60 };
      }, [pts]);
      // המטרה קפצה יותר מ-8 מ' בחמישה צעדים — טלפורט (driver.js: חילוץ כשהיא תקועה 3 שנ' והשחקן רחוק מ-30 מ')
      for (const [j, dp, x, z] of r.out.jumps) res.jumps.push({ t: res.samples.length ? res.samples[res.samples.length - 1][0] : 0, jump: j, dPlayer: dp, at: [x, z] });
      res.stuckT += r.out.still / 60;
      res.botRevs = (res.botRevs || 0) + (r.out.revs || 0);
      res.botUnstuck = (res.botUnstuck || 0) + (r.out.unstuck || 0);
      if (r.out.why === 'step') break;
    }
    const sEnd = await st();
    const secs = Math.round((sEnd.tick - started.t) / 60);
    await pull();
    const lost = evlog.filter((e) => e.type === 'mission:failed' && e.p.id === 'm13').length;
    log(`   מרדף: ${secs} שנ׳, מרחק מינ' ${Math.round(res.minD)} / מקס' ${Math.round(res.maxD)} מ', קפיצות מטרה ${res.jumps.length}, המטרה עמדה ${res.stuckT.toFixed(1)} שנ׳, הבוט נתקע: רוורס ×${res.botRevs || 0} חילוץ ×${res.botUnstuck || 0}${lost ? ', אבד ' + lost : ''}`);
    log(`   מסלול המטרה: ${res.samples.filter((q, i) => i % 3 === 0).map((q) => q.slice(1, 4).join(',')).join(' ')}`);
    fs.writeFileSync(path.join(SHOTS, `m13_trail_seed${SEED}.json`), JSON.stringify(res));
    if (sEnd.a && sEnd.a.stepId !== 'm13.s1') ok(`m13: עצרנו את הרכב האפור (${secs} שנ׳ מרדף)`, true);
    ok('m13: הרכב האפור לא "מטלפרט" כשהוא קרוב (<80 מ\')', !res.jumps.some((j) => j.dPlayer < 80), JSON.stringify(res.jumps));
    if (!sEnd.a && sEnd.retry === 'm13') {
      log('   אבד — G לנסות שוב');
      await tap('mission'); await step(30);
    }
    started = null;
    return 'continue';
  };
}

// ---------- m14: הקפיצה ----------
function m14Hook() {
  let tries = 0;
  return async (s) => {
    const a = s.a;
    if (a.type !== 'stunt' || a.intro) return null;
    const tg = a.target; // הרמפה, heading
    tries++;
    const h = tg.heading, fx = Math.sin(h), fz = -Math.cos(h);
    // הגישה: מראש הדרך (3374,574) במורד, הסיבוב החד (3284,668), ובעלייה ישר אל הרמפה
    const ROAD_IN = [[3266, 617], [3263, 628], [3263, 640], [3267, 652], [3274, 661], [3284, 668], [3295, 671], [3307, 671]];
    const RUN = [[3307, 671], [3319, 670], [3331, 669], [3343, 668.4], [3355, 668.4], [3367, 668.5], [3379, 668.5], [tg.x, tg.z], [tg.x + fx * 40, tg.z + fz * 40], [tg.x + fx * 80, tg.z + fz * 80]];
    await pull();
    const sJ = seq;
    // אל נקודת ההתחלה של התנופה (ראש הדרך) לפי ה-GPS
    const r0 = await driveTo({ x: 3330, z: 582 }, { stopShort: 6, slowEnd: true, ignoreStep: true });
    const r1 = await ev(([pts]) => window.__bot.drive(pts, { speed: 12, race: true, ignoreStep: true, max: 60 * 40 }), [[[3330, 582], [3317, 589], [3306, 593], [3294, 597], [3283, 600], [3273, 607], ...ROAD_IN]]);
    const slow = tries === 1;
    const r = await ev(async ([pts, slow]) => {
      const out = await window.__bot.drive(pts, { speed: slow ? 26 : 60, race: true, boost: !slow, rec: true, ignoreStep: true, max: 60 * 25, noUnstuck: true });
      // בלימה עד עצירה
      const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles');
      await window.__bot.set('down', true);
      for (let k = 0; k < 60 * 8; k += 5) { const v = V.get(P.vehicle()); if (!v || Math.abs(v.speed) < 1) break; T.step(5); }
      await window.__bot.off();
      const v = V.get(P.vehicle());
      out.stopAt = v ? [Math.round(v.x), Math.round(v.z), Math.round(v.y)] : null;
      return out;
    }, [RUN, slow]);
    const near = r.speeds.filter(([x, z]) => Math.hypot(x - tg.x, z - tg.z) < 8);
    const kmh = near.length ? Math.max(...near.map((q) => q[2])) : null;
    await step(90);
    await pull();
    const sx = await st();
    const heard = since(sJ, /^audio:voice-start$/).map((e) => e.p.lineId);
    const toasts = sx.ui.toastsShown;
    log(`   ניסיון ${tries}${slow ? ' (איטי בכוונה)' : ''}: ${kmh ?? '—'} קמ"ש ברמפה (שיא ${r.maxK}, עצר ב-${r.stopAt}) → ${sx.a ? sx.a.stepId + ' "' + sx.a.objective + '"' : 'אין'} · שורות: ${heard.join(',') || '—'}`);
    if (!slow) log(`   פרופיל: ${r.speeds.filter((q, i) => i % 4 === 0).map((q) => q.join(',')).join(' ')}`);
    if (slow) {
      ok('m14: קפיצה איטית לא מצליחה', sx.a && sx.a.stepId === 'm14.s2');
      ok('m14: אחרי קפיצה איטית — השחקן שומע/רואה שזה לא הספיק (m14.06 / "מהר יותר")', heard.includes('m14.06') || /מהר יותר/.test(await hudText()), `שורות: ${heard.join(',') || 'אין'}`);
      await shot('m14_slow_after');
    } else if (sx.a && sx.a.stepId !== 'm14.s2') {
      ok(`m14: הקפיצה הצליחה (${kmh} קמ"ש, ניסיון ${tries})`, true);
    } else if (tries >= 3) {
      ok(`m14: אפשר להגיע ל-120 קמ"ש ברמפה (${CAR})`, false, `שיא ברמפה ${kmh ?? '—'} קמ"ש אחרי ${tries - 1} ניסיונות מלאים`);
      notes.push('m14.s2: הקפיצה לא הצליחה — דילגנו על השלב (trigger force) כדי לבדוק את הרמז');
      await ev(() => window.__TC3D.api('missions').trigger('force'));
      await step(10);
    }
    return 'continue';
  };
}

async function endOfChapter() {
  const s = await st();
  ok('סוף פרק 3: chapter_done = 3', s.flags.chapter_done === 3, String(s.flags.chapter_done));
  ok('סוף פרק 3: clues_decoded', s.flags.clues_decoded === true);
  ok('סוף פרק 3: economy.chapter = 4', s.chapter === 4, String(s.chapter));
  await pull();
  const radio = evlog.filter((e) => e.type === 'audio:voice-start' && /^m15\.1[12]$/.test(e.p.lineId || ''));
  ok('m15: הרדיו של מרדכי (m15.11, m15.12)', radio.length >= 2, radio.map((e) => e.p.lineId).join(','));
  const w = await waitAvail('m16', 60 * 120);
  ok('אחרי פרק 3: m16 נפתחת', w != null, w != null ? `אחרי ${Math.round(w)} שנ׳` : '');
}

const se = await ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; '))).catch((e) => ["הדף נסגר: " + e.message.slice(0, 80)]);
ok('אין שגיאות מערכת', !se.length, se.join(' | ').slice(0, 400));
const cerr = errors.filter((e) => !/GL Driver|GPU stall/.test(e));
ok('אין שגיאות בקונסול', !cerr.length, cerr.slice(0, 3).join(' | '));
console.log('\nזמני משחק:', timings.map((t) => `${t.id} ${fmt(t.secs)}${t.failed.length ? ' (' + t.failed.join(',') + ')' : ''}`).join(' · '), `· סה"כ ${fmt(timings.reduce((a, t) => a + t.secs, 0))}`);
if (notes.length) console.log('הערות:\n  ' + notes.join('\n  '));
await close();
const bad = results.filter((r) => !r.pass);
console.log(bad.length ? `\n${bad.length} נכשלו מתוך ${results.length}` : `\nהכול עבר (${results.length})`);
process.exit(bad.length ? 1 : 0);
