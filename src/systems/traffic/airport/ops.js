// שדה התעופה החי — מחזור החיים של המטוסים (סבב 3). דטרמיניסטי: רק dt (1/60) ו-ctx.rng('airport').
// נוחתים וממריאים מזרחה. תנועה אחת (המראה או נחיתה) כל 2–4 דקות, לסירוגין:
//   נחיתה:  approach (גישה ישרה, 3°, פנסים, גלגלים יורדים ב-~5 ק"מ) → flare → rollout (מגע על הראשיים, הורדת האף, בלימה)
//           → taxi_in (יציאה מזרחית, ציר ההסעה, פנייה לחנייה) → docking (השרוול מתחבר, ~20 שנ׳) → parked
//   המראה: undock (השרוול נסוג) → pushback (גרירה לאחור לציר) → start (הנעת מנועים) → taxi_out → hold (המתנה לפני המסלול)
//           → lineup → roll (תאוצה) → rotate (ב-Vr, ‏3°/שנ׳) → climb (גלגלים מתקפלים, פנייה) → gone
// המהירויות אמיתיות: Vr ≈ 140–155 קשר לסילון (72–80 מ'/שנ׳ ≈ 260–290 קמ"ש), ‏ATR ≈ 110 קשר; גישה 3°, נחיתה ב-~68 מ'/שנ׳.
// נקודת הייחוס של המטוס (pose): מרכז הגלגלים הראשיים. על הקרקע — גלגל האף על הקו והראשיים נגררים אחריו (גרור).
import { PLANE_INFO, standOriginZ, doorLocal, filletPath, sampleAt, PASSENGER_AIRLINES, CARGO_AIRLINES } from './layout.js';
import { createFlights } from './flights.js';

const D2R = Math.PI / 180, TAU = Math.PI * 2;
const GLIDE = Math.tan(3 * D2R);
const TAXI_V = 11, TURN_V = 4.5, TAXI_ACC = 0.7, TAXI_DEC = 1.1;
const wrapA = (a) => ((a % TAU) + TAU) % TAU;
const dAng = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const r1 = (x) => Math.round(x * 10) / 10;
const LIVERIES = 8; // מספר העטיפות שהצי מציע (fleet.liveries())
const PHASE_HE = { parked: 'חונה', docking: 'שרוול מתחבר', undock: 'שרוול נסוג', pushback: 'דחיפה לאחור', start: 'הנעה', taxi_out: 'הסעה למסלול', hold: 'ממתין לפני המסלול', lineup: 'עולה למסלול', roll: 'תאוצה', rotate: 'רוטציה', climb: 'טיפוס', approach: 'גישה', flare: 'יישור', rollout: 'בלימה', taxi_in: 'הסעה לשער', gone: 'עזב', gatewait: 'ממתין לשער' };

const CARGO = new Set(['AC-CG-01', 'AC-HC-01', 'AC-TB-01']), SLOW = new Set([PLANE_INFO['AC-TP-01'], PLANE_INFO['AC-TB-01']]);   // מטען ; טורבו־פרופ — טיפוס מתון

// nose — העמסה דרך האף של המטען הכבד (bigload.js) או null
export function createOps({ ctx, layout, fleet, emit, ground = null, nose = null, park = null }) {
  const L = layout;
  const rng = ctx && ctx.rng ? ctx.rng('airport') : mulberry(7);
  const rand = () => (typeof rng === 'function' ? rng() : rng.next());
  const gY = L.ground + 0.07, rY = L.runway.y;
  const planes = [];
  const everyone = () => { const m = park ? park.movers() : null; return m && m.length ? planes.concat(m) : planes; }; // r10-cargo: גם המטוסים שעוברים בין השערים לחניון (parking.js)
  const standBusy = new Map(); // stand.id → plane
  const bridgeLog = [];
  const emitB = (e) => { bridgeLog.push({ stand: e.stand, dock: e.dock, instant: !!e.instant, door: { x: r1(e.door.x), y: r1(e.door.y), z: r1(e.door.z) } }); if (bridgeLog.length > 40) bridgeLog.shift(); emit('airport:bridge', e); };
  let pushT = -999; // הדחיפה האחרונה: הגורר שלה צריך לחזור לחניון לפני הבאה (מאז שגם החניון מוציא מטוסים מהשערים)
  const FIRST = 190;   // הנחיתה הראשונה: הגורר של היוצא הראשון נשלח כבר בפתיחה, וההמראה באה זמן קצר אחריה
  let simT = 0, nextSlot = FIRST, nextKind = 'arr', serial = 0;
  const stats = { landings: 0, takeoffs: 0, maxVr: 0, holds: 0 };
  const nLiv = Math.max(1, (fleet.liveries && fleet.liveries().length) || LIVERIES);
  // לוח הטיסות (FIDS) — מהטיסות האמיתיות; נשלח כ-'airport:flights' כל 2 שנ׳ (הטרמינל, השלט בחזית, הטלפון)
  const flights = createFlights({ clock: ctx && ctx.clock });
  let fidsT = 0;

  // ---------- יצירה ----------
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
    p.stand = s; standBusy.set(s.id, p);
    const zo = standOriginZ(s, p.type);
    p.nx = s.x; p.nz = zo; p.heading = 0;
    p.x = s.x; p.z = zo + p.info.mainZ; p.y = gY; p.pitch = 0; p.roll = 0; p.v = 0; p.gear = 1;
    p.phase = 'parked'; p.t = 0;
  }
  const doorOf = (p) => {
    const d = doorLocal(p.type);
    return { x: p.nx + d.x, y: gY + d.y, z: p.nz + d.z };
  };
  function freeStands(type) { return L.stands.filter((s) => !standBusy.has(s.id) && s.types.includes(type)); }

  // מצב התחלתי: 10 מטוסים חונים (6 בשערים, 3 מרוחקים, המטען הכבד) — שמונה דגמים שונים, ואין שניים זהים זה ליד זה
  const initial = [['G1', 'AC-NB-01'], ['G2', 'AC-QJ-01'], ['G3', 'AC-XW-01'], ['G5', 'AC-RJ-01'], ['G6', 'AC-XG-01'], ['G8', 'AC-NB-01'], ['R1', 'AC-TP-01'], ['R2', 'AC-TB-01'], ['R3', 'AC-TP-01'], ['K1', 'AC-HC-01']];
  initial.forEach(([sid, type], i) => {
    const s = L.stands.find((q) => q.id === sid); if (!s) return;
    const p = newPlane(type, liveryFor(s, type, i));
    parkAt(p, s);
    p.t = 60 + i * 47 + (s.bridge ? 300 : 0); if (p.info.visor) { p.t = 60; p.open = 1; } // כמה זמן הוא כבר חונה (בשערים — יותר, כדי שהשרוולים יעבדו מההתחלה)
    if (s.bridge) emitB({ stand: s.id, dock: true, instant: true, door: doorOf(p) });
    flights.parked(p);
  });
  // העטיפה תואמת לחנייה: בשער — החברה של השער (כמו השלט מעליו); במטען — אחת מחברות המטען; במרוחקות — חברת נוסעים כלשהי
  function liveryFor(s, type, k) {
    const ls = fleet.liveries ? fleet.liveries() : [];
    const pick = (air) => { const id = ls.find((x) => String(x).split(':')[0] === air); return id || air + ':0'; };
    // לא שני מטוסים זהים בשדה: אם כבר יש כזה מאותו סוג ובאותם צבעים — החברה הבאה ברשימה
    const any = (A) => { for (let i = 0; i < A.length; i++) { const id = pick(A[(k + i) % A.length]); if (!planes.some((p) => p.type === type && String(p.livery) === String(id))) return id; } return pick(A[k % A.length]); };
    if (CARGO.has(type) || (s && s.cargo)) return any(CARGO_AIRLINES);
    if (s && s.airline) return pick(s.airline);
    if (home && !planes.some((p) => String(p.livery).split(':')[0] === home)) return pick(home); // r5-econ: תמיד יש מטוס של טורבו בשדה
    return any(PASSENGER_AIRLINES);
  }
  function cargoLivery() { const ls = fleet.liveries ? fleet.liveries() : []; const i = ls.findIndex((x) => /crateway|boxline|swiftpak|pelicarga/.test(String(x))); return i >= 0 ? i : 0; }

  // ---------- מסלולים ----------
  const T = L.taxi, RW = L.runway;
  const tz = (p) => (p.info.span > 66 ? T.zH + 3 : p.info.span > 50 ? T.zH : T.z);  // הקו על ציר ההסעה: הגדולים — הדרומי, רחוק מהזנבות שבשערים
  const holdZ = RW.z - RW.w / 2 - 26;               // קו ההמתנה בקישור המערבי
  function pushPath(p) {                              // נתיב הראשיים בדחיפה (בכיוון התנועה — אחורה)
    const R = 34, s = p.stand;
    return filletPath([[p.x, p.z], [p.x, tz(p)], [s.x + R + 10, tz(p)]], R, 1.5);
  }
  function taxiOutPath(p) {                           // נתיב גלגל האף מהציר אל נקודת ההמתנה ואל המסלול
    return filletPath([[p.nx, p.nz], [T.x0, tz(p)], [T.x0, RW.z], [T.x0 + 70, RW.z]], [0, 26, 24, 0], 2);
  }
  function landPath(p, x0) {                          // מהמגע: לאורך המסלול, יציאה מזרחית, ציר ההסעה, לחנייה
    const s = p.stand, zo = standOriginZ(s, p.type);
    return filletPath([[x0, RW.z], [T.x1, RW.z], [T.x1, tz(p)], [s.x, tz(p)], [s.x, zo]], [0, 30, 28, 25, 0], 2);
  }

  // ---------- r5-careers: משמרת במגדל הפיקוח (missions/jobs/careers/tower.js) ----------
  // בזמן משמרת התזמון האוטומטי עומד, וכל מטוס של המשמרת (p.atc) מחכה לאישור בנקודות האמיתיות: דחיפה, הסעה, המראה, נחיתה, שער.
  // p.ok[מה] — האישורים שניתנו. בלי אישור נחיתה — סיבוב נוסף; בלי אישור המראה — עומד על קו ההמתנה. לא מתנגשים לעולם:
  // כללי העצירה הרגילים (groundTarget, runwayBlocked) נשארים. בסוף המשמרת כולם מקבלים הכול, והשדה חוזר לעצמו.
  let atc = null;
  const needs = (p, what) => !!(atc && p.atc && !p.ok[what]);
  const exitS = (path) => { for (const q of path) if (q.x > T.x1 - 12 && q.z <= RW.z - RW.w / 2 - 16) return q.s; return path[path.length - 1].s; };
  const atcApi = {
    on: () => !!atc,
    start() { if (park) park.settle(); atc = { t0: simT, block: false }; 
      // מי שבדיוק בתנועה (המסך מושחר): נוחתים — כבר בשער, ממריאים — כבר באוויר. המשמרת מתחילה בשדה מסודר
      for (const p of planes) {
        p.atc = false; p.ok = {}; if (p.depPending) { p.depPending = false; }
        if (p.phase === 'parked' || p.phase === 'gone') continue;
        if (p.stand && p.phase !== 'pushback' && p.phase !== 'undock') { const s = p.stand, was = p.phase; parkAt(p, s); p.lights = { nav: false, beacon: false, strobe: false, landing: false, taxi: false }; if (s.bridge && was !== 'docking') emitB({ stand: s.id, dock: true, instant: true, door: doorOf(p) }); } else { if (p.stand) { standBusy.delete(p.stand.id); p.stand = null; } p.phase = 'gone'; }
      }
      // מקום לנוחתים: לפחות 4 עמדות רגילות ואחת רחבה פנויות
      for (const [cls, n] of [['C', 4], ['E', 1]]) {
        const all = L.stands.filter((q) => q.cls === cls && !q.cargo);
        for (const q of all) {
          if (all.filter((x) => !standBusy.has(x.id)).length >= n) break;
          const p = standBusy.get(q.id); if (!p) continue;
          standBusy.delete(q.id); p.stand = null; p.phase = 'gone';
          if (q.bridge) emitB({ stand: q.id, dock: false, instant: true, door: doorOf(p) });
        }
      }
    },
    stop() { for (const p of planes) { p.atc = false; p.slow = false; if (p.phase === 'gatewait') { p.phase = 'taxi_in'; } } atc = null; nextSlot = Math.max(nextSlot, simT + LEAD[nextKind] + 25); },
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
      const c = planes.filter((q) => q.phase === 'parked' && !q.depPending && !q.atc && q.stand && !q.stand.cargo && !avoid.includes(q.stand.id)).sort((a, b) => b.t - a.t);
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

  // ---------- תזמון ----------
  // התזמון לפי הזמן על המסלול: כל 2–3.5 דקות תנועה, לסירוגין נחיתה/המראה. כל תנועה מתחילה מוקדם ככמה שהיא צריכה
  // (גישה מ-9 ק"מ ≈ 125 שנ׳; המראה: שרוול, דחיפה, הנעה, הסעה ותאוצה ≈ 290 שנ׳). אי־התאמות קטנות — ההמתנה לפני המסלול פותרת.
  const LEAD = { arr: 125, dep: 300 };
  // שירותי הקרקע (ground/): מטוס יוצא רק כשהסבב בעמדה גמור; הגורר נשלח ~150 שנ׳ לפני (כדי שיגיע ויתחבר בזמן)
  // r9-planes: הגורר ליוצא הבא נשלח עוד לפני שהנחיתה שלפניו מתחילה (TUG_EARLY). קודם חיכו לו אחריה כ-100 שנ׳, והמסלול עמד ריק מעל 4 דקות
  const TUG_LEAD = 150, TUG_EARLY = 60;
  let preCand = null;
  // (השחקן בעבודת שירותי קרקע עם הגורר על מטוס — הוא הבא בתור)
  const pref = (q) => (ground && ground.job && ground.job.prefer(q) ? 1 : 0);
  const pickDep = () => planes.filter((q) => q.phase === 'parked' && !q.depPending && q.t > 180 && (!ground || ground.ready(q))).sort((a, b) => pref(b) - pref(a) || b.t - a.t)[0];
  function schedule() {
    if (atc) { nextSlot += 1 / 60; return; } // משמרת במגדל — השחקן קובע
    if (hold) { nextSlot = Math.max(nextSlot, simT + 140); return; }
    // r8-story-c: השחקן מחובר עם הגורר והסדים נאספו — האישור מגיע מיד כשהרחבה סביבו פנויה (קודם חיכה מחובר עד התור הבא, עד 5 דקות)
    const pj = ground && ground.job && ground.job.hooked ? ground.job.hooked() : null;
    if (pj && !pj.depPending && !planes.some((q) => q !== pj && ['taxi_in', 'undock', 'pushback', 'start', 'taxi_out'].includes(q.phase) && Math.hypot(q.x - pj.x, q.z - pj.z) < 250)) {
      if (preCand === pj) preCand = null;
      startDeparture(pj);
      if (nextKind === 'dep') { nextKind = 'arr'; nextSlot = Math.max(nextSlot, simT + LEAD.arr) + 120 + rand() * 90; planNext(); }
      return;
    }
    if (ground && !preCand && simT >= nextSlot - (nextKind === 'dep' ? LEAD.dep + TUG_LEAD : LEAD.arr + TUG_EARLY)) {
      const c = pickDep(); if (c) { preCand = c; ground.requestPush(c); }
    }
    if (simT < nextSlot - LEAD[nextKind]) return;
    // r9-planes: היוצא כמעט בקו ההמתנה — הנחיתה מתחילה קצת אחריו (עד דקה וחצי), ולא משאירה אותו לחכות סבב שלם
    if (nextKind === 'arr' && simT < nextSlot - LEAD.arr + 90 && planes.some((q) => q.phase === 'taxi_out' && q.path && holdS(q.path) - q.s > 25 * TAXI_V)) return;
    const tryDep = () => {
      const cand = preCand && preCand.phase === 'parked' ? preCand : pickDep();
      preCand = null;
      if (!cand) return false;
      startDeparture(cand); return true;
    };
    const tryArr = () => {
      // הבחירה כמו תמיד (אותם מספרים אקראיים — הזרם לא זז); אם העמדה של הנחיתה המתוכננת (שכבר על הלוח) עדיין
      // פנויה — נוחתת היא, אותה טיסה; אחרת — הבחירה החדשה, והמתוכננת יורדת מהלוח
      const pick = pickArr(), plan = planArr; planArr = null;
      const use = plan && !standBusy.has(plan.s.id) && plan.s.types.includes(plan.type) ? plan : pick;
      if (plan && use !== plan) flights.drop(plan.key);
      if (!use) return false;
      startArrival(use.type, use.s, use); return true;
    };
    const did = nextKind === 'dep' ? tryDep() : tryArr();
    if (!did) { nextKind = nextKind === 'dep' ? 'arr' : 'dep'; return; }   // אין מועמד — מחליפים סוג
    nextKind = nextKind === 'dep' ? 'arr' : 'dep';
    nextSlot = Math.max(nextSlot, simT + LEAD[nextKind === 'dep' ? 'arr' : 'dep']) + 120 + rand() * 90;
    if (nextKind === 'arr') planNext();
  }
  // הנחיתה הבאה נבחרת מראש (סוג, עמדה, חברה) — כדי שתופיע בלוח הנחיתות לפני שהמטוס מופיע בגישה
  let planArr = null, planSerial = 0;
  function pickArr() {
    const all = ['AC-NB-01', 'AC-LG-01', 'AC-RJ-01', 'AC-TP-01', 'AC-MW-01', 'AC-NB-01', 'AC-HC-01', 'AC-NB-01', 'AC-CG-01', 'AC-QJ-01', 'AC-TB-01', 'AC-XW-01', 'AC-XG-01'];
    // גיוון: רוב הפעמים נוחת דגם שאין כרגע בשדה (אם יש לו עמדה)
    const away = all.filter((t) => !planes.some((p) => p.type === t && p.phase !== 'gone') && freeStands(t).some((q) => t === 'AC-NB-01' ? q.cls === 'C' : true)), types = rand() < 0.65 && away.length ? away : all;
    const start = Math.floor(rand() * types.length);
    for (let k = 0; k < types.length; k++) {
      const type = types[(start + k) % types.length];
      if ((type === 'AC-LG-01' || type === 'AC-HC-01' || type === 'AC-XG-01') && planes.some((q) => q.type === type)) continue;   // הענקים — אחד מכל סוג
      const fs = freeStands(type);
      if (!fs.length) continue;
      const s = fs[Math.floor(rand() * fs.length)];
      return { type, s, liv: liveryFor(s, type, Math.floor(rand() * 64)), key: null };
    }
    return null;
  }
  // התכנון "מציץ" קדימה בזרם האקראי ומחזיר אותו למקום (state/setState) — כך התזמון של השדה לא משתנה בגלל הלוח
  function planNext() {
    const st0 = rng && typeof rng.state === 'function' ? rng.state() : null;
    planArr = pickArr();
    if (st0 != null) rng.setState(st0);
    if (planArr) { planArr.key = 'PL' + (++planSerial); flights.planned(planArr.key, { id: planArr.key, type: planArr.type, livery: planArr.liv, stand: planArr.s }, Math.max(60, nextSlot - simT)); }
  }
  function startDeparture(p) {
    // עם שירותי קרקע: מחכים בחנייה שהגורר יתחבר והסדים והקונוסים ייאספו (עד 150 שנ׳)
    if (ground) { ground.requestPush(p); p.depPending = true; p.depWait = 0; return; }
    undock(p);
  }
  function undock(p) {
    p.depPending = false;
    p.phase = 'undock'; p.t = 0;
    if (p.stand && p.stand.bridge) emitB({ stand: p.stand.id, dock: false, door: doorOf(p) });
  }
  function startArrival(type, s, plan = null) {
    const liv = plan ? plan.liv : liveryFor(s, type, Math.floor(rand() * 64));
    const p = newPlane(type, liv);
    p.stand = s; standBusy.set(s.id, p);
    p.phase = 'approach'; p.t = 0;
    p.x = RW.tdz - 9000; p.z = RW.z; p.heading = Math.PI / 2;
    p.v = p.info.vapp + 16; p.y = rY + (RW.tdz - p.x) * GLIDE; p.vy = -p.v * GLIDE;
    p.pitch = 2.5 * D2R; p.gear = 0;
    p.lights = { nav: true, beacon: true, strobe: true, landing: true, taxi: false };
    flights.arrival(p, (RW.tdz - p.x) / Math.max(40, p.info.vapp + 6), plan && plan.key);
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
  function groundTarget(p, vmax, stopAtEnd = true) {
    const P = p.path, s = p.s, end = P[P.length - 1].s;
    let turn = 0; const a = sampleAt(P, s, {}), b = sampleAt(P, s + 35, {}), c = sampleAt(P, s + 70, {});
    turn = Math.max(Math.abs(dAng(a.h, b.h)), Math.abs(dAng(b.h, c.h)) * 0.7);
    const tv = p.atc ? 8 : TURN_V; // משמרת במגדל: מעט זריזים יותר
    let v = turn > 0.35 ? tv : turn > 0.12 ? (tv + vmax) / 2 : vmax;
    if (stopAtEnd) v = Math.min(v, Math.sqrt(Math.max(0, 2 * TAXI_DEC * 0.8 * (end - s - 0.3))));
    // השחקן (ברגל או ברכב) על הציר לפני האף — עוצרים 14 מ' לפניו
    if (!(me.ok && ground && ground.job && ground.job.expects(p, me))) v = Math.min(v, Math.max(0, (playerAhead(p, 90, p.info.span * 0.5) - 14) * 0.3));
    // מטוס מלפנים
    const fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
    for (const q of everyone()) {
      if (q === p || q.phase === 'gone' || q.y - gY > 30) continue;
      // r9-planes: במשמרת — מי שאושרה לו דחיפה עומד להיכנס לציר: עוצרים לפני המקום שבו יעמוד, ולא רק כשהוא כבר על הציר
      if (atc && q.atc && p.atc && p.phase === 'taxi_in' && p.nz < RW.z - RW.w / 2 && p.nz > T.z - 8 && (q.phase === 'undock' || q.phase === 'pushback')) {
        const ex = q.phase === 'pushback' ? q.path[q.path.length - 1].x : q.x + 44, gap = p.nx - ex - q.info.L * 0.5 - 22;
        if (p.nx > ex && !(p.stand && p.stand.x > ex + q.info.L * 0.5 + p.info.span * 0.5)) v = Math.min(v, Math.sqrt(2 * TAXI_DEC * 0.7 * Math.max(0, gap)));
      }
      if (q.phase === 'parked' || q.phase === 'docking' || q.phase === 'undock') continue;
      const dx = q.x - p.nx, dz = q.z - p.nz;
      const ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
      const need = 18 + (q.info.L + p.info.L) * 0.35;
      if (p.atc && p.phase === 'rollout' && ahead > 0 && ahead < 420 && side < 30) v = Math.min(v, Math.sqrt(2 * 1.9 * Math.max(0, ahead - need - 12))); // משמרת: בולמים מהר יותר — רואים רחוק יותר
      // r9-planes: במשמרת מסיעים מהר יותר (15 מ'/שנ׳) — בולמים לפי מרחק הבלימה האמיתי, ורואים גם את מי שמחכה ביציאה מהמסלול
      if (p.atc && ahead > 0 && ahead < need + 140 && side < Math.max((q.info.span + p.info.span) * 0.42, q.phase === 'gatewait' ? 42 : 0)) v = Math.min(v, Math.sqrt(2 * TAXI_DEC * 0.7 * Math.max(0, ahead - need)));
      if (ahead > 0 && ahead < need + 60 && side < (q.info.span + p.info.span) * 0.42) v = Math.min(v, Math.max(0, (ahead - need) * 0.25));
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
  function laneFree(p) {
    for (const q of everyone()) {
      if (q === p) continue;
      const d = Math.abs(q.nx - p.x), side = (p.info.span + q.info.span) / 2 + 25;
      if ((q.phase === 'pushback' || q.phase === 'start') && d < side + 40) return false;
      // זנב ארוך מגיע בדחיפה עד קרוב למסלול — לא כשענק נוחת או ממריא שם
      if (p.info.L > 55 && q.info.span > 60 && (['flare', 'rollout', 'lineup', 'roll'].includes(q.phase) || (q.phase === 'approach' && (RW.tdz - q.x) / Math.max(30, q.v) < 75))) return false;
      const to = q.phase === 'taxi_in' ? (q.stand ? q.stand.x : p.x) : q.phase === 'taxi_out' && q.nz < holdZ - (q.dir ? 3 : 20) ? T.x0 : null;
      if (to != null && d < (q.phase === 'taxi_in' ? 800 : 420) && p.x > Math.min(q.nx, to) - side && p.x < Math.max(q.nx, to) + side) return false;
    }
    return true;
  }

  // ---------- צעד ----------
  function step(p, dt) {
    p.t += dt;
    const I = p.info;
    switch (p.phase) {
      case 'parked': {
        p.lights = { nav: false, beacon: false, strobe: false, landing: false, taxi: false };
        if (p.depPending) { p.depWait += dt; p.lights.beacon = p.depWait > 20; if (!ground || ground.pushReady(p) || p.depWait > 150) if (!(p.open > 0)) undock(p); }
        break;
      }
      case 'docking': {
        p.lights.beacon = p.t < 6; p.lights.taxi = false; p.lights.nav = p.t < 10;
        if (p.t > 22) { p.phase = 'parked'; p.t = 0; }
        break;
      }
      case 'undock': {
        p.lights.nav = true; p.lights.beacon = p.t > 8;
        if (p.t > (p.stand && p.stand.bridge && !p.atc ? 18 : 6) && (p.atc || (laneFree(p) && simT - pushT > 130))) { p.phase = 'pushback'; p.t = 0; p.jam = 0; pushT = simT; p.path = pushPath(p); p.s = 0; p.v = 0; }
        break;
      }
      case 'pushback': {
        // הראשיים על הנתיב, האף בכיוון ההפוך לתנועה
        const end = p.path[p.path.length - 1].s;
        let target = Math.min(p.atc ? 3 : 1.6, Math.sqrt(Math.max(0, 2 * 0.25 * (end - p.s))));
        if (ground && !ground.clearFor(p) && (p.jam = (p.jam || 0) + dt) < 60) target = 0;      // כלי שירות מאחור — עוצרים עד שיפנה (דקה: שניהם מחכים זה לזה)
        p.v = towards(p.v, target, dt, 0.3, 0.4);
        p.s += p.v * dt;
        const q = sampleAt(p.path, p.s, _q);
        p.x = q.x; p.z = q.z; p.heading = wrapA(q.h + Math.PI);
        noseFromMains(p);
        if (p.s >= end - 0.05 && p.v < 0.05) {
          p.phase = 'start'; p.t = 0;
          if (p.stand) { standBusy.delete(p.stand.id); p.stand = null; }
        }
        break;
      }
      case 'start': {
        p.v = 0;
        if (p.toPark && p.t > 12) { p.toPark = false; if (park && park.take(p)) break; } // נמסר לחניון (יורד מהרשימה בסוף הצעד)
        if (needs(p, 'taxi')) p.t = Math.min(p.t, 24);   // מבקש אישור הסעה
        if (p.t > 25 || (p.atc && p.t > 6 && !needs(p, 'taxi'))) { p.phase = 'taxi_out'; p.t = 0; p.path = taxiOutPath(p); p.s = 0; p.lights.taxi = true; }
        break;
      }
      case 'taxi_out': case 'hold': {
        p.lights.taxi = true; p.lights.nav = true; p.lights.beacon = true;
        const sHold = holdS(p.path);
        let target = groundTarget(p, p.atc ? 15 : TAXI_V, true);
        const runwayBusy = needs(p, 'takeoff') || runwayBlocked(p);
        // (גם מי שכבר על קו ההמתנה — עומד; קודם המגבלה נגמרה בדיוק על הקו, והמטוס זחל ממנו אל מסלול תפוס)
        if (runwayBusy && p.s < sHold + 3) target = Math.min(target, Math.sqrt(Math.max(0, 2 * TAXI_DEC * 0.8 * (sHold - p.s))));
        // משמרת: תור לקו ההמתנה — עומדים על הציר עד שמי שלפנינו עלה (אורך מטוס שלם בין השניים)
        if (p.atc && p.nx > T.x0 + 60) for (const q of planes) if (q !== p && (q.phase === 'hold' || q.phase === 'lineup' || q.phase === 'taxi_out') && q.nz > tz(q) + 3) target = Math.min(target, Math.sqrt(Math.max(0, 2 * TAXI_DEC * 0.8 * (p.nx - T.x0 - 74))));
        p.v = towards(p.v, target, dt, TAXI_ACC, TAXI_DEC);
        p.s += p.v * dt;
        trail(p);
        if (runwayBusy && p.s >= sHold - 1.5 && p.v < 0.2) { if (p.phase !== 'hold') stats.holds++; p.phase = 'hold'; }
        else if (p.phase === 'hold' && !runwayBusy) p.phase = 'taxi_out';
        if (p.s > sHold + 5) { p.phase = 'lineup'; p.t = 0; p.lights.strobe = true; p.lights.landing = true; }
        break;
      }
      case 'lineup': {
        const end = p.path[p.path.length - 1].s;
        const vl = p.atc ? 9 : 6, target = Math.min(groundTarget(p, vl, true), vl);
        p.v = towards(p.v, target, dt, p.atc ? 1.5 : TAXI_ACC, p.atc ? 1.6 : TAXI_DEC);
        p.s += p.v * dt;
        trail(p);
        p.y = rY;
        if (p.atc && p.s >= end - 42) { p.phase = 'roll'; p.t = 4; p.heading = Math.PI / 2; p.z = RW.z; p.lights.taxi = false; break; } // משמרת: המראה בתנועה, בלי עצירה
        if (p.s >= end - 0.4 && p.v < 0.1) { p.phase = 'roll'; p.t = 0; p.v = 0; p.heading = Math.PI / 2; p.z = RW.z; p.lights.taxi = false; }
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
        const a = I.acc * (1 - 0.25 * (p.v / I.vr) ** 2);
        p.v += a * dt;
        p.x += p.v * dt; p.z = RW.z; p.heading = Math.PI / 2;
        noseFromMains(p);
        if (p.phase === 'roll' && p.v >= I.vr) { p.phase = 'rotate'; stats.maxVr = Math.max(stats.maxVr, p.v); p.vr = p.v; p.xr = p.x; }
        if (p.phase === 'rotate') {
          p.pitch = Math.min(p.pitch + 3 * D2R * dt, 15 * D2R);
          const lift = SLOW.has(I) ? 6 * D2R : 8 * D2R;
          if (p.pitch >= lift) { p.phase = 'climb'; p.t = 0; p.vy = 0; p.xLift = p.x; p.vLift = p.v; }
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
        if (p.t > 3) p.gear = Math.max(0, p.gear - dt / 8);
        // פנייה ימינה (דרומה, אל הים) מעל 250 מ'
        const hAGL = p.y - rY, near0 = atc && p.atc && p.around;
        let targetH = Math.PI / 2;
        if (hAGL > 250) targetH = 2.3;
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
        if ((near ? p.x > 4300 : Math.hypot(p.x - 1900, p.z - 3600) > 11000) || p.y > 2200) {
          if (p.around) { // סיבוב נוסף: חוזרים לתחילת הגישה (11 ק"מ מכאן — לא נראה)
            p.around = false; p.phase = 'approach'; p.t = 0; p.roll = 0; p.x = RW.tdz - 9000; p.z = RW.z; p.heading = Math.PI / 2;
            if (near) { p.x = RW.tdz - 5600; for (let k = 0; k < 6; k++) for (const q of planes) if (q !== p && q.phase === 'approach' && Math.abs(q.x - p.x) < 2600) p.x = q.x - 2600; } // לא על מטוס אחר שבגישה
            p.v = I.vapp + (near ? 4 : 16); p.y = rY + (RW.tdz - p.x) * GLIDE; p.vy = -p.v * GLIDE; p.pitch = 2.5 * D2R; p.gear = 0; p.lights.landing = true;
          } else { p.phase = 'gone'; p.t = 0; stats.takeoffs++; }
        }
        break;
      }
      case 'approach': case 'flare': {
        // מהירות: יורדת ל-Vapp עד 4 ק"מ מהמגע; הגלגלים יורדים ב-~5 ק"מ (בערך 260 מ')
        const dist = RW.tdz - p.x;
        const vT = p.slow ? I.vapp - 9 : dist > 4000 ? I.vapp + 16 * Math.min(1, (dist - 4000) / 4000) : I.vapp;
        p.v = towards(p.v, vT, dt, 1, 0.9);
        if (dist < 5200) p.gear = Math.min(1, p.gear + dt / 10);
        const hAGL = p.y - rY;
        if (p.phase === 'approach') {
          const yG = rY + dist * GLIDE;
          p.vy = -p.v * GLIDE + (yG - p.y) * 0.5;
          p.pitch = towards(p.pitch, 2.5 * D2R, dt, 1 * D2R, 1 * D2R);
          // מישהו על המסלול: סיבוב נוסף — מטפסים, מתרחקים וחוזרים לגישה חדשה (סוף climb)
          if (hAGL < (atc && p.atc ? 16 : 45) && hAGL > 9 && (playerOnRunway() || needs(p, 'land') || (atc && p.atc && !runwayFreeFor(p)))) { p.phase = 'climb'; p.t = 0; p.around = true; p.vLift = p.v; stats.arounds = (stats.arounds || 0) + 1; break; }
          if (hAGL < 9) { p.phase = 'flare'; p.t = 0; p.slow = false; }
        } else {
          p.vy = towards(p.vy, -0.9, dt, 0.65, 0.65);
          p.pitch = towards(p.pitch, 5.5 * D2R, dt, 1.4 * D2R, 1.4 * D2R);
          p.v = Math.max(p.v - 0.6 * dt, I.vapp - 6);
        }
        p.roll = Math.sin(simT * 0.37 + serial) * 1.2 * D2R * Math.min(1, hAGL / 60);
        p.x += p.v * dt; p.z = RW.z; p.heading = Math.PI / 2;
        p.y += p.vy * dt;
        if (p.y <= rY) {
          p.y = rY; p.vy = 0; p.roll = 0;
          p.phase = 'rollout'; p.t = 0; p.xTd = p.x; p.vTd = p.v;
          p.path = landPath(p, p.x + p.info.mainZ); p.s = 0;
        }
        noseFromMains(p);
        break;
      }
      case 'rollout': case 'taxi_in': {
        p.y = rY;
        // הורדת האף (‎~2°/שנ׳), בלימה עד מהירות הסעה
        if (p.pitch > 0) {
          p.pitch = Math.max(0, p.pitch - 2 * D2R * dt);
          p.x += p.v * dt; p.v -= 0.6 * dt; noseFromMains(p);
          // ממשיכים על הציר עד שהאף על הקרקע; מסנכרנים את s למיקום האף
          p.s = Math.max(0, p.nx - (p.xTd + p.info.mainZ));
          break;
        }
        const roll = p.atc && p.nx < T.x1 - 470 ? 46 : 13; // במשמרת המטוסים מפנים את המסלול מהר
        const target = groundTarget(p, p.phase === 'rollout' ? roll : p.atc ? 15 : TAXI_V, true);
        if (p.phase === 'rollout') { const lim = needs(p, 'gate') ? Math.sqrt(2 * TAXI_DEC * 0.75 * Math.max(0, exitS(p.path) - p.s)) : roll; /* r9-planes: גם הענק נעצר ביציאה וממתין לשער */ p.v = towards(p.v, Math.min(target, roll, lim), dt, 0.5, I.dec); if (p.v <= 13.05 && p.nx > RW.x1 - 160) { p.phase = 'taxi_in'; p.lights.landing = false; p.lights.strobe = false; p.lights.taxi = true; } }
        else {
          // בכניסה לעמדה (מצפון לציר ההסעה): כלי שירות בדרך — עוצרים עד שיפנה
          let tgt = ground && p.nz < T.z - 4 && !ground.clearFor(p) ? 0 : target;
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
          p.v = 0; p.phase = 'docking'; p.t = 0; p.heading = 0; stats.landings++;
          p.nx = p.stand.x; p.nz = standOriginZ(p.stand, p.type); p.x = p.nx; p.z = p.nz + p.info.mainZ;
          if (p.stand.bridge) emitB({ stand: p.stand.id, dock: true, door: doorOf(p) });
        }
        break;
      }
      case 'gatewait': p.v = 0; p.lights.taxi = true; if (!needs(p, 'gate')) p.phase = 'taxi_in'; break; // מחכה שהמגדל יגיד לאיזה שער
      default: break;
    }
  }
  // המסלול פנוי לנחיתה של p (משמרת במגדל): אף מטוס או רכב עליו
  function runwayFreeFor(p) {
    if (atc && atc.block) return false;
    for (const q of everyone()) if (q !== p && (q.cross || q.phase === 'rollout' || q.phase === 'lineup' || q.phase === 'roll' || q.phase === 'rotate' || (q.phase === 'taxi_in' && q.nz > RW.z - RW.w / 2 && q.nx < T.x1 - 60))) return false;
    return true;
  }
  function holdS(path) { for (const q of path) if (q.z >= holdZ) return q.s; return path[path.length - 1].s; }
  // המסלול תפוס: מטוס נוחת שיגיע לנגיעה בתוך 100 שנ׳, או מטוס על המסלול (גלגול/נחיתה), או מטוס אחר שכבר עלה למסלול
  function runwayBlocked(self) {
    if (playerOnRunway() || (atc && atc.block)) return true;
    for (const q of everyone()) {
      if (q === self) continue;
      if (q.cross) return true; // מטוס של החניון חוצה
      if (q.phase === 'approach' || q.phase === 'flare') { const tt = (RW.tdz - q.x) / Math.max(30, q.v); if (tt < (self.atc ? 34 : 100)) return true; }
      if (q.phase === 'rollout' || q.phase === 'lineup' || q.phase === 'roll' || q.phase === 'rotate') return true;
      if (q.phase === 'climb' && q.t < 8) return true;
      if (!self.atc && q.phase === 'taxi_in' && q.info.span + self.info.span > 125 && self.phase !== 'lineup' && !(self.t > 400 && q.v < 0.1)) return true; // r9-planes: שני ענקים — לא ממריאים כשהשני מסיע במקביל, הכנפיים כמעט נוגעות (עומד בתור מאחור — לא מחכים לו, הוא מחכה לנו)
    }
    return false;
  }

  // ---------- api ----------
  const fidsInfo = {
    get simT() { return simT; }, get nextSlot() { return nextSlot; }, get nextKind() { return nextKind; }, tdz: RW.tdz,
    readyIn: (p) => (ground ? ground.readyIn(p) : Math.max(0, 180 - p.t)),
  };
  if (nextKind === 'arr') planNext();   // הנחיתה הראשונה — כבר על הלוח
  let gT = 0, gN = 0;
  // המטען הכבד: בעמדה האף עולה והכבש נפרש, משאיות נכנסות ויוצאות (bigload.js); לפני היציאה — המשאית יוצאת, והאף נסגר
  function visor(p, dt) {
    const want = p.phase === 'parked' && p.t > 8 && !p.depPending && preCand !== p, o = p.open || 0;
    if (nose) nose.update(dt, p, want && o > 0.98);
    if (want) p.open = Math.min(1, o + dt / 10); else if (o > 0 && (!nose || nose.clear())) p.open = Math.max(0, o - dt / 10);
  }
  function update(dt, far = false) {
    simT += dt;
    seePlayer();
    schedule();
    for (const p of planes) {
      p.px = p.x; p.py = p.y; p.pz = p.z;
      step(p, dt);
      if (p.info.visor) visor(p, dt);
      // r10-planes: קצות הכנף המתקפלים — זקופים בעמדה ובהסעה, נפרשים ליד המסלול, ומתקפלים אחרי שמפנים אותו
      else if (p.info.fold) { const out = ['approach', 'flare', 'rollout', 'hold', 'lineup', 'roll', 'rotate', 'climb'].includes(p.phase) || (p.phase === 'taxi_out' && p.nx < T.x0 + 260); p.open = p.open == null ? +out : out ? Math.min(1, p.open + dt / 12) : Math.max(0, p.open - dt / 12); }
      p.vx = (p.x - p.px) / dt; p.vyw = (p.y - p.py) / dt; p.vz = (p.z - p.pz) / dt;
    }
    gT += dt; gN++;
    if (ground && (!far || gN >= 4 || (ground.job && ground.job.active()))) { const g = gT; gT = gN = 0; try { ground.update(g, everyone()); } catch (e) { if (ctx && ctx.warn) ctx.warn('שירותי הקרקע: ' + e.message); ground = null; } }
    flights.update(planes, fidsInfo, dt);
    fidsT += dt;
    if (fidsT >= 2) { fidsT = 0; emit('airport:flights', flights.rows()); }
    // מטוסים שעזבו — משחררים
    for (let i = planes.length - 1; i >= 0; i--) if (planes[i].owner) planes.splice(i, 1); else if (planes[i].phase === 'gone') { fleet.remove(planes[i].h); planes.splice(i, 1); }
  }
  // סרט הפתיחה (ui/opening/film.js): המטוס שלו נוחת כאן — מי שבאוויר בגישה, על המסלול או בטיפוס לא מצויר, ואף אחד לא יוצא לדרך.
  // בסוף הסרט הכול ממשיך; מי שהיה בגישה מתחיל אותה מרחוק (לא מופיע פתאום מעל המסלול)
  let hold = false;
  const HOT = new Set(['approach', 'flare', 'rollout', 'lineup', 'roll', 'rotate', 'climb']);
  function runwayHold(on) {
    if (on === hold) return;
    hold = !!on;
    if (!hold) return;
    for (const p of planes) if (p.phase === 'approach' || p.phase === 'flare') { p.phase = 'approach'; p.x = RW.tdz - 9000; p.y = rY + 9000 * GLIDE; p.gear = 0; noseFromMains(p); }
  }
  // r10-cargo (189): מה שחניון המטוסים צריך מ-ops — החוזה ב-parking.js
  let heavyT = -99;
  // כנף רחבה על הציר ליד זנב של ענק (מעל 70 מ') שבעמדה: לא עוברים שם. מ-x0 מערבה עד x1
  const tails = (p, x0, x1) => p.info.span > 62 && planes.some((q) => q !== p && q.stand && q.info.L > 70 && q.stand.x < x0 && q.stand.x > x1);
  const parkHooks = {
    planes: () => planes, busy: () => !!atc || hold, clearFor: (p) => !ground || ground.clearFor(p),
    /** עמדה פנויה למטוס p: השער של החברה שלו או עמדה בלי חברה, ונשאר מקום לנוחתים */
    standFree(type, p) {
      const c = CARGO.has(type), free = L.stands.filter((s) => !standBusy.has(s.id)), air = String(p && p.livery).split(':')[0];
      if (free.filter((s) => !!s.cargo === c).length < 2) return null;
      return free.find((s) => !!s.cargo === c && s.types.includes(type) && (!s.airline || s.airline === air) && !(planArr && planArr.s === s) && !tails(p, T.x1, s.x) && !(type !== 'AC-MW-01' && L.stands.some((g) => g.gate && g.cls === 'E' && g.x > s.x && s.cls === 'E' && !standBusy.has(g.id)))) || null; // שער רחב פנוי בדרך — ענק עלול להגיע אליו בינתיים
    },
    reserve: (s, p) => standBusy.set(s.id, p), release: (s, p) => { if (s && standBusy.get(s.id) === p) standBusy.delete(s.id); },
    /** מטוס שהסבב שלו גמור יוצא עכשיו מהעמדה אל החניון (fits(type) — יש לו שם מקום) */
    send(fits) {
      if (planes.filter((q) => q.phase === 'parked').length < 5 || planes.some((q) => q.depPending || ['undock', 'pushback', 'start'].includes(q.phase))) return null;
      const p = planes.filter((q) => q.phase === 'parked' && q !== preCand && q.t > 180 && q.info.span < 70 && !tails(q, q.stand.x, T.x0) && fits(q.type) && (!ground || ground.ready(q)) && !(ground && ground.job && ground.job.prefer(q))).sort((a, b) => b.t - a.t)[0];
      if (!p) return null;
      p.toPark = true; flights.drop(p.id); startDeparture(p); return p;
    },
    toStand(p, s) {
      p.stand = s; standBusy.set(s.id, p); p.owner = null; p.toPark = false; p.phase = 'docking'; p.t = 0; p.v = 0; p.heading = 0; p.nx = s.x; p.nz = standOriginZ(s, p.type); p.x = p.nx; p.z = p.nz + p.info.mainZ; p.y = gY;
      planes.push(p); flights.parked(p, true); if (s.bridge) emitB({ stand: s.id, dock: true, door: doorOf(p) });
    },
    /** המסלול פנוי לחצייה: אף מטוס לא עליו ונמוך, אף נוחת לא מגיע ב-sec השניות הקרובות, 8 שנ׳ אחרי ענק, ומי שיכול להמריא עכשיו — קודם (אלא אם הוא מאחורי p בתור) */
    runwayClear(x, sec, p) {
      if (playerOnRunway() || hold) return false;
      for (const q of planes) {
        if (q.phase === 'approach' || q.phase === 'flare') { if ((Math.min(RW.tdz, x - 60) - q.x) / Math.max(30, q.v) < sec + 3) return false; }
        else if (q.phase === 'rollout' || q.phase === 'lineup' || q.phase === 'roll' || q.phase === 'rotate' || (q.phase === 'climb' && !q.around && q.t < 8) || (q.phase === 'taxi_in' && q.nz + 8 > RW.z - RW.w / 2)) { if (q.info.span > 60) heavyT = simT; return false; }
        else if ((q.phase === 'hold' || (q.phase === 'taxi_out' && q.path && holdS(q.path) - q.s < 120)) && !(p && p.dir === 'in') && !runwayBlocked(q)) return false;
      }
      return simT - heavyT > 8;
    },
    /** יש מקום על הציר אחרי החצייה המזרחית: אף אחד לא עומד או נדחף ב-230 המטרים הראשונים (הלאה — העצירה הרגילה) */
    axisClear: (p) => !everyone().some((q) => q !== p && q.nz < RW.z - 20 && q.nx > T.x1 - 230 && q.v < 5 && q.phase !== 'parked'),
  };
  function frame() {
    if (nose && nose.frame) nose.frame();
    for (const p of planes) {
      fleet.set(p.h, { x: p.x, y: p.y, z: p.z, heading: p.heading, pitch: p.pitch, roll: p.roll, gear: p.gear, open: p.open, lights: p.lights, visible: !(hold && HOT.has(p.phase)), v: p.v });
    }
  }
  return {
    update, frame, atc: atcApi, runwayHold, parkHooks,
    planes: () => planes.map((p) => ({ id: p.id, type: p.type, x: p.x, y: p.y, z: p.z, vx: p.vx, vy: p.vyw, vz: p.vz, phase: p.phase })),
    snapshot: () => ({
      t: r1(simT), next: r1(nextSlot), nextKind,
      bridges: bridgeLog.slice(), landings: stats.landings, takeoffs: stats.takeoffs, holds: stats.holds,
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
