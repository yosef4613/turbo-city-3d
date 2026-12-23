// יוסף יהודה — הדמות בקוד בלבד (בלי קובצי מודל): SkinnedMesh אחד, 3 חומרים = 3 קריאות ציור (בד · עור ושיער · מבריק),
// שלד של 18 עצמות, ‎~9.8 אלף משולשים. "ריאליזם מסוגנן": פרופורציות אמיתיות (1.78 מ'), צורות נקיות, פרטים מעטים ומדויקים —
// חולצה מכופתרת לבנה (צווארון, פס כפתורים, כיס, חפתים), מכנסיים ארוכים כהים, חגורה, נעלי עור כהות.
// הראש (פנים חלקות, עיניים, עפעפיים, אוזניים, שיער קצר, זקן קצר אופציונלי) — head.js; כפות ידיים עם אצבעות — handParts.
// טקסטורות Canvas קטנות בלבד: ראש 512² (+ חספוס 128²), קשתית 128², אריג 64².
// הצירים (מרחב הדמות): Y למעלה, הדמות מסתכלת אל ‎-Z, ימין הדמות = ‎+X. כל העצמות בתנוחת הבסיס — סיבוב אפס,
// הגפיים מצביעות אל ‎-Y (הידיים תלויות, כפות פונות פנימה). התנועה עצמה — animator.js.
import * as THREE from 'three';
import { buildHead, HEAD_O, patchMaterial, weaveCanvas } from './head.js';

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

// מערכות הבגדים בארון של הבית: חולצה, מכנסיים, חגורה. הראשונה — הלבוש הרגיל (LOOK)
export const OUTFITS = [
  { id: 'white', name: 'חולצה לבנה, מכנסיים כהים', shirt: LOOK.shirt, trousers: LOOK.trousers, belt: LOOK.belt },
  { id: 'blue', name: 'חולצה תכלת, מכנסיים כחולים', shirt: 0x9dbfe0, trousers: 0x1f2c47, belt: 0x2a1c14 },
  { id: 'navy', name: 'חולצת עבודה כחולה', shirt: 0x2c4a78, trousers: 0x2b2d31, belt: 0x15110e },
  { id: 'turbo', name: 'חולצת צוות טורבו', shirt: 0xf5b700, trousers: 0x22262d, belt: 0x15110e },
  { id: 'green', name: 'חולצה ירוקה, מכנסי חאקי', shirt: 0x3f6b52, trousers: 0x8a7a5c, belt: 0x4a3322 },
  { id: 'gray', name: 'חולצה אפורה, מכנסיים שחורים', shirt: 0x8f969e, trousers: 0x17191d, belt: 0x15110e },
];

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
const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mulc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

// ---------- בונה הרשת ----------
// כל חלק: קודקודים, משולשים, צבע לקודקוד, חומר, ומשקלי עצמות (פונקציה של המיקום בתנוחת הבסיס).
class Builder {
  constructor() {
    this.pos = []; this.nrm = []; this.col = []; this.uv = []; this.si = []; this.sw = [];
    this.idx = [[], [], []];
  }
  // part: {p:[x,y,z...], i:[...], n?:[...] (נורמלים מוכנים), uv?:[...] (מפה; בלי — uv שלילי = בלי מפה),
  //        cols?:[r,g,b...] | color:(x,y,z,nx,ny,nz)=>[r,g,b] | [r,g,b], mat, w:(x,y,z)=>[[bone,weight]...]}
  // בד מקבל uv של אריג (הקרנה לפי הציר הדומיננטי של הנורמל). משולשים מנוונים (שטח אפס, למשל בקטבים) — מושמטים.
  add(part) {
    const { p, i } = part;
    const n = part.n || computeNormals(p, i);
    const base = this.pos.length / 3;
    const cf = part.cols ? null : typeof part.color === 'function' ? part.color : () => part.color;
    const cloth = part.mat === MAT_CLOTH;
    for (let k = 0; k < p.length; k += 3) {
      const x = p[k], y = p[k + 1], z = p[k + 2];
      this.pos.push(x, y, z);
      this.nrm.push(n[k], n[k + 1], n[k + 2]);
      const c = part.cols ? [part.cols[k], part.cols[k + 1], part.cols[k + 2]] : cf(x, y, z, n[k], n[k + 1], n[k + 2]);
      this.col.push(c[0], c[1], c[2]);
      if (part.uv) this.uv.push(part.uv[(k / 3) * 2], part.uv[(k / 3) * 2 + 1]);
      else if (cloth) {
        const ax = Math.abs(n[k]), ay = Math.abs(n[k + 1]), az = Math.abs(n[k + 2]);
        const S = 46; // ~2.2 ס"מ לאריח
        if (ay > ax && ay > az) this.uv.push(x * S, z * S);
        else if (ax > az) this.uv.push(z * S, y * S);
        else this.uv.push(x * S, y * S);
      } else this.uv.push(-1, -1);
      const ws = normW(part.w(x, y, z));
      for (let j = 0; j < 4; j++) {
        this.si.push(ws[j] ? ws[j][0] : 0);
        this.sw.push(ws[j] ? ws[j][1] : 0);
      }
    }
    const dst = this.idx[part.mat];
    for (let k = 0; k < i.length; k += 3) {
      const a = i[k] * 3, b = i[k + 1] * 3, c = i[k + 2] * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
      const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
      if (cx * cx + cy * cy + cz * cz < 1e-18) continue;
      dst.push(i[k] + base, i[k + 1] + base, i[k + 2] + base);
    }
  }
  // הגדלה קלה של כל מה שצמוד לעצם אחת (למשל הראש) סביב נקודה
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
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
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
  // beard: 'short' (זקן קצר מטופח — ברירת המחדל) | 'stubble' (זיפים) | 'none'
  const o = { sleeves: 'long', kippah: false, beard: 'short', ...opts };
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
    // [y, rx, rf (קדימה), rb (אחורה — העורף מתעבה אל הגולגולת), z]
    for (const [y, rx, rz, rb, z] of [[1.47, 0.062, 0.064, 0.064, 0.016], [1.52, 0.058, 0.06, 0.06, 0.016], [1.56, 0.056, 0.058, 0.06, 0.014], [1.60, 0.057, 0.058, 0.068, 0.012], [1.64, 0.058, 0.056, 0.072, 0.014]]) {
      rings.push({ c: [0, y, z], rx, rf: rz, rb, n: 2 });
    }
    const part = loft(rings, 16);
    const nw = chainW([[B.head, 9], [B.neck, DIM.headY + 0.015], [B.chest, DIM.neckY - 0.01]], 0.03);
    bld.add({ ...part, mat: MAT_SKIN, color: (x, y, z) => mulc(C.skin, 0.84 + 0.16 * smooth(1.5, 1.575, y) - 0.1 * gauss(y - 1.585, 0.02) * (z < 0 ? 1 : 0)), w: (x, y) => nw(y) });
  }

  // ===== ראש (head.js): משטח חלק אחד + מפת Canvas, עיניים, עפעפיים, אוזניים =====
  const headW = () => [[B.head, 1]];
  const head = buildHead(C, { beard: o.beard });
  const MATS = { cloth: MAT_CLOTH, skin: MAT_SKIN, gloss: MAT_GLOSS };
  for (const part of head.parts) bld.add({ ...part, mat: MATS[part.mat], w: headW });
  if (o.kippah) {
    // כיפה קטנה על הקודקוד (אופציה — כבויה כברירת מחדל)
    const kp = [], ki = [];
    const R = 4, S = 20, cy = HEAD_O[1] + 0.031, cz = HEAD_O[2] + 0.012;
    const rad = [0.0735 + 0.0075, 0.084 + 0.012, 0.097 + 0.0105];
    const d0 = new THREE.Vector3(0, Math.sin(1.15), Math.cos(1.15));
    const t1 = new THREE.Vector3(1, 0, 0), t2 = new THREE.Vector3().crossVectors(d0, t1);
    for (let r = 0; r <= R; r++) for (let k = 0; k < S; k++) {
      const ang = (0.5 * r) / R, ph = (k / S) * Math.PI * 2;
      const d = d0.clone().multiplyScalar(Math.cos(ang)).addScaledVector(t1, Math.cos(ph) * Math.sin(ang)).addScaledVector(t2, Math.sin(ph) * Math.sin(ang));
      const l = 1 / Math.hypot(d.x / rad[0], d.y / rad[1], d.z / rad[2]);
      const lift = 1 + (0.002 - 0.0015 * (r / R)) / l;
      kp.push(d.x * l * lift, cy + d.y * l * lift, cz + d.z * l * lift);
    }
    for (let r = 0; r < R; r++) for (let k = 0; k < S; k++) {
      const a2 = r * S + k, b2 = r * S + ((k + 1) % S), c2 = (r + 1) * S + k, d2 = (r + 1) * S + ((k + 1) % S);
      ki.push(a2, b2, c2, b2, d2, c2);
    }
    fixWindingRadial(kp, ki, [0, cy, cz]);
    bld.add({ p: kp, i: ki, mat: MAT_CLOTH, w: headW, color: C.kippah });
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

  // כף יד (שמאל; ימין — שיקוף): כף, 4 אצבעות בשלושה פרקים ואגודל, בכיפוף רפוי טבעי.
  // הכף פונה פנימה (+X לשמאל), האגודל קדימה (‎-Z). צבע: כף היד בהירה וורודה מעט, ציפורניים, פרקים.
  for (const part of handParts(C)) {
    bld.add({ ...part, mat: MAT_SKIN, w: () => [[B.handL, 1]] });
    const mp = mirror(part);
    bld.add({ ...mp, cols: part.cols, mat: MAT_SKIN, w: () => [[B.handR, 1]] });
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

  // ===== אוזניות (מכונה 92) — אחרונות בחומר האחרון, ולכן בסוף האינדקס: מציגים ומסתירים ב-setDrawRange בלבד —
  // בלי קריאת ציור נוספת, בלי חומר ובלי הידור. קשת מאחורי העורף (לא נוגעת בשיער, בכיפה או בכובע). =====
  const barePart = bld.idx[0].length + bld.idx[1].length + bld.idx[2].length;
  for (const part of phoneParts()) {
    bld.add({ ...part, mat: MAT_GLOSS, w: headW });
    bld.add({ ...mirror(part), cols: part.cols, color: part.color, mat: MAT_GLOSS, w: headW });
  }
  const geometry = bld.build();
  geometry.setDrawRange(0, barePart);
  const setPhones = (on) => geometry.setDrawRange(0, on ? Infinity : barePart);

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

  // חומרים (3 = 3 קריאות ציור): בד — מחוספס עם אריג עדין (64²) · עור ושיער — מפת הראש (512²) ועטיפת אור אדמדמה
  // · מבריק — עיניים (מפת קשתית 128²), כפתורים, אבזם, נעלי עור. קודקוד עם uv שלילי לא מושפע מהמפה.
  const texOf = (cv, repeat) => {
    if (!cv) return null;
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.flipY = false;
    t.anisotropy = 4;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } else { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; }
    return t;
  };
  const weaveTex = texOf(weaveCanvas(), true), headTex = texOf(head.canvas, false), eyeTex = texOf(head.eyeCanvas, false);
  const roughTex = texOf(head.roughCanvas, false);
  if (roughTex) roughTex.colorSpace = THREE.NoColorSpace;
  const cloth = patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, envMapIntensity: 0.45, map: weaveTex }));
  const skin = patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: roughTex ? 1 : 0.56, roughnessMap: roughTex, metalness: 0, envMapIntensity: 0.35, map: headTex }), { skin: true });
  const gloss = patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.0, envMapIntensity: 0.9, map: eyeTex }));
  cloth.name = 'yosef-cloth'; skin.name = 'yosef-skin'; gloss.name = 'yosef-gloss';
  const textures = [weaveTex, headTex, eyeTex, roughTex].filter(Boolean);
  const mesh = new THREE.SkinnedMesh(geometry, [cloth, skin, gloss]);
  mesh.name = 'yosef';
  mesh.add(bones.root);
  mesh.bind(skeleton);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  // החלפת בגדים: צובעים מחדש רק את קודקודי הבד (חולצה / מכנסיים / חגורה), ושומרים על ההצללה האפויה. בלי חומר או קריאת ציור נוספת.
  // הבסיס והסיווג נבנים פעם אחת, בהחלפה הראשונה
  let dress = null;
  function setOutfit(o) {
    const at = geometry.getAttribute('color'), a = at.array;
    if (!dress) {
      const kind = new Uint8Array(a.length / 3), g0 = geometry.groups[MAT_CLOTH], ix = geometry.index.array;
      for (let k = g0.start; k < g0.start + g0.count; k++) {
        const v = ix[k], r = a[v * 3], b = a[v * 3 + 2];
        kind[v] = r > 0.25 ? (r < b * 1.4 ? 1 : 0) : b > r ? 2 : 3; // בהיר (לא עור) — חולצה · כחלחל כהה — מכנסיים · חום — חגורה
      }
      dress = { base: a.slice(), kind };
    }
    const from = [null, C.shirt, C.trousers, C.belt], to = [null, lin(o.shirt), lin(o.trousers), lin(o.belt)];
    for (let v = 0; v < dress.kind.length; v++) {
      const k = dress.kind[v];
      if (k) for (let j = 0; j < 3; j++) a[v * 3 + j] = (dress.base[v * 3 + j] / from[k][j]) * to[k][j];
    }
    at.needsUpdate = true;
  }

  return {
    mesh, bones, skeleton, materials: [cloth, skin, gloss], setOutfit, setPhones,
    triangles: barePart / 3, // בלי האוזניות
    dispose() {
      geometry.dispose();
      for (const m of [cloth, skin, gloss]) m.dispose();
      for (const t of textures) t.dispose();
      skeleton.dispose();
    },
  };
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

// ---------- האוזניות ----------
// צד ימין (‎+X); שמאל — שיקוף. כרית כהה על האוזן, כיפת צהוב־טורבו עם טבעת מתכת, וחצי קשת שיורדת אל מאחורי העורף
function phoneParts() {
  const [, oy, oz] = HEAD_O, ey = oy - 0.0095, ez = oz + 0.014;   // מרכז האוזן (head.js)
  const shell = lin(0xf5b700), shellD = mulc(shell, 0.62), pad = lin(0x1b1d22), metal = lin(0xb9bec7), band = lin(0x23272f);
  // [x, רדיוס, צבע] — מהראש החוצה
  const prof = [
    [0.0715, 0.0255, pad], [0.0735, 0.0335, pad], [0.0795, 0.0365, pad], [0.086, 0.0352, pad], [0.0885, 0.0325, pad],
    [0.0885, 0.0345, metal], [0.0915, 0.0345, metal], [0.0915, 0.0325, shellD], [0.0975, 0.0312, shell], [0.1025, 0.0262, shell], [0.1048, 0.0165, shell], [0.1052, 0.0055, shellD],
  ];
  const seg = 18, cup = loft(prof.map(([x, r]) => ({ c: [x, ey, ez], a: [0, 0, 1], b: [0, 1, 0], rx: r * 0.92, rf: r, rb: r, n: 2 })), seg, { capEnd: true });
  const cols = [];
  for (const q of prof) for (let k = 0; k < seg; k++) cols.push(...q[2]);
  cols.push(...shellD);
  // הקשת: יוצאת מהכיפה אחורה, עוקפת את האוזן ויורדת אל העורף
  const path = [[0.0965, -0.006, 0.03], [0.0975, -0.010, 0.05], [0.0935, -0.018, 0.074], [0.081, -0.028, 0.099], [0.060, -0.036, 0.1195], [0.034, -0.041, 0.1305], [0.012, -0.043, 0.134], [0, -0.043, 0.1345]]
    .map(([x, y, z]) => ({ c: [x, oy + y, oz + z], rs: 0.0062, ru: 0.0032 }));
  const arc = tube(path, 8, new THREE.Vector3(0, 1, 0), { capEnd: false });
  return [{ ...cup, cols }, { ...arc, color: band }];
}

// ---------- כף היד ----------
// צינור לאורך מסלול: טבעות ניצבות למסלול, חתך סופר־אליפסה; מכסה מעוגל בקצה
function tube(path, seg, side0, { capEnd = true, bulge = 0.8, n = 2.2 } = {}) {
  const p = [], idx = [];
  const T = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3(), tmp = new THREE.Vector3();
  const pts = path.map((q) => new THREE.Vector3(...q.c));
  const ex = 2 / n;
  const sp = (v) => Math.sign(v) * Math.pow(Math.abs(v), ex);
  for (let j = 0; j < path.length; j++) {
    const a = pts[Math.max(0, j - 1)], b = pts[Math.min(path.length - 1, j + 1)];
    T.subVectors(b, a).normalize();
    S.copy(side0).addScaledVector(T, -side0.dot(T)).normalize();
    U.crossVectors(T, S).normalize();
    for (let k = 0; k < seg; k++) {
      const th = (k / seg) * Math.PI * 2;
      tmp.copy(pts[j]).addScaledVector(S, path[j].rs * sp(Math.cos(th))).addScaledVector(U, path[j].ru * sp(Math.sin(th)));
      p.push(tmp.x, tmp.y, tmp.z);
    }
  }
  const R = path.length;
  for (let j = 0; j < R - 1; j++) for (let k = 0; k < seg; k++) {
    const a = j * seg + k, b = j * seg + ((k + 1) % seg), c = (j + 1) * seg + k, d = (j + 1) * seg + ((k + 1) % seg);
    idx.push(a, c, b, b, c, d);
  }
  if (capEnd) {
    const last = pts[R - 1], prev = pts[R - 2];
    T.subVectors(last, prev).normalize();
    const ci = p.length / 3;
    const r = Math.max(path[R - 1].rs, path[R - 1].ru) * bulge;
    p.push(last.x + T.x * r, last.y + T.y * r, last.z + T.z * r);
    for (let k = 0; k < seg; k++) idx.push((R - 1) * seg + k, (R - 1) * seg + ((k + 1) % seg), ci);
  }
  fixWinding(p, idx, path[0].c, path[R - 1].c);
  return { p, i: idx };
}

function handParts(C) {
  const parts = [];
  const W = [-DIM.shoulderX, DIM.wristY, 0.01];
  const palmDir = new THREE.Vector3(1, 0, 0); // לשמאל: הכף פונה אל ‎+X
  const skinC = C.skin, palmC = mixc(C.skin, C.lip, 0.18).map((v) => v * 1.06), nailC = mixc(C.skin, [0.92, 0.78, 0.74], 0.55), knC = mixc(C.skin, C.lip, 0.12);
  const colorize = (part, fn) => {
    const cols = [];
    for (let k = 0; k < part.p.length; k += 3) { const c = fn(part.p[k], part.p[k + 1], part.p[k + 2], k / 3); cols.push(c[0], c[1], c[2]); }
    part.cols = cols;
    return part;
  };
  // כף: לופט לאורך ‎-Y, חתך מלבן מעוגל (רוחב לאורך Z, עובי לאורך X)
  {
    const prof = [
      [0.012, 0.0215, 0.0185, 0.0], [-0.008, 0.0255, 0.0175, -0.001], [-0.032, 0.035, 0.0158, -0.0025],
      [-0.058, 0.0405, 0.0145, -0.001], [-0.079, 0.0415, 0.0128, 0.0005], [-0.091, 0.0385, 0.0112, 0.001],
    ];
    const path = prof.map(([dy, hw, ht, dz]) => ({ c: [W[0] + 0.001, W[1] + dy, W[2] + dz], rs: ht, ru: hw }));
    const part = tube(path, 12, palmDir, { capEnd: true, bulge: 0.55, n: 2.3 });
    parts.push(colorize(part, (x, y) => {
      const palmSide = smooth(W[0] + 0.002, W[0] + 0.012, x);
      return mixc(skinC, palmC, palmSide * smooth(W[1] - 0.01, W[1] - 0.03, y));
    }));
  }
  // אצבעות: [z בסיס, ‎dy בסיס, אורכי פרקים, רדיוס, פיזור, כיפוף נוסף]
  const F = [
    [-0.0275, -0.084, [0.039, 0.024, 0.02], 0.0083, -0.07, 0.0],
    [-0.0092, -0.088, [0.043, 0.027, 0.021], 0.0086, -0.02, 0.05],
    [0.009, -0.086, [0.04, 0.025, 0.02], 0.0081, 0.03, 0.1],
    [0.0255, -0.079, [0.031, 0.019, 0.018], 0.0071, 0.09, 0.16],
  ];
  const side = new THREE.Vector3(1, 0, 0);
  for (const [fz, dy, L, r, spread, extra] of F) {
    const base = new THREE.Vector3(W[0] + 0.0005, W[1] + dy + 0.008, W[2] + fz);
    const curl = [0.22 + extra, 0.42 + extra, 0.28 + extra * 0.5];
    // כיוון: למטה, מסובב סביב Z (כיפוף אל הכף: ‎+X) וסביב X (פיזור)
    let ang = 0;
    const pts = [{ c: base.toArray(), rs: r * 0.95, ru: r * 1.08 }];
    let cur = base.clone().add(new THREE.Vector3(0, -0.008, 0));
    pts.push({ c: cur.toArray(), rs: r * 0.98, ru: r * 1.08 });
    const radii = [[r, r * 0.95], [r * 0.93, r * 0.86], [r * 0.85, r * 0.76]];
    for (let s2 = 0; s2 < 3; s2++) {
      ang += curl[s2];
      const dir = new THREE.Vector3(Math.sin(ang), -Math.cos(ang), 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), spread);
      const mid = cur.clone().addScaledVector(dir, L[s2] * 0.5);
      const end = cur.clone().addScaledVector(dir, L[s2]);
      pts.push({ c: mid.toArray(), rs: radii[s2][0] * 0.92, ru: radii[s2][0] });
      if (s2 < 2) pts.push({ c: end.toArray(), rs: radii[s2][1] * 1.0, ru: radii[s2][1] * 1.04 }); // פרק מעט עבה
      else {
        pts.push({ c: cur.clone().addScaledVector(dir, L[s2] * 0.85).toArray(), rs: radii[s2][1] * 0.95, ru: radii[s2][1] * 1.0 });
        pts.push({ c: end.toArray(), rs: radii[s2][1] * 0.78, ru: radii[s2][1] * 0.84 });
      }
      cur = end;
    }
    const part = tube(pts, 6, side, { capEnd: true, bulge: 0.55, n: 2.1 });
    const nR = pts.length;
    parts.push(colorize(part, (x, y, z, vi) => {
      const ring = Math.floor(vi / 6);
      // צד הגב של האצבע (‎-X ביחס לציר) בקצה — ציפורן
      const cIdx = Math.min(nR - 1, ring);
      const back = (pts[cIdx].c[0] - x) / (pts[cIdx].rs || 1);
      let c = skinC;
      if (ring >= nR - 2 && back > 0.35) c = mixc(c, nailC, 0.75);
      if (back < -0.3) c = mixc(c, palmC, 0.6);
      if ((ring === 3 || ring === 5) && back > 0.3) c = mixc(c, knC, 0.5);
      return c;
    }));
  }
  // אגודל: מבסיס הכף (צד הכף, קדימה) אל קדימה־מטה, מתקפל מעט אל האצבע
  {
    const b0 = new THREE.Vector3(W[0] + 0.006, W[1] - 0.02, W[2] - 0.02);
    const dirs = [new THREE.Vector3(0.2, -0.86, -0.46), new THREE.Vector3(0.3, -0.9, -0.3), new THREE.Vector3(0.42, -0.88, -0.2)];
    const L = [0.036, 0.03, 0.025], rr = [0.0112, 0.0094, 0.0084];
    const pts = [{ c: b0.toArray(), rs: 0.012, ru: 0.014 }];
    let cur = b0.clone();
    for (let s2 = 0; s2 < 3; s2++) {
      const d = dirs[s2].clone().normalize();
      pts.push({ c: cur.clone().addScaledVector(d, L[s2] * 0.5).toArray(), rs: rr[s2] * 0.92, ru: rr[s2] * 1.02 });
      cur = cur.clone().addScaledVector(d, L[s2]);
      pts.push({ c: cur.toArray(), rs: rr[s2] * 0.86, ru: rr[s2] * 0.94 });
    }
    const part = tube(pts, 6, new THREE.Vector3(1, 0, 0.3).normalize(), { capEnd: true, bulge: 0.55, n: 2.1 });
    const nR = pts.length;
    parts.push(colorize(part, (x, y, z, vi) => {
      const ring = Math.floor(vi / 6);
      const cIdx = Math.min(nR - 1, ring);
      const back = (pts[cIdx].c[0] - x) / (pts[cIdx].rs || 1);
      let c = skinC;
      if (ring >= nR - 2 && back > 0.3) c = mixc(c, nailC, 0.7);
      if (back < -0.3) c = mixc(c, palmC, 0.5);
      return c;
    }));
  }
  return parts;
}
