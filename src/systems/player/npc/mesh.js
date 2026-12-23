// עזרי הרשת של הדמויות — עותק של העזרים מ-character.js (שם הם לא מיוצאים), כדי שהדמויות לא יהיו תלויות בשינויים בפנים של יוסף.
import * as THREE from 'three';

export const MAT_CLOTH = 0, MAT_SKIN = 1, MAT_GLOSS = 2;
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const gauss = (x, s) => { const q = (x * x) / (s * s); return q > 40 ? 0 : Math.exp(-q); }; // מעבר ל-40: פחות מ-1e-17
export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
export const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mulc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

// ---------- בונה הרשת ----------
// כל חלק: קודקודים, משולשים, צבע לקודקוד, חומר, ומשקלי עצמות (פונקציה של המיקום בתנוחת הבסיס).
export class Builder {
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

// איחוד משקלים לפי עצם, 4 הגדולים, סכום 1. בלי Map ובלי sort (רץ לכל קודקוד): הרשימות קצרות, והסדר יציב כמו קודם
const WB = new Int32Array(32), WV = new Float64Array(32);
export function normW(list) {
  let n = 0;
  for (let i = 0; i < list.length; i++) {
    const b = list[i][0], w = list[i][1];
    if (!(w > 1e-4)) continue;
    let j = 0; while (j < n && WB[j] !== b) j++;
    if (j < n) WV[j] += w; else if (n < 32) { WB[n] = b; WV[n] = w; n++; }
  }
  for (let i = 1; i < n; i++) { const b = WB[i], w = WV[i]; let j = i - 1; while (j >= 0 && WV[j] < w) { WB[j + 1] = WB[j]; WV[j + 1] = WV[j]; j--; } WB[j + 1] = b; WV[j + 1] = w; }
  if (n > 4) n = 4;
  let s = 0; for (let i = 0; i < n; i++) s += WV[i];
  s = s || 1;
  const out = new Array(n);
  for (let i = 0; i < n; i++) out[i] = [WB[i], WV[i] / s];
  return out;
}

// נורמלים חלקים — כולל קודקודים כפולים באותו מקום (גבולות צבע) שמקבלים נורמל משותף
export function computeNormals(p, idx) {
  const n = new Float32Array(p.length);
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    n[a] += nx; n[a + 1] += ny; n[a + 2] += nz; n[b] += nx; n[b + 1] += ny; n[b + 2] += nz; n[c] += nx; n[c + 1] += ny; n[c + 2] += nz;
  }
  // קודקודים באותו מקום (עד 0.05 מ"מ) — טבלת גיבוב על מספרים שלמים (במקום מחרוזת לכל קודקוד)
  const N = p.length / 3;
  let size = 16; while (size < N * 2) size *= 2;
  const mask = size - 1, head = new Int32Array(size).fill(-1), rep = new Int32Array(N), S = new Float64Array(N * 3), K3 = new Int32Array(N * 3);
  for (let v = 0; v < N; v++) {
    const q = v * 3, x = Math.round(p[q] * 2e4), y = Math.round(p[q + 1] * 2e4), z = Math.round(p[q + 2] * 2e4);
    let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & mask;
    for (;;) { const r = head[h]; if (r < 0) { head[h] = v; rep[v] = v; K3[q] = x; K3[q + 1] = y; K3[q + 2] = z; break; } if (K3[r * 3] === x && K3[r * 3 + 1] === y && K3[r * 3 + 2] === z) { rep[v] = r; break; } h = (h + 1) & mask; }
    const r = rep[v] * 3;
    S[r] += n[q]; S[r + 1] += n[q + 1]; S[r + 2] += n[q + 2];
  }
  for (let v = 0; v < N; v++) {
    const q = v * 3, r = rep[v] * 3, l = Math.hypot(S[r], S[r + 1], S[r + 2]) || 1;
    n[q] = S[r] / l; n[q + 1] = S[r + 1] / l; n[q + 2] = S[r + 2] / l;
  }
  return n;
}

// ---------- צורות ----------
// טבעת "סופר־אליפסה": a/b — צירי הטבעת, rx לאורך a, rf לכיוון ‎-b ("קדימה"), rb לכיוון ‎+b, nf/nb — חזקות (2 = אליפסה)
export function ringPoint(r, th) {
  const c = Math.cos(th), s = Math.sin(th);
  const n = s >= 0 ? (r.nb || r.n || 2) : (r.nf || r.n || 2);
  const ex = 2 / n;
  const x = (r.rx) * Math.sign(c) * Math.pow(Math.abs(c), ex);
  const bb = (s >= 0 ? r.rb : r.rf) * Math.sign(s) * Math.pow(Math.abs(s), ex);
  const a = r.a || [1, 0, 0], b = r.b || [0, 0, 1];
  return [r.c[0] + a[0] * x + b[0] * bb, r.c[1] + a[1] * x + b[1] * bb, r.c[2] + a[2] * x + b[2] * bb];
}

// לופט: רשימת טבעות → צינור (אופציונלי: מכסים בקצוות). מחזיר {p, i}
export function loft(rings, seg, { capStart = false, capEnd = false, capBulge = 0 } = {}) {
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
export function fixWinding(p, idx, c0, c1) {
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
export function blob({ c = [0, 0, 0], r, seg = [16, 12], n = 2, deform = null, m = null }) {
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

export const rotM = (x, y, z, order = 'XYZ') => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z, order));

// שיקוף חלק (שמאל → ימין): x → ‎-x והיפוך כיוון המשולשים
export function mirror(part) {
  const p = part.p.slice();
  for (let k = 0; k < p.length; k += 3) p[k] = -p[k];
  const i = part.i.slice();
  for (let k = 0; k < i.length; k += 3) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; }
  return { p, i };
}

// ---------- משקלי עצמות ----------
// שרשרת אנכית: עצמות לפי גובה, עם מעבר רך סביב כל מפרק
export function chainW(list, blend) {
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

export function applyM(part, m) {
  const p = part.p.slice();
  const v = new THREE.Vector3();
  for (let k = 0; k < p.length; k += 3) {
    v.set(p[k], p[k + 1], p[k + 2]).applyMatrix4(m);
    p[k] = v.x; p[k + 1] = v.y; p[k + 2] = v.z;
  }
  return { p, i: part.i };
}

export function fixFacing(p, idx, dir) {
  let score = 0;
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    score += (uy * vz - uz * vy) * dir[0] + (uz * vx - ux * vz) * dir[1] + (ux * vy - uy * vx) * dir[2];
  }
  if (score < 0) for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
}

export function fixWindingRadial(p, idx, c) {
  let score = 0;
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k] * 3, b = idx[k + 1] * 3, cc = idx[k + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[cc] - p[a], vy = p[cc + 1] - p[a + 1], vz = p[cc + 2] - p[a + 2];
    score += (uy * vz - uz * vy) * (p[a] - c[0]) + (uz * vx - ux * vz) * (p[a + 1] - c[1]) + (ux * vy - uy * vx) * (p[a + 2] - c[2]);
  }
  if (score < 0) for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
}
