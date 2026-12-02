#!/usr/bin/env node
// [r7-ch3, מסלול] m14 עם הקופה של שוקי (shuki_coupe = VH-SP-01, ‏type sport) — האם עוברים את הרמפה ב-120+ קמ"ש?
// 4 תצורות × 3 ניסיונות (מקלדת אמיתית, נקודת התחלה מוזזת קצת בכל ניסיון):
//   natural/nitro, natural/plain — גישה "טבעית": במורד מראש הדרך (3283,600) דרך הסיבוב החד, בלי קו מושלם, וגז מלא בישר;
//   stand/nitro, stand/plain — מעמידה אחרי הסיבוב (3300,671).
// בכל ניסיון: המשימה m14 בשלב הקפיצה (M.start force from 1), המהירות ±8 מ' מהרמפה, והאם השלב עבר (m14.s3).
// שימוש: node tests/chapters/ch3/flow_coupe.mjs [--no-build] [--type=sport] [--n=3] [--only=natural/nitro,...]
import { build, openGame, installBot } from './flow_lib.mjs';

const argv = process.argv.slice(2);
const opt = (k, d) => { const a = argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
if (!argv.includes('--no-build')) build();
const TYPE = opt('type', 'sport'), N = +opt('n', 3);
const ONLY = opt('only', 'natural/nitro,natural/plain,stand/nitro,stand/plain').split(',');
const RAMP = [3390.1, 668.5];
const NATURAL = [[3306, 593], [3294, 597], [3283, 600], [3273, 607], [3266, 617], [3263, 628], [3263, 640], [3267, 652], [3274, 661], [3284, 668], [3295, 671], [3307, 671], [3319, 670], [3331, 669], [3343, 668.4], [3355, 668.4], [3367, 668.5], [3379, 668.5], RAMP, [3430, 668.5], [3470, 669]];
const STAND = NATURAL.slice(10);
const { page, errors, close } = await openGame('?test&rstill&keys&nosave&tod=12', { w: 192, h: 108 });
await installBot(page);
const rows = [];
for (const conf of ONLY) {
  const [kind, nit] = conf.split('/');
  for (let k = 0; k < N; k++) {
    const pts = (kind === 'natural' ? NATURAL : STAND).map((p) => p.slice());
    // שונות קטנה בין הניסיונות: נקודת ההתחלה זזה 0/1.5/-1.5 מ' לרוחב
    const off = [0, 1.5, -1.5][k % 3];
    pts[0][1] += off;
    const r = await page.evaluate(async ([type, pts, kind, nitro, ramp]) => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
      if (M.active()) M.abort();
      const cur = P.vehicle();
      if (cur) { P.exit(); T.step(40); V.despawn(cur); }
      const h = Math.atan2(pts[1][0] - pts[0][0], -(pts[1][1] - pts[0][1]));
      const vid = V.spawn(type, { x: pts[0][0], z: pts[0][1], heading: h });
      T.step(2); P.teleport(pts[0][0] + 2, pts[0][1], h); T.step(2); P.enter(vid); T.step(60);
      M.start('m14', { force: true, from: 1 });
      T.step(10);
      let out;
      if (kind === 'natural') {
        // במורד ודרך הסיבוב כמו נהג רגיל (עד 70 קמ"ש, מאט בפניות), ומשם גז מלא
        const k = pts.findIndex((q) => q[0] === 3295);
        await window.__bot.drive(pts.slice(0, k + 1), { speed: 19, race: true, ignoreStep: true, max: 60 * 40, noUnstuck: true });
        out = await window.__bot.drive(pts.slice(k), { speed: 70, race: true, boost: nitro, rec: true, ignoreStep: true, max: 60 * 30, noUnstuck: true });
      } else out = await window.__bot.drive(pts, { speed: 70, race: true, boost: nitro, rec: true, ignoreStep: true, max: 60 * 30, noUnstuck: true });
      T.step(60);
      const a = M.active();
      const near = out.speeds.filter((q) => Math.hypot(q[0] - ramp[0], q[1] - ramp[1]) < 8);
      const kmh = near.length ? Math.max(...near.map((q) => q[2])) : null;
      const closest = Math.min(...out.speeds.map((q) => Math.hypot(q[0] - ramp[0], q[1] - ramp[1])));
      return { kmh, closest: Math.round(closest * 10) / 10, entry: out.speeds.length ? out.speeds[0][2] : null, pass: !!(a && a.stepId === 'm14.s3'), step: a && a.stepId };
    }, [TYPE, pts, kind, nit === 'nitro', RAMP]);
    rows.push({ conf, k, ...r });
    console.log(`${TYPE} ${conf} #${k + 1}: ${r.kmh ?? '—'} קמ"ש ברמפה (הכי קרוב ${r.closest} מ', כניסה לישר ${r.entry}) → ${r.pass ? 'עבר' : 'לא עבר'} (${r.step})`);
  }
}
for (const conf of ONLY) {
  const rs = rows.filter((r) => r.conf === conf);
  const ks = rs.map((r) => r.kmh || 0);
  console.log(`סיכום ${conf}: ${rs.filter((r) => r.pass).length}/${rs.length} עברו · מינ' ${Math.min(...ks)} · ממוצע ${Math.round(ks.reduce((a, b) => a + b, 0) / ks.length)} קמ"ש`);
}
console.log('קונסול:', errors.filter((e) => !/GL Driver|GPU stall/.test(e)).slice(0, 3).join(' | ') || 'אין');
await close();
