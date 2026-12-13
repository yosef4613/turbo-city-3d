// הצד של העיר — רכבים חונים (החניון, ההשכרה, מפרצי ההורדה, תור המוניות): InstancedMesh לכל סוג מרכב (hatch/sedan/suv/van/taxi) —
// 5 קריאות ציור לכל הרכבים; צבע לכל רכב (instanceColor). הגוף: שלדה + תא מוטה (זכוכית כהה) + גלגלים + פנסים; מונית — שלט גג.
// קדימה = ‎+x המקומי; heading בעולם: 0 = צפון (‎-Z), עם כיוון השעון — סיבוב סביב Y ב-(π/2 − h).
import * as THREE from 'three';
import { CAR_TYPES } from './layout.js';

export function builder() {
  const P = [], N = [], C = [];
  const v = (p, n, c) => { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); C.push(c[0], c[1], c[2]); };
  const quad = (a, b, c, d, col) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; const n = [nx / l, ny / l, nz / l];
    for (const p of [a, b, c, a, c, d]) v(p, n, col);
  };
  // תיבה אנכית מרוכזת מעוצבת: קצוות x0..x1, y0..y1, z0..z1 (צבע אחד לכל הפנים)
  const box = (x0, y0, z0, x1, y1, z1, col) => {
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col);       // +z
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col);       // -z
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col);       // +x
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col);       // -x
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col);       // up
    quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col);       // down
  };
  // תא נוסעים: חתך טרפז (x: חזית/אחור, y: גובה), רוחב ±w — צדדים בזכוכית, גג בצבע הגוף
  const cabin = (xb0, xb1, xt0, xt1, yb, yt, w, glass, roof, wt = w * 0.86) => {
    const f = (xb, xt, k) => ({ xb, xt, k });
    // צד ‎+z
    quad([xb0, yb, w], [xb1, yb, w], [xt1, yt, wt], [xt0, yt, wt], glass);
    // צד ‎-z
    quad([xb1, yb, -w], [xb0, yb, -w], [xt0, yt, -wt], [xt1, yt, -wt], glass);
    // שמשה קדמית (‎+x) ואחורית (‎-x)
    quad([xb1, yb, w], [xb1, yb, -w], [xt1, yt, -wt], [xt1, yt, wt], glass);
    quad([xb0, yb, -w], [xb0, yb, w], [xt0, yt, wt], [xt0, yt, -wt], glass);
    // גג
    quad([xt0, yt, wt], [xt1, yt, wt], [xt1, yt, -wt], [xt0, yt, -wt], roof);
  };
  // גלגל: מנסרה בעלת 8 צלעות סביב ציר z
  const wheel = (cx, cy, cz, r, hw, col) => {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      const p0 = [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r], p1 = [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r];
      quad([p0[0], p0[1], cz + hw], [p1[0], p1[1], cz + hw], [p1[0], p1[1], cz - hw], [p0[0], p0[1], cz - hw], col);
      for (const s of [-1, 1]) {
        const z = cz + s * hw;
        const t = [[cx, cy, z], s > 0 ? [p0[0], p0[1], z] : [p1[0], p1[1], z], s > 0 ? [p1[0], p1[1], z] : [p0[0], p0[1], z]];
        for (const q of t) v(q, [0, 0, s], col);
      }
    }
  };
  const build = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.computeBoundingSphere();
    return g;
  };
  return { box, cabin, wheel, quad, build, count: () => P.length / 3 };
}

const WHITE = [1, 1, 1], GLASS = [0.07, 0.1, 0.13], TYRE = [0.05, 0.05, 0.055], LIGHTF = [1, 0.95, 0.75], LIGHTR = [0.75, 0.05, 0.04];

/** גיאומטריה של סוג מרכב. מרכז הרכב (0,0,0) על הקרקע; קדימה ‎+x */
export function carGeometry(type) {
  const taxi = type === 'taxi';
  const T = CAR_TYPES[taxi ? 'sedan' : type] || CAR_TYPES.sedan;
  const b = builder();
  const L = T.L, W = T.W, hw = W / 2, hv = 0.3;
  // שלדה
  b.box(-L / 2, 0.3, -hw, L / 2, 0.82, hw, WHITE);
  // גלגלים (בולטים מעט)
  for (const x of [-L * 0.31, L * 0.31]) for (const s of [-1, 1]) b.wheel(x, 0.32, s * (hw - 0.04), 0.32, 0.13, TYRE);
  // תא
  const yb = 0.82, yt = T.H - 0.04;
  if (type === 'van') { b.cabin(-L * 0.46, L * 0.42, -L * 0.46, L * 0.2, yb, yt, hw * 0.97, GLASS, WHITE, hw * 0.94); }
  else if (type === 'suv') { b.cabin(-L * 0.42, L * 0.24, -L * 0.40, L * 0.08, yb, yt, hw * 0.95, GLASS, WHITE, hw * 0.88); }
  else if (type === 'hatch') { b.cabin(-L * 0.38, L * 0.2, -L * 0.34, L * 0.02, yb, yt, hw * 0.93, GLASS, WHITE, hw * 0.84); }
  else { b.cabin(-L * 0.28, L * 0.18, -L * 0.2, L * 0.02, yb, yt, hw * 0.93, GLASS, WHITE, hw * 0.84); }
  // פנסים קדמיים ואחוריים (ריבועים על הפנים) ופגושים (פנים בלבד)
  for (const sd of [-1, 1]) {
    const z0 = sd * (hw - 0.3) - 0.14, z1 = sd * (hw - 0.3) + 0.14;
    b.quad([L / 2 + 0.01, 0.55, z0], [L / 2 + 0.01, 0.55, z1], [L / 2 + 0.01, 0.72, z1], [L / 2 + 0.01, 0.72, z0], sd > 0 ? LIGHTF : LIGHTF);
    b.quad([-L / 2 - 0.01, 0.58, z1], [-L / 2 - 0.01, 0.58, z0], [-L / 2 - 0.01, 0.72, z0], [-L / 2 - 0.01, 0.72, z1], LIGHTR);
  }
  b.quad([L / 2 + 0.012, 0.3, hw - 0.1], [L / 2 + 0.012, 0.3, -hw + 0.1], [L / 2 + 0.012, 0.45, -hw + 0.1], [L / 2 + 0.012, 0.45, hw - 0.1], TYRE);
  b.quad([-L / 2 - 0.012, 0.3, -hw + 0.1], [-L / 2 - 0.012, 0.3, hw - 0.1], [-L / 2 - 0.012, 0.45, hw - 0.1], [-L / 2 - 0.012, 0.45, -hw + 0.1], TYRE);
  if (taxi) {
    // שלט גג "TAXI": תיבה בהירה
    b.box(-0.2, yt, -0.3, 0.2, yt + 0.2, 0.3, [1, 1, 0.85]);
  }
  return b.build();
}

/** יוצר את כל הרכבים: cars [{x,z,h,type,color,taxi}] → { group, count } — Mesh מוזמן לכל סוג; y — גובה הקרקע בנקודה */
export function buildCars(cars, groundY) {
  const group = new THREE.Group();
  group.name = 'landside-cars';
  // קבוצות לפי אזור (חניון / השכרה / חזית): כל קבוצה — Mesh מוזמן לכל סוג; נחתכות לחוד לפי שדה הראייה
  const byKey = new Map();
  for (const c of cars) {
    const area = c.lot === 'east' ? 'east' : c.lot === 'rent' ? 'rent' : 'front';
    const k = area + ':' + (c.taxi ? 'taxi' : (c.type || 'sedan'));
    if (!byKey.has(k)) byKey.set(k, []);
    byKey.get(k).push(c);
  }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), V = new THREE.Vector3(), Yaxis = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  const geos = new Map();
  let total = 0, meshes = 0;
  for (const [key, list] of byKey) {
    const type = key.split(':')[1];
    if (!geos.has(type)) geos.set(type, carGeometry(type));
    const mesh = new THREE.InstancedMesh(geos.get(type), mat, list.length);
    mesh.name = 'landside-cars-' + key.replace(':', '-');
    list.forEach((c, i) => {
      Q.setFromAxisAngle(Yaxis, Math.PI / 2 - c.h);
      V.set(c.x, (groundY ? groundY(c.x, c.z) : 3) + 0.02, c.z);
      M.compose(V, Q, S);
      mesh.setMatrixAt(i, M);
      mesh.setColorAt(i, col.set(c.color || '#cccccc'));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.castShadow = false; mesh.receiveShadow = false; mesh.userData.tcShadowSet = true;
    group.add(mesh);
    total += list.length; meshes++;
  }
  return { group, count: total, meshes, material: mat };
}
