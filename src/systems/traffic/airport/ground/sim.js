// שירותי הקרקע — הסימולציה (קוד טהור, בלי three). דטרמיניסטי: רק dt וזרם ctx.rng('airport-ground').
// מחובר ל-ops.js: לכל מטוס שעוצר בעמדה (docking / חונה בהתחלה) נפתח "סבב" עם לוח זמנים (plan.js); הכלים יוצאים
// מחניון הכלים (מערב הרחבה), נוסעים בכביש השירות ובמסדרונות, עובדים ליד המטוס, וחוזרים. המטוס יכול לצאת (undock)
// רק כשהסבב גמור (ready) והגורר מחובר (pushReady). בזמן הדחיפה הגורר צמוד לגלגל האף.
// מה שהשחקן רואה: מכוון עם מקלות, סדים וקונוסים, מסוע עם מזוודות שעולות ויורדות, רכבות עגלות שמתמלאות ומתרוקנות
// ונכנסות לדלת הכבודה בטרמינל, מכלית עם צינור לכנף, משאית קייטרינג שהתא שלה מתרומם לדלת, מדרגות ואוטובוס (עם
// נוסעים שיורדים ועולים) בעמדות המרוחקות, יחידת חשמל עם כבל, גורר שדוחף לאחור, ועובדים באפודים זוהרים.
// הקבצים: sim.js — הליבה (כלים, נתיבים, עובדים, סבב, סדרן) ; bags.js — המזוודות ; services/*.js — כל שירות (רשימה ב-services/index.js) ;
// services/ramp.js — מכוון ואיש רחבה ; services/push.js — הגורר ; services/job.js — העבודה של השחקן ; plan.js — מיקומים, נתיבים וזמנים.
// כולם מקבלים הקשר אחד G: { L, C, ZR, rand, emit, stats, vehicles, workers, tas, simT, planes, newVehicle, drive, newWorker, … }
import { filletPath, sampleAt, standOriginZ } from '../layout.js';
import { planFor, VEH, shapeOf } from './plan.js';
import { createBags } from './bags.js';
import { SERVICES } from './services/index.js';
import { createRamp, WALK } from './services/ramp.js';
import { createPush } from './services/push.js';
import { createJob } from './services/job.js';
import { rampAngle } from './services/belt.js';
import { liftY, boxZ } from './services/cater.js';
import { wrapA, dAng, r1 } from './services/util.js';
export { BAG_COLORS } from './bags.js';

export function createGroundSim({ layout, rng, emit }) {
  const L = layout;
  const rand = () => (typeof rng === 'function' ? rng() : rng.next());
  const ZR = L.taxi.z - L.taxi.w / 2 - 7;
  const C = {
    ZR, zFace: L.terminal.zFace,
    gate: { x: L.terminal.x0 - 8, z: ZR },
    bagDoor: { x: L.terminal.x0 + 8, z: L.terminal.zFace + 0.4 },
    busStop: { x: L.terminal.x1 - 5, z: L.terminal.zFace + 3 },
    eastX: L.apron.x1 - 4,
  };
  const vehicles = [];     // כלים פעילים
  const workers = [];      // עובדים ונוסעים
  const tas = new Map();   // plane.id → סבב
  const seen = new Map();  // plane.id → השלב הקודם
  let serial = 0;
  const stats = { playerJobs: 0, turnarounds: 0, bagsDown: 0, bagsUp: 0, fuelled: 0, catered: 0, pushes: 0, paxDown: 0, paxUp: 0, bagTrainsIn: 0, conflicts: 0 };
  // ההקשר המשותף של כל המודולים
  const G = { L, C, ZR, rand, emit, stats, vehicles, workers, tas, simT: 0, planes: [], nextId: () => ++serial,
    takeSlot, newVehicle, drive, newWorker, walkTo, setTimeoutW, dispatch, leave };

  // ---------- חניון הכלים (מערב הרחבה, בין עמדות המטען לטרמינל): כלים חונים כשהם לא בעבודה ----------
  const DEPOT = (() => {
    const x0 = L.terminal.x0 - 34, z0 = L.terminal.zFace + 9;
    const list = [];
    const row = (z, kinds, dx) => { let x = x0; for (const k of kinds) { list.push({ kind: k, x, z, h: Math.PI, busy: 0 }); x += dx; } };
    row(z0 + 5.5, ['fuel', 'fuel', 'fuel', 'cater', 'cater', 'cater', 'stairs', 'stairs'], 3.6);
    row(z0 + 19, ['belt', 'belt', 'belt', 'belt', 'gpu', 'gpu', 'gpu', 'push', 'push'], 3.3);
    row(z0 + 34, ['train', 'train', 'train', 'train', 'train', 'push'], 4.4);
    return list;
  })();
  const idleBus = { kind: 'bus', x: C.busStop.x, z: C.busStop.z, h: Math.PI / 2, busy: 0 };
  function takeSlot(kind) { const s = DEPOT.find((q) => q.kind === kind && !q.busy); if (s) s.busy = 1; return s || null; }
  function freeSlot(s) { if (s) s.busy = 0; }

  // ---------- נתיבים ----------
  function mkPath(pts, r) {
    const P = [];
    for (const p of pts) { const q = P[P.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.15) P.push([p[0], p[1]]); }
    if (P.length < 2) P.push([P[0][0] + 0.01, P[0][1]]);
    return filletPath(P, r || 5, 1);
  }
  const legsOf = (list) => list.map((g) => ({ path: mkPath(g.pts, g.r), rev: !!g.rev }));
  G.legsOf = legsOf;

  // ---------- כלי ----------
  function newVehicle(kind, ta, sv, opts = {}) {
    const v = {
      id: 'GV' + (++serial), kind, ta, sv, legs: [], li: 0, s: 0, v: 0, x: 0, z: 0, h: 0,
      state: 'idle', t: 0, vmax: (VEH[kind] || VEH.tug).v || 6, scale: sv && sv.scale ? sv.scale : 1,
      blocked: 0, slot: null, anim: { lift: 0, ramp: 0, hose: 0, pivot: 0, doors: 0 }, carts: [], load: 0, ...opts,
    };
    if (kind === 'train') v.carts = [0, 0];
    vehicles.push(v);
    return v;
  }
  function drive(v, legs, then) {
    v.legs = legs; v.li = 0; v.s = 0; v.state = 'drive'; v.then = then;
    const P = legs[0].path, q = P[0];
    v.x = q.x; v.z = q.z; v.h = legs[0].rev ? wrapA(q.h + Math.PI) : q.h;
    if (v.kind === 'train') { v.trail = G.bags.buildTrail(legs); v.ts = 0; }   // ts — מאפס: בלי זה העגלות קפצו לסוף הדרך ביציאה מהמטוס
  }
  const _q = {}, _q2 = {};
  function stepDrive(v, dt, planes) {
    const g = v.legs[v.li], P = g.path, end = P[P.length - 1].s;
    // מהירות: עצירה בסוף הקטע, האטה בפניות, ו-2.5 מ'/שנ׳ ב-12 המטרים האחרונים של הנסיעה
    let vt = g.rev ? 2.2 : v.vmax;
    const last = v.li === v.legs.length - 1;
    const a = sampleAt(P, v.s, _q).h, b = sampleAt(P, Math.min(end, v.s + 8), _q2).h;
    const turn = Math.abs(dAng(a, b));
    if (turn > 0.25) vt = Math.min(vt, 3); else if (turn > 0.08) vt = Math.min(vt, 4.5);
    if (last && end - v.s < 14 && !g.rev) vt = Math.min(vt, 2.5);
    vt = Math.min(vt, Math.sqrt(Math.max(0, 2 * 1.4 * (end - v.s - 0.05))));
    // מכשולים: מטוס בתנועה קרוב, או כלי אחר ממש מלפנים (אחרי 8 שנ׳ חסום — ממשיכים, כדי לא להיתקע)
    const hb = g.rev ? v.h + Math.PI : v.h;
    const fx = Math.sin(hb), fz = -Math.cos(hb);
    let block = false;
    // מטוס בתנועה על הקרקע: לא נכנסים לתחום שלו (המלבן של המטוס + שוליים). מי שכבר בשוליים — ממשיך רק אם הדרך
    // שלו לא נכנסת למטוס עצמו; ואם הוא תקוע בשוליים (המטוס מחכה לו) — נסוג לאחור לאורך הנתיב עד שהשוליים פנויים
    let backOff = false;
    for (const p of planes) {
      if (p.phase === 'parked' || p.phase === 'docking' || p.phase === 'gone' || p.y - L.ground > 8) continue;
      if (v.kind === 'push' && v.ta && v.ta.plane === p) continue;
      if (inPlaneBox(p, v.x, v.z, 5)) {
        if (inPlaneBox(p, v.x + fx * 6, v.z + fz * 6, 1)) { block = true; if (v.blocked > 3) backOff = true; break; }
        continue;
      }
      // r9-planes: מטוס שנדחף לאחור — עוצרים לפני השטח שהזנב יגיע אליו בשניות הקרובות (מי שכבר עובר שם — ממשיך ויוצא)
      if (p.phase === 'pushback' && !inPlaneBox(p, v.x, v.z, 2, TAIL) && (inPlaneBox(p, v.x + fx * 7, v.z + fz * 7, 2, TAIL) || inPlaneBox(p, v.x + fx * 14, v.z + fz * 14, 2, TAIL))) { block = true; break; }
      if (inPlaneBox(p, v.x + fx * 7, v.z + fz * 7, 5) || inPlaneBox(p, v.x + fx * 14, v.z + fz * 14, 5)) { block = true; break; }
    }
    if (v.kind === 'train') { vt = Math.min(vt, G.bags.limit(v)); if (G.bags.red(v)) block = true; }   // הרמזור של אולם המיון
    const strict = G.bags.strict(v);
    if (!block && (v.blocked < 8 || strict)) for (const o of vehicles) {
      if (o === v || o.state === 'gone') continue;
      const dx = o.x - v.x, dz = o.z - v.z, ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
      const need = ((VEH[v.kind] || VEH.tug).L + (VEH[o.kind] || VEH.tug).L) * 0.5 + 2.5;
      if (strict && o.kind === 'train') { if (G.bags.ahead(v, o, fx, fz)) { block = true; break; } continue; }
      if (ahead > 0.5 && ahead < need && side < 2.2) { block = true; break; }
    }
    if (block) { vt = 0; v.blocked += dt; } else v.blocked = Math.max(0, v.blocked - dt * 0.5);
    if (backOff) { v.v = 0; v.s = Math.max(0, v.s - 1.2 * dt); const q = sampleAt(P, v.s, _q); v.x = q.x; v.z = q.z; if (v.trail) v.ts = Math.max(0, (v.ts || 0) - 1.2 * dt); return; }
    v.v = vt > v.v ? Math.min(vt, v.v + 1.4 * dt) : Math.max(vt, v.v - 2.2 * dt);
    v.s += v.v * dt;
    const q = sampleAt(P, v.s, _q);
    v.x = q.x; v.z = q.z; v.h = g.rev ? wrapA(q.h + Math.PI) : q.h;
    if (v.trail) v.ts = (v.ts || 0) + v.v * dt;
    if (v.s >= end - 0.06 && v.v < 0.15) {
      if (v.li < v.legs.length - 1) { v.li++; v.s = 0; v.v = 0; }
      else { v.state = 'arrived'; v.v = 0; const f = v.then; v.then = null; if (f) f(v); }
    }
  }
  const TAIL = 14;
  function inPlaneBox(p, x, z, m, tail = 0) {
    const S = shapeOf(p.type), ch = Math.cos(p.heading), sh = Math.sin(p.heading);
    const dx = x - p.nx, dz = z - p.nz, lx = dx * ch + dz * sh, lz = -dx * sh + dz * ch;
    return Math.abs(lx) < S.H + m && lz > S.nz - m && lz < S.nz + S.L + m + tail;
  }
  // r9-planes: האם המטוס, עד סוף הדחיפה, עובר ממש ליד הכלי — לפי הגוף, הכנף והזנב האמיתיים ולא לפי המלבן הרחב.
  // כלי שנסוג עד תחילת הדרך שלו ועומד בפינת המלבן, מחוץ לכל אלה: המטוס ממשיך ראשון. בלי זה שניהם מחכים זה לזה לנצח
  const _w = {};
  function sweeps(p, v) {
    if (p.phase !== 'pushback' || !p.path) return true;
    const S = shapeOf(p.type), end = p.path[p.path.length - 1].s, m = (VEH[v.kind] || VEH.tug).L * (v.scale || 1) / 2 + 1.5;
    for (let k = p.s; ; k = Math.min(end, k + 1.5)) {
      const q = sampleAt(p.path, k, _w), h = q.h + Math.PI, ch = Math.cos(h), sh = Math.sin(h), dx = v.x - (q.x + sh * p.info.mainZ), dz = v.z - (q.z - ch * p.info.mainZ);
      const lx = Math.abs(dx * ch + dz * sh), lz = -dx * sh + dz * ch;
      if (lx < S.R + m && lz > S.nz - m && lz < S.nz + S.L + m) return true;
      if (lx < S.H + m) { const w = Math.min(lx, S.H); if (lz > S.LE(w) - m && lz < S.TE(w) + m) return true; }
      if (lx < S.H * 0.45 + m && lz > S.nz + S.L * 0.78 && lz < S.nz + S.L + m) return true;
      if (k >= end) return false;
    }
  }
  /** ops: האם הדרך של המטוס פנויה מכלים (לדחיפה ולכניסה לעמדה) — כלי בתוך המלבן שלו (חוץ מהגורר שלו) עוצר אותו */
  function clearFor(p) {
    for (const v of vehicles) {
      if (v.state === 'gone' || v.state === 'work' || v.state === 'hooked') continue;
      if (v.kind === 'push' && v.ta && v.ta.plane === p) continue;
      if (v.state === 'drive' && v.li === 0 && v.s < 1.5 && v.v < 0.05) continue;   // עוד לא יצא מהחניון — מחכה שם שהמטוס יעבור
      if (v.state === 'drive' && v.v < 0.05 && v.blocked > 20 && !sweeps(p, v)) continue;
      if (inPlaneBox(p, v.x, v.z, 1.5)) return false;
    }
    return true;
  }
  // ---------- עובד ----------
  function newWorker(role, x, z, opts = {}) {
    const w = { id: 'GW' + (++serial), role, x, z, y: 0, h: 0, pose: 'stand', path: null, s: 0, t: 0, ph: rand() * 6, gone: false, ...opts };
    workers.push(w);
    return w;
  }
  function walkTo(w, pts, then) {
    const P = [[w.x, w.z], ...pts];
    w.path = mkPath(P, 1.2); w.s = 0; w.pose = 'walk'; w.then = then;
  }
  function stepWorker(w, dt) {
    w.t += dt;
    if (w.follow) { const f = w.follow(w); if (f === false) w.follow = null; }
    if (w.path) {
      const end = w.path[w.path.length - 1].s;
      w.s = Math.min(end, w.s + (w.speed || WALK) * dt);
      const q = sampleAt(w.path, w.s, _q);
      w.x = q.x; w.z = q.z; w.h = q.h;
      if (w.s >= end - 0.01) { w.path = null; w.pose = w.after || 'stand'; w.after = null; const f = w.then; w.then = null; if (f) f(w); }
    }
  }
  function setTimeoutW(w, dt, fn) { w.wait = dt; w.waitFn = fn; }

  // ---------- הסבב ----------
  function begin(p, elapsed) {
    const s = p.stand; if (!s) return;
    const oz = standOriginZ(s, p.type);
    const P = planFor(s, p.type, oz, C);
    const ta = { plane: p, id: p.id, stand: s, type: p.type, P, t: 0, items: P.items.map((q) => ({ ...q, on: false })), events: [], done: {}, ready: false,
      bags: { down: 0, up: 0, nDown: 0, nUp: 0 }, veh: {}, workers: [], pushReq: false, push: null, gone: false };
    tas.set(p.id, ta);
    stats.turnarounds++;
    G.job.adopt(ta);
    G.bags.plan(ta);
    // לוח הזמנים
    const ev = (at, fn, name) => ta.events.push({ at, fn, name });
    ev(1.5, () => G.rampAgent(ta, 'place'));
    for (const [name, sv] of Object.entries(P.svc)) {
      if (name === 'push' || sv.at == null) continue;
      // היציאה מתוזמנת כך שהכלי יגיע בערך בזמן (הנסיעה מהחניון לוקחת זמן)
      const len = (sv.arrive.pts.length > 1 ? estLen(sv.arrive.pts) : 0);
      const lead = Math.min(sv.at, len / ((VEH[sv.kind] || VEH.tug).v * 0.8));
      ev(sv.at - lead, () => dispatch(ta, name, sv), name);
    }
    ta.events.sort((a, b) => a.at - b.at);
    // מטוס שכבר חונה בהתחלה: הסבב מתחיל באמצע — מה שכבר היה צריך לעבוד, מופיע במקום ועובד
    if (elapsed > 0) {
      ta.t = elapsed;
      for (const it of ta.items) it.on = true;
      ta.events = ta.events.filter((e) => e.at > elapsed);
      for (const [name, sv] of Object.entries(P.svc)) {
        if (name === 'push' || sv.at == null) continue;
        if (elapsed >= sv.at && elapsed < sv.end - 4) placeWorking(ta, name, sv, elapsed);
        else if (elapsed < sv.at && !ta.events.some((e) => e.name === name)) ta.events.push({ at: elapsed + 0.5, fn: () => dispatch(ta, name, sv) });
        if (elapsed >= sv.end) ta.done[name] = true;
      }
      ta.events.sort((a, b) => a.at - b.at);
      G.bags.resume(ta, elapsed);
    }
  }
  const estLen = (pts) => { let d = 0; for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return d; };

  function dispatch(ta, name, sv) {
    if (ta.gone || ta.veh[name] || ta.done[name]) return;
    if (ta.player && ta.player.name === name) return;   // השחקן עושה את השירות הזה (עבודת שירותי קרקע)
    if (name === 'load' && !G.bags.canLeave(ta)) { ta.events.push({ at: ta.t + 0.5, fn: () => dispatch(ta, name, sv) }); ta.events.sort((a, b) => a.at - b.at); return; }   // עוד לא כל המזוודות על העגלות
    const kind = sv.kind;
    let slot = null;
    if (kind === 'bus') { idleBus.busy++; }
    else if (!(name === 'load')) slot = takeSlot(kind);
    const v = newVehicle(kind, ta, sv, { name, slot });
    ta.veh[name] = v;
    if (name === 'load') G.bags.loaded(ta, v);
    drive(v, legsOf([sv.arrive]), () => startWork(ta, name, v));
  }
  // מצב התחלתי: הכלי כבר במקום ועובד
  function placeWorking(ta, name, sv, elapsed) {
    const kind = sv.kind;
    const slot = kind === 'bus' ? (idleBus.busy++, null) : name === 'load' ? null : takeSlot(kind);
    const v = newVehicle(kind, ta, sv, { name, slot });
    ta.veh[name] = v;
    v.x = sv.pos.x; v.z = sv.pos.z; v.h = sv.pos.h;
    if (kind === 'train') G.bags.placed(ta, v, elapsed - sv.at);
    startWork(ta, name, v, true);
  }
  function startWork(ta, name, v, instant) {
    if (ta.gone) { leave(ta, name, v); return; }
    v.state = 'work'; v.t = 0; v.trail = null;
    const sv = v.sv;
    v.x = sv.pos.x; v.z = sv.pos.z; v.h = sv.pos.h;
    if (instant && name === 'busIn') sv.end = Math.max(sv.end, ta.t + 30);   // מטוס שכבר חונה בפתיחה: שהנוסעים יספיקו לרדת
    if (instant) { v.anim.lift = 1; v.anim.ramp = 1; v.anim.hose = 1; v.anim.doors = 1; }
    // המדרגות הגיעו (מהחניון — דרך ארוכה): אוטובוס ההגעה מחכה להן, וזמן הירידה של הנוסעים נספר מעכשיו
    if (name === 'stairs' && !instant && ta.P.svc.busIn && !ta.done.busIn) ta.P.svc.busIn.end = Math.max(ta.P.svc.busIn.end, ta.t + 60);
    // העובדים של הכלי (יורדים מהתא)
    const S = SERVICES[v.kind];
    v.crew = S && S.crew ? S.crew(G, v) : [];
  }
  function leave(ta, name, v) {
    for (const w of v.crew || []) w.gone = true;
    v.crew = [];
    v.state = 'leave'; v.anim.hose = 0;
    const sv = v.sv;
    if (v.kind === 'push' || !sv.leave) { v.state = 'gone'; return; }
    drive(v, legsOf(sv.leave), () => {
      v.state = 'gone';
      if (sv.toDoor) G.bags.delivered(ta, false, v);
    });
  }

  // ---------- עדכון ----------
  function update(dt, planes) {
    G.simT += dt;
    // שינויי שלב במטוסים
    for (const p of planes) {
      const prev = seen.get(p.id);
      if (prev !== p.phase) {
        seen.set(p.id, p.phase);
        if (p.phase === 'docking' && p.stand) begin(p, 0);
        else if (p.phase === 'parked' && prev === undefined && p.stand) begin(p, p.t);
        if (p.phase === 'undock') G.push.onUndock(p);
        if (p.phase === 'start') G.push.onPushEnd(p);
      }
      G.ramp.call(p);
    }
    G.ramp.step();
    G.bags.tick(planes);
    for (const ta of tas.values()) stepTA(ta, dt);
    for (const v of vehicles) {
      if (G.push.step(v, dt)) continue;
      if (v.state === 'drive' || v.state === 'leave') { if (v.legs.length) stepDrive(v, dt, planes); }
      else if (v.state === 'work') stepWork(v, dt);
    }
    for (const w of workers) {
      if (w.wait > 0) { w.wait -= dt; if (w.wait <= 0) { w.wait = 0; const f = w.waitFn; w.waitFn = null; w.pose = 'stand'; if (f) f(w); } }
      stepWorker(w, dt);
      if (w.attach) { const v = w.attach, c = Math.cos(v.h), s = Math.sin(v.h), R = SERVICES[v.kind]; w.x = v.x + w.ax * c - w.az * s; w.z = v.z + w.ax * s + w.az * c; w.h = v.h; w.y = R.ride ? R.ride(v, w) : 0; if (v.state === 'gone' || v.state === 'leave') w.gone = true; }
    }
    // מנקים
    for (let i = vehicles.length - 1; i >= 0; i--) {
      const v = vehicles[i];
      if (v.state === 'gone') { freeSlot(v.slot); if (v.kind === 'bus') idleBus.busy = Math.max(0, idleBus.busy - 1); if (v.ta && v.ta.veh[v.name] === v) v.ta.veh[v.name] = null; vehicles.splice(i, 1); }
    }
    for (let i = workers.length - 1; i >= 0; i--) if (workers[i].gone) workers.splice(i, 1);
    for (const ta of tas.values()) if (ta.gone && !Object.values(ta.veh).some(Boolean) && !ta.workers.some((w) => !w.gone)) tas.delete(ta.id);
  }

  function stepTA(ta, dt) {
    if (ta.gone) return;
    const p = ta.plane;
    if (p.phase === 'parked' || p.phase === 'docking') ta.t += dt;
    while (ta.events.length && ta.events[0].at <= ta.t) ta.events.shift().fn();
    // סיום עבודה של כל כלי לפי הלוח (המזוודות — כשהעגלה התמלאה/התרוקנה)
    // הרשימה קבועה לכל סבב (planFor) — Object.entries פעם אחת, לא בכל צעד
    const E = ta.svcE || (ta.svcE = Object.entries(ta.P.svc));
    for (let i = 0; i < E.length; i++) {
      const name = E[i][0], sv = E[i][1];
      const v = ta.veh[name];
      if (!v || v.state !== 'work' || sv.end == null) continue;
      const S = SERVICES[v.kind];
      const done = S.done ? S.done(ta, sv, v, G) : ta.t >= sv.end;
      if (!done) continue;
      if (S.lower) {   // קודם מורידים את התא / המסוע
        if (!v.lowering) { v.lowering = true; continue; }
        if (v.anim[S.lower] > 0.001) continue;
      }
      ta.done[name] = true;
      if (S.finished) S.finished(G);
      leave(ta, name, v);
    }
    // מוכן לדחיפה: כל השירותים גמרו (חוץ מחשמל) והזמן עבר
    if (!ta.ready) {
      let busy = false;
      for (let i = 0; i < E.length && !busy; i++) { const n = E[i][0]; busy = n !== 'push' && n !== 'gpu' && E[i][1].at != null && !ta.done[n]; }
      if (!busy && ta.t >= ta.P.S.dwell - 10) ta.ready = true;
    }
  }
  function stepWork(v, dt) {
    v.t += dt;
    const up = (k, rate) => { v.anim[k] = v.lowering ? Math.max(0, v.anim[k] - rate * dt) : Math.min(1, v.anim[k] + rate * dt); };
    const S = SERVICES[v.kind];
    if (S && S.step) S.step(G, v, dt, up);
  }
  function ready(p) { const ta = tas.get(p.id); return !ta || ta.ready; }
  /** לוח הטיסות: בעוד כמה שניות הסבב בעמדה צפוי להיגמר (0 — מוכן) */
  function readyIn(p) { const ta = tas.get(p.id); if (!ta || ta.ready) return 0; return Math.max(5, ta.P.S.dwell - ta.t); }

  // ---------- ציור: מה יש בעולם עכשיו ----------
  const _carts = [];
  /** visit(cb): cb(type, data) לכל דבר שצריך לצייר. type: 'veh' | 'cart' | 'item' | 'worker' | 'bag' | 'hose' */
  function visit(cb) {
    // חונים בחניון
    for (const s of DEPOT) if (!s.busy) {
      if (s.kind === 'train') { cb('veh', { kind: 'tug', x: s.x, z: s.z, h: s.h }); const bx = -Math.sin(s.h), bz = Math.cos(s.h); for (let k = 0; k < 2; k++) { const d = VEH.tug.L / 2 + 0.6 + VEH.cart.L / 2 + k * (VEH.cart.L + VEH.cart.gap); cb('cart', { x: s.x + bx * d, z: s.z + bz * d, h: s.h, load: 0 }); } }
      else cb('veh', { kind: s.kind, x: s.x, z: s.z, h: s.h, anim: null, scale: 1 });
    }
    if (!idleBus.busy) cb('veh', { kind: 'bus', x: idleBus.x, z: idleBus.z, h: idleBus.h, anim: null, scale: 1 });
    const pv = G.job.veh(), list = pv ? [...vehicles, pv] : vehicles;
    for (const v of list) {
      if (v.state === 'gone') continue;
      if (v.kind === 'train') {
        cb('veh', { kind: 'tug', x: v.x, z: v.z, h: v.h });
        G.bags.cartPoses(v, _carts);
        for (let k = 0; k < _carts.length; k++) cb('cart', { x: _carts[k].x, z: _carts[k].z, h: _carts[k].h, load: v.carts[k] });
        if (v.flying) for (const b of v.flying) cb('bag', G.bags.pos(v, b, _carts));
      } else {
        cb('veh', { kind: v.kind, x: v.x, z: v.z, h: v.h, anim: v.anim, scale: v.scale, v });
        if (v.anim.hose > 0) { const S = SERVICES[v.kind]; if (S && S.hose) cb('hose', S.hose(v)); }
      }
    }
    G.bags.visit(cb);
    for (const ta of tas.values()) for (const it of ta.items) if (it.on) cb('item', it);
    for (const w of workers) if (!w.gone) cb('worker', workerPose(w));
  }
  function workerPose(w) {
    let y = w.y || 0;
    if (w.stairs && w.pose === 'walk') {   // על המדרגות: הגובה יורד/עולה בין הדלת לרגל המדרגות
      const S = w.stairs, k = Math.max(0, Math.min(1, (w.x - S.x1) / ((S.x0 - S.x1) || 1)));
      y = S.y0 * k;
    }
    return { id: w.id, role: w.role, x: w.x, y, z: w.z, h: w.h, pose: w.pose, t: w.t + w.ph, look: w.look || 0, airline: w.airline, vest: w.vest };
  }


  G.bags = createBags(G);
  G.ramp = createRamp(G); G.rampAgent = G.ramp.rampAgent;
  G.push = createPush(G);
  G.job = createJob(G);

  return {
    update(dt, planes) {
      G.planes = planes;
      update(dt, planes);
      for (const v of vehicles) if (v.state === 'pivot2') G.push.stepPivot2(v, dt);
    },
    ready, readyIn, requestPush: G.push.requestPush, pushReady: G.push.pushReady, clearFor, visit, C, depot: DEPOT,
    job: G.job.api, bags: G.bags.api, people: { add: newWorker, walk: walkTo },   // people — הצוות של המטוס (../pax.js)
    rampAngle, liftY, boxZ,
    counts() {
      const by = {};
      for (const v of vehicles) by[v.kind] = (by[v.kind] || 0) + 1;
      return { vehicles: vehicles.length, workers: workers.length, by, turnarounds: tas.size };
    },
    snapshot() {
      return {
        stats: { ...stats },
        active: vehicles.map((v) => [v.kind, v.state, r1(v.x), r1(v.z)]),
        stands: [...tas.values()].map((ta) => ({ stand: ta.stand.id, plane: ta.id, t: r1(ta.t), ready: ta.ready, done: Object.keys(ta.done).sort(), bags: [ta.bags.down, ta.bags.up, ta.bags.nDown], items: ta.items.filter((i) => i.on).length })),
        workers: workers.length,
      };
    },
    /** לבדיקות: כלים שנכנסו לתוך גוף של מטוס על הקרקע, או (כלים גבוהים) מתחת לכנף שלו — רשימת הפרות */
    audit(planes = G.planes) {
      const bad = [];
      const TALL = { fuel: 1, cater: 1, stairs: 1, bus: 1 };
      for (const v of vehicles) {
        if (v.state === 'gone') continue;
        const V = VEH[v.kind] || VEH.tug, hl = V.L * (v.scale || 1) / 2 - 0.15, hw = V.W / 2 - 0.1;
        const c = Math.cos(v.h), s = Math.sin(v.h);
        const pts = [];
        for (const [a, b] of [[0, 0], [hw, hl], [-hw, hl], [hw, -hl], [-hw, -hl], [0, hl], [0, -hl], [hw, 0], [-hw, 0]]) pts.push([v.x + a * c - b * s, v.z + a * s + b * c]);
        for (const p of planes) {
          if (p.phase === 'gone' || p.y - L.ground > 4) continue;
          const S = shapeOf(p.type), ch = Math.cos(p.heading), sh = Math.sin(p.heading);
          for (const [x, z] of pts) {
            const dx = x - p.nx, dz = z - p.nz, lx = dx * ch + dz * sh, lz = -dx * sh + dz * ch;
            let hit = null;
            if (Math.abs(lx) < S.R - 0.05 && lz > S.nz + 0.3 && lz < S.nz + S.L - 0.5) hit = 'גוף';
            else if (TALL[v.kind] && Math.abs(lx) > S.R && Math.abs(lx) < S.H && lz > S.LE(lx) + 0.2 && lz < S.TE(lx) - 0.2 && !S.E.high && S.wingY(lx) < 4.5) hit = 'כנף';
            if (hit) { bad.push({ v: v.kind + ':' + (v.name || ''), state: v.state, plane: p.id, phase: p.phase, hit, x: r1(x), z: r1(z) }); break; }
          }
        }
      }
      return bad;
    },
    /** לבדיקות: כל הכלים והעובדים עם המיקום */
    debug() {
      return {
        vehicles: vehicles.map((v) => ({ id: v.id, kind: v.kind, name: v.name, state: v.state, x: v.x, z: v.z, h: v.h, stand: v.ta ? v.ta.stand.id : null, L: (VEH[v.kind] || VEH.tug).L * (v.scale || 1), W: (VEH[v.kind] || VEH.tug).W, anim: { ...v.anim }, carts: v.carts.slice(), flying: v.flying ? v.flying.length : 0 })),
        workers: workers.map((w) => ({ role: w.role, x: w.x, z: w.z, y: w.y || 0, pose: w.pose })),
        items: [...tas.values()].reduce((n, ta) => n + ta.items.filter((i) => i.on).length, 0),
      };
    },
  };
}
