// הרכבל — החלקים הנעים: 8 קרונות (רשת מופעים אחת), נוסעים בקרונות (רשת מופעים שנייה: גברים וילדים בלבד) והכבלים (רשת קווים אחת).
// סך הכול 3 קריאות ציור, ורק כשהמצלמה בטווח של הקו. הקרונות: גוף עם חלונות (זכוכית "מנוקדת" — חצי שקיפות בלי מעבר שקוף),
// דלתות הזזה שנפתחות ברציף (aK + iOpen בשיידר), מנורת תקרה וחלונות זוהרים בלילה (U.uNight של העיר).
// קואורדינטות הקרון: מקור = נקודת האחיזה בכבל, X ימינה, Y למעלה, ‎-Z קדימה (כיוון הנסיעה). הרצפה ב-‎-3.9 מ'.
import * as THREE from 'three';
import { U } from '../materials.js';

const c3 = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const COL = {
  teal: c3('#0b6a64'), tealD: c3('#04514e'), red: c3('#b3261e'), sand: c3('#f2d28e'), cream: c3('#e8e1cf'), dark: c3('#23272b'),
  glass: c3('#2c4f5c'), floor: c3('#5d625f'), seat: c3('#8a5a34'), lamp: c3('#ffe2a8'), steel: c3('#8d9a96'),
  skin: [c3('#e0ae88'), c3('#c98e69'), c3('#f0c8a4')], coat: [c3('#1c1d21'), c3('#2a3140'), c3('#3a2f28'), c3('#4a4f55')], shirt: [c3('#e9e9e4'), c3('#9fb6c9'), c3('#c8b18a')],
};

class MB { // מרכיב רשת פשוט: מיקום, נורמל, צבע, aK = (סוג, זוהר)
  constructor() { this.p = []; this.n = []; this.c = []; this.k = []; }
  quad(a, b, c, d, color, kind = 0, glow = 0) { // נורמל מהסדר a,b,c,d
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const q of [a, b, c, a, c, d]) { this.p.push(q[0], q[1], q[2]); this.n.push(nx, ny, nz); this.c.push(color[0], color[1], color[2]); this.k.push(kind, glow); }
  }
  // קופסה (כל הפאות החיצוניות); sides: דגל לפי פאה {px,nx,py,ny,pz,nz}
  box(x0, y0, z0, x1, y1, z1, color, kind = 0, glow = 0, skip = '') {
    const P = (x, y, z) => [x, y, z];
    if (!skip.includes('+x')) this.quad(P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), color, kind, glow);
    if (!skip.includes('-x')) this.quad(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), color, kind, glow);
    if (!skip.includes('+y')) this.quad(P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0), color, kind, glow);
    if (!skip.includes('-y')) this.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), color, kind, glow);
    if (!skip.includes('+z')) this.quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), color, kind, glow);
    if (!skip.includes('-z')) this.quad(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), color, kind, glow);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aK', new THREE.Float32BufferAttribute(this.k, 2));
    g.computeBoundingSphere();
    return g;
  }
}

// ---- גוף הקרון ----
const HX = 1.0, HZ = 1.3, FL = -3.85, RF = -1.55; // חצי רוחב, חצי אורך, רצפה, תקרה
export function cabinGeometry() {
  const m = new MB();
  // רצפה (פנים) ותחתית
  m.quad([-HX, FL, HZ], [HX, FL, HZ], [HX, FL, -HZ], [-HX, FL, -HZ], COL.floor);
  m.quad([-HX, FL - 0.1, -HZ], [HX, FL - 0.1, -HZ], [HX, FL - 0.1, HZ], [-HX, FL - 0.1, HZ], COL.dark);
  m.box(-HX, FL - 0.1, -HZ, HX, FL, HZ, COL.dark, 0, 0, '+y-y'); // שפת הרצפה
  // קירות תחתונים ועליונים — מכל צד: פאה חיצונית (צבע) ופאה פנימית (קרם) כדי שמבפנים לא רואים "דרך" הקיר
  const wall = (x, z0, z1, y0, y1, color, out) => { // x קבוע (קיר צדדי)
    const s = out;
    m.quad([x * s, y0, s > 0 ? z1 : z0], [x * s, y0, s > 0 ? z0 : z1], [x * s, y1, s > 0 ? z0 : z1], [x * s, y1, s > 0 ? z1 : z0], color);
  };
  void wall;
  const sideWall = (sx, z0, z1, y0, y1, color, kind = 0, glow = 0, xo = 0) => {
    const x = sx * (HX + xo);
    // חיצוני (פונה החוצה) + פנימי (פונה פנימה)
    const a = [x, y0, sx > 0 ? z1 : z0], b = [x, y0, sx > 0 ? z0 : z1], c = [x, y1, sx > 0 ? z0 : z1], d = [x, y1, sx > 0 ? z1 : z0];
    m.quad(a, b, c, d, color, kind, glow);
    if (kind === 0) m.quad([x - sx * 0.01, y0, sx > 0 ? z0 : z1], [x - sx * 0.01, y0, sx > 0 ? z1 : z0], [x - sx * 0.01, y1, sx > 0 ? z1 : z0], [x - sx * 0.01, y1, sx > 0 ? z0 : z1], COL.cream);
  };
  const endWall = (sz, x0, x1, y0, y1, color, kind = 0, glow = 0) => {
    const z = sz * HZ;
    // sz>0 — קיר אחורי (פונה ‎+Z), sz<0 — קדמי (פונה ‎-Z)
    m.quad([sz > 0 ? x0 : x1, y0, z], [sz > 0 ? x1 : x0, y0, z], [sz > 0 ? x1 : x0, y1, z], [sz > 0 ? x0 : x1, y1, z], color, kind, glow);
    if (kind === 0) m.quad([sz > 0 ? x1 : x0, y0, z - sz * 0.01], [sz > 0 ? x0 : x1, y0, z - sz * 0.01], [sz > 0 ? x0 : x1, y1, z - sz * 0.01], [sz > 0 ? x1 : x0, y1, z - sz * 0.01], COL.cream);
  };
  const yW0 = FL + 0.85, yW1 = FL + 1.95; // תחתית/ראש הפס הזכוכית
  for (const sx of [-1, 1]) {
    sideWall(sx, -HZ, HZ, FL, yW0, COL.teal);                       // פאנל תחתון
    sideWall(sx, -HZ, HZ, yW0 - 0.14, yW0, COL.red);                // פס אדום
    sideWall(sx, -HZ, HZ, yW1, RF, COL.teal);                       // פס עליון
    for (const z of [-HZ + 0.05, -0.55, 0.55, HZ - 0.05]) { // עמודים (מסגרת חול)
      sideWall(sx, z - 0.02, z + 0.02, yW0, yW1, COL.sand, 0, 0, 0.012);
    }
    sideWall(sx, -HZ + 0.1, -0.6, yW0, yW1, COL.glass, 1, 0.6);    // זכוכית קבועה
    sideWall(sx, 0.6, HZ - 0.1, yW0, yW1, COL.glass, 1, 0.6);
    sideWall(sx, -0.5, 0.5, yW0, yW1, COL.glass, 3, 0.6, 0.03);  // דלת הזזה (זכוכית) — זזה קדימה כשהיא נפתחת
    for (const z of [-0.5, 0.5]) sideWall(sx, z - 0.025, z + 0.025, yW0, yW1, COL.sand, 2, 0, 0.035); // מסגרת הדלת
    sideWall(sx, -0.5, 0.5, yW0, yW0 + 0.06, COL.sand, 2, 0, 0.035);
    sideWall(sx, -0.5, 0.5, yW1 - 0.06, yW1, COL.sand, 2, 0, 0.035);
  }
  for (const sz of [-1, 1]) {
    endWall(sz, -HX, HX, FL, yW0, COL.teal);
    endWall(sz, -HX, HX, yW1, RF, COL.teal);
    endWall(sz, -HX + 0.1, HX - 0.1, yW0, yW1, COL.glass, 1, 0.6);
    for (const x of [-HX + 0.03, HX - 0.03]) { const z = sz * HZ; m.box(x - 0.03, yW0, z - 0.03, x + 0.03, yW1, z + 0.03, COL.sand); }
  }
  // תקרה: גג עם בליטה, מנורה פנימית, תושבת
  m.box(-HX - 0.1, RF, -HZ - 0.12, HX + 0.1, RF + 0.14, HZ + 0.12, COL.sand, 0, 0, '-y');
  m.quad([-HX, RF, -HZ], [HX, RF, -HZ], [HX, RF, HZ], [-HX, RF, HZ], COL.cream); // תקרה (פונה למטה)
  m.quad([-0.35, RF - 0.01, -0.5], [0.35, RF - 0.01, -0.5], [0.35, RF - 0.01, 0.5], [-0.35, RF - 0.01, 0.5], COL.lamp, 0, 1);
  m.box(-HX - 0.1, RF + 0.14, -HZ - 0.12, HX + 0.1, RF + 0.2, HZ + 0.12, COL.red, 0, 0, '-y+y');
  m.box(-HX * 0.8, RF + 0.14, -HZ * 0.8, HX * 0.8, RF + 0.3, HZ * 0.8, COL.tealD, 0, 0, '-y');
  // זרוע התלייה והמחבק על הכבל
  m.box(-0.07, RF + 0.3, -0.07, 0.07, -0.42, 0.07, COL.steel);
  m.box(-0.22, -0.42, -0.45, 0.22, -0.02, 0.45, COL.dark);
  m.box(-0.08, -0.02, -0.7, 0.08, 0.14, 0.7, COL.steel); // הגלגלון על הכבל
  // ספסלים (שניים — בקצוות)
  for (const sz of [-1, 1]) {
    m.box(-HX + 0.12, FL, sz * 0.85 - 0.22, HX - 0.12, FL + 0.4, sz * 0.85 + 0.22, COL.seat, 0, 0, '-y');
    m.box(-HX + 0.12, FL + 0.4, sz * 1.1 - 0.04, HX - 0.12, FL + 0.9, sz * 1.1 + 0.04, COL.seat);
  }
  return m.geometry();
}

// ---- נוסעים: שלושה בכל קרון — שני גברים (כובע/כיפה) וילד ----
export function peopleGeometry() {
  const m = new MB();
  const sit = (x, z, faceZ, kind, i) => { // faceZ: ‎+1 — פונה ל-Z+ ; kind: 'man' | 'boy'
    const k = kind === 'man' ? 1 : 0.72;
    const y0 = FL + 0.4; // גובה הישיבה
    const coat = COL.coat[i % COL.coat.length], skin = COL.skin[i % COL.skin.length], shirt = COL.shirt[i % COL.shirt.length];
    const dz = faceZ;
    // ירכיים וברכיים
    m.box(x - 0.18 * k, y0, z - 0.02 * dz, x + 0.18 * k, y0 + 0.14 * k, z + 0.46 * dz * k, coat, 0, 0, '');
    m.box(x - 0.17 * k, FL + 0.02, z + 0.4 * dz * k, x + 0.17 * k, y0 + 0.14 * k, z + 0.54 * dz * k, coat);
    // גו
    m.box(x - 0.21 * k, y0 + 0.14 * k, z - 0.15 * k, x + 0.21 * k, y0 + 0.72 * k, z + 0.15 * k, kind === 'man' ? coat : shirt);
    if (kind === 'man') m.box(x - 0.07, y0 + 0.5 * k, z + 0.15 * dz * k, x + 0.07, y0 + 0.72 * k, z + 0.17 * dz * k, shirt); // חולצה מתחת לז'קט
    // ראש
    m.box(x - 0.1 * k, y0 + 0.74 * k, z - 0.1 * k, x + 0.1 * k, y0 + 0.74 * k + 0.22 * k, z + 0.11 * k, skin);
    // כובע שחור (גברים) / כובע קטן (ילד)
    if (kind === 'man') { m.box(x - 0.15, y0 + 0.96 * k, z - 0.14, x + 0.15, y0 + 0.99 * k, z + 0.14, COL.dark); m.box(x - 0.11, y0 + 0.99 * k, z - 0.1, x + 0.11, y0 + 1.1 * k, z + 0.1, COL.dark); }
    else m.box(x - 0.1, y0 + 0.74 * k + 0.2 * k, z - 0.1, x + 0.1, y0 + 0.74 * k + 0.26 * k, z + 0.1, COL.tealD);
    // זרועות
    for (const s of [-1, 1]) m.box(x + s * 0.21 * k - 0.04, y0 + 0.34 * k, z - 0.07, x + s * 0.21 * k + 0.04, y0 + 0.7 * k, z + 0.07, kind === 'man' ? coat : shirt);
  };
  sit(-0.4, -0.85, 1, 'man', 0);   // על הספסל הקדמי פונה לאחור
  sit(0.35, -0.85, 1, 'boy', 1);
  sit(0.0, 0.85, -1, 'man', 2);    // על הספסל האחורי פונה קדימה
  return m.geometry();
}

function cabinMaterial() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNightC = U.uNight;
    sh.vertexShader = 'attribute vec2 aK;\nattribute float iOpen;\nvarying float vGl;\nvarying float vGlow;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGl = aK.x; vGlow = aK.y;\nif (aK.x > 1.5) transformed.z -= iOpen * 0.95;');
    sh.fragmentShader = 'varying float vGl;\nvarying float vGlow;\nuniform float uNightC;\n' + sh.fragmentShader
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif ((vGl > 0.5 && vGl < 1.5) || vGl > 2.5) { if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 1.0) discard; }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat isG = ((vGl > 0.5 && vGl < 1.5) || vGl > 2.5) ? 1.0 : 0.0;\ntotalEmissiveRadiance += mix(diffuseColor.rgb, vec3(1.0, 0.8, 0.5), isG) * vGlow * uNightC * 2.1;');
  };
  mat.customProgramCacheKey = () => 'tc3d-cablecar-cabin';
  return mat;
}

// טווחי ציור (מ' מהקו): הכבל — עד 1.7 ק"מ (קו אחד), הקרונות והנוסעים — עד 700 מ' (רחוק מזה הם פחות מ-3 פיקסלים)
const RANGE_ROPE = 1700, RANGE_CAB = 700;
const OCCUPIED = [true, false, true, true, false, true, true, false];

export function createCabins({ plan, root }) {
  const N = plan.C.cabins;
  const group = new THREE.Group();
  group.name = 'cablecar';
  const mat = cabinMaterial();
  const body = new THREE.InstancedMesh(cabinGeometry(), mat, N);
  const open = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
  open.setUsage(THREE.DynamicDrawUsage);
  body.geometry.setAttribute('iOpen', open);
  body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  body.name = 'cablecar-cabins'; body.frustumCulled = true; body.castShadow = false; body.receiveShadow = false;
  const people = new THREE.InstancedMesh(peopleGeometry(), mat, N);
  people.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  people.name = 'cablecar-passengers'; people.frustumCulled = true; people.castShadow = false; people.receiveShadow = false;

  // הכבלים: שני קווים + קשתות בגלגלים, בדגימה כל ~6 מ'
  const pos = [];
  const seg = (ax, ay, az, bx, by, bz) => pos.push(ax, ay, az, bx, by, bz);
  const LS = plan.L;
  const o = {}, o2 = {};
  for (const side of [-1, 1]) {
    const off = side * plan.C.gauge / 2;
    let prev = null;
    for (let S = 0; S <= LS + 0.01; S += 6) {
      const s = Math.min(S, LS);
      plan.ropeAt(s, off, o);
      if (prev) seg(prev[0], prev[1], prev[2], o.x, o.y, o.z);
      prev = [o.x, o.y, o.z];
    }
  }
  for (const [S, sg] of [[0, -1], [LS, 1]]) { // חצי עיגול סביב הגלגל (בעליונה — לכיוון הרחק מהקו, בתחתונה — מעבר לקצה)
    plan.sampleLine(S, o2);
    let prev = null;
    for (let i = 0; i <= 12; i++) {
      const ph = (i / 12) * Math.PI, c = Math.cos(ph) * plan.R, s2 = Math.sin(ph) * plan.R;
      const p = [o2.x + sg * (o2.nx * c + o2.dx * s2), o2.y, o2.z + sg * (o2.nz * c + o2.dz * s2)];
      if (prev) seg(prev[0], prev[1], prev[2], p[0], p[1], p[2]);
      prev = p;
    }
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  lg.computeBoundingSphere();
  const rope = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x1b1f22 }));
  rope.name = 'cablecar-ropes'; rope.frustumCulled = true;

  // כדור תוחם קבוע לכל הקו (הקרונות מכל הקו) — חיתוך ראייה בלי לחשב מחדש בכל פריים
  const mid = plan.ropeAt(LS / 2, 0, {}), sph = new THREE.Sphere(new THREE.Vector3((plan.top.x + plan.bottom.x) / 2, mid.y, (plan.top.z + plan.bottom.z) / 2), LS / 2 + 30);
  body.boundingSphere = sph.clone(); people.boundingSphere = sph.clone();
  for (const m of [rope, body, people]) { m.castShadow = false; m.receiveShadow = false; m.userData.tcShadowSet = true; m.userData.shadow = false; } // בלי הטלת צל (מערכת הצל של render מוסיפה אחרת קריאה נוספת לכל רשת)
  group.add(rope, body, people);
  body.visible = people.visible = rope.visible = false;
  if (root) root.add(group);

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), S0 = new THREE.Vector3(0, 0, 0);
  const poses = [];
  for (let i = 0; i < N; i++) poses.push({});
  const state = { riderCabin: -1, hide: false };
  // המרחק הקטן ביותר של המצלמה מהקו (תחנות ועמודים)
  const pts = [[plan.top.x, plan.top.z], [plan.bottom.x, plan.bottom.z], ...plan.nodes.map((n) => [n.x, n.z])];
  const camDist = (cx, cz) => { let d = 1e9; for (const p of pts) d = Math.min(d, Math.hypot(p[0] - cx, p[1] - cz)); return d; };

  // t — שעון הרכבל (שניות). cam — {x,y,z} של המצלמה. כל קריאה מעדכנת מצב קרונות (גם כשלא מצוירים — בקצב נמוך)
  function update(t, cam, force = false) {
    const cd = cam ? camDist(cam.x, cam.z) : 0;
    const on = force || cd < RANGE_CAB;
    rope.visible = force || cd < RANGE_ROPE; body.visible = on;
    if (state.hide) { rope.visible = body.visible = people.visible = false; return poses; }
    if (!on) { people.visible = false; return poses; } // רחוק: המיקומים מחושבים רק בתחנה (index.js, step) ובנסיעה (force)
    for (let i = 0; i < N; i++) plan.cabinAt(i, t, poses[i]);
    let np = false;
    for (let i = 0; i < N; i++) {
      const p = poses[i];
      const sw = Math.sin(t * 0.9 + i * 1.7), sw2 = Math.sin(t * 0.53 + i * 0.9);
      const slow = p.speed < 2 ? 0.25 : 1;
      const w = state.sway && i === state.riderCabin ? state.sway : null;
      E.set(0.012 * sw2 * slow + (w ? w.x : 0), -p.heading, 0.016 * sw * slow + (w ? w.z : 0));
      Q.setFromEuler(E);
      V.set(p.x, p.y, p.z);
      M.compose(V, Q, S1);
      body.setMatrixAt(i, M);
      open.setX(i, p.door);
      const occ = OCCUPIED[i % OCCUPIED.length] && i !== state.riderCabin && (!cam || Math.hypot(p.x - cam.x, p.z - cam.z) < 420);
      if (occ) { np = true; people.setMatrixAt(i, M); } else { M.compose(V, Q, S0); people.setMatrixAt(i, M); }
    }
    body.instanceMatrix.needsUpdate = true; people.instanceMatrix.needsUpdate = true; open.needsUpdate = true;
    people.visible = np;
    return poses;
  }
  return { group, body, people, rope, poses, update, state, material: mat, dispose() { for (const m of [body, people]) m.geometry.dispose(); lg.dispose(); mat.dispose(); } };
}
