#!/usr/bin/env node
// בדיקת מערכת המשימות (missions). שימוש: node tests/missions/missions.mjs [--no-build] [--headed] [--only=a,b,c,d,e,f,g,h,i,j]
//  א) נתונים (Node): כל סוגי השלבים והפעולות מוכרים, כל דמות ב-characters.json, כל שורה ב-QUEUE.json, כל POI קיים,
//     כל נקודה משוערת מוצמדת לכביש/ליבשה (או למים — לסירה), הפעילויות (8 מירוצים, 10 קפיצות, 40 דפים) תקינות.
//  ב) ?test=missions — כל 30 המשימות: start + טלפורט + פעולה לכל שלב עד הסיום, בלי שגיאות.
//  ג) פרק 1 בזרימה מלאה: G ליד נקודת ההתחלה, השלבים לא נגמרים מעצמם, המתנה (delay), שיחה בלי מקום, כישלון ו"נסה שוב",
//     שמירה באמצע פרק וחידוש, פרסים ופתיחות, עד 1+4 זמינות.
//  ד) משימות צד: משלוח, מונית, גרירה, אמבולנס, מירוץ, צילום, קפיצה, דף יומן.
//  ה) ?fallback=missions ו-?failrun=missions — בלי שגיאות.
//  ז) רכב משימה שהושבת: m04 — הגרר נהרס → כישלון "הרכב הושבת" → נסה שוב → גרר שלם → הושלמה; m01 (הדרכה) — הטנדר מתוקן ולא נכשלים.
//  ח) דמויות פנים אל פנים (npc): m01 זאב, m02 זאב בפתיח, m06 שוקי, m07 מנשה — נוצרת, פונה ליוסף, מדברת, נעלמת כשמתרחקים.
//  ו) צילומים (ל-TC3D_SHOTS או scratchpad): עמוד ההתחלה בטרמינל, שער מירוץ, דף יומן.
import os from 'node:os';
import { near8 } from '../../src/shared/north8.js';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT, readJson, loadWorld, makeEnv } from './world_node.mjs';
import { resolvePlace } from '../../src/systems/missions/places.js';
import { stepPlaces, defLines } from '../../src/systems/missions/story.js';
import { STORY_TYPES as BASE_TYPES } from '../../src/systems/missions/steps.js';
// סוגי השלבים של קובצי הפרקים (actions/ch<N>*.js): ב-Node אין import.meta.glob, אז טוענים אותם כאן
const CH_DIR = path.join(ROOT, 'src/systems/missions/actions');
// קובץ פרק שמייבא JSON (ch8_kit.js): Vite עושה את זה לבד, ול-Node צריך להגיד
registerHooks({ load: (url, c, next) => (url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: 'export default ' + fs.readFileSync(new URL(url), 'utf8') } : next(url, c)) });
const STORY_TYPES = [...BASE_TYPES, 'room']; // room — sidestories/act_room.js
// פרק 9: מקומות שבכוונה אינם על כביש. רק השלבים האלה, לפי שם; כל האחרים נבדקים כרגיל
const ON_WATER = new Set(['m44.s1', 'm44.s2', 'm52.s2']), OFF_ROAD = new Set(['m45.s2', 'm48.s1', 'm48.s2', 'm51.s1', 'm51.s2']);
for (const f of fs.readdirSync(CH_DIR).filter((x) => /^ch\d.*\.js$/.test(x) && x !== 'ch34_kit.js')) STORY_TYPES.push(...Object.keys((await import(path.join(CH_DIR, f))).HANDLERS || {}));
const FOOT_ACT = new Set(['take', 'put', 'cable', 'give', 'open', 'search', 'peek', 'show']); // פעולות שניגשים אליהן ברגל — גם כניסה לבניין ברחבה (הקניון)

const argv = process.argv.slice(2);
const ONLY = (argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const run = (k) => !ONLY.length || ONLY.includes(k);
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'missions'));
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

// ---------- א) נתונים ----------
if (run('a')) {
  console.log('— א) נתונים');
  const world = loadWorld();
  const env = makeEnv(world, readJson('data/activities/places.json').places);
  const chars = new Set(readJson('data/story/characters.json').characters.map((c) => c.id));
  const queue = new Set(readJson('data/voices/QUEUE.json').queue.map((q) => q.key));
  const chapters = readJson('data/story/chapters.json').chapters;
  const side = readJson('data/story/side.json');
  const ACTIONS = new Set(['say', 'msg', 'call', 'radio', 'money', 'unlock', 'set_flag']);
  const KINDS = new Set(['call', 'msg', 'radio', 'scene']);
  let n = 0, n9 = 0, badType = [], badAct = [], badChar = [], badLine = [], badPoi = [], badPlace = [], badKind = [];
  const ids = new Set();
  for (const ch of chapters) {
    // פרק שנכתב בכמה קבצים (files): קובץ שעוד לא קיים — מדלגים, כמו story.js
    const all = [ch.file, ...(ch.files || [])].flatMap((f) => { try { return readJson(f).missions; } catch (e) { if (f === ch.file || fs.existsSync(path.join(ROOT, f))) throw e; return []; } }); if (ch.num === 9) n9 = all.length;
    for (const m of all) {
      n++;
      ids.add(m.id);
      for (const a of m.start.after || []) if (!ch || !a.match(/^m\d\d$/)) badType.push(m.id + ' after ' + a);
      if (m.start.at && typeof m.start.at === 'string' && !env.poi(m.start.at)) badPoi.push(m.id + ':' + m.start.at);
      for (const s of m.steps) {
        if (!STORY_TYPES.includes(s.type)) badType.push(s.id + ':' + s.type);
        for (const a of s.onDone || []) if (!ACTIONS.has(a.do)) badAct.push(s.id + ':' + a.do);
        for (const k of ['say', 'onPickup', 'onHalfTime', 'onMid', 'onDamage', 'onLead', 'onBehind', 'onBridge', 'onTooClose', 'onTooFar', 'onFar', 'onStarUp', 'onStarDown', 'failSay']) if (s[k] && s[k].kind && !KINDS.has(s[k].kind)) badKind.push(s.id + ':' + k);
        if (s.type === 'talk' && !KINDS.has(s.kind)) badKind.push(s.id);
        const boat = s.type === 'boat_to' || s.boat || s.vehicleKind === 'boat' || s.winch;
        for (const pl of stepPlaces(s)) {
          if (typeof pl === 'string') { if (!env.poi(pl)) badPoi.push(s.id + ':' + pl); continue; }
          const mode = boat ? 'water' : s.onFoot ? 'foot' : 'road';
          const q = resolvePlace(pl, env, mode);
          if (!q) { badPlace.push(s.id + ' לא נפתרה'); continue; }
          const wet = env.isWater(q.x, q.z);
          if (boat || ON_WATER.has(s.id) ? !wet : wet) badPlace.push(`${s.id} ${pl.label || ''} (${q.x},${q.z}) ${wet ? 'במים' : 'ביבשה'}`);
          const field = q.x > 2280 && q.x < 2640 && q.z > 3400 && q.z < 3520; // רחבות המטוסים: שטח פתוח בלי כבישים
          if (!boat && !ON_WATER.has(s.id) && !OFF_ROAD.has(s.id) && !field && !near8(q.x, q.z)) { /* כפר הנשר: הדרך אליו נסתרת, ולכן לא ברשת הכבישים (shared/north8.js) */ const r = env.net.nearest(q.x, q.z, { maxDist: FOOT_ACT.has(s.type) ? 60 : 30 }); if (!r) badPlace.push(`${s.id} ${pl.label || ''} רחוק מכביש`); }
          if (pl.near) { const a = env.poi(pl.near); if (a && Math.hypot(a.x - q.x, a.z - q.z) > 650) badPlace.push(`${s.id} ${pl.label || ''} רחוק מ-${pl.near}`); }
        }
      }
      for (const a of m.done || []) if (!ACTIONS.has(a.do)) badAct.push(m.id + ':' + a.do);
      // הודעת טקסט (קבוצה עם kind: 'msg') לא נשמעת בקול — לא חייבת להיות בתור ההקלטות
      const texts = new Set();
      (function walk(o) { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (o.kind === 'msg' && Array.isArray(o.lines)) for (const l of o.lines) texts.add(l.id); Object.values(o).forEach(walk); } })(m);
      for (const l of defLines(m)) {
        if (!chars.has(l.char)) badChar.push(l.id + ':' + l.char);
        if (!queue.has(l.id) && !texts.has(l.id)) badLine.push(l.id);
      }
      if (m.giver && !chars.has(m.giver)) badChar.push(m.id + ' giver ' + m.giver);
    }
  }
  for (const l of defLines(side).filter((x) => 'char' in x)) {
    if (!chars.has(l.char)) badChar.push(l.id + ':' + l.char);
    if (!queue.has(l.id)) badLine.push(l.id);
  }
  { const listed = chapters.flatMap((c) => c.missions), gone = listed.filter((id) => !ids.has(id)), odd = [...ids].filter((id) => !listed.includes(id)); ok('56 משימות בתשעה פרקים: פרקים 1–8 שלמים (42), ובפרק 9 רק מה שברשימה', chapters.length === 9 && listed.length === 56 && n - n9 === 42 && !odd.length && gone.every((id) => +id.slice(1) >= 43), `${n} כתובות${gone.length ? ' · עוד לא כתובות: ' + gone.join(', ') : ''}${odd.length ? ' · לא ברשימה: ' + odd.join(', ') : ''}`); }
  ok('כל סוגי השלבים מוכרים למנוע', !badType.length, badType.join(', '));
  ok('כל הפעולות מוכרות (msg/call/radio/money/unlock/set_flag)', !badAct.length, badAct.join(', '));
  ok('כל סוגי קבוצות השורות מוכרים', !badKind.length, badKind.join(', '));
  ok('כל דמות קיימת ב-characters.json', !badChar.length, badChar.slice(0, 8).join(', '));
  ok('כל שורה קיימת בתור ההקלטות (QUEUE.json)', !badLine.length, badLine.length + ' חסרות: ' + badLine.slice(0, 8).join(', '));
  ok('כל POI בסיפור קיים בעולם', !badPoi.length, badPoi.join(', '));
  ok('כל נקודה משוערת הוצמדה: על כביש וביבשה (לסירה — במים), ליד ה-near', !badPlace.length, badPlace.slice(0, 6).join(' | '));
  // הפעילויות
  const races = readJson('data/activities/races.json').races;
  const stunts = readJson('data/activities/stunts.json').stunts;
  const pages = readJson('data/activities/journal.json').pages;
  ok('8 מירוצים, לכל אחד זינוק ונקודות ביקורת', races.length === 8 && races.every((r) => r.start && (r.kind === 'drift' ? r.zone : r.checkpoints.length >= 3)), races.map((r) => `${r.id}:${r.checkpoints.length}`).join(' '));
  ok('נקודות הביקורת על כבישים (חוץ ממסלול ההמראה)', races.every((r) => r.id === 'race_runway' || r.checkpoints.every((c) => env.net.nearest(c.x, c.z, { maxDist: 30 }))));
  ok('מירוצים באורך סביר (≥ 1.5 ק"מ, חוץ מדריפט)', races.every((r) => r.kind === 'drift' || r.length >= 1500), races.map((r) => r.length).join(' '));
  ok('10 קפיצות (+ הרמפה של m14): ביבשה, עם כיוון ואזור נחיתה', stunts.filter((s) => s.kind === 'side').length === 10 && stunts.every((s) => !env.isWater(s.ramp.x, s.ramp.z) && !env.isWater(s.landing.x, s.landing.z) && Number.isFinite(s.ramp.heading)));
  ok('40 דפי יומן, ביבשה, ליד המקום שלהם', pages.length === 40 && pages.every((p) => !env.isWater(p.x, p.z) && Math.hypot(env.poi(p.near).x - p.x, env.poi(p.near).z - p.z) < 320));
  ok('דפים לא חופפים (≥ 30 מ\' זה מזה)', pages.every((p, i) => pages.every((q, j) => i === j || Math.hypot(p.x - q.x, p.z - q.z) >= 30)));
  for (const f of ['races', 'stunts', 'journal', 'places']) ok(`data/activities/${f}.json ≤ 1.3 מ"ב`, fs.statSync(path.join(ROOT, 'data/activities', f + '.json')).size < 1.3e6);
}

// ---------- הדפדפן ----------
const needBrowser = ['b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].some(run);
if (needBrowser) {
  if (!argv.includes('--no-build')) {
    console.log('בונה…');
    const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
    if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
  }
  fs.mkdirSync(SHOTS, { recursive: true });
  const solverSrc = fs.readFileSync(path.join(ROOT, 'tests/missions/solver.js'), 'utf8');
  const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
  const browser = await chromium.launch({ headless: !argv.includes('--headed'), args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  // בדיקות הלוגיקה — בחלון זעיר (כל step מצייר פריים; בציור בתוכנה זה היקר)
  async function open(query, vp = { width: 192, height: 108 }) {
    const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 });
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (/עוברת לגיבוי/.test(m.text())) console.log('  ✗ נפילה:', m.text().slice(0, 1500)); }); // מערכת שנפלה באמצע — לראות למה
    page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
    await page.goto(server.url + query);
    await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });
    await page.addScriptTag({ content: solverSrc });
    return { page, errors };
  }
  const sysErrors = (page) => page.evaluate(() => { const e = window.__TC3D.errors(); return Object.entries(e).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')); });

  try {
    // ---------- ב) כל 30 המשימות ----------
    if (run('b')) {
      console.log('— ב) כל 30 המשימות (?test=missions)');
      const { page, errors } = await open('?test=missions');
      const st0 = await page.evaluate(() => window.__TC3D.statuses().missions);
      ok('המערכת המלאה עלתה (ok)', st0 === 'ok', st0);
      let ids = await page.evaluate(() => window.__TC3D.api('missions').list().filter((m) => m.kind === 'story').map((m) => m.id));
      { const want = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story/chapters.json'), 'utf8')).chapters.reduce((n, c) => n + [c.file, ...(c.files || [])].reduce((a, f) => { try { return a + JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')).missions.length; } catch { return a; } }, 0), 0); ok('list() — כל משימות הסיפור שבנתונים', ids.length === want, `${ids.length} / ${want}`); }
      ids = ids.filter((id) => id <= 'm30'); // פרק 7 הוא משחקונים במקשים: tests/missions/ch7_play.mjs
      const IDS = (argv.find((a) => a.startsWith('--ids=')) || '').slice(6).split(',').filter(Boolean);
      if (IDS.length) ids = IDS;
      let forcedAll = [], repairsAll = [];
      const spikes = [];
      const t0 = Date.now();
      for (const id of ids) {
        const r = await page.evaluate(async (id) => {
          // המערכת עברה לגיבוי באמצע (אין guard) — אומרים למה, במקום "Cannot read properties of undefined"
          const guard = () => { const T = window.__TC3D, g = (T.state().missions || {}).guard; if (!g) throw new Error('missions ' + T.statuses().missions + ' לפני/אחרי ' + id + ': ' + JSON.stringify(T.errors().missions || []).slice(0, 900)); return g; };
          const G0 = guard().total;
          const res = await window.__solveMission(id, {});
          const g = guard();
          res.repairs = (g.total > G0 ? g.repairs.slice(-Math.min(50, g.total - G0)) : []).map((x) => `${x.stepId} ${x.kind}:${x.action}`); // תיקונים של guard.js
          res.maxMs = window.__TC3D.state().missions.maxMs;
          return res;
        }, id);
        spikes.push(id + ':' + r.maxMs);
        repairsAll = repairsAll.concat(r.repairs);
        if (r.repairs.length) console.log(`  תיקונים ב-${id}: ${r.repairs.join(', ')}`);
        forcedAll = forcedAll.concat(r.forced.map((f) => id + ':' + f));
        if (r.stuckAt) console.log(`  נתקעו ב-${id}: ${JSON.stringify(r.stuckAt)}`);
        ok(`${id}: הושלמה (${Math.round(r.ticks / 60)} שנ׳ משחק, ${r.steps.length} מצבים${r.forced.length ? ', כפייה: ' + r.forced.join(',') : ''})`, r.ok && !r.failed.length, r.ok ? '' : r.why + ' ' + r.failed.join(','));
      }
      console.log(`  (${((Date.now() - t0) / 1000).toFixed(1)} שנ׳) · השיא לצעד (מ"ש) לכל משימה: ${spikes.join(' ')}`);
      ok('guard.js: אפס תיקונים במשחק תקין', !repairsAll.length, repairsAll.length + ': ' + repairsAll.join(', '));
      ok('אף שלב לא נפתר בכפייה (trigger force)', !forcedAll.length, forcedAll.join(' '));
      const st = await page.evaluate(() => window.__TC3D.state().missions);
      ok('כל 30 מסומנות done', st.done === ids.length, st.done + '');
      ok('ביצועים: ≤ 0.3 מ"ש לצעד בממוצע', st.avgMs <= 0.3, st.avgMs + ' מ"ש (שיא ' + st.maxMs + ', בסוף ' + st.ms + ')');
      const se = await sysErrors(page);
      ok('אין שגיאות מערכת', !se.length, se.join(' | '));
      ok('אין שגיאות בקונסול', !errors.length, errors.slice(0, 3).join(' | '));
      await page.close();
    }

    // ---------- ג) פרק 1 בזרימה מלאה ----------
    if (run('c')) {
      console.log('— ג) פרק 1 בזרימה מלאה');
      const { page, errors } = await open('?test=missions');
      const r = await page.evaluate(() => {
        const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), EC = T.api('economy');
        const out = {};
        T.step(40);
        out.avail0 = M.available().map((a) => a.id);
        // לא מתחילה מעצמה, גם כשעומדים על הנקודה
        const a0 = M.available()[0];
        P.teleport(a0.x + 3, a0.z, 0);
        T.step(240);
        out.notAuto = M.active() === null;
        // G רחוק — לא מתחיל; G ליד — מתחיל
        P.teleport(a0.x + 300, a0.z, 0);
        T.step(31);
        T.input.tap('mission');
        out.gFar = M.active() === null;
        P.teleport(a0.x + 3, a0.z, 0);
        T.step(31);
        T.input.tap('mission');
        out.gNear = M.active() && M.active().id;
        const m01 = window.__solveMission('m01', { noStart: true, checkWait: true });
        out.m01 = m01.ok;
        out.m01p = m01.premature;
        T.step(31);
        out.avail1 = M.available().map((a) => a.id);
        // m02 ב-garage_turbo (delay 0)
        const a2 = M.available().find((a) => a.id === 'm02');
        if (a2) { P.teleport(a2.x + 2, a2.z, 0); T.step(31); T.input.tap('mission'); }
        const m02 = window.__solveMission('m02', { noStart: true, checkWait: true });
        out.m02 = m02.ok;
        out.flagTeam = M.flag('team_named');
        out.unlockPhone = EC.unlocked('phone_app');
        // m03: delay 20, בלי מקום — מתחילה בשיחה (G בכל מקום)
        T.step(31);
        out.m03early = M.available().some((a) => a.id === 'm03');
        T.step(60 * 21);
        out.m03late = M.available().some((a) => a.id === 'm03');
        out.m03noAt = (M.available().find((a) => a.id === 'm03') || {}).x === null;
        T.input.tap('mission');
        T.step(5);
        out.m03started = M.active() && M.active().id;
        // כישלון: אוספים ונותנים לזמן לעבור
        let g = 0;
        while (M.active() && M.active().intro && g++ < 200) T.step(10);
        // האיסוף אמיתי (MISSIONS_REAL): נוסעים לשוק, יוצאים, מרימים את השלט ומעמיסים — עד שלב הנסיעה (drop)
        window.__solveMission('m03', { noStart: true, untilPhase: 'drop' });
        T.step(20);
        out.m03phase = M.active() && M.active().phase;
        out.m03timeLeft = M.active() && M.active().timeLeft;
        T.step(60 * 245);
        out.m03failed = M.active() === null && T.state().missions.retry === 'm03';
        // נסה שוב (G) — מנקודת הביקורת
        T.step(60);
        T.input.tap('mission');
        T.step(3);
        out.retryActive = M.active() && M.active().id === 'm03' && M.active().index === 0;
        out.m03 = window.__solveMission('m03', { noStart: true }).ok;
        // m04 — שמירה באמצע
        T.step(60 * 31);
        { const p = P.position(); P.teleport(p.x + 250, p.z + 120, 0); T.step(31); }
        T.input.tap('mission');
        T.step(3);
        g = 0;
        while (M.active() && M.active().index < 1 && g++ < 40) {
          const a = M.active();
          if (a.need === 'role' || (a.target && a.target.radius === 4)) {
            const V = T.api('vehicles'); const vid = a.needVid || V.nearest(a.target.x, a.target.z, 5);
            if (P.vehicle()) P.exit(); const v = V.get(vid); P.teleport(v.x + 1, v.z, 0); T.step(1); P.enter(vid);
          }
          T.step(30);
        }
        out.m04idx = M.active() && M.active().index;
        out.saved = T.save('test');
        out.m04 = window.__solveMission('m04', { noStart: true }).ok;
        out.m04done = M.isDone('m04');
        out.loaded = T.load('test');
        T.step(31);
        out.m04afterLoad = !M.isDone('m04') && M.available().some((a) => a.id === 'm04');
        // רחוק מסמני משימות אחרות (G ליד סמן מתחיל אותו) — כאן G עונה לשיחה של m04
        { const p = P.position(); P.teleport(p.x + 250, p.z + 120, 0); T.step(31); }
        T.input.tap('mission');
        T.step(3);
        out.resumeIdx = M.active() && M.active().index;
        out.m04b = window.__solveMission('m04', { noStart: true }).ok;
        T.step(60 * 61);
        { const p = P.position(); P.teleport(p.x + 250, p.z + 120, 0); T.step(31); }
        T.input.tap('mission');
        T.step(3);
        out.m05 = window.__solveMission('m05', { noStart: true, checkWait: true }).ok;
        T.step(40);
        out.chapterDone = M.flag('chapter_done');
        out.unlocks = ['jobs:delivery', 'jobs:taxi', 'jobs:tow', 'phone_app', 'garage_save'].filter((f) => !EC.unlocked(f));
        out.money = EC.money();
        out.progress = M.progress();
        const av = M.available();
        out.availKinds = av.map((a) => (String(a.id).startsWith('esc_') ? 'room' : a.kind)); // חדרי הבריחה: סמן קבוע לכל חדר, מחוץ למכסת הסיפורים
        out.jobs = M.jobs().filter((j) => j.available).map((j) => j.id);
        out.state = T.state().missions;
        return out;
      });
      ok('בהתחלה זמינה רק m01', JSON.stringify(r.avail0) === '["m01"]', JSON.stringify(r.avail0));
      ok('משימה לא מתחילה מעצמה כשעומדים בנקודה', r.notAuto);
      ok('G רחוק מהנקודה — לא מתחיל', r.gFar);
      ok('G ליד הנקודה — מתחיל את m01', r.gNear === 'm01', r.gNear);
      ok('m01 הושלמה, ואף שלב לא נגמר מעצמו', r.m01 && !r.m01p.length, r.m01p.join(','));
      ok('אחרי m01 — m02 זמינה (והיא היחידה בסיפור)', r.avail1.includes('m02') && r.avail1.filter((x) => /^m\d/.test(x)).length === 1, JSON.stringify(r.avail1));
      ok('m02: הושלמה; דגל team_named; phone_app נפתח', r.m02 && r.flagTeam === true && r.unlockPhone);
      ok('m03: לא זמינה לפני 20 שנ׳, זמינה אחרי', !r.m03early && r.m03late);
      ok('m03: בלי מקום — G בכל מקום עונה לשיחה', r.m03noAt && r.m03started === 'm03', r.m03started);
      ok('m03: איסוף → שלב המסירה עם שעון', r.m03phase === 'drop' && r.m03timeLeft > 200, `${r.m03phase} ${r.m03timeLeft}`);
      ok('m03: נגמר הזמן → כישלון, "נסה שוב" מוכן', r.m03failed);
      ok('נסה שוב (G) — חוזרים לנקודת הביקורת', r.retryActive);
      ok('m03 הושלמה בניסיון השני', r.m03);
      ok('שמירה באמצע m04 (שלב 2)', r.m04idx >= 1 && r.saved, `שלב ${r.m04idx}`);
      ok('טעינה: m04 לא גמורה וזמינה שוב, ממשיכה מהשלב שנשמר', r.m04afterLoad && r.resumeIdx === r.m04idx, `שלב ${r.resumeIdx}`);
      ok('m04 ו-m05 הושלמו', r.m04 && r.m04b && r.m05);
      ok('סוף פרק 1: chapter_done = 1, כל הפתיחות', r.chapterDone === 1 && !r.unlocks.length, 'חסר: ' + r.unlocks.join(','));
      ok('הכסף: 500 + 100 + 150 + 200 + 250 + 600 = 1,800', r.money === 1800, String(r.money));
      // סיפורי צד ('side') — מכסה נפרדת במנוע (OPEN_MAX = 4), מעבר לעבודות ולמירוצים
      ok('עד משימת סיפור אחת + 4 עבודות + 2 סיפורי צד + 4 חדרי בריחה', r.availKinds.filter((k) => k === 'story').length <= 1 && r.availKinds.filter((k) => k !== 'story' && k !== 'side' && k !== 'room').length <= 4 && r.availKinds.filter((k) => k === 'side').length <= 2 && r.availKinds.filter((k) => k === 'room').length <= 4, r.availKinds.join(','));
      ok('עבודות פתוחות: משלוחים, מונית, גרירה', ['delivery', 'taxi', 'tow'].every((j) => r.jobs.includes(j)), r.jobs.join(','));
      ok('בלי הצפה: תור ההודעות קצר', r.state.comms <= 12, String(r.state.comms));
      const se = await sysErrors(page);
      ok('פרק 1: אין שגיאות', !se.length && !errors.length, se.concat(errors).slice(0, 3).join(' | '));
      await page.close();
    }

    // ---------- ד) משימות צד ופעילויות ----------
    if (run('d')) {
      console.log('— ד) משימות צד ופעילויות');
      const { page, errors } = await open('?test=missions');
      const r = await page.evaluate(async () => {
        const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), EC = T.api('economy');
        const out = {};
        T.step(30);
        for (const f of ['jobs:delivery', 'jobs:taxi', 'jobs:tow', 'jobs:ambulance', 'jobs:races', 'jobs:photo', 'stunts', 'journal_pages']) EC.unlock(f);
        for (const id of ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'm10', 'm11', 'm12', 'm13', 'm14', 'm15']) M.start(id, { force: true }) && M.complete();
        T.step(40);
        out.offers = M.available().map((a) => a.id);
        const solveJob = (job) => {
          const before = EC.money();
          if (!M.startJob(job)) return { ok: false, why: 'startJob' };
          const id = M.active().id;
          const res = window.__solveMission(id, { noStart: true });
          return { ok: res.ok, why: res.why, pay: EC.money() - before, forced: res.forced };
        };
        out.delivery = solveJob('delivery');
        out.taxi = solveJob('taxi');
        out.tow = solveJob('tow');
        out.ambulance = solveJob('ambulance');
        out.photo = solveJob('photo');
        out.race = solveJob('races');
        out.raceEv = T.events(300).filter((e) => e.type === 'race:finished').map((e) => e.payload);
        // מירוץ עם הקפות ודריפט
        const forceRace = (id, o) => { M.start(id, { force: true }); const res = window.__solveMission(id, { noStart: true, ...(o || {}) }); return { ok: res.ok, forced: res.forced, why: res.why }; };
        out.track = forceRace('race:race_track');
        // מגרש פתוח באזור הדריפט (≥ 75 מ' מבניינים, מחושב מ-world.json) — במרכז האזור יש מכולות
        out.drift = forceRace('race:drift_port', { driftSpot: { x: 1455, z: 2950 } });
        // משימה 18: נתפסת (police:busted) → כישלון ו"נסה שוב"; ברחת (police:escaped) → הצלחה
        M.start('m18', { force: true });
        let g = 0;
        while (M.active() && M.active().intro && g++ < 100) T.step(10);
        T.step(30);
        out.m18chase = M.active() && M.active().type;
        T.emit('police:busted', { fine: 200, level: 3 });
        T.step(2);
        out.m18busted = !M.active() && T.state().missions.retry === 'm18';
        T.input.tap('mission');
        T.step(2);
        out.m18retry = M.active() && M.active().id === 'm18' && M.active().index === 0;
        g = 0;
        while (M.active() && M.active().intro && g++ < 100) T.step(10);
        T.step(30);
        T.step(70);
        T.api('police').setWanted(0, 'test');
        T.emit('police:escaped', { prev: 3 });
        T.step(900); // אחרי הבריחה — ההודעה של ריבי, ואז השלב הבא
        out.m18escaped = M.active() && M.active().index === 1;
        out.m18 = (await window.__solveMission('m18', { noStart: true })).ok;
        return out;
      });
      { const rooms = r.offers.filter((id) => id.startsWith('esc_')), offers = r.offers.filter((id) => !id.startsWith('esc_')), base = offers.filter((id) => !id.startsWith('ss_')); ok('הצעות הצד אחרי פרק 3 — עד 4 + סיפור, סיפורי צד וחדרי בריחה במכסות משלהם', base.length <= 5 && base.length >= 3 && offers.length - base.length <= 4 && rooms.length <= 4, r.offers.join(',')); }
      for (const k of ['delivery', 'taxi', 'tow', 'ambulance', 'photo', 'race']) ok(`עבודה: ${k} — הושלמה ושולם`, r[k].ok && r[k].pay > 0 && !r[k].forced.length, `${r[k].why || ''} ₪${r[k].pay}${r[k].forced.length ? ' כפייה ' + r[k].forced : ''}`);
      ok('race:finished נפלט (מקום 1)', r.raceEv.some((e) => e.place === 1), JSON.stringify(r.raceEv));
      ok('מירוץ 3 הקפות במסלול', r.track.ok && !r.track.forced.length, r.track.why + ' ' + r.track.forced);
      ok('דריפט בנמל', r.drift.ok, r.drift.why + ' ' + r.drift.forced);
      ok('m18: נתפסת (police:busted) → כישלון ו"נסה שוב"', r.m18chase === 'mall_escape' && r.m18busted && r.m18retry, JSON.stringify([r.m18chase, r.m18busted, r.m18retry]));
      ok('m18: ברחת (police:escaped) → השלב הבא, והמשימה הושלמה', r.m18escaped && r.m18, JSON.stringify([r.m18escaped, r.m18]));
      // קפיצה ודף יומן
      const acts = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/activities/stunts.json'), 'utf8')).stunts.filter((s) => s.kind === 'side');
      const pages = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/activities/journal.json'), 'utf8')).pages;
      const r2 = await page.evaluate(({ st, pg }) => {
        const T = window.__TC3D, P = T.api('player'), EC = T.api('economy');
        const out = {};
        const m0 = EC.money();
        const h = st.ramp.heading;
        // m18 מסתיים עכשיו ברגל (ההוכחות נמסרות לאלון ביד — MISSIONS_REAL) — לקפיצה צריך רכב
        if (!P.vehicle()) { const V = T.api('vehicles'); const pp = P.position(); const vid = V.spawn('sedan', { x: pp.x + 4, z: pp.z, heading: 0 }); T.step(2); P.teleport(pp.x + 2.6, pp.z, 0); T.step(1); if (vid) P.enter(vid); T.step(40); }
        P.teleport(st.ramp.x - Math.sin(h) * 85, st.ramp.z + Math.cos(h) * 85, h);
        T.input.hold('up'); T.input.hold('boost');
        let k = 0;
        while (k++ < 60 && T.state().missions.side.stunts === 0) T.step(10);
        T.input.release('up'); T.input.release('boost');
        out.stunt = T.state().missions.side.stunts;
        { const V = T.api('vehicles'); const v = P.vehicle() && V.get(P.vehicle()); const p = P.position(); out.dbg = v ? [v.type, Math.round((v.damage || 0) * 100), Math.round(v.speed * 3.6), Math.round(Math.hypot(p.x - st.ramp.x, p.z - st.ramp.z))] : ['ברגל', Math.round(p.x), Math.round(p.z)]; }
        out.stuntEv = T.events(200).filter((e) => e.type === 'activity:stunt').map((e) => e.payload);
        out.stuntPay = EC.money() - m0;
        // דף יומן — ברגל
        P.exit();
        T.step(2);
        const pages0 = T.state().missions.side.pages; // בדרך לרמפה אפשר לאסוף דף אחר — סופרים מכאן
        const seqP = (T.events(1)[0] || { seq: 0 }).seq;
        P.teleport(pg.x, pg.z, 0);
        T.step(15);
        out.pages = T.state().missions.side.pages - pages0;
        out.pageEv = T.events(100).filter((e) => e.seq > seqP && e.type === 'activity:collected').map((e) => ({ ...e.payload, count: e.payload.count - pages0 }));
        // קפיצה אמיתית (אירועים של vehicles, כמו שהמערכת המלאה תפלוט)
        return out;
      }, { st: acts[1], pg: pages[0] });
      ok('קפיצה: activity:stunt + פרס', r2.stunt === 1 && r2.stuntEv.length === 1 && r2.stuntPay === acts[1].reward, `${r2.stunt} ₪${r2.stuntPay} ${JSON.stringify(r2.dbg)}`);
      ok('דף יומן נאסף: activity:collected {count:1, total:35} (5 דפים נפתחים רק אחרי m25)', r2.pages === 1 && r2.pageEv[0] && r2.pageEv[0].count === 1 && r2.pageEv[0].total === 35, JSON.stringify(r2.pageEv));
      const se = await sysErrors(page);
      ok('צד: אין שגיאות', !se.length && !errors.length, se.concat(errors).slice(0, 3).join(' | '));
      await page.close();
    }

    // ---------- ה) גיבוי ----------
    if (run('e')) {
      console.log('— ה) גיבוי ומעבר לגיבוי');
      {
        const { page, errors } = await open('?test&fallback=missions');
        const r = await page.evaluate(() => { const T = window.__TC3D; T.step(60); return { st: T.statuses().missions, c: T.contract() }; });
        ok('?fallback=missions — עולה בגיבוי, החוזה שלם', r.st === 'fallback' && !r.c.missions, r.st);
        ok('?fallback=missions — בלי שגיאות קונסול', !errors.length, errors.slice(0, 2).join(' | '));
        await page.close();
      }
      {
        const { page, errors } = await open('?test&failrun=missions');
        const r = await page.evaluate(async () => {
          const T = window.__TC3D, M = T.api('missions');
          T.step(5);
          const started = M.start('m01', { force: true });
          M.complete();
          T.step(40);
          await new Promise((res) => setTimeout(res, 100)); // המעבר לגיבוי אסינכרוני (init → load)
          T.step(2);
          return { st: T.statuses().missions, started, done: M.isDone('m01'), c: T.contract() };
        });
        ok('?failrun=missions — עובר לגיבוי בצעד 30', r.st === 'fallback', r.st);
        ok('?failrun=missions — מה שהושלם נשמר בגיבוי (save → load)', r.done, JSON.stringify(r));
        ok('?failrun=missions — בלי שגיאות קונסול', !errors.filter((e) => !/כשל מכוון/.test(e)).length, errors.slice(0, 2).join(' | '));
        await page.close();
      }
      {
        // כל השאר בגיבוי — המשימות המלאות עדיין עובדות
        const { page, errors } = await open('?test=missions&fallback=core,render,world,city,vehicles,player,traffic,economy,police,audio,ui');
        await page.addScriptTag({ content: solverSrc });
        const r = await page.evaluate(() => { const T = window.__TC3D; T.step(30); return { st: T.statuses().missions, m01: window.__solveMission('m01', {}).ok }; });
        ok('כל המערכות האחרות בגיבוי — m01 עובדת', r.st === 'ok' && r.m01, JSON.stringify(r));
        ok('בלי שגיאות', !errors.length, errors.slice(0, 2).join(' | '));
        await page.close();
      }
    }

    // ---------- ו) צילומים ----------
    // ---------- ז) רכב משימה שהושבת ----------
    if (run('g')) {
      console.log('— ז) רכב משימה שהושבת');
      const { page, errors } = await open('?test=missions');
      const r = await page.evaluate(() => {
        const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
        const out = {};
        T.step(30);
        const board = (a) => { if (!a || !a.needVid) return; const v = V.get(a.needVid); if (P.vehicle()) { P.exit(); T.step(40); } P.teleport(v.x + 2.5, v.z, 0); T.step(3); P.enter(a.needVid); T.step(60); };
        // m04: נכנסים לגרר, והוא נהרס
        M.start('m04', { force: true, from: 1 });
        T.step(30);
        let a = M.active(); let g = 0;
        while (a && a.need && g++ < 4) { board(a); a = M.active(); }
        const tow = P.vehicle();
        out.inTow = !!tow && V.get(tow).type;
        T.emit('vehicle:destroyed', { vid: tow });
        T.step(60);
        const failEv = T.events(100).filter((e) => e.type === 'mission:failed').map((e) => e.payload);
        out.failed = !M.active() && failEv.some((f) => f.id === 'm04' && f.code === 'wrecked');
        out.retryReady = T.state().missions.retry === 'm04';
        T.input.tap('mission');
        T.step(60);
        a = M.active();
        g = 0;
        while (a && a.need && g++ < 4) { board(a); a = M.active(); }
        const nv = P.vehicle() && V.get(P.vehicle());
        out.retried = !!a && a.id === 'm04';
        out.whole = !!nv && (nv.damage || 0) < 0.1;
        out.done = window.__solveMission('m04', { noStart: true }).ok;
        // m01 (הדרכה): הטנדר "נהרס" → מתוקן, המשימה ממשיכה
        M.start('m01', { force: true, from: 2 });
        T.step(30);
        a = M.active(); g = 0;
        while (a && a.need && g++ < 4) { board(a); a = M.active(); }
        const pk = P.vehicle();
        T.emit('vehicle:destroyed', { vid: pk });
        T.step(60);
        out.tutorialAlive = !!M.active() && M.active().id === 'm01';
        out.tutorialRepaired = !!pk && (V.get(pk).damage || 0) < 0.1;
        out.m01 = window.__solveMission('m01', { noStart: true }).ok;
        // הדרכה: הטנדר בנהר ליד המוסך → מחולץ לכביש ומתוקן, בלי כישלון (R5-05).
        // (ב-m02 החדשה אין יותר נסיעה — הבדיקה על שלב הנסיעה של משימת ההדרכה m01.s3)
        if (M.active()) M.abort();
        T.step(5);
        M.start('m01', { force: true, from: 2 });
        T.step(30);
        a = M.active(); g = 0;
        while (a && (a.need || a.intro) && g++ < 30) { if (a.need) board(a); else T.step(30); a = M.active(); }
        const pk2 = P.vehicle();
        if (pk2) { V.teleport(pk2, { x: 1429, z: 2215, heading: 0 }); T.step(60 * 4); }
        const pv2 = pk2 && V.get(pk2);
        out.rescued = !!M.active() && M.active().id === 'm01' && !!pv2 && !T.api('world').isWater(pv2.x, pv2.z);
        // "נתפסת" באמצע משימה → נכשלת עם "נסה שוב" (R5-08)
        if (M.active()) M.abort();
        T.step(5);
        M.start('m04', { force: true, from: 1 });
        T.step(30);
        T.emit('police:busted', { fine: 100, level: 2 });
        T.step(5);
        out.bustedFail = !M.active() && T.events(50).some((e) => e.type === 'mission:failed' && e.payload.id === 'm04' && e.payload.code === 'busted');
        // ההצעה "לנסות שוב" פגה אחרי ~20 שנ' (R5-03)
        out.retryBefore = T.state().missions.retry;
        T.step(60 * 22);
        out.retryAfter = T.state().missions.retry;
        return out;
      });
      ok('m04: נכנסים לגרר', r.inTow === 'tow', String(r.inTow));
      ok('m04: הגרר הושבת → כישלון "הרכב הושבת"', r.failed);
      ok('m04: "נסה שוב" מוכן', r.retryReady);
      ok('m04: נסה שוב (G) — המשימה חוזרת, ברכב שלם', r.retried && r.whole, JSON.stringify([r.retried, r.whole]));
      ok('m04: הושלמה אחרי הניסיון החוזר', r.done);
      ok('m01 (הדרכה): הרכב מתוקן, המשימה לא נכשלת', r.tutorialAlive && r.tutorialRepaired, JSON.stringify([r.tutorialAlive, r.tutorialRepaired]));
      ok('m01 הושלמה', r.m01);
      ok('m01 (הדרכה): הטנדר שטבע מחולץ לכביש, המשימה ממשיכה', r.rescued);
      ok('נתפסת באמצע משימה → כישלון "נתפסת"', r.bustedFail);
      ok('ההצעה "לנסות שוב" פגה אחרי ~20 שנ\'', r.retryBefore === 'm04' && r.retryAfter === null, JSON.stringify([r.retryBefore, r.retryAfter]));
      ok('ז: אין שגיאות', !errors.length && !(await sysErrors(page)).length, errors.slice(0, 2).join(' | '));
      await page.close();
    }

    // ---------- ח) דמויות פנים אל פנים ----------
    if (run('h')) {
      console.log('— ח) דמויות פנים אל פנים (npc)');
      const { page, errors } = await open('?test=missions', { width: 480, height: 270 });
      const cases = [
        { id: 'm01', from: 1, char: 'zeev', at: null },
        { id: 'm02', from: 0, char: 'zeev', at: 'garage_turbo', dz: -6 }, // מהרחוב — 6 מ' פנימה זה כבר בתוך הקיר
        { id: 'm06', from: 2, char: 'shuki', at: { x: 960, z: 2227 } }, // השיחה עם שוקי — m06.s3
        { id: 'm07', from: 1, char: 'menashe', at: 'old_town_market' }, // מנשה (יש לו מראה) פותח את השיחה
      ];
      const res = await page.evaluate((cases) => {
        const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), N = T.api('npc'), W = T.api('world');
        const out = { status: T.statuses().npc, list: [] };
        T.step(30);
        for (const c of cases) {
          const r = { id: c.id };
          const at = typeof c.at === 'string' ? W.poi(c.at) : c.at;
          if (at) { if (P.vehicle()) { P.exit(); T.step(40); } P.teleport(at.x + 6, at.z + (c.dz || 6), 0); T.step(30); }
          const calls0 = T.api('render').info ? (T.api('render').info().calls || 0) : 0;
          M.start(c.id, { force: true, from: c.from });
          let seen = false, talking = false, faces = null, steps = 0, inList = 0, dist = 0;
          for (let k = 0; k < 400; k++) {
            T.step(15);
            const g = N.get(c.char);
            if (g) {
              seen = true;
              inList = Math.max(inList, N.list().length);
              if (g.talking) talking = true;
              if (g.talking) { const pn = P.position(); dist = Math.max(dist, Math.hypot(pn.x - g.x, pn.z - g.z)); } // מיוסף עכשיו — הוא ניגש אליה
              // פונה למי שמדברים איתו: יוסף, או דמות אחרת בסצנה (m07: מנשה ושמואל)
              if (g.talking) faces = g.state === 'sit' /* יושב בכיסא: רק הראש פונה */ || [P.position(), ...N.list().filter((id) => id !== c.char).map((id) => N.get(id)).filter((q) => q && Math.hypot(q.x - g.x, q.z - g.z) < 6)].some((p) => { const d = Math.atan2(p.x - g.x, -(p.z - g.z)) - g.heading; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 0.8; });
            }
            const a = M.active();
            if (a && a.phase === 'walk' && a.target) { if (P.vehicle()) { P.exit(); T.step(40); } P.teleport(a.target.x + 1.6, a.target.z, 0); T.step(3); } // ניגשים אל הדמות
            if (!a || a.index > c.from || (c.intro && !a.intro && N.conversing() === null && seen)) { steps = a ? a.index : -1; break; }
          }
          r.seen = seen; r.talking = talking; r.faces = faces; r.maxNpcs = inList; r.next = steps; r.dist = Math.round(dist);
          r.convEnded = N.conversing() === null;
          // מתרחקים — הדמות נעלמת
          if (M.active()) M.abort();
          T.step(5);
          const p = P.position();
          if (P.vehicle()) { T.api('vehicles').teleport(P.vehicle(), { x: p.x + 400, z: p.z, heading: 0 }); } else P.teleport(p.x + 400, p.z, 0);
          T.step(90);
          r.gone = !N.get(c.char);
          out.list.push(r);
        }
        // קיצורי complete/fail באמצע שיחה — השיחה נעצרת והשליטה חוזרת (r7-ux)
        out.ctl = [];
        for (const how of ['complete', 'fail', 'abort']) {
          if (M.active()) M.abort();
          if (P.vehicle()) { P.exit(); T.step(40); }
          const z = W.poi('garage_turbo'); P.teleport(z.x + 6, z.z + 6, 0); T.step(30);
          M.start('m02', { force: true, from: 0 });
          let mid = false;
          for (let k = 0; k < 200 && !mid; k++) { T.step(10); mid = N.conversing() !== null && !P.controlEnabled(); }
          if (how === 'complete') M.complete(); else if (how === 'fail') M.fail('fail'); else M.abort();
          T.step(5);
          out.ctl.push({ how, mid, ctl: P.controlEnabled(), conv: N.conversing() });
        }
        return out;
      }, cases);
      ok('npc: המערכת עלתה', res.status === 'ok', res.status);
      for (const r of res.list) {
        ok(`${r.id}: הדמות נוצרה ופונה למי שמדברים איתו`, r.seen && r.faces !== false, JSON.stringify([r.seen, r.faces]));
        ok(`${r.id}: הדמות מדברת, והשיחה נגמרת (השלב ממשיך)`, r.talking && r.convEnded && r.next !== 0, JSON.stringify([r.talking, r.convEnded, r.next]));
        ok(`${r.id}: לא יותר משתי דמויות`, r.maxNpcs <= 2, String(r.maxNpcs));
        ok(`${r.id}: נעלמת כשמתרחקים`, r.gone);
        ok(`${r.id}: הדמות נוצרה ליד יוסף, לא בבית רחוק (≤ 30 מ')`, r.dist <= 30, String(r.dist));
      }
      for (const c of res.ctl) ok(`${c.how} באמצע שיחה: השליטה חוזרת והשיחה נעצרת`, c.mid && c.ctl && c.conv === null, JSON.stringify(c));
      ok('ח: אין שגיאות', !errors.length && !(await sysErrors(page)).length, errors.slice(0, 2).join(' | '));
      await page.close();
    }

    // ---------- ט) קפיצה איטית: משוב, מד מהירות, דרישה לפי הרכב (CH3-F-01) ----------
    if (run('i')) {
      console.log('— ט) קפיצה איטית (m14)');
      const { page, errors } = await open('?test=missions', { width: 480, height: 270 });
      const r = await page.evaluate(() => {
        const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), U = T.api('ui');
        const toasts = [];
        const orig = U.toast; U.toast = function (t, ...a) { toasts.push(String(t)); return orig.call(this, t, ...a); };
        T.step(20);
        M.start('m14', { force: true, from: 1 }); T.step(30);
        let a = M.active();
        for (let g = 0; g < 5 && a && a.need; g++) { const p = P.position(); const vid = a.needVid || V.spawn('minivan', { x: p.x + 4, z: p.z, heading: 0 }); T.step(5); P.teleport(V.get(vid).x + 2, V.get(vid).z, 0); T.step(5); P.enter(vid); T.step(40); a = M.active(); }
        const tg = a.target, h = tg.heading || 0;
        V.teleport(P.vehicle(), { x: tg.x - Math.sin(h) * 16, z: tg.z + Math.cos(h) * 16, heading: h }); T.step(10);
        T.render();
        const ramps = (T.state().missions || {}).ramps;
        T.input.hold('up');
        let gauge = '';
        for (let k = 0; k < 120; k++) { T.step(5); const o = (T.state().ui || {}).objective || ''; const g = (document.querySelector('.tc-ch3g b') || {}).textContent || ''; if (/מתוך \d+/.test(g)) gauge = g; else if (/▰|▱/.test(o)) gauge = o; const p = P.position(); if (Math.hypot(p.x - tg.x, p.z - tg.z) > 20 && k > 20) break; }
        T.input.release('up');
        U.toast = orig;
        const need = (/(\d+) קמ"ש/.exec(gauge.split('/').pop() || '') || [])[1]; // המד הגרפי: "82 מתוך 85 קמ"ש"; הישן: ▰▱ 82/85
        return { ramps, gauge, need: Number(need), slowMsg: toasts.find((t) => t.includes('מהר יותר')) || null, still: !!M.active() };
      });
      ok('ט: הרמפה של m14 מסומנת בזמן המשימה (לפני פתיחת הקפיצות)', r.ramps >= 1, String(r.ramps));
      ok('ט: מד מהירות-יעד ליד הרמפה', /([▰▱]+ \d+\/|\d+ מתוך )\d+ קמ"ש/.test(r.gauge), r.gauge);
      ok('ט: הדרישה לפי הרכב (מיניוואן — פחות מ-120)', r.need > 0 && r.need < 120, String(r.need));
      ok('ט: מעבר איטי ברמפה → "מהר יותר! צריך X קמ"ש", והשלב ממשיך', !!r.slowMsg && r.still, String(r.slowMsg));
      ok('ט: אין שגיאות', !errors.length && !(await sysErrors(page)).length, errors.slice(0, 2).join(' | '));
      await page.close();
    }

    // ---------- י) טעינת שמירה באמצע רצף שנועל את השליטה (CH2-C01) ----------
    if (run('j')) {
      console.log('— י) טעינה באמצע ספירה / התקנה / שיחה');
      const { page, errors } = await open('?test=missions', { width: 320, height: 180 });
      const r = await page.evaluate(() => {
        const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), C = T.api('core'), N = T.api('npc'), W = T.api('world');
        T.step(20);
        C.save('ctltest');
        const out = [];
        // קודם יוצאים מהרכב הנוכחי ורק אז בוחרים רכב: רכב משימה רחוק (הקופה של m06 בטיילת) נבנה מחדש אחרי היציאה
        const getCar = () => { let a = M.active(); for (let g = 0; g < 5 && a && a.need; g++) { if (P.vehicle()) { P.exit(); T.step(40); a = M.active(); if (!a || !a.need) break; } const p = P.position(); const vid = a.needVid || V.spawn('sport', { x: p.x + 4, z: p.z, heading: 0 }); T.step(5); P.teleport(V.get(vid).x + 2, V.get(vid).z, 0); T.step(5); P.enter(vid); T.step(40); a = M.active(); } return a; };
        const trial = (name, start, until) => {
          if (M.active()) M.abort();
          start();
          let locked = false;
          for (let k = 0; k < 300 && !locked; k++) { T.step(10); locked = !P.controlEnabled() && until(); }
          C.load('ctltest'); T.step(20);
          out.push({ name, locked, ctl: P.controlEnabled(), active: M.active() ? M.active().id : null, conv: N.conversing() });
        };
        trial('ספירה במירוץ (m06)', () => {
          M.start('m06', { force: true, from: 3 }); T.step(30); getCar();
          const a = M.active(); if (a && a.target) { V.teleport(P.vehicle(), { x: a.target.x, z: a.target.z, heading: a.target.heading || 0 }); }
        }, () => (M.active() || {}).phase === 'count');
        trial('התקנה במוסך (m08.s4)', () => {
          const g = W.poi('garage_turbo'); if (P.vehicle()) { P.exit(); T.step(40); } P.teleport(g.x + 3, g.z + 3, 0); T.step(10);
          M.start('m08', { force: true, from: 3 }); T.step(30); const a = getCar(); if (a && a.target && P.vehicle()) V.teleport(P.vehicle(), { x: a.target.x, z: a.target.z, heading: 0 });
          // ההרכבה ביד (garage_build): עוצרים במוסך, יוסף יוצא, שבתאי ויוני פותחים מכסה, ומחזיקים את מקש הפעולה להנמכת המנוע — השליטה ננעלת בזמן ההחזקה
          for (let k = 0; k < 60; k++) {
            T.step(10);
            const b = M.active(); if (!b) break;
            if (b.need === 'foot') { P.exit(); T.step(40); continue; }
            if (b.phase === 'work') { T.step(400); M.trigger('interact'); break; } // אחרי הרכבת המנוף והמכסה (6 שנ׳, r8) — כדי לבדוק את הנעילה של ההחזקה עצמה
            if (b.target) { if (P.vehicle()) V.teleport(P.vehicle(), { x: b.target.x, z: b.target.z, heading: 0 }); else P.teleport(b.target.x, b.target.z, 0); T.step(5); }
          }
        }, () => (M.active() || {}).phase === 'work');
        trial('שיחה פנים אל פנים (m02)', () => {
          if (P.vehicle()) { P.exit(); T.step(40); } const g = W.poi('garage_turbo'); P.teleport(g.x + 6, g.z + 6, 0); T.step(30);
          M.start('m02', { force: true, from: 0 });
        }, () => N.conversing() !== null);
        return out;
      });
      for (const c of r) ok(`טעינה באמצע ${c.name}: השליטה חוזרת`, c.locked && c.ctl && c.conv === null, JSON.stringify(c));
      ok('י: אין שגיאות', !errors.length && !(await sysErrors(page)).length, errors.slice(0, 2).join(' | '));
      await page.close();
    }

    if (run('f')) {
      console.log('— ו) צילומים →', SHOTS);
      const shots = [];
      for (const tod of [19.0, 22.0]) {
        const { page } = await open(`?test=missions&tod=${tod}`, { width: 1280, height: 720 });
        const tag = tod < 20 ? 'dusk' : 'night';
        const shot = async (name) => { await page.evaluate(() => window.__TC3D.render()); const f = path.join(SHOTS, `m_${name}_${tag}.png`); await page.screenshot({ path: f }); shots.push(f); };
        // המצלמה: גבהים יחסית לקרקע במקום
        const cam = (c) => page.evaluate((c) => { const W = window.__TC3D.api('world'); const g = W.heightAt(c.lx, c.lz) || 0; window.__TC3D.api('render').setCameraOverride({ ...c, y: c.y + Math.max(g, W.heightAt(c.x, c.z) || 0), ly: c.ly + g }); }, c);
        // 1) נקודת ההתחלה של m01 בטרמינל — עמוד האור והטבעת
        const a = await page.evaluate(() => { const T = window.__TC3D; T.step(40); const a = T.api('missions').available()[0]; T.api('player').teleport(a.x - 40, a.z + 30, 2.2); T.step(10); return a; });
        await cam({ x: a.x - 34, y: 7, z: a.z + 26, lx: a.x, ly: 9, lz: a.z, fov: 60 });
        await shot('start');
        // 2) מירוץ: שער נקודת הביקורת הבאה (ובהיר פחות — זו שאחריה)
        const g = await page.evaluate(() => {
          const T = window.__TC3D, M = T.api('missions'), P = T.api('player');
          M.start('race:race_promenade', { force: true });
          for (let k = 0; k < 30; k++) {
            const a = M.active();
            if (!a || a.phase === 'run') break;
            if (a.need) { const p = P.position(); const V = T.api('vehicles'); const vid = V.spawn('sport', { x: p.x + 3, z: p.z, heading: 0 }, { driver: 'none' }); P.teleport(p.x + 4, p.z, 0); T.step(1); P.enter(vid); T.step(30); continue; }
            if (a.target) P.teleport(a.target.x, a.target.z, 0);
            T.step(40);
          }
          return M.active().target;
        });
        const h = g.heading || 0;
        await cam({ x: g.x - Math.sin(h) * 40, y: 6, z: g.z + Math.cos(h) * 40, lx: g.x, ly: 5, lz: g.z, fov: 58 });
        await shot('race_gate');
        // 3) דף יומן מרחף
        const pg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/activities/journal.json'), 'utf8')).pages[4];
        await page.evaluate((pg) => { const T = window.__TC3D; T.api('missions').abort(); T.api('economy').unlock('journal_pages'); const P = T.api('player'); P.exit(); T.step(2); P.teleport(pg.x + 14, pg.z + 14, 0); T.step(31); }, pg);
        await cam({ x: pg.x + 3.2, y: 2.1, z: pg.z + 3.2, lx: pg.x, ly: 1.3, lz: pg.z, fov: 55 });
        await shot('journal_page');
        // 4) מצלמת המשחק: m03 — מטרת המשלוח, מטרה ב-HUD
        await page.evaluate(() => {
          const T = window.__TC3D, M = T.api('missions'), P = T.api('player');
          T.api('render').setCameraOverride(null);
          if (!P.vehicle()) { const p = P.position(); const vid = T.api('vehicles').spawn('sport', { x: p.x + 3, z: p.z, heading: 0 }, { driver: 'none' }); T.step(1); P.enter(vid); T.step(60); }
          M.start('m03', { force: true });
          let g = 0; while (M.active() && M.active().intro && g++ < 50) T.step(20);
          const a = M.active(); const t = a.target;
          P.teleport(t.x + 60, t.z + 20, Math.atan2(-60, 20)); T.step(40);
        });
        await shot('gameplay_target');
        await page.close();
      }
      console.log('  ' + shots.join('\n  '));
      ok('צילומים נשמרו', shots.every((f) => fs.existsSync(f)));
    }
  } finally {
    await browser.close();
    await server.close();
  }
}

const fail = results.filter((r) => !r.pass);
console.log(`\n${results.length - fail.length}/${results.length} עברו`);
process.exit(fail.length ? 1 : 0);
