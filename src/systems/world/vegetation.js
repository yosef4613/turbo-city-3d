// הצמחייה: 11,128 העצים מ-props.trees (InstancedMesh לכל סוג ולכל רמת פירוט + billboard אחד לכל העצים הרחוקים),
// שיחים וקנים (נוצרים דטרמיניסטית בבלוקים של 128 מ' לפי המסכות), ודשא קרוב (בלוקים של 32 מ' סביב המצלמה).
// הכול נבנה בקוד. ה-billboard — "צילום" של העץ הקרוב לאטלס (render target) בזמן הטעינה, בלי קובצי תמונה.
// low (סבב 4): כל הצמחייה הקרובה (עצים מכל הסוגים, שיחים, קנים) — InstancedMesh אחד ב"שליפת קודקודים" (ראו pull),
// כך שבראשי: קריאה אחת לקרובים + אחת ל-billboard; בצל: קריאה אחת. רשת ריקה (count = 0) — מוסתרת (בלי קריאה ריקה).
import * as THREE from 'three';
import { heightAt, isWater } from '../../shared/terrain.js';
import { makeWedge, viewWedge } from '../../shared/view_wedge.js';
import { TREE_TYPES, buildTreeGeometries, buildBushGeometry, buildReedGeometry, buildGrassGeometry, createLeafAtlas } from './trees.js';

const MAP = 4000;
const hash = (a, b, s = 0) => {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(s | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// גוונים לכל סוג (מוכפלים בצבעי הקודקוד)
const TINT = { palm: [1, 1, 1], plane: [1, 1, 1], oak: [1, 1, 1], olive: [1, 1, 1], pine: [1, 1, 1], cypress: [1, 1, 1] };

// רמות האיכות: מרחקים במטרים ומכסות
const QUALITY = {
  // r4-fast2x: mid 800→500 — עץ של 8 מ' ב-500 מ' הוא ~10 פיקסלים, וה-billboard שלו "מצולם" מאותו עץ
  high: { near: 170, mid: 500, far: 3200, nearCap: 420, shrubR: 220, shrubCap: 3600, grassR: 70, grassCap: 9000 },
  medium: { near: 120, mid: 600, far: 2400, nearCap: 260, shrubR: 180, shrubCap: 2200, grassR: 45, grassCap: 4500 },
  // low (סבב 4, יעד 45 fps על HD 620): בלי רמת הביניים — אחרי העצים הקרובים (LOD0, עם צל) ישר ה-billboard
  // (קריאת ציור אחת לכל העצים הרחוקים); צל רק לעצים הקרובים (עד ~55 מ'), לא לשיחים
  low: { near: 55, mid: 0, far: 1500, nearCap: 90, shrubR: 100, shrubCap: 600, grassR: 0, grassCap: 0, lowShadow: true, pull: true },
};

// אטלס העלים: R = בהירות, G = כיסוי. alpha שלא "נמס" במיפמפים רחוקים
const LEAF_MAP = `
#ifdef USE_MAP
{ vec4 tcT = texture2D(map, vMapUv);
  diffuseColor.rgb *= tcT.r;
  diffuseColor.a *= tcT.g;
  vec2 tcSz = vec2(textureSize(map, 0)); vec2 dx = dFdx(vMapUv * tcSz), dy = dFdy(vMapUv * tcSz);
  diffuseColor.a *= 1.0 + max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))) * 0.25; }
#endif`;

// הרוח בקודקודים: sway — 0 בגזע → 1 בקצות (aSway, או ערך שנשלף); הפאזה לפי מקום המופע
const windGlsl = (sway) => `
#ifdef USE_INSTANCING
vec2 tcP = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
#else
vec2 tcP = vec2(0.0);
#endif
float tcPh = tcP.x * 0.13 + tcP.y * 0.17;
float tcW = ${sway} * uWind;
transformed.x += tcW * (sin(uTime * 1.6 + tcPh) * 0.7 + sin(uTime * 3.3 + tcPh * 1.7) * 0.3);
transformed.z += tcW * cos(uTime * 1.25 + tcPh) * 0.6;`;

// רוח בקודקודים (aSway) + פרמטר זמן
function windMaterial(opts, uniforms, atlas) {
  const m = new THREE.MeshLambertMaterial(Object.assign({}, opts, atlas ? { map: atlas, alphaTest: 0.5 } : {}));
  m.customProgramCacheKey = () => 'tc-veg-wind';
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', LEAF_MAP);
    sh.uniforms.uTime = uniforms.uTime;
    sh.uniforms.uWind = uniforms.uWind;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSway;\nuniform float uTime;\nuniform float uWind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + windGlsl('aSway'));
    // בלי היפוך הנורמל בצד האחורי (עלים דו־צדדיים מוארים כמו הצד הקדמי)
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  return m;
}

// "שליפת קודקודים" (low, סבב 4): הקודקוד נשלף מטקסטורת הנתונים uVtx — שורה aRow (חתיכה של PC קודקודים),
// 3 טקסלים לקודקוד: (מקום, aSway) · (נורמל, u) · (צבע, v). כך עצים מכל הסוגים ושיחים — באותה קריאת ציור
const PULL_DECL = 'attribute float aRow;\nuniform highp sampler2D uVtx;';
const PULL_FETCH = `int tcI = gl_VertexID * 3; int tcRw = int(aRow + 0.5);
vec4 tcV0 = texelFetch(uVtx, ivec2(tcI, tcRw), 0);
vec4 tcV1 = texelFetch(uVtx, ivec2(tcI + 1, tcRw), 0);
vec4 tcV2 = texelFetch(uVtx, ivec2(tcI + 2, tcRw), 0);
vec2 tcUv = vec2(tcV1.w, tcV2.w);`;
// אותו מראה כמו windMaterial (עלים, רוח, נורמל דו־צדדי); הצבע: צבע הקודקוד × צבע המופע
function pullMaterial(uniforms, vtx, atlas) {
  const m = new THREE.MeshLambertMaterial(Object.assign({ side: THREE.DoubleSide }, atlas ? { map: atlas, alphaTest: 0.5 } : {}));
  m.customProgramCacheKey = () => 'tc-veg-pull';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uniforms.uTime;
    sh.uniforms.uWind = uniforms.uWind;
    sh.uniforms.uVtx = vtx;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + PULL_DECL + '\nuniform float uTime;\nuniform float uWind;')
      .replace('#include <uv_vertex>', PULL_FETCH + '\n#ifdef USE_MAP\nvMapUv = tcUv;\n#endif')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= tcV2.rgb;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = tcV1.xyz;')
      .replace('#include <begin_vertex>', 'vec3 transformed = tcV0.xyz;' + windGlsl('tcV0.w'));
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <map_fragment>', LEAF_MAP)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  return m;
}
// חומר העומק (הצל) לשליפה — כמו חומר העומק של העצים (בלי רוח); three מעתיק אליו map/alphaMap/alphaTest מהחומר הראשי
function pullDepthMaterial(vtx, atlas) {
  const m = new THREE.MeshDepthMaterial(Object.assign({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }, atlas ? { alphaMap: atlas, alphaTest: 0.5 } : {}));
  m.customProgramCacheKey = () => 'tc-veg-pull-depth';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uVtx = vtx;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + PULL_DECL)
      .replace('#include <uv_vertex>', PULL_FETCH + '\n#ifdef USE_MAP\nvMapUv = tcUv;\n#endif\n#ifdef USE_ALPHAMAP\nvAlphaMapUv = tcUv;\n#endif')
      .replace('#include <begin_vertex>', 'vec3 transformed = tcV0.xyz;');
  };
  return m;
}

// חומר ה-billboard: פונה למצלמה סביב הציר האנכי, נורמל כלפי מעלה, alpha-test שלא "נמס" במרחק
// uTilt (סבב 4, low): 1 — המישור גם נוטה לעבר המצלמה (מבט מלמעלה: לא "פס דק"); 0 — רק סביב הציר האנכי
function billboardMaterial(atlas, cols, rows, uTilt) {
  const m = new THREE.MeshLambertMaterial({ map: atlas, alphaTest: 0.5, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => 'tc-veg-bill';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTilt = uTilt;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float aCell;\nuniform float uTilt;`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_MAP
vMapUv = vec2((mod(aCell, ${cols}.0) + uv.x) / ${cols}.0, (floor(aCell / ${cols}.0) + uv.y) / ${rows}.0);
#endif`)
      .replace('#include <project_vertex>', `
vec4 tcC = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
float tcS = length(instanceMatrix[0].xyz);
vec3 tcTo = cameraPosition - tcC.xyz; tcTo.y = 0.0; tcTo = normalize(tcTo + vec3(1e-5, 0.0, 0.0));
vec3 tcR = vec3(tcTo.z, 0.0, -tcTo.x);
vec3 tcF = normalize(cameraPosition - tcC.xyz - vec3(0.0, 0.4 * tcS, 0.0));
vec3 tcU = normalize(mix(vec3(0.0, 1.0, 0.0), cross(tcF, tcR), uTilt * 0.8));
vec3 tcWp = tcC.xyz + tcR * position.x * tcS + tcU * position.y * tcS + tcTo * 0.5 * tcS * 0.3;
vec4 mvPosition = viewMatrix * vec4(tcWp, 1.0);
gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', `
#ifdef USE_MAP
{ vec2 tcSz = vec2(textureSize(map, 0)); vec2 dx = dFdx(vMapUv * tcSz), dy = dFdy(vMapUv * tcSz);
  float lod = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
  diffuseColor.a *= 1.0 + lod * 0.3; }
#endif
#include <alphatest_fragment>`);
  };
  return m;
}

export function createVegetation({ world, masks, renderer, quality = 'high' }) {
  const group = new THREE.Group();
  group.name = 'world-vegetation';
  const uniforms = { uTime: { value: 0 }, uWind: { value: 0.06 }, uTilt: { value: 0 } };
  let Q = QUALITY[quality] || QUALITY.high;

  // ---------- העצים ----------
  const geos = buildTreeGeometries();
  const trees = (world && world.props && Array.isArray(world.props.trees)) ? world.props.trees : [];
  const NT = trees.length;
  const tType = new Uint8Array(NT), tPos = new Float32Array(NT * 3), tMat = new Float32Array(NT * 16), tBill = new Float32Array(NT * 16), tCol = new Float32Array(NT * 3);
  const typeCount = new Array(TREE_TYPES.length).fill(0);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const cTmp = new THREE.Color();
  for (let i = 0; i < NT; i++) {
    const [x, z, type] = trees[i];
    let t = TREE_TYPES.indexOf(type);
    if (t < 0) t = 2;
    tType[i] = t; typeCount[t]++;
    const y = heightAt(x, z) - 0.05;
    tPos[i * 3] = x; tPos[i * 3 + 1] = y; tPos[i * 3 + 2] = z;
    const r0 = hash(i, 11), r1 = hash(i, 23), r2 = hash(i, 37);
    const s = type === 'palm' ? 0.88 + r0 * 0.3 : type === 'cypress' ? 0.75 + r0 * 0.5 : 0.75 + r0 * 0.5;
    q.setFromAxisAngle(up, r1 * Math.PI * 2);
    m4.compose(pv.set(x, y, z), q, sv.set(s, s * (0.92 + r2 * 0.16), s));
    m4.toArray(tMat, i * 16);
    const g = geos[TREE_TYPES[t]];
    const S = Math.max(g.R * 2, g.H) * 1.04 * s;
    m4.makeScale(S, S, S).setPosition(x, y, z);
    m4.toArray(tBill, i * 16);
    // גוון: מעט שונות בבהירות ובחום
    const tint = TINT[TREE_TYPES[t]];
    const br = 0.86 + r2 * 0.26, warm = (r0 - 0.5) * 0.08;
    cTmp.setRGB(tint[0] * br * (1 + warm), tint[1] * br, tint[2] * br * (1 - warm));
    tCol[i * 3] = cTmp.r; tCol[i * 3 + 1] = cTmp.g; tCol[i * 3 + 2] = cTmp.b;
  }
  // עצים בשטח בלי צמחייה (masks.keptOut: שדה התעופה של city, מגרש הבית — סבב 4): נשארים בנתונים (count), אבל
  // המקום שלהם "רחוק מאוד" — אף פעם לא בטווח (בלי ענף נוסף בלולאות הרענון), וגם לא ב-treesNear
  let removed = 0;
  if (masks && masks.keptOut) for (let i = 0; i < NT; i++) {
    if (!masks.keptOut(tPos[i * 3], tPos[i * 3 + 2], 2.5)) continue;
    tPos[i * 3] = 1e7; tPos[i * 3 + 2] = 1e7;
    removed++;
  }
  const leaf = createLeafAtlas();
  const treeMat = windMaterial({ vertexColors: true, side: THREE.DoubleSide }, uniforms, leaf);
  treeMat.name = 'world-trees';
  const depthMat = leaf ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: leaf, alphaTest: 0.5, side: THREE.DoubleSide }) : null;
  const mk = (geo, cap, mat, shadow) => {
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, cap));
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.setColorAt(0, new THREE.Color(1, 1, 1));
    im.instanceColor.setUsage(THREE.DynamicDrawUsage);
    im.count = 0;
    im.castShadow = shadow; im.receiveShadow = true;
    if (shadow && depthMat) im.customDepthMaterial = depthMat;
    im.frustumCulled = false; // הגבולות משתנים בכל רענון; הסינון — לפי מרחק
    im.userData.tcShadowSet = true; // ההחלטה על הצל — שלנו, ב-applyShadows (אחרת render/shadows.js מדליק castShadow לכל רשת מוארת)
    im.renderOrder = -1; // לפני השטח: מה שמאחורי העצים לא מוצל
    group.add(im);
    return im;
  };
  const near = [], mid = [];
  TREE_TYPES.forEach((t, k) => {
    near.push(mk(geos[t].lod0, Math.min(typeCount[k], 1200), treeMat, true));
    mid.push(mk(geos[t].lod1, typeCount[k], treeMat, true));
    near[k].name = 'tree-near-' + t; mid[k].name = 'tree-mid-' + t;
    // צללים (סבב 3): עצים קרובים — רק בשכבות הקרובות; רחוקים — לא בשכבה הקרובה ביותר ולא מעבר ל-450 מ'
    near[k].userData.shadowMaxDist = 200;
    mid[k].userData.shadowMinDist = 90; mid[k].userData.shadowMaxDist = 450;
  });

  // ---------- האטלס ל-billboard ----------
  const COLS = 4, ROWS = 2, CELL = 256;
  let bill = null, atlas = null;
  if (renderer) {
    try {
      atlas = new THREE.WebGLRenderTarget(COLS * CELL, ROWS * CELL, { generateMipmaps: true, minFilter: THREE.LinearMipmapNearestFilter, magFilter: THREE.LinearFilter });
      const sc = new THREE.Scene();
      const bake = new THREE.MeshBasicMaterial(Object.assign({ vertexColors: true, side: THREE.DoubleSide }, leaf ? { map: leaf, alphaTest: 0.5 } : {}));
      bake.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', LEAF_MAP); };
      const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -50, 50);
      const prevRT = renderer.getRenderTarget(), prevAuto = renderer.autoClear, prevCol = new THREE.Color(), prevAlpha = renderer.getClearAlpha();
      renderer.getClearColor(prevCol);
      renderer.autoClear = true;
      renderer.setClearColor(0x3d5a30, 0);
      TREE_TYPES.forEach((t, k) => {
        const g = geos[t];
        const S = Math.max(g.R * 2, g.H) * 1.04;
        const mesh = new THREE.Mesh(g.lod0, bake);
        // מבט מהצד, מעט מלמעלה
        sc.add(mesh);
        cam.left = -S / 2; cam.right = S / 2; cam.bottom = 0; cam.top = S;
        cam.position.set(0, S * 0.08, 20); cam.lookAt(0, S * 0.08, 0);
        cam.updateProjectionMatrix();
        const cx = k % COLS, cy = Math.floor(k / COLS);
        atlas.viewport.set(cx * CELL, cy * CELL, CELL, CELL);
        atlas.scissor.set(cx * CELL, cy * CELL, CELL, CELL);
        atlas.scissorTest = true;
        renderer.setRenderTarget(atlas);
        renderer.render(sc, cam);
        sc.remove(mesh);
      });
      atlas.scissorTest = false;
      atlas.viewport.set(0, 0, COLS * CELL, ROWS * CELL);
      renderer.setRenderTarget(prevRT);
      renderer.setClearColor(prevCol, prevAlpha);
      renderer.autoClear = prevAuto;
      bake.dispose();
      // הקוד: מישור 1×1, תחתית ב-0
      const bg = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
      const cell = new THREE.InstancedBufferAttribute(new Float32Array(NT), 1);
      cell.setUsage(THREE.DynamicDrawUsage);
      bg.setAttribute('aCell', cell);
      const bm = billboardMaterial(atlas.texture, COLS, ROWS, uniforms.uTilt);
      bm.name = 'world-trees-far';
      bill = new THREE.InstancedMesh(bg, bm, Math.max(1, NT));
      bill.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      bill.setColorAt(0, new THREE.Color(1, 1, 1));
      bill.instanceColor.setUsage(THREE.DynamicDrawUsage);
      // castShadow/receiveShadow = true: כך היה בפועל (render/shadows.js הדליק אותו); עכשיו ההחלטה שלנו — ב-low בלי צל
      bill.count = 0; bill.frustumCulled = false; bill.castShadow = true; bill.receiveShadow = true;
      bill.userData.tcShadowSet = true;
      bill.name = 'tree-far';
      bill.userData.shadowMinDist = 400; // r4-fast2x: רק בשכבת הצל הרחוקה (מצויר מ-500 מ'; קודם נכנס כולו לשלוש המפות)
      group.add(bill);
    } catch (e) {
      bill = null;
    }
  }

  // ---------- שיחים וקנים ----------
  const bushMat = treeMat;
  const bushGeo = buildBushGeometry(), reedGeo = buildReedGeometry(), grassGeo = buildGrassGeometry();
  const bushes = mk(bushGeo, QUALITY.high.shrubCap, bushMat, true); bushes.name = 'shrubs';
  bushes.userData.shadowMaxDist = 45; // שיחים — צל רק קרוב
  const reeds = mk(reedGeo, Math.round(QUALITY.high.shrubCap / 2), bushMat, false); reeds.name = 'reeds'; reeds.userData.shadowMaxDist = 45;
  const grass = mk(grassGeo, QUALITY.high.grassCap, bushMat, false); grass.name = 'grass'; grass.userData.shadowMaxDist = 45;

  // ---------- low: כל הצמחייה הקרובה בקריאת ציור אחת (שליפת קודקודים) ----------
  // הגאומטריות (LOD0 של 6 העצים, שיח, קנים, דשא) בטקסטורת נתונים אחת (RGBA32F), מחולקות לחתיכות של PC קודקודים —
  // שורה לכל חתיכה. מופע = חתיכה: המטריצה והצבע של העץ/השיח + מספר השורה (aRow). קודקודי ריפוד — אפס (משולש
  // מנוון). העצים ראשונים ואחריהם השיחים/הקנים/הדשא: במעבר הצל — רק העצים (count זמני ב-onBeforeShadow).
  // ‏BatchedMesh לא מתאים: ב-ANGLE/D3D11 ה-multi-draw שלו הוא קריאה לכל מופע.
  const PC = 114; // שיח = חתיכה אחת בדיוק; עץ — 7–13 חתיכות (ריפוד ממוצע ~7%)
  const pullKinds = TREE_TYPES.map((t) => geos[t].lod0).concat([bushGeo, reedGeo, grassGeo]);
  const NTY0 = TREE_TYPES.length, K_BUSH = NTY0, K_REED = NTY0 + 1, K_GRASS = NTY0 + 2;
  const kRow = new Int32Array(pullKinds.length), kN = new Int32Array(pullKinds.length);
  let pullRows = 0, maxTreeN = 0;
  pullKinds.forEach((g, k) => {
    kRow[k] = pullRows; kN[k] = Math.ceil(g.attributes.position.count / PC); pullRows += kN[k];
    if (k < NTY0) maxTreeN = Math.max(maxTreeN, kN[k]);
  });
  const VW = PC * 3, vdat = new Float32Array(VW * pullRows * 4);
  pullKinds.forEach((g, k) => {
    const a = g.attributes, P = a.position.array, Nn = a.normal.array, Cc = a.color.array, U = a.uv.array, Sw = a.aSway.array;
    for (let v = 0; v < a.position.count; v++) {
      const o = ((kRow[k] + Math.floor(v / PC)) * VW + (v % PC) * 3) * 4;
      vdat[o] = P[v * 3]; vdat[o + 1] = P[v * 3 + 1]; vdat[o + 2] = P[v * 3 + 2]; vdat[o + 3] = Sw[v];
      vdat[o + 4] = Nn[v * 3]; vdat[o + 5] = Nn[v * 3 + 1]; vdat[o + 6] = Nn[v * 3 + 2]; vdat[o + 7] = U[v * 2];
      vdat[o + 8] = Cc[v * 3]; vdat[o + 9] = Cc[v * 3 + 1]; vdat[o + 10] = Cc[v * 3 + 2]; vdat[o + 11] = U[v * 2 + 1];
    }
  });
  const vtex = new THREE.DataTexture(vdat, VW, pullRows, THREE.RGBAFormat, THREE.FloatType);
  vtex.needsUpdate = true;
  const vtxU = { value: vtex };
  const PT_CAP = QUALITY.low.nearCap * maxTreeN; // חתיכות העצים
  const PULL_CAP = PT_CAP + QUALITY.low.shrubCap + Math.round(QUALITY.low.shrubCap / 2) + QUALITY.low.grassCap;
  const pullMat = pullMaterial(uniforms, vtxU, leaf);
  pullMat.name = 'world-veg-near';
  const pullDepth = pullDepthMaterial(vtxU, leaf);
  const pgeo = new THREE.BufferGeometry();
  // position — רק מספר הקודקודים לקריאה; normal — כדי ש-three לא יעבור להצללה שטוחה (בלי vNormal). שניהם לא נקראים בשיידר
  pgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PC * 3), 3));
  pgeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(PC * 3), 3));
  const rowAttr = new THREE.InstancedBufferAttribute(new Float32Array(PULL_CAP), 1);
  rowAttr.setUsage(THREE.DynamicDrawUsage);
  pgeo.setAttribute('aRow', rowAttr);
  const pull = new THREE.InstancedMesh(pgeo, pullMat, PULL_CAP);
  pull.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  pull.setColorAt(0, new THREE.Color(1, 1, 1));
  pull.instanceColor.setUsage(THREE.DynamicDrawUsage);
  pull.count = 0; pull.visible = false;
  pull.castShadow = true; pull.receiveShadow = true;
  pull.customDepthMaterial = pullDepth;
  pull.frustumCulled = false;
  pull.userData.tcShadowSet = true;
  pull.userData.shadowMaxDist = 200;
  pull.renderOrder = -1;
  pull.name = 'veg-near';
  let pullTrees = 0, pullAll = 0; // חתיכות העצים / כל המופעים
  pull.onBeforeShadow = () => { pull.count = pullTrees; };
  pull.onAfterShadow = () => { pull.count = pullAll; };
  group.add(pull);

  // r4-low: הרשת הקרובה מקיפה את המצלמה, ושני שלישים ממנה מאחוריה — וצוירו במלואם. הרשימה המלאה נבנית ל-src (בזיכרון),
  // ול-GPU עולה רק מה שבטריז הראייה (viewFill): שיחים וקנים שבתוכו, ועצים שהם — או הצל שלהם — נוגעים בו (העצים הם גם
  // מטילי הצל). הסינון עם מרווח של VIEW_TURN מעלות ו-VIEW_PAD מ', ומתחדש לפני שהמצלמה או האור עוברים אותו: אותה תמונה.
  const VIEW_TURN = 14 * Math.PI / 180, VIEW_PAD = 8, LIGHT_COS = Math.cos(2 * Math.PI / 180);
  const src = {
    instanceMatrix: { array: new Float32Array(PULL_CAP * 16), count: PULL_CAP }, instanceColor: { array: new Float32Array(PULL_CAP * 3) },
    geometry: { attributes: { aRow: { array: new Float32Array(PULL_CAP) } } }, trees: 0, all: 0,
  };
  const VW0 = makeWedge(), VF = { on: false, fx: 0, fz: 0, half: 0, lx: 0, ly: 1, lz: 0, far: 0, cosP: 1 };
  // הצורך בסינון מחדש: המצלמה הסתובבה / נפתחה יותר ממחצית המרווח, או שהאור זז (תזוזה — ב-refresh, כל 6 מ')
  const dbg = { full: false }; // לבדיקה (tests/perf/gpu/low_check.mjs): הכול, בלי סינון
  group.userData.view = dbg;
  function viewStale(camera, light) {
    if (dbg.full) camera = null;
    const ok = !!camera && viewWedge(camera, VW0) && VW0.half + VIEW_TURN < 1.5;
    if (ok !== VF.on) return true;
    if (light && light.x * VF.lx + light.y * VF.ly + light.z * VF.lz < LIGHT_COS) return true;
    if (ok && (Math.abs(camera.far - VF.far) > 45 || Math.abs(VW0.cosP - VF.cosP) > 0.02)) return true;
    return ok && (VW0.fx * VF.fx + VW0.fz * VF.fz < Math.cos(VIEW_TURN * 0.6) || VW0.half > VF.half + VIEW_TURN * 0.35);
  }
  function viewFill(camera, light) {
    if (dbg.full) camera = null;
    const on = !!camera && viewWedge(camera, VW0) && VW0.half + VIEW_TURN < 1.5;
    VF.on = on; VF.fx = VW0.fx; VF.fz = VW0.fz; VF.half = VW0.half; VF.cosP = VW0.cosP;
    if (light) { VF.lx = light.x; VF.ly = light.y; VF.lz = light.z; }
    const sh = Math.sin(VW0.half + VIEW_TURN), ch = Math.cos(VW0.half + VIEW_TURN), fx = VW0.fx, fz = VW0.fz;
    const px = camera ? camera.matrixWorld.elements[12] : 0, pz = camera ? camera.matrixWorld.elements[14] : 0;
    // הצל של עץ בגובה עד 14 מ': מהגזע לכיוון ההפוך לאור, עד סוף טווח הצל של low (הרחבה: האור נמוך ב-3°)
    const ll = light ? Math.hypot(light.x, light.z) : 0, el = light ? Math.atan2(light.y, ll) - 0.05 : 0;
    const L = ll > 1e-3 ? Math.min(160, 14 / Math.tan(Math.max(0.05, el))) : 0, sx = L ? -light.x / ll * L : 0, sz = L ? -light.z / ll * L : 0;
    const sm = src.instanceMatrix.array, sc = src.instanceColor.array, sr = src.geometry.attributes.aRow.array;
    const dm = pull.instanceMatrix.array, dc = pull.instanceColor.array, dr = rowAttr.array;
    let n = 0, trees = 0;
    for (let i = 0; i < src.all; i++) {
      const o = i * 16;
      if (on) {
        const x = sm[o + 12] - px, z = sm[o + 14] - pz;
        const f = x * fx + z * fz, s = z * fx - x * fz;
        const a = s * ch - f * sh, b = -s * ch - f * sh; // המרחק מחוץ לכל אחת משתי הדפנות
        if (i < src.trees) {
          const f2 = sx * fx + sz * fz, s2 = sz * fx - sx * fz, R = VIEW_PAD + 10;
          if ((a > R && a + s2 * ch - f2 * sh > R) || (b > R && b - s2 * ch - f2 * sh > R)) continue;
        } else if (a > VIEW_PAD + 3 || b > VIEW_PAD + 3) continue;
      }
      const d = n * 16;
      for (let e = 0; e < 16; e++) dm[d + e] = sm[o + e];
      dc[n * 3] = sc[i * 3]; dc[n * 3 + 1] = sc[i * 3 + 1]; dc[n * 3 + 2] = sc[i * 3 + 2];
      dr[n] = sr[i];
      n++;
      if (i < src.trees) trees = n;
    }
    pullTrees = trees; pullAll = n;
    commit(pull, n, rowAttr);
    pull.castShadow = trees > 0;
    if (bill && Q.pull) { VF.far = camera ? camera.far : 0; stats.far = toBill(on, camera); commit(bill, stats.far, bill.geometry.attributes.aCell); }
  }

  const SB = 128, GB = 32;
  const shrubBlocks = new Map(), grassBlocks = new Map();
  const C = {
    maquis: [[0.40, 0.48, 0.27], [0.45, 0.52, 0.30], [0.53, 0.55, 0.34], [0.36, 0.45, 0.25]],
    garden: [[0.36, 0.55, 0.27], [0.42, 0.60, 0.30], [0.33, 0.50, 0.24]],
    flower: [[0.76, 0.19, 0.49], [0.9, 0.56, 0.69], [0.93, 0.9, 0.88], [0.86, 0.36, 0.3]],
    reed: [[0.55, 0.6, 0.36], [0.62, 0.62, 0.4]],
    dune: [[0.76, 0.72, 0.5]],
  };
  const lin = (c) => cTmp.setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
  function genShrubBlock(bx, bz) {
    const out = [];
    const STEP = 7;
    for (let j = 0; j < SB / STEP; j++) for (let i = 0; i < SB / STEP; i++) {
      const gi = bx * 64 + i, gj = bz * 64 + j;
      const x = bx * SB + (i + hash(gi, gj, 1)) * STEP, z = bz * SB + (j + hash(gi, gj, 2)) * STEP;
      if (x < 2 || z < 2 || x > MAP - 2 || z > MAP - 2) continue;
      const r = hash(gi, gj, 3);
      if (r > 0.6) continue; // מקסימום
      if (!masks) continue;
      if (masks.occupied(x, z, 1.6)) continue;
      if (isWater(x, z)) continue;
      const sand = masks.at(masks.sand, x, z), lawn = masks.at(masks.lawn, x, z);
      const dry = masks.dryness(x, z), riv = masks.river(x, z), st = masks.style(x, z);
      let p = 0, kind = 0, pal = C.maquis, size = 1;
      const h = heightAt(x, z);
      if (riv > 0.25 && h < 2.6) { p = 0.55; kind = 1; pal = C.reed; size = 1.0; }
      else if (sand > 0.5 || (masks.coast(x, z) > 0.55 && h < 2.2)) { p = 0.06; kind = 1; pal = C.dune; size = 0.5; }
      else if (lawn > 0.5) { p = 0.08; pal = hash(gi, gj, 9) < 0.35 ? C.flower : C.garden; size = 0.9; }
      else if (st[1] > 0.5) { p = 0.015; }
      else { p = 0.02 + 0.5 * smooth(0.45, 0.92, dry); pal = dry > 0.5 ? C.maquis : C.garden; size = 0.8 + dry * 0.8; }
      if (r > p) continue;
      const gx = heightAt(x + 2, z) - h, gz = heightAt(x, z + 2) - h;
      const sl = Math.hypot(gx, gz) / 2;
      if (sl > 0.9) continue;
      const c = pal[Math.floor(hash(gi, gj, 5) * pal.length)];
      lin(c);
      const f = 0.85 + hash(gi, gj, 6) * 0.3;
      const s = size * (0.6 + hash(gi, gj, 7) * 0.9);
      out.push(x, h - 0.1, z, s, hash(gi, gj, 8) * 6.283, cTmp.r * f, cTmp.g * f, cTmp.b * f, kind);
    }
    return new Float32Array(out);
  }
  function genGrassBlock(bx, bz) {
    const out = [];
    const STEP = 1.7, N = Math.round(GB / STEP);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const gi = bx * 64 + i, gj = bz * 64 + j;
      const x = bx * GB + (i + hash(gi, gj, 11)) * STEP, z = bz * GB + (j + hash(gi, gj, 12)) * STEP;
      if (!masks || x < 1 || z < 1 || x > MAP - 1 || z > MAP - 1) continue;
      const r = hash(gi, gj, 13);
      const lawn = masks.at(masks.lawn, x, z);
      const dry = masks.dryness(x, z), st = masks.style(x, z);
      let p = lawn > 0.5 ? 0.85 : st[1] > 0.5 ? 0.25 : 0.55 - dry * 0.25;
      if (masks.at(masks.sand, x, z) > 0.3 || masks.coast(x, z) > 0.6) p = 0;
      if (r > p) continue;
      if (masks.occupied(x, z, 0.8)) continue;
      const h = heightAt(x, z);
      if (h < 0.4) continue;
      const g = lawn > 0.5 ? [0.38, 0.6, 0.25] : dry > 0.55 ? [0.68, 0.62, 0.38] : [0.45, 0.58, 0.3];
      lin(g);
      const f = 0.8 + hash(gi, gj, 15) * 0.4;
      out.push(x, h, z, 0.7 + hash(gi, gj, 14) * 0.8, hash(gi, gj, 16) * 6.283, cTmp.r * f, cTmp.g * f, cTmp.b * f, 0);
    }
    return new Float32Array(out);
  }

  // הצל לפי האיכות: ב-low — רק הקרובים; בשאר — כמו שנבנו
  // בפועל עד סבב 4 render/shadows.js הדליק castShadow לכל רשת מוארת בלי tcShadowSet — כלומר לכל הצמחייה
  // (גם קנים, דשא וה-billboard). ב-medium/high נשאר כך בדיוק; ב-low — רק העצים הקרובים
  const castBase = [];
  group.traverse((o) => { if (o.isInstancedMesh) castBase.push(o); });
  function applyShadows() {
    for (const o of castBase) o.castShadow = !Q.lowShadow || near.includes(o) || o === pull;
    uniforms.uTilt.value = Q.lowShadow ? 1 : 0;
  }
  applyShadows();

  // ---------- הרענון לפי המצלמה ----------
  const last = new THREE.Vector3(1e9, 0, 1e9);
  let lastQ = '';
  // מערכים קבועים — בלי הקצאות ברענון (סבב 4)
  const NTY = TREE_TYPES.length;
  const nc = new Int32Array(NTY), mc = new Int32Array(NTY);
  const sList = [], bushL = [], reedL = [], gl = [];
  let sortX = 0, sortZ = 0;
  const byDist = (p, q2) => (Math.hypot(p[0] - sortX, p[2] - sortZ) || 0) - (Math.hypot(q2[0] - sortX, q2[2] - sortZ) || 0);
  // רשת ריקה — מוסתרת: בלי קריאת ציור ריקה (החלפת תוכנית ומדים בלי ציור), גם במעבר הצל (סבב 4)
  // extra — מאפיין מופע נוסף לעדכון (aRow של pull, aCell של ה-billboard)
  const commit = (im, n, extra = null) => {
    im.count = n;
    im.visible = n > 0;
    if (!n) return;
    im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, n * 16); im.instanceMatrix.needsUpdate = true;
    im.instanceColor.clearUpdateRanges(); im.instanceColor.addUpdateRange(0, n * 3); im.instanceColor.needsUpdate = true;
    if (extra) { extra.clearUpdateRanges(); extra.addUpdateRange(0, n); extra.needsUpdate = true; }
  };
  const stats = { near: 0, mid: 0, far: 0, shrubs: 0, reeds: 0, grass: 0, pendingShrub: 0, pendingGrass: 0, removed };
  // list: [blockArr...]; מעתיק מופעים ברדיוס מהמקום n0 ועד cap (לא כולל), ומחזיר את הסוף. row ≥ 0 — שורת השליפה (pull)
  function fillAt(im, n0, list, cap, maxR2, cx, cz, row = -1) {
    let n = n0;
    cap = Math.min(cap, im.instanceMatrix.count);
    const arr = im.instanceMatrix.array, carr = im.instanceColor.array, rw = row >= 0 ? im.geometry.attributes.aRow.array : null;
    for (let li = 0; li < list.length; li++) {
      const a = list[li];
      for (let k = 0; k < a.length && n < cap; k += 9) {
        const dx = a[k] - cx, dz = a[k + 2] - cz;
        if (dx * dx + dz * dz > maxR2) continue;
        const s = a[k + 3], ro = a[k + 4], c = Math.cos(ro) * s, sn = Math.sin(ro) * s, o = n * 16;
        arr[o] = c; arr[o + 1] = 0; arr[o + 2] = -sn; arr[o + 3] = 0;
        arr[o + 4] = 0; arr[o + 5] = s; arr[o + 6] = 0; arr[o + 7] = 0;
        arr[o + 8] = sn; arr[o + 9] = 0; arr[o + 10] = c; arr[o + 11] = 0;
        arr[o + 12] = a[k]; arr[o + 13] = a[k + 1]; arr[o + 14] = a[k + 2]; arr[o + 15] = 1;
        carr[n * 3] = a[k + 5]; carr[n * 3 + 1] = a[k + 6]; carr[n * 3 + 2] = a[k + 7];
        if (rw) rw[n] = row;
        n++;
      }
    }
    return n;
  }
  function fill(im, list, cap, maxR2, cx, cz) {
    const n = fillAt(im, 0, list, cap, maxR2, cx, cz);
    commit(im, n);
    return n;
  }

  // ---------- סיווג העצים (סבב 4) ----------
  // לולאות קטנות ויציבות: בלולאות על כל 11,128 העצים כל ההשוואות רצות בכל איטרציה (בלי ענף נדיר) — V8 ממטב
  // אותן (OSR) עם משוב מלא כבר ברענון הראשון. ענף שלא רץ לפני המיטוב ("Insufficient type feedback") גרם
  // ל-deopt חוזר בכל רענון — והלולאה רצה במפרש, עם מספר עשרוני "מאוגרף" (הקצאה) לכל חישוב.
  // tCat: 3 קרוב · 2 בינוני · 1 billboard · 0 מחוץ לטווח. nearL/midL — רשימות האינדקסים (בלי ענף: כותבים תמיד, מקדמים לפי התנאי)
  const tCat = new Uint8Array(NT), nearL = new Int32Array(NT), midL = new Int32Array(NT);
  let nNear = 0, nMid = 0, pullN = 0;
  function countNear(cx, cy, cz, r2) {
    let cnt = 0;
    for (let i = 0; i < NT; i++) {
      const dx = tPos[i * 3] - cx, dy = tPos[i * 3 + 1] - cy, dz = tPos[i * 3 + 2] - cz;
      cnt += dx * dx + dy * dy + dz * dz < r2 ? 1 : 0;
    }
    return cnt;
  }
  function classify(cx, cy, cz, n2, m2, f2) {
    let nn = 0, nm = 0;
    for (let i = 0; i < NT; i++) {
      const dx = tPos[i * 3] - cx, dy = tPos[i * 3 + 1] - cy, dz = tPos[i * 3 + 2] - cz;
      const d2 = dx * dx + dy * dy + dz * dz;
      const a = d2 < n2, b = d2 < m2, f = d2 < f2;
      const c = a ? 3 : b ? 2 : f ? 1 : 0;
      tCat[i] = c;
      nearL[nn] = i; nn += c === 3 ? 1 : 0;
      midL[nm] = i; nm += c === 2 ? 1 : 0;
    }
    nNear = nn; nMid = nm;
  }
  // low: עץ קרוב = kN[t] מופעים (חתיכות) ב-pull עם אותה מטריצה וצבע; בלי מקום (לא אמור לקרות) — ל-billboard
  function nearToPull(nn) {
    const pm = src.instanceMatrix.array, pcl = src.instanceColor.array, prw = src.geometry.attributes.aRow.array;
    let pn = 0, pt = 0;
    for (let j = 0; j < nn; j++) {
      const i = nearL[j], t = tType[i], kn = kN[t];
      if (pn + kn > PT_CAP) { tCat[i] = 1; continue; }
      for (let c = 0, r = kRow[t]; c < kn; c++, pn++) {
        for (let e = 0, o = pn * 16, src = i * 16; e < 16; e++) pm[o + e] = tMat[src + e];
        pcl[pn * 3] = tCol[i * 3]; pcl[pn * 3 + 1] = tCol[i * 3 + 1]; pcl[pn * 3 + 2] = tCol[i * 3 + 2];
        prw[pn] = r + c;
      }
      pt++;
    }
    pullN = pn;
    return pt;
  }
  // medium/high: InstancedMesh לכל סוג; בלי מקום (לא אמור לקרות) — לרמת הביניים (toMid) או ל-billboard
  function nearToTypes(nn, toMid) {
    for (let j = 0; j < nn; j++) {
      const i = nearL[j], t = tType[i];
      if (nc[t] >= near[t].instanceMatrix.count) { if (toMid) midL[nMid++] = i; else tCat[i] = 1; continue; }
      put(near[t], nc[t]++, i);
    }
  }
  function midToTypes(nm) {
    for (let j = 0; j < nm; j++) { const i = midL[j], t = tType[i]; put(mid[t], mc[t]++, i); }
  }
  function put(im, k, i) {
    const ia = im.instanceMatrix.array, ca = im.instanceColor.array;
    for (let e = 0, o = k * 16, src = i * 16; e < 16; e++) ia[o + e] = tMat[src + e];
    ca[k * 3] = tCol[i * 3]; ca[k * 3 + 1] = tCol[i * 3 + 1]; ca[k * 3 + 2] = tCol[i * 3 + 2];
  }
  // on — רק מה שבטריז הראייה ועד camera.far (viewFill, ‏low): הטריז מוזז אחורה ב-pad מ'
  function toBill(on = false, camera = null) {
    const px = on ? camera.matrixWorld.elements[12] : 0, pz = on ? camera.matrixWorld.elements[14] : 0, py = on ? camera.matrixWorld.elements[13] : 0;
    const H1 = VW0.half + VIEW_TURN, sh = Math.sin(H1), ch = Math.cos(H1), fx = VW0.fx, fz = VW0.fz, pad = VIEW_PAD + 12;
    // העומק הקטן ביותר של העץ לכל כיוון שמותר בין הסינונים (±VIEW_TURN, והטיה — viewStale) מעבר ל-camera.far — לא מצויר
    const cT = Math.cos(VIEW_TURN), sT = Math.sin(VIEW_TURN), cP = VW0.cosP - 0.03, F = on ? camera.far + 60 + pad + Math.abs(py) : 0;
    const bmat = bill.instanceMatrix.array, bcl = bill.instanceColor.array, bcell = bill.geometry.attributes.aCell.array;
    let fc = 0;
    for (let i = 0; i < NT; i++) {
      if (tCat[i] !== 1) continue;
      if (on) {
        const x = tPos[i * 3] - px, z = tPos[i * 3 + 2] - pz, f = x * fx + z * fz, s = z * fx - x * fz;
        if (s * ch - f * sh > pad || -s * ch - f * sh > pad || (f * cT - Math.abs(s) * sT) * cP > F) continue;
      }
      for (let e = 0, o = fc * 16, src = i * 16; e < 16; e++) bmat[o + e] = tBill[src + e]; // בלי subarray (הקצאה)
      bcl[fc * 3] = tCol[i * 3]; bcl[fc * 3 + 1] = tCol[i * 3 + 1]; bcl[fc * 3 + 2] = tCol[i * 3 + 2];
      bcell[fc] = tType[i];
      fc++;
    }
    return fc;
  }

  // sync=true (מצב בדיקה / קפיצה של המצלמה) — בונה את כל הבלוקים החסרים מיד; אחרת עד budget בלוקים בפריים
  // camera — מצלמת הציור, light — הכיוון אל האור המטיל צל (viewFill, רק ב-low)
  function refresh(cam, sync = false, qualityLevel = '', camera = null, light = null) {
    if (qualityLevel && QUALITY[qualityLevel] && QUALITY[qualityLevel] !== Q) { Q = QUALITY[qualityLevel]; applyShadows(); }
    const cx = cam.x, cy = cam.y, cz = cam.z;
    const moved = Math.hypot(cx - last.x, cz - last.z, (cy - last.y) * 0.5);
    const qk = qualityLevel || '';
    const pending = stats.pendingShrub + stats.pendingGrass > 0;
    if (moved < 6 && qk === lastQ && !pending) {
      if (Q.pull && viewStale(camera, light)) viewFill(camera, light);
      return false;
    }
    lastQ = qk;
    last.set(cx, cy, cz);
    // עצים
    let n2 = Q.near * Q.near;
    const m2 = Q.mid * Q.mid, f2 = Q.far * Q.far;
    let cnt = countNear(cx, cy, cz, n2);
    while (cnt > Q.nearCap && n2 > 400) { n2 *= 0.75; cnt = countNear(cx, cy, cz, n2); }
    // בלי billboard — כל מה שבטווח הרחוק ברמת הביניים
    classify(cx, cy, cz, n2, bill ? m2 : f2, bill ? f2 : 0);
    nc.fill(0); mc.fill(0);
    const pullOn = !!Q.pull;
    let pn = 0, pt = 0; // pull: מופעים (חתיכות), עצים
    if (pullOn) { pt = nearToPull(nNear); pn = pullN; } else nearToTypes(nNear, n2 <= m2 || !bill);
    midToTypes(nMid);
    const fc = bill && !pullOn ? toBill() : 0; // low — ב-viewFill
    let sn = pt, sm = 0;
    for (let k = 0; k < NTY; k++) { commit(near[k], nc[k]); commit(mid[k], mc[k]); sn += nc[k]; sm += mc[k]; }
    if (bill && !pullOn) commit(bill, fc, bill.geometry.attributes.aCell);
    stats.near = sn; stats.mid = sm; stats.far = fc;
    src.trees = pn;

    // שיחים
    const ground = heightAt(cx, cz);
    const above = cy - Math.max(0, ground);
    const sR = Q.shrubR + Math.min(200, Math.max(0, above) * 0.6);
    sList.length = 0;
    let budget = sync ? 1e9 : 2;
    let pendS = 0;
    const b0 = Math.floor((cx - sR) / SB), b1 = Math.floor((cx + sR) / SB), c0 = Math.floor((cz - sR) / SB), c1 = Math.floor((cz + sR) / SB);
    for (let bz = c0; bz <= c1; bz++) for (let bx = b0; bx <= b1; bx++) {
      if (bx < 0 || bz < 0 || bx * SB >= MAP || bz * SB >= MAP) continue;
      const key = bx * 1000 + bz;
      let a = shrubBlocks.get(key);
      if (!a) {
        if (budget <= 0) { pendS++; continue; }
        budget--;
        a = genShrubBlock(bx, bz);
        shrubBlocks.set(key, a);
      }
      sList.push(a);
    }
    // הקרובים קודם (למכסה)
    sortX = cx; sortZ = cz;
    sList.sort(byDist);
    bushL.length = 0; reedL.length = 0;
    for (let si = 0; si < sList.length; si++) {
      const a = sList[si];
      // מפצלים לפי סוג (kind) — מערכים קטנים, פעם אחת לבלוק
      if (!a._split) {
        const b = [], r = [];
        for (let k = 0; k < a.length; k += 9) (a[k + 8] ? r : b).push(...a.subarray(k, k + 9));
        a._split = [new Float32Array(b), new Float32Array(r)];
      }
      bushL.push(a._split[0]); reedL.push(a._split[1]);
    }
    if (pullOn) {
      // low: השיחים והקנים — באותה רשת של העצים הקרובים, אחריהם
      const n0 = pn;
      pn = fillAt(src, pn, bushL, pn + Q.shrubCap, sR * sR, cx, cz, kRow[K_BUSH]);
      stats.shrubs = pn - n0;
      const n1 = pn;
      pn = fillAt(src, pn, reedL, pn + Math.round(Q.shrubCap / 2), sR * sR, cx, cz, kRow[K_REED]);
      stats.reeds = pn - n1;
      commit(bushes, 0); commit(reeds, 0);
    } else {
      stats.shrubs = fill(bushes, bushL, Q.shrubCap, sR * sR, cx, cz);
      stats.reeds = fill(reeds, reedL, Math.round(Q.shrubCap / 2), sR * sR, cx, cz);
    }
    stats.pendingShrub = pendS;
    // דשא קרוב
    let pendG = 0;
    if (Q.grassR > 0 && above < 60) {
      const gR = Q.grassR;
      gl.length = 0;
      let gb = sync ? 1e9 : 6;
      const g0 = Math.floor((cx - gR) / GB), g1 = Math.floor((cx + gR) / GB), h0 = Math.floor((cz - gR) / GB), h1 = Math.floor((cz + gR) / GB);
      for (let bz = h0; bz <= h1; bz++) for (let bx = g0; bx <= g1; bx++) {
        if (bx < 0 || bz < 0 || bx * GB >= MAP || bz * GB >= MAP) continue;
        const key = bx * 1000 + bz;
        let a = grassBlocks.get(key);
        if (!a) {
          if (gb <= 0) { pendG++; continue; }
          gb--;
          a = genGrassBlock(bx, bz);
          grassBlocks.set(key, a);
        }
        gl.push(a);
      }
      if (pullOn) {
        const n0 = pn;
        pn = fillAt(src, pn, gl, pn + Q.grassCap, gR * gR, cx, cz, kRow[K_GRASS]);
        stats.grass = pn - n0;
        commit(grass, 0);
      } else stats.grass = fill(grass, gl, Q.grassCap, gR * gR, cx, cz);
      // ניקוי בלוקים רחוקים
      if (grassBlocks.size > 400) for (const [k] of grassBlocks) { const bx = Math.floor(k / 1000), bz = k % 1000; if (Math.hypot(bx * GB - cx, bz * GB - cz) > gR * 3) grassBlocks.delete(k); }
    } else { commit(grass, 0); stats.grass = 0; }
    stats.pendingGrass = pendG;
    // low: הרשת האחת של הקרובים; בצל — רק העצים (onBeforeShadow), ובלי עצים — בלי צל (בלי קריאה ריקה)
    src.all = pn;
    viewFill(camera, light); // רק מה שבטריז הראייה (medium/high: pn = 0 — הרשת ריקה, כמו קודם)
    return true;
  }

  // סטטיים (המקומות במטריצות המופעים) — בלי חישוב המטריצה המקומית בכל פריים (scene.updateMatrixWorld)
  group.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; });

  return {
    group,
    uniforms,
    refresh,
    stats,
    count: NT,
    setTime(t) { uniforms.uTime.value = t; },
    setWind(w) { uniforms.uWind.value = w; },
    treesNear(x, z, r) {
      let n = 0;
      for (let i = 0; i < NT; i++) { const dx = tPos[i * 3] - x, dz = tPos[i * 3 + 2] - z; if (dx * dx + dz * dz <= r * r) n++; }
      return n;
    },
    dispose() {
      group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      if (atlas) atlas.dispose();
      if (leaf) leaf.dispose();
      if (depthMat) depthMat.dispose();
      pullDepth.dispose();
      vtex.dispose();
    },
  };
}
