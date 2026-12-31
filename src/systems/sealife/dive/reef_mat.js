// הצלילה (מכונה 139) — החומר של כל מה שמתחת למים: קרקעית, אלמוגים, סלעים, האונייה והדברים שאוספים. תוכנית שיידר אחת.
// אור שנחלש עם העומק, קווי אור רועדים על הקרקעית, פנס קטן של הצולל שמחזיר את הצבעים מקרוב, ומים שמכחילים עם המרחק.
import * as THREE from 'three';

export const WATER_GLSL = /* glsl */`
uniform vec3 uWTop, uWMid, uWDeep;
vec3 waterCol( vec3 d ) { return d.y > 0.0 ? mix( uWMid, uWTop, smoothstep( 0.0, 0.85, d.y ) ) : mix( uWMid, uWDeep, smoothstep( 0.0, -0.7, d.y ) ); }
float cst( vec2 q0, float t ) { // קווי האור: מרחק מעיוות מחזורי
  vec2 p = mod( q0 * 2.0, 6.28318 ) - 250.0, i = p; float c = 1.0; for ( int n = 0; n < 3; n ++ ) { float q = t * ( 1.0 - 3.5 / float( n + 1 ) ); i = p + vec2( cos( q - i.x ) + sin( q + i.y ), sin( q - i.y ) + cos( q + i.x ) ); c += 1.0 / length( vec2( p.x / ( sin( i.x + q ) / 0.005 ), p.y / ( cos( i.y + q ) / 0.005 ) ) ); }
  c = 1.17 - pow( c / 3.0, 1.4 ); return clamp( pow( abs( c ), 8.0 ), 0.0, 1.6 );
}
`;
export const U = {
  uT: { value: 0 }, uMe: { value: new THREE.Vector3() }, uDay: { value: 1 }, uDens: { value: 0.03 }, uTorch: { value: 0.5 },
  uWTop: { value: new THREE.Color('#5fd6dc') }, uWMid: { value: new THREE.Color('#1c86a6') }, uWDeep: { value: new THREE.Color('#0a3f5e') },
};
const VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 color; attribute float aSway;
uniform float uT;
varying vec3 vC, vW, vN;
void main() {
  vec3 p = position; mat4 M = modelMatrix; vec3 c = color;
  #ifdef USE_INSTANCING
    M = modelMatrix * instanceMatrix;
  #endif
  #ifdef USE_INSTANCING_COLOR
    c = color * mix( vec3( 1.0 ), instanceColor, step( color.r + color.g + color.b, 90.0 ) );
  #endif
  vec4 w = M * vec4( p, 1.0 );
  w.x += aSway * ( sin( uT * 1.05 + w.x * 0.45 + w.z * 0.3 ) * 0.34 + sin( uT * 2.3 + w.z ) * 0.08 );
  w.z += aSway * cos( uT * 0.85 + w.z * 0.4 ) * 0.2;
  vC = c; vW = w.xyz; vN = normalize( mat3( M ) * normal );
  gl_Position = projectionMatrix * viewMatrix * w;
  #include <logdepthbuf_vertex>
}`;
const FRAG = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uT, uDay, uDens, uTorch; uniform vec3 uMe;
varying vec3 vC, vW, vN;
${WATER_GLSL}
void main() {
  #include <logdepthbuf_fragment>
  vec3 V = vW - cameraPosition; float d = length( V ); vec3 n = normalize( vN ); if ( ! gl_FrontFacing ) n = - n;
  float dp = max( 0.0, - vW.y ), up = max( n.y, 0.0 );
  vec3 L = vec3( 0.80, 1.02, 1.0 ) * ( 0.40 + 0.62 * ( 0.5 + 0.5 * n.y ) ) * exp( - dp * 0.026 ) * uDay;
  float ca = cst( vW.xz * 0.62 + vec2( 0.0, vW.y * 0.3 ), uT * 0.62 + 20.0 ) * exp( - dp * 0.05 ) * smoothstep( 34.0, 10.0, d );
  L += vec3( 0.75, 0.95, 0.85 ) * ca * up * uDay * 0.8;
  float m = distance( vW, uMe ); L += vec3( 1.0, 0.94, 0.82 ) * uTorch * exp( - m * m * 0.028 ) * ( 0.45 + 0.55 * max( dot( n, normalize( uMe - vW + vec3( 0.0, 0.6, 0.0 ) ) ), 0.0 ) );
  vec3 c = vC * L * mix( vec3( 1.0 ), vec3( 0.62, 0.92, 1.0 ), 1.0 - exp( - dp * 0.05 ) );
  float f = 1.0 - exp( - d * d * uDens * uDens );
  c = mix( c, waterCol( V / d ) * uDay, f );
  gl_FragColor = vec4( c, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
let mat = null, sky = null, surf = null, glint = null, jelly = null;
export const reefMaterial = () => mat || (mat = Object.assign(new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide }), { name: 'reef' }));
// המים מסביב (כיפה), ופני הים מלמטה: עיגול בהיר מעל הראש, ומסביבו השתקפות של הכחול
export const domeMaterial = () => sky || (sky = Object.assign(new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false,
  vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
  fragmentShader: `uniform float uDay; varying vec3 vD; ${WATER_GLSL} void main() { gl_FragColor = vec4( waterCol( normalize( vD ) ) * uDay, 1.0 );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }), { name: 'reef-dome' }));
export const seaTopMaterial = () => surf || (surf = Object.assign(new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
  vertexShader: `#include <common>\n#include <logdepthbuf_pars_vertex>\nuniform float uT; varying vec3 vW; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); w.y += 0.09 * sin( w.x * 0.7 + uT * 1.3 ) + 0.07 * sin( w.z * 0.9 - uT ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;\n#include <logdepthbuf_vertex>\n}`,
  fragmentShader: `#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform float uT, uDay, uDens; varying vec3 vW; ${WATER_GLSL} void main() {\n#include <logdepthbuf_fragment>\n vec3 V = vW - cameraPosition; float d = length( V ); V /= d; float rip = cst( vW.xz * 0.42, uT * 0.8 + 7.0 ); float win = smoothstep( 0.60, 0.80, abs( V.y ) + ( rip - 0.3 ) * 0.10 );
  vec3 c = mix( uWMid * 1.05 + uWTop * 0.22 * rip, vec3( 0.72, 1.0, 1.02 ) * ( 0.95 + 0.7 * rip ), win ) * uDay; float f = 1.0 - exp( - d * d * uDens * uDens * 0.6 ); gl_FragColor = vec4( mix( c, waterCol( V ) * uDay, f ), 1.0 );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }), { name: 'reef-surface' }));
// נצנוץ על מה שאפשר לאסוף, בועות וקרני אור — מרובעים שפונים למצלמה. instanceColor.r — הסוג (0 נצנוץ, 1 בועה, 2 קרן), g — זרע, b — עוצמה
export const glintMaterial = () => glint || (glint = Object.assign(new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: `#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 vU; varying vec3 vK; varying float vF; uniform float uDens; void main() { vU = position.xy; vK = instanceColor; vec4 c = modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ); vec2 s = vec2( length( instanceMatrix[ 0 ].xyz ), length( instanceMatrix[ 1 ].xyz ) ); vec3 R = vec3( viewMatrix[ 0 ][ 0 ], viewMatrix[ 1 ][ 0 ], viewMatrix[ 2 ][ 0 ] ), Y = vK.r > 1.5 ? normalize( vec3( 0.25, 1.0, 0.12 ) ) : vec3( viewMatrix[ 0 ][ 1 ], viewMatrix[ 1 ][ 1 ], viewMatrix[ 2 ][ 1 ] ); vec3 w = c.xyz + R * position.x * s.x + Y * position.y * s.y; float d = distance( w, cameraPosition ); vF = exp( - d * d * uDens * uDens * ( vK.r > 1.5 ? 0.4 : 1.0 ) ) * smoothstep( 0.4, vK.r > 1.5 ? 9.0 : 1.2, d ); gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 );\n#include <logdepthbuf_vertex>\n}`,
  fragmentShader: `#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform float uT, uDay; varying vec2 vU; varying vec3 vK; varying float vF; void main() {\n#include <logdepthbuf_fragment>\n float r = length( vU ) * 2.0, a; vec3 c;
  if ( vK.r < 0.5 ) { float p = 0.55 + 0.45 * sin( uT * 3.0 + vK.g * 40.0 ); vec2 q = abs( vU ) * 2.0; a = ( smoothstep( 1.0, 0.0, r ) * 0.35 + smoothstep( 0.10, 0.0, q.x * q.y ) * smoothstep( 1.0, 0.1, r ) ) * p; c = vec3( 1.0, 0.92, 0.62 ); }
  else if ( vK.r < 1.5 ) { a = smoothstep( 1.0, 0.86, r ) * ( 0.18 + 0.8 * smoothstep( 0.55, 0.95, r ) ) + 0.9 * smoothstep( 0.30, 0.0, length( vU - vec2( -0.16, 0.18 ) ) * 2.0 ); c = vec3( 0.7, 0.95, 1.0 ) * uDay; }
  else { a = pow( max( 0.0, 1.0 - abs( vU.x ) * 2.0 ), 1.6 ) * smoothstep( -0.5, 0.45, vU.y ) * ( 0.7 + 0.3 * sin( uT * 0.7 + vK.g * 30.0 ) ); c = vec3( 0.55, 0.95, 0.9 ) * uDay; }
  gl_FragColor = vec4( c, clamp( a * vF * vK.b, 0.0, 1.0 ) );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }), { name: 'reef-glint' }));
// מדוזה: פעמון שקוף שפועם וזרועות שנגררות. aSway — כמה למטה בזרוע; instanceColor — הגוון
export const jellyMaterial = () => jelly || (jelly = Object.assign(new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `#include <common>\n#include <logdepthbuf_pars_vertex>\nattribute vec3 color; attribute float aSway; uniform float uT, uDens; varying vec3 vC, vN2, vV; varying float vS, vF; void main() { float sd = instanceMatrix[ 3 ].x * 1.7 + instanceMatrix[ 3 ].z, ph = uT * 2.1 + sd, pu = sin( ph ); vec3 p = position; if ( aSway <= 0.0 ) { float k = 1.0 - 0.16 * pu * smoothstep( 0.35, -0.1, p.y ); p.xz *= k; p.y *= 1.0 + 0.1 * pu; } else { p.xz *= 1.0 - 0.14 * pu * ( 1.0 - aSway * 0.5 ); p.x += sin( uT * 1.6 + sd - aSway * 4.5 ) * 0.16 * aSway; p.z += cos( uT * 1.3 + sd - aSway * 4.0 ) * 0.14 * aSway; }
  vec4 w = modelMatrix * instanceMatrix * vec4( p, 1.0 ); vC = instanceColor * color; vS = aSway; vN2 = normalize( mat3( modelMatrix * instanceMatrix ) * normal ); vV = normalize( cameraPosition - w.xyz ); float d = distance( w.xyz, cameraPosition ); vF = exp( - d * d * uDens * uDens ); gl_Position = projectionMatrix * viewMatrix * w;\n#include <logdepthbuf_vertex>\n}`,
  fragmentShader: `#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform float uDay; varying vec3 vC, vN2, vV; varying float vS, vF; void main() {\n#include <logdepthbuf_fragment>\n float rim = 1.0 - abs( dot( normalize( vN2 ), normalize( vV ) ) ); float a = vS > 0.0 ? 0.5 * ( 1.0 - 0.6 * vS ) : 0.22 + 0.65 * rim * rim; gl_FragColor = vec4( vC * ( 0.35 + 0.75 * uDay + 0.5 * rim ), a * vF );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }), { name: 'reef-jelly' }));
// ---------- לאקווריום (city/rooms/aquarium_life.js): קירות המים, פני המים מלמטה וזכוכית המנהרה. הקורא משחרר ----------
const LOG_V = '#include <common>\n#include <logdepthbuf_pars_vertex>\n', LOG_F = '#include <common>\n#include <logdepthbuf_pars_fragment>\n', OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
export const tankWaterMaterial = () => Object.assign(new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, vertexShader: LOG_V + 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );\n#include <logdepthbuf_vertex>\n}', fragmentShader: LOG_F + 'uniform float uT; varying vec3 vD;' + WATER_GLSL + 'void main() {\n#include <logdepthbuf_fragment>\n float y = vD.y / 3.6; vec3 c = mix( uWDeep, uWMid, smoothstep( -1.1, 0.1, y ) ); c = mix( c, uWTop, smoothstep( 0.1, 1.05, y ) * 0.75 ); float s = sin( vD.x * 0.9 + vD.z * 0.6 + uT * 0.25 + y ) * 0.5 + 0.5; c += uWTop * 0.10 * s * s * smoothstep( -0.9, 0.9, y ); gl_FragColor = vec4( c, 1.0 );' + OUT }), { name: 'aqua-water' });
export const tankTopMaterial = () => Object.assign(new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: LOG_V + 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;\n#include <logdepthbuf_vertex>\n}', fragmentShader: LOG_F + 'uniform float uT; varying vec3 vW;' + WATER_GLSL + 'void main() {\n#include <logdepthbuf_fragment>\n float r = cst( vW.xz * 0.5, uT * 0.7 + 3.0 ); gl_FragColor = vec4( uWTop * 0.95 + vec3( 0.55, 0.7, 0.66 ) * r, 1.0 );' + OUT }), { name: 'aqua-top' });
export const tunnelMaterial = () => Object.assign(new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: LOG_V + 'varying vec3 vN2, vV, vP2; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vP2 = position; vN2 = normalize( mat3( modelMatrix ) * normal ); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w;\n#include <logdepthbuf_vertex>\n}', fragmentShader: LOG_F + 'varying vec3 vN2, vV, vP2; void main() {\n#include <logdepthbuf_fragment>\n float f = 1.0 - abs( dot( normalize( vN2 ), normalize( vV ) ) ); float s = smoothstep( 0.985, 1.0, sin( vP2.y * 5.0 + vP2.x * 0.12 ) ); gl_FragColor = vec4( 0.8, 0.97, 1.0, 0.035 + 0.30 * f * f * f + 0.05 * s );' + OUT }), { name: 'aqua-tunnel' });
export function disposeReefMaterials() { for (const m of [mat, sky, surf, glint, jelly]) if (m) m.dispose(); mat = sky = surf = glint = jelly = null; }
