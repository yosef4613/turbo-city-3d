// אירועי הרחוב עצמם (r8-life). כל אירוע: התחלה שרואים → פעולה של השחקן שרואים → סוף ותודה. מי שלא עוצר — alone(): עובר אורח עוזר.
// K — הכלים מ-events.js; S — המקום: S.at(u, v) — u לאורך המדרכה, v החוצה אל הבניינים; S.run — מקומות חניה שמורים (לפי u).
// כל הדמויות גברים, בחורים וילדים. הרכבים עוצרים רק במקומות חניה.
import { stretcherMesh, blanketMesh, walletMesh, conesMesh, hoodMesh, cableMesh, binMesh, flamesMesh, smokeMesh, sprayMesh, crateMesh, cratesMesh, bagMesh, CRATE, BED } from './things.js';
import { putHand, aimHand, fingers, KL, KR } from '../player/animator.js';

const hyp = Math.hypot, PI = Math.PI, ease = (t) => t * t * (3 - 2 * t);
const fwd = (h) => [Math.sin(h), -Math.cos(h)];
/** נקודה ביחס לרכב: a — קדימה, r — ימינה (אל המדרכה) */
const rel = (q, a, r) => { const [fx, fz] = fwd(q.h); return { x: q.x + fx * a - fz * r, z: q.z + fz * a + fx * r }; };
const mid = (a, b) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, h: a.h });
const p2 = (q) => [q.x, q.z];
const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const front = (S) => (S.side > 0 ? S.run.slice() : S.run.slice().reverse()); // לפי כיוון הנסיעה: [האחורי … הקדמי]

function* alone(K, who, text) { // עובר אורח עוזר, והכול נגמר בלי השחקן
  const S = K.S, a = K.actor({ ...S.at(-11, 0.1), kind: 'man', yaw: S.yawAlong });
  yield K.walk(a, [p2(S.at(-1.6, 0.35))], 1.7); if (who) { K.cast.face(a, who); a.pose = K.POSE.TALK; K.cast.face(who, a); }
  yield K.wait(6); if (text) K.toast(text, 'person', 'info', 4200);
}

// ---------- 1. אדם נפל: מזעיקים אמבולנס (במשחק הישן: 074x3_events — חובשים, אלונקה, מיון) ----------
function* fall(K) {
  const { S, cast, POSE } = K, B = front(S), rear = B[0], bay = B[1];
  if (!K.hold(B)) return;
  const man = K.actor({ ...S.at(-7, 0.05), kind: 'old', yaw: S.yawAlong, v: 0.9 }), kid = K.actor({ ...S.at(6.5, 0.2), kind: 'teen', yaw: S.yawAlong + PI });
  cast.walk(man, [p2(S.at(40, 0.05))], 0.9);
  let t = 0;
  yield (dt) => { const p = K.pos(), q = S.at(-0.4); t += dt; const d = hyp(man.x - q.x, man.z - q.z); if (d < 0.5) cast.stop(man); return d < 0.5 && (hyp(p.x - man.x, p.z - man.z) < 46 || t > 26) ? 'ok' : null; };
  // נופל על הגב
  K.stage = 'down'; const gy = man.y; man.yaw = S.yawAlong; man.gt = 1e9; t = 0;
  yield (dt) => { t = Math.min(1, t + dt / 0.75); man.pitch = -(PI / 2) * t * t; man.y = gy + 0.13 * t; return t >= 1 ? 'ok' : null; };
  K.sfx('land', { x: man.x, y: gy, z: man.z });
  // הראש של מי ששוכב: מאחורי כפות הרגליים
  const hx = man.x - Math.sin(man.yaw) * 1.1, hz = man.z - Math.cos(man.yaw) * 1.1, by = S.at(-1.5, 0.75);
  K.center = { x: hx, z: hz }; K.block([{ x: hx, z: hz, r: 1.1 }]);
  yield K.walk(kid, [[by.x, by.z]], 2.6); cast.face(kid, { x: hx, z: hz }); kid.pose = POSE.KNEEL; K.say('fall.help');
  let w = 0;
  const r = yield K.ask({ name: 'להזעיק אמבולנס', sub: 'אדם נפל ולא מצליח לקום', at: { x: hx, z: hz }, r: 3.6, max: 55, quit: (dt) => { w += dt; kid.pose = w % 7 < 2.2 ? POSE.WAVE : POSE.KNEEL; return null; } });
  if (r === 'yes') { yield K.act('phone', 3.4, { x: hx, z: hz }); K.say('fall.call'); } else { kid.pose = POSE.CALL; yield K.wait(3); }
  kid.pose = POSE.KNEEL; K.stage = 'coming';
  const P = K.roads.toBay(S.ei, S.side, bay), amb = K.car('ambulance', { x: P[0][0], z: P[0][1], h: Math.atan2(P[1][0] - P[0][0], -(P[1][1] - P[0][1])) });
  if (!amb) return;
  K.call('vehicles', 'setSiren', amb, true);
  if (r === 'yes') K.toast('האמבולנס בדרך', 'person', 'info', 3600);
  const D = K.roads.drive(amb, P, { v: 13, v0: 9, len: 6.4 }); let arrived = false, calm = false;
  // עד שהוא מגיע אפשר להישאר ליד הפצוע ולהרגיע אותו
  yield* (function* () {
    const go = (dt) => { if (!arrived && D.step(dt)) arrived = true; return arrived; };
    if (r === 'yes') {
      const q = yield K.ask({ name: 'להרגיע אותו', sub: 'האמבולנס בדרך', at: { x: hx, z: hz }, r: 3.4, max: 60, quit: (dt) => (go(dt) ? 'here' : null) });
      if (q === 'yes') { calm = true; K.say('fall.calm'); const a = K.act('crouch', 2.8, { x: hx, z: hz }); yield (dt) => { go(dt); return a(dt); }; K.say('fall.thanks'); }
    }
    yield (dt) => (go(dt) ? 'ok' : null);
  })();
  K.call('vehicles', 'setSiren', amb, false); K.stage = 'medics';
  const q0 = { x: bay.x, z: bay.z, h: bay.h }, ro = rel(q0, -4.1, 0), bedIn = rel(q0, -3.0, 0), yb = K.ground(ro.x, ro.z);
  const m1 = K.actor({ ...rel(q0, 2.0, 1.5), role: 'medic', yaw: S.yawOut }), m2 = K.actor({ ...rel(q0, 2.6, 1.5), role: 'medic', yaw: S.yawOut, kind: 'man' });
  K.sfx('doorOpen', { x: bay.x, y: yb, z: bay.z });
  const bed = K.mesh(stretcherMesh(), ro.x, yb, ro.z, bay.h); bed.visible = false;
  // האלונקה: מיקום וכיוון; חובש מלפנים וחובש מאחור
  const b = { x: ro.x, z: ro.z, h: PI - Math.atan2(0, 1), y: yb };
  const put = () => { bed.position.set(b.x, b.y, b.z); bed.rotation.y = b.h; };
  const crew = () => { const s = Math.sin(b.h), c = Math.cos(b.h); for (const [m, o] of [[m1, 1.52], [m2, -1.52]]) { m.x = b.x + s * o; m.z = b.z + c * o; m.y = b.y; m.gt = 1e9; m.yaw = b.h; m.pose = POSE.CARRY; } };
  const roll = (pts, v, after) => { let i = 0; return (dt) => { const g = pts[i], dx = g[0] - b.x, dz = g[1] - b.z, d = hyp(dx, dz), st = v * dt; if (d <= st) { b.x = g[0]; b.z = g[1]; if (++i >= pts.length) return 'ok'; } else { b.x += (dx / d) * st; b.z += (dz / d) * st; const wa = Math.atan2(dx, dz); let e = wa - b.h; e -= 2 * PI * Math.round(e / (2 * PI)); b.h += e * Math.min(1, dt * 4); } b.y += Math.max(-dt, Math.min(dt, K.ground(b.x, b.z) - b.y)); m1.amp = m2.amp = 0.85; put(); crew(); if (after) after(); return null; }; };
  yield K.all([K.walk(m1, [p2(rel(q0, -3.4, 1.6)), p2(rel(q0, -4.6, 0.35))], 1.9), K.walk(m2, [p2(rel(q0, -3.0, 1.9)), p2(rel(q0, -5.4, 0.7))], 1.9)]);
  // אל הפצוע: לאורך המדרכה, לידו, במקביל לגוף
  const side = S.at(-1.1, -0.72), end = { x: hx - S.ox * 0.72, z: hz - S.oz * 0.72 };
  b.h = Math.atan2(rel(q0, 0, 0).x - ro.x, rel(q0, 0, 0).z - ro.z) + PI; bed.visible = true; put(); crew();
  const up = rel(rear, 0.6, 1.9);
  yield roll([p2(up), [side.x - S.tx * 3 * Math.sign((side.x - up.x) * S.tx + (side.z - up.z) * S.tz || 1), side.z - S.tz * 3 * Math.sign((side.x - up.x) * S.tx + (side.z - up.z) * S.tz || 1)], [end.x, end.z]], 1.25);
  b.h = Math.abs(Math.cos(b.h - man.yaw)) > 0.4 ? (Math.cos(b.h - man.yaw) > 0 ? man.yaw : man.yaw + PI) : man.yaw; put();
  m1.gt = m2.gt = 0; for (const m of [m1, m2]) m.pose = 0;
  yield K.all([K.walk(m1, [p2(S.at(-1.0, 0.75))], 1.4), K.walk(m2, [[end.x - S.ox * 0.0 + S.tx * 1.6, end.z + S.tz * 1.6]], 1.4), K.walk(kid, [p2(S.at(2.6, 0.7))], 1.5, 0)]);
  cast.face(kid, { x: hx, z: hz }); for (const m of [m1, m2]) { cast.face(m, { x: hx, z: hz }); m.pose = POSE.KNEEL; } K.say('fall.medic');
  yield K.wait(2.6);
  // מעלים אותו על האלונקה
  const fx0 = man.x, fz0 = man.z, y0 = man.y; const f2 = () => ({ x: b.x + Math.sin(man.yaw) * 0.9, z: b.z + Math.cos(man.yaw) * 0.9, y: b.y + BED + 0.02 }); t = 0; for (const m of [m1, m2]) m.pose = POSE.CARRY;
  yield (dt) => { t = Math.min(1, t + dt / 1.3); const e = ease(t), g = f2(); man.x = fx0 + (g.x - fx0) * e; man.z = fz0 + (g.z - fz0) * e; man.y = y0 + (g.y + 0.1 - y0) * e + Math.sin(e * PI) * 0.12; return t >= 1 ? 'ok' : null; };
  const bl = K.mesh(blanketMesh(), 0, 0, 0), manRel = Math.cos(man.yaw - b.h) > 0 ? 0 : PI;
  const load = () => { man.yaw = b.h + manRel; man.x = b.x + Math.sin(man.yaw) * 0.9; man.z = b.z + Math.cos(man.yaw) * 0.9; man.y = b.y + BED + 0.12; bl.position.set(b.x + Math.sin(man.yaw) * 0.38, b.y + BED + 0.03, b.z + Math.cos(man.yaw) * 0.38); bl.rotation.y = b.h; };
  load(); K.block([]); K.stage = 'load';
  crew(); yield roll([[end.x - S.tx * 1.5 * S.side, end.z - S.tz * 1.5 * S.side], p2(up), p2(rel(rear, 0.9, 0.3)), p2(ro)], 1.15, load);
  // נכנסת לאמבולנס
  t = 0; const bx = b.x, bz = b.z; b.h = Math.atan2(bedIn.x - ro.x, bedIn.z - ro.z);
  yield (dt) => { t = Math.min(1, t + dt / 1.4); b.x = bx + (bedIn.x - bx) * t * 1.6; b.z = bz + (bedIn.z - bz) * t * 1.6; b.y = yb + 0.18 * t; put(); load(); return t >= 1 ? 'ok' : null; };
  bed.visible = bl.visible = false; man.on = false; K.sfx('doorClose', { x: ro.x, y: yb, z: ro.z });
  m1.pose = m2.pose = 0; m1.gt = m2.gt = 0;
  if (r === 'yes') { m2.pose = POSE.WAVE; cast.face(m2, K.pos()); K.say('fall.done'); yield K.wait(1.6); m2.pose = 0; }
  yield K.all([K.walk(m1, [p2(rel(q0, -3.2, 1.7)), p2(rel(q0, 1.8, 1.45))], 2), K.walk(m2, [p2(rel(q0, -2.8, 1.9)), p2(rel(q0, 2.4, 1.6))], 2)]);
  m1.on = m2.on = false;
  if (r === 'yes') K.thanks('עזרת לאדם שנפל', calm ? 120 : 90);
  K.call('vehicles', 'setSiren', amb, true); cast.walk(kid, [p2(S.at(20, 0.2))], 1.4); K.unmark();
  const out = K.roads.drive(amb, K.roads.fromBay(S.ei, S.side, bay), { v: 14, stop: false, len: 6.4 });
  yield K.drive(out, 40);
  if (r === 'yes') K.call('ui', 'phoneMessage', 'client', 'כאן המיון. האיש שהזעקת לו אמבולנס מרגיש טוב, והוא ביקש למסור לך תודה.', { name: 'בית החולים' });
}

// ---------- 2. מישהו איבד ארנק ----------
function* wallet(K) {
  const { S, cast, POSE } = K, man = K.actor({ ...S.at(0, 0.2), kind: 'man', yaw: S.yawAlong }), dir = S.s > S.len / 2 ? -1 : 1;
  const far = Math.min(24, (dir > 0 ? S.len - S.s : S.s) - 5), w = S.spot(dir * far, S.w * 0.5 - 0.55, 0.25), y = K.ground(w.x, w.z);
  const m = K.mesh(walletMesh(), w.x, y + 0.015, w.z, 0.6);
  let t = 0, i = 0; const pace = (dt) => { if (!man.path) { t += dt; man.pose = t > 1.2 ? 0 : POSE.KNEEL; if (t > 3) { t = 0; i++; cast.walk(man, [p2(S.at(i % 2 ? 3.2 : -2.6, i % 3 ? 0.3 : -0.2))], 0.8); man.pose = 0; } } K.center = { x: man.x, z: man.z }; return null; };
  const r = yield K.ask({ name: 'לשאול מה קרה', sub: 'הוא מחפש משהו על הרצפה', at: () => man, r: 3, max: 80, quit: pace });
  if (r !== 'yes') { cast.stop(man); yield* alone(K, man, 'הארנק נמצא. עובר אורח עזר לחפש'); return; }
  cast.stop(man); cast.face(man, K.pos()); man.pose = POSE.TALK; K.say('wallet.lost'); yield K.act('talk', 1.6, man);
  man.pose = POSE.POINT; man.face = Math.atan2(w.x - man.x, w.z - man.z); yield K.wait(1.6); man.pose = 0;
  K.mark('כאן איבד את הארנק', w); K.stage = 'search';
  const f = yield K.ask({ name: 'להרים את הארנק', at: w, r: 2, max: 150, quit: () => { K.center = K.pos(); return null; } });
  if (f !== 'yes') { K.toast('הוא המשיך לחפש לבד', 'person'); return; }
  yield K.act('inspect', 1.5, w); m.userData.off(); K.carry(walletMesh(), 'carrySmall'); K.sfx('coin'); K.stage = 'back'; K.mark('להחזיר את הארנק', man); K.toast('מצאת! תחזיר לו את הארנק', 'person');
  man.pose = POSE.WAVE; const b = yield K.ask({ name: 'להחזיר את הארנק', at: () => man, r: 2.6, max: 150, quit: () => { K.center = man; cast.face(man, K.pos()); return null; } });
  if (b !== 'yes') { K.toast('הארנק נמסר למשטרה, והיא תמצא אותו', 'person'); return; }
  man.pose = 0; const a = K.act('give', 1.4, man); yield a; K.drop(); man.pose = POSE.CARRY; K.say('wallet.back'); yield K.wait(1.4);
  const c = yield K.choose('הוא מוציא שטר: "קח, מגיע לך"', [['no', 'לא צריך, שמחתי לעזור (3 נקודות)'], ['yes', 'תודה רבה · ₪80']]);
  man.pose = POSE.WAVE; K.sc.points = c === 'no' ? 3 : 1; K.thanks(c === 'no' ? 'החזרת אבדה בלי לקחת כלום' : 'החזרת ארנק לבעליו', c === 'no' ? 0 : 80); K.unmark();
  yield K.wait(2); man.pose = 0; yield K.walk(man, [p2(S.at(-dir * Math.min(16, (dir > 0 ? S.s : S.len - S.s) - 2), 0.2))], 1.4);
}

// ---------- 3. רכב שנתקע: דוחפים אותו עד שהמנוע נדלק ----------
const PUSH = (p, k, t) => { const e = ease(k), a = Math.sin(t * 5.2); p.hp += 0.42 * e; p.sp += 0.24 * e; p.hdp -= 0.34 * e; p.hz += 0.10 * e; p.hy -= (0.07 + 0.012 * a) * e; for (const [H, s] of [[KL, -1], [KR, 1]]) { putHand(p, H, e, 0.24 * s, 0.98, -0.62, 0.3 * s); aimHand(p, H, e, 0, 0.75, -0.66, 0, -0.1, -1); fingers(p, H, e, 0.12, 0.3, 0); } };
function* push(K) {
  const { S, cast, POSE } = K, B = front(S); if (!K.hold(B)) return;
  const type = K.rnd() < 0.5 ? 'hatch' : 'sedan', len = type === 'hatch' ? 4 : 4.8, a = B[0], z = B[2], c = { x: a.x, z: a.z, h: a.h }, car = K.car(type, a, 0x2f7d86); if (!car) return;
  K.call('vehicles', 'setLights', car, true); K.center = c;
  const man = K.actor({ ...rel(c, -0.4, 1.35), kind: 'man', yaw: S.yawOut }); man.pose = POSE.WAVE; let t = 0;
  const back = () => rel(c, -len / 2 - 0.75, 0);
  const r = yield K.ask({ name: 'לעזור לדחוף', sub: 'המצבר נגמר לו', at: back, r: 2.8, max: 90, quit: (dt) => { t += dt; man.pose = t % 8 < 3 ? POSE.WAVE : 0; cast.face(man, K.pos()); if (K.stage !== 'said') { const p = K.pos(); if (hyp(p.x - c.x, p.z - c.z) < 11) { K.stage = 'said'; K.say('push.ask'); } } return null; } });
  const go = r === 'yes'; let helper = null;
  if (!go) { helper = K.actor({ ...S.at(-10, 0), kind: 'teen' }); yield K.walk(helper, [p2(rel(c, -len / 2 - 1.6, 1.7)), p2(back())], 1.9); }
  // הנהג נכנס, דוחפים
  man.pose = 0; const door = rel(c, 0.2, 1.2); yield K.walk(man, [[door.x, door.z]], 1.6); man.on = false; K.sfx('doorClose', { x: c.x, y: man.y, z: c.z });
  if (go) { K.call('player', 'setControlEnabled', false); K.locked = true; K.call('player', 'guide', { ...back(), heading: c.h }); yield K.wait(1.5); K.call('player', 'setAction', 'custom', { pose: PUSH }); K.say('push.go'); }
  K.stage = 'pushing'; let v = 0; const [fx, fz] = fwd(a.h), L = hyp(z.x - a.x, z.z - a.z), V = K.api('vehicles'); let s = 0;
  yield (dt) => {
    v = Math.min(1.75, v + dt * 0.42); s += v * dt; const e = Math.min(1, s / L); c.x = a.x + (z.x - a.x) * e; c.z = a.z + (z.z - a.z) * e; V.ride(car, { x: c.x, z: c.z, heading: a.h, speed: v }, dt); const q = back();
    if (go) { const p = K.pos(), lag = (q.x - p.x) * fx + (q.z - p.z) * fz; if (lag > 0.9) K.call('player', 'walkTo', q.x, q.z, true); else K.call('player', 'walkTo', q.x + fx * 0.5, q.z + fz * 0.5); K.call('player', 'gaze', c.x + fx * 6, K.ground(c.x, c.z) + 1.3, c.z + fz * 6); }
    else { helper.x = q.x; helper.z = q.z; helper.yaw = Math.atan2(fx, fz); helper.pose = POSE.PUSH; helper.amp = Math.min(1, v / 1.2); helper.y = K.ground(q.x, q.z); helper.gt = 1e9; }
    return e >= 1 ? 'ok' : null;
  };
  K.sfx('gearShift', { x: c.x, y: 0, z: c.z }); 
  if (go) { K.call('player', 'walkTo', null); K.call('player', 'gaze', null); K.free(); K.say('push.done'); } else { helper.pose = POSE.WAVE; helper.gt = 0; }
  V.ride(car, { x: c.x, z: c.z, heading: a.h, speed: 0 }, 0); yield K.wait(1.6);
  if (go) K.thanks('המנוע נדלק! עזרת לנהג שנתקע', 70);
  K.stage = 'leaves'; K.unmark(); K.center = S; if (helper) cast.walk(helper, [p2(S.at(14, 0))], 1.4);
  yield K.drive(K.roads.drive(car, K.roads.fromBay(S.ei, S.side, z), { v: 11, stop: false, len }), 40);
}

// ---------- 4. ארגזים נפלו מהמשאית ----------
function* crates(K) {
  const { S, cast, POSE } = K, B = front(S); if (!K.hold(B)) return;
  const car = B[1], c = { x: car.x, z: car.z, h: car.h }, vid = K.car('workpickup', c, 0xe8e4d8); if (!vid) return;
  const y = K.ground(c.x, c.z), tail = rel(c, -2.95, 0.15), N = 3, spots = [[-5.0, 1.75, 0.4], [-6.2, 1.95, -0.5], [-4.2, 2.15, 1.2]].map(([a, r, h]) => { const q = rel(c, a, r); return { x: q.x, z: q.z, y: K.ground(q.x, q.z), h }; });
  let left = N, on = 2, mesh = null;
  const draw = () => { if (mesh) mesh.userData.off(); const L = []; for (let i = 0; i < on; i++) { const q = rel(c, -1.05 - (i % 2) * 0.62 - (i > 3 ? 0.3 : 0), ((i >> 1) % 2 ? 0.34 : -0.34)); L.push({ x: q.x, y: y + 0.80 + (i > 3 ? CRATE.h : 0), z: q.z, h: c.h + 0.06 * i }); } for (let i = 0; i < left; i++) L.push(spots[i]); mesh = K.mesh(cratesMesh(L, false)); };
  draw(); K.block(spots.map((q) => ({ x: q.x, z: q.z, r: 0.55 })));
  const man = K.actor({ ...rel(c, -3.4, 1.7), role: 'driver', yaw: S.yawOut }); cast.face(man, spots[0]); man.pose = POSE.TALK; K.center = c;
  let told = false, first = true;
  while (left) {
    const q = spots[left - 1], r = yield K.ask({ name: 'להרים ארגז', sub: first ? 'הארגזים נפלו מהמשאית' : `נשארו ${left}`, at: q, r: 2.4, max: first ? 85 : 120, quit: () => { const p = K.pos(); if (!told && hyp(p.x - c.x, p.z - c.z) < 12) { told = true; K.say('crates.ask'); } if (!K.joined || !man.path) cast.face(man, first ? p : spots[0]); return null; } });
    if (r !== 'yes') { // הנהג מסיים לבד
      while (left) { man.pose = 0; yield K.walk(man, [p2(spots[left - 1])], 1.3); man.pose = POSE.KNEEL; yield K.wait(1); left--; draw(); man.pose = POSE.CARRY; yield K.walk(man, [p2(tail)], 1.1); on++; draw(); man.pose = 0; }
      break;
    }
    first = false; yield K.act('lift', 0.7, q, { keep: true }); left--; draw(); K.carry(crateMesh()); K.sfx('place'); K.block(spots.slice(0, left).map((o) => ({ x: o.x, z: o.z, r: 0.55 })));
    // הנהג לוקח ארגז אחד בעצמו כשנשארו שניים
    const d = yield K.ask({ name: 'להניח על המשאית', at: tail, r: 2.2, max: 90 });
    K.drop(); if (d !== 'yes') { left++; draw(); continue; }
    on++; draw(); K.sfx('place'); man.pose = POSE.WAVE;
  }
  if (K.joined) { K.say('crates.done'); K.thanks('העמסת את הארגזים בחזרה', 90); }
  man.pose = 0; yield K.wait(1.4); yield K.walk(man, [p2(rel(c, -2.6, 1.7)), p2(rel(c, 0.4, 1.35))], 1.6); man.on = false; K.unmark(); K.sfx('doorClose', { x: c.x, y, z: c.z });
  // הארגזים שעל המשאית נוסעים איתה
  const D = K.roads.drive(vid, K.roads.fromBay(S.ei, S.side, car), { v: 10, stop: false, len: 5.3 }), V = K.api('vehicles'); K.frame = () => { const g = V.get(vid); if (!g || !mesh) return; const dh = g.heading - c.h, co = Math.cos(dh), si = Math.sin(dh); mesh.rotation.y = -dh; mesh.position.set(g.x - (c.x * co - c.z * si), (K.ground(g.x, g.z) - y), g.z - (c.x * si + c.z * co)); };
  yield K.drive(D, 40);
}

// ---------- 5. מישהו שואל איך מגיעים ----------
const WAYS = [['n', 'צפונה', 0, -1], ['e', 'מזרחה', 1, 0], ['s', 'דרומה', 0, 1], ['w', 'מערבה', -1, 0]];
function* directions(K) {
  const { S, cast, POSE, F } = K, man = K.actor({ ...S.at(0, 0.3), kind: K.rnd() < 0.5 ? 'man' : 'teen', flags: F.PACK | F.PHONE, yaw: S.yawRoad });
  const L = (K.api('world').data().poi || []).filter((p) => p.name && p.name.length < 24 && !/^gate|_term_/.test(p.id)).map((p) => ({ p, dx: p.x - S.x, dz: p.z - S.z })).filter((o) => { const d = hyp(o.dx, o.dz), m = Math.max(Math.abs(o.dx), Math.abs(o.dz)) / d; return d > 180 && d < 1100 && m > 0.86; });
  if (!L.length) return; const T = L[Math.floor(K.rnd() * L.length)], ok = Math.abs(T.dx) > Math.abs(T.dz) ? (T.dx > 0 ? 'e' : 'w') : T.dz > 0 ? 's' : 'n';
  let t = 0; const r = yield K.ask({ name: 'לעזור לו למצוא את הדרך', sub: 'הוא מסתכל על המפה ולא מבין', at: () => man, r: 2.8, max: 80, quit: (dt) => { t += dt; if (t > 4) { t = 0; man.face = [S.yawRoad, S.yawAlong, S.yawAlong + PI][Math.floor(K.rnd() * 3)]; } return null; } });
  if (r !== 'yes') { yield* alone(K, man, null); return; }
  cast.face(man, K.pos()); man.look.flags &= ~F.PHONE; man.pose = POSE.TALK; K.stage = 'dir:' + ok; K.say('dir.ask', { place: T.p.name }); let right = false;
  for (let k = 0; k < 2 && !right; k++) {
    const i = WAYS.findIndex((w) => w[0] === ok), o = [WAYS[i], WAYS[(i + 1 + Math.floor(K.rnd() * 3)) % 4]], third = WAYS.find((w) => !o.includes(w)); if (o[0] === o[1]) o[1] = WAYS[(i + 2) % 4]; o.push(third === o[1] ? WAYS[(i + 1) % 4] : third);
    const opts = WAYS.filter((w) => o.includes(w)).map((w) => [w[0], w[1]]);
    const c = yield K.choose(`"איך מגיעים אל ${T.p.name}?" (המפה: M)`, opts); right = c === ok; const w = WAYS.find((x) => x[0] === c), p = K.pos();
    K.call('player', 'gesture', 'point', 1.8); yield K.act('look', 1.4, { x: p.x + w[2] * 5, z: p.z + w[3] * 5 });
    if (!right && k === 0) { man.pose = POSE.TALK; K.say('dir.sure'); yield K.wait(2.6); }
  }
  man.pose = POSE.WAVE; K.say(right ? 'dir.thanks' : 'dir.other'); if (right) K.thanks('הראית לו את הדרך', 30); K.unmark(); yield K.wait(1.8); man.pose = 0;
  const w = WAYS.find((x) => x[0] === ok), s = Math.sign(w[2] * S.tx + w[3] * S.tz) || 1; yield K.walk(man, [p2(S.at(s * Math.min(22, (s > 0 ? S.len - S.s : S.s) - 2), 0.3))], 1.5);
}

// ---------- 6. פח בוער: מזעיקים כבאים ----------
function* fire(K) {
  const { S, cast, POSE } = K, B = front(S); if (!K.hold(B)) return;
  const q = S.spot(0, S.w * 0.5 - 0.5, 0.35), y = K.ground(q.x, q.z), bin = K.mesh(binMesh(), q.x, y, q.z), fl = K.mesh(flamesMesh(), q.x, y + 0.72, q.z), sm = K.mesh(smokeMesh(), q.x, y + 1.35, q.z);
  let k = 0.55, target = 1, clock = 0; K.block([{ x: q.x, z: q.z, r: 1.0 }]); K.center = q; void bin;
  K.frame = () => { const n = K.t; clock = n; const u = k * (0.92 + 0.14 * Math.sin(n * 13) + 0.08 * Math.sin(n * 31)); fl.visible = k > 0.04; fl.scale.set(0.75 + 0.4 * u, 0.35 + 1.0 * u, 0.75 + 0.4 * u); fl.rotation.y = Math.floor(n * 9) * 0.9; const g = (n * 0.42) % 1; sm.position.y = y + 0.95 + g * 0.6; sm.position.x = q.x + g * 0.2; const z = 0.6 + 0.5 * Math.max(k, 0.25); sm.scale.set(z, z, z); sm.rotation.y = n * 0.15; };
  const grow = (dt) => { k += Math.max(-dt * 0.22, Math.min(dt * 0.05, target - k)); return null; };
  const man = K.actor({ ...S.at(3.4, 0), role: 'keeper', yaw: S.yawAlong + PI }); cast.face(man, q); man.pose = POSE.WAVE; let t = 0, told = false;
  const r = yield K.ask({ name: 'להזעיק כבאים', sub: 'פח בוער על המדרכה', at: q, r: 5.5, max: 50, quit: (dt) => { grow(dt); t += dt; man.pose = t % 5 < 2.5 ? POSE.WAVE : 0; const p = K.pos(); if (!told && hyp(p.x - q.x, p.z - q.z) < 15) { told = true; K.say('fire.ask'); } return null; } });
  if (r === 'yes') { const a = K.act('phone', 3.2, q); yield (dt) => { grow(dt); return a(dt); }; K.say('fire.call'); K.toast('הכבאים בדרך. לא מתקרבים לאש', 'person', 'warn', 4200); } else man.pose = POSE.CALL;
  const bay = { ...mid(B[0], B[1]) }, P = K.roads.toBay(S.ei, S.side, bay), tr = K.car('firetruck', { x: P[0][0], z: P[0][1], h: Math.atan2(P[1][0] - P[0][0], -(P[1][1] - P[0][1])) }, 0xc41e1e); if (!tr) return;
  K.call('vehicles', 'setSiren', tr, true); K.stage = 'coming'; const D = K.roads.drive(tr, P, { v: 13, v0: 9, len: 9.5 }); yield (dt) => { grow(dt); return D.step(dt) ? 'ok' : null; };
  K.call('vehicles', 'setSiren', tr, false); K.stage = 'spray'; man.pose = 0;
  const f1 = K.actor({ ...rel(bay, 3.1, 1.6), role: 'fireman' }), f2 = K.actor({ ...rel(bay, 2.4, 1.6), role: 'fireman' }), a1 = S.at(-3.6 * Math.sign((q.x - bay.x) * S.tx + (q.z - bay.z) * S.tz || 1), 0.0), a2 = S.at(-4.7 * Math.sign((q.x - bay.x) * S.tx + (q.z - bay.z) * S.tz || 1), 0.45), w = K.all([K.walk(f1, [p2(a1)], 2.4), K.walk(f2, [p2(a2)], 2.4)]); yield (dt) => { grow(dt); return w(dt); };
  f1.yaw = f1.face = yawTo(f1, q); f2.yaw = f2.face = yawTo(f2, q); f1.pose = f2.pose = POSE.CARRY; yield K.wait(0.4);
  const d = hyp(q.x - f1.x, q.z - f1.z), h = Math.atan2(q.x - f1.x, -(q.z - f1.z)), n0 = { x: f1.x + Math.sin(h) * 0.5, z: f1.z - Math.cos(h) * 0.5 }, sp = K.mesh(sprayMesh(d - 0.5, 0.78 - 1.02), n0.x, f1.y + 1.02, n0.z, h); K.sfx('splashBig', { x: q.x, y, z: q.z }); target = 0; t = 0;
  yield (dt) => { t += dt; k = Math.max(0, k - dt * 0.2); sp.scale.x = 0.9 + 0.25 * Math.sin(t * 37); sp.scale.y = 1 + 0.04 * Math.sin(t * 23); return t > 6 ? 'ok' : null; };
  sp.userData.off(); sm.visible = false; fl.visible = false; f1.pose = f2.pose = 0; K.frame = null;
  if (r === 'yes') { cast.face(f1, K.pos()); f1.pose = POSE.WAVE; K.say('fire.done'); K.thanks('הזעקת כבאים בזמן', 60); yield K.wait(2); f1.pose = 0; }
  yield K.all([K.walk(f1, [p2(rel(bay, 3.0, 1.6))], 1.9), K.walk(f2, [p2(rel(bay, 2.3, 1.6))], 1.9)]); f1.on = f2.on = false; K.unmark();
  yield K.drive(K.roads.drive(tr, K.roads.fromBay(S.ei, S.side, bay), { v: 10, stop: false, len: 9.5 }), 40);
}

// ---------- 7. ילד שאיבד את אבא ----------
function* lostkid(K) {
  const { S, cast, POSE } = K, kid = K.actor({ ...S.at(0, 0.4), kind: 'kid', yaw: S.yawRoad }), dir = S.s > S.len / 2 ? -1 : 1, far = dir * Math.min(58, (dir > 0 ? S.len - S.s : S.s) - 4);
  const dad = K.actor({ ...S.at(far, 0.35), kind: 'man', yaw: S.yawAlong }); let t = 0, i = 0;
  const look = (dt) => { if (!dad.path) { t += dt; if (t > 2.4) { t = 0; i++; cast.walk(dad, [p2(S.at(far + (i % 2 ? -3 : 1) * dir, 0.35))], 1.2); } } return null; };
  const r = yield K.ask({ name: 'לדבר עם הילד', sub: 'הוא עומד לבד ומחפש מישהו', at: kid, r: 2.8, max: 80, quit: look });
  if (r !== 'yes') { cast.walk(dad, [p2(S.at(0.9 * dir, 0.4))], 2.4); yield K.until(() => !dad.path, 40); cast.face(dad, kid); dad.pose = POSE.KNEEL; yield K.wait(3); return; }
  cast.face(kid, K.pos()); kid.pose = POSE.TALK; K.say('kid.lost'); yield K.act('crouch', 2.2, kid); K.say('kid.come'); kid.pose = 0; K.stage = 'walk'; K.mark('אבא של הילד', dad);
  // הילד הולך בעקבות השחקן
  const trail = []; let near = false; dad.pose = 0;
  const w = yield (dt) => {
    look(dt); const p = K.pos(), L = trail[trail.length - 1]; K.center = p; if (K.foot() && (!L || hyp(L[0] - p.x, L[1] - p.z) > 0.7)) trail.push([p.x, p.z]); if (trail.length > 60) trail.shift();
    const d = hyp(p.x - kid.x, p.z - kid.z); if (d > 1.7 && trail.length > 2) { if (!kid.path) { const g = trail.shift(); if (hyp(g[0] - kid.x, g[1] - kid.z) > 0.25) cast.walk(kid, [g], Math.min(4.6, 1.3 + Math.max(0, d - 2) * 0.7)); } } else if (d < 1.5) { cast.stop(kid); cast.face(kid, p); }
    if (hyp(dad.x - kid.x, dad.z - kid.z) < 9) { near = true; return 'ok'; } return d > 60 || K.t > 260 ? 'lost' : null;
  };
  if (w !== 'ok' || !near) { cast.walk(dad, [[kid.x, kid.z]], 3); yield K.wait(6); K.toast('אבא מצא את הילד', 'person'); return; }
  dad.pose = POSE.WAVE; cast.stop(dad); cast.face(dad, kid); K.say('kid.dad'); K.unmark(); yield K.wait(0.8); dad.pose = 0;
  const m = { x: (dad.x + kid.x) / 2, z: (dad.z + kid.z) / 2 }, u = hyp(dad.x - kid.x, dad.z - kid.z) || 1, ex = (dad.x - kid.x) / u, ez = (dad.z - kid.z) / u;
  yield K.all([K.walk(kid, [[m.x - ex * 0.32, m.z - ez * 0.32]], 3), K.walk(dad, [[m.x + ex * 0.34, m.z + ez * 0.34]], 2)]); cast.face(kid, dad); cast.face(dad, kid); dad.pose = POSE.KNEEL; kid.pose = POSE.CARRY; yield K.wait(2.4);
  dad.pose = 0; kid.pose = 0; cast.face(dad, K.pos()); cast.face(kid, K.pos()); yield K.wait(0.5); dad.pose = POSE.TALK; kid.pose = POSE.WAVE; K.say('kid.thanks'); K.thanks('החזרת ילד לאבא שלו', 0); yield K.wait(3.2);
  yield* together(K, dad, kid, dir * 16);
}
/** אבא וילד הולכים יחד, יד ביד */
function* together(K, dad, kid, du) {
  const S = K.S, a = [dad.x, dad.z], e = S.tx * Math.sign(du), g = S.tz * Math.sign(du); dad.pose = 0; kid.pose = K.POSE.HOLDHAND; K.cast.walk(dad, [[a[0] + e * Math.abs(du), a[1] + g * Math.abs(du)]], 1.05);
  yield (dt) => { const s = Math.sin(dad.yaw), c = Math.cos(dad.yaw), x = dad.x - c * 0.52, z = dad.z + s * 0.52; kid.x += (x - kid.x) * Math.min(1, dt * 4); kid.z += (z - kid.z) * Math.min(1, dt * 4); kid.y = dad.y; kid.gt = 1e9; kid.yaw = dad.yaw; kid.amp = 0.9; kid.ph += dt * 1.5; return dad.path ? null : 'ok'; };
}

// ---------- 8. זקן עם שקיות כבדות: עוזרים לו עד הבית ----------
function* bags(K) {
  const { S, cast, POSE, F } = K, dir = S.s > S.len / 2 ? -1 : 1, L = Math.min(30, (dir > 0 ? S.len - S.s : S.s) - 4), man = K.actor({ ...S.at(0, 0.3), kind: 'old', flags: F.SHOPBAG, yaw: S.yawAlong }), g = S.at(0.55, 0.45), b = K.mesh(bagMesh(), g.x, K.ground(g.x, g.z) + 0.38, g.z, 0.4);
  const r = yield K.ask({ name: 'לעזור עם השקיות', sub: 'כבד לו, והבית קרוב', at: man, r: 3, max: 80 });
  if (r !== 'yes') { yield* alone(K, man, null); return; }
  cast.face(man, K.pos()); man.pose = POSE.TALK; K.say('bags.ask'); yield K.act('lift', 0.9, g, { keep: true }); b.userData.off(); K.carry(bagMesh(), 'carry'); man.pose = 0; K.stage = 'walk';
  const h = S.at(dir * L, 0.3), home = S.spot(dir * L, S.w * 0.5 - 0.45, 0.3); K.mark('הבית שלו', home); let said = false;
  const w = yield (dt) => { const p = K.pos(), d = hyp(p.x - man.x, p.z - man.z); K.center = man; if (!K.foot()) return 'left'; if (d < 6) { if (!man.path) cast.walk(man, [p2(h)], 1.05); } else { cast.stop(man); cast.face(man, p); } if (!said && hyp(man.x - h.x, man.z - h.z) < L / 2) { said = true; K.say('bags.story'); } if (hyp(man.x - h.x, man.z - h.z) < 0.3) return 'ok'; return d > 45 ? 'left' : null; };
  if (w !== 'ok') { K.drop(); K.toast('הוא לקח את השקיות והמשיך לבד', 'person'); return; }
  const d = yield K.ask({ name: 'להניח ליד הדלת', at: home, r: 2.4, max: 60 }); K.drop(); if (d !== 'yes') return;
  K.mesh(bagMesh(), home.x, K.ground(home.x, home.z) + 0.38, home.z, 0.2); K.sfx('place'); cast.face(man, K.pos()); yield K.wait(0.5); man.pose = POSE.TALK; K.say('bags.done'); K.thanks('עזרת לסבא להגיע הביתה', 0); yield K.wait(4); man.pose = POSE.WAVE; yield K.wait(6);
}

// ---------- 9. שליח שהשרשרת נפלה לו ----------
function* chain(K) {
  const { S, cast, POSE } = K, dir = S.s > S.len / 2 ? -1 : 1, man = K.actor({ ...S.at(0, 0.25), role: 'courier', kind: 'teen', yaw: S.yawAlong + (dir < 0 ? PI : 0) }); man.pose = POSE.BIKE; man.ph = 1.2; K.block([{ x: man.x, z: man.z, r: 0.9 }]);
  const q = { x: man.x - Math.sin(man.yaw) * 0.45, z: man.z - Math.cos(man.yaw) * 0.45 }; let told = false;
  const r = yield K.ask({ name: 'לתקן את השרשרת', sub: 'השליח תקוע עם המשלוח', at: q, r: 2.6, max: 80, quit: () => { const p = K.pos(); if (!told && hyp(p.x - man.x, p.z - man.z) < 9) { told = true; K.say('chain.ask'); } man.watch = p; return null; } });
  if (r === 'yes') { yield K.act('inspect', 3.4, q); K.sfx('clank'); K.say('chain.done'); K.thanks('תיקנת את האופניים של השליח', 50); yield K.wait(1); } else { yield* alone(K, null, null); }
  man.watch = null; man.headYaw = 0; K.block([]); K.unmark(); yield K.walk(man, [p2(S.at(dir * ((dir > 0 ? S.len - S.s : S.s) - 1.5), 0.25))], 4.2);
}

// ---------- 10. מצבר ריק: מתניעים בכבלים מהרכב של השחקן ----------
function* cables(K) {
  const { S, cast, POSE } = K, B = front(S); if (!K.hold(B)) return;
  const bay = B[1], free = B[0], c = { x: bay.x, z: bay.z, h: bay.h }, car = K.car('sedan', c, 0x8c2f39); if (!car) return; const V = K.api('vehicles'), y = K.ground(c.x, c.z), eng = rel(c, 1.75, 0);
  const hp = rel(c, 0.98, 0), hood = K.mesh(hoodMesh(1.45, 1.15), hp.x, y + 0.93, hp.z, c.h), cone = rel(c, -3.6, -0.4), cn = K.mesh(conesMesh([{ x: cone.x, y: K.ground(cone.x, cone.z), z: cone.z }])); void cn;
  const man = K.actor({ ...rel(c, 2.3, 1.45), kind: 'man' }); cast.face(man, eng); man.pose = POSE.ARRANGE; let told = false; K.center = c;
  const r = yield K.ask({ name: 'לשאול מה קרה', sub: 'מכסה המנוע פתוח', at: man, r: 3, max: 80, quit: () => { const p = K.pos(); if (!told && hyp(p.x - c.x, p.z - c.z) < 12) { told = true; man.pose = POSE.WAVE; cast.face(man, p); } return null; } });
  if (r !== 'yes') { yield* alone(K, man, null); return; }
  man.pose = POSE.TALK; cast.face(man, K.pos()); K.say('cables.ask'); yield K.act('talk', 1.8, man); man.pose = POSE.POINT; man.face = yawTo(man, free); K.mark('להעמיד כאן את הרכב שלך', free); K.toast('הבא את הרכב שלך לכאן, ליד הרכב התקוע, וצא ממנו (E)', 'person', 'info', 7000); K.stage = 'bring';
  let mine = null; const g = yield (dt) => { man.pose = K.t % 9 < 3 ? POSE.WAVE : 0; void dt; const p = K.pos(), id = K.call('player', 'lastVehicle'), v = id && V.get(id); K.center = hyp(p.x - c.x, p.z - c.z) < 200 ? p : c; if (v && K.foot() && hyp(v.x - c.x, v.z - c.z) < 11 && Math.abs(v.speed) < 0.5) { mine = v; return 'ok'; } return K.t > 240 ? 'late' : null; };
  if (g !== 'ok') { K.toast('הגרר הגיע והתניע לו את הרכב', 'person'); return; }
  K.stage = 'connect';
  K.center = c; const st = { x: mine.x, z: mine.z, h: mine.heading }, spec = V.spec(mine.type) || { len: 4.6 }, own = rel(st, (spec.len || 4.6) * 0.36, 0); K.mark('הכבלים', own);
  const o = yield K.ask({ name: 'לחבר את הכבלים לרכב שלך', at: own, r: 3, max: 120 }); if (o !== 'yes') return;
  yield K.act('connect', 2.2, own); const h2 = yield K.ask({ name: 'לחבר למצבר שלו', at: eng, r: 3, max: 120 }); if (h2 !== 'yes') return;
  yield K.act('connect', 2.0, eng); K.sfx('pop', { x: eng.x, y: y + 1, z: eng.z }); const cb = K.mesh(cableMesh([[own, 0.95], [rel(st, (spec.len || 4.6) * 0.36, 1.12), 0.72], [rel(c, 1.75, 1.12), 0.72], [eng, 0.95]].map(([q, h]) => ({ x: q.x, y: y + h, z: q.z })), 0.4));
  yield K.wait(0.6); man.pose = 0; K.sfx('gearShift', { x: c.x, y, z: c.z }); V.setLights(car, true); let t = 0; yield (dt) => { t += dt; const s = Math.sin(t * 46) * 0.004; hood.position.y = y + 0.93 + s; return t > 2.2 ? 'ok' : null; };
  man.pose = POSE.WAVE; cast.face(man, K.pos()); K.say('cables.done'); K.thanks('התנעת לו את הרכב עם הכבלים', 100); yield K.wait(2); cb.userData.off(); hood.userData.off(); man.pose = 0; K.unmark();
  yield K.walk(man, [p2(rel(c, 0.3, 1.35))], 1.6); man.on = false; K.sfx('doorClose', { x: c.x, y, z: c.z }); yield K.drive(K.roads.drive(car, K.roads.fromBay(S.ei, S.side, bay), { v: 11, stop: false, len: 4.8 }), 40);
}

export const SCENES = [
  { id: 'fall', name: 'אדם נפל', hail: 'מישהו נפל כאן ליד. אולי צריך עזרה', bays: 2, len: 10, points: 3, run: fall },
  { id: 'wallet', name: 'איבד ארנק', hail: 'מישהו מחפש משהו על המדרכה', len: 14, run: wallet },
  { id: 'push', name: 'רכב תקוע', hail: 'רכב נתקע בצד, והנהג מנופף', icon: 'wrench', bays: 3, len: 9, points: 2, run: push },
  { id: 'crates', name: 'ארגזים שנפלו', hail: 'ארגזים נפלו ממשאית קטנה בצד הרחוב', icon: 'shop', bays: 2, len: 8, points: 2, w: 2.5, run: crates },
  { id: 'directions', name: 'מחפש דרך', hail: 'מישהו עם מפה נראה אבוד', len: 8, hours: [7.5, 21], run: directions },
  { id: 'fire', name: 'פח בוער', hail: 'עשן! פח בוער על המדרכה', bays: 2, len: 9, points: 3, w: 2.6, run: fire },
  { id: 'lostkid', name: 'ילד לבד', hail: 'ילד עומד לבד ומסתכל סביב', len: 12, hours: [8, 20], points: 4, check: (S) => Math.max(S.s, S.len - S.s) > 34, run: lostkid },
  { id: 'bags', name: 'שקיות כבדות', hail: 'סבא עם שקיות כבדות עצר לנוח', len: 10, hours: [7, 21], points: 3, check: (S) => Math.max(S.s, S.len - S.s) > 26, run: bags },
  { id: 'chain', name: 'שליח תקוע', hail: 'שליח על אופניים נתקע', icon: 'wrench', len: 10, hours: [8, 21.5], run: chain },
  { id: 'cables', name: 'מצבר ריק', hail: 'רכב עם מכסה מנוע פתוח עומד בצד', icon: 'wrench', bays: 2, len: 8, points: 2, when: (call) => !!(call('player', 'vehicle') || call('player', 'lastVehicle')), run: cables },
];
