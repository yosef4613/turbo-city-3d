#!/usr/bin/env node
// מי שטס מעל העיר לא נוגע במה שמתחתיו (r5-fly-perf), והרחוב חוזר בנחיתה: node tests/air/above.mjs [--no-build]
import { start, ok, finish } from './lib.mjs';
const S = await start();
const { page, errors } = await S.open('?test&nomenu&seed=7&rq=low&tod=12', { width: 320, height: 180 });
const r = await page.evaluate(() => {
  const T = window.__TC3D, V = T.api('vehicles'), A = V.air, P = T.api('player'), out = {};
  const city = () => T.state().city, parked = () => T.api('city').parkedCars().live;
  if (P.mode() === 'drive') { P.exit(); T.step(20); }
  const id = A.spawn('heli_light', { x: 1335, z: 1832, heading: 0, alt: 80 });
  if (A.setGate) A.setGate(null); // בלי שער הרישיון של "טורבו אוויר"
  P.enter(id); T.step(2);
  const fly = (x, z, heading, alt, n, key = 'up') => { V.teleport(id, { x, z, heading, alt }); if (key) T.input.hold(key); for (let i = 0; i < n; i++) T.step(30); T.input.clear(); return A.state(id); };
  // מעל בית השכן ובית השחקן — לא נזרקים לקרקע
  const dr = T.api('home').info().door; out.home = { agl: 1e9 };
  for (let k = 0; k < 4; k++) { const h = k * Math.PI / 4; for (let i = 0; i < 5; i++) { const s = i ? fly(A.state(id).x, A.state(id).z, h, 80, 1) : fly(dr.x - Math.sin(h) * 14, dr.z + Math.cos(h) * 14, h, 80, 2); if (s.agl < out.home.agl) out.home = s; } }
  // לאורך רחוב במרכז, בגובה 25 מ': הפנסים עומדים, והמכוניות החונות נשארות תפאורה
  fly(1335, 1832, 0, 80, 2, null);
  const sl = T.api('city').parkedSlots().filter((q) => q.on && q.bay !== null && Math.hypot(q.x - 1335, q.z - 1832) < 500)[0], hd = sl.h != null ? sl.h : sl.heading || 0;
  const n = { x: sl.x - Math.sin(hd) * 45, z: sl.z + Math.cos(hd) * 45, heading: hd }, p0 = parked();
  let live = 0; V.teleport(id, { x: n.x, z: n.z, heading: n.heading, alt: 25 }); T.input.hold('up'); for (let i = 0; i < 60; i++) { T.step(5); live = Math.max(live, parked()); } T.input.clear();
  // ומעל שורת פנסים. נספר רק מה ששבר כלי הטיס עצמו (רכבי תנועה וניידות שוברים גם בלעדיו)
  const hit = new Set(), look = () => { for (const e of T.events(300)) { const q = e.payload; if (e.type === 'city:prop-broken' && q.by === id) hit.add(q.id); } }; look();
  for (const [x, z] of T.api('world').data().props.lamps.filter((l) => Math.hypot(l[0] - 1335, l[1] - 1832) < 260).slice(0, 5)) { V.teleport(id, { x, z: z + 22, heading: 0, alt: 40 }); T.input.hold('up'); for (let i = 0; i < 4; i++) { T.step(60); look(); } T.input.clear(); }
  out.broken = hit.size; out.parked = [p0, live];
  // גבוה — אין הולכי רגל; בנחיתה הם שם
  fly(n.x, n.z, n.heading || 0, 110, 10, null); out.pedsHigh = T.api('peds').count();
  V.teleport(id, { x: n.x, z: n.z, heading: n.heading || 0, alt: 70 }); T.input.hold('handbrake');
  for (let i = 0; i < 60 && !A.state(id).ground; i++) { T.step(30); if (A.state(id).agl < 30 && out.peds30 == null) out.peds30 = T.api('peds').count(); }
  T.input.clear(); out.land = A.state(id); out.pedsLow = T.api('peds').count(); out.details = city().detailTiles; out.city = Object.keys(city());
  return out;
});
ok('מעל הבית: נשארים באוויר', r.home.agl > 40, `agl ${r.home.agl}`);
ok('טיסה מעל רחוב: מכוניות חונות לא הופכות לרכבים אמיתיים', r.parked[1] <= r.parked[0], r.parked.join(' → '));
ok('טיסה מעל רחוב: פנסים ותמרורים לא נשברים', r.broken === 0, String(r.broken));
ok('בגובה 110 מ\' אין הולכי רגל', r.pedsHigh === 0, String(r.pedsHigh));
ok('בירידה הרחוב מתמלא לפני הנחיתה', r.peds30 >= 5 && r.pedsLow >= 5, `ב-30 מ': ${r.peds30}, על הקרקע: ${r.pedsLow}`);
ok('פרטי הרחוב בנויים בנחיתה', r.details > 0, String(r.details));
ok('אין שגיאות', !errors.length, errors.slice(0, 3).join(' | '));
if (process.argv.includes('--dbg')) console.log(JSON.stringify(r));
await S.close(); finish();
