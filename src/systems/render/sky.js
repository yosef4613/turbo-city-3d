// ציור ואווירה — השמיים (סבב 4, r4-gfx-light: נכתבו מחדש). לא מודל פיזיקלי (Preetham יצא ירוק־עכור בזריחה ובשקיעה
// וכחול כהה מדי בצהריים), אלא שמיים "מצוירים" לפי עקומות הצבע של sun.js:
//   · שלוש רצועות: אופק (= בדיוק צבע הערפל של הסצנה — atmo.js, אין תפר), אמצע, וזנית;
//   · זוהר נמוך לכיוון השמש + קשת ורודה־סגולה מעליו (זריחה/שקיעה/דמדומים), הילה סביב השמש;
//   · עננים: שכבת כבשים (cumulus) עם צד מואר וצד מוצל לפי כיוון השמש ושוליים זוהרים מולה, ושכבת נוצות דקה מעל.
//     הרעש — טקסטורה אחת שנוצרת בקוד (makeNoise), כמה דגימות לפיקסל במקום חישוב רעש;
//   · לילה: כוכבים, שביל החלב, ירח עם מכתשים, זוהר העיר באופק; כיסוי עננים בגשם; קשת אחרי הגשם; ברק.
// ארבעה חומרים על אותם מדים: מלא (medium/high), זול (low — דוגם קובייה אפויה), אפייה, ומפת הסביבה (PMREM).
import * as THREE from 'three';
import { ATMO_GLSL, atmoUniforms } from './atmo.js';
import { smooth, lerp } from './sun.js';

const VERT = /* glsl */`
varying vec3 vDir;
void main() {
	vec4 wp = modelMatrix * vec4( position, 1.0 );
	vDir = wp.xyz - cameraPosition;
	gl_Position = projectionMatrix * viewMatrix * wp;
	// העומק בדיוק על far (r6-gpu): השמיים מצוירים אחרי כל האטומים (index.js) — רק פיקסלים שרואים בהם שמיים
	gl_Position.z = gl_Position.w;
	#ifdef USE_REVERSED_DEPTH_BUFFER
	gl_Position.z = 0.0;
	#endif
}
`;

const PARS = /* glsl */`
varying vec3 vDir;
uniform float time;
uniform vec3 uMoonDir;
uniform vec3 uMoonColor;
uniform vec3 uSunDisc;
uniform float uNightMix;
uniform float uStars;
uniform float uOvercast;
uniform float uFlash;
uniform vec4 uBolt;
uniform vec3 atmoSunDir;
uniform vec3 atmoSunColor;
uniform vec4 atmoParams;
float tcHash( vec3 p ) {
	p = fract( p * 0.3183099 + 0.1 );
	p *= 17.0;
	return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) );
}
// הברק: ערוץ שבור מהעננים עד האופק בכיוון uBolt.xy (אזימוט), ושני ענפים שנחלשים; uBolt.z — הזרע. הקו: רעש לינארי
// למקוטעין (פינות חדות, לא גלים) בשלושה קני מידה
float tcJag1( float x, float s ) {
	float i = floor( x );
	return mix( fract( sin( i * 12.9898 + s ) * 43758.5453 ), fract( sin( ( i + 1.0 ) * 12.9898 + s ) * 43758.5453 ), x - i ) - 0.5;
}
float tcJag( float y, float s ) { return tcJag1( y * 7.0, s ) * 0.10 + tcJag1( y * 25.0, s + 1.7 ) * 0.034 + tcJag1( y * 90.0, s + 4.1 ) * 0.010; }
vec3 tcBolt( vec3 dir ) {
	float front = dot( dir.xz, uBolt.xy );
	if ( front < 0.5 || dir.y < -0.03 ) return vec3( 0.0 );
	float side = dot( dir.xz, vec2( - uBolt.y, uBolt.x ) ) / front, y = dir.y / front;
	float top = 0.40 + 0.10 * fract( uBolt.z * 7.31 ), sg = fract( uBolt.z * 3.7 ) > 0.5 ? 1.0 : -1.0;
	float fall = max( 0.0, 1.0 - abs( side ) / 0.5 );
	// העננים סביב ראש הברק מוארים מבפנים
	vec2 g = vec2( side, ( y - top ) * 1.5 );
	vec3 c = vec3( 0.55, 0.62, 1.0 ) * 0.9 * exp( - dot( g, g ) * 14.0 ) * fall;
	float x0 = tcJag( y, uBolt.z ), d = abs( side - x0 );
	float vis = 1.0 - smoothstep( top - 0.06, top + 0.03, y );
	float core = 1.0 - smoothstep( 0.0009, 0.0030, d );
	float glow = 0.0032 / ( d + 0.0035 ) * fall * fall;
	// ענפים: יוצאים מהערוץ ביורד, מתרחקים ונחלשים
	float y1 = top * 0.74, y2 = top * 0.45, u1 = y1 - y, u2 = y2 - y;
	if ( u1 > 0.0 ) { float b = abs( side - x0 - sg * ( u1 * 0.85 + tcJag( u1, uBolt.z + 9.0 ) * min( u1 * 8.0, 1.0 ) - tcJag( 0.0, uBolt.z + 9.0 ) * min( u1 * 8.0, 1.0 ) ) ), k = max( 0.0, 1.0 - u1 / 0.17 ); core += k * 0.55 * ( 1.0 - smoothstep( 0.0004, 0.0024, b ) ); glow += k * 0.0010 / ( b + 0.004 ); }
	if ( u2 > 0.0 ) { float b = abs( side - x0 + sg * ( u2 * 0.7 + tcJag( u2, uBolt.z + 5.0 ) * min( u2 * 8.0, 1.0 ) - tcJag( 0.0, uBolt.z + 5.0 ) * min( u2 * 8.0, 1.0 ) ) ), k = max( 0.0, 1.0 - u2 / 0.12 ); core += k * 0.45 * ( 1.0 - smoothstep( 0.0004, 0.0022, b ) ); glow += k * 0.0008 / ( b + 0.004 ); }
	c += ( vec3( 0.92, 0.94, 1.0 ) * core * 16.0 + vec3( 0.55, 0.62, 1.0 ) * glow * 1.6 ) * vis;
	return c * uFlash;
}
// מה שחייב להיות חד (לא באפייה): דיסקת השמש, הירח, הכוכבים, הברק. vis — כמה רואים מבעד לעננים/לאובך
vec3 tcSharp( vec3 dir, float vis ) {
	vec3 col = vec3( 0.0 );
	float mu = dot( dir, atmoSunDir );
	if ( mu > 0.9996 ) col += uSunDisc * smoothstep( 0.99978, 0.99990, mu ) * vis;
	if ( uNightMix > 0.001 ) {
		float md = dot( dir, uMoonDir );
		if ( md > 0.9997 ) {
			vec3 mx = normalize( cross( uMoonDir, vec3( 0.0, 1.0, 0.01 ) ) );
			vec2 q = vec2( dot( dir, mx ), dot( dir, cross( mx, uMoonDir ) ) ) / 0.0212;
			float r2 = dot( q, q );
			float maria = 0.5 + 0.5 * sin( q.x * 3.1 + 1.3 + sin( q.y * 2.7 ) ) * sin( q.y * 3.7 + 0.6 );
			float crater = smoothstep( 0.16, 0.10, length( q - vec2( 0.3, -0.45 ) ) ) + smoothstep( 0.12, 0.07, length( q - vec2( -0.42, 0.3 ) ) );
			col += uMoonColor * 1.5 * ( 0.62 + 0.38 * maria + 0.14 * crater ) * ( 1.0 - 0.45 * r2 ) * smoothstep( 1.0, 0.93, r2 ) * uNightMix * vis;
		}
		if ( uStars > 0.001 && dir.y > 0.0 ) {
			vec3 q = dir * 260.0;
			vec3 cell = floor( q );
			float h = tcHash( cell );
			if ( h > 0.991 ) {
				vec3 rnd = vec3( tcHash( cell + 3.1 ), tcHash( cell + 7.7 ), tcHash( cell + 1.3 ) );
				float d = length( q - cell - 0.5 - ( rnd - 0.5 ) * 0.6 );
				float m = ( h - 0.991 ) / 0.009;
				float tw = 0.7 + 0.3 * sin( time * ( 1.5 + 4.0 * rnd.x ) + h * 900.0 );
				col += mix( vec3( 0.7, 0.82, 1.0 ), vec3( 1.0, 0.86, 0.68 ), step( 0.72, rnd.y ) ) * smoothstep( 0.42, 0.0, d ) * ( 0.25 + 1.5 * m * m * m ) * tw * uStars * smoothstep( 0.03, 0.3, dir.y ) * vis;
			}
		}
	}
	if ( uFlash > 0.001 ) {
		col += uFlash * vec3( 0.62, 0.7, 1.0 ) * ( 0.25 + 0.5 * clamp( dir.y, 0.0, 1.0 ) );
		if ( uBolt.w > 0.5 ) col += tcBolt( dir );
	}
	return col;
}
`;

const FULL_PARS = /* glsl */`
uniform sampler2D uNoise;
uniform vec3 uZenith;
uniform vec3 uMid;
uniform vec3 uFogColor;
uniform vec3 uGlowLow;
uniform vec3 uGlowHigh;
uniform float uGlow;
uniform float uHalo;
uniform vec4 uCloud;
uniform vec2 uCloudOff;
uniform vec3 uCloudLit;
uniform vec3 uCloudDark;
uniform vec3 uOvercastColor;
uniform vec3 uGroundColor;
uniform float uHaze;
uniform float uRainbow;
${ATMO_GLSL}
// צפיפות הכבשים: צורה גדולה × פרטים, מוגבהת מעל סף הכיסוי
float tcDens( vec2 p ) {
	float a = texture2D( uNoise, p ).r;
	float b = texture2D( uNoise, vec2( p.y, -p.x ) * 2.6 + 0.31 ).g;
	float d = texture2D( uNoise, p * 7.3 + 0.7 ).g;
	return a * 0.70 + b * 0.19 + d * 0.11;
}
vec4 tcSkyFull( vec3 dir ) {
	float up = max( dir.y, 0.0 );
	float mu = max( dot( dir, atmoSunDir ), 0.0 );
	vec3 hor = tcAtmoColor( dir, uFogColor );
	vec3 c = mix( uMid, uZenith, smoothstep( 0.04, 0.72, up ) );
	// רצועת האופק: האובך עבה למטה ונמוג למעלה (uHaze — ערפל מזג אוויר מרים אותה)
	float hz = exp( - up * uHaze );
	c = mix( c, hor, hz );
	float az = dot( normalize( dir.xz + 1e-5 ), normalize( atmoSunDir.xz + 1e-5 ) ) * 0.5 + 0.5;
	float lift = 1.0 - exp( - up * 16.0 );
	if ( uGlow > 0.001 ) {
		c += uGlowLow * pow( az, 4.0 ) * exp( - up * 6.0 ) * lift * uGlow;
		c = mix( c, uGlowHigh, clamp( ( 0.16 + 0.84 * az * az * az ) * exp( - pow( ( up - 0.15 ) * 5.6, 2.0 ) ) * uGlow * 0.72, 0.0, 1.0 ) );
	}
	c += atmoSunColor * ( pow( mu, 5.0 ) * 0.10 + pow( mu, 40.0 ) * 0.16 + pow( mu, 420.0 ) * 0.55 ) * uHalo * ( 0.25 + 0.75 * lift );
	// שביל החלב (לילה): פס רך עם גושים
	if ( uStars > 0.001 ) {
		float mw = dot( dir, normalize( vec3( 0.52, 0.42, -0.74 ) ) );
		float n = texture2D( uNoise, dir.xz * 0.6 + dir.y * 0.4 ).r;
		c += vec3( 0.040, 0.046, 0.078 ) * exp( - mw * mw * 18.0 ) * smoothstep( 0.3, 0.75, n ) * uStars * smoothstep( 0.05, 0.4, up );
	}
	// העטרה של הירח
	float md = max( dot( dir, uMoonDir ), 0.0 );
	c += uMoonColor * ( pow( md, 700.0 ) * 0.16 + pow( md, 40.0 ) * 0.035 ) * uNightMix * ( 1.0 - uOvercast * 0.7 );
	float ca = 0.0;
	if ( up > 0.012 && uCloud.x > 0.01 ) {
		// הטלה על כיפה נמוכה: עננים גדולים מעל, נדחסים לקראת האופק
		vec2 p = dir.xz / ( up + 0.30 );
		vec2 q = p * uCloud.z + uCloudOff;
		float fade = smoothstep( 0.012, 0.11, up );
		// נוצות דקות וגבוהות
		float cir = texture2D( uNoise, vec2( q.x * 0.55 + q.y * 0.3, q.y * 1.1 - q.x * 0.25 ) + uCloudOff * 0.4 + 0.17 ).r * texture2D( uNoise, q * 0.42 + 0.63 ).g;
		float cirA = smoothstep( 0.22, 0.52, cir ) * uCloud.w * fade;
		c = mix( c, mix( c, uCloudLit, 0.8 ), cirA );
		// כבשים
		float th = mix( 0.72, 0.20, uCloud.x );
		float d0 = tcDens( q );
		float a = smoothstep( th, th + uCloud.y, d0 );
		if ( a > 0.002 ) {
			// כמה ענן יש בדרך לשמש: צד מואר / צד מוצל; ובסיס כהה (המרכז העבה)
			vec2 ls = normalize( atmoSunDir.xz + 1e-4 ) * mix( 0.030, 0.012, clamp( atmoSunDir.y, 0.0, 1.0 ) );
			float d1 = tcDens( q + ls );
			float lit = clamp( 0.60 + ( d0 - d1 ) * 6.5 - ( d0 - th ) * 1.35, 0.0, 1.0 );
			vec3 cl = mix( uCloudDark, uCloudLit, lit );
			cl += atmoSunColor * pow( mu, 14.0 ) * ( 1.0 - a * 0.75 ) * 0.55 * uHalo;
			// עננים רחוקים שוקעים באובך של האופק
			cl = mix( cl, hor, exp( - up * 9.0 ) * 0.75 );
			ca = a * fade;
			c = mix( c, cl, ca );
		}
		ca = max( ca, cirA * 0.35 );
	}
	// כיסוי מלא (מעונן / גשם / סערה): לא אפור אחיד — גושים בהירים וכהים שזזים
	if ( uOvercast > 0.001 ) {
		vec2 p = dir.xz / ( up + 0.22 ) * uCloud.z * 1.3 + uCloudOff * 1.6;
		float n = tcDens( p ) * 0.65 + texture2D( uNoise, p * 0.45 + 0.2 ).r * 0.35;
		vec3 oc = uOvercastColor * mix( 1.22, 0.72, smoothstep( 0.30, 0.66, n ) );
		oc = mix( oc, hor, exp( - up * 5.5 ) );
		c = mix( c, oc, uOvercast );
		ca = max( ca, uOvercast );
	}
	// קשת אחרי הגשם — הטיפות לפני העננים, אז היא מצוירת מעליהם: 42° מהנקודה שמול השמש; אדום בחוץ, סגול בפנים
	if ( uRainbow > 0.002 ) {
		float ang = acos( clamp( - dot( dir, atmoSunDir ), -1.0, 1.0 ) ) * 57.2958;
		// הספקטרום: אדום בחוץ (42.6°), כתום, צהוב, ירוק, כחול, סגול בפנים (39.8°). ערבוב לצבע ולא רק תוספת אור —
		// אחרת על שמיים כחולים האדום יוצא ורוד
		float t = ( ang - 39.0 ) / 4.0;
		vec3 rb = vec3( smoothstep( 0.42, 0.66, t ) + 0.42 * ( 1.0 - smoothstep( 0.08, 0.30, t ) ), 0.06 + 0.86 * smoothstep( 0.16, 0.44, t ) * ( 1.0 - smoothstep( 0.62, 0.90, t ) ), 0.06 + 0.94 * ( 1.0 - smoothstep( 0.34, 0.60, t ) ) );
		float lum = max( max( c.r, c.g ), c.b ), rk = uRainbow * smoothstep( 0.0, 0.07, up );
		// השמיים בתוך הקשת בהירים מעט, והקשת המשנית (51°, סדר הפוך) — חלשה מאוד
		c += 0.05 * smoothstep( 40.5, 28.0, ang ) * rk * lum;
		c = mix( c, rb * lum * 1.12, 0.55 * rk * ( 1.0 - 0.3 * ca ) * smoothstep( 0.0, 0.3, t ) * ( 1.0 - smoothstep( 0.78, 1.06, t ) ) );
		float t2 = ( ang - 49.8 ) / 4.6;
		c += vec3( 1.0 - smoothstep( 0.2, 0.55, t2 ), smoothstep( 0.1, 0.5, t2 ) * ( 1.0 - smoothstep( 0.5, 0.9, t2 ) ), smoothstep( 0.45, 0.8, t2 ) ) * 0.07 * lum * rk * smoothstep( 0.0, 0.25, t2 ) * ( 1.0 - smoothstep( 0.75, 1.0, t2 ) );
	}
	// שארית האובך ממש באופק ומתחתיו — צבע הערפל המלא
	float hh = 1.0 - smoothstep( -0.01, 0.035, dir.y );
	c = mix( c, hor, hh );
	return vec4( c, ( 1.0 - ca ) * ( 1.0 - hz * 0.8 ) * ( 1.0 - hh ) );
}
`;
const OUT = '\n\t#include <tonemapping_fragment>\n\t#include <colorspace_fragment>\n';
const FULL_FRAG = PARS + FULL_PARS + /* glsl */`
void main() {
	vec3 dir = normalize( vDir );
	vec4 s = tcSkyFull( dir );
	vec3 c = s.rgb;
	#ifdef TC_ENV
	// מפת הסביבה: בלי דיסקת השמש, ומתחת לאופק — "קרקע" (ההחזרה מלמטה)
	c = mix( c, uGroundColor, smoothstep( 0.0, -0.12, dir.y ) );
	#endif
	#if !defined( TC_ENV ) && !defined( TC_BAKE )
	c += tcSharp( dir, s.a );
	#endif
	#ifdef TC_BAKE
	gl_FragColor = vec4( clamp( c, 0.0, 6.0e4 ), s.a );
	#else
	gl_FragColor = vec4( clamp( c, 0.0, 6.0e4 ), 1.0 );
	#endif
	#if !defined( TC_ENV ) && !defined( TC_BAKE )` + OUT + /* glsl */`	#endif
}
`;
// השמיים הזולים (low — r6-gpu): השמיים המלאים נאפים לקובייה (פאה אחת כל כמה פריימים), והשיידר הנראה רק דוגם אותה
// ומוסיף את מה שחייב להיות חד, לפי האלפא של האפייה
const CHEAP_FRAG = PARS + /* glsl */`
uniform samplerCube uSkyCube;
void main() {
	vec3 dir = normalize( vDir );
	vec4 s = textureCube( uSkyCube, dir );
	vec3 c = s.rgb + tcSharp( dir, s.a );
	// dither עדין: מעברי צבע חלקים בלי "מדרגות" ב-8 ביט
	c *= 1.0 + ( fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5 ) * 0.014;
	gl_FragColor = vec4( clamp( c, 0.0, 6.0e4 ), 1.0 );
` + OUT + '}\n';

// רעש מתאחה (256²): R — צורות גדולות "תפוחות" (billow + fbm), G — פרטים. נוצר בקוד, פעם אחת בטעינה (~40 מ"ש)
export function makeNoise(n = 256) {
  let s = 77123;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const layer = (p) => { const g = new Float32Array(p * p); for (let i = 0; i < p * p; i++) g[i] = rnd(); return g; };
  const add = (out, p, amp, billow) => {
    const g = layer(p);
    for (let y = 0; y < n; y++) {
      const fy = (y / n) * p, y0 = Math.floor(fy), ty = fy - y0, wy = ty * ty * ty * (ty * (ty * 6 - 15) + 10);
      const r0 = y0 * p, r1 = ((y0 + 1) % p) * p;
      for (let x = 0; x < n; x++) {
        const fx = (x / n) * p, x0 = Math.floor(fx), tx = fx - x0, wx = tx * tx * tx * (tx * (tx * 6 - 15) + 10), x1 = (x0 + 1) % p;
        const a = g[r0 + x0] + (g[r0 + x1] - g[r0 + x0]) * wx, b = g[r1 + x0] + (g[r1 + x1] - g[r1 + x0]) * wx;
        let v = a + (b - a) * wy;
        if (billow) v = 1 - Math.abs(v * 2 - 1);
        out[y * n + x] += v * amp;
      }
    }
  };
  const R = new Float32Array(n * n), G = new Float32Array(n * n);
  add(R, 6, 0.50, false); add(R, 12, 0.25, false); add(R, 25, 0.15, true); add(R, 51, 0.09, true); add(R, 101, 0.03, false);
  add(G, 9, 0.4, true); add(G, 19, 0.3, true); add(G, 40, 0.18, false); add(G, 80, 0.12, false);
  const norm = (a) => { let lo = 1e9, hi = -1e9; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; } const k = 255 / (hi - lo); return (v) => Math.round((v - lo) * k); };
  const nr = norm(R), ng = norm(G), d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { d[i * 4] = nr(R[i]); d[i * 4 + 1] = ng(G[i]); d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  t.name = 'tc-sky-noise';
  return t;
}

const A = new THREE.Color(), B = new THREE.Color();
const setLin = (c, rgb) => c.setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);
// כל ערכי השמיים לשעה ולמזג האוויר — מקום אחד לכולם (render/index.js וחדר התצוגה). L = lightingAt(tod);
// W = מצב מזג האוויר (PRESETS); fog — צבע האופק בפועל (כבר עם מזג האוויר), overcast — צבע הכיסוי
export function applySky(sky, L, W, { time = 0, fog, overcast, flash = 0, rainbow = 0 } = {}) {
  const U = sky.uniforms, oc = W.overcast, el = L.sun.elevDeg;
  U.time.value = time;
  setLin(U.uZenith.value, L.zenith); setLin(U.uMid.value, L.mid);
  U.uFogColor.value.copy(fog);
  setLin(U.uGlowLow.value, L.glowLow); setLin(U.uGlowHigh.value, L.glowHigh);
  U.uGlow.value = L.glow * (1 - oc * 0.85);
  U.uHalo.value = (L.sunInt > 0 || el > -8 ? smooth(-8, 1, el) : 0) * (1 - Math.min(1, oc * 1.15));
  // כיסוי, רכות השוליים, קנה מידה, נוצות
  U.uCloud.value.set(lerp(W.cloud, 1, oc * 0.6), lerp(0.085, 0.2, oc), 0.16, 0.32 * (1 - oc));
  // ההיסט נצבר (ולא זמן × רוח): כשהרוח מתחזקת העננים מאיצים — ולא "קופצים" קדימה. עטיפה ב-100: כפולה שלמה של כל קני
  // המידה של הרעש בשיידר (עטיפה ב-1 הזיזה את הכיסוי בבת אחת)
  const dt = Math.min(1, Math.max(0, time - (sky.cloudT ?? time - 1)));
  sky.cloudT = time;
  U.uCloudOff.value.set((U.uCloudOff.value.x + dt * (0.0007 + W.wind * 0.0014)) % 100, (U.uCloudOff.value.y + dt * (0.0002 + W.wind * 0.0004)) % 100);
  setLin(U.uCloudLit.value, L.cloudLit); setLin(U.uCloudDark.value, L.cloudDark);
  if (overcast) { U.uOvercastColor.value.copy(overcast); U.uCloudLit.value.lerp(A.copy(overcast).multiplyScalar(1.3), oc * 0.8); U.uCloudDark.value.lerp(B.copy(overcast).multiplyScalar(0.8), oc * 0.8); }
  U.uOvercast.value = Math.min(1, smooth(0.3, 0.8, oc));
  U.uHaze.value = lerp(9, 1.2, smooth(0.0007, 0.003, W.fog));
  U.uStars.value = L.night * (1 - Math.min(1, oc * 1.2));
  U.uNightMix.value = 1 - smooth(-7, 2, el);
  U.uMoonDir.value.set(L.moon.x, L.moon.y, L.moon.z).normalize();
  setLin(U.uSunDisc.value, L.sunColor).multiplyScalar(30 * smooth(-1.5, 1, el) * (1 - Math.min(1, oc * 1.5)));
  U.uFlash.value = flash;
  U.uRainbow.value = rainbow;
}

export function createSky() {
  const c = (hex) => ({ value: new THREE.Color(hex) });
  const f = (v) => ({ value: v });
  const noise = makeNoise();
  const U = {
    time: f(0), uNoise: f(noise), uSkyCube: f(null),
    uZenith: c(0x2a78d6), uMid: c(0x74b6f0), uFogColor: c(0xc8e4f6),
    uGlowLow: c(0xff9a50), uGlowHigh: c(0xd070a0), uGlow: f(0), uHalo: f(1),
    uCloud: { value: new THREE.Vector4(0.3, 0.13, 0.115, 0.7) }, uCloudOff: { value: new THREE.Vector2() },
    uCloudLit: c(0xffffff), uCloudDark: c(0x9fb2c8),
    uOvercast: f(0), uOvercastColor: c(0x8a96a0), uGroundColor: c(0x3a3630), uHaze: f(9), uRainbow: f(0),
    uNightMix: f(0), uStars: f(0), uMoonDir: { value: new THREE.Vector3(0, 1, 0) }, uMoonColor: c(0xdfe9ff), uSunDisc: c(0xffffff),
    uFlash: f(0), uBolt: { value: new THREE.Vector4(1, 0, 0, 0) },
    ...atmoUniforms(),
  };
  const make = (name, frag, defines) => new THREE.ShaderMaterial({
    name, uniforms: U, vertexShader: VERT, fragmentShader: frag, defines, side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const fullMat = make('TcSky', FULL_FRAG, {});
  const envMat = make('TcSkyEnv', FULL_FRAG, { TC_ENV: 1 });
  const cheapMat = make('TcSkyCheap', CHEAP_FRAG, {});
  const bakeMat = make('TcSkyBake', FULL_FRAG, { TC_BAKE: 1 });
  bakeMat.blending = THREE.NoBlending;
  const mesh = new THREE.Mesh(geo, fullMat);
  mesh.name = 'tc-sky';
  mesh.scale.setScalar(2000);
  mesh.frustumCulled = false;
  // סדר הציור נקבע ב-index.js (אחרי כל האטומים); renderOrder נשאר לגיבוי (?ro=0 — הסדר הישן: ראשון)
  mesh.renderOrder = -1000;
  mesh.userData.shadow = false;
  const envMesh = new THREE.Mesh(geo, envMat);
  envMesh.scale.setScalar(100);
  envMesh.frustumCulled = false;

  // ---------- השמיים הזולים (low): אפייה לקובייה ----------
  const bakeMesh = new THREE.Mesh(geo, bakeMat);
  bakeMesh.scale.setScalar(100);
  bakeMesh.frustumCulled = false;
  const bakeScene = new THREE.Scene();
  bakeScene.add(bakeMesh);
  const CACHE = { size: 512, every: 5 }; // היה 384 כל 3 פריימים — אותה עלות ממוצעת, עננים חדים יותר
  let cache = null; // { rt, cam, face, tick }
  function bakeFace(renderer, face) {
    const cam = cache.cam;
    if (cam.coordinateSystem !== renderer.coordinateSystem) { cam.coordinateSystem = renderer.coordinateSystem; cam.updateCoordinateSystem(); }
    const rt = renderer.getRenderTarget(), pf = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel();
    renderer.setRenderTarget(cache.rt, face, 0);
    renderer.render(bakeScene, cam.children[face]);
    renderer.setRenderTarget(rt, pf, mip);
  }
  return {
    mesh,
    envMesh,
    uniforms: U,
    // low: השמיים הזולים (on) או המלאים; restored — אחרי שחזור הקשר (הקובייה הישנה כבר לא קיימת)
    // size — גודל הפאה: ‏384 ב-low, ‏512 ב-medium/high (r4-fast2x). הפאה הגדולה — כל 6 פריימים ולא 3: בממוצע אותה עבודה לפריים
    setCache(renderer, on, restored = false, size = CACHE.size) {
      if (cache && (!on || restored || cache.size !== size)) {
        bakeScene.remove(cache.cam);
        if (!restored) cache.rt.dispose();
        cache = null;
        U.uSkyCube.value = null;
        mesh.material = fullMat;
      }
      if (on && !cache && renderer) {
        const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false, depthBuffer: false });
        const cam = new THREE.CubeCamera(1, 1000, rt);
        bakeScene.add(cam);
        cache = { rt, cam, face: 0, tick: 0, size };
        U.uSkyCube.value = rt.texture;
        for (let i = 0; i < 6; i++) bakeFace(renderer, i);
        mesh.material = cheapMat;
      }
    },
    // כל CACHE.every פריימים — הפאה הבאה (כל הקובייה מתחדשת כל 30 פריימים; העננים והשעה זזים לאט)
    updateCache(renderer) {
      if (!cache || ++cache.tick % (cache.size > CACHE.size ? CACHE.every * 2 : CACHE.every)) return;
      bakeFace(renderer, cache.face);
      cache.face = (cache.face + 1) % 6;
    },
    // אפייה מלאה (6 פאות) — אחרי התאורה הראשונה, ובכל עדכון של מפת הסביבה (שעה / מזג אוויר — index.js)
    bakeAll(renderer) { if (cache && renderer) for (let i = 0; i < 6; i++) bakeFace(renderer, i); },
    get cached() { return !!cache; },
    setQuality() { /* אותם שמיים בכל הרמות (אין וריאנטים) */ },
    refreshTextures() { noise.needsUpdate = true; },
    dispose() { geo.dispose(); noise.dispose(); fullMat.dispose(); cheapMat.dispose(); bakeMat.dispose(); envMat.dispose(); if (cache) cache.rt.dispose(); },
  };
}
