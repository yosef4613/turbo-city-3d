// תלונות 4+6: נטייה בשיפוע ומעבר בשני הקצוות של הגשרים — נהיגה במקלדת, דגימת גובה/pitch/מהירות
import { open, driveLine, stepState, OUT } from './lib.mjs';
import { loadWorld } from '../../missions/world_node.mjs';
const w = loadWorld();
const E = Object.fromEntries(w.roads.edges.map((e) => [e.id, e]));
const g = await open('?test&rstill&keys&nosave&tod=12', { w: 640, h: 360 });
const { page } = g;
const ext = (pts, d) => { // מאריכים d מ' לפני ואחרי
  const [a, b] = [pts[0], pts[1]], [c, e] = [pts[pts.length - 2], pts[pts.length - 1]];
  const la = Math.hypot(b[0] - a[0], b[1] - a[1]), le = Math.hypot(e[0] - c[0], e[1] - c[1]);
  return [[a[0] - (b[0] - a[0]) / la * d, a[1] - (b[1] - a[1]) / la * d], ...pts, [e[0] + (e[0] - c[0]) / le * d, e[1] + (e[1] - c[1]) / le * d]];
};
const ALL = { 13: [13], 38: [38, 39], 86: [86], 299: [299] };
const only = (process.argv[2] || '').split(',').filter(Boolean);
const chain = only.length ? Object.fromEntries(only.map((k) => [k.split(':')[0], ALL[k.split(':')[0]]])) : ALL;
const dirs = (id) => { const o = only.find((k) => k.split(':')[0] === id); return o && o.includes(':') ? [o.split(':')[1] === 'b' ? 'אחורה' : 'קדימה'] : ['קדימה', 'אחורה']; };
const res = [];
for (const [id, ids] of Object.entries(chain)) {
  let pts = ids.flatMap((k) => E[k].pts);
  for (const dir of dirs(id)) {
    const P = ext(dir === 'קדימה' ? pts : [...pts].reverse(), 90);
    const h = Math.atan2(P[1][0] - P[0][0], -(P[1][1] - P[0][1]));
    await page.evaluate(([x, z, h]) => { const T = window.__TC3D; const Pl = T.api('player'); Pl.teleport(x, z, h); T.step(60); }, [P[0][0], P[0][1], h]);
    const S = await driveLine(page, P, { speed: 17, N: 3 });
    // ניתוח: האצה אנכית (הפרש שני של y), ירידת מהירות פתאומית, pitch
    let maxAy = 0, atAy = null, maxDrop = 0, atDrop = null, pmax = -99, pmin = 99, stuck = 0, ymax = -99, air = 0;
    const dt = 3 / 60;
    for (let k = 2; k < S.length; k++) {
      const ay = (S[k].y - 2 * S[k - 1].y + S[k - 2].y) / (dt * dt);
      if (Math.abs(ay) > Math.abs(maxAy)) { maxAy = ay; atAy = [Math.round(S[k].x), Math.round(S[k].z), +S[k].y.toFixed(1)]; }
      const drop = S[k - 1].spd - S[k].spd;
      if (drop > maxDrop) { maxDrop = drop; atDrop = [Math.round(S[k].x), Math.round(S[k].z)]; }
      pmax = Math.max(pmax, S[k].pitch || 0); pmin = Math.min(pmin, S[k].pitch || 0); ymax = Math.max(ymax, S[k].y);
      if (Math.abs(S[k].spd) < 0.5) stuck++;
      if (S[k].air) air++;
    }
    const last = S[S.length - 1], end = P[P.length - 1];
    const r = { bridge: 'e' + id + ' ' + E[id].name, dir, samples: S.length, ymax: +ymax.toFixed(1), maxAy: +maxAy.toFixed(1), atAy, maxDropKmh: +(maxDrop * 3.6).toFixed(1), atDrop, pitch: [+pmin.toFixed(1), +pmax.toFixed(1)], stuckSamples: stuck, airSamples: air, reached: Math.hypot(end[0] - last.x, end[1] - last.z) < 15, dmg: +(last.dmg || 0).toFixed(2) };
    res.push(r); console.log(JSON.stringify(r));
    // צילום על הרמפה: חוזרים לנקודה עם ה-pitch הגבוה
    const top = S.reduce((a, b) => (Math.abs(b.pitch || 0) > Math.abs(a.pitch || 0) ? b : a), S[0]);
    await page.evaluate(([x, z, h]) => { const T = window.__TC3D; T.api('player').teleport(x, z, h); T.step(40); T.render(); T.render(); }, [top.x, top.z, top.h]);
    const s2 = await stepState(page, 0);
    console.log('   ברמפה אחרי טלפורט: pitch', (s2.pitch || 0).toFixed(1), 'y', s2.y.toFixed(1));
    await page.screenshot({ path: `${OUT}/s10_e${id}_${dir === 'קדימה' ? 'f' : 'b'}.png` });
  }
}
console.log(g.log.slice(0, 5).join('\n'));
await g.close();
