#!/usr/bin/env node
// שימוש: node tests/chapters/ch3/fail_m14.mjs [--shots]   (אחרי npx vite build --logLevel warn; צילומים ל-/tmp/ch3/fail)
// m14 "קפיצה בגבעות" — קפיצות שנכשלו וכישלונות המשימה, במקלדת אמיתית (?test&rstill&keys):
//  1) G עונה לשבתאי, נוסעים לרמפה (m14.s1). 2) מעבר איטי (~80 קמ"ש) דרך הרמפה — איזו הודעה? איפה הרכב נעצר? אפשר לחזור לתנופה?
//  3) כיוון הפוך דרך הרמפה. 4) מהר מדי (רכב ספורט, ~170 קמ"ש) — נחיתה מעבר ל-landAt: איזו הודעה?
//  5) "נתפסת" באמצע הפעלול → G (מקום, רכב, failSay) → שוב נתפסת → "1" (פעמיים ברצף).
//  6) קפיצה נכונה (~125–150 קמ"ש) → m14.s3 ברגל → סיום, כסף פעם אחת. failSay של שבתאי — פעם אחת בכל הניסיונות?
import { open, checker, completeUpTo, flushComms, carAt, onRoad, roadPath, drive, waitUntil } from './fail_lib.mjs';

const SHOTS = process.argv.includes('--shots');
const C = checker('m14 ');
const MX = { id: 'm14', rows: {} };
const g = await open('?test&rstill&keys&nosave&tod=10');
const shot = async (n) => (SHOTS ? g.shot('m14_' + n) : null);
const place = (s) => `(${s.x},${s.z},y${s.y}) ${s.mode}${s.vid ? ' ' + s.vtype : ''} ${s.kmh}קמ"ש נזק ${s.dmg} ★${s.wanted}`;
const where = () => g.ev(() => { const T = window.__TC3D, P = T.api('player'), p = P.position(), C = T.api('city'); const r = C.nearestRoad(p.x, p.z, 60); return { onRoad: C.onRoad(p.x, p.z), dRoad: r ? r.dist : null, water: T.api('world').isWater(p.x, p.z) }; });
const RAMP = { x: 3390.1, z: 668.5, h: 1.579 };
const FX = Math.sin(RAMP.h), FZ = -Math.cos(RAMP.h);
const at = (d) => ({ x: RAMP.x + FX * d, z: RAMP.z + FZ * d });

// הכביש אל הרמפה (city.route מ-2800,668): נקודת תנופה `back` מ' לפני הרמפה לאורך הכביש, ומשם המסלול עד הרמפה ו-150 מ' אחריה
let ROUTE = null;
async function routeToRamp() {
  if (!ROUTE) ROUTE = await roadPath(g, { x: RAMP.x, z: RAMP.z }, { x: 2800, z: 668 });
  return ROUTE;
}
async function runUpPoint(back) {
  const r = await routeToRamp();
  let acc = 0;
  for (let i = r.length - 1; i > 0; i--) {
    const L = Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]);
    if (acc + L >= back) { const k = (back - acc) / L; return { x: r[i][0] + (r[i - 1][0] - r[i][0]) * k, z: r[i][1] + (r[i - 1][1] - r[i][1]) * k, i, h: Math.atan2(r[i][0] - r[i - 1][0], -(r[i][1] - r[i - 1][1])) }; }
    acc += L;
  }
  return { x: r[0][0], z: r[0][1], i: 1, h: 0 };
}
// ריצה דרך הרמפה מנקודת התנופה לאורך הכביש: מהירות יעד (מ'/ש'), ניטרו; עוצרים 140 מ' אחרי הרמפה / כשהשלב מתחלף
async function runThrough(back, speed, { boost = false } = {}) {
  const r = await routeToRamp();
  const p = await runUpPoint(back);
  const b = at(160);
  const pts = [[p.x, p.z], ...r.slice(p.i), [b.x, b.z]];
  return drive(g, pts, {
    speed, boost, through: true, max: 60 * 30,
    until: new Function('o', `return !o.a || o.a.stepId !== 'm14.s2' || ((o.x - ${RAMP.x}) * ${FX} + (o.z - ${RAMP.z}) * ${FZ}) > 140;`),
  });
}
// נסיעה בכביש לנקודת התנופה, ופנייה לכיוון הרמפה
async function toRunUp(back = 300) {
  const p = await runUpPoint(back);
  const pts = await roadPath(g, { x: p.x, z: p.z });
  const r = await drive(g, pts, { speed: 14, stopShort: 6, max: 60 * 120 });
  for (let k = 0; k < 6; k++) {
    const s = await g.info();
    const err = Math.atan2(Math.sin(p.h - s.h), Math.cos(p.h - s.h));
    if (Math.abs(err) < 0.3) break;
    const q = { x: s.x + Math.sin(p.h) * 40, z: s.z - Math.cos(p.h) * 40 };
    await drive(g, [[s.x, s.z], [q.x, q.z]], { speed: 5, max: 60 * 4, through: true });
  }
  const s = await g.info();
  return { ...r, d: Math.hypot(s.x - p.x, s.z - p.z) };
}

try {
  await completeUpTo(g, 'm14');
  await flushComms(g);
  const money0 = (await g.info()).money;
  // כמו אחרי m13: נוסעים לגבעות; עונים לשבתאי ליד הכביש לרמפה
  const r0 = await onRoad(g, at(-330).x, at(-330).z, 120);
  await carAt(g, { x: r0.x, z: r0.z, heading: r0.heading }, 'pickup');
  await waitUntil(g, (T) => T.state().missions.available.includes('m14'), 60 * 120, 60);
  await g.tap('KeyG');
  await g.step(30);
  let s = await g.info();
  C.ok('G עונה לשבתאי — m14 מתחילה', s.a && s.a.id === 'm14', JSON.stringify(s.a));
  // m14.s1: נוסעים לרמפה
  const s1 = s.a && s.a.tg;
  const pts = await roadPath(g, s1);
  await drive(g, pts, { speed: 14, stopShort: 4, max: 60 * 120, until: (o) => !o.a || o.a.stepId !== 'm14.s1' });
  s = await g.info();
  C.ok('הגעה לרמפה → m14.s2 (קפיצה)', s.a && s.a.step === 'm14.s2', JSON.stringify(s.a));
  console.log(`   s2: ${place(s)} · ${JSON.stringify(s.a)}`);
  const ck2 = { x: s.x, z: s.z };
  await shot('s2_start');

  // ---- 2) מעבר איטי דרך הרמפה
  const t2 = (await g.info()).t;
  await toRunUp(250);
  const rs = await runThrough(250, 40, { boost: true });
  await g.step(60 * 3);
  s = await g.info();
  const rec2 = await g.rec(t2);
  console.log(`   איטי: שיא ${rs.maxK} קמ"ש · ${place(s)} · שלב ${s.a && s.a.step} · שורות ${rec2.lines.map((x) => x.lineId).join(',')} · toasts ${JSON.stringify(rec2.toasts.map((x) => x.text))}`);
  await shot('slow_after');
  const slowMsg = rec2.lines.some((x) => x.lineId === 'm14.06') || rec2.toasts.some((x) => /מהר יותר|קמ"ש/.test(x.text));
  C.ok('מעבר איטי (<120) דרך הרמפה — יש משוב לשחקן (failSay / "מהר יותר")', slowMsg, 'אין הודעה — רק המונה במטרה');
  C.ok('מעבר איטי — המשימה לא נכשלת, עדיין m14.s2', s.a && s.a.step === 'm14.s2');
  MX.rows.jump_slow = { msg: slowMsg, note: `שיא ${rs.maxK} קמ"ש, נעצר ב-(${s.x},${s.z})` };
  // אפשר לחזור לתנופה?
  const back = await toRunUp(250);
  s = await g.info();
  const dBack = back.d;
  console.log(`   חזרה לתנופה: ${back.why} · ${place(s)} · ${Math.round(dBack)} מ' מהנקודה`);
  C.ok('אחרי מעבר איטי אפשר לחזור לנקודת התנופה בנהיגה', dBack < 40, `${back.why}, ${Math.round(dBack)} מ'`);
  MX.rows.jump_slow.place = dBack < 40;
  await shot('runup');

  // ---- 3) מהר מספיק (~130) — הקפיצה הנכונה נשמרת לסוף; קודם: מהר מדי ברכב ספורט
  const t4 = (await g.info()).t;
  const oldVid = s.vid;
  {
    const r = await runUpPoint(250);
    await g.ev(([r, h]) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); const v0 = P.vehicle(); P.exit(); T.step(40); const id = V.spawn('sport', { x: r.x, z: r.z + 6, heading: h }, { driver: 'none' }); T.step(2); P.teleport(r.x + 2, r.z + 6, 0); T.step(2); P.enter(id); T.step(60); V.teleport(id, { x: r.x, z: r.z, heading: h }); T.step(10); return v0; }, [r, r.h]);
  }
  const rf = await runThrough(250, 60, { boost: true });
  await g.step(60 * 3);
  s = await g.info();
  const rec4 = await g.rec(t4);
  console.log(`   מהר מדי (ספורט): שיא ${rf.maxK} קמ"ש · ${place(s)} · שלב ${s.a && s.a.step} · שורות ${rec4.lines.map((x) => x.lineId).join(',')} · toasts ${JSON.stringify(rec4.toasts.map((x) => x.text))}`);
  await shot('fast_after');
  const overshoot = rf.maxK >= 165;
  if (overshoot) {
    const said = rec4.lines.some((x) => x.lineId === 'm14.06') ? 'm14.06 "מהירות לא מספיקה… עוד גז"' : (rec4.toasts.map((x) => x.text).join(' | ') || 'אין הודעה');
    C.ok(`מהר מדי (${rf.maxK} קמ"ש) — ההודעה אומרת "מהר מדי", לא "עוד מהירות"`, !rec4.lines.some((x) => x.lineId === 'm14.06') && !rec4.toasts.some((x) => /עוד מהירות|מהר יותר/.test(x.text)) && rec4.toasts.length + rec4.lines.length > 0, said);
    MX.rows.jump_fast = { msg: false, note: `${rf.maxK} קמ"ש → ${said}` };
  } else {
    console.log('   (רכב הספורט לא הגיע ל-165 — מדלגים על בדיקת "מהר מדי")');
    MX.rows.jump_fast = { note: `לא הגענו ל-165 (שיא ${rf.maxK})` };
  }
  if (s.a && s.a.step !== 'm14.s2') console.log('   ! הקפיצה המהירה נחשבה הצלחה: ' + JSON.stringify(s.a));

  // ---- 5) נתפסת באמצע הפעלול
  if (s.a && s.a.step === 'm14.s2') {
    // חזרה לטנדר הישן (כמו שחקן)
    await g.ev((vid) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); const v = V.get(vid); P.exit(); T.step(40); P.teleport(v.x + 2, v.z, 0); T.step(2); P.enter(vid); T.step(60); }, oldVid);
    await toRunUp(200);
    const seqB = await g.seq();
    const tB = (await g.info()).t;
    await g.ev(() => window.__TC3D.api('police').setWanted(1, 'qa'));
    await waitUntil(g, (T) => !T.api('missions').active(), 60 * 120, 30);
    await g.fstep(60 * 10);
    s = await g.info();
    const evs = await g.events(['mission:failed'], seqB);
    const recB = await g.rec(tB);
    const bl = recB.lines.map((x) => x.lineId).filter(Boolean);
    console.log(`   נתפסת: ${JSON.stringify(evs.map((e) => e.p))} · ${place(s)} · שורות ${bl.join(',')} · toasts ${JSON.stringify(recB.toasts.map((x) => x.text))} · חלון ${s.choice}`);
    C.ok('נתפסת בפעלול → כישלון "נתפסת" + חלון', evs.length === 1 && evs[0].p.code === 'busted' && /לנסות שוב/.test(s.choice || ''));
    C.ok('אחרי "נתפסת" שבתאי לא אומר "מהירות לא מספיקה" (failSay של הקפיצה)', !bl.includes('m14.06'), bl.join(','));
    MX.rows.busted = { msg: evs.length === 1 && !bl.includes('m14.06') };
    await g.tap('KeyG');
    await g.step(60 * 3);
    s = await g.info();
    const w = await where();
    const d = Math.hypot(s.x - ck2.x, s.z - ck2.z);
    await shot('busted_retry');
    console.log(`   נסה שוב: ${place(s)} · ${Math.round(d)} מ' מנק' הביקורת · ${JSON.stringify(w)} · ${JSON.stringify(s.a)}`);
    C.ok('נסה שוב אחרי נתפסת: m14.s2, ליד הרמפה, על הכביש, רכב שלם, ★0', s.a && s.a.step === 'm14.s2' && d < 80 && w.onRoad && s.dmg === 0 && s.wanted === 0, `d=${Math.round(d)} ${JSON.stringify(w)}`);
    MX.rows.busted.place = d < 80 && w.onRoad; MX.rows.busted.car = s.dmg === 0;
    // שוב → "1"
    await g.ev(() => window.__TC3D.api('police').setWanted(1, 'qa'));
    await waitUntil(g, (T) => !T.api('missions').active(), 60 * 120, 30);
    await g.fstep(60 * 3);
    const sb = await g.info();
    await g.tap('Digit1');
    await g.step(60 * 3);
    s = await g.info();
    const w2 = await where();
    console.log(`   נסה שוב 2: ${place(s)} · ${JSON.stringify(w2)} · ${JSON.stringify(s.a)} (לפני: חלון ${sb.choice})`);
    C.ok('נסה שוב פעמיים ברצף ("1")', s.a && s.a.step === 'm14.s2' && w2.onRoad && s.dmg === 0 && s.wanted === 0);
    MX.rows.busted.twice = !!(s.a && s.a.step === 'm14.s2' && w2.onRoad);
  }

  // ---- 4) יציאה מהרכב בשלב הקפיצה
  await g.tap('KeyF');
  await g.step(60 * 4);
  s = await g.info();
  C.ok('ברגל בשלב הקפיצה: "היכנס לרכב (F)"', s.a && s.a.need === 'vehicle', JSON.stringify(s.a));
  MX.rows.exit = { msg: !!(s.a && s.a.need === 'vehicle'), note: 'אין כישלון; המשימה מחכה לרכב' };
  await g.tap('KeyF');
  await g.step(60 * 3);
  s = await g.info();
  C.ok('חזרה לרכב (F) — ממשיכים', s.vid && s.a && s.a.step === 'm14.s2' && !s.a.need);
  MX.rows.exit.place = true; MX.rows.exit.car = !!s.vid;

  // ---- 6) קפיצה נכונה
  let jumped = false, tries = 0;
  const tJ = (await g.info()).t;
  while (!jumped && tries++ < 4) {
    await toRunUp(300);
    const rj = await runThrough(300, 45, { boost: true });
    await g.step(60 * 2);
    s = await g.info();
    console.log(`   קפיצה ${tries}: שיא ${rj.maxK} קמ"ש · ${place(s)} · ${JSON.stringify(s.a)}`);
    jumped = !!(s.a && s.a.step !== 'm14.s2');
  }
  const recJ = await g.rec(t2);
  const f06 = recJ.lines.filter((x) => x.lineId === 'm14.06').length;
  console.log(`   כל השורות מאז הניסיון הראשון: ${recJ.lines.map((x) => x.lineId).join(',')}`);
  C.ok('הקפיצה הצליחה אחרי הכישלונות', jumped, jumped ? '' : 'לא מגיעים ל-120 ברמפה (CH3-F-01 של סוכן 1) — מדלגים על השלב (trigger force) כדי לבדוק את המשך הסיום');
  if (!jumped) {
    MX.forced = true;
    await g.ev(() => { const T = window.__TC3D; T.api('missions').trigger('force'); T.step(30); });
    jumped = true;
  }
  C.ok('failSay של שבתאי (m14.06) לא חוזרת יותר מפעם בניסיון', f06 <= 3, `${f06} פעמים`);
  await shot('jumped');
  // m14.s3 ברגל: יוצאים והולכים לפריט
  if (jumped) {
    await g.tap('KeyF');
    await g.step(90);
    s = await g.info();
    const tg = s.a && s.a.tg;
    console.log(`   s3: ${JSON.stringify(s.a)} · ${place(s)}`);
    if (tg) {
      const d = Math.hypot(tg.x - s.x, tg.z - s.z);
      await g.fstep(Math.round((d / 5) * 60));
      await g.ev((tg) => { window.__TC3D.api('player').teleport(tg.x, tg.z, 0); }, tg);
      await g.step(60 * 2);
    }
    await waitUntil(g, (T) => !T.api('missions').active(), 60 * 120, 60);
  }
  const done = await g.events(['mission:completed', 'money:changed'], 0);
  s = await g.info();
  const comp = done.filter((e) => e.type === 'mission:completed' && e.p.id === 'm14');
  const pay = done.filter((e) => e.type === 'money:changed' && /m14/.test(e.p.reason || '')).reduce((a, e) => a + (e.p.delta || 0), 0);
  C.ok('אפשר לסיים את m14 אחרי הכישלונות', comp.length === 1, JSON.stringify(s.a));
  C.ok('הכסף ניתן פעם אחת (₪500)', pay === 500, `delta=${pay}`);
  for (const k of Object.keys(MX.rows)) MX.rows[k].finish = comp.length === 1;
  const errs = await g.errors();
  C.ok('אין שגיאות מערכת', !errs.length, errs.join(' | '));
  C.ok('אין שגיאות בקונסול', !g.log.filter((x) => !/מותגים: wraps/.test(x)).length, g.log.slice(0, 3).join(' | '));
} catch (e) {
  console.error(e);
  C.ok('בלי חריגה', false, e.message);
} finally {
  await g.close();
}
console.log('MATRIX ' + JSON.stringify(MX));
process.exit(C.summary() ? 1 : 0);
