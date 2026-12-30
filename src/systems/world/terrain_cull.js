// השטח ב-medium/high: מציירים רק את החלקים שהמצלמה הראשית יכולה לראות (r4-fast2x). אריח של 500 מ' הוא ‎35 אלף משולשים, וברחוב
// רובו מחוץ לחרוט הראייה או מאחורי הבניינים; בשדרות העצמאות צוירו 121 אלף משולשי שטח בלי אף פיקסל בתמונה (fill.mjs --probe s8).
// האינדקס של כל רמה מסודר בגושים, ב-4 סדרים (לאורך 4 כיוונים). לפני הציור נבחר הסדר שבו הטווח הרציף שמכסה את כל הגושים הנראים
// הוא הקצר ביותר: אותה קריאת ציור אחת, אותם קודקודים. הגוש נבדק מול החרוט ומול קו האופק של הבניינים (city/occlusion.js), שמחושב
// מהמצלמה של אותו פריים, ולכן שום דבר לא "קופץ" בסיבוב. מצלמות אחרות (השתקפות, צל) — הכול. בלי הקצאות בפריים.
import * as THREE from 'three';

const DIRS = 4;
/** n חלקים עם מרכז (cx, cz) ואינדקסים part(i) → { ord, off, attr } לכל אחד מ-4 הכיוונים */
export function makeOrders(n, cx, cz, part, Arr) {
  let ni = 0;
  for (let i = 0; i < n; i++) ni += part(i).length;
  const out = [];
  for (let k = 0; k < DIRS; k++) {
    const c = Math.cos(Math.PI * k / DIRS), sn = Math.sin(Math.PI * k / DIRS);
    const ord = Int16Array.from(Array.from({ length: n }, (_, i) => i).sort((a, b) => (cx[a] - cx[b]) * c + (cz[a] - cz[b]) * sn || a - b));
    const J = new Arr(ni), off = new Int32Array(n + 1);
    for (let j = 0; j < n; j++) { const p = part(ord[j]); J.set(p, off[j]); off[j + 1] = off[j] + p.length; }
    out.push({ ord, off, attr: new THREE.BufferAttribute(J, 1) });
  }
  return out;
}
/** הטווח הקצר ביותר שמכסה את כל החלקים עם vis[i] = 1; קובע אותו בגאומטריה ומחזיר כמה אינדקסים */
export function pickRange(g, orders, n, vis) {
  let best = orders[0], b0 = 0, bn = Infinity;
  for (let k = 0; k < orders.length; k++) {
    const O = orders[k];
    let a = 0, b = n - 1;
    while (a < n && !vis[O.ord[a]]) a++;
    if (a === n) { bn = 0; break; }
    while (!vis[O.ord[b]]) b--;
    const len = O.off[b + 1] - O.off[a];
    if (len < bn) { best = O; b0 = O.off[a]; bn = len; }
  }
  if (g.index !== best.attr) g.setIndex(best.attr);
  g.setDrawRange(b0, bn);
  return bn;
}

/** הגושים של אריח עם S קטעים: NB×NB גושים; idx — האינדקס הרגיל (tileIndex). החצאית — בגוש שלידה */
export function tileBlocks(S, NB, idx, perim) {
  const bs = S / NB, NV = (S + 1) * (S + 1), parts = Array.from({ length: NB * NB }, () => []);
  for (let t = 0; t < idx.length; t += 3) {
    let ci = S, cj = S;
    for (let k = 0; k < 3; k++) { let v = idx[t + k]; if (v >= NV) v = perim[v - NV]; ci = Math.min(ci, v % (S + 1)); cj = Math.min(cj, Math.floor(v / (S + 1))); }
    parts[Math.min(NB - 1, Math.floor(cj / bs)) * NB + Math.min(NB - 1, Math.floor(ci / bs))].push(idx[t], idx[t + 1], idx[t + 2]);
  }
  const n = NB * NB, cx = parts.map((_, i) => i % NB), cz = parts.map((_, i) => Math.floor(i / NB));
  return { S, NB, n, bs, orders: makeOrders(n, cx, cz, (i) => parts[i], idx.constructor), vis: new Uint8Array(n) };
}
/** הגובה המרבי בכל גוש (כולל השוליים המשותפים) */
export function blockTops(B, pos) {
  const { S, NB, bs } = B, top = new Float32Array(B.n).fill(-Infinity);
  for (let q = 0; q < NB; q++) for (let p = 0; p < NB; p++) {
    let y = -Infinity;
    for (let j = q * bs; j <= (q + 1) * bs; j++) for (let i = p * bs; i <= (p + 1) * bs; i++) { const v = pos[(j * (S + 1) + i) * 3 + 1]; if (v > y) y = v; }
    top[q * NB + p] = y;
  }
  return top;
}

const _pm = new THREE.Matrix4(), _box = new THREE.Box3();
export const frustumOf = (fr, camera) => { _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); return fr.setFromProjectionMatrix(_pm, camera.coordinateSystem, camera.reversedDepth); };
/** אריח: x0, z0, size, minY; top — blockTops. occ — { cam, seen } של הפריים או null. מחזיר כמה אינדקסים מצוירים */
export function cullTile(g, B, x0, z0, size, minY, top, camera, fr, occ) {
  if (camera.isArrayCamera || camera.isCubeCamera) { B.vis.fill(1); return pickRange(g, B.orders, B.n, B.vis); }
  const d = size / B.NB, on = occ && occ.cam === camera ? occ : null;
  for (let q = 0, i = 0; q < B.NB; q++) for (let p = 0; p < B.NB; p++, i++) {
    const x = x0 + p * d, z = z0 + q * d;
    _box.min.set(x, minY, z); _box.max.set(x + d, top[i], z + d);
    B.vis[i] = fr.intersectsBox(_box) && !(on && !on.seen(x, x + d, z, z + d, top[i])) ? 1 : 0;
  }
  return pickRange(g, B.orders, B.n, B.vis);
}
