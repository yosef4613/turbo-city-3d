// פחות עבודה לכרטיס (r8-park), אותה תמונה: אינדקס שמאחד קודקודים כפולים, והצל רק מהחלקים הגדולים.
import * as THREE from 'three';

/** אינדקס למרובעים של Geo ‏(a b c a c d): שישה קודקודים ← ארבעה */
export function quadIndex(geo) { const it = quadIndexSteps(geo); let r = it.next(); while (!r.done) r = it.next(); return r.value; }
export function* quadIndexSteps(geo) {
  const P = geo.attributes.position.array, N = geo.attributes.normal.array, Q = geo.attributes.aPar.array, n = P.length / 3, I = new Uint32Array(n);
  const same = (a, b) => { for (let k = 0; k < 3; k++) if (P[a * 3 + k] !== P[b * 3 + k] || N[a * 3 + k] !== N[b * 3 + k]) return false; return Q[a * 4] === Q[b * 4] && Q[a * 4 + 1] === Q[b * 4 + 1]; };
  for (let i = 0; i < n; i++) I[i] = i;
  for (let i = 0, k = 0; i + 5 < n;) { if (++k % 6000 === 0) yield; if (same(i, i + 3) && same(i + 2, i + 4)) { I[i + 3] = i; I[i + 4] = i + 2; i += 6; } else i += 3; }
  return I;
}
/** הרשת הגדולה של מה שעומד. מטילי הצל ראשונים באינדקס, והצל מצייר רק אותם: משולשים של 0.12 מ״ר ומעלה (פחות מזה — הצל דק מפיקסל), בלי נורות */
export function leanWalls(mesh) {
  const g = mesh.geometry, I = quadIndex(g), P = g.attributes.position.array, Q = g.attributes.aPar.array, big = [], rest = [];
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2]; A.fromArray(P, a * 3);
    (Q[a * 4] < 8.5 && B.fromArray(P, b * 3).sub(A).cross(C.fromArray(P, c * 3).sub(A)).length() > 0.24 ? big : rest).push(a, b, c);
  }
  const all = I.length, cast = big.length; // מספרים ולא המערכים: אחרי ההעלאה המערך יוצא מהזיכרון, והאורך שלו 0 (render/keep.js)
  I.set(big, 0); I.set(rest, big.length); g.setIndex(new THREE.BufferAttribute(I, 1)); g.setDrawRange(0, all);
  mesh.onBeforeShadow = () => g.setDrawRange(0, cast); mesh.onAfterShadow = () => g.setDrawRange(0, all);
  mesh.userData.shadowTris = cast / 3;
  return mesh;
}
