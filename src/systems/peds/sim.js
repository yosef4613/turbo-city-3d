// הולכי הרגל — הסימולציה. נבנים רק סביב השחקן (רדיוס R), מופיעים ונעלמים מחוץ לטווח הראייה, צפיפות לפי רובע ושעה.
// מהמשחק הקודם (025 updateNPCPedestrians, 074i_city_live, 016 r76SignalWalk, 074e_world_weather):
//  · כמה אנשים בחוץ לפי השעה (clWant): ‎<5:30 2 · ‏5:30–7 18 · ‏7–9:30 44 · ‏9:30–17 40 · ‏17–20 48 · ‏20–22:30 24 · ‏‎>22:30 8 (מתוך 48)
//  · חוצים רק במעבר חצייה: ברמזור — רק כשלזרוע שלהם אדום והירוק המקביל עוד לא נגמר (≥ 2.5 שנ' במקור; כאן ~5 שנ' מרווח),
//    ומי שעלה למעבר לא עוצר וממהר (×1.6). בלי רמזור — רק כשאין רכב קרוב (6 מ' + 0.9 שנ' נסיעה). המתנה > 22 שנ' — מסלול אחר.
//  · חסימה של יותר מ-1.1 שנ' — עוקפים. בגשם 3 מכל 4 עם מטרייה, והשאר ממהרים (×1.45 במקור; כאן ×1.3).
//  · בתחנת אוטובוס: ספסל של 4, השאר עומדים מול הכביש.
// חדש ב-3D: מתחמקים מרכב (קפיצה הצידה), מסתכלים כשצופרים, ואם בכל זאת נפגעים — נופלים וקמים (בלי פגיעה גרפית).
import * as THREE from 'three';
import { buildPedGraph, sampleLane, hyp, COMMERCIAL } from './graph.js';
import { makePedMeshes, F } from './mesh.js';
// r3-perf3: עזרים ברמת המודול — בלי סגירות חדשות בכל פריים / מופע
const byD = (a, b) => (a._d < b._d ? -1 : a._d > b._d ? 1 : 0); // (הפרש עשרוני נארז בכל השוואה של המיון)
function w4(at, i, a0, a1, a2, a3) { const arr = at.array, o = i * 4; arr[o] = a0; arr[o + 1] = a1; arr[o + 2] = a2; arr[o + 3] = a3; }

const NONE = Object.freeze([]); // תא ריק ברשת, ו-zebras() כשהמערכת כבויה
const TAU = Math.PI * 2;
const DENS = { downtown: 3.2, oldtown: 3.6, marina: 2.6, island: 1.5, suburbs: 1.0, sports: 0.9, hills: 0.5, port_airport: 0.6, rural: 0.25 };
const CLS_W = { avenue: 1.25, street: 1.0, lane: 0.7 };
const Q = {
  low: { R: 150, max: 46, near: 14, nearD: 26, farD: 150 },
  medium: { R: 190, max: 70, near: 20, nearD: 34, farD: 190 },
  high: { R: 230, max: 96, near: 28, nearD: 42, farD: 230 },
};
const HOURS = [[5.5, 2], [7, 18], [9.5, 44], [17, 40], [20, 48], [22.5, 24], [24, 8]];
export function hourFactor(tod) {
  const h = ((tod % 24) + 24) % 24;
  for (const [end, n] of HOURS) if (h < end) return n / 48;
  return 8 / 48;
}

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map((v) => v * v * 0.9 + v * 0.1); };

const SKIN = ['#e6c0a0', '#e0b494', '#d8a988', '#cf9f80', '#c99673', '#b98462', '#a8714f', '#8d5a3c'];
const SHIRT_M = ['#f1f0eb', '#f1f0eb', '#ffffff', '#a9c6e0', '#6fa3d0', '#22324a', '#8c9198', '#d8c7a6', '#6b7350', '#7a2e2e', '#2e6b4f', '#1f5fd1', '#2b2f33'];
const SHIRT_K = ['#f2c230', '#c0392b', '#1f5fd1', '#2e8b57', '#e67e22', '#7b3fb3', '#f4f4f0', '#6fa3d0', '#e7c75a'];
const PANTS = ['#1d1f24', '#1d1f24', '#2f3540', '#2a3550', '#3c5a86', '#8a7d5c', '#5a5f66', '#4b3b2f'];
const JACKET = ['#15171b', '#1d2430', '#2b2f36', '#3a3226', '#23262b'];
const ACC = ['#1f4e79', '#b03a2e', '#2e7d4f', '#3b3b46', '#c9a227', '#6c3483', '#2b2f33', '#8a5a35'];
const KIPPAH = ['#14161a', '#14161a', '#1f2a44', '#f4f4f0', '#3b3b46'];

// מראה: גבר / בחור / ילד / מבוגר — גובה, מהירות, צבעים, אביזרים
function makeLook(seed, commercial) {
  const r = rng(seed * 2654435761);
  const u = r();
  const kind = u < 0.58 ? 'man' : u < 0.75 ? 'teen' : u < 0.91 ? 'kid' : 'old';
  const L = { kind, flags: 0 };
  if (kind === 'man') { L.h = 1.68 + r() * 0.2; L.v = 1.25 + r() * 0.3; }
  else if (kind === 'teen') { L.h = 1.55 + r() * 0.2; L.v = 1.35 + r() * 0.3; }
  else if (kind === 'kid') { L.h = 1.12 + r() * 0.3; L.v = 1.2 + r() * 0.3; }
  else { L.h = 1.62 + r() * 0.16; L.v = 0.85 + r() * 0.25; }
  L.skin = hex(pick(r, SKIN));
  L.hair = kind === 'old' ? 0.65 + r() * 0.25 : kind === 'man' && r() < 0.15 ? 0.35 + r() * 0.3 : r() * 0.12;
  L.shirt = hex(pick(r, kind === 'kid' || (kind === 'teen' && r() < 0.5) ? SHIRT_K : SHIRT_M));
  L.pants = hex(pick(r, PANTS));
  L.acc = hex(pick(r, ACC));
  const adult = kind === 'man' || kind === 'old';
  if (adult && r() < 0.32) { L.flags |= F.JACKET; L.acc = hex(pick(r, JACKET)); }
  const hatP = adult ? ((L.flags & F.JACKET) ? 0.45 : 0.12) : 0.03;
  if (r() < hatP) L.flags |= F.HAT;
  else if (!adult && r() < 0.25) { L.flags |= F.CAP; L.acc = hex(pick(r, ACC)); }
  else if (r() < (kind === 'kid' ? 0.55 : 0.45)) { L.flags |= F.KIPPAH; if (!(L.flags & F.JACKET)) L.acc = hex(pick(r, KIPPAH)); }
  if ((adult && r() < (kind === 'old' ? 0.6 : 0.35)) || (kind === 'teen' && r() < 0.08)) L.flags |= F.BEARD;
  if (!adult && r() < 0.35) L.flags |= F.PACK;
  else if (adult && r() < 0.1) L.flags |= F.PACK;
  if (adult && r() < 0.16) L.flags |= F.BAG;
  if (adult && commercial && r() < 0.06) { L.flags |= F.CART; L.flags &= ~F.BAG; L.v *= 0.85; }
  L.umb = r() < 0.75; // בגשם — מטרייה (3 מכל 4)
  L.k = 0.25 + r() * 0.35; // ההיסט מהאמצע לכיוון "ימין" (שמירת ימין)
  return L;
}

const ST = { WALK: 0, LINK: 1, WAIT: 2, SIT: 3, STOP: 4, IDLE: 5, DODGE: 6, FALL: 7, LOOK: 8, INSIDE: 9, PLAZA: 10 };
const ST_NAME = ['walk', 'link', 'wait', 'sit', 'stop', 'idle', 'dodge', 'fall', 'look', 'inside', 'plaza'];

export function createPedSim(ctx) {
  // (מכונה 61) הסימולציה בזרם אקראי עם זרע (כמו כל המערכות — core/rng.js), כי התנועה מגיבה להולכי הרגל
  const rnd = ctx.rng('peds').next;
  let graph = null, pn = null;
  let meshes = null;
  let group = null;
  const agents = [];
  let nextId = 1;
  let tick = 0, simT = 0;
  let qual = 'low', qCfg = Q.low;
  let density = 1;
  let enabled = true;
  let viewAt = null;
  let noCull = false; // בדיקות עם מצלמה מוחלפת (render.setCameraOverride חל אחרי הפריים שלנו): בלי סינון לפי חרוט הראייה
  const poiPts = []; // נקודות משימה ודלתות — לא עומדים לידן
  const stops = [];  // תחנות אוטובוס
  const plazas = []; // רחבות
  const stat = { spawned: 0, despawned: 0, dodges: 0, falls: 0, looks: 0, crossed: 0, crossStarts: 0, redCross: 0, sat: 0, shops: 0, uturns: 0, maxMs: 0, ms: 0, frameMs: 0 };
  const candidates = []; // נתיבים בטווח
  let candW = 0;
  const vlist = [];
  const vis = [];
  const vnear = [];
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  const _pp = { x: 0, y: 0, z: 0 };
  const _ci = { x: 0.5, y: 0.5, z: 0.5, dx: 0.5, dz: 0.5, dy: 0.5, fov: 60.5, asp: 1.6, h: 0.5, lim: 0.5 };
  const _tn = { want: 0.5, k: 0.5 }; // הסיבוב המבוקש (turn)
  const _ls = { x: 0.5, y: 0.5, z: 0.5, tx: 0.5, tz: 0.5, nx: 0.5, nz: 0.5, i: 0 };
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };

  function init() {
    const C = api('city');
    pn = C && C.pedNet ? C.pedNet() : null;
    if (!pn) return false;
    const t0 = performance.now();
    graph = buildPedGraph(pn);
    // תחנות אוטובוס: הצמדה לנתיב הקרוב
    const world = api('world') && api('world').data();
    for (const loop of (world && world.bus && world.bus.loops) || []) {
      for (const s of loop.stops || []) {
        const hit = graph.nearestLane(s.x, s.z, 9);
        if (!hit) continue;
        stops.push({ id: s.id, x: s.x, z: s.z, lane: hit.l, s: hit.s, n: 0 });
      }
    }
    for (const p of (world && world.poi) || []) if (Number.isFinite(p.x) && Number.isFinite(p.z)) poiPts.push([p.x, p.z]);
    // רחבות (כיכר העיר, השוק, התצפית): מטיילים בהן — בין נקודות אקראיות בתוך הרחבה, לא על כביש ולא בתוך בניין
    for (const ar of (world && world.areas) || []) {
      if (ar.kind !== 'plaza' || !ar.poly || ar.poly.length < 3) continue;
      let A = 0, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let i = 0; i < ar.poly.length; i++) { const a = ar.poly[i], b = ar.poly[(i + 1) % ar.poly.length]; A += a[0] * b[1] - b[0] * a[1]; minX = Math.min(minX, a[0]); maxX = Math.max(maxX, a[0]); minZ = Math.min(minZ, a[1]); maxZ = Math.max(maxZ, a[1]); }
      plazas.push({ id: ar.id, poly: ar.poly, area: Math.abs(A) / 2, minX, maxX, minZ, maxZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, n: 0 });
    }
    graph.stats.plazas = plazas.length;
    graph.stats.ms = Math.round(performance.now() - t0);
    graph.stats.stops = stops.length;
    meshes = makePedMeshes(Q.high.near, Q.high.max + 16);
    group = new THREE.Group();
    group.name = 'peds';
    group.add(meshes.near, meshes.far);
    api('render').add(group);
    return true;
  }

  // ---------- עזר ----------
  let missionPts = [];
  function refreshAvoid() {
    const out = [];
    try { const ui = api('ui'); const ms = ui && ui.markers ? ui.markers() : null; if (Array.isArray(ms)) for (const m of ms) if (m && Number.isFinite(m.x) && Number.isFinite(m.z)) out.push([m.x, m.z]); } catch { /* מתעלמים */ }
    try { const n = api('npc'); const l = n && n.list ? n.list() : null; if (Array.isArray(l)) for (const m of l) { const p = m && (m.pos || m); if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) out.push([p.x, p.z]); } } catch { /* מתעלמים */ }
    missionPts = out;
  }
  function nearAvoid(x, z, r = 8) {
    const r2 = r * r;
    for (const p of missionPts) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < r2) return true;
    for (const p of poiPts) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < r2) return true;
    return false;
  }
  function playerPos() {
    const P = api('player');
    if (P && P.positionInto && P.positionInto(_pp)) return _pp;
    const p = P && P.position ? P.position() : null;
    return p || { x: 0, z: 0 };
  }
  function camInfo() {
    const cam = api('render').camera();
    if (!cam) return null;
    cam.updateMatrixWorld();
    cam.getWorldDirection(_p);
    // אותו אובייקט בכל פריים (לא נשמר אצל הקורא)
    const at = viewAt || cam.position, c = _ci;
    c.x = at.x; c.y = cam.position.y; c.z = at.z; c.dx = _p.x; c.dz = _p.z; c.dy = _p.y; c.fov = cam.fov || 60; c.asp = cam.aspect || 1.6;
    return c;
  }
  // "בתמונה": בתוך חרוט הראייה (עם שוליים) ולא רחוק מדי
  function inView(ci, x, z, margin = 0.25) {
    viewLim(ci, margin);
    const dx = x - ci.x, dz = z - ci.z, d = hyp(dx, dz);
    if (d < 4) return true;
    return (dx * ci.dx + dz * ci.dz) / (d * ci.h) > ci.lim;
  }
  // מה שתלוי רק במצלמה (ולא בהולך הרגל): אורך הכיוון האופקי וקוסינוס חצי הזווית — פעם אחת לפריים
  function viewLim(ci, margin) {
    ci.h = hyp(ci.dx, ci.dz) || 1;
    ci.lim = Math.cos(Math.min(Math.PI, Math.atan(Math.tan((ci.fov * Math.PI) / 360) * ci.asp) + margin));
  }

  // ---------- הופעה ----------
  let laneWt = null; // משקל הנתיב (רובע × סוג רחוב) — פעם אחת לכל נתיב
  function laneWeights() {
    laneWt = new Float64Array(graph.lanes.length);
    for (const l of graph.lanes) laneWt[l.id] = (DENS[l.dist] ?? 0.5) * (CLS_W[l.cls] ?? 1);
  }
  // (כל שנייה: הרשומות, הרשימה והסימון "כבר נבדק" נשמרים בין הקריאות)
  const candPool = [];
  let seenAt = null, seenNo = 0;
  function refreshCandidates(px, pz, R) {
    if (!seenAt) { seenAt = new Int32Array(graph.lanes.length); laneWeights(); }
    seenNo++;
    let cw = 0, n = 0;
    const C = graph.CELL, R2 = R * R;
    for (let gx = Math.floor((px - R) / C); gx <= Math.floor((px + R) / C); gx++)
      for (let gz = Math.floor((pz - R) / C); gz <= Math.floor((pz + R) / C); gz++) {
        const cell = graph.grid.get(gx * 100003 + gz) || NONE;
        for (let ci = 0; ci < cell.length; ci++) {
          const l = cell[ci];
          if (seenAt[l.id] === seenNo) continue;
          seenAt[l.id] = seenNo;
          // החלק של הנתיב בתוך המעגל (בערך): לפי הנקודות
          const X = l.x, Z = l.z, S = l.s;
          let inside = 0;
          for (let i = 0; i + 1 < X.length; i++) {
            const mx = (X[i] + X[i + 1]) / 2, mz = (Z[i] + Z[i + 1]) / 2;
            if ((mx - px) ** 2 + (mz - pz) ** 2 < R2) inside += S[i + 1] - S[i];
          }
          if (inside < 3) continue;
          const w = inside * laneWt[l.id];
          const c = candPool[n] || (candPool[n] = { l: null, w: 0.5, inside: 0.5 });
          c.l = l; c.w = w; c.inside = inside;
          candidates[n++] = c;
          cw += w;
        }
      }
    candidates.length = n;
    candW = cw;
  }
  function targetCount() {
    const q = qCfg;
    const tod = ctx.clock ? ctx.clock.tod : 12;
    return Math.min(q.max, Math.round((candW / 100) * hourFactor(tod) * density));
  }

  function newAgent(look, x, y, z) {
    // סבב 4 (הקצאות): כל השדות מראש ובאותו סדר — צורה אחת לכולם ב-V8 (שדות שנוספו בדרך, בסדר שונה לכל אחד, הפילו את הקוד
    // הממוטב של stepAgent כ-18 פעמים בדקה), והשדות המספריים מתחילים כעשרוניים (0.5) ורק אז מקבלים את הערך
    const a = { id: nextId++, look, x: 0.5, y: 0.5, z: 0.5, yaw: 0.5, st: ST.WALK, lane: null, s: 0.5, dir: 1, off: 0.5, v: 0.5, vCur: 0.5, ph: 0.5, amp: 0.5,
      pose: 0, pitch: 0.5, headYaw: 0.5, path: null, pathL: null, pi: 0, pt: 0.5, link: null, t: 0.5, tEnd: 0.5, bench: null, lookAt: null, wait: 0.5, hop: 0.5, cooldown: 0.5,
      lookYaw: NaN, offT: NaN, _d: 0.5, _sy: 0.5, _st: 0.5, _sT: NaN, gone: false, stop: null, onRoad: false, crossing: false, crossGo: false, door: null, seat: null, plaza: null, tgt: null, resume: null,
      d0: null, d1: null, fv: null, threat: null };
    a.x = x; a.y = y; a.z = z; a.yaw = 0; a.s = 0; a.off = 0; a.v = look.v; a.vCur = look.v; a.ph = rnd() * TAU; a.amp = 0;
    a.pitch = 0; a.headYaw = 0; a.pt = 0; a.t = 0; a.tEnd = 0; a.wait = 0; a.hop = 0; a.cooldown = 0; a._d = 0; a._sy = 0; a._st = 0;
    agents.push(a);
    stat.spawned++;
    return a;
  }
  function placeOnLane(a, l, s, dir) {
    a.lane = l; a.s = s; a.dir = dir; a.st = ST.WALK;
    a.off = dir * Math.min(a.look.k, l.w * 0.5 - 0.35);
    const p = sampleLane(l, s, _ls);
    a.x = p.x + p.nx * a.off; a.z = p.z + p.nz * a.off; a.y = p.y;
    a.yaw = Math.atan2(p.tx * dir, p.tz * dir);
  }
  function spawnOne(px, pz, R, ci, initial) {
    if (!candidates.length || candW <= 0) return false;
    for (let tries = 0; tries < 6; tries++) {
      let u = rnd() * candW, c = candidates[0];
      for (const k of candidates) { u -= k.w; if (u <= 0) { c = k; break; } }
      const l = c.l;
      const s = 1 + rnd() * (l.len - 2);
      const p = sampleLane(l, s, _ls);
      const d = Math.hypot(p.x - px, p.z - pz);
      if (d > R) continue;
      // לא מול העיניים (חוץ מהמילוי הראשון): רחוק מ-60 מ' מהמצלמה או מחוץ לתמונה
      if (!initial && ci && Math.hypot(p.x - ci.x, p.z - ci.z) < 70 && inView(ci, p.x, p.z, 0.15)) continue;
      if (nearAvoid(p.x, p.z, 6)) continue;
      const look = makeLook(nextId * 7919 + Math.floor(simT * 13), !!COMMERCIAL[l.dist]);
      const a = newAgent(look, p.x, p.y, p.z);
      placeOnLane(a, l, s, rnd() < 0.5 ? 1 : -1);
      // יוצא מחנות (באזור מסחרי, ליד דלת)
      if (!initial && l.doors.length && rnd() < 0.3) {
        const dr = l.doors[Math.floor(rnd() * l.doors.length)];
        if (!nearAvoid(dr.x, dr.z, 8) && !(ci && Math.hypot(dr.x - ci.x, dr.z - ci.z) < 12)) {
          a.s = dr.s;
          const q2 = sampleLane(l, dr.s, _ls);
          const ex = q2.x + q2.nx * a.off, ez = q2.z + q2.nz * a.off;
          setPath(a, [[dr.x + dr.ox * 1.1, dr.z + dr.oz * 1.1, dr.y], [dr.x, dr.z, dr.y], [ex, ez, q2.y]], ST.LINK, { kind: 'door-out', to: l, s: dr.s });
        }
      }
      return true;
    }
    return false;
  }
  function spawnStopWaiters(px, pz, R, ci, initial) {
    const tod = ctx.clock ? ctx.clock.tod : 12;
    const hf = hourFactor(tod);
    for (const st of stops) {
      const d = Math.hypot(st.x - px, st.z - pz);
      if (d > R * 0.9) continue;
      const want = Math.round((1 + (st.id.length * 7 + Math.round(st.x)) % 4) * Math.min(1, hf * 1.4) * density);
      if (st.n >= want) continue;
      if (!initial && ci && Math.hypot(st.x - ci.x, st.z - ci.z) < 70 && inView(ci, st.x, st.z, 0.15)) continue;
      if (nearAvoid(st.x, st.z, 6)) continue;
      const l = st.lane;
      const k = st.n;
      const s = Math.max(1, Math.min(l.len - 1, st.s + (k % 2 ? 1 : -1) * (0.8 + k * 0.7)));
      const p = sampleLane(l, s, _ls);
      const look = makeLook(nextId * 104729 + 17, false);
      if (look.flags & F.CART) look.flags &= ~F.CART;
      const a = newAgent(look, p.x, p.y, p.z);
      a.lane = l; a.s = s; a.dir = 1; a.st = ST.STOP; a.stop = st; st.n++;
      // עומדים בחלק החיצוני של המדרכה ופונים אל הכביש
      const o = l.side * (l.w * 0.5 - 0.45);
      a.x = p.x + p.nx * o; a.z = p.z + p.nz * o;
      a.yaw = Math.atan2(-p.nx * l.side, -p.nz * l.side) + (rnd() - 0.5) * 0.6;
      a.t = 0; a.tEnd = 4 + rnd() * 8;
      return true;
    }
    return false;
  }
  function inPoly(x, z, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-9) + xi) inside = !inside;
    }
    return inside;
  }
  const plazaY = (x, z) => pn.H(x, z) + 0.13; // גובה המשטח של הרחבה (areas.js: plaza lift 0.13)
  function plazaFree(x, z) { return !onRoadAt(x, z, pn.H(x, z) + 0.1) && !(pn.buildingAt && pn.buildingAt(x, z)) && !nearAvoid(x, z, 3); }
  function plazaPoint(P) {
    for (let k = 0; k < 12; k++) {
      const x = P.minX + rnd() * (P.maxX - P.minX), z = P.minZ + rnd() * (P.maxZ - P.minZ);
      if (inPoly(x, z, P.poly) && plazaFree(x, z)) return [x, z];
    }
    return null;
  }
  function plazaSegClear(P, ax, az, bx, bz) {
    const L = Math.hypot(bx - ax, bz - az), k = Math.max(2, Math.ceil(L / 1.5));
    for (let i = 1; i < k; i++) { const t = i / k, x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (!inPoly(x, z, P.poly) || !plazaFree(x, z)) return false; }
    return true;
  }
  function plazaNext(a) {
    const P = a.plaza;
    for (let k = 0; k < 6; k++) {
      const q = plazaPoint(P);
      if (q && Math.hypot(q[0] - a.x, q[1] - a.z) > 4 && plazaSegClear(P, a.x, a.z, q[0], q[1])) { a.tgt = q; return; }
    }
    a.tgt = null; a.t = 0; a.tEnd = 3 + rnd() * 4; // אין לאן — עומד ומסתכל
  }
  function spawnPlaza(px, pz, R, ci, initial) {
    const tod = ctx.clock ? ctx.clock.tod : 12;
    for (const P of plazas) {
      if (Math.hypot(P.cx - px, P.cz - pz) > R) continue;
      const want = Math.min(14, Math.round((P.area / 200) * hourFactor(tod) * density));
      if (P.n >= want) continue;
      const q = plazaPoint(P);
      if (!q) continue;
      if (!initial && ci && Math.hypot(q[0] - ci.x, q[1] - ci.z) < 70 && inView(ci, q[0], q[1], 0.15)) continue;
      const look = makeLook(nextId * 6151 + 3, true);
      const a = newAgent(look, q[0], plazaY(q[0], q[1]), q[1]);
      a.st = ST.PLAZA; a.plaza = P; P.n++;
      a.yaw = rnd() * TAU;
      plazaNext(a);
      return true;
    }
    return false;
  }
  function removeAgent(i) {
    const a = agents[i];
    if (a.stop) a.stop.n = Math.max(0, a.stop.n - 1);
    if (a.plaza) a.plaza.n = Math.max(0, a.plaza.n - 1);
    if (a.bench) a.bench.busy = Math.max(0, a.bench.busy - 1);
    if (a.link && a.link.X) a.link.X.users = Math.max(0, a.link.X.users - 1);
    agents[i] = agents[agents.length - 1];
    agents.pop();
    stat.despawned++;
  }

  // ---------- נתיבים ----------
  function setPath(a, pts, st, link) {
    const L = [0];
    for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    a.path = pts; a.pathL = L; a.pi = 0; a.pt = 0; a.st = st; a.link = link || null;
  }
  // סוף נתיב: בוחרים להמשיך — פינה / מעבר חצייה / פרסה
  function chooseAtEnd(a) {
    const l = a.lane;
    const end = a.dir > 0 ? 1 : 0;
    const opts = l.links[end];
    let ch = null;
    if (opts.length) {
      let tot = 0;
      const w = opts.map((o) => { const v = o.kind === 'cross' ? 0.9 : 1; tot += v; return v; });
      tot += 0.04;
      let u = rnd() * tot;
      for (let i = 0; i < opts.length; i++) { u -= w[i]; if (u <= 0) { ch = opts[i]; break; } }
    }
    if (!ch) { // פרסה
      a.dir = -a.dir; a.off = a.dir * Math.min(a.look.k, l.w * 0.5 - 0.35); stat.uturns++;
      return;
    }
    const pts = ch.path.map((p) => [p[0], p[1], p[2]]);
    // ההיסט לצד ימין גם בפינה (רק בקצוות)
    setPath(a, pts, ST.LINK, ch);
    if (ch.X) ch.X.users++;
  }
  function enterLane(a, l, end) {
    const dir = end === 0 ? 1 : -1;
    placeOnLane(a, l, end === 0 ? 0.01 : l.len - 0.01, dir);
  }

  // ---------- מעבר חצייה: מותר לרדת לכביש? ----------
  function pollCrossings(px, pz, R) {
    const T = api('traffic');
    for (const X of graph.crossings) {
      if (!X.sig) continue;
      if (Math.abs(X.x - px) > R + 20 || Math.abs(X.z - pz) > R + 20) continue;
      const s = T && T.signal ? T.signal(X.nid, X.heading) : 'red';
      if (s !== X.last) {
        if (s === 'red') X.redSince = simT;
        else if (X.last === 'red' && X.redSince >= 0) X.redLen = Math.max(6, simT - X.redSince);
        X.last = s;
      }
    }
  }
  function crossOk(X, a) {
    if (X.sig) {
      if (X.last !== 'red') return false;
      // לא ראינו מתי התחיל האדום — מחכים לסבב הבא (בטוח)
      if (X.redSince == null || X.redSince < 0) return false;
      const e = simT - X.redSince;
      // משך האדום: נלמד מהסבב הקודם; עד אז — הערכה זהירה (12 שנ')
      const len = X.redLen || 12;
      const need = (hyp(X.cA[0] - X.cB[0], X.cA[1] - X.cB[1]) + 1) / (Math.max(0.8, a ? a.vCur : 1.2) * 1.6) + 2.5;
      return e > 1.5 && e < len - need; // אחרי האדום־לכולם, ועוד נשאר מספיק זמן לעבור (במקור: ≥ 2.5 שנ' של ירוק)
    }
    // בלי רמזור: אין רכב על המעבר, ואין רכב שיגיע אליו לפני שנעבור. רכב שעצר / זוחל לפני המעבר — נותן לנו זכות קדימה
    // (התנועה עוצרת למי שמחכה על השפה — zebras() למטה), אז לא מחכים שהוא ייעלם
    for (let i = 0; i < vnear.length; i++) {
      const v = vnear[i];
      const dx = v.x - X.x, dz = v.z - X.z;
      const d = hyp(dx, dz);
      if (d > 45) continue;
      const half = isBig(v.type || '') ? 5 : 2.4, sp = Math.abs(v.speed || 0);
      if (d < half + 1.8 && Math.abs(dx * -X.tz + dz * X.tx) < X.hw) return false; // עומד על המעבר
      if (sp < 0.8) continue;
      const sg = Math.sign(v.speed || 1), fx = Math.sin(v.heading) * sg, fz = -Math.cos(v.heading) * sg;
      const toward = -(dx * fx + dz * fz) / (d || 1), gap = d - half - 1.8;
      if (toward > 0.3 && gap < 3 + sp * 3 && !(sp < 3 && gap > 2)) return false;
    }
    return true;
  }

  // ---------- מי על המעבר ומי מחכה לו — בשביל התנועה (traffic קוראת zebras() ועוצרת) ----------
  // לכל מעבר פעיל: zn/zu/zv — מי שעכשיו על הכביש (מיקום ומהירות לרוחב, u = ימינה מהכיוון של המעבר), zc — מישהו מחכה על
  // השפה בלי רמזור. גם השחקן ברגל: עומד על השפה ופונה לכביש, או כבר על המעבר. בלי הקצאות אחרי הפעם הראשונה.
  const zact = [], zgrid = new Map();
  const ZMAX = 10;
  let zT = 0, plX = null, plXT = 0;
  function zAdd(X) {
    if (X.zt !== zT) { X.zt = zT; X.zn = 0; X.zc = false; if (!X.zu) { X.zu = new Float32Array(ZMAX); X.zv = new Float32Array(ZMAX); } zact.push(X); }
    return X;
  }
  function zPut(X, u, v) { zAdd(X); if (X.zn < ZMAX) { X.zu[X.zn] = u; X.zv[X.zn] = v; X.zn++; } }
  function scanZebras(dt) {
    zT++; zact.length = 0;
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      const lk = a.link;
      if (a.st === ST.LINK && lk && lk.X) {
        const X = lk.X;
        if (a.crossing) {
          const u = (a.x - X.x) * -X.tz + (a.z - X.z) * X.tx, B = a.path[Math.min(a.path.length - 1, a.pi + 1)];
          zPut(X, u, Math.sign((B[0] - a.x) * -X.tz + (B[1] - a.z) * X.tx) * a.vCur * 1.6);
        } else if (!X.sig && !a.crossGo && a.pi === lk.wait && a.wait > 0.5) zAdd(X).zc = true;
      } else if (a.resume && a.resume.lk.X && (a.st === ST.DODGE || a.st === ST.FALL || a.st === ST.LOOK)) { // קפץ / נפל באמצע המעבר
        const X = a.resume.lk.X;
        zPut(X, (a.x - X.x) * -X.tz + (a.z - X.z) * X.tx, 0);
      }
    }
    // השחקן
    const P = api('player');
    if (!P || !P.mode || P.mode() !== 'foot') { plX = null; return; }
    const pp = playerPos();
    if (!zgrid.size) for (const X of graph.crossings) { const k = Math.floor(X.x / 40) * 100003 + Math.floor(X.z / 40); let l = zgrid.get(k); if (!l) zgrid.set(k, (l = [])); l.push(X); }
    let best = null, bu = 0;
    const gx = Math.floor(pp.x / 40), gz = Math.floor(pp.z / 40);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const l = zgrid.get((gx + i) * 100003 + gz + j);
      if (l) for (const X of l) {
        const dx = pp.x - X.x, dz = pp.z - X.z;
        if (Math.abs(dx * X.tx + dz * X.tz) > 2.6) continue;
        const u = dx * -X.tz + dz * X.tx;
        if (Math.abs(u) < X.hw + 2.4) { best = X; bu = u; }
      }
    }
    if (best !== plX) { plX = best; plXT = 0; }
    if (!best) return;
    const vu = (Math.sin(pp.heading || 0) * -best.tz - Math.cos(pp.heading || 0) * best.tx);
    if (Math.abs(bu) < best.hw - 0.2) { plXT = 0; zPut(best, bu, vu * (pp.speed || 0)); }
    else if (!best.sig && vu * -Math.sign(bu) > 0.35) { plXT += dt; if (plXT < 14) zAdd(best).zc = true; } // עומד סתם על השפה — אחרי 14 שנ' כבר לא מחכים לו
    else plXT = 0;
  }

  // ---------- הצעד ----------
  // סבב 4 (הקצאות): פונקציה לכל מצב, במקום switch אחד גדול — מצב נדיר שרץ לראשונה (קפיצה, נפילה, רחבה) מפיל ב-V8 רק את
  // הפונקציה הקטנה שלו, וההליכה — מה שכמעט כולם עושים כמעט תמיד — נשארת ממוטבת
  function stepAgent(a, dt) {
    a.cooldown = Math.max(0, a.cooldown - dt);
    const st = a.st;
    if (st === ST.WALK) { if (stepWalk(a, dt)) return; }
    else if (st === ST.LINK) stepLink(a, dt);
    else if (st === ST.PLAZA) stepPlaza(a, dt);
    else if (st === ST.SIT || st === ST.STOP || st === ST.IDLE) stepStand(a, dt);
    else if (st === ST.DODGE) stepDodge(a, dt);
    else if (st === ST.FALL) stepFall(a, dt);
    else if (st === ST.LOOK) stepLook(a, dt);
    if (a.amp > 0.02) a.ph = (a.ph + dt * (a.vCur * (a.crossing ? 1.6 : 1)) / (1.45 * (a.look.h / 1.75)) * TAU) % (TAU * 1000);
  }
  // סיבוב הדרגתי של a.yaw אל want (turnTo, והמספרים דרך _tn ולא כארגומנטים של פונקציה שלא נכנסת ב-inline)
  function turn(a, want, k) { _tn.want = want; _tn.k = k; turnYaw(a, _tn); }
  // true — עבר למצב אחר (ספסל, חנות, חלון ראווה) וגמר את הצעד
  function stepWalk(a, dt) {
    const l = a.lane;
    let v = a.vCur;
    a.s += a.dir * v * dt;
    // ספסל / חנות / חלון ראווה — בדרך
    if (a.cooldown <= 0) { a.cooldown = 1.5; if (strollStop(a, l)) return true; }
    if (a.offT === a.offT) sideStep(a, dt);
    if (a.s >= l.len || a.s <= 0) { a.s = Math.max(0, Math.min(l.len, a.s)); chooseAtEnd(a); }
    const p = sampleLane(l, a.s, _ls);
    a.x = p.x + p.nx * a.off; a.z = p.z + p.nz * a.off; a.y = p.y;
    turn(a, Math.atan2(p.tx * a.dir, p.tz * a.dir), dt * 6);
    a.amp = Math.min(1, v / 1.25);
    return false;
  }
  // עקיפת מכשול (avoidStanding): מתקרבים בהדרגה להיסט a.offT
  function sideStep(a, dt) { const st = 1.1 * dt, d = a.offT - a.off; a.off = Math.abs(d) <= st ? a.offT : a.off + Math.sign(d) * st; }
  function strollStop(a, l) {
    const sTo = a.s + a.dir * 1.2;
    for (const b of l.benches) {
      if (Math.abs(b.s - sTo) < 0.9 && b.busy < 2 && !(a.look.flags & F.CART) && rnd() < 0.18 && !nearAvoid(b.x, b.z)) { sitDown(a, b); return true; }
    }
    for (const dr of l.doors) {
      if (Math.abs(dr.s - sTo) < 0.9 && !nearAvoid(dr.x, dr.z)) {
        const u = rnd();
        if (u < 0.08) { goShop(a, dr); return true; }
        if (u < 0.16) { // מסתכל בחלון הראווה
          a.st = ST.IDLE; a.t = 0; a.tEnd = 2.5 + rnd() * 3.5; a.lookYaw = Math.atan2(dr.ox, dr.oz); stat.looks++;
          return true;
        }
      }
    }
    return false;
  }
  function stepLink(a, dt) {
    const lk = a.link;
    const crossing = lk && ((lk.kind === 'cross' && a.pi >= lk.wait && a.pi < lk.wait + 3) || (lk.kind === 'cross-on' && a.pi < a.path.length - 2) || lk.kind === 'off-road');
    if (lk && lk.kind === 'cross' && a.pi === lk.wait && a.pt === 0 && !a.crossGo) {
      // ממתינים על השפה
      if (!crossOk(lk.X, a)) {
        a.wait += dt; a.amp = Math.max(0, a.amp - dt * 3);
        const c2 = a.path[a.pi + 3];
        turn(a, Math.atan2(c2[0] - a.x, c2[1] - a.z), dt * 4);
        if (a.wait > 22) { // מסלול אחר
          lk.X.users = Math.max(0, lk.X.users - 1);
          const back = a.path.slice(0, a.pi + 1).reverse();
          a.wait = 0;
          setPath(a, back, ST.LINK, { kind: 'back', to: a.lane, toEnd: a.dir > 0 ? 1 : 0 });
        }
        return;
      }
      a.crossGo = true; a.wait = 0; stat.crossStarts++;
      if (lk.X.sig && lk.X.last !== 'red') stat.redCross++;
    }
    const v = a.vCur * (crossing ? 1.6 : 1);
    a.pt += v * dt;
    let seg = a.pathL[a.pi + 1] - a.pathL[a.pi];
    while (a.pt >= seg && a.pi < a.path.length - 1) {
      a.pt -= seg; a.pi++;
      if (lk && lk.kind === 'cross' && a.pi === lk.wait && !a.crossGo) { a.pt = 0; break; }
      if (a.pi >= a.path.length - 1) break;
      seg = a.pathL[a.pi + 1] - a.pathL[a.pi];
    }
    if (a.pi >= a.path.length - 1) { a._sy = 0; a._st = 0; finishLink(a); return; }
    const A = a.path[a.pi], B = a.path[a.pi + 1];
    const t = seg > 1e-6 ? Math.min(1, a.pt / seg) : 1;
    a.x = A[0] + (B[0] - A[0]) * t; a.z = A[1] + (B[1] - A[1]) * t; a.y = A[2] + (B[2] - A[2]) * t;
    // פינה שחוצים דרך הרחבה או הדשא (נמוכים מהמדרכה): הנעליים על המשטח שרואים, לא באוויר. כל ~0.3 שנ׳, ומעבר רך
    if (crossing) a._sy = 0;
    else if (pn.lift) {
      a._st -= dt;
      const g = pn.H(a.x, a.z);
      if (a._st <= 0) { a._st = 0.3; a._sT = Math.abs(a.y - g) < 0.6 ? pn.lift(a.x, a.z) : NaN; }
      if (a._sT === a._sT) { const d = g + a._sT - a.y - a._sy, k = 0.9 * dt; a._sy += Math.abs(d) <= k ? d : Math.sign(d) * k; }
      a.y += a._sy;
    }
    if (seg > 0.05) turn(a, Math.atan2(B[0] - A[0], B[1] - A[1]), dt * 7);
    a.amp = Math.min(1, v / 1.25);
    a.crossing = !!crossing;
  }
  function stepPlaza(a, dt) {
    if (!a.tgt) { a.t += dt; a.amp = Math.max(0, a.amp - dt * 3); if (a.t > a.tEnd) plazaNext(a); return; }
    const dx = a.tgt[0] - a.x, dz = a.tgt[1] - a.z, d = hyp(dx, dz);
    if (d < 0.3) { a.tgt = null; a.t = 0; a.tEnd = rnd() < 0.5 ? 0.5 : 2 + rnd() * 6; return; }
    const st = Math.min(d, a.vCur * 0.9 * dt);
    a.x += (dx / d) * st; a.z += (dz / d) * st; a.y = plazaY(a.x, a.z);
    turn(a, Math.atan2(dx, dz), dt * 5);
    a.amp = Math.min(1, (a.vCur * 0.9) / 1.25);
  }
  function stepStand(a, dt) {
    a.t += dt;
    a.amp = Math.max(0, a.amp - dt * 3);
    if (a.st === ST.IDLE && a.lookYaw === a.lookYaw) turn(a, a.lookYaw, dt * 4);
    if (a.st === ST.STOP && a.t > a.tEnd) { a.t = 0; a.tEnd = 5 + rnd() * 10; a.yaw += (rnd() - 0.5) * 0.7; }
    if (a.st === ST.SIT && a.t > a.tEnd) standUp(a);
    else if (a.st === ST.IDLE && a.t > a.tEnd) { a.st = ST.WALK; a.lookYaw = NaN; }
  }
  function stepDodge(a, dt) {
    a.t += dt;
    const k = Math.min(1, a.t / 0.45);
    const e = k * (2 - k);
    a.x = a.d0[0] + (a.d1[0] - a.d0[0]) * e; a.z = a.d0[1] + (a.d1[1] - a.d0[1]) * e;
    a.hop = Math.sin(k * Math.PI) * 0.35;
    a.amp = 0;
    if (k >= 1) { a.hop = 0; startLook(a, a.threat, 1.4); }
  }
  function stepFall(a, dt) {
    a.t += dt;
    // נופל (0.4 שנ'), שוכב (2.2 שנ'), קם (0.9 שנ')
    if (a.t < 0.4) { a.pitch = -(a.t / 0.4) * (Math.PI / 2); a.x += a.fv[0] * dt; a.z += a.fv[1] * dt; }
    else if (a.t < 2.6) a.pitch = -Math.PI / 2;
    else if (a.t < 3.5) a.pitch = -(1 - (a.t - 2.6) / 0.9) * (Math.PI / 2);
    else { a.pitch = 0; startLook(a, a.threat, 1.2); }
    a.amp = 0;
  }
  function stepLook(a, dt) {
    a.t += dt;
    a.amp = Math.max(0, a.amp - dt * 4);
    if (a.lookAt) {
      const want = Math.atan2(a.lookAt.x - a.x, a.lookAt.z - a.z);
      let d = angDiff(want, a.yaw);
      if (Math.abs(d) > 1.0) { turn(a, want, dt * 3); d = angDiff(want, a.yaw); }
      a.headYaw = Math.max(-1, Math.min(1, d));
    }
    if (a.t > a.tEnd) { a.headYaw = 0; a.pose = 0; backToLane(a); }
  }
  function finishLink(a) {
    const lk = a.link;
    a.crossGo = false; a.crossing = false;
    if (lk && lk.X) { lk.X.users = Math.max(0, lk.X.users - 1); stat.crossed++; }
    if (!lk) { a.st = ST.WALK; return; }
    if (lk.kind === 'sit') { a.st = ST.SIT; a.t = 0; a.tEnd = 15 + rnd() * 35; a.amp = 0; return; }
    if (lk.kind === 'shop-in') { a.st = ST.INSIDE; a.gone = true; stat.shops++; return; }
    if (lk.kind === 'cross-on') { enterLane(a, lk.to, lk.toEnd); return; }
    if (lk.kind === 'door-out' || lk.kind === 'return' || lk.kind === 'off-road') { placeOnLane(a, lk.to, Math.max(0.01, Math.min(lk.to.len - 0.01, lk.s)), lk.dir || a.dir); return; }
    if (lk.kind === 'back') { // חזרה לקצה הנתיב — פרסה
      a.lane = lk.to; a.dir = -a.dir; placeOnLane(a, lk.to, a.dir > 0 ? 0.01 : lk.to.len - 0.01, a.dir); return;
    }
    enterLane(a, lk.to, lk.toEnd);
  }
  function sitDown(a, b) {
    b.busy++;
    a.bench = b;
    const l = a.lane;
    const p = sampleLane(l, b.s, _ls);
    const fx = -p.nx * l.side, fz = -p.nz * l.side; // אל הכביש
    const seat = b.busy === 1 ? -0.45 : 0.45;
    const sx = b.x + p.tx * seat + fx * 0.12, sz = b.z + p.tz * seat + fz * 0.12;
    a.seat = [sx, sz, b.y, Math.atan2(fx, fz)];
    setPath(a, [[a.x, a.z, a.y], [sx - fx * 0.0, sz - fz * 0.0, b.y]], ST.LINK, { kind: 'sit' });
    stat.sat++;
  }
  function standUp(a) {
    const b = a.bench;
    if (b) b.busy = Math.max(0, b.busy - 1);
    a.bench = null; a.pose = 0; a.seat = null;
    backToLane(a);
  }
  function goShop(a, dr) {
    const l = a.lane;
    a.door = dr;
    setPath(a, [[a.x, a.z, a.y], [dr.x, dr.z, dr.y], [dr.x + dr.ox * 1.2, dr.z + dr.oz * 1.2, dr.y]], ST.LINK, { kind: 'shop-in', to: l });
  }
  function backToLane(a) {
    if (a.resume) {
      const r = a.resume; a.resume = null;
      setPath(a, [[a.x, a.z, a.y], ...r.pts], ST.LINK, { kind: 'cross-on', to: r.lk.to, toEnd: r.lk.toEnd, n: r.pts.length });
      return;
    }
    if (a.plaza) { a.st = ST.PLAZA; if (a.tgt && !plazaSegClear(a.plaza, a.x, a.z, a.tgt[0], a.tgt[1])) a.tgt = null; if (!a.tgt) { a.t = 0; a.tEnd = 1; } return; }
    const l = a.lane;
    if (!l) { a.st = ST.WALK; return; }
    const hit = graph.nearestLane(a.x, a.z, 12);
    const L2 = hit ? hit.l : l, s = hit ? hit.s : a.s;
    const dir = L2 === l ? a.dir : rnd() < 0.5 ? 1 : -1;
    const off = dir * Math.min(a.look.k, L2.w * 0.5 - 0.35);
    const p = sampleLane(L2, s, _ls);
    const fromRoad = onRoadAt(a.x, a.z, a.y - 0.15);
    setPath(a, [[a.x, a.z, a.y], [p.x + p.nx * off, p.z + p.nz * off, p.y]], ST.LINK, { kind: fromRoad ? 'off-road' : 'return', to: L2, s, dir });
    if (a.path && a.pathL[1] < 0.05) finishLink(a);
  }
  function startLook(a, at, dur) {
    a.st = ST.LOOK; a.t = 0; a.tEnd = dur; a.lookAt = at ? { x: at.x, z: at.z } : null;
  }

  // ---------- תגובה לרכבים ----------
  const RC_MAX = 256;
  const rcSp = new Float32Array(RC_MAX), rcHw = new Float32Array(RC_MAX), rcHl = new Float32Array(RC_MAX), rcFx = new Float32Array(RC_MAX), rcFz = new Float32Array(RC_MAX);
  const bigType = new Map();
  function isBig(ty) {
    let big = bigType.get(ty);
    if (big === undefined) { big = /bus|truck|semi|tanker|fire|tow|garbage|van/.test(ty); bigType.set(ty, big); }
    return big;
  }
  function reactCars(dt) {
    const P = api('player');
    const vid = P && P.vehicle ? P.vehicle() : null;
    const horn = vid && ctx.input && ctx.input.down && ctx.input.down('horn');
    let pv = null;
    // r3-perf-cpu: מה שתלוי רק ברכב — פעם אחת לרכב (לא לכל זוג הולך-רגל×רכב): מהירות, "גדול" (במטמון לפי הדגם), כיוון
    const nv = Math.min(vnear.length, RC_MAX);
    let nMoving = 0;
    for (let j = 0; j < nv; j++) {
      const v = vnear[j];
      if (v.id === vid) pv = v;
      const sp = Math.abs(v.speed || 0);
      rcSp[j] = sp;
      if (sp < 1.5) continue;
      nMoving++;
      const big = isBig(v.type || '');
      const sg = Math.sign(v.speed || 1);
      rcHw[j] = big ? 1.35 : 1.0; rcHl[j] = big ? 5 : 2.4;
      rcFx[j] = Math.sin(v.heading) * sg; rcFz[j] = -Math.cos(v.heading) * sg;
    }
    for (let j = nv; j < vnear.length; j++) if (vnear[j].id === vid) pv = vnear[j];
    if (!nMoving && !(horn && pv)) return;
    for (let ai = 0; ai < agents.length; ai++) {
      const a = agents[ai];
      if (a.st === ST.FALL || a.st === ST.DODGE || a.st === ST.INSIDE || a.st === ST.SIT) continue;
      for (let j = 0; j < nv; j++) {
        const sp = rcSp[j];
        if (sp < 1.5) continue;
        const v = vnear[j];
        const hw = rcHw[j], hl = rcHl[j];
        const fx = rcFx[j], fz = rcFz[j];
        const dx = a.x - v.x, dz = a.z - v.z;
        if (dx * dx + dz * dz > 400) continue;
        const along = dx * fx + dz * fz, lat = dx * -fz + dz * fx;
        // פגיעה: בתוך גוף הרכב
        if (Math.abs(lat) < hw + 0.15 && along > -hl && along < hl + 0.4 && sp > 3.5) { fall(a, v, fx, fz, sp); break; }
        // על מעבר חצייה, ורכב מחשב שעוד יכול לעצור — הוא עוצר (traffic רואה את המעבר); לא קופצים מכל רכב שמאט לפנינו
        if (a.crossing && v.driver === 'ai' && (sp * sp) / 7 + 0.4 < along - hl) continue;
        // סכנה: הרכב יגיע אליו בתוך ~1.3 שנ'
        if (Math.abs(lat) < hw + 0.9 && along > hl - 0.5 && along < hl + sp * 1.3 + 2.5) { dodge(a, v, fx, fz, lat, hw); break; }
      }
      if (horn && pv && a.st !== ST.LOOK && a.st !== ST.FALL && a.st !== ST.DODGE && !a.crossing) hearHorn(a, pv, dt);
    }
  }
  function hearHorn(a, pv, dt) {
    const d = hyp(a.x - pv.x, a.z - pv.z);
    if (d < 35 && rnd() < dt * 6) { startLook(a, pv, 1.6 + rnd()); if (rnd() < 0.25) a.pose = 4; stat.looks++; }
  }
  function onRoadAt(x, z, y) { return !!(pn.FP && pn.FP.yAt(x, z, y) != null); }
  // באמצע מעבר חצייה: אחרי ההתחמקות ממשיכים את החצייה אל הצד השני (לא חוזרים באלכסון על הכביש)
  function rememberCross(a) {
    a.resume = null;
    const lk = a.link;
    if (a.st === ST.LINK && lk && lk.X) {
      lk.X.users = Math.max(0, lk.X.users - 1);
      if (a.crossing) a.resume = { pts: a.path.slice(a.pi + 1), lk };
    }
    a.crossGo = false; a.crossing = false;
  }
  function dodge(a, v, fx, fz, lat, hw) {
    const rx = -fz, rz = fx;
    let sd = lat >= 0 ? 1 : -1;
    const need = hw + 1.1 - Math.abs(lat);
    const dist = Math.max(1.4, Math.min(2.8, need + 0.6));
    let tx = a.x + rx * sd * dist, tz = a.z + rz * sd * dist;
    const roadNow = onRoadAt(a.x, a.z, a.y - 0.15);
    if (!roadNow && onRoadAt(tx, tz, a.y - 0.15)) { // לא קופצים לכביש — לצד השני
      const ux = a.x - rx * sd * dist, uz = a.z - rz * sd * dist;
      if (!onRoadAt(ux, uz, a.y - 0.15)) { sd = -sd; tx = ux; tz = uz; } else { tx = a.x + rx * sd * 0.6; tz = a.z + rz * sd * 0.6; }
    }
    rememberCross(a);
    a.st = ST.DODGE; a.t = 0; a.d0 = [a.x, a.z]; a.d1 = [tx, tz]; a.threat = { x: v.x, z: v.z }; a.pose = 2;
    a.yaw = Math.atan2(v.x - a.x, v.z - a.z);
    stat.dodges++;
  }
  function fall(a, v, fx, fz, sp) {
    rememberCross(a);
    a.st = ST.FALL; a.t = 0; a.pose = 0; a.threat = { x: v.x, z: v.z };
    a.yaw = Math.atan2(v.x - a.x, v.z - a.z); // פונה אל הרכב ונופל אחורה
    const k = Math.min(3, sp * 0.25);
    a.fv = [fx * k, fz * k];
    stat.falls++;
  }

  // ---------- הפרדה: לא נכנסים זה בזה (אותו נתיב, אותו כיוון) ----------
  // r3-perf-cpu: המפה והרשימות נשמרות בין הקריאות (בלי Map ומערכים חדשים כל 4 צעדים); מתאפסת כשהיא גדלה מדי
  const byLane = new Map(), laneLists = [];
  function separate() {
    if (byLane.size > 400) { byLane.clear(); laneLists.length = 0; }
    for (let i = 0; i < laneLists.length; i++) laneLists[i].length = 0;
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      a.vCur = a.v * (rainHurry && !(a.look.umb) ? 1.3 : 1);
      if (a.st !== ST.WALK) continue;
      let l = byLane.get(a.lane);
      if (!l) { l = []; byLane.set(a.lane, l); laneLists.push(l); }
      l.push(a);
    }
    for (let i = 0; i < laneLists.length; i++) if (laneLists[i].length > 1) separateLane(laneLists[i]);
  }
  function separateLane(list) {
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = 0; j < list.length; j++) {
        if (i === j) continue;
        const b = list[j];
        const ahead = (b.s - a.s) * a.dir;
        if (ahead <= 0 || ahead > 1.4) continue;
        if (b.dir === a.dir) { if (Math.abs(a.off - b.off) < 0.45) a.vCur = Math.min(a.vCur, b.vCur * 0.95); }
        else if (Math.abs(a.off - b.off) < 0.45) { a.off = a.dir * Math.min(a.lane.w * 0.5 - 0.3, Math.abs(a.off) + 0.35); }
      }
    }
  }

  // ---------- מכשול על המדרכה: רכב שעומד עליה, או השחקן ברגל — עוקפים; אין מקום — חוזרים (קודם עברו דרכם) ----------
  // a.offT — ההיסט לרוחב המדרכה שאליו הולכים בהדרגה (sideStep); NaN — בלי עקיפה (השדה נשאר מספר עשרוני: בלי הקצאות)
  const lp = { x: 0.5, y: 0.5, z: 0.5, tx: 0.5, tz: 0.5, nx: 0.5, nz: 0.5, i: 0 };
  function around(a, x, z, h, hl, hw) {
    const l = a.lane, dx = x - a.x, dz = z - a.z;
    sampleLane(l, a.s, lp);
    const fx = Math.sin(h), fz = -Math.cos(h), c = Math.abs(fx * lp.tx + fz * lp.tz), s = Math.sqrt(Math.max(0, 1 - c * c));
    const al = (dx * lp.tx + dz * lp.tz) * a.dir, la = dx * lp.nx + dz * lp.nz, ea = hl * c + hw * s, el = hl * s + hw * c + 0.42;
    if (al < -ea - 0.2 || al > ea + 2.6) return false; // מאחור / עוד רחוק
    const co = a.off + la; // מרכז המכשול לרוחב המדרכה
    const want = a.dir * Math.min(a.look.k, l.w * 0.5 - 0.35);
    if (Math.abs(want - co) >= el && Math.abs(a.off - co) >= el - 0.05) return false; // המסלול הרגיל עובר לידו
    const lim = l.w * 0.5 - 0.2, o1 = co - el, o2 = co + el;
    const ok1 = Math.abs(o1) <= lim, ok2 = Math.abs(o2) <= lim;
    if (ok1 || ok2) { a.offT = ok1 && (!ok2 || Math.abs(o1 - a.off) <= Math.abs(o2 - a.off)) ? o1 : o2; if (Math.abs(a.off - co) < el - 0.1 && al - ea < 0.7) a.vCur = 0.15; return true; }
    if (al - ea < 0.9 && al > 0) { a.dir = -a.dir; a.offT = NaN; stat.uturns++; } // המדרכה חסומה כולה
    return true;
  }
  function avoidStanding() {
    const P = api('player'), foot = P && P.mode && P.mode() === 'foot' ? playerPos() : null;
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      if (a.st !== ST.WALK || !a.lane) { a.offT = NaN; continue; }
      let hit = false;
      if (foot && (foot.x - a.x) ** 2 + (foot.z - a.z) ** 2 < 9) hit = around(a, foot.x, foot.z, 0, 0.3, 0.3);
      for (let j = 0; j < vnear.length && !hit; j++) {
        const v = vnear[j];
        if ((v.x - a.x) ** 2 + (v.z - a.z) ** 2 > 90 || Math.abs(v.speed || 0) > 1.5) continue;
        const big = isBig(v.type || '');
        hit = around(a, v.x, v.z, v.heading, big ? 4.5 : 2.35, big ? 1.25 : 0.95);
      }
      if (!hit && a.offT === a.offT) { a.offT = a.dir * Math.min(a.look.k, a.lane.w * 0.5 - 0.35); if (Math.abs(a.offT - a.off) < 0.02) a.offT = NaN; }
    }
  }

  let rainHurry = false;
  // השחקן בפנים (הבית, הטרמינל): העולם בחוץ לא נראה — בלי הולכי רגל (לא מציירים ולא מזיזים) עד שיוצאים
  let inside = false;
  function checkInside() {
    let v = false;
    try { const H = api('home'); if (H && H.inside && H.inside()) v = true; } catch { /* מתעלמים */ }
    try { const C = api('city'); const t = C && C.terminal ? C.terminal() : null; if (t && t.inside && t.inside()) v = true; } catch { /* מתעלמים */ }
    inside = v;
  }
  let candT = -10, avoidT = -10;
  let lastPX = null, lastPZ = null;

  function update(dt) {
    if (!graph || !enabled) return;
    const t0 = performance.now();
    tick++; simT += dt;
    if (tick % 30 === 1) checkInside();
    if (inside) { zact.length = 0; return; }
    const q = qCfg;
    const pp = playerPos();
    const px = pp.x, pz = pp.z;
    const jump = lastPX == null || hyp(px - lastPX, pz - lastPZ) > 120;
    lastPX = px; lastPZ = pz;
    if (jump) { while (agents.length) removeAgent(agents.length - 1); for (const s of stops) s.n = 0; candT = -10; }
    if (simT - avoidT > 2) { avoidT = simT; refreshAvoid(); const R = api('render'); const w = R && R.wetness ? R.wetness() : 0; rainHurry = Number.isFinite(w) && w > 0.35; }
    if (simT - candT > 1 || jump) { candT = simT; refreshCandidates(px, pz, q.R); }
    if (tick % 15 === 0 || jump) pollCrossings(px, pz, q.R);
    // הופעה / היעלמות
    if (tick % 20 === 0 || jump) {
      const ci = camInfo();
      const want = targetCount();
      let walkers = 0;
      for (const a of agents) if (!a.stop && !a.plaza) walkers++;
      const n = jump ? want : Math.min(3, want - walkers);
      for (let i = 0; i < n; i++) spawnOne(px, pz, q.R, ci, jump);
      for (let i = 0; i < (jump ? 12 : 1); i++) spawnStopWaiters(px, pz, q.R, ci, jump);
      for (let i = 0; i < (jump ? 30 : 1); i++) spawnPlaza(px, pz, q.R, ci, jump);
      for (let i = agents.length - 1; i >= 0; i--) {
        const a = agents[i];
        const d = hyp(a.x - px, a.z - pz);
        const seen = ci && inView(ci, a.x, a.z, 0.1) && hyp(a.x - ci.x, a.z - ci.z) < 90;
        if (a.gone || d > q.R + 60 || (d > q.R + 15 && !seen) || (walkers > want + 4 && d > q.R * 0.7 && !seen && !a.stop && !a.plaza)) { if (!a.stop || d > q.R) { const w = !a.stop && !a.plaza; removeAgent(i); if (w) walkers--; } }
      }
    }
    if (tick % 2 === 0) {
      const V = api('vehicles');
      const list = V && V.listInto ? V.listInto(vlist) : V && V.list ? V.list() : [];
      vnear.length = 0; // r3-perf-cpu: אותו מערך (בלי הקצאה כל שני צעדים)
      if (list) for (let j = 0; j < list.length; j++) { const v = list[j]; if (Math.abs(v.x - px) < q.R + 30 && Math.abs(v.z - pz) < q.R + 30) vnear.push(v); }
      reactCars(dt * 2);
    }
    if (tick % 4 === 0) { separate(); avoidStanding(); scanZebras(dt * 4); }
    for (let i = 0; i < agents.length; i++) stepAgent(agents[i], dt);
    const ms = performance.now() - t0;
    stat.ms = stat.ms * 0.95 + ms * 0.05;
    if (ms > stat.maxMs) stat.maxMs = ms;
  }

  // ---------- ציור ----------
  function frame() {
    if (!graph || !meshes) return;
    const t0 = performance.now();
    const ci = camInfo();
    const q = qCfg;
    const N = meshes.near, Fm = meshes.far;
    let nn = 0, nf = 0;
    if (ci && enabled && !inside) {
      const R = api('render');
      const night = R && R.isNight && R.isNight() ? 1 : 0;
      meshes.material.userData.glow.value = night ? 0.16 : 0;
      // הקרובים ביותר — ברמת הפירוט הגבוהה (עד q.near), השאר ברחוקה
      vis.length = 0;
      viewLim(ci, 0.12);
      for (let i = 0; i < agents.length; i++) {
        const a = agents[i];
        if (a.st === ST.INSIDE) continue;
        // (כמו inView — אותו חישוב, כאן במקום: רץ לכל הולך רגל בכל פריים)
        const dx = a.x - ci.x, dz = a.z - ci.z, d = hyp(dx, dz);
        if (d > q.farD || (!noCull && d >= 4 && !((dx * ci.dx + dz * ci.dz) / (d * ci.h) > ci.lim))) continue;
        a._d = d; vis.push(a);
      }
      vis.sort(byD);
      for (let i = 0; i < vis.length; i++) {
        const a = vis[i];
        let M, k;
        if (a._d < q.nearD && nn < q.near) { M = N; k = nn++; } else if (nf < Fm.instanceMatrix.count) { M = Fm; k = nf++; } else continue;
        writeInstance(M, k, a, rainHurry);
      }
    }
    N.count = nn; Fm.count = nf;
    // r3-perf3: בלי מערך חדש בכל פריים ([N, Fm], רשימת השמות)
    markInst(N); markInst(Fm);
    stat.frameMs = stat.frameMs * 0.95 + (performance.now() - t0) * 0.05;
  }
  function markInst(M) {
    if (!M.count) return;
    markRange(M.instanceMatrix, M.count * 16);
    const A = M.geometry.attributes;
    markRange(A.iShirt, M.count * 4); markRange(A.iPants, M.count * 4); markRange(A.iSkin, M.count * 4); markRange(A.iAcc, M.count * 4); markRange(A.iAnim, M.count * 4);
  }
  // כמו clearUpdateRanges + addUpdateRange(0, count), עם אותו אובייקט טווח בכל פריים
  function markRange(at, count) {
    const r = at._tcR || (at._tcR = { start: 0, count: 0 });
    r.start = 0; r.count = count;
    at.needsUpdate = true;
    at.updateRanges.length = 0; at.updateRanges.push(r);
  }
  function writeInstance(M, k, a, rain) {
    const L = a.look;
    const sc = L.h / 1.75;
    let x = a.x, y = a.y + (a.hop || 0), z = a.z, yaw = a.yaw, pitch = a.pitch || 0;
    if (a.st === ST.SIT && a.seat) { x = a.seat[0]; z = a.seat[1]; yaw = a.seat[3]; y = a.seat[2] + 0.47 - 0.9 * sc; }
    if (a.st === ST.FALL) y += 0.12 * Math.min(1, -pitch / 1.2);
    _e.set(pitch, yaw, 0, 'YXZ');
    _q.setFromEuler(_e);
    _p.set(x, y, z); _s.set(sc, sc, sc);
    _m.compose(_p, _q, _s);
    _m.toArray(M.instanceMatrix.array, k * 16);
    const g = M.geometry.attributes;
    w4(g.iShirt, k, L.shirt[0], L.shirt[1], L.shirt[2], 0);
    w4(g.iPants, k, L.pants[0], L.pants[1], L.pants[2], 0);
    w4(g.iSkin, k, L.skin[0], L.skin[1], L.skin[2], L.hair);
    let fl = L.flags;
    if (rain && L.umb && !(fl & F.CART)) fl |= F.UMB;
    w4(g.iAcc, k, L.acc[0], L.acc[1], L.acc[2], fl);
    const pose = a.st === ST.SIT ? 1 : a.pose || 0;
    w4(g.iAnim, k, a.ph % (TAU * 64), a.amp, pose, a.headYaw || 0);
  }

  // ---------- api ----------
  function stateName(a) { return a.crossing ? 'cross' : ST_NAME[a.st]; }
  function pub(a) {
    return { id: a.id, x: +a.x.toFixed(2), y: +a.y.toFixed(2), z: +a.z.toFixed(2), yaw: +a.yaw.toFixed(3), state: stateName(a), kind: a.look.kind, h: +a.look.h.toFixed(2), flags: a.look.flags,
      lane: a.lane ? a.lane.id : -1, dist: a.lane ? a.lane.dist : null, waiting: a.st === ST.LINK && a.link && a.link.kind === 'cross' && !a.crossGo && a.pi === a.link.wait,
      link: a.st === ST.LINK && a.link ? a.link.kind : null, crossSig: a.link && a.link.X ? a.link.X.sig : null, crossLight: a.link && a.link.X ? a.link.X.last : null };
  }
  const apiObj = {
    count: () => agents.filter((a) => a.st !== ST.INSIDE).length,
    near(x, z, r = 30) { const out = []; for (const a of agents) if (a.st !== ST.INSIDE && (a.x - x) ** 2 + (a.z - z) ** 2 <= r * r) out.push(pub(a)); return out; },
    list: () => agents.filter((a) => a.st !== ST.INSIDE).map(pub),
    get: (id) => { const a = agents.find((b) => b.id === id); return a ? pub(a) : null; },
    setDensity(d) { if (Number.isFinite(d)) density = Math.max(0, Math.min(3, d)); return density; },
    density: () => density,
    setEnabled(v) { enabled = !!v; if (!enabled) { while (agents.length) removeAgent(agents.length - 1); if (meshes) { meshes.near.count = 0; meshes.far.count = 0; } } return enabled; },
    // בדיקות: האם הולך הרגל על משטח כביש (לא על מדרכה)
    audit() {
      const out = { total: 0, onRoad: 0, onRoadCross: 0, onRoadOther: [] };
      for (const a of agents) {
        if (a.st === ST.INSIDE) continue;
        out.total++;
        const road = onRoadAt(a.x, a.z, a.y - 0.15) && Math.abs((pn.FP.yAt(a.x, a.z, a.y - 0.15) ?? 0) - a.y) < 0.12;
        if (!road) continue;
        out.onRoad++;
        if (a.crossing || a.st === ST.DODGE || a.st === ST.FALL || a.st === ST.LOOK) out.onRoadCross++;
        else out.onRoadOther.push(pub(a));
      }
      return out;
    },
    // בדיקות: הולך רגל שעומד במקום (x, z) — הקרוב לשם עובר לשם (הולך על הנתיב הקרוב)
    place(x, z) {
      const hit = graph && graph.nearestLane(x, z, 30);
      if (!hit) return null;
      const look = makeLook(nextId * 31 + 5, false);
      look.flags &= ~F.CART;
      const a = newAgent(look, x, 0, z);
      placeOnLane(a, hit.l, hit.s, 1);
      a.st = ST.IDLE; a.t = 0; a.tEnd = 30; a.lookYaw = a.yaw;
      return pub(a);
    },
    // on=false: בלי סינון לפי חרוט הראייה; at={x,z} — נקודת הייחוס לרמות הפירוט (המצלמה המוחלפת של הבדיקה)
    setCull(on, at) { noCull = !on; viewAt = at && Number.isFinite(at.x) ? { x: at.x, z: at.z } : null; return !noCull; },
    // מעברי חצייה פעילים עכשיו (מערך פנימי — לקריאה בלבד): מי על הכביש ומי מחכה על השפה. ריק כשהמערכת כבויה
    zebras: () => (enabled ? zact : NONE),
    graphStats: () => (graph ? { ...graph.stats } : null),
    crossings: (x, z, r = 200) => (graph ? graph.crossings.filter((X) => (X.x - x) ** 2 + (X.z - z) ** 2 < r * r).map((X) => ({ id: X.id, x: X.x, z: X.z, sig: X.sig, light: X.last, cA: X.cA, cB: X.cB, nid: X.nid, heading: X.heading })) : []),
  };
  function snapshot() {
    const states = {};
    for (const a of agents) { const s = stateName(a); states[s] = (states[s] || 0) + 1; }
    return { ready: !!graph, inside, count: apiObj.count(), near: meshes ? meshes.near.count : 0, far: meshes ? meshes.far.count : 0, want: graph ? targetCount() : 0, quality: qual,
      graph: graph ? graph.stats : null, states, stats: { ...stat, ms: +stat.ms.toFixed(3), maxMs: +stat.maxMs.toFixed(2), frameMs: +stat.frameMs.toFixed(3) } };
  }
  function setQuality(qq) { if (Q[qq]) { qual = qq; qCfg = Q[qq]; } }
  function dispose() { if (group) { try { api('render').remove(group); } catch { /* מתעלמים */ } } }
  return { init, update, frame, api: apiObj, snapshot, setQuality, dispose };
}

function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; }
function turnYaw(a, T) {
  let d = T.want - a.yaw;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  a.yaw = a.yaw + d * Math.min(1, T.k);
}
