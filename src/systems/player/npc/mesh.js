// עזרי הרשת של כל הדמויות (יוסף, דמויות הסיפור, הנוסעים): בונה רשת אחת לדמות (קריאת ציור אחת), לופטים, גושים, משקלי עצמות.
import * as THREE from 'three';

// סוג המשטח לכל קודקוד: מה השיידר (human_mat.js) עושה איתו
export const MAT_CLOTH = 0, MAT_SKIN = 1, MAT_GLOSS = 2;
export const SEL = { PLAIN: 0, CLOTH: 1, FACE: 2, SKIN: 3, SHADE: 4 };
const DEF_ROUGH = [0.88, 0.56, 0.28];

export const smooth = (a, b, x) => { let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
export const gauss = (x, s) => Math.exp(-(x * x) / (s * s));
export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const mix = (a, b, t) => a + (b - a) * t;
const LC = new Map();
export const lin = (hex) => { let v = LC.get(hex); if (!v) { const c = new THREE.Color(hex); v = [c.r, c.g, c.b]; LC.set(hex, v); } return v; };
export const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mulc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

// ---------- בונה הרשת ----------
export class Builder {
  constructor() {
    this.pos = []; this.nrm = []; this.col = []; this.uv = []; this.k = []; this.si = []; this.sw = [];
    this.idx = [];
  }
  // part: {p:[x,y,z...], i:[...], n?:[...], uv?:[...], cols?:[...] | color:(x,y,z,v,nx,ny,nz)=>rgb (v — מספר הקודקוד בחלק) | rgb, w:(x,y,z)=>[[עצם, משקל]...] | [[...]] קבוע,
  //        mat (MAT_*), rough?, sel? (SEL.*; ברירת מחדל: עור → SKIN, בד עם uv → CLOTH)}
  add(part) {
    const { p, i } = part;
    const n = part.n || computeNormals(p, i);
    const base = this.pos.length / 3;
    const cf = part.cols ? null : typeof part.color === 'function' ? part.color : null;
    const cc = part.color;
    const mat = part.mat | 0;
    const rough = part.rough ?? DEF_ROUGH[mat];
    const sel = part.sel ?? (mat === MAT_SKIN ? SEL.SKIN : part.uv ? SEL.CLOTH : SEL.PLAIN);
    const fixed = Array.isArray(part.w) ? normW(part.w) : null;
    const wf = fixed ? null : part.w;
    const { pos, nrm, col, uv, k: K, si, sw } = this;
    for (let q = 0, v = 0; q < p.length; q += 3, v++) {
      const x = p[q], y = p[q + 1], z = p[q + 2];
      pos.push(x, y, z); nrm.push(n[q], n[q + 1], n[q + 2]);
      if (part.cols) col.push(part.cols[q], part.cols[q + 1], part.cols[q + 2]);
      else { const c = cf ? cf(x, y, z, v, n[q], n[q + 1], n[q + 2]) : cc; col.push(c[0], c[1], c[2]); }
      if (part.uv) uv.push(part.uv[v * 2], part.uv[v * 2 + 1]); else uv.push(0, 0);
      K.push(rough, sel);
      const ws = fixed || normW(wf(x, y, z, v));
      for (let j = 0; j < 4; j++) { si.push(ws[j] ? ws[j][0] : 0); sw.push(ws[j] ? ws[j][1] : 0); }
    }
    const dst = this.idx;
    for (let q = 0; q < i.length; q += 3) {
      const a = i[q] * 3, b = i[q + 1] * 3, c = i[q + 2] * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
      const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
      if (cx * cx + cy * cy + cz * cz < 1e-18) continue; // משולש מנוון
      dst.push(i[q] + base, i[q + 1] + base, i[q + 2] + base);
    }
    return base;
  }
  build() {
    const g = new THREE.BufferGeometry();
    const nv = this.pos.length / 3;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    const nn = new Int8Array(nv * 4), sw = new Uint16Array(nv * 4), col = new Uint16Array(nv * 4), kk = new Uint8Array(nv * 4);
    for (let v = 0; v < nv; v++) {
      for (let a = 0; a < 3; a++) {
        nn[v * 4 + a] = Math.round(this.nrm[v * 3 + a] * 127);
        const c = this.col[v * 3 + a]; col[v * 4 + a] = Math.round((c < 0 ? 0 : c > 1 ? 1 : c) * 65535);
      }
      col[v * 4 + 3] = 65535;
      kk[v * 4] = Math.round(this.k[v * 2] * 255); kk[v * 4 + 1] = this.k[v * 2 + 1];
      let s = 0;
      for (let j = 0; j < 4; j++) { const w = Math.round(this.sw[v * 4 + j] * 65535); sw[v * 4 + j] = w; s += w; }
      sw[v * 4] = Math.max(0, Math.min(65535, sw[v * 4] + 65535 - s));
    }
    const inter = (arr, size, norm) => new THREE.BufferAttribute(arr, size, norm);
    // 3 רכיבים מתוך 4 בתים (יישור) — דרך InterleavedBuffer
    const il = (arr, size, norm) => new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(arr, 4), size, 0, norm);
    g.setAttribute('normal', il(nn, 3, true));
    g.setAttribute('color', il(col, 3, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('aK', il(kk, 2, false));
    g.setAttribute('skinIndex', inter(new Uint8Array(this.si), 4, false));
    g.setAttribute('skinWeight', inter(sw, 4, true));
    g.setIndex(nv > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.idx), 1) : new THREE.BufferAttribute(new Uint16Array(this.idx), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.4);
    return g;
  }
}

export function normW(list) {
  let out = null, s = 0;
  for (const e of list) {
    if (!(e[1] > 1e-4)) continue;
    if (!out) out = [];
    let hit = null;
    for (const o of out) if (o[0] === e[0]) { hit = o; break; }
    if (hit) hit[1] += e[1]; else out.push([e[0], e[1]]);
    s += e[1];
  }
  if (!out) return [[0, 1]];
  if (out.length > 1) out.sort((a, b) => b[1] - a[1]);
  if (out.length > 4) { out.length = 4; s = 0; for (const o of out) s += o[1]; }
  for (const o of out) o[1] /= s;
  return out;
}

// נורמלים חלקים — כולל קודקודים כפולים באותו מקום (תפר uv, גבולות צבע) שמקבלים נורמל משותף
export function computeNormals(p, idx) {
  const n = new Float32Array(p.length);
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    n[a] += nx; n[a + 1] += ny; n[a + 2] += nz;
    n[b] += nx; n[b + 1] += ny; n[b + 2] += nz;
    n[c] += nx; n[c + 1] += ny; n[c + 2] += nz;
  }
  // מיזוג לפי מיקום: מפתח מספרי (רשת של 0.05 מ"מ), בלי מחרוזות
  const first = new Map();
  const link = new Int32Array(p.length / 3);
  for (let v = 0, q = 0; q < p.length; q += 3, v++) {
    const key = (Math.round(p[q] * 2e4) + 65536) * 17179869184 + (Math.round(p[q + 1] * 2e4) + 65536) * 131072 + (Math.round(p[q + 2] * 2e4) + 65536);
    const f = first.get(key);
    if (f === undefined) { first.set(key, v); link[v] = v; } else { link[v] = f; const o = f * 3; n[o] += n[q]; n[o + 1] += n[q + 1]; n[o + 2] += n[q + 2]; }
  }
  for (let v = 0, q = 0; q < p.length; q += 3, v++) {
    const o = link[v] * 3;
    if (o === q) { const l = Math.hypot(n[q], n[q + 1], n[q + 2]) || 1; n[q] /= l; n[q + 1] /= l; n[q + 2] /= l; } else { n[q] = n[o]; n[q + 1] = n[o + 1]; n[q + 2] = n[o + 2]; }
  }
  return n;
}

// ---------- צורות ----------
const spow = (v, e) => (v < 0 ? -Math.pow(-v, e) : Math.pow(v, e));
// טבעת "סופר־אליפסה": a/b — צירי הטבעת, rx לאורך a, rf לכיוון ‎-b ("קדימה"), rb לכיוון ‎+b, nf/nb — חזקות (2 = אליפסה)
export function ringPoint(r, th) {
  const c = Math.cos(th), s = Math.sin(th);
  const n = s >= 0 ? (r.nb || r.n || 2) : (r.nf || r.n || 2);
  const x = r.rx * spow(c, 2 / n);
  const bb = (s >= 0 ? r.rb : r.rf) * spow(s, 2 / n);
  const a = r.a || AX, b = r.b || AZ;
  return [r.c[0] + a[0] * x + b[0] * bb, r.c[1] + a[1] * x + b[1] * bb, r.c[2] + a[2] * x + b[2] * bb];
}
const AX = [1, 0, 0], AZ = [0, 0, 1];

// לופט: רשימת טבעות → צינור סגור. מחזיר {p, i}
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

// משטח מרשת: pt(j, k) → [x,y,z]; שורות R+1, עמודות S+1 (עם תפר כפול — אפשר uv). out — נקודה "פנימית" לכיוון המשולשים
export function grid(R, S, pt, uvOf = null, inner = null) {
  const p = [], i = [], uv = uvOf ? [] : null;
  for (let j = 0; j <= R; j++) for (let k = 0; k <= S; k++) {
    const q = pt(j, k); p.push(q[0], q[1], q[2]);
    if (uv) { const t = uvOf(j, k); uv.push(t[0], t[1]); }
  }
  for (let j = 0; j < R; j++) for (let k = 0; k < S; k++) {
    const a = j * (S + 1) + k, b = a + 1, c = a + S + 1, d = c + 1;
    i.push(a, b, c, b, d, c);
  }
  if (inner) fixWindingFn(p, i, inner);
  return { p, i, uv };
}
export const flip = (i) => { const o = i.slice(); for (let k = 0; k < o.length; k += 3) { const t = o[k + 1]; o[k + 1] = o[k + 2]; o[k + 2] = t; } return o; };
function flipIn(idx) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } }
// כיוון המשולשים: החוצה מהנקודה inner(x, y, z)
export function fixWindingFn(p, idx, inner) {
  let score = 0;
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const o = inner(p[a], p[a + 1], p[a + 2]);
    score += (uy * vz - uz * vy) * (p[a] - o[0]) + (uz * vx - ux * vz) * (p[a + 1] - o[1]) + (ux * vy - uy * vx) * (p[a + 2] - o[2]);
  }
  if (score < 0) flipIn(idx);
}

// כיוון המשולשים החוצה (לפי המרחק מציר החלק)
export function fixWinding(p, idx, c0, c1) {
  const ax = [c1[0] - c0[0], c1[1] - c0[1], c1[2] - c0[2]];
  const al = ax[0] * ax[0] + ax[1] * ax[1] + ax[2] * ax[2] || 1;
  fixWindingFn(p, idx, (x, y, z) => { const t = ((x - c0[0]) * ax[0] + (y - c0[1]) * ax[1] + (z - c0[2]) * ax[2]) / al; return [c0[0] + ax[0] * t, c0[1] + ax[1] * t, c0[2] + ax[2] * t]; });
}
export const fixWindingRadial = (p, idx, c) => fixWindingFn(p, idx, () => c);
export function fixFacing(p, idx, dir) { fixWindingFn(p, idx, (x, y, z) => [x - dir[0], y - dir[1], z - dir[2]]); }

// סופר־אליפסואיד (גוש מעוגל) עם עיוות ומטריצה
export function blob({ c = [0, 0, 0], r, seg = [16, 12], n = 2, deform = null, m = null }) {
  const [su, sv] = seg;
  const p = [], idx = [];
  const ex = 2 / n;
  const v3 = new THREE.Vector3();
  for (let j = 0; j <= sv; j++) {
    const el = -Math.PI / 2 + (j / sv) * Math.PI;
    for (let k = 0; k < su; k++) {
      const az = (k / su) * Math.PI * 2;
      const dx = spow(Math.cos(el), ex) * spow(Math.sin(az), ex), dy = spow(Math.sin(el), ex), dz = spow(Math.cos(el), ex) * spow(Math.cos(az), ex);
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
  fixWindingRadial(p, idx, c);
  return { p, i: idx };
}

export const rotM = (x, y, z, order = 'XYZ') => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z, order));

// שיקוף חלק (שמאל → ימין): x → ‎-x והיפוך כיוון המשולשים
export function mirror(part) {
  const p = part.p.slice();
  for (let k = 0; k < p.length; k += 3) p[k] = -p[k];
  return { ...part, p, n: undefined, i: flip(part.i) };
}

// ---------- משקלי עצמות ----------
// שרשרת אנכית: עצמות לפי גובה, עם מעבר רך סביב כל מפרק. list: [[bone, yTopJoint], ...] מלמעלה למטה
export function chainW(list, blend) {
  return (y) => {
    const out = [];
    for (let k = 0; k < list.length; k++) {
      const yTop = list[k][1], bl = list[k][2] || blend;
      const yBot = k + 1 < list.length ? list[k + 1][1] : -Infinity, bb = k + 1 < list.length ? list[k + 1][2] || blend : blend;
      const wTop = k === 0 ? 1 : smooth(yTop + bl, yTop - bl, y);
      const wBot = k + 1 < list.length ? smooth(yBot - bb, yBot + bb, y) : 1;
      const w = wTop < wBot ? wTop : wBot;
      if (w > 0) out.push([list[k][0], w]);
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
  return { ...part, p, n: undefined };
}

// צינור לאורך מסלול: path [{c, rs, ru}], side0 — כיוון "צד" התחלתי; טבעות ניצבות למסלול, מכסה מעוגל בקצה
export function tube(path, seg, side0, { capEnd = true, bulge = 0.8, n = 2.2 } = {}) {
  const p = [], idx = [];
  const T = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3(), tmp = new THREE.Vector3();
  const s0 = side0.isVector3 ? side0 : new THREE.Vector3(...side0);
  const pts = path.map((q) => new THREE.Vector3(...q.c));
  const ex = 2 / n;
  const R = path.length;
  for (let j = 0; j < R; j++) {
    T.subVectors(pts[Math.min(R - 1, j + 1)], pts[Math.max(0, j - 1)]).normalize();
    S.copy(s0).addScaledVector(T, -s0.dot(T)).normalize();
    U.crossVectors(T, S).normalize();
    for (let k = 0; k < seg; k++) {
      const th = (k / seg) * Math.PI * 2;
      tmp.copy(pts[j]).addScaledVector(S, path[j].rs * spow(Math.cos(th), ex)).addScaledVector(U, path[j].ru * spow(Math.sin(th), ex));
      p.push(tmp.x, tmp.y, tmp.z);
    }
  }
  for (let j = 0; j < R - 1; j++) for (let k = 0; k < seg; k++) {
    const a = j * seg + k, b = j * seg + ((k + 1) % seg), c = (j + 1) * seg + k, d = (j + 1) * seg + ((k + 1) % seg);
    idx.push(a, c, b, b, c, d);
  }
  if (capEnd) {
    T.subVectors(pts[R - 1], pts[R - 2]).normalize();
    const ci = p.length / 3, r = Math.max(path[R - 1].rs, path[R - 1].ru) * bulge;
    p.push(pts[R - 1].x + T.x * r, pts[R - 1].y + T.y * r, pts[R - 1].z + T.z * r);
    for (let k = 0; k < seg; k++) idx.push((R - 1) * seg + k, ci, (R - 1) * seg + ((k + 1) % seg));
  }
  // הכיוון: לפי הטבעת הראשונה (הצינור עלול להתכופף)
  let sc = 0;
  for (let q = 0; q < seg * 6; q += 3) {
    const a = idx[q] * 3, b = idx[q + 1] * 3, c = idx[q + 2] * 3, o = pts[0];
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    sc += (uy * vz - uz * vy) * (p[a] - o.x) + (uz * vx - ux * vz) * (p[a + 1] - o.y) + (ux * vy - uy * vx) * (p[a + 2] - o.z);
  }
  if (sc < 0) flipIn(idx);
  return { p, i: idx };
}
