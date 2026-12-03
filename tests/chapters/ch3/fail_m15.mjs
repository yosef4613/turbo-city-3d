#!/usr/bin/env node
// שימוש: node tests/chapters/ch3/fail_m15.mjs [--shots]   (אחרי npx vite build --logLevel warn; צילומים ל-/tmp/ch3/fail)
// m15 "שבתאי מפענח" + נטישת משימה (כל הפרק):
//  1) נטישה: איך שחקן נוטש משימה? Esc (תפריט ההפסקה), הטלפון (P → צוות טורבו) — יש כפתור "הפסק/נטוש"? (קריאת הטקסט במסך)
//  2) m15.s1 "הבא את הרמזים למוסך": נהר ליד המוסך — נוסעים לנהר; רכב הרוס; נתפסת → G → שוב נתפסת → "1".
//  3) abort דרך ה-api (אין דרך במשחק) — "המשימה הופסקה", אפשר לחזור מהסמן/השיחה. 4) סיום, כסף פעם אחת.
import { open, checker, completeUpTo, flushComms, carAt, onRoad, roadPath, drive, waitUntil } from './fail_lib.mjs';

const SHOTS = process.argv.includes('--shots');
const C = checker('m15 ');
const MX = { id: 'm15', rows: {} };
const g = await open('?test&rstill&keys&nosave&tod=10');
const shot = async (n) => (SHOTS ? g.shot('m15_' + n) : null);
const place = (s) => `(${s.x},${s.z},y${s.y}) ${s.mode}${s.vid ? ' ' + s.vtype : ''} ${s.kmh}קמ"ש נזק ${s.dmg} מים ${s.wet} ★${s.wanted}`;
const where = () => g.ev(() => { const T = window.__TC3D, P = T.api('player'), p = P.position(), C = T.api('city'); const r = C.nearestRoad(p.x, p.z, 60); return { onRoad: C.onRoad(p.x, p.z), dRoad: r ? r.dist : null, water: T.api('world').isWater(p.x, p.z) }; });
const screenText = () => g.ev(() => [...document.querySelectorAll('button, .btn')].filter((e) => e.offsetParent).map((e) => e.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean));

try {
  await completeUpTo(g, 'm15');
  await flushComms(g);
  const money0 = (await g.info()).money;
  // m15 מתחילה מיד (שיחה): יוסף בראש הגבעה (סוף m14)
  const top = await onRoad(g, 3440, 640, 150);
  await carAt(g, { x: top.x, z: top.z, heading: top.heading }, 'pickup');
  await waitUntil(g, (T) => T.state().missions.available.includes('m15'), 60 * 60, 30);
  await g.tap('KeyG');
  await g.step(60);
  let s = await g.info();
  C.ok('G עונה — m15.s1', s.a && s.a.step === 'm15.s1', JSON.stringify(s.a));
  const ck = { x: s.x, z: s.z };

  // ---- 1) נטישה: Esc
  await g.tap('Escape');
  await g.step(10);
  const pz = await screenText();
  await shot('pause');
  console.log('   תפריט ההפסקה:', JSON.stringify(pz));
  const hasAbort = pz.some((x) => /נטוש|הפסק משימה|בטל משימה|עזוב/.test(x));
  C.ok('יש דרך לנטוש משימה בתפריט ההפסקה', hasAbort, pz.join(' · '));
  await g.tap('Escape');
  await g.step(10);
  await g.ev(() => window.__TC3D.api('ui').openPhone('team'));
  await g.step(10);
  const ph = await g.ev(() => { const p = document.querySelector('.phone, .tc-phone, [class*="phone"]'); return p ? p.innerText.replace(/\s+/g, ' ').slice(0, 500) : ''; });
  await shot('phone_team');
  console.log('   הטלפון — צוות טורבו:', ph);
  const phAbort = /נטוש|הפסק|בטל|עזוב/.test(ph);
  C.ok('יש דרך לנטוש משימה בטלפון (צוות טורבו)', phAbort);
  await g.ev(() => window.__TC3D.api('ui').closePhone());
  await g.step(10);
  MX.rows.abort = { msg: hasAbort || phAbort, note: 'אין כפתור נטישה בתפריט ההפסקה ולא בטלפון — abort רק דרך ה-api' };

  // ---- 3) abort דרך ה-api
  const tA = (await g.info()).t;
  await g.ev(() => window.__TC3D.api('missions').abort());
  await g.step(60 * 3);
  s = await g.info();
  const recA = await g.rec(tA);
  console.log(`   abort: toasts ${JSON.stringify(recA.toasts.map((x) => x.text))} · שורות ${recA.lines.map((x) => x.lineId).join(',')} · חלון ${s.choice} · retry ${s.retry} · זמינות ${s.avail.join(',')}`);
  C.ok('abort: "המשימה הופסקה — אפשר לחזור אליה מהסמן במפה", בלי חלון "נסה שוב"', recA.toasts.some((x) => /המשימה הופסקה/.test(x.text)) && !s.choice);
  C.ok('abort: בלי שורות כישלון', !recA.lines.some((x) => /fail/.test(x.lineId || '')));
  C.ok('abort: GPS/מטרה נוקו', !s.gps && !s.objective);
  await waitUntil(g, (T) => T.state().missions.available.includes('m15'), 60 * 30, 30);
  await g.tap('KeyG');
  await g.step(60);
  s = await g.info();
  C.ok('אחרי abort — G מחזיר את m15 (משיחה, מנקודת הביקורת)', s.a && s.a.step === 'm15.s1', JSON.stringify(s.a));
  MX.rows.abort.place = !!(s.a && s.a.step === 'm15.s1'); MX.rows.abort.later = MX.rows.abort.place;
  const ck2 = { x: s.x, z: s.z };

  // ---- 2) נתפסת → G
  {
    const seq = await g.seq();
    const t0 = (await g.info()).t;
    await g.ev(() => window.__TC3D.api('police').setWanted(1, 'qa'));
    await waitUntil(g, (T) => !T.api('missions').active(), 60 * 120, 20);
    await g.fstep(60 * 3);
    const evs = await g.events(['mission:failed'], seq);
    const rec = await g.rec(t0);
    console.log(`   נתפסת: ${JSON.stringify(evs.map((e) => e.p))} · toasts ${JSON.stringify(rec.toasts.map((x) => x.text))}`);
    C.ok('נתפסת → "שבתאי מפענח — נכשלה: נתפסת. G — נסה שוב"', rec.toasts.some((x) => /שבתאי מפענח — נכשלה: נתפסת/.test(x.text)));
    await g.tap('KeyG');
    await g.step(60 * 3);
    s = await g.info();
    const w = await where();
    const d = Math.hypot(s.x - ck2.x, s.z - ck2.z);
    console.log(`   נסה שוב: ${place(s)} · ${Math.round(d)} מ' · ${JSON.stringify(w)} · ${JSON.stringify(s.a)}`);
    C.ok('נסה שוב: m15.s1, בנקודת הביקורת, רכב שלם, ★0', s.a && s.a.step === 'm15.s1' && d < 60 && w.onRoad && s.dmg === 0 && s.wanted === 0, `d=${Math.round(d)}`);
    MX.rows.busted = { msg: true, place: d < 60 && w.onRoad, car: s.dmg === 0 };
    await g.ev(() => window.__TC3D.api('police').setWanted(1, 'qa'));
    await waitUntil(g, (T) => !T.api('missions').active(), 60 * 120, 20);
    await g.fstep(60 * 3);
    await g.tap('Digit1');
    await g.step(60 * 3);
    s = await g.info();
    const w2 = await where();
    C.ok('פעמיים ברצף ("1")', s.a && s.a.step === 'm15.s1' && w2.onRoad && s.dmg === 0 && s.wanted === 0, place(s));
    MX.rows.busted.twice = !!(s.a && w2.onRoad);
  }

  // ---- 2b) רכב הרוס ב-m15.s1 (setDamageMul ×5 ונסיעה ישרה לקיר)
  {
    s = await g.info();
    await g.ev(() => { const T = window.__TC3D; T.api('vehicles').setDamageMul(T.api('player').vehicle(), 5); });
    for (let k = 0; k < 6; k++) {
      const q = await g.info();
      if (q.dmg >= 0.999) break;
      const h = q.h + (k % 2 ? 1.3 : 0);
      await drive(g, [[q.x, q.z], [q.x + Math.sin(h) * 500, q.z - Math.cos(h) * 500]], { speed: 30, through: true, max: 60 * 6, until: (o, T) => { const v = T.api('vehicles').get(o.vid); return !v || v.damage >= 0.999; } });
    }
    await g.step(60 * 3);
    s = await g.info();
    await shot('wrecked');
    console.log(`   רכב הרוס: ${place(s)} · ${JSON.stringify(s.a)} · חלון ${s.choice}`);
    MX.rows.wreck = { msg: !s.a && /לנסות שוב/.test(s.choice || ''), note: s.dmg >= 0.999 ? (s.a ? 'הרכב נהרס — המשימה ממשיכה בלי הודעה (אין רכב משימה)' : 'הרכב נהרס → כישלון') : 'הרכב לא נהרס (' + s.dmg + ')' };
    C.ok('רכב השחקן הרוס באמצע m15.s1 → הודעה/כישלון "הרכב הושבת" עם נסה שוב', !s.a || !(s.dmg >= 0.999), MX.rows.wreck.note);
    // ממשיכים: יוצאים ולוקחים רכב אחר / או נסה שוב
    if (s.a) {
      await g.tap('KeyF');
      await g.step(90);
      const other = await g.ev(() => { const T = window.__TC3D, V = T.api('vehicles'), p = T.api('player').position(); return V.nearest(p.x, p.z, 120, (o) => o.driver !== 'player' && o.type !== 'police' && o.damage < 0.5); });
      console.log('   רכב אחר קרוב:', other);
      if (other) { await g.ev((id) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), v = V.get(id); P.teleport(v.x + 2, v.z, 0); T.step(2); }, other); await g.tap('KeyF'); await g.step(120); }
      s = await g.info();
      console.log(`   אחרי החלפת רכב: ${place(s)}`);
      MX.rows.wreck.place = true; MX.rows.wreck.car = !!s.vid && s.dmg < 0.5;
    }
    await g.ev(() => { const T = window.__TC3D, v = T.api('player').vehicle(); if (v) T.api('vehicles').setDamageMul(v, 1); });
  }

  // ---- 2c) נהר ליד המוסך
  const gar = await g.ev(() => { const p = window.__TC3D.api('world').poi('garage_turbo'); return { x: p.x, z: p.z }; });
  const wp = await g.ev((m) => {
    const T = window.__TC3D, W = T.api('world'), C = T.api('city');
    for (let d = 60; d < 600; d += 10) for (let i = 0; i < 36; i++) {
      const h = (i / 36) * Math.PI * 2, x = m.x + Math.sin(h) * d, z = m.z - Math.cos(h) * d;
      if (!W.isWater(x, z)) continue;
      const r = C.nearestRoad(x, z, 60);
      if (!r || W.isWater(r.x, r.z)) continue;
      return { water: { x, z }, road: r, d };
    }
    return null;
  }, gar);
  console.log('   נהר ליד המוסך:', JSON.stringify(wp));
  if (wp && (await g.info()).vid) {
    await carAt(g, { x: wp.road.x, z: wp.road.z, heading: Math.atan2(wp.water.x - wp.road.x, -(wp.water.z - wp.road.z)) });
    await drive(g, [[wp.road.x, wp.road.z], [wp.water.x, wp.water.z], [wp.water.x + (wp.water.x - wp.road.x) * 3, wp.water.z + (wp.water.z - wp.road.z) * 3]], { speed: 12, through: true, max: 60 * 12 });
    await g.step(60 * 10);
    s = await g.info();
    await shot('river');
    await g.page.keyboard.down('KeyS'); await g.fstep(60 * 4); await g.page.keyboard.up('KeyS'); await g.step(30);
    const s2 = await g.info();
    const stuck = s2.wet && Math.hypot(s2.x - s.x, s2.z - s.z) < 5;
    console.log(`   בנהר: ${place(s)} → רוורס: ${place(s2)} · ${JSON.stringify(s.a)} · חלון ${s.choice}`);
    MX.rows.water = { msg: !!s.choice, note: `בנהר: המשימה ${s.a ? 'ממשיכה' : 'נכשלה'}; הרכב ${stuck ? 'תקוע, אין חילוץ/הודעה' : 'יצא'}`, place: true, car: !stuck };
    // ממשיכים ברגל
    await g.tap('KeyF');
    await g.step(90);
  }
  // ---- 4) סיום: ברגל למוסך, ואז השיחות
  for (let k = 0; k < 8; k++) {
    s = await g.info();
    if (!s.a) { if (s.retry) { await g.tap('KeyG'); await g.step(60); continue; } break; }
    if (s.a.type === 'talk' || s.a.intro) { await waitUntil(g, (T) => { const a = T.api('missions').active(); return !a || a.type !== 'talk'; }, 60 * 150, 60); continue; }
    if (s.a.tg) {
      const d = Math.hypot(s.a.tg.x - s.x, s.a.tg.z - s.z);
      await g.fstep(Math.round((d / 6) * 60));
      await g.ev((tg) => window.__TC3D.api('player').teleport(tg.x, tg.z, 0), s.a.tg);
      await g.step(60);
      continue;
    }
    await g.step(60 * 5);
  }
  await waitUntil(g, (T) => !T.api('missions').active(), 60 * 120, 60);
  const done = await g.events(['mission:completed', 'money:changed'], 0);
  s = await g.info();
  const comp = done.filter((e) => e.type === 'mission:completed' && e.p.id === 'm15');
  const pay = done.filter((e) => e.type === 'money:changed' && /m15/.test(e.p.reason || '')).reduce((a, e) => a + (e.p.delta || 0), 0);
  C.ok('אפשר לסיים את m15 אחרי הכישלונות', comp.length === 1, JSON.stringify(s.a));
  C.ok('הכסף ניתן פעם אחת (₪400)', pay === 400, `delta=${pay}`);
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
