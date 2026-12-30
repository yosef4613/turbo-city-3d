// חפץ שעומד בעולם בלי לזוז (סימן של סיפור צד): כל הרשתות שלו לרשת אחת או שתיים, עם הצבעים בקודקודים.
// מזוודה על עגלה = 43 רשתות, ועם הצל כפול; היא עמדה ליד הטרמינל כבר מתחילת המשחק, וגם מי שבפנים שילם עליה.
// נשארים בנפרד: חומר עם טקסטורה, שקוף או זוהר (לפי חומר), ורשת עם כמה חומרים.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

let MATTE = null, METAL = null;
const matte = () => MATTE || (MATTE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.03 }));
const metal = () => METAL || (METAL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.7 }));
const plain = (m) => m.isMeshStandardMaterial && !m.map && !m.transparent && !m.alphaTest && !m.normalMap && !m.vertexColors && m.side === THREE.FrontSide && m.visible && !(m.emissiveIntensity > 0 && m.emissive.getHex());
const KEEP = ['position', 'normal', 'uv'];

function piece(o, inv, color, vc) {
  const mx = inv.clone().multiply(o.matrixWorld), flip = mx.determinant() < 0;
  let g = o.geometry.clone().applyMatrix4(mx);
  if (g.index) { const n = g.toNonIndexed(); g.dispose(); g = n; }
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count;
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  for (const k of Object.keys(g.attributes)) if (!KEEP.includes(k) && !(vc && k === 'color')) g.deleteAttribute(k);
  g.morphAttributes = {}; g.clearGroups();
  if (flip) for (const k of Object.keys(g.attributes)) { // מראה: הופכים את כיוון המשולשים, אחרת רואים אותם מבפנים
    const a = g.attributes[k], s = a.itemSize, A = a.array;
    for (let i = 0; i < n; i += 3) for (let c = 0; c < s; c++) { const p = (i + 1) * s + c, q = (i + 2) * s + c, v = A[p]; A[p] = A[q]; A[q] = v; }
  }
  if (color) { const c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = color.r; c[i * 3 + 1] = color.g; c[i * 3 + 2] = color.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  return g;
}

/** ממזג את p.group במקום. מחזיר undo — להחזיר את הרשתות המקוריות לפני p.dispose (הוא משחרר אותן בעצמו) */
export function bakeStatic(group) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(), by = new Map(), out = [], made = [];
  const shown = (o) => { for (let q = o; q && q !== group.parent; q = q.parent) if (!q.visible) return false; return true; };
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || !o.geometry.attributes.position || !shown(o)) return;
    const m = o.material, key = plain(m) ? (m.metalness > 0.4 ? metal() : matte()) : m;
    if (!by.has(key)) by.set(key, []);
    by.get(key).push(o);
  });
  for (const [m, list] of by) {
    const own = m === MATTE || m === METAL;
    if (list.length < 2 && !own) continue;
    const parts = list.map((o) => piece(o, inv, own ? o.material.color : null, m.vertexColors)), mesh = new THREE.Mesh(mergeGeometries(parts, false), m);
    for (const g of parts) g.dispose();
    mesh.castShadow = list.some((o) => o.castShadow); mesh.receiveShadow = true; mesh.name = 'side-static';
    for (const o of list) { out.push([o, o.parent]); }
    made.push(mesh);
  }
  for (const [o] of out) o.removeFromParent();
  for (const m of made) group.add(m);
  return () => { for (const m of made) { m.removeFromParent(); m.geometry.dispose(); } for (const [o, p] of out) p.add(o); };
}
