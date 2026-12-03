#!/usr/bin/env node
// בדיקת "הצוות מדבר" (סבב 8, r8-crew): src/systems/missions/crew_chatter.js + data/story/crew_chatter.json.
//  א) נתונים (Node): 32/27/27 שורות, מזהים crew.<char>.NN ייחודיים, אירועים ותנאים מוכרים, כל שורה בתור ההקלטות
//     (אותו טקסט, todo, ‏prio 3, הקול והסגנון של הדמות), "שבתאי" (לא "שבתי").
//  ב) בדפדפן (?test=missions&crew&crewgap=20): תגובה לסוף משימה (m07 → ריבי), הקצב (שורה אחת בכל מרווח, העדיפות הגבוהה),
//     לא אותה שורה ברצף, שקט בזמן משימה / טלפון פתוח / הגדרה כבויה, עמידה במקום ("נרדמת?"), שמירה וטעינה, קול (?crewvoice).
// שימוש: node tests/missions/crew.mjs [--no-build] [--only=a|b]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT, readJson } from './world_node.mjs';

const argv = process.argv.slice(2);
const ONLY = (argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const run = (k) => !ONLY.length || ONLY.includes(k);
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

// ---------- א) נתונים ----------
if (run('a')) {
  console.log('— א) נתונים');
  const D = readJson('data/story/crew_chatter.json');
  const Q = new Map(readJson('data/voices/QUEUE.json').queue.map((q) => [q.key, q]));
  const C = new Map(readJson('data/story/characters.json').characters.map((c) => [c.id, c]));
  const ids = new Set();
  for (const ch of readJson('data/story/chapters.json').chapters) for (const m of readJson(ch.file).missions) ids.add(m.id);
  const L = D.lines;
  const n = (c) => L.filter((l) => l.char === c).length;
  ok('32 שורות לריבי, 27 לשמואל, 27 לשוקי', n('rivi') === 32 && n('shmuel') === 27 && n('shuki') === 27, `${n('rivi')}/${n('shmuel')}/${n('shuki')}`);
  const badId = L.filter((l) => !new RegExp(`^crew\\.${l.char}\\.\\d\\d$`).test(l.id));
  ok('מזהים crew.<char>.NN, ייחודיים', !badId.length && new Set(L.map((l) => l.id)).size === L.length, badId.map((l) => l.id).join(' '));
  const KC = new Set(['after', 'mission', 'job', 'win', 'late', 'big', 'clean', 'near', 'raceOpen', 'jobsOpen']);
  const badEv = L.filter((l) => !D.events[l.event] || Object.keys(l.condition || {}).some((k) => !KC.has(k)));
  ok('כל אירוע ותנאי מוכרים', !badEv.length, badEv.map((l) => l.id).join(' '));
  const badRef = L.filter((l) => { const k = l.condition || {}; return (k.after && !ids.has(k.after)) || (k.mission && !ids.has(k.mission)) || (k.near && !(k.near in D.rules.places)); });
  ok('תנאים מפנים למשימות ולמקומות קיימים', !badRef.length && Object.values(D.join).every((m) => ids.has(m)), badRef.map((l) => l.id).join(' '));
  const badQ = L.filter((l) => { const q = Q.get(l.id); const c = C.get(l.char); return !q || q.text !== l.text || q.char !== l.char || q.status !== 'todo' || q.prio !== 3 || q.voice !== c.geminiVoice || q.style !== c.style || q.src !== 'data/story/crew_chatter.json'; });
  ok('כל שורה בתור ההקלטות (טקסט, todo, ‏prio 3, קול וסגנון)', !badQ.length, badQ.map((l) => l.id).join(' '));
  const QQ = readJson('data/voices/QUEUE.json');
  const sum = Object.values(QQ.byChar).reduce((a, b) => a + b, 0);
  ok('QUEUE: total ו-byChar מעודכנים', QQ.total === QQ.queue.length && sum === QQ.total, `${QQ.total} / ${QQ.queue.length} / ${sum}`);
  ok('"שבתאי" — לא "שבתי"', !L.some((l) => /(?<![א-ת])שבתי(?![א-ת])/.test(l.text)));
  ok('שורות קצרות (≤ 120 תווים)', L.every((l) => l.text.length <= 120), Math.max(...L.map((l) => l.text.length)) + '');
}

// ---------- ב) בדפדפן ----------
if (run('b')) {
  if (!argv.includes('--no-build')) {
    console.log('בונה…');
    const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
    if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
  }
  const server = await serve(path.join(ROOT, 'dist'), 0);
  const browser = await chromium.launch({ headless: !argv.includes('--headed'), args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  async function open(query) {
    const page = await browser.newPage({ viewport: { width: 192, height: 108 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    await page.goto(server.url + query);
    await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });
    // עזרים בדף: צעדים בשניות, השורות שנאמרו, הצוות "מצטרף" (m01–m07 מסתיימות בכוח)
    await page.evaluate(() => {
      const T = window.__TC3D;
      // השורות שנאמרו (crew:line) — נאספות אחרי כל צעד, כי היסטוריית האירועים מוגבלת ל-300
      const log = [];
      let seq = 0;
      window.__collect = () => { for (const e of T.events(300)) if (e.seq > seq) { seq = e.seq; if (e.type === 'crew:line') log.push({ seq: e.seq, ...e.payload }); } };
      window.__sec = (s) => { for (let i = 0; i < Math.round(s * 2); i++) { T.step(30); window.__collect(); } return T.state().missions.crew; };
      window.__fired = () => { window.__collect(); return log.slice(); };
      window.__join = (upto) => { const M = T.api('missions'); for (let i = 1; i <= upto; i++) { const id = 'm' + String(i).padStart(2, '0'); if (M.isDone(id)) continue; M.start(id, { force: true }); M.complete(); for (let k = 0; k < 40 && T.state().missions.comms; k++) { T.step(30); window.__collect(); } } };
      // עד שהמרווח כמעט נגמר (nextIn ≤ 1) ואין "שקט" אחרי הודעה על משימה חדשה (hush), בצעדים של חצי שנייה
      const busy = (c) => c.nextIn > 1 || c.block === 'hush';
      window.__ready = () => { for (let k = 0; k < 200 && busy(T.state().missions.crew); k++) { T.step(30); window.__collect(); } return T.state().missions.crew; };
    });
    return { page, errors };
  }
  // השיחה בטלפון (משימות הסיפור) נסגרת בטיימר של זמן אמיתי — מחכים לה, עם צעדים קטנים
  async function settle(page) {
    for (let k = 0; k < 40; k++) {
      const open = await page.evaluate(() => { const s = window.__TC3D.state(); return s.ui.open || s.ui.call || (s.missions.comms ? 'comms' : null); });
      if (!open) return true;
      await page.waitForTimeout(700);
      await page.evaluate(() => { window.__TC3D.step(20); if (window.__collect) window.__collect(); });
    }
    return false;
  }
  const sysErrors = (page) => page.evaluate(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')));
  try {
    const { page, errors } = await open('?test=missions&crew&crewgap=20');
    const r0 = await page.evaluate(() => {
      const T = window.__TC3D;
      const out = { status: T.statuses().missions, snap: T.state().missions.crew, setting: T.settings.get('crewChatter') };
      // לפני שמישהו הצטרף — אין שורות
      T.emit('activity:stunt', { id: 'x', score: 1 });
      window.__sec(30);
      out.before = window.__fired().length;
      return out;
    });
    ok('המערכת עלתה, "הצוות מדבר" פעיל (86 שורות), ההגדרה דולקת', r0.status === 'ok' && r0.snap && r0.snap.on && r0.snap.lines === 86 && r0.setting === true, JSON.stringify(r0.snap));
    ok('לפני שהדמויות הצטרפו (m06/m07) — שוקי לא מדבר', r0.before === 0, r0.before + '');

    // תגובה לסוף משימה: m01–m07 → ריבי על שמואל (crew.rivi.29)
    const msg0 = await page.evaluate(() => { window.__join(7); return window.__TC3D.state().ui.messages; });
    await settle(page);
    const r1 = await page.evaluate((msg0) => {
      const T = window.__TC3D;
      const s = window.__sec(15);
      const f = window.__fired();
      return { f, s, msgs: T.state().ui.messages - msg0, last: f[f.length - 1] || null };
    }, msg0);
    ok('סוף m07 → ריבי מגיבה (crew.rivi.29), כהודעה בטלפון (לא מוקלטת)', r1.last && r1.last.id === 'crew.rivi.29' && r1.last.kind === 'msg' && r1.msgs >= 1, JSON.stringify(r1.last) + ' · ' + JSON.stringify(r1.s));

    // הקצב: בתוך המרווח — כלום; אחריו — שורה אחת, העדיפות הגבוהה (קפיצה של שוקי לפני רכב חדש)
    await page.evaluate(() => window.__join(8));
    await settle(page);
    const r2 = await page.evaluate(() => {
      const T = window.__TC3D;
      // שורה אחת כדי לפתוח מרווח חדש
      window.__ready();
      T.emit('activity:stunt', { id: 'x', score: 1 });
      window.__sec(3);
      // באמצע המרווח (‎~5 שנ' לסופו): שני אירועים — לא נאמר כלום עד שהמרווח נגמר, ואז רק אחד
      for (let k = 0; k < 60 && T.state().missions.crew.nextIn > 5; k++) { T.step(30); window.__collect(); }
      const n0 = window.__fired().length;
      const s0 = T.state().missions.crew;
      T.emit('garage:vehicle', { id: 'x' });
      T.emit('activity:stunt', { id: 'x', score: 9 });
      window.__sec(2);
      const mid = window.__fired().length - n0;
      const s1 = window.__ready();
      window.__sec(4);
      const f = window.__fired().slice(n0);
      return { s0, s1, mid, f, s2: T.state().missions.crew };
    });
    ok('בתוך המרווח — אין שורה; אחריו — אחת בלבד', r2.s0.nextIn >= 3 && r2.mid === 0 && r2.f.length === 1 && !r2.s2.pending.length, JSON.stringify(r2.f.map((x) => x.id)) + ' · ' + JSON.stringify(r2.s0) + ' · ' + JSON.stringify(r2.s2));
    ok('נבחרה העדיפות הגבוהה: קפיצה → שוקי', r2.f[0] && r2.f[0].event === 'stunt' && r2.f[0].char === 'shuki', JSON.stringify(r2.f[0]));

    // לא אותה שורה ברצף: 6 קפיצות, כל אחת אחרי המרווח
    const r3 = await page.evaluate(() => {
      const T = window.__TC3D;
      const n0 = window.__fired().length;
      const dbg = [];
      for (let k = 0; k < 6; k++) { const a = window.__ready(); T.emit('activity:stunt', { id: 'x', score: k }); const b = window.__sec(4); dbg.push(a.block + '/' + a.nextIn + '>' + b.block + '/' + b.pending.join('+')); }
      window.__dbg = dbg;
      return window.__fired().slice(n0).map((x) => x.id);
    });
    ok('6 קפיצות → 6 שורות, אף שורה לא חוזרת ברצף', r3.length === 6 && r3.every((id, i) => i === 0 || id !== r3[i - 1]), r3.join(' ') + ' · ' + (await page.evaluate(() => window.__dbg.join(' | '))));

    // שקט בזמן משימה פעילה
    const r4 = await page.evaluate(() => {
      const T = window.__TC3D, M = T.api('missions');
      window.__ready();
      const n0 = window.__fired().length;
      M.start('m09', { force: true });
      T.emit('activity:stunt', { id: 'x', score: 1 });
      T.emit('garage:vehicle', { id: 'x' });
      const s = window.__sec(25);
      const during = window.__fired().length - n0;
      M.abort();
      return { during, block: s.block, pending: s.pending };
    });
    ok('משימה פעילה — שקט (block: mission), ומה שקרה בתוכה לא נשמר', r4.during === 0 && r4.block === 'mission' && !r4.pending.length, JSON.stringify(r4));

    // טלפון פתוח — שקט; נסגר — השורה מגיעה
    const r5 = await page.evaluate(() => {
      const T = window.__TC3D, U = T.api('ui');
      window.__ready();
      window.__sec(2);
      const n0 = window.__fired().length;
      U.openPhone();
      T.emit('activity:stunt', { id: 'x', score: 1 });
      const s = window.__sec(5);
      const during = window.__fired().length - n0;
      const open = T.state().ui.open;
      U.closePhone();
      window.__sec(6);
      return { during, block: s.block, open, after: window.__fired().length - n0 };
    });
    ok('טלפון פתוח — שקט (block: ui); אחרי שנסגר — השורה מגיעה', r5.open === 'phone' && r5.during === 0 && r5.block === 'ui' && r5.after === 1, JSON.stringify(r5));

    // ההגדרה כבויה — שקט
    const r6 = await page.evaluate(() => {
      const T = window.__TC3D;
      window.__ready();
      T.settings.set('crewChatter', false);
      const n0 = window.__fired().length;
      T.emit('activity:stunt', { id: 'x', score: 1 });
      const s = window.__sec(25);
      const n = window.__fired().length - n0;
      T.settings.set('crewChatter', true);
      return { n, on: s.on, block: s.block };
    });
    ok('הגדרה "הצוות מדבר" כבויה — שקט', r6.n === 0 && !r6.on && r6.block === 'off', JSON.stringify(r6));

    // עמידה במקום → "נרדמת?" (ריבי), ואחר כך שקט "סתם" (השחקן לא ליד המחשב)
    const r7 = await page.evaluate(() => {
      const T = window.__TC3D;
      const n0 = window.__fired().length;
      const P = T.api('player');
      const p = P.position();
      P.teleport(p.x + 6, p.z, p.heading || 0);
      window.__sec(115);
      const f = window.__fired().slice(n0);
      return { f: f.map((x) => x.event + ':' + x.id) };
    });
    ok('עמידה במקום → "נרדמת?" (idle, ריבי)', r7.f.some((x) => /^idle:crew\.rivi\./.test(x)), r7.f.join(' '));

    // שמירה וטעינה: המונה נשמר, ואין שורה מיד אחרי הטעינה
    const r8 = await page.evaluate(() => {
      const T = window.__TC3D;
      const n = T.state().missions.crew.n;
      T.save('crewt');
      T.load('crewt');
      const s = T.state().missions.crew;
      return { n, n2: s.n, nextIn: s.nextIn };
    });
    ok('שמירה וטעינה: המונה נשמר, ומרווח מלא אחרי הטעינה', r8.n > 0 && r8.n2 === r8.n && r8.nextIn >= 15, JSON.stringify(r8));

    const se = await sysErrors(page);
    ok('אין שגיאות מערכת', !se.length, se.join(' | '));
    ok('אין שגיאות בקונסול', !errors.length, errors.slice(0, 3).join(' | '));
    await page.close();

    // קול (?crewvoice — כל שורה כאילו הוקלטה): ברגל — הודעה קולית (scene) עם כתובית, דרך audio.say
    {
      const { page: pg, errors: er } = await open('?test=missions&crew&crewgap=20&crewvoice');
      await pg.evaluate(() => window.__join(8));
      await settle(pg);
      const r9 = await pg.evaluate(() => {
        const T = window.__TC3D;
        const P = T.api('player');
        if (P.vehicle()) P.exit();
        window.__sec(3);
        T.emit('vehicle:collision', { vid: 'none', impulse: 30 });
        T.emit('activity:stunt', { id: 'x', score: 1 });
        window.__sec(25);
        const f = window.__fired();
        const vs = T.events(300).filter((e) => e.type === 'audio:voice-start' && /^crew\./.test(e.payload.lineId || '')).map((e) => e.payload.lineId);
        return { f: f.map((x) => x.id + ':' + x.kind), vs };
      });
      ok('?crewvoice: השורה בקול (audio:voice-start עם המפתח), ברגל — scene', r9.f.length >= 1 && r9.f.every((x) => /:scene$/.test(x)) && r9.vs.length >= 1, JSON.stringify(r9));
      ok('?crewvoice: אין שגיאות', !er.length && !(await sysErrors(pg)).length, er.slice(0, 2).join(' | '));
      await pg.close();
    }

    // בלי ?crew (כמו כל שאר הבדיקות) — כבוי
    {
      const { page: pg } = await open('?test=missions');
      const s = await pg.evaluate(() => window.__TC3D.state().missions.crew);
      ok('בבדיקות בלי ?crew — כבוי', s && !s.on, JSON.stringify(s));
      await pg.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
}

const bad = results.filter((r) => !r.pass);
console.log(`\n${results.length - bad.length}/${results.length} עברו`);
process.exit(bad.length ? 1 : 0);
