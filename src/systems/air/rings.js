// הטבעות של בית הספר לטיסה: רשת מופעים אחת (עד 8 טבעות) וקריאת ציור אחת, ועיגול נחיתה. הבאה — זהב וזוהרת, אלה שאחריה — תכלת, מה שעבר — ירוק ונעלם.
import * as THREE from 'three';
const NEXT = new THREE.Color('#FFC61A'), LATER = new THREE.Color('#5FB9E8'), DONE = new THREE.Color('#57D06B');
export function createRings(add, remove) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }); mat.name = 'air-rings';
  let im = null, land = null, list = [], tubeOf = 0; const o = new THREE.Object3D(), c = new THREE.Color();
  function clear() { if (im) { remove(im); im.geometry.dispose(); im.dispose(); im = null; } if (land) { remove(land); land.geometry.dispose(); land = null; } list = []; }
  const setup = (m, name) => { m.name = name; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.userData.shadow = false; m.userData.tcShadowSet = true; add(m); };
  return {
    clear, count: () => list.length,
    show(steps, y0) {
      clear(); steps.forEach((s, i) => { if (s.k === 'ring') list.push({ s, i, t: -1 }); });
      if (list.length) { const r = list[0].s.r; tubeOf = Math.max(0.55, r * 0.05); im = new THREE.InstancedMesh(new THREE.TorusGeometry(1, tubeOf / r, 10, 40), mat, list.length); setup(im, 'air-rings'); }
      const L = steps[steps.length - 1]; if (L && L.k === 'land') { const g = new THREE.RingGeometry(L.rad - 0.7, L.rad, 48); g.rotateX(-Math.PI / 2); land = new THREE.Mesh(g, mat); land.position.set(L.x, y0 + 0.28, L.z); setup(land, 'air-landing'); land.visible = false; }
    },
    update(t, cur, dt) {
      if (im) {
        list.forEach((q, k) => {
          const past = q.i < cur; if (past) q.t = q.t < 0 ? 0 : q.t + dt; const gone = q.t > 0.7, next = q.i === cur || (!past && !list.some((w) => w.i >= cur && w.i < q.i));
          const pulse = next ? 1 + 0.035 * Math.sin(t * 5) : 1, sc = gone ? 0.0001 : q.s.r * pulse * (past ? 1 + q.t * 0.5 : 1);
          o.position.set(q.s.x, q.s.y, q.s.z); o.rotation.set(0, -q.s.h, 0); o.scale.setScalar(sc); o.updateMatrix(); im.setMatrixAt(k, o.matrix); c.copy(past ? DONE : next ? NEXT : LATER); im.setColorAt(k, c);
        });
        im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      }
      if (land) land.visible = Math.sin(t * 6) > -0.4 && list.every((q) => q.i < cur);
    },
    dispose() { clear(); mat.dispose(); },
  };
}
