import{$n as e,A as t,Bn as n,Jn as r,L as i,Mn as a,Mt as o,N as s,R as c,W as l,_ as u,_t as d,c as f,cn as p,d as m,dr as h,dt as g,er as _,f as v,ft as y,jn as b,kn as x,l as S,lr as C,lt as w,nr as T,nt as E,s as D,ur as O,ut as k,vt as ee,w as te,x as A,zn as ne}from"./three-q02CriSj.js";import{a as re,i as ie,n as j,r as M,t as ae}from"./three-iDHVM3dv.js";import{a as oe}from"./three-addons-Ctc-WxXE.js";import{a as se,c as ce,i as le,l as ue,n as de,o as fe,r as pe,s as me,t as he}from"./postfx-D1JN-f9A.js";var ge=Math.PI/180,_e=(e,t,n)=>e<t?t:e>n?n:e,ve=(e,t,n)=>{let r=_e((n-e)/(t-e),0,1);return r*r*(3-2*r)},ye=(e,t,n)=>e+(t-e)*n;function be(e){let t=e.length,n=e.map(e=>e[0]),r=e.map(e=>e[1]),i=[],a=Array(t).fill(0);for(let e=0;e<t-1;e++)i.push((r[e+1]-r[e])/(n[e+1]-n[e]));a[0]=i[0],a[t-1]=i[t-2];for(let e=1;e<t-1;e++)a[e]=i[e-1]*i[e]<=0?0:(i[e-1]+i[e])/2;for(let e=0;e<t-1;e++){if(i[e]===0){a[e]=0,a[e+1]=0;continue}let t=a[e]/i[e],n=a[e+1]/i[e],r=t*t+n*n;if(r>9){let o=3/Math.sqrt(r);a[e]=o*t*i[e],a[e+1]=o*n*i[e]}}return e=>{if(e<=n[0])return r[0];if(e>=n[t-1])return r[t-1];let i=0;for(;e>n[i+1];)i++;let o=n[i+1]-n[i],s=(e-n[i])/o,c=s*s,l=c*s;return(2*l-3*c+1)*r[i]+(l-2*c+s)*o*a[i]+(-2*l+3*c)*r[i+1]+(l-c)*o*a[i+1]}}var xe=be([[-5,-40],[.5,-40],[4.5,-18],[5.5,-6],[6,0],[7.5,15],[12.5,72],[17,25],[18.75,3],[19,0],[20,-10],[21.5,-25],[24.5,-40],[29,-40]]);function Se(e){let t=(e%24+24)%24;return t<.5&&(t+=24),xe(t)}function Ce(e){let t=(e%24+24)%24,n=(t-6)/13;n<-.4&&(n+=24/13);let r=Math.PI*n,i=Se(t)*ge;return{x:Math.cos(r)*Math.cos(i),y:Math.sin(i),z:Math.sin(r)*Math.cos(i),elevDeg:i/ge}}function we(e){let t=Ce(e),n=_e(-t.elevDeg,-30,55)*ge,r=-t.x,i=-t.z*.6+.35,a=Math.hypot(r,i)||1;return r/=a,i/=a,{x:r*Math.cos(n),y:Math.sin(n),z:i*Math.cos(n),elevDeg:n/ge}}var Te={sunColor:[[5.8,16751210],[6.6,16759178],[7.5,16769732],[9,16774373],[16,16774373],[17,16765594],[17.8,16757867],[18.5,16753239],[18.9,16747080],[19.2,16740416]],sunInt:[[5.8,0],[6.3,.6],[7,1.2],[7.5,2],[9,3],[16,3],[17,2.6],[18,2.4],[18.6,2],[18.85,1.1],[19.1,.15],[19.3,0]],hemiSky:[[0,3822736],[5,3822216],[6,13081248],[7.5,14082022],[12,14410730],[16.5,14541540],[17.5,15782580],[18.6,15119514],[19.3,9333910],[20,4017284],[21,3822736]],hemiGround:[[0,3155486],[5.5,3155486],[6.5,6969416],[8,10521194],[16.5,10521194],[18,9071176],[19,4863016],[20,3155486],[21,3155486]],hemiInt:[[0,1.1],[5,1.1],[6,.6],[7.5,.55],[12,.55],[16.5,.55],[17.6,.75],[18.6,.95],[19.2,.8],[20,.9],[21,1.1]],envInt:[[0,.9],[5.5,.9],[6.5,.6],[8,.42],[17,.5],[18.6,1],[19.3,.85],[20.2,.9]],moonInt:[[0,.25],[5,.25],[5.8,.1],[6.2,0],[19.2,0],[19.8,.12],[20.4,.25]],exposure:[[0,1.25],[5,1.25],[6,1.05],[7,1],[7.8,.9],[16.6,.9],[17.3,1],[18.6,1],[19.1,1.15],[19.8,1.18],[20.4,1.25]],bloom:[[0,1.2],[5,1.2],[6,.7],[7,.6],[7.8,.35],[16.6,.35],[17.3,.6],[18.6,.65],[19.1,.9],[19.8,1],[20.4,1.2]],fog:[[0,924206],[4.8,1055792],[5.6,4868706],[6.2,14067344],[7.2,13229291],[9,12574706],[16,12771056],[17,14210767],[17.8,15255974],[18.5,15248774],[19,13077118],[19.5,7232126],[20.1,2306124],[21,924206]],fogSun:[[0,924206],[5.5,6965840],[6.2,16756858],[7.5,16770760],[9,16773855],[16,16773855],[17,16766364],[17.8,16757867],[18.6,16751189],[19.1,15764061],[19.6,10116218],[20.2,2306124],[21,924206]],zenith:[[0,726052],[5,1055280],[6,5925530],[7.5,4884172],[9,4886745],[16.5,4886230],[17.5,5933252],[18.4,6978736],[19,7036052],[19.6,3814498],[20.2,1317940],[21,726052]],warm:[[5.6,0],[6.3,.8],[7.4,0],[16.4,0],[17.4,.6],[18.4,1],[19,.9],[19.6,.3],[20.2,0]],night:[[0,1],[4.8,1],[5.9,.5],[6.6,0],[18.7,0],[19.4,.4],[20.1,.9],[20.6,1]]};function Ee(e){return[(e>>16&255)/255,(e>>8&255)/255,(e&255)/255]}function De(e,t,n){let r=e.length,i=(t%24+24)%24,a=r-1;for(let t=0;t<r;t++)e[t][0]<=i&&(a=t);let o=e[a],s=e[(a+1)%r],c=o[0],l=s[0];i<e[0][0]?(o=e[r-1],s=e[0],c=o[0]-24,l=s[0]):a===r-1&&(l=s[0]+24);let u=l>c?ve(0,1,(i-c)/(l-c)):0;if(!n)return ye(o[1],s[1],u);let d=Ee(o[1]),f=Ee(s[1]);return[ye(d[0],f[0],u),ye(d[1],f[1],u),ye(d[2],f[2],u)]}var Oe=.6,ke=new Set([`sunColor`,`hemiSky`,`hemiGround`,`fog`,`fogSun`,`zenith`]);function Ae(e){let t={};for(let n of Object.keys(Te))t[n]=De(Te[n],e,ke.has(n));t.exposure*=Oe;let n=Ce(e),r=we(e);return t.sun=n,t.moon=r,t.sunUp=n.y>-.02,t}var je={sunDir:{value:{x:0,y:1,z:0}},sunColor:{value:{r:1,g:.9,b:.8}},params:{value:{x:1,y:1/650,z:6,w:.6}},view:{value:{x:0,y:0}}},Me=`
#ifdef USE_FOG
	varying float vFogDepth;
	varying vec3 vFogWorldDir;
#endif
`,Ne=`
#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
	vFogWorldDir = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;
#endif
`,Pe=`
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
`,Fe=`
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
		float fogFactor = max( 1.0 - exp( - fogDensity * fogDensity * tcFogD * tcFogD * tcHeightK ), tcView );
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
`,Ie=`
vec3 tcAtmoColor( vec3 dir, vec3 baseFog ) {
	float s = pow( max( dot( dir, atmoSunDir ), 0.0 ), atmoParams.z );
	return mix( baseFog, atmoSunColor, clamp( s * atmoParams.w, 0.0, 1.0 ) );
}
`,Le=null;function Re(){if(Le)return;let e=j;Le={pv:e.fog_pars_vertex,v:e.fog_vertex,pf:e.fog_pars_fragment,f:e.fog_fragment},e.fog_pars_vertex=Me,e.fog_vertex=Ne,e.fog_pars_fragment=Pe,e.fog_fragment=Fe;let t=e=>{e&&e.fogColor&&(e.atmoSunDir=je.sunDir,e.atmoSunColor=je.sunColor,e.atmoParams=je.params,e.atmoView=je.view)};t(ie.fog);for(let e of Object.keys(M))t(M[e].uniforms)}function ze(){if(!Le)return;let e=j;e.fog_pars_vertex=Le.pv,e.fog_vertex=Le.v,e.fog_pars_fragment=Le.pf,e.fog_fragment=Le.f,Le=null}function Be(){return{atmoSunDir:je.sunDir,atmoSunColor:je.sunColor,atmoParams:je.params,atmoView:je.view}}var Ve=`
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
${Ie}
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
	// כוכבים (באפייה לקובייה — לא: השיידר הזול מוסיף אותם בכל פיקסל, חדים)
	#ifndef TC_BAKE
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
	#endif
	return col;
}
`,He=`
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
	#if !defined( TC_ENV ) && !defined( TC_BAKE )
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
	#ifdef TC_BAKE
	// האפייה לקובייה (low): בלי ברק; באלפא — כמה רואים מבעד לעננים, לאובך ולכיסוי (לשמש, לירח ולכוכבים בשיידר הזול)
	gl_FragColor = vec4( min( max( tcCol, vec3( 0.0 ) ), vec3( 6.0e4 ) ), ( 1.0 - tcCloudA ) * ( 1.0 - tcHz ) * ( 1.0 - uOvercast ) );
	#else
	tcCol += uFlash * vec3( 0.75, 0.8, 1.0 ) * ( 0.4 + 0.6 * tcUp );
	gl_FragColor = vec4( min( max( tcCol, vec3( 0.0 ) ), vec3( 6.0e4 ) ), 1.0 ); // בלי NaN/Inf (סבב 3)
	#endif
`,Ue=`
varying vec3 vWorldPosition;
varying vec3 vSunDirection;
varying vec3 vBetaR;
varying vec3 vBetaM;
varying float vSunE;
uniform samplerCube uSkyCube;
uniform float showSunDisc;
uniform float uSkyScale;
uniform float uNightMix;
uniform float uStars;
uniform float uOvercast;
uniform float uFlash;
uniform float time;
uniform vec3 uMoonDir;
uniform vec3 uMoonColor;
const float pi = 3.141592653589793;
float tcHash( vec3 p ) {
	p = fract( p * 0.3183099 + 0.1 );
	p *= 17.0;
	return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) );
}
void main() {
	vec3 direction = normalize( vWorldPosition - cameraPosition );
	vec4 c = textureCube( uSkyCube, direction );
	vec3 col = c.rgb;
	float vis = c.a;
	float cosTheta = dot( direction, vSunDirection );
	if ( cosTheta > 0.9998 && showSunDisc > 0.0 ) {
		float zenithAngle = acos( max( 0.0, direction.y ) );
		float inverse = 1.0 / ( cos( zenithAngle ) + 0.15 * pow( 93.885 - ( ( zenithAngle * 180.0 ) / pi ), -1.253 ) );
		vec3 Fex = exp( -( vBetaR * 8.4E3 * inverse + vBetaM * 1.25E3 * inverse ) );
		float sundisc = smoothstep( 0.99990, 0.999945, cosTheta ) * showSunDisc;
		col += ( 760.0 * sundisc ) * min( vSunE * Fex, 80.0 ) * uSkyScale * vis;
	}
	if ( uNightMix > 0.001 ) {
		float tcMd = dot( direction, normalize( uMoonDir ) );
		if ( tcMd > 0.9995 ) {
			float tcDisk = smoothstep( 0.99955, 0.99968, tcMd );
			vec2 tcMp = ( direction - normalize( uMoonDir ) * tcMd ).xz * 900.0;
			float tcMaria = 0.82 + 0.18 * sin( tcMp.x * 1.7 + 1.0 ) * sin( tcMp.y * 2.3 );
			col += uMoonColor * tcDisk * 6.0 * tcMaria * uNightMix * vis;
		}
		if ( uStars > 0.001 && direction.y > 0.0 ) {
			vec3 q = direction * 380.0;
			vec3 cell = floor( q );
			float h = tcHash( cell );
			if ( h > 0.9965 ) {
				vec3 cc = cell + 0.5 + ( vec3( tcHash( cell + 3.1 ), tcHash( cell + 7.7 ), tcHash( cell + 1.3 ) ) - 0.5 ) * 0.6;
				float d = length( q - cc );
				float tw = 0.75 + 0.25 * sin( time * ( 1.5 + 4.0 * tcHash( cell + 5.0 ) ) + h * 50.0 );
				float b = smoothstep( 0.5, 0.0, d ) * ( h - 0.9965 ) / 0.0035;
				col += vec3( 0.75, 0.82, 1.0 ) * b * b * tw * uStars * 0.6 * smoothstep( 0.02, 0.25, direction.y ) * uNightMix * vis;
			}
		}
	}
	col += uFlash * vec3( 0.75, 0.8, 1.0 ) * ( 0.4 + 0.6 * clamp( direction.y, 0.0, 1.0 ) );
	gl_FragColor = vec4( min( max( col, vec3( 0.0 ) ), vec3( 6.0e4 ) ), 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}
`;function We(){let e=oe.SkyShader.fragmentShader,t=t=>{if(!e.includes(t))throw Error(`Sky.js השתנה — לא נמצא: `+t.slice(0,40))},n=`void main() {`;t(n),e=e.replace(n,Ve+`
void main() {`);let r=`vec3 texColor = ( Lin + L0 ) * 0.04 + sundiscColor + vec3( 0.0, 0.0003, 0.00075 );`;t(r),e=e.replace(r,r+`
			if ( uNightMix > 0.0005 ) texColor += tcNightSky( direction ) * uNightMix / max( uSkyScale, 1e-3 );
			float tcCloudA = 0.0;`);let i=`float alpha = ( 1.0 - exp( depth * cloudDensity * -12.0 ) ) * horizonFade;`;t(i),e=e.replace(i,i+`
				tcCloudA = alpha;`);let a=`for ( int i = 0; i < 4; i ++ ) {`;t(a),e=e.replace(a,`for ( int i = 0; i < TC_FBM_OCT; i ++ ) {`),e=`#ifndef TC_FBM_OCT
#define TC_FBM_OCT 4
#endif
`+e;let o=`cloudColor *= max( dayFactor, 0.03 );`;t(o),e=e.replace(o,o+`
				cloudColor = max( cloudColor, uNightCloud * uNightMix / max( uSkyScale, 1e-3 ) );`);let s=`float sundisc = clamp( ( cosTheta - sunAngularDiameterCos ) * 50000.0, 0.0, 1.0 ) * showSunDisc;`;t(s),e=e.replace(s,`#if defined( TC_ENV ) || defined( TC_BAKE )
			float sundisc = 0.0;
			#else
			float sundisc = smoothstep( 0.99990, 0.999945, cosTheta ) * showSunDisc;
			#endif`);let c=`gl_FragColor = vec4( texColor, 1.0 );`;return t(c),e=e.replace(c,He),e}function Ge(){let e=We(),t=_.clone(oe.SkyShader.uniforms),n=e=>({value:new u(e)});Object.assign(t,{uSkyScale:{value:.55},uNightMix:{value:0},uTwilight:{value:0},uStars:{value:0},uOvercast:{value:0},uHaze:{value:.12},uFlash:{value:0},uMoonDir:{value:new O(0,1,0)},uMoonColor:n(13624319),uNightZenith:{value:new u(726052).multiplyScalar(2.4)},uNightHorizon:{value:new u(1845830).multiplyScalar(2.2)},uTwiLow:n(15764061),uTwiHigh:n(7031946),uOvercastColor:n(9082528),uCityGlow:n(3811868),uFogColor:n(12575733),uGroundColor:n(3814960),uNightCloud:n(1843760),...Be()});let r=`gl_Position.z = gl_Position.w; // set z to camera.far`;if(!oe.SkyShader.vertexShader.includes(r))throw Error(`Sky.js השתנה — לא נמצא: `+r.slice(0,30));let i=oe.SkyShader.vertexShader.replace(r,r+`
#ifdef USE_REVERSED_DEPTH_BUFFER
gl_Position.z = 0.0;
#endif`);t.uSkyCube={value:null};let o=n=>new a({name:n===`bake`?`TcSkyBake`:n?`TcSkyEnv`:`TcSky`,uniforms:t,vertexShader:i,fragmentShader:e,defines:n===`bake`?{TC_BAKE:1}:n?{TC_ENV:1}:{},side:1,depthWrite:!1,fog:!1}),s=new D(1,1,1),c=new g(s,o(!1));c.name=`tc-sky`,c.scale.setScalar(2e3),c.frustumCulled=!1,c.renderOrder=-1e3,c.userData.shadow=!1;let d=new g(s,o(!0));d.scale.setScalar(100),d.frustumCulled=!1;let f=c.material,p=new a({name:`TcSkyCheap`,uniforms:t,vertexShader:i,fragmentShader:Ue,side:1,depthWrite:!1,fog:!1}),m=o(`bake`),h=new g(s,m);h.scale.setScalar(100),h.frustumCulled=!1;let v=new b;v.add(h);let y={size:384,every:3},x=null;function S(e,t){let n=x.cam;n.coordinateSystem!==e.coordinateSystem&&(n.coordinateSystem=e.coordinateSystem,n.updateCoordinateSystem());let r=e.getRenderTarget(),i=e.getActiveCubeFace(),a=e.getActiveMipmapLevel();e.setRenderTarget(x.rt,t,0),e.render(v,n.children[t]),e.setRenderTarget(r,i,a)}return{mesh:c,envMesh:d,uniforms:t,setCache(e,n,r=!1){if(x&&(!n||r)&&(v.remove(x.cam),r||x.rt.dispose(),x=null,t.uSkyCube.value=null,c.material=f),n&&!x&&e){let n=new re(y.size,{type:l,generateMipmaps:!1,depthBuffer:!1}),r=new A(1,1e3,n);v.add(r),x={rt:n,cam:r,face:0,tick:0},t.uSkyCube.value=n.texture;for(let t=0;t<6;t++)S(e,t);c.material=p}},updateCache(e){!x||++x.tick%y.every||(S(e,x.face),x.face=(x.face+1)%6)},bakeAll(e){if(x&&e)for(let t=0;t<6;t++)S(e,t)},get cached(){return!!x},setQuality(e){let t=e===`low`?3:4;for(let e of[f,d.material,m])(e.defines.TC_FBM_OCT||4)!==t&&(t===4?delete e.defines.TC_FBM_OCT:e.defines.TC_FBM_OCT=t,e.needsUpdate=!0)},dispose(){s.dispose(),f.dispose(),p.dispose(),m.dispose(),d.material.dispose(),x&&x.rt.dispose()}}}var Ke=`
bool tcBad( float x ) { return ( floatBitsToUint( x ) & 0x7f800000u ) == 0x7f800000u; }
void mainImage( const in vec4 inputColor, const in vec2 uv, out vec4 outputColor ) {
	vec3 c = inputColor.rgb;
	if ( tcBad( c.r ) || tcBad( c.g ) || tcBad( c.b ) ) c = vec3( 0.0 );
	outputColor = vec4( clamp( c, 0.0, 6.0e4 ), 1.0 );
}
`,qe=class extends pe{constructor(){super(`TcSanitize`,Ke,{blendFunction:he.SRC})}},Je=`
uniform float strength;
void mainImage( const in vec4 inputColor, const in vec2 uv, out vec4 outputColor ) {
	vec3 c = inputColor.rgb;
	if ( strength <= 0.0 ) { outputColor = inputColor; return; }
	vec3 n = texture2D( inputBuffer, uv + vec2( 0.0, texelSize.y ) ).rgb;
	vec3 s = texture2D( inputBuffer, uv - vec2( 0.0, texelSize.y ) ).rgb;
	vec3 e = texture2D( inputBuffer, uv + vec2( texelSize.x, 0.0 ) ).rgb;
	vec3 w = texture2D( inputBuffer, uv - vec2( texelSize.x, 0.0 ) ).rgb;
	vec3 lo = min( c, min( min( n, s ), min( e, w ) ) ), hi = max( c, max( max( n, s ), max( e, w ) ) );
	vec3 r = c + ( c - ( n + s + e + w ) * 0.25 ) * strength;
	outputColor = vec4( clamp( r, lo, hi ), inputColor.a );
}
`,Ye=class extends pe{constructor(){super(`TcSharpen`,Je,{uniforms:new Map([[`strength`,new e(0)]])})}},Xe={high:{msaa:4,bloom:!0,levels:7},medium:{msaa:2,bloom:!0,levels:5},low:{msaa:0,bloom:!1,levels:4}};function Ze({renderer:e,scene:n,camera:r,level:i=`high`,tone:a=`aces`,rgb11:o=!1}){let s=Xe[i]||Xe.high,u=e.getContext(),d=u.getParameter(u.MAX_SAMPLES)||0,f=new le(e,{frameBufferType:l,multisampling:Math.min(s.msaa,d)});if(e.capabilities.reversedDepthBuffer){let e=new t(1,1);e.type=c,e.name=`tc-scene-depth`,f.inputBuffer.depthTexture=e,f.inputBuffer.dispose()}if(!(typeof location<`u`&&/[?&]rdr=1\b/.test(location.search)))for(let e of[f.inputBuffer,f.outputBuffer])e&&(e.resolveDepthBuffer=!1,e.resolveStencilBuffer=!1);f.addPass(new fe(n,r)),s.bloom&&f.addPass(new se(r,new qe));let m=new de({mipmapBlur:!0,luminanceThreshold:.92,luminanceSmoothing:.35,intensity:.4,radius:.72,levels:s.levels}),h=new me({mode:a===`agx`?ce.AGX:ce.ACES_FILMIC}),g=new ue({offset:.32,darkness:.25}),_=i===`low`?new Ye:null,v=s.bloom?[m,h,g]:_?[_,h,g]:[h,g],y=new se(r,...v);f.addPass(y);let b=!!o&&!s.bloom&&e.extensions.has(`EXT_color_buffer_float`);if(b)for(let e of[f.inputBuffer,f.outputBuffer])e&&(e.texture.format=p,e.texture.type=T,e.dispose());return{composer:f,bloom:s.bloom?m:null,level:i,fullPasses:s.bloom?2:1,bytesPerPx:b?4:8,msaa:Math.min(s.msaa,d),setSize(e,t){f.setSize(e,t)},setBloom(e){s.bloom&&(m.intensity=e)},setSharpen(e){_&&(_.uniforms.get(`strength`).value=e)},render(e){f.render(e)},dispose(){f.dispose()}}}var Qe={red:`#C8312B`,blue:`#2F7FD1`,pearl:`#F1F1EE`,black:`#15181C`,silver:`#AEB4BA`,yellow:`#F5B700`,seagreen:`#1F8A70`,orange:`#E06A1A`,bordeaux:`#6E1F2B`,teal:`#2AA6B8`,graphite:`#4A4F55`,cream:`#E9DFC8`},N=Qe,$e=[N.pearl,N.silver,N.black,N.graphite,N.red,N.blue,N.pearl,N.silver,N.teal,N.bordeaux,N.cream,N.seagreen],et={hatch:{q:`VH-HB-03`,name:`עירונית`,kind:`car`,seats:4,mass:1250,power:100,vmax:57,drive:`fwd`,mu:1.16,gears:6,colors:[N.red,N.yellow,N.teal,N.pearl,N.blue,N.cream],d:{L:4,W:1.73,H:1.43,wb:2.57,of:.78,hood:.95,ws:.72,roof:1.7,rw:.33,trunk:.3,nose:.72,belt:.98,tail:.95,gc:.14,wd:.63},ds:{zf:.11,pf:2.6,zr:.07,pr:4.2,fl:.9,hl:`round`,gr:`oval`,tl:`L`,doors:4,rim:`twin5`,feat:[`roofContrast`]}},sedan:{q:`VH-SD-02`,name:`משפחתית`,kind:`car`,seats:5,mass:1500,power:150,vmax:58,drive:`fwd`,mu:1.12,gears:6,colors:$e,d:{L:4.8,W:1.85,H:1.45,wb:2.8,of:.95,hood:1.42,ws:.62,roof:1.52,rw:.42,trunk:.82,nose:.72,belt:.97,tail:1,gc:.15,wd:.67},ds:{zf:.13,pf:3.1,zr:.09,pr:3.6,fl:.7,hl:`slim`,gr:`wide`,tl:`line`,doors:4,rim:`alloy`,feat:[`fin`]}},jeep:{q:`VH-SU-06`,name:`ג׳יפ`,kind:`car`,seats:5,mass:2e3,power:125,vmax:45,drive:`awd`,mu:1.06,gears:5,colors:[N.seagreen,N.cream,N.graphite,N.orange,N.pearl],d:{L:4.64,W:1.79,H:2,wb:2.794,of:.696,hood:1.15,ws:.319,roof:2.852,rw:.048,trunk:.271,nose:1.1,belt:1.3,tail:1.3,gc:.25,wd:.81},ds:{zf:.04,pf:8,zr:.03,pr:9,fl:.6,hl:`round`,gr:`ribs`,tl:`vert`,doors:4,tumble:.05,rim:`offroad`,feat:[`roofContrast`,`spare`,`cladding`,`rails`]},doors:[[2.562,3.441,.45,1.88],[1.692,2.523,.45,1.88]]},pickup:{q:`VH-PK-02`,name:`טנדר`,kind:`car`,seats:5,mass:2100,power:130,vmax:48.6,drive:`awd`,mu:1.06,gears:6,colors:[N.pearl,N.silver,N.graphite,N.bordeaux,N.blue],d:{L:5.33,W:1.86,H:1.82,wb:3.08,of:.918,hood:1.402,ws:.543,roof:1.53,rw:.099,trunk:1.757,nose:1.02,belt:1.22,tail:1.18,gc:.23,wd:.78,floor:.88},ds:{zf:.08,pf:5,zr:.03,pr:8,fl:1.7,hl:`rect`,gr:`big`,tl:`vert`,doors:4,tumble:.09,rim:`offroad`,feat:[`tonneau`,`cladding`]}},sport:{q:`VH-SP-01`,name:`ספורט`,kind:`car`,seats:2,mass:1550,power:375,vmax:86,drive:`rwd`,mu:1.3,gears:6,colors:[N.red,N.yellow,N.graphite,N.black,N.blue,N.seagreen],d:{L:4.47,W:1.94,H:1.27,wb:2.682,of:.854,hood:1.689,ws:.795,roof:.596,rw:.795,trunk:.596,nose:.635,belt:.913,tail:.943,gc:.11,wd:.7},ds:{zf:.2,pf:2.3,zr:.12,pr:2.9,fl:1.9,hl:`slim`,gr:`intakes`,tl:`line`,doors:2,tumble:.24,rim:`sport`,feat:[`stripes`,`spoiler`,`quad`]},doors:[[1.44,2.732,.258,1.21]]},wedge:{q:`VH-SP-05`,name:`מכונית־על "טריז"`,kind:`car`,seats:2,mass:1600,power:520,vmax:94,drive:`awd`,mu:1.42,gears:6,colors:[`#8fd31a`,`#ff6d10`,`#ffc40c`],d:{L:4.78,W:2,H:1.13,wb:2.7,of:1.1,hood:1.12,ws:1,roof:.62,rw:1.3,trunk:.74,nose:.4,belt:.8,tail:.96,gc:.11,wd:.69},ds:{zf:.13,pf:2.5,zr:.07,pr:2.2,fl:1.25,hl:`slim`,gr:`intakes`,tl:`line`,doors:2,tumble:.3,rim:`sport`,feat:[`wing`,`sideIntake`,`centerExhaust`,`superFront`,`diffuser`]},doors:[[1.98,3.26,.16,1.1]]},comet:{q:`VH-SP-06`,name:`מכונית־על "שביט"`,kind:`car`,seats:2,mass:1450,power:480,vmax:91.7,drive:`rwd`,mu:1.36,gears:6,colors:[`#4fb8e6`,`#c8102e`,`#6a34c4`,`#202328`],d:{L:4.8,W:1.98,H:1.06,wb:2.82,of:1,hood:1.3,ws:.8,roof:.45,rw:.6,trunk:1.65,nose:.34,belt:.64,tail:.72,gc:.1,wd:.66},ds:{zf:.17,pf:2.6,zr:.16,pr:2,fl:1.5,hl:`slim`,gr:`none`,tl:`line`,doors:2,tumble:.32,rim:`sport`,feat:[`fin`,`sideIntake`,`lightLine`,`superFront`,`diffuser`,`spoiler`]},doors:[[2.25,3.38,.16,1.02]]},suv:{q:`VH-SU-02`,name:`רכב שטח`,kind:`car`,seats:7,mass:1900,power:180,vmax:55.5,drive:`awd`,mu:1.1,gears:6,colors:$e,d:{L:4.81,W:1.9,H:1.7,wb:2.826,of:.922,hood:1.202,ws:.651,roof:2.425,rw:.23,trunk:.301,nose:.929,belt:1.087,tail:1.067,gc:.2,wd:.74},ds:{zf:.09,pf:4.6,zr:.05,pr:5.5,fl:1.5,hl:`rect`,gr:`big`,tl:`vert`,doors:4,tumble:.12,rim:`twin5`,feat:[`rails`,`cladding`]}},minivan:{q:`VH-MV-02`,name:`מיניוואן`,kind:`car`,seats:7,mass:1600,power:110,vmax:52.8,drive:`fwd`,mu:1.06,gears:6,colors:$e,d:{L:4.53,W:1.83,H:1.66,wb:2.754,of:.87,hood:.844,ws:.906,roof:2.309,rw:.195,trunk:.275,nose:.85,belt:1.008,tail:.988,gc:.15,wd:.68},ds:{zf:.1,pf:3.4,zr:.04,pr:6,fl:.6,hl:`wrap`,gr:`wide`,tl:`vert`,doors:4,tumble:.1,rim:`alloy`,feat:[`pano`]}},luxury:{q:`VH-PR-02`,name:`יוקרה`,kind:`car`,seats:5,mass:2050,power:320,vmax:69.4,drive:`rwd`,mu:1.18,gears:6,colors:[N.black,N.silver,N.graphite,N.pearl,N.bordeaux],d:{L:5.15,W:1.92,H:1.48,wb:3.13,of:.959,hood:1.565,ws:.666,roof:1.666,rw:.454,trunk:.798,nose:.73,belt:.99,tail:1.03,gc:.14,wd:.7},ds:{zf:.14,pf:3,zr:.1,pr:3.4,fl:.8,hl:`split`,gr:`big`,tl:`line`,doors:4,rim:`multi`,feat:[`pano`,`chromeLine`]}},ev:{q:`VH-SD-06`,name:`חשמלית`,kind:`car`,seats:5,mass:1850,power:300,vmax:62.5,drive:`awd`,mu:1.2,gears:1,ev:!0,colors:[N.pearl,N.black,N.silver,N.blue,N.red],d:{L:4.72,W:1.85,H:1.44,wb:2.871,of:.855,hood:1.052,ws:1.003,roof:1.298,rw:.698,trunk:.669,nose:.66,belt:.95,tail:.98,gc:.14,wd:.67},ds:{zf:.15,pf:2.5,zr:.09,pr:3.2,fl:.7,hl:`slim`,gr:`none`,tl:`L`,doors:4,rim:`aero`,feat:[`glassRoof`]},doors:[[2.576,3.619,.29,1.38],[1.593,2.537,.29,1.38]]},oldpickup:{q:`VH-GV-01`,name:`הטנדר הישן`,kind:`car`,seats:2,mass:1900,power:110,vmax:41.7,drive:`rwd`,mu:.98,gears:4,colors:[`#2c62a6`],d:{L:4.98,W:2,H:1.78,wb:2.97,of:.86,hood:1.56,ws:.3,roof:.76,rw:.08,trunk:2.28,nose:1.08,belt:1.2,tail:1.12,gc:.22,wd:.72,floor:.78},ds:{zf:.06,pf:3.2,zr:.025,pr:7,fl:1.2,hl:`round`,gr:`ribs`,tl:`round`,doors:2,tumble:.06,rim:`steel`,feat:[`oldCargo`,`chromeBumpers`,`whiteRoof`]},doors:[[2.28,3.3,.38,1.74]]},taxi:{q:`VS-TX-01`,name:`מונית`,kind:`car`,seats:5,mass:1550,power:140,vmax:55.5,drive:`fwd`,mu:1.1,gears:6,colors:[N.yellow],livery:`taxi`,d:{L:4.8,W:1.85,H:1.45,wb:2.8,of:.95,hood:1.42,ws:.62,roof:1.52,rw:.42,trunk:.82,nose:.72,belt:.97,tail:1,gc:.15,wd:.67},ds:{zf:.13,pf:3.1,zr:.09,pr:3.6,fl:.7,hl:`rect`,gr:`slit`,tl:`line`,doors:4,rim:`van`,feat:[`taxiSign`]}},police:{q:`VS-PL-01`,name:`ניידת`,kind:`car`,seats:5,mass:1700,power:270,vmax:68,drive:`rwd`,mu:1.22,gears:6,colors:[N.pearl],livery:`police`,siren:!0,d:{L:4.9,W:1.86,H:1.47,wb:2.85,of:.96,hood:1.45,ws:.63,roof:1.55,rw:.43,trunk:.84,nose:.73,belt:.98,tail:1,gc:.15,wd:.67},ds:{zf:.13,pf:3.1,zr:.09,pr:3.6,fl:.7,hl:`slim`,gr:`wide`,tl:`line`,doors:4,rim:`alloy`,feat:[`pushguard`,`beacon`]}},ambulance:{q:`VS-AM-01`,name:`אמבולנס`,kind:`car`,seats:4,mass:3500,power:140,vmax:44.4,drive:`rwd`,mu:1.02,gears:6,colors:[N.pearl],livery:`ambulance`,siren:!0,d:{L:6.4,W:2.25,H:2.75,wb:3.594,of:.935,hood:.788,ws:.729,roof:4.775,rw:0,trunk:.108,nose:1,belt:1.15,tail:1.12,gc:.2,wd:.7,cab:1.28},ds:{zf:.06,pf:5.5,zr:.03,pr:9,fl:.5,hl:`rect`,gr:`slit`,tl:`vert`,doors:2,tumble:.04,rim:`van`,feat:[`beacon`,`vanBox`]}},firetruck:{q:`VS-FR-01`,name:`כבאית`,kind:`truck`,seats:6,mass:14e3,power:300,vmax:32,drive:`rwd`,mu:.95,gears:6,colors:[`#C41E1E`],livery:`fire`,siren:!0,d:{L:9.5,W:2.5,H:3.3,wb:4.8,of:1.4,hood:.3,ws:.35,roof:2.3,rw:.02,trunk:6.53,nose:1.4,belt:1.55,tail:1.4,gc:.28,wd:.95,box:3.3},ds:{zf:.05,pf:6.5,zr:.02,pr:10,fl:.4,hl:`quad`,gr:`ribs`,tl:`vert`,doors:4,tumble:.03,rim:`truck`,feat:[`beacon`,`ladder`]}},bus:{q:`BUS-01`,name:`אוטובוס`,kind:`bus`,seats:60,mass:12e3,power:220,vmax:26.4,drive:`rwd`,mu:.95,gears:6,colors:[N.seagreen,N.blue,N.teal],livery:`bus`,d:{L:12,W:2.55,H:3.1,wb:5.9,of:2.7,hood:.05,ws:.3,roof:11.55,rw:.05,trunk:.05,nose:.95,belt:1.05,tail:3,gc:.3,wd:1},ds:{zf:.018,pf:6,zr:.012,pr:8,fl:.3,hl:`rect`,gr:`slit`,tl:`vert`,doors:3,tumble:.025,rim:`bus`,feat:[`busDoors`,`destination`]}},truck:{q:`VS-DL-02`,name:`משאית`,kind:`truck`,seats:2,mass:7500,power:180,vmax:30.5,drive:`rwd`,mu:.95,gears:6,colors:[N.pearl,N.blue,N.red,N.orange],livery:`box`,d:{L:8,W:2.5,H:3.4,wb:4.533,of:1.156,hood:.178,ws:.284,roof:1.422,rw:.018,trunk:6.098,nose:1.381,belt:1.541,tail:1.381,gc:.26,wd:.95,box:3.4},ds:{zf:.05,pf:6.5,zr:.02,pr:10,fl:.4,hl:`rect`,gr:`slit`,tl:`vert`,doors:2,tumble:.03,rim:`truck`,feat:[`cargoBox`]}},tow:{q:`VS-TW-01`,name:`גרר`,kind:`truck`,seats:2,mass:5e3,power:170,vmax:36,drive:`rwd`,mu:1,gears:6,colors:[N.orange,N.yellow,N.pearl],tow:!0,d:{L:6.8,W:2.3,H:2.6,wb:3.778,of:.982,hood:.68,ws:.34,roof:.831,rw:.023,trunk:4.926,nose:1.156,belt:1.329,tail:1.059,gc:.25,wd:.95},ds:{zf:.05,pf:6.5,zr:.02,pr:10,fl:.4,hl:`rect`,gr:`ribs`,tl:`vert`,doors:2,tumble:.03,rim:`truck`,feat:[`flatdeck`,`beaconAmber`]}},motorboat:{q:`SH-MB-01`,name:`סירת מנוע`,kind:`boat`,seats:6,mass:1300,power:160,vmax:21,drive:`rwd`,mu:1,gears:1,colors:[`#f6f6f2`,`#1d6fa5`,`#c8312b`],b:{L:6,B:2.5,fb:1,draft:.45,shape:{bow:.36,stern:.06,tr:.88,sheer:.3},lv:{hull:`#f6f6f2`,stripe:`#1d6fa5`,deck:`#d8c9a8`,boot:`#1d3a63`}},parts:[{k:`box`,x0:.12,x1:1.8,y0:-.75,y1:.75,z0:1,z1:1.5,col:`#f6f6f2`,top:`#f6f6f2`},{k:`glass`,x0:0,x1:.6,y0:-1,y1:1,z0:1,z1:1.9},{k:`box`,x0:-.423,x1:-.057,y0:-.725,y1:-.125,z0:1,z1:1.45,col:`#f2efe6`,top:`#e8e2d4`},{k:`box`,x0:-.423,x1:-.057,y0:.125,y1:.725,z0:1,z1:1.45,col:`#f2efe6`,top:`#e8e2d4`},{k:`box`,x0:-2.16,x1:-1.08,y0:-.95,y1:.95,z0:1,z1:1.42,col:`#f2efe6`,top:`#e8e2d4`},{k:`motor`,x:-3},{k:`rail`,f0:.62,f1:1,h:.7},{k:`ring`,x:-2.4,y:1.05,z:1.6},{k:`flag`,x:-2,y:0,z:1.3}],nav:{mast:[-2.52,0,2.6],side:[1.92,.9,1.3],stern:[-3,0,1.4]}},yacht:{q:`SH-YT-01`,name:`יאכטה`,kind:`boat`,seats:12,mass:3e4,power:1500,vmax:15,drive:`rwd`,mu:1,gears:1,colors:[`#f6f8fa`,`#24497a`],b:{L:20,B:5.3,fb:2.1,draft:1.3,shape:{bow:.3,stern:.05,tr:.84,sheer:.6,bp:1.7,bq:.62},lv:{hull:`#f6f8fa`,stripe:`#24497a`,deck:`#c9a77a`,boot:`#24497a`}},parts:[{k:`box`,x0:-6.4,x1:4,y0:-2.12,y1:2.12,z0:2.1,z1:4.1,col:`#fbfcfd`,band:[2.75,3.75]},{k:`box`,x0:-5.2,x1:2.8,y0:-1.908,y1:1.908,z0:4.1,z1:5.9,col:`#fbfcfd`,top:`#eef1f3`,band:[4.6,5.6]},{k:`glass`,x0:4,x1:5,y0:-1.908,y1:1.908,z0:2.1,z1:4},{k:`box`,x0:-3.8,x1:-1.8,y0:-1.59,y1:1.59,z0:5.9,z1:6.15,col:`#f4f6f8`,top:`#e4e8ea`},{k:`mast`,x:-2.8,y:0,z0:6.15,z1:8.5,w:.8,col:`#e8ecee`,radar:.742},{k:`box`,x0:-6,x1:-4.2,y0:-1.272,y1:1.272,z0:4.15,z1:4.7,col:`#f2efe6`,top:`#e8e2d4`},{k:`flat`,x0:-11.2,x1:-10,w:2.1,z:.45,col:`#c9a77a`},{k:`flat`,x0:-9.4,x1:-6.4,w:1.86,z:2.13,col:`#c49a66`},{k:`tender`,x:-6.8,len:2.6},{k:`rail`,f0:.08,f1:.98,h:1},{k:`ring`,x:-8.4,y:2.12,z:2.9},{k:`flag`,x:-11,y:0,z:.9}],nav:{mast:[-2.8,0,8.5],side:[4,2.12,3.9],stern:[-10,0,2.7]}},fishboat:{q:`SH-FB-01`,name:`סירת דייגים`,kind:`boat`,seats:4,mass:9e3,power:300,vmax:8.5,drive:`rwd`,mu:1,gears:1,colors:[`#2a5a8a`,`#f2f0e8`,`#1f8a70`],b:{L:11,B:3.5,fb:.9,draft:.9,shape:{bow:.34,stern:.1,tr:.8,sheer:.45},lv:{hull:`#2a5a8a`,stripe:`#f2f0e8`,deck:`#c9a77a`,boot:`#7a2a24`}},parts:[{k:`box`,x0:-.22,x1:1.98,y0:-1.05,y1:1.05,z0:.9,z1:3,col:`#f2ead8`,top:`#e8e2d0`,band:[2.1,2.7]},{k:`mast`,x:1.1,y:0,z0:3,z1:6.1,w:1.1,col:`#d8dcde`,yard:1.05},{k:`gantry`,x:-4.18,w:1.26,h:3},{k:`box`,x0:-3,x1:-2.5,y0:-1.17,y1:-.93,z0:.9,z1:1.65,col:`#5a6268`,top:`#6a7278`},{k:`box`,x0:-3,x1:-2.5,y0:.93,y1:1.17,z0:.9,z1:1.65,col:`#5a6268`,top:`#6a7278`},{k:`hcyl`,x:-2.75,z:1.65,r:.6,w:.98,col:`#4f6a44`,end:`#c43b2f`},{k:`box`,x0:2.31,x1:3.41,y0:-.595,y1:.595,z0:.9,z1:1.12,col:`#8a7a5a`,top:`#a08e68`},{k:`box`,x0:2.64,x1:2.97,y0:1.05,y1:1.33,z0:.9,z1:1.6,col:`#3a4046`,top:`#5a6268`},{k:`box`,x0:-1.32,x1:-.99,y0:.42,y1:1.05,z0:.9,z1:1.4,col:`#e07a1f`,top:`#f08a2a`},{k:`box`,x0:-.935,x1:-.605,y0:.42,y1:1.05,z0:.9,z1:1.4,col:`#4a8ac0`,top:`#5a9ad0`},{k:`box`,x0:-.55,x1:-.22,y0:.42,y1:1.05,z0:.9,z1:1.4,col:`#e07a1f`,top:`#f08a2a`},{k:`ring`,x:2.09,y:1.05,z:2.1},{k:`flag`,x:-4.5,y:0,z:1.4}],nav:{mast:[1.1,0,6.1],side:[1.54,1.05,2.7],stern:[-5.5,0,1.9]}}},tt={van:`minivan`,hatchback:`hatch`,sports:`sport`,fire:`firetruck`,boat:`motorboat`,fishing:`fishboat`,oldtruck:`oldpickup`,pickup_old:`oldpickup`,tow_truck:`tow`,race_car:`wedge`,boat_motor:`motorboat`,shuki_coupe:`sport`},nt=Object.keys(et),rt=[`hatch`,`sedan`,`jeep`,`pickup`,`sport`,`wedge`,`comet`,`suv`,`minivan`,`luxury`,`ev`,`oldpickup`],it=[`taxi`,`police`,`ambulance`,`firetruck`,`bus`,`truck`,`tow`],at=[`motorboat`,`yacht`,`fishboat`];function ot(e){return et[e]?e:tt[e]?tt[e]:null}var st=new Map,ct=null,lt=null;function ut(){if(ct)return;let e=new Set([`id`]),t=new Set;for(let n of Object.values(et)){for(let t of Object.keys(n))e.add(t);if(n.d)for(let e of Object.keys(n.d))t.add(e)}ct=[...e],lt=[...t]}function dt(e){let t=ot(e);if(!t)return null;if(st.has(t))return st.get(t);let n=et[t];ut();let r={};for(let e of ct)r[e]=e===`id`?t:n[e];if(n.d){let e={};for(let t of lt)e[t]=n.d[t];r.d=e}if(r.len=void 0,r.w=void 0,r.h=void 0,r.wb=void 0,r.r=void 0,r.tw=void 0,r.zF=void 0,r.zR=void 0,r.track=void 0,r.taxiSign=!!(n.ds&&Array.isArray(n.ds.feat)&&n.ds.feat.includes(`taxiSign`)),n.kind===`boat`)r.len=n.b.L,r.w=n.b.B,r.h=n.b.fb+1.2,r.wb=n.b.L*.6;else{let e=n.d;r.len=e.L,r.w=e.W,r.h=e.H,r.wb=e.wb,r.r=e.wd/2,r.tw=n.kind===`car`?t===`sport`||t===`wedge`||t===`comet`?.29:t===`jeep`||t===`pickup`||t===`suv`||t===`oldpickup`?.27:t===`ambulance`?.24:.225:.3,r.zF=e.of-e.L/2,r.zR=e.of+e.wb-e.L/2,r.track=e.W-r.tw-.05}return st.set(t,r),r}var ft=new u;function P(e){return ft.set(e),[ft.r,ft.g,ft.b]}var pt=new O,mt=new O,ht=new w,gt=new Map,_t=null;function vt(e){_t=e}function yt(e){let t=gt.get(e);return!t&&_t&&(t=_t(e),t&&gt.set(e,t)),t||null}var F={head:0,tail:1,rev:2,indL:3,indR:4,sirA:5,sirB:6,aux:7,plateF:8,plateR:9},bt=[`#fff4e0`,`#ff1a12`,`#f4f4ff`,`#ffa020`,`#ffa020`,`#ff1010`,`#1a50ff`,`#ffb020`],xt=[[`pos`,3],[`nor`,3],[`uv`,2],[`col`,3],[`msk`,1],[`mr`,2],[`grp`,1],[`ao`,1],[`tint`,1]],St=class{constructor(e=4096){this.n=0,this.cap=e;for(let[t,n]of xt)this[`_`+t]=new Float32Array(e*n)}get count(){return this.n}_grow(e){let t=Math.ceil(this.cap*1.5)+16;for(;t<e;)t=Math.ceil(t*1.5);for(let[e,n]of xt){let r=new Float32Array(t*n);r.set(this[`_`+e].subarray(0,this.n*n)),this[`_`+e]=r}this.cap=t}get pos(){return this._pos.subarray(0,this.n*3)}get uv(){return this._uv.subarray(0,this.n*2)}vert(e,t,n,r,i,a,o,s=0,c=0,l){let u=this.n;u>=this.cap&&this._grow(u+1);let d=this._pos,f=this._nor,p=this._uv,m=this._col,h=this._mr;d[u*3]=e,d[u*3+1]=t,d[u*3+2]=n,f[u*3]=r,f[u*3+1]=i,f[u*3+2]=a,p[u*2]=s,p[u*2+1]=c;let g=o.c;g?(m[u*3]=g[0],m[u*3+1]=g[1],m[u*3+2]=g[2]):(m[u*3]=1,m[u*3+1]=1,m[u*3+2]=1),this._msk[u]=+!!o.m;let _=o.mr;_?(h[u*2]=_[0],h[u*2+1]=_[1]):(h[u*2]=0,h[u*2+1]=.6),this._grp[u]=o.g||0,this._ao[u]=l===void 0?o.ao==null?1:o.ao:l,this._tint[u]=o.t==null?1:o.t,this.n=u+1}addGeom(e,t,n){let r=e.index?e.toNonIndexed():e,i=r.attributes.position,a=r.attributes.normal,o=r.attributes.uv;t&&ht.getNormalMatrix(t);let s=t&&t.determinant()<0,c=i.count,l=s?[0,2,1]:[0,1,2];for(let e=0;e<c;e+=3)for(let r of l){let s=e+r;pt.fromBufferAttribute(i,s),a?mt.fromBufferAttribute(a,s):mt.set(0,1,0),t&&(pt.applyMatrix4(t),mt.applyMatrix3(ht).normalize()),this.vert(pt.x,pt.y,pt.z,mt.x,mt.y,mt.z,n,o?o.getX(s):0,o?o.getY(s):0)}r!==e&&r.dispose(),e.dispose()}box(e,t,n,r,i,a,c,l=0,u=0,d=0){let f=new k().compose(new O(e,t,n),new o().setFromEuler(new s(u,l,d,`YXZ`)),new O(1,1,1));this.addGeom(new D(r,i,a),f,c)}rbox(e,t,n,r,i,a,o,s,c=2,l=0){this.addGeom(Ct(r,i,a,o,c),new k().makeRotationY(l).setPosition(e,t,n),s)}cyl(e,t,n,r,i,a,o,s,c=12,l=!1){let u=new te(i,r,a,c,1,l),d=new k;o===`x`?d.makeRotationZ(-Math.PI/2):o===`z`&&d.makeRotationX(Math.PI/2),d.setPosition(e,t,n),this.addGeom(u,d,s)}tri(e,t,n,r){let i=t[0]-e[0],a=t[1]-e[1],o=t[2]-e[2],s=n[0]-e[0],c=n[1]-e[1],l=n[2]-e[2],u=a*l-o*c,d=o*s-i*l,f=i*c-a*s,p=Math.hypot(u,d,f)||1;u/=p,d/=p,f/=p,this.vert(e[0],e[1],e[2],u,d,f,r),this.vert(t[0],t[1],t[2],u,d,f,r),this.vert(n[0],n[1],n[2],u,d,f,r)}quad(e,t,n,r,i){this.tri(e,t,n,i),this.tri(e,n,r,i)}translate(e,t,n){let r=this._pos;for(let i=0;i<this.n*3;i+=3)r[i]+=e,r[i+1]+=t,r[i+2]+=n}append(e){let t=this.n+e.n;t>this.cap&&this._grow(t);for(let[t,n]of xt)this[`_`+t].set(e[`_`+t].subarray(0,e.n*n),this.n*n);this.n=t}build(e){let t=this.n,n=(e,n)=>this[`_`+e].slice(0,t*n),r=new S;if(r.setAttribute(`position`,new f(n(`pos`,3),3)),r.setAttribute(`normal`,new f(n(`nor`,3),3)),e===`paint`){r.setAttribute(`uv`,new f(n(`uv`,2),2));let e=new Float32Array(t*4),i=this._col,a=this._msk;for(let n=0;n<t;n++)e[n*4]=i[n*3],e[n*4+1]=i[n*3+1],e[n*4+2]=i[n*3+2],e[n*4+3]=a[n];r.setAttribute(`aPaint`,new f(e,4)),r.setAttribute(`aDoor`,new f(n(`grp`,1),1)),r.setAttribute(`aAO`,new f(n(`ao`,1),1))}else e===`plain`?(r.setAttribute(`aDoor`,new f(n(`grp`,1),1)),r.setAttribute(`aTint`,new f(n(`tint`,1),1))):e===`detail`&&(r.setAttribute(`color`,new f(n(`col`,3),3)),r.setAttribute(`aMR`,new f(n(`mr`,2),2)),r.setAttribute(`aGrp`,new f(n(`grp`,1),1)));return r.computeBoundingSphere(),r.computeBoundingBox(),r}};function Ct(e,t,n,r,i=2){r=Math.min(r,e/2-.001,t/2-.001,n/2-.001);let a=new D(e,t,n,i*2+1,i*2+1,i*2+1),o=a.attributes.position,s=a.attributes.normal,c=e/2-r,l=t/2-r,u=n/2-r,d=new O,f=new O;for(let e=0;e<o.count;e++){d.fromBufferAttribute(o,e),f.set(Math.max(-c,Math.min(c,d.x)),Math.max(-l,Math.min(l,d.y)),Math.max(-u,Math.min(u,d.z)));let t=d.clone().sub(f);t.lengthSq()<1e-12||(t.normalize(),o.setXYZ(e,f.x+t.x*r,f.y+t.y*r,f.z+t.z*r),s.setXYZ(e,t.x,t.y,t.z))}return a}var wt=null;function Tt(e){wt=e}var Et=null,Dt=0;function Ot(e,t,n){let r=e.children;for(let e=0;e<r.length;e++){let i=r[e],a=i.geometry,o=a&&a.userData;if(!a||o&&o.tcL1)continue;let s=i.isInstancedMesh?i.material&&i.material.userData&&i.material.userData.tcRole===`detail`?`wheel`:null:n.role(i),c=s&&t[s];c&&(n.orig[e]=a,i.geometry=c)}n.on=!0}function kt(e,t){let n=e.children;for(let e=0;e<n.length;e++){let r=n[e];t.orig[e]&&r.geometry&&r.geometry.userData&&r.geometry.userData.tcL1&&(r.geometry=t.orig[e]),t.orig[e]=null}t.on=!1}function At(e,t,n,r){let i=r.parent;if(!i||!n)return;let a=e.userData.U,o=i.matrixWorld.elements,s=n.position.x-o[12],c=n.position.y-o[13],l=n.position.z-o[14],u=s*s+c*c+l*l,d=e.userData.type;if(d&&wt&&i.children.length){let t=e.userData.lodSt;t||=e.userData.lodSt={on:!1,orig:[],role:t=>{let n=t.material;if(!t.isMesh||!n||!n.userData)return null;if(n===e)return`shell`;let r=n.userData.tcRole;return r===`glass`||r===`detail`||r===`lights`?r:null}};let n=r.geometry,a=!!(n&&n.userData&&n.userData.tcL1);if(!a&&t.on&&kt(i,t),!a&&u>1764&&u<4624){let e=wt(d);e&&Ot(i,e,t)}else a&&(u<1296||u>5184)&&kt(i,t)}if(!a||!a.uOcc)return;let f=e.userData.lightsU;if(f===void 0){f=null;for(let e=0;e<i.children.length;e++){let t=i.children[e].material;if(t&&t.userData&&t.userData.U&&t.userData.U.uL){f=t.userData.U.uL.value;break}}e.userData.lightsU=f}let p=f?+(f[0]>.05):1;if(p&&u<400&&((!Et||!Et.parent)&&--Dt<=0&&(Et=t&&t.getObjectByName&&t.getObjectByName(`yosef-root`)||null,Dt=90),Et&&Et.visible!==!1)){let t=e.userData.seat;if(t){let e=o[0]*t[0]+o[4]*t[1]+o[8]*t[2]+o[12],n=o[1]*t[0]+o[5]*t[1]+o[9]*t[2]+o[13],r=o[2]*t[0]+o[6]*t[1]+o[10]*t[2]+o[14],i=Et.position,a=i.x-e,s=i.y-n,c=i.z-r;a*a+s*s+c*c<2.6&&(p=0)}}a.uOcc.value=p}var jt=e=>e<0?0:e>1?1:e,Mt=(e,t,n)=>{let r=jt((n-e)/(t-e));return r*r*(3-2*r)},Nt=(e,t,n)=>e+(t-e)*n,Pt={UNDER:2,ROCK:4,SHOULDER:10,LEDGE:11,BAND0:11,BAND1:15,CORNER0:15,CORNER1:18,TOP0:18},Ft={0:null,1:[0,2,4,6,8,10,11,13,15,17,18,20,22,25],2:[0,4,8,11,15,18,22,25]};function It(e,t,n){let r=e.L,i=e.W,a=e.H,o=e.wd/2,s=e.of,c=e.of+e.wb,l=e.hood,u=l+e.ws,d=u+e.roof,f=d+e.rw,p=e.rw<.06,m=n===`car`,h=!m||a>2.2,g=e.gc,_=e.belt,v=e.nose,y=e.tail,b=o+(h?.055:a>1.6?.06:.04),x=t.tumble==null?.17:t.tumble,S=Math.min(.62,x*2.1+.02),C=h?.06:Math.min(.085,.05+(a-1)*.05),w=m&&!p?.025+(t.fl||.7)*.008:0,T=m?.028:.012,E=m?.022:.01,D=m?.02:.01,O=h?.012:.02,k=jt(((t.pf||3)-4)/4),ee=h?.014:Nt(.04,.014,k),te=h?.05:.045,A=Math.max(.04,t.zf*r*(m?.62:1)),ne=Math.max(.04,t.zr*r*(m?.55:1)),re=(t.pf||3)*(m?1.3:1),ie=(t.pr||3.5)*(m?1.4:1),j=g+(v-g)*.42,M=g+(Math.min(y,_)-g)*.48,ae=m?Math.min(.17,t.zf*r*.22+.04):.05,oe=m?.06:.03,se=m&&!p?Math.min(.11,t.zr*r*.25+.03):.025,ce=m?.07:.03,le=m?.055:.03,ue=m&&e.hood>.5?.35:e.hood<.4?0:Math.max(.03,Math.min(.35,e.ws/Math.max(.3,a-v))),de=m?Math.max(0,(ae-le)/Math.max(.1,v-le-j)):.04;function fe(e){if(e>=j){let t=v-le;if(e<=t)return de*(e-j);let n=de*(t-j);if(e<=v){let r=(e-t)/le;return n+le*(1-Math.sqrt(Math.max(0,1-r*r)))}return n+le+(e-v)*ue}let t=jt((j-e)/Math.max(.05,j-g));return oe*t*t}let pe=Math.min(y,_+.05),me=M+Math.min(.12,(pe-M)*.32),he=m?p?.018:.03:0;function ge(e){if(e>=M){let t=.006*jt((e-M)/Math.max(.02,me-M))**2;return e>me&&(t+=he*Mt(me,me+.022,e)+Math.max(0,se-he-.006)*jt((e-me)/Math.max(.05,pe-me))**1.6),t+Math.max(0,e-pe)*(p?.04:.3)}let t=jt((M-e)/Math.max(.05,M-g));return ce*t*t}function _e(e){let t,n;if(e>=fe(v))t=ue>0?v+(e-fe(v))/ue:1e9;else{let n=j,r=v;for(let t=0;t<18;t++){let t=(n+r)/2;fe(t)<=e?n=t:r=t}t=n}return n=e>=oe?-1:j-Math.sqrt(Math.max(0,e)/oe)*(j-g),[n,t]}function ve(e){let t=r-e,n,i,a=p?.04:.3,o=ge(pe);if(t>=o)n=pe+(t-o)/a;else{let e=M,r=pe;for(let n=0;n<18;n++){let n=(e+r)/2;ge(n)<=t?e=n:r=n}n=e}return i=t>=ce?-1:M-Math.sqrt(Math.max(0,t)/ce)*(M-g),[i,n]}let ye=(e,t)=>(1-(1-jt(e))**t)**(1/t);function be(e,t){let n=1,i=e-fe(t),a=e+ge(t);return i<A&&(n=Math.min(n,i<=0?0:ye(i/A,re))),a>r-ne&&(n=Math.min(n,a>=r?0:ye((r-a)/ne,ie))),n}function xe(e){return be(e,j)}let Se=e=>{let t=0;for(let n of[s,c]){let r=Math.abs(e-n)/(b*1.55);r<1&&(t=Math.max(t,.5+.5*Math.cos(r*Math.PI)))}return t},Ce=e=>_+w*Mt(l,p?r:f,e);function we(e){let t;if(e<l){let n=jt(e/Math.max(.1,l));t=Nt(v-(m?.035:.02),Ce(l),n*(1.15-.15*n))}else if(p||e<f)t=Ce(e);else{let n=jt((e-f)/Math.max(.1,r-f));t=Nt(Ce(f),Math.min(y,Ce(f)+.06)-.02,n**.9)}if(m)for(let n of[s,c]){let r=Math.abs(e-n),i=b*1.6;if(r<i){let e=o+b+.06;e>t&&(t+=(e-t)*(.5+.5*Math.cos(r/i*Math.PI)))}}return t}let Te=a-E*.3,Ee=e=>we(e)+C*.7+T,De=e=>we(e)+C*.7+D;function Oe(t){if(t<=l)return Ee(t);if(t<u){let n=(t-l)/e.ws,r=Ee(l),i=.84,a=2/1.8399999999999999,o=n<=i?a*n:a*i+a*(n-i)-a*(n-i)*(n-i)/.32000000000000006;return r+(Te-r)*(o+.025*Math.sin(Math.PI*n))}if(t<=d||p){let e=p?r:d,n=jt((t-u)/Math.max(.1,e-u));return Te+E*Math.sin(Math.PI*Math.min(1,n*1.02))*.7-(p?.01*n**3:0)}if(t<f){let n=(t-d)/e.rw,r=De(f);return Te-(Te-r)*n**1.35}return De(t)+(m?.012*Mt(r-.45,r-.08,t):0)}function ke(e){let t=g+.015,n=s-b*.6,i=r-c-b*.6;e<n&&(t+=Math.min(.14,(v-g)*.22)*(1-e/Math.max(.05,n))**2),e>r-i&&(t+=Math.min(.2,(y-g)*.2)*(1-(r-e)/Math.max(.05,i))**2);for(let n of[s,c]){let r=Math.abs(e-n);r<b&&(t=Math.max(t,o+Math.sqrt(b*b-r*r)))}return t}let Ae=e=>i/2+Se(e)*(t.fl||.7)*.008;function je(e){e=Math.max(0,Math.min(r,e));let n=ke(e),i=we(e),a=Oe(e),o=Ae(e),s=o-(h?.025:Nt(.04,.022,k)),c=o-ee,f=Math.max(.008,Math.min(te,(i-n)*.22)),m=Math.max(i,a-(e>u&&(e<d||p)?E:e<l?T:D)-C*.75),g=m-i,_=Mt(0,.05,g),v=O*_,y=Array(26);y[0]=[0,n],y[1]=[s*.55,n],y[2]=[s-f,n],y[3]=[s-f*.29,n+f*.29],y[4]=[s,n+f];let b=Se(e)*(t.fl||.7)*.008,x=[.14,.34,.56,.75,.81,1],w=.78;for(let e=0;e<6;e++){let t=x[e],r=n+f+(i-n-f)*t,a;a=t<=.46?s+(o-s)*Math.sin(t/.46*Math.PI*.5):t<=w?o-(o-c)*.22*((t-.46)/.32)**2:o-(o-c)*(.22+.78*((t-w)/.21999999999999997)**1.15),a+=b*Math.sin(Math.PI*Math.min(1,t*1.6)),y[5+e]=[a,r]}let A=c-v,ne=i+.004*_,re=A-g*S;y[11]=[A,ne];for(let e=1;e<=4;e++){let t=e/4;y[11+e]=[Nt(A,re,t)+.01*Math.sin(Math.PI*t)*_,Nt(ne,m,t)]}let ie=y[15],j=g>1e-4?-S:0,M=m+C*.72,oe=[Math.max(0,ie[0]-C),M],ce=(oe[1]-ie[1])/1,le=[ie[0]+j*ce,oe[1]];for(let e=1;e<=3;e++){let t=e/3,n=(1-t)*(1-t),r=2*(1-t)*t,i=t*t;y[15+e]=[n*ie[0]+r*le[0]+i*oe[0],n*ie[1]+r*le[1]+i*oe[1]]}let ue=[.16,.33,.5,.66,.8,.92,1],de=Math.max(a,M-.06);for(let e=0;e<7;e++){let t=ue[e];y[19+e]=[oe[0]*(1-t),M+(de-M)*(1-(1-t)*(1-t))]}if(y[25][0]=0,e<ae+.6||e>r-se-.6){let[t,n]=e<ae+.6?_e(e):[-1,1e9],i=n,[a,o]=e>r-se-.6?ve(e):[-1,1e9],s=Math.max(t,a),c=Math.min(i,o);for(let e=0;e<26;e++)y[e][1]=Math.max(s,Math.min(c,y[e][1]))}for(let t=0;t<26;t++)y[t][0]*=be(e,y[t][1]);return{pts:y,g:_,bh:g,hw:o*be(e,i),yt:de,yb:n,yShoulder:i,yE:m}}let Me=Math.max(120,Math.round(r/.015)),Ne=Array(Me+1);return{L:r,W:i,H:a,r:o,dA:s,dB:c,k0:l,k1:u,k2:d,k3:f,Hr:Te,deck:y,boxy:p,ra:b,rC:C,tanA:S,gc:g,belt:_,nose:v,tail:y,big:h,isCar:m,section:je,ytop:Oe,ySh:we,yb:ke,taper:xe,taperY:be,archFac:Se,recF:fe,recR:ge,tableAt:e=>{let t=Math.max(0,Math.min(Me,e/r*Me)),n=Math.min(Me-1,Math.floor(t)),i=t-n;return Ne[n]||(Ne[n]=je(n/Me*r)),Ne[n+1]||(Ne[n+1]=je((n+1)/Me*r)),[Ne[n],Ne[n+1],i]},recTopF:ae,recTopR:se,zfL:A,zrL:ne}}function Lt(e,t,n=[]){let r=e.L,i=[],a=t===2?10:Math.round(t===1?12+r*1.4:16+r*3.6);for(let e=0;e<=a;e++)i.push(e/a*r);(t===2?[.03,.12,.35]:t===1?[.02,.09,.3,.6]:[.006,.025,.06,.12,.22,.38,.6]).forEach((n,a)=>{i.push(n*e.zfL,r-n*e.zrL),a<(t?2:4)&&i.push(n*e.zfL+e.recTopF*n,r-n*e.zrL-e.recTopR*n)});let o=[e.k0,e.k1,e.k2,e.k3];for(let e of o)e>.02&&e<r-.02&&(i.push(e),t||i.push(e-.035,e+.035));let s=t===2?[-1,0,1]:t===1?[-1,-.6,0,.6,1]:[-1.02,-.9,-.66,-.36,0,.36,.66,.9,1.02];for(let t of[e.dA,e.dB])for(let n of s)i.push(t+n*e.ra);for(let e of n)i.push(e);i.sort((e,t)=>e-t);let c=[],l=t===2?.06:t===1?.045:.014;for(let e of i)e>=0&&e<=r&&(!c.length||e-c[c.length-1]>l)&&c.push(e);return c[0]>0&&c.unshift(0),c[c.length-1]<r&&c.push(r),c}function Rt(e,t,n,r){let i=Ft[n]||Array.from({length:26},(e,t)=>t),a=i.length,o=t.length,s=new Float32Array(o*a*2),c=[];for(let n=0;n<o;n++){let r=e.section(t[n]);c.push(r);for(let e=0;e<a;e++){let t=r.pts[i[e]];s[(n*a+e)*2]=t[0],s[(n*a+e)*2+1]=t[1]}}let l=n=>t[n]-e.L/2,u=e=>i[e]<Pt.UNDER?0:1,d=[new Float32Array(o*a*3),new Float32Array(o*a*3)],f=(e,t,n,r,i,o)=>{let s=(t*a+n)*3;e[s]+=r,e[s+1]+=i,e[s+2]+=o};for(let e=0;e<o-1;e++)for(let t=0;t<a-1;t++){let n=s[(e*a+t)*2],r=s[(e*a+t)*2+1],i=l(e),o=s[(e*a+t+1)*2],c=s[(e*a+t+1)*2+1],p=l(e),m=s[((e+1)*a+t)*2],h=s[((e+1)*a+t)*2+1],g=l(e+1),_=s[((e+1)*a+t+1)*2],v=s[((e+1)*a+t+1)*2+1],y=l(e+1),b=_-n,x=v-r,S=y-i,C=o-m,w=c-h,T=p-g,E=w*S-T*x,D=T*b-C*S,O=C*x-w*b,k=d[u(t)];f(k,e,t,E,D,O),f(k,e,t+1,E,D,O),f(k,e+1,t,E,D,O),f(k,e+1,t+1,E,D,O)}for(let e of d)for(let t=0;t<o*a;t++){let n=t*3,r=Math.hypot(e[n],e[n+1],e[n+2]);r>1e-12&&(e[n]/=r,e[n+1]/=r,e[n+2]/=r)}for(let e=0;e<o;e++)for(let t of[0,a-1])for(let n of d){let r=(e*a+t)*3;n[r]=0;let i=Math.hypot(n[r+1],n[r+2])||1;n[r+1]/=i,n[r+2]/=i}let p=new Float32Array(24),m=(n,r,i,o,c)=>{let l=(r*a+i)*2,u=(r*a+i)*3,d=n*6;p[d]=c*s[l],p[d+1]=s[l+1],p[d+2]=t[r]-e.L/2,p[d+3]=c*o[u],p[d+4]=o[u+1],p[d+5]=o[u+2]};for(let e=0;e<o-1;e++)for(let n=0;n<a-1;n++){let o=s[(e*a+n)*2],l=s[(e*a+n)*2+1],f=s[(e*a+n+1)*2],h=s[(e*a+n+1)*2+1],g=s[((e+1)*a+n)*2],_=s[((e+1)*a+n)*2+1],v=s[((e+1)*a+n+1)*2],y=s[((e+1)*a+n+1)*2+1],b=Math.abs(o-f)+Math.abs(l-h),x=Math.abs(g-v)+Math.abs(_-y),S=Math.abs(o-g)+Math.abs(l-_)+Math.abs(t[e+1]-t[e]);if(b<1e-5&&x<1e-5||S<1e-6)continue;let C=d[u(n)];for(let a=1;a>=-1;a-=2)m(0,e,n,C,a),m(1,e,n+1,C,a),m(2,e+1,n,C,a),m(3,e+1,n+1,C,a),r(e,i[n],i[n+1],a,p,t,c)}return{secs:c}}function zt(e){let t=e.L,n=(e,t,n,r)=>{let i=0;for(let a=n;a<r;a++){let n=e[a],r=e[a+1],o=n[1],s=r[1];if(t>=o&&t<=s||t>=s&&t<=o){let e=Math.abs(s-o)<1e-7?0:(t-o)/(s-o),a=n[0]+(r[0]-n[0])*e;a>i&&(i=a)}}return i};function r(r,i,a=[2,18]){let[o,s,c]=e.tableAt(Math.max(0,Math.min(t,r)));return n(o.pts,i,a[0],a[1])*(1-c)+n(s.pts,i,a[0],a[1])*c}let i=[0,25];function a(n,a){let o=Math.min(t*.5,e.dA+.2),s=0,c=-1,l=Math.max(n,.004);for(let e=0;e<=o;e+=.04)if(r(e,a,i)>=l){c=e,s=Math.max(0,e-.04);break}if(c<0)return null;for(let e=0;e<11;e++){let e=(s+c)/2;r(e,a,i)>=l?c=e:s=e}return c}function o(n,a){let o=Math.max(t*.5,e.dB-.2),s=-1,c=t,l=Math.max(n,.004);for(let e=t;e>=o;e-=.04)if(r(e,a,i)>=l){s=e,c=Math.min(t,e+.04);break}if(s<0)return null;for(let e=0;e<11;e++){let e=(s+c)/2;r(e,a,i)>=l?s=e:c=e}return s}let s=(e,t)=>{for(let n=25;n>9;n--){let[r,i]=e[n],[a,o]=e[n-1];if(t>=r&&t<=a){let e=(t-r)/Math.max(1e-7,a-r);return i+(o-i)*e}}return e[10][1]};function c(n,r){let[i,a,o]=e.tableAt(Math.max(0,Math.min(t,n)));return s(i.pts,r)*(1-o)+s(a.pts,r)*o}let l=e=>e-t/2;return{sideX:r,frontD:a,rearD:o,topY:c,F:(e,t)=>{let n=a(Math.abs(e),t);return n==null?null:[e,t,l(n)]},R:(e,t)=>{let n=o(Math.abs(e),t);return n==null?null:[e,t,l(n)]},S:(e,t,n=1)=>[n*r(e,t),t,l(e)],T:(e,t)=>[t,c(e,Math.abs(t)),l(e)],z:l}}var Bt=Math.PI*2,I=(e,t,n)=>({c:P(e),mr:[t,n]}),L={side:I(`#2a2b2e`,0,.72),tread:I(`#232427`,0,.9),groove:I(`#0c0d0e`,0,.96),band:I(`#34363a`,0,.86),lug:I(`#2c2d30`,0,.88)},R={barrel:I(`#2c2e31`,.55,.58),shield:I(`#121314`,.2,.85),disc:I(`#8a8e93`,.95,.4),discEdge:I(`#5d6166`,.9,.5),vent:I(`#1b1c1e`,.5,.7),hat:I(`#4a4d52`,.85,.5),chrome:I(`#e4e8eb`,1,.08),nut:I(`#cfd4d9`,1,.18),nutDark:I(`#2a2c30`,.8,.3),hole:I(`#0b0c0d`,0,.9)},z={silver:I(`#c3c8cd`,.86,.3),silverD:I(`#8f959b`,.85,.4),hyper:I(`#aeb4ba`,.95,.22),hyperD:I(`#7d8389`,.9,.32),mach:I(`#d9dde1`,1,.26),graph:I(`#40444a`,.75,.32),graphD:I(`#26292d`,.7,.42),gun:I(`#8e949a`,.85,.34),gunD:I(`#5a5f65`,.8,.42),black:I(`#17191c`,.35,.42),white:I(`#ece7da`,.05,.36),whiteD:I(`#c9c4b8`,.05,.45),steel:I(`#aab0b6`,.6,.4),steelD:I(`#7e848a`,.6,.5),truck:I(`#d6d7d2`,.3,.38),truckD:I(`#a9aaa5`,.3,.48),aero:I(`#2e3136`,.45,.34),aeroL:I(`#8f969d`,.8,.3)},Vt={alloy:{ar:.66,lip:.74,tyre:`road`,sp:{n:5,kind:`single`,wH:.13,wL:.22,dep:.2,th:.034},face:z.silver,side:z.silverD,lipF:z.silver,cap:z.silver,ring:z.black,disc:.8,lugs:5},twin5:{ar:.68,lip:.76,tyre:`road`,sp:{n:5,kind:`twin`,wH:.065,wL:.09,gap:.16,dep:.22,th:.03},face:z.mach,side:z.graphD,lipF:z.mach,cap:z.black,ring:z.mach,disc:.8,lugs:5,flatTop:!0},multi:{ar:.7,lip:.78,tyre:`road`,sp:{n:15,kind:`single`,wH:.036,wL:.05,dep:.13,th:.026},face:z.hyper,side:z.hyperD,lipF:z.mach,cap:z.hyper,ring:z.black,disc:.8,lugs:5},sport:{ar:.74,lip:.86,tyre:`sport`,sp:{n:5,kind:`y`,wH:.12,wL:.072,gap:.2,dep:.24,th:.032},face:z.graph,side:z.graphD,lipF:z.mach,cap:z.black,ring:z.mach,disc:.86,lugs:5},offroad:{ar:.53,lip:.6,tyre:`at`,sp:{n:6,kind:`single`,wH:.17,wL:.2,dep:.07,th:.04},face:z.gun,side:z.gunD,lipF:z.mach,cap:z.black,ring:z.gun,disc:.78,lugs:6,hub:.46},aero:{ar:.71,lip:.8,tyre:`road`,cover:`aero`,lipF:z.aero,lugs:5},steel:{ar:.54,lip:.64,tyre:`classic`,cover:`steel`,lipF:z.white,lugs:5},van:{ar:.6,lip:.68,tyre:`road`,cover:`van`,lipF:z.steel,lugs:6},truck:{ar:.62,lip:.6,tyre:`truck`,cover:`truck`,lipF:z.truck,lugs:10},bus:{ar:.62,lip:.6,tyre:`truck`,cover:`bus`,lipF:z.truck,lugs:10}},Ht={turbine:`aero`,mesh:`multi`,classic:`steel`},Ut={road:{te:.74,gx:.36,gw:.07},sport:{te:.8,gx:.34,gw:.08,sq:!0},classic:{te:.7,gx:.34,gw:.06},at:{te:.8,gx:.3,gw:.08,sq:!0,lugs:16},truck:{te:.82,gx:.38,gw:.07,sq:!0}};function Wt(e,t,n,r,i,a,o){let s=t[i],c=t[a],l=t[o],u=c[0]-s[0],d=c[1]-s[1],f=c[2]-s[2],p=l[0]-s[0],m=l[1]-s[1],h=l[2]-s[2],g=d*h-f*m,_=f*p-u*h,v=u*m-d*p;if(g*g+_*_+v*v<1e-14)return;let y=g*(n[i][0]+n[a][0]+n[o][0])+_*(n[i][1]+n[a][1]+n[o][1])+v*(n[i][2]+n[a][2]+n[o][2])>=0?[i,a,o]:[i,o,a];for(let i of y)e.vert(t[i][0],t[i][1],t[i][2],n[i][0],n[i][1],n[i][2],Array.isArray(r)?r[i]:r)}function Gt(e,t,n,r){Wt(e,t,n,r,0,1,2),Wt(e,t,n,r,0,2,3)}function Kt(e,t,n,r){let i=Jt(t[0],t[1],t[2],r);Gt(e,t,[i,i,i,i],n)}function qt(e,t,n,r,i,a){let o=Jt(t,n,r,a);Wt(e,[t,n,r],[o,o,o],i,0,1,2)}function Jt(e,t,n,r){let i=t[0]-e[0],a=t[1]-e[1],o=t[2]-e[2],s=n[0]-e[0],c=n[1]-e[1],l=n[2]-e[2],u=a*l-o*c,d=o*s-i*l,f=i*c-a*s,p=Math.hypot(u,d,f)||1;return u/=p,d/=p,f/=p,r&&u*r[0]+d*r[1]+f*r[2]<0&&(u=-u,d=-d,f=-f),[u,d,f]}var B=(e,t,n)=>[e,t*Math.cos(n),t*Math.sin(n)],Yt=e=>{let t=Math.hypot(e[0],e[1],e[2])||1;return[e[0]/t,e[1]/t,e[2]/t]},Xt=(e,t)=>[e[0]-t[0],e[1]-t[1],e[2]-t[2]];function V(e,t,n,r,i=null,a=0){let o=t.length,s=[];for(let e=0;e<o-1;e++){let n=t[e+1][0]-t[e][0],r=t[e+1][1]-t[e][1],i=Math.hypot(n,r)||1;s.push([r/i,-n/i])}let c=(e,t)=>{let n=e+t;if(n===0||n===o-1||i&&i.has(n))return s[e];let r=t?s[e+1]:s[e-1],a=s[e],c=a[0]+r[0],l=a[1]+r[1],u=Math.hypot(c,l)||1;return[c/u,l/u]},l=[],u=[];for(let e=0;e<=n;e++){let t=a+e/n*Bt;l.push(Math.cos(t)),u.push(Math.sin(t))}for(let i=0;i<o-1;i++){let[a,o]=t[i],[s,d]=t[i+1],f=c(i,0),p=c(i,1);for(let t=0;t<n;t++){let n=typeof r==`function`?r(i,t):r[i];if(!n)continue;Array.isArray(n)&&(n=[n[0],n[1],n[1],n[0]]);let c=l[t],m=u[t],h=l[t+1],g=u[t+1];Gt(e,[[o,a*c,a*m],[d,s*c,s*m],[d,s*h,s*g],[o,a*h,a*g]],[[f[1],f[0]*c,f[0]*m],[p[1],p[0]*c,p[0]*m],[p[1],p[0]*h,p[0]*g],[f[1],f[0]*h,f[0]*g]],n)}}}function Zt(e,t,n,r,i,a=1,o=0){let s=[a,0,0];for(let a=0;a<r;a++){let c=o+a/r*Bt,l=o+(a+1)/r*Bt;Wt(e,[[t,0,0],B(t,n,c),B(t,n,l)],[s,s,s],i,0,1,2)}}function Qt(e,t,n,r,i,a,o,s=6){let c=B(0,t,n),l=[];for(let e=0;e<s;e++){let t=e/s*Bt+.3;l.push([c[1]+r*Math.cos(t),c[2]+r*Math.sin(t)])}for(let t=0;t<s;t++){let n=l[t],r=l[(t+1)%s],u=[0,(n[0]+r[0])/2-c[1],(n[1]+r[1])/2-c[2]];Kt(e,[[i,n[0],n[1]],[a,n[0],n[1]],[a,r[0],r[1]],[i,r[0],r[1]]],o,u)}let u=l.map(e=>Yt([1,(e[0]-c[1])*.6/r,(e[1]-c[2])*.6/r])),d=l.map(e=>[a,e[0],e[1]]);for(let[t,n,r]of[[0,1,2],[0,2,3],[0,3,4],[0,4,5]])Wt(e,[d[t],d[n],d[r]],[u[t],u[n],u[r]],o,0,1,2)}function $t(e,t,n,r,i,a,o,s=!1){let c=t.map(e=>{let t=e.w/e.rho,i=(e.w+r)/e.rho;return{tl:B(e.x,e.rho,e.phi-t),tr:B(e.x,e.rho,e.phi+t),bl:B(e.x-n,e.rho,e.phi-i),br:B(e.x-n,e.rho,e.phi+i),tg:[0,-Math.sin(e.phi),Math.cos(e.phi)]}}),l=[];for(let e=0;e<c.length-1;e++)l.push(Jt(c[e].tl,c[e].tr,c[e+1].tr,[1,0,0]));let u=c.map((e,t)=>Yt(t===0?l[0]:t===c.length-1?l[l.length-1]:[l[t-1][0]+l[t][0],l[t-1][1]+l[t][1],l[t-1][2]+l[t][2]])),d=(e,t,n)=>o?e:Yt([e[0]+t[0]*.35*n,e[1]+t[1]*.35*n,e[2]+t[2]*.35*n]);for(let t=0;t<c.length-1;t++){let n=c[t],r=c[t+1];Gt(e,[n.tl,n.tr,r.tr,r.tl],[d(u[t],n.tg,-1),d(u[t],n.tg,1),d(u[t+1],r.tg,1),d(u[t+1],r.tg,-1)],i),s||(Kt(e,[n.bl,n.tl,r.tl,r.bl],a,Xt(n.tl,n.tr)),Kt(e,[n.tr,n.br,r.br,r.tr],a,Xt(n.tr,n.tl)))}}function en(e,t,n,r,i,a,o,s){let c=t-n,l=Math.min(c*(a.sq?.26:.34),a.sq?.034:.045),u=a.te*r,d=[],f=[],p=new Set,m=(e,t,n,r)=>{r&&p.add(d.length),d.push([e,t]),f.push(n)};if(s===0){if(m(n-.006,-.8*r,L.side),m(n+c*.48,-r,L.tread),m(t,-u,L.tread),a.lugs)m(t,-.3*u,L.tread),m(t,.3*u,L.tread);else{let e=a.gx*r,n=a.gw*r;m(t,-e-n,L.groove),m(t,-e+n,L.tread),m(t,e-n,L.groove),m(t,e+n,L.tread)}m(t,u,L.tread),m(t-l,.97*r,L.side),m(n+c*.74,r*1,L.band,!0),m(n+c*.46,r*1.012,L.side,!0),m(n+.012,i+.003,L.side),m(n-.004,i-.02,L.side)}else s===1?(m(n-.004,-.8*r,L.side),m(n+c*.5,-r,L.tread),m(t,-u,L.tread),m(t,u,L.side),m(n+c*.5,r,L.side),m(n-.004,i-.012,L.side)):(m(n-.004,-.85*r,L.tread),m(t,-.7*r,L.tread),m(t,.7*r,L.side),m(n-.004,i-.008,L.side));V(e,d,o,a.lugs&&s===0?(e,t)=>e>=2&&e<=4&&(t+ +(e===3))%2?L.groove:f[e]:f,p,a.lugs?Math.PI/o:0),a.lugs&&s===0&&tn(e,t,r,u,l,c,a.lugs)}function tn(e,t,n,r,i,a,o){let s=.009;for(let c=0;c<o;c++){let l=(c+.5)/o*Bt,u=c%2==0,d=.42*Bt/o/2,f=1*r*(u?.55:.75),p=1*(r+(n-r)*.55),m=1*(n*.99+s*.4),h=t+s*.55,g=t-i*.35+s*.3,_=t-i-a*(u?.22:.13),v=l-d,y=l+d,b=B(0,1,l);Kt(e,[B(f,h-.003,v),B(p,h,v),B(p,h,y),B(f,h-.003,y)],L.lug,b),Kt(e,[B(p,h,v),B(m,g,v),B(m,g,y),B(p,h,y)],L.lug,[1,b[1],b[2]]),Kt(e,[B(m,g,v),B(m*.985,_,v),B(m*.985,_,y),B(m,g,y)],L.lug,[1,0,0]);for(let[r,a]of[[v,-1],[y,1]]){let o=[0,-Math.sin(r)*a,Math.cos(r)*a];Kt(e,[B(p,h,r),B(m,g,r),B(1*n*.96,t-i-.004,r),B(p,t-i*.3-.006,r)],L.groove,o)}}}function nn(e,t,n,r,i,a,o){o===0?V(e,[[t+.008,n-.008],[t+.003,n+.004],[t-.015,n+.003],[t-.034,-.72*r]],a,[i,i,[i,R.barrel]],new Set([2])):o===1?V(e,[[t+.005,n],[t-.016,n+.003],[t-.03,n-.04]],a,[i,R.barrel],new Set([1])):V(e,[[t+.004,n],[t-.016,n+.002]],a,[i])}function rn(e,t,n,r,i,a,o=!0){let s=t*n,c=s*.56;V(e,[[s-.004,r],[c,r]],a,[R.disc]),o&&V(e,[[s,r-.03],[s-.004,r]],a,(e,t)=>t%2?R.vent:R.discEdge),Zt(e,-.55*i,t-.03,Math.max(10,a>>1),R.shield,1)}function an(e,t,n,r,i,a,o){let s=i.cap||z.black,c=i.ring||z.black,l=i.face||i.lipF;o===0?V(e,[[t,r-.006],[n+.005,r+.002],[n,r+.009],[0,r+.013]],a,[l,c,s],new Set([1,2])):V(e,[[t,r-.01],[n,r+.004],[0,r+.016]],a,[l,s],new Set([1]))}function on(e,t,n,r,i,a,o){let s=t.sp,c=s.n,l=n-.016,u=a-.004,d=r-i,f=e=>i-.003+(d+.003)*e**1.7,p=e=>u+(l-u)*e,m=o===0?c>6||s.kind!==`single`?[0,.45,1]:[0,.3,.62,1]:[0,1],h=o===0?s.th:.012,g=o===0?s.th*.35:0,_=t.face,v=o===0?t.side:t.face,y=(e,t,n)=>({phi:e,rho:p(t),x:o===0?f(t):i+(r-.01-i)*t,w:n});for(let r=0;r<c;r++){let i=r/c*Bt;if(s.kind===`single`)$t(e,m.map(e=>y(i,e,n*(s.wH+(s.wL-s.wH)*e))),h,g,_,v,t.flatTop,o>0);else if(s.kind===`twin`)for(let r of[-1,1])$t(e,m.map(e=>{let t=p(e),a=n*(.02+s.gap*e)/t;return y(i+r*a,e,n*(s.wH+(s.wL-s.wH)*e))}),h,g,_,v,t.flatTop,o>0);else if(s.kind===`y`){$t(e,[0,.44].map(e=>y(i,e,n*s.wH*(1-.15*e))),h,g,_,v,t.flatTop,o>0);let r=o===0?[.38,.68,1]:[.38,1];for(let a of[-1,1])$t(e,r.map(e=>{let t=p(e),r=(e-.38)/.62,o=n*s.gap*r**.8/t;return y(i+a*o,e,n*s.wL*(.9+.2*r))}),h,g,_,v,t.flatTop,o>0)}}}function sn(e,t,n,r,i,a,o,s){let c=t.cover,l=r-.016;if(c===`aero`){let t=i-.006;if(s===2){V(e,[[l,i-.004],[l*.5,t+.006],[0,t+.01]],10,[z.aero,z.aeroL]);return}V(e,[[l,i-.004],[l*.86,t],[l*.3,t+.008],[0,t+.01]],s===0?o:12,[z.aero,z.aero,z.aero]);let n=s===0?5:1;for(let r=0;r<10;r++){let i=r/10*Bt,a=[];for(let e=0;e<=n;e++){let r=e/n,o=l*(.36+.56*r),s=i+.55*r*r,c=l*(.035+.05*r)/o,u=t+.008*(1-(o/l)**2)+.0035;a.push([B(u,o,s-c),B(u,o,s+c)])}for(let t=0;t<n;t++)Kt(e,[a[t][0],a[t][1],a[t+1][1],a[t+1][0]],z.aeroL,[1,0,0])}Zt(e,t+.014,l*.2,s===0?14:8,z.aeroL,1);return}let u=c===`steel`?z.white:c===`van`?z.steel:z.truck,d=c===`steel`?z.whiteD:c===`van`?z.steelD:z.truckD,f=c===`truck`||c===`bus`,p=i-(f?.07:.045),m=l-.012,h=r*(f?.52:.6),g=p+(f?.03:.022),_=r*(f?.42:.5);if(s===0)V(e,[[l,i+.003],[m-.01,p],[h+.01,p],[_,g],[_*.6,g]],o,[d,u,u,u],new Set([1,2,3]));else if(s===1)V(e,[[l,i+.003],[m,p],[h,p],[_,g],[_*.6,g]],o,[d,u,u,u],new Set([1,2]));else{let t=c===`steel`||c===`bus`?R.chrome:d;V(e,[[l,i+.003],[_,g],[0,g+.02]],10,[u,t],new Set([1]));return}let v=c===`truck`?10:c===`bus`||c===`van`?8:6,y=(m+h)/2,b=(m-h)*(f?.36:.34),x=Bt/v*(f?.2:.26),S=s===0?6:4;for(let t=0;t<v;t++){let n=(t+.5)/v*Bt,r=[];for(let e=0;e<S;e++){let t=e/S*Bt;r.push(B(p+.0015,y+Math.cos(t)*b,n+Math.sin(t)*x))}for(let t=1;t<S-1;t++)qt(e,r[0],r[t],r[t+1],R.hole,[1,0,0])}let C=t.lugs,w=_*(f?.78:.7),T=Math.min(.016,Math.max(.009,r*.05));if(c===`steel`){let t=r*.6;s===0?V(e,[[t+.002,g-.004],[t,g+.006],[t*.82,g+.03],[t*.45,g+.045],[0,g+.048]],o,[R.chrome,R.chrome,R.chrome,R.chrome],new Set([1])):V(e,[[t,g+.004],[t*.7,g+.034],[0,g+.046]],12,[R.chrome,R.chrome])}else if(c===`bus`){let t=_*.98;s===0?V(e,[[t,g],[t*.96,g+.03],[t*.6,g+.075],[t*.3,g+.085],[0,g+.088]],20,[R.chrome,R.chrome,R.chrome,R.chrome],new Set([1])):V(e,[[t,g],[t*.6,g+.07],[0,g+.085]],10,[R.chrome,R.chrome])}else{if(s===0)for(let t=0;t<C;t++)Qt(e,w,t/C*Bt,T,g-.004,g+T*1.3,R.nut);else for(let t=0;t<C;t++){let n=B(g+.006,w,t/C*Bt);qt(e,[n[0],n[1]-T,n[2]-T],[n[0],n[1]+T,n[2]],[n[0],n[1]-T,n[2]+T],R.nut,[1,0,0])}if(c===`truck`){let t=w-T*1.6;s===0?V(e,[[t,g],[t,g+.05],[0,g+.062]],12,[R.hat,z.truckD],new Set([1])):V(e,[[t,g],[t*.8,g+.06],[0,g+.065]],8,[R.hat,z.truckD])}else{let t=w-T*1.5;V(e,[[t,g],[t*.9,g+.012],[0,g+.016]],s===0?12:8,[z.black,z.black])}}}var cn=new Map;function ln(e,t,n,r){let i=Vt[n],a=Ut[i.tyre],o=new St,s=t/2,c=e*i.ar,l=s*i.lip,u=(i.sp?i.sp.n:5)===6?18:20;if(en(o,e,c,s,l,a,r===0?a.lugs?18:20:r===0?u:r===1?12:10,r),nn(o,c,l,s,i.lipF,r===0?u:r===1?12:10,r),i.cover)sn(o,i,e,c,l,s,r===0?u:12,r);else{let e=c*(i.hub||.38),t=e*.42,n=l-c*i.sp.dep;if(r===2)V(o,[[c-.016,l],[e,n+.01],[0,n+.016]],10,[i.side,i.cap||z.black]);else if(r===0?rn(o,c,i.disc,n-.045,s,u,i.sp.n<10):Zt(o,n-.03,c-.02,10,R.discEdge,1),on(o,i,c,l,n,e,r),an(o,e,t,n,i,r===0?12:10,r),r===0){let r=Math.min(.013,Math.max(.0085,c*.045)),a=(e+t)/2+.002;for(let e=0;e<i.lugs;e++)Qt(o,a,(e+.5)/i.lugs*Bt,r,n-.002,n+r*1.1,i.face===z.graph?R.nutDark:R.nut)}}let d=o.build(`detail`);return d.userData.tcLv=r,d}function un(e,t,n,r,i){let a=Ht[n]||n;Vt[a]||(a=`alloy`);let o=r?r===1?1:2:0;if(o===2)return ln(e,t,a,2);let s=`${e.toFixed(4)}:${t}:${a}`,c=cn.get(s);return c||(c={l0:null,l1:null},cn.set(s,c)),c.l1||(c.l1=ln(e,t,a,1)),o===1?c.l1:(c.l0||(c.l0=ln(e,t,a,0),c.l0.userData.tcAlt=c.l1,c.l1.userData.tcAlt=c.l0),c.l0)}Object.keys(Vt);var dn=new Map,H=(e,t,n)=>({c:P(e),mr:[t,n]}),fn=e=>({c:P(e),m:0,g:3}),pn={def:{seat:`#2d2f33`,seatC:`#3a3c41`,bol:`#26282c`,dash:`#1c1d20`,dashTop:`#26282b`,trim:`#2b2d31`,roof:`#8f8c86`,floor:`#1d1e20`,acc:`#8a9097`,wheel:`#151618`},light:{seat:`#cdc8be`,seatC:`#dad5cb`,bol:`#bdb7ac`,dash:`#1f2023`,dashTop:`#2b2d31`,trim:`#cfcac1`,roof:`#d4d0c8`,floor:`#2a2b2e`,acc:`#b0b6bc`,wheel:`#151618`,lea:!0},lux:{seat:`#7c4e30`,seatC:`#8c5b39`,bol:`#6c4228`,dash:`#1d1b1a`,dashTop:`#2a2421`,trim:`#7c4e30`,roof:`#c9c1b3`,floor:`#29231f`,acc:`#5e3c23`,wheel:`#1c1714`,lea:!0},sport:{seat:`#18191b`,seatC:`#26272a`,bol:`#8e201b`,dash:`#141517`,dashTop:`#1c1d1f`,trim:`#1c1d1f`,roof:`#232427`,floor:`#131416`,acc:`#a52a22`,wheel:`#111213`,lea:!0},old:{seat:`#a68a62`,seatC:`#b1956d`,bol:`#977c56`,dash:`#2a5590`,dashTop:`#24476f`,trim:`#2a5590`,roof:`#d0cab8`,floor:`#2a2521`,acc:`#d9dde0`,wheel:`#e6dfcc`},bus:{seat:`#2c4f86`,seatC:`#355d9a`,bol:`#8f979e`,dash:`#2a2c30`,dashTop:`#33363a`,trim:`#aeb2b5`,roof:`#d9dad7`,floor:`#55595d`,acc:`#e3b21c`,wheel:`#18191b`},work:{seat:`#3a3d42`,seatC:`#45484d`,bol:`#32353a`,dash:`#25272a`,dashTop:`#2d3034`,trim:`#5b5f65`,roof:`#9a9790`,floor:`#222325`,acc:`#8a9097`,wheel:`#151618`}},mn={luxury:`lux`,ev:`light`,sport:`sport`,wedge:`sport`,comet:`sport`,oldpickup:`old`,bus:`bus`,truck:`work`,firetruck:`work`,tow:`work`,ambulance:`work`,pickup:`work`},hn=[`#e2b593`,`#c99a76`,`#b4835f`,`#8e6045`,`#d5a883`,`#a87452`],gn=[`#2a221d`,`#15120f`,`#4a392a`,`#2f2620`,`#6d6862`,`#1c1916`],_n=[`#e8e6e0`,`#9bbadf`,`#2b3954`,`#1b1c1f`,`#7a7f86`,`#5e6a49`,`#6d2a31`,`#d6c8ad`,`#3d6f8e`],vn={police:`#26365a`,taxi:`#e8e6e0`,bus:`#9cbbe0`,ambulance:`#ecece8`,firetruck:`#1f2a3a`,truck:`#6b6f73`,tow:`#e0782a`,oldpickup:`#7b5b3b`,luxury:`#22252b`},yn=[`#2a3140`,`#3a4a63`,`#2b2b2d`,`#4a4740`];function bn(e){let t=2166136261;for(let n=0;n<e.length;n++)t^=e.charCodeAt(n),t=Math.imul(t,16777619);return t>>>0}var U=(e,t)=>[e[0]+t[0],e[1]+t[1],e[2]+t[2]],xn=(e,t)=>[e[0]-t[0],e[1]-t[1],e[2]-t[2]],W=(e,t)=>[e[0]*t,e[1]*t,e[2]*t],Sn=(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2],Cn=(e,t)=>[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]],wn=e=>Math.hypot(e[0],e[1],e[2]),Tn=e=>{let t=wn(e)||1;return[e[0]/t,e[1]/t,e[2]/t]},G=(e,t,n,r,i,a,o)=>[e[0]+t[0]*i+n[0]*a+r[0]*o,e[1]+t[1]*i+n[1]*a+r[1]*o,e[2]+t[2]*i+n[2]*a+r[2]*o];function K(e,t,n,r,i,a,o,s){let c=Cn(xn(n,t),xn(r,t));Sn(c,c)<1e-14||(Sn(c,U(U(i,a),o))>=0?(e.vert(t[0],t[1],t[2],i[0],i[1],i[2],s),e.vert(n[0],n[1],n[2],a[0],a[1],a[2],s),e.vert(r[0],r[1],r[2],o[0],o[1],o[2],s)):(e.vert(t[0],t[1],t[2],i[0],i[1],i[2],s),e.vert(r[0],r[1],r[2],o[0],o[1],o[2],s),e.vert(n[0],n[1],n[2],a[0],a[1],a[2],s)))}function En(e,t,n,r,i,a,o){let s=Tn(Cn(xn(n,t),xn(r,t)));Sn(s,s)<.5&&(s=Tn(Cn(xn(r,t),xn(i,t)))),o&&Sn(s,o)<0&&(s=W(s,-1)),K(e,t,n,r,s,s,s,a),K(e,t,r,i,s,s,s,a)}function Dn(e,t,n,r,i=!0,a=null){let o=t.length,s=[0,0,0];for(let e of t.concat(n))s=U(s,e);s=W(s,1/(2*o));for(let i=0;i<o;i++){let a=(i+1)%o,c=W(U(U(t[i],t[a]),U(n[i],n[a])),.25);En(e,t[i],t[a],n[a],n[i],r,xn(c,s))}if(i)for(let[i,s]of[[t,n],[n,t]]){let t=[0,0,0];for(let e of i)t=U(t,e);t=W(t,1/o);let n=[0,0,0];for(let e of s)n=U(n,e);n=W(n,1/o);let c=xn(t,n),l=Tn(Cn(xn(i[1],i[0]),xn(i[2],i[0])));Sn(l,c)<0&&(l=W(l,-1));for(let t=1;t<o-1;t++)K(e,i[0],i[t],i[t+1],l,l,l,a||r)}}function q(e,t,n,r,i,a,o,s,c,l){Dn(e,a.map(([e,a])=>G(t,n,r,i,o,e,a)),a.map(([e,a])=>G(t,n,r,i,s,e,a)),c,!0,l)}function On(e,t,n,r,i,a,o,s=!1,c=!1){let l=Tn(xn(n,t)),u=Tn(Cn(l,Math.abs(l[1])<.9?[0,1,0]:[1,0,0])),d=Cn(l,u),f=[];for(let e=0;e<=a;e++){let t=e/a*Math.PI*2;f.push(U(W(u,Math.cos(t)),W(d,Math.sin(t))))}for(let u=0;u<a;u++){let a=f[u],d=f[u+1],p=U(t,W(a,r)),m=U(t,W(d,r)),h=U(n,W(a,i)),g=U(n,W(d,i));if(K(e,p,h,g,a,a,d,o),K(e,p,g,m,a,d,d,o),s&&K(e,n,h,g,l,l,l,o),c){let n=W(l,-1);K(e,t,p,m,n,n,n,o)}}}function kn(e,t,n,r,i,a,o,s,c,l,u,d=[-Math.PI/2,Math.PI/2]){let f=(e,c)=>{let l=Math.cos(e),u=Math.sin(e),d=Math.cos(c),f=Math.sin(c);return[G(t,n,r,i,a*l*f,o*u,s*l*d),Tn(G([0,0,0],n,r,i,l*f/a,u/o,l*d/s))]};for(let t=0;t<l;t++){let n=d[0]+(d[1]-d[0])*t/l,r=d[0]+(d[1]-d[0])*(t+1)/l;for(let t=0;t<c;t++){let i=t/c*Math.PI*2,a=(t+1)/c*Math.PI*2,[o,s]=f(n,i),[l,d]=f(n,a),[p,m]=f(r,i),[h,g]=f(r,a);K(e,o,p,h,s,m,g,u),K(e,o,h,l,s,g,d,u)}}}function An(e,t){let n=zt(e),r=t.d.W;return{sf:n,side:(e,t)=>{for(let r=0;r<8;r++){let i=n.sideX(e,t-r*.05);if(i>.05)return i}return r*.45},roof:(e,t=0)=>Math.min(n.topY(e,Math.abs(t)),n.topY(e,0))-.05}}function jn(e,t){let n=t.d,r=t.ds,i=e.L;if(t.kind!==`car`)return 1;let a;return a=t.doors?[i-t.doors[0][1],i-t.doors[0][0]]:[e.k0+(e.k1-e.k0)*.55,(r.doors||4)>=4?e.dA+n.wb*.5:e.dA+n.wb*.62],(a[0]+a[1])/2+.1}var Mn=e=>(e.d.rw||0)<.06,Nn=(e,t)=>Mn(t)?e.L-.14:e.k3-.04,Pn=(e,t,n=.85,r=-.23)=>e+n*Math.sin(t)-r*Math.cos(t),Fn=.5,In=.355;function Ln(e,t,n){let r=t.d,i=t.kind!==`car`||t.h>2.2,a=t.kind===`bus`,o=i?Math.max(.6,r.gc+.75):r.gc+.1,s=jn(e,t),c=-r.W*.22,l=o+.42,u=i?.14:.36,d=s+.02,f=o+(i?.34:.08),p=i?.3:.8;for(;p>.08&&Pn(d,p,t.id===`oldpickup`?.64:.85)>Nn(e,t)-.03;)p-=.02;u=Math.min(u,p);let m=()=>{let t=[0,Math.cos(u),Math.sin(u)],n=[0,Math.sin(u),-Math.cos(u)],r=[c,l,d-e.L/2];return{U:t,F:n,H:r,sh:G(r,[1,0,0],t,n,0,Fn,0)}};for(let t=0;t<120;t++){let{sh:t}=m(),r=t[2]+e.L/2-.02,i=Math.min(n.roof(r-.08,c),n.roof(r+.1,c),n.roof(r,c))-.012,a=t[1]+In-i;if(a<=.003)break;if(l>o+.26)l-=Math.min(a,.02);else if(u<p)u=Math.min(p,u+.025);else if(l>f)l-=Math.min(a,.01);else break}let h=m(),g=i?.235:.185,_=a?1.05:i?.72:.45,v=h.sh[2]+e.L/2-(i?.42:.47),y=h.sh[1]-(i?.2:.11);v=Math.min(Math.max(v,e.k0+.3),h.sh[2]+e.L/2-.22);for(let t=0;t<120;t++){let t=v-g*Math.sin(_);if(y+g*Math.cos(_)+.02<=n.roof(t,c))break;if(y>l+.12)y-=.01;else if(v<h.sh[2]+e.L/2-.15)v+=.01;else break}return{ySeat:o,dS:s,xs:c,hipY:l,hipD:d,rec:u,R:g,tilt:_,wD:v,wY:y,big:i,bus:a,...h}}function Rn(e,t,n,r,i,a,o,s,c=.25,l=!0){let u={c:P(n.seat),mr:[0,n.lea?.55:.85]},d={c:P(n.seatC),mr:[0,n.lea?.5:.9]},f={c:P(n.bol),mr:[0,n.lea?.5:.85]},p=[1,0,0],m=[0,1,0],h=[0,0,1],g=i-s/2,_=a-.085,v=Math.min(.13,_-(a-.42)-.02),y=.14,b=[[_-v,-.32],[_-.02,-.34],[_+.012,-.30000000000000004],[_,y],[_-v,y]];q(e,[0,0,g],p,m,h,b,r-c+.06,r+c-.06,d);for(let t of[-1,1]){let n=[[_-v,-.30000000000000004],[_+.03,-.28],[_+.05,.12000000000000001],[_-v,y]];q(e,[0,0,g],p,m,h,n,r+t*(c-.065),r+t*c,f)}let x=[0,Math.cos(o),Math.sin(o)],S=[0,Math.sin(o),-Math.cos(o)],C=[0,a,g];q(e,C,p,x,S,[[-.06,-.12],[.55,-.125],[.615,-.145],[.625,-.19],[.59,-.22],[-.04,-.23]],r-c+.06,r+c-.06,u);for(let t of[-1,1])q(e,C,p,x,S,[[-.02,-.08],[.5,-.09],[.56,-.2],[-.02,-.22]],r+t*(c-.065),r+t*c,f);if(!l)return;let w=.66,T=.19,E=()=>G(C,p,x,S,r,w+T,-.15);for(let e=0;e<10;e++){let e=E();if(e[1]<t.roof(e[2]+s/2,r)-.01)break;T-=.012,w-=.006}q(e,C,p,x,S,[[w,-.1],[w+T*.85,-.105],[w+T,-.13],[w+T,-.19],[w+T*.1,-.215],[w,-.2]],r-.13,r+.13,d)}function zn(e,t,n,r,i,a,o,s,c){let l={c:P(n.seat),mr:[0,n.lea?.55:.85]},u={c:P(n.seatC),mr:[0,n.lea?.5:.9]},d=[1,0,0],f=[0,1,0],p=[0,0,1],m=r-o/2,h=i-.085,g=Math.min(.14,h-(i-.42)-.02);q(e,[0,0,m],d,f,p,[[h-g,-.3],[h-.02,-.33],[h+.015,-.29],[h,.14],[h-g,.14]],-s,s,u);let _=[0,Math.cos(a),Math.sin(a)],v=[0,Math.sin(a),-Math.cos(a)],y=[0,i,m],b=.6;for(let e=0;e<20;e++){let e=G(y,d,_,v,s*.7,b,-.2);if(e[1]<t.roof(e[2]+o/2,s*.7)-.02)break;b-=.025}let x=G(y,d,_,v,0,b+.02,-.21),S=Math.min(s,t.side(x[2]+o/2,x[1])-.07);if(q(e,y,d,_,v,[[-.06,-.12],[b,-.13],[b+.02,-.21],[-.04,-.23]],-S,S,l),!c)return;let C=c===3?[-S*.66,0,S*.66]:[-S*.6,S*.6];for(let n of C){let r=b+.05,i=.16;for(let e=0;e<10;e++){let e=G(y,d,_,v,n,r+i,-.16);if(e[1]<t.roof(e[2]+o/2,n)-.01)break;i-=.015}i<.07||q(e,y,d,_,v,[[r,-.11],[r+i,-.125],[r+i,-.2],[r,-.2]],n-.12,n+.12,u)}}function Bn(e,t,n,r,i,a,o){let s=i.L,c=a.d,l=e=>e-s/2,u=[1,0,0],d=[0,1,0],f=[0,0,1],p=H(n.dash,0,.7),m=H(n.dashTop,0,.82),h=i.k0+.02;for(let e=0;e<25&&t.side(h,c.belt-.05)<c.W/2-.08;e++)h+=.02;let g=Math.max(h+.1,Math.min(Math.max(h+.18,r.wD-(r.big?.2:.15)),r.wD-.08)),_=Math.min(t.side(h,c.belt-.05),t.side(h+.05,c.belt-.05),t.side(g,c.belt-.05))-.06,v=e=>Math.min(t.roof(e,0),t.roof(e,_)),y=Math.min(c.belt+.03,v(h)),b=Math.min(r.big?Math.max(c.belt+.12,r.ySeat+.55):c.belt+.06,v(g-.02)),x=Math.max(r.ySeat+.3,b-(r.big?.42:.33)),S=[[y,l(h)]];g-.35>h+.05&&S.push([y,l(g-.35)]),S.push([b,l(g-.03)],[b-.035,l(g+.01)],[x,l(g-.08)],[Math.min(x,y-.12),l(h)]),q(e,[0,0,0],u,d,f,S,-_,_,p,p);let C=S.length>5?2:1;for(let t=0;t<C;t++){let[n,r]=S[t],[i,a]=S[t+1];En(e,[-_,n+.002,r],[_,n+.002,r],[_,i+.002,a],[-_,i+.002,a],m,[0,1,0])}let w={c:P(n.acc),mr:n===pn.lux?[0,.35]:[.85,.3]},T=b-.06,E=l(g+.01)-.09*((b-.035-T)/Math.max(.05,b-.035-x))+.004;En(e,[-_+.03,T+.012,E+.012],[_-.03,T+.012,E+.012],[_-.03,T-.012,E+.014],[-_+.03,T-.012,E+.014],w,[0,0,1]);let D=r.xs,O=Math.max(g-.24,h+.04),k=Math.max(g-.17,O+.04),ee=Math.min(.07,v(k)-b,v(g+.025)-b);if(ee>.02&&!o){q(e,[0,0,0],u,d,f,[[b-.01,l(O)],[b+ee,l(k)],[b+ee,l(g+.025)],[b-.01,l(g-.02)]],D-.19,D+.19,p);let t=[b-.004,l(g-.016)+.003],n=[b+ee-.012,l(g+.019)+.003],r=(e,r,i=0)=>[D+e,t[0]+(n[0]-t[0])*r,t[1]+(n[1]-t[1])*r+i],i=Tn([0,-(n[1]-t[1]),n[0]-t[0]]);En(e,r(-.16,0),r(.16,0),r(.16,1),r(-.16,1),H(`#08090a`,.2,.25),i);let a=H(`#9aa1a8`,.8,.3),o=Math.hypot(n[0]-t[0],n[1]-t[1]);for(let t of[-.075,.075]){let n=Math.min(.045,o*.42);for(let s=0;s<8;s++){let c=s/8*Math.PI*2,l=(s+1)/8*Math.PI*2,u=(e,n)=>r(t+Math.cos(e)*n,.5+Math.sin(e)*n/o,.002);En(e,u(c,n),u(l,n),u(l,n*.8),u(c,n*.8),a,i)}}}if(n!==pn.old){let t=o?.17:.12,n=o?.11:.085,r=Math.min(b+.02+n,v(g-.1)-.01,v(g-.07-n*.35));if(r-n>x+.05){let i=.35,a=[o?0:-.02,r-n,l(g-.07)],s=[0,Math.cos(i),Math.sin(i)],c=[0,Math.sin(i),-Math.cos(i)];q(e,a,u,s,c,[[0,0],[n,0],[n,-.018],[0,-.018]],-t,t,H(`#1a1b1d`,.3,.5));let d=H(`#050607`,.4,.12);En(e,G(a,u,s,c,-t+.008,.008,-.02),G(a,u,s,c,t-.008,.008,-.02),G(a,u,s,c,t-.008,n-.008,-.02),G(a,u,s,c,-t+.008,n-.008,-.02),d,c.map(e=>-e))}}else{let t=(b+x)/2+.03,n=l(g-.05)+.01;En(e,[-.12,t-.03,n],[.08,t-.03,n],[.08,t+.03,n],[-.12,t+.03,n],H(`#d9dde0`,1,.15),[0,0,1]),En(e,[-.1,t-.015,n+.002],[0,t-.015,n+.002],[0,t+.015,n+.002],[-.1,t+.015,n+.002],H(`#3a2a1a`,.1,.4),[0,0,1])}return{dF:h,dR:g,yB:b,yLow:x,hw:_}}function Vn(e,t,n,r,i){let a={c:P(t.wheel),mr:[0,t===pn.old?.35:.55]},o=[n.xs,n.wY,n.wD-r/2],s=n.tilt,c=[1,0,0],l=[0,Math.cos(s),-Math.sin(s)],u=[0,Math.sin(s),Math.cos(s)],d=n.R,f=n.big?.018:.016;for(let t=0;t<16;t++){let n=t/16*Math.PI*2,r=(t+1)/16*Math.PI*2;for(let t=0;t<4;t++){let i=t/4*Math.PI*2+Math.PI/4,s=(t+1)/4*Math.PI*2+Math.PI/4,p=(e,t)=>{let n=U(W(c,Math.cos(e)),W(l,Math.sin(e))),r=U(W(n,Math.cos(t)),W(u,Math.sin(t)));return[U(o,U(W(n,d),W(r,f))),r]},[m,h]=p(n,i),[g,_]=p(n,s),[v,y]=p(r,i),[b,x]=p(r,s);K(e,m,v,b,h,y,x,a),K(e,m,b,g,h,x,_,a)}}let p={c:P(t.wheel),mr:[.2,.5]},m=U(o,W(u,-.025));for(let t of[0,Math.PI,-Math.PI/2]){let n=U(W(c,Math.cos(t)),W(l,Math.sin(t))),r=U(m,W(n,.05)),i=U(o,W(n,d-.01)),a=t===-Math.PI/2?.022:.03,s=Tn(Cn(u,n)),f=(e,t)=>[U(U(e,W(s,a*t)),W(u,.006)),U(U(e,W(s,-a*t)),W(u,.006)),U(U(e,W(s,-a*t)),W(u,-.012)),U(U(e,W(s,a*t)),W(u,-.012))];Dn(e,f(r,1.2),f(i,.8),p,!1)}On(e,U(o,W(u,-.045)),U(o,W(u,.004)),.06,.055,8,p,!0);let h=[n.xs,Math.min(i.yB-.06,n.wY-.06),i.dR-.08-r/2];On(e,U(o,W(u,-.04)),h,.03,.04,6,H(`#151617`,0,.7))}function Hn(e,t,n,r,i,a){let o=[1,0,0],s=[0,1,0],c=[0,0,1],l=H(t.dash,0,.65),u=e=>e-r/2,d=n.ySeat,f=Math.min(n.hipY+.06,i.yLow-.02),p=i.dR-.1,m=Math.min(n.hipD+.15,a);if(m-p<.3)return;q(e,[0,0,0],c,s,o,[[d,-.1],[f,-.1],[f+.02,-.08],[f+.02,.08],[f,.1],[d,.1]],u(p+.25),u(m),l),q(e,[0,0,0],o,s,c,[[d,u(p)],[i.yLow,u(p)],[f+.02,u(p+.26)],[d,u(p+.26)]],-.1,.1,l);let h=u(p+.4);On(e,[0,f+.02,h],[0,f+.09,h+.01],.012,.018,6,H(t.wheel,.2,.5),!0)}function Un(e,t,n,r,i,a,o,s,c,l={}){let u=i.L,d=a.d,f=new Set(a.ds.feat||[]),p=e=>e-u/2,m=H(n.trim,0,n.lea?.6:.8),h=H(n.floor,0,.95),g=H(n.roof,0,.9),_=H(n.dash,0,.6),v=Math.max(2,Math.ceil((s-o)/.45)),y=[];for(let e=0;e<=v;e++)y.push(o+(s-o)*e/v);let b=(e,n)=>t.side(e,n)-.06,x=e=>Math.min(d.belt-.015,t.roof(e,t.side(e,d.belt-.015)));for(let n of[-1,1])for(let r=0;r<v;r++){let i=y[r],a=y[r+1],o=x(i),s=x(a),l=b(i,o),u=b(a,s),d=b(i,(c+o)/2),f=b(a,(c+s)/2);En(e,[n*d,c,p(i)],[n*f,c,p(a)],[n*u,s-.03,p(a)],[n*l,o-.03,p(i)],m,[-n,0,0]);let h=t.side(i,o)-.025,g=t.side(a,s)-.025;En(e,[n*l,o-.03,p(i)],[n*u,s-.03,p(a)],[n*g,s,p(a)],[n*h,o,p(i)],_,[-n*.3,1,0])}let S=Math.min(b(o+.2,c+.15),b(s-.05,c+.15));if(En(e,[-S,c,p(o)],[S,c,p(o)],[S,c,p(s)],[-S,c,p(s)],h,[0,1,0]),!l.noRoof&&!f.has(`pano`)&&!f.has(`glassRoof`)){let n=i.k1+.04,r=Math.min(i.k2-.02,s),a=Math.max(1,Math.ceil((r-n)/.5));for(let i=0;i<a;i++){let o=n+(r-n)*i/a,s=n+(r-n)*(i+1)/a,c=t.roof(o,0),l=t.roof(s,0),u=Math.min(t.side(o,c-.12),t.side(o,c-.05))-.1,d=Math.min(t.side(s,l-.12),t.side(s,l-.05))-.1,f=t.roof(o,u)-.03,m=t.roof(s,d)-.03;for(let t of[-1,1])En(e,[0,c,p(o)],[0,l,p(s)],[t*d,m,p(s)],[t*u,f,p(o)],g,[0,-1,0])}}if(l.back!==!1){let n=l.backTop==null?d.belt:l.backTop,r=Math.min(b(s,Math.min(n,d.belt)-.1),b(s,n),b(s,c+.1));n=Math.min(n,t.roof(s,r)),En(e,[-r,c,p(s)],[r,c,p(s)],[r,n,p(s)],[-r,n,p(s)],m,[0,0,-1])}}function Wn(e,t,n,r){let i=n.id||``,a=bn(i+`:drv`),o=fn(hn[a%hn.length]),s=fn(i===`oldpickup`?`#8a857e`:gn[(a>>>4)%gn.length]),c=fn(vn[i]||_n[(a>>>8)%_n.length]),l=fn(yn[(a>>>12)%yn.length]),u=r.L,d=[1,0,0],{U:f,F:p,H:m}=t,h=(e,t,n)=>G(m,d,f,p,e,t,n),g=Math.max(.2,Math.min(.42,t.hipD-(r.k0+.12)));for(let n of[-1,1]){let r=U(m,[n*.1,t.big?0:.07,-g]);On(e,[m[0]+n*.095,m[1]-.01,m[2]+.02],r,.085,.06,6,l,!0)}let _=[[.06,.165,.11,0],[.3,.19,.115,.01],[.42,.2,.1,0],[.48,.158,.078,-.005]].map(([e,t,n,r])=>{let i=[],a=[];for(let o=0;o<10;o++){let s=o/10*Math.PI*2+Math.PI/10,c=Math.cos(s),l=Math.sin(s),u=.7,m=t*Math.sign(c)*Math.abs(c)**u,g=r+n*Math.sign(l)*Math.abs(l)**u;i.push(h(m,e,g)),a.push(Tn(G([0,0,0],d,f,p,m/(t*t),0,(g-r)/(n*n))))}return{pts:i,nrm:a,b:e}});for(let t=0;t<_.length-1;t++){let n=_[t],r=_[t+1];for(let i=0;i<10;i++){let a=(i+1)%10,o=t===_.length-2?.8:0,s=e=>Tn(U(r.nrm[e],W(f,o)));K(e,n.pts[i],r.pts[i],r.pts[a],n.nrm[i],s(i),s(a),c),K(e,n.pts[i],r.pts[a],n.pts[a],n.nrm[i],s(a),n.nrm[a],c)}}let v=_[_.length-1],y=h(0,.5,-.005);for(let t=0;t<10;t++)K(e,y,v.pts[t],v.pts[(t+1)%10],f,f,f,c);let b=h(0,.45,0),x=U(b,[0,.085,-.025-.05*Math.sin(t.rec)]);On(e,b,x,.058,.052,6,o);let S=[0,1,0],C=[0,0,-1],w=U(x,[0,.07,-.022]),T=[.079,.114,.1];kn(e,w,d,S,C,T[0],T[1],T[2],10,6,o);let E=.7,D=[0,Math.cos(E),Math.sin(E)],O=[0,Math.sin(E),-Math.cos(E)];kn(e,U(w,[0,.01,.006]),d,D,O,T[0]+.005,T[1]+.003,T[2]+.006,10,3,s,[.12,Math.PI/2]);let k=w[2]-T[2],ee=[w[0],w[1]-.022,k-.017],te=[w[0],w[1]+.012,k+.012];for(let t of[-1,1])K(e,ee,te,[w[0]+t*.013,w[1]-.034,k+.01],[t*.8,.1,-.6],[t*.8,.1,-.6],[t*.8,.1,-.6],o);for(let t of[-1,1])K(e,[w[0]+t*.076,w[1]+.018,w[2]+.004],[w[0]+t*.076,w[1]-.034,w[2]+.012],[w[0]+t*.085,w[1]-.006,w[2]+.03],[t,0,0],[t,0,0],[t,0,0],o);let A=t.tilt,ne=[t.xs,t.wY,t.wD-u/2],re=[0,Math.cos(A),-Math.sin(A)],ie=[0,Math.sin(A),Math.cos(A)],j=!vn[i]||i===`taxi`||i===`bus`||i===`tow`||i===`truck`||i===`oldpickup`;for(let n of[-1,1]){let r=h(n*.175,.455,-.01),i=n<0?Math.PI-.35:.35,a=xn(U(U(ne,W(U(W(d,Math.cos(i)),W(re,Math.sin(i))),t.R)),W(ie,.012)),r),s=wn(a),l=W(a,1/s),u=Math.max(1,s/.5432),m=.29*u,g=.27*u,_=(m*m-g*g+s*s)/(2*s),v=Math.sqrt(Math.max(0,m*m-_*_)),y=[n*.55,-1,.15];y=Tn(xn(y,W(l,Sn(y,l))));let b=U(r,U(W(l,_),W(y,v))),x=U(r,W(l,s));kn(e,U(r,W(f,.004)),d,f,p,.05,.05,.054,6,3,c,[-.3,Math.PI/2]),On(e,r,b,.048,.04,6,c),On(e,b,x,.037,.03,6,j?o:c);let S=Tn(xn(x,b)),C=Tn(Cn(S,ie)),w=Tn(Cn(C,S)),T=U(x,W(S,.03)),E=(e,t,n)=>U(U(U(T,W(S,e)),W(C,t)),W(w,n));Dn(e,[E(-.045,-.038,-.022),E(-.045,.038,-.022),E(-.045,.038,.022),E(-.045,-.038,.022)],[E(.045,-.034,-.02),E(.045,.034,-.02),E(.045,.034,.02),E(.045,-.034,.02)],o)}}function Gn(e,t,n,r,i,a){let o=r.L,s=i.d,c=e=>e-o/2,l=[1,0,0],u=[0,1,0],d=[0,0,1],f=H(n.seat,0,.85),p=H(n.bol,.1,.5),m=[[o-11.75,o-10.55],[o-6.8,o-5.6],[o-2.8,o-1.6]],h=e=>m.some(([t,n])=>e>t-.45&&e<n+.25),g=t.side(o/2,s.belt)-.08,_=a+.45,v=0;for(let t=2.3;t<o-.9;t+=.8)for(let n of[-1,1]){if(n>0&&h(t)||n<0&&t>o-6.9&&t<o-5.5)continue;let r=n<0?-g:g-.9,i=n<0?-g+.9:g;q(e,[0,0,c(t)],l,u,d,[[_-.08,-.22],[_,-.24],[_+.01,.18],[_-.08,.2]],r,i,f,p);let a=[0,Math.cos(.18),Math.sin(.18)],s=[0,Math.sin(.18),-Math.cos(.18)];q(e,[0,_,c(t)+.16],l,a,s,[[0,0],[.5,0],[.52,-.06],[0,-.07]],r,i,f,p),v++}let y=H(n.acc,.3,.4);for(let[n,r]of m)for(let i of[n-.12,r+.12]){if(i<.4)continue;let n=t.roof(i,.6)-.02;On(e,[.62,a,c(i)],[.62,n,c(i)],.018,.018,6,y)}for(let n of[-1,1]){let r=t.roof(o/2,.75)-.12;On(e,[n*(g-.25),r,c(2)],[n*(g-.25),r,c(o-1)],.016,.016,6,H(`#c9ced2`,.9,.3))}return v}function Kn(e,t,n){if(!e||!t||!t.d||!n||!n.detail||!n.shell)return;let r=t.d,i=n.detail,a=An(e,t),o=pn[mn[t.id]||`def`],s=Ln(e,t,a),c=e.L,l=!!t.ev,u=t.kind===`bus`,d=t.kind===`truck`||t.id===`ambulance`,f=u?r.gc+.08:s.ySeat,p=Nn(e,t),m=Mn(t),h=i.n;t.id===`oldpickup`?zn(i,a,{...o,lea:!0},s.hipD,s.hipY,s.rec,c,a.side(s.hipD,r.belt-.1)-.08,0):(Rn(i,a,o,s.xs,s.hipD,s.hipY,s.rec,c),u||Rn(i,a,o,-s.xs,s.hipD,s.hipY,s.rec,c));let g=Bn(i,a,o,s,e,t,l);Vn(i,o,s,c,g),!u&&t.id!==`oldpickup`&&!d&&Hn(i,o,s,c,g,p);let _=r.belt;if(!u&&!d&&(t.seats||4)>2){let e=.42,n=s.hipD+.88;for(let t=0;t<12&&Pn(n,e)>p-.03;t++)n=Math.max(s.hipD+.72,p-.03-(Pn(n,e)-n)),Pn(n,e)>p-.03&&(e=Math.max(.18,e-.04));if(Pn(n,e)<=p-.02){let l=a.side(n,r.belt-.1)-.08,u=Math.max(s.hipY,s.ySeat+.36);zn(i,a,o,n,u,e,c,l,l>.68?3:2);let d=n+.82;(t.seats||0)>=7&&Pn(d,.36)<=p-.03&&zn(i,a,o,d,u+.02,.36,c,l-.04,2)}}if(!u){let e=r.gc+.04,t=i._pos;for(let n=h;n<i.n;n++)t[n*3+1]<e&&(t[n*3+1]=e)}if(u){Gn(i,a,o,e,t,f);let n=[1,0,0],l=[0,1,0],u=[0,0,1],d=g.dF+.08,p=Math.min(a.side(s.hipD,r.belt),a.side(d,s.ySeat),a.side(d,f+.05))-.08;q(i,[0,0,0],n,l,u,[[f,d-c/2],[s.ySeat,d-c/2],[s.ySeat,s.hipD+.4-c/2],[f,s.hipD+.4-c/2]],-p,-.15,H(o.floor,0,.9)),q(i,[0,0,0],n,l,u,[[s.ySeat,s.hipD+.36-c/2],[s.ySeat+.75,s.hipD+.36-c/2],[s.ySeat+.75,s.hipD+.4-c/2],[s.ySeat,s.hipD+.4-c/2]],-p,-.2,H(o.trim,.1,.5))}if(!m&&t.kind===`car`){let t=Math.min(r.tail,r.belt+.06)-.02,n=e.k2+(e.k3-e.k2)*.15,s=e.k3-.04;for(;s>n&&a.roof(s,a.side(s,t)-.07)<t+.005;)s-=.02;if(s>n+.1){let e=a.side(n,t)-.07,r=a.side(s,t)-.07;En(i,[-e,t,n-c/2],[e,t,n-c/2],[r,t,s-c/2],[-r,t,s-c/2],H(o.dash,0,.85),[0,1,0]),_=t}}if(Un(i,a,o,s,e,t,g.dF+.05,p,f,{backTop:m?Math.min(r.belt+.05,a.roof(p,0)-.3):_}),d&&p>s.hipD+.6){let e=s.hipD+.4,t=a.side(e,r.belt)-.06,n=Math.min(a.roof(e,0),a.roof(e,t),a.roof(e+.03,t));t=Math.min(t,a.side(e,n)-.06),q(i,[0,0,e-c/2],[1,0,0],[0,1,0],[0,0,1],[[f,0],[n,0],[n,.03],[f,.03]],-t,t,H(pn.work.trim,0,.8))}Wn(n.shell,s,t,e),dn.set(t.id,{hip:[s.xs,s.hipY,s.hipD-c/2],rec:s.rec,floor:s.ySeat,wheel:[s.xs,s.wY,s.wD-c/2],wheelR:s.R,wheelTilt:s.tilt})}var J={under:P(`#141618`),black:P(`#0d0f11`),trim:P(`#17191c`),grille:P(`#08090a`),chrome:P(`#dfe4e8`),white:P(`#f1f1ee`),headLens:P(`#d4dbe2`),tailLens:P(`#7a0a0f`),tailDeep:P(`#3a0306`),amber:P(`#e08a1a`),revLens:P(`#ecebea`),sirenR:P(`#a01010`),sirenB:P(`#1030a8`),rubber:P(`#1a1b1d`),wood:P(`#8a6a45`),woodD:P(`#6e5236`),sack:P(`#c9b07a`),metalD:P(`#4a4f55`),silver:P(`#b9bfc5`),steel:P(`#9aa2a8`),sign:P(`#f5c400`),housing:P(`#1d2126`),refl:P(`#9b1015`),mirror:P(`#8d9aa5`)},Y={under:{c:J.under,mr:[0,.95]},black:{c:J.black,mr:[0,.55]},trim:{c:J.trim,mr:[0,.42]},satin:{c:J.trim,mr:[.1,.32]},grille:{c:J.grille,mr:[.2,.62]},chrome:{c:J.chrome,mr:[1,.1]},gloss:{c:P(`#0b0c0e`),mr:[.05,.12]},housing:{c:J.housing,mr:[.85,.24]},rubber:{c:J.rubber,mr:[0,.88]},silver:{c:J.silver,mr:[.9,.3]},steel:{c:J.steel,mr:[.8,.4]},metalD:{c:J.metalD,mr:[.6,.5]},tailHousing:{c:P(`#2a0507`),mr:[.4,.28]},refl:{c:J.refl,mr:[.2,.25]},mirror:{c:J.mirror,mr:[1,.04]},reflector:{c:P(`#b9c1c9`),mr:[1,.14]},bezel:{c:P(`#121417`),mr:[.3,.3]}},qn={c:[1,1,1],m:1},Jn=e=>({c:typeof e==`string`?P(e):e,m:0}),Yn={c:P(`#7d8894`),mr:[.4,.06],g:F.head},Xn={c:P(`#e9eef2`),mr:[0,.25],g:F.head},Zn={c:P(`#b3141c`),mr:[.02,.26],g:F.tail},Qn={c:P(`#d8262e`),mr:[0,.22],g:F.tail},$n={c:J.revLens,mr:[.2,.15],g:F.rev},er=e=>({c:J.amber,mr:[.1,.2],g:e<0?F.indL:F.indR}),tr={t:0},X=(e,t,n)=>e+(t-e)*n;function Z(e,t,n,r,i,a,o,s=null){let c=[];for(let e=0;e<=n;e++){let i=[];for(let a=0;a<=r;a++){let o=t(e/n,a/r);if(!o)return!1;i.push(o)}c.push(i)}let l=[];for(let e=0;e<=n;e++){let t=[];for(let a=0;a<=r;a++){let l=c[e][a],u=c[Math.min(n,e+1)][a],d=c[Math.max(0,e-1)][a],f=c[e][Math.min(r,a+1)],p=c[e][Math.max(0,a-1)],m=u[0]-d[0],h=u[1]-d[1],g=u[2]-d[2],_=f[0]-p[0],v=f[1]-p[1],y=f[2]-p[2],b=h*y-g*v,x=g*_-m*y,S=m*v-h*_,C=Math.hypot(b,x,S)||1;b/=C,x/=C,S/=C,b*o[0]+x*o[1]+S*o[2]<0&&(b=-b,x=-x,S=-S);let w=s?s(e/n,a/r):[0,0];t.push([l[0]+b*i,l[1]+x*i,l[2]+S*i,b,x,S,w[0],w[1]])}l.push(t)}let u=t=>e.vert(t[0],t[1],t[2],t[3],t[4],t[5],a,t[6],t[7]);for(let e=0;e<n;e++)for(let t=0;t<r;t++){let n=l[e][t],r=l[e+1][t],i=l[e][t+1],a=l[e+1][t+1],o=r[0]-n[0],s=r[1]-n[1],c=r[2]-n[2],d=i[0]-n[0],f=i[1]-n[1],p=i[2]-n[2],m=s*p-c*f,h=c*d-o*p,g=o*f-s*d;m*n[3]+h*n[4]+g*n[5]>=0?(u(n),u(r),u(a),u(n),u(a),u(i)):(u(n),u(a),u(r),u(n),u(i),u(a))}return!0}function nr(e,t,n,r,i,a=16,o=0){let[s,c,l,u,d,f]=rr(n),p=(e,n)=>{let r=n/a*Math.PI*2,i=Math.cos(r)*e,o=Math.sin(r)*e;return[t[0]+s*i+u*o,t[1]+c*i+d*o,t[2]+l*i+f*o]};for(let s=0;s<a;s++){let a=p(r,s),c=p(r,s+1);if(o>0){let t=p(o,s),r=p(o,s+1);ir(e,t,a,c,n,i),ir(e,t,c,r,n,i)}else ir(e,t,a,c,n,i)}}function rr(e){let t=Math.hypot(e[0],e[1],e[2])||1,n=e[0]/t,r=e[1]/t,i=e[2]/t,a=Math.abs(r)>.9?[1,0,0]:[0,1,0],o=a[1]*i-a[2]*r,s=a[2]*n-a[0]*i,c=a[0]*r-a[1]*n,l=Math.hypot(o,s,c)||1;o/=l,s/=l,c/=l;let u=r*c-i*s,d=i*o-n*c,f=n*s-r*o;return[o,s,c,u,d,f]}function ir(e,t,n,r,i,a){let o=[n[0]-t[0],n[1]-t[1],n[2]-t[2]],s=[r[0]-t[0],r[1]-t[1],r[2]-t[2]],c=[o[1]*s[2]-o[2]*s[1],o[2]*s[0]-o[0]*s[2],o[0]*s[1]-o[1]*s[0]],l=c[0]*i[0]+c[1]*i[1]+c[2]*i[2]>=0;for(let o of l?[t,n,r]:[t,r,n])e.vert(o[0],o[1],o[2],i[0],i[1],i[2],a)}function ar(e,t,n,r=.01){let i=e(t,n),a=e(t+r,n),o=e(t,n+r);if(!i||!a||!o)return[0,0,1];let s=a[0]-i[0],c=a[1]-i[1],l=a[2]-i[2],u=o[0]-i[0],d=o[1]-i[1],f=o[2]-i[2],p=c*f-l*d,m=l*u-s*f,h=s*d-c*u,g=Math.hypot(p,m,h)||1;return[p/g,m/g,h/g]}var or=new k,sr=new o,cr=new s,lr=new O,ur=new O;function dr(e,t,r,i,a,o,s=[0,0,0],c=14,l=8,u=[0,Math.PI*2],d=[0,Math.PI]){or.compose(lr.set(t[0],t[1],t[2]),sr.setFromEuler(cr.set(s[0],s[1],s[2],`YXZ`)),ur.set(r,i,a)),e.addGeom(new n(1,c,l,u[0],u[1]-u[0],d[0],d[1]-d[0]),or,o)}function fr(e,t){let n=t.d,r=t.ds;return!n||t.kind!==`car`?null:t.doors?[e.L-t.doors[0][1],e.L-t.doors[0][0]]:[e.k0+(e.k1-e.k0)*.5,(r.doors||4)>=4?e.dA+n.wb*.5:e.dA+n.wb*.62]}function pr(e,t,n){let r=t.ds,i=new Set(r.feat||[]);if(!n||t.kind!==`car`||(r.doors||4)<4||i.has(`vanBox`))return null;if(t.doors&&t.doors[1])return[e.L-t.doors[1][1],e.L-t.doors[1][0]];let a=e.boxy?e.dB-e.ra*.92:Math.min(e.k3-.06,e.dB-e.ra*.42);return[n[1]+.006,Math.max(n[1]+.5,a)]}var mr=new Set([`sport`,`wedge`,`comet`]);function hr(e,t){let n=t.d,r=t.ds,i=new Set(r.feat||[]),a=e.L,o=t.kind,s={side:[],ws:null,rw:null,any:!1,blackBand:null,busDoors:null};n.ws>.08&&(s.ws=[e.k0,e.k1]),!e.boxy&&n.rw>.06&&(s.rw=[e.k2,e.k3]);let c=e.k0+(e.big?.06:.09),l=[[e.k0-.02,c]];if(o===`bus`){s.busDoors=[[10.55,11.75],[5.6,6.8],[1.6,2.8]].map(([e,t])=>[a-t,a-e]);let e=c;for(let t=.95;t<a-.4;t+=1.32)t-.05>e+.2&&s.side.push([e,t-.05]),l.push([t-.05,t+.05]),e=t+.05;a-.3>e+.2&&s.side.push([e,a-.3])}else if(t.cabOnly){let e=a-.16;if((r.doors||2)>=4){let t=(c+e)/2;s.side.push([c,t-.04],[t+.04,e]),l.push([t-.04,t+.04])}else s.side.push([c,e])}else if(o===`car`){let r=fr(e,t),o=pr(e,t,r),u=e.boxy?a-(e.big?.14:.17):e.k3-Math.max(.1,Math.min(.3,n.rw*.3+.1));if(i.has(`vanBox`))s.side.push([c,r[1]-.03]);else if(o)s.side.push([c,r[1]-.035]),l.push([r[1]-.035,r[1]+.045]),e.boxy?(s.side.push([r[1]+.045,o[1]-.035]),l.push([o[1]-.035,o[1]+.055]),u-o[1]>.25&&s.side.push([o[1]+.055,u])):s.side.push([r[1]+.045,Math.min(u,o[1]+.12)]);else{s.side.push([c,r[1]-.025]);let e=r[1]+.06;!mr.has(t.id)&&u-e>.3&&(s.side.push([e,u]),l.push([r[1]-.025,e]))}}return s.bands=l,s.blackBand=null,s.any=s.side.length>0,s.blackBand=[Math.min(...l.map(e=>e[0])),Math.max(...l.map(e=>e[1]))],s.blackBands=l,s}function gr(e,t){let n=t.d,r=e.L,i=e=>e-r/2,a=fr(e,t),o=pr(e,t,a),s=hr(e,t),c=[];for(let[e,t]of s.side)c.push(e,t);for(let[e,t]of s.blackBands||[])c.push(e,t);if(s.ws&&c.push(s.ws[0]+.05,s.ws[1]-.025,s.ws[0]-.075),s.rw&&c.push(s.rw[0]+.03,s.rw[1]-.04),s.busDoors)for(let[e,t]of s.busDoors)c.push(e,e+.06,(e+t)/2-.025,(e+t)/2+.025,t-.06,t);(t.ds.feat||[]).includes(`oldCargo`)&&c.push(e.k3+.04,r-.07);let l=[],u=[];if(a&&t.kind===`car`){c.push(a[0],a[1]);let s=n.gc+Math.min(.2,(n.belt-n.gc)*.22),d=n.belt-.012;l.push([i(a[0]),s,i(a[0])+.02,d]);let f=o?o[1]:a[1];if(l.push([i(a[1]),s,i(a[1]),d]),o){c.push(o[1]);let t=Math.min(d-.08,e.r*2+.07);l.push([i(o[1]),t,i(o[1])-.01,d]),l.push([i(o[1]),t,i(Math.max(o[0]+.3,e.dB-e.ra*.95)),s+.03])}l.push([i(a[0])+.01,s,i(Math.min(f,o?e.dB-e.ra*.95:f)),s]);let p=n.nose-.1;l.push([i(.2),p,i(e.dA-e.ra*.92),e.r+.2]),e.boxy||l.push([i(r-.32),Math.min(n.tail,n.belt)-.12,i(e.dB+e.ra*.92),e.r+.18]);let m=Math.max(.1,e.recTopF+.05),h=t=>Math.max(.2,e.section(t).hw-.13);if(e.k0-m>.4){u.push([-h(m)*.92,i(m),h(m)*.92,i(m)]);for(let t of[-1,1])u.push([t*h(m),i(m),t*h(e.k0-.1),i(e.k0-.09)])}if(!e.boxy&&r-e.k3>.45&&!(t.ds.feat||[]).some(e=>e===`tonneau`||e===`oldCargo`)){let t=e.k3+.035,n=r-Math.max(.06,e.recTopR);u.push([-h(t)*.95,i(t),h(t)*.95,i(t)]);for(let e of[-1,1])u.push([e*h(t),i(t),e*h(n)*.97,i(n)])}}return{fd:a,rd:o,stations:c,gapsSide:l.slice(0,16),gapsTop:u.slice(0,8),Z:s}}function _r(e,t,n,r,i){let a=t.d,o=t.ds,s=new Set(o.feat||[]),c=t.kind,l=e.L,u=e.W,d=i.F,f=i.R,p=i.S,m=i.T,h=(e,t)=>d(e,t)||d(e*.6,t)||[e,t,-l/2],g=(e,t)=>f(e,t)||f(e*.6,t)||[e,t,l/2],_=a.nose,v=a.belt,y=a.gc,b=Math.min(a.tail,e.boxy?a.H:a.tail),x=c!==`car`||a.H>2.2,S=[0,0,-1],C=[0,0,1],w=[0,1,0],T=(e,t,r,i,a,o,s=8,c=3,l=n.detail,u=null)=>Z(l,(n,a)=>{let o=X(e,t,n),s=u?u(n,a):X(r,i,a);return h(o,s)},s,c,a,o,S),E=(e,t,r,i,a,o,s=8,c=3,l=n.detail,u=null)=>Z(l,(n,a)=>{let o=X(e,t,n),s=u?u(n,a):X(r,i,a);return g(o,s)},s,c,a,o,C),D=(e,t,n,i,a,o)=>r.push({p:e,n:t,size:n,g:i,col:a,omni:o}),O=e.section(Math.min(.12,e.dA*.3)).yb,ee=e.section(Math.max(l-.12,e.dB+(l-e.dB)*.7)).yb,A=t=>{let n=0;for(let r=.02;r<e.dA-e.ra*.85;r+=.03)n=Math.max(n,i.sideX(r,t));return n},ne=t=>{let n=0;for(let r=l-.02;r>e.dB+e.ra*.85;r-=.03)n=Math.max(n,i.sideX(r,t));return n},re=[];if(s.has(`superFront`))M();else{let e=o.hl||`slim`,r=_-(x?.1:.03),i=x?.24:{slim:.11,rect:.14,split:.12,wrap:.13,line:.07,round:.16,quad:.13}[e]||.11,a=Math.max(y+.2,r-i),c=Math.min(A(a),A(r)),l=Math.min(u/2-.04,c*.95),d=x||e===`slim`||e===`line`?.42:.36,f=Math.max(u*.16,l-d);if(e===`round`||e===`quad`){let t=s.has(`chromeBumpers`)?.105:Math.min(x?.11:.085,i*.5),a=e===`quad`?[l-t*1.05,l-t*3.25]:[l-t*1.25],o=r-t-.01;for(let e of[-1,1])for(let r of a){let i=(t,n)=>h(e*(r+(t-.5)*.03),o+(n-.5)*.03),a=h(e*r,o),s=ar(i,.5,.5);s[2]>0&&(s=[-s[0],-s[1],-s[2]]);let c=e=>[a[0]+s[0]*e,a[1]+s[1]*e,a[2]+s[2]*e];nr(n.detail,c(.004),s,t*1.16,Y.chrome,20,t*.96),nr(n.detail,c(.003),s,t*.97,Y.housing,20,t*.55),nr(n.lights,c(.007),s,t*.55,Yn,16),nr(n.lights,c(.006),s,t*.95,Xn,20,t*.86),nr(n.glass,c(.014),s,t*1,tr,20),re.push([c(.03),s])}for(let e of[-1,1])T(e*(l-.12),e*(l-.01),o-t-.06,o-t-.025,.006,er(e),2,1,n.lights)}else{let t=(t,n)=>{let o=a,s=r;return e===`slim`||e===`line`?(o=r-i*(.55+.45*t**.8),s=r+.01*t):e===`wrap`?(o=a+i*.22*(1-t),s=r+.008*t):e===`split`?(o=r-i,s=r):e===`rect`&&(o=a+i*.1*(1-t),s=r),X(o,s,n)};for(let r of[-1,1]){let i=r<0?-l:f,a=r<0?-f:l,o=e=>r<0?1-e:e,s=e=>X(i,a,r<0?1-e:e),c=e=>(n,r)=>{let s=X(i-e,a+e,n),c=t(o(n),r)+(r-.5)*2*e;return h(s,c)},u=(e,n,r,i)=>(a,o)=>{let c=X(e,n,a);return h(s(c),t(c,X(r,i,o)))};Z(n.detail,c(.012),7,2,.002,Y.gloss,S),Z(n.detail,c(0),7,2,.004,Y.reflector,S),Z(n.detail,u(0,1,0,.3),7,1,.0055,Y.bezel,S),Z(n.detail,u(0,.12,.3,1),1,2,.0055,Y.bezel,S),Z(n.lights,u(.06,.97,e===`split`?.74:.8,e===`split`?.96:.93),8,1,.007,Xn,S);let p=d>.3?2:1;for(let r=0;r<p;r++){let i=p===2?.34+r*.28:.45,a=e===`split`?.42:.5,o=s(i),c=t(i,a),l=Math.min(.036,(t(i,.78)-t(i,.28))*.5);if(l<.012)continue;let u=h(o,c),d=ar((e,t)=>h(o+(e-.5)*.02,c+(t-.5)*.02),.5,.5);d[2]>0&&(d=[-d[0],-d[1],-d[2]]);let f=e=>[u[0]+d[0]*e,u[1]+d[1]*e,u[2]+d[2]*e];nr(n.detail,f(.006),d,l*1.35,Y.bezel,16,l*1.12),nr(n.detail,f(.0065),d,l*1.12,Y.chrome,16,l*.98),nr(n.lights,f(.0075),d,l,Yn,16),re.push([f(.03),d])}Z(n.lights,u(.86,.98,.32,.74),2,1,.007,er(r),S),Z(n.glass,c(.006),8,2,.01,tr,S)}(e===`line`||s.has(`lightLine`))&&T(-f,f,r-.018,r-.004,.008,Xn,10,1,n.lights)}let p=o.gr||`wide`,m=a;if(p!==`none`&&p!==`intakes`){let e={wide:.98,big:.92,slit:.95,oval:.55,ribs:1,vslits:.8}[p]||.9,i=Math.max(.2,(f-.035)*e),a=Math.min(r-.01,_-.04),o={wide:.13,big:.24,slit:.05,oval:.12,ribs:.22,vslits:.2}[p]||.14,c=Math.max(y+.15,a-(x?Math.max(o,.4):o)),l=p===`big`?.86:p===`oval`?.8:.95,u=(e,t)=>(e-.5)*2*i*X(l,1,t),d=e=>(t,n)=>h(u(t,n)*(1+e*2),X(c-e,a+e,n)),m=p===`ribs`||p===`big`||s.has(`chromeBumpers`)||s.has(`chromeLine`)||t.id===`luxury`;if(Z(n.detail,d(.02),10,2,.006,m?Y.chrome:Y.gloss,S),Z(n.detail,d(0),10,2,.009,Y.grille,S),p===`ribs`||p===`wide`||p===`big`){let e=p===`ribs`?6:p===`big`?5:3;for(let t=1;t<e;t++){let r=t/e;Z(n.detail,(e,t)=>h(u(e,r)*.98,X(c,a,r)+(t-.5)*(p===`ribs`?.016:.01)),8,1,.012,p===`ribs`||m?Y.chrome:Y.gloss,S)}}if(p===`vslits`||p===`big`){let e=p===`big`?9:7;for(let t=1;t<e;t++){let r=t/e;Z(n.detail,(e,t)=>h(u(r,t)+(e-.5)*.012,X(c,a,t)),1,3,.011,p===`vslits`?Y.gloss:Y.satin,S)}}let g=h(0,a-(a-c)*.45);p!==`slit`&&nr(n.detail,[g[0],g[1],g[2]-.014],[0,.05,-1],.032,Y.chrome,16,.022)}else p===`none`&&T(-f*.92,f*.92,r-.035,r-.018,.006,Y.gloss,8,1);let g=O+.05,v=Math.min(m-.06,O+(x?.3:p===`intakes`?.24:.16));if(v>g+.04){let e=p===`intakes`?u*.22:u*.3,t=t=>(n,r)=>h((n-.5)*2*(e+t)*X(1,.9,r),X(g-t,v+t,r));Z(n.detail,t(.015),10,2,.004,Y.gloss,S),Z(n.detail,t(0),10,2,.007,Y.grille,S);for(let t of[.33,.66])Z(n.detail,(n,r)=>h((n-.5)*2*e*.97*X(1,.9,t),X(g,v,t)+(r-.5)*.01),8,1,.01,Y.satin,S);let r=p===`intakes`?.42:.4;for(let e of[-1,1]){let t=u*.31,i=Math.min(u*r+.02,A(v)*.94);if(i-t>.06){let r=n=>(r,a)=>h(e*X(t-n,i+n,r),X(g+.02-n,v+n-(p===`intakes`?0:.03),a));if(Z(n.detail,r(.012),3,2,.004,Y.gloss,S),Z(n.detail,r(0),3,2,.007,Y.grille,S),p!==`intakes`&&!x){let r=h(e*(t+i)/2,(g+v)/2);nr(n.detail,[r[0],r[1],r[2]-.01],S,Math.min(.03,(v-g)*.3),Y.chrome,12,.022),nr(n.lights,[r[0],r[1],r[2]-.011],S,.021,{...Yn,c:P(`#c8d0d6`)},12)}}}}(o.gr===`intakes`||s.has(`lip`)||mr.has(t.id))&&ie(O);let b=.11,C=p===`big`||p===`ribs`?Math.max(g+.02,Math.min(v-b-.01,O+.08)):Math.max(O+.07,Math.min(v-b*.5,g+.05));j(-.52/2,.52/2,C,C+b)}for(let[e,t]of re)D(e,t,x?.6:.42,F.head,bt[0]);function ie(e){let t=e+.012,r=Math.min(A(t+.05)*.95,u*.46),i=e=>{let n=d(e,t+.05)||d(e*.7,t+.05);return n?n[2]:-l/2};Z(n.detail,(e,n)=>{let a=(e-.5)*2*r;return[a,t,i(a)-.045+n*.25]},12,1,0,Y.gloss,w),Z(n.detail,(e,n)=>{let a=(e-.5)*2*r;return[a,t-.025+n*.025,i(a)-.045]},12,1,0,Y.gloss,S)}function j(e,t,r,i){let a=h(0,(r+i)/2);Z(n.detail,(n,o)=>{let s=h(X(e-.014,t+.014,n),X(r-.012,i+.012,o));return s?[s[0],s[1],a[2]+(s[2]-a[2])*.25]:null},3,1,.008,Y.black,S),Z(n.lights,(n,o)=>{let s=h(X(e,t,n),X(r,i,o));return s?[s[0],s[1],a[2]+(s[2]-a[2])*.25]:null},4,1,.014,{c:[1,1,1],mr:[0,.38],g:F.plateF},S,(e,t)=>[1-e,t])}function M(){let t=e.k0,r=t=>e.section(Math.max(.01,t)).pts[19][0],i=t*.12,a=t*.16,o=t*.12,c=s.has(`lightLine`),l=(e,t,n=0)=>i-n+(a+2*n)*t+o*(1-e),d=(e,t,n,i=0)=>{let a=r(e);return n*(a*(c?.52:.56)-i+(a*.97-a*(c?.52:.56)+2*i)*t)},f=(e,t)=>(n,r)=>{let i=l(n,r,t);return m(i,d(i,n,e,t))};for(let e of[-1,1]){Z(n.detail,f(e,.012),6,2,.004,Y.gloss,w),Z(n.detail,f(e,0),6,2,.006,Y.bezel,w),Z(n.lights,(t,n)=>{let r=.04+t*.78,i=l(r,.06+n*.18);return m(i,d(i,r,e))},5,1,.01,Xn,w),Z(n.lights,(t,n)=>{let r=.25+t*.4,i=l(r,.45+n*.35);return m(i,d(i,r,e))},3,1,.01,Yn,w),Z(n.lights,(t,n)=>{let r=.84+t*.15,i=l(r,n);return m(i,d(i,r,e))},1,1,.01,er(e),w),Z(n.glass,f(e,.006),6,2,.016,tr,w);let t=l(.55,.5),r=m(t,d(t,.55,e));re.push([[r[0],r[1]+.03,r[2]-.02],[0,.25,-1]])}c&&Z(n.lights,(e,t)=>{let n=(e-.5)*2*r(i+o)*.48,s=i+o+a*.15+t*.022;return m(s,n)},10,1,.01,Xn,w);let p=O,h=p+.065,g=_-Math.max(.06,(_-y)*.24),v=Math.min(A(h),A(g))*.9,b=u*.17;if(g>h+.05){for(let e of[-1,1]){let t=e<0?-v:b,n=e<0?-b:v;T(t-.015,n+.015,h-.012,g+.012,.004,Y.gloss,6,3),T(t,n,h,g,.007,Y.grille,6,3);for(let e of[.35,.68]){let r=h+(g-h)*e;T(t+.01,n-.01,r-.006,r+.006,.011,Y.satin,6,1)}}let e=h+(g-h)*(c?.55:.75);T(-b+.05,b-.05,h,e,.007,Y.grille,6,2),T(-b+.03,b-.03,e,e+.012,.01,Y.gloss,6,1)}ie(p);let x=c?[[.62,.9,.3,.34],[.62,.9,.4,.44]]:[[.5,.88,.16,.2],[.5,.88,.25,.29],[.5,.88,.34,.38]];for(let[e,i,a,o]of x)for(let s of[-1,1])Z(n.detail,(n,c)=>{let l=t*(e+(i-e)*c),u=r(l);return m(l,s*u*(a+(o-a)*n))},1,4,.004,Y.grille,w);let S=p+.08;j(-.52/2,.52/2,S,S+.11)}if(!t.cabOnly){let i=o.tl||`line`,d=e.boxy?x?y+1.15:v-.02:b-.035,f=i===`vert`?Math.min(x?.5:.34,d-y-.35):i===`line`?.125:i===`round`?.14:.15,p=d-f,h=Math.min(ne(p),ne(d)),_=Math.min(u/2-.03,h*.955),S=Math.max(.12,_-(i===`vert`?.2:i===`round`?.16:.4)),T=[];if(i===`round`)for(let e of[-1,1]){let t=_-.08,r=p+f*.5,i=g(e*t,r),a=ar((n,i)=>g(e*(t+(n-.5)*.02),r+(i-.5)*.02),.5,.5);a[2]<0&&(a=[-a[0],-a[1],-a[2]]);let o=e=>[i[0]+a[0]*e,i[1]+a[1]*e,i[2]+a[2]*e];nr(n.detail,o(.004),a,.07,Y.chrome,18,.06),nr(n.lights,o(.006),a,.061,Zn,18,.024),nr(n.lights,o(.007),a,.024,$n,12),nr(n.glass,o(.014),a,.062,tr,18),T.push([o(.03),a])}else{let t=(e,t)=>X(i===`L`?X(p+f*.45,p-.05,r(e)):i===`line`?p+f*.15*(1-e):p,d,t);function r(e){return e<.7?0:(e-.7)/.3}for(let e of[-1,1]){let r=e<0?-_:S,i=e<0?-S:_,a=t=>e<0?1-t:t,o=t=>X(r,i,e<0?1-t:t),s=e=>(n,o)=>g(X(r-e,i+e,n),t(a(n),o)+(o-.5)*2*e),c=(e,n,r,i)=>(a,s)=>{let c=X(e,n,a);return g(o(c),t(c,X(r,i,s)))};Z(n.detail,s(.01),7,2,.002,Y.gloss,C),Z(n.lights,s(0),7,2,.004,Zn,C,(e,t)=>[a(e),t]),Z(n.lights,c(.05,.96,.74,.88),8,1,.006,Qn,C),Z(n.lights,c(.05,.96,.12,.26),8,1,.006,Qn,C),Z(n.lights,c(.9,.97,.26,.74),1,2,.006,Qn,C),Z(n.lights,c(.1,.32,.34,.64),2,1,.006,$n,C),Z(n.lights,c(.62,.84,.34,.64),2,1,.006,er(e),C),Z(n.glass,s(.004),8,2,.009,tr,C);let l=g(o(.5),t(.5,.5));T.push([[l[0],l[1],l[2]+.03],C])}i===`line`&&(E(-S-.01,S+.01,d-.034,d-.004,.003,Y.gloss,12,1),E(-S,S,d-.026,d-.012,.006,Qn,12,1,n.lights)),!e.boxy&&l-e.k3>.45&&E(-S+.01,S-.01,p-.035,p-.029,.002,Y.gloss,10,1)}for(let[e,t]of T)D(e,t,.3,F.tail,bt[1]);if(c===`car`&&!x&&!s.has(`oldCargo`)&&!s.has(`tonneau`)){let t=e.boxy?l-.03:e.k2+.02;if(e.boxy){let e=g(0,a.H-.08);Z(n.lights,(t,n)=>g((t-.5)*.36,a.H-.09+n*.025)||e,4,1,.006,Qn,C)}else Z(n.lights,(e,n)=>m(t+n*.02,(e-.5)*.34),4,1,.005,Qn,w)}let O=Math.max(ee+.12,Math.min(p-.16,y+(b-y)*(e.boxy?.42:.47))),k=g(0,O+.055),te=(e,t,n,r)=>(i,a)=>{let o=g(X(e,t,i),X(n,r,a));return o?[o[0],o[1],k[2]+(o[2]-k[2])*.25]:null};Z(n.detail,te(-.29,.29,O-.022,O+.135),3,1,.006,Y.black,C),Z(n.lights,te(-.26,.26,O,O+.11),4,1,.012,{c:[1,1,1],mr:[0,.38],g:F.plateR},C,(e,t)=>[e,t]);let A=ee+.02,re=ee+(x?.18:.11);E(-u*.43,u*.43,A,re,.005,Y.trim,12,1);for(let e of[-1,1])E(e*u*.36,e*u*.43,re+.02,re+.045,.007,Y.refl,1,1);if(s.has(`diffuser`)){let e=y+.02,t=y+Math.min(.2,(a.tail-y)*.3);E(-u*.4,u*.4,e,t,.009,Y.grille,10,2);for(let r of[-.3,-.15,.15,.3]){let i=g(r*u,(e+t)/2);n.detail.box(r*u,(e+t)/2-.01,i[2]-.1,.014,t-e,.28,Y.trim)}}if(!t.ev&&!x){let e=Math.max(y+.11,ee+.075),i=s.has(`centerExhaust`)?[-.09,-.03,.03,.09]:s.has(`quad`)?[-u*.38,-u*.3,u*.3,u*.38]:mr.has(t.id)||t.id===`luxury`?[-u*.34,u*.34]:[-u*.3];for(let t of i){let a=g(t,e+.05);n.detail.cyl(t,e,a[2]-.02,.038,.038,.12,`z`,Y.chrome,14,!0),n.detail.cyl(t,e,a[2]-.026,.03,.03,.11,`z`,Y.black,12,!1),(r.ex||=[]).push([t,e,a[2]+.03,i.length>2?.75:1])}}if(e.boxy&&!s.has(`vanBox`)&&c!==`bus`){let e=v+.06,t=a.H-.1,r=Math.min(ne(e),ne(t))-.12;if(r>.3&&t>e+.15){E(-r-.03,r+.03,e-.03,t+.03,.004,Y.gloss,8,3,n.detail),E(-r,r,e,t,.008,{t:2},8,3,n.glass);let i=g(0,e+.02);n.detail.box(.18,e+.03,i[2]+.02,.4,.012,.012,Y.black,0,0,.35)}}if(s.has(`vanBox`)){let e=v+.15,t=a.H-.35;E(-.006,.006,y+.35,a.H-.12,.004,Y.black,1,4);for(let r of[-1,1])E(r*.12,r*.62,e,t,.006,{t:2},3,2,n.glass)}}let ae=fr(e,t),oe=pr(e,t,ae);if(c!==`bus`){let t=e.k0+Math.min(.2,(e.k1-e.k0)*.22);for(let e of[-1,1]){let r=v+(x?.25:.02),i=p(t,r,e),a=x?.13:.2,o=x?.3:.105,s=x?.09:.075,c=i[0]+e*(a/2+(x?.08:.07)),l=r+o/2+.035,u=i[2]+.05;n.detail.box(i[0]+e*.012,r+.03,i[2]+.04,.03,.06,.12,Y.gloss),n.detail.box((i[0]+c)/2-e*.01,r+.04,u+.015,Math.abs(c-i[0])*.8,.03,.045,Y.gloss,0,0,e*.12),dr(n.shell,[c,l,u],a/2,o/2,s,qn,[0,e*.08,0],14,8,[Math.PI,Math.PI*2]),n.detail.box(c,l,u+.002,a*.98,o*.96,.006,Y.gloss,e*.08),n.detail.box(c,l,u+.006,a*.86,o*.78,.004,Y.mirror,e*.08),Z(n.lights,(t,n)=>[c+e*(a*.12+t*a*.32),l-o*.22+n*o*.12,u-s*.82],1,1,.003,er(e),[0,0,-1])}}else for(let e of[-1,1]){let t=h(e*u*.47,2.3);n.detail.box(t[0]+e*.18,2.35,t[2]-.1,.36,.04,.04,Y.black),n.detail.rbox(t[0]+e*.38,2.05,t[2]-.12,.08,.4,.14,.03,Y.black,2)}if(c===`car`&&ae){let t=s.has(`chromeLine`)||s.has(`chromeBumpers`)?Y.chrome:qn,r=v-(x?.2:.085);for(let e of[-1,1])for(let i of[ae,oe]){if(!i)continue;let a=i[1]-.2;Z(n.detail,(t,n)=>p(a+(t-.5)*.13,r+(n-.5)*.034,e),2,1,.0025,Y.gloss,[e,0,0]),Z(t===qn?n.shell:n.detail,(t,n)=>p(a+(t-.5)*.115,r+.003+(n-.5)*.02,e),2,1,.008,t,[e,0,0])}if(s.has(`chromeLine`))for(let t of[-1,1])Z(n.detail,(n,r)=>p(e.k0+.15+(e.k3-e.k0-.3)*n,v-.004+r*.01,t),10,1,.004,Y.chrome,[t,0,0]);if(s.has(`sideIntake`))for(let t of[-1,1]){let r=e.dB-e.ra-.1,i=r-.5,a=r-.26,o=y+.27,s=y+.52,c=(e,n,c)=>p(X(i-c,a-c,n)+(r+c-X(i-c,a-c,n))*e,X(o-c,s+c,n),t);Z(n.detail,(e,t)=>c(e,t,.012),4,2,.004,Y.gloss,[t,0,0]),Z(n.detail,(e,t)=>c(e,t,0),4,2,.006,Y.grille,[t,0,0]);for(let e of[.3,.55,.8])Z(n.detail,(t,n)=>c(t,e+(n-.5)*.06,-.004),3,1,.008,Y.gloss,[t,0,0])}}for(let r of[e.dA,e.dB])if(!(t.cabOnly&&r>e.L))for(let a of[-1,1]){let o=a*(u/2-t.tw-.07),s=Math.min(e.r*2+.06,e.ytop(r)-.08);for(let t=-1;t<=1;t+=.25)s=Math.min(s,i.topY(Math.max(.01,Math.min(l-.01,r+t*e.ra)),Math.abs(o)+.02)-.05);let c=e.r*.3;s>c+.1&&n.detail.box(o,(s+c)/2,r-l/2,.02,s-c,e.ra*2,Y.under)}if(e.k1-e.k0>.15){let t=e.k0+.03;for(let[e,r]of[[-u*.36,-.02],[u*.06,u*.4]])Z(n.detail,(n,i)=>{let a=X(e,r,n),o=t+.03*Math.abs(n-.15)+i*.016;return m(o,a)},6,1,.012,Y.gloss,w)}if(vr(e,t,n,i,!1),s.has(`rails`)||s.has(`railsBlack`))for(let t of[-1,1]){let r=e.k1+.08,i=e.boxy?l-.25:e.k2-.05,a=t*(e.section((r+i)/2).pts[19][0]-.02),o=e.Hr+.012;n.detail.box(a,o+.045,(r+i)/2-l/2,.035,.028,i-r,s.has(`railsBlack`)?Y.gloss:Y.silver);for(let e of[.02,.98])n.detail.box(a,o+.02,r+(i-r)*e-l/2,.035,.05,.09,Y.black)}if(s.has(`fin`)){let t=e.boxy?l-.35:e.k2-.14,r=e.ytop(t)-.005;dr(n.detail,[0,r,t-l/2],.03,.055,.11,Y.gloss,[0,0,0],10,6,[0,Math.PI*2],[0,Math.PI/2])}if(s.has(`spoiler`)){let t=l-.1,r=e.ytop(t)+.006;Z(n.shell,(e,n)=>[(e-.5)*u*.8,r+.03*n+.006*Math.sin(Math.PI*e),t-l/2-.03+n*.1],8,1,0,qn,w),Z(n.shell,(e,n)=>[(e-.5)*u*.8,r+.03*n,t-l/2+.07],8,1,0,qn,C)}if(s.has(`wing`)){let t=l-.3,r=e.ytop(t)+.24;n.detail.box(0,r,t-l/2,u*.86,.022,.27,Y.gloss,0,-.1);for(let e of[-1,1])n.detail.box(e*u*.43,r-.02,t-l/2,.012,.1,.3,Y.gloss);for(let e of[-.32,.32])n.detail.box(e,r-.12,t-l/2+.04,.025,.22,.09,Y.gloss)}if(s.has(`stripes`))for(let e of[-1,1]){let t=e*.08,r=e*.2;Z(n.shell,(e,n)=>{let i=.15+(l-.3)*e;return m(i,X(t,r,n))},24,1,.002,Jn(`#f1f1ee`),w)}if(s.has(`pushguard`)){let e=h(0,y+.35);n.detail.box(0,y+.33,e[2]-.08,u*.5,.05,.05,Y.black),n.detail.box(0,y+.55,e[2]-.08,u*.5,.05,.05,Y.black);for(let t of[-1,1])n.detail.box(t*u*.22,y+.45,e[2]-.07,.05,.34,.05,Y.black)}if(s.has(`chromeBumpers`)){let e=h(0,y+.3),t=g(0,y+.35);n.detail.rbox(0,y+.3,e[2]-.05,u*1,.15,.12,.05,Y.chrome,2),n.detail.rbox(0,y+.35,t[2]+.05,u*1,.15,.12,.05,Y.chrome,2)}if(s.has(`spare`)){let t=g(0,v-.1),r=new k().makeRotationX(Math.PI/2).setPosition(0,v-.05,t[2]+.14);n.detail.addGeom(new te(e.r,e.r,.24,20),r,Y.rubber),n.detail.cyl(0,v-.05,t[2]+.27,e.r*.62,e.r*.62,.02,`z`,Y.steel,16)}if(s.has(`taxiSign`)){let t=(e.k1+e.k2)/2,i=e.ytop(t)+.01;n.detail.box(0,i+.02,t-l/2,.5,.04,.2,Y.black),n.lights.rbox(0,i+.11,t-l/2,.42,.14,.16,.04,{c:J.sign,mr:[0,.3],g:F.aux},2),r.push({p:[0,i+.11,t-l/2],n:[0,1,0],size:.45,g:F.aux,col:`#ffd040`,omni:!0})}if(s.has(`beacon`)||s.has(`beaconAmber`)){let i=s.has(`beaconAmber`),a=c===`car`&&t.id!==`ambulance`?e.k1+.22:Math.max(e.k1+.15,.4),o=e.ytop(a)+.012,d=Math.min(u*.72,1.3);n.detail.box(0,o+.02,a-l/2,d+.04,.04,.24,Y.black);for(let e of[-1,1]){let t=i?F.aux:e<0?F.sirA:F.sirB,s=i?J.amber:e<0?J.sirenR:J.sirenB;n.lights.rbox(e*d*.25,o+.09,a-l/2,d*.46,.1,.2,.04,{c:s,mr:[0,.1],g:t},2),r.push({p:[e*d*.25,o+.1,a-l/2],n:[0,1,0],size:.55,g:t,col:i?`#ffa020`:bt[t],omni:!0})}if(t.id===`ambulance`)for(let t of[-1,1]){let i=t<0?F.sirA:F.sirB;n.lights.box(t*(u/2-.12),e.Hr-.05,l/2-.05,.12,.08,.04,{c:t<0?J.sirenR:J.sirenB,mr:[0,.1],g:i}),r.push({p:[t*(u/2-.12),e.Hr-.05,l/2-.02],n:[0,0,1],size:.7,g:i,col:bt[i]})}}if(s.has(`destination`)){let t=h(0,e.Hr-.25);n.lights.box(0,e.Hr-.22,t[2]+.03,u*.7,.2,.02,{c:P(`#1a1405`),mr:[0,.3],g:F.aux})}if(s.has(`oldCargo`)){let t=e.k3+.04,r=l-.07,i=a.floor||.78,o=t=>e.section(t).pts[18],s={c:P(`#2a62a4`),mr:[0,.55]},c={c:P(`#8a6a45`),mr:[0,.82]};for(let e of[-1,1])Z(n.detail,(n,a)=>{let s=X(t,r,n),c=o(s);return[e*c[0],X(c[1],i,a),s-l/2]},10,1,0,s,[-e,0,0]);Z(n.detail,(e,n)=>{let a=X(t,r,n),s=o(a);return[(e-.5)*2*s[0],i,a-l/2]},2,10,0,c,w);for(let e=1;e<6;e++)Z(n.detail,(n,a)=>{let s=X(t,r,a),c=o(s);return[(e/6-.5)*2*c[0]+(n-.5)*.03,i+.004,s-l/2]},1,6,0,{c:P(`#6e5236`),mr:[0,.85]},w);for(let[e,a]of[[t,C],[r,S]])Z(n.detail,(t,n)=>{let r=o(e);return[(t-.5)*2*r[0],X(i,r[1],n),e-l/2]},4,1,0,s,a);let u=t+.22,d=[[-.35,.3,.42,.42,.4,J.wood],[.32,.25,.5,.36,.5,J.woodD],[0,1.05,.6,.3,.3,J.sack],[-.42,1.2,.36,.36,.34,P(`#d8402e`)],[.4,1.25,.3,.3,.3,P(`#3f8a3a`)]];for(let[e,t,r,a,o,s]of d)n.detail.rbox(e,i+a/2,u+t-l/2,r,a,o,.03,{c:s,mr:[0,.85]},1)}}function vr(e,t,n,r,i){let a=t.d,o=new Set(t.ds.feat||[]),s=e.L,c=a.belt,l=r.S,u=(n,r,i=e.zfL*.85+.04,a=s-e.zrL*.85-.04)=>{let o=[];for(let r of[e.dA,e.dB]){if(t.cabOnly&&r>s)continue;let i=n-e.r;i<e.ra&&o.push([r-Math.sqrt(Math.max(0,e.ra*e.ra-i*i))-.015,r+Math.sqrt(Math.max(0,e.ra*e.ra-i*i))+.015])}o.sort((e,t)=>e[0]-t[0]);let c=[],l=i;for(let[e,t]of o)e>l+.05&&c.push([l,Math.min(e,a)]),l=Math.max(l,t);return a>l+.05&&c.push([l,a]),c},d=(e,t,r,a,o,s=n.shell,c=0)=>{for(let n of[-1,1])for(let[d,f]of u(e,t,a,o)){let a=i?Math.max(3,Math.round((f-d)/.35)):Math.max(2,Math.round((f-d)/.12));if(!c)Z(s,(r,i)=>l(X(d,f,r),X(e,t,i),n),a,1,i?.006:.0025,r,[n,0,0]);else{let r=Math.max(1,Math.round((f-d)/c));for(let i=0;i<r;i++)for(let a=0;a<2;a++)Z(s,(o,s)=>l(X(d,f,(i+o)/r),X(e,t,(a+s)/2),n),1,1,.0025,(i+a)%2?Jn(`#15181c`):Jn(`#f1f1ee`),[n,0,0])}}},f=t.livery;if(f===`police`&&d(c-.33,c-.15,Jn(`#1f4fa8`)),f===`ambulance`&&(d(c-.3,c-.12,Jn(`#d02a2a`)),d(c-.34,c-.32,Jn(`#d02a2a`))),f===`taxi`&&d(c-.19,c-.07,i?Jn(`#e8e4da`):null,e.k0+.1,e.k3-.05,n.shell,i?0:.1),f===`fire`&&d(1,1.16,Jn(`#f1f1ee`)),f===`bus`&&d(.5,.62,Jn(`#f1f1ee`)),o.has(`chromeBumpers`)&&d(c-.23,c-.19,Jn(`#f1efe6`)),o.has(`cladding`)&&!i){let t={c:P(`#1d1f22`),mr:[0,.78]};for(let r of[e.dA,e.dB])for(let i of[-1,1])Z(n.detail,(t,n)=>{let a=X(-.12,Math.PI+.12,t),o=e.ra+.004+n*.075,s=r-Math.cos(a)*o,c=Math.max(e.yb(s)+.01,e.r+Math.sin(a)*o);return l(s,c,i)},14,1,.004,t,[i,0,0]);for(let r of[-1,1]){let i=e.dA+e.ra+.06,a=e.dB-e.ra-.06;a>i&&Z(n.detail,(t,n)=>{let o=X(i,a,t);return l(o,e.yb(o)+.04+n*.1,r)},6,1,.004,t,[r,0,0])}}}function yr(e,t,n,r,i){let a=t.d,o=a.W,s=e.L,c=zt(e);t.livery&&vr(e,t,n,c,!0);let l=t.kind!==`car`||a.H>2.2,u=(e,t)=>c.F(e,t)||c.F(e*.6,t)||[e,t,-s/2],d=(e,t)=>c.R(e,t)||c.R(e*.6,t)||[e,t,s/2],f=[0,0,-1],p=[0,0,1],m=i===1?3:2,h=a.nose-(l?.12:.035),g=h-(l?.22:.1),_=e.boxy?l?a.gc+1.1:a.belt-.03:Math.min(a.tail,a.belt)-.04,v=_-(e.boxy?.3:.11);for(let r of[-1,1]){let c=e=>r*X(o*.2,o*.42,e);if(Z(n.lights,(e,t)=>u(c(e),X(g,h,t)),m,1,.008,{...Xn,mr:[.4,.1]},f),t.cabOnly||Z(n.lights,(e,t)=>d(r*X(o*.22,o*.44,e),X(v,_,t)),m,1,.008,Zn,p),i===1&&!t.cabOnly&&t.kind!==`bus`){let t=e.k0+Math.min(.2,(e.k1-e.k0)*.22),i=[r*e.section(t).hw,a.belt+.04,t-s/2];n.shell.box(i[0]+r*.1,i[1]+.05,i[2]+.05,.18,.1,.08,qn)}}if(i===1){let e=g-.02,r=Math.max(a.gc+.18,e-(l?.35:.14));Z(n.shell,(t,n)=>u((t-.5)*o*.36,X(r,e,n)),3,1,.006,Jn(`#0b0c0e`),f);let i=Math.max(a.gc+.2,r-.14);if(Z(n.lights,(e,t)=>u((e-.5)*.52,i+t*.11),1,1,.01,{c:[1,1,1],mr:[0,.38],g:F.plateF},f,(e,t)=>[1-e,t]),!t.cabOnly){let e=Math.max(a.gc+.3,v-.2);Z(n.lights,(t,n)=>d((t-.5)*.52,e+n*.11),1,1,.01,{c:[1,1,1],mr:[0,.38],g:F.plateR},p,(e,t)=>[e,t])}}}function br(e,t,n,r){let i=t.d,a=new Set(t.ds.feat||[]),o=i.L,s=i.W,c=i.hood+i.ws+i.roof+.1-o/2+.08,l=o/2-.02,u=i.gc+.45;for(let e of[-1,1])n.detail.box(e*s*.3,u,(c+l)/2,.12,.22,l-c,Y.black);n.detail.box(0,u-.05,l-.1,s*.92,.18,.14,Y.trim);let d=i.wd/2,f=e=>{for(let t of[-1,1])n.lights.box(t*s*.4,e,l+.01,.2,.09,.03,Zn),n.lights.box(t*s*.4-t*.14,e,l+.01,.07,.09,.03,$n),n.lights.box(t*s*.4+t*.1,e,l+.012,.05,.09,.03,er(t)),r.push({p:[t*s*.4,e,l+.06],n:[0,0,1],size:.5,g:F.tail,col:bt[1]});n.lights.box(0,e-.02,l+.015,.52,.11,.01,{c:[1,1,1],mr:[0,.38],g:F.plateR})};if(a.has(`cargoBox`)||a.has(`ladder`)){let e=(i.box||3.2)-(i.gc+.62),t=i.gc+.62+e/2,r=a.has(`ladder`),o=r?qn:Jn(`#eef0f1`);if(n.shell.rbox(0,t,(c+l)/2,s,e,l-c,.05,o,2),r){for(let r of[-1,1])for(let i=0;i<4;i++){let a=c+.5+i*((l-c-1)/3.5);n.detail.box(r*(s/2+.004),t-.1,a+.6,.01,e*.7,1.15,{c:P(`#c9ced3`),mr:[.8,.35]});for(let i=0;i<6;i++)n.detail.box(r*(s/2+.008),t-.1-e*.3+i*e*.12,a+.6,.006,.012,1.1,Y.metalD)}let r=i.box+.18;for(let e of[-1,1])n.detail.box(e*.42,r,(c+l)/2-.6,.07,.12,l-c+1.6,Y.silver);for(let e=0;e<18;e++)n.detail.box(0,r,c-1.3+e*((l-c+1.6)/17),.84,.03,.035,Y.silver);n.detail.cyl(0,i.box+.08,l-1.2,.18,.18,.3,`y`,Y.metalD,12),n.detail.box(0,i.gc+.75,l+.15,s*.9,.1,.25,Y.steel)}else{Z(n.shell,(e,t)=>[s/2+.004,i.gc+1.1+t*.35,c+.2+(l-c-.4)*e],6,1,0,qn,[1,0,0]),Z(n.shell,(e,t)=>[-s/2-.004,i.gc+1.1+t*.35,c+.2+(l-c-.4)*e],6,1,0,qn,[-1,0,0]),n.detail.box(0,t,l+.003,.02,e*.94,.01,Y.black);for(let r of[-.5,.5])n.detail.box(r*s*.5,t,l+.006,.04,e*.85,.015,Y.steel);for(let r of[-1,1])for(let i=1;i<6;i++)n.detail.box(r*(s/2+.003),t,c+(l-c)*(i/6),.006,e*.96,.025,Y.metalD)}f(i.gc+.85)}if(a.has(`flatdeck`)){let e=i.gc+.95;n.shell.rbox(0,e,(c+l)/2+.2,s*.98,.12,l-c-.3,.03,qn,1),n.detail.box(0,e+.065,(c+l)/2+.2,s*.9,.012,l-c-.4,Y.steel);for(let t=0;t<10;t++)n.detail.box(0,e+.075,c+.5+t*.45,s*.9,.01,.03,Y.metalD);n.detail.box(0,e+.6,c+.15,s*.9,1.1,.12,Y.black),n.detail.box(0,i.gc+.55,l+.1,.18,.18,.5,Y.metalD),n.detail.box(0,i.gc+.42,l+.35,1.2,.1,.12,Y.black),f(i.gc+.75)}let p=e.dB-o/2;for(let e of[-1,1])n.detail.box(e*(s/2-.15),d*2+.06,p,.34,.04,d*2.5,Y.black)}function xr(e,t,n,r){let i=e.d,a=new Set(e.ds.feat||[]),o=i.hood+i.ws+i.roof+.1-i.L/2+.08,s=i.L/2-.02;if(a.has(`flatdeck`))t.shell.box(0,i.gc+.95,(o+s)/2,i.W,.14,s-o,qn);else{let e=(i.box||3.2)-(i.gc+.62);t.shell.box(0,i.gc+.62+e/2,(o+s)/2,i.W,e,s-o,a.has(`ladder`)?qn:Jn(`#eef0f1`))}t.shell.box(0,i.gc+.45,(o+s)/2,i.W*.7,.22,s-o,Jn(`#0d0f11`));for(let e of[-1,1])t.lights.box(e*i.W*.4,i.gc+.85,s+.01,.2,.09,.03,Zn)}var Sr={under:P(`#121315`),black:P(`#0c0d0f`),trim:P(`#16181b`),gloss:P(`#0a0b0d`),white:P(`#f1f1ee`),wood:P(`#8a6a45`),tonneau:P(`#232629`),clad:P(`#1d1f22`)},Cr={under:{c:Sr.under,mr:[0,.95]},clad:{c:Sr.clad,mr:[0,.78]},trim:{c:Sr.trim,mr:[0,.45]}},wr={c:[1,1,1],m:1},Tr=(e,t)=>({c:typeof e==`string`?P(e):e,m:0,...t||{}}),Er=Tr(Sr.gloss),Dr=(e,t,n)=>{let r=Math.max(0,Math.min(1,(n-e)/(t-e)));return r*r*(3-2*r)};function Or(e,t,n){t.d;let r=t.ds,i=new Set(r.feat||[]),a=e.L,o=t.kind,s=t.livery,c=hr(e,t),l=n?2:1,u=n>0,d=u?Tr(Sr.under):Cr.under,f=u?Tr(Sr.trim):Cr.trim,p=i.has(`roofContrast`)||i.has(`whiteRoof`)?Tr(i.has(`whiteRoof`)?`#f1efe6`:`#f1f1ee`):i.has(`roofBlack`)?Er:s===`bus`||s===`ambulance`?Tr(Sr.white):wr,m=i.has(`blackPillars`)?Er:wr,h=e=>{for(let[t,n]of c.side)if(e>t&&e<n)return!0;return!1},g=e=>{for(let[t,n]of c.blackBands||[])if(e>t&&e<n)return!0;return!1};function _(e,t,n){if(!c.busDoors||!n)return null;for(let[n,r]of c.busDoors)if(e>n&&e<r&&t>.3)return e<n+.06||e>r-.06||Math.abs(e-(n+r)/2)<.025?{to:`shell`,a:Er}:{to:`glass`,a:{t:l}};return null}return function(t,n,r,v,y){if(n<2)return{to:u?`shell`:`detail`,a:d};if(n<4)return i.has(`cladding`)?{to:u?`shell`:`detail`,a:u?Tr(Sr.clad):Cr.clad}:s===`police`?{to:`shell`,a:Tr(`#1f4fa8`)}:{to:`shell`,a:wr};if(n<11)return n===10?{to:`shell`,a:c.any&&h(t)?Er:wr}:_(t,r,y)||{to:`shell`,a:wr};if(n<15)return _(t,r,y)||(h(t)?{to:`glass`,a:{t:l}}:g(t)?{to:`shell`,a:Er}:{to:`shell`,a:s===`bus`?Tr(Sr.white):m});if(n<18)return c.any&&n===15&&h(t)?{to:`shell`,a:Er}:s===`bus`?{to:`shell`,a:Tr(Sr.white)}:n>=16&&t>e.k1&&(t<e.k2||e.boxy)&&p!==wr?{to:`shell`,a:p}:t>e.k0-.01&&(t<e.k3+.02||e.boxy)?{to:`shell`,a:m}:{to:`shell`,a:wr};let b=c.ws,x=c.rw;return b&&t>b[0]&&t<b[1]?n===18||t<b[0]+.05||t>b[1]-.025?{to:`shell`,a:Er}:{to:`glass`,a:{t:l}}:x&&t>x[0]&&t<x[1]?n===18||t<x[0]+.03||t>x[1]-.04?{to:`shell`,a:Er}:{to:`glass`,a:{t:l}}:b&&t>b[0]-.075&&t<=b[0]?{to:u?`shell`:`detail`,a:f}:t>=e.k1-.01&&(t<=e.k2+.01||e.boxy)?o===`bus`&&t>a-.25?{to:`shell`,a:Tr(Sr.white)}:(i.has(`pano`)||i.has(`glassRoof`))&&n>=20&&t>e.k1+.1&&t<(e.boxy?a-.35:e.k2-.12)?{to:`glass`,a:{t:2}}:{to:`shell`,a:p}:i.has(`oldCargo`)&&!u&&t>e.k3+.04&&t<a-.07?{skip:!0}:(i.has(`tonneau`)||i.has(`oldCargo`))&&t>e.k3+.05?i.has(`oldCargo`)?{to:u?`shell`:`detail`,a:u?Tr(Sr.wood):{c:Sr.wood,mr:[0,.8]}}:{to:u?`shell`:`detail`,a:u?Tr(Sr.tonneau):{c:Sr.tonneau,mr:[0,.7]}}:{to:`shell`,a:wr}}}function kr(e,t,n,r,i){let a=Lt(e,r,i),o=Or(e,t,r),s=t.kind===`car`&&!t.cabOnly&&r===0?fr(e,t):null,c=(t,n,r)=>{if(n<2)return .35;let i=.62+.38*Dr(e.gc,e.gc+.42,t),a=e.archFac(r);return a>0&&n<7&&(i*=1-.28*a*(1-Dr(e.r*1.6,e.r*2.4,t))),i},l=[0,1,2,1,3,2],u=[0,2,1,1,2,3],d=new Map;return Rt(e,a,r,(e,t,r,i,f)=>{let p=(a[e]+a[e+1])/2,m=(f[1]+f[19])/2,h=Math.abs((f[0]+f[18])/2),g=o(p,t,m,h,i>0);if(g.skip)return;let _=g.to===`glass`?n.glass:g.to===`detail`?n.detail:n.shell,v=g.a||{};if(s&&t>=2&&t<=15&&p>s[0]+.004&&p<s[1]-.004){let e=d.get(v);e||(e=[{...v,g:1},{...v,g:2}],d.set(v,e)),v=e[+(i>0)]}let y=i>0?l:u,b=_===n.shell;for(let n=0;n<6;n++){let r=y[n],i=r*6,o=f[i],s=f[i+1],l=f[i+2];_.vert(o,s,l,f[i+3],f[i+4],f[i+5],v,l*6,s*6+o*6,b?c(s,t,a[e+(r>>1)]):void 0)}}),a}var Ar=new Map;function jr(e,t=!1){let n=t===!0?2:t===!1||t==null?0:Math.max(0,Math.min(2,t|0)),r=e.id+`:`+n,i=Ar.get(r);if(i)return i;let a=Mr(e,n);return Ar.set(r,a),a}function Mr(e,t){let n=Rr(e,t);return t===0&&!gt.has(e.id)&&gt.set(e.id,zr(n.S,e,n.door)),n}vt(e=>{let t=dt(e);if(!t||t.kind===`boat`)return null;if(t.kind===`truck`)return zr(It(t.d,t.ds,t.kind),t,null);let n=It(t.d,t.ds,t.kind);return zr(n,t,fr(n,t))});var Nr=new Map,Pr=new Set;function Fr(e){let t=dt(e);if(!t||t.kind===`boat`){Nr.set(e,null);return}let n=jr(t,1),r=t.ds.rim||(t.kind===`car`?`alloy`:`truck`),i={shell:n.shell,glass:n.glass,detail:n.detail,lights:n.lights,wheel:un(t.r,t.tw,r,1,t)};for(let e of Object.keys(i))i[e]&&(i[e].userData.tcL1=!0);Nr.set(e,i)}Tt(e=>{let t=Nr.get(e);return t===void 0?(Pr.has(e)||(Pr.add(e),typeof requestIdleCallback==`function`?requestIdleCallback(()=>Fr(e),{timeout:1500}):Fr(e)),null):t});var Ir=[[2e4,3600,11e3,2400],[5600,700,64,300],[2400,300,16,120]],Lr=e=>{let t=Ir[e];return{shell:new St(t[0]),glass:new St(t[1]),detail:new St(t[2]),lights:new St(t[3])}};function Rr(e,t){let n=Lr(t),r=[],i=e.d,a=e.ds,o;if(e.kind===`truck`){let s=i.hood+i.ws+i.roof+.1,c={...i,L:s,trunk:.05,rw:.02,tail:i.H-.1,wb:50},l={...a,zr:Math.min(.08,.15/s),pr:6},u=It(i,a,e.kind),d=It(c,l,e.kind),f={...e,d:c,ds:l,doors:null,cabOnly:!0},p=(s-i.L)/2,m=Lr(Math.max(1,t)),h=r.length;kr(d,f,m,t),t===0?(_r(d,f,m,r,zt(d),0),Kn(d,f,m)):yr(d,f,m,r,t);for(let e of Object.keys(m))m[e].translate(0,0,p);for(let e=h;e<r.length;e++)r[e].p[2]+=p;if(r.ex)for(let e of r.ex)e[2]+=p;for(let e of Object.keys(m))n[e].append(m[e]);o=u,t===0?br(o,e,n,r):xr(e,n,r,t)}else{o=It(i,a,e.kind);let s=gr(o,e);kr(o,e,n,t,s.stations),t===0?(_r(o,e,n,r,zt(o),0),Kn(o,e,n)):yr(o,e,n,r,t)}let s=i.wd/2,c=i.W/2-e.tw/2-.02+(a.pt||.3)*.02,l=[];for(let[t,n]of[[e.zF,!0],[e.zR,!1]])for(let e of[-1,1])l.push({x:e*c,y:s,z:t,r:s,front:n,left:e<0});return{shell:n.shell.build(`paint`),glass:n.glass.build(`plain`),detail:n.detail.build(`detail`),lights:Br(n.lights),glows:r,wheels:l,S:o,door:e.kind===`car`?fr(o,e):null,flame:t===0&&r.ex?Vr(r.ex):null}}function zr(e,t,n){let r=t.d,i=t.len,a=n?(n[0]+n[1])/2+.1:t.kind===`car`?r.hood+r.ws*.6+.5:1,o=t.kind!==`car`||t.h>2.2,s=[-t.w*.22,o?Math.max(.6,r.gc+.75):r.gc+.1,a-i/2],c=t.kind===`truck`?{gapsSide:[],gapsTop:[]}:gr(e,t);return{seat:s,gapsSide:c.gapsSide,gapsTop:c.gapsTop,arches:[[e.dA-i/2,e.ra],[e.dB-i/2,e.ra]],L:i,W:t.w,H:t.h,belt:r.belt,gc:r.gc}}function Br(e){let t=e.build(`detail`);return t.setAttribute(`uv`,new f(e.uv.slice(),2)),t}function Vr(e){let t=[];for(let n of[...e].sort((e,t)=>e[0]-t[0])){let e=t[t.length-1];e&&Math.abs(n[0]-e[0]/e[4])<.12?(e[0]+=n[0],e[4]++,e[3]=1):t.push([n[0],n[1],n[2],n[3],1])}for(let e of t)e[0]/=e[4];let n=[],r=[],a=[],o=[];for(let[e,i,s,c]of t)for(let[t,l,u,d]of[[0,.085*c,.95*c,10],[1,.042*c,.5*c,8]]){let c=n.length/3;for(let o=0;o<=5;o++){let c=o/5,f=l*(1-c)**.8*(.7+.6*Math.sin(Math.min(1,c*2.2+.25)*Math.PI*.5));for(let o=0;o<d;o++){let l=o/d*Math.PI*2;n.push(e+Math.cos(l)*f,i+Math.sin(l)*f,s+c*u),r.push(c),a.push(t)}}for(let e=0;e<5;e++)for(let t=0;t<d;t++){let n=c+e*d+t,r=c+e*d+(t+1)%d,i=n+d,a=r+d;o.push(n,i,r,r,i,a)}}let s=new S;return s.setAttribute(`position`,new i(n,3)),s.setAttribute(`aT`,new i(r,1)),s.setAttribute(`aL`,new i(a,1)),s.setIndex(o),s.computeBoundingSphere(),s}function Hr(e,t){let n=[],r=[],a=[],o=[],s=[],c=[],l=[],d=[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]],f=new u;for(let t of e){f.set(t.col);for(let[e,i]of d)n.push(t.p[0],t.p[1],t.p[2]),r.push(e,i),a.push(t.g),o.push(t.size),s.push(f.r,f.g,f.b),c.push(t.omni?2:0),l.push(t.n[0],t.n[1],t.n[2])}if(t&&t.kind!==`boat`){let e=t.len,i=t.w;f.set(`#fff0d8`);let u=t.kind===`car`?16:18;for(let t of[-.28,.28])for(let[d,p]of[[-1,0],[1,0],[1,1],[-1,0],[1,1],[-1,1]])n.push(t*i,.03,-e/2-.3),r.push(d,p),a.push(F.head),o.push(i*.55),s.push(f.r,f.g,f.b),c.push(1),l.push(t*1.5,0,-u)}let p=new S;return p.setAttribute(`position`,new i(n,3)),p.setAttribute(`aCorner`,new i(r,2)),p.setAttribute(`aGrp`,new i(a,1)),p.setAttribute(`aSize`,new i(o,1)),p.setAttribute(`aCol`,new i(s,3)),p.setAttribute(`aFlat`,new i(c,1)),p.setAttribute(`aDir`,new i(l,3)),p.boundingSphere=new ne(new O(0,1,-4),22),p}var Q=(e,t,n)=>[t,n,-e];function Ur(e){let t=e.L,n=e.B,r=e.shape,i=t*r.bow,a=t*r.stern,o=[];for(let e=0;e<=4;e++)o.push(-t/2+a*e/4);let s=Math.max(2,Math.round((t-i-a)/(t*.12)));for(let e=1;e<s;e++)o.push(-t/2+a+(t-i-a)*e/s);for(let e=0;e<12;e++)o.push(t/2-i+i*e/12);o.push(t/2-i*.02);let c=(e,t,n)=>e+(t-e)*n,l=e=>{if(e>t/2-i){let a=(e-(t/2-i))/i;return n/2*Math.max(0,1-a**+(r.bp||1.9))**+(r.bq||.6)}if(e<-t/2+a){let i=(-t/2+a-e)/a;return n/2*c(1,r.tr,i*i)}return n/2},u=e=>e>t/2-i*1.6?r.sheer*((e-(t/2-i*1.6))/(i*1.6))**2:0;return o.map(e=>[e,Math.max(.02,l(e)),u(e)])}function Wr(e){let t=e.b,n=t.lv,a={shell:new St,glass:new St,detail:new St,lights:new St},o=[],s=Ur(t),c=t.L,l=e=>{let n=(e+c/2)/c;return-t.draft*(n>.75?Math.max(.15,1-((n-.75)/.25)**1.4*.85):1)},u=(e,n,r)=>{let i=t.fb+r,a=l(e);return[[0,a],[n*.42,a*.62],[n*.8,a*.2],[n*.95,.02],[n*.99,i*.55],[n,i]]},d=s.map(([e,n,r])=>({x:e,pts:u(e,n,r),zd:t.fb+r,w:n})),f={c:[1,1,1],m:1},p={c:P(n.boot),m:0},m={c:P(n.stripe),m:0},h={c:P(n.deck),mr:[0,.75]},g=[];for(let e of d){let t=[];for(let n=5;n>=1;n--)t.push([-e.pts[n][0],e.pts[n][1]]);for(let n=0;n<6;n++)t.push([e.pts[n][0],e.pts[n][1]]);for(let[n,r]of t)g.push(...Q(e.x,n,r))}let _=new S;_.setAttribute(`position`,new i(g,3));let y=[];for(let e=0;e<d.length-1;e++)for(let t=0;t<10;t++){let n=e*11+t,r=e*11+t+1,i=(e+1)*11+t,a=(e+1)*11+t+1;y.push(n,i,r,r,i,a)}_.setIndex(y),_.computeVertexNormals();let b=_.attributes.position.array,x=_.attributes.normal.array;for(let e=0;e<d.length-1;e++)for(let t=0;t<10;t++){let n=[e*11+t,(e+1)*11+t,e*11+t+1,(e+1)*11+t+1],r=(b[n[0]*3+1]+b[n[3]*3+1])/2,i=(d[e].zd+d[e+1].zd)/2,o=r<.06?p:r>i-.3&&r<i-.14?m:f;for(let e of[n[0],n[1],n[2],n[2],n[1],n[3]])a.shell.vert(b[e*3],b[e*3+1],b[e*3+2],x[e*3],x[e*3+1],x[e*3+2],o,b[e*3+2]*5,b[e*3+1]*5)}_.dispose();for(let e=0;e<d.length-1;e++){let t=d[e],n=d[e+1],r=(e,t)=>Q(e.x,t*e.w*.97,e.zd-.03);a.detail.quad(r(t,-1),r(t,1),r(n,1),r(n,-1),h),a.detail.quad(Q(t.x,-t.w,t.zd),Q(n.x,-n.w,n.zd),Q(n.x,-n.w*.97,n.zd+.05),Q(t.x,-t.w*.97,t.zd+.05),{c:P(`#f4f4f0`),mr:[0,.4]}),a.detail.quad(Q(t.x,t.w*.97,t.zd+.05),Q(n.x,n.w*.97,n.zd+.05),Q(n.x,n.w,n.zd),Q(t.x,t.w,t.zd),{c:P(`#f4f4f0`),mr:[0,.4]})}{let e=d[0];for(let t=0;t<5;t++){let[n,r]=e.pts[t],[i,o]=e.pts[t+1];a.shell.quad(Q(e.x,-n,r),Q(e.x,n,r),Q(e.x,i,o),Q(e.x,-i,o),t<2?p:f)}}let C=e=>{let t=d[0];for(let n of d)Math.abs(n.x-e)<Math.abs(t.x-e)&&(t=n);return t.zd},w=(e,t,n,r,i,a,o,s,c=.06)=>{let l=Q((t+n)/2,(r+i)/2,(a+o)/2);e.rbox(l[0],l[1],l[2],Math.abs(i-r),Math.abs(o-a),Math.abs(n-t),c,s,2)};for(let t of e.parts)if(t.k===`box`){let e={c:P(t.col),m:0};t.band?(w(a.shell,t.x0,t.x1,t.y0,t.y1,t.z0,t.band[0],e,.05),w(a.glass,t.x0+.03,t.x1-.03,t.y0+.02,t.y1-.02,t.band[0],t.band[1],{},.03),w(a.shell,t.x0,t.x1,t.y0,t.y1,t.band[1],t.z1,e,.05)):w(a.shell,t.x0,t.x1,t.y0,t.y1,t.z0,t.z1,e,.05),t.top&&w(a.detail,t.x0+.04,t.x1-.04,t.y0+.04,t.y1-.04,t.z1,t.z1+.02,{c:P(t.top),mr:[0,.6]},.01)}else if(t.k===`glass`){let e=Math.atan2(t.z1-t.z0,t.x1-t.x0),n=Math.hypot(t.z1-t.z0,t.x1-t.x0),r=Q((t.x0+t.x1)/2,0,(t.z0+t.z1)/2);a.glass.box(r[0],r[1],r[2],Math.abs(t.y1-t.y0),.03,n,{},0,-e,0),a.detail.box(r[0],r[1]+(t.z1-t.z0)/2,r[2],Math.abs(t.y1-t.y0)+.04,.04,.05,{c:P(`#d9dee3`),mr:[1,.15]})}else if(t.k===`motor`){let e=C(t.x)-.1,n=Q(t.x-.25,0,e+.35);a.detail.rbox(n[0],n[1],n[2],.42,.62,.5,.12,{c:P(`#f1f1ee`),mr:[.2,.3]},2),a.detail.rbox(n[0],n[1]-.45,n[2]+.05,.22,.6,.25,.06,{c:P(`#1a1c1f`),mr:[.2,.5]},1),a.detail.box(n[0],n[1]+.12,n[2]-.26,.38,.06,.02,{c:P(`#1d6fa5`),mr:[0,.4]})}else if(t.k===`rail`){let e=d.filter(e=>(e.x+c/2)/c>=t.f0&&(e.x+c/2)/c<=t.f1),n={c:P(`#d9dee3`),mr:[1,.15]};for(let r of[-1,1])for(let i=0;i<e.length;i++){let o=e[i],s=Q(o.x,r*o.w*.94,o.zd);if(i%2==0&&a.detail.cyl(s[0],s[1]+t.h/2,s[2],.015,.015,t.h,`y`,n,6),i+1<e.length){let o=e[i+1],c=Q(o.x,r*o.w*.94,o.zd),l=c[0]-s[0],u=c[2]-s[2],d=c[1]-s[1],f=Math.hypot(l,d,u),p=new k().lookAt(new O(0,0,0),new O(l,d,u),new O(0,1,0));p.multiply(new k().makeRotationX(Math.PI/2)),p.setPosition((s[0]+c[0])/2,(s[1]+c[1])/2+t.h,(s[2]+c[2])/2),a.detail.addGeom(new te(.02,.02,f,6),p,n)}}}else if(t.k===`ring`){let e=Q(t.x,t.y,t.z),n=new k().makeRotationY(Math.PI/2).setPosition(e[0]+Math.sign(e[0])*.03,e[1],e[2]);a.detail.addGeom(new r(.28,.07,8,18),n,{c:P(`#f05a1a`),mr:[0,.5]})}else if(t.k===`flag`){let e=Q(t.x,t.y,t.z);a.detail.cyl(e[0],e[1]+.5,e[2],.015,.015,1,`y`,{c:P(`#d9dee3`),mr:[1,.2]},6),a.detail.box(e[0],e[1]+.82,e[2]+.28,.01,.34,.5,{c:P(`#f4f6f8`),mr:[0,.8]}),a.detail.box(e[0]+.007,e[1]+.94,e[2]+.28,.01,.05,.5,{c:P(`#1f4fa8`),mr:[0,.8]}),a.detail.box(e[0]+.007,e[1]+.7,e[2]+.28,.01,.05,.5,{c:P(`#1f4fa8`),mr:[0,.8]})}else if(t.k===`mast`){let e=Q(t.x,t.y,t.z0),n=t.z1-t.z0,r={c:P(t.col),mr:[.3,.4]};a.detail.cyl(e[0],e[1]+n/2,e[2],.06,.09,n,`y`,r,8),t.radar&&a.detail.rbox(e[0],e[1]+n*.55,e[2],t.radar*1.6,.08,.18,.04,{c:P(`#f4f6f8`),mr:[0,.4]},1),t.yard&&a.detail.box(e[0],e[1]+n*.7,e[2],t.yard*1.6,.06,.06,r),a.detail.cyl(e[0],e[1]+n+.08,e[2],.12,.12,.16,`y`,{c:P(`#f4f6f8`),mr:[0,.4]},10)}else if(t.k===`gantry`){let e=Q(t.x,0,C(t.x)),n={c:P(`#d8dcde`),mr:[.5,.4]};for(let r of[-1,1])a.detail.box(e[0]+r*t.w,e[1]+t.h/2,e[2],.1,t.h,.1,n);a.detail.box(e[0],e[1]+t.h,e[2],t.w*2+.1,.1,.1,n)}else if(t.k===`hcyl`){let e=Q(t.x,0,t.z);a.detail.cyl(e[0],e[1],e[2],t.r,t.r,t.w*2*.98,`x`,{c:P(t.col),mr:[0,.85]},16);for(let n of[-1,1])a.detail.cyl(e[0]+n*t.w,e[1],e[2],t.r*1.08,t.r*1.08,.05,`x`,{c:P(t.end),mr:[.2,.5]},16)}else if(t.k===`flat`)w(a.detail,t.x0,t.x1,-t.w,t.w,t.z-.06,t.z,{c:P(t.col),mr:[0,.75]},.02);else if(t.k===`tender`){let e=Q(t.x,0,C(t.x)+.35),n=new k().makeRotationZ(Math.PI/2).setPosition(e[0],e[1],e[2]);a.detail.addGeom(new v(.32,t.len-.64,4,10),n,{c:P(`#7d858e`),mr:[0,.7]})}let T=e.nav,E=(e,t,n,r,i)=>{let s=Q(e,t,n);a.lights.rbox(s[0],s[1],s[2],.09,.07,.12,.02,{c:P(r),mr:[0,.2],g:F.aux},1),o.push({p:s,n:i,size:.55,g:F.aux,col:r,omni:!0})};E(T.side[0],T.side[1],T.side[2],`#20d050`,[1,0,0]),E(T.side[0],-T.side[1],T.side[2],`#ff2020`,[-1,0,0]),E(T.mast[0],T.mast[1],T.mast[2]+.25,`#fff4d8`,[0,1,0]),E(T.stern[0],T.stern[1],T.stern[2],`#fff4d8`,[0,0,1]);{let e=c*.3,t=Q(e,0,C(e)+.3);a.lights.rbox(t[0],t[1],t[2],.16,.12,.08,.03,{c:P(`#cfd7de`),mr:[.2,.1],g:F.head},1),o.push({p:[t[0],t[1],t[2]-.06],n:[0,0,-1],size:.9,g:F.head,col:`#fff4e0`})}return{shell:a.shell.build(`paint`),glass:a.glass.build(`plain`),detail:a.detail.build(`detail`),lights:Br(a.lights),glows:o,wheels:[]}}var Gr=256,Kr=64,qr=null;function Jr(e){let t=(e+1)*2654435761>>>0,n=()=>(t=t*1103515245+12345>>>0,t/4294967296),r=e=>{let t=``;for(let r=0;r<e;r++)t+=Math.floor(n()*10);return t};return e%4==3?`${1+Math.floor(n()*9)}${r(1)}-${r(3)}-${r(2)}`:`${1+Math.floor(n()*9)}${r(2)}-${r(2)}-${r(3)}`}function Yr(e,t,n,r,i,a){e.beginPath(),e.moveTo(t+a,n),e.lineTo(t+r-a,n),e.quadraticCurveTo(t+r,n,t+r,n+a),e.lineTo(t+r,n+i-a),e.quadraticCurveTo(t+r,n+i,t+r-a,n+i),e.lineTo(t+a,n+i),e.quadraticCurveTo(t,n+i,t,n+i-a),e.lineTo(t,n+a),e.quadraticCurveTo(t,n,t+a,n),e.closePath()}function Xr(e,t,n,r,i){e.fillStyle=`#ffffff`,e.fillRect(t,n,r,i),e.fillStyle=`#0038b8`;let a=Math.max(1.4,i*.15);e.fillRect(t,n+i*.1,r,a),e.fillRect(t,n+i*.9-a,r,a);let o=t+r/2,s=n+i/2,c=i*.19;e.strokeStyle=`#0038b8`,e.lineWidth=Math.max(.9,i*.06);for(let t of[-Math.PI/2,Math.PI/2]){e.beginPath();for(let n=0;n<3;n++){let r=t+n*Math.PI*2/3,i=o+Math.cos(r)*c,a=s+Math.sin(r)*c;n?e.lineTo(i,a):e.moveTo(i,a)}e.closePath(),e.stroke()}}function Zr(e,t,n,r,i,a,o){e.fillStyle=a,e.fillText(t,n-.5,r-1.1),e.fillStyle=o,e.fillText(t,n+.7,r+1.3),e.fillStyle=i,e.fillText(t,n,r)}var Qr=`"Arial Narrow", "Roboto Condensed", "Liberation Sans Narrow", "Helvetica Neue", Arial, "Liberation Sans", Helvetica, sans-serif`;function $r(e,t,n,r){let i=t+4,a=n+4;e.fillStyle=`#b8901a`,e.fillRect(t,n,Gr,Kr),e.fillStyle=`#121212`,Yr(e,i,a,248,56,6),e.fill();let o=e.createLinearGradient(0,a,0,a+56);o.addColorStop(0,`#ffd426`),o.addColorStop(.55,`#f8c81a`),o.addColorStop(1,`#e9b612`),e.fillStyle=o,Yr(e,i+2.5,a+2.5,243,51,4.5),e.fill(),e.lineWidth=1,e.strokeStyle=`rgba(255,246,190,0.55)`,e.beginPath(),e.moveTo(i+4,a+56-4),e.lineTo(i+4,a+4),e.lineTo(i+248-4,a+4),e.stroke(),e.strokeStyle=`rgba(80,52,0,0.4)`,e.beginPath(),e.moveTo(i+248-4,a+4),e.lineTo(i+248-4,a+56-4),e.lineTo(i+4,a+56-4),e.stroke(),e.save(),Yr(e,i+2.5,a+2.5,243,51,4.5),e.clip();let s=e.createLinearGradient(0,a,0,a+56);s.addColorStop(0,`#2a5cc4`),s.addColorStop(1,`#173f9e`),e.fillStyle=s,e.fillRect(i+2.5,a+2.5,32,51),e.restore(),Xr(e,i+2.5+4,a+7,24,17),e.textAlign=`center`,e.textBaseline=`alphabetic`,e.font=`bold 16px `+Qr,e.fillStyle=`#ffffff`,e.fillText(`IL`,i+2.5+16,a+56-7.5);let c=i+32+7;e.font=`bold 47px `+Qr;let l=e.measureText(r).width,u=Math.min(.92,202/l);e.save(),e.translate(c+101,a+28+16.5),e.scale(u,1),Zr(e,r,0,0,`#141414`,`rgba(255,248,205,0.75)`,`rgba(70,45,0,0.42)`),e.restore()}function ei(){if(qr)return qr;let e=document.createElement(`canvas`);e.width=Gr*4,e.height=1024;let t=e.getContext(`2d`);for(let e=0;e<64;e++)$r(t,e%4*Gr,Math.floor(e/4)*Kr,Jr(e));return qr=new m(e),qr.colorSpace=x,qr.anisotropy=4,qr.generateMipmaps=!0,qr.minFilter=E,qr}function ti(e,t=new C){let n=String(e??``),r=2166136261;for(let e=0;e<n.length;e++)r^=n.charCodeAt(e),r=Math.imul(r,16777619);let i=(r>>>0)%64,a=i%4,o=Math.floor(i/4);return t.set(a/4,1-(o+1)/16)}var ni=new C(1/4,1/16),ri=16,ii=8,ai=2,oi={uTcK:{value:1}},si=new Set,ci=new Set,li=new Set,ui={},di=(e,t)=>{e.add(t),t.addEventListener(`dispose`,()=>e.delete(t))};function $(e,t,n){return e.includes(t)?e.replace(t,n):(console.warn(`materials: לא נמצא בשיידר — `+t.slice(0,48)),e)}var fi=`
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
`,pi=`#include <beginnormal_vertex>
  if (aDoor > 0.5 && aDoor < 2.5) { float dsg = aDoor < 1.5 ? -1.0 : 1.0; float da = (aDoor < 1.5 ? uDoor.z : uDoor.w) * dsg; float dc = cos(da), dn = sin(da);
    objectNormal = vec3(objectNormal.x * dc + objectNormal.z * dn, objectNormal.y, -objectNormal.x * dn + objectNormal.z * dc); }`,mi=`
  if (aDoor > 0.5 && aDoor < 2.5) { float dsg = aDoor < 1.5 ? -1.0 : 1.0; float da = (aDoor < 1.5 ? uDoor.z : uDoor.w) * dsg; float dc = cos(da), dn = sin(da);
    vec3 pv = vec3(dsg * uDoor.y, 0.0, uDoor.x); vec3 dq = transformed - pv;
    transformed = pv + vec3(dq.x * dc + dq.z * dn, dq.y, -dq.x * dn + dq.z * dc); }`,hi=`attribute float aDoor;
uniform vec4 uDoor;
`,gi={m:.4,r:.3,f:.2,cr:.03},_i={sport:{m:.6,r:.26,f:.26,cr:.015},wedge:{m:.55,r:.24,f:.24,cr:.015},comet:{m:.62,r:.24,f:.26,cr:.015},luxury:{m:.68,r:.24,f:.22,cr:.012},ev:{m:.5,r:.28,f:.2,cr:.02},jeep:{m:.12,r:.45,f:.06,cr:.1},oldpickup:{m:.08,r:.5,f:.04,cr:.16},pickup:{m:.3,r:.36,f:.14,cr:.05},taxi:{m:.05,r:.36,f:0,cr:.04},police:{m:.05,r:.36,f:0,cr:.04},ambulance:{m:.03,r:.36,f:0,cr:.04},firetruck:{m:.05,r:.34,f:0,cr:.04},bus:{m:.04,r:.4,f:0,cr:.06},truck:{m:.06,r:.42,f:0,cr:.07},tow:{m:.06,r:.42,f:0,cr:.07},motorboat:{m:.04,r:.3,f:0,cr:.025},yacht:{m:.04,r:.28,f:0,cr:.02},fishboat:{m:.03,r:.45,f:0,cr:.1}},vi=`${hi}attribute vec4 aPaint;
attribute float aAO;
varying vec4 vPaint;
varying float vDent;
varying vec3 vOP;
varying vec3 vON;
varying float vAO;
varying float vOcc;
uniform vec4 uDentP[4];
uniform vec4 uDentD[4];
uniform float uOcc;
`,yi=`#include <begin_vertex>${mi}
  vOP = position; vON = normal; vAO = aAO > 0.0 ? aAO : 1.0; vOcc = aDoor > 2.5 ? 1.0 : 0.0;
  if (aDoor > 2.5 && uOcc < 0.5) transformed = vec3(0.0, -50.0, 0.0);
  vPaint = aPaint; vDent = 0.0;
  for (int i = 0; i < 4; i++) {
    float rr = uDentD[i].w;
    if (rr > 0.0) {
      float dd = distance(position, uDentP[i].xyz);
      float f = 1.0 - smoothstep(0.0, rr, dd);
      transformed += uDentD[i].xyz * (uDentP[i].w * f * f);
      vDent = max(vDent, f * min(1.0, uDentP[i].w * 8.0));
    }
  }`,bi=`varying vec4 vPaint;
varying float vDent;
varying vec3 vOP;
varying vec3 vON;
varying float vAO;
varying float vOcc;
uniform float uWear;
uniform vec4 uDentP[4];
uniform vec4 uDentD[4];
uniform vec4 uGap[24];
uniform vec2 uGapN;
uniform vec4 uArch[4];
uniform vec4 uLook;
uniform float uFlake;
uniform float uFlop;
uniform mat3 normalMatrix;
`,xi=e=>`
${e?`vec3 tcFlN = vec3( 0.0, 0.0, 1.0 );
float tcFlM = 0.0;`:``}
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
	${e?`#if TC_VQ >= 2
	if ( tcFlM > 0.0 ) {
		vec3 h = normalize( directLight.direction + geometryViewDir );
		float g = pow( saturate( dot( tcFlN, h ) ), 260.0 );
		reflectedLight.directSpecular += directLight.color * ( g * saturate( dot( geometryNormal, directLight.direction ) ) * tcFlM * k );
	}
	#endif`:``}
}
#undef RE_Direct
#define RE_Direct tcRE_Direct
`,Si=xi(!1),Ci=xi(!0),wi=(e,t)=>$(e,`#include <lights_physical_pars_fragment>`,`#include <lights_physical_pars_fragment>
`+fi+t),Ti=`
float tcArch( vec4 ar, vec3 p ) {
	if ( ar.y <= 0.0 ) return 0.0;
	vec2 d = vec2( p.z - ar.x, p.y - ar.z );
	float r = length( d );
	float lip = ( 1.0 - smoothstep( 0.0, 0.08, abs( r - ar.y - 0.03 ) ) ) * ( 0.55 + 0.45 * smoothstep( - 0.1, 0.2, d.x ) );
	float behind = smoothstep( - 0.1, 0.15, d.x ) * ( 1.0 - smoothstep( 0.2, 0.75, d.x ) ) * ( 1.0 - smoothstep( - 0.15, 0.3, d.y ) ) * smoothstep( ar.y - 0.05, ar.y + 0.05, r );
	return max( lip * 0.8, behind );
}
`,Ei=`
	vec4 diffuseColor = vec4( mix( vPaint.rgb, diffuse, vPaint.a ), opacity );
	float tcPx = max( length( fwidth( vOP ) ), 1e-5 );
	vec3 tcN0 = normalize( vON );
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
	float tcAmt = 0.1 + 0.9 * tcW;
	float tcDirt = smoothstep( 0.1, 0.75, max( tcLow, tcSpray ) * tcAmt * 1.4 + ( tcNz - 0.5 ) * 0.55 * tcAmt ) * uLook.w * ( 1.0 - tcOcc );
	float tcTop = smoothstep( 0.45, 0.9, tcN0.y ) * tcW * ( 0.25 + 0.3 * tcN1 ) * uLook.w * ( 1.0 - tcOcc );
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
	float tcCov = 0.0, tcBev = 0.0, tcBevUp = 0.5;
	vec3 tcGapG = vec3( 0.0 );
	if ( tcViewD < 34.0 && tcOcc < 0.5 ) {
		float fade = 1.0 - smoothstep( 20.0, 34.0, tcViewD );
		float ws = smoothstep( 0.3, 0.6, abs( tcN0.x ) ), wt = smoothstep( 0.35, 0.65, tcN0.y );
		float bS = 1.0, bT = 1.0;
		vec3 gS = vec3( 0.0 ), gT = vec3( 0.0 );
		int ns = int( uGapN.x + 0.5 ), nt = int( uGapN.y + 0.5 );
		if ( ws > 0.0 ) for ( int i = 0; i < ${ri}; i ++ ) {
			if ( i >= ns ) break;
			vec4 s = uGap[ i ];
			vec2 pa = vOP.zy - s.xy, ba = s.zw - s.xy;
			vec2 dv = pa - ba * clamp( dot( pa, ba ) / max( dot( ba, ba ), 1e-8 ), 0.0, 1.0 );
			float d = length( dv );
			if ( d < bS ) { bS = d; gS = vec3( 0.0, dv.y, dv.x ) / max( d, 1e-5 ); }
		}
		if ( wt > 0.0 ) for ( int i = 0; i < ${ii}; i ++ ) {
			if ( i >= nt ) break;
			vec4 s = uGap[ ${ri} + i ];
			vec2 pa = vOP.xz - s.xy, ba = s.zw - s.xy;
			vec2 dv = pa - ba * clamp( dot( pa, ba ) / max( dot( ba, ba ), 1e-8 ), 0.0, 1.0 );
			float d = length( dv );
			if ( d < bT ) { bT = d; gT = vec3( dv.x, 0.0, dv.y ) / max( d, 1e-5 ); }
		}
		float hw = 0.0025, bw = 0.0035;
		float cS = tcLine( bS, hw, tcPx ) * ws, cT = tcLine( bT, hw, tcPx ) * wt;
		tcCov = max( cS, cT ) * fade;
		bool useS = bS * ( 2.0 - ws ) < bT * ( 2.0 - wt );
		float bd = useS ? bS : bT;
		tcGapG = useS ? gS : gT;
		#if TC_VQ >= 1
			tcBev = max( 0.0, ( 1.0 - smoothstep( hw, hw + bw + tcPx * 0.5, bd ) ) * min( 1.0, bw / tcPx ) - tcCov ) * fade * ( useS ? ws : wt );
			tcBevUp = clamp( 0.5 + 0.5 * normalize( tcN0 - tcGapG * 0.8 ).y, 0.0, 1.0 );
		#endif
	}
`,Di=`
	// מכה: הקודקודים זזים בשיידר הקודקודים אבל הנורמלים לא — כאן "מכופפים" את הנורמל לפי שיפוע השקע,
	// כך שהמכה נראית בהחזרה (האופק והעיר מתעוותים בתוכה), כמו במכונית אמיתית
	if ( vDent > 0.002 ) {
		vec3 bend = vec3( 0.0 );
		for ( int i = 0; i < 4; i ++ ) {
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
`,Oi=`
	roughnessFactor = mix( roughnessFactor, 0.6, tcPr );
	roughnessFactor = mix( roughnessFactor, 0.32, tcBm );
	roughnessFactor = mix( roughnessFactor, 0.9, max( tcDirt, max( tcTop, tcBurn ) ) );
	// הנהג: בד ועור מט — שיער (כהה) מחוספס מאוד (לא "קסדה" מבריקה), עור וחולצה בהירה ~0.6
	roughnessFactor = mix( roughnessFactor, mix( 0.94, 0.62, smoothstep( 0.03, 0.2, dot( vPaint.rgb, vec3( 0.3, 0.59, 0.11 ) ) ) ), tcOcc );`,ki=`
	metalnessFactor = mix( metalnessFactor, 0.0, max( max( tcPr, tcDirt ), max( tcOcc, tcTop ) ) );
	metalnessFactor = mix( metalnessFactor, 1.0, tcBm );
	metalnessFactor = mix( metalnessFactor, 0.12, tcBurn );`,Ai=`
	#ifdef USE_CLEARCOAT
		// לכה עבה מעט מ-0.04 "הפיזיקלי" — ההחזרות הן מה שהעין מזהה כ"מכונית" (ריאליזם מסוגנן)
		material.clearcoatF0 = vec3( 0.05 );
		material.clearcoat *= ( 1.0 - max( max( tcPr, tcDirt * 0.9 ), max( tcBurn, tcOcc ) ) ) * ( 1.0 - tcTop * 0.7 ) * ( 1.0 - tcCov );
		material.clearcoatRoughness = min( 1.0, material.clearcoatRoughness + tcW * 0.06 + tcScr * 0.4 );
	#endif`,ji=`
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
		#endif
	}
	#endif
`,Mi=`
	outgoingLight *= 1.0 - 0.9 * tcCov;
	#if defined( RE_IndirectSpecular )
		outgoingLight = outgoingLight * ( 1.0 - tcBev * 0.45 * ( 1.0 - tcBevUp ) ) + iblIrradiance * ( tcBev * tcBevUp * 0.11 * ( 1.0 - tcNight() ) );
	#endif
`,Ni=`
	{
		float ao = vAO * mix( 1.0, 0.45, tcOcc );
		reflectedLight.indirectDiffuse *= ao;
		reflectedLight.indirectSpecular *= ao;
		#ifdef USE_CLEARCOAT
			clearcoatSpecularIndirect *= mix( 1.0, ao, 0.75 );
		#endif
		reflectedLight.directDiffuse *= mix( 1.0, ao, 0.3 );
	}`;function Pi(e,t,n){let r=_i[n]||gi,i=new d({color:e,metalness:r.m,roughness:r.r,clearcoat:1,clearcoatRoughness:r.cr,specularIntensity:.45,envMap:t||null,envMapIntensity:1}),a=[],o=[];for(let e=0;e<4;e++)a.push(new h(0,0,0,0)),o.push(new h(0,0,0,0));let s=yt(n),c=[];for(let e=0;e<24;e++)c.push(new h(0,0,0,0));let l=0,u=0;if(s){for(let e of s.gapsSide||[])l<ri&&c[l++].set(e[0],e[1],e[2],e[3]);for(let e of s.gapsTop||[])u<ii&&c[ri+u++].set(e[0],e[1],e[2],e[3])}let f=s&&s.arches||[],p=[0,1,2,3].map(e=>{let t=f[e];return t?new h(t[0],t[1],t[2]==null?t[1]*.86:t[2],1):new h(0,0,0,0)}),m={uDentP:{value:a},uDentD:{value:o},uWear:{value:0},uDoor:{value:new h(0,0,0,0)},uOcc:{value:1},uGap:{value:c},uGapN:{value:new C(l,u)},uArch:{value:p},uLook:{value:new h(s?s.gc||.18:.2,s&&s.belt||.9,s&&s.H||1.4,+!!s)},uFlake:{value:r.f},uFlop:{value:Math.min(.9,r.m*1.45)}};return i.userData.U=m,i.userData.seat=s&&s.seat?s.seat:null,i.userData.type=n,i.onBeforeRender=(e,t,n,r,a)=>At(i,t,n,a),i.onBeforeCompile=e=>{Object.assign(e.uniforms,m,oi);let t=e.vertexShader;t=$(t,`#include <beginnormal_vertex>`,pi),t=$(t,`#include <begin_vertex>`,yi),e.vertexShader=`#define TC_VQ ${ai}\n`+vi+t;let n=e.fragmentShader;n=wi(n,Ci),n=$(n,`void main() {`,Ti+`void main() {`),n=$(n,`vec4 diffuseColor = vec4( diffuse, opacity );`,Ei),n=$(n,`#include <roughnessmap_fragment>`,`#include <roughnessmap_fragment>`+Oi),n=$(n,`#include <metalnessmap_fragment>`,`#include <metalnessmap_fragment>`+ki),n=$(n,`#include <normal_fragment_begin>`,`#include <normal_fragment_begin>`+Di),n=$(n,`#include <lights_physical_fragment>`,`#include <lights_physical_fragment>`+Ai),n=$(n,`#include <lights_fragment_maps>`,`#include <lights_fragment_maps>`+ji),n=$(n,`#include <aomap_fragment>`,`#include <aomap_fragment>`+Ni),n=$(n,`#include <opaque_fragment>`,Mi+`#include <opaque_fragment>`),e.fragmentShader=`#define TC_VQ ${ai}\n`+bi+n},i.customProgramCacheKey=()=>`tc3d-paint-q`+ai,di(si,i),i}var Fi=`${hi}attribute float aTint;\nvarying float vTint;\nvarying vec3 vON;\nvarying float vGZ;\n`,Ii=`
	#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	{
		float nf = tcNight();
		vec3 rg = transformDirectionByInverseViewMatrix( reflect( - geometryViewDir, geometryNormal ), viewMatrix );
		radiance = tcCity( rg, material.roughness, length( fwidth( rg ) ), envMapIntensity * ( 1.0 + 3.0 * nf ), nf );
	}
	#endif
`,Li=`
	{
		float nv = saturate( dot( geometryNormal, geometryViewDir ) );
		float F = 0.04 + 0.96 * pow( 1.0 - nv, 5.0 );
		vec3 n0 = normalize( vON );
		// צד: קדמי (לפני ~מרכז הרכב) בהיר מעט מהאחורי; חזית/אחור לפי כיוון הנורמל
		float Ts = mix( 0.3, 0.2, smoothstep( - 0.1, 0.45, vGZ ) );
		float Tw = mix( Ts, n0.z < 0.0 ? 0.45 : 0.2, smoothstep( 0.3, 0.6, abs( n0.z ) ) );
		float win = step( 0.5, vTint ) * step( vTint, 1.5 );
		float T = vTint < 0.5 ? 0.94 : ( vTint < 1.5 ? Tw : 0.0 );
		float a = clamp( 1.0 - T * ( 1.0 - F ), 0.03, 1.0 );
		// חלון: ההחזרה מעט חזקה מהפיזיקלי (ריאליזם מסוגנן — השמיים והעיר "יושבים" על הזכוכית הכהה)
		outgoingLight = min( outgoingLight * ( 1.0 + 0.3 * win ) / a, vec3( 6.0e4 ) );
		diffuseColor.a = a;
	}
`;function Ri(e){let t=new d({color:725013,metalness:0,roughness:.03,ior:1.52,envMap:e||null,envMapIntensity:1,transparent:!0,depthWrite:!1,side:2});t.forceSinglePass=!0,t.userData.tcRole=`glass`;let n={uDoor:{value:new h(0,0,0,0)}};return t.userData.U=n,t.onBeforeCompile=e=>{Object.assign(e.uniforms,n,oi);let t=e.vertexShader;t=$(t,`#include <beginnormal_vertex>`,pi),t=$(t,`#include <begin_vertex>`,`#include <begin_vertex>`+mi+`
 vTint = aTint; vON = normal; vGZ = position.z;`),e.vertexShader=`#define TC_VQ ${ai}\n`+Fi+t;let r=e.fragmentShader;r=wi(r,Si),r=$(r,`vec4 diffuseColor = vec4( diffuse, opacity );`,`vec4 diffuseColor = vec4( diffuse * step( 1.5, vTint ), opacity );`),r=$(r,`#include <lights_fragment_maps>`,`#include <lights_fragment_maps>`+Ii),r=$(r,`#include <opaque_fragment>`,Li+`#include <opaque_fragment>`),e.fragmentShader=`#define TC_VQ ${ai}\nvarying float vTint;
varying vec3 vON;
varying float vGZ;
`+r},t.customProgramCacheKey=()=>`tc3d-glass-q`+ai,di(ci,t),t}var zi=`
	float tcInt = step( 0.5, vGrp ) * step( vGrp, 1.5 );
	float tcRub = step( vMR.x, 0.05 ) * step( 0.86, vMR.y ) * step( max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ), 0.05 );
	float tcRgh = vMR.y, tcMet = vMR.x;
	// גומי אמיתי: אלבדו ~0.02 (אפור כהה מאוד, לא שחור)
	diffuseColor.rgb = mix( diffuseColor.rgb, max( diffuseColor.rgb, vec3( 0.019, 0.019, 0.02 ) ), tcRub );
`,Bi=`
	#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	{
		float nf = tcNight();
		float kN = 1.0 + 2.0 * nf;
		vec3 rw = transformDirectionByInverseViewMatrix( reflect( - geometryViewDir, geometryNormal ), viewMatrix );
		float fw = length( fwidth( rw ) );
		// כרום ומתכת מלוטשת: העיר; כל השאר — מפת הסביבה
		if ( metalnessFactor > 0.5 && material.roughness < 0.3 ) radiance = tcCity( rw, material.roughness, fw, envMapIntensity * kN, nf );
		else radiance *= kN;
		iblIrradiance += vec3( 0.1, 0.12, 0.18 ) * nf;
		// תא הנוסעים: סגור — מעט אור סביבה ובלי מראה
		radiance *= 1.0 - 0.88 * tcInt;
		iblIrradiance *= 1.0 - 0.62 * tcInt;
	}
	#endif
`;function Vi(e){if(!ui.detail){let t=new ee({vertexColors:!0,metalness:1,roughness:1,envMap:e||null});t.onBeforeCompile=e=>{Object.assign(e.uniforms,oi),e.vertexShader=`#define TC_VQ ${ai}\nattribute vec2 aMR;
attribute float aGrp;
varying vec2 vMR;
varying float vGrp;
`+$(e.vertexShader,`#include <begin_vertex>`,`#include <begin_vertex>
 vMR = aMR; vGrp = aGrp;`);let t=e.fragmentShader;t=wi(t,Si),t=$(t,`#include <color_fragment>`,`#include <color_fragment>`+zi),t=$(t,`#include <roughnessmap_fragment>`,`#include <roughnessmap_fragment>
 roughnessFactor = tcRgh;`),t=$(t,`#include <metalnessmap_fragment>`,`#include <metalnessmap_fragment>
 metalnessFactor = tcMet;`),t=$(t,`#include <lights_fragment_maps>`,`#include <lights_fragment_maps>`+Bi),e.fragmentShader=`#define TC_VQ ${ai}\nvarying vec2 vMR;
varying float vGrp;
`+t},t.customProgramCacheKey=()=>`tc3d-detail-q`+ai,t.userData.tcRole=`detail`,ui.detail=t}return ui.detail}var Hi=`
	vec2 tcPIn = vec2( 4.0 / 256.0, 4.0 / 64.0 );
	vec3 tcPt = texture2D( uPlateTex, uPlate.xy + ( tcPIn + clamp( vPUv, 0.0, 1.0 ) * ( 1.0 - 2.0 * tcPIn ) ) * uPlate.zw ).rgb;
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
			// פנס מודרני: פס LED (אור יום) לאורך הקצה העליון, עדשת הקרנה (או שתיים) בתוך קערת כרום
			float far = smoothstep( 0.004, 0.012, tcPx );
			float drl = tcLine( abs( tcPm.y - ( tcHl - 0.009 ) ), 0.0055, tcPx ) * step( 0.045, tcHl );
			float two = step( 0.3, tcWl );
			float pr = clamp( tcHl * 0.28, 0.013, 0.03 );
			float pcy = min( tcHl * 0.42, tcHl - 0.026 - pr );
			vec2 d1 = tcPm - vec2( tcWl * mix( 0.55, 0.34, two ), pcy ), d2 = tcPm - vec2( tcWl * 0.7, pcy );
			vec2 cc = ( two > 0.5 && dot( d2, d2 ) < dot( d1, d1 ) ) ? d2 : d1;
			float r = length( cc );
			float lens = ( 1.0 - smoothstep( pr * 0.72, pr * 0.72 + tcPx, r ) ) * ( 1.0 - far );
			float ring = ( 1.0 - smoothstep( pr, pr + tcPx, r ) ) * ( 1.0 - far ) - lens;
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.012, 0.014, 0.018 ), lens );
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.95 ), ring * 0.8 );
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.88, 0.9, 0.93 ), drl );
			tcMet = mix( mix( 1.0, 0.0, lens ), 0.0, drl );
			tcRgh = mix( mix( 0.12, 0.04, lens ), 0.3, drl );
			tcTilt = - normalize( cc + 1e-6 ) * ( smoothstep( pr, pr * 2.4, r ) * 0.55 * ( 1.0 - far ) * ( 1.0 - drl ) );
			tcElem = mix( mix( 0.45, 1.8, lens ) + ring * 0.4, 1.5, drl );
			tcElemLo = mix( 0.06, 2.6, drl );
		} else {
			// בלי UV: מחזיר כרום עם פסים עדינים (פנס "קלאסי")
			tcTilt = vec2( 0.0, tcRf * 0.14 * ( 1.0 - tcRfa ) );
			tcElem = 0.8 + 0.35 * ( 1.0 - abs( tcRf ) ) * ( 1.0 - tcRfa );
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
			float de = min( min( tcPm.x, tcWl - tcPm.x ), min( tcPm.y, tcHl - tcPm.y ) );
			float guide = tcLine( abs( de - 0.011 ), 0.0035, tcPx ) * step( 0.035, min( tcWl, tcHl ) );
			diffuseColor.rgb *= 1.0 + 0.8 * guide;
			tcTilt *= 1.0 - guide;
			tcRgh = mix( tcRgh, 0.2, guide );
			tcElem = mix( tcElem * 0.75, 1.7, guide );
		}
	} else if ( tcGi <= 6 ) {
		tcMet = 0.1; tcRgh = 0.14;
	}
`,Ui=`
	if ( dot( tcTilt, tcTilt ) > 1e-6 ) normal = normalize( normal + normalMatrix * ( tcU * tcTilt.x + tcV * tcTilt.y ) );`,Wi=`
	if ( tcGi < 8 ) {
		float I = uL[ tcGi ];
		vec3 lc = uLC[ tcGi ] * ( I * mix( tcElemLo < 0.0 ? tcElem : tcElemLo, tcElem, smoothstep( 0.3, 0.9, I ) ) );
		// ליבה כמעט לבנה (bloom) והצבע סביבה; כבוי — רק העדשה
		totalEmissiveRadiance += lc + vec3( max( lc.r, max( lc.g, lc.b ) ) ) * ( 0.24 * smoothstep( 0.6, 1.2, I ) );
	} else if ( tcGi == 9 ) totalEmissiveRadiance += diffuseColor.rgb * ( 0.55 * smoothstep( 0.5, 1.0, uL[ 0 ] ) );
`,Gi=`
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
`;function Ki(e,t){let n=new d({vertexColors:!0,metalness:1,roughness:1,clearcoat:1,clearcoatRoughness:.03,envMap:e||null,envMapIntensity:1}),r=Array(8).fill(0),i=bt.map(e=>new u(e).multiplyScalar(3.2)),a=ti(t);return n.userData.U={uL:{value:r},uLC:{value:i},uPlateTex:{value:ei()},uPlate:{value:new h(a.x,a.y,ni.x,ni.y)}},n.userData.tcRole=`lights`,n.onBeforeCompile=e=>{Object.assign(e.uniforms,n.userData.U,oi),e.vertexShader=`#define TC_VQ ${ai}\nattribute vec2 aMR;
attribute float aGrp;
varying vec2 vMR;
varying float vGrp;
varying vec2 vPUv;
varying vec3 vOP;
varying vec3 vON;
`+$(e.vertexShader,`#include <begin_vertex>`,`#include <begin_vertex>
 vMR = aMR; vGrp = aGrp; vPUv = uv; vOP = position; vON = normal;`);let t=e.fragmentShader;t=wi(t,Si),t=$(t,`#include <color_fragment>`,`#include <color_fragment>`+Hi),t=$(t,`#include <roughnessmap_fragment>`,`#include <roughnessmap_fragment>
 roughnessFactor = tcRgh;`),t=$(t,`#include <metalnessmap_fragment>`,`#include <metalnessmap_fragment>
 metalnessFactor = tcMet;`),t=$(t,`#include <normal_fragment_begin>`,`#include <normal_fragment_begin>`+Ui),t=$(t,`#include <emissivemap_fragment>`,`#include <emissivemap_fragment>`+Wi),t=$(t,`#include <lights_physical_fragment>`,`#include <lights_physical_fragment>
 #ifdef USE_CLEARCOAT
 material.clearcoat *= tcCcA;
 #endif`),t=$(t,`#include <lights_fragment_maps>`,`#include <lights_fragment_maps>`+Gi),e.fragmentShader=`#define TC_VQ ${ai}\nvarying vec2 vMR;
varying float vGrp;
varying vec2 vPUv;
varying vec3 vOP;
varying vec3 vON;
uniform float uL[8];
uniform vec3 uLC[8];
uniform sampler2D uPlateTex;
uniform vec4 uPlate;
uniform mat3 normalMatrix;
`+t},n.customProgramCacheKey=()=>`tc3d-lights-q`+ai,di(li,n),n}var qi=null;function Ji(e){if(qi||!e)return qi;let t=new b,r=new n(50,32,16),a=[],o=r.attributes.position,s=new u(`#4a90d9`),c=new u(`#dcecf5`),l=new u(`#4a4842`),d=new u;for(let e=0;e<o.count;e++){let t=o.getY(e)/50;t>0?d.copy(c).lerp(s,t**.6):d.copy(c).lerp(l,Math.min(1,-t*6)),a.push(d.r,d.g,d.b)}r.setAttribute(`color`,new i(a,3)),t.add(new g(r,new y({vertexColors:!0,side:1})));let f=new ae(e);return qi=f.fromScene(t,.02).texture,f.dispose(),t.traverse(e=>{e.geometry&&e.geometry.dispose(),e.material&&e.material.dispose()}),qi}var Yi=e=>{e.envMap!==Xi&&(e.envMap=Xi,e.needsUpdate=!0)},Xi=null;function Zi(e){Xi=e,ui.detail&&Yi(ui.detail),ci.forEach(Yi),li.forEach(Yi),si.forEach(Yi)}var Qi=1,$i=e=>{e.envMapIntensity=Qi};function ea(e){Qi=e,oi.uTcK.value=e,ui.detail&&(ui.detail.envMapIntensity=e),ci.forEach($i),li.forEach($i)}var ta=e=>{e.needsUpdate=!0};function na(e){let t=e===`low`?0:e===`medium`?1:2;return t===ai||(ai=t,ui.detail&&(ui.detail.needsUpdate=!0),si.forEach(ta),ci.forEach(ta),li.forEach(ta)),ai}var ra=`
attribute vec2 aCorner; attribute float aGrp; attribute float aSize; attribute vec3 aCol; attribute float aFlat; attribute vec3 aDir;
uniform float uL[8]; uniform float uBeam;
varying vec2 vUv; varying vec3 vCol; varying float vI; varying float vFlat;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  int gi = int(aGrp + 0.5);
  float I = uL[gi];
  vCol = aCol; vUv = aCorner; vFlat = aFlat; vI = I;
  if (aFlat > 0.5 && aFlat < 1.5) {
    vI = I * uBeam;
    vec3 side = normalize(vec3(-aDir.z, 0.0, aDir.x));
    vec3 p = position + aDir * aCorner.y + side * aCorner.x * aSize * (0.25 + 1.1 * aCorner.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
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
}`,ia=`
varying vec2 vUv; varying vec3 vCol; varying float vI; varying float vFlat;
uniform float uNight;
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  float f;
  if (vFlat > 0.5 && vFlat < 1.5) {
    float along = vUv.y; float across = abs(vUv.x);
    f = pow(1.0 - along, 1.6) * smoothstep(1.0, 0.2, across) * smoothstep(0.0, 0.12, along) * 0.2;
  } else {
    float r2 = dot(vUv, vUv);
    f = (exp(-r2 * 10.0) * 0.6 + exp(-r2 * 3.0) * 0.1) * clamp(1.0 - r2, 0.0, 1.0);
    f *= (0.35 + 0.65 * uNight);
  }
  gl_FragColor = vec4(vCol * vI * f, 1.0);
  // הטון וה-sRGB — בציור הישיר ב-low (במאגר של postfx three מבטל את שניהם)
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;function aa(e){return new a({vertexShader:ra,fragmentShader:ia,uniforms:{uL:e.uL,uBeam:{value:0},uNight:{value:1}},transparent:!0,depthWrite:!1,blending:2,fog:!1})}var oa=`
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
}`,sa=`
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
}`,ca=null;function la(){return ca||(ca=new a({vertexShader:oa,fragmentShader:sa,uniforms:{uT:{value:0}},transparent:!0,depthWrite:!1,blending:2,side:2,fog:!1}),ca)}export{Ae as A,Ze as C,Re as D,Be as E,ze as O,ot as S,je as T,Qe as _,aa as a,nt as b,Zi as c,Wr as d,jr as f,at as g,F as h,Ri as i,ve as j,ye as k,na as l,un as m,Ji as n,Ki as o,Hr as p,la as r,Pi as s,Vi as t,ea as u,rt as v,Ge as w,dt as x,it as y};