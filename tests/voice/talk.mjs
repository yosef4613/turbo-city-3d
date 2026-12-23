#!/usr/bin/env node
// בדיקת שיחות וקול (r3-voice). שימוש: node tests/voice/talk.mjs [--no-build] [--headed] [--only=1,2,…]  (‏--only — רק החלקים האלה, 1–7)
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
const STORY = [1, 2, 3, 4, 5].flatMap((n) => JSON.parse(fs.readFileSync(path.join(ROOT, `data/story/missions_ch${n}.json`), 'utf8')).missions);
const mission = (id) => STORY.find((m) => m.id === id);
const m1 = mission('m01');
// השלבים של חלק 2 — לפי מזהה השלב ולא לפי מספר קבוע
const REMOTE = [{ id: 'm17', step: 'm17.s3', char: 'gideon' }, { id: 'm20', step: 'm20.s4', char: 'shabtai' }, { id: 'm24', step: 'm24.s2', char: 'shabtai' }].map((c) => {
  const steps = mission(c.id).steps, from = steps.findIndex((s) => s.id === c.step);
  if (from < 0) throw new Error(`חסר שלב ${c.step}`);
  return { ...c, from, at: steps[from].type === 'inspect' ? steps[from].at : null };
});
const LINES = m1.steps.find((s) => s.id === 'm01.s2').lines.slice(0, 4).map((l) => ({ id: l.id, char: l.char, text: l.text }));

const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ headless: !argv.includes('--headed'), args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const MEASURE_ONLY = argv.includes('--measure-only');
const onlyArg = argv.find((a) => a.startsWith('--only='));
const ONLY = onlyArg ? new Set(onlyArg.slice(7).split(',').map(Number)) : null;
const want = (n) => !ONLY || ONLY.has(n);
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
    // קולות דיאלוג (לא רדיו) שמתנגנים יחד — המקסימום
    window.__overlap = (log) => { const on = new Set(); let max = 0; for (const e of log) { if (e.type === 'audio:voice-start' && e.p.channel !== 'radio') { on.add(e.p.id); max = Math.max(max, on.size); } if (e.type === 'audio:voice-end') on.delete(e.p.id); } return max; };
    window.__foot = () => { const P = T.api('player'); if (P.vehicle()) { P.exit(); window.__run(40); } };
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
    for (const c of REMOTE) r2.push(await page.evaluate((c) => {
      const T = window.__TC3D, N = T.api('npc'), M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), W = T.api('world');
      if (M.active()) M.abort();
      window.__run(10);
      for (const id of N.list()) N.despawn(id);
      // שלב "בדיקה" (inspect): כמו שחקן שכבר הגיע למקום — ליד המקום, ברגל (מרחוק המשחק מבקש קודם לנסוע לשם)
      if (c.at) { const q = W.poi(c.at); window.__foot(); P.teleport(q.x + 6, q.z + 6, 0); window.__run(20); }
      window.__log = [];
      let pressed = false, tried = -100, own = null, conv = false, spawned = false, last = null;
      M.start(c.id, { force: true, from: c.from });
      const n = window.__run(4000, (i) => {
        const a = M.active();
        if (!a) return true;
        last = { index: a.index, need: a.need || '', objective: a.objective };
        if (N.conversing() !== null) conv = true;
        if (N.get(c.char)) spawned = true;
        if (a.index > c.from) return true;
        if (a.need && a.index === c.from) {   // שלב שצריך רכב (או לצאת ממנו) לפני השיחה
          if (a.need === 'foot') window.__foot();
          else {   // רכב אחד לכל היותר — לא חדש בכל צעד
            if (!a.needVid && !own) { const p = P.position(); own = V.spawn('minivan', { x: p.x + 4, z: p.z, heading: 0 }); }
            const vid = a.needVid || own, v = V.get(vid);
            if (v && !P.vehicle()) { P.teleport(v.x + 2, v.z, 0); T.step(3); P.enter(vid); T.step(30); }
          }
        } else if (a.type === 'inspect' && a.index === c.from && !a.intro && !pressed && i - tried >= 30) {
          // הולכים ברגל אל החפץ ולוחצים E — ואז נשמעות השורות (int-205)
          tried = i;
          window.__foot();
          const tg = M.active().target;
          if (tg) { P.teleport(tg.x + 0.8, tg.z + 0.8, 0); T.step(5); }
          pressed = M.trigger('interact');
        }
        return false;
      });
      const voices = window.__log.filter((e) => e.type === 'audio:voice-start').length;
      const out = { id: c.id, conv, spawned, next: n < 4000, steps: n, voices, last, overlap: window.__overlap(window.__log) };
      if (M.active()) M.abort();
      return out;
    }, c));
    for (const r of r2) {
      ok(`2: ${r.id} — אין שיחה פנים אל פנים ואין דמות מול יוסף`, !r.conv && !r.spawned, JSON.stringify(r));
      ok(`2: ${r.id} — השורות נשמעו והשלב ממשיך`, r.next && r.voices > 0, JSON.stringify(r));
      ok(`2: ${r.id} — אין שני קולות בבת אחת`, r.overlap <= 1, String(r.overlap));
    }
  }

  // ---------- 3. דובר נכון: ראש העיר רק בשורות שלו ----------
  if (want(3)) {
    const r3 = await page.evaluate(() => {
      const T = window.__TC3D, N = T.api('npc'), M = T.api('missions');
      if (M.active()) M.abort();
      window.__run(10);
      window.__log = [];
      M.start('m26', { force: true, from: 1 });
      let curChar = null, wrong = [], mayorLines = 0, mayorTalk = 0, others = 0;
      let seen = 0;
      window.__run(6000, () => {
        const ls = window.__log.filter((e) => e.type === 'npc:line');
        if (ls.length > seen) { seen = ls.length; curChar = ls[ls.length - 1].p.char; if (curChar === 'mayor') mayorLines++; else if (curChar !== 'yosef') others++; }
        const st = N.conversing() !== null ? N.get(N.conversing()) : null;
        if (st && curChar) {
          if (st.talking && curChar !== st.id) wrong.push(curChar);
          if (st.talking && curChar === st.id) mayorTalk++;
        }
        const a = M.active();
        return !a || a.index > 1;
      });
      const npc = window.__log.find((e) => e.type === 'npc:converse-start');
      if (M.active()) M.abort();
      return { npc: npc ? npc.p.id : null, mayorLines, mayorTalk, others, wrong: [...new Set(wrong)] };
    });
    ok('3: m26 — ראש העיר בסצנה', r3.npc === 'mayor', JSON.stringify(r3));
    ok('3: m26 — ראש העיר מדבר בשורות שלו', r3.mayorLines > 0 && r3.mayorTalk > 0, JSON.stringify(r3));
    ok('3: m26 — ראש העיר לא מזיז את הפה בשורות של אחרים', r3.others > 0 && !r3.wrong.length, JSON.stringify(r3));
  }

  // ---------- 4. "הגענו" לא נופלת על הפתיח של m02 ----------
  if (want(4)) {
    const r4 = await page.evaluate(() => {
      const T = window.__TC3D, N = T.api('npc'), M = T.api('missions'), P = T.api('player'), W = T.api('world');
      if (M.active()) M.abort();
      window.__foot();
      const z = W.poi('garage_turbo'); P.teleport(z.x + 6, z.z + 6, 0); window.__run(20);
      window.__log = [];
      M.start('m01', { force: true, from: 2 }); window.__run(10);
      M.complete(); window.__run(2);
      M.start('m02', { force: true, from: 0 });
      let convAt = -1;
      window.__run(3000, () => { if (convAt < 0 && N.conversing() !== null) convAt = window.__k; return convAt >= 0; });
      window.__run(30);
      const log = window.__log;
      const arrive = log.find((e) => e.type === 'audio:voice-start' && e.p.lineId === 'm01.15');
      const arriveEnd = arrive ? log.find((e) => e.type === 'audio:voice-end' && e.p.id === arrive.p.id) : null;
      const intro = log.find((e) => e.type === 'audio:voice-start' && e.p.lineId === 'm02.01');
      const out = { arrive: !!arrive, arriveEndStep: arriveEnd ? arriveEnd.step : null, convAt, introStep: intro ? intro.step : null, overlap: window.__overlap(log) };
      if (M.active()) M.abort();
      return out;
    });
    ok('4: "הגענו" נשמעה', r4.arrive, JSON.stringify(r4));
    ok('4: הפתיח של m02 (שיחה עם זאב) מתחיל רק אחרי ש"הגענו" נגמרה', r4.arriveEndStep != null && r4.convAt >= r4.arriveEndStep && (r4.introStep == null || r4.introStep >= r4.arriveEndStep), JSON.stringify(r4));
    ok('4: אין שני קולות בבת אחת', r4.overlap <= 1, String(r4.overlap));
  }

  // ---------- 5. שורות הנסיעה של זאב — רק בטנדר ----------
  if (want(5)) {
    const r5 = await page.evaluate(() => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
      if (M.active()) M.abort();
      window.__foot();
      window.__log = [];
      M.start('m01', { force: true, from: 2 });
      window.__run(400);
      const early = window.__log.some((e) => e.type === 'audio:voice-start' && e.p.lineId === 'm01.08');
      const a = M.active();
      let entered = false;
      if (a && a.need) {
        const vid = a.needVid; const v = vid && V.get(vid);
        if (v) { P.teleport(v.x + 2, v.z, 0); T.step(3); P.enter(vid); window.__run(40); entered = !!P.vehicle(); }
      }
      window.__run(400);
      const later = window.__log.some((e) => e.type === 'audio:voice-start' && e.p.lineId === 'm01.08');
      const out = { needed: !!(a && a.need), early, entered, later };
      if (M.active()) M.abort();
      return out;
    });
    ok('5: m01.s3 — ברגל: זאב לא מתחיל את שורות הנסיעה', r5.needed && !r5.early, JSON.stringify(r5));
    ok('5: m01.s3 — בטנדר: השורות מתחילות', r5.entered && r5.later, JSON.stringify(r5));
  }

  // ---------- 6. כישלון באמצע שיחה ----------
  if (want(6)) {
    const r6 = await page.evaluate(() => {
      const T = window.__TC3D, N = T.api('npc'), M = T.api('missions'), P = T.api('player'), W = T.api('world');
      if (M.active()) M.abort();
      window.__foot();
      const z = W.poi('garage_turbo'); P.teleport(z.x + 6, z.z + 6, 0); window.__run(20);
      window.__log = [];
      M.start('m02', { force: true, from: 0 });
      let vid = null;
      window.__run(3000, () => { const s = window.__log.filter((e) => e.type === 'npc:line'); if (s.length >= 2 && N.conversing() !== null) { vid = s[s.length - 1].p.voice; return true; } return false; });
      M.fail('fail');
      window.__run(5);
      const ended = !!vid && window.__log.some((e) => e.type === 'audio:voice-end' && e.p.id === vid);
      return { vid, conv: N.conversing(), ctl: P.controlEnabled(), ended };
    });
    ok('6: כישלון באמצע שיחה — השיחה נעצרת, השליטה חוזרת והקול נעצר', r6.vid && r6.conv === null && r6.ctl && r6.ended, JSON.stringify(r6));
  }

  const sys = await page.evaluate(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k]) => k));
  ok('אין שגיאות', !errors.length && !sys.length, errors.slice(0, 2).join(' | ') + sys.join(','));
}
