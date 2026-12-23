// כלי טיס לתצוגה באולם "טורבו אוויר": הגאומטריה של כלי הטיס של המשחק נכתבת לחומר של ערכת החדרים (צבע לקודקוד) — קריאת ציור אחת לכלי ועוד אחת לרוטור.
import * as THREE from 'three';
import { RoomGeo } from './kit_geo.js';
import { m } from './kit_mat.js';
import { planeMesh } from '../../../../quarry/vehicles/planes.js';

const FLAT = m('flat', '#ffffff');
const S8 = (v) => Math.min(255, Math.max(0, Math.sqrt(v) * 255));
const lin = (h) => { const n = parseInt(String(h).replace('#', ''), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); };
void lin; void S8;
function temp(c) { // עד שמגיע החוזה של 74
  if (c.kind === 'plane') { const q = planeMesh(c.ac, null, {}); return { p: q.position, c: q.color }; }
  return null;
}
export function craftMesh(c, look, mat, parent) {
  const group = new THREE.Group(); parent.add(group); let me = null;
  const setup = (o) => { o.layers.mask = parent.layers.mask; o.castShadow = o.receiveShadow = false; o.frustumCulled = false; o.userData.shadow = false; o.userData.tcShadowSet = true; return o; };
  function build(v) {
    void v; if (me) { me.removeFromParent(); me.geometry.dispose(); } const q = temp(c), g = new RoomGeo(q ? q.p.length / 3 + 10 : 100); g.room('*'); g.at(0, 0, 0, 0); if (q) { const mt = { ...FLAT, r: 0, g: 0, b: 0, gloss: 170, glow: 0, kind: 0 }, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3(); for (let i = 0; i < q.p.length / 9; i++) { const o = i * 9; A.fromArray(q.p, o); B.fromArray(q.p, o + 3); C.fromArray(q.p, o + 6); N.copy(B).sub(A).cross(C.clone().sub(A)).normalize(); const id = []; for (let k = 0; k < 3; k++) { mt.r = q.c[o + k * 3] * 255; mt.g = q.c[o + k * 3 + 1] * 255; mt.b = q.c[o + k * 3 + 2] * 255; id.push(g.v(q.p[o + k * 3], q.p[o + k * 3 + 1], q.p[o + k * 3 + 2], N.x, N.y, N.z, 0, 0, mt, 1, 1)); } g.tri(...id); } }
    else g.box(0, 0.4, 0, 1.6, 1.8, 5, FLAT); me = setup(new THREE.Mesh(g.build().geo, mat)); group.add(me);
  }
  build(look); setup(group);
  return { group, set: build, spin() {}, dispose() { if (me) me.geometry.dispose(); group.removeFromParent(); } };
}
