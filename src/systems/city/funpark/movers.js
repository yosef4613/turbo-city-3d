// כל מה שזז בפארק (r8-park) — רשת אחת, קריאת ציור אחת. לכל קודקוד מספר "עצם" (aBone), ולכל עצם מטריצה בטקסטורה קטנה (4 טקסלים):
// הגאומטריה יושבת בכרטיס ולא נוגעים בה; בכל פריים עולות רק המטריצות (~8 ק"ב). עצם שלא משתמשים בו — מכווץ לנקודה.
// החומר: חזיתות העיר (leanFacade, רק הסוגים PLAIN / LAMP / GLOW) — אותו אור, אותם פנסים, ואורות צבעוניים שנדלקים בלילה.
import * as THREE from 'three';
import { Geo } from '../geo.js';
import { leanFacade } from '../materials.js';
import { quadIndexSteps } from './lean.js';

export const MAX_BONES = 160;
export const BONE_GLSL = `uniform highp sampler2D uBones;
mat4 fpBone(int b) { int i = b * 4; return mat4(texelFetch(uBones, ivec2(i, 0), 0), texelFetch(uBones, ivec2(i + 1, 0), 0), texelFetch(uBones, ivec2(i + 2, 0), 0), texelFetch(uBones, ivec2(i + 3, 0), 0)); }
`;
export function moverMaterial(tex) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.name = 'funpark-movers';
  const base = leanFacade([0, 9, 12]);
  m.onBeforeCompile = function (sh, r) {
    base.call(this, sh, r);
    sh.uniforms.uBones = { value: tex };
    sh.vertexShader = 'attribute float aBone;\n' + BONE_GLSL + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `mat4 bM = fpBone(int(aBone + 0.5));
vec3 objectNormal = mat3(bM) * normal;`)
      // aPar.y בחלקים של הגלגל: אי־זוגי — זכוכית; 2–3 — הדלת המזרחית, 4–5 — המערבית. כמה הדלת פתוחה — ב-w של העמודות (door)
      .replace('#include <begin_vertex>', `vec3 lp = position; if (aPar.x < 0.5 && aPar.y > 1.5) { float dO = aPar.y < 3.5 ? bM[0][3] : bM[1][3]; lp.z += dO * 1.5; lp.x += (aPar.y < 3.5 ? 0.1 : -0.1) * min(dO * 6.0, 1.0); }
vec3 transformed = (bM * vec4(lp, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vPar.x < 0.5 && mod(floor(vPar.y + 0.5), 2.0) > 0.5) { vec2 gp = mod(floor(gl_FragCoord.xy), 2.0); if (gp.x + gp.y > 0.5) discard; }');
  };
  m.customProgramCacheKey = () => 'tc3d-funpark-movers-2';
  return m;
}

export function createMovers() {
  let g = null, draws = [], count = 0, tris = 0; const bones = []; // bones[k] = [קודקוד ראשון, אחרון)
  // work — מה שהמתקנים כותבים; live — מה שבכרטיס. מחוץ לשער work מתחדש 4 פעמים בשנייה, ו-live הוא עקומה חלקה דרך ארבע התנוחות האחרונות (K)
  const W = MAX_BONES * 16, live = new Float32Array(W), work = new Float32Array(W), names = new Map(), K = [0, 1, 2, 3].map(() => new Float32Array(W)), act = new Int32Array(MAX_BONES * 15); const slow = new Int32Array(MAX_BONES * 15); let data = work, na = 0, ns = 0; // act — אילו מספרים בכלל משתנים בין התנוחות (תא בגלגל: רק המקום)
  const tex = new THREE.DataTexture(live, MAX_BONES * 4, 1, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.NoColorSpace; tex.needsUpdate = true;
  let mesh = null, dirty = false, full = 0, lean = 0;
  const E = new THREE.Matrix4(), S = new THREE.Vector3();
  const M = {
    tex, names, data: work,
    /** n עצמים בשם name; draw(g, i) מצייר כל אחד במרחב שלו (‎-Z קדימה, Y למעלה). מחזיר את מספר העצם הראשון */
    add(name, n, draw) {
      const first = count;
      if (first + n > MAX_BONES) throw new Error('funpark: יותר מדי חלקים נעים');
      draws.push([n, draw]); count += n; names.set(name, [first, n]); // הציור עצמו — ב-build, כשמתקרבים לפארק
      return first;
    },
    set(k, m4) { data.set(m4.elements, k * 16); dirty = true; },
    /** מסגרת של מסלול: r ימינה, u למעלה, t קדימה */
    frame(k, p, up = 0) {
      const o = k * 16;
      data[o] = p.rx; data[o + 1] = p.ry; data[o + 2] = p.rz; data[o + 3] = 0; data[o + 4] = p.ux; data[o + 5] = p.uy; data[o + 6] = p.uz; data[o + 7] = 0;
      data[o + 8] = -p.tx; data[o + 9] = -p.ty; data[o + 10] = -p.tz; data[o + 11] = 0; data[o + 12] = p.x + p.ux * up; data[o + 13] = p.y + p.uy * up; data[o + 14] = p.z + p.uz * up; data[o + 15] = 1; dirty = true;
    },
    /** עמידה רגילה: מקום, סיבוב סביב Y (כיוון h: 0 = צפון), גודל */
    stand(k, x, y, z, h = 0, s = 1) { E.makeRotationY(-h); if (s !== 1) E.scale(S.set(s, s, s)); E.setPosition(x, y, z); M.set(k, E); },
    /** דלתות של תא בגלגל: 0 סגור, 1 פתוח (מזרח, מערב) — אחרי stand */
    door(k, a, b) { data[k * 16 + 3] = a; data[k * 16 + 7] = b; dirty = true; },
    hide(k) { const o = k * 16; for (let i = 0; i < 16; i++) data[o + i] = 0; data[o + 13] = -50; data[o + 15] = 1; dirty = true; },
    hidden: (k) => data[k * 16] === 0 && data[k * 16 + 5] === 0 && data[k * 16 + 10] === 0,
    get: (k, m4) => m4.fromArray(work, k * 16),
    count: () => count, tris: () => tris,
    /** כל החלקים, חלק אחרי חלק (yield), ואז הרשת — finish. הבנאי משתחרר */
    *build(...end) {
      g = new Geo(4096); for (const [n, draw] of draws) { for (let i = 0; i < n; i++) { const a = g.count; draw(g, i); bones.push([a, g.count]); if (i % 4 === 3) yield; } yield; }
      draws = null; tris = g.count / 3; yield; yield* M.finish(...end); g = null; return mesh;
    },
    /** last — השם של החלקים שיושבים בסוף האינדקס, ו-trim(true) לא שולח אותם לכרטיס */
    *finish(center, radius, last) {
      const it = g.buildSteps(); let q = it.next(); while (!q.done) { yield; q = it.next(); }
      const geo = q.value, at = new Float32Array(g.count); yield;
      bones.forEach(([a, b], k) => at.fill(k, a, b));
      geo.setAttribute('aBone', new THREE.BufferAttribute(at, 1));
      const I = yield* quadIndexSteps(geo); yield; const [f, n] = names.get(last) || [0, 0], a = n ? bones[f][0] : 0, b = n ? bones[f + n - 1][1] : 0, J = new Uint32Array(I.length);
      J.set(I.subarray(0, a), 0); J.set(I.subarray(b), a); J.set(I.subarray(a, b), I.length - (b - a)); geo.setIndex(new THREE.BufferAttribute(J, 1)); full = I.length; lean = full - (b - a);
      geo.boundingSphere = new THREE.Sphere(center, radius); geo.boundingBox = new THREE.Box3().setFromCenterAndSize(center, new THREE.Vector3(radius * 2, radius * 2, radius * 2));
      mesh = new THREE.Mesh(geo, moverMaterial(tex)); mesh.name = 'funpark-movers'; mesh.matrixAutoUpdate = false;
      mesh.castShadow = false; mesh.receiveShadow = false; mesh.userData.tcShadowSet = true; mesh.userData.shadow = false;
      for (let k = bones.length; k < MAX_BONES; k++) M.hide(k);
      return mesh;
    },
    trim(on) { if (mesh) mesh.geometry.setDrawRange(0, on ? lean : full); },
    flush() { if (dirty) { live.set(work); tex.needsUpdate = true; dirty = false; } },
    /** תנוחה חדשה (אחרי ש-work התעדכן). snap — בלי מעבר. חלק שהופיע או נעלם קופץ ולא נמתח; חלק שעומד לא מחושב בין התנוחות */
    key(snap) {
      const q = K.shift(); K.push(q); q.set(work); if (snap) for (let i = 0; i < 3; i++) K[i].set(work); const [a, b, c, d] = K; na = ns = 0;
      for (let k = 0; k < MAX_BONES; k++) {
        const o = k * 16, y = o + 13;
        if (a[y] === -50 || b[y] === -50 || c[y] === -50 || d[y] === -50) { a.set(d.subarray(o, o + 16), o); b.set(d.subarray(o, o + 16), o); c.set(d.subarray(o, o + 16), o); }
        for (let i = o; i < o + 15; i++) if (Math.abs(a[i] - d[i]) + Math.abs(b[i] - d[i]) + Math.abs(c[i] - d[i]) > 1e-5) { if (Math.abs(b[i] - c[i]) < (i - o > 11 ? 0.9 : 0.1)) slow[ns++] = i; else act[na++] = i; } else live[i] = d[i];
        live[o + 15] = d[o + 15];
      }
    },
    /** אחרי key(true), key, key: התנוחה שלפני ההתחלה — שיקוף של מה שאחריה, כדי שהתנועה תמשיך באותה מהירות */
    lead() { const [a, b, c] = K; for (let i = 0; i < W; i++) if (b[i] !== c[i]) a[i] = 2 * b[i] - c[i]; },
    /** בין התנוחה השנייה לשלישית, u ‏0..1 (Catmull-Rom — עוקב גם אחרי הלולאה של רכבת ההרים) */
    blend(u, all) { // all=false — בלי מה שזז לאט: עד 3.6 מ' בשנייה, או סיבוב של עד 23 מעלות בשנייה. הוא מתחדש כל פריים שני
      const [a, b, c, d] = K, v = 1 - u, wa = -0.5 * u * v * v, wd = -0.5 * v * u * u, wb = 1 + u * u * (1.5 * u - 2.5), wc = 1 - wa - wb - wd;
      for (let n = 0; n < na; n++) { const i = act[n]; live[i] = wa * a[i] + wb * b[i] + wc * c[i] + wd * d[i]; }
      if (all) for (let n = 0; n < ns; n++) { const i = slow[n]; live[i] = wa * a[i] + wb * b[i] + wc * c[i] + wd * d[i]; }
      tex.needsUpdate = true; dirty = false;
    },
    /** כתיבה ישר למה שבכרטיס (הנורות של הגלגל — בכל פריים) */
    direct(fn) { data = live; fn(); data = work; },
    mesh: () => mesh,
  };
  return M;
}
