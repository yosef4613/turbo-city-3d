// התוכניות שההידור שלהן ארוך (r5-cpu, מכונה 91). במחשב האמיתי (D3D11) הידור של חומר התפאורה (city-pull) לקח 20.7 שנ', הבניינים 18.8,
// ההולכים 4.9, הבית 3.9, צבע המכוניות 2.6 והקרקע 2.0 — והם הוגשו רק בשנייה 18, אחרי שהכול נבנה. כאן: רשת דמה קטנה לכל אחת, עם חומר
// מאותה פונקציה ואותם דגלים (מופעים, צבע מופע, צבע קודקוד, מפה), והיא מוגשת מיד אחרי ה-init של render. ההידור רץ ברקע בזמן שהעולם
// והעיר נבנים. החומר האמיתי מגיע לאותו מפתח ולכן מקבל את התוכנית המוכנה. הבדיקה: tests/review/slow_shaders.mjs. ‏?slow1=0 — כבוי.
import * as THREE from 'three';
import { facadeProbe, groundProbe } from '../systems/city/materials.js';
import { pullMaterial, SURF } from '../systems/city/pull.js';
import { makePedMaterial } from '../systems/peds/mesh.js';
import { createHomeMaterial } from '../systems/home/material.js';
import { paintMaterial, setVehicleQuality } from '../systems/vehicles/materials.js';

function geo() {
  const g = new THREE.BufferGeometry();
  for (const [k, n] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2], ['aFac', 2], ['aPar', 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(3 * n), n));
  return g;
}
export function slowMeshes(quality) {
  setVehicleQuality(quality); // הרמה היא חלק מהמפתח (vehicles קורא לזה באותו ערך ב-init שלו)
  const g = geo(), px = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); px.needsUpdate = true;
  const facade = facadeProbe();
  // טקסטורת הקודקודים היא של מספרים שלמים (pull.js): גם כאן מסוג זה — טקסטורה רגילה לא מתאימה לשיידר
  const pt = new THREE.DataTexture(new Uint32Array(4), 1, 1, THREE.RGBAIntegerFormat, THREE.UnsignedIntType); pt.internalFormat = 'RGBA32UI'; pt.needsUpdate = true;
  const out = [];
  const add = (name, mat, inst = false) => {
    const m = inst ? new THREE.InstancedMesh(g, mat, 1) : new THREE.Mesh(g, mat);
    if (inst) m.setColorAt(0, new THREE.Color(1, 1, 1));
    m.name = 'tc-slow-' + name; m.receiveShadow = true; m.castShadow = false; m.frustumCulled = false; m.userData.tcShadowSet = true;
    out.push(m);
  };
  // לפי משך ההידור: הארוכות קודם
  add('pull', pullMaterial(facade, { value: pt }, px, 'city', SURF.main), true);
  add('pull-deep', pullMaterial(facade, { value: pt }, px, 'city', SURF.deep), true); // תחנות ושרוולים (חלונות)
  add('facade', facade);
  add('peds', makePedMaterial(), true);
  add('home', createHomeMaterial());
  add('paint', paintMaterial(0xffffff, null, 'sedan'));
  add('ground', groundProbe());
  return out;
}
