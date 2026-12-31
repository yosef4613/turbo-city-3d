// ציור ואווירה — מזג האוויר: המצב (בהיר/עננים/גשם/ערפל/סערה), המעבר ההדרגתי, הכביש הרטוב (wetness),
// טיפות הגשם (קווים קרובים למצלמה — קריאת ציור אחת) והברקים.
// המצב והרטיבות מתקדמים בצעדי הסימולציה (update — דטרמיניסטי: מערכות אחרות קוראות wetness לאחיזה).
// לוח אוטומטי (כשלא במצב בדיקה): משבצות של 3 שעות משחק לפי הזרע — מעובד מ-quarry/world/weather.js.
import * as THREE from 'three';
import { dryNear, dryAt, DRY_EDGES, DRY_MAX } from '../../shared/dry.js';
import { seasonAt, dayHash } from '../../shared/season.js';

// snow (r8-seasons) — שלג קל בעיר: רק מהלוח האוטומטי, בבוקר חורפי, לעתים רחוקות
export const KINDS = ['clear', 'cloudy', 'rain', 'fog', 'storm', 'snow'];

// הערכים של כל מצב: overcast (השמיים מאפירים), cloud (כיסוי העננים בשמיים), fog (צפיפות FogExp2 — PLAN 15.2),
// rain (טיפות או פתיתים), flakes (הטיפות הן פתיתי שלג), wave (גלים), swell (גל־על ארוך — water.js), wind (רוח, לכיוון הגלים והגשם), light (כמה אור שמש עובר)
export const PRESETS = {
  clear: { overcast: 0, cloud: 0.22, fog: 0.00035, rain: 0, wave: 1, swell: 0, wind: 0.35, light: 1, flakes: 0 },
  cloudy: { overcast: 0.42, cloud: 0.78, fog: 0.0006, rain: 0, wave: 1.25, swell: 0.1, wind: 0.6, light: 0.55, flakes: 0 },
  rain: { overcast: 0.78, cloud: 0.96, fog: 0.0012, rain: 1, wave: 1.55, swell: 0.35, wind: 0.8, light: 0.25, flakes: 0 },
  fog: { overcast: 0.5, cloud: 0.6, fog: 0.003, rain: 0, wave: 0.6, swell: 0, wind: 0.15, light: 0.45, flakes: 0 },
  storm: { overcast: 0.92, cloud: 1, fog: 0.0014, rain: 1.35, wave: 2.4, swell: 1, wind: 1, light: 0.12, flakes: 0 },
  snow: { overcast: 0.62, cloud: 0.92, fog: 0.0009, rain: 0.8, wave: 1.1, swell: 0.1, wind: 0.25, light: 0.4, flakes: 1 },
};
const KEYS = Object.keys(PRESETS.clear);
// סערה/גשם שנבנים בהדרגה (מעבר ארוך, למשל setWeather('storm', 90)): לכל מפתח קטע זמן משלו בתוך המעבר — קודם הרוח
// והעננים, אחר כך האור, הערפל והגלים, ואז הגשם; הברקים רק אחרי BOLT_T. מפתח שלא כאן — לאורך כל המעבר. עד 20 שנ' —
// כולם יחד (כמו תמיד), ומ-60 שנ' — מדורג לגמרי. בסוף (t = 1) — בדיוק ערכי PRESETS.
const STAGE = { wind: [0, 0.4], cloud: [0, 0.45], overcast: [0.04, 0.6], light: [0.06, 0.62], fog: [0.25, 0.85], wave: [0.12, 0.9], rain: [0.34, 0.97] };
export const BOLT_T = 0.8;
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// המשקלים בכל עונה: אביב, קיץ, סתיו, חורף (הקיץ — מהמחצבה: clear .62, cloudy .22, rain .04, wind .12, בלי הסערה). fogMorning — 03:00–09:00
const WEIGHTS = {
  clear: [0.62, 0.8, 0.48, 0.36], cloudy: [0.24, 0.16, 0.28, 0.28], rain: [0.09, 0.004, 0.17, 0.25], storm: [0.02, 0, 0.05, 0.1],
  fogMorning: [0.13, 0.05, 0.16, 0.14], fogDay: [0.005, 0, 0.01, 0.015],
};
const SNOW_DAY = 0.2; // הסיכוי לבוקר מושלג בעיר, ליום חורף

export function createWeatherState(seed = 1) {
  const S = { kind: 'clear', from: { ...PRESETS.clear }, cur: { ...PRESETS.clear }, t: 1, dur: 20, wet: 0, dust: 0, hold: 0, holdK: 0, holdSec: 0, seaWait: null, manualUntil: -1 };
  const hash = (i) => {
    let h = Math.imul((seed >>> 0) ^ Math.imul(i + 1, 2654435761), 1597334677);
    h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  // המצב המתוכנן במשבצת i (3 שעות)
  function planned(i) {
    const h0 = ((i * 3) % 24 + 24) % 24;
    const day = Math.floor((i * 3) / 24) + 1, Q4 = seasonAt(day, h0 + 1.5), W4 = Q4.w, at = (a) => a[0] * W4[0] + a[1] * W4[1] + a[2] * W4[2] + a[3] * W4[3];
    if (Q4.id === 'winter' && W4[3] > 0.9 && h0 >= 3 && h0 < 9 && dayHash(day, seed & 1023) < SNOW_DAY) return 'snow';
    const w = { clear: at(WEIGHTS.clear), cloudy: at(WEIGHTS.cloudy), rain: at(WEIGHTS.rain), storm: at(WEIGHTS.storm), fog: at(h0 >= 3 && h0 < 9 ? WEIGHTS.fogMorning : WEIGHTS.fogDay) };
    const sum = Object.values(w).reduce((a, b) => a + b, 0);
    let r = hash(i) * sum;
    for (const k of KINDS) { r -= w[k] || 0; if (r < 0) return k; }
    return 'clear';
  }
  function set(kind, dur = 20) {
    if (!KINDS.includes(kind)) return false;
    if (kind === S.kind) return false;
    S.from = { ...S.cur };
    S.kind = kind;
    S.t = dur > 0 ? 0 : 1;
    S.dur = Math.max(0.001, dur);
    if (dur <= 0) S.cur = { ...PRESETS[kind] };
    return true;
  }
  // dt — שניות סימולציה; rate — דקות משחק לשנייה (הרטיבות לפי זמן המשחק, כמו במקור)
  function step(dt) {
    if (S.t < 1) {
      S.t = Math.min(1, S.t + dt / S.dur);
      const e = S.t * S.t * (3 - 2 * S.t);
      const to = PRESETS[S.kind];
      const staged = to.rain > S.from.rain ? ease((S.dur - 20) / 40) : 0;
      for (const k of KEYS) {
        const g = staged > 0 && STAGE[k];
        S.cur[k] = S.from[k] + (to[k] - S.from[k]) * (g ? e + (ease((S.t - g[0]) / (g[1] - g[0])) - e) * staged : e);
      }
    }
    // הכביש מתמלא במים בכ-20 שניות של גשם, מתייבש בכ-70
    if (S.holdK !== S.hold) { const d = S.holdSec > 0 ? dt / S.holdSec : 1; S.holdK += Math.max(-d, Math.min(d, S.hold - S.holdK)); }
    const flakes = S.cur.flakes > 0.5 && S.cur.rain > 0.3;
    // אבק השלג בעיר: מצטבר בכ-50 שניות (שעה במשחק בערך), ונמס ב-4 דקות
    S.dust = flakes ? Math.min(1, S.dust + dt / 50) : Math.max(0, S.dust - dt / 240);
    if (S.cur.rain > 0.3 && !flakes) S.wet = Math.min(1, S.wet + (dt * S.cur.rain) / 20);
    else S.wet = Math.max(0, S.wet - dt / 70);
  }
  return {
    S, set, step, planned,
    slot: (absHours) => planned(Math.floor(absHours / 3)),
    /** התחזית: n משבצות של 3 שעות מהשעה absHours — [{ day, hour, kind }]. זה הלוח עצמו, ולכן התחזית מתקיימת (אלא אם משימה קובעת אחרת) */
    forecast(absHours, n = 8) { const i0 = Math.floor(absHours / 3), out = []; for (let k = 0; k < n; k++) { const h = (i0 + k) * 3; out.push({ day: Math.floor(h / 24) + 1, hour: h % 24, kind: planned(i0 + k) }); } return out; },
    save: () => ({ kind: S.kind, wet: Math.round(S.wet * 1000) / 1000, dust: Math.round(S.dust * 1000) / 1000, manualUntil: S.manualUntil, byMission: S.byMission ? 1 : 0, hold: S.hold, ...(S.seaWait ? { seaWait: S.seaWait } : {}) }),
    load(o) {
      if (!o || !KINDS.includes(o.kind)) return;
      S.kind = o.kind; S.cur = { ...PRESETS[o.kind] }; S.from = { ...S.cur }; S.t = 1;
      S.wet = Math.min(1, Math.max(0, +o.wet || 0));
      S.byMission = !!o.byMission; S.hold = S.holdK = Math.min(1, Math.max(0, +o.hold || 0)); S.seaWait = typeof o.seaWait === 'string' ? o.seaWait : null;
      S.dust = Math.min(1, Math.max(0, +o.dust || 0));
      S.manualUntil = Number.isFinite(o.manualUntil) ? o.manualUntil : -1;
    },
  };
}

// ---------- הגשם: טיפות, נתזים — קריאת ציור אחת ----------
// מופעים של ריבוע אחד (InstancedBufferGeometry). שלוש שכבות טיפות בקופסאות שנעות עם המצלמה (הטיפה קבועה בעולם — mod):
// קרובה (קווים עבים, 16 מ'), אמצע (32 מ') ורחוקה (מסך עדין, 64 מ'); ונתזים על הקרקע. הקו של טיפה = הדרך שלה ביחס
// למצלמה בזמן "חשיפה" קצר: הרוח מטה אותו, ובנסיעה מהירה הטיפות באות מולנו. הרוחב — לפי המרחק, לפחות ~פיקסל.
// האור: השמיים (uColor), הפנסים של הרחוב (אותה טקסטורת נתונים כמו שלוליות האור — city/lamps.js) ופנסי הרכב של השחקן.
const RAIN_VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 aA; // טיפה: מקום בקופסה (0..1) ואקראי · נתז: מקום בעולם ורגע הלידה
attribute vec4 aB; // סוג (0 קרובה, 1 אמצע, 2 רחוקה, 3 נתז), סף העוצמה, מהירות יחסית / משך, אקראי
uniform float uTime;
uniform vec3 uCam;
uniform vec3 uFwd;
uniform vec3 uOff;
uniform vec3 uFall;
uniform vec3 uVel;
uniform vec2 uRes;
uniform float uAmount;
uniform float uOpacity;
uniform vec3 uColor;
uniform vec4 uHead;
uniform vec2 uHeadDir;
uniform highp sampler2D uLampTex;
uniform vec4 uLampGrid;
uniform vec3 uLampCol[4];
uniform float uLampSlots;
uniform vec3 uDry[${DRY_EDGES * DRY_MAX}]; // הגגות הקרובים (shared/dry.js): נורמל החוצה ומרחק לכל צלע
uniform vec4 uDryY; // רצפה ותקרה של כל אחד (0,0 — אין)
uniform float uFlake; // 0 גשם … 1 כל הטיפות הן פתיתי שלג
uniform vec3 uOffS;
uniform vec4 uGlass; // השמשה (מבט הנהג): כמה (0..1), מקום המגב 0..1, מחזור המגב 0..1, tan של חצי הזווית לגובה
varying vec2 vQ;
varying vec4 vC;
varying vec3 vS;
// מתחת לגג — אין טיפה
bool tcDry( vec3 w ) {
	for ( int k = 0; k < ${DRY_MAX}; k ++ ) {
		vec2 yy = k == 0 ? uDryY.xy : uDryY.zw;
		if ( w.y <= yy.x || w.y >= yy.y ) continue;
		float m = -1e6;
		for ( int i = 0; i < ${DRY_EDGES}; i ++ ) { vec3 e = uDry[ k * ${DRY_EDGES} + i ]; m = max( m, dot( e.xy, w.xz ) - e.z ); }
		if ( m < 0.0 ) return true;
	}
	return false;
}
// האור של הפנסים על טיפה: עמוד אור מתחת לראש הפנס (מעליו — כלום)
vec3 tcLamps( vec3 w ) {
	vec3 acc = vec3( 0.0 );
	if ( uLampSlots < 0.5 ) return acc;
	vec2 c = ( w.xz - uLampGrid.xy ) * uLampGrid.z;
	ivec2 ts = textureSize( uLampTex, 0 );
	if ( c.x < 0.0 || c.y < 0.0 || c.x >= float( ts.x / 6 ) || c.y >= float( ts.y ) ) return acc;
	ivec2 ci = ivec2( c );
	for ( int i = 0; i < 3; i ++ ) {
		vec4 L = texelFetch( uLampTex, ivec2( ci.x * 6 + i, ci.y ), 0 );
		if ( L.w == 0.0 ) break;
		if ( L.w < 0.0 ) continue;
		float sel = floor( L.w / 64.0 ), r = L.w - sel * 64.0;
		float dy = L.z - w.y;
		vec2 d = L.xy - w.xz;
		float d2 = dot( d, d ), q = clamp( 1.0 - d2 / ( r * r ), 0.0, 1.0 );
		acc += uLampCol[ int( sel ) ] * q * q * ( 9.0 / ( 9.0 + d2 + dy * dy * 0.35 ) ) * smoothstep( -0.4, 0.8, dy );
	}
	return acc;
}
vec3 tcLight( vec3 w ) {
	vec3 c = uColor + tcLamps( w ) * 1.5;
	if ( uHead.w > 0.001 ) {
		vec3 d = w - uHead.xyz;
		float f = dot( d.xz, uHeadDir ), s = dot( d.xz, vec2( - uHeadDir.y, uHeadDir.x ) );
		float k = 1.0 - smoothstep( 0.55, 1.0, abs( s ) / ( 1.1 + max( f, 0.0 ) * 0.34 ) );
		k *= smoothstep( 0.0, 1.5, f ) * ( 1.0 - smoothstep( 9.0, 26.0, f ) ) * ( 1.0 - smoothstep( 0.4, 1.0, ( d.y - 0.2 ) / ( 0.8 + max( f, 0.0 ) * 0.16 ) ) );
		c += vec3( 1.0, 0.93, 0.8 ) * k * uHead.w * 1.3;
	}
	return c;
}
void main() {
	vQ = position.xy;
	vS = vec3( aB.x, 0.0, aB.w );
	gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 ); // מחוץ למסך
	if ( aB.x > 3.5 ) {
		// ---- השמשה במבט הנהג: טיפות שמצטברות ונמחקות, ושני מגבים. במרחק 1.05 מ' — לוח המחוונים והקורות מסתירים אותן ----
		if ( uGlass.x < 0.01 ) return;
		float asp = uRes.x / uRes.y, D = 1.05;
		vec2 hv = vec2( asp, 1.0 ) * uGlass.w * D; // חצי התמונה במטרים
		float L = min( hv.x * 0.92, 0.78 );
		// הצירים: למטה, מול הנהג (שיושב משמאל) ומימין לו; שני המגבים נעים יחד, מימין לשמאל
		vec2 pa = vec2( 0.0, - hv.y * 0.60 ), pb = vec2( L * 0.86, - hv.y * 0.60 );
		if ( aB.x > 4.5 ) {
			vec2 pv = aB.w < 0.5 ? pa : pb;
			float an = mix( 0.10, 2.05, uGlass.y );
			vec2 dir = vec2( cos( an ), sin( an ) ), nr = vec2( - dir.y, dir.x );
			float r = mix( 0.02, L * 0.98, position.y * 0.5 + 0.5 );
			vec3 mv = vec3( pv + dir * r + nr * position.x * mix( 0.011, 0.006, position.y * 0.5 + 0.5 ), - D );
			vC = vec4( uColor * 0.03, min( 1.0, uGlass.x * 3.0 ) );
			vS.x = 5.0;
			gl_Position = projectionMatrix * vec4( mv, 1.0 );
			#include <logdepthbuf_vertex>
			return;
		}
		vec2 p = ( aA.xy * 2.0 - 1.0 ) * hv;
		if ( p.y < - hv.y * 0.52 ) return; // מתחת לשמשה
		// כמה זמן עבר מאז שהמגב עבר כאן (בחלקי מחזור): הוא עולה בחצי הראשון ויורד בשני
		float since = 1.0;
		for ( int k = 0; k < 2; k ++ ) {
			vec2 q = p - ( k == 0 ? pa : pb );
			float rr = length( q ), a01 = ( atan( q.y, q.x ) - 0.10 ) / 1.95;
			if ( rr < L && a01 > 0.0 && a01 < 1.0 ) {
				float t1 = acos( 1.0 - 2.0 * a01 ) / 6.2832; // הרגע שהמגב בזווית הזאת (תנועת קוסינוס)
				since = min( since, min( fract( uGlass.z - t1 ), fract( uGlass.z + t1 ) ) );
			}
		}
		float grow = smoothstep( aB.y * 0.55, aB.y * 0.55 + 0.08, since );
		if ( grow <= 0.0 ) return;
		float sz = mix( 0.005, 0.0165, aB.w * aB.w ) * grow;
		vec3 mv = vec3( p + position.xy * vec2( sz, sz * 1.25 ), - D );
		vC = vec4( uColor * 1.25 + uLampCol[0] * 0.02 * uLampSlots, uGlass.x );
		vS.x = 4.0;
		gl_Position = projectionMatrix * vec4( mv, 1.0 );
		#include <logdepthbuf_vertex>
		return;
	}
	if ( aB.x > 2.5 ) {
		if ( uFlake > 0.5 ) return; // פתיתים לא ניתזים
		// ---- נתז: ריבוע שפונה למצלמה — טבעת (אליפסה לפי זווית המבט) וטיפות שניתזות ----
		float t = ( uTime - aA.w ) / aB.z;
		if ( t < 0.0 || t >= 1.0 || aB.y > uAmount ) return;
		vec3 mv = mat3( viewMatrix ) * ( aA.xyz - cameraPosition );
		float dist = length( mv );
		if ( mv.z > -0.8 ) return;
		float size = 0.085 + 0.075 * aB.w * aB.w;
		vec3 up = mat3( viewMatrix ) * vec3( 0.0, 1.0, 0.0 );
		vec3 side = normalize( cross( up, mv ) );
		// לא פחות מ-5 פיקסלים לרוחב: רחוק — נקודת אור קטנה, לא הבהוב
		float px = projectionMatrix[1][1] * uRes.y * 0.5 / - mv.z;
		float k = max( 1.0, 2.2 / ( size * px ) );
		mv += ( side * position.x + up * ( position.y * 0.5 + 0.28 ) ) * size * k;
		vS.y = t;
		// כמה הטבעת שטוחה: גובה המצלמה מעל הנקודה חלקי המרחק
		vC = vec4( tcLight( aA.xyz + vec3( 0.0, 0.1, 0.0 ) ), uOpacity * ( 1.0 - smoothstep( 16.0, 30.0, dist ) ) / k );
		vS.x = 3.0 + clamp( ( cameraPosition.y - aA.y ) / dist, 0.12, 0.9 );
		vec4 clip = projectionMatrix * vec4( mv, 1.0 );
		// העומק מעט קרוב יותר: הכביש מצויר ~0.1 מ' מעל הקרקע של world, והמדרכה עוד קצת
		vec4 cz = projectionMatrix * vec4( mv * ( 1.0 - min( 0.05, 0.45 / dist ) ), 1.0 );
		clip.z = cz.z / cz.w * clip.w;
		gl_Position = clip;
		#include <logdepthbuf_vertex>
		return;
	}
	// ---- טיפה ----
	// פחות גשם — פחות טיפות (כל אחת נכנסת ויוצאת ברכות), לא רק חיוורות יותר
	float on = smoothstep( aB.y, aB.y + 0.18, uAmount );
	if ( on <= 0.0 ) return;
	float box = aB.x < 0.5 ? 16.0 : aB.x < 1.5 ? 32.0 : 64.0;
	vec3 mid = uCam + uFwd * box * 0.36;
	bool flake = aA.w < uFlake;
	vec3 rel = mod( aA.xyz * box + ( flake ? uOffS : uOff ) * aB.z - mid, box ) - box * 0.5;
	vec3 e = abs( rel ) / ( box * 0.5 );
	float edge = 1.0 - smoothstep( 0.72, 1.0, max( e.x, max( e.y, e.z ) ) );
	rel += mid;
	if ( tcDry( rel ) ) return;
	if ( flake ) {
		// ---- פתית: מרחף לצדדים, עגול ורך; רחוק — לפחות שני פיקסלים ----
		float ph = aA.w * 91.0 + aB.y * 47.0;
		rel += vec3( sin( uTime * 1.1 + ph ), 0.0, cos( uTime * 0.9 + ph * 1.3 ) ) * 0.35;
		vec3 mv = mat3( viewMatrix ) * ( rel - cameraPosition );
		if ( mv.z > - 0.5 ) return;
		float px = projectionMatrix[1][1] * uRes.y * 0.5 / - mv.z, r = 0.016 + 0.016 * aB.w, k = max( 1.0, 1.15 / ( r * px ) );
		mv.xy += position.xy * r * k;
		vS.x = 2.2;
		vC = vec4( tcLight( rel ) * 1.55, on * edge * smoothstep( 0.5, 1.6, - mv.z ) * uOpacity * min( 1.0, 1.35 / k ) * 0.95 );
		gl_Position = projectionMatrix * vec4( mv, 1.0 );
		#include <logdepthbuf_vertex>
		return;
	}
	float exposure = aB.x < 0.5 ? 0.030 : aB.x < 1.5 ? 0.042 : 0.075;
	vec3 streak = ( uFall * aB.z - uVel ) * exposure;
	float sl = length( streak );
	streak *= min( 1.0, ( aB.x < 0.5 ? 0.8 : 1.5 ) / sl );
	vec3 a = mat3( viewMatrix ) * ( rel - cameraPosition ), b = mat3( viewMatrix ) * ( rel - streak - cameraPosition );
	if ( max( a.z, b.z ) > -0.7 ) return;
	vec4 ca = projectionMatrix * vec4( a, 1.0 ), cb = projectionMatrix * vec4( b, 1.0 );
	vec2 hr = uRes * 0.5;
	vec2 pa = ca.xy / ca.w * hr, pb = cb.xy / cb.w * hr;
	vec2 d = pb - pa;
	float dl = max( length( d ), 0.001 );
	d /= dl;
	vec4 c = position.y > 0.0 ? cb : ca;
	float z = - a.z;
	float w = ( aB.x < 0.5 ? 0.0085 : 0.010 ) * projectionMatrix[1][1] * hr.y / z; // רוחב בפיקסלים
	float hw = max( w, 1.25 ) * 0.5 + 0.35;
	c.xy += ( vec2( - d.y, d.x ) * position.x * hw + d * position.y * 0.5 ) / hr * c.w;
	float al = aB.x < 0.5 ? 0.50 : aB.x < 1.5 ? 0.42 : 0.30;
	al *= ( 0.55 + 0.45 * aB.w ) * on * edge * smoothstep( 0.8, 2.4, z ) * uOpacity;
	al *= smoothstep( 0.0, 4.0, dl ); // קו קצר מפיקסלים בודדים (מבט לאורך הנפילה) — נמוג
	vC = vec4( tcLight( rel ), al );
	gl_Position = c;
	#include <logdepthbuf_vertex>
}
`;
const RAIN_FRAG = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec2 vQ;
varying vec4 vC;
varying vec3 vS;
void main() {
	#include <logdepthbuf_fragment>
	float a;
	if ( vS.x > 4.5 ) { gl_FragColor = vec4( vC.rgb * vC.a, vC.a );
		return;
	} else if ( vS.x > 3.9 ) {
		// טיפה על הזכוכית: שפה כהה למעלה, אור למטה (הטיפה הופכת את התמונה) ונקודת ברק
		float r = length( vQ );
		if ( r > 1.0 ) discard;
		float rim = smoothstep( 0.55, 1.0, r ), hi = 1.0 - smoothstep( 0.0, 0.35, length( vQ - vec2( -0.25, 0.35 ) ) );
		vec3 c = vC.rgb * ( 0.62 - 0.45 * vQ.y * ( 0.4 + rim ) + hi * 0.9 );
		a = vC.a * ( 1.0 - smoothstep( 0.82, 1.0, r ) ) * ( 0.34 + 0.6 * rim + hi );
		a = min( a, 1.0 );
		gl_FragColor = vec4( c, 1.0 );
		#include <tonemapping_fragment>
		#include <colorspace_fragment>
		gl_FragColor = vec4( gl_FragColor.rgb * a, a );
		return;
	}
	if ( vS.x > 2.1 && vS.x < 2.5 ) {
		a = 1.0 - smoothstep( 0.35, 1.0, length( vQ ) );
	} else if ( vS.x > 2.5 ) {
		float t = vS.y, sq = vS.x - 3.0;
		// y=0 — הקרקע (הריבוע מוסט למעלה ב-VS)
		vec2 p = vec2( vQ.x, vQ.y * 0.5 + 0.28 );
		float r = length( vec2( p.x, p.y / sq ) ), R = 0.15 + 0.75 * sqrt( t );
		a = ( 1.0 - smoothstep( 0.0, 0.16 + 0.14 * t, abs( r - R ) ) ) * ( 1.0 - t ) * ( 1.0 - t ) * 0.55;
		// הניתז: עמוד דק שקופץ ונופל, ושתי טיפות לצדדים
		float h = t * ( 1.0 - t ) * 4.0;
		vec2 q = vec2( ( p.x - ( vS.z - 0.5 ) * 0.3 * t ) * 2.6, p.y - h * 0.34 ) / vec2( 1.0, 0.12 + 0.34 * h );
		a += ( 1.0 - smoothstep( 0.05, 1.0, length( q * vec2( 1.6, 1.0 ) ) ) ) * ( 1.0 - t ) * 0.8;
		vec2 q1 = p - vec2( -0.6 * t, h * ( 0.2 + 0.3 * vS.z ) ), q2 = p - vec2( 0.6 * t, h * ( 0.5 - 0.3 * vS.z ) );
		a += ( 1.0 - smoothstep( 0.0, 0.012, min( dot( q1, q1 ), dot( q2, q2 ) ) ) ) * ( 1.0 - t ) * 0.7;
		a = min( a, 1.0 );
	} else {
		a = ( 1.0 - vQ.x * vQ.x ) * smoothstep( -1.0, -0.7, vQ.y ) * ( 1.0 - smoothstep( -0.2, 1.0, vQ.y ) * 0.9 );
	}
	a *= vC.a;
	if ( a < 0.003 ) discard;
	gl_FragColor = vec4( vC.rgb, 1.0 );
	// ציור ישיר לקנבס (low — r6-gpu): טון ו-sRGB כמו בשאר החומרים; לתוך מאגר ה-postfx — בלי שינוי (three מבטל אותם שם)
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	// אלפא מוכפלת מראש: הטיפה מוסיפה אור, ומסתירה רק חלק ממה שמאחוריה
	gl_FragColor = vec4( gl_FragColor.rgb * a, a * 0.7 );
}
`;

const WRAP = 256; // ההיסט המצטבר נעטף: כפולה של כל הקופסאות גם כפול המהירויות היחסיות (1, 1.25, 1.5)
const SPLASH = { r0: 2.2, r1: 24, high: 45 }; // מרחקים מהמצלמה, וגובה המצלמה מעל הקרקע שממנו אין נתזים

// count — סך הטיפות, splashes — הנתזים. ground(x, z) → גובה המשטח (כביש, גשר, רציף, קרקע) או null (מים)
// glass — טיפות על השמשה במבט הנהג, ואחריהן שני מגבים: מופעים באותה רשת (בלי קריאת ציור נוספת); מחוץ למבט הזה הן לא מצוירות
const GLASS_DROPS = 190;
export function createRain(count = 3000, splashes = 200) {
  const n = splashes + count + GLASS_DROPS + 2;
  const A = new Float32Array(n * 4), B = new Float32Array(n * 4);
  let s = 4242;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < splashes; i++) {
    A[i * 4 + 3] = -1e6;
    B.set([3, (i + 0.5) / splashes * 0.85, 0.24 + 0.16 * rnd(), rnd()], i * 4);
  }
  for (let i = 0; i < count; i++) {
    const k = i / count, o = (splashes + i) * 4;
    A.set([rnd(), rnd(), rnd(), rnd()], o);
    // בגשם רגיל (1) — כ-3/4 מהטיפות, בסערה — כולן
    B.set([k < 0.14 ? 0 : k < 0.5 ? 1 : 2, rnd() * 1.1, 1 + 0.25 * Math.floor(rnd() * 3), rnd()], o);
  }
  for (let i = 0; i < GLASS_DROPS + 2; i++) {
    const o = (splashes + count + i) * 4, blade = i - GLASS_DROPS;
    A.set([rnd(), rnd(), rnd(), rnd()], o);
    B.set(blade >= 0 ? [5, 0, 1, blade] : [4, rnd(), 1, rnd()], o);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const aA = new THREE.InstancedBufferAttribute(A, 4);
  aA.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aA', aA);
  g.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 4));
  g.instanceCount = n;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
  const V3 = () => ({ value: new THREE.Vector3() });
  const uniforms = {
    uTime: { value: 0 }, uCam: V3(), uFwd: V3(), uOff: V3(), uFall: { value: new THREE.Vector3(1, -8.5, 0.5) }, uVel: V3(),
    uRes: { value: new THREE.Vector2(1280, 720) },
    uAmount: { value: 0 }, uOpacity: { value: 1 },
    uColor: { value: new THREE.Color(0.55, 0.6, 0.66) },
    uHead: { value: new THREE.Vector4() }, uHeadDir: { value: new THREE.Vector2(0, -1) },
    // הפנסים של העיר — index.js מצביע על המדים של city (עד אז: כבוי)
    uFlake: { value: 0 }, uOffS: V3(), uGlass: { value: new THREE.Vector4(0, 0, 0, 0.6) },
    uLampTex: { value: null }, uLampGrid: { value: new THREE.Vector4(0, 0, 1 / 16, 0) },
    uLampCol: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] }, uLampSlots: { value: 0 },
    uDry: { value: Array.from({ length: DRY_EDGES * DRY_MAX }, () => new THREE.Vector3()) }, uDryY: { value: new THREE.Vector4() },
  };
  const mat = new THREE.ShaderMaterial({
    name: 'TcRain', uniforms, vertexShader: RAIN_VERT, fragmentShader: RAIN_FRAG,
    transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'tc-rain';
  mesh.frustumCulled = false;
  mesh.userData.shadow = false;
  mesh.renderOrder = 50;
  mesh.visible = false;

  const prev = new THREE.Vector3(1e9, 0, 0), vel = uniforms.uVel.value, off = uniforms.uOff.value, fall = uniforms.uFall.value, fwd = uniforms.uFwd.value, offS = uniforms.uOffS.value, GL = uniforms.uGlass.value;
  const cen = new THREE.Vector3(1e9, 0, 0);
  const wrap = (v) => v - Math.floor(v / WRAP) * WRAP;
  const R = Math.random; // קישוט בלבד (frame) — לא נוגע בסימולציה
  const dry = [];
  let dry0 = null, dry1 = null;
  function roofs(p) {
    dryNear(p.x, p.z, dry);
    const a = dry[0] || null, b = dry[1] || null;
    if (a === dry0 && b === dry1) return;
    dry0 = a; dry1 = b;
    uniforms.uDryY.value.set(a ? a.y0 : 0, a ? a.y1 : 0, b ? b.y0 : 0, b ? b.y1 : 0);
    for (let k = 0; k < dry.length; k++) for (let i = 0; i < DRY_EDGES; i++) uniforms.uDry.value[k * DRY_EDGES + i].fromArray(dry[k].E, i * 3);
  }
  function place(i, now, ground, cam, yaw, fresh) {
    const a = yaw + (R() + R() - 1) * 1.05, r = SPLASH.r0 + (SPLASH.r1 - SPLASH.r0) * Math.pow(R(), 0.75);
    const x = cam.x + vel.x * 0.2 + Math.sin(a) * r, z = cam.z + vel.z * 0.2 + Math.cos(a) * r;
    let y = ground(x, z);
    if (y != null && dry.length && dryAt(x, y + 0.1, z, dry)) y = null; // רצפה מתחת לגג
    const o = i * 4, life = B[o + 2];
    A[o] = x; A[o + 2] = z;
    A[o + 1] = y == null ? -1e4 : y + 0.1;
    A[o + 3] = fresh ? now - R() * life : now + R() * 0.12;
  }
  // כל פריים: dt שניות, camera, wind — עוצמת הרוח (0..1), amount — עוצמת הגשם (0..1.35), ground — ראו למעלה, camGround — הקרקע מתחת למצלמה
  // o: flake — כמה מהטיפות הן פתיתים (0..1), glass — המצלמה במושב הנהג (0..1)
  let wipe = 0;
  function update(dt, camera, amount, wind, ground, camGround, o = null) {
    const p = camera.position, U = uniforms;
    camera.getWorldDirection(fwd);
    // מהירות המצלמה, מוחלקת; קפיצה (טלפורט, צילום) — אפס
    const dx = p.x - prev.x, dy = p.y - prev.y, dz = p.z - prev.z, jump = dx * dx + dy * dy + dz * dz > 64;
    if (jump) vel.set(0, 0, 0);
    else if (dt > 1e-4) {
      const k = 1 - Math.exp(-dt * 8), m = 0.75 / dt; // ×0.75 — הטיה ברורה, בלי שהכול הופך לקווים אופקיים
      vel.x += (dx * m - vel.x) * k; vel.y += (dy * m - vel.y) * k; vel.z += (dz * m - vel.z) * k;
    }
    prev.copy(p);
    // הרוח: בסיס לפי מזג האוויר + משבים איטיים
    U.uTime.value += dt;
    const t = U.uTime.value, w = wind * (3.2 + 1.3 * Math.sin(t * 0.37) + 0.7 * Math.sin(t * 1.13 + 1));
    fall.set(0.91 * w, -8.5, 0.42 * w);
    off.set(wrap(off.x + fall.x * dt), wrap(off.y + fall.y * dt), wrap(off.z + fall.z * dt));
    offS.set(wrap(offS.x + fall.x * 0.6 * dt), wrap(offS.y - 1.35 * dt), wrap(offS.z + fall.z * 0.6 * dt));
    U.uFlake.value = o ? o.flake : 0;
    // המגבים: מחזור של 1.15 שנ' בגשם כבד, 1.7 בגשם רגיל (עולים ויורדים בתנועת קוסינוס)
    GL.x = o ? o.glass : 0;
    if (GL.x > 0) { wipe = (wipe + dt / (amount > 1.1 ? 1.15 : 1.7)) % 1; GL.z = wipe; GL.y = 0.5 - 0.5 * Math.cos(wipe * Math.PI * 2); GL.w = Math.tan((camera.fov * Math.PI) / 360); }
    U.uCam.value.copy(p);
    U.uAmount.value = amount;
    roofs(p);
    if (!ground || !splashes || p.y - camGround > SPLASH.high) return;
    const yaw = Math.atan2(fwd.x, fwd.z), far2 = (SPLASH.r1 + 14) ** 2, all = cen.distanceToSquared(p) > 400;
    let ch = false;
    for (let i = 0; i < splashes; i++) {
      const o = i * 4;
      if (all || t > A[o + 3] + B[o + 2] || (A[o] - p.x) ** 2 + (A[o + 2] - p.z) ** 2 > far2) { place(i, t, ground, p, yaw, all); ch = true; }
    }
    cen.copy(p);
    if (ch) { aA.clearUpdateRanges(); aA.addUpdateRange(0, splashes * 4); aA.needsUpdate = true; }
  }
  return { mesh, uniforms, update, dispose() { g.dispose(); mat.dispose(); } };
}

// ---------- הברקים ----------
// הבזק = פעימה אחת או שתיים (אותו ברק), עם דעיכה מהירה וזנב רך. רובם — ברק שרואים, בתוך שדה הראייה; השאר — הבזק בעננים.
// לא יותר מ-3 הבזקים בשנייה. קישוט: Math.random מותר (frame)
export function createLightning() {
  const L = { flash: 0, bolt: new THREE.Vector4(1, 0, 0, 0) };
  let next = 2.5, again = -1, power = 1;
  function strike(yaw, fov = 1, visible = Math.random() < 0.72, aim = Math.random() < 0.85) {
    // yaw — כיוון המבט (atan2(x, z)); רובם (aim) בתוך ‎±0.42 מרוחב התמונה, השאר — מסביב
    const a = yaw + (aim ? (Math.random() - 0.5) * 0.84 * fov : (Math.random() - 0.5) * 6.28);
    L.bolt.set(Math.sin(a), Math.cos(a), 1 + Math.random() * 60, visible ? 1 : 0);
    power = visible ? 0.85 + Math.random() * 0.15 : 0.35 + Math.random() * 0.3;
    L.flash = power;
    again = Math.random() < 0.45 ? 0.34 + Math.random() * 0.12 : -1;
    next = 3 + Math.random() * 9;
  }
  function update(dt, active, yaw, fov, off = false) {
    if (off) { L.flash = 0; L.bolt.w = 0; again = -1; return; }
    L.flash *= Math.exp(-dt * (L.flash > 0.3 * power ? 9 : 4.5));
    if (L.flash < 0.01) { L.flash = 0; if (again < 0) L.bolt.w = 0; }
    if (again >= 0) { again -= dt; if (again < 0) L.flash = Math.max(L.flash, power * 0.75); }
    if (active) { next -= dt; if (next <= 0) strike(yaw, fov); }
  }
  // סופה רחוקה (גשם רגיל): הבהוב חלש בעננים או ברק דק באופק, כל 9–28 שנ'
  let nextFar = 6;
  function far(dt, yaw, fov) {
    nextFar -= dt;
    if (nextFar > 0) return false;
    nextFar = 9 + Math.random() * 19;
    strike(yaw, fov, Math.random() < 0.55, Math.random() < 0.75);
    L.flash = power = 0.2 + Math.random() * 0.16; again = Math.random() < 0.5 ? 0.3 : -1;
    return true;
  }
  return { L, strike, update, far };
}

// ---------- הקשת ----------
// אחרי הגשם: האוויר עוד מלא טיפות (wetness), הגשם כמעט פסק, והשמש יצאה ונמוכה מ-42° (מעל זה הקשת כולה מתחת לאופק).
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function rainbowTarget(S, sunElevDeg) {
  const W = S.cur;
  return sm(0.1, 0.6, S.wet) * (1 - sm(0.1, 0.5, W.rain)) * sm(3, 7, sunElevDeg) * (1 - sm(36, 41, sunElevDeg)) * (1 - sm(0.3, 0.75, W.overcast));
}
