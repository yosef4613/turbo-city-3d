// ציור ואווירה — ערפל עומק (aerial perspective) לכל החומרים בסצנה.
// מחליף את קטעי הערפל של three (fog_*) בגרסה שיודעת:
//   1. ערפל לפי מרחק (FogExp2 — הצפיפות מ-scene.fog), מוחלש בגובה (אובך שיושב על פני הים והעמקים);
//   2. צבע לפי כיוון המבט — לכיוון השמש הערפל מקבל את צבע הפיזור (זוהר חם בשעת הזהב), ובשאר — צבע האופק.
// המדים (uniforms) הנוספים משותפים לכל החומרים: אובייקטים פשוטים ({x,y,z} / {r,g,b}) — three לא משכפל אותם
// (cloneUniforms משכפל רק אובייקטים של three), כך שעדכון אחד כאן מגיע לכל התוכניות.
// חומר שאין לו את המדים (ShaderMaterial של מערכת אחרת שנבנה לפני האתחול) — atmoParams.x = 0 → ערפל רגיל של three.
//   3. טווח ראייה (סבב 4, רק ב-low — index.js): לפני atmoView.y (= camera.far) הכול מתמזג בצבע האופק (אותו צבע כמו
//      אובך האופק בשמיים — sky.js), כך ש-frustum culling של three מוריד אריחים רחוקים שלמים בלי קו חיתוך.
//      atmoView.y = 0 — כבוי (medium/high, ‏?view=0, וחומר שאין לו את המדים: ערך ברירת המחדל של מדים שלא נקבעו — 0).
// dispose מחזיר את הקטעים המקוריים.
import * as THREE from 'three';

export const ATMO = {
  sunDir: { value: { x: 0, y: 1, z: 0 } },
  sunColor: { value: { r: 1, g: 0.9, b: 0.8 } },
  // x: פעיל (1) · y: 1/גובה ההחלשה (מ') · z: חזקת הזוהר לכיוון השמש · w: עוצמת הזוהר
  params: { value: { x: 1, y: 1 / 650, z: 6, w: 0.6 } },
  // טווח הראייה: x — תחילת ההתמזגות, y — הסוף (מרחק רדיאלי, מ'); y = 0 — כבוי
  view: { value: { x: 0, y: 0 } },
};

const PARS_VERTEX = /* glsl */`
#ifdef USE_FOG
	varying float vFogDepth;
	varying vec3 vFogWorldDir;
#endif
`;
const VERTEX = /* glsl */`
#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
	vFogWorldDir = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;
#endif
`;
const PARS_FRAGMENT = /* glsl */`
#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	varying vec3 vFogWorldDir;
	uniform vec3 atmoSunDir;
	uniform vec3 atmoSunColor;
	uniform vec4 atmoParams;
	uniform vec2 atmoView;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif
`;
const FRAGMENT = /* glsl */`
#ifdef USE_FOG
	vec3 tcFogCol = fogColor;
	#ifdef FOG_EXP2
		float tcFogD = vFogDepth;
		float tcHeightK = 1.0;
		float tcView = 0.0;
		if ( atmoParams.x > 0.5 ) {
			float tcDist = length( vFogWorldDir );
			vec3 tcDir = vFogWorldDir / max( tcDist, 1e-4 );
			tcFogD = tcDist;
			float tcH = cameraPosition.y + 0.5 * vFogWorldDir.y;
			tcHeightK = clamp( exp( - max( tcH - 15.0, 0.0 ) * atmoParams.y ), 0.2, 1.0 );
			float tcSun = pow( max( dot( tcDir, atmoSunDir ), 0.0 ), atmoParams.z );
			tcFogCol = mix( fogColor, atmoSunColor, clamp( tcSun * atmoParams.w, 0.0, 1.0 ) );
			// טווח הראייה (low): מרחק רדיאלי ≥ עומק, כך שמה שנחתך ב-camera.far כבר בצבע האופק במלואו
			if ( atmoView.y > 0.0 ) tcView = smoothstep( atmoView.x, atmoView.y, tcDist );
		}
		float fogFactor = max( 1.0 - exp( - fogDensity * fogDensity * tcFogD * tcFogD * tcHeightK ), tcView );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, tcFogCol, fogFactor );
#endif
	// הגנה (סבב 3): NaN/Inf מפיקסל אחד (חלוקה באפס בשיידר כלשהו) נמרח ב-bloom על חצי מסך — "מסך שחור".
	// ב-D3D11 (ANGLE ב-Windows) max/min מחזירים את הערך שאינו NaN; הגבול העליון — מתחת למקסימום של HalfFloat.
	gl_FragColor.rgb = min( max( gl_FragColor.rgb, vec3( 0.0 ) ), vec3( 6.0e4 ) );
`;

// אותה פונקציה בשיידרים שלנו (שמיים, מים): צבע הערפל לכיוון dir
export const ATMO_GLSL = /* glsl */`
vec3 tcAtmoColor( vec3 dir, vec3 baseFog ) {
	float s = pow( max( dot( dir, atmoSunDir ), 0.0 ), atmoParams.z );
	return mix( baseFog, atmoSunColor, clamp( s * atmoParams.w, 0.0, 1.0 ) );
}
`;

let saved = null;

export function installAtmosphere() {
  if (saved) return;
  const C = THREE.ShaderChunk;
  saved = { pv: C.fog_pars_vertex, v: C.fog_vertex, pf: C.fog_pars_fragment, f: C.fog_fragment };
  C.fog_pars_vertex = PARS_VERTEX;
  C.fog_vertex = VERTEX;
  C.fog_pars_fragment = PARS_FRAGMENT;
  C.fog_fragment = FRAGMENT;
  // המדים: לכל חומר מובנה עם ערפל, וגם ל-UniformsLib.fog (חומרים שימוזגו ממנו מעכשיו)
  const add = (u) => {
    if (!u || !u.fogColor) return;
    u.atmoSunDir = ATMO.sunDir;
    u.atmoSunColor = ATMO.sunColor;
    u.atmoParams = ATMO.params;
    u.atmoView = ATMO.view;
  };
  add(THREE.UniformsLib.fog);
  for (const k of Object.keys(THREE.ShaderLib)) add(THREE.ShaderLib[k].uniforms);
}

export function uninstallAtmosphere() {
  if (!saved) return;
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = saved.pv;
  C.fog_vertex = saved.v;
  C.fog_pars_fragment = saved.pf;
  C.fog_fragment = saved.f;
  saved = null;
  // המדים הנוספים נשארים ב-ShaderLib — בלי הקטעים שלנו אין להם שימוש
}

// המדים לחומר משלנו (ShaderMaterial עם fog:true)
export function atmoUniforms() {
  return { atmoSunDir: ATMO.sunDir, atmoSunColor: ATMO.sunColor, atmoParams: ATMO.params, atmoView: ATMO.view };
}
