// הנמל — הציור. הכול בשכבה המשותפת של התנועה (farcars.js, BatchedMesh אחד) — בלי קריאות ציור משלו, חוץ מאחת למספרי
// המכולות (רק מקרוב). מופעל רק כשהמצלמה ליד הנמל, ליד מסוף המטען או ליד משאית; אחרת — אפס עבודה.
import * as THREE from 'three';
import * as M from './mesh.js';
import { COLORS, RTG, CENTER, BOX_H, OWNERS } from './plan.js';

const NEAR = 1300;          // מ' מהמצלמה למרכז הנמל
const DETAIL = 105;         // מכולה עם צלעות ודלתות / קופסה פשוטה
const NUM_R = 85;           // מספרים על המכולות
const TRACT_COL = ['#efb310', '#e9ecec', '#e2661a'].map((c) => new THREE.Color(c));

export function createView({ ctx, group, sim, road, far: F, rail }) {
  const cols = COLORS.map((c) => new THREE.Color(c)), WHITE = new THREE.Color(1, 1, 1);
  const sh = {};
  let nums = null, built = 0;
  // הצורות — מנה אחת לכל פריים (בלי עצירה)
  const lamps = (g) => (g.userData && g.userData.lamps ? { g: g.userData.lamps, glow: 1 } : null);
  const one = (g, tint) => { const s = F.shape([{ g, tint }, lamps(g)]); g.dispose(); return s; };
  const plain = (len) => { // מכולה פשוטה: 5 פאות
    const g = new THREE.BoxGeometry(2.44, 2.59, len).toNonIndexed(); g.translate(0, 1.295, 0);
    const n = g.attributes.position.count, c = new Float32Array(n * 3), N = g.attributes.normal;
    for (let i = 0; i < n; i++) { const k = N.getY(i) > 0.5 ? 0.92 : N.getY(i) < -0.5 ? 0.4 : Math.abs(N.getX(i)) > 0.5 ? 0.8 : 0.72; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv');
    return g;
  };
  const steps = [
    () => { sh.b40 = one(M.box(12.19), 1); sh.b20 = one(M.box(6.06), 1); },
    () => { sh.p40 = one(plain(12.19), 1); sh.p20 = one(plain(6.06), 1); },
    () => { sh.rtg = one(M.rtgFrame(RTG.span, RTG.h)); },
    () => { sh.trolley = one(M.rtgTrolley()); sh.s40 = one(M.spreader(12.19)); sh.s20 = one(M.spreader(6.06)); sh.cable = one(M.cable()); },
    () => { sh.tr = one(M.ttractor()); sh.tl = one(M.ttrailer()); },
    () => { sh.stk = one(M.stackerBody()); sh.boom = one(M.stackerBoom()); },
    () => { nums = M.createNumbers(96); group.add(nums.mesh); },
    () => { sh.door = one(doorGeo()); },
  ];
  function doorGeo() { // פתח טעינה של מחסן: מסגרת וחלל כהה
    const g = new THREE.BufferGeometry(), P = [], N = [], C = [];
    const q = (x0, x1, y0, y1, z, c) => { for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]]) { P.push(x, y, z); N.push(0, 0, 1); C.push(c[0], c[1], c[2]); } };
    q(-2.4, 2.4, 0, 4.6, 0.06, [0.012, 0.014, 0.017]);
    for (let k = 0; k < 7; k++) for (const s of [-1, 1]) q(s * 2.55 - 0.2, s * 2.55 + 0.2, k * 0.7, k * 0.7 + 0.7, 0.12, k % 2 ? [0.02, 0.02, 0.02] : [0.85, 0.55, 0.03]);
    q(-2.75, 2.75, 4.6, 5.1, 0.12, [0.75, 0.78, 0.8]);
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    return g;
  }
  // לוחיות המספרים: מקום באטלס לכל מכולה קרובה, הישן ביותר מתפנה
  const slotBox = [], slotT = [];
  let painted = 0;
  function slotFor(b, t) {
    if (b.slot != null && slotBox[b.slot] === b) { slotT[b.slot] = t; return b.slot; }
    if (painted >= 6) return -1; // עד 6 מספרים חדשים בפריים
    let k = -1;
    for (let i = 0; i < nums.capacity; i++) if (!slotBox[i]) { k = i; break; }
    if (k < 0) { let old = t - 1; for (let i = 0; i < nums.capacity; i++) if (slotT[i] < old) { old = slotT[i]; k = i; } }
    if (k < 0) return -1;
    slotBox[k] = b; slotT[k] = t; b.slot = k; painted++;
    nums.setSlot(k, b.num, b.own % 4, COLORS[b.ci]);
    return k;
  }
  const _m = new THREE.Matrix4(), _o = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const put = (id, x, y, z, h, col = WHITE, sx = 1, sy = 1, sz = 1) => { _q.setFromAxisAngle(UP, -h); _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)); F.put(id, _m, col); };
  let cam = null, clock = 0, count = 0, draws = 0;
  // יחידה (מכולה אחת או שתיים) לפי מטריצה של תחתית המרכז
  function drawBox(b, m) { _o.makeTranslation(0, 0, b.oz).premultiply(m); drawAt(b, _o); }
  function drawAt(b, m) {
    const e = m.elements, dx = e[12] - cam.x, dy = e[13] - cam.y, dz = e[14] - cam.z, d2 = dx * dx + dy * dy + dz * dz;
    const long = b.len > 9, det = d2 < DETAIL * DETAIL;
    F.put(det ? (long ? sh.b40 : sh.b20) : long ? sh.p40 : sh.p20, m, cols[b.ci]);
    count++; b.dr = draws; // הציור האחרון שלה (לבדיקות)
    if (d2 < NUM_R * NUM_R) { const k = slotFor(b, clock); if (k >= 0) nums.put(m, b.len, k); }
  }
  const _u = new THREE.Matrix4();
  function drawUnit(u) {
    if (u.sh) { // על הסיפון: עם הנדנוד של האונייה
      const sl = u.slot; if (!sl || !u.sh.obj) return;
      u.sh.obj.updateMatrix();
      _u.makeTranslation(sl.x, sl.y, sl.z).premultiply(u.sh.obj.matrix);
    } else { // רוב המכולות עומדות בערימה: המטריצה של כל אחת נשמרת, ומחושבת שוב רק כשהיא זזה
      for (let i = 0; i < u.boxes.length; i++) {
        const b = u.boxes[i], c = b.at || (b.at = { x: NaN, y: 0, z: 0, h: 0, oz: 0, m: new THREE.Matrix4() });
        if (c.x !== u.x || c.y !== u.y || c.z !== u.z || c.h !== u.h || c.oz !== b.oz) {
          c.x = u.x; c.y = u.y; c.z = u.z; c.h = u.h; c.oz = b.oz;
          _q.setFromAxisAngle(UP, -u.h); c.m.makeTranslation(0, 0, b.oz).premultiply(_u.compose(_p.set(u.x, u.y, u.z), _q, _s.set(1, 1, 1)));
        }
        drawAt(b, c.m);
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
    put(sh.s20, q.bx, q.gy + q.top, q.bz, q.h + Math.PI / 2);
  }
  // ציור נוסף (shift.js): { active(d2xz) → bool, draw(K) }
  const extra = [], K = { F: null, M4: THREE.Matrix4, d2: d2xz, sh, put, stacker: drawStacker, drawBox };

  // מרחוק (מעל 600 מ') וכשהנמל כולו מחוץ לשדה הראייה — אין מה לצייר בחצר. SPAN: רדיוס הנמל, עם הרציפים
  const SPAN = 480;
  function ahead(camera) {
    const dx = CENTER.x - cam.x, dz = CENTER.z - cam.z, d = Math.hypot(dx, dz); if (d < 600) return true;
    const e = camera.matrixWorld.elements, fx = -e[8], fz = -e[10], l = Math.hypot(fx, fz); if (l < 0.6 || !camera.fov) return true; // מבט תלול למטה
    const half = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * (camera.aspect || 1.78)) + Math.asin(SPAN / d) + 0.12;
    return half >= Math.PI || (dx * fx + dz * fz) / (d * l) > Math.cos(half);
  }

  function frame(camera, alpha, dt) {
    void alpha;
    clock += dt;
    if (!F || !camera) return;
    cam = camera.position;
    const inPort = d2xz(CENTER.x, CENTER.z) < NEAR * NEAR && ahead(camera);
    let any = inPort;
    if (!any && road.ready()) for (const t of road.trucks) if (d2xz(t.x, t.z) < 420 * 420) { any = true; break; }
    if (!any && rail && d2xz(rail.air.x, rail.air.z) < 700 * 700) any = true;
    if (!any && road.ready()) for (const d of road.dests) if (d2xz(d.D.x || d.D.d1, d.D.z || d.D.face) < 420 * 420) { any = true; break; }
    if (!any) for (const e of extra) if (e.active(d2xz)) { any = true; break; }
    if (!any) { if (nums && nums.mesh.visible) { nums.begin(); nums.end(); } return; }
    if (built < steps.length) { steps[built++](); return; }
    nums.begin(); painted = 0; count = 0; draws++;
    const S = sim.S;
    if (inPort) {
      for (const c of sim.rtg) {
        put(sh.rtg, RTG.cx, sim.gy - 0.02, c.a, 0);
        hook(c.x, c.y, c.z, 0, lenOf(c), sim.gy + RTG.h);
      }
      for (const t of S.tractors) {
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
      if (d2xz(x, z) > NEAR * NEAR || (x - cam.x) * bx + (z - cam.z) * bz < -70) continue;
      if (u.sh && u.sh.obj && u.sh.phases && u.sh.phases[u.sh.ph].kind === 'away') continue;
      drawUnit(u);
    }
    // על משאיות הכביש: התנוחה המדויקת של הרכב המצויר
    if (road.ready()) {
      const V = ctx.api('vehicles');
      for (const t of road.trucks) {
        if (!t.vid || !t.cargo || t.hid) continue;
        const o = V.object3d(t.vid);
        if (!o || d2xz(o.position.x, o.position.z) > 420 * 420) continue;
        _o.compose(o.position, o.quaternion, _s.set(1, 1, 1));
        _u.makeTranslation(0, M.CONT_DECK.y, M.CONT_DECK.z).premultiply(_o);
        for (const b of t.cargo.boxes) drawBox(b, _u);
      }
      for (const d of road.dests) {
        const D = d.D;
        if (D.kind === 'door') { if (d2xz(D.d1, D.face) < 420 * 420) { const y = rail.groundAt(D.d1, D.face + 1); put(sh.door, D.d1, y, D.face, 0); put(sh.door, D.d2, y, D.face, 0); } } else if (d2xz(D.x, D.z) < 420 * 420) {
          const q = d.leg.st;
          if (q.x == null) continue;
          drawStacker(q);
        }
      }
    }
    if (extra.length) { K.F = F; for (const e of extra) e.draw(K); }
    nums.end();
  }
  let night = -1;
  void BOX_H; void OWNERS;
  return { frame, extra, night(n) { if (nums && n !== night) { night = n; nums.night(n); } }, stats: () => ({ boxes: count, built, draws }), dispose() { if (nums) { group.remove(nums.mesh); nums.dispose(); } } };
}
