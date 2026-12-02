#!/usr/bin/env node
// פרק 1 (r7-ch1) — ביצועים באירועי המשימה: הפריים הגרוע בכל אירוע (התחלה ב-G, שיחה ודמות שעולה, כרטיס טלפון,
// איסוף מטען / נוסע, חיבור גרר, רכב משימה שנוצר, סיום משימה + פתיחת הבאה) מול בסיס (אותו מקום, 15 פריימים לפני האירוע,
// ונסיעה בלי אירוע). כל פריים: צעדי סימולציה בקצב 45 fps (1 או 2 צעדים, כמו הלולאה האמיתית), ‏CPU של המשחק = Σupdate +
// Σframe בלי ה-frame של render (ב-SwiftShader הוא מחכה ל-GPU בתוכנה), העבודה הדחויה (idle), תוכניות שיידר חדשות, ‏
// ופרופיילר CDP סביב כל פריים — לפריים הגרוע: הפונקציות הכבדות (זמן עצמי) עם קובץ המקור.
// צריך בנייה בלי כיווץ: npx vite build --minify false --outDir /tmp/ch1/c/dist-nomin ואז TC3D_DIST=/tmp/ch1/c/dist-nomin
// node tests/chapters/ch1_perf.mjs [--runs 2] [--limit 100] [--post 60] [--json out.json]
// ✓ — הפריים הגרוע של האירוע (CPU של המשחק + העבודה הדחויה) מתחת ל---limit מ"ש. קוד יציאה 1 כשיש ✗.
import fs from 'node:fs';
import path from 'node:path';
import { launch, results, LIB, DIST, OUT } from './ch1_save_lib.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const RUNS = Number(arg('--runs', 2)), LIMIT = Number(arg('--limit', 100)), PRE = 15, POST = Number(arg('--post', 60));
const jsonOut = arg('--json', null);
const R = results();
const { ok, note } = R;

// מקור לכל שורה בבנייה בלי כיווץ: ההערות "// src/..." שמסמנות תחילת מודול
const marks = new Map();
for (const f of fs.readdirSync(path.join(DIST, 'assets')).filter((x) => x.endsWith('.js'))) {
  const m = []; fs.readFileSync(path.join(DIST, 'assets', f), 'utf8').split('\n').forEach((l, i) => { const r = /^\/\/ (src\/\S+)/.exec(l); if (r) m.push([i + 1, r[1]]); }); marks.set(f, m);
}
const minified = [...marks.values()].every((m) => !m.length);
if (minified) console.log('אזהרה: הבנייה מכווצת — בלי שמות קבצים בפרופיל (TC3D_DIST=בנייה עם --minify false)');
const srcOf = (url, line) => { const f = (url || '').split('/').pop(); const m = marks.get(f); if (!m || !m.length) return f || '(native)'; let s = f; for (const [i, p] of m) { if (i <= line) s = p; else break; } return s.replace(/^src\/systems\//, ''); };

// ===== האירועים: setup (מגיעים למקום — לא נמדד) · act (רגע לפני פריים 0, בלי צעדים) =====
// בתוך הדף: L = window.__ch1. ‏'mission' / 'action' — המקשים G / E (קלט וירטואלי, נקרא בצעד הבא כמו מקש אמיתי)
const near = (poi, off) => `(() => { const L = window.__ch1; const p = L.A('world').poi('${poi}'); const n = L.roadNear(p.x + ${off}, p.z, 60); L.drive(n.x, n.z, n.heading); L.T.step(40); })()`;
const intoTarget = `(() => { const L = window.__ch1; const a = L.act(); const t = a.target; const n = L.roadNear(t.x, t.z, Math.max(6, (t.radius || 15) * 0.6)); L.A('traffic').clearArea(n.x, n.z, 40); L.A('player').teleport(n.x, n.z, n.heading || 0); })()`;
const approach = (d) => `(() => { const L = window.__ch1; const a = L.act(); const t = a.target; const p = L.A('player').position(); const dx = p.x - t.x, dz = p.z - t.z, D = Math.hypot(dx, dz) || 1; const n = L.roadNear(t.x + dx / D * ${d}, t.z + dz / D * ${d}, 40); L.drive(n.x, n.z, n.heading); L.T.step(40); return Math.round(Math.hypot(n.x - t.x, n.z - t.z)); })()`;
const gKey = `window.__TC3D.input.hold('mission')`;
const run = (id, pred) => `window.__ch1.runMission('${id}', ${pred || 'null'})`;
const towAhead = `(() => { const L = window.__ch1; const a = L.act(); const t = a.target; const pv = L.A('player').vehicle(); const v = L.A('vehicles').list().filter((o) => o.id !== pv && o.driver === 'none').sort((p, q) => Math.hypot(p.x - t.x, p.z - t.z) - Math.hypot(q.x - t.x, q.z - t.z))[0]; L.A('player').teleport(v.x + Math.sin(v.heading) * 9.5, v.z - Math.cos(v.heading) * 9.5, v.heading); })()`;
const EVENTS = [
  { name: 'm01 התחלה (G בטרמינל: שיחת זאב, הטנדר נוצר)', setup: `(() => { const L = window.__ch1; L.T.setTime(7); const P = L.A('player'); P.exit(); L.T.step(60); const a = L.A('missions').available()[0]; P.teleport(a.x - 6, a.z, 0); L.T.step(40); })()`, act: gKey },
  { name: 'm01 שיחה עם זאב (הדמות עולה, npc.converse)', setup: `(() => { const L = window.__ch1; L.waitFor(() => !L.act().intro, 60); ${approach(30)}; })()`, act: intoTarget },
  { name: 'm01 סיום (הגעה למוסך: פרס, שיחה, m02 נפתחת)', setup: `(() => { const L = window.__ch1; ${run('m01', '(a) => a.index === 2 && !a.need')}; ${approach(45)}; })()`, act: intoTarget },
  { name: 'm02 התחלה (G במוסך: זאב ויוני, סצנה)', setup: `(() => { const L = window.__ch1; L.waitIdle(60); const a = L.A('missions').available()[0]; const n = L.roadNear(a.x, a.z, 30); L.drive(n.x, n.z, n.heading); L.T.step(40); })()`, act: gKey },
  { name: 'm02 שיחת ריבי (כרטיס טלפון)', setup: `(() => { const L = window.__ch1; ${run('m02', '(a) => a.index === 1')}; ${approach(40)}; })()`, act: intoTarget },
  { name: 'm02 סיום (פתיחות: טלפון, שמירה במוסך)', setup: `(() => { const L = window.__ch1; L.waitFor(() => L.act() && L.act().type === 'talk', 10); L.T.step(200); })()`, act: `window.__ch1.A('missions').trigger('skip')` },
  { name: 'm03 התחלה (G: הודעה, משלוח)', setup: `(() => { const L = window.__ch1; L.waitIdle(60); L.waitAvail('m03', 40); })()`, act: gKey },
  { name: 'm03 איסוף השלט (הודעה, טיימר)', setup: `(() => { const L = window.__ch1; L.waitFor(() => L.act() && L.act().target, 20); ${approach(40)}; })()`, act: intoTarget },
  { name: 'm03 סיום (קניון)', setup: `(() => { const L = window.__ch1; ${approach(45)}; })()`, act: intoTarget },
  { name: 'm04 התחלה (G: שיחת מרדכי, הגרר נוצר)', setup: `(() => { const L = window.__ch1; L.waitIdle(60); L.waitAvail('m04', 50); })()`, act: gKey },
  { name: 'm04 הגעה לטבעתי (הניידת נוצרת)', setup: `(() => { const L = window.__ch1; ${run('m04', '(a) => a.index === 1 && !a.need')}; ${approach(45)}; })()`, act: intoTarget },
  { name: 'm04 חיבור הניידת לגרר (attachTow, שידור)', setup: `(() => { const L = window.__ch1; L.waitFor(() => L.act() && L.act().phase === 'pickup', 20); const t = L.act().target; const n = L.roadNear(t.x + 35, t.z, 40); L.drive(n.x, n.z, n.heading); L.T.step(40); })()`, act: towAhead },
  { name: 'm04 סיום (שחרור, סילוק הניידת, פתיחות)', setup: `(() => { const L = window.__ch1; L.waitFor(() => L.act() && L.act().phase === 'drop', 20); ${approach(45)}; })()`, act: intoTarget },
  { name: 'm05 התחלה (G: מרדכי ברדיו)', setup: `(() => { const L = window.__ch1; L.waitIdle(60); L.waitAvail('m05', 80); })()`, act: gKey },
  { name: 'm05 איסוף העוגה', setup: `(() => { const L = window.__ch1; ${run('m05', "(a) => a.index === 1 && a.phase === 'pickup'")}; ${approach(40)}; })()`, act: intoTarget },
  { name: 'm05 איסוף הנוסע (סצנה)', setup: `(() => { const L = window.__ch1; ${run('m05', "(a) => a.index === 3 && a.phase === 'pickup'")}; ${approach(40)}; })()`, act: intoTarget },
  { name: 'm05 סיום (סוף הפרק)', setup: `(() => { const L = window.__ch1; L.waitFor(() => L.act() && L.act().phase === 'drop', 20); ${approach(45)}; })()`, act: intoTarget },
];

const FRAME = (k) => {
  const T = window.__TC3D; const info = T.api('render').renderer().info;
  const pg = info.programs.length, g = info.memory.geometries, tx = info.memory.textures;
  T.takeTiming();
  const t0 = performance.now();
  T.step(k);
  const wall = performance.now() - t0;
  T.input.release('mission'); T.input.release('action');
  const tm = T.takeTiming();
  let u = 0, fr = 0, rf = 0;
  for (const s in tm) { u += tm[s].u; if (s === 'render') rf = tm[s].f; else fr += tm[s].f; }
  const top = Object.entries(tm).map(([s, v]) => [s, v.u + (s === 'render' ? 0 : v.f)]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([s, v]) => `${s} ${v.toFixed(1)}`).join(', ');
  return { cpu: u + fr, rf, idle: Math.max(0, wall - u - fr - rf), wall, progs: info.programs.length - pg, geo: info.memory.geometries - g, tex: info.memory.textures - tx, top };
};

const L = await launch({ w: 320, h: 180 });
const all = [];
let acc = 0;
const kNext = () => { acc += 60 / 45; const k = Math.floor(acc); acc -= k; return k; };
async function profiled(cdp, k) {
  await cdp.send('Profiler.start');
  const r = await L.page.evaluate(FRAME, k);
  const { profile } = await cdp.send('Profiler.stop');
  return { r, profile };
}
function topFns(profile, n = 8) {
  const cnt = new Map(); for (const sid of profile.samples) cnt.set(sid, (cnt.get(sid) || 0) + 1);
  const agg = new Map(); let tot = 0;
  for (const nd of profile.nodes) {
    const c = cnt.get(nd.id) || 0; const fn = nd.callFrame.functionName;
    if (!c || fn === '(idle)' || fn === '(program)') continue;
    tot += c;
    const key = `${fn || '(anon)'} @ ${srcOf(nd.callFrame.url, nd.callFrame.lineNumber + 1)}`;
    agg.set(key, (agg.get(key) || 0) + c);
  }
  return [...agg].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${(100 * v / Math.max(1, tot)).toFixed(0).padStart(3)}% ${k}`);
}

for (let run = 1; run <= RUNS; run++) {
  console.log(`\n=== ריצה ${run}/${RUNS} — דף חדש (${DIST}) ===`);
  await L.newPage();
  const ls = await L.goto('?test&rq=low&tod=7');
  await L.page.evaluate(LIB);
  const cdp = await L.page.context().newCDPSession(L.page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await L.page.evaluate(() => { window.__TC3D.timing(true); window.__TC3D.step(30); });
  note(`עלה ב-${ls.toFixed(1)} שנ'`);
  // בסיס: נסיעה בלי אירוע (ליד המוסך, 150 פריימים)
  await L.page.evaluate(() => { const L = window.__ch1; const p = L.A('world').poi('garage_turbo'); const n = L.roadNear(p.x + 300, p.z, 200); L.drive(n.x, n.z, n.heading); L.T.step(60); L.T.input.hold('up'); });
  const base = [];
  for (let f = 0; f < 150; f++) base.push((await L.page.evaluate(FRAME, kNext())));
  await L.page.evaluate(() => { window.__TC3D.input.clear(); window.__TC3D.step(60); });
  const bMax = base.reduce((m, x) => (x.cpu + x.idle > m.cpu + m.idle ? x : m), base[0]);
  const bS = base.map((x) => x.cpu + x.idle).sort((a, b) => a - b);
  console.log(`בסיס — נסיעה בלי אירוע: CPU+idle חציון ${bS[75].toFixed(1)} · p95 ${bS[142].toFixed(1)} · מרבי ${bMax.cpu.toFixed(1)}+${bMax.idle.toFixed(1)} מ"ש (${bMax.top}) · render ${bMax.rf.toFixed(0)} מ"ש`);
  all.push({ run, event: 'בסיס: נסיעה', worst: bMax, p50: bS[75] });
  // השמירה האוטומטית (בסוף כל משימה במשחק הרגיל; במצב test היא לא רצה) — כמה עולה save('auto')
  const sv = await L.page.evaluate(() => { const T = window.__TC3D; const out = []; for (let i = 0; i < 7; i++) { const t0 = performance.now(); T.save('perf'); out.push(performance.now() - t0); } return out.sort((a, b) => a - b); });
  console.log(`save('auto') (בלי localStorage): חציון ${sv[3].toFixed(2)} · מרבי ${sv[6].toFixed(2)} מ"ש — בסוף משימה במשחק הרגיל רצה פעמיים (auto + המשבצת הפעילה, slots.onCoreSaved)`);
  all.push({ run, event: 'save(auto)', ms: sv });
  for (const E of EVENTS) {
    let setupInfo = null;
    try { setupInfo = await L.page.evaluate(E.setup); } catch (e) { ok(`${E.name}: הגעה למקום`, false, e.message.slice(0, 160)); continue; }
    const pre = [], post = [];
    let worst = null;
    const a0 = await L.page.evaluate(() => { const a = window.__ch1.act(); return a ? `${a.id}:${a.index}:${a.phase || ''}` : 'none'; });
    for (let f = -PRE; f < POST; f++) {
      if (f === 0) await L.page.evaluate(E.act);
      const { r, profile } = await profiled(cdp, kNext());
      const tot = r.cpu + r.idle;
      if (f < 0) pre.push(tot);
      else {
        post.push(tot);
        if (!worst || tot > worst.tot) worst = { ...r, tot, f, fns: topFns(profile) };
      }
    }
    const a1 = await L.page.evaluate(() => { const a = window.__ch1.act(); return a ? `${a.id}:${a.index}:${a.phase || ''}` : 'none'; });
    const preMax = Math.max(...pre);
    const happened = a0 !== a1;
    console.log(`\n${E.name}  [${a0} → ${a1}]`);
    console.log(`  לפני (בסיס במקום): מרבי ${preMax.toFixed(1)} מ"ש · האירוע: הפריים הגרוע #${worst.f} — CPU ${worst.cpu.toFixed(1)} + idle ${worst.idle.toFixed(1)} = ${worst.tot.toFixed(1)} מ"ש · render ${worst.rf.toFixed(0)} מ"ש${worst.progs ? ` · +${worst.progs} תוכניות` : ''}${worst.geo > 0 ? ` · +${worst.geo} גאו'` : ''}${worst.tex > 0 ? ` · +${worst.tex} טקס'` : ''} · ${worst.top}`);
    if (worst.tot > 8) for (const l of worst.fns.slice(0, 7)) console.log('     ' + l);
    const progF = post.length;
    ok(`ריצה ${run} · ${E.name}: האירוע קרה`, happened, `${a0} → ${a1}`);
    ok(`ריצה ${run} · ${E.name}: הפריים הגרוע < ${LIMIT} מ"ש (CPU+idle)`, worst.tot < LIMIT, `${worst.tot.toFixed(1)} מ"ש (בסיס במקום ${preMax.toFixed(1)})`);
    all.push({ run, event: E.name, happened, preMax, worst: { f: worst.f, cpu: worst.cpu, idle: worst.idle, rf: worst.rf, progs: worst.progs, geo: worst.geo, tex: worst.tex, top: worst.top, fns: worst.fns }, frames: progF, setup: setupInfo });
  }
  await cdp.detach().catch(() => {});
}
if (L.errs.length) note('שגיאות בעמוד: ' + [...new Set(L.errs)].slice(0, 6).join(' | '));
await L.close();
// סיכום: לכל אירוע — הגרוע מכל הריצות
console.log('\nסיכום (הגרוע מכל הריצות, CPU+idle מ"ש · בסיס במקום):');
const names = [...new Set(all.filter((x) => x.worst && x.event !== 'בסיס: נסיעה').map((x) => x.event))];
for (const n of names) {
  const xs = all.filter((x) => x.event === n);
  const w = xs.reduce((m, x) => (x.worst.cpu + x.worst.idle > m.worst.cpu + m.worst.idle ? x : m), xs[0]);
  console.log(`  ${n.padEnd(50)} ${(w.worst.cpu + w.worst.idle).toFixed(1).padStart(6)} (${xs.map((x) => (x.worst.cpu + x.worst.idle).toFixed(0)).join('/')}) · בסיס ${w.preMax.toFixed(1)} · ${w.worst.top}${w.worst.progs ? ` · +${w.worst.progs} תוכניות` : ''}`);
}
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(all, null, 1));
fs.writeFileSync(path.join(OUT, 'ch1_perf.json'), JSON.stringify(all, null, 1));
const bad = R.failed();
console.log(`\n${R.list.length - bad.length}/${R.list.length} עברו`);
process.exit(bad.length ? 1 : 0);
