// כיפה על ראשו של יוסף כשהוא בבית הכנסת. רשת קטנה שנצמדת לעצם הראש (בלי לגעת בדמות עצמה — player/character.js),
// באותה צורה שיש במחולל הדמות. המיקום נקבע ב-onBeforeRender — אחרי שהשחקן כבר זז בפריים הזה, בלי איחור.
import * as THREE from 'three';
import { HEAD_O } from '../../../player/head.js';

export function createKippah(call) {
  const R = 5, S = 20, cy = HEAD_O[1] + 0.031, cz = HEAD_O[2] + 0.012, rad = [0.0735 + 0.0115, 0.084 + 0.0165, 0.097 + 0.0145];
  const P = [], I = [], d0 = new THREE.Vector3(0, Math.sin(0.82), Math.cos(0.82)), t1 = new THREE.Vector3(1, 0, 0), t2 = new THREE.Vector3().crossVectors(d0, t1);
  for (let r = 0; r <= R; r++) for (let k = 0; k < S; k++) {
    const a = (0.68 * r) / R, ph = (k / S) * Math.PI * 2, d = d0.clone().multiplyScalar(Math.cos(a)).addScaledVector(t1, Math.cos(ph) * Math.sin(a)).addScaledVector(t2, Math.sin(ph) * Math.sin(a));
    const l = 1 / Math.hypot(d.x / rad[0], d.y / rad[1], d.z / rad[2]);
    P.push(d.x * l, cy + d.y * l, cz + d.z * l);
  }
  for (let r = 0; r < R; r++) for (let k = 0; k < S; k++) { const a = r * S + k, b = r * S + ((k + 1) % S), c = a + S, d = b + S; I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ color: 0x2b3a62, side: THREE.DoubleSide }); mat.fog = false;
  const m = new THREE.Mesh(g, mat);
  m.name = 'synagogue-kippah'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = false;
  let body = null, bone = null, inv = null;
  const find = () => { const sc = call('render', 'scene'); body = sc ? sc.getObjectByName('yosef') : null; const sk = body && body.skeleton, i = sk ? sk.bones.findIndex((b) => b.name === 'head') : -1; bone = i >= 0 ? sk.bones[i] : null; inv = bone ? sk.boneInverses[i] : null; };
  const shown = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
  m.onBeforeRender = () => {
    if (!bone || !body.parent) find();
    if (bone && shown(body)) m.matrixWorld.multiplyMatrices(bone.matrixWorld, inv); else m.matrixWorld.makeScale(0, 0, 0);
  };
  return { mesh: m, worn: () => !!bone && m.matrixWorld.elements[0] !== 0, dispose() { g.dispose(); mat.dispose(); } };
}
