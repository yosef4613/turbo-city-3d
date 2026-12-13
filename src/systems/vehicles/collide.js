// כלי רכב — התנגשויות: רכב (מלבן מסובב) מול מצולעי הבניינים (world.json, או הקופסאות של city.collidersNear),
// ורכב מול רכב (SAT בין שני מלבנים). פתרון: הזזה החוצה + מתקף עם מקדם הקפצה וחיכוך, כולל סיבוב (מכה בפינה מסובבת).
import * as THREE from 'three';

const CELL = 64;
const _d = new THREE.Vector3(), _n = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _qi = new THREE.Quaternion();

// ---------- אינדקס סטטי של מצולעים ----------
export function createStatic() {
  const polys = []; // {pts:Float64Array [x,z,...], minX,maxX,minZ,maxZ, h, base, id, kind}
  const grid = new Map();
  const key = (i, j) => i * 73856 + j;
  function add(pts, h, id, kind = 'building', base = 0) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const a = new Float64Array(pts.length * 2);
    pts.forEach(([x, z], i) => { a[i * 2] = x; a[i * 2 + 1] = z; if (x < minX) minX = x; if (x > maxX) maxX = x; if (z < minZ) minZ = z; if (z > maxZ) maxZ = z; });
    const P = { pts: a, minX, maxX, minZ, maxZ, h, base, top: base + h, id, kind, _mk: 0 };
    const idx = polys.push(P) - 1;
    for (let i = Math.floor(minX / CELL); i <= Math.floor(maxX / CELL); i++) for (let j = Math.floor(minZ / CELL); j <= Math.floor(maxZ / CELL); j++) {
      const k = key(i, j);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(idx);
    }
    return P;
  }
  // r6-cpu: סימון "כבר נבדק" בתוך המצולע (מונה) — במקום Set שמתרוקן בכל קריאה (לכל רכב בכל צעד) ומקצה מחדש
  let mark = 0;
  function near(minX, maxX, minZ, maxZ, out) {
    out.length = 0;
    mark++;
    for (let i = Math.floor(minX / CELL); i <= Math.floor(maxX / CELL); i++) for (let j = Math.floor(minZ / CELL); j <= Math.floor(maxZ / CELL); j++) {
      const l = grid.get(key(i, j));
      if (!l) continue;
      for (let k = 0; k < l.length; k++) {
        const P = polys[l[k]];
        if (P._mk === mark) continue;
        P._mk = mark;
        if (P.maxX < minX || P.minX > maxX || P.maxZ < minZ || P.minZ > maxZ) continue;
        out.push(P);
      }
    }
    return out;
  }
  // growth (מוסך טורבו גדל): הסרת מצולעים לפי id — המצולע נשאר במערך אבל "מחוץ לעולם" (near מדלג עליו)
  function remove(id) {
    let n = 0;
    for (const P of polys) if (P.id === id && P.minX !== Infinity) { P.minX = Infinity; P.maxX = -Infinity; P.minZ = Infinity; P.maxZ = -Infinity; n++; }
    return n;
  }
  return { add, remove, near, count: () => polys.length, clear() { polys.length = 0; grid.clear(); } };
}

function inPoly(x, z, a) {
  let inside = false;
  const n = a.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = a[i * 2], zi = a[i * 2 + 1], xj = a[j * 2], zj = a[j * 2 + 1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-9) + xi) inside = !inside;
  }
  return inside;
}
// הנקודה הקרובה על שפת המצולע
function nearestEdge(x, z, a, out) {
  const n = a.length / 2;
  let best = Infinity;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ax = a[j * 2], az = a[j * 2 + 1], bx = a[i * 2], bz = a[i * 2 + 1];
    const dx = bx - ax, dz = bz - az;
    const L = dx * dx + dz * dz || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L));
    const qx = ax + dx * t, qz = az + dz * t;
    const d = (x - qx) ** 2 + (z - qz) ** 2;
    if (d < best) { best = d; out[0] = qx; out[1] = qz; out[2] = -dz; out[3] = dx; }
  }
  return Math.sqrt(best);
}

// נקודות המתאר של הרכב (במישור XZ): פינות + לאורך הצדדים
export function outline(v) {
  const info = v.info;
  const hw = info.w * 0.5, hl = info.len * 0.5;
  const pts = [];
  const nL = Math.max(2, Math.ceil(info.len / 1.3));
  for (let i = 0; i <= nL; i++) { const z = -hl + (2 * hl * i) / nL; pts.push([hw, z], [-hw, z]); }
  const nW = Math.max(1, Math.ceil(info.w / 1.2));
  for (let i = 1; i < nW; i++) { const x = -hw + (2 * hw * i) / nW; pts.push([x, -hl], [x, hl]); }
  // מעט עיגול בפינות הקדמיות
  pts[0] = [hw * 0.9, -hl]; pts[1] = [-hw * 0.9, -hl];
  return pts;
}

// פתרון מגע: n — כיוון ההזזה של הרכב (מהמכשול החוצה), depth, נקודה
function resolveStatic(v, px, pz, nx, nz, depth, E, kind, id) {
  const s = v.ph;
  const slop = 0.005;
  v.p.x += nx * Math.max(0, depth - slop);
  v.p.z += nz * Math.max(0, depth - slop);
  _d.set(px - v.p.x, 0, pz - v.p.z);
  _n.set(nx, 0, nz);
  _a.crossVectors(v.w, _d).add(v.vel);
  const vn = _a.dot(_n);
  if (vn >= 0) return 0;
  const e = 0.18;
  // מסה אפקטיבית עם סיבוב
  _b.crossVectors(_d, _n);
  _qi.copy(v.q).invert();
  _b.applyQuaternion(_qi);
  _b.set(_b.x * s.invI[0], _b.y * s.invI[1], _b.z * s.invI[2]).applyQuaternion(v.q);
  const ang = _a.crossVectors(_b, _d).dot(_n);
  const j = (-(1 + e) * vn) / (1 / s.m + ang);
  // חיכוך משיק
  const vel = _a.crossVectors(v.w, _d).add(v.vel);
  const tx = vel.x - vn * nx, tz = vel.z - vn * nz;
  const tl = Math.hypot(tx, tz);
  const jt = tl > 1e-4 ? Math.min(j * 0.35, (tl * s.m) * 0.5) : 0;
  const ix = nx * j - (tl > 1e-4 ? (tx / tl) * jt : 0), iz = nz * j - (tl > 1e-4 ? (tz / tl) * jt : 0);
  applyImpulse(v, ix, 0, iz, _d);
  const dv = j / s.m;
  E.hit(v, kind, null, dv, px, pz, { x: -nx, z: -nz }, id);
  return dv;
}

export function applyImpulse(v, ix, iy, iz, r) {
  const s = v.ph;
  v.vel.x += ix / s.m; v.vel.y += iy / s.m; v.vel.z += iz / s.m;
  if (v.tier === 'simple') { v.speed = v.vel.x * Math.sin(v.heading) - v.vel.z * Math.cos(v.heading); return; }
  _b.set(ix, iy, iz);
  _a.crossVectors(r, _b);
  _qi.copy(v.q).invert();
  _a.applyQuaternion(_qi);
  _a.set(_a.x * s.invI[0], _a.y * s.invI[1] * 0.75, _a.z * s.invI[2]).applyQuaternion(v.q);
  v.w.add(_a);
}

const _near = [];
const _q4 = [0, 0, 0, 0];
// רכב מול הסטטי
export function collideStatic(v, statics, E, extra) {
  const info = v.info;
  const yaw = v.heading;
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  // מרכז המלבן: ראשית הרכב (לא מרכז המסה)
  const s = v.ph;
  const fx = sn, fz = -cs; // קדימה
  const ox = v.p.x + fx * s.comZ, oz = v.p.z + fz * s.comZ;
  const hw = info.w * 0.5, hl = info.len * 0.5;
  const R = Math.hypot(hw, hl) + 0.5;
  const list = statics.near(ox - R, ox + R, oz - R, oz + R, _near);
  if (extra) for (const P of extra) list.push(P);
  if (!list.length) return 0;
  const yb = v.p.y - s.comY;
  let maxDv = 0;
  const pts = v._outline || (v._outline = outline(v));
  for (const P of list) {
    if (yb > P.top - 0.3 || yb + info.h < P.base - 3) continue;
    // 1) נקודות הרכב בתוך המצולע
    // r3-perf-cpu: "הטוב ביותר" במשתנים (לא אובייקט לכל נקודה) ולולאה באינדקס (בלי פירוק [lx, lz] דרך איטרטור)
    let bd = -1, bx = 0, bz = 0, bnx = 0, bnz = 0;
    for (let k = 0; k < pts.length; k++) {
      const pk = pts[k], lx = pk[0], lz = pk[1];
      // מקומי → עולם: ימין = (cos h, sin h), אחורה = (-sin h, cos h)
      const wx = ox + lx * cs - lz * sn, wz = oz + lx * sn + lz * cs;
      if (wx < P.minX || wx > P.maxX || wz < P.minZ || wz > P.maxZ) continue;
      if (!inPoly(wx, wz, P.pts)) continue;
      const d = nearestEdge(wx, wz, P.pts, _q4);
      if (bd < 0 || d > bd) { bd = d; bx = wx; bz = wz; bnx = _q4[0] - wx; bnz = _q4[1] - wz; }
    }
    // 2) פינות המצולע בתוך הרכב
    const n = P.pts.length / 2;
    for (let i = 0; i < n; i++) {
      const wx = P.pts[i * 2], wz = P.pts[i * 2 + 1];
      const dx = wx - ox, dz = wz - oz;
      const lx = dx * cs + dz * sn, lz = -dx * sn + dz * cs;
      if (Math.abs(lx) >= hw || Math.abs(lz) >= hl) continue;
      const px = hw - Math.abs(lx), pz = hl - Math.abs(lz);
      let nx, nz, d;
      if (px < pz) { d = px; const sx = -Math.sign(lx) || 1; nx = sx * cs; nz = sx * sn; }
      else { d = pz; const sz = -Math.sign(lz) || 1; nx = -sz * sn; nz = sz * cs; }
      if (bd < 0 || d > bd) { bd = d; bx = wx; bz = wz; bnx = nx * d; bnz = nz * d; }
    }
    if (bd > 1e-4) {
      const l = Math.hypot(bnx, bnz) || 1;
      const dv = resolveStatic(v, bx, bz, bnx / l, bnz / l, bd, E, P.kind === 'building' ? 'building' : P.kind, P.id);
      if (dv > maxDv) maxDv = dv;
    }
  }
  return maxDv;
}

// ---------- רכב מול רכב ----------
function corners(v) {
  const info = v.info, s = v.ph;
  const cs = Math.cos(v.heading), sn = Math.sin(v.heading);
  const ox = v.p.x + sn * s.comZ, oz = v.p.z - cs * s.comZ;
  return { ox, oz, cs, sn, hw: info.w * 0.5, hl: info.len * 0.5 };
}

function penetrate(A, ca, cb, out) {
  // נקודות של A בתוך המלבן של B → כיוון ההזזה של A
  const pts = A._outline || (A._outline = outline(A));
  let best = null;
  for (const [lx, lz] of pts) {
    const wx = ca.ox + lx * ca.cs - lz * ca.sn, wz = ca.oz + lx * ca.sn + lz * ca.cs;
    const dx = wx - cb.ox, dz = wz - cb.oz;
    const bx = dx * cb.cs + dz * cb.sn, bz = -dx * cb.sn + dz * cb.cs;
    if (Math.abs(bx) >= cb.hw || Math.abs(bz) >= cb.hl) continue;
    const px = cb.hw - Math.abs(bx), pz = cb.hl - Math.abs(bz);
    let nx, nz, d;
    if (px < pz) { d = px; const sx = Math.sign(bx) || 1; nx = sx * cb.cs; nz = sx * cb.sn; }
    else { d = pz; const sz = Math.sign(bz) || 1; nx = -sz * cb.sn; nz = sz * cb.cs; }
    if (!best || d > best.d) best = { d, x: wx, z: wz, nx, nz };
  }
  if (best) Object.assign(out, best);
  return !!best;
}

const _pa = {}, _pb = {};
export function collidePair(A, B, E) {
  const ya = A.p.y - A.ph.comY, yb = B.p.y - B.ph.comY;
  if (ya > yb + B.info.h || yb > ya + A.info.h) return 0;
  const ca = corners(A), cb = corners(B);
  const ha = penetrate(A, ca, cb, _pa), hb = penetrate(B, cb, ca, _pb);
  if (!ha && !hb) return 0;
  // n: כיוון ההזזה של A
  let nx, nz, d, px, pz;
  if (ha && (!hb || _pa.d >= _pb.d)) { nx = _pa.nx; nz = _pa.nz; d = _pa.d; px = _pa.x; pz = _pa.z; }
  else { nx = -_pb.nx; nz = -_pb.nz; d = _pb.d; px = _pb.x; pz = _pb.z; }
  const ma = A.ph.m, mb = B.ph.m;
  const fa = mb / (ma + mb), fb = ma / (ma + mb);
  A.p.x += nx * d * fa; A.p.z += nz * d * fa;
  B.p.x -= nx * d * fb; B.p.z -= nz * d * fb;
  const ra = _a.set(px - A.p.x, 0, pz - A.p.z).clone();
  const rb = _b.set(px - B.p.x, 0, pz - B.p.z).clone();
  const va = new THREE.Vector3().crossVectors(A.w, ra).add(A.vel);
  const vb = new THREE.Vector3().crossVectors(B.w, rb).add(B.vel);
  const vn = (va.x - vb.x) * nx + (va.z - vb.z) * nz;
  if (vn >= 0) return 0;
  const e = 0.25;
  const j = (-(1 + e) * vn) / (1 / ma + 1 / mb) * 0.9;
  applyImpulse(A, nx * j, 0, nz * j, ra);
  applyImpulse(B, -nx * j, 0, -nz * j, rb);
  const dva = j / ma, dvb = j / mb;
  E.hit(A, 'vehicle', B.id, dva, px, pz, { x: -nx, z: -nz });
  E.hit(B, 'vehicle', A.id, dvb, px, pz, { x: nx, z: nz });
  return Math.max(dva, dvb);
}
