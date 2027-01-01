// שירותי הקרקע — הסימולציה (קוד טהור, בלי three). דטרמיניסטי: רק dt וזרם ctx.rng('airport-ground').
// מחובר ל-ops.js: לכל מטוס שעוצר בעמדה (docking / חונה בהתחלה) נפתח "סבב" עם לוח זמנים (plan.js); הכלים יוצאים
// מחניון הכלים (מערב הרחבה), נוסעים בכביש השירות ובמסדרונות, עובדים ליד המטוס, וחוזרים. המטוס יכול לצאת (undock)
// רק כשהסבב גמור (ready) והגורר מחובר (pushReady). בזמן הדחיפה הגורר צמוד לגלגל האף.
// מה שהשחקן רואה: מכוון עם מקלות, סדים וקונוסים, מסוע עם מזוודות שעולות ויורדות, רכבות עגלות שמתמלאות ומתרוקנות
// ונכנסות לדלת הכבודה בטרמינל, מכלית עם צינור לכנף, משאית קייטרינג שהתא שלה מתרומם לדלת, מדרגות ואוטובוס (עם
// נוסעים שיורדים ועולים) בעמדות המרוחקות, יחידת חשמל עם כבל, גורר שדוחף לאחור, ועובדים באפודים זוהרים.
// הקבצים: sim.js — הליבה: כלים, עובדים, הסבב והסדרן ; plan.js — לכל סוג מטוס: מקומות, דרכים, זמנים ומי מחכה למי ; road.js — התנועה:
// שני נתיבים, מעברים באישור, שמירת מרחק, ומטוסים שחוצים ; depot.js — החניונים והמסלולים ; bags.js — המזוודות ; services/*.js — כל שירות
// (הרשימה ב-services/index.js) ; services/ramp.js — מכוון ואנשי רחבה ; services/push.js — הגורר ; services/job.js — העבודה של השחקן.
// כולם מקבלים הקשר אחד G. הסדרן: כל סבב מחזיק רשימת שירותים (ta.list); פעמיים בשנייה הוא שולח לכל שירות שהגיע זמנו, ושמי שלפניו
// כבר גמר, את הכלי הפנוי הקרוב — קודם למי שמאחר הכי הרבה. אף שירות לא נופל: אם אין כלי פנוי, הוא מחכה לכלי הבא שחוזר.
import { filletPath, sampleAt, standOriginZ } from '../layout.js';
import { planFor, footOf, VEH, polyHit, polysOf, placePoly } from './plan.js';
import { createRoad } from './road.js';
import { createDepot, depotLayout } from './depot.js';
import { createBags } from './bags.js';
import { SERVICES } from './services/index.js';
import { createRamp, WALK } from './services/ramp.js';
import { createPush } from './services/push.js';
import { createParkTow } from './services/parktow.js';
import { createJob } from './services/job.js';
import { rampAngle } from './services/belt.js';
import { liftY, boxZ } from './services/cater.js';
import { r1 } from './services/util.js';
export { BAG_COLORS } from './bags.js';

export function createGroundSim({ layout, rng, emit }) {
  const L = layout;
  const rand = () => (typeof rng === 'function' ? rng() : rng.next());
  const ZW = L.terminal.zFace + 70.4, ZE = L.terminal.zFace + 74.1;   // כביש השירות: מערבה ומזרחה. מאחורי הזנבות, ולפני קצות הכנפיים של מי שמסיע בציר
  const DL = depotLayout(L);
  const C = { ZW, ZE, ZR: ZW, zFace: L.terminal.zFace, gate: { x: DL.W.N, z: ZW }, player: DL.player,
    bagDoor: { x: L.terminal.x0 + 8, z: L.terminal.zFace + 0.4 }, ga: DL.ga };
  const vehicles = [];     // כלים פעילים
  const workers = [];      // עובדים ונוסעים
  const tas = new Map();   // plane.id → סבב
  const seen = new Map();  // plane.id → השלב הקודם
  let serial = 0;
  const stats = { playerJobs: 0, turnarounds: 0, watered: 0, lavs: 0, cleaned: 0, boxes: 0, crewUp: 0, short: 0, turns: 0, direct: 0, cancels: 0, bagsDown: 0, bagsUp: 0, fuelled: 0, catered: 0, pushes: 0, paxDown: 0, paxUp: 0, bagTrainsIn: 0, conflicts: 0 };
  // ההקשר המשותף של כל המודולים
  const G = { L, C, ZR: ZW, rand, emit, stats, vehicles, workers, tas, simT: 0, planes: [], nextId: () => ++serial,
    newVehicle, makeVehicle, newWorker, walkTo, setTimeoutW, leave, recall, finish, cancel };
  function mkPath(pts, r) {
    const P = [];
    for (const p of pts) { const q = P[P.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.15) P.push([p[0], p[1]]); }
    if (P.length < 2) P.push([P[0][0] + 0.01, P[0][1]]);
    return filletPath(P, r || 5, 1);
  }

  // ---------- כלי ----------
  function newVehicle(kind, ta, sv, opts) { const v = makeVehicle(kind, ta, sv, opts); vehicles.push(v); return v; }
  function makeVehicle(kind, ta, sv, opts = {}) {
    const v = {
      id: 'GV' + (++serial), kind, ta, sv, legs: [], li: 0, s: 0, v: 0, x: 0, z: 0, h: 0,
      state: 'idle', t: 0, vmax: (VEH[kind === 'train' ? 'tug' : kind] || VEH.tug).v || 6, scale: sv && sv.scale ? sv.scale : 1,
      blocked: 0, slot: null, anim: { lift: 0, ramp: 0, hose: 0, pivot: 0, doors: 0, box: 0 }, carts: [], load: 0, ...opts,
    };
    if (kind === 'train') v.carts = [0, 0];
    return v;
  }
  const _q = {};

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
    const oz = standOriginZ(s, p.type), P = planFor(s, p.type, oz, C, p.visit || 'full');
    const ta = { plane: p, id: p.id, stand: s, type: p.type, P, tag: s.id + '|' + p.type + '|', t: 0, items: P.items.map((q) => ({ ...q, on: false })), done: {}, ready: false,
      bags: { down: 0, up: 0, nDown: 0, nUp: 0 }, veh: {}, by: {}, workers: [], pushReq: false, wantTug: false, push: null, cleared: false, gone: false };
    // השירותים לפי הסדר: wait — מחכה, way — הכלי בדרך, work — עובד, done — גמר. left — הכלי כבר יצא מהעמדה
    ta.list = [...P.order, ...(P.svc.push ? ['push'] : [])].map((key) => (ta.by[key] = { key, sv: P.svc[key], state: 'wait', t0: null, t1: null, v: null, left: false }));
    tas.set(p.id, ta);
    stats.turnarounds++;
    G.job.adopt(ta);
    G.bags.plan(ta);
    if (!(elapsed > 0)) return;
    // מטוס שכבר חונה בהתחלה: הסבב מתחיל באמצע — מה שכבר היה צריך לעבוד, מופיע במקום ועובד
    ta.t = elapsed; ta.placed = true;
    for (const it of ta.items) it.on = true;
    for (const q of ta.list) {
      const sv = q.sv; if (q.key === 'push' || (sv.ext && elapsed < sv.end)) continue;
      if (elapsed >= sv.end) { q.state = 'done'; q.left = true; q.t0 = sv.at; q.t1 = sv.end; ta.done[q.key] = true; }
      else if (elapsed >= sv.at + 2 && sv.pre.every((a) => ta.done[a])) placeWorking(ta, q, elapsed - sv.at);
    }
    if (ta.done.load && ta.done.belt === undefined && ta.by.belt && !ta.by.belt.v) { ta.done.belt = true; ta.by.belt.state = 'done'; ta.by.belt.left = true; }
    G.bags.resume(ta, elapsed);
  }
  const fromHall = (ta, key) => key === 'load' && !!ta.P.svc.load.from;   // הרכבת יוצאת ממפרץ באולם המיון
  // ---------- הסדרן ----------
  let cityT = 0;
  function dispatchAll() {
    const list = [];
    for (const ta of tas.values()) {
      if (ta.gone || (ta.plane.phase !== 'parked' && ta.plane.phase !== 'docking')) continue;
      if (ta.wantTug && ta.by.push.sv.pre.every((a) => ta.by[a].left) && tugTime(ta)) list.push({ ta, q: ta.by.push, late: 400 + G.simT - ta.tReq + (ta.by.push.first ? 2000 : 0) });
      for (const q of ta.list) {
        if (q.state !== 'wait' || q.key === 'push' || q.sv.ext || (ta.player && ta.player.name === q.key)) continue;
        const lead = leadOf(ta, q); if ((!q.first && ta.t < q.sv.at - lead) || !preOk(ta, q)) continue;
        list.push({ ta, q, late: ta.t - q.sv.at + (q.sv.long ? 60 : 0) + (ta.t > ta.P.D - 90 ? 200 : 0) + (q.first ? 2000 : 0) });
      }
    }
    list.sort((a, b) => b.late - a.late || (a.ta.id < b.ta.id ? -1 : 1));
    const held = new Set();   // סוג כלי שמחכה לו מי שקיבל עדיפות (prefer): לא נותנים אותו בינתיים לאחרים
    for (const { ta, q } of list) {
      if (!q.first && held.has(q.sv.kind)) continue;
      const ok = q.key === 'push' ? G.push.sendTug(ta) : send(ta, q); if (ok) continue;
      if (q.first) held.add(q.sv.kind); if (q.key === 'push') stats.short++;
    }
  }
  /** כמה שניות לפני הזמן צריך לצאת: הדרך מהחניון הקרוב */
  function leadOf(ta, q) {
    const x = q.sv.xl; if (fromHall(ta, q.key)) return (Math.abs(x - C.bagDoor.x) + 130) / 5.6 + 8;
    let best = 1e9; for (const s of G.depot.slots) if (s.kind === q.sv.kind && !s.busy && G.depot.fits(s, ta.stand)) best = Math.min(best, G.depot.etaOf(s, x));
    return best > 1e8 ? 40 : best;
  }
  /** מי שלפניו בתור כבר גמר ויצא, ומי שנשאר כל הסבב כבר במקום. יוצאים רק אז: כלי שמחכה על הכביש חוסם את כולם */
  const arrived = (A) => A.state === 'work' || A.state === 'done' || !!(A.v && A.v.trip && G.road.left(A.v) < 30);
  function preOk(ta, q) {
    for (const a of q.sv.after) if (!arrived(ta.by[a])) return false;
for (const a of q.sv.pre) { const A = ta.by[a]; if (!A.left && !(ta.player && ta.player.name === a)) return false; }
    return true;
  }
  const leftOf = (ta, q) => { const v = q.v, sv = q.sv; if (!v) return sv.dur; if (q.key === 'unload') return (ta.bags.nDown - ta.bags.down) * 2.2 + 4; if (q.key === 'load') return (ta.bags.nUp - ta.bags.up) * 2.2 + 4; if (sv.long) return Math.max(0, sv.end - ta.t); return Math.max(0, sv.dur - v.t); };
  const tugTime = (ta) => remain(ta) < (Math.min(...G.depot.slots.filter((s) => s.kind === 'push' && G.depot.fits(s, ta.stand)).map((s) => G.depot.etaOf(s, ta.stand.x))) + 12);
  /** הערכה: בעוד כמה שניות כל השירותים ייגמרו */
  function remain(ta) {
    let r = Math.max(0, ta.P.D - 10 - ta.t);
    for (const q of ta.list) { if (q.key === 'push' || q.state === 'done') continue; const sv = q.sv; if (q.key === 'belt' || q.key === 'stairs') continue; r = Math.max(r, q.state === 'work' ? leftOf(ta, q) : q.state === 'way' ? 15 + sv.dur : Math.max(0, sv.at - ta.t) + 30 + (sv.long ? 0 : sv.dur)); }
    return r;
  }
  function send(ta, q) {
    const sv = q.sv, name = q.key, hall = fromHall(ta, name);
    if (hall && !G.bags.canLeave(ta)) return false;   // עוד לא כל המזוודות על העגלות
    const at = G.simT + (q.first ? 0 : Math.max(0, sv.at - ta.t - leadOf(ta, q))), foot = footOf(sv.kind, sv.pos.x, sv.pos.z, sv.pos.h, sv.scale || 1);
    // הכלי הפנוי הקרוב שיש לו דרך פנויה; אם הדרך שלו עמוסה — מנסים גם את הבא אחריו (בדרך כלל מהחניון השני)
    const pool = hall ? [null] : G.depot.near(sv.kind, sv.xl, ta.stand); if (!pool.length) { stats.short++; return false; }
    const tries = hall ? pool : [pool[0], pool.find((s) => s.yard !== pool[0].yard)].filter(Boolean);
    for (const slot of tries) {
      const v = makeVehicle(sv.kind, ta, sv, { name, slot });
      if (!G.road.go(v, G.depot.toStand(sv.kind, slot, sv, hall ? G.bags.fromOf(ta) : null), () => startWork(ta, name, v), { at, foot, max: q.first ? 150 : 60 })) { v.fail = 1; continue; }
      vehicles.push(v); if (slot) slot.busy = 1; v.state = 'drive'; G.road.step(v, 0); place0(v);
      ta.veh[name] = v; q.v = v; q.state = 'way'; q.t0 = ta.t; q.left = false;
      if (name === 'load') G.bags.loaded(ta, v);
      return true;
    }
    return false;
  }
  // עד שעת היציאה הכלי עומד במקום שלו
  function place0(v) { const g = v.trip.L[0], p = g.path[0]; v.x = p.x; v.z = p.z; v.h = g.rev ? (p.h + Math.PI) % (Math.PI * 2) : p.h; }
  // מצב התחלתי: הכלי כבר במקום ועובד
  function placeWorking(ta, q, into) {
    const sv = q.sv, name = q.key, hall = fromHall(ta, name);
    const slot = hall ? null : G.depot.near(sv.kind, sv.xl, ta.stand)[0]; if (!hall && !slot) return; if (slot) slot.busy = 1;
    const v = newVehicle(sv.kind, ta, sv, { name, slot });
    ta.veh[name] = v; q.v = v; q.t0 = sv.at;
    if (hall) v.bay = ta.bay ? ta.bay.k : null;
    if (sv.kind === 'train') G.bags.placed(ta, v, into);
    startWork(ta, name, v, into);
  }
  function startWork(ta, name, v, into) {
    const q = ta.by[name], sv = v.sv;
    v.x = sv.pos.x; v.z = sv.pos.z; v.h = sv.pos.h;
    if (ta.gone) { leave(ta, name, v); return; }
    v.state = 'work'; v.t = into || 0; v.trail = null; q.state = 'work'; q.tw = ta.t;
    if (into > 8) { v.anim.lift = 1; v.anim.ramp = 1; v.anim.hose = 1; v.anim.doors = 1; }
    // העובדים של הכלי (יורדים מהתא)
    const S = SERVICES[v.kind];
    v.crew = S && S.crew ? S.crew(G, v) : [];
  }
  /** השירות גמור (גם כשהשחקן עשה אותו) */
  function finish(ta, name) { ta.done[name] = true; const q = ta.by[name]; if (q) { q.state = 'done'; q.t1 = ta.t; if (!q.v) q.left = true; } }
  function leave(ta, name, v) {
    for (const w of v.crew || []) w.gone = true;
    v.crew = []; v.anim.hose = 0; v.lowering = false; finish(ta, name); v.state = 'leave'; depart(ta, name, v);
  }
  /** יציאה מהעמדה: מתכננים דרך הביתה; אם הכול עמוס — מנסים שוב (sim.step) */
  function depart(ta, name, v) {
    if (onward(ta, name, v)) return true;
    const q = ta.by[name], sv = v.sv, H = sv.home ? G.bags.homeOf(ta, v) : null, hall = H && H.pts;
    const ok = G.road.go(v, G.depot.toHome(v.kind, v.slot, sv, hall, H && H.exit ? H : null), () => { if (sv.toDoor && !H) G.bags.delivered(ta, false, null); v.state = 'gone'; }, { max: 120 });
    if (ok) { v.state = 'leave'; v.onGo = () => { q.left = true; }; if (H && H.exit) v.onStop = () => { G.bags.delivered(ta, false, v); }; }
    return ok;
  }
  // ישר למטוס הבא שצריך אותו, בלי לחזור לחניון. אחרי כמה מטוסים חוזרים למלא
  const RUNS = { fuel: 3, cater: 2, clean: 3, water: 5, lav: 5, crew: 3 };
  function onward(ta, name, v) {
    const sv = v.sv; if (!RUNS[v.kind] || (v.runs || 0) + 1 >= RUNS[v.kind] || !v.slot) return false;
    let best = null;
    for (const tb of tas.values()) {
      const q = tb.by[name]; if (!q || tb === ta || tb.gone || !tb.stand.ga !== !ta.stand.ga || q.state !== 'wait' || (q.sv.scale || 1) !== v.scale || (tb.player && tb.player.name === name) || (tb.plane.phase !== 'parked' && tb.plane.phase !== 'docking')) continue;
      const eta = Math.abs(q.sv.xl - sv.xl) / 6 + 22; if (tb.t < q.sv.at - eta || !preOk(tb, q)) continue;
      const late = tb.t - q.sv.at - Math.abs(q.sv.xl - sv.xl) / 8; if (!best || late > best.late) best = { tb, q, late };
    }
    if (!best) return false; const { tb, q } = best, s2 = q.sv;
    if (!G.road.go(v, G.depot.between(v.kind, sv, s2), () => startWork(tb, name, v), { max: 25, foot: footOf(v.kind, s2.pos.x, s2.pos.z, s2.pos.h, s2.scale || 1) })) return false;
    const old = ta.by[name]; v.runs = (v.runs || 0) + 1; v.state = 'drive'; if (ta.veh[name] === v) ta.veh[name] = null;
    v.onGo = () => { old.left = true; }; v.ta = tb; v.sv = s2; v.scale = s2.scale || 1; tb.veh[name] = v; q.v = v; q.state = 'way'; q.t0 = tb.t; q.left = false; stats.direct++; return true;
  }
  /** ביטול נסיעה שעוד לא התחילה (מטוס צריך את הדרך): הסדרן / הכלי ינסו שוב */
  function cancel(v) {
    if (v.state === 'push') { G.road.drop(v); v.again = G.simT + 1.5; return true; }        // הגורר עוד דוחף — יתכנן שוב את הדרך הביתה
    if (v.state === 'drive' && v.ta && v.slot && !v.runs && v.name !== 'load') { const ta = v.ta, q = ta.by[v.name]; G.road.drop(v); ta.veh[v.name] = null; q.v = null; q.state = 'wait'; q.t0 = null; v.ta = null; v.state = 'gone'; stats.cancels++; if (v.name === 'push') { ta.push = null; ta.wantTug = true; } return true; }
    if (v.state === 'leave' && v.ta && v.name !== 'push') { G.road.drop(v); v.onGo = null; v.again = G.simT + 0.5; stats.cancels++; return true; }
    return false;
  }
  /** השחקן לקח את השירות לפני שהכלי יצא מהחניון */
  function recall(ta, name, v) { const q = ta.by[name]; ta.veh[name] = null; if (q) { q.v = null; q.state = 'wait'; } G.road.drop(v); v.ta = null; v.state = 'gone'; }

  // ---------- עדכון ----------
  function update(dt, planes) {
    G.simT += dt; G.dt = dt;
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
    G.bags.tick(planes); G.tow.tick(planes);
    G.road.begin(planes);
    for (const ta of tas.values()) stepTA(ta, dt);
    if (G.simT >= cityT) { cityT = G.simT + 0.5; dispatchAll(); }
    for (const v of vehicles) {
      if (G.tow.step(v, dt) || G.push.step(v, dt)) continue;
      if (v.trip) { const was = v.trip.tt; G.road.step(v, dt); if (v.onGo && (!v.trip || v.trip.tt > 2.5)) { v.onGo(); v.onGo = null; } void was; }
      else if (v.state === 'leave' && !(v.again > G.simT)) { v.again = G.simT + 0.5; if (v.ta) depart(v.ta, v.name, v); }
      else if (v.state === 'work') stepWork(v, dt);
    }
    for (const w of workers) {
      if (w.wait > 0) { w.wait -= dt; if (w.wait <= 0) { w.wait = 0; const f = w.waitFn; w.waitFn = null; w.pose = 'stand'; if (f) f(w); } }
      stepWorker(w, dt);
      if (w.attach) { const v = w.attach, c = Math.cos(v.h), s = Math.sin(v.h), R = SERVICES[v.kind]; w.x = v.x + w.ax * c - w.az * s; w.z = v.z + w.ax * s + w.az * c; w.h = v.h; w.y = R.ride ? R.ride(v, w) : 0; if (v.state !== 'work') w.gone = true; }
    }
    // מנקים
    for (let i = vehicles.length - 1; i >= 0; i--) {
      const v = vehicles[i];
      if (v.state === 'gone') { G.road.drop(v); if (v.slot) v.slot.busy = 0; if (v.ta && v.ta.veh[v.name] === v) v.ta.veh[v.name] = null; vehicles.splice(i, 1); }
    }
    for (let i = workers.length - 1; i >= 0; i--) if (workers[i].gone) workers.splice(i, 1);
    for (const ta of tas.values()) if (ta.gone && !Object.values(ta.veh).some(Boolean) && !ta.workers.some((w) => !w.gone)) tas.delete(ta.id);
  }

  function stepTA(ta, dt) {
    if (ta.gone) return;
    const p = ta.plane;
    if (p.phase === 'parked' || p.phase === 'docking') ta.t += dt;
    if (!ta.placed && ta.t > 1.5) { ta.placed = true; G.ramp.placeItems(ta); }
    let busy = false;
    for (const q of ta.list) {
      if (q.key === 'push') continue;
      if (q.sv.ext) { if (q.state === 'wait' && ta.t >= q.sv.at) { q.state = 'work'; q.t0 = ta.t; } else if (q.state === 'work' && ta.t >= q.sv.end) finish(ta, q.key); if (q.state !== 'done') busy = true; continue; }
      if (q.state !== 'done') busy = true;
      const v = q.v; if (q.state !== 'work' || !v || v.state !== 'work') continue;
      const S = SERVICES[v.kind];
      if (!(S.done ? S.done(ta, q.sv, v, G) : v.t >= q.sv.dur)) continue;
      if (S.lower) {   // קודם מורידים את התא / המסוע
        if (!v.lowering) { v.lowering = true; continue; }
        if (v.anim[S.lower] > 0.001) continue;
      }
      if (S.finished) S.finished(G);
      leave(ta, q.key, v);
    }
    // מוכן לדחיפה: כל השירותים גמרו, והזמן עבר
    if (!ta.ready && !busy && ta.t >= ta.P.D - 10) { ta.ready = true; stats.turns++; }
  }
  function stepWork(v, dt) {
    v.t += dt;
    const up = (k, rate) => { v.anim[k] = v.lowering ? Math.max(0, v.anim[k] - rate * dt) : Math.min(1, v.anim[k] + rate * dt); };
    const S = SERVICES[v.kind];
    if (S && S.step) S.step(G, v, dt, up);
  }
  function ready(p) { const ta = tas.get(p.id); return !ta || ta.ready; }
  /** לוח הטיסות: בעוד כמה שניות הסבב בעמדה צפוי להיגמר (0 — מוכן) */
  function readyIn(p) { const ta = tas.get(p.id); if (!ta || ta.ready) return 0; return Math.max(2, remain(ta)); }
  /** הסבב של מטוס (החוזה, BRIEF.md סעיף 4): { flight, stand, t, dwell, ready, services: [{ key, he, t0, t1, state }] } או null */
  function turn(id) {
    const ta = tas.get(id); if (!ta) return null;
    return { flight: G.flightOf ? G.flightOf(id) : null, stand: ta.stand.id, t: r1(ta.t), dwell: ta.P.D, ready: ta.ready, left: Math.round(ta.ready ? 0 : remain(ta)),
      services: ta.list.map((q) => ({ key: q.key, he: q.sv.he, t0: q.t0 == null ? null : Math.round(q.t0), t1: q.t1 == null ? null : Math.round(q.t1), at: q.sv.at == null ? null : q.sv.at, state: q.state, player: !!(ta.player && ta.player.name === q.key), ...(q.sv.ext ? { ext: true } : null) })) };
  }

  /** המגדל / השחקן: "קודם דלק לשער 4" — השירות הזה נשלח לפני כל האחרים, וגם לפני הזמן שלו. בלי key — כל מה שעוד לא יצא לדרך למטוס הזה.
   *  מחזיר { ok, n — כמה שירותים קודמו, wait — למי הם עוד מחכים (שירותים שחוסמים אותם ליד המטוס) } */
  function prefer(id, key) {
    const ta = tas.get(id), out = { ok: false, n: 0, wait: [] }; if (!ta || ta.gone) return out;
    for (const q of ta.list) if (q.state === 'wait' && !q.sv.ext && (!key || q.key === key)) { if (q.key === 'push') { if (!ta.ready) continue; requestTug(ta); } q.first = true; out.n++; spare(ta, q); for (const a of q.sv.pre) if (!ta.by[a].left) out.wait.push(ta.by[a].sv.he); }
    out.ok = out.n > 0; return out;
  }
  /** אין כלי פנוי: לוקחים אחד שכבר הובטח למטוס אחר ועוד לא יצא מהמגרש (המטוס ההוא יקבל את הבא) */
  function spare(ta, q) {
    const kind = q.sv.kind; if (G.depot.near(kind, q.sv.xl, ta.stand).length) return;
    let b = null; for (const v of vehicles) if (v.kind === kind && v.state === 'drive' && v.trip && v.trip.tt < -1 && v.slot && v.ta && v.ta !== ta && G.depot.fits({ ...v.slot, busy: 0 }, ta.stand) && !v.ta.by[v.name].first && (!b || v.trip.tt < b.trip.tt)) b = v;
    if (b) cancel(b);
  }
  const requestTug = (ta) => G.push.requestPush(ta.plane);

  // ---------- ציור: מה יש בעולם עכשיו ----------
  const _carts = [];
  /** visit(cb): cb(type, data) לכל דבר שצריך לצייר. type: 'veh' | 'cart' | 'item' | 'worker' | 'bag' | 'hose' */
  function visit(cb) {
    // חונים בחניון
    for (const s of G.depot.slots) if (!s.busy) {
      if (!s.still) {   // לא זזים, ולכן נבנים פעם אחת; parked — הציור מדלג על מעקב התנועה
        s.still = [{ type: 'veh', kind: s.kind === 'train' ? 'tug' : s.kind, x: s.x, z: s.z, h: s.h, anim: null, scale: s.scale || 1, parked: true }];
        if (s.kind === 'train') { const bx = -Math.sin(s.h), bz = Math.cos(s.h); for (let k = 0; k < 2; k++) { const d = VEH.tug.L / 2 + 0.6 + VEH.cart.L / 2 + k * (VEH.cart.L + VEH.cart.gap); s.still.push({ type: 'cart', x: s.x + bx * d, z: s.z + bz * d, h: s.h, load: 0, parked: true }); } }
      }
      for (const q of s.still) cb(q.type, q);
    }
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
    for (const w of workers) if (!w.gone && !w.hide) cb('worker', workerPose(w));
  }
  function workerPose(w) {
    let y = w.y || 0;
    if (w.stairs && (w.pose === 'walk' || w.pose === 'climb')) {   // על המדרגות: הגובה יורד/עולה בין הדלת לרגל המדרגות
      const S = w.stairs, k = Math.max(0, Math.min(1, (w.x - S.x1) / ((S.x0 - S.x1) || 1)));
      y = S.y0 * k;
    }
    return { id: w.id, role: w.role, x: w.x, y, z: w.z, h: w.h, pose: w.pose, t: w.t + w.ph, look: w.look || 0, airline: w.airline, vest: w.vest };
  }

  G.bags = createBags(G);
  G.road = createRoad(G);
  G.depot = createDepot(G);
  G.ramp = createRamp(G);
  G.push = createPush(G);
  G.tow = createParkTow(G);
  G.job = createJob(G);

  return {
    update(dt, planes) {
      G.planes = planes;
      update(dt, planes);
    },
    you(o) { G.you = o; },   // השחקן: { ok, x, z, h, car } — הכלים עוצרים לפניו (road.js · follow)
    ready, readyIn, requestPush: G.push.requestPush, pushReady: G.push.pushReady, noseClear: G.push.noseClear, parkHook: G.tow.hook, parkClear: G.tow.clear, clearFor: G.road.clearFor, taxiCap: G.road.taxiCap, turn, prefer, visit, C, depot: G.depot.slots, yard: DL.yard, get _road() { return G.road; }, get _G() { return G; },
    /** ops: מזהה המטוס ← מספר הטיסה היוצאת (ללוח) */
    setFlightOf(f) { G.flightOf = f; }, turns: () => [...tas.keys()],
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
        stands: [...tas.values()].map((ta) => ({ stand: ta.stand.id, plane: ta.id, t: r1(ta.t), ready: ta.ready, done: Object.keys(ta.done).sort(), bags: [ta.bags.down, ta.bags.up, Math.max(ta.bags.nDown, ta.bags.nUp)], items: ta.items.filter((i) => i.on).length })),
        workers: workers.length,
      };
    },
    /** לבדיקות: כלים שנכנסו למטוס על הקרקע (גוף או כנף) או לכלי אחר — רשימת הפרות */
    audit(planes = G.planes) {
      const bad = [], V = vehicles.filter((v) => v.state !== 'gone').map((v) => ({ v, R: G.road.rectsOf(v) }));
      const on = planes.filter((p) => p.phase !== 'gone' && p.y - L.ground < 4).map((p) => ({ p, P: polysOf(p.type).map((q) => placePoly(q, p.nx, p.nz, p.heading)) }));
      const say = (v, o, hit) => bad.push({ v: v.kind + ':' + (v.name || ''), state: v.state, hit, with: o, x: r1(v.x), z: r1(v.z) });
      for (let i = 0; i < V.length; i++) {
        const { v, R } = V[i];
        for (const { p, P } of on) { if (v.kind === 'push' && v.ta && v.ta.plane === p) continue; const k = P.findIndex((q) => R.some((r) => polyHit(q, r, -0.15))); if (k >= 0) say(v, p.id + ' ' + p.phase, k ? 'כנף' : 'גוף'); }
        for (let j = i + 1; j < V.length; j++) { if (Math.hypot(v.x - V[j].v.x, v.z - V[j].v.z) > 24) continue; if (R.some((r) => V[j].R.some((q) => polyHit(q, r, -0.12)))) say(v, V[j].v.kind + ':' + V[j].v.name + ':' + V[j].v.state, 'כלי'); }
      }
      return bad;
    },
    /** לבדיקות: כל הכלים והעובדים עם המיקום */
    debug() {
      return {
        vehicles: vehicles.map((v) => ({ id: v.id, kind: v.kind, name: v.name, state: v.state, x: v.x, z: v.z, h: v.h, stand: v.ta ? v.ta.stand.id : null, plane: v.ta ? v.ta.id : null, why: v.why || null, no: v.trip ? (v.trip.tt < 0 ? 'יוצא בעוד ' + Math.round(-v.trip.tt) : null) : v.no || null, blocked: v.blocked || 0, v: v.v, L: (VEH[v.kind] || VEH.tug).L * (v.scale || 1), W: (VEH[v.kind] || VEH.tug).W, anim: { ...v.anim }, carts: v.carts.slice(), flying: v.flying ? v.flying.length : 0 })),
        workers: workers.map((w) => ({ role: w.role, x: w.x, z: w.z, y: w.y || 0, pose: w.pose })),
        items: [...tas.values()].reduce((n, ta) => n + ta.items.filter((i) => i.on).length, 0),
      };
    },
  };
}
