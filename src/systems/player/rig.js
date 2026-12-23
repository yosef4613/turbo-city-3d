// השלד המשותף של כל הדמויות (יוסף ודמויות הסיפור): מידות, מפרקים, הורים. 18 עצמות הגוף — כמו תמיד (animator.js בנוי עליהן),
// ועוד עצמות עדינות: לסת, עפעפיים, עיניים, גבות, ואצבעות (לכל יד: אצבע מורה ×2, שלוש האצבעות ×2, אגודל).
// הצירים (מרחב הדמות): Y למעלה, הדמות מסתכלת אל ‎-Z, ימין הדמות = ‎+X. בתנוחת הבסיס — סיבוב אפס, הידיים תלויות.
export const DIM = {
  height: 1.78,
  hipsY: 0.95, // עצם האגן
  spineY: 1.08,
  chestY: 1.26,
  neckY: 1.495,
  headY: 1.6,
  shoulderX: 0.185, shoulderY: 1.445,
  elbowY: 1.155, wristY: 0.895,
  legX: 0.095, thighY: 0.93, kneeY: 0.505, ankleY: 0.085,
};
export const LEN = {
  upperArm: DIM.shoulderY - DIM.elbowY, // 0.29
  foreArm: DIM.elbowY - DIM.wristY, // 0.26
  thigh: DIM.thighY - DIM.kneeY, // 0.425
  shin: DIM.kneeY - DIM.ankleY, // 0.42
};
export const BONES = ['root', 'hips', 'spine', 'chest', 'neck', 'head',
  'upperArmL', 'foreArmL', 'handL', 'upperArmR', 'foreArmR', 'handR',
  'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
export const PARENT = { hips: 'root', spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck',
  upperArmL: 'chest', foreArmL: 'upperArmL', handL: 'foreArmL', upperArmR: 'chest', foreArmR: 'upperArmR', handR: 'foreArmR',
  thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR' };
export const JOINT = {
  root: [0, 0, 0], hips: [0, DIM.hipsY, 0], spine: [0, DIM.spineY, 0.005], chest: [0, DIM.chestY, 0.005],
  neck: [0, DIM.neckY, 0.012], head: [0, DIM.headY, 0.01],
  upperArmL: [-DIM.shoulderX, DIM.shoulderY, 0.01], foreArmL: [-DIM.shoulderX, DIM.elbowY, 0.01], handL: [-DIM.shoulderX, DIM.wristY, 0.01],
  upperArmR: [DIM.shoulderX, DIM.shoulderY, 0.01], foreArmR: [DIM.shoulderX, DIM.elbowY, 0.01], handR: [DIM.shoulderX, DIM.wristY, 0.01],
  thighL: [-DIM.legX, DIM.thighY, 0], shinL: [-DIM.legX, DIM.kneeY, 0], footL: [-DIM.legX, DIM.ankleY, 0],
  thighR: [DIM.legX, DIM.thighY, 0], shinR: [DIM.legX, DIM.kneeY, 0], footR: [DIM.legX, DIM.ankleY, 0],
};
// העצמות העדינות
export const FACE_BONES = ['jaw', 'lidL', 'lidR', 'eyeL', 'eyeR', 'brow'];
export const HAND_BONES = ['idx1', 'idx2', 'fin1', 'fin2', 'thumb'];
// 'shade' — צל המגע הרך מתחת לנעליים (ילד של root)
export const ALL_BONES = [...BONES, 'shade', ...FACE_BONES, ...HAND_BONES.map((n) => n + 'L'), ...HAND_BONES.map((n) => n + 'R')];
export const B = Object.fromEntries(ALL_BONES.map((n, i) => [n, i]));
