// ציור ואווירה — צללים מדורגים (CSM של three.js), רכים (PCF עם רדיוס), לפי האיכות (PLAN 12.2):
// high — 3 שכבות 2048 עד 1400 מ', medium — 2 שכבות 1024 עד 700 מ', low — שכבה אחת 1024 עד 110 מ' (דועך מ-88 עד 125 — FADE1).
// החומרים: CSM צריך הגדרה לכל חומר מואר. אנחנו סורקים את הסצנה (כל כמה פריימים ובכל add) ומגדירים —
// בשרשור: onBeforeCompile קודם של מערכת אחרת נשמר ונקרא. רשת שלא רוצה צל: userData.shadow = false.
// סבב 3 — מי מטיל צל באיזו שכבה (layers): לכל שכבה (cascade) ביט משלה (CASCADE_LAYER + i) במצלמת הצל, וכל מטיל
// צל מקבל את הביטים של השכבות שבהן הוא רלוונטי. רמזים ב-userData של הרשת (מטרים מהמצלמה):
// shadowMaxDist — לא מטיל צל בשכבות שמתחילות רחוק מזה (עצים קרובים, תפאורה קטנה) · shadowMinDist — לא בשכבות שנגמרות לפני זה.
// בלי רמז — בכל השכבות (כמו קודם). חוסך את רוב המשולשים של מעברי הצל (עצים אלפים × 3 שכבות).
// רשת ביטחון: חומר מואר שעוד לא נסרק מקבל ברירת מחדל של USE_CSM (רק השכבה האחרונה) — כדי שלא יקבל
// את אור השמש פעמיים או שלוש (שכבה = אור כיווני).
// סבב 4 (low, ‏tight): קופסת הצל הדוקה בכיוון האור. CSM שם את מצלמת הצל lightMargin מטר "מעל" (לכיוון השמש) הקופסה
// של חרוט הראייה, עם עומק קבוע של 6 ק"מ — כל מה שבעמודה של 6 ק"מ מתחת לקופסה (רחוק מהשמש) צויר במפת הצל, אף
// שאינו יכול להטיל צל על מה שבתוכה. כאן: far = המרווח + עומק הקופסה + ריפוד, והמרווח לפי גובה האור — מטיל צל
// בגובה H מעל המקבל נמצא H/sin(גובה האור) מעליו לאורך הקרן (לא יותר מ-400 כמו קודם). ההטיה נשמרת במטרים
// (‏0.0002 × 6 ק"מ ≈ 1.2 מ'), כך שהצללים עצמם — אותו מראה.
// ועוד (tight): בכל ציור של המפה — בתוך renderer.render, אחרי עדכון המטריצות (scene.onBeforeRender: world מרענן שם
// את הצמחייה לפי המצלמה) ולפני מעבר הצל — כל מטיל צל נבדק אם "הצל" שלו (הכדור החוסם, נמתח לאורך קרן האור עד הקרקע) נוגע
// בחרוט הראייה עד סוף טווח הצל. אם לא — ביט השכבה שלו כבוי לפריים הזה (הצל שלו לא נופל על שום דבר שרואים בטווח).
// חשוב במיוחד לרשתות עם frustumCulled = false (InstancedMesh של צמחייה, תפאורה, צי שדה התעופה, רכבים רחוקים) —
// three מצייר אותן בכל מעבר צל, גם במרחק ק"מ. ‏InstancedMesh בלי מופעים (count = 0) — לא נכנס למעבר הצל בכלל.
// הכדור של InstancedMesh — שלנו (לא נוגעים ב-boundingSphere של המערכת), מחושב מחדש רק כשהמופעים זזו (version).
import * as THREE from 'three';
import { createSceneWalk } from '../../shared/scene_walk.js';
import { CSM } from 'three/examples/jsm/csm/CSM.js';
import { CSMFrustum } from 'three/examples/jsm/csm/CSMFrustum.js';

export const SHADOW_Q = {
  // stagger (r3-perf-gpu): השכבות הרחוקות מתעדכנות לסירוגין — ראו staggerCascades
  high: { cascades: 3, size: 2048, far: 1400, splits: [0.045, 0.22, 1], radius: 2.5, stagger: true, cull: true, pcf4: typeof location !== 'undefined' && /[?&]pcfhi=4/.test(location.search) },
  medium: { cascades: 2, size: 1024, far: 700, splits: [0.12, 1], radius: 2, stagger: true, cull: true }, // r8-light: כמו ב-high — מה שהצל שלו מחוץ לתמונה לא מצויר, והשכבה הרחוקה כל פריים שני
  // סבב 4: 150→110 מ' — פחות מטילי צל, מפה חדה יותר. ‏pcf4 (r6-gpu): דגימת צל זולה — ראו PCF4 למטה
  low: { cascades: 1, size: 1024, far: 110, splits: [1], radius: 1.5, tight: true, pcf4: true },
};
// דגימת הצל הזולה (r6-gpu, ‏low — ‏HD 620): ה-PCF של three (r187) לוקח 5 דגימות בדיסק Vogel מסובב לכל פיקסל
// (interleavedGradientNoise) — ‏sqrt, ‏cos ו-sin לכל דגימה, כלומר ~10 פונקציות טרנסצנדנטיות בכל פיקסל מואר (קירות, קרקע,
// רכבים). ב-low: 4 דגימות קבועות ברשת מסובבת — כל אחת כבר PCF חומרתי 2×2 (סינון ליניארי) — בלי טריגו ובלי רעש.
// אותו רדיוס; קצה הצל מעט פחות "רך" (בלי הדיתור), באותה מפה. החומר מקבל את TC_PCF4 ב-setupMaterial.
const PCF_IGN = 'float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;';
const PCF4 = `
				#ifdef TC_PCF4
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vec2( -0.6, -0.2 ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vec2( 0.2, -0.6 ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vec2( 0.6, 0.2 ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vec2( -0.2, 0.6 ) * radius, shadowCoord.z ) )
				) * 0.25;
				#else
`;
// r4-fast2x: ב-medium/high נשאר הדיסק של three, אבל 5 הנקודות שלו הן אותן נקודות קבועות מסובבות כולן ב-phi. במקום sqrt, ‏cos ו-sin
// לכל דגימה — סינוס וקוסינוס אחד לפיקסל, וסיבוב. אותן נקודות, אותה תמונה. three השתנה (לא נמצאו 5 קריאות) → בלי שינוי
const DISK = Array.from({ length: 5 }, (_, k) => { const q = Math.sqrt((k + 0.5) / 5), a = k * 2.399963229728653; return [q * Math.cos(a), q * Math.sin(a)]; });
function rotDisk(src) {
  let n = 0;
  const out = src.replace(/vogelDiskSample\( (\d), 5, phi \)/g, (m, k) => { n++; return `( tcRot * vec2( ${DISK[k][0].toFixed(7)}, ${DISK[k][1].toFixed(7)} ) )`; });
  return n === 5 ? out.replace(PCF_IGN, PCF_IGN + ' float tcC = cos( phi ), tcS = sin( phi ); mat2 tcRot = mat2( tcC, tcS, - tcS, tcC );') : src;
}
// החלפה בקטע של getShadow (PCF) בלבד: מהשורה של phi ועד סוף הסכום (‎* 0.2;) — עטוף ב-#ifdef. לא נמצא → בלי שינוי
function patchPcf(chunk) {
  const a = chunk.indexOf('#if defined( SHADOWMAP_TYPE_PCF )');
  const i = chunk.indexOf(PCF_IGN, a);
  const j = i < 0 ? -1 : chunk.indexOf(') * 0.2;', i);
  if (a < 0 || i < 0 || j < 0) return chunk;
  const end = j + ') * 0.2;'.length;
  return chunk.slice(0, i) + PCF4 + rotDisk(chunk.slice(i, end)) + '\n\t\t\t\t#endif\n' + chunk.slice(end);
}
// סוף טווח הצל בשכבה אחת (low): דועך לפי המרחק מהמצלמה (רדיאלי — לא זז כשמסובבים אותה) במקום קו חיתוך בעומק 110 מ'
const FADE1 = { from: 0.8, to: 1.14 };
// r4-fast2x: כל השכבות הן אור אחד. ‏CSM מצליל את האור המלא (BRDF) פעם לכל שכבה שהפיקסל בתחומה, ומערבב את *התוצאות*; כאן
// מערבבים את *הצל* של השכבות באותם משקלים, ומצלילים פעם אחת — אותה תוצאה בדיוק (ה-BRDF ליניארי בעוצמת האור), בפחות עבודה.
// ועוד: משטח שפונה הלאה מהשמש — בלי לדגום צל; משטח בצל מלא — בלי ה-BRDF. שניהם תרמו אפס בדיוק (‏dotNL = 0 או אור = 0), ואלה
// רוב הקירות והכביש ברחוב. שני המסלולים כך (high/medium עם מעבר בין שכבות, low עם שכבה אחת).
const RE = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
const SH = 'getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] )';
const ONE = `#elif defined (USE_SHADOWMAP)
		float csmS = 1.0;
		getDirectionalLightInfo( directionalLights[ 0 ], directLight );
		if ( dot( geometryNormal, directLight.direction ) > 0.0 ) {

			#pragma unroll_loop_start
			for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {

				#if ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
				#if CSM_CASCADES == 1
				float tcShD = length( vViewPosition ) / max( shadowFar, 1e-3 );
				if ( tcShD < ${FADE1.to.toFixed(2)} && directLight.visible && receiveShadow ) {
					directionalLightShadow = directionalLightShadows[ i ];
					csmS = mix( ${SH}, 1.0, smoothstep( ${FADE1.from.toFixed(2)}, ${FADE1.to.toFixed(2)}, tcShD ) );
				}
				#else
				if ( linearDepth >= CSM_cascades[ i ].x && linearDepth < CSM_cascades[ i ].y ) {
					directionalLightShadow = directionalLightShadows[ i ];
					csmS = ( directLight.visible && receiveShadow ) ? ${SH} : 1.0;
				}
				#endif
				#endif

			}
			#pragma unroll_loop_end
			if ( csmS > 0.0 ) {
				directLight.color *= csmS;
				${RE}
			}

		}

	`;
const FADE_ONE = `#if defined( USE_SHADOWMAP ) && defined( CSM_FADE )
		vec2 cascade;
		float cascadeCenter, closestEdge, margin, csmx, csmy, csmS = 0.0;
		getDirectionalLightInfo( directionalLights[ 0 ], directLight );
		if ( dot( geometryNormal, directLight.direction ) > 0.0 ) {

		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {

			#if ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
				cascade = CSM_cascades[ i ];
				cascadeCenter = ( cascade.x + cascade.y ) / 2.0;
				closestEdge = linearDepth < cascadeCenter ? cascade.x : cascade.y;
				margin = 0.25 * closestEdge * closestEdge;
				csmx = cascade.x - margin / 2.0;
				csmy = cascade.y + margin / 2.0;
				if ( linearDepth >= csmx && ( linearDepth < csmy || UNROLLED_LOOP_INDEX == CSM_CASCADES - 1 ) ) {
					float ratio = clamp( min( linearDepth - csmx, csmy - linearDepth ) / max( margin, 1e-6 ), 0.0, 1.0 );
					directionalLightShadow = directionalLightShadows[ i ];
					float sh = ( directLight.visible && receiveShadow ) ? ${SH} : 1.0;
					csmS += ( UNROLLED_LOOP_INDEX == CSM_CASCADES - 1 && linearDepth >= cascadeCenter ) ? mix( 1.0, sh, ratio ) : sh * ratio;
				}
			#endif

		}
		#pragma unroll_loop_end
		if ( csmS > 0.0 ) {
			directLight.color *= csmS;
			${RE}
		}

		}
	`;
function patchFade(chunk) {
  const a = chunk.indexOf('#if defined( USE_SHADOWMAP ) && defined( CSM_FADE )'), b = chunk.indexOf('#elif defined (USE_SHADOWMAP)', a);
  const c = chunk.indexOf('#elif ( NUM_DIR_LIGHT_SHADOWS > 0 )', b);
  return a < 0 || b < 0 || c < 0 ? chunk : chunk.slice(0, a) + FADE_ONE + ONE + chunk.slice(c);
}
// r4-fast2x: 5 אורות מקומיים קבועים בכל תוכנית (פנסי הרכב והמסוק, שתי ניידות, אש) — כי מספר האורות הוא חלק ממפתח התוכנית, והוספת אור
// באמצע משחק הייתה מקמפלת הכול מחדש. כמעט תמיד הם כבויים (עוצמה 0), ובכל זאת כל פיקסל מואר בעולם חישב את כולם: ~רבע ממחיר החזיתות.
// כאן: אור שהצבע שלו אפס — מדולג (תנאי על uniform, זהה לכל הפיקסלים), ואור שהפיקסל מחוץ לטווח שלו — בלי ה-BRDF. שניהם תרמו אפס
// בדיוק. מספר האורות והתוכניות לא משתנה. ‏?lskip=0 — כמו קודם
function patchLocal(chunk) {
  let s = chunk;
  for (const k of ['point', 'spot']) {
    const get = `${k}Light = ${k}Lights[ i ];`, a = s.indexOf(get), b = s.indexOf('RE_Direct( directLight,', a), e = s.indexOf(';', b) + 1, end = s.indexOf('#pragma unroll_loop_end', a);
    if (a < 0 || b < 0 || !(e < end)) return chunk;
    s = s.slice(0, a) + get + `\n\t\tif ( ${k}Light.color.r + ${k}Light.color.g + ${k}Light.color.b > 0.0 ) {` + s.slice(a + get.length, b) + 'if ( directLight.visible ) { ' + s.slice(b, e) + ' }\n\t\t}' + s.slice(e);
  }
  return s;
}
const CASCADE_LAYER = 10; // עד 12 (שלוש שכבות). פנים של מבנה לא משתמשים במספרים האלה
// עדכון מדורג של השכבות (r3-perf-gpu, ‏high): השכבה הקרובה (עד ~63 מ') — בכל פריים; שתי הרחוקות (63–308 מ', 308–1400 מ')
// — לסירוגין, אחת בכל פריים. בפריים שבו שכבה לא מצוירת גם המטריצה שלה לא זזה (three מעדכן את shadow.matrix רק כשהוא
// מצייר את המפה), כך שהמפה והמטריצה תמיד תואמות — צל של בניין במקום המדויק, צל של רכב רחוק מאחר בפריים אחד (בשכבה של
// טקסל ~0.15–0.7 מ'). קפיצה / סיבוב מהיר של המצלמה (יותר מ-STAG.move מ' או STAG.turn מעלות מאז הציור של השכבה) — מציירים
// מיד, כדי שהקופסה הישנה לא "תחסר" בשולי התמונה. ‏?shstag=0 — כל השכבות בכל פריים (השוואה).
const STAG = { move: 6, turn: 2.5 };
// מפת הצל היא עומק בלבד (r4-fast2x). three יוצר לכל מפה גם מאגר צבע RGBA8 בגודל שלה, מנקה אותו ומריץ עליו שיידר שאורז את העומק
// לצבע — ואף אחד לא קורא אותו (הדגימה היא מ-depthTexture). בכרטיס משולב זה זיכרון משותף: 16 מ"ב כתיבה לכל ציור של מפה ב-2048.
// כאן: אותה מפה בדיוק, אבל drawBuffers = NONE (הכרטיס מצייר עומק בלבד), והמאגר שחייבים לצרף — בית אחד לפיקסל. ‏?shcolor=1 — כמו קודם
// (r7-fast) 16 ביט לטקסל ולא 32: חצי מהזיכרון שהכרטיס כותב, פורס וקורא בכל ציור של מפה (בכרטיס משולב זה הזיכרון של המחשב). המרחק שהמפה
// מכסה עד 6 ק"מ, כלומר מדרגה של עד 9 ס"מ, וההטיה הקבועה היא 1.2 מ'. ‏?shd16=0 — כמו קודם
const D16 = typeof location === 'undefined' || !/[?&]shd16=0\b/.test(location.search);
function depthMap(renderer, size, name) {
  const rev = !!(renderer.capabilities && renderer.capabilities.reversedDepthBuffer);
  const rt = new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  const d = rt.depthTexture = new THREE.DepthTexture(size, size, D16 ? THREE.UnsignedShortType : THREE.UnsignedIntType);
  d.name = name; rt.texture.name = name; d.format = THREE.DepthFormat;
  d.compareFunction = rev ? THREE.GreaterEqualCompare : THREE.LessEqualCompare;
  d.minFilter = d.magFilter = THREE.LinearFilter;
  return rt;
}
/** on — לכתוב גם צבע (להשוואה). three שומר את רשימת היעדים לכל מאגר ולא קובע אותה שוב, ולכן זה נשאר */
function writeColor(renderer, rt, on) {
  const gl = renderer.getContext(), was = renderer.getRenderTarget(), f = renderer.getActiveCubeFace(), m = renderer.getActiveMipmapLevel();
  renderer.setRenderTarget(rt); gl.drawBuffers([on ? gl.COLOR_ATTACHMENT0 : gl.NONE]); renderer.setRenderTarget(was, f, m);
}
const VEH_SHADOW = 45; // low: רכבים מטילים צל רק עד כאן מהמצלמה (גוף בלבד)
const LIGHT_FAR = 6000, LIGHT_MARGIN = 400, SHADOW_BIAS = -0.0002;
// קופסה הדוקה (tight): הגובה המוחלט המרבי של מטיל צל (מגדלי מרכז העסקים על הקרקע: ~240 מ'), ריפוד בעומק (המצלמה
// זזה בין ציורי המפה; ב-low המפה מצוירת כל פריים שני), ורצפה למרווח
export const TIGHT = { top: 260, below: 30, pad: 30, minMargin: 80 };
const BIAS_M = -SHADOW_BIAS * (LIGHT_FAR - 1); // ההטיה במטרים: הגג (1.2 מ')
// לפי גודל הטקסל של כל שכבה: עם 1.2 מ' קבועים, מה שנמוך ממטר מעל הכביש (פגוש, ארגז של טנדר) לא הטיל צל, או הטיל פסים
const biasM = (tx) => Math.min(BIAS_M, Math.max(BIAS_MIN, tx * BIAS_TX)), BIAS_MIN = 0.06, BIAS_TX = 1.5;
const _ls = new CSMFrustum({ webGL: true });
const _orient = new THREE.Matrix4(), _orientInv = new THREE.Matrix4(), _toLight = new THREE.Matrix4();
const _origin = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const CASCADE_BITS = (1 << CASCADE_LAYER) | (1 << (CASCADE_LAYER + 1)) | (1 << (CASCADE_LAYER + 2));
const _view = new THREE.PerspectiveCamera(), _vp = new THREE.Matrix4(), _vf = new THREE.Frustum();
const _vfs = [new THREE.Frustum(), new THREE.Frustum(), new THREE.Frustum()]; // לכל שכבה (cull בכמה שכבות)
// יציבות הצל (מכונה 50). ‏CSM נועל את מרכז המפה לטקסלים ברשת שיוצאת מראשית העולם — ק"מ מהשחקן: כל תזוזה של השמש
// (0.005° בפריים) הזיזה שם את הרשת ביותר מטקסל, וכל קצוות הצל ריצדו בכל פריים. ובנוסף גודל הקופסה השתנה עם ה-fov (שגדל עם
// המהירות). כאן: (א) הכיוון מתקדם במדרגות קטנות (STEP — פחות מטקסל), (ב) בכל מדרגה הרשת נשארת צמודה לנקודה שלפני המצלמה
// (phase), (ג) גודל הקופסה קבוע במדרגות (SIZE_Q) — וב-low הוא נגזר מטווח הדעיכה, לא מה-fov.
const STEP_DEG = 0.1, STEP_MIN = 0.02, SIZE_Q = 16, REF = 25;
const _p = new THREE.Vector3(), _f = new THREE.Vector3();
const _c = new THREE.Vector3();
const LIT = (m) => m && !m.userData.tcInside /* חומר של פנים בלבד: בלי צללי שמש, ובלי הידור שני כשהסריקה מוצאת אותו */ && (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial);

// dbg (‏?shtight=…, לבדיקות): '0' — בלי הקופסה ההדוקה בכלל · 'nocull' — בלי בדיקת המטילים · 'nofar' — בלי קיצור העומק
export function createShadows({ scene, camera, renderer, dbg = '', pcf4 = true, stagger = true, depthOnly = true, skipLocal = true }) {
  let pcf4On = pcf4;
  const C = THREE.ShaderChunk;
  const savedChunks = { begin: C.lights_fragment_begin, pars: C.lights_pars_begin, shadow: C.shadowmap_pars_fragment };
  C.shadowmap_pars_fragment = patchPcf(C.shadowmap_pars_fragment);
  let csm = null;
  let q = null;
  const setup = new Map(); // material → { obc, key, definesHad }
  const dir = new THREE.Vector3(0, -1, 0);
  let gen = 0; // מתחלף בכל build — הסריקה מחשבת מחדש את ביטי השכבות
  let ranges = []; // [near, far] במטרים לכל שכבה
  const casters = []; // מטילי הצל (נאסף בכל סריקה של הסצנה) — לבדיקה בכל ציור של המפה (tight)
  let shStats = { casters: 0, culled: 0 };
  let cullPending = false;
  let stagFrame = 0;
  const stagOff = !stagger;
  const stagPos = [new THREE.Vector3(1e9, 0, 0), new THREE.Vector3(1e9, 0, 0), new THREE.Vector3(1e9, 0, 0)];
  const stagDir = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const _cd = new THREE.Vector3();
  const stagCos = Math.cos(STAG.turn * Math.PI / 180);
  function staggerCascades() {
    const L = csm.lights;
    if (!q.stagger || stagOff || L.length < 2) { for (const l of L) l.shadow.autoUpdate = true; return; }
    stagFrame++;
    camera.getWorldDirection(_cd);
    for (let i = 0; i < L.length; i++) {
      // r4-fast2x: השלישית (308–1400 מ') — כל פריים רביעי; אף פריים לא מצייר את שתי הרחוקות יחד
      const due = i === 0 || (i === 1 ? (stagFrame & 1) === 0 : (stagFrame & 3) === 1)
        || camera.position.distanceToSquared(stagPos[i]) > STAG.move * STAG.move || _cd.dot(stagDir[i]) < stagCos;
      L[i].shadow.autoUpdate = due;
      if (due) { stagPos[i].copy(camera.position); stagDir[i].copy(_cd); }
    }
  }
  const prevBeforeRender = scene.onBeforeRender;
  scene.onBeforeRender = function (r, sc, cam, rt) {
    if (prevBeforeRender) prevBeforeRender.call(this, r, sc, cam, rt);
    if (cullPending) { cullPending = false; if (csm && q && (q.tight || q.cull)) cullCasters(); }
  };

  function patchDefault(cascades) {
    // ברירת מחדל לחומרים שעוד לא נסרקו: USE_CSM עם השכבה האחרונה בלבד (המדים ריקים → linearDepth אינסופי)
    C.lights_pars_begin = `#ifndef USE_CSM\n#define USE_CSM 1\n#define CSM_CASCADES ${cascades}\n#endif\n` + csmParsChunk;
  }
  let csmParsChunk = '';

  // restored — אחרי שחזור הקשר WebGL: מפות הצל הישנות כבר לא קיימות (לא משחררים, רק מסירים)
  function build(level, restored = false) {
    q = SHADOW_Q[level] || SHADOW_Q.high;
    cullPending = false;
    if (csm) disposeCsm(restored);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    csm = new CSM({
      camera, parent: scene, cascades: q.cascades, maxFar: q.far, mode: 'custom', shadowMapSize: q.size,
      lightDirection: dir, lightIntensity: 3, lightNear: 1, lightFar: LIGHT_FAR, lightMargin: LIGHT_MARGIN, shadowBias: SHADOW_BIAS,
      customSplitsCallback: (n, near, far, target) => { for (const s of q.splits) target.push(s); },
    });
    csm.fade = q.cascades > 1;
    gridOk = false;
    for (const p of stagPos) p.set(1e9, 0, 0);
    // עומק הפוך: CSM בונה את ה-frustum הראשי מ-NDC של WebGL (‏z ‏-1..1); בעומק הפוך הקרוב = 1 והרחוק = 0
    if (renderer.capabilities && renderer.capabilities.reversedDepthBuffer && csm.mainFrustum) { csm.mainFrustum.zNear = 1; csm.mainFrustum.zFar = 0; }
    // סבב 3 (דוח ה-GPU): ב-CSM_FADE ‏margin = 0.25·edge² — בשכבה הראשונה edge=0 → ‏dist/0 (‏Inf, ו-0/0 = NaN על הקצה).
    // NaN בפיקסל אחד נמרח ב-bloom על כל המסך ("מסך שחור"). מגנים על החלוקה.
    C.lights_fragment_begin = C.lights_fragment_begin.replace('clamp( dist / margin, 0.0, 1.0 )', 'clamp( dist / max( margin, 1e-6 ), 0.0, 1.0 )');
    if (dbg !== 'fade3') C.lights_fragment_begin = patchFade(C.lights_fragment_begin);
    if (skipLocal) C.lights_fragment_begin = patchLocal(C.lights_fragment_begin);
    csmParsChunk = C.lights_pars_begin;
    patchDefault(q.cascades);
    gen++;
    ranges = q.splits.map((sp, i) => [(i ? q.splits[i - 1] : 0) * q.far * 0.8, sp * q.far * 1.2]);
    csm.lights.forEach((l, i) => l.shadow.camera.layers.set(CASCADE_LAYER + i));
    for (const l of csm.lights) {
      l.shadow.radius = q.radius;
      l.shadow.normalBias = 0.04;
      l.shadow.blurSamples = 8;
      l.name = 'tc-sun-csm';
      // עומק הפוך (סבב 3): three מסמן את מצלמת הצל רק בזמן הציור, אבל CSM מחשב את מטריצת ההטלה שלה לפני כן
      // (ב-updateFrustums) — בלי זה מפת הצל הפוכה, ואין צללים בכלל
      l.shadow.camera._reversedDepth = !!(renderer.capabilities && renderer.capabilities.reversedDepthBuffer);
    }
    if (depthOnly) csm.lights.forEach((l, i) => { const s = Math.min(q.size, renderer.capabilities.maxTextureSize); l.shadow.map = depthMap(renderer, s, 'tc-shadow-' + i); l.shadow.camera.updateProjectionMatrix(); writeColor(renderer, l.shadow.map, false); });
    // כל החומרים שהוגדרו — מחדש עם מספר השכבות החדש
    const old = [...setup.entries()];
    setup.clear();
    for (const [m, e] of old) setupMaterial(m, e);
    csm.updateFrustums();
    syncUniforms();
  }

  // המדים של CSM משותפים לכל החומרים ובאורך קבוע (3): three שומר לכל חומר תוכנית לכל מספר שכבות, ובחזרה
  // לרמה קודמת משתמש בתוכנית הישנה עם המדים האחרונים — מערך קצר מדי היה מפיל את הציור.
  const shared = {
    CSM_cascades: { value: [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()] },
    cameraNear: { value: 0.4 },
    shadowFar: { value: 1000 },
  };
  function syncUniforms() {
    if (!csm) return;
    const arr = shared.CSM_cascades.value;
    for (let i = 0; i < 3; i++) {
      const a = csm.breaks[i] != null ? csm.breaks[i] : 1;
      const b = i > 0 ? (csm.breaks[i - 1] != null ? csm.breaks[i - 1] : 1) : 0;
      arr[i].set(b, a);
    }
    shared.cameraNear.value = camera.near;
    shared.shadowFar.value = Math.min(camera.far, csm.maxFar);
  }

  // r4-stall-drive: חומר ששוחרר (רכב שיצא מהתנועה) יוצא מהרשימות. קודם setup ו-csm.shaders החזיקו כל חומר שאי פעם צויר —
  // ‎4 חומרים לכל רכב, ~11 מ"ב לכל 20 קפיצות — והחלפת איכות עברה על כולם. ההגדרה המקורית נשמרת ב-WeakMap: חומר שמצויר
  // שוב אחרי dispose מוגדר ממנה, ולא עוטפים את onBeforeCompile פעמיים
  const gone = new WeakMap(), watched = new WeakSet();
  const onMatDispose = (ev) => {
    const m = ev.target, e = setup.get(m);
    if (!e) return;
    setup.delete(m); gone.set(m, e);
    if (csm) csm.shaders.delete(m);
  };
  function setupMaterial(mat, original) {
    if (setup.has(mat)) return;
    if (!original && gone.has(mat)) { original = gone.get(mat); gone.delete(mat); }
    if (!watched.has(mat)) { watched.add(mat); mat.addEventListener('dispose', onMatDispose); }
    const prev = original ? original.obc : mat.onBeforeCompile;
    const entry = original || { obc: prev, had: mat.defines ? { ...mat.defines } : null };
    mat.defines = mat.defines || {};
    mat.defines.USE_CSM = 1;
    mat.defines.CSM_CASCADES = csm.cascades;
    if (csm.fade) mat.defines.CSM_FADE = ''; else delete mat.defines.CSM_FADE;
    if (q && q.pcf4 && pcf4On) mat.defines.TC_PCF4 = ''; else delete mat.defines.TC_PCF4;
    mat.onBeforeCompile = function (shader, r) {
      if (typeof prev === 'function' && prev !== THREE.Material.prototype.onBeforeCompile) prev.call(this, shader, r);
      shader.uniforms.CSM_cascades = shared.CSM_cascades;
      shader.uniforms.cameraNear = shared.cameraNear;
      shader.uniforms.shadowFar = shared.shadowFar;
    };
    // ב-csm.shaders רק null: כך CSM לא נוגע במדים (רק מחליף CSM_FADE לפי הצורך)
    csm.shaders.set(mat, null);
    setup.set(mat, entry);
    mat.needsUpdate = true;
  }

  function scan(root) {
    if (!csm) return 0;
    scanN = 0;
    if (root === scene) { walk.reset(); casters.length = 0; root.traverse(scanScene); } else root.traverse(scanPart);
    return scanN;
  }
  // תוך כדי משחק: אותה סריקה של הסצנה, בחתיכות (shared/scene_walk.js). הרשימה של המטילים מתחלפת רק בסוף מעבר שלם
  let scanN = 0;
  const nextCasters = [];
  const walk = createSceneWalk((o) => scanOne(o, nextCasters, true), () => {
    casters.length = 0;
    for (let i = 0; i < nextCasters.length; i++) casters.push(nextCasters[i]);
    nextCasters.length = 0;
  });
  function scanLive(deadline) {
    if (!csm) return false;
    if (!walk.running) nextCasters.length = 0;
    return walk.step(scene, deadline);
  }
  function scanScene(o) { scanOne(o, casters, true); }
  function scanPart(o) { scanOne(o, casters, false); if (walk.running && o.castShadow && o.userData.tcShadowMask) nextCasters.push(o); }
  function scanOne(o, list, whole) {
      if (!o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      let lit = false;
      for (const m of mats) if (LIT(m)) { lit = true; if (!setup.has(m)) { setupMaterial(m); scanN++; } }
      if (lit && o.userData.shadow !== false && !o.userData.tcShadowSet) {
        o.userData.tcShadowSet = true;
        o.receiveShadow = true;
        const transp = mats.every((m) => m.transparent && m.opacity < 0.6);
        if (!transp) o.castShadow = true;
      }
      if (o.castShadow && o.userData.tcShadowGen !== gen) {
        o.userData.tcShadowGen = gen;
        const mx = o.userData.shadowMaxDist, mn = o.userData.shadowMinDist;
        let mask = 0;
        for (let i = 0; i < 3; i++) {
          const r = ranges[i];
          const ok = r && (mx == null || r[0] < mx) && (mn == null || r[1] > mn);
          if (ok) { o.layers.enable(CASCADE_LAYER + i); mask |= 1 << (CASCADE_LAYER + i); } else o.layers.disable(CASCADE_LAYER + i);
        }
        // רכבים ב-low (סבב 4, m01: 29 קריאות צל ברכבים בנקודה אחת): כל רכב הטיל צל ב-4–5 רשתות (גוף, זכוכית, פרטים,
        // גלגלים). ב-low — רק הגוף (הילד הראשון של vehicle-N ב-vehicles), ורק עד VEH_SHADOW מ' מהמצלמה (cullCasters)
        o.userData.tcShadowNear = 0;
        // השכבה הרחוקה של התנועה (traffic-far: רכבים מעבר ל-55 מ', קרונות, אוניות) — ב-low בלי צל, כמו רכב מלא מעבר ל-45 מ'
        if (q && q.tight && o.name === 'traffic-far') { for (let i = 0; i < 3; i++) o.layers.disable(CASCADE_LAYER + i); mask = 0; }
        if (q && q.tight && o.parent && /^vehicle-/.test(o.parent.name) && o.parent.parent && o.parent.parent.name === 'vehicles') {
          if (o !== o.parent.children[0]) {
            for (let i = 0; i < 3; i++) o.layers.disable(CASCADE_LAYER + i);
            mask = 0;
          } else o.userData.tcShadowNear = VEH_SHADOW;
        }
        o.userData.tcShadowMask = mask; // השכבות המותרות (לפי הרמזים) — הבדיקה לכל ציור רק מכבה מתוכן
        if (!whole) list.push(o);
      }
      if (whole && o.castShadow && o.userData.tcShadowMask) list.push(o);
  }

  // הכדור החוסם בעולם של מטיל (o.tcSh; null — אין מה לצייר). r4-stall-gc: נשמר ומחושב שוב רק כשהמטריצה, המופעים או
  // הגאומטריה השתנו — רוב המטילים (בניינים, עצים, רכבים חונים) עומדים, ועד עכשיו כולם חושבו בכל ציור של המפה
  function instSphere(o, g, e) {
    const a = o.instanceMatrix.array, n = o.count, c = g.boundingSphere.center, cx = c.x, cy = c.y, cz = c.z;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = 0, j = 0; i < n; i++, j += 16) {
      const x = a[j] * cx + a[j + 4] * cy + a[j + 8] * cz + a[j + 12], y = a[j + 1] * cx + a[j + 5] * cy + a[j + 9] * cz + a[j + 13], z = a[j + 2] * cx + a[j + 6] * cy + a[j + 10] * cz + a[j + 14];
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, mz = (z0 + z1) / 2, rg = g.boundingSphere.radius;
    let r = 0;
    for (let i = 0, j = 0; i < n; i++, j += 16) {
      const x = a[j] * cx + a[j + 4] * cy + a[j + 8] * cz + a[j + 12] - mx, y = a[j + 1] * cx + a[j + 5] * cy + a[j + 9] * cz + a[j + 13] - my, z = a[j + 2] * cx + a[j + 6] * cy + a[j + 10] * cz + a[j + 14] - mz;
      const s = Math.max(a[j] * a[j] + a[j + 1] * a[j + 1] + a[j + 2] * a[j + 2], a[j + 4] * a[j + 4] + a[j + 5] * a[j + 5] + a[j + 6] * a[j + 6], a[j + 8] * a[j + 8] + a[j + 9] * a[j + 9] + a[j + 10] * a[j + 10]);
      const d = Math.sqrt(x * x + y * y + z * z) + rg * Math.sqrt(s);
      if (d > r) r = d;
    }
    e.lx = mx; e.ly = my; e.lz = mz; e.lr = r;
  }
  function worldSphere(o) {
    const g = o.geometry;
    if (!g) return null;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const isI = o.isInstancedMesh === true;
    if (isI && o.count === 0) return null;
    const bs = g.boundingSphere, m = o.matrixWorld.elements;
    let e = o.tcSh;
    if (e === undefined) e = o.tcSh = { m: new Float64Array(12).fill(NaN), g: null, bs: null, br: 0, ver: -1, count: -1, lx: 0, ly: 0, lz: 0, lr: 0, x: 0, y: 0, z: 0, r: 0 };
    let ch = false;
    if (e.g !== g || e.bs !== bs || e.br !== bs.radius) { e.g = g; e.bs = bs; e.br = bs.radius; e.ver = -1; ch = true; }
    if (isI) {
      const v = o.instanceMatrix.version;
      if (e.ver !== v || e.count !== o.count) { e.ver = v; e.count = o.count; instSphere(o, g, e); ch = true; }
    } else if (ch) { e.lx = bs.center.x; e.ly = bs.center.y; e.lz = bs.center.z; e.lr = bs.radius; }
    const w = e.m;
    if (ch || w[9] !== m[12] || w[10] !== m[13] || w[11] !== m[14] || w[0] !== m[0] || w[1] !== m[1] || w[2] !== m[2] || w[3] !== m[4] || w[4] !== m[5] || w[5] !== m[6] || w[6] !== m[8] || w[7] !== m[9] || w[8] !== m[10]) {
      w[0] = m[0]; w[1] = m[1]; w[2] = m[2]; w[3] = m[4]; w[4] = m[5]; w[5] = m[6]; w[6] = m[8]; w[7] = m[9]; w[8] = m[10]; w[9] = m[12]; w[10] = m[13]; w[11] = m[14];
      e.x = m[0] * e.lx + m[4] * e.ly + m[8] * e.lz + m[12];
      e.y = m[1] * e.lx + m[5] * e.ly + m[9] * e.lz + m[13];
      e.z = m[2] * e.lx + m[6] * e.ly + m[10] * e.lz + m[14];
      const r = e.lr * Math.sqrt(Math.max(m[0] * m[0] + m[1] * m[1] + m[2] * m[2], m[4] * m[4] + m[5] * m[5] + m[6] * m[6], m[8] * m[8] + m[9] * m[9] + m[10] * m[10]));
      // תנועה מאז הציור הקודם (matrixWorld של הפריים הקודם), שלד (הכדור של תנוחת הבסיס)
      e.r = (o.isSkinnedMesh ? r * 1.5 : r) + 2;
    }
    return e;
  }

  // מי מטיל צל לתוך מה שרואים (tight): הכדור, נמתח לאורך קרן האור עד הקרקע, מול חרוט הראייה עד סוף השכבה
  // r3-perf-gpu (high, ‏cull): אותה בדיקה לכל שכבה בנפרד — חרוט הראייה רק בטווח של השכבה (מ-ranges[i][0] עד [1]); המטיל מקבל
  // את הביט של שכבה רק אם "הצל" שלו נוגע בקטע שלה. בלי זה כל עץ/בניין במרחק עד 1.4 ק"מ צויר בכל אחת משלוש המפות,
  // גם כשהצל שלו נופל מחוץ לתמונה. אותם צללים בדיוק (מה שנחתך — לא נראה בשכבה הזו ממילא).
  function cullCasters() {
    const nC = q.cascades;
    _view.fov = camera.fov; _view.aspect = camera.aspect; _view.zoom = camera.zoom;
    for (let i = 0; i < nC; i++) {
      _view.near = nC > 1 ? Math.max(camera.near, ranges[i][0]) : camera.near; _view.far = ranges[i][1];
      _view.updateProjectionMatrix();
      _vp.multiplyMatrices(_view.projectionMatrix, camera.matrixWorldInverse);
      _vfs[i].setFromProjectionMatrix(_vp);
    }
    const sinE = Math.max(0.05, -dir.y);
    const yLow = camera.position.y - TIGHT.below;
    const ddx = dir.x, ddy = dir.y, ddz = dir.z, cpx = camera.position.x, cpy = camera.position.y, cpz = camera.position.z;
    let culled = 0;
    for (let k = 0; k < casters.length; k++) {
      const o = casters[k];
      if (o.visible === false) { culled++; continue; } // לא מצויר בשום מעבר
      // r4-fast2x: השטח לא מטיל צל כשהשמש גבוהה מהשיפוע שלו (~40°); הנהג — בתוך צל הרכב
      if ((sinE > 0.66 && o.name.startsWith('terrain')) || (out.driving && o.name === 'yosef')) { culled++; o.layers.mask &= ~CASCADE_BITS; continue; }
      const allowed = o.userData.tcShadowMask | 0;
      let on = 0;
      const near = o.userData.tcShadowNear;
      const c = allowed ? worldSphere(o) : null;
      if (c !== null && !(near && (cpx - c.x) * (cpx - c.x) + (cpy - c.y) * (cpy - c.y) + (cpz - c.z) * (cpz - c.z) > near * near)) {
        const r = c.r;
        const L = Math.min(LIGHT_FAR, Math.max(0, c.y + r - yLow) / sinE);
        for (let ci = 0; ci < nC; ci++) {
          const bit = 1 << (CASCADE_LAYER + ci);
          if (!(allowed & bit)) continue;
          const P = _vfs[ci].planes;
          let inside = true;
          for (let i = 0; i < 6; i++) {
            const n = P[i].normal;
            const da = n.x * c.x + n.y * c.y + n.z * c.z + P[i].constant;
            if (da < -r && da + L * (n.x * ddx + n.y * ddy + n.z * ddz) < -r) { inside = false; break; }
          }
          if (inside) on |= bit;
        }
        // שכבות שהמטיל לא שייך אליהן מראש (רמזים) — נשארות כבויות; שכבות שלא קיימות ברמה הזו — לא נוגעים
        on |= allowed & ~((1 << (CASCADE_LAYER + nC)) - (1 << CASCADE_LAYER)) & CASCADE_BITS;
      }
      if (!on) culled++;
      const want = (o.layers.mask & ~CASCADE_BITS) | on;
      if (o.layers.mask !== want) o.layers.mask = want;
    }
    shStats.casters = casters.length; shStats.culled = culled;
  }

  let enabled = true; // ?gpuprobe: בלי צל בכלל (גם הדגימה) — לשם המדידה בלבד
  // ‏?pcf=5 / ?gpuprobe: הדגימה הישנה של three גם ב-low (השוואה)
  function setPcf4(on) {
    if (pcf4On === !!on) return;
    pcf4On = !!on;
    for (const m of setup.keys()) {
      if (q && q.pcf4 && pcf4On) m.defines.TC_PCF4 = ''; else delete m.defines.TC_PCF4;
      m.needsUpdate = true;
    }
  }
  function update(lightDir, color, intensity) {
    if (!csm) return;
    dir.set(lightDir.x, lightDir.y, lightDir.z).normalize();
    const turned = stepDir();
    for (const l of csm.lights) {
      l.color.copy(color);
      l.intensity = intensity;
      // r4-stall-gc: castShadow קבוע. מספר אורות הצל הוא חלק ממפתח התוכנית של כל חומר מואר — קודם הוא כבה כשהאור כמעט אפס
      // (בין השמש לירח), וכל החומרים התקמפלו מחדש פעמיים בכל שקיעה ובכל זריחה. באור אפס רק לא מציירים את המפה (dark)
      l.castShadow = enabled;
    }
    const dark = !(intensity > 0.002);
    const tight = q.tight && dbg !== '0';
    if (tight && dbg !== 'nofar') {
      // המרווח לכיוון האור: מטיל בגובה top מעל המקבל הנמוך ביותר (קרקע המצלמה פחות below), לאורך הקרן
      const sinE = Math.max(0.05, -dir.y);
      const rel = TIGHT.top - (camera.position.y - TIGHT.below);
      csm.lightMargin = Math.min(LIGHT_MARGIN, Math.max(TIGHT.minMargin, rel / sinE));
    }
    csm.update();
    if (dbg !== '0') stabilize(turned);
    if (tight && dbg !== 'nofar') tighten();
    else for (const l of csm.lights) { const sc = l.shadow.camera; l.shadow.bias = -biasM((sc.right - sc.left) / q.size) / (sc.far - sc.near); }
    staggerCascades();
    if (dark) for (const l of csm.lights) { l.shadow.autoUpdate = false; l.shadow.needsUpdate = false; }
    // הבדיקה עצמה — בציור (onBeforeRender), כשהמופעים והמטריצות של הפריים כבר מעודכנים
    cullPending = dbg !== 'nocull' && ((tight && q.cascades === 1) || !!q.cull);
  }

  // הכיוון שבשימוש: מתקדם רק כשהשמש זזה מדרגה (בשמש נמוכה הצל ארוך — מדרגה קטנה יותר)
  const used = new THREE.Vector3(0, 0, 0);
  function stepDir() {
    const st = Math.max(STEP_MIN, STEP_DEG * Math.abs(dir.y)) * Math.PI / 180;
    if (dbg !== '0' && used.distanceToSquared(dir) < st * st) { dir.copy(used); csm.lightDirection.copy(used); return false; }
    used.copy(dir); csm.lightDirection.copy(used);
    return true;
  }

  const grid = [0, 1, 2].map(() => ({ x: 0, y: 0, w: 0 })); // לכל שכבה: ההיסט של רשת הטקסלים במרחב האור, ורוחב הקופסה
  const oldInv = new THREE.Matrix4();
  let gridOk = false;
  const mod = (v, t) => v - Math.floor(v / t) * t;
  // רוחב הקופסה במדרגות: עולה כשצריך, יורד רק אחרי שהצורך קטן ביותר ממדרגה
  function stepSize(need, cur, q0) {
    const w = Math.ceil(need / q0) * q0;
    return !cur || w > cur || w < cur - q0 ? w : cur;
  }
  function stabilize(turned) {
    oldInv.copy(_orientInv);
    if (turned || !gridOk) { _orient.lookAt(_origin, csm.lightDirection, _up); _orientInv.copy(_orient).invert(); }
    _toLight.multiplyMatrices(_orientInv, camera.matrixWorld);
    camera.getWorldDirection(_f);
    _p.copy(camera.position).addScaledVector(_f, REF); // כאן הצללים לא זזים כשהרשת מתחלפת
    for (let i = 0; i < csm.frustums.length; i++) {
      const l = csm.lights[i], sc = l.shadow.camera, g = grid[i], F = csm.frustums[i].vertices;
      let need, ahead = 0;
      if (q.tight) {
        // הנפח שבאמת מקבל צל: גזרה ברדיוס R (סוף הדעיכה) בתוך חרוט הראייה — כדור אחד מכסה אותה בכל כיוון מבט
        const R = q.far * FADE1.to, c = F.far[0];
        const cosA = -c.z / c.length(), sinA = Math.sqrt(1 - cosA * cosA);
        ahead = R * 0.57;
        need = 2 * Math.max(ahead, Math.hypot(R * cosA - ahead, R * sinA));
      } else {
        need = Math.max(F.far[0].distanceTo(F.far[2]), F.far[0].distanceTo(F.near[2]));
        if (csm.fade) { const f = Math.max(camera.far, csm.maxFar) - camera.near; const d = F.far[0].z / f; need += 0.25 * d * d * f; }
      }
      const w = stepSize(need, gridOk ? g.w : 0, q.tight ? SIZE_Q : Math.pow(2, Math.floor(Math.log2(need))) / 8);
      const tx = w / q.size;
      if (!gridOk) { g.x = g.y = 0; } else if (turned || w !== g.w) {
        const t0 = g.w / q.size;
        _c.copy(_p).applyMatrix4(oldInv);
        const fx = mod(_c.x - g.x, t0) / t0, fy = mod(_c.y - g.y, t0) / t0;
        _c.copy(_p).applyMatrix4(_orientInv);
        g.x = mod(_c.x - fx * tx, tx); g.y = mod(_c.y - fy * tx, tx);
      }
      g.w = w;
      if (sc.right !== w / 2) { sc.left = sc.bottom = -w / 2; sc.right = sc.top = w / 2; sc.updateProjectionMatrix(); }
      if (q.tight) {
        _c.copy(camera.position).addScaledVector(_f, ahead).applyMatrix4(_orientInv);
        _c.z += w / 2 + csm.lightMargin;
      } else {
        csm.frustums[i].toSpace(_toLight, _ls);
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z1 = -Infinity;
        for (let j = 0; j < 8; j++) {
          const v = j < 4 ? _ls.vertices.near[j] : _ls.vertices.far[j - 4];
          if (v.x < x0) x0 = v.x; if (v.x > x1) x1 = v.x;
          if (v.y < y0) y0 = v.y; if (v.y > y1) y1 = v.y;
          if (v.z > z1) z1 = v.z;
        }
        _c.set((x0 + x1) / 2, (y0 + y1) / 2, z1 + csm.lightMargin);
      }
      _c.x = Math.floor((_c.x - g.x) / tx) * tx + g.x;
      _c.y = Math.floor((_c.y - g.y) / tx) * tx + g.y;
      _c.applyMatrix4(_orient);
      l.position.copy(_c);
      l.target.position.copy(_c).add(csm.lightDirection);
    }
    gridOk = true;
  }

  // עומק מצלמת הצל (tight): המרווח מעל הקופסה + הקופסה עצמה + ריפוד
  function tighten() {
    for (let i = 0; i < csm.frustums.length; i++) {
      const l = csm.lights[i], sc = l.shadow.camera;
      const far = Math.min(LIGHT_FAR, csm.lightMargin + (sc.right - sc.left) + TIGHT.pad);
      if (Math.abs(sc.far - far) > 0.5) { sc.far = far; sc.updateProjectionMatrix(); }
      l.shadow.bias = -biasM((sc.right - sc.left) / q.size) / (sc.far - sc.near);
    }
  }

  function updateFrustums() { if (csm) { csm.updateFrustums(); syncUniforms(); } }

  function disposeCsm(restored = false) {
    if (!csm) return;
    if (!restored) for (const l of csm.lights) { l.dispose && l.dispose(); if (l.shadow && l.shadow.map) l.shadow.map.dispose(); }
    csm.remove();
    csm = null;
  }

  function dispose() {
    disposeCsm();
    scene.onBeforeRender = prevBeforeRender;
    C.lights_fragment_begin = savedChunks.begin;
    C.lights_pars_begin = savedChunks.pars;
    C.shadowmap_pars_fragment = savedChunks.shadow;
    for (const [m, e] of setup) {
      m.onBeforeCompile = e.obc;
      if (e.had) m.defines = e.had; else { delete m.defines.USE_CSM; delete m.defines.CSM_CASCADES; delete m.defines.CSM_FADE; delete m.defines.TC_PCF4; }
      m.needsUpdate = true;
    }
    setup.clear();
  }

  const out = {
    driving: false,
    build, scan, scanLive, update, updateFrustums, dispose,
    setPcf4,
    depthTarget() { if (!depthOnly) return null; const rt = depthMap(renderer, 4, 'tc-shadow-warm'); writeColor(renderer, rt, false); return rt; }, // מאגר קטן כמו מפת הצל (precompile.js · warmDepth)
    setColor(on) { if (csm && depthOnly) for (const l of csm.lights) if (l.shadow.map) writeColor(renderer, l.shadow.map, on); }, // ‏?gpuprobe
    setEnabled(on) { enabled = !!on; if (csm) for (const l of csm.lights) l.castShadow = enabled; },
    get csm() { return csm; },
    get level() { return q; },
    count: () => setup.size,
    casterStats: () => ({ ...shStats }),
    // וריאנטים של חומר (variants.js): המצב של חומר לפני CSM, והגדרה של עותק חדש
    entryOf: (m) => setup.get(m) || null,
    adopt(m) { if (csm && LIT(m)) setupMaterial(m); },
  };
  return out;
}
