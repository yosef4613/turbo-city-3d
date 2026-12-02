// החלון "לנסות שוב?" — במקלדת ועכבר אמיתיים, על כישלון אמיתי וזול: m07 "נגמר הזמן" (150 שנ' אחרי האיסוף, עומדים).
// 1. "1" פעמיים מהר · 2. Enter פעמיים מהר (בעמידה) · 3. לחיצה כפולה בעכבר על "נסה שוב" · 4. "2" (לא עכשיו) ואז G
// 5. לא עונים 21 שנ' → נסגר → G · 6. נוסעים 160 מ' → נסגר → G · 7. G במקום 1 (והקשה כפולה על G)
// בכל אחד: משימה אחת פעילה (mission:started אחד), בשלב ההסעה, ליד השוק, ברכב שלם, בלי חלון שנשאר, ואפשר להמשיך.
// שימוש: node tests/chapters/ch2/fail/retry_choice.mjs [1..7]
import { open, reach, startByG, retryKey, sanity, bot, driveTo, approach, passTalks, fmt, OUT } from './lib.mjs';

const want = process.argv.slice(2).filter((a) => /^[1-7]$/.test(a));
const run = (k) => !want.length || want.includes(String(k));
const R = [];
const ok = (name, cond, info = '') => { R.push({ name, ok: !!cond, info }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const MARKET = { x: 1335, z: 1832 };

const g = await open('?test&rstill&keys&nosave&tod=12', { w: 640, h: 360 });
await bot(g);

async function toDeliver() {
  const s = await g.info();
  if (!s.a || s.a.id !== 'm07') {
    if (!(await g.ev(() => window.__TC3D.api('missions').available().some((a) => a.id === 'm07')))) await reach(g, 'm07');
    await g.tap('KeyG'); await g.step(10);
  }
  let a = await passTalks(g);
  if (a && a.type === 'drive_to') { await approach(g, MARKET, { back: 150 }); a = await passTalks(g); }
  for (let k = 0; k < 6; k++) {
    const i = await g.info();
    if (i.a && i.a.phase === 'drop') break;
    if (i.a && i.a.target) await driveTo(g, { x: i.a.target[0], z: i.a.target[1] }, { slowEnd: true, speed: 8 });
    await g.step(30);
  }
  return g.info();
}
// כישלון אמיתי: עומדים עד שהזמן נגמר
async function failByTime() {
  const s = await toDeliver();
  if (!s.a || s.a.phase !== 'drop') throw new Error('לא הגענו לשלב ההסעה: ' + fmt(s.a));
  for (let k = 0; k < 16; k++) { await g.step(600); if ((await g.info()).choice) break; }
  const s2 = await g.info();
  if (!s2.choice) throw new Error('אין חלון אחרי 160 שנ׳: ' + fmt(s2));
  await g.markEvents(); await g.seen();
  return s2;
}
async function after(label, { expectActive = true } = {}) {
  const evs = await g.events('mission:started|mission:failed');
  const z = await sanity(g, MARKET);
  const started = evs.filter((e) => e.type === 'mission:started').length;
  console.log(`   [${label}]`, fmt({ started, z }));
  return { started, z };
}

try {
  if (run(1)) {
    console.log('1: "1" פעמיים מהר');
    await failByTime();
    await g.page.keyboard.press('Digit1'); await g.page.keyboard.press('Digit1');
    await g.step(180);
    const r = await after('1+1');
    ok('"1" פעמיים: התחלה אחת, בשלב ההסעה ליד השוק, רכב שלם, החלון סגור', r.started === 1 && r.z.step === 'm07.s3' && r.z.fromRef < 120 && r.z.ok && !r.z.choice, fmt(r));
  }
  if (run(2)) {
    console.log('2: Enter פעמיים מהר (בעמידה)');
    await failByTime();
    const m0 = (await g.info()).mode;
    await g.page.keyboard.press('Enter'); await g.step(2); await g.page.keyboard.press('Enter');
    await g.step(180);
    const r = await after('Enter+Enter');
    ok('Enter פעמיים: "נסה שוב" נבחר פעם אחת', r.started === 1 && r.z.step === 'm07.s3', fmt({ started: r.started, step: r.z.step }));
    ok('Enter פעמיים: השחקן נשאר ברכב (ה-Enter השני לא מוציא אותו)', r.z.mode === 'drive', `לפני: ${m0} · אחרי: ${r.z.mode}`);
    await g.shot('choice_2_enter');
    if (r.z.mode !== 'drive') {
      const vid = await g.ev(() => { const T = window.__TC3D, p = T.api('player').position(); return T.api('vehicles').nearest(p.x, p.z, 10, (o) => o.driver !== 'ai'); });
      await g.tap('KeyF'); await g.step(150);
    }
    // Enter אחד בלבד
    await failByTime();
    await g.page.keyboard.press('Enter'); await g.step(180);
    const r1 = await after('Enter אחד');
    ok('Enter אחד (בעמידה): בוחר "נסה שוב" ונשאר ברכב', r1.started === 1 && r1.z.mode === 'drive', fmt({ started: r1.started, mode: r1.z.mode, choice: r1.z.choice }));
    if (r1.z.mode !== 'drive') { await g.tap('KeyF'); await g.step(150); }
  }
  if (run(3)) {
    console.log('3: לחיצה כפולה בעכבר על "נסה שוב"');
    await failByTime();
    const box = await g.page.locator('.choice.on .btn').first().boundingBox();
    if (!box) throw new Error('אין כפתור');
    await g.page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
    await g.step(180);
    const r = await after('dblclick');
    ok('לחיצה כפולה: התחלה אחת, ליד השוק, רכב שלם, החלון סגור', r.started === 1 && r.z.step === 'm07.s3' && r.z.fromRef < 120 && r.z.ok && !r.z.choice, fmt(r));
  }
  if (run(4)) {
    console.log('4: "2" (לא עכשיו) ואז G');
    await failByTime();
    const p0 = (await g.info()).pos;
    await g.tap('Digit2'); await g.step(60);
    const s1 = await g.info();
    ok('"2": החלון נסגר, המשימה לא פעילה, אבל זמינה', !s1.choice && !s1.a && s1.avail.includes('m07'), fmt({ choice: s1.choice, a: s1.a, avail: s1.avail, retry: s1.retry }));
    await g.step(60 * 30);
    await g.tap('KeyG'); await g.step(120);
    const r = await after('2 → G');
    ok('"2" → G: המשימה חוזרת משלב ההסעה (לא מההתחלה)', r.z.step === 'm07.s3', fmt(r.z));
    ok('"2" → G: במקום שבו עומדים (קרוב לשוק), רכב שלם', r.z.fromRef < 150 && r.z.ok, fmt(r.z));
  }
  if (run(5)) {
    console.log('5: לא עונים');
    await failByTime();
    await g.step(60 * 21);
    const s1 = await g.info();
    ok('לא עונים 21 שנ׳: החלון נסגר לבד', !s1.choice, s1.choice);
    ok('לא עונים: המשימה עדיין זמינה (G)', s1.avail.includes('m07'), fmt(s1.avail));
    await g.tap('KeyG'); await g.step(120);
    const r = await after('timeout → G');
    ok('לא עונים → G: ממשיכים משלב ההסעה', r.z.step === 'm07.s3' && r.z.ok, fmt(r.z));
  }
  if (run(6)) {
    console.log('6: נוסעים 160 מ׳ מהמקום');
    await failByTime();
    const p0 = (await g.info()).pos;
    // נוסעים לאורך הכביש (מקלדת) 200 מ'
    const pts = (await import('./lib.mjs')).roadPath({ x: p0[0], z: p0[2] }, { x: 1414, z: 2185 });
    await g.ev(([x, z]) => { window.__far = () => { const T = window.__TC3D, v = T.api('vehicles').get(T.api('player').vehicle()); return v && Math.hypot(v.x - x, v.z - z) > 170; }; }, [p0[0], p0[2]]);
    await g.ev(([pts]) => window.__bot.drive(pts, { speed: 14, ignoreStep: true, untilFn: '__far' }), [pts]);
    const s1 = await g.info();
    const d = Math.round(Math.hypot(s1.pos[0] - p0[0], s1.pos[2] - p0[2]));
    ok(`נסיעה ${d} מ׳: החלון נסגר, המשימה זמינה`, !s1.choice && s1.avail.includes('m07'), fmt({ choice: s1.choice, avail: s1.avail }));
    await g.tap('KeyG'); await g.step(120);
    const r = await after('left → G');
    ok('נסיעה → G: ממשיכים משלב ההסעה', r.z.step === 'm07.s3', fmt(r.z));
  }
  if (run(7)) {
    console.log('7: G במקום 1, ו-G כפול');
    await failByTime();
    await g.page.keyboard.press('KeyG'); await g.step(1); await g.page.keyboard.press('KeyG');
    await g.step(180);
    const r = await after('G+G');
    ok('G (נסה שוב) ו-G נוסף: התחלה אחת, ליד השוק, רכב שלם', r.started === 1 && r.z.step === 'm07.s3' && r.z.fromRef < 120 && r.z.ok && !r.z.choice, fmt(r));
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
