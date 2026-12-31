// הכיפה של נחי: נתפרת על הראש שלו (מידות השיער עצמו), ולכן השיער לא חודר דרכה ורואים אותה גם מלפנים.
import * as THREE from 'three';
const HC = [0, 1.7, 0.012], SIZE = 0.66, TILT = 0.2, RINGS = 7, SEG = 20; // מרכז הראש · רוחב · הטיה אחורה

let MADE = null; // נתפרת פעם אחת; כל כניסה לחדר משתמשת באותה כיפה
/** מלביש כיפה על דמות של הערכה (P מ-R.people.get), ומגדיל את הראש לפרופורציה של ילד */
export function dressChild(P, { color = '#2f6fb5', trim = '#f3efe2', head = 1.17 } = {}) {
  const { bones, lods } = P.b, bone = bones.head; if (bone.userData.kippah) return;
  bone.userData.kippah = true; bone.scale.setScalar(head);
  MADE ||= sew(P.b, bone, color, trim);
  const m = new THREE.Mesh(MADE.g, MADE.mat); m.name = 'nachi-kippah'; m.layers.mask = lods[0].layers.mask; m.userData.shadow = false; bone.add(m);
}
function sew({ skeleton, lods }, bone, color, trim) {
  // המשולשים של ראש הדמות (יחסית למרכז): הכיפה יושבת על פני השטח עצמם, מ"מ בודדים מעל השיער
  const O = new THREE.Vector3(...HC), tris = [], zero = new THREE.Vector3(), ray = new THREE.Ray(zero, new THREE.Vector3()), hit = new THREE.Vector3();
  for (const q of lods.slice(0, 2)) { const p = q.geometry.attributes.position, ix = q.geometry.index; for (let i = 0; i < ix.count; i += 3) { const t = [0, 1, 2].map((n) => new THREE.Vector3().fromBufferAttribute(p, ix.getX(i + n)).sub(O)); if (t[0].y > 0.02 && t[1].y > 0.02 && t[2].y > 0.02) tris.push(t); } }
  const ct = Math.cos(TILT), st = Math.sin(TILT), pos = [], col = [], idx = [], A = new THREE.Color(color), B = new THREE.Color(trim);
  for (let j = 0; j <= RINGS; j++) for (let k = 0; k <= SEG; k++) {
    const a = (j / RINGS) * SIZE, f = (k / SEG) * Math.PI * 2, x = Math.sin(a) * Math.cos(f), y0 = Math.cos(a), z0 = Math.sin(a) * Math.sin(f), y = y0 * ct - z0 * st, z = y0 * st + z0 * ct;
    let r = 0; ray.direction.set(x, y, z); for (const t of tris) if (ray.intersectTriangle(t[0], t[1], t[2], false, hit)) r = Math.max(r, hit.length());
    r = (r || 0.12) + (j === RINGS ? 0.0005 : 0.0045); pos.push(HC[0] + x * r, HC[1] + y * r, HC[2] + z * r); const c = j === RINGS ? B : A; col.push(c.r, c.g, c.b);
    if (j < RINGS && k < SEG) { const u = j * (SEG + 1) + k, v = u + SEG + 1; idx.push(u, u + 1, v, u + 1, v + 1, v); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  g.applyMatrix4(skeleton.boneInverses[skeleton.bones.indexOf(bone)]); g.computeVertexNormals();
  return { g, mat: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }) };
}
