// ציור ואווירה — צל מגע (מכונה 50): כתם כהה רך מתחת לרכבים ולאנשים הקרובים, כדי שלא "ירחפו" מעל הכביש — גם כשהשמש
// גבוהה, בצל של בניין, בעננים ובלילה. זה צל של אור הסביבה (השמיים שהרכב מסתיר), לא של השמש — מפת הצל נשארת כמו שהיא.
// InstancedMesh אחד (עד MAX ריבועים) — קריאת ציור אחת, תוכנית אחת, בלי טקסטורה. הצורה בשיידר: לרכב — מלבן מעוגל
// לפי מידות הדגם עם שוליים שדועכים החוצה, לאדם — עיגול.
// · רכב: המישור נבנה מנקודות המגע של הגלגלים (המטריצות של vehicles, שכבר כוללות את האינטרפולציה של הפריים) ולא מגובה
//   פני השטח — נכון על גשרים, מנהרות ועליות. באוויר / הפוך / במים — דועך.
// · אנשים: הולכי הרגל (ישר ממטריצות המופעים של peds — רק מי שבתמונה), יוסף ודמויות ה-npc כשהם לא בתוך רכב.
// · z-fighting: הריבוע מוקטן מעט לכיוון המצלמה (PULL — אותו מקום על המסך, עומק קרוב יותר). עובד זהה בעומק הפוך 24 ביט
//   (low), צף ולוגריתמי, בלי תלות ביחידות של polygonOffset.
// בלי הקצאות בפריים: רשימת הרכבים (listInto) ומידות הדגמים מתרעננות כל REFRESH פריימים לתוך רשומות קבועות.
import * as THREE from 'three';
import { PED_CROWDS } from '../../shared/ped_crowds.js';

const MAX = 64, MAX_CARS = 40;
const NEAR = 48, FAR = 72; // דעיכה עם המרחק מהמצלמה (מ')
const SKIRT = 0.55;        // כמה הצל יוצא מגבולות הרכב (מ')
const REFRESH = 10;
const PULL = 0.014;
// הכביש המצויר גבוה ב-ROAD_LIFT (0.1 מ') מהגובה של הפיזיקה (city/roads.js; נמדד 0.10–0.12 בשש נקודות) — הצל על המצויר.
// האנשים (יוסף, npc, peds) כבר עומדים על הגובה המצויר (LIFT_PED; player/surface.js). userData.contact = {k, y} — עוצמה וגובה הקרקע
const LIFT = 0.13, LIFT_PED = 0.03;
const PERSON = 0.6;        // רדיוס הכתם של אדם (מ')

const VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 iFx; // חצי רוחב, חצי אורך (מ', כולל השוליים), עוצמה, סוג (0 רכב, 1 אדם)
varying vec2 vP;
varying vec4 vFx;
varying float vDist;
void main() {
	vP = position.xz * iFx.xy;
	vFx = iFx;
	vec4 mv = modelViewMatrix * instanceMatrix * vec4( position, 1.0 );
	vDist = length( mv.xyz );
	mv.xyz *= ${(1 - PULL).toFixed(4)};
	gl_Position = projectionMatrix * mv;
	#include <logdepthbuf_vertex>
}`;
const FRAG = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uK;
uniform float uFog;
varying vec2 vP;
varying vec4 vFx;
varying float vDist;
void main() {
	#include <logdepthbuf_fragment>
	float a;
	if ( vFx.w < 0.5 ) {
		// מרחק מהמלבן המעוגל של הגוף: כהה מלא מתחתיו, ודעיכה רכה עד סוף השוליים
		vec2 h = vFx.xy - ${SKIRT.toFixed(2)};
		float r = min( 0.45, h.x );
		vec2 q = abs( vP ) - h + r;
		float d = length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - r;
		float t = clamp( ( ${SKIRT.toFixed(2)} - d ) / ${(SKIRT + 0.3).toFixed(2)}, 0.0, 1.0 );
		a = t * t * ( 3.0 - 2.0 * t );
	} else {
		float t = clamp( 1.0 - dot( vP / vFx.xy, vP / vFx.xy ), 0.0, 1.0 );
		a = t * sqrt( t );
	}
	a *= vFx.z * uK * exp( - uFog * uFog * vDist * vDist );
	// העוצמה היא של האור (ליניארי). ציור ישיר לקנבס (low) מערבב בערכי sRGB — אותה הכהיה שם
	if ( linearToOutputTexel( vec4( 0.5 ) ).r > 0.6 ) a = 1.0 - pow( 1.0 - a, 0.4545 );
	gl_FragColor = vec4( 0.0, 0.0, 0.0, a );
}`;

export function createContact({ ctx, scene }) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3));
  geo.setIndex([0, 2, 1, 0, 3, 2]);
  const fx = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  fx.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iFx', fx);
  const uniforms = { uK: { value: 0.8 }, uFog: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ name: 'tc-contact', uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX);
  mesh.name = 'tc-contact';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = -5; // לפני כל השקופים (זכוכית, עשן, אלומות)
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.userData.shadow = false; mesh.userData.tcShadowSet = true;
  scene.add(mesh);

  const M = mesh.instanceMatrix.array, F = fx.array;
  const vlist = [], cars = [], sizes = new Map();
  let nCars = 0, n = 0, age = 1e9;
  let pedNear = null, pedFar = null, yosef = null, npcRoot = null, looked = -1e9, frame = 0;
  const lastCam = new THREE.Vector3(1e9, 0, 0);
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), O = new THREE.Vector3(), T = new THREE.Vector3();
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };

  function sizeOf(V, type) {
    let s = sizes.get(type);
    if (!s) {
      const sp = V.spec ? V.spec(type) : null;
      s = sp && sp.kind !== 'boat' && sp.w && sp.len ? { hw: sp.w / 2, hl: sp.len / 2, bike: sp.form === 'bike' } : { hw: 0, hl: 0, bike: false };
      if (s.bike) s.hw = 0.22;
      sizes.set(type, s);
    }
    return s;
  }

  // מי קרוב: פעם ב-REFRESH פריימים (או בקפיצת מצלמה)
  function refresh(cp) {
    const V = api('vehicles');
    nCars = 0;
    if (!V || !V.listInto || !V.object3d) return;
    V.listInto(vlist);
    const lim = (FAR + 15) * (FAR + 15);
    // בלי מיון: אם יש יותר מ-MAX_CARS בטווח — הטווח מצטמצם
    for (let r2 = lim; ; r2 *= 0.6) {
      nCars = 0;
      let over = false;
      for (let i = 0; i < vlist.length; i++) {
        const v = vlist[i], dx = v.x - cp.x, dy = v.y - cp.y, dz = v.z - cp.z;
        if (dx * dx + dy * dy + dz * dz > r2) continue;
        const s = sizeOf(V, v.type);
        if (!s.hw) continue;
        if (nCars >= MAX_CARS) { over = true; break; }
        const o = V.object3d(v.id);
        if (!o) continue;
        const c = cars[nCars] || (cars[nCars] = { id: null, o: null, s: null, wheels: null, k: 1 });
        if (c.id !== v.id || c.o !== o) {
          c.id = v.id; c.o = o; c.wheels = null; c.k = 1;
          for (const ch of o.children) if (ch.isInstancedMesh && ch.boundingSphere && ch.instanceMatrix.count === 4) { c.wheels = ch; break; }
        }
        c.s = s;
        nCars++;
      }
      if (!over || r2 < 100) break;
    }
    if (frame - looked > 60 && (!pedNear || !yosef || !npcRoot)) {
      looked = frame;
      pedNear = pedNear || scene.getObjectByName('peds-near') || null;
      pedFar = pedFar || scene.getObjectByName('peds-far') || null;
      yosef = yosef || scene.getObjectByName('yosef-root') || null;
      npcRoot = npcRoot || scene.getObjectByName('npc') || null;
    }
  }

  // מופע: המרכז O, הצירים X (ימינה) ו-Z (אחורה) — יחידה; hx/hz במטרים
  function put(hx, hz, k, kind, lift) {
    const i = n * 16, j = n * 4;
    Y.crossVectors(Z, X).normalize();
    M[i] = X.x * hx; M[i + 1] = X.y * hx; M[i + 2] = X.z * hx; M[i + 3] = 0;
    M[i + 4] = Y.x; M[i + 5] = Y.y; M[i + 6] = Y.z; M[i + 7] = 0;
    M[i + 8] = Z.x * hz; M[i + 9] = Z.y * hz; M[i + 10] = Z.z * hz; M[i + 11] = 0;
    M[i + 12] = O.x + Y.x * lift; M[i + 13] = O.y + Y.y * lift; M[i + 14] = O.z + Y.z * lift; M[i + 15] = 1;
    F[j] = hx; F[j + 1] = hz; F[j + 2] = k; F[j + 3] = kind;
    n++;
  }
  const fade = (d) => { const t = (FAR - d) / (FAR - NEAR); return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); };

  // שלושת הצירים של הרכב מהסיבוב שלו
  function axes(q) {
    const x = q.x, y = q.y, z = q.z, w = q.w;
    X.set(1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y));
    Y.set(2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x));
    Z.set(2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y));
  }

  function putCar(V, c, cp, dt) {
    const o = c.o;
    if (!o.parent || !o.visible) return;
    const d2 = o.position.distanceToSquared(cp);
    if (d2 >= FAR * FAR) return;
    const k0 = fade(Math.sqrt(d2));
    axes(o.quaternion);
    const off = (V.floating && V.floating(c.id)) || (!c.s.bike && Y.y < 0.6);
    c.k += ((off ? 0 : 1) - c.k) * Math.min(1, dt * 14);
    if (c.k < 0.02) return;
    O.copy(o.position); const up = o.userData.lift || 0; O.y -= up; if (o.userData.tilt) Z.multiplyScalar(Math.cos(o.userData.tilt)).addScaledVector(Y, Math.sin(o.userData.tilt)); // סוס בדהירה ובקפיצה (r8-herd): הצל נשאר שטוח על הקרקע
    // נקודות המגע במערכת הרכב: גובה הגלגל פחות הרדיוס. המרכב נוטה על הקפיצים — הצל נשאר על הכביש
    const w = c.wheels;
    if (w && w.instanceMatrix.array[15] === 1) {
      const a = w.instanceMatrix.array, r = w.boundingSphere.center.y, cnt = Math.min(4, w.count);
      let yF = 0, yB = 0, zF = 0, zB = 0, nF = 0, nB = 0, yL = 0, yR = 0, xL = 0, xR = 0, nL = 0, nR = 0;
      for (let i = 0; i < cnt; i++) {
        const x = a[i * 16 + 12], y = a[i * 16 + 13] - r, z = a[i * 16 + 14];
        if (z < 0) { yF += y; zF += z; nF++; } else { yB += y; zB += z; nB++; }
        if (x < -0.05) { yL += y; xL += x; nL++; } else if (x > 0.05) { yR += y; xR += x; nR++; }
      }
      if (nF && nB) {
        yF /= nF; zF /= nF; yB /= nB; zB /= nB;
        const sz = (yB - yF) / (zB - zF);
        O.addScaledVector(Y, yF - zF * sz);
        T.copy(Y);
        Z.addScaledVector(T, sz).normalize();
        if (nL && nR) X.addScaledVector(T, (yR / nR - yL / nL) / (xR / nR - xL / nL)).normalize();
      }
    }
    if (c.s.bike) { X.set(Z.z, 0, -Z.x).normalize(); } // הנטייה בפנייה — של הרוכב, לא של הצל
    put(c.s.hw + SKIRT, c.s.hl + SKIRT, (k0 * c.k) / (1 + up), 0, LIFT);
  }

  // האם הנקודה בתוך רכב (יוסף נוהג, נוסעים)
  function inCar(x, y, z) {
    for (let i = 0; i < nCars; i++) {
      const o = cars[i].o, s = cars[i].s;
      T.set(x - o.position.x, y - o.position.y, z - o.position.z);
      if (T.lengthSq() > 100) continue;
      axes(o.quaternion);
      if (Math.abs(T.dot(X)) < s.hw && Math.abs(T.dot(Z)) < s.hl) return true;
    }
    return false;
  }
  function putPerson(x, y, z, sc, cp, lift, kk = 1) {
    if (n >= MAX) return;
    const dx = x - cp.x, dy = y - cp.y, dz = z - cp.z, d2 = dx * dx + dy * dy + dz * dz;
    if (d2 >= FAR * FAR) return;
    const k = fade(Math.sqrt(d2));
    O.set(x, y, z); X.set(1, 0, 0); Z.set(0, 0, 1);
    put(PERSON * sc, PERSON * sc, k * kk, 1, lift);
  }
  function putRoot(g, cp) {
    const c = g.userData.contact, p = g.position;
    if (c ? c.k > 0.02 : !inCar(p.x, p.y, p.z)) putPerson(p.x, c ? c.y : p.y, p.z, 1, cp, c ? LIFT_PED : LIFT, c ? c.k : 1);
  }
  function putPeds(m, cp) {
    if (!m || !m.visible) return;
    const q = m.userData.contacts; // רשימה מוכנה (בעלי חיים, r7-animals): [x, y, z, רדיוס]
    if (q) { for (let i = 0; i < q.n && n < MAX; i++) putPerson(q.a[i * 4], q.a[i * 4 + 1], q.a[i * 4 + 2], q.a[i * 4 + 3] / PERSON, cp, LIFT_PED, 0.85); return; }
    if (!m.count) return;
    const a = m.instanceMatrix.array;
    for (let i = 0; i < m.count && n < MAX; i++) {
      const j = i * 16, dx = a[j + 12] - cp.x, dz = a[j + 14] - cp.z;
      if (dx * dx + dz * dz < FAR * FAR) putPerson(a[j + 12], a[j + 13], a[j + 14], Math.sqrt(a[j] * a[j] + a[j + 1] * a[j + 1] + a[j + 2] * a[j + 2]), cp, LIFT_PED);
    }
  }

  return {
    mesh,
    // k — עוצמת הכתם (0..1, ליניארי), fog — צפיפות הערפל
    update(camera, dt, k, fog) {
      frame++;
      const cp = camera.position;
      if (++age >= REFRESH || cp.distanceToSquared(lastCam) > 400) { age = 0; lastCam.copy(cp); refresh(cp); }
      n = 0;
      const V = api('vehicles');
      if (V) for (let i = 0; i < nCars; i++) putCar(V, cars[i], cp, dt);
      if (yosef && yosef.visible && yosef.parent && yosef.parent.visible) putRoot(yosef, cp);
      if (npcRoot && npcRoot.visible) for (const g of npcRoot.children) {
        if (g.visible && g.isGroup && n < MAX && g.position.distanceToSquared(cp) < FAR * FAR) putRoot(g, cp);
      }
      putPeds(pedNear, cp); putPeds(pedFar, cp);
      for (const m of PED_CROWDS) if (m.parent && m.parent.visible) putPeds(m, cp);
      uniforms.uK.value = k; uniforms.uFog.value = fog;
      mesh.count = n;
      if (n) {
        const im = mesh.instanceMatrix;
        im.clearUpdateRanges(); im.addUpdateRange(0, n * 16); im.needsUpdate = true;
        fx.clearUpdateRanges(); fx.addUpdateRange(0, n * 4); fx.needsUpdate = true;
      }
    },
    stats: () => ({ n, cars: nCars }),
    dispose() { scene.remove(mesh); mesh.dispose(); geo.dispose(); mat.dispose(); },
  };
}
