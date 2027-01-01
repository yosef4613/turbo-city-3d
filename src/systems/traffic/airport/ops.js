// שדה התעופה החי — מחזור החיים של המטוסים (סבב 3). דטרמיניסטי: רק dt (1/60) ו-ctx.rng('airport').
// נוחתים וממריאים מזרחה. 45 תנועות ב-30 דקות (r10-flights; התור והתזמון — schedule.js): נחיתה כל ~75 שנ', ובין שתיים — המראה.
//   נחיתה:  approach (גישה ישרה, 3°, פנסים, גלגלים יורדים ב-~5 ק"מ) → flare → rollout (מגע על הראשיים, הורדת האף, בלימה)
//           → taxi_in (יציאה מזרחית, ציר ההסעה, פנייה לחנייה) → docking (השרוול מתחבר, ~20 שנ׳) → parked
//   המראה: undock (השרוול נסוג) → pushback (גרירה לאחור לציר) → start (הנעת מנועים) → taxi_out → hold (המתנה לפני המסלול)
//           → lineup → roll (תאוצה) → rotate (ב-Vr, ‏3°/שנ׳) → climb (גלגלים מתקפלים, פנייה) → gone
// המהירויות אמיתיות: Vr ≈ 140–155 קשר לסילון (72–80 מ'/שנ׳ ≈ 260–290 קמ"ש), ‏ATR ≈ 110 קשר; גישה 3°, נחיתה ב-~68 מ'/שנ׳.
// נקודת הייחוס של המטוס (pose): מרכז הגלגלים הראשיים. על הקרקע — גלגל האף על הקו והראשיים נגררים אחריו (גרור).
import { PLANE_INFO, standOriginZ, doorLocal, filletPath, sampleAt, PASSENGER_AIRLINES, CARGO_AIRLINES } from './layout.js';
import { createFlights } from './flights.js';
import { shapeOf } from './ground/plan.js';
import { createTurns } from './turns.js';
import { createMoves } from './moves.js';
import { createSchedule, finalOf, approachT, etaFrom, clearT, rollT, isBig } from './schedule.js';

const D2R = Math.PI / 180, TAU = Math.PI * 2;
const GLIDE = Math.tan(3 * D2R);
const TAXI_V = 13, TURN_V = 6, PUSH_V = 3, THRUST = 1.16, START_T = 12, TAXI_ACC = 0.7, TAXI_DEC = 1.1;
const wrapA = (a) => ((a % TAU) + TAU) % TAU;
const dAng = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const r1 = (x) => Math.round(x * 10) / 10;
const LIVERIES = 8; // מספר העטיפות שהצי מציע (fleet.liveries())
const PHASE_HE = { parked: 'חונה', docking: 'שרוול מתחבר', undock: 'שרוול נסוג', pushback: 'דחיפה לאחור', start: 'הנעה', taxi_out: 'הסעה למסלול', hold: 'ממתין לפני המסלול', lineup: 'עולה למסלול', roll: 'תאוצה', rotate: 'רוטציה', climb: 'טיפוס', approach: 'גישה', flare: 'יישור', rollout: 'בלימה', taxi_in: 'הסעה לשער', gone: 'עזב', gatewait: 'ממתין לשער', tow_out: 'נוסע לחניון', tow_in: 'בא מהחניון', ring_hold: 'ממתין בקצה המסלול', park_push: 'יוצא מהחניון', park_start: 'הנעה' };

const CARGO = new Set(['AC-CG-01', 'AC-HC-01', 'AC-TB-01']), SLOW = new Set([PLANE_INFO['AC-TP-01'], PLANE_INFO['AC-TB-01']]);   // מטען ; טורבו־פרופ — טיפוס מתון

// nose — העמסה דרך האף של המטען הכבד (bigload.js) או null
// park — החניון (189): { take(types) → { stand, type, livery } | null, give(stand, type, livery), free(type) → stand | null }; בלעדיו — moves.js מנהל רשימה משלו
export function createOps({ ctx, layout, fleet, emit, ground = null, nose = null, park = null }) {
  const L = layout, STANDS = [...L.stands, ...(L.ga ? L.ga.stands : [])];   // כל העמדות שהתזמון ממלא (הפרטיים — רשימה נפרדת ב-airfield_ext.js)
  const rng = ctx && ctx.rng ? ctx.rng('airport') : mulberry(7);
  const rand = () => (typeof rng === 'function' ? rng() : rng.next());
  const gY = L.ground + 0.07, rY = L.runway.y;
  const planes = [];
  const standBusy = new Map(); // stand.id → plane
  const bridgeLog = [];
  const emitB = (e) => { bridgeLog.push({ stand: e.stand, dock: e.dock, instant: !!e.instant, door: { x: r1(e.door.x), y: r1(e.door.y), z: r1(e.door.z) } }); if (bridgeLog.length > 40) bridgeLog.shift(); emit('airport:bridge', e); };
  let simT = 0, serial = 0;
  const stats = { landings: 0, takeoffs: 0, maxVr: 0, holds: 0 };
  const nLiv = Math.max(1, (fleet.liveries && fleet.liveries().length) || LIVERIES);
  // לוח הטיסות (FIDS) — מהטיסות האמיתיות; נשלח כ-'airport:flights' כל 2 שנ׳ (הטרמינל, השלט בחזית, הטלפון)
  const flights = createFlights({ clock: ctx && ctx.clock });
  let fidsT = 0;

  // ---------- יצירה ----------
  let opened = false; // אחרי שהמטוסים של הפתיחה במקומם: מכאן החברה מתחלפת בכל ביקור
  let home = null; // r5-econ: החברה שנושאת את העטיפה של טורבו (index.js)
  function newPlane(type, livery) {
    const p = {
      id: 'AP' + (++serial), type, info: PLANE_INFO[type], livery, h: fleet.add(type, livery),
      phase: 'parked', t: 0, stand: null, path: null, s: 0, v: 0, rev: false,
      x: 0, y: gY, z: 0, heading: 0, pitch: 0, roll: 0, vy: 0, gear: 1,
      nx: 0, nz: 0, // גלגל האף
      px: 0, py: 0, pz: 0, vx: 0, vyw: 0, vz: 0, lights: { nav: false, beacon: false, strobe: false, landing: false, taxi: false },
      wait: 0, held: 0,
    };
    planes.push(p);
    return p;
  }
  function parkAt(p, s) {
    p.stand = s; p.ga = !!s.ga; p.back = !!s.back; standBusy.set(s.id, p);
    const zo = standOriginZ(s, p.type);
    p.nx = s.x; p.nz = zo; p.heading = 0;
    p.x = s.x; p.z = zo + p.info.mainZ; p.y = gY; p.pitch = 0; p.roll = 0; p.v = 0; p.gear = 1;
    p.phase = 'parked'; p.t = 0;
  }
  const doorOf = (p) => {
    const d = doorLocal(p.type);
    return { x: p.nx + d.x, y: gY + d.y, z: p.nz + d.z };
  };
  function freeStands(type) { return STANDS.filter((s) => !standBusy.has(s.id) && s.types.includes(type)); }

  // מצב התחלתי: 10 מטוסים חונים (6 בשערים, 3 מרוחקים, המטען הכבד) — שמונה דגמים שונים, ואין שניים זהים זה ליד זה
  const initial = [['G1', 'AC-NB-01'], ['G2', 'AC-QJ-01'], ['G3', 'AC-XW-01'], ['G5', 'AC-RJ-01'], ['G6', 'AC-XG-01'], ['G8', 'AC-NB-01'], ['R1', 'AC-TP-01'], ['R2', 'AC-TB-01'], ['R3', 'AC-TP-01'], ['K1', 'AC-HC-01'], ['A2', 'AC-BJ-01'], ['A7', 'AC-PR-01'], ['W2', 'AC-RJ-01'], ['K4', 'AC-CG-01']];
  // כמה שניות נשארו לכל אחד עד סוף הסבב: היציאות מתחילות מיד ומתפזרות (schedule.js)
  const LEFT = [30, 260, 190, 110, 330, 380, 60, 150, 300, 420, 90, 200, 240, 350];
  initial.forEach(([sid, type], i) => {
    const s = STANDS.find((q) => q.id === sid); if (!s || !PLANE_INFO[type]) return;
    const p = newPlane(type, liveryFor(s, type, i));
    parkAt(p, s);
    p.t = Math.max(40, shapeOf(type).dwell - LEFT[i]); if (p.info.visor) p.open = 1; // כמה זמן הוא כבר חונה
    if (s.bridge) emitB({ stand: s.id, dock: true, instant: true, door: doorOf(p) });
    flights.parked(p);
  });
  // r10-flights: החברה מתחלפת בכל ביקור, והשלט של השער איתה ('airport:gate'). במצב הפתיחה — החברה של השער מהפריסה; במטען — חברת מטען; בתעופה הכללית — פרטי
  function liveryFor(s, type, k) {
    const ls = fleet.liveries ? fleet.liveries() : [];
    const pick = (air) => { const id = ls.find((x) => String(x).split(':')[0] === air); return id || air + ':0'; };
    // לא שני מטוסים זהים בשדה: אם כבר יש כזה מאותו סוג ובאותם צבעים — החברה הבאה ברשימה
    const same = (q, id) => q.type === type && String(q.livery || q.liv) === String(id), at = (q) => q.stand || q.s;
    const any = (A) => {
      const all = opened ? [...planes, ...sched.plans] : planes;
      for (const near of [false, true]) for (let i = 0; i < A.length; i++) { const id = pick(A[(k + i) % A.length]); if (!all.some((q) => same(q, id) && (!near || (s && at(q) && Math.abs(at(q).x - s.x) < 92)))) return id; }
      return pick(A[k % A.length]);
    };
    if (s && s.ga) { for (let i = 0; i < 4; i++) { const id = 'private:' + ((k + i) % 4); if (!planes.some((p) => p.type === type && p.livery === id)) return id; } return 'private:' + (k % 4); }
    if (CARGO.has(type) || (s && s.cargo)) return any(CARGO_AIRLINES);
    if (s && s.airline && !opened) return pick(s.airline);
    if (home && !planes.some((p) => String(p.livery).split(':')[0] === home)) return pick(home); // r5-econ: תמיד יש מטוס של טורבו בשדה
    return any(PASSENGER_AIRLINES);
  }
  function cargoLivery() { const ls = fleet.liveries ? fleet.liveries() : []; const i = ls.findIndex((x) => /crateway|boxline|swiftpak|pelicarga/.test(String(x))); return i >= 0 ? i : 0; }

  // ---------- מסלולים ----------
  const T = L.taxi, RW = L.runway;
  const tz = (p) => (p.info.span > 66 ? T.zH + 4.2 : p.info.span > 50 ? T.zH : T.z);  // הקו על ציר ההסעה: הגדולים — הדרומי, רחוק מהזנבות שבשערים
  // הרחבים רצים על המסלול 3.5 מ' דרומה מהקו: כך שני רחבים, אחד על הציר ואחד על המסלול, עוברים זה ליד זה במרווח (חוץ מהענקים)
  const rz = (p) => RW.z + (p.rzo && !p.atc ? p.rzo : p.atc || !isBig(p.info) ? 0 : p.info.span > 72 ? 8 : 3.5);   // המטען הענק — 8 מ', כדי שיעבור גם ליד רחב שעומד על הציר
  const clash = (taxi, rwy) => rz(rwy) - tz(taxi) < (taxi.info.span + rwy.info.span) / 2 + 2.3;
  const holdZ = RW.z - RW.w / 2 - 26;               // קו ההמתנה בקישור המערבי
  function pushPath(p) {                              // נתיב הראשיים בדחיפה (בכיוון התנועה — אחורה)
    const s = p.stand;
    if (s.back) return filletPath([[p.x, p.z], [p.x, L.ga.laneZ], [s.x + 12, L.ga.laneZ]], 7, 1);            // קל, ידנית, אל הנתיב שלו
    if (s.ga) return filletPath([[p.x, p.z], [p.x, tz(p)], [s.x + 28, tz(p)]], 20, 1);
    const R = 34;
    return filletPath([[p.x, p.z], [p.x, tz(p)], [s.x + R + 10, tz(p)]], R, 1.5);
  }
  function taxiOutPath(p) {                           // נתיב גלגל האף מהציר אל נקודת ההמתנה ואל המסלול
    const Z = rz(p), end = [T.x0 + (p.atc ? 70 : 105), Z];
    if (p.back) return filletPath([[p.nx, p.nz], [L.ga.linkX, L.ga.laneZ], [L.ga.linkX, T.z], [T.x0, T.z], [T.x0, Z], end], [0, 8, 10, 26, 24, 0], 2);
    return filletPath([[p.nx, p.nz], [T.x0, tz(p)], [T.x0, Z], end], [0, 26, 24, 0], 2);
  }
  function landPath(p, x0, far = false) {                          // מהמגע: לאורך המסלול, יציאה מזרחית, ציר ההסעה, לחנייה
    const s = p.stand, zo = standOriginZ(s, p.type), xe = far || p.atc || isBig(p.info) || p.ga ? T.x1 : T.xM;   // הרחבים והפרטיים (העמדות שלהם שם) — היציאה המזרחית
    p.xe = xe;
    if (s.back) return filletPath([[x0, rz(p)], [xe, rz(p)], [xe, T.z], [L.ga.linkX, T.z], [L.ga.linkX, L.ga.laneZ], [s.x, L.ga.laneZ], [s.x, zo]], [0, 30, 20, 10, 8, 7, 0], 2);
    if (s.ga && s.x > xe - 24) return filletPath([[x0, rz(p)], [xe, rz(p)], [xe, T.zH + 12], [s.x, T.z - 4], [s.x, zo]], [0, 20, 24, 24, 0], 2);   // צמוד לקישור המזרחי: נכנסים ישר ממנו
    if (s.ga) return filletPath([[x0, rz(p)], [xe, rz(p)], [xe, T.zH], [s.x, T.zH], [s.x, zo]], [0, 30, 15, 13, 0], 2);   // בקו הדרומי: שהמטוס יתיישר לפני שהכנף בין השכנים
    return filletPath([[x0, rz(p)], [xe, rz(p)], [xe, tz(p)], [s.x, tz(p)], [s.x, zo]], [0, 30, 28, 25, 0], 2);
  }

  function setLand(p, x0, far) { p.path = landPath(p, x0, far); p.s = 0; p.sTurn = 1e9; for (const q of p.path) if (Math.abs(q.h - Math.PI / 2) > 0.06) { p.sTurn = q.s; break; } }
  /** רחב עומד על הציר ממש מול היציאה האמצעית: מי שנחת ממשיך ליציאה המזרחית ונכנס לתור מאחוריו */
  const gaOut = () => planes.some((q) => q.ga && !q.back && ['undock', 'pushback', 'start'].includes(q.phase));   // סילון נדחף אל היציאה המזרחית
  const midJam = (p) => planes.some((q) => q !== p && q.v < 4 && q.nz > T.z - 8 && q.nz < T.zH + 8 && ['taxi_in', 'start', 'taxi_out', 'tow_out', 'pushback'].includes(q.phase) && q.nx < T.xM + 44 && q.nx > T.xM - q.info.L - 45);   // מי שרחוק מזה ממזרח עוצר ונותן לנו לצאת (yieldMid)

  // ---------- r5-careers: משמרת במגדל הפיקוח (missions/jobs/careers/tower.js) ----------
  // בזמן משמרת התזמון האוטומטי עומד, וכל מטוס של המשמרת (p.atc) מחכה לאישור בנקודות האמיתיות: דחיפה, הסעה, המראה, נחיתה, שער.
  // p.ok[מה] — האישורים שניתנו. בלי אישור נחיתה — סיבוב נוסף; בלי אישור המראה — עומד על קו ההמתנה. לא מתנגשים לעולם:
  // כללי העצירה הרגילים (groundTarget, runwayBlocked) נשארים. בסוף המשמרת כולם מקבלים הכול, והשדה חוזר לעצמו.
  let atc = null;
  const needs = (p, what) => !!(atc && p.atc && !p.ok[what]);
  const exitS = (path) => { for (const q of path) if (q.x > T.x1 - 12 && q.z <= RW.z - RW.w / 2 - 16) return q.s; return path[path.length - 1].s; };
  const atcApi = {
    on: () => !!atc,
    start() { atc = { t0: simT, block: false }; 
      // מי שבדיוק בתנועה (המסך מושחר): נוחתים — כבר בשער, ממריאים — כבר באוויר. המשמרת מתחילה בשדה מסודר
      for (const p of planes) {
        p.atc = false; p.ok = {}; if (p.depPending) { p.depPending = false; }
        if (p.phase === 'parked' || p.phase === 'gone') continue;
        if (moves.cancel(p)) continue;   // בדרך לחניון או ממנו — כבר שם
        if (p.stand && p.phase !== 'pushback' && p.phase !== 'undock') { const s = p.stand, was = p.phase; parkAt(p, s); p.lights = { nav: false, beacon: false, strobe: false, landing: false, taxi: false }; if (s.bridge && was !== 'docking') emitB({ stand: s.id, dock: true, instant: true, door: doorOf(p) }); } else { if (p.stand) { standBusy.delete(p.stand.id); p.stand = null; } p.phase = 'gone'; }
      }
      // מקום לנוחתים: לפחות 4 עמדות רגילות ואחת רחבה פנויות
      for (const [cls, n] of [['C', 4], ['E', 1]]) {
        const all = L.stands.filter((q) => q.cls === cls && !q.cargo), xg = (q) => +((standBusy.get(q.id) || {}).type === 'AC-XG-01');
        if (all.some(xg)) { all.sort((a, b) => xg(b) - xg(a)); const p = standBusy.get(all[0].id); standBusy.delete(all[0].id); p.stand = null; p.phase = 'gone'; if (all[0].bridge) emitB({ stand: all[0].id, dock: false, instant: true, door: doorOf(p) }); }   // הענק — כדי שיוכל לנחות במשמרת
        for (const q of all) {
          if (all.filter((x) => !standBusy.has(x.id)).length >= n) break;
          const p = standBusy.get(q.id); if (!p) continue;
          standBusy.delete(q.id); p.stand = null; p.phase = 'gone';
          if (q.bridge) emitB({ stand: q.id, dock: false, instant: true, door: doorOf(p) });
        }
      }
    },
    stop() { for (const p of planes) { p.atc = false; p.slow = false; if (p.phase === 'gatewait') { p.phase = 'taxi_in'; } } atc = null; sched.restart(simT + 150); },
    live: () => planes, layout: L, tdz: RW.tdz,
    eta: (p) => Math.max(0, (RW.tdz - p.x) / Math.max(30, p.v)),
    block(on) { if (atc) atc.block = !!on; },
    standOf: (id) => L.stands.find((q) => q.id === id) || null,
    standFree: (s) => !standBusy.has(s.id),
    freeStands: (type) => freeStands(type),
    pushReady: (p) => !ground || ground.pushReady(p),
    flight: (p) => { const q = flights.of(p.id); return q ? (['approach', 'flare', 'rollout', 'taxi_in', 'gatewait', 'docking'].includes(p.phase) || !q.dep ? q.arr || q.dep : q.dep) : null; },
    /** מטוס בגישה, dist מ' לפני נקודת המגע */
    arrive(type, dist) {
      const fs = freeStands(type); if (!fs.length) return null;
      const s = fs[Math.floor(rand() * fs.length)];
      startArrival(type, s);
      const p = planes[planes.length - 1];
      p.atc = true; p.ok = {}; p.x = RW.tdz - dist; p.v = p.info.vapp + 6; p.y = rY + dist * GLIDE; p.vy = -p.v * GLIDE; p.gear = dist < 5200 ? 1 : 0; noseFromMains(p);
      return p;
    },
    /** מטוס חונה → טיסה יוצאת של המשמרת. stage: 'gate' (מבקש דחיפה) · 'axis' (כבר על הציר) · 'hold' (ליד קו ההמתנה). מעברים — רק מאחורי מסך מושחר */
    depart(stage, avoid = []) {
      const c = planes.filter((q) => q.phase === 'parked' && !q.depPending && !q.atc && q.stand && !q.stand.cargo && !q.stand.ga && !avoid.includes(q.stand.id)).sort((a, b) => b.t - a.t);
      const p = stage === 'gate' ? c.find((q) => !ground || ground.ready(q)) || c[0] : c[0];
      if (!p) return null;
      p.atc = true; p.ok = {};
      if (ground) ground.requestPush(p); // הגורר יוצא לדרך כבר עכשיו
      if (stage === 'gate') return p;
      if (ground) { p.phase = 'undock'; ground.update(0, planes); }
      if (p.stand && p.stand.bridge) emitB({ stand: p.stand.id, dock: false, instant: true, door: doorOf(p) });
      const path = pushPath(p), e = path[path.length - 1];
      p.x = e.x; p.z = e.z; p.heading = wrapA(e.h + Math.PI); noseFromMains(p);
      if (p.stand) { standBusy.delete(p.stand.id); p.stand = null; }
      p.path = taxiOutPath(p); p.s = 0; p.v = 0; p.phase = 'start'; p.t = 20; p.ok.push = true; p.lights.nav = p.lights.beacon = true;
      if (ground) ground.update(0, planes);
      if (stage === 'hold') { p.ok.taxi = true; p.phase = 'taxi_out'; p.lights.taxi = true; p.s = Math.max(0, holdS(p.path) - 18); const a = sampleAt(p.path, p.s - p.info.mainZ, {}); p.x = a.x; p.z = a.z; trail(p); }
      return p;
    },
    /** אישור: 'push' | 'taxi' | 'takeoff' | 'land' | 'gate' (arg — העמדה) | 'slow' | 'around' */
    clear(p, what, arg) {
      if (!p || !p.ok) return false;
      if (what === 'around') { if (p.phase !== 'approach') return false; p.phase = 'climb'; p.t = 0; p.around = true; p.vLift = p.v; p.ok.land = false; stats.arounds = (stats.arounds || 0) + 1; return true; }
      if (what === 'slow') { p.slow = true; return true; }
      if (what === 'gate') {
        if (arg && arg !== p.stand) { if (standBusy.has(arg.id)) return false; if (p.stand) standBusy.delete(p.stand.id); p.stand = arg; standBusy.set(arg.id, p); }
        const s = p.stand;
        p.path = filletPath([[p.nx, p.nz], [T.x1, tz(p)], [s.x, tz(p)], [s.x, standOriginZ(s, p.type)]], [0, 28, 25, 0], 2); p.s = 0; p.phase = 'taxi_in'; p.v = 0;
        const rec = flights.of(p.id), g = s.gate ? String(s.gate) : (/\d+/.exec(s.name || '') || [''])[0]; if (rec) { if (rec.arr) rec.arr.gate = g; if (rec.dep) rec.dep.gate = g; }
      }
      p.ok[what] = true;
      if (what === 'push') { if (ground) ground.requestPush(p); undock(p); }
      return true;
    },
  };

  // ---------- תזמון (schedule.js) ----------
  // ההמתנה היא בעמדה: המטוס יוצא רק כשכל השירותים גמורים, הגורר מחובר, ויש לו תור למסלול
  const TUG_LEAD = 70;      // שנ' לפני סוף הסבב — הגורר יוצא לדרך
  // (מטען: גם ההעמסה גמורה והמעמיס נסוג — nose.ready, ‏189)
  const loaded = (p) => !nose || !nose.ready || nose.ready(p);
  const readyIn = (p) => Math.max(ground ? ground.readyIn(p) : Math.max(0, 180 - p.t), loaded(p) ? 0 : 20);
  const ready = (p) => (ground ? ground.ready(p) : p.t > 180) && loaded(p);
  const etaT = (p) => (p.phase === 'flare' ? Math.max(1, (p.y - rY) / 2 + 1) : etaFrom(p.info, (p.tdz || RW.tdz) - p.x));
  const sched = createSchedule({ stands: STANDS, planes, standBusy, rand, flights, livery: liveryFor, readyIn, eta: etaT, toHold: (p) => toHold(p), now: () => simT, spawn: (q) => startArrival(q.type, q.s, q) });
  /** בעוד כמה שניות המטוס יהיה בקו ההמתנה, אם יוצא עכשיו (או ממשיך, אם כבר יצא) */
  function toHold(p) {
    if (p.phase === 'taxi_out' || p.phase === 'hold' || p.phase === 'lineup') return p.phase === 'taxi_out' ? Math.max(0, holdS(p.path) - p.s) / 11 + 5 : 0;
    const run = (Math.max(0, p.nx - T.x0) + 70) / 11.5 + 10;
    if (p.phase === 'start') return START_T - Math.min(START_T, p.t) + run;
    const push = (p.ga ? 20 : 38) + START_T + run + (p.back ? 12 : 0);
    if (p.phase === 'pushback') return push - Math.min(30, p.t);
    return push + (p.stand && p.stand.bridge ? 18 : 6) - (p.phase === 'undock' ? Math.min(6, p.t) : 0);
  }
  // (השחקן בעבודת שירותי קרקע עם הגורר על מטוס — הוא הבא בתור)
  const pref = (q) => (ground && ground.job && ground.job.prefer(q) ? 1 : 0);
  const cand = [];
  function schedule() {
    if (atc || hold) { sched.shift(1 / 60); return; }   // משמרת במגדל / סרט הפתיחה — התור עומד
    sched.arrivals();
    moves.plan();
    if ((schedN = (schedN + 1) % 15)) return;            // ההמראות — ארבע פעמים בשנייה
    cand.length = 0;
    let out = 0, tow = 0;
    for (const p of planes) {
      if (sched.isOut(p)) out++;
      if (p.visit === 'in' && ['undock', 'pushback', 'start', 'tow_out', 'ring_hold'].includes(p.phase)) tow++;
      if (p.phase !== 'parked' || !p.stand) continue;
      if (ground && !p.tug && readyIn(p) < TUG_LEAD) { p.tug = true; ground.requestPush(p); }
      if (!ready(p)) continue;
      if (p.readyT == null) { p.readyT = simT; p.depPending = true; p.depWait = 0; if (ground && !p.tug) { p.tug = true; ground.requestPush(p); } }
      if ((!ground || ground.pushReady(p)) && !(p.open > 0 && p.info.visor)) cand.push(p);
    }
    if (!cand.length) return;
    cand.sort((a, b) => pref(b) - pref(a) || a.readyT - b.readyT);
    // השחקן מחובר עם הגורר — לא מחכה לתור, רק לרחבה פנויה (r8-story-c)
    // מי שמחכה הרבה כי עוברים מאחוריו (העמדות המערביות — כולם עוברים שם): שומרים לו את הציר, ומי שמזרחית לו לא יוצא עד שהוא נדחף
    let keep = null;
    for (const p of cand) {
      if (out >= 5 && p.visit !== 'in') continue;
      if (keep && !p.ga && p.x > keep.x - 60) continue;
      if (!laneFree(p, 30)) { if (!keep && !p.ga && !laneWhy && simT - p.readyT > 75) keep = p; continue; }
      if (p.visit === 'in') { if (tow < 2 && out < 3) { undock(p); return; } continue; }   // לחניון — לא צריך תור למסלול
      const q = sched.slotFor(p, toHold);
      if (!pref(p) && (simT + toHold(p) + 12 < q.at - (p.ga ? 8 : 36) || (q.delay > 12 && simT - p.readyT < 240))) continue;
      if (!pref(p) && out * 75 - toHold(p) > 60 && simT - p.readyT < 240) continue;   // התור בקו ארוך: מחכים בעמדה ולא על הציר
      undock(p); return;
    }
  }
  let schedN = 0;
  const turnRows = createTurns({ planes, ground, flights });   // מה כל מטוס מקבל עכשיו (לטלפון ולמגדל)
  const moves = createMoves({ L, ground, planes, STANDS, standBusy, rand, sched, flights, newPlane, trail, noseFromMains, groundTarget, yieldMid, towards, liveryFor, etaT, gY, rY, park, emit, now: () => simT, V: TAXI_V, ACC: TAXI_ACC, DEC: TAXI_DEC });
  function undock(p) {
    p.depPending = false;
    p.phase = 'undock'; p.t = 0; p.pushP = pushPath(p);   // pushP — שירותי הקרקע מפנים את כביש השירות עוד לפני הדחיפה
    if (p.stand && p.stand.bridge) emitB({ stand: p.stand.id, dock: false, door: doorOf(p) });
  }
  function startArrival(type, s, plan = null) {
    const liv = plan ? plan.liv : liveryFor(s, type, Math.floor(rand() * 64));
    const p = newPlane(type, liv), D = plan ? finalOf(p.info) : 9000;
    p.stand = s; standBusy.set(s.id, p); p.visit = plan ? moves.visitFor(p, s) : 'full';
    p.ga = !!s.ga; p.back = !!s.back; p.tdz = RW.tdz + (!plan ? 0 : p.info.vapp < 45 ? 940 : p.ga ? 360 : 0);   // הפרטיים נוגעים רחוק יותר, קרוב ליציאה שלהם
    p.phase = 'approach'; p.t = 0;
    p.x = p.tdz - D; p.z = rz(p); p.heading = Math.PI / 2;
    p.v = p.info.vapp + (D > 8000 ? 16 : 0); p.y = rY + D * GLIDE; p.vy = -p.v * GLIDE;
    p.pitch = 2.5 * D2R; p.gear = p.info.fixed ? 1 : 0;
    p.lights = { nav: true, beacon: true, strobe: true, landing: true, taxi: false };
    // בפתיחת המשחק: שתי הנחיתות הראשונות כבר באמצע הגישה
    if (s.ga) { const used = planes.filter((q) => q !== p && q.type === type).map((q) => q.livery); if (used.includes(liv)) for (let i = 0; i < 4; i++) if (!used.includes('private:' + i)) { fleet.remove(p.h); p.livery = 'private:' + i; p.h = fleet.add(type, p.livery); break; } }
    const late = plan ? approachT(p.info) - (plan.tt - simT) : 0;
    if (late > 3) { const d = Math.max(900, D - late * (p.info.vapp + 7)); p.x = p.tdz - d; p.v = p.info.vapp + 16 * Math.max(0, Math.min(1, (d - 4000) / 4000)); p.y = rY + d * GLIDE; p.vy = -p.v * GLIDE; if (d < 5200) p.gear = 1; }
    flights.arrival(p, approachT(p.info) - Math.max(0, late), plan && plan.key, p.visit === 'in');
  }

  // ---------- תנועה על הקרקע ----------
  // מגבלת מהירות לפי פנייה קרובה, סוף המסלול, ומטוס אחר מלפנים
  // השחקן: מיקום פעם בצעד (update). על המסלול — המגדל לא נותן לעלות למסלול; לפני האף — הטייס רואה ועוצר
  const me = { x: 0, y: 0, z: 0, ok: false };
  function seePlayer() {
    me.ok = false;
    try { const P = ctx && ctx.api ? ctx.api('player') : null; if (P && P.positionInto && P.positionInto(me) && Number.isFinite(me.x)) me.ok = Math.abs(me.y - gY) < 6 && me.x > RW.x0 - 200 && me.x < RW.x1 + 200; } catch { /* בלי שחקן (בדיקות node) */ }
  }
  const playerOnRunway = () => me.ok && me.x > RW.x0 && me.x < RW.x1 && Math.abs(me.z - RW.z) < RW.w / 2 + 6;
  // המרחק מהאף אל השחקן לאורך הכיוון, אם הוא ברוחב המטוס; 1e9 — לא בדרך
  function playerAhead(p, far, half) {
    if (!me.ok) return 1e9;
    const fx = Math.sin(p.heading), fz = -Math.cos(p.heading), dx = me.x - p.nx, dz = me.z - p.nz, a = dx * fx + dz * fz;
    return a > -2 && a < far && Math.abs(dx * fz - dz * fx) < half + 3 ? a : 1e9;
  }
  /** מי שנדחף ועומד עוד בעמדה: עוברים מאחוריו — חוץ ממי שבא לעמדה הזאת או צמוד אליה */
  const passes = (q, p) => q.stuck && !(p.phase === 'taxi_in' && p.stand && (p.stand === q.stand || Math.abs(p.stand.x - q.x) < (p.info.span + q.info.span) / 2 - 4));
  const _a = {}, _b = {}, _c = {};
  function groundTarget(p, vmax, stopAtEnd = true, turnV = 0) {
    const P = p.path, s = p.s, end = P[P.length - 1].s;
    let turn = 0; const a = sampleAt(P, s, _a), b = sampleAt(P, s + 35, _b), c = sampleAt(P, s + 70, _c);
    turn = Math.max(Math.abs(dAng(a.h, b.h)), Math.abs(dAng(b.h, c.h)) * 0.7);
    const tv = turnV || (p.atc ? 8 : TURN_V); // משמרת במגדל: מעט זריזים יותר
    let v = turn > 0.35 ? tv : turn > 0.12 ? (tv + vmax) / 2 : vmax;
    if (stopAtEnd) v = Math.min(v, Math.sqrt(Math.max(0, 2 * TAXI_DEC * 0.8 * (end - s - 0.3))));
    // השחקן (ברגל או ברכב) על הציר לפני האף — עוצרים 14 מ' לפניו
    if (!(me.ok && ground && ground.job && ground.job.expects(p, me))) v = Math.min(v, Math.max(0, (playerAhead(p, 90, p.info.span * 0.5) - 14) * 0.3));
    // מטוס מלפנים
    const fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
    for (const q of planes) {
      if (q === p || q.phase === 'gone' || q.y - gY > 30) continue;
      // r9-planes: במשמרת — מי שאושרה לו דחיפה עומד להיכנס לציר: עוצרים לפני המקום שבו יעמוד, ולא רק כשהוא כבר על הציר
      // r10-flights: וכך גם מחוץ למשמרת, מרגע שהדחיפה התחילה (היא לא מתחילה כשמישהו קרוב — laneFree)
      if ((p.phase === 'taxi_in' || p.phase === 'taxi_out' || p.phase === 'tow_out') && !q.back && p.nz < RW.z - RW.w / 2 && p.nz > T.z - 8 && ((q.phase === 'pushback' && !passes(q, p)) || (q.phase === 'undock' && atc && q.atc && p.atc))) {
        const ex = q.phase === 'pushback' ? q.path[q.path.length - 1].x : q.x + 44, gap = p.nx - ex - q.info.L * 0.5 - 22;
        if (p.nx > ex && !(p.stand && p.stand.x > ex + q.info.L * 0.5 + p.info.span * 0.5)) v = Math.min(v, Math.sqrt(2 * TAXI_DEC * 0.7 * Math.max(0, gap)));
      }
      if (q.phase === 'parked' || q.phase === 'docking' || q.phase === 'undock' || passes(q, p)) continue;
      if (q.back && !p.back && !q.mok && q.nz < T.z - 10) continue;   // קל שעומד בקישור שלו מחכה לנו, לא להפך
      // יוצא ביציאה האמצעית: מי שממזרח לה על הציר נותן לו לעבור (yieldMid), ולכן לא מחכים לו — אחרת שניהם עומדים לנצח
      if (!p.atc && p.xe === T.xM && (p.phase === 'rollout' || (p.phase === 'taxi_in' && p.nz > T.zH + 12)) && q.nx > T.xM + 60 && q.nz < T.zH + 6 && q.nz > T.z - 6 && (q.phase === 'taxi_out' || q.phase === 'taxi_in' || q.phase === 'tow_in')) continue;
      const dx = q.x - p.nx, dz = q.z - p.nz;
      const ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
      const need = 18 + (q.info.L + p.info.L) * 0.35;
      if (p.atc && p.phase === 'rollout' && ahead > 0 && ahead < 420 && side < 30) v = Math.min(v, Math.sqrt(2 * 1.9 * Math.max(0, ahead - need - 12))); // משמרת: בולמים מהר יותר — רואים רחוק יותר
      // r9-planes: במשמרת מסיעים מהר יותר (15 מ'/שנ׳) — בולמים לפי מרחק הבלימה האמיתי, ורואים גם את מי שמחכה ביציאה מהמסלול
      if (ahead > 0 && ahead < need + 140 && side < Math.max((q.info.span + p.info.span) * 0.42, q.phase === 'gatewait' ? 42 : 0)) v = Math.min(v, Math.sqrt(2 * TAXI_DEC * 0.7 * Math.max(0, ahead - need)));
      if (ahead > 0 && ahead < need + 60 && side < (q.info.span + p.info.span) * 0.42) v = Math.min(v, Math.max(0, (ahead - need) * 0.25));
    }
    return v;
  }
  // התור למסלול: כולם מגיעים לאותו קו, אז המרחק נמדד לאורך הדרך (גם בפנייה, וגם כשהמטוס הבא קטן)
  const leftTo = (p) => (p.sHold == null || p.hpath !== p.path ? (p.hpath = p.path, p.sHold = holdS(p.path)) : p.sHold) - p.s;
  function queueV(p) {
    const a = leftTo(p); let v = 1e9;
    for (const q of planes) {
      if (q === p || !q.path || (q.phase !== 'taxi_out' && q.phase !== 'hold' && q.phase !== 'lineup') || (q.back && !q.mok)) continue;
      const d = a - leftTo(q); if (d > 0 && d < 220) v = Math.min(v, Math.sqrt(1.54 * Math.max(0, d - q.info.L - 9)));
    }
    return v;
  }
  function towards(v, target, dt, acc, dec) { return target > v ? Math.min(target, v + acc * dt) : Math.max(target, v - dec * dt); }
  // גלגל האף על המסלול, הראשיים נגררים אחריו
  function trail(p) {
    const q = sampleAt(p.path, p.s, _q);
    p.nx = q.x; p.nz = q.z;
    const wb = p.info.mainZ;
    let dx = p.nx - p.x, dz = p.nz - p.z;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;
    p.x = p.nx - dx * wb; p.z = p.nz - dz * wb;
    p.heading = wrapA(Math.atan2(dx, -dz));
  }
  const _q = {};
  function noseFromMains(p) { p.nx = p.x + Math.sin(p.heading) * p.info.mainZ; p.nz = p.z - Math.cos(p.heading) * p.info.mainZ; }

  // r9-planes: אישור דחיפה כמו במגדל — רק כשאף מטוס לא נדחף, מונע או עומד לעבור על הציר שמאחורי העמדה
  // ahead — כמה שניות לפניו המסיע שמתקרב צריך להיות כדי שהדחיפה תתחיל
  let laneWhy = '';   // 'big' — מחכים לרחב אחר (אז לא שומרים לו את הציר)
  function laneFree(p, ahead = 26) {
    laneWhy = '';
    for (const q of planes) {
      if (q === p) continue;
      if (p.back) {   // הקלים: נתיב משלהם, דו־כיווני — אחד בכל פעם
        if (q.back && q.phase !== 'parked' && q.phase !== 'docking' && (['rollout', 'flare', 'taxi_in', 'pushback', 'start'].includes(q.phase) || (q.phase === 'taxi_out' && q.nz < T.z - 6) || (q.phase === 'approach' && etaT(q) < 150))) return false;
        continue;
      }
      if (q.back && q.nz < T.z - 15) continue;
      if (p.ga && q.phase === 'tow_in' && q.v < 0.5 && q.nx > T.x1 + 50) continue;   // עומד בקו שלו ונותן לנו לצאת
      if (!p.atc && p.x < T.x0 + 130 && ['taxi_out', 'tow_out', 'hold', 'lineup'].includes(q.phase) && q.nx < p.x + 90 && q.nx > T.x0 - 80 && q.nz < holdZ + 24) return false;   // העמדה הכי מערבית: לא לתוך התור שבקישור
      // סילוני המנהלים: הדחיפה שלהם סוגרת את היציאה המזרחית — רק כשאף אחד לא עומד לצאת בה
      if (p.ga && q.phase === 'taxi_in' && q.nx > p.x - 20 && q.nz > T.z - 8) return false;
      if (p.ga && (['flare', 'rollout'].includes(q.phase) || (q.phase === 'taxi_in' && q.nx > p.x - 20 && q.nz > T.z + 2) || (q.phase === 'approach' && etaT(q) + clearT(q.info) < 62)) && (isBig(q.info) || q.ga || (q.phase === 'rollout' && q.xe === T.x1))) return false;
      const d = Math.abs(q.nx - p.x), side = (p.info.span + q.info.span) / 2 + 25;
      if ((q.phase === 'pushback' || q.phase === 'start') && d < side + 40) return false;
      // שני רחבים, אחד על הציר ואחד על המסלול: הכנפיים כמעט נוגעות. רק אחד יוצא בכל פעם, ולא לפני רחב שעומד לנחות
      if (isBig(p.info) && isBig(q.info)) {
        laneWhy = 'big';
        if (['undock', 'pushback', 'start', 'taxi_out', 'tow_out', 'hold', 'lineup'].includes(q.phase)) return false;      // בתור למסלול — אחד בכל פעם (הפנייה אל הקו רחבה)
        if (clash(p, q) && (q.phase === 'flare' || ((q.phase === 'rollout' || q.phase === 'roll') && q.nx < p.x + 40) || (q.phase === 'approach' && etaT(q) < (p.nx - T.x0) / 12 + 72))) return false;
        laneWhy = '';
      }
      // מי שעומד לצאת מהמסלול ביציאה האמצעית, ממש ליד העמדות המזרחיות
      if (!p.atc && p.x > T.xM - 190 && ((q.phase === 'rollout' && q.xe === T.xM) || (q.phase === 'flare' && !isBig(q.info)) || (q.phase === 'approach' && !isBig(q.info) && p.x > T.xM - 160 && etaT(q) + clearT(q.info) < 58) || (q.phase === 'taxi_in' && q.nz > T.zH + 2 && q.nx > p.x - 20))) return false;
      const to = q.phase === 'taxi_in' || (q.phase === 'tow_in' && q.nz < T.zH + 30) ? (q.stand ? q.stand.x : p.x) : q.phase === 'taxi_out' && q.nz < T.zH + 5 ? T.x0 : q.phase === 'tow_out' && q.nz < T.zH + 5 ? L.ring.w : null;
      if (to != null && q.nx > p.x - side && (q.phase === 'tow_in' || d < ahead * TAXI_V) && d < 520 && p.x > Math.min(q.nx, to) - side && p.x < Math.max(q.nx, to) + side) return false;
    }
    return true;
  }
  /** קל שיוצא מהנתיב שלו אל הציר: מחכה בקישור עד שאין מי שעובר. מחזיר כמה מטרים נשארו לו עד קו העצירה, או null */
  function gaMerge(p) {
    if (!p.back || p.mok || p.nz > T.z - 24) return null;
    const left = T.z - 32 - p.nz;   // קצה הכנף של רחב על הציר מגיע עד כאן
    if (left > 30) return null;
    for (const q of planes) if (q !== p && !(q.phase === 'taxi_in' && q.v < 0.5 && q.nx > L.ga.linkX + 22) && ['taxi_in', 'taxi_out', 'tow_in', 'start', 'pushback'].includes(q.phase) && q.nz > T.z - 16 && q.nz < RW.z - RW.w / 2 && q.x > L.ga.linkX - 40 && q.nx < L.ga.linkX + 190) return Math.max(0, left);
    p.mok = true; return null;
  }
  /** על הציר, ממזרח ליציאה האמצעית: נותנים לעבור למי שיוצא (או עומד לצאת) בה — שם אין איפה לחכות. מחזיר מהירות מותרת */
  function yieldMid(p) {
    if (p.atc || p.nx < T.xM + 60.5 /* אותו גבול כמו midJam: מי שכבר חוסם — ממשיך, ולא עומד */ || p.nx > T.xM + 420 || p.nz > T.zH + 6 || p.nz < T.z - 6) return 1e9;
    for (const q of planes) if (q !== p && q.xe === T.xM && ((q.phase === 'rollout' && q.nx > T.xM - 520) || (q.phase === 'taxi_in' && q.nz > T.z + 2 && q.nx > T.xM - 30))) return Math.sqrt(Math.max(0, 2 * TAXI_DEC * 0.8 * (p.nx - T.xM - 62)));
    return 1e9;
  }
  const fromEast = (q) => (q.phase === 'taxi_in' && q.xe === T.x1) || (q.phase === 'taxi_out' && q.ga);

  // ---------- צעד ----------
  function step(p, dt) {
    p.t += dt;
    const I = p.info;
    switch (p.phase) {
      case 'parked': {
        p.lights = { nav: false, beacon: false, strobe: false, landing: false, taxi: false };
        if (p.depPending) { p.depWait += dt; p.lights.beacon = p.depWait > 20; if (p.atc && (!ground || ground.pushReady(p)) && !(p.open > 0 && p.info.visor)) undock(p); }   // בשגרה — schedule()
        break;
      }
      case 'docking': {
        p.lights.beacon = p.t < 6; p.lights.taxi = false; p.lights.nav = p.t < 10;
        if (p.t > 22) { p.phase = 'parked'; p.t = 0; }
        break;
      }
      case 'undock': {
        p.lights.nav = true; p.lights.beacon = p.t > 8;
        if (p.t > (p.stand && p.stand.bridge && !p.atc ? 18 : 6) && (p.atc ? !planes.some((q) => q !== p && !q.ga && ['pushback', 'start', 'taxi_out'].includes(q.phase) && q.nz < T.zH + 5 && Math.abs(q.x - p.x) < (p.info.span + q.info.span) / 2 + 12) : laneFree(p))) { p.phase = 'pushback'; p.t = 0; p.path = pushPath(p); p.s = 0; p.v = 0; }
        break;
      }
      case 'pushback': {
        // הראשיים על הנתיב, האף בכיוון ההפוך לתנועה
        const end = p.path[p.path.length - 1].s;
        let target = Math.min(p.ga ? 2 : PUSH_V, Math.sqrt(Math.max(0, 2 * 0.4 * (end - p.s))));
        if (ground && !ground.clearFor(p)) target = 0;      // כלי שירות מאחור — עוצרים עד שיפנה
        // נעצר עוד לפני כביש השירות: לא סוגר בינתיים את הציר למי שעובר, וממשיך כשגם הציר וגם הכביש פנויים (אחרי יותר משלוש דקות — נותנים לו)
        if (!p.atc) {
          if (!target && p.v < 0.05 && (p.s < 9 || p.nz + I.L < T.z - 22) && p.t > 2 && p.t < 200) p.stuck = true;
          else if (p.stuck && (p.t >= 200 || laneFree(p))) p.stuck = false;
          if (p.stuck) target = 0;
        }
        p.v = towards(p.v, target, dt, 0.5, 0.6);
        p.s += p.v * dt;
        const q = sampleAt(p.path, p.s, _q);
        p.x = q.x; p.z = q.z; p.heading = wrapA(q.h + Math.PI);
        noseFromMains(p);
        if (p.s >= end - 0.05 && p.v < 0.05) {
          p.phase = 'start'; p.t = 0;
          if (p.stand) { if (standBusy.get(p.stand.id) === p) standBusy.delete(p.stand.id); p.stand = null; }   // (אולי הנוחת הבא כבר שמר אותה)
        }
        break;
      }
      case 'start': {
        p.v = 0;
        if (ground && !ground.noseClear(p)) p.t = Math.min(p.t, p.atc ? 5 : START_T);   // הגורר עוד לפני האף
        if (needs(p, 'taxi')) p.t = Math.min(p.t, 24);   // מבקש אישור הסעה
        if (p.visit === 'in' && p.t > START_T) { moves.leave(p); break; }
        if ((!p.atc && p.t > START_T) || p.t > 25 || (p.atc && p.t > 6 && !needs(p, 'taxi'))) { p.phase = 'taxi_out'; p.t = 0; p.path = taxiOutPath(p); p.s = 0; p.lights.taxi = true; }
        break;
      }
      case 'taxi_out': case 'hold': {
        p.lights.taxi = true; p.lights.nav = true; p.lights.beacon = true;
        const sHold = holdS(p.path);
        let target = groundTarget(p, p.atc ? 15 : TAXI_V, true);
        const runwayBusy = p.atc ? needs(p, 'takeoff') || runwayBlocked(p) : p.s > sHold - 60 && !mayLineup(p);
        if (!p.atc) { const m = gaMerge(p); target = Math.min(target, yieldMid(p), p.back && !p.mok ? 1e9 : queueV(p), m == null ? 1e9 : Math.sqrt(2 * TAXI_DEC * 0.8 * m)); }
        // (גם מי שכבר על קו ההמתנה — עומד; קודם המגבלה נגמרה בדיוק על הקו, והמטוס זחל ממנו אל מסלול תפוס)
        if (runwayBusy && p.s < sHold + 3) target = Math.min(target, Math.sqrt(Math.max(0, 2 * TAXI_DEC * 0.8 * (sHold - p.s))));
        // משמרת: תור לקו ההמתנה — עומדים על הציר עד שמי שלפנינו עלה (אורך מטוס שלם בין השניים)
        if (p.atc && p.nx > T.x0 + 60) for (const q of planes) if (q !== p && (q.phase === 'hold' || q.phase === 'lineup' || q.phase === 'taxi_out') && q.nz > tz(q) + 3) target = Math.min(target, Math.sqrt(Math.max(0, 2 * TAXI_DEC * 0.8 * (p.nx - T.x0 - 74))));
        p.v = towards(p.v, target, dt, TAXI_ACC, TAXI_DEC);
        if (p.v < 0.5) p.stood = (p.stood || 0) + dt;   // כמה עמד בדרך למסלול
        p.s += p.v * dt;
        trail(p);
        if (runwayBusy && p.s >= sHold - 1.5 && p.v < 0.2) { if (p.phase !== 'hold') stats.holds++; p.phase = 'hold'; }
        else if (p.phase === 'hold' && !runwayBusy) p.phase = 'taxi_out';
        if (p.s > sHold + 5) { p.phase = 'lineup'; p.t = 0; p.lights.strobe = true; p.lights.landing = true; }
        break;
      }
      case 'lineup': {
        const end = p.path[p.path.length - 1].s;
        const go = !p.atc && mayRoll(p), vl = p.atc ? 9 : p.s > end - 70 && go ? 13 : 9, target = go ? vl : Math.min(groundTarget(p, vl, true, 9), vl);
        p.v = towards(p.v, target, dt, 1.5, 1.6);
        p.s += p.v * dt;
        trail(p);
        p.y = rY;
        if (go && p.s >= end - 30) { p.phase = 'roll'; p.t = 4; p.heading = Math.PI / 2; p.z = rz(p); p.lights.taxi = false; break; }   // המסלול פנוי — ממריאים בתנועה, בלי עצירה
        if (p.atc && p.s >= end - 42) { p.phase = 'roll'; p.t = 4; p.heading = Math.PI / 2; p.z = rz(p); p.lights.taxi = false; break; } // משמרת: המראה בתנועה, בלי עצירה
        if (p.s >= end - 0.4 && p.v < 0.1 && (p.atc || go)) { p.phase = 'roll'; p.t = p.atc ? 0 : 3; p.v = 0; p.heading = Math.PI / 2; p.z = rz(p); p.lights.taxi = false; }
        break;
      }
      case 'roll': case 'rotate': {
        // תאוצה: יורדת מעט עם המהירות (גרר); הראשיים על הציר
        // מישהו על המסלול לפנינו: לא משחררים בלמים; ואם כבר התחלנו ועוד אפשר לעצור — מפסיקים את ההמראה ומחכים שיתפנה
        if (p.phase === 'roll' && playerAhead(p, 1500, p.info.span * 0.5) < 1e8) {
          if (p.v < 0.1) { p.v = 0; p.t = 0; break; }
          if (p.v < 45) { p.v = Math.max(0, p.v - 4 * dt); p.x += p.v * dt; noseFromMains(p); break; }
        }
        if (p.t < 4) break; // הספק מלא, בלמים משתחררים
        const a = I.acc * (p.atc ? 1 : THRUST) * (1 - 0.25 * (p.v / I.vr) ** 2);
        p.v += a * dt;
        p.x += p.v * dt; p.z = rz(p); p.heading = Math.PI / 2;
        noseFromMains(p);
        if (p.phase === 'roll' && p.v >= I.vr) { p.phase = 'rotate'; stats.maxVr = Math.max(stats.maxVr, p.v); p.vr = p.v; p.xr = p.x; }
        if (p.phase === 'rotate') {
          p.pitch = Math.min(p.pitch + 3 * D2R * dt, 15 * D2R);
          const lift = SLOW.has(I) ? 6 * D2R : 8 * D2R;
          if (p.pitch >= lift) { p.phase = 'climb'; p.t = 0; p.tAir = 0; p.vy = 0; p.xLift = p.x; p.vLift = p.v; }
        }
        p.y = rY;
        break;
      }
      case 'climb': {
        const maxP = (SLOW.has(I) ? 11 : 15) * D2R;
        p.pitch = Math.min(p.pitch + 3 * D2R * dt, maxP);
        // זווית מסלול: עולה בהדרגה ל-~8°–9° (כמו טיפוס אמיתי ב-V2+10)
        const gam = Math.min(p.t / 5, 1) * (SLOW.has(I) ? 6.5 : 8.5) * D2R;
        p.v = Math.min(p.v + 0.9 * dt, I.vr + 28);
        if (p.y - rY > 4) p.tAir = (p.tAir || 0) + dt;
        if (p.t > 3 && !I.fixed) p.gear = Math.max(0, p.gear - dt / 8);
        // פנייה ימינה (דרומה, אל הים) מעל 250 מ'
        const hAGL = p.y - rY, near0 = atc && p.atc && p.around;
        let targetH = Math.PI / 2;
        if (hAGL > (p.ga ? 90 : 250)) targetH = p.info.vr < 45 ? 2.9 : p.ga ? 2.6 : 2.3;
        if (near0) targetH = hAGL > 70 ? 1.95 : Math.PI / 2; // סיבוב נוסף במשמרת: הצידה, מעל הים — לא מעל הממריאים
        const dh = dAng(p.heading, targetH);
        const rate = Math.max(-1.5 * D2R, Math.min(1.5 * D2R, dh * 0.5));
        p.heading = wrapA(p.heading + rate * dt);
        p.roll = towards(p.roll, rate > 0.2 * D2R ? 18 * D2R : 0, dt, 3 * D2R, 3 * D2R);
        const hv = p.v * Math.cos(gam);
        p.x += Math.sin(p.heading) * hv * dt; p.z += -Math.cos(p.heading) * hv * dt;
        p.vy = p.v * Math.sin(gam); p.y += p.vy * dt;
        if (p.lights.landing && hAGL > 600) p.lights.landing = false;
        const near = atc && p.atc && p.around; // סיבוב נוסף במשמרת: סיבוב קצר
        if ((near ? p.x > 4300 : Math.hypot(p.x - 1900, p.z - 3600) > (I.vr < 45 ? 5000 : 11000)) || p.y > 2200) {
          if (p.around) { // סיבוב נוסף: חוזרים לתחילת הגישה (11 ק"מ מכאן — לא נראה)
            p.around = false; p.phase = 'approach'; p.t = 0; p.roll = 0; p.x = (p.tdz || RW.tdz) - 9000; p.v = I.vapp + 16; if (!near) again(p); p.z = rz(p); p.heading = Math.PI / 2;
            if (near) { p.x = RW.tdz - 5600; for (let k = 0; k < 6; k++) for (const q of planes) if (q !== p && q.phase === 'approach' && Math.abs(q.x - p.x) < 2600) p.x = q.x - 2600; } // לא על מטוס אחר שבגישה
            if (near) p.v = I.vapp + 4; p.y = rY + ((p.tdz || RW.tdz) - p.x) * GLIDE; p.vy = -p.v * GLIDE; p.pitch = 2.5 * D2R; p.gear = I.fixed ? 1 : 0; p.lights.landing = true;
          } else { p.phase = 'gone'; p.t = 0; stats.takeoffs++; }
        }
        break;
      }
      case 'approach': case 'flare': {
        // מהירות: יורדת ל-Vapp עד 4 ק"מ מהמגע; הגלגלים יורדים ב-~5 ק"מ (בערך 260 מ')
        const dist = (p.tdz || RW.tdz) - p.x;
        const vT = p.slow ? I.vapp - 9 : (dist > 4000 ? I.vapp + 16 * Math.min(1, (dist - 4000) / 4000) : I.vapp) * (!p.atc && simT - easeT < 1.5 && dist > 900 ? easeK : 1) * (p.atc || dist > 2600 || dist < 150 ? 1 : lateK(p));
        p.v = towards(p.v, vT, dt, 1, 0.9);
        if (dist < 5200) p.gear = Math.min(1, p.gear + dt / 10);
        const hAGL = p.y - rY;
        if (p.phase === 'approach') {
          // רחב נוחת ליד רחב שעל הציר: זזים כמה מטרים דרומה כבר בגישה
          if (!p.atc && isBig(I) && dist < 2600) for (const q of planes) if (q !== p && q.phase.startsWith('taxi') && isBig(q.info) && q.nz < RW.z - RW.w / 2 && q.nz > T.z - 4) {
            const o = Math.min(12, (q.info.span + I.span) / 2 + 2.4 + tz(q) - RW.z); if (o > rz(p) - RW.z) p.rzo = Math.min(o, rz(p) - RW.z + 0.8 * dt);
          }
          const yG = rY + dist * GLIDE;
          p.vy = -p.v * GLIDE + (yG - p.y) * 0.5;
          p.pitch = towards(p.pitch, 2.5 * D2R, dt, 1 * D2R, 1 * D2R);
          // מישהו על המסלול: סיבוב נוסף — מטפסים, מתרחקים וחוזרים לגישה חדשה (סוף climb)
          if (hAGL > 9 && ((hAGL < (atc && p.atc ? 16 : 45) && (playerOnRunway() || needs(p, 'land'))) || (hAGL < (p.atc ? 16 : 10.2) && !runwayFreeFor(p)))) { p.phase = 'climb'; p.t = 0; p.around = true; p.vLift = p.v; stats.arounds = (stats.arounds || 0) + 1; break; }
          if (hAGL < 9) { p.phase = 'flare'; p.t = 0; p.slow = false; }
        } else {
          p.vy = towards(p.vy, -0.9, dt, 0.65, 0.65);
          p.pitch = towards(p.pitch, 5.5 * D2R, dt, 1.4 * D2R, 1.4 * D2R);
          p.v = Math.max(p.v - 0.6 * dt, I.vapp - 6);
        }
        p.roll = Math.sin(simT * 0.37 + serial) * 1.2 * D2R * Math.min(1, hAGL / 60);
        p.x += p.v * dt; p.z = rz(p); p.heading = Math.PI / 2;
        p.y += p.vy * dt;
        if (p.y <= rY) {
          p.y = rY; p.vy = 0; p.roll = 0;
          p.phase = 'rollout'; p.t = 0; p.xTd = p.x; p.vTd = p.v;
          setLand(p, p.x + p.info.mainZ, false);
        }
        noseFromMains(p);
        break;
      }
      case 'rollout': case 'taxi_in': {
        p.y = rY;
        // הורדת האף (‎~2°/שנ׳), בלימה עד מהירות הסעה
        if (p.pitch > 0) {
          p.pitch = Math.max(0, p.pitch - 2 * D2R * dt);
          p.x += p.v * dt; p.v -= (p.atc ? 0.6 : 1.5) * dt; noseFromMains(p);
          // ממשיכים על הציר עד שהאף על הקרקע; מסנכרנים את s למיקום האף
          p.s = Math.max(0, p.nx - (p.xTd + p.info.mainZ));
          break;
        }
        const roll = p.atc && p.nx < T.x1 - 470 ? 46 : 13; // במשמרת המטוסים מפנים את המסלול מהר
        // בשגרה: בולמים כך שמגיעים לפנייה של היציאה ב-9 מ'/שנ' — לא זוחלים על המסלול
        const out = !p.atc && p.phase === 'rollout', brake = Math.max(I.dec, 3.2);
        if (out && p.xe === T.xM && !p.back && p.sTurn - p.s > 30 && p.sTurn - p.s < 330 && midJam(p) && !gaOut()) setLand(p, p.nx, true);
        let vOut = out ? Math.min(54, Math.sqrt(121 + 2 * brake * 0.92 * Math.max(0, p.sTurn - p.s))) : 0;
        if (out && p.xe === T.xM && midJam(p)) vOut = Math.min(vOut, Math.sqrt(4 * Math.max(0, p.sTurn - p.s + 8)));
        if (out && p.xe === T.xM && planes.some((q) => q !== p && fromEast(q) && q.nz < T.zH + 6 && q.nz > T.z - 6 && q.nx < T.xM + 44 && q.nx > T.xM - q.info.L)) vOut = Math.min(vOut, Math.sqrt(4 * Math.max(0, p.sTurn - p.s + 8)));   // מישהו עובר בדיוק מול היציאה
        const target = out ? Math.min(vOut, groundTarget(p, 54, true, 11)) : groundTarget(p, p.phase === 'rollout' ? roll : p.atc ? 15 : TAXI_V, true);
        if (out) { p.v = towards(p.v, target, dt, 0.8, brake); if (p.nx > p.xe - 200) p.lights.landing = false; }
        else if (p.phase === 'rollout') { const lim = needs(p, 'gate') ? Math.sqrt(2 * TAXI_DEC * 0.75 * Math.max(0, exitS(p.path) - p.s)) : roll; /* r9-planes: גם הענק נעצר ביציאה וממתין לשער */ p.v = towards(p.v, Math.min(target, roll, lim), dt, 0.5, I.dec); if (p.v <= 13.05 && p.nx > RW.x1 - 160) { p.phase = 'taxi_in'; p.lights.landing = false; p.lights.strobe = false; p.lights.taxi = true; } }
        else {
          // בכניסה לעמדה (מצפון לציר ההסעה): כלי שירות בדרך — עוצרים עד שיפנה
          let tgt = ground ? Math.min(target, ground.taxiCap(p)) : target;
          tgt = Math.min(tgt, yieldMid(p));
          // קל: הנתיב שלו תפוס במי שיוצא — מחכים לפני הקישור אליו
          if (p.back && p.nz > T.z - 6 && p.nz < T.zH && planes.some((q) => q !== p && q.back && ['pushback', 'start', 'taxi_out'].includes(q.phase) && q.nz < T.z - 6)) tgt = Math.min(tgt, Math.sqrt(Math.max(0, 2 * TAXI_DEC * 0.8 * (p.nx - L.ga.linkX - 26))));
          // מחוץ למסלול, בקישור המזרחי: ממתין לשער (משמרת במגדל)
          if (needs(p, 'gate')) { const se = exitS(p.path); if (p.s < se + 6) { tgt = Math.min(tgt, Math.sqrt(Math.max(0, 2 * TAXI_DEC * 0.8 * (se - p.s)))); if (se - p.s < 1.2 && p.v < 0.3) { p.v = 0; p.phase = 'gatewait'; break; } } }
          p.v = towards(p.v, tgt, dt, TAXI_ACC, needs(p, 'gate') ? Math.max(TAXI_DEC, I.dec) : TAXI_DEC);
        }
        p.s += p.v * dt;
        trail(p);
        if (p.phase === 'rollout' && p.nz < RW.z - RW.w / 2) { p.phase = 'taxi_in'; p.lights.landing = false; p.lights.strobe = false; p.lights.taxi = true; }
        if (p.phase !== 'rollout') p.y = gY;
        const end = p.path[p.path.length - 1].s;
        if (p.phase === 'taxi_in' && p.s >= end - 0.3 && p.v < 0.08) {
          p.v = 0; p.phase = 'docking'; p.t = 0; p.heading = 0; if (p.visit !== 'out') stats.landings++;
          p.nx = p.stand.x; p.nz = standOriginZ(p.stand, p.type); p.x = p.nx; p.z = p.nz + p.info.mainZ;
          if (p.stand.bridge) emitB({ stand: p.stand.id, dock: true, door: doorOf(p) });
        }
        break;
      }
      case 'tow_out': case 'tow_in': case 'ring_hold': case 'park_push': case 'park_start': moves.step(p, dt); break;   // לחניון ובחזרה, בדרך ההיקפית (moves.js)
      case 'gatewait': p.v = 0; p.lights.taxi = true; if (!needs(p, 'gate')) p.phase = 'taxi_in'; break; // מחכה שהמגדל יגיד לאיזה שער
      default: break;
    }
  }
  // המסלול פנוי לנחיתה של p: אף מטוס או רכב עליו. הכלל מהמשחק הקודם: מי שכבר ממריא וגבוה מ-4 מ' — לא תופס אותו
  function runwayFreeFor(p) {
    if (atc && atc.block) return false;
    const t = 4.2 + Math.max(0, 72 - p.info.vapp) * 0.15;   // היישור: שנ' עד הנגיעה
    for (const q of planes) {
      if (q === p) continue;
      if (q.phase === 'rollout' || q.phase === 'lineup') return false;
      if (q.phase === 'taxi_in' && q.nz > RW.z - RW.w / 2 && (!p.atc || q.nx < T.x1 - 60)) return false;
      if (q.phase !== 'roll' && q.phase !== 'rotate') continue;
      // עד הנגיעה הוא כבר באוויר, רחוק לפנינו — אפשר לנחות
      const up = q.phase === 'rotate' ? 2.5 : Math.max(0, q.info.vr - q.v) / (q.info.acc * 0.76) + 3.5;
      if (p.atc || up > t || q.x < p.x + (p.info.vapp < 45 ? 150 : q.ga ? 450 : 700)) return false;
    }
    return true;
  }
  /** בקטע האחרון, והממריא שלפנינו עוד רץ: מאטים מעט, שיהיה באוויר כשניגע */
  function lateK(p) {
    let k = 1; const e = etaT(p);
    for (const q of planes) {
      if (q === p || (q.phase !== 'roll' && q.phase !== 'rotate')) continue;
      const m = (q.phase === 'rotate' ? 2.5 : Math.max(0, q.info.vr - q.v) / (q.info.acc * 0.76) + 3.5) + (p.info.vapp < 45 || q.ga ? 10 : 6.5) - e;
      if (m > 0) k = Math.min(k, m > 2.5 ? 0.87 : 0.93);
    }
    return k;
  }
  /** מי שכבר באוויר לפנינו, איטי מאיתנו וקרוב — נותנים לו להתרחק */
  const AHEAD = 2200, slowAhead = (q, p) => q.v < p.info.vr && q.x - T.x0 < AHEAD && q.z < RW.z + 150;
  const onRunway = (q) => (q.phase === 'rollout' || q.phase === 'taxi_in') && q.z > RW.z - RW.w / 2 - 3;
  /** כמה שניות עד שהמסלול פנוי לריצה */
  function rollWait(p) {
    let w = 0;
    for (const q of planes) {
      if (q.phase === 'flare') w = Math.max(w, etaT(q) + clearT(q.info) + 1);
      else if (onRunway(q)) w = Math.max(w, q.phase === 'taxi_in' ? 2 : Math.max(2, clearT(q.info) + 1 - q.t));
      else if (q.phase === 'roll' || q.phase === 'rotate') w = Math.max(w, Math.max(0, (q.info.vr - q.v) / (q.info.acc * 0.85)) + 7 + (isBig(q.info) ? 8 : 0), q.info.vr < p.info.vr - 20 ? (AHEAD - q.x + T.x0) / (q.info.vr + 10) : 0);
      else if (q.phase === 'climb' && !q.around) { w = Math.max(w, 3 + (isBig(q.info) ? 8 : 0) - (q.tAir || 0)); if (slowAhead(q, p)) w = Math.max(w, (AHEAD - q.x + T.x0) / q.v); }
    }
    return w;
  }
  let easeT = -9, easeK = 0.88;
  const LINE_M = 1;
  /** קו ההמתנה → המסלול (בשגרה): הנוחת כבר עבר, ויש זמן לרוץ ולהתנתק לפני הנוחת הבא */
  function mayLineup(p) {
    if (playerOnRunway()) return false;
    const need = Math.max(isBig(p.info) ? 24 : 17, rollWait(p)) + rollT(p.info) + LINE_M;

    // רחב עומד על הציר ומחכה לתור שאנחנו בראשו: רצים קצת יותר דרומה (עד 12 מ') ועוברים לידו, אחרת אף אחד לא זז
    if (isBig(p.info) && !p.atc && p.phase === 'hold' && p.v < 0.1 && p.stood > 25) for (const q of planes) if (q !== p && q.phase === 'taxi_in' && q.v < 0.5 && q.nz < RW.z - RW.w / 2 && isBig(q.info) && clash(q, p)) {
      const o = (q.info.span + p.info.span) / 2 + 2.4 + tz(q) - RW.z;
      if (o <= 12) { p.rzo = o; p.path = filletPath([[p.nx, p.nz], [T.x0, rz(p)], [T.x0 + 105, rz(p)]], [0, 24, 0], 2); p.s = 0; }
    }
    for (const q of planes) {
      if (q === p) continue;
      if (q.phase === 'lineup') return false;
      if ((q.phase === 'roll' || q.phase === 'rollout') && q.x < T.x0 + 420) return false;
      if (q.phase === 'flare' && q.x < T.x0 + 420) return false;
      if (q.phase === 'approach' && etaT(q) < need) { if (etaT(q) > 38 && need - etaT(q) < (p.stood > 45 ? 14 : 7)) { easeT = simT; easeK = p.stood > 45 ? 0.8 : 0.88; } return false; }   // חסרות שניות ספורות: כל מי שבגישה מאט מעט, יחד, והמרווחים ביניהם נשמרים
      // שני רחבים במקביל, אחד על הציר — הכנפיים כמעט נוגעות. מותר רק אם הוא יפנה לעמדה שלו לפני שנגיע אליו
      if (isBig(q.info) && isBig(p.info) && clash(q, p) && (q.phase === 'pushback' || onRunway(q) || (q.phase === 'taxi_in' && q.nz > T.z + 4 && (q.nx - q.stand.x) / 11 + 32 > 18 + Math.sqrt(Math.max(0, q.stand.x - T.x0 - 130) / 1.2)))) return false;
    }
    return true;
  }
  /** על הקו, וכל המסלול לפנינו פנוי */
  function mayRoll(p) {
    if (playerOnRunway()) return false;
    for (const q of planes) {
      if (q === p) continue;
      if (onRunway(q) || q.phase === 'roll' || q.phase === 'rotate' || q.phase === 'flare') return false;
      if (q.phase === 'climb' && !q.around && ((q.tAir || 0) < 3 + (isBig(q.info) ? 8 : 0) || slowAhead(q, p))) return false;
      if (q.phase === 'approach' && etaT(q) < rollT(p.info) - 8) return false;
    }
    return true;
  }
  /** אחרי סיבוב נוסף: חוזרים לגישה מאחורי האחרון שכבר בגישה, וכל התור זז */
  function again(p) {
    let last = 0;
    for (const q of planes) if (q !== p && (q.phase === 'approach' || q.phase === 'flare')) last = Math.max(last, etaT(q));
    const D = finalOf(p.info); let d = D;
    while (etaFrom(p.info, d) < last + 74) d += 100;
    p.x = p.tdz - d; p.v = p.info.vapp + (d > 8000 ? 16 : 0);
    if (d > D) sched.skip();
  }
  function holdS(path) { for (const q of path) if (q.z >= holdZ) return q.s; return path[path.length - 1].s; }
  // המסלול תפוס: מטוס נוחת שיגיע לנגיעה בתוך 100 שנ׳, או מטוס על המסלול (גלגול/נחיתה), או מטוס אחר שכבר עלה למסלול
  function runwayBlocked(self) {
    if (playerOnRunway() || (atc && atc.block)) return true;
    for (const q of planes) {
      if (q === self) continue;
      if (q.phase === 'approach' || q.phase === 'flare') { const tt = (RW.tdz - q.x) / Math.max(30, q.v); if (tt < (self.atc ? 34 : 100)) return true; }
      if (q.phase === 'rollout' || q.phase === 'lineup' || q.phase === 'roll' || q.phase === 'rotate') return true;
      if ((q.phase === 'gatewait' || q.phase === 'taxi_in') && q.z > RW.z - RW.w / 2 - 3) return true;   // עומד ביציאה, והזנב עוד על המסלול
      if (q.phase === 'climb' && q.t < 8) return true;
      if (!self.atc && q.phase === 'taxi_in' && q.info.span + self.info.span > 125 && self.phase !== 'lineup') return true; // r9-planes: שני ענקים — לא ממריאים כשהשני מסיע במקביל, הכנפיים כמעט נוגעות
    }
    return false;
  }

  // ---------- api ----------
  const _rk = [];
  const fidsInfo = {
    get simT() { return simT; }, tdz: RW.tdz, readyIn, plans: sched.plans,
    /** בעוד כמה שניות כל חונה צפוי לצאת מהשער: לפי הסדר שבו הם מוכנים, אחד בין שתי נחיתות */
    departures(out) {
      _rk.length = 0; out.clear();
      for (const p of planes) if ((p.phase === 'parked' || p.phase === 'docking') && p.visit !== 'in') _rk.push([p, Math.max(p.readyT != null ? 0 : 12, readyIn(p)) + (p.depPending ? 0 : 8)]);
      _rk.sort((a, b) => a[1] - b[1]);
      let t = 0; for (const [p, r] of _rk) { const at = Math.max(r, t); out.set(p.id, at); t = at + 75; }
      return out;
    },
  };
  opened = true;
  sched.fill();   // הנחיתות הבאות — כבר על הלוח
  {   // בפתיחה: מטוס אחד כבר מסיע למסלול, כך שההמראה הראשונה באה מיד אחרי הנחיתה הראשונה
    const s = L.stands.find((q) => q.id === 'G4'), p = newPlane('AC-QJ-01', liveryFor(s, 'AC-QJ-01', 3));
    parkAt(p, s); p.t = 500; flights.parked(p); standBusy.delete(s.id); p.stand = null;
    p.nx = T.x0 + 330; p.nz = tz(p); p.x = p.nx + p.info.mainZ; p.z = p.nz; p.heading = 1.5 * Math.PI;
    p.phase = 'taxi_out'; p.v = TAXI_V; p.path = taxiOutPath(p); p.s = 0; p.lights = { nav: true, beacon: true, strobe: false, landing: false, taxi: true };
  }
  // המטען הכבד: בעמדה האף עולה והכבש נפרש, משאיות נכנסות ויוצאות (bigload.js); לפני היציאה — המשאית יוצאת, והאף נסגר
  function visor(p, dt) {
    const want = p.phase === 'parked' && p.t > 8 && !p.depPending && readyIn(p) > 45, o = p.open || 0;
    if (nose) nose.update(dt, p, want && o > 0.98);
    if (want) p.open = Math.min(1, o + dt / 10); else if (o > 0 && (!nose || nose.clear())) p.open = Math.max(0, o - dt / 10);
  }
  // far — השחקן רחוק מהשדה: צעד אחד מכל FAR, עם הזמן שהצטבר (‎1/15 שנ'; live60 --dt 15). frame ממשיך את המטוסים לפי המהירות, ולכן מי שבאוויר חלק
  // far = 2 — רחוק מאוד (מעל 900 מ'): אחד מכל 8 (live60 --dt 7.5)
  const FAR = 4; let farT = 0, farN = 0;
  function update(dt, far = false) {
    if (far && !atc && !(ground && ground.job && ground.job.active())) { farT += dt; if (++farN < FAR * far) return; dt = farT; } else dt += farT;
    farT = 0; farN = 0;
    simT += dt;
    seePlayer();
    schedule();
    for (const p of planes) {
      // חונה, והכול כבר כבוי ומקופל: רק השעון שלו זז (p.idle נגמר כשמשהו בו משתנה)
      if (p.phase === 'parked' && !p.depPending && !p.info.visor && p.idle === p.lights) { p.t += dt; continue; }
      p.idle = null;
      p.px = p.x; p.py = p.y; p.pz = p.z;
      step(p, dt);
      if (p.info.visor) visor(p, dt);
      // r10-planes: קצות הכנף המתקפלים — זקופים בעמדה ובהסעה, נפרשים ליד המסלול, ומתקפלים אחרי שמפנים אותו
      else if (p.info.fold) { const out = ['approach', 'flare', 'rollout', 'hold', 'lineup', 'roll', 'rotate', 'climb'].includes(p.phase) || (p.phase === 'taxi_out' && p.nx < T.x0 + 260); p.open = p.open == null ? +out : out ? Math.min(1, p.open + dt / 12) : Math.max(0, p.open - dt / 12); }
      p.vx = (p.x - p.px) / dt; p.vyw = (p.y - p.py) / dt; p.vz = (p.z - p.pz) / dt;
      if (p.phase === 'parked' && !p.depPending && p.t > 1 && !p.vx && !p.vz && !p.vyw && !p.open) p.idle = p.lights;
    }
    if (nose && nose.step) nose.step(dt, planes); // בדיקות node; במשחק אזור התובלה רץ עם הנמל
    if (ground) { try { ground.update(dt, planes); } catch (e) { if (ctx && ctx.warn) ctx.warn('שירותי הקרקע: ' + e.message); ground = null; } }
    flights.update(planes, fidsInfo, dt);
    fidsT += dt;
    if (fidsT >= 2) { fidsT = 0; const b = flights.rows(); emit('airport:flights', b); for (const g of flights.gateNews(planes, L.stands)) emit('airport:gate', g); emit('airport:turns', { rows: turnRows(b) }); }
    // מטוסים שעזבו — משחררים
    for (let i = planes.length - 1; i >= 0; i--) if (planes[i].phase === 'gone') { fleet.remove(planes[i].h); planes.splice(i, 1); }
  }
  // סרט הפתיחה (ui/opening/film.js): המטוס שלו נוחת כאן — מי שבאוויר בגישה, על המסלול או בטיפוס לא מצויר, ואף אחד לא יוצא לדרך.
  // בסוף הסרט הכול ממשיך; מי שהיה בגישה מתחיל אותה מרחוק (לא מופיע פתאום מעל המסלול)
  let hold = false;
  const HOT = new Set(['approach', 'flare', 'rollout', 'lineup', 'roll', 'rotate', 'climb']);
  function runwayHold(on) {
    if (on === hold) return;
    hold = !!on;
    if (!hold) return;
    let k = 0;   // (כמה בגישה יחד — כל אחד רחוק מקודמו, ולא כולם באותה נקודה)
    for (const p of planes) if (p.phase === 'approach' || p.phase === 'flare') { const d = 9000 + 5200 * k++; p.phase = 'approach'; p.x = (p.tdz || RW.tdz) - d; p.y = rY + d * GLIDE; p.gear = p.info.fixed ? 1 : 0; noseFromMains(p); }
    if (k) sched.restart(simT + 130 + 75 * k);
  }
  function frame() {
    if (nose && nose.frame) nose.frame();
    for (const p of planes) {
      if (p.idle && p.drawn === p.idle) continue;   // חונה ולא השתנה — כבר מצויר במקומו
      p.drawn = p.idle;
      fleet.set(p.h, { x: p.x + (p.vx || 0) * farT, y: p.y + (p.vyw || 0) * farT, z: p.z + (p.vz || 0) * farT, heading: p.heading, pitch: p.pitch, roll: p.roll, gear: p.gear, open: p.open, lights: p.lights, visible: !(hold && HOT.has(p.phase)), v: p.v });
    }
  }
  return {
    update, frame, moves, atc: atcApi, runwayHold, schedule: sched,
    planes: () => planes.map((p) => ({ id: p.id, type: p.type, x: p.x, y: p.y, z: p.z, vx: p.vx, vy: p.vyw, vz: p.vz, phase: p.phase })),
    snapshot: () => ({
      t: r1(simT), next: r1(sched.plans.length ? sched.plans[0].tt : 0), plans: sched.plans.map((q) => ({ key: q.key, type: q.type, stand: q.s.id, livery: q.liv, at: r1(q.tt) })),
      bridges: bridgeLog.slice(), landings: stats.landings, takeoffs: stats.takeoffs, holds: stats.holds, towOut: moves.stats.out, towIn: moves.stats.in,
      ground: ground ? ground.snapshot() : null,
      flights: flights.rows(),
      planes: planes.map((p) => ({ id: p.id, type: p.type, livery: String(p.livery), stand: p.stand ? p.stand.id : null, phase: p.phase, he: p.depPending ? 'גורר מתחבר' : (PHASE_HE[p.phase] || p.phase), x: r1(p.x), y: r1(p.y), z: r1(p.z), v: r1(p.v), pitch: r1(p.pitch / D2R), gear: r1(p.gear), heading: r1(p.heading / D2R) })),
    }),
    flights: () => flights.rows(),
    /** r5-econ: החברה air היא של טורבו (או כבר לא) — השם בלוחות, ומטוס שלה במרוחקות כשאין אף אחד */
    setHome(air, on) { home = on ? air : null; flights.rename(air, on); },
    dispose() { for (const p of planes) fleet.remove(p.h); planes.length = 0; },
  };
}

function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
