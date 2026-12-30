// הגאומטריה שארוזה ב-geo_pack.js (מה-Worker) → BufferGeometry, בלי העתקה. משמש את index.js ואת photo.js.
import * as THREE from 'three';

export function deser(d) {
  if (!d) return null;
  const g = new THREE.BufferGeometry();
  for (const k of Object.keys(d.attrs)) { const [arr, size, norm] = d.attrs[k]; g.setAttribute(k, new THREE.BufferAttribute(arr, size, norm)); }
  if (d.idx) g.setIndex(new THREE.BufferAttribute(d.idx, 1));
  for (const x of d.groups) g.addGroup(x.start, x.count, x.materialIndex);
  if (d.bs) g.boundingSphere = new THREE.Sphere(new THREE.Vector3(d.bs[0], d.bs[1], d.bs[2]), d.bs[3]);
  return g;
}
