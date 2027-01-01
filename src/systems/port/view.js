// הנמל — הציור. הכול בשכבה המשותפת של התנועה (farcars.js, BatchedMesh אחד) — בלי קריאות ציור משלו, חוץ מאחת למספרי
// המכולות (רק מקרוב). מופעל רק כשהמצלמה ליד הנמל, ליד מסוף המטען או ליד משאית; אחרת — אפס עבודה.
import * as THREE from 'three';
import * as M from './mesh.js';
import { boxGeo } from './boxes.js';
import { roadTrailer, wideDoor } from './trailer_mesh.js';
import { TR } from './trailer.js';
import { citySight } from '../../shared/city_sight.js';
import { SHAPES, COLORS, RTG, CENTER, BOX_H, OWNERS } from './plan.js';

const NEAR = 1300;          // מ' מהמצלמה למרכז הנמל
const RICH = 34;            // מכולה עם הכול: צלעות אמיתיות, יציקות, צירים, חלודה
const DETAIL = 105;         // מכולה עם צלעות ודלתות / קופסה פשוטה
const NUM_R = 85;           // מספרים על המכולות
const STILL = 320;          // כמה מכולות עומדות יש להן מקום ברשת הקבועה (מעבר לזה — בשכבה המשותפת)
const REST = 12;            // פריימים בלי תזוזה עד שמכולה נחשבת עומדת
const TINY = 700;           // מעבר לזה גורר, כבלים ותופסן הם פיקסל או שניים — לא מציירים
const SPAN = 480;           // רדיוס הנמל, עם הרציפים
const TRACT_COL = ['#efb310', '#e9ecec', '#e2661a'].map((c) => new THREE.Color(c));

export function createView({ ctx, group, sim, road, far: F, rail }) {
  const cols = COLORS.map((c) => new THREE.Color(c)), WHITE = new THREE.Color(1, 1, 1);
  const sh = {};
  let nums = null, built = 0, still = null;
  // הכיתובים קודם לכול (מוסתרים): השיידר שלהם מתקמפל במסך הטעינה, ולא בדרך לנמל
  nums = M.createNumbers(96); group.add(nums.mesh);
  const freeK = [], held = new Set(); // still — מכולות שעומדות (farcars.createStill): המקומות הפנויים, ומי שמחזיק מקום
  // הצורות — מנה אחת לכל פריים (בלי עצירה)
  const lamps = (g) => (g.userData && g.userData.lamps ? { g: g.userData.lamps, glow: 1 } : null);
  const one = (g, tint) => { const s = F.shape([{ g, tint }, lamps(g)]); g.dispose(); return s; };
  // המכולות: SHAPES × 3 רמות פירוט (boxes.js). המספר של הצורה: SHAPES.length × רמה + הצורה
  const NS = SHAPES.length, boxId = new Int32Array(NS * 3).fill(-1), lodOf = (d2) => (d2 < RICH * RICH ? 0 : d2 < DETAIL * DETAIL ? 1 : 2);
  const partsOf = (k) => { const [ty, len] = SHAPES[k % NS], q = boxGeo(ty, len, (k / NS) | 0); return [{ g: q.body, tint: 1 }, q.fix && { g: q.fix }, q.led && { g: q.led, glow: 4 }]; };
  const free = (P) => { for (const p of P) if (p) p.g.dispose(); };
  const built3 = []; // הצורות הבנויות, עד שנוצרת הרשת הקבועה
  const boxStep = (k) => () => { const P = partsOf(k), g = F.build(P); free(P); boxId[k] = F.addBuilt(g); built3[k] = g; };
  const steps = [
    ...Array.from({ length: NS * 3 }, (_, i) => boxStep((i + NS) % (NS * 3))), // קודם הרמה האמצעית
    () => { // הערימות (still): אותן צורות באותו סדר
      if (!F.createStill) return;
      still = F.createStill('port-stacks', STILL, built3, new THREE.Sphere(new THREE.Vector3(CENTER.x, 6, CENTER.z), SPAN)); for (let k = STILL - 1; k >= 0; k--) freeK.push(k);
      built3.length = 0;
    },
    () => { sh.rtg = one(M.rtgFrame(RTG.span, RTG.h)); },
    () => { sh.trolley = one(M.rtgTrolley()); sh.s40 = one(M.spreader(12.19)); sh.s20 = one(M.spreader(6.06)); sh.cable = one(M.cable()); },
    () => { sh.tr = one(M.ttractor()); sh.tl = one(M.ttrailer()); },
    () => { sh.stk = one(M.stackerBody()); sh.boom = one(M.stackerBoom()); },
    () => { sh.door = one(doorGeo()); const w = wideDoor(); sh.wide = F.shape(w); free(w); },
    () => { const P = roadTrailer(); sh.road = F.shape(P); free(P); },
  ];
  // הכול נבנה בזמן פנוי אחרי הטעינה, צורה אחת במנה — לא בפריים שבו מגיעים לנמל
  if (ctx.defer) ctx.defer((deadline) => { while (built < steps.length) { if (F) steps[built++](); if (performance.now() >= deadline) break; } return built < steps.length; }, { key: 'port-view', maxWaitMs: 4000 });
  function doorGeo() { // פתח טעינה של מחסן: מסגרת וחלל כהה
    const g = new THREE.BufferGeometry(), P = [], N = [], C = [];
    const q = (x0, x1, y0, y1, z, c) => { for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]]) { P.push(x, y, z); N.push(0, 0, 1); C.push(c[0], c[1], c[2]); } };
    q(-2.4, 2.4, 0, 4.6, 0.06, [0.012, 0.014, 0.017]);
    for (let k = 0; k < 7; k++) for (const s of [-1, 1]) q(s * 2.55 - 0.2, s * 2.55 + 0.2, k * 0.7, k * 0.7 + 0.7, 0.12, k % 2 ? [0.02, 0.02, 0.02] : [0.85, 0.55, 0.03]);
    q(-2.75, 2.75, 4.6, 5.1, 0.12, [0.75, 0.78, 0.8]);
    for (const [x, z] of [[-2.7, 0.05], [2.7, 7.4], [2.7, 0.05], [-2.7, 0.05], [-2.7, 7.4], [2.7, 7.4]]) { P.push(x, 0.075, z); N.push(0, 1, 0); C.push(0.27, 0.25, 0.22); } // רחבת בטון עד המדרכה
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    return g;
  }
  // לוחיות המספרים: מקום באטלס לכל מכולה קרובה, הישן ביותר מתפנה
  const slotBox = [], slotT = [];
  let painted = 0;
  function slotFor(b, t) {
    if (b.stow != null && slotBox[b.stow] === b) { slotT[b.stow] = t; return b.stow; }
    if (painted >= 6) return -1; // עד 6 מספרים חדשים בפריים
    let k = -1;
    for (let i = 0; i < nums.capacity; i++) if (!slotBox[i]) { k = i; break; }
    if (k < 0) { let old = t - 1; for (let i = 0; i < nums.capacity; i++) if (slotT[i] < old) { old = slotT[i]; k = i; } }
    if (k < 0) return -1;
    slotBox[k] = b; slotT[k] = t; b.stow = k; painted++;
    nums.setSlot(k, b.num, b.ty === 'tank' ? -1 : b.own, COLORS[b.ci]);
    return k;
  }
  const _e = new THREE.Euler(), _m = new THREE.Matrix4(), _o = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const put = (id, x, y, z, h, col = WHITE, sx = 1, sy = 1, sz = 1) => { _q.setFromAxisAngle(UP, -h); _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)); F.put(id, _m, col); };
  let cam = null, clock = 0, count = 0, draws = 0;
  // יחידה (מכולה אחת או שתיים) לפי מטריצה של תחתית המרכז
  function drawBox(b, m) { _o.makeTranslation(0, 0, b.oz).premultiply(m); drawAt(b, _o); }
  function drawAt(b, m) {
    const e = m.elements, dx = e[12] - cam.x, dy = e[13] - cam.y, dz = e[14] - cam.z, d2 = dx * dx + dy * dy + dz * dz;
    F.put(boxId[lodOf(d2) * NS + b.sk], m, cols[b.ci]);
    count++; b.dr = draws; // הציור האחרון שלה (לבדיקות)
    if (d2 < NUM_R * NUM_R) { const k = slotFor(b, clock); if (k >= 0) nums.put(m, b.len, k); }
  }
  const _u = new THREE.Matrix4();
  // מכולה שעומדת: נכתבת פעם אחת לרשת הקבועה. בכל פריים רק מרחק — פרטים מקרוב ומספר
  function rest(b, c) {
    const e = c.m.elements, dx = e[12] - cam.x, dy = e[13] - cam.y, dz = e[14] - cam.z, d2 = dx * dx + dy * dy + dz * dz, g = lodOf(d2) * NS + b.sk;
    if (c.k < 0) { c.k = freeK.pop(); held.add(b); still.set(c.k, g, c.m, cols[b.ci]); } else still.kind(c.k, g);
    c.f = draws; count++; b.dr = draws;
    if (d2 < NUM_R * NUM_R) { const k = slotFor(b, clock); if (k >= 0) nums.put(c.m, b.len, k); }
  }
  const fresh = () => ({ x: NaN, y: 0, z: 0, h: 0, oz: 0, n: 0, k: -1, f: 0, sl: null, m: new THREE.Matrix4() }); // k — המקום ברשת הקבועה, n — כמה פריימים היא עומדת
  function letGo(b) { const c = b.at; still.hide(c.k); freeK.push(c.k); c.k = -1; held.delete(b); }
  function drawUnit(u) {
    if (u.sh) { // על הסיפון: עם הנדנוד של האונייה
      const sl = u.stow; if (!sl || !u.sh.obj) return;
      // מרחוק (מעל 600 מ') ואונייה קשורה: הנדנוד קטן מפיקסל — המכולות עומדות ברשת הקבועה, והמקום מתעדכן פעם בשנייה
      if (still && !(u.sh.vs > 0.01) && d2xz(u.sh.x, u.sh.z) > 360000) {
        const n = u.boxes.length;
        for (let i = 0; i < n; i++) {
          const b = u.boxes[i], c = b.at || (b.at = fresh());
          if (c.sl !== sl || c.k < 0 || (draws + b.ci) % 60 === 0) {
            u.sh.obj.updateMatrix(); c.m.makeTranslation(0, 0, b.oz).premultiply(_u.makeTranslation(sl.x, sl.y, sl.z).premultiply(u.sh.obj.matrix));
            c.sl = sl; c.x = NaN; c.n = 0; if (c.k >= 0) letGo(b);
          }
          if (c.k >= 0 || freeK.length) rest(b, c); else drawAt(b, c.m);
        }
        return;
      }
      u.sh.obj.updateMatrix();
      _u.makeTranslation(sl.x, sl.y, sl.z).premultiply(u.sh.obj.matrix);
    } else { // רוב המכולות עומדות בערימה: המטריצה של כל אחת נשמרת, ומחושבת שוב רק כשהיא זזה
      for (let i = 0; i < u.boxes.length; i++) {
        const b = u.boxes[i], c = b.at || (b.at = fresh());
        if (c.x !== u.x || c.y !== u.y || c.z !== u.z || c.h !== u.h || c.oz !== b.oz) {
          c.x = u.x; c.y = u.y; c.z = u.z; c.h = u.h; c.oz = b.oz;
          _q.setFromAxisAngle(UP, -u.h); c.m.makeTranslation(0, 0, b.oz).premultiply(_u.compose(_p.set(u.x, u.y, u.z), _q, _s.set(1, 1, 1)));
          c.n = 0; if (c.k >= 0) letGo(b); // זזה: חוזרת לשכבה המשותפת עד שתעמוד שוב
        } else if (c.n < REST) c.n++;
        if (still && c.n >= REST && (c.k >= 0 || (freeK.length && (u.x - CENTER.x) ** 2 + (u.z - CENTER.z) ** 2 < (SPAN - 20) ** 2))) rest(b, c); else drawAt(b, c.m);
      }
      return;
    }
    for (let i = 0; i < u.boxes.length; i++) drawBox(u.boxes[i], _u);
  }
  function hook(x, y, z, h, len, railY) { // עגלה, כבלים ותופסן. y — ראש המכולה
    put(sh.trolley, x, railY, z, h);
    put(sh.cable, x, railY, z, h, WHITE, 1, Math.max(0.1, railY - y - M.SPREADER_TOP), 1);
    put(len > 9 ? sh.s40 : sh.s20, x, y, z, h);
  }
  const lenOf = (c) => { const u = c.cargo || (c.job && c.job.u); return u && u.boxes.length === 1 && u.boxes[0].len < 9 ? 6 : 12; };
  const d2xz = (x, z) => (x - cam.x) ** 2 + (z - cam.z) ** 2;

  // מלגזת מכולות: q = { x, z, h, gy, top — ראש המכולה מעל הקרקע, bx, bz — מרכז המכולה }
  function drawStacker(q) {
    put(sh.stk, q.x, q.gy, q.z, q.h);
    // הזרוע: מהציר (מאחור למעלה) אל ראש התופסן
    const P = M.STACKER_PIVOT, c = Math.cos(q.h), s = Math.sin(q.h);
    const px = q.x + P.x * c - P.z * s, pz = q.z + P.x * s + P.z * c, py = q.gy + P.y;
    const ty = q.gy + q.top + M.SPREADER_TOP, fw = Math.hypot(q.bx - px, q.bz - pz), len = Math.hypot(fw, ty - py);
    _q.setFromAxisAngle(UP, -q.h); _o.makeRotationFromQuaternion(_q);
    _m.makeRotationX(Math.atan2(ty - py, fw)).premultiply(_o).setPosition(px, py, pz);
    _m.scale(_s.set(1, 1, len)); F.put(sh.boom, _m, WHITE);
    put(q.len > 9 ? sh.s40 : sh.s20, q.bx, q.gy + q.top, q.bz, q.h + Math.PI / 2);
  }
  // ציור נוסף (shift.js): { active(d2xz) → bool, draw(K) }
  const extra = [], K = { F: null, M4: THREE.Matrix4, d2: d2xz, sh, put, hook, stacker: drawStacker, drawBox, tract: TRACT_COL };

  // מרחוק (מעל 600 מ') וכשהנמל כולו מחוץ לשדה הראייה — אין מה לצייר בחצר
  function ahead(camera) {
    const dx = CENTER.x - cam.x, dz = CENTER.z - cam.z, d = Math.hypot(dx, dz); if (d < 600) return true;
    const e = camera.matrixWorld.elements, fx = -e[8], fz = -e[10], l = Math.hypot(fx, fz); if (l < 0.6 || !camera.fov) return true; // מבט תלול למטה
    const half = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * (camera.aspect || 1.78)) + Math.asin(SPAN / d) + 0.12;
    return half >= Math.PI || (dx * fx + dz * fz) / (d * l) > Math.cos(half);
  }

  // r8-fast: מאחורי הבניינים — כל התאים (80 מ') שיש בהם מכולה, מנוף או גורר מוסתרים. רק מעל 600 מ' מהמרכז; התאים מתעדכנים כל ~3 שנ'
  const sight = citySight(() => { const R = ctx.api('render'); return R && R.scene ? R.scene() : null; }), cellK = new Map();
  let cells = [], cellT = 0, sawAt = 0;
  function buildCells() {
    cellK.clear();
    const add = (x, z, top) => { const i = Math.floor(x / 80), j = Math.floor(z / 80), k = i * 4096 + j, c = cellK.get(k); if (c) c[4] = Math.max(c[4], top); else cellK.set(k, [i * 80 - 8, i * 80 + 88, j * 80 - 8, j * 80 + 88, top]); };
    const S = sim.S; for (const u of S.units) { if (u.truck || u.wagon) continue; const x = u.sh ? u.sh.x : u.x, z = u.sh ? u.sh.z : u.z; if (u.sh) { for (const a of [-80, 0, 80]) for (const b of [-80, 0, 80]) add(x + a, z + b, sim.gy + 45); } else add(x, z, sim.gy + 22); }
    for (const t of S.tractors) add(t.x, t.z, sim.gy + 6);
    for (const c of sim.rtg) for (let x = RTG.cx - 40; x <= RTG.cx + 40; x += 40) add(x, c.a, sim.gy + RTG.h + 8);
    if (sim.rail) add(sim.rail.x, sim.rail.z, rail ? rail.y + rail.h + 4 : 40);
    cells = [...cellK.values()].sort((a, b) => b[4] - a[4]); sawAt = 0;
  }
  function inSight() {
    if (d2xz(CENTER.x, CENTER.z) < 360000) return true;
    if ((cellT -= 1) <= 0) { cellT = 150; buildCells(); }
    const see = (c) => !sight.hides(c[0], c[1], c[2], c[3], c[4]);
    if (sawAt < cells.length && see(cells[sawAt])) return true; // התא שנראה בפעם הקודמת — קודם
    for (let i = 0; i < cells.length; i++) if (see(cells[i])) { sawAt = i; return true; }
    return !cells.length;
  }

  function frame(camera, alpha, dt) {
    void alpha;
    clock += dt;
    if (!F || !camera) return;
    cam = camera.position;
    const inPort = d2xz(CENTER.x, CENTER.z) < NEAR * NEAR && ahead(camera) && inSight();
    let any = inPort; K.F = F;
    if (!any && road.ready()) for (const t of road.trucks) if (t.vid && d2xz(t.x, t.z) < 420 * 420) { any = true; break; }
    if (!any && rail && d2xz(rail.air.x, rail.air.z) < 700 * 700) any = true;
    if (!any && road.ready()) for (const d of road.dests) if (d2xz(d.D.x || d.D.d1, d.D.z || d.D.face) < 420 * 420) { any = true; break; }
    if (!any) for (const r of road.rigs.list) if (d2xz(r.x, r.z) < 420 * 420) { any = true; break; }
    if (!any && road.ready()) for (const d of road.bays) if (d2xz(d.leg.bay.x, d.D.face) < 420 * 420) { any = true; break; }
    if (!any) for (const e of extra) if (e.active(d2xz)) { any = true; break; }
    if (still) still.mesh.visible = any && inPort;
    if (!any) { if (nums && nums.mesh.visible) { nums.begin(); nums.end(); } return; }
    if (built < steps.length) { steps[built++](); return; }
    nums.begin(); painted = 0; count = 0; draws++;
    const S = sim.S;
    if (inPort) {
      for (const c of sim.rtg) {
        put(sh.rtg, RTG.cx, sim.gy - 0.02, c.a, 0);
        if (d2xz(c.x, c.z) > TINY * TINY) continue;
        hook(c.x, c.y, c.z, 0, lenOf(c), sim.gy + RTG.h);
      }
      for (const t of S.tractors) {
        if (d2xz(t.x, t.z) > TINY * TINY) continue;
        put(sh.tr, t.x, t.gy, t.z, t.h, TRACT_COL[t.col]);
        put(sh.tl, t.x, t.gy, t.z, t.th);
      }
      if (sim.rail) hook(sim.rail.x, sim.rail.y, sim.rail.z, Math.PI / 2, 12, rail.y + rail.h - 0.6);
    }
    if (rail && rail.airCrane && d2xz(rail.air.x, rail.air.z) < 700 * 700) { const c = rail.airCrane; hook(c.x, c.y, c.z, Math.PI / 2, 12, rail.air.y + rail.h - 0.6); }
    // המכולות: כל יחידה פעם אחת, לפי מי שמחזיק אותה
    // (רק משאית נוסעת לידנו בעיר — אין מה לעבור על כל המכולות)
    let piles = inPort || (rail && d2xz(rail.air.x, rail.air.z) < 700 * 700);
    if (!piles && road.ready()) for (const d of road.dests) if (d2xz(d.D.x || d.D.d1, d.D.z || d.D.face) < 700 * 700) { piles = true; break; }
    // מאחורי המצלמה (מעל 70 מ', כדי שהצל עוד ייראה) — לא מציירים. במבט תלול למטה — הכול
    const ce = camera.matrixWorld.elements, cl = Math.hypot(ce[8], ce[10]), bx = cl > 0.6 ? -ce[8] / cl : 0, bz = cl > 0.6 ? -ce[10] / cl : 0;
    if (piles) for (const u of S.units) {
      if (u.wagon) { if (rail && rail.wagonMatrix(u.wagon - 1, _u)) { const e = _u.elements; if (d2xz(e[12], e[14]) < NEAR * NEAR) for (const b of u.boxes) drawBox(b, _u); } continue; }
      if (u.truck) continue;
      const x = u.sh ? u.sh.x : u.x, z = u.sh ? u.sh.z : u.z;
      if (d2xz(x, z) > NEAR * NEAR || ((x - cam.x) * bx + (z - cam.z) * bz < -70 && !(u.boxes[0].at && u.boxes[0].at.k >= 0))) continue;
      if (u.sh && u.sh.obj && u.sh.phases && u.sh.phases[u.sh.ph].kind === 'away') continue;
      drawUnit(u);
    }
    if (inPort) for (const b of held) if (b.at.f !== draws) letGo(b); // נלקחה מהערימה (משאית, קרון, אונייה) או יצאה מהנמל
    // על משאיות הכביש (וכל ראש תורן, גם של השחקן): הנגרר והמטען לפי התנוחה המדויקת של הרכב המצויר
    const rl = road.rigs.list;
    for (let i = 0; i < rl.length; i++) {
      const r = rl[i], o = ctx.api('vehicles').object3d(r.vid);
      if (!o || (!r.semi && !r.cargo && !r.cars) || d2xz(o.position.x, o.position.z) > 420 * 420 || (r.own && r.own.hid)) continue;
      _o.compose(o.position, o.quaternion, _s.set(1, 1, 1));
      if (r.cars) { road.drops.cars(K, _o, r.cars, r.seed || 0); continue; }
      if (r.semi) { // הפין על צלחת הגרירה; השיפוע — בין הפין לסרנים
        _p.set(0, r.py, r.pz).applyMatrix4(_o);
        const y0 = _p.y - r.py, pitch = Math.atan2(y0 - (r.y1 + 0.02), 9.6);
        _e.set(pitch, -r.th, 0, 'YXZ'); _o.compose(_p.setY(y0), _q.setFromEuler(_e), _s.set(1, 1, 1)); F.put(sh.road, _o, WHITE);
        _u.makeTranslation(0, TR.y, TR.z).premultiply(_o);
      } else _u.makeTranslation(0, M.CONT_DECK.y, M.CONT_DECK.z).premultiply(_o);
      if (r.cargo) for (const b of r.cargo.boxes) drawBox(b, _u);
    }
    if (road.ready()) {
      for (const d of road.bays) {
        const q = d.leg.bay; if (d2xz(q.x, q.D.face) > 420 * 420) continue;
        put(sh.wide, q.x, rail.groundAt(q.x, q.D.face + 1), q.D.face, 0); if (q.t >= 0) drawStacker(q);
      }
      for (const d of road.dests) {
        const D = d.D;
        if (D.kind === 'door') { if (d2xz(D.d1, D.face) < 420 * 420) { const y = rail.groundAt(D.d1, D.face + 1); put(sh.door, D.d1, y, D.face, 0); put(sh.door, D.d2, y, D.face, 0); } } else if (d2xz(D.x, D.z) < 420 * 420) {
          const q = d.leg.st;
          if (!q || q.x == null) continue;
          drawStacker(q);
        }
      }
    }
    if (extra.length) { K.F = F; for (const e of extra) e.draw(K); }
    nums.end();
  }
  let night = -1;
  void BOX_H; void OWNERS;
  return { frame, extra, night(n) { if (nums && n !== night) { night = n; nums.night(n); } }, stats: () => ({ boxes: count, built, draws, still: held.size }), dispose() { if (still) still.dispose(); if (nums) { group.remove(nums.mesh); nums.dispose(); } } };
}
