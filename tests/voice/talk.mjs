#!/usr/bin/env node
// בדיקת שיחות וקול (r3-voice). שימוש: node tests/voice/talk.mjs [--no-build] [--headed] [--only=1,2,…]  (‏--only — רק החלקים האלה, 1–7; ‏--case=m17 — חלק 2, משימה אחת)
//  1. שיחה פנים אל פנים של 4 שורות, כשקול אחר (שיחת טלפון ארוכה) כבר מתנגן: אף שורה לא נזרקת — כל 4 הקולות מתחילים
//     ונגמרים, השיחה נגמרת רק אחרי הקול האחרון, ואין שני קולות (ערוץ הדיאלוג) מתנגנים בבת אחת.
//  2. שורה "בטלפון / בקשר / מרחוק" (m17.s3 גדעון, m20.s4 שבתאי, m24.s2) — לא נוצרת דמות מול יוסף, והשיחה נשמעת ונגמרת.
//  3. דובר נכון (m26.s2, ראש העיר): הדמות שבסצנה מזיזה את הפה רק בשורות שלה — לא בשורות של ריבי, גדעון, אלון.
//  4. "הגענו" (סוף m01) לא נופלת על הפתיח של m02: השיחה עם זאב מתחילה רק אחרי שהשורה נגמרה (CH1-11).
//  5. שורות הנסיעה של זאב (m01.s3) — רק אחרי שנכנסים לטנדר (CH1-10).
//  6. כישלון באמצע שיחה: השיחה נעצרת והקול שלה נעצר.
//  7. רדיו דולק (הקשר שמע אמיתי, ברכב, "קול טורבו") + שיחת משימה: אף פעם לא שני דוברים יחד (מעקב אחרי כל מקורות הקול —
//     overlap_lib.mjs), והרדיו חוזר אחרי השיחה.
//  --measure: m01–m10 ברצף בזמן אמיתי עם רדיו — כמה פעמים שני קולות נשמעו יחד (היעד 0). ‏--measure-only — רק המדידה.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { openAudio, intoCar, idle, runMissions } from './overlap_lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const STORY = [1, 2, 3, 4, 5, 6].flatMap((n) => JSON.parse(fs.readFileSync(path.join(ROOT, `data/story/missions_ch${n}.json`), 'utf8')).missions);
const mission = (id) => STORY.find((m) => m.id === id);
// כל השורות של שלב (גם say ושיחות של שלב במה)
const stepLines = (s) => [...(s.lines || []), ...((s.say || {}).lines || []), ...Object.values(s.talk || {}).flatMap((t) => t.lines || [])];
// השלבים נמצאים לפי סוג ותוכן, לא לפי מספר קבוע
const stepOf = (id, what, pred) => {
  const steps = mission(id).steps, from = steps.findIndex(pred);
  if (from < 0) throw new Error(`${id}: לא נמצא שלב — ${what}`);
  return { id, from, step: steps[from], at: steps[from].type };
};
const REMOTE_NOTE = /בטלפון|בקשר|בשידור|מרחוק|ברדיו/; // כמו במשחק
const remote = (l) => REMOTE_NOTE.test(l.note || '');
const S01 = stepOf('m01', 'שיחה', (s) => s.type === 'talk');
const S01D = stepOf('m01', 'נסיעה בטנדר עם שורות', (s) => s.type === 'drive_to' && s.vehicle && s.say);
const S02 = stepOf('m02', 'שיחה', (s) => s.type === 'talk');
const S26 = stepOf('m26', 'במה עם שורות של ראש העיר', (s) => stepLines(s).some((l) => l.char === 'mayor' && !remote(l)));
const LINES = S01.step.lines.slice(0, 4).map((l) => ({ id: l.id, char: l.char, text: l.text }));
// חלק 2: מי שאסור שייווצר מול יוסף. near — הדמות שייכת לסצנה (גדעון עומד על הרציף ומדבר בטלפון): מותרת רק רחוק ממנו
const REMOTE = [
  { ...stepOf('m17', 'האזנה', (s) => s.type === 'dock_listen'), chars: ['gideon'], near: 4 },
  { ...stepOf('m20', 'התיבה על המזח', (s) => s.type === 'pier_chest'), chars: ['shabtai'] },
  { ...stepOf('m24', 'במה עם שורות בטלפון', (s) => stepLines(s).some(remote) && s.type === 'scene'), chars: ['shabtai', 'gideon'] },
].map(({ step, at, ...c }) => ({ ...c, want: stepLines(step).filter(remote).map((l) => l.id) }));
const MAYOR = Object.fromEntries(stepLines(S26.step).map((l) => [l.id, l.char]));

const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ headless: !argv.includes('--headed'), args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const MEASURE_ONLY = argv.includes('--measure-only');
const onlyArg = argv.find((a) => a.startsWith('--only='));
const ONLY = onlyArg ? new Set(onlyArg.slice(7).split(',').map(Number)) : null;
const want = (n) => !ONLY || ONLY.has(n);
const CASE = (argv.find((a) => a.startsWith('--case=')) || '').slice(7); // חלק 2: משימה אחת
const page = await browser.newPage({ viewport: { width: 192, height: 108 }, deviceScaleFactor: 1 });
page.setDefaultTimeout(240000);
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

try {
  if (!MEASURE_ONLY && [1, 2, 3, 4, 5, 6].some(want)) await logic();
  if (!MEASURE_ONLY && want(7)) await radioCheck();
  if (argv.includes('--measure') || MEASURE_ONLY) await measure();
} finally {
  await browser.close();
  server.close && server.close();
}
const bad = results.filter((r) => !r.pass);
console.log(`\n${results.length - bad.length}/${results.length} עברו`);
process.exit(bad.length ? 1 : 0);

// ---------- 7. רדיו + שיחת משימה ----------
async function radioCheck() {
  const { page: pg, errors: er } = await openAudio(browser, server.url + '?test=missions&kt');
  await intoCar(pg);
  await idle(pg, 6, 'radio');
  const before = await pg.evaluate(() => window.__ov.count);
  const r = await runMissions(pg, ['m03'], { maxSec: 120 });
  // אחרי השיחה: הרדיו חוזר (רמת הרדיו, או קול של התחנה)
  await idle(pg, 8, 'after');
  const back = await pg.evaluate(() => { const a = window.__TC3D.state().audio || {}; return { radio: (a.level || {}).radio, rad: window.__ov.rad.size, station: a.station, speaking: a.speaking }; });
  ok('7: רדיו + שיחת משימה — אין שני דוברים יחד', r.count - before === 0 && r.count === 0, JSON.stringify({ count: r.count, sec: r.sec, log: r.log.slice(0, 4) }));
  ok('7: הרדיו חוזר אחרי השיחה', back.station === 'kol_turbo' && !back.speaking && ((back.radio != null && back.radio > -60) || back.rad > 0), JSON.stringify(back));
  ok('7: אין שגיאות', !er.length, er.slice(0, 2).join(' | '));
  await pg.close();
}

// ---------- מדידה: m01–m10 ----------
async function measure() {
  const { page: pg } = await openAudio(browser, server.url + '?test=missions&kt');
  await intoCar(pg);
  await idle(pg, 5, 'radio');
  const ids = ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'm10'];
  const r = await runMissions(pg, ids, { maxSec: 300 });
  console.log('מדידה m01–m10: ' + JSON.stringify({ overlaps: r.count, seconds: r.sec, perMission: r.perMission }));
  for (const l of r.log) console.log('  חפיפה: ' + JSON.stringify(l));
  fs.writeFileSync(path.join(process.env.TC3D_SHOTS || '/tmp', 'voice_measure.json'), JSON.stringify(r, null, 1));
  await pg.close();
}

async function logic() {
  await page.goto(server.url + '?test=missions');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 120000 });
  await page.evaluate(() => {
    const T = window.__TC3D;
    // יומן אירועים: קוראים את ההיסטוריה אחרי כל צעד (בלי כפילויות לפי seq)
    let last = (T.events(1)[0] || { seq: 0 }).seq;
    window.__log = [];
    window.__pull = () => { for (const e of T.events(300)) if (e.seq > last) { last = e.seq; window.__log.push({ type: e.type, p: e.payload || {}, step: window.__k || 0 }); } };
    window.__run = (n, each) => { for (let i = 0; i < n; i++) { T.step(1); window.__k = (window.__k || 0) + 1; window.__pull(); if (each && each(i) === true) return i; } return n; };
    // כמו __run, אבל 4 צעדי משחק לכל ציור (סצנות ארוכות — פי 4 מהר יותר בציור בתוכנה)
    window.__run4 = (n, each) => { for (let i = 0; i < n; i++) { T.stepOnly(4); window.__k = (window.__k || 0) + 4; window.__pull(); if (each(i) === true) return i; } return n; };
    // קולות דיאלוג (לא רדיו) שמתנגנים יחד — המקסימום
    window.__overlap = (log) => { const on = new Set(); let max = 0; for (const e of log) { if (e.type === 'audio:voice-start' && e.p.channel !== 'radio') { on.add(e.p.id); max = Math.max(max, on.size); } if (e.type === 'audio:voice-end') on.delete(e.p.id); } return max; };
    window.__foot = () => { const P = T.api('player'); if (P.vehicle()) { P.exit(); window.__run(40); } };
    // שחקן פשוט: כשאין דיבור — הולך לסמן ולוחץ E / F (E בזמן דיבור היה מדלג על השורות)
    let own = null;
    window.__speech = () => { const on = new Set(); for (const e of window.__log) { if (e.type === 'audio:voice-start' && e.p.channel !== 'radio') on.add(e.p.id); if (e.type === 'audio:voice-end') on.delete(e.p.id); } return on.size > 0; };
    window.__bot = (i) => {
      const M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), a = M.active();
      if (!a || a.intro || a.locked || a.scene || i % 8 || T.api('npc').conversing() !== null || window.__speech()) return;
      if (a.need === 'foot') { window.__foot(); return; }
      if (a.need) {   // רכב אחד לכל היותר — לא חדש בכל צעד
        if (!a.needVid && !(own && V.get(own))) { const p = P.position(); own = V.spawn('minivan', { x: p.x + 4, z: p.z, heading: 0 }); }
        const v = V.get(a.needVid || own);
        if (v && !P.vehicle()) { P.teleport(v.x + 2, v.z, 0); T.step(3); P.enter(v.id || a.needVid || own); T.step(30); }
        return;
      }
      if (a.target) { window.__foot(); P.teleport(a.target.x + 0.3, a.target.z + 0.3, 0); T.step(5); }
      M.trigger('interact');
    };
  });

  // ---------- 1. ארבע שורות, כשקול אחר כבר מתנגן ----------
  if (want(1)) {
    const r1 = await page.evaluate((LINES) => {
      const T = window.__TC3D, N = T.api('npc'), A = T.api('audio'), W = T.api('world'), P = T.api('player'), M = T.api('missions');
      window.__run(30);
      if (M.active()) M.abort();
      window.__foot();
      const z = W.poi('garage_turbo'); P.teleport(z.x + 6, z.z + 6, 0); window.__run(20);
      window.__log = [];
      // שיחת טלפון ארוכה (כמו תור ה-comms) — מתחילה לפני השיחה
      const busyId = A.say('rivi', 'יוסף, רגע לפני שאתה מתחיל: יש לי שלוש עבודות על המסך, שתיים מהן דחופות, ואחת — של לקוח שמתלונן כבר מהבוקר.', {});
      window.__run(2);
      const h = N.converse('zeev', LINES);
      const n = window.__run(6000, () => N.conversing() === null);
      const log = window.__log;
      const lineEv = log.filter((e) => e.type === 'npc:line');
      const vids = lineEv.map((e) => e.p.voice).filter(Boolean);
      const started = vids.filter((v) => log.some((e) => e.type === 'audio:voice-start' && e.p.id === v));
      const endIdx = log.findIndex((e) => e.type === 'npc:converse-end');
      const endedBefore = vids.filter((v) => { const i = log.findIndex((e) => e.type === 'audio:voice-end' && e.p.id === v); return i >= 0 && i < endIdx; });
      const busyEnd = log.findIndex((e) => e.type === 'audio:voice-end' && e.p.id === busyId);
      const firstConvStart = log.findIndex((e) => e.type === 'audio:voice-start' && e.p.id === vids[0]);
      const endEv = log[endIdx];
      return { steps: n, done: !!(h && h.done), lines: lineEv.length, vids: vids.length, started: started.length, endedBefore: endedBefore.length,
        waitedForBusy: busyEnd >= 0 && firstConvStart > busyEnd, cancelled: endEv ? endEv.p.cancelled : null, overlap: window.__overlap(log) };
    }, LINES);
    ok('1: השיחה נגמרה (לא בוטלה)', r1.done && r1.cancelled === false, JSON.stringify(r1));
    ok('1: 4 שורות, לכל אחת קול', r1.lines === 4 && r1.vids === 4, `${r1.lines}/${r1.vids}`);
    ok('1: כל 4 הקולות התחילו (אף שורה לא נזרקה מהתור)', r1.started === 4, String(r1.started));
    ok('1: השיחה נגמרה רק אחרי שכל הקולות נגמרו', r1.endedBefore === 4, String(r1.endedBefore));
    ok('1: השורה הראשונה חיכתה לסוף שיחת הטלפון', r1.waitedForBusy);
    ok('1: אין שני קולות מתנגנים בבת אחת', r1.overlap <= 1, String(r1.overlap));
  }

  // ---------- 2. שורות מרחוק — בלי דמות מול יוסף ----------
  if (want(2)) {
    // כל משימה ב-evaluate נפרד: אם משהו נתקע, רואים איזו
    const r2 = [];
    for (const c of REMOTE.filter((x) => !CASE || x.id === CASE)) { r2.push(await page.evaluate((c) => {
      const T = window.__TC3D, N = T.api('npc'), M = T.api('missions'), P = T.api('player');
      if (M.active()) M.abort();
      window.__foot(); window.__run(10);
      for (const id of N.list()) N.despawn(id);
      window.__log = [];
      let conv = false, spawned = false, minD = null, last = null;
      M.start(c.id, { force: true, from: c.from });
      const n = window.__run4(1500, (i) => {
        const a = M.active();
        if (!a || a.index > c.from) return true;
        last = { index: a.index, need: a.need || '', objective: a.objective };
        if (N.conversing() !== null) conv = true;
        for (const ch of c.chars) {
          const g = N.get(ch); if (!g) continue;
          const p = P.position(), d = Math.round(Math.hypot(g.x - p.x, g.z - p.z) * 10) / 10;
          minD = minD === null ? d : Math.min(minD, d);
          if (!c.near || d < c.near) spawned = true;
        }
        window.__bot(i);
        return false;
      });
      const heard = window.__log.filter((e) => e.type === 'audio:voice-start').map((e) => e.p.lineId || '');
      const missing = c.want.filter((id) => !heard.some((h) => h === id || h === id + 'b'));
      const out = { id: c.id, conv, spawned, minD, next: n < 1500, steps: n, voices: heard.length, missing, last, overlap: window.__overlap(window.__log) };
      if (M.active()) M.abort();
      return out;
    }, c));
      console.log('  … ' + JSON.stringify(r2[r2.length - 1]));
    }
    for (const r of r2) {
      ok(`2: ${r.id} — אין שיחה פנים אל פנים ואין דמות מול יוסף`, !r.conv && !r.spawned, JSON.stringify(r));
      ok(`2: ${r.id} — השורות נשמעו והשלב ממשיך`, r.next && r.voices > 0 && !r.missing.length, JSON.stringify(r));
      ok(`2: ${r.id} — אין שני קולות בבת אחת`, r.overlap <= 1, String(r.overlap));
    }
  }

  // ---------- 3. דובר נכון: ראש העיר רק בשורות שלו ----------
  if (want(3)) {
    const r3 = await page.evaluate(({ from, who }) => {
      const T = window.__TC3D, N = T.api('npc'), M = T.api('missions');
      if (M.active()) M.abort();
      window.__foot(); window.__run(10);
      window.__log = [];
      M.start('m26', { force: true, from });
      let cur = null, curV = null, seen = 0, present = false, mayorLines = 0, mayorTalk = 0, others = 0;
      const wrong = [];
      const n = window.__run4(3000, (i) => {
        // מי מדבר עכשיו — לפי הקול (שלב במה: בלי npc:line)
        for (; seen < window.__log.length; seen++) {
          const e = window.__log[seen];
          if (e.type === 'audio:voice-start' && who[e.p.lineId]) { cur = who[e.p.lineId]; curV = e.p.id; if (cur === 'mayor') mayorLines++; else if (cur !== 'yosef') others++; }
          if (e.type === 'audio:voice-end' && e.p.id === curV) { cur = null; curV = null; }
        }
        const g = N.get('mayor');
        if (g) present = true;
        if (g && g.talking && cur) { if (cur !== 'mayor') wrong.push(cur); else mayorTalk++; }
        const a = M.active();
        if (!a || a.index > from) return true;
        window.__bot(i);
        return false;
      });
      const a = M.active();
      const last = a ? { index: a.index, objective: a.objective } : null;
      if (M.active()) M.abort();
      return { present, mayorLines, mayorTalk, others, wrong: [...new Set(wrong)], steps: n, last };
    }, { from: S26.from, who: MAYOR });
    ok('3: m26 — ראש העיר בסצנה', r3.present, JSON.stringify(r3));
    ok('3: m26 — ראש העיר מדבר בשורות שלו', r3.mayorLines > 0 && r3.mayorTalk > 0, JSON.stringify(r3));
    ok('3: m26 — ראש העיר לא מזיז את הפה בשורות של אחרים', r3.others > 0 && !r3.wrong.length, JSON.stringify(r3));
  }

  // ---------- 4. "הגענו" לא נופלת על הפתיח של m02 ----------
  if (want(4)) {
    const r4 = await page.evaluate(({ from, from2, arriveId, introId }) => {
      const T = window.__TC3D, N = T.api('npc'), M = T.api('missions'), P = T.api('player'), W = T.api('world');
      if (M.active()) M.abort();
      window.__foot();
      const z = W.poi('garage_turbo'); P.teleport(z.x + 6, z.z + 6, 0); window.__run(20);
      window.__log = [];
      M.start('m01', { force: true, from }); window.__run(10);
      M.complete(); window.__run(2);
      M.start('m02', { force: true, from: from2 });
      let convAt = -1;
      window.__run(3000, () => { if (convAt < 0 && N.conversing() !== null) convAt = window.__k; return convAt >= 0; });
      window.__run(30);
      const log = window.__log;
      const arrive = log.find((e) => e.type === 'audio:voice-start' && e.p.lineId === arriveId);
      const arriveEnd = arrive ? log.find((e) => e.type === 'audio:voice-end' && e.p.id === arrive.p.id) : null;
      const intro = log.find((e) => e.type === 'audio:voice-start' && e.p.lineId === introId);
      const out = { arrive: !!arrive, arriveEndStep: arriveEnd ? arriveEnd.step : null, convAt, introStep: intro ? intro.step : null, overlap: window.__overlap(log) };
      if (M.active()) M.abort();
      return out;
    }, { from: S01D.from, from2: S02.from, arriveId: mission('m01').outro.lines[0].id, introId: S02.step.lines[0].id });
    ok('4: "הגענו" נשמעה', r4.arrive, JSON.stringify(r4));
    ok('4: הפתיח של m02 (שיחה עם זאב) מתחיל רק אחרי ש"הגענו" נגמרה', r4.arriveEndStep != null && r4.convAt >= r4.arriveEndStep && (r4.introStep == null || r4.introStep >= r4.arriveEndStep), JSON.stringify(r4));
    ok('4: אין שני קולות בבת אחת', r4.overlap <= 1, String(r4.overlap));
  }

  // ---------- 5. שורות הנסיעה של זאב — רק בטנדר ----------
  if (want(5)) {
    const r5 = await page.evaluate(({ from, lineId }) => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
      if (M.active()) M.abort();
      window.__foot();
      window.__log = [];
      M.start('m01', { force: true, from });
      window.__run(400);
      const early = window.__log.some((e) => e.type === 'audio:voice-start' && e.p.lineId === lineId);
      const a = M.active();
      let entered = false;
      if (a && a.need) {
        const vid = a.needVid; const v = vid && V.get(vid);
        if (v) { P.teleport(v.x + 2, v.z, 0); T.step(3); P.enter(vid); window.__run(40); entered = !!P.vehicle(); }
      }
      window.__run(400);
      const later = window.__log.some((e) => e.type === 'audio:voice-start' && e.p.lineId === lineId);
      const out = { needed: !!(a && a.need), early, entered, later };
      if (M.active()) M.abort();
      return out;
    }, { from: S01D.from, lineId: S01D.step.say.lines[0].id });
    ok('5: m01.s3 — ברגל: זאב לא מתחיל את שורות הנסיעה', r5.needed && !r5.early, JSON.stringify(r5));
    ok('5: m01.s3 — בטנדר: השורות מתחילות', r5.entered && r5.later, JSON.stringify(r5));
  }

  // ---------- 6. כישלון באמצע שיחה ----------
  if (want(6)) {
    const r6 = await page.evaluate((from) => {
      const T = window.__TC3D, N = T.api('npc'), M = T.api('missions'), P = T.api('player'), W = T.api('world');
      if (M.active()) M.abort();
      window.__foot();
      const z = W.poi('garage_turbo'); P.teleport(z.x + 6, z.z + 6, 0); window.__run(20);
      window.__log = [];
      M.start('m02', { force: true, from });
      let vid = null;
      window.__run(3000, () => { const s = window.__log.filter((e) => e.type === 'npc:line'); if (s.length >= 2 && N.conversing() !== null) { vid = s[s.length - 1].p.voice; return true; } return false; });
      M.fail('fail');
      window.__run(5);
      const ended = !!vid && window.__log.some((e) => e.type === 'audio:voice-end' && e.p.id === vid);
      return { vid, conv: N.conversing(), ctl: P.controlEnabled(), ended };
    }, S02.from);
    ok('6: כישלון באמצע שיחה — השיחה נעצרת, השליטה חוזרת והקול נעצר', r6.vid && r6.conv === null && r6.ctl && r6.ended, JSON.stringify(r6));
  }

  const sys = await page.evaluate(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k]) => k));
  ok('אין שגיאות', !errors.length && !sys.length, errors.slice(0, 2).join(' | ') + sys.join(','));
}
