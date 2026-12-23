// דלתות הזזה מזכוכית לכניסות שעוברים בהן בהליכה (core/walkdoor.js נותן כמה הדלת פתוחה): שורה של דלתות זהות על קו אחד.
// createSlideDoors({ xs, w, h, mat, frame, glow }) → { group, set(i, amount), dispose() } — מקומי: הקיר לאורך x, החוצה = ‎-z, הרצפה y = 0.
//   xs — מרכז כל דלת · w, h — מידות הפתח · mat — חומר הזכוכית (רשות) · frame — משקוף ושטיח · glow — לוח מואר מאחורי הדלת, שרואים
//   רק מבחוץ (לבניין שהחזית שלו אטומה). קריאות ציור: כנפיים אחת לכל השורה, משקוף אחת, לוח אחת.
import * as THREE from 'three';

const put = (geo, x, y, z) => geo.translate(x, y, z);
function merge(list) {
  const P = [], N = [], C = [], c = new THREE.Color();
  for (const [g0, color] of list) {
    const g = g0.toNonIndexed(), p = g.attributes.position.array, n = g.attributes.normal.array;
    c.set(color);
    for (let i = 0; i < p.length; i += 3) { P.push(p[i], p[i + 1], p[i + 2]); N.push(n[i], n[i + 1], n[i + 2]); C.push(c.r, c.g, c.b); }
    g.dispose(); g0.dispose();
  }
  const out = new THREE.BufferGeometry();
  for (const [k, a] of [['position', P], ['normal', N], ['color', C]]) out.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
  out.computeBoundingSphere();
  return out;
}

export function createSlideDoors({ xs = [0], w = 3.6, h = 3, mat = null, frame = true, glow = true, color = '#2b3036' }) {
  const group = new THREE.Group(), own = [];
  group.name = 'slide-doors';
  const add = (geo, m, name) => { const o = new THREE.Mesh(geo, m); o.name = name; group.add(o); own.push(geo); return o; };
  if (frame) {
    const parts = [];
    for (const x of xs) {
      for (const s of [-1, 1]) parts.push([put(new THREE.BoxGeometry(0.22, h + 0.1, 0.4), x + s * (w / 2 + 0.11), h / 2 + 0.05, 0), color]);
      parts.push([put(new THREE.BoxGeometry(w + 0.44, 0.32, 0.4), x, h + 0.16, 0), color]);
      parts.push([put(new THREE.BoxGeometry(w, 0.02, 1.7), x, 0.02, -1.0), '#3b3f44']);
    }
    const fm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25 }); own.push(fm);
    add(merge(parts), fm, 'slide-doors-frame');
  }
  if (glow) {
    const gm = new THREE.MeshBasicMaterial({ vertexColors: true }); own.push(gm);
    add(merge(xs.map((x) => [put(new THREE.PlaneGeometry(w, h).rotateY(Math.PI), x, h / 2, 0.16), '#cfc3ab'])), gm, 'slide-doors-glow');
  }
  if (!mat) { mat = new THREE.MeshStandardMaterial({ color: 0xbfd6e0, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.38, depthWrite: false }); own.push(mat); }
  const lg = new THREE.BoxGeometry(w / 2, h - 0.05, 0.06); own.push(lg);
  const leaves = new THREE.InstancedMesh(lg, mat, xs.length * 2);
  leaves.name = 'slide-doors-leaves'; leaves.renderOrder = 3; leaves.frustumCulled = false; group.add(leaves);
  const M = new THREE.Matrix4(), now = xs.map(() => -1);
  function set(i, a) {
    if (Math.abs(now[i] - a) < 1e-4) return;
    now[i] = a;
    for (const s of [-1, 1]) leaves.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), M.makeTranslation(xs[i] + s * (w / 4 + a * (w / 2 - 0.25)), h / 2, 0));
    leaves.instanceMatrix.needsUpdate = true;
  }
  xs.forEach((_, i) => set(i, 0));
  group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.userData.shadow = false; o.userData.tcShadowSet = true; } });
  return { group, set, dispose() { leaves.dispose(); for (const d of own) d.dispose(); } };
}
