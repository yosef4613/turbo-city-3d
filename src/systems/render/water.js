// ציור ואווירה — המים: הים, המפרץ, נמל, המרינה והנהר — רשת אחת שעוקבת אחרי המצלמה (קריאת ציור אחת).
// - איפה יש מים: מסכה שנאפית פעם אחת בקנבס מהמצולעים של src/shared/terrain.js (מקור האמת של קו החוף),
//   כולל אגמים מ-world.json אם יש. ערוצים: R מים, G נהר, B עומק משוער (טשטוש רחב של הים), A קרבה לחוף (לקצף).
// - גלים: 4 גלי Gerstner בשיידר הקודקודים (משרעת לפי העומק ומזג האוויר, דועכים במרחק), ונורמלים עדינים
//   מטקסטורה שנוצרת בקוד (סכום גלי סינוס שלמים — מתאחה בלי תפרים).
// - צבע: רדוד → אמצע → עמוק (PLAN 15.1), פרנל, השתקפות השמיים (אותו צבע אופק של הערפל), ניצוצות השמש/הירח,
//   קצף בחוף ובפסגות בסערה, טיפות גשם. הערפל של הסצנה חל גם כאן (atmo.js).
// בלי קובצי תמונה — הכול DataTexture/Canvas בזמן ריצה.
import * as THREE from 'three';
import { SEA_POLY, ISLAND_POLY, RIVER_POLY, RIVER_LINE, riverHalfWidth, RIVER_LENGTH, SEA_LEVEL, RIVER_LEVEL } from '../../shared/terrain.js';
import { atmoUniforms } from './atmo.js';

export const MASK = { x0: -300, z0: -300, size: 4600, res: 1024 };
// מעל פני הים של המחולל: מונע "הבהוב" מול משטחים שטוחים בגובה 0 (קרקע הגיבוי, הים השטוח שלה ב-0.05)
export const SEA_Y = SEA_LEVEL + 0.25;
export const RIVER_Y = RIVER_LEVEL + 0.08;

// ---------- המסכה ----------
function makeCanvas(n) {
  const c = document.createElement('canvas');
  c.width = n; c.height = n;
  return c;
}
function polyPath(g, poly, k) {
  g.moveTo((poly[0][0] - MASK.x0) * k, (poly[0][1] - MASK.z0) * k);
  for (let i = 1; i < poly.length; i++) g.lineTo((poly[i][0] - MASK.x0) * k, (poly[i][1] - MASK.z0) * k);
  g.closePath();
}

export function bakeMask(lakes) {
  const N = MASK.res, k = N / MASK.size;
  const sea = makeCanvas(N), g = sea.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, N, N);
  g.fillStyle = '#fff';
  g.beginPath(); polyPath(g, SEA_POLY, k); polyPath(g, ISLAND_POLY, k); g.fill('evenodd');
  const river = makeCanvas(N), gr = river.getContext('2d', { willReadFrequently: true });
  gr.fillStyle = '#000'; gr.fillRect(0, 0, N, N);
  gr.fillStyle = '#fff';
  gr.beginPath(); polyPath(gr, RIVER_POLY, k); gr.fill();
  // הכול ביחד (ים + נהר + אגמים)
  const all = makeCanvas(N), ga = all.getContext('2d', { willReadFrequently: true });
  ga.drawImage(sea, 0, 0);
  ga.globalCompositeOperation = 'lighter';
  ga.drawImage(river, 0, 0);
  if (Array.isArray(lakes)) {
    ga.fillStyle = '#fff';
    for (const p of lakes) if (Array.isArray(p) && p.length > 2) { ga.beginPath(); polyPath(ga, p, k); ga.fill(); }
  }
  ga.globalCompositeOperation = 'source-over';
  const blurred = (src, px) => {
    const c = makeCanvas(N), gc = c.getContext('2d', { willReadFrequently: true });
    gc.fillStyle = '#000'; gc.fillRect(0, 0, N, N);
    gc.filter = `blur(${px}px)`;
    gc.drawImage(src, 0, 0);
    gc.filter = 'none';
    return gc.getImageData(0, 0, N, N).data;
  };
  const R = ga.getImageData(0, 0, N, N).data;
  const G = gr.getImageData(0, 0, N, N).data;
  const B = blurred(sea, 26);
  const A = blurred(all, 1.2);
  const out = new Uint8Array(N * N * 4);
  for (let i = 0, j = 0; i < N * N; i++, j += 4) {
    out[j] = R[j]; out[j + 1] = G[j]; out[j + 2] = B[j]; out[j + 3] = A[j];
  }
  const tex = new THREE.DataTexture(out, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  tex.name = 'tc-water-mask';
  // כיוון הזרימה בנהר (RG = כיוון x,z ב-0..1), ברזולוציה נמוכה
  const FN = 512, fk = FN / MASK.size;
  const fl = makeCanvas(FN), gf = fl.getContext('2d', { willReadFrequently: true });
  gf.fillStyle = 'rgb(128,128,0)'; gf.fillRect(0, 0, FN, FN);
  gf.lineCap = 'round';
  let s = 0;
  for (let i = RIVER_LINE.length - 1; i > 0; i--) {
    // הקו מתחיל במזרח והנהר זורם מערבה, אל המפרץ: הזרימה = מנקודה i-1 אל i
    const a = RIVER_LINE[i - 1], b = RIVER_LINE[i];
    let dx = b[0] - a[0], dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    s += l;
    const w = riverHalfWidth(RIVER_LENGTH - s) * 2 + 30;
    gf.strokeStyle = `rgb(${Math.round((dx * 0.5 + 0.5) * 255)},${Math.round((dz * 0.5 + 0.5) * 255)},0)`;
    gf.lineWidth = w * fk;
    gf.beginPath();
    gf.moveTo((a[0] - MASK.x0) * fk, (a[1] - MASK.z0) * fk);
    gf.lineTo((b[0] - MASK.x0) * fk, (b[1] - MASK.z0) * fk);
    gf.stroke();
  }
  const F = gf.getImageData(0, 0, FN, FN).data;
  const fdata = new Uint8Array(FN * FN * 4);
  fdata.set(F);
  const flow = new THREE.DataTexture(fdata, FN, FN, THREE.RGBAFormat, THREE.UnsignedByteType);
  flow.magFilter = flow.minFilter = THREE.LinearFilter;
  flow.generateMipmaps = false;
  flow.needsUpdate = true;
  flow.name = 'tc-water-flow';
  return { mask: tex, flow };
}

// ---------- טקסטורת הנורמלים (מתאחה) ----------
export function makeNormalTexture(n = 256) {
  let seed = 9173;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const waves = [];
  for (let i = 0; i < 48; i++) {
    const f = 2 + Math.floor(rnd() * (i < 16 ? 6 : i < 32 ? 14 : 30));
    const ang = rnd() * Math.PI * 2;
    const kx = Math.round(Math.cos(ang) * f), ky = Math.round(Math.sin(ang) * f);
    if (!kx && !ky) continue;
    waves.push({ kx, ky, a: 1 / Math.pow(Math.hypot(kx, ky), 1.15), ph: rnd() * Math.PI * 2 });
  }
  const data = new Uint8Array(n * n * 4);
  const TAU = Math.PI * 2;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let dx = 0, dy = 0, h = 0;
    const u = x / n, v = y / n;
    for (const w of waves) {
      const ph = TAU * (w.kx * u + w.ky * v) + w.ph;
      const c = Math.cos(ph) * w.a;
      dx += c * w.kx; dy += c * w.ky; h += Math.sin(ph) * w.a;
    }
    const s = 0.045;
    let nx = -dx * s, ny = -dy * s, nz = 1;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const j = (y * n + x) * 4;
    data[j] = Math.round((nx * 0.5 + 0.5) * 255);
    data[j + 1] = Math.round((ny * 0.5 + 0.5) * 255);
    data[j + 2] = Math.round((nz * 0.5 + 0.5) * 255);
    data[j + 3] = Math.round(Math.min(1, Math.max(0, h * 0.18 + 0.5)) * 255); // גובה — לקצף ולשבירה
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  t.name = 'tc-water-normal';
  return t;
}

// ---------- הרשת: צפופה ליד המצלמה, דלילה עד האופק ----------
export function makeGrid(n, inner = 360, outer = 14000) {
  const idx = (u) => Math.sign(u) * (inner * Math.abs(u) + outer * Math.pow(Math.abs(u), 7));
  const pos = new Float32Array((n + 1) * (n + 1) * 3);
  for (let j = 0, p = 0; j <= n; j++) {
    const z = idx((j / n) * 2 - 1);
    for (let i = 0; i <= n; i++, p += 3) { pos[p] = idx((i / n) * 2 - 1); pos[p + 1] = 0; pos[p + 2] = z; }
  }
  const index = new Uint32Array(n * n * 6);
  for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
    index[q++] = a; index[q++] = c; index[q++] = b;
    index[q++] = b; index[q++] = c; index[q++] = d;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), outer * 1.5);
  return { geometry: g, spacing: inner * (2 / n) };
}

const VERT = /* glsl */`
uniform sampler2D uMask;
uniform vec4 uBounds;
uniform vec4 uWaves[4];
uniform float uTime;
uniform float uWaveGain;
uniform float uSeaY;
uniform float uRiverY;
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vCrest;
varying vec4 vMask;
#include <fog_pars_vertex>
#include <common>
#include <logdepthbuf_pars_vertex>

vec4 tcMask( vec2 xz ) {
	vec2 uv = ( xz - uBounds.xy ) * uBounds.z;
	if ( uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0 ) return vec4( xz.x < 60.0 ? 1.0 : 0.0, 0.0, 1.0, 1.0 );
	return textureLod( uMask, uv, 0.0 );
}

void main() {
	vec4 wp = modelMatrix * vec4( position, 1.0 );
	vec4 m = tcMask( wp.xz );
	vMask = m;
	float river = m.g;
	float depthN = clamp( ( m.b - 0.5 ) * 2.0, 0.0, 1.0 );
	float level = mix( uSeaY, uRiverY, step( 0.5, river ) );
	float dist = length( wp.xz - cameraPosition.xz );
	float amp = uWaveGain * mix( 0.35, 1.0, depthN ) * ( 1.0 - 0.92 * river ) * ( 1.0 - smoothstep( 140.0, 420.0, dist ) ) * smoothstep( 0.2, 0.8, m.r );
	vec3 disp = vec3( 0.0 );
	vec3 nrm = vec3( 0.0, 1.0, 0.0 );
	float crest = 0.0;
	for ( int i = 0; i < 4; i ++ ) {
		vec4 w = uWaves[ i ];
		vec2 d = normalize( w.xy );
		float k = 6.28318 / w.w;
		float c = sqrt( 9.81 / k );
		float A = w.z * amp;
		float Q = A > 1e-4 ? clamp( 0.16 / ( k * A ), 0.0, 1.0 ) : 0.0;
		float f = k * ( dot( d, wp.xz ) - c * uTime );
		float cf = cos( f ), sf = sin( f );
		disp.x += Q * A * d.x * cf;
		disp.z += Q * A * d.y * cf;
		disp.y += A * sf;
		nrm.x -= d.x * k * A * cf;
		nrm.z -= d.y * k * A * cf;
		nrm.y -= Q * k * A * sf;
		crest += Q * k * A * sf;
	}
	wp.xyz += disp;
	wp.y += level;
	vWorld = wp.xyz;
	vNormalW = normalize( nrm );
	vCrest = crest;
	vec4 mvPosition = viewMatrix * wp;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <fog_vertex>
}
`;

const FRAG = /* glsl */`
uniform sampler2D uMask;
uniform sampler2D uFlow;
uniform sampler2D uNormal;
uniform vec4 uBounds;
uniform float uTime;
uniform float uWaveGain;
uniform float uRain;
uniform float uFoamGain;
uniform vec3 uLightDir;
uniform vec3 uLightCol;
uniform vec3 uAmbient;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uShallow;
uniform vec3 uMid;
uniform vec3 uDeep;
uniform vec3 uRiver;
uniform vec3 uFoam;
uniform vec2 uWind;
uniform float uSpecPow;
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vCrest;
varying vec4 vMask;
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#ifndef USE_FOG
uniform vec3 atmoSunDir;
uniform vec3 atmoSunColor;
uniform vec4 atmoParams;
#endif

vec3 tcSkyRefl( vec3 r ) {
	float up = clamp( r.y, 0.0, 1.0 );
	float s = pow( max( dot( r, atmoSunDir ), 0.0 ), atmoParams.z );
	vec3 hor = mix( uSkyHorizon, atmoSunColor, clamp( s * atmoParams.w * 1.2, 0.0, 1.0 ) );
	return mix( hor, uSkyZenith, pow( up, 0.55 ) );
}

void main() {
	#include <logdepthbuf_fragment>
	vec2 uv = ( vWorld.xz - uBounds.xy ) * uBounds.z;
	bool inside = uv.x >= 0.0 && uv.y >= 0.0 && uv.x <= 1.0 && uv.y <= 1.0;
	vec4 m = inside ? texture2D( uMask, uv ) : vec4( vWorld.x < 60.0 ? 1.0 : 0.0, 0.0, 1.0, 1.0 );
	// השפה מעט מחוץ למצולע (חצי פיקסל של המסכה) — מכסה את קו המגע עם הקרקע
	float alpha = smoothstep( 0.02, 0.3, m.r );
	if ( alpha < 0.5 ) discard;
	float river = smoothstep( 0.3, 0.7, m.g );
	float depthN = clamp( ( m.b - 0.5 ) * 2.0, 0.0, 1.0 );
	float shore = 1.0 - smoothstep( 0.3, 0.75, m.a );

	vec3 toCam = cameraPosition - vWorld;
	float dist = length( toCam );
	vec3 V = toCam / max( dist, 1e-3 );

	// נורמלים עדינים: שתי שכבות שזזות ברוח (בנהר — עם הזרימה), ושכבה רחבה לרחוק
	vec2 flow = inside ? texture2D( uFlow, uv * 1.0 ).xy * 2.0 - 1.0 : vec2( 0.0 );
	vec2 drift = mix( uWind, flow * 1.6, river );
	vec2 p = vWorld.xz;
	vec3 n1 = texture2D( uNormal, p / 31.0 + drift * uTime * 0.018 ).xyz * 2.0 - 1.0;
	vec3 n2 = texture2D( uNormal, p / 11.3 + vec2( -drift.y, drift.x ) * uTime * 0.026 + drift * uTime * 0.02 ).xyz * 2.0 - 1.0;
	vec3 n3 = texture2D( uNormal, p / 170.0 + drift * uTime * 0.004 ).xyz * 2.0 - 1.0;
	vec3 n4 = texture2D( uNormal, p / 3.7 + vec2( uTime * 0.31, -uTime * 0.27 ) ).xyz * 2.0 - 1.0;
	float near = 1.0 - smoothstep( 40.0, 900.0, dist );
	vec2 det = n1.xy * 0.55 + n2.xy * 0.35 * mix( 0.3, 1.0, near ) + n3.xy * 0.5;
	det += n4.xy * uRain * 0.9 * near;
	float detAmp = mix( 0.55, 0.9, clamp( uWaveGain - 0.6, 0.0, 1.0 ) ) * mix( 1.0, 0.55, river );
	vec3 N = normalize( vNormalW + vec3( det.x, 0.0, det.y ) * detAmp );

	float NdV = max( dot( N, V ), 0.0 );
	float fres = 0.02 + 0.98 * pow( 1.0 - NdV, 5.0 );
	fres = clamp( fres, 0.0, 0.92 );
	vec3 R = reflect( -V, N );
	R.y = abs( R.y );
	vec3 refl = tcSkyRefl( R );

	// גוף המים: לפי העומק; מואר באור הסביבה ובשמש
	vec3 body = mix( uShallow, uMid, smoothstep( 0.0, 0.45, depthN ) );
	body = mix( body, uDeep, smoothstep( 0.45, 1.0, depthN ) );
	body = mix( body, uRiver, river );
	float sunUp = clamp( uLightDir.y, 0.0, 1.0 );
	vec3 lit = uAmbient + uLightCol * ( 0.25 + 0.75 * sunUp ) * 0.35;
	vec3 col = body * lit;
	// פיזור בתוך הגל (טורקיז בפסגות מול השמש)
	float sss = pow( max( dot( V, -normalize( vec3( uLightDir.x, 0.0, uLightDir.z ) + 1e-4 ) ), 0.0 ), 3.0 ) * clamp( vCrest * 2.0 + 0.3, 0.0, 1.0 );
	col += uShallow * uLightCol * sss * 0.12 * ( 1.0 - river );

	col = mix( col, refl, fres );

	// השמש / הירח: הבזק חד + ניצוצות רחבים
	vec3 H = normalize( uLightDir + V );
	float NdH = max( dot( N, H ), 0.0 );
	float spec = pow( NdH, uSpecPow ) * 6.0 + pow( NdH, uSpecPow * 0.12 ) * 0.10;
	col += uLightCol * spec * smoothstep( -0.02, 0.06, uLightDir.y );

	// קצף: בחוף (גלים שמתנפצים, פועמים) ובפסגות בסערה
	float nz = texture2D( uNormal, p / 7.0 + vec2( uTime * 0.02 ) ).a;
	float nz2 = texture2D( uNormal, p / 23.0 - vec2( uTime * 0.013 ) ).a;
	float lap = 0.5 + 0.5 * sin( uTime * 1.3 - shore * 9.0 + nz2 * 6.0 );
	float foam = smoothstep( 0.62, 1.0, shore * ( 0.7 + 0.45 * lap ) + ( nz - 0.5 ) * 0.9 ) * ( 1.0 - river * 0.8 );
	foam += smoothstep( 0.55, 1.0, vCrest * 2.2 + ( nz - 0.5 ) * 0.8 ) * clamp( uWaveGain - 1.2, 0.0, 1.0 );
	foam = clamp( foam * uFoamGain, 0.0, 1.0 ) * ( 1.0 - smoothstep( 600.0, 1600.0, dist ) );
	vec3 foamCol = uFoam * ( uAmbient * 0.75 + uLightCol * ( 0.2 + 0.8 * sunUp ) * 0.45 );
	col = mix( col, foamCol, foam * 0.85 );

	gl_FragColor = vec4( min( max( col, vec3( 0.0 ) ), vec3( 6.0e4 ) ), alpha ); // בלי NaN/Inf (סבב 3)
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}
`;

// הגלים: [כיוון x, כיוון z, משרעת (מ'), אורך גל (מ')] — רגוע; uWaveGain מגדיל במזג אוויר סוער
const WAVES = [
  [0.85, 0.53, 0.16, 38], [0.62, -0.3, 0.09, 21], [0.95, 0.12, 0.05, 11.5], [0.35, 0.9, 0.035, 7.3],
];

export function createWater({ quality = 'high', lakes = null } = {}) {
  const baked = bakeMask(lakes);
  const normal = makeNormalTexture(256);
  const col = (h) => ({ value: new THREE.Color(h) });
  const uniforms = {
    uMask: { value: baked.mask },
    uFlow: { value: baked.flow },
    uNormal: { value: normal },
    uBounds: { value: new THREE.Vector4(MASK.x0, MASK.z0, 1 / MASK.size, 0) },
    uWaves: { value: WAVES.map((w) => new THREE.Vector4(w[0], w[1], w[2], w[3])) },
    uTime: { value: 0 },
    uWaveGain: { value: 1 },
    uRain: { value: 0 },
    uFoamGain: { value: 1 },
    uSeaY: { value: SEA_Y },
    uRiverY: { value: RIVER_Y },
    uLightDir: { value: new THREE.Vector3(0, 1, 0) },
    uLightCol: { value: new THREE.Color(1, 1, 1) },
    uAmbient: { value: new THREE.Color(0.3, 0.35, 0.4) },
    uSkyZenith: { value: new THREE.Color(0x4a90d9) },
    uSkyHorizon: { value: new THREE.Color(0xbfe3f5) },
    uShallow: col(0x3fc1c9),
    uMid: col(0x1e8fa6),
    uDeep: col(0x0e5470),
    uRiver: col(0x2b7f8f),
    uFoam: col(0xf2fbfa),
    uWind: { value: new THREE.Vector2(0.8, 0.35) },
    uSpecPow: { value: 900 },
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    ...atmoUniforms(),
  };
  const material = new THREE.ShaderMaterial({
    name: 'TcWater',
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    fog: true,
    lights: false,
  });
  material.alphaToCoverage = true;
  const sizes = { high: 300, medium: 200, low: 128 };
  let grid = makeGrid(sizes[quality] || 200);
  const mesh = new THREE.Mesh(grid.geometry, material);
  // השם הזה — world מסתיר את המים הבסיסיים שלו כשהוא קיים בסצנה
  mesh.name = 'render:water';
  mesh.frustumCulled = false;
  mesh.userData.shadow = false;
  mesh.renderOrder = -10;

  return {
    mesh,
    uniforms,
    setQuality(q) {
      const n = sizes[q] || 200;
      grid.geometry.dispose();
      grid = makeGrid(n);
      mesh.geometry = grid.geometry;
    },
    // הרשת זזה עם המצלמה בקפיצות של צעד הרשת (בלי "שחייה" של הגלים)
    follow(cam) {
      const s = grid.spacing;
      mesh.position.set(Math.round(cam.position.x / s) * s, 0, Math.round(cam.position.z / s) * s);
    },
    refreshTextures() { baked.mask.needsUpdate = true; baked.flow.needsUpdate = true; normal.needsUpdate = true; },
    dispose() {
      grid.geometry.dispose();
      material.dispose();
      baked.mask.dispose(); baked.flow.dispose(); normal.dispose();
    },
  };
}
