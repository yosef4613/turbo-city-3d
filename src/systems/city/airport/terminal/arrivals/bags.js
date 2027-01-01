// המזוודות: צורות אמיתיות (פינות מעוגלות) ברשת אחת — חמישה סוגים, והשיידר מציג לכל מופע רק את הסוג שלו (aVar מול iVar):
// קריאת ציור אחת לכל המזוודות. צבע המופע צובע את הגוף; מה שכהה (רוכסן, ידית, גלגלים) נשאר כהה.
import * as THREE from 'three';

export const KINDS = 5; // 0 קשיחה · 1 בד · 2 תיק צד עגול · 3 קרטון · 4 תרמיל
const K = new THREE.Color();
// קופסה עם פינות מעוגלות: כל קודקוד נדחף לכדור ברדיוס r סביב הקופסה הפנימית
export function rbox(w, h, d, r, seg = 3) {
  const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg), p = g.attributes.position, n = g.attributes.normal, H = [w / 2 - r, h / 2 - r, d / 2 - r], v = [0, 0, 0], W = [w / 2, h / 2, d / 2];
  for (let i = 0; i < p.count; i++) {
    const a = [p.getX(i), p.getY(i), p.getZ(i)];
    // הקודקודים הפנימיים עוברים לקו שבו מתחיל העיגול
    for (let k = 0; k < 3; k++) if (Math.abs(Math.abs(a[k]) - W[k]) > 1e-5) a[k] = Math.sign(a[k]) * (seg === 3 ? H[k] : Math.min(H[k], Math.abs(a[k])));
    let l = 0; for (let k = 0; k < 3; k++) { const c = Math.max(-H[k], Math.min(H[k], a[k])); v[k] = a[k] - c; a[k] = c; l += v[k] * v[k]; }
    l = Math.sqrt(l) || 1; for (let k = 0; k < 3; k++) v[k] /= l;
    p.setXYZ(i, a[0] + v[0] * r, a[1] + v[1] * r, a[2] + v[2] * r); n.setXYZ(i, v[0], v[1], v[2]);
  }
  return g;
}
/** חלקים [גאומטריה, צבע, x, y, z, סיבוב?] → רשת אחת עם color (ו-aVar) */
export function join(list) {
  const P = [], N = [], C = [], A = [], M = new THREE.Matrix4(), E = new THREE.Euler();
  for (const [g0, c, x = 0, y = 0, z = 0, rot = null, va = 0] of list) {
    const g = g0.index ? g0.toNonIndexed() : g0; if (rot) E.set(...rot); else E.set(0, 0, 0); M.makeRotationFromEuler(E).setPosition(x, y, z); const q = g.clone().applyMatrix4(M); K.set(c || '#ffffff'); const src = c ? null : g.attributes.color;
    const p = q.attributes.position, n = q.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); if (src) C.push(src.getX(i), src.getY(i), src.getZ(i)); else C.push(K.r, K.g, K.b); A.push(va); }
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); o.setAttribute('aVar', new THREE.Float32BufferAttribute(A, 1));
  o.computeBoundingSphere(); return o;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), D = '#1d1e20', W = '#f4f4f4';
const arch = (r, t) => new THREE.TorusGeometry(r, t, 3, 6, Math.PI);

/** כל סוג — רשת משלו (מצוירים רק המשולשים של הסוג), שוכב על הסרט: x — לרוחב הסרט, y=0 — התחתית */
export function bagGeos() {
  const L = [], add = (va, g, c, x, y, z, rot) => L.push([g, c, x, y, z, rot || null, va]);
  // תווית טיסה: לולאה לבנה עם פס צהוב
  const tag = (va, x, y, z) => { add(va, box(0.05, 0.004, 0.17), '#ffffff', x, y, z, [0.18, 0.3, 0]); add(va, box(0.052, 0.005, 0.03), '#e8b92b', x + 0.012, y + 0.006, z + 0.05, [0.18, 0.3, 0]); };
  // 0 — קשיחה: גוף מעוגל, צלעות, רוכסן, ידית צד, גלגלים, ידית נשלפת
  add(0, rbox(0.72, 0.27, 0.48, 0.07), W, 0, 0.16, 0); for (let i = 0; i < 5; i++) add(0, box(0.6, 0.02, 0.035), '#dadada', 0, 0.297, -0.15 + i * 0.075); add(0, box(0.722, 0.018, 0.482), D, 0, 0.16, 0);
  add(0, arch(0.07, 0.012), D, 0, 0.16, 0.236, [Math.PI / 2, 0, 0]); for (const e of [-1, 1]) for (const y of [0.09, 0.23]) add(0, box(0.05, 0.055, 0.035), D, 0.375, y, e * 0.17); add(0, box(0.02, 0.05, 0.2), D, -0.362, 0.2, 0); tag(0, -0.2, 0.31, 0.12);
  // 1 — בד: כיס קדמי, פסים, ידית, סרט זיהוי
  add(1, rbox(0.68, 0.28, 0.46, 0.05), '#dcdcdc', 0, 0.155, 0); add(1, rbox(0.46, 0.05, 0.34, 0.02, 1), W, 0.06, 0.305, 0); add(1, box(0.4, 0.006, 0.012), D, 0.06, 0.332, 0.1); add(1, box(0.684, 0.014, 0.464), D, 0, 0.21, 0); add(1, arch(0.075, 0.014), D, -0.05, 0.16, 0.225, [Math.PI / 2, 0, 0]); add(1, box(0.05, 0.302, 0.476), '#f2c230', -0.22, 0.155, 0); for (const e of [-1, 1]) add(1, box(0.05, 0.07, 0.05), D, 0.35, 0.05, e * 0.17);
  // 2 — תיק צד עגול: גליל רך, רצועות, ידיות
  add(2, new THREE.CapsuleGeometry(0.17, 0.4, 3, 9), W, 0, 0.17, 0, [0, 0, Math.PI / 2]); for (const e of [-0.14, 0.14]) { add(2, new THREE.CylinderGeometry(0.174, 0.174, 0.045, 9, 1, true), D, e, 0.17, 0, [0, 0, Math.PI / 2]); } for (const e of [-0.07, 0.07]) add(2, arch(0.14, 0.013), D, 0, 0.3, e, [e * 5, 0, 0]); add(2, box(0.36, 0.01, 0.014), D, 0, 0.342, 0); tag(2, 0.24, 0.33, 0.05);
  // 3 — קרטון: דבק חום, חבל, מדבקת משלוח
  add(3, box(0.6, 0.36, 0.46), '#ffffff', 0, 0.18, 0); add(3, box(0.604, 0.364, 0.055), '#c9b48f', 0, 0.18, 0); add(3, box(0.17, 0.004, 0.12), '#fdfdf8', 0.16, 0.362, 0.13); add(3, box(0.13, 0.005, 0.02), '#a02c28', 0.16, 0.363, 0.15); add(3, box(0.012, 0.37, 0.47), '#e9dcc0', -0.17, 0.18, 0);
  // 4 — תרמיל: גוף עגלגל, כיס, כתפיות
  add(4, rbox(0.52, 0.24, 0.36, 0.1), W, 0, 0.13, 0); add(4, rbox(0.26, 0.09, 0.28, 0.04, 1), '#cfcfcf', -0.08, 0.25, 0); add(4, box(0.012, 0.012, 0.26), D, 0.12, 0.248, 0); for (const e of [-1, 1]) add(4, box(0.38, 0.02, 0.06), D, 0, 0.012, e * 0.09); add(4, arch(0.045, 0.011), D, 0.26, 0.14, 0, [0, 0, -Math.PI / 2]);
  return Array.from({ length: KINDS }, (_, k) => join(L.filter((q) => q[6] === k)));
}
/** חומר רגיל עם צבע קודקוד, שמציג רק את הסוג של המופע */
export function bagsMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.08 }); m.fog = false;
  m.onBeforeCompile = (sh) => { sh.vertexShader = 'attribute float aVar;\nattribute float iVar;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nif (abs(aVar - iVar) > 0.5) transformed = vec3(0.0);'); };
  m.customProgramCacheKey = () => 'tc3d-bags-1';
  return m;
}
// מזוודה עומדת על גלגלים עם ידית נשלפת (לדמות שגוררת)
export function rollerGeo() {
  const L = [[rbox(0.42, 0.58, 0.25, 0.06), W, 0, 0.38, 0], [box(0.424, 0.584, 0.016), D, 0, 0.38, 0]];
  for (let i = 0; i < 4; i++) L.push([box(0.03, 0.48, 0.02), '#dadada', -0.12 + i * 0.08, 0.38, 0.127]);
  for (const e of [-1, 1]) { L.push([box(0.016, 0.44, 0.016), '#b9c0c5', e * 0.09, 0.87, -0.1]); for (const z of [-0.08, 0.08]) L.push([box(0.03, 0.06, 0.06), D, e * 0.15, 0.045, z]); }
  L.push([rbox(0.24, 0.035, 0.035, 0.012, 1), D, 0, 1.1, -0.1], [box(0.05, 0.14, 0.004), '#ffffff', 0.12, 0.62, 0.142, [0, 0, 0.2]]); return join(L);
}
// עגלה עמוסה: מסגרת צינורות, מזוודה גדולה (נצבעת), עוד אחת ותיק למעלה
export function cartGeo() {
  const S = '#a9b0b5', cyl = (r, l) => new THREE.CylinderGeometry(r, r, l, 7), L = [[box(0.56, 0.03, 0.8), S, 0, 0.2, 0], [box(0.56, 0.12, 0.03), S, 0, 0.27, -0.4], [rbox(0.62, 0.05, 0.05, 0.02, 1), '#c8282c', 0, 1.03, 0.52], [box(0.5, 0.24, 0.02), '#24507a', 0, 0.74, 0.44]];
  for (const e of [-1, 1]) { L.push([cyl(0.017, 0.86), S, e * 0.27, 0.61, 0.46, [0.12, 0, 0]]); for (const z of [-0.3, 0.32]) L.push([cyl(0.075, 0.035), D, e * 0.25, 0.08, z, [0, 0, Math.PI / 2]]); }
  L.push([rbox(0.5, 0.28, 0.7, 0.06), W, 0, 0.36, 0], [box(0.504, 0.016, 0.704), D, 0, 0.36, 0], [rbox(0.44, 0.24, 0.58, 0.05), '#8d8577', 0.01, 0.63, 0.02], [box(0.444, 0.014, 0.584), D, 0.01, 0.63, 0.02], [new THREE.CapsuleGeometry(0.1, 0.2, 2, 7), '#3c4650', 0, 0.84, 0.05, [0, 0, Math.PI / 2]]); return join(L);
}
