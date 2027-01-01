// מה שזז בחניוני השדה. הסעות: שני מיניבוסים של טורבו על מעגל קבוע (רציף 1 → הטרמינל → P2…P5 → הטרמינל → רציף 1), עם עצירות, רמזור ונסיעה בימין.
// רכבים: יוצאים ממקום אמיתי של street/parked.js (city.parkedHold), עוברים במחסום ונמסרים לתנועה; אחרים באים מהכביש וחונים במקום ריק.
// כל זה רק כשהשחקן ליד השדה (index.js); כשהוא מתרחק — הכול נעלם, והמקומות חוזרים.
import { AVE, CAR_LOTS, PLATFORMS, SPINE, STALL } from '../../shared/landlots.js';
import { LAND } from '../../shared/landstate.js';
import { advance, ahead, bendSpeed, cl, headOf, pose, smooth, wrap } from './drive.js';
import { createRental } from './rent.js';
import { createTickets } from './tickets.js';

const D = (a, b, c, d) => Math.hypot(a - c, b - d), E = SPINE + 2.75, W = SPINE - 2.75, RE = 3347.75, RW = 3342.25, NODE = 26; // נתיבים: מזרחה, מערבה; NODE — הצומת המרומזר של הטרמינל
// ---------- מעגל ההסעה ----------
const P_STOPS = CAR_LOTS.filter((l) => !l.staff).map((l) => ({ id: l.id, name: l.name, x: l.cx + 15.5, z: E, dir: 1, wait: 9 }));
export const STOPS = [
  { id: 'platform', name: 'רציפי ההסעות', x: PLATFORMS.isles[0].x0 + 13, z: PLATFORMS.laneN, dir: 1, wait: 16 },
  { id: 'term_out', name: 'הטרמינל', x: 1872, z: RE, dir: 1, wait: 12 }, ...P_STOPS,
  { id: 'term_in', name: 'הטרמינל', x: 1936, z: RW, dir: -1, wait: 14 },
];
export const LOOP = [
  [1447.6, 3351.5], [1449, 3354.8], [1454, 3357], [1470, 3357], [1500, 3357], [1540, 3357], [1553, 3356.4], [1558.4, 3353.4], [1562.5, 3349.6], [1570, RE], [1600, RE], [1700, RE], [1800, RE], [1900, RE], [2000, RE], [2100, RE], [2144, RE],
  [2152, 3347], [2157.4, 3342.6], [2158.8, 3336], [2158.75, 3324], [2158.8, 3313], [2161.4, 3305.4], [2167, 3301.4], [2175, E], [2200, E], [2300, E], [2400, E], [2500, E], [2600, E], [2700, E], [2736, E],
  [2747, 3302.6], [2757, 3303.2], [2763, 3297.5], [2757, 3291.6], [2747, 3292.4], [2736, W], [2700, W], [2600, W], [2500, W], [2400, W], [2300, W], [2200, W], [2172, W], [2161, 3296.4], [2155.4, 3302], [2153.2, 3311], [2153.2, 3330], [2152.2, 3337], [2148, 3341.2], [2140, RW],
  [2100, RW], [2000, RW], [1900, RW], [1800, RW], [1700, RW], [1600, RW], [1500, RW], [1470, RW], [1457, 3342.6], [1450, 3345.4],
];
const N_SHUTTLE = 2, TYPE = 'turbo_bus';

export function createLive(ctx) {
  const V = () => ctx.api('vehicles'), C = () => ctx.api('city'), call = (id, fn, ...a) => { try { const A = ctx.api(id); return A && typeof A[fn] === 'function' ? A[fn](...a) : undefined; } catch { return undefined; } };
  const rng = ctx.rng ? ctx.rng('landlots') : { next: Math.random }, rnd = (a, b) => a + (b - a) * rng.next(), pick = (L) => L[Math.floor(rng.next() * L.length)];
  const loop = smooth(LOOP.concat([LOOP[0]])); loop.pop(); const stopAt = STOPS.map((s) => { let b = 0, bd = 1e9; loop.forEach((p, i) => { const d = D(p[0], p[1], s.x, s.z), h = headOf(loop, i); if (d < bd && Math.sin(h) * s.dir > 0.5) { bd = d; b = i; } }); return b; });
  const sig = [[1890.5, 1, 1.5 * Math.PI], [1917.5, -1, Math.PI / 2]]; // קווי העצירה לפני הרמזור
  const buses = [], runs = [], far = [], empty = new Map(), buf = []; let seen = 0, next = 4, time = 0, riding = null, boarding = null, off = false;
  const rent = createRental(ctx, call), tickets = createTickets(ctx, call);
  const list = () => { const A = V(); if (A.listInto) A.listInto(buf); else { buf.length = 0; buf.push(...(A.list() || [])); } return buf; };
  const spawn = (type, p, o) => { const vid = V().spawn(type, p, { driver: 'none', ...o }); if (!vid) return null; const ob = V().object3d && V().object3d(vid); if (ob) ob.userData.noWrap = true; return vid; };
  const farOf = (vid, type, sp, color) => { const f = { vid, type, len: sp.len || 4.6, wid: sp.w || 1.85, hgt: sp.h || 1.6, kind: sp.kind === 'bus' ? 'bus' : 'car', wb: sp.wb || 2.8, color: color || '#f5b700', far: false, partMask: 0 }; far.push(f); return f; };
  const unfar = (vid) => { const i = far.findIndex((f) => f.vid === vid); if (i >= 0) far.splice(i, 1); };

  // ================= ההסעות =================
  function putBus(k, pos) {
    const n = loop.length; for (let q = 0; q < 24; q++) { const i = Math.floor(((k / N_SHUTTLE + 0.11 + q * 0.037) % 1) * n), p = loop[i]; if (pos && D(p[0], p[1], pos.x, pos.z) < 130) continue; if (buses.some((b) => Math.abs(b.i - i) < 120)) continue;
      const h = headOf(loop, i); if (list().some((v) => D(v.x, v.z, p[0], p[1]) < 12)) continue; const sp = V().spec(TYPE) || {}, vid = spawn(TYPE, { x: p[0], z: p[1], heading: h }, {}); if (!vid) return null; if (V().setLocked) V().setLocked(vid, true, 'הסעה: F בתחנה, כשהיא עוצרת');
      const b = { vid, k, x: p[0], z: p[1], h, v: 0, i, wb: sp.wb || 3.6, half: (sp.len || 6.1) / 2, w: sp.w || 2.16, stop: -1, wait: 0, last: -1, stuck: 0, lag: 0 }; farOf(vid, TYPE, sp); buses.push(b); return b; }
    return null;
  }
  function stepBus(b, dt, L, foot) {
    const g = V().get(b.vid); if (!g) { buses.splice(buses.indexOf(b), 1); unfar(b.vid); if (riding === b) endRide(false); return; }
    const n = loop.length; let want = bendSpeed(loop, b.i, true, 11.5);
    if (b.wait > 0) { b.wait -= dt; if (boarding && boarding.b === b) b.wait = Math.max(b.wait, 1.5); if (b.wait <= 0) b.stop = -1; else want = 0; }
    else {
      // התחנה הבאה: מאטים ועוצרים בדיוק מולה
      for (let s = 0; s < STOPS.length; s++) { const d = ((stopAt[s] - b.i + n) % n) * 0.8; if (d < 42 && b.last !== s) { want = Math.min(want, Math.max(0, d - 0.3) * 0.42 + (d > 0.5 ? 0.35 : 0)); if (d <= 1.2 && b.v < 1.1) { b.last = s; b.stop = s; b.wait = STOPS[s].wait; b.v = 0; want = 0; ctx.emit('landlots:stop', { stop: STOPS[s].id, vid: b.vid }); if (riding === b) { leave.x = b.x; leave.z = b.z; leave.sub = STOPS[s].name; call('ui', 'addPlace', leave); call('ui', 'toast', `${STOPS[s].name} · F, לרדת`, { icon: 'car', ms: 4200 }); } } } }
      if (b.last >= 0 && ((b.i - stopAt[b.last] + n) % n) * 0.8 > 30 && ((b.i - stopAt[b.last] + n) % n) < n / 2) b.last = -1;
      for (const [x, dir, h] of sig) { const d = (x - b.x) * dir - b.half; if (d > -1 && d < 34 && Math.abs(b.z - (dir > 0 ? RE : RW)) < 3) { const s = call('traffic', 'signal', NODE, h), st = s && (s.state || s); if (st === 'red' || st === 'yellow' && d > 9) want = Math.min(want, Math.max(0, d - 1) * 0.5); } }
      const a = ahead(b, 1, L, riding === b ? null : foot); if (a < 1e9) want = Math.min(want, Math.max(0, a - 2.2) * 0.7); b.stuck = b.v < 0.15 && a - 2.2 < 0.3 ? b.stuck + dt : 0; // באדום לא נחשב תקוע
    }
    advance(b, loop, 1, want, dt, true); V().carry(b.vid, pose(b), dt);
  }
  // ---------- השחקן נוסע בהסעה ----------
  const stopped = () => { const p = call('player', 'position'); if (!p || call('player', 'mode') !== 'foot') return null; for (const b of buses) if (b.wait > 2.5 && b.stop >= 0 && D(p.x, p.z, b.x, b.z) < 7.5) return b; return null; };
  function board(b) { if (!b || riding) return false; if ((call('police', 'wanted') || 0) > 0) { call('ui', 'toast', 'הנהג לא פותח כשיש ניידת מאחור', { icon: 'car' }); return false; } if (V().setLocked) V().setLocked(b.vid, false); call('player', 'setCrewed', true); const ok = call('player', 'enter', b.vid); if (ok === false) { call('player', 'setCrewed', false); V().setLocked(b.vid, true); return false; } riding = b; boarding = { b, t: 0 }; b.wait = Math.max(b.wait, 4); const nx = STOPS[(b.stop + 1) % STOPS.length]; call('ui', 'toast', `ההסעה יוצאת. התחנה הבאה: ${nx.name}. F בתחנה, לרדת`, { icon: 'car', ms: 5200 }); ctx.emit('landlots:ride', { on: true }); return true; }
  function endRide(walk = true) { const b = riding; riding = null; boarding = null; if (!b) return false; call('player', 'setCrewed', false); if (walk) { call('player', 'exit'); const s = STOPS[b.stop], side = s ? s.dir : 1, x = b.x + 0.5, z = b.z + side * (b.w / 2 + 1.5); const p = call('player', 'vehicle'); if (!p || p === b.vid) call('player', 'teleport', x, z, side > 0 ? Math.PI : 0); } if (V().setLocked) V().setLocked(b.vid, true, 'הסעה: F בתחנה, כשהיא עוצרת'); ctx.emit('landlots:ride', { on: false }); return true; }
  ctx.on('core:loaded', () => { if (riding) { riding = null; boarding = null; call('player', 'setCrewed', false); } });

  // ================= רכבים שנכנסים ויוצאים =================
  const lotOf = (id) => CAR_LOTS.find((l) => l.id === id), slots = (id) => (C().parkedSlots ? C().parkedSlots() : []).filter((s) => s.place === id && s.L > 1), stall = (s) => lotOf(s.place).stalls[s.i];
  function pathOut(l, s) {
    const q = stall(s), za = l.rows[q.row].z + q.open * (STALL.d / 2 + STALL.aisle / 2), sg = Math.sign(l.cx - q.x), lz = za + sg * 1.4, nose = Math.cos(s.h) * q.open > 0 /* החזית פנימה */, dir = l.gate.dir, out = l.gate.out, road = dir > 0 ? E : RW, rs = dir > 0 ? 1 : -1, zb = l.gate.z, legs = [];
    const tail = [[out - sg * 9, lz], [out - sg * 3.4, lz + (dir > 0 ? -0.5 : 0.5)], [out - sg * 0.5, lz - dir * 3.6], [out, lz - dir * 7.5]], g = [[out, zb + dir * 7], [out, zb + dir * 2], [out + rs * 0.3, zb - dir * 1.4], [out + rs * 2.6, road + dir * 1.0], [out + rs * 7.5, road], [out + rs * 16, road], [out + rs * 34, road]];
    const t2 = tail.filter((p) => (p[0] - q.x) * sg > 3), g2 = g.filter((p) => (lz - dir * 7.5 - p[1]) * dir > -1);
    if (nose) { legs.push({ d: -1, p: [[q.x, q.z], [q.x, q.z + q.open * 2.6], [q.x - sg * 1.1, lz - q.open * 0.9], [q.x - sg * 3.8, lz], [q.x - sg * 6.6, lz]] }); legs.push({ d: 1, p: [[q.x - sg * 6.6, lz], [q.x - sg * 2, lz], [q.x + sg * 2, lz], ...t2, ...g2] }); }
    else legs.push({ d: 1, p: [[q.x, q.z], [q.x, q.z + q.open * 2.4], [q.x + sg * 1.3, lz - q.open * 1.0], [q.x + sg * 4.4, lz], ...t2.filter((p) => (p[0] - q.x) * sg > 6), ...g2] });
    return legs;
  }
  function pathIn(l, s) {
    const q = stall(s), za = l.rows[q.row].z + q.open * (STALL.d / 2 + STALL.aisle / 2), sg = Math.sign(q.x - l.cx), lz = za + sg * 1.4, dir = l.gate.dir, inn = l.gate.in, road = dir > 0 ? E : RW, rs = dir > 0 ? 1 : -1, zb = l.gate.z, wide = za + q.open * 1.7;
    const a = [[inn - rs * 70, road], [inn - rs * 40, road], [inn - rs * 16, road], [inn - rs * 6.5, road], [inn - rs * 1.8, road + dir * 1.1], [inn, zb - dir * 0.6], [inn, zb + dir * 4], [inn, zb + dir * 8]].concat(Math.abs(lz - (zb + dir * 8)) > 14 ? [[inn, lz - dir * 9]] : []).filter((p) => (lz - dir * 5 - p[1]) * dir > 0 || p[1] * dir < (zb + dir * 5) * dir);
    return [{ d: 1, p: [...a, [inn + sg * 0.6, lz - dir * 2.6], [inn + sg * 4, lz], [inn + sg * 8, lz], [q.x - sg * 9, (lz + wide) / 2], [q.x - sg * 5, wide], [q.x - sg * 1.2, za - q.open * 0.4], [q.x, q.z + q.open * 1.8], [q.x, q.z], [q.x, q.z - q.open * 9]].filter((p, i, A) => !i || (p[0] - A[i - 1][0]) ** 2 + (p[1] - A[i - 1][1]) ** 2 > 0.6 && !(i > a.length + 2 && i < A.length - 6 && (p[0] - A[i - 1][0]) * sg < 0)) }];
  }
  function begin(l, s, way) {
    const legs = (way === 'out' ? pathOut(l, s) : pathIn(l, s)).map((g) => ({ d: g.d, p: smooth(g.p) })), sp = V().spec(s.type) || {}, wb = sp.wb || (sp.d && sp.d.wb) || s.L * 1.1, P0 = legs[0].p[0], h0 = way === 'out' ? s.h : headOf(legs[0].p, 1);
    if (way === 'in' && list().some((v) => D(v.x, v.z, P0[0], P0[1]) < 13)) return false; if (way === 'out' && (!s.on || s.vid || !C().parkedHold(s, true))) return false;
    const vid = spawn(s.type, { x: P0[0], z: P0[1], heading: h0 }, { color: s.hex, plate: s.plate }); if (!vid) { if (way === 'out') C().parkedHold(s, false); return false; } if (V().setLocked) V().setLocked(vid, true, 'יש בו נהג');
    const r = { lot: l.id, slot: s, way, vid, legs, k: 0, i: 0, x: P0[0], z: P0[1], h: h0, v: 0, wb, half: s.L, w: (s.W || 0.92) * 2, wait: way === 'out' ? 1.2 : 0, t: 0, stuck: 0, lag: 0, paid: false }; runs.push(r); farOf(vid, s.type, sp, s.hex); if (way === 'in') { const Q = empty.get(l.id) || []; Q.splice(Q.indexOf(s), 1); } return true;
  }
  function endRun(r, how) {
    const i = runs.indexOf(r); if (i >= 0) runs.splice(i, 1); unfar(r.vid); const Q = empty.get(r.lot) || []; empty.set(r.lot, Q);
    if (how === 'taken') { Q.push(r.slot); return; } const v = V().get(r.vid); V().despawn(r.vid);
    if (how === 'road') { if (v) { const a = call('traffic', 'spawnAi', r.slot.type, { x: v.x, z: v.z, heading: v.heading }, { color: r.slot.hex, behavior: 'cruise', owner: 'traffic' }), ob = a && V().object3d && V().object3d(a); if (ob) ob.userData.noWrap = true; } Q.push(r.slot); return; }
    if (how === 'parked') C().parkedHold(r.slot, false, true); else if (r.way === 'out') C().parkedHold(r.slot, false); else Q.push(r.slot);
  }
  function stepRun(r, dt, L, foot) {
    const g0 = V().get(r.vid); if (!g0) return endRun(r, 'gone'); if (g0.driver === 'player') { V().carry(r.vid, null); if (V().setLocked) V().setLocked(r.vid, false); return endRun(r, 'taken'); }
    r.t += dt; if (r.wait > 0) { r.wait -= dt; r.v = 0; V().carry(r.vid, pose(r), dt); return; }
    const leg = r.legs[r.k], P = leg.p, d = leg.d, l = lotOf(r.lot), s = r.slot, last = r.way === 'in' && r.k === r.legs.length - 1, left = last ? (s.x - r.x) * Math.sin(r.h) - (s.z - r.z) * Math.cos(r.h) : 1e9, inStall = last && r.i > P.length - 20;
    if (inStall && left < 0.06) { const nose = Math.cos(s.h) * Math.cos(r.h) + Math.sin(s.h) * Math.sin(r.h) > 0 ? s.h : s.h + Math.PI, e = wrap(nose - r.h); r.v = 0; r.h += e * Math.min(1, dt * 3); r.x += (s.x - r.x) * Math.min(1, dt * 3); r.z += (s.z - r.z) * Math.min(1, dt * 3); V().carry(r.vid, pose(r), dt); if (D(r.x, r.z, s.x, s.z) < 0.07 && Math.abs(e) < 0.03) endRun(r, 'parked'); return; }
    if (!last && r.i >= P.length - 2) { if (r.k + 1 < r.legs.length) { r.k++; r.i = 0; r.v = 0; r.wait = 0.7; return; } return endRun(r, 'road'); }
    // המחסום: עוצרים ליד העמדה, כרטיס או תשלום, והזרוע עולה
    const arm = l.gate.z + l.gate.dir * 3.3, lane = r.way === 'in' ? l.gate.in : l.gate.out, gd = (arm - r.z) * (r.way === 'in' ? l.gate.dir : -l.gate.dir) - r.half; let want = Math.min(bendSpeed(P, r.i, false, r.way === 'in' && r.i < 60 ? 9 : 5.4), d < 0 ? 1.9 : 9);
    if (!r.paid && Math.abs(r.x - lane) < 1.6 && gd > -0.5 && gd < 12) { want = Math.min(want, Math.max(0, gd - 1.2) * 0.8); if (gd < 1.9 && r.v < 0.3) { r.paid = true; r.open = time; r.wait = 1.6; } }
    if (last) want = Math.min(want, inStall ? 0.4 + Math.max(0, left) * 0.5 : 4);
    const a = ahead(r, d, L, foot, (v) => v.driver === 'none' && Math.abs(v.speed) < 0.1 && D(v.x, v.z, s.x, s.z) < 2); if (a < 1e9) want = Math.min(want, Math.max(0, a - 1.4) * 0.8);
    r.stuck = want < 0.1 && r.wait <= 0 ? r.stuck + dt : 0; advance(r, P, d, want, dt); V().carry(r.vid, pose(r, d), dt);
    if (r.stuck > 35 || r.t > 140) { const q = call('player', 'position'); if (r.t > 500 || !q || D(q.x, q.z, r.x, r.z) > 80) endRun(r, 'gone'); }
  }
  const okSlot = (l, s, pos) => { const q = stall(s); if (!q) return false; const n = l.halves[q.side], a = n[0] + 5, b = n[1] - 5; return q.x > a && q.x < b && (!pos || D(s.x, s.z, pos.x, pos.z) > 8); };
  function send(id, way, pos = null) {
    const l = lotOf(id); if (!l || runs.some((r) => r.lot === id) || id === 'air_staff_s') return false; const Q = empty.get(id) || [];
    const L = way === 'in' ? Q.filter((s) => !s.vid && !s.tv) : slots(id).filter((s) => s.on && !s.vid && !s.held && !Q.includes(s) && okSlot(l, s, pos)); return L.length ? begin(l, pick(L), way) : false;
  }
  // ---------- המחסומים ----------
  const near2 = (g, x, z, R) => { const s = Math.sin(g.yaw), c = Math.cos(g.yaw), dx = x - g.x, dz = z - g.z, v = dx * s + dz * c, u = Math.abs(dx * c - dz * s); return v > -0.8 && v < 5.6 && u < R; };
  LAND.want = (g) => {
    for (const r of runs) if (r.paid && r.lot === g.lot && near2(g, r.x, r.z, 7.5)) return true;
    return tickets.want(g, near2);
  };
  function clear() { if (riding) endRide(true); for (const b of buses) V().despawn(b.vid); buses.length = 0; for (const r of runs.slice()) { V().despawn(r.vid); C().parkedHold(r.slot, false); } runs.length = 0; far.length = 0; for (const Q of empty.values()) for (const s of Q) C().parkedHold(s, false); empty.clear(); }

  const leave = { id: 'land:leave', name: 'לרדת מההסעה', sub: '', x: 0, z: 0, r: 14, when: () => !!riding && riding.wait > 1 && riding.stop >= 0 && !(boarding && boarding.t < 3), open: () => endRide(true) };
  const addPlaces = () => {
    STOPS.forEach((s, i) => call('ui', 'addPlace', { id: 'land:shuttle:' + s.id, name: 'לעלות להסעה', sub: `חינם · הבאה: ${STOPS[(i + 1) % STOPS.length].name}`, x: s.x, z: s.z, r: 7.5, when: () => { const b = !riding && stopped(); return !!b && b.stop === i; }, open: () => board(stopped()) }));
  }; addPlaces();

  return {
    rent: rent.api, runs: () => runs.map((r) => ({ lot: r.lot, way: r.way, vid: r.vid, x: r.x, z: r.z, h: r.h, v: r.v, k: r.k, i: r.i, n: r.legs[r.k].p.length, stuck: r.stuck, paid: r.paid, sx: r.slot.x, sz: r.slot.z })), shuttles: () => buses.map((b) => ({ vid: b.vid, x: b.x, z: b.z, h: b.h, v: b.v, i: b.i, n: loop.length, stop: b.stop >= 0 ? STOPS[b.stop].id : null, wait: b.wait, stuck: b.stuck })),
    ride: (k) => (riding ? endRide(true) : board(k == null ? stopped() : buses[k])), riding: () => !!riding, ticket: () => tickets.state(), pay: () => tickets.pay(), send, clear, drawn: () => far, busy: () => !!riding || rent.active() || tickets.active(),
    update(dt, near) {
      time += dt; rent.step(dt); tickets.step(dt); if (boarding) { boarding.t += dt; if (boarding.t > 3.5) boarding = { ...boarding, b: null }; }
      if (!near && !riding) { if (!off) { off = true; clear(); } return; } off = false;
      if (--seen <= 0) { seen = 4; list(); } const p = call('player', 'position'), foot = p && call('player', 'mode') === 'foot' ? p : null;
      if (buses.length < N_SHUTTLE && p) { const used = new Set(buses.map((b) => b.k)); for (let k = 0; k < N_SHUTTLE; k++) if (!used.has(k)) { putBus(k, p); break; } }
      const go = (r, fn) => { const d2 = p ? (r.x - p.x) ** 2 + (r.z - p.z) ** 2 : 1e9; if (d2 > 48400) { r.lag += dt; if (r.lag < dt * 2.5) return; const q = r.lag; r.lag = 0; fn(r, q, buf, foot); } else { r.lag = 0; fn(r, dt, buf, foot); } }; // רחוק: כל צעד שלישי
      for (const b of buses.slice()) go(b, stepBus); for (const r of runs.slice()) go(r, stepRun);
      if ((next -= dt) <= 0) { next = rnd(5, 12); if (runs.length < 3 && p) { const L = CAR_LOTS.filter((l) => l.id !== 'air_staff_s' && !runs.some((r) => r.lot === l.id) && D(p.x, p.z, l.cx, (l.z0 + l.z1) / 2) < 190); if (L.length) { const l = pick(L), Q = empty.get(l.id) || [], start = (l.gate.in - (l.gate.dir > 0 ? 70 : -70)), way = Q.length && (Q.length > 2 || rng.next() < 0.5) ? 'in' : 'out'; if (!(way === 'in' && D(p.x, p.z, start, l.gate.dir > 0 ? E : RW) < 42)) send(l.id, way, p); } } }
    },
    save: () => ({ rent: rent.held(), ticket: tickets.save() }), load(s) { clear(); rent.load(s && s.rent); tickets.load(s && s.ticket); },
    dispose() { clear(); LAND.want = null; },
  };
}
void AVE; void cl;
