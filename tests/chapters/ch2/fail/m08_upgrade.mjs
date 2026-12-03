// m08 "השדרוג של שבתאי" — 2 משלוחים, התקנה במוסך, הקפה במסלול מתחת ל-95 שנ'. דרכי הכישלון ו"נסה שוב".
// א. רכב פגוע מ-m07 (נגיחות אמיתיות, ~50%) → G ל-m08 → מתוקן? (R5-18)
// ב. נפילה למים ליד שער הנמל עם הבלמים (שלב s2) → מה קורה?
// ג. נתפסת בזמן המשלוח (s1) → החלון, איפה, G.
// ד. הקפה איטית (מעל 95 שנ') → "לא מספיק מהר" + שבתאי (m08.17) → 1 → לאן? (נקודת הביקורת של s4) → הקפה איטית שוב → 1 → הקפה מהירה → הושלמה.
// ה. השעון מגיע ל-0:00 באמצע ההקפה — האם נכשלים מיד או רק בקו הסיום? יציאה מהרכב (F) באמצע ההקפה.
// שימוש: node tests/chapters/ch2/fail/m08_upgrade.mjs [a b c d e]
import { open, reach, startByG, play, retryKey, sanity, bot, driveTo, approach, ram, faceWater, passTalks, walkIn, waitFor, fmt, OUT } from './lib.mjs';

const want = process.argv.slice(2).filter((a) => /^[a-e]$/.test(a));
const run = (k) => !want.length || want.includes(k);
const R = [];
const ok = (name, cond, info = '') => { R.push({ name, ok: !!cond, info }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const GARAGE = { x: 1414, z: 2185 }, TRACK = { x: 3384, z: 3434 }, PORT = { x: 1400, z: 2802 };

const g = await open('?test&rstill&keys&nosave&tod=12');
await bot(g);

async function failInfo(label) {
  const seen = await g.seen();
  const evs = await g.events('mission:failed|mission:completed|audio:voice-start|race:finished');
  const s = await g.info();
  const out = { failed: evs.filter((e) => e.type === 'mission:failed').map((e) => e.p), done: evs.some((e) => e.type === 'mission:completed'), fin: evs.filter((e) => e.type === 'race:finished').map((e) => e.p), voices: evs.filter((e) => e.type === 'audio:voice-start').map((e) => e.p.lineId).filter(Boolean), toasts: seen.filter((x) => x.k === 'toast' && /נכשל|נסה|נתפס|הושבת|מהיר|תיקן|זמן/.test(x.s)).map((x) => x.s), calls: seen.filter((x) => x.k === 'call' || x.k === 'msg').map((x) => x.s.slice(0, 60)), choice: s.choice, retry: s.retry, pos: s.pos, dmg: s.dmg };
  console.log(`   [${label}]`, fmt(out));
  return out;
}
async function startM08() {
  const s = await g.info();
  if (!s.a || s.a.id !== 'm08') { await reach(g, 'm08'); await startByG(g, 'm08'); }
  return passTalks(g);
}
// עד שלב מסוים (קיצור: start force מהשלב — "להגיע למקום"), ליד המקום
async function forceStep(k, near) {
  await g.ev(([k]) => { const T = window.__TC3D, M = T.api('missions'); if (M.active()) M.abort(); M.start('m08', { force: true, from: k }); T.step(30); }, [k]);
  if (near) await approach(g, near, { back: 120, drive: false });
  return passTalks(g);
}
async function lap(speed, o = {}) {
  return play(g, { raceSpeed: speed, speed: 20, boost: !!o.boost, minRace: o.minRace || 10, maxIter: 200, until: o.until });
}

try {
  // ===== א: נזק מ-m07 =====
  if (run('a')) {
    console.log('א: רכב פגוע מ-m07');
    await reach(g, 'm08');
    await g.ev(() => { const T = window.__TC3D; T.api('vehicles').setDamageMul(T.api('player').vehicle(), 3); });
    await ram(g, { rounds: 8, until: () => { const T = window.__TC3D, v = T.api('vehicles').get(T.api('player').vehicle()); return v && v.damage > 0.4; } });
    await g.ev(() => { const T = window.__TC3D; T.api('vehicles').setDamageMul(T.api('player').vehicle(), 1); });
    const d0 = (await g.info()).dmg;
    await g.markEvents(); await g.seen();
    await startByG(g, 'm08');
    await g.step(120);
    const f = await failInfo('G עם נזק');
    ok('m08 רכב פגוע (' + d0 + ') → מתוקן בהתחלה + הודעה', (f.dmg || 0) < 0.05 && f.toasts.some((t) => /תיקן/.test(t)), fmt({ d0, d1: f.dmg, t: f.toasts }));
    await g.ev(() => window.__TC3D.api('missions').abort()); await g.step(10);
    // נזק קטן (0.2) — לא מתוקן? (נשאר לכל המשימה)
    await g.ev(() => { const T = window.__TC3D; T.api('vehicles').setDamageMul(T.api('player').vehicle(), 3); });
    await ram(g, { rounds: 6, until: () => { const T = window.__TC3D, v = T.api('vehicles').get(T.api('player').vehicle()); return v && v.damage > 0.12; } });
    await g.ev(() => { const T = window.__TC3D; T.api('vehicles').setDamageMul(T.api('player').vehicle(), 1); });
    const d2 = (await g.info()).dmg;
    await g.tap('KeyG'); await g.step(60);
    const s3 = await g.info();
    console.log(`   נזק קטן ${d2} → אחרי G: ${s3.dmg}`);
    await g.ev(() => window.__TC3D.api('missions').abort()); await g.step(10);
    await g.ev(() => { const T = window.__TC3D; T.api('vehicles').repair(T.api('player').vehicle()); });
  }
  // ===== ב: מים בנמל =====
  if (run('b')) {
    console.log('ב: מים ליד שער הנמל (s2, עם הבלמים)');
    let a = await forceStep(1, PORT);
    for (let k = 0; k < 5; k++) { const i = await g.info(); if (i.a && i.a.phase === 'drop') break; if (i.a && i.a.target) await driveTo(g, { x: i.a.target[0], z: i.a.target[1] }, { slowEnd: true, speed: 8 }); await g.step(30); }
    await g.markEvents(); await g.seen();
    const w = await faceWater(g, { back: 35, maxD: 600 });
    console.log('   מים', fmt(w));
    await g.page.keyboard.down('KeyW'); for (let k = 0; k < 12; k++) await g.step(30); await g.page.keyboard.up('KeyW');
    await g.step(60 * 30);
    const s = await g.info();
    const f = await failInfo('מים 30 שנ׳');
    console.log('   ', fmt(s));
    ok('m08 מים בנמל: נכשלת ("הרכב הושבת") עם "נסה שוב"', f.failed.length > 0 && /לנסות שוב/.test(f.choice || ''), fmt({ failed: f.failed, wet: s.wet, dmg: s.dmg, destroyed: s.destroyed, a: s.a && s.a.obj }));
    await g.shot('m08_b_water');
    // מה עושה שחקן: F ויוצא? W?
    await g.tap('KeyF'); await g.step(120);
    const s2 = await g.info();
    await g.page.keyboard.down('KeyW'); await g.step(240); await g.page.keyboard.up('KeyW');
    const s3 = await g.info();
    console.log('   F + W 4 שנ׳:', fmt({ mode: s2.mode, pos: s2.pos, water: s2.water }), '→', fmt({ mode: s3.mode, pos: s3.pos, water: s3.water, a: s3.a && s3.a.obj }));
    await g.shot('m08_b_water_foot');
    ok('m08 מים: השחקן יכול לצאת מהמים ברגל', s3.mode === 'foot' && !s3.water, fmt({ mode: s3.mode, water: s3.water, pos: s3.pos }));
    if (s3.choice) await retryKey(g, 'Digit2');
    await g.ev(() => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); });
    // בחזרה לרכב לבדיקות הבאות
    await g.ev(() => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); if (!P.vehicle()) { const p = P.position(); const id = V.spawn('minivan', { x: 1414, z: 2160, heading: 0 }, { driver: 'none' }); T.step(2); P.teleport(1414, 2160, 0); T.step(5); P.enter(id); T.step(120); } });
  }
  // ===== ג: נתפסת במשלוח =====
  if (run('c')) {
    console.log('ג: נתפסת בזמן המשלוח (s1)');
    await forceStep(0, { x: 2500, z: 3191 });
    await g.markEvents(); await g.seen();
    await g.ev(() => window.__TC3D.api('police').setWanted(2, 'qa'));
    const n = await waitFor(g, () => { const T = window.__TC3D; return !!document.querySelector('.choice.on') || !T.api('missions').active(); }, 60 * 200, 30);
    const f = await failInfo('נתפסת');
    ok('m08 נתפסת: "נתפסת" + חלון', f.failed.some((x) => x.code === 'busted') && /לנסות שוב/.test(f.choice || ''), fmt(f.failed) + ` אחרי ${Math.round(n / 60)} שנ׳`);
    ok('m08 נתפסת: שורת השבתאי "לא עמדנו בזמן" לא מתאימה ל"נתפסת"', !f.voices.includes('m08.17') && !f.calls.some((c) => /לא עמדנו בזמן/.test(c)), fmt({ v: f.voices, c: f.calls }));
    await g.step(150);
    const s2 = await g.info();
    console.log('   2.5 שנ׳ אחרי', fmt({ pos: s2.pos, choice: s2.choice, retry: s2.retry }));
    if (s2.choice) await retryKey(g); else { await g.tap('KeyG'); await g.step(120); }
    const z = await sanity(g, { x: 2500, z: 3191 });
    console.log('   אחרי 1/G', fmt(z));
    ok('m08 אחרי "נתפסת": ממשיכים מ-s1 ליד תחנת הדלק', z.step === 'm08.s1' && z.fromRef < 300, fmt(z));
    await g.ev(() => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); });
  }
  // ===== ד: הקפה איטית ×2 → מהירה =====
  if (run('d')) {
    console.log('ד: הקפה איטית');
    let a = await forceStep(2, GARAGE);
    // ההתקנה (s3): נוסעים למוסך ומחכים
    a = await (async () => { for (let k = 0; k < 30; k++) { const i = await g.info(); if (i.a && i.a.step === 'm08.s4') return i.a; if (i.a && i.a.target && i.a.phase === 'go') await driveTo(g, { x: i.a.target[0], z: i.a.target[1] }, { slowEnd: true }); await g.step(120); } return (await g.info()).a; })();
    console.log('   s4:', fmt(a));
    const ck = (await g.info()).pos;
    // לקו הזינוק: G (קפיצה) כמו שחקן
    await g.markEvents(); await g.seen();
    const r1 = await lap(13);
    const f1 = await failInfo('הקפה 1');
    ok('m08 הקפה איטית: "לא מספיק מהר"', f1.failed.some((x) => x.code === 'slow' && x.reason === 'לא מספיק מהר'), fmt({ f: f1.failed, fin: f1.fin }));
    ok('m08 הקפה איטית: הודעה + שבתאי (m08.17) + חלון', f1.toasts.some((t) => /השדרוג של שבתאי — נכשלה: לא מספיק מהר/.test(t)) && (f1.voices.includes('m08.17') || f1.calls.some((c) => /לא עמדנו בזמן/.test(c))) && /לנסות שוב/.test(f1.choice || ''), fmt({ t: f1.toasts, v: f1.voices, c: f1.calls, ch: f1.choice }));
    await g.shot('m08_d_slow');
    await retryKey(g);
    const z1 = await sanity(g, TRACK);
    const zg = await sanity(g, { x: ck[0], z: ck[2] });
    console.log('   אחרי 1', fmt(z1), 'מנקודת הביקורת (המוסך):', zg.fromRef);
    ok('m08 נסה שוב: לקו הזינוק של ההקפה (לא 2 ק"מ ממנו)', z1.step === 'm08.s4' && z1.fromRef < 300, `מרחק מהמסלול ${z1.fromRef} מ' · "${z1.obj}"`);
    ok('m08 נסה שוב: רכב שלם, על כביש', z1.ok, fmt(z1));
    await g.shot('m08_d_retry');
    // הקפה איטית שוב → 1
    await g.markEvents(); await g.seen();
    await lap(13);
    const f2 = await failInfo('הקפה 2');
    ok('m08 הקפה איטית שנייה → נכשלת שוב עם חלון', f2.failed.length === 1 && /לנסות שוב/.test(f2.choice || ''), fmt(f2.failed));
    await retryKey(g);
    // הקפה מהירה ברכב ספורט (שחקן שרוצה לעמוד בזמן)
    await g.ev(() => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), v = V.get(P.vehicle()); window.__sport = V.spawn('sport', { x: v.x + Math.cos(v.heading) * 5, z: v.z + Math.sin(v.heading) * 5, heading: v.heading }, { driver: 'none' }); T.step(5); });
    await walkIn(g, await g.ev(() => window.__sport));
    await g.markEvents(); await g.seen();
    let done = false;
    for (let k = 0; k < 2 && !done; k++) {
      await lap(40, { boost: true, minRace: 14 });
      const f3 = await failInfo('הקפה מהירה ' + k);
      done = await g.ev(() => window.__TC3D.api('missions').isDone('m08'));
      if (!done && f3.choice) await retryKey(g);
    }
    ok('m08 אחרי שני "נסה שוב" — הושלמה (הקפה מתחת ל-95)', done);
  }
  // ===== ה: 0:00 באמצע ההקפה; F באמצע =====
  if (run('e')) {
    console.log('ה: השעון ב-0:00 / F באמצע ההקפה');
    await g.ev(() => { const T = window.__TC3D, M = T.api('missions'); if (M.isDone('m08')) return; });
    const done8 = await g.ev(() => window.__TC3D.api('missions').isDone('m08'));
    if (!done8) {
      await forceStep(3, TRACK);
      await lap(18, { until: (s) => s.a && s.a.phase === 'run' && /נקודה 3\//.test(s.a.obj) });
      await g.markEvents(); await g.seen();
      await g.tap('KeyF'); await g.step(120);
      const s1 = await g.info();
      console.log('   F:', fmt({ mode: s1.mode, a: s1.a }));
      ok('m08 F באמצע ההקפה: "היכנס לרכב (F)"', /היכנס לרכב/.test((s1.a && s1.a.obj) || ''), s1.a && s1.a.obj);
      // 100 שנ' ברגל — השעון עובר 0:00
      for (let k = 0; k < 10; k++) await g.step(600);
      const s2 = await g.info();
      const f = await failInfo('100 שנ׳ ברגל');
      console.log('   ', fmt({ a: s2.a, failed: f.failed }));
      const vid = await g.ev(() => { const T = window.__TC3D, p = T.api('player').position(); return T.api('vehicles').nearest(p.x, p.z, 15, (o) => o.driver !== 'ai'); });
      await walkIn(g, vid);
      await g.step(120);
      const s3 = await g.info();
      console.log('   ברכב אחרי 100 שנ׳', fmt(s3.a), s3.objective);
      ok('m08 אחרי 95 שנ׳: המשימה עדיין רצה עם "0:00" (לא נכשלת עד קו הסיום)', s3.a && /0:00/.test(s3.a.obj), s3.a && s3.a.obj);
      const r = await lap(20);
      const f2 = await failInfo('סוף ההקפה');
      ok('m08 0:00 → נכשלת רק כשמסיימים את ההקפה ("לא מספיק מהר")', f2.failed.some((x) => x.code === 'slow'), fmt(f2.failed));
      if (f2.choice) await retryKey(g, 'Digit2');
    }
  }
} catch (e) {
  console.error(e);
  ok('בלי חריגה', false, e.message);
}
const se = await g.ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')));
ok('אין שגיאות מערכת', !se.length, se.join(' | '));
ok('אין שגיאות בקונסול', !g.errors.length, g.errors.slice(0, 3).join(' | '));
await g.close();
console.log(`\n${R.filter((r) => r.ok).length}/${R.length} עברו · צילומים ב-${OUT}`);
