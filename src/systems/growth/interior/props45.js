// פנים המוסך הגדול (שלבים 4–5) — צורות מעוגלות, דמויות וחפצים מפורטים, ומיזוג של כל מה שזז לרשת אחת (r4-gfx-inside2).
//
// הרחבה לערכה K (ext): לכל רמת ציור רשת סטטית אחת נוספת ל"צורות עדינות" שאין ב-kit.js (כריות, צינורות, עלים, אנשים), ובסיום:
//  · כל לוחות הזכוכית של הרמה → רשת אחת.
//  · (אחרי ext(K).fold = true) כל החלקים הקטנים שזזים → רשת אחת שהקודקודים שלה מחושבים במעבד רק כשהחלק זז (foldMoving).
//    כך אולם עם 25 מכשירים ומכונאים עולה קריאת ציור אחת ולא 60.
// unit(K, x, z, yaw) — "ראש מקומי": כל הצורות ביחס לחפץ. מערכת הצירים כמו at(): lz → פנימה כש-yaw=0.
import * as THREE from 'three';
import { Geo, col } from '../../city/geo.js';
import { SURF, markBox, markKind } from '../../../shared/interior_surf.js';
import { buildCar, buildWheel } from '../../vehicles/mesh_car.js';
import { addCar, carInfo } from './cars.js';

const P0 = [0, 0, 0, 0], NOP = () => {};
const kd = (m, d = SURF.paint) => (m == null ? d : typeof m === 'string' ? SURF[m] ?? d : m);
const CC = new Map();
const cl = (c) => { if (typeof c !== 'string') return c; let q = CC.get(c); if (!q) CC.set(c, q = col(c)); return q; };

// ====================== ההרחבה והמיזוג ======================
const EX = new WeakMap(), SAVED = new Map(), FREE = [], NONE = new Geo(1);
function bounds(g) { const p = g.attributes.position.array, a = new THREE.Box3(), mn = a.min, mx = a.max; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; } mn.set(x0, y0, z0); mx.set(x1, y1, z1); g.boundingBox = a; g.boundingSphere = a.getBoundingSphere(new THREE.Sphere()); }
export function ext(K) {
  let E = EX.get(K); if (E) return E;
  const id = K.stage + K.place + ':'; // רמה שכבר נבנתה בכניסה קודמת: הצורות העדינות נלקחות מהמטמון (הבנייה דטרמיניסטית)
  const lv = new Map(), get = (n) => { let L = lv.get(n); if (!L) { const c = SAVED.get(id + n); lv.set(n, L = { n, cache: c || null, G: c ? NONE : FREE.pop() || new Geo(24000) }); L.G.count = 0; } return L; };
  const level = K.level, finish = K.finishSteps, stats = K.stats;
  let tris = 0;
  E = { cur: get(0), dy: 0, fold: false };
  EX.set(K, E); manN = 0;
  K.level = (n) => { level(n); E.cur = get(n); return K; };
  K.stats = () => { const s = stats(); s.tris += Math.round(tris); return s; };
  K.finishSteps = function* (tod) {
    for (const L of lv.values()) {
      level(L.n);
      const probe = K.moving(new THREE.Object3D(), NOP), g = probe.parent; g.remove(probe);
      mergeGlass(g);
      if (E.fold) tris += foldMoving(K, g);
      if (!L.cache && L.G.count) { L.cache = yield* L.G.buildSteps(); bounds(L.cache); SAVED.set(id + L.n, L.cache); }
      if (L.G !== NONE) { L.G.count = 0; if (FREE.length < 2) FREE.push(L.G); }
      if (L.cache) { const q = new THREE.BufferGeometry(); for (const k in L.cache.attributes) { const t = L.cache.attributes[k]; q.setAttribute(k, new THREE.BufferAttribute(t.array, t.itemSize, t.normalized)); } q.boundingSphere = L.cache.boundingSphere.clone(); q.boundingBox = L.cache.boundingBox.clone(); tris += q.attributes.position.count / 3; const m = new THREE.Mesh(q, STUB); m.name = 'garage-ext-' + L.n; g.add(m); }
      yield;
    }
    level(0);
    const root = yield* finish(tod);
    // רמה רחבה (האולם — 76 מ'): מחלקים את הרשתות לפרוסות לאורך x, כדי שמה שמחוץ למבט לא יצויר
    for (const L of lv.values()) if (L.slice) for (const g of root.children.filter((o) => o.name === 'level-' + L.n)) for (const m of [...g.children]) if (m.isMesh && /^garage-(surf|ext)-/.test(m.name)) { yield* slice(g, m); yield; }
    yield;
    return root;
  };
  return E;
}
const CUTS = new WeakMap(); // הפרוסות של רשת שמורה (המפתח — מערך המיקומים שלה)
function* slice(g, m) {
  const G = m.geometry, pa = G.attributes.position.array, names = Object.keys(G.attributes); let cut = CUTS.get(pa);
  if (!cut) {
    const b = G.boundingBox, x0 = b.min.x, w = b.max.x - x0, n = Math.max(2, Math.min(5, Math.round(w / 16))), T = pa.length / 9, id = new Uint8Array(T), cnt = new Uint32Array(n + 1); cut = [];
    for (let t = 0; t < T; t++) { const i = t * 9, a = pa[i], c = pa[i + 3], d = pa[i + 6], q = Math.max(a, c, d) - Math.min(a, c, d) > 12 ? n : Math.max(0, Math.min(n - 1, Math.floor(((a + c + d) / 3 - x0) / w * n))); id[t] = q; cnt[q]++; } // משטחים גדולים (רצפה, קורות) — רשת אחרונה
    const out = Array.from({ length: n + 1 }, () => []);
    for (const nm of names) { const at = G.attributes[nm], s = at.itemSize * 3, A = at.array, O = Array.from(cnt, (c) => new A.constructor(c * s)), J = new Uint32Array(n + 1); for (let t = 0, i = 0; t < T; t++) { const o = O[id[t]]; let j = J[id[t]]; for (let e = 0; e < s; e++) o[j++] = A[i++]; J[id[t]] = j; } O.forEach((o, k) => out[k].push([nm, o, at.itemSize, at.normalized])); yield; }
    out.forEach((L, k) => { if (cnt[k]) cut.push({ L, last: k === n, k }); }); CUTS.set(pa, cut);
  }
  for (const { L, last, k } of cut) { const H = new THREE.BufferGeometry(); for (const [nm, o, s, nz] of L) H.setAttribute(nm, new THREE.BufferAttribute(o, s, nz)); bounds(H); const q = new THREE.Mesh(H, m.material); q.renderOrder = m.renderOrder + (last ? 0.5 : 0); q.name = m.name + '-' + k; g.add(q); }
  g.remove(m); G.dispose();
}
const STUB = new THREE.MeshBasicMaterial(); // מוחלף בחומר של הפנים בסיום (surfaceize בערכה)

function mergeGlass(g) {
  const L = g.children.filter((o) => o.isMesh && o.material && o.material.transparent && !o.material.map && o.geometry.type === 'PlaneGeometry');
  if (L.length < 2) return;
  const P = [], v = new THREE.Vector3();
  for (const o of L) { o.updateMatrix(); const q = o.geometry.toNonIndexed(), p = q.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrix); P.push(v.x, v.y, v.z); } o.geometry.dispose(); g.remove(o); }
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.computeBoundingSphere();
  const m = new THREE.Mesh(b, L[0].material); m.renderOrder = 3; m.name = 'garage-glass'; g.add(m);
}

// כל החלקים שזזים (עד MAXV קודקודים לחלק) → רשת אחת. הרכבים הגדולים נשארים רשת משלהם. מחזיר מספר משולשים שנוספו
const MAXV = 1400;
function foldMoving(K, g) {
  const parts = []; let nv = 0;
  for (const root of [...g.children]) {
    let keep = 0; const take = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material, q = o.geometry;
      if (m.map || m.transparent || Array.isArray(m) || o.isInstancedMesh || o.isSkinnedMesh || (q.index ? q.index.count : q.attributes.position.count) > MAXV) { keep++; return; }
      take.push(o);
    });
    for (const o of take) {
      const chain = []; for (let p = o; p && p !== g; p = p.parent) chain.push(p);
      const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, m = o.material, A = q.attributes, n = A.position.count;
      const glow = !m.isMeshStandardMaterial && !A.aPar, kind = glow ? SURF.glow : m.metalness > 0.4 ? SURF.metal : SURF.paint;
      parts.push({ chain, n, at: nv, A, kind, c: m.color, last: null, vis: null, P: null, N: null }); nv += n;
    }
    if (!keep) g.remove(root); else for (const o of take) { if (o.children.length) { o.geometry = EMPTY; } else o.parent.remove(o); }
  }
  if (!nv) return 0;
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), Cc = new Float32Array(nv * 3), Q = new Float32Array(nv * 4), F = new Float32Array(nv * 2);
  for (const p of parts) {
    const { A, at, n } = p, a = A.position, b = A.normal, c = A.color, q = A.aPar, f = A.aFac;
    p.P = new Float32Array(n * 3); p.N = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const i3 = i * 3, j = (at + i) * 3, k = at + i;
      p.P[i3] = a.getX(i); p.P[i3 + 1] = a.getY(i); p.P[i3 + 2] = a.getZ(i); p.N[i3] = b.getX(i); p.N[i3 + 1] = b.getY(i); p.N[i3 + 2] = b.getZ(i);
      if (c) { Cc[j] = c.getX(i); Cc[j + 1] = c.getY(i); Cc[j + 2] = c.getZ(i); } else { Cc[j] = p.c.r; Cc[j + 1] = p.c.g; Cc[j + 2] = p.c.b; }
      if (q) { Q[k * 4] = q.getX(i); Q[k * 4 + 1] = q.getY(i); Q[k * 4 + 2] = q.getZ(i); Q[k * 4 + 3] = q.getW(i); } else Q[k * 4] = p.kind;
      if (f) { F[k * 2] = f.getX(i); F[k * 2 + 1] = f.getY(i); }
    }
    p.A = null;
  }
  const G = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(P, 3), na = new THREE.BufferAttribute(N, 3); pa.setUsage(THREE.DynamicDrawUsage); na.setUsage(THREE.DynamicDrawUsage);
  G.setAttribute('position', pa); G.setAttribute('normal', na); G.setAttribute('color', new THREE.BufferAttribute(Cc, 3)); G.setAttribute('aPar', new THREE.BufferAttribute(Q, 4)); G.setAttribute('aFac', new THREE.BufferAttribute(F, 2));
  const mesh = new THREE.Mesh(G, STUB); mesh.frustumCulled = false; mesh.name = 'garage-moving';
  const M = new THREE.Matrix4();
  const upd = () => {
    if (!g.visible) return;
    let dirty = false;
    for (const p of parts) {
      let vis = true; M.identity();
      for (const o of p.chain) { if (!o.visible) { vis = false; break; } o.updateMatrix(); M.premultiply(o.matrix); }
      const e = M.elements;
      if (p.last && vis === p.vis) { if (!vis) continue; let same = true; for (let i = 0; i < 16; i++) if (Math.abs(p.last[i] - e[i]) > 1e-5) { same = false; break; } if (same) continue; }
      p.vis = vis; if (!p.last) p.last = new Float32Array(16); p.last.set(e); dirty = true;
      const S = p.P, R = p.N; let j = p.at * 3;
      if (!vis) { P.fill(0, j, j + p.n * 3); continue; }
      const a = e[0], b = e[1], c = e[2], d = e[4], f = e[5], h = e[6], k = e[8], l = e[9], m = e[10], x = e[12], y = e[13], z = e[14], s = 1 / (Math.hypot(a, b, c) || 1);
      for (let i = 0; i < S.length; i += 3, j += 3) {
        const px = S[i], py = S[i + 1], pz = S[i + 2], nx = R[i] * s, ny = R[i + 1] * s, nz = R[i + 2] * s;
        P[j] = a * px + d * py + k * pz + x; P[j + 1] = b * px + f * py + l * pz + y; P[j + 2] = c * px + h * py + m * pz + z;
        N[j] = a * nx + d * ny + k * nz; N[j + 1] = b * nx + f * ny + l * nz; N[j + 2] = c * nx + h * ny + m * nz;
      }
    }
    if (dirty) { pa.needsUpdate = true; na.needsUpdate = true; }
  };
  K.moving(mesh, upd);
  return nv / 3;
}
const EMPTY = new THREE.BufferGeometry(); EMPTY.setAttribute('position', new THREE.Float32BufferAttribute([], 3));

// ====================== צורות (לתוך Geo כלשהו) — בלי הקצאות: הכניסה למוסך בונה עשרות אלפי משולשים ======================
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
// קודקוד אחד: מיקום, נורמל, צבע, סוג (aFac = 0)
function put(G, x, y, z, nx, ny, nz, c, k) {
  if (G.count >= G.cap) G.grow();
  const i = G.count++, i3 = i * 3, i2 = i * 2, i4 = i * 4, P = G.p, N = G.n, C = G.c, Q = G.q;
  P[i3] = x; P[i3 + 1] = y; P[i3 + 2] = z; N[i3] = nx; N[i3 + 1] = ny; N[i3 + 2] = nz; C[i3] = c[0]; C[i3 + 1] = c[1]; C[i3 + 2] = c[2]; G.f[i2] = G.f[i2 + 1] = 0; Q[i4] = k; Q[i4 + 1] = Q[i4 + 2] = Q[i4 + 3] = 0;
}
const S = new Float64Array(3 * 1200), SN = new Float64Array(3 * 1200), CE = new Float64Array(3 * 100); // נקודות, נורמלים ומרכזים של הגוף הנוכחי
// גוף מטבעות (הנקודות כבר ב-S: ‏n טבעות של m נקודות), נורמלים חלקים. a/b — מכסים; cols — צבע לכל רצועה
function skin(G, n, m, c, kind, o = {}) {
  const cc = cl(c), K0 = kd(kind); let sg = 0;
  for (let i = 0; i < n; i++) { let x = 0, y = 0, z = 0; for (let k = 0; k < m; k++) { const q = (i * m + k) * 3; x += S[q]; y += S[q + 1]; z += S[q + 2]; } CE[i * 3] = x / m; CE[i * 3 + 1] = y / m; CE[i * 3 + 2] = z / m; }
  for (let i = 0; i < n; i++) { const up = Math.min(n - 1, i + 1) * m, dn = Math.max(0, i - 1) * m;
    for (let k = 0; k < m; k++) {
      const a = (i * m + (k + 1) % m) * 3, b = (i * m + (k + m - 1) % m) * 3, d = (up + k) * 3, e = (dn + k) * 3, q = (i * m + k) * 3;
      const ax = S[a] - S[b], ay = S[a + 1] - S[b + 1], az = S[a + 2] - S[b + 2], bx = S[d] - S[e], by = S[d + 1] - S[e + 1], bz = S[d + 2] - S[e + 2];
      let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.sqrt(x * x + y * y + z * z);
      if (l < 1e-9) { const j = (i === 0 ? 1 : i - 1) * 3; x = CE[i * 3] - CE[j]; y = CE[i * 3 + 1] - CE[j + 1]; z = CE[i * 3 + 2] - CE[j + 2]; const h = Math.sqrt(x * x + y * y + z * z) || 1; SN[q] = x / h; SN[q + 1] = y / h; SN[q + 2] = z / h; continue; }
      SN[q] = x / l; SN[q + 1] = y / l; SN[q + 2] = z / l; sg += (x * (S[q] - CE[i * 3]) + y * (S[q + 1] - CE[i * 3 + 1]) + z * (S[q + 2] - CE[i * 3 + 2])) / l;
    } }
  const inv = sg < 0; const wide = (i) => { const q = i * m * 3, r = (i * m + (m >> 1)) * 3; return Math.abs(S[q] - S[r]) + Math.abs(S[q + 1] - S[r + 1]) + Math.abs(S[q + 2] - S[r + 2]) > 1e-3; };
  const W = []; for (let i = 0; i < n; i++) W.push(wide(i)); if (inv) for (let i = 0; i < n; i++) if (W[i]) for (let q = i * m * 3; q < (i + 1) * m * 3; q++) SN[q] = -SN[q];
  const v = (q, cq) => put(G, S[q], S[q + 1], S[q + 2], SN[q], SN[q + 1], SN[q + 2], cq, K0);
  for (let i = 0; i + 1 < n; i++) { const cq = o.cols && o.cols[i] ? cl(o.cols[i]) : cc;
    for (let k = 0; k < m; k++) { const k1 = (k + 1) % m, a = (i * m + k) * 3, b = (i * m + k1) * 3, d = ((i + 1) * m + k) * 3, e = ((i + 1) * m + k1) * 3;
      if (!inv) { if (W[i]) { v(a, cq); v(b, cq); v(e, cq); } if (W[i + 1]) { v(a, cq); v(e, cq); v(d, cq); } } else { if (W[i]) { v(a, cq); v(e, cq); v(b, cq); } if (W[i + 1]) { v(a, cq); v(d, cq); v(e, cq); } } } }
  const cap = (i, j) => { let x = CE[i * 3] - CE[j * 3], y = CE[i * 3 + 1] - CE[j * 3 + 1], z = CE[i * 3 + 2] - CE[j * 3 + 2]; const h = Math.hypot(x, y, z) || 1; x /= h; y /= h; z /= h; const f = i * m * 3, a = f + 3, b = f + 6;
    const ux = S[a] - S[f], uy = S[a + 1] - S[f + 1], uz = S[a + 2] - S[f + 2], wx = S[b] - S[f], wy = S[b + 1] - S[f + 1], wz = S[b + 2] - S[f + 2], pos = (uy * wz - uz * wy) * x + (uz * wx - ux * wz) * y + (ux * wy - uy * wx) * z > 0;
    const w = (q) => put(G, S[q], S[q + 1], S[q + 2], x, y, z, cc, K0); for (let k = 1; k + 1 < m; k++) { const p = f + k * 3, q = p + 3; w(f); if (pos) { w(p); w(q); } else { w(q); w(p); } } };
  if (o.a) cap(0, 1); if (o.b) cap(n - 1, n - 2);
}
// גוף מטבעות של נקודות עולם (מערכים)
export function loft(G, R, c, kind, o = {}) { let q = 0; for (const r of R) for (const p of r) { S[q++] = p[0]; S[q++] = p[1]; S[q++] = p[2]; } skin(G, R.length, R[0].length, c, kind, o); }
// טבלאות סינוס לכל מספר צלעות
const TRIG = new Map(); const trig = (n) => { let t = TRIG.get(n); if (!t) { t = new Float64Array(n * 2 + 2); for (let k = 0; k <= n; k++) { t[k * 2] = Math.cos(k / n * 6.283185307); t[k * 2 + 1] = Math.sin(k / n * 6.283185307); } TRIG.set(n, t); } return t; };
// קופסה מסובבת עם מאפייני הפאה (כמו Geo.box + markBox): שפה מעוגלת וכיוון סיבים
const FB = [[1, 1, 1, -1, 1, 0], [-1, -1, -1, 1, -1, 0], [-1, 1, 1, 1, 0, 1], [1, -1, -1, -1, 0, -1]]; // [lx,lz של שמאל־תחתון, lx,lz של ימין־תחתון, נורמל]
function fbox(G, x, y, z, w, d, h, yaw, c, k, bottom) {
  while (G.count + 36 > G.cap) G.grow();
  const cs = Math.cos(yaw), sn = Math.sin(yaw), hw = w / 2, hd = d / 2, P = G.p, N = G.n, C = G.c, F = G.f, Q = G.q, r = c[0], g = c[1], b = c[2]; let i = G.count;
  const v = (lx, yy, lz, nx, ny, nz, fu, fv, su, sv, gr) => { const i3 = i * 3, i2 = i * 2, i4 = i * 4; P[i3] = x + lx * cs + lz * sn; P[i3 + 1] = yy; P[i3 + 2] = z - lx * sn + lz * cs; N[i3] = nx * cs + nz * sn; N[i3 + 1] = ny; N[i3 + 2] = -nx * sn + nz * cs; C[i3] = r; C[i3 + 1] = g; C[i3 + 2] = b; F[i2] = fu; F[i2 + 1] = fv; Q[i4] = k; Q[i4 + 1] = su; Q[i4 + 2] = sv; Q[i4 + 3] = gr; i++; };
  const thin = k === SURF.books;                                                    // ספרים במדף: רק החזית והמעלה
  for (let f = thin ? 2 : 0; f < (thin ? 3 : 4); f++) { const q = FB[f], ax = q[0] * hw, az = q[1] * hd, bx = q[2] * hw, bz = q[3] * hd, nx = q[4], nz = q[5], sx = nx !== 0, su = Math.max(0.011, sx ? d : w), sv = Math.max(0.011, h), ua = sx ? az + hd : ax + hw, ub = sx ? bz + hd : bx + hw, gr = h > su ? 1 : 0, y1 = y + h;
    v(ax, y, az, nx, 0, nz, ua, 0, su, sv, gr); v(bx, y, bz, nx, 0, nz, ub, 0, su, sv, gr); v(bx, y1, bz, nx, 0, nz, ub, h, su, sv, gr); v(ax, y, az, nx, 0, nz, ua, 0, su, sv, gr); v(bx, y1, bz, nx, 0, nz, ub, h, su, sv, gr); v(ax, y1, az, nx, 0, nz, ua, h, su, sv, gr); }
  const gr = (Math.abs(cs) > 0.7 ? d > w : w > d) ? 1 : 0, su = Math.max(0.011, w), sv = Math.max(0.011, d);
  for (let e = 1; e > (bottom ? -2 : 0); e -= 2) { const yy = e > 0 ? y + h : y, s = e; const q = (lx, lz) => v(lx, yy, lz, 0, e, 0, lx + hw, lz + hd, su, sv, gr); q(-hw, s * hd); q(hw, s * hd); q(hw, -s * hd); q(-hw, s * hd); q(hw, -s * hd); q(-hw, -s * hd); }
  G.count = i;
}

// ----- בונה מקומי: הכול ביחס לחפץ. עם K — חפצים שעומדים על הרצפה עוברים דרך K.box (צל מגע במפה), והשאר — ישר לרשת של הרמה -----
class Unit {
  constructor(G, x, y, z, yaw, K = null) { this.G = G; this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.c = Math.cos(yaw); this.s = Math.sin(yaw); this.K = K; this.dy = K ? ext(K).dy : 0; this.dry = !!(K && ext(K).cur.cache); }
  w(lx, lz) { return [this.x + lx * this.c + lz * this.s, this.z - lx * this.s + lz * this.c]; }
  p(lx, ly, lz) { return [this.x + lx * this.c + lz * this.s, this.y + ly + this.dy, this.z - lx * this.s + lz * this.c]; }
  _s(i, lx, ly, lz) { S[i] = this.x + lx * this.c + lz * this.s; S[i + 1] = this.y + ly + this.dy; S[i + 2] = this.z - lx * this.s + lz * this.c; }
  box(lx, y, lz, w, d, h, c, m, yaw = 0) {
    const px = this.x + lx * this.c + lz * this.s, pz = this.z - lx * this.s + lz * this.c, a = this.yaw + yaw, yy = this.y + y;
    if (this.K && m !== 'glow' && m !== 'books' && yy > -0.3 && yy < 0.7 && h > 0.1 && Math.max(w, d) > 0.3) { this.K.box(px, yy, pz, w, d, h, c, { yaw: a, mat: m || 'paint' }); return this; }
    if (this.dry) return this;
    fbox(this.G, px, yy + this.dy, pz, w, d, h, a, cl(c), kd(m), !this.K || yy > 1.2); return this;
  }
  beam(a, b, t, c, m) { return this.tube([a, b], t * 0.62, c, m || 'metal', 4); }
  // קופסה מעוגלת (כרית, מושב, גוף מכשיר). r — עיגול; pitch — הטיה סביב הציר לרוחב, מהבסיס
  rbox(lx, y, lz, w, d, h, c, m, r = 0.04, pitch = 0, yaw = 0) {
    if (this.dry) return this;
    const q = Math.min(r, h * 0.45), cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw); let i = 0;
    for (let e = 0; e < 4; e++) { const out = e === 1 || e === 2, a = (out ? w : w - q * 1.5) / 2, b = (out ? d : d - q * 1.5) / 2, h1 = e === 0 ? 0 : e === 1 ? q : e === 2 ? h - q : h, t = Math.min(r * 1.2, a * 0.9, b * 0.9);
      for (let k = 0; k < 8; k++) { const X0 = k === 0 || k === 5 ? -a + t : k === 1 || k === 4 ? a - t : k === 2 || k === 3 ? a : -a, Z1 = k < 2 ? -b : k === 2 || k === 7 ? -b + t : k === 3 || k === 6 ? b - t : b, X = X0 * cy + Z1 * sy, Z0 = -X0 * sy + Z1 * cy; this._s(i, lx + X, y + h1 * cp - Z0 * sp, lz + h1 * sp + Z0 * cp); i += 3; } }
    skin(this.G, 4, 8, c, m, { a: this.y + y > 0.9 || !this.K, b: true }); return this;
  }
  // צינור/איבר לאורך נקודות; r — מספר או רשימה
  tube(pts, r, c, m, seg = 6, o = {}) {
    if (this.dry) return this;
    const n = pts.length, T = trig(seg), f = o.flat || 1; let u = null, i = 0;
    for (let e = 0; e < n; e++) {
      const A = pts[Math.max(0, e - 1)], B = pts[Math.min(n - 1, e + 1)], q = pts[e], d = nrm([B[0] - A[0], B[1] - A[1], B[2] - A[2]]); if (!u) u = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; const v = nrm(cross(d, u)); u = nrm(cross(v, d)); const rr = Array.isArray(r) ? r[e] : r;
      for (let k = 0; k < seg; k++) { const ca = T[k * 2] * rr, sa = T[k * 2 + 1] * rr * f; this._s(i, q[0] + u[0] * ca + v[0] * sa, q[1] + u[1] * ca + v[1] * sa, q[2] + u[2] * ca + v[2] * sa); i += 3; }
    }
    skin(this.G, n, seg, c, m, { a: !!o.caps, b: !!o.caps, cols: o.cols }); return this;
  }
  // אליפסואיד (ראש, כף יד, כדור). y0..y1 — חלק מהגובה (‎-1..1)
  ell(lx, y, lz, rx, ry, rz, c, m, seg = 8, rows = 5, y0 = -1, y1 = 1) {
    if (this.dry) return this;
    const T = trig(seg), a0 = Math.asin(y0), a1 = Math.asin(y1); let i = 0;
    for (let e = 0; e <= rows; e++) { const an = a0 + (a1 - a0) * e / rows, t2 = Math.sin(an), rr = Math.max(0.0005, Math.cos(an)); for (let k = 0; k < seg; k++) { this._s(i, lx + T[k * 2] * rx * rr, y + t2 * ry, lz + T[k * 2 + 1] * rz * rr); i += 3; } }
    skin(this.G, rows + 1, seg, c, m, { a: y0 > -0.99, b: y1 < 0.99 }); return this;
  }
  // טבעות אליפטיות בגובה: [[y, rx, rz, dz?, dx?]…]
  body(rings, c, m, o = {}, seg = 8) {
    if (this.dry) return this;
    const sq = o.sq || 1; let i = 0;
    for (const [y, rx, rz, dz = 0, dx = 0] of rings) for (let k = 0; k < seg; k++) { const q = ((k + 0.5) / seg) * 6.28319, C1 = Math.cos(q), S1 = Math.sin(q); this._s(i, dx + Math.sign(C1) * Math.abs(C1) ** sq * rx, y, dz + Math.sign(S1) * Math.abs(S1) ** sq * rz); i += 3; }
    skin(this.G, rings.length, seg, c, m, o); return this;
  }
  quad(a, b, cq, d, c, m, two = false) {
    if (this.dry) return this;
    const A = this.p(a[0], a[1], a[2]), B = this.p(b[0], b[1], b[2]), E = this.p(cq[0], cq[1], cq[2]), D = this.p(d[0], d[1], d[2]), n = nrm(cross(sub(E, A), sub(D, B))), q = cl(c), k = kd(m), G = this.G;
    for (const t of [A, B, E, A, E, D]) put(G, t[0], t[1], t[2], n[0], n[1], n[2], q, k);
    if (two) for (const t of [A, E, B, A, D, E]) put(G, t[0], t[1], t[2], -n[0], -n[1], -n[2], q, k);
    return this;
  }
  // גוף סיבוב, פינות חדות בין הרצועות. axis: 'y' (ברירת מחדל) | 'x' | 'z' (מקומי). פרופיל [[r, h, צבע?]…]; פרופיל שעולה — הנורמל החוצה
  lathe(lx, y, lz, prof, c, m, seg = 12, axis = 'y') {
    if (this.dry) return this;
    const O = this.p(lx, y, lz), G = this.G, T = trig(seg), k0 = kd(m), LX = [this.c, 0, -this.s], LZ = [this.s, 0, this.c], UP = [0, 1, 0], X = axis === 'x' ? UP : LX, Z = axis === 'z' ? UP : LZ, A = axis === 'x' ? LX : axis === 'z' ? LZ : UP, rh = axis !== 'y';
    for (let i = 0; i + 1 < prof.length; i++) {
      const r0 = prof[i][0], h0 = prof[i][1], r1 = prof[i + 1][0], h1 = prof[i + 1][1], q = cl(prof[i][2] || c), dr = r1 - r0, dh = h1 - h0, l = Math.hypot(dr, dh) || 1, nr = dh / l, na = -dr / l;
      const v = (k, r, h) => { const a = T[k * 2], b = T[k * 2 + 1], ex = X[0] * a + Z[0] * b, ey = X[1] * a + Z[1] * b, ez = X[2] * a + Z[2] * b; put(G, O[0] + ex * r + A[0] * h, O[1] + ey * r + A[1] * h, O[2] + ez * r + A[2] * h, ex * nr + A[0] * na, ey * nr + A[1] * na, ez * nr + A[2] * na, q, k0); };
      for (let k = 0; k < seg; k++) { const j = k + 1; if (rh) { if (r0 > 1e-3) { v(k, r0, h0); v(j, r0, h0); v(j, r1, h1); } if (r1 > 1e-3) { v(k, r0, h0); v(j, r1, h1); v(k, r1, h1); } } else { if (r0 > 1e-3) { v(k, r0, h0); v(j, r1, h1); v(j, r0, h0); } if (r1 > 1e-3) { v(k, r0, h0); v(k, r1, h1); v(j, r1, h1); } } }
    }
    return this;
  }
  rod(lx, y, lz, r0, r1, h, c, m, seg = 10) { this.lathe(lx, y, lz, [[r0, 0], [r1, h], [0, h]], c, m, seg); if (this.K && y < 0.9) this.shade(lx, lz, Math.max(r0, r1) * 1.2, 0.5); return this; }
  shade(lx, lz, r = 0.4, k = 0.6) { if (this.K && r > 0.12) { const [px, pz] = this.w(lx, lz); this.K.stain(px, pz, r, k); } return this; }
  col(lx, lz, w, d) { if (this.K) { const [px, pz] = this.w(lx, lz), a = Math.abs(this.c) > 0.5; this.K.col.box(px, pz, (a ? w : d) / 2, (a ? d : w) / 2); } return this; }
}
// פרופיל במראה (לצד השני של הציר): הנורמלים נשארים החוצה
export const mir = (prof, e) => (e > 0 ? prof : prof.map(([r, h]) => [r, -h]).reverse());
export const unit = (K, x, z, yaw = 0, y = 0) => new Unit(ext(K).cur.G, x, y, z, yaw, K);
// רשת עצמאית (חלק שזז): fn(u) מצייר סביב הראשית → Mesh
export function part(fn) { const G = new Geo(1500); fn(new Unit(G, 0, 0, 0, 0)); return new THREE.Mesh(G.build(), STUB); }

// ====================== אנשים (גברים) ======================
// הפנים אל ‎-z כש-yaw=0 (כמו mechanic של הערכה). pose: stand | work | hold | sit | desk | cross | point. moving=true — יד ימין זזה (עבודה)
const SKINS = ['#d2a27e', '#c08e68', '#dfb08c', '#b07f5c'], HAIRS = ['#1c1612', '#2e2119', '#4a3525', '#6d6a66'];
let manN = 0;
export function man(K, x, z, yaw, o = {}) {
  const i = manN++, sk = SKINS[(o.i ?? i) % 4], hr = HAIRS[((o.i ?? i) * 7 + 1) % 4], s = o.s || 1, u = unit(K, x, z, yaw, o.y || 0);
  const suit = o.shirt || '#2d5f8a', pants = o.pants || (o.overall ? suit : '#22282f'), pose = o.pose || 'stand', sit = pose === 'sit' || pose === 'desk';
  const S = (q) => q.map((v) => v * s), P = (a) => S(a), T = (pts, r, c, m, seg = 5, oo) => u.tube(pts.map(P), Array.isArray(r) ? S(r) : r * s, c, m, seg, oo);
  const dy = sit ? -0.42 : 0, lean = o.lean || 0; // גובה הישיבה: מושב 0.46
  const B = (r) => r.map(([y, rx, rz, dz = 0]) => [(y + dy) * s, rx * s, rz * s, (dz - Math.max(0, y - 0.95) * lean) * s]);
  // רגליים
  for (const e of [-1, 1]) {
    if (sit) { T([[e * 0.09, 0.5, 0.0], [e * 0.1, 0.5, -0.4]], [0.085, 0.066], pants, 'fabric'); T([[e * 0.1, 0.52, -0.4], [e * 0.1, 0.1, -0.44]], [0.066, 0.05], pants, 'fabric'); u.box(e * 0.1 * s, 0, -0.5 * s, 0.09 * s, 0.26 * s, 0.085 * s, '#1a1613', 'leather'); }
    else { T([[e * 0.085, 0.92, 0], [e * 0.095, 0.5, -0.01], [e * 0.1, 0.09, 0.015]], [0.088, 0.066, 0.052], pants, 'fabric'); u.box(e * 0.1 * s, 0, -0.035 * s, 0.095 * s, 0.27 * s, 0.085 * s, '#1a1613', 'leather'); }
  }
  u.body(B([[0.84, 0.13, 0.1], [0.93, 0.168, 0.118], [1.0, 0.16, 0.11]]), pants, 'fabric', { a: true, sq: 0.85 });
  u.body(B([[0.985, 0.166, 0.115], [1.015, 0.166, 0.115]]), '#15120f', 'leather', { sq: 0.85 });
  u.body(B([[1.005, 0.163, 0.112], [1.14, 0.172, 0.12, -0.005], [1.29, 0.194, 0.126, -0.008], [1.4, 0.19, 0.112], [1.465, 0.13, 0.085, 0.004], [1.5, 0.062, 0.062, 0.006]]), suit, 'fabric', { sq: 0.85 });
  if (o.vest) u.body(B([[1.02, 0.175, 0.124], [1.29, 0.205, 0.136, -0.008], [1.41, 0.2, 0.12]]), o.vest, 'fabric', { sq: 0.85 });
  if (o.stripe !== false && o.overall) u.body(B([[1.2, 0.187, 0.129, -0.007], [1.235, 0.19, 0.13, -0.007]]), '#F5B700', 'paint', { sq: 0.85 });
  if (o.tie) u.box(0, (1.12 + dy) * s, -0.128 * s, 0.045 * s, 0.012 * s, 0.32 * s, o.tie, 'fabric');
  const hz = -0.5 * lean - 0.012, H = (y) => (y + dy) * s;
  T([[0, 1.46 + dy, hz * 0.8], [0, 1.57 + dy, hz]], [0.052, 0.048], sk, 'skin');
  // ראש: פנים, אוזניים, אף, עיניים, שיער/כובע/כיפה, זקן
  u.ell(0, H(1.665), hz * s, 0.076 * s, 0.118 * s, 0.094 * s, sk, 'skin', 8, 4);
  u.box(0, H(1.645), (hz - 0.096) * s, 0.022 * s, 0.03 * s, 0.038 * s, sk, 'skin');
  const fq = (cx, y, w, h, d, c) => u.quad([(cx + w) * s, H(y), (hz - d) * s], [(cx - w) * s, H(y), (hz - d) * s], [(cx - w) * s, H(y + h), (hz - d) * s], [(cx + w) * s, H(y + h), (hz - d) * s], c, 'paint');
  for (const e of [-1, 1]) { fq(e * 0.031, 1.682, 0.012, 0.013, 0.0935, '#1b1714'); fq(e * 0.031, 1.704, 0.017, 0.005, 0.0925, hr); }
  const hat = o.hat || 'hair';
  u.ell(0, H(1.69), (hz + 0.016) * s, 0.083 * s, 0.108 * s, 0.096 * s, hr, 'fabric', 8, 2, hat === 'hair' || hat === 'kippa' ? 0.18 : 0.02, 1);
  u.ell(0, H(1.655), (hz + 0.036) * s, 0.08 * s, 0.09 * s, 0.072 * s, hr, 'fabric', 8, 2, -0.55, 0.3);
  if (hat === 'kippa') u.ell(0, H(1.735), (hz + 0.034) * s, 0.066 * s, 0.076 * s, 0.07 * s, o.kippa || '#17181b', 'fabric', 8, 2, 0.45, 1);
  if (hat === 'cap') { u.ell(0, H(1.7), hz * s, 0.09 * s, 0.112 * s, 0.108 * s, o.cap || suit, 'fabric', 8, 3, 0.1, 1); u.rbox(0, H(1.708), (hz - 0.135) * s, 0.15 * s, 0.1 * s, 0.014 * s, o.cap || suit, 'fabric', 0.03, 0.12); }
  if (hat === 'mask') { u.body([[H(1.56), 0.075 * s, 0.09 * s, hz * s], [H(1.66), 0.1 * s, 0.115 * s, hz * s], [H(1.77), 0.085 * s, 0.1 * s, hz * s], [H(1.8), 0.02 * s, 0.03 * s, hz * s]], '#f1f1ee', 'fabric'); u.rbox(0, H(1.64), (hz - 0.1) * s, 0.12 * s, 0.04 * s, 0.08 * s, '#20262c', 'glass', 0.02); }
  if (o.beard ?? (i % 3 === 0)) u.ell(0, H(1.625), (hz - 0.022) * s, 0.071 * s, 0.09 * s, 0.083 * s, hr, 'fabric', 8, 3, -1, -0.1);
  // ידיים
  const sl = o.short ? sk : suit, arm = (e, el, hd) => { const sh = [e * 0.198, 1.415 + dy, -Math.max(0, 0.465) * lean]; T([[e * 0.12, sh[1] + 0.05, sh[2]], [sh[0] - e * 0.012, sh[1] + 0.012, sh[2]], el], [0.03, 0.062, 0.046], suit, 'fabric'); T([el, hd], [0.044, 0.034], sl, o.short ? 'skin' : 'fabric'); u.ell(hd[0] * s, hd[1] * s, hd[2] * s, 0.036 * s, 0.045 * s, 0.042 * s, sk, 'skin', 6, 3); };
  const D = (a) => [a[0], a[1] + dy, a[2]];
  const L = { stand: [[-0.235, 1.15, 0.02], [-0.225, 0.87, -0.06]], work: [[-0.25, 1.2, -0.12], [-0.14, 1.12, -0.36]], hold: [[-0.25, 1.17, -0.06], [-0.1, 1.14, -0.3]], desk: [[-0.25, 1.17, -0.12], [-0.12, 1.14, -0.38]], sit: [[-0.24, 1.15, -0.05], [-0.1, 0.98, -0.28]], cross: [[-0.27, 1.17, -0.08], [0.08, 1.2, -0.19]], point: [[-0.235, 1.15, 0.02], [-0.225, 0.87, -0.06]] }[pose] || [[-0.235, 1.15, 0.02], [-0.225, 0.87, -0.06]];
  const Rr = { stand: [[0.235, 1.15, 0.02], [0.225, 0.87, -0.06]], work: [[0.25, 1.18, -0.12], [0.16, 1.14, -0.38]], hold: [[0.25, 1.17, -0.06], [0.1, 1.14, -0.3]], desk: [[0.25, 1.17, -0.12], [0.14, 1.14, -0.38]], sit: [[0.24, 1.15, -0.05], [0.1, 0.98, -0.28]], cross: [[0.27, 1.17, -0.08], [-0.08, 1.23, -0.2]], point: [[0.26, 1.3, -0.2], [0.24, 1.42, -0.46]] }[pose] || L;
  arm(-1, D(L[0]), D(L[1]));
  if (pose === 'hold') { u.box(0, H(1.1), -0.33 * s, 0.24 * s, 0.02 * s, 0.32 * s, '#8a5a32', 'wood'); u.box(0, H(1.12), -0.343 * s, 0.2 * s, 0.006 * s, 0.26 * s, '#f4f3ee', 'paint'); }
  if (o.moving) {
    const g = new THREE.Group(), a = part((q) => { q.tube([[-0.07, 0.05, 0], [-0.01, 0.012, 0], [0.03, -0.26, -0.03]], [0.03, 0.062, 0.046], suit, 'fabric', 5); q.tube([[0.03, -0.26, -0.03], [-0.02, -0.48, -0.16]], [0.044 * s, 0.034 * s], sl, o.short ? 'skin' : 'fabric'); q.ell(-0.02, -0.5, -0.17, 0.036, 0.045, 0.042, sk, 'skin', 6, 3); if (o.tool !== 'none') { q.tube([[-0.02, -0.5, -0.12], [-0.02, -0.52, -0.36]], 0.011, o.tool === 'gun' ? '#2a2d30' : '#c9ced2', 'chrome', 5); if (o.tool === 'gun') q.rbox(-0.02, -0.56, -0.26, 0.05, 0.16, 0.12, '#c8312b', 'carpaint', 0.02); } });
    g.add(a); const [px, pz] = u.w(0.198 * s, -0.465 * lean * s); g.position.set(px, (o.y || 0) + ext(K).dy + H(1.415), pz); g.rotation.y = yaw; g.rotation.order = 'YXZ'; g.scale.setScalar(s);
    const ph = i * 1.7, rate = 2.1 + (i % 3) * 0.5, a0 = o.aim ?? 0.62;
    K.moving(g, (t) => { const w = t * rate + ph; g.rotation.x = Math.sin(t * 0.11 + ph) > 0.92 ? 0.15 : a0 + Math.sin(w) * 0.22; g.rotation.z = Math.sin(w * 0.5) * 0.1; });
  } else arm(1, D(Rr[0]), D(Rr[1]));
  u.shade(0, sit ? -0.2 : 0, 0.42 * s, 0.6); if (o.col !== false) K.col.box(x, z, 0.28, 0.28);
  K.part(o.overall ? 'crew' : 'person');
  return u;
}

// ====================== צמחים ======================
export function greenery(K, x, z, s = 1, type = null) {
  const u = unit(K, x, z, (x * 3.7 + z * 1.3) % 6), h = Math.abs(Math.round(x * 13 + z * 7)), ty = type ?? h % 3, POT = ['#f0efe9', '#3a4046', '#b4623c', '#1f4f7a'][(h >> 1) % 4];
  const ph = 0.46 * s, r = 0.24 * s;
  u.lathe(0, 0, 0, [[r * 0.72, 0], [r * 0.78, 0.02 * s], [r, ph * 0.94], [r * 1.07, ph * 0.95], [r * 1.07, ph], [r * 0.93, ph], [r * 0.93, ph * 0.9, '#33251a'], [0, ph * 0.92]], POT, 'carpaint', 14); u.shade(0, 0, 0.55 * s, 0.75);
  const G1 = ['#3f8a3a', '#4f9c45', '#2f7434', '#66ac4e'];
  const blade = (a, len, up, wd, droop, c, y0 = ph * 0.9) => { // עלה: 4 תחנות לאורך קשת, שני צדדים
    const ca = Math.cos(a), sa = Math.sin(a), st = [0, 0.38, 0.74, 1], ww = [0.2, 1, 0.8, 0.02], C = st.map((t) => [ca * len * t, y0 + up * Math.sin(t * 1.75) - droop * t * t, sa * len * t]);
    for (let q = 0; q < 3; q++) { const w0 = wd * ww[q], w1 = wd * ww[q + 1], A = C[q], B = C[q + 1]; u.quad([A[0] - sa * w0, A[1], A[2] + ca * w0], [A[0] + sa * w0, A[1], A[2] - ca * w0], [B[0] + sa * w1, B[1], B[2] - ca * w1], [B[0] - sa * w1, B[1], B[2] + ca * w1], c, 'leaf', true); } };
  if (ty === 0) for (let i = 0; i < 15; i++) blade(i * 2.4, (0.42 + (i % 4) * 0.09) * s, (0.95 - (i % 5) * 0.14) * s, 0.055 * s, (0.1 + (i % 3) * 0.14) * s, G1[i % 4]);   // דקל
  else if (ty === 1) { u.tube([[0, ph * 0.9, 0], [0.03 * s, ph + 0.45 * s, 0.02], [0, ph + 0.95 * s, 0]], [0.022 * s, 0.018 * s, 0.01 * s], '#6b4f35', 'wood', 5); for (let i = 0; i < 16; i++) blade(i * 2.4, (0.36 - (i % 3) * 0.04) * s, (0.16 + (i % 3) * 0.05) * s, 0.1 * s, 0.13 * s, G1[(i + 1) % 4], ph + (0.18 + i * 0.055) * s); } // פיקוס
  else for (let i = 0; i < 13; i++) { const a = i * 2.4, q = 0.06 * s * (1 + i % 3); u.tube([[Math.cos(a) * q, ph * 0.9, Math.sin(a) * q], [Math.cos(a) * q * 1.5, ph + (0.35 + (i % 4) * 0.1) * s, Math.sin(a) * q * 1.5], [Math.cos(a) * q * 1.8, ph + (0.62 + (i % 4) * 0.16) * s, Math.sin(a) * q * 1.8]], [0.03 * s, 0.045 * s, 0.003], G1[i % 4], 'leaf', 4, { flat: 0.35, caps: false }); } // לשון חמות
}

// ====================== ציוד ======================
// מנוע V8 (מרכז תחתית ב-y): גוש, שני ראשים מוטים, סעפת יניקה, גלגלות ורצועה, סעפת פליטה
export function engine(u, lx, y, lz, s = 1, cov = '#c8312b') {
  const b = (x, yy, z, w, d, h, c, m) => u.box(lx + x * s, y + yy * s, lz + z * s, w * s, d * s, h * s, c, m);
  b(0, 0.1, 0, 0.36, 0.62, 0.3, '#6b7278', 'metal'); u.rbox(lx, y, lz + 0.03 * s, 0.26 * s, 0.5 * s, 0.13 * s, '#3b4147', 'metal', 0.04);
  for (const e of [-1, 1]) { u.rbox(lx + e * 0.21 * s, y + 0.3 * s, lz, 0.17 * s, 0.6 * s, 0.17 * s, '#aab1b7', 'metal', 0.03); u.rbox(lx + e * 0.235 * s, y + 0.46 * s, lz, 0.13 * s, 0.56 * s, 0.07 * s, cov, 'carpaint', 0.03);
    for (let i = 0; i < 4; i++) u.tube([[lx + e * 0.29 * s, y + 0.36 * s, lz + (i - 1.5) * 0.14 * s], [lx + e * 0.38 * s, y + 0.3 * s, lz + (i - 1.5) * 0.13 * s], [lx + e * 0.39 * s, y + 0.14 * s, lz + (i - 1.5) * 0.08 * s + 0.08 * s]], 0.026 * s, '#8a6a52', 'metal', 4); }
  u.rbox(lx, y + 0.44 * s, lz, 0.22 * s, 0.46 * s, 0.13 * s, '#c5cbd0', 'metal', 0.05); u.lathe(lx, y + 0.57 * s, lz - 0.04 * s, [[0.1 * s, 0], [0.13 * s, 0.02 * s], [0.13 * s, 0.07 * s], [0, 0.085 * s]], '#1f2327', 'chrome', 12);
  for (const [px, py, r] of [[0, 0.16, 0.1], [0.13, 0.32, 0.06], [-0.13, 0.34, 0.07], [0, 0.46, 0.05]]) u.lathe(lx + px * s, y + py * s, lz - 0.31 * s, [[0, -0.05 * s], [r * s, -0.05 * s], [r * 0.8 * s, -0.025 * s], [r * s, 0], [0, 0]], '#3a3f45', 'chrome', 8, 'z');
}
// מטף על קיר או עמוד
export function extinguisher(K, x, y, z, yaw = 0) { const u = unit(K, x, z, yaw, y); u.lathe(0, 0, 0, [[0.07, 0], [0.085, 0.02], [0.085, 0.4], [0.05, 0.47], [0, 0.49]], '#d0201c', 'carpaint', 8); u.box(0, 0.49, 0, 0.05, 0.1, 0.05, '#1b1d20', 'rubber'); u.tube([[0, 0.5, -0.04], [0.1, 0.46, -0.03], [0.1, 0.12, -0.02]], 0.012, '#15171a', 'rubber', 4); u.box(0, 0.16, -0.086, 0.09, 0.006, 0.14, '#f4f4f1', 'paint'); }
// שרשרת צינורות על התקרה: חלק ועגול, עם מחברים
export function pipe(K, pts, r, c, m = 'carpaint', seg = 7, every = 5) {
  const u = unit(K, 0, 0, 0); u.tube(pts, r, c, m, seg);
  for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], d = sub(b, a), L = Math.hypot(...d), n = Math.floor(L / every), e = nrm(d); for (let k = 1; k <= n; k++) { const t = k * every - every / 2, p = [a[0] + e[0] * t, a[1] + e[1] * t, a[2] + e[2] * t]; u.tube([p, [p[0] + e[0] * r * 1.6, p[1] + e[1] * r * 1.6, p[2] + e[2] * r * 1.6]], r * 1.3, '#7b838a', 'metal', seg); u.box(p[0], p[1] + r, p[2], 0.025, 0.025, 0.35, '#5a6168', 'metal'); } }
}
// גלגל: צמיג וחישוק עם חישורים (לתצוגה על קיר / שכוב). axis מקומי 'x'|'z'|'y'
export function wheel(u, lx, y, lz, r, axis, c = '#c3c9ce', n = 5, tire = true) {
  const w = r * 0.32, q = w / 2;
  if (tire) u.lathe(lx, y, lz, [[r * 0.64, -q], [r * 0.95, -q], [r, -q * 0.5], [r, q * 0.5], [r * 0.95, q], [r * 0.64, q]], '#212326', 'rubber', 12, axis);
  if (tire) { u.lathe(lx, y, lz, [[r * 0.65, q * 0.9], [r * 0.58, q * 0.1]], c, 'chrome', 12, axis); u.lathe(lx, y, lz, [[r * 0.58, q * 0.1], [0, q * 0.1]], '#1b1e21', 'metal', 12, axis); u.lathe(lx, y, lz, [[r * 0.15, q * 0.65], [0, q * 0.7]], c, 'chrome', 8, axis); }
  else { u.lathe(lx, y, lz, [[r * 0.62, -q * 0.5], [r * 0.72, -q], [r * 0.72, q]], c, 'chrome', 12, axis); u.lathe(lx, y, lz, [[r * 0.6, q], [r * 0.62, -q * 0.5]], '#7d858b', 'metal', 12, axis); u.lathe(lx, y, lz, [[0, -q * 0.72], [r * 0.15, -q * 0.66]], c, 'chrome', 8, axis); }
  const P = (a, rr, h) => { const p = Math.cos(a) * rr, s = Math.sin(a) * rr; return axis === 'x' ? [lx + h, y + p, lz + s] : axis === 'z' ? [lx + p, y + s, lz + h] : [lx + p, y + h, lz + s]; };
  for (let k = 0; k < n; k++) { const a = k / n * 6.28319, d = 0.16; for (const e of tire ? [1] : [-1]) { const h = e * q * 0.62; const A = [P(a - d * 1.6, r * 0.14, h), P(a + d * 1.6, r * 0.14, h), P(a + d * 0.5, r * 0.6, h * 1.1), P(a - d * 0.5, r * 0.6, h * 1.1)]; u.quad(...A, c, 'chrome', true); } }
}
// לוח כלים קל (צלליות שטוחות בעובי ס"מ, בלי טבעות): אותה תמונה כמו K.toolWall בחמישית מהמשולשים. face כמו K.sign
export function toolBoard(K, x, y, z, w, h, face) {
  const u = unit(K, x, z, face, y), q = (t0, h0, t1, h1, th, c, m) => { const dx = t1 - t0, dy = h1 - h0, l = Math.hypot(dx, dy) || 1, nx = -dy / l * th / 2, ny = dx / l * th / 2; u.quad([t0 - nx, h0 - ny, 0.05], [t1 - nx, h1 - ny, 0.05], [t1 + nx, h1 + ny, 0.05], [t0 + nx, h0 + ny, 0.05], c, m, true); };
  u.box(0, 0, 0, w, 0.05, h, '#b79b6c', 'peg'); for (const e of [-1, 1]) { u.box(e * w / 2, -0.03, 0, 0.07, 0.08, h + 0.06, '#5a4028', 'wood'); u.box(0, (e + 1) / 2 * h - 0.03, 0, w, 0.08, 0.06, '#5a4028', 'wood'); }
  const S = '#d5dade', RC = ['#c8312b', '#e0a020', '#1f5fd1'], T = [
    (t, v, i) => { const k = 1 - (i % 6) * 0.1; q(t, v - 0.24 * k, t, v, 0.026, S, 'chrome'); for (const e of [v + 0.02, v - 0.27 * k]) { q(t - 0.034, e, t + 0.034, e, 0.05, S, 'chrome'); q(t, e - 0.034, t, e + 0.034, 0.05, S, 'chrome'); q(t - 0.013, e, t + 0.013, e, 0.026, '#4a3a26', 'peg'); } },
    (t, v) => { q(t, v - 0.3, t, v, 0.03, '#a5794a', 'wood'); q(t - 0.08, v + 0.015, t + 0.075, v + 0.015, 0.05, '#4a5056', 'metal'); },
    (t, v, i) => { q(t, v - 0.12, t, v, 0.042, RC[i % 3], 'carpaint'); q(t, v - 0.3, t, v - 0.12, 0.016, S, 'chrome'); },
    (t, v) => { q(t - 0.04, v - 0.24, t - 0.008, v - 0.05, 0.026, '#c8312b', 'carpaint'); q(t + 0.04, v - 0.24, t + 0.008, v - 0.05, 0.026, '#c8312b', 'carpaint'); q(t, v - 0.05, t, v + 0.03, 0.04, '#5c646b', 'metal'); },
    (t, v) => { q(t - 0.02, v - 0.3, t + 0.05, v - 0.02, 0.09, S, 'chrome'); q(t + 0.03, v, t + 0.09, v - 0.04, 0.06, '#8a5a32', 'wood'); },
    (t, v) => { q(t, v - 0.32, t, v - 0.02, 0.036, '#c8312b', 'carpaint'); q(t - 0.04, v + 0.01, t + 0.05, v + 0.01, 0.055, '#70787f', 'metal'); } ];
  const rows = Math.max(1, Math.floor((h - 0.25) / 0.44)), N = Math.floor((w - 0.3) / 0.19);
  for (let r = 0; r < rows; r++) for (let i = 0; i < N; i++) { if ((i * 5 + r * 3) % 11 === 0) continue; T[(Math.floor(i / 5) + r * 2) % 6](-w / 2 + 0.24 + i * 0.19, h - 0.16 - r * 0.44, i); }
  K.part('toolwall');
}
// ערימת צמיגים: רק העליון עם חור, השאר — הדופן בלבד
export function tireStack(K, x, z, n = 4, r = 0.33) {
  const u = unit(K, x, z), w = 0.22;
  for (let i = 0; i < n; i++) u.lathe(((i * 7) % 3 - 1) * 0.025, i * w, ((i * 5) % 3 - 1) * 0.025, i === n - 1 ? [[r * 0.95, 0], [r, w * 0.3], [r, w * 0.7], [r * 0.93, w], [r * 0.64, w], [r * 0.6, w * 0.5], [0, w * 0.3]] : [[r * 0.93, 0], [r, w * 0.3], [r, w * 0.7], [r * 0.93, w]], '#212326', 'rubber', 10);
  u.shade(0, 0, r * 2.2, 0.75); K.col.box(x, z, r, r); K.part('tires');
}
// רכב אמיתי בלי גלגלים, על כנים: דיסקים וקליפרים גלויים, והגלגלים שוכבים לידו. y — ההרמה
export function carOnStands(K, x, z, yaw, type, color, { y = 0.42, lod = 1, wheels = true } = {}) {
  const G = ext(K).cur.G, info = carInfo(type), M = buildCar(info, lod), W = buildWheel(info.r, info.tw, info.ds.rim || 'alloy', Math.max(1, lod), info), nw = (W.index ? W.index.count : W.attributes.position.count) * (M.wheels || []).length;
  if (!ext(K).cur.cache) { addCar(G, type, color, { x, y: y + ext(K).dy, z, yaw, lod }); G.count -= nw; }
  const u = unit(K, x, z, yaw);
  for (const w of M.wheels || []) { const e = w.left ? -1 : 1, X = w.x - e * 0.03; u.lathe(X, y + w.y, w.z, mir([[0, -0.05], [0.16, -0.05], [0.16, 0], [0.09, 0], [0.09, 0.05], [0, 0.05]], e), '#a8afb5', 'chrome', 8, 'x'); u.rbox(X, y + w.y + 0.06, w.z + 0.13, 0.09, 0.09, 0.13, '#d0201c', 'carpaint', 0.02); u.box(X - e * 0.12, y + w.y - 0.05, w.z, 0.2, 0.09, 0.07, '#30353a', 'metal'); }
  const hw = info.w / 2 - 0.22;
  for (const a of [-1, 1]) for (const b of [-1, 1]) stand(u, a * hw, b * (info.wb || info.len * 0.58) * 0.36, y + 0.16);
  u.shade(0, 0, 2.4, 0.55); K.col.box(x, z, Math.abs(Math.sin(yaw)) > 0.7 ? info.len / 2 : info.w / 2 + 0.05, Math.abs(Math.sin(yaw)) > 0.7 ? info.w / 2 : info.len / 2);
  if (wheels) { wheel(u, info.w / 2 + 0.7, 0.12, -0.9, info.r, 'y'); wheel(u, info.w / 2 + 0.72, 0.34, -0.86, info.r, 'y'); wheel(u, info.w / 2 + 0.75, 0.12, 0.5, info.r, 'y'); u.shade(info.w / 2 + 0.7, -0.88, 0.6, 0.7); u.shade(info.w / 2 + 0.75, 0.5, 0.6, 0.7); }
  K.part('car'); return info;
}
// כן הרמה: ארבע רגליים, עמוד משונן, אוכף
export function stand(u, lx, lz, h = 0.5, c = '#F5B700') { for (const a of [-1, 1]) for (const b of [-1, 1]) u.tube([[lx + a * 0.13, 0, lz + b * 0.13], [lx + a * 0.035, h * 0.62, lz + b * 0.035]], 0.014, c, 'carpaint', 4); u.box(lx, h * 0.1, lz, 0.2, 0.2, 0.012, c, 'carpaint'); u.box(lx, h * 0.55, lz, 0.06, 0.06, h * 0.42, '#9aa2a8', 'metal'); u.box(lx, h * 0.95, lz, 0.13, 0.07, h * 0.05, '#30353a', 'metal'); u.shade(lx, lz, 0.26, 0.6); }
// רכב מפורק עד השלדה: רצפה, מסגרת צינורות, מתלים ובולמים, מנוע, מושבים, הגה, צנרת. באורך ~4 מ'
export function rollingChassis(K, x, z, yaw, { y = 0.5, c = '#c33a22', wheels = true, motor = true } = {}) {
  const u = unit(K, x, z, yaw), t = (pts, r = 0.032, cc = c, m = 'carpaint', seg = 6) => u.tube(pts.map(([a, b, q]) => [a, b + y, q]), r, cc, m, seg);
  u.box(0, y - 0.02, 0.35, 1.34, 2.1, 0.05, '#3a4046', 'metal'); u.box(0, y, 0.35, 0.24, 2.1, 0.16, '#4a5157', 'metal');
  for (const e of [-1, 1]) {
    t([[e * 0.52, 0.02, -1.95], [e * 0.52, 0.02, -0.9], [e * 0.66, 0, -0.7], [e * 0.7, 0, 1.3], [e * 0.54, 0.16, 1.6], [e * 0.54, 0.16, 2.0]], 0.045);           // קורה תחתונה
    t([[e * 0.68, 0.02, -0.68], [e * 0.66, 0.52, -0.62], [e * 0.55, 0.98, 0.02], [e * 0.55, 1.0, 0.75], [e * 0.6, 0.55, 1.42], [e * 0.54, 0.18, 1.62]]);            // עמוד קדמי, גג, עמוד אחורי
    t([[e * 0.66, 0.52, -0.62], [e * 0.52, 0.42, -1.3], [e * 0.5, 0.3, -1.9]]); t([[e * 0.55, 1.0, 0.72], [e * 0.69, 0.02, 0.62]]); t([[e * 0.67, 0.5, -0.6], [e * 0.6, 0.55, 0.65]], 0.022);  // כנף, עמוד אמצעי, קורת דלת
    u.rbox(e * 0.34, y + 0.1, 0.22, 0.46, 0.46, 0.16, '#1d2126', 'leather', 0.05); u.rbox(e * 0.34, y + 0.22, 0.5, 0.44, 0.13, 0.56, '#1d2126', 'leather', 0.05, 0.22); u.box(e * 0.34, y + 0.32, 0.455, 0.1, 0.02, 0.34, c, 'fabric');  // מושב
    for (const zz of [-1.32, 1.4]) { const hx = e * 0.78, hy = y - 0.1 + 0.02; u.lathe(hx, hy, zz, mir([[0, -0.04], [0.15, -0.04], [0.15, -0.015], [0.08, -0.015], [0.08, 0.04], [0, 0.04]], e), '#b3bac0', 'chrome', 12, 'x'); u.rbox(hx, hy + 0.04, zz + 0.12, 0.08, 0.09, 0.12, '#1f6fd0', 'carpaint', 0.02);
      u.tube([[e * 0.42, y - 0.02, zz - 0.14], [hx - e * 0.05, hy - 0.06, zz]], 0.02, '#7b838a', 'metal', 5); u.tube([[e * 0.42, y - 0.02, zz + 0.14], [hx - e * 0.05, hy - 0.06, zz]], 0.02, '#7b838a', 'metal', 5); u.tube([[hx - e * 0.08, hy + 0.02, zz], [e * 0.54, y + 0.42, zz]], 0.022, '#c9ced2', 'chrome', 5); u.tube([[hx - e * 0.12, hy + 0.13, zz], [e * 0.57, y + 0.36, zz]], 0.048, '#F5B700', 'carpaint', 7); } }
  for (const [yy, zz, w] of [[0.02, -1.95, 0.52], [0.3, -1.9, 0.5], [0.52, -0.62, 0.66], [1.0, 0.02, 0.55], [1.0, 0.75, 0.55], [0.55, 1.42, 0.6], [0.16, 2.0, 0.54]]) t([[-w, yy, zz], [w, yy, zz]]);
  if (motor) engine(u, 0, y + 0.02, -1.25, 1.0, '#1f6fd0'); u.box(0, y + 0.06, -1.82, 0.86, 0.06, 0.36, '#2a2f34', 'metal'); u.box(0, y + 0.06, -1.86, 0.92, 0.02, 0.4, '#8f979d', 'chrome');
  u.tube([[0.1, y - 0.04, -0.9], [0.12, y - 0.07, 0.6], [0.3, y - 0.05, 1.3], [0.34, y - 0.02, 2.1]], 0.035, '#9aa2a8', 'chrome', 6); u.lathe(0.32, y - 0.02, 1.62, [[0, 0], [0.1, 0.02], [0.1, 0.4], [0, 0.42]], '#b3bac0', 'chrome', 10, 'z');
  { const n = 12, R = 0.18, pts = []; for (let k = 0; k <= n; k++) { const a = k / n * 6.28319; pts.push([-0.34 + Math.cos(a) * R, y + 0.56 + Math.sin(a) * R * 0.92, -0.16 + Math.sin(a) * R * 0.35]); } u.tube(pts, 0.014, '#15181b', 'leather', 5, { caps: false }); u.tube([[-0.34, y + 0.56, -0.16], [-0.34, y + 0.42, -0.6]], 0.02, '#30353a', 'metal', 5); u.box(0, y + 0.42, -0.56, 1.2, 0.05, 0.1, '#23282d', 'metal'); }
  if (wheels) for (const e of [-1, 1]) for (const zz of [-0.72, 0.95]) stand(u, e * 0.5, zz, y);
  u.shade(0, 0, 2.2, 0.6); K.col.box(x, z, Math.abs(u.c) > 0.7 ? 0.95 : 2.1, Math.abs(u.c) > 0.7 ? 2.1 : 0.95); K.part('chassis');
  return u;
}
// דלת רכב / מכסה מנוע / פגוש — חלקי מרכב שנשענים או על מתלה
export function carDoor(u, lx, y, lz, c, yawL = 0, lean = 0.12) {
  const cs = Math.cos(yawL), sn = Math.sin(yawL), T = (a, h, o) => [lx + a * cs + (o - h * lean) * sn, y + h, lz - a * sn + (o - h * lean) * cs];
  const pnl = (pts, col1, m, o) => { for (const e of [o, -o]) { const q = pts.map(([a, h]) => T(a, h, e)); u.quad(...(e > 0 ? q : q.reverse()), col1, m); } };
  pnl([[-0.5, 0], [0.45, 0], [0.52, 0.62], [-0.52, 0.62]], c, 'carpaint', 0.035); u.tube([T(-0.5, 0, 0), T(-0.52, 0.62, 0), T(-0.18, 1.06, 0), T(0.5, 1.06, 0), T(0.52, 0.62, 0), T(0.45, 0, 0), T(-0.5, 0, 0)], 0.03, c, 'carpaint', 5, { caps: false }); u.tube([T(-0.52, 0.62, 0), T(0.52, 0.62, 0)], 0.03, '#15181b', 'rubber', 5);
  pnl([[-0.48, 0.64], [0.48, 0.64], [0.46, 1.04], [-0.17, 1.04]], '#2a3a44', 'glass', 0.008); u.box(...T(0.34, 0.5, 0.05), 0.14, 0.03, 0.03, '#c9ced2', 'chrome', yawL);
}

// ====================== פנים המטה ======================
// ספרייה: ארון עץ עם מדפים; ספרים בגבהים שונים (kind books) וחפצים. הפנים ל-‎+lz. n — מדפים
export function bookcase(K, x, z, w, h, yaw, o = {}) {
  const u = unit(K, x, z, yaw), d = o.d || 0.36, wd = o.wood || '#5a3a22', n = o.n || Math.max(3, Math.round(h / 0.42)), bays = Math.max(1, Math.round(w / 1.15)), bw = w / bays;
  u.box(0, 0, -d / 2 + 0.015, w, 0.03, h, wd, 'wood'); u.box(0, 0, 0, w, d, 0.09, wd, 'wood'); u.box(0, h, 0, w + 0.1, d + 0.07, 0.07, wd, 'wood');
  for (let b = 0; b <= bays; b++) u.box(-w / 2 + b * bw, 0.09, 0, 0.045, d, h - 0.09, wd, 'wood');
  const BK = ['#b8483a', '#3f74ae', '#4a9462', '#a8783a', '#6e58a4', '#d0a04a', '#727c86'], sh = (h - 0.12) / n;
  for (let b = 0; b < bays; b++) for (let i = 0; i < n; i++) {
    const cx = -w / 2 + (b + 0.5) * bw, y = 0.09 + i * sh; if (i) u.box(cx, y - 0.03, 0, bw - 0.04, d - 0.02, 0.03, wd, 'wood');
    const q = (b * 5 + i * 3) % 7, W = bw - 0.1, top = sh - 0.09;
    if (o.deco !== false && q === 4) { const kx = cx + W * 0.2; if (i % 2) { u.lathe(kx, y, 0.02, [[0.05, 0], [0.09, 0.1], [0.05, 0.2], [0.06, 0.24]], ['#2f6fb0', '#c9a24a', '#e9e3d6'][b % 3], 'carpaint', 10); } else { u.box(kx, y, 0.06, 0.2, 0.02, 0.24, '#c9a24a', 'gold'); u.box(kx, y + 0.02, 0.072, 0.16, 0.01, 0.2, '#e8dcc0', 'paint'); } const w1 = W * 0.52; u.box(cx - W / 2 + w1 / 2, y, 0.03, w1, d * 0.62, top * 0.86, BK[(b + i) % 7], 'books'); continue; }
    const s1 = 0.38 + ((b * 3 + i) % 4) * 0.1, w1 = W * s1, w2 = W - w1 - (q === 2 ? 0.16 : 0.01);
    u.box(cx - W / 2 + w1 / 2, y, 0.03, w1, d * 0.64, top * (0.8 + (i % 3) * 0.07), BK[(b + i * 2) % 7], 'books'); u.box(cx - W / 2 + w1 + 0.005 + w2 / 2, y, 0.02, w2, d * 0.6, top * (0.74 + ((b + i) % 3) * 0.09), BK[(b * 2 + i + 3) % 7], 'books');
  }
  if (o.col !== false) u.col(0, 0, w, d); K.part('books'); return u;
}
// תמונה/שלט ממוסגר — מסגרת עבה סביב שלט קיים. face כמו K.sign
export function frame(K, x, y, z, w, h, face, c = '#5a3a22', m = 'wood', t = 0.07) { const u = unit(K, x, z, face); u.box(0, y - t, 0.0, w + t * 2, 0.06, t, c, m); u.box(0, y + h, 0, w + t * 2, 0.06, t, c, m); for (const e of [-1, 1]) u.box(e * (w / 2 + t / 2), y, 0, t, 0.06, h, c, m); }
// גביע מזהב: בסיס שיש, רגל, גביע פתוח, שתי ידיות מעוגלות
export function trophy(K, x, y, z, s = 1, o = {}) {
  const u = unit(K, x, z, o.yaw || 0, y), c = o.c || '#f0be3c', sg = o.seg || (s > 1.6 ? 20 : 8), k = s;
  u.lathe(0, 0, 0, s > 1.6 ? [[0.13 * k, 0], [0.13 * k, 0.05 * k], [0.11 * k, 0.055 * k], [0.11 * k, 0.09 * k], [0, 0.09 * k]] : [[0.12 * k, 0], [0.11 * k, 0.09 * k], [0, 0.09 * k]], o.base || '#2a2422', 'marble', sg);
  u.lathe(0, 0.09 * k, 0, (s > 1.6 ? [[0.085, 0], [0.07, 0.02], [0.022, 0.05], [0.02, 0.12], [0.04, 0.14], [0.022, 0.16], [0.09, 0.21], [0.13, 0.29], [0.145, 0.4], [0.155, 0.41], [0.14, 0.41], [0.12, 0.3], [0, 0.25]] : [[0.08, 0], [0.024, 0.05], [0.024, 0.16], [0.1, 0.22], [0.145, 0.4], [0.12, 0.4], [0, 0.26]]).map(([r, h]) => [r * k, h * k]), c, 'gold', sg);
  for (const e of [-1, 1]) u.tube([[e * 0.14 * k, 0.45 * k, 0], [e * 0.215 * k, 0.45 * k, 0], [e * 0.225 * k, 0.37 * k, 0], [e * 0.12 * k, 0.29 * k, 0]], 0.013 * k, c, 'gold', s > 1.6 ? 7 : 3, { caps: false });
  if (o.star) u.box(0, 0.36 * k, -0.137 * k, 0.09 * k, 0.012 * k, 0.09 * k, '#fff0b8', 'gold');
}
// ויטרינה: בסיס עץ, משטח בד, גב, מדף זכוכית, עמודי פליז וכיסוי; הזכוכית — K.glassPane. הפנים ל-‎-lz
export function vitrine(K, x, z, w, yaw, n, o = {}) {
  const u = unit(K, x, z, yaw), d = 0.62, wd = o.wood || '#3c2618';
  u.box(0, 0, 0, w, d, 0.08, '#17110c', 'wood'); u.box(0, 0.08, 0, w, d - 0.05, 0.62, wd, 'wood'); u.box(0, 0.7, 0, w + 0.06, d + 0.05, 0.05, wd, 'wood'); u.box(0, 0.75, 0, w - 0.08, d - 0.1, 0.012, '#1c3a66', 'carpet');
  const N = Math.max(2, Math.round(w / 1.1)); for (let i = 0; i < N; i++) { const lx = -w / 2 + (i + 0.5) * w / N; u.box(lx, 0.14, -(d - 0.05) / 2 - 0.008, w / N - 0.08, 0.016, 0.5, '#4c3120', 'wood'); u.box(lx + (w / N) * 0.36, 0.36, -(d - 0.05) / 2 - 0.025, 0.02, 0.02, 0.12, '#d9b04a', 'gold'); }
  u.box(0, 0.76, d / 2 - 0.03, w - 0.04, 0.02, 1.3, '#23344a', 'fabric'); for (const e of [-1, 1]) for (const f of [-1, 1]) u.box(e * (w / 2 - 0.02), 0.75, f * (d / 2 - 0.02), 0.03, 0.03, 1.32, '#d9b04a', 'gold');
  u.box(0, 2.07, 0, w + 0.04, d + 0.03, 0.09, wd, 'wood'); u.box(0, 2.045, -0.1, w - 0.2, 0.06, 0.02, '#fff1cf', 'glow'); u.box(0, 1.38, 0.05, w - 0.08, d - 0.2, 0.012, '#a9c9d4', 'glass');
  { const [px, pz] = u.w(0, -d / 2 + 0.01); K.glassPane(px, 0.76, pz, w - 0.06, 1.3, yaw); }
  for (let i = 0; i < n; i++) { const lx = -w / 2 + (i + 0.5) * (w / n), [px, pz] = u.w(lx, -0.02); trophy(K, px, 0.765, pz, 1.05 + (i % 3) * 0.12, { c: ['#f0be3c', '#cfd5da', '#c98a4e'][i % 3 === 0 ? 0 : i % 4 === 1 ? 1 : i % 4 === 3 ? 2 : 0], yaw }); if (i % 2 === 0) { const [qx, qz] = u.w(lx, 0.05); trophy(K, qx, 1.395, qz, 0.85 + (i % 4) * 0.05, { c: i % 4 ? '#cfd5da' : '#f0be3c', yaw }); } else { u.lathe(lx, 1.62, 0.08, [[0, -0.02], [0.13, -0.018], [0.13, 0.012], [0, 0.014]], i % 4 === 1 ? '#f0be3c' : '#c98a4e', 'gold', 12, 'z'); } }
  const [lx2, lz2] = u.w(0, -0.8); K.light(lx2, 2.4, lz2, { w: w * 0.8, d: 0.2, I: 0.45, r: 3 }); u.col(0, 0, w, d); return u;
}
// קיר חלונות בחזית המטה (z קבוע, מ-a עד b): עמודים, אדן, זכוכית, אור יום ומעקה. הקיר עצמו פתוח; ההתנגשות נשמרת
export function windowWall(K, a, b, z, { sill = 0, h = 3.6, every = 2.6, frame: fc = '#4a5158', sun = 0.55, depth = 4.5, wood = null, inward = 1 } = {}) {
  const u = unit(K, 0, z, 0), n = Math.max(1, Math.round((b - a) / every)), i1 = inward;
  if (sill > 0) { u.box((a + b) / 2, 0, i1 * 0.06, b - a, 0.16, sill - 0.05, wood || '#dfe3e6', wood ? 'wood' : 'plaster'); u.box((a + b) / 2, sill - 0.05, i1 * 0.14, b - a, 0.36, 0.05, wood || '#eef0f1', wood ? 'wood' : 'marble'); }
  for (let i = 0; i <= n; i++) u.box(a + (b - a) * i / n, sill, 0, 0.08, 0.14, h - sill, fc, 'metal');
  u.box((a + b) / 2, h - 0.09, 0, b - a, 0.14, 0.09, fc, 'metal'); u.box((a + b) / 2, sill, 0, b - a, 0.14, 0.07, fc, 'metal');
  K.glassPane((a + b) / 2, sill, z, b - a, h - sill, 0); K.col.seg(a, z, b, z, 0.14); K.day(a, z, b, z, 0, inward, { depth, sun, len: Math.max(1.2, (h - sill) * 0.75), sill: sill * 0.7, I: 0.7 });
  if (!sill) { for (const yy of [0.5, 1.0]) u.tube([[a, yy, i1 * 0.14], [b, yy, i1 * 0.14]], 0.02, '#c9ced2', 'chrome', 5, { caps: false }); }
}
// קו הרקיע של העיר מחלונות המטה: בניינים רחוקים עם חלונות (נדלקים בלילה), וגגות. הגובה — מהרחוב (0), בלי קשר לקומה
export function skyline(K, x0, x1, z, dir = -1, n = 26, axis = 'x') {
  if (ext(K).cur.cache) return;
  const G = ext(K).cur.G, FC = ['#d9c7a4', '#cbd2d6', '#e6d8bd', '#b9c3c9', '#cdb890', '#a9b7c0'];
  for (let i = 0; i < n; i++) { const t = (i * 0.618) % 1, a = x0 + (x1 - x0) * t, q = z + dir * (34 + ((i * 7) % 11) * 9), x = axis === 'x' ? a : q, zz = axis === 'x' ? q : a, w = 9 + (i * 5) % 9, h = 16 + ((i * 13) % 17) * 2.6, n0 = G.count; G.box(x, 0, zz, w, w * 0.8, h, 0, cl(FC[i % 6]), P0); markKind(G, n0, SURF.facade); const n1 = G.count; G.box(x, h, zz, w * 0.96, w * 0.76, 0.6, 0, cl('#8d8a80'), P0); markKind(G, n1, SURF.asphalt); }
}
// מנורת תליה (לשכה, ישיבות): כבל, אהיל פליז/שחור, נורה; עם אור אפוי
export function pendant(K, x, y, z, { r = 0.2, c = '#1d2126', m = 'metal', drop = 1, I = 0.5 } = {}) { const u = unit(K, x, z, 0, y); u.box(0, 0.16, 0, 0.012, 0.012, drop, '#17191c', 'rubber'); u.lathe(0, 0, 0, [[r, 0], [r * 0.86, r * 0.42], [r * 0.3, r * 0.8], [0.03, r]], c, m, 14); u.lathe(0, 0.005, 0, [[0, 0.02], [r * 0.93, 0]], '#fff0cc', 'glow', 14); K.light(x, y, z, { w: r * 2, d: r * 2, I, r: 5 }); }
// גוף תאורה שקוע (ספוט) בתקרה
export function downlight(K, x, y, z, I = 0.42, c = '#fff1d6', w = 0.24) { K.box(x, y - 0.02, z, w, w, 0.02, c, { glow: true }); if (I) K.light(x, y, z, { w, d: w, I, r: 5 }); }
// מנורת אולם גבוהה (high-bay): מחזיר אור מתכת, נורה, שרשרת
export function highbay(K, x, y, z, top) { const u = unit(K, x, z, 0, y); u.lathe(0, 0, 0, [[0.42, 0], [0.36, 0.14], [0.16, 0.3], [0.13, 0.46], [0, 0.47]], '#8b939a', 'metal', 12); u.lathe(0, 0.01, 0, [[0, 0.03], [0.4, 0]], '#fff7e2', 'glow', 12); u.box(0, 0.46, 0, 0.02, 0.02, Math.max(0.1, top - y - 0.46), '#3a4046', 'metal'); }
// ספל, מכונת קפה, מקרר, מיקרוגל
export function mug(u, lx, y, lz, c = '#f2f2ee') { u.lathe(lx, y, lz, [[0.034, 0], [0.04, 0.09], [0.034, 0.09], [0.03, 0.02, '#3a2417'], [0, 0.02]], c, 'carpaint', 7); u.tube([[lx + 0.038, y + 0.075, lz], [lx + 0.07, y + 0.06, lz], [lx + 0.038, y + 0.025, lz]], 0.007, c, 'carpaint', 4); }
export function coffeeMachine(u, lx, y, lz, yawL = 0) { u.rbox(lx, y, lz, 0.42, 0.46, 0.12, '#23272b', 'metal', 0.03, 0, yawL); u.rbox(lx, y + 0.12, lz + 0.11, 0.42, 0.22, 0.28, '#b9c0c5', 'chrome', 0.03); u.rbox(lx, y + 0.38, lz, 0.44, 0.46, 0.15, '#b3261e', 'carpaint', 0.04); for (const e of [-0.1, 0.1]) { u.rod(lx + e, y + 0.28, lz - 0.08, 0.03, 0.035, 0.1, '#30353a', 'chrome', 8); u.box(lx + e, y + 0.3, lz - 0.2, 0.03, 0.14, 0.03, '#17191c', 'rubber'); } u.box(lx, y + 0.43, lz - 0.232, 0.16, 0.01, 0.06, '#8fe0ff', 'glow'); mug(u, lx + 0.1, y + 0.12, lz - 0.1); }
export function fridge(u, lx, lz, h = 1.9, c = '#d6dbdf') { u.rbox(lx, 0.05, lz, 0.78, 0.7, h - 0.05, c, 'metal', 0.03); u.box(lx, h * 0.62, lz - 0.352, 0.76, 0.006, 0.012, '#4a5056', 'rubber'); for (const [y, q] of [[h * 0.66, 0.42], [h * 0.3, 0.5]]) u.tube([[lx - 0.3, y, lz - 0.36], [lx - 0.3, y + 0.02, lz - 0.41], [lx - 0.3, y + q - 0.02, lz - 0.41], [lx - 0.3, y + q, lz - 0.36]], 0.014, '#eef1f3', 'chrome', 5); u.col(lx, lz, 0.8, 0.8); u.shade(lx, lz, 0.9, 0.7); }
// מסך שטוח על רגל / על שולחן: מסגרת, תוכן (פסים צבעוניים זוהרים). הפנים ל-‎+lz כש-dir=1
export function monitor(u, lx, y, lz, w = 0.56, dir = 1, th = 0) {
  const h = w * 0.58, f = lz + dir * 0.016, X = (a) => lx + a * dir, q = (x0, y0, x1, y1, c, e = 0.001) => u.quad([X(x0), y + 0.13 + y0, f + dir * e], [X(x1), y + 0.13 + y0, f + dir * e], [X(x1), y + 0.13 + y1, f + dir * e], [X(x0), y + 0.13 + y1, f + dir * e], c, 'glow');
  u.box(lx, y, lz, w * 0.42, 0.18, 0.012, '#17191c', 'metal'); u.box(lx, y, lz - dir * 0.02, 0.05, 0.025, 0.2, '#17191c', 'metal'); u.box(lx, y + 0.13, lz, w, 0.03, h, '#15171a', 'rubber');
  const a = w / 2 - 0.015, T = [['#0b2233', '#2f7fe0', '#f5b700', '#38e0a0'], ['#101a26', '#38e0a0', '#9fd3ea', '#2f7fe0'], ['#122c22', '#f5b700', '#38e0a0', '#e9f2f6']][Math.abs(th) % 3];
  q(-a, 0.015, a, h - 0.015, T[0]); q(-a, h - 0.05, a, h - 0.015, T[1], 0.002); q(-a * 0.9, h * 0.52, -a * 0.1, h * 0.74, T[2], 0.002); q(a * 0.05, h * 0.3, a * 0.9, h * 0.74, '#1f4a66', 0.002); for (let i = 0; i < 3; i++) q(-a * 0.9, h * (0.14 + i * 0.11), -a * (0.1 + 0.2 * ((i + th) % 3)), h * (0.19 + i * 0.11), T[1 + (i % 3)], 0.002); q(a * 0.15, h * 0.36, a * 0.3, h * 0.55, T[3], 0.003); q(a * 0.4, h * 0.36, a * 0.55, h * 0.66, T[2], 0.003); q(a * 0.65, h * 0.36, a * 0.8, h * 0.48, T[1], 0.003);
}
// מסוק: גוף מעוגל עם חופה, בום, סנפיר, רוטור זנב, מגלשיים. מחזיר את u
export function helicopter(K, x, z, yaw, c = '#2f7fe0', s = 1) {
  const u = unit(K, x, z, yaw), R = (lz, y, rx, ry) => Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * 6.28319; return u.p(Math.cos(a) * rx * s, (y + Math.sin(a) * ry * (Math.sin(a) < 0 ? 0.92 : 1)) * s, lz * s); }), LF = (r, cc, m, o) => loft(u.G, r, cc, m, o);
  LF([R(-2.5, 1.25, 0.05, 0.05), R(-2.3, 1.27, 0.42, 0.4), R(-1.85, 1.35, 0.74, 0.68), R(-1.2, 1.45, 0.9, 0.85)], '#1c2c38', 'glass'); LF([R(-1.2, 1.45, 0.92, 0.87), R(-0.4, 1.5, 0.98, 0.95), R(0.7, 1.52, 0.94, 0.92), R(1.5, 1.6, 0.62, 0.62), R(2.1, 1.7, 0.3, 0.32), R(5.2, 1.95, 0.13, 0.16)], c, 'carpaint', { b: true });
  LF([R(-0.42, 1.18, 0.995, 0.16), R(0.7, 1.2, 0.965, 0.16)], '#f5b700', 'carpaint'); // פס
  for (const e of [-1, 1]) { u.rbox(e * 0.93 * s, 1.45 * s, -0.35 * s, 0.1 * s, 0.8 * s, 0.62 * s, '#1c2c38', 'glass', 0.06); u.rbox(e * 0.9 * s, 1.5 * s, 0.55 * s, 0.1 * s, 0.5 * s, 0.5 * s, '#1c2c38', 'glass', 0.05); u.tube([[e * 1.05, 0.12, -1.9], [e * 1.05, 0.05, -1.6], [e * 1.05, 0.05, 1.5]].map((q) => q.map((v) => v * s)), 0.045 * s, '#2a2e33', 'metal', 6); for (const zz of [-0.8, 0.8]) u.tube([[e * 1.05 * s, 0.05 * s, zz * s], [e * 0.55 * s, 0.75 * s, zz * s]], 0.035 * s, '#2a2e33', 'metal', 5); }
  u.rbox(0, 2.35 * s, 0.25 * s, 0.6 * s, 1.5 * s, 0.32 * s, c, 'carpaint', 0.12); u.rod(0, 2.6 * s, 0, 0.07 * s, 0.05 * s, 0.4 * s, '#30353a', 'metal', 8);
  u.quad([0, 1.9 * s, 4.7 * s], [0, 1.9 * s, 5.4 * s], [0, 3.0 * s, 5.75 * s], [0, 3.0 * s, 5.35 * s], '#f5b700', 'carpaint', true); u.box(0, 1.92 * s, 4.4 * s, 1.5 * s, 0.35 * s, 0.05 * s, c, 'carpaint'); u.lathe(0.12 * s, 2.35 * s, 5.35 * s, [[0.52 * s, 0], [0.52 * s, 0.015], [0, 0.015]], '#3a4046', 'glass', 12, 'x');
  for (const e of [-0.45, 0.45]) u.ell(e * s, 0.86 * s, -2.05 * s, 0.09 * s, 0.09 * s, 0.09 * s, '#fff6df', 'glow', 6, 3); return u;
}
export { THREE, SURF, cl as colorOf };
