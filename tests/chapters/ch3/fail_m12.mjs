#!/usr/bin/env node
// שימוש: node tests/chapters/ch3/fail_m12.mjs [--shots]   (אחרי npx vite build --logLevel warn; צילומים ל-/tmp/ch3/fail)
// m12 "שלושה רובעים" — אין בה זמן ואין רכב משימה, אז הכישלונות האפשריים: "נתפסת", מים, רכב הרוס, יציאה מהאזור.
//  1) ראש הגבעה (סוף m12.s3) → m12.s4 "סע למרינה" (start force from=3 — קיצור). כוכב (police.setWanted — קיצור) → נתפסת →
//     G מיד (לפני שהמשטרה "משחררת" אותך במטה) — איפה נגמרים? → שוב נתפסת → "1".
//  2) יציאה מהאזור: 1.5 ק"מ הרחק מהיעד באמצע השלב — מה קורה.
//  3) מים: ליד המרינה נוסעים לים — מה קורה למשימה ולרכב? אפשר להמשיך (ברגל / רכב אחר)? 4) רכב הרוס. 5) סיום, כסף פעם אחת.
import { open, checker, completeUpTo, flushComms, carAt, onRoad, roadPath, drive, waitUntil } from './fail_lib.mjs';

const SHOTS = process.argv.includes('--shots');
const C = checker('m12 ');
const MX = { id: 'm12', rows: {} };
const g = await open('?test&rstill&keys&nosave&tod=10');
const shot = async (n) => (SHOTS ? g.shot('m12_' + n) : null);
const place = (s) => `(${s.x},${s.z},y${s.y}) ${s.mode}${s.vid ? ' ' + s.vtype : ''} ${s.kmh}קמ"ש נזק ${s.dmg} מים ${s.wet} ★${s.wanted}`;
const where = () => g.ev(() => { const T = window.__TC3D, P = T.api('player'), p = P.position(), C = T.api('city'); const r = C.nearestRoad(p.x, p.z, 60); return { onRoad: C.onRoad(p.x, p.z), dRoad: r ? r.dist : null, water: T.api('world').isWater(p.x, p.z) }; });

async function bust() {
  const seq = await g.seq();
  const t0 = (await g.info()).t;
  await g.ev(() => window.__TC3D.api('police').setWanted(1, 'qa'));
  const n = await waitUntil(g, (T) => !T.api('missions').active(), 60 * 120, 20);
  const s = await g.info();
  const evs = await g.events(['mission:failed', 'police:busted'], seq);
  return { n, s, evs, t0 };
}

try {
  await completeUpTo(g, 'm12');
  await flushComms(g);
  const money0 = (await g.info()).money;
  const top = await onRoad(g, 3420, 578, 120);
  await carAt(g, { x: top.x, z: top.z, heading: top.heading }, 'pickup');
  await g.ev(() => { const T = window.__TC3D; T.api('missions').start('m12', { force: true, from: 3 }); T.step(30); });
  let s = await g.info();
  C.ok('m12.s4 פעילה מראש הגבעה', s.a && s.a.step === 'm12.s4', JSON.stringify(s.a));
  const ck = { x: s.x, z: s.z };
  // ---- 1) נתפסת → G מיד
  const b1 = await bust();
  const t1 = (await g.info()).t;
  await g.tap('KeyG'); // מיד — לפני "השחרור" של המשטרה (1.4 שנ')
  await g.step(60 * 4);
  s = await g.info();
  const w1 = await where();
  const d1 = Math.hypot(s.x - ck.x, s.z - ck.z);
  const rec1 = await g.rec(b1.t0);
  console.log(`   נתפסת: ${JSON.stringify(b1.evs.map((e) => e.type + ' ' + JSON.stringify(e.p)))} · toasts ${JSON.stringify(rec1.toasts.map((x) => x.text))}`);
  console.log(`   G מיד אחרי נתפסת: ${place(s)} · ${Math.round(d1)} מ' מנק' הביקורת · ${JSON.stringify(w1)} · ${JSON.stringify(s.a)} · שליטה ${s.control}`);
  await shot('busted_retry_fast');
  C.ok('נתפסת → "שלושה רובעים — נכשלה: נתפסת. G — נסה שוב"', rec1.toasts.some((x) => /שלושה רובעים — נכשלה: נתפסת\. G — נסה שוב/.test(x.text)));
  C.ok('G מיד אחרי נתפסת: חוזרים לנקודת הביקורת (לא נזרקים למטה המשטרה)', s.a && s.a.step === 'm12.s4' && d1 < 60, `(${s.x},${s.z}) d=${Math.round(d1)}`);
  C.ok('…ויש שליטה ברכב', s.control !== false);
  MX.rows.busted = { msg: true, place: !!(s.a && d1 < 60 && w1.onRoad), car: s.dmg === 0 && !!s.vid };
  // ---- נתפסת שוב → מחכים לשחרור → "1"
  const b2 = await bust();
  await g.step(60 * 3);
  const sb = await g.info();
  console.log(`   נתפסת 2 (אחרי השחרור): ${place(sb)} · חלון ${sb.choice}`);
  await g.tap('Digit1');
  await g.step(60 * 3);
  s = await g.info();
  const w2 = await where();
  const d2 = Math.hypot(s.x - ck.x, s.z - ck.z);
  await shot('busted_retry2');
  console.log(`   "1": ${place(s)} · ${Math.round(d2)} מ' · ${JSON.stringify(w2)} · ${JSON.stringify(s.a)}`);
  C.ok('נסה שוב פעמיים ברצף ("1" אחרי השחרור): בנקודת הביקורת, ★0, רכב שלם', s.a && s.a.step === 'm12.s4' && d2 < 60 && s.wanted === 0 && s.dmg === 0, `d=${Math.round(d2)}`);
  MX.rows.busted.twice = !!(s.a && d2 < 60 && w2.onRoad);

  // ---- 2) יציאה מהאזור: 1.5 ק"מ מהמרינה (מזרחה)
  {
    const far = await onRoad(g, 2600, 1300, 200);
    const pts = await roadPath(g, { x: far.x, z: far.z });
    const r = await drive(g, pts.slice(0, 60), { speed: 22, max: 60 * 60, through: true });
    s = await g.info();
    console.log(`   התרחקות: ${r.why} · ${place(s)} · ${JSON.stringify(s.a)} · gps ${s.gps}`);
    C.ok('התרחקות באמצע שלב: המשימה נשארת, ה-GPS עדיין מכוון', s.a && s.a.step === 'm12.s4' && !!s.gps);
    MX.rows.away = { msg: !!(s.a && s.gps), place: true, car: true, twice: true, note: 'אין מנגנון יציאה מהאזור — המשימה נשארת, GPS מכוון; סביר לשלב "סע אל"' };
  }

  // ---- 3) מים ליד המרינה
  const mar = await g.ev(() => { const W = window.__TC3D.api('world'); const p = W.poi('marina'); return { x: p.x, z: p.z }; });
  // נקודת מים קרובה למרינה (200–400 מ' ממנה), וכביש 60 מ' לפניה
  const wp = await g.ev((m) => {
    const T = window.__TC3D, W = T.api('world'), C = T.api('city');
    for (let d = 150; d < 600; d += 10) for (let i = 0; i < 36; i++) {
      const h = (i / 36) * Math.PI * 2, x = m.x + Math.sin(h) * d, z = m.z - Math.cos(h) * d;
      if (!W.isWater(x, z)) continue;
      const r = C.nearestRoad(x, z, 70);
      if (!r || W.isWater(r.x, r.z) || Math.hypot(r.x - m.x, r.z - m.z) < 80) continue;
      return { water: { x, z }, road: r };
    }
    return null;
  }, mar);
  console.log('   מים:', JSON.stringify(wp));
  if (wp) {
    await carAt(g, { x: wp.road.x, z: wp.road.z, heading: Math.atan2(wp.water.x - wp.road.x, -(wp.water.z - wp.road.z)) });
    await shot('water_bank');
    const r = await drive(g, [[wp.road.x, wp.road.z], [wp.water.x, wp.water.z], [wp.water.x + (wp.water.x - wp.road.x) * 3, wp.water.z + (wp.water.z - wp.road.z) * 3]], { speed: 12, through: true, max: 60 * 15 });
    await g.step(60 * 10);
    s = await g.info();
    const ws = await where();
    console.log(`   אחרי הכניסה לים: ${place(s)} · ${JSON.stringify(ws)} · ${JSON.stringify(s.a)} · חלון ${s.choice}`);
    await shot('water_in');
    // מנסים לצאת ברוורס
    await g.page.keyboard.down('KeyS'); await g.fstep(60 * 4); await g.page.keyboard.up('KeyS'); await g.step(30);
    const s2 = await g.info();
    console.log(`   רוורס 4 שנ': ${place(s2)}`);
    const stuck = s2.wet && Math.hypot(s2.x - s.x, s2.z - s.z) < 5;
    MX.rows.water = { msg: false, note: `במים: המשימה ${s.a ? 'ממשיכה' : 'נכשלה'}, הרכב ${stuck ? 'תקוע במים (רוורס לא מוציא), אין חילוץ ואין הודעה' : 'יצא'}` };
    C.ok('רכב שטבע באמצע משימה (לא הדרכה): יש הודעה/חילוץ/כישלון עם "נסה שוב"', !stuck || !s.a || s.choice, MX.rows.water.note);
    // ממשיכים ברגל: F, הולכים למרינה
    await g.tap('KeyF');
    await g.step(90);
    const s3 = await g.info();
    console.log(`   יצאנו מהרכב במים: ${place(s3)} · ${JSON.stringify(await where())}`);
    // ברגל (הרכב בים) — נתפסת → נסה שוב: חוזרים לנקודת הביקורת (ראש הגבעה) ברגל? יש רכב?
    {
      await g.ev(() => window.__TC3D.api('police').setWanted(1, 'qa'));
      await waitUntil(g, (T) => !T.api('missions').active(), 60 * 120, 20);
      await g.fstep(60 * 3);
      await g.tap('KeyG');
      await g.step(60 * 3);
      const sf = await g.info();
      const near = await g.ev(() => { const T = window.__TC3D, V = T.api('vehicles'), p = T.api('player').position(); const id = V.nearest(p.x, p.z, 300, (o) => o.driver === 'none' || o.driver === 'player'); const v = id && V.get(id); return v ? { id, d: Math.round(Math.hypot(v.x - p.x, v.z - p.z)) } : null; });
      await shot('foot_retry');
      console.log(`   נתפסת ברגל → G: ${place(sf)} · ${JSON.stringify(sf.a)} · רכב קרוב שלא בתנועה: ${JSON.stringify(near)}`);
      const okFoot = sf.vid || (near && near.d < 40);
      C.ok('נסה שוב כשהשחקן ברגל (הרכב בים): יש רכב בנקודת הביקורת', okFoot, `mode=${sf.mode} · רכב קרוב: ${JSON.stringify(near)} · היעד ${sf.a && sf.a.tg ? Math.round(Math.hypot(sf.a.tg.x - sf.x, sf.a.tg.z - sf.z)) + ' מ\'' : '?'}`);
      MX.rows.foot = { msg: true, place: true, car: !!okFoot, note: `נסה שוב ברגל: ${sf.vid ? 'ברכב' : 'ברגל, בלי רכב ליד נקודת הביקורת'}` };
    }
    const s4 = await g.info();
    const tg = s4.a && s4.a.tg;
    if (tg) {
      const d = Math.hypot(tg.x - s4.x, tg.z - s4.z);
      await g.fstep(Math.round((d / 5) * 60));
      await g.ev((tg) => window.__TC3D.api('player').teleport(tg.x, tg.z, 0), tg);
      await g.step(60);
    }
    s = await g.info();
    C.ok('אחרי הרכב במים — אפשר להמשיך ברגל (m12.s5)', s.a && s.a.step !== 'm12.s4', JSON.stringify(s.a));
    MX.rows.water.place = true; MX.rows.water.car = !stuck;
  }
  // ---- 5) סיום: s5 (שיחה) ו-s6 (ברגל למזח)
  for (let k = 0; k < 8; k++) {
    s = await g.info();
    if (!s.a) break;
    if (s.a.type === 'talk' || s.a.intro) { await waitUntil(g, (T) => { const a = T.api('missions').active(); return !a || a.type !== 'talk'; }, 60 * 90, 60); continue; }
    if (s.a.tg) {
      const d = Math.hypot(s.a.tg.x - s.x, s.a.tg.z - s.z);
      if (s.vid && s.a.need === 'foot') { await g.tap('KeyF'); await g.step(90); }
      await g.fstep(Math.round((d / 5) * 60));
      await g.ev((tg) => window.__TC3D.api('player').teleport(tg.x, tg.z, 0), s.a.tg);
      await g.step(60);
      continue;
    }
    if (s.a.need === 'foot') { await g.tap('KeyF'); await g.step(90); continue; }
    await g.step(60 * 5);
  }
  await waitUntil(g, (T) => !T.api('missions').active(), 60 * 90, 60);
  const done = await g.events(['mission:completed', 'money:changed'], 0);
  s = await g.info();
  const comp = done.filter((e) => e.type === 'mission:completed' && e.p.id === 'm12');
  const pay = done.filter((e) => e.type === 'money:changed' && /m12/.test(e.p.reason || '')).reduce((a, e) => a + (e.p.delta || 0), 0);
  C.ok('אפשר לסיים את m12 אחרי הכישלונות', comp.length === 1, JSON.stringify(s.a));
  C.ok('הכסף ניתן פעם אחת (₪350)', pay === 350, `delta=${pay}`);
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
