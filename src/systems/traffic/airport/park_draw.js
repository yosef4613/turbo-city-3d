// חניון המטוסים — הציור (189): כל המטוסים החונים, הגלגלים, כיסויי המנועים, הסדים, הפיגומים והגוררים ב-BatchedMesh אחד:
// קריאת ציור אחת בכל מבט, ועוד אחת במעבר הצל. אותו אטלס עטיפות ואותו שיידר של הצי (fleet.batchMaterial) — בלי טקסטורה חדשה.
// שלוש רמות: full — הדגם המלא של הצי והגלגלים שלו ; lod — הדגם הפשוט שלו ; far — כ-500 משולשים, עם הגלגלים (planes_q.js: far).
// מי שזז עובר לצי עצמו (fleet.js) באותו מקום ובאותו דגם, וחוזר לכאן כשהוא חונה. הרשימה נבנית מחדש רק כשרמה או מטוס השתנו.
import * as THREE from 'three';
import { plainKit, kitBuilder, KIT_COLORS as KC } from './park_kit.js';
import { shapeOf, VEH } from './ground/plan.js';
import { doorLocal } from './layout.js';
import { createStanders } from '../../peds/standers.js';
import { F, STYLE } from '../../peds/mesh.js';
const hitch = (I) => -I.noseZ + 0.45 + VEH.push.L / 2; // מגלגל האף עד מרכז הגורר

const MAX = 320, DYN = 8, LIV_W = MAX;           // DYN — המקומות הראשונים: גוררים, מוטות גרירה ומי שזז רחוק
const RANGES = { low: [120, 380, 1700], high: [175, 600, 3200] }, HYST = 12, SMALL = 300, COVER = 620, FOLK = 130;
const SHADE = new THREE.Color('#77736b');        // הכתם הכהה על הבטון מתחת למטוס (ברמות הרחוקות, שאין בהן צל שמש)

// ---------- איחוד חלקים לגאומטריה דחוסה אחת: מקום 12 בתים, נורמל 6, צבע 6, ‏uv 4, פרטים 16 ----------
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3(), _I = new THREE.Matrix4(), _o = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _s = new THREE.Vector3();
/** parts: [{ g, m? (מטריצה), c? (צבע אחיד), k? (סוג הפרט בשיידר), two? (דו־צדדי) }] */
function pack(parts) {
  let nv = 0, ni = 0; for (const p of parts) { const k = p.two ? 2 : 1, c = p.g.attributes.position.count; nv += c * k; ni += (p.g.index ? p.g.index.count : c) * k; }
  const P = new Float32Array(nv * 3), N = new Int16Array(nv * 3), C = new Uint16Array(nv * 3), U = new Int16Array(nv * 2), D = new Float32Array(nv * 4), X = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, x = 0;
  const u16 = (f) => Math.round(Math.max(0, Math.min(1, f)) * 65535), s16 = (f) => Math.round(Math.max(-1, Math.min(1, f)) * 32767);
  for (const p of parts) for (let side = 0; side < (p.two ? 2 : 1); side++) {
    const A = p.g.attributes, m = p.m || _I, flip = (m.determinant() < 0) !== (side === 1), n = A.position.count, v0 = v; _nm.getNormalMatrix(m);
    for (let i = 0; i < n; i++, v++) {
      _v.fromBufferAttribute(A.position, i).applyMatrix4(m); P[v * 3] = _v.x; P[v * 3 + 1] = _v.y; P[v * 3 + 2] = _v.z;
      _n.fromBufferAttribute(A.normal, i).applyMatrix3(_nm).normalize(); if (side) _n.negate(); N[v * 3] = s16(_n.x); N[v * 3 + 1] = s16(_n.y); N[v * 3 + 2] = s16(_n.z);
      const c = p.c, a = A.color; C[v * 3] = u16(c ? c.r : a ? a.getX(i) : 1); C[v * 3 + 1] = u16(c ? c.g : a ? a.getY(i) : 1); C[v * 3 + 2] = u16(c ? c.b : a ? a.getZ(i) : 1);
      U[v * 2] = A.uv && A.aDet ? s16(A.uv.getX(i)) : -32767; U[v * 2 + 1] = A.uv && A.aDet ? s16(A.uv.getY(i)) : -32767;
      if (A.aDet) { D[v * 4] = A.aDet.getX(i); D[v * 4 + 1] = A.aDet.getY(i); D[v * 4 + 2] = A.aDet.getZ(i); D[v * 4 + 3] = A.aDet.getW(i); } else D[v * 4 + 2] = p.k || 0;
    }
    const I = p.g.index, k = I ? I.count : n; for (let i = 0; i < k; i += 3) { const a = v0 + (I ? I.getX(i) : i), b = v0 + (I ? I.getX(i + 1) : i + 1), c = v0 + (I ? I.getX(i + 2) : i + 2); X[x++] = a; X[x++] = flip ? c : b; X[x++] = flip ? b : c; }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2, true)); g.setAttribute('aDet', new THREE.BufferAttribute(D, 4)); g.setIndex(new THREE.BufferAttribute(X, 1));
  return g;
}
const M = (x, y, z, h = 0, sx = 1, sy = 1, sz = 1, pitch = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, -h, 0, 'YXZ')), new THREE.Vector3(sx, sy, sz));

// ---------- הגאומטריות ----------
/** הכתם על הקרקע: הגוף, הכנפיים והמייצב */
function shadeOf(type) {
  const S = shapeOf(type), y = 0.085, q = [], f = (...p) => { q.push(p[0], p[1], p[2], p[0], p[2], p[3]); }, R = S.R * 0.9, z1 = S.nz + S.L * 0.93, H = S.H * 0.97, zs = S.nz + S.L * 0.86, hs = S.H * 0.33;
  f([-R * 0.5, S.nz + 0.6], [-R, S.nz + S.L * 0.1], [R, S.nz + S.L * 0.1], [R * 0.5, S.nz + 0.6]); f([-R, S.nz + S.L * 0.1], [-R, S.nz + S.L * 0.72], [R, S.nz + S.L * 0.72], [R, S.nz + S.L * 0.1]); f([-R, S.nz + S.L * 0.72], [-R * 0.3, z1], [R * 0.3, z1], [R, S.nz + S.L * 0.72]);
  for (const s of [-1, 1]) { f([s * R, S.LE(R)], [s * H, S.LE(H)], [s * H, S.TE(H)], [s * R, S.TE(R)]); f([s * R * 0.4, zs], [s * hs, zs + S.L * 0.06], [s * hs, zs + S.L * 0.09], [s * R * 0.4, zs + S.L * 0.085]); }
  const P = []; for (let i = 0; i < q.length; i += 3) { const [a, b, c] = [q[i], q[i + 1], q[i + 2]], cr = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]); for (const p of cr > 0 ? [a, b, c] : [a, c, b]) P.push(p[0], y, p[1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); return g;
}
// צמיג פשוט לרמה השנייה: גליל ושתי פאות
const lite = () => { const g = new THREE.CylinderGeometry(1, 1, 1, 10, 1).rotateZ(Math.PI / 2), n = g.attributes.normal, c = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) c.fill(Math.abs(n.getX(i)) > 0.5 ? 0.06 : 0.022, i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
function gearOf(k, lv, U, LT) {
  const out = [];
  for (const p of k.gear.parts) {
    if (p.lv !== lv) continue; const l = k.gear.legs[p.leg], base = M(l.x, l.top, l.z);
    if (p.kind === 'tyre') out.push({ g: lv ? LT : U.tyre, m: base.multiply(M(p.pos[0], p.pos[1], p.pos[2], 0, p.sc[0], p.sc[1], p.sc[2])) });
    else out.push({ g: U.strut, m: base.multiply(p.local), c: new THREE.Color(0xa7adb3), k: 7 });
  }
  for (const q of k.props) out.push({ g: U.prop, m: M(q.x, q.y, q.z - 0.02, 0, q.r, q.r, q.r), c: new THREE.Color(0x26292d), two: true });
  return out;
}
/** כיסוי אדום לפתח המנוע: צלחת עם שוליים, פס לבן ורצועה "להסיר לפני טיסה" */
function coverOf(k) {
  const red = new THREE.Color('#b5231c'), wh = new THREE.Color('#e9e6df'), out = [];
  for (const e of k.eng) {
    const r = e.r * (e.small ? 1 : 0.99), cup = new THREE.CylinderGeometry(r, r * 1.03, 0.3, 24, 1, true).rotateX(-Math.PI / 2), face = new THREE.CircleGeometry(r, 24).rotateY(Math.PI), band = new THREE.PlaneGeometry(r * 1.5, r * 0.2).rotateY(Math.PI), tag = new THREE.BoxGeometry(0.1, 0.75, 0.02);
    out.push({ g: cup, m: M(e.x, e.y, e.z + 0.06), c: red }, { g: face, m: M(e.x, e.y, e.z - 0.09), c: red }, { g: band, m: M(e.x, e.y, e.z - 0.11), c: wh }, { g: tag, m: M(e.x + r * 0.5, e.y - r * 0.85 - 0.3, e.z - 0.12), c: red });
  }
  return out;
}
/** סדים לפני ואחרי כל רגל, וקונוסים בקצות הכנפיים ובאף */
function chocksOf(k, type, full) {
  const ck = plainKit('chock'), cone = plainKit('cone'), out = [], S = shapeOf(type);
  for (const l of full.legs) { const my = full.tyres.filter((t) => Math.abs(t.x - l.x) < 1.2 && Math.abs(t.z - l.z) < 3.4), r = my[0].r, a = Math.min(...my.map((t) => t.z)) - r * 0.95, b = Math.max(...my.map((t) => t.z)) + r * 0.95; for (const z of [a, b]) out.push({ g: ck, m: M(l.x, 0.02, z, 0, 1.6, 1.15, 1.15) }); }
  for (const [x, z] of [[S.H - 0.4, S.TE(S.H) + 0.6], [-S.H + 0.4, S.TE(S.H) + 0.6], [S.engOuter + 0.9, S.zLE - 1.4], [-S.engOuter - 0.9, S.zLE - 1.4], [0, S.nz - 1.1]]) out.push({ g: cone, m: M(x, 0.02, z) });
  return out;
}
/** מטוס בטיפול: מדרגות אל הדלת, פיגום ליד המנוע, עגלת כלים וסולם */
function serviceOf(k, type) {
  const b = kitBuilder(), d = doorLocal(type), S = shapeOf(type), e = k.eng.find((q) => q.x > 0) || { x: S.engX, y: 2, z: S.zLE - 2, r: 1 }, yellow = KC.yellow, alu = KC.alu, dark = KC.dark, out = [];
  // פיגום: 3.2 × 1.9 מ', במה בגובה מרכז המנוע, מעקה וסולם, על גלגלים — בצד החיצוני של המנוע
  const X = e.x + e.r + 1.5, Z = e.z + 2.2, H = Math.max(1.5, e.y + 0.25), w = 0.95, l = 1.6;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = X + sx * w, z = Z + sz * l; b.rod([x, 0.24, z], [x, H + 1.05, z], 0.07, yellow); b.cyl(x, 0.13, z, 0.13, 0.09, 'x', KC.tyre, 8); }
  for (const sx of [-1, 1]) { const x = X + sx * w; b.rod([x, 0.45, Z - l], [x, H - 0.2, Z + l], 0.045, yellow); b.rod([x, 0.45, Z + l], [x, H - 0.2, Z - l], 0.045, yellow); b.rod([x, 0.42, Z - l], [x, 0.42, Z + l], 0.05, yellow); if (sx > 0) for (const y of [0.55, 1.05]) b.rod([x, H + y, Z - l], [x, H + y, Z + l], 0.05, yellow); }
  for (const sz of [-1, 1]) { const z = Z + sz * l; b.rod([X - w, 0.42, z], [X + w, 0.42, z], 0.05, yellow); for (const y of [0.55, 1.05]) b.rod([X - w, H + y, z], [X + w, H + y, z], 0.05, yellow); }
  b.box(X, H - 0.05, Z, w * 2 + 0.1, 0.06, l * 2 + 0.1, alu); for (let y = 0.5; y < H; y += 0.3) b.rod([X + w - 0.42, y, Z + l + 0.03], [X + w, y, Z + l + 0.03], 0.035, alu);
  // עגלת כלים אדומה, ארגז, ומכסה מנוע שהורד על משטח
  b.cbox(X - 0.3, 0.16, Z - 3.6, 1.1, 0.8, 0.55, KC.red, 0.03); for (const y of [0.3, 0.5, 0.7]) b.end(Z - 3.6 - 0.285, X - 0.8, X + 0.2, y, y + 0.02, KC.chrome, -1); for (const sx of [-0.4, 0.4]) b.cyl(X - 0.3 + sx, 0.08, Z - 3.6, 0.08, 0.5, 'x', KC.tyre, 8);
  b.cbox(X + 1.9, 0.02, Z + 0.6, 1.3, 0.14, 2.4, '#9c6b3c', 0.02); b.prof([[Z + 1.6, 0.16], [Z - 0.4, 0.16], [Z - 0.2, 0.62], [Z + 0.6, 0.86], [Z + 1.4, 0.62]], 1.1, KC.white, 0.05, X + 1.9); b.cbox(X + 1.7, 0.02, Z - 2.1, 0.7, 0.42, 0.5, KC.blue, 0.03);
  b.rod([-S.engOuter - 1.2, 0, e.z + 1], [-S.engOuter - 0.55, e.y + 1.2, e.z + 1], 0.06, alu); b.rod([-S.engOuter - 1.2, 0, e.z + 1.45], [-S.engOuter - 0.55, e.y + 1.2, e.z + 1.45], 0.06, alu); for (let t = 0.12; t < 1; t += 0.14) b.rod([-S.engOuter - 1.2 + 0.65 * t, (e.y + 1.2) * t, e.z + 1], [-S.engOuter - 1.2 + 0.65 * t, (e.y + 1.2) * t, e.z + 1.45], 0.04, alu); void dark;
  out.push({ g: b.plain() });
  // משאית מדרגות צמודה לדלת (הגובה נמתח לפי הסף)
  const L = 8.0, yT = Math.max(1.2, d.y - 0.05), cx = d.x - L / 2 - 1.15, hh = Math.PI / 2; void hh;
  out.push({ g: plainKit('stairs'), m: M(cx, 0, d.z, Math.PI / 2) }, { g: plainKit('flight'), m: M(cx - L / 2 + 0.4, 0.45, d.z, Math.PI / 2, 1, (yT - 0.45) / 0.94, (L - 0.1) / 5.85) });
  return out;
}

export function createParkDraw({ ctx, root, layout, fleet, parking, props = [] }) {
  const gY = layout.ground + 0.07, U = fleet.unit;
  const planes = parking.planes(), types = [...new Set([...planes.map((p) => p.type), 'AC-NB-01', 'AC-RJ-01', 'AC-QJ-01', 'AC-TP-01', 'AC-TB-01', 'AC-MW-01', 'AC-XW-01', 'AC-LG-01', 'AC-XG-01', 'AC-CG-01', 'AC-HC-01'])];
  const LT = lite(), ids = {}, geos = [], add = (name, parts) => { ids[name] = geos.length; geos.push(pack(parts)); };
  const svcTypes = new Set(planes.filter((p) => p.svc).map((p) => p.type));
  for (const t of types) {
    const k = fleet.kind(t), shade = { g: shadeOf(t), c: SHADE };
    add('full:' + t, [{ g: k.lv[0].geo }]); add('lod:' + t, [{ g: k.lv[1].geo }, ...gearOf(k, 1, U, LT), shade]); add('far:' + t, [{ g: k.far.geo }, shade]);
    add('g0:' + t, gearOf(k, 0, U)); add('cv:' + t, coverOf(k)); add('ck:' + t, chocksOf(k, t, k.far.gear));
    if (svcTypes.has(t)) add('svc:' + t, serviceOf(k, t));
  }
  add('push', [{ g: plainKit('push') }]); add('fuel', [{ g: plainKit('fuel') }]); add('stairs', [{ g: plainKit('stairs') }, { g: plainKit('flight'), m: M(0, 0.45, -3.6, 0, 1, 2.4, 1.35) }]);
  { const b = kitBuilder(); b.rod([0, 0, 0], [0, 0, 1], 0.13, KC.yellow2); add('bar', [{ g: b.plain() }]); }

  const livD = new Float32Array(LIV_W), livT = new THREE.DataTexture(livD, LIV_W, 1, THREE.RedFormat, THREE.FloatType); livT.minFilter = livT.magFilter = THREE.NearestFilter; livT.generateMipmaps = false; livT.needsUpdate = true;
  const mat = fleet.batchMaterial(livT), nV = geos.reduce((n, g) => n + g.attributes.position.count, 0), nI = geos.reduce((n, g) => n + g.index.count, 0);
  const bm = new THREE.BatchedMesh(MAX, nV, nI, mat); bm.name = 'airport-park'; bm.matrixAutoUpdate = false; bm.frustumCulled = false; bm.visible = false;
  bm.userData.tcShadowSet = true; bm.castShadow = true; bm.receiveShadow = true;
  const gid = geos.map((g) => { const id = bm.addGeometry(g); return id; }), tris = geos.map((g) => g.index.count / 3); for (const g of geos) g.dispose();
  // הכדור של כל גאומטריה מחושב עכשיו, ואז המערכים יוצאים מהזיכרון של המשחק (render/keep.js)
  { const sp = new THREE.Sphere(), bx = new THREE.Box3(); for (const id of gid) { bm.getBoundingBoxAt(id, bx); bm.getBoundingSphereAt(id, sp); } try { const K = ctx.api('render'); if (K && K.keepGeometry) K.keepGeometry(bm.geometry); } catch { /* נשארים */ } }
  for (let i = 0; i < MAX; i++) { bm.addInstance(gid[0]); bm.setVisibleAt(i, false); }
  root.add(bm);

  // ---------- מקומות ----------
  const cur = new Int32Array(MAX).fill(0), on = new Uint8Array(MAX), m0 = new THREE.Matrix4(); let used = DYN, livDirty = false;
  function put(i, name, m, row = 0) {
    const g = ids[name]; if (g === undefined) return; if (cur[i] !== g) { bm.setGeometryIdAt(i, gid[g]); cur[i] = g; } bm.setMatrixAt(i, m);
    if (livD[i] !== row) { livD[i] = row; livDirty = true; } if (!on[i]) { on[i] = 1; bm.setVisibleAt(i, true); }
  }
  const hide = (i) => { if (on[i]) { on[i] = 0; bm.setVisibleAt(i, false); } };
  const at = (x, y, z, h, s = 1) => m0.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(0, -h, 0, 'YXZ')), _s.set(1, 1, s));
  // המקום: גלגל האף. y — הקרקע
  const box = new THREE.Box3(), lvl = new Map();
  function rebuild(low, cam) {
    let i = DYN; box.makeEmpty();
    for (const p of planes) {
      if (p.phase !== 'parked') continue; box.expandByPoint(_v.set(p.x, gY, p.z));
      const L = lvl.get(p); if (!L || L.l < 0 || i + 5 > MAX) continue; const row = fleet.rowFor(p.type, p.livery), m = at(p.nx, gY, p.nz, p.heading), t = p.type;
      put(i++, (L.l === 0 ? 'full:' : L.l === 1 ? 'lod:' : 'far:') + t, m, row);
      if (L.l === 0) put(i++, 'g0:' + t, m);
      if (L.s) put(i++, 'ck:' + t, m);
      if (p.cov && L.c) put(i++, 'cv:' + t, m);
      if (p.svc && L.c && ids['svc:' + t] !== undefined) put(i++, 'svc:' + t, m);
    }
    for (const q of props) if (i < MAX && Math.hypot(q.x - cam.x, q.z - cam.z) < COVER) put(i++, q.kind, at(q.x, gY, q.z, q.h));
    for (let j = i; j < used; j++) hide(j); used = i;
    box.expandByPoint(_v.set(box.min.x - 60, gY - 2, box.min.z - 60)); box.expandByPoint(_v.set(box.max.x + 60, gY + 24, box.max.z + 60)); const sp = box.getBoundingSphere(new THREE.Sphere()); bm.boundingSphere = sp; bm.geometry.boundingSphere = sp;
    void low;
  }
  // ---------- התנגשות: רגלי הגלגלים, המנועים הנמוכים והגוף של מטוס חונה (כשהשחקן באזור) ----------
  const solids = new Map(); let city = null;
  function solidsOf(p) {
    const S = shapeOf(p.type), I = p.info, k = fleet.kind(p.type), c = Math.cos(p.heading), s = Math.sin(p.heading), out = [];
    const b = (lx, lz, hx, hz, y0, y1) => { const x = p.nx + lx * c - lz * s, z = p.nz + lx * s + lz * c, ax = Math.abs(hx * c) + Math.abs(hz * s), az = Math.abs(hx * s) + Math.abs(hz * c), q = city.addSolid({ minX: x - ax, maxX: x + ax, minZ: z - az, maxZ: z + az, y0: gY + y0, y1: gY + y1 }); if (q) out.push(q); };
    for (const l of k.far.gear.legs) b(l.x, l.z, l.z ? 0.75 : 0.45, l.z ? 1.3 : 0.6, 0, 2.4);
    for (const e of k.eng) if (!e.small && e.y - e.r < 1.9) b(e.x, e.z + e.r, e.r * 0.85, e.r * 1.1, Math.max(0, e.y - e.r), e.y + e.r);
    for (let z = S.nz + 2.5; z < S.nz + S.L * 0.72; z += 9) b(0, z + 4.5, I.fw * 0.36, 4.5, I.zb + 0.15, I.zb + I.fh);
    return out;
  }
  function solidsStep(cam) {
    const near = !box.isEmpty() && box.distanceToPoint(_v.set(cam.x, gY, cam.z)) < 120;
    if (near && !city) { try { city = ctx.api('city'); } catch { city = null; } if (city && !city.addSolid) city = null; }
    if (!city) return;
    for (const [p, list] of solids) if (!near || p.phase !== 'parked' || !planes.includes(p)) { for (const q of list) city.removeSolid(q); solids.delete(p); }
    if (near) for (const p of planes) if (p.phase === 'parked' && !solids.has(p)) solids.set(p, solidsOf(p));
  }
  // ---------- הטכנאים: שניים על הקרקע ואחד על הפיגום ליד כל מטוס בטיפול. נבנים כשמתקרבים ----------
  let folk = null; const svc = planes.filter((p) => p.svc);
  function folkStep(cam, night, t) {
    const near = svc.some((p) => p.phase === 'parked' && Math.hypot(p.x - cam.x, p.z - cam.z) < FOLK);
    if (!near) { if (folk) folk.group.visible = false; return; }
    if (!folk) {
      const list = [], lin = (q) => { const k = new THREE.Color(q); return [k.r, k.g, k.b]; };
      svc.forEach((p, n) => {
        const S = shapeOf(p.type), e = fleet.kind(p.type).eng.find((q) => q.x > 0) || { x: S.engX, y: 2, z: S.zLE - 2, r: 1 }, c = Math.cos(p.heading), s = Math.sin(p.heading), X = e.x + e.r + 1.5, Z = e.z + 2.2, H = Math.max(1.5, e.y + 0.25);
        const man = (lx, y, lz, face, pose, j) => { const x = p.nx + lx * c - lz * s, z = p.nz + lx * s + lz * c, h = p.heading + face; list.push({ x, y: gY + y, z, yaw: Math.PI - h, pose, L: { kind: 'man', h: 1.72 + 0.04 * ((n + j) % 3), skin: lin(['#c99673', '#b98562', '#d3a583'][(n + j) % 3]), hair: 0.05, shirt: lin('#26303a'), pants: lin(['#26313f', '#3a3f46', '#2b3a52'][(n + j) % 3]), coat: lin(j === 1 ? '#e6d22a' : '#ff7a10'), acc: lin(j === 2 ? '#e0a81c' : '#14171c'), style: STYLE.HIVIS, flags: F.VEST | (j === 2 ? F.CAP : F.KIPPAH) | ((n + j) % 2 ? F.BEARD : 0) } }); };
        man(X - 0.35, H + 0.02, Z, -Math.PI / 2, 2, 0); man(X - 0.3, 0.02, Z - 2.9, Math.PI, 3, 1); man(X + 2.9, 0.02, Z + 0.4, -Math.PI / 2, 3, 2);
      });
      folk = createStanders(list, 'airpark-people'); root.add(folk.group);
    }
    folk.group.visible = true; folk.frame(night, t, cam);
  }

  // ---------- פריים ----------
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), far0 = new Set(); let q0 = null, last = { calls: 0, tris: 0, n: 0 };
  let testCam = null;
  function frame(cam, night, c3, t = 0) {
    if (testCam) { cam = testCam; c3 = null; }
    if (!cam) return; let low = false; try { low = ctx.api('render').quality() === 'low'; } catch { /* בבדיקות */ }
    const R = RANGES[low ? 'low' : 'high']; let ch = parking.dirty() || low !== q0; q0 = low;
    for (const p of planes) {
      if (p.phase !== 'parked') { if (lvl.delete(p)) ch = true; continue; }
      const d = Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z); let L = lvl.get(p); if (!L) { lvl.set(p, (L = { l: -2, s: false, c: false })); ch = true; }
      const h = (v) => (v ? HYST : 0), l = d < R[0] + h(L.l === 0) ? 0 : d < R[1] + h(L.l === 1) ? 1 : d < R[2] + h(L.l === 2) ? 2 : -1, s = d < SMALL + h(L.s), c = d < COVER + h(L.c);
      if (l !== L.l || s !== L.s || c !== L.c) { L.l = l; L.s = s; L.c = c; ch = true; }
    }
    if (ch) { rebuild(low, cam); solidsStep(cam); } else if ((solidT = (solidT + 1) % 60) === 0) solidsStep(cam);
    // הגוררים, מוט הגרירה, ומי שזז רחוק מהמצלמה (ב-low הצי לא מצייר מטוסים על הקרקע מעבר ל-900 מ')
    let i = 0;
    for (const g of parking.tugs()) if (Math.hypot(g.x - cam.x, g.z - cam.z) < COVER) {
      put(i++, 'push', at(g.x, gY, g.z, g.h));
      if (g.p && (g.mode === 'push' || g.mode === 'pull')) { const p = g.p, fx = Math.sin(p.heading), fz = -Math.cos(p.heading), o = hitch(p.info) - 2.7; _o.lookAt(_n.set(p.nx + fx * o, gY + 0.5, p.nz + fz * o), _v.set(p.nx, gY + 0.42, p.nz), _s.set(0, 1, 0)); _o.scale(_s.set(1, 1, -o)); _o.setPosition(p.nx + fx * o, gY + 0.5, p.nz + fz * o); put(i++, 'bar', _o); }
    }
    far0.clear();
    if (low) for (const p of parking.movers()) if (p.h != null && i < DYN && Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) > 840) { put(i++, 'far:' + p.type, at(p.nx, p.y, p.nz, p.heading), fleet.rowFor(p.type, p.livery)); far0.add(p); }
    for (; i < DYN; i++) hide(i);
    for (const p of parking.movers()) fleet.set(p.h, { x: p.x, y: p.y, z: p.z, heading: p.heading, pitch: 0, roll: 0, gear: 1, open: 0, lights: p.lights, visible: !far0.has(p), v: p.v });
    if (livDirty) { livT.needsUpdate = true; livDirty = false; }
    let vis = !!testCam;
    if (c3 && c3.isCamera && !box.isEmpty()) { c3.updateMatrixWorld(); pm.multiplyMatrices(c3.projectionMatrix, c3.matrixWorldInverse); fr.setFromProjectionMatrix(pm, c3.coordinateSystem, c3.reversedDepth); vis = box.distanceToPoint(_v.set(cam.x, cam.y, cam.z)) < R[2] && fr.intersectsBox(box); }
    bm.visible = vis; if (svc.length) folkStep(cam, night, t);
  }
  let solidT = 0;
  if (ctx && (ctx.sync ?? ctx.test)) { globalThis.__airpark = () => api; if (globalThis.PKSIZE) console.log(JSON.stringify(Object.keys(ids).map((n) => [n, geos[ids[n]].attributes.position.count]))); }
  const api = {
    mesh: bm, frame, parking,
    /** לצילומים: המצלמה שלפיה נבחרות הרמות (setCameraOverride חל רק בציור) */
    setTestCamera(p) { testCam = p ? new THREE.Vector3(p.x, p.y, p.z) : null; },
    stats() { let n = 0, tr = 0; for (let i = 0; i < MAX; i++) if (on[i]) { n++; tr += tris[cur[i]]; } last = { visible: bm.visible, n, tris: Math.round(tr), levels: [0, 1, 2].map((l) => [...lvl.values()].filter((q) => q.l === l).length), verts: nV, mb: +((nV * 44 + nI * (nV > 65535 ? 4 : 2)) / 1e6).toFixed(1), folk: folk && folk.group.visible ? folk.count() : 0 }; return last; },
    dispose() { root.remove(bm); bm.dispose(); mat.dispose(); livT.dispose(); if (folk) { root.remove(folk.group); folk.dispose(); } if (city) for (const l of solids.values()) for (const q of l) city.removeSolid(q); solids.clear(); },
  };
  return api;
}
