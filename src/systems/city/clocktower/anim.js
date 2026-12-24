// רשת אחת עם חלקים מסתובבים (מחוגים, גלגלי שיניים, מטוטלת, פעמונים) — קריאת ציור אחת. הסיבוב על המעבד: מעט קודקודים.
import * as THREE from 'three';

export class AnimMesh {
  // g: Geo עם כל החלקים; parts: [{ start, end, p: [x,y,z] עולם, axis: [x,y,z] יחידה }]
  constructor(g, parts, material, name) {
    const n = g.count;
    this.P = g.p.slice(0, n * 3); this.N = g.n.slice(0, n * 3); this.parts = parts;
    const geo = new THREE.BufferGeometry(), dyn = (a) => { const b = new THREE.BufferAttribute(a, 3); b.setUsage(THREE.DynamicDrawUsage); return b; };
    geo.setAttribute('position', dyn(this.P.slice())); geo.setAttribute('normal', dyn(this.N.slice()));
    geo.setAttribute('color', new THREE.BufferAttribute(g.c.slice(0, n * 3), 3));
    geo.setAttribute('aFac', new THREE.BufferAttribute(g.f.slice(0, n * 2), 2)); geo.setAttribute('aPar', new THREE.BufferAttribute(g.q.slice(0, n * 4), 4));
    geo.computeBoundingSphere(); geo.boundingSphere.radius += 1.5;
    this.mesh = new THREE.Mesh(geo, material);
    this.mesh.name = name; this.mesh.matrixAutoUpdate = false; this.mesh.userData.tcShadowSet = true; this.mesh.castShadow = false; this.mesh.receiveShadow = false;
    for (const p of parts) p.ang = 0;
    this.dirty = false;
  }
  // מסובב חלק לזווית ang (רדיאנים) סביב הציר שלו; dy — הזזה אנכית
  // eps — שינוי קטן ממנו לא נכתב (מרחוק: פחות מחצי פיקסל)
  turn(i, ang, dy = 0, eps = 1e-4) {
    const q = this.parts[i];
    if (Math.abs(q.ang - ang) < eps && (q.dy || 0) === dy) return;
    q.ang = ang; q.dy = dy;
    const c = Math.cos(ang), s = Math.sin(ang), [kx, ky, kz] = q.axis, [ox, oy, oz] = q.p, P = this.P, N = this.N;
    const A = this.mesh.geometry.attributes.position.array, B = this.mesh.geometry.attributes.normal.array;
    for (let v = q.start; v < q.end; v++) {
      const k = v * 3;
      for (let w = 0; w < 2; w++) {
        const S = w ? N : P, D = w ? B : A, x = S[k] - (w ? 0 : ox), y = S[k + 1] - (w ? 0 : oy), z = S[k + 2] - (w ? 0 : oz);
        const d = (kx * x + ky * y + kz * z) * (1 - c);
        D[k] = x * c + (ky * z - kz * y) * s + kx * d + (w ? 0 : ox);
        D[k + 1] = y * c + (kz * x - kx * z) * s + ky * d + (w ? 0 : oy + dy);
        D[k + 2] = z * c + (kx * y - ky * x) * s + kz * d + (w ? 0 : oz);
      }
    }
    this.dirty = true;
  }
  hidePart(i) { const q = this.parts[i], A = this.mesh.geometry.attributes.position.array; for (let k = q.start * 3; k < q.end * 3; k++) A[k] = this.P[q.start * 3 + (k % 3)]; this.dirty = true; }
  showPart(i) { const q = this.parts[i], A = this.mesh.geometry.attributes.position.array; A.set(this.P.subarray(q.start * 3, q.end * 3), q.start * 3); this.dirty = true; }
  flush() { if (!this.dirty) return; this.dirty = false; this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.geometry.attributes.normal.needsUpdate = true; }
  dispose() { this.mesh.geometry.dispose(); }
}
