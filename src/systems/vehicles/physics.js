// כלי רכב — הפיזיקה (משלנו, בלי ספריות): גוף קשיח עם 4 גלגלים על קרני מתלה, צמיגים עם עקומת אחיזה (פשטות Pacejka),
// מעגל חיכוך (גז מוריד אחיזה צידית → החלקה אחורית בהנעה אחורית), תיבה אוטומטית, בלם יד לדריפט, ניטרו, אווירודינמיקה.
// עזרי ארקייד: נגד־היגוי אוטומטי בהחלקה, דחיפה בדריפט, בלימת סיבוב יתר, יישור באוויר, הרמה מהתהפכות.
// מצב "פשוט" (קינמטי, אופניים) לרכבים רחוקים, וסירות — ציפה על פני המים.
// הצירים: x ימינה, y למעלה, ‎-z קדימה (ברכב). heading = 0 צפונה, עם כיוון השעון. ב-three: סיבוב Y = ‎-heading.
import * as THREE from 'three';

export const G = 9.81;
const RHO = 1.2;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const _r = new THREE.Vector3(), _u = new THREE.Vector3(), _f = new THREE.Vector3();
const _F = new THREE.Vector3(), _T = new THREE.Vector3(), _qi = new THREE.Quaternion(), _q = new THREE.Quaternion();
const _fw = new THREE.Vector3(), _rw = new THREE.Vector3(), _vc = new THREE.Vector3(), _n = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const _arb = [0, 0, 0, 0];
const _body = new Float64Array(32);
const _deck = new Float64Array(16);
// ---- סבב 4 (הקצאות) ----
// מספר עשרוני שעובר בקריאה לפונקציה שלא נכנסת ב-inline (ארגומנט או תוצאה) "נארז" כאובייקט חדש בערימה — ובצעד המלא היו
// מאות כאלה לכל רכב (Vector3.set / addScaledVector / dot…). לכן: החשבון של הצעד המלא כתוב כאן במספרים מקומיים, ומה שעובר
// בין החלקים שלו יושב בשדות של _K (double). אותו סדר פעולות בדיוק כמו הפונקציות של three — אותה תוצאה עד הביט האחרון
// (הבדיקה: השוואה מול הגרסה הקודמת על עשרות אלפי צעדים).
const _K = {
  R: 0.5, tx: 0.5, tq: 0.5, // תיבת ההילוכים: היחס; עקומת המומנט: קלט / תוצאה
  h: 0.5, mu0: 0.5, gk: 0.5, yawK: 0.5, Fdrive: 0.5, Fnitro: 0.5, Fhill: 0.5, hbK: 0.5, hbF: 0.5, hbLock: 0.5, near: 0.5, nx: 0.5, ny: 0.5, nz: 0.5, slip: 0.5, contacts: 0,
};
const _ax = new Float64Array(9); // צירי הרכב: ימינה, למעלה, קדימה
const _wm = new Float64Array(16); // נקודות החיבור של הגלגלים בעולם (לכל תת־צעד): x, y, z, גובה הקרקע
// גובה הקרקע ב-n נקודות (B: x, y, z, תוצאה) — בבת אחת כשהקרקע תומכת (ground.js), אחרת אחת־אחת (הסימולטור של הבדיקות)
function heightsAt(GR, B, n) {
  if (GR.heights) { GR.heights(B, n); return; }
  for (let i = 0; i < n; i++) B[i * 4 + 3] = GR.height(B[i * 4], B[i * 4 + 2]);
}
// Math.hypot של שני מספרים — אותו חישוב של V8 (נרמול לפי הגדול), בלי הקריאה שמקצה
function hyp(x, z) {
  const a = Math.abs(x), b = Math.abs(z), m = a > b ? a : b;
  if (m === 0) return 0;
  const p = a / m, q = b / m;
  return Math.sqrt(p * p + q * q) * m;
}
// הצירים (1,0,0), (0,1,0), (0,0,-1) מסובבים ב-q (Vector3.applyQuaternion, בלי האיברים שמתאפסים)
function axesOf(q) {
  const qx = q._x, qy = q._y, qz = q._z, qw = q._w;
  const A = _ax;
  const ry = 2 * qz, rz = -2 * qy;
  A[0] = 1 + qy * rz - qz * ry; A[1] = 0 + qw * ry - qx * rz; A[2] = 0 + qw * rz + qx * ry;
  const ux = -2 * qz, uz = 2 * qx;
  A[3] = 0 + qw * ux + qy * uz; A[4] = 1 + qz * ux - qx * uz; A[5] = 0 + qw * uz - qy * ux;
  const fx = -2 * qy, fy = 2 * qx;
  A[6] = 0 + qw * fx - qz * fy; A[7] = 0 + qw * fy + qz * fx; A[8] = -1 + qx * fy - qy * fx;
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sgn = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

// ---------- פרמטרים נגזרים ----------
function torqueCurve(kind) {
  if (kind === 'ev') return (x) => Math.min(1, 0.32 / Math.max(0.01, x));
  if (kind === 'diesel') return (x) => (x < 0.3 ? 0.6 + 0.4 * (x / 0.3) : x < 0.7 ? 1 : 1 - 0.35 * ((x - 0.7) / 0.3));
  return (x) => (x < 0.12 ? 0.6 : x < 0.62 ? 0.6 + 0.4 * Math.sin(((x - 0.12) / 0.5) * Math.PI / 2) : x < 0.8 ? 1 : 1 - 0.2 * Math.pow((x - 0.8) / 0.2, 1.5));
}

// אותן עקומות, לפי מספר הסוג (ph.tk): הקלט ב-_K.tx והתוצאה ב-_K.tq (פונקציה לכל סוג = קריאה שמקצה בכל צעד)
const TK = { petrol: 0, diesel: 1, ev: 2 };
function torqueInto(tk) {
  const x = _K.tx;
  if (tk === 2) _K.tq = Math.min(1, 0.32 / Math.max(0.01, x));
  else if (tk === 1) _K.tq = x < 0.3 ? 0.6 + 0.4 * (x / 0.3) : x < 0.7 ? 1 : 1 - 0.35 * ((x - 0.7) / 0.3);
  else _K.tq = x < 0.12 ? 0.6 : x < 0.62 ? 0.6 + 0.4 * Math.sin(((x - 0.12) / 0.5) * Math.PI / 2) : x < 0.8 ? 1 : 1 - 0.2 * Math.pow((x - 0.8) / 0.2, 1.5);
}

// משטח רך, ומי נוסע עליו טוב: חישוקי שטח (ג'יפ, טנדר, טרקטורון…) ורכבי 4×4
const LOOSE = { dirt: 1, grass: 1, sand: 1, rock: 1 }, OFFROAD = { suv: 1, offroader: 1, midsuv: 1, luxsuv: 1, policesuv: 1 };
export function derive(info, upg = {}) {
  const m = info.mass;
  const boat = info.kind === 'boat';
  const big = info.kind === 'bus' || info.kind === 'truck' || m > 3000;
  const sporty = info.power / m > 0.17;
  const eng = upg.engine || 0, brk = upg.brakes || 0, grp = upg.grip || 0, nit = upg.nitro || 0;
  const tu = boat && upg.tune ? upg.tune : null; // r5-boats: סירה של השחקן — השדרוגים שלה (vehicles.tuneBoat) ולא של מוסך המכוניות
  const P = tu ? info.power * 1000 * tu.a : info.power * 1000 * (1 + 0.1 * eng); // היה 0.06: רמה 1 קיצרה 0–100 ב-5% בלבד (8.98→8.53 שנ') — לא מורגש. כמו econ.json upgrades
  const vmax = tu ? info.vmax * tu.v : info.vmax * (1 + 0.025 * eng);
  const Crr = boat ? 0 : 0.012;
  const eta = 0.9;
  // (r6-bikes) אופניים: הכוח מהדוושות (stepFull) — התנגדות אוויר אמיתית, כדי שבירידה יתגלגלו מהר יותר
  const horse = info.id === 'horse', pedal = !boat && (info.id === 'bicycle' || horse); // סוס (r8-herd): כמו אופניים, חזק יותר, וקופץ
  const CdA = pedal ? 0.6 : Math.max(0.2, (P * eta - Crr * m * G * vmax) / (0.5 * RHO * vmax ** 3));
  const ev = !!info.ev;
  const ckind = ev ? 'ev' : big || (info.base || info.id) === 'pickup' || info.id === 'jeep' ? 'diesel' : 'petrol';
  const redline = ev ? 16000 : big ? 2600 : ckind === 'diesel' ? 4600 : info.id === 'oldpickup' ? 5000 : sporty ? (m < 1700 && info.power > 450 ? 8600 : 7600) : 6600;
  const idle = big ? 650 : 850;
  const tc = torqueCurve(ckind);
  const wRed = (redline * 2 * Math.PI) / 60;
  let best = 0;
  for (let i = 1; i <= 100; i++) { const x = i / 100; best = Math.max(best, tc(x) * x * wRed); }
  const Tpeak = P / best;
  const r = info.r || 0.35;
  const Rtop = (wRed * 0.97) / (vmax / r);
  const N = Math.max(1, info.gears || 6);
  const span = N === 1 ? 1 : big ? 5.2 : N >= 6 ? 3.7 : N === 5 ? 3.3 : 2.6;
  const R1 = Rtop * span;
  const ratios = [];
  for (let i = 0; i < N; i++) ratios.push(N === 1 ? Rtop : R1 * Math.pow(Rtop / R1, i / (N - 1)));
  const wf = info.drive === 'fwd' ? 0.6 : sporty && info.drive !== 'fwd' ? 0.46 : big ? 0.42 : 0.53; // חלק המשקל על הסרן הקדמי
  const susp = boat ? 0 : info.form === 'tractor' ? 0.2 : big ? 0.34 : sporty ? 0.2 : info.id === 'jeep' || (info.base || info.id) === 'pickup' || info.id === 'oldpickup' ? 0.32 : 0.26;
  const comp0 = susp * 0.36;
  const H = info.h, L = info.len, W = info.w;
  // דו־גלגלי / טרקטורון (r3-car-types): H כולל את הרוכב — מרכז הכובד נמוך (המנוע והשלדה), כדי שהמודל של 4 הגלגלים לא יתהפך
  const comY = boat ? info.b.fb * 0.25 : info.form ? info.d.gc + 0.28 : info.com ? info.com : (info.d.gc + H * (big ? 0.34 : 0.26)); // com — משאית גבוהה עם מרכז כובד נמוך (השלדה והמנוע), כדי שלא תתהפך בפנייה
  const comZ = boat ? info.len * 0.06 : info.zF + info.wb * (1 - wf);
  const kI = (a, b) => (m / 12) * (a * a + b * b);
  const CORNER_K = boat || pedal ? 1 : big ? 1.3 : info.form === 'bike' ? (info.vmax > 35 ? 1.45 : 1.2) : info.form ? 1.2 : sporty ? 1.4 : 1.5, YAW_K = boat || pedal ? 0 : big ? 2 : info.form === 'bike' ? 0 : info.form ? 3 : 5;
  const I = boat ? [kI(H, L) * 1.4, kI(W, L) * 1.1, kI(W, H) * 2.2] : [kI(H, L) * 1.35, kI(W, L), kI(W, H) * 1.7];
  return {
    m, P, vmax, Crr, CdA, eta, Tpeak, tc, tk: TK[ckind], redline, idle, ratios, N, r, wf, susp, comp0,
    kW: [((m * G * wf) / 2) / Math.max(0.01, comp0), ((m * G * (1 - wf)) / 2) / Math.max(0.01, comp0)],
    comY, comZ, I, invI: I.map((x) => 1 / x),
    mu: info.mu * (1 + 0.055 * grp), offroad: !!OFFROAD[info.id] || (info.ds && info.ds.rim === 'offroad'),
    brake: m * G * 1.2 * (1 + 0.07 * brk),
    nitroP: info.form === 'tractor' ? 0 : P * (0.55 + 0.12 * nit), nitroCap: 1 + 0.33 * nit,
    // סבב 4 — תחושת הנהיגה (ראו tests/vehicles/handling.mjs):
    // engBrake — האטה בלי גז (בלימת מנוע, מ"ש²; חשמלית — השבה) · brkAssist/hbAssist — בלימת ארקייד מעבר לצמיגים (חלק מ-g)
    // hbFront — בלם היד בולם גם מלפנים (ABS, חלק מהאחיזה), hbMu — חיכוך ההחלקה של גלגל נעול
    // steer* — ההיגוי של השחקן: הגה מלא = הפנייה החדה ביותר שהאחיזה מחזיקה (wbG/v² + slack), זמן עד הגה מלא (איטי → מהיר)
    engBrake: boat ? 0 : horse ? 4.6 : pedal ? 0.25 : big ? 1.25 : ev ? 2.3 : sporty ? 1.9 : 1.75,
    pedal, horse,
    brkAssist: (big ? 0.02 : sporty ? 0.15 : 0.12) + 0.05 * brk, hbAssist: 0, // brk (r9-mygarage): הצמיגים הגבילו את הבלימה, ולכן שדרוג הבלמים לבדו לא קיצר אותה כמעט (31.7 מ' מ-100 בכל רמה)
    hbFront: big ? 0.75 : 0.8, hbMu: 0.9,
    // cornerK (r7, הבעלים: "נשאר מידי ישר ולא פונה") — אחיזה צידית מוגברת לשחקן במקלדת, מחוץ לדריפט: צומת בעיר ב-40–50 קמ"ש
    // בלי לגלוש למסלול הנגדי. yawK — כמה מהר הרכב מגיע לקצב הסיבוב שההגה מבקש (1/שנ')
    cornerK: CORNER_K, yawK: YAW_K,
    wbG: info.wb * info.mu * (1 + 0.055 * grp) * G * (big ? 0.9 : 1) * CORNER_K, steerSlack: big ? 0.1 : sporty ? 0.075 : 0.085, steerMin: big ? 0.09 : 0.07,
    steerT0: big ? 0.16 : info.form === 'bike' ? 0.11 : sporty ? 0.07 : 0.08, steerT1: big ? 0.34 : sporty ? 0.18 : 0.22,
    revMax: big ? 5.5 : info.form === 'bike' ? 3 : 8.5, // דו־גלגלי: לאחור — דוחפים ברגליים (~10 קמ"ש)
    esc: big ? 3 : sporty ? 4.5 : 5,
    ClA: boat || pedal ? 0 : sporty ? 0.55 : 0.18,
    maxSteer: big ? 0.6 : 0.62, steerHi: big ? 0.2 : sporty ? 0.11 : 0.13,
    // כבדים (אוטובוס, משאית, כבאית, גרר): כמעט בלי דריפט — בלם יד בעיקר עוצר
    // דו־גלגלי: כמעט בלי דריפט (אופנוע לא מחליק הצידה כמו מכונית)
    drift: big ? 0.3 : info.form ? 0.15 : info.drive === 'rwd' ? 1 : info.drive === 'awd' ? 0.8 : 0.6,
    bike: info.form === 'bike', big, sporty, boat, shiftT: big ? 0.34 : sporty ? 0.09 : 0.15,
    driveF: info.drive === 'rwd' ? 0 : info.drive === 'fwd' ? 1 : 0.4,
  };
}

// (r6-bikes) הדוושות: מסתובבות לפי המהירות כשמדוושים; בגלגול (ירידה, עזיבת הגז) — נשארות מאוזנות; בעמידה — דוושה ימין
// למעלה־קדימה, ורגל שמאל על הקרקע. crank — זווית (רדיאנים), footDown — 0..1
export const CRANK_LEVEL = -0.38, CRANK_READY = -1.17;
function stepCrank(v, ctl, fwdV, dt) {
  const s = v.ph;
  const vt = ctl.boost ? 8.9 : 6.4;
  v.pedaling = v.driver === 'player' && ctl.thr > 0.1 && v.dir > 0 && fwdV > -0.2 && fwdV < vt - 0.02;
  if (v.pedaling) v.crank += dt * Math.max(3, fwdV / s.r / 2.4);
  else {
    const still = Math.abs(fwdV) < 0.4;
    const turn = still ? Math.PI * 2 : Math.PI; // בעמידה — דווקא ימין; בגלגול — איזו שקרובה
    const goal = still ? CRANK_READY : CRANK_LEVEL;
    let d = (goal - v.crank) % turn;
    if (d > turn / 2) d -= turn; else if (d < -turn / 2) d += turn;
    v.crank += clamp(d, -4 * dt, 4 * dt);
  }
  const down = Math.abs(fwdV) < 0.5 && !(ctl.thr > 0.1) || v.dir < 0 ? 1 : 0;
  v.footDown = clamp(v.footDown + (down ? 3.5 : -5) * dt, 0, 1);
}

export const HORSE_JUMP = 5.8; // מ"ש למעלה: ~1.6 מ' בשיא
const TURN_V0 = 9.5; // מ"ש — עד המהירות הזאת מאיצים גם בתוך פנייה (יציאה מחניה, פרסה)
// ---------- הקמה ----------
export function initDyn(v, pose, ground) {
  const s = v.ph, info = v.info;
  v.p = new THREE.Vector3(); v.q = new THREE.Quaternion(); v.vel = new THREE.Vector3(); v.w = new THREE.Vector3();
  v.prevP = new THREE.Vector3(); v.prevQ = new THREE.Quaternion();
  v.wheels = [];
  if (!s.boat) {
    const wx = info.d.W / 2 - info.tw / 2 - 0.02 + (info.ds.pt || 0.3) * 0.02;
    for (const [z, front] of [[info.zF, true], [info.zR, false]]) for (const sx of [-1, 1]) {
      // r6-cpu: כל השדות מראש ובאותו סדר (gh, prevC, cdot, t, vL, skidLast, _acc נוספו קודם בדרך) — צורה אחת לכל
      // הגלגלים ב-V8, ושדות מספריים נשמרים כ-double בלי קופסה (קודם: deopt "wrong map" והקצאה בכל כתיבה)
      v.wheels.push({ lx: sx * wx, ly: info.r + s.susp - s.comp0 - s.comY, lz: z - s.comZ, front, left: sx < 0, c: s.comp0, sLen: s.susp - s.comp0, contact: true, slip: 0, slipL: 0, spin: 0, spinV: 0, load: 0, wx: 0, wy: 0, wz: 0, skid: 0,
        gh: 0.5, prevC: 0.5, cdot: 0.5, t: 0.5, vL: NaN, skidLast: null, _acc: 0.5 });
      const w0 = v.wheels[v.wheels.length - 1];
      w0.gh = 0; w0.prevC = 0; w0.cdot = 0; w0.t = 0; w0._acc = 0;
    }
  }
  v.crank = CRANK_READY; v.footDown = 1; v.pedaling = false;
  v.steer = 0; v.turnV = 9.5; v.scrape = 0; v.gear = 1; v.rpm = s.idle; v.shift = 0; v.dir = 1; v.revHold = 0;
  v.nitro = s.nitroCap; v.nitroOn = false; v.air = false; v.airT = 0; v.airGap = 0; v.airStart = null; v.airSpin = 0;
  v.slip = 0; v.beta = 0; v.load = 0; v.onGround = true; v.flipT = 0; v.inWater = false; v.waterT = 0; v.hbT = 0; v.driftT = 0;
  // r6-cpu: שדות שמקבלים ערכים עשרוניים — כבר עכשיו כ-double (ולא באמצע המשחק, כשהמעבר מ"שלם" ל-double מחליף את
  // הצורה ב-V8 ומפיל את הקוד הממוטב של stepFull/stepSimple — "wrong map")
  primeDoubles(v, V_DBL);
  for (const w of v.wheels) primeDoubles(w, W_DBL);
  place(v, pose, ground);
}
const V_DBL = ['speed', 'heading', 'steer', 'turnV', 'scrape', 'rpm', 'shift', 'revHold', 'nitro', 'airT', 'airGap', 'airSpin', 'slip', 'beta', 'load', 'flipT', 'waterT', 'hbT', 'driftT', 'still', 'damage', 'rpmT', 'lastHitT', 'lastHitDv', '_d2', '_gx', '_gz', '_pitch', '_sxX', '_sxZ', '_acc'];
const W_DBL = ['lx', 'ly', 'lz', 'c', 'sLen', 'slip', 'slipL', 'spin', 'spinV', 'load', 'wx', 'wy', 'wz', 'skid', 'gh', 'prevC', 'cdot', 't', '_acc'];
export function primeDoubles(o, keys) {
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i], x = o[k];
    if (typeof x !== 'number') continue;
    o[k] = 0.5;
    o[k] = x;
  }
}

// מציב את הרכב על הקרקע בכיוון heading, במנוחה
export function place(v, pose, ground) {
  const s = v.ph;
  const h = pose.heading || 0;
  const gy = ground.height(pose.x, pose.z, pose.y);
  v.q.setFromAxisAngle(UP, -h);
  if (s.boat) {
    const wy = ground.water(pose.x, pose.z);
    v.p.set(pose.x, (wy != null ? wy : gy) + s.comY - v.info.b.draft * 0.5, pose.z);
  } else {
    // מרכז המסה מעל הקרקע: הגלגל ברדיוס, הקפיץ בדחיסה הסטטית
    const back = _a.set(0, 0, s.comZ).applyQuaternion(v.q);
    // R5-09 (הבודק): על רמפה או סיפון של גשר — על הסיפון, כמו world.raycastGround (max של city.heightOnRoad והשטח).
    // קודם רק heightAt — רכב שהוצב ליד גשר (teleport, "נסה שוב", respawnNear) נפל מתחת לסיפון
    // סיפון גבוה מעל כביש שעובר מתחתיו — רק אם הכביש הקרוב בנקודה הוא הגשר עצמו; רמפה נמוכה (עד 5 מ') או מים מתחת — תמיד
    let ry = gy;
    const dk = ground.deck ? ground.deck(pose.x, pose.z) : null;
    if (dk != null && dk > ry && (dk - ry < 5 || (ground.water && ground.water(pose.x, pose.z) != null) || (ground.onBridgeRoad && ground.onBridgeRoad(pose.x, pose.z)))) ry = dk;
    v.p.set(pose.x + back.x, ry + s.comY, pose.z + back.z);
    for (const w of v.wheels) { w.c = s.comp0; w.sLen = s.susp - s.comp0; }
  }
  v.vel.set(0, 0, 0); v.w.set(0, 0, 0);
  v.prevP.copy(v.p); v.prevQ.copy(v.q);
  v.speed = 0;
}

export function headingOfQ(q) {
  _f.set(0, 0, -1).applyQuaternion(q);
  return Math.atan2(_f.x, -_f.z);
}

// ---------- קלט → היגוי, דוושות, תיבה ----------
function controlsFor(v, dt) {
  const s = v.ph, c = v.controls;
  let thr = clamp(c.throttle || 0, 0, 1), brk = clamp(c.brake || 0, 0, 1);
  if (v.destroyed || v.waterKill) { thr = 0; }
  if (v.limp > 0) thr *= clamp((v.limp - Math.abs(v.speed)) * 0.6, 0, 0.6); // מיכל ריק: זוחלים (vehicles.setLimp)
  // רוורס: השחקן במקלדת (driver 'player' + controls.keys) — מחזיק בלם (S) עד כמעט עצירה, ואז רוורס מיד (בלי "השהיה"
  // מבלבלת), וברוורס הדוושות מתחלפות; עם בלם הרגל (foot, רווח) או בלם יד — אף פעם לא רוורס.
  // כל נהג אחר — גם תסריט שנוהג ברכב של השחקן (בדיקת המשטרה, משימות) — controls.reverse, ובלם הוא תמיד בלם.
  // (קודם זה נקבע לפי driver בלבד: תסריט שבלם כדי לעצור גלישה לאחור "נכנס לרוורס" ודחף את הרכב אחורה עוד ועוד)
  const player = v.driver === 'player' && !!c.keys;
  const fwdSpeed = v.speed;
  if (v.dir > 0) {
    const wantRev = player ? brk > 0.2 && thr < 0.1 && !c.handbrake && !c.foot : !!c.reverse;
    if (wantRev && Math.abs(fwdSpeed) < (player ? 1.2 : 0.8)) { v.revHold += dt; if (v.revHold >= (player ? 0.1 : 0)) { v.dir = -1; v.gear = -1; } } else v.revHold = 0;
  } else {
    const wantFwd = player ? thr > 0.1 || c.foot : !c.reverse;
    if (wantFwd && fwdSpeed > -1.2) { v.dir = 1; v.gear = 1; v.revHold = 0; }
  }
  if (v.dir < 0 && player) { const t = thr; thr = brk; brk = t; }
  if (v.dir < 0 && !player && c.reverse) { thr = Math.max(thr, 0); }
  if (c.foot) { thr = 0; brk = 1; }
  // היגוי: מוגבל לפי מהירות, עם החזרה חלקה ונגד־היגוי בהחלקה
  const spd = Math.abs(fwdSpeed);
  const steerIn = clamp(c.steer || 0, -1, 1);
  let lim, rIn, rOut;
  const keys = player && !s.boat;
  if (keys) {
    // השחקן במקלדת (controls.keys — הגה "הכול או כלום"): הגה מלא = הפנייה החדה ביותר שהצמיגים מחזיקים במהירות הזו
    // (בלי לגרד מעבר לשיא). חד במהירות נמוכה (עד maxSteer), יציב במהירות גבוהה; גלגל ההגה מסתובב מהר באיטי ולאט יותר במהיר.
    // נהגים אוטומטיים (traffic/police/missions, ותסריט הבדיקה של המשטרה שנוהג ברכב של השחקן) מחשבים את זווית ההגה לפי
    // העקומה הקבועה שלמטה — ולכן היא נשארת להם בדיוק כמו שהייתה.
    lim = clamp(s.wbG / Math.max(1, spd * spd) + s.steerSlack, s.steerMin, s.maxSteer);
    if (v.hbT > 0 || v.driftT > 0) lim = Math.max(lim, Math.min(s.maxSteer, 0.32));
    const tf = s.steerT0 + (s.steerT1 - s.steerT0) * clamp((spd - 4) / 26, 0, 1);
    rIn = lim / tf; rOut = lim / (tf * 0.55);
  } else {
    lim = s.maxSteer + (s.steerHi - s.maxSteer) * clamp((spd - 3) / 42, 0, 1);
    rIn = 3.6 * (s.big ? 0.7 : 1); rOut = 6 * (s.big ? 0.7 : 1);
  }
  let target = steerIn * lim;
  if (spd > 6 && Math.abs(v.beta) > 0.08 && !s.big) {
    // נגד־היגוי אוטומטי: הגלגלים הקדמיים נמשכים לכיוון התנועה
    const assist = clamp(v.beta, -0.6, 0.6) * 0.75;
    target = clamp(target + assist, -s.maxSteer, s.maxSteer);
  }
  let rate = Math.abs(target) < Math.abs(v.steer) || target * v.steer < 0 ? rOut : rIn;
  // מעבר לגבול (נגד־היגוי בדריפט) — מהר, כדי שאפשר "לתפוס" את הרכב
  if (keys && (Math.abs(target) > lim + 1e-3 || Math.abs(v.steer) > lim + 1e-3)) rate = Math.max(rate, 4.5);
  const dS = clamp(target - v.steer, -rate * dt, rate * dt);
  v.steer += dS;
  // r6-cpu: אובייקט אחד לשימוש חוזר (נקרא פעם אחת לרכב בצעד, לא נשמר)
  const o = _ctl;
  o.thr = thr; o.brk = brk; o.hb = c.handbrake ? 1 : 0; o.boost = c.boost ? 1 : 0; o.steer = steerIn; o.keys = keys; o.lim = lim;
  return o;
}
const _ctl = { thr: 0.5, brk: 0.5, hb: 0, boost: 0, steer: 0.5, keys: false, lim: 0.5 };

// היחס — ב-_K.R; הגז — מ-_ctl.thr
const TO_RPM = 60 / (2 * Math.PI);
function gearbox(v, dt) {
  const s = v.ph, thr = _ctl.thr;
  const wr = Math.abs(v.speed) / s.r;
  if (v.gear < 0) {
    v.rpmT = Math.max(s.idle, wr * s.ratios[0] * TO_RPM);
    _K.R = s.ratios[0];
    return;
  }
  if (v.shift > 0) v.shift -= dt;
  const g = clamp(v.gear, 1, s.N);
  if (v.shift <= 0 && s.N > 1) {
    const rpmG = wr * s.ratios[g - 1] * TO_RPM;
    if (g < s.N && rpmG > s.redline * (thr > 0.5 ? 0.94 : 0.72)) { v.gear = g + 1; v.shift = s.shiftT; }
    else if (g > 1 && rpmG < s.redline * (thr > 0.5 ? 0.52 : 0.32) && wr * s.ratios[g - 2] * TO_RPM < s.redline * 0.86) { v.gear = g - 1; v.shift = s.shiftT * 0.7; }
  }
  const R = s.ratios[clamp(v.gear, 1, s.N) - 1];
  const rpmWheel = wr * R * TO_RPM;
  // מצמד: בהילוך ראשון במהירות נמוכה — הסל"ד "צף" לפי הגז
  const launch = v.gear === 1 ? s.idle + thr * (s.redline * 0.5 - s.idle) : s.idle;
  v.rpmT = Math.max(rpmWheel, v.gear === 1 ? launch * (1 - clamp(wr * s.r / 9, 0, 1)) + rpmWheel * clamp(wr * s.r / 9, 0, 1) : s.idle);
  _K.R = R;
}

// ---------- גשר: מישור הסיפון מתחת לרכב ----------
// סבב 4 (משוב הבעלים: "הרכב צריך לזהות עלייה ולהטות את הרכב למעלה, ולא להמשיך באותה זווית ורק לעלות"):
// על גשר, גובה הסיפון נדגם מתחת לכל אחד מ-4 הגלגלים (במקום גובה אחד מהמרכז לכולם — שהשאיר את הרכב אופקי ברמפות),
// ומהדגימות — מישור: גובה במרכז + שיפוע לאורך ולרוחב. הגלגלים, גוף הרכב והנורמל של המגע משתמשים במישור.
// 4 דגימות (חיפוש ברשת של city — זול) לצעד בפיזיקה המלאה, תמיד: גם כשרק הגלגלים הקדמיים כבר על הרמפה (קודם — רק
// כשמרכז הרכב על הגשר, והגלגלים "קפצו" על הסיפון ברגע המעבר). גלגל מחוץ לסיפון — גובה הקרקע שלו.
function bridgePlane(v, E, dt, onDeck) {
  let bp = v._bp;
  const G = E.ground;
  if (!G.deck) return null;
  if (!bp) { bp = v._bp = { on: false, cx: 0.5, cz: 0.5, h: 0.5, gx: 0.5, gz: 0.5 }; bp.cx = 0; bp.cz = 0; bp.h = 0; bp.gx = 0; bp.gz = 0; }
  axesOf(v.q);
  const wx = _ax[6], wy = _ax[7], wz = _ax[8], tx = _ax[0], ty = _ax[1], tz = _ax[2]; // קדימה, ימינה (מלא)
  const fl = hyp(wx, wz) || 1;
  const fx = wx / fl, fz = wz / fl; // קדימה, אופקי
  const rx = -fz, rz = fx; // ימינה, אופקי
  // קודם רק הסיפון (חיפוש ברשת — זול); אף גלגל לא על סיפון — אין מישור (הקרקע הרגילה, לכל גלגל בנפרד)
  // מיקומי הגלגלים (באמצע הצעד) מצירי הרכב — סיבוב אחד במקום ארבעה
  const D = _deck;
  const ox = v.p.x + v.vel.x * dt * 0.5, oz = v.p.z + v.vel.z * dt * 0.5;
  let nd = 0;
  for (let i = 0; i < 4; i++) {
    const w = v.wheels[i];
    const mx = ox + tx * w.lx - wx * w.lz, mz = oz + tz * w.lx - wz * w.lz, my = v.p.y + w.ly + ty * w.lx - wy * w.lz;
    const y = G.deck(mx, mz);
    D[i * 4] = mx; D[i * 4 + 1] = my; D[i * 4 + 2] = mz;
    if (y != null && my > y - 1.2) { D[i * 4 + 3] = y; nd++; } else D[i * 4 + 3] = NaN;
  }
  if (!nd && !onDeck) { bp.on = false; return null; }
  let hf = 0, hr = 0, hl = 0, hR = 0, cx = 0, cz = 0;
  for (let i = 0; i < 4; i++) {
    const w = v.wheels[i];
    // פני הכביש מתחת לגלגל: הגבוה מבין הסיפון והקרקע (בקצה גשר הסיפון יכול להיות "קבור" מתחת לקרקע של הגישה —
    // אז הקרקע קובעת; אחרת המישור היה נוטה בלי סיבה)
    const t = G.height(D[i * 4], D[i * 4 + 2]);
    let y = D[i * 4 + 3];
    y = y !== y ? t : Math.max(y, t);
    if (w.front) hf += y; else hr += y;
    if (w.left) hl += y; else hR += y;
    cx += D[i * 4]; cz += D[i * 4 + 2];
  }
  const wb = v.info.wb, tr = Math.max(0.8, Math.abs(v.wheels[1].lx - v.wheels[0].lx));
  const sF = (hf - hr) / (2 * wb), sR = (hR - hl) / (2 * tr);
  bp.on = true; bp.cx = cx / 4; bp.cz = cz / 4; bp.h = (hf + hr) / 4;
  bp.gx = fx * sF + rx * sR; bp.gz = fz * sF + rz * sR;
  return bp;
}
const planeY = (bp, x, z) => bp.h + bp.gx * (x - bp.cx) + bp.gz * (z - bp.cz);

// ---------- צעד מלא ----------
export function stepFull(v, dt, E) {
  const s = v.ph;
  const ctl = controlsFor(v, dt);
  // סירה: בלי גובה (null) — המים נשארים גם מתחת לרציף או לגשר נמוך (אחרת info חושב שהיא "על הסיפון")
  if (s.boat) { v.gnd = E.ground.info(v.p.x, v.p.z, null, v._gi || (v._gi = {})); return stepBoat(v, dt, E, ctl); }
  const info = v.info;
  const g0 = E.ground.info(v.p.x, v.p.z, v.p.y - s.comY, v._gi || (v._gi = {}));
  v.gnd = g0;
  _K.nx = g0.nx; _K.ny = g0.ny; _K.nz = g0.nz;
  _K.mu0 = s.mu * (s.offroad && g0.bridge == null && LOOSE[g0.surf] ? g0.mu * 1.2 : g0.mu); // רכב שטח: אחיזה כמעט מלאה על עפר, דשא וחול (r8-north)
  // מנוע: כוח ההנעה הכולל לגלגלים המונעים
  const fwdV = v.speed;
  gearbox(v, dt);
  const R = _K.R;
  const rpm = clamp(v.rpmT, s.idle, s.redline * 1.02);
  v.rpm += (rpm - v.rpm) * Math.min(1, dt * 14);
  let Fdrive = 0;
  if (!v.waterKill && !v.destroyed) {
    _K.tx = rpm / s.redline;
    torqueInto(s.tk);
    const T = s.Tpeak * _K.tq * ctl.thr;
    Fdrive = (T * R * s.eta) / s.r;
    // החלפת הילוך: לא "חור" מלא בדחיפה (מרגיש כמו גמגום) — נשאר שליש מהמומנט
    if (v.shift > 0 && v.gear > 0) Fdrive *= 0.35;
    if (rpm >= s.redline * 1.0 && v.gear === s.N) Fdrive *= 0.2; // מגביל סל"ד
    // רוורס: תאוצה עד ~3.2 מ"ש², ונחלשת בהדרגה עד המהירות המרבית לאחור (בלי "קיר" פתאומי)
    if (v.gear < 0) Fdrive = -Math.min(Fdrive, s.m * 3.2) * clamp((s.revMax - Math.max(0, -fwdV)) / 2, 0, 1);
  }
  // (r6-bikes) דוושות: 22 קמ"ש, ועם Shift (עומדים על הדוושות) 31 קמ"ש — בלי ניטרו
  if (s.horse) { // טרוט 17 קמ"ש, דהירה (Shift) עד 41; רווח — קפיצה מעל גדר נמוכה (HORSE_JUMP)
    const vt = ctl.boost ? 11.4 : 4.7; v.jumpT = Math.max(0, (v.jumpT || 0) - dt);
    Fdrive = v.driver === 'player' && v.dir > 0 && !v.waterKill ? ctl.thr * s.m * (ctl.boost ? 3.4 : 2.4) * clamp((vt - fwdV) / 0.8, 0, 1) : 0;
    // S — הולך אחורה (6 קמ"ש); A/D בעמידה ובהליכה איטית — מסתובב במקום. בלי זה סוס שנעצר עם האף בגדר נשאר תקוע שם
    if (v.driver === 'player' && v.dir < 0 && !v.waterKill) Fdrive = -ctl.thr * s.m * 2.6 * clamp((1.7 + fwdV) / 0.5, 0, 1);
    if (v.driver === 'player' && v.onGround && Math.abs(fwdV) < 1.9) { const st = clamp(v.controls.steer || 0, -1, 1), k = 1 - Math.abs(fwdV) / 1.9; if (Math.abs(st) > 0.1) v.w.y += (-st * 1.9 - v.w.y) * Math.min(1, dt * 14) * Math.min(1, k * 1.6); }
    if (ctl.hb && v.driver === 'player' && v.onGround && (fwdV > 2 || ctl.thr > 0.1) && v.dir > 0 && v.jumpT <= 0) { v.jumpT = 1.1; v.vel.y = Math.max(v.vel.y, 0) + HORSE_JUMP; E.emit('horse:jump', { vid: v.id }); }
    if (v.jumpT > 0.25 && !v.onGround && ctl.thr > 0.1 && fwdV < 5.4) { v.vel.x += Math.sin(v.heading) * 26 * dt; v.vel.z -= Math.cos(v.heading) * 26 * dt; } // קפיצה מהמקום: נדחף קדימה גם באוויר
    ctl.hb = 0; v.crank += dt * (Math.abs(fwdV) < 0.15 ? 0 : 2.4 + Math.abs(fwdV) * 1.25) * sgn(fwdV); v.footDown = 0; v.pedaling = ctl.thr > 0.1;
  } else if (s.pedal) {
    if (v.driver === 'player' && v.dir > 0 && !v.waterKill && !v.destroyed) {
      const vt = ctl.boost ? 8.9 : 6.4, Pw = ctl.boost ? 700 : 370;
      Fdrive = ctl.thr * Math.min(240, Pw / Math.max(1, fwdV)) * clamp((vt - fwdV) / 0.6, 0, 1);
    }
    stepCrank(v, ctl, fwdV, dt);
  }
  // ניטרו
  const nitroOn = !s.pedal && ctl.boost && s.nitroP > 0 && v.nitro > 0.01 && v.dir > 0 && !v.destroyed && !v.waterKill && (ctl.thr > 0.2 || true);
  // ניטרו: דחיפה ישירה בגוף (לא דרך הצמיגים — בלי סחרור וענן עשן)
  let Fnitro = 0;
  if (s.pedal && !s.horse && fwdV > 11) Fnitro = -60 * (fwdV - 11); // ירידה תלולה: לא מעבר ל-~45 קמ"ש
  if (nitroOn) { Fnitro = s.nitroP / Math.max(8, Math.abs(fwdV)); v.nitro = Math.max(0, v.nitro - dt * 0.26); }
  else v.nitro = Math.min(s.nitroCap, v.nitro + dt * (0.035 + (Math.abs(v.beta) > 0.2 && Math.abs(fwdV) > 10 ? 0.12 : 0)));
  if (nitroOn !== v.nitroOn) { v.nitroOn = nitroOn; E.emit('vehicle:nitro', { vid: v.id, on: nitroOn }); }
  v.load = clamp(ctl.thr, 0, 1);
  const hb = ctl.hb;
  if (hb) v.hbT = 0.3; else v.hbT = Math.max(0, v.hbT - dt);
  // דריפט "מבוקש": נכנסים בבלם יד במהירות, ונשארים כל עוד מחזיקים גז והגה לתוך הפנייה. מיישרים את ההגה — יוצאים מהר,
  // ו-ESC מיישר את הרכב. מחוץ לדריפט — ESC מרסן סחרור (סלאלום, גז בפנייה).
  if (hb && Math.abs(fwdV) > 5) v.driftT = 0.9;
  else if (v.driftT > 0) {
    if (Math.abs(v.beta) > 0.12 && ctl.thr > 0.3 && ctl.steer * -sgn(v.beta) > 0.1) v.driftT = Math.max(v.driftT - dt, 0.4);
    else v.driftT = Math.max(0, v.driftT - dt * 4);
  }
  // בקרת משיכה (חלק מ-ESC): מחוץ לדריפט מבוקש, כשהזנב בורח (סיבוב־יתר) — מורידים את ההנעה, כמו ESC אמיתי.
  // ESC ובקרת המשיכה — רק לשחקן במקלדת (keys): נהגים אוטומטיים כוונו על התגובה בלי ESC (מרדף המשטרה, התנועה)
  const esc = ctl.keys;
  if (esc && v.driftT <= 0 && Fdrive > 0 && Math.abs(fwdV) > 4) {
    axesOf(v.q);
    const yaw0 = v.w.x * _ax[3] + v.w.y * _ax[4] + v.w.z * _ax[5];
    const os = sgn(yaw0) === sgn(v.beta) ? Math.abs(v.beta) - 0.06 : 0;
    if (os > 0) Fdrive *= 1 - 0.85 * Math.min(1, os / 0.15);
  }
  // פנייה (r7): אחיזה צידית מוגברת, בלי דריפט ובלי בלם יד (שם האחיזה הרגילה — כדי שהזנב ייצא). והגז שומר על מהירות הכניסה
  // לפנייה (turnV) ולא מאיץ בתוכה: קודם נכנסים ב-40 עם גז, יוצאים ב-83, והפנייה נפתחת מ-15 מ' ל-36
  let Fturn = 0;
  v.scrape = Math.max(0, v.scrape - dt);
  const cr = esc && s.cornerK > 1 ? 1 - Math.max(hb ? 1 : v.hbT / 0.3, Math.min(1, v.driftT / 0.4), v.scrape / 0.3) : 0, av = Math.abs(fwdV);
  _K.gk = 1 + (s.cornerK - 1) * cr;
  _K.yawK = s.yawK * cr * clamp(1.35 - av / 45, 0.4, 1);
  if (cr > 0) {
    const full = clamp((Math.abs(v.steer) / Math.max(0.02, ctl.lim) - 0.35) / 0.4, 0, 1);
    if (full <= 0) v.turnV = Math.max(TURN_V0, av); else if (ctl.brk > 0) v.turnV = Math.max(TURN_V0, Math.min(v.turnV, av));
    if (Fdrive > 0) Fdrive *= 1 - full * clamp((av - v.turnV) / 1.2, 0, 1);
    if (!s.bike && v.dir > 0 && av > 6 && ctl.thr > 0) Fturn = ctl.thr * full * s.m * G * 0.13 * clamp((v.turnV - av - 0.4) / 1.6, 0, 1); // הצמיגים גורפים מהירות בפנייה חדה — רכב חלש היה נחנק באמצע הצומת
  }
  // טיפוס (r5): בגבעות יש כבישים של עד 46%, ובהילוך ראשון לטנדר הישן (וגם לעירונית, למיניוואן ולמשאית) אין שם מספיק כוח —
  // ובגשם גם לא אחיזה — והם מתדרדרים אחורה. רק לשחקן, רק עם גז, רק בעלייה של יותר מ-12% ורק לאט (מלא עד 4 מ"ש, אפס מ-9):
  // דחיפה בגוף, כמו הניטרו, שמקזזת את רכיב הכובד. בכביש ישר ובמהירות נסיעה — אפס, והתחושה לא משתנה.
  let Fhill = 0;
  if (v.driver === 'player' && v.dir > 0 && ctl.thr > 0 && fwdV < 9 && !v.destroyed && !v.waterKill) {
    axesOf(v.q);
    const up = _ax[7];
    if (up > 0.12) Fhill = ctl.thr * s.m * G * up * Math.min(1, (up - 0.12) / 0.1) * clamp((9 - fwdV) / 5, 0, 1);
  }
  _K.Fdrive = Fdrive; _K.Fnitro = Fnitro; _K.Fhill = Fhill + Fturn;
  const hbK = hb ? 1 : v.hbT / 0.3; // בלם היד, כולל דעיכה קצרה אחרי השחרור
  _K.hbK = hbK;
  // בלם היד מלפנים (ABS): ישר — כמעט מלא; עם הגה — פחות (הגלגלים הקדמיים צריכים אחיזה כדי לסובב את הרכב); עם גז — כלום (דריפט)
  _K.hbF = hb ? s.hbFront * clamp(1 - 2 * ctl.thr, 0, 1) * (1 - 0.8 * Math.min(1, Math.abs(ctl.steer))) : 0;
  // כמה מהגלגל האחורי "נעול" (גז מחליש — מצב דריפט)
  _K.hbLock = hbK * (1 - 0.7 * ctl.thr);
  const sub = 3;
  _K.h = dt / sub;
  const bp = s.boat ? null : bridgePlane(v, E, dt, g0.bridge != null);
  // על גשר: הנורמל של מישור הסיפון (ולא של הקרקע שמתחתיו)
  if (bp) {
    const nx = -bp.gx, nz = -bp.gz, il = 1 / (Math.sqrt(nx * nx + 1 * 1 + nz * nz) || 1);
    _K.nx = nx * il; _K.ny = 1 * il; _K.nz = nz * il;
  }
  // באוויר: כמה זמן עד הנחיתה (גובה מעל הקרקע/הסיפון ומהירות אנכית) — מתיישרים לקרקע רק ברגעים שלפני הנגיעה
  let near = 0;
  if (!v.onGround) {
    let gy = E.ground.height(v.p.x, v.p.z);
    if (bp) gy = Math.max(gy, planeY(bp, v.p.x, v.p.z));
    const hA = v.p.y - s.comY - gy, vy = v.vel.y;
    const tL = hA <= 0 ? 0 : (vy + Math.sqrt(vy * vy + 2 * G * hA)) / G;
    near = clamp(1 - tL / 0.8, 0, 1);
  }
  _K.near = near; _K.slip = 0; _K.contacts = 0;
  for (let it = 0; it < sub; it++) subStep(v, E, ctl, bp);
  v.slip = _K.slip / (sub * 4);
  v.onGround = _K.contacts > 0;
  postStep(v, dt, E);
}

// תת־צעד אחד (3 בכל צעד): מתלים, כוחות הצמיגים, אווירודינמיקה ועזרי ארקייד, אינטגרציה.
// סבב 4 (הקצאות): פונקציה נפרדת ובמספרים מקומיים (ראו _K). הסימונים: r/u/f — צירי הרכב (ימינה/למעלה/קדימה), n — הנורמל
// של הקרקע, F/T — סכום הכוחות והמומנטים, p/q/V/W — מיקום, סיבוב, מהירות ומהירות זוויתית (לא משתנים עד האינטגרציה שבסוף)
function subStep(v, E, ctl, bp) {
  const s = v.ph, h = _K.h, WH = v.wheels, WM = _wm, GR = E.ground;
  const hb = ctl.hb, mW = s.m / 4;
  axesOf(v.q);
  const rx = _ax[0], ry = _ax[1], rz = _ax[2], ux = _ax[3], uy = _ax[4], uz = _ax[5], fx = _ax[6], fy = _ax[7], fz = _ax[8];
  const nx = _K.nx, ny = _K.ny, nz = _K.nz;
  const px = v.p.x, py = v.p.y, pz = v.p.z, qx = v.q._x, qy = v.q._y, qz = v.q._z, qw = v.q._w;
  const Vx = v.vel.x, Vy = v.vel.y, Vz = v.vel.z, Wx = v.w.x, Wy = v.w.y, Wz = v.w.z;
  let Fx0 = 0, Fy0 = -s.m * G, Fz0 = 0, Tx = 0, Ty = 0, Tz = 0;
  const denom = nx * ux + ny * uy + nz * uz;
  // שלב 1: מתלים
  let nC = 0, nDrive = 0;
  for (let i = 0; i < 4; i++) {
    const w = WH[i], lx = w.lx, ly = w.ly, lz = w.lz;
    const tx = 2 * (qy * lz - qz * ly), ty = 2 * (qz * lx - qx * lz), tz = 2 * (qx * ly - qy * lx);
    WM[i * 4] = lx + qw * tx + qy * tz - qz * ty + px; WM[i * 4 + 1] = ly + qw * ty + qz * tx - qx * tz + py; WM[i * 4 + 2] = lz + qw * tz + qx * ty - qy * tx + pz;
  }
  heightsAt(GR, WM, 4);
  for (let i = 0; i < 4; i++) {
    const w = WH[i];
    const mx = WM[i * 4], my = WM[i * 4 + 1], mz = WM[i * 4 + 2];
    let gh = WM[i * 4 + 3];
    if (bp) { const by = bp.h + bp.gx * (mx - bp.cx) + bp.gz * (mz - bp.cz); if (my > by - 1.2) gh = Math.max(gh, by); }
    w.gh = gh;
    if (denom < 0.25) { w.contact = false; w.sLen = Math.min(s.susp, w.sLen + h * 3); continue; }
    const t = (ny * (my - gh)) / denom;
    const sl = t - s.r;
    if (sl >= s.susp) { w.contact = false; w.prevC = 0; w.c = 0; w.sLen = Math.min(s.susp, sl); continue; }
    const c = s.susp - Math.max(sl, -s.r * 0.6);
    w.cdot = (c - (w.contact ? w.c : c)) / h;
    w.c = c; w.contact = true; w.sLen = Math.max(0, sl);
    w.t = t;
    nC++;
    if ((s.driveF > 0 && w.front) || (s.driveF < 1 && !w.front)) nDrive++;
  }
  // מוטות מייצבים: הפרש הדחיסה בין שמאל לימין
  const arb = _arb;
  arb[0] = 0; arb[1] = 0; arb[2] = 0; arb[3] = 0;
  for (let ax = 0; ax < 2; ax++) {
    const a = WH[ax * 2], b = WH[ax * 2 + 1];
    if (a.contact && b.contact) { const d = (a.c - b.c) * (s.kW[ax] * 0.9); arb[ax * 2] = d; arb[ax * 2 + 1] = -d; }
  }
  // שלב 2: כוחות
  const Fdrive = _K.Fdrive, mu0 = _K.mu0, gk = _K.gk, hbK = _K.hbK, hbF = _K.hbF, hbLock = _K.hbLock;
  for (let i = 0; i < 4; i++) {
    const w = WH[i];
    if (!w.contact) { w.load = 0; w.slip = 0; continue; }
    const k = s.kW[w.front ? 0 : 1];
    // בולמים א־סימטריים: רכים בדחיסה, קשים בהחזרה — נחיתה מקפיצה בלי "קפיץ" שזורק את הרכב בחזרה למעלה
    // (בעומק המהלך — אחרי נחיתה — ההחזרה מרוסנת עוד יותר)
    const zeta = w.cdot > 0 ? 0.38 : w.c > s.susp * 0.6 ? 0.95 : 0.68;
    const cd = 2 * zeta * Math.sqrt(k * mW);
    let Fs = k * w.c + cd * w.cdot + arb[i];
    // מעצור הקפיץ: קשה בדחיסה, וכמעט לא מחזיר אנרגיה (בלי ניתור בנחיתה)
    if (w.c > s.susp * 0.92) Fs += k * 10 * (w.c - s.susp * 0.92) * (w.cdot > 0 ? 1 : 0.12);
    Fs = Math.max(0, Math.min(Fs, s.m * G * 3));
    w.load = Fs;
    // C — נקודת המגע (M פחות t לאורך up); P — נקודת הפעלת כוחות הצמיג, מורמת לכיוון מרכז המסה (פחות גלגול, פחות התהפכות)
    const nt = -w.t, lift = s.comY * 0.62;
    const Cx = WM[i * 4] + ux * nt, Cy = WM[i * 4 + 1] + uy * nt, Cz = WM[i * 4 + 2] + uz * nt;
    const Px = Cx + ux * lift, Py = Cy + uy * lift, Pz = Cz + uz * lift;
    // כיוון הגלגל (fw) והציר שלו (rw), על מישור הקרקע
    const st = w.front ? v.steer + (w.left ? -1 : 1) * v.steer * Math.abs(v.steer) * 0.12 : 0;
    const cs = Math.cos(st), sn = Math.sin(st);
    let fwx = fx * cs + rx * sn, fwy = fy * cs + ry * sn, fwz = fz * cs + rz * sn;
    const dn = -(nx * fwx + ny * fwy + nz * fwz);
    fwx += nx * dn; fwy += ny * dn; fwz += nz * dn;
    const il = 1 / (Math.sqrt(fwx * fwx + fwy * fwy + fwz * fwz) || 1);
    fwx *= il; fwy *= il; fwz *= il;
    const rwx = fwy * nz - fwz * ny, rwy = fwz * nx - fwx * nz, rwz = fwx * ny - fwy * nx;
    const dx = Cx - px, dy = Cy - py, dz = Cz - pz;
    const vcx = Wy * dz - Wz * dy + Vx, vcy = Wz * dx - Wx * dz + Vy, vcz = Wx * dy - Wy * dx + Vz;
    const vL = vcx * fwx + vcy * fwy + vcz * fwz, vT = vcx * rwx + vcy * rwy + vcz * rwz;
    const avL = Math.abs(vL), avT = Math.abs(vT);
    const Fst = (s.m * G * (w.front ? s.wf : 1 - s.wf)) / 2;
    const mu = mu0 * (1 - 0.07 * clamp(Fs / Fst - 1, -1, 2));
    const Fmax = mu * Fs;
    let latScale = 1;
    // הנעה ובלימה
    const driven = (s.driveF > 0 && w.front) || (s.driveF < 1 && !w.front);
    let Fx = 0;
    if (driven && nDrive > 0) Fx += (Fdrive * (w.front ? s.driveF : 1 - s.driveF)) / Math.max(1, nDrive / (s.driveF > 0 && s.driveF < 1 ? 2 : 1));
    const lim = (avL * mW) / h;
    // בלם (S): ABS — עד 96% מגבול הצמיג, הגלגל לא ננעל: הרכב בולם ישר ונשאר נשלט בהגה
    // (חלוקת הבלימה לפי העומס על כל גלגל — EBD: גם האחוריים עובדים, גם ברכב שכבד מאחור)
    if (ctl.brk > 0) Fx -= sgn(vL) * Math.min((s.brake * ctl.brk * Fs) / (s.m * G), Fmax * 0.96, lim);
    if (ctl.brk <= 0) {
      // התנגדות גלגול תמיד; בלי גז — בלימת מנוע (נעלמת בהדרגה עם הגז), ומתחת ל-1.5 מ"ש — עצירה עדינה עד הסוף
      // (בלי "רחיפה": הרכב לא ממשיך להתגלגל מאות מטרים אחרי שעוזבים את הגז). בלי נהג — עצירה מלאה.
      let hold;
      if (v.driver === 'none' || v.destroyed) hold = s.brake * 0.25;
      else {
        const off = ctl.thr >= 0.15 ? 0 : 1 - ctl.thr / 0.15;
        hold = Fs * (s.Crr + off * ((s.engBrake / G) * Math.min(1, 0.45 + avL / 8) + (avL < 1.5 ? 0.1 : 0)));
      }
      Fx -= sgn(vL) * Math.min(hold, lim);
    }
    // בלם יד מלפנים (ABS, לא נועל)
    if (w.front && hbF > 0) Fx -= sgn(vL) * Math.min(hbF * Fmax, lim);
    if (!w.front && hbK > 0) latScale = 1 - 0.55 * hbK * s.drift;
    // צידי: זווית החלקה → עקומת האחיזה
    const alpha = Math.atan2(vT, Math.max(avL, 1.2));
    const pk = s.sporty ? 0.13 : 0.15;
    const B = 2.33 / pk;
    const shape = Math.sin(1.35 * Math.atan(B * Math.abs(alpha)));
    let Fy = -sgn(alpha) * Fmax * gk * latScale * shape;
    const gcap = (0.8 * mW) / h;
    if (Math.abs(Fy) > gcap * avT) Fy = -sgn(vT) * gcap * avT;
    // מעגל החיכוך
    let spin = 0;
    if (Fx * Fx + (Fy * Fy) / (gk * gk) > Fmax * Fmax) {
      const fxc = clamp(Fx, -Fmax, Fmax);
      if (Math.abs(Fx) > Fmax * 1.02 && driven) spin = Math.min(1, (Math.abs(Fx) - Fmax) / Fmax);
      const rem = gk * Math.sqrt(Math.max(0, Fmax * Fmax - fxc * fxc));
      const keep = Math.max(rem, Fmax * gk * latScale * (driven ? 0.32 + 0.3 * (1 - s.drift) : 0.5));
      Fx = fxc;
      if (Math.abs(Fy) > keep) Fy = sgn(Fy) * keep;
    }
    // בלם יד מאחור: הגלגל נעול — מחליק, והחיכוך מנוגד לכיוון התנועה של נקודת המגע (בקו ישר — בולם; בהגה — הזנב
    // מאבד אחיזה צידית ומסתובב לדריפט, אבל הרכב ממשיך להאט — בלי "החלקה אינסופית"). עם גז — חלקי (דריפט).
    let slipV = avT;
    if (!w.front && hbLock > 0) {
      const vs = hyp(vL, vT);
      // גלגל נעול שמחליק — סימני בלימה, עשן וחריקה גם בקו ישר (ההחלקה היא לאורך, לא לרוחב)
      if (hbLock > 0.5) slipV = Math.max(slipV, vs * hbLock);
      let kx, ky;
      if (vs > 0.4) {
        const Fsl = s.hbMu * Fmax;
        kx = clamp((-vL / vs) * Fsl, -lim, lim);
        const lc = gcap * avT;
        ky = clamp((-vT / vs) * Fsl, -lc, lc);
      } else { kx = -sgn(vL) * Math.min(Fmax, lim); ky = Fy; } // עומדים — מחזיק במקום
      Fx = Fx * (1 - hbLock) + kx * hbLock;
      Fy = Fy * (1 - hbLock) + ky * hbLock;
      if (hbLock > 0.5) spin = 0;
    }
    w.slip = slipV; w.slipL = spin; w.vL = vL;
    _K.slip += slipV + spin * 6;
    // כוח הצמיג, בנקודה P
    const gx = fwx * Fx + rwx * Fy, gy = fwy * Fx + rwy * Fy, gz = fwz * Fx + rwz * Fy;
    Fx0 += gx; Fy0 += gy; Fz0 += gz;
    const ex = Px - px, ey = Py - py, ez = Pz - pz;
    Tx += ey * gz - ez * gy; Ty += ez * gx - ex * gz; Tz += ex * gy - ey * gx;
    // קפיץ: לאורך ציר ה-up של הרכב, בנקודת המגע
    const sx = ux * Fs, sy = uy * Fs, sz = uz * Fs;
    Fx0 += sx; Fy0 += sy; Fz0 += sz;
    Tx += dy * sz - dz * sy; Ty += dz * sx - dx * sz; Tz += dx * sy - dy * sx;
    _K.contacts++;
  }
  // אווירודינמיקה
  const sp = Math.sqrt(Vx * Vx + Vy * Vy + Vz * Vz);
  let k1 = -0.5 * RHO * s.CdA * sp;
  Fx0 += Vx * k1; Fy0 += Vy * k1; Fz0 += Vz * k1;
  k1 = -0.5 * RHO * s.ClA * sp * sp;
  Fx0 += ux * k1; Fy0 += uy * k1; Fz0 += uz * k1;
  const Fpush = _K.Fnitro + _K.Fhill; // ניטרו וטיפוס — דחיפה ישירה בגוף
  if (Fpush && nC >= 2) { Fx0 += fx * Fpush; Fy0 += fy * Fpush; Fz0 += fz * Fpush; }
  // עזרי ארקייד
  const vf = Vx * fx + Vy * fy + Vz * fz, vr = Vx * rx + Vy * ry + Vz * rz;
  const avf = Math.abs(vf);
  const beta = avf > 2 ? Math.atan2(vr, avf) : 0;
  const ab = Math.abs(beta);
  v.beta = beta;
  const yawW = Wx * ux + Wy * uy + Wz * uz;
  if (nC >= 2) {
    // בלימת ארקייד (S, בלם יד בלי גז): כוח קטן נגד כיוון התנועה מעבר לצמיגים — עוצרים חזק וישר
    const bA = ctl.brk * s.brkAssist + (hb ? s.hbAssist * (1 - ctl.thr) * (1 - 0.5 * Math.min(1, Math.abs(ctl.steer))) : 0);
    if (bA > 0 && sp > 0.3) { const g = -Math.min(bA * G * s.m, ((sp * s.m) / h) * 0.5) / sp; Fx0 += Vx * g; Fy0 += Vy * g; Fz0 += Vz * g; }
    // דריפט: דחיפה קדימה שמפצה על האיבוד (רק עם גז), ובלימת סיבוב יתר
    if (ab > 0.15 && avf > 7 && v.dir > 0) {
      let g = ctl.thr * s.m * G * 0.32 * Math.min(1, ab * 1.6) * s.drift;
      Fx0 += fx * g; Fy0 += fy * g; Fz0 += fz * g;
      // משמר מהירות: מחזיר חלק מהאנרגיה שהולכת להחלקה (תחושת "זרימה") — רק עם גז
      g = (ctl.thr * s.m * 0.18 * Math.min(1, ab)) / Math.max(1, sp) * Math.abs(vr) * 0.25;
      Fx0 += Vx * g; Fy0 += Vy * g; Fz0 += Vz * g;
      const over = ab - (hb ? 1.0 : 0.66);
      if (over > 0 && sgn(yawW) === sgn(beta)) { g = -yawW * s.I[1] * 6 * Math.min(1, over * 3); Tx += ux * g; Ty += uy * g; Tz += uz * g; }
    } else if (avf > 3 && Math.abs(ctl.steer) < 0.05) {
      const g = -yawW * s.I[1] * 1.1; Tx += ux * g; Ty += uy * g; Tz += uz * g;
    }
    // ESC: מחוץ לדריפט מבוקש, מעל ~40 קמ"ש — כשהזנב מתחיל לברוח (סיבוב־יתר), מרסנים את הסיבוב לפני שהרכב מסתחרר
    // (רק לשחקן במקלדת — ctl.keys)
    if (ctl.keys && v.driftT <= 0 && avf > 11 && sgn(yawW) === sgn(beta)) {
      const os = ab - 0.05;
      if (os > 0) { const g = -yawW * s.I[1] * s.esc * Math.min(1, os / 0.12); Tx += ux * g; Ty += uy * g; Tz += uz * g; }
    }
    // פנייה (r7): הרכב מתחיל להסתובב מיד עם ההגה — מומנט עד לקצב הסיבוב שההגה מבקש, ולא יותר ממה שהאחיזה מחזיקה
    if (_K.yawK > 0 && avf > 3 && ctl.steer !== 0) {
      const want = Math.min(Math.abs((vf / v.info.wb) * Math.tan(v.steer)), (_K.mu0 * gk * G) / avf) * -sgn(v.steer) * sgn(vf);
      const d = want - yawW;
      if (d * want > 0) { const g = d * s.I[1] * _K.yawK; Tx += ux * g; Ty += uy * g; Tz += uz * g; }
    }
    // דו־גלגלי: הגוף נשאר בכיוון התנועה (אופנוע לא מחליק הצידה) — כמו בלם היד בלי הגה, תמיד
    if (s.bike && avf > 3) { const g = -s.I[1] * (2 * yawW * Math.min(1, ab * 4) + 9 * beta); Tx += ux * g; Ty += uy * g; Tz += uz * g; }
    // ...ועומד זקוף: הנטייה בפנייה היא של הציור (index.js · _lean). הגוף הפיזי צר, ובלי זה הוא מתהפך החוצה באחיזה חזקה
    if (s.bike && (!s.pedal || s.horse)) {
      const e = (uy * nz - uz * ny) * fx + (uz * nx - ux * nz) * fy + (ux * ny - uy * nx) * fz, r = Wx * fx + Wy * fy + Wz * fz;
      const g = (e * 90 - r * 12) * s.I[2]; Tx += fx * g; Ty += fy * g; Tz += fz * g;
    }
    if (hb && avf > 2) {
      // בלם יד בלי הגה: עוצרים ישר (מרסנים סיבוב ומיישרים את הרכב עם כיוון התנועה)
      if (Math.abs(ctl.steer) < 0.1) { const g = -s.I[1] * (3 * yawW + 4 * beta); Tx += ux * g; Ty += uy * g; Tz += uz * g; }
      // בלם יד עם הגה: התחלת סיבוב חדה יותר (הזנב יוצא לדריפט)
      else if (avf > 5) { const g = -ctl.steer * s.I[1] * 1.6 * Math.min(1, avf / 15) * s.drift; Tx += ux * g; Ty += uy * g; Tz += uz * g; }
    }
  } else if (nC === 0) {
    // באוויר: הרכב שומר על התנע הזוויתי (ריסון ויישור חלשים), ובחצי השנייה שלפני הנחיתה — מתיישר לקרקע שמתחתיו
    // (הנורמל של הקרקע או של סיפון הגשר), כך שנוחתים על ארבעת הגלגלים
    const near = _K.near;
    let g = s.I[0] * (0.6 + (s.big ? 5 : 12) * near);
    Tx += (uy * nz - uz * ny) * g; Ty += (uz * nx - ux * nz) * g; Tz += (ux * ny - uy * nx) * g;
    g = -s.I[0] * (0.15 + (s.big ? 3 : 6) * near);
    const my = -yawW;
    Tx += (Wx + ux * my) * g; Ty += (Wy + uy * my) * g; Tz += (Wz + uz * my) * g;
    g = (v.controls.steer || 0) * -s.I[1] * 0.6;
    Tx += ux * g; Ty += uy * g; Tz += uz * g;
  }
  // אינטגרציה
  const hm = h / s.m;
  const nVx = Vx + Fx0 * hm, nVy = Vy + Fy0 * hm, nVz = Vz + Fz0 * hm;
  v.vel.x = nVx; v.vel.y = nVy; v.vel.z = nVz;
  // המומנט למערכת הרכב (הסיבוב ההפוך), חלקי התמד, ובחזרה לעולם
  let cx = qx * -1, cy = qy * -1, cz = qz * -1;
  let tx = 2 * (cy * Tz - cz * Ty), ty = 2 * (cz * Tx - cx * Tz), tz = 2 * (cx * Ty - cy * Tx);
  const ax = (Tx + qw * tx + cy * tz - cz * ty) * s.invI[0], ay = (Ty + qw * ty + cz * tx - cx * tz) * s.invI[1], az = (Tz + qw * tz + cx * ty - cy * tx) * s.invI[2];
  tx = 2 * (qy * az - qz * ay); ty = 2 * (qz * ax - qx * az); tz = 2 * (qx * ay - qy * ax);
  const dw = 1 - 0.4 * h;
  const wx = (Wx + (ax + qw * tx + qy * tz - qz * ty) * h) * dw, wy = (Wy + (ay + qw * ty + qz * tx - qx * tz) * h) * dw, wz = (Wz + (az + qw * tz + qx * ty - qy * tx) * h) * dw;
  v.w.x = wx; v.w.y = wy; v.w.z = wz;
  v.p.x = px + nVx * h; v.p.y = py + nVy * h; v.p.z = pz + nVz * h;
  // הסיבוב (כמו integrateQ): q + ½·h·(ω,0)·q, מנורמל
  cx = wx * h * 0.5; cy = wy * h * 0.5; cz = wz * h * 0.5;
  let sx = qx + (cx * qw + 0 * qx + cy * qz - cz * qy), sy = qy + (cy * qw + 0 * qy + cz * qx - cx * qz);
  let sz = qz + (cz * qw + 0 * qz + cx * qy - cy * qx), sw = qw + (0 * qw - cx * qx - cy * qy - cz * qz);
  let l = Math.sqrt(sx * sx + sy * sy + sz * sz + sw * sw);
  if (l === 0) { sx = 0; sy = 0; sz = 0; sw = 1; } else { l = 1 / l; sx *= l; sy *= l; sz *= l; sw *= l; }
  v.q._x = sx; v.q._y = sy; v.q._z = sz; v.q._w = sw;
}

export function integrateQ(q, w, h) {
  _q.set(w.x * h * 0.5, w.y * h * 0.5, w.z * h * 0.5, 0).multiply(q);
  q.set(q.x + _q.x, q.y + _q.y, q.z + _q.z, q.w + _q.w).normalize();
}

// אחרי הצעד: מהירות, אוויר, גוף מול קרקע, התהפכות, מים, סיבוב הגלגלים
function postStep(v, dt, E) {
  const s = v.ph;
  axesOf(v.q);
  const upY = _ax[4];
  v.speed = v.vel.x * _ax[6] + v.vel.y * _ax[7] + v.vel.z * _ax[8];
  v.heading = Math.atan2(_ax[6], -_ax[8]);
  // הגוף מול הקרקע: נקודות התחתית והגג לא נכנסות לאדמה
  if (!s.boat) {
    const info = v.info, hw = info.w * 0.46, hl = info.len * 0.47;
    const yb = info.d.gc + 0.04 - s.comY, yt = info.h * 0.92 - s.comY;
    let worst = 0;
    const B = _body, GR = E.ground;
    const onDeck = !!v.gnd && v.gnd.bridge != null, bp = onDeck && v._bp && v._bp.on ? v._bp : null;
    const px = v.p.x, py = v.p.y, pz = v.p.z, qx = v.q._x, qy = v.q._y, qz = v.q._z, qw = v.q._w;
    for (let k = 0; k < 8; k++) {
      const lx = k & 1 ? hw : -hw, ly = k < 4 ? yb : yt, lz = (k & 2 ? hl : -hl) - s.comZ;
      const tx = 2 * (qy * lz - qz * ly), ty = 2 * (qz * lx - qx * lz), tz = 2 * (qx * ly - qy * lx);
      B[k * 4] = lx + qw * tx + qy * tz - qz * ty + px; B[k * 4 + 1] = ly + qw * ty + qz * tx - qx * tz + py; B[k * 4 + 2] = lz + qw * tz + qx * ty - qy * tx + pz;
    }
    heightsAt(GR, B, 8);
    for (let k = 0; k < 8; k++) {
      const x = B[k * 4], y = B[k * 4 + 1], z = B[k * 4 + 2];
      let gh = B[k * 4 + 3];
      if (onDeck) {
        const by = bp ? bp.h + bp.gx * (x - bp.cx) + bp.gz * (z - bp.cz) : v.gnd.bridge;
        if (y > by - 1.5) gh = Math.max(gh, by);
      }
      const d = gh - y;
      B[k * 4 + 3] = d;
      if (d > worst) worst = d;
    }
    if (worst > 0) {
      // כל נקודות הגוף שנכנסו לקרקע — מתקף פלסטי בכל אחת (שני מעברים, גאוס־זיידל), לפי המסה האפקטיבית (קווית + סיבובית):
      // עוצר את הירידה של הנקודות בלי ניתור, ובלי סיבוב מלאכותי כשרק פינה אחת עמוקה מעט יותר (נחיתה כמעט ישרה)
      v.p.y += worst * 0.8;
      let hitV = 0, hx = 0, hz = 0, any = false;
      _qi.copy(v.q).invert();
      for (let it = 0; it < 2; it++) for (let k = 0; k < 8; k++) {
        if (B[k * 4 + 3] <= 0) continue;
        _d.set(B[k * 4], B[k * 4 + 1], B[k * 4 + 2]).sub(v.p);
        _c.crossVectors(v.w, _d).add(v.vel);
        if (_c.y >= 0) continue;
        if (-_c.y > hitV) { hitV = -_c.y; hx = B[k * 4]; hz = B[k * 4 + 2]; }
        _b.set(0, 1, 0);
        _a.crossVectors(_d, _b).applyQuaternion(_qi);
        const kEff = 1 / s.m + _a.x * _a.x * s.invI[0] + _a.y * _a.y * s.invI[1] + _a.z * _a.z * s.invI[2];
        const j = -_c.y / kEff;
        v.vel.y += j / s.m;
        _a.set(_a.x * s.invI[0] * j, _a.y * s.invI[1] * j, _a.z * s.invI[2] * j).applyQuaternion(v.q);
        v.w.add(_a);
        any = true;
      }
      if (any) { v.vel.x *= 0.96; v.vel.z *= 0.96; }
      if (hitV * 0.6 > 4) E.hit(v, 'terrain', null, hitV * 0.6, hx, hz, null);
      v.w.multiplyScalar(0.97);
    }
  }
  // אוויר / נחיתה
  const air = !v.onGround && !s.boat;
  if (air) {
    v.airGap += dt;
    if (!v.air && v.airGap > 0.12) {
      v.air = true; v.airT = v.airGap; v.airStart = { x: v.p.x, z: v.p.z }; v.airSpin = 0;
      E.emit('vehicle:airborne', { vid: v.id });
    }
    if (v.air) { v.airT += dt; v.airSpin += Math.abs(v.w.x * 0 + v.w.y * 1 + v.w.z * 0) * dt; }
  } else {
    if (v.air) {
      const dist = Math.hypot(v.p.x - v.airStart.x, v.p.z - v.airStart.z);
      { const at = Math.round(v.airT * 100) / 100, ds = Math.round(dist * 10) / 10; E.emit('vehicle:landed', { vid: v.id, airtime: at, airTime: at, distance: ds, dist: ds, spin: Math.round((v.airSpin * 180) / Math.PI) }); }
      v.lastJump = { airtime: v.airT, distance: dist };
    }
    v.air = false; v.airGap = 0;
  }
  // התהפכות: ארקייד — אחרי 2 שניות על הגב/הצד ובמהירות נמוכה, הרכב מתיישר
  if (!s.boat) {
    if (upY < 0.3 && Math.sqrt(v.vel.x * v.vel.x + v.vel.y * v.vel.y + v.vel.z * v.vel.z) < 2.5) v.flipT += dt; else v.flipT = 0;
    if (v.flipT > 2) {
      const hd = v.heading;
      v.q.setFromAxisAngle(UP, -hd);
      v.p.y += 1.2;
      v.w.set(0, 0, 0); v.vel.set(0, 0, 0);
      v.flipT = 0;
      v.flips = (v.flips || 0) + 1;
    }
  }
  // מים
  const wy = E.ground.water(v.p.x, v.p.z);
  if (!s.boat) {
    const depth = wy == null ? -1 : wy - (v.p.y - s.comY);
    if (depth > 0.25) {
      if (!v.inWater) { v.inWater = true; v.waterT = 0; E.emit('vehicle:in-water', { vid: v.id }); }
      v.waterT += dt;
      const fill = Math.max(0.55, 1.08 - v.waterT * 0.06);
      v.vel.y += G * clamp(depth / 1.1, 0, 1) * fill * dt;
      v.vel.multiplyScalar(1 - Math.min(0.9, 1.6 * dt));
      v.w.multiplyScalar(1 - Math.min(0.9, 2.2 * dt));
      v.waterKill = depth > 0.7;
      if (depth > 1.2) E.damage(v, dt * 0.05);
    } else { v.inWater = false; v.waterKill = false; }
  }
  // סיבוב הגלגלים (לציור) והחלקה — מעודכן כאן, נקרא ב-frame
  // דו־גלגלי בפנייה עם גז: הגלגל האחורי "מתחלק" מעט כל הזמן — בלי עשן וחריקה של דריפט (בעמידה, בבלם ובבלם יד — כרגיל)
  const kL = s.bike && v.controls.throttle > 0 && !v.controls.handbrake && Math.abs(v.speed) > 3 ? 0 : 0.8;
  for (let _wi = 0, _WH = v.wheels; _wi < _WH.length; _wi++) { // r6-cpu: בלי איטרטור (Maglev מקצה אותו)
    const w = _WH[_wi];
    const target = (w.contact ? (w.vL === w.vL ? w.vL : v.speed) : w.spinV * s.r) / s.r; // vL: NaN עד המגע הראשון
    const extra = w.slipL > 0 ? w.slipL * 30 * sgn(v.speed || 1) * (v.dir) : 0;
    w.spinV = w.contact ? target + extra : w.spinV * (1 - dt * 0.5);
    if (v.controls.handbrake && !w.front) w.spinV = 0;
    w.spin = (w.spin + w.spinV * dt) % (Math.PI * 2);
    w.skid = w.contact ? clamp((w.slip - 2.5) / 6, 0, 1) + w.slipL * kL : 0;
  }
}

// ---------- סירה ----------
const BUOY = [[-0.42, -0.3], [-0.42, 0.3], [0, -0.38], [0, 0.38], [0.34, -0.25], [0.34, 0.25], [0.46, 0]];
export function waves(x, z, t) {
  return 0.12 * Math.sin(x * 0.045 + t * 0.9) + 0.08 * Math.sin(z * 0.06 - t * 1.13 + 1.3) + 0.04 * Math.sin((x + z) * 0.11 + t * 1.7);
}
const SEA_DRAG = 0.5;
// חבל קשירה / עוגן / הסקיפר שמצמיד אל המזח (vehicles.setHold): קפיץ מרוסן אל נקודה וכיוון, במישור המים בלבד — הגלים ממשיכים
// לנדנד. v.hold = { x, z, heading | null, k (1/שנ'²), slack (מ' — רדיוס חופשי סביב הנקודה) }
function holdBoat(v, up, fwd) {
  const H = v.hold, s = v.ph;
  const dx = H.x - (v.p.x - up.x * s.comY + fwd.x * s.comZ), dz = H.z - (v.p.z - up.z * s.comY + fwd.z * s.comZ), d = Math.sqrt(dx * dx + dz * dz);
  const k = H.k, c = 1.7 * Math.sqrt(k), pull = d > H.slack ? (k * (d - H.slack)) / d : 0;
  let ax = dx * pull - v.vel.x * (pull > 0 ? c : 0.25), az = dz * pull - v.vel.z * (pull > 0 ? c : 0.25);
  const a = Math.sqrt(ax * ax + az * az), mx = 2.5;
  if (a > mx) { ax *= mx / a; az *= mx / a; }
  _F.x += ax * s.m; _F.z += az * s.m;
  if (H.heading != null) {
    const e = H.heading - Math.atan2(fwd.x, -fwd.z), w = Math.atan2(Math.sin(e), Math.cos(e)), ky = H.ky || k;
    _T.addScaledVector(up, s.I[1] * (-clamp(ky * w, -1.6, 1.6) - 1.8 * Math.sqrt(ky) * v.w.dot(up)));
  }
}
function stepBoat(v, dt, E, ctl) {
  const s = v.ph, info = v.info, b = info.b;
  const sub = 2, h = dt / sub;
  const kB = (s.m * G) / (BUOY.length * b.draft * 0.5);
  let wet = 0;
  for (let it = 0; it < sub; it++) {
    const right = _r.set(1, 0, 0).applyQuaternion(v.q);
    const up = _u.set(0, 1, 0).applyQuaternion(v.q);
    const fwd = _f.set(0, 0, -1).applyQuaternion(v.q);
    _F.set(0, -s.m * G, 0); _T.set(0, 0, 0);
    wet = 0;
    let grounded = 0;
    for (const [fx, fy] of BUOY) {
      const P = _a.set(fy * b.B, -b.draft * 0.5 - s.comY, -fx * b.L).applyQuaternion(v.q).add(v.p);
      const wy = E.ground.water(P.x, P.z);
      const gh = E.ground.height(P.x, P.z, P.y);
      _d.copy(P).sub(v.p);
      _vc.crossVectors(v.w, _d).add(v.vel);
      if (wy != null) {
        // פרק 5 (m23): גל־העל של הסערה — אותו גל שמצויר (render.waveAt). ברגוע 0: בדיוק כמו קודם
        const surfY = E.swell ? wy + E.swell(P.x, P.z) + waves(P.x, P.z, E.t) : wy + waves(P.x, P.z, E.t);
        const depth = surfY - P.y;
        if (depth > 0) {
          wet++;
          const Fb = kB * Math.min(depth, b.draft * 1.6) - _vc.y * kB * 0.18;
          _b.set(0, Math.max(0, Fb), 0);
          _F.add(_b); _T.add(_c.crossVectors(_d, _b));
        }
      }
      if (gh > P.y) {
        // קרקע / חוף: נדחפים למעלה, חיכוך חזק. r4: הדחיפה למעלה — עד 0.35 מ' עומק. קודם בלי גבול: סירה מהירה שפגעה בגדה תלולה
        // (רציף הנמל, קיר הטיילת) עפה 20 מ' לאוויר והתהפכה
        const pen = Math.min(gh - P.y, 0.35);
        // רציף (יותר מ-0.9 מ' מעל הנקודה, והסירה במים): קיר, לא רמפה — בלי דחיפה למעלה. קודם סירה צמודה לרציף הנמל עם גז טיפסה עליו עד 5.6 מ'
        const wall = v.onGround && gh - P.y > 0.9;
        _b.set(-_vc.x * s.m * 0.8, wall ? 0 : s.m * G * 2.5 * pen - _vc.y * s.m * 0.5, -_vc.z * s.m * 0.8);
        _F.add(_b); _T.add(_c.crossVectors(_d, _b));
        grounded++;
        // עמוק יותר — גדה תלולה: קיר. הכיוון — במורד הקרקע; עוצרים את המהירות אליו ונדחפים החוצה
        if (gh - P.y > 0.5) {
          let gx = E.ground.height(P.x + 0.6, P.z, P.y) - E.ground.height(P.x - 0.6, P.z, P.y), gz = E.ground.height(P.x, P.z + 0.6, P.y) - E.ground.height(P.x, P.z - 0.6, P.y);
          let gl = Math.hypot(gx, gz);
          if (wall && gl <= 0.6) { gx = P.x - v.p.x; gz = P.z - v.p.z; gl = Math.hypot(gx, gz) || 1; if (gl <= 0.6) gl = 0; } // כבר מעל משטח הרציף: המים בצד של מרכז הסירה
          if (gl > 0.6) {
            const nx = -gx / gl, nz = -gz / gl, vn = v.vel.x * nx + v.vel.z * nz;
            v.p.x += nx * 0.06; v.p.z += nz * 0.06;
            if (vn < 0) { v.vel.x -= nx * vn * 1.15; v.vel.z -= nz * vn * 1.15; if (-vn > 3) E.hit(v, 'terrain', null, -vn, P.x, P.z, null); }
          }
        }
      }
    }
    const vf = v.vel.dot(fwd), vr = v.vel.dot(right), vu = v.vel.dot(up);
    const inW = wet > 0 ? wet / BUOY.length : 0;
    if (inW > 0) {
      // התנגדות המים: קטנה קדימה, גדולה לצדדים (שדרית), ריסון אנכי
      // r5-boats: סירות החנות — בלי שההתנגדות הקווית תגזול מהמהירות של הקטלוג, היגוי לפי הגודל (יאכטה איטית, אופנוע ים חד) ונטייה בפנייה
      const cdF = info.shop ? Math.max((0.2 * s.P * s.eta) / (s.vmax ** 3), ((s.P * s.eta) / s.vmax - s.m * 0.05 * s.vmax) / (s.vmax * s.vmax)) : (s.P * s.eta) / (s.vmax ** 3);
      const tk = info.shop ? Math.max(info.turnK, 0.75) + (info.turnK - Math.max(info.turnK, 0.75)) * clamp(Math.abs(vf) / 7, 0, 1) : 1;
      _F.addScaledVector(fwd, -cdF * vf * Math.abs(vf) * inW - s.m * 0.05 * vf * inW);
      _F.addScaledVector(right, -s.m * (0.9 * vr + 0.25 * vr * Math.abs(vr)) * inW);
      _F.addScaledVector(up, -s.m * 0.8 * vu * inW);
      // מדחף
      let thrust = 0;
      if (!v.destroyed) {
        // רוורס (S מוחזק בעמידה, או controls.reverse של נהג מחשב): הדחף לאחור. קודם הדחף היה תמיד קדימה —
        // והסירה האיצה קדימה כשהשחקן החזיק S. הבלם — נגד כיוון התנועה.
        if (ctl.thr > 0) thrust = (ctl.thr * s.P * s.eta) / Math.max(2.5, Math.abs(vf)) * (ctl.boost && v.nitro > 0.01 && v.dir > 0 ? 1.5 : 1) * (v.dir < 0 ? -0.45 : 1);
        if (ctl.brk > 0) thrust -= ctl.brk * s.m * 2.2 * clamp(vf / 0.5, -1, 1);
      }
      // r5-boats: מפרשית — הדחף לפי הזווית לרוח (E.wind — לאן היא נושבת). מהצד הכי מהר, נגד הרוח רק מנוע העזר; והיא נוטה לצד שאליו הרוח דוחפת
      if (info.sail && E.wind) {
        const hs = Math.hypot(fwd.x, fwd.z) || 1, along = (fwd.x * E.wind.x + fwd.z * E.wind.z) / hs, side = (right.x * E.wind.x + right.z * E.wind.z) / hs;
        const up1 = clamp((along + 0.92) / 0.45, 0, 1), k = 0.12 + 0.88 * up1 * (1 - 0.3 * clamp(along, 0, 1)) * (0.6 + 0.4 * E.wind.k);
        if (thrust > 0) thrust = Math.min(thrust, s.m * 1.5) * Math.max(k, 0.45 * clamp(3 - Math.abs(vf), 0, 1)); // r6-moored: עד 2–3 מ"ש מנוע העזר דוחף גם נגד הרוח — אחרת לא יוצאים מהמעגן
        v._wind = side; _T.addScaledVector(fwd, side * s.I[2] * 0.55 * (0.5 + 0.5 * E.wind.k) * (0.35 + 0.65 * clamp(Math.abs(vf) / 3, 0, 1)) * inW);
      }
      thrust = clamp(thrust, -s.m * 3, s.m * 6);
      // מהירות מרבית זמנית (vehicles.setSpeedCap — 5 קשר במרינה): מעליה אין דחף, והסירה מואטת ברכות
      if (v.cap > 0 && Math.abs(vf) > v.cap) { if (thrust * vf > 0) thrust = 0; _F.addScaledVector(fwd, -s.m * 1.1 * (vf - sgn(vf) * v.cap) * inW); }
      _F.addScaledVector(fwd, thrust * inW);
      // הגה: מומנט סביב ציר ה-up לפי מהירות ודחף
      const steer = clamp(v.controls.steer || 0, -1, 1);
      // b.turn (סירות הדיג, מנוע חיצוני): קצב הסיבוב המלא ברד'/שנ', כבר מ-28% מהמהירות — פנייה הדוקה בשיט איטי (מקור: 074a physics, auth)
      const yaw = b.turn ? 1.4 * b.turn * clamp(Math.abs(vf) / (0.28 * s.vmax), 0, 1) + 0.05 * Math.abs(thrust) / s.m : 0.07 * Math.abs(vf) + 0.0009 * Math.abs(thrust) / s.m * 60
        // r6-moored: סירות החנות — בשיט איטי המנוע מסובב אותן הדוק (יציאה מבין הרציפים), ומ-4 עד 9 מ"ש זה נעלם
        + (info.shop ? 0.75 * Math.max(info.turnK, 0.75) * clamp(Math.abs(vf) / 1.2, 0, 1) * clamp((9 - Math.abs(vf)) / 5, 0, 1) : 0);
      const yawT = -steer * tk * s.I[1] * yaw * sgn(vf || 1) * inW;
      _T.addScaledVector(up, yawT);
      _T.addScaledVector(up, -v.w.dot(up) * s.I[1] * 1.4 * inW);
      // נטייה פנימה בפנייה והרמת חרטום במהירות
      _T.addScaledVector(fwd, steer * s.I[2] * (info.jet ? 0.075 : info.shop ? 0.028 : 0.012) * Math.abs(vf) * inW);
      // בגל־על: מדרון הגל דוחף את הסירה (במורד מאיצים, במעלה מאטים), והים הגבוה בולם אותה (~34 קמ"ש בגל של 2 מ').
      // v._sea — גובה הגל בזמן האחרון; בים רגוע 0, ואז שום דבר כאן לא רץ
      if (E.swell || E.sea) {
        const y0 = E.swell ? Math.abs(E.swell(v.p.x, v.p.z)) : 0;
        v._sea = Math.max(y0, (v._sea || 0) * (1 - h / 8));
        if (v._sea > 0.05 && E.swell) {
          const gx = (E.swell(v.p.x + 2, v.p.z) - E.swell(v.p.x - 2, v.p.z)) / 4, gz = (E.swell(v.p.x, v.p.z + 2) - E.swell(v.p.x, v.p.z - 2)) / 4;
          _F.x -= s.m * G * clamp(gx, -0.3, 0.3) * inW; _F.z -= s.m * G * clamp(gz, -0.3, 0.3) * inW;
        }
        // E.sea (משימה) קובע את הבלימה במדויק; בלעדיו — לפי גובה הגל
        const drag = E.sea || (v._sea > 0.05 ? SEA_DRAG * Math.min(1.2, v._sea) : 0);
        if (drag) _F.addScaledVector(fwd, -s.m * drag * vf * inW);
      } else if (v._sea) v._sea = 0;
      const plane = clamp(Math.abs(vf) / s.vmax, 0, 1);
      _T.addScaledVector(right, s.I[0] * 0.25 * plane * (1 - plane * 0.6) * inW);
      v.load = ctl.thr;
    }
    // עלתה על החוף: רוורס מושך אותה בחזרה אל המים (קודם — המדחף באוויר, והסירה נשארה שם לתמיד)
    if (grounded && ctl.thr > 0 && v.dir < 0 && !v.destroyed) _F.addScaledVector(fwd, -s.m * ctl.thr * Math.min(7, 1.2 * grounded + 1.5) * clamp(1 - Math.max(0, -vf) / 2.5, 0, 1));
    if (v.hold) holdBoat(v, up, fwd);
    // ריסון סיבוב
    _a.copy(v.w).addScaledVector(up, -v.w.dot(up));
    _T.addScaledVector(_a, -s.I[0] * 2.4);
    v.vel.addScaledVector(_F, h / s.m);
    _qi.copy(v.q).invert();
    _a.copy(_T).applyQuaternion(_qi);
    _a.set(_a.x * s.invI[0], _a.y * s.invI[1], _a.z * s.invI[2]).applyQuaternion(v.q);
    v.w.addScaledVector(_a, h);
    v.p.addScaledVector(v.vel, h);
    integrateQ(v.q, v.w, h);
  }
  if (ctl.boost && v.nitro > 0.01) v.nitro = Math.max(0, v.nitro - dt * 0.2); else v.nitro = Math.min(s.nitroCap, v.nitro + dt * 0.03);
  const toRpm = clamp(0.25 + 0.75 * (Math.abs(v.speed || 0) / s.vmax) * 0.7 + ctl.thr * 0.3, 0, 1.05);
  v.rpm += (900 + toRpm * 4800 - v.rpm) * Math.min(1, dt * 6);
  v.gear = v.speed < -0.3 ? -1 : 1;
  v.onGround = wet > 0;
  v.slip = 0;
  postStep(v, dt, E);
}

// ---------- מצב פשוט (קינמטי): רכבים רחוקים ותנועה ----------
export function stepSimple(v, dt, E) {
  const s = v.ph;
  const ctl = controlsFor(v, dt);
  if (s.boat) { v.gnd = E.ground.info(v.p.x, v.p.z, null, v._gi || (v._gi = {})); stepBoat(v, dt, E, ctl); return; }
  // r6-cpu: עומד במקום עם בלם (רכב של התנועה ברמזור / בפקק): הצעד המלא לא משנה כלום חוץ מהסל"ד — המהירות נשארת 0,
  // הכיוון לא זז (yawRate = 0), והגובה והנטייה נדגמים מאותה קרקע באותה נקודה. מדלגים על שאילתות הקרקע, בתנאי שהצעד
  // הקודם היה מלא באותה נקודה בדיוק (לא הוזז מבחוץ — התנגשות / teleport) והמנוע בהילוך ראשון בלי החלפה
  if (v.speed === 0 && ctl.thr <= 0 && (ctl.hb || ctl.brk > 0.05) && v.dir > 0 && v.gear === 1 && !(v.shift > 0) && !v.inWater
    && v._restX === v.p.x && v._restZ === v.p.z && v._restY === v.p.y) {
    v.rpm += (Math.max(s.idle, v.rpmT) - v.rpm) * Math.min(1, dt * 10);
    v.load = 0;
    v._gn = (v._gn || 0) + 1;
    v._rest = true; // גם בלי התנגשות סטטית בצעד הזה: לא זז — לא נכנס לקיר (נדחף — יוצא מהמסלול הזה)
    return;
  }
  v._rest = false;
  const fwdV = v.speed;
  gearbox(v, dt);
  const R = _K.R;
  const rpm = clamp(v.rpmT, s.idle, s.redline);
  v.rpm += (rpm - v.rpm) * Math.min(1, dt * 10);
  let a = 0;
  const spd = Math.abs(fwdV);
  if (ctl.thr > 0 && !v.destroyed) {
    _K.tx = rpm / s.redline;
    torqueInto(s.tk);
    const T = s.Tpeak * _K.tq * ctl.thr;
    a += Math.min((T * R * s.eta) / s.r / s.m, s.mu * G * 0.75) * (v.dir > 0 ? 1 : -1);
    if (ctl.boost && v.nitro > 0.01) a += s.nitroP / Math.max(8, spd) / s.m;
  }
  if (ctl.brk > 0) a -= sgn(fwdV) * Math.min(s.brake * ctl.brk * 0.9 / s.m, spd / dt);
  if (ctl.hb) a -= sgn(fwdV) * Math.min(6, spd / dt);
  const drag = (0.5 * RHO * s.CdA * fwdV * Math.abs(fwdV)) / s.m + s.Crr * G * sgn(fwdV);
  a -= Math.abs(drag) > spd / dt ? fwdV / dt : drag;
  if (ctl.thr <= 0 && ctl.brk <= 0 && v.driver === 'none') a -= sgn(fwdV) * Math.min(5, spd / dt);
  // כבידה לאורך השיפוע (מהנטייה של הצעד הקודם): בעלייה מאט, בירידה מאיץ. עומדים עם בלם / בלם יד / בלי נהג — לא זזים
  const gs = G * Math.sin(v._pitch || 0);
  if (gs && !((ctl.hb || ctl.brk > 0.05 || v.driver === 'none') && spd < 0.5)) a -= gs;
  let nv = fwdV + a * dt;
  if (v.dir > 0 && nv < 0 && ctl.thr <= 0) nv = 0;
  v.speed = nv;
  v.load = ctl.thr;
  const yawRate = (nv / v.info.wb) * Math.tan(v.steer) * (ctl.hb ? 1.4 : 1);
  const hd = v.heading + yawRate * dt;
  v.heading = Math.atan2(Math.sin(hd), Math.cos(hd));
  const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
  const back = s.comZ;
  // מרכז המסה זז; הגובה — מהקרקע במרכז, והנטייה מהקרקע מלפנים ומאחור
  const cx = v.p.x + fx * nv * dt, cz = v.p.z + fz * nv * dt;
  const ox = cx + fx * back, oz = cz + fz * back; // ראשית הרכב
  const half = v.info.wb * 0.5;
  // מידע הקרקע (נורמל, משטח, גשר, מים) — במצב הפשוט מתעדכן רק כל כמה צעדים או אחרי תזוזה של 3 מ'
  let g0 = v.gnd;
  v._gn = (v._gn || 0) + 1;
  if (!g0 || v._gn > 8 || (ox - v._gx) ** 2 + (oz - v._gz) ** 2 > 9) {
    g0 = E.ground.info(ox, oz, v.p.y - s.comY, v._gi || (v._gi = {}));
    v.gnd = g0; v._gn = 0; v._gx = ox; v._gz = oz;
  } else E.ground.setCurrent(g0);
  let hf = E.ground.height(ox + fx * half, oz + fz * half), hr = E.ground.height(ox - fx * half, oz - fz * half);
  if (g0.bridge != null && v.p.y > g0.bridge - 1.2) {
    // על גשר: הסיפון מלפנים ומאחור (2 דגימות) — הרכב נוטה עם השיפוע של הגשר (קודם: גובה אחד — "מטפס" אופקי)
    const df = E.ground.deck ? E.ground.deck(ox + fx * half, oz + fz * half) : g0.bridge;
    const dr = E.ground.deck ? E.ground.deck(ox - fx * half, oz - fz * half) : g0.bridge;
    if (df == null && dr == null) { hf = Math.max(hf, g0.bridge); hr = Math.max(hr, g0.bridge); }
    else { if (df != null) hf = Math.max(hf, df); if (dr != null) hr = Math.max(hr, dr); }
  }
  const pitch = Math.atan2(hf - hr, half * 2);
  v._pitch = pitch;
  // q = סיבוב סביב Y ב-‎-heading ואז סביב X ב-pitch (setFromAxisAngle ×2 ו-multiply, באותו סדר פעולות)
  {
    const ha = -v.heading / 2, hs = Math.sin(ha), ax = 0 * hs, ay = 1 * hs, az = 0 * hs, aw = Math.cos(ha);
    const hb = pitch / 2, bs = Math.sin(hb), bx = 1 * bs, by = 0 * bs, bz = 0 * bs, bw = Math.cos(hb);
    const Q = v.q;
    Q._x = ax * bw + aw * bx + ay * bz - az * by;
    Q._y = ay * bw + aw * by + az * bx - ax * bz;
    Q._z = az * bw + aw * bz + ax * by - ay * bx;
    Q._w = aw * bw - ax * bx - ay * by - az * bz;
  }
  const gy = (hf + hr) / 2;
  v.p.x = cx; v.p.y = gy + s.comY; v.p.z = cz;
  v.vel.x = fx * nv; v.vel.y = 0; v.vel.z = fz * nv;
  v.w.x = 0; v.w.y = -yawRate; v.w.z = 0;
  v.slip = 0; v.beta = 0; v.onGround = true; v.air = false;
  for (let _wi = 0, _WH = v.wheels; _wi < _WH.length; _wi++) { // r6-cpu: בלי איטרטור (Maglev מקצה אותו)
    const w = _WH[_wi];
    w.contact = true; w.c = s.comp0; w.sLen = s.susp - s.comp0; w.slip = 0; w.slipL = 0; w.skid = 0;
    w.spinV = nv / s.r; w.spin = (w.spin + w.spinV * dt) % (Math.PI * 2);
  }
  const wy = E.ground.water(v.p.x, v.p.z);
  const depth = wy == null ? -1 : wy - gy;
  if (depth > 0.3 && !v.inWater) { v.inWater = true; E.emit('vehicle:in-water', { vid: v.id }); } else if (depth <= 0.3) v.inWater = false;
  // נקודת המנוחה (לדילוג בצעד הבא) — רק כשהצעד הזה לא הזיז את הרכב
  if (nv === 0) { v._restX = v.p.x; v._restZ = v.p.z; v._restY = v.p.y; } else v._restX = NaN;
}
