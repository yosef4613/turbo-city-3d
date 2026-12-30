// האנימציה של יוסף (ושל דמויות הסיפור) — בקוד: תנוחה = אובייקט שטוח של מספרים (אגן, גב, ראש, מטרות לכפות הרגליים,
// זוויות ידיים / מטרות IK, כיוון כף היד, אצבעות, עיניים ופה).
// מחוללים: עמידה, הליכה/ריצה, אוויר, נחיתה, ישיבה בנהיגה. ‏solve(): IK של שתי עצמות → סיבובים מקומיים לעצמות.
// ההליכה: כף הרגל הנושאת נעולה בקרקע ומתגלגלת עקב → כף → בוהן; גובה האגן יוצא מהרגל הנושאת (מטוטלת הפוכה: גבוה
// באמצע הדריכה, נמוך בנחיתה); המסלול באוויר חלק גם במהירות (Hermite), והקרסול בתנופה נגזר מזווית השוק.
// מרחב הדמות: Y למעלה, מבט אל ‎-Z, ימין = ‎+X. הקרקע בגובה 0 (שורש הדמות). בלי הקצאות בכל פריים.
import * as THREE from 'three';
import { JOINT, LEN, DIM } from './character.js';
import { newPose, POSE_KEYS, copyPose, lerpPose } from './pose_ops.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h); };

// ---------- תנוחה ----------
// aL*/aR* — זוויות היד (FK): sp כתף קדימה · ab הרחקה · tw סיבוב הזרוע · el מרפק · ft סיבוב האמה · hp/hr שורש כף היד · hy הטיית כף (פרונציה)
// ik* — מטרת שורש כף היד ומשקל · hL*/hR* — כיוון כף היד במרחב הדמות: w משקל, f כיוון האצבעות, n כיוון כף היד (מוכפלים במשקל — כך מיזוג לינארי נכון)
// fL*/fR* — אצבעות: c כיפוף, t אגודל, p אצבע מורה ישרה · gzy/gzp — עיניים · brw גבות · mth פה · blk עפעפיים
export { newPose, POSE_KEYS, copyPose };

// שמות השדות לכל צד — מוכנים מראש (בלי חיבור מחרוזות בכל פריים)
const sideKeys = (s) => {
  const l = s === 'L' ? 'l' : 'r';
  return {
    s, sx: s === 'L' ? -1 : 1, sp: `a${s}sp`, ab: `a${s}ab`, tw: `a${s}tw`, el: `a${s}el`, ft: `a${s}ft`, hp: `a${s}hp`, hr: `a${s}hr`, hy: `a${s}hy`,
    w: `ik${s}w`, x: `ik${s}x`, y: `ik${s}y`, z: `ik${s}z`, elb: `elb${s}`,
    ow: `h${s}w`, fx: `h${s}fx`, fy: `h${s}fy`, fz: `h${s}fz`, nx: `h${s}nx`, ny: `h${s}ny`, nz: `h${s}nz`,
    c: `f${s}c`, t: `f${s}t`, p: `f${s}p`,
    gx: l + 'x', gy: l + 'y', gz: l + 'z', gp: l + 'p', gyaw: l + 'yaw', knee: `knee${s}`,
    upperArm: 'upperArm' + s, foreArm: 'foreArm' + s, hand: 'hand' + s, thigh: 'thigh' + s, shin: 'shin' + s, foot: 'foot' + s,
  };
};
export const KL = sideKeys('L'), KR = sideKeys('R');

// מיזוג שתי תנוחות. מטרות ה-IK ממוזגות לפי המשקל שלהן (תנוחה בלי IK לא "מושכת" את היד אל הראשית)
export function blendInto(out, a, b, t) {
  const aLw = a.ikLw * (1 - t), bLw = b.ikLw * t, aRw = a.ikRw * (1 - t), bRw = b.ikRw * t;
  const sL = aLw + bLw, sR = aRw + bRw;
  const kL = sL > 1e-6 ? bLw / sL : t, kR = sR > 1e-6 ? bRw / sR : t;
  const lx = a.ikLx + (b.ikLx - a.ikLx) * kL, ly = a.ikLy + (b.ikLy - a.ikLy) * kL, lz = a.ikLz + (b.ikLz - a.ikLz) * kL;
  const rx = a.ikRx + (b.ikRx - a.ikRx) * kR, ry = a.ikRy + (b.ikRy - a.ikRy) * kR, rz = a.ikRz + (b.ikRz - a.ikRz) * kR;
  lerpPose(out, a, b, t);
  out.ikLx = lx; out.ikLy = ly; out.ikLz = lz; out.ikRx = rx; out.ikRy = ry; out.ikRz = rz;
  return out;
}

// ---------- ידיים: עזרי מטרה ----------
// מוסיף מטרת IK במשקל k מעל מה שיש (K — KL או KR)
export function putHand(p, K, k, x, y, z, elb) {
  if (k <= 0) return;
  const w0 = p[K.w] * (1 - k), wn = w0 + k;
  p[K.x] = (p[K.x] * w0 + x * k) / wn; p[K.y] = (p[K.y] * w0 + y * k) / wn; p[K.z] = (p[K.z] * w0 + z * k) / wn;
  p[K.w] = wn;
  if (elb !== undefined) p[K.elb] = lerp(p[K.elb], elb, k);
}
// כיוון כף היד: f — לאן האצבעות, n — לאן הכף פונה (מרחב הדמות, לא חייבים להיות מנורמלים)
export function aimHand(p, K, k, fx, fy, fz, nx, ny, nz) {
  if (k <= 0) return;
  const j = 1 - k;
  p[K.ow] = p[K.ow] * j + k;
  p[K.fx] = p[K.fx] * j + fx * k; p[K.fy] = p[K.fy] * j + fy * k; p[K.fz] = p[K.fz] * j + fz * k;
  p[K.nx] = p[K.nx] * j + nx * k; p[K.ny] = p[K.ny] * j + ny * k; p[K.nz] = p[K.nz] * j + nz * k;
}
export function fingers(p, K, k, curl, thumb, point) {
  p[K.c] = lerp(p[K.c], curl, k); p[K.t] = lerp(p[K.t], thumb, k); p[K.p] = lerp(p[K.p], point || 0, k);
}
// אחיזה במוט: G — הנקודה על המוט, f — כיוון האצבעות (סביב המוט), t — כיוון האגודל לאורך המוט. כף היד עוטפת את המוט
export const GRIP_F = 0.082, GRIP_N = 0.024;
export function gripBar(p, K, k, gx, gy, gz, fx, fy, fz, tx, ty, tz, curl, elb) {
  const s = K.sx < 0 ? 1 : -1; // שמאל: n = f×t · ימין: n = t×f
  const nx = (fy * tz - fz * ty) * s, ny = (fz * tx - fx * tz) * s, nz = (fx * ty - fy * tx) * s;
  putHand(p, K, k, gx - fx * GRIP_F - nx * GRIP_N, gy - fy * GRIP_F - ny * GRIP_N, gz - fz * GRIP_F - nz * GRIP_N, elb);
  aimHand(p, K, k, fx, fy, fz, nx, ny, nz);
  fingers(p, K, k, curl, 0.75, 0);
}

const ANK = DIM.ankleY;
const FOOT_X = 0.105;
const HIP_DROP = DIM.hipsY - DIM.thighY; // מפרק הירך מתחת לעצם האגן
const LEG = LEN.thigh + LEN.shin;

// רעש צעדים חלק ודטרמיניסטי: ערך חדש כל period שניות, מעבר רך של tr שניות. מחזיר ‎-1..1
export function stepNoise(t, period, tr, seed) {
  const i = Math.floor(t / period), f = t - i * period;
  const h = (n) => { const x = Math.sin((n + seed * 17.13) * 127.1) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  return lerp(h(i - 1), h(i), smooth(0, tr, f));
}

// נשימה: שאיפה קצרה יותר מהנשיפה (‎-1..1)
export const breath = (t) => Math.sin(t * 1.55 + 0.35 * Math.sin(t * 1.55));

// יד רפויה לצד הגוף
function restArm(p, K, br) {
  p[K.sp] = 0.05; p[K.ab] = 0.115 + 0.012 * br; p[K.tw] = 0.14; p[K.el] = 0.2; p[K.ft] = 0.3;
  p[K.hp] = 0.1; p[K.hr] = 0.0; p[K.hy] = 0.42;
  p[K.w] = 0; p[K.x] = 0; p[K.y] = 0; p[K.z] = 0; p[K.elb] = 0;
  p[K.ow] = p[K.fx] = p[K.fy] = p[K.fz] = p[K.nx] = p[K.ny] = p[K.nz] = 0;
  p[K.c] = 0.36; p[K.t] = 0.3; p[K.p] = 0;
}
function calmFace(p) { p.gzy = 0; p.gzp = 0; p.brw = 0; p.mth = 0; p.blk = 0; }

// עמידה: נשימה בחזה ובכתפיים, משקל על רגל אחת (העברה איטית), מבט קל. shift ‎-1..1: על איזו רגל עומדים (ברירת המחדל — לפי הזמן)
export function idlePose(p, t, shift) {
  const br = breath(t);
  if (shift === undefined) shift = stepNoise(t, 7.5, 1.6, 3) * 0.9;
  const aS = Math.abs(shift), sway = Math.sin(t * 0.61) * 0.5 + Math.sin(t * 0.37) * 0.5;
  p.hx = 0.034 * shift + 0.004 * sway; p.hy = 0.9495 - 0.002 * aS + 0.0005 * br; p.hz = 0.004 * Math.sin(t * 0.47); p.hp = 0.015; p.hyaw = 0.05 * shift; p.hr = 0.055 * shift;
  p.sp = 0.01 - 0.008 * br; p.sy = -0.03 * shift; p.sr = -0.045 * shift; p.cp = -0.025 - 0.022 * br; p.cy = -0.01 * shift; p.cr = -0.03 * shift;
  p.np = 0.03 + 0.012 * br; p.ny = 0; p.nr = 0.01 * shift;
  p.hdp = -0.01 + 0.012 * br + 0.012 * Math.sin(t * 0.21); p.hdy = 0; p.hdr = 0.01 * shift + 0.008 * sway;
  // הרגל החופשית מעט קדימה והחוצה, הברך רכה
  const fL = Math.max(0, shift), fR = Math.max(0, -shift);
  p.lx = -FOOT_X - 0.012 * fL; p.ly = ANK; p.lz = -0.02 - 0.055 * fL; p.lp = 0; p.lyaw = 0.13 + 0.09 * fL;
  p.rx = FOOT_X + 0.012 * fR; p.ry = ANK; p.rz = 0.015 - 0.055 * fR; p.rp = 0; p.ryaw = -0.14 - 0.09 * fR;
  p.kneeL = 0.07 + 0.06 * fL; p.kneeR = -0.07 - 0.06 * fR;
  restArm(p, KL, br); restArm(p, KR, br);
  p.aRel = 0.24; p.aRsp = 0.07; p.aLsp += 0.012 * sway; p.aRsp += 0.012 * sway;
  // הכתפיים עולות מעט בשאיפה (המרפקים מתרחקים, האמות נגררות)
  p.aLel += 0.015 * br; p.aRel += 0.015 * br;
  calmFace(p);
  return p;
}

// ---------- הליכה וריצה ----------
// phase 0..1 (רגל שמאל נוחתת ב-0, ימין ב-0.5), speed מ"ש, run 0..1, turn — מהירות סיבוב
export const GAIT = {
  cycle: (speed, run) => lerp(0.5 + 0.535 * speed, 0.95 + 0.45 * speed, run),
  stance: (run, speed = 2) => lerp(0.605 - 0.022 * speed, clamp(0.4 - 0.026 * speed, 0.235, 0.36), run),
};
// תוצאות ביניים (מודול) — רגל אחת: z, y של הקרסול, pitch, fz — מיקום "כף שטוחה" (לנעילה), con — מגע 0/1
const lg = { z: 0, y: 0, p: 0, fz: 0, q: 0, st: false, z0: 0, y0: 0, p0: 0, y1: 0, z1: 0, p1: 0 };
const HEEL = 0.062;
let _z = 0, _y = 0, _p = 0;
// הדריכה: q 0..1. הכף ננעלת לקרקע (zf נע במהירות הגוף), והקרסול נגזר מגלגול סביב העקב ואז סביב הבוהן
function stanceAt(q, fwd, travel, run) {
  const zf = -fwd + travel * q;
  const heel = lerp(0.36, 0.1, run) * (1 - smooth(0, lerp(0.2, 0.14, run), q));
  const r = smooth(lerp(0.5, 0.38, run), lerp(1.05, 1.08, run), q);
  const toe = lerp(0.98 * r * r, 1.12 * r * (0.55 + 0.45 * r), run);
  if (toe <= heel) {
    const s = Math.sin(heel), c = Math.cos(heel);
    _p = heel; _y = ANK * c + HEEL * s; _z = zf + HEEL + ANK * s - HEEL * c;
  } else {
    const th = heel - toe, s = Math.sin(th), c = Math.cos(th);
    const pv = lerp(0.145, 0.185, smooth(0.1, 0.7, toe));
    _p = th; _y = ANK * c - pv * s; _z = zf - pv + ANK * s + pv * c;
  }
}
const herm = (a, ma, b, mb, q) => { const q2 = q * q, q3 = q2 * q; return a * (2 * q3 - 3 * q2 + 1) + ma * (q3 - 2 * q2 + q) + b * (3 * q2 - 2 * q3) + mb * (q3 - q2); };
function legAt(ph, C, s, run, speed, o) {
  const travel = s * C;
  const fwd = travel * lerp(0.385, 0.34, run) - 0.01;
  o.fz = -fwd + travel * Math.min(1, ph / s);
  if (ph < s) { stanceAt(ph / s, fwd, travel, run); o.z = _z; o.y = _y; o.p = _p; o.st = true; o.q = ph / s; return; }
  const q = (ph - s) / (1 - s), T = (1 - s) / s;
  stanceAt(0.96, fwd, travel, run); const z9 = _z, y9 = _y;
  stanceAt(1, fwd, travel, run); const z0 = _z, y0 = _y; o.p0 = _p; o.z0 = z0; o.y0 = y0;
  const vz0 = ((z0 - z9) / 0.04) * T, vy0 = ((y0 - y9) / 0.04) * T;
  stanceAt(0, fwd, travel, run); const z1 = _z, y1 = _y; o.p1 = _p; o.z1 = z1; o.y1 = y1;
  o.st = false; o.q = q;
  // קדימה: ממשיכים מעט אחורה בניתוק, מאיצים, ולפני הנחיתה הכף חוזרת לאחור (כמעט במהירות הקרקע)
  o.z = herm(z0, vz0 * 0.55, z1, travel * T * lerp(0.35, 0.6, run), q);
  // גובה: בהליכה הבוהן עוברת סנטימטרים מעל הקרקע; בריצה העקב מתקפל אל הישבן
  const k = smooth(0.1, 1.2, speed);
  const H = lerp(0.036 * k, 0.05 + 0.034 * Math.min(6.4, speed), run);
  const qq = Math.pow(q, lerp(0.8, 0.86, run)), b = Math.sin(Math.PI * qq);
  o.y = herm(y0, Math.min(vy0, 0.5) * 0.75 * k, y1, -lerp(0.1, 0.12, run), q) + H * Math.pow(b, lerp(1.3, 1.25, run));
}
// זווית השוק (חיובי = הקרסול מאחורי הברך) לפי גובה האגן
function shinAngle(z, y, hy) {
  const dy = hy - HIP_DROP - y, d = clamp(Math.hypot(z, dy), 0.1, LEG - 0.002);
  return Math.atan2(z, dy) + Math.acos(clamp((LEN.shin * LEN.shin + d * d - LEN.thigh * LEN.thigh) / (2 * LEN.shin * d), -1, 1));
}
const legL = { ...lg }, legR = { ...lg };
function swingPitch(o, hy, run) {
  if (o.st) return;
  const a0 = o.p0 + shinAngle(o.z0, o.y0, hy), a1 = o.p1 + shinAngle(o.z1, o.y1, hy);
  const a = lerp(a0, a1, smooth(0, 0.7, o.q)) - lerp(0.02, 0.22, run) * Math.sin(Math.PI * o.q);
  o.p = a - shinAngle(o.z, o.y, hy);
}
// האם הרגליים במגע (לנעילת כפות הרגליים — feet.js): ממולא בכל gaitPose
export const CONTACT = { L: 1, R: 1, fzL: 0, fzR: 0 };

// old 0..1 — הליכת זקן: צעדים קצרים ותכופים, פחות תנופה, ברכיים רכות (הקורא מקדם את phase לפי אותו מחזור — oldCycle)
export const oldCycle = (old) => 1 - 0.24 * old;
export function gaitPose(p, phase, speed, run, turn, t, old = 0) {
  const C = GAIT.cycle(speed, run) * oldCycle(old), s = GAIT.stance(run, speed);
  phase -= Math.floor(phase);
  legAt(phase, C, s, run, speed, legL);
  legAt((phase + 0.5) % 1, C, s, run, speed, legR);
  const k = smooth(0, 1.2, speed), kv = smooth(0.4, 2.4, speed); // מעבר מעמידה · נמרצות
  // האגן: הגובה הרצוי, מוגבל במה שהרגליים מגיעות אליו (ברך כמעט ישרה בנחיתה ובדחיפה)
  const mid = Math.cos(TAU * 2 * (phase - s / 2)); // 1 באמצע הדריכה
  const wantY = lerp(0.941 - 0.004 * kv + 0.012 * k * mid, 0.9 - 0.026 * mid - 0.004 * Math.max(0, speed - 5), run);
  const LM = lerp(0.842, 0.83, run) - 0.012 * old;
  const rL = legL.y + Math.sqrt(Math.max(0.09, LM * LM - legL.z * legL.z)) + HIP_DROP;
  const rR = legR.y + Math.sqrt(Math.max(0.09, LM * LM - legR.z * legR.z)) + HIP_DROP;
  p.hy = smin(wantY, smin(rL, rR, 0.012), 0.02);
  swingPitch(legL, p.hy, run); swingPitch(legR, p.hy, run);
  CONTACT.L = legL.st ? 1 : 0; CONTACT.R = legR.st ? 1 : 0; CONTACT.fzL = legL.fz; CONTACT.fzR = legR.fz;

  const c1 = Math.cos(TAU * phase); // 1 כשרגל שמאל קדימה
  // המשקל עובר אל הרגל הנושאת, והאגן יורד בצד הרגל שבאוויר
  const side = Math.sin(TAU * (phase - s / 2 + 0.25)); // 1 באמצע הדריכה של שמאל
  p.hx = -lerp(0.026, 0.012, run) * side * k;
  p.hz = 0;
  p.hp = lerp(0.02 + 0.035 * kv, 0.13, run) * k + 0.02 * run * mid;
  p.hyaw = -lerp(0.1 + 0.05 * kv, 0.16, run) * c1 * k;
  const list = Math.sin(TAU * (phase - s / 2 + 0.29));
  p.hr = -lerp(0.05 + 0.028 * kv, 0.075, run) * list * k;
  // הגב: החזה מסתובב נגד האגן, הכתפיים מתיישרות
  const c2 = Math.cos(TAU * (phase - 0.03));
  const B = lerp(0.2 + 0.11 * kv, 0.42, run) * k;
  p.sp = lerp(0.005, 0.05, run); p.sy = B * 0.45 * c2; p.sr = -p.hr * 0.75 - 0.012 * side * k;
  p.cp = lerp(-0.03, 0.03, run) - 0.014 * mid * run; p.cy = B * 0.55 * c2; p.cr = -p.hr * 0.55 - 0.014 * side * k;
  // ראש יציב: מבטל את הסיבוב, ההטיה והגלגול של הגוף
  const ty = p.hyaw + p.sy + p.cy, tr = p.hr + p.sr + p.cr, tp = p.hp + p.sp + p.cp;
  p.np = 0.03 + 0.03 * run; p.ny = -ty * 0.45; p.nr = -tr * 0.4;
  p.hdp = -(tp + p.np) * 0.86 + 0.01 * mid * k; p.hdy = -ty * 0.5; p.hdr = -tr * 0.5;
  // רגליים
  const w = lerp(0.078, 0.05, run);
  p.lx = -w - (legL.st ? 0 : 0.014 * Math.sin(Math.PI * legL.q)); p.ly = legL.y; p.lz = legL.z; p.lp = legL.p; p.lyaw = 0.1 - 0.05 * run + p.hyaw * 0.25;
  p.rx = w + (legR.st ? 0 : 0.014 * Math.sin(Math.PI * legR.q)); p.ry = legR.y; p.rz = legR.z; p.rp = legR.p; p.ryaw = -0.1 + 0.05 * run + p.hyaw * 0.25;
  p.kneeL = 0.03; p.kneeR = -0.03;
  const ak = k * (1 - 0.4 * old);
  gaitArm(p, KL, phase, run, ak, kv); gaitArm(p, KR, phase + 0.5, run, ak, kv);
  calmFace(p);
  return p;
}
// יד בהליכה: מול הרגל הנגדית; האמה מפגרת אחרי הזרוע, והכף אחרי האמה
function gaitArm(p, K, ph, run, k, kv) {
  const sw = -Math.cos(TAU * (ph - 0.035)), sE = -Math.cos(TAU * (ph - 0.12)), sH = -Math.cos(TAU * (ph - 0.2));
  const A = lerp(0.23 + 0.14 * kv, 0.62, run) * k;
  p[K.sp] = lerp(-0.01, -0.2, run) + A * sw;
  p[K.ab] = lerp(0.1, 0.17 - 0.05 * sw, run);
  p[K.tw] = lerp(0.16 + 0.1 * k * Math.max(0, sw), 0.42 + 0.16 * sw, run);
  p[K.el] = lerp(0.2 + 0.05 * kv + (0.16 + 0.12 * kv) * k * (0.5 + 0.5 * sE), 1.66 + 0.38 * sE, run);
  p[K.ft] = lerp(0.3, 0.35, run);
  p[K.hp] = lerp(0.06 - 0.16 * k * (sw - sH), 0.02 - 0.1 * (sw - sH), run);
  p[K.hr] = lerp(0.0, 0.03, run);
  p[K.hy] = lerp(0.45, 0.1, run);
  p[K.w] = 0; p[K.x] = 0; p[K.y] = 0; p[K.z] = 0; p[K.elb] = 0;
  p[K.ow] = p[K.fx] = p[K.fy] = p[K.fz] = p[K.nx] = p[K.ny] = p[K.nz] = 0;
  p[K.c] = lerp(0.38, 0.68, run); p[K.t] = lerp(0.3, 0.55, run); p[K.p] = 0;
}

// באוויר: vy (מ"ש, חיובי למעלה), tAir — זמן מאז הניתוק
export function airPose(p, vy, tAir, fwdSpeed) {
  const tuck = smooth(0.0, 0.22, tAir) * (1 - smooth(1.5, -1.5, vy) * 0.55);
  const reach = smooth(0.5, -3.5, vy); // לקראת נחיתה הרגליים נשלחות למטה
  const run = smooth(1, 5, fwdSpeed);
  p.hx = 0; p.hy = 0.94; p.hz = 0; p.hp = 0.1 + 0.08 * run; p.hyaw = 0; p.hr = 0;
  p.sp = 0.05; p.sy = 0; p.sr = 0; p.cp = 0.0; p.cy = 0; p.cr = 0; p.np = 0.03; p.ny = 0; p.nr = 0;
  p.hdp = -0.14; p.hdy = 0; p.hdr = 0;
  const up = 0.24 * tuck * (1 - 0.6 * reach);
  // בריצה — צעד פתוח (רגל מובילה קדימה, השנייה נשארת מאחור)
  p.lx = -0.1; p.ly = ANK + up + 0.05; p.lz = -0.16 * tuck - 0.05 - 0.16 * run * (1 - 0.4 * reach); p.lp = 0.1 - 0.35 * (1 - tuck) + 0.1 * reach; p.lyaw = 0.08;
  p.rx = 0.1; p.ry = ANK + up * (0.6 + 0.3 * run) + 0.03; p.rz = 0.12 * tuck + 0.26 * run * (1 - 0.5 * reach); p.rp = (-0.2 - 0.3 * (1 - tuck) - 0.5 * run) * (1 - 0.7 * reach); p.ryaw = -0.08;
  p.kneeL = 0.1; p.kneeR = -0.1;
  restArm(p, KL, 0); restArm(p, KR, 0);
  p.aLsp = 0.35 + 0.2 * tuck - 0.75 * run; p.aRsp = 0.35 + 0.2 * tuck + 0.25 * run;
  p.aLab = p.aRab = 0.34 + 0.16 * reach; p.aLtw = p.aRtw = 0.2; p.aLel = 0.7 + 0.4 * run; p.aRel = 0.75 + 0.6 * run; p.aLhy = p.aRhy = 0.5;
  p.fLc = p.fRc = 0.3; p.fLt = p.fRt = 0.2;
  calmFace(p);
  return p;
}

// נחיתה: מוסיפים כיפוף (k 0..1) על התנוחה הקיימת
export function applyLanding(p, k) {
  if (k <= 0) return p;
  p.hy -= 0.19 * k; p.hp += 0.3 * k; p.sp += 0.06 * k; p.cp += 0.08 * k; p.hdp -= 0.3 * k;
  p.lz -= 0.03 * k; p.rz += 0.03 * k; p.kneeL += 0.12 * k; p.kneeR -= 0.12 * k;
  p.aLsp += 0.3 * k; p.aRsp += 0.3 * k; p.aLab += 0.2 * k; p.aRab += 0.2 * k; p.aLel += 0.45 * k; p.aRel += 0.45 * k;
  return p;
}

// ---------- ישיבה בנהיגה ----------
// השורש = רצפת הרכב, הירך בגובה hipH. ההגה נוטה מהנהג והלאה (החלק העליון קרוב לשמשה) — כמו mesh_cabin.js
export const SEAT = { hipH: 0.4, wheelY: 0.8, wheelZ: -0.42, wheelR: 0.185, tilt: 0.45 };
// rig — לפי הדגם: {hipY, hipZ, rec (הטיית המשענת), wx, wy, wz, R, tilt} יחסית לשורש; bar — כידון (דו־גלגלי) במקום הגה: {y, z, hw}
const DEF_RIG = { hipY: SEAT.hipH + 0.02, hipZ: 0.02, rec: 0.2, wx: 0, wy: SEAT.wheelY, wz: SEAT.wheelZ, R: SEAT.wheelR, tilt: SEAT.tilt, bar: null, thick: 0.016 };
// כמה היד הסתובבה עם החישוק אחרי x רדיאנים, אם היא מחליפה אחיזה אחרי lim ואז כל STEP רדיאנים (_lift — היד באוויר 0..1)
const STEP = 1.45;
let _lift = 0;
function regrip(x, lim) {
  let n = 0; _lift = 0;
  for (let e = lim; e < x; e += STEP) { const u = clamp((x - e) / 0.45, 0, 1); n += u * u * (3 - 2 * u); _lift = Math.max(_lift, Math.sin(Math.PI * u)); }
  return x - n * STEP;
}
// יד על ההגה: a — סיבוב ההגה (חיובי = ימינה, עם השעון מבעיני הנהג), הבית של היד: שמאל ב-9 ורבע, ימין ב-3 פחות רבע.
// בסיבוב גדול היד עוזבת, חוזרת ואוחזת מחדש — כל יד בתורה, כך שתמיד יש יד על ההגה
function wheelHand(p, K, a, r) {
  const m = a * K.sx; // חיובי: היד הזו יורדת (מושכת), שלילי: עולה (דוחפת)
  const off = m >= 0 ? -regrip(m, 0.8) : regrip(-m, 1.25), lift = _lift;
  // הזווית על החישוק: 0 = 3 השעה, 90° = 12. ימין: 0.22 + off; שמאל — מראה
  const th = 0.22 + off, ang = K.sx > 0 ? th : Math.PI - th;
  const ca = Math.cos(ang), sa = Math.sin(ang), ct = Math.cos(r.tilt), st = Math.sin(r.tilt);
  // רדיאלי החוצה · משיק (לכיוון האגודל, "למעלה") · נורמל אל הנהג
  const rx = ca, ry = sa * ct, rz = -sa * st;
  const tx = -sa * K.sx, ty = ca * ct * K.sx, tz = -ca * st * K.sx;
  const Nx = 0, Ny = st, Nz = ct;
  // האצבעות: מעבר לחישוק ופנימה אל מרכז ההגה
  const fI = 0.15, fN = 0.9887;
  const fx = -rx * fI - Nx * fN, fy = -ry * fI - Ny * fN, fz = -rz * fI - Nz * fN;
  const R = r.R + 0.004, up = 0.004 + 0.055 * lift;
  gripFull(p, K, r.wx + rx * R + Nx * up, r.wy + ry * R + Ny * up, r.wz + rz * R + Nz * up, fx, fy, fz, tx, ty, tz, lerp(0.8, 0.3, lift), K.sx * 0.12);
}
// כמו gripBar במשקל 1 על יד במנוחה (driveArm) — כל שדה בשמו, בלי p[K.x]: הנהג מחושב בכל פריים
function gripFull(p, K, gx, gy, gz, fx, fy, fz, tx, ty, tz, curl, elb) {
  const s = K.sx < 0 ? 1 : -1;
  const nx = (fy * tz - fz * ty) * s, ny = (fz * tx - fx * tz) * s, nz = (fx * ty - fy * tx) * s;
  const x = gx - fx * GRIP_F - nx * GRIP_N, y = gy - fy * GRIP_F - ny * GRIP_N, z = gz - fz * GRIP_F - nz * GRIP_N;
  if (K.sx < 0) {
    p.ikLw = 1; p.ikLx = x; p.ikLy = y; p.ikLz = z; p.elbL = elb; p.hLw = 1; p.hLfx = fx; p.hLfy = fy; p.hLfz = fz; p.hLnx = nx; p.hLny = ny; p.hLnz = nz; p.fLc = curl; p.fLt = 0.75; p.fLp = 0;
  } else {
    p.ikRw = 1; p.ikRx = x; p.ikRy = y; p.ikRz = z; p.elbR = elb; p.hRw = 1; p.hRfx = fx; p.hRfy = fy; p.hRfz = fz; p.hRnx = nx; p.hRny = ny; p.hRnz = nz; p.fRc = curl; p.fRt = 0.75; p.fRp = 0;
  }
}
// הזרוע של הנהג לפני האחיזה (המנוחה של restArm, עם זוויות הישיבה)
function driveArmL(p) {
  p.aLsp = 0.9; p.aLab = 0.15; p.aLtw = 0.2; p.aLel = 0.6; p.aLft = 0.5; p.aLhp = 0; p.aLhr = 0.1; p.aLhy = 0.3; p.ikLw = 0; p.ikLx = 0; p.ikLy = 0; p.ikLz = 0; p.elbL = 0;
  p.hLw = p.hLfx = p.hLfy = p.hLfz = p.hLnx = p.hLny = p.hLnz = 0; p.fLc = 0.36; p.fLt = 0.3; p.fLp = 0;
}
function driveArmR(p) {
  p.aRsp = 0.9; p.aRab = 0.15; p.aRtw = 0.2; p.aRel = 0.6; p.aRft = 0.5; p.aRhp = 0; p.aRhr = 0.1; p.aRhy = 0.3; p.ikRw = 0; p.ikRx = 0; p.ikRy = 0; p.ikRz = 0; p.elbR = 0;
  p.hRw = p.hRfx = p.hRfy = p.hRfz = p.hRnx = p.hRny = p.hRnz = 0; p.fRc = 0.36; p.fRt = 0.3; p.fRp = 0;
}
// steer ‎-1..1 (ימינה חיובי) · wheelA — זווית ההגה ברדיאנים (ברירת המחדל steer·1.15) · acc — תאוצה קדימה, lat — תאוצת צד אל ימין (מ/ש²)
export function sitPose(p, steer, t, rig, wheelA, acc = 0, lat = 0) {
  const r = rig || DEF_RIG;
  const br = breath(t);
  const a = wheelA === undefined ? steer * 1.15 : wheelA;
  acc = clamp(acc, -9, 7); lat = clamp(lat, -9, 9);
  const rec = r.rec;
  // הגוף: נצמד למשענת בהאצה, נשלח קדימה בבלימה, נוטה נגד כוח הצד; הראש נשאר זקוף ומסתכל אל הפנייה
  const fA = -acc * 0.008, sL = lat * 0.011;
  const fw = 0.2 * smooth(0.5, 0.75, r.tilt) + 0.16 * smooth(0.8, 1.05, r.tilt); // הגה גדול ושוכב (משאית, אוטובוס) — רוכנים אליו מעט
  p.hx = 0; p.hy = r.hipY; p.hz = r.hipZ; p.hp = -rec - 0.12; p.hyaw = 0; p.hr = -sL * 0.2;
  p.sp = 0.05 + fw * 0.6 + fA * 0.6; p.sy = -steer * 0.03; p.sr = -sL * 0.7; p.cp = 0.07 + fw * 0.4 - 0.016 * br + fA * 0.7; p.cy = -steer * 0.05; p.cr = -sL * 0.6 - steer * 0.02;
  p.np = 0.05 + fA * 0.5; p.ny = -steer * 0.1; p.nr = sL * 0.5; p.hdp = rec * 0.95 - 0.06 - fw * 0.8 + fA * 0.6; p.hdy = -steer * 0.26; p.hdr = sL * 0.7 - steer * 0.03;
  p.lx = -0.14; p.ly = ANK + 0.03; p.lz = r.hipZ - 0.72; p.lp = 0.3; p.lyaw = 0.14;
  // רגל ימין: על הגז; בבלימה זזה אל דוושת הבלם
  const bk = smooth(-1.5, -4, acc), gas = smooth(0.4, 3, acc);
  p.rx = 0.12 - 0.07 * bk; p.ry = ANK + 0.05 + 0.02 * bk; p.rz = r.hipZ - 0.74 + 0.03 * bk; p.rp = 0.5 - 0.22 * gas - 0.1 * bk; p.ryaw = -0.08;
  p.kneeL = 0.14; p.kneeR = -0.12;
  for (let i = 0; i < 2; i++) {
    const K = i ? KR : KL;
    if (i) driveArmR(p); else driveArmL(p);
    if (r.bar) {
      // כידון: האצבעות סביב הידית, הכף מלמעלה, האגודל פנימה
      gripBar(p, K, 1, K.sx * r.bar.hw, r.bar.y, r.bar.z + K.sx * steer * 0.06, 0, -0.45, -0.893, -K.sx, 0, 0, 0.85, K.sx * 0.35);
    } else if (r.tiller) {
      // סירת גומי: יד שמאל על ידית המנוע שמאחור, ימין נחה על הברך
      if (i) { putHand(p, K, 1, 0.17, 0.56, r.hipZ - 0.33, 0.3); aimHand(p, K, 1, -0.1, -0.2, -0.97, 0, -1, 0.15); fingers(p, K, 1, 0.3, 0.3, 0); }
      else gripBar(p, K, 1, r.tiller[0] - steer * 0.08, r.tiller[1], r.tiller[2], -0.8, -0.6, 0, 0, 0, -1, 0.85, -0.2);
    } else wheelHand(p, K, a, r);
  }
  if (r.tiller) { p.sy += 0.16; p.cy += 0.12; p.ny -= 0.14; p.hdy -= 0.14; }
  if (r.bar) {
    // רכיבה: גוף קדימה אל הכידון, רגליים על המדרסים
    const l = r.bar.lean + 0.5 * smooth(-0.58, -0.72, r.bar.z); p.hp = l * 0.5; p.sp = l * 0.35 + 0.04 + fA * 0.4; p.cp = l * 0.25 + 0.04; p.np = -l * 0.2; p.hdp = -l * 0.7 - 0.04;
    p.ly = p.ry = r.bar.footY; p.lz = p.rz = r.bar.footZ; p.lx = -r.bar.footX; p.rx = r.bar.footX; p.lp = p.rp = 0; p.lyaw = 0.1; p.ryaw = -0.1;
    p.kneeL = 0.05; p.kneeR = -0.05;
  }
  calmFace(p);
  p.gzy = -steer * 0.2;
  return p;
}

// (r6-bikes) אופניים — אחרי sitPose: כפות הרגליים על הדוושות (בדיוק איפה ש-materials.js מצייר אותן), ובעמידה — יורדים
// מהאוכף קדימה, רגל שמאל על הקרקע. ped = {a — זווית, cy, cz — ציר הארכובה יחסית לשורש, ground, foot 0..1, on, kmh}
export function pedalPose(p, ped, rig) {
  const c = Math.cos(ped.a), s = Math.sin(ped.a), f = ped.foot * ped.foot * (3 - 2 * ped.foot);
  // דוושה ימנית (‎-0.06, ‎-0.15 מהציר בזווית 0), השמאלית מולה; הקרסול 10.7 ס"מ מעל ו-5 מאחור
  const oy = -0.06 * c - 0.15 * s, oz = -0.15 * c + 0.06 * s;
  const fx = rig && rig.bar ? rig.bar.footX : 0.125;
  p.rx = fx; p.ry = ped.cy + oy + 0.107; p.rz = ped.cz + oz + 0.05;
  p.lx = -fx; p.ly = ped.cy - oy + 0.107; p.lz = ped.cz - oz + 0.05;
  p.rp = p.ry > ped.cy + 0.15 ? 0.12 : -0.08; p.lp = p.ly > ped.cy + 0.15 ? 0.12 : -0.08;
  p.kneeL = 0.03; p.kneeR = -0.03;
  if (ped.on) { // מתנדנד קלות עם הדוושות; מהר (Shift) — קם מהאוכף ונשען קדימה
    const hard = Math.max(0, Math.min(1, (ped.kmh - 23) / 5));
    p.hx += 0.012 * s; p.hr += 0.035 * s; p.sr -= 0.025 * s;
    p.hy += 0.07 * hard; p.hz -= 0.08 * hard; p.sp += 0.12 * hard; p.hdp -= 0.1 * hard;
  }
  if (f > 0.001) {
    p.hx += (-0.07 - p.hx) * f; p.hy += (0.3 - p.hy) * f; p.hz += (-0.19 - p.hz) * f;
    const up = 1 - 0.55 * f; p.hp *= up; p.sp *= up; p.cp *= up; p.np *= up; p.hdp *= up;
    p.lx += (-0.31 - p.lx) * f; p.lz += (-0.04 - p.lz) * f; p.ly += (ped.ground + 0.09 - p.ly) * f + 0.07 * Math.sin(Math.PI * f); p.lp *= 1 - f;
    p.kneeL += 0.12 * f;
  }
  return p;
}

// סוס (r8-herd) — אחרי sitPose: ברכיים פתוחות לצדי האוכף, והגוף עולה ויורד עם הצעד: בטרוט קמים ויושבים, בדהירה רוכנים קדימה מעל האוכף,
// ובקפיצה — כפופים אל הצוואר. ped = { a — פאזת הצעד, kmh, air }
export function horsePose(p, ped, rig) {
  const v = ped.kmh / 3.6, tr = Math.max(0, Math.min(1, (v - 1.5) / 2)), ga = Math.max(0, Math.min(1, (v - 6) / 3)), s = Math.sin(ped.a), c = Math.cos(ped.a), up = Math.max(0, s), air = ped.air ? 1 : 0;
  p.hx = 0; p.hz += 0.05 - 0.06 * ga; p.hy += 0.012 * s * (1 - tr) + tr * (1 - ga) * 0.09 * up + ga * (0.08 + 0.025 * s) + 0.06 * air;
  p.hp += 0.05 * tr + 0.3 * ga + 0.2 * air; p.sp += 0.03 * c * tr + 0.1 * ga; p.cp -= 0.03 * c * tr; p.hdp -= 0.06 * tr + 0.32 * ga + 0.2 * air; p.hr += 0.02 * c * (1 - ga); p.sr -= 0.015 * c * (1 - ga);
  p.lx = -rig.bar.footX; p.rx = rig.bar.footX; p.lz -= 0.02; p.rz -= 0.02; p.lp = p.rp = -0.1; p.lyaw = 0.28; p.ryaw = -0.28; p.kneeL = 0.5; p.kneeR = -0.5;
  const dz = -0.04 * c * tr - 0.12 * ga - 0.1 * air, dy = 0.02 * s * tr; p.ikLz += dz; p.ikRz += dz; p.ikLy += dy; p.ikRy += dy;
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
  const qUm = new THREE.Quaternion(), qLm = new THREE.Quaternion(), qG = new THREE.Quaternion(), qY = new THREE.Quaternion();
  const pC = new THREE.Vector3(), pH = new THREE.Vector3(), pS = new THREE.Vector3();
  const off = (name) => {
    const j = JOINT[name], par = { hips: 'root', spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck',
      upperArmL: 'chest', upperArmR: 'chest', thighL: 'hips', thighR: 'hips' }[name];
    const pj = JOINT[par];
    return new THREE.Vector3(j[0] - pj[0], j[1] - pj[1], j[2] - pj[2]);
  };
  const OFF = { spine: off('spine'), chest: off('chest') };
  const mk = (K) => ({ K, sx: K.sx, hip: off(K.thigh), shoulder: off(K.upperArm), thigh: b[K.thigh], shin: b[K.shin], foot: b[K.foot], upper: b[K.upperArm], fore: b[K.foreArm], hand: b[K.hand] });
  const L_ = mk(KL), R_ = mk(KR);
  const qe = (q, x, y, z, order) => q.setFromEuler(eul.set(x, y, z, order || 'YXZ'));
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

  // IK של שתי עצמות: A (שורש), T (מטרה), אורכים, pole (כיוון המפרק האמצעי), zSign (+1: ה-Z המקומי לכיוון ה-pole)
  // מחזיר בסיסים למודל: qa (עליון), qb (תחתון). מתיחה מלאה — רכה (המפרק לא "ננעל" בקפיצה)
  function twoBone(A, T, L1, L2, pole, zSign, qa, qb, da = 0.012) { // da — כמה לפני המתיחה המלאה מתחיל הריכוך
    v1.subVectors(T, A);
    let d = v1.length();
    const dir = v1.multiplyScalar(1 / Math.max(1e-6, d));
    const full = L1 + L2 - 5e-4;
    if (d > full - da) d = full - da * Math.exp(-(d - (full - da)) / da);
    d = Math.max(d, Math.abs(L1 - L2) + 1e-3);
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
  const qYaw = new THREE.Quaternion(), qW = new THREE.Quaternion();

  // שדות הצד נקראים במפורש (p[K.x] עם שני שמות מקצה מספר בכל קריאה)
  const a_ = { sp: 0, tw: 0, ab: 0, el: 0, ft: 0, w: 0, x: 0, y: 0, z: 0, elb: 0, hp: 0, hr: 0, hy: 0, ow: 0, fx: 0, fy: 0, fz: 0, nx: 0, ny: 0, nz: 0 };
  function loadL(p) {
    const a = a_; a.sp = p.aLsp; a.tw = p.aLtw; a.ab = p.aLab; a.el = p.aLel; a.ft = p.aLft; a.w = p.ikLw; a.x = p.ikLx; a.y = p.ikLy; a.z = p.ikLz; a.elb = p.elbL;
    a.hp = p.aLhp; a.hr = p.aLhr; a.hy = p.aLhy; a.ow = p.hLw; a.fx = p.hLfx; a.fy = p.hLfy; a.fz = p.hLfz; a.nx = p.hLnx; a.ny = p.hLny; a.nz = p.hLnz;
  }
  function loadR(p) {
    const a = a_; a.sp = p.aRsp; a.tw = p.aRtw; a.ab = p.aRab; a.el = p.aRel; a.ft = p.aRft; a.w = p.ikRw; a.x = p.ikRx; a.y = p.ikRy; a.z = p.ikRz; a.elb = p.elbR;
    a.hp = p.aRhp; a.hr = p.aRhr; a.hy = p.aRhy; a.ow = p.hRw; a.fx = p.hRfx; a.fy = p.hRfy; a.fz = p.hRfz; a.nx = p.hRnx; a.ny = p.hRny; a.nz = p.hRnz;
  }
  function leg(p, S, gx, gy, gz, gp, gyaw, knee) {
    hip.copy(S.hip).applyQuaternion(qH).add(pH);
    tgt.set(gx, gy, gz);
    qYaw.setFromAxisAngle(UP, p.hyaw * 0.5 + gyaw * 0.35 + knee);
    pole.set(0, 0, -1).applyQuaternion(qYaw);
    pole.y += 0.9 * smooth(-0.05, -0.3, p.hp); // בישיבה הברכיים מצביעות למעלה־קדימה
    twoBone(hip, tgt, LEN.thigh, LEN.shin, pole, -1, qT, qK, 0.0025); // רגל: fitHips כבר דואג שהאגן לא גבוה מדי
    // qW: כל כתיבה לסיבוב של עצם מחשבת גם את הזוויות שלה (three), ולכן כותבים פעם אחת
    qInv.copy(qH).invert();
    S.thigh.quaternion.copy(qW.multiplyQuaternions(qInv, qT));
    qInv.copy(qT).invert();
    S.shin.quaternion.copy(qW.multiplyQuaternions(qInv, qK));
    // כף הרגל: סטייה ונטייה (במרחב הדמות)
    qe(qF, gp, gyaw, 0);
    qInv.copy(qK).invert();
    S.foot.quaternion.copy(qW.multiplyQuaternions(qInv, qF));
  }

  function arm(S) {
    const A = a_, sx = S.sx;
    qe(qU, A.sp, A.tw * -sx, A.ab * sx, 'XZY');
    qe(qL, A.el, A.ft * -sx * 0.5, 0, 'XYZ');
    // במרחב הדמות
    qUm.multiplyQuaternions(qCm, qU);
    qLm.multiplyQuaternions(qUm, qL);
    const w = A.w;
    if (w > 0.001) {
      pS.copy(S.shoulder).applyQuaternion(qCm).add(pC);
      tgt.set(A.x, A.y, A.z);
      // המרפק: למטה, אחורה ומעט החוצה (+ הטיה). יד שחוצה את מרכז הגוף — המרפק החוצה (לא דרך החזה); יד גבוהה — המרפק קדימה־מטה
      const eb = A.elb * sx, cross = smooth(0.13, -0.06, tgt.x * sx), up = smooth(0, 0.3, tgt.y - pS.y);
      pole.set(sx * (0.3 + eb + 0.9 * cross), -0.75, 0.55 - 1.1 * up).normalize();
      twoBone(pS, tgt, LEN.upperArm, LEN.foreArm, pole, 1, qU2, qL2);
      if (w >= 0.999) { qUm.copy(qU2); qLm.copy(qL2); } else { qUm.slerp(qU2, w); qLm.slerp(qL2, w); }
    }
    // כף היד: FK (כולל הטיית כף), ואם יש כיוון רצוי — מיזוג אליו
    qe(qF, A.hp, 0, A.hr * sx, 'XYZ');
    qY.setFromAxisAngle(UP, A.hy * sx);
    qG.multiplyQuaternions(qY, qF); // יחסית לאמה
    const ow = A.ow;
    if (ow > 0.001) {
      Y.set(-A.fx, -A.fy, -A.fz);
      X.set(A.nx, A.ny, A.nz).multiplyScalar(-sx);
      if (Y.lengthSq() > 1e-8) {
        Y.normalize();
        X.addScaledVector(Y, -X.dot(Y));
        if (X.lengthSq() > 1e-8) {
          X.normalize(); Z.crossVectors(X, Y);
          qF.setFromRotationMatrix(m4.makeBasis(X, Y, Z));
          qInv.copy(qLm).invert(); qF.premultiply(qInv); // יחסית לאמה
          // לא מעקמים את שורש כף היד מעבר לטווח אנושי: מגבילים את הכיפוף (בלי הסיבוב סביב האמה)
          let tw = 2 * Math.atan2(qF.y, qF.w); if (tw > Math.PI) tw -= TAU; else if (tw < -Math.PI) tw += TAU;
          tw = clamp(tw, -2.5, 2.5);
          qY.setFromAxisAngle(UP, -tw); qF.multiply(qY); // כיפוף בלבד
          const c = clamp(Math.abs(qF.w), 0, 1), an = 2 * Math.acos(c), LIM = 1.15;
          if (an > LIM) { qInv.identity(); qF.slerp(qInv, 1 - LIM / an); }
          qY.setFromAxisAngle(UP, tw); qF.multiply(qY);
          qG.slerp(qF, Math.min(1, ow));
        }
      }
    }
    // הסיבוב סביב האמה מתחלק בין האמה לכף (כמו רדיוס ואולנה) — בלי "סוכריה" בשורש כף היד
    let tw = 2 * Math.atan2(qG.y, qG.w); if (tw > Math.PI) tw -= TAU; else if (tw < -Math.PI) tw += TAU;
    qY.setFromAxisAngle(UP, tw * 0.6);
    qLm.multiply(qY);
    qInv.copy(qY).invert(); qG.premultiply(qInv);
    qInv.copy(qCm).invert(); S.upper.quaternion.copy(qW.multiplyQuaternions(qInv, qUm));
    qInv.copy(qUm).invert(); S.fore.quaternion.copy(qW.multiplyQuaternions(qInv, qLm));
    S.hand.quaternion.copy(qG);
  }
  const qSm = new THREE.Quaternion(), qCm = new THREE.Quaternion();

  const fin = [NaN, NaN, NaN, NaN, NaN, NaN];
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
    qSm.multiplyQuaternions(qH, qS);
    pS.copy(OFF.spine).applyQuaternion(qH).add(pH);
    qCm.multiplyQuaternions(qSm, qC);
    pC.copy(OFF.chest).applyQuaternion(qSm).add(pS);
    leg(p, L_, p.lx, p.ly, p.lz, p.lp, p.lyaw, p.kneeL); leg(p, R_, p.rx, p.ry, p.rz, p.rp, p.ryaw, p.kneeR);
    loadL(p); arm(L_); loadR(p); arm(R_);
    // פנים ואצבעות — רק אם המודל תומך
    // האצבעות — רק כשהן זזו (ליד ההגה הן קבועות)
    if (char.setHand) {
      if (p.fLc !== fin[0] || p.fLt !== fin[1] || p.fLp !== fin[2]) { fin[0] = p.fLc; fin[1] = p.fLt; fin[2] = p.fLp; char.setHand('L', clamp(p.fLc, 0, 1), clamp(p.fLt, 0, 1), clamp(p.fLp, 0, 1)); }
      if (p.fRc !== fin[3] || p.fRt !== fin[4] || p.fRp !== fin[5]) { fin[3] = p.fRc; fin[4] = p.fRt; fin[5] = p.fRp; char.setHand('R', clamp(p.fRc, 0, 1), clamp(p.fRt, 0, 1), clamp(p.fRp, 0, 1)); }
    }
    if (char.setGaze) char.setGaze(clamp(p.gzy, -0.45, 0.45), clamp(p.gzp, -0.25, 0.25));
    if (char.setBrow) char.setBrow(clamp(p.brw, -1, 1));
    if (char.setMouth) char.setMouth(clamp(p.mth, 0, 1));
    if (char.setBlink) char.setBlink(clamp(p.blk, 0, 1));
  }
  return { solve };
}
