// ציור ואווירה — השמיים: Sky של three.js (מודל Preetham, כולל העננים שלו) ועליו:
// דמדומים (כתום → סגול), שמיים של לילה (כחול כהה, כוכבים, זוהר העיר באופק), הירח, כיסוי עננים בגשם,
// ואובך באופק שמתמזג בדיוק עם הערפל של הסצנה (אותה פונקציה — atmo.js), כך שאין "תפר" בין הים הרחוק לשמיים.
// שני חומרים על אותם מדים: לתצוגה, ולמפת הסביבה (PMREM) — בלי דיסקת השמש, ומתחת לאופק צבע קרקע כהה.
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { ATMO_GLSL, atmoUniforms } from './atmo.js';

const EXTRA_PARS = /* glsl */`
uniform float uSkyScale;
uniform float uNightMix;
uniform float uTwilight;
uniform float uStars;
uniform float uOvercast;
uniform float uHaze;
uniform float uFlash;
uniform vec3 uMoonDir;
uniform vec3 uMoonColor;
uniform vec3 uNightZenith;
uniform vec3 uNightHorizon;
uniform vec3 uTwiLow;
uniform vec3 uTwiHigh;
uniform vec3 uOvercastColor;
uniform vec3 uCityGlow;
uniform vec3 uFogColor;
uniform vec3 uGroundColor;
uniform vec3 uNightCloud;
uniform vec3 atmoSunDir;
uniform vec3 atmoSunColor;
uniform vec4 atmoParams;
${ATMO_GLSL}
float tcHash( vec3 p ) {
	p = fract( p * 0.3183099 + 0.1 );
	p *= 17.0;
	return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) );
}
// השמיים של הלילה והדמדומים (מתווסף כשהשמש מתחת לאופק)
vec3 tcNightSky( vec3 dir ) {
	float up = clamp( dir.y, 0.0, 1.0 );
	vec3 col = mix( uNightHorizon, uNightZenith, pow( up, 0.45 ) );
	// זוהר העיר (אורות מלאכותיים) נמוך באופק
	col += uCityGlow * exp( - up * 9.0 );
	// דמדומים: פס חם צמוד לאופק לכיוון השמש, סגול מעליו
	vec3 sd = normalize( vec3( atmoSunDir.x, 0.0, atmoSunDir.z ) + 1e-4 );
	float toward = clamp( dot( normalize( vec3( dir.x, 0.0, dir.z ) + 1e-4 ), sd ) * 0.5 + 0.5, 0.0, 1.0 );
	float band = exp( - up * mix( 4.0, 9.0, 1.0 - toward ) );
	vec3 twi = mix( uTwiHigh, uTwiLow, pow( toward, 2.0 ) * exp( - up * 6.0 ) );
	col += uTwilight * twi * band * ( 0.45 + 0.55 * toward );
	// כוכבים
	if ( uStars > 0.001 && dir.y > 0.0 ) {
		vec3 q = dir * 380.0;
		vec3 cell = floor( q );
		float h = tcHash( cell );
		if ( h > 0.9965 ) {
			vec3 c = cell + 0.5 + ( vec3( tcHash( cell + 3.1 ), tcHash( cell + 7.7 ), tcHash( cell + 1.3 ) ) - 0.5 ) * 0.6;
			float d = length( q - c );
			float tw = 0.75 + 0.25 * sin( time * ( 1.5 + 4.0 * tcHash( cell + 5.0 ) ) + h * 50.0 );
			float b = smoothstep( 0.5, 0.0, d ) * ( h - 0.9965 ) / 0.0035;
			col += vec3( 0.75, 0.82, 1.0 ) * b * b * tw * uStars * 0.6 * smoothstep( 0.02, 0.25, dir.y );
		}
	}
	return col;
}
`;

// הירח והגשם — אחרי העננים
const EXTRA_FINAL = /* glsl */`
	vec3 tcCol = texColor * uSkyScale;
	// "ברך" רכה לבהירות: ההילה של השמש הנמוכה נשארת כתומה ולא נשרפת ללבן (שומרים על יחס הערוצים)
	#ifndef TC_ENV
	float tcSunDisc = sundisc;
	#else
	float tcSunDisc = 0.0;
	#endif
	float tcLum = max( max( tcCol.r, tcCol.g ), tcCol.b );
	if ( tcLum > 0.8 && tcSunDisc < 0.5 ) {
		float tcK = 0.8 + ( tcLum - 0.8 ) / ( 1.0 + ( tcLum - 0.8 ) * 0.5 );
		tcCol *= tcK / tcLum;
	}
	// הירח: דיסקה עם "ים" כהה ועטרה רכה
	float tcMd = dot( direction, normalize( uMoonDir ) );
	#ifndef TC_ENV
	float tcDisk = smoothstep( 0.99955, 0.99968, tcMd );
	vec2 tcMp = ( direction - normalize( uMoonDir ) * tcMd ).xz * 900.0;
	float tcMaria = 0.82 + 0.18 * sin( tcMp.x * 1.7 + 1.0 ) * sin( tcMp.y * 2.3 );
	tcCol += uMoonColor * tcDisk * 6.0 * tcMaria * uNightMix * ( 1.0 - uOvercast * 0.9 );
	#endif
	tcCol += uMoonColor * ( pow( max( tcMd, 0.0 ), 900.0 ) * 0.25 + pow( max( tcMd, 0.0 ), 60.0 ) * 0.03 ) * uNightMix * ( 1.0 - uOvercast * 0.7 );
	// כיסוי עננים (מעונן / גשם / סערה): השמיים מאפירים
	float tcUp = clamp( direction.y, 0.0, 1.0 );
	tcCol = mix( tcCol, uOvercastColor * ( 0.8 + 0.2 * tcUp ), uOvercast );
	// אובך באופק = צבע הערפל של הסצנה (אותה פונקציה), מתחת לאופק — מלא
	float tcHz = 1.0 - smoothstep( -0.015, uHaze, direction.y );
	tcCol = mix( tcCol, tcAtmoColor( direction, uFogColor ), tcHz );
	#ifdef TC_ENV
	// מפת הסביבה: מתחת לאופק — "קרקע" (ההחזרה מלמטה)
	tcCol = mix( tcCol, uGroundColor, smoothstep( 0.0, -0.12, direction.y ) );
	#endif
	tcCol += uFlash * vec3( 0.75, 0.8, 1.0 ) * ( 0.4 + 0.6 * tcUp );
	gl_FragColor = vec4( min( max( tcCol, vec3( 0.0 ) ), vec3( 6.0e4 ) ), 1.0 ); // בלי NaN/Inf (סבב 3)
`;

function buildFragment() {
  let f = Sky.SkyShader.fragmentShader;
  const must = (s) => { if (!f.includes(s)) throw new Error('Sky.js השתנה — לא נמצא: ' + s.slice(0, 40)); };
  const mainAt = 'void main() {';
  must(mainAt);
  f = f.replace(mainAt, EXTRA_PARS + '\n' + mainAt);
  // הלילה מתחת לעננים (העננים מסתירים כוכבים)
  const tex = 'vec3 texColor = ( Lin + L0 ) * 0.04 + sundiscColor + vec3( 0.0, 0.0003, 0.00075 );';
  must(tex);
  // שמי הלילה — רק כשהם נראים (ביום uNightMix = 0: ענף אחיד לכל הפיקסלים, בלי החישוב)
  f = f.replace(tex, tex + '\n\t\t\tif ( uNightMix > 0.0005 ) texColor += tcNightSky( direction ) * uNightMix / max( uSkyScale, 1e-3 );');
  // העננים (fbm): TC_FBM_OCT אוקטבות (ברירת מחדל 4 כמו Sky.js; ב-low — 3, ‏setQuality)
  const fbm = 'for ( int i = 0; i < 4; i ++ ) {';
  must(fbm);
  f = f.replace(fbm, 'for ( int i = 0; i < TC_FBM_OCT; i ++ ) {');
  f = '#ifndef TC_FBM_OCT\n#define TC_FBM_OCT 4\n#endif\n' + f;
  // העננים בלילה — מוארים מעט (הירח, אורות העיר)
  const cc = 'cloudColor *= max( dayFactor, 0.03 );';
  must(cc);
  f = f.replace(cc, cc + '\n\t\t\t\tcloudColor = max( cloudColor, uNightCloud * uNightMix / max( uSkyScale, 1e-3 ) );');
  // דיסקת השמש — לא במפת הסביבה (מונע "נקודה חמה" בהשתקפויות)
  const sd = 'float sundisc = clamp( ( cosTheta - sunAngularDiameterCos ) * 50000.0, 0.0, 1.0 ) * showSunDisc;';
  must(sd);
  // שמש קצת גדולה מהאמיתית (קריא במשחק), רכה בשוליים
  f = f.replace(sd, '#ifdef TC_ENV\n\t\t\tfloat sundisc = 0.0;\n\t\t\t#else\n\t\t\tfloat sundisc = smoothstep( 0.99990, 0.999945, cosTheta ) * showSunDisc;\n\t\t\t#endif');
  const out = 'gl_FragColor = vec4( texColor, 1.0 );';
  must(out);
  f = f.replace(out, EXTRA_FINAL);
  return f;
}

export function createSky() {
  const fragmentShader = buildFragment();
  const U = THREE.UniformsUtils.clone(Sky.SkyShader.uniforms);
  const c = (hex) => ({ value: new THREE.Color(hex) });
  Object.assign(U, {
    uSkyScale: { value: 0.55 },
    uNightMix: { value: 0 },
    uTwilight: { value: 0 },
    uStars: { value: 0 },
    uOvercast: { value: 0 },
    uHaze: { value: 0.12 },
    uFlash: { value: 0 },
    uMoonDir: { value: new THREE.Vector3(0, 1, 0) },
    uMoonColor: c(0xcfe3ff),
    uNightZenith: { value: new THREE.Color(0x0b1424).multiplyScalar(2.4) },
    uNightHorizon: { value: new THREE.Color(0x1c2a46).multiplyScalar(2.2) },
    uTwiLow: c(0xf08a5d),
    uTwiHigh: c(0x6b4c8a),
    uOvercastColor: c(0x8a96a0),
    uCityGlow: c(0x3a2a1c),
    uFogColor: c(0xbfe3f5),
    uGroundColor: c(0x3a3630),
    uNightCloud: c(0x1c2230),
    ...atmoUniforms(),
  });
  // העומק של השמיים — בדיוק על far (r6-gpu): Sky.js שם z = w, כלומר far בעומק רגיל אבל near בעומק הפוך (reversed-Z).
  // כך אפשר לצייר את השמיים אחרי כל האטומים (index.js, סדר הציור) — רק הפיקסלים שבאמת רואים בהם שמיים עוברים את
  // בדיקת העומק (early-Z), ולא כל המסך כמו קודם (השמיים צוירו ראשונים, והכול צויר מעליהם).
  const vz = 'gl_Position.z = gl_Position.w; // set z to camera.far';
  if (!Sky.SkyShader.vertexShader.includes(vz)) throw new Error('Sky.js השתנה — לא נמצא: ' + vz.slice(0, 30));
  const vertexShader = Sky.SkyShader.vertexShader.replace(vz, vz + '\n#ifdef USE_REVERSED_DEPTH_BUFFER\ngl_Position.z = 0.0;\n#endif');
  const make = (env) => new THREE.ShaderMaterial({
    name: env ? 'TcSkyEnv' : 'TcSky',
    uniforms: U,
    vertexShader,
    fragmentShader,
    defines: env ? { TC_ENV: 1 } : {},
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mesh = new THREE.Mesh(geo, make(false));
  mesh.name = 'tc-sky';
  mesh.scale.setScalar(2000);
  mesh.frustumCulled = false;
  // סדר הציור נקבע ב-index.js (אחרי כל האטומים); renderOrder נשאר לגיבוי (?ro=0 — הסדר הישן: ראשון)
  mesh.renderOrder = -1000;
  mesh.userData.shadow = false;
  const envMesh = new THREE.Mesh(geo, make(true));
  envMesh.scale.setScalar(100);
  envMesh.frustumCulled = false;
  return {
    mesh,
    envMesh,
    uniforms: U,
    // low (r6-gpu, ‏HD 620): עננים ב-3 אוקטבות — רבע מחישוב הרעש בכל פיקסל של שמיים (בגבעות ~חצי מסך)
    setQuality(level) {
      const oct = level === 'low' ? 3 : 4;
      for (const m of [mesh.material, envMesh.material]) {
        if ((m.defines.TC_FBM_OCT || 4) === oct) continue;
        if (oct === 4) delete m.defines.TC_FBM_OCT; else m.defines.TC_FBM_OCT = oct;
        m.needsUpdate = true;
      }
    },
    dispose() { geo.dispose(); mesh.material.dispose(); envMesh.material.dispose(); },
  };
}
