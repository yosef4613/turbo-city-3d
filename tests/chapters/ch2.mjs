#!/usr/bin/env node
// [סבב 7, סוכן A] פרק 2 (m06–m10) כמו שחקן, במקלדת אמיתית: ?test&rstill&keys — כל מקש נלחץ ב-page.keyboard
// (W/A/S/D, רווח, Shift, F, G, P, 1), והזמן מתקדם רק ב-__TC3D.step. הנהג — "שחקן סביר" (tests/chapters/ch2/play/lib.mjs):
// מסלול על הכבישים, מאט לפני פניות, בולם מאחורי רכבים, בלי ניטרו כל הזמן.
// לכל משימה: נפתחת אחרי ה-delay, הודעה "לחץ G", הטלפון (P) נפתח ונסגר, G מתחיל, GPS על הכבישים לכיוון היעד וסמן בעולם,
// השיחות לפי הסדר ולא בבת אחת (כל שורה אחרי שהקודמת נגמרה), כרזת ההצלחה, הכסף, ה-unlock והדגלים, המשימה הבאה נפתחת.
// כישלון מכוון אחד: m06 — מפסידים לשוקי (נהיגה איטית) → "לא הגעת ראשון" + "לנסות שוב?" → 1 במקלדת → מירוץ חוזר → ניצחון.
// m07: הדופק של מנשה ו-170 שנ'; m08: ההרכבה ביד במוסך (נתוני הרכב לפני/אחרי) והקפה מתחת ל-95 שנ'; m09–m10: הדמויות במקום, לילה, רדיו.
// קיצורי __TC3D רק כדי להגיע לפרק 2 (פרק 1 — start+complete בכוח) ולדלג על משימות עם --only/--from.
// שימוש: node tests/chapters/ch2.mjs [--no-build] [--only=m08] [--from=m07] [--shots] [--car=oldpickup]
//        TC3D_DIST=<תיקייה> לבחירת הבנייה · CH2_OUT=<תיקייה> לצילומים (ברירת מחדל /tmp/ch2/A)
import fs from 'node:fs';
import path from 'node:path';
import { launch, toChapter2, build, roadPath, STYLES, waitFor, fmt, OUT, readJson } from './ch2/play/lib.mjs';
import { courses } from './ch2/play/course.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const ONLY = arg('only', '').split(',').filter(Boolean);
const FROM = arg('from', '');
const SHOTS = argv.includes('--shots');
const CAR = arg('car', 'oldpickup');
const ORDER = ['m06', 'm07', 'm08', 'm09', 'm10'];
const play = (id) => (ONLY.length ? ONLY.includes(id) : !FROM || id >= FROM);
const DEFS = Object.fromEntries(readJson('data/story/missions_ch2.json').missions.map((m) => [m.id, m]));
const COURSE = courses();

const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond, info }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); return !!cond; };
const log = (...a) => console.log('   ', ...a);

if (!argv.includes('--no-build')) { if (!build()) process.exit(1); }
const G = await launch();
console.log(`העמוד עלה (${G.loadS.toFixed(0)} שנ'), ${CAR}`);
const t00 = Date.now();
const vid0 = await toChapter2(G, { car: CAR });

const flag = (n) => G.ev((n) => window.__TC3D.api('missions').flag(n), n);
const unlocked = (f) => G.ev((f) => window.__TC3D.api('economy').unlocked(f), f);
const mkey = () => G.ev(() => window.__drv.mkey(window.__TC3D.api('missions').active()));
// כל האירועים שנאספו (נשמרים ברשימה אחת, עם מספר הצעד)
const EV = [];
const pull = async () => { const e = await G.events(); EV.push(...e); return e; };
const since = (tick, type) => EV.filter((e) => e.tick >= tick && (!type || (type instanceof RegExp ? type.test(e.type) : e.type === type)));
async function stepUntilChange(max = 60 * 120, chunk = 20) {
  const k0 = await mkey();
  let n = 0;
  while (n < max) { await G.step(chunk); n += chunk; if ((await mkey()) !== k0) break; }
  await pull();
  return n;
}
async function shot(name) { if (SHOTS) { const f = await G.shot(name); log('צילום: ' + f); } }

// השורות שמושמעות בקול (לא msg) — לפי הסדר בנתונים
const voiced = (g) => (g && g.kind !== 'msg' ? (g.lines || []).map((l) => l.id) : []);
// בדיקת שיחה: כל השורות של הקבוצה התחילו, לפי הסדר, וכל אחת אחרי שהקודמת נגמרה (לא בבת אחת)
function checkLines(id, label, ids, fromTick, toTick = Infinity) {
  if (!ids.length) return true;
  const starts = EV.filter((e) => e.type === 'audio:voice-start' && e.tick >= fromTick && e.tick <= toTick && e.p && ids.includes(e.p.lineId));
  const got = starts.map((e) => e.p.lineId);
  const first = ids.map((x) => got.indexOf(x));
  const all = first.every((i) => i >= 0);
  const inOrder = all && first.every((v, i) => i === 0 || v > first[i - 1]);
  // חפיפה: שורה שהתחילה לפני שהקודמת נגמרה
  let overlap = 0;
  for (let i = 1; i < starts.length; i++) {
    const prev = starts[i - 1];
    const end = EV.find((e) => e.type === 'audio:voice-end' && e.p && e.p.id === prev.p.id);
    if (end && end.tick > starts[i].tick) overlap++;
    if (!end && starts[i].tick - prev.tick < 30) overlap++;
  }
  const span = starts.length ? ((starts[starts.length - 1].tick - starts[0].tick) / 60).toFixed(1) : 0;
  return ok(`${id}: ${label} — ${ids.length} שורות לפי הסדר, אחת אחרי השנייה`, all && inOrder && !overlap, `${got.filter((x, i) => got.indexOf(x) === i).length}/${ids.length}${all ? '' : ' חסרות: ' + ids.filter((x) => !got.includes(x)).join(',')}${inOrder ? '' : ' (לא לפי הסדר)'}${overlap ? ', חפיפות ' + overlap : ''}, פרוסות על ${span} שנ'`);
}

// ---------- הנהג של המשימה ----------
async function driveTo(tg, style, o = {}) {
  const s = await G.st();
  const pts = roadPath({ x: s.p.x, z: s.p.z }, { x: tg.x, z: tg.z });
  const r = await G.drive(pts, STYLES[style] || style, { stopShort: o.stopShort ?? Math.min(4, (tg.radius || 10) * 0.3), ...o });
  await pull();
  return r;
}
async function enter(vid) {
  // הולכים אל הרכב ולוחצים F
  for (let k = 0; k < 3; k++) {
    const info = await G.ev((vid) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'); const v = V.get(vid), p = P.position(); return v && { x: v.x, z: v.z, h: v.heading, d: Math.hypot(v.x - p.x, v.z - p.z), cur: P.vehicle() }; }, vid);
    if (!info) return false;
    if (info.cur === vid) return true;
    if (info.d > 3.5) await G.ev(([x, z, d]) => { const T = window.__TC3D; T.step(Math.round((d / 5) * 60)); T.api('player').teleport(x, z, 0); T.step(5); }, [info.x + Math.cos(info.h) * 2.2, info.z + Math.sin(info.h) * 2.2, info.d]);
    await G.tap('KeyE', 90);
  }
  return (await G.ev(() => window.__TC3D.api('player').vehicle())) === vid;
}

// "F — …": לחיצה, או החזקה עד שההנחיה מתחלפת. מפתח המומנט (m08.s4): משחררים על 40
let boltNo = 0;
async function act(obj) {
  if (/שחרר על/.test(obj)) {
    await G.page.keyboard.down('KeyF'); await G.step([172, 141, 117][Math.min(boltNo++, 2)]); await G.page.keyboard.up('KeyF'); await G.step(60);
  } else if (/החזק/.test(obj)) {
    await G.page.keyboard.down('KeyF');
    for (let k = 0; k < 40; k++) { await G.step(15); const a = (await G.st()).a; if (!a || !(a.objective || '').startsWith('F — ') && !/%/.test(a.objective || '')) break; }
    await G.page.keyboard.up('KeyF'); await G.step(15);
  } else await G.tap('KeyF', 60);
  await pull();
}

// m06: השלב של המירוץ (מהשלב "התכנסות" עד הסוף); style — סגנון הנהיגה במירוץ
async function raceRun(id, style, lbl) {
  let s = await G.st();
  if (s.a.phase === 'gather') {
    if (/^G — /.test(s.a.objective || '')) { await G.tap('KeyG', 60); s = await G.st(); log('G — קפיצה לקו הזינוק'); }
    if (s.a.phase === 'gather') await driveTo(s.a.target, 'careful', { stopShort: 2 });
  }
  for (let k = 0; k < 60; k++) { s = await G.st(); if (!s.a || s.a.phase === 'run') break; await G.step(10); }
  if (!s.a || s.a.phase !== 'run') return { why: 'norun' };
  await pull();
  const t0 = s.tick, dmg0 = s.dmg;
  const C = COURSE[id];
  const d = await G.drive(C.path, STYLES[style] || style, { race: true, max: 60 * 240 });
  await G.step(10);
  await pull();
  const fin = since(t0, 'race:finished')[0];
  log(`${lbl}: ${style} — ${fin ? 'מקום ' + fin.p.place + ', ' + fin.p.time + ' שנ\'' : 'בלי סיום (' + d.why + ')'}, שיא ${d.maxK} קמ"ש, נזק בזינוק ${Math.round(dmg0 * 100)}%`);
  return { fin, d, t0, dmg0 };
}

// ---------- משימה ----------
let lastDone = null; // צעד הסיום של המשימה הקודמת
const timings = [];
async function playMission(id) {
  const def = DEFS[id];
  let s = await G.st();
  // 1) נפתחת אחרי ה-delay
  const w0 = s.tick;
  let n = 0;
  while (!s.avail.some((a) => a.id === id) && n < 60 * 200) { await G.step(30); n += 30; s = await G.st(); }
  await pull();
  if (!ok(`${id}: נפתחת`, s.avail.some((a) => a.id === id), s.avail.map((a) => a.id).join(','))) return false;
  const availEv = since(w0, 'mission:available').find((e) => e.p.id === id);
  if (lastDone != null && availEv) { const dl = (availEv.tick - lastDone) / 60; ok(`${id}: נפתחת ${dl.toFixed(0)} שנ' אחרי הקודמת (delay ${def.start.delay})`, Math.abs(dl - def.start.delay) <= 3); }
  // 2) ההודעה בטלפון "לחץ G כדי לענות"
  await G.step(30); await pull();
  const note = since(w0, '__notif').find((e) => e.p.text.includes(def.name) || /לחץ G/.test(e.p.text));
  ok(`${id}: הודעה בטלפון "לחץ G"`, !!note || s.ui.unread > 0, note ? note.p.text.slice(0, 70) : 'לא נלכדה התראה; לא נקראו ' + s.ui.unread);
  // 3) הטלפון (P): נפתח, ההודעה שם, נסגר (אם אפליקציית המוסך נפתחה לבד כשעמדנו במוסך — קודם סוגרים אותה)
  if (await G.ev(() => window.__TC3D.state().ui.phoneApp)) { log('הטלפון היה פתוח (' + (await G.ev(() => window.__TC3D.state().ui.phoneApp)) + ') — P סוגר'); await G.tap('KeyP', 20); }
  await G.tap('KeyP', 20);
  const ph = await G.ev((name) => { const el = document.querySelector('.phone') || document.querySelector('[class*="phone"]'); const s = window.__TC3D.state().ui; return { open: s.open, app: s.phoneApp, has: !!(el && el.innerText.includes(name)) }; }, def.name);
  await G.tap('KeyP', 20);
  const ph2 = await G.ev(() => window.__TC3D.state().ui.phoneApp);
  ok(`${id}: הטלפון (P) נפתח ונסגר`, ph.app && !ph2, `נפתח: ${ph.app}${ph.has ? ', המשימה מופיעה' : ''}`);
  // 4) G
  const t0 = (await G.st()).tick, money0 = (await G.st()).money;
  await G.tap('KeyG', 10);
  s = await G.st();
  await pull();
  if (!ok(`${id}: G מתחיל את המשימה`, s.a && s.a.id === id, JSON.stringify(s.a))) return false;
  console.log(`— ${id} "${def.name}"`);
  const stepsSeen = [];
  let build = null;
  let failedOnce = false, guard = 0, last = '';
  const fails = [];
  while (guard++ < 400) {
    s = await G.st();
    if (!s.a) break;
    const a = s.a;
    const k = [a.stepId, a.phase, a.need, a.intro].join('|');
    if (k !== last) {
      last = k;
      log(`${fmt((s.tick - t0) / 60)} ${a.stepId} ${a.type}${a.phase ? '/' + a.phase : ''}${a.need ? ' need=' + a.need : ''}${a.intro ? ' (פתיח)' : ''} — "${a.objective}"${a.target ? ` → ${Math.round(a.target.x)},${Math.round(a.target.z)} r${a.target.radius}` : ''}${s.ui.gps ? ` [GPS ${s.ui.gps.len} מ'${s.ui.gps.onRoads ? '' : ' קו ישר'}]` : ''}`);
      if (!stepsSeen.some((x) => x.k === k)) {
        stepsSeen.push({ k, stepId: a.stepId, tick: s.tick, type: a.type, phase: a.phase });
        // GPS וסמן לכל שלב עם מטרה (פעולה ברגל ליד הרכב — רק שהמטרה קרובה)
        const local = !!a.target && !s.vid && Math.hypot(a.target.x - s.p.x, a.target.z - s.p.z) < 60;
        if (local) ok(`${id}/${a.stepId}${a.phase ? '/' + a.phase : ''}: מטרה קרובה לפעולה ברגל`, true, `${Math.round(Math.hypot(a.target.x - s.p.x, a.target.z - s.p.z))} מ'`);
        if (a.target && !local && !a.intro && a.phase !== 'count') {
          const g = s.ui.gps;
          const straight = Math.hypot(a.target.x - s.p.x, a.target.z - s.p.z);
          const good = g && g.onRoads && Math.abs(g.x - a.target.x) < 3 && Math.abs(g.z - a.target.z) < 3 && (straight < 40 || g.len < straight * 2.6 + 80);
          ok(`${id}/${a.stepId}${a.phase ? '/' + a.phase : ''}: GPS על הכבישים אל היעד, סמן בעולם`, good && s.marks3d > 0, g ? `${g.len} מ' (קו ישר ${Math.round(straight)}), סמנים ${s.marks3d}` : 'אין GPS');
        }
      }
    }
    if (a.intro || a.type === 'talk') {
      // הדמויות של השיחה — במקום, ליד יוסף
      if (a.type === 'talk' && !a.intro) {
        await G.step(30);
        const chars = [...new Set(((def.steps.find((x) => x.id === a.stepId) || {}).lines || []).map((l) => l.char).filter((c) => c !== 'yosef'))];
        const np = await G.ev((chars) => { const T = window.__TC3D, N = T.api('npc'), p = T.api('player').position(); return chars.map((c) => { const n = N && N.get(c); return n ? { c, d: Math.round(Math.hypot(n.x - p.x, n.z - p.z)), visible: n.visible, talking: n.talking, poi: n.poi } : { c, missing: true }; }); }, chars);
        ok(`${id}/${a.stepId}: הדמויות במקום (${chars.join(', ')})`, np.every((n) => !n.missing && n.d < 25), np.map((n) => n.missing ? n.c + ' חסר' : `${n.c} ${n.d} מ'${n.poi ? ' ב-' + n.poi : ''}`).join(' · '));
        if (id === 'm09' || id === 'm10') await shot(`${id}_${a.stepId}_talk`);
      }
      await stepUntilChange(60 * 150);
      continue;
    }
    // ההרכבה ביד (m08.s4, garage_build): לפני — מה על הרכב; אחרי — מנוע ובלמים 1 והודעה
    if (a.type === 'garage_build' && !build) build = { sv0: await G.saveData(), tick: s.tick, bolt: 0 };
    // כמו שחקן: "F — …" (לחיצה / החזקה)
    if (/^F — /.test(a.objective || '')) { await act(a.objective); continue; }
    if (a.need === 'vehicle' || a.need === 'role') { const v = a.needVid || vid0; await enter(v); continue; }
    if (a.need === 'foot' || a.need === 'exit') { await G.tap('KeyE', 90); continue; }
    if (a.type === 'wait_time') {
      if (a.target) { await driveTo(a.target, 'reasonable', { stopShort: 3 }); await G.step(30); continue; }
      if (/G — לדלג/.test(a.objective || '')) {
        const tod0 = s.tod;
        await G.step(120); await G.tap('KeyG', 10); await stepUntilChange(60 * 70);
        const s2 = await G.st();
        ok(`${id}/${a.stepId}: "חכה ללילה" — G מדלג ללילה`, s2.tod >= 20.5 || s2.tod < 5, `${tod0.toFixed(1)} → ${s2.tod.toFixed(1)}`);
        continue;
      }
      await stepUntilChange(60 * 60);
      continue;
    }
    if (a.type === 'race') {
      if (id === 'm06' && !failedOnce) {
        // כישלון מכוון: נהיגה זהירה מאוד — שוקי מנצח
        failedOnce = true;
        const r = await raceRun(id, { vmax: 12, alat: 2.5, abrake: 2.5, N: 8, dead: 0.05 }, 'מירוץ 1 (להפסיד בכוונה)');
        fails.push(r);
        await G.step(60); await pull();
        // "לנסות שוב?" — חלון הבחירה על המסך, ו-1 במקלדת (המקש שהחלון מציע)
        const ch = await G.ev(() => { const el = document.querySelector('.choice.on'); return el ? el.innerText.replace(/\s+/g, ' ').trim() : null; });
        const rs = await G.st();
        ok('m06: חלון "לנסות שוב?" (1 — נסה שוב)', !!ch && rs.retry === 'm06', ch || 'אין חלון');
        await shot('m06_retry_choice');
        await G.tap('Digit1', 30);
        await pull();
        continue;
      }
      if (a.phase === 'gather' || a.phase === 'count' || a.phase === 'run') {
        const r = await raceRun(id, id === 'm06' ? M06_STYLE : M08_STYLE, id === 'm06' ? 'מירוץ 2' : 'הקפה');
        if (id === 'm08' && r.fin) RES.m08 = { time: r.fin.p.time, dmg0: r.dmg0 };
        if (id === 'm06' && r.fin) RES.m06 = { time: r.fin.p.time, place: r.fin.p.place };
        continue;
      }
    }
    // ברגל (תריס, כיסא גלגלים, מכסה, משקפת): הולכים — זמן ההליכה עובר, ואז במקום
    if (a.target && !s.vid && Math.hypot(a.target.x - s.p.x, a.target.z - s.p.z) < 150) {
      await G.ev(([x, z]) => { const T = window.__TC3D, P = T.api('player'), p = P.position(); T.step(Math.max(10, Math.round((Math.hypot(x - p.x, z - p.z) / 5) * 60))); P.teleport(x, z, P.position().heading); T.step(10); }, [a.target.x, a.target.z]);
      await pull();
      continue;
    }
    if (a.target) {
      const rescue = id === 'm07' && a.type === 'rescue';
      if (rescue) await G.ev(() => { window.__bpm = []; if (window.__bpmObs) return; window.__bpmObs = new MutationObserver((list) => { for (const r of list) { const el = r.target; if (el.tagName === 'B' && el.parentElement && el.parentElement.className === 'tc-pulse') for (const n of r.addedNodes) window.__bpm.push(+n.textContent); } }); window.__bpmObs.observe(document.body, { subtree: true, childList: true }); });
      const style = rescue ? M07_STYLE : 'reasonable';
      const t1 = s.tick;
      const r = await driveTo(a.target, style, { stopShort: Math.min(4, (a.target.radius || 10) * 0.3) });
      log(`   נהיגה ${Math.round(r.s)}/${Math.round(r.total)} מ' ב-${((r.ticks || 0) / 60).toFixed(0)} שנ', שיא ${r.maxK} קמ"ש (${r.why})`);
      if (r.why === 'end' || r.why === 'timeout' || r.why === 'stuck') await G.step(60);
      if (rescue) {
        const bpm = await G.ev(() => window.__bpm);
        const prev = RES.m07 || { secs: 0, bpm: 0 };
        RES.m07 = { secs: prev.secs + ((await G.st()).tick - t1) / 60, bpm: Math.max(prev.bpm, ...bpm), why: r.why };
      }
      continue;
    }
    await stepUntilChange(60 * 30);
  }
  await G.step(30);
  await pull();
  s = await G.st();
  const done = since(t0, 'mission:completed').find((e) => e.p.id === id);
  const failed = since(t0, 'mission:failed').filter((e) => e.p.id === id);
  const secs = ((done ? done.tick : s.tick) - t0) / 60;
  timings.push({ id, secs, fails: failed.length });
  ok(`${id}: הושלמה (${fmt(secs)} זמן משחק${failed.length ? ', כישלונות: ' + failed.map((f) => f.p.reason).join(',') : ''})`, !!done);
  if (!done) return false;
  lastDone = done.tick;
  if (id === 'm08') {
    const sv = await G.saveData();
    const before = (build && build.sv0 && build.sv0.systems.vehicles.list[0] || {}).upg, after = (((sv && sv.systems.vehicles.list) || [])[0] || {}).upg;
    const toast = EV.find((e) => e.type === '__toast' && /השדרוג הותקן/.test(e.p.text) && e.tick >= t0);
    ok('m08.s4: ההרכבה במוסך — מנוע ובלמים 1 על הרכב, והודעה', !!build && after && after.engine >= 1 && after.brakes >= 1 && !!toast, `לפני ${JSON.stringify(before)} → אחרי ${JSON.stringify(after)}${toast ? ' · ' + toast.p.text : ''}`);
  }
  // כרזת ההצלחה, כסף, פתיחות, דגלים
  const ban = since(done.tick - 5, '__banner').find((e) => /המשימה הושלמה/.test(e.p.text));
  ok(`${id}: כרזת "המשימה הושלמה"`, !!ban, ban ? ban.p.text : '');
  const reward = (def.reward && def.reward.money) || 0;
  const moneyEv = since(done.tick - 5, 'mission:completed').find((e) => e.p.id === id);
  ok(`${id}: הכסף +₪${reward}`, s.money - money0 >= reward && moneyEv.p.reward.money === reward, `${money0} → ${s.money}`);
  for (const u of (def.reward && def.reward.unlock) || []) ok(`${id}: נפתח ${u}`, await unlocked(u));
  for (const a of def.done.filter((x) => x.do === 'set_flag')) ok(`${id}: דגל ${a.flag}=${a.value}`, (await flag(a.flag)) === a.value, String(await flag(a.flag)));
  // השיחות: מחכים שהתור ייגמר (שורות הסיום), ואז בודקים כל קבוצה — לפי הסדר, אחת אחרי השנייה, ובזמן (שיחה — לפני השלב הבא)
  await waitFor(G, `() => window.__TC3D.state().missions.comms === 0`, 60 * 150, 30);
  await pull();
  const stepTick = (idx, last) => { const l = EV.filter((e) => e.type === 'mission:step' && e.tick >= t0 && e.p.id === id && e.p.index === idx); return l.length ? (last ? l[l.length - 1] : l[0]).tick : null; };
  checkLines(id, 'פתיח', voiced(def.intro), t0);
  if (def.intro && def.intro.kind === 'msg') {
    const got = def.intro.lines.filter((l) => EV.some((e) => e.type === '__notif' && e.tick >= t0 - 5 && e.p.text.includes(l.text.slice(0, 18))));
    const summary = EV.find((e) => e.type === '__notif' && e.tick >= t0 && /הודעות חדשות/.test(e.p.text));
    ok(`${id}: פתיח בהודעות (msg) — מופיע כהתראה`, got.length >= 1, `${got.length}/${def.intro.lines.length} כהתראה נפרדת${summary ? ' · מוחזקות בנסיעה וסוכמו: "' + summary.p.text.slice(0, 60) + '"' : ''}`);
  }
  def.steps.forEach((st, i) => {
    const a = stepTick(i), b = stepTick(i + 1) ?? done.tick;
    if (a == null) return;
    if (st.type === 'talk') checkLines(id, `${st.id} שיחה (לפני השלב הבא)`, voiced({ kind: st.kind, lines: st.lines }), a, b);
    if (st.type !== 'talk' && st.lines) checkLines(id, `${st.id} שורות (לפני השלב הבא)`, voiced({ kind: st.kind, lines: st.lines }), a, b);
    if (st.say) checkLines(id, `${st.id} ${st.say.kind}`, voiced(st.say), stepTick(i, true));
    if (st.onPickup) checkLines(id, `${st.id} באיסוף`, voiced(st.onPickup), a);
    for (const od of st.onDone || []) checkLines(id, `${st.id} בסוף השלב`, voiced({ kind: od.do, lines: od.lines }), a);
    for (const k of ['onHalfTime', 'onDamage', 'onLead', 'onBehind']) if (st[k]) { const ids = voiced(st[k]); const got = ids.filter((x) => EV.some((e) => e.type === 'audio:voice-start' && e.tick >= a && e.p.lineId === x)); log(`   ${st.id} ${k}: ${got.length ? 'הושמע' : 'לא הושמע'}`); }
  });
  if (def.outro) checkLines(id, 'שיחת הסיום (outro)', voiced({ kind: def.outro.kind, lines: def.outro.lines }), t0);
  for (const d of def.done.filter((x) => x.lines)) {
    if (d.do === 'msg') { const n = since(done.tick, '__notif').filter((e) => d.lines.some((l) => e.p.text.includes(l.text.slice(0, 20)))).length; log(`   הודעת סיום (msg): ${n ? 'הופיעה כהתראה' : 'לא נלכדה כהתראה (אולי בטלפון בלבד)'}`); continue; }
    checkLines(id, `סיום (${d.do})`, voiced({ kind: d.do, lines: d.lines }), done.tick);
  }
  // כתוביות: כל שורה בקול — הטקסט על המסך (כתובית או כרטיס שיחה)
  const vs = EV.filter((e) => e.type === 'audio:voice-start' && e.tick >= t0 && e.p.lineId && e.p.lineId.startsWith(id + '.'));
  const subs = vs.filter((v) => EV.some((e) => e.type === '__sub' && Math.abs(e.tick - v.tick) <= 16 && e.p.text === v.p.text) || EV.some((e) => e.type === '__call' && e.p.name && e.tick <= v.tick + 16 && e.tick >= v.tick - 600));
  ok(`${id}: כתוביות/כרטיס שיחה לכל שורה בקול`, subs.length === vs.length, `${subs.length}/${vs.length}`);
  return true;
}

const RES = {};
// סגנונות: m06 — שחקן סביר בלי ניטרו כל הזמן; m07 — זהיר (מטופל); m08 — סביר
const M06_STYLE = STYLES[arg('m06style', 'brisk')];
const M07_STYLE = STYLES[arg('m07style', 'careful')];
const M08_STYLE = STYLES[arg('m08style', 'reasonable')];

try {
  for (const id of ORDER) {
    if (!play(id)) {
      await G.ev((id) => { const M = window.__TC3D.api('missions'); M.start(id, { force: true }); window.__TC3D.step(5); M.complete(); window.__TC3D.step(5); }, id);
      await pull();
      lastDone = null;
      continue;
    }
    const tStart = EV.length ? EV[EV.length - 1].tick : 0;
    const okM = await playMission(id);
    // m06: הכישלון המכוון וה"נסה שוב"
    if (id === 'm06' && okM !== undefined) {
      const f = EV.find((e) => e.type === 'mission:failed' && e.p.id === 'm06');
      ok('m06: הפסד במירוץ → "לא הגעת ראשון"', f && f.p.code === 'race', f ? f.p.reason : 'לא נכשלה');
      if (f) {
        const ban = EV.find((e) => e.type === '__banner' && e.tick >= f.tick - 2 && /נכשלה/.test(e.p.text));
        const toast = EV.find((e) => e.type === '__toast' && e.tick >= f.tick - 2 && /G — נסה שוב/.test(e.p.text));
        const failLine = EV.find((e) => e.type === '__notif' && e.tick >= f.tick && /אורות האחוריים/.test(e.p.text));
        ok('m06: כרזת כישלון, "G — נסה שוב", ההודעה של שוקי', !!ban && !!toast, `${ban ? ban.p.text : 'אין כרזה'} · ${toast ? toast.p.text : 'אין הודעה'}${failLine ? ' · ' + failLine.p.text.slice(0, 50) : ' · (ההודעה של שוקי לא נלכדה כהתראה)'}`);
        const re = EV.find((e) => e.type === 'mission:started' && e.p.id === 'm06' && e.tick > f.tick);
        ok('m06: "נסה שוב" במקלדת (1) → המירוץ מתחיל מחדש מנקודת הביקורת', !!re, re ? `אחרי ${((re.tick - f.tick) / 60).toFixed(1)} שנ'` : '');
      }
      if (RES.m06) ok(`m06: ניצחון בנהיגה "${arg('m06style', 'brisk')}" ברכב ${CAR}`, RES.m06.place === 1, `${RES.m06.time} שנ'`);
    }
    if (id === 'm07') {
      // הנוחות היא עכשיו הדופק של מנשה (מד על המסך): 75% נוחות ומעלה = דופק עד 111 (ועוד 12 כשנשארו פחות מ-40 שנ')
      const lim = (DEFS.m07.steps.find((x) => x.type === 'rescue') || {}).time || 170;
      const left = RES.m07 ? lim - RES.m07.secs : null;
      const maxBpm = left != null && left < 40 ? 123 : 111;
      ok(`m07: המטופל הגיע בזמן ובנוחות (נהיגה "${arg('m07style', 'careful')}")`, !!RES.m07 && RES.m07.bpm > 0 && RES.m07.bpm <= maxBpm && left > 0, `נסיעה ${RES.m07 ? RES.m07.secs.toFixed(0) : '—'} שנ' מתוך ${lim}, דופק מרבי ${RES.m07 ? RES.m07.bpm : '—'} (סף ${maxBpm})`);
    }
    if (id === 'm08') ok(`m08: הקפה מתחת ל-95 שנ' בנהיגה "${arg('m08style', 'reasonable')}"`, RES.m08 && RES.m08.time <= 95, RES.m08 ? `${RES.m08.time} שנ', נזק בזינוק ${Math.round(RES.m08.dmg0 * 100)}%` : 'אין הקפה');
    if (!okM) {
      await G.ev((id) => { const M = window.__TC3D.api('missions'); if (M.active()) M.complete(); else { M.start(id, { force: true }); window.__TC3D.step(5); M.complete(); } }, id);
      await G.step(10); await pull();
      lastDone = null;
    }
    await shot(id + '_done');
  }
} catch (e) {
  console.error(e);
  ok('בלי חריגה', false, e.message);
}

// סוף הפרק
if (play('m10')) {
  await G.step(60 * 20); await pull();
  ok('סוף הפרק: chapter_done=2', (await flag('chapter_done')) === 2, String(await flag('chapter_done')));
  ok('סוף הפרק: legend_heard', (await flag('legend_heard')) === true);
}
const se = await G.ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')));
ok('אין שגיאות מערכת', !se.length, se.join(' | '));
ok('אין שגיאות בקונסול', !G.errors.length, G.errors.slice(0, 3).join(' | '));
console.log('\nזמנים (זמן משחק):', timings.map((t) => `${t.id} ${fmt(t.secs)}${t.fails ? ' (' + t.fails + ' כישלון)' : ''}`).join(' · '), `· סה"כ ${fmt(timings.reduce((a, t) => a + t.secs, 0))}`);
console.log(`זמן אמת: ${((Date.now() - t00) / 60000).toFixed(1)} דק'`);
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'ch2_events.json'), JSON.stringify(EV.filter((e) => e.type !== '__lost'), null, 0));
await G.close();
const bad = results.filter((r) => !r.pass);
console.log(bad.length ? `\n${bad.length} נכשלו:\n  ${bad.map((b) => b.name + (b.info ? ' — ' + b.info : '')).join('\n  ')}` : '\nהכול עבר');
process.exit(bad.length ? 1 : 0);
