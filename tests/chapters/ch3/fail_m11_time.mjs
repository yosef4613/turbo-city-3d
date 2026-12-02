#!/usr/bin/env node
// שימוש: node tests/chapters/ch3/fail_m11_time.mjs [--caps=20,25] [--from=lookout,airport]
// מדידת הוגנות של m11.s1 ‏(timeLimit 180): כמה זמן משחק לוקחת הנסיעה במקלדת לארכיון העירייה מהמקומות שבהם השחקן
// עונה לשיחה של ריבי (m11 היא שיחה — G בכל מקום, 30 שנ' אחרי m10; ‏m10 נגמרת בתצפית הגבעות). בלי משימה פעילה (רק נהיגה).
// מדפיס שורת MATRIX עם הזמנים. ✗ כשהזמן מעל 180 מהתצפית במהירות "רגילה".
import { open, checker, completeUpTo, flushComms, carAt, onRoad, roadPath, drive } from './fail_lib.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const CAPS = arg('caps', '22,27').split(',').map(Number); // מ'/ש' (22 ≈ 80 קמ"ש, 27 ≈ 97 קמ"ש)
const FROM = { lookout: { x: 3452, z: 552 }, airport: { x: 1860, z: 3348 }, marina: { x: 975, z: 1180 } };
const froms = arg('from', 'lookout').split(',');
const C = checker('m11 זמן ');
const g = await open('?test&rstill&keys&nosave&tod=10');
const out = [];
try {
  await completeUpTo(g, 'm11');
  await flushComms(g);
  for (const f of froms) for (const cap of CAPS) {
    const r0 = await onRoad(g, FROM[f].x, FROM[f].z, 150);
    await carAt(g, { x: r0.x, z: r0.z, heading: r0.heading }, 'pickup');
    await g.ev(() => { const T = window.__TC3D; T.api('police').clear('qa'); T.api('vehicles').repair(T.api('player').vehicle()); });
    const pts = await roadPath(g, { x: 1871, z: 1847 });
    let L = 0; for (let k = 1; k < pts.length; k++) L += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
    const t0 = (await g.info()).t;
    const trail = [];
    const r = await drive(g, pts, { speed: cap, stopShort: 12, max: 60 * 420, N: 6, trail });
    const s = await g.info();
    const secs = Math.round(s.t - t0);
    const d = Math.round(Math.hypot(s.x - 1871, s.z - 1847));
    console.log(`   ${f} → ארכיון · תקרה ${Math.round(cap * 3.6)} קמ"ש · ${Math.round(L)} מ' · ${r.why} · ${secs} שנ' · שיא ${r.maxK} · נשאר ${d} מ' · נזק ${s.dmg} ★${s.wanted}`);
    if (d >= 30) console.log('   מסלול (x,z,קמ"ש,התקדמות):', JSON.stringify(trail.filter((_, k) => k % 2 === 0).map((x) => x.slice(0, 4))));
    out.push({ from: f, cap: Math.round(cap * 3.6), dist: Math.round(L), secs, reached: d < 30, dmg: s.dmg });
  }
  const lk = out.filter((x) => x.from === 'lookout' && x.reached);
  if (lk.length) C.ok('מהתצפית (סוף m10) — מגיעים ב-180 שנ׳ בנהיגה רגילה (~80 קמ"ש)', lk[0].secs <= 180, `${lk[0].secs} שנ׳ ב-${lk[0].cap} קמ"ש`);
} catch (e) {
  console.error(e);
  C.ok('בלי חריגה', false, e.message);
} finally {
  await g.close();
}
console.log('MATRIX ' + JSON.stringify({ id: 'm11time', runs: out }));
process.exit(C.summary() ? 1 : 0);
