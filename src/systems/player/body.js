// הגוף של יוסף: מכונת המצבים של התנוחה (עמידה, הליכה, אוויר, רכב, "בובה" בתוך מבנה) ומעליה כל השכבות — מעברים חלקים,
// כפות רגליים נעולות, הטיה בהאצה/בלימה/פנייה, מבט, דיבור, טלפון, פעולות. לא תלוי ב-ctx: index.js ממלא את S וקורא ל-pose().
// (כך גם גלריית הבדיקה מריצה בדיוק את אותו קוד.) בלי הקצאות בכל פריים.
import { newPose, blendInto, copyPose, idlePose, gaitPose, airPose, applyLanding, sitPose, pedalPose, horsePose, createSolver, CONTACT, KL, KR, putHand } from './animator.js';
import { createInertia, createFeet, createGaze, createFidget, fitHips } from './motion.js';
import { createSpeech } from './speech.js';
import { createTalker } from './talker.js';
import { actionPose, phonePose } from './action_pose.js';
import { gesturePose, isGesture, LOOKS_DOWN } from './gestures.js';
import { bagPose } from './bag.js';
import { DIM } from './character.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const ease = (t) => t * t * (3 - 2 * t);

export function createBody(char) {
  const solver = createSolver(char);
  const pose = newPose(), A = newPose(), B = newPose(), C = newPose();
  const inertia = createInertia(), feet = createFeet(), gaze = createGaze({ seed: 5, stiff: 8 }), fidget = createFidget({ seed: 5 });
  const speech = createSpeech(), talker = createTalker({ seed: 11, energy: 0.5, style: 'calm' });
  // המצב של הפריים — index.js ממלא (אובייקט אחד, קבוע)
  const S = {
    key: 'foot', t: 0, x: 0, z: 0, h: 0,
    speed: 0, run: 0, turn: 0, moving: 0, phase: 0, grounded: true, vy: 0, airT: 0, landK: 0,
    act: null, actK: 0, box: null, prop: false, // פעולה
    steer: 0, wheel: 0, acc: 0, lat: 0, rig: null, ped: null, // נהיגה (ped — אופניים)
    fr: null, // רצף כניסה/יציאה
    seatK: 0, seatH: 0.46, climb: 0, climbK: 0, // בובה
    lookOn: false, lookY: 0, lookP: 0, // מטרת מבט (יחסית לגוף)
    talk: false, listen: false, phone: false, level: undefined,
    bagK: 0, bagW: 0.05, bagRoll: false, // תיק ביד (bag.js)
  };
  let lastKey = '', acc = 0, prevSp = 0, land = 0, lean = 0, tk = 0, phk = 0, lsn = 0, brake = 0, turnS = 0, handsBusy = 0;
  let gKind = null, gUntil = 0, gw = 0, gShow = null, gU = 0; // מחווה בשם (gesture)

  function foot(out, dt) {
    const sp = S.speed, dv = dt > 1e-4 ? clamp((sp - prevSp) / dt, -25, 25) : 0; if (dt > 1e-4) prevSp = sp;
    acc = damp(acc, dv, 9, dt);
    land = S.landK > land ? damp(land, S.landK, 28, dt) : S.landK;
    turnS = damp(turnS, S.turn, 9, dt);
    lean = damp(lean, clamp(turnS * sp / 9.8, -0.5, 0.5) * 0.52, 8, dt);
    brake = damp(brake, clamp(-acc / 14, 0, 1) * smooth(0.2, 1.5, sp + 1), 14, dt);
    if (S.grounded) {
      const w = smooth(0, 1, S.moving);
      idlePose(A, S.t);
      if (w > 0.001) { gaitPose(B, S.phase, sp, S.run, S.turn, S.t); blendInto(out, A, B, w); } else copyPose(out, A);
      if (w < 0.6) { fidget.update(dt, w < 0.02 && !S.act && !S.talk && !S.phone && !S.prop && !gKind && S.key === 'foot'); fidget.apply(out, 0); }
      // הטיית הגוף: קדימה בהאצה, לאחור בבלימה (הברכיים סופגות), אל תוך הפנייה
      const a = clamp(acc, -12, 10) * 0.0105;
      out.hp += a; out.sp += a * 0.25; out.hdp -= a * 1.05; out.hz -= a * 0.12;
      out.hy -= 0.045 * brake; out.aLsp += 0.16 * brake; out.aRsp += 0.16 * brake; out.aLab += 0.07 * brake; out.aRab += 0.07 * brake; out.aLel += 0.15 * brake; out.aRel += 0.15 * brake;
      out.hr -= lean * 0.75; out.hx += lean * 0.55; out.sr -= lean * 0.15; out.cr += lean * 0.1; out.hdr += lean * 0.65;
      // הכתפיים והראש פונים אל הפנייה לפני הרגליים
      const tw = clamp(-turnS * 0.035, -0.22, 0.22);
      out.cy += tw * 0.6; out.ny += tw * 0.5; out.hdy += tw * 0.7; out.gzy += tw;
      applyLanding(out, land);
      return w;
    }
    airPose(out, S.vy, S.airT, sp);
    return 1;
  }

  // כניסה/יציאה מרכב: מיזוג בין עמידה לישיבה + IK לדלת (fr — seat.js)
  function seq(out) {
    const fr = S.fr;
    idlePose(A, S.t, 0);
    sitPose(B, 0, S.t, S.rig, 0);
    // הידיים מגיעות להגה רק בסוף הישיבה
    const wheel = smooth(0.8, 1, fr.sit);
    B.ikLw = wheel; B.ikRw = wheel; if (wheel < 1) for (let i = 0; i < 2; i++) { const K = i ? KR : KL; const f = wheel; B[K.ow] *= f; B[K.fx] *= f; B[K.fy] *= f; B[K.fz] *= f; B[K.nx] *= f; B[K.ny] *= f; B[K.nz] *= f; B[K.c] = lerp(0.35, B[K.c], f); }
    blendInto(out, A, B, fr.sit);
    // מתכופפים מתחת לגג; הרגל נכנסת בקשת (לא דרך הסף), שמאל אחרונה
    const d = fr.duck;
    out.hp += 0.5 * d; out.cp += 0.24 * d; out.sp += 0.1 * d; out.hdp += 0.02 * d; out.hy -= 0.12 * d * (1 - fr.sit);
    const m = fr.sit * (1 - fr.sit) * 4;
    out.ry += 0.16 * m; out.ly += 0.1 * smooth(0.45, 0.8, fr.sit) * (1 - smooth(0.85, 1, fr.sit)) * 2;
    for (let i = 0; i < 2; i++) {
      const K = i ? KL : KR, w = i ? fr.ikL : fr.ikR, h = i ? fr.handL : fr.handR;
      if (!h || w <= 0.001) continue;
      // מקומי לרכב → מקומי לדמות (השורש ב-root, כיוון head)
      const dx = h.x - fr.rootX, dz = h.z - fr.rootZ, s = Math.sin(fr.head), c = Math.cos(fr.head);
      putHand(out, K, w, dx * c + dz * s, h.y - fr.rootY, -dx * s + dz * c);
      out[K.c] = lerp(out[K.c], 0.7, w);
    }
  }

  // ישיבה על כיסא/מושב/מיטה בתוך מבנה: כפות הידיים על הברכיים, הרגליים על הרצפה
  function chair(out) {
    sitPose(C, 0, S.t, null, 0);
    C.ikLw = C.ikRw = 0; C.hLw = C.hLfx = C.hLfy = C.hLfz = C.hLnx = C.hLny = C.hLnz = 0; C.hRw = C.hRfx = C.hRfy = C.hRfz = C.hRnx = C.hRny = C.hRnz = 0;
    C.lz = -0.46; C.rz = -0.44; C.ly = DIM.ankleY; C.ry = DIM.ankleY; C.lp = 0; C.rp = 0; C.lx = -0.13; C.rx = 0.13;
    C.aLsp = C.aRsp = 0.62; C.aLab = C.aRab = 0.12; C.aLtw = C.aRtw = 0.15; C.aLel = C.aRel = 0.95; C.aLft = C.aRft = 0.4; C.aLhp = C.aRhp = 0.0; C.aLhr = C.aRhr = 0.3; C.aLhy = C.aRhy = 1.1;
    C.fLc = C.fRc = 0.3; C.hdy = 0;
    blendInto(out, out, C, ease(S.seatK));
  }

  // הפנים, הידיים שמדברות, הטלפון והמבט — מעל כל מצב
  function layers(out, dt, sit) {
    tk = damp(tk, S.talk ? 1 : 0, S.talk ? 7 : 5, dt); if (tk < 0.002) tk = 0;
    lsn = damp(lsn, S.listen ? 1 : 0, 4, dt); if (lsn < 0.002) lsn = 0;
    phk = clamp(phk + (S.phone ? dt / 0.5 : -dt / 0.45), 0, 1);
    speech.update(dt, S.level);
    out.mth = Math.max(out.mth, speech.mouth());
    const drive = sit && S.key !== 'foot';
    handsBusy = damp(handsBusy, S.act || S.prop ? 1 : 0, 6, dt);
    talker.update(dt, S.talk && !drive, sit ? 1 : 0, false, speech.active() ? speech.stress() : undefined, speech.active() && speech.pause());
    if (tk > 0) {
      const mv = 1 - 0.75 * smooth(0.3, 1.5, S.speed);
      talker.apply(out, tk * mv * (drive ? 0 : 1), sit ? 1 : 0, 1 - handsBusy, (1 - handsBusy) * (1 - ease(phk)));
      if (drive) { out.hdp += speech.stress() * 0.05 * tk; out.brw += speech.stress() * 0.4 * tk; }
      if (speech.question()) out.brw += 0.5 * tk;
    }
    if (lsn > 0) { // מקשיב: הראש מוטה מעט, הנהון קטן מדי פעם, הידיים נחות
      const q = (S.t % 3.1) - 0.8;
      if (q > 0 && q < 0.9) out.hdp += lsn * 0.09 * Math.sin((Math.PI * q * 2) / 0.9) * (q < 0.45 ? 1 : 0.6);
      out.hdr += lsn * 0.05 * Math.sin(S.t * 0.43); out.brw += lsn * 0.15; out.cp += 0.015 * lsn;
    }
    if (phk > 0) phonePose(out, ease(phk), S.t);
    if (gKind || gw > 0) {
      gUntil -= dt; if (gUntil <= 0 || S.act || S.key !== 'foot') gKind = null;
      if (gKind && gShow !== gKind && gw <= 0) { gShow = gKind; gU = 0; }
      gU += dt; gw = gKind && gShow === gKind ? Math.min(1, gw + dt / 0.3) : Math.max(0, gw - dt / (gKind ? 0.2 : 0.4));
      if (gShow && S.key === 'foot') gesturePose(out, gShow, ease(gw), gU);
      if (gw <= 0 && !gKind) gShow = null;
    }
    gaze.set(S.lookOn ? S.lookY : 0, S.lookOn ? S.lookP : 0);
    gaze.update(dt, S.lookOn ? 0.2 : S.key === 'foot' && S.moving < 0.3 ? 1 : 0.45, S.talk);
    gaze.apply(out, S.key === 'enter' || S.key === 'exit' ? 0.3 : gShow && LOOKS_DOWN[gShow] ? 1 - 0.75 * gw : 1);
  }

  function run(dt) {
    dt = Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 1 / 60;
    const key = S.key === 'foot' && !S.grounded ? 'air' : S.key;
    if (key !== lastKey) {
      const f = lastKey;
      // נחיתה — מהר (המשקל נוחת), ניתוק — מהר, רכב — רך יותר
      inertia.start(key === 'foot' && f === 'air' ? 0.16 : key === 'air' ? 0.2 : f === 'exit' ? 0.4 : key === 'sit' ? 0.35 : 0.32);
      if (key !== 'foot' || f !== 'air') { feet.reset(); }
      if (key !== 'foot' && key !== 'air') { acc = 0; prevSp = 0; lean = 0; land = 0; }
      lastKey = key;
    }
    let w = 0, sit = false;
    if (key === 'foot' || key === 'air') {
      w = foot(pose, dt);
      if (S.climbK > 0.01) { // מדרגות: הרגל באוויר עולה גבוה יותר, והגוף נוטה קדימה בעלייה
        const a = DIM.ankleY, ck = S.climbK;
        pose.ly = a + (pose.ly - a) * (1 + 0.9 * ck) + 0.03 * ck * (pose.lz < 0 ? 1 : 0);
        pose.ry = a + (pose.ry - a) * (1 + 0.9 * ck) + 0.03 * ck * (pose.rz < 0 ? 1 : 0);
        pose.hp += (S.climb > 0 ? 0.1 : -0.03) * ck;
      }
      if (S.actK > 0.001) actionPose(pose, S.act, S.actK, S.t, S.box);
      if (S.seatK > 0.005) { chair(pose); sit = S.seatK > 0.5; }
      if (key === 'foot' && S.seatK < 0.3) feet.apply(pose, S.x, S.z, S.h, dt, w, CONTACT.L, CONTACT.R, CONTACT.fzL, CONTACT.fzR, S.speed);
      else feet.reset();
    } else if (key === 'sit') { sitPose(pose, S.steer, S.t, S.rig, S.wheel, S.acc, S.lat); if (S.ped) (S.ped.horse ? horsePose : pedalPose)(pose, S.ped, S.rig); sit = true; }
    else { seq(pose); }
    layers(pose, dt, sit);
    if (S.bagK > 0.001 && (key === 'foot' || key === 'air')) bagPose(pose, S);
    inertia.apply(pose, dt);
    if (key === 'foot' && S.seatK < 0.05) fitHips(pose, S.moving);
    solver.solve(pose);
    return pose;
  }

  return {
    S, run, pose, speech, talker, gaze, fidget, feet,
    reset() { feet.reset(); inertia.reset(); lastKey = ''; prevSp = S.speed; acc = 0; },
    say(text, sec) { speech.say(text, sec); },
    hush() { speech.stop(); },
    blend(sec) { inertia.start(sec); }, // מעבר רך כשהתנוחה מתחלפת
    gesture(kind, sec) { if (!kind) { gKind = null; return true; } if (!isGesture(kind)) return false; if (kind === gShow && !gKind) gU = 0; gKind = kind; gUntil = Math.max(0.2, +sec || 1.5); return true; },
    phoneK: () => phk,
    talkK: () => tk,
  };
}
