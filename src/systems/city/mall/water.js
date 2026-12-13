// הקניון — המזרקה החיה (C2B.atrium; 060: "מזרקה … זרמים 6 סילונים, עיגולי גל"): פני מים עם גלים שנעים (הזזת קודקודים
// וטבעות אור בשיידר), 6 סילונים מהשפה אל המרכז, עמוד מים מהקערה העליונה ווילון טיפות שנופל מהקערה לאגן.
// הכול נע בשיידר לפי uTime (בלי עבודה במעבד בכל פריים): הטיפות — Points עם מהירות התחלתית ומסלול בליסטי.
import * as THREE from 'three';

export function createFountain(F) {
  const group = new THREE.Group();
  group.name = 'mall-fountain';
  const uTime = { value: 0 };
  // ---- פני המים (אגן) ----
  const surf = new THREE.RingGeometry(0.5, F.r - 0.04, 72, 10).rotateX(-Math.PI / 2);
  const bowl = new THREE.RingGeometry(0.2, 1.3, 40, 4).rotateX(-Math.PI / 2);
  const wmat = new THREE.MeshStandardMaterial({ color: 0x3f8fb0, roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.82, depthWrite: false });
  wmat.fog = false;
  wmat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'uniform float uTime;\nvarying float vR;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float r = length(position.xz);
        vR = r;
        float w = sin(r * 7.0 - uTime * 3.2) * 0.012 + sin(position.x * 3.1 + uTime * 1.7) * 0.006;
        transformed.y += w;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        { float r0 = max(0.001, length(position.xz)); float d = cos(r0 * 7.0 - uTime * 3.2) * 0.084;
          objectNormal = normalize(vec3(-d * position.x / r0, 1.0, -d * position.z / r0)); }`);
    sh.fragmentShader = 'uniform float uTime;\nvarying float vR;\n' + sh.fragmentShader
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float ring = smoothstep(0.86, 1.0, sin(vR * 7.0 - uTime * 3.2) * 0.5 + 0.5);
        totalEmissiveRadiance += vec3(0.55, 0.75, 0.85) * ring * 0.22;`);
  };
  wmat.customProgramCacheKey = () => 'tc3d-mall-water';
  const water = new THREE.Mesh(surf, wmat); water.position.set(F.x, 0.46, F.z); water.renderOrder = 2;
  const water2 = new THREE.Mesh(bowl, wmat); water2.position.set(F.x, 1.75, F.z); water2.renderOrder = 2;
  group.add(water, water2);

  // ---- הטיפות: סילונים, עמוד מרכזי, וילון מהקערה ----
  const P = [], V = [], A = [];  // מיקום התחלתי, מהירות, [זמן חיים, פאזה]
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const G = 9.8;
  // 6 סילונים מהשפה אל המרכז (קשת)
  for (let j = 0; j < 6; j++) {
    const a = j / 6 * Math.PI * 2 + 0.26, sx = Math.cos(a) * (F.r - 0.25), sz = Math.sin(a) * (F.r - 0.25);
    const T = 1.05, vx = -sx / T * 0.82, vz = -sz / T * 0.82, vy = (0.5 * G * T * T - 0.0) / T * 0.92;
    for (let i = 0; i < 70; i++) {
      P.push(sx, 0.62, sz);
      V.push(vx * (0.97 + rnd() * 0.06), vy * (0.97 + rnd() * 0.06), vz * (0.97 + rnd() * 0.06));
      A.push(T * (0.95 + rnd() * 0.1), i / 70);
    }
  }
  // עמוד מרכזי מהקערה העליונה
  for (let i = 0; i < 260; i++) {
    const a = rnd() * Math.PI * 2, s = 0.25 + rnd() * 0.5;
    P.push(0, 2.55, 0);
    V.push(Math.cos(a) * s, 4.6 + rnd() * 0.8, Math.sin(a) * s);
    A.push(1.05 + rnd() * 0.15, rnd());
  }
  // וילון טיפות מהשפה של הקערה (r≈1.4) אל האגן
  for (let i = 0; i < 240; i++) {
    const a = rnd() * Math.PI * 2, r = 1.42;
    P.push(Math.cos(a) * r, 1.72, Math.sin(a) * r);
    V.push(Math.cos(a) * 0.35, 0.05, Math.sin(a) * 0.35);
    A.push(0.55 + rnd() * 0.05, rnd());
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  pg.setAttribute('aVel', new THREE.Float32BufferAttribute(V, 3));
  pg.setAttribute('aLife', new THREE.Float32BufferAttribute(A, 2));
  pg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.5, 0), 6);
  const pmat = new THREE.PointsMaterial({ color: 0xe2f4ff, size: 0.075, sizeAttenuation: true, transparent: true, opacity: 0.85, depthWrite: false });
  pmat.fog = false;
  pmat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'uniform float uTime;\nattribute vec3 aVel;\nattribute vec2 aLife;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', `float tt = fract(uTime / aLife.x + aLife.y) * aLife.x;
        vec3 transformed = position + aVel * tt - vec3(0.0, 4.9 * tt * tt, 0.0);
        transformed.y = max(transformed.y, 0.44);`);
  };
  pmat.customProgramCacheKey = () => 'tc3d-mall-drops';
  const drops = new THREE.Points(pg, pmat);
  drops.position.set(F.x, 0, F.z);
  drops.renderOrder = 3;
  group.add(drops);
  return {
    group,
    update(t) { uTime.value = t; },
    dispose() { surf.dispose(); bowl.dispose(); pg.dispose(); },
    materials: [wmat, pmat],
  };
}

// דלתות ההזזה: כל הכנפיים ב-InstancedMesh אחד (זכוכית) ומסגרות הכנפיים באחד נוסף. כל דלת נפתחת כשמישהו קרוב
// (השחקן או אחד האנשים) ונסגרת לאט אחריו — כמו בבקשת הבעלים (4.11): "שיפתחו כשמישהו נכנס או יוצא".
export function createDoors(list, glassMat) {
  const n = list.length * 2;
  const pg = new THREE.BoxGeometry(1, 1, 1);
  const fm = new THREE.MeshStandardMaterial({ color: 0x3a3f45, roughness: 0.4, metalness: 0.6 }); fm.fog = false;
  const panes = new THREE.InstancedMesh(pg, glassMat, n);
  const frames = new THREE.InstancedMesh(pg, fm, n * 2);
  panes.name = 'mall-door-panes'; frames.name = 'mall-door-frames';
  panes.renderOrder = 3;
  const st = list.map((d) => ({ ...d, open: 0, set: -1 }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  function place(i) {
    const d = st[i], hw = d.w / 4, off = hw + d.open * d.w * 0.46;
    for (let k = 0; k < 2; k++) {
      const sg = k ? 1 : -1, c = sg * off;
      const cx = d.axis === 'x' ? d.x + c : d.x, cz = d.axis === 'x' ? d.z : d.z + c;
      const sx = d.axis === 'x' ? d.w / 2 : 0.03, sz = d.axis === 'x' ? 0.03 : d.w / 2;
      m.compose(p.set(cx, d.h / 2, cz), q, s.set(sx, d.h - 0.02, sz));
      panes.setMatrixAt(i * 2 + k, m);
      // המסגרת: עמוד בצד הפנימי של הכנף + פס תחתון
      const ex = d.axis === 'x' ? cx - sg * (d.w / 4 - 0.03) : cx, ez = d.axis === 'x' ? cz : cz - sg * (d.w / 4 - 0.03);
      m.compose(p.set(ex, d.h / 2, ez), q, s.set(d.axis === 'x' ? 0.06 : 0.07, d.h, d.axis === 'x' ? 0.07 : 0.06));
      frames.setMatrixAt((i * 2 + k) * 2, m);
      m.compose(p.set(cx, 0.06, cz), q, s.set(d.axis === 'x' ? d.w / 2 : 0.07, 0.12, d.axis === 'x' ? 0.07 : d.w / 2));
      frames.setMatrixAt((i * 2 + k) * 2 + 1, m);
    }
  }
  for (let i = 0; i < st.length; i++) place(i);
  panes.instanceMatrix.needsUpdate = true; frames.instanceMatrix.needsUpdate = true;
  return {
    meshes: [panes, frames],
    // who: [{x,z}] — מי קרוב (השחקן ראשון)
    update(dt, who) {
      let dirty = false;
      for (let i = 0; i < st.length; i++) {
        const d = st[i];
        let want = 0;
        for (const w of who) { if (Math.abs(w.x - d.x) < (d.axis === 'x' ? d.w / 2 + 1.2 : 2.6) && Math.abs(w.z - d.z) < (d.axis === 'x' ? 2.6 : d.w / 2 + 1.2)) { want = 1; break; } }
        const o = d.open + Math.sign(want - d.open) * Math.min(Math.abs(want - d.open), dt * (want ? 2.6 : 1.3));
        if (o !== d.open) { d.open = o; place(i); dirty = true; }
      }
      if (dirty) { panes.instanceMatrix.needsUpdate = true; frames.instanceMatrix.needsUpdate = true; }
    },
    state: () => st.map((d) => ({ id: d.id, open: Math.round(d.open * 100) / 100 })),
    dispose() { pg.dispose(); fm.dispose(); },
  };
}
