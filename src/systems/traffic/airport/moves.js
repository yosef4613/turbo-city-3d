// מעברים בין העמדות לחניון המטוסים (r10-flights, לפי הפריסה של 189 — shared/airfield_ext.js). קוד טהור, דטרמיניסטי.
// כשליש מהמטוסים: נחיתה → עמדה → פריקה → חניון (visit 'in'); ובמקומם באים מהחניון לעמדה, מעלים נוסעים וממריאים (visit 'out').
// הדרך ההיקפית חד־סטרית, ואף אחד לא חוצה את המסלול:
//   tow_out:  מהעמדה, ציר ההסעה מערבה, סביב הקצה המערבי (עצירה ב-holdW), ציר החניון מזרחה, אל העמדה בחניון → יורד מהרשימה (park.give)
//   park_push → park_start → tow_in:  מהחניון, מזרחה, סביב הקצה המזרחי (עצירה ב-holdE), ציר ההסעה מערבה → ומשם 'taxi_in' רגיל לעמדה
// ring_hold — עומד בקו ההמתנה שבקצה המסלול. הנוחת והממריא תמיד קודמים.
import { filletPath, sampleAt, PLANE_INFO } from './layout.js';
import { parkIn, parkPush, parkOut, parkPose } from '../../../shared/airfield_ext.js';

const TAU = Math.PI * 2, wrapA = (a) => ((a % TAU) + TAU) % TAU;
const PERIOD = 285;            // שנ' בין מטוס למטוס שבא מהחניון (12 בשעה)
const EVERY = 2;               // כל נחיתה שנייה של צר־גוף בעמדה רגילה — ממשיכה לחניון

/** רשימת החניון כשהמודול של 189 לא מחובר: מי חונה איפה. אותו ממשק */
function plainPark(L, rand, livery) {
  const at = new Map();
  for (const s of L.park.stands) if (rand() < 0.7) { const t = s.types.filter((q) => PLANE_INFO[q]), type = t[Math.floor(rand() * t.length)]; at.set(s.id, { type, livery: livery(type) }); }
  return {
    take(types) { const c = L.park.stands.filter((s) => at.has(s.id) && types.includes(at.get(s.id).type)); if (!c.length) return null; const s = c[Math.floor(rand() * c.length)], q = at.get(s.id); at.delete(s.id); return { stand: s, ...q }; },
    give(stand, type, liv) { at.set(stand.id, { type, livery: liv }); },
    free(type, taken) { const c = L.park.stands.filter((s) => !at.has(s.id) && !taken.has(s.id) && s.types.includes(type)); return c.length ? c[Math.floor(rand() * c.length)] : null; },
    count: () => at.size,
  };
}

export function createMoves(H) {
  const { L, planes, STANDS, standBusy, rand, sched, flights, trail, noseFromMains, groundTarget, towards, V, ACC, DEC } = H;
  const stats = { out: 0, in: 0 }, T = L.taxi, RW = L.runway;
  if (!L.park || !L.ring) return { stats, plan() {}, step() {}, visitFor: () => 'full', leave() {}, cancel: () => false, park: null };
  const park = H.park || plainPark(L, rand, (type) => H.liveryFor(null, type, Math.floor(rand() * 64)));
  const taken = new Set();       // עמדות בחניון שמישהו כבר בדרך אליהן
  let n = 0, next = H.now() + 40;
  const tz = (p) => (p.info.span > 50 ? T.zH : T.z);
  const brakeTo = (d) => Math.sqrt(Math.max(0, 2 * DEC * 0.8 * d));
  const SOUTH = RW.z + RW.w;     // מכאן דרומה — הצד של החניון

  /** בנחיתה: לאן אחרי הפריקה. רק צרי־גוף (הרחבים תופסים את הציר יחד עם מי שעל המסלול) */
  function visitFor(p, s) {
    if (s.ga || s.cargo || p.info.span > 50) return 'full';
    if (++n % EVERY) return 'full';
    const q = park.free(p.type, taken); if (!q) return 'full';
    taken.add(q.id); p.move = { to: q, from: s };
    return 'in';
  }
  /** העמדה התפנתה, המנועים פועלים — לחניון */
  function leave(p) {
    const s = p.move.to;
    p.phase = 'tow_out'; p.t = 0; p.s = 0; p.v = 0; p.lights.taxi = true;
    p.path = filletPath(parkIn(s, p.info, [p.nx, p.nz], tz(p)), [0, 30, 30, 25, 0], 2);
    p.sRing = ringS(p.path, (q) => q.x < L.ring.w + 2 && q.z >= L.ring.holdW.z);
  }
  const ringS = (path, f) => { for (const q of path) if (f(q)) return q.s; return 1e9; };

  /** מטוס מהחניון לעמדה: כל PERIOD שנ', אם יש עמדה שלא שמורה לנחיתה קרובה */
  function plan() {
    const now = H.now(); if (now < next) return;
    next = now + 10;
    if (planes.some((p) => p.phase === 'park_push' || p.phase === 'park_start' || (p.phase === 'tow_out' && p.nz > L.ring.holdW.z))) return;
    const ok = STANDS.filter((s) => !s.ga && !s.cargo && s.id !== 'W3' && !standBusy.has(s.id) && !sched.plans.some((q, i) => i < 5 && q.s === s));
    if (!ok.length) return;
    const s = ok[Math.floor(rand() * ok.length)], q = park.take(s.types.filter((t) => PLANE_INFO[t] && PLANE_INFO[t].span < 50));
    if (!q) return;
    // לא זהה לשכן בעמדה
    if ([...planes, ...sched.plans].some((o) => o.type === q.type && String(o.livery || o.liv) === String(q.livery) && (o.stand || o.s) && Math.abs((o.stand || o.s).x - s.x) < 92)) { park.give(q.stand, q.type, q.livery); return; }
    const p = H.newPlane(q.type, q.livery), P = parkPose(q.stand, p.info);
    Object.assign(p, { nx: P.nx, nz: P.nz, x: P.x, z: P.z, heading: P.heading, y: H.gY, gear: 1, visit: 'out', stand: s, move: { from: q.stand, to: s } });
    p.px = p.x; p.py = p.y; p.pz = p.z;
    p.phase = 'park_push'; p.t = 0; p.s = 0; p.v = 0; p.lights = { nav: true, beacon: true, strobe: false, landing: false, taxi: false };
    p.path = filletPath(parkPush(q.stand, p.info), 34, 1.5);
    standBusy.set(s.id, p);
    flights.departure(p, 690);
    H.emit('airport:park', { dir: 'out', stand: q.stand.id, to: s.id, plane: p.id, type: p.type });
    next = now + PERIOD;
  }

  /** הקצה פנוי: אף נוחת או ממריא לא יעבור מעליו נמוך עד שהזנב שלנו ייצא משם */
  function ringFree(west, p) {
    const need = 17 + p.info.L / 9;       // שנ' עד שכל המטוס מעבר לקו היציאה
    for (const q of planes) {
      if (q === p) continue;
      if (west) {
        if ((q.phase === 'approach' || q.phase === 'flare') && (q.tdz || RW.tdz) - L.ring.w < 700) { const t = (L.ring.w - q.x) / Math.max(30, q.v); if (t > -3 && t < need + 4) return false; }
        // מי שנדחף בחניון סוגר את הציר שם
        if ((q.phase === 'park_push' && q.s > 0) || q.phase === 'park_start') return false;
      } else {
        const low = q.y - H.rY < 60;
        if ((q.phase === 'roll' && q.v > 18) || ((q.phase === 'rotate' || q.phase === 'climb') && low && q.x < L.ring.e + 70)) return false;
        if (q.phase === 'lineup' && q.x > T.x0 + 40) return false;
      }
      if ((q.phase === 'tow_out' || q.phase === 'tow_in' || q.phase === 'ring_hold') && Math.abs(q.nx - p.nx) < 60 && q.nz > RW.z - 60 && q.nz < RW.z + 60) return false;
    }
    return true;
  }
  /** הקישור המערבי תפוס במי שמחכה להמראה — לא עוברים מאחוריו */
  function linkBusy(p) { return planes.some((q) => q !== p && ['taxi_out', 'hold', 'lineup'].includes(q.phase) && q.nx < T.x0 + 26 && q.nz < RW.z - 4 && q.nx > T.x0 - 20); }
  /** היציאה המזרחית: נותנים לעבור למי שיוצא מהמסלול, ולסילונים שנדחפים שם */
  function eastBusy(p) { return planes.some((q) => q !== p && ((q.xe === T.x1 && ((q.phase === 'rollout' && q.nx > T.x1 - 620) || (q.phase === 'taxi_in' && q.nx > T.x1 - 90 && q.nz > T.z - 8))) || (q.ga && !q.back && ['pushback', 'start'].includes(q.phase)))); }

  function step(p, dt) {
    const end = p.path[p.path.length - 1].s;
    if (p.phase === 'park_push') {
      if (p.s === 0 && H.ground && H.ground.parkHook && !H.ground.parkHook(p)) { p.t = 0; return; }   // הגורר של החניון עוד בדרך (ground/services/parktow.js)
      if (p.s === 0 && planes.some((q) => q.phase === 'tow_out' && q.nz > L.ring.holdW.z + 1)) return;   // מי שכבר בדרך לחניון עובר קודם
      p.v = towards(p.v, Math.min(3, Math.sqrt(Math.max(0, 0.8 * (end - p.s)))), dt, 0.5, 0.6); p.s += p.v * dt;
      const q = sampleAt(p.path, p.s, {}); p.x = q.x; p.z = q.z; p.heading = wrapA(q.h + Math.PI); noseFromMains(p);
      if (p.s >= end - 0.05 && p.v < 0.05) { p.phase = 'park_start'; p.t = 0; p.v = 0; }
      return;
    }
    if (p.phase === 'park_start') {
      if (p.t < 12 || (H.ground && H.ground.parkClear && !H.ground.parkClear(p))) return;
      const s = p.stand, I = p.info;
      p.phase = 'tow_in'; p.t = 0; p.s = 0; p.lights.taxi = true;
      p.path = filletPath([[p.nx, p.nz], ...parkOut(p.nx + 1, s, s.zNose - I.noseZ, tz(p)).slice(1)], [0, 30, 30, 25, 0], 2);
      p.sRing = ringS(p.path, (q) => q.x > L.ring.e - 2 && q.z <= L.ring.holdE.z);
      return;
    }
    const west = p.visit === 'in';
    let v = Math.min(groundTarget(p, V, true), H.yieldMid(p));
    if (west && p.nz < T.zH + 6 && p.nx > T.x0 + 30 && linkBusy(p)) v = Math.min(v, brakeTo(p.nx - T.x0 - 52 - p.info.span / 2));
    if (!west && p.nz < T.zH + 30 && p.nx > T.x1 + 44 && eastBusy(p)) v = Math.min(v, brakeTo(p.nx - T.x1 - 66));
    const left = p.sRing - p.s;
    if (left > -1.5 && !ringFree(west, p)) { v = Math.min(v, brakeTo(left)); if (left < 1.5 && p.v < 0.25) p.phase = 'ring_hold'; }
    else if (p.phase === 'ring_hold') p.phase = west ? 'tow_out' : 'tow_in';
    p.v = towards(p.v, v, dt, ACC, DEC); p.s += p.v * dt; trail(p); p.y = H.gY;
    if (!west && p.nz < T.zH + 6 && p.nx < T.x1 + 40) { p.phase = 'taxi_in'; p.t = 0; p.xe = T.x1; stats.in++; return; }   // מכאן — כמו כל מי שמסיע לעמדה
    if (west && p.s >= end - 0.8 && p.v < 0.3) arrive(p);
  }
  function arrive(p) {
    const s = p.move.to;
    park.give(s, p.type, p.livery); taken.delete(s.id); stats.out++;
    H.emit('airport:park', { dir: 'in', stand: s.id, plane: p.id, type: p.type });
    p.phase = 'gone';
  }
  /** משמרת מגדל מתחילה (המסך מושחר): מי שבדרך — כבר הגיע. מחזיר true אם טופל */
  function cancel(p) {
    if (p.visit === 'in' && ['tow_out', 'ring_hold', 'start', 'pushback', 'undock'].includes(p.phase)) { if (p.stand && standBusy.get(p.stand.id) === p) standBusy.delete(p.stand.id); p.stand = null; arrive(p); return true; }
    if (p.visit === 'out' && ['park_push', 'park_start', 'tow_in', 'ring_hold'].includes(p.phase)) { standBusy.delete(p.stand.id); p.stand = null; park.give(p.move.from, p.type, p.livery); p.phase = 'gone'; return true; }
    return false;
  }
  void SOUTH;
  return { stats, plan, step, visitFor, leave, cancel, park };
}
