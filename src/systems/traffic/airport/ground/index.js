// שירותי הקרקע בשדה התעופה — החיבור: הסימולציה (sim.js) + הציור (mesh.js) + הקול (sound.js).
//   createGround({ ctx, root, layout }) → { sim, frame(cam, night, t), stats(), dispose() }
// ops.js מקבל את sim (createOps({ …, ground: g.sim })) ומעדכן אותו בכל צעד; frame מצייר בכל פריים.
// הציור: 3 קריאות לכל הרחבה (הכלים והחלקים · אנשים, מזוודות, צינורות ודלתות המטוס · צללים רכים), ובלילה עוד אחת להילות.
// רק מה שקרוב למצלמה (DETAIL מ') ובתוך שדה הראייה מקבל מופע, בשלוש רמות פירוט; כשהמצלמה רחוקה מהרחבה — הכול מוסתר ושקט.
import * as THREE from 'three';
import { createGroundSim, BAG_COLORS } from './sim.js';
import { buildKits, setNight } from './mesh.js';
import { KINDS } from './models.js';
import { drawPerson } from './people.js';
import { DOORS, slab, seats } from './doors.js';
import { rig } from './rig.js';
import { createRampSound } from './sound.js';
import { VEH } from './plan.js';
import { DIM } from './models.js';
import { field, AIR } from '../livery_field.js';

const DETAIL = 430;          // מ' מהמצלמה: מעבר לזה — לא מצוירים
const HIDE = 440;            // מ' מגבול הרחבה: מעבר לזה שום דבר לא מצויר ממילא — הכול מוסתר, ואין חישוב
const LOD1 = 34, LOD2 = 105, PERSON = 36, DOOR = 240, FULL = 2000; // המעברים בין רמות הפירוט
const KITS = ['big', 'bits', 'shadows', 'glow'];
const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const BAGS = BAG_COLORS.map(lin), MINE = lin('#ff5a24');   // MINE — המזוודה של השחקן
const REEL = { water: [DIM.water.W / 2 + 0.08, 0.72, -0.86], lav: [-DIM.lav.W / 2 + 0.12, 0.77, -0.42] };   // מאיפה הצינור יוצא: הכלי עומד עם החזית למטוס, והצינור מתחיל בצד
const HOSE = { fuel: 'hose', cable: 'hose', water: 'hoseW', lav: 'hoseL' };

export function createGround({ ctx, root, layout }) {
  const L = layout;
  const rng = ctx && ctx.rng ? ctx.rng('airport-ground') : null;
  const sim = createGroundSim({ layout, rng: rng || mulberry(31), emit: (t, p) => { try { ctx.emit(t, p); } catch { /* מתעלמים */ } } });
  // הדלתות של המטוסים: הציור צריך את הרשימה שהסימולציה מקבלת
  let planes = [];
  // השחקן, פעם בצעד: כלי השירות עוצרים לפניו (road.js · follow). רק ליד הרצפה של השדה, ולא כשהוא עצמו נוהג בכלי שירות (job)
  const you = { ok: false, x: 0, y: 0, z: 0 };
  const seeYou = () => { you.ok = false; try { const P = ctx.api('player'); if (P && P.positionInto(you)) { you.car = P.mode() === 'drive'; you.h = you.heading; you.ok = Math.abs(you.y - L.ground) < 2.5 && !(sim.job && sim.job.active()); } } catch { /* בלי שחקן (בדיקות node) */ } sim.you(you); };
  const update0 = sim.update; sim.update = (dt, list) => { planes = list || planes; seeYou(); return update0.call(sim, dt, list); };
  const group = new THREE.Group();
  group.name = 'airport-ground';
  root.add(group);
  const K = buildKits(() => { try { const R = ctx.api('render'), c = R.canvas && R.canvas(); return (R.sceneHeight ? R.sceneHeight() : c.height) / 2; } catch { return 360; } });
  for (const k of KITS) group.add(K[k].mesh);
  const snd = createRampSound(ctx);
  const gY = L.ground + 0.07;
  // הגבולות: הרחבה, כל העמדות ומגרשי הכלים (L.gse — אם יש), ו-54 מ' צפונה מהחזית: אולם המיון שבתוך הטרמינל
  const B = { x0: L.apron.x0 - 30, x1: L.apron.x1, z0: L.terminal.zFace - 54, z1: L.apron.z1 + 30 };
  for (const q of [...L.stands.map((s) => ({ x: s.x, z: s.zNose != null ? s.zNose : s.z })), ...lots(L.gse)]) { if (!Number.isFinite(q.x)) continue; B.x0 = Math.min(B.x0, q.x - 75); B.x1 = Math.max(B.x1, q.x + 50); if (Number.isFinite(q.z)) { B.z0 = Math.min(B.z0, q.z - 30); B.z1 = Math.max(B.z1, q.z + 85); } }
  const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _base = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
  const _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _x = new THREE.Vector3(1, 0, 0);
  const _fr = new THREE.Frustum(), _pm = new THREE.Matrix4(), _sph = new THREE.Sphere(new THREE.Vector3(), 9);
  // z — גם אולם המיון שבטרמינל (52 מ' צפונה מהחזית): הרכבות נוסעות לתוכו (bags.js)
  const _box = new THREE.Box3(new THREE.Vector3(B.x0 - 20, L.ground - 2, Math.min(B.z0, L.apron.z0 - 54)), new THREE.Vector3(B.x1 + 20, L.ground + 20, B.z1));
  let cam = null, useFr = false, testCam = null, last = {}, night = 0, T = 0, dt = 0, scroll = 0;
  let crowd = 1;              // עומס: כשיש הרבה אנשים וכלים בתמונה, הפירוט המלא נשמר רק לקרובים יותר (0.3–1)
  let bagsAt = [], busy = new Map();

  // T(x,y,z) · Ry(-h) · Rx(pitch) · S
  function mat(x, y, z, h, pitch = 0, sx = 1, sy = 1, sz = 1, roll = 0) {
    _e.set(pitch, -h, roll, 'YXZ'); _q.setFromEuler(_e);
    _p.set(x, y, z); _s.set(sx, sy, sz);
    return _m.compose(_p, _q, _s);
  }
  // מקומי (lx, lz) של דבר בכיוון h → עולם
  function loc(x, z, h, lx, lz) { const c = Math.cos(h), s = Math.sin(h); return [x + lx * c - lz * s, z + lx * s + lz * c]; }
  const distTo = (x, z) => (cam ? Math.hypot(x - cam.x, z - cam.z, (cam.y || 0) - gY - 1.5) : 0);
  const near = (x, z, r = 9) => {
    if (!cam) return true;
    if (Math.hypot(x - cam.x, z - cam.z) > DETAIL) return false;
    if (useFr) { _sph.center.set(x, gY + 2, z); _sph.radius = r; return _fr.intersectsSphere(_sph); }
    return true;
  };
  let sdx = 0, sdz = 0;       // הצל נוטה מעט עם השמש: מטרים לכל מטר גובה
  function shadow(x, z, h, w, l, tall = 1) { K.shadows.add(mat(x + sdx * tall, gY + 0.075, z + sdz * tall, h, 0, w, 1, l)); }

  // ---------- תנועה: סיבוב הגלגלים, היגוי ובלם — מההפרש בין הפריימים (לכלי אין בסימולציה זווית גלגל) ----------
  const tracks = new Map(), count = new Map();
  function track(kind, x, z, h, id) {
    let key = id; if (!key) { const n = count.get(kind) || 0; count.set(kind, n + 1); key = kind + n; }
    let t = tracks.get(key);
    if (!t) tracks.set(key, t = { x, z, h, v: 0, spin: 0, steer: 0, brake: 0, idle: 99, seen: T, n: 11 + (Math.abs(hash(key)) % 88) });
    else {
      const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz);
      if (d > 4) { t.v = 0; t.steer = 0; } else if (dt > 0) {
        const ds = dx * Math.sin(h) - dz * Math.cos(h), v = ds / dt, dh = Math.atan2(Math.sin(h - t.h), Math.cos(h - t.h));
        t.spin += ds; if (t.spin > 500) t.spin -= 500; if (t.spin < -500) t.spin += 500;
        if (d > 0.002) t.steer += (Math.max(-0.6, Math.min(0.6, Math.atan((DIM[kind] || VEH.tug).L * 0.55 * dh / (ds || 1e-3)))) - t.steer) * Math.min(1, dt * 7);
        t.brake = Math.abs(v) < Math.abs(t.v) - 0.15 * dt && Math.abs(v) > 0.02 ? 0.35 : Math.max(0, t.brake - dt); t.v += (v - t.v) * Math.min(1, dt * 8);
      }
      t.idle = Math.abs(t.v) > 0.25 ? 0 : t.idle + dt; t.x = x; t.z = z; t.h = h; t.seen = T;
    }
    return t;
  }
  // חונה במגרש: לא זז, ולכן בלי מעקב — רק המספר שעל הכלי
  const still = (d, kind) => d.tr || (d.tr = { v: 0, spin: 0, steer: 0, brake: 0, idle: 99, n: 11 + (Math.abs(hash(kind + Math.round(d.x) + ',' + Math.round(d.z))) % 88) });
  const WR = { fuel: 0.48, cater: 0.46, clean: 0.46, water: 0.46, lav: 0.44, bus: 0.48, push: 0.5, stairs: 0.42, belt: 0.34, loader: 0.31, crew: 0.36, tug: 0.3, gpu: 0.26, cart: 0.21 };

  const A0 = { ramp: 0, lift: 0, box: 0, doors: 0, up: 0, sill: 0, bz: null, ang: 0, top: 0 };
  let lod = '', stNow = 0, spNow = 0;
  const putPart = (part, x, y, z, pitch, sx = 1, sy = 1, sz = 1) => {
    _e.set(pitch, 0, 0); _q.setFromEuler(_e); _m2.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)).premultiply(_base);
    if (K.big.info[part]) K.big.add(part + lod, _m2, undefined, spNow, 0, stNow); else if (lod !== '^') K.bits.add(part, _m2);
  };
  function drawVeh(d) {
    const { kind, x, z, h } = d, v = d.v, known = KINDS.includes(kind) ? kind : 'tug';
    if (d.parked && !near(x, z)) return;
    const moving = d.parked ? still(d, known) : track(known, x, z, h, v && v.id);
    if (v && v.ta && (v.state === 'work' || v.state === 'player')) { let q = busy.get(v.ta.id); if (!q) busy.set(v.ta.id, q = {}); q[v.name || kind] = v; }
    const D = distTo(x, z), V = DIM[known], sc = d.scale || 1;
    // חונה במגרש — כבוי ובלי נהג: לכלי פעיל יש v; לטרקטור אין, ולכן לפי כמה זמן הוא עומד
    const live = v ? v.state !== 'gone' : !d.parked && moving.idle < 25, work = !!(v && v.state === 'work');
    if (live) {
      const A = v && v.anim; const pump = work && A ? Math.max(v.lowering ? 0.9 : 0, kind === 'fuel' || kind === 'water' || kind === 'lav' ? A.hose * 0.7 : 0, (kind === 'cater' || kind === 'clean' || kind === 'loader') && A.lift > 0.01 && A.lift < 0.99 ? 1 : 0, kind === 'gpu' ? 0.8 : 0, 0.05) : Math.min(1, Math.abs(moving.v) / 6) * 0.8;
      snd.engine(moving.n + known, x, gY + 1, z, D, pump, work || Math.abs(moving.v) > 0.2 ? 1 : 0.6);
      if (D < 55) {
        const leg = v && v.legs && v.legs[v.li]; if (leg && leg.rev && (v.state === 'drive' || v.state === 'leave') && Math.abs(moving.v) > 0.2) { const k = Math.floor(T / 1.1); if (moving.beep !== k) { moving.beep = k; snd.one('portBeep', x, gY + 1, z, 0.32); } }
        if (Math.abs(moving.v) < 0.1 && moving.was > 0.8) snd.one('airHiss', x, gY + 0.6, z, 0.5); moving.was = Math.abs(moving.v) < 0.1 ? 0 : Math.max(moving.was || 0, Math.abs(moving.v));
      }
    }
    if (!near(x, z)) return;
    lod = D < LOD1 * crowd ? '' : D < LOD2 * crowd ? '~' : '^';
    const lights = live && (night > 0.3 || Math.abs(moving.v) > 0.3), st = moving.n + (lights ? 100 : 0) + (live && (moving.brake > 0 || (Math.abs(moving.v) < 0.05 && !work)) ? 200 : 0) + (live ? 400 : 0);
    const spin = moving.spin / (WR[known] || 0.4), xy = sc < 1 ? 1 - (1 - sc) * 0.5 : 1;
    const M = mat(x, gY, z, h, 0, xy, xy, sc); _base.copy(M);
    K.big.add(known + lod, M, undefined, spin, moving.steer, st);
    shadow(x, z, h, V.W * 1.34 + 0.3, V.L * sc * 1.1 + 0.7, V.H);
    // החלקים הנעים
    const A = d.anim || A0, sv = (v && v.sv) || A0, a = A0;
    a.ramp = A.ramp || 0; a.lift = A.lift || 0; a.box = A.box || 0; a.doors = A.doors || 0; a.sill = sv.sill || 0; a.top = (sv.top || 0); a.ang = 0; a.up = 0; a.bz = null;
    if (v && v.sv) { if (kind === 'belt') a.ang = sim.rampAngle(v) * a.ramp; else if (kind === 'cater' || kind === 'clean') { a.up = sim.liftY(v); a.bz = sim.boxZ(v); } }
    stNow = st; spNow = kind === 'belt' ? scroll * beltDir(v) : 0;
    rig(known, a, putPart);
    a.ramp = a.lift = a.box = a.doors = a.up = a.sill = a.ang = a.top = 0; a.bz = null;
    if (kind === 'belt' && beltDir(v)) snd.belt(moving.n, x, gY + 1.5, z, D);
    if (known === 'tug' && live && moving.idle < 12 && D < 60) { const [sx, sz] = loc(x, z, h, 0, 0.44); person.x = sx; person.y = gY + 0.98; person.z = sz; person.h = h; person.pose = 'sit'; person.t = T + moving.n; person.look = moving.n; person.pax = false; person.role = 'driver'; person.airline = null; person.vest = false; drawPerson(person, putBit, D > PERSON); }
    // צינור של הכלים החדשים (מכלית וחשמל — מגיע מהסימולציה)
    if (REEL[kind] && A.hose > 0 && sv.panel) { const r = REEL[kind], [hx, hz] = loc(x, z, h, r[0], r[2]); drawHose({ a: { x: hx, y: r[1], z: hz }, b: sv.panel, k: A.hose, sag: 0.6, kind }); }
    if (night > 0.3 && live) glows(known, x, z, h, _base, st, D);
  }
  /** לאן הרצועה זזה: 1 למטה (פריקה), ‎-1 למעלה (העמסה), 0 עומדת */
  function beltDir(v) { const q = v && v.ta && v.ta.veh; if (!q || v.state !== 'work' || v.lowering) return 0; return q.load && q.load.state === 'work' ? -1 : q.unload && q.unload.state === 'work' ? 1 : 0; }
  const GC = [[1, 0.93, 0.78], [1, 0.06, 0.03], [1, 0.5, 0.06]];
  function glows(kind, x, z, h, M, st, D) {
    const info = K.big.info[kind]; if (!info || D > 330) return;
    const fx = Math.sin(h), fz = -Math.cos(h), cx = cam ? (cam.x - x) / (D || 1) : 0, cz = cam ? (cam.z - z) / (D || 1) : 0, face = fx * cx + fz * cz;
    const ph = (T % 1000) * 1.15 + (st % 100) * 0.37, f = ph - Math.floor(ph), fl = Math.exp(-(((f - 0.18) * 11) ** 2)) + 0.7 * Math.exp(-(((f - 0.42) * 11) ** 2));
    for (const [lx, ly, lz, k] of info.lamps) {
      let I = k === 2 ? fl * 1.1 : k === 0 ? Math.max(0, face) ** 2 * 1.5 : Math.max(0, -face) * 0.45; I *= night; if (I < 0.04) continue;
      _a.set(lx, ly, lz).applyMatrix4(M); const c = GC[k]; K.glow.add(_a.x, _a.y, _a.z, c[0] * I, c[1] * I, c[2] * I, k === 2 ? 1.5 : k === 0 ? 1.1 : 0.5);
    }
  }
  // הצינור: יורד מהגלגלת, שוכב על הבטון ועולה אל הפתח
  const HP = Array.from({ length: 19 }, () => new THREE.Vector3());
  function drawHose(d) {
    if (!near(d.a.x, d.a.z)) return;
    const k = d.k, far = distTo(d.a.x, d.a.z) > 70, n = far ? 4 : 18, part = HOSE[d.kind] || 'hose', lie = 0.06;
    const ex = d.a.x + (d.b.x - d.a.x) * k, ez = d.a.z + (d.b.z - d.a.z) * k, ey = d.a.y + (d.b.y - d.a.y) * Math.max(0, k * 2 - 1), len = Math.hypot(ex - d.a.x, ez - d.a.z), px = -(ez - d.a.z) / (len || 1), pz = (ex - d.a.x) / (len || 1);
    for (let i = 0; i <= n; i++) {
      const u = i / n, s = Math.sin(u * Math.PI * 2) * Math.min(0.5, len * 0.08), dn = Math.min(0.42, 0.9 / (len + 0.5)), up = Math.min(0.42, 1.1 / (len + 0.5));
      const y = u < dn ? d.a.y + (lie - d.a.y) * smooth(u / dn) : u > 1 - up ? ey + (lie - ey) * smooth((1 - u) / up) : lie;
      HP[i].set(d.a.x + (ex - d.a.x) * u + px * s, gY + Math.max(lie, y), d.a.z + (ez - d.a.z) * u + pz * s);
    }
    for (let i = 0; i < n; i++) seg(HP[i], HP[i + 1], part);
  }
  const smooth = (u) => u * u * (3 - 2 * u);
  function seg(a, b, part) {
    const len = a.distanceTo(b); if (len < 0.02) return;
    _m2.lookAt(a, b, Math.abs(b.y - a.y) > len * 0.98 ? _x : _up);
    _m2.scale(_s.set(1, 1, len * 1.04)); _m2.setPosition(a);
    K.bits.add(part, _m2);
  }
  function drawCart(d) {
    if (d.parked && !near(d.x, d.z)) return;
    const t = d.parked ? still(d, 'cart') : track('cart', d.x, d.z, d.h);
    if (!near(d.x, d.z)) return;
    const D = distTo(d.x, d.z); lod = D < LOD1 * crowd ? '' : D < LOD2 * crowd ? '~' : '^';
    K.big.add('cart' + lod, mat(d.x, gY, d.z, d.h), undefined, t.spin / WR.cart, t.steer, t.n);
    shadow(d.x, d.z, d.h, VEH.cart.W * 1.4 + 0.2, VEH.cart.L * 1.15 + 0.3, 1.5);
    const n = Math.min(12, d.load | 0);
    for (let i = D > 200 ? n - 6 : 0; i < n; i++) {
      if (i < 0) continue;
      const row = i % 3, col = (i / 3 | 0) % 2, lay = Math.floor(i / 6), c = (i * 5 + 3) % BAGS.length;
      const [bx, bz] = loc(d.x, d.z, d.h, col ? 0.35 : -0.35, (row - 1) * 0.84);
      K.bits.add(c % 3 === 1 ? 'bag2' : 'bag', mat(bx, gY + 0.56 + lay * 0.36, bz, d.h + (i % 3) * 0.1 + (col ? 0 : 1.57 * (i % 2))), BAGS[c]);
    }
  }
  function drawItem(it) {
    if (!near(it.x, it.z) || distTo(it.x, it.z) > 260) return;
    K.bits.add(it.k, mat(it.x, gY, it.z, it.h || 0));
  }
  let wasBag = 0;
  function drawBag(b) {
    if (b.y < -10) return;
    bagsAt.push(b.x, b.z);
    if (!near(b.x, b.z)) return;
    const c = b.c % BAGS.length;
    K.bits.add(c % 3 === 1 ? 'bag2' : 'bag', mat(b.x, gY + b.y - 0.17, b.z, b.h || 0), b.c === 8 ? MINE : BAGS[c]);   // 8 — המזוודה של השחקן
  }
  const person = { x: 0, y: 0, z: 0, h: 0, pose: 'stand', t: 0, look: 0, pax: false, role: '' };
  const putBit = (part, m, c) => K.bits.add(part, m, c);
  const byBag = (x, z, r) => { for (let i = 0; i < bagsAt.length; i += 2) if (Math.hypot(bagsAt[i] - x, bagsAt[i + 1] - z) < r) return true; return false; };
  function drawWorker(w) {
    if (!near(w.x, w.z, 3)) return;
    const D = distTo(w.x, w.z), P = person; if (D > 330) return; P.airline = w.airline; P.vest = !!w.vest;
    P.x = w.x; P.y = gY + (w.y || 0); P.z = w.z; P.h = w.h; P.t = w.t; P.role = w.role; P.pax = w.role === 'pax'; P.look = w.look || Math.abs(hash(w.role)) % 97; P.pose = w.pose;
    if (w.id) P.look = Math.abs(hash(w.id)) % 97; if (P.pax) P.look = w.look || 0;
    // מי שעומד ליד הכלי שלו — עובד: לפי התפקיד ולפי מה שקורה לידו
    if (w.pose === 'stand') {
      const c = (w.t * 0.1) % 1;
      if (w.role === 'loader') P.pose = byBag(w.x, w.z, 7.5) ? 'lift' : c < 0.3 ? 'radio' : 'stand';
      else if (w.role === 'fuel' || w.role === 'water' || w.role === 'lav') P.pose = c < 0.45 ? 'hose' : c < 0.8 ? 'clip' : 'stand';
      else if (w.role === 'cater' || w.role === 'clean') P.pose = c < 0.55 ? 'push' : 'clip';
      else if (w.role === 'ground') P.pose = c < 0.35 ? 'radio' : 'stand';
      if (P.pose === 'push') P.pose = c < 0.28 ? 'carry' : 'guide';
    }
    if (w.pose === 'push' && w.role === 'loader') P.pose = (w.t * 0.08) % 1 < 0.5 ? 'guide' : 'radio';   // עומד ליד המעמיס ומכוון
    if (w.role === 'crew') { P.role = ROLES[Math.min(2, w.look || 0)]; if (w.pose === 'walk') P.pose = 'roll'; }   // מיניבוס הצוות: קברניט, טייס משנה ודיילים
    drawPerson(P, putBit, D > PERSON * crowd);
    shadow(w.x, w.z, 0, 0.95, 0.95);
  }

  // ---------- הסימונים על האספלט במגרשי הכלים: שני קווים לכל מקום, ושם הכלי לפני החזית. לפי המקומות שהסדרן באמת חונה בהם (sim.depot) ----------
  let signs = null, signsOf = null;
  function floorNames() {
    const g = L.gse || null;
    if (!signs || signsOf !== g) { signsOf = g; signs = []; for (const lot of Array.isArray(g) ? g : []) for (const r of lot.rows || []) { const q = r.slots || []; if (!q.length) continue; const V = DIM[r.kind] || VEH.tug; if (Math.abs(Math.sin(q[0].h)) > 0.5) { signs.push({ k: 'fl_' + r.kind, x: q[0].x + V.L / 2 + 1.6, z: q.reduce((n, s) => n + s.z, 0) / q.length, w: Math.min(0.9, q.length * 0.5) }); continue; } let x = 0, z = -1e9; for (const s of q) { x += s.x / q.length; z = Math.max(z, s.z); } signs.push({ k: 'fl_' + r.kind, x, z: z + (DIM[r.kind] || VEH.tug).L / 2 + (r.kind === 'push' ? 3.6 : r.kind === 'gpu' ? 1.7 : 1.1), w: Math.min(1.2, q.length * 0.72) }); } }
    for (const q of signs) if (K.bits.info[q.k] && distTo(q.x, q.z) < 170 && near(q.x, q.z, 3)) K.bits.add(q.k, mat(q.x, L.ground + 0.19, q.z, 0, 0, q.w, 1, q.w));
  }

  // ---------- דלתות המטוס ----------
  // (עמדות מטען עם stand.load — הדלת הראשית, המעמיס והמכולות מצוירים ב-traffic/airport/cargo)
  const open = new Map(), _sl = {}, tint = new Map();
  const ease = (o, k, to, rate) => { o[k] = (o[k] || 0) + Math.max(-rate * dt, Math.min(rate * dt, to - (o[k] || 0))); return o[k]; };
  function doorColor(livery, u, v) { const key = livery + u.toFixed(3) + v.toFixed(3); let c = tint.get(key); if (!c) { try { const [a, e] = String(livery).split(':'); c = lin(field(AIR[a].variants[+e || 0], u, v)); } catch { c = [0.85, 0.86, 0.87]; } tint.set(key, c); } return c; }
  // שני הטייסים בחלונות התא: כשהמטוס על הקרקע וקרוב. p.crewIn === false — התא ריק (בין צוות לצוות)
  function drawPilots(p) {
    if (p.crewIn === false || p.phase === 'gone' || !(Math.abs(p.y - L.ground) < 2) || !DOORS[p.type] || !near(p.nx, p.nz, 12) || distTo(p.nx, p.nz) > 110) return;
    _base.copy(mat(p.nx, p.y, p.nz, p.heading));
    for (const q of seats(p.type)) { _e.set(q.pitch, q.yaw, 0, 'YXZ'); _q.setFromEuler(_e); K.bits.add('cock', _m2.compose(_p.set(q.x, q.y, q.z), _q, _s.set(q.k, q.k, q.k)).premultiply(_base)); }
  }
  function drawDoors(p) {
    const D = DOORS[p.type]; if (!D || p.phase === 'gone') return;
    let o = open.get(p.id); const parked = p.phase === 'parked' || p.phase === 'docking';
    if (!parked && !o) return;
    if (distTo(p.nx, p.nz) > DOOR + 40) { if (o) { o.fresh = true; o.seen = T; } return; }   // רחוק: לא מחשבים, וכשמתקרבים — ישר למצב הנכון
    if (!o) { open.set(p.id, o = {}); if (p.phase === 'parked' && p.t > 30) o.fresh = true; }
    const ready = parked && sim.ready(p), bridge = p.stand && p.stand.bridge, Q = busy.get(p.id) || NONE, W = (n) => { const v = Q[n]; return v && v.state !== 'gone' ? v : null; };
    const up = (v, k) => !!v && !v.lowering && (!v.anim || (v.anim[k] || 0) > 0.85), bags = W('belt') || W('unload') || W('load'), cl = W('clean'), ld = W('loader'), right = (v) => !!v && (v.x - p.nx) * Math.cos(p.heading) + (v.z - p.nz) * Math.sin(p.heading) > 0;
    const to = { L1: parked && !ready && (bridge ? p.phase === 'parked' && p.t > 12 : up(W('stairs'), 'lift')), R1: parked && right(cl) && up(cl, 'lift'), A1: parked && !ready && p.phase === 'parked' && p.t > 10, L2: parked && (up(W('cater'), 'lift') || (!right(cl) && up(cl, 'lift'))),
      C1: parked && !!bags && !(W('belt') && W('belt').lowering), C2: parked && right(ld) && !ld.lowering, M: parked && !(p.stand && p.stand.load) && ((!!ld && !right(ld) && !ld.lowering) || (!ld && !!bags && p.type === 'AC-TB-01')) };
    let any = false;
    for (const d of D) { const k = o.fresh ? (o[d.key] = to[d.key] ? 1 : 0) : ease(o, d.key, to[d.key] ? 1 : 0, d.top ? 0.22 : 0.3); if (k > 0) any = true; }
    o.fresh = false; o.seen = T;
    if (!any) { if (!parked) open.delete(p.id); return; }
    if (!near(p.nx, p.nz, 45)) return;
    _base.copy(mat(p.nx, p.y != null && Math.abs(p.y - L.ground) < 1 ? p.y : gY, p.nz, p.heading));
    for (const d of D) {
      const k = o[d.key]; if (!(k > 0)) continue;
      slab(p.type, d, k, _sl); const c = doorColor(p.livery, d.u, d.v);
      if (k > 0.02) K.bits.add(`h:${p.type}:${d.key}`, _m2.makeTranslation(_sl.hx, _sl.hy, _sl.hz).premultiply(_base), undefined, 0, 0, 100);
      _e.set(0, 0, _sl.roll); _q.setFromEuler(_e);
      K.bits.add(`s:${p.type}:${d.key}`, _m2.compose(_p.set(_sl.x, _sl.y, _sl.z), _q, _s.set(1, 1, 1)).premultiply(_base), c);
    }
  }

  function frame(camPos, n, t) {
    night = n > 0 ? Math.min(1, +n) : 0; setNight(night, t || 0);
    dt = Math.max(0, Math.min(0.25, (t || 0) - T)); T = t || 0; scroll = (scroll + dt * 9) % 1000;
    cam = testCam || camPos;
    // רחוק מהרחבה — מוסתר
    const d = cam ? Math.hypot(Math.max(0, B.x0 - cam.x, cam.x - B.x1), Math.max(0, B.z0 - cam.z, cam.z - B.z1), Math.max(0, (cam.y || 0) - 300)) : 0;
    let vis = d < HIDE;
    useFr = false;
    try {
      const R = ctx.api('render'), c3 = R && R.camera ? R.camera() : null;
      if (vis && c3 && c3.isCamera && !testCam) {
        c3.updateMatrixWorld(); _pm.multiplyMatrices(c3.projectionMatrix, c3.matrixWorldInverse); _fr.setFromProjectionMatrix(_pm, c3.coordinateSystem, c3.reversedDepth);
        vis = _fr.intersectsBox(_box); useFr = true;
      }
    } catch { useFr = false; }
    group.visible = vis;
    if (!vis && d > FAR_SOUND) { snd.silence(); return; }   // קרוב אבל עם הגב לרחבה: לא מציירים, והקולות ממשיכים
    try { const q = ctx.api('render').sunDirection(), r = q && q.y > 0.05 && !night ? Math.min(0.17, 0.12 / q.y) : 0; sdx = r ? -q.x * r : 0; sdz = r ? -q.z * r : 0; } catch { sdx = sdz = 0; }
    for (const k of KITS) K[k].begin();
    count.clear(); busy.clear(); bagsAt.length = 0; snd.begin();
    sim.visit(onVisit);
    for (const p of planes) { drawDoors(p); drawPilots(p); }
    floorNames();
    // מזוודה שהגיעה לעגלה או לבטן
    if (bagsAt.length < wasBag && cam) { const q = snd; const b = lastBag; if (b && Math.hypot(b[0] - cam.x, b[1] - cam.z) < 30) q.one('bagThud', b[0], gY + 1, b[1], 0.5, 4); }
    wasBag = bagsAt.length; lastBag = bagsAt.length ? [bagsAt[0], bagsAt[1]] : null;
    if (d > FAR_SOUND) snd.silence(); else snd.end(dt);
    for (const k of KITS) last[k] = K[k].end();
    { const q = Math.max(last.bits / FULL, last.big / 620); if (q > 1) crowd = Math.max(0.3, crowd * (q > 1.5 ? 0.85 : 0.97)); else if (q < 0.7 && crowd < 1) crowd = Math.min(1, crowd + 0.004); }
    if ((sweep += dt) > 20) { sweep = 0; for (const [k, q] of tracks) if (T - q.seen > 15) tracks.delete(k); for (const [k, q] of open) if (T - (q.seen || T) > 15) open.delete(k); }
  }
  let sweep = 0, lastBag = null;
  const FAR_SOUND = 90;
  function onVisit(type, o) {
    if (type === 'veh') drawVeh(o);
    else if (type === 'cart') drawCart(o);
    else if (type === 'item') drawItem(o);
    else if (type === 'worker') drawWorker(o);
    else if (type === 'bag') drawBag(o);
    else if (type === 'hose' && !REEL[o.kind]) drawHose(o);   // מים ושפכים: drawVeh מצייר, מהגלגלת של הדגם
  }
  // הקשר של הכרטיס אבד וחזר: נתוני הדגמים לא נשמרים בזיכרון, והם נבנים שוב
  const canvas = (() => { try { const R = ctx.api('render'); return R && R.canvas ? R.canvas() : null; } catch { return null; } })();
  const back = () => { K.big.restore(); K.bits.restore(); };
  if (canvas && canvas.addEventListener) canvas.addEventListener('webglcontextrestored', back);

  const api = {
    sim, frame, group,
    /** לבדיקות ולצילומים: מצלמה קבועה (setCameraOverride של render חל רק בציור — המצלמה שהמערכות רואות היא של השחקן) */
    setTestCamera(p) { testCam = p ? { x: p.x, y: p.y, z: p.z } : null; },
    stats() {
      return { instances: { ...last }, tris: Math.round(K.big.tris() + K.bits.tris() + K.shadows.tris()), dropped: K.big.dropped() + K.bits.dropped(), sounds: snd.playing(), crowd: +crowd.toFixed(2), visible: group.visible };
    },
    /** משולשים בדגם של כל כלי (מלא, בינוני, רחוק), וגודל המנה (tests/airport/ground.mjs) */
    detail: () => { const q = K.big.kindTris(); return { kinds: Object.fromEntries(KINDS.map((k) => [k, q[k]])), mid: Object.fromEntries(KINDS.map((k) => [k, q[k + '~']])), far: Object.fromEntries(KINDS.map((k) => [k, q[k + '^']])), bytes: K.big.bytes + K.bits.bytes }; },
    /** דלתות פתוחות עכשיו: plane.id → { L1, L2, C1, M } (0–1) */
    doors: () => Object.fromEntries([...open].map(([k, o]) => [k, Object.fromEntries(Object.entries(o).filter(([q]) => /^[LRCMA]\d?$/.test(q)))])),
    dispose() {
      root.remove(group); snd.silence();
      if (canvas && canvas.removeEventListener) canvas.removeEventListener('webglcontextrestored', back);
      for (const k of KITS) K[k].dispose(); K.disposeAtlas();
    },
  };
  group.userData.ground = api; // לבדיקות (מוצאים בסצנה לפי השם)
  return api;
}
/** מגרשי הכלים בכל צורה ש-layout נותן: רשימה של נקודות או של מלבנים, או מילון שלהם */
function lots(g) { const o = []; const go = (q) => { if (!q || typeof q !== 'object') return; if (Array.isArray(q)) { if (Number.isFinite(q[0]) && Number.isFinite(q[1])) o.push({ x: q[0], z: q[1] }); else q.forEach(go); return; } if (Number.isFinite(q.x0) && Number.isFinite(q.z0)) { o.push({ x: q.x0, z: q.z0 }, { x: q.x1, z: q.z1 }); return; } if (Number.isFinite(q.x) && Number.isFinite(q.z)) { o.push(q); return; } Object.values(q).forEach(go); }; go(g); return o; }
const NONE = {}, ROLES = ['captain', 'copilot', 'steward'];
function hash(s) { let h = 7; s = String(s); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }

function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
