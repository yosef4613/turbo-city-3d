// ציור ואווירה — עיבוד אחרי הציור (postprocessing 6.39): MSAA במאגר HDR (HalfFloat), זוהר (bloom, mipmap blur),
// מיפוי צבעים (tone.js; ‏ACES / AgX — ?tone=), ויגנט עדין (0.25). בלי SMAA (MSAA במקומו), בלי עיוות כרומטי.
// אם משהו נכשל — null, והציור ממשיך ישירות (טון ACES של three).
import * as THREE from 'three';
import { TONE_GLSL } from './tone.js';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect, Effect, BlendFunction } from 'postprocessing';

// ניקוי NaN/Inf לפני ה-bloom (סבב 3, דוח ה-GPU של הבעלים: מלבן שחור על 84–92% מהמסך רק עם postfx, רק ב-GPU אמיתי).
// פיקסל NaN אחד נכנס למפות ה-mipmap של ה-bloom ומתפשט לבלוקים ענקיים. בדיקה לפי הביטים (לא isnan — מהדרים
// מוחקים אותה), ואחר כך clamp מתחת לגבול של HalfFloat. מעבר מסך מלא אחד (~1 מ"ש ב-GPU משולב ב-1080p).
const SANITIZE = /* glsl */`
bool tcBad( float x ) { return ( floatBitsToUint( x ) & 0x7f800000u ) == 0x7f800000u; }
void mainImage( const in vec4 inputColor, const in vec2 uv, out vec4 outputColor ) {
	vec3 c = inputColor.rgb;
	if ( tcBad( c.r ) || tcBad( c.g ) || tcBad( c.b ) ) c = vec3( 0.0 );
	outputColor = vec4( clamp( c, 0.0, 6.0e4 ), 1.0 );
}
`;
class SanitizeEffect extends Effect {
  // SRC — מחליף את הפיקסל (NORMAL = mix(dst, src, 1) — ו-NaN·0 נשאר NaN)
  constructor() { super('TcSanitize', SANITIZE, { blendFunction: BlendFunction.SRC }); }
}

// חידוד זול (סבב 4, רזולוציה דינמית): כשמציירים ב-60–90% מהרזולוציה, הדפדפן מגדיל את הקנבס בסינון ליניארי
// והתמונה "רכה". חידוד בסגנון CAS — 4 שכנים, והתוצאה מוגבלת לטווח של השכנים (בלי הילות) — בתוך המעבר היחיד
// שכבר קיים (טון + ויגנט), כך שאין מעבר מסך נוסף: 4 דגימות טקסטורה לפיקסל. ‏strength 0 — כבוי.
const SHARPEN = /* glsl */`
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
`;
class SharpenEffect extends Effect {
  constructor() {
    super('TcSharpen', SHARPEN, { uniforms: new Map([['strength', new THREE.Uniform(0)]]) });
  }
}

// הטון שלנו (tone.js) — אותה פונקציה שהחומרים מחילים בעצמם ב-low. החשיפה: renderer.toneMappingExposure, בכל פריים
class TcToneEffect extends Effect {
  constructor() {
    super('TcTone', 'uniform float exposure;\n' + TONE_GLSL + 'void mainImage( const in vec4 inputColor, const in vec2 uv, out vec4 outputColor ) { outputColor = vec4( tcTone( inputColor.rgb * exposure ), inputColor.a ); }',
      { blendFunction: BlendFunction.SRC, uniforms: new Map([['exposure', new THREE.Uniform(1)]]) });
  }
}

export const POST_Q = {
  high: { msaa: 4, bloom: true, levels: 7 },
  medium: { msaa: 2, bloom: true, levels: 5 },
  low: { msaa: 0, bloom: false, levels: 4 },
};

// rgb11 (r6-gpu, ‏low — ‏HD 620, זיכרון משותף): מאגרי הסצנה ב-R11F_G11F_B10F (‏4 בתים לפיקסל, עדיין HDR — בלי סימן ובלי
// אלפא) במקום RGBA16F (‏8 בתים): כל פרגמנט שנכתב, וכל קריאה במעבר הטון — חצי רוחב פס. צריך EXT_color_buffer_float
// (בלעדיו — HalfFloat כמו קודם). ‏?rt16=1 — כבוי (השוואה).
export function createPost({ renderer, scene, camera, level = 'high', tone = 'tc', rgb11 = false }) {
  const q = POST_Q[level] || POST_Q.high;
  const gl = renderer.getContext();
  const maxSamples = gl.getParameter(gl.MAX_SAMPLES) || 0;
  const composer = new EffectComposer(renderer, {
    frameBufferType: THREE.HalfFloatType,
    multisampling: Math.min(q.msaa, maxSamples),
  });
  // עומק הפוך (reversed-Z): מאגר העומק של הסצנה — צף 32 ביט (אחרת 24 ביט, והדיוק מרחוק אובד)
  if (renderer.capabilities.reversedDepthBuffer) {
    const dt = new THREE.DepthTexture(1, 1);
    dt.type = THREE.FloatType;
    dt.name = 'tc-scene-depth';
    composer.inputBuffer.depthTexture = dt;
    composer.inputBuffer.dispose();
  }
  // סבב 3, מהירות שלב 2 (דוח ה-GPU: ב-medium/high עם עומק הפוך — פריים של 600–880 מ"ש בערך פעם בשנייה): עם MSAA
  // three "מפענח" בכל פריים גם את העומק (blitFramebuffer של עומק צף 32 ביט מרובה דגימות) — ב-ANGLE/D3D11 זה מסלול
  // איטי. אף מעבר אחרי הציור לא קורא את העומק (ניקוי, bloom, טון, ויגנט) — מפענחים רק את הצבע. ?rdr=1 — כמו קודם.
  if (!(typeof location !== 'undefined' && /[?&]rdr=1\b/.test(location.search))) {
    // שני המאגרים (הם מתחלפים בין המעברים)
    for (const b of [composer.inputBuffer, composer.outputBuffer]) { if (b) { b.resolveDepthBuffer = false; b.resolveStencilBuffer = false; } }
  }
  composer.addPass(new RenderPass(scene, camera));
  // רק כשיש bloom (ב-low אין — פיקסל NaN נשאר פיקסל אחד, וחוסכים מעבר)
  if (q.bloom) composer.addPass(new EffectPass(camera, new SanitizeEffect()));
  const bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.92, luminanceSmoothing: 0.35, intensity: 0.4, radius: 0.72, levels: q.levels });
  const own = tone !== 'aces' && tone !== 'agx';
  const toneMap = own ? new TcToneEffect() : new ToneMappingEffect({ mode: tone === 'agx' ? ToneMappingMode.AGX : ToneMappingMode.ACES_FILMIC });
  const vignette = new VignetteEffect({ offset: 0.32, darkness: 0.25 });
  // low — חידוד לרזולוציה דינמית (לפני הטון: עובד על הצבע הליניארי של המאגר)
  const sharpen = level === 'low' ? new SharpenEffect() : null;
  const effects = q.bloom ? [bloom, toneMap, vignette] : sharpen ? [sharpen, toneMap, vignette] : [toneMap, vignette];
  const pass = new EffectPass(camera, ...effects);
  composer.addPass(pass);
  // r3-perf-gpu (high/medium): ה-composer משכפל את מאגר הסצנה גם למאגר השני — כלומר גם הוא מרובה דגימות (MSAA ×4 ב-high).
  // אבל רק הציור של הסצנה צריך MSAA; מעבר הניקוי (מסך מלא) כתב לתוכו 4 דגימות לכל פיקסל ואחר כך עוד פענוח (blit) — בלי
  // שום תועלת: הוא מעתיק פיקסל לפיקסל מתמונה שכבר פוענחה. המאגר השני — רגיל (דגימה אחת, בלי עומק): אותה תמונה בדיוק.
  // ‏?postms2=1 — כמו קודם (השוואה).
  if (q.msaa && maxSamples && !(typeof location !== 'undefined' && /[?&]postms2=1\b/.test(location.search))) {
    const ib = composer.inputBuffer;
    const ob = new THREE.WebGLRenderTarget(ib.width, ib.height, { type: ib.texture.type, depthBuffer: false, stencilBuffer: false, generateMipmaps: false });
    ob.texture.name = 'tc-post-out';
    ob.texture.minFilter = THREE.LinearFilter; ob.texture.magFilter = THREE.LinearFilter;
    composer.outputBuffer.dispose();
    composer.outputBuffer = ob;
  }
  // אחרי הוספת המעברים (הם מאותחלים עם הסוג HalfFloat — לא נוגעים במאגרים הפנימיים שלהם)
  const r11 = !!rgb11 && !q.bloom && renderer.extensions.has('EXT_color_buffer_float');
  if (r11) {
    for (const b of [composer.inputBuffer, composer.outputBuffer]) {
      if (!b) continue;
      b.texture.format = THREE.RGBFormat;
      b.texture.type = THREE.UnsignedInt101111Type;
      b.dispose();
    }
  }
  return {
    composer,
    bloom: q.bloom ? bloom : null,
    level,
    // לעלות המוערכת (index.js): מעברי מסך מלא אחרי הציור (ניקוי NaN + אפקטים מאוחדים), ‏MSAA בפועל
    fullPasses: q.bloom ? 2 : 1,
    bytesPerPx: r11 ? 4 : 8, // מאגר הסצנה
    msaa: Math.min(q.msaa, maxSamples),
    setSize(w, h) { composer.setSize(w, h); },
    setBloom(intensity) { if (q.bloom) bloom.intensity = intensity; },
    // חוזק החידוד (0–1): לפי שיעור הרזולוציה — ב-100% כבוי
    setSharpen(v) { if (sharpen) sharpen.uniforms.get('strength').value = v; },
    render(dt) { if (own) toneMap.uniforms.get('exposure').value = renderer.toneMappingExposure / 0.6; composer.render(dt); },
    dispose() { composer.dispose(); },
  };
}
