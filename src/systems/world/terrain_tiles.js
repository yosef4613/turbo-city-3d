// אריחי השטח: 8×8 אריחים של 500 מ' על כל העיר, בשלוש רמות פירוט (128 / 48 / 20 קטעים — ~3.9 / 10.4 / 25 מ'),
// לפי המרחק מהמצלמה. מסביב — 8 אריחים גדולים (4 ק"מ, ‏100 מ') עד האופק. הגאומטריה נבנית ב-Web Worker (שניים),
// ובמצב בדיקה / בלי Worker — בחוט הראשי, מיד (סינכרוני), כדי שהצילום יהיה מדויק כבר בפריים הראשון.
import * as THREE from 'three';
import { buildTile, tileIndex, perimeter } from './terrain_gen.js';

const TILE = 500, NT = 8;
// "תאים" (slots) של גאומטריה לכל אריח: 0–2 — רמות הפירוט הרגילות; 3 — הרמה הקרובה של איכות low (64 קטעים, ~7.8 מ')
export const LODS = [
  { segs: 128, sink: 0.22, skirt: 2, dist: 330 },
  { segs: 48, sink: 0.45, skirt: 4, dist: 1150 },
  { segs: 20, sink: 0.9, skirt: 8, dist: Infinity },
  { segs: 64, sink: 0.32, skirt: 2, dist: 0 },
];
const NS = LODS.length;
const LEVEL = [0, 1, 2, 0]; // התא → רמת הפירוט
// איכות low (סבב 4, יעד 45 fps על HD 620): הקרוב — 64 קטעים עד D0, הבינוני (48) עד D1, ומשם — הרשת המאוחדת
// בגרסה "דלילה" (10 קטעים, 50 מ' לאריח העיר; 20 לטבעת החיצונית). כ-‏200 אלף → ~70–90 אלף משולשים במבט רחוב.
export const LOW = { d0: 140, d1: 420 };
const OUTER = { segs: 40, skirt: 10 };
// low — כל השטח בקריאת ציור אחת (סבב 4): הרשת הדלילה + האריחים המפורטים (64 / 48 קטעים) ב"תאים" של מאגר
// קודקודים משותף. אריח מפורט נמצא עד LOW.d1 + 60 מ' (היסטרזיס) — באריחים של 500 מ' לכל היותר 3×3
const LOW_SLOTS = 9;
const LOW_DETAIL = [3, 1]; // התאים (slots) של רמות הפירוט ש-low מצייר כאריח מפורט

export function createTerrainTiles({ material, masks, test, log }) {
  const group = new THREE.Group();
  group.name = 'world-terrain';
  const road = masks ? masks.road : null, NA = masks ? 2048 : 0;
  // מערכי האינדקסים משותפים; לכל גאומטריה — BufferAttribute משלה (כדי ש-dispose של אריח לא ימחק את המאגר של אחר)
  const index = LODS.map((l) => tileIndex(l.segs));
  const outerIndex = tileIndex(OUTER.segs);
  const tiles = [];
  const stats = { lod: [0, 0, 0], builds: 0, workerBuilds: 0, pending: 0, workers: 0, low: false };

  function makeGeo(data, x0, z0, size, idx) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(data.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(data.nor, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.boundingBox = new THREE.Box3(new THREE.Vector3(x0, data.minY, z0), new THREE.Vector3(x0 + size, data.maxY, z0 + size));
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    return g;
  }

  // ---------- Workers ----------
  const workers = [];
  const waiting = new Map(); // key → {resolve}
  let rr = 0;
  if (!test && typeof Worker !== 'undefined') {
    try {
      for (let i = 0; i < 2; i++) {
        const w = new Worker(new URL('./terrain_worker.js', import.meta.url), { type: 'module' });
        w.onmessage = (e) => {
          const m = e.data;
          const cb = waiting.get(m.key);
          if (cb) { waiting.delete(m.key); cb(m); }
        };
        w.onerror = () => { /* Worker נכשל — ממשיכים בחוט הראשי */ workers.length = 0; };
        if (road) w.postMessage({ type: 'init', road, NA });
        workers.push(w);
      }
    } catch (e) {
      workers.length = 0;
    }
  }
  stats.workers = workers.length;
  function requestAsync(key, params) {
    return new Promise((resolve) => {
      if (!workers.length) { resolve(Object.assign(buildTile(params, road, NA), { key })); return; }
      waiting.set(key, resolve);
      workers[rr++ % workers.length].postMessage(Object.assign({ type: 'tile', key }, params));
    });
  }

  // החומר של הרשתות המאוחדות (far, ו-lowMesh של low): החומר המלא שהפרטים הקרובים שלו דועכים עם המרחק (TC_FADE) —
  // מעבר ל-320 מ' זהה לגרסה הקלה, כך שגם far (תמיד רחוק) נראה בדיוק כמו קודם. תוכנית אחת לשתיהן (סבב 4)
  const farMat = material.userData.merged ? material.userData.merged(true) : null;
  const hide = farMat ? farMat.userData.hide.value : null;

  // ---------- האריחים ----------
  for (let tz = 0; tz < NT; tz++) for (let tx = 0; tx < NT; tx++) {
    // החומר ההתחלתי — של הרשת המאוחדת: ב-low האריח לא מצויר בעצמו לעולם, והקומפילציה מראש של render (גם רשתות
    // מוסתרות) לא תוסיף בגללו תוכנית; כשהאריח מוצג (לא low) — show() קובע את החומר
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), farMat || material);
    // צל השטח (סבב 3): האריחים המפורטים לא מטילים צל — במקומם הרשת הגסה של כל השטח (far, ‏~77 אלף משולשים)
    // מטילה צל רק בשכבת הצל הרחוקה (צללי גבעות ארוכים). קודם האריחים (500 מ', פירוט מלא) היו כ-2/3 מכל
    // משולשי מעברי הצל, בכל שכבה — ובעיר השטוחה השטח כמעט לא מטיל צל על עצמו קרוב למצלמה
    mesh.castShadow = false; mesh.receiveShadow = true;
    mesh.userData.tcShadowSet = true;
    mesh.name = `terrain_${tx}_${tz}`;
    mesh.visible = false;
    group.add(mesh);
    tiles.push({ tx, tz, x0: tx * TILE, z0: tz * TILE, geo: new Array(NS).fill(null), pend: new Array(NS).fill(false), cur: -1, ls: -1, mesh });
  }
  const params = (t, l) => ({ x0: t.x0, z0: t.z0, size: TILE, segs: LODS[l].segs, sink: LODS[l].sink, skirt: LODS[l].skirt });
  function buildSync(t, l) {
    t.geo[l] = makeGeo(buildTile(params(t, l), road, NA), t.x0, t.z0, TILE, index[l]);
    stats.builds++;
  }
  function buildAsync(t, l) {
    if (t.pend[l] || t.geo[l]) return;
    t.pend[l] = true;
    stats.pending++;
    requestAsync(`${t.tx}_${t.tz}_${l}`, params(t, l)).then((m) => {
      t.pend[l] = false;
      stats.pending--;
      if (!t.geo[l]) { t.geo[l] = makeGeo(m, t.x0, t.z0, TILE, index[l]); stats.workerBuilds++; }
      dirty = true;
    });
  }
  // רמה 2 (הרחוקה) מצוירת כרשת מאוחדת אחת (far) לכל האריחים + הטבעת החיצונית; אריח בפירוט גבוה "מוסתר" בה
  const midMat = material.userData.lite || null;
  let far = null, lowMesh = null;
  // l — תא (slot); תא 2 — בתוך far (או בחלק הדליל של lowMesh)
  function show(t, l) {
    if (t.cur === l) return;
    const i = t.tz * NT + t.tx;
    if (lowMode && farMat) {
      // low: האריח מצויר רק בתוך lowMesh — כאריח מפורט בתא משלו (syncLow), או בחלק הדליל. הגאומטריה — רק כדי
      // שלקומפילציה מראש (גם של מוסתרים) תהיה רשת עם נורמלים (בלי נורמלים three מקמפל וריאנט "שטוח" נוסף)
      t.mesh.visible = false;
      t.mesh.geometry = t.geo[l];
      hide[i] = l === 2 ? 0 : 1;
      t.cur = l;
      lowDirty = true;
      return;
    }
    if (l === 2 && far) {
      t.mesh.visible = false;
      hide[i] = 0;
    } else {
      t.mesh.geometry = t.geo[l];
      t.mesh.material = LEVEL[l] === 0 || !midMat ? material : midMat;
      t.mesh.visible = true;
      if (hide) hide[i] = 1;
    }
    t.cur = l;
  }

  // האריחים החיצוניים (סביב העיר, עד האופק)
  const outer = [];
  for (const ox of [-1, 0, 1]) for (const oz of [-1, 0, 1]) {
    if (!ox && !oz) continue;
    const x0 = ox < 0 ? -4000 : ox > 0 ? 4000 : 0, z0 = oz < 0 ? -4000 : oz > 0 ? 4000 : 0;
    outer.push(buildTile({ x0, z0, size: 4000, segs: OUTER.segs, sink: 0, skirt: OUTER.skirt }, null, 0));
  }
  // דילול רשת אריח (כל נקודה שנייה) — לגרסת low של far, בלי לחשב גבהים מחדש. S — הקטעים במקור, skirt — עומק החצאית
  function thin(pos, nor, S, skirt) {
    const S2 = S >> 1, NV = (S2 + 1) * (S2 + 1), per = perimeter(S2), NP = per.length;
    const P = new Float32Array((NV + NP) * 3), N = new Float32Array((NV + NP) * 3);
    for (let j = 0; j <= S2; j++) for (let i = 0; i <= S2; i++) {
      const k = (j * (S2 + 1) + i) * 3, o = (2 * j * (S + 1) + 2 * i) * 3;
      P[k] = pos[o]; P[k + 1] = pos[o + 1]; P[k + 2] = pos[o + 2];
      N[k] = nor[o]; N[k + 1] = nor[o + 1]; N[k + 2] = nor[o + 2];
    }
    for (let p = 0; p < NP; p++) {
      const k = (NV + p) * 3, g = per[p] * 3;
      P[k] = P[g]; P[k + 1] = P[g + 1] - skirt; P[k + 2] = P[g + 2];
      N[k] = N[g]; N[k + 1] = N[g + 1]; N[k + 2] = N[g + 2];
    }
    return { pos: P, nor: N };
  }
  // רשת מאוחדת אחת מחלקים: [{pos, nor, idx, tile}]
  function mergeFar(parts, name) {
    let nv = 0, ni = 0;
    for (const p of parts) { nv += p.pos.length / 3; ni += p.idx.length; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), A = new Float32Array(nv), I = new Uint32Array(ni);
    let ov = 0, oi = 0, minY = Infinity, maxY = -Infinity;
    for (const p of parts) {
      const pos = p.pos;
      P.set(pos, ov * 3); N.set(p.nor, ov * 3); A.fill(p.tile, ov, ov + pos.length / 3);
      for (let k = 0; k < p.idx.length; k++) I[oi + k] = p.idx[k] + ov;
      for (let k = 1; k < pos.length; k += 3) { if (pos[k] < minY) minY = pos[k]; if (pos[k] > maxY) maxY = pos[k]; }
      ov += pos.length / 3; oi += p.idx.length;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('aTile', new THREE.BufferAttribute(A, 1));
    g.setIndex(new THREE.BufferAttribute(I, 1));
    g.boundingBox = new THREE.Box3(new THREE.Vector3(-4000, minY, -4000), new THREE.Vector3(8000, maxY, 8000));
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(g, farMat);
    m.name = name;
    m.receiveShadow = true; m.castShadow = true;
    m.userData.tcShadowSet = true;
    m.userData.shadowMinDist = 400; // רק בשכבת הצל הרחוקה (render/shadows.js)
    group.add(m);
    return m;
  }
  function buildFar() {
    if (!farMat) return;
    const full = [], thinParts = [];
    const idx10 = tileIndex(LODS[2].segs >> 1), idx20 = tileIndex(OUTER.segs >> 1);
    tiles.forEach((t, i) => {
      const a = t.geo[2].attributes;
      full.push({ pos: a.position.array, nor: a.normal.array, idx: index[2], tile: i });
      thinParts.push(Object.assign(thin(a.position.array, a.normal.array, LODS[2].segs, LODS[2].skirt), { idx: idx10, tile: i }));
    });
    for (const d of outer) {
      full.push({ pos: d.pos, nor: d.nor, idx: outerIndex, tile: 64 });
      thinParts.push(Object.assign(thin(d.pos, d.nor, OUTER.segs, OUTER.skirt), { idx: idx20, tile: 64 }));
    }
    far = mergeFar(full, 'terrain_far');
    // low: הגרסה הדלילה + מקום לאריחים המפורטים — רשת אחת, אותו מערך "הסתרה"; רק אחת מהשתיים גלויה
    lowMesh = buildLow(thinParts);
    far.visible = !lowMode; lowMesh.visible = lowMode;
    // מעכשיו: אריח ברמה 2 — בתוך far
    for (const t of tiles) { const c = t.cur; t.cur = -1; show(t, c < 0 ? 2 : c); }
    if (lowMode) syncLow();
  }

  // ---------- low: השטח כולו ברשת אחת ----------
  // [החלק הדליל — קבוע][LOW_SLOTS תאים של SLOT_V קודקודים — האריחים המפורטים]; האינדקסים: החלק הדליל ואחריו,
  // צמודים, האינדקסים של התאים התפוסים שבתוך חרוט הראייה בלבד (drawRange). אריח שנכנס לתא — מעתיקים את
  // הקודקודים שלו לתא (העלאה חלקית, addUpdateRange); אזור האינדקסים נבנה מחדש רק כשקבוצת התאים הנראים
  // משתנה (מעבר בין רמות פירוט, או סיבוב המצלמה שמכניס/מוציא אריח של 500 מ') — כמה פעמים בדקה לכל היותר.
  // בלי הקצאות: כל המאגרים מוקצים פעם אחת כאן.
  const SLOT_V = Math.max(...LOW_DETAIL.map((l) => (LODS[l].segs + 1) ** 2 + 4 * LODS[l].segs));
  const SLOT_I = Math.max(...LOW_DETAIL.map((l) => index[l].length));
  const slotT = new Array(LOW_SLOTS).fill(null), slotL = new Int8Array(LOW_SLOTS).fill(-1);
  const slotBox = Array.from({ length: LOW_SLOTS }, () => new THREE.Box3());
  let lowFarV = 0, lowFarI = 0, lowDirty = false, lowVis = -1;
  const frustum = new THREE.Frustum(), frM = new THREE.Matrix4();
  function buildLow(parts) {
    let nv = 0, ni = 0;
    for (const p of parts) { nv += p.pos.length / 3; ni += p.idx.length; }
    lowFarV = nv; lowFarI = ni;
    const NV = nv + LOW_SLOTS * SLOT_V, NI = ni + LOW_SLOTS * SLOT_I;
    const P = new Float32Array(NV * 3), N = new Float32Array(NV * 3), A = new Float32Array(NV).fill(65);
    const I = NV > 65535 ? new Uint32Array(NI) : new Uint16Array(NI);
    let ov = 0, oi = 0;
    for (const p of parts) {
      P.set(p.pos, ov * 3); N.set(p.nor, ov * 3); A.fill(p.tile, ov, ov + p.pos.length / 3);
      for (let k = 0; k < p.idx.length; k++) I[oi + k] = p.idx[k] + ov;
      ov += p.pos.length / 3; oi += p.idx.length;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('aTile', new THREE.BufferAttribute(A, 1));
    g.setIndex(new THREE.BufferAttribute(I, 1));
    g.setDrawRange(0, lowFarI);
    g.boundingBox = new THREE.Box3(new THREE.Vector3(-4000, -100, -4000), new THREE.Vector3(8000, 400, 8000));
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(g, farMat);
    m.name = 'terrain_low';
    m.frustumCulled = false; // כל השטח; הסינון — של ה-GPU (קודקודים זולים, ~55 אלף לכל היותר)
    m.receiveShadow = true; m.castShadow = false; // בצל low (שכבה אחת, ‏110 מ') השטח לא הטיל צל ממילא
    m.userData.tcShadowSet = true;
    group.add(m);
    return m;
  }
  // מתאים את התאים לאריחים המפורטים (t.cur ∈ LOW_DETAIL) ובונה מחדש את אזור האינדקסים
  function syncLow() {
    lowDirty = false;
    const g = lowMesh.geometry, P = g.attributes.position, N = g.attributes.normal;
    for (let s = 0; s < LOW_SLOTS; s++) {
      const t = slotT[s];
      if (t && t.cur !== slotL[s]) { slotT[s] = null; slotL[s] = -1; t.ls = -1; }
    }
    for (const t of tiles) {
      if (t.cur === 2 || t.cur < 0 || t.ls >= 0) continue;
      let s = 0;
      while (s < LOW_SLOTS && slotT[s]) s++;
      if (s === LOW_SLOTS) { hide[t.tz * NT + t.tx] = 0; continue; } // אין תא פנוי (לא אמור לקרות) — נשאר ברשת הדלילה
      const src = t.geo[t.cur].attributes, v0 = (lowFarV + s * SLOT_V) * 3;
      slotT[s] = t; slotL[s] = t.cur; t.ls = s;
      slotBox[s].copy(t.geo[t.cur].boundingBox);
      P.array.set(src.position.array, v0); N.array.set(src.normal.array, v0);
      P.addUpdateRange(v0, src.position.array.length); N.addUpdateRange(v0, src.normal.array.length);
      P.needsUpdate = true; N.needsUpdate = true;
    }
    lowVis = -1; // האינדקסים — מחדש (cullLow)
  }
  // הסינון לפי חרוט הראייה (תא = אריח של 500 מ'); camera — מצלמת הציור (null → כל התאים)
  function cullLow(camera) {
    let mask = 0;
    if (camera) {
      camera.updateMatrixWorld(); // המצלמה כבר במקומה לפריים; three מעדכן אותה רק אחרי הסצנה
      frM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(frM, THREE.WebGLCoordinateSystem, camera.reversedDepth);
    }
    for (let s = 0; s < LOW_SLOTS; s++) if (slotT[s] && (!camera || frustum.intersectsBox(slotBox[s]))) mask |= 1 << s;
    if (mask === lowVis) return;
    lowVis = mask;
    const g = lowMesh.geometry, I = g.index, ia = I.array;
    let o = lowFarI;
    for (let s = 0; s < LOW_SLOTS; s++) {
      if (!(mask & (1 << s))) continue;
      const src = index[slotL[s]], base = lowFarV + s * SLOT_V;
      for (let k = 0, n = src.length; k < n; k++) ia[o + k] = src[k] + base;
      o += src.length;
    }
    I.clearUpdateRanges(); I.addUpdateRange(lowFarI, o - lowFarI); I.needsUpdate = true;
    g.setDrawRange(0, o);
  }

  // כל האריחים ברמה הגסה — מיד (או ב-Workers ומחכים)
  // low — איכות low: הרמה הקרובה ליד נקודת ההתחלה היא תא 3
  async function prepare(spawn, low = false) {
    lowMode = !!low;
    const s0 = low ? 3 : 0, D0 = low ? LOW.d0 : LODS[0].dist, D1 = low ? LOW.d1 : LODS[1].dist;
    if (!workers.length) {
      for (const t of tiles) { buildSync(t, 2); show(t, 2); }
      buildFar();
      return;
    }
    const jobs = tiles.map((t) => requestAsync(`${t.tx}_${t.tz}_2`, params(t, 2)).then((m) => { t.geo[2] = makeGeo(m, t.x0, t.z0, TILE, index[2]); show(t, 2); stats.workerBuilds++; }));
    // ליד נקודת ההתחלה — גם פירוט גבוה
    if (spawn) for (const t of tiles) {
      const d = distTo(t, spawn.x, 3, spawn.z);
      if (d < D0) jobs.push(requestAsync(`${t.tx}_${t.tz}_${s0}`, params(t, s0)).then((m) => { t.geo[s0] = makeGeo(m, t.x0, t.z0, TILE, index[s0]); }));
      else if (d < D1) jobs.push(requestAsync(`${t.tx}_${t.tz}_1`, params(t, 1)).then((m) => { t.geo[1] = makeGeo(m, t.x0, t.z0, TILE, index[1]); }));
    }
    await Promise.all(jobs);
    buildFar();
  }

  function distTo(t, x, y, z) {
    const dx = Math.max(t.x0 - x, 0, x - (t.x0 + TILE)), dz = Math.max(t.z0 - z, 0, z - (t.z0 + TILE));
    const g = t.geo[2] || t.geo[1] || t.geo[0];
    const top = g ? g.boundingBox.max.y : 10;
    const dy = Math.max(0, y - top);
    return Math.hypot(dx, dz, dy * 0.8);
  }

  let dirty = true, lowMode = false;
  const lastCam = new THREE.Vector3(1e9, 0, 0);
  const LD = [0, 0, Infinity];
  const NEAR_ORDER = [1, -1, 2, -2];
  // sync — לבנות מיד את מה שחסר (מצב בדיקה, או קפיצה גדולה של המצלמה)
  // lodK — מקדם למרחקי רמות הפירוט לפי האיכות (סבב 3); low — איכות low: מרחקים משלה, תא 3 קרוב ו-far הדליל (סבב 4)
  // בלי הקצאות בפריים: הפרמטרים בנפרד ולא באובייקט
  let lastK = 1;
  // camera — מצלמת הציור (לסינון האריחים המפורטים של low לפי חרוט הראייה)
  function update(cam, sync = false, lodK = 1, low = false, camera = null) {
    relod(cam, sync, lodK, low);
    if (lowMode && lowMesh) cullLow(camera);
  }
  function relod(cam, sync, lodK, low) {
    if (lodK !== lastK || low !== lowMode) {
      lastK = lodK; dirty = true;
      if (low !== lowMode) {
        lowMode = low;
        if (far) {
          far.visible = !low; lowMesh.visible = low;
          // מעבר בין low לשאר: כל האריחים מוצגים מחדש במצב החדש; התאים של low מתפנים
          for (const t of tiles) { t.cur = -1; t.ls = -1; t.mesh.visible = false; }
          slotT.fill(null); slotL.fill(-1); lowVis = -1;
        }
      }
    }
    if (!dirty && cam.distanceToSquared(lastCam) < 4 && !sync) return;
    const D0 = low ? LOW.d0 : LODS[0].dist * lodK, D1 = low ? LOW.d1 : LODS[1].dist * lodK;
    LD[0] = D0; LD[1] = D1;
    const s0 = low ? 3 : 0;
    dirty = false;
    lastCam.copy(cam);
    stats.low = low;
    stats.lod[0] = stats.lod[1] = stats.lod[2] = 0;
    let syncBudget = workers.length ? 0 : 1; // בלי Worker: אריח אחד לפריים
    for (const t of tiles) {
      const d = distTo(t, cam.x, cam.y, cam.z);
      let want = d < D0 ? 0 : d < D1 ? 1 : 2; // רמה
      // היסטרזיס: לא לרדת ברמה עד 60 מ' אחרי הגבול
      const curL = t.cur >= 0 ? LEVEL[t.cur] : -1;
      if (curL >= 0 && curL < want && d < LD[curL] + 60) want = curL;
      const ws = want === 0 ? s0 : want; // התא
      if (!t.geo[ws]) {
        if (sync || test) buildSync(t, ws);
        else if (workers.length) buildAsync(t, ws);
        else if (syncBudget > 0) { syncBudget--; buildSync(t, ws); }
        else dirty = true;
      }
      let l = ws, lv = want;
      if (!t.geo[l]) { // הכי קרוב שיש (קודם בתאים של האיכות הנוכחית, ואז תא 0/3 של האיכות האחרת)
        l = -1;
        for (const o of NEAR_ORDER) {
          const k = want + o;
          if (k < 0 || k > 2) continue;
          const sk = k === 0 ? s0 : k;
          if (t.geo[sk]) { l = sk; lv = k; break; }
          if (k === 0 && t.geo[3 - s0]) { l = 3 - s0; lv = 0; break; }
        }
      }
      if (l >= 0) { show(t, l); stats.lod[lv]++; }
      // שחרור פירוט גבוה רחוק (וגם התא הקרוב של האיכות האחרת)
      if (t.geo[0] && (d > 1700 || low) && t.cur !== 0) { t.geo[0].dispose(); t.geo[0] = null; }
      if (t.geo[3] && (d > 1700 || !low) && t.cur !== 3) { t.geo[3].dispose(); t.geo[3] = null; }
      // גם רמה 1 (סבב 3): בנסיעה ארוכה כל האריחים היו נשארים בפירוט בינוני בזיכרון ה-GPU
      if (t.geo[1] && d > LODS[1].dist + 900 && t.cur !== 1) { t.geo[1].dispose(); t.geo[1] = null; }
    }
    if (lowMode && lowMesh && lowDirty) syncLow();
  }

  return {
    group,
    stats,
    prepare,
    update,
    dispose() {
      for (const w of workers) w.terminate();
      for (const t of tiles) for (const g of t.geo) if (g) g.dispose();
      if (far) { far.geometry.dispose(); lowMesh.geometry.dispose(); }
      if (farMat) farMat.dispose();
    },
  };
}
