#!/usr/bin/env node
// סריקת טעינות: אף שמירה לא מפילה את מערכת המשימות, ואף שמירה לא משאירה את השחקן בלי משימה (מכונה 134).
// לכל שלב של כל משימה (סיפור, מוסך, בית): שמירה אמיתית בתחילת השלב, ואז אותה שמירה בכל מצב ביניים — שלב פנימי × מה הונח / ביד / ברכב,
// וגם עם נתונים חסרים. טוענים, מחכים שהמשימה תמשיך לבד, ובודקים: המערכת חיה, משימה פעילה, ובלי שגיאה.
// שימוש: node tests/missions/load_sweep.mjs --no-build [--dist=] [--ids=m21,g3] [--part=1/3] [--quick] [--json=קובץ]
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
  window.SW = {
    async open(id, i) {
      if (T.statuses().missions !== 'ok') return { dead: true };
      { const q = T.api('world').poi('airport_terminal'); await B.clean(); if (q && B.P.position) B.P.teleport(q.x + 420, q.z + 160, 0); T.step(5); } // לא ביעד של השלב
      try { await B.begin(id, i); } catch (e) { return { err: 'begin: ' + e.message }; }
      for (let k = 0; k < 20 && M.active() && (M.active().intro || M.active().scene); k++) { M.trigger('skip'); T.step(20); }
      SW.raw = grab(); const cp = JSON.parse(SW.raw).systems.missions.guard.cp;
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
await h.ev(PAGE);
const reopen = async () => { await h.close(); h = await openB({ dist }); await h.ev(PAGE); };
for (const id of ids) {
  const t0 = Date.now(); let m = 0, b = 0;
  for (let i = 0; i < COUNT[id]; i++) {
    let o = await h.ev(([id, i]) => SW.open(id, i), [id, i]); if (o.dead) { await reopen(); o = await h.ev(([id, i]) => SW.open(id, i), [id, i]); }
    if (!o.n) { bad.push({ id, i, why: o.err || (o.none ? 'אין נקודת ביניים' : 'לא נפתח') }); console.log(`✗ ${id}[${i}] ${o.err || (o.none ? 'אין נקודת ביניים' : 'לא נפתח')}`); continue; }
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
