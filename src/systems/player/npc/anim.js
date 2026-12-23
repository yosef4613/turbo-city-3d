// האנימציה של דמויות הסיפור (פנים אל פנים): עמידה · דיבור · הליכה · ישיבה ליד שולחן.
// בנוי על animator.js של יוסף (אותה תנוחה שטוחה, אותו פותר) — מוסיף אישיות: יציבה (גיל), אנרגיה, וסגנון תנועות ידיים.
// הכול דטרמיניסטי: זמן פנימי שמתקדם ב-update(dt), ומחולל אקראי מזרע (בלי Math.random) — אותו זרע + אותם צעדים → אותה תנוחה.
// מרחב הדמות (של יוסף): Y למעלה, מבט אל ‎-Z, ימין = ‎+X, כפות הרגליים ב-y=0. השורש (מיקום וכיוון בעולם) — באחריות הקורא.
// סגנון: "ריאליזם מסוגנן" — רגוע, מכובד, מקצועי. בלי נפנופים מצוירים.
import { POSE_KEYS, newPose, idlePose, gaitPose, GAIT, createSolver } from '../animator.js';
import { DIM } from '../character.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t, 0, 1));
const ANK = DIM.ankleY;

// מחולל אקראי קטן (mulberry32) — דטרמיניסטי מהזרע
function rng32(seed) {
  let a = (seed * 2654435761) >>> 0 || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// הסגנונות. amp — גודל התנועה · rate — קצב ההדגשות (הרץ) · dur — אורך משפט־תנועה [מינ', מקס'] (שניות)
// both — סיכוי לשתי ידיים · pause — סיכוי להפוגה (ידיים למטה) · one — יד אחת בלבד ('R') · stiff — מהירות היד אל המטרה
// crisp — חדות ההדגשה (חזקה) · sweep — תנועה רחבה לאורך משפט · y/z — הזזת גובה/עומק התנועות · chest — חזה (שלילי = זקוף)
// nod — עוצמת הנהוני הראש · pocket — יד שנייה "בכיס" · bob — קפיציות קלה בברכיים · lean — הטיה קדימה בדיבור
const STYLES = {
  calm: { amp: 0.5, rate: 1.2, dur: [1.8, 3.2], both: 0.15, pause: 0.2, one: null, stiff: 6, crisp: 2, sweep: 0.4, y: 0, z: 0, chest: 0, nod: 0.7, pocket: false, bob: 0, lean: 0 },
  storyteller: { amp: 0.72, rate: 0.95, dur: [2.6, 4.4], both: 0.25, pause: 0.2, one: null, stiff: 4.5, crisp: 1.5, sweep: 0.6, y: 0.02, z: 0.03, chest: 0, nod: 0.8, pocket: false, bob: 0, lean: 0.02 },
  lively: { amp: 0.7, rate: 1.9, dur: [1.3, 2.4], both: 0.22, pause: 0.1, one: null, stiff: 8, crisp: 2.2, sweep: 0.45, y: 0.03, z: 0, chest: 0, nod: 1.0, pocket: false, bob: 0, lean: 0.02 },
  bouncy: { amp: 0.72, rate: 2.1, dur: [1.2, 2.2], both: 0.3, pause: 0.1, one: null, stiff: 8.5, crisp: 1.8, sweep: 0.4, y: 0.04, z: 0, chest: -0.01, nod: 1.1, pocket: false, bob: 1, lean: 0 },
  eager: { amp: 0.68, rate: 1.8, dur: [1.3, 2.4], both: 0.38, pause: 0.08, one: null, stiff: 8, crisp: 2, sweep: 0.35, y: 0.02, z: -0.03, chest: 0.01, nod: 1.0, pocket: false, bob: 0.4, lean: 0.05 },
  precise: { amp: 0.32, rate: 1.5, dur: [1.6, 2.8], both: 0.0, pause: 0.25, one: 'R', stiff: 9, crisp: 3, sweep: 0.15, y: 0.07, z: 0.02, chest: 0, nod: 0.5, pocket: false, bob: 0, lean: 0.01 },
  smooth: { amp: 0.52, rate: 1.0, dur: [2.2, 3.8], both: 0.0, pause: 0.2, one: 'R', stiff: 4.5, crisp: 1.4, sweep: 0.6, y: -0.02, z: 0, chest: -0.01, nod: 0.6, pocket: true, bob: 0, lean: -0.01 },
  firm: { amp: 0.5, rate: 1.6, dur: [1.4, 2.6], both: 0.32, pause: 0.18, one: null, stiff: 11, crisp: 4, sweep: 0.2, y: -0.06, z: 0, chest: 0, nod: 1.2, pocket: false, bob: 0, lean: 0.02 },
  grand: { amp: 0.9, rate: 1.0, dur: [2.4, 4.0], both: 0.5, pause: 0.12, one: null, stiff: 5, crisp: 1.6, sweep: 0.7, y: 0.05, z: 0.01, chest: -0.05, nod: 0.8, pocket: false, bob: 0, lean: 0 },
};

// מסגרות התנועה: [x בסיס (מהמרכז), y, z] — בעמידה (מותן־חזה) ובישיבה (מעל השולחן)
const FRAME_STAND = [0.28, 1.07, -0.3];
const FRAME_SIT = [0.2, 0.9, -0.4];
// ישיבה: כיסא (מושב 0.46), שולחן (משטח 0.76, שפה ב-z=-0.32)
export const NPC_SIT = { seatH: 0.46, deskY: 0.76, deskEdgeZ: -0.32, handZ: -0.45, footZ: -0.45 };

const STATES = ['stand', 'walk', 'sit'], SIDES = ['L', 'R'];
// ריצה קלה מעל 2.2 מ'/שנ' (החבר שמדביק את יוסף)
const runOf = (v) => smooth(2.2, 3.6, v);
const IK_KEYS = ['ikLx', 'ikLy', 'ikLz', 'ikRx', 'ikRy', 'ikRz'];
const BODY_KEYS = POSE_KEYS.filter((k) => !IK_KEYS.includes(k) && k !== 'ikLw' && k !== 'ikRw');

// ברכב (r3-companion-riders): נשענים לאחור על המשענת, הידיים על הירכיים, המבט אל הדרך
export const NPC_CAR = { lapY: 0.6, lapZ: -0.24, lapX: 0.13 };
// ---------- הישיבה (כיסא, זקוף; אמות הידיים על השולחן) ----------
function chairPose(p, t, rest, car) {
  const br = Math.sin(t * 1.5);
  p.hx = 0; p.hy = 0.495; p.hz = 0.035; p.hp = -0.06; p.hyaw = 0; p.hr = 0;
  p.sp = 0.12 + 0.006 * br; p.sy = 0; p.sr = 0; p.cp = 0.15 + 0.01 * br; p.cy = 0; p.cr = 0;
  p.np = 0.03; p.ny = 0; p.nr = 0; p.hdp = -0.2; p.hdy = 0.04 * Math.sin(t * 0.17); p.hdr = 0;
  p.lx = -0.125; p.ly = ANK; p.lz = NPC_SIT.footZ + 0.01; p.lp = 0; p.lyaw = 0.1;
  p.rx = 0.125; p.ry = ANK; p.rz = NPC_SIT.footZ; p.rp = 0; p.ryaw = -0.1;
  p.kneeL = 0.08; p.kneeR = -0.08;
  // FK קרוב לפתרון ה-IK (שהמיזוג מעמידה לא יעבור דרך תנוחה מוזרה)
  p.aLsp = p.aRsp = 0.55; p.aLab = p.aRab = 0.18; p.aLtw = p.aRtw = 0.25; p.aLel = p.aRel = 1.0; p.aLft = p.aRft = 0.6;
  p.aLhp = p.aRhp = rest.hp; p.aLhr = p.aRhr = rest.hr;
  p.ikLw = 1; p.ikLx = -0.19; p.ikLy = NPC_SIT.deskY + 0.03; p.ikLz = NPC_SIT.handZ;
  p.ikRw = 1; p.ikRx = 0.19; p.ikRy = NPC_SIT.deskY + 0.03; p.ikRz = NPC_SIT.handZ + 0.01;
  p.elbL = -0.1; p.elbR = 0.1;
  if (car) {
    // גב אל המשענת, ראש ישר; כפות הידיים על הירכיים
    p.hz = 0.06; p.hp = -0.12; p.sp = -0.03 + 0.005 * br; p.cp = 0.02 + 0.008 * br; p.np = 0.02; p.hdp = 0.02;
    p.ikLx = -NPC_CAR.lapX; p.ikLy = NPC_CAR.lapY; p.ikLz = NPC_CAR.lapZ;
    p.ikRx = NPC_CAR.lapX; p.ikRy = NPC_CAR.lapY; p.ikRz = NPC_CAR.lapZ + 0.01;
    p.elbL = -0.25; p.elbR = 0.25;
    p.aLhp = p.aRhp = 0.45; p.aLhr = p.aRhr = 0.15;
  }
  return p;
}

export function createNpcAnim(char, { seed = 1, posture = 0, energy = 0.5, gesture = 'calm' } = {}) {
  const S = STYLES[gesture] || STYLES.calm;
  const styleName = STYLES[gesture] ? gesture : 'calm';
  posture = clamp(posture, 0, 1); energy = clamp(energy, 0, 1);
  const solver = createSolver(char);
  const rnd = rng32((seed | 0) * 7919 + 17);
  const rand = (a, b) => a + (b - a) * rnd();
  const ofs = rand(0, 300); // היסט זמן אישי לעמידה

  const pose = newPose();
  const pStand = newPose(), pWalk = newPose(), pSit = newPose();
  const REST_HAND = { hp: 0.15, hr: 0.55 }; // כף היד על השולחן — מעט מסובבת, כף כלפי מטה

  // מצב
  let st = 'stand';
  const W = { stand: 1, walk: 0, sit: 0 }; // משקלי המצבים (ליניאריים, מוחלקים בשימוש)
  let blendDur = 0.35;
  let t = 0;
  let talkOn = false, tk = 0; // דיבור: מטרה, ומשקל מוחלק
  let waveOn = false, wv = 0; // נפנוף ביד ימין (נוסע שמחכה למונית — jobs/taxi.js): מטרה, ומשקל מוחלק
  let pointOn = false, pw = 0, pointSide = 1; // הצבעה קדימה (החבר ברכב מראה משהו בדרך): מטרה, משקל, יד (1 = ימין)
  let car = false; // ישיבה ברכב במקום ליד שולחן
  // מחוות קצרות (jobs/taxi.js): 'brace' — נאחז בשתי ידיים · 'watch' — מסתכל בשעון שביד שמאל · 'thanks' — יד על הלב והנהון
  let gKind = null, gUntil = 0, gw = 0, gShow = null;
  // מבט
  let lookYT = 0, lookPT = 0, lookY = 0, lookP = 0, lookYv = 0, lookPv = 0;
  // הליכה
  let walkSpeedT = 1.2, walkSpeed = 1.2, phase = rand(0, 1);
  // העברת משקל ומבטים קטנים
  let shift = 0, shiftT = 0, shiftNext = rand(2, 6);
  let glance = 0, glanceT = 0, glanceNext = rand(3, 8), glanceEnd = 0;
  // מצמוץ
  let blinkNext = rand(1.0, 4.0), blinkEnd = -1;
  // מחולל תנועות הידיים: "משפט" = יד(יים) · משך · בסיס · תנועה רחבה
  const ph = { hand: 0, dur: 1, tt: 0, bx: 0, by: 0, bz: 0, sx: 0, sy: 0, sz: 0, roll: 0, both: false };
  let lastHand = rnd() < 0.5 ? -1 : 1;
  const act = { L: 0, R: 0 }; // השתתפות היד (מוחלקת)
  let beatPh = rand(0, 1);
  // קפיצי היד (מיקום + מהירות) לכל יד
  const spr = { L: [-0.21, 0.92, -0.06, 0, 0, 0], R: [0.21, 0.92, -0.06, 0, 0, 0] };
  const mo = [rand(0, TAU), rand(0, TAU), rand(0, TAU), rand(0, TAU)];
  let mouth = 0, blink = 0, roll = 0.5;

  function nextPhrase() {
    ph.tt = 0;
    const pauseP = S.pause * (1 - 0.4 * energy);
    if (rnd() < pauseP) {
      ph.hand = 0; ph.both = false; ph.dur = rand(0.7, 1.5);
      return;
    }
    ph.both = rnd() < S.both;
    if (S.one) ph.hand = S.one === 'R' ? 1 : -1;
    else if (ph.both) ph.hand = 2;
    else { lastHand = rnd() < 0.72 ? -lastHand : lastHand; ph.hand = lastHand; }
    const fast = 1 - 0.25 * energy;
    ph.dur = rand(S.dur[0], S.dur[1]) * fast;
    const a = S.amp;
    ph.bx = rand(-0.02, 0.07) * a;
    ph.by = rand(-0.05, 0.08) * (0.5 + 0.5 * a);
    ph.bz = rand(-0.07, 0.01) * a;
    // תנועה רחבה לאורך המשפט: בעיקר החוצה (פתיחת היד "להסביר"), מעט למעלה
    const sw = S.sweep * a;
    ph.sx = rand(0.04, 0.16) * sw * (rnd() < 0.8 ? 1 : -0.4);
    ph.sy = rand(-0.02, 0.06) * sw;
    ph.sz = rand(-0.06, 0.02) * sw;
    ph.roll = rand(0.0, 1.0); // 0 = כף פנימה, 1 = כף פתוחה למעלה
  }
  nextPhrase();

  function springStep(s, x, y, z, dt, w) {
    const w2 = w * w, d = 2 * w;
    s[3] += (w2 * (x - s[0]) - d * s[3]) * dt; s[0] += s[3] * dt;
    s[4] += (w2 * (y - s[1]) - d * s[4]) * dt; s[1] += s[4] * dt;
    s[5] += (w2 * (z - s[2]) - d * s[5]) * dt; s[2] += s[5] * dt;
  }

  // מטרת היד של התנועה (לפני הקפיץ), אל tmp
  const tmp = [0, 0, 0];
  function gestureTarget(side, wSit) {
    const sx = side === 'L' ? -1 : 1;
    const fx = lerp(FRAME_STAND[0], FRAME_SIT[0], wSit), fy = lerp(FRAME_STAND[1] + S.y, FRAME_SIT[1] + S.y * 0.3, wSit);
    const fz = lerp(FRAME_STAND[2] + S.z, FRAME_SIT[2], wSit) - 0.07 * posture * (1 - wSit);
    const prog = ease(smooth(0.05, 0.85, ph.tt / ph.dur));
    // הדגשה: מכה קצרה כלפי מטה־קדימה, בקצב הדיבור
    const s = Math.sin(TAU * beatPh);
    const beat = Math.pow(s > 0 ? s : 0, S.crisp);
    const ba = (0.028 + 0.02 * energy) * (0.5 + 0.5 * S.amp) * (1 - 0.4 * wSit);
    // היד השנייה בשתי ידיים — מעט אחרי ומעט מראה פחות רחבה
    const k = ph.hand === 2 && side === 'L' ? 0.85 : 1;
    const amp = 1 - 0.45 * wSit;
    let x = fx + (ph.bx + ph.sx * prog * k) * amp;
    let y = fy + (ph.by + ph.sy * prog) * amp - ba * beat;
    let z = fz + (ph.bz + ph.sz * prog) * amp - 0.4 * ba * beat;
    // אף פעם לא בתוך הגוף: מול החזה — רחוק מספיק קדימה ולצד
    x = Math.max(x, 0.2);
    const chestH = smooth(0.82, 0.95, y) * (1 - smooth(1.45, 1.55, y));
    const inner = 1 - smooth(0.2, 0.3, x);
    z = Math.min(z, lerp(0.2, -0.24, chestH * inner));
    if (wSit > 0.01) {
      // מעל השולחן — לא דרכו (ברכב אין שולחן: מעל הירכיים)
      if (car) y = Math.max(y, lerp(-1, NPC_CAR.lapY + 0.1, wSit));
      else if (z < NPC_SIT.deskEdgeZ + 0.04) y = Math.max(y, lerp(-1, NPC_SIT.deskY + 0.08, wSit));
    }
    tmp[0] = sx * x; tmp[1] = y; tmp[2] = z;
    return tmp;
  }

  function set(s) {
    if (s !== 'stand' && s !== 'walk' && s !== 'sit') return false;
    if (s === st) return true;
    blendDur = s === 'sit' || st === 'sit' ? 0.6 : 0.35;
    st = s;
    return true;
  }

  function update(dt) {
    if (!(dt > 0)) return;
    t += dt;
    // משקלי המצבים
    const r = dt / blendDur;
    for (const k of STATES) {
      const target = k === st ? 1 : 0;
      W[k] = W[k] < target ? Math.min(target, W[k] + r) : Math.max(target, W[k] - r);
    }
    // דיבור
    tk = talkOn ? Math.min(1, tk + dt / 0.45) : Math.max(0, tk - dt / 0.6);
    wv = waveOn && st === 'stand' ? Math.min(1, wv + dt / 0.4) : Math.max(0, wv - dt / 0.5);
    pw = pointOn && st !== 'walk' ? Math.min(1, pw + dt / 0.35) : Math.max(0, pw - dt / 0.5);
    const gOn = gKind && t < gUntil;
    if (gOn) gShow = gKind;
    gw = gOn ? Math.min(1, gw + dt / 0.25) : Math.max(0, gw - dt / 0.4);
    if (!gOn && gw <= 0) gShow = null;
    // מבט (מרוסן, קריטי)
    const lw = 7;
    lookYv += (lw * lw * (lookYT + glance - lookY) - 2 * lw * lookYv) * dt; lookY += lookYv * dt;
    lookPv += (lw * lw * (lookPT - lookP) - 2 * lw * lookPv) * dt; lookP += lookPv * dt;
    // הליכה
    walkSpeed += (walkSpeedT - walkSpeed) * Math.min(1, dt * 3);
    if (W.walk > 0 || st === 'walk') phase = (phase + (walkSpeed / GAIT.cycle(walkSpeed, runOf(walkSpeed))) * dt) % 1;
    // העברת משקל
    if (t >= shiftNext) {
      shiftT = rnd() < 0.5 ? rand(-1, -0.4) : rand(0.4, 1);
      if (rnd() < 0.25) shiftT = 0;
      shiftNext = t + rand(4, 10) * (1.3 - 0.6 * energy);
    }
    shift += (shiftT - shift) * Math.min(1, dt * (0.9 + 0.8 * energy));
    // מבטים קטנים (בדיבור — קטנים יותר)
    if (t >= glanceNext) {
      glanceT = (rnd() < 0.5 ? -1 : 1) * rand(0.12, 0.3) * (talkOn ? 0.4 : 1);
      glanceEnd = t + rand(0.9, 2.2);
      glanceNext = glanceEnd + rand(3, 8) * (1.2 - 0.5 * energy);
    }
    const gTarget = t < glanceEnd ? glanceT : 0;
    glance += (gTarget - glance) * Math.min(1, dt * 3.5);
    // מצמוץ
    if (t >= blinkNext) { blinkEnd = t + 0.12; blinkNext = t + rand(2.5, 5.0); }
    blink = t < blinkEnd ? 1 : 0;
    // תנועות הידיים
    const wSit = ease(W.sit);
    const rate = S.rate * (0.8 + 0.4 * energy);
    beatPh = (beatPh + rate * dt * (1 + 0.12 * Math.sin(t * 0.7 + mo[0]))) % 1;
    ph.tt += dt;
    if (ph.tt >= ph.dur) nextPhrase();
    roll += (ph.roll - roll) * Math.min(1, dt * 2.5);
    const inSit = wSit > 0.5;
    for (const side of SIDES) {
      const sx = side === 'L' ? -1 : 1;
      let on = ph.hand === 2 || ph.hand === sx ? 1 : 0;
      // בישיבה — יד אחת בכל פעם (ימין עדיפה)
      if (inSit && ph.hand === 2) on = side === 'R' ? 1 : 0;
      if (S.pocket && side === 'L') on = 0;
      const ar = on ? 2.6 + 1.5 * energy : 2.0;
      act[side] += (on - act[side]) * Math.min(1, dt * ar);
      const g = gestureTarget(side, wSit);
      // יד לא פעילה: חוזרת למקום נח (תלויה, או מונחת על השולחן) — שהמעבר יהיה רציף
      const a = act[side];
      const rx = lerp(sx * 0.23, sx * (car ? NPC_CAR.lapX : 0.19), wSit), ry = lerp(0.93, car ? NPC_CAR.lapY : NPC_SIT.deskY + 0.03, wSit), rz = lerp(-0.07, car ? NPC_CAR.lapZ : NPC_SIT.handZ, wSit);
      springStep(spr[side], lerp(rx, g[0], a), lerp(ry, g[1], a), lerp(rz, g[2], a), dt, S.stiff * (0.8 + 0.4 * energy));
    }
    // פה: הברות (סכום סינוסים) בתוך מעטפת של מילים והפסקות
    const syl = Math.abs(Math.sin(t * 10.5 + mo[1]) * (0.55 + 0.45 * Math.sin(t * 3.7 + mo[2])) + 0.25 * Math.sin(t * 17.3 + mo[3]));
    const env = smooth(-0.35, 0.25, Math.sin(t * 0.83 + mo[0]) + 0.6 * Math.sin(t * 2.1 + mo[2]));
    mouth = clamp(syl * env * 1.15, 0, 1) * smooth(0.3, 0.9, tk);
  }

  // ---------- בניית התנועה ----------
  function standPose(p) {
    idlePose(p, t * (0.8 + 0.4 * energy) + ofs);
    // תנודה ונשימה לפי אנרגיה
    const br = Math.sin(t * (1.4 + 0.3 * energy) + mo[1]);
    p.cp -= 0.008 * energy * br; p.hy += 0.0015 * energy * br;
    p.hdy *= 0.35; // המבט עצמו — מ-setLook ומהמבטים הקטנים
    // העברת משקל: האגן אל הרגל הנושאת, הצד השני יורד והברך שלו מתכופפת
    p.hx += 0.026 * shift; p.hr += 0.035 * shift; p.sr -= 0.022 * shift; p.cr -= 0.016 * shift;
    p.hy -= 0.008 * Math.abs(shift); p.hyaw += 0.03 * shift;
    // קפיציות קלה בדיבור (bouncy/eager)
    if (S.bob > 0 && tk > 0) {
      const b = Math.sin(TAU * beatPh);
      p.hy -= 0.006 * S.bob * tk * (0.5 + 0.5 * b);
    }
    return p;
  }

  function applyPosture(p, k) {
    // יציבה (גיל): גב עגול מעט, צוואר קדימה, ראש מפצה כלפי מעלה, ברכיים מעט כפופות
    if (k <= 0) return;
    p.sp += 0.06 * k; p.cp += 0.13 * k; p.np += 0.14 * k; p.hdp -= 0.22 * k;
    p.aLsp += 0.06 * k; p.aRsp += 0.06 * k; p.aLel += 0.08 * k; p.aRel += 0.08 * k;
  }

  function apply() {
    // משקלים מוחלקים
    let ws = ease(W.stand), ww = ease(W.walk), wt = ease(W.sit);
    const sum = ws + ww + wt || 1;
    ws /= sum; ww /= sum; wt /= sum;
    if (ws > 0) { standPose(pStand); applyPosture(pStand, posture); pStand.hy -= 0.025 * posture; }
    if (ww > 0) { gaitPose(pWalk, phase, walkSpeed, runOf(walkSpeed), 0, t); applyPosture(pWalk, posture * 0.8); pWalk.hy -= 0.015 * posture; }
    if (wt > 0) { chairPose(pSit, t + ofs, REST_HAND, car); applyPosture(pSit, posture * 0.6); }
    // מיזוג: גוף — סכום משוקלל; מטרות IK — משוקללות גם במשקל ה-IK של כל תנוחה (בלי "זבל" של תנוחה בלי IK)
    for (let i = 0; i < BODY_KEYS.length; i++) {
      const k = BODY_KEYS[i];
      pose[k] = (ws > 0 ? pStand[k] * ws : 0) + (ww > 0 ? pWalk[k] * ww : 0) + (wt > 0 ? pSit[k] * wt : 0);
    }
    for (const sd of SIDES) {
      const kw = sd === 'L' ? 'ikLw' : 'ikRw';
      const a = ws > 0 ? pStand[kw] * ws : 0, b = ww > 0 ? pWalk[kw] * ww : 0, c = wt > 0 ? pSit[kw] * wt : 0;
      const s = a + b + c;
      pose[kw] = s;
      for (let j = 0; j < 3; j++) {
        const k = IK_KEYS[(sd === 'L' ? 0 : 3) + j];
        pose[k] = s > 1e-5 ? ((a ? pStand[k] * a : 0) + (b ? pWalk[k] * b : 0) + (c ? pSit[k] * c : 0)) / s : 0;
      }
    }
    // הדיבור: הידיים (IK מהקפיצים), ראש וגוף
    const g = tk * (1 - ww);
    if (g > 0.001) {
      for (const sd of SIDES) {
        const sx = sd === 'L' ? -1 : 1;
        const kw = sd === 'L' ? 'ikLw' : 'ikRw';
        const s = spr[sd];
        // משקל הקפיץ: בעמידה — לפי ההשתתפות; בישיבה — היד ממילא ב-IK
        const ga = g * clamp(act[sd] * 1.4, 0, 1) * (1 - wt) + g * wt;
        const w0 = pose[kw] * (1 - ga);
        const wn = w0 + ga;
        const ix = (sd === 'L' ? 'ikLx' : 'ikRx'), iy = (sd === 'L' ? 'ikLy' : 'ikRy'), iz = (sd === 'L' ? 'ikLz' : 'ikRz');
        if (wn > 1e-5) {
          pose[ix] = (pose[ix] * w0 + s[0] * ga) / wn;
          pose[iy] = (pose[iy] * w0 + s[1] * ga) / wn;
          pose[iz] = (pose[iz] * w0 + s[2] * ga) / wn;
        }
        pose[kw] = wn;
        // מרפק: מעט החוצה; כף היד נפתחת (כף כלפי מעלה־פנימה) לפי המשפט
        const ek = sd === 'L' ? 'elbL' : 'elbR';
        pose[ek] = lerp(pose[ek], sx * 0.12, ga * (1 - wt));
        const hp = sd === 'L' ? 'aLhp' : 'aRhp', hr = sd === 'L' ? 'aLhr' : 'aRhr';
        const a = act[sd] * g;
        pose[hp] = lerp(pose[hp], 0.12 - 0.22 * roll, a);
        pose[hr] = lerp(pose[hr], 0.05 + 0.15 * roll, a);
      }
      // "כיס": יד שמאל נמוכה ליד המותן (smooth)
      if (S.pocket) {
        const pw = g * (1 - wt);
        const w0 = pose.ikLw * (1 - pw), wn = w0 + pw;
        if (wn > 1e-5) {
          pose.ikLx = (pose.ikLx * w0 + (-0.215) * pw) / wn;
          pose.ikLy = (pose.ikLy * w0 + (0.9 + pose.hy - 0.935) * pw) / wn;
          pose.ikLz = (pose.ikLz * w0 + (-0.035) * pw) / wn;
        }
        pose.ikLw = wn; pose.elbL = lerp(pose.elbL, -0.5, pw);
        pose.aLhp = lerp(pose.aLhp, 0.25, pw); pose.aLhr = lerp(pose.aLhr, 0.1, pw);
      }
      // ראש: הנהונים קטנים על ההדגשות, הטיה איטית; גוף — מעט אל היד המדברת
      const s = Math.sin(TAU * (beatPh - 0.08));
      const nod = Math.pow(s > 0 ? s : 0, 1.5) * 0.03 * S.nod * (0.7 + 0.5 * energy);
      pose.hdp += g * nod; pose.np += g * nod * 0.3;
      pose.hdr += g * 0.035 * Math.sin(t * 0.55 + mo[2]);
      pose.cy += g * 0.05 * (act.R - act.L) * (1 - wt * 0.5);
      pose.cp += g * (S.chest + S.lean) * (1 - wt);
      pose.hdp -= g * S.chest * 0.6 * (1 - wt);
      // בישיבה: נטייה אל המיקרופון שמול הפנים
      pose.cp += tk * wt * 0.08; pose.np += tk * wt * 0.05; pose.hdp -= tk * wt * 0.1;
    }
    // נפנוף: יד ימין מורמת מעל הכתף, כף פתוחה, הלוך ושוב (‎~1.6 הרץ); הראש מעט למעלה
    if (wv > 0.001) {
      const e = ease(wv), sw = Math.sin(t * TAU * 1.6);
      const w0 = pose.ikRw * (1 - e), wn = w0 + e;
      pose.ikRx = (pose.ikRx * w0 + (0.36 + 0.09 * sw) * e) / wn;
      pose.ikRy = (pose.ikRy * w0 + (1.78 + 0.03 * Math.abs(sw)) * e) / wn;
      pose.ikRz = (pose.ikRz * w0 + (-0.12) * e) / wn;
      pose.ikRw = wn;
      pose.elbR = lerp(pose.elbR, 0.55, e);
      pose.aRhp = lerp(pose.aRhp, -0.1, e); pose.aRhr = lerp(pose.aRhr, 0.9 + 0.25 * sw, e);
      pose.cr -= 0.03 * e; pose.hdp -= 0.06 * e;
    }
    // הצבעה: יד מושטת קדימה ומעט למעלה (מבעד לשמשה), אצבע אל הדרך; גוף מעט קדימה
    if (pw > 0.001) {
      const e = ease(pw), sw = 0.015 * Math.sin(t * 2.3);
      const sd = pointSide > 0 ? 'R' : 'L', sx = pointSide > 0 ? 1 : -1;
      const kw = sd === 'L' ? 'ikLw' : 'ikRw', ix = sd === 'L' ? 'ikLx' : 'ikRx', iy = sd === 'L' ? 'ikLy' : 'ikRy', iz = sd === 'L' ? 'ikLz' : 'ikRz';
      const w0 = pose[kw] * (1 - e), wn = w0 + e;
      const tx = sx * (0.12 + sw), ty = (wt > 0.5 ? 1.0 : 1.32) + sw, tz = wt > 0.5 ? -0.5 : -0.52;
      pose[ix] = (pose[ix] * w0 + tx * e) / wn; pose[iy] = (pose[iy] * w0 + ty * e) / wn; pose[iz] = (pose[iz] * w0 + tz * e) / wn;
      pose[kw] = wn;
      const ek = sd === 'L' ? 'elbL' : 'elbR';
      pose[ek] = lerp(pose[ek], sx * 0.35, e);
      const hp = sd === 'L' ? 'aLhp' : 'aRhp', hr = sd === 'L' ? 'aLhr' : 'aRhr';
      pose[hp] = lerp(pose[hp], 0.05, e); pose[hr] = lerp(pose[hr], 0.2, e);
      pose.cp += 0.04 * e; pose.cy -= sx * 0.06 * e;
    }
    // מחווה קצרה (מעל הכול): המטרות של היד ביחס לגובה האגן (pose.hy) — עובד בעמידה ובישיבה
    if (gw > 0.001 && gShow) {
      const e = ease(gw);
      const put = (sd, x, y, z, elb) => {
        const kw = sd === 'L' ? 'ikLw' : 'ikRw', ix = sd === 'L' ? 'ikLx' : 'ikRx', iy = sd === 'L' ? 'ikLy' : 'ikRy', iz = sd === 'L' ? 'ikLz' : 'ikRz';
        const w0 = pose[kw] * (1 - e), wn = w0 + e;
        pose[ix] = (pose[ix] * w0 + x * e) / wn; pose[iy] = (pose[iy] * w0 + y * e) / wn; pose[iz] = (pose[iz] * w0 + z * e) / wn;
        pose[kw] = wn;
        const ek = sd === 'L' ? 'elbL' : 'elbR';
        pose[ek] = lerp(pose[ek], elb, e);
      };
      const hy = pose.hy;
      if (gShow === 'brace') {
        // נאחז: שתי הידיים קדימה וקצת למעלה (ידית / לוח המחוונים), גב נצמד לאחור, ראש מתכווץ
        const j = Math.sin(t * 23) * 0.006;
        put('L', -0.2, hy + 0.36 + j, -0.4, -0.35); put('R', 0.2, hy + 0.36 - j, -0.4, 0.35);
        pose.cp -= 0.08 * e; pose.hdp += 0.06 * e;
      } else if (gShow === 'hold') {
        // מחזיק חפץ מול הגוף, בשתי ידיים (המפתחות, המעטפה, הפלאפל) — actions/real.js שם את החפץ בדיוק בין הכפות
        put('L', -0.1, hy + 0.05, -0.36, -0.45); put('R', 0.1, hy + 0.05, -0.36, 0.45);
      } else if (gShow === 'watch') {
        // מסתכל בשעון: שורש כף יד שמאל מורם לפני החזה, הראש מוטה אליו
        put('L', -0.04, hy + 0.5, -0.27, -0.6);
        pose.aLhr = lerp(pose.aLhr, -0.9, e);
        pose.hdp += 0.32 * e; pose.np += 0.12 * e; pose.hdy += 0.18 * e;
      } else if (gShow === 'thanks') {
        // תודה: יד ימין על הלב, הנהון קטן
        put('R', -0.05, hy + 0.34, -0.16, 0.5);
        const nod = Math.max(0, Math.sin(t * 5));
        pose.hdp += (0.1 + 0.08 * nod) * e; pose.cp += 0.06 * e;
      // ---- w68-scene: מחוות הסצנות (nod, shrug, give, think, open — השמות של מכונה 53; במיזוג עם r4-gfx-people מוחקים עד "סוף w68-scene") ----
      } else if (gShow === 'nod') {
        // הנהון ברור — הראש יורד וחוזר, הידיים לא זזות
        const nod = Math.max(0, Math.sin(t * 7.5));
        pose.hdp += 0.2 * nod * e; pose.np += 0.07 * nod * e;
      } else if (gShow === 'shrug') {
        // מושך בכתפיים: שתי הידיים נפתחות לצדדים בגובה המותן, כפות למעלה, הראש נוטה הצידה
        put('L', -0.4, hy + 0.17, -0.24, -0.15); put('R', 0.4, hy + 0.17, -0.24, 0.15);
        pose.aLhr = lerp(pose.aLhr, 1.2, e); pose.aRhr = lerp(pose.aRhr, 1.2, e);
        pose.hdr += 0.13 * e; pose.cp -= 0.04 * e; pose.hdp += 0.04 * e;
      } else if (gShow === 'give') {
        // מושיט: יד ימין קדימה בגובה החזה, גוף מעט קדימה, מבט אל היד
        put('R', 0.12, hy + 0.2, -0.56, 0.15);
        pose.aRhr = lerp(pose.aRhr, 0.9, e); pose.sp += 0.05 * e; pose.hdp += 0.09 * e;
      } else if (gShow === 'think') {
        // חושב: יד ימין על הסנטר, יד שמאל תומכת במרפק, הראש מעט הצידה
        put('R', 0.05, hy + 0.56, -0.23, 0.3); put('L', 0.1, hy + 0.2, -0.25, -0.4);
        pose.hdp += 0.05 * e; pose.hdr -= 0.07 * e; pose.hdy += 0.05 * Math.sin(t * 0.9) * e;
      } else if (gShow === 'open') {
        // ברוך הבא: שתי הידיים נפתחות לרווחה קדימה, חזה פתוח
        const o = 0.02 * Math.sin(t * 2.2);
        put('L', -0.5 - o, hy + 0.3, -0.32, -0.2); put('R', 0.5 + o, hy + 0.3, -0.32, 0.2);
        pose.aLhr = lerp(pose.aLhr, 0.8, e); pose.aRhr = lerp(pose.aRhr, 0.8, e);
        pose.cp -= 0.05 * e; pose.hdp += 0.03 * e;
      // ---- סוף w68-scene ----
      }
    }
    // מבט: ראש, צוואר, מעט חזה
    pose.hdy += lookY * 0.58; pose.ny += lookY * 0.3; pose.cy += lookY * 0.12;
    pose.hdp -= lookP * 0.62; pose.np -= lookP * 0.38;
    solver.solve(pose);
    if (char.setMouth) char.setMouth(mouth);
    if (char.setBlink) char.setBlink(blink);
  }

  return {
    set,
    state: () => st,
    talk(on) { talkOn = !!on; },
    talking: () => talkOn,
    wave(on) { waveOn = !!on; },
    waving: () => waveOn,
    // מחווה קצרה ל-sec שניות ('brace' | 'watch' | 'thanks' | 'nod' | 'shrug' | 'give' | 'think' | 'open' | 'hold'); null — מפסיקים
    gesture(kind, sec = 1.5) { if (!kind) { gUntil = 0; return; } gKind = kind; gUntil = t + Math.max(0.2, sec); },
    gesturing: () => (gw > 0.05 ? gShow : null),
    setLook(yaw, pitch) { lookYT = clamp(+yaw || 0, -1.1, 1.1); lookPT = clamp(+pitch || 0, -0.5, 0.5); },
    setWalk(speed) { walkSpeedT = clamp(+speed || 0, 0.4, 4.5); },
    point(on, side) { pointOn = !!on; if (side === 'L' || side === -1) pointSide = -1; else if (side === 'R' || side === 1) pointSide = 1; },
    pointing: () => pointOn,
    // 'car' — ישיבה ברכב (ידיים על הירכיים, גב למשענת) · 'chair' — ליד שולחן (ברירת המחדל)
    setSeat(mode) { car = mode === 'car'; },
    update,
    apply,
    pose,
    snapshot: () => ({ state: st, talking: talkOn, waving: waveOn, gesture2: gw > 0.05 ? gShow : null, t: Math.round(t * 1000) / 1000, gesture: styleName }),
  };
}
