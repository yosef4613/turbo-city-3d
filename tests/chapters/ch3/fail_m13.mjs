#!/usr/bin/env node
// שימוש: node tests/chapters/ch3/fail_m13.mjs [--shots]   (אחרי npx vite build --logLevel warn; צילומים ל-/tmp/ch3/fail)
// m13 "מישהו עוקב" — המרדף (m13.s1, ‏maxDistance 250) במקלדת אמיתית (?test&rstill&keys):
//  A) איבוד: עומדים במקום — onFar (m13.05) לפני הכישלון? "איבדת אותו", failSay (m13.06) + fail (m13.13) — כמה פעמים, באיזה סדר.
//  B) G — נסה שוב: מקום, רכב שלם, רכב אפור אחד (לא כפול), סמן אחד. C) שוב איבוד → "1" (פעמיים ברצף).
//  D) "נתפסת" בתוך המרדף (כוכב דרך police.setWanted — קיצור; העצירה עצמה אמיתית) → G מיד (לפני השחרור של המשטרה).
//  E) יציאה מהרכב באמצע המרדף (F). F) רכב הרוס (setDamageMul ×5, נסיעה לקיר). G) החלון נסגר אחרי 20 שנ', G ליד הסמן.
//  H) מרדף אמיתי במקלדת עד הסוף — סיום, כסף פעם אחת.
import { open, checker, completeUpTo, flushComms, startAt, waitUntil, chaseBot, drive, roadPath } from './fail_lib.mjs';

const SHOTS = process.argv.includes('--shots');
const C = checker('m13 ');
const MX = { id: 'm13', rows: {} };
const g = await open('?test&rstill&keys&nosave&tod=10');
const shot = async (n) => (SHOTS ? g.shot('m13_' + n) : null);
const place = (s) => `(${s.x},${s.z}) ${s.mode}${s.vid ? ' ' + s.vtype : ''} נזק ${s.dmg} מים ${s.wet} ★${s.wanted} אפורים ${s.greys.length}`;
const where = () => g.ev(() => { const T = window.__TC3D, P = T.api('player'), p = P.position(), C = T.api('city'); const r = C.nearestRoad(p.x, p.z, 60); return { onRoad: C.onRoad(p.x, p.z), dRoad: r ? r.dist : null, water: T.api('world').isWater(p.x, p.z) }; });
const markerCount = () => g.ev(() => { const U = window.__TC3D.api('ui'); const m = U.markers ? U.markers() : []; return (m || []).filter((x) => /^mission:/.test(x.id || '')).length; });

async function waitFail(max = 60 * 90) {
  const seq = await g.seq();
  const t0 = (await g.info()).t;
  const n = await waitUntil(g, (T) => !T.api('missions').active(), max, 30);
  await g.step(60 * 12); // השיחות של הכישלון
  const s = await g.info();
  const evs = await g.events(['mission:failed'], seq);
  const rec = await g.rec(t0);
  return { n, s, evs, rec, t0 };
}
async function retryCheck(label, key, ckpt) {
  const t1 = (await g.info()).t;
  await g.tap(key);
  await g.step(90);
  const s = await g.info();
  const w = await where();
  const d = Math.hypot(s.x - ckpt.x, s.z - ckpt.z);
  const mk = await markerCount();
  console.log(`   ${label}: ${place(s)} · ${Math.round(d)} מ' מנק' הביקורת · ${JSON.stringify(w)} · סמני משימה ${mk} · ${JSON.stringify(s.a)}`);
  return { s, w, d, mk, t1 };
}

try {
  await completeUpTo(g, 'm13');
  await flushComms(g);
  const money0 = (await g.info()).money;
  let s = await startAt(g, 'm13');
  C.ok('G ליד הסמן בשוק מתחיל את m13', s.a && s.a.id === 'm13', JSON.stringify(s.a));
  await g.step(60);
  s = await g.info();
  const ckpt = { x: s.x, z: s.z };
  console.log(`   התחלה: ${place(s)} · ${JSON.stringify(s.a)}`);
  C.ok('רכב אפור אחד במרדף', s.greys.length === 1, s.greys.join(','));

  // ---- A) איבוד: עומדים
  const A = await waitFail();
  await shot('lost');
  const lines = A.rec.lines.map((x) => x.lineId).filter(Boolean);
  const phone = A.rec.phone.filter((x) => x.lineId).map((x) => x.lineId);
  const tFar = A.rec.phone.find((x) => x.lineId === 'm13.05');
  const failT = A.evs[0] ? A.rec.toasts.find((x) => /נכשלה/.test(x.text)) : null;
  console.log(`   איבוד: אחרי ${(A.n / 60).toFixed(0)} שנ' · ${JSON.stringify(A.evs.map((e) => e.p))} · שורות ${lines.join(',')} · טלפון ${phone.join(',')} · toasts ${JSON.stringify(A.rec.toasts.map((x) => x.t + ' ' + x.text))}`);
  C.ok('onFar (m13.05) מגיע לפני הכישלון', tFar && failT && tFar.t < failT.t, `onFar ${tFar && tFar.t} · כישלון ${failT && failT.t}`);
  C.ok('הודעה: "איבדת אותו" + G — נסה שוב (אחת)', A.rec.toasts.filter((x) => /מישהו עוקב — נכשלה: איבדת אותו\. G — נסה שוב/.test(x.text)).length === 1);
  C.ok('failSay (m13.06) מתנגנת פעם אחת', lines.filter((x) => x === 'm13.06').length === 1, lines.join(','));
  C.ok('fail (m13.13) מתנגנת פעם אחת', lines.filter((x) => x === 'm13.13').length === 1);
  C.ok('לא שתי שיחות כישלון של ריבי ברצף (failSay + fail אומרות אותו דבר)', !(lines.includes('m13.06') && lines.includes('m13.13')), 'm13.06 "איבדנו אותו… הוא ייתן לנו הזדמנות נוספת" + m13.13 "הוא נעלם. נחכה. הוא יחזור."');
  C.ok('החלון "לנסות שוב?" פתוח', /מישהו עוקב — לנסות שוב/.test(A.s.choice || ''), A.s.choice);
  C.ok('אחרי כישלון: הרכב האפור, ה-GPS והסמנים נוקו', !A.s.greys.length && !A.s.gps && (await markerCount()) === 0, `greys=${A.s.greys.length} gps=${A.s.gps}`);
  MX.rows.lost = { msg: !!(tFar && failT && tFar.t < failT.t) };

  // ---- B) G
  const B = await retryCheck('נסה שוב 1 (G)', 'KeyG', ckpt);
  await shot('retry1');
  C.ok('G — נסה שוב: m13.s1, רכב אפור אחד, סמן אחד', B.s.a && B.s.a.step === 'm13.s1' && B.s.greys.length === 1, `greys=${B.s.greys.length} markers=${B.mk}`);
  C.ok('מקום אחרי נסה שוב: על הכביש, לא במים', B.w.onRoad && !B.w.water && B.d < 60, JSON.stringify(B.w) + ' d=' + Math.round(B.d));
  C.ok('רכב שלם', B.s.vid && B.s.dmg === 0 && !B.s.wet);
  const rB = await g.rec(B.t1);
  console.log(`   שורות אחרי נסה שוב: ${rB.lines.map((x) => x.lineId).join(',')}`);
  C.ok('שורות הכישלון לא ממשיכות להתנגן אחרי נסה שוב', !rB.lines.some((x) => x.lineId === 'm13.06' || x.lineId === 'm13.13'), rB.lines.map((x) => x.lineId).join(','));
  MX.rows.lost.place = B.w.onRoad && !B.w.water && B.d < 60; MX.rows.lost.car = !!(B.s.vid && B.s.dmg === 0);

  // ---- C) שוב איבוד → "1"
  const Cc = await waitFail();
  C.ok('כישלון שני: איבדת אותו + חלון', Cc.evs.length === 1 && Cc.evs[0].p.code === 'lost' && /לנסות שוב/.test(Cc.s.choice || ''));
  const C2 = await retryCheck('נסה שוב 2 ("1")', 'Digit1', ckpt);
  C.ok('"1" — נסה שוב פעמיים ברצף: רכב אפור אחד, מקום ורכב תקינים', C2.s.a && C2.s.a.step === 'm13.s1' && C2.s.greys.length === 1 && C2.w.onRoad && C2.s.dmg === 0, `greys=${C2.s.greys.length}`);
  MX.rows.lost.twice = !!(C2.s.a && C2.s.greys.length === 1 && C2.w.onRoad);

  // ---- D) נתפסת בתוך המרדף
  await g.ev(() => window.__TC3D.api('police').setWanted(1, 'qa'));
  const D = await waitFail(60 * 120);
  await shot('busted');
  const dl = D.rec.lines.map((x) => x.lineId).filter(Boolean);
  console.log(`   נתפסת: ${JSON.stringify(D.evs.map((e) => e.p))} · ${place(D.s)} · שורות ${dl.join(',')} · toasts ${JSON.stringify(D.rec.toasts.map((x) => x.text))}`);
  C.ok('בתוך המרדף: נתפסת → כישלון "נתפסת"', D.evs.length === 1 && D.evs[0].p.code === 'busted', JSON.stringify(D.evs.map((e) => e.p)));
  C.ok('אחרי "נתפסת" — לא נשמעת "איבדנו אותו" (failSay של איבוד)', !dl.includes('m13.06'), dl.join(','));
  MX.rows.busted = { msg: D.evs.length === 1 && D.evs[0].p.code === 'busted' && !dl.includes('m13.06') };
  const D2 = await retryCheck('נסה שוב אחרי נתפסת (G)', 'KeyG', ckpt);
  await g.step(180);
  const D3 = await g.info();
  C.ok('אחרי נתפסת + נסה שוב: בנקודת הביקורת, לא במטה המשטרה', Math.hypot(D3.x - ckpt.x, D3.z - ckpt.z) < 60, `(${D3.x},${D3.z})`);
  C.ok('אחרי נתפסת + נסה שוב: ★0 ושליטה', D3.wanted === 0 && D3.control !== false);
  MX.rows.busted.place = Math.hypot(D3.x - ckpt.x, D3.z - ckpt.z) < 60 && D2.w.onRoad; MX.rows.busted.car = D3.dmg === 0;
  MX.rows.busted.twice = MX.rows.lost.twice;

  // ---- E) יציאה מהרכב באמצע המרדף
  await g.step(60 * 4);
  const e0 = await g.info();
  await g.tap('KeyF');
  await g.step(60 * 25);
  const e1 = await g.info();
  console.log(`   יציאה מהרכב: לפני ${JSON.stringify(e0.a)} · אחרי 25 שנ' ברגל: ${place(e1)} · ${JSON.stringify(e1.a)}`);
  await shot('onfoot');
  C.ok('ברגל באמצע מרדף: "היכנס לרכב (F)"', e1.a && e1.a.need === 'vehicle', JSON.stringify(e1.a));
  // הרכב האפור: עוצר/ממשיך בלי נהג?
  const gp = await g.ev(() => { const T = window.__TC3D, V = T.api('vehicles'), Tr = T.api('traffic'); return V.list().filter((x) => x.type === 'sedan' && x.driver === 'ai' && !Tr.isAi(x.id)).map((x) => ({ id: x.id, x: Math.round(x.x), z: Math.round(x.z), kmh: x.kmh, dmg: x.damage })); });
  console.log('   הרכב האפור בזמן שהשחקן ברגל:', JSON.stringify(gp));
  await g.tap('KeyF');
  await g.step(60 * 3);
  const e2 = await g.info();
  console.log(`   חזרה לרכב: ${place(e2)} · ${JSON.stringify(e2.a)}`);
  const E = await waitFail(60 * 40);
  console.log(`   אחרי החזרה: ${JSON.stringify(E.evs.map((e) => e.p))} אחרי ${(E.n / 60).toFixed(0)} שנ'`);
  MX.rows.exit = { msg: e1.a && e1.a.need === 'vehicle', note: `ברגל 25 שנ' — המרדף עומד; חזרה → ${E.evs.map((e) => e.p.code).join(',') || 'ממשיך'}` };
  if (!E.evs.length) { /* עדיין פעיל */ } else {
    const E2 = await retryCheck('נסה שוב אחרי יציאה', 'KeyG', ckpt);
    MX.rows.exit.place = E2.w.onRoad; MX.rows.exit.car = E2.s.dmg === 0 && !!E2.s.vid;
  }

  // ---- F) רכב הרוס: נסיעה לקיר עם מכפיל נזק 5
  s = await g.info();
  if (!s.a) { await g.tap('KeyG'); await g.step(60); s = await g.info(); }
  await g.ev(() => { const T = window.__TC3D; T.api('vehicles').setDamageMul(T.api('player').vehicle(), 5); });
  // ישר קדימה (לא לפי הכביש) עד שהרכב נהרס או 25 שנ'
  {
    const h = s.h;
    const pts = [[s.x, s.z], [s.x + Math.sin(h) * 600, s.z - Math.cos(h) * 600]];
    for (let k = 0; k < 6; k++) {
      await drive(g, pts, { speed: 30, through: true, max: 60 * 6, until: (o, T) => { const v = T.api('vehicles').get(o.vid); return !v || v.damage >= 0.999; } });
      const q = await g.info();
      if (q.dmg >= 0.999 || !q.a) break;
      // ניסיון נוסף: לאחור וסיבוב
      const pts2 = [[q.x, q.z], [q.x + Math.sin(q.h + 1.2) * 400, q.z - Math.cos(q.h + 1.2) * 400]];
      await drive(g, pts2, { speed: 30, through: true, max: 60 * 5, until: (o, T) => { const v = T.api('vehicles').get(o.vid); return !v || v.damage >= 0.999; } });
    }
  }
  const f1 = await g.info();
  console.log(`   רכב הרוס: ${place(f1)} · ${JSON.stringify(f1.a)}`);
  await shot('wrecked');
  const F = await waitFail(60 * 60);
  const fl = F.rec.lines.map((x) => x.lineId).filter(Boolean);
  console.log(`   אחרי הרס: ${JSON.stringify(F.evs.map((e) => e.p))} אחרי ${(F.n / 60).toFixed(0)} שנ' · שורות ${fl.join(',')}`);
  MX.rows.wreck = { msg: F.evs.length === 1 && F.evs[0].p.code === 'wrecked', note: `הרכב ${f1.dmg >= 0.999 ? 'נהרס' : 'נפגע ' + f1.dmg} → ${F.evs.map((e) => e.p.code).join(',') || 'אין כישלון'}` };
  C.ok('רכב השחקן נהרס במרדף → "הרכב הושבת"', F.evs.length === 1 && F.evs[0].p.code === 'wrecked', JSON.stringify(F.evs.map((e) => e.p)));
  if (F.evs.length) {
    const F2 = await retryCheck('נסה שוב אחרי הרס', 'KeyG', ckpt);
    await shot('wreck_retry');
    C.ok('אחרי נסה שוב: רכב שלם (נזק 0)', F2.s.vid && F2.s.dmg === 0, `dmg=${F2.s.dmg}`);
    MX.rows.wreck.place = F2.w.onRoad; MX.rows.wreck.car = F2.s.dmg === 0;
    await g.ev(() => { const T = window.__TC3D; T.api('vehicles').setDamageMul(T.api('player').vehicle(), 1); });
  }

  // ---- G) החלון נסגר אחרי 20 שנ'; G ליד הסמן
  s = await g.info();
  if (s.a) { const G0 = await waitFail(); C.ok('כישלון נוסף לבדיקת החלון', G0.evs.length === 1); }
  s = await g.info();
  C.ok('החלון פתוח', !!s.choice);
  await g.step(60 * 21);
  s = await g.info();
  C.ok('החלון נסגר אחרי 20 שנ׳ (וההצעה בוטלה)', !s.choice && !s.retry, `choice=${s.choice} retry=${s.retry}`);
  await g.tap('KeyG');
  await g.step(30);
  s = await g.info();
  console.log(`   G במקום הכישלון אחרי שהחלון נסגר: ${JSON.stringify(s.a)} · זמינות: ${s.avail.join(',')}`);
  if (!s.a) s = await startAt(g, 'm13');
  C.ok('G ליד הסמן אחרי שהחלון נסגר — m13 מתחילה מנקודת הביקורת', s.a && s.a.id === 'm13' && s.a.step === 'm13.s1', JSON.stringify(s.a));
  MX.rows.lost.later = !!(s.a && s.a.step === 'm13.s1');

  // ---- H) מרדף אמיתי עד הסוף
  await g.step(60);
  const tH = (await g.info()).t;
  const r = await chaseBot(g, { stepId: 'm13.s1', speed: 32, max: 60 * 200 });
  s = await g.info();
  console.log(`   מרדף: ${r.why} · ${((s.t - tH)).toFixed(0)} שנ' · שיא ${r.maxK} קמ"ש · ${JSON.stringify(s.a)}`);
  const seqH = await g.seq();
  if (s.a && s.a.id === 'm13') await waitUntil(g, (T) => !T.api('missions').active(), 60 * 150, 60);
  else if (!s.a && s.retry) { console.log('   המרדף נכשל — ' + JSON.stringify((await g.events(['mission:failed'], 0)).slice(-1))); }
  const done = await g.events(['mission:completed', 'money:changed'], 0);
  s = await g.info();
  const comp = done.filter((e) => e.type === 'mission:completed' && e.p.id === 'm13');
  const pay = done.filter((e) => e.type === 'money:changed' && /m13/.test(e.p.reason || '')).reduce((a, e) => a + (e.p.delta || 0), 0);
  C.ok('אפשר לסיים את m13 אחרי כל הכישלונות', comp.length === 1, JSON.stringify(s.a));
  C.ok('הכסף ניתן פעם אחת (₪400)', pay === 400, `delta=${pay} (כסף ${money0}→${s.money}, כולל קנס)`);
  C.ok('אחרי הסיום: אין רכב אפור כפול שנשאר', s.greys.length <= 1, s.greys.join(','));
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
