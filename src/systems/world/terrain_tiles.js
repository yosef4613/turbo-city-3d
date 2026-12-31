// אריחי השטח: 8×8 אריחים של 500 מ' על כל העיר, בשלוש רמות פירוט (128 / 48 / 20 קטעים — ~3.9 / 10.4 / 25 מ'),
// לפי המרחק מהמצלמה. מסביב — 8 אריחים גדולים (4 ק"מ, ‏100 מ') עד האופק.
//
// סטרימינג בלי תקיעות (סבב 6, r6-flow — HD 620 / i7-7600U: אף פריים ארוך בגלל השטח בנסיעה בין אזורים):
//  · הבנייה — תמיד ב-Web Worker (שניים), הקרוב קודם, עד MAX_INFLIGHT בקשות פתוחות לכל Worker (העדיפות נקבעת
//    מחדש כשהמצלמה זזה). בלי בנייה סינכרונית בחוט הראשי — גם לא בקפיצה (teleport): עד שהאריח מגיע, מוצגת הרמה
//    הקרובה שכבר יש (רמה 2 תמיד קיימת).
//  · תוצאות ה-Worker נכנסות לתור ומשולבות אחת לפריים.
//  · העלאה ל-GPU — אריח אחד לפריים, הקרוב קודם: ב-medium/high — מעבר לגאומטריה שעוד לא הועלתה (האריח מצויר
//    בפריים הזה גם מחוץ לחרוט הראייה, כדי שההעלאה תקרה עכשיו ולא כשהמצלמה מסתובבת אל כמה אריחים יחד);
//    ב-low — מילוי תא אחד של lowMesh. מאגר האינדקסים של כל רמה — אחד, משותף לכל האריחים שלה
//    (קודם כל גאומטריה העלתה עותק משלה: ‎~200 ק"ב באריח של 128 קטעים).
//  · low: אזור האינדקסים של התאים משתנה בבלוק אחד בכל פעם (הוספה בקצה; הסרה — הבלוק האחרון עובר לחור),
//    ולא נבנה מחדש כולו בכל שינוי בחרוט הראייה.
//  · שחרור (dispose) — אחד לפריים.
//  "פריים" = ציור של הרשת המאוחדת (far / lowMesh) במצלמה הראשית (onAfterRender) — update נקרא כמה פעמים בפריים.
// במצב בדיקה (?test) — הכול מיד וסינכרונית, בלי תקציבים, כדי שהצילום יהיה מדויק כבר בפריים הראשון.
// ‎?test&tworker — מתג בדיקה בלבד: המסלול של המשחק גם במצב בדיקה (המדידה: tests/perf/r6-flow/terrain_drive.mjs).
import * as THREE from 'three';
import { buildTile, tileIndex, perimeter } from './terrain_gen.js';
import { buildSiteGround } from './site_ground.js';
import { SITE } from '../../shared/homesite.js';
import { NORTH } from '../../shared/north.js';
import { makeOrders, pickRange, tileBlocks, blockTops, frustumOf, cullTile } from './terrain_cull.js';

const TILE = 500, NT = 8;
// הצפון (r8-north): עוד 4×2 אריחים מעבר לקצה הצפוני, באותם כללים. מזהי ה"הסתרה": האריחים, ואחריהם הטבעת החיצונית ו-low
const NX0 = NORTH.x0 / TILE, NX1 = NORTH.x1 / TILE, NZ0 = NORTH.z0 / TILE;
const NTILES = NT * NT + (NX1 - NX0) * -NZ0;
export const OUT_ID = NTILES, LOW_ID = NTILES + 1;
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
// סטרימינג (סבב 6)
const MAX_INFLIGHT = 2; // בקשות פתוחות לכל Worker
const LOW_OUT = 30; // low: קריאות update (~15 פריימים) שתא מחוץ לחרוט הראייה לפני שהבלוק שלו יוצא מהציור
const STALL = 12; // קריאות update בלי ציור במצלמה הראשית → "פריים" חדש בכל זאת (שהסטרימינג לא ייתקע)
// מרחק השחרור של כל תא (רמה 2 — לעולם לא)
const FREE_D = [1700, LODS[1].dist + 900, Infinity, 1700];

function hasParam(k) {
  try {
    const s = globalThis.location && globalThis.location.search;
    return !!s && new URLSearchParams(s).has(k);
  } catch (e) {
    return false;
  }
}

// occluder() — { cam, seen(x0, x1, z0, z1, top) } של הפריים, או null (city)
export function createTerrainTiles({ material, masks, test, log, occluder = () => null }) {
  const group = new THREE.Group();
  group.name = 'world-terrain';
  // השטח לא זז לעולם (world לא מזיז את הקבוצה שלו ולא את world-terrain): המטריצות נקבעות פעם אחת, ו-three לא
  // מחשב אותן מחדש בכל פריים (compose + הכפלה) לקבוצה, ל-64 האריחים, ל-far ול-lowMesh. matrixWorld נשאר
  // היחידה — נכון כל עוד הקבוצה ואבותיה במקום. אם פעם יזיזו את world — להסיר את זה
  const freeze = (o) => { o.updateMatrix(); o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false; };
  freeze(group);
  const road = masks ? masks.road : null, NA = masks ? 2048 : 0;
  // now — מצב בדיקה: הכול מיד (בנייה בחוט הראשי, בלי תקציבים). ‎&tworker — המסלול של המשחק גם במצב בדיקה
  const now = !!test && !hasParam('tworker');
  // האינדקסים: מערך אחד לכל רמה, ו-BufferAttribute אחד משותף לכל הגאומטריות שלה — מאגר אחד ב-GPU לכל רמה.
  // לפני dispose של גאומטריה מנתקים ממנה את האינדקס (drop), כדי ש-three לא ימחק את המאגר המשותף — חוץ
  // מהאחרונה של הרמה (אז המאגר משתחרר איתה, ויועלה מחדש בפעם הבאה שצריך)
  const index = LODS.map((l) => tileIndex(l.segs));
  const indexAttr = index.map((a) => new THREE.BufferAttribute(a, 1));
  const live = new Int32Array(NS);
  const outerIndex = tileIndex(OUTER.segs);
  const tiles = [];
  // builds — בניות בחוט הראשי; uploads — מעברים שחיכו לתקציב ההעלאה; queued — תוצאות בתור + מעברים שממתינים
  const stats = { lod: [0, 0, 0], builds: 0, workerBuilds: 0, pending: 0, queued: 0, workers: 0, low: false, uploads: 0, frames: 0 };

  function makeGeo(data, t, l) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(data.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(data.nor, 3));
    g.setIndex(indexAttr[l]);
    g.boundingBox = new THREE.Box3(new THREE.Vector3(t.x0, data.minY, t.z0), new THREE.Vector3(t.x0 + TILE, data.maxY, t.z0 + TILE));
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    g.userData.up = false; // כבר צוירה (= הועלתה ל-GPU) — onTileDrawn
    live[l]++;
    return g;
  }
  function drop(t, l) {
    const g = t.geo[l];
    t.geo[l] = null;
    if (--live[l] > 0) g.index = null;
    g.dispose();
  }

  // ---------- Workers ----------
  const workers = [];
  const ready = []; // תוצאות שהגיעו — משולבות אחת לפריים (update)
  let rr = 0, inflight = 0, prepDone = null;
  // אותו אובייקט לכל בקשה (postMessage מעתיק אותו) — גם הפרמטרים של בנייה בחוט הראשי
  const req = { type: 'tile', key: 0, x0: 0, z0: 0, size: TILE, segs: 0, sink: 0, skirt: 0 };
  function setReq(t, l) {
    const L = LODS[l];
    req.key = t.i * NS + l; req.x0 = t.x0; req.z0 = t.z0; req.segs = L.segs; req.sink = L.sink; req.skirt = L.skirt;
    return req;
  }
  function onResult(e) {
    ready.push(e.data);
    if (prepDone) {
      while (ready.length) integrate(ready.shift(), true);
      if (!inflight) { const f = prepDone; prepDone = null; f(); }
    }
  }
  function onWorkerFail() {
    // Worker נכשל — ממשיכים בחוט הראשי (אריח אחד לפריים); הבקשות הפתוחות בטלות
    for (const w of workers) w.terminate();
    workers.length = 0; inflight = 0; stats.pending = 0; stats.workers = 0;
    for (const t of tiles) t.pend.fill(false);
    dirty = true;
    if (prepDone) { const f = prepDone; prepDone = null; f(); }
  }
  if (!now && typeof Worker !== 'undefined') {
    try {
      for (let i = 0; i < 2; i++) {
        const w = new Worker(new URL('./terrain_worker.js', import.meta.url), { type: 'module' });
        w.onmessage = onResult;
        w.onerror = onWorkerFail;
        if (road) w.postMessage({ type: 'init', road, NA });
        workers.push(w);
      }
    } catch (e) {
      for (const w of workers) w.terminate();
      workers.length = 0;
    }
  }
  stats.workers = workers.length;
  function post(t, l) {
    t.pend[l] = true;
    inflight++; stats.pending = inflight;
    workers[rr++ % workers.length].postMessage(setReq(t, l));
  }
  // prep — בזמן prepare (מסך הטעינה): הכול נכנס מיד
  function integrate(m, prep) {
    const t = tiles[(m.key / NS) | 0], l = m.key % NS;
    if (!t.pend[l]) return; // בקשה שבוטלה (Worker שנכשל)
    t.pend[l] = false;
    inflight--; stats.pending = inflight;
    if (t.geo[l]) return;
    // תוצאה שכבר לא צריך (המצלמה התרחקה בזמן הבנייה, או שהאיכות התחלפה) — לא נכנסת
    if (!prep && (distTo(t, lastCam.x, lastCam.y, lastCam.z) > FREE_D[l] || (lowMode ? l === 0 : l === 3))) return;
    t.geo[l] = makeGeo(m, t, l);
    stats.workerBuilds++;
    dirty = true;
  }

  // החומר של הרשתות המאוחדות (far, ו-lowMesh של low): החומר המלא שהפרטים הקרובים שלו דועכים עם המרחק (TC_FADE) —
  // מעבר ל-320 מ' זהה לגרסה הקלה, כך שגם far (תמיד רחוק) נראה בדיוק כמו קודם. תוכנית אחת לשתיהן (סבב 4)
  const farMat = material.userData.merged ? material.userData.merged(true) : null;
  const hide = farMat ? farMat.userData.hide.value : null;

  // ---------- האריחים ----------
  // צויר (במצלמה כלשהי) — הגאומטריה כבר ב-GPU
  function onTileDrawn(r, s, c, geometry) { geometry.userData.up = true; }
  // האריחים המפורטים (128 / 48 קטעים): רק הגושים שנראים (terrain_cull.js). ‏?tcull=0 — כמו קודם
  let cull = !hasParam('tcull');
  const NBLOCK = [8, 4], blocks = [null, null], tileFr = new THREE.Frustum();
  function onTileDraw(t, camera) {
    const l = t.cur, g = t.mesh.geometry;
    if (l > 1 || g !== t.geo[l]) return;
    if (!cull) { if (g.drawRange.count !== Infinity) { g.setIndex(indexAttr[l]); g.setDrawRange(0, Infinity); } return; }
    const B = blocks[l] || (blocks[l] = tileBlocks(LODS[l].segs, NBLOCK[l], index[l], perimeter(LODS[l].segs)));
    const top = g.userData.tops || (g.userData.tops = blockTops(B, g.attributes.position.array));
    cullTile(g, B, t.x0, t.z0, TILE, g.boundingBox.min.y, top, camera, frustumOf(tileFr, camera), occluder());
  }
  const cellsOf = [];
  for (let tz = 0; tz < NT; tz++) for (let tx = 0; tx < NT; tx++) cellsOf.push([tx, tz]);
  for (let tz = NZ0; tz < 0; tz++) for (let tx = NX0; tx < NX1; tx++) cellsOf.push([tx, tz]);
  cellsOf.forEach(([tx, tz], ti) => {
    // החומר ההתחלתי — של הרשת המאוחדת: ב-low האריח לא מצויר בעצמו לעולם, והקומפילציה מראש של render (גם רשתות
    // מוסתרות) לא תוסיף בגללו תוכנית; כשהאריח מוצג (לא low) — showMid() קובע את החומר
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), farMat || material);
    // צל השטח (סבב 3): האריחים המפורטים לא מטילים צל — במקומם הרשת הגסה של כל השטח (far, ‏~77 אלף משולשים)
    // מטילה צל רק בשכבת הצל הרחוקה (צללי גבעות ארוכים). קודם האריחים (500 מ', פירוט מלא) היו כ-2/3 מכל
    // משולשי מעברי הצל, בכל שכבה — ובעיר השטוחה השטח כמעט לא מטיל צל על עצמו קרוב למצלמה
    mesh.castShadow = false; mesh.receiveShadow = true;
    mesh.userData.tcShadowSet = true;
    mesh.name = `terrain_${tx}_${tz}`;
    mesh.visible = false;
    mesh.onAfterRender = onTileDrawn;
    freeze(mesh);
    group.add(mesh);
    // cur — התא המוצג (low: התא שבתוך lowMesh, או 2); ls — התא של low (slot); d — המרחק בעדכון האחרון;
    // need — התא שחסר ועוד לא התבקש
    const t = { i: ti, tx, tz, x0: tx * TILE, z0: tz * TILE, geo: new Array(NS).fill(null), pend: new Array(NS).fill(false), cur: -1, ls: -1, d: 0, need: -1, mesh };
    mesh.onBeforeRender = (r, s, camera) => onTileDraw(t, camera);
    tiles.push(t);
  });
  function buildSync(t, l) {
    t.geo[l] = makeGeo(buildTile(setReq(t, l), road, NA), t, l);
    stats.builds++;
  }
  // רמה 2 (הרחוקה) מצוירת כרשת מאוחדת אחת (far) לכל האריחים + הטבעת החיצונית; אריח בפירוט גבוה "מוסתר" בה
  const midMat = material.userData.lite || null;
  let far = null, lowMesh = null;
  // medium/high (ולפני far): l — התא; תא 2 — בתוך far
  function showMid(t, l) {
    if (l === 2 && far) {
      t.mesh.visible = false;
      hide[t.i] = 0;
    } else {
      t.mesh.geometry = t.geo[l];
      t.mesh.material = LEVEL[l] === 0 || !midMat ? material : midMat;
      t.mesh.visible = true;
      if (hide) hide[t.i] = 1;
    }
    t.cur = l;
  }
  // רמה 2 לכל האריחים בסוף prepare (לפני far) — כמו קודם: ב-low בלי לגעת בחומר
  function initShow(t) {
    t.mesh.geometry = t.geo[2];
    if (lowMode && farMat) { t.mesh.visible = false; hide[t.i] = 0; t.cur = 2; } else { t.cur = -1; showMid(t, 2); }
  }

  // האריחים החיצוניים (סביב העיר, עד האופק)
  const outer = [];
  for (const ox of [-1, 0, 1]) for (const oz of [-1, 0, 1]) {
    if (!ox && !oz) continue;
    const x0 = ox < 0 ? -4000 : ox > 0 ? 4000 : 0, z0 = oz < 0 ? -4000 : oz > 0 ? 4000 : 0;
    if (!ox && oz < 0) continue;
    outer.push(Object.assign(buildTile({ x0, z0, size: 4000, segs: OUTER.segs, sink: 0, skirt: OUTER.skirt }, null, 0), { segs: OUTER.segs }));
  }
  // האריח הצפוני — בגושים של 1000 מ', בלי המקום של אריחי הצפון; השורה שליד הרכס בפירוט כפול
  for (let x0 = 0; x0 < 4000; x0 += 1000) for (let z0 = -4000; z0 < 0; z0 += 1000) {
    if (z0 >= NORTH.z0 && x0 >= NORTH.x0 && x0 < NORTH.x1) continue;
    const segs = z0 >= -2000 ? 20 : 10;
    outer.push(Object.assign(buildTile({ x0, z0, size: 1000, segs, sink: 0, skirt: OUTER.skirt }, null, 0), { segs }));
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
    m.onAfterRender = onMainDrawn;
    sortFar(m, parts, I);
    freeze(m);
    group.add(m);
    return m;
  }
  // r4-fast2x: far הוא רשת אחת לכל המפה (~100 אלף משולשים), וקודם צויר כולו תמיד, גם מה שמאחורי המצלמה. עכשיו האינדקס
  // שמור ב-4 סדרים (החלקים ממוינים לאורך 4 כיוונים), ולפני כל ציור נבחר הסדר שבו הטווח הרציף שמכסה את כל החלקים
  // שבחרוט הראייה הוא הקצר ביותר. אותה קריאת ציור אחת, אותם פיקסלים, ~45% מהמשולשים בממוצע. מעבר הצל — תמיד הכול
  // (גבעה מחוץ למסך עדיין מטילה צל לתוכו). בלי הקצאות בפריים.
  function sortFar(m, parts, I) {
    const g = m.geometry, n = parts.length;
    const box = parts.map((p) => { const b = new THREE.Box3().setFromArray(p.pos); return b.expandByScalar(0.5); });
    const cx = box.map((b) => (b.min.x + b.max.x) / 2), cz = box.map((b) => (b.min.z + b.max.z) / 2);
    const src = new Int32Array(n + 1);
    for (let i = 0; i < n; i++) src[i + 1] = src[i] + parts[i].idx.length;
    const orders = makeOrders(n, cx, cz, (i) => I.subarray(src[i], src[i + 1]), g.attributes.position.count > 65535 ? Uint32Array : Uint16Array);
    const vis = new Uint8Array(n), fr = new THREE.Frustum();
    const all = () => { g.setIndex(orders[0].attr); g.setDrawRange(0, I.length); };
    all();
    m.onBeforeShadow = all;
    m.onBeforeRender = (renderer, scene, camera) => {
      if (camera.isArrayCamera || camera.isCubeCamera) { all(); return; }
      frustumOf(fr, camera);
      const O = cull ? occluder() : null, on = O && O.cam === camera ? O : null;
      // אריח שמוצג בפירוט גבוה (hide) — השיידר ממילא מוחק אותו כאן. מאחורי הבניינים — לא נראה (city/occlusion.js)
      for (let i = 0; i < n; i++) {
        const b = box[i];
        vis[i] = (parts[i].tile < NTILES && hide[parts[i].tile]) || !fr.intersectsBox(b) || (on && !on.seen(b.min.x, b.max.x, b.min.z, b.max.z, b.max.y)) ? 0 : 1;
      }
      const bn = pickRange(g, orders, n, vis);
      stats.farTris = bn / 3;
    };
  }
  let site = null; // הקרקע סביב בית השכן (site_ground.js)
  function buildFar() {
    if (!farMat) return;
    const full = [], thinParts = [];
    const idx10 = tileIndex(LODS[2].segs >> 1), idxOf = new Map(), idxFor = (n) => { let a = idxOf.get(n); if (!a) idxOf.set(n, (a = n === OUTER.segs ? outerIndex : tileIndex(n))); return a; };
    tiles.forEach((t, i) => {
      const a = t.geo[2].attributes;
      full.push({ pos: a.position.array, nor: a.normal.array, idx: index[2], tile: i });
      thinParts.push(Object.assign(thin(a.position.array, a.normal.array, LODS[2].segs, LODS[2].skirt), { idx: idx10, tile: i }));
    });
    for (const d of outer) {
      full.push({ pos: d.pos, nor: d.nor, idx: idxFor(d.segs), tile: OUT_ID });
      thinParts.push(Object.assign(thin(d.pos, d.nor, d.segs, OUTER.skirt), { idx: idxFor(d.segs >> 1), tile: OUT_ID }));
    }
    far = mergeFar(full, 'terrain_far');
    // low: הגרסה הדלילה + מקום לאריחים המפורטים — רשת אחת, אותו מערך "הסתרה"; רק אחת מהשתיים גלויה
    lowMesh = buildLow(thinParts);
    far.visible = !lowMode; lowMesh.visible = lowMode;
    placeTiles();
    if (!site) group.add((site = buildSiteGround(lowMode ? farMat : material, road, NA)));
    // מעכשיו: אריח ברמה 2 — בתוך far (ב-low: בחלק הדליל של lowMesh — initShow כבר הסתיר)
    if (!lowMode) for (const t of tiles) { t.cur = -1; showMid(t, 2); }
  }

  // ---------- low: השטח כולו ברשת אחת ----------
  // הקודקודים: [החלק הדליל — קבוע][LOW_SLOTS תאים של SLOT_V קודקודים — האריחים המפורטים]. אריח שנכנס לתא —
  // מעתיקים את הקודקודים שלו לתא (העלאה חלקית, addUpdateRange), תא אחד לפריים.
  // האינדקסים: [בלוקים של 48 קטעים ← גדלים אחורה][החלק הדליל — קבוע][בלוקים של 64 קטעים → גדלים קדימה];
  // הציור (drawRange) — מהבלוק הראשון של 48 עד האחרון של 64: רק התאים שבתוך חרוט הראייה. הוספת תא — בלוק
  // בקצה; הסרה — הבלוק האחרון באותו צד עובר לחור (copyWithin). כל שינוי = בלוק אחד (≤ ‎55 ק"ב).
  // hide[אריח] = 1 בדיוק כשהבלוק שלו בציור (אחרת — מצויר בחלק הדליל), כך שאין חור ואין כפילות בשום שלב.
  // בלי הקצאות: כל המאגרים מוקצים פעם אחת כאן.
  const SLOT_V = Math.max(...LOW_DETAIL.map((l) => (LODS[l].segs + 1) ** 2 + 4 * LODS[l].segs));
  const slotT = new Array(LOW_SLOTS).fill(null), slotL = new Int8Array(LOW_SLOTS).fill(-1);
  const slotBox = Array.from({ length: LOW_SLOTS }, () => new THREE.Box3());
  const slotK = new Int8Array(LOW_SLOTS).fill(-1), slotOn = new Uint8Array(LOW_SLOTS), slotOut = new Int16Array(LOW_SLOTS);
  const regS = [new Int8Array(LOW_SLOTS), new Int8Array(LOW_SLOTS)], regN = [0, 0]; // 0 — 64 קטעים, 1 — 48
  let lowFarV = 0, lowFarI = 0, FS = 0, B3 = 0, B1 = 0;
  const frustum = new THREE.Frustum(), frM = new THREE.Matrix4();
  function buildLow(parts) {
    let nv = 0, ni = 0;
    for (const p of parts) { nv += p.pos.length / 3; ni += p.idx.length; }
    lowFarV = nv; lowFarI = ni;
    B3 = index[3].length; B1 = index[1].length; FS = LOW_SLOTS * B1;
    const NV = nv + LOW_SLOTS * SLOT_V, NI = FS + ni + LOW_SLOTS * B3;
    const P = new Float32Array(NV * 3), N = new Float32Array(NV * 3), A = new Float32Array(NV).fill(LOW_ID);
    const I = NV > 65535 ? new Uint32Array(NI) : new Uint16Array(NI);
    let ov = 0, oi = FS;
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
    g.setDrawRange(FS, lowFarI);
    g.boundingBox = new THREE.Box3(new THREE.Vector3(-4000, -100, -4000), new THREE.Vector3(8000, 400, 8000));
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(g, farMat);
    m.name = 'terrain_low';
    m.frustumCulled = false; // כל השטח; הסינון — של ה-GPU (קודקודים זולים, ~55 אלף לכל היותר)
    m.receiveShadow = true; m.castShadow = false; // בצל low (שכבה אחת, ‏110 מ') השטח לא הטיל צל ממילא
    m.userData.tcShadowSet = true;
    m.onAfterRender = onMainDrawn;
    freeze(m);
    group.add(m);
    return m;
  }
  const blockAt = (r, k) => (r === 0 ? FS + lowFarI + k * B3 : FS - (k + 1) * B1);
  function setRange() {
    lowMesh.geometry.setDrawRange(FS - regN[1] * B1, regN[1] * B1 + lowFarI + regN[0] * B3);
  }
  function addBlock(s) {
    const I = lowMesh.geometry.index, ia = I.array, r = slotL[s] === 3 ? 0 : 1, k = regN[r]++, o = blockAt(r, k);
    const src = index[slotL[s]], base = lowFarV + s * SLOT_V;
    for (let j = 0, n = src.length; j < n; j++) ia[o + j] = src[j] + base;
    I.addUpdateRange(o, src.length); I.needsUpdate = true;
    regS[r][k] = s; slotK[s] = k; slotOn[s] = 1;
    hide[slotT[s].i] = 1;
    setRange();
  }
  function removeBlock(s) {
    const I = lowMesh.geometry.index, r = slotL[s] === 3 ? 0 : 1, k = slotK[s], last = --regN[r];
    if (k !== last) {
      const len = r === 0 ? B3 : B1, from = blockAt(r, last), to = blockAt(r, k);
      I.array.copyWithin(to, from, from + len);
      I.addUpdateRange(to, len); I.needsUpdate = true;
      const m = regS[r][last];
      regS[r][k] = m; slotK[m] = k;
    }
    slotOn[s] = 0; slotK[s] = -1;
    hide[slotT[s].i] = 0;
    setRange();
  }
  // הקודקודים של האריח (תא l שלו) לתוך התא s של lowMesh; הבלוק — ב-cullLow (באותה קריאה), אם בחרוט הראייה
  function fill(s, t, l) {
    const g = lowMesh.geometry, P = g.attributes.position, N = g.attributes.normal;
    const src = t.geo[l].attributes, v0 = (lowFarV + s * SLOT_V) * 3;
    slotT[s] = t; slotL[s] = l; slotOut[s] = 0; t.ls = s;
    slotBox[s].copy(t.geo[l].boundingBox);
    P.array.set(src.position.array, v0); N.array.set(src.normal.array, v0);
    P.addUpdateRange(v0, src.position.array.length); N.addUpdateRange(v0, src.normal.array.length);
    P.needsUpdate = true; N.needsUpdate = true;
  }
  function freeSlot(s) {
    const t = slotT[s];
    if (slotOn[s]) removeBlock(s);
    slotT[s] = null; slotL[s] = -1; t.ls = -1;
  }
  // low: האריח מוצג בתא l (2 — בחלק הדליל)
  function setLow(t, l) {
    if (l === 2) {
      if (t.ls >= 0) freeSlot(t.ls);
      t.cur = 2;
      return;
    }
    let s = t.ls;
    if (s >= 0) {
      if (slotOn[s]) removeBlock(s); // רמה אחרת באותו תא: הבלוק הישן יוצא, החדש נכנס ב-cullLow — באותה קריאה
    } else {
      s = 0;
      while (s < LOW_SLOTS && slotT[s]) s++;
      if (s === LOW_SLOTS) { t.cur = 2; return; } // אין תא פנוי (לא אמור לקרות) — נשאר ברשת הדלילה
    }
    fill(s, t, l);
    t.cur = l;
  }
  // הסינון לפי חרוט הראייה (תא = אריח של 500 מ'); camera — מצלמת הציור (null → כל התאים). תא שנכנס לחרוט —
  // מיד; תא שיצא — אחרי LOW_OUT קריאות, אחד בכל פעם (במצב "מיד" — מיד)
  function cullLow(camera) {
    if (camera) {
      camera.updateMatrixWorld(); // המצלמה כבר במקומה לפריים; three מעדכן אותה רק אחרי הסצנה
      frM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(frM, THREE.WebGLCoordinateSystem, camera.reversedDepth);
    }
    let removed = false;
    for (let s = 0; s < LOW_SLOTS; s++) {
      if (!slotT[s]) continue;
      if (!camera || frustum.intersectsBox(slotBox[s])) {
        slotOut[s] = 0;
        if (!slotOn[s]) addBlock(s);
      } else if (slotOn[s] && (now || (++slotOut[s] > LOW_OUT && !removed))) {
        removeBlock(s);
        removed = true;
      }
    }
  }
  // ב-low האריח עצמו לא מצויר לעולם (lowMesh מצייר את כולם): כל האריחים יוצאים מהסצנה, ו-three לא סורק אותם בכל מעבר
  function placeTiles() { const out = lowMode && !!lowMesh && !test; for (const t of tiles) if (out) group.remove(t.mesh); else if (!t.mesh.parent) group.add(t.mesh); }
  function switchMode(low) {
    lowMode = low;
    if (!far) return;
    placeTiles();
    far.visible = !low; lowMesh.visible = low;
    if (site) site.material = low ? farMat : material;
    // מעבר בין low לשאר: כל האריחים מוצגים מחדש במצב החדש (לפי התקציב, הקרוב קודם); התאים של low מתפנים
    for (const t of tiles) { t.cur = -1; t.ls = -1; t.mesh.visible = false; t.mesh.frustumCulled = true; hide[t.i] = 0; }
    slotT.fill(null); slotL.fill(-1); slotK.fill(-1); slotOn.fill(0); slotOut.fill(0);
    regN[0] = regN[1] = 0;
    setRange();
    upT = null;
  }

  // כל האריחים ברמה הגסה (Workers, או בחוט הראשי) — ומחכים; ליד נקודת ההתחלה — גם הפירוט הקרוב
  // low — איכות low: הרמה הקרובה ליד נקודת ההתחלה היא תא 3
  async function prepare(spawn, low = false) {
    lowMode = !!low;
    const s0 = low ? 3 : 0, D0 = low ? LOW.d0 : LODS[0].dist, D1 = low ? LOW.d1 : LODS[1].dist;
    if (workers.length) {
      await new Promise((resolve) => {
        prepDone = resolve;
        for (const t of tiles) {
          post(t, 2);
          if (!spawn) continue;
          const d = distTo(t, spawn.x, 3, spawn.z);
          if (d < D0) post(t, s0);
          else if (d < D1) post(t, 1);
        }
      });
    }
    // בלי Worker (מצב בדיקה), או Worker שנכשל באמצע — בחוט הראשי
    for (const t of tiles) if (!t.geo[2]) buildSync(t, 2);
    for (const t of tiles) initShow(t);
    buildFar();
    // העדכון הראשון — הכול בבת אחת (עוד לפני שהמשחק מתחיל)
    dirty = true; free = !now;
  }

  // המרחק מהמצלמה (בלי Math.hypot — איטי ומקצה)
  function distTo(t, x, y, z) {
    const dx = Math.max(t.x0 - x, 0, x - (t.x0 + TILE)), dz = Math.max(t.z0 - z, 0, z - (t.z0 + TILE));
    const g = t.geo[2] || t.geo[1] || t.geo[0];
    const top = g ? g.boundingBox.max.y : 10;
    const dy = Math.max(0, y - top) * 0.8;
    return Math.sqrt(dx * dx + dz * dz + dy * dy);
  }

  let dirty = true, lowMode = false, free = false, deferred = 0;
  const lastCam = new THREE.Vector3(1e9, 0, 0);
  const LD = [0, 0, Infinity];
  const NEAR_ORDER = [1, -1, 2, -2];
  // "פריים": tick עולה כשהרשת המאוחדת מצוירת במצלמה הראשית. התקציבים — פעולה אחת לכל tick מכל סוג:
  // העלאה (upTick), שילוב תוצאה (intTick), שחרור (dropTick), בנייה בחוט הראשי בלי Worker (buildTick)
  let tick = 0, seen = -1, calls = 0, mainCam = null;
  let upTick = -1, intTick = -1, dropTick = -1, buildTick = -1, upT = null;
  function onMainDrawn(r, s, camera) { if (camera === mainCam) tick++; }
  // sync — במצב בדיקה: לעדכן גם בלי תזוזה (world מעביר אותו תמיד במצב בדיקה, ובקפיצה גדולה). במשחק — לא נחוץ:
  // קפיצה היא תזוזה, והבנייה תמיד ב-Worker
  // lodK — מקדם למרחקי רמות הפירוט לפי האיכות (סבב 3); low — איכות low: מרחקים משלה, תא 3 קרוב ו-far הדליל (סבב 4)
  // camera — מצלמת הציור (חרוט הראייה של low, וזיהוי הפריים). בלי הקצאות בפריים: הפרמטרים בנפרד ולא באובייקט
  let lastK = 1;
  function update(cam, sync = false, lodK = 1, low = false, camera = null) {
    if (camera) mainCam = camera;
    if (seen !== tick) { seen = tick; calls = 0; stats.frames++; }
    else if (++calls > STALL) { tick++; seen = tick; calls = 0; stats.frames++; } // אין ציור במצלמה הראשית — ממשיכים בכל זאת
    // האריח שהועלה בפריים הקודם כבר צויר — חוזר לסינון הרגיל
    if (upT && upTick !== tick) { upT.mesh.frustumCulled = true; upT = null; }
    if (ready.length && intTick !== tick) { intTick = tick; integrate(ready.shift(), false); }
    relod(cam, sync, lodK, low);
    if (lowMode && lowMesh) cullLow(camera);
    if (site) site.visible = Math.abs(cam.x - SITE.ox) < 480 && Math.abs(cam.z - SITE.oz) < 480;
    stats.queued = ready.length + deferred;
  }
  function relod(cam, sync, lodK, low) {
    if (lodK !== lastK || low !== lowMode) {
      lastK = lodK; dirty = true;
      if (low !== lowMode) switchMode(low);
    }
    if (!dirty && !(now && sync) && cam.distanceToSquared(lastCam) < 4) return;
    const D0 = low ? LOW.d0 : LODS[0].dist * lodK, D1 = low ? LOW.d1 : LODS[1].dist * lodK;
    LD[0] = D0; LD[1] = D1;
    const s0 = low ? 3 : 0, lowPath = !!(lowMode && lowMesh);
    dirty = false;
    lastCam.copy(cam);
    stats.low = low;
    stats.lod[0] = stats.lod[1] = stats.lod[2] = 0;
    let best = null, bestL = -1, needs = 0;
    deferred = 0;
    // לולאות עם אינדקס (לא for…of): בלי אובייקט איטרטור גם לפני שהקוד עובר אופטימיזציה
    for (let ti = 0; ti < tiles.length; ti++) {
      const t = tiles[ti];
      const d = distTo(t, cam.x, cam.y, cam.z);
      t.d = d; t.need = -1;
      let want = d < D0 ? 0 : d < D1 ? 1 : 2; // רמה
      // היסטרזיס: לא לרדת ברמה עד 60 מ' אחרי הגבול
      const curL = t.cur >= 0 ? LEVEL[t.cur] : -1;
      if (curL >= 0 && curL < want && d < LD[curL] + 60) want = curL;
      const ws = want === 0 ? s0 : want; // התא
      if (!t.geo[ws] && !t.pend[ws]) {
        if (now) buildSync(t, ws);
        else { t.need = ws; needs++; }
      }
      let l = ws, lv = want;
      if (!t.geo[l]) { // הכי קרוב שיש (קודם בתאים של האיכות הנוכחית, ואז תא 0/3 של האיכות האחרת)
        l = -1;
        for (let oi = 0; oi < NEAR_ORDER.length; oi++) {
          const k = want + NEAR_ORDER[oi];
          if (k < 0 || k > 2) continue;
          const sk = k === 0 ? s0 : k;
          if (t.geo[sk]) { l = sk; lv = k; break; }
          if (k === 0 && t.geo[3 - s0]) { l = 3 - s0; lv = 0; break; }
        }
      }
      if (l >= 0) {
        stats.lod[lv]++;
        if (l !== t.cur) {
          // מעבר שמעלה גאומטריה ל-GPU (low: מילוי תא; אחרת: גאומטריה שעוד לא צוירה) — לפי התקציב, הקרוב קודם
          const up = lowPath ? l !== 2 : !(l === 2 && far) && !t.geo[l].userData.up;
          if (!up || now || free) apply(t, l, lowPath, false);
          else { deferred++; if (!best || d < best.d) { best = t; bestL = l; } }
        }
      }
      // שחרור פירוט גבוה רחוק (וגם התא הקרוב של האיכות האחרת), אחד לפריים
      if (t.geo[0] && (d > FREE_D[0] || low) && t.cur !== 0) release(t, 0);
      if (t.geo[3] && (d > FREE_D[3] || !low) && t.cur !== 3) release(t, 3);
      // גם רמה 1 (סבב 3): בנסיעה ארוכה כל האריחים היו נשארים בפירוט בינוני בזיכרון ה-GPU
      if (t.geo[1] && d > FREE_D[1] && t.cur !== 1) release(t, 1);
    }
    if (best) {
      if (upTick !== tick) { upTick = tick; apply(best, bestL, lowPath, true); deferred--; stats.uploads++; }
      if (deferred > 0) dirty = true; // השאר — בפריימים הבאים
    }
    if (needs) request(needs);
    free = false;
  }
  function apply(t, l, lowPath, budgeted) {
    if (lowPath) { setLow(t, l); return; }
    showMid(t, l);
    // ההעלאה — עכשיו, גם אם האריח מחוץ לחרוט הראייה (עד הפריים הבא)
    if (budgeted && t.mesh.visible) { t.mesh.frustumCulled = false; upT = t; }
  }
  function release(t, l) {
    if (!now) {
      if (dropTick === tick) { dirty = true; return; }
      dropTick = tick;
    }
    drop(t, l);
  }
  // הבקשות: הקרוב קודם, עד MAX_INFLIGHT פתוחות לכל Worker. בלי Worker (לא אמור לקרות בדפדפן) — אריח אחד לפריים
  // בחוט הראשי
  function request(n) {
    if (workers.length) {
      for (let cap = workers.length * MAX_INFLIGHT - inflight; cap > 0 && n > 0; cap--, n--) {
        const t = nearestNeed();
        post(t, t.need);
        t.need = -1;
      }
    } else if (buildTick !== tick) {
      buildTick = tick;
      const t = nearestNeed();
      buildSync(t, t.need);
      t.need = -1;
      dirty = true;
    } else dirty = true;
  }
  function nearestNeed() {
    let b = null;
    for (let ti = 0; ti < tiles.length; ti++) { const t = tiles[ti]; if (t.need >= 0 && (!b || t.d < b.d)) b = t; }
    return b;
  }

  const api = {
    group,
    setCull(on) { cull = !!on; }, // לבדיקה: tests/world/terrain_cull.mjs
    stats,
    prepare,
    update,
    // אריחים שהנקודה בתוכם או עד 60 מ' מהם, ועוד לא מוצגים ברמה הקרובה
    nearPending(x, z) {
      const s0 = lowMode ? 3 : 0;
      let n = 0;
      for (const t of tiles) {
        const dx = Math.max(t.x0 - x, 0, x - (t.x0 + TILE)), dz = Math.max(t.z0 - z, 0, z - (t.z0 + TILE));
        if (dx * dx + dz * dz < 60 * 60 && t.cur !== s0) n++;
      }
      return n;
    },
    dispose() {
      for (const w of workers) w.terminate();
      workers.length = 0; ready.length = 0;
      // האינדקס המשותף נשאר מחובר לגאומטריות החיות — dispose שלהן משחרר גם אותו
      for (const t of tiles) for (const g of t.geo) if (g) g.dispose();
      if (far) { far.geometry.dispose(); lowMesh.geometry.dispose(); }
      if (farMat) farMat.dispose();
    },
  };
  group.userData.terrain = api; // לכלי המדידה (tests/perf/r6-flow)
  return api;
}
