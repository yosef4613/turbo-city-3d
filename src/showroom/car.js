// אולם התצוגה — הרכב: אותה הרכבה כמו ב-vehicles (index.js, makeVisual): גוף (צבע), זכוכית, פרטים, פנסים (+לוחיות),
// הבזקים, 4 גלגלים (InstancedMesh) ולהבת ניטרו — מאותם בונים ואותם חומרים, כך שמה שרואים כאן הוא מה שיש במשחק.
// lod — רמת הפירוט שנשלחת ל-buildCar (0 — מלא, 1 — קרוב, 2 — פשוט).
import * as THREE from 'three';
import { mkInfo } from '../systems/vehicles/specs.js';
import { buildCar, buildWheel, buildGlow, LG } from '../systems/vehicles/mesh_car.js';
import { styled, tuneOf } from '../systems/vehicles/tune.js';
import { buildBoat } from '../systems/vehicles/mesh_boat.js';
import { paintMaterial, glassMaterial, detailMaterial, lightMaterial, glowMaterial, flameMaterial, setEnv, sharedEnvIntensity, tuneLook } from '../systems/vehicles/materials.js';

const _m = new THREE.Matrix4(), _r = new THREE.Matrix4();

// custom של רכב כביש — מה שמותקן מהמוסך (vehicles/tune.js)
// custom — סירות של חנות הסירות: {stripe, up} (mesh_boats5.js)
export function createCar(type, color, lod, env, custom = null) {
  const info0 = mkInfo(type), tuned = info0.kind !== 'boat' && custom && !lod ? tuneOf(info0, custom) : null;
  const info = tuned ? styled(info0, tuned.st) : info0;
  const boat = info.kind === 'boat';
  setEnv(env);
  const G = boat ? buildBoat(info, custom) : buildCar(info, lod);
  const glowGeo = buildGlow(G.glows, info);
  let wheelGeo = null;
  if (!boat) {
    const style = info.ds.rim || (info.kind !== 'car' ? 'truck' : 'alloy');
    wheelGeo = buildWheel(info.r, info.tw, style, lod, info);
  }
  const grp = new THREE.Group();
  grp.name = 'showroom-' + type;
  const paint = paintMaterial(new THREE.Color(color), env, type);
  const lightM = lightMaterial(env, 'showroom-' + type);
  const glowM = glowMaterial(lightM.userData.U);
  const shell = new THREE.Mesh(G.shell, paint);
  const glassM = glassMaterial(env);
  if (!boat) tuneLook(tuned && tuned.st, type, { paint, glass: glassM, lights: lightM });
  if (tuned) paint.userData.type = null;
  const glass = new THREE.Mesh(G.glass, glassM);
  const detail = new THREE.Mesh(G.detail, detailMaterial(env));
  const lights = new THREE.Mesh(G.lights, lightM);
  const glow = new THREE.Mesh(glowGeo, glowM);
  glow.renderOrder = 4;
  shell.castShadow = glass.castShadow = detail.castShadow = true;
  shell.receiveShadow = detail.receiveShadow = true;
  grp.add(shell, glass, detail, lights, glow);
  if (lod && !boat) detail.visible = lod < 2; // כמו index.js: ברמה הרחוקה — בלי רשת הפרטים
  let wheels = null;
  const wheelPos = G.wheels || [];
  if (wheelGeo && wheelPos.length) {
    wheels = new THREE.InstancedMesh(wheelGeo, detailMaterial(env), wheelPos.length);
    wheels.castShadow = true;
    wheels.frustumCulled = false;
    grp.add(wheels);
  }
  let flame = null;
  if (G.flame) {
    flame = new THREE.Mesh(G.flame, flameMaterial());
    flame.visible = false;
    flame.renderOrder = 5;
    flame.frustumCulled = false;
    grp.add(flame);
  }
  if (G.door) {
    const hz = G.door[0] - info.len / 2;
    const hx = G.S.section(G.door[0]).pts[9][0];
    paint.userData.U.uDoor.value.set(hz, hx, 0, 0);
    glassM.userData.U.uDoor.value.set(hz, hx, 0, 0);
  }
  // סירה: הראשית על קו המים — מרימים לגובה השוקע (draft) כדי שתעמוד על המגרש
  if (boat) grp.position.y = info.b.draft;

  const car = {
    type, info, grp, detail, glass, paint, lightM, glowM, glassM, wheels, flame, door: 0, steer: 0, spin: 0,
    tris() {
      let n = 0;
      grp.traverse((o) => {
        if (!o.isMesh || !o.visible || o === glow) return;
        const g = o.geometry;
        const c = (g.index ? g.index.count : g.attributes.position.count) / 3;
        n += o.isInstancedMesh ? c * o.count : c;
      });
      return Math.round(n);
    },
    setColor(c) { paint.color.set(c); },
    setDoor(a) {
      car.door = a;
      const ang = a * 1.15;
      paint.userData.U.uDoor.value.z = ang; paint.userData.U.uDoor.value.w = ang;
      glassM.userData.U.uDoor.value.z = ang; glassM.userData.U.uDoor.value.w = ang;
    },
    // אורות לפי מצב (כמו frame של vehicles)
    update(t, st) {
      const L = lightM.userData.U.uL.value;
      const on = st.lights;
      L[LG.head] = on ? 1.15 : 0.18;
      L[LG.tail] = st.brake ? 1.25 : on ? 0.4 : 0;
      L[LG.rev] = st.reverse ? 1 : 0;
      const blink = (t * 1.6) % 1 < 0.5 ? 1 : 0;
      L[LG.indL] = st.hazard || st.indL ? blink : 0;
      L[LG.indR] = st.hazard ? blink : 0;
      if (info.siren && st.siren) {
        const ph = (t * 2.2) % 1;
        L[LG.sirA] = ph < 0.5 ? (ph % 0.25 < 0.12 ? 2.2 : 0) : 0;
        L[LG.sirB] = ph >= 0.5 ? (ph % 0.25 < 0.12 ? 2.2 : 0) : 0;
      } else { L[LG.sirA] = 0; L[LG.sirB] = 0; }
      const taxi = info.ds && (info.ds.feat || []).includes('taxiSign');
      L[LG.aux] = boat ? (on ? 1.2 : 0) : taxi ? (on ? 1.4 : 0.5) : info.tow ? (st.siren ? ((t * 1.4) % 1 < 0.5 ? 1.6 : 0.1) : 0.25) : on ? 0.9 : 0.25;
      glowM.uniforms.uBeam.value = on ? 1 : 0;
      glowM.uniforms.uNight.value = st.night ? 1 : 0.45;
      paint.envMapIntensity = st.eI;
      sharedEnvIntensity(st.eI);
      paint.userData.U.uWear.value = st.wear || 0;
      if (flame) flame.visible = !!st.nitro;
      flameMaterial().uniforms.uT.value = t % 1000;
      if (wheels) {
        car.spin += st.spinRate || 0;
        for (let i = 0; i < wheelPos.length; i++) {
          const w = wheelPos[i];
          const steer = w.front ? -car.steer : 0;
          _m.makeRotationY(steer + (w.left ? Math.PI : 0));
          _r.makeRotationX(w.left ? car.spin : -car.spin);
          _m.multiply(_r);
          _m.setPosition(w.x, w.y, w.z);
          wheels.setMatrixAt(i, _m);
        }
        wheels.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      // הגאומטריה במטמון של mesh_car (משותפת) — לא משחררים; רק את ההבזקים שנבנו כאן
      glowGeo.dispose();
      paint.dispose(); lightM.dispose(); glowM.dispose(); glassM.dispose();
      if (wheels) wheels.dispose();
    },
  };
  return car;
}
