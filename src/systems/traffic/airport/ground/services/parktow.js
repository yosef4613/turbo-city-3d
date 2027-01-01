// גרירה בחניון המטוסים (חלק מהגרירה של 185): מטוס שיוצא מהחניון אל עמדה נדחף לאחור בידי גורר אמיתי.
// שני גוררים עומדים בחניון, בקצה המערבי ובקצה המזרחי של השורה הצפונית. moves.js קורא hook(p) לפני הדחיפה ו-clear(p) לפני ההסעה.
// הגורר נוסע במעבר שבין זנבות המטוסים החונים לכנפיים של מי שעל ציר החניון, ולכן לא מפריע לאף אחד.
import { shapeOf } from '../plan.js';
import { VEH } from '../plan.js';
import { wrapA, dAng } from './util.js';

export function parkPosts(L) {
  if (!L.park || !L.park.box) return [];
  const N = L.park.stands.filter((s) => Math.cos(s.h) > 0), a = Math.min(...N.map((s) => s.x - s.w / 2)), b = Math.max(...N.map((s) => s.x + s.w / 2)), z = L.park.zN + 22;
  return [a - 12, b + 12].map((x, i) => ({ id: 'R' + i, yard: 'R', kind: 'push', x, z, h: Math.PI, busy: 0 }));
}

export function createParkTow(G) {
  const { L, road, depot, vehicles } = G, on = new Map();   // plane.id → { v, t, hooked, clear }
  const lane = L.park ? L.park.lane : 0, ZN = [lane - 30.5, lane - 27], ZS = [lane + 27, lane + 30.5];   // המעברים: [מערבה, מזרחה], מצפון לציר ומדרום לו
  if (L.park) for (const [id, Z] of [['Rn', ZN], ['Rs', ZS]]) { road.addTrack(id + 'w', 'x', Z[0], -1, L.park.box.x1, L.park.box.x0); road.addTrack(id + 'e', 'x', Z[1], 1, L.park.box.x0, L.park.box.x1); }
  const run = (v, pts, then) => road.go(v, depot.plain(pts, 4), then, { max: 60 });

  function send(p, q) {
    const s = p.move.from, north = Math.cos(s.h) > 0, sg = north ? 1 : -1, S = shapeOf(p.type), off = -S.nz + 0.45 + VEH.push.L / 2;
    const posts = depot.slots.filter((k) => k.yard === 'R' && !k.busy).sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x)); if (!posts.length) return;
    const slot = posts[0], e = s.x > slot.x ? 1 : 0, v = G.makeVehicle('push', null, null, { name: 'park', slot });
    const xg = s.x - (e ? 1 : -1) * s.w / 2, zf = p.nz - sg * off, x1 = s.x - (e ? 1 : -1) * 3.4;   // עולים בין שתי כנפיים, אל לפני האף
    Object.assign(v, { x: slot.x, z: slot.z, h: slot.h, state: 'park', off, plane: p });
    const pts = [[slot.x, slot.z], [slot.x, ZN[e]]];
    if (north) pts.push([xg, ZN[e]]); else pts.push([xg, ZN[e]], [xg, lane]);
    pts.push([xg, zf], [x1, zf]);
    if (!run(v, pts, () => { v.state = 'parkturn'; v.t = 0; v.p0 = { x: v.x, z: v.z, h: v.h }; v.to = { x: s.x, z: zf, h: wrapA(s.h + Math.PI) }; })) return;
    slot.busy = 1; vehicles.push(v); v.state = 'park'; q.v = v;
  }
  /** moves: הגורר מחובר — אפשר לדחוף. בלי גורר פנוי (או אם הוא מתעכב מאוד) לא מחכים לנצח */
  function hook(p) {
    let q = on.get(p.id); if (!q) on.set(p.id, q = { t0: G.simT, v: null, next: 0 });
    if (!q.v && G.simT >= q.next) { q.next = G.simT + 2; send(p, q); }
    return !!(q.v && q.v.state === 'parkpush') || G.simT - q.t0 > (q.v ? 240 : 60);
  }
  const clear = (p) => { const q = on.get(p.id); return !q || !q.v || q.v.state === 'gone' || Math.abs(q.v.z - lane) > 20; };

  /** true — הכלי הזה שלי */
  function step(v, dt) {
    if (v.name !== 'park') return false;
    const p = v.plane, k = (d) => { v.t += dt; const a = Math.min(1, v.t / d); return a * a * (3 - 2 * a); };
    if (v.trip) road.step(v, dt);
    else if (v.state === 'parkturn') {                                        // מסתובב במקום אל המטוס ומתחבר
      const e = k(4), a = v.p0, b = v.to; v.x = a.x + (b.x - a.x) * e; v.z = a.z + (b.z - a.z) * e; v.h = wrapA(a.h + dAng(a.h, b.h) * e); if (e >= 1) v.state = 'parkpush';
    } else if (v.state === 'parkpush') {
      if (p.phase === 'gone') { v.state = 'gone'; return true; }
      const fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
      if (p.phase === 'park_push') { v.x = p.nx + fx * v.off; v.z = p.nz + fz * v.off; v.h = wrapA(p.heading + Math.PI); v.t = 0; return true; }
      v.t += dt; if (v.t < 2.4) { const sp = 1.9 * Math.min(1, v.t * 1.4); v.x += fx * sp * dt; v.z += fz * sp * dt; } else { v.state = 'parkback'; v.t = 0; v.p0 = { h: v.h }; }
    } else if (v.state === 'parkback') {                                      // פונה צפונה, יורד מהציר, וחוזר למקום שלו
      const e = k(2.2); v.h = wrapA(v.p0.h + dAng(v.p0.h, 0) * e);
      if (e >= 1 && !(v.again > G.simT)) { v.again = G.simT + 0.5; const q = v.slot, w = q.x > v.x ? 1 : 0; run(v, [[v.x, v.z], [v.x, ZN[w]], [q.x, ZN[w]], [q.x, q.z - 8]], () => { v.state = 'parkin'; v.t = 0; v.p0 = { x: v.x, z: v.z, h: v.h }; }); }
    } else if (v.state === 'parkin') { const e = k(5), q = v.slot; v.h = wrapA(v.p0.h + dAng(v.p0.h, q.h) * e); v.x = v.p0.x + (q.x - v.p0.x) * e; v.z = v.p0.z + (q.z - v.p0.z) * e; if (e >= 1) v.state = 'gone'; }
    else if (v.state === 'arrived') v.state = 'gone';
    return true;
  }
  function tick(planes) { if (on.size) for (const [id, q] of on) if ((!q.v || q.v.state === 'gone') && !planes.some((p) => p.id === id && (p.phase === 'park_push' || p.phase === 'park_start'))) on.delete(id); }
  return { hook, clear, step, tick };
}
