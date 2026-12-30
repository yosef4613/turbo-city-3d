// אגם הצפון (r8-north) — פני המים: רשת אחת, קריאת ציור אחת, באותו חומר ואותה תוכנית שיידר של אגמי הפארקים (parks/water.js):
// אדוות, השתקפות השמיים וצמרות היער, גוון טורקיז ליד החוף, ברבורים וברווזים ששטים בשיידר, ועלי נופר.
// aCol.r — קרבה לחוף (0..1); aA — מסלול הציפור; aM — הסוג (0 מים · 2 ציפור · 3 צומח).
import * as THREE from 'three';
import { lakeMaterial } from '../parks/water.js';
import { swan, duck } from '../parks/birds.js';
import { LAKE, NPIER, lakeEdge, lakeRing } from '../../../shared/north.js';
import { WATER, ring8 } from '../../../shared/north8.js';

const TAU = Math.PI * 2;
/** האגם הצר של כפר הנשר (r8-ch8): אותו חומר, בלי ציפורים ובלי נופר */
export function createLake8() {
  const P = [], CO = [], wy = WATER.y, N = 64, lv = [[-1.2, 1], [1, 0.95], [4, 0.62], [9, 0.25], [15, 0.05]], R = lv.map(([d]) => ring8(N, -d)), v = (p, s) => { P.push(p[0], 0, p[1]); CO.push(s, 0, 0); };
  for (let i = 0; i < N; i++) { const j = (i + 1) % N; for (let k = 0; k + 1 < lv.length; k++) { const a = R[k][i], b = R[k][j], c = R[k + 1][j], d = R[k + 1][i], s = lv[k][1], t = lv[k + 1][1]; v(a, s); v(b, s); v(c, t); v(a, s); v(c, t); v(d, t); } }
  // האמצע: האליפסה ארוכה, ולכן רצועה בין שני הצדדים (i מול N-i)
  const I = R[lv.length - 1]; for (let i = 0; i < N / 2; i++) { const a = I[i], b = I[i + 1], c = I[(N - i - 1) % N], d = I[(N - i) % N]; v(a, 0.05); v(b, 0.05); v(c, 0.05); v(a, 0.05); v(c, 0.05); v(d, 0.05); }
  const n = P.length / 3, g = new THREE.BufferGeometry(), f = (a, k) => new THREE.Float32BufferAttribute(a, k); g.setAttribute('position', f(P, 3)); g.setAttribute('aCol', f(CO, 3)); g.setAttribute('aA', f(new Float32Array(n * 4), 4)); g.setAttribute('aM', f(new Float32Array(n), 1)); g.setAttribute('aN', new THREE.BufferAttribute(new Int8Array(n * 4), 4, true));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(WATER.x, 0, WATER.z), 135); g.boundingBox = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(WATER.x, 0, WATER.z), new THREE.Vector3(280, 2, 70));
  const m = new THREE.Mesh(g, lakeMaterial()); m.name = 'city-north-lake8'; m.position.y = wy; m.updateMatrix(); m.matrixAutoUpdate = false; m.visible = false; m.userData.tcShadowSet = true; m.castShadow = m.receiveShadow = false; return m;
}
export function createLake() {
  const P = [], CO = [], A = [], M = [], B = [], wy = LAKE.y, O4 = [0, 0, 0, 0];
  const v = (x, y, z, c, a, m) => { P.push(x, y - wy, z); CO.push(c[0], c[1], c[2]); A.push(a[0], a[1], a[2], a[3]); M.push(m); };
  // טבעות לפי המרחק מהחוף: [מטרים פנימה, קרבה לשפה]
  const N = 72, lv = [[-1.2, 1], [1.2, 0.97], [4, 0.72], [10, 0.36], [24, 0.06], [48, 0]], R = lv.map(([d]) => lakeRing(N, -d));
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    for (let k = 0; k + 1 < lv.length; k++) {
      const a = R[k][i], b = R[k][j], c = R[k + 1][j], d = R[k + 1][i], s0 = [lv[k][1], 0, 0], s1 = [lv[k + 1][1], 0, 0];
      v(a[0], wy, a[1], s0, O4, 0); v(b[0], wy, b[1], s0, O4, 0); v(c[0], wy, c[1], s1, O4, 0);
      v(a[0], wy, a[1], s0, O4, 0); v(c[0], wy, c[1], s1, O4, 0); v(d[0], wy, d[1], s1, O4, 0);
    }
    const a = R[lv.length - 1][i], b = R[lv.length - 1][j], z = [0, 0, 0];
    v(LAKE.x, wy, LAKE.z, z, O4, 0); v(a[0], wy, a[1], z, O4, 0); v(b[0], wy, b[1], z, O4, 0);
  }
  let seed = 911; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  // עלי נופר במפרצים
  for (let i = 0; i < 46; i++) {
    const t = (Math.floor(i / 6) * 0.83 + rnd() * 0.16) * TAU, d = 3 + rnd() * 6;
    let r = 60; const c = Math.cos(t), s = Math.sin(t); while (r < 260 && lakeEdge(LAKE.x + c * r, LAKE.z + s * r) < -d) r += 0.8;
    const x = LAKE.x + c * r, z = LAKE.z + s * r; if (Math.abs(z - NPIER.z) < 9 && x > LAKE.x) continue;
    const rr = 0.3 + rnd() * 0.3, a0 = rnd() * TAU, gr = rnd() < 0.5 ? [0.10, 0.30, 0.06] : [0.17, 0.38, 0.09], y = wy + 0.04;
    for (let k = 0; k < 7; k++) { const t0 = a0 + (k / 7.6) * TAU, t1 = a0 + ((k + 1) / 7.6) * TAU; v(x, y, z, gr, O4, 3); v(x + Math.cos(t1) * rr, y, z + Math.sin(t1) * rr, gr, O4, 3); v(x + Math.cos(t0) * rr, y, z + Math.sin(t0) * rr, gr, O4, 3); }
    if (i % 3 === 0) for (let k = 0; k < 6; k++) { const t0 = (k / 6) * TAU, w = k % 2 ? [0.9, 0.35, 0.55] : [0.95, 0.75, 0.85]; v(x, y + 0.02, z, w, O4, 3); v(x + Math.cos(t0 - 0.35) * 0.1, y + 0.1, z + Math.sin(t0 - 0.35) * 0.1, w, O4, 3); v(x + Math.cos(t0) * 0.17, y + 0.16, z + Math.sin(t0) * 0.17, w, O4, 3); }
  }
  // להקות: ליד הרציף (שרואים אותן מהסיפון), ובצד הדרומי ליד השביל. [x, z, רדיוס, סוג]
  const drake = (e) => duck(e, 'drake'), hen = (e) => duck(e, 'hen'), chick = (e) => duck(e, 'chick');
  [[1768, -418, 5, 1, swan], [1764, -424, 7.5, 1, swan], [1772, -448, 4, 0, drake], [1770, -450, 5.5, 0, hen], [1771, -449, 6.3, 2, chick], [1772, -450, 6.9, 2, chick], [1660, -362, 5, 0, drake], [1656, -364, 6.5, 0, hen], [1545, -430, 7, 1, swan], [1600, -505, 5, 0, drake], [1604, -503, 6.4, 0, hen]].forEach(([x, z, r, kd, make], i) => {
    const a = [x, z, r, kd + ((i * 0.37 + 0.21) % 1)]; make((p, n, c, w) => { v(p[0], wy + p[1], p[2], c, a, 2 + 0.4 * w); B.push(P.length / 3 - 1, n[0], n[1], n[2]); });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(CO, 3));
  g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('aM', new THREE.Float32BufferAttribute(M, 1));
  const NN = new Int8Array((P.length / 3) * 4); for (let i = 0; i < B.length; i += 4) for (let k = 0; k < 3; k++) NN[B[i] * 4 + k] = Math.round(B[i + 1 + k] * 127);
  g.setAttribute('aN', new THREE.BufferAttribute(NN, 4, true));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(LAKE.x, 0, LAKE.z), 190); g.boundingBox = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(LAKE.x, 0, LAKE.z), new THREE.Vector3(360, 6, 260));
  const mesh = new THREE.Mesh(g, lakeMaterial());
  mesh.name = 'city-north-lake'; mesh.position.y = wy; mesh.updateMatrix(); mesh.matrixAutoUpdate = false; mesh.visible = false;
  mesh.userData.tcShadowSet = true; mesh.castShadow = false; mesh.receiveShadow = false;
  return mesh;
}
