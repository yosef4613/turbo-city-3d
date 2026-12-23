// ציור ואווירה — צינור הציור של medium/high (r4-fast2x, מכונה 81): אותה תמונה כמו post.js (postprocessing), בפחות עבודה.
// post.js: סצנה ב-RGBA16F, אחר כך מסך מלא לניקוי NaN, מסך מלא לבהירות (גם הוא 16F), פירמידת bloom, ומסך מלא לטון.
// כאן:
//   1. הסצנה → מאגר R11G11B10F (‏4 בתים לפיקסל ולא 8, כפול מספר הדגימות של MSAA), ברזולוציה פנימית innerScale מהקנבס.
//   2. bloom — הסף והניקוי בתוך ההורדה הראשונה (ישר לחצי רזולוציה), ואותה פירמידה: 13 דגימות למטה, 9 למעלה, אותו radius.
//   3. מעבר אחרון אחד, ברזולוציה המלאה של הקנבס: הגדלה חדה ששומרת קצוות (EASU של FSR1, בקיצור — ראו UP), bloom (SCREEN),
//      ACES/AgX של three, ויגנט ו-sRGB. הממשק הוא HTML מעל הקנבס — תמיד חד.
// ההגדלה: ציור ב-70% מהקנבס = חצי מהפיקסלים. במחשב של הבעלים (1536×864 ב-dpr 1.25) הקנבס היה 1536×864 והדפדפן מתח
// אותו ל-1920×1080 בסינון ליניארי; כאן הקנבס עצמו 1920×1080 — קצוות וטקסט של שלטים חדים יותר, בפחות פיקסלים של סצנה.
import * as THREE from 'three';

const PIPE_Q = {
  high: { msaa: 4, levels: 7 },
  medium: { msaa: 2, levels: 5 },
};

const VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4( position.xy, 1.0, 1.0 ); }
`;

// ההורדה הראשונה: סף הבהירות (כמו LuminanceMaterial) על כל דגימה, ובדיקת NaN/Inf לפי הביטים (פיקסל NaN אחד היה
// מתפשט בפירמידה למלבן שחור — רק בכרטיס אמיתי). ההורדות הבאות — אותן 13 דגימות בלי סף.
const DOWN = /* glsl */`
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform vec2 uThr; // סף, סף + ריכוך
varying vec2 vUv;
vec3 tap( vec2 o ) {
	vec3 c = texture2D( tSrc, vUv + o * uTexel ).rgb;
	#ifdef FIRST
	if ( ( floatBitsToUint( c.r ) & 0x7f800000u ) == 0x7f800000u || ( floatBitsToUint( c.g ) & 0x7f800000u ) == 0x7f800000u || ( floatBitsToUint( c.b ) & 0x7f800000u ) == 0x7f800000u ) return vec3( 0.0 );
	c *= smoothstep( uThr.x, uThr.y, dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) );
	#endif
	return c;
}
void main() {
	vec3 c = ( tap( vec2( -1.0, 1.0 ) ) + tap( vec2( 1.0, 1.0 ) ) + tap( vec2( -1.0, -1.0 ) ) + tap( vec2( 1.0, -1.0 ) ) ) * 0.125;
	c += ( tap( vec2( -2.0, 2.0 ) ) + tap( vec2( 0.0, 2.0 ) ) + tap( vec2( 2.0, 2.0 ) ) + tap( vec2( -2.0, 0.0 ) ) + tap( vec2( 0.0 ) )
		+ tap( vec2( 2.0, 0.0 ) ) + tap( vec2( -2.0, -2.0 ) ) + tap( vec2( 0.0, -2.0 ) ) + tap( vec2( 2.0, -2.0 ) ) ) * 0.05556;
	gl_FragColor = vec4( c, 1.0 );
}
`;
const UPS = /* glsl */`
uniform sampler2D tSrc;
uniform sampler2D tBase;
uniform vec2 uTexel;
uniform float uRadius;
varying vec2 vUv;
#define T( x, y ) texture2D( tSrc, vUv + vec2( x, y ) * uTexel ).rgb
void main() {
	vec3 c = T( 0.0, 0.0 ) * 0.25 + ( T( 0.0, 1.0 ) + T( -1.0, 0.0 ) + T( 1.0, 0.0 ) + T( 0.0, -1.0 ) ) * 0.125
		+ ( T( -1.0, 1.0 ) + T( 1.0, 1.0 ) + T( -1.0, -1.0 ) + T( 1.0, -1.0 ) ) * 0.0625;
	gl_FragColor = vec4( mix( texture2D( tBase, vUv ).rgb, c, uRadius ), 1.0 );
}
`;

// ההגדלה (UP): 4 הטקסלים שמסביב לנקודה. אין ביניהם הפרש (שמיים, כביש, קיר — רוב המסך) → ערבוב ליניארי, וזהו: 4 קריאות.
// יש קצה → EASU: עוד 8 טקסלים, כיוון הקצה ועוצמתו, וגרעין לנצ'וש מתוח לאורך הקצה; התוצאה מוגבלת לטווח של 4 הקרובים
// (בלי הילות). הצבעים נדחסים קודם ב-c/(1+max) — אחרת פנס בוהק ב-HDR "בולע" את הקצה שלידו — ונפתחים בחזרה בסוף.
const FINAL = /* glsl */`
#include <common>
#include <tonemapping_pars_fragment>
uniform sampler2D tSrc;
uniform sampler2D tBloom;
uniform vec2 uSrc;       // גודל המאגר הפנימי
uniform float uBloom;
uniform vec2 uVig;       // offset, darkness
varying vec2 vUv;
vec3 sq( vec3 c ) { return c / ( 1.0 + max( c.r, max( c.g, c.b ) ) ); }
vec3 usq( vec3 c ) { return c / max( 1.0 - max( c.r, max( c.g, c.b ) ), 1e-3 ); }
float lu( vec3 c ) { return c.g + 0.5 * ( c.r + c.b ); }
#ifdef UP
ivec2 gB, gM;
vec3 px( int x, int y ) { return sq( texelFetch( tSrc, clamp( gB + ivec2( x, y ), ivec2( 0 ), gM ), 0 ).rgb ); }
void eset( inout vec2 dir, inout float len, float w, float lA, float lB, float lC, float lD, float lE ) {
	float dc = lD - lC, cb = lC - lB;
	float lenX = max( abs( dc ), abs( cb ) );
	float dirX = lD - lB;
	lenX = lenX > 0.0 ? clamp( abs( dirX ) / lenX, 0.0, 1.0 ) : 0.0;
	float ec = lE - lC, ca = lC - lA;
	float lenY = max( abs( ec ), abs( ca ) );
	float dirY = lE - lA;
	lenY = lenY > 0.0 ? clamp( abs( dirY ) / lenY, 0.0, 1.0 ) : 0.0;
	dir += vec2( dirX, dirY ) * w;
	len += dot( vec2( lenX, lenY ), vec2( lenX, lenY ) ) * w;
}
void etap( inout vec3 aC, inout float aW, vec2 off, vec2 dir, vec2 len2, float lob, float clp, vec3 c ) {
	vec2 v = vec2( off.x * dir.x + off.y * dir.y, - off.x * dir.y + off.y * dir.x ) * len2;
	float d2 = min( dot( v, v ), clp );
	float wB = 0.4 * d2 - 1.0, wA = lob * d2 - 1.0;
	wB *= wB; wA *= wA;
	wB = 1.5625 * wB - 0.5625;
	float w = wB * wA;
	aC += c * w; aW += w;
}
vec3 fetchScene() {
	vec2 pp = vUv * uSrc - 0.5;
	vec2 fp = floor( pp ); pp -= fp;
	gB = ivec2( fp ); gM = ivec2( uSrc ) - 1;
	vec3 f = px( 0, 0 ), g = px( 1, 0 ), j = px( 0, 1 ), k = px( 1, 1 );
	vec3 mn = min( min( f, g ), min( j, k ) ), mx = max( max( f, g ), max( j, k ) );
	float fL = lu( f ), gL = lu( g ), jL = lu( j ), kL = lu( k );
	float hi = max( max( fL, gL ), max( jL, kL ) ), lo = min( min( fL, gL ), min( jL, kL ) );
	if ( hi - lo < EDGE * hi + 0.004 ) return usq( mix( mix( f, g, pp.x ), mix( j, k, pp.x ), pp.y ) );
	vec3 b = px( 0, -1 ), c = px( 1, -1 ), e = px( -1, 0 ), h = px( 2, 0 ), i = px( -1, 1 ), l = px( 2, 1 ), n = px( 0, 2 ), o = px( 1, 2 );
	float bL = lu( b ), cL = lu( c ), eL = lu( e ), hL = lu( h ), iL = lu( i ), lL = lu( l ), nL = lu( n ), oL = lu( o );
	vec2 dir = vec2( 0.0 ); float len = 0.0;
	eset( dir, len, ( 1.0 - pp.x ) * ( 1.0 - pp.y ), bL, eL, fL, gL, jL );
	eset( dir, len, pp.x * ( 1.0 - pp.y ), cL, fL, gL, hL, kL );
	eset( dir, len, ( 1.0 - pp.x ) * pp.y, fL, iL, jL, kL, nL );
	eset( dir, len, pp.x * pp.y, gL, jL, kL, lL, oL );
	float dirR = dot( dir, dir );
	if ( dirR < 1.0 / 32768.0 ) dir = vec2( 1.0, 0.0 ); else dir *= inversesqrt( dirR );
	len = len * 0.5; len *= len;
	float st = 1.0 / max( abs( dir.x ), abs( dir.y ) );
	vec2 len2 = vec2( 1.0 + ( st - 1.0 ) * len, 1.0 - 0.5 * len );
	float lob = 0.5 + ( 0.25 - 0.04 - 0.5 ) * len;
	float clp = 1.0 / lob;
	vec3 aC = vec3( 0.0 ); float aW = 0.0;
	etap( aC, aW, vec2( 0.0, -1.0 ) - pp, dir, len2, lob, clp, b );
	etap( aC, aW, vec2( 1.0, -1.0 ) - pp, dir, len2, lob, clp, c );
	etap( aC, aW, vec2( -1.0, 1.0 ) - pp, dir, len2, lob, clp, i );
	etap( aC, aW, vec2( 0.0, 1.0 ) - pp, dir, len2, lob, clp, j );
	etap( aC, aW, vec2( 0.0, 0.0 ) - pp, dir, len2, lob, clp, f );
	etap( aC, aW, vec2( -1.0, 0.0 ) - pp, dir, len2, lob, clp, e );
	etap( aC, aW, vec2( 1.0, 1.0 ) - pp, dir, len2, lob, clp, k );
	etap( aC, aW, vec2( 2.0, 1.0 ) - pp, dir, len2, lob, clp, l );
	etap( aC, aW, vec2( 2.0, 0.0 ) - pp, dir, len2, lob, clp, h );
	etap( aC, aW, vec2( 1.0, 0.0 ) - pp, dir, len2, lob, clp, g );
	etap( aC, aW, vec2( 1.0, 2.0 ) - pp, dir, len2, lob, clp, o );
	etap( aC, aW, vec2( 0.0, 2.0 ) - pp, dir, len2, lob, clp, n );
	return usq( min( mx, max( mn, aC / aW ) ) );
}
#else
vec3 fetchScene() { return texelFetch( tSrc, ivec2( gl_FragCoord.xy ), 0 ).rgb; }
#endif
void main() {
	vec3 c = min( max( fetchScene(), vec3( 0.0 ) ), vec3( 6.0e4 ) );
	vec3 b = texture2D( tBloom, vUv ).rgb * uBloom;
	c = c + b - min( c * b, 1.0 ); // SCREEN
	c = TONE( c );
	c *= smoothstep( 0.8, uVig.x * 0.799, distance( vUv, vec2( 0.5 ) ) * ( uVig.y + uVig.x ) );
	gl_FragColor = sRGBTransferOETF( vec4( c, 1.0 ) );
}
`;

export function pipeSupported(renderer) { return renderer.capabilities.isWebGL2 && renderer.extensions.has('EXT_color_buffer_float'); }

export function createPipe({ renderer, scene, camera, level = 'high', tone = 'aces', innerScale = 1, msaa = null, edge = 0.06 }) {
  const q = PIPE_Q[level] || PIPE_Q.high;
  const gl = renderer.getContext();
  const fsScene = new THREE.Scene(); fsScene.name = 'tc-pipe'; fsScene.matrixWorldAutoUpdate = false;
  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); // לא Camera: three קורא ל-updateProjectionMatrix בעומק הפוך
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const mesh = new THREE.Mesh(tri); mesh.frustumCulled = false; mesh.userData.shadow = false; fsScene.add(mesh);
  const mat = (name, fragmentShader, uniforms, defines = {}) => new THREE.ShaderMaterial({ name, vertexShader: VERT, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false, fog: false });
  const fmt = { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, stencilBuffer: false };

  // MSAA: כמה דגימות הכרטיס באמת נותן לפורמט הזה (לא כל כרטיס — כמו MAX_SAMPLES)
  let samples = msaa == null ? q.msaa : msaa;
  if (samples) { const s = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES); samples = s && s.length ? Math.min(samples, s[0]) : 0; }
  const sceneRT = new THREE.WebGLRenderTarget(4, 4, { ...fmt, depthBuffer: true, samples });
  sceneRT.texture.name = 'tc-scene';
  // עומק הפוך — מאגר עומק צף (כמו post.js); אף מעבר לא קורא את העומק: מפענחים רק צבע
  if (renderer.capabilities.reversedDepthBuffer) { const dt = new THREE.DepthTexture(4, 4); dt.type = THREE.FloatType; dt.name = 'tc-scene-depth'; sceneRT.depthTexture = dt; }
  sceneRT.resolveDepthBuffer = false; sceneRT.resolveStencilBuffer = false;

  const downs = [], ups = [];
  for (let i = 0; i < q.levels; i++) {
    const a = new THREE.WebGLRenderTarget(1, 1, { ...fmt, depthBuffer: false }); a.texture.name = 'tc-bloom-d' + i; downs.push(a);
    if (i < q.levels - 1) { const b = new THREE.WebGLRenderTarget(1, 1, { ...fmt, depthBuffer: false }); b.texture.name = 'tc-bloom-u' + i; ups.push(b); }
  }
  const uDown = () => ({ tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThr: { value: new THREE.Vector2(0.92, 0.92 + 0.35) } });
  const mFirst = mat('tc-bloom-first', DOWN, uDown(), { FIRST: '' });
  const mDown = mat('tc-bloom-down', DOWN, uDown());
  const mUp = mat('tc-bloom-up', UPS, { tSrc: { value: null }, tBase: { value: null }, uTexel: { value: new THREE.Vector2() }, uRadius: { value: 0.72 } });
  const uFin = { tSrc: { value: sceneRT.texture }, tBloom: { value: ups[0].texture }, uSrc: { value: new THREE.Vector2(1, 1) }, uBloom: { value: 0.4 }, uVig: { value: new THREE.Vector2(0.32, 0.25) }, toneMappingExposure: { value: 1 } };
  const TONE = tone === 'agx' ? 'AgXToneMapping' : 'ACESFilmicToneMapping';
  const mCopy = mat('tc-final', FINAL, uFin, { TONE });
  const mScale = mat('tc-final-up', FINAL, uFin, { TONE, UP: '', EDGE: edge.toFixed(3) });

  let outW = 1, outH = 1, inner = innerScale;
  const v2 = new THREE.Vector2();
  function layout() {
    renderer.getDrawingBufferSize(v2);
    outW = v2.x; outH = v2.y;
    const w = Math.max(16, Math.round(outW * inner)), h = Math.max(16, Math.round(outH * inner));
    if (sceneRT.width !== w || sceneRT.height !== h) sceneRT.setSize(w, h);
    uFin.uSrc.value.set(w, h);
    let a = w, b = h;
    for (let i = 0; i < downs.length; i++) {
      a = Math.max(1, Math.round(a / 2)); b = Math.max(1, Math.round(b / 2));
      if (downs[i].width !== a || downs[i].height !== b) { downs[i].setSize(a, b); if (ups[i]) ups[i].setSize(a, b); }
    }
  }
  function pass(m, rt) { mesh.material = m; renderer.setRenderTarget(rt); renderer.render(fsScene, fsCam); }

  function render() {
    const ac = renderer.autoClear, sa = renderer.shadowMap.autoUpdate, sn = renderer.shadowMap.needsUpdate;
    renderer.autoClear = false;
    try {
    renderer.setRenderTarget(sceneRT);
    renderer.clear(true, true, false);
    renderer.render(scene, camera);
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
    let src = sceneRT;
    for (let i = 0; i < downs.length; i++) {
      const m = i ? mDown : mFirst;
      m.uniforms.tSrc.value = src.texture; m.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
      pass(m, downs[i]); src = downs[i];
    }
    for (let i = ups.length - 1; i >= 0; i--) {
      mUp.uniforms.tSrc.value = src.texture; mUp.uniforms.tBase.value = downs[i].texture; mUp.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
      pass(mUp, ups[i]); src = ups[i];
    }
    uFin.toneMappingExposure.value = renderer.toneMappingExposure;
    pass(sceneRT.width === outW && sceneRT.height === outH ? mCopy : mScale, null);
    } finally {
      renderer.shadowMap.autoUpdate = sa; renderer.shadowMap.needsUpdate = sn;
      renderer.autoClear = ac;
      renderer.setRenderTarget(null);
    }
  }

  return {
    pipe: true,
    composer: { inputBuffer: sceneRT }, // לקומפילציה מראש (precompile.js) ולמדידות — המאגר שהסצנה מצוירת אליו
    bloom: true,
    level,
    fullPasses: 1,
    bytesPerPx: 4,
    msaa: samples,
    get innerScale() { return inner; },
    size: () => [sceneRT.width, sceneRT.height],
    setInner(s) { if (s === inner) return; inner = s; layout(); },
    setSize() { layout(); },
    setBloom(v) { uFin.uBloom.value = v; },
    setSharpen() { /* ההגדלה עצמה חדה */ },
    // הקומפילציה מראש: שני המעברים האחרונים (הרזולוציה הדינמית יכולה להגיע ל-100%)
    warm() { for (const m of [mCopy, mScale]) { mesh.material = m; renderer.compile(fsScene, fsCam); } },
    render,
    dispose() {
      sceneRT.dispose(); if (sceneRT.depthTexture) sceneRT.depthTexture.dispose();
      for (const t of downs.concat(ups)) t.dispose();
      for (const m of [mFirst, mDown, mUp, mCopy, mScale]) m.dispose();
      tri.dispose();
    },
  };
}
