// אנשים עומדים במקום קבוע (רחבת הטרמינל, תחנות): אותה דמות ואותה תוכנית שיידר של הולכי הרגל. קריאת ציור אחת (שתיים כשעומדים ממש לידם),
// ורק עד RANGE מ'. גברים, בחורים וילדים בלבד. צל המגע — render/contact.js.
import * as THREE from 'three';
import { makePedMeshes, pedBody, putPed, PED_ATTRS } from './mesh.js';
import { PED_CROWDS } from '../../shared/ped_crowds.js';

const RANGE = 150, NEAR = 26;
/** list: [{ x, y, z, yaw (0 = פונה אל ‎+Z), L: מראה (pedBody), sit? — יושב (y = המושב − 0.42), hidden?, ph / amp — הולך: שלב ועוצמת הצעד (city/cruisequay.js), pose? — 2 ידיים למעלה, 3 אוחז לפניו, 4 מנופף }] */
// o.near() — עד איזה מרחק בפירוט המלא; o.view() — המצלמה: מי שמאחוריה לא מצויר (תפאורת החגים)
export function createStanders(list, label, opt = {}) {
  const n = Math.max(1, list.length), M = makePedMeshes(n, n, label), group = new THREE.Group();
  group.name = label; group.add(M.near, M.far); PED_CROWDS.add(M.near); PED_CROWDS.add(M.far);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
  for (const a of list) pedBody(a.L);
  function flush(me, c) {
    me.count = c; me.visible = c > 0; if (!c) return;
    me.instanceMatrix.needsUpdate = true; for (const k of PED_ATTRS) me.geometry.attributes[k].needsUpdate = true;
  }
  return {
    group, count: () => M.near.count + M.far.count,
    frame(night, t, cam) {
      let i = 0, j = 0;
      const NR = opt.near ? opt.near() : NEAR, V = opt.view ? opt.view() : null, e = V && V.matrixWorld.elements, vl = e ? Math.hypot(e[8], e[10]) : 0, vx = vl > 0.3 ? -e[8] / vl : 0, vz = vl > 0.3 ? -e[10] / vl : 0;
      M.material.userData.time.value = t; M.material.userData.glow.value = night > 0.5 ? 0.12 : 0;
      for (let k = 0; k < list.length; k++) {
        const a = list[k]; if (a.hidden) continue;
        const d = cam ? Math.hypot(a.x - cam.x, a.z - cam.z) : 0;
        if (d > RANGE || (vl > 0.3 && d > 4 && (a.x - e[12]) * vx + (a.z - e[14]) * vz < d * 0.2)) continue; // מחוץ ל-78° לכל צד
        const nr = d < NR, me = nr ? M.near : M.far, o = nr ? i++ : j++, sc = a.L.h / 1.75;
        m.compose(p.set(a.x, a.sit ? a.y + 0.48 - a.L.hip * sc : a.y, a.z), q.setFromAxisAngle(up, a.yaw), s.set(sc, sc, sc)); m.toArray(me.instanceMatrix.array, o * 16);
        putPed(me.geometry.attributes, o, a.L, a.amp ? a.ph % 402.1238 : k * 1.7, a.amp || 0, a.sit ? 1 : a.pose || 0, a.amp ? 0 : Math.sin(t * 0.35 + k * 2.1) * 0.4);
      }
      flush(M.near, i); flush(M.far, j);
    },
    dispose() { for (const me of [M.near, M.far]) { PED_CROWDS.delete(me); me.geometry.dispose(); me.dispose(); } M.material.dispose(); },
  };
}
