#!/usr/bin/env node
// פרק 1 (m01–m05) מההתחלה עד הסוף, כמו שחקן — במקלדת אמיתית (page.keyboard, ‏?test&rstill&keys):
// W/A/S/D נהיגה והליכה (יחסית למצלמה), ‏Shift ריצה, ‏F כניסה/יציאה, ‏G התחלה/מענה, ‏1 "נסה שוב".
// __TC3D — רק לקריאת מצב (ובמצב --from: start force כדי להגיע למקום — לא כדי לעקוף).
// כולל כישלון מכוון אחד: ב-m03 עומדים עם המטען עד שהזמן נגמר → "לנסות שוב?" → ‏1 → מסיימים (--no-fail מבטל).
// בודק לכל משימה ולכל שלב: GPS (יש, על הכבישים, אל היעד הנכון), סמן/שלט G או הודעת "לחץ G כדי לענות",
// השורות (voice-start / הודעות msg) — כולן, פעם אחת, בסדר של missions_ch1.json, בלי חפיפה, עם כתוביות,
// מסך ההצלחה, כסף/unlock/דגלים, המשימה הבאה נפתחת אחרי ה-delay (ושעת בוקר ב-m05), שמירה וטעינה בסוף, ‏0 שגיאות.
// שימוש: node tests/chapters/ch1.mjs [--no-build] [--from=m03] [--upto=m05] [--shots] [--no-fail] [--headed]
//   TC3D_DIST — תיקיית הבנייה (ברירת מחדל dist) · TC3D_SHOTS — לאן הצילומים (ברירת מחדל ‎$TMP/tc3d_shots/ch1)
// פלט: ✓/✗ לכל בדיקה; "✗ ידוע" — תקלה אמיתית במשחק שמדווחת (לא מסתירים), לא משנה את קוד היציאה. קוד יציאה 0/1.
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, loadWorld } from '../missions/world_node.mjs';
import { createRoadNet } from '../../src/systems/missions/roadnet.js';
import { openGame, roadPath, fmt } from './ch1_lib.mjs';

const argv = process.argv.slice(2);
const arg = (k, d = '') => { const a = argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const FROM = arg('from', 'm01');
const UPTO = arg('upto', 'm05');
const SHOTS_ON = argv.includes('--shots');
const DUMP = arg('dump'); // קובץ JSON עם כל האירועים, ההודעות וההתראות (לניתוח)
const FAIL_IN = argv.includes('--no-fail') ? '' : arg('fail', 'm03');
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'ch1'));
const ORDER = ['m01', 'm02', 'm03', 'm04', 'm05'];

// תקלות ידועות במשחק (מדווחות ב-tests/chapters/ch1_path_notes.md) — ✗ ידוע, לא נכשלים בגללן
const KNOWN = {
  // 'm02: השורות בסדר הנכון': 'CH1-xx',
};

const results = [];
function ok(name, cond, info = '') {
  const known = !cond && KNOWN[name];
  results.push({ name, pass: !!cond, known: !!known });
  console.log(`${cond ? '✓' : known ? '✗ ידוע [' + known + ']' : '✗'} ${name}${info ? ' — ' + info : ''}`);
  return !!cond;
}
const log = (...a) => console.log('   ', ...a);
const notes = [];

if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) process.exit(1);
}

// ---------- נתונים ----------
const world = loadWorld();
const net = createRoadNet(world.roads);
const POI = new Map((world.poi || []).map((p) => [p.id, p]));
const STORY = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story/missions_ch1.json'), 'utf8'));
const DEF = new Map(STORY.missions.map((m) => [m.id, m]));
const VOICED = new Set(Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/voices/index.json'), 'utf8'))));
const ROAD = /^m\d\d\.r\d+$/; // שיחות הדרך (data/story/road.json) — לפי מקום ולפי מה שקורה, לא בסדר קבוע

// מה מצופה מכל משימה (מ-missions_ch1.json + TURBO3D_STORY): פרס, פתיחות, דגלים, הבאה ו-delay
const SPEC = {
  m01: { money: 100, unlock: [], flags: {}, startAt: 'airport_terminal', time: 'morning' },
  m02: { money: 150, unlock: ['phone_app', 'garage_save'], flags: { team_named: true }, startAt: 'garage_turbo' },
  m03: { money: 200, unlock: [], flags: {}, delay: 4 },
  m04: { money: 250, unlock: ['jobs:tow', 'vehicle:tow_truck'], flags: {}, delay: 10 },
  m05: { money: 600, unlock: ['jobs:delivery', 'jobs:taxi'], flags: { chapter_done: 1 }, delay: 6, time: 'morning' },
};
// היעד הנכון לכל שלב/שלב-משנה (stepId/phase) — POI או נקודה, וסובלנות (המקום מוצמד לכביש)
const EXPECT = {
  'm01.s1/': { at: [1889.5, 3356.4], tol: 12, name: 'זאב ליד הטנדר הכחול (מול הטרמינל)' },
  'm01.s3/': { at: [1300, 2528], tol: 60, name: 'הדרך העירה' },
  'm01.s9/': { poi: 'garage_turbo' },
  'm02.s2/': { poi: 'garage_turbo', tol: 40 },
  'm02.s6/': { poi: 'old_town_market' },
  'm04.s1/': { at: [2300, 1150], tol: 120, name: 'הגרר הישן ליד הקניון' },
  'm04.s2/': { poi: 'ring_road_north' },
  'm04.s3/park': { poi: 'ring_road_north', tol: 120, name: 'הניידת בכביש הטבעתי' }, 'm04.s3/drive': { poi: 'ring_road_north', tol: 120, name: 'הניידת בכביש הטבעתי' }, 'm04.s3/tow': { poi: 'garage_turbo' }, 'm04.s3/drop': { poi: 'garage_turbo' },
  'm05.s1/': { poi: 'radio_station' },
  'm05.s2/': { at: [1745, 1340], tol: 30, name: 'עמדת השידור של מרדכי' },
};
// משלוחים (m03.s1, m05.s5–s7): עד ההעמסה היעד באיסוף, ומהנסיעה והלאה — ביעד
for (const [sid, from, to] of [['m03.s1', 'old_town_market', 'mall'], ['m05.s5', 'city_square', 'hospital'], ['m05.s6', 'mall', 'police_hq'], ['m05.s7', 'city_square', 'airport_terminal']]) {
  for (const ph of ['', 'go', 'pick', 'load', 'pickup']) EXPECT[`${sid}/${ph}`] = { poi: from };
  for (const ph of ['drop', 'unload', 'place', 'install']) EXPECT[`${sid}/${ph}`] = { poi: to };
}
// סדר השורות הצפוי במשימה (opt — רק אם קרה: חצי זמן, פגיעה, באמצע)
function expectedLines(m) {
  const seq = [];
  const add = (g, kind, opt = false) => { if (g && g.lines) for (const l of g.lines) seq.push({ id: l.id, char: l.char, kind: g.kind || kind, opt }); };
  add(m.intro, 'scene');
  // m01: מי שמגיע אל זאב לפני סוף שיחת הטלפון — הטלפון נסגר (ch1_m01.js, ‏hush): שאר שורות הפתיח לא חובה
  if (m.id === 'm01') for (const e of seq) if (e.id !== 'm01.01') e.opt = true;
  for (const s of m.steps) {
    if (s.lines) add({ kind: s.kind, lines: s.lines }, 'scene'); // talk, radio_start, vignette
    add(s.onHook, 'scene');
    add(s.stuckSay, 'scene', true);
    add(s.strap && s.strap.say, 'scene', true);
    add(s.say, 'scene');
    for (const q of s.sayAt || []) add(q.say || q, 'scene', true); // לפי מקום בדרך
    add(s.bye, 'scene', true); // פרידה שלא עוצרת את השחקן
    add(s.onPickup, 'scene');
    add(s.onHalfTime, 'scene', true);
    add(s.onMid, 'scene', true);
    add(s.onDamage, 'scene', true);
    for (const a of s.onDone || []) if (a.lines) add({ kind: a.do, lines: a.lines }, a.do);
  }
  add(m.outro, 'scene'); // שיחת הסיום — עכשיו שלב (<id>.out)
  for (const a of m.done || []) if (a.lines) add({ kind: a.do, lines: a.lines }, a.do);
  for (const e of seq) if (!VOICED.has(e.id)) e.opt = true; // עוד לא הוקלטה: כתובית בלבד, בלי voice-start
  return seq.filter((e) => e.id.startsWith(m.id + '.')); // שורות של בן הלוויה (comp.*) אינן שורות המשימה
}

// ---------- הדפדפן ----------
const G = await openGame({ dist: DIST, headed: argv.includes('--headed') });
const { page, ev, step, st, press } = G;
console.log(`העמוד עלה ב-${G.loadS.toFixed(1)} שנ' (${DIST})`);
if (G.state !== 'ready') { ok('העמוד עלה', false, G.state); await G.close(); process.exit(1); }
fs.mkdirSync(SHOTS, { recursive: true });
const shot = async (name) => { if (SHOTS_ON) await G.shot(path.join(SHOTS, name + '.png')); };

// ---------- פעולות שחקן ----------
const nearestVid = (x, z, r, notMine = true) => ev(([x, z, r, notMine]) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'); const id = V.nearest(x, z, r, (o) => o.kind !== 'boat' && (!notMine || o.id !== P.vehicle())); return id || null; }, [x, z, r, notMine]);
async function stopCar() { await ev(() => window.__bot.stop(900)); }
async function exitCar() {
  const s = await st();
  if (!s.vid) return true;
  await stopCar();
  await press('KeyE', 90);
  const s2 = await st();
  if (s2.vid) { await press('KeyE', 120); }
  return !(await st()).vid;
}
async function walkTo(x, z, o = {}) {
  if ((await st()).vid) await exitCar();
  return ev(([x, z, o]) => window.__bot.walk(x, z, o), [x, z, o]);
}
// הולכים אל הרכב (מהצד של הנהג) ולוחצים F — בלי P.enter
async function enterVehicle(vid) {
  for (let k = 0; k < 4; k++) {
    const info = await ev((vid) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'); const v = V.get(vid); return v && { x: v.x, z: v.z, h: v.heading, cur: P.vehicle() }; }, vid);
    if (!info) return false;
    if (info.cur === vid) return true;
    if (info.cur) await exitCar();
    const side = k % 2 ? 1 : -1;
    const w = await walkTo(info.x + Math.cos(info.h) * 2.4 * side, info.z + Math.sin(info.h) * 2.4 * side, { r: 1.2 });
    await press('KeyE', 150);
    if ((await ev(() => window.__TC3D.api('player').vehicle())) === vid) return true;
    log(`   F ליד ${vid} לא הכניס (ניסיון ${k + 1}, מרחק ${w.d.toFixed(1)} מ')`);
  }
  ok('F ליד הרכב מכניס אליו (' + vid + ')', false);
  return false;
}
async function driveTo(t, o = {}) {
  const s = await st();
  const pts = roadPath(net, { x: s.p.x, z: s.p.z }, t);
  return ev(([pts, o]) => window.__bot.drive(pts, o), [pts, o]);
}
const akey = (a) => (a ? [a.id, a.stepId, a.phase || '', a.need || '', a.intro ? 'i' : ''].join('|') : 'none');
async function waitChange(maxTicks = 60 * 120) {
  const k0 = akey((await st()).a);
  let n = 0;
  while (n < maxTicks) {
    await step(60); n += 60;
    if (akey(await ev(() => window.__TC3D.api('missions').active())) !== k0) return n;
  }
  return n;
}
// השהיה במשחק עד תנאי (בצעדים של 30)
async function waitFor(fn, arg, maxTicks) {
  let n = 0;
  while (n < maxTicks) { if (await ev(fn, arg)) return n; await step(60); n += 60; }
  return -1;
}

// ---------- בדיקות לכל שלב ----------
const gpsSeen = new Map(); // mission → [{k, ok, info}]
function placeOf(e) { if (!e) return null; if (e.poi) { const p = POI.get(e.poi); return p ? { x: p.x, z: p.z, name: e.name || p.name } : null; } return { x: e.at[0], z: e.at[1], name: e.name }; }
async function checkStepTarget(s) {
  const a = s.a;
  if (!a || !a.target || a.intro) return;
  const k = `${a.stepId}/${a.phase || ''}`;
  const gk = k + (a.need ? '#' + a.need : '');
  const list = gpsSeen.get(a.id) || [];
  gpsSeen.set(a.id, list);
  if (list.some((x) => x.k === gk)) return;
  const g = s.ui.gps;
  const tg = a.target;
  const dT = g ? Math.hypot(g.x - tg.x, g.z - tg.z) : -1;
  const straight = Math.hypot(tg.x - s.p.x, tg.z - s.p.z);
  const ratio = g && straight > 60 ? g.len / straight : 1;
  const gpsOk = !!g && g.onRoads && dT < 30 && ratio < 3;
  // פעולה ברגל ליד הרכב (תריס, ג'ריקן, וו, מכסה, כיסא): אין יעד קבוע ואין נסיעה — בודקים רק שהמטרה קרובה לשחקן
  if (!EXPECT[k] && !s.vid && straight < 60) { list.push({ k: gk, ok: true }); ok(`${a.id} ${gk}: מטרה קרובה לפעולה ברגל`, true, `${Math.round(straight)} מ'`); return; }
  let where = '';
  let placeOk = true;
  if (!a.need) {
    const e = EXPECT[k];
    const pl = placeOf(e);
    if (pl) { const d = Math.hypot(pl.x - tg.x, pl.z - tg.z); placeOk = d <= (e.tol || 80); where = `${pl.name}: ${Math.round(d)} מ' מהיעד`; }
    else { placeOk = false; where = 'אין יעד צפוי ל-' + k; }
  }
  list.push({ k: gk, ok: gpsOk && placeOk });
  const info = g ? `GPS ${Math.round(g.len)} מ' (פי ${ratio.toFixed(1)} מקו ישר, ${g.pts} נק'${g.onRoads ? ', על הכבישים' : ', קו ישר!'}), סוף ה-GPS ${Math.round(dT)} מ' מהמטרה${where ? ' · ' + where : ''}` : 'אין GPS' + (where ? ' · ' + where : '');
  ok(`${a.id} ${gk}: GPS ויעד נכון`, gpsOk && placeOk, info);
}

// ---------- שורות הדיאלוג ----------
// כל השורות של המשימה, לפי ניסיון (mission:started). שורת msg — מ-ui.phoneMessage (app messages, lineId); השאר — voice-start
function linesByAttempt(rec, id) {
  const marks = rec.log.filter((e) => e.type === 'mission:started' && e.p.id === id).map((e) => e.tick);
  const items = [];
  for (const e of rec.log) if (e.type === 'audio:voice-start' && e.p.lineId && e.p.lineId.startsWith(id + '.')) if (!ROAD.test(e.p.lineId)) items.push({ tick: e.tick, id: e.p.lineId, src: 'voice' });
  for (const m of rec.msgs) if (m.lineId && m.lineId.startsWith(id + '.') && m.app === 'messages') items.push({ tick: m.tick, id: m.lineId, src: 'msg' });
  items.sort((a, b) => a.tick - b.tick);
  const att = marks.map(() => []);
  for (const it of items) { let k = -1; for (let i = 0; i < marks.length; i++) if (marks[i] <= it.tick) k = i; if (k >= 0) att[k].push(it); }
  return att;
}
function checkLines(rec, id, failedAttempts) {
  const m = DEF.get(id);
  const exp = expectedLines(m);
  const failIds = (m.fail && m.fail.lines ? m.fail.lines : []).map((l) => l.id);
  const att = linesByAttempt(rec, id);
  att.forEach((got, i) => {
    const failed = failedAttempts.includes(i);
    const ids = got.map((x) => x.id);
    const dup = ids.filter((x, j) => ids.indexOf(x) !== j);
    let want;
    if (failed) {
      // ניסיון שנכשל: מה שהושמע עד הכישלון (תחילת הרשימה הצפויה) ואחריו שורות הכישלון
      const seen = new Set(ids);
      want = exp.filter((e) => seen.has(e.id) && !failIds.includes(e.id)).map((e) => e.id).concat(failIds);
      const missFail = failIds.filter((x) => !seen.has(x));
      ok(`${id} (ניסיון ${i + 1}, נכשל): שורות הכישלון הושמעו`, !missFail.length, missFail.length ? 'חסר: ' + missFail.join(',') : failIds.join(','));
    } else {
      want = exp.filter((e) => !e.opt || ids.includes(e.id)).map((e) => e.id);
      const miss = want.filter((x) => !ids.includes(x));
      ok(`${id}${att.length > 1 ? ` (ניסיון ${i + 1})` : ''}: כל השורות הושמעו (${ids.length})`, !miss.length && !dup.length, (miss.length ? 'חסרות: ' + miss.join(',') : '') + (dup.length ? ' כפולות: ' + dup.join(',') : ''));
    }
    const extra = ids.filter((x) => !want.includes(x));
    const order = ids.filter((x) => want.includes(x));
    const wantSeen = want.filter((x) => order.includes(x));
    const inOrder = order.every((x, j) => x === wantSeen[j]);
    let firstBad = '';
    if (!inOrder) { const j = order.findIndex((x, j2) => x !== wantSeen[j2]); firstBad = `במקום ${wantSeen[j]} הגיעה ${order[j]} · בפועל: ${order.join(' ')}`; }
    ok(`${id}${att.length > 1 ? ` (ניסיון ${i + 1})` : ''}: השורות בסדר הנכון`, inOrder && !extra.length, (firstBad || '') + (extra.length ? ' לא צפויות: ' + extra.join(',') : ''));
  });
  // דמויות פנים אל פנים: כל npc:line הגיע לקול
  const npcLines = rec.log.filter((e) => e.type === 'npc:line' && e.p.lineId && e.p.lineId.startsWith(id + '.')).map((e) => e.p.lineId);
  const voiced = new Set(rec.log.filter((e) => e.type === 'audio:voice-start' && e.p.lineId).map((e) => e.p.lineId));
  if (npcLines.length) { const mute = npcLines.filter((x) => !voiced.has(x)); ok(`${id}: שיחה פנים אל פנים — ${npcLines.length} שורות, לכל אחת קול`, !mute.length, mute.length ? 'בלי voice-start: ' + mute.join(',') : ''); }
  // כל voice-start של המשימה נסגר ב-voice-end
  const starts = rec.log.filter((e) => e.type === 'audio:voice-start' && e.p.lineId && e.p.lineId.startsWith(id + '.'));
  const ends = new Set(rec.log.filter((e) => e.type === 'audio:voice-end').map((e) => e.p.id));
  const open = starts.filter((e) => !ends.has(e.p.id)).map((e) => e.p.lineId);
  ok(`${id}: כל שורה שהתחילה גם נגמרה (voice-end)`, !open.length, open.join(','));
}

// ---------- משחק משימה ----------
const timings = [];
async function playMission(id) {
  const spec = SPEC[id];
  let s = await st();
  const t0 = s.tick;
  const money0 = s.money;
  console.log(`— ${id} "${DEF.get(id).name}": ${s.vid ? 'ברכב ' + s.vtype : 'ברגל'} (${Math.round(s.p.x)},${Math.round(s.p.z)}), ‏${s.tod.toFixed(2)}`);
  const av = s.avail.find((a) => a.id === id);
  if (!ok(`${id}: זמינה`, !!av, av ? '' : JSON.stringify(s.avail))) return false;
  if (spec.startAt) {
    // סמן על המפה ובתלת־ממד + "לחץ G" כשמגיעים
    const poi = POI.get(spec.startAt);
    ok(`${id}: נקודת ההתחלה ליד ${poi.name}`, av.x != null && Math.hypot(av.x - poi.x, av.z - poi.z) < 80, av.x != null ? `${Math.round(Math.hypot(av.x - poi.x, av.z - poi.z))} מ'` : 'אין סמן');
    const mk = (await ev(() => window.__TC3D.api('ui').markers())).find((m) => m.id === 'm:' + id);
    ok(`${id}: סמן על המפה`, !!mk, mk ? `${mk.label}` : '');
    const d = Math.hypot(av.x - s.p.x, av.z - s.p.z);
    if (d > 14) {
      if (s.vid && d > 80) { const r = await driveTo({ x: av.x, z: av.z }, { stopShort: 6, slowEnd: true }); log(`נסיעה לסמן: ${Math.round(r.s)} מ' (${r.why})`); }
      else { const w = await walkTo(av.x + 2, av.z + 2, { r: 3 }); log(`הליכה לסמן: ${Math.round(w.walked)} מ' ב-${(w.ticks / 60).toFixed(1)} שנ' (נשאר ${w.d.toFixed(1)} מ', ${w.why})`); }
    }
    await step(40);
    s = await st();
    ok(`${id}: ליד הסמן — "לחץ G" על המסך`, /^לחץ G/.test(s.ui.objective || ''), s.ui.objective || 'אין הנחיה');
    ok(`${id}: סמן תלת־ממדי (markers3d) מוצג`, (s.mstate.markers || 0) > 0, 'סמנים: ' + s.mstate.markers);
    await shot(id + '_start');
  } else {
    // מתחילה בשיחה/הודעה: "לחץ G כדי לענות" בטלפון
    const rec = await G.rec();
    const ann = rec.msgs.find((m) => m.mission === id);
    // משימה בשרשור (bridge chain) מתחילה לבד במשחק, ולכן אין לה הודעה בטלפון; במצב בדיקה (בלי &chain) מתחילים ב-G
    if (((DEF.get(id).start || {}).bridge || {}).kind === 'chain') ok(`${id}: בשרשור — בלי הודעת "לחץ G" מיותרת`, !ann, ann ? ann.text : '');
    else ok(`${id}: הודעה "לחץ G כדי לענות"`, !!ann && /G/.test(ann.text), ann ? `${ann.from}: ${ann.text}` : 'אין הודעה');
  }
  await press('KeyG', 5);
  s = await st();
  if (!ok(`${id}: G מתחיל`, s.a && s.a.id === id, s.a ? s.a.id : JSON.stringify(s.avail))) return false;
  if (spec.time) { const h = (await st()).tod; ok(`${id}: שעת בוקר בהתחלה`, h >= 6.5 && h < 11, h.toFixed(2)); }
  const tStart = s.tick;
  let guard = 0, last = '', same = 0;
  let failedOnce = false;
  while (guard++ < 2500) {
    s = await st();
    if (!s.a) {
      // נכשלה שלא בכוונה (נזק, הרכב הושבת…) — כמו שחקן: "1" (נסה שוב) או G, עד 3 פעמים
      const rec = await G.rec();
      const f = rec.log.filter((e) => e.type === 'mission:failed' && e.p.id === id && e.tick >= t0);
      if (f.length && f.length <= 3 && !rec.log.some((e) => e.type === 'mission:completed' && e.p.id === id && e.tick >= t0)) {
        const lf = f[f.length - 1];
        ok(`${id}: לא נכשלת בנהיגה רגילה (כישלון ${f.length})`, false, `${lf.p.reason} · ${Math.round(s.p.x)},${Math.round(s.p.z)}`);
        await shot(`${id}_unexpected_fail_${f.length}`);
        await step(20);
        const open = await ev(() => { const el = document.querySelector('.choice'); return !!(el && el.classList.contains('on')); });
        await press(open ? 'Digit1' : 'KeyG', 5);
        const s2 = await st();
        if (s2.a && s2.a.id === id) { log(`   נסה שוב (${open ? '1' : 'G'}) → ${s2.a.stepId}`); continue; }
      }
      break;
    }
    if (s.a.id !== id) { notes.push(`${id}: פעילה אחרת ${s.a.id}`); break; }
    const k = akey(s.a);
    if (k !== last) {
      log(`${((s.tick - tStart) / 60).toFixed(0).padStart(4)} שנ' · ${s.a.stepId} ${s.a.type}${s.a.phase ? '/' + s.a.phase : ''}${s.a.need ? ' need=' + s.a.need : ''}${s.a.intro ? ' (פתיח)' : ''} — "${s.a.objective}"${s.a.target ? ` → ${Math.round(s.a.target.x)},${Math.round(s.a.target.z)} r${s.a.target.radius}` : ''}`);
      last = k; same = 0;
      await step(6);
      s = await st();
      if (!s.a) continue;
      await checkStepTarget(s);
    } else same++;
    if (same > 30) { ok(`${id}: לא תקוע (${k})`, false, s.a.objective); break; }
    const a = s.a;
    if (a.intro || a.type === 'talk') { await waitChange(60 * 120); continue; }
    if (a.need === 'role' || a.need === 'vehicle') {
      const vid = a.needVid || (a.target && (await nearestVid(a.target.x, a.target.z, 10))) || (await nearestVid(s.p.x, s.p.z, 60));
      if (vid) {
        const v = await ev((vid) => window.__TC3D.api('vehicles').get(vid), vid);
        if (s.vid && v && Math.hypot(v.x - s.p.x, v.z - s.p.z) > 40) await driveTo({ x: v.x, z: v.z }, { stopShort: 14, slowEnd: true });
        await enterVehicle(vid);
        continue;
      }
    }
    // "עצור בצד": התקלה על הגשר (m01.s4), והשלט שמחליק (m03.s1)
    if (s.vid && (a.type === 'breakdown' || /עצור בצד/.test(a.objective || ''))) { await stopCar(); await waitChange(60 * 4); continue; }
    // כמו שחקן: "F — …" / "R — …" / "H — …" / "E — …"; "החזק" — מחזיקים עד שההנחיה מתחלפת
    const km = /^([EFRH]) — /.exec(a.objective || '');
    if (km) { await act(km[1], /החזק|^H — /.test(a.objective)); continue; }
    if (a.need === 'foot') { await exitCar(); continue; }
    if (!a.target) { await waitChange(60 * 30); continue; }
    const tg = a.target;
    // היעד הוא רכב (רדיוס קטן — "קח את הגרר"): נוסעים לידו, יוצאים, הולכים ונכנסים ב-F
    if (tg.radius === 4) {
      const tv = await nearestVid(tg.x, tg.z, 5);
      if (tv) {
        if (s.vid && Math.hypot(tg.x - s.p.x, tg.z - s.p.z) > 25) await driveTo({ x: tg.x, z: tg.z }, { stopShort: 14, slowEnd: true });
        await enterVehicle(tv);
        continue;
      }
    }
    if (!s.vid) {
      const far = Math.hypot(tg.x - s.p.x, tg.z - s.p.z) > 150;
      const car = far && (await nearestVid(s.p.x, s.p.z, 80));
      if (car && (await enterVehicle(car))) continue;
      const w = await walkTo(tg.x, tg.z, { r: Math.min(3, (tg.radius || 10) * 0.5) });
      log(`   הליכה: ${Math.round(w.walked)} מ' ב-${(w.ticks / 60).toFixed(1)} שנ' (נשאר ${w.d.toFixed(1)} מ', ${w.why})`);
      await waitChange(60 * 3);
      continue;
    }
    // הכישלון המכוון: אחרי האיסוף עוצרים ומחכים שהזמן ייגמר
    if (id === FAIL_IN && !failedOnce && a.type === 'deliver' && a.phase === 'drop' && a.timeLeft != null) {
      failedOnce = true;
      if (!(await failAndRetry(id))) return false;
      continue;
    }
    const tow = id === 'm04' && a.stepId === 'm04.s3' && a.phase === 'tow';
    const fragile = id === 'm05' && a.stepId === 'm05.s5' && a.phase === 'drop';
    const r = await driveTo({ x: tg.x, z: tg.z }, { stopShort: Math.min(4, (tg.radius || 10) * 0.3), slowEnd: a.type === 'deliver' || a.type === 'drive_to', speed: tow ? 13 : fragile ? 15 : 18 });
    log(`   נהיגה: ${Math.round(r.s)}/${Math.round(r.total)} מ' ב-${Math.round(r.ticks / 60)} שנ' משחק, שיא ${r.maxK} קמ"ש (${r.why}${r.ms ? ', ' + Math.round(r.ms / 1000) + ' שנ\' אמת' : ''}${r.unstuck ? ', חילוץ ×' + r.unstuck : ''}${r.wait ? ', המתנה לשליטה ' + Math.round(r.wait / 60) + ' שנ\'' : ''})`);
    if (r.unstuck) notes.push(`${id}/${a.stepId}: הבוט נתקע וחולץ ${r.unstuck} פעמים — ${JSON.stringify(r.trail.slice(-3))}`);
    if (r.why === 'timeout') { log('   מסלול: ' + JSON.stringify(r.trail)); notes.push(`${id}/${a.stepId}: הנהיגה לא הגיעה (timeout)`); }
    if (r.why === 'end' || r.why === 'timeout') await step(60);
  }
  // סיום
  await step(30);
  s = await st();
  const rec = await G.rec();
  const comp = rec.log.find((e) => e.type === 'mission:completed' && e.p.id === id && e.tick >= t0);
  const fails = rec.log.filter((e) => e.type === 'mission:failed' && e.p.id === id && e.tick >= t0);
  const secs = ((comp ? comp.tick : s.tick) - tStart) / 60;
  timings.push({ id, secs, fails: fails.length });
  if (!ok(`${id}: הושלמה (${fmt(secs)} דק' משחק${fails.length ? ', כישלונות: ' + fails.map((f) => f.p.reason).join(',') : ''})`, !!comp, comp ? '' : JSON.stringify(s.a))) return false;
  // מסך ההצלחה
  const banner = await ev(() => document.body.innerText.includes('המשימה הושלמה'));
  ok(`${id}: כרזת "המשימה הושלמה" על המסך`, banner);
  await shot(id + '_done');
  // כסף, פתיחות, דגלים
  const pay = rec.log.filter((e) => e.type === 'money:changed' && e.tick >= t0 && e.p.reason === 'mission:' + id).reduce((a, e) => a + e.p.delta, 0);
  ok(`${id}: פרס ₪${spec.money}`, pay === spec.money && comp.p.reward && comp.p.reward.money === spec.money, `שולם ${pay}, בכסף ${money0}→${s.money}`);
  const other = rec.log.filter((e) => e.type === 'money:changed' && e.tick >= t0 && e.p.reason !== 'mission:' + id);
  if (other.length) log(`   שינויי כסף נוספים: ${other.map((e) => `${e.p.delta > 0 ? '+' : ''}${e.p.delta} ${e.p.reason}`).join(' · ')}`);
  for (const u of spec.unlock) ok(`${id}: נפתח ${u}`, await ev((u) => window.__TC3D.api('economy').unlocked(u), u));
  for (const [f, v] of Object.entries(spec.flags)) { const got = await ev((f) => window.__TC3D.api('missions').flag(f), f); ok(`${id}: דגל ${f}=${v}`, got === v, String(got)); }
  // השורות (נבדק אחרי ששורות הסיום הסתיימו)
  await waitFor(() => window.__TC3D.state().missions.comms === 0, null, 60 * 40);
  await step(60);
  const rec2 = await G.rec();
  const failedAtt = [];
  const starts = rec2.log.filter((e) => e.type === 'mission:started' && e.p.id === id).map((e) => e.tick);
  for (const f of rec2.log.filter((e) => e.type === 'mission:failed' && e.p.id === id)) { let k = -1; for (let i = 0; i < starts.length; i++) if (starts[i] <= f.tick) k = i; if (k >= 0) failedAtt.push(k); }
  // הודעת ההצלחה (בתור ההתראות של comms — עם מרווח של 1.8 שנ' בין התראות, לכן נבדקת כאן)
  const toast = rec2.toasts.find((t) => t.tick >= comp.tick && /הושלמה/.test(t.text));
  ok(`${id}: הודעת "הושלמה · ₪${spec.money}"`, !!toast && toast.text.includes('₪' + spec.money), toast ? `${toast.text} (אחרי ${((toast.tick - comp.tick) / 60).toFixed(1)} שנ')` : 'אין');
  checkLines(rec2, id, failedAtt);
  if (DUMP) fs.writeFileSync(DUMP, JSON.stringify(rec2, null, 1));
  const ov = rec2.overlaps.filter((o) => (o.line || '').startsWith(id + '.') || (o.with || []).some((w) => (w || '').startsWith(id + '.')));
  ok(`${id}: אין שתי שורות בבת אחת`, !ov.length, ov.slice(0, 4).map((o) => `${o.line} על ${o.with.join('+')}`).join(' · '));
  const sm = rec2.subMiss.filter((x) => (x.line || '').startsWith(id + '.'));
  ok(`${id}: לכל שורה מדוברת — כתובית או כרטיס שיחה`, !sm.length, sm.map((x) => x.line).join(','));
  return true;
}

// לחיצה / החזקה של מקש הפעולה, כמו שחקן
async function act(letter, hold) {
  const code = 'Key' + letter;
  if (!hold) { await press(code, 30); return; }
  await page.keyboard.down(code);
  for (let k = 0; k < 40; k++) {
    await step(15);
    const a = await ev(() => window.__TC3D.api('missions').active());
    if (!a || !(a.objective || '').startsWith(letter + ' — ') && !/%/.test(a.objective || '')) break;
  }
  await page.keyboard.up(code);
  await step(15);
}

// כישלון מכוון: עוצרים עם המטען, הזמן נגמר → "לנסות שוב?" → ‏1 במקלדת → ממשיכים מנקודת הביקורת
async function failAndRetry(id) {
  log('   ★ כישלון מכוון: עוצרים ומחכים שהזמן ייגמר');
  await stopCar();
  let s = await st();
  const left = s.a.timeLeft;
  const n = await waitFor((id) => { const a = window.__TC3D.api('missions').active(); return !a || a.id !== id; }, id, Math.round((left + 20) * 60));
  s = await st();
  const rec = await G.rec();
  const f = rec.log.filter((e) => e.type === 'mission:failed' && e.p.id === id).pop();
  ok(`${id}: נכשלת כשהזמן נגמר (${Math.round(n / 60)} שנ' אחרי ${Math.round(left)} שנ' שנשארו)`, !!f && f.p.code === 'time', f ? f.p.reason : JSON.stringify(s.a));
  const half = rec.msgs.some((m) => m.lineId === id + '.04');
  ok(`${id}: הודעת "חצי מהזמן עבר"`, half);
  await step(10);
  const dlg = await ev(() => { const el = document.querySelector('.choice'); return el && el.classList.contains('on') ? el.innerText.replace(/\s+/g, ' ') : ''; });
  ok(`${id}: חלון "לנסות שוב?" על המסך`, /לנסות שוב/.test(dlg), dlg);
  const ban = await ev(() => document.body.innerText.includes('המשימה נכשלה'));
  ok(`${id}: כרזת "המשימה נכשלה"`, ban);
  await shot(id + '_failed');
  await press('Digit1', 5);
  s = await st();
  const back = s.a && s.a.id === id;
  ok(`${id}: "1" במקלדת → נסה שוב (המשימה חזרה מנקודת הביקורת)`, back, back ? `${s.a.stepId} ${s.a.phase || ''} · ${Math.round(s.p.x)},${Math.round(s.p.z)}` : JSON.stringify(s.a));
  const dlg2 = await ev(() => { const el = document.querySelector('.choice'); return !!(el && el.classList.contains('on')); });
  ok(`${id}: החלון נסגר אחרי הבחירה`, !dlg2);
  return back;
}

// ---------- המשחק ----------
try {
  await step(60);
  if (FROM !== 'm01') {
    // להגיע למקום בלבד: המשימות שלפני — start force + complete (כמו playthrough), ואז ממשיכים כרגיל
    for (const id of ORDER) {
      if (id >= FROM) break;
      await ev((id) => { const M = window.__TC3D.api('missions'); M.start(id, { force: true }); window.__TC3D.step(5); M.complete(); window.__TC3D.step(5); }, id);
    }
    // מתחילים ליד המוסך, ברכב (שם m02 נגמרת)
    const gp = POI.get('garage_turbo');
    const q = net.nearest(gp.x, gp.z, { maxDist: 200 });
    await ev((q) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); let vid = P.vehicle(); if (!vid) { const ty = ['pickup_old', 'gvan', 'VH-GV-01', 'sedan'].find((t) => (V.types() || []).includes(t)); vid = V.spawn(ty, { x: q.x, z: q.z }); T.step(2); P.enter(vid); T.step(30); } V.teleport(vid, { x: q.x, z: q.z, heading: q.heading || 0 }); T.step(30); }, q);
    console.log(`(--from=${FROM}: ${ORDER.filter((x) => x < FROM).join(',')} סומנו כהושלמו; מתחילים ליד המוסך)`);
  }
  let prevDone = null;
  for (const id of ORDER) {
    if (id < FROM) continue;
    // המשימה הבאה נפתחת אחרי ה-delay (ולא לפני)
    if (SPEC[id].delay) {
      const d = SPEC[id].delay;
      const t0 = (await st()).tick;
      const nAv = await waitFor((id) => window.__TC3D.api('missions').available().some((a) => a.id === id), id, (d + 30) * 60);
      const rec = await G.rec();
      const comp = prevDone && rec.log.find((e) => e.type === 'mission:completed' && e.p.id === prevDone);
      const avEv = rec.log.filter((e) => e.type === 'mission:available' && e.p.id === id).pop();
      const after = comp && avEv ? (avEv.tick - comp.tick) / 60 : null;
      ok(`${id}: נפתחת ${d} שנ' אחרי ${prevDone || 'הקודמת'}`, nAv >= 0 && (after == null || (after >= d - 1 && after <= d + 3)), after != null ? `${after.toFixed(1)} שנ'` : nAv >= 0 ? `חיכינו ${(nAv / 60).toFixed(0)} שנ' (מ-${((t0) / 60).toFixed(0)})` : 'לא נפתחה');
    } else if (prevDone) {
      await waitFor((id) => window.__TC3D.api('missions').available().some((a) => a.id === id), id, 60 * 10);
      const rec = await G.rec();
      const comp = rec.log.find((e) => e.type === 'mission:completed' && e.p.id === prevDone);
      const avEv = rec.log.filter((e) => e.type === 'mission:available' && e.p.id === id).pop();
      ok(`${id}: נפתחת מיד אחרי ${prevDone}`, !!avEv && (!comp || avEv.tick - comp.tick <= 120), avEv && comp ? `${((avEv.tick - comp.tick) / 60).toFixed(1)} שנ'` : '');
    }
    const r = await playMission(id);
    if (!r) {
      // לא נתקעים: מסיימים בכוח כדי לבדוק את השאר (ומדווחים)
      notes.push(`${id}: הושלמה בכוח (M.complete) כדי להמשיך`);
      await ev((id) => { const M = window.__TC3D.api('missions'); if (M.active()) M.complete(); else { M.start(id, { force: true }); window.__TC3D.step(5); M.complete(); } }, id);
      await step(30);
    }
    prevDone = id;
    if (id === UPTO) break;
  }
  // סוף הפרק: שמירה וטעינה — הכול נשאר
  if (UPTO === 'm05') {
    const before = await ev(() => { const T = window.__TC3D, E = T.api('economy'), M = T.api('missions'); return { money: E.money(), done: M.progress().done.sort().join(','), cd: M.flag('chapter_done'), tn: M.flag('team_named'), u: ['phone_app', 'garage_save', 'jobs:tow', 'vehicle:tow_truck', 'jobs:delivery', 'jobs:taxi'].filter((u) => E.unlocked(u)).length, ch: E.chapter() }; });
    const saved = await ev(() => window.__TC3D.save('ch1'));
    const loaded = await ev(() => window.__TC3D.load('ch1'));
    await step(30);
    const after = await ev(() => { const T = window.__TC3D, E = T.api('economy'), M = T.api('missions'); return { money: E.money(), done: M.progress().done.sort().join(','), cd: M.flag('chapter_done'), tn: M.flag('team_named'), u: ['phone_app', 'garage_save', 'jobs:tow', 'vehicle:tow_truck', 'jobs:delivery', 'jobs:taxi'].filter((u) => E.unlocked(u)).length, ch: E.chapter() }; });
    ok('סוף הפרק: שמירה וטעינה — כסף, משימות, דגלים ופתיחות נשמרו', saved && loaded && JSON.stringify(before) === JSON.stringify(after), JSON.stringify(after));
    ok('סוף הפרק: 5 משימות, chapter_done=1, ‏6 פתיחות', after.done.split(',').length >= 5 && after.cd === 1 && after.u === 6, `done=${after.done} chapter=${after.ch}`);
    const nx = await ev(() => window.__TC3D.api('missions').list().find((m) => m.chapter === 2));
    log(`פרק 2: ${nx ? nx.id + ' ' + nx.status : '—'}`);
  }
} catch (e) {
  console.error(e);
  ok('בלי חריגה בתסריט', false, e.message);
}
const rec = await G.rec();
if (rec.lost) notes.push(`הרשם איבד ${rec.lost} אירועים (יותר מ-300 בצעד אחד)`);
const se = await ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')));
ok('אין שגיאות מערכת', !se.length, se.join(' | '));
ok('אין שגיאות בקונסול', !G.errors.length, G.errors.slice(0, 3).join(' | '));
console.log('\nזמנים (זמן משחק):', timings.map((t) => `${t.id} ${fmt(t.secs)}${t.fails ? ' (' + t.fails + ' כישלון)' : ''}`).join(' · '), `· סה"כ ${fmt(timings.reduce((a, t) => a + t.secs, 0))}`);
if (notes.length) console.log('הערות:\n  ' + notes.join('\n  '));
if (DUMP) fs.writeFileSync(DUMP, JSON.stringify(rec, null, 1));
await G.close();
const bad = results.filter((r) => !r.pass && !r.known);
const known = results.filter((r) => r.known);
console.log(`\n${results.length - bad.length - known.length}/${results.length} עברו${known.length ? ` · ${known.length} ✗ ידועות` : ''}${bad.length ? ` · ${bad.length} נכשלו` : ''}`);
process.exit(bad.length ? 1 : 0);
