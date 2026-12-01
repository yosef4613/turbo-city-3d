// אריחי השטח: 8×8 אריחים של 500 מ' על כל העיר, בשלוש רמות פירוט (128 / 48 / 20 קטעים — ~3.9 / 10.4 / 25 מ'),
// לפי המרחק מהמצלמה. מסביב — 8 אריחים גדולים (4 ק"מ, ‏100 מ') עד האופק. הגאומטריה נבנית ב-Web Worker (שניים),
// ובמצב בדיקה / בלי Worker — בחוט הראשי, מיד (סינכרוני), כדי שהצילום יהיה מדויק כבר בפריים הראשון.
import * as THREE from 'three';
import { buildTile, tileIndex } from './terrain_gen.js';

const TILE = 500, NT = 8;
export const LODS = [
  { segs: 128, sink: 0.22, skirt: 2, dist: 330 },
  { segs: 48, sink: 0.45, skirt: 4, dist: 1150 },
  { segs: 20, sink: 0.9, skirt: 8, dist: Infinity },
];
const OUTER = { segs: 40, skirt: 10 };

export function createTerrainTiles({ material, masks, test, log }) {
  const group = new THREE.Group();
  group.name = 'world-terrain';
  const road = masks ? masks.road : null, NA = masks ? 2048 : 0;
  // מערכי האינדקסים משותפים; לכל גאומטריה — BufferAttribute משלה (כדי ש-dispose של אריח לא ימחק את המאגר של אחר)
  const index = LODS.map((l) => tileIndex(l.segs));
  const outerIndex = tileIndex(OUTER.segs);
  const tiles = [];
  const stats = { lod: [0, 0, 0], builds: 0, workerBuilds: 0, pending: 0, workers: 0 };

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

  // ---------- האריחים ----------
  for (let tz = 0; tz < NT; tz++) for (let tx = 0; tx < NT; tx++) {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    // צל השטח (סבב 3): האריחים המפורטים לא מטילים צל — במקומם הרשת הגסה של כל השטח (far, ‏~77 אלף משולשים)
    // מטילה צל רק בשכבת הצל הרחוקה (צללי גבעות ארוכים). קודם האריחים (500 מ', פירוט מלא) היו כ-2/3 מכל
    // משולשי מעברי הצל, בכל שכבה — ובעיר השטוחה השטח כמעט לא מטיל צל על עצמו קרוב למצלמה
    mesh.castShadow = false; mesh.receiveShadow = true;
    mesh.userData.tcShadowSet = true;
    mesh.name = `terrain_${tx}_${tz}`;
    mesh.visible = false;
    group.add(mesh);
    tiles.push({ tx, tz, x0: tx * TILE, z0: tz * TILE, geo: [null, null, null], pend: [false, false, false], cur: -1, mesh });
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
  const farMat = material.userData.merged ? material.userData.merged() : null;
  const midMat = material.userData.lite || null;
  const hide = farMat ? farMat.userData.hide.value : null;
  let far = null;
  function show(t, l) {
    if (t.cur === l) return;
    const i = t.tz * NT + t.tx;
    if (l === 2 && far) {
      t.mesh.visible = false;
      hide[i] = 0;
    } else {
      t.mesh.geometry = t.geo[l];
      t.mesh.material = l === 0 || !midMat ? material : midMat;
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
  function buildFar() {
    if (!farMat) return;
    const parts = [];
    tiles.forEach((t, i) => parts.push({ g: t.geo[2], idx: index[2], tile: i }));
    for (const d of outer) parts.push({ d, idx: outerIndex, tile: 64 });
    let nv = 0, ni = 0;
    for (const p of parts) { const pos = p.g ? p.g.attributes.position.array : p.d.pos; nv += pos.length / 3; ni += p.idx.length; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), A = new Float32Array(nv), I = new Uint32Array(ni);
    let ov = 0, oi = 0, minY = Infinity, maxY = -Infinity;
    for (const p of parts) {
      const pos = p.g ? p.g.attributes.position.array : p.d.pos, nor = p.g ? p.g.attributes.normal.array : p.d.nor;
      P.set(pos, ov * 3); N.set(nor, ov * 3); A.fill(p.tile, ov, ov + pos.length / 3);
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
    far = new THREE.Mesh(g, farMat);
    far.name = 'terrain_far';
    far.receiveShadow = true; far.castShadow = true;
    far.userData.tcShadowSet = true;
    far.userData.shadowMinDist = 400; // רק בשכבת הצל הרחוקה (render/shadows.js)
    group.add(far);
    // מעכשיו: אריח ברמה 2 — בתוך far
    for (const t of tiles) { const c = t.cur; t.cur = -1; show(t, c < 0 ? 2 : c); }
  }

  // כל האריחים ברמה הגסה — מיד (או ב-Workers ומחכים)
  async function prepare(spawn) {
    if (!workers.length) {
      for (const t of tiles) { buildSync(t, 2); show(t, 2); }
      buildFar();
      return;
    }
    const jobs = tiles.map((t) => requestAsync(`${t.tx}_${t.tz}_2`, params(t, 2)).then((m) => { t.geo[2] = makeGeo(m, t.x0, t.z0, TILE, index[2]); show(t, 2); stats.workerBuilds++; }));
    // ליד נקודת ההתחלה — גם פירוט גבוה
    if (spawn) for (const t of tiles) {
      const d = distTo(t, spawn.x, 3, spawn.z);
      if (d < LODS[0].dist) jobs.push(requestAsync(`${t.tx}_${t.tz}_0`, params(t, 0)).then((m) => { t.geo[0] = makeGeo(m, t.x0, t.z0, TILE, index[0]); }));
      else if (d < LODS[1].dist) jobs.push(requestAsync(`${t.tx}_${t.tz}_1`, params(t, 1)).then((m) => { t.geo[1] = makeGeo(m, t.x0, t.z0, TILE, index[1]); }));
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

  let dirty = true;
  const lastCam = new THREE.Vector3(1e9, 0, 0);
  // sync — לבנות מיד את מה שחסר (מצב בדיקה, או קפיצה גדולה של המצלמה)
  // lodK — מקדם למרחקי רמות הפירוט לפי האיכות (סבב 3: low — הפירוט המלא רק קרוב)
  let lastK = 1;
  function update(cam, { sync = false, lodK = 1 } = {}) {
    if (lodK !== lastK) { lastK = lodK; dirty = true; }
    if (!dirty && cam.distanceToSquared(lastCam) < 4 && !sync) return;
    const D0 = LODS[0].dist * lodK, D1 = LODS[1].dist * lodK;
    const LD = [D0, D1, Infinity];
    dirty = false;
    lastCam.copy(cam);
    stats.lod[0] = stats.lod[1] = stats.lod[2] = 0;
    let syncBudget = workers.length ? 0 : 1; // בלי Worker: אריח אחד לפריים
    for (const t of tiles) {
      const d = distTo(t, cam.x, cam.y, cam.z);
      let want = d < D0 ? 0 : d < D1 ? 1 : 2;
      // היסטרזיס: לא לרדת ברמה עד 60 מ' אחרי הגבול
      if (t.cur >= 0 && t.cur < want && d < LD[t.cur] + 60) want = t.cur;
      if (!t.geo[want]) {
        if (sync || test) buildSync(t, want);
        else if (workers.length) buildAsync(t, want);
        else if (syncBudget > 0) { syncBudget--; buildSync(t, want); }
        else dirty = true;
      }
      let l = want;
      if (!t.geo[l]) { // הכי קרוב שיש
        l = -1;
        for (const k of [want + 1, want - 1, want + 2, want - 2]) if (k >= 0 && k < 3 && t.geo[k]) { l = k; break; }
      }
      if (l >= 0) { show(t, l); stats.lod[l]++; }
      // שחרור פירוט גבוה רחוק
      if (t.geo[0] && d > 1700 && t.cur !== 0) { t.geo[0].dispose(); t.geo[0] = null; }
      // גם רמה 1 (סבב 3): בנסיעה ארוכה כל האריחים היו נשארים בפירוט בינוני בזיכרון ה-GPU
      if (t.geo[1] && d > LODS[1].dist + 900 && t.cur !== 1) { t.geo[1].dispose(); t.geo[1] = null; }
    }
  }

  return {
    group,
    stats,
    prepare,
    update,
    dispose() {
      for (const w of workers) w.terminate();
      for (const t of tiles) for (const g of t.geo) if (g) g.dispose();
      if (far) { far.geometry.dispose(); farMat.dispose(); }
    },
  };
}
