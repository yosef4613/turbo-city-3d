// רשת גדולה אחת (פנים של מבנה שלם) בלי לצייר את מה שמאחורי המצלמה (r4-fast2x). אותה קריאת ציור אחת:
// המשולשים מחולקים לתאים, והאינדקס שמור ב-4 סדרים (‎+x, ‎-x, ‎+z, ‎-z). לפני כל ציור נבחרים הסדר והטווח הרציף הקצר ביותר
// שמכסה את כל התאים שבחרוט הראייה; בין סדרים דומים — זה שמתחיל קרוב למצלמה, וכך פחות פיקסלים מוצללים ואז מוסתרים.
// אותו רעיון כמו world/terrain_tiles.js (sortFar). בלי הקצאות בפריים. רק לרשת אטומה.
import * as THREE from 'three';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** generator (פרוסות — core/interior_loader.js). mesh.geometry — מאונדקסת; cell — גודל תא במטרים (בקואורדינטות של הרשת) */
export function* viewSort(mesh, cell = 10) {
  const g = mesh.geometry, S = g.index && g.index.array, nt = S ? S.length / 3 : 0;
  if (nt < 3000 || g.drawRange.start || g.drawRange.count < nt * 3) return; // קטנה, או שמישהו אחר מנהל את הטווח
  const P = g.attributes.position.array;
  const ids = new Map(), of = new Uint16Array(nt), cells = [];
  for (let t = 0; t < nt; t++) {
    const a = S[t * 3] * 3, b = S[t * 3 + 1] * 3, d = S[t * 3 + 2] * 3, x = (P[a] + P[b] + P[d]) / 3, z = (P[a + 2] + P[b + 2] + P[d + 2]) / 3;
    const k = Math.floor(x / cell) * 4096 + Math.floor(z / cell);
    let c = ids.get(k);
    if (c === undefined) { ids.set(k, (c = cells.length)); cells.push({ n: 0, x0: Infinity, y0: Infinity, z0: Infinity, x1: -Infinity, y1: -Infinity, z1: -Infinity }); }
    of[t] = c;
    const q = cells[c]; q.n++;
    for (let e = 0; e < 3; e++) {
      const v = e === 0 ? a : e === 1 ? b : d;
      if (P[v] < q.x0) q.x0 = P[v]; if (P[v] > q.x1) q.x1 = P[v];
      if (P[v + 1] < q.y0) q.y0 = P[v + 1]; if (P[v + 1] > q.y1) q.y1 = P[v + 1];
      if (P[v + 2] < q.z0) q.z0 = P[v + 2]; if (P[v + 2] > q.z1) q.z1 = P[v + 2];
    }
  }
  yield;
  const n = cells.length, box = cells.map((q) => new THREE.Box3(new THREE.Vector3(q.x0 - 0.05, q.y0 - 0.05, q.z0 - 0.05), new THREE.Vector3(q.x1 + 0.05, q.y1 + 0.05, q.z1 + 0.05)));
  const mid = cells.map((q) => [(q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2]), Arr = S.constructor, orders = [];
  for (const [dx, dz] of DIRS) {
    const ord = Int32Array.from(mid.map((_, i) => i).sort((a, b) => (mid[a][0] - mid[b][0]) * dx + (mid[a][1] - mid[b][1]) * dz || a - b));
    const off = new Int32Array(n + 1), at = new Int32Array(n), I = new Arr(nt * 3);
    for (let j = 0; j < n; j++) { off[j + 1] = off[j] + cells[ord[j]].n * 3; at[ord[j]] = off[j]; }
    for (let t = 0; t < nt; t++) { const o = at[of[t]]; at[of[t]] = o + 3; I[o] = S[t * 3]; I[o + 1] = S[t * 3 + 1]; I[o + 2] = S[t * 3 + 2]; }
    orders.push({ ord, off, dx, dz, attr: new THREE.BufferAttribute(I, 1) });
    yield;
  }
  const vis = new Uint8Array(n), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), total = nt * 3;
  const all = () => { g.setIndex(orders[0].attr); g.setDrawRange(0, total); };
  all();
  mesh.onBeforeShadow = all;
  mesh.onBeforeRender = (renderer, scene, camera) => {
    if (camera.isArrayCamera) { all(); return; }
    pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld);
    fr.setFromProjectionMatrix(pm, camera.coordinateSystem, camera.reversedDepth);
    for (let i = 0; i < n; i++) vis[i] = fr.intersectsBox(box[i]) ? 1 : 0;
    const e = camera.matrixWorld.elements, w = mesh.matrixWorld.elements;
    // כיוון המבט בצירי הרשת (הרשתות האלה מסובבות רק סביב y)
    const fx = -(e[8] * w[0] + e[9] * w[1] + e[10] * w[2]), fz = -(e[8] * w[8] + e[9] * w[9] + e[10] * w[10]);
    let best = null, b0 = 0, bn = 0, bs = Infinity;
    for (let k = 0; k < 4; k++) {
      const O = orders[k];
      let a = 0, b = n - 1;
      while (a < n && !vis[O.ord[a]]) a++;
      if (a === n) { best = O; break; }
      while (!vis[O.ord[b]]) b--;
      const len = O.off[b + 1] - O.off[a], score = len * (1 - 0.35 * (O.dx * fx + O.dz * fz)); // לאורך המבט — מהקרוב לרחוק
      if (score < bs) { bs = score; best = O; b0 = O.off[a]; bn = len; }
    }
    g.setIndex(best.attr); g.setDrawRange(b0, bn);
  };
  mesh.userData.viewSort = { all, pick: mesh.onBeforeRender, cells: n, orders }; // לבדיקות (same_look.mjs)
}
