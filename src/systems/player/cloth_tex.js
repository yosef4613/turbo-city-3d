// הטקסטורה של הבד (אחת לכל הדמויות). הפיקסלים מגיעים מ-human_prep.js (Worker); עד אז — בד חלק (בלי קפלים), ואז מתעדכנת במקום.
import * as THREE from 'three';
import { TEX, clothPixels } from './cloth_data.js';

export { TEX, REG, clothUv } from './cloth_data.js';

let CACHE = null, done = false;
export function clothTexture() {
  if (CACHE) return CACHE;
  const flat = new Uint8Array(TEX * TEX * 4);
  new Uint32Array(flat.buffer).fill(0xff808080);
  const t = new THREE.DataTexture(flat, TEX, TEX, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.name = 'human-cloth';
  t.needsUpdate = true;
  CACHE = t;
  return t;
}
// בלי data — מחשבים כאן (כשאין Worker)
export function fillCloth(data) {
  if (done) return;
  done = true;
  const t = clothTexture();
  t.image.data = data || clothPixels();
  t.needsUpdate = true;
}
