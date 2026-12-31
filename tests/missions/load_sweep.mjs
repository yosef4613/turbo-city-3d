#!/usr/bin/env node
// סריקת טעינות: אף שמירה לא מפילה את מערכת המשימות, ואף שמירה לא משאירה את השחקן בלי משימה (מכונה 134).
// לכל שלב של כל משימה (סיפור, מוסך, בית): שמירה אמיתית בתחילת השלב, ואז אותה שמירה בכל מצב ביניים — שלב פנימי × מה הונח / ביד / ברכב,
// וגם עם נתונים חסרים. טוענים, מחכים שהמשימה תמשיך לבד, ובודקים: המערכת חיה, משימה פעילה, ובלי שגיאה.
// ברירת המחדל — מצבים אמיתיים: משחקים את השלב עד סופו, ובכל שינוי (שלב פנימי, מה הונח, נכנס או יצא מהרכב, ההנחיה) שומרים. אחר כך טוענים כל שמירה,
//   ובודקים שהמערכת חיה, שהמשימה פעילה באותו שלב, ושאפשר לגמור אותו משם. --finish=last: רק מהשמירה האחרונה. --fresh: גם בדף חדש, שמירה אחת לשלב
// --made — מצבים מורכבים (כל צירוף, גם כאלה שהמשחק לא מגיע אליהם). הם לא תופסים תקלה שמופיעה רק ליד היעד: m21.s2 אחרי שהכול הונח עברה שם
// --from=תיקייה — שמירות שנרשמו כשנהגו במקשים מההתחלה עד הסוף (human/play.mjs --snap=תיקייה)
// שימוש: node tests/missions/load_sweep.mjs --no-build [--dist=] [--ids=m21,g3] [--part=1/3] [--made [--quick]] [--finish=last] [--fresh | --fresh=mission — רק שלב אחד בכל משימה] [--json=קובץ]
import fs from 'node:fs';
import path from 'node:path';
import { openB, ROOT } from './breaker/lib.mjs';
import { readJson } from './world_node.mjs';
const argv = process.argv.slice(2), opt = (k) => (argv.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3);
const LIST = [];
for (const c of readJson('data/story/chapters.json').chapters) for (const m of readJson(c.file).missions) LIST.push(m);
for (const f of ['missions_growth', 'missions_home']) LIST.push(...readJson(`data/story/${f}.json`).missions);
let ids = [...new Set(LIST.map((m) => m.id))];
if (opt('ids')) ids = ids.filter((x) => opt('ids').split(',').includes(x));
if (opt('part')) { const [a, n] = opt('part').split('/').map(Number); ids = ids.filter((_, i) => i % n === a - 1); }
const COUNT = Object.fromEntries(LIST.map((m) => [m.id, m.steps.length]));
const dist = opt('dist') || process.env.TC3D_DIST || path.join(ROOT, 'dist'), quick = argv.includes('--quick');
let h = await openB({ dist }), bad = [], n = 0;
const PAGE = () => {
  const { M, T } = B, J = JSON.stringify;
  const grab = () => { let d = null; JSON.stringify = (v, ...a) => { const r = J(v, ...a); if (v && v.systems && v.clock) d = r; return r; }; try { T.save('sw'); } finally { JSON.stringify = J; } return d; };
  const put = (raw) => { JSON.stringify = (v, ...a) => (v && v.systems && v.clock ? raw : J(v, ...a)); try { T.save('sw'); } finally { JSON.stringify = J; } T.load('sw'); };
  const PH = [null, 'go', 'pick', 'load', 'drop', 'unload', 'place', 'install', 'walk', 'look', 'talk', 'run', 'wait', 'end', 'mini_x', 'over'];
  // מצבי הביניים של שלב: [שם, שינוי]
  const boot = async (raw) => { put(raw); for (let q = 0; q < 13; q++) { T.step(12); if (q % 4 === 0) await B.wait(2); } };
  window.SW = {
    grab,
    // משחקים את השלב ושומרים בכל שינוי. ההאזנה היא על T.step עצמו — הפותר לא יודע שמצלמים
    async play(id, i) {
      if (T.statuses().missions !== 'ok') return { dead: true };
      if (/^h/.test(id)) { const H = T.api('home'), lv = { h1: i > 7 ? 2 : 1, h2: 4, h3: 7 }[id]; try { if (H.setLevels) H.setLevels(lv, lv); } catch { /* */ } T.step(5); }
      try { await B.begin(id, i); } catch (e) { return { err: 'begin: ' + e.message }; }
      const a0 = M.active(), step = a0 && a0.stepId; if (!step) return { err: 'לא נפתח' };
      const rec = window.__record(step); let why = '';
      try { for (let k = 0; k < 4 && (M.active() || {}).stepId === step; k++) await B.solve({ onlyStep: step }); } catch (e) { why = e.message; } finally { SW.S = rec.stop(); }
      if ((M.active() || {}).stepId === step) why = why || 'הפותר לא גמר את השלב';
      if (SW.S.length > 18) SW.S = SW.S.filter((_, q, L) => q === L.length - 1 || q % Math.ceil(L.length / 17) === 0);
      SW.step = step; SW.idx = a0.index; return { step, idx: a0.index, n: SW.S.length, why };
    },
    async loadReal(k, finish) {
      const { raw, name } = SW.S[k], step = SW.step, id = step.split('.')[0], e0 = J(T.errors()); let why = '';
      try { await boot(raw); await B.waitFor(() => M.active() || M.isDone(id), 4); } catch (e) { why = 'חריגה: ' + e.message; }
      return SW.verdict(name, step, id, e0, why, finish);
    },
    async verdict(name, step, id, e0, why, finish) {
      const ok = T.statuses().missions === 'ok', a = ok ? M.active() : null, er = J(T.errors());
      if (!ok) why = 'המערכת נפלה: ' + (J(T.errors().missions).match(/"error":"([^"]*)"/) || [])[1];
      else if (!a) why = why || (M.isDone(id) ? '' : 'אין משימה אחרי הטעינה'); else if (a.stepId !== step && !(a.id === id && a.index > SW.idx)) why = why || `חזר לשלב אחר: ${a.stepId}`; else if (er !== e0) why = why || 'שגיאה נרשמה: ' + er.slice(-200);
      else if (finish) {
        const f0 = T.events(1)[0], sq = f0 ? f0.seq : 0;
        try { for (let q = 0; q < 4 && (M.active() || {}).stepId === step; q++) await B.solve({ onlyStep: step }); } catch (e) { why = 'הפותר: ' + e.message; }
        const fail = T.events(400).find((e) => e.seq > sq && e.type === 'mission:failed');
        if (T.statuses().missions !== 'ok') why = 'המערכת נפלה בהמשך: ' + (J(T.errors().missions).match(/"error":"([^"]*)"/) || [])[1];
        else if ((M.active() || {}).stepId === step) why = why || `נתקע — ${M.active().phase} · ${M.active().objective}`; else if (fail) why = why || 'נכשל אחרי הטעינה: ' + J(fail.payload).slice(0, 120);
      }
      T.input.clear(); return { name, why, dead: T.statuses().missions !== 'ok' };
    },
    async open(id, i) {
      if (T.statuses().missions !== 'ok') return { dead: true };
      { const q = T.api('world').poi('airport_terminal'); await B.clean(); if (q && B.P.position) B.P.teleport(q.x + 420, q.z + 160, 0); T.step(5); } // לא ביעד של השלב
      if (/^h/.test(id)) { const H = T.api('home'), lv = { h1: i > 7 ? 2 : 1, h2: 4, h3: 7 }[id]; try { if (H.setLevels) H.setLevels(lv, lv); } catch { /* */ } T.step(5); } // הבית ברמה של המשימה
      try { await B.begin(id, i); } catch (e) { return { err: 'begin: ' + e.message }; }
      for (let k = 0; k < 20 && M.active() && (M.active().intro || M.active().scene); k++) { M.trigger('skip'); T.step(20); }
      if (T.statuses().missions !== 'ok') return { err: 'המערכת נפלה כבר בהתחלת השלב: ' + J(T.errors().missions).slice(0, 200), dead: true };
      SW.raw = grab(); const cp = (JSON.parse(SW.raw).systems.missions.guard || {}).cp;
      if (!cp) return { none: true };
      const V = [['כמו שהוא', null, null, null]], items = cp.data && cp.data.items;
      if (items) {
        const N = items.length, all = (s) => items.map(() => s), mix = (a, b) => items.map((_, q) => (q ? b : a)), S = [['הכול הונח', all('placed')], ['ביד', mix('carry', 'shop')], ['הכול ברכב', all('car')]];
        if (N > 1) S.push(['חצי הונח', mix('placed', 'car')], ['הונח וביד', items.map((_, q) => (q === 0 ? 'placed' : q === 1 ? 'carry' : 'car'))], ['אחד הונח', mix('placed', 'shop')]);
        for (const p of [...PH, 'breach', 'cheer']) for (const [nm, it] of S) V.push([`${p} · ${nm}`, p, { ...cp.data, items: it, prog: 2 }, null]);
      } else for (const p of PH) V.push([`${p} · אותם נתונים`, p, cp.data, null], [`${p} · בלי נתונים`, p, null, null]);
      if (cp.data && typeof cp.data === 'object') { V.push(['נתונים ריקים', cp.phase, {}, null]); for (const k of Object.keys(cp.data).slice(0, 8)) { V.push([`בלי ${k}`, cp.phase, { ...cp.data, [k]: undefined }, null], [`${k} גדול`, cp.phase, { ...cp.data, [k]: Array.isArray(cp.data[k]) ? [] : typeof cp.data[k] === 'number' ? 999 : cp.data[k] }, null]); } }
      SW.V = V; return { n: V.length, step: cp.stepId, how: cp.how };
    },
    async one(k) {
      const [name, ph, data] = SW.V[k], d = JSON.parse(SW.raw), cp = d.systems.missions.guard.cp;
      if (k) { cp.phase = ph; if (data === null) cp.data = null; else cp.data = data; cp.t = 30; }
      const e0 = J(T.errors()); let why = '';
      try { put(J(d)); for (let q = 0; q < 13; q++) { T.step(12); if (q % 4 === 0) await B.wait(2); } } catch (e) { why = 'חריגה: ' + e.message; }
      const ok = T.statuses().missions === 'ok', a = ok ? M.active() : null, er = J(T.errors());
      if (!ok) why = 'המערכת נפלה: ' + (er.match(/"error":"([^"]*)"/) || [])[1]; else if (!a && !M.isDone(cp.id)) why = why || 'אין משימה אחרי הטעינה'; else if (er !== e0) why = why || 'שגיאה נרשמה: ' + er.slice(-200);
      T.input.clear(); return { name, why, dead: !ok, at: a && a.stepId };
    },
  };
};
const boot = async () => { await h.page.addScriptTag({ path: path.join(ROOT, 'tests/missions/breaker/record.js') }); await h.ev(PAGE); };
await boot();
const reopen = async () => { for (const e of h.errors.splice(0).slice(0, 3)) console.log('   ' + e.slice(0, 700)); await h.close(); h = await openB({ dist }); await boot(); };
const real = !argv.includes('--made'), fin = opt('finish') || 'all', fresh = argv.includes('--fresh');
const say = (step, r) => { bad.push({ step, ...r }); console.log(`✗ ${step} · ${r.name} — ${r.why}`.slice(0, 300)); };
const quiet = (r) => { const e = h.errors.splice(0).filter((x) => /\[missions\]|pageerror/.test(x)); if (e.length) { console.log('   ' + e[0].slice(0, 900)); if (!r.why) r.why = 'שגיאה בקונסול: ' + e[0].slice(0, 200); } return r; }; // שגיאה שהמגן עצר — עדיין תקלה
// --from=תיקייה: שמירות שנרשמו בנהיגה אמיתית במקשים (human/play.mjs --snap=תיקייה)
const from = opt('from');
for (const f of from ? fs.readdirSync(from).filter((x) => x.endsWith('.json') && (!opt('ids') || ids.includes(x.slice(0, 3)))).sort() : []) {
  const S = JSON.parse(fs.readFileSync(path.join(from, f), 'utf8')), b0 = bad.length, t0 = Date.now();
  for (const x of S) {
    const r = quiet(await h.ev(([x, f]) => { SW.S = [x]; SW.step = x.step; SW.idx = x.idx; return SW.loadReal(0, f); }, [x, fin === 'all'])); n++; if (r.why) say(x.step, r); if (r.dead) await reopen();
  }
  console.log(`${bad.length > b0 ? '✗' : '✓'} ${f}: ${S.length} שמירות מנהיגה אמיתית, ${bad.length - b0} נכשלו (${Math.round((Date.now() - t0) / 1000)} שנ')`);
}
for (const id of real && !from ? ids : []) {
  const t0 = Date.now(), b0 = bad.length, n0 = n; let hard = 0;
  for (let i = 0; i < COUNT[id]; i++) {
    let o; try { o = await h.ev(([id, i]) => SW.play(id, i), [id, i]); if (o.dead) { await reopen(); o = await h.ev(([id, i]) => SW.play(id, i), [id, i]); } } catch (e) { o = { err: e.message.slice(0, 150) }; }
    const step = o.step || `${id}[${i}]`; if (!o.n) { say(step, { name: '-', why: o.err || 'אין שמירות' }); await reopen(); continue; }
    if (o.why) { hard++; console.log(`· ${step}: הפותר — ${o.why} (${o.n} שמירות נבדקות בכל זאת, בלי לגמור)`); }
    const S = await h.ev(() => SW.S), put = () => h.ev(([S, step, idx]) => { SW.S = S; SW.step = step; SW.idx = idx; }, [S, step, o.idx]);
    h.errors.splice(0);
    for (let k = 0; k < S.length; k++) {
      const f = !o.why && (fin === 'all' || k === S.length - 1), r = quiet(await h.ev(([k, f]) => SW.loadReal(k, f), [k, f])); n++; if (r.why) say(step, r); if (r.dead) { await reopen(); await put(); }
    }
    if (fresh || (argv.includes('--fresh=mission') && i === COUNT[id] >> 1)) { // כמו מחר בבוקר: דף חדש, ואותה שמירה
      await reopen(); await put(); const k = Math.floor(S.length / 2), r = quiet(await h.ev(([k, f]) => SW.loadReal(k, f), [k, !o.why])); n++; r.name = 'דף חדש · ' + r.name; if (r.why) say(step, r); if (r.dead) await reopen();
    }
  }
  console.log(`${bad.length > b0 ? '✗' : '✓'} ${id}: ${n - n0} טעינות, ${bad.length - b0} נכשלו${hard ? `, ${hard} שלבים שהפותר לא גמר` : ''} (${Math.round((Date.now() - t0) / 1000)} שנ')`);
}
for (const id of real ? [] : ids) {
  const t0 = Date.now(); let m = 0, b = 0;
  for (let i = 0; i < COUNT[id]; i++) {
    let o = await h.ev(([id, i]) => SW.open(id, i), [id, i]); if (o.dead && !o.err) { await reopen(); o = await h.ev(([id, i]) => SW.open(id, i), [id, i]); }
    if (!o.n) { bad.push({ id, i, why: o.err || (o.none ? 'אין נקודת ביניים' : 'לא נפתח') }); if (o.dead) await reopen(); console.log(`✗ ${id}[${i}] ${o.err || (o.none ? 'אין נקודת ביניים' : 'לא נפתח')}`); continue; }
    for (let k = 0; k < o.n; k += quick && k ? 5 : 1) {
      const r = await h.ev((k) => SW.one(k), k); n++; m++;
      if (r.why) { b++; bad.push({ step: o.step, ...r }); console.log(`✗ ${o.step} · ${r.name} — ${r.why}`.slice(0, 260)); }
      if (r.dead) { await reopen(); o = await h.ev(([id, i]) => SW.open(id, i), [id, i]); if (!o.n) break; }
    }
  }
  console.log(`${b ? '✗' : '✓'} ${id}: ${m} טעינות, ${b} נכשלו (${Math.round((Date.now() - t0) / 1000)} שנ')`);
}
const dead = bad.filter((x) => x.dead).length;
if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(bad, null, 1));
console.log(`\n${n - bad.length}/${n} עברו · המערכת נפלה ${dead} פעמים · קונסול: ${[...new Set(h.errors)].slice(0, 6).join(' | ').slice(0, 900) || 'נקי'}`);
await h.close(); process.exit(bad.length ? 1 : 0);
