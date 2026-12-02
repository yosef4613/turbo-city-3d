// תלונה 2: רכב משימה שהושבת — "הרכב הושבת" + נסה שוב; בהדרכה (m01–m03) הרכב מתוקן.
// מקלדת אמיתית (?keys). קיצורים: start force למשימה, setDamageMul כדי להגיע להשבתה מהר יותר (לא עוקף את הלוגיקה).
import { open, stepState, keyState, OUT } from './lib.mjs';
const g = await open('?test&rstill&keys&nosave&tod=12', { w: 640, h: 360 });
const { page } = g;
const ev = (fn, a) => page.evaluate(fn, a);
const info = () => ev(() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
  const a = M.active(), vid = P.vehicle(), v = vid && V.get(vid), tm = vid && V.telemetry ? V.telemetry(vid) : null;
  const ch = document.querySelector('.choice.on, [class*=choice].on');
  const ban = document.querySelector('.banner');
  return { a: a ? a.id + ':' + a.stepId + ' "' + a.objective + '"' : null, vid, dmg: v ? +v.damage.toFixed(2) : null, wet: tm ? !!tm.inWater : null, x: v ? Math.round(v.x) : null, z: v ? Math.round(v.z) : null, y: v ? +v.y.toFixed(1) : null, mode: P.mode(), choice: ch ? ch.innerText.replace(/\s+/g, ' ').slice(0, 80) : null, banner: ban ? ban.innerText.replace(/\s+/g, ' ').slice(0, 60) : null };
});
const evs = (re) => ev((re) => window.__TC3D.events(400).filter((e) => new RegExp(re).test(e.type)).slice(-6).map((e) => e.type + ' ' + JSON.stringify(e.payload).slice(0, 90)), re);
const step = (n) => ev((n) => window.__TC3D.step(n), n);
const tapKey = async (c) => { await page.keyboard.down(c); await step(2); await page.keyboard.up(c); await step(2); };

async function startMission(id) {
  await ev((id) => { const T = window.__TC3D, M = T.api('missions'); if (M.active()) M.abort(); M.start(id, { force: true }); T.step(90); }, id);
  for (let k = 0; k < 40; k++) {
    const s = await ev(() => { const T = window.__TC3D, a = T.api('missions').active(); if (!a) return null; const V = T.api('vehicles'); const vid = a.needVid || ((a.need === 'role' || a.need === 'vehicle') && a.target ? V.nearest(a.target.x, a.target.z, 10) : null); return { intro: a.intro, type: a.type, need: a.need, vid, cur: T.api('player').vehicle() }; });
    if (!s) break;
    if (s.intro || s.type === 'talk') { await step(120); continue; }
    if (s.vid && s.vid !== s.cur) {
      await ev((vid) => { const T = window.__TC3D; const P = T.api('player'); if (P.vehicle()) { P.exit(); T.step(90); } if (T.api('vehicles').get(vid)) P.enter(vid); T.step(120); }, s.vid);
      continue;
    }
    if (s.need && k < 6) { await step(60); continue; }
    break;
  }
  return info();
}
// ריסוק אמיתי: בניין גדול קרוב; בכל סיבוב הרכב מוצב 30 מ' ממנו (קיצור) ונוסע לתוכו במקלדת עד שנעצר
async function ram(maxRounds, label) {
  const box = await ev(() => { const T = window.__TC3D, C = T.api('city'), P = T.api('player'), v = T.api('vehicles').get(P.vehicle());
    const bs = (C.collidersNear(v.x, v.z, 150) || []).filter((b) => b.maxX - b.minX > 10 && b.maxZ - b.minZ > 10 && !b.rail);
    bs.sort((a, b) => Math.hypot((a.minX + a.maxX) / 2 - v.x, (a.minZ + a.maxZ) / 2 - v.z) - Math.hypot((b.minX + b.maxX) / 2 - v.x, (b.minZ + b.maxZ) / 2 - v.z));
    const b = bs[0]; return b && { cx: (b.minX + b.maxX) / 2, cz: (b.minZ + b.maxZ) / 2, hx: (b.maxX - b.minX) / 2, hz: (b.maxZ - b.minZ) / 2 }; });
  console.log(`   ${label} בניין:`, JSON.stringify(box));
  const ks = keyState(page);
  for (let r = 0; r < maxRounds; r++) {
    await ks.off();
    const ok = await ev(([b, r]) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), vid = P.vehicle(); if (!vid) return false;
      const side = r % 4, dx = [1, 0, -1, 0][side], dz = [0, 1, 0, -1][side];
      const x = b.cx + dx * (b.hx + 30), z = b.cz + dz * (b.hz + 30); V.teleport(vid, { x, z, heading: Math.atan2(-dx, dz) }); T.step(30); return true; }, [box, r]);
    if (!ok) break;
    await ks.set('up', true);
    let mx = 0;
    for (let k = 0; k < 60; k++) { const st = await stepState(page, 6); mx = Math.max(mx, st.spd); if (mx > 5 && Math.abs(st.spd) < 1) break; }
    await ks.set('up', false);
    await step(30);
    const s = await info();
    console.log(`   ${label} סיבוב ${r}: שיא ${Math.round(mx * 3.6)} קמ"ש, dmg=${s.dmg} a=${s.a} choice=${s.choice}`);
    if (!s.a || s.choice) break;
  }
  await ks.off();
}
const R = {};
// ===== A: הדרכה m02 — ריסוק בקיר → הרכב מתוקן, המשימה ממשיכה =====
console.log('A: m02 ריסוק');
console.log('  התחלה', JSON.stringify(await startMission('m02')));
await ev(() => { const T = window.__TC3D; T.api('vehicles').setDamageMul(T.api('player').vehicle(), 5); });
await ram(25, 'A');
R.A = { s: await info(), ev: await evs('mission:failed|vehicle:destroyed') };
console.log('  סוף A', JSON.stringify(R.A));
const toastA = await ev(() => window.__TC3D.state().ui);
console.log('  ui', JSON.stringify(toastA).slice(0, 300));

// ===== B: הדרכה m02 — נכנסים לנהר → נכשלה? נסה שוב (מקש 1) =====
console.log('B: m02 טביעה');
await startMission('m02');
const wp = await ev(() => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), W = T.api('world'), vid = P.vehicle(), v = V.get(vid);
  for (let d = 10; d < 400; d += 5) for (let i = 0; i < 32; i++) { const h = (i / 32) * Math.PI * 2, x = v.x + Math.sin(h) * d, z = v.z - Math.cos(h) * d; if (W.isWater(x, z)) { V.teleport(vid, { x: v.x, z: v.z, heading: h }); T.step(20); return { d, h: +h.toFixed(2) }; } } return null; });
console.log('  מים בכיוון', JSON.stringify(wp));
{ const ks = keyState(page); await ks.set('up', true); for (let k = 0; k < 120; k++) { await step(6); const s = await stepState(page, 0); if (k % 20 === 0) { const i2 = await info(); console.log('   ', JSON.stringify(i2)); if (i2.wet) break; } } await ks.off(); }
for (let k = 0; k < 40; k++) { await step(15); const s = await info(); if (!s.a || s.choice) break; }
const b1 = await info(); console.log('  אחרי טביעה', JSON.stringify(b1));
await page.screenshot({ path: `${OUT}/s11_B_drowned.png` });
await tapKey('Digit1'); await step(120);
const b2 = await info(); console.log('  אחרי "נסה שוב" (1)', JSON.stringify(b2));
await page.screenshot({ path: `${OUT}/s11_B_retry.png` });
R.B = { b1, b2 };

// ===== C: לא הדרכה — m04 ריסוק עד השבתה → "הרכב הושבת" → G נסה שוב =====
console.log('C: m04 ריסוק');
console.log('  התחלה', JSON.stringify(await startMission('m04')));
await ev(() => { const T = window.__TC3D; T.api('vehicles').setDamageMul(T.api('player').vehicle(), 5); });
await ram(30, 'C');
const c1 = await info(); console.log('  אחרי ריסוק', JSON.stringify(c1), JSON.stringify(await evs('mission:failed|vehicle:destroyed')));
await page.screenshot({ path: `${OUT}/s11_C_wrecked.png` });
await tapKey('Escape'); await step(10); // סוגרים את חלון הבחירה? (נבדוק ש-G עדיין עובד)
const c1b = await info(); console.log('  אחרי Esc', JSON.stringify(c1b));
await tapKey('KeyG'); await step(120);
const c2 = await info(); console.log('  אחרי G', JSON.stringify(c2));
// אפשר לנסוע?
{ const ks = keyState(page); await ks.set('up', true); const a = await stepState(page, 0); for (let k = 0; k < 30; k++) await step(6); const b = await stepState(page, 0); await ks.off(); console.log('  נסיעה אחרי נסה שוב:', Math.round(Math.hypot(b.x - a.x, b.z - a.z)), 'מ׳ ב-3 שנ׳, מהירות', (b.spd * 3.6).toFixed(0)); }
await page.screenshot({ path: `${OUT}/s11_C_retry.png` });
console.log(g.log.slice(0, 5).join('\n'));
await g.close();
