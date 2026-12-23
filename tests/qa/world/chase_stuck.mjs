// ביקורת המרדפים: ניידות תקועות. "תקועה" = לא יצאה מעיגול של 3.5 מ' (פחות מאורך רכב) יותר מ-4 שנ', כשהשחקן רחוק מ-25 מ' ויש מרדף.
// לכל מקום: הניידות מוצבות סביבו (כל אחת על כביש, בכיוון אחר), השחקן 160–260 מ' משם ונוסע במקשים. שימוש:
// node tests/qa/world/chase_stuck.mjs [--seeds=1,2] [--n=4 ניסיונות למקום] [--sec=14] [--lv=2] [--trace] x,z x,z … (בלי מקומות — רשת על כל העיר)
import { start } from './lib.mjs';
import { installBot } from './police_bot.mjs';
const A = process.argv.slice(2), opt = (k, d) => (A.find((a) => a.startsWith('--' + k + '=')) || `=${d}`).split('=')[1];
const seeds = opt('seeds', '1').split(','), N = +opt('n', 4), SEC = +opt('sec', 14), LV = +opt('lv', 2), TR = A.includes('--trace');
const places = A.filter((a) => !a.startsWith('--')).map((a) => a.split(',').map(Number));
let g = null; const all = []; let runs = 0, unitSec = 0;
for (const sd of seeds) {
  const q = 'nosave&tod=13&seed=' + sd;
  if (!g) g = await start({ query: q, view: [320, 180] }); else await g.open(q);
  await g.step(60); await g.ev(installBot);
  const list = places.length ? places : await g.ev(([sd, n]) => { const T = window.__TC3D, ns = T.api('city').roadGraph().nodes.filter((q) => q.x > 500 && q.z > 300 && q.x < 3700 && q.z < 3700); const out = []; for (let i = 0; i < n; i++) { const q = ns[(sd * 7919 + i * 104729) % ns.length]; out.push([Math.round(q.x), Math.round(q.z)]); } return out; }, [+sd, +opt('places', 8)]);
  for (const at of list) for (let k = 0; k < N; k++) {
    const r = await g.ev(([at, k, SEC, LV, TR]) => {
      const T = window.__TC3D, C = T.api('city'), V = T.api('vehicles'), P = T.api('player'), PO = T.api('police'), W = T.api('world');
      const rnd = (i) => { const v = Math.sin(at[0] * 12.9 + at[1] * 78.2 + k * 37.7 + i * 3.1) * 43758.5; return v - Math.floor(v); };
      window.__BOT.up(); PO.clear('test'); T.stepOnly(60);
      // השחקן: צומת 160–260 מ' מהמקום
      const ns = C.roadGraph().nodes.filter((n) => { const d = Math.hypot(n.x - at[0], n.z - at[1]); return d > 160 && d < 260; });
      const pn = ns[Math.floor(rnd(0) * ns.length)]; const r = C.nearestRoad(pn.x, pn.z);
      P.teleport(r.x, r.z, r.heading); T.stepOnly(30); window.__BOT.reset(); window.__BOT.begin();
      PO.setWanted(LV, 'test'); T.stepOnly(150);
      const us = T.state().police.list.filter((u) => u.role === 'chase' || u.role === 'intercept'), M = new Map();
      us.forEach((u, i) => {
        const a = rnd(i + 1) * 6.283, d = i === 0 && k === 0 ? 0 : 8 + rnd(i + 9) * 40, q = C.nearestRoad(at[0] + Math.cos(a) * d, at[1] + Math.sin(a) * d, 60); if (!q) return;
        const h = q.heading + (rnd(i + 5) < 0.5 ? 0 : Math.PI);
        V.teleport(u.vid, { x: q.x + Math.cos(h) * 2.2, z: q.z + Math.sin(h) * 2.2, heading: h }); M.set(u.vid, { ax: q.x, az: q.z, t: 0, tr: [] });
      });
      const out = []; let us10 = 0;
      for (let i = 0; i < SEC * 10; i++) {
        if (i % 60 === 0) PO.setWanted(LV, 'test'); // יודעים איפה הוא — מרדף, לא חיפוש
        window.__BOT.drive(20); T.stepOnly(6); const s = T.state().police, p = P.position();
        if (!s.wanted) break;
        for (const u of s.list) { if (u.role !== 'chase' && u.role !== 'intercept') continue; us10++;
          let m = M.get(u.vid); if (!m) { m = { ax: u.x, az: u.z, t: 0, tr: [] }; M.set(u.vid, m); }
          const d = Math.hypot(u.x - p.x, u.z - p.z);
          if (d < 25 || Math.hypot(u.x - m.ax, u.z - m.az) > 3.5) { if (m.t > 4) out.push({ T: +m.t.toFixed(1), x: Math.round(m.ax), z: Math.round(m.az), role: u.role, d: Math.round(d), tr: m.tr }); m.ax = u.x; m.az = u.z; m.t = 0; m.tr = []; } else m.t += 0.1;
          if (TR && i % 4 === 0) { const v = V.get(u.vid); const o = V.list().filter((q) => q.id !== u.vid && Math.hypot(q.x - u.x, q.z - u.z) < 9).map((q) => [q.id, q.driver, q.type, +(q.x - u.x).toFixed(1), +(q.z - u.z).toFixed(1), +q.speed.toFixed(1)].join('/')); m.tr.push([+(i / 10).toFixed(1), +u.x.toFixed(1), +u.z.toFixed(1), 'h' + v.heading.toFixed(2), 'v' + v.speed.toFixed(1), 'p' + u.path, 'st' + u.stuck, u.dbg || '', o.join(' ')].join(' ')); }
        }
      }
      for (const [, m] of M) if (m.t > 4) out.push({ T: +m.t.toFixed(1), x: Math.round(m.ax), z: Math.round(m.az), end: 1, tr: m.tr });
      return { out, us: us10 / 10 };
    }, [at, k, SEC, LV, TR]);
    runs++; unitSec += r.us;
    for (const o of r.out) { all.push({ sd, ...o }); console.log(`זרע ${sd} ${at} #${k}: תקועה ${o.T} שנ' ב-${o.x},${o.z} ${o.role || ''}${o.end ? ' (עד הסוף)' : ''}`); if (TR) console.log('   ' + o.tr.join('\n   ')); }
  }
}
all.sort((a, b) => b.T - a.T);
console.log(`סה"כ ${runs} ניסיונות, ${Math.round(unitSec)} שנ'-ניידת: ${all.length} תקיעות מעל 4 שנ', הארוכה ${all.length ? all[0].T : 0}, סך ${all.reduce((s, a) => s + a.T, 0).toFixed(0)} שנ'`);
if (g.errors.length) console.log('שגיאות', g.errors.slice(0, 3));
await g.end();
