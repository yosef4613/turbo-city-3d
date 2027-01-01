// הצד של העיר — זרועות המחסום של החניון: קורה אדום־לבן על ציר; נפתחת (מתרוממת) כשרכב השחקן קרוב, ונסגרת אחרי כמה שניות.
// InstancedMesh אחד לשתי הזרועות (קריאת ציור אחת): הגאומטריה לאורך ‎+z; זרוע היוצאים מסובבת ב-π סביב Y.
import * as THREE from 'three';
import { builder } from './cars.js';

/** (r9-depots) yaw במקום dir — כיוון הזרוע כשהיא סגורה (0 = ‎+z, ‎π/2 = ‎+x); אז update מקבל want: מערך של מי פתוחה. opts.mat — חומר משותף */
/** barriers: [{x, y, z, dir}] — ציר הזרוע (עולם); dir ‎+1 — הזרוע נמתחת ל-‎+z (נתיב הנכנסים), ‎-1 — ל-‎-z (היוצאים) */
export function buildBarriers(barriers, opts = {}) {
  const group = new THREE.Group();
  group.name = 'landside-barriers';
  const len = opts.len || 4.5, seg = 0.55;
  const bd = builder();
  for (let i = 0, z = 0; z < len - 1e-6; i++, z += seg) bd.box(-0.06, -0.06, z, 0.06, 0.06, Math.min(len, z + seg), i % 2 ? [0.93, 0.93, 0.9] : [0.78, 0.19, 0.17]);
  const mat = opts.mat || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1 });
  const mesh = new THREE.InstancedMesh(bd.build(), mat, barriers.length);
  mesh.name = 'landside-barriers-inst';
  mesh.frustumCulled = false;
  mesh.castShadow = false; mesh.receiveShadow = false; mesh.userData.tcShadowSet = true;
  group.add(mesh);
  const arms = barriers.map((b) => ({ open: 0, dir: b.dir, yaw: b.yaw ?? (b.dir > 0 ? 0 : Math.PI), x: b.x, y: b.y, z: b.z }));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler();
  const apply = () => {
    arms.forEach((a, i) => {
      E.set(-a.open * 1.4, a.yaw, 0, 'YXZ');   // קודם הרמה סביב x המקומי, אחר כך כיוון (π — לנתיב היוצאים)
      Q.setFromEuler(E); V.set(a.x, a.y, a.z); M.compose(V, Q, S); mesh.setMatrixAt(i, M);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  apply();
  return {
    group, mat,
    // מפעילים לפי מרחק מנקודת העניין (px,pz); מחזיר true כשהזווית השתנתה
    update(dt, px, pz, want, also) { // also(i, arm) → true / false, או null: לפי השחקן (r10-landside)
      let ch = false;
      for (let i = 0; i < arms.length; i++) {
        const a = arms[i], s = Math.sin(a.yaw), c = Math.cos(a.yaw), o = also ? also(i, a) : null, near = want ? !!want[i] : o != null ? o : Number.isFinite(px) && Math.hypot(px - a.x, pz - a.z) < 13 && (px - a.x) * s + (pz - a.z) * c > -1;
        const target = near ? 1 : 0, prev = a.open;
        a.open += Math.max(-dt * 0.6, Math.min(dt * 1.4, target - a.open));
        if (a.open !== prev) ch = true;
      }
      if (ch) apply();
      return ch;
    },
    state: () => arms.map((a) => Math.round(a.open * 100) / 100),
  };
}
