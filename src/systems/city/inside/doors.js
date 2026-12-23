// פנים — דלתות הזזה מזכוכית: כל הכנפיים במופע אחד (זכוכית) והמסגרות באחד נוסף. נפתחות כשהשחקן או אחד האנשים קרוב.
import * as THREE from 'three';
export function createDoors(list, glassMat) {
  const n = Math.max(1, list.length * 2), pg = new THREE.BoxGeometry(1, 1, 1), fm = new THREE.MeshBasicMaterial({ color: 0x24282d }); fm.fog = false;
  const panes = new THREE.InstancedMesh(pg, glassMat, n), frames = new THREE.InstancedMesh(pg, fm, n * 3);
  panes.name = 'inside-door-panes'; frames.name = 'inside-door-frames'; panes.renderOrder = 3; panes.frustumCulled = frames.frustumCulled = false;
  panes.count = list.length * 2; frames.count = list.length * 6;
  const st = list.map((d) => ({ ...d, open: 0 })), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const put = (mesh, i, d, c, y, h, along, th) => { const X = d.axis === 'x'; m.compose(p.set(X ? d.x + c : d.x, (d.y || 0) + y, X ? d.z : d.z + c), q, s.set(X ? along : th, h, X ? th : along)); mesh.setMatrixAt(i, m); };
  function place(i) {
    const d = st[i], hw = d.w / 4, off = hw + d.open * d.w * 0.46;
    for (let k = 0; k < 2; k++) { const sg = k ? 1 : -1, c = sg * off, j = (i * 2 + k) * 3; put(panes, i * 2 + k, d, c, d.h / 2, d.h - 0.02, d.w / 2, 0.02); put(frames, j, d, c - sg * (hw - 0.03), d.h / 2, d.h, 0.05, 0.05); put(frames, j + 1, d, c, 0.05, 0.1, d.w / 2, 0.05); put(frames, j + 2, d, c, d.h - 0.04, 0.08, d.w / 2, 0.05); }
  }
  for (let i = 0; i < st.length; i++) place(i);
  return {
    meshes: [panes, frames],
    update(dt, who) {
      let dirty = false;
      for (let i = 0; i < st.length; i++) {
        const d = st[i], X = d.axis === 'x'; let want = 0;
        for (const w of who) if ((w.lv || 0) === (d.lv || 0) && Math.abs(w.x - d.x) < (X ? d.w / 2 + 1.2 : 2.6) && Math.abs(w.z - d.z) < (X ? 2.6 : d.w / 2 + 1.2)) { want = 1; break; }
        const o = d.open + Math.sign(want - d.open) * Math.min(Math.abs(want - d.open), dt * (want ? 2.6 : 1.3));
        if (o !== d.open) { d.open = o; place(i); dirty = true; }
      }
      if (dirty) { panes.instanceMatrix.needsUpdate = true; frames.instanceMatrix.needsUpdate = true; }
    },
    state: () => st.map((d) => ({ id: d.id, open: Math.round(d.open * 100) / 100 })),
    dispose() { pg.dispose(); fm.dispose(); panes.dispose(); frames.dispose(); },
  };
}
