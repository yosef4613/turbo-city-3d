// כמה תכונות מופע (vec4) במאגר אחד בכרטיס המסך (r8-fast): העלאה אחת בפריים במקום אחת לכל תכונה.
// לכל תכונה רצף משלה במערך המשותף, ו-attribute.array הוא חלון לרצף הזה — מי שכותב ל-array[i * 4 + k] ומסמן needsUpdate לא משתנה.
// מתאים למאגרים קטנים (עשרות קילו־בתים): עולה תמיד כל המאגר, בלי updateRanges
import * as THREE from 'three';
export function planarAttrs(geo, names, max) {
  const n = max * 4, all = new Float32Array(names.length * n), data = new THREE.InstancedInterleavedBuffer(all, 4);
  data.setUsage(THREE.DynamicDrawUsage);
  names.forEach((name, k) => {
    const at = new THREE.InterleavedBufferAttribute(data, 4, k * n);
    Object.defineProperty(at, 'array', { value: all.subarray(k * n, (k + 1) * n) });
    geo.setAttribute(name, at);
  });
}
