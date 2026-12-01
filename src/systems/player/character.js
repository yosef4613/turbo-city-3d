// יוסף יהודה — הדמות בקוד בלבד (בלי קובצי מודל): SkinnedMesh אחד, 3 חומרים (בד · עור ושיער · מבריק), שלד של 18 עצמות.
// "ריאליזם מסוגנן": פרופורציות אמיתיות (1.78 מ'), צורות נקיות, פרטים מעטים ומדויקים —
// חולצה מכופתרת לבנה (צווארון, פס כפתורים, כיס, חפתים), מכנסיים ארוכים כהים, חגורה, נעלי עור כהות, שיער קצר.
// הצירים (מרחב הדמות): Y למעלה, הדמות מסתכלת אל ‎-Z, ימין הדמות = ‎+X. כל העצמות בתנוחת הבסיס — סיבוב אפס,
// הגפיים מצביעות אל ‎-Y (הידיים תלויות, כפות פונות פנימה). התנועה עצמה — animator.js.
import * as THREE from 'three';

// ---------- מידות ----------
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

// הצבעים (sRGB) — לבוש מכובד
export const LOOK = {
  shirt: 0xf1f0eb,
  shirtShade: 0xdcdad3, // פס הכפתורים, תפרים
  button: 0xe9e6de,
  trousers: 0x3a404b,
  belt: 0x2a1c14,
  buckle: 0xb9b4a6,
  shoe: 0x1c1512,
  sole: 0x0f0d0c,
  skin: 0xcf9f80,
  lip: 0xa86c5d,
  hair: 0x2e241d,
  brow: 0x1e1713,
  sclera: 0xe6e1d8,
  iris: 0x3a2a1f,
  kippah: 0x1d2433,
};

export const BONES = ['root', 'hips', 'spine', 'chest', 'neck', 'head',
  'upperArmL', 'foreArmL', 'handL', 'upperArmR', 'foreArmR', 'handR',
  'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
const PARENT = { hips: 'root', spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck',
  upperArmL: 'chest', foreArmL: 'upperArmL', handL: 'foreArmL', upperArmR: 'chest', foreArmR: 'upperArmR', handR: 'foreArmR',
  thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR' };
// מיקום המפרקים בתנוחת הבסיס (מרחב הדמות)
export const JOINT = {
  root: [0, 0, 0], hips: [0, DIM.hipsY, 0], spine: [0, DIM.spineY, 0.005], chest: [0, DIM.chestY, 0.005],
  neck: [0, DIM.neckY, 0.012], head: [0, DIM.headY, 0.01],
  upperArmL: [-DIM.shoulderX, DIM.shoulderY, 0.01], foreArmL: [-DIM.shoulderX, DIM.elbowY, 0.01], handL: [-DIM.shoulderX, DIM.wristY, 0.01],
  upperArmR: [DIM.shoulderX, DIM.shoulderY, 0.01], foreArmR: [DIM.shoulderX, DIM.elbowY, 0.01], handR: [DIM.shoulderX, DIM.wristY, 0.01],
  thighL: [-DIM.legX, DIM.thighY, 0], shinL: [-DIM.legX, DIM.kneeY, 0], footL: [-DIM.legX, DIM.ankleY, 0],
  thighR: [DIM.legX, DIM.thighY, 0], shinR: [DIM.legX, DIM.kneeY, 0], footR: [DIM.legX, DIM.ankleY, 0],
};
export { PARENT };

const MAT_CLOTH = 0, MAT_SKIN = 1, MAT_GLOSS = 2;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const gauss = (x, s) => Math.exp(-(x * x) / (s * s));
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mulc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

// ---------- בונה הרשת ----------
// כל חלק: קודקודים, משולשים, צבע לקודקוד, חומר, ומשקלי עצמות (פונקציה של המיקום בתנוחת הבסיס).
class Builder {
  constructor() {
    this.pos = []; this.nrm = []; this.col = []; this.si = []; this.sw = [];
    this.idx = [[], [], []];
  }
  // part: {p:[x,y,z...], i:[...], color:(x,y,z)=>[r,g,b] | [r,g,b], mat, w:(x,y,z)=>[[bone,weight]...], mirror?:bool, flat?}
  add(part) {
    const { p, i } = part;
    const n = computeNormals(p, i);
    const base = this.pos.length / 3;
    const cf = typeof part.color === 'function' ? part.color : () => part.color;
    for (let k = 0; k < p.length; k += 3) {
      const x = p[k], y = p[k + 1], z = p[k + 2];
      this.pos.push(x, y, z);
      this.nrm.push(n[k], n[k + 1], n[k + 2]);
      const c = cf(x, y, z, n[k], n[k + 1], n[k + 2]);
      this.col.push(c[0], c[1], c[2]);
      const ws = normW(part.w(x, y, z));
      for (let j = 0; j < 4; j++) {
        this.si.push(ws[j] ? ws[j][0] : 0);
        this.sw.push(ws[j] ? ws[j][1] : 0);
      }
    }
    const dst = this.idx[part.mat];
    for (const v of i) dst.push(v + base);
  }
  // הגדלה קלה של כל מה שצמוד לעצם אחת (למשל הראש) סביב נקודה — "ריאליזם מסוגנן": ראש גדול ב-4%
  scaleBone(bone, center, k) {
    for (let v = 0; v < this.pos.length / 3; v++) {
      if (this.si[v * 4] !== bone || this.sw[v * 4] < 0.999) continue;
      for (let a = 0; a < 3; a++) this.pos[v * 3 + a] = center[a] + (this.pos[v * 3 + a] - center[a]) * k;
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    const all = [];
    let start = 0;
    for (let m = 0; m < 3; m++) {
      for (const v of this.idx[m]) all.push(v);
      g.addGroup(start, this.idx[m].length, m);
      start += this.idx[m].length;
    }
    g.setIndex(all);
    g.computeBoundingSphere();
    return g;
  }
}

function normW(list) {
  const m = new Map();
  for (const [b, w] of list) if (w > 1e-4) m.set(b, (m.get(b) || 0) + w);
  const arr = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const s = arr.reduce((a, e) => a + e[1], 0) || 1;
  return arr.map(([b, w]) => [b, w / s]);
}

// נורמלים חלקים — כולל קודקודים כפולים באותו מקום (גבולות צבע) שמקבלים נורמל משותף
function computeNormals(p, idx) {
  const n = new Float32Array(p.length);
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const q of [a, b, c]) { n[q] += nx; n[q + 1] += ny; n[q + 2] += nz; }
  }
  const key = (q) => `${Math.round(p[q] * 2e4)},${Math.round(p[q + 1] * 2e4)},${Math.round(p[q + 2] * 2e4)}`;
  const acc = new Map();
  for (let q = 0; q < p.length; q += 3) {
    const k = key(q);
    const s = acc.get(k);
    if (s) { s[0] += n[q]; s[1] += n[q + 1]; s[2] += n[q + 2]; } else acc.set(k, [n[q], n[q + 1], n[q + 2]]);
  }
  for (let q = 0; q < p.length; q += 3) {
    const s = acc.get(key(q));
    const l = Math.hypot(s[0], s[1], s[2]) || 1;
    n[q] = s[0] / l; n[q + 1] = s[1] / l; n[q + 2] = s[2] / l;
  }
  return n;
}

// ---------- צורות ----------
// טבעת "סופר־אליפסה": a/b — צירי הטבעת, rx לאורך a, rf לכיוון ‎-b ("קדימה"), rb לכיוון ‎+b, nf/nb — חזקות (2 = אליפסה)
function ringPoint(r, th) {
  const c = Math.cos(th), s = Math.sin(th);
  const n = s >= 0 ? (r.nb || r.n || 2) : (r.nf || r.n || 2);
  const ex = 2 / n;
  const x = (r.rx) * Math.sign(c) * Math.pow(Math.abs(c), ex);
  const bb = (s >= 0 ? r.rb : r.rf) * Math.sign(s) * Math.pow(Math.abs(s), ex);
  const a = r.a || [1, 0, 0], b = r.b || [0, 0, 1];
  return [r.c[0] + a[0] * x + b[0] * bb, r.c[1] + a[1] * x + b[1] * bb, r.c[2] + a[2] * x + b[2] * bb];
}

// לופט: רשימת טבעות → צינור (אופציונלי: מכסים בקצוות). מחזיר {p, i}
function loft(rings, seg, { capStart = false, capEnd = false, capBulge = 0 } = {}) {
  const p = [], idx = [];
  for (const r of rings) for (let k = 0; k < seg; k++) {
    const q = ringPoint(r, (k / seg) * Math.PI * 2 + (r.rot || 0));
    p.push(q[0], q[1], q[2]);
  }
  const R = rings.length;
  for (let j = 0; j < R - 1; j++) for (let k = 0; k < seg; k++) {
    const a = j * seg + k, b = j * seg + ((k + 1) % seg), c = (j + 1) * seg + k, d = (j + 1) * seg + ((k + 1) % seg);
    idx.push(a, c, b, b, c, d);
  }
  const cap = (j, dirSign) => {
    const r = rings[j];
    const nb = rings[j + (dirSign > 0 ? -1 : 1)] || r;
    const ax = [r.c[0] - nb.c[0], r.c[1] - nb.c[1], r.c[2] - nb.c[2]];
    const l = Math.hypot(ax[0], ax[1], ax[2]) || 1;
    const bulge = capBulge * Math.max(r.rx, r.rf, r.rb);
    const ci = p.length / 3;
    p.push(r.c[0] + (ax[0] / l) * bulge, r.c[1] + (ax[1] / l) * bulge, r.c[2] + (ax[2] / l) * bulge);
    for (let k = 0; k < seg; k++) {
      const a = j * seg + k, b = j * seg + ((k + 1) % seg);
      if (dirSign > 0) idx.push(b, a, ci); else idx.push(a, b, ci);
    }
  };
  if (capStart) cap(0, -1);
  if (capEnd) cap(R - 1, 1);
  fixWinding(p, idx, rings[0].c, rings[R - 1].c);
  return { p, i: idx };
}

// כיוון המשולשים החוצה (לפי המרחק מציר החלק)
function fixWinding(p, idx, c0, c1) {
  let score = 0;
  const ax = [c1[0] - c0[0], c1[1] - c0[1], c1[2] - c0[2]];
  const al = Math.hypot(ax[0], ax[1], ax[2]) || 1;
  for (let k = 0; k < Math.min(idx.length, 600); k += 3) {
    const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const mx = (p[a] + p[b] + p[c]) / 3, my = (p[a + 1] + p[b + 1] + p[c + 1]) / 3, mz = (p[a + 2] + p[b + 2] + p[c + 2]) / 3;
    // הנקודה הקרובה על הציר
    const t = ((mx - c0[0]) * ax[0] + (my - c0[1]) * ax[1] + (mz - c0[2]) * ax[2]) / (al * al);
    const ox = mx - (c0[0] + ax[0] * t), oy = my - (c0[1] + ax[1] * t), oz = mz - (c0[2] + ax[2] * t);
    score += nx * ox + ny * oy + nz * oz;
  }
  if (score < 0) for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
}

// סופר־אליפסואיד (גוש מעוגל) עם עיוות ומטריצה
function blob({ c = [0, 0, 0], r, seg = [16, 12], n = 2, deform = null, m = null }) {
  const [su, sv] = seg;
  const p = [], idx = [];
  const ex = 2 / n;
  const sp = (v) => Math.sign(v) * Math.pow(Math.abs(v), ex);
  const v3 = new THREE.Vector3();
  for (let j = 0; j <= sv; j++) {
    const el = -Math.PI / 2 + (j / sv) * Math.PI;
    for (let k = 0; k < su; k++) {
      const az = (k / su) * Math.PI * 2;
      const dx = sp(Math.cos(el)) * sp(Math.sin(az)), dy = sp(Math.sin(el)), dz = sp(Math.cos(el)) * sp(Math.cos(az));
      let q = [dx * r[0], dy * r[1], dz * r[2]];
      if (deform) q = deform(q[0], q[1], q[2], dx, dy, dz);
      v3.set(q[0], q[1], q[2]);
      if (m) v3.applyMatrix4(m);
      p.push(v3.x + c[0], v3.y + c[1], v3.z + c[2]);
    }
  }
  for (let j = 0; j < sv; j++) for (let k = 0; k < su; k++) {
    const a = j * su + k, b = j * su + ((k + 1) % su), cc = (j + 1) * su + k, d = (j + 1) * su + ((k + 1) % su);
    idx.push(a, b, cc, b, d, cc);
  }
  // כיוון: מהמרכז החוצה
  let score = 0;
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k] * 3, b = idx[k + 1] * 3, cc = idx[k + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[cc] - p[a], vy = p[cc + 1] - p[a + 1], vz = p[cc + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    score += nx * (p[a] - c[0]) + ny * (p[a + 1] - c[1]) + nz * (p[a + 2] - c[2]);
  }
  if (score < 0) for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
  return { p, i: idx };
}

const rotM = (x, y, z, order = 'XYZ') => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z, order));

// שיקוף חלק (שמאל → ימין): x → ‎-x והיפוך כיוון המשולשים
function mirror(part) {
  const p = part.p.slice();
  for (let k = 0; k < p.length; k += 3) p[k] = -p[k];
  const i = part.i.slice();
  for (let k = 0; k < i.length; k += 3) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; }
  return { p, i };
}

// ---------- משקלי עצמות ----------
// שרשרת אנכית: עצמות לפי גובה, עם מעבר רך סביב כל מפרק
function chainW(list, blend) {
  // list: [[bone, yTopJoint], ...] מלמעלה למטה; העצם i שולטת מתחת ל-yTop שלה
  return (y) => {
    const out = [];
    for (let k = 0; k < list.length; k++) {
      const [bone, yTop] = list[k];
      const yBot = k + 1 < list.length ? list[k + 1][1] : -Infinity;
      const wTop = k === 0 ? 1 : smooth(yTop + blend, yTop - blend, y);
      const wBot = k + 1 < list.length ? smooth(yBot - blend, yBot + blend, y) : 1;
      out.push([bone, Math.max(0, Math.min(wTop, wBot))]);
    }
    return out;
  };
}

// ---------- הדמות ----------
export function buildCharacter(opts = {}) {
  const o = { sleeves: 'long', kippah: false, stubble: true, ...opts };
  const C = Object.fromEntries(Object.entries({ ...LOOK, ...(opts.colors || {}) }).map(([k, v]) => [k, lin(v)]));
  const bld = new Builder();

  // ===== פלג גוף עליון: אגן (מכנסיים) · חגורה · חולצה · כתפיים =====
  // [y, rx, rf (קדימה), rb (אחורה), zc, nf, nb, צבע]
  const T = [
    [0.80, 0.075, 0.07, 0.075, 0.008, 2.2, 2.2, 'tr'],
    [0.835, 0.140, 0.102, 0.11, 0.006, 2.2, 2.2, 'tr'],
    [0.880, 0.166, 0.112, 0.122, 0.004, 2.3, 2.3, 'tr'],
    [0.935, 0.172, 0.112, 0.125, 0.004, 2.4, 2.4, 'tr'], // ישבן
    [0.985, 0.168, 0.108, 0.118, 0.006, 2.4, 2.4, 'tr'],
    [1.018, 0.162, 0.104, 0.110, 0.008, 2.4, 2.4, 'tr'],
    [1.018, 0.166, 0.108, 0.113, 0.008, 2.4, 2.4, 'belt'],
    [1.052, 0.163, 0.106, 0.110, 0.008, 2.4, 2.4, 'belt'],
    [1.052, 0.159, 0.103, 0.106, 0.008, 2.4, 2.4, 'sh'],
    [1.075, 0.163, 0.108, 0.107, 0.008, 2.4, 2.4, 'sh'], // החולצה "נופחת" מעל החגורה
    [1.120, 0.161, 0.110, 0.104, 0.006, 2.4, 2.4, 'sh'],
    [1.190, 0.166, 0.116, 0.106, 0.004, 2.4, 2.5, 'sh'],
    [1.260, 0.176, 0.124, 0.112, 0.002, 2.4, 2.6, 'sh'],
    [1.320, 0.182, 0.126, 0.116, 0.002, 2.4, 2.6, 'sh'], // חזה
    [1.380, 0.186, 0.118, 0.116, 0.006, 2.4, 2.6, 'sh'],
    [1.425, 0.192, 0.104, 0.110, 0.010, 2.6, 2.6, 'sh'],
    [1.456, 0.188, 0.090, 0.100, 0.012, 2.8, 2.6, 'sh'], // קו הכתפיים
    [1.486, 0.152, 0.077, 0.088, 0.014, 2.5, 2.4, 'sh'],
    [1.510, 0.108, 0.068, 0.076, 0.015, 2.2, 2.2, 'sh'],
    [1.528, 0.071, 0.063, 0.067, 0.016, 2, 2, 'sh'],
  ];
  const torsoRing = (t) => ({ c: [0, t[0], t[4]], rx: t[1], rf: t[2], rb: t[3], nf: t[5], nb: t[6], col: t[7] });
  const torsoRings = T.map(torsoRing);
  // משטח החזית של הגוף בגובה y ובמרחק x — לפרטים (פס כפתורים, כיס)
  const torsoFront = (x, y) => {
    let k = 0;
    while (k < T.length - 2 && T[k + 1][0] < y) k++;
    const a = T[k], b = T[k + 1];
    const t = Math.min(1, Math.max(0, (y - a[0]) / Math.max(1e-6, b[0] - a[0])));
    const rx = a[1] + (b[1] - a[1]) * t, rf = a[2] + (b[2] - a[2]) * t, zc = a[4] + (b[4] - a[4]) * t, nf = a[5] + (b[5] - a[5]) * t;
    const u = Math.min(0.999, Math.abs(x) / rx);
    return zc - rf * Math.pow(1 - Math.pow(u, nf), 1 / nf);
  };
  {
    const seg = 24;
    const part = loft(torsoRings, seg, { capStart: true, capEnd: false });
    const ringCols = torsoRings.map((r) => r.col);
    // הצבע לפי הטבעת (לכל קודקוד ידוע אינדקס הטבעת)
    const cols = [];
    for (let j = 0; j < torsoRings.length; j++) for (let k = 0; k < seg; k++) cols.push(ringCols[j]);
    cols.push('tr');
    let vi = 0;
    const torsoW = chainW([[B.neck, 9], [B.chest, DIM.neckY - 0.01], [B.spine, DIM.chestY - 0.02], [B.hips, DIM.spineY - 0.04]], 0.05);
    bld.add({
      p: part.p, i: part.i, mat: MAT_CLOTH,
      color: (x, y, z) => {
        const tag = cols[vi++];
        if (tag === 'tr') return mulc(C.trousers, 0.92 + 0.08 * smooth(0.84, 0.95, y));
        if (tag === 'belt') return C.belt;
        let ao = 1;
        ao *= 1 - 0.16 * gauss(y - 1.065, 0.022); // קפל מעל החגורה
        ao *= 1 - 0.12 * smooth(0.12, 0.17, Math.abs(x)) * smooth(1.25, 1.36, y) * (1 - smooth(1.40, 1.45, y)); // בית השחי
        ao *= 1 - 0.05 * smooth(0.0, 0.1, z); // הגב מעט כהה יותר
        return mulc(C.shirt, ao);
      },
      w: (x, y) => {
        // הצוואר שולט רק במרכז — שיפוע הכתפיים נשאר עם החזה
        const ws = torsoW(y);
        const f = smooth(0.1, 0.055, Math.abs(x));
        for (const e of ws) if (e[0] === B.neck) { ws.push([B.chest, e[1] * (1 - f)]); e[1] *= f; break; }
        return ws;
      },
    });
  }

  // פס כפתורים: רצועה דקה על החזית, וכפתורים
  {
    const p = [], idx = [];
    const ys = [];
    for (let y = 1.06; y <= 1.452; y += 0.02) ys.push(y);
    const half = 0.0135;
    for (const y of ys) for (const x of [-half, 0, half]) {
      const z = torsoFront(x, y) - 0.0028 - (x === 0 ? 0.0006 : 0);
      p.push(x, y, z);
    }
    for (let j = 0; j < ys.length - 1; j++) for (let k = 0; k < 2; k++) {
      const a = j * 3 + k, b = a + 1, c = a + 3, d = a + 4;
      idx.push(a, b, c, b, d, c);
    }
    fixFacing(p, idx, [0, 0, -1]);
    const tw = chainW([[B.chest, 9], [B.spine, DIM.chestY - 0.02], [B.hips, DIM.spineY - 0.04]], 0.05);
    bld.add({ p, i: idx, mat: MAT_CLOTH, color: (x) => (Math.abs(x) > 0.012 ? C.shirtShade : mulc(C.shirt, 0.97)), w: (x, y) => tw(y) });
    for (const y of [1.418, 1.335, 1.252, 1.169, 1.086]) {
      const z = torsoFront(0, y) - 0.0042;
      const btn = blob({ c: [0, y, z], r: [0.0052, 0.0052, 0.0016], seg: [6, 3] });
      bld.add({ ...btn, mat: MAT_GLOSS, color: C.button, w: () => tw(y) });
    }
    // כיס החזה (צד שמאל של הדמות = ‎-X): ריבוע דק עם תפר
    {
      const pp = [], ii = [];
      const x0 = -0.112, x1 = -0.04, y0 = 1.27, y1 = 1.355;
      const nx = 6, ny = 6;
      for (let j = 0; j <= ny; j++) for (let k = 0; k <= nx; k++) {
        const x = x0 + ((x1 - x0) * k) / nx, y = y0 + ((y1 - y0) * j) / ny;
        pp.push(x, y, torsoFront(x, y) - 0.0024);
      }
      for (let j = 0; j < ny; j++) for (let k = 0; k < nx; k++) {
        const a = j * (nx + 1) + k, b = a + 1, c = a + nx + 1, d = c + 1;
        ii.push(a, b, c, b, d, c);
      }
      fixFacing(pp, ii, [0, 0, -1]);
      bld.add({
        p: pp, i: ii, mat: MAT_CLOTH, w: () => [[B.chest, 1]],
        color: (x, y) => {
          const edge = Math.min(x - x0, x1 - x, y - y0, y1 - y);
          const top = y1 - y < 0.012 ? 0.93 : 1;
          return mulc(C.shirt, (edge < 0.0035 ? 0.88 : 0.985) * top);
        },
      });
    }
    // אבזם החגורה
    const bz = torsoFront(0, 1.035) - 0.004;
    const buckle = blob({ c: [0, 1.035, bz], r: [0.022, 0.016, 0.004], n: 3.2, seg: [8, 4] });
    bld.add({ ...buckle, mat: MAT_GLOSS, color: C.buckle, w: () => [[B.hips, 1]] });
  }

  // צווארון: עומד + מתקפל, פתוח מלפנים
  {
    const seg = 18, open = 0.42; // רדיאנים פתוחים בחזית
    const mk = (r0, r1, y0, y1, frontDrop) => {
      const p = [], idx = [];
      const rows = 3;
      for (let j = 0; j <= rows; j++) {
        const t = j / rows;
        for (let k = 0; k <= seg; k++) {
          // זווית: 0 = אחורה (+Z), מסביב עד החזית משני הצדדים
          const a = -Math.PI + open / 2 + ((Math.PI * 2 - open) * k) / seg;
          const front = Math.pow(Math.max(0, -Math.cos(a)), 3); // 1 בחזית
          const rr = r0 + (r1 - r0) * t;
          const y = y0 + (y1 - y0) * t - frontDrop * front * (1 - t);
          p.push(Math.sin(a) * rr * 1.05, y, 0.014 + Math.cos(a) * rr);
        }
      }
      for (let j = 0; j < rows; j++) for (let k = 0; k < seg; k++) {
        const a = j * (seg + 1) + k, b = a + 1, c = a + seg + 1, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
      return { p, i: idx };
    };
    // הפס העומד (פנימי) והחלק המתקפל (חיצוני, יורד לחודים בחזית)
    const stand = mk(0.07, 0.066, 1.505, 1.556, 0.0);
    const fall = mk(0.083, 0.071, 1.496, 1.56, 0.042);
    for (const part of [stand, fall]) {
      // הצווארון חייב להיראות משני הצדדים — מכפילים עם כיוון הפוך
      const back = { p: part.p.slice(), i: part.i.slice() };
      for (let k = 0; k < back.i.length; k += 3) { const t = back.i[k + 1]; back.i[k + 1] = back.i[k + 2]; back.i[k + 2] = t; }
      const cw = chainW([[B.neck, 9], [B.chest, DIM.neckY + 0.03]], 0.04);
      bld.add({ ...part, mat: MAT_CLOTH, color: (x, y, z) => mulc(C.shirt, part === stand ? 0.9 : 1), w: (x, y) => cw(y) });
      bld.add({ ...back, mat: MAT_CLOTH, color: mulc(C.shirt, 0.84), w: (x, y) => cw(y) });
    }
  }

  // ===== צוואר =====
  {
    const rings = [];
    for (const [y, rx, rz, z] of [[1.47, 0.062, 0.064, 0.016], [1.52, 0.058, 0.06, 0.016], [1.56, 0.056, 0.058, 0.014], [1.60, 0.057, 0.058, 0.012], [1.64, 0.058, 0.058, 0.014]]) {
      rings.push({ c: [0, y, z], rx, rf: rz, rb: rz, n: 2 });
    }
    const part = loft(rings, 16);
    const nw = chainW([[B.head, 9], [B.neck, DIM.headY + 0.015], [B.chest, DIM.neckY - 0.01]], 0.03);
    bld.add({ ...part, mat: MAT_SKIN, color: (x, y, z) => mulc(C.skin, 0.84 + 0.16 * smooth(1.5, 1.575, y) - 0.1 * gauss(y - 1.585, 0.02) * (z < 0 ? 1 : 0)), w: (x, y) => nw(y) });
  }

  // ===== ראש =====
  // רשת צפופה בפנים (אזימוט וגובה לא אחידים), האף והסנטר — עיוות של הרשת עצמה (בלי "גושים" מודבקים)
  const HC = [0, 1.676, 0.0], HR = [0.0775, 0.112, 0.099];
  const noseP = (X, v) => {
    // בליטה קדימה (מטרים): גשר → קצה → בסיס, וכנפי האף
    const vb = 0.2, vt = -0.25;
    let P = 0;
    if (v < vb + 0.06) {
      const t = clamp01((vb - v) / (vb - vt));
      const sig = 0.0058 + 0.0042 * t;
      const ridge = (0.0018 + 0.0165 * Math.pow(t, 1.7)) * smooth(vb + 0.06, vb - 0.04, v) * (1 - smooth(vt, vt - 0.085, v));
      P += ridge * Math.exp(-((X / sig) ** 2));
    }
    P += 0.0052 * gauss(v - vt + 0.012, 0.05) * Math.exp(-((X / 0.0092) ** 2)); // קצה מעוגל
    P += 0.0062 * gauss(v + 0.295, 0.042) * (gauss(Math.abs(X) - 0.0128, 0.0062)); // כנפיים
    return P;
  };
  const headDeform = (x, y, z, u, v, w) => {
    let X = x, Y = y, Z = z;
    const wf = -w;
    if (wf > 0.5) Z = -(0.5 + (wf - 0.5) * 0.7) * HR[2];
    // לסת: מתצרת למטה, אבל עם זווית לסת רחבה וסנטר מרובע מעט
    const jaw = smooth(-0.25, -1.0, v);
    // מתחת לעצמות הלחיים החתך "מרובע" יותר — לסת גברית ולא סנטר מחודד
    const box = 0.28 * smooth(-0.25, -0.85, v);
    const cmax = Math.sqrt(Math.max(1e-6, 1 - v * v));
    X *= 1 + box * (1 - Math.min(1, (u / cmax) ** 2));
    X *= 1 - 0.2 * jaw;
    X *= 1 + 0.22 * smooth(-0.3, -0.75, v);
    X *= 1 + 0.07 * gauss(v + 0.58, 0.16) * gauss(w - 0.05, 0.42); // זווית הלסת
    if (w > 0) Z *= 1 - 0.4 * smooth(-0.1, -0.95, v); else Z *= 1 - 0.05 * jaw;
    if (v < -0.6 && w < 0) Z -= 0.0065 * smooth(-0.6, -0.92, v) * gauss(u, 0.42); // סנטר
    if (v < -0.85) Y -= 0.006 * smooth(-0.85, -1, v) * (w < 0 ? 1 : 0.3);
    X *= 1 + 0.05 * gauss(v + 0.1, 0.25) * (w < 0 ? 1 : 0.35); // לחיים
    X *= 1 - 0.03 * gauss(v - 0.32, 0.18) * gauss(w + 0.3, 0.5); // רקות
    if (w > 0 && v > -0.2) Z *= 1.035; // עורף
    if (w < -0.35) {
      const fr = smooth(-0.35, -0.6, w);
      Z -= 0.005 * gauss(v - 0.27, 0.08) * gauss(u, 0.6) * fr; // רכס הגבות
      Z += 0.0062 * gauss(v - 0.125, 0.075) * gauss(Math.abs(u) - 0.39, 0.16) * fr; // שקעי העיניים
      Z -= 0.003 * gauss(v + 0.08, 0.1) * gauss(Math.abs(u) - 0.5, 0.16) * fr; // עצמות לחיים
      Z -= noseP(X, v) * fr;
      Z -= 0.0042 * gauss(v + 0.475, 0.05) * gauss(X, 0.018) * fr; // שפה עליונה
      Z -= 0.0046 * gauss(v + 0.6, 0.048) * gauss(X, 0.016) * fr; // שפה תחתונה
      Z += 0.0022 * gauss(v + 0.537, 0.022) * gauss(X, 0.021) * fr; // קו הפה
      Z += 0.003 * gauss(v + 0.7, 0.05) * gauss(X, 0.02) * fr; // שקע מתחת לשפה
    }
    return [X, Y, Z];
  };
  const headPoint = (az, el) => {
    const u = Math.cos(el) * Math.sin(az), v = Math.sin(el), w = Math.cos(el) * Math.cos(az);
    const q = headDeform(u * HR[0], v * HR[1], w * HR[2], u, v, w);
    return [HC[0] + q[0], HC[1] + q[1], HC[2] + q[2]];
  };
  const faceZ = (x, y) => {
    let best = null, bd = Infinity;
    let az0 = Math.PI, el0 = 0, span = 1.2;
    for (let pass = 0; pass < 5; pass++) {
      for (let a = -6; a <= 6; a++) for (let e = -6; e <= 6; e++) {
        const az = az0 + (a / 6) * span, el = el0 + (e / 6) * span;
        const q = headPoint(az, el);
        const d = (q[0] - x) ** 2 + (q[1] - y) ** 2;
        if (d < bd) { bd = d; best = [az, el, q[2]]; }
      }
      az0 = best[0]; el0 = best[1]; span /= 4;
    }
    return best[2];
  };
  const headW = () => [[B.head, 1]];
  {
    const NA = 42, NE = 30, EL0 = -0.22;
    const p = [], idx = [], vv = [];
    for (let j = 0; j <= NE; j++) {
      const t = -1 + (2 * j) / NE;
      const el = t >= 0 ? EL0 + (Math.PI / 2 - EL0) * Math.pow(t, 1.35) : EL0 - (Math.PI / 2 + EL0) * Math.pow(-t, 1.35);
      for (let k = 0; k < NA; k++) {
        const sv = -1 + (2 * k) / NA;
        const az = Math.PI + Math.PI * Math.sign(sv) * Math.pow(Math.abs(sv), 1.45);
        const q = headPoint(az, el);
        p.push(q[0], q[1], q[2]);
        vv.push(Math.sin(el));
      }
    }
    for (let j = 0; j < NE; j++) for (let k = 0; k < NA; k++) {
      const a = j * NA + k, b2 = j * NA + ((k + 1) % NA), c = (j + 1) * NA + k, d = (j + 1) * NA + ((k + 1) % NA);
      idx.push(a, b2, c, b2, d, c);
    }
    fixWindingRadial(p, idx, HC);
    let vi = 0;
    bld.add({
      p, i: idx, mat: MAT_SKIN, w: headW,
      color: (x, y, z, nx, ny, nz) => {
        let c = C.skin;
        const ly = vv[vi++];
        const front = z < -0.05 ? 1 : 0;
        if (o.stubble) {
          const jaw = smooth(-0.45, -0.7, ly) * (1 - smooth(0.0, 0.05, z)) * (1 - gauss(x, 0.012) * gauss(ly + 0.53, 0.06));
          const lipUp = gauss(ly + 0.42, 0.04) * gauss(x, 0.02) * front;
          c = mixc(c, mixc(C.skin, C.hair, 0.5), 0.16 * Math.min(1, jaw + lipUp * 0.6));
        }
        let ao = 1 - 0.1 * gauss(ly - 0.12, 0.08) * gauss(Math.abs(x) - 0.03, 0.02) * front; // שקעי העיניים
        ao *= 1 - 0.14 * smooth(-0.75, -0.98, ly) * (z > -0.05 ? 1 : 0.4); // מתחת לסנטר
        ao *= 1 - 0.18 * gauss(ly + 0.31, 0.03) * gauss(Math.abs(x) - 0.007, 0.006) * (ny < -0.2 ? 1 : 0) * front; // נחיריים
        c = mulc(c, ao);
        // שפתיים — גוון ורדרד־חום
        const lipU = gauss(ly + 0.475, 0.03) * gauss(x, 0.016), lipL = gauss(ly + 0.59, 0.035) * gauss(x, 0.014);
        c = mixc(c, C.lip, Math.min(0.85, 0.8 * lipU + 0.9 * lipL) * front);
        c = mulc(c, 1 - 0.5 * gauss(ly + 0.537, 0.02) * gauss(x, 0.019) * front);
        // לחיים מעט חמות
        c = mixc(c, C.lip, 0.1 * gauss(ly + 0.12, 0.18) * gauss(Math.abs(x) - 0.045, 0.025) * front);
        return c;
      },
    });

    // שפתיים: שתי בליטות דקות וקו פה כהה — עדינות, שקועות ברובן בפנים
    {
      const yU = 1.6215, yL = 1.6105, yM = 1.6162;
      const up = blob({ c: [0, yU, faceZ(0, yU) + 0.0021], r: [0.0185, 0.0036, 0.0036], seg: [12, 4],
        deform: (x, y, z) => [x, y - 0.0016 * (x / 0.0185) ** 2 + (y > 0 ? 0.0008 * gauss(x, 0.004) * -1 : 0), z + 0.0034 * (x / 0.0185) ** 2] });
      bld.add({ ...up, mat: MAT_SKIN, w: headW, color: mixc(C.skin, C.lip, 0.55) });
      const lo = blob({ c: [0, yL, faceZ(0, yL) + 0.0022], r: [0.0165, 0.0043, 0.0041], seg: [12, 4],
        deform: (x, y, z) => [x, y + 0.0012 * (x / 0.0165) ** 2, z + 0.0034 * (x / 0.0165) ** 2] });
      bld.add({ ...lo, mat: MAT_SKIN, w: headW, color: mixc(C.skin, C.lip, 0.62) });
      const line = blob({ c: [0, yM, faceZ(0, yM) + 0.0016], r: [0.0205, 0.0009, 0.0028], seg: [12, 3],
        deform: (x, y, z) => [x, y + 0.0011 * (x / 0.0205) ** 2, z + 0.0036 * (x / 0.0205) ** 2] });
      bld.add({ ...line, mat: MAT_SKIN, w: headW, color: mulc(C.lip, 0.45) });
    }

    // עיניים: לובן, קשתית, אישון, קו ריסים, עפעף; גבות; אוזניים
    for (const sx of [-1, 1]) {
      const ex = sx * 0.0315, ey = 1.6855;
      const ez = faceZ(ex, ey) + 0.0042;
      const scl = blob({ c: [ex, ey, ez], r: [0.0125, 0.0078, 0.0072], seg: [12, 7] });
      bld.add({ ...scl, mat: MAT_GLOSS, w: headW, color: C.sclera });
      const iris = blob({ c: [ex - sx * 0.0004, ey + 0.0004, ez - 0.006], r: [0.0059, 0.0059, 0.0021], seg: [10, 4] });
      bld.add({ ...iris, mat: MAT_GLOSS, w: headW, color: C.iris });
      const pupil = blob({ c: [ex - sx * 0.0004, ey + 0.0004, ez - 0.0079], r: [0.0024, 0.0024, 0.0007], seg: [6, 3] });
      bld.add({ ...pupil, mat: MAT_GLOSS, w: headW, color: [0.008, 0.008, 0.008] });
      const lid = blob({ c: [ex, ey + 0.0074, ez - 0.004], r: [0.0138, 0.0019, 0.0046], seg: [10, 4],
        deform: (x, y, z) => [x, y - 0.0042 * (x / 0.0138) ** 2, z + 0.0022 * (x / 0.0138) ** 2] });
      bld.add({ ...lid, mat: MAT_SKIN, w: headW, color: mulc(C.brow, 1.1) });
      const lidSkin = blob({ c: [ex, ey + 0.0103, ez - 0.0024], r: [0.0146, 0.0034, 0.0052], seg: [10, 4],
        deform: (x, y, z) => [x, y - 0.0036 * (x / 0.0146) ** 2, z] });
      bld.add({ ...lidSkin, mat: MAT_SKIN, w: headW, color: mulc(C.skin, 0.9) });
      const low = blob({ c: [ex, ey - 0.0075, ez - 0.003], r: [0.012, 0.0018, 0.0042], seg: [8, 3],
        deform: (x, y, z) => [x, y + 0.002 * (x / 0.012) ** 2, z + 0.0015 * (x / 0.012) ** 2] });
      bld.add({ ...low, mat: MAT_SKIN, w: headW, color: mulc(C.skin, 0.88) });
      const bx = sx * 0.0345, by = 1.7045;
      const brow = blob({ c: [bx, by, faceZ(bx, by) - 0.0004], r: [0.0188, 0.0033, 0.0038], seg: [10, 4], m: rotM(0, sx * 0.22, sx * -0.06),
        deform: (x, y, z) => [x, y - 0.0026 * (x / 0.0188) ** 2 + (sx * x > 0 ? -0.0016 * (x / 0.0188) ** 2 : 0.0006), z + 0.003 * (x / 0.0188) ** 2] });
      bld.add({ ...brow, mat: MAT_SKIN, w: headW, color: C.brow });
      const ear = blob({ c: [sx * (HR[0] - 0.001), 1.674, 0.012], r: [0.0085, 0.028, 0.0175], seg: [10, 7], m: rotM(-0.14, sx * 0.14, 0),
        deform: (x, y, z) => [x * (1 - 0.35 * (y < 0 ? -y / 0.028 : 0)), y, z * (1 - 0.25 * (y < -0.01 ? 1 : 0))] });
      bld.add({ ...ear, mat: MAT_SKIN, w: headW, color: (x) => mulc(C.skin, Math.abs(x) > HR[0] + 0.004 ? 0.97 : 0.8) });
    }

    // שיער קצר: כיפה מעל הגולגולת לפי קו שיער, עם דעיכה לעור בקצוות ("פייד")
    {
      const su = 32, sv = 10;
      const p = [], idx = [], cols = [];
      // קו השיער (גובה מנורמל v) לפי זווית: 0 = אחורה, π = קדימה
      const hairline = (az) => {
        const f = Math.cos(az); // 1 אחורה, ‎-1 קדימה
        const side = Math.abs(Math.sin(az));
        const front = 0.46 + 0.07 * gauss(Math.abs(Math.sin(az)) - 0.5, 0.17) - 0.015 * gauss(Math.sin(az), 0.12); // מצח: מפרצים קלים ברקות
        const temple = 0.26;
        const back = -0.42;
        if (f < 0) return front + (temple - front) * Math.pow(side, 2.2);
        // מאחור: מהרקה, מעל האוזן, עד העורף
        const aboveEar = 0.2 - 0.05 * side;
        return aboveEar + (back - aboveEar) * Math.pow(f, 1.3);
      };
      for (let j = 0; j <= sv; j++) {
        for (let k = 0; k < su; k++) {
          const az = (k / su) * Math.PI * 2;
          const vh = hairline(az);
          const elMin = Math.asin(Math.max(-1, Math.min(1, vh)));
          const t = j / sv; // 0 למעלה, 1 בקו השיער
          const el = Math.PI / 2 - (Math.PI / 2 - elMin) * Math.pow(t, 0.9);
          const q = headPoint(az, el);
          const dx = q[0] - HC[0], dy = q[1] - HC[1], dz = q[2] - HC[2];
          const L = Math.hypot(dx, dy, dz);
          // עובי: נפח קטן למעלה, דק מאוד בקצוות
          const top = Math.sin(el);
          const thick = (0.004 + 0.0105 * smooth(0.1, 0.9, top) + 0.002 * (Math.cos(az) > 0 ? 1 : 0)) * (1 - smooth(0.72, 1.0, t)) + 0.0009;
          const front = Math.cos(az) < 0 ? -Math.cos(az) : 0;
          const lift = 0.003 * front * smooth(0.6, 0.9, t) * (1 - smooth(0.95, 1, t)); // מעט נפח מעל המצח
          const s = (L + thick + lift) / L;
          p.push(HC[0] + dx * s, HC[1] + dy * s, HC[2] + dz * s);
          cols.push(t);
        }
      }
      for (let j = 0; j < sv; j++) for (let k = 0; k < su; k++) {
        const a = j * su + k, b = j * su + ((k + 1) % su), c = (j + 1) * su + k, d = (j + 1) * su + ((k + 1) % su);
        idx.push(a, b, c, b, d, c);
      }
      // מכסה בפסגה
      fixWindingRadial(p, idx, HC);
      let vi = 0;
      bld.add({
        p, i: idx, mat: MAT_SKIN, w: headW,
        color: (x, y, z) => {
          const t = cols[vi++];
          return mixc(C.hair, mixc(C.skin, C.hair, 0.45), smooth(0.8, 1.0, t));
        },
      });
      if (o.kippah) {
        // כיפה קטנה על הקודקוד (אופציה — כבויה כברירת מחדל)
        const kp = [], ki = [];
        const d0 = new THREE.Vector3(0, Math.sin(1.15), Math.cos(1.15));
        const t1 = new THREE.Vector3(1, 0, 0), t2 = new THREE.Vector3().crossVectors(d0, t1);
        const R = 5, S = 24;
        for (let r = 0; r <= R; r++) for (let k = 0; k < S; k++) {
          const ang = (0.5 * r) / R, ph = (k / S) * Math.PI * 2;
          const d = d0.clone().multiplyScalar(Math.cos(ang)).addScaledVector(t1, Math.cos(ph) * Math.sin(ang)).addScaledVector(t2, Math.sin(ph) * Math.sin(ang));
          const q = headPoint(Math.atan2(d.x, d.z), Math.asin(d.y));
          const s2 = 1 + (0.017 - 0.004 * (r / R)) / Math.hypot(q[0] - HC[0], q[1] - HC[1], q[2] - HC[2]);
          kp.push(HC[0] + (q[0] - HC[0]) * s2, HC[1] + (q[1] - HC[1]) * s2, HC[2] + (q[2] - HC[2]) * s2);
        }
        for (let r = 0; r < R; r++) for (let k = 0; k < S; k++) {
          const a = r * S + k, b = r * S + ((k + 1) % S), c = (r + 1) * S + k, d = (r + 1) * S + ((k + 1) % S);
          ki.push(a, b, c, b, d, c);
        }
        fixWindingRadial(kp, ki, HC);
        bld.add({ p: kp, i: ki, mat: MAT_CLOTH, w: headW, color: C.kippah });
      }
    }
  }

  // ===== ידיים (שרוולים, חפתים, כפות) =====
  const armPart = (sx) => {
    const x = sx * DIM.shoulderX, z0 = 0.01;
    const prof = [
      // [y, rx, rz, צבע]
      [1.452, 0.012, 0.012, 'sh'],
      [1.446, 0.040, 0.044, 'sh'],
      [1.432, 0.055, 0.057, 'sh'],
      [1.41, 0.059, 0.06, 'sh'], // כתף
      [1.390, 0.056, 0.058, 'sh'],
      [1.320, 0.050, 0.053, 'sh'],
      [1.240, 0.047, 0.049, 'sh'],
      [1.175, 0.044, 0.046, 'sh'], // מרפק
      [1.120, 0.045, 0.047, 'sh'],
      [1.050, 0.042, 0.043, 'sh'],
      [0.985, 0.038, 0.037, 'sh'],
      [0.958, 0.036, 0.034, 'sh'],
      [0.958, 0.038, 0.036, 'cuff'],
      [0.912, 0.036, 0.034, 'cuff'],
      [0.912, 0.024, 0.022, 'cuffIn'],
      [0.918, 0.0265, 0.0235, 'skin'],
      [0.895, 0.0255, 0.021, 'skin'],
      [0.875, 0.024, 0.02, 'skin'],
    ];
    if (o.sleeves === 'rolled') {
      // שרוול מקופל מעל המרפק: מתחתיו — עור
      for (const r of prof) if (r[0] < 1.12 && r[3] !== 'skin') { r[3] = r[0] > 1.075 ? 'cuff' : 'skin'; if (r[3] === 'skin') { r[1] *= 0.9; r[2] *= 0.9; } }
    }
    const rings = prof.map(([y, rx, rz, col]) => ({ c: [x, y, z0], rx, rf: rz, rb: rz, n: 2, col }));
    const seg = 12;
    const part = loft(rings, seg);
    const cols = [];
    for (const r of rings) for (let k = 0; k < seg; k++) cols.push(r.col);
    const ua = sx < 0 ? B.upperArmL : B.upperArmR, fa = sx < 0 ? B.foreArmL : B.foreArmR, hd = sx < 0 ? B.handL : B.handR;
    const aw = chainW([[ua, 9], [fa, DIM.elbowY], [hd, DIM.wristY - 0.01]], 0.035);
    let vi = 0;
    bld.add({
      ...part, mat: MAT_CLOTH,
      color: (px, py, pz) => {
        const tag = cols[vi++];
        if (tag === 'skin') return C.skin;
        if (tag === 'cuffIn') return mulc(C.shirt, 0.6);
        const inner = (px - x) * -sx; // צד פנימי (לכיוון הגוף)
        let ao = 1 - 0.1 * smooth(0.0, 0.04, inner) * smooth(1.42, 1.3, py);
        if (tag === 'cuff') ao *= 0.97;
        ao *= 1 - 0.1 * gauss(py - 0.958, 0.006);
        ao *= 1 - 0.06 * gauss(py - DIM.elbowY, 0.03) * (pz > z0 ? 1 : 0); // קפלים במרפק
        return mulc(C.shirt, ao);
      },
      w: (px, py) => {
        const ws = aw(py);
        if (py > 1.40) ws.push([B.chest, 0.6 * smooth(1.40, 1.475, py)]);
        return ws;
      },
    });
    return part;
  };
  armPart(-1); armPart(1);

  // כף יד (שמאל; ימין — שיקוף). הכף פונה פנימה (+X לשמאל), האגודל קדימה (‎-Z)
  const handParts = () => {
    const parts = [];
    const ox = -DIM.shoulderX, oy = DIM.wristY, oz = 0.01;
    const palm = blob({ c: [ox + 0.002, oy - 0.052, oz], r: [0.0155, 0.05, 0.041], n: 2.8, seg: [10, 7],
      deform: (x, y, z) => [x * (1 - 0.25 * smooth(0.02, -0.05, y)), y, z * (1 + 0.08 * smooth(0.02, -0.04, y))] });
    parts.push(palm);
    const fingers = [[-0.0255, 0.074, 0.0095], [-0.0085, 0.081, 0.0098], [0.0085, 0.077, 0.0095], [0.0245, 0.063, 0.0087]];
    for (const [fz, flen, fr] of fingers) {
      const L1 = flen * 0.55, L2 = flen * 0.45;
      const base = [ox + 0.003, oy - 0.096, oz + fz];
      const c1 = 0.3, c2 = 0.58; // כיפוף טבעי ורפוי (לכיוון הכף)
      const m1 = rotM(0, 0, c1);
      const seg1 = blob({ c: [0, 0, 0], r: [fr, L1 / 2 + fr * 0.5, fr * 1.05], seg: [6, 4], n: 2.3 });
      const t1 = new THREE.Matrix4().makeTranslation(base[0], base[1], base[2]).multiply(m1).multiply(new THREE.Matrix4().makeTranslation(0, -L1 / 2, 0));
      parts.push(applyM(seg1, t1));
      const tip = new THREE.Vector3(0, -L1, 0).applyMatrix4(new THREE.Matrix4().makeTranslation(base[0], base[1], base[2]).multiply(m1));
      const seg2 = blob({ c: [0, 0, 0], r: [fr * 0.92, L2 / 2 + fr * 0.4, fr * 0.97], seg: [6, 4], n: 2.3 });
      const t2 = new THREE.Matrix4().makeTranslation(tip.x, tip.y, tip.z).multiply(rotM(0, 0, c1 + c2)).multiply(new THREE.Matrix4().makeTranslation(0, -L2 / 2, 0));
      parts.push(applyM(seg2, t2));
    }
    // אגודל
    const th1 = blob({ c: [0, 0, 0], r: [0.0115, 0.022, 0.0115], seg: [6, 4], n: 2.2 });
    const tm = new THREE.Matrix4().makeTranslation(ox + 0.004, oy - 0.03, oz - 0.034).multiply(rotM(0.42, 0, 0.26)).multiply(new THREE.Matrix4().makeTranslation(0, -0.02, 0));
    parts.push(applyM(th1, tm));
    const th2 = blob({ c: [0, 0, 0], r: [0.0102, 0.019, 0.0102], seg: [6, 4], n: 2.2 });
    const tm2 = new THREE.Matrix4().makeTranslation(ox + 0.004, oy - 0.03, oz - 0.034).multiply(rotM(0.42, 0, 0.26)).multiply(new THREE.Matrix4().makeTranslation(0, -0.042, 0)).multiply(rotM(0.1, 0, 0.3)).multiply(new THREE.Matrix4().makeTranslation(0, -0.017, 0));
    parts.push(applyM(th2, tm2));
    return parts;
  };
  for (const part of handParts()) {
    bld.add({ ...part, mat: MAT_SKIN, w: () => [[B.handL, 1]], color: (x) => mulc(C.skin, x > -DIM.shoulderX + 0.008 ? 0.93 : 1) });
    bld.add({ ...mirror(part), mat: MAT_SKIN, w: () => [[B.handR, 1]], color: (x) => mulc(C.skin, x < DIM.shoulderX - 0.008 ? 0.93 : 1) });
  }

  // ===== רגליים (מכנסיים) =====
  const legPart = (sx) => {
    const x = sx * DIM.legX;
    const prof = [
      [1.0, 0.07, 0.075, 0.0], [0.95, 0.089, 0.093, 0.0], [0.88, 0.086, 0.09, -0.002], [0.78, 0.079, 0.083, -0.003],
      [0.66, 0.071, 0.075, -0.003], [0.56, 0.063, 0.067, -0.003], [0.505, 0.061, 0.065, -0.004], [0.45, 0.06, 0.064, -0.002],
      [0.36, 0.059, 0.063, 0.0], [0.26, 0.057, 0.061, 0.0], [0.16, 0.056, 0.06, 0.0], [0.085, 0.057, 0.061, 0.0],
      [0.04, 0.058, 0.063, 0.002], [0.04, 0.05, 0.054, 0.002], [0.07, 0.042, 0.045, 0.004],
    ];
    const rings = prof.map(([y, rx, rz, z]) => ({ c: [x + sx * (y > 0.9 ? 0 : 0.0), y, z], rx, rf: rz, rb: rz, n: 2.1 }));
    const part = loft(rings, 12);
    const th = sx < 0 ? B.thighL : B.thighR, sh = sx < 0 ? B.shinL : B.shinR;
    const lw = chainW([[B.hips, 9], [th, DIM.thighY + 0.02], [sh, DIM.kneeY]], 0.045);
    bld.add({
      ...part, mat: MAT_CLOTH,
      color: (px, py, pz) => {
        const inner = (px - x) * -sx;
        let ao = 1 - 0.18 * smooth(0.0, 0.06, inner) * smooth(0.7, 0.88, py);
        ao *= 1 + 0.06 * gauss(px - x, 0.012) * (pz < 0 ? 1 : 0) * (py < 0.85 ? 1 : 0); // קפל גיהוץ בחזית
        ao *= 1 - 0.08 * gauss(py - 0.47, 0.03) * (pz > 0 ? 1 : 0);
        if (py < 0.045) ao *= 0.7;
        return mulc(C.trousers, ao);
      },
      w: (px, py) => lw(py),
    });
  };
  legPart(-1); legPart(1);

  // ===== נעליים: לופט לאורך הכף, עם סוליה =====
  const shoePart = (sx) => {
    const x = sx * DIM.legX;
    // [z, rx (חצי רוחב), גובה עליון, תחתית, מרכז x (הכף פונה מעט החוצה)]
    const prof = [
      [0.072, 0.012, 0.075, 0.0], [0.066, 0.034, 0.098, 0.0], [0.045, 0.042, 0.105, 0.0], [0.01, 0.044, 0.1, 0.0],
      [-0.04, 0.046, 0.085, 0.0], [-0.09, 0.05, 0.068, 0.0], [-0.14, 0.05, 0.056, 0.0], [-0.18, 0.045, 0.047, 0.0],
      [-0.205, 0.034, 0.038, 0.0], [-0.218, 0.018, 0.03, 0.0], [-0.222, 0.004, 0.024, 0.0],
    ];
    const rings = prof.map(([z, rx, top, bot]) => {
      const cy = (top + bot) / 2, hh = (top - bot) / 2;
      return { c: [x + sx * 0.004 * (-z / 0.22), cy, z], a: [1, 0, 0], b: [0, 1, 0], rx, rf: hh, rb: hh, nf: 5, nb: 2.2 };
    });
    const part = loft(rings, 12, { capStart: true, capEnd: true });
    const ft = sx < 0 ? B.footL : B.footR;
    bld.add({
      ...part, mat: MAT_GLOSS,
      color: (px, py, pz) => {
        if (py < 0.017) return C.sole;
        let c = C.shoe;
        if (py > 0.09 && pz > -0.03) c = mulc(c, 0.75); // פתח הנעל
        // תפר מעל האצבעות
        c = mulc(c, 1 - 0.3 * gauss(pz + 0.1, 0.004) * smooth(0.05, 0.07, py));
        return c;
      },
      w: () => [[ft, 1]],
    });
  };
  shoePart(-1); shoePart(1);

  bld.scaleBone(B.head, [0, 1.585, 0.01], 1.04);
  const geometry = bld.build();

  // ---------- שלד ----------
  const bones = {};
  for (const name of BONES) {
    const b = new THREE.Bone();
    b.name = name;
    bones[name] = b;
  }
  for (const name of BONES) {
    const j = JOINT[name];
    const par = PARENT[name];
    if (par) {
      const pj = JOINT[par];
      bones[name].position.set(j[0] - pj[0], j[1] - pj[1], j[2] - pj[2]);
      bones[par].add(bones[name]);
    } else bones[name].position.set(j[0], j[1], j[2]);
  }
  const skeleton = new THREE.Skeleton(BONES.map((n) => bones[n]));

  const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0, envMapIntensity: 0.5 });
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, envMapIntensity: 0.4 });
  const gloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.05, envMapIntensity: 0.9 });
  cloth.name = 'yosef-cloth'; skin.name = 'yosef-skin'; gloss.name = 'yosef-gloss';
  const mesh = new THREE.SkinnedMesh(geometry, [cloth, skin, gloss]);
  mesh.name = 'yosef';
  mesh.add(bones.root);
  mesh.bind(skeleton);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  return {
    mesh, bones, skeleton, materials: [cloth, skin, gloss],
    triangles: geometry.index.count / 3,
    dispose() {
      geometry.dispose();
      for (const m of [cloth, skin, gloss]) m.dispose();
      skeleton.dispose();
    },
  };
}

function applyM(part, m) {
  const p = part.p.slice();
  const v = new THREE.Vector3();
  for (let k = 0; k < p.length; k += 3) {
    v.set(p[k], p[k + 1], p[k + 2]).applyMatrix4(m);
    p[k] = v.x; p[k + 1] = v.y; p[k + 2] = v.z;
  }
  return { p, i: part.i };
}

function fixFacing(p, idx, dir) {
  let score = 0;
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    score += (uy * vz - uz * vy) * dir[0] + (uz * vx - ux * vz) * dir[1] + (ux * vy - uy * vx) * dir[2];
  }
  if (score < 0) for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
}

function fixWindingRadial(p, idx, c) {
  let score = 0;
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k] * 3, b = idx[k + 1] * 3, cc = idx[k + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[cc] - p[a], vy = p[cc + 1] - p[a + 1], vz = p[cc + 2] - p[a + 2];
    score += (uy * vz - uz * vy) * (p[a] - c[0]) + (uz * vx - ux * vz) * (p[a + 1] - c[1]) + (ux * vy - uy * vx) * (p[a + 2] - c[2]);
  }
  if (score < 0) for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
}
