// שדה התעופה החי — האורות הקטנים: קצה מסלולי ההסעה (כחול), קצה המסלול (לבן/צהוב), ציר המסלול, פס סף ירוק, פס קצה אדום,
// אורות הגישה (עמודים מעל המים + הבזקים רצים), PAPI (אדום/לבן לפי זווית המצלמה), אורות מכשול מהבהבים.
// הכול — THREE.Points אחד (קריאת ציור אחת) עם שיידר של דיסק רך, תוסף, בלי מיפוי גוונים. ביום כמעט לא נראים.
// גופי הפנסים הקטנים — בגאומטריית האריחים (env.geo).
import * as THREE from 'three';
import { col } from '../geo.js';
import { K, U } from '../materials.js';
import { samplePolyline } from './util.js';

// מצבים (aMode): 0 קבוע, 1 מהבהב (aPh — מופע), 2 PAPI (aPh — זווית הסף במעלות), 3 הבזק רץ (aPh — מקום בסדרה), 4 קבוע חזק (גם ביום)
// (המעבד משתמש ב-logarithmicDepthBuffer — חייבים את קטעי logdepthbuf, אחרת העומק שגוי והנקודות מוסתרות)
const VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uNight; uniform float uTime; uniform float uPx; uniform float uDay;
attribute vec3 aCol; attribute float aSize; attribute float aMode; attribute float aPh;
varying vec3 vCol; varying float vI; varying float vPx;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec4 mv = viewMatrix * wp;
  float dist = max(-mv.z, 1.0);
  // הנקודה מוקרבת מעט אל המצלמה, כדי שהקרקע לא תחתוך את חציה התחתון
  vec4 mvp = mv; mvp.xyz += normalize(-mv.xyz) * min(1.5, 0.3 * length(mv.xyz));
  gl_Position = projectionMatrix * mvp;
  #include <logdepthbuf_vertex>
  vec3 c = aCol; float I = mix(uDay, 1.0, uNight);
  if (aMode > 0.5 && aMode < 1.5) { I *= step(0.55, fract(uTime * 0.75 + aPh)); }
  else if (aMode > 1.5 && aMode < 2.5) {
    vec3 d = cameraPosition - wp.xyz;
    float ang = degrees(atan(d.y, max(length(d.xz), 0.01)));
    float w = smoothstep(aPh - 0.08, aPh + 0.08, ang);
    c = mix(vec3(1.0, 0.06, 0.03), vec3(1.0, 0.97, 0.9), w);
    // נראים רק מכיוון הגישה (ממערב)
    I = mix(0.55, 1.0, uNight) * smoothstep(0.0, 0.3, -d.x / max(length(d), 1.0));
  }
  else if (aMode > 2.5 && aMode < 3.5) {
    float p = fract(uTime * 2.0); float k = aPh / 10.0;
    I = mix(0.4, 1.4, uNight) * (1.0 - smoothstep(0.0, 0.06, abs(p - k)));
  }
  else if (aMode > 3.5) { I = mix(0.45, 1.0, uNight); }
  vCol = c; vI = I;
  float px = aSize * uPx / dist;
  px *= mix(0.55, 1.0, uNight);
  float sz = clamp(px, 2.5, 64.0);
  gl_PointSize = I < 0.002 ? 0.0 : sz;
  vPx = sz;
  // מרחוק הנקודה לא קטנה מ-2.5 פיקסלים — העוצמה יורדת מעט במקום זה (לא נעלמת)
  vI *= clamp(sqrt(px / 2.5), 0.45, 1.0);
}`;
const FRAG = /* glsl */`
#include <logdepthbuf_pars_fragment>
varying vec3 vCol; varying float vI; varying float vPx;
void main(){
  #include <logdepthbuf_fragment>
  vec2 q = gl_PointCoord * 2.0 - 1.0; float r2 = dot(q, q);
  if (r2 > 1.0) discard;
  float sharp = smoothstep(3.0, 12.0, vPx);
  float core = exp(-r2 * mix(0.8, 5.0, sharp)); float halo = exp(-r2 * 1.8) * 0.45 * sharp;
  vec3 c = vCol * (core * 1.8 + halo) * vI + vec3(1.0) * core * core * core * 0.25 * vI;
  gl_FragColor = vec4(c, 1.0);
  // בלי טון (toneMapped:false — אורות קטנים ובהירים); הקידוד ל-sRGB — בציור הישיר ב-low (במאגר של postfx — כלום)
  #include <colorspace_fragment>
}`;

export function buildLights(L, env, tower) {
  const P = [], C = [], S = [], Mo = [], Ph = [];
  const add = (x, y, z, hex, size, mode = 0, ph = 0) => {
    const c = new THREE.Color(hex);
    P.push(x, y, z); C.push(c.r, c.g, c.b); S.push(size); Mo.push(mode); Ph.push(ph);
  };
  const G = L.ground;
  const rw = L.runway;
  const wg = (x, z) => env.geo(x, z, 'walls');
  const PL = [K.PLAIN, 0, 3, 0];
  // גוף פנס קטן מוגבה (עמודון + כיפה צבעונית)
  // (תיבה אחת של 10 משולשים: גוף צהוב־כהה וכיפה צבעונית בראש)
  const body = (x, z, capHex, h = 0.36) => {
    wg(x, z).box(x, G, z, 0.16, 0.16, h, 0.6, col('#B8962a'), PL, { topCol: col(capHex), topPar: [K.LAMP, 0, 3, 0] });
  };

  // ---- קצה מסלולי ההסעה: כחול, כל 30 מ' (בקטעים קצרים — לפחות 3) ----
  for (const e of L.taxiEdges) {
    const len = Math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1]);
    const step = len < 70 ? Math.max(8, len / 4) : 30;
    for (const p of samplePolyline(e, step)) { body(p.x, p.z, '#2a5bd7'); add(p.x, G + 0.42, p.z, 0x2f6bff, 1.5); }
  }
  // פניות הקישורים: אורות כחולים לאורך הקשת (כל ~15 מ'), בצד החיצוני
  for (const [xL, sgn] of [[L.taxi.x0, 1], [L.taxi.x1, -1]]) {
    const hw = L.taxi.w / 2, zr = rw.z - rw.w / 2;
    for (let k = 1; k <= 3; k++) {
      const x = xL + sgn * (hw + 6 + k * 12), z = zr - 3;
      body(x, z, '#2a5bd7'); add(x, G + 0.42, z, 0x2f6bff, 1.5);
    }
  }

  // ---- קצה המסלול: לבן כל 60 מ' משני הצדדים; 600 מ' האחרונים (למזרח) — צהוב ----
  const nE = Math.round((rw.x1 - rw.x0) / 60);
  for (let i = 0; i <= nE; i++) {
    const x = rw.x0 + ((rw.x1 - rw.x0) * i) / nE;
    for (const sd of [-1, 1]) {
      const z = rw.z + sd * (rw.w / 2 + 1.6);
      const hex = x > rw.x1 - 600 ? 0xffc23a : 0xfff1d8;
      body(x, z, x > rw.x1 - 600 ? '#e8c04a' : '#f2efe6', 0.42);
      add(x, G + 0.48, z, hex, 2.0);
    }
  }
  // ---- ציר המסלול: כל 30 מ' (שקועים); 900–300 מ' מהסוף — לסירוגין אדום, 300 האחרונים — אדום ----
  for (let x = rw.x0 + 15; x < rw.x1 - 5; x += 30) {
    const left = rw.x1 - x;
    const hex = left < 300 ? 0xff2a18 : left < 900 && Math.round((x - rw.x0 - 15) / 30) % 2 ? 0xff2a18 : 0xfff1d8;
    add(x, G + 0.14, rw.z, hex, 1.3);
  }
  // ---- פס הסף (ירוק) במערב ופס הקצה (אדום) במזרח, כל 3 מ' לרוחב, ופסי כנף בסף ----
  for (let z = rw.z - rw.w / 2; z <= rw.z + rw.w / 2 + 0.01; z += 3) {
    body(rw.x0 - 1.2, z, '#3fbf4a', 0.3); add(rw.x0 - 1.2, G + 0.4, z, 0x22ff55, 1.9);
    body(rw.x1 + 1.2, z, '#c8312b', 0.3); add(rw.x1 + 1.2, G + 0.4, z, 0xff2010, 1.9);
  }
  for (const sd of [-1, 1]) for (let k = 1; k <= 5; k++) {
    const z = rw.z + sd * (rw.w / 2 + 2 + k * 3);
    body(rw.x0 - 1.2, z, '#3fbf4a', 0.3); add(rw.x0 - 1.2, G + 0.4, z, 0x22ff55, 1.9);
  }

  // ---- אורות הגישה: 10 עמודים כל 30 מ' מערבית לסף, פס של 5 אורות לבנים בכל עמוד; פס רוחבי ב-150 מ'; הבזקים רצים ----
  const yA = G + 0.9;
  for (let k = 1; k <= 10; k++) {
    const x = rw.x0 - 30 * k;
    // הדרך ההיקפית עוברת כאן (airfield_ext: RING): האורות שקועים באספלט, בלי עמוד
    if (L.ring && x > L.ring.w - 37 && x < L.ring.w + 37) { for (const o of [-2.2, -1.1, 0, 1.1, 2.2]) { wg(x, rw.z).cyl(x, G + 0.07, rw.z + o, 0.2, 0.17, 0.03, 8, col('#9aa0a4'), PL); add(x, G + 0.16, rw.z + o, 0xfff6e6, 2.2, 4); } add(x + 1.2, G + 0.2, rw.z, 0xffffff, 3.6, 3, 10 - k); continue; }
    const h = env.H(x, rw.z);
    const g = wg(x, rw.z);
    const steel = col('#C9CDD0'), orange = col('#E06A1A'), whiteC = col('#F1F1EE');
    const yb = Math.min(h, G) - (h < 0.5 ? 3 : 0.2);
    // עמוד מפוספס (כתום/לבן) עד הגובה
    const segs = 4, H = yA - 0.25 - yb;
    for (let j = 0; j < segs; j++) g.cyl(x, yb + (H * j) / segs, rw.z, 0.16, 0.16, H / segs, 6, j % 2 ? whiteC : orange, PL, { noTop: j < segs - 1 });
    if (h < 0.5) g.cyl(x, yb, rw.z, 0.6, 0.5, 3.0 + 0.2, 8, col('#8E8A82'), PL); // יסוד בטון במים
    const half = k === 5 ? 15 : 2.2;
    g.box(x, yA - 0.28, rw.z, 0.18, half * 2 + 0.4, 0.14, 0, steel, PL);
    const n = k === 5 ? 21 : 5;
    for (let j = 0; j < n; j++) {
      const z = rw.z - half + (2 * half * j) / (n - 1);
      g.box(x, yA - 0.16, z, 0.22, 0.22, 0.2, 0, col('#e8e8e0'), [K.LAMP, 0, 3, 0]);
      add(x, yA + 0.05, z, 0xfff6e6, 2.2, 4);
    }
    add(x + 1.2, yA + 0.2, rw.z, 0xffffff, 3.6, 3, 10 - k);
  }

  // ---- PAPI: 4 יחידות משמאל למסלול (צפון), מהמסלול החוצה: 3.5°, 3.17°, 2.83°, 2.5° ----
  const th = [3.5, 3.1667, 2.8333, 2.5];
  for (let i = 0; i < 4; i++) {
    const x = L.papi.x, z = L.papi.z - i * 6;
    const g = wg(x, z);
    g.box(x, G, z, 1.1, 1.6, 0.35, 0, col('#9a968f'), PL);
    g.box(x - 0.1, G + 0.35, z, 0.9, 1.3, 0.55, 0, col('#E8E4DA'), PL);
    for (const dz of [-0.36, 0.36]) g.box(x - 0.56, G + 0.48, z + dz, 0.04, 0.42, 0.3, 0, col('#2a2b2d'), PL);
    for (const dz of [-0.36, 0.36]) add(x - 0.7, G + 0.63, z + dz, 0xffffff, 1.6, 2, th[i]);
  }

  // ---- הצד של העיר (landside, מכונה 35): הילות של הגגונים, השלטים, החניון והמלון — באותה קריאת ציור ----
  if (L.extraHalos) for (const h of L.extraHalos) add(h[0], h[1], h[2], h[3], h[4] || 2, 4);

  // ---- אורות מכשול: ראש המגדל (מהבהב), שרוול הרוח ----
  if (tower) add(tower.x, tower.top + 0.3, tower.z, 0xff2010, 4.5, 1, 0);
  if (L.windsock) add(L.windsock.x, G + 6.55, L.windsock.z, 0xff2010, 1.6, 4);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('aCol', new THREE.Float32BufferAttribute(C, 3));
  geo.setAttribute('aSize', new THREE.Float32BufferAttribute(S, 1));
  geo.setAttribute('aMode', new THREE.Float32BufferAttribute(Mo, 1));
  geo.setAttribute('aPh', new THREE.Float32BufferAttribute(Ph, 1));
  geo.computeBoundingSphere();
  const uPx = { value: 400 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { uNight: U.uNight, uTime: U.uTime, uPx, uDay: { value: 0.1 } },
    vertexShader: VERT, fragmentShader: FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.name = 'airport-lights';
  pts.renderOrder = 3;
  pts.userData.tcShadowSet = true;
  pts.castShadow = false; pts.receiveShadow = false;
  return {
    object: pts, count: S.length,
    // גודל הנקודה בפיקסלים למטר במרחק 1: גובה התמונה / (2·tan(fov/2))
    frame(cam, heightPx) {
      if (cam && cam.isPerspectiveCamera && heightPx > 0) uPx.value = heightPx / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
    },
  };
}
