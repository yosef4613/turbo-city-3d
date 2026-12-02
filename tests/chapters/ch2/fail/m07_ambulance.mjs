// m07 "שמואל באמבולנס" — deliver ‏patient, ‏150 שנ', ‏maxDamage 25. דרכי הכישלון ו"נסה שוב".
// א. נגמר הזמן (150 שנ' אחרי האיסוף, עומדים במקום) → "נגמר הזמן" + שמואל (m07.16) → 1 → איפה, רכב, שעון חדש.
// ב. (אחרי א, ברצף) המטופל נפגע — 2–3 נגיחות בבניין במקלדת → "המטען נפגע"? → 1 → נזק הרכב, נוחות 100%.
// ג. יציאה מהרכב (F) באמצע ההסעה: המטרה, השעון, כשהזמן נגמר ברגל; חזרה לרכב.
// ד. החלפת רכב באמצע (F → רכב אחר → F): האם המטופל "עובר" איתך?
// ה. נפילה למים עם המטופל: מה קורה (כישלון? "הרכב הושבת"?), ו-1.
// ו. משטרה: כוכבים → "נתפסת" באמצע ההסעה → החלון, מטה המשטרה, G.
// ז. בסוף — משחקים עד ההצלחה (נהיגה עדינה) → mission:completed.
// שימוש: node tests/chapters/ch2/fail/m07_ambulance.mjs [a b c d e f g]
import { open, reach, startByG, play, retryKey, sanity, bot, driveTo, approach, ram, faceWater, passTalks, walkIn, waitFor, fmt, OUT } from './lib.mjs';

const want = process.argv.slice(2).filter((a) => /^[a-g]$/.test(a));
const run = (k) => !want.length || want.includes(k);
const R = [];
const ok = (name, cond, info = '') => { R.push({ name, ok: !!cond, info }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const MARKET = { x: 1335, z: 1832 };

const g = await open('?test&rstill&keys&nosave&tod=12');
await bot(g);

async function failInfo(label) {
  const seen = await g.seen();
  const evs = await g.events('mission:failed|mission:completed|audio:voice-start');
  const s = await g.info();
  const out = { failed: evs.filter((e) => e.type === 'mission:failed').map((e) => e.p), done: evs.some((e) => e.type === 'mission:completed'), voices: evs.filter((e) => e.type === 'audio:voice-start').map((e) => e.p.lineId).filter(Boolean), toasts: seen.filter((x) => x.k === 'toast' && /נכשל|נסה|נתפס|הושבת|נפגע|זמן/.test(x.s)).map((x) => x.s), calls: seen.filter((x) => x.k === 'call' || x.k === 'msg').map((x) => x.s.slice(0, 60)), choice: s.choice, retry: s.retry, pos: s.pos, dmg: s.dmg };
  console.log(`   [${label}]`, fmt(out));
  return out;
}
// עד שלב ההסעה (deliver) — אחרי השיחה בשוק; pickup=true: גם אוספים את המטופל (עוצרים לידו)
async function toDeliver({ pickup = true, car = null } = {}) {
  const s = await g.info();
  if (!s.a || s.a.id !== 'm07') {
    await reach(g, 'm07', { car });
    await startByG(g, 'm07');
  }
  let a = await passTalks(g);
  if (a && a.type === 'drive_to') { await approach(g, MARKET, { back: 200 }); a = await passTalks(g); }
  if (pickup) {
    for (let k = 0; k < 6; k++) {
      const i = await g.info();
      if (i.a && i.a.phase === 'drop') break;
      if (i.a && i.a.target) await driveTo(g, { x: i.a.target[0], z: i.a.target[1] }, { slowEnd: true, speed: 8 });
      await g.step(30);
    }
  }
  return g.info();
}
async function deliverState() {
  return g.ev(() => { const a = window.__TC3D.api('missions').active(); return a && { step: a.stepId, phase: a.phase, tl: a.timeLeft, obj: a.objective }; });
}

try {
  // ===== א: נגמר הזמן =====
  if (run('a') || run('b')) {
    console.log('א: נגמר הזמן');
    const s0 = await toDeliver();
    console.log('   אחרי האיסוף', fmt(await deliverState()), fmt(s0.pos));
    ok('m07 איסוף: שלב drop עם שעון 150', s0.a && s0.a.phase === 'drop' && s0.a.tl > 140, fmt(s0.a));
    await g.markEvents(); await g.seen();
    const ckRef = { x: s0.pos[0], z: s0.pos[2] };
    // עומדים: 151 שנ'
    for (let k = 0; k < 16; k++) { await g.step(600); if ((await g.info()).choice) break; }
    const f = await failInfo('זמן');
    ok('m07 זמן: mission:failed "נגמר הזמן"', f.failed.some((x) => x.code === 'time' && x.reason === 'נגמר הזמן'), fmt(f.failed));
    ok('m07 זמן: הודעה בעברית עם הסיבה', f.toasts.some((t) => /שמואל באמבולנס — נכשלה: נגמר הזמן/.test(t)), f.toasts.join(' | '));
    ok('m07 זמן: שורת ה-fail של שמואל (m07.16)', f.voices.includes('m07.16') || f.calls.some((c) => /הכי סוערת/.test(c)), fmt({ v: f.voices, c: f.calls }));
    ok('m07 זמן: חלון "לנסות שוב?"', /לנסות שוב/.test(f.choice || ''), f.choice);
    await g.shot('m07_a_time');
    await retryKey(g);
    const z = await sanity(g, MARKET);
    const d = await deliverState();
    console.log('   אחרי 1', fmt(z), fmt(d));
    ok('m07 נסה שוב (זמן): בשלב ההסעה, איסוף מחדש (או נאסף מיד, שעון מלא), ליד השוק', d && d.step === 'm07.s3' && (d.phase === 'pickup' || (d.phase === 'drop' && d.tl > 140)) && z.fromRef < 120, fmt({ d, from: z.fromRef }));
    ok('m07 נסה שוב (זמן): רכב שלם, על הכביש, לא במים', z.ok, fmt(z));
    await g.shot('m07_a_retry');
    // ===== ב: המטופל נפגע (ברצף אחרי א) =====
    if (run('b')) {
      console.log('ב: המטופל נפגע');
      await toDeliver();
      const t0 = await deliverState();
      ok('m07 אחרי נסה שוב: השעון התחיל מחדש (150)', t0 && t0.tl > 140, fmt(t0));
      await g.markEvents(); await g.seen();
      await ram(g, { rounds: 6, label: 'ב' });
      await g.step(60);
      const f2 = await failInfo('נזק');
      ok('m07 נזק: mission:failed (damage)', f2.failed.some((x) => x.code === 'damage'), fmt(f2.failed));
      ok('m07 נזק: נוסח הסיבה מתאים למטופל (לא "המטען")', f2.failed.some((x) => x.code === 'damage' && !/המטען/.test(x.reason)), fmt(f2.failed.map((x) => x.reason)) + ' · ' + f2.toasts.join(' | '));
      ok('m07 נזק: שורת שמואל + חלון', (f2.voices.includes('m07.16') || f2.calls.some((c) => /סוערת/.test(c))) && /לנסות שוב/.test(f2.choice || ''), fmt({ v: f2.voices, ch: f2.choice }));
      const dm0 = (await g.info()).dmg;
      await retryKey(g);
      const z2 = await sanity(g, MARKET);
      console.log('   אחרי 1', fmt(z2));
      ok('m07 נסה שוב (נזק): ליד השוק, בשלב ההסעה', z2.step === 'm07.s3' && z2.fromRef < 120, fmt(z2));
      ok('m07 נסה שוב (נזק): הרכב שלם (נזק 0)', (z2.dmg || 0) < 0.05, `נזק הרכב לפני: ${dm0} · אחרי: ${z2.dmg}`);
      await toDeliver();
      const t1 = await deliverState();
      ok('m07 נסה שוב (נזק): נוחות 100% ושעון מלא', t1 && /נוחות 100%/.test(t1.obj) && t1.tl > 140, fmt(t1));
    }
  }
  // ===== ג: F באמצע ההסעה =====
  if (run('c')) {
    console.log('ג: יציאה מהרכב באמצע ההסעה');
    await toDeliver();
    await g.step(60 * 10);
    const before = await deliverState();
    await g.markEvents(); await g.seen();
    await g.tap('KeyF'); await g.step(120);
    const s1 = await g.info();
    const d1 = await deliverState();
    console.log('   אחרי F', fmt({ mode: s1.mode, d1 }));
    ok('m07 F: מטרה "היכנס לרכב (F)"', /היכנס לרכב/.test(d1.obj), d1.obj);
    // עומדים ברגל 150 שנ' — נכשלים?
    for (let k = 0; k < 16; k++) await g.step(600);
    const s2 = await g.info();
    const f = await failInfo('ברגל 160 שנ׳');
    ok('m07 F: ברגל אחרי שהזמן נגמר — המשימה נכשלת (נגמר הזמן)', f.failed.length > 0, fmt({ a: s2.a, failed: f.failed }));
    // חוזרים לרכב
    const vid = await g.ev(() => { const T = window.__TC3D, p = T.api('player').position(); return T.api('vehicles').nearest(p.x, p.z, 15, (o) => o.driver !== 'ai'); });
    await walkIn(g, vid); await g.step(60);
    const f3 = await failInfo('חזרה לרכב');
    const s3 = await g.info();
    console.log('   אחרי חזרה לרכב', fmt({ a: s3.a, f3: f3.failed }));
    ok('m07 F: חזרה לרכב אחרי שהזמן נגמר → "נגמר הזמן" מיד', f3.failed.some((x) => x.code === 'time') || f.failed.some((x) => x.code === 'time'), fmt(f3.failed));
    if (s3.choice) await retryKey(g, 'Digit2');
    else if (s3.a) { await g.ev(() => window.__TC3D.api('missions').abort()); await g.step(10); }
  }
  // ===== ד: החלפת רכב =====
  if (run('d')) {
    console.log('ד: החלפת רכב באמצע ההסעה');
    await toDeliver();
    await g.step(60 * 5);
    await g.markEvents(); await g.seen();
    const v0 = (await g.info()).vid;
    await g.tap('KeyF'); await g.step(120);
    const other = await g.ev(() => { const T = window.__TC3D, V = T.api('vehicles'), p = T.api('player').position(); return V.spawn('sedan', { x: p.x + 6, z: p.z + 6, heading: 0 }, { driver: 'none' }); });
    await g.step(5);
    await walkIn(g, other);
    const s1 = await g.info();
    const d1 = await deliverState();
    console.log('   ברכב אחר', fmt({ vid: s1.vid, vtype: s1.vtype, d1 }));
    ok('m07 החלפת רכב: ההסעה ממשיכה ברכב החדש (המטופל "עבר" בלי שום הסבר)', d1 && d1.phase === 'drop' && s1.vid !== v0, fmt(d1));
    await g.ev(() => window.__TC3D.api('missions').abort()); await g.step(10);
  }
  // ===== ה: מים =====
  if (run('e')) {
    console.log('ה: נפילה למים עם המטופל');
    await toDeliver();
    await g.markEvents(); await g.seen();
    const w = await faceWater(g, { back: 35, maxD: 700 });
    console.log('   מים', fmt(w));
    await g.page.keyboard.down('KeyW'); for (let k = 0; k < 12; k++) await g.step(30); await g.page.keyboard.up('KeyW');
    await g.step(60 * 10);
    const s1 = await g.info();
    const f = await failInfo('מים 10 שנ׳');
    console.log('   במים', fmt(s1));
    ok('m07 מים: נכשלת מיד ("הרכב הושבת" / "המטען נפגע") ולא מחכים לשעון', f.failed.length > 0, fmt({ failed: f.failed, wet: s1.wet, a: s1.a && s1.a.obj }));
    await g.shot('m07_e_water');
    let f2 = f;
    if (!f.failed.length) { for (let k = 0; k < 16 && !(await g.info()).choice; k++) await g.step(600); f2 = await failInfo('מים — סוף'); }
    if ((await g.info()).choice) {
      await retryKey(g);
      const z = await sanity(g, MARKET);
      console.log('   אחרי 1', fmt(z));
      ok('m07 נסה שוב אחרי מים: על הכביש ליד השוק, יבש ושלם', z.ok && z.fromRef < 150, fmt(z));
      await g.shot('m07_e_retry');
      await g.ev(() => window.__TC3D.api('missions').abort()); await g.step(10);
    }
  }
  // ===== ו: משטרה =====
  if (run('f')) {
    console.log('ו: נתפסת באמצע ההסעה');
    await toDeliver();
    await g.markEvents(); await g.seen();
    await g.ev(() => window.__TC3D.api('police').setWanted(2, 'qa'));
    const n = await waitFor(g, () => { const T = window.__TC3D; return !!document.querySelector('.choice.on') || !T.api('missions').active(); }, 60 * 200, 30);
    const f = await failInfo('נתפסת');
    ok('m07 נתפסת: mission:failed "נתפסת"', f.failed.some((x) => x.code === 'busted' && x.reason === 'נתפסת'), fmt(f.failed) + ` אחרי ${Math.round(n / 60)} שנ׳`);
    ok('m07 נתפסת: חלון "לנסות שוב?"', /לנסות שוב/.test(f.choice || ''), f.choice);
    const atBust = (await g.info()).pos;
    await g.step(150);
    const s2 = await g.info();
    const d = Math.round(Math.hypot(s2.pos[0] - atBust[0], s2.pos[2] - atBust[2]));
    console.log('   2.5 שנ׳ אחרי:', fmt({ pos: s2.pos, moved: d, choice: s2.choice, retry: s2.retry }));
    ok('m07 נתפסת: החלון "לנסות שוב?" עדיין פתוח אחרי ההעברה למטה המשטרה', !!s2.choice, fmt({ moved: d, choice: s2.choice, retry: s2.retry }));
    await g.shot('m07_f_busted');
    // שחקן לוחץ 1 (אם החלון עוד שם) — אחרת G
    if (s2.choice) await retryKey(g); else { await g.tap('KeyG'); await g.step(120); }
    const z = await sanity(g, MARKET);
    console.log('   אחרי 1/G', fmt(z));
    ok('m07 אחרי "נתפסת": המשימה ממשיכה (שלב ההסעה)', z.step === 'm07.s3', fmt(z));
    ok('m07 אחרי "נתפסת": חוזרים לשוק (נקודת הביקורת), לא נשארים במטה המשטרה', z.fromRef < 150, `מרחק מהשוק ${z.fromRef} מ'`);
  }
  // ===== ז: עד ההצלחה =====
  if (run('g')) {
    console.log('ז: משחקים עד ההצלחה');
    const s = await g.info();
    if (!s.a) { await toDeliver({ pickup: false }); }
    await g.markEvents(); await g.seen();
    let done = false;
    for (let tries = 0; tries < 3 && !done; tries++) {
      const r = await play(g, { speed: 18, N: 10 });
      const f = await failInfo('סוף ' + tries);
      done = await g.ev(() => window.__TC3D.api('missions').isDone('m07'));
      if (!done && f.choice) { console.log('   הבוט נכשל — 1 ושוב'); await retryKey(g); }
    }
    ok('m07 אחרי "נסה שוב" — המשימה הושלמה', done);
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
