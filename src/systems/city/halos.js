// הילות האור בלילה — זוהר רך סביב ראשי הפנסים והעדשה הדולקת של הרמזורים. ב-low אין bloom, ובלעדיהן ראש פנס הוא
// 2–3 פיקסלים לבנים בשחור; כאן — גם שרשראות אורות בכבישים הרחוקים (מהגבעות, מהגשר).
// רשת אחת של משולשים אל המצלמה (InstancedBufferGeometry, משולש אחד להילה) — קריאת ציור אחת לכל העיר: כל מה שבטווח
// הראייה (הרשימה נבנית מחדש כל 60 מ'); מה שכבוי או מאחור — מתקפל לנקודה בשיידר הקודקודים. ביום visible=false. לא Points: ב-D3D11 נקודה שמרכזה מחוץ
// למסך נעלמת בבת אחת.
// הגודל — לפי העולם, עם רצפה (פנס רחוק נשאר נקודה יציבה, חלשה יותר) ותקרה בפיקסלים (מילוי). בדיקת עומק רגילה.
import * as THREE from 'three';
import { GRID_U, GRID_GLSL } from '../../shared/grid.js';

const VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 iPos;   // מרכז (עולם), רדיוס (מ'); 0 — כבוי
attribute vec3 iCol;
attribute vec2 iDir;   // הכיוון שממנו רואים את האור (רמזור); 0 — לכל הכיוונים
uniform vec4 uView;    // חצי גובה המסך (פיקסלים), camera.far, צפיפות הערפל, אובך (0..1)
uniform float uGain;
${GRID_GLSL}varying vec2 vQ; varying vec3 vC; varying float vHaze;
void main() {
	vQ = position.xy; vC = vec3( 0.0 ); vHaze = uView.w;
	gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );
	if ( iPos.w > 0.0 ) {
		vec3 toCam = cameraPosition - iPos.xyz;
		float d = length( toCam );
		vec4 mv = viewMatrix * vec4( iPos.xyz, 1.0 );
		float R = iPos.w * ( 1.0 + 0.8 * uView.w );
		float a = smoothstep( 2.0, 9.0, d ) * ( 1.0 - smoothstep( uView.y * 0.6, uView.y * 0.96, d ) );
		if ( dot( iDir, iDir ) > 0.0 ) a *= smoothstep( 0.05, 0.6, dot( normalize( toCam.xz ), iDir ) ); // רמזורים: סוללה, גם בהפסקת חשמל
		else a *= gridPw( iPos.xz );
		// האובך בולע חלק מהאור, אבל מקור אור נראה דרכו הרבה יותר רחוק מקיר
		float fd = d * uView.z;
		a *= exp( - fd * fd * 0.35 );
		if ( a > 0.004 && mv.z < -0.5 ) {
			float pxM = projectionMatrix[1][1] * uView.x / -mv.z;   // פיקסלים למטר
			float px = R * pxM, mn = uView.x * 0.0115, mx = uView.x * 0.34;
			a *= mix( 1.0, clamp( px / mn, 0.0, 1.0 ), 0.45 );
			px = clamp( px, mn, mx );
			vC = iCol * ( a * uGain );
			// הזזה קלה אל המצלמה: ראש הפנס עצמו לא חותך את ההילה
			mv.xyz *= 1.0 - min( 0.7, d * 0.25 ) / d;
			pxM = projectionMatrix[1][1] * uView.x / -mv.z;
			mv.xy += position.xy * ( px / pxM );
			gl_Position = projectionMatrix * mv;
		}
	}
	#include <logdepthbuf_vertex>
}
`;
const FRAG = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec2 vQ; varying vec3 vC; varying float vHaze;
void main() {
	#include <logdepthbuf_fragment>
	float r2 = dot( vQ, vQ );
	float w = max( 1.0 - r2, 0.0 );
	// ליבה קטנה, הילה רכה, ובאובך — שוליים רחבים יותר; מגיע לאפס בקצה בלי טבעת. dither — נגד פסים
	float k = 0.62 * exp( - r2 * 38.0 ) + 0.34 * exp( - r2 * 7.0 ) * w * w + ( 0.12 + 0.10 * vHaze ) * w * w;
	// לקנבס (low) הערבוב בערכי sRGB — הפרופיל כמו שהוא; למאגר ליניארי (medium/high) — בחזקה, אותו מראה
	bool enc = linearToOutputTexel( vec4( 0.5 ) ).r > 0.6;
	vec3 c = vC * k;
	if ( ! enc ) c = vC * sqrt( vC ) * ( k * k * 1.1 );
	c += ( fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5 ) * 0.008 * step( 0.004, k );
	gl_FragColor = vec4( max( c, vec3( 0.0 ) ), 1.0 );
}
`;

// הצבעים — כמו שרואים אותם (sRGB; הערבוב לתוך הקנבס)
const TINT = { 1: [1.0, 0.66, 0.30], 2: [1.0, 0.82, 0.58], 3: [0.82, 0.90, 1.0] };
const SIG = { red: [1.0, 0.16, 0.10], yellow: [1.0, 0.66, 0.10], green: [0.12, 0.95, 0.52] };
const LENS_DY = { red: 0.36, yellow: 0, green: -0.36 };

// lamps: רשומות שדה הפנסים (lamps.js); signals: [{x, y, z, dx, dz}] — מרכז הראש העליון והכיוון שאליו הוא פונה
export function buildHalos(lamps, signals) {
  const nL = lamps.length, n = nL + signals.length;
  const pos = new Float32Array(n * 4), colr = new Float32Array(n * 3), dir = new Float32Array(n * 2), rad = new Float32Array(nL);
  lamps.forEach((e, i) => {
    rad[i] = e.noHalo ? 0 : e.sel === 3 ? Math.min(5.5, 2 + e.h * 0.11) : e.h > 7 ? 3.4 : e.r < 11 ? 1.15 : 1.9;
    pos.set([e.x, e.y - 0.05, e.z, rad[i]], i * 4);
    colr.set(TINT[e.sel] || TINT[2], i * 3);
  });
  signals.forEach((s, k) => {
    pos.set([s.x, s.y, s.z, 0], (nL + k) * 4);
    dir.set([s.dx, s.dz], (nL + k) * 2);
  });
  const live = (i) => i >= nL || rad[i] > 0;
  // המקור (הכול) והעותק ל-GPU (מה שבטווח); slot — המקום בעותק, ‎-1 — מחוץ לטווח
  const gPos = new Float32Array(n * 4), gCol = new Float32Array(n * 3), gDir = new Float32Array(n * 2), slot = new Int32Array(n).fill(-1);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1.7321, -1, 0, 1.7321, -1, 0, 0, 2, 0]), 3));
  const aPos = new THREE.InstancedBufferAttribute(gPos, 4), aCol = new THREE.InstancedBufferAttribute(gCol, 3), aDir = new THREE.InstancedBufferAttribute(gDir, 2);
  g.setAttribute('iPos', aPos);
  g.setAttribute('iCol', aCol);
  g.setAttribute('iDir', aDir);
  g.instanceCount = 0;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
  const uniforms = { uView: { value: new THREE.Vector4(270, 1000, 0, 0) }, uGain: { value: 0 }, uGrid: GRID_U.uGrid, uGridOn: GRID_U.uGridOn };
  const mat = new THREE.ShaderMaterial({
    // ערבוב "screen" (ולא חיבור): שורת פנסים ארוכה בערפל לא נערמת לכתם לבן (הקנבס, low)
    name: 'city-halos', uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'city-halos';
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.userData.shadow = false;
  mesh.renderOrder = 40; // אחרי הזכוכיות והמים, לפני הגשם
  mesh.visible = false;
  const size = new THREE.Vector2();
  mesh.onBeforeRender = (r, scene, cam, geo, m) => {
    const V = uniforms.uView.value, d = (scene.fog && scene.fog.density) || 0;
    const rt = r.getRenderTarget();
    V.set((rt ? rt.height : r.getDrawingBufferSize(size).y) / 2, cam.far, d, Math.min(1, Math.max(0, (d - 0.0004) / 0.0016)));
    // במאגר HDR (medium/high) ראש הפנס בהיר מ-1 — screen היה הופך אותו לתכלת; שם חיבור רגיל
    m.blendDst = rt ? THREE.OneFactor : THREE.OneMinusSrcColorFactor;
    m.uniformsNeedUpdate = true;
  };
  // לעדכן ל-GPU רק את מה שהשתנה (three מנקה את הטווחים אחרי ההעלאה)
  const mark = (a, i, c) => { a.addUpdateRange(i * a.itemSize, c * a.itemSize); a.needsUpdate = true; };
  function put(i, k) {
    for (let c = 0; c < 4; c++) gPos[k * 4 + c] = pos[i * 4 + c];
    for (let c = 0; c < 3; c++) gCol[k * 3 + c] = colr[i * 3 + c];
    gDir[k * 2] = dir[i * 2]; gDir[k * 2 + 1] = dir[i * 2 + 1];
  }
  function changed(i) {
    if (slot[i] < 0) return;
    put(i, slot[i]);
    mark(aPos, slot[i], 1); mark(aCol, slot[i], 1);
  }
  let cx = 1e9, cz = 1e9, cR = 0;
  function refresh(x, z) {
    const R = uniforms.uView.value.y + 60; // camera.far מהציור האחרון (ב-low גדל עם הגובה)
    if (Math.abs(x - cx) + Math.abs(z - cz) < 60 && Math.abs(R - cR) < 120) return;
    cx = x; cz = z; cR = R;
    let k = 0;
    for (let i = 0; i < n; i++) {
      const dx = pos[i * 4] - x, dz = pos[i * 4 + 2] - z;
      if (live(i) && dx * dx + dz * dz < R * R) { put(i, k); slot[i] = k++; } else slot[i] = -1;
    }
    g.instanceCount = k;
    for (const a of [aPos, aCol, aDir]) { a.clearUpdateRanges(); mark(a, 0, Math.max(1, k)); }
  }
  return {
    mesh,
    setLamp(i, on) { pos[i * 4 + 3] = on ? rad[i] : 0; changed(i); },
    setSignal(k, st) {
      const c = SIG[st], i = nL + k;
      pos[i * 4 + 3] = c ? 1.2 : 0;
      if (c) { pos[i * 4 + 1] = signals[k].y + LENS_DY[st]; colr.set(c, i * 3); }
      changed(i);
    },
    frame(night, cam) {
      mesh.visible = night > 0.03;
      if (!mesh.visible) return;
      uniforms.uGain.value = Math.min(1, night * 1.15);
      if (cam) refresh(cam.x, cam.z);
    },
  };
}
