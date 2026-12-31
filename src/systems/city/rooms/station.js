// תחנת הרכבת מבפנים: אולם גבוה עם לוח יציאות חי ודגם הקו, קופה, שערים, רציף, קרון שעולים אליו, מזנון וחדר בקרה.
// הקומה השנייה (ride) היא אותו קרון בנסיעה: מחוץ לחלונות עוברת העיר האמיתית (rail_ride.js). החישובים: rail_logic.js · הציורים: rail_art.js.
import { m } from './kit_mat.js';
import { cityMap } from './kit_signs.js';
import { C, T, logo, board, lineMap, carScreen, machine, control, poster, tripText, trains } from './rail_art.js';
import { FARE, lineOf, trip, whyNot, exitSpot } from './rail_logic.js';
import { buildRide } from './rail_ride.js';
import { arriveAt, freeSpot, clockNow, clockTo } from './trip.js';

const PI = Math.PI, H0 = 7, HC = 2.55, Z1 = -12, Z2 = -17.2, Z3 = -20.8, Z4 = -26, X0 = -11.2, X1 = 8.8, X2 = 11.2; // קווי התוכנית: אולם · רציף 1 · קרון · רציף 2
const RED = m('flat', C.red, { gloss: 0.4 }), NAVY = m('flat', C.navy, { gloss: 0.4 }), BRASS = m('metal', C.brass, { gloss: 0.9 }), CREAM = m('plaster', '#efe3c8'), IRON = m('metal', '#33424f', { gloss: 0.5 }), STEEL = m('metal', '#c3c9ce', { gloss: 0.8 }), LAMP = m('flat', '#fff0cc', { glow: 1 }), BLK = m('flat', '#16191d', { gloss: 0.4 });
const TEAL = m('flat', C.teal, { gloss: 0.75 }), ORG = m('flat', C.orange, { gloss: 0.75 }), SILV = m('metal', C.silver, { gloss: 0.85 }), SEAT = m('fabric', '#1f7f8d'), SEAT2 = m('fabric', '#e0882f'), POLE = m('metal', '#f2c230', { gloss: 0.8 }), WOOD = m('veneer', '#8a5a33', { gloss: 0.3 }), GRN = m('flat', '#4ade80', { glow: 0.9 });
const DOORX = [-7, 3.6], WIN_S = [[-10.7, -8.5], [-5.6, -3.1], [-2.9, -0.4], [-0.2, 2.2], [5.1, 8.3]], GROUPS = [-9.7, -4.4, -1.7, 1.0, 6.6], GATES = [-2.5, -1.5, -0.5];
const glassS = (L, o = {}) => L.map(([p, q]) => ({ side: 's', a: X1 - q, b: X1 - p, y0: 0.95, y1: 2.12, ...o })), glassN = (L, o = {}) => L.map(([p, q]) => ({ side: 'n', a: p - X0, b: q - X0, y0: 0.95, y1: 2.12, ...o }));

/** הקרון מבפנים — אותו ריהוט ברציף ובנסיעה. moving — הדלתות סגורות (כנפיים עם חלון) */
function carriage(K, moving) {
  const G = K.G, mid = (Z2 + Z3) / 2;
  for (const x of GROUPS) for (const s of [1, -1]) { const z = mid + s * 1.2; for (const e of [-1, 1]) K.put([x + e * 0.8, z, e < 0 ? PI / 2 : -PI / 2], 1.12, 0.58, 0.45, (g) => { const c = (x + 20) % 2 < 1 ? SEAT2 : SEAT; g.box(0, 0, 0.05, 0.9, 0.38, 0.32, NAVY, { noTop: true }); for (const q of [-0.28, 0.28]) { g.box(q, 0.38, -0.01, 0.52, 0.08, 0.5, c, { bottom: true }); g.box(q, 0.46, 0.22, 0.52, 0.62, 0.07, c, { bev: 0.03 }); } }, { a: 0.42 }); K.put([x, mid + s * 1.5, 0], 0.5, 0.5, 0.72, (g) => { g.box(0, 0.68, 0, 0.5, 0.04, 0.55, WOOD, { bev: 0.01, bottom: true }); g.box(0, 0, s * 0.2, 0.06, 0.68, 0.06, STEEL); }); }
  G.at(0, 0, 0, 0);
  for (const s of [1, -1]) { const z = mid + s * 1.45; G.box(-1.2, 2.2, z, 19.4, 0.03, 0.42, STEEL, { bottom: true }); for (let i = 0; i <= 12; i++) G.rod([-10.8 + i * 1.6, 2.2, z - s * 0.2], [-10.8 + i * 1.6, 2.42, z - s * 0.2], 0.012, STEEL, 4); for (let i = 0; i < 9; i++) { const x = -10.4 + i * 2.2; if (DOORX.some((d) => Math.abs(d - x) < 1)) continue; G.box(x, 2.23, z, 0.42 + (i % 3) * 0.12, 0.17, 0.32, [WOOD, NAVY, m('fabric', '#8a3a3a'), m('fabric', '#5d6b45')][i % 4], { bev: 0.03 }); } G.rod([-10.9, 2.3, mid + s * 0.86], [8.5, 2.3, mid + s * 0.86], 0.016, POLE, 5); for (let i = 0; i < 10; i++) { const x = -10.0 + i * 1.95; G.rod([x, 2.3, mid + s * 0.86], [x, 2.02, mid + s * 0.86], 0.012, BLK, 3); G.box(x, 1.96, mid + s * 0.86, 0.13, 0.06, 0.03, ORG, { bottom: true }); } }
  for (const x of DOORX) for (const s of [1, -1]) { const z = s > 0 ? Z2 : Z3; K.put([x + 0.98, mid + s * 1.28, 0], 0.08, 0.08, 1.4, (g) => g.cyl(0, 0, 0, 0.02, 0.02, HC, POLE, 8)); if (!moving) continue;
    G.at(0, 0, 0, 0); for (const e of [-1, 1]) { const px = x + e * 0.375, zz = z - s * 0.1; for (const q of [-0.28, 0.28]) G.box(px + q, 0, zz, 0.18, 2.12, 0.05, TEAL, { bottom: true }); G.box(px, 0, zz, 0.4, 0.92, 0.05, TEAL); G.box(px, 1.98, zz, 0.4, 0.14, 0.05, TEAL, { bottom: true }); } G.box(x, 1.0, z - s * 0.13, 0.03, 0.9, 0.02, BLK); }
  for (const [x, yaw] of [[X0 + 0.12, PI / 2], [X1 - 0.12, -PI / 2]]) { const z = yaw > 0 ? mid : mid + 1.05; K.tv([x, z, yaw], { w: 1.35, h: 0.62, y: 1.72, id: 'car' + (yaw > 0 ? 'a' : 'b') + (moving ? 'm' : ''), fps: moving ? 4 : 0.5, draw: carScreen }); }
  K.sign({ text: 'קמים לזקנים', x: X0 + 0.1, z: mid - 1.15, y: 1.75, w: 1.0, h: 0.26, yaw: PI / 2, bg: C.navy, fg: C.cream }); K.sign({ text: 'הנוף חינם', x: X0 + 0.1, z: mid + 1.15, y: 1.75, w: 1.0, h: 0.26, yaw: PI / 2, bg: C.red, fg: C.cream });
}
function cab(K) {
  const G = K.G; K.put([10.75, -19, PI / 2], 3.0, 0.7, 1.0, (g) => { g.box(0, 0, 0, 3.0, 0.82, 0.66, m('flat', '#39434d'), { bev: 0.03 }); g.box(0, 0.82, 0, 3.0, 0.07, 0.6, BLK, { bev: 0.02 }); for (let i = 0; i < 11; i++) g.cyl(-1.2 + i * 0.24, 0.89, 0.12, 0.028, 0.028, 0.025, [GRN, ORG, m('flat', '#e8453a', { glow: 0.8 })][i % 3], 8); g.rod([-0.5, 0.88, 0], [-0.5, 1.13, 0.1], 0.02, STEEL, 6); g.ball(-0.5, 1.15, 0.1, 0.045, 0.045, 0.045, m('flat', '#c8372d', { gloss: 0.6 }), 8, 6); g.box(0.6, 0.89, 0.05, 0.62, 0.02, 0.4, m('screen', '#ffffff', { glow: 0.8 })); });
  K.chair([9.75, -19.85, PI / 2], { kind: 'office', color: '#1f7f8d' }); G.at(0, 0, 0, 0);
}
/** הקרון מבחוץ: צד אחד. z — מישור הדופן, s — לאן היא פונה */
function skin(g, z, s) {
  const op = [...WIN_S.map(([a, b]) => [a, b, 0.95, 2.12]), ...DOORX.map((x) => [x - 0.75, x + 0.75, 0, 2.1]), [9.3, 10.8, 1.0, 2.12]].sort((a, b) => a[0] - b[0]), Z = z + s * 0.12, B = (a, b, y0, y1, mt, dz = 0) => { if (b - a > 0.01 && y1 - y0 > 0.01) g.box((a + b) / 2, y0, Z + s * dz, b - a, y1 - y0, 0.05, mt, { bottom: true, ao: 0.95 }); };
  let x = X0 + 0.05; const E = X2 - 0.05, low = (a, b) => { B(a, b, 0.02, 0.5, TEAL); B(a, b, 0.5, 0.62, ORG, 0.012); B(a, b, 0.62, 0.95, SILV); };
  for (const [a, b, y0, y1] of op) { low(x, a); B(x, a, 0.95, 2.12, BLK); if (y0 > 0.5) low(a, b); x = b; void y1; } low(x, E); B(x, E, 0.95, 2.12, BLK);
  B(X0 + 0.05, E, 2.12, 2.62, SILV); B(X0 + 0.05, E, 2.2, 2.3, TEAL, 0.012); for (const [a, b] of op) { B(a - 0.03, a + 0.03, 0.9, 2.12, SILV, 0.015); B(b - 0.03, b + 0.03, 0.9, 2.12, SILV, 0.015); }
  const mid = (Z2 + Z3) / 2, R = [[Z, 2.62], [Z - s * 0.35, 2.92], [Z - s * 0.95, 3.1], [mid, 3.16]]; for (let i = 1; i < R.length; i++) { const [a, p] = R[i - 1], [b, q] = R[i], n = [0, 0.8, s * 0.6]; const A = [X0, p, a], A2 = [E, p, a], D = [E, q, b], D2 = [X0, q, b]; if (s > 0) g.quad(A, A2, D, D2, n, STEEL, [[0, 0], [22, 0], [22, 1], [0, 1]], 0.95); else g.quad(A2, A, D2, D, n, STEEL, [[0, 0], [22, 0], [22, 1], [0, 1]], 0.95); }
  g.flat(X0, z + (s > 0 ? 0.08 : -0.3), X2, z + (s > 0 ? 0.3 : -0.08), 0.006, BLK, true);
}
/** צלעות פלדה מקושתות מתחת לתקרה, כמו תחנה ישנה */
function ribs(g, z0, z1, n) { for (let k = 0; k < n; k++) { const z = z0 + ((z1 - z0) * (k + 0.5)) / n, P = []; for (let i = 0; i <= 12; i++) { const a = PI * (i / 12), x = -Math.cos(a) * 10.95; P.push([x, 4.5 + Math.sin(a) * 2.2, z]); } for (let i = 0; i < 12; i++) { g.rod(P[i], P[i + 1], 0.07, IRON, 5); if (i > 0) g.rod(P[i], [P[i][0], H0, z], 0.025, IRON, 4); } for (const x of [-10.95, 10.95]) { g.box(x, 0, z, 0.22, 4.5, 0.3, RED); g.box(x, 4.4, z, 0.34, 0.16, 0.42, BRASS, { bottom: true }); } } }
function pendant(g, x, z, y = 4.4) { g.rod([x, y + 0.3, z], [x, H0, z], 0.015, BRASS, 4); g.cyl(x, y, z, 0.36, 0.1, 0.3, RED, 14); g.cyl(x, y - 0.03, z, 0.3, 0.32, 0.05, LAMP, 14, { bottom: true }); }
const bigClock = (g, w, h, t, R) => { const tod = R ? R.tod() : 12, c = w / 2; g.clearRect(0, 0, w, h); g.fillStyle = C.brass; g.beginPath(); g.arc(c, c, c * 0.99, 0, 7); g.fill(); g.fillStyle = '#fbf4e2'; g.beginPath(); g.arc(c, c, c * 0.88, 0, 7); g.fill(); g.strokeStyle = C.navy; for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI; g.lineWidth = i % 3 ? 4 : 9; g.beginPath(); g.moveTo(c + Math.sin(a) * c * 0.8, c - Math.cos(a) * c * 0.8); g.lineTo(c + Math.sin(a) * c * 0.68, c - Math.cos(a) * c * 0.68); g.stroke(); } for (const [a, l, lw, cl] of [[(tod / 12) * 2 * PI, 0.45, 13, C.navy], [(tod % 1) * 2 * PI, 0.7, 8, C.navy], [(t % 60) / 60 * 2 * PI, 0.74, 3, C.redL]]) { g.strokeStyle = cl; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.sin(a) * c * l, c - Math.cos(a) * c * l); g.stroke(); } };
const MODEL = { x: -5.7, z: -5.8, w: 3.5, y: 0.9 }; // דגם הקו
function modelMap(world) { const P = world.rail.loop, xs = P.map((p) => p[0]), zs = P.map((p) => p[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...zs), d = Math.max(...zs), S = Math.max(b - a, d - c) * 1.16, mx = (a + b) / 2, mz = (c + d) / 2, k = MODEL.w / S; return { k, box: [mx - S / 2, mz - S / 2, mx + S / 2, mz + S / 2], at: (x, z) => [MODEL.x + (x - mx) * k, MODEL.z + (z - mz) * k] }; }

export default (place) => {
  const world = place.world, id = place.st, L = lineOf(world), HERE = L.st[L.idx.get(id)], MM = modelMap(world), nameOf = (q) => L.st[L.idx.get(q)].short, center = id === 'st_center';
  let flaps = [], open = 0, fast = 0, mt = 0, leaving = false, hum = null;
  // ---------- הכרטיס והנסיעה ----------
  const menuTo = (R, who, extra, go) => { const K = R.mem.ticket; R.menu(K && !extra ? `יש כרטיס אל ${nameOf(K.to)}. להחליף?` : 'לאן נוסעים?', L.st.filter((s) => s.id !== id).map((s) => { const q = trip(world, id, s.id), full = q.fare + extra, price = free(R) ? 0 : Math.max(0, full - (K ? K.paid : 0)); return { label: `${s.short} — ${price ? '₪' + price : free(R) ? 'כרטיס זהב, חינם' : '₪0'} · ${tripText(R, id, s.id)}`, item: { name: s.short, price, note: tripText(R, id, s.id), verb: 'לקנות כרטיס', art: { city: { x: s.x + 46, y: 24, z: s.z + 46, lx: s.x, ly: 6, lz: s.z, fov: 50 } } }, run: () => { if (price && !R.pay(price, 'ticket')) return; R.mem.ticket = { to: s.id, paid: (K ? K.paid : 0) + price }; R.mem.spent = (R.mem.spent || 0) + price; R.sfx('ding'); R.redraw('board'); R.emit('rail:ticket', { from: id, to: s.id, price }); if (go) go(); else R.say(who, `${s.short}, רציף ${q.platform}. ישר דרך השערים, והקרון כבר פתוח.`); } }; })); };
  const free = (R) => !!(R.api('city').rooms().mem('express') || {}).pass; // כרטיס הזהב של אקספרס חצות
  const depart = (R) => {
    const K = R.mem.ticket; if (!K || leaving) return null; const why = whyNot(R.api); if (why) return why; leaving = true; const q = trip(world, id, K.to), at = clockNow(R.ctx) + q.mins;
    R.sfx('busDoor'); R.travel({ x: -2.5, z: -19, yaw: PI / 2 }, 1, 'הדלתות נסגרות'); R.emit('rail:depart', { from: id, to: K.to, mins: q.mins, fare: K.paid });
    R.after(0.36, () => { const rig = buildRide({ world, line: L, trip: q, U: R.U, tod: R.tod() }); R.add(rig.group, { x: (X0 + X1) / 2, y: 0, z: (Z2 + Z3) / 2, storey: 1 }); R.ride = { trip: q, rig, t: 0, s: 0, v: 0, at, said: 0 }; rig.update(0); R.sit({ x: -2.5, z: -20.42, yaw: PI / 2, outX: -2.0, outZ: -19 }); R.sfx('trainHorn', { volume: 0.35 }); hum = R.call('audio', 'play', 'train', { volume: 0.3, loop: true }); });
    return null;
  };
  const arrive = (R) => {
    const Q = R.ride; if (!Q || Q.end) return; Q.end = true; R.locked = true; R.sfx('ding'); const S = L.st[L.idx.get(Q.trip.to)], spot = exitSpot(S, (x, z) => freeSpot(R.ctx, x, z)), mem = R.mem;
    arriveAt(R, spot, { title: S.name, sub: 'יורדים מהרכבת…', icon: '🚆', row: Q.trip.via.map(nameOf).slice(-3), bg: place.bg, done: () => { clockTo(R.ctx, Q.at); delete mem.ticket; mem.rides = (mem.rides || 0) + 1; mem.last = Q.trip.to; R.emit('rail:arrived', { from: id, to: Q.trip.to, mins: Q.trip.mins, x: spot.x, z: spot.z }); R.toast(`${S.name} · ${R.ctx.clock.label()}`, 'nav', 4200); } });
  };
  return {
    id: place.id, style: 'lobby',
    storeys: [{ id: 'g', y: 0, h: H0, rooms: [
      { id: 'hall', name: 'אולם הכרטיסים', r: [X0, Z1, X2, 0], h: H0, floor: m('marble', center ? '#d9d3c6' : '#e2d3b6'), wall: CREAM, dado: m('marble', center ? '#2a4058' : '#7d2430', { gloss: 0.6 }), dadoH: 1.25, rail: BRASS, base: NAVY, ceil: m('plaster', '#f3ead6'), windows: [[1.0, 4.0], [4.6, 7.6], [14.8, 17.8], [18.4, 21.4]].flatMap(([a, b]) => [{ side: 's', a, b, y0: 0.9, y1: 2.9 }, { side: 's', a, b, y0: 3.7, y1: 6.2 }]), lamps: [-7, 0, 7].flatMap((x) => [-3, -8].map((z) => ({ x, z, w: 0.6, d: 0.6, round: true, y: 4.4, power: 1.35, range: 4.4, hide: true }))) },
      { id: 'plat1', name: 'רציף 1', r: [X0, Z2, X2, Z1], h: H0, floor: m('stone', '#cbbf9f'), wall: CREAM, dado: m('tile', '#7d2430'), dadoH: 1.6, rail: BRASS, base: NAVY, ceil: m('plaster', '#e6dcc4'), noWall: ['n'], lamps: 'strip', lampStep: 3.6 },
      { id: 'car', name: 'הקרון', r: [X0, Z3, X1, Z2], h: HC, floor: m('vinyl', '#7d8a94'), wall: m('panel', '#eae4d6'), dado: m('flat', '#2f8c9c'), dadoH: 0.9, base: NAVY, ceil: m('panel', '#f6f3ea'), lamps: 'strip', lampStep: 2.4, glass: [...glassS(WIN_S), ...glassN(WIN_S)] },
      { id: 'cab', name: 'קבינת הנהג', also: ['plat1'], r: [X1, Z3, X2, Z2], h: HC, floor: m('vinyl', '#56616b'), wall: m('panel', '#b9c4c8'), dado: null, base: NAVY, ceil: m('panel', '#dfe4e4'), lamps: 'strip', lampStep: 2, windows: [{ side: 'e', a: 0.3, b: 3.3, y0: 1.0, y1: 2.2 }], glass: [{ side: 's', a: 0.4, b: 1.9, y0: 1.0, y1: 2.12 }, { side: 'n', a: 0.5, b: 1.9, y0: 1.0, y1: 2.12 }] },
      { id: 'plat2', name: 'רציף 2', r: [X0, Z4, X2, Z3], h: H0, floor: m('stone', '#cbbf9f'), wall: CREAM, dado: m('tile', '#22405c'), dadoH: 1.6, rail: BRASS, base: NAVY, ceil: m('plaster', '#e6dcc4'), noWall: ['s'], windows: [{ side: 'n', n: 5, w: 3.4, y0: 1.7, y1: 5.6 }], lamps: 'strip', lampStep: 3.6 },
      { id: 'cafe', name: 'המזנון', r: [-20.2, -10, X0, 0], h: 4, floor: m('checker', '#d9c7a6'), wall: m('plaster', '#e9d7b2'), dado: m('slats', '#7a4a2a'), dadoH: 1.15, ceil: m('plaster', '#f7efdc'), windows: [{ side: 's', n: 2, w: 3, y0: 0.7, y1: 3.1 }], lamps: 'spot' },
      { id: 'control', name: 'חדר הבקרה', r: [X2, -9, 20.2, 0], h: 4, floor: m('carpet', '#4d6072'), wall: m('plaster', '#9fb2bf'), dado: m('slats', '#2f4a60'), dadoH: 0.9, base: BLK, ceil: m('panel', '#c5cfd6'), light: 0.95, lamps: 'spot', glass: [{ side: 'w', a: 2.9, b: 4.6, y0: 1.0, y1: 2.5 }], windows: [{ side: 's', n: 2, w: 2.2 }] },
    ], doors: [
      { at: [0, 0], w: 3.2, h: 2.7, kind: 'slide' }, { at: [0, Z1], w: 22.4, kind: 'open' }, { at: [X0, -3.2], w: 2.6, h: 2.9, kind: 'open', frame: true, frameColor: '#7a4a2a', sign: 'המזנון', signBg: '#7a4a2a' }, { at: [X2, -1.6], w: 1.1, sign: 'בקרה', signBg: C.navy, color: '#33506b' },
      ...DOORX.flatMap((x) => [Z2, Z3].map((z) => ({ at: [x, z], w: 1.5, h: 2.1, kind: 'slide' }))), { at: [X1, -19], w: 1.2, h: 2.05, color: '#2f8c9c', flip: true },
    ] }, { id: 'ride', name: 'בנסיעה', y: 14, h: HC, horizon: 0.3, rooms: [
      { id: 'ride', name: 'בנסיעה', r: [X0, Z3, X1, Z2], h: HC, floor: m('vinyl', '#7d8a94'), wall: m('panel', '#eae4d6'), dado: m('flat', '#2f8c9c'), dadoH: 0.9, base: NAVY, ceil: m('panel', '#f6f3ea'), lamps: 'strip', lampStep: 2.4, glass: [...glassS([...WIN_S, [-7.575, -7.175], [-6.825, -6.425], [3.025, 3.425], [3.775, 4.175]]), ...glassN([...WIN_S, [-7.575, -7.175], [-6.825, -6.425], [3.025, 3.425], [3.775, 4.175]])] },
      { id: 'rcab', name: 'קבינת הנהג', r: [X1, Z3, X2, Z2], h: HC, floor: m('vinyl', '#56616b'), wall: m('panel', '#b9c4c8'), dado: null, base: NAVY, ceil: m('panel', '#dfe4e4'), light: 0.8, lamps: 'strip', lampStep: 2, glass: [{ side: 'e', a: 0.3, b: 3.3, y0: 1.0, y1: 2.2 }, { side: 's', a: 0.4, b: 1.9, y0: 1.0, y1: 2.12 }, { side: 'n', a: 0.5, b: 1.9, y0: 1.0, y1: 2.12 }] },
    ], doors: [{ at: [X1, -19], w: 1.2, h: 2.05, color: '#2f8c9c', flip: true }] }],
    furnish: {
      hall(K) {
        const G = K.G; ribs(G, -11.4, -0.6, 3); for (const x of [-7, 0, 7]) for (const z of [-3, -8]) pendant(G, x, z);
        // פסי שיש ברצפה: מסלול מהדלת אל השערים
        for (const [x, w, mt] of [[0.9, 1.7, m('marble', '#7d2430')], [0.9, 1.3, m('marble', '#e9dcc0')]]) G.flat(x - w / 2, -11.2, x + w / 2, -0.3, mt === undefined ? 0.01 : 0.008 + (1.7 - w) * 0.01, mt, true);
        // הקופה
        K.counter([8.7, -7.2, -PI / 2], { w: 4.8, n: 2, color: '#7a3a2a', body: '#5a2a20', top: '#efe4cc', glow: '#ffd98a' }); for (const z of [-9.4, -7.2, -5.0]) K.put([8.62, z, 0], 0, 0, 0, (g) => { g.cyl(0, 1.08, 0, 0.03, 0.03, 1.5, BRASS, 8); g.ball(0, 2.62, 0, 0.06, 0.06, 0.06, BRASS, 8, 6); }); for (const z of [-8.3, -6.1]) K.glass(8.62, 1.35, z, 2.1, 0.95, PI / 2); G.at(0, 0, 0, 0); G.box(8.62, 2.5, -7.2, 0.34, 0.5, 4.8, RED, { bottom: true, bev: 0.02 }); K.sign({ text: 'קופה · כרטיסים', x: 8.44, z: -7.2, y: 2.54, w: 3.6, h: 0.42, yaw: -PI / 2, bg: C.red, fg: '#ffe9b8', glow: 1 });
        K.sign({ x: 11.05, z: -7.2, y: 3.2, w: 3.5, h: 2.75, yaw: -PI / 2, px: 420, draw: logo, key: 'rail-logo' }); K.shelf([10.85, -9.6, -PI / 2], { kind: 'files', w: 1.4, h: 1.5 });
        // לוח היציאות והשעון
        K.put([0, -11.25, PI], 0, 0, 0, (g) => { g.box(0, 3.35, 0, 7.9, 3.05, 0.22, NAVY, { bottom: true, bev: 0.03 }); for (const x of [-3.2, 3.2]) g.rod([x, 6.3, 0], [x, H0, 0], 0.035, BRASS, 6); }); K.screen({ x: 0, z: -11.12, y: 3.47, w: 7.6, h: 2.8, yaw: PI, px: 1024, fps: 1, id: 'board', draw: board(id) }); K.sign({ text: HERE.name.replace(' — שדה התעופה', ''), x: 0, z: -11.37, y: 4.2, w: 6.4, h: 1.0, yaw: 0, bg: C.red, fg: C.cream });
        K.screen({ x: 6.6, z: -11.1, y: 4.1, w: 1.9, h: 1.9, yaw: PI, px: 256, fps: 1, round: true, draw: bigClock }); G.at(0, 0, 0, 0); G.cyl(6.6, 6.0, -11.2, 0.05, 0.05, 1, BRASS, 6);
        // השערים: ארונות, כנפיים, ומעבר מלווים פתוח ליד הסדרן
        const cabn = (x) => K.put([x, -11.5, 0], 0.24, 1.3, 1.0, (g) => { g.box(0, 0, 0, 0.24, 0.96, 1.3, RED, { bev: 0.04 }); g.box(0, 0.96, 0, 0.2, 0.03, 1.2, BRASS); g.box(0, 0.99, 0.45, 0.12, 0.02, 0.18, GRN); g.box(0, 0.6, 0.655, 0.12, 0.12, 0.012, GRN); }); for (const x of [-3, -2, -1, 0]) cabn(x);
        const fence = (a, b) => { K.put([(a + b) / 2, -11.5, 0], b - a, 0.1, 1.05, (g) => { const w = b - a, n = Math.max(1, Math.round(w / 1.6)); g.box(0, 1.0, 0, w, 0.06, 0.08, BRASS, { bottom: true }); g.box(0, 0.05, 0, w, 0.12, 0.06, IRON); for (let i = 0; i <= n; i++) g.box(-w / 2 + (w * i) / n, 0, 0, 0.06, 1.0, 0.06, IRON); }); K.glass((a + b) / 2, 0.18, -11.5, b - a, 0.8, 0); }; fence(X0 + 0.1, -3.15); fence(2.0, X2 - 0.1);
        K.prop('flaps', [0, -11.5, 0], (g) => { for (const x of GATES) for (const s of [-1, 1]) g.box(x + s * 0.19, 0.25, 0, 0.35, 0.62, 0.035, m('flat', '#f0b43a', { gloss: 0.8 }), { bottom: true, bev: 0.02 }); });
        K.sign({ text: 'לרציפים', x: -1.5, z: -11.02, y: 2.62, w: 2.6, h: 0.42, yaw: PI, bg: C.navy, fg: '#ffe9b8', glow: 1 }); K.put([-1.5, -11.1, 0], 0, 0, 0, (g) => { g.box(0, 2.56, 0, 3.1, 0.54, 0.12, NAVY, { bottom: true }); for (const x of [-1.45, 1.45]) g.box(x, 0.96, 0, 0.06, 1.65, 0.06, BRASS); }); K.sign({ text: 'מלווים', x: 1.05, z: -11.02, y: 2.62, w: 1.3, h: 0.34, yaw: PI, bg: '#efe3c8', fg: C.red });
        // מכונות הכרטיסים
        for (const u of [7.7, 9.1]) { K.put(K.wall('w', u, 0.3), 0.95, 0.6, 2.0, (g) => { g.box(0, 0, 0, 0.95, 1.95, 0.58, RED, { bev: 0.04 }); g.box(0, 1.95, 0, 1.0, 0.06, 0.62, BRASS); g.box(0, 0.35, -0.3, 0.5, 0.16, 0.02, BLK); g.box(0.28, 0.72, -0.3, 0.14, 0.1, 0.03, GRN); g.box(-0.2, 0.7, -0.3, 0.3, 0.14, 0.02, STEEL); }); K.screen({ ...(({ x, z, yaw }) => ({ x, z, yaw }))(K.wall('w', u, 0.6)), y: 1.02, w: 0.74, h: 0.72, px: 200, fps: 1, id: 'mach', draw: machine }); }
        // דגם הקו: המפה האמיתית, המסילה, התחנות והבניינים הגבוהים
        K.put([MODEL.x, MODEL.z, 0], MODEL.w + 0.3, MODEL.w + 0.3, 1.0, (g) => { const w = MODEL.w; g.box(0, 0, 0, w - 0.3, 0.74, w - 0.3, m('veneer', '#6b2f22', { gloss: 0.4 })); g.box(0, 0.74, 0, w + 0.28, 0.12, w + 0.28, WOOD, { bev: 0.03, bottom: true }); for (const s of [-1, 1]) { g.box(s * (w / 2 + 0.07), 0.86, 0, 0.06, 0.14, w + 0.2, BRASS); g.box(0, 0.86, s * (w / 2 + 0.07), w + 0.2, 0.14, 0.06, BRASS); } });
        const mapD = cityMap({ box: MM.box, bg: '#a9bf86', water: '#4a9fc0', park: '#6d9f58', road: '#efe6d2', road2: '#fff3cf' }); K.sign({ x: MODEL.x, z: MODEL.z, y: MODEL.y - 0.035, w: MODEL.w, h: MODEL.w, yaw: 0, flat: true, px: 700, key: 'rail-model', draw: (g, w, h) => mapD(g, w, h, 0, { world }) });
        G.at(0, 0, 0, 0); const LP = world.rail.loop, st = 9, y = MODEL.y; for (let i = 0; i < LP.length; i += st) { const a = MM.at(...LP[i]), b = MM.at(...LP[(i + st) % LP.length < i ? 0 : i + st]); G.rod([a[0], y + 0.05, a[1]], [b[0], y + 0.05, b[1]], 0.011, RED, 4); if ((i / st) % 2 < 1) G.box(a[0], y - 0.03, a[1], 0.012, 0.08, 0.012, STEEL); }
        for (const s of L.st) { const p = MM.at(s.x, s.z); G.box(p[0], y - 0.02, p[1], 0.09, 0.1, 0.09, s.id === id ? ORG : CREAM, { bev: 0.01 }); G.cyl(p[0], y + 0.08, p[1], 0.03, 0.03, 0.02, LAMP, 8); }
        const big = world.buildings.filter((b) => b.h > 26 && b.poly && b.poly[0][0] > MM.box[0] && b.poly[0][0] < MM.box[2] && b.poly[0][1] > MM.box[1] && b.poly[0][1] < MM.box[3]).sort((a, b) => b.h - a.h).slice(0, 64), bc = ['#dfe6ea', '#c9b48c', '#9fb8c6', '#e8dcc2'].map((c) => m('flat', c)); big.forEach((b, i) => { const n = b.poly.length, p = MM.at(b.poly.reduce((s, q) => s + q[0], 0) / n, b.poly.reduce((s, q) => s + q[1], 0) / n); G.box(p[0], y - 0.02, p[1], 0.036, b.h * MM.k * 1.7, 0.036, bc[i % 4]); });
        for (const i of [0, 1]) K.prop('mt' + i, [MODEL.x, MODEL.z, 0], (g) => { for (const z of [-0.075, 0, 0.075]) { g.box(0, 0.06, z, 0.03, 0.034, 0.07, i ? TEAL : ORG, { bev: 0.006 }); g.box(0, 0.074, z, 0.0315, 0.01, 0.056, m('flat', '#1b2a36')); } });
        K.sign({ text: 'שמונה תחנות, קו אחד', x: MODEL.x, z: MODEL.z + MODEL.w / 2 + 0.16, y: 0.77, w: 1.7, h: 0.085, yaw: PI, bg: C.brass, fg: '#2a1a08' });
        // ספסלים, עציצים, מודעות
        K.bench([5.4, -1.3, 0], { n: 4, color: '#7d2430' }); K.bench([-5.4, -1.0, 0], { n: 4, color: '#7d2430' }); for (const [x, z] of [[-2.6, -0.8], [2.6, -0.8]]) K.plant([x, z, 0], { n: 10, s: 1.35, pot: '#7d2430' }); K.bin([3.6, -0.7, 0]);
        K.picture(K.wall('w', 6.0, 0.03), { w: 1.0, h: 1.4, y: 1.45, draw: poster(0), key: 'rp0' }); K.rope([[7.0, -9.2], [7.0, -5.2]]);
      },
      plat1(K) {
        const G = K.G; skin(G, Z2, 1); ribs(G, -16.8, -12.4, 1); G.flat(X0, -16.75, X2, -16.4, 0.012, m('flat', '#f2c230'), true); G.flat(X0, Z3, X2, Z2, H0, m('plaster', '#d9cdb2'), false);
        // קורת הפלדה מעל הרכבת עם שם התחנה — מסתירה את הרציף השני מעל הגג
        for (const s of [1, -1]) { G.box(0, 3.5, -19 + s * 0.9, 22.3, H0 - 3.5, 0.1, RED, { bottom: true }); G.box(0, 3.42, -19 + s * 0.9, 22.3, 0.14, 0.24, BRASS, { bottom: true }); } G.box(0, 3.42, -19, 22.3, 0.06, 1.8, IRON, { bottom: true }); for (const e of [-1, 1]) G.box(e * 11.15, 0, -19, 0.12, H0, 3.6, CREAM); // סוגר את הקצוות מעל הקרון
        const nm = HERE.name.replace(' — שדה התעופה', ''); for (const x of [-6.4, 5.6]) K.sign({ text: nm, x, z: -18.03, y: 4.1, w: 6.6, h: 1.05, yaw: PI, bg: C.cream, fg: C.red });
        K.bench([-3.4, -12.9, 0], { n: 4, color: '#2a4058' }); K.bench([6.2, -12.9, 0], { n: 4, color: '#2a4058' }); K.vending(K.wall('w', 1.2, 0.42), { color: '#1597AD' }); K.bin([-9.6, -12.7, 0]);
        K.tv(K.wall('e', 2.6, 0.04), { w: 3.0, h: 2.6, y: 1.75, id: 'maph', fps: 1, draw: lineMap(id) }); K.picture(K.wall('w', 3.6, 0.03), { w: 1.0, h: 1.4, y: 1.75, draw: poster(2), key: 'rp2' });
        K.put([1.4, -14.2, 0], 0.5, 0.5, 2.6, (g) => { g.box(0, 0, 0, 0.42, 2.5, 0.42, NAVY, { bev: 0.04 }); g.box(0, 2.5, 0, 0.56, 0.1, 0.56, BRASS); g.box(0, 1.15, -0.215, 0.22, 0.3, 0.02, ORG); g.cyl(0, 1.26, -0.24, 0.05, 0.05, 0.04, BLK, 10); }); K.sign({ text: 'מודיעין', x: 1.4, z: -14.43, y: 1.7, w: 0.38, h: 0.2, yaw: 0, bg: C.cream, fg: C.navy });
        K.sign({ text: '1', x: -10.98, z: -14.6, y: 4.2, w: 1.3, h: 1.3, yaw: PI / 2, bg: C.red, fg: C.cream });
      },
      plat2(K) {
        const G = K.G; skin(G, Z3, -1); G.flat(X0, -21.6, X2, -21.25, 0.012, m('flat', '#f2c230'), true); const nm = HERE.name.replace(' — שדה התעופה', ''); for (const x of [-5.6, 6.4]) K.sign({ text: nm, x, z: -19.97, y: 4.1, w: 6.6, h: 1.05, yaw: 0, bg: C.cream, fg: C.red });
        if (center) { // רציף אקספרס חצות (r9-express): שער סגור, שלט ומנורה, מאחוריו מחכה הרכבת הישנה
          K.put([-8.7, -25.62, PI], 2.6, 0.5, 2.9, (g) => { const LAC = m('veneer', '#5a1424', { gloss: 0.5 }); g.box(0, 0, 0.12, 2.5, 2.9, 0.12, m('flat', '#0d0a14')); for (const x of [-1.25, 1.25]) { g.box(x, 0, 0, 0.2, 3.0, 0.3, LAC, { bev: 0.03 }); g.box(x, 3.0, 0, 0.28, 0.1, 0.38, BRASS, { bottom: true }); } g.box(0, 2.62, 0, 2.7, 0.62, 0.26, LAC, { bev: 0.03, bottom: true }); for (let i = 0; i < 13; i++) g.rod([-1.08 + i * 0.18, 0.05, -0.02], [-1.08 + i * 0.18, 2.6, -0.02], 0.018, BRASS, 6); for (const y of [0.35, 1.3, 2.2]) g.box(0, y, -0.02, 2.3, 0.05, 0.06, BRASS, { bottom: true }); g.box(0, 1.16, -0.07, 0.26, 0.26, 0.06, BRASS, { bev: 0.02 }); g.cyl(0, 1.27, -0.11, 0.03, 0.03, 0.02, BLK, 8); });
          K.sign({ text: 'אקספרס חצות', x: -8.7, z: -25.46, y: 2.72, w: 2.4, h: 0.46, yaw: PI, bg: '#2a0a14', fg: '#ffd98a', glow: 1 }); K.sign({ x: -8.7, z: -25.52, y: 0.4, w: 2.2, h: 2.1, yaw: PI, px: 300, key: 'ex-gate', draw: (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#0a1024'); s.addColorStop(1, '#26345c'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#5a1424'; g.fillRect(0, h * 0.3, w, h * 0.5); g.fillStyle = '#d9ab4c'; g.fillRect(0, h * 0.29, w, h * 0.02); g.fillRect(0, h * 0.64, w, h * 0.015); g.fillStyle = '#ffd98a'; for (const x of [0.08, 0.4, 0.72]) g.fillRect(w * x, h * 0.38, w * 0.22, h * 0.18); g.fillStyle = '#0b0d14'; g.fillRect(0, h * 0.8, w, h * 0.2); } }); K.put([-6.95, -25.55, PI], 0.3, 0.3, 2.3, (g) => { g.cyl(0, 0, 0, 0.12, 0.09, 0.1, BRASS, 12); g.cyl(0, 0.1, 0, 0.035, 0.035, 1.9, BRASS, 8); g.cyl(0, 2.0, 0, 0.09, 0.13, 0.24, LAMP, 12); g.cyl(0, 2.24, 0, 0.15, 0.03, 0.1, RED, 12); });
        }
        K.bench([center ? -4.4 : -6.8, -25.2, PI], { n: 4, color: '#7d2430' }); K.bench([2.2, -25.2, PI], { n: 4, color: '#7d2430' }); K.plant([-10.6, -25.4, 0], { n: 10, s: 1.4, pot: '#22405c' }); K.plant([10.4, -25.3, 0], { n: 10, s: 1.4, pot: '#22405c' });
        K.put([7.6, -24.2, 0.15], 1.9, 0.95, 1.5, (g) => { g.box(0, 0.22, 0, 1.9, 0.08, 0.9, WOOD, { bottom: true }); for (const x of [-0.7, 0.7]) for (const z of [-0.35, 0.35]) g.cyl(x, 0, z, 0.13, 0.13, 0.1, BLK, 10); g.rod([-0.93, 0.3, 0], [-1.1, 1.05, 0], 0.03, IRON, 6); [[-0.5, 0.3, 0, 0.6, 0.45, 0.6, m('fabric', '#8a3a3a')], [0.2, 0.3, 0.1, 0.55, 0.62, 0.5, m('leather', '#8a5a33')], [0.7, 0.3, -0.1, 0.34, 0.4, 0.6, NAVY], [-0.45, 0.76, 0.05, 0.5, 0.32, 0.42, m('leather', '#5d6b45')], [0.2, 0.92, 0.08, 0.42, 0.24, 0.36, m('fabric', '#c9a054')]].forEach(([x, y, z, w, h, d, mt]) => { g.box(x, y, z, w, h, d, mt, { bev: 0.04 }); g.box(x, y + h * 0.45, z, w + 0.01, 0.04, d + 0.01, BRASS); }); }); // עגלת מזוודות
        K.picture(K.wall('w', 2.4, 0.03), { w: 1.0, h: 1.4, y: 1.75, draw: poster(1), key: 'rp1' }); K.sign({ text: '2', x: -10.98, z: -24.2, y: 4.2, w: 1.3, h: 1.3, yaw: PI / 2, bg: C.navy, fg: C.cream }); K.clock(K.wall('e', 2.6, 0.03), { y: 2.6 });
      },
      car(K) { carriage(K, false); }, cab(K) { cab(K); },
      ride(K) { carriage(K, true); }, rcab(K) { cab(K); },
      cafe(K) {
        K.counter([-17.2, -7.6, PI], { w: 4.4, n: 1, pcs: 1, color: '#8a4a2a', top: '#3b3030', body: '#5a3320', tex: 'tile', glow: '#ffcf7a' }); K.kitchen(K.wall('n', 3.0, 0.32), { w: 4.2, color: '#6b3a24' });
        K.put([-18.4, -7.6, PI], 0, 0, 0, (g) => { g.box(0, 1.08, 0.05, 0.9, 0.62, 0.55, m('metal', '#c8372d', { gloss: 0.9 }), { bev: 0.05 }); g.box(0, 1.7, 0.05, 0.96, 0.06, 0.6, BRASS); for (const x of [-0.25, 0.25]) { g.cyl(x, 1.34, -0.28, 0.05, 0.05, 0.08, BLK, 8); g.cyl(x, 1.1, -0.28, 0.045, 0.06, 0.09, m('flat', '#ffffff'), 8); } g.ball(0, 1.86, 0.05, 0.12, 0.14, 0.12, BRASS, 8, 5); });
        K.put([-16.2, -7.62, PI], 0, 0, 0, (g) => { g.box(0, 1.08, 0, 1.5, 0.05, 0.5, m('marble', '#efe4cc')); g.box(0, 1.42, 0.05, 1.5, 0.025, 0.36, STEEL, { bottom: true }); [['#d9a05a', 0], ['#b5713a', 1], ['#e8c27a', 2], ['#8a4a2a', 3], ['#d98a4a', 4]].forEach(([c, i]) => { for (const y of [1.13, 1.445]) g.ball(-0.6 + i * 0.3, y + 0.035, y > 1.4 ? 0.04 : -0.04, 0.1, 0.06, 0.09, m('flat', c), 6, 4); }); }); K.glass(-16.2, 1.13, -7.37, 1.5, 0.55, PI);
        for (const [x, z] of [[-18.2, -2.4], [-14.6, -2.2], [-18.0, -5.0]]) K.table([x, z, 0], { round: true, w: 0.95, chairs: 2, color: '#7a3a2a', chairColor: '#7d2430' }); K.bench([-13.0, -9.4, PI], { n: 3, color: '#7a3a2a' });
        K.sign({ x: -17.2, z: -9.88, y: 2.35, w: 4.4, h: 1.15, yaw: PI, px: 520, key: 'cafe-menu', draw: (g, w, h) => { g.fillStyle = '#20302a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a5a33'; g.lineWidth = h * 0.05; g.strokeRect(0, 0, w, h); T(g, 'מזנון הרציף', w / 2, h * 0.2, h * 0.2, '#ffe0a0'); [['קפה הפוך', 14], ['תה עם נענע', 9], ['כריך חביתה', 24], ['עוגת שמרים', 18]].forEach(([a, p], i) => { const x = i % 2 ? w * 0.47 : w * 0.95, y = h * (0.5 + Math.floor(i / 2) * 0.25); T(g, a, x, y, h * 0.15, '#f4efe0', { align: 'right', weight: 600 }); T(g, '₪' + p, x - w * 0.4, y, h * 0.15, '#ffc04a', { align: 'left' }); }); } });
        K.picture(K.wall('w', 5, 0.03), { w: 1.7, h: 1.1, y: 1.6, kind: 'city' }); K.plant([-12.0, -5.6, 0], { n: 10, s: 1.1, pot: '#7a4a2a' }); K.tv(K.wall('e', 7.0, 0.04), { w: 1.7, h: 1.2, y: 1.75, id: 'cb', fps: 0.5, draw: board(id) });
      },
      control(K) {
        K.tv(K.wall('n', 3.4, 0.04), { w: 4.6, h: 2.7, y: 0.95, id: 'cmap', fps: 2, draw: lineMap(id, { dark: true, title: 'הקו עכשיו — שתי הרכבות' }) }); K.tv(K.wall('n', 7.4, 0.04), { w: 2.2, h: 1.7, y: 1.45, id: 'ctl', fps: 2, draw: control });
        for (const x of [13.6, 16.8]) K.desk([x, -5.6, 0], { w: 2.3, color: '#2c3a48', body: '#1c2833', chair: '#c9a054' });
        // מסגרת הידיות: כל ידית היא מסוט אחר על הקו
        K.put(K.wall('e', 4.5, 0.5), 3.4, 0.8, 1.3, (g) => { g.box(0, 0, 0, 3.4, 0.7, 0.7, RED, { bev: 0.03 }); g.box(0, 0.7, 0, 3.44, 0.05, 0.74, BRASS); for (let i = 0; i < 9; i++) { const x = -1.45 + i * 0.36, k = i === 4 ? 0 : i % 3 ? 0.12 : -0.12; if (i === 4) continue; g.rod([x, 0.72, 0], [x, 1.42, k], 0.022, STEEL, 6); g.ball(x, 1.45, k, 0.045, 0.06, 0.045, [ORG, TEAL, NAVY][i % 3], 6, 4); } });
        K.prop('lever', K.wall('e', 4.5, 0.5), (g) => { g.rod([0, 0, 0], [0, 0.72, 0], 0.026, STEEL, 6); g.ball(0, 0.75, 0, 0.055, 0.07, 0.055, m('flat', '#e8453a', { gloss: 0.7 }), 8, 6); }, { y: 0.72 }); K.sign({ text: 'מסוטים', x: 20.05, z: -4.5, y: 1.9, w: 1.4, h: 0.32, yaw: -PI / 2, bg: C.red, fg: C.cream });
        K.shelf(K.wall('s', 4.5, 0.22), { kind: 'files', w: 1.5, h: 1.3 }); K.cooler([19.7, -0.6, -PI / 2]); K.clock(K.wall('w', 6.2, 0.03)); K.shelf(K.wall('w', 7.7, 0.25), { kind: 'rack', w: 1.0, h: 2 });
      },
    },
    people: [
      { id: 'cash', role: 'clerk', v: 2, room: 'hall', at: [9.55, -6.1, -PI / 2], do: 'talk', name: 'אברהם מהקופה', lines: ['לאן? אצלי יש שמונה תשובות, וכולן על אותו קו.', 'הרכבת יוצאת כשאתה יושב. ככה זה כשמגיעים בזמן.', 'חצי העיר עולה בתחנת הקניון. אתה תשב ליד החלון.'] },
      { id: 'cash2', role: 'clerk', v: 5, room: 'hall', at: [9.55, -8.3, -PI / 2], do: 'type', extra: true },
      { id: 'usher', role: 'guard', v: 2, room: 'hall', at: [2.35, -10.75, PI], name: 'הסדרן, נפתלי', lines: (R) => (R.mem.ticket ? [`${nameOf(R.mem.ticket.to)}? השערים נפתחים לבד. נסיעה טובה.`] : ['מלווים עוברים כאן. מי שנוסע — קודם כרטיס.', 'פעם מישהו ליווה את עצמו עד הנמל. מאז אני שואל.']) },
      { id: 'boy', role: 'boy', v: 3, room: 'hall', at: [-3.4, -6.4, -PI / 2], name: 'יהונתן', lines: ['הרכבת בדגם עוצרת בדיוק איפה שהגדולה עוצרת! ספרתי.', 'כשאהיה גדול אני אהיה הנהג. או המסילה.'] },
      { id: 'wait1', role: 'elder', v: 1, room: 'plat1', at: { x: -4.24, z: -12.9, yaw: 0, sit: true }, name: 'סבא זושא', lines: ['אני לא נוסע. אני בא לשמוע את הלוח מתחלף.'] },
      { id: 'walk1', role: 'visitor', v: 7, room: 'hall', roam: [[-6.6, -14.6, PI], [1, -13.6, 0], [6.6, -3.4, PI / 2], [0.4, -8.6, 0]], wait: [3, 8] },
      { id: 'cond', role: 'officer', v: 4, room: 'plat1', at: [1.9, -16.0, PI], do: 'watch', name: 'הכרטיסן, גדליה', lines: ['כולם לקרון! מי שרץ — לאט. מי שהולך — מהר.', 'אין כרטיס? אני מוכר בקרון. חמישה שקלים יותר, ונאום קצר.'] },
      { id: 'port', role: 'worker', v: 4, room: 'plat2', at: [6.1, -23.6, PI / 2], name: 'הסבל, חיים', lines: ['כל מזוודה מספרת לאן היא נוסעת. זאת, למשל, כבדה.', 'רציף 2: אותה רכבת, צד אחר.'] },
      ...(center ? [{ id: 'oldcond', role: 'elder', v: 3, room: 'plat2', at: [-7.0, -24.2, PI], name: 'הכרטיסן הזקן', first: true, lines: (R) => (((R.api('city').rooms().mem('express') || {}).wins) ? ['אתה עצרת אותה! ארבעים שנה אני מספר על אקספרס חצות, ועכשיו יש לסיפור סוף טוב.', 'היא חוזרת לכאן בכל לילה. אם בא לך לנסוע שוב, השער פתוח בשבילך.'] : ['אקספרס חצות, הרכבת האחרונה. אתמול היא יצאה בלי נהג, ואני נשארתי על הרציף עם הכובע ביד.', 'השארתי פתקים בכל קרון, למי שיעלה עליה. חמישה קרונות, ובקטר מחכה הבלם. מישהו צריך לעצור אותה לפני הזריחה.', 'אני כבר לא רץ בין קרונות. אתה נראה לי בחור שמסתדר עם חידות. ניגש לשער?']) }] : []),
      { id: 'cook', role: 'cook', v: 1, room: 'cafe', at: [-17.2, -8.7, PI], do: 'talk', name: 'משה מהמזנון', lines: ['העוגה יצאה מהתנור לפני הרכבת הקודמת.', 'קפה על הרציף טעים יותר. זה מהרעידות.'] },
      { id: 'eat', role: 'visitor', v: 3, room: 'cafe', at: { x: -14.6, z: -1.35, yaw: 0 }, extra: true },
      { id: 'disp', role: 'tech', v: 2, room: 'control', at: [13.6, -4.85, 0], do: 'type', name: 'הפקח, ראובן', lines: ['שתי רכבות, כל אחת בכיוון שלה. הן נפגשות פעמיים בסיבוב ומצפצפות.', 'אם המפה מראה נקודה — יש שם רכבת. אפשר לצאת החוצה ולבדוק.'] },
      { id: 'driver0', role: 'guard', v: 5, room: 'cab', at: { x: 9.75, z: -19.85, yaw: PI / 2, sit: true }, name: 'הנהג, ברוך', lines: ['אני נוסע רק קדימה. לאחור זה הקו השני.'] },
      { id: 'r_old', role: 'elder', v: 1, room: 'ride', at: { x: -0.9, z: -17.62, yaw: -PI / 2, sit: true }, name: 'סבא זושא', lines: ['בסוף עליתי. הלוח שכנע אותי.'] },
      { id: 'r_boy', role: 'boy', v: 3, room: 'ride', at: { x: 0.2, z: -20.38, yaw: PI / 2, sit: true }, name: 'יהונתן', lines: ['ראית את הבניין הזה? עכשיו הוא מאחורינו!'] },
      { id: 'r_vis', role: 'visitor', v: 7, room: 'ride', at: { x: 5.8, z: -17.62, yaw: PI / 2, sit: true }, extra: true },
      { id: 'r_cond', role: 'officer', v: 4, room: 'ride', roam: [[-7.0, -17.75, PI], [3.6, -20.25, 0]], wait: [3, 6], name: 'הכרטיסן, גדליה', lines: ['כרטיס? תודה. חלון? גם תודה.', 'עוד מעט מגיעים. אני אומר את זה גם כשלא.'] },
      { id: 'driver1', role: 'guard', v: 5, room: 'rcab', at: { x: 9.75, z: -19.85, yaw: PI / 2, sit: true }, name: 'הנהג, ברוך', lines: ['המסילה ישרה, המחשבות פחות. תסתכל קדימה!'] },
    ],
    actions: [
      { id: 'buy', room: 'hall', at: [7.6, -6.2], r: 1.5, text: () => 'לקנות כרטיס לרכבת', sub: 'מ-₪14 · שבעה יעדים', run: (R) => menuTo(R, 'cash', 0) },
      { id: 'machine', room: 'hall', at: [-10.0, -8.4], r: 1.6, text: 'מכונת הכרטיסים', sub: 'אותו מחיר, בלי תור', run: (R) => menuTo(R, 'usher', 0) },
      { id: 'board', room: 'hall', at: [0.9, -8.2], r: 1.3, text: 'לקרוא בלוח היציאות', run: (R) => { R.shot({ x: 0, y: 3.4, z: -5.2, fov: 50 }, { x: 0, y: 4.7, z: -11.2 }, 5); return 'השעות מגיעות מהרכבות שנוסעות עכשיו בעיר.'; } },
      { id: 'model', room: 'hall', at: [-3.4, -5.4], r: 1.4, text: 'להאיץ את רכבת הדגם', run: (R) => { fast = 9; R.sfx('trainHorn', { volume: 0.18 }); R.shot({ x: MODEL.x + 1.9, y: 2.5, z: MODEL.z + 2.2, fov: 48 }, { x: MODEL.x, y: 0.9, z: MODEL.z }, 5); return 'הדגם נוסע סביב כל שמונה התחנות.'; } },
      { id: 'sit', room: 'hall', at: [5.4, -2.0], r: 1.2, text: 'לשבת ולחכות רגע', run: (R) => R.sit({ x: 5.68, z: -1.3, yaw: 0, outX: 5.68, outZ: -2.2 }) },
      { id: 'info', room: 'plat1', at: [1.4, -14.9], r: 1.2, text: 'לשאול במודיעין', run: (R) => { const q = trains(R), n = q && q.find((x) => x.at); R.sfx('click'); return n ? `"הרכבת עומדת עכשיו ב${n.at.name}."` : '"כל הרכבות בדרך. גם אתה יכול להיות."'; } },
      { id: 'map', room: 'plat1', at: [10.0, -14.6], r: 1.4, text: 'להסתכל במפת הקו', run: (R) => { R.shot({ x: 7.4, y: 2.6, z: -14.6, fov: 52 }, { x: 11.1, y: 3.0, z: -14.6 }, 4.5); } },
      { id: 'porter', room: 'plat2', at: [7.0, -22.9], r: 1.4, text: 'לעזור לסבל עם המזוודה', run: (R) => R.work(2.4, 'מרימים מהברכיים…', () => { const d = R.ctx.clock.day; if (R.mem.porter === d) { R.say('port', 'תודה! העגלה כבר מלאה להיום.'); return; } R.mem.porter = d; R.earn(12, 'porter'); R.sfx('coin'); R.say('port', 'כוח יש, גב יש. הנה ₪12 לקפה.'); }) },
      ...(center ? [{ id: 'express', room: 'plat2', at: [-8.7, -24.7], r: 1.5, first: true, text: 'אקספרס חצות', sub: (R) => { const e = R.api('city').rooms().mem('express') || {}; return e.run && !e.run.done ? 'להמשיך את המסע ברכבת הלילה' : 'חדר בריחה ברכבת הלילה'; }, run: (R) => { R.call('ui', 'escapeHall', { pick: 'express' }); } }] : []),
      { id: 'sit2', room: 'plat2', at: [2.2, -24.3], r: 1.2, text: 'לשבת מול החלונות', run: (R) => R.sit({ x: 2.48, z: -25.2, yaw: PI, outX: 2.48, outZ: -24.2 }) },
      { id: 'go', room: 'car', at: [-2.5, -19], r: 4.6, text: (R) => (R.mem.ticket ? `לצאת לדרך — ${nameOf(R.mem.ticket.to)}` : 'לקנות מהכרטיסן ולנסוע'), sub: (R) => (R.mem.ticket ? tripText(R, id, R.mem.ticket.to) : `₪${FARE.aboard} יותר מבקופה`), when: () => !leaving, run: (R) => { if (R.mem.ticket) return depart(R); const why = whyNot(R.api); if (why) return why; menuTo(R, 'cond', FARE.aboard, () => { const w = depart(R); if (w) R.toast(w); }); return null; } },
      { id: 'carsit', room: 'car', at: [6.6, -19], r: 1.5, text: 'לשבת ליד החלון', run: (R) => R.sit({ x: 5.8, z: -20.42, yaw: PI / 2, outX: 6.4, outZ: -19 }) },
      { id: 'horn', room: 'cab', at: [10.0, -18.5], r: 1.3, text: 'לצפור (ברשות)', run: (R) => { R.sfx('trainHorn', { volume: 0.5 }); R.say('driver0', 'פעם אחת. טוב, פעמיים.'); } },
      { id: 'lamp', room: 'cab', at: [10.0, -19.4], r: 0.9, text: 'לבדוק את לוח המחוונים', run: (R) => { R.sfx('click'); return 'לחץ בלמים תקין, דלתות תקינות, תרמוס — חצי מלא.'; } },
      { id: 'coffee', room: 'cafe', at: [-17.9, -6.4], r: 1.3, text: 'לקנות משהו במזנון', run: (R) => R.menu('מזנון הרציף', [['קפה הפוך', 14, 'חם, חזק, ורועד קצת עם הרכבת.'], ['תה עם נענע', 9, 'הנענע מהאדנית שבחלון.'], ['כריך חביתה', 24, 'עטוף כמו חבילה לנסיעה ארוכה.'], ['עוגת שמרים', 18, 'הפרוסה השנייה עולה בייסורי מצפון.']].map(([a, p, s]) => ({ label: `${a} — ₪${p}`, run: () => { if (!R.pay(p, 'cafe')) return; R.sfx('ding'); R.say('cook', s); } }))) },
      { id: 'table', room: 'cafe', at: [-15.4, -3.4], r: 1.4, text: 'לשבת לשולחן', run: (R) => { R.sit({ x: -15.25, z: -2.75, yaw: 0.9, outX: -15.6, outZ: -3.6 }); } },
      { id: 'watch', room: 'control', at: [14.6, -7.4], r: 1.6, text: 'לעקוב אחרי הרכבות', run: (R) => { R.shot({ x: 14.6, y: 2.2, z: -5.4, fov: 52 }, { x: 14.6, y: 2.25, z: -8.9 }, 5); return 'כתום — עם כיוון השעון. טורקיז — נגדו.'; } },
      { id: 'lever', room: 'control', at: [18.6, -4.5], r: 1.4, text: 'למשוך בידית המסוט', run: (R) => { const o = R.props.lever; o.rotation.x = o.rotation.x > 0 ? -0.32 : 0.32; R.sfx('clank'); R.say('disp', o.rotation.x > 0 ? 'מסוט פתוח. אל תדאג, זה הקו לשטיפה.' : 'חזר למקום. ידיים טובות.'); } },
      { id: 'pa', room: 'control', at: [16.8, -4.2], r: 1.2, text: 'לכרוז לרציפים', run: (R) => { R.sfx('ding'); const l = L.st.filter((s) => s.id !== id), s = l[(R.mem.pa = (R.mem.pa || 0) + 1) % l.length]; return `"הרכבת אל ${s.short} — הדלתות פתוחות. נא לשמור על המרווח ועל הכריך."`; } },
      { id: 'skip', room: 'ride', at: [-1.2, -19], r: 14, any: true, text: 'לדלג לתחנה', sub: (R) => (R.ride ? `${nameOf(R.ride.trip.to)} · W לקום ולהסתובב` : ''), when: (R) => !!R.ride && !R.ride.end, run: (R) => arrive(R) },
      { id: 'rsit', room: 'ride', at: [6.6, -19], r: 1.4, text: 'לשבת ליד החלון', when: (R) => !!R.ride, run: (R) => R.sit({ x: 5.8, z: -20.42, yaw: PI / 2, outX: 6.4, outZ: -19 }) },
      { id: 'rhorn', room: 'rcab', at: [10.0, -19.4], r: 0.9, text: 'לצפור (הנהג מרשה)', when: (R) => !!R.ride, run: (R) => { R.sfx('trainHorn', { volume: 0.5 }); R.say('driver1', 'עכשיו כל העיר יודעת שעברנו.'); } },
      { id: 'front', room: 'rcab', at: [10.0, -18.5], r: 1.1, text: 'להסתכל קדימה', when: (R) => !!R.ride && !R.ride.end, run: (R) => R.shot({ x: 9.6, y: 15.75, z: -18.4, fov: 62 }, { x: 14, y: 15.6, z: -18.6 }, 4) },
    ],
    start(R) {
      open = 0; leaving = false; fast = 0; hum = null; R.ride = null; R.locked = false;
      flaps = GATES.map((x) => { const b = { x, z: -11.5, hw: 0.37, hd: 0.1, c: 1, s: 0, top: 1 }; R.walker.addBox(0, b); return b; });
      if (R.mem.ticket && (!L.idx.has(R.mem.ticket.to) || R.mem.ticket.to === id)) delete R.mem.ticket;
    },
    step(R, dt) {
      // השערים: נפתחים למי שיש לו כרטיס
      const p = R.pos(), want = R.mem.ticket && p.storey === 0 && p.x < 0.2 && p.x > -3.3 && Math.abs(p.z + 11.5) < 2 ? 1 : 0; if (want !== open) { if (open === 0) R.sfx('ding', { volume: 0.4 }); open += Math.sign(want - open) * Math.min(Math.abs(want - open), dt * 3); } R.props.flaps.position.y = -0.95 * open; for (const b of flaps) b.off = open > 0.6;
      // הדגם: שתי רכבות זעירות, אחת בכל כיוון
      if (p.storey === 0) { fast = Math.max(0, fast - dt); mt += dt * (fast > 0 ? 420 : 130); const q = {}; for (const i of [0, 1]) { L.path.at(i ? L.L * 0.55 - mt : mt, q); const [x, z] = MM.at(q.x, q.z), o = R.props['mt' + i], s = i ? -1 : 1; o.position.set(x, MODEL.y - 0.01, z); o.rotation.y = -Math.atan2(q.tx * s, -q.tz * s); } }
      const Q = R.ride; if (!Q || Q.end) return; Q.t += dt; const v = Q.rig.update(Q.t); Q.s = v.s; Q.v = v.v;
      if (!Q.said && Q.t > 2.2) { Q.said = 1; R.toast(`"התחנה הבאה שלנו: ${nameOf(Q.trip.to)}. ${Q.trip.stops > 1 ? 'נסיעה מהירה, בלי עצירות.' : 'קרוב מאוד.'}"`, 'talk', 4200); }
      if (Q.said === 1 && Q.t > Q.rig.prof.T - 4.6) { Q.said = 2; R.sfx('ding'); R.toast(`"מגיעים אל ${nameOf(Q.trip.to)}."`, 'talk', 3200); }
      if (Q.t > Q.rig.prof.T + 0.9) arrive(R);
    },
    stop(R) { if (hum) R.call('audio', 'stop', hum); hum = null; if (R.ride) { R.ride.rig.dispose(); R.ride = null; } leaving = false; },
  };
};
