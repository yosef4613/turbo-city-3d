// ציור ואווירה — עיבוד אחרי הציור (postprocessing 6.39): MSAA במאגר HDR (HalfFloat), זוהר (bloom, mipmap blur),
// מיפוי צבעים (ACES — PLAN 15.2; AgX כחלופה), ויגנט עדין (0.25). בלי SMAA (MSAA במקומו), בלי עיוות כרומטי.
// אם משהו נכשל — null, והציור ממשיך ישירות (טון ACES של three).
import * as THREE from 'three';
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

export const POST_Q = {
  high: { msaa: 4, bloom: true, levels: 7 },
  medium: { msaa: 2, bloom: true, levels: 5 },
  low: { msaa: 0, bloom: false, levels: 4 },
};

export function createPost({ renderer, scene, camera, level = 'high', tone = 'aces' }) {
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
  const toneMap = new ToneMappingEffect({ mode: tone === 'agx' ? ToneMappingMode.AGX : ToneMappingMode.ACES_FILMIC });
  const vignette = new VignetteEffect({ offset: 0.32, darkness: 0.25 });
  const effects = q.bloom ? [bloom, toneMap, vignette] : [toneMap, vignette];
  const pass = new EffectPass(camera, ...effects);
  composer.addPass(pass);
  return {
    composer,
    bloom: q.bloom ? bloom : null,
    level,
    setSize(w, h) { composer.setSize(w, h); },
    setBloom(intensity) { if (q.bloom) bloom.intensity = intensity; },
    render(dt) { composer.render(dt); },
    dispose() { composer.dispose(); },
  };
}
