// ביקורת התנועה (מכונה 61): התנועה והולכי הרגל האמיתיים (traffic/index.js, peds/sim.js) ב-node, בלי דפדפן ובלי ציור —
// עם רכבים פשוטים (מודל אופניים) במקום vehicles. מהיר: דקת משחק ≈ 1–2 שנ'. לניסויים ולספירת פקקים; לא מחליף את הבדיקה בדפדפן.
// import { createSim } → s = await createSim({seed, tod}); s.stand(x,z,h) · s.step(n) · s.car({x,z,heading}) · s.traffic.api …
import fs from 'node:fs';
import path from 'node:path';
import { buildNet, ROOT } from '../../roads/lib.mjs';
import { createRngHub } from '../../../src/core/rng.js';
import createTraffic from '../../../src/systems/traffic/index.js';
import { createPedSim } from '../../../src/systems/peds/sim.js';

const SPEC = { sedan: [4.6, 1.85, 2.7], hatch: [4.1, 1.8, 2.5], suv: [4.8, 1.95, 2.8], taxi: [4.7, 1.85, 2.75], pickup: [5.4, 1.95, 3.3], van: [5.6, 2.05, 3.4], bus: [12, 2.55, 6], truck: [8.5, 2.5, 4.8], police: [4.8, 1.9, 2.8] };
let base = null;
export async function createSim({ seed = 3, tod = 12, test = 'traffic', peds = true } = {}) {
  base = base || buildNet();
  const { world, net, H, districtAt } = base;
  const hub = createRngHub(seed), handlers = {}, horns = [];
  const camera = { position: { x: 0, y: 3, z: 0 }, fov: 60, aspect: 1.6, updateMatrixWorld() {}, getWorldDirection(o) { o.x = Math.sin(pl.heading); o.y = 0; o.z = -Math.cos(pl.heading); return o; } };
  const pl = { x: 2000, y: 0, z: 2000, heading: 0, speed: 0, mode: 'foot', vid: null };
  const cars = new Map(); let nid = 1;
  const spec = (t) => { const s = SPEC[t] || (/bus/.test(t) ? SPEC.bus : /truck|semi|garbage|fire/.test(t) ? SPEC.truck : SPEC.sedan); return { len: s[0], w: s[1], wb: s[2], h: 1.5, kind: s === SPEC.bus ? 'bus' : s === SPEC.truck ? 'truck' : 'car' }; };
  const V = {
    spec, types: () => Object.keys(SPEC), list: () => [...cars.values()], listInto(a) { let n = 0; for (const c of cars.values()) a[n++] = c; a.length = n; return a; },
    get: (id) => cars.get(id) || null, getInto: (id) => cars.get(id) || null,
    spawn(type, p, o = {}) { const id = 'v' + nid++; cars.set(id, { id, type, x: p.x, y: 0, z: p.z, heading: p.heading || 0, speed: 0, driver: o.driver || 'none', c: {}, sp: spec(type) }); return id; },
    despawn(id) { cars.delete(id); (handlers['vehicle:despawned'] || []).forEach((f) => f({ vid: id })); },
    setLocked() {}, setDriver(id, d) { cars.get(id).driver = d; }, setControls(id, c) { const v = cars.get(id); if (v) Object.assign(v.c, c); }, teleport(id, p) { Object.assign(cars.get(id), { x: p.x, z: p.z, heading: p.heading, speed: 0 }); }, setSiren(id, on, quiet) { const v = cars.get(id); if (v) v.siren = !!on && !quiet; }, telemetry: (id) => { const v = cars.get(id); return v ? { siren: !!v.siren } : null; },
  };
  const W = { data: () => world, district: (x, z) => { const d = districtAt(x, z); return d ? (typeof d === 'string' ? { id: d } : d) : null; }, heightAt: H, raycastGround: H, buildings: () => world.buildings, isWater: () => false, waterLevel: () => 0, poi: (id) => world.poi.find((p) => p.id === id) };
  const C = { pedNet: () => ({ E: net.E, J: net.J, FP: net.FP, crossings: net.crossings || [], benches: [], H, buildingAt: null }), roadGraph: () => world.roads, collidersNear: () => [], nearestRoad: () => null, signals: () => [] };
  let pedSim = null;
  const apis = { vehicles: V, world: W, city: C, core: {}, audio: { play: (n, o) => horns.push([n, o]) },
    render: { add() {}, remove() {}, quality: () => 'medium', camera: () => camera, isNight: () => false, wetness: () => 0 },
    player: { positionInto: (o) => Object.assign(o, { x: pl.x, y: pl.y, z: pl.z, heading: pl.heading, speed: pl.speed }), position: () => ({ ...pl }), mode: () => pl.mode, vehicle: () => pl.vid },
    get peds() { return pedSim ? pedSim.api : { zebras: () => [] }; }, traffic: null };
  const mk = (id) => ({ api: (n) => apis[n], STEP: 1 / 60, params: new URLSearchParams('test=' + test), rng: (n) => hub(id + ':' + n), clock: { tod }, input: { down: () => false }, on: (e, f) => (handlers[e] = handlers[e] || []).push(f), emit: (e, p) => (handlers[e] || []).forEach((f) => f(p)), warn: () => {}, log: () => {}, defer: () => {}, status: () => 'no',
    data: { json: async (p) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', p))) } });
  globalThis.window = globalThis.window || globalThis;
  const traffic = createTraffic(); apis.traffic = traffic.api;
  await traffic.init(mk('traffic'));
  if (peds) { pedSim = createPedSim(mk('peds')); if (!pedSim.init()) throw new Error('peds'); pedSim.setQuality('medium'); }
  function drive(dt) {
    for (const v of cars.values()) {
      const c = v.c;
      if (v.driver === 'none') { v.speed = 0; continue; }
      let a = (c.reverse ? -3 : 4.2) * (c.throttle || 0) - 0.012 * v.speed * Math.abs(v.speed) * 0.1 - 0.05 * v.speed;
      const b = 8 * (c.brake || 0) + (c.handbrake ? 6 : 0);
      if (b) { const dv = b * dt; v.speed = Math.abs(v.speed) <= dv ? 0 : v.speed - Math.sign(v.speed) * dv; } else v.speed += a * dt;
      const sv = Math.abs(v.speed), big = v.sp.kind !== 'car', lim = (big ? 0.6 : 0.62) + ((big ? 0.2 : 0.13) - (big ? 0.6 : 0.62)) * Math.min(1, Math.max(0, (sv - 3) / 42));
      v.st = (v.st || 0) + Math.max(-3 * dt, Math.min(3 * dt, (c.steer || 0) * lim - (v.st || 0)));
      v.heading += (v.speed / v.sp.wb) * Math.tan(v.st) * dt;
      v.x += Math.sin(v.heading) * v.speed * dt; v.z -= Math.cos(v.heading) * v.speed * dt;
    }
  }
  const s = { on: (e, f) => (handlers[e] = handlers[e] || []).push(f), traffic, V, cars, pl, horns, world, net, H, camera, peds: () => pedSim, dbg: () => window.__TC3D_trafficDbg, t: 0, hook: null,
    stand(x, z, h = 0) { pl.x = x; pl.z = z; pl.y = H(x, z); pl.heading = h; pl.mode = 'foot'; pl.vid = null; pl.speed = 0; },
    step(n = 1) { for (let i = 0; i < n; i++) { const dt = 1 / 60; drive(dt); if (pl.vid) { const v = cars.get(pl.vid); pl.x = v.x; pl.z = v.z; pl.heading = v.heading; pl.speed = v.speed; } camera.position.x = pl.x - Math.sin(pl.heading) * 5; camera.position.z = pl.z + Math.cos(pl.heading) * 5; if (pedSim) pedSim.update(dt); traffic.update(dt); s.t += dt; if (s.hook) s.hook(s); } } };
  return s;
}

if (process.argv[1] && process.argv[1].endsWith('traffic_node.mjs')) {
  const min = +(process.argv[2] || 3);
  for (const seed of [3, 4]) {
    const s = await createSim({ seed });
    const sq = s.world.poi.find((p) => p.id === 'city_square');
    const near = (f) => s.world.roads.nodes.filter(f).sort((a, b) => (a.x - sq.x) ** 2 + (a.z - sq.z) ** 2 - (b.x - sq.x) ** 2 - (b.z - sq.z) ** 2)[0];
    for (const [name, n] of [['רמזור', near((q) => q.signal)], ['כיכר', near((q) => q.kind === 'roundabout')]]) {
      const v0 = { ...s.traffic.snapshot() }, t0 = Date.now();
      s.stand(n.x + 27, n.z + 27, -Math.PI / 4); s.step(min * 3600);
      const v1 = s.traffic.snapshot(), pd = s.peds() ? s.peds().snapshot().stats : {};
      console.log(seed, name, JSON.stringify({ sec: Math.round((Date.now() - t0) / 1000), count: v1.count, vanished: v1.vanished - v0.vanished, breaks: v1.breaks - v0.breaks, jams20: v1.jams20, maxJam: v1.maxJam, overlaps: v1.overlaps - v0.overlaps, vr: v1.vr, reasons: v1.reasons, slow: v1.slow, maxStop: v1.maxStop, crossed: pd.crossed, starts: pd.crossStarts, dodges: pd.dodges, falls: pd.falls }));
      if (v1.jamNow.length) console.log('   ', JSON.stringify(v1.jamNow.slice(0, 3)));
    }
  }
}
