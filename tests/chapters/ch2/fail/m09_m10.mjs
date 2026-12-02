// m09 "ההצעה של גדעון" ו-m10 "האגדה" — שלבי drive_to / talk / wait_time: איך אפשר בכלל להיכשל?
// הדרכים: משטרה ("נתפסת"), הרכב נהרס / נופל למים (ברגל ממשיכים? אין רכב חובה), יציאה מהרכב, נטישה.
// א. m09 נתפסת בדרך חזרה למוסך (s3) → ההודעה (אין שורת fail לגדעון), החלון, לאן חוזרים, מסיימים.
// ב. m09 נתפסת ליד מגה־מוטורס (s1 — 140 מ' ממטה המשטרה) → החלון נשאר? "נסה שוב".
// ג. m09 הרכב נהרס בדרך (setDamageMul 5 + נגיחות) → נכשלת? אפשר להמשיך ברגל/ברכב אחר.
// ד. m10 נתפסת בלילה בדרך לתצפית (s4) → 1 → לאן, האם עדיין לילה, מסיימים.
// ה. m10 בזמן ההמתנה ללילה (s3) — נוסעים בעיר, נכנסים למים → מה קורה.
// שימוש: node tests/chapters/ch2/fail/m09_m10.mjs [a b c d e]
import { open, reach, startByG, play, retryKey, sanity, bot, driveTo, approach, ram, faceWater, passTalks, walkIn, waitFor, fmt, OUT } from './lib.mjs';

const want = process.argv.slice(2).filter((a) => /^[a-e]$/.test(a));
const run = (k) => !want.length || want.includes(k);
const R = [];
const ok = (name, cond, info = '') => { R.push({ name, ok: !!cond, info }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const MEGA = { x: 2430, z: 1729 }, GARAGE = { x: 1414, z: 2185 }, HOSP = { x: 2668, z: 1261 }, LOOK = { x: 3452, z: 552 };

const g = await open('?test&rstill&keys&nosave&tod=12');
await bot(g);

async function failInfo(label) {
  const seen = await g.seen();
  const evs = await g.events('mission:failed|mission:completed|audio:voice-start');
  const s = await g.info();
  const out = { failed: evs.filter((e) => e.type === 'mission:failed').map((e) => e.p), done: evs.filter((e) => e.type === 'mission:completed').map((e) => e.p.id), voices: evs.filter((e) => e.type === 'audio:voice-start').map((e) => e.p.lineId).filter(Boolean).slice(-6), toasts: seen.filter((x) => x.k === 'toast' && /נכשל|נסה|נתפס|הושבת|זמן/.test(x.s)).map((x) => x.s), choice: s.choice, retry: s.retry, pos: s.pos };
  console.log(`   [${label}]`, fmt(out));
  return out;
}
async function bust() {
  await g.markEvents(); await g.seen();
  await g.ev(() => window.__TC3D.api('police').setWanted(2, 'qa'));
  const n = await waitFor(g, () => { const T = window.__TC3D; return !!document.querySelector('.choice.on') || !T.api('missions').active() || T.api('police').wanted() === 0; }, 60 * 240, 30);
  return n;
}
async function begin(id) {
  const s = await g.info();
  if (s.a && s.a.id === id) return passTalks(g);
  await reach(g, id);
  await startByG(g, id);
  return passTalks(g);
}

try {
  // ===== א + ב: m09 נתפסת =====
  if (run('a') || run('b')) {
    if (run('b')) {
      console.log('ב: m09 נתפסת ליד מגה־מוטורס (s1)');
      let a = await begin('m09');
      await approach(g, MEGA, { back: 260, drive: false });
      const n = await bust();
      const f = await failInfo('נתפסת s1');
      ok('m09 נתפסת (s1): "נתפסת" + חלון', f.failed.some((x) => x.code === 'busted') && /לנסות שוב/.test(f.choice || ''), fmt(f.failed) + ` ${Math.round(n / 60)} שנ׳`);
      await g.step(150);
      const s2 = await g.info();
      console.log('   אחרי ההעברה', fmt({ pos: s2.pos, choice: s2.choice, retry: s2.retry }));
      if (s2.choice) await retryKey(g); else { await g.tap('KeyG'); await g.step(120); }
      const z = await sanity(g, MEGA);
      console.log('   אחרי 1/G', fmt(z));
      ok('m09 אחרי "נתפסת" (s1): המשימה פעילה ב-s1, רכב שלם', z.step === 'm09.s1' && z.ok, fmt(z));
      await g.ev(() => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); });
    }
    if (run('a')) {
      console.log('א: m09 נתפסת בדרך חזרה למוסך (s3)');
      let a = await begin('m09');
      if (a && a.stepId === 'm09.s1') { await approach(g, MEGA, { back: 120 }); a = await passTalks(g); }
      console.log('   ', fmt(a && { step: a.stepId, obj: a.objective }));
      const ck = (await g.info()).pos;
      // נוסעים קצת לכיוון המוסך ואז כוכבים
      await driveTo(g, GARAGE, { speed: 14, max: 60 * 25 });
      const n = await bust();
      const f = await failInfo('נתפסת s3');
      ok('m09 נתפסת (s3): "ההצעה של גדעון — נכשלה: נתפסת"', f.toasts.some((t) => /ההצעה של גדעון — נכשלה: נתפסת/.test(t)), f.toasts.join(' | '));
      ok('m09 נתפסת: יש שורת fail של דמות', f.voices.some((v) => /^m09\./.test(v) && v > 'm09.19'), 'אין "fail" ל-m09 ב-missions_ch2.json · ' + fmt(f.voices));
      const s2 = await (async () => { await g.step(150); return g.info(); })();
      if (s2.choice) await retryKey(g); else { await g.tap('KeyG'); await g.step(120); }
      const z = await sanity(g, { x: ck[0], z: ck[2] });
      console.log('   אחרי 1/G', fmt(z));
      ok('m09 אחרי "נתפסת" (s3): ממשיכים מ-s3 ליד מגה־מוטורס', z.step === 'm09.s3' && z.fromRef < 200, fmt(z));
      const r = await play(g, { speed: 18 });
      const f2 = await failInfo('סוף m09');
      ok('m09 אחרי "נסה שוב" — הושלמה', f2.done.includes('m09') || (await g.ev(() => window.__TC3D.api('missions').isDone('m09'))), r.why);
    }
  }
  // ===== ג: m09 רכב הרוס =====
  if (run('c')) {
    console.log('ג: m09 הרכב נהרס בדרך');
    const done9 = await g.ev(() => window.__TC3D.api('missions').isDone('m09'));
    if (!done9) {
      let a = await begin('m09');
      await g.markEvents(); await g.seen();
      await g.ev(() => { const T = window.__TC3D; T.api('vehicles').setDamageMul(T.api('player').vehicle(), 5); });
      await ram(g, { rounds: 14, label: 'ג', until: () => { const T = window.__TC3D, v = T.api('vehicles').get(T.api('player').vehicle()); return v && v.damage >= 0.999; } });
      await g.step(120);
      const s = await g.info();
      const f = await failInfo('m09 הרוס');
      ok('m09 רכב הרוס: המשימה לא נכשלת, הודעה "הרכב הושבת — F…"', s.a && !f.failed.length, fmt({ a: s.a && s.a.obj, toasts: (await g.seen()).map((x) => x.s) }));
      await g.ev(() => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); });
    } else console.log('   (m09 כבר הושלמה — מדלגים)');
  }
  // ===== ד: m10 נתפסת בלילה =====
  if (run('d')) {
    console.log('ד: m10 נתפסת בדרך לתצפית (s4)');
    let a = await begin('m10');
    if (a && a.stepId === 'm10.s1') { await approach(g, HOSP, { back: 120 }); a = await passTalks(g); }
    // s3 — מחכים ללילה (G מדלג)
    for (let k = 0; k < 10; k++) { const i = await g.info(); if (i.a && i.a.step === 'm10.s4') break; if (i.a && i.a.type === 'wait_time') { await g.tap('KeyG'); await g.step(120); } else await g.step(120); }
    const s0 = await g.info();
    console.log('   s4', fmt({ a: s0.a, tod: s0.tod, pos: s0.pos }));
    const ck = s0.pos;
    await driveTo(g, LOOK, { speed: 16, max: 60 * 30 });
    const n = await bust();
    const f = await failInfo('m10 נתפסת');
    ok('m10 נתפסת (s4): "האגדה — נכשלה: נתפסת" + חלון', f.failed.some((x) => x.code === 'busted') && f.toasts.some((t) => /האגדה — נכשלה: נתפסת/.test(t)), fmt(f.failed) + ' · ' + f.toasts.join(' | '));
    await g.step(150);
    const s2 = await g.info();
    console.log('   אחרי ההעברה', fmt({ pos: s2.pos, choice: s2.choice, retry: s2.retry, tod: s2.tod }));
    if (s2.choice) await retryKey(g); else { await g.tap('KeyG'); await g.step(120); }
    const z = await sanity(g, { x: ck[0], z: ck[2] });
    const s3 = await g.info();
    console.log('   אחרי 1/G', fmt(z), 'שעה', s3.tod);
    ok('m10 אחרי "נתפסת": ממשיכים מ-s4 (לא מחכים שוב ללילה), בלילה', z.step === 'm10.s4' && (s3.tod >= 20.5 || s3.tod < 5), fmt({ step: z.step, tod: s3.tod }));
    ok('m10 אחרי "נתפסת": חוזרים לנקודת הביקורת (בית החולים), לא נשארים במטה המשטרה', z.fromRef < 300, `מרחק מבית החולים ${z.fromRef} מ'`);
    const r = await play(g, { speed: 18 });
    const f2 = await failInfo('סוף m10');
    ok('m10 אחרי "נסה שוב" — הושלמה', await g.ev(() => window.__TC3D.api('missions').isDone('m10')), r.why);
  }
  // ===== ה: m10 מים בזמן ההמתנה =====
  if (run('e')) {
    console.log('ה: m10 — מים בזמן ההמתנה ללילה');
    const done10 = await g.ev(() => window.__TC3D.api('missions').isDone('m10'));
    if (!done10) {
      await g.ev(() => { const T = window.__TC3D, M = T.api('missions'); if (M.active()) M.abort(); T.setTime(12); M.start('m10', { force: true, from: 2 }); T.step(30); });
      await g.markEvents(); await g.seen();
      const w = await faceWater(g, { back: 35, maxD: 900 });
      console.log('   מים', fmt(w));
      await g.page.keyboard.down('KeyW'); for (let k = 0; k < 12; k++) await g.step(30); await g.page.keyboard.up('KeyW');
      await g.step(60 * 20);
      const s = await g.info();
      const f = await failInfo('m10 מים');
      console.log('   ', fmt(s));
      await g.shot('m10_e_water');
      await g.tap('KeyF'); await g.step(120);
      await g.page.keyboard.down('KeyW'); await g.step(240); await g.page.keyboard.up('KeyW');
      const s2 = await g.info();
      ok('m10 מים בהמתנה: יוצאים מהמים ברגל וממשיכים', s2.mode === 'foot' && !s2.water && s2.a, fmt({ mode: s2.mode, water: s2.water, pos: s2.pos, a: s2.a && s2.a.obj }));
      await g.shot('m10_e_foot');
    } else console.log('   (m10 כבר הושלמה — מדלגים)');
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
