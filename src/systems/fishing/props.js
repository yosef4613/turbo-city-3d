// רשת ההרמה והצידנית שליד הדייג. חומר אחד עם הדגמים (models/index.js · material), והרשת עצמה — קווים.
import * as THREE from 'three';
import { material } from './models/simple.js';

function paint(g, hex) { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; }
function join(list) {
  const out = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) { const n = list.reduce((s, g) => s + g.attributes[k].array.length, 0), a = new Float32Array(n); let o = 0; for (const g of list) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, 3)); }
  for (const g of list) g.dispose();
  return out;
}
/** רשת: הראשית ביד, הידית לאורך ‎-Z, החישוק בקצה. hoop — המקום של הדג בתוך הרשת */
export function netMesh() {
  const group = new THREE.Group(), L = 1.35, R = 0.27;
  const bar = paint(new THREE.CylinderGeometry(0.014, 0.017, L + 0.25, 8).rotateX(Math.PI / 2).translate(0, 0, -(L - 0.25) / 2), '#3c4a52');
  const grip = paint(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8).rotateX(Math.PI / 2).translate(0, 0, 0.05), '#d8602a');
  const ring = paint(new THREE.TorusGeometry(R, 0.012, 6, 24).rotateX(Math.PI / 2).translate(0, 0, -L - R), '#c9d0d4');
  const frame = new THREE.Mesh(join([bar, grip, ring]), material());
  const V = [], n = 14, m = 5, P = (i, j) => { const a = (i / n) * Math.PI * 2, u = j / m, r = R * Math.sqrt(Math.max(0, 1 - u * u * 0.94)); return [Math.cos(a) * r, -0.42 * u, -L - R + Math.sin(a) * r]; };
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) V.push(...P(i, j), ...P(i + 1, j + 1), ...P(i + 1, j), ...P(i, j + 1));
  const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(V, 3));
  const nm = new THREE.LineBasicMaterial({ color: 0x3f7f6a, transparent: true, opacity: 0.85 }), net = new THREE.LineSegments(ng, nm);
  const hoop = new THREE.Object3D(); hoop.position.set(0, -0.2, -L - R);
  group.add(frame, net, hoop); group.visible = false;
  return { group, hoop, dispose() { group.removeFromParent(); frame.geometry.dispose(); ng.dispose(); nm.dispose(); } };
}
/** צידנית: גוף כחול, מכסה לבן שנפתח (open 0..1) */
export function coolerMesh() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(join([
    paint(new THREE.BoxGeometry(0.56, 0.3, 0.34).translate(0, 0.17, 0), '#2a6fa8'), paint(new THREE.BoxGeometry(0.58, 0.03, 0.36).translate(0, 0.315, 0), '#e9eef0'),
    paint(new THREE.BoxGeometry(0.48, 0.012, 0.26).translate(0, 0.331, 0), '#bfe3ee'), paint(new THREE.BoxGeometry(0.06, 0.05, 0.02).translate(0, 0.24, -0.178), '#e9eef0'),
  ]), material());
  const lidG = join([paint(new THREE.BoxGeometry(0.58, 0.05, 0.36).translate(0, 0.025, -0.18), '#f4f6f5'), paint(new THREE.BoxGeometry(0.3, 0.025, 0.04).translate(0, 0.06, -0.18), '#2a6fa8')]), lid = new THREE.Mesh(lidG, material());
  lid.position.set(0, 0.335, 0.18); group.add(body, lid);
  return { group, open(k) { lid.rotation.x = 1.7 * k; }, dispose() { group.removeFromParent(); body.geometry.dispose(); lidG.dispose(); } };
}
