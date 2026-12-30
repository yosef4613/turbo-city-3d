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
  // לילה (0..1): אורות (חלונות, פנסים, שלטים) "חודרים" את הערפל — קו רקיע מואר מרחוק ולא צללית כהה
  night: { value: 0 },
  // r8-seasons: ערפל בוקר נמוך מעל הנחל ולאורך הים. x — צפיפות למטר (0 — כבוי), y — הגובה שבו הוא נחלש פי e (מ')
  mist: { value: { x: 0, y: 9 } },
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
	uniform float atmoNight;
	uniform vec2 atmoMist;
	#ifdef FOG_EXP2
		uniform float fogDensity;
		// כמה קרוב לנחל או לים: הנחל — קו שמותאם ל-RIVER_LINE (shared/terrain.js; סטייה עד 50 מ'), הים — ממערב ל-x≈1,000
		float tcMistAt( vec2 p ) {
			float rz = 2474.8 - 0.16807 * p.x + 13.65 * sin( 0.0056 * p.x ) + 59.41 * cos( 0.0056 * p.x );
			return max( ( 1.0 - smoothstep( 70.0, 260.0, abs( p.y - rz ) ) ) * smoothstep( 600.0, 900.0, p.x ), 1.0 - smoothstep( 900.0, 1130.0, p.x ) );
		}
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif
`;
const FRAGMENT = /* glsl */`
#ifdef USE_FOG
	// ציור לקנבס: three נותן את fogColor כבר בצבע הפלט (sRGB — getUnlitUniformColorSpace), כי הערפל בא אחרי הטון והקידוד.
	// מחזירים לליניארי (כמו atmoSunColor), מחשבים, ובסוף — טון וקידוד (למטה). לתוך מאגר ה-postfx: ליניארי, בלי שינוי.
	// (linearToOutputTexel(0.5) — קבוע שהמהדר מקפל: 0.735 ב-sRGB, ‏0.5 בליניארי)
	bool tcEnc = linearToOutputTexel( vec4( 0.5 ) ).r > 0.6;
	vec3 tcFogLin = tcEnc ? sRGBTransferEOTF( vec4( fogColor, 1.0 ) ).rgb : fogColor;
	vec3 tcFogCol = tcFogLin;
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
			tcFogCol = mix( tcFogLin, atmoSunColor, clamp( tcSun * atmoParams.w, 0.0, 1.0 ) );
			// טווח הראייה (low): מרחק רדיאלי ≥ עומק, כך שמה שנחתך ב-camera.far כבר בצבע האופק במלואו
			if ( atmoView.y > 0.0 ) tcView = smoothstep( atmoView.x, atmoView.y, tcDist );
		}
		float tcFogA = 1.0 - exp( - fogDensity * fogDensity * tcFogD * tcFogD * tcHeightK );
		if ( atmoNight > 0.01 ) {
			// פיקסל בהיר מהערפל עצמו = מקור אור: הערפל בולע ממנו פחות (גם בטווח הראייה — עד סמוך לסוף). הסף יחסי לבהירות
			// הערפל: בגשם (ערפל כהה) גם חזית רחוקה שהחלונות הדולקים בה התמצעו לאור עמום בולטת. חם (אדום > כחול) — מוקדם יותר
			vec3 tcC = tcEnc ? gl_FragColor.rgb : sqrt( max( gl_FragColor.rgb, vec3( 0.0 ) ) );
			vec3 tcF = tcEnc ? fogColor : sqrt( max( fogColor, vec3( 0.0 ) ) );
			float tcL = max( tcC.r, max( tcC.g, tcC.b ) ) + clamp( tcC.r - tcC.b, 0.0, 0.3 ) - max( tcF.r, max( tcF.g, tcF.b ) );
			float tcP = atmoNight * smoothstep( 0.06, 0.32, tcL );
			tcFogA *= 1.0 - 0.85 * tcP;
			tcView = mix( tcView, tcView * tcView * tcView, tcP );
		}
		if ( atmoMist.x > 0.00005 ) {
			// כמות הערפל לאורך הקרן בשכבה שנחלשת עם הגובה (אינטגרל סגור), כפול הקרבה למים בסוף הקרן ובאמצעה
			float h0 = max( cameraPosition.y, 0.0 ) / atmoMist.y, h1 = max( cameraPosition.y + vFogWorldDir.y, 0.0 ) / atmoMist.y, dh = h1 - h0;
			float od = abs( dh ) < 0.02 ? exp( - h0 ) : ( exp( - h0 ) - exp( - h1 ) ) / dh;
			vec2 pe = cameraPosition.xz + vFogWorldDir.xz;
			od *= 0.6 * tcMistAt( pe ) + 0.4 * tcMistAt( pe - 0.5 * vFogWorldDir.xz );
			tcFogA = 1.0 - ( 1.0 - tcFogA ) * exp( - atmoMist.x * tcFogD * od );
		}
		float fogFactor = max( tcFogA, tcView );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	// ציור ישיר לקנבס (low — r6-gpu): three מחיל את הערפל אחרי הטון וה-sRGB — הפיקסל כבר "למסך"; צבע הערפל עובר כאן את
	// אותו טון ואותו קידוד (בלי זה: ערפל בלי טון, ותפר מול האובך של השמיים). לתוך מאגר ה-postfx — זהות: בלי שינוי
	#ifdef TONE_MAPPING
		tcFogCol = toneMapping( tcFogCol );
	#endif
	if ( tcEnc ) {
		// הערבוב עצמו — בליניארי (אחרי הטון), כמו ב-postfx: ערבוב בערכי sRGB נותן ערפל חלקי כהה מדי במרחק בינוני
		if ( fogFactor > 0.002 ) {
			vec3 tcA = sRGBTransferEOTF( vec4( gl_FragColor.rgb, 1.0 ) ).rgb;
			gl_FragColor.rgb = sRGBTransferOETF( vec4( mix( tcA, tcFogCol, fogFactor ), 1.0 ) ).rgb;
		}
	} else {
		gl_FragColor.rgb = mix( gl_FragColor.rgb, tcFogCol, fogFactor );
	}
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
    u.atmoNight = ATMO.night;
    u.atmoMist = ATMO.mist;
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
  return { atmoSunDir: ATMO.sunDir, atmoSunColor: ATMO.sunColor, atmoParams: ATMO.params, atmoView: ATMO.view, atmoNight: ATMO.night, atmoMist: ATMO.mist };
}
