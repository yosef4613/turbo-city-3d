// דיג — החוט: רשת אחת, קריאת ציור אחת. סרט שפונה למצלמה ולעולם לא דק מפיקסל (mat.js, מצב 7).
import * as THREE from 'three';
import { fishInst } from './mat.js';
import { WHITE_UV } from './mb.js';

const MAX = 48;
export function line({ color = '#f2fbff', width = 0.0009 } = {}) {
  const g = new THREE.BufferGeometry(), n = MAX * 2, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3), sf = new Float32Array(n * 4), mv = new Float32Array(n * 4), c = new THREE.Color(color), ix = new Uint16Array((MAX - 1) * 6);
  for (let i = 0; i < n; i++) { uv[i * 2] = WHITE_UV[0]; uv[i * 2 + 1] = WHITE_UV[1]; col.set([c.r, c.g, c.b], i * 3); sf.set([0.35, 0, 0, 1], i * 4); mv.set([i % 2 ? -1 : 1, width, 0, 7], i * 4); }
  for (let i = 0; i < MAX - 1; i++) ix.set([i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2], i * 6);
  const A = (a, k, d) => { const q = new THREE.BufferAttribute(a, k); if (d) q.setUsage(THREE.DynamicDrawUsage); return q; };
  const P = A(pos, 3, true), N = A(nor, 3, true);
  g.setAttribute('position', P); g.setAttribute('normal', N); g.setAttribute('uv', A(uv, 2)); g.setAttribute('color', A(col, 3)); g.setAttribute('aSf', A(sf, 4)); g.setAttribute('aMv', A(mv, 4)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setDrawRange(0, 0);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const mesh = fishInst(g), group = mesh, pts = Array.from({ length: MAX }, () => new THREE.Vector3()), tmp = []; mesh.name = 'fishing-line'; let gone = false, used = 0;
  // הנקודות בעולם; הראשית של הרשת בנקודה הראשונה (דיוק של float רחוק ממרכז העולם)
  function commit(k) {
    used = k; const o = pts[0]; group.position.copy(o);
    for (let i = 0; i < k; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(k - 1, i + 1)], p = pts[i]; let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L;
      for (let s = 0; s < 2; s++) { const j = (i * 2 + s) * 3; pos[j] = p.x - o.x; pos[j + 1] = p.y - o.y; pos[j + 2] = p.z - o.z; nor[j] = dx; nor[j + 1] = dy; nor[j + 2] = dz; }
    }
    P.needsUpdate = N.needsUpdate = true; g.setDrawRange(0, Math.max(0, k - 1) * 6);
  }
  const M = {
    group, mesh, get points() { return used; },
    // חוט מ-a ל-b (עולם), slack ‏0 מתוח … 1 רפוי (נופל בקשת); floor — לא יורד מתחת לגובה הזה (פני המים); start — נקודה ראשונה במערך
    // וגם set(ax, ay, az, bx, by, bz, sag) — sag במטרים
    set(a, b, slack = 0.2, floor = -1e9, start = 0, ...r) {
      if (typeof a === 'number') { _p.set(a, b, slack); _q.set(floor, start, r[0]); const d = _p.distanceTo(_q); return M.set(_p, _q, Math.max(0, (r[1] || 0) / (0.25 * d + 0.35))); }
      const k = Math.min(MAX - start, slack < 0.02 ? 6 : 24), d = a.distanceTo(b), sag = Math.min(d * 0.5, slack * (0.25 * d + 0.35));
      for (let i = 0; i < k; i++) { const t = i / (k - 1), p = pts[start + i]; p.lerpVectors(a, b, t); p.y -= sag * 4 * t * (1 - t) * (1 - 0.35 * t); if (p.y < floor && i < k - 1) p.y = Math.max(p.y, floor); }
      commit(start + k); return M;
    },
    // מהסליל, דרך הטבעות, אל הקצה — ומשם אל b. rod — מ-rodMesh
    path(rod, b, slack = 0.2, floor = -1e9) {
      rod.inner.updateWorldMatrix(true, false); const n = Math.min(rod.points(tmp), 16);
      for (let i = 0; i < n; i++) pts[i].copy(tmp[i]).applyMatrix4(rod.inner.matrixWorld);
      _a.copy(pts[n - 1]); return M.set(_a, b, slack, floor, n - 1);
    },
    show(v) { group.visible = !!v; },
    dispose() { if (gone) return; gone = true; group.removeFromParent(); mesh.dispose(); g.dispose(); },
  };
  return M;
}
const _a = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Vector3();
