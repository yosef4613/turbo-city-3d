// בונה את הדגמים של רכבי הבסיס (קובץ נטען לפי דרישה, כשמתקרבים לבסיס): buildArmy(id) → { group, pose(s), far(on), dispose }
import * as THREE from 'three';
import { detailMaterial } from '../materials.js';
import { bakeArmy, armyGeom } from './kit.js';
import { TANK, tankHull, tankTurret, tankGun, tankLink, roadWheel, sprocket } from './tank_model.js';
import { trackPath, layTrack } from './tracks.js';

const G = new Map(), geo = (k, make) => { let g = G.get(k); if (!g) { g = armyGeom(make()); G.set(k, g); } return g; }; // משותפת לכל המופעים, לא משתחררת
const inst = (g, m, n, sph) => { const o = new THREE.InstancedMesh(g, m, n); o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.castShadow = true; o.receiveShadow = false; o.boundingSphere = sph; return o; };
let path = null;
const hullAO = (x, y, z) => (Math.abs(x) < 1.2 && y < 0.9 ? 0.55 : y < 0.75 ? 0.8 : 1), turAO = (x, y) => (y < 0.12 ? 0.6 : 1);

function buildTank() {
  const T = TANK, mat = detailMaterial(), grp = new THREE.Group(); path ||= trackPath(T);
  const mesh = (k, make, p = grp) => { const o = new THREE.Mesh(geo(k, make), mat); o.castShadow = o.receiveShadow = true; o.name = k; p.add(o); return o; };
  const near = new THREE.Group(), far = new THREE.Group(); grp.add(near, far); far.visible = false;
  mesh('tank.hull', () => bakeArmy(tankHull(), { ao: hullAO, dust: 0.42, y1: 1.45 }), near);
  const mk = (p, l) => { const t = new THREE.Group(), g = new THREE.Group(); t.position.set(...T.turret); g.position.set(...T.gun); t.add(g); p.add(t); mesh('tank.tur' + l, () => bakeArmy(tankTurret(l), { ao: turAO, dust: 0.16, y0: -1, y1: 2 }), t); mesh('tank.gun' + l, () => bakeArmy(tankGun(l), { dust: 0.1, y0: -1, y1: 1 }), g); return [t, g]; };
  const N = mk(near, 0), F = mk(far, 1), sph = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 4.4);
  const links = inst(geo('tank.link', () => bakeArmy(tankLink(), { dust: 0.25, y0: -0.1, y1: 0.1 })), mat, path.n * 2, sph), wheels = inst(geo('tank.wheel', () => bakeArmy(roadWheel(), { dust: 0.45, y0: -1, y1: 1.6 })), mat, 14, sph), spr = inst(geo('tank.spr', () => bakeArmy(sprocket(), { dust: 0.25, y0: -1, y1: 1 })), mat, 2, sph);
  links.name = 'tracks'; wheels.name = 'wheels'; near.add(links, wheels, spr);
  { const h = mesh('tank.far', () => { const P = tankHull(1); for (const s of [-1, 1]) { for (const w of T.wheels) P.add(roadWheel(1).move(s * T.track, w.y, w.z)); const n = 40; for (let i = 0; i < n; i++) { const a = Math.round((i / n) * 512), b = Math.round(((i + 1) / n) * 512), z0 = path.z[a], y0 = path.y[a], z1 = path.z[b], y1 = path.y[b], x = s * T.track, w = T.tw / 2, l = Math.hypot(z1 - z0, y1 - y0) || 1, ny = -(z1 - z0) / l, nz = (y1 - y0) / l; P.quad([x - w, y0, z0, 0, ny, nz], [x + w, y0, z0, 0, ny, nz], [x + w, y1, z1, 0, ny, nz], [x - w, y1, z1, 0, ny, nz], 'track'); } } return bakeArmy(P, { ao: hullAO, dust: 0.42, y1: 1.45 }); }, far); void h; }
  const lift = [new Float32Array(6), new Float32Array(6)], M = new THREE.Matrix4(), R = new THREE.Matrix4(); let sig = NaN;
  const api = {
    group: grp, T, turret: N[0], gun: N[1], kind: 'tank',
    /** s: { l, r — מרחק הזחלים (מ'), yaw, pitch, recoil 0..1, lift: [שמאל, ימין] } */
    pose(s) {
      for (const [t, g] of [N, F]) { t.rotation.y = -(s.yaw || 0); g.rotation.x = s.pitch || 0; g.position.z = T.gun[2] + (s.recoil || 0) * 0.34; }
      if (!near.visible) return; const L = s.lift || lift; let q = (s.l || 0) * 31 + (s.r || 0) * 17; for (let i = 0; i < 6; i++) q += L[0][i] * (i + 3) * 7 + L[1][i] * (i + 11) * 5; if (q === sig) return; sig = q;
      layTrack(links, 0, path, T, -T.track, -(s.l || 0), L[0]); layTrack(links, path.n, path, T, T.track, -(s.r || 0), L[1]); links.instanceMatrix.needsUpdate = true;
      let k = 0; for (const sd of [0, 1]) { const x = (sd ? 1 : -1) * T.track, d = sd ? s.r || 0 : s.l || 0; R.makeRotationX(-d / T.wr); T.wheels.forEach((w, i) => { M.makeTranslation(x, w.y + L[sd][i], w.z).multiply(R); wheels.setMatrixAt(k++, M); }); M.makeTranslation(x, T.idler.y, T.idler.z).multiply(R.makeScale(1, T.idler.r / T.wr, T.idler.r / T.wr)).multiply(R.makeRotationX(-d / T.idler.r)); wheels.setMatrixAt(k++, M); M.makeTranslation(x, T.drive.y, T.drive.z).multiply(R.makeRotationX(-d / T.drive.r)); spr.setMatrixAt(sd, M); }
      wheels.instanceMatrix.needsUpdate = spr.instanceMatrix.needsUpdate = true;
    },
    far(on) { if (far.visible !== on) { far.visible = on; near.visible = !on; sig = NaN; } },
    dispose() { links.dispose(); wheels.dispose(); spr.dispose(); },
  };
  api.pose({}); return api;
}
export const buildArmy = (id) => ({ army_tank: buildTank }[id] || (() => null))();
export const armyModels = ['army_tank'];
