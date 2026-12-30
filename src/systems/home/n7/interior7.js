// בית השכן (גרסה 7) מבפנים: הנתונים (n7_basement.nv, ‏n7_ground.nv, ‏n7_tex.nv) → גאומטריות, מפת הרצפה, החלקים שזזים ואטלס הטקסטורות.
// floorData / texData — טהורים, רצים ב-Worker (core/interior_jobs.js: ‏'n7.floor', ‏'n7.tex').
import * as THREE from 'three';
import { openPack, read, readIndex } from './decode.js';

function mesh(P, k) {
  const q = 1 / P.H.q, pos = read(P, k + '.p', Float32Array, { f: (v) => v * q }), n = pos.length / 3, g = new THREE.BufferGeometry();
  const n3 = read(P, k + '.n', Int8Array), n4 = new Int8Array(n * 4), c3 = read(P, k + '.c', Uint8Array, { signed: false }), c4 = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { n4[i * 4 + j] = n3[i * 3 + j]; c4[i * 4 + j] = c3[i * 3 + j]; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(n4, 4, true));
  g.setAttribute('aCol', new THREE.BufferAttribute(c4, 4, true));
  g.setAttribute('aUv', new THREE.BufferAttribute(read(P, k + '.u', Int16Array), 2));
  g.setAttribute('aS', new THREE.BufferAttribute(read(P, k + '.s', Uint8Array, { signed: false }), 4));
  g.setAttribute('aL', new THREE.BufferAttribute(read(P, k + '.l', Uint8Array, { signed: false }), 4, true));
  g.setIndex(new THREE.BufferAttribute(readIndex(P, k + '.i', n), 1));
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
export function floorNow(P) { return { main: mesh(P, 'm'), glass: mesh(P, 'g'), map: read(P, 'map', Uint8Array, { signed: false }), wall: read(P, 'wall', Uint8Array, { signed: false }), wsize: P.H.wall, grid: P.H.grid, parts: P.H.parts, stair: P.H.stair }; }
// שתי הקומות ברשת אחת (קריאת ציור אחת): [המרתף בלי המדרגות][מדרגות המרתף][מדרגות הקרקע][שאר הקרקע]. כל מצב הוא טווח רצוף: קומה אחת,
// קומה ומה שרואים מהשנייה דרך המדרגות, או הכול. sa, sb — כמה אינדקסים שייכים למדרגות (בתחילת הרשימה של כל קומה)
export function joinFloors(a, b, sa = 0, sb = 0) {
  const g = new THREE.BufferGeometry(), na = a.attributes.position.count, ia = a.index.array, ib = b.index.array, idx = new Uint32Array(ia.length + ib.length);
  for (const k of Object.keys(a.attributes)) { const p = a.attributes[k], q = b.attributes[k], A = new p.array.constructor(p.array.length + q.array.length); A.set(p.array); A.set(q.array, p.array.length); g.setAttribute(k, new THREE.BufferAttribute(A, p.itemSize, p.normalized)); }
  idx.set(ia.subarray(sa)); idx.set(ia.subarray(0, sa), ia.length - sa); for (let i = 0, o = ia.length; i < ib.length; i++) idx[o + i] = ib[i] + na;
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingBox = a.boundingBox.clone().union(b.boundingBox); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  g.userData.cut = [0, ia.length - sa, ia.length, ia.length + sb, idx.length];
  return g;
}
export const floorData = async (text) => floorNow(await openPack(text));

// האטלס: פענוח ה-WebP ופריסה לשכבות (פיקסלים בלבד; הטקסטורה עצמה נוצרת בחוט הראשי)
export async function texData(text) {
  const P = await openPack(text), { n, cols, S } = P.H, a = P.A.webp, bmp = await createImageBitmap(new Blob([P.u.slice(a.off, a.off + a.n)], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(S, S) : Object.assign(document.createElement('canvas'), { width: S, height: S }), g = c.getContext('2d', { willReadFrequently: true }), out = new Uint8Array(n * S * S * 4);
  for (let i = 0; i < n; i++) { g.clearRect(0, 0, S, S); g.drawImage(bmp, (i % cols) * S, Math.floor(i / cols) * S, S, S, 0, 0, S, S); out.set(g.getImageData(0, 0, S, S).data, i * S * S * 4); }
  bmp.close();
  return { data: out, n, S };
}
export function atlasTexture(T) {
  const t = new THREE.DataArrayTexture(T.data, T.S, T.S, T.n);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
// מפות האור — רצפות (7 ס"מ לתא) וקירות ותקרות חלקים (10 ס"מ לתא): שתי הקומות זו מעל זו
function stack(W, H, L) {
  const d = new Uint8Array(W * H * 4); let o = 0;
  for (const a of L) for (let i = 0; i < a.length; i += 3, o += 4) { d[o] = a[i]; d[o + 1] = a[i + 1]; d[o + 2] = a[i + 2]; d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}
export const lightMap = (A, B) => stack(A.grid.W, A.grid.H * 2, [A.map, B.map]);
export const wallMap = (A, B) => stack(A.wsize[0], A.wsize[1] + B.wsize[1], [A.wall, B.wall]);

// ---------- החלקים שזזים: דלתות (לבד, כשמתקרבים) וארונות/מגירות (E) ----------
// כל חלק: par (מטריצה 4×4 לפי עמודות), pos (הציר), והתנועה k ב-a. הקודקודים שמורים במצב הסגור, ולכן המטריצה כאן = M(t) · M(0)⁻¹
export function createParts(list) {
  const n = Math.max(...list.map((p) => p.i)) + 1, D = new Float32Array(n * 3 * 4), M = new THREE.Matrix4(), I = new THREE.Matrix4(), P = new THREE.Matrix4(), T = new THREE.Matrix4(), R = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { D[i * 12] = 1; D[i * 12 + 5] = 1; D[i * 12 + 10] = 1; }
  const tex = new THREE.DataTexture(D, 3, n, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  const by = list.map((p) => ({ ...p, t: 0, to: 0, inv: new THREE.Matrix4().fromArray(p.par).multiply(new THREE.Matrix4().makeTranslation(...p.pos)).invert() }));
  function put(p) {
    const e = p.t < 0.5 ? 2 * p.t * p.t : 1 - (-2 * p.t + 2) ** 2 / 2, a = p.a * e, [x, y, z] = p.pos;
    P.fromArray(p.par); R.identity();
    if (p.k === 'slide') T.makeTranslation(x, y, z + a); else if (p.k === 'lift-in') T.makeTranslation(x, y + a, z - 0.03 * e); else { T.makeTranslation(x, y, z); if (p.k === 'rot-x') R.makeRotationX(a); else if (p.k === 'rot-z') R.makeRotationZ(a); else R.makeRotationY(a); }
    M.copy(P).multiply(T).multiply(R).multiply(p.inv); const m = M.elements, o = p.i * 12;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) D[o + r * 4 + c] = m[c * 4 + r];
    // הגובה: הקודקודים של הקומה העליונה מוזזים ב-2.9, והמטריצות — מקומיות לקומה
    if (p.f === 'ground') { const y0 = 2.9; for (let r = 0; r < 3; r++) D[o + r * 4 + 3] += (r === 1 ? y0 : 0) - D[o + r * 4 + 1] * y0; }
  }
  for (const p of by) put(p);
  return {
    tex, list: by,
    step(dt) { let ch = false; for (const p of by) if (p.t !== p.to) { const v = dt / (p.k === 'door' ? 0.35 : 0.55); p.t = p.to > p.t ? Math.min(p.to, p.t + v) : Math.max(p.to, p.t - v); put(p); ch = true; } if (ch) tex.needsUpdate = true; return ch; },
    reset() { for (const p of by) { p.t = p.to = 0; put(p); } tex.needsUpdate = true; },
    dispose() { tex.dispose(); },
  };
}
