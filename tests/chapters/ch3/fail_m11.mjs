#!/usr/bin/env node
// שימוש: node tests/chapters/ch3/fail_m11.mjs [--shots]   (אחרי npx vite build --logLevel warn; צילומים ל-/tmp/ch3/fail)
// m11 "הארכיון" — כישלון "נגמר הזמן" (m11.s1, ‏timeLimit 180) במקלדת אמיתית (?test&rstill&keys):
//  1) השיחה מגיעה כמו אחרי m10 — יוסף בתצפית הגבעות (סוף m10), G עונה.
//  2) עומדים — נגמר הזמן: הודעה, החלון "לנסות שוב?", ה-GPS והסמנים נוקו, הכסף לא זז.
//  3) G — נסה שוב (מקום, רכב שלם, משטרה). 4) שוב נגמר הזמן → "1" בחלון (נסה שוב פעמיים ברצף).
//  5) שוב נגמר הזמן → "2" (לא עכשיו) → G מתחיל מחדש. 6) נוהגים במקלדת לארכיון — האם מספיקים ב-180 שנ' — וסיום.
// תוצאה: ✓/✗ לכל בדיקה, שורת MATRIX (ל-fail_all.mjs), יציאה ≠0 כשיש ✗.
import fs from 'node:fs';
import { ROOT, open, checker, completeUpTo, flushComms, carAt, onRoad, roadPath, drive, waitUntil, finishTalks } from './fail_lib.mjs';

const SHOTS = process.argv.includes('--shots');
// מגבלת הזמן — מהנתונים (m11.s1)
const LIMIT = JSON.parse(fs.readFileSync(ROOT + '/data/story/missions_ch3.json', 'utf8')).missions.find((m) => m.id === 'm11').steps[0].timeLimit;
const C = checker('m11 ');
const M = { id: 'm11', rows: {} };
const g = await open('?test&rstill&keys&nosave&tod=10');
const shot = async (n) => (SHOTS ? g.shot('m11_' + n) : null);
const place = (s) => `(${s.x},${s.z}) ${s.mode}${s.vid ? ' ' + s.vtype : ''} נזק ${s.dmg} מים ${s.wet} ★${s.wanted}`;
const where = () => g.ev(() => { const T = window.__TC3D, P = T.api('player'), p = P.position(), C = T.api('city'); const r = C.nearestRoad(p.x, p.z, 60); return { onRoad: C.onRoad(p.x, p.z), dRoad: r ? r.dist : null, water: T.api('world').isWater(p.x, p.z) }; });

async function failByTime(label) {
  const seq = await g.seq();
  const t0 = (await g.info()).t;
  const n = await waitUntil(g, (T) => !T.api('missions').active(), 60 * (LIMIT + 20), 60);
  const s = await g.info();
  const evs = await g.events(['mission:failed'], seq);
  const rec = await g.rec(t0);
  const failToast = rec.toasts.filter((x) => /נכשלה/.test(x.text));
  console.log(`   ${label}: נכשלה אחרי ${(n / 60).toFixed(0)} שנ' · ${JSON.stringify(evs.map((e) => e.p))} · toast: ${JSON.stringify(failToast.map((x) => x.text))} · חלון: ${s.choice}`);
  return { s, evs, rec, failToast, secs: n / 60 };
}

try {
  await completeUpTo(g, 'm11');
  await flushComms(g);
  // סוף m10: תצפית הגבעות — שם יוסף כשריבי מתקשרת
  const lk = await onRoad(g, 3452, 552);
  await carAt(g, { x: lk.x, z: lk.z, heading: lk.heading }, 'pickup');
  await waitUntil(g, (T) => T.state().missions.available.includes('m11'), 60 * 90, 60);
  const money0 = (await g.info()).money;
  let seq0 = await g.seq();
  await g.tap('KeyG');
  await g.step(30);
  let s = await g.info();
  C.ok('G עונה לשיחה ומתחיל', s.a && s.a.id === 'm11' && s.a.step === 'm11.s1', JSON.stringify(s.a));
  const ckpt = { x: s.x, z: s.z };
  const route = await roadPath(g, { x: 1871, z: 1847 });
  let L = 0; for (let i = 1; i < route.length; i++) L += Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]);
  console.log(`   מרחק בכביש מהתצפית לארכיון: ${Math.round(L)} מ' · ממוצע נדרש ב-${LIMIT} שנ': ${Math.round((L / LIMIT) * 3.6)} קמ"ש`);
  M.dist = Math.round(L);

  // ---- כישלון 1: עומדים
  const f1 = await failByTime('כישלון 1');
  await shot('fail1');
  C.ok('הודעה: "נגמר הזמן" + G — נסה שוב', f1.failToast.some((x) => /הארכיון — נכשלה: נגמר הזמן\. G — נסה שוב/.test(x.text)), JSON.stringify(f1.failToast.map((x) => x.text)));
  C.ok('הודעה אחת (לא כפולה)', f1.failToast.length === 1);
  C.ok('אירוע mission:failed אחד עם reason "נגמר הזמן"', f1.evs.length === 1 && f1.evs[0].p.reason === 'נגמר הזמן');
  C.ok('החלון "לנסות שוב?" פתוח', /הארכיון — לנסות שוב/.test(f1.s.choice || '') && /נסה שוב/.test(f1.s.choice) && /לא עכשיו/.test(f1.s.choice), f1.s.choice);
  C.ok('אחרי כישלון: GPS ומטרה נוקו', !f1.s.gps && !f1.s.objective, `gps=${f1.s.gps} objective=${f1.s.objective}`);
  C.ok('הכסף לא זז בכישלון', f1.s.money === money0, `${money0}→${f1.s.money}`);
  C.ok(`הזמן: נכשל ב-${LIMIT}±2 שנ׳`, Math.abs(f1.secs - LIMIT) < 3, f1.secs.toFixed(1));
  M.rows.time = { msg: f1.failToast.length === 1 && f1.evs.length === 1 };

  // ---- נסה שוב 1: G
  await g.ev(() => window.__TC3D.api('police').setWanted(2, 'qa')); // השחקן "אסף כוכבים" לפני הכישלון — האם מתאפס?
  await g.step(5);
  const t1 = (await g.info()).t;
  await g.tap('KeyG');
  await g.step(60);
  s = await g.info();
  const w1 = await where();
  await shot('retry1');
  const d1 = Math.hypot(s.x - ckpt.x, s.z - ckpt.z);
  console.log(`   נסה שוב 1: ${place(s)} · ${Math.round(d1)} מ' מנקודת הביקורת · ${JSON.stringify(w1)} · ${JSON.stringify(s.a)}`);
  C.ok('G — נסה שוב מתחיל את m11.s1', s.a && s.a.step === 'm11.s1');
  C.ok('מקום אחרי נסה שוב: על הכביש, לא במים, ליד נקודת הביקורת', w1.onRoad && !w1.water && d1 < 60, `d=${Math.round(d1)} onRoad=${w1.onRoad}`);
  C.ok('רכב שלם, לא במים', s.vid && s.dmg === 0 && !s.wet);
  C.ok('החלון נסגר', !s.choice);
  C.ok('המשטרה מתאפסת אחרי נסה שוב', s.wanted === 0, `★${s.wanted}`);
  C.ok(`הזמן התאפס (${LIMIT})`, s.a && s.a.tl >= LIMIT - 2, String(s.a && s.a.tl));
  const r1 = await g.rec(t1);
  const intro1 = r1.lines.filter((x) => x.lineId === 'm11.01').length;
  console.log(`   שורות אחרי נסה שוב: ${r1.lines.map((x) => x.lineId).join(',')}`);
  M.rows.time.place = w1.onRoad && !w1.water && d1 < 60; M.rows.time.car = !!(s.vid && s.dmg === 0 && !s.wet);
  await g.ev(() => window.__TC3D.api('police').clear('qa'));

  // ---- כישלון 2 → "1" בחלון
  const f2 = await failByTime('כישלון 2');
  C.ok('כישלון שני: הודעה + חלון', f2.failToast.length === 1 && /לנסות שוב/.test(f2.s.choice || ''));
  const t2 = (await g.info()).t;
  await g.tap('Digit1');
  await g.step(60);
  s = await g.info();
  const w2 = await where();
  await shot('retry2');
  console.log(`   נסה שוב 2 ("1"): ${place(s)} · ${JSON.stringify(w2)}`);
  C.ok('"1" בחלון — נסה שוב (פעמיים ברצף)', s.a && s.a.step === 'm11.s1' && !s.choice);
  C.ok('אחרי פעמיים: מקום ורכב תקינים', w2.onRoad && !w2.water && s.dmg === 0);
  const r2 = await g.rec(t2);
  C.ok('הפתיח לא מתנגן פעמיים באותו ניסיון', r2.lines.filter((x) => x.lineId === 'm11.01').length <= 1, r2.lines.map((x) => x.lineId).join(','));
  M.rows.time.twice = !!(s.a && w2.onRoad && s.dmg === 0);

  // ---- כישלון 3 → "2" (לא עכשיו) → G
  const f3 = await failByTime('כישלון 3');
  await g.tap('Digit2');
  await g.step(30);
  s = await g.info();
  C.ok('"2" (לא עכשיו) סוגר את החלון ומבטל את ההצעה', !s.choice && !s.retry, `choice=${s.choice} retry=${s.retry}`);
  // לא חוסם חצים: ↑ 2 שנ'
  const sp0 = s.kmh;
  await g.page.keyboard.down('ArrowUp'); await g.step(120); await g.page.keyboard.up('ArrowUp');
  const sp1 = (await g.info()).kmh;
  C.ok('אחרי "לא עכשיו" ↑ מאיץ', sp1 > sp0 + 10, `${sp0}→${sp1} קמ"ש`);
  await g.step(120);
  const av = (await g.info()).avail;
  C.ok('m11 שוב זמינה (שיחה — G בכל מקום)', av.includes('m11'), av.join(','));
  await g.tap('KeyG');
  await g.step(30);
  s = await g.info();
  C.ok('G אחרי "לא עכשיו" — m11 מתחילה מנקודת הביקורת', s.a && s.a.id === 'm11' && s.a.step === 'm11.s1', JSON.stringify(s.a));
  M.rows.time.later = !!(s.a && s.a.step === 'm11.s1');

  // ---- נהיגה לארכיון במקלדת: מספיקים?
  const ck2 = { x: s.x, z: s.z };
  const pts = await roadPath(g, { x: 1871, z: 1847 });
  const tStart = (await g.info()).t;
  const r = await drive(g, pts, { speed: 27, N: 6, max: 60 * (LIMIT + 30), stopShort: 6, until: (o) => !o.a || o.a.stepId !== 'm11.s1' });
  s = await g.info();
  const used = s.t - tStart;
  console.log(`   נהיגה: ${r.why} · ${used.toFixed(0)} שנ' · שיא ${r.maxK} קמ"ש · ${place(s)} · ${JSON.stringify(s.a)}`);
  M.driveSecs = Math.round(used);
  C.ok(`מהתצפית: הגעה לארכיון בזמן בנהיגה במקלדת (תקרה ~97 קמ"ש) — ${used.toFixed(0)}/${LIMIT} שנ׳`, s.a && s.a.step === 'm11.s2', JSON.stringify(s.a));
  if (!s.a || s.a.step !== 'm11.s2') {
    // לא הספקנו: ממשיכים מהכישלון — כדי לבדוק את הסיום — נסה שוב, ואז "הנחה": טלפורט לחצי הדרך (קיצור)
    if (!s.a) { await g.tap('KeyG'); await g.step(30); }
    await g.ev(() => { const T = window.__TC3D, V = T.api('vehicles'), vid = T.api('player').vehicle(), r = T.api('city').nearestRoad(1871, 1960, 100); V.teleport(vid, { x: r.x, z: r.z, heading: r.heading }); T.step(10); });
    const pts2 = await roadPath(g, { x: 1871, z: 1847 });
    await drive(g, pts2, { speed: 14, stopShort: 6, until: (o) => !o.a || o.a.stepId !== 'm11.s1' });
    s = await g.info();
    console.log(`   (קיצור: טלפורט 110 מ' מהארכיון) → ${place(s)} · ${JSON.stringify(s.a)}`);
  }
  // השיחה בארכיון (E מדלג כמו שחקן) → סיום
  const seqC = await g.seq();
  await finishTalks(g, 60 * 300);
  const done = await g.events(['mission:completed', 'money:changed'], seqC);
  s = await g.info();
  const comp = done.filter((e) => e.type === 'mission:completed' && e.p.id === 'm11');
  const pay = done.filter((e) => e.type === 'money:changed' && /m11/.test(e.p.reason || '')).reduce((a, e) => a + (e.p.delta || 0), 0);
  C.ok('אפשר לסיים אחרי 3 כישלונות', comp.length === 1);
  C.ok('הכסף ניתן פעם אחת (₪300)', pay === 300, `delta=${pay} money ${money0}→${s.money}`);
  M.rows.time.finish = comp.length === 1 && pay === 300;
  const errs = await g.errors();
  C.ok('אין שגיאות מערכת', !errs.length, errs.join(' | '));
  C.ok('אין שגיאות בקונסול', !g.log.filter((x) => !/מותגים: wraps/.test(x)).length, g.log.slice(0, 3).join(' | '));
  if (g.log.length) console.log('   (קונסול: ' + g.log.slice(0, 2).join(' | ') + ')');
} catch (e) {
  console.error(e);
  C.ok('בלי חריגה', false, e.message);
} finally {
  await g.close();
}
console.log('MATRIX ' + JSON.stringify(M));
process.exit(C.summary() ? 1 : 0);
