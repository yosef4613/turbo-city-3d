// האנימציה של דמויות הסיפור (פנים אל פנים): עמידה · דיבור · הקשבה · הליכה · ישיבה ליד שולחן / ברכב.
// בנוי על animator.js של יוסף (אותה תנוחה שטוחה, אותו פותר), ומעליו אותן שכבות: motion.js (כפות רגליים נעולות, מבט עם
// עיניים, תנועות קטנות), talker.js (תנועות ידיים לפי סגנון), speech.js (הפה לפי הטקסט ומשך השורה).
// כאן: האישיות — יציבה (גיל), אנרגיה, סגנון — והמיזוג בין המצבים.
// הכול דטרמיניסטי: זמן פנימי שמתקדם ב-update(dt), ומחולל אקראי מזרע (בלי Math.random). apply() — ציור בלבד.
// מרחב הדמות (של יוסף): Y למעלה, מבט אל ‎-Z, ימין = ‎+X, כפות הרגליים ב-y=0. השורש (מיקום וכיוון בעולם) — באחריות הקורא;
// place(x, z, heading) מוסר אותו לכאן בכל צעד (כדי שהצעדים יתאימו למרחק, והכפות יינעלו בקרקע).
import { newPose, idlePose, gaitPose, oldCycle, GAIT, CONTACT, KL, KR, putHand, aimHand, fingers, createSolver } from '../animator.js';
import { createFeet, createGaze, createFidget, fitHips, rng32 } from '../motion.js';
import { gesturePose, isGesture, LOOKS_DOWN } from '../gestures.js';
import { createSpeech } from '../speech.js';
import { createTalker, STYLES } from '../talker.js';
import { DIM } from '../character.js';
import { mixPose } from '../pose_ops.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t, 0, 1));
const ANK = DIM.ankleY;

// ישיבה: כיסא (מושב 0.46), שולחן (משטח 0.76, שפה ב-z=-0.32)
export const NPC_SIT = { seatH: 0.46, deskY: 0.76, deskEdgeZ: -0.32, handZ: -0.45, footZ: -0.45 };

const STATES = ['stand', 'walk', 'sit'];
// ריצה קלה מעל 2.2 מ'/שנ' (החבר שמדביק את יוסף)
const runOf = (v) => smooth(2.2, 3.6, v);

// ברכב (r3-companion-riders): נשענים לאחור על המשענת, הידיים על הירכיים, המבט אל הדרך
export const NPC_CAR = { lapY: 0.6, lapZ: -0.24, lapX: 0.13 };
// ---------- הישיבה. car 0..1: כיסא ליד שולחן (זקוף, הידיים על השולחן) ↔ מושב ברכב (נשען, הידיים על הירכיים) ----------
// low — מושב של מכונית נמוכה { hipY, hipZ, rec }: ירך נמוכה, גב מוטה, הראש זקוף והרגליים קדימה (כמו sitPose של יוסף)
function chairPose(p, t, car, low = null) {
  const br = Math.sin(t * 1.5 + 0.3 * Math.sin(t * 1.5)), d = 1 - car;
  p.hx = 0; p.hy = 0.495; p.hz = lerp(0.035, 0.06, car); p.hp = lerp(-0.06, -0.12, car); p.hyaw = 0; p.hr = 0;
  p.sp = lerp(0.12, -0.03, car) - 0.006 * br; p.sy = 0; p.sr = 0; p.cp = lerp(0.15, 0.02, car) - 0.016 * br; p.cy = 0; p.cr = 0;
  p.np = lerp(0.03, 0.02, car) + 0.008 * br; p.ny = 0; p.nr = 0; p.hdp = lerp(-0.2, 0.02, car) + 0.008 * br; p.hdy = 0.04 * Math.sin(t * 0.17); p.hdr = 0;
  p.lx = -0.125; p.ly = ANK; p.lz = NPC_SIT.footZ + 0.01; p.lp = 0; p.lyaw = 0.1;
  p.rx = 0.125; p.ry = ANK; p.rz = NPC_SIT.footZ; p.rp = 0; p.ryaw = -0.1;
  p.kneeL = 0.08; p.kneeR = -0.08;
  // FK קרוב לפתרון ה-IK (שהמיזוג מעמידה לא יעבור דרך תנוחה מוזרה)
  p.aLsp = p.aRsp = 0.55; p.aLab = p.aRab = 0.18; p.aLtw = p.aRtw = 0.25; p.aLel = p.aRel = 1.0; p.aLft = p.aRft = 0.6;
  p.aLhp = p.aRhp = 0; p.aLhr = p.aRhr = 0.2; p.aLhy = p.aRhy = 0.9;
  for (let i = 0; i < 2; i++) {
    const K = i ? KR : KL, sx = K.sx;
    p[K.w] = 1; p[K.x] = sx * lerp(0.19, NPC_CAR.lapX, car); p[K.y] = lerp(NPC_SIT.deskY + 0.035, NPC_CAR.lapY + 0.01, car); p[K.z] = lerp(NPC_SIT.handZ, NPC_CAR.lapZ, car) + 0.01 * i;
    p[K.elb] = sx * lerp(0.1, 0.25, car);
    // כף היד כלפי מטה: שטוחה על השולחן / מונחת על הירך
    p[K.ow] = 1; p[K.fx] = -sx * 0.22 * d; p[K.fy] = lerp(-0.05, -0.3, car); p[K.fz] = -0.95; p[K.nx] = -sx * 0.1; p[K.ny] = -1; p[K.nz] = lerp(0.05, 0.3, car);
    p[K.c] = 0.28; p[K.t] = 0.2; p[K.p] = 0;
  }
  if (low) {
    p.hy = low.hipY; p.hz = low.hipZ; p.hp = -low.rec - 0.12; p.sp = 0.05 - 0.006 * br; p.cp = 0.07 - 0.016 * br; p.np = 0.05 + 0.008 * br; p.hdp = low.rec * 0.95 - 0.06;
    p.ly = p.ry = ANK + 0.04; p.lz = low.hipZ - 0.72; p.rz = low.hipZ - 0.74; p.lp = p.rp = 0.4;
    p[KL.y] = p[KR.y] = low.hipY + 0.17; p[KL.z] = low.hipZ - 0.2; p[KR.z] = low.hipZ - 0.21;
  }
  p.gzy = p.gzp = p.brw = p.mth = p.blk = 0;
  return p;
}

export function createNpcAnim(char, { seed = 1, posture = 0, energy = 0.5, gesture = 'calm', belly = 0 } = {}) {
  const styleName = STYLES[gesture] ? gesture : 'calm';
  posture = clamp(posture, 0, 1); energy = clamp(energy, 0, 1);
  const old = smooth(0.15, 0.6, posture);
  const solver = createSolver(char);
  const rnd = rng32((seed | 0) * 7919 + 17);
  const rand = (a, b) => a + (b - a) * rnd();
  const ofs = rand(0, 300); // היסט זמן אישי לעמידה
  const scale = (char.height || 1.78) / 1.78; // הדמות מוקטנת/מוגדלת — הצעדים ביחידות שלה

  const pose = newPose();
  const pStand = newPose(), pWalk = newPose(), pSit = newPose();
  const feet = createFeet(), gaze = createGaze({ seed: seed | 0, stiff: 5.5 + 2.5 * energy }), fidget = createFidget({ seed: seed | 0, first: 8, every: 18 - 6 * energy });
  const speech = createSpeech(), talker = createTalker({ seed, energy, style: styleName, posture, belly });

  // מצב
  let st = 'stand';
  const W = { stand: 1, walk: 0, sit: 0 }; // משקלי המצבים (ליניאריים, מוחלקים בשימוש)
  let blendDur = 0.35;
  let t = 0, tApply = 0;
  let talkOn = false, tk = 0; // דיבור: מטרה, ומשקל מוחלק
  let said = false, hold = false; // said — יש שורה עם טקסט (speech), אחרת פטפוט כללי · hold — השורה עוד מחכה לתורה (לא מדברים)
  let listenOn = false, ls = 0; // הקשבה
  let waveOn = false, wv = 0; // נפנוף ביד ימין (נוסע שמחכה למונית — jobs/taxi.js): מטרה, ומשקל מוחלק
  let pointOn = false, pw = 0, pointSide = 1; // הצבעה קדימה (החבר ברכב מראה משהו בדרך): מטרה, משקל, יד (1 = ימין)
  let car = false, lowSeat = null, carK = 0, legUp = 0; // ישיבה ברכב במקום ליד שולחן
  // מחוות בשם (gestures.js): gKind — המבוקשת, gShow — המוצגת (החלפה: הישנה יוצאת ואז החדשה נכנסת), gT0 — תחילת המוצגת
  let gKind = null, gUntil = 0, gw = 0, gShow = null, gT0 = 0;
  let holding = false, hk = 0; // חפץ ביד ימין (npc.hold): האצבעות אוחזות
  // הליכה
  let walkSpeedT = 1.2, walkSpeed = 1.2, phase = rand(0, 1);
  // השורש בעולם (place): המהירות האמיתית קובעת את הצעדים
  let has = false, rx = 0, rz = 0, rh = 0, vReal = 0, turnV = 0, acc = 0, lastV = 0;
  let shift = 0, shiftT = 0, shiftNext = rand(2, 6);
  const mo = rand(0, TAU);
  let level;

  function set(s) {
    if (s !== 'stand' && s !== 'walk' && s !== 'sit') return false;
    if (s === st) return true;
    // מתחילים ללכת ברגל החופשית (בלי משקל), מתמיכה כפולה
    if (s === 'walk' && W.walk <= 0) phase = shift > 0 ? 0.52 : 0.02;
    blendDur = s === 'sit' || st === 'sit' ? 0.6 : 0.35;
    st = s;
    return true;
  }

  function place(x, z, h, dt) {
    if (has && dt > 0) {
      const d = Math.hypot(x - rx, z - rz);
      let dh = (h - rh) % TAU; if (dh > Math.PI) dh -= TAU; else if (dh < -Math.PI) dh += TAU;
      const v = d > 1.5 ? 0 : d / dt;
      vReal += (v - vReal) * (1 - Math.exp(-dt * 14)); turnV += (clamp(dh / dt, -4, 4) - turnV) * (1 - Math.exp(-dt * 9));
    }
    has = true; rx = x; rz = z; rh = h;
  }

  function update(dt) {
    if (!(dt > 0)) return;
    t += dt;
    // משקלי המצבים
    const r = dt / blendDur;
    for (let i = 0; i < 3; i++) {
      const k = STATES[i], target = k === st ? 1 : 0;
      W[k] = W[k] < target ? Math.min(target, W[k] + r) : Math.max(target, W[k] - r);
    }
    // מדברים באמת: יש שורה שנאמרת עכשיו (לא מחכה, ולא נגמרה)
    const live = talkOn && !hold && (!said || speech.active());
    tk = live ? Math.min(1, tk + dt / 0.4) : Math.max(0, tk - dt / 0.55);
    ls = listenOn && !talkOn ? Math.min(1, ls + dt / 0.6) : Math.max(0, ls - dt / 0.5);
    wv = waveOn && st === 'stand' ? Math.min(1, wv + dt / 0.4) : Math.max(0, wv - dt / 0.5);
    pw = pointOn && st !== 'walk' ? Math.min(1, pw + dt / 0.35) : Math.max(0, pw - dt / 0.5);
    carK = clamp(carK + (car ? dt : -dt) / 0.5, 0, 1); if (W.sit <= 0) carK = car ? 1 : 0;
    const gOn = gKind && t < gUntil;
    if (gOn && gShow !== gKind && gw <= 0) { gShow = gKind; gT0 = t; }
    gw = gOn && gShow === gKind ? Math.min(1, gw + dt / 0.3) : Math.max(0, gw - dt / (gOn ? 0.2 : 0.4));
    if (!gOn && gw <= 0) gShow = null;
    hk = clamp(hk + (holding ? dt : -dt) / 0.3, 0, 1);
    // הליכה: המהירות האמיתית של השורש אם ידועה (הצעדים מתאימים למרחק), אחרת מה שהקורא ביקש
    const vt = has ? vReal : walkSpeedT;
    walkSpeed += (vt - walkSpeed) * Math.min(1, dt * (has ? 12 : 3));
    acc += ((walkSpeed - lastV) / dt - acc) * Math.min(1, dt * 8); lastV = walkSpeed;
    if (W.walk > 0 || st === 'walk') { const v = walkSpeed / scale; phase = (phase + (v / (GAIT.cycle(Math.max(0.35, v), runOf(v)) * oldCycle(old))) * dt) % 1; }
    // העברת משקל
    if (t >= shiftNext) {
      shiftT = rnd() < 0.5 ? rand(-1, -0.45) : rand(0.45, 1);
      if (rnd() < 0.2) shiftT = 0;
      shiftNext = t + rand(4, 10) * (1.3 - 0.6 * energy);
    }
    shift += (shiftT - shift) * Math.min(1, dt * (1.1 + 0.8 * energy));
    // פה וידיים
    const wSit = ease(W.sit);
    speech.update(dt, level);
    if (live && !said && !speech.active()) speech.say('', 5);
    talker.update(dt, live, wSit, carK > 0.5, speech.active() ? speech.stress() : undefined, speech.active() && speech.pause());
    gaze.update(dt, talkOn ? 0.3 : listenOn ? 0.12 : 1, talkOn);
    fidget.update(dt, st === 'stand' && W.stand > 0.98 && tk <= 0 && !listenOn && wv <= 0 && pw <= 0 && gw <= 0);
  }

  // ---------- בניית התנועה ----------
  function standPose(p) {
    idlePose(p, t * (0.85 + 0.3 * energy) + ofs, shift);
    fidget.apply(p, belly);
    return p;
  }
  function applyPosture(p, k) {
    // יציבה (גיל): גב עגול מעט, צוואר קדימה, ראש מפצה כלפי מעלה, ברכיים מעט כפופות
    if (k <= 0) return;
    p.sp += 0.06 * k; p.cp += 0.13 * k; p.np += 0.14 * k; p.hdp -= 0.22 * k;
    p.aLsp += 0.06 * k; p.aRsp += 0.06 * k; p.aLel += 0.08 * k; p.aRel += 0.08 * k;
  }

  // x, z, h — השורש המצויר (מעוגל לפריים); בלי פרמטרים — בלי נעילת כפות
  function apply(x, z, h) {
    const dt = clamp(t - tApply, 0, 0.1); tApply = t;
    // משקלים מוחלקים
    let ws = ease(W.stand), ww = ease(W.walk), wt = ease(W.sit);
    const sum = ws + ww + wt || 1;
    ws /= sum; ww /= sum; wt /= sum;
    const v = walkSpeed / scale;
    if (ws > 0) { standPose(pStand); applyPosture(pStand, posture); pStand.hy -= 0.004 * posture; }
    if (ww > 0) {
      gaitPose(pWalk, phase, v, runOf(v), 0, t, old); applyPosture(pWalk, posture * 0.8); pWalk.hy -= 0.012 * posture;
      const a = clamp(acc, -5, 4) * 0.012, l = clamp((turnV * v) / 9.8, -0.4, 0.4) * 0.5;
      pWalk.hp += a; pWalk.hdp -= a; pWalk.hr -= l * 0.75; pWalk.hx += l * 0.5; pWalk.hdr += l * 0.6; pWalk.ny -= clamp(turnV * 0.05, -0.15, 0.15); pWalk.hdy -= clamp(turnV * 0.07, -0.2, 0.2);
    }
    if (wt > 0) { chairPose(pSit, t + ofs, ease(carK), lowSeat); if (legUp && carK > 0.5) { pSit.ly += legUp; pSit.ry += legUp; pSit.lz -= legUp; pSit.rz -= legUp; } applyPosture(pSit, posture * (lowSeat ? 0.3 : 0.6)); }
    // מיזוג: גוף — סכום משוקלל; מטרות IK — משוקללות גם במשקל ה-IK של כל תנוחה (בלי "זבל" של תנוחה בלי IK)
    mixPose(pose, pStand, ws, pWalk, ww, pSit, wt);
    const aL = pStand.ikLw * ws, bL = pWalk.ikLw * ww, cL = pSit.ikLw * wt, sL = aL + bL + cL, aR = pStand.ikRw * ws, bR = pWalk.ikRw * ww, cR = pSit.ikRw * wt, sR = aR + bR + cR;
    if (sL > 1e-5) { pose.ikLx = (pStand.ikLx * aL + pWalk.ikLx * bL + pSit.ikLx * cL) / sL; pose.ikLy = (pStand.ikLy * aL + pWalk.ikLy * bL + pSit.ikLy * cL) / sL; pose.ikLz = (pStand.ikLz * aL + pWalk.ikLz * bL + pSit.ikLz * cL) / sL; }
    if (sR > 1e-5) { pose.ikRx = (pStand.ikRx * aR + pWalk.ikRx * bR + pSit.ikRx * cR) / sR; pose.ikRy = (pStand.ikRy * aR + pWalk.ikRy * bR + pSit.ikRy * cR) / sR; pose.ikRz = (pStand.ikRz * aR + pWalk.ikRz * bR + pSit.ikRz * cR) / sR; }
    // קמים / מתיישבים: הגוף רוכן קדימה באמצע הדרך
    if (wt > 0 && wt < 1) { const m = wt * (1 - wt) * 4; pose.hp += 0.42 * m; pose.sp += 0.12 * m; pose.hdp -= 0.35 * m; pose.hz += 0.02 * m; }
    // הדיבור: ידיים, ראש וגוף (talker), פה (speech)
    const g = ease(tk) * (1 - 0.8 * ww);
    pose.mth = speech.mouth() * smooth(0, 0.5, tk);
    if (g > 0.001) {
      talker.apply(pose, g, wt);
      if (speech.question()) pose.brw += 0.5 * g;
      // בישיבה ליד השולחן: נטייה אל המיקרופון שמול הפנים
      const m = tk * wt * (1 - carK);
      pose.cp += m * 0.08; pose.np += m * 0.05; pose.hdp -= m * 0.1;
    }
    if (ls > 0.001) { // מקשיב: הראש מוטה, הגוף מעט קדימה
      const e = ease(ls);
      pose.hdr += e * 0.055 * Math.sin(t * 0.4 + mo); pose.cp += 0.03 * e; pose.brw += 0.18 * e * Math.max(0, Math.sin(t * 0.7 + mo));
    }
    // נפנוף: יד ימין מורמת מעל הכתף, כף פתוחה קדימה, הלוך ושוב (‎~1.6 הרץ); הראש מעט למעלה
    if (wv > 0.001) {
      const e = ease(wv), sw = Math.sin(t * TAU * 1.6);
      putHand(pose, KR, e, 0.33 + 0.06 * sw, 1.72 + 0.02 * Math.abs(sw), -0.16, 0.5);
      aimHand(pose, KR, e, 0.12 + 0.4 * sw, 0.95, -0.05, -0.1, 0.05, -1); fingers(pose, KR, e, 0.05, 0.0, 0);
      pose.cr -= 0.03 * e; pose.hdp -= 0.06 * e;
    }
    // הצבעה: יד מושטת קדימה ומעט למעלה (מבעד לשמשה), אצבע אל הדרך; גוף מעט קדימה
    if (pw > 0.001) {
      const e = ease(pw), sw = 0.015 * Math.sin(t * 2.3), K = pointSide > 0 ? KR : KL, sx = K.sx;
      putHand(pose, K, e, sx * (0.13 + sw), (wt > 0.5 ? 0.98 : 1.32) + sw, wt > 0.5 ? -0.44 : -0.5, sx * 0.2);
      aimHand(pose, K, e, -sx * 0.1, 0.1, -1, -sx * 0.6, -0.8, 0); fingers(pose, K, e, 0.95, 0.65, 1);
      pose.cp += 0.04 * e; pose.cy += sx * 0.08 * e;
    }
    // מחווה בשם (מעל הכול)
    if (gw > 0.001 && gShow) gesturePose(pose, gShow, ease(gw), t - gT0, belly);
    if (hk > 0) fingers(pose, KR, ease(hk), 0.74, 0.7, 0);
    gaze.apply(pose, gShow && LOOKS_DOWN[gShow] ? 1 - 0.75 * gw : 1);
    // כפות הרגליים נעולות בעולם (לא בישיבה)
    if (x !== undefined && wt < 0.05) feet.apply(pose, x / scale, z / scale, h, dt, ws > 0.999 ? 0 : ww, CONTACT.L, CONTACT.R, CONTACT.fzL, CONTACT.fzR, v);
    else { feet.reset(); if (wt < 0.05) fitHips(pose, ww); }
    solver.solve(pose);
  }

  return {
    set,
    state: () => st,
    talk(on) { on = !!on; if (!on) { speech.stop(); said = false; hold = false; } talkOn = on; },
    talking: () => talkOn,
    // השורה שנאמרת עכשיו: הפה והקצב לפי הטקסט והמשך (שניות)
    say(text, sec) { said = true; hold = false; speech.say(text, sec); },
    // expect — השורה הבאה תגיע ב-say (הקול מחכה בתור): עד אז הפה סגור
    expect() { speech.stop(); said = false; hold = true; },
    setLevel(v) { level = v; },
    listen(on) { listenOn = !!on; },
    wave(on) { waveOn = !!on; },
    waving: () => waveOn,
    // מחווה בשם ל-sec שניות (GESTURES); null — מפסיקים. שם לא מוכר — false
    gesture(kind, sec = 1.5) { if (!kind) { gUntil = 0; return true; } if (!isGesture(kind)) return false; if (kind === gShow && t >= gUntil) gT0 = t; gKind = kind; gUntil = t + Math.max(0.2, +sec || 1.5); return true; },
    hold(on) { holding = !!on; },
    gesturing: () => (gw > 0.05 ? gShow : null),
    setLook(yaw, pitch) { gaze.set(clamp(+yaw || 0, -1.1, 1.1), clamp(+pitch || 0, -0.5, 0.5)); },
    setWalk(speed) { walkSpeedT = clamp(+speed || 0, 0.4, 4.5); },
    place,
    point(on, side) { pointOn = !!on; if (side === 'L' || side === -1) pointSide = -1; else if (side === 'R' || side === 1) pointSide = 1; },
    pointing: () => pointOn,
    // 'car' — ישיבה ברכב (ידיים על הירכיים, גב למשענת) · 'chair' — ליד שולחן (ברירת המחדל)
    setSeat(mode, low = null) { car = mode === 'car'; lowSeat = car ? low : null; },
    setLegs(v) { legUp = v || 0; }, // כלי טיס: הרצפה גבוהה — הרגליים קדימה ולמעלה (מ'), שלא ייצאו מתחת לגוף
    update,
    apply,
    pose, talker, fidget,
    snapshot: () => ({ state: st, talking: talkOn, waving: waveOn, gesture2: gw > 0.05 ? gShow : null, t: Math.round(t * 1000) / 1000, gesture: styleName }),
  };
}
