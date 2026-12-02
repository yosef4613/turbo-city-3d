// התפאורה: פנסי רחוב (Instanced, ראש זוהר; שלולית האור — בשיידר הקרקע, lamps.js), רמזורים (מצבים מ-traffic), שלטי חוצות ושלטי חנויות
// (אטלס קנבס, מאירים בלילה), ספסלים, פחים, ברזי כיבוי ותמרורי עצור — וכולם נשברים (city:prop-broken).
import * as THREE from 'three';
import { Geo, col, hash1 } from './geo.js';
import { K, U } from './materials.js';
import { buildLampField, setLampColors as setLampTint, LAMP_SODIUM, LAMP_LED, LAMP_MAST, LAMP_SLOTS } from './lamps.js';
import { CURB_H } from './roads.js';

const rot = (x, z) => [-z, x];
const CELL = 40;

// בונה BufferGeometry ממקום מקומי (Geo) — לאינסטנסים
function geoOf(fn) { const g = new Geo(); fn(g); return g.build(); }



// מופעים "לפי מרחק": שומרים את כל המטריצות, ומציירים רק את אלה שקרובים למצלמה (מתעדכן כשהמצלמה זזה)
class NearMesh {
  constructor(geo, mat, n, radius) {
    this.geometry = geo; this.n = n; this.R = radius;
    this.mats = new Float32Array(n * 16); this.cols = null;
    this.px = new Float32Array(n); this.pz = new Float32Array(n);
    this.mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.userData.tcShadowSet = true; // render לא ידליק צל — אנחנו קובעים
    this.dirty = true; this.cx = 1e9; this.cz = 1e9;
    const self = this;
    this.instanceMatrix = { set needsUpdate(v) { if (v) self.dirty = true; } };
    this.instanceColor = { set needsUpdate(v) { if (v) self.dirty = true; } };
  }
  set castShadow(v) { this.mesh.castShadow = v; }
  set receiveShadow(v) { this.mesh.receiveShadow = v; }
  set count(v) { void v; }
  setMatrixAt(i, M) { M.toArray(this.mats, i * 16); this.px[i] = M.elements[12]; this.pz[i] = M.elements[14]; this.dirty = true; }
  getMatrixAt(i, M) { return M.fromArray(this.mats, i * 16); }
  setColorAt(i, c) { if (!this.cols) this.cols = new Float32Array(this.n * 3); c.toArray(this.cols, i * 3); this.dirty = true; }
  refresh(cx, cz, R = this.R) {
    if (!this.dirty && Math.abs(cx - this.cx) + Math.abs(cz - this.cz) < 30) return;
    this.dirty = false; this.cx = cx; this.cz = cz;
    const m = this.mesh, A = m.instanceMatrix.array;
    if (this.cols && !m.instanceColor) m.setColorAt(0, new THREE.Color());
    const C = m.instanceColor ? m.instanceColor.array : null;
    let k = 0;
    const R2 = R * R;
    for (let i = 0; i < this.n; i++) {
      const dx = this.px[i] - cx, dz = this.pz[i] - cz;
      if (dx * dx + dz * dz > R2) continue;
      A.set(this.mats.subarray(i * 16, i * 16 + 16), k * 16);
      if (C && this.cols) { C[k * 3] = this.cols[i * 3]; C[k * 3 + 1] = this.cols[i * 3 + 1]; C[k * 3 + 2] = this.cols[i * 3 + 2]; }
      k++;
    }
    m.count = k;
    m.instanceMatrix.needsUpdate = true;
    if (C) m.instanceColor.needsUpdate = true;
  }
}

export function buildProps(world, net, signalHeads, env, mats) {
  const group = new THREE.Group();
  group.name = 'city-props';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const tmpC = new THREE.Color();
  const breakables = []; // {id, kind, x, z, y, r, mesh(s), idx, broken, ang}
  const grid = new Map();
  const addB = (b) => {
    breakables.push(b);
    const k = Math.floor(b.x / CELL) * 1000 + Math.floor(b.z / CELL);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(b);
  };
  const pose = (x, y, z, ang, sx = 1, sy = 1, sz = 1) => {
    q.setFromAxisAngle(up, ang);
    return m4.compose(p3.set(x, y, z), q, s3.set(sx, sy, sz)).clone();
  };

  // ---------- פנסים ----------
  const lamps = (world.props && world.props.lamps) || [];
  const classicD = new Set(['oldtown', 'island']);
  const L = { modern: [], classic: [] };
  lamps.forEach((l, i) => {
    const [x, z, h] = l;
    const d = env.district(x, z);
    const kind = classicD.has(d) ? 'classic' : 'modern';
    const sodium = d !== 'downtown' && d !== 'port_airport' && d !== 'sports';
    L[kind].push({ i, x, z, h: h || 0, d, sodium });
  });
  // כיכרות ורחבות (world.areas מסוג plaza) — פנסים קלאסיים לאורך השוליים (2.5 מ' פנימה), כל ~22 מ', רק איפה שאין
  // פנס קרוב; אותם InstancedMesh ואותה שבירה כמו כל פנס
  for (const a of world.areas || []) {
    if (a.kind !== 'plaza' || !Array.isArray(a.poly) || a.poly.length < 3) continue;
    let cx = 0, cz = 0;
    for (const p of a.poly) { cx += p[0]; cz += p[1]; }
    cx /= a.poly.length; cz /= a.poly.length;
    let n = 0;
    for (let e = 0; e < a.poly.length; e++) {
      const A = a.poly[e], B = a.poly[(e + 1) % a.poly.length];
      const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
      const cnt = Math.max(1, Math.round(len / 22));
      for (let s = 0; s < cnt; s++) {
        const t = (s + 0.5) / cnt;
        let x = A[0] + (B[0] - A[0]) * t, z = A[1] + (B[1] - A[1]) * t;
        const dx = cx - x, dz = cz - z, dl = Math.hypot(dx, dz) || 1;
        x += (dx / dl) * 2.5; z += (dz / dl) * 2.5;
        if (lamps.some((l) => Math.abs(l[0] - x) < 14 && Math.abs(l[1] - z) < 14)) continue;
        const d = env.district(x, z);
        L.classic.push({ i: 'plaza:' + a.id + ':' + n++, x, z, h: 0, d, sodium: d !== 'downtown' && d !== 'port_airport' && d !== 'sports' });
      }
    }
  }
  // מוט מודרני: 8.6 מ', זרוע 2.0 לכיוון +x מקומי, ראש שטוח
  const poleModern = geoOf((g) => {
    const c = col('#5B6166');
    g.cyl(0, -0.3, 0, 0.13, 0.08, 8.9, 8, c, [K.PLAIN, 0, 3, 0]);
    g.cyl(0, -0.3, 0, 0.22, 0.2, 0.9, 8, c, [K.PLAIN, 0, 3, 0]);
    g.beam(0, 8.45, 0, 2.0, 8.62, 0, 0.09, c, [K.PLAIN, 0, 3, 0]);
    g.box(1.75, 8.52, 0, 0.95, 0.36, 0.14, 0, c, [K.PLAIN, 0, 3, 0]);
  });
  const headModern = geoOf((g) => g.box(1.75, 8.44, 0, 0.82, 0.3, 0.08, 0, [1, 1, 1], [K.PLAIN, 0, 3, 0]));
  // פנס קלאסי (העיר העתיקה): עמוד 4.4 מ' עם פנס ארבע־צדדי
  const poleClassic = geoOf((g) => {
    const c = col('#2B2F2C');
    g.cyl(0, -0.3, 0, 0.12, 0.07, 4.5, 8, c, [K.PLAIN, 0, 3, 0]);
    g.cyl(0, -0.3, 0, 0.24, 0.16, 0.8, 8, c, [K.PLAIN, 0, 3, 0]);
    g.cyl(0, 4.2, 0, 0.12, 0.26, 0.15, 6, c, [K.PLAIN, 0, 3, 0]);
    g.cyl(0, 4.95, 0, 0.3, 0.05, 0.35, 6, c, [K.PLAIN, 0, 3, 0]);
  });
  const headClassic = geoOf((g) => g.cyl(0, 4.35, 0, 0.2, 0.25, 0.6, 6, [1, 1, 1], [K.PLAIN, 0, 3, 0]));
  const headMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  // שלוליות האור (סבב 4): במקום מישורים additive עם טקסטורה רדיאלית (טבעות, "מדבקה" בזווית שטוחה, overdraw) —
  // טקסטורת נתונים של הפנסים שהקרקע קוראת (lamps.js). כאן רק אוספים את הרשומות.
  const lampEntries = [];
  const lampEntryOf = new Map(); // id של שביר → אינדקס ברשומות
  const lampSets = [];
  const nears = [];
  let nearK = 1; // רדיוס התפאורה הקרובה לפי האיכות (סבב 3)
  const mkNear = (geo, mat, n, R) => { const m = new NearMesh(geo, mat, n, R); nears.push(m); return m; };
  for (const kind of ['modern', 'classic']) {
    const list = L[kind];
    if (!list.length) continue;
    const pole = mkNear(kind === 'modern' ? poleModern : poleClassic, mats.facade, list.length, 520);
    const head = new THREE.InstancedMesh(kind === 'modern' ? headModern : headClassic, headMat, list.length);
    pole.castShadow = true; pole.receiveShadow = false;
    (pole.mesh || pole).userData.shadowMaxDist = 50; // צל העמודים — רק בשכבת הצל הקרובה ביותר (סבב 3)
    list.forEach((l, k) => {
      const y = env.H(l.x, l.z) + 0.1 + CURB_H;
      // הכיוון: heading → וקטור קדימה (sin h, -cos h); הזרוע (+x מקומי) לכיוון הזה
      const fx = Math.sin(l.h), fz = -Math.cos(l.h);
      const ang = Math.atan2(-fz, fx);
      const M = pose(l.x, y, l.z, ang);
      pole.setMatrixAt(k, M); head.setMatrixAt(k, M);
      const reach = kind === 'modern' ? 1.75 : 0;
      const hx = l.x + fx * reach, hz = l.z + fz * reach;
      const hh = kind === 'modern' ? 8.44 : 4.35;
      lampEntryOf.set('lamp:' + l.i, lampEntries.length);
      lampEntries.push({ x: hx, z: hz, y: y + hh, h: hh, sel: l.sodium ? LAMP_SODIUM : LAMP_LED, r: kind === 'modern' ? 19 : 12.5 });
      addB({ id: 'lamp:' + l.i, kind: 'lamp', x: l.x, z: l.z, y, r: 0.35, sets: [pole, head], idx: k, ang, M, broken: false, fall: 0, vx: 0, vz: 0 });
    });
    head.userData.shadow = false;
    lampSets.push({ kind, list, pole, head });
    group.add(pole.mesh, head);
  }
  // כתמי אור נוספים (תרנים בנמל ובחניונים)
  // (env.spots: [x, z, r, צבע, k]; r = גובה התורן × 1.7)
  for (const [x, z, r] of env.spots || []) {
    const hM = r / 1.7;
    lampEntries.push({ x, z, y: env.H(x, z) + hM, h: hM, sel: LAMP_MAST, r: Math.min(60, r * 1.15), w: 0.6 });
  }
  const lampField = buildLampField(lampEntries, U);
  setLampTint(U);
  U.uLampSlots.value = LAMP_SLOTS;
  let lampSlots = LAMP_SLOTS;
  let lastNight = -1;
  function setLampColors(night) {
    for (const set of lampSets) {
      set.list.forEach((l, k) => {
        const b = breakablesById.get('lamp:' + l.i);
        const off = b && b.broken;
        const base = l.sodium ? 0xffb35c : 0xe8f0ff;
        tmpC.set(base);
        const k2 = off ? 0.05 : 0.22 + night * 3.6;
        set.head.setColorAt(k, tmpC.multiplyScalar(k2));
        if (lampField.set(lampEntryOf.get('lamp:' + l.i), !off)) lampDirty = true;
      });
      set.head.instanceColor.needsUpdate = true;
    }
    if (lampDirty) { lampField.commit(); lampDirty = false; }
  }
  let lampDirty = false;

  // ---------- רמזורים ----------
  // קבוצת שלב לכל ראש: 0 — הציר של הקשת הראשונה בצומת, 1 — הציר הניצב (המצב ההפוך)
  const refDir = new Map();
  for (const h of signalHeads) {
    if (!refDir.has(h.node)) refDir.set(h.node, [h.tx, h.tz]);
    const r = refDir.get(h.node);
    h.phase = Math.abs(h.tx * r[0] + h.tz * r[1]) > 0.7 ? 0 : 1;
    h.armHeading = Math.round(((Math.atan2(h.tx, -h.tz) + Math.PI * 2) % (Math.PI * 2)) * 1000) / 1000;
  }
  const sigPoleGeo = geoOf((g) => {
    const c = col('#3E4347');
    g.cyl(0, -0.3, 0, 0.14, 0.12, 6.4, 8, c, [K.PLAIN, 0, 3, 0]);
    g.cyl(0, -0.3, 0, 0.25, 0.2, 0.7, 8, c, [K.PLAIN, 0, 3, 0]);
    // ראש קטן על העמוד (בגובה 3 מ'), הפנים לכיוון −z מקומי
    g.box(0, 2.4, -0.25, 0.34, 0.26, 1.0, 0, col('#15181C'), [K.PLAIN, 0, 3, 0]);
    g.box(0, 2.42, -0.39, 0.5, 0.02, 1.16, 0, col('#15181C'), [K.PLAIN, 0, 3, 0]);
  });
  const sigArmGeo = geoOf((g) => {
    const c = col('#3E4347');
    g.beam(0, 6.0, 0, 1, 6.0, 0, 0.12, c, [K.PLAIN, 0, 3, 0]);
  });
  const sigHeadGeo = geoOf((g) => {
    g.box(0, -1.15, -0.2, 0.36, 0.28, 1.15, 0, col('#15181C'), [K.PLAIN, 0, 3, 0]);
    g.box(0, -1.2, -0.35, 0.56, 0.02, 1.3, 0, col('#F2C230', 0.9), [K.PLAIN, 0, 3, 0]); // לוח רקע עם שפה צהובה
  });
  const lensGeo = new THREE.CircleGeometry(0.12, 12).rotateY(Math.PI); // פונה ל-−z
  const nH = signalHeads.length;
  const sigPole = mkNear(sigPoleGeo, mats.facade, nH, 520);
  const sigArm = mkNear(sigArmGeo, mats.facade, nH, 520);
  const sigHead = mkNear(sigHeadGeo, mats.facade, nH, 520);
  const lensMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lens = mkNear(lensGeo, lensMat, nH * 6, 520);
  const LENS_Y = [0.36, 0, -0.36]; // אדום, צהוב, ירוק (יחסית למרכז הראש)
  signalHeads.forEach((h, k) => {
    const ax = -h.rx, az = -h.rz; // הזרוע: מהמדרכה אל הכביש
    const ang = Math.atan2(-az, ax);
    const M = pose(h.x, h.y, h.z, ang);
    sigPole.setMatrixAt(k, M);
    sigArm.setMatrixAt(k, pose(h.x, h.y, h.z, ang, h.arm, 1, 1));
    const hx = h.x + ax * h.arm, hz = h.z + az * h.arm;
    sigHead.setMatrixAt(k, pose(hx, h.y + 6.0, hz, ang));
    h.lensBase = k * 6;
    // הפנים של העדשות: −z מקומי
    const fz = new THREE.Vector3(0, 0, -1).applyAxisAngle(up, ang);
    for (let i = 0; i < 3; i++) lens.setMatrixAt(k * 6 + 3 + i, pose(h.x + fz.x * 0.42, h.y + 2.9 + LENS_Y[i] * 0.8, h.z + fz.z * 0.42, ang, 0.8, 0.8, 0.8));
    addB({ id: 'signal:' + k, kind: 'signal', x: h.x, z: h.z, y: h.y, r: 0.3, sets: [], idx: k, solid: true });
  });
  // העדשות בראש העליון (מרכז הראש: 6.0 − 0.575)
  signalHeads.forEach((h, k) => {
    const ax = -h.rx, az = -h.rz;
    const ang = Math.atan2(-az, ax);
    const fz = new THREE.Vector3(0, 0, -1).applyAxisAngle(up, ang);
    const hx = h.x + ax * h.arm, hz = h.z + az * h.arm;
    const cy = h.y + 6.0 - 0.575;
    for (let i = 0; i < 3; i++) lens.setMatrixAt(k * 6 + i, pose(hx + fz.x * 0.38, cy + LENS_Y[i], hz + fz.z * 0.38, ang));
  });
  const LCOL = { red: new THREE.Color(0xff2a1a), yellow: new THREE.Color(0xffb000), green: new THREE.Color(0x19e07a) };
  const OFF = new THREE.Color(0x1a1c1e);
  const sigState = new Array(nH).fill('');
  function paintSignal(k, st) {
    if (sigState[k] === st) return false;
    sigState[k] = st;
    const on = st === 'red' ? 0 : st === 'yellow' ? 1 : 2;
    for (let i = 0; i < 3; i++) {
      const c = i === on ? tmpC.copy(LCOL[i === 0 ? 'red' : i === 1 ? 'yellow' : 'green']).multiplyScalar(3.2) : OFF;
      lens.setColorAt(k * 6 + i, c);
      lens.setColorAt(k * 6 + 3 + i, c);
    }
    return true;
  }
  signalHeads.forEach((h, k) => paintSignal(k, h.phase === 0 ? 'green' : 'red'));
  if (nH) group.add(sigPole.mesh, sigArm.mesh, sigHead.mesh, lens.mesh);
  [sigPole, sigArm, sigHead].forEach((m) => { m.castShadow = true; m.receiveShadow = true; (m.mesh || m).userData.shadowMaxDist = 50; });

  // ---------- ספסלים, פחים, ברזי כיבוי ותמרורי עצור ----------
  const street = { bench: [], bin: [], hydrant: [], stop: [] };
  for (const qd of net.E) {
    if (!qd.samples || qd.samples.length < 2 || qd.sw < 2.4 || qd.e.bridge) continue;
    if (qd.dist === 'rural' || qd.dist === 'port_airport') continue;
    const S = qd.samples;
    const total = S[S.length - 1].s - S[0].s;
    if (total < 30) continue;
    let k = 0;
    for (let s = S[0].s + 12; s < S[S.length - 1].s - 12; s += 26, k++) {
      const p = sampleAt(S, s);
      const [rx, rz] = rot(p.tx, p.tz);
      const side = (k + qd.e.id) % 2 ? 1 : -1;
      const off = qd.hw + qd.sw - 0.7;
      const x = p.x + rx * off * side, z = p.z + rz * off * side;
      const y = env.H(x, z) + 0.1 + CURB_H;
      // פונה אל הכביש
      const fx = -rx * side, fz = -rz * side;
      const ang = Math.atan2(-fz, fx) - Math.PI / 2;
      const hsh = hash1(qd.e.id * 101 + k);
      if (hsh < 0.42) street.bench.push({ x, z, y, ang, id: qd.e.id * 1000 + k });
      else if (hsh < 0.7) street.bin.push({ x, z, y, ang, id: qd.e.id * 1000 + k });
      else if (hsh < 0.8) {
        const o2 = qd.hw + 0.45;
        const hx = p.x + rx * o2 * side, hz = p.z + rz * o2 * side;
        street.hydrant.push({ x: hx, z: hz, y: env.H(hx, hz) + 0.1 + CURB_H, ang, id: qd.e.id * 1000 + k });
      }
    }
  }
  for (const j of net.J) {
    if (j.type !== 'junction' || j.n.signal || j.list.length < 3) continue;
    // תמרור עצור בקשתות הצדדיות (הצרות)
    const maxHw = Math.max(...j.list.map((it) => net.E[it.ei].hw));
    for (const it of j.list) {
      const qd = net.E[it.ei];
      if (!it.ok || qd.hw >= maxHw - 0.1 || qd.e.cls === 'highway') continue;
      const [rx, rz] = rot(it.tx, it.tz);
      const off = qd.hw + Math.max(0.5, Math.min(1.0, qd.sw * 0.4));
      const x = it.px - rx * off, z = it.pz - rz * off;
      const ang = Math.atan2(it.tz, it.tx) + Math.PI / 2;
      street.stop.push({ x, z, y: env.H(x, z) + 0.1 + (qd.sw > 0 ? CURB_H : 0), ang: -ang, id: j.ni * 10 + it.ei % 10, fx: it.tx, fz: it.tz });
    }
  }
  const benchGeo = geoOf((g) => {
    const wood = col('#8A5A35'), iron = col('#2B2F2C');
    g.box(0, 0.42, 0, 1.8, 0.45, 0.06, 0, wood, [K.PLAIN, 0, 3, 0]);
    g.box(0, 0.62, 0.22, 1.8, 0.06, 0.4, 0, wood, [K.PLAIN, 0, 3, 0]);
    for (const x of [-0.75, 0.75]) { g.box(x, 0, 0, 0.06, 0.5, 0.45, 0, iron, [K.PLAIN, 0, 3, 0]); g.box(x, 0.45, 0.22, 0.06, 0.06, 0.6, 0, iron, [K.PLAIN, 0, 3, 0]); }
  });
  const binGeo = geoOf((g) => {
    g.cyl(0, 0, 0, 0.26, 0.28, 0.85, 10, col('#2F5873'), [K.PLAIN, 0, 3, 0]);
    g.cyl(0, 0.85, 0, 0.29, 0.22, 0.08, 10, col('#2B2F2C'), [K.PLAIN, 0, 3, 0]);
  });
  const hydrantGeo = geoOf((g) => {
    const r = col('#C8312B');
    g.cyl(0, 0, 0, 0.14, 0.14, 0.7, 8, r, [K.PLAIN, 0, 3, 0]);
    g.cyl(0, 0.7, 0, 0.16, 0.06, 0.16, 8, r, [K.PLAIN, 0, 3, 0]);
    g.box(0, 0.42, 0, 0.42, 0.1, 0.1, 0, r, [K.PLAIN, 0, 3, 0]);
  });
  const stopGeo = geoOf((g) => {
    g.cyl(0, -0.2, 0, 0.04, 0.04, 2.5, 6, col('#AEB4BA'), [K.PLAIN, 0, 3, 0]);
  });
  const stopFaceTex = stopTexture();
  const stopFaceGeo = new THREE.CircleGeometry(0.38, 8).rotateZ(Math.PI / 8);
  const stopFaceMat = new THREE.MeshStandardMaterial({ map: stopFaceTex, roughness: 0.5, side: THREE.DoubleSide });
  const kinds = [['bench', benchGeo, 0.9], ['bin', binGeo, 0.3], ['hydrant', hydrantGeo, 0.25], ['stop', stopGeo, 0.15]];
  const streetSets = {};
  for (const [kind, geo, r] of kinds) {
    const list = street[kind];
    if (!list.length) continue;
    const mesh = mkNear(geo, mats.facade, list.length, 320);
    mesh.castShadow = false; mesh.receiveShadow = true;
    let face = null;
    if (kind === 'stop') face = mkNear(stopFaceGeo, stopFaceMat, list.length, 360);
    list.forEach((o, k) => {
      const M = pose(o.x, o.y, o.z, o.ang);
      mesh.setMatrixAt(k, M);
      const sets = [mesh];
      if (face) {
        // הפנים פונה אל הנהגים שמגיעים (כיוון החוצה מהצומת)
        const fa = Math.atan2(o.fx, o.fz);
        const FM = new THREE.Matrix4().compose(new THREE.Vector3(o.x, o.y + 2.0, o.z), new THREE.Quaternion().setFromAxisAngle(up, fa), new THREE.Vector3(1, 1, 1));
        face.setMatrixAt(k, FM);
        sets.push(face);
      }
      addB({ id: kind + ':' + o.id, kind, x: o.x, z: o.z, y: o.y, r, sets, idx: k, ang: o.ang, broken: false, fall: 0 });
    });
    streetSets[kind] = mesh;
    group.add(mesh.mesh);
    if (face) group.add(face.mesh);
  }
  const breakablesById = new Map(breakables.map((b) => [b.id, b]));

  // ---------- שלטי חוצות ----------
  const bbs = (world.props && world.props.billboards) || [];
  let bbMesh = null, bbMat = null;
  const bbBrands = bbs.map((bb, i) => env.brandForBillboard(bb, i));
  let bbAtlas = null;
  if (bbs.length) {
    bbAtlas = env.makeBillboardAtlas(bbBrands);
    bbMat = new THREE.MeshStandardMaterial({ map: bbAtlas.tex, emissiveMap: bbAtlas.tex, emissive: 0xffffff, emissiveIntensity: 0.05, roughness: 0.55 });
    const pos = [], uv = [], nrm = [];
    bbs.forEach((bb, i) => {
      const large = bb.size !== 'medium';
      const W = large ? 12 : 6.4, Hh = large ? 4.7 : 2.5;
      const fx = Math.sin(bb.heading), fz = -Math.cos(bb.heading);
      const [rx, rz] = [fz, -fx]; // ימין כשמסתכלים מהכביש על השלט: ניצב לכיוון
      const gy = env.H(bb.x, bb.z);
      const y0 = gy + (large ? 7.2 : 3.2);
      const g = env.geo(bb.x, bb.z, 'walls');
      const steel = col('#4A4F55');
      // עמוד/רגליים
      if (large) {
        g.cyl(bb.x - fx * 0.6, gy - 0.4, bb.z - fz * 0.6, 0.55, 0.45, y0 - gy + 0.4, 10, steel, [K.PLAIN, 0, 3, 0]);
        g.box(bb.x - fx * 0.6, y0 - 0.5, bb.z - fz * 0.6, W * 0.7, 0.6, 0.5, Math.atan2(rz, rx), steel, [K.PLAIN, 0, 3, 0]);
      } else {
        for (const sd of [-1, 1]) g.cyl(bb.x + rx * W * 0.33 * sd - fx * 0.3, gy - 0.3, bb.z + rz * W * 0.33 * sd - fz * 0.3, 0.12, 0.12, y0 - gy + 0.3, 6, steel, [K.PLAIN, 0, 3, 0]);
      }
      // מסגרת ותיבה
      const ang = Math.atan2(rz, rx);
      g.box(bb.x - fx * 0.35, y0 - 0.15, bb.z - fz * 0.35, W + 0.4, 0.5, Hh + 0.3, ang, col('#2A2D30'), [K.PLAIN, 0, 3, 0]);
      // פנסים מעל השלט
      for (let k = -1; k <= 1; k++) {
        const lx = bb.x + rx * W * 0.33 * k + fx * 0.7, lz = bb.z + rz * W * 0.33 * k + fz * 0.7;
        g.beam(bb.x + rx * W * 0.33 * k, y0 + Hh + 0.15, bb.z + rz * W * 0.33 * k, lx, y0 + Hh + 0.45, lz, 0.06, steel, [K.PLAIN, 0, 3, 0]);
        g.box(lx, y0 + Hh + 0.32, lz, 0.5, 0.25, 0.14, ang, col('#E8F0FF'), [K.LAMP, 0, 3, 0]);
      }
      // הפנים (אטלס)
      const cx = bb.x - fx * 0.08, cz = bb.z - fz * 0.08;
      const A = [cx - rx * W / 2, y0, cz - rz * W / 2], B = [cx + rx * W / 2, y0, cz + rz * W / 2];
      const C2 = [B[0], y0 + Hh, B[2]], D = [A[0], y0 + Hh, A[2]];
      const [u0, v0, u1, v1] = bbAtlas.uv(i);
      // הסדר: A (שמאל־תחתון כשמסתכלים מהכביש) … — נורמל = (fx,0,fz)
      // מבט מהכביש (מכיוון f): ימין של הצופה = −r? בודקים: הצופה מסתכל בכיוון −f; ימינו = rot(−f) = (fz, −fx) = r.
      pos.push(...A, ...B, ...C2, ...A, ...C2, ...D);
      uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
      for (let k = 0; k < 6; k++) nrm.push(fx, 0, fz);
      addB({ id: 'billboard:' + (bb.id || i), kind: 'billboard', x: bb.x, z: bb.z, y: gy, r: large ? 0.7 : 0.3, sets: [], idx: i, solid: true });
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    // ודא כיוון הפנים (CCW מול הנורמל)
    fixWinding(geo);
    bbMesh = new THREE.Mesh(geo, bbMat);
    bbMesh.name = 'billboards';
    bbMesh.userData.tcShadowSet = true; bbMesh.receiveShadow = true;
    group.add(bbMesh);
  }

  // ---------- שלטי החנויות ----------
  let signMesh = null, signMat = null, signAtlas = null;
  const signs = env.signs;
  if (signs.length) {
    const ids = [...new Set(signs.map((s) => s.brand))];
    signAtlas = env.makeSignAtlas(ids);
    signMat = new THREE.MeshStandardMaterial({ map: signAtlas.tex, emissiveMap: signAtlas.tex, emissive: 0xffffff, emissiveIntensity: 0.0, roughness: 0.5 });
    const pos = [], uv = [], nrm = [];
    for (const s of signs) {
      const dx = s.c[0] - s.a[0], dz = s.c[1] - s.a[1];
      const Lw = Math.hypot(dx, dz) || 1;
      const ux = dx / Lw, uz = dz / Lw;
      const nx = uz, nz = -ux; // החוצה (טבעת חיובית)
      const mx = (s.a[0] + s.c[0]) / 2 + nx * 0.16, mz = (s.a[1] + s.c[1]) / 2 + nz * 0.16;
      // מבט מבחוץ: הצופה מסתכל בכיוון −n; ימינו = rot(−n) = (nz, −nx) = (−ux, −uz)·(−1)… = −u. לכן שמאל־לימין = מ-+u ל-−u
      const w = s.w, h = s.h;
      const A = [mx + ux * w / 2, s.y, mz + uz * w / 2], B = [mx - ux * w / 2, s.y, mz - uz * w / 2];
      const C2 = [B[0], s.y + h, B[2]], D = [A[0], s.y + h, A[2]];
      const [u0, v0, u1, v1] = signAtlas.uv(s.brand);
      pos.push(...A, ...B, ...C2, ...A, ...C2, ...D);
      uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
      for (let k = 0; k < 6; k++) nrm.push(nx, 0, nz);
      // ארגז השלט (עובי)
      const g = env.geo(mx, mz, 'walls');
      g.box(mx - nx * 0.08, s.y - 0.06, mz - nz * 0.08, w + 0.12, 0.2, h + 0.12, Math.atan2(uz, ux), col('#26292C'), [K.PLAIN, 0, 3, 0]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    fixWinding(geo);
    signMesh = new THREE.Mesh(geo, signMat);
    signMesh.name = 'shop-signs';
    signMesh.userData.shadow = false;
    group.add(signMesh);
  }

  // ---------- שבירה ----------
  const falling = [];
  function breakProp(id, by) {
    const b = breakablesById.get(id);
    if (!b || b.broken || b.solid) return false;
    b.broken = true;
    b.by = by || null;
    // כיוון הנפילה: הרחק מהרכב (אם ידוע), אחרת אקראי דטרמיניסטי
    let dx = Math.cos(b.ang || 0), dz = Math.sin(b.ang || 0);
    if (by && env.vehiclePos) {
      const v = env.vehiclePos(by);
      if (v) { dx = b.x - v.x; dz = b.z - v.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; }
    }
    b.dx = dx; b.dz = dz; b.fall = 0;
    falling.push(b);
    env.emit('city:prop-broken', { id, kind: b.kind, x: Math.round(b.x * 10) / 10, z: Math.round(b.z * 10) / 10, by: by || null });
    if (b.kind === 'lamp') lastNight = -1; // לכבות את הפנס
    return true;
  }
  const near = (x, z, r) => {
    const out = [];
    const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const l = grid.get(i * 1000 + j); if (l) for (const b of l) out.push(b); }
    return out;
  };
  // צעד סימולציה: נפילת חפצים שנשברו (דטרמיניסטי)
  function step(dt) {
    for (let i = falling.length - 1; i >= 0; i--) {
      const b = falling[i];
      b.fall = Math.min(1, b.fall + dt * (b.kind === 'lamp' ? 0.9 : 2.2));
      if (b.fall >= 1) { b.done = true; falling.splice(i, 1); }
      b.dirty = true;
    }
  }
  const tmpM = new THREE.Matrix4(), tq = new THREE.Quaternion(), axis = new THREE.Vector3();
  function applyFallen() {
    for (const b of breakables) {
      if (!b.dirty) continue;
      b.dirty = false;
      const t = b.fall;
      const e = 1 - (1 - t) * (1 - t);
      for (const mesh of b.sets) {
        if (mesh === undefined) continue;
        const base = new THREE.Matrix4();
        mesh.getMatrixAt(b.idx, base);
        if (!b.base) b.base = new Map();
        if (!b.base.has(mesh)) b.base.set(mesh, base.clone());
        const B0 = b.base.get(mesh);
        const P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
        B0.decompose(P, Q, S);
        // סיבוב סביב ציר אופקי ניצב לכיוון הנפילה
        axis.set(b.dz, 0, -b.dx).normalize();
        tq.setFromAxisAngle(axis, -e * (b.kind === 'lamp' ? 1.48 : 1.4));
        const Q2 = tq.clone().multiply(Q);
        const slide = b.kind === 'lamp' ? 0 : e * 1.5;
        if (b.kind !== 'lamp' && t >= 1) S.set(0, 0, 0); // חפצים קטנים נעלמים בסוף
        tmpM.compose(P.add(new THREE.Vector3(b.dx * slide, 0, b.dz * slide)), Q2, S);
        mesh.setMatrixAt(b.idx, tmpM);
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }
  // בדיקת פגיעה של רכבים בחפצים (כל 2 צעדים)
  function hits(vlist) {
    for (const v of vlist) {
      if (!v || !(Math.abs(v.speed) > 3.5)) continue;
      for (const b of near(v.x, v.z, 4)) {
        if (b.broken || b.solid) continue;
        const d = Math.hypot(b.x - v.x, b.z - v.z);
        if (d < b.r + 1.5) breakProp(b.id, v.id);
      }
    }
  }

  // ---------- עדכון בכל פריים ----------
  let sigTick = 0;
  function frame(night, cam, signalOf) {
    if (Math.abs(night - lastNight) > 0.02) {
      setLampColors(night);
      // הטקסטורה מחושבת רק בלילה (ביום — 0 פנסים, אפס עלות)
      U.uLampSlots.value = night > 0.004 ? lampSlots : 0;
      if (bbMat) bbMat.emissiveIntensity = 0.04 + night * 0.85;
      if (signMat) signMat.emissiveIntensity = night * 0.95;
      lastNight = night;
    }
    // רמזורים: רק עד 320 מ' מהמצלמה, 6 פעמים בשנייה
    if (++sigTick % 10 === 0 && nH) {
      let changed = false;
      for (let k = 0; k < nH; k++) {
        const h = signalHeads[k];
        if (cam && Math.abs(h.x - cam.x) + Math.abs(h.z - cam.z) > 450) continue;
        // traffic.signal(nodeId, heading): מצב לזרוע (heading = כיוון הזרוע החוצה מהצומת); בלי — לפי השלב
        const byArm = signalOf(h.node, h.armHeading);
        const st = byArm || 'green';
        const mine = h.armState ? st : h.phase === 0 ? st : st === 'green' || st === 'yellow' ? 'red' : 'green';
        if (paintSignal(k, mine)) changed = true;
      }
      if (changed && lens.instanceColor) lens.instanceColor.needsUpdate = true;
    }
    applyFallen();
    if (cam) for (const m of nears) m.refresh(cam.x, cam.z, m.R * nearK);
  }
  if (lens.instanceColor) lens.instanceColor.needsUpdate = true;
  setLampColors(0);

  let armMode = false;
  function setArmMode(v) { if (v !== armMode) { armMode = v; for (const h of signalHeads) h.armState = v; sigState.fill(''); } }
  return {
    armMode: setArmMode,
    setNearK(k) { if (k !== nearK) { nearK = k; for (const m of nears) m.dirty = true; } },
    // שלוליות האור לפי האיכות: כמה פנסים לכל היותר בתא, ומרחק הדעיכה מהמצלמה (0 = בלי)
    setLampQuality(slots, far) { lampSlots = Math.max(0, Math.min(LAMP_SLOTS, slots | 0)); U.uLampGrid.value.w = far || 0; lastNight = -1; },
    lampField: () => ({ cells: lampField.cells, overflow: lampField.overflow, entries: lampEntries.length }),
    group, breakProp, step, hits, frame, near,
    breakables, signalHeads, bbAtlas, signAtlas,
    count: () => ({ lamps: lamps.length, signals: nH, billboards: bbs.length, signs: signs.length, breakables: breakables.length, broken: breakables.filter((b) => b.broken).length }),
    lensState: (k) => sigState[k],
    save: () => breakables.filter((b) => b.broken).map((b) => b.id),
    restore(ids) { for (const id of ids || []) { const b = breakablesById.get(id); if (b && !b.broken) { b.broken = true; b.fall = 1; b.dx = 1; b.dz = 0; b.dirty = true; } } lastNight = -1; },
  };
}

function sampleAt(S, s) {
  for (let i = 0; i + 1 < S.length; i++) {
    if (S[i + 1].s >= s) {
      const a = S[i], b = S[i + 1], t = (s - a.s) / (b.s - a.s || 1);
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, tx: a.tx, tz: a.tz };
    }
  }
  return S[S.length - 1];
}

// מוודא שכל משולש פונה לכיוון הנורמל שנשמר (CCW)
function fixWinding(geo) {
  const p = geo.attributes.position.array, n = geo.attributes.normal.array, uv = geo.attributes.uv && geo.attributes.uv.array;
  for (let i = 0; i < p.length; i += 9) {
    const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2];
    const wx = p[i + 6] - p[i], wy = p[i + 7] - p[i + 1], wz = p[i + 8] - p[i + 2];
    const cx = uy * wz - uz * wy, cy = uz * wx - ux * wz, cz = ux * wy - uy * wx;
    if (cx * n[i] + cy * n[i + 1] + cz * n[i + 2] < 0) {
      for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; }
      if (uv) { const j = (i / 3) * 2; for (let k = 0; k < 2; k++) { const t = uv[j + 2 + k]; uv[j + 2 + k] = uv[j + 4 + k]; uv[j + 4 + k] = t; } }
    }
  }
}

function stopTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#C8312B';
  g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; const x = 64 + Math.cos(a) * 58, y = 64 + Math.sin(a) * 58; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
  g.fill();
  g.fillStyle = '#fff'; g.font = '800 34px "Rubik","Arial","Liberation Sans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  g.fillText('עצור', 64, 66);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
