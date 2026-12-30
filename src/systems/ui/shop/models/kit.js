// ערכת בנייה של מוצרים קטנים לצילום (studio.js): כל מוצר — פונקציה קצרה שמרכיבה צורות. רשת אחת אטומה, רשת אחת שקופה, ותוויות מצוירות.
// יחידות: ס"מ בערך (הסטודיו ממסגר כל מוצר לפי גודלו). Y למעלה, הבסיס ב-0, הצד שפונה למצלמה ‎+Z.
//   const K = createKit();  K.lathe([[r, y], …], צבע, 'gloss') · K.box(w, h, d, צבע, חומר, { r }) · K.at(x, y, z, rx, ry, rz, s, () => { … })
//   חומרים: matte · satin · gloss · metal · steel · gold · cloth · bread · leather · rubber · paper · food · wet · glow. זכוכית: { glass: אטימות }
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// [חספוס, מתכתיות, עוצמת הגרגר, צפיפות הגרגר]
const MAT = {
  matte: [0.72, 0, 0.04, 3], satin: [0.45, 0, 0.02, 3], gloss: [0.16, 0, 0, 1], metal: [0.32, 1, 0.02, 6], steel: [0.2, 1, 0.01, 6], gold: [0.24, 1, 0.01, 6], brass: [0.35, 1, 0.03, 5],
  cloth: [0.95, 0, 0.06, 9], wool: [1, 0, 0.2, 5], bread: [0.5, 0, 0.16, 2.2], crumb: [0.9, 0, 0.26, 4], leather: [0.42, 0, 0.07, 5], rubber: [0.82, 0, 0.06, 7], paper: [0.86, 0, 0.03, 4], wood: [0.55, 0, 0.16, 1.4],
  food: [0.42, 0, 0.1, 3], wet: [0.14, 0, 0.015, 2], glow: [1, 0, 0, 1], straw: [0.8, 0, 0.18, 4],
};
const COL = new Map(), _c = new THREE.Color();
const lin = (c) => { if (Array.isArray(c)) return c; let v = COL.get(c); if (!v) { _c.set(c); v = [_c.r, _c.g, _c.b]; COL.set(c, v); } return v; };
export const mixc = (a, b, t) => { const x = lin(a), y = lin(b); return [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]; };
export const dark = (c, k) => { const x = lin(c); return [x[0] * k, x[1] * k, x[2] * k]; };
export const rng = (s = 7) => () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
const smooth = (P, n) => (P.length < 3 ? P : new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal').getPoints(n).map((p) => [Math.max(0, p.x), p.y]));

export function createKit() {
  const B = { solid: mk(), glass: mk() }, labels = [], M = new THREE.Matrix4(), NM = new THREE.Matrix3(), stack = [], v = new THREE.Vector3(), o3 = new THREE.Object3D();
  function mk() { return { P: [], N: [], C: [], M: [], A: [], I: [] }; }
  // כל צורה נכנסת לכאן. o: { glass: 0..1, f(p, n) → [r, g, b] לצבע לפי מקום, e: זוהר, s: [sx, sy, sz] }
  function add(g, c, m = 'matte', o = {}) {
    if (o.s) g.scale(o.s[0], o.s[1], o.s[2]); if (!g.index) { const n = g.attributes.position.count, I = new Uint32Array(n); for (let i = 0; i < n; i++) I[i] = i; g.setIndex(new THREE.BufferAttribute(I, 1)); }
    const D = o.glass != null ? B.glass : B.solid, at = D.P.length / 3, P = g.attributes.position, N = g.attributes.normal, cc = lin(c), q = MAT[m] || MAT.matte; NM.getNormalMatrix(M); const flip = M.determinant() < 0;
    const e = m === 'glow' ? o.e || 1 : 0;
    for (let i = 0; i < P.count; i++) {
      const px = P.getX(i), py = P.getY(i), pz = P.getZ(i), k = o.f ? lin(o.f([px, py, pz], [N.getX(i), N.getY(i), N.getZ(i)], cc)) : cc; v.set(px, py, pz).applyMatrix4(M); D.P.push(v.x, v.y, v.z);
      v.set(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix3(NM).normalize(); D.N.push(v.x, v.y, v.z); D.C.push(k[0], k[1], k[2]); D.M.push(o.rough ?? q[0], q[1], o.grain ?? q[2], o.gs ?? q[3]); D.A.push(o.glass ?? 1, e);
    }
    const I = g.index; for (let i = 0; i < I.count; i += 3) { const a = I.getX(i), b = I.getX(i + 1), d = I.getX(i + 2); if (flip) D.I.push(at + a, at + d, at + b); else D.I.push(at + a, at + b, at + d); }
    g.dispose();
  }
  const K = {
    add, dark, mix: mixc,
    /** מערכת מקומית: הזזה, סיבוב (XYZ) וקנה מידה */
    at(x, y, z, rx, ry, rz, s, fn) { stack.push(M.clone()); o3.position.set(x, y, z); o3.rotation.set(rx || 0, ry || 0, rz || 0); if (Array.isArray(s)) o3.scale.set(...s); else o3.scale.setScalar(s || 1); o3.updateMatrix(); M.multiply(o3.matrix); fn(K); M.copy(stack.pop()); return K; },
    rep(n, fn) { for (let i = 0; i < n; i++) fn(i, n); return K; },
    ring(n, r, fn, y = 0, a0 = 0) { for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI * 2; K.at(Math.cos(a) * r, y, Math.sin(a) * r, 0, -a, 0, 1, () => fn(i, a)); } return K; },
    /** גוף סיבוב מפרופיל [[רדיוס, גובה], …]. o.n — מחליק את הפרופיל; o.arc — חלק ממעגל */
    lathe(P, c, m, o = {}) { const L = (o.n ? smooth(P, o.n) : P).map((p) => new THREE.Vector2(p[0], p[1])); add(new THREE.LatheGeometry(L, o.seg || 40, o.a0 || 0, o.arc || Math.PI * 2), c, m, o); return K; },
    cyl(r, h, c, m, o = {}) { const g = new THREE.CylinderGeometry(o.r2 ?? r, r, h, o.seg || 32, o.hs || 1, !!o.open); g.translate(0, h / 2, 0); add(g, c, m, o); return K; },
    /** קופסה שעומדת על הבסיס; r — עיגול הפינות */
    box(w, h, d, c, m, o = {}) { const g = o.r ? new RoundedBoxGeometry(w, h, d, o.q || 3, Math.min(o.r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d, o.seg || 1, o.seg || 1, o.seg || 1); g.translate(0, o.mid ? 0 : h / 2, 0); add(g, c, m, o); return K; },
    ball(r, c, m, o = {}) { const g = o.half ? new THREE.SphereGeometry(r, o.seg || 28, 14, 0, Math.PI * 2, 0, Math.PI / 2) : new THREE.SphereGeometry(r, o.seg || 28, o.rows || 18); if (o.bump) lump(g, o.bump, o.bs || 0.9 / r, o.seed || 1); add(g, c, m, o); return K; },
    tor(R, r, c, m, o = {}) { const g = new THREE.TorusGeometry(R, r, o.tube || 14, o.seg || 40, o.arc || Math.PI * 2); if (!o.up) g.rotateX(Math.PI / 2); add(g, c, m, o); return K; },
    /** צינור לאורך נקודות [x, y, z]. o.taper(t) — עובי לאורך הדרך */
    tube(P, r, c, m, o = {}) {
      const curve = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p)), !!o.closed, 'centripetal'), n = o.n || Math.max(12, P.length * 8), k = o.seg || 10, g = new THREE.TubeGeometry(curve, n, r, k, !!o.closed);
      if (o.taper) { const A = g.attributes.position; for (let i = 0; i <= n; i++) { curve.getPointAt(Math.min(1, i / n), v); const q = o.taper(i / n); for (let j = 0; j <= k; j++) { const a = i * (k + 1) + j; A.setXYZ(a, v.x + (A.getX(a) - v.x) * q, v.y + (A.getY(a) - v.y) * q, v.z + (A.getZ(a) - v.z) * q); } } }
      add(g, c, m, o); return K;
    },
    /** צורה שטוחה עם עובי: d — מחרוזת של פקודות M L Q C Z (כמו SVG, ‏Y למעלה), או רשימת נקודות. o.bevel — עיגול השפה; o.holes — רשימת צורות */
    ext(d, depth, c, m, o = {}) {
      const S = shapeOf(d); for (const q of o.holes || []) S.holes.push(shapeOf(q)); const b = o.bevel || 0; let g = new THREE.ExtrudeGeometry(S, { depth: Math.max(0.001, depth - 2 * b), curveSegments: o.seg || 14, bevelEnabled: b > 0, bevelThickness: b, bevelSize: o.bs2 ?? b, bevelSegments: 4 }); g.translate(0, 0, -depth / 2 + b);
      if (o.soft) { g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-3); g.computeVertexNormals(); } if (o.bend) { const A = g.attributes.position; for (let i = 0; i < A.count; i++) A.setZ(i, A.getZ(i) + o.bend(A.getX(i), A.getY(i))); g.computeVertexNormals(); }
      add(g, c, m, o); return K;
    },
    /** משטח נע: f(u, v) → [x, y, z], ‏u ו-v מ-0 עד 1. לבד, ניירות, עלים */
    sheet(f, nu, nv, c, m, o = {}) {
      const P = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(...f(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, a + 1, b + 1, a, b + 1, b); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); add(g, c, m, o);
      if (!o.one) { const h = new THREE.BufferGeometry(), J = []; for (let i = 0; i < I.length; i += 3) J.push(I[i], I[i + 2], I[i + 1]); h.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); h.setIndex(J); h.computeVertexNormals(); add(h, o.back || c, m, o); }
      return K;
    },
    /** תווית מצוירת: draw(g, w, h) על קנבס. o.curve — רדיוס של בקבוק (התווית נכרכת סביבו), o.px — רוחב הקנבס, o.m — חומר */
    label(w, h, draw, o = {}) {
      const g = o.curve ? new THREE.CylinderGeometry(o.curve2 ?? o.curve, o.curve, h, 24, 1, true, -w / o.curve / 2, w / o.curve) : new THREE.PlaneGeometry(w, h); g.applyMatrix4(M); labels.push({ g, draw, w: Math.round(o.px || 256), h: Math.round(((o.px || 256) * h) / w), m: MAT[o.m || 'paper'], clear: !!o.clear }); return K;
    },
    // ---------- קיצורים ----------
    /** עלה */
    leaf(x, y, z, a, l, c = '#4f8f3a', tilt = 0.5) { return K.at(x, y, z, 0, a, 0, 1, () => K.sheet((u, q) => { const w = Math.sin(q * Math.PI) ** 0.8 * l * 0.3, t = (u - 0.5) * 2; return [q * l * Math.cos(tilt), q * l * Math.sin(tilt) - q * q * l * 0.35 + Math.abs(t) * w * 0.25, t * w]; }, 4, 8, c, 'food')); },
    /** צלחת עמוקה מעט, ברדיוס r */
    plate(r, c = '#f6f4ee', o = {}) { return K.lathe([[0, 0.25], [r * 0.52, 0.25], [r * 0.6, 0.4], [r * 0.74, 1.1], [r, 1.7], [r * 1.01, 1.85], [r * 0.99, 1.95], [r * 0.74, 1.4], [r * 0.58, 0.72], [0, 0.6]], c, 'gloss', { seg: 64, ...o }); },
    bowl(r, h, c = '#f4f1ea', m = 'gloss') { return K.lathe([[0, 0], [r * 0.45, 0], [r * 0.48, h * 0.06], [r * 0.8, h * 0.4], [r, h], [r * 0.96, h * 1.01], [r * 0.76, h * 0.44], [r * 0.4, h * 0.14], [0, h * 0.12]], c, m, { seg: 56, n: 40 }); },
    /** בקבוק: r רדיוס, h גובה, nk רדיוס הצוואר */
    bottle(r, h, nk, c, o = {}) { const s = o.sh ?? 0.62; K.lathe([[0, 0], [r * 0.9, 0], [r, r * 0.12], [r, h * s], [r * 0.92, h * (s + 0.06)], [nk * 1.25, h * (s + 0.2)], [nk, h * (s + 0.26)], [nk, h * 0.94]], c, o.m || 'gloss', o.glass != null ? { glass: o.glass, seg: 40 } : { seg: 40 }); if (o.fill) K.lathe([[0, 0.2], [r * 0.9, 0.2], [r * 0.93, h * s * 0.96], [r * 0.8, h * (s + 0.05)], [0, h * (s + 0.05)]], o.fill, 'wet', { seg: 32 }); K.at(0, h * 0.92, 0, 0, 0, 0, 1, () => K.cyl(nk * 1.15, h * 0.08, o.cap || '#e8e8e4', o.capM || 'satin', { seg: 28 })); return K; },
    text(g, t, x, y, px, c, o = {}) { g.font = `${o.w || 800} ${px}px Rubik,Assistant,"Arial Hebrew",Arial,sans-serif`; g.fillStyle = c; g.textAlign = o.a || 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(t, x, y, o.max); },
    /** מסיים: { solid, glass, labels, box } */
    done() {
      const geo = (D) => { if (!D.I.length) return null; const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); F('position', D.P, 3); F('normal', D.N, 3); F('color', D.C, 3); F('aM', D.M, 4); F('aA', D.A, 2); g.setIndex(D.I.length && D.P.length / 3 < 65536 ? new THREE.Uint16BufferAttribute(D.I, 1) : new THREE.Uint32BufferAttribute(D.I, 1)); g.computeBoundingBox(); return g; };
      const solid = geo(B.solid), glass = geo(B.glass), box = new THREE.Box3(); if (solid) box.union(solid.boundingBox); if (glass) box.union(glass.boundingBox); for (const l of labels) { l.g.computeBoundingBox(); box.union(l.g.boundingBox); }
      return { solid, glass, labels, box, tris: (B.solid.I.length + B.glass.I.length) / 3 };
    },
  };
  return K;
}
// משטח לא אחיד: לחם, אבן, פרי
export function lump(g, amp, sc, seed = 1) {
  const A = g.attributes.position, N = g.attributes.normal, n = (x, y, z) => Math.sin(x * 1.7 + seed * 3.1 + Math.sin(y * 1.3 + seed)) * Math.sin(y * 1.9 + seed * 1.7 + Math.sin(z * 1.1)) + 0.5 * Math.sin(z * 2.7 + x * 1.9 + seed * 5);
  for (let i = 0; i < A.count; i++) { const x = A.getX(i), y = A.getY(i), z = A.getZ(i), d = n(x * sc * 3, y * sc * 3, z * sc * 3) * amp; A.setXYZ(i, x + N.getX(i) * d, y + N.getY(i) * d, z + N.getZ(i) * d); } g.computeVertexNormals();
}
function shapeOf(d) {
  const S = new THREE.Shape(); if (Array.isArray(d)) { d.forEach((p, i) => (i ? S.lineTo(p[0], p[1]) : S.moveTo(p[0], p[1]))); return S; }
  const T = d.match(/[MLQCZ]|-?\d*\.?\d+/g); let i = 0, k = 'M'; const n = () => Number(T[i++]);
  while (i < T.length) { if (/[MLQCZ]/.test(T[i])) { k = T[i++]; if (k === 'Z') { S.closePath(); continue; } } if (k === 'M') { S.moveTo(n(), n()); k = 'L'; } else if (k === 'L') S.lineTo(n(), n()); else if (k === 'Q') S.quadraticCurveTo(n(), n(), n(), n()); else S.bezierCurveTo(n(), n(), n(), n(), n(), n()); }
  return S;
}
