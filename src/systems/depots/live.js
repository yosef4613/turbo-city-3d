// יציאות וכניסות בחניונים ובתחנה המרכזית. כל תנועה "לווה" מקום חניה אמיתי של city/street/parked.js (parkedHold): האוטובוס שעמד שם יוצא,
// נוסע אל הכביש ונמסר לתנועה הרגילה (traffic.spawnAi); אחר כך רכב אחר מגיע מהכביש וחונה באותו מקום, והוא חוזר להיות תפאורה.
// הנסיעה: מודל אופניים (הגלגל האחורי על המסלול, זווית היגוי מוגבלת) דרך vehicles.carry — גם ברוורס. עוצרים למי שעומד בדרך.
// השחקן עלה לרכב באמצע — הוא שלו, והמקום נשאר ריק עד שמתרחקים.
import { createStanders } from '../peds/standers.js';
import { makeLook } from '../peds/sim.js';
import { buildBarriers } from '../city/airport/landside/barrier.js';
import { createWash } from './wash.js';
import { BUSES, GATE_ARMS, GATE_GUESTS, STATION, TRUCKS, bayU, stW } from '../../shared/depots.js';

const TAU = Math.PI * 2, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), cl = (v, a, b) => (v < a ? a : v > b ? b : v), D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const g = (u, v) => stW(u, v), GZ = BUSES.gate.z, TX = TRUCKS.gate.x;
// [x, z] — נקודות למרכז הסרן האחורי. קטע: { d: 1 קדימה / ‎-1 אחורה, p: נקודות }
const SITES = {
  [BUSES.id]: {
    pick: (s) => s.h > 3 && Math.abs(s.z - 1076.5) < 3.2 && s.L > 5 && s.x > 2042, every: [16, 34],
    out: (s) => [{ d: 1, p: [[s.x, s.z], [s.x, 1086], [s.x - 5, 1091.4], [s.x - 12, 1092.4], [2006, 1092.4], [1990, 1092.4], [1983.5, 1091], [1980, 1085], [1979.4, 1074], [1979.2, 1060]] }],
    // נכנסים, עוקפים את המקום, פונים באלכסון ונכנסים ברוורס — החזית אל המעבר
    in: (s) => { const x = s.x, e = [[x + 5.6, 1095.4], [x + 8, 1097.8]]; return [{ d: 1, p: [[1979.9, 1140], [1979.6, 1118], [1980.4, 1106], [1984.5, 1100], [1992, 1098.6], [2008, 1098.2], [2016, 1096.4], [x - 11, 1092.2], [x - 4, 1090.9], [x + 1, 1092], ...e] }, { d: -1, p: [e[1], e[0], [x + 2.1, 1091.6], [x + 0.35, 1088], [x, 1084], [x, s.z], [x, s.z - 14]] }]; },
  },
  [TRUCKS.id]: {
    pick: (s) => s.z > 2438 && s.x > 1056 && s.x < 1090, every: [22, 46],
    out: (s) => { const f = [Math.SQRT1_2, Math.SQRT1_2], q = (k) => [s.x + f[0] * k, s.z + f[1] * k]; return [{ d: 1, p: [[s.x, s.z], q(6), q(12), [s.x + 13, s.z + 17], [s.x + 11, s.z + 22], [s.x + 4, 2465.6], [1060, 2465.4], [1047, 2467], [1041.6, 2473], [1040.9, 2482], [1040.9, 2494], [1038, 2500.8], [1031, 2503.6], [1018, 2505.4], [1004, 2508]] }]; },
    in: (s) => { const f = [Math.SQRT1_2, Math.SQRT1_2], q = (k) => [s.x + f[0] * k, s.z + f[1] * k], e = q(11), w = q(17); return [{ d: 1, p: [[1100, 2488.2], [1082, 2495.2], [1064, 2500], [1055, 2501.4], [1049.4, 2499], [1047.2, 2493], [1047.2, 2476], [1047.8, 2464], [1050.5, 2457], [1056, 2452.6], [e[0] - 7, e[1] - 1.6], e, w] }, { d: -1, p: [w, e, q(0), q(-14)] }]; },
  },
  [STATION.id]: {
    pick: (s) => { const u = (s.x - STATION.O[0]) * STATION.U[0] + (s.z - STATION.O[1]) * STATION.U[1]; return u < bayU(5) + 1; }, every: [18, 36],
    out: (s) => { const u = (s.x - STATION.O[0]) * STATION.U[0] + (s.z - STATION.O[1]) * STATION.U[1]; return [{ d: -1, p: [g(u, 15.7), g(u, 27), g(u + 0.8, 31.5), g(u + 4, 36), g(u + 9.5, 38.6), g(u + 13, 39.2)] }, { d: 1, p: [g(u + 7, 37.4), g(u, 34), g(u - 6, 32.6), g(Math.min(2, u - 12), 32.4), g(-2.5, 31.4), g(-6, 27), g(-6.4, 18), g(-6.4, 0)] }]; },
    in: (s) => { const u = (s.x - STATION.O[0]) * STATION.U[0] + (s.z - STATION.O[1]) * STATION.U[1]; return [{ d: 1, p: [g(-6.6, 76), g(-6.5, 54), g(-6, 47.5), g(-3, 42.4), g(3, 40), ...(u > 14 ? [g(u - 9, 39.4)] : []), g(Math.max(4, u - 4), 37.4), g(u - 0.4, 32), g(u, 27), g(u, 15.7), g(u, 0)] }]; },
  },
};
// מסלול חלק: Catmull-Rom במרווחים של ~0.8 מ'
function smooth(P) {
  const o = []; for (let i = 0; i + 1 < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], L = D(b, c), n = Math.max(1, Math.round(L / 0.8)), da = Math.max(0.1, D(a, b)), dc = Math.max(0.1, D(c, d)), m = [0, 1].map((k) => (i ? ((c[k] - a[k]) / (da + L)) * L : c[k] - b[k])), w = [0, 1].map((k) => (i + 2 < P.length ? ((d[k] - b[k]) / (L + dc)) * L : c[k] - b[k])); for (let j = 0; j < n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t; o.push([0, 1].map((k) => (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m[k] + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * w[k])); } }
  o.push(P[P.length - 1]); return o;
}

// בלי פרסומת על הדופן (city/brands/wraps.js): מה שנראה בחניה הוא מה שנוסע
const FOLK_R = 180, [SX, SZ] = stW(20, 24), RUN_AT = { [STATION.id]: [SX, SZ, 120], [TRUCKS.id]: [1040, 2436, 150], [BUSES.id]: [2060, 1080, 140] }; // רכבים יוצאים ונכנסים רק כשהשחקן קרוב (הכיכר שממערב לרציפים — בחוץ); הנוסעים נראים עד 150 מ' (peds/standers.js)
const plain = (V, vid) => { const o = vid && V.object3d ? V.object3d(vid) : null; if (o) o.userData.noWrap = true; return vid; };

/** הרכבים שבעולם, לתוך מערך קבוע (בלי הקצאה לכל רכב בכל צעד) */
const cars = (V, buf) => { if (V.listInto) return V.listInto(buf); const L = V.list() || []; buf.length = 0; buf.push(...L); return buf; };
/** המחסומים: נפתחים כשרכב נע (או השחקן, גם ברגל) מתקרב לצד שלהם, ונסגרים כשהוא התרחק */
function createGates(ctx, call) {
  let mat = null; const L = GATE_ARMS.map((q) => { const B = buildBarriers(q.arms.map((a) => ({ ...a, y: call('world', 'heightAt', a.x, a.z) + 1.18 })), { len: q.len, mat }); mat = B.mat; B.group.name = 'depot-barriers'; B.group.visible = false; call('render', 'add', B.group); return { q, B, want: q.arms.map(() => false), move: true }; }), buf = []; let t = 0;
  // הזרוע פונה לנתיב שלה: פתוחה למי שנמצא בנתיב הזה עד 7 מ' ממנה, ומרחוק יותר (לפי המהירות) רק למי שנוסע אליה — לא למי שעובר ברחוב מול השער
  const hit = (a, x, z, sp, h) => { const s = Math.sin(a.yaw), c = Math.cos(a.yaw), dx = x - a.x, dz = z - a.z, v = dx * s + dz * c, w = dx * c - dz * s, u = Math.abs(w); if (v < -1.2 || v > 7.5) return false; if (u < 7) return true; if (h == null || u > 11 + Math.min(12, Math.abs(sp) * 0.9)) return false; const go = (Math.sin(h) * c + Math.cos(h) * s) * Math.sign(sp); return go * Math.sign(w) < -0.6; };
  return {
    mat, state: () => L.map((g) => ({ id: g.q.id, open: g.B.state() })),
    update(dt) {
      if ((t -= dt) <= 0) { t = 0.15; const p = call('player', 'position'), inV = !!call('player', 'vehicle'); let list = null; for (const g of L) { const d = p ? Math.hypot(p.x - g.q.x, p.z - g.q.z) : 1e9; const far = g.q.far || 230; g.B.group.visible = d < far - 20; if (d > far) { g.want.fill(false); continue; } list = list || cars(ctx.api('vehicles'), buf); g.q.arms.forEach((a, i) => { let on = !inV && hit(a, p.x, p.z, 0); for (let k = 0; k < list.length && !on; k++) { const v = list[k]; on = (Math.abs(v.speed) > 0.4 || v.driver === 'player') && hit(a, v.x, v.z, v.speed, v.heading); } for (const f of GATE_GUESTS) { if (on) break; for (const v of f()) if (hit(a, v.x, v.z, v.speed, v.heading)) { on = true; break; } } g.want[i] = on; }); } }
      for (const g of L) { const w = g.want.includes(true); if (g.move || w) g.move = g.B.update(dt, 0, 0, g.want) || w; } // סגור ואין מי שמגיע — לא נוגעים
    },
    dispose() { for (const g of L) { call('render', 'remove', g.B.group); for (const m of g.B.group.children) { m.geometry.dispose(); m.dispose(); } } if (mat) mat.dispose(); },
  };
}

export function createLive(ctx) {
  const V = () => ctx.api('vehicles'), C = () => ctx.api('city'), call = (id, fn, ...a) => { const A = ctx.api(id); return A && typeof A[fn] === 'function' ? A[fn](...a) : undefined; };
  const rng = ctx.rng ? ctx.rng('depots') : { next: Math.random }, rnd = (a, b) => a + (b - a) * rng.next(), runs = [], far = [] /* הרכבים שבתנועה, לשכבה הרחוקה של traffic/farcars.js */, empty = {}; const buf = []; let folkN = 0, seenT = 0, next = 6, folk = null, time = 0, last = null, off = false;
  const slotsOf = (id) => { const S = SITES[id], L = C().parkedSlots ? C().parkedSlots() : []; return L.filter((s) => s.place === id && S.pick(s)); }, held = (s) => Object.values(empty).some((l) => l.includes(s)) || runs.some((r) => r.slot === s);

  function begin(id, slot, dir) {
    const S = SITES[id], legs = S[dir](slot).map((l) => ({ d: l.d, p: smooth(l.p) })), sp = V().spec(slot.type) || {}, wb = sp.wb || (sp.d && sp.d.wb) || slot.L * 1.05, h0 = dir === 'out' ? slot.h : Math.atan2(legs[0].p[2][0] - legs[0].p[0][0], -(legs[0].p[2][1] - legs[0].p[0][1]));
    const x = legs[0].p[0][0], z = legs[0].p[0][1]; if (V().list().some((v) => Math.hypot(v.x - x, v.z - z) < slot.L + 5 && v.id !== slot.vid) && dir === 'in') return false;
    if (dir === 'out') { if (slot.vid || !slot.on || !C().parkedHold(slot, true)) return false; }
    const vid = V().spawn(slot.type, { x, z, heading: h0 }, { driver: 'none', color: slot.hex, plate: slot.plate }); plain(V(), vid); if (!vid) { if (dir === 'out') C().parkedHold(slot, false); return false; }
    if (V().setLocked) V().setLocked(vid, true, 'האוטובוס בנסיעה'); if (dir === 'in') empty[id].splice(empty[id].indexOf(slot), 1);
    runs.push({ id, slot, dir, vid, legs, k: 0, i: 0, x, z, h: h0, v: 0, wb, t: 0, wait: dir === 'out' ? 1.4 : 0, stuck: 0, half: slot.L }); const hw = sp.w || 2.5; far.push({ vid, type: slot.type, len: sp.len || slot.L * 2, wid: hw, hgt: sp.h || 3, kind: sp.kind === 'bus' ? 'bus' : 'truck', wb, color: slot.hex, far: false, partMask: 0 }); return true;
  }
  const inDir = (r) => r.legs[r.k].d;
  // מי שעומד בדרך: רכבים והשחקן, בתיבה שלפני הרכב (או מאחוריו ברוורס)
  function blocked(r, list, pos) {
    const d = inDir(r), s = Math.sin(r.h) * d, c = -Math.cos(r.h) * d, far = r.half + 3.5 + r.v * 1.1, hit = (x, z, R) => { const dx = x - r.x, dz = z - r.z, a = dx * s + dz * c, b = Math.abs(dx * c - dz * s); return a > 0 && a < far + R && b < 1.5 + R; };
    if (pos && hit(pos.x, pos.z, 0.6)) return true; for (const v of list) if (v.id !== r.vid && Math.abs(v.x - r.x) < 26 && Math.abs(v.z - r.z) < 26 && !(v.driver === 'none' && Math.abs(v.speed) < 0.1 && Math.hypot(v.x - r.slot.x, v.z - r.slot.z) < 2) && hit(v.x, v.z, 0.9)) return true; return false;
  }
  function end(r, how) {
    const i = runs.indexOf(r); if (i >= 0) runs.splice(i, 1); const f = far.findIndex((q) => q.vid === r.vid); if (f >= 0) far.splice(f, 1); const E = empty[r.id] || (empty[r.id] = []);
    if (how === 'taken') { E.push(r.slot); return; } // השחקן לקח
    if (how === 'road') { const v = V().get(r.vid); V().despawn(r.vid); if (v) plain(V(), call('traffic', 'spawnAi', r.slot.type, { x: v.x, z: v.z, heading: v.heading }, { color: r.slot.hex, behavior: 'cruise', owner: 'traffic' })); E.push(r.slot); return; }
    V().despawn(r.vid); if (how === 'parked') C().parkedHold(r.slot, false, true); else if (r.dir === 'out') C().parkedHold(r.slot, false); else E.push(r.slot);
  }
  function step(r, dt, list, pos) {
    const g0 = V().get(r.vid); if (!g0) return end(r, 'gone'); if (g0.driver === 'player') { V().carry(r.vid, null); if (V().setLocked) V().setLocked(r.vid, false); return end(r, 'taken'); }
    r.t += dt; if (r.wait > 0) { r.wait -= dt; V().carry(r.vid, { x: r.x, z: r.z, heading: r.h, speed: 0 }, dt); return; }
    const L = r.legs[r.k], P = L.p, d = L.d, rear = (r.wb / 2) * 0.92; // הסרן האחורי מאחורי המרכז
    let ax = r.x - Math.sin(r.h) * rear, az = r.z + Math.cos(r.h) * rear;
    let bd = 1e9; for (let i = r.i; i < Math.min(P.length, r.i + 14); i++) { const q = Math.hypot(P[i][0] - ax, P[i][1] - az); if (q < bd) { bd = q; r.i = i; } }
    const stall = r.dir === 'in' && r.k === r.legs.length - 1 && r.i > P.length - 30, /* רק בקטע הישר האחרון (הנקודות ממשיכות ~15 מ' אחרי המקום) */ target = stall ? [r.slot.x, r.slot.z] : null, left = stall ? (target[0] - r.x) * Math.sin(r.h) * d - (target[1] - r.z) * Math.cos(r.h) * d : 1e9, atEnd = r.i >= P.length - 2;
    if (stall && left < 0.05) { const e = Math.abs(wrap(r.h - r.slot.h)); r.h += wrap(r.slot.h - r.h) * Math.min(1, dt * 3); r.x += (r.slot.x - r.x) * Math.min(1, dt * 3); r.z += (r.slot.z - r.z) * Math.min(1, dt * 3); V().carry(r.vid, { x: r.x, z: r.z, heading: r.h, speed: 0 }, dt); if (Math.hypot(r.x - r.slot.x, r.z - r.slot.z) < 0.06 && e < 0.03) return end(r, 'parked'); return; }
    if (!stall && atEnd) { if (r.k + 1 < r.legs.length) { r.k++; r.i = 0; r.v = 0; r.wait = 0.9; return; } return end(r, 'road'); }
    // נקודת מטרה לפני הסרן, והיגוי מוגבל
    let look = 3.4 + r.v * 0.7, j = r.i; while (j + 1 < P.length && look > 0) { look -= D(P[j], P[j + 1]); j++; }
    const dx = P[j][0] - ax, dz = P[j][1] - az, ld = Math.max(0.6, Math.hypot(dx, dz)), al = wrap(Math.atan2(dx, -dz) - r.h - (d < 0 ? Math.PI : 0)), kap = cl((2 * Math.sin(al)) / ld, -0.93 / r.wb, 0.93 / r.wb), st = Math.atan(kap * r.wb);
    const stop = blocked(r, list, pos); r.stuck = stop ? r.stuck + dt : 0; const want = stop ? 0 : Math.min(d < 0 ? 1.9 : 6.4 - 4.4 * Math.min(1, Math.abs(st) / 0.55), stall ? 0.45 + Math.max(0, left) * 0.55 : 9);
    r.v += cl(want - r.v, -3.4 * dt, 1.3 * dt); const m = r.v * d * dt; r.h = wrap(r.h + Math.abs(m) * kap); ax += Math.sin(r.h) * m; az -= Math.cos(r.h) * m; r.x = ax + Math.sin(r.h) * rear; r.z = az - Math.cos(r.h) * rear;
    V().carry(r.vid, { x: r.x, z: r.z, heading: (r.h + TAU) % TAU, speed: r.v * d }, dt); if (r.stuck > 40 || r.t > 150) { const q = call('player', 'position'); if (r.t > 600 || !q || Math.hypot(q.x - r.x, q.z - r.z) > 90) end(r, 'gone'); } // חסמו לו את הדרך: מחכה, ולא נעלם לעיני השחקן
  }
  function send(id, dir, pos = null) {
    if (runs.some((r) => r.id === id)) return false; // אחד בכל פעם בכל מקום: שניים בתמרון חוסמים זה את זה לתמיד
    const E = empty[id] || (empty[id] = []), L = dir === 'in' ? E.filter((s) => !s.vid) : slotsOf(id).filter((s) => s.on && !s.vid && !held(s) && (!pos || Math.hypot(s.x - pos.x, s.z - pos.z) > 9)); if (!L.length) return false; return begin(id, L[Math.floor(rng.next() * L.length)], dir);
  }
  function clear() { for (const r of runs.slice()) { V().despawn(r.vid); C().parkedHold(r.slot, false); } runs.length = far.length = 0; for (const k of Object.keys(empty)) { for (const s of empty[k]) C().parkedHold(s, false); empty[k] = []; } }

  // ---------- הנוסעים ברציפים: גברים, בחורים וילדים ----------
  function people() {
    const L = [], seat = [0, 2, 4, 6], add = (u, v, yaw, o = {}) => { const [x, z] = stW(u, v); L.push({ x, z, y: call('world', 'raycastGround', x, z) ?? call('world', 'heightAt', x, z) + 0.1, yaw, L: makeLook(9100 + L.length * 7, false), ...o }); };
    for (const i of seat) for (const e of [-0.55, 0.45]) if (rng.next() < 0.7) { add(bayU(i) + STATION.pitch / 2 + e, 3.4, 0.06, { sit: true }); L[L.length - 1].y += 0.08; }
    for (let i = 0; i < STATION.bays; i++) { const n = 1 + Math.floor(rng.next() * 2.4); for (let k = 0; k < n; k++) add(bayU(i) - 1.1 + k * 0.85 + rng.next() * 0.3, 6.9 + rng.next() * 0.9, (k % 2 ? 0.5 : -0.4) + rng.next() * 0.5); }
    add(13.4, 5.9, Math.PI + 0.2); add(12.4, 6.1, Math.PI - 0.3); add(32.6, 5.9, Math.PI); // מסתכלים בלוח
    folk = createStanders(L, 'depot-people'); folk.n = L.length; call('render', 'add', folk.group);
  }
  const gates = createGates(ctx, call), wash = createWash(ctx, gates.mat);
  return {
    gates: () => gates.state(), washing: () => wash.state(), drawn: () => far,
    runs: () => runs.map((r) => ({ site: r.id, dir: r.dir, vid: r.vid, x: r.x, z: r.z, h: r.h, v: r.v, k: r.k, i: r.i, n: r.legs[r.k].p.length, stuck: r.stuck, sx: r.slot.x, sz: r.slot.z })), send, people: () => (folk ? folk.n : 0), clear,
    update(dt, site) {
      time += dt; gates.update(dt); wash.update(dt); if (site !== last) { if (last && !site && !runs.length) clear(); last = site; next = Math.min(next, 5); }
      if (runs.length) { if (--seenT <= 0) { seenT = 5; cars(V(), buf); } /* מי בדרך: פעם ב-5 צעדים */ const list = buf, p = call('player', 'position'), foot = p && !call('player', 'vehicle') ? p : null; for (const r of runs.slice()) { if (p && (r.x - p.x) ** 2 + (r.z - p.z) ** 2 > 19600) { r.lag = (r.lag || 0) + dt; if (r.lag < dt * 1.5) continue; const d = r.lag; r.lag = 0; step(r, d, list, foot); } else { r.lag = 0; step(r, dt, list, foot); } } } // מעל 140 מ' — כל צעד שני
      if (!site || off) return; if (site === STATION.id && !folk) people();
      if ((next -= dt) <= 0) { const p = call('player', 'position'); const A = RUN_AT[site]; if (!A) { next = 1; return; } /* שער בלבד (אזור התובלה) */ if (p && Math.hypot(p.x - A[0], p.z - A[1]) > A[2]) { next = 1; return; } const S = SITES[site], mine = runs.filter((r) => r.id === site), E = empty[site] || (empty[site] = []); next = rnd(...S.every); seenT = 0; if (mine.length) { next = 6; return; }
        const dir = E.length && (E.length > 1 || rng.next() < 0.6) ? 'in' : 'out', f = SITES[site].in({ x: 0, z: 0, h: 0, L: 6 })[0].p[0]; if (dir === 'in' && p && Math.hypot(p.x - f[0], p.z - f[1]) < 45) { next = 8; return; } send(site, dir, p); }
    },
    frame() { wash.frame(); if (!folk) return; const cam = call('render', 'camera'), d = cam ? Math.hypot(cam.position.x - SX, cam.position.z - SZ) : 1e9, near = last === STATION.id && d < FOLK_R && cam.layers.isEnabled(0), was = folk.group.visible; folk.group.visible = near; if (near && (d < 70 || !was || ++folkN % 4 === 0)) folk.frame( /* רחוק: פעם ב-4 פריימים */call('render', 'isNight') ? 1 : 0, time % 1000, cam.position); },
    dispose() { clear(); gates.dispose(); wash.dispose(); if (folk) { call('render', 'remove', folk.group); folk.dispose(); } },
  };
}
