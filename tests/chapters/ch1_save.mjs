#!/usr/bin/env node
// פרק 1 (r7-ch1) — שמירה, טעינה, רצף, שעות ומזג אוויר. כמו שחקן: G ליד הסמן, שיחות שמתנגנות עד הסוף, איסוף, גרירה;
// הקיצורים של __TC3D רק כדי להגיע למקום (טלפורט ברכב). ✓/✗ בעברית, קוד יציאה 1 כשיש ✗.
// node tests/chapters/ch1_save.mjs [--parts=seq,inplace,fresh,time,real] [--inplace=m01_s3,d_m03] [--fresh=m01_s3,m04_tow]
//   seq     — הפרק כולו ברצף בדף אחד (m01→m05): נקודות שמירה באמצע כל משימה ובזמן ההמתנה בין משימות, ובסוף כל משימה —
//             מה נשאר (רכבים, דמויות, סמנים, GPS, טלפון, משטרה, שליטה)
//   inplace — טעינה במקום (כמו "טען" בטלפון / במסך הפתיחה) של כל נקודה, מהסוף אחורה: המצב, החידוש (G), אין כפילויות,
//             והמשימה הבאה נפתחת
//   fresh   — דף חדש לכל נקודה (כמו "המשך" אחרי שסוגרים את הדפדפן): הגוש השמור נטען לדף נקי
//   time    — כל משימה בבוקר / ערב / לילה, בגשם ובפקקים (צפיפות 2): השעון, הסמנים, ה-GPS — צילום לכל מצב
//   real    — משחק רגיל (localStorage אמיתי, בלי __TC3D): "המשך" ממסך הפתיחה, סיום משימה → השמירה האוטומטית, ו"המשך"
//             שוב בהקשר דפדפן חדש
// TC3D_DIST — הבנייה (ברירת מחדל dist) · CH1_OUT — הצילומים (ברירת מחדל ‎/tmp/ch1/c)
import fs from 'node:fs';
import path from 'node:path';
import { launch, results, LIB, OUT, DIST } from './ch1_save_lib.mjs';

const argv = process.argv.slice(2);
const opt = (k, d) => { const a = argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const PARTS = new Set(opt('parts', 'seq,inplace,fresh,time,real').split(','));
const R = results();
const { ok, note } = R;
const t00 = Date.now();
const el = () => `${((Date.now() - t00) / 60000).toFixed(1)} דק'`;
console.log(`פרק 1 — שמירה/טעינה/רצף · ${DIST} · ${[...PARTS].join(',')}`);

const L = await launch({ w: 640, h: 360 });
const ev = (fn, arg) => L.page.evaluate(fn, arg);
async function testPage() {
  if (!L.page) await L.newPage();
  const s = await L.goto('?test&rstill&keys');
  await L.page.evaluate(LIB);
  await ev(() => window.__TC3D.step(5));
  return s;
}
const shot = (name) => L.page.screenshot({ path: path.join(OUT, name + '.png') });
const near = (a, b, d) => Math.abs(a - b) <= d;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const fmt = (o) => JSON.stringify(o);
const hm = (t) => { const h = Math.floor(t); const m = Math.round((t - h) * 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };

// ===== נקודות השמירה =====
// name → {id (המשימה שבאמצע / הבאה), kind: 'mid'|'delay'|'pre'|'end', snap, blob, idx, delay?}
const PTS = new Map();
async function point(name, id, kind, extra = {}) {
  const r = await ev(({ name }) => { const L = window.__ch1; L.T.save(name); return { snap: L.S(), blob: L.blob(name) }; }, { name });
  PTS.set(name, { name, id, kind, snap: r.snap, blob: r.blob, idx: r.snap.act ? r.snap.act.i : null, ...extra });
  note(`נקודה ${name}: ${r.snap.act ? `${r.snap.act.id} שלב ${r.snap.act.i}${r.snap.act.phase ? ' (' + r.snap.act.phase + ')' : ''}` : 'בלי משימה'} · ${hm(r.snap.tod)} · ₪${r.snap.money} · ${r.snap.pl.type || 'ברגל'} · ${r.blob ? r.blob.length + ' בתים' : 'אין גוש!'}`);
  return r.snap;
}

// מה נשאר אחרי סיום משימה (רצף): בלי משימה, בלי סמן מטרה / GPS, בלי שיחה תקועה, שליטה, משטרה לפי ההדרכה
async function afterMission(id, policeOn) {
  let s = await ev(() => { const L = window.__ch1; L.waitIdle(90); L.T.step(60); return L.S(); });
  // כרטיס השיחה נסגר לפי שעון אמיתי (setTimeout בממשק) — בצעדים מהירים הוא עוד פתוח; מחכים כמה שניות אמיתיות
  if (s.call) { await L.page.waitForTimeout(6000); s = await ev(() => { window.__ch1.T.step(2); return window.__ch1.S(); }); }
  ok(`${id} הסתיימה: אין משימה פעילה`, !s.act, s.act ? fmt(s.act) : '');
  ok(`${id}: אין סמן מטרה / פריטים ואין GPS`, !s.marks.some((m) => m.startsWith('mission:')) && !s.gps, `סמנים ${fmt(s.marks)} · GPS ${fmt(s.gps)}`);
  ok(`${id}: אין שיחה פנים אל פנים פתוחה, השליטה אצל השחקן`, !s.conv && s.ctl, `שיחה ${s.conv} · שליטה ${s.ctl}`);
  ok(`${id}: אין שיחת טלפון / חלון פתוח`, !s.call && !s.uiOpen, `call ${fmt(s.call)} · open ${s.uiOpen}`);
  ok(`${id}: המשטרה ${policeOn ? 'פעילה' : 'כבויה (הדרכה)'}`, s.police.en === policeOn, fmt(s.police));
  ok(`${id}: אין "נסה שוב" תלוי ואין שגיאות במערכות`, !s.retry && !s.errs, `${s.retry || ''} ${s.errs ? fmt(s.errs) : ''}`);
  note(`${id} — רכבים "שלנו": ${s.own.map((o) => `${o.id}:${o.type}:${o.driver}`).join(' ')} · דמויות: ${s.npcs.join(',') || '—'} · ${hm(s.tod)} · ₪${s.money}`);
  return s;
}

// ההמתנה בין משימות: עד שעברו sec שניות מאז שהמשימה "מוכנה" (readyIn בשמירה) — נקודת השמירה באמצע ההמתנה
async function halfDelay(id, sec) {
  return ev(({ id, sec }) => { const L = window.__ch1; for (let k = 0; k < 120; k++) { L.T.save('__tmp'); const r = JSON.parse(L.blob('__tmp')).systems.missions.readyIn[id]; if (r != null && r >= sec) return r; L.T.step(30); } return null; }, { id, sec });
}

// ===== seq: הפרק ברצף =====
async function seq() {
  console.log(`\n=== רצף: הפרק בדף אחד (${el()}) ===`);
  await testPage();
  // כמו משחק חדש: 07:00, ברגל ליד הטרמינל
  await ev(() => { const L = window.__ch1; L.T.setTime(7); L.A('player').exit(); L.T.step(60); });
  // m01
  ok('m01 מתחילה ב-G ליד הטרמינל', await ev(() => window.__ch1.startNext('m01')));
  let r = await ev(() => window.__ch1.runMission('m01', (a) => a.index === 2 && !a.need));
  ok('m01: הגעה לטנדר ושיחה עם זאב → שלב 3 בטנדר', r.at, fmt(r));
  await ev(() => { const L = window.__ch1; const g = L.A('world').poi('garage_turbo'); const p = L.A('player').position(); const n = L.roadNear((p.x + g.x) / 2, (p.z + g.z) / 2, 300); L.drive(n.x, n.z, n.heading); L.T.step(120); });
  await point('m01_s3', 'm01', 'mid');
  r = await ev(() => window.__ch1.runMission('m01'));
  ok('m01 הושלמה', r.done, fmt(r));
  const a1 = await afterMission('m01', false);
  ok('m01: m02 זמינה מיד (בלי המתנה), סמן במוסך', a1.avail.includes('m02') && a1.marks.includes('m:m02'), fmt(a1.avail));
  await point('pre_m02', 'm02', 'pre');
  // m02
  ok('m02 מתחילה ב-G במוסך', await ev(() => window.__ch1.startNext('m02')));
  await ev(() => window.__ch1.T.step(60));
  await point('m02_intro', 'm02', 'mid');
  r = await ev(() => window.__ch1.runMission('m02', (a) => a.index === 1));
  ok('m02: תדלוק → שלב 2 (חזרה למוסך)', r.at, fmt(r));
  await ev(() => { const L = window.__ch1; const g = L.A('world').poi('garage_turbo'); const p = L.A('player').position(); const n = L.roadNear((p.x + g.x) / 2, (p.z + g.z) / 2, 300); L.drive(n.x, n.z, n.heading); L.T.step(120); });
  await point('m02_s2', 'm02', 'mid');
  r = await ev(() => window.__ch1.runMission('m02', (a) => a.index === 2));
  await ev(() => window.__ch1.T.step(120));
  await point('m02_s3', 'm02', 'mid');
  r = await ev(() => window.__ch1.runMission('m02'));
  ok('m02 הושלמה', r.done, fmt(r));
  const a2 = await afterMission('m02', false);
  ok('m02: נפתחו phone_app ו-garage_save, הדגל team_named', a2.unl.includes('phone_app') && a2.unl.includes('garage_save') && a2.flags.team_named === true, fmt(a2.unl));
  // ההמתנה ל-m03 (20 שנ')
  await halfDelay('m03', 10);
  await point('d_m03', 'm03', 'delay', { delay: 20 });
  r = await ev(() => window.__ch1.waitAvail('m03', 60));
  { const rin = JSON.parse(PTS.get('d_m03').blob).systems.missions.readyIn.m03 || 0; const want = 20 - rin;
    ok(`m03 מגיעה אחרי שאר ההמתנה (20 שנ' בסך הכול, עברו ${rin} בנקודה)`, r.ok && near(r.sec, want, 1.5), `${r.sec} שנ' (צפוי ${want.toFixed(1)})`); }
  await point('pre_m03', 'm03', 'pre');
  // m03
  ok('m03 מתחילה ב-G (הודעה)', await ev(() => window.__ch1.startNext('m03')));
  r = await ev(() => window.__ch1.runMission('m03', (a) => a.phase === 'drop'));
  await ev(() => window.__ch1.T.step(300));
  await point('m03_cargo', 'm03', 'mid');
  r = await ev(() => window.__ch1.runMission('m03'));
  ok('m03 הושלמה', r.done, fmt(r));
  await afterMission('m03', true);
  await halfDelay('m04', 15);
  await point('d_m04', 'm04', 'delay', { delay: 30 });
  r = await ev(() => window.__ch1.waitAvail('m04', 60));
  { const rin = JSON.parse(PTS.get('d_m04').blob).systems.missions.readyIn.m04 || 0; const want = 30 - rin;
    ok(`m04 מגיעה אחרי שאר ההמתנה (30 שנ' בסך הכול, עברו ${rin} בנקודה)`, r.ok && near(r.sec, want, 1.5), `${r.sec} שנ' (צפוי ${want.toFixed(1)})`); }
  await point('pre_m04', 'm04', 'pre');
  // m04
  ok('m04 מתחילה ב-G (שיחה)', await ev(() => window.__ch1.startNext('m04')));
  r = await ev(() => window.__ch1.runMission('m04', (a) => a.index === 2 && a.phase === 'drop'));
  ok('m04: הגרר, הנסיעה לטבעתי וחיבור הניידת', r.at, fmt(r));
  await ev(() => { const L = window.__ch1; const g = L.A('world').poi('garage_turbo'); const p = L.A('player').position(); const n = L.roadNear((p.x * 2 + g.x) / 3, (p.z * 2 + g.z) / 3, 300); L.drive(n.x, n.z, n.heading); L.T.step(120); });
  await point('m04_tow', 'm04', 'mid');
  r = await ev(() => window.__ch1.runMission('m04'));
  ok('m04 הושלמה', r.done, fmt(r));
  const a4 = await afterMission('m04', true);
  const g4 = await ev(() => { const L = window.__ch1; const g = L.A('world').poi('garage_turbo'); return L.A('vehicles').list().filter((o) => o.driver === 'none' && Math.hypot(o.x - g.x, o.z - g.z) < 80).map((o) => o.type); });
  ok('m04: הניידת הנגררת סולקה מהמוסך (לא נשארה מחוברת / תקועה)', !g4.includes('sedan') && !g4.includes('van'), fmt(g4));
  ok('m04: נפתחו jobs:tow ו-vehicle:tow_truck', a4.unl.includes('jobs:tow') && a4.unl.includes('vehicle:tow_truck'), fmt(a4.unl));
  // ההמתנה ל-m05 (60 שנ')
  await halfDelay('m05', 30);
  await point('d_m05', 'm05', 'delay', { delay: 60 });
  r = await ev(() => window.__ch1.waitAvail('m05', 90));
  { const rin = JSON.parse(PTS.get('d_m05').blob).systems.missions.readyIn.m05 || 0; const want = 60 - rin;
    ok(`m05 מגיעה אחרי שאר ההמתנה (60 שנ' בסך הכול, עברו ${rin} בנקודה)`, r.ok && near(r.sec, want, 1.5), `${r.sec} שנ' (צפוי ${want.toFixed(1)})`); }
  await point('pre_m05', 'm05', 'pre');
  ok('m05 מתחילה ב-G (רדיו)', await ev(() => window.__ch1.startNext('m05')));
  r = await ev(() => window.__ch1.runMission('m05', (a) => a.index === 3 && a.phase === 'drop'));
  ok('m05: שלוש העבודות עד הנוסע ברכב', r.at, fmt(r));
  await ev(() => window.__ch1.T.step(240));
  await point('m05_pass', 'm05', 'mid');
  r = await ev(() => window.__ch1.runMission('m05'));
  ok('m05 הושלמה', r.done, fmt(r));
  const a5 = await afterMission('m05', true);
  ok('סוף הפרק: chapter_done=1, ‏jobs:delivery+taxi, ‏₪1,800', a5.flags.chapter_done === 1 && a5.unl.includes('jobs:delivery') && a5.unl.includes('jobs:taxi') && a5.money === 1800, `${fmt(a5.flags)} · ${fmt(a5.unl)} · ₪${a5.money}`);
  ok('סוף הפרק: חמש המשימות ב-done', ['m01', 'm02', 'm03', 'm04', 'm05'].every((x) => a5.done.includes(x)), fmt(a5.done));
  const types = a5.own.map((o) => o.type);
  ok('סוף הפרק: אין כפילויות של רכבי המשימה (טנדר אחד, גרר אחד, בלי ניידת)', types.filter((t) => t === 'pickup_old').length <= 1 && types.filter((t) => t === 'tow').length <= 1 && !types.includes('sedan'), fmt(types));
  await point('end', null, 'end');
  fs.writeFileSync(path.join(OUT, 'ch1_points.json'), JSON.stringify([...PTS.values()], null, 1));
}

// ===== בדיקת מצב אחרי טעינה (משותף ל-inplace ול-fresh) =====
async function checkLoaded(tag, P, { resume = true, finish = false } = {}) {
  const sp = P.snap;
  let s = await ev(() => { const L = window.__ch1; L.T.step(30); return L.S(); });
  if (s.call) { await L.page.waitForTimeout(6000); s = await ev(() => { window.__ch1.T.step(2); return window.__ch1.S(); }); } // כרטיס השיחה נסגר לפי שעון אמיתי
  const t = `${tag} ${P.name}`;
  const bl = JSON.parse(P.blob);
  ok(`${t}: done/דגלים/כסף כמו בשמירה`, same(s.done, sp.done) && same(s.flags, sp.flags) && s.money === sp.money, `done ${fmt(s.done)} דגלים ${fmt(s.flags)} ₪${s.money} (נשמר: ${fmt(sp.done)} ${fmt(sp.flags)} ₪${sp.money})`);
  ok(`${t}: הפתיחות (unlock) כמו בשמירה`, same(s.unl, sp.unl), `עכשיו ${fmt(s.unl)} · נשמר ${fmt(sp.unl)}`);
  ok(`${t}: השעה והיום`, near(s.tod, sp.tod, 0.06) && s.day === sp.day, `${s.tod} יום ${s.day} (נשמר ${sp.tod} יום ${sp.day})`);
  ok(`${t}: המקום על הכביש`, near(s.pl.x, sp.pl.x, 5) && near(s.pl.z, sp.pl.z, 5) && s.pl.mode === sp.pl.mode, `${s.pl.mode} ${s.pl.x},${s.pl.z} (נשמר ${sp.pl.mode} ${sp.pl.x},${sp.pl.z})`);
  ok(`${t}: סוג הרכב והנזק`, s.pl.type === sp.pl.type && near(s.pl.dmg || 0, sp.pl.dmg || 0, 1), `${s.pl.type} ${s.pl.dmg}% (נשמר ${sp.pl.type} ${sp.pl.dmg}%)`);
  ok(`${t}: מזג האוויר, הצפיפות והמשטרה`, s.wx === sp.wx && s.dens === sp.dens && s.police.en === sp.police.en, `${s.wx}/${s.dens}/${s.police.en} (נשמר ${sp.wx}/${sp.dens}/${sp.police.en})`);
  ok(`${t}: אין משימה פעילה ואין סמני מטרה/GPS ישנים`, !s.act && !s.marks.some((m) => m.startsWith('mission:')) && !s.gps, `${fmt(s.act)} ${fmt(s.marks)} ${fmt(s.gps)}`);
  ok(`${t}: אין שיחה פנים אל פנים / טלפון תלויים, השליטה אצל השחקן`, !s.conv && !s.call && s.ctl, `שיחה ${s.conv} · טלפון ${fmt(s.call)} · שליטה ${s.ctl}`);
  ok(`${t}: אין שגיאות במערכות`, !s.errs, fmt(s.errs));
  const out = { s };
  if (P.kind === 'mid') {
    ok(`${t}: ${P.id} זמינה לחידוש (נקודת ביקורת ${P.idx})`, s.avail.includes(P.id) && bl.systems.missions.resume[P.id] === P.idx, `זמינות ${fmt(s.avail)} · resume ${fmt(bl.systems.missions.resume)}`);
    const mk = s.marks.find((m) => m === 'm:' + P.id);
    const st = await ev((id) => { const a = window.__ch1.A('missions').available().find((x) => x.id === id); const p = window.__ch1.A('player').position(); return a && a.x != null ? Math.round(Math.hypot(a.x - p.x, a.z - p.z)) : null; }, P.id);
    if (st != null) note(`${t}: כדי לחדש — לנסוע לסמן ההתחלה של ${P.id}, ${st} מ' מהשחקן${mk ? '' : ' (אין סמן!)'}`);
    ok(`${t}: יש דרך לחדש — סמן במפה או "G — לענות" בלי לנסוע`, st == null || !!mk, st == null ? 'שיחה/הודעה' : `סמן ${mk}`);
    if (resume) {
      const rs = await ev((id) => { const L = window.__ch1; const g = L.startNext(id); L.T.step(30); if (L.act() && L.act().need) L.meetNeed(); L.T.step(60); return { g, s: L.S() }; }, P.id);
      const a = rs.s.act;
      // m02 משלב 1 (חזרה למוסך): הסמן במוסך = המטרה של השלב, אז השלב נגמר מיד בחידוש — שלב 2 תקין
      ok(`${t}: G מחדש את ${P.id} משלב ${P.idx}`, rs.g && a && a.id === P.id && (a.i === P.idx || (P.id === 'm02' && P.idx === 1 && a.i === 2)), fmt(a));
      ok(`${t}: אחרי החידוש — מטרה, סמן ו-GPS`, !!(a && (a.tg || a.type === 'talk')) && (a.type === 'talk' || (rs.s.marks.includes('mission:target') && !!rs.s.gps)), `מטרה ${fmt(a && a.tg)} · ${fmt(rs.s.marks)} · GPS ${fmt(rs.s.gps)}`);
      const cnt = await ev(() => { const L = window.__ch1; const p = L.A('player').position(); const c = {}; for (const o of L.A('vehicles').list()) if (o.driver === 'none' || o.driver === 'player') { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < 600) c[o.type] = (c[o.type] || 0) + 1; } return c; });
      ok(`${t}: אין כפילויות ליד השחקן (טנדר/גרר/ניידת אחד לכל היותר)`, (cnt.pickup || 0) <= 1 && (cnt.tow || 0) <= 1 && (cnt.sedan || 0) <= 1, fmt(cnt));
      out.resumed = rs.s;
      if (finish) {
        const rr = await ev((id) => window.__ch1.runMission(id), P.id);
        ok(`${t}: ${P.id} מסתיימת אחרי החידוש`, rr.done, fmt(rr));
        const nxt = { m01: 'm02', m02: 'm03', m03: 'm04', m04: 'm05' }[P.id];
        if (nxt) { const w = await ev((id) => window.__ch1.waitAvail(id, 90), nxt); ok(`${t}: המשימה הבאה (${nxt}) נפתחת`, w.ok, `${w.sec} שנ'`); }
      }
    }
  } else if (P.kind === 'delay') {
    const elapsed = bl.systems.missions.readyIn[P.id];
    ok(`${t}: ${P.id} עוד לא זמינה מיד אחרי הטעינה`, !s.avail.includes(P.id), fmt(s.avail));
    const w = await ev((id) => window.__ch1.waitAvail(id, 90), P.id);
    const want = Math.max(0, P.delay - (elapsed || 0));
    ok(`${t}: ${P.id} מגיעה אחרי שאר ההמתנה (~${want.toFixed(0)} שנ')`, w.ok && near(w.sec, want, 2), `${w.sec} שנ' (readyIn ${elapsed})`);
    if (resume) { const g = await ev((id) => { const L = window.__ch1; const g = L.startNext(id); L.T.step(30); return { g, a: L.S().act }; }, P.id); ok(`${t}: ${P.id} מתחילה ב-G`, g.g && g.a && g.a.id === P.id, fmt(g.a)); }
  } else if (P.kind === 'pre') {
    ok(`${t}: ${P.id} זמינה`, s.avail.includes(P.id), fmt(s.avail));
  } else if (P.kind === 'end') {
    ok(`${t}: סוף הפרק — chapter_done`, s.flags.chapter_done === 1, fmt(s.flags));
  }
  return out;
}

// ===== inplace: טעינה במקום, מהסוף אחורה =====
async function inplace() {
  console.log(`\n=== טעינה במקום (כמו "טען" בטלפון) (${el()}) ===`);
  if (!PTS.size) throw new Error('צריך את seq קודם');
  // מהמצב שבסוף הפרק: כל נקודה — טעינה, בדיקה, חידוש. אחרי כל אחת — שוב לסוף (טעינה ל-end), כך שכל טעינה היא "ישנה" יחסית למצב
  const order = opt('inplace', 'm01_s3,m02_intro,m02_s2,m02_s3,d_m03,m03_cargo,d_m04,m04_tow,d_m05,m05_pass').split(',');
  const finishSet = new Set(['m01_s3', 'm02_s2', 'm03_cargo', 'm04_tow', 'm05_pass']);
  for (const n of order) {
    const P = PTS.get(n); if (!P) continue;
    await ev(() => { window.__ch1.T.load('end'); window.__ch1.T.step(30); });
    const okLoad = await ev((n) => window.__ch1.T.load(n), n);
    ok(`במקום ${n}: load() הצליח`, okLoad);
    const res = await checkLoaded('במקום', P, { finish: finishSet.has(n) });
    // טעינה בזמן שיחה: אחרי החידוש של m02_intro זאב מדבר (npc.converse), ושל m02_s3 — שיחת טלפון עם ריבי
    if ((n === 'm02_intro' || n === 'm02_s3') && res.resumed) {
      const busy = res.resumed.conv || res.resumed.call;
      const s = await ev(() => { const L = window.__ch1; L.T.load('pre_m03'); L.T.step(30); const a = L.S(); L.T.step(300); const b = L.S(); return { a, b }; });
      await L.page.waitForTimeout(6000); // כרטיס הטלפון נסגר לפי שעון אמיתי
      s.c = await ev(() => { window.__ch1.T.step(2); return window.__ch1.S(); });
      ok(`במקום ${n}: טעינה באמצע ${n === 'm02_intro' ? 'שיחה עם זאב' : 'שיחת טלפון'} — השיחה נסגרת, השליטה חוזרת`, !s.a.conv && s.a.ctl && !s.b.conv && s.b.ctl && !s.c.call, `לפני הטעינה: ${busy ? 'בשיחה ' + fmt(res.resumed.conv || res.resumed.call) : 'לא בשיחה'} · מיד אחרי: שיחה ${s.a.conv} · שליטה ${s.a.ctl} · אחרי 5 שנ' משחק: ${s.b.conv}/${s.b.ctl} · דמויות ${fmt(s.b.npcs)} · אחרי 6 שנ' אמיתיות: טלפון ${fmt(s.c.call)}`);
    }
  }
  // שמירה ישנה (לפני m02) אחרי שסיימתי את הפרק — המצב חוזר נכון?
  await ev(() => { window.__ch1.T.load('end'); window.__ch1.T.step(30); window.__ch1.T.load('pre_m02'); });
  await checkLoaded('ישנה', PTS.get('pre_m02'), { resume: false });
  const s = await ev(() => window.__ch1.S());
  ok('ישנה (לפני m02, אחרי סוף הפרק): אין טלפון/עבודות פתוחים מהעתיד', !s.unl.some((u) => u === 'phone_app' || u.startsWith('jobs:')), fmt(s.unl));
}

// ===== fresh: דף חדש לכל נקודה =====
async function fresh() {
  console.log(`\n=== דף חדש לכל נקודה (כמו "המשך" אחרי סגירת הדפדפן) (${el()}) ===`);
  const pts = fs.existsSync(path.join(OUT, 'ch1_points.json')) && !PTS.size ? JSON.parse(fs.readFileSync(path.join(OUT, 'ch1_points.json'), 'utf8')) : [...PTS.values()];
  for (const p of pts) if (!PTS.has(p.name)) PTS.set(p.name, p);
  const want = opt('fresh', 'm01_s3,m02_s3,d_m03,m03_cargo,m04_tow,d_m05,m05_pass,end').split(',');
  for (const n of want) {
    const P = PTS.get(n); if (!P || !P.blob) continue;
    await testPage();
    const okLoad = await ev((raw) => window.__ch1.inject(raw), P.blob);
    ok(`חדש ${n}: הגוש נטען`, okLoad);
    await checkLoaded('חדש', P, { finish: n === 'm04_tow' || n === 'm03_cargo' });
    if (n === 'm04_tow') await shot('fresh_m04_tow');
  }
}

// ===== time: שעות, גשם, פקקים =====
async function time() {
  console.log(`\n=== שעות / מזג אוויר / פקקים (${el()}) ===`);
  if (!PTS.size && fs.existsSync(path.join(OUT, 'ch1_points.json'))) for (const p of JSON.parse(fs.readFileSync(path.join(OUT, 'ch1_points.json'), 'utf8'))) PTS.set(p.name, p);
  await testPage();
  const pre = { m01: null, m02: 'pre_m02', m03: 'pre_m03', m04: 'pre_m04', m05: 'pre_m05' };
  const CASES = [['morning', 9.2, 'clear', 1], ['evening', 18.7, 'clear', 1], ['night', 22.5, 'clear', 1], ['night_rain_jam', 23.2, 'rain', 2]];
  for (const id of ['m01', 'm02', 'm03', 'm04', 'm05']) {
    for (const [nm, h, wx, dens] of CASES) {
      const r = await ev(({ id, raw, h, wx, dens }) => {
        const L = window.__ch1; const T = L.T;
        if (raw) L.inject(raw); else { T.load('__boot') || T.save('__boot'); }
        if (id === 'm01') { const p = L.A('player'); if (p.vehicle()) { p.exit(); T.step(50); } const t = L.A('world').poi('airport_terminal'); p.teleport(t.x - 30, t.z, 0); T.step(5); }
        T.setTime(h); L.A('render').setWeather(wx, 0); L.A('traffic').setDensity(dens); T.step(30);
        const d0 = T.state().day, h0 = T.state().tod;
        const g = L.startNext(id);
        T.step(10);
        const h1 = T.state().tod, d1 = T.state().day;
        // עד המטרה הראשונה שיש לה מקום על המפה
        for (let k = 0; k < 8; k++) { const a = L.act(); if (!a || (a.target && !a.need && !a.intro && a.type !== 'talk')) break; L.advance(); }
        if (L.act() && L.act().need) L.meetNeed();
        T.step(60);
        const h2 = T.state().tod;
        T.step(600);
        const h3 = T.state().tod;
        const s = L.S();
        return { g, h0, d0, h1, d1, h2, h3, act: s.act, marks: s.marks, gps: s.gps, obj: s.obj, wx: s.wx, wet: s.wet, dens: s.dens, traffic: T.state().traffic ? T.state().traffic.count : null, night: L.A('render').isNight() };
      }, { id, raw: pre[id] ? PTS.get(pre[id]).blob : null, h, wx, dens });
      const tag = `${id} ${nm} (${h}:00${wx !== 'clear' ? ', ' + wx : ''}${dens !== 1 ? ', צפיפות ' + dens : ''})`;
      const def = { m01: 'morning', m05: 'morning' }[id];
      const jumped = Math.abs(r.h1 - r.h0) > 0.2;
      if (def) {
        const morning = h >= 6.5 && h < 11;
        ok(`${tag}: start.time=morning — ${morning ? 'בלי קפיצה' : 'קפיצה לבוקר'}`, morning ? !jumped : near(r.h1, 8.5, 0.1), `${r.h0.toFixed(2)} יום ${r.d0} → ${r.h1.toFixed(2)} יום ${r.d1}`);
        if (!morning) ok(`${tag}: הקפיצה לבוקר קדימה בזמן (למחרת), לא אחורה באותו יום`, r.d1 > r.d0 || r.h1 > r.h0, `${r.h0.toFixed(2)} יום ${r.d0} → ${r.h1.toFixed(2)} יום ${r.d1}`);
      } else ok(`${tag}: השעה לא קופצת`, !jumped, `${r.h0.toFixed(2)} → ${r.h1.toFixed(2)}`);
      ok(`${tag}: השעון ממשיך (10 שנ' משחק ≈ 10 דקות)`, near(r.h3 - r.h2, 10 / 60, 0.03), `${(r.h3 - r.h2).toFixed(3)} שע'`);
      ok(`${tag}: משימה, מטרה, סמן ו-GPS`, r.g && r.act && r.act.tg && r.marks.includes('mission:target') && !!r.gps, `${fmt(r.act && [r.act.id, r.act.step, r.act.need])} ${fmt(r.marks)} GPS ${fmt(r.gps)} · "${r.obj}"`);
      if (dens !== 1 || wx !== 'clear') note(`${tag}: מזג אוויר ${r.wx} רטיבות ${r.wet} · צפיפות ${r.dens} · ${r.traffic} רכבי תנועה · לילה ${r.night}`);
      await shot(`time_${id}_${nm}`);
      // וגם מבט מלמעלה על המטרה (הסמן בלילה/בגשם): המצלמה של המשחק — צילום אחד כפי שהוא
    }
  }
}

// ===== real: משחק רגיל, localStorage אמיתי =====
async function real() {
  console.log(`\n=== משחק רגיל — localStorage אמיתי (${el()}) ===`);
  if (!PTS.size && fs.existsSync(path.join(OUT, 'ch1_points.json'))) for (const p of JSON.parse(fs.readFileSync(path.join(OUT, 'ch1_points.json'), 'utf8'))) PTS.set(p.name, p);
  const P = PTS.get('m02_s3');
  if (!P) { ok('real: חסרה הנקודה m02_s3 (צריך seq)', false); return; }
  const now = Date.now();
  const store = {
    'tc3d.save.auto': P.blob, 'tc3d.save.slot1': P.blob,
    'tc3d.opening.slots': JSON.stringify({ active: 'slot1', slot1: { chapter: 1, chapterTitle: 'צוות טורבו', place: 'המוסך של טורבו', playSec: 900, at: now } }),
  };
  await L.newPage(store);
  const ls = await L.goto('');
  await L.page.waitForTimeout(2500);
  await shot('real_title');
  const titleTxt = await ev(() => (document.getElementById('hud').innerText || '').replace(/\s+/g, ' ').slice(0, 400));
  ok('רגיל: מסך הפתיחה עם "המשך" ושם השמירה', /המשך/.test(titleTxt), titleTxt.slice(0, 160));
  await L.page.locator('button:visible', { hasText: 'המשך' }).first().click({ timeout: 20000 });
  await L.page.waitForTimeout(4000);
  await shot('real_continue');
  const lsGet = (k) => ev((k) => localStorage.getItem(k), k);
  // השמירה מהתפריט (Esc → "שמירה") — מה המשחק שומר אחרי "המשך"
  async function pauseSave() {
    await L.page.keyboard.press('Escape'); await L.page.waitForTimeout(1200);
    await L.page.locator('button:visible', { hasText: 'שמירה' }).first().click({ timeout: 20000 });
    await L.page.waitForTimeout(800);
    await L.page.keyboard.press('Escape'); await L.page.waitForTimeout(1000);
    const raw = await lsGet('tc3d.save.auto');
    return raw ? JSON.parse(raw) : null;
  }
  const b1 = await pauseSave();
  const sv = JSON.parse(P.blob).systems;
  ok('רגיל, אחרי "המשך": done/כסף/דגלים כמו בשמירה', b1 && same(b1.systems.missions.done, sv.missions.done) && b1.systems.economy.money === sv.economy.money && same(b1.systems.missions.flags, sv.missions.flags), b1 ? `${fmt(b1.systems.missions.done)} ₪${b1.systems.economy.money}` : 'אין שמירה');
  ok('רגיל, אחרי "המשך": הרכב שנשמר (סוג) חזר', b1 && b1.systems.player.vtype === sv.player.vtype, b1 ? `עכשיו ${b1.systems.player.vtype} · נשמר ${sv.player.vtype}` : '');
  ok('רגיל, אחרי "המשך": המקום', b1 && near(b1.systems.player.x, sv.player.x, 6) && near(b1.systems.player.z, sv.player.z, 6), b1 ? `${b1.systems.player.x.toFixed(0)},${b1.systems.player.z.toFixed(0)}` : '');
  ok('רגיל, אחרי "המשך": m02 ממתינה לחידוש משלב 3', b1 && b1.systems.missions.resume.m02 === 2, b1 ? fmt(b1.systems.missions.resume) : '');
  // G — חידוש m02 (שיחת ריבי) עד הסוף → השמירה האוטומטית של סוף המשימה
  const before = await lsGet('tc3d.save.auto');
  await L.page.keyboard.press('KeyG');
  let auto = null; let waited = 0;
  for (; waited < 150; waited += 3) {
    await L.page.waitForTimeout(3000);
    const raw = await lsGet('tc3d.save.auto');
    if (raw && raw !== before) { const b = JSON.parse(raw); if (b.systems.missions.done.includes('m02')) { auto = b; break; } }
    if (waited % 15 === 0) await L.page.keyboard.press('KeyF'); // דילוג על שורה, כמו שחקן חסר סבלנות
  }
  await shot('real_m02_done');
  ok('רגיל: סוף m02 → שמירה אוטומטית עם m02 ב-done', !!auto, `אחרי ~${waited} שנ'`);
  if (auto) {
    ok('רגיל: השמירה האוטומטית — phone_app/garage_save/team_named', auto.systems.economy.unlocked.includes('phone_app') && auto.systems.economy.unlocked.includes('garage_save') && auto.systems.missions.flags.team_named === true, fmt(auto.systems.economy.unlocked));
    const s1 = await lsGet('tc3d.save.slot1');
    ok('רגיל: השמירה האוטומטית הועתקה גם למשבצת הפעילה (slot1)', s1 && JSON.parse(s1).systems.missions.done.includes('m02'));
  }
  // דפדפן חדש (הקשר חדש) עם מה שנשמר — "המשך" → m03 בדרך
  const all = await ev(() => Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('tc3d.')).map((k) => [k, localStorage.getItem(k)])));
  await L.newPage(all);
  await L.goto('');
  await L.page.waitForTimeout(2500);
  await L.page.locator('button:visible', { hasText: 'המשך' }).first().click({ timeout: 20000 });
  await L.page.waitForTimeout(4000);
  const b2 = await pauseSave();
  ok('רגיל, הקשר חדש: m02 ב-done ו-m03 בהמתנה (readyIn)', b2 && b2.systems.missions.done.includes('m02') && b2.systems.missions.readyIn.m03 != null, b2 ? fmt(b2.systems.missions.readyIn) : '');
  // עד 80 שנ' אמיתיות — ההודעה של ריבי ("משימה ראשונה"; 20 שנ' משחק — במחשב איטי המשחק רץ לאט מהשעון)
  let hud = '';
  for (let k = 0; k < 20 && !/משימה ראשונה/.test(hud); k++) { await L.page.waitForTimeout(4000); hud = await ev(() => (document.getElementById('hud').innerText || '').replace(/\s+/g, ' ')); }
  await shot('real_m03_msg');
  ok('רגיל, הקשר חדש: ההודעה על m03 מגיעה', /משימה ראשונה/.test(hud), hud.slice(0, 200));
  // שמירה מהטלפון ("שמור כאן" במשבצת 1) — האם מסך הפתיחה רואה אותה? (משבצות הטלפון: save1..3, של הפתיחה: slot1..3)
  try {
    const slotBefore = await lsGet('tc3d.save.slot1');
    await L.page.keyboard.press('KeyP'); await L.page.waitForTimeout(1500);
    await L.page.locator('button:visible, [data-app]:visible, .ph-app:visible', { hasText: 'שמירה' }).first().click({ timeout: 10000 });
    await L.page.waitForTimeout(1200);
    await shot('real_phone_save');
    await L.page.locator('button:visible', { hasText: 'שמור כאן' }).first().click({ timeout: 10000 });
    await L.page.waitForTimeout(1000);
    const keys = await ev(() => Object.keys(localStorage).filter((k) => k.startsWith('tc3d.save.')).sort());
    const slotAfter = await lsGet('tc3d.save.slot1');
    note('מפתחות השמירה ב-localStorage אחרי "שמור כאן" (משבצת 1 בטלפון): ' + keys.join(', '));
    ok('טלפון: "משבצת 1" היא המשבצת שמסך הפתיחה רואה (slot1)', slotAfter !== slotBefore && !keys.includes('tc3d.save.save1'), `נוצר ${keys.filter((k) => /save\d$/.test(k)).join(',') || '—'} · slot1 ${slotAfter !== slotBefore ? 'עודכן' : 'לא השתנה'}`);
    await L.page.keyboard.press('Escape');
  } catch (e) { ok('טלפון: אפליקציית השמירה', false, e.message.split('\n')[0]); }
}

try {
  if (PARTS.has('seq')) await seq();
  if (PARTS.has('inplace')) await inplace();
  if (PARTS.has('fresh')) await fresh();
  if (PARTS.has('time')) await time();
  if (PARTS.has('real')) await real();
} catch (e) {
  ok('הבדיקה רצה עד הסוף', false, e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : String(e));
}
if (L.errs.length) note('שגיאות בעמוד: ' + [...new Set(L.errs)].slice(0, 6).join(' | '));
await L.close();
const bad = R.failed();
console.log(`\n${R.list.length - bad.length}/${R.list.length} עברו · ${el()}`);
if (bad.length) { console.log('נכשלו:'); for (const b of bad) console.log('  ✗ ' + b.name + (b.info ? ' — ' + b.info : '')); }
process.exit(bad.length ? 1 : 0);
