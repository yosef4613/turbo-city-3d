// ביקורת התנועה (מכונה 61) — תרחישים של שחקן: יורד לכביש לפני רכב, עומד ליד מעבר חצייה, חוסם נתיב ברכב, נגד הכיוון,
// עומד על המסילה, הולך לתוך אוטובוס. שימוש: node tests/qa/world/traffic_scen.mjs [תרחיש,תרחיש…]
import { start } from './lib.mjs';
import { STAND } from './traffic_watch.mjs';
const only = process.argv[2] ? process.argv[2].split(',') : null;
const want = (n) => !only || only.includes(n);
const g = await start({ base: '?test=traffic&keys', query: 'seed=5&tod=12' });
const say = (n, o) => console.log('##', n, JSON.stringify(o));

// כלי עזר בדף
await g.ev(() => {
  const T = window.__TC3D, V = T.api('vehicles'), C = T.api('city'), P = T.api('player'), A = T.api('traffic'), D = window.__TC3D_trafficDbg;
  const H = (window.__H = {});
  H.step = (n) => { for (let i = 0; i < n; i++) T.input.tap('zz'); };
  H.foot = () => { if (P.vehicle()) { P.exit(); H.step(200); } return P.mode(); };
  H.off = (m, d) => ({ x: m.x + Math.cos(m.heading) * d, z: m.z + Math.sin(m.heading) * d });
  H.box = (g, x, z, r) => { const s = V.spec(g.type); const dx = x - g.x, dz = z - g.z; const f = dx * Math.sin(g.heading) - dz * Math.cos(g.heading), l = dx * Math.cos(g.heading) + dz * Math.sin(g.heading); return Math.hypot(Math.max(0, Math.abs(f) - s.len / 2), Math.max(0, Math.abs(l) - s.w / 2)) - r; };
  H.road = (k) => { const sq = T.api('world').poi('city_square'); const tr = [[sq.x, sq.z], [sq.x + 600, sq.z], [sq.x - 600, sq.z + 300], [sq.x, sq.z - 700], [sq.x + 300, sq.z + 700]][k % 5]; return D.singleLane(tr[0], tr[1], 150); };
  H.D = D; H.D.sl = D.singleLane;
});

if (want('step')) {
  // יורד לכביש כשרכב במרחק gap ממנו: נעצר? פוגע?
  for (const gap of [40, 22, 14]) {
    const r = await g.ev(({ gap }) => {
      const T = window.__TC3D, H = window.__H, A = T.api('traffic'), V = T.api('vehicles'), P = T.api('player');
      H.foot();
      const R = H.road(1); const pt = R.at(75), o = H.off(pt, 5.2);
      P.teleport(o.x, o.z, pt.heading - Math.PI / 2); T.step(5); A.clearArea(pt.x, pt.z, 200); T.step(2);
      const vid = A.spawnAi('sedan', R.at(8), { behavior: 'cruise' });
      let going = false, minD = 1e9, vAt = 0, i = 0, contact = 0, vHit = 0, stopT = 0;
      for (; i < 900; i++) {
        H.step(1);
        const c = V.get(vid); if (!c) break;
        const p = P.position();
        const f = (pt.x - c.x) * Math.sin(c.heading) - (pt.z - c.z) * Math.cos(c.heading);
        if (!going && f < gap) { going = true; vAt = c.speed; T.input.hold('up'); H.t0 = i; }
        if (going) { const q = p; if ((q.x - o.x) ** 2 + (q.z - o.z) ** 2 > 4.6 ** 2) T.input.release('up'); }
        const d = H.box(c, p.x, p.z, 0.3);
        if (d < minD) minD = d;
        if (d < 0.05 && c.speed > 0.5) { contact++; vHit = Math.max(vHit, c.speed); }
        if (going && Math.abs(c.speed) < 0.3) stopT++;
        if (going && i > H.t0 + 480) break;
      }
      T.input.clear();
      const c = V.get(vid);
      return { gap, vAt: +vAt.toFixed(1), minD: +minD.toFixed(2), contactTicks: contact, vHit: +vHit.toFixed(1), stopSec: +(stopT / 60).toFixed(1), end: c && +c.speed.toFixed(1), ag: H.D.agent(vid) };
    }, { gap });
    say('step', r);
    if (gap === 22) await g.shot('scen_step');
  }
}
if (want('zebra')) {
  // מעבר חצייה בלי רמזור: רכב מגיע, השחקן עומד על השפה ופונה לכביש — עוצר? ואז חוצים במקש — ממתין עד שעברנו?
  const spots = await g.ev(() => {
    const T = window.__TC3D, H = window.__H, C = T.api('city'); H.foot();
    const sq = T.api('world').poi('city_square');
    return T.api('peds').crossings(sq.x, sq.z, 1800).filter((X) => !X.sig && [30, 42, 55].every((d) => C.onRoad(X.x + Math.sin(X.heading) * d, X.z - Math.cos(X.heading) * d))).filter((_, i) => i % 3 === 0).slice(0, 5).map((X) => ({ x: X.x, z: X.z, h: X.heading, cA: X.cA, cB: X.cB }));
  });
  let n = 0;
  for (const X of spots) {
    const r = await g.ev((X) => {
      const T = window.__TC3D, H = window.__H, A = T.api('traffic'), V = T.api('vehicles'), P = T.api('player');
      const dx = X.cB[0] - X.cA[0], dz = X.cB[1] - X.cA[1], L = Math.hypot(dx, dz);
      P.teleport(X.cA[0] - (dx / L) * 7, X.cA[1] - (dz / L) * 7, Math.atan2(dx, -dz)); T.step(3); A.clearArea(X.x, X.z, 120); T.step(2);
      const s = 52, hx = X.x + Math.sin(X.h) * s, hz = X.z - Math.cos(X.h) * s;
      const vid = A.spawnAi('sedan', { x: hx, z: hz, heading: X.h + Math.PI }, {});
      H.step(20); P.teleport(X.cA[0], X.cA[1], Math.atan2(dx, -dz));
      let vmin = 99, dmin = 99, tPass = null;
      for (let i = 0; i < 560; i++) { H.step(1); const c = V.get(vid); if (!c) break; const d = (c.x - X.x) * Math.sin(X.h) - (c.z - X.z) * Math.cos(X.h); if (d > 2) { vmin = Math.min(vmin, c.speed); dmin = Math.min(dmin, d); } else if (tPass == null) tPass = +(i / 60).toFixed(1); }
      const c0 = V.get(vid);
      return { vid, stopped: vmin < 0.5 && tPass == null, vmin: +vmin.toFixed(1), dist: +dmin.toFixed(1), tPass, why: c0 && H.D.agent(vid) && H.D.agent(vid).reason };
    }, X);
    if (r.stopped) {
      if (n++ === 0) await g.shot('scen_zebra_wait');
      await g.page.keyboard.down('KeyW'); await g.step(200); await g.page.keyboard.up('KeyW');
      r.cross = await g.ev(({ vid, X }) => { const V = window.__TC3D.api('vehicles'), p = window.__TC3D.api('player').position(), c = V.get(vid); return { car: c && +((c.x - X.x) * Math.sin(X.h) - (c.z - X.z) * Math.cos(X.h)).toFixed(1), walked: +Math.hypot(p.x - X.cA[0], p.z - X.cA[1]).toFixed(1), of: +Math.hypot(X.cB[0] - X.cA[0], X.cB[1] - X.cA[1]).toFixed(1) }; }, { vid: r.vid, X });
      await g.step(300);
      r.after = await g.ev((vid) => { const c = window.__TC3D.api('vehicles').get(vid); return c && +c.speed.toFixed(1); }, r.vid);
    } else if (n === 0) await g.shot('scen_zebra_pass');
    say('zebra', { at: [Math.round(X.x), Math.round(X.z)], ...r });
  }
}
if (want('block')) {
  // רכב השחקן עומד לרוחב נתיב יחיד 60 שנ': מה עושה התור מאחוריו
  const r = await g.ev(() => {
    const T = window.__TC3D, H = window.__H, A = T.api('traffic'), V = T.api('vehicles'), P = T.api('player');
    const R = H.road(1), pt = R.at(80);
    const v0 = P.vehicle() || V.spawn('sedan', pt, { driver: 'none' });
    P.teleport(pt.x, pt.z, pt.heading); T.step(3);
    V.teleport(v0, { x: pt.x, z: pt.z, heading: pt.heading }); if (!P.vehicle()) P.enter(v0); H.step(240);
    A.clearArea(pt.x, pt.z, 220); H.step(2);
    const ids = []; for (const s of [50, 36, 22, 8]) ids.push(A.spawnAi('hatch', R.at(s), {}));
    const gone = {}, passed = {}; let horns = 0;
    const At = T.api('audio'); const pl0 = At.play; At.play = (n, o) => { if (n === 'horn') horns++; return pl0.call(At, n, o); };
    for (let i = 0; i < 3600; i++) {
      H.step(1);
      if (i % 10 === 0) for (const id of ids) { const c = V.get(id); if (!c) { if (!gone[id]) gone[id] = [Math.round(i / 60), ids.indexOf(id)]; continue; } const ag = H.D.agent(id); if (ag && (ag.lane !== R.id || ag.s > 90) && !passed[id]) passed[id] = Math.round(i / 60); }
      if (i === 900) T.render();
    }
    At.play = pl0;
    return { veh: P.vehicle(), gone, passed, horns, left: ids.map((id) => H.D.agent(id)).filter(Boolean) };
  });
  await g.shot('scen_block');
  say('block', r);
}
if (want('head')) {
  // נוסעים נגד הכיוון ב-~45 קמ"ש מול רכב שבא: בולם? סוטה? צופר? מה המהירות במגע
  const r = await g.ev(() => {
    const T = window.__TC3D, H = window.__H, A = T.api('traffic'), V = T.api('vehicles'), P = T.api('player');
    const R = H.road(1), pt = R.at(140 < R.L ? 130 : R.L - 10);
    let v0 = P.vehicle() || V.spawn('sedan', pt, { driver: 'none' });
    P.teleport(pt.x, pt.z, 0); V.teleport(v0, { x: pt.x, z: pt.z, heading: pt.heading + Math.PI }); if (!P.vehicle()) P.enter(v0); H.step(200);
    A.clearArea(pt.x, pt.z, 260); H.step(2);
    const b = R.at(8); const vid = A.spawnAi('sedan', b, {});
    let minD = 1e9, vc = null, lat = 0; const tr = []; const ev = [];
    H.step(60);
    for (let i = 0; i < 700; i++) {
      const me = V.get(P.vehicle()); if (me.speed < 12) T.input.hold('up'); else T.input.release('up');
      H.step(1);
      const c = V.get(vid); if (!c) break; const d = Math.hypot(c.x - me.x, c.z - me.z);
      if (i % 40 === 0) tr.push([Math.round(d), +me.speed.toFixed(1), +c.speed.toFixed(1), H.D.agent(vid) && H.D.agent(vid).d]);
      if (d < minD) { minD = d; vc = [+me.speed.toFixed(1), +c.speed.toFixed(1)]; }
    }
    T.input.clear();
    return { minD: +minD.toFixed(1), vAtMin: vc, tr };
  });
  await g.shot('scen_head');
  say('head', r);
}
if (want('rail')) {
  // עומדים על המסילה ברגל / מחנים עליה רכב, במקום שבו היא בגובה הקרקע: צופרת? בולמת? פוגעת? ולאחר שזזים — ממשיכה?
  for (const kind of ['foot', 'car']) {
    const r = await g.ev(({ kind }) => {
      const T = window.__TC3D, H = window.__H, V = T.api('vehicles'), P = T.api('player'), W = T.api('world');
      const rl = H.D.rail && H.D.rail(); if (!rl) return 'אין גישה לרכבת בבנייה הזאת';
      const pa = rl.path, tr = rl.trains[0], q = {};
      let bs = null; for (let s = 0; s < pa.L; s += 6) { pa.at(s, q); const e = q.y - W.heightAt(q.x, q.z); if (e < 1.05 && !W.isWater(q.x, q.z)) { let ok = true; for (let k = -40; k <= 40; k += 10) { const o = {}; pa.at(s + k, o); if (o.y - W.heightAt(o.x, o.z) > 1.05) ok = false; } if (ok) { bs = s; break; } } }
      if (bs == null) return 'אין קטע בגובה הקרקע';
      pa.at(bs, q); const x = q.x - q.tz * tr.off, z = q.z + q.tx * tr.off, h = Math.atan2(q.tx, -q.tz);
      let car = null;
      if (kind === 'foot') { H.foot(); P.teleport(x, z, h + Math.PI / 2); } else { H.foot(); P.teleport(x + q.tz * 9, z - q.tx * 9, h); H.step(5); car = V.spawn('sedan', { x, z, heading: h + Math.PI / 2 }, { driver: 'none' }); }
      H.step(20);
      const len = 60; tr.s = pa.wrap(bs - tr.dir * (170 + len / 2)); tr.v = 15; tr.dwell = 0; tr.at = null; tr.next = rl.stations.findIndex((st) => st.s > tr.s); if (tr.next < 0) tr.next = 0;
      let horn = 0; const A = T.api('audio'), pl0 = A.play; A.play = (n, o) => { if (n === 'horn') horn++; return pl0.call(A, n, o); };
      let minGap = 1e9, stopAt = null; const p0 = P.position(); let t = 0;
      for (; t < 1500; t++) { H.step(1); let d = pa.wrap((bs - tr.s) * tr.dir); if (d > pa.L / 2) d -= pa.L; const gp = d - len / 2; if (gp < minGap) minGap = gp; if (tr.v < 0.1 && tr.dwell <= 0) { stopAt = +gp.toFixed(1); break; } if (gp < -80) break; }
      T.render();
      const p1 = P.position(), moved = kind === 'foot' ? Math.hypot(p1.x - p0.x, p1.z - p0.z) : Math.hypot(V.get(car).x - x, V.get(car).z - z);
      // מתפנים — ממשיכה?
      if (kind === 'foot') P.teleport(x + q.tz * 9, z - q.tx * 9, h); else V.despawn(car);
      H.step(600); A.play = pl0;
      return { kind, sec: +(t / 60).toFixed(1), minGap: +minGap.toFixed(1), stopAt, moved: +moved.toFixed(1), horn, vAfter: +tr.v.toFixed(1), at: [Math.round(x), Math.round(z)] };
    }, { kind });
    await g.shot('scen_rail_' + kind);
    say('rail', r);
  }
}
if (want('under')) {
  // הולכים מתחת לגשר: נשארים על הקרקע או קופצים אל הסיפון? נתקעים במעקה של הגשר שמעל?
  const r = await g.ev(() => {
    const T = window.__TC3D, H = window.__H, P = T.api('player'), W = T.api('world'), C = T.api('city');
    H.foot(); const out = [];
    for (const e of W.data().roads.edges) {
      if (!e.bridge || out.length >= 6) continue;
      for (let i = 1; i < e.pts.length - 1; i += 2) {
        const [x, z] = e.pts[i]; const d = C.heightOnRoad(x, z), h = W.heightAt(x, z);
        if (d == null || d - h < 3.2 || W.isWater(x, z)) continue;
        const [a, b] = [e.pts[i - 1], e.pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
        let r0 = null; for (const o of [16, 20, 13]) { const X = x + nx * o, Z = z + nz * o; if (C.heightOnRoad(X, Z) == null && !W.isWater(X, Z) && !(C.collidersNear(X, Z, 1.5) || []).length) { r0 = [X, Z, o]; break; } }
        if (!r0) continue;
        P.teleport(r0[0], r0[1], Math.atan2(-nx, nz)); H.step(3); T.input.hold('up'); let maxUp = 0, y0 = P.position().y;
        let py = y0; for (let t = 0; t < 720; t++) { H.step(1); const p = P.position(); maxUp = Math.max(maxUp, p.y - py); py = p.y; } T.input.clear();
        const p = P.position(); const walked = (p.x - r0[0]) * -nx + (p.z - r0[1]) * -nz;
        out.push({ e: e.id, deck: +(d - h).toFixed(1), jumpUp: +maxUp.toFixed(1), walked: +walked.toFixed(1), at: [Math.round(x), Math.round(z)] }); break;
      }
    }
    return out;
  });
  await g.shot('scen_under');
  say('under', r);
}
if (want('long')) {
  // הולכים אל הצד ואל הקצה של משאית ארוכה, אוטובוס, ושני רכבים צמודים — עוברים דרכם?
  const r = await g.ev(() => {
    const T = window.__TC3D, H = window.__H, P = T.api('player'), V = T.api('vehicles'), W = T.api('world');
    H.foot(); const R = H.road(1), m = R.at(70); const out = [];
    T.api('traffic').setDensity(0); T.api('traffic').clearArea(m.x, m.z, 300);
    for (const ty of ['semi', 'bus', 'truck', 'sedan']) {
      const id = V.spawn(ty, m, { driver: 'none' }); if (!id) { out.push([ty, 'אין דגם']); continue; } H.step(60);
      const v = V.get(id), s = V.spec(v.type); const f = [Math.sin(v.heading), -Math.cos(v.heading)], rr = [Math.cos(v.heading), Math.sin(v.heading)];
      for (const at of [0.42, 0, -0.42]) {
        const cx = v.x + f[0] * s.len * at, cz = v.z + f[1] * s.len * at;
        P.teleport(cx + rr[0] * 4, cz + rr[1] * 4, Math.atan2(-rr[0], rr[1])); H.step(2); T.input.hold('up'); let inn = 0;
        for (let t = 0; t < 200; t++) { H.step(1); const p = P.position(); if (H.box(V.get(id), p.x, p.z, 0) <= 0 && Math.abs((p.x - v.x) * rr[0] + (p.z - v.z) * rr[1]) < s.w / 2 - 0.15) inn++; }
        T.input.clear(); const p = P.position(); out.push([v.type, +s.len.toFixed(1), at, 'inside', inn, 'side', +((p.x - v.x) * rr[0] + (p.z - v.z) * rr[1]).toFixed(1)]);
      }
      V.despawn(id);
    }
    T.api('traffic').setDensity(1);
    return out;
  });
  say('long', r);
}
console.log('errors', g.errors.slice(0, 5));
await g.end();
