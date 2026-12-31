// החווה — הציור של אלפי הצמחים והאדמה: 3 רשתות מופעים לצמחים (קרוב / בינוני / רחוק) ורשת אחת לאדמה. חומר אחד לכל הצמחים.
// "שליפת קודקודים" (כמו world/vegetation.js): צורות כל הגידולים והשלבים בטקסטורת נתונים אחת, שורה לכל חתיכה של PC קודקודים;
// מופע = חתיכה (מטריצה + מספר השורה). כך 11 גידולים × 4 שלבים = קריאת ציור אחת לכל טווח.
// רחוק מהחווה (מעל FAR) — בלי ציור בכלל; הצמיחה ממשיכה ב-rules.js, בחישוב בלבד.
import * as THREE from 'three';
import { heightAt } from '../../shared/terrain.js';
import { FARM, PLOTS, farmW, farmL } from '../../shared/farm.js';
import { CROP_ROWS, cropGeo } from './crops_geo.js';
import { CELL } from './rules.js';

const PC = 78, PF = 12, ROWS = 420, TW = PC * 3;
// טווחים (מ') לפי איכות: עד a — צורה מלאה, עד b — צורה פשוטה, עד far — רכסים (4 משולשים ל-8 מ')
const Q = { low: { a: 18, b: 64, far: 420, sh: false }, medium: { a: 27, b: 105, far: 620, sh: true }, high: { a: 36, b: 160, far: 900, sh: true } };
const SOIL_UP = 0.045;
const hash = (a, b, s = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

const DECL = 'attribute float aRow;\nuniform highp sampler2D uVtx;';
const FETCH = `int tcI = gl_VertexID * 3; int tcRw = int(aRow + 0.5);
vec4 tcV0 = texelFetch(uVtx, ivec2(tcI, tcRw), 0);
vec4 tcV1 = texelFetch(uVtx, ivec2(tcI + 1, tcRw), 0);
vec4 tcV2 = texelFetch(uVtx, ivec2(tcI + 2, tcRw), 0);`;
function plantMaterial(U) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.name = 'farm-plants';
  m.customProgramCacheKey = () => 'tc-farm-pull-1';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uVtx = U.vtx; sh.uniforms.uTime = U.time; sh.uniforms.uWind = U.wind;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + DECL + '\nuniform float uTime;\nuniform float uWind;')
      .replace('#include <uv_vertex>', FETCH)
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= tcV2.rgb;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = tcV1.xyz;')
      .replace('#include <begin_vertex>', `vec3 transformed = tcV0.xyz;
{ float ph = instanceMatrix[3][0] * 0.21 + instanceMatrix[3][2] * 0.13 + tcV0.x * 0.5, w = tcV0.w * uWind;
transformed.x += w * (sin(uTime * 1.5 + ph) * 0.7 + sin(uTime * 3.1 + ph * 1.7) * 0.3);
transformed.z += w * cos(uTime * 1.2 + ph) * 0.6; }`);
    // דו־צדדי בלי היפוך הנורמל: הצד האחורי של עלה מואר כמו הקדמי
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  return m;
}
function depthMaterial(U) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => 'tc-farm-pull-depth-1';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uVtx = U.vtx;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + DECL).replace('#include <uv_vertex>', FETCH).replace('#include <begin_vertex>', 'vec3 transformed = tcV0.xyz;');
  };
  return m;
}
// טקסטורת האדמה: חצי שמאלי — תלמים (שני תלמים ל-2 מ'), חצי ימני — אדמה גסה עם שלף. אפור, מוכפל בצבע הקודקוד
function soilTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d'), im = g.createImageData(256, 128), D = im.data;
  for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) {
    const fur = x < 128, n = hash(x, y, 1) * 0.6 + hash(x >> 2, y >> 2, 2) * 0.4;
    let v;
    if (fur) { const t = ((y / 128) * 2) % 1, r = 0.5 - 0.5 * Math.cos(t * Math.PI * 2); v = 0.5 + 0.42 * r + (n - 0.5) * 0.3; if (hash(x >> 1, y >> 1, 3) > 0.94) v += 0.12; }
    else { v = 0.76 + (n - 0.5) * 0.3; const s = hash(x >> 1, y >> 3, 4); if (s > 0.93) v += 0.18; else if (s < 0.05) v -= 0.22; }
    const k = (y * 256 + x) * 4, q = Math.max(0, Math.min(255, v * 255)); D[k] = q; D[k + 1] = q * 0.985; D[k + 2] = q * 0.955; D[k + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.name = 'farm-soil';
  return t;
}
const C = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const SOIL = { raw: C('#b59a62'), rawG: C('#9aa05a'), plowed: C('#8a5c39'), wet: C('#5d3c26'), sown: C('#9a6b45'), straw: C('#d9c38a'), bed: C('#7a5133') };

export function createCropsDraw(R) {
  const group = new THREE.Group(); group.name = 'farm-crops'; group.visible = false;
  const data = new Uint16Array(TW * ROWS * 4), tex = new THREE.DataTexture(data, TW, ROWS, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  const U = { vtx: { value: tex }, time: { value: 0 }, wind: { value: 0.07 } };
  const mat = plantMaterial(U), dmat = depthMaterial(U), H = THREE.DataUtils.toHalfFloat;
  let used = 0;
  let warmed = false; const kinds = new Map(); // 'wheat|4|0' → [שורות]
  // כותבים צורה לטקסטורה: חתיכות של size קודקודים
  function put(g, size) {
    const rows = [];
    for (let at = 0; at < g.count; at += size) {
      if (used >= ROWS) return rows;
      const row = used++; rows.push(row);
      for (let k = 0; k < size && at + k < g.count; k++) {
        const v = at + k, o = (row * TW + k * 3) * 4;
        for (let q = 0; q < 3; q++) { data[o + q] = H(g.p[v * 3 + q]); data[o + 4 + q] = H(g.n[v * 3 + q]); data[o + 8 + q] = H(g.c[v * 3 + q]); }
        data[o + 3] = H(g.s ? g.s[v] : 0);
      }
    }
    return rows;
  }
  // הרחוק: רכס של 8 מ' בגובה ובצבע הממוצע של הצורה הפשוטה
  function ridge(g, rowW) {
    let top = 0; for (let i = 0; i < g.count; i++) top = Math.max(top, g.p[i * 3 + 1]);
    const c = [0, 0, 0]; let w = 0;
    for (let i = 0; i < g.count; i++) { const k = 0.15 + g.p[i * 3 + 1] / (top || 1); w += k; for (let q = 0; q < 3; q++) c[q] += g.c[i * 3 + q] * k; }
    for (let q = 0; q < 3; q++) c[q] /= w || 1;
    const y = top * 0.82, hw = rowW * 0.44, P = [[-4, 0, -hw], [-4, y, 0], [4, y, 0], [-4, 0, -hw], [4, y, 0], [4, 0, -hw], [-4, 0, hw], [4, 0, hw], [4, y, 0], [-4, 0, hw], [4, y, 0], [-4, y, 0]];
    const o = { p: new Float32Array(36), n: new Float32Array(36), c: new Float32Array(36), s: null, count: 12 };
    P.forEach((q, i) => { o.p.set(q, i * 3); o.n.set(i < 6 ? [0, 0.93, -0.36] : [0, 0.93, 0.36], i * 3); const k = q[1] > 0 ? 1.05 : 0.55; o.c.set(c.map((x) => x * k), i * 3); });
    return o;
  }
  function shape(crop, st) {
    const k = crop + st; let e = kinds.get(k); if (e) return e;
    const g0 = cropGeo(crop, st, 0), g1 = cropGeo(crop, st, 1);
    e = { r: [put(g0, PC), put(g1, PC), put(ridge(g1, CROP_ROWS[crop]), PF)], tris: [g0.count / 3, g1.count / 3, 4] };
    kinds.set(k, e); tex.needsUpdate = true;
    return e;
  }

  const [cx, cz] = farmW(0, 108), sphere = new THREE.Sphere(new THREE.Vector3(cx, heightAt(cx, cz), cz), 190);
  function layer(name, pc, cap, cast) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pc * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pc * 3), 3));
    g.boundingSphere = sphere.clone(); // במקום לחשב מקודקודים ריקים
    const row = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); row.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aRow', row);
    const m = new THREE.InstancedMesh(g, mat, cap);
    m.name = name; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.boundingSphere = sphere; m.count = 0; m.castShadow = cast; m.receiveShadow = true; m.customDepthMaterial = dmat;
    m.userData.tcShadowSet = true; if (!cast) m.userData.shadow = false; else m.userData.shadowMaxDist = 60;
    m.matrixAutoUpdate = false; m.visible = false; group.add(m);
    return { m, row, cap, n: 0 };
  }
  const L = [layer('farm-near', PC, 6000, true), layer('farm-mid', PC, 9000, false), layer('farm-far', PF, 2600, false)];

  // ---------- האדמה ----------
  const soil = (() => {
    const P = [], N = [], UV = [], IX = [], at = new Map(); let n = 0;
    for (const p of PLOTS) {
      const s = R.get(p.id), start = n;
      for (let j = 0; j < s.nv; j++) for (let i = 0; i < s.nu; i++) {
        for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          const [x, z] = farmW(p.u0 + ((i + a) * p.w) / s.nu, p.v0 + ((j + b) * p.d) / s.nv);
          P.push(x, heightAt(x, z) + SOIL_UP, z); N.push(0, 1, 0); UV.push(a ? 0.485 : 0.015, b);
        }
        IX.push(n, n + 2, n + 1, n, n + 3, n + 2); n += 4;
      }
      at.set(p.id, start);
    }
    const g = new THREE.BufferGeometry(), col = new THREE.BufferAttribute(new Float32Array(n * 3), 3), uv = new THREE.Float32BufferAttribute(UV, 2);
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', uv); g.setAttribute('color', col);
    g.setIndex(IX); g.boundingSphere = sphere.clone();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: soilTexture(), vertexColors: true, side: THREE.DoubleSide })); /* דו־צדדי: אותה תוכנית כמו הכלים של הטרקטור */ m.material.name = 'farm-soil';
    m.name = 'farm-soil'; m.receiveShadow = true; m.castShadow = false; m.userData.shadow = false; m.userData.tcShadowSet = true; m.matrixAutoUpdate = false;
    group.add(m);
    return { m, col, uv, at };
  })();
  const _a = [0, 0, 0];
  function paintSoil(s) {
    const p = s.p, at = soil.at.get(p.id), op = s.op, ph = s.phase, A = soil.col.array, V = soil.uv.array, straw = s.crop === 'strawberry' && !p.gh;
    const base = (ph2, i, j) => {
      const h = hash(i, j, p.u | 0);
      if (ph2 === 'raw') { const k = hash(i >> 2, j >> 1, 9) * 0.6 + h * 0.25; for (let q = 0; q < 3; q++) _a[q] = SOIL.raw[q] * (1 - k) + SOIL.rawG[q] * k; } else {
        const c = ph2 === 'growing' ? (straw ? SOIL.straw : p.kind === 'beds' ? SOIL.bed : SOIL.wet) : ph2 === 'sown' ? SOIL.sown : SOIL.plowed;
        for (let q = 0; q < 3; q++) _a[q] = c[q] * (0.93 + h * 0.14);
      }
    };
    const AFTER = { plow: 'plowed', sow: 'sown', water: 'growing', harvest: 'raw' };
    for (let j = 0; j < s.nv; j++) for (let i = 0; i < s.nu; i++) {
      const ph2 = op && op.cells[j * s.nu + i] ? AFTER[op.kind] : ph, o = at + (j * s.nu + i) * 4, u = ph2 === 'raw' ? 0.5 : 0;
      base(ph2, i, j);
      for (let k = 0; k < 4; k++) { const e = (k === 1 || k === 2 ? 0.485 : 0.015) + u; V[(o + k) * 2] = e; for (let q = 0; q < 3; q++) A[(o + k) * 3 + q] = _a[q]; }
    }
    soil.col.needsUpdate = true; soil.uv.needsUpdate = true;
  }

  // ---------- הטלאים ----------
  // לכל חלקה: רשימת טלאים (x, y, z, תא, צבע) — מחושבת פעם אחת לכל גידול; מה מוצג — לפי השלב והעבודה שבאמצע
  const st = new Map();
  for (const p of PLOTS) st.set(p.id, { crop: null, n: 0, P: null, rev: -1, stage: -1 });
  function layout(s, e, crop) {
    const p = s.p, w = CROP_ROWS[crop] || 1.2, rows = Math.max(1, Math.floor((p.d - 0.5) / w)), v0 = p.v - ((rows - 1) * w) / 2, per = s.nu, A = new Float32Array(rows * per * 6);
    let n = 0;
    for (let j = 0; j < rows; j++) for (let i = 0; i < per; i++) {
      const u = p.u0 + ((i + 0.5) * p.w) / per, v = v0 + j * w, [x, z] = farmW(u, v), o = n++ * 6;
      A[o] = x; A[o + 1] = heightAt(x, z) + SOIL_UP - 0.015; A[o + 2] = z;
      A[o + 3] = Math.min(s.nv - 1, Math.max(0, Math.floor(((v - p.v0) / p.d) * s.nv))) * s.nu + i;
      A[o + 4] = hash(i, j, p.v * 7 + p.u); A[o + 5] = i;
    }
    e.crop = crop; e.P = A; e.n = n;
  }
  const RY = FARM.a, cr = Math.cos(RY), sr = Math.sin(RY);
  let info = { tris: 0, inst: 0, patches: 0 };
  function add(l, rows, x, y, z, flip, sx, sy, br, warm) {
    const M = l.m.instanceMatrix.array, K = l.m.instanceColor.array, F = flip ? -1 : 1;
    for (const r of rows) {
      if (l.n >= l.cap) return;
      const o = l.n * 16;
      M[o] = cr * sx * F; M[o + 1] = 0; M[o + 2] = -sr * sx * F; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = sy; M[o + 6] = 0; M[o + 7] = 0;
      M[o + 8] = sr * F; M[o + 9] = 0; M[o + 10] = cr * F; M[o + 11] = 0; M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
      const c = l.n * 3; K[c] = br * warm; K[c + 1] = br; K[c + 2] = br * (2 - warm);
      l.row.array[l.n++] = r;
    }
  }
  function rebuild(cam, q) {
    const T = Q[q] || Q.high, a2 = T.a * T.a, b2 = T.b * T.b;
    for (const l of L) l.n = 0;
    let tris = 0, patches = 0;
    const cone = cam.dx !== 0 || cam.dz !== 0;
    for (const p of PLOTS) {
      const s = R.get(p.id), e = st.get(p.id), stage = R.stage(s), op = s.op;
      if (e.rev !== s.rev || e.stage !== stage) { if (e.rev !== s.rev) paintSoil(s); e.rev = s.rev; e.stage = stage; }
      const sowing = op && op.kind === 'sow', crop = s.crop; // בזמן זריעה s.crop כבר נקבע
      if (!crop || (!stage && !sowing)) continue;
      if (e.crop !== crop) layout(s, e, crop);
      const sh = shape(crop, sowing ? 1 : stage), k = p.w / s.nu / 2, fl = crop === 'sunflower' ? 2 : 0.5, small = sowing || s.phase === 'sown', gs = small ? 0.55 : 0.86 + 0.14 * Math.min(1, R.progress(s) * 1.2), P = e.P;
      for (let i = 0; i < e.n; i++) {
        const o = i * 6, cell = P[o + 3];
        if (op) { const c = op.cells[cell]; if (sowing ? !c : op.kind === 'harvest' && c) continue; }
        const dx = P[o] - cam.x, dz = P[o + 2] - cam.z, d2 = dx * dx + dz * dz, h = P[o + 4];
        if (cone && d2 > 100) { const f = dx * cam.dx + dz * cam.dz; if (f < 0 || f * f < d2 * 0.116) continue; } // מחוץ לתמונה (70 מעלות לכל צד)
        patches++;
        if (d2 < a2) { add(L[0], sh.r[0], P[o], P[o + 1], P[o + 2], h > fl, k, gs * (0.93 + h * 0.14), 0.92 + h * 0.16, 0.97 + ((h * 7) % 1) * 0.06); tris += sh.tris[0]; }
        else if (d2 < b2 || op) { add(L[1], sh.r[1], P[o], P[o + 1], P[o + 2], h > fl, k, gs * (0.93 + h * 0.14), 0.92 + h * 0.16, 0.97 + ((h * 7) % 1) * 0.06); tris += sh.tris[1]; }
        else if (P[o + 5] % 4 === 1) { // רכס אחד לכל 4 טלאים, מרכזו חצי טלאי מזרחה
          add(L[2], sh.r[2], P[o] + cr * k, P[o + 1], P[o + 2] - sr * k, false, k, gs, 0.94 + h * 0.1, 1); tris += 4;
        }
      }
    }
    for (const l of L) {
      l.m.count = l.n; l.m.visible = l.n > 0;
      if (!l.n) continue;
      for (const [at, sz] of [[l.m.instanceMatrix, 16], [l.m.instanceColor, 3], [l.row, 1]]) { at.clearUpdateRanges(); at.addUpdateRange(0, l.n * sz); at.needsUpdate = true; }
    }
    L[0].m.castShadow = T.sh;
    info = { tris: Math.round(tris), inst: L[0].n + L[1].n + L[2].n, patches, layers: L.map((l) => l.n), rows: used };
  }

  let lx = 1e9, lz = 1e9, ldx = 0, ldz = 0, lrev = -1, lq = '', lsig = '', age = 0;
  return {
    group,
    get info() { return info; },
    // cam — מיקום המצלמה; near — החווה בטווח ציור. מחזיר true אם נבנה מחדש
    frame(dt, cam, q, wind = 0.07) {
      const T = Q[q] || Q.high, [u, v] = farmL(cam.x, cam.z), d = Math.hypot(Math.max(0, Math.abs(u) - 150), Math.max(0, Math.abs(v - 108) - 100));
      const vis = d < T.far;
      if (group.visible !== vis) group.visible = vis;
      if (!vis) { lrev = -1; return false; }
      U.time.value = (U.time.value + dt) % 1000; U.wind.value = wind;
      age += dt;
      const step = d > 0 ? 6 : q === 'low' ? 2.4 : 3.2, moved = Math.abs(cam.x - lx) > step || Math.abs(cam.z - lz) > step || (cam.dx === 0 && cam.dz === 0 ? ldx !== 0 || ldz !== 0 : cam.dx * ldx + cam.dz * ldz < 0.976);
      let sig = lsig; if (age > 0.5 || lrev < 0) { age = 0; sig = ''; for (const p of PLOTS) sig += R.stage(R.get(p.id)); }
      if (!moved && lrev === R.rev && lq === q && sig === lsig) return false;
      lx = cam.x; lz = cam.z; ldx = cam.dx; ldz = cam.dz; lrev = R.rev; lq = q; lsig = sig;
      rebuild(cam, q);
      return true;
    },
    // הצורות נבנות מראש, אחת בכל קריאה (עבודה דחויה); מחזיר true כשנשאר עוד
    warm() { if (warmed) return false; for (const c of R.crops) for (let k = 1; k <= 4; k++) if (!kinds.has(c.id + k)) { shape(c.id, k); return true; } warmed = true; return false; }, // אחרי שהכול בנוי — לא בודקים שוב בכל פריים
    dispose() { for (const l of L) { l.m.geometry.dispose(); l.m.dispose(); } soil.m.geometry.dispose(); soil.m.material.map.dispose(); soil.m.material.dispose(); mat.dispose(); dmat.dispose(); tex.dispose(); },
  };
}
