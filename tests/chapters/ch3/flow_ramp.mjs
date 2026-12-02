#!/usr/bin/env node
// [r7-ch3, מסלול] m14 — האם אפשר להגיע ל-120 קמ"ש ברמפה? לכל רכב: מתחילים במשימה בשלב הקפיצה (m14.s2),
// נוסעים במקלדת אמיתית (W + ניטרו בקטעים ישרים) מהדרך המפותלת דרך הסיבוב החד אל הרמפה, ורושמים את המהירות ברמפה
// ואם השלב עבר. גם: מה רואים בזמן ה"טיסה" (y של הרכב ליד הרמפה), ומה קורה אחרי הנחיתה.
// שימוש: node tests/chapters/ch3/flow_ramp.mjs [--no-build] [--cars=oldpickup,sedan,sport] [--shots]
import path from 'node:path';
import { build, openGame, installBot, mkdir } from './flow_lib.mjs';

const argv = process.argv.slice(2);
if (!argv.includes('--no-build')) build();
const CARS = ((argv.find((a) => a.startsWith('--cars=')) || '--cars=oldpickup,sedan,sport').slice(7)).split(',');
const SHOTS = argv.includes('--shots');
const OUT = '/tmp/ch3/flow/ramp';
mkdir(OUT);
const { page, errors, close } = await openGame('?test&rstill&keys&nosave&tod=12', { w: 192, h: 108 });
await installBot(page);
const ev = (fn, a) => page.evaluate(fn, a);
const ramp = await ev(() => { const T = window.__TC3D; const s = T.api('missions'); return null; });
// הדרך: מצומת ראש הגבעה (3374,574) במורד אל הסיבוב החד (3284,668) ובעלייה אל הרמפה (3390,668.5), וממשיכים מזרחה
const ROAD = [[3374, 574], [3362, 575], [3351, 577], [3339, 580], [3328, 584], [3317, 589], [3306, 593], [3294, 597], [3283, 600], [3273, 607], [3266, 617], [3263, 628], [3263, 640], [3267, 652], [3274, 661], [3284, 668], [3295, 671], [3307, 671], [3319, 670], [3331, 669], [3343, 668.4], [3355, 668.4], [3367, 668.5], [3379, 668.5], [3390.1, 668.5], [3403, 668], [3415, 668], [3427, 669], [3438, 671], [3450, 673], [3462, 675], [3474, 677]];
const results = [];
for (const car of CARS) {
  for (const variant of ['road', 'standing']) {
    const pts = variant === 'road' ? ROAD : ROAD.slice(16);
    const r = await ev(async ([car, pts]) => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
      if (M.active()) M.abort();
      const cur = P.vehicle();
      if (cur) { P.exit && P.exit(); T.step(30); }
      const h = Math.atan2(pts[1][0] - pts[0][0], -(pts[1][1] - pts[0][1]));
      const vid = V.spawn(car, { x: pts[0][0], z: pts[0][1], heading: h });
      T.step(2); P.teleport(pts[0][0] + 2, pts[0][1], h); T.step(2); P.enter(vid); T.step(60);
      if (cur && cur !== vid) V.despawn(cur);
      M.start('m14', { force: true, from: 1 });
      T.step(10);
      const a0 = M.active();
      const tg = a0 && a0.target;
      // עד היציאה מהסיבוב החד — נהיגה רגילה; משם — גז מלא וניטרו אל הרמפה
      const k = pts.findIndex((q) => q[0] === 3295 && q[1] === 671);
      const r1 = k > 1 ? await window.__bot.drive(pts.slice(0, k + 1), { speed: 15, race: true, ignoreStep: true, max: 60 * 60, noUnstuck: true }) : { speeds: [], maxK: 0 };
      const res = await window.__bot.drive(pts.slice(Math.max(0, k)), { speed: 60, race: true, boost: true, rec: true, ignoreStep: true, max: 60 * 30, noUnstuck: true });
      res.enterK = res.speeds.length ? res.speeds[0][2] : null;
      // נותנים לשלב להחליט (הקפיצה המדומה — 0.6 שנ' אחרי הרמפה)
      T.step(90);
      const a = M.active();
      const near = res.speeds.filter(([x, z]) => Math.hypot(x - tg.x, z - tg.z) < 8);
      const vAt = near.length ? Math.max(...near.map((q) => q[2])) : null;
      const closest = res.speeds.reduce((b, q) => { const d = Math.hypot(q[0] - tg.x, q[1] - tg.z); return d < b.d ? { d, q } : b; }, { d: 1e9 });
      const evs = T.events(200).filter((e) => /mission|stunt|vehicle:airborne|vehicle:landed/.test(e.type)).slice(-8).map((e) => e.type + (e.payload && e.payload.reason ? ':' + e.payload.reason : ''));
      const v = V.get(vid);
      return { car, ramp: tg, enterK: res.enterK, kmhAtRamp: vAt, closest: { d: Math.round(closest.d * 10) / 10, at: closest.q }, maxK: res.maxK, why: res.why, stepAfter: a && a.stepId, objective: a && a.objective, evs, end: v && [Math.round(v.x), Math.round(v.z), Math.round(v.y)], dmg: v && Math.round(v.damage * 100), profile: res.speeds.filter((q, i) => i % 6 === 0).map((q) => q.join(',')).join(' ') };
    }, [car, pts]);
    r.variant = variant;
    results.push(r);
    console.log(`${car} (${variant === 'road' ? 'מהדרך — דרך הסיבוב החד' : 'מעמידה אחרי הסיבוב'}): ביציאה מהסיבוב ${r.enterK} → ברמפה ${r.kmhAtRamp ?? '—'} קמ"ש (הכי קרוב ${r.closest.d} מ'), שיא ${r.maxK} · אחרי: ${r.stepAfter} "${r.objective}" · ${r.evs.join(', ')} · סוף ${r.end} נזק ${r.dmg}%`);
    console.log('   פרופיל:', r.profile);
    if (SHOTS) { await page.setViewportSize({ width: 960, height: 540 }); await ev(() => { window.__TC3D.render(); window.__TC3D.render(); }); await page.screenshot({ path: path.join(OUT, `${car}_${variant}_after.png`) }); await page.setViewportSize({ width: 192, height: 108 }); }
  }
}
const se = await ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')));
console.log('שגיאות מערכת:', se.length ? se.join(' | ') : 'אין', '· קונסול:', errors.length ? errors.slice(0, 3).join(' | ') : 'אין');
await close();
