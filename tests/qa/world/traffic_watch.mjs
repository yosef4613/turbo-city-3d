// ביקורת התנועה (מכונה 61): עומדים בצומת / בכיכר / ברחוב ומסתכלים. מודד בכל 2 צעדים: העלמויות והופעות מול העיניים,
// קפיצות, רכבים זה בתוך זה, רכבים מחוץ לכביש, עמידה ארוכה, הולכי רגל בתוך רכב / בתוך בניין.
// שימוש: node tests/qa/world/traffic_watch.mjs [שנ' לכל מקום=60] [מקום,מקום…]   (TC3D_DIST, TC3D_SHOTS)
import { start } from './lib.mjs';

const SEC = +(process.argv[2] || 60);
const only = process.argv[3] ? process.argv[3].split(',') : null;
const tod = process.env.TOD || '12';

export const WATCH = (sec) => {
  const T = window.__TC3D, V = T.api('vehicles'), C = T.api('city'), P = T.api('player'), R = T.api('render'), Pd = T.api('peds');
  const pn = C.pedNet();
  const M = window.__M || (window.__M = {});
  const o = { ticks: 0, vanish: [], appear: [], jump: [], overlap: {}, off: {}, longStop: {}, pedInCar: 0, pedInCarEx: [], pedInBld: {}, carsNear: 0, moving: 0 };
  let prev = new Map();
  const cam = () => { const c = R.camera(); const e = c.matrixWorld.elements; return { x: e[12], z: e[14], fx: -e[8], fz: -e[10] }; };
  const see = (c, x, z) => { const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz) || 1; const h = Math.hypot(c.fx, c.fz) || 1; return (dx * c.fx + dz * c.fz) / d / h > 0.72 ? d : 1e9; };
  const spec = new Map(); const sp = (t) => { let s = spec.get(t); if (!s) spec.set(t, s = V.spec(t) || { len: 4.5, w: 1.9 }); return s; };
  const corner = (g, s, sh = 0.2) => { const f = [Math.sin(g.heading), -Math.cos(g.heading)], r = [Math.cos(g.heading), Math.sin(g.heading)]; const a = s.len / 2 - sh, b = s.w / 2 - sh; return { f, r, a, b }; };
  const obb = (A, B) => { const a = corner(A, sp(A.type)), b = corner(B, sp(B.type)); const dx = B.x - A.x, dz = B.z - A.z; let m = 1e9;
    for (const u of [a.f, a.r, b.f, b.r]) { const pr = (q) => q.a * Math.abs(q.f[0] * u[0] + q.f[1] * u[1]) + q.b * Math.abs(q.r[0] * u[0] + q.r[1] * u[1]); const k = pr(a) + pr(b) - Math.abs(dx * u[0] + dz * u[1]); if (k <= 0) return 0; m = Math.min(m, k); } return m; };
  const stop = new Map();
  const N = Math.round(sec * 60 / 2);
  for (let i = 0; i < N; i++) {
    if (window.__hook) window.__hook(i * 2);
    T.input.tap('zz'); T.input.tap('zz'); // שני צעדים בלי ציור
    if (i % 60 === 0) T.render();
    o.ticks += 2;
    const pl = P.position(); const c = cam();
    const now = new Map();
    const L = V.list();
    for (const g of L) {
      const g0 = { id: g.id, x: g.x, y: g.y, z: g.z, heading: g.heading, speed: g.speed, type: g.type, driver: g.driver };
      now.set(g.id, g0);
      const b = prev.get(g.id);
      if (b) { const d = Math.hypot(g.x - b.x, g.z - b.z); if (d > Math.max(Math.abs(g.speed), Math.abs(b.speed)) / 30 + 0.9) { const s = see(c, b.x, b.z); if (Math.min(s, see(c, g.x, g.z)) < 200) o.jump.push([g.type, +d.toFixed(1), Math.round(s)]); } }
      else if (i > 2 && g.driver === 'ai') { const s = see(c, g.x, g.z); if (s < 180) o.appear.push([g.type, Math.round(s), Math.round(g.x), Math.round(g.z)]); }
    }
    if (i > 2) for (const [id, b] of prev) if (!now.has(id) && b.driver === 'ai') { const s = see(c, b.x, b.z); if (s < 180) o.vanish.push([b.type, Math.round(s), Math.round(b.x), Math.round(b.z), +(stop.get(id) || 0).toFixed(0), +(i / 30).toFixed(0)]); }
    prev = now;
    if (i % 5 === 0) {
      const A = [...now.values()].filter((g) => Math.hypot(g.x - pl.x, g.z - pl.z) < 170);
      o.carsNear += A.length; o.moving += A.filter((g) => Math.abs(g.speed) > 0.5).length; o.n = (o.n || 0) + 1;
      for (let a = 0; a < A.length; a++) for (let b = a + 1; b < A.length; b++) {
        if (A[a].driver !== 'ai' && A[b].driver !== 'ai') continue;
        if (Math.hypot(A[a].x - A[b].x, A[a].z - A[b].z) > 14 || Math.abs((A[a].y || 0) - (A[b].y || 0)) > 3) continue;
        const k = obb(A[a], A[b]); if (k > 0.12) { const key = A[a].id + '|' + A[b].id; const e = o.overlap[key] || (o.overlap[key] = { t: 0, d: 0, ty: A[a].type + '+' + A[b].type, x: Math.round(A[a].x), z: Math.round(A[a].z) }); e.t = +(e.t + 1 / 6).toFixed(2); e.d = +Math.max(e.d, k).toFixed(2); }
      }
      for (const g of A) {
        if (g.driver !== 'ai') continue;
        if (Math.abs(g.speed) < 0.4) { const s = (stop.get(g.id) || 0) + 1 / 6; stop.set(g.id, s); if (s > 25) o.longStop[g.id] = [g.type, Math.round(s), Math.round(g.x), Math.round(g.z)]; } else stop.set(g.id, 0);
        if (!C.onRoad(g.x, g.z)) { const e = o.off[g.id] || (o.off[g.id] = [g.type, 0, Math.round(g.x), Math.round(g.z)]); e[1] = +(e[1] + 1 / 6).toFixed(2); }
      }
      const pd = Pd.list ? Pd.list() : [];
      for (const p of pd) {
        for (const g of A) { const dx = p.x - g.x, dz = p.z - g.z; if (dx * dx + dz * dz > 60) continue; const k = corner(g, sp(g.type), 0.1); if (Math.abs(dx * k.f[0] + dz * k.f[1]) < k.a && Math.abs(dx * k.r[0] + dz * k.r[1]) < k.b) { o.pedInCar++; if (o.pedInCarEx.length < 12) o.pedInCarEx.push([p.id, p.state, g.type, +g.speed.toFixed(1), Math.round(p.x), Math.round(p.z)]); } }
        if (p.link == null && pn.buildingAt && pn.buildingAt(p.x, p.z)) o.pedInBld[p.id] = [p.state, Math.round(p.x), Math.round(p.z)];
      }
      o.peds = pd.length;
    }
  }
  o.carsNear = +(o.carsNear / o.n).toFixed(1); o.moving = +(o.moving / o.n).toFixed(1);
  o.pedInBld = Object.values(o.pedInBld).slice(0, 8); o.off = Object.values(o.off).filter((e) => e[1] > 0.5).slice(0, 10); o.longStop = Object.values(o.longStop).slice(0, 10); o.overlap = Object.values(o.overlap).slice(0, 12);
  o.nv = o.vanish.length; o.na = o.appear.length; o.nj = o.jump.length; o.vanish = o.vanish.slice(0, 14); o.appear = o.appear.slice(0, 12); o.jump = o.jump.slice(0, 8);
  const st = T.state(); o.tr = { count: st.traffic.count, target: st.traffic.target, vanished: st.traffic.vanished, breaks: st.traffic.breaks, maxJam: st.traffic.maxJam, ov: st.traffic.overtakes };
  o.pst = st.peds && st.peds.stats; o.pstates = st.peds && st.peds.states;
  return o;
};

// מעמיד את השחקן ברגל במרחק d מהנקודה, על המדרכה, עם הפנים אליה
export const STAND = ([x, z, d]) => {
  const T = window.__TC3D, C = T.api('city'), P = T.api('player');
  if (P.vehicle()) { const v = P.vehicle(); P.exit(); T.step(200); void v; }
  let best = null;
  for (let k = 0; k < 32 && !best; k++) { const a = (k / 32) * Math.PI * 2 + 0.4, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (!C.onRoad(px, pz) && !(C.collidersNear(px, pz, 1.2) || []).length) best = [px, pz]; }
  best = best || [x + d, z + d];
  const h = Math.atan2(x - best[0], -(z - best[1]));
  P.teleport(best[0], best[1], h);
  T.step(30);
  return { at: best.map(Math.round), mode: P.mode() };
};

if (process.argv[1] && process.argv[1].endsWith('traffic_watch.mjs')) {
  const g = await start({ query: 'tod=' + tod });
  const spots = await g.ev(() => {
    const T = window.__TC3D, W = T.api('world').data(), sq = T.api('world').poi('city_square');
    const near = (f, x, z) => W.roads.nodes.filter(f).sort((a, b) => (a.x - x) ** 2 + (a.z - z) ** 2 - (b.x - x) ** 2 - (b.z - z) ** 2)[0];
    const sg = near((n) => n.signal, sq.x, sq.z), rb = near((n) => n.kind === 'roundabout', sq.x, sq.z), mk = T.api('world').poi('old_town_market'), pt = (T.api('world').poi('port') || T.api('world').poi('port_gate') || sq), gr = T.api('world').poi('garage_turbo') || sq;
    return { signal: [sg.x, sg.z, 24], ring: [rb.x, rb.z, (rb.r || 14) + 14], market: [mk.x, mk.z, 12], port: [pt.x, pt.z, 14], garage: [gr.x, gr.z, 16] };
  });
  for (const [name, p] of Object.entries(spots)) {
    if (only && !only.includes(name)) continue;
    const s = await g.ev(STAND, p);
    await g.shot(`${name}_0`);
    const r = await g.ev(WATCH, SEC);
    await g.shot(`${name}_1`);
    console.log('##', name, JSON.stringify(p.map(Math.round)), JSON.stringify(s));
    for (const [k, v] of Object.entries(r)) console.log('  ', k, JSON.stringify(v));
  }
  console.log('errors', g.errors.slice(0, 5));
  await g.end();
}
