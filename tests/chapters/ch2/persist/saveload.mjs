#!/usr/bin/env node
// [סבב 7, פרק 2, סוכן C] שמירה וטעינה באמצע כל משימה ובין משימות (m06–m10), במצב בדיקה (?test&rstill&keys, T.save/T.load).
// בכל נקודה: מצב לפני → T.save → ממשיכים 3 שנ' (שהמצב ישתנה) → T.load → בודקים: המשימות שהסתיימו, הכסף, ה-unlock והדגלים
// נשמרו; המשימה הפעילה נעצרה ונשארה זמינה עם נקודת החידוש (resume/ckpt); אין יריב/דמות/שיחה כפולים או "רפאים";
// השליטה בידי השחקן; ואז G במקלדת — המשימה ממשיכה מהשלב הנכון. הדרך בין הנקודות: הבוט, וקיצורים "כדי להגיע למקום"
// (טלפורט ליד היעד, complete אחרי שנבדקו הנקודות של משימה). כל שמירה נלכדת ל-/tmp/ch2/C/saves/<נקודה>.json (ל-reload.mjs).
// שימוש: node tests/chapters/ch2/persist/saveload.mjs [--only=m06,m08]
import fs from 'node:fs';
import path from 'node:path';
import { launch, openTest, toChapter2, playMission, runActive, ok, log, arg, OUT, summary } from './lib.mjs';

const ONLY = String(arg('--only', 'm06,m07,m08,m09,m10')).split(',');
const SAVES = path.join(OUT, 'saves');
fs.mkdirSync(SAVES, { recursive: true });
const browser = await launch();
const G = await openTest(browser);
const { ev, step, tap } = G;
console.log(`העמוד עלה ב-${G.loadSec.toFixed(1)} שנ'`);
await toChapter2(G);
await step(30);
const table = []; // {pt, what, pass}
const perfSL = []; // זמני שמירה/טעינה

const snap = () => ev(() => {
  const T = window.__TC3D, s = T.state(), M = T.api('missions'), P = T.api('player');
  const pr = M.progress();
  const a = M.active();
  const vl = s.vehicles.list;
  const pv = P.vehicle();
  return {
    tick: s.tick, tod: +s.tod.toFixed(2), done: pr.done.slice().sort(), flags: pr.flags, chapter: pr.chapter, money: T.api('economy').money(),
    unlocked: s.economy.unlocked, up: s.economy.up,
    active: a ? { id: a.id, stepId: a.stepId, phase: a.phase || null, objective: a.objective, intro: !!a.intro, target: a.target || null } : null,
    avail: M.available().filter((x) => x.kind === 'story').map((x) => x.id), retry: s.missions.retry, comms: s.missions.comms,
    ctl: P.controlEnabled(), mode: P.mode(), vid: pv, vtype: pv ? (vl.find((v) => v.id === pv) || {}).type : null,
    rivals: vl.filter((v) => v.type === 'sport' && v.driver === 'ai').length,
    aiOwn: vl.filter((v) => v.driver === 'ai' && v.type === 'sport').map((v) => v.id),
    npc: s.npc ? s.npc.count : -1, conversing: s.npc ? s.npc.conversing : null, npcIds: s.npc ? Object.keys(s.npc.npcs) : [],
    objective: s.ui.objective, gps: !!s.ui.gps, markers: s.ui.markers, cam: s.player.cam, weather: s.render ? s.render.weather : null,
    errs: Object.values(T.errors()).reduce((n, v) => n + (v ? v.length : 0), 0),
  };
});
const save = (slot) => ev((slot) => { const T = window.__TC3D; const t0 = performance.now(); const okk = T.save(slot); const ms = performance.now() - t0; return { ok: okk, ms: +ms.toFixed(1), json: window.__lastSave }; }, slot);
const load = (slot) => ev((slot) => { const T = window.__TC3D; const t0 = performance.now(); const okk = T.load(slot); const ms = performance.now() - t0; const t1 = performance.now(); T.step(1); const first = performance.now() - t1; return { ok: okk, ms: +ms.toFixed(1), firstFrame: +first.toFixed(1) }; }, slot);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function row(pt, what, pass, info = '') { table.push({ pt, what, pass, info }); ok(`[${pt}] ${what}`, pass, info); }

// הבדיקה המרכזית. o.expect — {id, stepId} שאחרי G; o.noG — לא לוחצים G; o.after(G) — עוד בדיקות
async function point(pt, o = {}) {
  const A = await snap();
  const sv = await save('p');
  fs.writeFileSync(path.join(SAVES, pt + '.json'), JSON.stringify(sv.json));
  fs.writeFileSync(path.join(SAVES, pt + '.meta.json'), JSON.stringify({ active: A.active, money: A.money, done: A.done, tod: A.tod }));
  await step(o.drift ?? 180);
  const ld = await load('p');
  perfSL.push({ pt, save: sv.ms, load: ld.ms, firstFrame: ld.firstFrame });
  await step(60);
  const B = await snap();
  log(`   [${pt}] לפני: ${A.active ? A.active.stepId + (A.active.phase ? '/' + A.active.phase : '') : '—'} · כסף ${A.money} · שמירה ${sv.ms} מ"ש · טעינה ${ld.ms} מ"ש (פריים ראשון ${ld.firstFrame}) → אחרי: פעילה=${B.active ? B.active.stepId : '—'} זמינות=${B.avail.join(',')} שליטה=${B.ctl} יריבים=${B.rivals} דמויות=${B.npc}${B.conversing ? ' (משוחחת: ' + B.conversing + ')' : ''} מטרה="${B.objective || ''}" GPS=${B.gps} תקשורת=${JSON.stringify(B.comms)}`);
  row(pt, 'נשמר ונטען', sv.ok && ld.ok);
  row(pt, 'המשימות שהסתיימו, הדגלים והפרק נשמרו', same(A.done, B.done) && same(A.flags, B.flags) && A.chapter === B.chapter, same(A.done, B.done) ? '' : `${A.done} → ${B.done}`);
  row(pt, 'הכסף וה-unlock נשמרו', A.money === B.money && same(A.unlocked, B.unlocked), A.money === B.money ? (same(A.unlocked, B.unlocked) ? '' : `${A.unlocked} → ${B.unlocked}`) : `${A.money} → ${B.money}`);
  row(pt, 'השליטה בידי השחקן אחרי הטעינה', B.ctl === true, `controlEnabled=${B.ctl}`);
  // היריב (sport, driver ai) — רק בנקודות של מירוץ: בנקודות אחרות "ספורט AI" הם רכבי תנועה רגילים
  if (A.active && /^race/.test(A.active.kind || '') || (A.active && ['count', 'run'].includes(A.active.phase))) row(pt, 'אין יריב שנשאר מהמירוץ', B.rivals === 0, `יריבי ספורט AI: ${B.rivals} (לפני: ${A.rivals})`);
  row(pt, 'אין שיחה "רפאים" שממשיכה אחרי הטעינה', !B.conversing, B.conversing ? `npc.conversing=${B.conversing}` : '');
  if (A.active) row(pt, 'המשימה הפעילה ממתינה לחידוש (זמינה, G)', !B.active && B.avail.includes(A.active.id), `פעילה=${B.active ? B.active.id : '—'} זמינות=${B.avail}`);
  if (B.errs > A.errs) row(pt, 'בלי שגיאות מערכת חדשות', false, `${A.errs} → ${B.errs}`);
  let C = null;
  if (!o.noG) {
    await tap('mission');
    await step(20);
    C = await snap();
    const e = o.expect;
    if (e) row(pt, `G ממשיך מ-${e.stepId}`, C.active && C.active.id === e.id && C.active.stepId === e.stepId, C.active ? `${C.active.id}/${C.active.stepId} "${C.active.objective}"` : 'לא התחילה');
    if (C.npc > 2) row(pt, 'לא יותר משתי דמויות', false, `npc=${C.npc} ${C.npcIds}`);
  }
  if (o.after) await o.after(A, B, C);
  return { A, B, C };
}
// טלפורט של הרכב ליד נקודה (על הכביש הקרוב) — "כדי להגיע למקום"
const near = (t, back = 35) => ev(([t, back]) => {
  const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), C = T.api('city');
  const n = C.nearestRoad(t.x, t.z, 200) || { x: t.x, z: t.z, heading: 0 };
  const h = n.heading || 0;
  let vid = P.vehicle();
  const pose = { x: n.x - Math.sin(h) * back, z: n.z + Math.cos(h) * back, heading: h };
  if (vid) V.teleport(vid, pose); else P.teleport(pose.x, pose.z, h);
  T.step(30);
}, [t, back]);
const act = () => ev(() => window.__TC3D.api('missions').active());
const complete = () => ev(() => { window.__TC3D.api('missions').complete(); window.__TC3D.step(10); });
const waitAvail = async (id, max = 60 * 200) => { let n = 0; while (n < max) { const a = await ev(() => window.__TC3D.api('missions').available().map((x) => x.id)); if (a.includes(id)) return n / 60; await step(60); n += 60; } return -1; };
const gTo = async (id) => { await tap('mission'); await step(10); const a = await act(); return a && a.id === id; };
// מקדמים את המשימה הפעילה (בוט) עד שהמצב מגיע ל-pred(active)
async function until(id, pred, o = {}) {
  return runActive(G, id, { ...o, every: async (s) => (pred(s.a) ? 'abort' : null), hook: async (s) => (pred(s.a) ? 'abort' : null) });
}

try {
  // ============ m06 ============
  if (ONLY.includes('m06')) {
    const w = await waitAvail('m06');
    log(`m06 זמינה אחרי ${w} שנ'`);
    await save('old');
    await point('m06_before_G', { expect: { id: 'm06', stepId: 'm06.s1' } });
    // s1 — מסירים את הכיסוי (F); s2 — בדרך לטיילת
    await until('m06', (x) => x && x.stepId === 'm06.s2' && !x.need);
    await step(60);
    await point('m06_s1_driving', { expect: { id: 'm06', stepId: 'm06.s2' } });
    let a = await act();
    await near(a.target, 40);
    await until('m06', (x) => x && x.stepId === 'm06.s3');
    await step(240); // באמצע השיחה עם שוקי
    await point('m06_s2_mid_talk', { expect: { id: 'm06', stepId: 'm06.s3' } });
    await until('m06', (x) => x && x.stepId === 'm06.s4');
    // קו הזינוק → הספירה
    await until('m06', (x) => x && x.phase === 'count');
    await step(40);
    await point('m06_s3_countdown', { drift: 60, expect: { id: 'm06', stepId: 'm06.s4' }, after: async (A, B, C) => {
      // אחרי G — הספירה שוב, יריב אחד
      await until('m06', (x) => x && x.phase === 'run');
      const D = await snap();
      row('m06_s3_countdown', 'אחרי החידוש: מירוץ עם יריב אחד בדיוק', D.rivals === 1, `יריבים=${D.rivals}`);
    } });
    // באמצע המירוץ: שני שערים
    a = await act();
    if (a && a.phase !== 'run') await until('m06', (x) => x && x.phase === 'run');
    for (let k = 0; k < 2; k++) { const t = (await act()).target; await G.driveTo({ x: t.x, z: t.z }, { speed: 30, race: true, boost: true }); }
    await point('m06_s3_mid_race', { expect: { id: 'm06', stepId: 'm06.s4' }, after: async () => {
      const D = await snap();
      row('m06_s3_mid_race', 'אחרי החידוש: חוזרים לקו הזינוק (gather), אין יריב לפני הספירה', D.active && D.active.phase === 'gather' && D.rivals === 0, `${D.active && D.active.phase} יריבים=${D.rivals} "${D.active && D.active.objective}"`);
    } });
    await complete();
    await step(120);
    await point('m06_done_before_m07', { noG: true, after: async (A, B) => {
      row('m06_done_before_m07', 'm06 נשארה גמורה + jobs:races + הדגל shuki_joined', B.done.includes('m06') && B.unlocked.includes('jobs:races') && B.flags.shuki_joined === true);
      const t = await waitAvail('m07');
      row('m06_done_before_m07', 'm07 נפתחת אחרי ההמתנה שנותרה (40 שנ\' פחות מה שעבר)', t >= 0 && t <= 40, `נפתחה אחרי עוד ${t} שנ'`);
    } });
  }
  // ============ m07 ============
  if (ONLY.includes('m07')) {
    if (!ONLY.includes('m06')) { await ev(() => { const M = window.__TC3D.api('missions'); M.start('m06', { force: true }); window.__TC3D.step(5); M.complete(); }); }
    await waitAvail('m07');
    await gTo('m07');
    let a = await act();
    await near(a.target, 40);
    await until('m07', (x) => x && x.stepId === 'm07.s2');
    await step(200);
    await point('m07_s2_mid_talk', { expect: { id: 'm07', stepId: 'm07.s2' } });
    await until('m07', (x) => x && x.stepId === 'm07.s4'); // s3 — כיסא הגלגלים (F); s4 — ההסעה
    // באמצע ההסעה: נוסעים 25 שנ' לכיוון בית החולים
    a = await act();
    await G.driveTo({ x: a.target.x, z: a.target.z }, { speed: 14, max: 60 * 25 });
    const mid = await snap();
    await point('m07_s3_mid_patient', { expect: { id: 'm07', stepId: 'm07.s4' }, after: async () => {
      // ההסעה היא שלב בפני עצמו (rescue): אחרי החידוש — שעון מלא מחדש, ומנשה ברכב
      const r = await ev(() => { const M = window.__TC3D.api('missions'), a = M.active(), n = window.__TC3D.api('npc').riding('menashe'); return { left: a && a.timeLeft, ride: n ? n.phase : null, obj: a && a.objective }; });
      row('m07_s3_mid_patient', 'אחרי החידוש: ההסעה מתחילה מחדש עם שעון מלא, והמטופל ברכב — מתועד', r.left > 160 && !!r.ride, `נשארו ${Math.round(r.left)} שנ' · מנשה=${r.ride} "${r.obj}" (לפני: "${mid.active && mid.active.objective}")`);
    } });
    await complete();
    await step(60);
    await point('m07_done_before_m08', { noG: true, after: async (A, B) => {
      row('m07_done_before_m08', 'm07 גמורה + jobs:ambulance + shmuel_joined', B.done.includes('m07') && B.unlocked.includes('jobs:ambulance') && B.flags.shmuel_joined === true);
    } });
  }
  // ============ m08 ============
  if (ONLY.includes('m08')) {
    if (!ONLY.includes('m07')) await ev(() => { const M = window.__TC3D.api('missions'); for (const id of ['m06', 'm07']) { M.start(id, { force: true }); window.__TC3D.step(5); M.complete(); } });
    await waitAvail('m08');
    await gTo('m08');
    let a = await act();
    await near(a.target, 30);
    await until('m08', (x) => x && x.stepId === 'm08.s1' && x.phase === 'drop');
    await point('m08_s1_engine_kit_aboard', { expect: { id: 'm08', stepId: 'm08.s1' } });
    a = await act();
    if (a.phase === 'pickup') { await near(a.target, 25); await until('m08', (x) => x && x.phase === 'drop'); a = await act(); }
    await near(a.target, 30);
    await until('m08', (x) => x && x.stepId === 'm08.s2');
    await point('m08_s2_engine_delivered', { expect: { id: 'm08', stepId: 'm08.s2' } });
    a = await act();
    await near(a.target, 30);
    await until('m08', (x) => x && x.stepId === 'm08.s3'); // שוקי מגיע עם הבלמים
    await until('m08', (x) => x && x.stepId === 'm08.s4' && x.phase === 'work'); // ההרכבה ביד
    await step(130); // המכסה נפתח
    await G.page.keyboard.down('KeyF'); await step(100); // באמצע הנמכת המנוע (השליטה נעולה)
    await point('m08_s3_mid_install', { drift: 30, expect: { id: 'm08', stepId: 'm08.s4' }, after: async (A, B, C) => {
      // אחרי G — ההרכבה מתחילה שוב ומסתיימת; השליטה חוזרת
      await G.page.keyboard.up('KeyF');
      G.bolts = 0;
      await until('m08', (x) => x && x.stepId === 'm08.s5');
      const D = await snap();
      row('m08_s3_mid_install', 'אחרי החידוש: ההרכבה הסתיימה והשליטה חזרה', D.ctl === true && D.active && D.active.stepId === 'm08.s5', `${D.active && D.active.stepId} ctl=${D.ctl}`);
    } });
    // השדרוג על הרכב (הקפה): נשמר ב-vehicles.save → upg
    const upg = async () => { const s = await save('upg'); const l = (s.json && s.json.systems && s.json.systems.vehicles && s.json.systems.vehicles.list) || []; return l[0] ? l[0].upg : null; };
    const u1 = await upg();
    log(`   השדרוג על הרכב אחרי ההתקנה: ${JSON.stringify(u1)} · economy.up=${JSON.stringify((await snap()).up)}`);
    // יציאה וכניסה לרכב
    const vid0 = (await snap()).vid;
    await tap('use'); await step(90); await G.enterVehicle(vid0); await step(30);
    const u2 = await upg();
    row('m08_s4_upgrade', 'השדרוג שהותקן נשאר אחרי יציאה וכניסה לרכב', u1 && u2 && u2.engine >= 1 && u2.brakes >= 1, `אחרי ההתקנה ${JSON.stringify(u1)} → אחרי F/F ${JSON.stringify(u2)}`);
    await until('m08', (x) => x && x.phase === 'count');
    await until('m08', (x) => x && x.phase === 'run');
    for (let k = 0; k < 2; k++) { const t = (await act()).target; await G.driveTo({ x: t.x, z: t.z }, { speed: 30, race: true }); }
    await point('m08_s4_mid_lap', { expect: { id: 'm08', stepId: 'm08.s5' } });
    await complete();
    await step(60);
    await point('m08_done_before_m09', { noG: true, after: async (A, B) => {
      row('m08_done_before_m09', 'm08 גמורה + garage_upgrades + shabtai_joined', B.done.includes('m08') && B.unlocked.includes('garage_upgrades') && B.flags.shabtai_joined === true);
      const u3 = await upg();
      row('m08_done_before_m09', 'השדרוג של שבתאי (מנוע ובלמים) נשאר על הרכב אחרי טעינה', u3 && u3.engine >= 1 && u3.brakes >= 1, `upg=${JSON.stringify(u3)} economy.up=${JSON.stringify(B.up)}`);
    } });
  }
  // ============ m09 ============
  if (ONLY.includes('m09')) {
    if (!ONLY.includes('m08')) await ev(() => { const M = window.__TC3D.api('missions'); for (const id of ['m06', 'm07', 'm08']) { M.start(id, { force: true }); window.__TC3D.step(5); M.complete(); } });
    await waitAvail('m09');
    await gTo('m09');
    let a = await act();
    await near(a.target, 30);
    await until('m09', (x) => x && x.stepId === 'm09.s2');
    await step(300);
    await point('m09_s2_mid_talk', { expect: { id: 'm09', stepId: 'm09.s2' } });
    await until('m09', (x) => x && x.stepId === 'm09.s4'); // s3 — גדעון קורא אחריך; s4 — הנסיעה חזרה
    a = await act();
    await near(a.target, 120);
    await point('m09_s3_return', { expect: { id: 'm09', stepId: 'm09.s4' } });
    a = await act();
    await near(a.target, 10);
    await runActive(G, 'm09', {});
    row('m09', 'm09 הסתיימה אחרי החידוש', (await snap()).done.includes('m09'));
  }
  // ============ m10 ============
  if (ONLY.includes('m10')) {
    if (!ONLY.includes('m09')) await ev(() => { const M = window.__TC3D.api('missions'); for (const id of ['m06', 'm07', 'm08', 'm09']) { M.start(id, { force: true }); window.__TC3D.step(5); M.complete(); } });
    await waitAvail('m10');
    await ev(() => window.__TC3D.setTime(10));
    await gTo('m10');
    let a = await act();
    await near(a.target, 30);
    await until('m10', (x) => x && x.stepId === 'm10.s2');
    await step(900); // באמצע סצנת האגדה (כ-50 שנ')
    await point('m10_s2_mid_legend', { expect: { id: 'm10', stepId: 'm10.s2' } });
    await until('m10', (x) => x && x.stepId === 'm10.s3');
    await step(200);
    await point('m10_s2_mid_talk', { expect: { id: 'm10', stepId: 'm10.s3' } });
    // במקום ההמתנה ללילה: השמש שוקעת מול העיניים (lapse)
    await until('m10', (x) => x && x.stepId === 'm10.s4');
    await step(240);
    await point('m10_s3_waiting_day', { expect: { id: 'm10', stepId: 'm10.s4' } });
    await until('m10', (x) => x && x.stepId === 'm10.s5');
    a = await act();
    log(`   m10 אחרי השקיעה: ${a && a.stepId} "${a && a.objective}"`);
    await point('m10_night', { expect: { id: 'm10', stepId: 'm10.s5' }, after: async (A, B, C) => {
      row('m10_night', 'אחרי טעינה בלילה: עדיין לילה', B.tod >= 20.5 || B.tod < 5, `tod=${B.tod}`);
    } });
    a = await act();
    if (a && a.target) await near(a.target, 8);
    const r = await runActive(G, 'm10', {});
    row('m10', 'm10 הסתיימה אחרי החידוש (בלילה)', r.completed);
    await step(120);
    await point('ch2_done', { noG: true, after: async (A, B) => {
      row('ch2_done', 'הפרק גמור: m06–m10 + chapter_done=2 + legend_heard', ['m06', 'm07', 'm08', 'm09', 'm10'].every((id) => B.done.includes(id)) && B.flags.chapter_done === 2 && B.flags.legend_heard === true, JSON.stringify(B.flags));
    } });
    // (השמירה 'old' נוצרת בבלוק של m06 — בלי m06 ב---only אין מה לטעון)
    if (ONLY.includes('m06')) {
      // טעינה של שמירה ישנה (לפני m06) באותו משחק — כמו "טען" בטלפון: ה-unlock והשדרוגים של הפרק לא "דולפים"
      const lo = await load('old');
      await step(60);
      const O = await snap();
      log(`   טעינת השמירה הישנה (לפני m06): ${lo.ok} · done=${O.done} · unlocked=${O.unlocked} · up=${JSON.stringify(O.up)}`);
      row('old_save', 'שמירה ישנה (לפני m06) נטענה: m06–m10 לא גמורות', lo.ok && !O.done.includes('m06') && !O.done.includes('m10'));
      row('old_save', 'ה-unlock של פרק 2 לא נשארים אחרי טעינת שמירה ישנה', !O.unlocked.some((u) => ['jobs:races', 'jobs:ambulance', 'garage_upgrades'].includes(u)), `unlocked=${O.unlocked}`);
      row('old_save', 'הדגלים של פרק 2 התאפסו', !O.flags.shuki_joined && O.flags.chapter_done !== 2, JSON.stringify(O.flags));
    }
  }
} catch (e) {
  console.error(e);
  ok('בלי חריגה', false, e.message);
}
const se = await G.sysErrors();
ok('אין שגיאות מערכת', !se.length, se.join(' | '));
ok('אין שגיאות בקונסול', !G.errors.length, G.errors.slice(0, 3).join(' | '));
console.log('\nטבלת שמירה/טעינה:');
for (const r of table) console.log(`  ${r.pass ? '✓' : '✗'} ${r.pt} · ${r.what}${r.info ? ' — ' + r.info : ''}`);
console.log('\nזמני שמירה/טעינה (מ"ש):');
for (const p of perfSL) console.log(`  ${p.pt}: שמירה ${p.save} · טעינה ${p.load} · פריים ראשון אחרי הטעינה ${p.firstFrame}`);
fs.writeFileSync(path.join(OUT, 'saveload.json'), JSON.stringify({ table, perfSL, notes: G.notes }, null, 1));
await G.close(); await browser.close();
process.exit(summary() ? 1 : 0);
