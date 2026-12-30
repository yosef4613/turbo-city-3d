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
  // r6-moored: מצולע שנדלק ונכבה (סירות חונות ורציפים — רק כשהשחקן שט): "מחוץ לעולם" בלי להסיר ובלי לגדול
  function toggle(P, on) {
    if (on === (P.minX !== Infinity)) return;
    if (!on) { P._bb = [P.minX, P.maxX, P.minZ, P.maxZ]; P.minX = P.minZ = Infinity; P.maxX = P.maxZ = -Infinity; } else [P.minX, P.maxX, P.minZ, P.maxZ] = P._bb;
  }
  const all = () => polys.filter((P) => P.minX !== Infinity); // לבדיקות (tests/city/clear_roads.mjs)
  return { add, remove, toggle, near, all, count: () => polys.length, clear() { polys.length = 0; grid.clear(); } };
}

// קטע מעקה (seg מ-city/bridges, city/roads: [x0, z0, x1, z1, חצי עובי, קצה פתוח בהתחלה, קצה פתוח בסוף]) → מלבן לאורך המעקה.
// skip — ביטים של פאות פנימיות (התפר בין קטע לקטע): אף פעם לא דוחפות. קודם המעקה היה שרשרת של קופסאות מיושרות לצירים —
// שפשוף קל (7°) נתקע ב"שן" של התפר ועצר את הרכב במקום מ-60 קמ"ש
export function railPoly(seg, base, top, id) {
  const [x0, z0, x1, z1, t, open0, open1] = seg;
  const L = Math.hypot(x1 - x0, z1 - z0) || 1, nx = (-(z1 - z0) / L) * t, nz = ((x1 - x0) / L) * t;
  const pts = new Float64Array([x0 - nx, z0 - nz, x1 - nx, z1 - nz, x1 + nx, z1 + nz, x0 + nx, z0 + nz]);
  const skip = (open0 ? 0 : 1) | (open1 ? 0 : 4); // פאה i: מהנקודה i-1 אל i
  return { pts, skip, minX: Math.min(pts[0], pts[2], pts[4], pts[6]), maxX: Math.max(pts[0], pts[2], pts[4], pts[6]), minZ: Math.min(pts[1], pts[3], pts[5], pts[7]), maxZ: Math.max(pts[1], pts[3], pts[5], pts[7]), h: top - base, base, top, id, kind: 'rail' };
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
// הנקודה הקרובה על שפת המצולע. (ux, uz) — כיוון התנועה (וקטור יחידה, או 0,0): פאה ש"מאחורי" המכשול — כזו שההזזה אליה היא
// בכיוון הנסיעה — לא נבחרת, כדי שרכב מהיר לא ייצא מהצד השני של מעקה דק. אין פאה אחרת — הקרובה, כרגיל
function nearestEdge(x, z, a, out, ux = 0, uz = 0, skip = 0) {
  const n = a.length / 2;
  let best = Infinity;
  for (let pass = ux || uz ? 0 : 1; pass < 2 && best === Infinity; pass++) for (let i = 0, j = n - 1; i < n; j = i++) {
    if (skip && skip & (1 << i)) continue;
    const ax = a[j * 2], az = a[j * 2 + 1], bx = a[i * 2], bz = a[i * 2 + 1];
    const dx = bx - ax, dz = bz - az;
    const L = dx * dx + dz * dz || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L));
    const qx = ax + dx * t, qz = az + dz * t;
    const d = (x - qx) ** 2 + (z - qz) ** 2;
    if (d >= best) continue;
    if (pass === 0 && (qx - x) * ux + (qz - z) * uz > 0.3 * Math.sqrt(d)) continue;
    best = d; out[0] = qx; out[1] = qz;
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
  // כלי שמחובר מאחור (vehicles.setTool — הטרקטור של החווה): רחב מהרכב ובולט מאחוריו; נקודות צפופות, כדי שגם עמוד דק ייתפס
  const T = v._tool;
  if (T) {
    for (let x = -T.hw; x <= T.hw + 1e-6; x += T.hw / 6) { pts.push([x, T.z1]); if (Math.abs(x) > hw) pts.push([x, T.z0]); }
    for (let z = T.z0 + 0.4; z < T.z1 - 0.1; z += 0.4) pts.push([T.hw, z], [-T.hw, z]);
  }
  return pts;
}

// סבב 4 (הקצאות): כיוון המכה ל-E.hit — אותם שני אובייקטים בכל פעם (נקרא מיד, לא נשמר); שדות עשרוניים מראש
const _dir = { x: 0.5, z: 0.5 }, _dir2 = { x: 0.5, z: 0.5 };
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
  v.scrape = 0.3; // נוגעים בקיר או במעקה: בלי תוספת האחיזה של הפנייה (physics.js), שהייתה מהדקת את הרכב אליו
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
  _dir.x = -nx; _dir.z = -nz;
  E.hit(v, kind, null, dv, px, pz, _dir, id);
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
  // תקרת סחרור אחרי מכה (~1.3 סיבובים בשנייה): רכב קל שנפגע בקצה מסתובב, לא "מאוורר"
  if (v.w.y > SPIN_MAX) v.w.y = SPIN_MAX; else if (v.w.y < -SPIN_MAX) v.w.y = -SPIN_MAX;
}
const SPIN_MAX = 8;

const _near = [];
const _q4 = new Float64Array(4);
// מועמדים למגע: [x, z, nx, nz, d] לכל אחד — כל הנקודות שחודרות, לא רק העמוקה ביותר
const _ct = new Float64Array(5 * 96);
let _cn = 0;
function pushContact(x, z, nx, nz, d) {
  if (_cn >= 96) return;
  const k = _cn++ * 5;
  _ct[k] = x; _ct[k + 1] = z; _ct[k + 2] = nx; _ct[k + 3] = nz; _ct[k + 4] = d;
}
// נקודת המגע: הכיוון של העמוקה ביותר, והמיקום — ממוצע (משוקלל בעומק) של כל הנקודות על אותה פאה. קודם נלקחה הנקודה הראשונה
// ברשימה — תמיד הפינה הימנית — וגם נגיחה ישרה לגמרי בקיר סובבה את הרכב (מכונית 19°, אופנוע 90°)
const _hit = { x: 0.5, z: 0.5, nx: 0.5, nz: 0.5, d: 0.5 };
const PATCH = 0.08; // מ' — נקודות שרדודות מהעמוקה ביותר עד כדי כך עדיין משתתפות במגע
function reduceContacts() {
  let best = -1, bd = 1e-4;
  for (let i = 0; i < _cn; i++) if (_ct[i * 5 + 4] > bd) { bd = _ct[i * 5 + 4]; best = i; }
  if (best < 0) return null;
  const nx = _ct[best * 5 + 2], nz = _ct[best * 5 + 3];
  let W = 0, x = 0, z = 0;
  for (let i = 0; i < _cn; i++) {
    const k = i * 5, w = _ct[k + 4] - bd + PATCH;
    if (w <= 0 || _ct[k + 2] * nx + _ct[k + 3] * nz < 0.98) continue;
    W += w; x += _ct[k] * w; z += _ct[k + 1] * w;
  }
  _hit.x = x / W; _hit.z = z / W; _hit.nx = nx; _hit.nz = nz; _hit.d = bd;
  return _hit;
}

// מלבן מסובב (מרכז, כיוון, חצי רוחב, חצי אורך) מול רשימת מצולעים — נוגע במשהו? yb — גובה הקרקע מתחתיו (הורדת רכב מהגרר: יש מקום מאחור?)
export function boxHits(list, cx, cz, h, hw, hl, yb, height = 1.6) {
  const cs = Math.cos(h), sn = Math.sin(h), nx = Math.max(2, Math.ceil((hw * 2) / 0.28)), nz = Math.max(2, Math.ceil((hl * 2) / 0.28));
  for (const P of list) {
    if (yb > P.top - 0.3 || yb + height < P.base - 3) continue;
    for (let i = 0; i < P.pts.length; i += 2) { const dx = P.pts[i] - cx, dz = P.pts[i + 1] - cz; if (Math.abs(dx * cs + dz * sn) < hw && Math.abs(-dx * sn + dz * cs) < hl) return P; }
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const lx = -hw + (2 * hw * i) / nx, lz = -hl + (2 * hl * j) / nz, x = cx + lx * cs - lz * sn, z = cz + lx * sn + lz * cs;
      if (x >= P.minX && x <= P.maxX && z >= P.minZ && z <= P.maxZ && inPoly(x, z, P.pts)) return P;
    }
  }
  return null;
}

const SWEEP = 0.35; // מ' — צעד התנועה המרבי בין בדיקות מול הסטטי (מעקה גשר: 0.3 מ' עובי; ב-200 קמ"ש הרכב זז 0.93 מ' בצעד)
// רכב מול הסטטי
export function collideStatic(v, statics, E, extra) {
  const info = v.info;
  const yaw = v.heading;
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  // מרכז המלבן: ראשית הרכב (לא מרכז המסה)
  const s = v.ph;
  const fx = sn, fz = -cs; // קדימה
  let ox = v.p.x + fx * s.comZ, oz = v.p.z + fz * s.comZ;
  const hw = info.w * 0.5, hl = info.len * 0.5;
  // הדרך שעברנו בצעד הזה (prevP — תחילת הצעד). הצבה (teleport) — לא נסיעה
  let mx = 0, mz = 0, step = 0;
  if (v.prevP) { mx = v.p.x - v.prevP.x; mz = v.p.z - v.prevP.z; step = Math.hypot(mx, mz); if (!(step > SWEEP && step < 4)) step = 0; }
  const R = (v._tool ? v._tool.r : Math.hypot(hw, hl)) + 0.5 + step;
  const list = statics.near(ox - R, ox + R, oz - R, oz + R, _near);
  // extra מכסה טווח גדול מהרכב (מטמון) — רק מה שבאמת בהישג הרכב בצעד הזה עובר לבדיקה היקרה (כל נקודות המתאר)
  if (extra) for (let i = 0; i < extra.length; i++) { const P = extra[i]; if (P.maxX >= ox - R && P.minX <= ox + R && P.maxZ >= oz - R && P.minZ <= oz + R) list.push(P); }
  if (!list.length) return 0;
  const yb = v.p.y - s.comY;
  const sp = Math.hypot(v.vel.x, v.vel.z);
  const ux = sp > 8 ? v.vel.x / sp : 0, uz = sp > 8 ? v.vel.z / sp : 0;
  let maxDv = 0;
  const pts = v._outline || (v._outline = outline(v));
  const nS = step ? Math.ceil(step / SWEEP) : 1;
  for (let is = nS - 1; is >= 0; is--) {
    // מהיר: בודקים גם במצבי הביניים של הצעד; המגע הראשון — שם הרכב נעצר (ולא "קופץ" מעל מעקה או קיר דק)
    const bk = is / nS, px0 = ox - mx * bk, pz0 = oz - mz * bk;
    let any = false;
    for (let li = 0; li < list.length; li++) {
      const P = list[li];
      if (yb > P.top - 0.3 || yb + info.h < P.base - 3) continue;
      const cx = any ? ox : px0, cz = any ? oz : pz0;
      _cn = 0;
      // 1) נקודות הרכב בתוך המצולע
      for (let k = 0; k < pts.length; k++) {
        const pk = pts[k], lx = pk[0], lz = pk[1];
        // מקומי → עולם: ימין = (cos h, sin h), אחורה = (-sin h, cos h)
        const wx = cx + lx * cs - lz * sn, wz = cz + lx * sn + lz * cs;
        if (wx < P.minX || wx > P.maxX || wz < P.minZ || wz > P.maxZ) continue;
        if (!inPoly(wx, wz, P.pts)) continue;
        const d = nearestEdge(wx, wz, P.pts, _q4, ux, uz, P.skip);
        if (d > 1e-4) pushContact(wx, wz, (_q4[0] - wx) / d, (_q4[1] - wz) / d, d);
      }
      // 2) פינות המצולע בתוך הרכב
      const n = P.pts.length / 2;
      for (let i = 0; i < n; i++) {
        // פינה של תפר פנימי במעקה — לא "עמוד" (0,3 בתחילת הקטע, 1,2 בסופו)
        if (P.skip && P.skip & (i === 0 || i === 3 ? 1 : 4)) continue;
        const wx = P.pts[i * 2], wz = P.pts[i * 2 + 1];
        const dx = wx - cx, dz = wz - cz;
        const lx = dx * cs + dz * sn, lz = -dx * sn + dz * cs;
        if (Math.abs(lx) >= hw || Math.abs(lz) >= hl) continue;
        const px = hw - Math.abs(lx), pz = hl - Math.abs(lz);
        if (px < pz) { const sx = -Math.sign(lx) || 1; pushContact(wx, wz, sx * cs, sx * sn, px); }
        else { const sz = -Math.sign(lz) || 1; pushContact(wx, wz, -sz * sn, sz * cs, pz); }
      }
      const h = reduceContacts();
      if (!h) continue;
      if (!any && is > 0) { v.p.x -= mx * bk; v.p.z -= mz * bk; }
      any = true;
      const dv = resolveStatic(v, h.x, h.z, h.nx, h.nz, h.d, E, P.kind, P.id);
      if (dv > maxDv) maxDv = dv;
      ox = v.p.x + fx * s.comZ; oz = v.p.z + fz * s.comZ;
    }
    if (any) break;
  }
  return maxDv;
}

// ---------- רכב מול רכב ----------
const _ca = { ox: 0.5, oz: 0.5, cs: 0.5, sn: 0.5, hw: 0.5, hl: 0.5 }, _cb = { ox: 0.5, oz: 0.5, cs: 0.5, sn: 0.5, hw: 0.5, hl: 0.5 };
function corners(v, o) {
  const info = v.info, s = v.ph;
  o.cs = Math.cos(v.heading); o.sn = Math.sin(v.heading);
  o.ox = v.p.x + o.sn * s.comZ; o.oz = v.p.z - o.cs * s.comZ; o.hw = info.w * 0.5; o.hl = info.len * 0.5;
  return o;
}

function penetrate(A, ca, cb, sign) {
  // נקודות של A בתוך המלבן של B → כיוון ההזזה של A (sign = ‎-1: הרשומה הפוכה, כשהנקודות הן של הרכב השני)
  const pts = A._outline || (A._outline = outline(A));
  for (let i = 0; i < pts.length; i++) {
    const lx = pts[i][0], lz = pts[i][1];
    const wx = ca.ox + lx * ca.cs - lz * ca.sn, wz = ca.oz + lx * ca.sn + lz * ca.cs;
    const dx = wx - cb.ox, dz = wz - cb.oz;
    const bx = dx * cb.cs + dz * cb.sn, bz = -dx * cb.sn + dz * cb.cs;
    if (Math.abs(bx) >= cb.hw || Math.abs(bz) >= cb.hl) continue;
    const px = cb.hw - Math.abs(bx), pz = cb.hl - Math.abs(bz);
    if (px < pz) { const sx = (Math.sign(bx) || 1) * sign; pushContact(wx, wz, sx * cb.cs, sx * cb.sn, px); }
    else { const sz = (Math.sign(bz) || 1) * sign; pushContact(wx, wz, -sz * cb.sn, sz * cb.cs, pz); }
  }
}

// המסה ההפוכה האפקטיבית בנקודת המגע בכיוון (nx, nz): קווית + סיבוב סביב הציר האנכי (כמו ב-applyImpulse)
function invMass(v, rx, rz, nx, nz) {
  if (v.tier === 'simple') return 1 / v.ph.m;
  const c = rz * nx - rx * nz;
  return 1 / v.ph.m + c * c * v.ph.invI[1] * 0.75;
}

const _ra = new THREE.Vector3(), _rb = new THREE.Vector3();
export function collidePair(A, B, E) {
  const ya = A.p.y - A.ph.comY, yb = B.p.y - B.ph.comY;
  if (ya > yb + B.info.h || yb > ya + A.info.h) return 0;
  const ca = corners(A, _ca), cb = corners(B, _cb);
  _cn = 0;
  penetrate(A, ca, cb, 1);
  penetrate(B, cb, ca, -1);
  const c = reduceContacts(); // n: כיוון ההזזה של A
  if (!c) return 0;
  const nx = c.nx, nz = c.nz, d = c.d, px = c.x, pz = c.z;
  const ma = A.ph.m, mb = B.ph.m;
  const fa = mb / (ma + mb), fb = ma / (ma + mb);
  A.p.x += nx * d * fa; A.p.z += nz * d * fa;
  B.p.x -= nx * d * fb; B.p.z -= nz * d * fb;
  const ra = _ra.set(px - A.p.x, 0, pz - A.p.z), rb = _rb.set(px - B.p.x, 0, pz - B.p.z);
  // המהירות היחסית בנקודת המגע (במישור)
  const rvx = A.vel.x + A.w.y * ra.z - B.vel.x - B.w.y * rb.z, rvz = A.vel.z - A.w.y * ra.x - B.vel.z + B.w.y * rb.x;
  const vn = rvx * nx + rvz * nz;
  if (vn >= 0) return 0;
  // r4 (ביקורת הנהיגה): המתקף לפי המסה האפקטיבית, כולל הסיבוב. קודם — כאילו כל מכה היא במרכז, ובנוסף הסתובבו: מכה בצד הוסיפה
  // אנרגיה, ואופנוע שמשאית פגעה בו ב-90 קמ"ש הסתחרר 8 סיבובים בשנייה ועף ב-200 קמ"ש
  const e = Math.min(0.15, Math.max(0, (-vn - 1) * 0.05)); // מגע איטי — בלי ניתור
  const j = (-(1 + e) * vn) / (invMass(A, ra.x, ra.z, nx, nz) + invMass(B, rb.x, rb.z, nx, nz));
  // חיכוך פח בפח: שפשוף צידי מאט, ומעביר לרכב השני חלק מהתנועה
  const tx = -nz, tz = nx, vt = rvx * tx + rvz * tz;
  const jt = Math.max(-0.25 * j, Math.min(0.25 * j, -vt / (invMass(A, ra.x, ra.z, tx, tz) + invMass(B, rb.x, rb.z, tx, tz))));
  const ix = nx * j + tx * jt, iz = nz * j + tz * jt;
  applyImpulse(A, ix, 0, iz, ra);
  applyImpulse(B, -ix, 0, -iz, rb);
  const dva = j / ma, dvb = j / mb;
  _dir.x = -nx; _dir.z = -nz; _dir2.x = nx; _dir2.z = nz;
  E.hit(A, 'vehicle', B.id, dva, px, pz, _dir);
  E.hit(B, 'vehicle', A.id, dvb, px, pz, _dir2);
  return Math.max(dva, dvb);
}
