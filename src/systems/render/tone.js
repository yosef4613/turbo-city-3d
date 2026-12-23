// ציור ואווירה — מיפוי הטונים וצבע התמונה (סבב 4, r4-gfx-light). עקומה אחת לכל הרמות: ב-low בתוך כל חומר
// (CustomToneMapping של three — ציור ישיר לקנבס), וב-medium/high במעבר ה-postfx (TcToneEffect ב-post.js).
// למה לא ACES: העקומה של three מחשיכה את הצללים פי 2–3 (כביש ואספלט יצאו שחורים ב-low גם בצהריים), מאפירה את הבהירים
// ומסיטה גוונים. כאן: רגל רכה (צל נשאר קריא), כתף שלא שורפת לבן, מעט רוויה, וצביעה מפוצלת — צל קר, אור חם.
// העלות: פחות מ-ACES (בלי שתי הכפלות מטריצה). ‏?tone=aces / agx — להשוואה.
import * as THREE from 'three';

export const TONE_GLSL = /* glsl */`
vec3 tcTone( vec3 x ) {
	x = max( x, vec3( 0.0 ) );
	vec3 c = ( x * ( 2.51 * x + 0.075 ) ) / ( x * ( 2.43 * x + 0.72 ) + 0.14 );
	float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
	c = mix( vec3( l ), c, 1.10 );
	c *= mix( vec3( 0.95, 0.99, 1.07 ), vec3( 1.02, 1.0, 0.965 ), smoothstep( 0.0, 0.5, l ) );
	return clamp( c, 0.0, 1.0 );
}
`;

let saved = null;
// ההחלפה לפני שהחומרים מתקמפלים (render.init). three כופל את החשיפה בתוך הפונקציה; ‎/0.6 — אותה מוסכמה כמו ב-ACES
// (EXPOSURE_SCALE ב-sun.js), כך שהחשיפה בטבלה היא החשיפה בפועל
export function installTone() {
  if (saved) return;
  const C = THREE.ShaderChunk, src = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
  if (!C.tonemapping_pars_fragment.includes(src)) throw new Error('three השתנה — אין CustomToneMapping');
  saved = C.tonemapping_pars_fragment;
  C.tonemapping_pars_fragment = saved.replace(src, TONE_GLSL + 'vec3 CustomToneMapping( vec3 color ) { return tcTone( color * ( toneMappingExposure / 0.6 ) ); }');
}
export function uninstallTone() {
  if (!saved) return;
  THREE.ShaderChunk.tonemapping_pars_fragment = saved;
  saved = null;
}
export const toneConst = (name) => (name === 'aces' ? THREE.ACESFilmicToneMapping : name === 'agx' ? THREE.AgXToneMapping : THREE.CustomToneMapping);
