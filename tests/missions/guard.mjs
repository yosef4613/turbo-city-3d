#!/usr/bin/env node
// בדיקת העמידות של משימות הסיפור (src/systems/missions/guard.js).
// שימוש: node tests/missions/guard.mjs [--no-build] [--dist=<תיקייה>] [--only=a,b,c,d,e,f,g,h,i] [--ids=m01,m02]
//  א) כל 30 המשימות: בכל שלב, ובכל שלב פנימי (אחרי ההעמסה, באמצע מירוץ / מעקב / מרדף…) — save, load, המשימה ממשיכה לבד מאותו
//     מקום, והשלב מסתיים (solver.js). בסוף: כל משימה הושלמה, בלי כפייה.
//  ב) חבלות מכוונות: מחיקת רכב, מחיקת הדמות באמצע שיחה, קול שלא חוזר, שליטה נעולה, מסך שחור, דמות בתוך בניין — מתוקנות לבד ונרשמות.
//  ג) 5 דקות של עמידה במקום, ושיטוט — אפס תיקונים.
//  ד) "נסה שוב" מנקודת ביניים: משלוח (אחרי ההעמסה), מירוץ (נקודה שלישית) — עם זמן סביר.
//  ה) טעינה בדף חדש (כמו מחר בבוקר), ושמירה ישנה בלי guard.
//  ז) התקלות שמכונה 60 מצאה במשחק אמיתי: משלוח ליד היעד, איסוף חלקי, תדלוק, רכב המרדף, פתיח חוזר, "נסה שוב" במירוץ.
//  ו) משחק נקי מההתחלה עד הסוף (בלי טעינות) — אילו תיקונים נרשמו.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT, readJson } from './world_node.mjs';

const argv = process.argv.slice(2);
const opt = (k) => (argv.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3);
const ONLY = opt('only').split(',').filter(Boolean);
const IDS = opt('ids').split(',').filter(Boolean);
const run = (k) => !ONLY.length || ONLY.includes(k);
const DIST = path.resolve(opt('dist') || process.env.TC3D_DIST || path.join(ROOT, 'dist'));
const STEPS = {}; // משימה → מזהי השלבים
for (const c of readJson('data/story/chapters.json').chapters) for (const m of readJson(c.file).missions) STEPS[m.id] = m.steps.map((s) => s.id);
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const solverSrc = fs.readFileSync(path.join(ROOT, 'tests/missions/solver.js'), 'utf8');
const server = await serve(DIST, 0);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

// עזרים בתוך הדף
const helpers = `
window.G = {
  T: window.__TC3D,
  A: () => window.__TC3D.api('missions').active(),
  snap: () => window.__TC3D.state().missions.guard,
  reps: () => window.__TC3D.state().missions.guard.repairs.map((r) => r.stepId + ' ' + r.kind + ':' + r.action),
  // שלבים של המנוע שכבר אינם בסיפור (הפרקים כתבו להם שלבים משלהם) אבל עדיין קיימים: איסוף, בדיקת רכב המרדף, הליכה עם דמות
  reg() {
    const M = window.__TC3D.api('missions'), prop = { kind: 'parcel', label: 'ארגז', size: [0.4, 0.3, 0.3] };
    const add = (id, steps) => M.register({ id, title: id, start: { after: ['never'] }, steps });
    add('g_collect', [{ id: 'gc.1', type: 'collect', objective: 'אסוף את החלקים', prop, items: ['gas_station_3', 'port_containers', 'mall', 'hospital'].map((poi, i) => ({ poi, id: 'p' + i, label: 'חלק ' + (i + 1) })) }]);
    add('g_clue', [{ id: 'gk.1', type: 'chase', mode: 'pursue', until: 'stop', target: { car: 'grey_sedan', spawnNear: 'old_town_market', flee: 'alleys' }, maxDistance: 350, objective: 'רדוף' }, { id: 'gk.2', type: 'inspect', on: 'missionCar', prop: { kind: 'card_note', label: 'הכרטיס' }, objective: 'בדוק את הרכב' }]);
    add('g_walk', [{ id: 'gw.1', type: 'drive_to', onFoot: true, companion: 'yaakov', poi: 'port_containers', radius: 6, objective: 'לך איתו' }]);
  },
  solve: (id, o) => window.__solveMission(id, { noStart: true, ...(o || {}) }),
  // שיחה: יוצאים מהרכב וניגשים אל הדמות, עד שמתחילים לדבר
  approach() {
    const T = window.__TC3D, P = T.api('player');
    for (let n = 0; n < 60; n++) {
      const a = G.A();
      if (!a || a.scene || (a.type === 'talk' && a.phase !== 'walk' && !a.need && n)) return;
      if (P.vehicle()) { P.exit(); T.step(40); continue; }
      if (a.phase === 'walk' && a.target) P.teleport(a.target.x + 1.6, a.target.z, 0);
      T.step(5);
    }
  },
  // שמירה, טעינה, והמתנה להמשך לבד (עד 4 שנ')
  reload(slot) {
    const T = window.__TC3D;
    const a = G.A(), p = T.api('player').position();
    T.save(slot || 'g'); T.load(slot || 'g');
    let n = 0;
    while (!G.A() && n++ < 24) T.step(10);
    T.step(2);
    const b = G.A(), q = T.api('player').position(), rs = G.snap().restores;
    return { a, b, wait: n, moved: Math.round(Math.hypot(p.x - q.x, p.z - q.z)), last: rs[rs.length - 1] || null, ctl: T.api('player').controlEnabled() };
  },
};`;
async function open(query) {
  const page = await browser.newPage({ viewport: { width: 192, height: 108 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(0);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); if (/\[missions\]/.test(m.text()) && argv.includes('--verbose')) console.log('   ', m.text().slice(0, 240)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 120000 });
  await page.addScriptTag({ content: solverSrc });
  await page.addScriptTag({ content: helpers });
  return { page, errors };
}
const sysErrors = (page) => page.evaluate(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')));

try {
  // ---------- א) save → load בכל שלב ----------
  if (run('a')) {
    console.log('— א) save → load בכל שלב ובכל שלב פנימי');
    let { page, errors } = await open('?test=missions');
    const all = IDS.length ? IDS : await page.evaluate(() => window.__TC3D.api('missions').list().filter((m) => m.kind === 'story').map((m) => m.id));
    let points = 0, exact = 0, starts = [];
    const reps = [];
    for (const id of all) {
      const r = await page.evaluate(async ([id, ids]) => {
        const T = window.__TC3D, M = T.api('missions');
        const out = { pts: [], bad: [], forced: [], done: false, reps: [] };
        const n0 = G.snap().repairs.length;
        if (M.active()) M.abort();
        if (!M.start(id, { force: true })) { out.bad.push('start'); return out; }
        const point = (tag) => {
          const g = G.reload();
          const a = g.a, b = g.b;
          const how = g.last && g.last.stepId === (b && b.stepId) ? g.last.how + (g.last.why ? ' (' + g.last.why + ')' : '') : a && a.intro ? 'intro' : '-';
          const p = { tag, step: a && a.stepId, phase: a && a.phase, to: b && b.stepId, phase2: b && b.phase, left: a && a.timeLeft, left2: b && b.timeLeft, how, wait: g.wait, moved: g.moved };
          out.pts.push(p);
          // שלב אחד קדימה — בסדר: השלב היה גמור כבר (m20 מיד אחרי m19: יוסף כבר בסירה). אחורה או שניים קדימה — לא
          if (!b || b.id !== id || b.index < a.index || b.index > a.index + 1) out.bad.push('לא המשיך: ' + JSON.stringify(p));
          return !!b;
        };
        // הפתיח
        if (M.active() && M.active().intro && !point('intro')) return out;
        for (let guard = 0; guard < 60 && M.active(); guard++) {
          const a = M.active();
          if (a.intro) { T.step(20); continue; }
          const sid = a.stepId, idx = a.index;
          if (!point('enter')) return out;
          // שלבים פנימיים
          const inner = { talk: ['walk', 'talk'], deliver: ['pick', 'load', 'drop', 'unload', 'place', 'install'], collect: ['load', 'go'], race: ['run'], install: ['work'], inspect: ['look'], wait_time: ['wait'] }[a.type] || [];
          for (const ph of inner) {
            const c = M.active();
            if (!c || c.stepId !== sid) break;
            const r = await G.solve(id, { untilStep: sid, untilPhase: ph, guard: 160, onlyStep: sid });
            if (r.failed && r.failed.length) out.bad.push(sid + ' נכשל בדרך: ' + r.failed);
            const d = M.active();
            if (!d || d.stepId !== sid) break;
            if (!r.ok) continue;
            if (ph === 'run') await G.solve(id, { guard: 5, onlyStep: sid }); // כמה נקודות ביקורת קדימה
            const e = M.active();
            if (!e || e.stepId !== sid) break;
            if (!point(ph)) return out;
          }
          if (a.type === 'chase' || a.type === 'follow') {
            await G.solve(id, { guard: a.type === 'chase' ? 6 : 14, onlyStep: sid });
            const d = M.active();
            if (d && d.stepId === sid && !point('mid')) return out;
          }
          // שלב של פרק: נקודה בכל שלב פנימי חדש (עד 4)
          if (!inner.length && a.type !== 'chase' && a.type !== 'follow' && a.type !== 'drive_to') {
            const seen = new Set([a.phase || '']);
            for (let k = 0; k < 60 && seen.size < 5 && M.active() && M.active().stepId === sid; k++) {
              const q = await G.solve(id, { guard: 1, onlyStep: sid });
              if (q.failed && q.failed.length) { out.bad.push(sid + ' נכשל בדרך: ' + q.failed); return out; }
              const c = M.active();
              if (!c || c.stepId !== sid || c.scene || c.need || seen.has(c.phase || '')) continue;
              seen.add(c.phase || '');
              if (!point('~' + c.phase)) return out;
            }
          }
          // עד סוף השלב
          for (let k = 0; k < 600 && M.active() && M.active().stepId === sid; k++) {
            const r = await G.solve(id, { guard: 10, onlyStep: sid });
            out.forced.push(...r.forced);
            if (r.failed && r.failed.length) { out.bad.push(sid + ' נכשל אחרי טעינה: ' + r.failed); return out; }
          }
          if (M.active() && M.active().stepId === sid) { out.bad.push(sid + ' לא הסתיים: ' + JSON.stringify(M.active())); return out; }
          if (M.active() && M.active().index !== idx + 1) out.bad.push(sid + ' קפץ ל-' + M.active().stepId);
        }
        out.done = M.isDone(id);
        out.reps = G.snap().repairs.slice(n0 >= 50 ? 0 : n0).filter((x) => x.id === id).map((x) => x.stepId + ' ' + x.kind + ':' + x.action);
        out.steps = ids.length;
        return out;
      }, [id, STEPS[id]]);
      points += r.pts.length;
      exact += r.pts.filter((p) => !/^start/.test(p.how)).length;
      starts = starts.concat(r.pts.filter((p) => /^start/.test(p.how)).map((p) => `${p.step}/${p.tag}`));
      reps.push(...r.reps);
      const steps = new Set(r.pts.map((p) => p.step)).size;
      ok(`${id}: ${r.pts.length} נקודות ב-${steps}/${r.steps} שלבים — ממשיך ומסתיים`, r.done && steps === r.steps && !r.bad.length && !r.forced.length, r.bad.concat(r.forced.length ? ['כפייה ' + r.forced] : []).join(' | ') || r.pts.filter((p) => p.tag !== 'enter' && p.tag !== 'intro').map((p) => `${p.step.split('.')[1]}/${p.tag}→${p.phase2 || '-'}${p.left2 != null ? ' ' + Math.round(p.left) + '→' + Math.round(p.left2) : ''}`).join(' '));
      if (r.bad.length && argv.includes('--verbose')) console.log(JSON.stringify(r.pts, null, 0));
    }
    console.log(`  ${points} נקודות: ${exact} ממשיכות מאותו מקום, ${starts.length} חוזרות לתחילת השלב: ${starts.join(' ')}`);
    console.log('  תיקונים שנרשמו בדרך:', reps.join(', ') || 'אין');
    const se = await sysErrors(page);
    ok('א: אין שגיאות', !se.length && !errors.length, se.concat(errors).slice(0, 4).join(' | '));
    await page.close();
  }

  // ---------- ב) חבלות ----------
  if (run('b')) {
    console.log('— ב) חבלות מכוונות');
    const { page, errors } = await open('?test=guard');
    const r = await page.evaluate(() => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), N = T.api('npc'), AU = T.api('audio'), W = T.api('world'), U = T.api('ui');
      T.api('city').rooms = () => null; // הניסויים כאן רצים בלי הפסקה: כניסה לחדר (import) לא נגמרת, והשליטה נשארת נעולה לכל הניסויים שאחריה. בודקים את השיחות בחוץ
      const out = {}, TALK = 2; // m19.s2 — שיחה פנים אל פנים עם נחום
      T.step(30);
      G.reg();
      const trial = (name, fn) => {
        if (M.active()) M.abort();
        T.input.clear();
        const n0 = G.snap().repairs.length;
        let res;
        try { res = fn() || {}; } catch (e) { res = { err: e.message }; }
        res.reps = G.snap().repairs.slice(n0).map((x) => x.stepId + ' ' + x.kind + ':' + x.action);
        res.ev = T.events(300).filter((e) => e.type === 'mission:repair').length;
        out[name] = res;
      };
      // רכב התפקיד (הגרר) נמחק כשיוסף ליד
      trial('רכב התפקיד נמחק (m04)', () => {
        M.start('m04', { force: true, from: 1 }); T.step(60);
        const a = M.active(), vid = a.needVid, v = V.get(vid);
        P.exit(); P.teleport(v.x + 20, v.z, 0); T.step(40);
        V.despawn(vid); T.step(90);
        const b = M.active(), w = b && V.get(b.needVid);
        const res = G.solve('m04');
        return { pass: !!w && w.type === v.type && w.id !== vid && res.ok && !res.forced.length, info: [v.type, w && w.type, res.ok, res.why] };
      });
      // הרכב עם המטען נמחק באמצע הנסיעה (בלי הגנה: אין מה לפרוק — תקוע לנצח)
      trial('הרכב עם המטען נמחק (m08.s1)', () => {
        M.start('m08', { force: true });
        const s = G.solve('m08', { untilStep: 'm08.s1', untilPhase: 'drop' });
        T.step(30);
        const vid = P.vehicle(), v = V.get(vid);
        V.despawn(vid); T.step(120);
        const car = M.realState().props.filter((p) => p.where === 'car').length;
        const res = G.solve('m08', { untilStep: 'm08.s2' });
        return { pass: s.ok && car >= 1 && res.ok && !res.forced.length, info: [s.ok, s.why, v && v.type, car, res.ok, res.why] };
      });
      // הדמות נמחקת באמצע שיחה — השיחה ממשיכה עד הסוף, והשליטה חוזרת
      trial('הדמות נמחקה באמצע שיחה', () => {
        const at = () => { const S = M._scenes && M._scenes.state(); return S ? S.index : -1; };
        // השיחה הראשונה שיש בה סצנה עם דמות: ניגשים, ומחכים לשורה השנייה
        for (const [id, i] of [['m10', 6], ['m05', 3], ['m18', 2], ['m01', 1]]) {
          if (M.active()) M.abort();
          M.start(id, { force: true, from: i });
          let g = 0, lines = -1;
          while (lines < 1 && g++ < 500 && M.active() && M.active().index === i) { const a0 = M.active(); if (a0.need === 'foot') { P.exit(); T.step(40); } if (a0.phase === 'walk' && a0.target) P.teleport(a0.target.x + 1.6, a0.target.z, 0); T.step(5); lines = Math.max(lines, at()); }
          const S0 = M._scenes.state(), c = S0 && S0.cast.find((x) => x.exists);
          if (lines < 1 || !c) continue;
          N.despawn(c.id); T.step(30);
          const cont = at();
          for (g = 0; g < 400 && M.active() && M.active().index === i; g++) T.step(20);
          const a = M.active();
          return { pass: (!a || a.index === i + 1) && P.controlEnabled(), info: [id, c.id, 'שורה ' + lines, 'אחרי ' + cont, a ? a.index : 'הושלמה'] };
        }
        return { pass: false, info: ['לא נמצאה סצנה'] };
      });
      // voice-end לא מגיע: הקול מתחיל ואף פעם לא מודיע שנגמר (שיחת טלפון — comms)
      const mute = (started) => {
        const say = AU.say, sp = AU.speaking;
        let n = 0;
        AU.say = (who, text, o) => { const id = 'mute' + ++n; if (started) T.emit('audio:voice-start', { id, who, text, lineId: o && o.lineId, duration: 2, channel: 'dialog' }); return id; };
        AU.speaking = () => false;
        return () => { AU.say = say; AU.speaking = sp; };
      };
      trial('voice-end מושתק בשיחת טלפון (m13.s3)', () => {
        const back = mute(true);
        M.start('m13', { force: true, from: 2 });
        let g = 0; while (M.active() && g++ < 300) T.step(20);
        back();
        return { pass: !M.active() && M.isDone('m13'), info: [g * 20 / 60 + ' שנ׳'] };
      });
      trial('voice-end מושתק פנים אל פנים (m19.s2)', () => {
        const back = mute(true);
        M.start('m19', { force: true, from: TALK }); G.approach();
        let g = 0; while (M.active() && M.active().index === TALK && g++ < 300) T.step(20);
        back();
        return { pass: M.active() && M.active().index === TALK + 1 && P.controlEnabled(), info: [g * 20 / 60 + ' שנ׳'] };
      });
      trial('קול שלא התחיל בכלל, פנים אל פנים (m19.s2)', () => {
        const back = mute(false);
        M.start('m19', { force: true, from: TALK }); G.approach();
        let g = 0; while (M.active() && M.active().index === TALK && g++ < 400) T.step(20);
        back();
        return { pass: M.active() && M.active().index === TALK + 1, info: [g * 20 / 60 + ' שנ׳'] };
      });
      trial('שליטה נעולה (m03)', () => {
        M.start('m03', { force: true }); T.step(120);
        P.setControlEnabled(false);
        let g = 0; while (!P.controlEnabled() && g++ < 60) T.step(10);
        return { pass: P.controlEnabled(), info: [Math.round(g * 10 / 6) / 10 + ' שנ׳'] };
      });
      trial('מסך שנשאר שחור (m03)', () => {
        M.start('m03', { force: true }); T.step(120);
        U.fade(true, 0);
        let g = 0; while (U.faded() && g++ < 60) T.step(10);
        return { pass: !U.faded(), info: [Math.round(g * 10 / 6) / 10 + ' שנ׳'] };
      });
      // דמות בתוך בניין / מתחת לקרקע
      const building = () => { const p = P.position(); let best = null, bd = 1e9; for (const b of W.data().buildings) { let x = 0, z = 0; for (const q of b.poly) { x += q[0]; z += q[1]; } x /= b.poly.length; z /= b.poly.length; const xs = b.poly.map((q) => q[0]), zs = b.poly.map((q) => q[1]); const w = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)); const d = Math.hypot(x - p.x, z - p.z); if (w > 14 && d < bd) { bd = d; best = { x, z, d }; } } return best; };
      trial('דמות בתוך בניין (m03)', () => {
        M.start('m03', { force: true, from: 0 }); T.step(60);
        const b = building();
        { const q = P.position(); N.spawn('zeev', { x: q.x + 5, z: q.z, heading: 0 }); T.step(40); } // הייתה בחוץ
        N.spawn('zeev', { x: b.x, z: b.z, heading: 0, y: W.heightAt(b.x, b.z) }); T.step(5);
        const p = P.position(); P.teleport(p.x, p.z, Math.atan2(-(b.x - p.x), b.z - p.z)); // הגב אל הבניין
        let g = 0, n = null; do { T.step(10); n = N.get('zeev'); } while (g++ < 40 && n && Math.hypot(n.x - b.x, n.z - b.z) < 1);
        const d = n && Math.hypot(n.x - b.x, n.z - b.z);
        N.despawn('zeev');
        return { pass: d > 3, info: [Math.round(b.d), d && Math.round(d), Math.round(g * 10 / 6) / 10 + ' שנ׳'] };
      });
      trial('דמות מתחת לקרקע (m03)', () => {
        M.start('m03', { force: true, from: 0 }); T.step(60);
        const p = P.position(), x = p.x + 12, z = p.z + 12, y = W.heightAt(x, z);
        N.spawn('zeev', { x, z, heading: 0 }); T.step(40);
        N.spawn('zeev', { x, z, heading: 0, y: y - 6 });
        let g = 0, n = null; do { T.step(10); n = N.get('zeev'); } while (g++ < 40 && n && n.y < y - 3);
        const yy = n && n.y;
        N.despawn('zeev');
        return { pass: yy > y - 1.5, info: [y - 6, yy] };
      });
      // המלווה נמחק באמצע ההליכה
      trial('המלווה נמחק (הליכה עם דמות)', () => {
        { const q = T.api('world').poi('port_gate'); if (P.vehicle()) { P.exit(); T.step(60); } P.teleport(q.x, q.z, 0); T.step(5); }
        M.start('g_walk', { force: true }); T.step(30);
        if (P.vehicle()) { P.exit(); T.step(60); }
        const had = !!N.get('yaakov');
        N.despawn('yaakov'); T.step(90);
        return { pass: had && !!N.get('yaakov'), info: [had] };
      });
      // הגרר שמחכה — בתוך הנהר
      trial('רכב התפקיד במים (m04)', () => {
        M.start('m04', { force: true, from: 1 }); T.step(60);
        const a = M.active(), vid = a.needVid;
        P.exit(); T.step(60);
        let w = null; const p = P.position();
        for (let r = 20; r < 1500 && !w; r += 20) for (let k = 0; k < 24 && !w; k++) { const x = p.x + Math.cos(k / 24 * 6.283) * r, z = p.z + Math.sin(k / 24 * 6.283) * r; if (W.isWater(x, z) && W.heightAt(x, z) < -2 && W.isWater(x + 10, z) && W.isWater(x - 10, z)) w = { x, z }; }
        V.teleport(vid, { x: w.x, z: w.z, heading: 0 });
        const land = W.nearestRoad(w.x, w.z, 600); P.teleport(land.x, land.z, 0); T.step(240);
        const b = M.active(), v = V.get((b && b.needVid) || vid);
        return { pass: !!v && !W.isWater(v.x, v.z), info: [vid, v && v.id, w, v && [Math.round(v.x), Math.round(v.z)], b && b.objective] };
      });
      if (M.active()) M.abort();
      return out;
    });
    for (const [name, x] of Object.entries(r)) ok(`${name}: תוקן לבד ונרשם`, x.pass && x.reps.length >= 1, `${x.err || ''} ${JSON.stringify(x.info || '')} · ${x.reps.join(', ') || 'לא נרשם תיקון'}`);
    ok('mission:repair נפלט', Object.values(r).some((x) => x.ev > 0));
    const se = await sysErrors(page);
    ok('ב: אין שגיאות', !se.length && !errors.length, se.concat(errors).slice(0, 4).join(' | '));
    await page.close();
  }

  // ---------- ג) בלי תיקוני שווא ----------
  if (run('c')) {
    console.log('— ג) 5 דקות של עמידה במקום, ושיטוט');
    const { page, errors } = await open('?test=guard');
    const places = [['m01', 0], ['m01', 4], ['m02', 1], ['m02', 3], ['m03', 0], ['m04', 0], ['m05', 1], ['m06', 3], ['m07', 2], ['m08', 3], ['m10', 1], ['m11', 1], ['m12', 0], ['m14', 1], ['m16', 2], ['m17', 1], ['m19', 3], ['m20', 1], ['m21', 1], ['m24', 1], ['m27', 2], ['m30', 0]];
    for (const [id, i] of places) {
      if (IDS.length && !IDS.includes(id)) continue;
      const r = await page.evaluate(([id, i]) => {
        const T = window.__TC3D, M = T.api('missions');
        if (M.active()) M.abort();
        const n0 = G.snap().repairs.length, sq = T.events(1)[0].seq;
        M.start(id, { force: true, from: i });
        T.step(120);
        if (M.active() && M.active().need === 'foot') { T.api('player').exit(); T.step(120); }
        for (let k = 0; k < 60; k++) T.step(300); // 5 דקות
        const a = M.active();
        return { reps: G.snap().repairs.slice(n0).map((x) => x.stepId + ' ' + x.kind + ':' + x.action), a: a && a.stepId, obj: a && a.objective, un: T.events(300).filter((e) => e.seq > sq && e.type === 'player:unstuck').length };
      }, [id, i]);
      ok(`${id}.s${i + 1}: 5 דקות במקום — אפס תיקונים`, !r.reps.length && r.a, `${r.a} · ${r.obj} ${r.reps.join(', ')}`);
    }
    const w = IDS.length && !IDS.includes('walk') ? { reps: [], a: 'לא נבדק בחלק הזה' } : await page.evaluate(() => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
      M.abort();
      const n0 = G.snap().repairs.length;
      M.start('m09', { force: true });
      T.step(60);
      // שיטוט: נוסעים בגז בעיר, יוצאים מהרכב, הולכים, תפריט פתוח, וחוזרים
      const car = V.spawn('sedan', { x: P.position().x + 4, z: P.position().z, heading: 0 }); P.enter(car); T.step(120);
      T.input.hold('up'); for (let k = 0; k < 30; k++) { T.input[k % 3 ? 'release' : 'hold']('right'); T.step(120); } T.input.clear();
      T.step(200); P.exit(); T.step(120);
      T.input.hold('up'); for (let k = 0; k < 20; k++) { T.input[k % 2 ? 'release' : 'hold']('left'); T.step(120); } T.input.clear();
      T.api('ui').openPhone && T.api('ui').openPhone(); T.step(1200); T.api('ui').closePhone && T.api('ui').closePhone();
      T.step(600);
      return { reps: G.snap().repairs.slice(n0).map((x) => x.stepId + ' ' + x.kind + ':' + x.action), a: M.active() && M.active().stepId };
    });
    ok('שיטוט ברכב וברגל, טלפון פתוח 20 שנ׳ — אפס תיקונים', !w.reps.length, `${w.a} ${w.reps.join(', ')}`);
    const se = await sysErrors(page);
    ok('ג: אין שגיאות', !se.length && !errors.length, se.concat(errors).slice(0, 4).join(' | '));
    await page.close();
  }

  // ---------- ד) "נסה שוב" מנקודת ביניים ----------
  if (run('d')) {
    console.log('— ד) "נסה שוב" מנקודת ביניים');
    const { page, errors } = await open('?test=missions');
    const r = await page.evaluate(() => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player');
      const out = {}, race = 3; // m06.s4
      T.step(30);
      // משלוח: העמסנו, נגמר הזמן → המטען ברכב, השעון חזר
      M.start('m03', { force: true });
      G.solve('m03', { untilStep: 'm03.s1', untilPhase: 'drop' });
      T.step(60);
      const p0 = P.position();
      P.teleport(p0.x + 300, p0.z, 0); T.step(120);
      M.fail('time'); T.step(20);
      M.trigger('retry'); T.step(5);
      const a = M.active();
      out.deliver = { phase: a && a.phase, left: a && a.timeLeft, cargo: M.realState().cargo, need: a && a.need, d: Math.round(Math.hypot(P.position().x - p0.x, P.position().z - p0.z)) };
      out.deliverEnd = G.solve('m03');
      // מירוץ: אחרי 5 נקודות
      M.start('m06', { force: true, from: race });
      let g = 0, k = 0;
      out.trace = [];
      while (g++ < 120 && k < 5 && M.active()) { G.solve('m06', { guard: 1 }); if (M.active() && out.trace[out.trace.length - 1] !== M.active().objective) out.trace.push(M.active().objective); const m = /נקודה (\d+)\//.exec((M.active() || {}).objective || ''); k = m && M.active().phase === 'run' ? Number(m[1]) - 1 : 0; }
      T.step(40);
      out.kFail = k; out.ended = T.events(300).filter((e) => /^(mission:(failed|completed)|police:busted|race:finished)$/.test(e.type)).map((e) => e.type + ':' + JSON.stringify(e.payload)).slice(-4);
      M.fail('race'); T.step(20); M.trigger('retry'); T.step(3);
      out.count = (M.active() || {}).phase;
      T.step(240);
      out.race = M.active() && M.active().objective;
      out.raceEnd = G.solve('m06');
      // שלושה כישלונות מאותה נקודה במירוץ → תחילת השלב
      M.start('m06', { force: true, from: race }); g = 0; k = 0;
      while (g++ < 120 && k < 4) { G.solve('m06', { guard: 1 }); const m = /נקודה (\d+)\//.exec((M.active() || {}).objective || ''); k = m && M.active().phase === 'run' ? Number(m[1]) - 1 : 0; }
      T.step(40); out.tries = [];
      for (let i = 0; i < 5; i++) { M.fail('race'); T.step(20); M.trigger('retry'); T.step(265); const m = /נקודה (\d+)\//.exec((M.active() || {}).objective || ''); out.tries.push(m ? Number(m[1]) - 1 : -1); }
      M.abort();
      return out;
    });
    ok('m03: "נסה שוב" אחרי ההעמסה — השלט ברכב, שלב הנסיעה, השעון מלא', r.deliver.phase === 'drop' && r.deliver.cargo.length === 1 && r.deliver.left >= 240 * 0.6 && r.deliver.d < 80, JSON.stringify(r.deliver));
    ok('m03: הושלמה מנקודת הביניים', r.deliverEnd.ok && !r.deliverEnd.forced.length, r.deliverEnd.why);
    const kn = Number((/נקודה (\d+)\//.exec(r.race || '') || [])[1]) - 1;
    ok('m06: "נסה שוב" מנקודה שלישית (3, 6…), אחרי ספירה', r.kFail >= 5 && r.count === 'count' && kn >= 3 && kn <= 5, `נכשל אחרי ${r.kFail}, חזר ל-${kn} · ${r.race}${r.kFail >= 5 ? '' : ' · ' + JSON.stringify([r.trace.slice(-6), r.ended])}`);
    ok('m06: הושלמה מנקודת הביניים', r.raceEnd.ok && !r.raceEnd.forced.length, r.raceEnd.why + r.raceEnd.failed);
    ok('m06: אחרי 3 כישלונות מאותה נקודה — קו הזינוק', r.tries[0] >= 3 && r.tries[2] >= 3 && r.tries[3] <= 1, r.tries.join(' '));
    ok('ד: אין שגיאות', !errors.length && !(await sysErrors(page)).length, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // ---------- ז) תקלות שנמצאו במשחק אמיתי (מכונה 60) ----------
  if (run('g')) {
    console.log('— ז) התקלות מהמשחק האמיתי');
    const { page, errors } = await open('?test=missions');
    const r = await page.evaluate(([S]) => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
      const out = {};
      G.reg();
      const begin = (id, i) => { if (M.active()) M.abort(); T.input.clear(); M.start(id, { force: true, from: i }); };
      T.step(30);
      // 1. משלוח ליד היעד; איסוף 2 מתוך 4
      begin('m03', 0);
      G.solve('m03', { untilStep: S.m03[0], untilPhase: 'drop' });
      { const t = M.active().target; P.teleport(t.x + 45, t.z, 0); T.step(30); const g = G.reload(); out.near = { from: g.a.phase, to: g.b && g.b.phase, cargo: M.realState().cargo.length, left: [g.a.timeLeft, g.b && g.b.timeLeft], moved: g.moved }; }
      begin('g_collect', 0);
      { let n = 0; const got = () => Number((/(\d)\/\d/.exec((M.active() || {}).objective || '') || [])[1] || 0); while (got() < 2 && n++ < 300) G.solve('g_collect', { guard: 1 }); const a = got(); const g = G.reload(); out.collect = { before: a, after: got(), obj: g.b && g.b.objective }; }
      // 2. התקנה על רכב בלי at (m01.s5), והתדלוק של m02 — אחרי טעינה השלב מחכה לפעולה, ולא מדולג
      for (const [k, id, i] of [['fit', 'm01', 4], ['fuel', 'm02', 3]]) {
        begin(id, i);
        G.solve(id, { untilStep: S[id][i], onlyStep: S[id][i] });
        const g = G.reload(); T.step(300); const b = M.active();
        if (k === 'fuel') { // ובאמצע המזיגה
          const s = G.solve(id, { untilStep: S[id][i], untilPhase: 'carry', onlyStep: S[id][i] });
          for (let n = 0; n < 40 && !/%/.test((M.active() || {}).objective || ''); n++) { const a = M.active(); if (a.need === 'foot') { P.exit(); T.step(60); continue; } if (a.target) P.teleport(a.target.x, a.target.z, 0); T.step(5); if (/^F — /.test(M.active().objective)) M.trigger('interact'); T.step(60); }
          const o0 = (M.active() || {}).objective, g2 = G.reload(); out.pour = { ok: s.ok, before: o0, phase: g2.b && g2.b.phase, how: g2.last && g2.last.how };
        }
        out[k] = { a: g.a && g.a.stepId, b: b && b.stepId, phase: b && b.phase, obj: b && b.objective, how: g.last };
        const e = G.solve(id, { untilStep: S[id][i + 1] }); out[k].end = e.ok && !e.forced.length; out[k].why = e.why;
      }
      // 3. בדיקה ברכב המרדף (m13.s2), כשהרכב של השחקן קרוב יותר
      begin('g_clue', 0);
      G.solve('g_clue', { untilStep: 'gk.2' });
      {
        const a = M.active(), c0 = a.target && V.nearest(a.target.x, a.target.z, 6), type = c0 && V.get(c0).type;
        const p = P.position(); const mine = V.spawn('van', { x: p.x + 1, z: p.z + 3, heading: 0 }, { driver: 'none' });
        const g = G.reload(); const b = M.active(), t = b && b.target;
        const c1 = t && V.nearest(t.x, t.z, 6), type1 = c1 && V.get(c1).type;
        out.chaseCar = { type, type1, step: b && b.stepId, d: t && a.target && Math.round(Math.hypot(t.x - a.target.x, t.z - a.target.z)) };
        V.despawn(mine);
      }
      // 4. טעינה בשלב הראשון — הפתיח לא מתנגן שוב
      begin('m01', 0);
      { let n = 0; while (T.state().missions.comms && n++ < 200) T.step(10); T.step(60); const seq = T.events(1)[0].seq; const g = G.reload(); T.step(120); const said = T.events(300).filter((e) => e.seq > seq && e.type === 'audio:voice-start' && /^m01/.test(e.payload.lineId || '')).map((e) => e.payload.lineId); out.intro = { step: g.b && g.b.stepId, intro: !!(g.b && g.b.intro), said }; }
      // 5. "נסה שוב" במירוץ m08.s4
      const last = S.m08.length - 1;
      for (const [k, want] of [['start', 0], ['mid', 4]]) {
        begin('m08', last);
        const w = T.api('world').poi('garage_turbo');
        const num = () => { const a = M.active(); const m = /נקודה (\d+)\//.exec((a && a.objective) || ''); return a && a.phase === 'run' && m ? Number(m[1]) - 1 : -1; };
        let n = 0; while (num() < want && n++ < 200) G.solve('m08', { guard: 1 });
        T.step(40);
        const line = M.active().phase === 'run';
        M.fail('slow'); T.step(20); M.trigger('retry'); T.step(8);
        const a = M.active(), p = P.position();
        out['race_' + k] = { line, phase: a && a.phase, garage: Math.round(Math.hypot(p.x - w.x, p.z - w.z)), tg: a && a.target && Math.round(Math.hypot(p.x - a.target.x, p.z - a.target.z)) };
        T.step(260); out['race_' + k].k = num();
        out['race_' + k].left = M.active() && M.active().objective;
      }
      M.abort();
      return out;
    }, [STEPS]);
    ok('1. m03: טעינה ליד היעד — עדיין בנסיעה, השלט ברכב', r.near.from === 'drop' && r.near.to === 'drop' && r.near.cargo >= 1 && r.near.moved < 5, JSON.stringify(r.near));
    ok('1. collect: טעינה אחרי 2 חלקים — נשארים 2', r.collect.before === 2 && r.collect.after === 2, JSON.stringify(r.collect));
    for (const k of ['fit', 'fuel']) ok(`2. ${r[k].a}: טעינה באמצע התקנה / תדלוק — השלב לא מדולג, ומסתיים בפעולה`, r[k].a && r[k].a === r[k].b && r[k].end, JSON.stringify(r[k]));
    ok('2. m02.s4: טעינה באמצע המזיגה — הג\'ריקן ביד', r.pour.phase === 'carry' && r.pour.how === 'exact' && /%/.test(r.pour.before), JSON.stringify(r.pour));
    ok('3. inspect על missionCar: אחרי טעינה — אותו רכב מרדף, לא של השחקן', !!r.chaseCar.type && r.chaseCar.type === r.chaseCar.type1 && r.chaseCar.d < 5, JSON.stringify(r.chaseCar));
    ok('4. m01.s1: אחרי טעינה הפתיח לא מתנגן שוב', r.intro.step === STEPS.m01[0] && !r.intro.intro && !r.intro.said.length, JSON.stringify(r.intro));
    ok('5. m08 מירוץ: נכשל בהתחלה — "נסה שוב" בקו הזינוק', r.race_start.garage > 500 && r.race_start.k >= 0 && r.race_start.k <= 1, JSON.stringify(r.race_start));
    ok('5. m08 מירוץ: נכשל אחרי 4 — "נסה שוב" מהנקודה השלישית', r.race_mid.k >= 3 && r.race_mid.k <= 4, JSON.stringify(r.race_mid));
    ok('ז: אין שגיאות', !errors.length && !(await sysErrors(page)).length, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // ---------- ח) הפעולות של kit.js (save / restore / repair משלהן) ושיחת סיום ----------
  if (run('h')) {
    console.log('— ח) take · fit · open · search · cable · give · put, ושיחת סיום');
    const { page, errors } = await open('?test=missions');
    const r = await page.evaluate(() => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player');
      T.step(30);
      const at = 'city_square', out = {};
      const w = T.api('world').poi(at); if (P.vehicle()) { P.exit(); T.step(60); } P.teleport(w.x, w.z, 0); T.step(5);
      const defs = {
        take: [{ type: 'take', prop: { kind: 'keys', label: 'המפתחות' } }], fit: [{ type: 'fit', prop: { kind: 'gear', label: 'הגלגל', r: 0.2 }, into: 'המנוע', turns: 3 }],
        open: [{ type: 'open', what: 'chest', reveal: 'briefcase' }], search: [{ type: 'search', spots: ['crate', 'drawer', 'bin'], found: { kind: 'keys', label: 'המפתח' } }],
        cable: [{ type: 'cable', a: at, b: 'near', label: 'הכבל', seconds: 1.5 }], give: [{ type: 'give', from: 'shuki', prop: 'keys' }], put: [{ type: 'put', prop: { kind: 'sack', label: 'השק' } }],
        outro: [{ type: 'timer', seconds: 1, objective: 'רגע' }],
      };
      for (const [k, steps] of Object.entries(defs)) {
        const id = 'g_' + k, res = { pts: [] };
        M.register({ id, title: id, start: { after: ['never'] }, steps: steps.map((s, i) => ({ id: 'g.' + k + i, at, ...s })), outro: k === 'outro' ? { kind: 'call', lines: [{ id: 'g.1', char: 'rivi', text: 'כל הכבוד, יוסף. ניפגש מחר במוסך.' }, { id: 'g.2', char: 'rivi', text: 'ואל תשכח את המפתחות.' }] } : undefined });
        if (M.active()) M.abort();
        M.start(id, { force: true }); T.step(5);
        let last = '';
        for (let n = 0; n < 200 && M.active(); n++) {
          const a = M.active(), key = a.stepId + (a.phase || '') + (a.intro ? 'intro' : '');
          if (key !== last) { last = key; const g = G.reload(); res.pts.push((a.intro ? 'outro' : a.phase || 'enter') + '→' + (g.b ? (g.b.intro ? 'outro' : g.b.phase || 'enter') : 'X') + (g.last && g.last.how !== 'exact' ? '(' + g.last.why + ')' : '')); if (!g.b) break; }
          G.solve(id, { guard: 1 });
        }
        res.done = M.isDone(id);
        out[k] = res;
      }
      return out;
    });
    for (const [k, x] of Object.entries(r)) ok(`${k}: save → load בכל שלב פנימי, ומסתיים`, x.done && x.pts.length && !x.pts.some((p) => /X/.test(p)), x.pts.join(' '));
    ok('ח: אין שגיאות', !errors.length && !(await sysErrors(page)).length, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // ---------- ה) דף חדש, ושמירה ישנה ----------
  if (run('e')) {
    console.log('— ה) טעינה בדף חדש ושמירה ישנה');
    const grab = (id, step, phase, more) => async (page) => page.evaluate(async ([id, step, phase, more, ids]) => {
      const T = window.__TC3D, M = T.api('missions');
      if (M.active()) M.abort();
      M.start(id, { force: true, from: step });
      const sid = ids[step];
      const s = await G.solve(id, { untilStep: sid, untilPhase: phase || undefined, onlyStep: sid });
      for (let i = 0; i < (more || 0); i++) await G.solve(id, { guard: 1, onlyStep: sid });
      const J = JSON.stringify; let data = null;
      JSON.stringify = (v, ...a) => { if (v && v.systems && v.clock) data = J(v); return J(v, ...a); };
      T.save('x'); JSON.stringify = J;
      return { ok: s.ok, data, a: M.active(), bytes: J(JSON.parse(data).systems.missions.guard).length };
    }, [id, step, phase, more, STEPS[id]]);
    const cases = [['m08', 0, 'drop', 0], ['m06', 3, 'run', 4], ['m21', 1, 'place', 0], ['m05', 7, 'drop', 0], ['m05', 5, 'load', 0], ['m20', 1, 'run', 4], ['m17', 1, '', 8], ['m24', 2, '', 6], ['m01', 4, '', 0], ['m02', 3, 'carry', 0], ['m28', 0, 'drop', 0], ['m18', 3, 'load', 0], ['m04', 2, '', 6]];
    for (const c of cases) {
      if (IDS.length && !IDS.includes(c[0])) continue;
      const A1 = await open('?test=missions');
      const s = await grab(...c)(A1.page);
      await A1.page.close();
      const B1 = await open('?test=missions');
      const r = await B1.page.evaluate(async ([data, id]) => {
        const T = window.__TC3D, M = T.api('missions');
        T.step(20); T.save('x');
        const P0 = JSON.parse; let used = false;
        JSON.parse = (t, ...a) => { if (!used) { used = true; return P0(data); } return P0(t, ...a); };
        T.load('x'); JSON.parse = P0;
        let n = 0; while (!M.active() && n++ < 24) T.step(10);
        T.step(3);
        const b = M.active(), rs = G.snap().restores;
        const e = await G.solve(id);
        return { b, how: rs[rs.length - 1], e: { ok: e.ok, why: e.why, forced: e.forced, failed: e.failed }, reps: G.reps() };
      }, [s.data, c[0]]);
      ok(`דף חדש: ${c[0]}.s${c[1] + 1} ${c[2]} — ממשיך מאותו מקום ומסתיים`, s.ok && r.b && r.b.stepId === s.a.stepId && r.e.ok && !r.e.forced.length, `${s.a.phase || '-'} ${s.a.objective} → ${r.b && (r.b.phase || '-')} ${r.b && r.b.objective} · ${JSON.stringify(r.how)} · ${s.bytes} בתים ${r.e.why}${r.e.failed} ${r.reps.join(',')}`);
      if (B1.errors.length) ok('בלי שגיאות', false, B1.errors[0]);
      await B1.page.close();
    }
  }

  // ---------- ט) שמירה ישנה ----------
  if (run('i')) {
    console.log('— ט) שמירה ישנה (v:1 בלי guard) ושמירה פגומה');
    const { page, errors } = await open('?test=missions');
    const old = await page.evaluate(() => {
      const T = window.__TC3D, M = T.api('missions');
      T.step(20); T.save('x');
      const tryLoad = (mis) => {
        const P0 = JSON.parse; let used = false;
        JSON.parse = (t, ...a) => { const v = P0(t, ...a); if (!used) { used = true; v.systems.missions = mis(v.systems.missions); } return v; };
        T.load('x'); JSON.parse = P0; T.step(200);
        const act = M.active() && M.active().stepId;
        const av = M.available().map((x) => x.id);
        if (!M.active()) { const p = T.api('player').position(); T.api('player').teleport(p.x + 260, p.z + 130, 0); T.step(31); T.input.tap('mission'); T.step(3); }
        const g = M.active();
        if (g) M.abort();
        return { act, av, after: g && g.stepId, idx: g && g.index };
      };
      const base = (m) => { const { guard, ...o } = m; return { ...o, done: ['m01', 'm02', 'm03'], resume: { m04: 1 }, readyIn: { m04: 999 } }; };
      return { old: tryLoad(base), junk: tryLoad((m) => ({ ...base(m), guard: { v: 1, on: 1, cp: { id: 'm04', index: 9 } } })), gone: tryLoad((m) => ({ ...base(m), guard: { v: 1, on: 1, cp: { v: 1, id: 'm04', index: 1, stepId: 'm04.zzz', type: 'race', veh: [], pose: { x: 1, z: 1 } } } })) };
    });
    ok('שמירה ישנה (בלי guard): נטענת, m04 זמינה, G ממשיך מהשלב השני', old.old.act === null && old.old.av.includes('m04') && old.old.idx === 1, JSON.stringify(old.old));
    ok('guard פגום — מתעלמים, כמו שמירה ישנה', old.junk.act === null && old.junk.idx === 1, JSON.stringify(old.junk));
    ok('שלב שכבר לא קיים בנתונים — ממשיכים מתחילת השלב שבאותו מקום', old.gone.act === 'm04.s2', JSON.stringify(old.gone));
    ok('ט: אין שגיאות', !errors.length && !(await sysErrors(page)).length, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // ---------- ו) משחק נקי ----------
  if (run('f')) {
    console.log('— ו) כל המשימות ברצף, בלי טעינות: אילו תיקונים נרשמו');
    const { page, errors } = await open('?test=missions');
    const ids = IDS.length ? IDS : await page.evaluate(() => window.__TC3D.api('missions').list().filter((m) => m.kind === 'story').map((m) => m.id));
    let reps = [], bad = [];
    for (const id of ids) {
      const r = await page.evaluate(async (id) => { const n = G.snap().repairs.filter((x) => x.id === id).length; const e = await window.__solveMission(id, {}); return { ok: e.ok && !e.forced.length, why: e.why, reps: G.snap().repairs.filter((x) => x.id === id).slice(n).map((x) => x.stepId + ' ' + x.kind + ':' + x.action) }; }, id);
      reps = reps.concat(r.reps);
      if (!r.ok) bad.push(id + ' ' + r.why);
    }
    ok('כל המשימות הושלמו', !bad.length, bad.join(' | '));
    ok('משחק נקי — אפס תיקונים', !reps.length, reps.join(', '));
    const ms = await page.evaluate(() => window.__TC3D.state().missions.avgMs); // avgMs — הממוצע של כל הצעדים; ms הוא רק ~50 האחרונים
    ok('ביצועים: ≤ 0.3 מ"ש לצעד בממוצע', ms <= 0.3, ms + ' מ"ש');
    ok('ו: אין שגיאות', !errors.length && !(await sysErrors(page)).length, errors.slice(0, 3).join(' | '));
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
const bad = results.filter((x) => !x.pass);
console.log(`\n${results.length - bad.length}/${results.length} עברו` + (bad.length ? '\nנכשלו:\n' + bad.map((b) => '  ✗ ' + b.name).join('\n') : ''));
process.exit(bad.length ? 1 : 0);
