#!/usr/bin/env node
// שימוש: TC3D_DIST=/tmp/ch3/save/dist_nomin node tests/chapters/ch3/seq_chapter.mjs [--tag=base] [--car=sport] [--timed=30] [--tod=17] [--weather=storm] [--density=2] [--at=m13:22,m14:22] [--upto=m15] [--shots]
// (dist כלשהו — המשחק כמו שהוא; ברירת מחדל /tmp/ch3/save/dist_nomin)
//
// פרק 3 כולו ברצף אחד (m11→m15) במשחק אחד — ‏?test&rstill&keys, מקלדת אמיתית, בלי start force בין המשימות: רק G (מענה/התחלה) כמו שחקן.
// הקיצור היחיד: עד m11 (m01–m10 — start force + complete) והשחקן ברכב ליד התצפית (שם נגמרת m10).
// נכשלה → G ("נסה שוב") כמו שחקן, עד 3 פעמים; m11 שנכשלה בזמן — כמו שחקן שלמד: "לא עכשיו", נוסע קרוב לארכיון, ואז G.
// ספירה (רכבים/סמנים/דמויות/זיכרון/גאומטריות/מאזינים, דרך __TC3D.api) בתחילת הפרק, אחרי כל משימה ובסוף — "אין הצטברות".
// זמן משחק לכל משימה ולפרק.
// --at=m13:22 — השעון ל-22:00 רגע לפני ה-G של m13 (תנאים). --weather — render.setWeather בהתחלה. --density — traffic.setDensity.
import fs from 'node:fs';
import path from 'node:path';
import { launch, open, player, skipTo, carAt, census, checker, roadPath, OUT, fmt } from './save_lib.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const TAG = arg('tag', 'base');
const TOD = arg('tod', '17');
const WEATHER = arg('weather', '');
const DENSITY = arg('density', '');
const UPTO = arg('upto', 'm15');
const SHOTS = argv.includes('--shots');
const AT = Object.fromEntries(arg('at', '').split(',').filter(Boolean).map((s) => s.split(':')).map(([m, h]) => [m, +h]));
const CAR = arg('car', '');
const SHOTDIR = path.join(OUT, 'shots', TAG);
fs.mkdirSync(SHOTDIR, { recursive: true });

const C = checker();
const browser = await launch();
const g = await open(browser, `?test&rstill&keys&nosave&tod=${TOD}`, { w: 160, h: 90 });
console.log(`עלה ב-${(g.loadMs / 1000).toFixed(0)} שנ' · tag=${TAG}`);
const page = g.page;
const cdp = await page.context().newCDPSession(page);
async function listeners() {
  const out = {};
  for (const ex of ['window', 'document']) {
    const { result } = await cdp.send('Runtime.evaluate', { expression: ex });
    const { listeners: L } = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId });
    out[ex] = L.length;
  }
  out.dom = await page.evaluate(() => document.querySelectorAll('*').length);
  return out;
}
const P = await player(page, { timedSpeed: +arg('timed', 30) });
const { ev, st, step } = P;
async function shot(name) {
  if (!SHOTS) return;
  await page.setViewportSize({ width: 960, height: 540 });
  await ev(() => { window.__TC3D.render(); window.__TC3D.render(); });
  await page.screenshot({ path: path.join(SHOTDIR, name + '.png') });
  await page.setViewportSize({ width: 160, height: 90 });
}
// ---------- עד פרק 3 ----------
await skipTo(page, 'm11');
const car0 = await carAt(page, 3452, 552, 0, CAR || null); // התצפית (סוף m10)
console.log('הרכב:', car0.type);
if (WEATHER) await ev((w) => window.__TC3D.api('render').setWeather(w, 0), WEATHER);
if (DENSITY) await ev((d) => window.__TC3D.api('traffic').setDensity(+d), DENSITY);
await step(120);
const census0 = await census(page);
const lis0 = await listeners();
console.log('בתחילת הפרק:', JSON.stringify({ ...census0, own: census0.own.length, markerIds: undefined }), JSON.stringify(lis0));

const order = ['m11', 'm12', 'm13', 'm14', 'm15'];
const times = [];
const cens = [{ at: 'start', ...census0, lis: lis0 }];
const tChapter0 = (await st()).tick;
let prevDone = null;
for (const id of order) {
  // ההמתנה (delay): שומרים באמצע (ובהתחלה — מיד אחרי הסיום של הקודמת)
  const sB = await st();
  const delay = { m11: 30, m12: 10, m13: 40, m14: 30, m15: 0 }[id];
  const tw0 = sB.tick;
  if (AT[id] != null) await ev((h) => window.__TC3D.setTime(h), AT[id]);
  const b = await P.begin(id);
  const waitedS = Math.round(((b.s ? b.s.tick : (await st()).tick) - tw0) / 60);
  if (!C.ok(`${id}: נפתחה ו-G התחיל אותה (המתנה ${waitedS} שנ׳ משחק, delay ${delay})`, b.ok, b.ok ? '' : JSON.stringify((await st()).avail.map((a) => a.id)))) break;
  if (id === 'm11') { const s1 = await st(); C.ok('m11: start.time "morning" — השעון בבוקר אחרי ה-G', s1.tod >= 6.5 && s1.tod < 11, `tod=${s1.tod.toFixed(2)} (לפני: ${sB.tod.toFixed(2)})`); }
  await shot(`${id}_start`);
  const t0 = (await st()).tick;
  await P.pullEvents();
  const seq0 = P.evlog.length ? P.evlog[P.evlog.length - 1].seq : 0;
  const r = await P.playRetry(id, {
    onKey: async (s) => { await shot(`${id}_${s.a.index}_${s.a.stepId.split('.')[1]}${s.a.need ? '_' + s.a.need : ''}`); },
    // m11 נכשלה בזמן: "לא עכשיו" (ההצעה נסגרת אחרי 20 שנ׳), נוסעים עד ~700 מ' מהארכיון, ואז G (מתחילה מכאן, בלי טלפורט אחורה)
    onFail: async (rr, fails) => {
      if (id !== 'm11' || fails[fails.length - 1] !== 'time') return;
      await step(60 * 22);
      const s = await st();
      const pts = roadPath({ x: s.p.x, z: s.p.z }, { x: 1870.8, z: 1847.4 });
      let acc = 0, cut = pts.length - 1;
      for (let i = pts.length - 1; i > 0; i--) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc > 700) { cut = i; break; } }
      const r2 = await ev(([pts]) => window.__bot.drive(pts, { speed: 25, stopShort: 6 }), [pts.slice(0, cut + 1)]);
      P.log(`   "לא עכשיו" ונסיעה לכיוון הארכיון: ${Math.round(r2.s)} מ' (${r2.why}) — ועכשיו G`);
    },
  }, 3);
  const pol = P.evlog.filter((e) => /^police:(wanted|busted)/.test(e.type) && e.seq > seq0).map((e) => e.type === 'police:busted' ? 'busted' : `★${e.p.level}(${e.p.reason || ''})`);
  if (pol.length) console.log('   משטרה: ' + pol.slice(0, 12).join(' '));
  const s2 = await st();
  const secs = Math.round((s2.tick - t0) / 60);
  times.push({ id, secs, waitedS, failed: r.failed });
  C.ok(`${id}: הושלמה ברצף (${fmt(secs)} דק׳ משחק${r.failed.length ? ', כישלונות: ' + r.failed.join(',') : ''})`, r.completed, r.completed ? '' : JSON.stringify(s2.a));
  await shot(`${id}_done`);
  await step(180);
  const c = await census(page);
  cens.push({ at: id, ...c, lis: await listeners() });
  console.log(`   אחרי ${id}:`, JSON.stringify({ vehicles: c.vehicles, own: c.own, grey: c.grey, markers: c.markerIds, npcs: c.npcIds, heapMB: c.heapMB, geo: c.geo, tex: c.tex, prog: c.prog, objs: c.sceneObjs }));
  prevDone = id;
  if (!r.completed) break;
  if (id === UPTO) break;
}
const tChapter = Math.round(((await st()).tick - tChapter0) / 60);
// אחרי הפרק: עוד דקה — הכול נוקה?
await step(60 * 60);
// חזרה למקום של ההתחלה (התצפית) — הגאומטריות של העיר תלויות במקום; משווים באותו מקום
await carAt(page, 3452, 552, 0);
await step(60 * 10);
const cEnd = await census(page);
const lisEnd = await listeners();
cens.push({ at: 'end+60', ...cEnd, lis: lisEnd });
const sEnd = await st();

console.log('\nזמנים (זמן משחק):', times.map((t) => `${t.id} ${fmt(t.secs)} (+המתנה ${t.waitedS} שנ׳)`).join(' · '));
console.log(`הפרק כולו: ${fmt(tChapter)} דק׳ משחק (כולל ההמתנות)`);
console.log('\nספירה:');
for (const c of cens) console.log(`  ${c.at.padEnd(7)} רכבים ${String(c.vehicles).padStart(3)} · שלנו ${c.own.length} [${c.own.join(' ')}] · סמנים ${c.markers} · דמויות ${c.npcs} [${c.npcIds.join(',')}] · זיכרון ${c.heapMB} מ"ב · geo ${c.geo} tex ${c.tex} prog ${c.prog} · אובייקטים ${c.sceneObjs} · מאזינים w${c.lis.window}/d${c.lis.document} · DOM ${c.lis.dom}`);
const missionMk = (c) => c.markerIds.filter((m) => m.startsWith('mission:')).length;
C.ok('בסוף הפרק: אין סמני משימה שנשארו', missionMk(cEnd) === 0, cEnd.markerIds.join(','));
C.ok('בסוף הפרק: אין רכב אפור/רכב משימה שנשאר עם נהג', cEnd.grey === 0, cEnd.own.join(' '));
C.ok('בסוף הפרק: דמויות — לא יותר משתיים', cEnd.npcs <= 2, cEnd.npcIds.join(','));
C.ok(`זיכרון JS: גדל פחות מ-25 מ"ב לאורך הפרק (${census0.heapMB}→${cEnd.heapMB})`, cEnd.heapMB - census0.heapMB < 25);
C.ok(`מאזינים על window/document לא הצטברו (${lis0.window}/${lis0.document}→${lisEnd.window}/${lisEnd.document})`, lisEnd.window <= lis0.window + 2 && lisEnd.document <= lis0.document + 2);
C.ok(`גאומטריות/טקסטורות/תוכניות — באותו מקום (התצפית) לא הצטברו (${census0.geo}/${census0.tex}/${census0.prog}→${cEnd.geo}/${cEnd.tex}/${cEnd.prog})`, cEnd.geo - census0.geo < 40 && cEnd.tex - census0.tex < 10);
C.ok(`צמתים ב-DOM לא הצטברו (${lis0.dom}→${lisEnd.dom})`, lisEnd.dom - lis0.dom < 60);
const prog = sEnd.prog;
C.ok('הדגלים בסוף הפרק: logbook_found, clue_old_town, clue_marina, gideon_suspected, clue_hills, chapter_done=3, clues_decoded', prog.flags.logbook_found && prog.flags.clue_old_town && prog.flags.clue_marina && prog.flags.gideon_suspected && prog.flags.clue_hills && prog.flags.chapter_done === 3 && prog.flags.clues_decoded, JSON.stringify(prog.flags));
const unl = await ev(() => ['journal_pages', 'stunts', 'poi:marina_pier'].map((f) => [f, window.__TC3D.api('economy').unlocked(f)]));
C.ok('הפתיחות: journal_pages, stunts, poi:marina_pier', unl.every(([, v]) => v), JSON.stringify(unl));
const se = await ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')));
C.ok('אין שגיאות מערכת', !se.length, se.join(' | '));
C.ok('אין שגיאות בקונסול', !g.errors.length, g.errors.slice(0, 3).join(' | '));
if (P.notes.length) console.log('הערות:\n  ' + P.notes.join('\n  '));
fs.writeFileSync(path.join(OUT, `seq_${TAG}.json`), JSON.stringify({ times, tChapter, cens, notes: P.notes }, null, 1));
await browser.close();
process.exit(C.done());
