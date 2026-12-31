// כלי רכב — החומרים (סבב 7, "כמו אמיתיים"). הכול בשיידר, בלי קובצי תמונה:
// · צבע: Physical עם לכה (clearcoat). ההחזרה בלכה — "סביבה עירונית" משלנו (tcCity): השמיים ממפת הסביבה, קו אופק חד
//   (מוחלק לפי גודל הפיקסל), קו רקיע של בניינים (מוארים לפי השמש, חלונות, ובלילה — חלונות דולקים ופנסי רחוב), קרקע.
//   נצנוץ מתכתי (פתיתים) כנקודות אור של השמש מקרוב בלבד, "פנים/צד" (flop) לצבעים מתכתיים, פנינה ללבן,
//   מרווחי פאנלים אנליטיים מ-LOOK (קו כהה + שפה מעוגלת, מוחלקים, נעלמים במרחק), לכלוך כביש, שריטות סביב מכות, שרוף.
//   הנהג (aDoor = 3): מט, בלי לכה/פתיתים/לכלוך/מרווחים/החזרת עיר. בלילה: ברק הירח בלכה מוחלש (בלי "כוכבים").
// · זכוכית: שקופה למחצה (רואים את תא הנוסעים), החזרה חזקה בזווית (פרנל) — לפי aTint: 0 כיסוי פנס, 1 חלון, 2 אטום.
// · פרטים: הגימורים מהגאומטריה (aMR); כרום ומתכת מלוטשת מחזירים את העיר, גומי לא שחור לגמרי, תא נוסעים (aGrp = 1) בלי מראה.
// · פנסים: עדשה מבריקה מעל מחזיר כרום/עדשת הקרנה (כבויים), ליבה בוהקת ואחידה (דולקים); לוחיות מהאטלס.
// איכות: setVehicleQuality('low'|'medium'|'high') — מוריד את הנצנוץ ואת פרטי העיר. מספר תוכניות השיידר קבוע.
import * as THREE from 'three';
import { LG, LIGHT_COLORS } from './mesh_car.js';
import { plateAtlas, plateCell, personalPlate, brandShift, PLATE_CELL } from './plates.js';
import { wrapBands, LAMP_LOOK } from './tune.js';
import { SLOTS as STK_N, layout as stickerLayout, sheet as stickerSheet, noSheet } from './stickers.js';
import { lookOf } from './geo.js';
import { vehicleHook } from './look.js';

export const MAX_DENTS = 4;
const GAP_S = 16, GAP_T = 8; // מקטעי מרווח: בצד (z–y) ומלמעלה (x–z)

// איכות: 0 נמוכה · 1 בינונית · 2 גבוהה (ברירת מחדל). נכנסת לשיידר כ-define ולמפתח התוכנית (אחד לכל רמה — לא לכל רכב).
let VQ = 2;
// מדים משותפים לכל החומרים שלנו: uTcK — עוצמת מפת הסביבה של הפריים (0.12 לילה … 1.07 יום) → מקדם הלילה
const SH = { uTcK: { value: 1 } };
const paintAll = new Set(), glassAll = new Set(), lightsAll = new Set(), crankAll = new Set();
const shared = {};
let _fresh = true; // נוסף חומר מאז שהעוצמה חולקה לכולם (sharedEnvIntensity)
const track = (set, m) => { set.add(m); _fresh = true; m.addEventListener('dispose', () => set.delete(m)); };

// החלפה בקוד השיידר — עם אזהרה אם three השתנה (לא מפילים את הציור)
function rep(src, find, by) {
  if (!src.includes(find)) { console.warn('materials: לא נמצא בשיידר — ' + find.slice(0, 48)); return src; }
  return src.replace(find, by);
}

// הטקסט הערוך נשמר: כל רכב חדש מביא ארבעה חומרים חדשים, ו-three קורא ל-onBeforeCompile של כל אחד גם כשהתוכנית כבר קיימת. קודם כל אחד
// חיפש והחליף מחדש כתריסר מקומות בשיידר של עשרות ק"ב, בפריים שבו הרכב מופיע. מדים (uniforms) — לכל חומר משלו, בכל קריאה
const EDITED = new Map();
const edited = (id, uniforms, edit) => (sh) => {
  uniforms(sh);
  const k = id + VQ, v = sh.vertexShader, f = sh.fragmentShader, e = EDITED.get(k);
  if (e && e.v === v && e.f === f) { sh.vertexShader = e.V; sh.fragmentShader = e.F; return; }
  edit(sh);
  EDITED.set(k, { v, f, V: sh.vertexShader, F: sh.fragmentShader });
};

// ---------- GLSL משותף ----------
// גיבוב בלי sin (יציב בכל ה-GPU), רעש ערך, כיוון/צבע השמש בעולם, דגימת מפת הסביבה בחספוס נתון,
// והסביבה העירונית של ההחזרה (tcCity).
const TC_PARS = /* glsl */`
uniform float uTcK;
float tcH12( vec2 p ) { vec3 p3 = fract( vec3( p.xyx ) * 0.1031 ); p3 += dot( p3, p3.yzx + 33.33 ); return fract( ( p3.x + p3.y ) * p3.z ); }
vec3 tcH33( vec3 p3 ) { p3 = fract( p3 * vec3( 0.1031, 0.1030, 0.0973 ) ); p3 += dot( p3, p3.yxz + 33.33 ); return fract( ( p3.xxy + p3.yxx ) * p3.zyx ); }
float tcNoise( vec2 p ) {
	vec2 i = floor( p ), f = fract( p );
	f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( tcH12( i ), tcH12( i + vec2( 1.0, 0.0 ) ), f.x ), mix( tcH12( i + vec2( 0.0, 1.0 ) ), tcH12( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}
// כיסוי של פס ברוחב 2·hw בפיקסל ברוחב px (מסנן קופסה) — קו דק שנעלם בהדרגה במרחק, בלי ריצוד
float tcLine( float d, float hw, float px ) { return clamp( ( min( d + 0.5 * px, hw ) - max( d - 0.5 * px, - hw ) ) / px, 0.0, 1.0 ); }
// 0 ביום … 1 בלילה (index.js מוריד את עוצמת הסביבה בלילה)
float tcNight() { return clamp( ( 0.62 - uTcK ) / 0.45, 0.0, 1.0 ); }
vec3 tcSunW() {
	#if NUM_DIR_LIGHTS > 0
		return normalize( transformDirectionByInverseViewMatrix( directionalLights[ 0 ].direction, viewMatrix ) );
	#else
		return vec3( 0.42, 0.78, 0.46 );
	#endif
}
vec3 tcSunC() {
	#if NUM_DIR_LIGHTS > 0
		return directionalLights[ 0 ].color;
	#else
		return vec3( 0.0 );
	#endif
}
vec3 tcEnv( vec3 d, float rough ) {
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		return textureLod( envMap, envMapRotation * d, roughnessToMip( rough ) ).rgb;
	#else
		return mix( vec3( 0.07, 0.065, 0.06 ), mix( vec3( 0.75, 0.82, 0.9 ), vec3( 0.3, 0.5, 0.85 ), clamp( d.y * 1.5, 0.0, 1.0 ) ), smoothstep( - 0.02, 0.02, d.y ) );
	#endif
}
// הסביבה העירונית: R — כיוון ההחזרה בעולם (מנורמל), rough — חספוס האונה, fw — השינוי של R לפיקסל,
// k — עוצמת הסביבה (כמו envMapIntensity), nf — לילה. כל קצה מוחלק לפי max(fw, חספוס) — בלי ריצוד במרחק.
vec3 tcCity( vec3 R, float rough, float fw, float k, float nf ) {
	float a2 = rough * rough;
	float w = fw * 0.7 + a2 * 0.55 + 0.0006;
	float y = R.y;
	vec3 sky = tcEnv( normalize( vec3( R.x, max( y, 0.02 ), R.z ) ), rough ) * k;
	vec3 gnd = tcEnv( vec3( 0.0, - 1.0, 0.0 ), 1.0 ) * k;
	// בלילה השמיים כהים מדי בהחזרה — מעט "זוהר עירוני" נוסף
	sky *= 1.0 + 1.2 * nf;
	float hz = smoothstep( - w, w, y );
	// קרקע: ליד הרכב — כהה (אספלט, הצל של הרכב), ממש מתחת לאופק — פס אובך דק ובהיר יותר
	float yg = min( y, 0.0 );
	vec3 ground = gnd * ( 0.3 + 0.3 * exp( yg * 9.0 ) ) + sky * ( 0.2 * exp( yg * 50.0 ) );
	vec3 col = mix( ground, sky, hz );
	// בלילה: זוהר חם של העיר לאורך האופק (משני הצדדים של הקו)
	col += vec3( 1.0, 0.68, 0.4 ) * ( 0.16 * nf * exp( - abs( y ) * 26.0 ) );
	#if TC_VQ == 0
	{
		// low: קו רקיע אחד זול (בלי atan) — גושי בניינים עם צד מואר, ובלילה פס חלונות חם. זה מה שנותן "ברק של רכב" גם ב-low
		float dn = abs( R.x ) + abs( R.z ) + 1e-3;
		float u = ( R.x / dn + ( R.z < 0.0 ? 2.0 : 0.0 ) + 1.0 ) * ( R.z < 0.0 ? - 7.0 : 7.0 );
		float id = floor( u ), fu = u - id;
		// הגבהים עוברים ברכות מגוש לגוש (בלי מדרגות — על מכסה המנוע והגג ההחזרה נמתחת ורואים כל פינה)
		float tt = smoothstep( 0.2, 0.8, fu );
		float hA = mix( tcH12( vec2( id, 3.71 ) ), tcH12( vec2( id + 1.0, 3.71 ) ), tt ), hB = mix( tcH12( vec2( id, 9.13 ) ), tcH12( vec2( id + 1.0, 9.13 ) ), tt );
		float top = 0.04 + 0.3 * hA * hA;
		float wl = w + 0.035;
		float m = smoothstep( - wl, wl, y + 0.02 ) * ( 1.0 - smoothstep( top - wl, top + wl, y ) );
		vec3 fc = mix( vec3( 0.34, 0.31, 0.27 ), vec3( 0.62, 0.59, 0.54 ), hB ) * ( sky * 0.5 + gnd * 0.7 );
		fc = mix( fc, fc * 0.35 + vec3( 1.0, 0.72, 0.42 ) * ( 0.1 + 0.16 * hB ), nf );
		col = mix( col, fc, m * 0.6 );
	}
	#endif
	#if TC_VQ >= 1
	float rh = max( length( R.xz ), 1e-3 );
	float az = atan( R.z, R.x );
	float wa = w / rh;
	vec3 sunW = tcSunW();
	vec3 sunC = tcSunC();
	// חזית בניין שרואים בכיוון R פונה אלינו: מוארת כשהשמש מאחורינו
	vec3 fN = - vec3( R.x, 0.0, R.z ) / rh;
	float lit = max( dot( fN, sunW ), 0.0 ) * smoothstep( - 0.02, 0.06, sunW.y );
	vec3 amb = sky * 0.45 + gnd * 0.55;
	// קו רקיע רחוק: פס דק באובך מעל האופק
	{
		float u = az * ( 120.0 / 6.2831853 );
		float id = floor( u );
		float h = tcH12( vec2( id, 5.31 ) );
		float wu = wa * ( 120.0 / 6.2831853 );
		float top = mix( 0.008 + 0.034 * h * h, 0.018, smoothstep( 0.15, 0.6, wu ) );
		float m = smoothstep( - w, w, y + 0.01 ) * ( 1.0 - smoothstep( top - w, top + w, y ) );
		vec3 fc = mix( amb * 0.55 + sunC * ( lit * 0.05 ), sky, 0.5 ) * ( 1.0 - 0.6 * nf ) + vec3( 1.0, 0.74, 0.46 ) * ( 0.22 * nf * ( 0.3 + h ) );
		col = mix( col, fc, m );
	}
	// בניינים קרובים: גבהים ורווחים אקראיים (חלק מהכיוונים — שמיים עד האופק), חזיתות אבן/טיח ומגדלי זכוכית, חלונות
	{
		float u = az * ( 40.0 / 6.2831853 ) + 0.37;
		float id = floor( u ), fu = fract( u );
		float hA = tcH12( vec2( id, 3.71 ) ), hB = tcH12( vec2( id, 9.13 ) ), hC = tcH12( vec2( id, 1.29 ) );
		float q = ( hA - 0.3 ) / 0.7;
		float top = hA < 0.3 ? 0.0 : 0.07 + 0.42 * q * ( 0.6 + 0.4 * hC );
		float g0 = 0.03 + 0.22 * hB, g1 = 0.97 - 0.22 * hC;
		float wu = wa * ( 40.0 / 6.2831853 );
		float mx = smoothstep( g0 - wu, g0 + wu, fu ) * ( 1.0 - smoothstep( g1 - wu, g1 + wu, fu ) );
		mx = mix( mx, ( g1 - g0 ) * step( 0.3, hA ), smoothstep( 0.2, 0.6, wu ) );
		// הבסיס של בניין מעבר לרחוב נראה מעט מתחת לאופק (מגובה הדלת: ~1 מ' / ~25 מ')
		float m = smoothstep( - w, w, y + 0.035 ) * mx * ( 1.0 - smoothstep( top - w, top + w, y ) );
		if ( m > 0.001 ) {
			float glassT = step( 0.86, hA );
			vec3 alb = mix( mix( vec3( 0.36, 0.3, 0.22 ), vec3( 0.66, 0.62, 0.55 ), hB ), vec3( 0.08, 0.1, 0.13 ), glassT );
			vec3 fc = alb * ( amb * 0.75 + sunC * ( lit * 0.32 ) );
			fc = mix( fc, sky * 0.75, glassT * 0.45 );
			#if TC_VQ >= 2
				float wx = fu * 7.0, wy = y * 55.0;
				vec2 wc = floor( vec2( wx, wy ) ), wf = fract( vec2( wx, wy ) );
				float pw = max( wu * 7.0, w * 55.0 );
				float fa = smoothstep( 0.3, 0.8, pw );
				float win = smoothstep( 0.2, 0.32, wf.x ) * ( 1.0 - smoothstep( 0.68, 0.8, wf.x ) ) * smoothstep( 0.22, 0.36, wf.y ) * ( 1.0 - smoothstep( 0.66, 0.8, wf.y ) );
				win = mix( win, 0.2, fa );
				float hw = tcH12( wc + vec2( id * 7.0, 3.0 ) );
				float on = mix( step( hw, 0.3 ), 0.3, fa );
				vec3 wcol = mix( vec3( 1.0, 0.68, 0.38 ), vec3( 0.78, 0.87, 1.0 ), step( 0.62, tcH12( wc.yx + id ) ) );
				fc = mix( fc, sky * 0.3, win * 0.6 * ( 1.0 - nf ) );
				fc = mix( fc, fc * 0.3, nf ) + wcol * ( win * on * 0.9 * nf );
			#else
				fc = mix( fc, fc * 0.3, nf ) + vec3( 1.0, 0.8, 0.55 ) * ( 0.08 * nf );
			#endif
			col = mix( col, fc, m );
		}
	}
	// פנסי רחוב בלילה: שתי שורות (רחוקים נמוכים, קרובים גבוהים), נקודה בוהקת + הילה.
	// כשהנקודה קטנה מפיקסל — מגדילים אותה ומחלישים (אותה אנרגיה) — בלי הבהוב.
	if ( nf > 0.01 ) {
		for ( int j = 0; j < 2; j ++ ) {
			float nc = j == 0 ? 15.0 : 9.0;
			float u = az * ( nc / 6.2831853 ) + float( j ) * 0.5;
			float id = floor( u );
			float hL = tcH12( vec2( id, 2.17 + float( j ) * 5.0 ) );
			float la = ( id + 0.25 + 0.5 * hL - float( j ) * 0.5 ) * ( 6.2831853 / nc );
			float ly = j == 0 ? 0.05 + 0.1 * tcH12( vec2( id, 4.43 ) ) : 0.17 + 0.16 * tcH12( vec2( id, 6.1 ) );
			float cy = sqrt( 1.0 - ly * ly );
			float dd = length( R - vec3( cos( la ) * cy, ly, sin( la ) * cy ) );
			float r0 = j == 0 ? 0.007 : 0.011;
			float re = max( r0, fw * 1.2 + a2 * 0.4 );
			float core = ( r0 * r0 ) / ( re * re ) * ( 1.0 - smoothstep( re * 0.45, re, dd ) );
			float halo = exp( - dd * dd / ( re * re * 24.0 + 0.0006 ) );
			vec3 lc = mix( vec3( 1.0, 0.6, 0.26 ), vec3( 0.75, 0.82, 0.95 ), step( 0.8, hL ) );
			col += lc * ( ( core * 8.0 + halo * 0.22 ) * nf );
		}
	}
	#endif
	return col;
}
`;

// ---------- דלת נפתחת בשיידר: קודקודים עם aDoor (1/2 קדמית שמאל/ימין, 4/5 אחורית) מסתובבים סביב ציר אנכי בקצה הקדמי ----------
// uDoor / uDoorR = (z הציר, |x| הציר, זווית שמאל, זווית ימין). ‏aDoor = 3 — הנהג (בגוף), לא מסתובב. ברשתות הפרטים והפנסים
// הקוד של הדלת בתוך aGrp: ‏100·קוד + הקבוצה (mesh_doors.js).
// תא המטען (trunk_plan.js): uTrunk = (z הציר, גובה הציר / חצי הרוחב, זווית או מטרים, סוג) — 0 סיבוב סביב ציר רוחב · 1 שתי כנפיים · 2 תריס
const DOOR_FN = `uniform vec4 uTrunk;
uniform vec4 uDoor;
uniform vec4 uDoorR;
vec4 tcDoor(float k) { // (cos, sin, x הציר, z הציר)
  if (k < 0.5 || abs(k - 3.0) < 0.5) return vec4(1.0, 0.0, 0.0, 0.0);
  if (k > 5.5) {
    if (k < 6.5 || k > 8.5) return vec4(1.0, 0.0, 0.0, 0.0);
    float st = k < 7.5 ? -1.0 : 1.0;
    return vec4(cos(uTrunk.z * st), sin(uTrunk.z * st), st * uTrunk.y, uTrunk.x);
  }
  vec4 D = k > 3.5 ? uDoorR : uDoor; float sg = mod(k, 3.0) < 1.5 ? -1.0 : 1.0, a = (sg < 0.0 ? D.z : D.w) * sg;
  return vec4(cos(a), sin(a), sg * D.y, D.x);
}
`;
const doorN = (k) => `#include <beginnormal_vertex>
  vec4 tcD = tcDoor(${k});
  objectNormal = vec3(objectNormal.x * tcD.x + objectNormal.z * tcD.y, objectNormal.y, -objectNormal.x * tcD.y + objectNormal.z * tcD.x);
  float tcT = abs(${k} - 6.0) < 0.5 ? uTrunk.z : 0.0, tcTc = cos(tcT), tcTs = sin(tcT);
  if (tcT != 0.0 && uTrunk.w < 1.5) objectNormal = vec3(objectNormal.x, objectNormal.y * tcTc + objectNormal.z * tcTs, objectNormal.z * tcTc - objectNormal.y * tcTs);`;
const DOOR_N = doorN('aDoor');
const DOOR_P = `
  if (tcD.y != 0.0) { vec2 dq = transformed.xz - tcD.zw; transformed.xz = tcD.zw + vec2(dq.x * tcD.x + dq.y * tcD.y, -dq.x * tcD.y + dq.y * tcD.x); }
  if (tcT != 0.0) {
    if (uTrunk.w > 1.5) { transformed.y += tcT; float over = transformed.y - uTrunk.y; if (over > 0.0) { transformed.y = uTrunk.y; transformed.z -= over; } }
    else { vec2 tq = transformed.yz - uTrunk.yx; transformed.yz = uTrunk.yx + vec2(tq.x * tcTc + tq.y * tcTs, tq.y * tcTc - tq.x * tcTs); }
  }`;
const DOOR_DECL = 'attribute float aDoor;\n' + DOOR_FN;
const newDoor = () => ({ uDoor: { value: new THREE.Vector4(0, 0, 0, 0) }, uDoorR: { value: new THREE.Vector4(0, 0, 0, 0) }, uTrunk: { value: new THREE.Vector4(0, 0, 0, 0) } });
const SHUT = newDoor();
/** הצירים של הדגם (G.hinge מ-mesh_car.js) על החומרים של רכב אחד: הצבע, הזכוכית והפנסים חולקים אותם וקטורים */
export function bindDoors(H, paint, glass, lights) {
  const U = paint.userData.U;
  for (const m of [glass, lights]) for (const k of ['uDoor', 'uDoorR', 'uTrunk']) m.userData.U[k].value = U[k].value;
  if (H && H.f) U.uDoor.value.set(H.f.z, H.f.x, U.uDoor.value.z, U.uDoor.value.w);
  if (H && H.r) U.uDoorR.value.set(H.r.z, H.r.x, U.uDoorR.value.z, U.uDoorR.value.w);
  if (H && H.t) { U.uTrunk.value.set(H.t.z, H.t.p, U.uTrunk.value.z, H.t.mode); paint.userData.trunkA = H.t.a; }
}
export const DOOR_MAX = 1.12, DOOR_MAX_R = 1.05; // רדיאנים
/** a — {left, right, rearL, rearR} ‏0..1. הפרטים (דיפון, מראה) — חומר משותף לכל הרכבים: רכב שדלת שלו פתוחה שואל חומר משלו מהמאגר
 *  (אותה תוכנית שיידר), ומחזיר כשהיא נסגרת. detail — הרשת */
const doorPool = [];
export function moveDoors(paint, detail, a) {
  const U = paint.userData.U, F = U.uDoor.value, R = U.uDoorR.value, T = U.uTrunk.value;
  F.z = (a.left || 0) * DOOR_MAX; F.w = (a.right || 0) * DOOR_MAX; R.z = (a.rearL || 0) * DOOR_MAX_R; R.w = (a.rearR || 0) * DOOR_MAX_R;
  T.z = (a.trunk || 0) * (paint.userData.trunkA || 0);
  if (!detail) return;
  const open = F.z + F.w + R.z + R.w > 0 || T.z !== 0; let m = paint.userData.doorMat;
  if (open && !m) {
    m = doorPool.pop();
    if (!m) { const D = newDoor(); m = makeDetail(detail.material.envMap, NO_CRANK, D); m.userData.door = D; m.envMapIntensity = _k; track(crankAll, m); }
    paint.userData.doorMat = m; detail.material = m;
  } else if (!open && m) { detail.material = detailMaterial(m.envMap); doorPool.push(m); paint.userData.doorMat = null; }
  if (open) { m.userData.door.uDoor.value.copy(F); m.userData.door.uDoorR.value.copy(R); m.userData.door.uTrunk.value.copy(T); }
}

// ---------- צבע הרכב ----------
// סוג הצבע לפי הדגם: m — מתכתיות, r — חספוס שכבת הבסיס, f — נצנוץ (פתיתים), cr — חספוס הלכה
const PAINT_DEF = { m: 0.4, r: 0.3, f: 0.2, cr: 0.03 };
const PAINT_BY = {
  // מתכתי עמוק, לכה כמו מראה
  sport: { m: 0.6, r: 0.26, f: 0.26, cr: 0.015 }, wedge: { m: 0.55, r: 0.24, f: 0.24, cr: 0.015 }, comet: { m: 0.62, r: 0.24, f: 0.26, cr: 0.015 },
  wagon: { m: 0.5, r: 0.24, f: 0.1, cr: 0.008 }, luxury: { m: 0.68, r: 0.24, f: 0.22, cr: 0.012 }, ev: { m: 0.5, r: 0.28, f: 0.2, cr: 0.02 },
  cyber: { m: 0.82, r: 0.4, f: 0, cr: 0.42 }, // נירוסטה מוברשת: החזרה רכה, בלי לכה מבריקה ובלי נצנוץ
  // ישנים/שטח — מט יותר, כמעט בלי נצנוץ
  jeep: { m: 0.12, r: 0.45, f: 0.06, cr: 0.1 }, oldpickup: { m: 0.08, r: 0.5, f: 0.04, cr: 0.16 }, pickup_old: { m: 0.02, r: 0.72, f: 0, cr: 0.42 }, pickup: { m: 0.3, r: 0.36, f: 0.14, cr: 0.05 },
  // צי (מונית, שירות, משאיות): צבע אחיד בלי מתכת, עדיין מבריק
  taxi: { m: 0.05, r: 0.36, f: 0.0, cr: 0.04 }, police: { m: 0.05, r: 0.36, f: 0.0, cr: 0.04 }, ambulance: { m: 0.03, r: 0.36, f: 0.0, cr: 0.04 },
  firetruck: { m: 0.05, r: 0.34, f: 0.0, cr: 0.04 }, bus: { m: 0.04, r: 0.4, f: 0.0, cr: 0.06 }, truck: { m: 0.06, r: 0.42, f: 0.0, cr: 0.07 }, tow: { m: 0.06, r: 0.42, f: 0.0, cr: 0.07 },
  // סירות: ג'לקוט מבריק
  motorboat: { m: 0.04, r: 0.3, f: 0.0, cr: 0.025 }, yacht: { m: 0.04, r: 0.28, f: 0.0, cr: 0.02 }, fishboat: { m: 0.03, r: 0.45, f: 0.0, cr: 0.1 },
};

const PAINT_VS_PARS = `${DOOR_DECL}attribute vec4 aPaint;
attribute float aAO;
varying vec4 vPaint;
varying float vDent;
varying vec3 vOP;
varying vec3 vON;
varying float vAO;
varying float vOcc;
uniform vec4 uDentP[${MAX_DENTS}];
uniform vec4 uDentD[${MAX_DENTS}];
uniform float uOcc;
`;
// vOP/vON — המקום והנורמל במנוחה (לפני מכות ודלת): הדוגמאות (לכלוך, פתיתים, מרווחים) "דבוקות" לפח
const PAINT_VS_BEGIN = `#include <begin_vertex>${DOOR_P}
  vOP = position; vON = normal; vAO = aAO > 0.0 ? aAO : 1.0; vOcc = abs(aDoor - 3.0) < 0.5 ? 1.0 : 0.0;
  if (vOcc > 0.5 && uOcc < 0.5) transformed = vec3(0.0, -50.0, 0.0);
  vPaint = aPaint; vDent = 0.0;
  for (int i = 0; i < ${MAX_DENTS}; i++) {
    float rr = uDentD[i].w;
    if (rr > 0.0) {
      float dd = distance(position, uDentP[i].xyz);
      float f = 1.0 - smoothstep(0.0, rr, dd);
      transformed += uDentD[i].xyz * (uDentP[i].w * f * f);
      vDent = max(vDent, f * min(1.0, uDentP[i].w * 8.0));
    }
  }`;

// ---------- מדבקות (r9-mygarage, stickers.js) ----------
// עד STK_N משטחים: uStkA — המרכז והקוד (0 — סוף), uStkB — ימין וחצי רוחב (שלילי — הפוך), uStkC — למעלה וחצי גובה. הגרדיאנטים מחושבים לפני הלולאה,
// כדי שהמיפמפים יהיו נכונים גם על קו השבר. הקנבס — sRGB מוכפל באלפא. kind: 0 צבע, 1 זכוכית
const STK_PARS = `uniform sampler2D uStkT;
uniform vec4 uStkA[${STK_N}];
uniform vec4 uStkB[${STK_N}];
uniform vec4 uStkC[${STK_N}];
vec4 tcStick( vec3 p, vec3 n, float kind ) {
	vec4 o = vec4( 0.0 );
	vec3 px = dFdx( p ), py = dFdy( p );
	for ( int i = 0; i < ${STK_N}; i ++ ) {
		vec4 a = uStkA[ i ], b = uStkB[ i ], c = uStkC[ i ];
		if ( a.w < 0.5 ) break;
		float k = a.w - 1.0;
		if ( abs( mod( k, 2.0 ) - kind ) > 0.5 || dot( n, cross( b.xyz, c.xyz ) ) < 0.32 ) continue;
		vec3 d = p - a.xyz;
		vec2 q = vec2( dot( d, b.xyz ) / b.w, dot( d, c.xyz ) / c.w );
		if ( abs( q.x ) > 1.0 || abs( q.y ) > 1.0 ) continue;
		float cell = floor( k * 0.5 + 0.01 );
		vec2 s = vec2( 0.484375 / 2.0, - 0.46875 / 3.0 ), at = vec2( ( mod( cell, 2.0 ) + 0.5 ) / 2.0, ( floor( cell * 0.5 ) + 0.5 ) / 3.0 );
		vec4 t = textureGrad( uStkT, at + q * s, vec2( dot( px, b.xyz ) / b.w, dot( px, c.xyz ) / c.w ) * s, vec2( dot( py, b.xyz ) / b.w, dot( py, c.xyz ) / c.w ) * s );
		o = t + o * ( 1.0 - t.a );
	}
	vec3 e = o.a > 0.002 ? o.rgb / o.a : vec3( 0.0 );
	return vec4( e * ( e * ( e * 0.305306011 + 0.682171111 ) + 0.012522878 ), o.a );
}
`;
const newStick = () => { const L = () => Array.from({ length: STK_N }, () => new THREE.Vector4(0, 0, 0, 0)); return { uStkT: { value: noSheet() }, uStkA: { value: L() }, uStkB: { value: L() }, uStkC: { value: L() } }; };
/** המדבקות של רכב אחד: על הצבע ועל הזכוכית שלו. st — או null */
function setStickers(st, lk, paint, glass) {
  const list = st && st.stk ? stickerLayout(st.stk, lk && lk.places) : [], was = paint.userData.stk || null, e = list.length ? stickerSheet(st.stk) : null; paint.userData.stk = e; if (was) was.drop();
  if (!paint.userData.stkOff) { paint.userData.stkOff = true; paint.addEventListener('dispose', () => { if (paint.userData.stk) { paint.userData.stk.drop(); paint.userData.stk = null; } }); }
  for (const m of [paint, glass]) { const U = m && m.userData.U; if (!U || !U.uStkA) continue; const L = list.filter((q) => (((q.a[3] - 1) % 2 === 1) === (m === glass))); U.uStkT.value = e && L.length ? e.tex : noSheet(); for (let i = 0; i < STK_N; i++) { const q = L[i]; if (q) { U.uStkA.value[i].set(...q.a); U.uStkB.value[i].set(...q.b); U.uStkC.value[i].set(...q.c); } else U.uStkA.value[i].w = 0; } }
}

const PAINT_FS_PARS = `varying vec4 vPaint;
varying float vDent;
varying vec3 vOP;
varying vec3 vON;
varying float vAO;
varying float vOcc;
uniform float uMono;
uniform float uWear;
uniform vec4 uDentP[${MAX_DENTS}];
uniform vec4 uDentD[${MAX_DENTS}];
uniform vec4 uGap[${GAP_S + GAP_T}];
uniform vec2 uGapN;
uniform vec4 uArch[4];
uniform vec4 uLook;
uniform vec4 uRoof;
uniform vec4 uLivB[3];
uniform vec4 uLivC[3];
uniform float uFlake;
uniform float uFlop;
uniform mat3 normalMatrix;
${STK_PARS}`;
// אחרי lights_physical_pars (בכל החומרים שלנו): עטיפה של האור הישיר (RE_Direct).
// 1. בלילה האור הכיווני הוא הירח — חזק מהאמיתי (אור מילוי במשחק), ובלכה/זכוכית/כרום חלקים הוא נותן "כוכב" לבן
//    שה-bloom מנפח. כאן הברק (specular) של האור הכיווני נחלש בלילה; הפיזור (diffuse) נשאר. פנסי רחוב (נקודה/זרקור) — כרגיל.
// 2. בצבע בלבד (flakes): נקודות הנצנוץ — כל אור ישיר "מדליק" פתיתים שמכוונים אליו.
const tcDirect = (flakes) => /* glsl */`
${flakes ? 'vec3 tcFlN = vec3( 0.0, 0.0, 1.0 );\nfloat tcFlM = 0.0;' : ''}
void tcRE_Direct( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float k = 1.0;
	#if NUM_DIR_LIGHTS > 0
		if ( dot( directLight.direction, directionalLights[ 0 ].direction ) > 0.9999 ) k = 1.0 - 0.96 * tcNight();
	#endif
	vec3 s0 = reflectedLight.directSpecular;
	vec3 c0 = clearcoatSpecularDirect;
	RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	reflectedLight.directSpecular = s0 + ( reflectedLight.directSpecular - s0 ) * k;
	clearcoatSpecularDirect = c0 + ( clearcoatSpecularDirect - c0 ) * k;
	${flakes ? `#if TC_VQ >= 2
	if ( tcFlM > 0.0 ) {
		vec3 h = normalize( directLight.direction + geometryViewDir );
		float g = pow( saturate( dot( tcFlN, h ) ), 260.0 );
		reflectedLight.directSpecular += directLight.color * ( g * saturate( dot( geometryNormal, directLight.direction ) ) * tcFlM * k );
	}
	#endif` : ''}
}
#undef RE_Direct
#define RE_Direct tcRE_Direct
`;
const TC_DIRECT = tcDirect(false), PAINT_DIRECT = tcDirect(true);
// TC_PARS + העטיפה — מיד אחרי lights_physical_pars (כל ההצהרות שהן צריכות כבר קיימות שם)
const parsAt = (fs, direct) => rep(fs, '#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + TC_PARS + direct);
// קשת גלגל: לכלוך שמותז מאחורי הגלגל ועל שפת הקשת. ar = (z המרכז, רדיוס הקשת, גובה מרכז הגלגל)
const PAINT_FUNCS = /* glsl */`
float tcArch( vec4 ar, vec3 p ) {
	if ( ar.y <= 0.0 ) return 0.0;
	vec2 d = vec2( p.z - ar.x, p.y - ar.z );
	float r = length( d );
	float lip = ( 1.0 - smoothstep( 0.0, 0.08, abs( r - ar.y - 0.03 ) ) ) * ( 0.55 + 0.45 * smoothstep( - 0.1, 0.2, d.x ) );
	float behind = smoothstep( - 0.1, 0.15, d.x ) * ( 1.0 - smoothstep( 0.2, 0.75, d.x ) ) * ( 1.0 - smoothstep( - 0.15, 0.3, d.y ) ) * smoothstep( ar.y - 0.05, ar.y + 0.05, r );
	return max( lip * 0.8, behind );
}
// עטיפה על כל הגוף: b — התחום (y0, y1, z0, z1), p — המקום על הפח במנוחה, sd — 1 בצד, 0 מלמעלה/מלפנים. מחזיר כיסוי, ומשנה את bc
float tcWrap( vec4 b, float m, vec3 p, float sd, float px, vec3 base, inout vec3 bc ) {
	if ( m < 3.5 ) { // פסים מלמעלה: מכסה, גג, תא מטען והפגושים. b.w — 0 שני הצדדים, 1 צד אחד
		float hh = ( b.y - b.x ) * 0.5;
		return tcLine( abs( mix( abs( p.x ), - p.x, b.w ) - b.x - hh ), hh, px ) * ( 1.0 - sd );
	}
	if ( m < 4.5 ) { // גל: החלק התחתון בגוון השני, עולה לאחור, עם קו דק בין הגוונים
		float yl = mix( b.x, b.y, smoothstep( b.z, b.w, p.z ) ) + 0.035 * sin( p.z * 2.6 );
		float d = yl - p.y;
		return clamp( d / px + 0.5, 0.0, 1.0 ) * ( 1.0 - tcLine( abs( d - 0.035 ), 0.009, px ) );
	}
	if ( m < 5.5 ) { // אלכסונים שנדחסים לאחור
		float f = ( p.z - b.z + ( p.y - b.x ) * 0.75 ) / ( b.w - b.z );
		if ( f < 0.0 || f > 1.0 ) return 0.0;
		float q = fract( f * 6.0 ), w = mix( 0.22, 0.86, f ), aa = px * 6.0 / ( b.w - b.z );
		return clamp( ( w - q ) / aa + 0.5, 0.0, 1.0 ) * clamp( q / aa, 0.0, 1.0 ) * sd;
	}
	if ( m < 6.5 ) { // להבות מהחזית: לשונות באורך משתנה, ובתוכן ליבה בהירה
		float s = mix( abs( p.x ) * 1.15 + 0.13, p.y, sd ) * 7.0 + 0.5 * sin( p.z * 5.0 + 1.0 );
		float id = floor( s ), t = abs( fract( s ) - 0.5 ) * 2.0;
		float len = 0.3 + ( 0.3 + 0.4 * tcH12( vec2( id, 4.7 ) ) ) * ( 1.0 - t * t ); // החרטום מלא, והלשונות יוצאות ממנו
		float d = b.z + ( b.w - b.z ) * len - p.z;
		bc = mix( bc * 0.82, min( bc * 1.15 + vec3( 0.05, 0.035, 0.0 ), vec3( 1.0 ) ), smoothstep( 0.05, 0.45, d ) );
		return clamp( d / px * 0.35 + 0.5, 0.0, 1.0 );
	}
	if ( m < 7.5 ) { // הסוואה דיגיטלית: שלושה גוונים במשבצות של 7 ס"מ
		vec2 q = floor( mix( p.zx, p.zy, step( 0.5, sd ) ) / 0.07 );
		float n = tcNoise( q * vec2( 0.31, 0.42 ) + 3.0 ) + 0.18 * ( tcH12( q ) - 0.5 );
		bc = mix( bc, bc * 0.3, step( 0.62, n ) );
		return step( 0.44, n );
	}
	return smoothstep( b.z, b.w, p.z + ( p.y - 0.6 ) * 0.25 ); // מעבר צבע מהחזית לאחור
}
`;
// תחילת main: צבע הבסיס, לכלוך, מכות ושריטות, שרוף, ומרווחי הפאנלים (כיסוי + שיפוע השפה)
const PAINT_BASE = /* glsl */`
	vec4 diffuseColor = vec4( mix( vPaint.rgb, uRoof.w > 0.0 ? mix( diffuse, uRoof.rgb, smoothstep( uRoof.w - 0.006, uRoof.w + 0.006, vOP.y ) ) : diffuse, vPaint.a ), opacity );
	float tcPx = max( length( fwidth( vOP ) ), 1e-5 );
	// פסי צבע של רכבי שירות (trim.js liveryBands): מוחלקים לפי גודל הפיקסל
	if ( uLivC[ 0 ].w >= 0.0 && vPaint.a > 0.5 ) {
		float sd = smoothstep( 0.35, 0.5, abs( normalize( vON ).x ) );
		for ( int i = 0; i < 3; i ++ ) {
			vec4 b = uLivB[ i ], c = uLivC[ i ];
			if ( c.w < 0.0 ) break;
			float hh = ( b.y - b.x ) * 0.5, ll = ( b.w - b.z ) * 0.5;
			float k = tcLine( abs( vOP.y - b.x - hh ), hh, tcPx ) * tcLine( abs( vOP.z - b.z - ll ), ll, tcPx ) * ( c.w > 0.2 && c.w < 0.3 ? 1.0 : sd ); // 0.25 — פס שמקיף גם את החזית והאחור
			vec3 bc = c.rgb;
			// רכב ישן (trim.js · 'worn'): 0.35 — כתמי חלודה, צפופים למטה ודלילים למעלה · 0.45 — צבע שדהה בשמש מלמעלה · 0.15 — לוח אחד, רק בצד ימין
			if ( c.w > 0.3 && c.w < 0.4 ) {
				vec2 rq = mix( vOP.xy, vOP.zy, sd );
				float rn = tcNoise( rq * 5.0 + 7.0 ) * 0.55 + tcNoise( rq * 17.0 + 3.0 ) * 0.3 + tcNoise( rq * 51.0 ) * 0.15, rt = clamp( ( vOP.y - b.x ) / ( b.y - b.x ), 0.0, 1.0 );
				k = smoothstep( 0.0, 0.05, rn - mix( 0.52, 0.76, sqrt( rt ) ) ) * 0.85 * step( vOP.y, b.y );
				bc *= 0.65 + 0.7 * tcNoise( rq * 34.0 );
			} else if ( c.w > 0.4 && c.w < 0.5 ) k = ( 0.24 + 0.4 * smoothstep( 0.4, 0.95, normalize( vON ).y ) ) * ( 0.55 + 0.75 * tcNoise( vOP.xz * 2.3 + vOP.y ) );
			else if ( c.w > 0.1 && c.w < 0.2 ) k *= step( 0.0, vOP.x ) * 0.8;
			if ( c.w > 2.5 ) k = tcWrap( b, c.w, vOP, sd, tcPx, diffuseColor.rgb, bc ); // עטיפות של המוסך (tune.js · wrapBands)
			else if ( c.w > 0.5 ) {
				// 1 — משבצות (שתי שורות), 2 — שברון אלכסוני
				vec2 q = c.w < 1.5 ? vec2( vOP.z, vOP.y - b.x ) / hh : vec2( ( vOP.z + abs( vOP.y - b.x - hh ) ) / ( hh * 2.0 ), 0.5 );
				float aa = clamp( tcPx / hh, 0.02, 1.0 );
				vec2 t = clamp( ( abs( fract( q * 0.5 ) - 0.5 ) - 0.25 ) * 4.0 / aa, - 1.0, 1.0 );
				float ck = 0.5 - 0.5 * t.x * ( c.w < 1.5 ? t.y : 1.0 );
				bc = mix( bc, c.w > 1.1 && c.w < 1.5 ? vec3( 0.72, 0.79, 0.02 ) : vec3( 0.008, 0.009, 0.01 ), ck ); // 1.25 — משבצות עם צהוב זוהר (אמבולנס)
			}
			diffuseColor.rgb = mix( diffuseColor.rgb, bc, k );
		}
	}
	vec3 tcN0 = normalize( vON );
	if ( uStkA[ 0 ].w > 0.5 && vOcc < 0.5 ) { vec4 st = tcStick( vOP, tcN0, 0.0 ); diffuseColor.rgb = mix( diffuseColor.rgb, st.rgb, st.a ); }
	float tcOcc = step( 0.5, vOcc );
	float tcViewD = length( vViewPosition );
	float tcW = clamp( uWear, 0.0, 1.0 );
	float tcBurn = smoothstep( 0.9, 1.3, uWear ) * ( 1.0 - tcOcc );
	// רעש: נמוך — נמתח לאורך הרכב (פסי התזה אופקיים); גבוה — מסובב (בלי "ריבועים" של הרשת)
	float tcN1 = tcNoise( vec2( vOP.z * 2.2 + vOP.x * 1.7, vOP.y * 8.0 ) );
	float tcN2 = tcNoise( mat2( 0.8, 0.6, - 0.6, 0.8 ) * vOP.zy * 17.0 + vOP.x * 3.1 + 7.0 );
	float tcNz = tcN1 * 0.65 + tcN2 * 0.35;
	// לכלוך כביש: פס תחתון + התזה מאחורי הגלגלים; אבק על המשטחים העליונים כשהרכב שחוק
	float tcLow = 1.0 - smoothstep( 0.02, 0.5, vOP.y - uLook.x + ( tcNz - 0.5 ) * 0.2 );
	float tcSpray = max( max( tcArch( uArch[ 0 ], vOP ), tcArch( uArch[ 1 ], vOP ) ), max( tcArch( uArch[ 2 ], vOP ), tcArch( uArch[ 3 ], vOP ) ) );
	// uLook.w (r9-depots): 0 — אחרי שטיפה, 1 — רגיל, מעל 1 — אבק דרכים שהצטבר בנסיעה (vehicles.wash)
	float tcMud = min( uLook.w, 1.0 ), tcAmt = 0.1 + 0.9 * max( tcW, max( uLook.w - 1.0, 0.0 ) );
	float tcDirt = smoothstep( 0.1, 0.75, max( tcLow, tcSpray ) * tcAmt * 1.4 + ( tcNz - 0.5 ) * 0.55 * tcAmt ) * tcMud * ( 1.0 - tcOcc );
	float tcTop = smoothstep( 0.45, 0.9, tcN0.y ) * tcW * ( 0.25 + 0.3 * tcN1 ) * tcMud * ( 1.0 - tcOcc );
	// מכות: אזור משופשף, שריטות, צבע יסוד וברזל חשוף במרכז
	float tcDz = smoothstep( 0.12, 0.55, vDent + ( tcN2 - 0.5 ) * 0.25 ) * ( 1.0 - tcOcc );
	float tcPr = smoothstep( 0.55, 0.82, vDent + ( tcN1 - 0.5 ) * 0.3 ) * ( 1.0 - tcOcc );
	float tcBm = smoothstep( 0.8, 0.96, vDent + ( tcN2 - 0.5 ) * 0.2 ) * ( 1.0 - tcOcc );
	float tcSs = vOP.y * 140.0 + vOP.z * 41.0 + vOP.x * 23.0 + tcN1 * 5.0;
	float tcSw = fwidth( tcSs );
	float tcScr = tcLine( abs( fract( tcSs ) - 0.5 ), 0.06, max( tcSw, 1e-4 ) );
	tcScr = mix( tcScr, 0.12, smoothstep( 0.3, 0.8, tcSw ) ) * step( 0.42, tcN2 ) * tcDz;
	vec3 tcC = diffuseColor.rgb;
	// לבן אמיתי אינו 0.88 — "דוחסים" את הבהירים
	tcC *= 1.0 - 0.12 * smoothstep( 0.6, 0.95, max( max( tcC.r, tcC.g ), tcC.b ) );
	tcC = mix( tcC, mix( tcC, vec3( 0.6, 0.6, 0.58 ), 0.6 ), tcScr );
	tcC = mix( tcC, vec3( 0.3, 0.3, 0.28 ), tcPr );
	tcC = mix( tcC, vec3( 0.56, 0.57, 0.6 ), tcBm );
	// אבק כביש בהיר (אקלים יבש) עם כתמי בוץ כהים יותר
	tcC = mix( tcC, mix( vec3( 0.25, 0.215, 0.17 ), vec3( 0.075, 0.066, 0.055 ), smoothstep( 0.45, 0.8, tcN2 ) * tcLow ), tcDirt );
	tcC = mix( tcC, vec3( 0.3, 0.27, 0.23 ), tcTop );
	// שרוף: פיח, כתמי חלודה, אפר למעלה
	vec3 tcBc = mix( vec3( 0.016, 0.014, 0.013 ), vec3( 0.13, 0.05, 0.022 ), smoothstep( 0.52, 0.78, tcNz ) );
	tcBc = mix( tcBc, vec3( 0.1, 0.095, 0.09 ), smoothstep( 0.55, 0.9, tcN0.y ) * smoothstep( 0.4, 0.7, tcN2 ) );
	tcC = mix( tcC, tcBc, tcBurn );
	diffuseColor.rgb = mix( tcC, diffuseColor.rgb, tcOcc );
	// מרווחי פאנלים: המרחק למקטע הקרוב (בצד — במישור z–y, מלמעלה — x–z), כיסוי הקו לפי גודל הפיקסל.
	// השפה המעוגלת של הפח (tcBev) — הצללה מפורשת לפי אור הסביבה (לא הטיית נורמל: בלי נקודות ברק של השמש/הירח
	// ובלי החזרות של פנסי העיר לאורך הקו — בלילה המרווח נשאר כהה). tcBevUp — כמה השפה פונה לשמיים (0..1).
	float tcCov = 0.0, tcBev = 0.0, tcBevUp = 0.5, tcGapS = 0.0;
	vec3 tcGapG = vec3( 0.0 );
	if ( tcViewD < 34.0 && tcOcc < 0.5 ) {
		float fade = 1.0 - smoothstep( 20.0, 34.0, tcViewD );
		float ws = smoothstep( 0.3, 0.6, abs( tcN0.x ) ), wt = smoothstep( 0.6, 0.85, tcN0.y );
		float bS = 1.0, bT = 1.0;
		vec3 gS = vec3( 0.0 ), gT = vec3( 0.0 );
		int ns = int( uGapN.x + 0.5 ), nt = int( uGapN.y + 0.5 );
		if ( ws > 0.0 ) for ( int i = 0; i < ${GAP_S}; i ++ ) {
			if ( i >= ns ) break;
			vec4 s = uGap[ i ];
			vec2 pa = vOP.zy - s.xy, ba = s.zw - s.xy;
			vec2 dv = pa - ba * clamp( dot( pa, ba ) / max( dot( ba, ba ), 1e-8 ), 0.0, 1.0 );
			float d = length( dv );
			if ( d < bS ) { bS = d; gS = vec3( 0.0, dv.y, dv.x ) / max( d, 1e-5 ); }
		}
		if ( wt > 0.0 ) for ( int i = 0; i < ${GAP_T}; i ++ ) {
			if ( i >= nt ) break;
			vec4 s = uGap[ ${GAP_S} + i ];
			vec2 pa = vOP.xz - s.xy, ba = s.zw - s.xy;
			vec2 dv = pa - ba * clamp( dot( pa, ba ) / max( dot( ba, ba ), 1e-8 ), 0.0, 1.0 );
			float d = length( dv );
			if ( d < bT ) { bT = d; gT = vec3( dv.x, 0.0, dv.y ) / max( d, 1e-5 ); }
		}
		// רוחב אמיתי ~5 מ"מ, ומעט יותר במרחק (שלא ייעלם ברזולוציה נמוכה)
		float hw = 0.0032 + min( 0.0022, tcPx * 0.16 ), bw = 0.0045;
		float cS = tcLine( bS, hw, tcPx ) * ws, cT = tcLine( bT, hw, tcPx ) * wt;
		tcCov = max( cS, cT ) * fade;
		bool useS = bS * ( 2.0 - ws ) < bT * ( 2.0 - wt );
		float bd = useS ? bS : bT;
		tcGapG = useS ? gS : gT;
		// צל רך משני צדי המרווח (הפח מתעגל פנימה) — רואים את הדלתות גם ב-low
		tcGapS = exp( - bd * bd / ( 0.00014 + min( tcPx * tcPx, 0.0001 ) * 0.6 ) ) * fade * ( useS ? ws : wt );
		#if TC_VQ >= 1
			tcBev = max( 0.0, ( 1.0 - smoothstep( hw, hw + bw + tcPx * 0.5, bd ) ) * min( 1.0, bw / tcPx ) - tcCov ) * fade * ( useS ? ws : wt );
			tcBevUp = clamp( 0.5 + 0.5 * normalize( tcN0 - tcGapG * 0.8 ).y, 0.0, 1.0 );
		#endif
	}
`;
// אחרי normal_fragment_begin: נורמל המכה, פנים/צד ופנינה, הכנת הפתיתים
const PAINT_NORMAL = /* glsl */`
	// מכה: הקודקודים זזים בשיידר הקודקודים אבל הנורמלים לא — כאן "מכופפים" את הנורמל לפי שיפוע השקע,
	// כך שהמכה נראית בהחזרה (האופק והעיר מתעוותים בתוכה), כמו במכונית אמיתית
	if ( vDent > 0.002 ) {
		vec3 bend = vec3( 0.0 );
		for ( int i = 0; i < ${MAX_DENTS}; i ++ ) {
			float rr = uDentD[ i ].w;
			if ( rr <= 0.0 ) continue;
			vec3 d = vOP - uDentP[ i ].xyz;
			float dd = length( d );
			if ( dd >= rr ) continue;
			float t = dd / rr;
			float f = 1.0 - t * t * ( 3.0 - 2.0 * t );
			float slope = uDentP[ i ].w * 2.0 * f * ( - 6.0 * t * ( 1.0 - t ) / rr ) * dot( uDentD[ i ].xyz, tcN0 );
			vec3 rad = d - tcN0 * dot( d, tcN0 );
			bend += rad / max( length( rad ), 1e-4 ) * slope;
		}
		vec3 bv = normalMatrix * bend;
		normal = normalize( normal - bv );
		nonPerturbedNormal = normalize( nonPerturbedNormal - bv );
	}
	{
		float nv = saturate( dot( normal, normalize( vViewPosition ) ) );
		float keep = ( 1.0 - tcOcc ) * ( 1.0 - tcBurn );
		// פנינה (לבן): גוון חם מול העין, קר בזווית
		float lum = min( min( diffuse.r, diffuse.g ), diffuse.b );
		float pearl = smoothstep( 0.55, 0.8, lum ) * vPaint.a * keep * ( 1.0 - tcDirt );
		diffuseColor.rgb *= mix( vec3( 1.0 ), mix( vec3( 0.95, 0.975, 1.035 ), vec3( 1.02, 1.0, 0.965 ), nv ), pearl );
		// מתכתי: בהיר מול העין, כהה בצד (flop) — חלש יותר בלבן/כסף בהיר (שם הפנינה עושה את העבודה)
		diffuseColor.rgb *= mix( 1.0, 0.55 + 0.45 * nv, uFlop * keep * ( 1.0 - tcDirt ) * ( 1.0 - 0.55 * pearl ) );
	}
	#if TC_VQ >= 2
	{
		// פתיתים: תא של ~6 מ"מ, נקודה בתא, נורמל אקראי — רק כשהפיקסל קטן מהתא (מקרוב). במרחק — נעלמים בהדרגה.
		float vis = ( 1.0 - smoothstep( 0.0019, 0.0046, tcPx ) ) * uFlake * ( 1.0 - tcOcc ) * ( 1.0 - tcBurn ) * ( 1.0 - tcDirt );
		if ( vis > 0.002 ) {
			vec3 cell = floor( vOP * 160.0 );
			vec3 r1 = tcH33( cell );
			vec3 cp = ( cell + 0.2 + 0.6 * r1 ) / 160.0;
			float dt = 1.0 - smoothstep( 0.0011, 0.0011 + tcPx, length( vOP - cp ) );
			tcFlN = normalize( normal + normalMatrix * ( tcH33( cell + 41.0 ) - 0.5 ) * 0.6 );
			// בלילה (אור הירח, פנסי רחוב) — נצנוץ עדין בהרבה: לא "כוכבים" לבנים על הלכה הכהה
			tcFlM = dt * step( 0.55, r1.z ) * vis * 4.0 * ( 1.0 - 0.85 * tcNight() );
		}
	}
	#endif
`;
const PAINT_ROUGH = `
	roughnessFactor = mix( roughnessFactor, 0.6, tcPr );
	roughnessFactor = mix( roughnessFactor, 0.32, tcBm );
	roughnessFactor = mix( roughnessFactor, 0.9, max( tcDirt, max( tcTop, tcBurn ) ) );
	// הנהג: בד ועור מט — שיער (כהה) מחוספס מאוד (לא "קסדה" מבריקה), עור וחולצה בהירה ~0.6
	roughnessFactor = mix( roughnessFactor, mix( 0.94, 0.62, smoothstep( 0.03, 0.2, dot( vPaint.rgb, vec3( 0.3, 0.59, 0.11 ) ) ) ), tcOcc );`;
const PAINT_METAL = `
	metalnessFactor = mix( metalnessFactor, 0.0, max( max( tcPr, tcDirt ), max( tcOcc, tcTop ) ) );
	metalnessFactor = mix( metalnessFactor, 1.0, tcBm );
	metalnessFactor = mix( metalnessFactor, 0.12, tcBurn );`;
const PAINT_COAT = `
	#ifdef USE_CLEARCOAT
		// לכה עבה מעט מ-0.04 "הפיזיקלי" — ההחזרות הן מה שהעין מזהה כ"מכונית" (ריאליזם מסוגנן)
		material.clearcoatF0 = vec3( 0.05 );
		material.clearcoat *= ( 1.0 - max( max( tcPr, tcDirt * 0.9 ), max( tcBurn, tcOcc ) ) ) * ( 1.0 - tcTop * 0.7 ) * ( 1.0 - tcCov );
		material.clearcoatRoughness = min( 1.0, material.clearcoatRoughness + tcW * 0.06 + tcScr * 0.4 );
	#endif`;
// אחרי lights_fragment_maps: הלכה מחזירה את העיר; שכבת הבסיס — מפת הסביבה עם פס הבניינים הממוצע; לילה
const PAINT_ENV = /* glsl */`
	#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	{
		float nf = tcNight();
		float kN = 1.0 + 3.0 * nf;
		radiance *= kN;
		iblIrradiance += vec3( 0.13, 0.15, 0.22 ) * nf;
		vec3 rb = transformDirectionByInverseViewMatrix( reflect( - geometryViewDir, geometryNormal ), viewMatrix );
		float band = smoothstep( - 0.015, 0.03, rb.y ) * ( 1.0 - smoothstep( 0.05, 0.22, rb.y ) );
		radiance = radiance * ( 1.0 - 0.32 * band * ( 1.0 - nf ) ) + vec3( 1.0, 0.74, 0.46 ) * ( band * 0.035 * nf );
		#ifdef USE_CLEARCOAT
			vec3 rc = transformDirectionByInverseViewMatrix( reflect( - geometryViewDir, geometryClearcoatNormal ), viewMatrix );
			clearcoatRadiance = tcCity( rc, material.clearcoatRoughness, length( fwidth( rc ) ), envMapIntensity * kN, nf );
			// uMono — צבע ניטרלי (שחור): ההחזרה אפורה ורכה ולא כחולה, והקרקע המוארת נותנת ברק לדופן התחתונה
			if ( uMono > 0.0 ) {
				vec3 lw = vec3( 0.2126, 0.7152, 0.0722 );
				radiance = mix( radiance, vec3( dot( radiance, lw ) ), uMono );
				clearcoatRadiance = mix( clearcoatRadiance, vec3( dot( clearcoatRadiance, lw ) ), uMono ) * ( 1.0 + 0.5 * uMono * smoothstep( 0.1, 0.4, rc.y ) ) + vec3( 0.5, 0.49, 0.47 ) * ( uMono * 0.16 * dot( iblIrradiance, lw ) * smoothstep( 0.02, - 0.35, rc.y ) );
			}
			// מכסה מנוע בזווית שטוחה: הלכה לא "מלבינה" את הצבע (מונית נשארת צהובה)
			{ float gz = 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ); clearcoatRadiance *= 1.0 - 0.55 * gz * gz * gz * smoothstep( 0.3, 0.8, tcN0.y ); }
		#endif
	}
	#endif
`;
// לפני הפלט: ליבת המרווח כהה; השפה — ברק עדין של השמיים בצד שפונה למעלה וצל בצד שפונה למטה, ביחס לאור
// הסביבה בלבד (iblIrradiance), כך שבלילה היא כהה כמו שאר הפח ואין בה נקודות אור
const PAINT_GAP_OUT = `
	outgoingLight *= ( 1.0 - 0.92 * tcCov ) * ( 1.0 - 0.2 * tcGapS );
	#if defined( RE_IndirectSpecular )
		outgoingLight = outgoingLight * ( 1.0 - tcBev * 0.45 * ( 1.0 - tcBevUp ) ) + iblIrradiance * ( tcBev * tcBevUp * 0.11 * ( 1.0 - tcNight() ) );
	#endif
`;
// אחרי aomap_fragment: הסתרה אפופה מהגאומטריה (aAO), והנהג (בתוך התא — פחות אור סביבה)
const PAINT_AO = `
	{
		float ao = vAO * mix( 1.0, 0.45, tcOcc );
		reflectedLight.indirectDiffuse *= ao;
		reflectedLight.indirectSpecular *= ao;
		#ifdef USE_CLEARCOAT
			clearcoatSpecularIndirect *= mix( 1.0, ao, 0.75 );
		#endif
		reflectedLight.directDiffuse *= mix( 1.0, ao, 0.3 );
	}`;

const _bc = new THREE.Color();
function setBands(U, bands) {
  for (let k = 0; k < 3; k++) {
    const b = bands && bands[k], B = U.uLivB.value[k], C = U.uLivC.value[k];
    if (!b) { C.set(0, 0, 0, -1); continue; }
    _bc.set(b.c); B.set(b.y0, b.y1, b.z0, b.z1); C.set(_bc.r, _bc.g, _bc.b, b.mode);
  }
}
/** r8-tuning: מה שלא משנה צורה — עטיפה, חלונות כהים, צבע הפנסים והלוחית — על החומרים של רכב אחד, מיד. st — tune.js, או null */
export function tuneLook(st, type, { paint, glass, lights }) {
  const lk = lookOf(type), w = st && wrapBands(st, lk), q = st && LAMP_LOOK[st.lamps];
  setBands(paint.userData.U, w || (lk && lk.bands));
  setStickers(st, lk, paint, glass);
  { const u = paint.userData.U.uRoof.value; if (st && st.roofC) { const c = new THREE.Color(st.roofC); u.set(c.r, c.g, c.b, ((lk && lk.H) || 1.4) * 0.87); } else u.w = 0; }
  glass.userData.U.uMono.value = (lk && lk.mono) || 0; // השמשות של דגם ניטרלי
  glass.userData.U.uTint.value = st && st.tint ? [0, 0.42, 0.72, 0.93][st.tint] : 0;
  const U = lights.userData.U;
  U.uLC.value[LG.head].set(q ? q.lc : LIGHT_COLORS[LG.head]).multiplyScalar(3.2);
  if (q) U.uLens.value.set(...q.lens); else U.uLens.value.set(1, 1, 1);
  if (st && st.plate) { U.uPlateTex.value = personalPlate(st.plate); U.uPlate.value.set(0, 0, 1, 1); } else { U.uPlateTex.value = plateAtlas(); const c = plateCell(lights.userData.plateSeed); U.uPlate.value.set(c.x, c.y, PLATE_CELL.x, PLATE_CELL.y); }
}
export function paintMaterial(color, env, type) {
  const P = PAINT_BY[type] || (/^turbo_/.test(type) ? PAINT_BY.taxi : PAINT_DEF);
  const m = new THREE.MeshPhysicalMaterial({
    color, metalness: P.m, roughness: P.r, clearcoat: 1, clearcoatRoughness: P.cr, specularIntensity: 0.45,
    envMap: env || null, envMapIntensity: 1,
  });
  const dentP = [], dentD = [];
  for (let i = 0; i < MAX_DENTS; i++) { dentP.push(new THREE.Vector4(0, 0, 0, 0)); dentD.push(new THREE.Vector4(0, 0, 0, 0)); }
  // מרווחים, קשתות ומידות מ-LOOK (buildCar ממלא לפני שהחומר נוצר); בלי LOOK (סירות) — בלי מרווחים ובלי לכלוך
  const lk = lookOf(type);
  const gap = [];
  for (let i = 0; i < GAP_S + GAP_T; i++) gap.push(new THREE.Vector4(0, 0, 0, 0));
  let ns = 0, nt = 0;
  if (lk) {
    for (const s of lk.gapsSide || []) if (ns < GAP_S) gap[ns++].set(s[0], s[1], s[2], s[3]);
    for (const s of lk.gapsTop || []) if (nt < GAP_T) gap[GAP_S + nt++].set(s[0], s[1], s[2], s[3]);
  }
  // קשתות: [z, רדיוס, גובה המרכז?] — בלי גובה: מרכז הגלגל ≈ ‎0.86 × רדיוס הקשת (הקשת ≈ ‎1.1 × רדיוס הגלגל + 3.5 ס"מ)
  const ar = (lk && lk.arches) || [];
  const arch = [0, 1, 2, 3].map((k) => {
    const a = ar[k];
    return a ? new THREE.Vector4(a[0], a[1], a[2] != null ? a[2] : a[1] * 0.86, 1) : new THREE.Vector4(0, 0, 0, 0);
  });
  // uOcc — הנהג (קודקודים עם aDoor = 3) מוצג (1) או מוסתר (0); נקבע ב-look.js לפני כל ציור
  const U = {
    uDentP: { value: dentP }, uDentD: { value: dentD }, uWear: { value: 0 }, ...newDoor(), uOcc: { value: 1 },
    uGap: { value: gap }, uGapN: { value: new THREE.Vector2(ns, nt) }, uArch: { value: arch },
    uLook: { value: new THREE.Vector4(lk ? lk.gc || 0.18 : 0.2, lk ? lk.belt || 0.9 : 0.9, lk ? lk.H || 1.4 : 1.4, lk ? 1 : 0) },
    uLivB: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uLivC: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, -1)) },
    ...newStick(),
    uRoof: { value: new THREE.Vector4(0, 0, 0, 0) }, // r5-careers: גג בצבע אחר (vehicles.setStyle)
    uMono: { value: (lk && lk.mono) || 0 }, uFlake: { value: P.f }, uFlop: { value: Math.min(0.9, P.m * 1.45) },
  };
  setBands(U, lk && lk.bands);
  m.userData.U = U;
  m.userData.seat = lk && lk.seat ? lk.seat : null;
  m.userData.type = type; // look.js: רמת הביניים לפי הדגם
  m.onBeforeRender = (r, scene, camera, g, obj) => vehicleHook(m, scene, camera, obj);
  m.onBeforeCompile = edited('paint', (sh) => Object.assign(sh.uniforms, U, SH), (sh) => {
    let vs = sh.vertexShader;
    vs = rep(vs, '#include <beginnormal_vertex>', DOOR_N);
    vs = rep(vs, '#include <begin_vertex>', PAINT_VS_BEGIN);
    sh.vertexShader = `#define TC_VQ ${VQ}\n` + PAINT_VS_PARS + vs;
    let fs = sh.fragmentShader;
    fs = parsAt(fs, PAINT_DIRECT);
    fs = rep(fs, 'void main() {', PAINT_FUNCS + 'void main() {');
    fs = rep(fs, 'vec4 diffuseColor = vec4( diffuse, opacity );', PAINT_BASE);
    fs = rep(fs, '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + PAINT_ROUGH);
    fs = rep(fs, '#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>' + PAINT_METAL);
    fs = rep(fs, '#include <normal_fragment_begin>', '#include <normal_fragment_begin>' + PAINT_NORMAL);
    fs = rep(fs, '#include <lights_physical_fragment>', '#include <lights_physical_fragment>' + PAINT_COAT);
    fs = rep(fs, '#include <lights_fragment_maps>', '#include <lights_fragment_maps>' + PAINT_ENV);
    fs = rep(fs, '#include <aomap_fragment>', '#include <aomap_fragment>' + PAINT_AO);
    fs = rep(fs, '#include <opaque_fragment>', PAINT_GAP_OUT + '#include <opaque_fragment>');
    sh.fragmentShader = `#define TC_VQ ${VQ}\n` + PAINT_FS_PARS + fs;
  });
  m.customProgramCacheKey = () => 'tc3d-paint-q' + VQ;
  track(paintAll, m);
  return m;
}

// ---------- זכוכית ----------
// אחת לכל רכב (בגלל הדלת הנפתחת); אותה תוכנית לכולם. שקופה: הצבע = ההחזרה (העיר, השמש), האלפא = 1 − מעבר·(1 − פרנל).
// מעבר (T) לפי aTint: 0 כיסוי פנס (כמעט שקוף), 1 חלון כהה כמו זכוכית רכב אמיתית מבחוץ (שמשה קדמית ~45%, חלונות צד
// קדמיים ~30%, אחוריים ושמשה אחורית ~20% — "פרטיות"), 2 אטום (רמות בלי פנים). רואים את הפנים, אבל עמום.
// דו־צדדית: מבעד לחלון הקרוב רואים גם את החלון הרחוק מבפנים (שתי שכבות כהות, כמו במציאות) — לא "פתח ריק" אל השמיים.
const GLASS_VS_PARS = `${DOOR_DECL}attribute float aTint;\nvarying float vTint;\nvarying vec3 vON;\nvarying vec3 vOP;\n`;
const GLASS_FS_PARS = 'varying float vTint;\nvarying vec3 vON;\nvarying vec3 vOP;\n#define vGZ vOP.z\nuniform float uTint;\nuniform float uMono;\n' + STK_PARS;
const GLASS_ENV = /* glsl */`
	#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	{
		float nf = tcNight();
		vec3 rg = transformDirectionByInverseViewMatrix( reflect( - geometryViewDir, geometryNormal ), viewMatrix );
		radiance = tcCity( rg, material.roughness, length( fwidth( rg ) ), envMapIntensity * ( 1.0 + 3.0 * nf ), nf );
		radiance = mix( radiance, vec3( dot( radiance, vec3( 0.2126, 0.7152, 0.0722 ) ) ), uMono );
	}
	#endif
`;
const GLASS_OUT = /* glsl */`
	{
		float nv = saturate( dot( geometryNormal, geometryViewDir ) );
		float F = 0.04 + 0.96 * pow( 1.0 - nv, 5.0 );
		vec3 n0 = normalize( vON );
		// צד: קדמי (לפני ~מרכז הרכב) בהיר מעט מהאחורי; חזית/אחור לפי כיוון הנורמל
		float Ts = mix( 0.3, 0.2, smoothstep( - 0.1, 0.45, vGZ ) );
		float Tw = mix( Ts, n0.z < 0.0 ? 0.45 : 0.2, smoothstep( 0.3, 0.6, abs( n0.z ) ) );
		// חלונות כהים של המוסך: הצדדים והאחור, לא השמשה הקדמית. מבפנים (הפאה האחורית) — רגיל, כדי שהנהג יראה
		if ( uTint > 0.0 && gl_FrontFacing ) Tw *= 1.0 - uTint * ( n0.z < 0.0 ? 1.0 - smoothstep( 0.3, 0.6, - n0.z ) : 1.0 );
		float win = step( 0.5, vTint ) * step( vTint, 1.5 );
		float T = vTint < 0.5 ? 0.94 : ( vTint < 1.5 ? Tw : ( gl_FrontFacing ? 0.0 : 0.34 ) ); // שמשה אטומה (קופסות): מבפנים שקופה כמו השאר
		float a = max( clamp( 1.0 - T * ( 1.0 - F ), 0.03, 1.0 ), tcSt.a * 0.97 );
		// חלון: ההחזרה מעט חזקה מהפיזיקלי (ריאליזם מסוגנן — השמיים והעיר "יושבים" על הזכוכית הכהה)
		outgoingLight = min( outgoingLight * ( 1.0 + 0.3 * win ) / a, vec3( 6.0e4 ) );
		diffuseColor.a = a;
	}
`;
export function glassMaterial(env, type) {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0x0b1015, metalness: 0, roughness: 0.03, ior: 1.52, envMap: env || null, envMapIntensity: 1,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  // שני הצדדים במעבר אחד (בלי זה three מצייר חומר שקוף דו־צדדי פעמיים — קריאת ציור נוספת לכל רכב)
  m.forceSinglePass = true;
  m.userData.tcRole = 'glass';
  const U = { ...newDoor(), ...newStick(), uTint: { value: 0 }, uMono: { value: (type && lookOf(type) && lookOf(type).mono) || 0 } };
  m.userData.U = U;
  m.onBeforeCompile = edited('glass', (sh) => Object.assign(sh.uniforms, U, SH), (sh) => {
    let vs = sh.vertexShader;
    vs = rep(vs, '#include <beginnormal_vertex>', DOOR_N);
    vs = rep(vs, '#include <begin_vertex>', '#include <begin_vertex>' + DOOR_P + '\n vTint = aTint; vON = normal; vOP = position;');
    sh.vertexShader = `#define TC_VQ ${VQ}\n` + GLASS_VS_PARS + vs;
    let fs = sh.fragmentShader;
    fs = parsAt(fs, TC_DIRECT);
    // רק הזכוכית האטומה (2) מקבלת צבע מפוזר כהה; השקופה — רק החזרה
    fs = rep(fs, 'vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse * step( 1.5, vTint ), opacity );\n\tvec4 tcSt = vec4( 0.0 );\n\tif ( uStkA[ 0 ].w > 0.5 && gl_FrontFacing ) { tcSt = tcStick( vOP, normalize( vON ), 1.0 ); diffuseColor.rgb = mix( diffuseColor.rgb, tcSt.rgb, tcSt.a ); }');
    fs = rep(fs, '#include <lights_fragment_maps>', '#include <lights_fragment_maps>' + GLASS_ENV);
    fs = rep(fs, '#include <opaque_fragment>', GLASS_OUT + '#include <opaque_fragment>');
    sh.fragmentShader = `#define TC_VQ ${VQ}\n` + GLASS_FS_PARS + fs;
  });
  m.customProgramCacheKey = () => 'tc3d-glass-q' + VQ;
  track(glassAll, m);
  return m;
}

// ---------- פרטים: צבע לקודקוד + מתכתיות/חספוס (aMR); aGrp: 0 חוץ · 1 תא הנוסעים ----------
// משותף לרשת הפרטים ולגלגלים (InstancedMesh). הגימורים עצמם (כרום, חישוק מכורסם/צבוע, גומי, דיסק) — מהגאומטריה (aMR + צבע);
// כאן רק: גומי (מתכתיות 0, חספוס ≥ 0.86, כהה) לא שחור לגמרי, ותא הנוסעים (aGrp = 1) — סגור: מעט אור סביבה ובלי מראה.
// (r6-bikes) uCrank = (זווית הדוושות, y ו-z של ציר הארכובה, פועל). aGrp 5 — הארכובה (מסתובבת), 6/7 — דוושה ימנית/שמאלית
// (זזה במעגל ונשארת אופקית). לכל הרכבים חוץ מאופניים w=0 — ואותה תוכנית שיידר לכולם.
// קוד 9 — הדפנות והרצפה של תא המטען: vLit = 1 כשהתא פתוח, ואז בלילה הן מוארות מהנורה שבתא (בלי מקור אור נוסף בסצנה)
const DETAIL_VS_PARS = DOOR_FN + 'varying float vLit;\nattribute vec2 aMR;\nattribute float aGrp;\nvarying vec2 vMR;\nvarying float vGrp;\nuniform vec4 uCrank;\n';
const GRP_DOOR = 'floor(aGrp * 0.01 + 0.001)', GRP_OF = 'aGrp - 100.0 * ' + GRP_DOOR;
const CRANK_N = /* glsl */`
	if (uCrank.w > 0.5 && aGrp > 4.5 && aGrp < 5.5) {
		float cs = cos(uCrank.x), sn = sin(uCrank.x);
		objectNormal.yz = vec2(objectNormal.y * cs + objectNormal.z * sn, objectNormal.z * cs - objectNormal.y * sn);
	}
`;
const CRANK_P = /* glsl */`
	if (uCrank.w > 0.5 && aGrp > 4.5) {
		float cs = cos(uCrank.x), sn = sin(uCrank.x);
		if (aGrp < 5.5) {
			vec2 d = transformed.yz - uCrank.yz;
			transformed.yz = uCrank.yz + vec2(d.x * cs + d.y * sn, d.y * cs - d.x * sn);
		} else {
			vec2 d = aGrp < 6.5 ? vec2(-0.06, -0.15) : vec2(0.06, 0.15);
			transformed.yz += vec2(d.x * cs + d.y * sn, d.y * cs - d.x * sn) - d;
		}
	}
`;
const NO_CRANK = { value: new THREE.Vector4(0, 0, 0, 0) };
const DETAIL_FS_PARS = 'varying float vLit;\nvarying vec2 vMR;\nvarying float vGrp;\n';
const DETAIL_COLOR = /* glsl */`
	float tcInt = step( 0.5, vGrp ) * step( vGrp, 1.5 );
	float tcRub = step( vMR.x, 0.05 ) * step( 0.86, vMR.y ) * step( max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ), 0.05 );
	float tcRgh = vMR.y, tcMet = vMR.x;
	// גומי אמיתי: אלבדו ~0.02 (אפור כהה מאוד, לא שחור)
	diffuseColor.rgb = mix( diffuseColor.rgb, max( diffuseColor.rgb, vec3( 0.019, 0.019, 0.02 ) ), tcRub );
`;
const DETAIL_ENV = /* glsl */`
	#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	{
		float nf = tcNight();
		float kN = 1.0 + 2.0 * nf;
		vec3 rw = transformDirectionByInverseViewMatrix( reflect( - geometryViewDir, geometryNormal ), viewMatrix );
		float fw = length( fwidth( rw ) );
		// כרום ומתכת מלוטשת: העיר; כל השאר — מפת הסביבה
		if ( metalnessFactor > 0.5 && material.roughness < 0.3 ) radiance = tcCity( rw, material.roughness, fw, envMapIntensity * kN, nf );
		else radiance *= kN;
		// חישוקים ומתכת: נורמל אופקי מחזיר בעיקר כביש כהה — מערבבים את אור הסביבה הממוצע, אחרת החישוק נראה שחור ברחוב
		if ( metalnessFactor > 0.4 ) radiance = mix( radiance, iblIrradiance * 0.42 + vec3( 0.05 ) * envMapIntensity, 0.55 );
		iblIrradiance += vec3( 0.1, 0.12, 0.18 ) * nf;
		// תא הנוסעים: סגור — מעט אור סביבה ובלי מראה
		radiance *= 1.0 - 0.88 * tcInt;
		iblIrradiance *= 1.0 - 0.45 * tcInt;
	}
	#endif
`;
function makeDetail(env, crank, door = SHUT) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, envMap: env || null });
  m.onBeforeCompile = edited('detail', (sh) => Object.assign(sh.uniforms, SH, { uCrank: crank, uDoor: door.uDoor, uDoorR: door.uDoorR, uTrunk: door.uTrunk }), (sh) => {
    sh.vertexShader = `#define TC_VQ ${VQ}\n` + DETAIL_VS_PARS + rep(rep(sh.vertexShader, '#include <beginnormal_vertex>', doorN(GRP_DOOR) + CRANK_N), '#include <begin_vertex>', '#include <begin_vertex>\n vMR = aMR; vGrp = ' + GRP_OF + '; vLit = step( 8.5, ' + GRP_DOOR + ' ) * smoothstep( 0.05, 0.6, abs( uTrunk.z ) );' + DOOR_P + CRANK_P);
    let fs = sh.fragmentShader;
    fs = parsAt(fs, TC_DIRECT);
    fs = rep(fs, '#include <color_fragment>', '#include <color_fragment>' + DETAIL_COLOR);
    fs = rep(fs, '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = tcRgh;');
    fs = rep(fs, '#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = tcMet;');
    fs = rep(fs, '#include <lights_fragment_maps>', '#include <lights_fragment_maps>' + DETAIL_ENV);
    fs = rep(fs, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3( 1.0, 0.86, 0.66 ) * ( 0.2 / ( 0.2 + dot( diffuseColor.rgb, vec3( 0.333 ) ) ) * vLit * tcNight() );');
    // בתוך התא אין שמיים: בלי הגוון הכחול של אור הסביבה — השטיח אפור פחם
    fs = rep(fs, '#include <opaque_fragment>', ' { vec3 lw = vec3( 0.2126, 0.7152, 0.0722 ); outgoingLight = mix( outgoingLight, diffuseColor.rgb * ( 1.3 * dot( outgoingLight, lw ) / max( dot( diffuseColor.rgb, lw ), 1e-3 ) ), 0.9 * vLit ); }\n#include <opaque_fragment>');
    sh.fragmentShader = `#define TC_VQ ${VQ}\n` + DETAIL_FS_PARS + fs;
  });
  m.customProgramCacheKey = () => 'tc3d-detail-q' + VQ;
  m.userData.tcRole = 'detail';
  return m;
}
// crank — רק לאופניים: חומר משלו עם הזווית (אותה תוכנית; לשחרר עם dispose)
export function detailMaterial(env, crank) {
  if (crank) { const m = makeDetail(env, crank); track(crankAll, m); return m; }
  if (!shared.detail) shared.detail = makeDetail(env, NO_CRANK);
  return shared.detail;
}

// ---------- פנסים: עוצמה לכל קבוצה + לוחיות ----------
// עדשה (לכה) מעל מבנה פנימי: פנס ראשי — עדשות הקרנה כהות בתוך קערות כרום; אחורי/רוורס/איתות — עדשה צבעונית
// מעל מחזיר עם פסי אור דקים (מחזירי פריזמה). דולק: ליבה בוהקת (bloom) ואחידה כמו LED.
// הלוחיות (קבוצות 8/9) באותה רשת: צבע מהאטלס, התא לפי plateSeed. האחורית מוארת כשהפנסים דולקים.
const LIGHT_VS_PARS = DOOR_FN + 'attribute vec2 aMR;\nattribute float aGrp;\nvarying vec2 vMR;\nvarying float vGrp;\nvarying vec2 vPUv;\nvarying vec3 vOP;\nvarying vec3 vON;\n';
const LIGHT_FS_PARS = 'varying vec2 vMR;\nvarying float vGrp;\nvarying vec2 vPUv;\nvarying vec3 vOP;\nvarying vec3 vON;\nuniform float uL[8];\nuniform vec3 uLC[8];\nuniform sampler2D uPlateTex;\nuniform sampler2D uAtlas;\nuniform vec2 uBrand;\nuniform vec4 uPlate;\nuniform vec3 uLens;\nuniform mat3 normalMatrix;\n';
// הדגימה מחוץ לתנאים (נגזרות המיפמאפ); 4 פיקסלים שוליים בתוך תא של 256×64
// קבוצה 13 — מספר קו של אוטובוס: ספרות מפסים, לפי אותו מספר שקובע את השלט של הרכב (uBrand) — בלי טקסטורה ובלי ציור נוסף
const LIGHT_LINE = /* glsl */`
float tcSeg( int d, vec2 p  ) {
	int m = d == 0 ? 63 : d == 1 ? 6 : d == 2 ? 91 : d == 3 ? 79 : d == 4 ? 102 : d == 5 ? 109 : d == 6 ? 125 : d == 7 ? 7 : d == 8 ? 127 : 111;
	if ( p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 ) return 0.0;
	float v = ( ( m & 1 ) != 0 && p.y > 0.87 ) || ( ( m & 8 ) != 0 && p.y < 0.13 ) || ( ( m & 64 ) != 0 && abs( p.y - 0.5 ) < 0.065 ) ? 1.0 : 0.0;
	if ( p.y > 0.5 ? ( ( m & 32 ) != 0 && p.x < 0.24 ) || ( ( m & 2 ) != 0 && p.x > 0.76 ) : ( ( m & 16 ) != 0 && p.x < 0.24 ) || ( ( m & 4 ) != 0 && p.x > 0.76 ) ) v = 1.0;
	return v;
}
vec3 tcLineNo( vec2 uv, vec2 b ) {
	int k = int( step( 0.25, b.x ) ) + 2 * int( floor( - b.y * 12.0 + 0.5 ) );
	int n = k == 0 ? 5 : k == 1 ? 12 : k == 2 ? 18 : k == 3 ? 26 : k == 4 ? 40 : 3;
	float v = n < 10 ? tcSeg( n, vec2( uv.x * 2.3, uv.y ) ) : max( tcSeg( n / 10, vec2( uv.x * 2.3, uv.y ) ), tcSeg( n - n / 10 * 10, vec2( uv.x * 2.3 - 1.3, uv.y ) ) );
	return mix( vec3( 0.006, 0.007, 0.008 ), vec3( 1.0, 0.7, 0.26 ), v );
}
`;
const LIGHT_COLOR = /* glsl */`
	vec2 tcPIn = vec2( 4.0 / 256.0, 4.0 / 64.0 );
	vec3 tcPt = texture2D( uPlateTex, uPlate.xy + ( tcPIn + clamp( vPUv, 0.0, 1.0 ) * ( 1.0 - 2.0 * tcPIn ) ) * uPlate.zw ).rgb;
	vec3 tcSg = texture2D( uAtlas, vPUv + ( vGrp > 10.5 ? uBrand : vec2( 0.0 ) ) ).rgb; // קבוצה 10 — כיתוב (UV מוחלט), 11 — שלט העסק של הרכב הזה (plates.js · brandShift)
	if ( vGrp > 9.5 ) tcPt = vGrp > 12.5 ? tcLineNo( vPUv, uBrand ) : vGrp > 11.5 ? vec3( 0.95 ) : tcSg; // 12 — נורת התקרה בתא האמבולנס (mesh_ambulance.js)
	int tcGi = int( vGrp + 0.5 );
	// גודל הפיקסל במטרים, והמידות של הפנס מה-UV (אם יש: u לרוחב, v לגובה, 0..1) — מהנגזרות
	vec3 tcDpx = dFdx( vOP ), tcDpy = dFdy( vOP );
	float tcPx = max( max( length( tcDpx ), length( tcDpy ) ), 1e-5 );
	vec2 tcDux = dFdx( vPUv ), tcDuy = dFdy( vPUv );
	float tcDet = tcDux.x * tcDuy.y - tcDux.y * tcDuy.x;
	float tcHasUv = step( 1e-12, abs( tcDet ) );
	float tcDi = tcHasUv / ( tcDet + ( 1.0 - tcHasUv ) );
	vec3 tcDu = ( tcDpx * tcDuy.y - tcDpy * tcDux.y ) * tcDi, tcDv = ( tcDpy * tcDux.x - tcDpx * tcDuy.x ) * tcDi;
	float tcWl = max( length( tcDu ), 1e-4 ), tcHl = max( length( tcDv ), 1e-4 );
	// tcElem — משקל הפליטה בעוצמה מלאה; tcElemLo — בעוצמה נמוכה (אור יום: רק פס ה-LED); tcCav — המחזיר בתוך בית הפנס רואה מעט סביבה
	float tcMet = vMR.x, tcRgh = vMR.y, tcElem = 1.0, tcElemLo = -1.0, tcCcA = 1.0, tcCav = 1.0;
	vec2 tcTilt = vec2( 0.0 );
	// מישור הפנס והצירים שלו במערכת המקומית: מה-UV, ואם אין — לפי הציר הדומיננטי של הנורמל
	vec3 tcAn = abs( normalize( vON ) );
	vec2 tcQ = vOP.xy;
	vec3 tcU = vec3( 1.0, 0.0, 0.0 ), tcV = vec3( 0.0, 1.0, 0.0 );
	if ( tcAn.y > max( tcAn.x, tcAn.z ) ) { tcQ = vOP.xz; tcV = vec3( 0.0, 0.0, 1.0 ); }
	else if ( tcAn.x > tcAn.z ) { tcQ = vOP.zy; tcU = vec3( 0.0, 0.0, 1.0 ); }
	vec2 tcPm = vec2( vPUv.x * tcWl, vPUv.y * tcHl );
	if ( tcHasUv > 0.5 ) { tcU = tcDu / tcWl; tcV = tcDv / tcHl; tcQ = tcPm; }
	// עומק בתוך הפנס: נקודה בעומק h מאחורי העדשה נראית מוזזת לפי כיוון המבט (פרלקסה) — המחזיר "יושב בפנים"
	vec2 tcPar = vec2( 0.0 );
	if ( tcHasUv > 0.5 && tcGi < 5 ) {
		vec3 vv = normalize( vViewPosition );
		tcPar = vec2( dot( vv, normalize( normalMatrix * tcU ) ), dot( vv, normalize( normalMatrix * tcV ) ) ) / max( dot( vv, normalize( vNormal ) ), 0.45 );
		tcPar = clamp( tcPar, vec2( - 1.4 ), vec2( 1.4 ) );
	}
	// פסי פריזמה אופקיים (מחזיר) — נעלמים כשהפס קטן מפיקסל
	float tcPer = 0.011;
	float tcRf = fract( tcQ.y / tcPer ) * 2.0 - 1.0;
	float tcRfa = smoothstep( 0.35, 0.8, tcPx / tcPer );
	if ( tcGi >= 8 ) {
		diffuseColor.rgb = tcPt;
		tcMet = 0.0; tcRgh = 0.42; tcCcA = 0.3;
	} else if ( tcGi == 0 ) {
		float drl0 = step( 0.97, vColor.r );
		tcMet = 1.0; tcRgh = 0.13; tcCav = 0.25;
		diffuseColor.rgb = vec3( 0.55, 0.57, 0.6 );
		tcElem = 0.55; tcElemLo = 0.3;
		if ( tcHasUv > 0.5 ) {
			// r4-gfx: בית כהה, פס אור יום שיורד לאורך הקצה החיצוני, וקערות כרום עם עדשה — בעומק 3 ס"מ מאחורי הזכוכית
			float far = smoothstep( 0.006, 0.016, tcPx );
			vec2 pm = tcPm - tcPar * min( 0.026, tcHl * 0.17 );
			float two = step( 0.27, tcWl );
			float pr = clamp( tcHl * 0.25, 0.014, 0.05 );
			float pcy = tcHl * 0.4;
			vec2 d1 = pm - vec2( tcWl * mix( 0.5, 0.32, two ), pcy ), d2 = pm - vec2( tcWl * 0.64, pcy );
			vec2 cc = ( two > 0.5 && dot( d2, d2 ) < dot( d1, d1 ) ) ? d2 : d1;
			float r = length( cc );
			float bowl = 1.0 - smoothstep( pr * 1.32, pr * 1.32 + tcPx, r );
			float ring = bowl * smoothstep( pr * 1.16 - tcPx, pr * 1.16, r );
			float lens = 1.0 - smoothstep( pr * 0.74, pr * 0.74 + tcPx, r );
			float dw = clamp( tcHl * 0.065, 0.005, 0.011 );
			float drl = max( tcLine( abs( tcPm.y - ( tcHl - dw * 2.1 ) ), dw, tcPx ) * smoothstep( 0.02, 0.05, tcPm.x ),
				tcLine( abs( tcPm.x - ( tcWl - dw * 2.4 ) ), dw, tcPx ) * smoothstep( tcHl * 0.22, tcHl * 0.3, tcPm.y ) );
			// הבית: שחור־אפור עם שיפוע (כהה למעלה, מתחת לפס), והמחיצה בין הקערות
			vec3 hsg = vec3( 0.03, 0.033, 0.038 ) * ( 0.6 + 1.2 * ( 1.0 - tcPm.y / tcHl ) );
			vec3 bw = mix( vec3( 0.34, 0.36, 0.39 ), vec3( 0.75, 0.77, 0.8 ), smoothstep( - pr, pr, - cc.y ) );
			diffuseColor.rgb = mix( hsg, bw, bowl );
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.92 ), ring );
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.02, 0.025, 0.035 ) + vec3( 0.5, 0.56, 0.66 ) * exp( - dot( cc - vec2( - 0.3, 0.35 ) * pr, cc - vec2( - 0.3, 0.35 ) * pr ) / ( pr * pr * 0.05 ) ), lens );
			tcMet = mix( 0.2, 0.55, bowl ) * ( 1.0 - lens );
			tcRgh = mix( mix( 0.34, 0.16, bowl ), 0.05, lens );
			// רחוק: גוון ממוצע — כהה עם ברק, לא "לוח" לבן
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.2, 0.21, 0.23 ), far );
			tcMet = mix( tcMet, 0.35, far );
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.88, 0.9, 0.93 ), drl );
			tcMet *= 1.0 - drl; tcRgh = mix( tcRgh, 0.3, drl );
			tcTilt = - normalize( cc + 1e-6 ) * ( bowl * ( 1.0 - lens ) * 0.45 * ( 1.0 - far ) * ( 1.0 - drl ) );
			tcElem = mix( mix( 0.12 + 0.75 * bowl + 1.1 * lens, 0.8, far ), 1.5, drl );
			tcElemLo = mix( 0.015, 2.6, drl );
			tcCav = mix( 0.35, 0.7, bowl );
		} else {
			// בלי UV: מחזיר כרום עם פסים עדינים (פנס "קלאסי")
			tcTilt = vec2( 0.0, tcRf * 0.14 * ( 1.0 - tcRfa ) );
			tcElem = 0.8 + 0.35 * ( 1.0 - abs( tcRf ) ) * ( 1.0 - tcRfa );
			// פנס של רכב ישן (trim.js · L_HEAD_OLD, אדום 0.93): זכוכית בהירה — לא מראה של הכביש הכהה
			float old0 = step( 0.9, vColor.r ) * ( 1.0 - drl0 );
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.6, 0.61, 0.58 ) * ( 0.86 + 0.14 * tcRf * ( 1.0 - tcRfa ) ), old0 );
			tcMet = mix( tcMet, 0.25, old0 ); tcCav = mix( tcCav, 0.9, old0 );
		}
		diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.9, 0.92, 0.95 ), drl0 );
		tcMet = mix( tcMet, 0.0, drl0 ); tcRgh = mix( tcRgh, 0.3, drl0 ); tcElem = mix( tcElem, 1.4, drl0 ); tcElemLo = mix( tcElemLo, 2.6, drl0 );
		tcCav = mix( tcCav, 1.0, drl0 );
	} else if ( tcGi <= 4 ) {
		// עדשה צבעונית (אדום עמוק / שקוף / ענבר) מעל מחזיר עם פסי פריזמה; עם UV — גם "צינור אור" לאורך המתאר
		tcTilt = vec2( 0.0, tcRf * 0.32 * ( 1.0 - tcRfa ) );
		tcMet = tcGi == 1 ? 0.45 : tcGi == 2 ? 0.9 : 0.6;
		tcRgh = 0.12; tcCav = 0.5;
		if ( tcGi == 2 ) diffuseColor.rgb = vec3( 0.78, 0.8, 0.82 );
		tcElem = 0.82 + 0.3 * ( 1.0 - abs( tcRf ) ) * ( 1.0 - tcRfa );
		if ( tcHasUv > 0.5 && tcGi == 1 ) {
			// r4-gfx: מוליך אור לאורך המתאר (קדימה), ומאחוריו — בעומק 2 ס"מ — לוח אדום עמוק עם שורות מנסרה
			vec2 pm = tcPm - tcPar * 0.02;
			float de = min( min( tcPm.x, tcWl - tcPm.x ), min( tcPm.y, tcHl - tcPm.y ) );
			float gw = clamp( min( tcWl, tcHl ) * 0.06, 0.0045, 0.01 );
			float guide = tcLine( abs( de - gw * 2.2 ), gw, tcPx ) * step( 0.035, min( tcWl, tcHl ) );
			float cell = max( abs( fract( pm.x / 0.024 ) - 0.5 ), abs( fract( pm.y / 0.024 ) - 0.5 ) ) * 2.0;
			float cf = smoothstep( 0.35, 0.9, tcPx / 0.024 );
			float lit = mix( 1.0 - 0.6 * smoothstep( 0.62, 0.95, cell ), 0.75, cf );
			diffuseColor.rgb = mix( vec3( 0.2, 0.006, 0.012 ) * ( 0.45 + 0.75 * lit ), vec3( 0.75, 0.035, 0.05 ), guide );
			tcTilt = vec2( 0.0 );
			tcMet = 0.05; tcRgh = mix( 0.16, 0.24, guide ); tcCav = 0.9;
			tcElem = mix( 0.5 * lit, 1.9, guide );
		}
	} else if ( tcGi <= 6 ) {
		tcMet = 0.1; tcRgh = 0.14;
	}
	if ( tcGi < 2 ) diffuseColor.rgb *= mix( vec3( ( uLens.r + uLens.g + uLens.b ) / 3.0 ), uLens, tcGi == 0 ? 1.0 : 0.0 ); // פנסים צבעוניים / מעושנים
`;
const LIGHT_NORMAL = `
	if ( dot( tcTilt, tcTilt ) > 1e-6 ) normal = normalize( normal + normalMatrix * ( tcU * tcTilt.x + tcV * tcTilt.y ) );`;
const LIGHT_EMIT = /* glsl */`
	if ( tcGi < 8 ) {
		float I = uL[ tcGi ];
		vec3 lc = uLC[ tcGi ] * ( I * mix( tcElemLo < 0.0 ? tcElem : tcElemLo, tcElem, smoothstep( 0.3, 0.9, I ) ) );
		// ליבה כמעט לבנה (bloom) והצבע סביבה; כבוי — רק העדשה
		totalEmissiveRadiance += lc + vec3( max( lc.r, max( lc.g, lc.b ) ) ) * ( ( tcGi == 1 ? 0.07 : 0.24 ) * smoothstep( 0.6, 1.2, I ) ); // בלם — נשאר אדום, לא "נשרף" ללבן
	} else if ( tcGi == 12 ) totalEmissiveRadiance += vec3( 1.5, 1.46, 1.36 );
	else if ( tcGi >= 9 ) totalEmissiveRadiance += diffuseColor.rgb * ( tcGi == 13 ? 0.35 + 0.5 * smoothstep( 0.5, 1.0, uL[ 0 ] ) : 0.55 * smoothstep( 0.5, 1.0, uL[ 0 ] ) );
`;
const LIGHT_ENV = /* glsl */`
	#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	{
		float nf = tcNight();
		float kN = 1.0 + 3.0 * nf;
		// המחזיר בתוך בית הפנס רואה בעיקר את הבית עצמו: החזרה מעומעמת ואפרפרה (לא צבע הקרקע)
		radiance = mix( vec3( dot( radiance, vec3( 0.3, 0.5, 0.2 ) ) ), radiance, tcCav ) * ( kN * mix( 0.55, 1.0, tcCav ) );
		iblIrradiance += vec3( 0.1, 0.12, 0.18 ) * nf;
		#ifdef USE_CLEARCOAT
			vec3 rc = transformDirectionByInverseViewMatrix( reflect( - geometryViewDir, geometryClearcoatNormal ), viewMatrix );
			clearcoatRadiance = tcCity( rc, material.clearcoatRoughness, length( fwidth( rc ) ), envMapIntensity * kN, nf );
		#endif
	}
	#endif
`;
export function lightMaterial(env, plateSeed) {
  const m = new THREE.MeshPhysicalMaterial({
    vertexColors: true, metalness: 1, roughness: 1, clearcoat: 1, clearcoatRoughness: 0.03, envMap: env || null, envMapIntensity: 1,
  });
  const L = new Array(8).fill(0);
  const LC = LIGHT_COLORS.map((c) => new THREE.Color(c).multiplyScalar(3.2));
  const cell = plateCell(plateSeed);
  m.userData.U = { uL: { value: L }, uLC: { value: LC }, uPlateTex: { value: plateAtlas() }, uAtlas: { value: plateAtlas() }, uBrand: { value: brandShift(plateSeed) }, uPlate: { value: new THREE.Vector4(cell.x, cell.y, PLATE_CELL.x, PLATE_CELL.y) }, uLens: { value: new THREE.Vector3(1, 1, 1) }, ...newDoor() };
  m.userData.plateSeed = plateSeed;
  m.userData.tcRole = 'lights';
  m.onBeforeCompile = edited('lights', (sh) => Object.assign(sh.uniforms, m.userData.U, SH), (sh) => {
    sh.vertexShader = `#define TC_VQ ${VQ}\n` + LIGHT_VS_PARS + rep(rep(sh.vertexShader, '#include <beginnormal_vertex>', doorN(GRP_DOOR)), '#include <begin_vertex>', '#include <begin_vertex>\n vMR = aMR; vGrp = ' + GRP_OF + '; vPUv = uv; vOP = position; vON = normal;' + DOOR_P);
    let fs = sh.fragmentShader;
    fs = parsAt(fs, TC_DIRECT + LIGHT_LINE);
    fs = rep(fs, '#include <color_fragment>', '#include <color_fragment>' + LIGHT_COLOR);
    fs = rep(fs, '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = tcRgh;');
    fs = rep(fs, '#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = tcMet;');
    fs = rep(fs, '#include <normal_fragment_begin>', '#include <normal_fragment_begin>' + LIGHT_NORMAL);
    fs = rep(fs, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + LIGHT_EMIT);
    fs = rep(fs, '#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n #ifdef USE_CLEARCOAT\n material.clearcoat *= tcCcA;\n #endif');
    fs = rep(fs, '#include <lights_fragment_maps>', '#include <lights_fragment_maps>' + LIGHT_ENV);
    sh.fragmentShader = `#define TC_VQ ${VQ}\n` + LIGHT_FS_PARS + fs;
  });
  m.customProgramCacheKey = () => 'tc3d-lights-q' + VQ;
  track(lightsAll, m);
  return m;
}

// ---------- מפת הסביבה ----------
// מפה משלנו (כש-render לא נתן): כיפה עם מעבר צבע וקרקע כהה (PMREM)
let ownEnv = null;
export function fallbackEnv(renderer) {
  if (ownEnv || !renderer) return ownEnv;
  const scene = new THREE.Scene();
  const geo = new THREE.SphereGeometry(50, 32, 16);
  const cols = [];
  const p = geo.attributes.position;
  const top = new THREE.Color('#4a90d9'), hor = new THREE.Color('#dcecf5'), gnd = new THREE.Color('#4a4842'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 50;
    if (y > 0) c.copy(hor).lerp(top, Math.pow(y, 0.6)); else c.copy(hor).lerp(gnd, Math.min(1, -y * 6));
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const pm = new THREE.PMREMGenerator(renderer);
  ownEnv = pm.fromScene(scene, 0.02).texture;
  pm.dispose();
  scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  return ownEnv;
}

const _setEnvOf = (m) => { if (m.envMap !== _env) { m.envMap = _env; m.needsUpdate = true; } };
let _env = null;
export function setEnv(env) {
  _env = env;
  if (shared.detail) _setEnvOf(shared.detail);
  crankAll.forEach(_setEnvOf);
  glassAll.forEach(_setEnvOf);
  lightsAll.forEach(_setEnvOf);
  paintAll.forEach(_setEnvOf);
}
// כל פריים (index.js): עוצמת הסביבה של השעה — לפרטים, לזכוכית ולפנסים (הצבע מקבל אותה ישירות), ולמקדם הלילה בשיידר
let _k = 1, _kSet = -1;
const _setK = (m) => { m.envMapIntensity = _k; };
export function sharedEnvIntensity(k) {
  _k = k;
  SH.uTcK.value = k;
  if (shared.detail) shared.detail.envMapIntensity = k;
  if (!_fresh && Math.abs(k - _kSet) < 0.002) return; // אותה עוצמה ואין חומר חדש: לא עוברים על כל החומרים בכל פריים
  _fresh = false; _kSet = k;
  crankAll.forEach(_setK);
  glassAll.forEach(_setK);
  lightsAll.forEach(_setK);
}

// photo.js: צילום ביום גם כשבעיר לילה. מחליף רק את מקדם הלילה של השיידר (האחיד המשותף) ומחזיר את הקודם
export function swapNightK(k) { const was = SH.uTcK.value; SH.uTcK.value = k; return was; }

// איכות החומרים: 'low' — בלי נצנוץ, בלי בניינים/חלונות/פנסי רחוב בהחזרה (רק שמיים, אופק וקרקע), מרווחים בלי שפה;
// 'medium' — בלי נצנוץ ובלי רשת החלונות; 'high' (ברירת מחדל) — הכול. מחליף את התוכניות פעם אחת (לא לכל רכב).
const _upd = (m) => { m.needsUpdate = true; };
export function setVehicleQuality(level) {
  const q = level === 'low' ? 0 : level === 'medium' ? 1 : 2;
  if (q === VQ) return VQ;
  VQ = q;
  if (shared.detail) shared.detail.needsUpdate = true;
  crankAll.forEach(_upd);
  paintAll.forEach(_upd);
  glassAll.forEach(_upd);
  lightsAll.forEach(_upd);
  return VQ;
}

// ---------- הבזקים ----------
const GLOW_VS = `
attribute vec2 aCorner; attribute float aGrp; attribute float aSize; attribute vec3 aCol; attribute float aFlat; attribute vec3 aDir;
uniform float uL[8]; uniform float uBeam;
varying vec2 vUv; varying vec3 vCol; varying float vI; varying float vFlat;
#include <common>
#include <logdepthbuf_pars_vertex>
// דו־גלגלי נוטה בפנייה — הצל והאלומה נשארים על הכביש (בלי זה הם נחתכים בו ונראים כמו לוח שחור עומד)
vec3 onRoad(vec3 p, bool bike) {
  if (!bike) return (modelViewMatrix * vec4(p, 1.0)).xyz;
  vec3 z = modelMatrix[2].xyz, x = normalize(vec3(z.z, 0.0, - z.x));
  return (viewMatrix * vec4(modelMatrix[3].xyz + x * p.x + vec3(0.0, p.y, 0.0) + z * p.z, 1.0)).xyz;
}
void main() {
  int gi = int(aGrp + 0.5);
  float I = uL[gi];
  vCol = aCol; vUv = aCorner; vFlat = aFlat; vI = I;
  if (aFlat > 2.5) {
    // צל מגע: מלבן רך מתחת לרכב (aDir.xy — חצי רוחב וחצי אורך)
    vI = 1.0;
    vec4 mp = vec4(onRoad(position + vec3(aCorner.x * aDir.x, 0.0, - aCorner.y * aDir.y), aFlat > 3.5), 1.0);
    if (aFlat > 3.5) mp.xyz += (viewMatrix * vec4(modelMatrix[1].x * 0.5, 0.0, modelMatrix[1].z * 0.5, 0.0)).xyz; // מתחת לגוף הנוטה, לא מתחת לגלגלים
    gl_Position = projectionMatrix * mp;
    #include <logdepthbuf_vertex>
    return;
  }
  if (aFlat > 0.5 && aFlat < 1.5) {
    vI = I * uBeam;
    vec3 side = normalize(vec3(-aDir.z, 0.0, aDir.x));
    vec3 p = position + aDir * aCorner.y + side * aCorner.x * aSize * (0.25 + 1.1 * aCorner.y);
    gl_Position = projectionMatrix * vec4(onRoad(p, aFlat > 1.1), 1.0);
    if (vI < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    #include <logdepthbuf_vertex>
    return;
  }
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 nV = normalize(normalMatrix * aDir);
  vec3 toCam = normalize(-mv.xyz);
  float facing = aFlat > 1.5 ? 1.0 : smoothstep(-0.05, 0.6, dot(nV, toCam));
  vI = I * facing;
  float dist = length(mv.xyz);
  mv.xyz += toCam * 0.25;
  float s = aSize * 0.72 * (0.55 + 0.45 * min(I, 1.5)) * (1.0 + dist * 0.012);
  mv.xy += aCorner * s;
  gl_Position = projectionMatrix * mv;
  if (vI < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  #include <logdepthbuf_vertex>
}`;
const GLOW_FS = `
varying vec2 vUv; varying vec3 vCol; varying float vI; varying float vFlat;
uniform float uNight;
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  float f;
  if (vFlat > 2.5) {
    vec2 q = abs(vUv);
    float ex = 1.0 - smoothstep(0.62, 1.0, q.x), ez = 1.0 - smoothstep(0.8, 1.0, q.y);
    if (vFlat > 3.5) ex = 1.0 - smoothstep(0.2, 1.0, q.x); // דו־גלגלי: צר, שוליים רכים
    gl_FragColor = vec4(0.0, 0.0, 0.0, 0.72 * ex * ez);
    return;
  }
  if (vFlat > 0.5 && vFlat < 1.5) {
    float along = vUv.y; float across = abs(vUv.x);
    f = pow(1.0 - along, 1.6) * smoothstep(1.0, 0.0, across) * smoothstep(0.0, 0.12, along) * 0.1;
    f *= smoothstep(0.45, 1.0, uNight); // ביום האלומה על הכביש לא נראית
  } else {
    float r2 = dot(vUv, vUv);
    f = (exp(-r2 * 10.0) * 0.6 + exp(-r2 * 3.0) * 0.1) * clamp(1.0 - r2, 0.0, 1.0);
    f *= (0.35 + 0.65 * uNight);
  }
  gl_FragColor = vec4(vCol * vI * f, 0.0); // אלפא 0 — חיבור (כמו Additive); הצל — אלפא בלי צבע. קריאת ציור אחת לשניהם
  // הטון וה-sRGB — בציור הישיר ב-low (במאגר של postfx three מבטל את שניהם)
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function glowMaterial(lightU) {
  return new THREE.ShaderMaterial({
    vertexShader: GLOW_VS, fragmentShader: GLOW_FS,
    uniforms: { uL: lightU.uL, uBeam: { value: 0 }, uNight: { value: 1 } },
    transparent: true, depthWrite: false, fog: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
}

export { LG };

// ---- להבת ניטרו: אדיטיבי, צבעים מעל 1 כדי שה-bloom יתפוס; חומר אחד משותף לכל הרכבים (uT — הזמן) ----
const FLAME_VS = `
attribute float aT; attribute float aL;
uniform float uT;
varying float vT; varying float vL; varying float vF;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vT = aT; vL = aL;
  vec3 p = position;
  float w = sin(uT * 47.0 + aT * 9.0 + aL * 2.0) * 0.012 + sin(uT * 31.0 - aT * 13.0) * 0.008;
  p.x += w * aT; p.y += w * aT * 0.7;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vF = 1.0;
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;
const FLAME_FS = `
uniform float uT;
varying float vT; varying float vL; varying float vF;
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  float fl = 0.82 + 0.18 * sin(uT * 61.0 + vT * 17.0);
  float a = pow(1.0 - vT, 1.4) * smoothstep(0.0, 0.08, vT + 0.04) * fl;
  // ליבה כחולה־לבנה בפתח, חיצוני כתום שנעשה סגלגל בקצה
  vec3 outer = mix(vec3(2.2, 0.85, 0.22), vec3(0.9, 0.25, 0.5), smoothstep(0.3, 1.0, vT));
  vec3 core = mix(vec3(1.3, 1.8, 3.2), vec3(1.8, 1.0, 0.5), vT);
  vec3 c = vL > 0.5 ? core : outer;
  gl_FragColor = vec4(c * a * (vL > 0.5 ? 0.55 : 0.32), 1.0);
  // הטון וה-sRGB — בציור הישיר ב-low (במאגר של postfx three מבטל את שניהם)
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
let flameMat = null;
export function flameMaterial() {
  if (flameMat) return flameMat;
  flameMat = new THREE.ShaderMaterial({
    vertexShader: FLAME_VS, fragmentShader: FLAME_FS, uniforms: { uT: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  return flameMat;
}
