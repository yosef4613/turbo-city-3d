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
    await B.begin('m06', 2); if (P.vehicle()) { P.exit(); T.step(60); }
    const a = M.active(), g = N.get('shuki'), home = g && { x: g.x, z: g.z }, far = T.api('world').poi('city_square');
    P.teleport(far.x, far.z, 0); await B.run(8, 10);
    const b = M.active(), s1 = N.get('shuki'), me = P.position();
    out.push(['רחוק: השיחה לא התחילה', a.phase === 'walk' && b.stepId === 'm06.s3' && b.phase === 'walk' && !b.scene, a.phase + '→' + b.phase + ' ' + b.objective], ['ושוקי לא צץ ליד יוסף', !s1 || D(s1, me) > 100, s1 && Math.round(D(s1, me))]);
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
  // שורת הכישלון נאמרת רק כשהיא נכונה: "גדעון חוצה ראשון" לא כשהרכב טבע לפני הזינוק. ובזמן "נסה שוב" אין "לחץ G" אחר
  fail_line: async (h) => h.ev(async () => {
    const { M, T } = B, out = [], U = T.api('ui');
    for (const [id, i, why, line] of [['m18', 1, 'wrecked', null], ['m18', 1, 'busted', 'm18.15'], ['m30', 0, 'wrecked', null], ['m30', 0, 'race', 'm30.25'], ['m23', 0, 'wrecked', null], ['m08', 0, 'wrecked', null]]) {
      await B.begin(id, i); await B.run(1, 5); const heard = new Set(), prompts = [], f = U.showObjective; U.showObjective = (t, ...a) => { prompts.push(t); return f(t, ...a); };
      M.fail(why); for (let k = 0; k < 24; k++) { T.step(10); const c = M.speaking(); if (c && c.id) heard.add(c.id); }
      U.showObjective = f; const got = [...heard].filter((x) => x.startsWith(id));
      out.push([`${id}.s${i + 1} ${why}`, line ? got.includes(line) : !got.length, got.join() || 'בלי שורה']);
      if (id === 'm08') out.push(['ובלי "לחץ G" אחר בזמן ההצעה', !prompts.some((t) => /לחץ G/.test(t)), prompts.join(' | ')]);
    }
    return out;
  }),
  // הנוסע יושב ברכב א', והשחקן נוסע לטרמינל ברכב אחר — השלב לא נגמר בלעדיו
  rider_left: async (h) => h.ev(async () => {
    const { M, P, V, T } = B, out = [];
    await B.begin('m05', 7); B.car('sedan'); const u = await B.until({ phase: 'drop' }), v0 = P.vehicle(), t = M.active().target;
    P.exit(); T.step(80); B.car('hatch'); P.teleport(t.x, t.z, 0); await B.run(6, 10);
    const a = M.active(); out.push(['ברכב אחר ביעד: מבקש לחזור אל הנוסע', u.ok && !!a && a.stepId === 'm05.s7' && a.needVid === v0, a && a.stepId + ' ' + a.objective]);
    const w = V.get(v0); P.exit(); T.step(80); P.teleport(w.x + 1.6, w.z, 0); P.enter(v0); T.step(120); const r = await B.stepOn();
    out.push(['ובאותו רכב — נגמר', !r.forced.length && !r.failed.length && (M.active() || {}).stepId === 'm05.s8', (M.active() || {}).stepId]); return out;
  }),
  // עוצרים בדיוק על המקום של הדמות: היא זזה הצידה, ולא עומדת בתוך המכונית
  on_npc: async (h) => h.ev(async () => {
    const { M, P, V, T } = B, out = [], N = T.api('npc');
    await B.begin('m06', 1); const t = M.active().target, v0 = M.active().needVid;
    if (!P.vehicle()) { const v = V.get(v0); P.teleport(v.x + 1.6, v.z, 0); P.enter(v0); T.step(120); }
    P.teleport(t.x - 60, t.z, 1.57); T.step(20); P.teleport(t.x, t.z, 0); await B.run(3, 15);
    const g = N.get('shuki'), v = V.get(P.vehicle() || P.lastVehicle()), sp = V.spec(v.type), dx = g.x - v.x, dz = g.z - v.z, c = Math.cos(v.heading), s = Math.sin(v.heading), lx = dx * c + dz * s, lz = -dx * s + dz * c;
    out.push(['m06: שוקי ליד הרכב ולא בתוכו', Math.abs(lx) > sp.w / 2 + 0.1 || Math.abs(lz) > sp.len / 2 + 0.1, `${lx.toFixed(1)}, ${lz.toFixed(1)}`]);
    await B.waitFor(() => (M.active() || {}).stepId !== 'm06.s2', 5); if (P.vehicle()) { P.exit(); T.step(60); }
    const r = await B.stepOn(); out.push(['והשיחה נגמרת', !r.forced.length && (M.active() || {}).stepId === 'm06.s4', (M.active() || {}).stepId]); return out;
  }),
  // m21.s2 אחרי שכל השקים הונחו (הפרצה בקיר): טעינה הפילה את כל מערכת המשימות
  breach: async (h) => {
    const out = [], up = () => h.ev(() => ({ st: B.T.statuses().missions, a: (B.M.active() || {}).stepId || null, ph: (B.M.active() || {}).phase || null, ok: !!B.T.state().missions.guard }));
    const u = await h.ev(async () => { await B.begin('m21', 1); for (let k = 0; k < 60; k++) { await B.solve({ onlyStep: 'm21.s2', guard: 12 }); await B.wait(20); const a = B.M.active(); if (!a || a.stepId !== 'm21.s2' || /wait|breach|cheer/.test(a.phase || '')) break; } return (B.M.active() || {}).phase; });
    out.push(['הגענו לפרצה', /wait|breach|cheer/.test(u || ''), u]);
    await h.ev(() => B.reload()); const a = await up(); out.push(['טעינה באותו דף: המשימות חיות', a.ok && a.a === 'm21.s2', JSON.stringify(a)]);
    await h.fresh(); await h.ev(() => B.run(4, 15)); const b = await up(); out.push(['ובדף חדש', b.ok && b.a === 'm21.s2', JSON.stringify(b)]);
    const r = await h.ev(async () => { for (let k = 0; k < 40 && (B.M.active() || {}).stepId === 'm21.s2'; k++) { await B.solve({ onlyStep: 'm21.s2', guard: 15 }); await B.wait(20); } return (B.M.active() || {}).stepId; });
    out.push(['והשלב נגמר', r === 'm21.s3', r]); return out;
  },
  // תפאורה של משימה לא מתפנה לפי מרחק כל עוד המשימה צריכה אותה: המרפאה באי (m23), והסט של m27
  set_far: async (h) => h.ev(async () => {
    const { M, P, T } = B, out = [], R = T.api('render').scene(), has = (n) => !!R.getObjectByName(n);
    await B.begin('m23', 2); if (P.vehicle()) { P.exit(); T.step(60); }
    P.teleport(556, 1786, 0); await B.waitFor(() => has('m23-clinic'), 8); const a = has('m23-clinic');
    P.teleport(531, 1328, 0); await B.run(14, 5); P.teleport(556, 1786, 0); await B.run(3, 10);
    out.push(['m23: המרפאה במקום אחרי שהתרחקו וחזרו', a && has('m23-clinic') && !!M.active(), JSON.stringify([a, has('m23-clinic'), (M.active() || {}).stepId])]);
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
