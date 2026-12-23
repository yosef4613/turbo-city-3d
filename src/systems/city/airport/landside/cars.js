// הצד של העיר — רכבים חונים (החניון, ההשכרה, מפרצי ההורדה, תור המוניות): InstancedMesh לכל סוג מרכב (hatch/sedan/suv/van/taxi) —
// 5 קריאות ציור לכל הרכבים; צבע לכל רכב (instanceColor). הגוף: שלדה + תא מוטה (זכוכית כהה) + גלגלים + פנסים; מונית — שלט גג.
// קדימה = ‎+x המקומי; heading בעולם: 0 = צפון (‎-Z), עם כיוון השעון — סיבוב סביב Y ב-(π/2 − h).
import * as THREE from 'three';
import { Geo } from '../../geo.js';
import { K } from '../../materials.js';
import { carPart } from '../../street/parked_kinds.js';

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

// הדגמים — הצללית הרחוקה של הרכבים החונים ברחוב (street/parked_kinds.js, מהחתכים של הרכבים האמיתיים), ועליה גלגלים עם חישורים
const MODEL = { hatch: 'hatch', sedan: 'sedan', suv: 'suv', van: 'minivan', taxi: 'turbo_taxi' };
/** גיאומטריה של סוג מרכב. מרכז הרכב (0,0,0) על הקרקע; קדימה ‎+x. aPaint = 1 — צבע הרכב (השאר — צבע קבוע) */
export function carGeometry(type) {
  const g = new Geo(2048);
  carPart(MODEL[type] || 'sedan', 'wheels', (f) => { f(g); });
  const n = g.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), A = new Float32Array(n);
  for (let i = 0; i < n; i++) { // קדימה שם = ‎-z; כאן ‎+x
    P[i * 3] = -g.p[i * 3 + 2]; P[i * 3 + 1] = g.p[i * 3 + 1]; P[i * 3 + 2] = g.p[i * 3];
    N[i * 3] = -g.n[i * 3 + 2]; N[i * 3 + 1] = g.n[i * 3 + 1]; N[i * 3 + 2] = g.n[i * 3];
    const k = g.q[i * 4], gl = k === K.CARGLASS ? 4 : 1; A[i] = k === K.CARPAINT ? 1 : 0;
    for (let j = 0; j < 3; j++) C[i * 3 + j] = g.c[i * 3 + j] * gl;
  }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.BufferAttribute(P, 3)); b.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  b.setAttribute('color', new THREE.BufferAttribute(C, 3)); b.setAttribute('aPaint', new THREE.BufferAttribute(A, 1));
  return b;
}

/** יוצר את כל הרכבים כרשת אחת ממוזגת (קריאת ציור אחת, צבעים אפויים בקודקודים): cars [{x,z,h,type,color,taxi}] → { group, count, meshes }.
 *  (גרסה קודמת: InstancedMesh לכל סוג/אזור — 11 קריאות; המתאם ביקש ≤ +4 קריאות לכל הצד של העיר.) */
export function buildCars(cars, groundY) {
  const group = new THREE.Group();
  group.name = 'landside-cars';
  const geos = new Map();
  let nv = 0;
  const parts = cars.map((c) => {
    const type = c.taxi ? 'taxi' : (c.type || 'sedan');
    if (!geos.has(type)) geos.set(type, carGeometry(type));
    const g = geos.get(type); nv += g.attributes.position.count;
    return { c, g };
  });
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), Cc = new Float32Array(nv * 3);
  const col = new THREE.Color();
  let o = 0;
  for (const { c, g } of parts) {
    const pa = g.attributes.position.array, na = g.attributes.normal.array, ca = g.attributes.color.array, n = pa.length / 3;
    col.set(c.color || '#cccccc');
    const ang = Math.PI / 2 - c.h, cs = Math.cos(ang), sn = Math.sin(ang);
    const y0 = (groundY ? groundY(c.x, c.z) : 3) + 0.02;
    for (let i = 0; i < n; i++) {
      const x = pa[i * 3], y = pa[i * 3 + 1], z = pa[i * 3 + 2];
      // סיבוב סביב Y (three: x' = x·cos + z·sin, z' = −x·sin + z·cos)
      P[(o + i) * 3] = c.x + x * cs + z * sn; P[(o + i) * 3 + 1] = y0 + y; P[(o + i) * 3 + 2] = c.z - x * sn + z * cs;
      const nx = na[i * 3], nz = na[i * 3 + 2];
      N[(o + i) * 3] = nx * cs + nz * sn; N[(o + i) * 3 + 1] = na[i * 3 + 1]; N[(o + i) * 3 + 2] = -nx * sn + nz * cs;
      // צבע הקודקוד × צבע הרכב (לבן בגוף = צבע הרכב; זכוכית/צמיגים כהים נשארים כהים)
      const on = g.attributes.aPaint.array[i];
      Cc[(o + i) * 3] = ca[i * 3] * (on ? col.r : 1); Cc[(o + i) * 3 + 1] = ca[i * 3 + 1] * (on ? col.g : 1); Cc[(o + i) * 3 + 2] = ca[i * 3 + 2] * (on ? col.b : 1);
    }
    o += n;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
  geo.computeBoundingSphere();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'landside-cars-merged';
  mesh.castShadow = false; mesh.receiveShadow = false; mesh.userData.tcShadowSet = true;
  group.add(mesh);
  for (const g of geos.values()) g.dispose();
  return { group, count: cars.length, meshes: 1, tris: nv / 3, material: mat };
}
