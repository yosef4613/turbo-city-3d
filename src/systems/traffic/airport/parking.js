// חניון המטוסים שמדרום למסלול (189): מי חונה בכל עמדה, והמטוסים שעוברים בינו לבין השערים. קוד טהור (הציור ב-park_draw.js, הגוררים ב-park_moves.js).
// בלי תנועה — אפס עבודה בצעד. כל 4–6 דקות מטוס אחד עובר, לסירוגין:
//   מהשער לחניון: ops דוחף אותו מהשער אל ציר ההסעה (hooks.send), ובסוף הדחיפה מוסר אותו (take). גורר נקשר לפני האף ומושך:
//     הציר מערבה → הדרך ההיקפית סביב הקצה המערבי של המסלול → ציר החניון → העמדה.
//   מהחניון לשער: גורר דוחף לאחור אל ציר החניון, המנועים מתניעים, מזרחה → סביב הקצה המזרחי → ציר ההסעה → השער (hooks.toStand).
// אף מטוס לא חוצה את המסלול. בשני הקצוות יש קו המתנה (RING): מחכים רק אם נוחת (מערב) או ממריא (מזרח) יעבור מעל בזמן המעבר; אחרי הקו לא עוצרים.
// הפריסה והמסלולים: shared/airfield_ext.js. התנועה חד־סטרית, ולכן אין שניים זה מול זה.
//
// createParking({ ctx, root, layout, fleet, hooks }) →
//   update(dt) · frame(cam, night, t) · dispose() · planes() — כולם ; movers() — רק מי שבתנועה (ops רואה אותם דרך זה) ; stands() ; freeFor(type) ; snapshot()
//   take(p)          — מטוס של ops שעומד על ציר ההסעה (אחרי הדחיפה, האף מערבה) נכנס לניהול החניון. false — אין לו עמדה
//   give(filter)     — סוג, או פונקציה על מטוס, או כלום: מוציא מטוס אל עמדה פנויה של ops. מחזיר את המטוס או null
//   settle()         — כל מי שבתנועה מסיים מיד (תחילת משמרת במגדל, מאחורי מסך מושחר)
//   auto             — true: החניון מתזמן לבד. 184 יכול לכבות ולקרוא ל-give ול-take לפי לוח הטיסות
// hooks (ops.parkHooks): planes() — המטוסים של ops ; skyClear(side, sec) — ‏'w' / 'e': אף מטוס לא עובר מעל הדרך ההיקפית ב-sec השניות הקרובות ; joinClear(p) — אפשר להיכנס לציר ממזרח: ops קודמים, ויש מקום ;
//   standFree(type, p) → עמדה פנויה או null ; reserve(stand, p) / release(stand, p) ; toStand(p, stand) — הגיע, ops מקבל אותו ;
//   send(fits) → מטוס שיוצא עכשיו מהשער אל החניון, או null ; clearFor(p) — אין כלי שירות בדרך ; busy() — לא מתחילים עכשיו (משמרת, סרט הפתיחה)
//
// השלבים של מטוס בחניון: parked · p_call (מחכה לגורר) · p_push · p_start · p_taxi · p_ring (עובר את הקצה) · taxi_in (כבר בצד של הטרמינל, בדרך לשער)
//   ובכניסה: start (על הציר, הגורר נקשר) · taxi_out (נגרר אל קו ההמתנה) · p_ring · p_in. ‏p.cross — אחרי הקו, לא עוצרים
import { PLANE_INFO, filletPath, sampleAt, standOriginZ, PASSENGER_AIRLINES, CARGO_AIRLINES } from './layout.js';
import { PARK, RING, PARK_STANDS, parkPose, parkIn, parkPush, parkOut } from '../../../shared/airfield_ext.js';
import { createTug, hitch } from './park_moves.js';
import { createParkDraw } from './park_draw.js';

const TAU = Math.PI * 2, wrapA = (a) => ((a % TAU) + TAU) % TAU, dAng = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const TAXI_V = 12.5, TOW_V = 10, TURN_V = 4.5, DEC = 1.1, FREE0 = ['P04', 'P19', 'P28', 'P42'];
const CARGO_T = new Set(['AC-CG-01', 'AC-HC-01', 'AC-TB-01']), OFF = { nav: false, beacon: false, strobe: false, landing: false, taxi: false };
const FILL = { 'AC-NB-01': 1.5, 'AC-RJ-01': 1, 'AC-QJ-01': 1.1, 'AC-TP-01': 0.8, 'AC-TB-01': 0.6, 'AC-MW-01': 1.2, 'AC-XW-01': 1.2, 'AC-LG-01': 1, 'AC-XG-01': 1, 'AC-CG-01': 0.8, 'AC-HC-01': 1 };
const r1 = (x) => Math.round(x * 10) / 10;

export function createParking({ ctx = null, root = null, layout, fleet, hooks }) {
  const L = layout, T = L.taxi, R = L.runway, gY = L.ground + 0.07, rN = R.z - R.w / 2, WAKE = R.w / 2 + 8; // WAKE — רצועת המעוף: מי שהזנב שלו בתוכה עוד לא עבר
  const rng = ctx && ctx.rng ? ctx.rng('airport-park') : mulberry(11), rand = () => (typeof rng === 'function' ? rng() : rng.next());
  const S = PARK_STANDS, at = new Map(), all = [], moving = [];   // at: עמדה → המטוס (גם כשהיא שמורה למי שבדרך)
  const stats = { in: 0, out: 0, holds: 0 }, none = [];
  let simT = 0, next = 75 + rand() * 50, turn = 'in', due = 0, serial = 0, incoming = null, dirty = true, auto = true;

  // ---------- המצב ההתחלתי: 42 מטוסים, כל הסוגים וכל החברות, ואין שניים דומים זה ליד זה ----------
  const nT = {}, nA = {};
  const least = (list, n, w) => { let b = null, m = 1e9; for (const t of list) { const k = ((n[t] || 0) + rand() * 0.5) / (w ? w[t] : 1); if (k < m) { m = k; b = t; } } n[b] = (n[b] || 0) + 1; return b; };
  let prev = null;
  for (const s of S) {
    if (FREE0.includes(s.id)) { prev = null; continue; }
    const list = s.types.filter((t) => t !== 'AC-HC-01' || s.cls === 'F'), type = s.cls === 'F' ? 'AC-HC-01' : least(list.filter((t) => !prev || t !== prev.type), nT, FILL);
    const pool = CARGO_T.has(type) ? CARGO_AIRLINES : PASSENGER_AIRLINES, air = least(pool.filter((a) => !prev || !String(prev.livery).startsWith(a)), nA);
    const id = (fleet && fleet.liveries ? fleet.liveries() : []).find((x) => String(x).split(':')[0] === air) || air + ':0';
    const p = { id: 'PK' + (++serial), type, info: PLANE_INFO[type], livery: id, h: null, phase: 'parked', t0: -600 - rand() * 3000, stand: s, rev: false, lights: OFF, v: 0, s: 0, path: null, pitch: 0, roll: 0, gear: 1, vx: 0, vyw: 0, vz: 0, t: 0,
      svc: PARK.svc.includes(s.id), cov: false };
    p.cov = !p.svc && rand() < 0.42; place(p); at.set(s.id, p); all.push(p); prev = p;
  }
  function place(p) { const q = parkPose(p.stand, p.info); p.x = q.x; p.z = q.z; p.nx = q.nx; p.nz = q.nz; p.heading = q.heading; p.y = gY; p.v = 0; p.phase = 'parked'; p.lights = OFF; }

  // ---------- עמדות ----------
  const freeFor = (type) => S.filter((s) => !at.has(s.id) && s.types.includes(type));
  // הקטנה ביותר שמתאימה, ולא ליד מטוס זהה
  const pick = (type, livery) => freeFor(type).map((s) => ({ s, k: s.w + rand() * 4 + ([S[s.n - 2], S[s.n]].some((q) => { const o = q && at.get(q.id); return o && o.type === type && o.livery === livery; }) ? 30 : 0) })).sort((a, b) => a.k - b.k).map((q) => q.s)[0] || null;

  // ---------- הגוררים: אחד דוחף (גר בפינה של החניון), ואחד מביא מטוסים מהשערים ----------
  const H = PARK.head.z, others = () => (moving.length || hooks.planes().length ? [...moving, ...hooks.planes()].filter((q) => q.y < gY + 3 && !['parked', 'docking', 'undock', 'gone', 'p_call'].includes(q.phase)) : none);
  const N0 = PARK.tugN, south = PARK.service.z;
  const busy = (x) => moving.some((q) => q !== pusher.p && ((q.dir === 'in' && (q.phase === 'p_ring' || q.phase === 'p_in') && q.stand.x > x - 40 && q.x < x + 40 && x - q.nx < 280) || (q.dir === 'out' && Math.abs(q.z - PARK.lane) < 60 && ((q.phase === 'p_taxi' || (q.phase === 'p_start' && q.t > 8)) && q.x < x + 50 && x - q.nx < 280 || (q.phase === 'p_push' && Math.abs(q.x - x) < 110)))));
  const pusher = createTug([...PARK.tugs[0], 0], others, PARK.lane, busy), tower = createTug([N0.x, N0.z, Math.PI], others, PARK.lane, busy), tugs = [pusher, tower];
  let corner = 0; const SIDE = PARK.side;
  // הדרך שלפני האפים: בצפון z=3669.5, בדרום דרך השירות. מהפינה אל x
  const toHead = (x0, z0, s) => (s.h < 1 ? [[x0, z0], [x0, H]] : [[x0, z0], [x0, H], [SIDE[+(x0 > 1900)], H], [SIDE[+(x0 > 1900)], south]]);
  function callPusher(p) {
    const s = p.stand, off = hitch(p.info), line = s.h < 1 ? H : south, c = Math.cos(s.h), zT = p.nz - c * off;
    const pts = [...toHead(pusher.x, pusher.z, s), [s.x - Math.sign(s.x - pusher.x) * 9, line]];
    // פונים אל המטוס במקום, ומתקדמים אל גלגל האף
    pusher.drive([{ pts }, { pts: [[pts[pts.length - 1][0], line], [s.x, line + c * 0.3], [s.x, zT]], r: 2.5 }], () => { if (p.phase === 'p_call') pusher.hook(p, 'push'); }, p);
  }
  function sendHome(g, s, x, z) { // מהעמדה הריקה (או שלפני האף) אל הפינה הקרובה
    const c = s.x < 1900 ? 0 : 1, hx = PARK.tugs[c][0] + (c ? -6 : 6), hz = PARK.tugs[c][1], line = s.h < 1 ? H : south, side = SIDE[c];
    const path = s.h < 1 ? [[x, z], [s.x, line], [hx, line], [hx, hz]] : [[x, z], [s.x, line], [side, line], [side, H], [hx, H], [hx, hz]];
    g.drive([{ pts: path }]);
  }

  // ---------- תנועה ----------
  const tz = (p) => (p.info.span > 66 ? T.zH + 3 : T.zH), _q = {}, _a = {}, _b = {}, _c = {};
  const towards = (v, t, dt, acc, dec) => (t > v ? Math.min(t, v + acc * dt) : Math.max(t, v - dec * dt));
  const brake = (d) => Math.sqrt(Math.max(0, 2 * DEC * 0.8 * d));
  function start(p, phase) { p.phase = phase; p.t = 0; if (!moving.includes(p)) moving.push(p); if (p.h == null && fleet) p.h = fleet.add(p.type, p.livery); dirty = true; }
  function trail(p) {
    const q = sampleAt(p.path, p.s, _q); p.nx = q.x; p.nz = q.z;
    let dx = p.nx - p.x, dz = p.nz - p.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    p.x = p.nx - dx * p.info.mainZ; p.z = p.nz - dz * p.info.mainZ; p.heading = wrapA(Math.atan2(dx, -dz));
  }
  const nose = (p) => { p.nx = p.x + Math.sin(p.heading) * p.info.mainZ; p.nz = p.z - Math.cos(p.heading) * p.info.mainZ; };
  const me = { x: 0, y: 0, z: 0, ok: false };
  function seePlayer() { me.ok = false; try { const P = ctx && ctx.api ? ctx.api('player') : null; if (P && P.positionInto && P.positionInto(me) && Number.isFinite(me.x)) me.ok = Math.abs(me.y - gY) < 6; } catch { /* בלי שחקן */ } }
  // המהירות המותרת: פניות, סוף המסלול, השחקן לפני האף, ומטוסים אחרים (של החניון ושל ops)
  function target(p, vmax) {
    const P = p.path, s = p.s, end = P[P.length - 1].s, a = sampleAt(P, s, _a), b = sampleAt(P, s + 35, _b), c = sampleAt(P, s + 70, _c), turn = Math.max(Math.abs(dAng(a.h, b.h)), Math.abs(dAng(b.h, c.h)) * 0.7);
    let v = Math.min(turn > 0.35 ? TURN_V : turn > 0.12 ? (TURN_V + vmax) / 2 : vmax, brake(end - s - 0.3));
    const fx = Math.sin(p.heading), fz = -Math.cos(p.heading), lead = p.dir === 'in' ? 12 : 0;
    if (me.ok) { const dx = me.x - p.nx, dz = me.z - p.nz, f = dx * fx + dz * fz; if (f > -2 && f < 90 && Math.abs(dx * fz - dz * fx) < p.info.span / 2 + 3) v = Math.min(v, Math.max(0, (f - 14 - lead) * 0.3)); }
    for (const g of tugs) if (g.p !== p && g.mode === 'drive' && !p.cross) { const dx = g.x - p.nx, dz = g.z - p.nz, f = dx * fx + dz * fz; if (f > 0 && f < 90 && Math.abs(dx * fz - dz * fx) < 9) v = Math.min(v, brake(f - lead - 20)); }
    // מי שיוצא מהמסלול בקישור המזרחי נכנס לציר לפנינו
    if (p.dir === 'out' && p.crossed && p.nx > T.x1 + 50 && hooks.planes().some((q) => (q.phase === 'rollout' && q.x > T.x1 - 380) || (q.phase === 'taxi_in' && q.nz > T.zH + 4 && Math.abs(q.nx - T.x1) < 45))) v = Math.min(v, brake(p.nx - T.x1 - 58));
    for (const list of [moving, hooks.planes()]) for (const q of list) {
      if (q === p || q.y - gY > 30 || q.phase === 'gone' || q.phase === 'parked' || q.phase === 'docking' || q.phase === 'undock' || q.phase === 'p_call') continue;
      // מי שנדחף עומד להיכנס לציר שלפנינו: עוצרים לפני המקום שבו יעמוד
      const push = q.phase === 'pushback' || q.phase === 'p_push', same = q.phase === 'p_push' ? p.phase === 'p_in' : p.nz < rN && p.nz > T.z - 8;
      if (push && same && q.path) {
        const ex = q.path[q.path.length - 1].x, west = p.phase !== 'p_in', gap = (west ? p.nx - ex : ex - p.nx) - q.info.L * 0.6 - 24, to = west && p.dir === 'in' ? -1e9 : p.stand.x, clear = q.info.L * 0.5 + p.info.span * 0.5 + 10;
        if ((west ? p.nx > ex && to < ex + clear : p.nx < ex && to > ex - clear) ) v = Math.min(v, brake(gap));
      }
      const dx = q.x - p.nx, dz = q.z - p.nz, f = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx), need = 20 + lead + (q.info.L + p.info.L) * 0.35;
      if (f > 0 && f < need + 110 && side < (q.info.span + p.info.span) * 0.42) v = Math.min(v, brake(f - need));
    }
    return v;
  }
  // הציר של החניון פנוי לדחיפה: אף אחד לא עובר בו ולא נכנס לעמדה ליד
  function laneClear(p) {
    for (const q of moving) {
      if (q === p) continue;
      if (q.dir === 'in' && q.stand && (q.cross || q.phase === 'p_in') && q.stand.x > p.stand.x - 100 - q.info.span / 2 && q.nx < p.stand.x + 40) return false;
      if ((q.phase === 'p_push' || q.phase === 'p_start' || q.phase === 'p_taxi') && Math.abs(q.x - p.stand.x) < 190) return false;
    }
    return true;
  }
  /** הקצה של המסלול: עוצרים על הקו (p.sH) עד שאף אחד לא עומד לעבור מעל; p.cross דולק עד שהזנב יצא מהרצועה (p.sE), ובינתיים לא עוצרים */
  function ringStep(p, v) {
    if (p.crossed) return v;
    const inn = p.dir === 'in';
    if (!p.cross) {
      const d = p.sH - p.s, room = () => (inn ? !moving.some((q) => q !== p && q.dir === 'out' && ['p_push', 'p_start', 'p_taxi'].includes(q.phase) && q.x < 1160) : hooks.joinClear(p));
      if (d < 20 && hooks.skyClear(inn ? 'w' : 'e', inn ? 34 : 36) && room()) { p.cross = true; p.held = 0; p.phase = 'p_ring'; }
      else { if (p.v < 0.1 && d < 3) { if (!p.held) stats.holds++; p.held = (p.held || 0) + 1; } return Math.min(v, brake(d)); }
    }
    if (p.s > p.sE) { p.cross = false; p.crossed = true; p.phase = inn ? 'p_in' : 'taxi_in'; if (!inn) p.stand = p.gate; }
    return v;
  }
  // מהמקום שבו ops השאיר אותו (על הקו הצפוני או הדרומי) אל הקו הדרומי, רחוק מהזנבות שבשערים
  const inPath = (p) => { const z = tz(p), [a, ...rest] = parkIn(p.stand, p.info, [p.nx, p.nz], z), x = Math.max(p.nx - 90, RING.w + 80); return Math.abs(p.nz - z) < 0.5 || x > p.nx - 60 ? filletPath([a, ...rest], [0, 30, 30, 25, 0], 2) : filletPath([a, [p.nx - 25, p.nz], [x, z], ...rest], [0, 60, 60, 30, 30, 25, 0], 2); };
  const firstS = (path, ok) => { for (const q of path) if (ok(q)) return q.s; return path[path.length - 1].s; };
  function step(p, dt) {
    const I = p.info; p.t += dt;
    switch (p.phase) {
      case 'p_call': { // הגורר מגיע ונקשר; הציר פנוי
        p.lights = { ...OFF, nav: true, beacon: pusher.p === p };
        if (pusher.p === p && p.t > 6 && laneClear(p)) { p.phase = 'p_push'; p.t = 0; p.path = filletPath(parkPush(p.stand, I), 34, 1.5); p.s = 0; }
        else if (pusher.p !== p) p.t = Math.min(p.t, 1);
        break;
      }
      case 'p_push': {
        const end = p.path[p.path.length - 1].s; p.v = towards(p.v, Math.min(1.8, Math.sqrt(Math.max(0, 0.5 * (end - p.s)))), dt, 0.3, 0.4); p.s += p.v * dt;
        const q = sampleAt(p.path, p.s, _q); p.x = q.x; p.z = q.z; p.heading = wrapA(q.h + Math.PI); nose(p);
        if (p.s >= end - 0.05 && p.v < 0.05) { // הגורר מתנתק, מסתובב ונכנס דרך העמדה שהתפנתה
          p.phase = 'p_start'; p.t = 0; p.v = 0; p.heading = Math.PI / 2; p.z = PARK.lane; nose(p); const s = p.stand, c = Math.cos(s.h); at.delete(s.id); dirty = true;
          const x = pusher.x; pusher.p = null; corner = s.x < 1900 ? 0 : 1; const [hx, hz] = PARK.tugs[corner], side = SIDE[corner], line = s.h < 1 ? H : south;
          pusher.drive([{ pts: [[x, PARK.lane], [x + 5, PARK.lane]], rev: true }, { pts: [[x + 5, PARK.lane], [s.x, PARK.lane - c * 12], [s.x, line], ...(s.h < 1 ? [] : [[side, line], [side, H]]), ...(s.h < 1 ? [[hx, line]] : [[hx, H]]), [hx, hz]], r: 5 }]);
        }
        break;
      }
      case 'p_start': {
        p.v = 0; p.lights = { ...OFF, nav: true, beacon: true };
        if (p.t > 25) { const g = p.gate; p.phase = 'p_taxi'; p.t = 0; p.path = filletPath(parkOut(p.nx, g, standOriginZ(g, p.type), tz(p)), [0, 30, 30, 25, 0], 2); p.s = 0; p.sH = firstS(p.path, (q) => q.z <= RING.holdE.z && q.x > RING.e - 1); p.sE = firstS(p.path, (q) => q.z < R.z - WAKE && q.x > RING.e - 1) + I.L + I.noseZ; p.lights = { nav: true, beacon: true, strobe: false, landing: false, taxi: true }; }
        break;
      }
      case 'start': { // על ציר ההסעה, אחרי הדחיפה של ops: הגורר השני נקשר לפני האף
        p.v = 0; p.lights = { ...OFF, nav: true, beacon: true };
        if (tower.p === p) { if ((p.ht = (p.ht || 0) + dt) < 5) break; p.ht = 0;
          p.phase = 'taxi_out'; p.t = 0; p.path = inPath(p); p.s = 0;
          p.sH = firstS(p.path, (q) => q.x < RING.w + 20 && q.z >= RING.holdW.z); p.sE = firstS(p.path, (q) => q.x < RING.w + 1 && q.z > R.z + WAKE) + I.L + I.noseZ;
        } else if (tower.free()) { if (!p.called) { p.called = true; callTower(p); } else if (!p.hooking && p.t > 6) hookTower(p); }
        break;
      }
      case 'taxi_out': case 'p_ring': case 'p_in': case 'p_taxi': case 'taxi_in': {
        const inn = p.dir === 'in', end = p.path[p.path.length - 1].s; let v = ringStep(p, target(p, inn ? TOW_V : TAXI_V));
        if (!inn && p.phase === 'taxi_in' && p.nz < T.z - 4 && hooks.clearFor && !hooks.clearFor(p) && (p.jam = (p.jam || 0) + dt) < 60) v = 0;
        p.v = towards(p.v, v, dt, inn ? 0.45 : 0.7, DEC); p.s += p.v * dt; trail(p);
        if (p.s >= end - 0.3 && p.v < 0.08) { if (inn) arrive(p); else { moving.splice(moving.indexOf(p), 1); all.splice(all.indexOf(p), 1); p.v = 0; stats.out++; hooks.toStand(p, p.gate); } }
        break;
      }
      default: break;
    }
  }
  function arrive(p) {
    place(p); p.t0 = simT; p.dir = null; p.cross = false; p.crossed = false; stats.in++; moving.splice(moving.indexOf(p), 1);
    if (p.h != null && fleet) { fleet.remove(p.h); p.h = null; }
    if (tower.p === p) { tower.p = null; sendHome(tower, p.stand, tower.x, tower.z); }
    dirty = true;
  }

  // ---------- מי עובר ----------
  function callTower(p) { // הגורר המושך: מהמשטח שלו, לאורך השול הדרומי של הציר, ונסוג אל האף
    if (Math.hypot(tower.x - N0.x, tower.z - N0.z) > 3) tower.at(N0.x, N0.z, Math.PI);
    const zw = PARK.shoulder.z, nx = p.stand0.x + 44 - p.info.mainZ, xw = Math.max(nx - 46, RING.w + 60);
    p.towAt = nx; tower.drive([{ pts: [[N0.x, N0.z], [N0.x, zw], [xw, zw]], r: 6 }]);
  }
  function hookTower(p) { const o = hitch(p.info), zw = tower.z, x = tower.x, e = p.nx - o; tower.drive([{ pts: [[x, zw], [x + 8, zw], [e - 14, p.nz], [e, p.nz]], r: 10, rev: true }], () => tower.hook(p, 'pull'), p); p.hooking = true; }
  function take(p) {
    if (!p || moving.some((q) => q.dir === 'in')) return false;
    let s = incoming === p ? p.pstand : null; if (!s) { s = pick(p.type, p.livery); if (!s) return false; at.set(s.id, p); }
    if (incoming !== p) p.called = false; else incoming = null; p.stand0 = (p.called && p.stand0) || p.stand || { x: p.x - 44 }; p.stand = s; p.dir = 'in'; p.cross = p.crossed = false; p.hooking = false; p.cov = p.svc = false; p.owner = 'park'; if (!all.includes(p)) all.push(p); start(p, 'start'); return true;
  }
  function give(filter = null) {
    if (moving.some((q) => q.dir === 'out') || !pusher.free()) return null;
    const ok = typeof filter === 'function' ? filter : typeof filter === 'string' ? (q) => q.type === filter : () => true, c = all.filter((q) => q.phase === 'parked' && !q.cov && !q.svc && q.info.span < 70 && simT - q.t0 > 400 && ok(q)); for (const q of c) q.k = rand() * (q.info.L > 55 ? 1 : 0.7); c.sort((a, b) => b.k - a.k);
    for (const p of c) { const g = hooks.standFree(p.type, p); if (!g) continue; hooks.reserve(g, p); p.gate = g; p.jam = 0; p.dir = 'out'; p.cross = p.crossed = false; start(p, 'p_call'); callPusher(p); return p; }
    return null;
  }
  function trySend() {
    if (incoming || moving.some((q) => q.dir === 'in')) return false;
    const p = hooks.send((t) => freeFor(t).length > 0); if (!p) return false;
    p.pstand = pick(p.type, p.livery); at.set(p.pstand.id, p); p.stand0 = p.stand; incoming = p; p.called = false; return true;
  }
  function watchIncoming() { // המטוס עוד אצל ops: הגורר יוצא כשהדחיפה מתחילה. נעלם או המריא — העמדה משתחררת
    const p = incoming; if (!p) return;
    if (!p.called && (p.phase === 'undock' || p.phase === 'pushback') && tower.free()) { p.called = true; callTower(p); }
    if (!p.toPark || p.phase === 'gone') { at.delete(p.pstand.id); p.pstand = null; incoming = null; }
  }
  function schedule() {
    if (hooks.busy && hooks.busy()) { next = simT + 60; return; }
    // לפי התור; אין מועמד — הצד השני (עד שלושה יותר בצד אחד), ואם גם בו אין — עוד רגע. מי שהתעכב — הבא אחריו מתקרב
    if (!due) due = simT; const go = (k) => (k === 'out' ? !!give() : trySend()), other = turn === 'out' ? 'in' : 'out', lead = stats.out - stats.in;
    if (go(turn)) turn = other; else if (Math.abs(lead + (other === 'out' ? 1 : -1)) > 3 || !go(other)) { next = simT + 6; return; }
    next = Math.max(due + 215 + rand() * 60, simT + 60); due = 0;
  }
  function update(dt) {
    simT += dt;
    if (auto && simT >= next) schedule();
    if (!moving.length && !incoming && pusher.mode === 'idle' && tower.mode === 'idle') return;
    watchIncoming(); seePlayer();
    for (const p of moving.slice()) { const x = p.x, z = p.z; step(p, dt); p.vx = (p.x - x) / dt; p.vz = (p.z - z) / dt; }
    for (const g of tugs) g.step(dt);
  }
  function settle() {
    if (incoming) { incoming.toPark = false; watchIncoming(); }
    for (const p of moving.slice()) {
      if (p.dir === 'in') { p.cross = false; arrive(p); } else if (p.phase === 'taxi_in' || p.cross) { p.cross = false; moving.splice(moving.indexOf(p), 1); all.splice(all.indexOf(p), 1); stats.out++; hooks.toStand(p, p.gate); }
      else { if (!at.has(p.stand.id)) at.set(p.stand.id, p); hooks.release(p.gate, p); p.gate = null; p.dir = null; place(p); moving.splice(moving.indexOf(p), 1); if (p.h != null && fleet) { fleet.remove(p.h); p.h = null; } dirty = true; }
    }
    pusher.at(...PARK.tugs[corner], 0); tower.at(N0.x, N0.z, Math.PI); next = simT + 120;
  }

  const api = {
    update, take, give, settle, freeFor,
    get auto() { return auto; }, set auto(v) { auto = !!v; },
    movers: () => (moving.length ? moving : none), planes: () => all, tugs: () => tugs, tugOn: (g) => g.p,
    stands: () => S.map((s) => ({ id: s.id, n: s.n, x: s.x, z: s.zNose, h: s.h, cls: s.cls, plane: at.get(s.id) || null })),
    dirty: () => { const d = dirty; dirty = false; return d; },
    snapshot: () => ({ t: r1(simT), next: r1(next), turn, parked: all.filter((p) => p.phase === 'parked').length, free: S.filter((s) => !at.has(s.id)).map((s) => s.id), ...stats, incoming: incoming ? incoming.id : null,
      moving: moving.map((p) => ({ id: p.id, type: p.type, livery: String(p.livery), dir: p.dir, phase: p.phase, x: r1(p.x), z: r1(p.z), v: r1(p.v), cross: !!p.cross, to: p.dir === 'in' ? p.stand.id : p.gate && p.gate.id })), tugs: tugs.map((g) => [g.mode, r1(g.x), r1(g.z)]) }),
    frame() {}, dispose() {},
  };
  if (root) { const D = createParkDraw({ ctx, root, layout: L, fleet, parking: api }); api.frame = D.frame; api.dispose = D.dispose; api.draw = D; }
  return api;
}
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
