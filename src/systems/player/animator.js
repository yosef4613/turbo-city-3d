// האנימציה של יוסף — בקוד: תנוחה = אובייקט שטוח של מספרים (אגן, גב, ראש, מטרות לכפות הרגליים, זוויות ידיים / מטרות IK).
// מחוללים: עמידה, הליכה/ריצה (מחזור צעד עם כף רגל נעולה בקרקע), אוויר, נחיתה, ישיבה בנהיגה.
// solve(): IK של שתי עצמות לרגליים (תמיד) ולידיים (כשיש מטרה) → סיבובים מקומיים לעצמות.
// מרחב הדמות: Y למעלה, מבט אל ‎-Z, ימין = ‎+X. הקרקע בגובה 0 (שורש הדמות).
import * as THREE from 'three';
import { JOINT, LEN, DIM } from './character.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t, 0, 1));

// ---------- תנוחה ----------
export const POSE_KEYS = [
  'hx', 'hy', 'hz', 'hp', 'hyaw', 'hr',
  'sp', 'sy', 'sr', 'cp', 'cy', 'cr', 'np', 'ny', 'nr', 'hdp', 'hdy', 'hdr',
  'lx', 'ly', 'lz', 'lp', 'lyaw', 'rx', 'ry', 'rz', 'rp', 'ryaw', 'kneeL', 'kneeR',
  'aLsp', 'aLab', 'aLtw', 'aLel', 'aLft', 'aLhp', 'aLhr',
  'aRsp', 'aRab', 'aRtw', 'aRel', 'aRft', 'aRhp', 'aRhr',
  'ikLw', 'ikLx', 'ikLy', 'ikLz', 'ikRw', 'ikRx', 'ikRy', 'ikRz', 'elbL', 'elbR',
];
export function newPose() {
  const p = {};
  for (const k of POSE_KEYS) p[k] = 0;
  return p;
}
export function blendInto(out, a, b, t) {
  for (const k of POSE_KEYS) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}
export function copyPose(out, a) { for (const k of POSE_KEYS) out[k] = a[k]; return out; }

const ANK = DIM.ankleY;
const FOOT_X = 0.105;

// עמידה: נשימה, העברת משקל קלה, ידיים רפויות, מבט קל לצדדים
export function idlePose(p, t) {
  const br = Math.sin(t * 1.55); // נשימה
  const sway = Math.sin(t * 0.37);
  p.hx = 0.012 * sway; p.hy = 0.935 + 0.002 * br; p.hz = 0.0; p.hp = 0.02; p.hyaw = 0.03 * sway; p.hr = -0.02 * sway;
  p.sp = 0.0 + 0.01 * br; p.sy = -0.015 * sway; p.sr = 0.012 * sway; p.cp = -0.02 - 0.012 * br; p.cy = 0; p.cr = 0.01 * sway;
  p.np = 0.02; p.ny = 0; p.nr = 0;
  p.hdp = -0.03 + 0.01 * Math.sin(t * 0.21); p.hdy = 0.18 * Math.sin(t * 0.13) * Math.sin(t * 0.29); p.hdr = 0.01 * sway;
  p.lx = -FOOT_X - 0.01; p.ly = ANK; p.lz = -0.035; p.lp = 0; p.lyaw = 0.13;
  p.rx = FOOT_X + 0.01; p.ry = ANK; p.rz = 0.025; p.rp = 0; p.ryaw = -0.15;
  p.kneeL = 0.05; p.kneeR = -0.05;
  for (const s of ['L', 'R']) {
    p[`a${s}sp`] = 0.06 + 0.012 * br; p[`a${s}ab`] = 0.13 + 0.006 * br; p[`a${s}tw`] = 0.1; p[`a${s}el`] = 0.24; p[`a${s}ft`] = 0.25;
    p[`a${s}hp`] = 0.12; p[`a${s}hr`] = 0.05;
  }
  p.ikLw = 0; p.ikRw = 0; p.elbL = 0; p.elbR = 0;
  return p;
}

// מחזור הצעד. phase 0..1 (רגל שמאל נוחתת ב-0, ימין ב-0.5), speed מ"ש, run 0..1, turn — מהירות סיבוב (לנטייה)
export const GAIT = {
  cycle: (speed, run) => lerp(0.5 + 0.6 * speed, 0.9 + 0.48 * speed, run),
  stance: (run) => lerp(0.58, 0.27, run),
};
function legCycle(ph, C, s, run, speed) {
  // מחזיר [z, y, pitch] של הקרסול. קדימה = ‎-Z.
  const roll = lerp(0.22, 0.1, run);
  const travel = Math.max(0.05, s * C - roll);
  const fwd = travel * lerp(0.43, 0.42, run); // הנחיתה קרובה יותר לגוף מההינתקות
  const back = travel - fwd;
  const lift = lerp(0.1, 0.3, run) * smooth(0.2, 1.4, speed);
  if (ph < s) {
    const q = ph / s;
    const z = -fwd + travel * q;
    // גלגול: עקב בנחיתה (אצבעות למעלה) → כף שטוחה → הרמת עקב
    const heel = lerp(0.28, 0.12, run) * (1 - smooth(0, 0.18, q));
    const toe = -lerp(0.55, 0.65, run) * smooth(0.55, 1, q);
    const y = ANK + 0.05 * Math.sin(heel) + 0.2 * Math.sin(-toe);
    return [z, y, heel + toe];
  }
  const q = (ph - s) / (1 - s);
  const e = ease(q);
  const z = back - travel * e;
  // בריצה העקב עולה גבוה מאחור (הברך מתקפלת)
  const arc = Math.pow(Math.sin(Math.PI * Math.min(1, q * lerp(1.0, 1.15, run))), lerp(1.1, 0.8, run));
  const y = ANK + 0.2 * Math.sin(lerp(0.55, 0.65, run)) * (1 - smooth(0, 0.35, q)) + lift * arc;
  const pitch = lerp(-lerp(0.55, 0.65, run), lerp(0.2, 0.05, run), smooth(0, 0.85, q));
  return [z, y, pitch];
}

export function gaitPose(p, phase, speed, run, turn, t) {
  const C = GAIT.cycle(speed, run), s = GAIT.stance(run);
  const pl = phase % 1, pr = (phase + 0.5) % 1;
  const [lz, ly, lp] = legCycle(pl, C, s, run, speed);
  const [rz, ry, rp] = legCycle(pr, C, s, run, speed);
  const k = smooth(0, 1.2, speed); // מעבר מעמידה
  const w2 = Math.cos(TAU * 2 * (phase - s / 2)); // פעמיים במחזור
  const c1 = Math.cos(TAU * phase); // 1 כשרגל שמאל קדימה
  // אגן
  p.hx = -0.018 * Math.sin(TAU * (phase - 0.1)) * (1 - run) * k;
  p.hy = lerp(0.93 - 0.02 * smooth(1.2, 2.4, speed) + 0.014 * w2, 0.87 - 0.03 * w2, run);
  p.hz = 0;
  p.hp = lerp(0.04, 0.2, run) * k;
  p.hyaw = -lerp(0.09, 0.07, run) * c1 * k;
  p.hr = 0.035 * Math.cos(TAU * 2 * phase) * (1 - run) * k - turn * 0.02 * speed;
  p.sp = lerp(0.0, 0.04, run); p.sy = lerp(0.05, 0.08, run) * c1 * k; p.sr = 0;
  p.cp = lerp(-0.02, 0.03, run) + 0.012 * w2 * run; p.cy = lerp(0.05, 0.12, run) * c1 * k; p.cr = -0.015 * Math.cos(TAU * 2 * phase) * k;
  p.np = 0; p.ny = -0.05 * c1 * k; p.nr = 0;
  p.hdp = -(p.hp + p.sp + p.cp) * 0.75; p.hdy = -0.03 * c1 * k; p.hdr = 0;
  // רגליים
  p.lx = -lerp(0.085, 0.07, run); p.ly = ly; p.lz = lz; p.lp = lp; p.lyaw = 0.06;
  p.rx = lerp(0.085, 0.07, run); p.ry = ry; p.rz = rz; p.rp = rp; p.ryaw = -0.06;
  p.kneeL = 0.05; p.kneeR = -0.05;
  // ידיים: מתנדנדות מול הרגל הנגדית
  const A = lerp(0.36, 0.55, run) * k;
  const armL = -Math.cos(TAU * (phase - 0.04)); // שמאל אחורה כשרגל שמאל קדימה
  for (const [sd, sw] of [['L', armL], ['R', -armL]]) {
    p[`a${sd}sp`] = 0.04 + A * sw * (sw > 0 ? 1 : 0.8) + 0.06 * run;
    p[`a${sd}ab`] = lerp(0.11, 0.2, run);
    p[`a${sd}tw`] = lerp(0.12, 0.35, run);
    p[`a${sd}el`] = lerp(0.28 + 0.22 * Math.max(0, sw) * k, 1.3 + 0.22 * sw, run);
    p[`a${sd}ft`] = lerp(0.25, 0.6, run);
    p[`a${sd}hp`] = lerp(0.12, 0.05, run); p[`a${sd}hr`] = lerp(0.05, 0.25, run);
  }
  p.ikLw = 0; p.ikRw = 0; p.elbL = 0; p.elbR = 0;
  return p;
}

// באוויר: vy (מ"ש, חיובי למעלה), tAir — זמן מאז הניתוק
export function airPose(p, vy, tAir, fwdSpeed) {
  const tuck = smooth(0.0, 0.22, tAir) * (1 - smooth(1.5, -1.5, vy) * 0.55);
  const reach = smooth(0.5, -3.5, vy); // לקראת נחיתה הרגליים נשלחות למטה
  p.hx = 0; p.hy = 0.94; p.hz = 0; p.hp = 0.1 + 0.08 * smooth(0, 5, fwdSpeed); p.hyaw = 0; p.hr = 0;
  p.sp = 0.05; p.sy = 0; p.sr = 0; p.cp = 0.0; p.cy = 0; p.cr = 0; p.np = 0; p.ny = 0; p.nr = 0;
  p.hdp = -0.12; p.hdy = 0; p.hdr = 0;
  const up = 0.24 * tuck * (1 - 0.6 * reach);
  p.lx = -0.1; p.ly = ANK + up + 0.06; p.lz = -0.16 * tuck - 0.05; p.lp = 0.1 - 0.35 * (1 - tuck); p.lyaw = 0.08;
  p.rx = 0.1; p.ry = ANK + up * 0.6 + 0.03; p.rz = 0.12 * tuck; p.rp = -0.2 - 0.3 * (1 - tuck); p.ryaw = -0.08;
  p.kneeL = 0.1; p.kneeR = -0.1;
  for (const s of ['L', 'R']) {
    p[`a${s}sp`] = 0.45 + 0.25 * tuck; p[`a${s}ab`] = 0.38 + 0.12 * reach; p[`a${s}tw`] = 0.2; p[`a${s}el`] = 0.65; p[`a${s}ft`] = 0.3;
    p[`a${s}hp`] = 0.1; p[`a${s}hr`] = 0.1;
  }
  p.ikLw = 0; p.ikRw = 0; p.elbL = 0; p.elbR = 0;
  return p;
}

// נחיתה: מוסיפים כיפוף (k 0..1) על התנוחה הקיימת
export function applyLanding(p, k) {
  if (k <= 0) return p;
  p.hy -= 0.2 * k; p.hp += 0.3 * k; p.cp += 0.08 * k; p.hdp -= 0.2 * k;
  p.lz -= 0.03 * k; p.rz += 0.03 * k; p.kneeL += 0.1 * k; p.kneeR -= 0.1 * k;
  for (const s of ['L', 'R']) { p[`a${s}sp`] += 0.35 * k; p[`a${s}ab`] += 0.15 * k; p[`a${s}el`] += 0.4 * k; }
  return p;
}

// ישיבה בנהיגה: השורש = רצפת הרכב, הירך בגובה hipH; ידיים על ההגה (IK). steer -1..1
export const SEAT = { hipH: 0.4, wheelY: 0.83, wheelZ: -0.4, wheelR: 0.185 };
export function sitPose(p, steer, t) {
  const br = Math.sin(t * 1.5);
  p.hx = 0; p.hy = SEAT.hipH + 0.02; p.hz = 0.02; p.hp = -0.32; p.hyaw = 0; p.hr = 0;
  p.sp = 0.12; p.sy = 0; p.sr = 0; p.cp = 0.08 + 0.008 * br; p.cy = 0; p.cr = 0;
  p.np = 0.06; p.ny = 0; p.nr = 0; p.hdp = 0.02; p.hdy = steer * 0.12; p.hdr = 0;
  p.lx = -0.13; p.ly = ANK + 0.03; p.lz = -0.74; p.lp = 0.35; p.lyaw = 0.1;
  p.rx = 0.12; p.ry = ANK + 0.05; p.rz = -0.76; p.rp = 0.45; p.ryaw = -0.05;
  p.kneeL = 0.12; p.kneeR = -0.12;
  for (const s of ['L', 'R']) {
    p[`a${s}sp`] = 0.9; p[`a${s}ab`] = 0.15; p[`a${s}tw`] = 0.2; p[`a${s}el`] = 0.6; p[`a${s}ft`] = 0.5; p[`a${s}hp`] = -0.1; p[`a${s}hr`] = 0.0;
  }
  // ההגה: 9 ו-3, מסתובב עם ההיגוי
  const a = steer * 1.15;
  const tilt = 0.42; // ההגה נוטה לכיוון הנהג
  const wheel = (ang) => {
    const lx = Math.sin(ang) * SEAT.wheelR, ly = Math.cos(ang) * SEAT.wheelR;
    return [lx, SEAT.wheelY + ly * Math.cos(tilt), SEAT.wheelZ + ly * Math.sin(tilt)];
  };
  const L = wheel(-Math.PI / 2 - a), R = wheel(Math.PI / 2 - a);
  p.ikLw = 1; p.ikLx = L[0] - 0.012; p.ikLy = L[1]; p.ikLz = L[2] + 0.035;
  p.ikRw = 1; p.ikRx = R[0] + 0.012; p.ikRy = R[1]; p.ikRz = R[2] + 0.035;
  p.elbL = -0.35; p.elbR = 0.35;
  p.aLhp = 0.0; p.aRhp = 0.0; p.aLhr = 0.35; p.aRhr = 0.35;
  return p;
}

// ---------- פותר: תנוחה → עצמות ----------
export function createSolver(char) {
  const b = char.bones;
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
  const eul = new THREE.Euler();
  const m4 = new THREE.Matrix4();
  const qH = new THREE.Quaternion(), qS = new THREE.Quaternion(), qC = new THREE.Quaternion(), qN = new THREE.Quaternion();
  const qT = new THREE.Quaternion(), qK = new THREE.Quaternion(), qF = new THREE.Quaternion(), qInv = new THREE.Quaternion();
  const qU = new THREE.Quaternion(), qL = new THREE.Quaternion(), qU2 = new THREE.Quaternion(), qL2 = new THREE.Quaternion();
  const pC = new THREE.Vector3(), pH = new THREE.Vector3(), pS = new THREE.Vector3();
  const off = (name) => {
    const j = JOINT[name], par = { hips: 'root', spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck',
      upperArmL: 'chest', upperArmR: 'chest', thighL: 'hips', thighR: 'hips' }[name];
    const pj = JOINT[par];
    return new THREE.Vector3(j[0] - pj[0], j[1] - pj[1], j[2] - pj[2]);
  };
  const OFF = { spine: off('spine'), chest: off('chest'), neck: off('neck'), head: off('head'), upperArmL: off('upperArmL'), upperArmR: off('upperArmR'), thighL: off('thighL'), thighR: off('thighR') };
  const qe = (q, x, y, z, order = 'YXZ') => q.setFromEuler(eul.set(x, y, z, order));
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();

  // IK של שתי עצמות: A (שורש), T (מטרה), אורכים, pole (כיוון המפרק האמצעי), zSign (+1: ה-Z המקומי לכיוון ה-pole)
  // מחזיר בסיסים למודל: qa (עליון), qb (תחתון)
  function twoBone(A, T, L1, L2, pole, zSign, qa, qb) {
    v1.subVectors(T, A);
    let d = v1.length();
    const dir = v1.multiplyScalar(1 / Math.max(1e-6, d));
    d = clamp(d, Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-4);
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    v2.copy(pole).addScaledVector(dir, -pole.dot(dir));
    if (v2.lengthSq() < 1e-8) v2.set(0, 0, -1).addScaledVector(dir, dir.z);
    v2.normalize();
    // המפרק האמצעי
    v3.copy(A).addScaledVector(dir, a).addScaledVector(v2, h);
    // עליון: Y = מהמפרק האמצעי אל השורש
    Y.subVectors(A, v3).normalize();
    Z.copy(v2).addScaledVector(Y, -v2.dot(Y)).normalize().multiplyScalar(zSign);
    X.crossVectors(Y, Z).normalize();
    Z.crossVectors(X, Y);
    qa.setFromRotationMatrix(m4.makeBasis(X, Y, Z));
    // תחתון: אותו ציר ציר (X), Y = מהקצה אל המפרק
    v4.copy(A).addScaledVector(dir, d);
    Y.subVectors(v3, v4).normalize();
    Z.crossVectors(X, Y).normalize();
    qb.setFromRotationMatrix(m4.makeBasis(X, Y, Z));
  }

  const pole = new THREE.Vector3(), tgt = new THREE.Vector3(), hip = new THREE.Vector3();
  const qYaw = new THREE.Quaternion();

  function solve(p) {
    // אגן
    qe(qH, -p.hp, p.hyaw, p.hr);
    b.hips.position.set(p.hx, p.hy, p.hz);
    b.hips.quaternion.copy(qH);
    pH.set(p.hx, p.hy, p.hz);
    // גב → חזה → צוואר → ראש
    qe(qS, -p.sp, p.sy, p.sr); b.spine.quaternion.copy(qS);
    qe(qC, -p.cp, p.cy, p.cr); b.chest.quaternion.copy(qC);
    qe(qN, -p.np, p.ny, p.nr); b.neck.quaternion.copy(qN);
    qe(qF, -p.hdp, p.hdy, p.hdr); b.head.quaternion.copy(qF);
    // מיקום וסיבוב החזה במרחב הדמות
    const qSm = qS.premultiply(qH); // qH*qS
    pS.copy(OFF.spine).applyQuaternion(qH).add(pH);
    const qCm = qC.premultiply(qSm);
    pC.copy(OFF.chest).applyQuaternion(qSm).add(pS);

    // רגליים
    for (const side of ['L', 'R']) {
      const sx = side === 'L' ? -1 : 1;
      hip.copy(OFF['thigh' + side]).applyQuaternion(qH).add(pH);
      tgt.set(p[side === 'L' ? 'lx' : 'rx'], p[side === 'L' ? 'ly' : 'ry'], p[side === 'L' ? 'lz' : 'rz']);
      const kb = p['knee' + side];
      qYaw.setFromAxisAngle(Y.set(0, 1, 0), p.hyaw * 0.5 + kb);
      pole.set(0, 0, -1).applyQuaternion(qYaw);
      pole.y += 0.9 * smooth(-0.05, -0.3, p.hp); // בישיבה הברכיים מצביעות למעלה־קדימה
      twoBone(hip, tgt, LEN.thigh, LEN.shin, pole, -1, qT, qK);
      // לוקלי
      qInv.copy(qH).invert();
      b['thigh' + side].quaternion.copy(qT).premultiply(qInv);
      qInv.copy(qT).invert();
      b['shin' + side].quaternion.copy(qK).premultiply(qInv);
      // כף הרגל: כיוון הגוף + סטייה, ונטייה
      const fy = p[side === 'L' ? 'lyaw' : 'ryaw'], fp = p[side === 'L' ? 'lp' : 'rp'];
      qe(qF, fp, p.hyaw * 0.4 + fy, 0, 'YXZ');
      qInv.copy(qK).invert();
      b['foot' + side].quaternion.copy(qF).premultiply(qInv);
    }

    // ידיים: FK, ואם יש משקל IK — מיזוג אל הפתרון
    for (const side of ['L', 'R']) {
      const sx = side === 'L' ? -1 : 1;
      const k = 'a' + side;
      qe(qU, p[k + 'sp'], p[k + 'tw'] * -sx, p[k + 'ab'] * sx, 'XZY');
      qe(qL, p[k + 'el'], p[k + 'ft'] * -sx * 0.5, 0, 'XYZ');
      const w = p['ik' + side + 'w'];
      if (w > 0.001) {
        // FK במרחב הדמות
        const qUm = qU.clone().premultiply(qCm);
        const qLm = qL.clone().premultiply(qUm);
        pS.copy(OFF['upperArm' + side]).applyQuaternion(qCm).add(pC);
        tgt.set(p['ik' + side + 'x'], p['ik' + side + 'y'], p['ik' + side + 'z']);
        // המרפק: אחורה, מעט החוצה ולמטה (+ הטיה)
        const eb = p['elb' + side];
        pole.set(sx * (0.45 + Math.abs(eb)), -0.55, 0.7).normalize();
        twoBone(pS, tgt, LEN.upperArm, LEN.foreArm, pole, 1, qU2, qL2);
        qUm.slerp(qU2, w); qLm.slerp(qL2, w);
        qInv.copy(qCm).invert();
        qU.copy(qUm).premultiply(qInv);
        qInv.copy(qUm).invert();
        qL.copy(qLm).premultiply(qInv);
      }
      b['upperArm' + side].quaternion.copy(qU);
      b['foreArm' + side].quaternion.copy(qL);
      qe(qF, p[k + 'hp'], 0, p[k + 'hr'] * sx, 'XYZ');
      b['hand' + side].quaternion.copy(qF);
    }
  }
  return { solve };
}
