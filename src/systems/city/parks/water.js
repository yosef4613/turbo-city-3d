// הפארקים — המים החיים: לכל פארק רשת אחת (קריאת ציור אחת, רק עד ~240 מ' מהאגם או מהמזרקה): פני האגם (אדוות, השתקפות השמיים
// וצמרות העצים, גוון טורקיז ליד השפה), סילוני המזרקה, ברווזים ששטים במעגלים ועלי נופר. הכול בשיידר — בלי עדכון קודקודים.
// מתחת למים יש משטח קבוע באותו גוון (build.js), כך שמרחוק האגם נשאר בלי קריאה. בלי מעבר השתקפות.
import * as THREE from 'three';
import { U } from '../materials.js';
import { parkRng } from '../../../shared/parks.js';
import { swan, duck, turtle } from './birds.js';

const TAU = Math.PI * 2;
const VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 aCol; attribute vec4 aA; attribute float aM; attribute vec3 aN;
uniform float uTime;
varying vec3 vW; varying vec3 vC; varying float vM; varying float vS; varying vec4 vN;
void main(){
  vN = vec4(0.0); vec3 p = position; vC = aCol; vM = aM; vS = aA.y;
  if (aM > 1.5 && aM < 2.5) {
    // ברווז: מסלול אליפטי איטי סביב (aA.x, aA.y), הפנים לכיוון השיוט
    // (r7-animals) המסלול: אליפסה, או שמינייה (שבר גבוה של aA.w), והמהירות משתנה — שטים, עוצרים כמעט, וממשיכים. סוג 3: צב על סלע, במקום
    float fr = fract(aA.w), w = 0.10 + 0.03 * fract(aA.w * 7.3), tw = uTime * w, a = fr * 6.2832 + tw + 0.55 * sin(tw * 2.3 + fr * 19.0) / 2.3;
    float rx = aA.z * (1.0 + 0.08 * sin(a * 2.0 + aA.w * 9.0)), e8 = step(0.55, fr);
    vec2 c = mix(vec2(cos(a) * rx, sin(a) * rx * 1.25), vec2(sin(a) * rx * 1.1, sin(a * 2.0) * rx * 0.6), e8);
    vec2 d = normalize(mix(vec2(-sin(a), 1.25 * cos(a)), vec2(cos(a) * 1.1, cos(a * 2.0) * 1.2), e8));
    if (aA.w > 2.999) { c = vec2(0.0); d = vec2(cos(fr * 6.2832), sin(fr * 6.2832)); }
    // הצוואר: מבט לצדדים, ומדי פעם הראש יורד אל המים. aM = 2 + 0.4·(כמה הנקודה זזה עם הראש); ‏floor(aA.w): ‏0 ברווז, 1 ברבור, 2 אפרוח
    vec3 q = p, n = aN; float hw = (aM - 2.0) * 2.5, kd = floor(aA.w + 0.001);
    if (hw > 0.0) {
      if (kd > 2.5) q.x -= hw * 0.055 * smoothstep(0.45, 0.8, sin(uTime * 0.23 + aA.w * 29.0)); // הצב מושך את הראש אל השריון
      vec2 pv = kd > 2.5 ? vec2(0.14, 0.21) : kd > 1.5 ? vec2(0.09, 0.07) : kd > 0.5 ? vec2(0.44, 0.24) : vec2(0.21, 0.15);
      float dip = smoothstep(0.90, 0.985, sin(uTime * 0.31 + aA.w * 41.0)), an = kd > 2.5 ? hw * 0.35 * sin(uTime * 0.31 + aA.w * 13.0) : -hw * (dip * (kd > 0.5 && kd < 1.5 ? 1.75 : 1.45) + 0.07 * sin(uTime * 0.8 + aA.w * 17.0)), yw = hw * hw * (1.0 - dip) * 0.55 * sin(uTime * 0.37 + aA.w * 23.0);
      float cn = cos(an), sn = sin(an); vec2 e = q.xy - pv; q.xy = pv + vec2(e.x * cn - e.y * sn, e.x * sn + e.y * cn); n.xy = vec2(n.x * cn - n.y * sn, n.x * sn + n.y * cn);
      float cy = cos(yw), sy = sin(yw), ex = q.x - pv.x; q.x = pv.x + ex * cy - q.z * sy; q.z = ex * sy + q.z * cy; n.xz = vec2(n.x * cy - n.z * sy, n.x * sy + n.z * cy);
    }
    float rl = kd > 2.5 ? 0.0 : 0.03 * sin(uTime * 1.7 + aA.w * 11.0); q.y += q.z * rl; vN = vec4(d.x * n.x - d.y * n.z, n.y, d.y * n.x + d.x * n.z, 1.0 + max(q.y, 0.0)); p.y = q.y; // הרשת יושבת בגובה המים: y=0 הוא קו המים
    p.x = aA.x + c.x + d.x * q.x - d.y * q.z; p.z = aA.y + c.y + d.y * q.x + d.x * q.z; if (kd < 2.5) p.y += 0.015 * sin(uTime * 2.1 + aA.w * 20.0);
    vS = 0.0;
  } else if (aM > 0.5 && aM < 1.5) {
    p.y += sin(uTime * 9.0 + aA.x * 6.0 - aA.y * 5.0) * 0.035 * aA.y;
  }
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
  #include <logdepthbuf_vertex>
}`;
const FRAG = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uNight; uniform float uTime; uniform vec3 uSkyTop; uniform vec3 uSkyHor; uniform vec3 uSun; uniform vec3 uSunCol;
varying vec3 vW; varying vec3 vC; varying float vM; varying float vS; varying vec4 vN;
void main(){
  #include <logdepthbuf_fragment>
  vec3 c;
  float t = uTime;
  if (vM < 0.5) {
    vec2 p = vW.xz;
    float shore = vC.r;
    vec2 g = vec2(cos(dot(p, vec2(0.62, 0.31)) + t * 1.2), cos(dot(p, vec2(-0.35, 0.71)) + t * 1.0)) * 0.035;
    g += vec2(cos(dot(p, vec2(1.7, -1.1)) + t * 1.9), sin(dot(p, vec2(1.2, 1.9)) + t * 2.2)) * 0.022;
    vec3 N = normalize(vec3(g.x, 1.0, g.y));
    vec3 V = normalize(vW - cameraPosition);
    vec3 R = reflect(V, N); R.y = abs(R.y);
    vec3 sky = mix(uSkyHor, uSkyTop, pow(clamp(R.y, 0.0, 1.0), 0.55));
    // צמרות העצים שמסביב משתקפות בזווית נמוכה
    float az = atan(R.z, R.x);
    float tl = 0.20 + 0.05 * sin(az * 9.0) + 0.035 * sin(az * 23.0 + 1.7);
    float tr = 1.0 - smoothstep(tl - 0.03, tl + 0.05, R.y);
    vec3 refl = mix(sky, vec3(0.055, 0.12, 0.045) * (0.8 + 0.4 * sin(az * 31.0)) * (1.0 - 0.85 * uNight), tr * 0.85);
    float sd = max(dot(R, normalize(uSun)), 0.0);
    refl += uSunCol * pow(sd, 220.0) * 4.0 * (1.0 - uNight);
    float fr = 0.05 + 0.95 * pow(1.0 - max(dot(-V, N), 0.0), 4.0);
    vec3 deep = mix(vec3(0.020, 0.135, 0.165), vec3(0.10, 0.36, 0.34), shore * shore);
    // כתמי אור על הקרקעית ליד השפה, וקו קצף דק
    float ca = sin(p.x * 2.3 + sin(p.y * 1.9 + t * 0.9) * 1.6) * sin(p.y * 2.1 + sin(p.x * 1.7 - t * 0.8) * 1.6);
    deep += vec3(0.05, 0.09, 0.07) * smoothstep(0.2, 1.0, ca) * shore * 0.9;
    deep = mix(deep, vec3(0.72, 0.80, 0.76), smoothstep(0.955 + 0.02 * sin(t * 1.4 + p.x * 1.3), 1.0, shore) * 0.55);
    c = mix(deep * mix(1.0, 0.07, uNight), refl * mix(0.9, 0.4, uNight), clamp(fr, 0.0, 1.0));
  } else {
    vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
    if (dot(n, cameraPosition - vW) < 0.0) n = -n;
    if (vN.w > 0.5) n = normalize(vN.xyz);
    float dl = max(dot(n, normalize(uSun)), 0.0);
    vec3 li = mix(vec3(0.42, 0.46, 0.50) + uSunCol * dl * 0.75, vec3(0.05, 0.06, 0.09), uNight);
    c = vC * li;
    if (vN.w > 0.5) { // ציפור: אור שמיים מלמעלה, החזר ירקרק מהמים מלמטה, כהה בקו המים, שפה בהירה
      float up = n.y * 0.5 + 0.5, wl = smoothstep(0.0, 0.07, vN.w - 1.0); vec3 V = normalize(cameraPosition - vW);
      li = mix(mix(vec3(0.26, 0.36, 0.38), mix(uSkyHor, uSkyTop, 0.3) * 0.62 + 0.14, up) + uSunCol * dl * 0.62, vec3(0.06, 0.075, 0.11) * (0.6 + 0.8 * up), uNight);
      c = vC * li * mix(0.5, 1.0, wl) + (1.0 - uNight) * 0.10 * pow(1.0 - max(dot(n, V), 0.0), 3.0) * uSkyHor;
    }
    if (vM < 1.5) {
      float s = 0.75 + 0.25 * sin(vS * 26.0 - t * 16.0);
      c = vC * (mix(0.80, 0.16, uNight) * s + 0.12 * dl * (1.0 - uNight)) + vec3(1.0, 0.70, 0.40) * uNight * 0.30 * (1.0 - 0.6 * vS) * s;
    }
  }
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

let shared = null;
/** החומר של מי האגמים — אחד לפארקים לאגם הצפון (r8-north) ולבריכות הספארי (r8-safari) */
export function lakeMaterial() {
  if (shared) return shared;
  shared = new THREE.ShaderMaterial({ uniforms: { uNight: U.uNight, uTime: U.uTime, uSkyTop: U.uSkyTop, uSkyHor: U.uSkyHor, uSun: U.uSun, uSunCol: U.uSunCol }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide });
  shared.name = 'park-water';
  return shared;
}
export function createWater(plan, env) {
  const mat = lakeMaterial();
  const list = [], swim = [], group = new THREE.Group();
  group.name = 'city-park-water';
  plan.parks.forEach((pk, pi) => {
    const P = [], CO = [], A = [], M = [], B = [], rnd = parkRng(400 + pi);
    const v = (x, y, z, c, a, m) => { P.push(x, y, z); CO.push(c[0], c[1], c[2]); A.push(a[0], a[1], a[2], a[3]); M.push(m); };
    const O4 = [0, 0, 0, 0], l = pk.lake, R = l.ring, n = R.length, wy = l.y + 0.02;
    // האגם: שלוש טבעות (aCol.r — קרבה לשפה)
    const lv = [[0, 0], [0.55, 0.12], [0.82, 0.5], [1.02, 1]], pt = (i, k) => [l.x + (R[i][0] - l.x) * k, l.z + (R[i][1] - l.z) * k];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      for (let k = 0; k + 1 < lv.length; k++) {
        const a = pt(i, lv[k][0]), b = pt(j, lv[k][0]), c = pt(j, lv[k + 1][0]), d = pt(i, lv[k + 1][0]), s0 = [lv[k][1], 0, 0], s1 = [lv[k + 1][1], 0, 0];
        if (k) { v(a[0], wy, a[1], s0, O4, 0); v(b[0], wy, b[1], s0, O4, 0); v(c[0], wy, c[1], s1, O4, 0); }
        v(a[0], wy, a[1], s0, O4, 0); v(c[0], wy, c[1], s1, O4, 0); v(d[0], wy, d[1], s1, O4, 0);
      }
    }
    // עלי נופר: עיגולים עם חריץ, וחלקם עם פרח ורוד
    const lily = [];
    for (let i = 0; i < 16; i++) {
      const k = 0.62 + rnd() * 0.24, [x, z] = pt((((i >> 2) * 9 + Math.floor(rnd() * 4)) + pi * 3) % n, k);
      if (l.bridge && Math.abs(z - l.bridge.az) < 2.2) continue;
      if (l.fish && l.fish.piers.some((p) => Math.abs((x - l.x) * -p.dz + (z - l.z) * p.dx) < 2.6)) continue; // לא מתחת למזחי הדיג
      lily.push([x, z]);
      const r = 0.28 + rnd() * 0.24, a0 = rnd() * TAU, gr = rnd() < 0.5 ? [0.10, 0.30, 0.06] : [0.17, 0.38, 0.09], y = wy + 0.03;
      for (let q = 0; q < 7; q++) { const t0 = a0 + (q / 7.6) * TAU, t1 = a0 + ((q + 1) / 7.6) * TAU; v(x, y, z, gr, O4, 3); v(x + Math.cos(t1) * r, y, z + Math.sin(t1) * r, gr, O4, 3); v(x + Math.cos(t0) * r, y, z + Math.sin(t0) * r, gr, O4, 3); }
      if (i % 3 === 0) for (let q = 0; q < 6; q++) { const t0 = (q / 6) * TAU, c = q % 2 ? [0.9, 0.35, 0.55] : [0.95, 0.75, 0.85]; v(x, y + 0.02, z, c, O4, 3); v(x + Math.cos(t0 - 0.35) * 0.1, y + 0.1, z + Math.sin(t0 - 0.35) * 0.1, c, O4, 3); v(x + Math.cos(t0) * 0.17, y + 0.16, z + Math.sin(t0) * 0.17, c, O4, 3); }
    }
    // ברבורים וברווזים (birds.js): זוג ברבורים, ברווז, ברווזה ואפרוח — כל אחד במסלול משלו
    let tx = 0, tz = 0;
    const minR = Math.min(l.rx, l.rz), KIND = [[1, swan], [0, (e) => duck(e, 'drake')], [0, (e) => duck(e, 'hen')], [2, (e) => duck(e, 'chick')], [1, swan]];
    KIND.forEach(([kd, make], i) => {
      // בפארק העיר הגשר חוצה את האגם — כל ציפור נשארת בצד שלה. בבריכת הדיג — הרחק מהמזחים
      const sideZ = l.bridge ? (i % 2 ? 1 : -1) * l.rz * 0.52 : 0, rr = l.bridge ? 2.4 + i * 0.75 : l.fish ? 1.3 + i * 1.2 : minR * (0.22 + 0.09 * i), a = [l.x, l.z + sideZ, rr, kd + ((i * 0.37 + pi * 0.13) % 1)]; swim.push({ kind: ['duck', 'swan', 'chick'][kd], a, y: wy });
      make((p, n, c, w) => { v(p[0], wy + p[1], p[2], c, a, 2 + 0.4 * w); B.push(P.length / 3 - 1, n[0], n[1], n[2]); });
    });
    // צבים על סלעים ליד השפה (r7-animals) — שניים באגם, רחוק מהגשר ומהמזחים; אותה רשת, בלי קריאת ציור נוספת
    let nt = 0;
    for (let i = 0; i < 24 && nt < 2; i++) {
      const j = (Math.floor(n * 0.13) + i * 5 + pi * 4) % n, [x, z] = pt(j, 0.8);
      if (l.bridge && Math.abs(z - l.bridge.az) < 4) continue;
      if (l.fish && l.fish.piers.some((p) => Math.abs((x - l.x) * -p.dz + (z - l.z) * p.dx) < 3.6)) continue;
      if (lily.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.1)) continue;
      if (nt && Math.hypot(x - tx, z - tz) < 7) continue;
      tx = x; tz = z; nt++;
      const a = [x, z, 0, 3 + ((Math.atan2(l.z - z, l.x - x) / TAU + 1 + 0.12 * i) % 1) * 0.999];
      swim.push({ kind: 'turtle', a, y: wy }); turtle((p, q, c, w) => { v(p[0], wy + p[1], p[2], c, a, 2 + 0.4 * w); B.push(P.length / 3 - 1, q[0], q[1], q[2]); });
    }
    // המזרקה: סילון מרכזי, שתי טבעות קשתות, ופני המים בקערות ובאגן
    let fx = null;
    if (pk.plaza.fountain) {
      const f = pk.plaza, y = env.H(f.x, f.z) + 0.13, J = [0.80, 0.93, 1.0]; fx = f;
      const disc = (r, h, m) => { for (let i = 0; i < m; i++) { const t0 = (i / m) * TAU, t1 = ((i + 1) / m) * TAU, s = [0.75, 0, 0], q = [0.35, 0, 0]; v(f.x, y + h, f.z, q, O4, 0); v(f.x + Math.cos(t1) * r, y + h, f.z + Math.sin(t1) * r, s, O4, 0); v(f.x + Math.cos(t0) * r, y + h, f.z + Math.sin(t0) * r, s, O4, 0); } };
      disc(4.37, 0.42, 24); disc(1.8, 1.80, 16); disc(0.95, 3.05, 12);
      // סילון: קשת פרבולית מ-(r0,h0) אל (r1,h1) בגובה שיא up; מנסרה של 3 צלעות
      const arc = (t, r0, h0, r1, h1, up, w, ph) => {
        const n2 = 7, cx = Math.cos(t), cz = Math.sin(t), pts = [];
        for (let i = 0; i <= n2; i++) { const s = i / n2, r = r0 + (r1 - r0) * s, h = h0 + (h1 - h0) * s + up * 4 * s * (1 - s); pts.push([r, h, w * (1 + s * 0.9), s]); }
        for (let i = 0; i < n2; i++) for (let k = 0; k < 3; k++) {
          const q = (p, kk) => { const b = (kk / 3) * TAU, o = Math.cos(b) * p[2], e = Math.sin(b) * p[2]; return [f.x + cx * (p[0]) - cz * o, y + p[1] + e, f.z + cz * (p[0]) + cx * o, p[3]]; };
          const a = q(pts[i], k), b = q(pts[i], k + 1), c = q(pts[i + 1], k + 1), d = q(pts[i + 1], k);
          for (const e of [a, b, c, a, c, d]) v(e[0], e[1], e[2], J, [ph, e[3], 0, 0], 1);
        }
      };
      for (let i = 0; i < 12; i++) arc((i / 12) * TAU, 4.1, 0.5, 1.9, 1.75, 1.35, 0.045, i);        // מהאגן אל הקערה
      for (let i = 0; i < 10; i++) arc(((i + 0.5) / 10) * TAU, 1.9, 1.78, 2.75, 0.42, 0.12, 0.06, i + 3); // נשפך מהקערה
      for (let i = 0; i < 6; i++) arc((i / 6) * TAU, 0.05, 3.3, 0.8, 3.05, 1.1, 0.04, i + 7);          // הפרח העליון
      for (let i = 0; i < 3; i++) arc((i / 3) * TAU + 0.3, 0.0, 3.3, 0.12, 3.2, 1.9, 0.055, i + 11);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(CO, 3));
    g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('aM', new THREE.Float32BufferAttribute(M, 1));
    const N = new Int8Array((P.length / 3) * 4); for (let i = 0; i < B.length; i += 4) for (let k = 0; k < 3; k++) N[B[i] * 4 + k] = Math.round(B[i + 1 + k] * 127); // נורמלים — רק לציפורים
    g.setAttribute('aN', new THREE.BufferAttribute(N, 4, true));
    // הגבול: האגם (וגם המזרקה) — הברווזים נבנים סביב הראשית וזזים בשיידר, לכן ידני
    for (let i = 1; i < P.length; i += 3) P[i] -= wy;
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    const c = fx ? new THREE.Vector3((l.x + fx.x) / 2, 2, (l.z + fx.z) / 2) : new THREE.Vector3(l.x, 0, l.z), rad = Math.max(l.rx, l.rz) * 1.25 + (fx ? Math.hypot(l.x - fx.x, l.z - fx.z) / 2 + 6 : 0);
    g.boundingSphere = new THREE.Sphere(c, rad); g.boundingBox = new THREE.Box3().setFromCenterAndSize(c, new THREE.Vector3(rad * 2, 14, rad * 2));
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = 'city-park-water-' + pk.id; mesh.position.y = wy; mesh.updateMatrix(); mesh.matrixAutoUpdate = false; mesh.visible = false;
    mesh.userData.tcShadowSet = true; mesh.castShadow = false; mesh.receiveShadow = false;
    group.add(mesh); list.push({ mesh, x: c.x, z: c.z, r: rad, tris: P.length / 9 });
  });
  /** איפה הברבורים, הברווזים והצבים עכשיו (מצלמת הטלפון) — אותה נוסחה כמו בשיידר: [{ kind, x, y, z }] */
  function birds(x, z, r = 120) {
    const out = [], T = U.uTime.value; for (const s of swim) {
      const [ax, az, ar, aw] = s.a; if (Math.hypot(ax - x, az - z) > r) continue; let cx = 0, cz = 0;
      if (aw < 2.999) { const fr = aw % 1, w = 0.10 + 0.03 * ((aw * 7.3) % 1), tw = T * w, a = fr * 6.2832 + tw + (0.55 * Math.sin(tw * 2.3 + fr * 19)) / 2.3, rx = ar * (1 + 0.08 * Math.sin(a * 2 + aw * 9)); if (fr >= 0.55) { cx = Math.sin(a) * rx * 1.1; cz = Math.sin(a * 2) * rx * 0.6; } else { cx = Math.cos(a) * rx; cz = Math.sin(a) * rx * 1.25; } }
      out.push({ kind: s.kind, x: ax + cx, y: s.y + (s.kind === 'turtle' ? 0.12 : 0), z: az + cz });
    } return out;
  }
  return { group, mat, list, birds, frame(cx, cz, range) { for (let i = 0; i < list.length; i++) { const w = list[i]; w.mesh.visible = Math.hypot(w.x - cx, w.z - cz) < range + w.r; } } };
}
