#!/usr/bin/env node
// "לשבור את הסיפור" — התקלות שמכונה 134 מצאה ותיקנה (docs/v2/r8-story-b.md). כל מקרה מתחיל נקי ורץ לבד.
// שימוש: node tests/missions/break.mjs --no-build [--dist=<תיקייה>] [--only=שם,שם] [--list]
import path from 'node:path';
import { openB, ROOT } from './breaker/lib.mjs';
const argv = process.argv.slice(2), opt = (k) => (argv.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3);
const CASES = {
  // נוסע לא "עולה" על אופניים ונעלם: קודם מכונית, והוא מחכה על המדרכה
  bike_rider: async (h) => h.ev(async () => {
    const { M, P, V, T } = B, out = [];
    await B.begin('m05', 7); B.car('bicycle');
    const t = M.active().target; P.teleport(t.x, t.z, 0); await B.run(6, 10);
    const a = M.active(), ids = T.api('npc').list().filter((x) => /rider_/.test(x));
    out.push(['m05.s7 אופניים: מבקש מכונית', a.phase !== 'drop' && a.need === 'vehicle' && /מקום/.test(a.objective) && !!V.get(a.needVid) && V.get(a.needVid).type !== 'bicycle', a.objective], ['הנוסע על המדרכה', ids.length === 1, ids.join()]);
    const r = await B.stepOn(); out.push(['ובמכונית השלב נגמר', !r.forced.length && !r.failed.length && (M.active() || {}).stepId !== 'm05.s7', r.forced.concat(r.failed).join()]);
    await B.begin('m07', 2); // הרכב שבא בו — אופניים: מנשה ושמואל נכנסים למכונית
    await B.clean(); B.car('bicycle'); await B.begin('m07', 2); await B.run(1, 10);
    const r2 = await B.stepOn(); { const w = M.active(); if (w && w.needVid) { const v = V.get(w.needVid); P.teleport(v.x + 1.5, v.z, 0); P.enter(w.needVid); } } await B.run(9, 10);
    const N = T.api('npc'), q = N.riding('menashe'), b = M.active();
    out.push(['m07.s3 אופניים: מנשה יושב במכונית', !!q && V.get(q.vid) && V.get(q.vid).type !== 'bicycle' && !r2.forced.length, q && V.get(q.vid) && V.get(q.vid).type], ['ושמואל לידו', !!N.riding('shmuel'), b && b.objective]);
    return out;
  }),
  // מטען על אופניים: מבקש מכונית; וכשבאים ברגל עם החפץ ביד — רכב מחכה, והוא נכנס אליו ולא לאופניים
  bike_cargo: async (h) => h.ev(async () => {
    const { M, P, V } = B, out = [];
    for (const [id, i] of [['m08', 0], ['m21', 2], ['m27', 3]]) {
      await B.clean(); B.car('bicycle'); await B.begin(id, i); await B.run(1, 5);
      if (!P.vehicle()) { B.car('bicycle'); await B.run(0.5, 5); }
      const a = M.active(), v = a && V.get(a.needVid || '');
      out.push([id + '.s' + (i + 1) + ' באופניים: מבקש מכונית', !!a && /המטען לא נכנס/.test(a.objective) && !!v && v.type !== 'bicycle', a && a.objective]);
    }
    await B.clean(); B.car('bicycle'); await B.begin('m08', 0);
    const r = await B.stepOn();
    out.push(['m08.s1: השלב נגמר עם מכונית', !r.forced.length && !r.failed.length, r.forced.concat(r.failed).join()]);
    return out;
  }),
  // m14: אוטובוס לא מגיע למהירות — לא מבטיחים הקלה שאין, ומכונית קלה מחכה: G מחליף אליה והקפיצה מצליחה
  bus_jump: async (h) => h.ev(async () => {
    const { M, P, V, T } = B, out = [];
    await B.begin('m14', 1); await B.run(2, 5); B.tap('action'); await B.run(6, 5);
    B.car('bus');
    let tries = 0, light = null;
    const log = [], said = []; { const U = T.api('ui'), f = U.toast; if (!U._brk) { U._brk = []; U.toast = (x, ...a) => { U._brk.push(String(x).slice(0, 60)); return f(x, ...a); }; } }
    const jump = () => { let top = 0; T.input.hold('up'); T.input.hold('boost'); for (let i = 0; i < 90 && M.active() && M.active().stepId === 'm14.s2'; i++) { T.step(10); top = Math.max(top, P.position().kmh); } T.input.clear(); T.step(200); said.push(...T.api('ui')._brk.splice(0)); log.push(Math.round(top) + ' קמ"ש' + (said.length ? ' (' + said.splice(0).join(' / ') + ')' : '')); };
    while (tries < 4 && !light) { B.tap('mission'); T.step(30); jump(); tries++; if (/מכונית הקלה/.test((M.active() || {}).objective || '')) light = true; }
    out.push(['אחרי ניסיונות באוטובוס מוצעת מכונית קלה', !!light, `${tries} ניסיונות · ${(M.active() || {}).objective}`]);
    B.tap('mission'); T.step(30); const v = V.get(P.vehicle() || '');
    out.push(['G מחליף אליה', !!v && v.type === 'sedan', v && v.type]);
    for (let k = 0; k < 3 && M.active() && M.active().stepId === 'm14.s2'; k++) { if (k) { B.tap('mission'); T.step(30); } jump(); }
    out.push(['והקפיצה מצליחה', !!M.active() && M.active().stepId === 'm14.s3', `${(M.active() || {}).stepId} · ${(M.active() || {}).objective} · ${log.join(' | ')}`]);
    return out;
  }),
  // מתרחקים כשדמות מחכה לשיחה: היא נשארת במקום שלה (גם אחרי שמירה וטעינה), והשיחה מתחילה רק כשחוזרים אליה
  talk_far: async (h) => h.ev(async () => {
    const { M, P, T } = B, out = [], N = T.api('npc'), D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    await B.begin('m06', 1); await B.stepOn(); await B.run(1, 10); if (P.vehicle()) { P.exit(); T.step(60); }
    const a = M.active(), g = N.get('shuki'), home = g && { x: g.x, z: g.z }, far = T.api('world').poi('city_square');
    P.teleport(far.x, far.z, 0); await B.run(8, 10);
    const b = M.active(), s1 = N.get('shuki'), me = P.position();
    out.push(['רחוק: השיחה לא התחילה', a.stepId === 'm06.s3' && b.stepId === 'm06.s3' && b.phase === 'walk' && !b.scene, b.phase + ' ' + b.objective], ['ושוקי לא צץ ליד יוסף', !s1 || D(s1, me) > 100, s1 && Math.round(D(s1, me))]);
    await B.reload(); const c = M.active(), s2 = N.get('shuki');
    out.push(['אחרי טעינה מרחוק: עדיין במקום שלו', !!c && c.phase === 'walk' && !!s2 && D(s2, home) < 12, s2 && Math.round(D(s2, home)) + " מ' מהמקום"]);
    P.teleport(home.x + 1.6, home.z, 0); await B.run(3, 10); const d = M.active();
    out.push(['חוזרים אליו — מדברים', !!d && (d.scene || d.stepId !== 'm06.s3' || d.phase === 'talk'), d && d.phase]);
    return out;
  }),
  // m02: מתרחקים מהמוסך לפני שפתחו את התריס — השלב מחכה, ואחר כך נגמר כרגיל
  shutter_far: async (h) => h.ev(async () => {
    const { M, P, T } = B, out = [];
    await B.begin('m02', 1); await B.run(1, 10); const t = M.active().target, f = T.api('world').poi('city_square');
    P.teleport(f.x, f.z, 0); await B.run(9, 10);
    const a = M.active(); out.push(['רחוק: התריס מחכה', a.stepId === 'm02.s2' && !a.scene, a.stepId]);
    const r = await B.reload(); out.push(['גם אחרי טעינה', r.after.mission && r.after.mission.step === 'm02.s2' && !!M.active().target, r.after.mission && r.after.mission.step]);
    P.teleport(t.x, t.z, 0); await B.run(1, 10); const b = M.active(); out.push(['חוזרים — F פותח את המנעול', /^F — /.test(b.objective), b.objective]);
    return out;
  }),
  // בא ברכב שלו, עבר לגרר של המשימה, שמר וטען (באותו דף ובדף חדש): שני הרכבים שם, פעם אחת כל אחד
  own_car: async (h) => {
    const out = [], count = () => h.ev(() => { const p = B.P.position(), L = B.V.list().filter((v) => v.driver !== 'ai' && Math.hypot(v.x - p.x, v.z - p.z) < 60).map((v) => v.type); return { sport: L.filter((t) => t === 'sport').length, tow: L.filter((t) => /tow/.test(t)).length, now: (B.V.get(B.P.vehicle() || '') || {}).type, step: (B.M.active() || {}).stepId }; });
    await h.ev(async () => { const { M, P, V, T } = B; await B.begin('m04', 1); await B.run(1, 10); const a = M.active(), v = V.get(a.needVid); P.teleport(v.x + 14, v.z, 0); B.car('sport'); P.exit(); T.step(80); const w = V.get(M.active().needVid); P.teleport(w.x + 1.6, w.z, 0); P.enter(w.id); T.step(120); });
    const a = await count(); out.push(['לפני: הרכב שלו חונה, והוא בגרר', a.sport === 1 && a.tow === 1 && /tow/.test(a.now), JSON.stringify(a)]);
    await h.ev(() => B.reload()); const b = await count(); out.push(['אחרי טעינה', b.sport === 1 && b.tow === 1 && /tow/.test(b.now), JSON.stringify(b)]);
    await h.fresh(); await h.ev(() => B.run(4, 10)); const c = await count(); out.push(['אחרי טעינה בדף חדש', c.sport === 1 && c.tow === 1 && /tow/.test(c.now) && c.step === a.step, JSON.stringify(c)]);
    return out;
  },
  // שמירה מוקדמת שנטענת אחרי שהתקדמו: מה שקרה בתוך המבנים אחרי השמירה לא נשאר
  rooms_past: async (h) => h.ev(async () => {
    const { T } = B, out = []; await B.clean(); await B.waitFor(() => T.api('city').rooms && T.api('city').rooms(), 60, 50);
    const RM = T.api('city').rooms(), id = 'hospital', m = RM.mem(id);
    m.visits = 1; T.save('early'); m.visits = 7; m.delivered = 3; T.load('early'); T.step(5);
    const q = RM.mem(id); out.push(['בית החולים כמו בשמירה', q.visits === 1 && q.delivered === undefined, JSON.stringify(q)]); return out;
  }),
  // פעולה שכבר נעשתה לא חוזרת אחורה בטעינה: התריס שנפתח, מנשה שכבר עולה לרכב
  no_redo: async (h) => h.ev(async () => {
    const { M, T } = B, out = [];
    await B.begin('m02', 1); await B.until({ phase: 'lift' }); const r = await B.reload();
    out.push(['m02.s2: המנעול נשאר פתוח', !!r.after.mission && r.after.mission.phase === 'lift', r.after.mission && r.after.mission.phase]);
    const e = await B.stepOn(); out.push(['והתריס נפתח', !e.forced.length && (M.active() || {}).stepId === 'm02.s3', e.forced.join()]);
    await B.clean(); B.car('sedan'); await B.begin('m07', 2); await B.until({ phase: 'board' }); const q = await B.reload();
    const N = T.api('npc'), c = (id) => N.list().filter((x) => x === id).length;
    out.push(['m07.s3: מנשה בפנים אחרי טעינה', !!N.riding('menashe') && c('menashe') === 1, JSON.stringify([q.before.mission && q.before.mission.phase, q.after.mission && q.after.mission.step])]);
    return out;
  }),
};
if (argv.includes('--list')) { console.log(Object.keys(CASES).join('\n')); process.exit(0); }
const only = opt('only').split(',').filter(Boolean), names = Object.keys(CASES).filter((k) => !only.length || only.includes(k));
let bad = 0, n = 0;
const h = await openB({ dist: opt('dist') || process.env.TC3D_DIST || path.join(ROOT, 'dist') });
for (const k of names) {
  let rows; const e0 = h.errors.length;
  try { rows = await CASES[k](h); } catch (e) { rows = [['חריגה', false, e.message.slice(0, 300)]]; }
  const errs = h.errors.slice(e0).filter((x) => !/Failed to load resource/.test(x)); if (errs.length) rows.push(['בלי שגיאות', false, errs[0]]);
  for (const [name, ok, info] of rows) { n++; if (!ok) bad++; console.log(`${ok ? '✓' : '✗'} ${k}: ${name}${info ? ' — ' + info : ''}`); }
}
await h.close();
console.log(`\n${n - bad}/${n} עברו`);
process.exit(bad ? 1 : 0);
