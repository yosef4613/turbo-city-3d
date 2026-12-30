// אנשי הרחוב (r8-life): שחקנים שזזים לפי תסריט — עומדים, הולכים בין נקודות, יושבים, כורעים, נושאים, רוכבים. הציור: אותן רשתות של
// הולכי הרגל (peds.setWalkers) — בלי קריאת ציור נוספת ובלי חומר. כולם גברים, בחורים וילדים, מאותו מחולל מראה (makeLook).
import { makeLook } from '../peds/sim.js';
import { F, POSE } from '../peds/mesh.js';

export { F, POSE };
const TAU = Math.PI * 2;
export const HELD = F.BAG | F.PACK | F.CART | F.UMB | F.PHONE | F.CANE | F.BOOK | F.SHOPBAG;
const TOPS = F.JACKET | F.COAT | F.SWEATER | F.VEST | F.TUCK, HEADS = F.HAT | F.CAP | F.KIPPAH | F.BEANIE | F.FLATCAP;
const lin = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => (v / 255) ** 2 * 0.9 + (v / 255) * 0.1); };

// לבוש לפי תפקיד: [סוג הבגד, צבע הבגד, צבע החולצה, מכנסיים, כיסוי ראש, צבע הכיסוי, סגנון]
const ROLE = {
  medic: [F.VEST, '#e2571e', '#f2f2ee', '#1f2733', F.KIPPAH, '#15161a', 2],
  fireman: [F.SWEATER, '#2a2c33', '#2a2c33', '#24262c', F.CAP, '#b3261e', 3],
  keeper: [F.VEST, '#2f6b52', '#f1f0ea', '#23262e', F.KIPPAH, '#15161a', 0],
  baker: [F.VEST, '#efece2', '#f4f2ec', '#3b3f46', F.CAP, '#f4f2ec', 0],
  waiter: [F.VEST, '#1d1f24', '#f6f5f0', '#1c1d22', F.KIPPAH, '#101114', 0],
  courier: [F.SWEATER, '#1f7fb8', '#e9edf2', '#2c3340', F.CAP, '#f0a51e', 3],
  driver: [F.VEST, '#35506e', '#c9d9e8', '#3a3f48', F.CAP, '#35506e', 0],
};

/** מראה לשחקן: seed קבוע = אותו אדם. o: kind ('man'|'teen'|'kid'|'old'), role, flags (חפצים), h */
export function actorLook(seed, o = {}) {
  const L = makeLook(seed, false, o.kind || 'man'), at = L.at, R = ROLE[o.role];
  L.flags &= ~HELD;
  if (R) {
    L.flags = (L.flags & ~(TOPS | HEADS)) | R[0] | R[4]; L.style = R[6];
    at.iCoat = [...lin(R[1]), R[6]]; at.iShirt = [...lin(R[2]), 0]; at.iPants = [...lin(R[3]), at.iPants[3]];
    L.acc = lin(R[5]); at.iAcc = [...L.acc, 0];
  }
  if (o.flags) L.flags |= o.flags;
  if (o.plain) L.flags &= ~(F.COAT);
  at.iAcc[3] = L.flags;
  return L;
}

export function createCast(ctx, key) {
  const list = [];
  const peds = () => ctx.api('peds');
  const ground = (x, z) => { const y = ctx.api('world').heightAt(x, z) || 0, C = ctx.api('city'); return y + ((C && C.standLift && C.standLift(x, z)) || 0); };
  let dirty = false, seedN = 1;
  const car = { on: false, x: 0, z: 0, fx: 0, fz: 0, v: 0, L: 2.4, W: 1 }; // רכב השחקן בתנועה (setCar): אף אחד לא נדרס — קופצים הצידה

  function add(o) {
    const look = o.look || actorLook(o.seed || (seedN = (seedN * 48271) % 2147483647), o);
    const a = { on: true, x: o.x, y: 0, z: o.z, yaw: o.yaw || 0, look, ph: (o.x * 7.7 + o.z * 3.1) % TAU, amp: 0, headYaw: 0, pose: o.pose || 0, pitch: 0, hop: 0, st: 0, seat: null, _d: 0,
      path: null, v: o.v || 1.35, face: null, lift: o.lift || 0, seatY: null, gy: 0, gt: 0, then: null, spin: 0, watch: null, pushed: 0 };
    if (o.y != null) { a.y = o.y; a.gt = 1e9; } else a.y = a.gy = ground(a.x, a.z);
    if (o.seatY != null) { a.seatY = o.seatY; a.y = o.seatY - look.hip * (look.h / 1.75); a.gt = 1e9; }
    if (o.ground === false) a.gt = 1e9;
    list.push(a); dirty = true;
    return a;
  }
  function remove(a) { const i = list.indexOf(a); if (i >= 0) { list.splice(i, 1); a.on = false; dirty = true; } }
  function clear() { for (const a of list) a.on = false; if (list.length) dirty = true; list.length = 0; }
  /** הולך לאורך הנקודות [[x, z]…]; v — מהירות; then — נקרא כשהגיע */
  function walk(a, pts, v, then) { a.path = pts.slice(); if (v) a.v = v; a.then = then || null; a.face = null; }
  const stop = (a) => { a.path = null; a.then = null; };
  function turnTo(a, want, k) { let d = want - a.yaw; d -= TAU * Math.round(d / TAU); a.yaw += d * Math.min(1, k); return Math.abs(d); }

  function step(dt) {
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (car.on && a.on && !a.pitch) {
        const dx = a.x - car.x, dz = a.z - car.z, al = dx * car.fx + dz * car.fz, la = -dx * car.fz + dz * car.fx, hw = car.W + 0.55;
        if (al > -car.L - 0.3 && al < car.L + 1.2 + car.v * 0.55 && Math.abs(la) < hw) { // קופץ הצידה, מחוץ למסלול
          const sd = la >= 0 ? 1 : -1, m = Math.min(hw - Math.abs(la), 7.5 * dt); a.x -= car.fz * sd * m; a.z += car.fx * sd * m;
          if (a.seatY != null) { a.seatY = null; a.pose = 0; } a.pushed = 1.6; a.gt = 0; if (a.pose !== POSE.BIKE) a.pose = POSE.UP; a.yaw = Math.atan2(-dx, -dz); a.y = ground(a.x, a.z); a.path = null; continue;
        }
      }
      if (a.pushed) { a.pushed -= dt; if (a.pushed <= 0) { a.pushed = 0; if (a.pose === POSE.UP) a.pose = 0; } continue; }
      if (a.path) {
        const t = a.path[0], dx = t[0] - a.x, dz = t[1] - a.z, d = Math.sqrt(dx * dx + dz * dz), st = a.v * dt;
        if (d <= st + 0.02) {
          a.x = t[0]; a.z = t[1]; a.path.shift();
          if (!a.path.length) { a.path = null; const f = a.then; a.then = null; if (f) f(a); }
        } else { a.x += (dx / d) * st; a.z += (dz / d) * st; turnTo(a, Math.atan2(dx, dz), dt * 7); }
        a.amp = Math.min(1, a.amp + dt * 4, a.v / 1.25);
        a.gt -= dt; if (a.gt <= 0) { a.gt = 0.18; a.gy = ground(a.x, a.z); }
        if (a.gt < 100) a.y += Math.max(-dt * 1.2, Math.min(dt * 1.2, a.gy - a.y));
      } else {
        if (a.pose !== POSE.PUSH && a.pose !== POSE.BIKE) a.amp = Math.max(0, a.amp - dt * 3.4);
        if (a.face != null) turnTo(a, a.face, dt * 5);
        if (a.watch) { let d = Math.atan2(a.watch.x - a.x, a.watch.z - a.z) - a.yaw; d -= TAU * Math.round(d / TAU); const w = Math.abs(d) < 1.5 ? Math.max(-1, Math.min(1, d)) : 0; a.headYaw += (w - a.headYaw) * Math.min(1, dt * 5); }
      }
      const v = a.pose === POSE.BIKE ? (a.path ? a.v * 0.42 : 0) : a.path ? a.v : a.amp > 0.05 ? 1.2 : 0;
      if (v > 0) a.ph = (a.ph + (dt * v) / (1.45 * (a.look.h / 1.75)) * TAU) % (TAU * 1000);
    }
    if (dirty) { dirty = false; try { peds().setWalkers(list, key); } catch { /* אין הולכי רגל */ } }
  }
  /** הרכב שהשחקן נוהג בו (או null). v — מ"ש; רק כשהוא זז */
  function setCar(o) { car.on = !!o && Math.abs(o.speed) > 1.4; if (!car.on) return; const s = Math.sign(o.speed); car.x = o.x; car.z = o.z; car.fx = Math.sin(o.heading) * s; car.fz = -Math.cos(o.heading) * s; car.v = Math.abs(o.speed); car.L = o.L || 2.5; car.W = o.W || 1; }
  const face = (a, p) => { a.face = Math.atan2(p.x - a.x, p.z - a.z); };
  /** יושב: seatY — גובה המושב (נמוך = על הקרקע) */
  function sit(a, y, talk) { a.seatY = y; a.pose = talk ? POSE.SITTALK : POSE.SIT; a.y = y - a.look.hip * (a.look.h / 1.75); a.gt = 1e9; }
  function stand(a) { a.pose = 0; a.seatY = null; a.gt = 0; a.y = a.gy = ground(a.x, a.z); a.pitch = 0; }
  /** שוכב על הגב: y — גובה המשטח; יוסף כמו yaw לכיוון הרגליים */
  function lie(a, y) { a.path = null; a.pose = 0; a.pitch = -Math.PI / 2; a.gt = 1e9; a.y = y + 0.13; }
  return { list, add, remove, clear, walk, stop, face, sit, stand, lie, step, setCar, ground, turnTo, flush: () => { dirty = true; }, dispose() { list.length = 0; try { peds().setWalkers([], key); } catch { /* */ } } };
}
