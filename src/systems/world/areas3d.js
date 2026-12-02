// שטחים שבולטים מהמים (areas: pier — רציפים, breakwater — שובר גלים): גאומטריה פשוטה בקוד.
// סבב 4: הרציפים ושובר הגלים — רשת אחת (אותו חומר, צבעי קודקוד) — קריאת ציור אחת במקום שתיים.
import * as THREE from 'three';
import { Builder } from './trees.js';

const DECK = 1.5, BOTTOM = -5;

function prism(b, poly, top, bottom, color) {
  const up = new THREE.Vector3(0, 1, 0);
  const t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
  // משולש עם כיוון נכון (לפי הנורמל המבוקש)
  const tri = (a, c2, d, n, col) => {
    t1.subVectors(c2, a).cross(t2.subVectors(d, a));
    if (t1.dot(n) < 0) b.tri(a, d, c2, n, n, n, col, col, col, 0, 0, 0);
    else b.tri(a, c2, d, n, n, n, col, col, col, 0, 0, 0);
  };
  const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, z)));
  const tris = THREE.ShapeUtils.triangulateShape(shape.getPoints(), []);
  const P = poly.map(([x, z]) => new THREE.Vector3(x, top, z));
  for (const [a, c, d] of tris) tri(P[a], P[c], P[d], up, color);
  const side = color.clone().multiplyScalar(0.8);
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const n = new THREE.Vector3(q[1] - p[1], 0, -(q[0] - p[0])).normalize();
    const cx = poly.reduce((s, v) => s + v[0], 0) / poly.length, cz = poly.reduce((s, v) => s + v[1], 0) / poly.length;
    if (n.x * ((p[0] + q[0]) / 2 - cx) + n.z * ((p[1] + q[1]) / 2 - cz) < 0) n.negate();
    const a = new THREE.Vector3(p[0], top, p[1]), bb = new THREE.Vector3(q[0], top, q[1]);
    const c = new THREE.Vector3(p[0], bottom, p[1]), d = new THREE.Vector3(q[0], bottom, q[1]);
    tri(a, c, bb, n, side);
    tri(bb, c, d, n, side);
  }
}

export function createAreas3d(world) {
  const group = new THREE.Group();
  group.name = 'world-areas';
  const b = new Builder();
  const deck = b, rocks = b;
  const concrete = new THREE.Color('#CFCBC4'), rock = new THREE.Color('#8E877C');
  let n = 0;
  for (const a of world.areas || []) {
    if (!Array.isArray(a.poly) || a.poly.length < 3) continue;
    if (a.kind === 'pier') { prism(deck, a.poly, DECK, BOTTOM, concrete); n++; }
    if (a.kind === 'breakwater') {
      prism(rocks, a.poly, 1.2, BOTTOM, rock.clone().multiplyScalar(0.8));
      // סלעים לאורך שובר הגלים
      const xs = a.poly.map((p) => p[0]), zs = a.poly.map((p) => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
      const along = x1 - x0 > z1 - z0, L = along ? x1 - x0 : z1 - z0, W = along ? z1 - z0 : x1 - x0;
      let seed = 1;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      for (let s = 0; s < L; s += 2.6) for (const side of [-1, 1]) {
        const off = side * (W / 2 + 0.4 - rnd() * 1.4);
        const cx = along ? x0 + s : (x0 + x1) / 2 + off, cz = along ? (z0 + z1) / 2 + off : z0 + s;
        const r = 1.1 + rnd() * 0.9;
        const fc = (p) => rock.clone().multiplyScalar(0.75 + 0.3 * Math.min(1, Math.max(0, (p.y + 1) / 3)));
        rocks.blob(new THREE.Vector3(cx, 0.6 + rnd() * 0.6, cz), new THREE.Vector3(r, r * 0.75, r * 1.1), 0, { crown: new THREE.Vector3(cx, 0, cz), colorFn: fc, sway: 0, seed: s + side, amp: 0.35, sphereK: 0.2 });
      }
      n++;
    }
  }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
  mat.name = 'world-areas';
  if (b.p.length) { const m = new THREE.Mesh(b.geometry(), mat); m.castShadow = m.receiveShadow = true; m.name = 'piers-breakwater'; group.add(m); }
  group.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; }); // סטטי
  return { group, count: n, deckHeight: DECK, dispose() { group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); mat.dispose(); } };
}
