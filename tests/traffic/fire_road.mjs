#!/usr/bin/env node
// שריפה והפתעת דרך יחד (3.2): אף פעם לא שתיהן באותו מקום ובאותו רגע, ושתיהן לא מתחילות בזמן משימה עם שעון. וגם: הסימן של השריפה על המפה הצבעונית.
//   node tests/traffic/fire_road.mjs [--no-build] [--shot=קובץ] · TC3D_DIST
import { launch, open } from '../ui/lib/menus_kit.mjs';
const shot = (process.argv.find((a) => a.startsWith('--shot=')) || '').slice(7);
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const L = await launch();
try {
  const G = await open(L, { size: { width: shot ? 1366 : 480, height: shot ? 768 : 270 } });
  // נהיגה ברחוב ארוך; הזמן בין ההפתעות והקילומטר הראשון — אחרי שהם עברו, "why" אומר מה עוצר
  await G.ev(() => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), R = T.api('render').renderer(); window.real = R.render; R.render = () => {};
    T.api('traffic').setDensity(0.6); if (P.mode() === 'drive') P.exit(true); T.stepOnly(30);
    window.F = () => T.api('traffic').fire(); window.S = () => F().state(); window.road = () => T.api('life').road();
    window.put = (x, z, h = 0) => { if (P.vehicle()) { const o = P.vehicle(); P.exit(true); T.stepOnly(2); V.despawn(o); } P.teleport(x, z, h); T.stepOnly(2); const v = V.spawn('sedan', { x, z, heading: h }); P.enter(v, true); T.stepOnly(20); return v; };
    window.runs = T.api('world').data().roads.edges.filter((e) => !e.bridge && ['avenue', 'street'].includes(e.cls) && e.pts.length > 1).map((e) => { let len = 0; for (let i = 1; i < e.pts.length; i++) len += Math.hypot(e.pts[i][0] - e.pts[i - 1][0], e.pts[i][1] - e.pts[i - 1][1]); const [a, b] = e.pts; return { x: a[0], z: a[1], h: Math.atan2(b[0] - a[0], -(b[1] - a[1])), len }; }).filter((q) => q.len > 260);
  });
  // 1. שריפה בסביבה — הפתעה לא מתחילה; רחוק ממנה כן
  const a = await G.ev(() => { put(1335, 1832); let on = false; for (let i = 0; i < 30 && !on; i++) on = F().start(1335, 1832, 40, 300); __TC3D.stepOnly(10); const s = S(); return { on, busy: road().busy, d: s && Math.round(Math.hypot(s.x - 1335, s.z - 1832)) }; });
  ok('שריפה בסביבה: הפתעה לא מתחילה', a.on && a.busy === 'fire', JSON.stringify(a));
  if (shot) {
    await G.ev(() => { __TC3D.api('render').renderer().render = real; const s = S(); __TC3D.api('ui').openMap(); __TC3D.api('ui').mapView(s.x, s.z, 0.6); });
    const t = Date.now(); while (Date.now() - t < 45000) { const q = await G.ev(() => { __TC3D.step(1); return __TC3D.api('ui').mapTiles(); }); if (q.usable && q.miss === 0) break; await new Promise((r) => setTimeout(r, 30)); }
    await L.page?.screenshot?.({ path: shot }) ?? (G.page && (await G.page.screenshot({ path: shot, type: 'jpeg', quality: 85 })));
    await G.ev(() => { __TC3D.api('ui').closeMap ? __TC3D.api('ui').closeMap() : 0; __TC3D.api('render').renderer().render = () => {}; });
  }
  ok('הסימן של השריפה במפה', await G.ev(() => __TC3D.api('ui').markers().some((m) => m.id === 'fire')));
  const b = await G.ev(() => { const s = S(), q = runs.find((r) => Math.hypot(r.x - s.x, r.z - s.z) > 1200); put(q.x, q.z, q.h); return { busy: road().busy, fire: !!S() }; });
  ok('רחוק מהשריפה: ההפתעות מותרות', b.fire && b.busy !== 'fire', JSON.stringify(b));
  // 2. משימה עם שעון מתחילה, והשריפה רחוקה — היא נגמרת; וחדשה לא פורצת
  const c = await G.ev(() => { const M = __TC3D.api('missions'), was = M.active, before = !!S(); M.active = () => ({ id: 'x', stepId: 'x', timeLeft: 100, target: { x: 0, z: 0 } }); __TC3D.stepOnly(60); const after = !!S(); F().setNext(0); __TC3D.stepOnly(600); const fresh = !!S(), rb = road().busy, held = F().stat().held; const st = M.active().timeLeft === 100; M.active = was; return { before, after, fresh, rb, held, st }; });
  ok('שעון של משימה (מדומה): שריפה רחוקה נגמרת, חדשה לא פורצת, הפתעה לא מתחילה, והרחוב פתוח', c.st && c.before && !c.after && !c.fresh && c.rb === 'mission' && c.held === 0, JSON.stringify(c));
  // 3. הפתעה קורית עכשיו — שריפה מחכה, ופורצת אחריה
  const d = await G.ev(() => {
    const ids = __TC3D.api('life').roadList().map((s) => s.id); let id = null; F().clear();
    for (let k = 0; k < runs.length && k < 80 && !id; k++) { const q = runs[(k * 13 + 5) % runs.length]; put(q.x + Math.cos(q.h) * 2.4, q.z + Math.sin(q.h) * 2.4, q.h); F().setNext(9e3); for (const i of ids) if (__TC3D.api('life').roadStart(i)) { id = i; break; } }
    F().setNext(0); __TC3D.stepOnly(120); const during = !!S(), still = road().id, wait = Math.round(F().nextIn()); __TC3D.api('life').roadEnd(); F().setNext(0); put(1335, 1832); F().setNext(0); const r0 = F().stat().rejects; let after = false; for (let i = 0; i < 300 && !after; i++) { __TC3D.stepOnly(20); after = !!S(); } return { id, still, during, wait, after, rejects: F().stat().rejects - r0, next: Math.round(F().nextIn()), active: !!__TC3D.api('missions').active(), busy: road().busy }; // בעיר העתיקה, שם תמיד יש בניין מתאים
  });
  ok('הפתעה קורית: שריפה לא פורצת ומחכה, ופורצת אחריה', d.id && d.still && !d.during && d.wait > 30 && d.after, JSON.stringify(d));
  ok('אין שגיאות', !G.errors.length, G.errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e.stack || e).slice(0, 500)); }
await L.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר.'); process.exit(bad ? 1 : 0);
