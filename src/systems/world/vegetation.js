// הצמחייה: 11,128 העצים מ-props.trees (InstancedMesh לכל סוג ולכל רמת פירוט + billboard אחד לכל העצים הרחוקים),
// שיחים וקנים (נוצרים דטרמיניסטית בבלוקים של 128 מ' לפי המסכות), ודשא קרוב (בלוקים של 32 מ' סביב המצלמה).
// הכול נבנה בקוד. ה-billboard — "צילום" של העץ הקרוב לאטלס (render target) בזמן הטעינה, בלי קובצי תמונה.
import * as THREE from 'three';
import { heightAt, isWater } from '../../shared/terrain.js';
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
  high: { near: 170, mid: 800, far: 3200, nearCap: 420, shrubR: 260, shrubCap: 3600, grassR: 70, grassCap: 9000 },
  medium: { near: 120, mid: 600, far: 2400, nearCap: 260, shrubR: 180, shrubCap: 2200, grassR: 45, grassCap: 4500 },
  // low (סבב 4, יעד 45 fps על HD 620): בלי רמת הביניים — אחרי העצים הקרובים (LOD0, עם צל) ישר ה-billboard
  // (קריאת ציור אחת לכל העצים הרחוקים); צל רק לעצים הקרובים (עד ~55 מ'), לא לשיחים
  low: { near: 55, mid: 0, far: 1500, nearCap: 90, shrubR: 100, shrubCap: 600, grassR: 0, grassCap: 0, lowShadow: true },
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
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
vec2 tcP = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
#else
vec2 tcP = vec2(0.0);
#endif
float tcPh = tcP.x * 0.13 + tcP.y * 0.17;
float tcW = aSway * uWind;
transformed.x += tcW * (sin(uTime * 1.6 + tcPh) * 0.7 + sin(uTime * 3.3 + tcPh * 1.7) * 0.3);
transformed.z += tcW * cos(uTime * 1.25 + tcPh) * 0.6;`);
    // בלי היפוך הנורמל בצד האחורי (עלים דו־צדדיים מוארים כמו הצד הקדמי)
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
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
      group.add(bill);
    } catch (e) {
      bill = null;
    }
  }

  // ---------- שיחים וקנים ----------
  const bushMat = treeMat;
  const bushes = mk(buildBushGeometry(), QUALITY.high.shrubCap, bushMat, true); bushes.name = 'shrubs';
  bushes.userData.shadowMaxDist = 120; // שיחים — צל רק קרוב
  const reeds = mk(buildReedGeometry(), Math.round(QUALITY.high.shrubCap / 2), bushMat, false); reeds.name = 'reeds';
  const grass = mk(buildGrassGeometry(), QUALITY.high.grassCap, bushMat, false); grass.name = 'grass';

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
    for (const o of castBase) o.castShadow = !Q.lowShadow || near.includes(o);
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
  const commit = (im, n) => {
    im.count = n;
    im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, n * 16); im.instanceMatrix.needsUpdate = true;
    im.instanceColor.clearUpdateRanges(); im.instanceColor.addUpdateRange(0, n * 3); im.instanceColor.needsUpdate = true;
  };
  const stats = { near: 0, mid: 0, far: 0, shrubs: 0, reeds: 0, grass: 0, pendingShrub: 0, pendingGrass: 0 };
  function fill(im, list, cap, maxR2, cx, cy, cz) {
    // list: [blockArr...]; מעתיק עד cap מופעים ברדיוס
    let n = 0;
    const arr = im.instanceMatrix.array, carr = im.instanceColor.array;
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
        n++;
      }
    }
    im.count = n;
    im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, n * 16); im.instanceMatrix.needsUpdate = true;
    im.instanceColor.clearUpdateRanges(); im.instanceColor.addUpdateRange(0, n * 3); im.instanceColor.needsUpdate = true;
    return n;
  }

  // sync=true (מצב בדיקה / קפיצה של המצלמה) — בונה את כל הבלוקים החסרים מיד; אחרת עד budget בלוקים בפריים
  function refresh(cam, sync = false, qualityLevel = '') {
    if (qualityLevel && QUALITY[qualityLevel] && QUALITY[qualityLevel] !== Q) { Q = QUALITY[qualityLevel]; applyShadows(); }
    const cx = cam.x, cy = cam.y, cz = cam.z;
    const moved = Math.hypot(cx - last.x, cz - last.z, (cy - last.y) * 0.5);
    const qk = qualityLevel || '';
    const pending = stats.pendingShrub + stats.pendingGrass > 0;
    if (moved < 6 && qk === lastQ && !pending) return false;
    lastQ = qk;
    last.set(cx, cy, cz);
    // עצים
    let n2 = Q.near * Q.near;
    const m2 = Q.mid * Q.mid, f2 = Q.far * Q.far;
    let cnt = 0;
    for (let i = 0; i < NT; i++) {
      const dx = tPos[i * 3] - cx, dy = tPos[i * 3 + 1] - cy, dz = tPos[i * 3 + 2] - cz;
      if (dx * dx + dy * dy + dz * dz < n2) cnt++;
    }
    while (cnt > Q.nearCap && n2 > 400) {
      n2 *= 0.75; cnt = 0;
      for (let i = 0; i < NT; i++) {
        const dx = tPos[i * 3] - cx, dy = tPos[i * 3 + 1] - cy, dz = tPos[i * 3 + 2] - cz;
        if (dx * dx + dy * dy + dz * dz < n2) cnt++;
      }
    }
    nc.fill(0); mc.fill(0);
    let fc = 0;
    const bmat = bill ? bill.instanceMatrix.array : null, bcl = bill ? bill.instanceColor.array : null, bcell = bill ? bill.geometry.attributes.aCell.array : null;
    for (let i = 0; i < NT; i++) {
      const dx = tPos[i * 3] - cx, dy = tPos[i * 3 + 1] - cy, dz = tPos[i * 3 + 2] - cz;
      const d2 = dx * dx + dy * dy + dz * dz;
      const t = tType[i];
      let im = null, k = 0;
      if (d2 < n2 && nc[t] < near[t].instanceMatrix.count) { im = near[t]; k = nc[t]++; }
      else if (d2 < m2 || (!bill && d2 < f2)) { im = mid[t]; k = mc[t]++; }
      else if (d2 < f2 && bill) {
        for (let e = 0, o = fc * 16, src = i * 16; e < 16; e++) bmat[o + e] = tBill[src + e]; // בלי subarray (הקצאה)
        bcl[fc * 3] = tCol[i * 3]; bcl[fc * 3 + 1] = tCol[i * 3 + 1]; bcl[fc * 3 + 2] = tCol[i * 3 + 2];
        bcell[fc] = t;
        fc++;
        continue;
      } else continue;
      const ia = im.instanceMatrix.array;
      for (let e = 0, o = k * 16, src = i * 16; e < 16; e++) ia[o + e] = tMat[src + e];
      im.instanceColor.array[k * 3] = tCol[i * 3]; im.instanceColor.array[k * 3 + 1] = tCol[i * 3 + 1]; im.instanceColor.array[k * 3 + 2] = tCol[i * 3 + 2];
    }
    let sn = 0, sm = 0;
    for (let k = 0; k < NTY; k++) { commit(near[k], nc[k]); commit(mid[k], mc[k]); sn += nc[k]; sm += mc[k]; }
    if (bill) {
      commit(bill, fc);
      const ca = bill.geometry.attributes.aCell;
      ca.clearUpdateRanges(); ca.addUpdateRange(0, fc); ca.needsUpdate = true;
    }
    stats.near = sn; stats.mid = sm; stats.far = fc;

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
    stats.shrubs = fill(bushes, bushL, Q.shrubCap, sR * sR, cx, cy, cz);
    stats.reeds = fill(reeds, reedL, Math.round(Q.shrubCap / 2), sR * sR, cx, cy, cz);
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
      stats.grass = fill(grass, gl, Q.grassCap, gR * gR, cx, cy, cz);
      // ניקוי בלוקים רחוקים
      if (grassBlocks.size > 400) for (const [k] of grassBlocks) { const bx = Math.floor(k / 1000), bz = k % 1000; if (Math.hypot(bx * GB - cx, bz * GB - cz) > gR * 3) grassBlocks.delete(k); }
    } else { grass.count = 0; stats.grass = 0; }
    stats.pendingGrass = pendG;
    return true;
  }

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
    },
  };
}
