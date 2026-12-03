#!/usr/bin/env node
// שימוש: TC3D_DIST=/tmp/ch3/save/dist_nomin node tests/chapters/ch3/save_real.mjs [--only=R1,R5] [--w=640]
//
// שמירה וטעינה במשחק הרגיל (בלי ‎?test, בלי שום וו), כמו שחקן: שמירה שנבנתה ביד (tc3d.save.auto — לפי התדריך) בתחילת
// המשימה/במקום שלה → מסך הפתיחה → "המשך" בעכבר → G/E/F במקלדת עד אמצע השלב → Esc → "שמירה" (תפריט ההשהיה) / הטלפון →
// רענון אמיתי של הדף → "המשך" / "טען משחק" בעכבר → G → בודקים דרך ה-HUD (שורת המטרה, כתוביות, כסף, שעון), כרטיסי ההשהיה,
// צילומים (/tmp/ch3/save/shots/real/), ו-localStorage (שמירה נוספת → resume = השלב הפעיל, readyIn = ההמתנה, done/flags/money).
//  R1 m11.s1 באמצע (שעון 3:00) — גם start.time "morning" מ-17:00     R2 m11.s2 באמצע השיחה → סיום → שמירה אוטומטית → m12 אחרי 10 שנ׳
//  R3 m12 אחרי שושנת הרוח (s3) — הרמז לא אבד                          R4 m12.s5 נחום בסצנה
//  R5 m13 באמצע המרדף + שמירה בטלפון + "טען משחק" במסך הפתיחה          R6 בין m12 ל-m13: שמירה באמצע ה-delay (40)
//  R7 m14: delay (30) → G → הרמפה (s2) → טעינה → s2                    R8 m14.s3 → סיום → שמירה אוטומטית → m15 מיד (delay 0)
//  R9 m15.s2 שבתאי+יוני → סיום הפרק → שמירה אוטומטית (chapter_done=3)
import fs from 'node:fs';
import path from 'node:path';
import { launch, open, waitReady, real, buildSave, saveInfo, checker, OUT, sleep } from './save_lib.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const ONLY = arg('only', '').split(',').filter(Boolean);
const W = +arg('w', 640), H = Math.round(W * 9 / 16);
const SHOTDIR = path.join(OUT, 'shots', 'real');
fs.mkdirSync(SHOTDIR, { recursive: true });
const C = checker();
const browser = await launch();
const table = [];
const P = {
  lookout: { x: 3420, z: 578, heading: 4.87 }, archive: { x: 1871.4, z: 1857.3, heading: 1.51 }, clockFoot: { x: 1479, z: 1755.9 },
  marina: { x: 985.4, z: 1180.7, heading: 3.18 }, market: { x: 1330.6, z: 1861.2, heading: 1.72 }, rampS1: { x: 3330.1, z: 669, heading: 1.57 },
  drawingFoot: { x: 3454.1, z: 680.3 }, garage: { x: 1413.3, z: 2177.9, heading: 1.48 },
};
const OBJ = {
  'm11.s1': /הגע לארכיון/, 'm11.s2': /שמע מה ריבי/, 'm12.s1': /מגדל השעון/, 'm12.s3': /הדרך המפותלת/, 'm12.s5': /קפטן נחום/, 'm12.s6': /עמוד הברזל/,
  'm13.s1': /הרכב האפור/, 'm13.prompt': /לחץ G — מישהו עוקב/, 'm14.s1': /רמפת העפר/, 'm14.s2': /קפוץ מהרמפה/, 'm14.s3': /עמוד המדידה/, 'm15.s1': /למוסך/, 'm15.s2': /שבתאי מפענח/,
};
const INTRO = { m11: /אני בארכיון העירייה/, m13: /אל תסתובב/, m14: /חישבתי\. ליד הכביש/, m15: /יש לך שלושה רמזים/ };

async function session(name, save, fn) {
  if (ONLY.length && !ONLY.includes(name)) return;
  console.log(`\n=== ${name} ===`);
  let g;
  const row = { name, res: [] };
  try {
    g = await open(browser, '', { plant: { 'tc3d.save.auto': save }, w: W, h: H });
    const R = real(g.page);
    const shot = async (n) => { const f = path.join(SHOTDIR, `${name}_${n}.png`); await g.page.screenshot({ path: f }); console.log('   צילום: ' + f); };
    // מחכה ששורת המטרה תתאים (בזמן אמת; המשחק איטי ב-SwiftShader)
    const waitObj = async (re, ms = 90000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const o = await R.objective(); if (re.test(o)) return o; await sleep(700); } return null; };
    // G עד שהמטרה מתאימה (משימת "שיחה": ממתינים שתגיע — G מדי פעם)
    const gUntil = async (re, ms = 180000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { await R.key('KeyG'); const o = await waitObj(re, 3500); if (o) return o; } return null; };
    const reload = async () => { await g.page.reload(); await waitReady(g.page); await sleep(1500); };
    const ok = (label, cond, info) => { const r = C.ok(`${name}: ${label}`, cond, info); row.res.push(r ? '✓' : '✗'); return r; };
    await fn({ R, page: g.page, shot, waitObj, gUntil, reload, ok });
    ok('אין שגיאות בקונסול', !g.errors.length, g.errors.slice(0, 2).join(' | '));
  } catch (e) {
    C.ok(`${name}: בלי חריגה`, false, e.message.split('\n')[0]);
    row.res.push('✗!');
    if (g) await g.page.screenshot({ path: path.join(SHOTDIR, `${name}_error.png`) }).catch(() => {});
  }
  table.push(row);
  if (g) await g.close();
}

// R1 — m11.s1 באמצע: השעון של השלב, הקפיצה לבוקר, ושמירה/טעינה
await session('R1', buildSave('m11', { p: P.lookout, readyIn: { m11: 30 }, announce: true, tod: 17 }), async ({ R, shot, waitObj, gUntil, reload, ok }) => {
  await R.continueGame();
  const c0 = await R.clock();
  const o1 = await gUntil(OBJ['m11.s1']);
  ok('G (מענה לשיחה) → m11.s1', !!o1, o1 || await R.objective());
  await sleep(2000);
  const c1 = await R.clock();
  ok(`start.time "morning": השעון קפץ לבוקר (${c0} → ${c1})`, /^0?[789]:|^1[0]:/.test(c1), '');
  await sleep(8000);
  const ps = await R.pauseSave();
  const si = saveInfo(ps.save);
  ok('Esc → "שמירה": resume.m11 = 0 (השלב הפעיל), כרטיס ההשהיה — "הארכיון"', si.resume.m11 === 0 && /הארכיון/.test(ps.cards[0] || ''), JSON.stringify({ resume: si.resume, card: ps.cards[0] }));
  await shot('mid');
  await reload();
  await R.continueGame();
  const oA = await R.objective();
  ok('אחרי רענון + "המשך": המשימה לא פעילה (אין שורת מטרה של m11)', !OBJ['m11.s1'].test(oA), oA);
  const o2 = await gUntil(OBJ['m11.s1']);
  ok('G → m11.s1 מחדש, השעון של השלב מתחיל שוב (3:00)', !!o2 && /[23]:[0-5]\d/.test(o2), o2 || '');
  const c2 = await R.clock();
  ok(`אחרי הטעינה — אין קפיצת שעון נוספת (${c1} → ${c2})`, Math.abs(((+c2.split(':')[0]) - (+c1.split(':')[0]))) <= 1, '');
  const ps2 = await R.pauseSave();
  ok('שמירה שוב: resume.m11 = 0, הכסף כמו בשמירה', saveInfo(ps2.save).resume.m11 === 0 && saveInfo(ps2.save).money === 3500, JSON.stringify(saveInfo(ps2.save).resume));
});

// R2 — m11.s2 באמצע השיחה → טעינה → ממשיכים בשיחה (בלי הפתיח) → E עד הסוף → שמירה אוטומטית → רענון → m12 אחרי 10 שנ׳
await session('R2', buildSave('m11', { p: P.archive, readyIn: { m11: 30 }, announce: true, tod: 9 }), async ({ R, page, shot, waitObj, gUntil, reload, ok }) => {
  await R.continueGame();
  const o1 = await gUntil(OBJ['m11.s2']);
  ok('G ליד הארכיון → s1 מיד → s2 (ריבי מספרת)', !!o1, o1 || await R.objective());
  await sleep(6000);
  const ps = await R.pauseSave();
  ok('שמירה באמצע השיחה: resume.m11 = 1', saveInfo(ps.save).resume.m11 === 1, JSON.stringify(saveInfo(ps.save).resume));
  await reload();
  await R.continueGame();
  await R.key('KeyG');
  const seen = [];
  for (let i = 0; i < 8; i++) { seen.push(await R.hud()); await sleep(700); }
  const o2 = await waitObj(OBJ['m11.s2'], 20000);
  ok('G → ממשיכים ב-s2 (השיחה בארכיון)', !!o2, o2 || await R.objective());
  ok('הפתיח של m11 ("אני בארכיון העירייה…") לא חוזר', !seen.some((t) => INTRO.m11.test(t)), '');
  await shot('s2_resumed');
  const money0 = await R.money();
  for (let i = 0; i < 40; i++) { if (!OBJ['m11.s2'].test(await R.objective())) break; await R.key('KeyE'); await sleep(1200); }
  await sleep(4000);
  const a = await R.ls('auto');
  const si = saveInfo(a);
  ok('שמירה אוטומטית אחרי m11: done+logbook_found+₪300+journal_pages', si.done.includes('m11') && si.flags.logbook_found === true && si.money === 3800 && si.unlocked.includes('journal_pages'), JSON.stringify({ done: si.done.slice(-2), flag: si.flags.logbook_found, money: [money0, si.money], unl: si.unlocked.includes('journal_pages') }));
  const meta = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('tc3d.opening.slots')); } catch { return null; } });
  const act = meta && meta.active;
  const slot = act ? saveInfo(await R.ls(act)) : null;
  ok('…והועתקה למשבצת הפעילה של מסך הפתיחה', slot && slot.done.includes('m11'), JSON.stringify({ active: act }));
  await reload();
  await R.continueGame();
  const m0 = await R.clockMin();
  const o3 = await gUntil(OBJ['m12.s1'], 240000);
  const m1 = await R.clockMin();
  ok(`רענון → "המשך" → m12 מגיעה (G) אחרי ~${m1 - m0} שנ׳ משחק (delay 10)`, !!o3 && m1 - m0 <= 25, o3 || await R.objective());
});

// R3 — m12: שושנת הרוח נאספה → s3; שמירה → טעינה → s3 (לא חוזרים לרמז)
await session('R3', buildSave('m12', { p: P.clockFoot, mode: 'foot', readyIn: { m12: 10 }, announce: true }), async ({ R, shot, gUntil, reload, ok }) => {
  await R.continueGame();
  const o1 = await gUntil(OBJ['m12.s3']);
  ok('G ליד מגדל השעון (ברגל) → s1 → s2 (הרמז נאסף) → s3', !!o1, o1 || await R.objective());
  await sleep(3000);
  const ps = await R.pauseSave();
  ok('שמירה: resume.m12 = 2 (אחרי שושנת הרוח)', saveInfo(ps.save).resume.m12 === 2, JSON.stringify(saveInfo(ps.save).resume));
  await reload();
  await R.continueGame();
  const o2 = await gUntil(OBJ['m12.s3']);
  ok('G → ממשיכים ב-s3 (עלה לראש הגבעה) — הרמז לא אבד', !!o2, o2 || await R.objective());
  await shot('s3_resumed');
});

// R4 — m12.s5: נחום בסצנה; שמירה באמצע → טעינה → נחום שוב
await session('R4', buildSave('m12', { p: P.marina, resume: { m12: 3 }, announce: true }), async ({ R, shot, gUntil, reload, ok }) => {
  await R.continueGame();
  const o1 = await gUntil(OBJ['m12.s5']);
  ok('G במרינה → s4 → s5 (פגוש את קפטן נחום)', !!o1, o1 || await R.objective());
  await sleep(4000);
  await shot('nahum');
  const ps = await R.pauseSave();
  ok('שמירה באמצע הסצנה: resume.m12 = 4', saveInfo(ps.save).resume.m12 === 4, JSON.stringify(saveInfo(ps.save).resume));
  await reload();
  await R.continueGame();
  await shot('after_reload');
  const o2 = await gUntil(OBJ['m12.s5']);
  ok('G → s5 שוב (נחום)', !!o2, o2 || await R.objective());
  await sleep(4000);
  await shot('nahum_again');
  for (let i = 0; i < 20; i++) { if (!OBJ['m12.s5'].test(await R.objective())) break; await R.key('KeyE'); await sleep(1200); }
  const o3 = await R.objective();
  ok('E על השורות → s6 (עמוד הברזל)', OBJ['m12.s6'].test(o3) || /צא מהרכב/.test(o3), o3);
});

// R5 — m13 באמצע המרדף: Esc→שמירה, ואז הטלפון → "שמור כאן"; רענון; "טען משחק"; "המשך"; G — אפור אחד (בצילום)
await session('R5', buildSave('m13', { p: P.market, readyIn: { m13: 40 }, announce: true, tod: 13 }), async ({ R, page, shot, waitObj, gUntil, reload, ok }) => {
  await R.continueGame();
  const pr = await waitObj(OBJ['m13.prompt'], 30000);
  ok('ליד השוק: "לחץ G — מישהו עוקב"', !!pr, await R.objective());
  const o1 = await gUntil(OBJ['m13.s1']);
  ok('G → המרדף (עצור את הרכב האפור · מרחק)', !!o1, o1 || '');
  await sleep(7000);
  await shot('chase_8s');
  const ps = await R.pauseSave();
  ok('Esc → "שמירה": resume.m13 = 0', saveInfo(ps.save).resume.m13 === 0, JSON.stringify(saveInfo(ps.save).resume));
  await sleep(4000);
  // הטלפון: P → "שמירה" → "שמור כאן" (משבצת 1)
  await page.keyboard.press('KeyP');
  await sleep(1500);
  await page.getByText('שמירה', { exact: true }).first().click();
  await sleep(1200);
  await shot('phone_save');
  await page.getByText('שמור כאן').first().click();
  await sleep(1200);
  const toast = await R.hud();
  await page.keyboard.press('KeyP');
  const s1 = saveInfo(await R.ls('save1'));
  ok('בטלפון: "שמור כאן" → tc3d.save.save1 עם resume.m13 = 0', !!s1 && s1.resume.m13 === 0 && /נשמר/.test(toast), JSON.stringify(s1 && { t: s1.t, resume: s1.resume }));
  const sAuto = saveInfo(await R.ls('auto'));
  await sleep(3000);
  await reload();
  const rows = await R.loadPanel(-1);
  console.log('   "טען משחק":', JSON.stringify(rows));
  await shot('title_load_panel');
  const label = await R.continueGame();
  // מה נטען — לפי שמירה מיד אחרי הטעינה (שעון המשחק t)
  const after = saveInfo((await R.pauseSave()).save);
  console.log(`   "המשך" (${label}) טען t≈${after.t} · הטלפון (משבצת 1): t=${s1 && s1.t} · Esc→שמירה: t=${sAuto && sAuto.t}`);
  ok('רענון → "המשך" טוען את השמירה האחרונה (משבצת 1 של הטלפון), או ש"טען משחק" מציע אותה', s1 && Math.abs(after.t - s1.t) < 4, `נטען t≈${after.t}, משבצת 1 בטלפון t=${s1 && s1.t}; ב"טען משחק" של מסך הפתיחה: ${JSON.stringify(rows)}`);
  const pr2 = await waitObj(OBJ['m13.prompt'], 20000);
  ok('אחרי הטעינה: המרדף לא פעיל, "לחץ G — מישהו עוקב" (השחקן ליד השוק)', !!pr2, await R.objective());
  await shot('after_reload');
  const o2 = await gUntil(OBJ['m13.s1']);
  ok('G → המרדף מחדש', !!o2, o2 || '');
  await sleep(6000);
  await shot('chase_again');
  // מהטלפון: "טען" על משבצת 1
  await page.keyboard.press('KeyP'); await sleep(1500);
  await page.getByText('שמירה', { exact: true }).first().click(); await sleep(1200);
  const loads = page.getByText('טען', { exact: true });
  await loads.nth(Math.min(1, (await loads.count()) - 1)).click();
  await sleep(4000);
  const pr3 = await waitObj(OBJ['m13.prompt'], 20000);
  ok('בטלפון: "טען" (משבצת 1) באמצע מרדף → המרדף נעצר, "לחץ G — מישהו עוקב"', !!pr3, await R.objective());
  await shot('phone_loaded');
  const o3 = await gUntil(OBJ['m13.s1']);
  await sleep(6000);
  await shot('chase_after_phone_load');
  ok('G → המרדף מחדש (אחרי "טען" מהטלפון)', !!o3, o3 || '');
});

// R6 — בין m12 ל-m13: שמירה באמצע ה-delay (40 שנ׳) → רענון → m13 מגיעה אחרי מה שנשאר
await session('R6', buildSave('m13', { p: P.market, readyIn: { m13: 0 }, announce: false, tod: 13 }), async ({ R, waitObj, reload, ok }) => {
  await R.continueGame();
  const m0 = await R.clockMin();
  let m1 = m0;
  while (m1 - m0 < 18) { await sleep(1500); m1 = await R.clockMin(); }
  const ps = await R.pauseSave();
  const rin = saveInfo(ps.save).readyIn.m13;
  ok(`שמירה באמצע ה-delay: readyIn.m13 ≈ ${rin} (השעון: ${m1 - m0})`, rin >= 15 && rin < 40, '');
  await reload();
  await R.continueGame();
  const c0 = await R.clockMin();
  const pr = await waitObj(OBJ['m13.prompt'], 240000);
  const c1 = await R.clockMin();
  const left = 40 - rin;
  ok(`אחרי הטעינה m13 מגיעה אחרי ~${c1 - c0} שנ׳ משחק (נשאר ${left.toFixed(0)})`, !!pr && c1 - c0 <= left + 6 && c1 - c0 >= left - 8, pr || await R.objective());
});

// R7 — m14: ההמתנה (נשאר 15 מתוך 30) → G (מענה) → s1 מיד (ליד הרמפה) → s2; שמירה → טעינה → G → s2, בלי הפתיח
await session('R7', buildSave('m14', { p: P.rampS1, readyIn: { m14: 15 }, announce: false, tod: 12 }), async ({ R, shot, gUntil, reload, ok }) => {
  await R.continueGame();
  const c0 = await R.clockMin();
  const o1 = await gUntil(OBJ['m14.s2'], 240000);
  const c1 = await R.clockMin();
  ok(`m14 מגיעה (נשאר 15 שנ׳) — G אחרי ${c1 - c0} שנ׳ משחק → s1 מיד → s2 (קפוץ מהרמפה)`, !!o1, o1 || await R.objective());
  await shot('ramp_day');
  await sleep(3000);
  const ps = await R.pauseSave();
  ok('שמירה: resume.m14 = 1', saveInfo(ps.save).resume.m14 === 1, JSON.stringify(saveInfo(ps.save).resume));
  await reload();
  await R.continueGame();
  await R.key('KeyG');
  const seen = [];
  for (let i = 0; i < 8; i++) { seen.push(await R.hud()); await sleep(700); }
  const o2 = await gUntil(OBJ['m14.s2'], 30000);
  ok('G → s2 (הרמפה) מחדש', !!o2, o2 || await R.objective());
  ok('הפתיח של m14 (שבתאי: "חישבתי…") לא חוזר', !seen.some((t) => INTRO.m14.test(t)), '');
});

// R8 — m14.s3 (ברגל ליד הלוח) → סיום → שמירה אוטומטית → m15 מיד (delay 0)
await session('R8', buildSave('m14', { p: P.drawingFoot, mode: 'foot', resume: { m14: 2 }, announce: true }), async ({ R, gUntil, ok }) => {
  await R.continueGame();
  const t0 = Date.now();
  await R.key('KeyG');
  let a = null;
  while (Date.now() - t0 < 120000) { a = saveInfo(await R.ls('auto')); if (a && a.done.includes('m14')) break; await sleep(1500); }
  ok('G → s3 (הלוח נאסף) → m14 הושלמה → שמירה אוטומטית: done, clue_hills, stunts, ₪+500', a && a.done.includes('m14') && a.flags.clue_hills === true && a.unlocked.includes('stunts') && a.money === 4550 + 500, JSON.stringify(a && { done: a.done.slice(-2), clue_hills: a.flags.clue_hills, money: a.money }));
  const o = await gUntil(OBJ['m15.s1'], 120000);
  ok('m15 זמינה מיד (delay 0) → G → "הבא את הרמזים למוסך"', !!o, o || await R.objective());
});

// R9 — m15.s2: שבתאי ויוני; שמירה → טעינה → G → s2 → E עד הסוף → שמירה אוטומטית: chapter_done=3
await session('R9', buildSave('m15', { p: P.garage, readyIn: { m15: 0 }, announce: true }), async ({ R, shot, gUntil, reload, ok }) => {
  await R.continueGame();
  const o1 = await gUntil(OBJ['m15.s2']);
  ok('G ליד המוסך → s1 מיד → s2 (שבתאי מפענח)', !!o1, o1 || await R.objective());
  await sleep(4000);
  await shot('shabtai_yoni');
  const ps = await R.pauseSave();
  ok('שמירה באמצע הסצנה: resume.m15 = 1', saveInfo(ps.save).resume.m15 === 1, JSON.stringify(saveInfo(ps.save).resume));
  await reload();
  await R.continueGame();
  const o2 = await gUntil(OBJ['m15.s2']);
  ok('G → s2 שוב', !!o2, o2 || await R.objective());
  await sleep(3000);
  await shot('shabtai_yoni_again');
  let a = null;
  for (let i = 0; i < 50; i++) { a = saveInfo(await R.ls('auto')); if (a && a.done.includes('m15')) break; await R.key('KeyE'); await sleep(1300); }
  ok('E על השורות → m15 הושלמה → שמירה אוטומטית: chapter_done=3, clues_decoded, ₪+400', a && a.done.includes('m15') && a.flags.chapter_done === 3 && a.flags.clues_decoded === true && a.money === 5050 + 400, JSON.stringify(a && { flags: a.flags, money: a.money }));
  await reload();
  await R.continueGame();
  const ps2 = await R.pauseSave();
  ok('רענון → "המשך" → פרק 3 גמור, אין משימה פעילה', /נסיעה חופשית|ריבי תודיע/.test(ps2.cards[0] || '') || !/שבתאי מפענח/.test(ps2.cards[0] || ''), ps2.cards[0]);
});

console.log('\n| תרחיש | תוצאות |');
for (const r of table) console.log(`| ${r.name} | ${r.res.join(' ')} |`);
await browser.close();
process.exit(C.done());
