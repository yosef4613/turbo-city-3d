// m06 "שוקי מאתגר" — דרכי הכישלון במירוץ בטיילת, ו"נסה שוב".
// א. הפסד (mustWin): נוסעים לאט, שוקי מגיע ראשון → "לא הגעת ראשון" + השורה של שוקי (m06.14) → 1 → איפה, איזה רכב, יריב אחד.
// ב. הפסד שני ברצף → 1 שוב (נסה שוב פעמיים) → ניצחון (רכב ספורט — "אל תביא את הטנדר", כמו שחקן) → mission:completed.
// ג. יציאה מהרכב (F) באמצע המירוץ: מה קורה ליריב ולמטרה; חזרה לרכב (F) וממשיכים.
// ד. הרכב נהרס באמצע המירוץ (setDamageMul 5 + נגיחות במקלדת) → האם המשימה נכשלת ("הרכב הושבת")?
// ה. נפילה למים ליד הטיילת באמצע המירוץ → האם נכשלת? מה מצב השחקן?
// ו. נטישה: נוסעים 1.5 ק"מ הרחק מהמירוץ — מה קורה?
// שימוש: node tests/chapters/ch2/fail/m06_race.mjs [a|b|c|d|e|f ...]   (בלי ארגומנט — הכול)
import { open, reach, startByG, play, retryKey, sanity, bot, driveTo, approach, ram, faceWater, passTalks, fmt, OUT } from './lib.mjs';

const want = process.argv.slice(2).filter((a) => /^[a-f]$/.test(a));
const run = (k) => !want.length || want.includes(k);
const R = [];
const ok = (name, cond, info = '') => { R.push({ name, ok: !!cond, info }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

const g = await open('?test&rstill&keys&nosave&tod=12');
await bot(g);
// היריבים: כל רכב AI שהמשימה יצרה (נרשם ב-lib — עטיפה של vehicles.spawn); חיים = עדיין קיימים
const rivals = { all: () => g.ev(() => window.__aiSpawned.map((x) => x.id)) };
async function trackRivals() {
  return g.ev(() => window.__aiSpawned.map((x) => x.id).filter((id) => window.__TC3D.api('vehicles').get(id)));
}
// עד שלב המירוץ (gather) — מ-m06 זמינה, ברכב שקיבלנו
async function toRace(car = null) {
  await reach(g, 'm06', { car });
  // ליד הקצה הצפוני של הטיילת (קיצור: טלפורט 150 מ' לפני היעד, ומשם נהיגה)
  await startByG(g, 'm06');
  let a = await passTalks(g);
  if (a && a.type === 'drive_to' && a.target) { await approach(g, { x: a.target.x, z: a.target.z }, { back: 150 }); a = await passTalks(g); }
  // אחרי ביטול (abort) G ממשיך משלב המירוץ — מקום השחקן הנוכחי; מתקרבים לקו הזינוק
  if (a && a.type === 'race' && a.target && Math.hypot(a.target.x - (await g.info()).pos[0], a.target.z - (await g.info()).pos[2]) > 300) await approach(g, { x: a.target.x, z: a.target.z }, { back: 150, drive: false });
  return g.info();
}
// משחק את המירוץ עד הכישלון/ההצלחה במהירות נתונה
async function race(speed, o = {}) {
  const r = await play(g, { raceSpeed: speed, speed: 16, boost: !!o.boost, minRace: o.minRace || Math.min(12, speed), log: o.log, maxIter: 200, raceN: o.N || (speed < 20 ? 16 : 8), N: 12 });
  return r;
}
async function failInfo(label) {
  const seen = await g.seen();
  const evs = await g.events('mission:failed|mission:completed|race:finished|audio:voice-start|ui:phone-message');
  const s = await g.info();
  const failed = evs.filter((e) => e.type === 'mission:failed');
  const voices = evs.filter((e) => e.type === 'audio:voice-start').map((e) => e.p.lineId).filter(Boolean);
  const out = { failed: failed.map((e) => e.p), finished: evs.filter((e) => e.type === 'race:finished').map((e) => e.p), voices, toasts: seen.filter((x) => x.k === 'toast' && /נכשל|נסה|נתפס|הושבת|ראשון/.test(x.s)).map((x) => x.s), phone: seen.filter((x) => x.k === 'msg' || x.k === 'call').map((x) => x.s.slice(0, 70)), choice: s.choice, retry: s.retry, pos: s.pos };
  console.log(`   [${label}]`, fmt(out));
  return out;
}

try {
  // ===== ג: F באמצע המירוץ =====
  if (run('c')) {
    console.log('ג: יציאה מהרכב באמצע המירוץ');
    await toRace();
    await play(g, { raceSpeed: 20, until: (s) => s.a && s.a.phase === 'run' && /נקודה 2\//.test(s.a.obj) });
    const a0 = await g.info();
    const rv0 = await trackRivals();
    await g.ev(() => { window.__TC3D.step(1); });
    await g.tap('KeyF');
    await g.step(240);
    const a1 = await g.info();
    const rpos = await g.ev((ids) => ids.map((id) => { const v = window.__TC3D.api('vehicles').get(id); return v && [Math.round(v.x), Math.round(v.z), Math.round(Math.abs(v.speed) * 3.6)]; }), rv0);
    await g.step(600);
    const a2 = await g.info();
    const rpos2 = await g.ev((ids) => ids.map((id) => { const v = window.__TC3D.api('vehicles').get(id); return v && [Math.round(v.x), Math.round(v.z), Math.round(Math.abs(v.speed) * 3.6), +v.damage.toFixed(2)]; }), rv0);
    console.log('   לפני F', fmt(a0.a), '\n   אחרי F', fmt({ mode: a1.mode, a: a1.a, rival: rpos }), '\n   +10 שנ׳', fmt({ a: a2.a, rival: rpos2 }));
    ok('m06 F באמצע: מטרה "היכנס לרכב (F)"', /היכנס לרכב/.test((a1.a && a1.a.obj) || ''), a1.a && a1.a.obj);
    await g.shot('m06_c_onfoot');
    // חוזרים לרכב
    const r = await play(g, { raceSpeed: 15, minRace: 10, maxIter: 200, raceN: 16, N: 12 });
    const f = await failInfo('אחרי F');
    ok('m06 F באמצע → חזרה לרכב → המירוץ ממשיך עד הסוף', f.failed.length || f.finished.length, fmt({ why: r.why, f: f.failed, fin: f.finished }));
    if (f.choice) await retryKey(g, 'Digit2');
  }
  // ===== ד: רכב הרוס באמצע המירוץ =====
  if (run('d')) {
    console.log('ד: הרכב הושבת באמצע המירוץ');
    await toRace();
    await play(g, { raceSpeed: 20, until: (s) => s.a && s.a.phase === 'run' && /נקודה 2\//.test(s.a.obj) });
    await g.markEvents(); await g.seen();
    await g.ev(() => { const T = window.__TC3D; T.api('vehicles').setDamageMul(T.api('player').vehicle(), 5); });
    await ram(g, { rounds: 14, label: 'ד', until: () => { const T = window.__TC3D, v = T.api('vehicles').get(T.api('player').vehicle()); return v && v.damage >= 0.999; } });
    await g.step(60 * 8);
    const s = await g.info();
    const f = await failInfo('הרכב הושבת');
    console.log('   מצב', fmt(s));
    ok('m06 רכב הרוס: המשימה נכשלת "הרכב הושבת" + "נסה שוב"', f.failed.some((x) => x.code === 'wrecked') && /לנסות שוב/.test(f.choice || ''), fmt({ failed: f.failed, active: s.a && s.a.obj, dmg: s.dmg, toasts: (await g.seen()).map((x) => x.s) }));
    await g.shot('m06_d_wrecked');
    // מה השחקן יכול לעשות: F ולקחת רכב אחר
    const p0 = await g.info();
    for (let k = 0; k < 3; k++) { await g.page.keyboard.down('KeyW'); await g.step(60); await g.page.keyboard.up('KeyW'); }
    const p1 = await g.info();
    console.log('   W 3 שנ׳ ברכב ההרוס: ', p0.pos, '→', p1.pos, p1.kmh, 'קמ"ש');
    if (s.a) { await g.ev(() => window.__TC3D.api('missions').abort()); await g.step(30); }
    if (f.choice) await retryKey(g, 'Digit2');
  }
  // ===== ה: מים =====
  if (run('e')) {
    console.log('ה: נפילה למים באמצע המירוץ');
    await toRace();
    await play(g, { raceSpeed: 20, until: (s) => s.a && s.a.phase === 'run' && /נקודה 2\//.test(s.a.obj) });
    await g.markEvents(); await g.seen();
    const w = await faceWater(g, { back: 40, maxD: 400 });
    console.log('   מים', fmt(w));
    await g.page.keyboard.down('KeyW'); for (let k = 0; k < 12; k++) await g.step(30); await g.page.keyboard.up('KeyW');
    const sw = await g.info();
    console.log('   במים', fmt(sw));
    await g.step(60 * 15);
    const s = await g.info();
    const f = await failInfo('מים');
    console.log('   אחרי 15 שנ׳', fmt(s));
    ok('m06 נפילה למים: המשימה נכשלת "הרכב הושבת" + "נסה שוב"', f.failed.some((x) => x.code === 'wrecked') && /לנסות שוב/.test(f.choice || ''), fmt({ failed: f.failed, wet: s.wet, dmg: s.dmg, a: s.a && s.a.obj }));
    await g.shot('m06_e_water');
    // השחקן מנסה לצאת (F) וללכת
    await g.tap('KeyF'); await g.step(120);
    const s2 = await g.info();
    // כל מה ששחקן ינסה: W, ‏A/D (סיבוב), ‏S, ‏Shift (ריצה), ‏Space (קפיצה) — 3 שנ' כל אחד
    const tries = [];
    for (const keys of [['KeyW'], ['KeyA', 'KeyW'], ['KeyD', 'KeyW'], ['KeyS'], ['ShiftLeft', 'KeyW'], ['Space', 'KeyW']]) {
      for (const k of keys) await g.page.keyboard.down(k);
      await g.step(180);
      for (const k of keys) await g.page.keyboard.up(k);
      const q = await g.info(); tries.push(keys.join('+') + '→' + q.pos[0] + ',' + q.pos[2] + (q.water ? ' מים' : ''));
    }
    const s3 = await g.info();
    console.log('   F במים:', fmt({ mode: s2.mode, pos: s2.pos, water: s2.water }), '→ ניסיונות', tries.join(' | '), fmt({ mode: s3.mode, pos: s3.pos, water: s3.water, a: s3.a && s3.a.obj }));
    ok('m06 ברגל במים: אפשר לצאת מהמים (לא תקוע)', !s3.water, tries.join(' | '));
    // F שוב — חזרה לרכב הטבוע
    await g.tap('KeyF'); await g.step(150);
    await g.page.keyboard.down('KeyW'); await g.step(180); await g.page.keyboard.up('KeyW');
    const s4 = await g.info();
    console.log('   F + W ברכב הטבוע:', fmt({ mode: s4.mode, pos: s4.pos, kmh: s4.kmh, water: s4.water }));
    await g.shot('m06_e_water_foot');
    if (s.a || s3.a) { await g.ev(() => window.__TC3D.api('missions').abort()); await g.step(30); }
    if (f.choice) await retryKey(g, 'Digit2');
  }
  // ===== ו: נטישה =====
  if (run('f')) {
    console.log('ו: נוסעים הרחק מהמירוץ');
    await toRace();
    await play(g, { raceSpeed: 20, until: (s) => s.a && s.a.phase === 'run' && /נקודה 2\//.test(s.a.obj) });
    await g.markEvents(); await g.seen();
    const r = await driveTo(g, { x: 1414, z: 2185 }, { speed: 22, ignoreStep: true, max: 60 * 200 });
    await g.step(60 * 60);
    const s = await g.info();
    const f = await failInfo('נטישה');
    console.log('   במוסך אחרי עוד דקה:', fmt(s));
    ok('m06 נטישה (1.5 ק"מ, דקה): המשימה עדיין פעילה בלי כישלון/אזהרה', s.a && !f.failed.length, fmt({ a: s.a, failed: f.failed }));
    // האם אפשר לבטל? הטלפון → "צוות טורבו"
    await g.tap('KeyP'); await g.step(30);
    const ph = await g.ev(() => (document.querySelector('.phone, .ph, [class*=phone]') || {}).innerText || '');
    console.log('   טלפון:', ph.replace(/\s+/g, ' ').slice(0, 300));
    await g.tap('Escape'); await g.step(10);
  }
  // א+ב בסוף (ב מסיים את m06)
  // ===== א =====
  if (run('a') || run('b')) {
    console.log('א: הפסד במירוץ');
    const s0 = await toRace();
    console.log('   לפני המירוץ', fmt(s0));
    await g.markEvents(); await g.seen();
    const r1 = await race(15, { minRace: 10 });
    console.log('   סוף', r1.why, fmt(r1.s.a), r1.s.choice);
    const f1 = await failInfo('הפסד 1');
    ok('m06 הפסד: mission:failed "לא הגעת ראשון"', f1.failed.some((f) => f.reason === 'לא הגעת ראשון'), fmt(f1.failed));
    ok('m06 הפסד: הודעה בעברית עם הסיבה', f1.toasts.some((t) => /שוקי מאתגר — נכשלה: לא הגעת ראשון/.test(t)), f1.toasts.join(' | '));
    ok('m06 הפסד: שורת ה-fail של שוקי (m06.14)', f1.voices.includes('m06.14') || f1.phone.some((p) => /האורות האחוריים/.test(p)), fmt({ v: f1.voices, p: f1.phone }));
    ok('m06 הפסד: חלון "לנסות שוב?"', /לנסות שוב/.test(f1.choice || ''), f1.choice);
    await g.shot('m06_a_lost');
    const alive0 = await trackRivals();
    const old = await rivals.all();
    const s1 = await retryKey(g);
    const z1 = await sanity(g, { x: 912, z: 1420 });
    const alive1 = await trackRivals();
    const oldAlive = await g.ev((ids) => ids.filter((id) => window.__TC3D.api('vehicles').get(id)), old);
    console.log('   אחרי 1:', fmt(z1), 'יריבים חיים אחרי הכישלון', alive0.length, '· אחרי נסה שוב', alive1.length, '· ישנים', oldAlive.length);
    ok('m06 נסה שוב (1): חוזר לשלב המירוץ — קו הזינוק / ספירה מחדש', z1.step === 'm06.s3' && (z1.phase !== 'run' || /נקודה 1\//.test(z1.obj)), fmt({ step: z1.step, phase: z1.phase, obj: z1.obj }));
    ok('m06 נסה שוב: מקום הגיוני (כביש, לא מים, לא הפוך, עד 300 מ׳ מתחילת המירוץ)', z1.mode === 'drive' && !z1.water && Math.abs(z1.roll) < 30 && z1.fromRoadCenter < 9 && z1.fromRef < 300, fmt(z1));
    ok('m06 נסה שוב: הרכב שלם (נזק 0)', (z1.dmg || 0) < 0.01, 'נזק ' + z1.dmg);
    ok('m06 נסה שוב: היריב מהניסיון הקודם נעלם, יריב אחד בלבד', oldAlive.length === 0 && alive1.length <= 1, fmt({ oldAlive, alive1 }));
    ok('m06 נסה שוב: החלון נסגר', !z1.choice);
    await g.shot('m06_a_retry');
    if (run('b')) {
      // ===== ב: הפסד שני → 1 → ניצחון ברכב ספורט =====
      console.log('ב: הפסד שני ברצף');
      await g.markEvents(); await g.seen();
      const r2 = await race(15, { minRace: 10 });
      const al = await trackRivals();
      const f2 = await failInfo('הפסד 2');
      ok('m06 הפסד שני: נכשלה שוב עם חלון', f2.failed.length === 1 && /לנסות שוב/.test(f2.choice || ''), fmt(f2.failed));
      ok('m06 הפסד שני: יריב אחד בלבד במירוץ השני', al.length <= 1, 'חיים בסוף: ' + al.length);
      const s2 = await retryKey(g);
      const z2 = await sanity(g, { x: 912, z: 1420 });
      ok('m06 נסה שוב פעמיים: שוב בקו הזינוק, על הכביש', z2.step === 'm06.s3' && (z2.phase !== 'run' || /נקודה 1\//.test(z2.obj)) && z2.mode === 'drive' && !z2.water && z2.fromRef < 300, fmt(z2));
      // ניצחון: מחליפים לרכב ספורט (שחקן אמיתי — לוקח רכב מהיר; "אל תביא את הטנדר")
      await g.ev(() => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), v = V.get(P.vehicle()); const id = V.spawn('sport', { x: v.x + Math.cos(v.heading) * 5, z: v.z + Math.sin(v.heading) * 5, heading: v.heading }, { driver: 'none' }); T.step(5); window.__sport = id; });
      const sid = await g.ev(() => window.__sport);
      const { walkIn } = await import('./lib.mjs');
      await walkIn(g, sid);
      await g.markEvents(); await g.seen();
      const r3 = await race(44, { boost: true, minRace: 14 });
      const f3 = await failInfo('ניסיון 3');
      const evs = await g.events('mission:completed');
      const done = await g.ev(() => window.__TC3D.api('missions').isDone('m06'));
      ok('m06 אחרי שני "נסה שוב" — המשימה הושלמה', done, fmt({ why: r3.why, failed: f3.failed, finished: f3.finished }));
      if (!done && f3.choice) console.log('   (הבוט הפסיד גם ברכב ספורט)');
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
