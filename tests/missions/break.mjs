#!/usr/bin/env node
// "לשבור את הסיפור" — התקלות שמכונה 134 מצאה ותיקנה (docs/v2/r8-story-b.md). כל מקרה מתחיל נקי ורץ לבד.
// שימוש: node tests/missions/break.mjs --no-build [--dist=<תיקייה>] [--only=שם,שם] [--part=1/2] [--list]
import path from 'node:path';
import { openB, ROOT } from './breaker/lib.mjs';
const argv = process.argv.slice(2), opt = (k) => (argv.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3);
const CASES = {
  // טעינה באמצע משימה כשמשימה אחרת כבר מחכה (הבית, h1): ממשיכה המשימה של השמירה, ולא האחרת. ראשון בכוונה: h1 עוד לא "גמורה"
  wake_first: async (h) => h.ev(async () => {
    const { M, T } = B, out = (B.rows = []); await B.clean(); M._doneForTest(['m01', 'm02', 'm03', 'm04', 'm05']); M.start('m06', { force: true, from: 2 }); T.step(30);
    const r = await B.reload(8); out.push(['אחרי הטעינה ממשיכה m06', !!r.after.mission && r.after.mission.id === 'm06', r.after.mission && r.after.mission.step]); return out;
  }),
  // נוסע לא "עולה" על אופניים ונעלם: קודם מכונית, והוא מחכה על המדרכה
  bike_rider: async (h) => h.ev(async () => {
    const { M, P, V, T } = B, out = (B.rows = []);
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
    const { M, P, V } = B, out = (B.rows = []);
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
    const { M, P, V, T } = B, out = (B.rows = []);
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
    const { M, P, T } = B, out = (B.rows = []), N = T.api('npc'), D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    await B.begin('m06', 2); if (P.vehicle()) { P.exit(); T.step(60); }
    const a = M.active(), g = N.get('shuki'), home = g && { x: g.x, z: g.z }, far = T.api('world').poi('city_square');
    P.teleport(far.x, far.z, 0); await B.run(8, 10);
    const b = M.active(), s1 = N.get('shuki'), me = P.position();
    out.push(['רחוק: השיחה לא התחילה', a.phase === 'walk' && b.stepId === 'm06.s3' && b.phase === 'walk' && !b.scene, a.phase + '→' + b.phase + ' ' + b.objective], ['ושוקי לא צץ ליד יוסף', !s1 || D(s1, me) > 100, s1 && Math.round(D(s1, me))]);
    await B.reload(); const c = M.active(), s2 = N.get('shuki');
    out.push(['אחרי טעינה מרחוק: עדיין במקום שלו', !!c && c.phase === 'walk' && (!s2 || D(s2, home) < 12), `${c && c.stepId} ${c && c.phase} ${c && c.need} · ${s2 ? Math.round(D(s2, home)) + " מ' מהמקום" : 'יופיע כשמתקרבים'}`]);
    P.teleport(home.x + 1.6, home.z, 0); await B.run(3, 10); const d = M.active();
    out.push(['חוזרים אליו — מדברים', !!d && (d.scene || d.stepId !== 'm06.s3' || d.phase === 'talk'), d && d.phase]);
    return out;
  }),
  // m02: מתרחקים מהמוסך לפני שפתחו את התריס — השלב מחכה, ואחר כך נגמר כרגיל
  shutter_far: async (h) => h.ev(async () => {
    const { M, P, T } = B, out = (B.rows = []);
    await B.begin('m02', 1); await B.run(1, 10); const t = M.active().target, f = T.api('world').poi('city_square');
    P.teleport(f.x, f.z, 0); await B.run(9, 10);
    const a = M.active(); out.push(['רחוק: התריס מחכה', a.stepId === 'm02.s2' && !a.scene, a.stepId]);
    const r = await B.reload(); out.push(['גם אחרי טעינה', r.after.mission && r.after.mission.step === 'm02.s2' && !!M.active().target, r.after.mission && r.after.mission.step]);
    P.teleport(t.x, t.z, 0); if (P.vehicle()) { P.exit(); T.step(80); P.teleport(t.x, t.z, 0); } await B.run(1, 10); const b = M.active(); out.push(['חוזרים — F פותח את המנעול', /^F — /.test(b.objective), b.objective]);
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
    const { T } = B, out = (B.rows = []); await B.clean(); await B.waitFor(() => T.api('city').rooms && T.api('city').rooms(), 60, 50);
    const RM = T.api('city').rooms(), id = 'hospital', m = RM.mem(id);
    m.visits = 1; T.save('early'); m.visits = 7; m.delivered = 3; T.load('early'); T.step(5);
    const q = RM.mem(id); out.push(['בית החולים כמו בשמירה', q.visits === 1 && q.delivered === undefined, JSON.stringify(q)]); return out;
  }),
  // פעולה שכבר נעשתה לא חוזרת אחורה בטעינה: התריס שנפתח, מנשה שכבר עולה לרכב
  no_redo: async (h) => h.ev(async () => {
    const { M, T } = B, out = (B.rows = []);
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
    const { M, T } = B, out = (B.rows = []), U = T.api('ui');
    for (const [id, i, why, line] of [['m18', 1, 'wrecked', null], ['m18', 1, 'busted', 'm18.15'], ['m30', 0, 'wrecked', null], ['m30', 0, 'race', 'm30.25'], ['m23', 0, 'wrecked', null], ['m08', 0, 'wrecked', null]]) {
      await B.begin(id, i); await B.run(1, 5); const heard = new Set(), prompts = [], f = U.showObjective; U.showObjective = (t, ...a) => { prompts.push(t); return f(t, ...a); };
      M.fail(why); for (let k = 0; k < 24; k++) { T.step(10); const c = M.speaking(); if (c && c.id) heard.add(c.id); }
      U.showObjective = f; const got = [...heard].filter((x) => x.startsWith(id));
      out.push([`${id}.s${i + 1} ${why}`, line ? got.includes(line) : !got.length, got.join() || 'בלי שורה']);
      if (id === 'm08') out.push(['ובלי "לחץ G" אחר בזמן ההצעה', !prompts.some((t) => /לחץ G/.test(t) && !/נסה שוב/.test(t)), prompts.join(' | ')]); // "לחץ G — נסה שוב: …" היא ההצעה עצמה (r8-story-c)
    }
    return out;
  }),
  // h1: מתחילים במוסך, והטנדר ליד — ההוראה לא שולחת 2.4 ק"מ אל הבית וחזרה
  h1_near: async (h) => h.ev(async () => {
    const { M, T, P } = B, out = (B.rows = []); await B.begin('h1', 0); const g = T.api('world').poi('garage_turbo'), q = T.api('city').nearestRoad(g.x, g.z, 60); P.teleport(q.x + 16, q.z, 0); await B.run(2, 10);
    const a = M.active(), t = a && a.target, d = t ? Math.round(Math.hypot(t.x - g.x, t.z - g.z)) : null; out.push(['היעד ליד המוסך', a && a.stepId === 'h1.s1' && (a.phase !== 'go' || (d != null && d < 80)) && !/הגבעה/.test(a.objective), JSON.stringify([a && a.phase, d, a && a.objective])]); return out;
  }),
  // הנוסע יושב ברכב א', והשחקן נוסע לטרמינל ברכב אחר — השלב לא נגמר בלעדיו
  rider_left: async (h) => h.ev(async () => {
    const { M, P, V, T } = B, out = (B.rows = []);
    await B.begin('m05', 7); B.car('sedan'); const u = await B.until({ phase: 'drop' }), v0 = P.vehicle(), t = M.active().target;
    P.exit(); T.step(80); B.car('hatch'); P.teleport(t.x, t.z, 0); await B.run(6, 10);
    const a = M.active(); out.push(['ברכב אחר ביעד: מבקש לחזור אל הנוסע', u.ok && !!a && a.stepId === 'm05.s7' && a.needVid === v0, a && a.stepId + ' ' + a.objective]);
    const w = V.get(v0); P.exit(); T.step(80); P.teleport(w.x + 1.6, w.z, 0); P.enter(v0); T.step(120); const r = await B.stepOn();
    out.push(['ובאותו רכב — נגמר', !r.forced.length && !r.failed.length && (M.active() || {}).stepId === 'm05.s8', (M.active() || {}).stepId]); return out;
  }),
  // עוצרים בדיוק על המקום של הדמות: היא זזה הצידה, ולא עומדת בתוך המכונית
  on_npc: async (h) => h.ev(async () => {
    const { M, P, V, T } = B, out = (B.rows = []), N = T.api('npc');
    if (P.vehicle()) { P.exit(true); T.step(60); } // לבד המקרה מתחיל בתוך רכב
    await B.begin('m06', 1); await B.run(1, 10); { const a = M.active(); if (a.needVid) { const v = V.get(a.needVid); P.teleport(v.x + 1.6, v.z, 0); P.enter(v.id); T.step(120); } }
    const t = M.active().target;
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
    const { M, P, T } = B, out = (B.rows = []), R = T.api('render').scene(), has = (n) => !!R.getObjectByName(n);
    await B.begin('m23', 2); if (P.vehicle()) { P.exit(); T.step(60); }
    P.teleport(556, 1786, 0); await B.waitFor(() => has('m23-clinic'), 8); const a = has('m23-clinic');
    P.teleport(531, 1328, 0); await B.run(14, 5); P.teleport(556, 1786, 0); await B.run(3, 10);
    out.push(['m23: המרפאה במקום אחרי שהתרחקו וחזרו', a && has('m23-clinic') && !!M.active(), JSON.stringify([a, has('m23-clinic'), (M.active() || {}).stepId])]);
    await B.begin('m26', 0); if (P.vehicle()) { P.exit(); T.step(60); } await B.run(3, 15); const N = T.api('npc'), q = P.position(), b = !!N.get('archivist');
    P.teleport(q.x + 330, q.z, 0); await B.run(14, 5); P.teleport(q.x, q.z, 0); await B.run(2, 10);
    out.push(['m26: הארכיונאי מחכה בדלת', b && !!N.get('archivist'), JSON.stringify([b, !!N.get('archivist'), (M.active() || {}).stepId])]);
    return out;
  }),
  // שלבים ארוכים ממשיכים מאותו מקום אחרי טעינה: בניית מכונית המירוץ, שיעור הנהיגה, וחפץ שכבר ביד
  long_steps: async (h) => h.ev(async () => {
    const { M } = B, out = (B.rows = []);
    await B.begin('m27', 5); for (let k = 0; k < 60 && (M.active() || {}).phase !== 'body'; k++) { await B.solve({ onlyStep: 'm27.s6', guard: 8 }); await B.wait(10); }
    const a = await B.reload(); out.push(['m27.s6: ממשיכים מהרכבת הגוף', a.after.mission && a.after.mission.phase === 'body', JSON.stringify([a.before.mission && a.before.mission.phase, a.after.mission && a.after.mission.phase, a.after.mission && a.after.mission.obj])]);
    for (let k = 0; k < 80 && (M.active() || {}).stepId === 'm27.s6'; k++) { await B.solve({ onlyStep: 'm27.s6', guard: 8 }); await B.wait(10); }
    out.push(['והבנייה נגמרת', (M.active() || {}).stepId === 'm27.s7', (M.active() || {}).stepId]);
    for (let k = 0; k < 40 && !/[2-9]\/\d/.test((M.active() || {}).objective || ''); k++) { await B.solve({ onlyStep: 'm27.s7', guard: 2 }); await B.wait(5); }
    const b = await B.reload(), g = (m) => ((m && m.obj) || '').match(/(\d+)\/\d+/); out.push(['m27.s7: אותו שער', !!g(b.before.mission) && !!g(b.after.mission) && g(b.before.mission)[1] === g(b.after.mission)[1], JSON.stringify([b.before.mission && b.before.mission.obj, b.after.mission && b.after.mission.obj])]);
    await B.begin('m08', 0); if ((M.active() || {}).stepId !== 'm08.s1') { M.abort(); await B.run(1, 5); M.start('m08', { force: true, from: 0 }); await B.waitFor(() => (M.active() || {}).stepId === 'm08.s1', 4); } /* מקרה קודם עצר אותה באמצע, והיא ממשיכה משם */ await B.until({ phase: 'unload' }); await B.until({ phase: 'place' }); const c = await B.reload();
    out.push(['m08.s1: החפץ עוד ביד', c.before.mission && c.before.mission.phase === 'place' && c.after.mission && c.after.mission.phase === 'place', JSON.stringify([c.before.hand, c.after.hand, c.after.mission && c.after.mission.obj])]);
    const r = await B.stepOn(); out.push(['ומונח ביעד', !r.forced.length && (M.active() || {}).stepId === 'm08.s2', (M.active() || {}).stepId]); return out;
  }),
  // m04: טעינה כשהניידת כבר על הגרר — ממשיכים לגרור, ולא חוזרים 2 ק"מ להעמיס (גם בדף חדש)
  tow_bed: async (h) => {
    const see = () => h.ev(() => { const a = B.M.active(), V = B.V, L = V.list(), c = L.some((t) => /^tow/.test(t.type) && L.some((v) => /van/.test(v.type) && Math.hypot(v.x - t.x, v.z - t.z) < 9)); /* כל זוג: גרר ממקרה קודם עוד בעולם */
      return { step: a && a.stepId, ph: a && a.phase, obj: a && a.objective, on: !!c, who: (B.T.api('npc').riding('mordechai') || {}).phase || null }; });
    await h.ev(async () => { await B.begin('m04', 2); await B.until({ phase: 'tow' }); await B.run(2, 10); });
    const a = await see(); await h.ev(() => B.reload()); const b = await see(); await h.fresh(); await h.ev(() => B.run(4, 15)); const c = await see(), good = (q) => q.step === 'm04.s3' && q.ph === 'tow' && q.on && q.who === 'in';
    const f = await h.ev(async () => { const r = await B.finish(); return [B.M.isDone('m04'), r && r.forced]; });
    return [['הניידת על הגרר', a.ph === 'tow' && a.on, JSON.stringify(a)], ['אחרי טעינה', good(b), JSON.stringify(b)], ['ובדף חדש', good(c), JSON.stringify(c)], ['והמשימה נגמרת', f[0], JSON.stringify(f)]];
  },
  // h1: מתחילים במוסך, והטנדר ליד — ההוראה לא שולחת 2.4 ק"מ אל הבית וחזרה
  h1_near: async (h) => h.ev(async () => {
    const { M, T, P } = B, out = (B.rows = []); await B.begin('h1', 0); const g = T.api('world').poi('garage_turbo'), q = T.api('city').nearestRoad(g.x, g.z, 60); P.teleport(q.x + 16, q.z, 0); await B.run(2, 10);
    const a = M.active(), t = a && a.target, d = t ? Math.round(Math.hypot(t.x - g.x, t.z - g.z)) : null; out.push(['היעד ליד המוסך', a && a.stepId === 'h1.s1' && (a.phase !== 'go' || (d != null && d < 80)) && !/הגבעה/.test(a.objective), JSON.stringify([a && a.phase, d, a && a.objective])]); return out;
  }),
  // בית החולים, והרכב בחוץ במרחק 15 מ': החץ מראה את היציאה, ולא קיר
  guide_out: async (h) => h.ev(async () => {
    const { M, T, V, P } = B, out = (B.rows = []), RM = T.api('city').rooms(), d = RM.door('hospital', 'main'); await B.begin('m08', 0); if (P.vehicle()) P.exit(true);
    const v = V.spawn('sedan', { x: d.x + d.nx * 14, z: d.z + d.nz * 14, heading: 0 }, {}); T.step(3); P.teleport(d.x + d.nx * 12, d.z + d.nz * 12, 0); P.enter(v, true); await B.run(1, 5); P.exit(true); await B.run(1, 5); P.teleport(d.x + d.nx * 3, d.z + d.nz * 3, 0); T.step(3);
    RM.enter('hospital', { door: d.id }); await B.waitFor(() => RM.state() === 'in', 40, 60); await B.run(1, 10); RM.walkTo(-1, -26, 0, 0); await B.run(2, 10);
    const p = M.guide().point; out.push(['החץ — היציאה', !!p && /היציאה|מדרגות|מעלית/.test(p.label), JSON.stringify([RM.state(), p, M.active().objective, M.active().target])]); return out;
  }),
  // m01 → m02: הסצנה מתחילה כשזאב יוצא מהטנדר. הוא עומד בחוץ, והמצלמה לא בתוך התא
  ride_scene: async (h) => h.ev(async () => {
    const { M, T, V, P } = B, N = T.api('npc'), out = (B.rows = []); await B.begin('m02', 0); M.abort(); await B.run(1, 5);
    const g0 = T.api('world').poi('garage_turbo'), q = T.api('city').nearestRoad(g0.x, g0.z, 60), v = V.spawn('pickup', { x: q.x, z: q.z, heading: q.heading }, {}); T.step(5); P.teleport(q.x + 2, q.z, 0); T.step(2); P.enter(v, true); T.step(10);
    N.despawn('zeev'); N.spawn('zeev', { x: q.x + 2, z: q.z + 1, heading: 0 }); N.board('zeev', { vid: v, seat: ['front'], instant: true }); await B.run(1, 5); const in0 = (N.riding('zeev') || {}).phase;
    N.alight('zeev', { stay: true, despawn: false }); T.step(3); M.start('m02', { force: true }); // כמו במעבר: השלב מוציא אותו, והסצנה מתחילה באותו רגע
    out.push(['זאב ישב בטנדר', in0 === 'in', in0]);
    let bad = 0, n = 0, sat = 0; for (let k = 0; k < 60; k++) { await B.run(0.17, 5); const a = M.active(), g = T.api('npc').get('zeev'), c = T.api('render').camera().position; if (!a || a.stepId !== 'm02.s1' || a.intro || a.phase !== 'talk') continue; n++; if (g && g.state === 'sit') sat++; if (k > 12 && V.list().some((v) => { const s = Math.sin(v.heading), q = Math.cos(v.heading), dx = c.x - v.x, dz = c.z - v.z; return Math.abs(dx * s - dz * q) < 2.4 && Math.abs(dx * q + dz * s) < 0.95 && c.y - (v.y || 0) < 1.9; })) bad++; }
    out.push(['זאב עומד מחוץ לטנדר', n > 10 && sat < 3, sat + '/' + n]); out.push(['המצלמה לא בתוך רכב', n > 10 && !bad, bad + '/' + n]); return out;
  }),
  // מה שהונח ונתלה, והפסטיבל אחרי הסיום — גם אחרי רענון; ומה שהונח אחרי השמירה לא מופיע כשטוענים אותה
  left_things: async (h) => {
    const out = [], left = () => h.ev(() => { const g = B.T.api('render').scene().getObjectByName('real-actions-left'); return g ? g.children.filter((c) => /sign/.test(c.name)).map((c) => { let k = 0; c.traverse((o) => { if (o.isMesh) k++; }); return k; }) : []; });
    await h.ev(async () => { await B.begin('m03', 0); B.T.save('before'); await B.finish(); await B.run(4, 10); });
    const a = await left(); await h.ev(async () => { B.T.save('after'); B.T.load('before'); await B.run(3, 10); });
    out.push(['שמירה מלפני התלייה: בלי השלט', a.length === 1 && !(await left()).length, JSON.stringify([a, await left()])]);
    await h.ev(async () => { B.T.load('after'); await B.run(3, 10); }); await h.fresh(); await h.ev(() => B.run(3, 10)); const b = await left();
    out.push(['m03: השלט המואר נשאר אחרי רענון', JSON.stringify(a) === JSON.stringify(b), JSON.stringify([a, b])]);
    return out;
  },
  // לישון באמצע משימת לילה — המיטה אומרת לא, והשעה לא זזה; בלי משימה ישנים כרגיל
  no_sleep: async (h) => h.ev(async () => {
    const { T } = B, out = (B.rows = []), H = T.api('home'); await B.begin('m24', 1); await B.run(6, 10); const t0 = T.state().tod, d0 = T.state().day;
    H.sleepFor('h8'); T.step(5); out.push(['m24: לא ישנים', T.state().day === d0 && Math.abs(T.state().tod - t0) < 0.3, `${t0.toFixed(1)} → ${T.state().tod.toFixed(1)}`]);
    await B.clean(); const t1 = T.state().tod; H.sleepFor('h2'); T.step(5); const x = T.state(); out.push(['בלי משימה — ישנים', Math.abs((((x.tod - t1) % 24) + 24) % 24 - 2) < 0.4, `${t1.toFixed(1)} → ${x.tod.toFixed(1)}`]); return out;
  }),
  // F שוב ושוב בסצנה שעל המזח: מדלג על שורות, ולא פותח דיג; בסוף המשימה השליטה חוזרת
  f_pier: async (h) => h.ev(async () => {
    const { M, P, T } = B, out = (B.rows = []), F = T.api('fishing');
    for (const [id, i] of [['m20', 4], ['m12', 6]]) {
      await B.begin(id, i); let fish = 0;
      for (let k = 0; k < 900 && M.active() && M.active().id === id; k++) {
        const a = M.active(); if (a.need === 'foot') P.exit(); else if (a.target && !a.scene && k % 4 === 0) P.teleport(a.target.x + 0.8, a.target.z, 0);
        T.input.hold('action'); T.step(4); T.input.release('action'); T.step(26); if (F.busy && F.busy()) fish++; if (k % 10 === 0) await B.wait(10);
      }
      T.input.clear(); await B.run(2, 5);
      out.push([`${id}: הסתיימה ב-F בלבד, בלי דיג`, M.isDone(id) && !fish, `דיג ${fish} · ${(M.active() || {}).stepId || 'חופשי'}`], [`${id}: השליטה חזרה`, P.controlEnabled() || !!M.active(), String(P.controlEnabled())]);
    }
    return out;
  }),
  // "הניידת של קול טורבו" היא הניידת של מרדכי, ולא כל מיניוואן
  named_car: async (h) => h.ev(async () => {
    const { M, P, V, T } = B, out = (B.rows = []); await B.clean(); if (P.vehicle()) { P.exit(); T.step(60); } { const q = T.api('world').poi('garage_turbo'); P.teleport(q.x, q.z, 0); } T.step(20); await B.begin('m05', 0); await B.run(1, 10); if (P.vehicle()) { P.exit(); T.step(60); } B.car('minivan', { at: { x: P.position().x + 25 } }); V.setColor(P.vehicle(), 0x2244aa); T.step(40);
    const a = M.active(); out.push(['מיניוואן זר: עוד מחפשים את הניידת', a.need === 'role' && a.needVid !== P.vehicle(), a.stepId + ' ' + a.objective]);
    P.exit(); T.step(60); const v = V.get(M.active().needVid); P.teleport(v.x + 1.6, v.z, 0); P.enter(v.id); T.step(130); const b = M.active(); out.push(['ובניידת עצמה — יוצאים לדרך', !b.need, b.objective]);
    const own = P.vehicle(), n0 = V.list().filter((q) => q.type === 'minivan').length; M.fail('time'); T.step(20); T.input.tap('mission'); await B.run(3, 10); const c = M.active();
    out.push(['"נסה שוב" בתוך הניידת — אותה ניידת, בלי שנייה', !!c && !c.need && P.vehicle() === own && V.list().filter((q) => q.type === 'minivan').length <= n0, c && c.objective]); return out;
  }),
  // "נסה שוב" בלב ים: חוזרים לגל שבו נכשלו, ולא לרציף
  sea_retry: async (h) => h.ev(async () => {
    const { M, P, T } = B, out = (B.rows = []); if (P.vehicle()) { P.exit(true); T.step(60); } await B.begin('m23', 1); await B.run(1, 10); const a0 = M.active(); if (a0.needVid) { const v = B.V.get(a0.needVid); P.teleport(v.x + 1.2, v.z, 0); P.enter(v.id); } T.step(120);
    P.teleport(688, 1445, 3); await B.run(2, 5); P.teleport(608, 1640, 3); await B.run(4, 5); const p = P.position(), ph = (M.active() || {}).phase;
    M.fail('damage'); T.step(20); T.input.tap('mission'); await B.run(2, 10); const q = P.position(), b = M.active();
    out.push(['חוזרים קרוב לאי, בסירה', !!b && b.stepId === 'm23.s2' && Math.hypot(q.x - p.x, q.z - p.z) < 330 && !!P.vehicle(), `${ph} · ${Math.round(Math.hypot(q.x - p.x, q.z - p.z))} מ' · ${b && b.objective}`]); return out;
  }),
  // m18: הכוכבים שהמשימה הזעיקה יורדים כשהיא נכשלת, וחוזרים ב"נסה שוב"
  stars: async (h) => h.ev(async () => {
    const { M, T } = B, out = (B.rows = []), Po = T.api('police'); await B.clean(); Po.setEnabled(true); await B.begin('m18', 0); if (!Po.wanted()) await B.waitFor(() => Po.wanted() > 0, 25, 5); const a = Po.wanted();
    M.fail('time'); T.step(30); out.push(['בכישלון הכוכבים יורדים', a > 0 && !Po.wanted(), `${a} → ${Po.wanted()}`]);
    T.input.tap('mission'); await B.waitFor(() => Po.wanted() > 0, 40, 5); out.push(['וחוזרים ב"נסה שוב"', !!M.active() && Po.wanted() > 0, String(Po.wanted())]); await B.clean(); return out;
  }),
  // שמירות ברגעים שקשה לתפוס — עורכים את השמירה עצמה: "ניצחת!" ב-m30, הצידנית שכבר הונחה ב-m23, והפסטיבל אחרי הסיום
  edited: async (h) => h.ev(async () => {
    const { M, P, T } = B, out = (B.rows = []), J = JSON.stringify;
    const load = async (fn) => { JSON.stringify = (v, ...a) => { if (v && v.systems && v.clock) { const c = JSON.parse(J(v)); fn(c.systems.missions, c); return J(c); } return J(v, ...a); }; T.save('edit'); JSON.stringify = J; T.load('edit'); await B.waitFor(() => M.active(), 5); await B.run(1.5, 10); return M.active(); };
    await B.begin('m30', 0); await B.until({ phase: 'run' });
    const a = await load((m) => { m.guard.cp.phase = 'run'; m.guard.cp.data = { t: 200, k: 999, gaps: [] }; }); out.push(['m30: "ניצחת!" נשאר ניצחון', !!a && a.stepId === 'm30.s2', a && a.stepId]);
    await B.begin('m23', 0); await B.until({ phase: 'unload' });
    const b = await load((m) => { m.guard.cp.phase = 'after'; m.guard.cp.data.items = ['placed']; }); await B.run(8, 10); const c = M.active(); out.push(['m23.s1: אחרי ההנחה ממשיכים', !!b && !!c && T.statuses().missions === 'ok' && c.stepId === 'm23.s2', c && c.stepId]);
    await B.clean(); M._doneForTest(M.list().map((m) => m.id)); const q = T.api('world').poi('city_square'); if (P.vehicle()) { P.exit(); T.step(60); } P.teleport(q.x + 20, q.z, 0); T.step(30);
    const fest = () => T.api('render').scene().children.filter((x) => /fest/i.test(x.name)).map((x) => x.name);
    await load((m) => { m.amb = { end: 1800, open: 0 }; }); await B.waitFor(() => fest().length, 15, 40); const f = fest(); await load((m) => { m.amb = null; }); await B.run(3, 20);
    out.push(['הפסטיבל אחרי הסיום נשאר בטעינה, ונגמר בזמן', f.length > 0 && !fest().length, J([f, fest()])]); return out;
  }),
  // שגיאה בכל חלק של המשימות לא מפילה את המערכת: ה-api, הציור, האירועים והצעד מוגנים, והמשימה ממשיכה
  shield: async (h) => {
    const n0 = h.errors.length, r = await h.ev(async () => {
      const { M, T } = B, out = (B.rows = []); await B.begin('m08', 0); await B.run(1, 5); const U = T.api('ui'), f = U.showObjective, g = U.setMarker; let n = 0;
      U.showObjective = () => { n++; throw new Error('בדיקה: ui'); }; U.setMarker = () => { n++; throw new Error('בדיקה: סמן'); };
      T.step(60); M.fail('time'); T.step(60); T.input.tap('mission'); T.step(90); U.showObjective = f; U.setMarker = g; await B.run(2, 5);
      out.push(['שגיאות ב-ui לא מפילות את המשימות', n > 0 && T.statuses().missions === 'ok' && !!M.active(), `${n} שגיאות · ${T.statuses().missions} · ${(M.active() || {}).stepId}`]);
      { const er = T.errors().missions || []; out.push(['והשגיאה רשומה ב-errors()', er.some((e) => /בדיקה: /.test(e.error)), JSON.stringify(er.slice(-2))]); }
      const r = await B.stepOn(); out.push(['והשלב נגמר', !!r && !r.forced.length && (M.active() || {}).stepId === 'm08.s2', (M.active() || {}).stepId]); return out;
    });
    h.errors.splice(n0); return r;
  },
  // נסעו משם באמצע פעולה ברגל — "חזור", והסמן במקום שעצרו בו
  // m23.s3: הגיעו לנמל האי בסירה, אבל המזח עוד לא בהישג יד — ההנחיה אומרת להתקרב אליו, ויש סמן; ליד המזח אפשר לרדת
  boat_land: async (h) => h.ev(async () => {
    const { M, P, T, V } = B, out = (B.rows = []), J = JSON.stringify, W = T.api('world'); await B.clean(); if (P.vehicle()) { const w = P.vehicle(); P.exit(); T.step(60); if (P.vehicle()) { V.despawn(w); T.step(10); } } // מקרה קודם יכול להשאיר אותו בסירה בלב ים, ושם לא יורדים
    const v = V.spawn('motorboat', { x: 580, z: 1761, heading: 0 }, { driver: 'none' }); P.teleport(580, 1761, 0); P.enter(v); T.step(30);
    M.start('m23', { force: true, from: 2 }); T.step(20); await B.waitFor(() => M.active() && M.active().stepId === 'm23.s3', 5);
    V.teleport(v, { x: 580, z: 1761, heading: 0 }); if (P.vehicle() !== v) P.enter(v); T.step(60); await B.run(1, 5);
    const a = M.active(), can = P.canLand(); out.push(['רחוק מהמזח: מתקרבים, ויש סמן במים', !can && /התקרב למזח/.test(a.objective) && !!a.target && W.isWater(a.target.x, a.target.z), J([P.vehicle() === v, can, a.objective, a.target])]);
    if (a.target) { V.teleport(v, { x: a.target.x, z: a.target.z, heading: 0 }); T.step(60); const b = M.active(); out.push(['ליד המזח: אפשר לרדת', P.canLand() && /^רד מהסירה/.test(b.objective), J([b.objective])]); P.exit(); T.step(90); out.push(['ויורדים', P.mode() === 'foot', P.mode()]); }
    return out;
  }),
  // מי שכבר מחזיק F כשההוראה "F — החזק" מופיעה — הפעולה מתחילה (engine.js lateHold). קודם לא זז כלום עד ששחררו ולחצו שוב.
  // העבודות מחוץ לסיפור: tests/jobs/cityworks.mjs
  hold_early: async (h) => h.ev(async () => {
    const { M, P, T } = B, out = (B.rows = []), HOLD = /^\S+ — החזק/, obj = () => (M.active() || {}).objective || '';
    for (const [id, i, name] of [['m02', 1, 'התריס'], ['m02', 3, 'הדלק'], ['m03', 0, 'הרצועה'], ['m04', 2, 'ידית הגרר'], ['m08', 3, 'המנוע'], ['m21', 2, 'הגנרטור']]) {
      await B.begin(id, i); const a0 = M.active(), sid = a0 && a0.stepId;
      for (let k = 0; k < 900 && !HOLD.test(obj()) && (M.active() || {}).stepId === sid; k++) { if (id === 'm08' && (M.active() || {}).phase === 'work') break; await B.solve({ onlyStep: sid, guard: 1 }); if (k % 5 === 0) await B.wait(3); }
      const at = obj(), p = { ...P.position() }; T.input.clear();
      if (id === 'm08') T.input.hold('action'); else { P.teleport(p.x + 14, p.z, 0); T.step(20); T.input.hold('action'); T.step(20); P.teleport(p.x, p.z, p.heading); } // לוחץ עוד לפני שהגיע
      let ok = false; for (let k = 0; k < 40 && !ok; k++) { T.step(5); ok = !HOLD.test(obj()) && /%|נתקע/.test(obj()); }
      out.push([`${sid}: ${name}`, (HOLD.test(at) || id === 'm08') && ok, JSON.stringify([at, obj()])]); T.input.release('action'); T.step(5);
    }
    // F שייך לתפריט שהיה פתוח: גם אחרי שהוא נסגר הפעולה לא מתחילה לבד; לחיצה חדשה כן
    const ready = async () => { await B.begin('m02', 3); for (let k = 0; k < 900 && !HOLD.test(obj()); k++) { await B.solve({ onlyStep: 'm02.s4', guard: 1 }); if (k % 5 === 0) await B.wait(3); } T.input.clear(); T.step(5); };
    await ready(); const U = T.api('ui'), io = U.isOpen, q = { ...P.position() }; P.teleport(q.x + 14, q.z, 0); T.step(20); U.isOpen = () => 'choice'; T.input.hold('action'); T.step(30); U.isOpen = io; P.teleport(q.x, q.z, q.heading); T.step(90);
    const after = obj(); T.input.release('action'); T.step(5); T.input.hold('action'); T.step(20); const again = obj(); T.input.release('action'); T.step(5);
    out.push(['F שנשאר לחוץ מתפריט לא מתחיל פעולה', HOLD.test(after) && /%/.test(again), JSON.stringify([after, again])]);
    // F שגמר פעולה אחת: את ההוראה הבאה רואים לפחות חצי שנייה לפני שהיא מתחילה
    await B.begin('m08', 3); for (let k = 0; k < 900 && (M.active() || {}).phase !== 'work'; k++) { await B.solve({ onlyStep: 'm08.s4', guard: 1 }); if (k % 5 === 0) await B.wait(3); }
    T.input.clear(); T.input.hold('action'); let shown = 0, went = false; for (let k = 0; k < 400 && !went; k++) { T.step(2); if (/^F — החזק: הנמך/.test(obj())) shown += 2; went = /מנמיך/.test(obj()); } T.input.release('action'); T.step(5);
    out.push(['F שכבר עשה פעולה: ההוראה הבאה נראית חצי שנייה', went && shown >= 30 && shown <= 60, `${shown} צעדים · ${(M.active() || {}).phase} · ${obj()}`]);
    return out;
  }),
  // כל חפץ רשום פעם אחת. קודם הטלסקופ של סיפורי הצד דרס את הטלסקופ של הבית (h1.s11): השלב נפל, והסצנה נעלמה
  props_once: async (h) => {
    const n0 = h.errors.length; await h.fresh(); await h.ev(() => B.run(3, 20)); const dup = h.errors.slice(n0).filter((x) => /כבר רשום/.test(x));
    const r = await h.ev(async () => { const { M, T } = B, H = T.api('home'); if (H.setLevels) H.setLevels(2, 2); T.step(5); await B.begin('h1', 10); await B.run(3, 15); return { a: (M.active() || {}).stepId, e: (T.errors().missions || []).map((x) => x.error) }; });
    return [['אין שני חפצים באותו שם', !dup.length, dup[0] || ''], ['h1.s11: הטלסקופ מורכב, בלי שגיאה', r.a === 'h1.s11' && !r.e.length, JSON.stringify(r)]];
  },
// זאב שהביא את הגרר (m04) מחכה לידו גם כשמתרחקים וחוזרים
  people_back: async (h) => h.ev(async () => {
    const { P, T } = B, out = (B.rows = []), N = T.api('npc'); await B.begin('m04', 0); await B.waitFor(() => N.get('zeev') || N.get('mordechai'), 25);
    const id = N.get('zeev') ? 'zeev' : 'mordechai', g = N.get(id); if (!g) { out.push(['m04: הדמות הופיעה', false, JSON.stringify(N.list())]); return out; } const at = { x: g.x, z: g.z }; if (P.vehicle()) { P.exit(); T.step(60); }
    P.teleport(at.x + 430, at.z, 0); await B.run(3, 10); const away = !N.get(id); P.teleport(at.x + 6, at.z, 0); await B.run(3, 10); const b = N.get(id);
    out.push([`m04: ${id} במקום אחרי שחזרו`, !!b && Math.hypot(b.x - at.x, b.z - at.z) < 5, JSON.stringify([away, b && Math.round(Math.hypot(b.x - at.x, b.z - at.z))])]); return out;
  }),
  foot_far: async (h) => h.ev(async () => {
    const { M, P, T } = B, out = (B.rows = []); await B.begin('m22', 4); await B.waitFor(() => (M.active() || {}).need === 'foot' || !P.vehicle(), 20); if (!P.vehicle()) B.car('sedan'); const p = { ...P.position() };
    P.teleport(p.x + 430, p.z, 0); await B.run(2, 5); const a = M.active(), d = a.target ? Math.hypot(a.target.x - p.x, a.target.z - p.z) : null;
    out.push(['m22.s5: הסמן נשאר במקום', !!a.target && d < 150 && !/^צא מהרכב/.test(a.objective), `${a.objective} · ${d && Math.round(d)} מ'`]); return out;
  }),
  // (r8-walk-b) m20 מתחילה בחדר השינה: הסמן מוביל למדרגות, ואז לדלת, ולא אל המרינה דרך הקיר, ראשון מבין המקרים של r8-walk-b: אחריו יש סירה
  home_out: async (h) => h.ev(async () => {
    const { M, P, T } = B, out = (B.rows = []), H = T.api('home'); await B.clean(); { const x = P.vehicle(); if (x) { P.exit(true); T.api('vehicles').despawn(x); T.step(30); } P.teleport(3375, 812, 0); T.step(30); } H.enter({ force: true }); await B.waitFor(() => H.inside(), 10, 40); await B.run(1, 10);
    await B.begin('m20', 0); if (!H.inside()) { H.enter({ force: true }); await B.waitFor(() => H.inside(), 10, 40); } await B.run(1, 10); const g = M.guide().point, w = H.walker();
    out.push(['בתוך הבית', !!w], ['הסמן אומר איך יוצאים', !!g && /מדרגות|יציאה/.test(g.label) && Math.hypot(g.x - w.x, g.z - w.z) < 30, g && g.label]); return out;
  }),
  // (r8-walk-b) m20, בצלילה: "צלול דרך הפתח" על המסך גם במצב קולנועי; ובסצנת דיבור ההוראה נשארת מוסתרת
  dive_hud: async (h) => h.ev(async () => {
    const { M, T } = B, out = (B.rows = []), op = () => { T.render(); return getComputedStyle(document.querySelector('.objective')).opacity; }, cineOn = () => document.querySelector('.tcui').dataset.hud === 'cine';
    await B.clean(); await B.begin('m20', 2); await B.until({ step: 'm20.s2', phase: 'mini_dive' }); await B.run(1, 60); await B.wait(600);
    out.push(['צוללים, במצב קולנועי', M.active().phase === 'mini_dive' && cineOn(), M.active().phase], ['ההוראה על המסך', +op() > 0.8, `${op()} — ${M.active().objective}`]);
    await B.clean(); await B.begin('m18', 4); await B.waitFor(() => M.active() && M.active().phase === 'mini_scene' && cineOn(), 20); await B.run(1, 40); await B.wait(600);
    out.push(['סצנת דיבור: בלי הוראה', !cineOn() || +op() < 0.2, `${(M.active() || {}).phase} ${op()}`]); return out;
  }),
  // (r8-walk-b) m19: המנוע נכבה — "F — משוך בחוט" על המסך, לא מוסתר בפסים שחורים
  cord_hud: async (h) => h.ev(async () => {
    const { M, T } = B, out = (B.rows = []); await B.clean(); await B.begin('m19', 4); await B.until({ step: 'm19.s3b', phase: 'stall' });
    const ok = await B.waitFor(() => /^F/.test(M.active().objective), 12); T.render(); const e = document.querySelector('.objective'), r = e.getBoundingClientRect();
    out.push(['מגיעים למשיכת החוט', ok, M.active() && M.active().objective], ['וההוראה על המסך', document.querySelector('.tcui').dataset.hud !== 'cine' && r.width > 0]); return out;
  }),
  // (r8-walk-b) m18: נוסעים עד הדלת של מחסן 228 ויורדים. ההוראה אומרת לצאת, הרכב מתגלגל מהפתח, ונכנסים בהליכה
  door_car: async (h) => h.ev(async () => {
    const { M, P, V, T } = B, out = (B.rows = []), RM = T.api('city').rooms();
    await B.clean(); { const x = P.vehicle(); if (x) { P.exit(true); V.despawn(x); T.step(30); } P.teleport(1408, 2797, 0); } B.car('minivan'); await B.begin('m18', 1);
    const d = RM.door('port'); for (let i = 0; i < 30 && P.vehicle(); i++) { P.exit(true); T.step(15); } const v = V.spawn('minivan', { x: d.wx + d.nx * 3, z: d.wz + d.nz * 3, heading: 0 }, { driver: 'none' });
    V.teleport(v, { x: d.wx + d.nx * 2.3, z: d.wz + d.nz * 2.3, heading: Math.atan2(-d.nx, d.nz) }); if (!P.vehicle()) P.enter(v, true); await B.run(1.5, 10);
    out.push(['ברכב מול הדלת: ההוראה אומרת לצאת', /צא מהרכב/.test(M.active().objective), M.active().objective]);
    const q0 = V.get(v); for (let i = 0; i < 30 && P.vehicle(); i++) { P.exit(true); T.step(15); } P.teleport(d.wx + d.nx * 6 + d.nz * 2.5, d.wz + d.nz * 6 - d.nx * 2.5, 0); await B.run(4, 10);
    const q = V.get(v); out.push(['הרכב התגלגל מהפתח', Math.hypot(q.x - d.wx, q.z - d.wz) > 4, `${Math.hypot(q0.x - d.wx, q0.z - d.wz).toFixed(1)} → ${Math.hypot(q.x - d.wx, q.z - d.wz).toFixed(1)} מ'`]);
    const w = V.spawn('minivan', { x: d.wx + d.nx * 9 + d.nz * 9, z: d.wz + d.nz * 9 - d.nx * 9, heading: 0 }, { driver: 'none' }), a = V.get(w); await B.run(3, 10);
    out.push(['רכב שחונה בצד לא זז', Math.hypot(V.get(w).x - a.x, V.get(w).z - a.z) < 0.3]);
    return out;
  }),
  // לפני film_day: הסניף נבנה פעם אחת בכל דף
  g3_order: async (h) => h.ev(async () => {
    const { M, T } = B, out = (B.rows = []), G = T.api('growth'); await B.clean(); M.start('g3', { force: true }); let at = null, end = null;
    await B.waitFor(() => { const q = M.speaking(), i = G.site(); if (q && q.id === 'g3.r7') at = i && i.build ? 'בונים' : 'ריק'; if (i && i.build && !end) end = q ? q.id : 'שקט'; return !!end; }, 60, 6);
    out.push(['g3: "אין שם עדיין סניף" נאמר לפני הבנייה', at === 'ריק' && end === 'שקט', JSON.stringify([at, end])]); return out;
  }),
  // (r8-walk-b) סרטון הבנייה של הסניף אחרי ערב: השעון ממשיך למחר, ולא חוזר אחורה באותו יום — גם כשמדלגים
  film_day: async (h) => h.ev(async () => {
    const { M, T } = B, out = (B.rows = []), C = T.api('core');
    for (const [id, skip] of [['g3', false], ['g4', true]]) {
      await B.clean(); C.setTime(18.6); const a = C.time(); await B.begin(id, 0); await B.run(3, 15); if (skip) B.tap('action');
      await B.waitFor(() => (M.active() || {}).stepId === id + '.s2', 40); const b = C.time();
      out.push([id + (skip ? ' בדילוג' : ' עד הסוף') + ': אחרי הסרטון זה מחר', b.day === a.day + 1, `יום ${a.day} ${a.label} → יום ${b.day} ${b.label}`]);
    }
    return out;
  }),
  // (r8-walk-b) m15: כשהשחקן צריך ללחוץ (F על כל רמז, A/D במפה) ההוראה על המסך, ולא מוסתרת בפסים שחורים
  table_hud: async (h) => h.ev(async () => {
    const { M, P, T } = B, out = (B.rows = []), film = () => document.querySelector('.tcui').dataset.hud === 'cine', seen = () => { T.render(); const e = document.querySelector('.objective'), c = e && getComputedStyle(e), r = e && e.getBoundingClientRect(); return !film() && !!r && r.width > 0 && c.visibility !== 'hidden' && +c.opacity > 0.3; };
    await B.clean(); await B.begin('m15', 1); for (let i = 0; i < 30 && P.vehicle(); i++) { P.exit(true); T.step(15); } const t = M.active().target; P.teleport(t.x, t.z, 0); await B.run(1, 5);
    B.tap('action'); await B.run(2, 12); out.push(['אחרי הרמז הראשון ההוראה לשני על המסך', /^F/.test(M.active().objective) && seen(), M.active().objective]);
    B.tap('action'); await B.run(2, 12); B.tap('action'); await B.run(2, 12); out.push(['ההסבר של שבתאי — סצנה', M.active().phase === 'seq' && film(), M.active().phase]);
    await B.waitFor(() => M.active().phase === 'mini_map', 40); await B.run(1, 20); out.push(['במפת הנמל ההוראה A/D ו-F על המסך', seen(), M.active().objective]);
    return out;
  }),
  // (r8-walk-b) m14: G לנקודת התנופה עם רכב מושבת — הוא מגיע לשם מתוקן, ולא עומד ומעשן מול "גז מלא"
  wreck_run: async (h) => h.ev(async () => {
    const { M, P, V, T } = B, out = (B.rows = []);
    await B.clean(); B.car('minivan'); await B.begin('m14', 1); await B.run(4, 5);
    let v = P.vehicle(); if (!v) v = B.car('minivan');
    const t = M.active().target; V.teleport(v, { x: t.x + 230, z: t.z + 40, heading: 0 }); await B.run(1, 5); V._testPose(v, { damage: 1 }); T.step(20);
    out.push(['הרכב מושבת', (V.get(v).damage || 0) >= 0.99, V.get(v).damage]);
    B.tap('mission'); await B.run(1, 5); const q = V.get(P.vehicle());
    out.push(['אחרי G הרכב תקין', !!q && (q.damage || 0) < 0.3, q && q.damage], ['והוא בנקודת התנופה', !!q && Math.hypot(q.x - t.x, q.z - t.z) < 160, q && [q.x, q.z, t.x, t.z].map(Math.round)]);
    return out;
  }),
  // (r8-walk-b) m12: מגיעים אל המזח מהחוף דרך המים — השלב לא "מגיע" מתחת למזח, וההוראה אומרת לעלות
  pier_wet: async (h) => h.ev(async () => {
    const { M, P, T } = B, out = (B.rows = []);
    await B.clean(); await B.begin('m12', 6); for (let i = 0; i < 30 && P.vehicle(); i++) { P.exit(true); T.step(15); } await B.run(0.5, 5); P.teleport(929.4, 1188.6, 0); await B.run(0.5, 5);
    const p = P.position(), a = M.active();
    out.push(['יוסף במים, מתחת לשפת המזח', p.y < 0.8, p.y], ['ההוראה: לעלות למזח', /במים/.test(a.objective), a.objective], ['והמזח מסומן', !!a.target && Math.abs(a.target.z - 1185) < 3, a.target && a.target.label]);
    P.teleport(927, 1185, 0); await B.run(0.5, 5); out.push(['על המזח: מחפשים את העמוד', M.active().phase === 'mini_posts' && !/במים/.test(M.active().objective), M.active().objective]);
    return out;
  }),
  // (r8-walk-b) m13, המרדף: מי שעומד 9 דקות ראה רק "רדוף אחרי הרכב האפור", בלי לאן. עכשיו רמז עם כיוון וחץ
  chase_hint: async (h) => h.ev(async () => {
    const { M, T } = B, out = (B.rows = []); await B.clean(); await B.begin('m13', 0); await B.until({ step: 'm13.s1', phase: 'mini_flee' }); out.push(['במרדף', (M.active() || {}).phase === 'mini_flee', (M.active() || {}).phase]);
    let txt = ''; const ok = await B.waitFor(() => { const g = M.guide(); txt = (g.hint || g.where || '') + ' ' + document.querySelector('.tcui').textContent.match(/סע אחרי הרכב האפור[^F]{0,60}|$/)[0]; return /סע אחרי הרכב האפור/.test(txt); }, 150, 60);
    const q = M.guide().point; out.push(['עומדים: רמז על המסך', ok, txt.slice(0, 90)], ['והכיוון אל האפור', !!q && q.label === 'הרכב האפור']); return out;
  }),
  // החלטות 30.12: h2 נשארת באותו ערב ולא נכנסת לשבת · g3: ריבי מדברת מול המגרש הריק · הסירה של גדעון שחורה · נסים: לכל היותר 8 דגים
  eve_day: async (h) => h.ev(async () => {
    const { M, T } = B, out = (B.rows = []), C = T.api('core');
    for (const [name, day, tod, max] of [['יום שישי, 15:00', 6, 15, 17]]) { // הבית גדל פעם אחת בכל דף: הקשה מבין המקרים
      await B.clean(); await B.begin('h2', 1); B.P.teleport(3372, 807, 0); C.setTime(tod, day); await B.waitFor(() => (M.active() || {}).phase === 'film', 30); await B.waitFor(() => (M.active() || {}).stepId === 'h2.s3', 40, 6); const b = C.time(), at = (M.active() || {}).stepId;
      out.push([`h2: ${name} — אותו יום, רק קדימה`, at === 'h2.s3' && b.day === day && b.tod >= tod + 1.3 && b.tod <= max, `יום ${b.day} ${b.label} ${at}`]);
    } return out;
  }),
  nissim_ease: async (h) => h.ev(async () => {
    const F = B.T.api('fishing'), out = (B.rows = []); const a = F.licenceLeft('FISH-OFF'); F.easeLicence('FISH-OFF', 8); const b = F.licenceLeft('FISH-OFF'), s = F.save ? F.save() : null;
    out.push(['בלי הסיפור צריך 25', a.sum === 25, JSON.stringify(a)], ['נסים: 8 לכל היותר', b.sum === 8, JSON.stringify(b)], ['עדיין אי אפשר לקנות', F.licence('FISH-OFF') === 'none']); return out;
  }),
  // (r8-walk-b) m18: שני עמודי תאורה של הקניון עמדו באמצע המעבר בחניון. נוסעים ישר, מצד לצד, ומגיעים
  mall_lane: async (h) => h.ev(async () => {
    const { T, P, V, M } = B, out = (B.rows = []), U = [0.99828, -0.05863], N = [0.05863, 0.99828], at = (t, o) => [2192.6 + U[0] * t + N[0] * o, 1272.4 + U[1] * t + N[1] * o], C = T.api('city'), bad = new Set();
    for (const side of [-1, 1]) {
      await B.clean(); await B.begin('m18', 0); const [x, z] = at(side < 0 ? 30 : 120, 6.4), h0 = Math.atan2(-side * U[0], side * U[1]); if (!P.vehicle()) P.enter(B.car('minivan'), true); const id = P.vehicle(); V.teleport(id, { x, z, heading: h0 });
      for (const v of V.list()) if (v.id !== id && Math.hypot(v.x - 2267, v.z - 1274) < 90) V.despawn(v.id); T.step(20);
      for (let t = 26; t <= 124; t += 3) { const q = at(t, 6.4); for (const c of C.collidersNear(q[0], q[1], 3) || []) if (c.h > 0.4 && c.minX < q[0] + 2 && c.maxX > q[0] - 2 && c.minZ < q[1] + 2 && c.maxZ > q[1] - 2) bad.add(c.id); }
      T.input.hold('up'); let far = 0; for (let k = 0; k < 60 && far < 75; k++) { T.step(15); const v = V.get(id); if (!v) break; far = Math.hypot(v.x - x, v.z - z); if (k % 10 === 0) await B.wait(4); } T.input.release('up');
      out.push([`נוסעים ישר ${side < 0 ? 'ממערב למזרח' : 'ממזרח למערב'}`, far >= 75, Math.round(far) + ' מ\'']);
    }
    out.push(['ואין עמוד באמצע הנתיב', !bad.size, [...bad].join(',')]); return out;
  }),
};
if (argv.includes('--list')) { console.log(Object.keys(CASES).join('\n')); process.exit(0); }
const only = opt('only').split(',').filter(Boolean), [pa, pn] = (opt('part') || '1/1').split('/').map(Number), names = Object.keys(CASES).filter((k) => !only.length || only.includes(k)).filter((_, i) => i % pn === pa - 1);
let bad = 0, n = 0;
const h = await openB({ dist: opt('dist') || process.env.TC3D_DIST || path.join(ROOT, 'dist') });
const pristine = await h.ev(() => { const J = JSON.stringify, T = window.__TC3D; let d = null; T.step(20); JSON.stringify = (v, ...x) => { const r = J(v, ...x); if (v && v.systems && v.clock) d = r; return r; }; try { T.save('pristine'); } finally { JSON.stringify = J; } return d; });
for (const k of names) {
  // כל מקרה מתחיל מאותה שמירה נקייה: קודם רכב הרוס, סירה בלב ים או שלב שנשאר ממקרה אחד הפילו את הבא אחריו
  await h.ev(async (raw) => { const J = JSON.stringify, T = window.__TC3D; await B.clean(); const w = B.P.vehicle(); JSON.stringify = (v, ...a) => (v && v.systems && v.clock ? raw : J(v, ...a)); try { T.save('pristine'); } finally { JSON.stringify = J; } T.load('pristine'); T.step(20); const p = B.P.vehicle(); if (w && w !== p) B.V.despawn(w); T.step(10); }, pristine);
  let rows; const e0 = h.errors.length;
  try { rows = await CASES[k](h); } catch (e) { rows = [...(await h.ev(() => B.rows || []).catch(() => [])), ['חריגה', false, e.message.slice(0, 300)]]; }
  const errs = h.errors.slice(e0).filter((x) => !/Failed to load resource/.test(x)); if (errs.length) rows.push(['בלי שגיאות', false, errs[0]]);
  for (const [name, ok, info] of rows) { n++; if (!ok) bad++; console.log(`${ok ? '✓' : '✗'} ${k}: ${name}${info ? ' — ' + info : ''}`); }
}
await h.close();
console.log(`\n${n - bad}/${n} עברו`);
process.exit(bad ? 1 : 0);
