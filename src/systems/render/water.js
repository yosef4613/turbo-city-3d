// ציור ואווירה — המים: הים, המפרץ, נמל, המרינה והנהר — רשת אחת שעוקבת אחרי המצלמה (קריאת ציור אחת).
// - איפה יש מים: מסכה שנאפית פעם אחת בקנבס מהמצולעים של src/shared/terrain.js (מקור האמת של קו החוף),
//   כולל אגמים מ-world.json אם יש. ערוצים: R מים, G נהר, B עומק משוער (טשטוש רחב של הים), A קרבה לחוף (לקצף).
// - גלים: 4 גלי Gerstner בשיידר הקודקודים (משרעת לפי העומק ומזג האוויר, דועכים במרחק), ונורמלים עדינים
//   מטקסטורה שנוצרת בקוד (סכום גלי סינוס שלמים — מתאחה בלי תפרים).
// - צבע: רדוד → אמצע → עמוק (PLAN 15.1), פרנל, השתקפות השמיים (אותו צבע אופק של הערפל), ניצוצות השמש/הירח,
//   קצף בחוף ובפסגות בסערה, טיפות גשם. הערפל של הסצנה חל גם כאן (atmo.js).
// - השתקפות (סבב 4): ב-medium/high — מישורית, מצוירת לפני הציור הראשי (scene.onBeforeRender; בלי צלליות, בלי מעבר post נוסף;
//   עיוות לפי הנורמלים → "פסי אור" ארוכים בלילה). רק כשיש מים קרובים בכיוון המבט, ורק מה שיכול להשתקף במים
//   שבתמונה (פירוט ב-createWater): high — כמעט הכול, חצי רזולוציה, כל פריים; medium ו-GPU משולב (HD 620) — זולה:
//   שמיים, בניינים וציוני דרך גדולים, שליש/רבע רזולוציה, כל פריים שני/שלישי.
//   ב-low (ובלי מים קרובים) — בלי מעבר ציור: קו רקיע משוער לכיוון היבשה (דגימה של המסכה בכיוון ההשתקפות) עם חלונות
//   דולקים ופסי פנסים בלילה.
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

// lakes === 'later' — המים נבנים לפני שהעולם נטען (render.init) ומוחלפים ב-world:loaded: טקסטורות של פיקסל אחד, בלי האפייה
function bareMask() {
  const px = (r, g, b, a) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType); t.needsUpdate = true; return t; };
  const n = WGRID.n * WGRID.n;
  return { mask: px(0, 0, 0, 0), flow: px(128, 128, 0, 255), grid: new Uint8Array(n), wdist: new Float32Array(n).fill(1e9) };
}
export function bakeMask(lakes) {
  if (lakes === 'later') return bareMask();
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
  // רשת גסה למעבד (סבב 4, ההשתקפות): תא = 1 אם יש בו מים כלשהם (ים, נהר, אגם) — "האם יש מים בכיוון הזה"
  const GN = WGRID.n, per = N / GN, grid = new Uint8Array(GN * GN);
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    let any = 0;
    for (let y = j * per; y < (j + 1) * per && !any; y++) for (let x = i * per; x < (i + 1) * per; x++) if (R[(y * N + x) * 4] > 127) { any = 1; break; }
    grid[j * GN + i] = any;
  }
  // המרחק (בתאים) מכל תא לתא המים הקרוב (chamfer בשני מעברים) — השער של ההשתקפות פוסל מיד כשאין מים בטווח
  const wd = new Float32Array(GN * GN), S2 = Math.SQRT2;
  for (let k = 0; k < GN * GN; k++) wd[k] = grid[k] ? 0 : 1e9;
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const k = j * GN + i;
    let v = wd[k];
    if (i > 0) v = Math.min(v, wd[k - 1] + 1);
    if (j > 0) { v = Math.min(v, wd[k - GN] + 1); if (i > 0) v = Math.min(v, wd[k - GN - 1] + S2); if (i < GN - 1) v = Math.min(v, wd[k - GN + 1] + S2); }
    wd[k] = v;
  }
  for (let j = GN - 1; j >= 0; j--) for (let i = GN - 1; i >= 0; i--) {
    const k = j * GN + i;
    let v = wd[k];
    if (i < GN - 1) v = Math.min(v, wd[k + 1] + 1);
    if (j < GN - 1) { v = Math.min(v, wd[k + GN] + 1); if (i < GN - 1) v = Math.min(v, wd[k + GN + 1] + S2); if (i > 0) v = Math.min(v, wd[k + GN - 1] + S2); }
    wd[k] = v;
  }
  return { mask: tex, flow, grid, wdist: wd };
}

// הרשת הגסה: 128² תאים של ~36 מ' על המסכה. מחוץ למסכה — כמו בשיידר: ים ממערב ל-x=60
export const WGRID = { n: 128, cell: MASK.size / 128 };
export function waterAt(grid, x, z) {
  const i = Math.floor((x - MASK.x0) / WGRID.cell), j = Math.floor((z - MASK.z0) / WGRID.cell);
  if (i < 0 || j < 0 || i >= WGRID.n || j >= WGRID.n) return x < 60;
  return grid[j * WGRID.n + i] === 1;
}
// המרחק המשוער (מטרים, בהערכת חסר של תא וחצי) למים הקרובים; מחוץ למסכה — 0 (לא יודעים)
export function waterDist(wdist, x, z) {
  const i = Math.floor((x - MASK.x0) / WGRID.cell), j = Math.floor((z - MASK.z0) / WGRID.cell);
  if (i < 0 || j < 0 || i >= WGRID.n || j >= WGRID.n) return 0;
  return Math.max(0, (wdist[j * WGRID.n + i] - 1.5) * WGRID.cell);
}

// ---------- טקסטורת הנורמלים (מתאחה) ----------
// (מכונה 46) כל גל תלוי רק במספר השלם m = kx·x + ky·y (n חזקה של 2 ← החילוק מדויק): טבלת סינוס/קוסינוס לכל גל במקום
// 2 פונקציות טריגונומטריות לכל פיקסל×גל. אותם ערכים בדיוק (ביט־לביט). הנתונים נשמרים — המים נבנים פעמיים בעלייה.
let normalData = null;
function normalPixels(n) {
  if (normalData && normalData.length === n * n * 4) return normalData;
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
  const TAU = Math.PI * 2, N1 = n - 1;
  const DX = new Float64Array(n * n), DY = new Float64Array(n * n), HH = new Float64Array(n * n);
  for (const w of waves) {
    const { kx, ky, a } = w, lo = Math.min(0, kx) * N1 + Math.min(0, ky) * N1, cnt = Math.max(0, kx) * N1 + Math.max(0, ky) * N1 - lo + 1;
    const cx = new Float64Array(cnt), cy = new Float64Array(cnt), sh = new Float64Array(cnt);
    for (let i = 0; i < cnt; i++) { const ph = TAU * ((i + lo) / n) + w.ph, c = Math.cos(ph) * a; cx[i] = c * kx; cy[i] = c * ky; sh[i] = Math.sin(ph) * a; }
    for (let y = 0, j = 0; y < n; y++) for (let x = 0, m = ky * y - lo; x < n; x++, m += kx, j++) { DX[j] += cx[m]; DY[j] += cy[m]; HH[j] += sh[m]; }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = DX[y * n + x], dy = DY[y * n + x], h = HH[y * n + x];
    const s = 0.045;
    let nx = -dx * s, ny = -dy * s, nz = 1;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const j = (y * n + x) * 4;
    data[j] = Math.round((nx * 0.5 + 0.5) * 255);
    data[j + 1] = Math.round((ny * 0.5 + 0.5) * 255);
    data[j + 2] = Math.round((nz * 0.5 + 0.5) * 255);
    data[j + 3] = Math.round(Math.min(1, Math.max(0, h * 0.18 + 0.5)) * 255); // גובה — לקצף ולשבירה
  }
  normalData = data;
  return data;
}
export function makeNormalTexture(n = 256) {
  const t = new THREE.DataTexture(normalPixels(n), n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 2; // r4-fast2x: היה 8 — עד 8 קריאות לכל אחת מ-7 הדגימות בפיקסל; גלים רחוקים ממילא ממוצעים
  t.needsUpdate = true;
  t.name = 'tc-water-normal';
  return t;
}

// ---------- הרשת: צפופה ליד המצלמה, דלילה עד האופק ----------
// r4-fast2x: ‏high ‏170×170 (היה 300×300): אותה צפיפות ליד המצלמה (2.4 מ'), ומשם מתרווח לפי דעיכת הגלים (נעלמים ב-140–420 מ').
// במשולשים של פיקסל־שניים ליד האופק ה-MSAA מצליל כל פיקסל כמה פעמים — השיידר של המים היה עולה כמעט כפול.
export function makeGrid(n, inner = n * 1.2, outer = 12500) {
  const idx = (u) => { const a = Math.abs(u); return Math.sign(u) * (inner * a + 900 * a * a * a + outer * Math.pow(a, 9)); };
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
uniform sampler2D uRefl;
uniform mat4 uReflMat;
uniform float uReflOn;
uniform float uSeaY;
uniform vec3 uCityLight;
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

uniform float uNight;
float tcNight() { return uNight; }
float tcHash( float n ) { return fract( sin( n * 127.1 ) * 43758.5453 ); }

// low: קו רקיע משוער — אם בכיוון ההשתקפות (אופקית) יש יבשה במסכה, "בניינים" עד זווית שתלויה בגובה אקראי לכל עמודה.
// בלילה: חלונות דולקים בבניינים ושורת פנסים בקו המים; העמודות נמתחות אנכית בגלים (פסי אור).
vec3 tcLowRefl( vec3 R, vec3 sky, vec2 xz, vec2 wob ) {
	vec2 d = normalize( R.xz + 1e-4 );
	vec2 uvA = ( xz + d * 220.0 - uBounds.xy ) * uBounds.z;
	float landA = 1.0 - texture2D( uMask, clamp( uvA, 0.0, 1.0 ) ).r;
	float land = landA;
	float az = atan( d.y, d.x ) * 57.2958;
	float col = floor( az * 1.6 );
	float hgt = mix( 0.03, 0.36, pow( tcHash( col ), 1.7 ) ) * mix( 0.35, 1.0, landA );
	float y = R.y + wob.y * 0.03;
	float bld = land * ( 1.0 - smoothstep( hgt - 0.006, hgt + 0.004, y ) );
	vec3 c = mix( sky, sky * 0.28 + uAmbient * 0.12, bld * mix( 0.75, 0.9, tcNight() ) );
	// חלונות דולקים (רק בלילה): פסים אנכיים רכים — בהירות אחת לכל עמודה (~0.6°), שמתנדנדת קצת עם הגלים.
	// (היה: רשת קומות×עמודות עם סף חד לפי y המעוות בגל — כל פיקסל קיבל תא אחר, והמפרץ כולו נצנץ בנקודות; דוח GPU s5)
	float cw = ( az + wob.x * 0.25 ) * 1.6;
	float on = smoothstep( 0.5, 0.95, tcHash( floor( cw ) * 17.3 + 3.0 ) );
	on *= smoothstep( 0.0, 0.25, fract( cw ) ) * smoothstep( 1.0, 0.75, fract( cw ) );
	c += uCityLight * on * bld * tcNight() * 1.1;
	// פנסים בקו המים: פס דק מעל האופק, נקודות במרווחים, נמתחות לפי הגלים
	float lamp = step( 0.55, tcHash( floor( ( az + wob.x * 1.0 ) * 3.0 ) + 7.0 ) ) * land;
	float band = 1.0 - smoothstep( 0.0, 0.012 + abs( wob.y ) * 0.06, abs( y - 0.004 ) );
	c += uCityLight * vec3( 1.25, 0.95, 0.6 ) * lamp * band * tcNight() * 2.2;
	return c;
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
	float shore = 1.0 - smoothstep( 0.25, 0.8, m.a );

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
	vec4 n4t = texture2D( uNormal, p / 3.7 + vec2( uTime * 0.31, -uTime * 0.27 ) * ( 0.3 + 0.7 * uRain ) );
	vec3 n4 = n4t.xyz * 2.0 - 1.0;
	float near = 1.0 - smoothstep( 40.0, 900.0, dist );
	vec2 det = n1.xy * 0.55 + n2.xy * 0.35 * mix( 0.3, 1.0, near ) + n3.xy * 0.5;
	det += n4.xy * uRain * 0.9 * near;
	float detAmp = mix( 0.55, 0.9, clamp( uWaveGain - 0.6, 0.0, 1.0 ) ) * mix( 1.0, 0.55, river );
	vec3 N = normalize( vNormalW + vec3( det.x, 0.0, det.y ) * detAmp );

	float NdV = max( dot( N, V ), 0.0 );
	float fres = 0.02 + 0.98 * pow( 1.0 - NdV, 5.0 );
	fres = clamp( fres, 0.0, 0.88 );
	vec3 R = reflect( -V, N );
	R.y = abs( R.y );
	vec3 refl = tcSkyRefl( R );
	vec2 wob = det * detAmp;
	// uReflOn: 0 — משוער (low, או בלי מים קרובים בתמונה), 1 — מישורית; ביניהם — מעבר רך (סבב 4)
	vec3 pl = refl;
	if ( uReflOn > 0.001 ) {
		// מישורית: הנקודה על מישור המים, מוזזת לפי הנורמלים — יותר באנכי (פסי אור מתארכים), פחות למרחוק
		vec4 rc = uReflMat * vec4( vWorld.x, uSeaY, vWorld.z, 1.0 );
		vec2 ruv = rc.xy / max( rc.w, 1e-4 );
		float k = 0.06 / ( 1.0 + dist * 0.006 );
		ruv += vec2( wob.x * 0.35, wob.y * 1.0 + abs( wob.x ) * 0.4 ) * k;
		pl = texture2D( uRefl, clamp( ruv, 0.001, 0.999 ) ).rgb;
	}
	if ( uReflOn < 0.999 ) {
		// נורמל רגוע יותר לקו הרקיע (פחות "רעש"), והגלים מותחים את האורות לאורך — פסים ולא נקודות
		vec3 Rs = reflect( -V, normalize( vNormalW + vec3( det.x, 0.0, det.y ) * detAmp * 0.18 ) );
		Rs.y = abs( Rs.y );
		refl = tcLowRefl( Rs, refl, vWorld.xz, wob );
	}
	refl = mix( refl, pl, uReflOn );

	// גוף המים: לפי העומק; מואר באור הסביבה ובשמש
	vec3 body = mix( uShallow, uMid, smoothstep( 0.0, 0.45, depthN ) );
	body = mix( body, uDeep, smoothstep( 0.45, 1.0, depthN ) );
	body = mix( body, uRiver, river );
	float sunUp = clamp( uLightDir.y, 0.0, 1.0 );
	vec3 lit = uAmbient + uLightCol * ( 0.25 + 0.75 * sunUp ) * 0.35;
	// r3-buildings-gfx: ביום גוף המים בהיר יותר — טורקיז ברדוד (התכנון, סעיף 6: "ים טורקיז"), לא אפור־ירקרק
	vec3 col = body * lit * ( 1.0 + 0.55 * sunUp * ( 1.0 - depthN * 0.6 ) * ( 1.0 - river ) );
	// פיזור בתוך הגל (טורקיז בפסגות מול השמש)
	float sss = pow( max( dot( V, -normalize( vec3( uLightDir.x, 0.0, uLightDir.z ) + 1e-4 ) ), 0.0 ), 3.0 ) * clamp( vCrest * 2.0 + 0.3, 0.0, 1.0 );
	col += uShallow * uLightCol * sss * 0.12 * ( 1.0 - river );

	col = mix( col, refl, fres );

	// השמש / הירח: הבזק חד + ניצוצות רחבים
	vec3 H = normalize( uLightDir + V );
	float NdH = max( dot( N, H ), 0.0 );
	float spec = pow( NdH, uSpecPow ) * 6.0 + pow( NdH, uSpecPow * 0.12 ) * 0.10;
	// ניצוצות: נקודות קטנות שמהבהבות על הגלים בכיוון השמש (נורמל עדין נוסף, סף חד)
	vec3 gN = normalize( N + vec3( n4.x, 0.0, n4.y ) * 0.35 * near );
	float glint = pow( max( dot( gN, H ), 0.0 ), uSpecPow * 0.35 );
	// שמש נמוכה (זריחה/שקיעה): שביל אור מנצנץ על המים לכיוון השמש — אונה רחבה שהגלים מפרקים לפסים, ויותר ניצוצות
	float lowSun = smoothstep( 0.42, 0.06, uLightDir.y ) * smoothstep( -0.02, 0.05, uLightDir.y );
	glint *= step( 0.78 - 0.16 * lowSun, n4t.a + n2.x * 0.3 );
	spec += glint * 9.0 * near;
	spec += lowSun * ( pow( NdH, 90.0 ) * 2.2 + pow( NdH, 900.0 ) * 6.0 ) * ( 0.55 + 0.45 * step( 0.5, n2.y + n1.x * 0.5 + 0.5 ) );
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

// weak — כרטיס מסך משולב חלש (השתקפות זולה בכל רמה) · refl — כפייה לבדיקות/השוואה: 'all' | 'full' | 'cheap' | 'off'
export function createWater({ quality = 'high', lakes = null, weak = false, refl = null } = {}) {
  const force = ['all', 'full', 'cheap', 'off'].includes(refl) ? refl : null;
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
    uShallow: col(0x36c6c4),
    uMid: col(0x138c9c),
    uDeep: col(0x0a5a70),
    uRiver: col(0x2b7f8f),
    uFoam: col(0xf2fbfa),
    uWind: { value: new THREE.Vector2(0.8, 0.35) },
    uSpecPow: { value: 900 },
    uRefl: { value: null },
    uReflMat: { value: new THREE.Matrix4() },
    uReflOn: { value: 0 },
    uCityLight: col(0xffb866),
    uNight: { value: 0 }, // לפי בהירות השמיים בזנית (renderReflection) — אורות העיר נראים כשהשמיים כהים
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
  const sizes = { high: 170, medium: 130, low: 100 };
  let grid = makeGrid(sizes[quality] || 200), coarse = null;
  const mesh = new THREE.Mesh(grid.geometry, material);
  // השם הזה — world מסתיר את המים הבסיסיים שלו כשהוא קיים בסצנה
  mesh.name = 'render:water';
  mesh.frustumCulled = false;
  mesh.userData.shadow = false;
  mesh.renderOrder = -10;

  // ---------- השתקפות מישורית (medium/high בלבד; ב-low — בלי מעבר ציור) ----------
  // סבב 4 (מהירות, HD 620): המעבר צייר את כל הסצנה פעם נוספת — כל הקריאות כפול 2, גם במרכז העסקים בלי מים בתמונה.
  //  · שער: מעבר רק כשיש מים עד cfg.dist מ' בכיוון המבט (הרשת הגסה, בלי חסימה); אחרת — ההשתקפות המשוערת של low,
  //    במעבר רך (uReflOn 0..1; בקפיצת מצלמה — מיד).
  //  · מה נכנס — לפי שמות הקבוצות בסצנה (בלי לגעת במערכות האחרות): מה שלא נכנס מוסתר רק לזמן המעבר ומוחזר בדיוק.
  //    תמיד בחוץ: המשטחים השטוחים (city-ground/marks/base — הפנים למעלה; מתחת למים רואים רק את הגב, כלומר רק קריאות
  //    ריקות) והגשם. אריחי הבניינים (גם הגשרים), הפרטים, השטח וציוני הדרך — רק אם יש מים בין המצלמה לבינם, בקטע שבו
  //    ההשתקפות שלהם נופלת (מ-d·h/(h+H) עד d; h — גובה המצלמה, H — הגובה העליון שלהם).
  //    'full' (high): כל השאר כמו קודם. 'cheap' (medium, וכל רמה בכרטיס משולב): רק שמיים, בניינים שגבוהים מספיק
  //    לזווית (minAng), ציוני דרך גדולים והרציפים — בלי רכבים, צמחייה, תפאורה, שטח, שלטים. האורות נשארים תמיד
  //    (אותו מצב תאורה → אותן תוכניות שיידר, בלי קומפילציה באמצע).
  //  · רזולוציה וקצב: high — חצי, כל פריים; medium — שליש, פריים כן פריים לא; משולב — רבע, כל פריים שלישי. בין
  //    העדכונים התמונה הקודמת נדגמת עם המטריצה שלה (עקבי); קפיצת מצלמה — עדכון מיד; שדה ראייה רחב ב-8% (שוליים לסיבוב).
  //  · ?wrefl=all|full|cheap|off — להשוואה ולבדיקות (all — ההתנהגות הקודמת: הכול, בלי שער).
  const REFL = {
    all: { high: { scale: 0.5, every: 1 }, medium: { scale: 0.36, every: 2 } },
    // dist — השער: מים עד כמה מטרים בכיוון המבט (+3 מ' לכל מטר גובה מעל 10, עד פי 2); minAng — גובה זוויתי מזערי
    // (רדיאנים) של אריח / ציון דרך; max — הכי הרבה אובייקטים מסוננים (הגדולים בזווית קודם)
    // r3-perf-gpu (high): כל פריים שני (כמו medium — התמונה הקודמת נדגמת עם המטריצה שלה, שוליים של 8% לסיבוב),
    // רזולוציה 0.42 (ההשתקפות מעוותת בגלים ממילא), ושער של 1,000 מ' (היה 1,800 — מים במרחק 1–1.8 ק"מ הם פס דק באופק,
    // וההשתקפות המשוערת שם כמעט זהה). המעבר היה ~13% מזמן הציור ב-high בכל תחנה ליד מים — ב-medium אין אותו שם בכלל.
    full: { high: { scale: 0.42, every: 2, dist: 1000, minAng: 0.012, max: 1e9 }, medium: { scale: 0.36, every: 2, dist: 1500, minAng: 0.012, max: 1e9 } },
    cheap: { high: { scale: 0.36, every: 2, dist: 900, minAng: 0.04, max: 14 }, medium: { scale: 0.33, every: 2, dist: 800, minAng: 0.045, max: 12 } },
    weak: { high: { scale: 0.3, every: 2, dist: 700, minAng: 0.05, max: 10 }, medium: { scale: 0.25, every: 3, dist: 600, minAng: 0.06, max: 8 } },
  };
  const FADE = 0.5; // שניות למעבר בין משוערת למישורית
  const JUMP = { d2: 12 * 12, cos: Math.cos(0.3) }; // קפיצת מצלמה: 12 מ' או ~17° מאז העדכון האחרון
  const LM_BIG = 18; // ציון דרך "גדול" (cheap): רדיוס בעולם במטרים
  let weakGpu = !!weak;
  let curQ = quality;
  function pickCfg(q) {
    if (q !== 'high' && q !== 'medium') return null;
    const m = force || (weakGpu ? 'weak' : q === 'high' ? 'full' : 'cheap');
    const c = REFL[m] && REFL[m][q];
    return c ? { ...c, mode: m === 'weak' ? 'cheap' : m } : null;
  }
  let reflCfg = pickCfg(quality);
  let rt = null, busy = false, calls = 0, lastRender = -1e9, lastT = -1;
  const reflCam = new THREE.PerspectiveCamera();
  reflCam.matrixAutoUpdate = true;
  const tmpV = new THREE.Vector3(), tmpT = new THREE.Vector3(), tmpL = new THREE.Vector3(), rotM = new THREE.Matrix4();
  const invP = new THREE.Matrix4(), q4 = new THREE.Vector4(), cp = new THREE.Vector4(), plane = new THREE.Plane();
  const UP = new THREE.Vector3(0, 1, 0);
  const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const lastPos = new THREE.Vector3(1e9, 0, 0), lastDir = new THREE.Vector3(0, 0, -1);
  const RS = { mode: reflCfg ? reflCfg.mode : 'off', gate: false, renders: 0, skipped: 0, hidden: 0, objects: 0, objectsIn: 0, scans: 0 };
  function ensureRT(renderer) {
    const db = renderer.getDrawingBufferSize(tmpV);
    const w = Math.max(64, Math.round(db.x * reflCfg.scale)), h = Math.max(64, Math.round(db.y * reflCfg.scale));
    if (rt && rt.width === w && rt.height === h) return;
    if (rt) { rt.setSize(w, h); return; }
    rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: false, depthBuffer: true });
    rt.texture.name = 'tc-water-refl';
    // עומק הפוך: מאגר עומק צף (כמו post.js) — אחרת הדיוק מרחוק אובד
    if (renderer.capabilities.reversedDepthBuffer) { rt.depthTexture = new THREE.DepthTexture(w, h); rt.depthTexture.type = THREE.FloatType; }
    uniforms.uRefl.value = rt.texture;
  }

  // ---------- השער: האם יש מים קרובים בכיוון המבט ----------
  const G = { valid: false, on: false, x: 0, y: 0, z: 0, fx: 0, fz: 0, fov: 0, asp: 0, dist: 0 };
  function gate(camera, p) {
    const e = camera.matrixWorld.elements;
    let fx = -e[8], fz = -e[10];
    const fl = Math.sqrt(fx * fx + fz * fz);
    if (fl > 1e-3) { fx /= fl; fz /= fl; } else { fx = 0; fz = 0; }
    const dx0 = p.x - G.x, dy0 = p.y - G.y, dz0 = p.z - G.z;
    if (G.valid && dx0 * dx0 + dz0 * dz0 < 100 && Math.abs(dy0) < 6 && fx * G.fx + fz * G.fz > 0.985 &&
      camera.fov === G.fov && camera.aspect === G.asp && reflCfg.dist === G.dist) return G.on;
    // מגובה — המים הרחוקים תופסים יותר מהתמונה; פתוח → נסגר רק מעבר ל-1.25 מהמרחק (בלי הבהוב בנסיעה לאורך החוף)
    const base = reflCfg.dist;
    const D = Math.min(2 * base, base + 3 * Math.max(0, p.y - SEA_Y - 10)) * (G.valid && G.on ? 1.25 : 1), D2 = D * D, C = WGRID.cell;
    const hf = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
    const cosH = fl > 1e-3 ? Math.cos(Math.min(Math.PI, hf + 0.3)) : -2;
    let on = false;
    // אין מים בטווח בכלל — בלי לסרוק
    if (waterDist(baked.wdist, p.x, p.z) <= D) for (let z = p.z - D; z <= p.z + D && !on; z += C) {
      for (let x = p.x - D; x <= p.x + D; x += C) {
        const dx = x - p.x, dz = z - p.z, d2 = dx * dx + dz * dz;
        if (d2 > D2 || !waterAt(baked.grid, x, z)) continue;
        const d = Math.sqrt(d2);
        if (d < 90 || dx * fx + dz * fz >= cosH * d) { on = true; break; }
      }
    }
    G.valid = true; G.on = on; G.x = p.x; G.y = p.y; G.z = p.z; G.fx = fx; G.fz = fz;
    G.fov = camera.fov; G.asp = camera.aspect; G.dist = base;
    return on;
  }

  // ---------- מה נכנס להשתקפות ----------
  const hideList = []; // מוסתרים תמיד במעבר (תתי־עצים בלי אורות)
  const cands = []; // נבדקים לפי המים שבין המצלמה לבינם: { o, cx, cz, r, top, pass }
  const info = new WeakMap(); // אובייקט → הקופסה בעולם (סטטיים; מחושב מחדש כשהגיאומטריה מתחלפת)
  const saved = [], savedVis = [];
  let nSaved = 0, scanSig = -1, scanAt = -1e9, filtGen = -1, scanGen = 0;
  const F = { x: 1e9, y: 0, z: 0 };
  const _b = new THREE.Box3(), _b2 = new THREE.Box3(), _m4 = new THREE.Matrix4();
  function hasLight(o) {
    if (o.isLight) return true;
    for (let i = 0; i < o.children.length; i++) if (hasLight(o.children[i])) return true;
    return false;
  }
  function hideExceptLights(o) {
    if (o.isLight) return;
    if (!hasLight(o)) { hideList.push(o); return; }
    for (let i = 0; i < o.children.length; i++) hideExceptLights(o.children[i]);
  }
  // הקופסה בעולם (InstancedMesh — כל המופעים; בלי לשנות את boundingBox של האובייקט עצמו)
  function worldBox(o, box) {
    box.makeEmpty();
    o.updateWorldMatrix(true, false);
    o.traverse((x) => {
      const g = x.geometry;
      if (!g || !(x.isMesh || x.isPoints || x.isLine)) return;
      if (!g.boundingBox) g.computeBoundingBox();
      if (x.isInstancedMesh) {
        for (let i = 0; i < x.count; i++) { x.getMatrixAt(i, _m4); box.union(_b2.copy(g.boundingBox).applyMatrix4(_m4.premultiply(x.matrixWorld))); }
      } else box.union(_b2.copy(g.boundingBox).applyMatrix4(x.matrixWorld));
    });
    return box;
  }
  function cand(o) {
    let e = info.get(o);
    if (!e || e.g !== (o.geometry || null) || e.n !== o.children.length) {
      worldBox(o, _b);
      if (_b.isEmpty()) return;
      e = { o, g: o.geometry || null, n: o.children.length, cx: (_b.min.x + _b.max.x) / 2, cz: (_b.min.z + _b.max.z) / 2,
        r: Math.hypot(_b.max.x - _b.min.x, _b.max.z - _b.min.z) / 2, top: _b.max.y, pass: true, score: 0, wet: false };
      // יש מים בתוך הקופסה? (למצלמה שבתוך האריח: בניין ומים שבתוכו — הקטע שביניהם בתוך הקופסה)
      for (let z = _b.min.z; z <= _b.max.z + WGRID.cell && !e.wet; z += WGRID.cell) for (let x = _b.min.x; x <= _b.max.x + WGRID.cell; x += WGRID.cell) {
        if (waterAt(baked.grid, Math.min(x, _b.max.x), Math.min(z, _b.max.z))) { e.wet = true; break; }
      }
      info.set(o, e);
    }
    cands.push(e);
  }
  function scan(scene, mode) {
    hideList.length = 0; cands.length = 0;
    const cheap = mode === 'cheap';
    for (const o of scene.children) {
      if (o === mesh || o.isLight || o.name === 'tc-sky') continue;
      if (o.name === 'tc-rain') { hideList.push(o); continue; }
      if (o.name === 'city') {
        for (const c of o.children) {
          const n = c.name || '';
          if (/^city-(ground|marks|base)-/.test(n)) hideList.push(c);
          else if (/^city-walls-/.test(n)) cand(c);
          else if (/^city-detail-/.test(n)) { if (cheap) hideList.push(c); else cand(c); }
          else if (n === 'city-landmarks') {
            for (const k of c.children) {
              // עם אור בתוכו — לא מסננים (האורות נשארים תמיד); ב-cheap — רק הגוף מוסתר
              if (hasLight(k)) { if (cheap) hideExceptLights(k); continue; }
              if (!cheap) { cand(k); continue; }
              const len0 = cands.length;
              cand(k);
              if (cands.length > len0 && cands[len0].r < LM_BIG) { cands.length = len0; hideList.push(k); }
            }
          } else if (cheap) hideExceptLights(c);
        }
        continue;
      }
      if (o.name === 'world') {
        for (const c of o.children) {
          if (c.name === 'world-areas') continue; // הרציפים ושובר הגלים (קריאה אחת)
          if (c.name === 'world-terrain' && !cheap) { for (const k of c.children) if (!hasLight(k)) cand(k); continue; }
          if (cheap) hideExceptLights(c);
        }
        continue;
      }
      if (cheap) hideExceptLights(o);
    }
    filtGen = -1; scanGen++;
    RS.scans++; RS.hidden = hideList.length; RS.objects = cands.length;
  }
  // חתימה זולה של מבנה הסצנה (אריחי פירוט נוספים/יורדים, אובייקטים חדשים) — סריקה מחדש כשמשתנה, ובכל מקרה כל ~10 שנ'
  function sceneSig(scene) {
    let s = scene.children.length;
    for (const o of scene.children) if (o.name === 'city' || o.name === 'world') { s = s * 31 + o.children.length; for (const c of o.children) if (c.name === 'city-landmarks' || c.name === 'world-terrain') s = s * 31 + c.children.length; }
    return s | 0;
  }

  // האם יש מים בקטע שבו נופלת ההשתקפות של האובייקט (3 קרניים: מרכז ושני צדדים)
  function passes(e, p, minAng) {
    const h = Math.max(0.5, p.y - SEA_Y), H = Math.max(1, e.top - SEA_Y);
    const dx = e.cx - p.x, dz = e.cz - p.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    const near = d - e.r;
    e.score = near <= 20 ? 1e9 : H / near;
    if (near <= 20) return e.wet; // המצלמה בתוך האריח / צמודה אליו — רק אם יש בו מים
    if (H / near < minAng) return false;
    const ux = dx / d, uz = dz / d, k = h / (h + H), STEP = 30;
    for (let s = -1; s <= 1; s++) {
      const ex = e.cx - uz * e.r * 0.7 * s, ez = e.cz + ux * e.r * 0.7 * s;
      const lx = ex - p.x, lz = ez - p.z, L = Math.sqrt(lx * lx + lz * lz) || 1;
      const vx = lx / L, vz = lz / L;
      const s1 = L + e.r * 0.6;
      for (let t = Math.max(0, (L - e.r) * k - 40); t <= s1; t += STEP) if (waterAt(baked.grid, p.x + vx * t, p.z + vz * t)) return true;
    }
    return false;
  }
  function filter(p) {
    const dx = p.x - F.x, dz = p.z - F.z, dy = p.y - F.y;
    if (filtGen === scanGen && dx * dx + dz * dz < 15 * 15 && Math.abs(dy) < 5) return;
    F.x = p.x; F.y = p.y; F.z = p.z; filtGen = scanGen;
    let n = 0;
    passing.length = 0;
    for (let i = 0; i < cands.length; i++) { const e = cands[i]; e.pass = passes(e, p, reflCfg.minAng); if (e.pass) passing[n++] = e; }
    // יותר מדי — רק הגדולים בזווית
    if (n > reflCfg.max) { passing.sort(byScore); for (let i = reflCfg.max; i < n; i++) passing[i].pass = false; n = reflCfg.max; }
    passing.length = 0;
    RS.objectsIn = n;
  }
  const passing = [];
  const byScore = (a, b) => b.score - a.score;
  function hide(o) {
    saved[nSaved] = o; savedVis[nSaved] = o.visible; nSaved++;
    o.visible = false;
  }

  // נקרא מ-scene.onBeforeRender של המצלמה הראשית (render/index.js): אחרי עדכון המטריצות ורמות הפירוט של הפריים, ולפני
  // ש-three פותח את מצב הציור של הסצנה. לכן ההשתקפות והציור הראשי חולקים אותו מצב אורות (renderStates[0]), ואף חומר לא
  // מחליף תוכנית ביניהם. קודם המעבר יצא מ-onBeforeRender של רשת המים — ציור מקונן עם מצב אורות שני: כל חומר מואר חישב
  // מחדש פרמטרים ומפתח תוכנית פעמיים בכל מעבר (~170 ק"ב זבל לצעד ב-high).
  function renderReflection(renderer, scene, camera) {
    if (busy) return;
    // המים לא מצוירים (מוסתרים, סצנה מוסתרת בקומפילציה המוקדמת, או מצב פנים — שכבה אחרת) — בלי השתקפות
    if (!mesh.visible || !scene.visible || !camera.layers.test(mesh.layers)) return;
    const z = uniforms.uSkyZenith.value;
    const lum = z.r * 0.2126 + z.g * 0.7152 + z.b * 0.0722;
    uniforms.uNight.value = 1 - Math.min(1, Math.max(0, (lum - 0.004) / 0.05));
    if (!reflCfg || !camera.isPerspectiveCamera) return;
    const tNow = uniforms.uTime.value;
    const dt = lastT < 0 ? 0 : Math.min(0.25, Math.max(0, tNow - lastT));
    lastT = tNow;
    calls++;
    const camPos = tmpL.setFromMatrixPosition(camera.matrixWorld);
    // מתחת למים / גבוה מאוד — בלי השתקפות (וגם בלי להשאיר תמונה ישנה)
    if (camPos.y < SEA_Y + 0.05) { uniforms.uReflOn.value = 0; return; }
    const ce = camera.matrixWorld.elements;
    const jump = camPos.distanceToSquared(lastPos) > JUMP.d2 || -(ce[8] * lastDir.x + ce[9] * lastDir.y + ce[10] * lastDir.z) < JUMP.cos;
    const all = reflCfg.mode === 'all';
    const on = all || gate(camera, camPos);
    RS.gate = on;
    const U = uniforms.uReflOn;
    if (!on) {
      // אין מים קרובים בתמונה: בלי מעבר — דועכים להשתקפות המשוערת (בקפיצה — מיד)
      U.value = jump || !rt ? 0 : Math.max(0, U.value - dt / FADE);
      if (jump) { lastPos.copy(camPos); lastDir.set(-ce[8], -ce[9], -ce[10]); }
      RS.skipped++;
      return;
    }
    if (rt && !jump && calls - lastRender < reflCfg.every) { U.value = Math.min(1, U.value + dt / FADE); return; }
    const fresh = jump || !rt; // קפיצה / מאגר חדש — ההשתקפות המישורית מיד, בלי מעבר רך
    busy = true;
    ensureRT(renderer);
    // המצלמה המשתקפת (כמו Reflector של three): מיקום ומטרה משתקפים במישור y = SEA_Y
    rotM.extractRotation(camera.matrixWorld);
    reflCam.position.set(camPos.x, 2 * SEA_Y - camPos.y, camPos.z);
    tmpT.set(0, 0, -1).applyMatrix4(rotM).add(camPos);
    reflCam.up.set(0, 1, 0).applyMatrix4(rotM).reflect(UP);
    reflCam.lookAt(tmpT.x, 2 * SEA_Y - tmpT.y, tmpT.z);
    reflCam.near = camera.near; reflCam.far = camera.far;
    reflCam._reversedDepth = !!camera.reversedDepth;
    reflCam.updateMatrixWorld();
    const P = reflCam.projectionMatrix;
    P.copy(camera.projectionMatrix);
    P.elements[8] *= -1; P.elements[12] *= -1;
    // עדכון לא בכל פריים — שוליים: שדה ראייה רחב יותר, כך שסיבוב קטן עד העדכון הבא לא "נמרח" בקצה
    if (reflCfg.every > 1 && !all) { P.elements[0] /= 1.08; P.elements[5] /= 1.08; }
    reflCam.projectionMatrixInverse.copy(P).invert();
    uniforms.uReflMat.value.copy(BIAS).multiply(P).multiply(reflCam.matrixWorldInverse);
    // מישור חיתוך אלכסוני (Lengyel): מה שמתחת למים לא נכנס להשתקפות. עובד גם בעומק הפוך (0..1).
    plane.setFromNormalAndCoplanarPoint(UP, tmpV.set(0, SEA_Y - 0.05, 0)).applyMatrix4(reflCam.matrixWorldInverse);
    cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = P.elements, rev = !!camera.reversedDepth;
    invP.copy(P).invert();
    q4.set(Math.sign(cp.x), Math.sign(cp.y), rev ? 0 : 1, 1).applyMatrix4(invP);
    const row4 = -q4.z; // השורה הרביעית של הטלה פרספקטיבית: (0,0,-1,0)
    const cq = cp.dot(q4);
    if (rev) { // z' = w - a·C
      const a = row4 / cq;
      e[2] = -a * cp.x; e[6] = -a * cp.y; e[10] = -1 - a * cp.z; e[14] = -a * cp.w;
    } else {   // z' = a·C - w
      const a = (2 * row4) / cq;
      e[2] = a * cp.x; e[6] = a * cp.y; e[10] = a * cp.z + 1; e[14] = a * cp.w;
    }
    reflCam.projectionMatrixInverse.copy(P).invert();

    // התוכן: הסתרה זמנית (מוחזר בסדר הפוך — בדיוק כמו שהיה)
    nSaved = 0;
    if (!all) {
      const sig = sceneSig(scene);
      if (sig !== scanSig || calls - scanAt > 600) { scanSig = sig; scanAt = calls; scan(scene, reflCfg.mode); }
      filter(camPos);
      for (let i = 0; i < hideList.length; i++) hide(hideList[i]);
      for (let i = 0; i < cands.length; i++) if (!cands[i].pass) hide(cands[i].o);
    }
    const prevRT = renderer.getRenderTarget();
    const prevShadow = renderer.shadowMap.autoUpdate;
    const prevXr = renderer.xr.enabled;
    const prevAuto = scene.matrixWorldAutoUpdate;
    hide(mesh);
    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    // המטריצות בעולם כבר עודכנו בפריים הזה (scene.onBeforeRender רץ אחרי העדכון) — בלי מעבר נוסף על כל הסצנה
    scene.matrixWorldAutoUpdate = false;
    try {
      renderer.setRenderTarget(rt);
      renderer.state.buffers.depth.setMask(true);
      if (renderer.autoClear === false) renderer.clear();
      renderer.render(scene, reflCam);
    } finally {
      renderer.setRenderTarget(prevRT);
      scene.matrixWorldAutoUpdate = prevAuto;
      renderer.shadowMap.autoUpdate = prevShadow;
      renderer.xr.enabled = prevXr;
      for (let i = nSaved - 1; i >= 0; i--) { saved[i].visible = savedVis[i]; saved[i] = null; }
      nSaved = 0;
      busy = false;
    }
    if (camera.viewport) renderer.state.viewport(camera.viewport);
    lastRender = calls;
    lastPos.copy(camPos); lastDir.set(-ce[8], -ce[9], -ce[10]);
    RS.renders++;
    U.value = fresh ? 1 : Math.min(1, U.value + dt / FADE);
  }
  function applyCfg() {
    reflCfg = pickCfg(curQ);
    RS.mode = reflCfg ? reflCfg.mode : 'off';
    G.valid = false; scanSig = -1; filtGen = -1;
    if (!reflCfg) { uniforms.uReflOn.value = 0; if (rt) { rt.dispose(); rt = null; uniforms.uRefl.value = null; } }
    else if (rt) { rt.dispose(); rt = null; }
    lastPos.set(1e9, 0, 0);
  }

  const out = {
    mesh,
    bare: lakes === 'later', // מסכה ריקה — חייבים להחליף לפני הציור הראשון
    uniforms,
    renderReflection,
    // r4-fast2x: מים מוסתרים לגמרי — רשת דלילה (6 אלף משולשים ולא 180 אלף): מספיקה לשאילתת ההסתרה של הפריים הבא
    setSeen(on) {
      if (!coarse) coarse = makeGrid(56);
      const g = on ? grid.geometry : coarse.geometry;
      if (mesh.geometry !== g) mesh.geometry = g;
      if (!on) uniforms.uReflOn.value = 0;
    },
    // weak — כרטיס משולב חלש (render: WEAK_GPU): השתקפות זולה בכל רמה
    setQuality(q, isWeak = weakGpu) {
      const n = sizes[q] || 200;
      grid.geometry.dispose();
      grid = makeGrid(n);
      mesh.geometry = grid.geometry;
      curQ = q; weakGpu = !!isWeak;
      applyCfg();
    },
    // הרשת זזה עם המצלמה בקפיצות של צעד הרשת (בלי "שחייה" של הגלים)
    follow(cam) {
      const s = grid.spacing;
      mesh.position.set(Math.round(cam.position.x / s) * s, 0, Math.round(cam.position.z / s) * s);
    },
    reflStats: () => ({ ...RS, scale: reflCfg ? reflCfg.scale : 0, every: reflCfg ? reflCfg.every : 0, on: Math.round(uniforms.uReflOn.value * 100) / 100 }),
    // לבדיקות: המועמדים (אריחים / ציוני דרך) ומה נכנס, מנקודת הסינון האחרונה
    reflDebug: () => cands.map((e) => ({ name: e.o.name || e.o.type, near: Math.round(Math.hypot(e.cx - F.x, e.cz - F.z) - e.r), r: Math.round(e.r), top: Math.round(e.top), pass: e.pass })),
    refreshTextures() { baked.mask.needsUpdate = true; baked.flow.needsUpdate = true; normal.needsUpdate = true; },
    dispose() {
      grid.geometry.dispose();
      if (coarse) coarse.geometry.dispose();
      material.dispose();
      baked.mask.dispose(); baked.flow.dispose(); normal.dispose();
      if (rt) { rt.dispose(); rt = null; }
      hideList.length = 0; cands.length = 0;
    },
  };
  // לכלי המדידה (tests/perf/calls.mjs): דרך הרשת בסצנה, בלי להרחיב את ה-api של render
  mesh.userData.reflStats = out.reflStats;
  mesh.userData.reflDebug = out.reflDebug;
  return out;
}
