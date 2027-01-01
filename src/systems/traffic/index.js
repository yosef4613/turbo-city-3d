// תנועה — המערכת המלאה (PLAN.md סעיף 12.7).
// רכבי המחשב נוצרים דרך vehicles.spawn (driver:'ai') ונוהגים דרך vehicles.setControls — "רכב אחד, שני נהגים":
// vehicles בוחרת פיזיקה מלאה לקרובים ופשוטה לרחוקים; כאן — רק ההחלטות (גרף נתיבים, IDM, MOBIL, הזמנת צומת, רמזורים).
// רק סביב השחקן: נוצרים ב-150–400 מ' מחוץ לשדה הראייה, נעלמים מעבר ל-460 מ'. שחרור קיפאון: רכב שתקוע מעל 8 שנ׳ —
// מוותר על הפנייה / נעלם כשלא רואים אותו; מעל 17 שנ׳ — נעלם בכל מקרה (המטרה: אף פעם לא פקק תקוע).
// תחבורה ותפאורה (אוטובוסים, רכבת, מטוסים, אוניות, מעבורת) — transit.js. ראשי הרמזורים — heads.js (רק כש-city לא מציירת אותם).
import { VIEW } from '../../shared/view_focus.js';
import { flightView as FV } from '../../shared/flight_view.js';
import * as THREE from 'three';
import { HARBOR, TB } from '../../shared/bigbridges.js';
import { XING } from '../../shared/crossing.js';
import { ROADS } from '../../shared/airfield_ext.js';
import { buildNetSteps, pointAt, project } from './lanes.js';
import { createDriver, sigState, idm } from './drive.js';
import { createTransitSteps } from './transit.js';
import { createCompanies } from './turbo_co.js';
import { createHeads } from './heads.js';
import { createFire } from './fire.js';
import { createFarCars } from './farcars.js';
import { takePrebuilt } from '../../core/prebuild.js';
import { takeEarly } from '../../core/early.js';
import { cached } from '../../core/boot_cache.js';
import { primeTrainAtlas } from './train_mesh.js';
import { sliced, breathe } from '../../shared/slice.js';

const DEF_CFG = {
  count: { base: 44, max: 60, min: 6 },
  spawn: { min: 150, max: 320, despawn: 420, initialMin: 45, hidden: 240 },
  hours: [0.32, 0.25, 0.2, 0.2, 0.25, 0.4, 0.7, 1.15, 1.35, 1.1, 0.95, 0.95, 1, 1, 0.95, 1, 1.2, 1.35, 1.3, 1.1, 0.9, 0.75, 0.6, 0.45],
  districts: {},
  mix: { default: [['sedan', 1]] },
  colors: [['#F1F1EE', 1]],
  idm: { car: { a: 1.5, b: 2.4, T: 1.25, s0: 2.2, pol: 0.3 }, bus: { a: 0.9, b: 2, T: 1.6, s0: 2.8, pol: 0.5 }, truck: { a: 0.8, b: 2, T: 1.7, s0: 2.8, pol: 0.5 }, speedFactor: [0.88, 1.06], aggressive: 0.06 },
  jam: { breakAfter: 8, forceAfter: 17 },
  bus: { perLine: [2, 2, 3], dwell: 9, speed: 8.5, type: 'bus' },
  train: { cars: 3, speed: 17, dwell: 22, carLen: 19.5 },
  planes: { turnaround: 55, gap: 70 },
  ships: { cargo: 6.5, cruise: 7.5, fishing: 4.5, ferry: 6, ferryDwell: 35 },
  test: { count: 60 },
};
const FALLBACK_DIMS = { len: 4.5, w: 1.85, h: 1.5, wb: 2.7, kind: 'car' };
const DEF_MIX = [['sedan', 1]];
const r3 = (x) => Math.round(x * 1000) / 1000;
const r1 = (x) => Math.round(x * 10) / 10;
const SIREN_TYPES = new Set(['police', 'ambulance', 'firetruck', 'turbo_ambulance']); // r4-gfx-inside2: הצי של טורבו
// דרגות עדכון לפי מרחק מהשחקן (מהירות שלב 3; r6-cpu: 60/15/4Hz): עד near — כל צעד; עד mid — כל midK צעדים;
// מעבר — כל far (באיכות נמוכה farLow). בין העדכונים הרכב נוסע בפקודות האחרונות (הפיזיקה של vehicles רצה בכל צעד)
const TIER = { near: 80, out: 45, mid: 170, hyst: 10, midK: 4, far: 15, farLow: 15 };

export default function create() {
  let ctx = null;
  let cfg = DEF_CFG;
  let net = null;
  let drv = null;
  let transit = null;
  let heads = null;
  let fire = null;
  let farCars = null;
  let simT = 0, stepNo = 0, density = 1, easeK = 1;
  let testMode = false;
  let fleetFn = null; // r4-gfx-inside2: הצי של טורבו — fn(target) מחזירה {type, color} כשחסר כלי צי, אחרת null
  const root = new THREE.Group();
  root.name = 'traffic';
  const agents = [];
  const byVid = new Map();
  const pool = [];
  let nextId = 1;
  let rngSpawn = null, rngTurn = null, rngDrv = null;
  let types = null;
  const specCache = new Map();
  const sigLast = [];
  const sigByNode = new Map();
  const exclusions = []; // {x,z,r,until}
  const focus = { cab: false, x: 2000, z: 2000, h: 0, v: 0, vid: null, mode: 'drive', ok: false, district: null };
  const stats = { spawned: 0, despawned: 0, vanished: 0, breaks: 0, maxJam: 0, jams20: 0, jams30: 0, overlaps: 0, overlapNow: 0, hits: 0, upd: 0, updMax: 0, updN: 0, updSum: 0, maxStop: 0 };
  let co_ = null; // החברות של טורבו (turbo_co.js)
  let wanted = 0;
  const policeCars = [];
  const pseudos = []; // מכשולים שאינם של התנועה (השחקן, רכבים חונים) — רשומות בתוך רשימות הנתיבים
  const pseudoPool = [];
  const reAdd = (e) => { if (e.id === 'render') ctx.api('render').add(root); };
  const V = () => ctx.api('vehicles');
  // גשר / סיפון: הכביש (world.raycastGround, כולל city.heightOnRoad) גבוה מהשטח שמתחתיו.
  // vehicles.spawn/teleport מציבים לפי heightAt — על סיפון הרכב היה נופל לנהר/לים (B07), אז לא מופיעים/מוחזרים שם.
  function deckLift(x, z) {
    const w = ctx.api('world');
    const g = w.raycastGround(x, z), h = w.heightAt(x, z);
    return Number.isFinite(g) && Number.isFinite(h) ? g - h : 0;
  }

  // ---------- עזרים ----------
  function specOf(type) {
    if (specCache.has(type)) return specCache.get(type);
    const s = V().spec(type);
    const sp = s && Number.isFinite(s.len) ? { own: !!s.ownPaint, len: s.len, w: s.w, h: s.h, wb: s.wb || s.len * 0.6, kind: s.kind === 'bus' ? 'bus' : s.kind === 'truck' ? 'truck' : 'car' } : null;
    if (sp) specCache.set(type, sp);
    return sp;
  }
  function availTypes() {
    if (!types) { const t = V().types(); types = Array.isArray(t) && t.length ? new Set(t) : null; }
    return types;
  }
  // כמה רכבים מכל דגם כבר בכביש — כדי שלא יהיו חמישה מאותו דגם ברחוב אחד
  const onRoad = new Map();
  function pickType(district) {
    const mix = (cfg.mix[district] || cfg.mix.default || DEF_MIX);
    const av = availTypes();
    onRoad.clear();
    for (let i = 0; i < agents.length; i++) { const t = agents[i].co ? agents[i].co : agents[i].type; onRoad.set(t, (onRoad.get(t) || 0) + 1); }
    // דגם שכבר נוסע כאן — סיכוי קטן יותר (חלקי 1 + 1.5 לכל אחד כזה): אותו תמהיל, הרבה פחות חזרות. הגרלה אחת, כמו קודם
    const w = (e) => { const n = onRoad.get(e[0]); return n ? e[1] / (1 + 1.5 * n) : e[1]; };
    let tot = 0, first = null;
    for (let i = 0; i < mix.length; i++) { const e = mix[i]; if (av && !av.has(e[0])) continue; tot += w(e); if (first === null) first = e[0]; }
    if (first === null) return av ? av.values().next().value : 'sedan';
    let r = rngSpawn.next() * tot;
    for (let i = 0; i < mix.length; i++) { const e = mix[i]; if (av && !av.has(e[0])) continue; r -= w(e); if (r <= 0) return e[0]; }
    return first;
  }
  function pickColor() {
    const cs = cfg.colors;
    let tot = 0;
    for (let i = 0; i < cs.length; i++) tot += cs[i][1];
    let r = rngSpawn.next() * tot;
    for (let i = 0; i < cs.length; i++) { r -= cs[i][1]; if (r <= 0) return colorHex(cs[i][0]); }
    return colorHex(cs[0][0]);
  }
  function hourMul() {
    const h = ctx.clock && Number.isFinite(ctx.clock.tod) ? ctx.clock.tod : 12;
    const H = cfg.hours;
    const i = Math.floor(h) % 24, f = h - Math.floor(h);
    return H[i] + (H[(i + 1) % 24] - H[i]) * f;
  }
  function target() {
    if (testMode) return cfg.test.count;
    const dm = cfg.districts[focus.district] ?? 1;
    // איכות נמוכה (סבב 3, מהירות): 70% מהרכבים — פחות פיזיקה, פחות נהגים וירטואליים ופחות קריאות ציור
    const R = ctx.api('render');
    // r5-fly: גבוה מעל הרחוב — עד חצי (כל רכב נולד ונמחק תוך שניות במהירות טיסה)
    const qm = R && R.quality && R.quality() === 'low' ? 0.7 : 1;
    return Math.max(0, Math.min(cfg.count.max, Math.round(cfg.count.base * density * easeK * (VIEW.on ? VIEW.cars : 1) * hourMul() * dm * qm * (1 - 0.5 * FV.k))));
  }
  // שדה הראייה: המצלמה מאחורי השחקן ומביטה לכיוון שלו (דטרמיניסטי, לא תלוי בציור)
  function visible(x, z) {
    const dx = x - focus.x, dz = z - focus.z;
    const d = Math.sqrt(dx * dx + dz * dz); // (Math.hypot מקצה — לא בלולאות)
    if (d < 55) return true;
    if (d > 560) return false;
    const fx = Math.sin(focus.h), fz = -Math.cos(focus.h);
    // המצלמה כ-8 מ' מאחור: נקודת המבט זזה אחורה
    const cx = dx + fx * 8, cz = dz + fz * 8;
    const c = (cx * fx + cz * fz) / (Math.sqrt(cx * cx + cz * cz) || 1);
    return c > 0.42;
  }
  function excluded(x, z) {
    for (let i = 0; i < exclusions.length; i++) { const e = exclusions[i]; if (e.until > simT && (x - e.x) ** 2 + (z - e.z) ** 2 < e.r * e.r) return true; }
    return false;
  }

  // ---------- סוכנים ----------
  function paramsFor(kind, aggressive) {
    const base = cfg.idm[kind] || cfg.idm.car;
    const [f0, f1] = cfg.idm.speedFactor;
    const p = { a: base.a, b: base.b, T: base.T, s0: base.s0, pol: base.pol, vf: f0 + (f1 - f0) * rngDrv.next() };
    if (aggressive) { p.vf += 0.08; p.T *= 0.8; p.a *= 1.25; p.pol *= 0.5; }
    return p;
  }
  function newAgent(vid, type, sp, lane, s, opts = {}) {
    const a = pool.pop() || { path: [], holds: [] };
    a.id = nextId++;
    a.vid = vid; a.type = type;
    a.mine = null; a.len = sp.len; a.wid = sp.w; a.wb = sp.wb; a.kind = sp.kind; a.hgt = sp.h || 1.5; a.color = opts.color ?? null;
    a.p = paramsFor(sp.kind, opts.aggressive ?? rngDrv.chance(cfg.idm.aggressive));
    a.lane = lane; a.s = s; a.d = 0; a.laneDist = 0;
    a.path.length = 0; a.holds.length = 0;
    a.x = 0; a.z = 0; a.h = 0; a.v = 0; a.vT = 0; a.I = sp.kind === 'car' ? 0.28 : 0.35; a.acc = 0;
    a.lat = 0; a.ghost = null; a.tail = null; a.tailLane = null; a.lcCool = 1 + rngDrv.next() * 3;
    a.want = undefined; a.wantFor = -1; a.nextWant = undefined; a.nextWantFor = -1;
    a.ringFor = -1; a.ringExitG = null; a.ringWantG = null; a.ringLaps = 0;
    a.waitT = 0; a.stopT = 0; a.jamT = 0; a.jamMax = 0; a.reason = 'free'; a.blockAgent = null; a.jr = ''; a.jrr = ''; a.jBlock = null;
    a.owner = opts.owner || 'traffic'; a.behavior = opts.behavior || 'cruise'; a.goal = null; a.route = opts.route || null; a.routeK = 0; a.offRoute = false;
    a.ignoreSig = a.behavior === 'flee' || a.behavior === 'race';
    a.routePts = null; a.routeI = 0; a.rMarks = null; a.goalPlayer = false;
    a.ovWait = 0; a.ovCreep = false; a.tight = false; a.offT = 0; a.revT = 0; a.pushT = 0; a.revSteer = 0;
    a.bus = opts.bus || null; a.haul = opts.haul || null; a.yieldT = 0; a.shakenT = 0; a.hornT = 0; a.lostT = 0; a.overtake = null; a.pseudo = false;
    a.holdT = 0; a.age = 0; a.counted20 = false; a.counted30 = false; a.dead = false; a.prevDist = 0;
    a.udt = 0; a.tick = false; a.tierK = 1; a.ovRef = 'ov' + a.id; a.offRef = 'off' + a.id; a.far = false; a.halt = null; // halt — {group, s}: איפה לעצור ולהישאר (כבאית, traffic/fire.js)
    // כל השדות כבר כאן ובאותו סדר (גם אלה שנכתבים רק לפעמים) — צורה אחת לכל הסוכנים: גישה מונומורפית ובלי קופסאות למספרים
    a.fleet = false; // r4-gfx-inside2: הצי של טורבו (הסוכנים ממוחזרים)
    a.co = null; // r5-econ: מונית של חברת המוניות — הדגם המקורי
    a.zebRef = null; a.giveN = 0; a.pushT2 = 0; a.oncT = 0; a.sqzT = 0; a.unstuck = 0; a.yieldFrom = null; a.wantLane = -1; a.mx = 0; a.mz = 0; a.mh = 0; a.partMask = 0;
    drv.laneAdd(lane, a);
    agents.push(a);
    byVid.set(vid, a);
    drv.rebuildPath(a);
    if (farCars) farCars.prepare(a); // הצללית הרחוקה של הדגם — בזמן פנוי (לא משפיע על הסימולציה)
    return a;
  }
  function dropAgent(a, despawn) {
    // החלקים שהוסתרו (רכב רחוק עם עטיפת מותג) — חוזרים לפני שהרכב יוצא מהתנועה
    if (a.partMask && farCars && !despawn) farCars.release(a);
    a.partMask = 0;
    drv.release(a);
    drv.laneRemove(a.lane, a);
    if (a.ghost) drv.ghostRemove(a.ghost, a);
    drv.tailRemove(a);
    a.ghost = null;
    a.dead = true;
    const i = agents.indexOf(a);
    if (i >= 0) agents.splice(i, 1);
    byVid.delete(a.vid);
    if ((a.bus || a.haul) && transit) transit.onDrop(a);
    if (despawn) { V().despawn(a.vid); stats.despawned++; }
    a.path.length = 0; a.holds.length = 0; a.bus = null; a.haul = null; a.route = null; a.goal = null; a.halt = null;
    pool.push(a);
  }

  // הטלה על הנתיב הקרוב עם כיוון תואם (לרכבים שנוצרו מבחוץ: spawnAi, אוטובוס)
  function nearestLane(x, z, heading, maxD = 30, kinds = null) {
    if (!net) return null;
    const C = 40;
    const gx = Math.floor(x / C), gz = Math.floor(z / C);
    let best = null, bd = maxD;
    const o = { s: 0, d: 0, i: 0, dist: 0 };
    const mk = ++markN;
    const fx = Math.sin(heading), fz = -Math.cos(heading);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const arr = net.laneGrid.get((gx + i) * 1000 + gz + j);
      if (!arr) continue;
      for (let k = 0; k < arr.length; k++) {
        const ln = net.lanes[arr[k]];
        if (ln.mark === mk) continue;
        ln.mark = mk;
        if (!ln.main || (kinds && !kinds.includes(ln.kind))) continue;
        project(ln, x, z, null, o);
        if (o.s < 0 || o.s > ln.L) continue;
        const p = pointAt(ln, o.s, tmpP);
        const dot = heading == null ? 1 : p.tx * fx + p.tz * fz;
        if (dot < 0.3) continue;
        const score = o.dist + (1 - dot) * 6;
        if (score < bd) { bd = score; best = { lane: ln, s: o.s, d: o.d }; }
      }
    }
    return best;
  }
  const tmpP = { x: 0, z: 0, tx: 0, tz: 0, i: 0 };
  let markN = 0; // חותמת "כבר נבדק" לנתיבים (ln.mark) — במקום Set בכל חיפוש

  function spawnAt(lane, s, opts = {}) {
    let type = opts.type || pickType(lane.district);
    // חברת המוניות של טורבו (co_taxi): מונית שנולדת בתנועה היא מונית טורבו. co — הדגם שהוגרל (לתמהיל ולהחזרה אחרי מכירה)
    const co = !opts.type && isTaxi(type) && co_.has.co_taxi ? type : null;
    if (co) type = 'turbo_taxi';
    const sp = specOf(type) || FALLBACK_DIMS;
    const p = pointAt(lane, s, tmpP);
    if (lane.bridge || deckLift(p.x, p.z) > 0.8) return null;
    const heading = Math.atan2(p.tx, -p.tz);
    let color = opts.own ? null : opts.color ?? pickColor();
    if (!opts.own && opts.color == null && sp.own) color = null; // ספורט, יוקרה ומיוחדים: צבע מהרשימה של הדגם (specs.js · ownPaint)
    if (co) color = null; // r4-gfx-inside2: הצי של טורבו — own: הצבע של הדגם עצמו
    const vid = V().spawn(type, { x: p.x, z: p.z, heading: heading < 0 ? heading + Math.PI * 2 : heading }, { driver: 'ai', color });
    if (!vid) return null;
    if (V().get(vid) && V().get(vid).driver !== 'ai') V().setDriver(vid, 'ai');
    stats.spawned++;
    const a = newAgent(vid, type, sp, lane, s, opts);
    a.color = color ?? (V().get(vid) ? V().get(vid).color : null); // r4-gfx-inside2: הצי של טורבו
    a.co = co;
    a.x = p.x; a.z = p.z; a.h = heading;
    return a;
  }
  // החלפת המוניות שכבר ברחוב אחרי שהחברה נקנתה (או נמכרה): אחת בכל פעם, במקום שבו היא נוסעת, ורק מי שלא רואים אותה
  const isTaxi = (t) => t === 'taxi' || t === 'taximpv';
  function swapTaxi(all) {
    const on = co_.has.co_taxi;
    for (let i = agents.length - 1; i >= 0; i--) {
      const a = agents[i];
      if (a.owner !== 'traffic' || (on ? !isTaxi(a.type) : !a.co) || a.lane.kind !== 'road') continue;
      if (!all && (visible(a.x, a.z) || (a.x - focus.x) ** 2 + (a.z - focus.z) ** 2 < 8100)) continue;
      const back = on ? { co: a.type } : { type: a.co };
      const lane = a.lane, s = a.s;
      dropAgent(a, true);
      if (on) { const b = spawnAt(lane, s, { type: 'turbo_taxi', own: true }); if (b) b.co = back.co; } else spawnAt(lane, s, back);
      if (!all) return;
    }
  }
  // מקום פנוי בנתיב סביב s (כולל הנתיבים השכנים — כדי לא להופיע חופף)
  function clearAt(lane, s, len) {
    const chk = (ln, m) => {
      if (!ln || !ln.cars) return true;
      for (let i = 0; i < ln.cars.length; i++) { const c = ln.cars[i]; if (Math.abs(c.s - s) < c.len / 2 + len / 2 + m) return false; }
      if (ln.ghosts) for (let i = 0; i < ln.ghosts.length; i++) { const c = ln.ghosts[i]; if (Math.abs(c.s - s) < c.len / 2 + len / 2 + m) return false; }
      if (ln.inbound && ln.inbound.length && s < 25) return false;
      return true;
    };
    if (!chk(lane, 9)) return false;
    if (lane.left >= 0 && !chk(net.lanes[lane.left], 2.5)) return false;
    if (lane.right >= 0 && !chk(net.lanes[lane.right], 2.5)) return false;
    return true;
  }
  let maxDistW = -1; // המשקל המרבי של רובע (מחושב פעם אחת)
  function trySpawn(initial) {
    const r = rngSpawn;
    const sc = cfg.spawn;
    // r5-fly: טסים מהר — הרכבים מופיעים לפנים (±60°), ולא מאחור, שם הם נמחקים אחרי שנייה
    const u = r.next(), th = FV.fast ? Math.atan2(-Math.cos(focus.h), Math.sin(focus.h)) + (u * 2 - 1) * 1.05 : u * Math.PI * 2;
    const rad = initial ? sc.initialMin + r.next() * (sc.max - sc.initialMin) : sc.min + r.next() * (sc.max - sc.min);
    const px = focus.x + Math.cos(th) * rad, pz = focus.z + Math.sin(th) * rad;
    const C = net.cell;
    const arr = net.grid.get(Math.floor(px / C) * 1000 + Math.floor(pz / C));
    if (!arr || !arr.length) return false;
    const slot = net.slots[arr[Math.floor(r.next() * arr.length)]];
    const sdx = slot.x - focus.x, sdz = slot.z - focus.z, d = Math.sqrt(sdx * sdx + sdz * sdz);
    if (d > sc.max + 20) return false;
    if (initial ? d < sc.initialMin : d < sc.min) {
      if (d < sc.initialMin || visible(slot.x, slot.z)) return false;
    }
    if (visible(slot.x, slot.z) && d < (initial ? 120 : sc.hidden)) return false;
    if (excluded(slot.x, slot.z)) return false;
    const lane = net.lanes[slot.lane];
    if (lane.blocked || (lane.gateS !== undefined && HARBOR.closed)) return false;
    if (lane.xingS !== undefined && (XING.closed ? slot.s < lane.xingS + XING.line * 2 : Math.abs(slot.s - lane.xingS - XING.line) < 12)) return false; // לא על הפסים, ולא לפני מחסום סגור
    if (maxDistW < 0) { maxDistW = 0; for (const k in cfg.districts) maxDistW = Math.max(maxDistW, cfg.districts[k]); }
    const maxW = maxDistW;
    const w = cfg.districts[lane.district] ?? 1;
    if (maxW > 0 && r.next() > w / maxW) return false;
    if (!clearAt(lane, slot.s, 12)) return false;
    // לא ליד השחקן (גם כשהשחקן לא על כביש)
    // r4-gfx-inside2: הצי של טורבו — כלי צי נולד במקום רכב רגיל (לא בנוסף), בלי לגעת ב-rngSpawn
    const f = fleetFn && !testMode ? fleetFn(target()) : null;
    const a = spawnAt(lane, slot.s, f || undefined);
    if (a && f) a.fleet = true;
    return !!a;
  }

  // סרט הפתיחה: ממלאים את המקום של השוט הבא (רחוק מהמצלמה של עכשיו), רכב או שניים בכל פעם — בחיתוך הכביש כבר חי
  const NEXT_R = 260;
  function spawnAhead(need) {
    const N = VIEW.next, r = rngSpawn, C = net.cell;
    if ((N.x - focus.x) ** 2 + (N.z - focus.z) ** 2 < 450 * 450) return; // קרוב לשוט הנוכחי — שם כבר יש תנועה
    for (let k = 0, made = 0; k < 24 && made < 2 && made < need; k++) {
      const th = r.next() * Math.PI * 2, rad = Math.sqrt(r.next()) * (NEXT_R - 20);
      const arr = net.grid.get(Math.floor((N.x + Math.cos(th) * rad) / C) * 1000 + Math.floor((N.z + Math.sin(th) * rad) / C));
      if (!arr || !arr.length) continue;
      const slot = net.slots[arr[Math.floor(r.next() * arr.length)]], lane = net.lanes[slot.lane];
      if (lane.blocked || excluded(slot.x, slot.z) || !clearAt(lane, slot.s, 12)) continue;
      if (spawnAt(lane, slot.s)) made++;
    }
  }

  // ---------- מכשולים חיצוניים (השחקן ורכבים שאינם של התנועה) ----------
  function clearPseudos() {
    for (let i = 0; i < pseudos.length; i++) {
      const e = pseudos[i];
      drv.laneRemove(e.lane, e);
      if (e.lane.holders) { const i = e.lane.holders.indexOf(e); if (i >= 0) e.lane.holders.splice(i, 1); }
      e.by = null; pseudoPool.push(e);
    }
    pseudos.length = 0;
  }
  const po = { s: 0, d: 0, i: 0, dist: 0 };
  // r6-cpu: מאגרים לקריאות בלי הקצאה (vehicles.getInto / telemetryInto, player.positionInto)
  const _g = {}, _tl = {}, _pp = {}, _list = [];
  // מכשול: רשומה בכל נתיב שהוא נוגע בו. cache — לרכב חונה: אותן רשומות בלי הטלה מחדש
  const EMPTY = [];
  let predicting = false; // הרשומה היא תחזית (איפה שהשחקן יהיה), לא המקום שלו עכשיו
  let obBy = null; // רכב התנועה שהמכשול הוא הוא עצמו (עומד בנתיב של אחרים): מי שמאחוריו מחכה לו, לא לשחקן
  function pushPseudo(ref, ln, s, lat, len, w, v, along) {
    const e = pseudoPool.pop() || { holds: EMPTY, path: EMPTY };
    e.pseudo = true; e.ref = ref; e.mine = (ref && ref.towed) || null; e.lane = ln; e.s = s; e.len = len; e.wid = w; e.lat = lat;
    e.v = v; e.vAlong = along; e.p = cfg.idm.car; e.acc = 0; e.d = lat;
    e.zeb = false; e.soft = predicting; e.by = obBy;
    drv.laneAdd(ln, e);
    // מי שנוסע בצומת תופס את המחבר שלו (כמו רכב מחשב). מי שעומד — חוסם רק את המסלולים שבאמת עוברים דרכו (כל אחד מהם
    // מקבל רשומה משלו), אחרת אדם אחד שעומד בצומת עוצר גם את מי שעובר רחוק ממנו
    if (ln.kind === 'conn' && len > 1 && Math.abs(v) > 1.5) { if (!ln.holders) ln.holders = []; ln.holders.push(e); }
    pseudos.push(e);
  }
  function addObstacle(ref, x, z, h, v, len, w, cache) {
    if (cache && cache.n >= 0 && Math.abs(cache.x - x) + Math.abs(cache.z - z) < 0.15 && Math.abs(v) < 0.2) {
      const E = cache.ents;
      for (let k = 0; k < cache.n; k += 6) pushPseudo(ref, E[k], E[k + 1], E[k + 2], E[k + 3], E[k + 4], 0, 0);
      return;
    }
    // המטמון (רכב חונה): רשימה שטוחה [נתיב, s, d, אורך, רוחב …] שנשמרת בין הצעדים — בלי מערכים חדשים
    let n = obsAt(ref, x, z, h, v, len, w, cache ? cache.ents : null, 0, 2);
    // רכב שנוסע לרוחב של נתיבים אחרים (עובר באדום, חוצה צומת): מי שדרכו חוצה את שלו רואה אותו מראש — איפה שהוא יהיה בעוד ~1 שנ'
    if (!cache && Math.abs(v) > 3 && len > 1) {
      const fx = Math.sin(h) * v, fz = -Math.cos(h) * v;
      predicting = true;
      obsAt(ref, x + fx * 0.55, z + fz * 0.55, h, v, len, w, null, 0, 0.82);
      obsAt(ref, x + fx * 1.1, z + fz * 1.1, h, v, len, w, null, 0, 0.82);
      predicting = false;
    }
    if (cache) { cache.n = n; cache.ents.length = n; cache.x = x; cache.z = z; }
  }
  function laneBox(ln) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < ln.xs.length; i++) { const x = ln.xs[i], z = ln.zs[i]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    return new Float64Array([x0, x1, z0, z1]);
  }
  // maxCos — רק נתיבים שהזווית ביניהם ובין המכשול גדולה מספיק (2 = כולם)
  function obsAt(ref, x, z, h, v, len, w, ents, n, maxCos) {
    const rad = 2 + len + w; // גדול מכל התנאים שאחרי project (סטייה 1.4 + (len+w)/2, ולאורך עד len מעבר לקצה)
    const gx = Math.floor(x / 40), gz = Math.floor(z / 40);
    const mk = ++markN;
    const fx = Math.sin(h), fz = -Math.cos(h);
    for (let gi = 0; gi < 2; gi++) {
      const grid = gi ? net.connGrid : net.laneGrid;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const arr = grid.get((gx + i) * 1000 + gz + j);
        if (!arr) continue;
        for (let k = 0; k < arr.length; k++) {
          const ln = net.lanes[arr[k]];
          if (ln.mark === mk) continue;
          ln.mark = mk;
          // קודם תיבה פשוטה סביב הנתיב: רוב הנתיבים ב-9 התאים רחוקים מהמכשול (project יקר — רץ 3 פעמים בצעד לרכב השחקן)
          const bb = ln.bb || (ln.bb = laneBox(ln));
          if (x < bb[0] - rad || x > bb[1] + rad || z < bb[2] - rad || z > bb[3] + rad) continue;
          project(ln, x, z, null, po);
          if (Math.abs(po.d) > 1.4 + (len + w) / 2) continue;
          if (gi ? po.s < -0.5 || po.s > ln.L + 0.5 : po.s < -len || po.s > ln.L + len) continue;
          const p = pointAt(ln, Math.max(0, Math.min(ln.L, po.s)), tmpP);
          const c = p.tx * fx + p.tz * fz, ac = Math.abs(c), as = Math.sqrt(Math.max(0, 1 - c * c));
          if (ac > maxCos) continue;
          // המידות כפי שהנתיב רואה אותן: רכב שעומד לרוחב הכביש חוסם 4.5 מ', לא 1.85
          const wL = w * ac + len * as, lL = len * ac + w * as;
          if (Math.abs(po.d) > (gi ? 1.0 : 1.35) + wL / 2) continue; // (בצומת — רק מי שבאמת במסלול)
          pushPseudo(ref, ln, po.s, po.d, lL, wL, v, v * c);
          if (ents) { ents[n] = ln; ents[n + 1] = po.s; ents[n + 2] = po.d; ents[n + 3] = lL; ents[n + 4] = wL; ents[n + 5] = c; n += 6; }
        }
      }
    }
    return n;
  }
  // ---------- מעברי חצייה (peds.zebras): מי שחוצה, ומי שמחכה על השפה ----------
  // כל מעבר פעיל = מכשול על המחברים והנתיבים שהוא חוצה (נמצאים פעם אחת לכל מעבר). מי שכבר עבר את הנתיב — לא חוסם אותו.
  function zebraLanes(X) {
    const out = [];
    const gx = Math.floor(X.x / 40), gz = Math.floor(X.z / 40), mk = ++markN;
    for (let m = 0; m < 18; m++) {
      const i = (m % 9) % 3 - 1, j = Math.floor((m % 9) / 3) - 1;
      const arr = (m < 9 ? net.laneGrid : net.connGrid).get((gx + i) * 1000 + gz + j);
      if (!arr) continue;
      for (let k = 0; k < arr.length; k++) {
        const ln = net.lanes[arr[k]];
        if (ln.mark === mk) continue;
        ln.mark = mk;
        // הנקודה שבה הנתיב חוצה את קו האמצע של המעבר (along = 0), בתוך רוחב הכביש
        const xs = ln.xs, zs = ln.zs;
        for (let q = 1; q < xs.length; q++) {
          const a0 = (xs[q - 1] - X.x) * X.tx + (zs[q - 1] - X.z) * X.tz, a1 = (xs[q] - X.x) * X.tx + (zs[q] - X.z) * X.tz;
          if ((a0 > 0) === (a1 > 0)) continue;
          const t = a0 / (a0 - a1), x = xs[q - 1] + (xs[q] - xs[q - 1]) * t, z = zs[q - 1] + (zs[q] - zs[q - 1]) * t;
          const u = (x - X.x) * -X.tz + (z - X.z) * X.tx;
          if (Math.abs(u) < X.hw + 0.5) out.push(ln, ln.cs[q - 1] + (ln.cs[q] - ln.cs[q - 1]) * t, u);
          break;
        }
      }
    }
    return out;
  }
  let pedsApi = null;
  function addZebras() {
    if (!pedsApi) { try { pedsApi = ctx.api('peds'); } catch { pedsApi = null; } if (!pedsApi) return; }
    const act = pedsApi.zebras ? pedsApi.zebras() : null;
    if (!act) return;
    for (let i = 0; i < act.length; i++) {
      const X = act[i];
      const E = X.lanes || (X.lanes = zebraLanes(X));
      for (let k = 0; k < E.length; k += 3) {
        const u = E[k + 2];
        let hard = false, soft = X.zc;
        for (let q = 0; q < X.zn && !hard; q++) {
          const pu = X.zu[q], pv = X.zv[q];
          const lo = Math.min(pu, pu + pv * 1.3) - 1.6, hi = Math.max(pu, pu + pv * 1.3) + 1.6;
          if (u > lo && u < hi) hard = true;
          else if (pv * (u - pu) > 0) soft = true; // עוד בדרך אל הנתיב הזה
        }
        if (!hard && !soft) continue;
        const ln = E[k];
        const e = pseudoPool.pop() || { holds: EMPTY, path: EMPTY };
        e.pseudo = true; e.ref = X; e.mine = null; e.lane = ln; e.s = E[k + 1]; e.len = 3.4; e.wid = 3; e.lat = 0;
        e.v = 0; e.vAlong = 0; e.p = cfg.idm.car; e.acc = 0; e.d = 0; e.zeb = true; e.by = null; e.soft = !hard;
        drv.laneAdd(ln, e);
        ln.pedStep = stepNo; if (hard) ln.pedHard = stepNo;
        pseudos.push(e);
      }
    }
  }
  // רכבים שאינם של התנועה (עד 28 הקרובים) ורכבי חירום — נבחרים כל 6 צעדים מאותה קריאה ל-vehicles.list;
  // הרשומות, המערכים והאובייקטים נשמרים לשימוש חוזר (בלי הקצאות בצעד; list עצמה מקצה ב-vehicles)
  const others = [];
  const otherPool = [];
  const otherOld = [];
  const candG = [], candD = [], candS = [];
  const policePool = [];
  const OTHERS_MAX = 28;
  function pickOthers(list) {
    // הרשומות של הבחירה הקודמת (חיפוש לפי id — עד 28, בלי Map)
    otherOld.length = 0;
    for (let i = 0; i < others.length; i++) otherOld.push(others[i]);
    // הקרובים ביותר לפי d2 — הכנסה ממוינת (יציבה: שווים נשארים לפי סדר הרשימה, כמו sort + slice)
    let n = 0;
    for (let li = 0; li < list.length; li++) {
      const g = list[li];
      if (byVid.has(g.id) || g.id === focus.vid || (fire && fire.zone.on && fire.zone.vids.includes(g.id))) continue;
      const d2 = (g.x - focus.x) ** 2 + (g.z - focus.z) ** 2;
      if (d2 > 220 * 220) continue;
      const sp = specOf(g.type) || FALLBACK_DIMS;
      if (sp.len > 30) continue;
      if (n === OTHERS_MAX && d2 >= candD[n - 1]) continue;
      let k = n < OTHERS_MAX ? n++ : n - 1;
      while (k > 0 && candD[k - 1] > d2) { candD[k] = candD[k - 1]; candG[k] = candG[k - 1]; candS[k] = candS[k - 1]; k--; }
      candD[k] = d2; candG[k] = g; candS[k] = sp;
    }
    others.length = 0;
    for (let k = 0; k < n; k++) {
      const g = candG[k], sp = candS[k];
      let o = null;
      for (let i = 0; i < otherOld.length; i++) if (otherOld[i] && otherOld[i].id === g.id) { o = otherOld[i]; otherOld[i] = null; break; }
      if (!o) { o = otherPool.pop() || { id: 0, len: 0, w: 0, type: '', ents: [], n: -1, x: 0, z: 0 }; o.id = g.id; o.len = sp.len; o.w = sp.w; o.type = g.type; o.n = -1; o.ents.length = 0; o.x = 0; o.z = 0; }
      others.push(o);
      candG[k] = null;
    }
    for (let i = 0; i < otherOld.length; i++) if (otherOld[i]) otherPool.push(otherOld[i]);
    otherOld.length = 0;
  }
  function pickPolice(list) {
    for (let i = 0; i < policeCars.length; i++) policePool.push(policeCars[i]);
    policeCars.length = 0;
    for (let li = 0; li < list.length; li++) {
      const g = list[li];
      if (!SIREN_TYPES.has(g.type) || Math.abs(g.speed) < 3) continue;
      if ((g.x - focus.x) ** 2 + (g.z - focus.z) ** 2 > 330 * 330) continue;
      const Vt = V();
      const tl = Vt.telemetryInto ? Vt.telemetryInto(g.id, _tl) : Vt.telemetry ? Vt.telemetry(g.id) : null;
      const on = tl && tl.siren != null ? !!tl.siren : g.type === 'police' && wanted > 0;
      if (!on) continue;
      const pc = policePool.pop() || { x: 0, z: 0, h: 0, v: 0, vid: null };
      pc.x = g.x; pc.z = g.z; pc.h = g.heading; pc.v = Math.abs(g.speed); pc.vid = g.id;
      policeCars.push(pc);
    }
  }
  // מכשול נוסע שמעל 90 מ' מהשחקן: נמדד 10 פעמים בשנייה (vehicles מחשב רכבים כאלה באותו קצב), ובין לבין — אותן רשומות. true — טופל
  let obN = 0;
  function farObstacle(ref, o, v) {
    if (!o || !(o.n >= 0) || (stepNo + obN++) % 6 === 0 || (o.x - focus.x) ** 2 + (o.z - focus.z) ** 2 < 8100) return false;
    const E = o.ents; for (let k = 0; k < o.n; k += 6) pushPseudo(ref, E[k], E[k + 1], E[k + 2], E[k + 3], E[k + 4], v, v * E[k + 5]);
    return true;
  }
  const portObstacle = (ref, x, z, h, v, len, w, cache = null) => { if (!cache || (cache.x - x) ** 2 + (cache.z - z) ** 2 > 16 || !farObstacle(ref, cache, v)) addObstacle(ref, x, z, h, v, len, w, cache); };
  function buildObstacles() {
    clearPseudos(); obN = 0;
    if (transit && transit.port) transit.port.obstacles(portObstacle); // גוררי הנמל שחוצים את רחוב הרציף, ונגררים של משאיות (systems/port/trailer.js)
    if (!focus.ok || focus.mode === 'view') return;
    if (focus.cab) { /* השחקן יושב במונית (driveTo): הוא לא מכשול בפני עצמו */ } else if (FV.on && FV.alt > 6) { /* r5-fly: השחקן באוויר — לא מכשול בכביש (הרכבים מתחתיו עצרו וצפרו) */ } else if (focus.mode === 'drive' && focus.vid) {
      const sp = focus.spec || FALLBACK_DIMS;
      addObstacle('player', focus.x, focus.z, focus.h, focus.v, sp.len, sp.w, null);
    } else {
      addObstacle('player', focus.x, focus.z, focus.h, focus.v, 0.8, 0.8, null);
      // הולך / רץ אל הכביש: הנהגים מתחילים לבלום כשרואים לאן הוא הולך (קודם — רק כשהוא כבר עמד בנתיב, 5 מ' לפני הפגוש)
      if (focus.v > 0.8) for (let k = 1; k <= 2; k++) {
        const d = focus.v * 0.7 * k;
        obsAt('player', focus.x + Math.sin(focus.h) * d, focus.z - Math.cos(focus.h) * d, focus.h, 0, 0.8, 0.8, null, 0, 0.8);
      }
    }
    addZebras();
    if (fire && fire.zone.on) { const Z = fire.zone; pushPseudo('fire', Z.lane, Z.s, Z.lat, Z.len, Z.w, 0, 0); }
    // vehicles.list מקצה רשומה לכל רכב — פעם אחת בכל 6 צעדים לשתי הבחירות (היו שתי קריאות)
    if (stepNo % 6 === 1) {
      const Vl = V();
      const list = (Vl.listInto ? Vl.listInto(_list) : Vl.list()) || EMPTY;
      pickOthers(list);
      // רכבי חירום עם צפירה (vehicles.telemetry.siren): ניידות, אמבולנסים, כבאיות — גם של השחקן ושל התנועה עצמה
      pickPolice(list);
    }
    // רכב שעוקף בנתיב הנגדי — מכשול לרכבים שמגיעים מולו
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      const ov = a.overtake;
      // רכב תנועה שהוסט בתאונה ועומד מחוץ לנתיב שלו: מכשול בכל נתיב שהוא באמת חוסם (r8-play). קודם היה רשום רק בנתיב המקורי,
      // ומי שבא ממול נכנס בו ודחף אותו לאחור, יחד עם מי שעמד לידו (המונית ש"גררה את יוסף ברוורס")
      if (a.offT > 0.5) { obBy = a; obsAt(a.offRef, a.x, a.z, a.h, a.v, a.len, a.wid, null, 0, 2); obBy = null; continue; }
      if (!ov || a.lat > -0.8) continue;
      project(ov.opp, a.x, a.z, null, po);
      if (po.s < -a.len || po.s > ov.opp.L + a.len) continue;
      pushPseudo(a.ovRef, ov.opp, po.s, po.d, a.len, a.wid, a.v, -a.v);
    }
    const Vo = V();
    for (let i = 0; i < others.length; i++) {
      const o = others[i];
      if (farObstacle(o.id, o, o.v || 0)) continue;
      const g = Vo.getInto ? Vo.getInto(o.id, _g) : Vo.get(o.id);
      if (!g) { o.n = -1; continue; }
      o.v = g.speed;
      addObstacle(o.id, g.x, g.z, g.heading, g.speed, o.len, o.w, o);
    }
  }

  // ---------- מסלול נקודות (spawnAi route) ----------
  // גרף קבוצות הנתיבים (קשת+כיוון): מכל קבוצה — הקבוצות שאפשר להגיע אליהן דרך מחבר (וגם דרך כיכר: כניסה → טבעת → יציאה)
  let gAdj = null;
  function groupAdj() {
    if (gAdj) return gAdj;
    gAdj = new Map();
    const ringExits = (rid) => {
      const out = new Set();
      for (const p of net.rings[rid].ports) if (p.type === 'X' && p.conn != null) out.add(net.lanes[net.lanes[p.conn].to].group);
      return out;
    };
    for (const [g, ids] of net.groups) {
      const nx = new Map();
      for (const id of ids) {
        const ln = net.lanes[id];
        for (const cid of ln.next) {
          const c = net.lanes[cid];
          if (c.kind !== 'conn' || c.busOnly || c.blocked) continue;
          const T = net.lanes[c.to];
          if (!T || !T.main) continue;
          const put = (q, w) => { const o = nx.get(q); if (!o || w < o[0]) nx.set(q, [w, ln.L / Math.max(4, ln.vmax) + (w - ln.L) / 6 + (ln.sig ? 6 : 2) + w / 12]); }; // [מ', שניות בערך, ומעט לפי המרחק: לא עושים סיבוב של 2 ק"מ כדי לחסוך רמזור]
          if (c.entryRing >= 0) { for (const g2 of ringExits(c.entryRing)) if (g2 !== (g ^ 1)) put(g2, ln.L + 60); }
          else if (T.group >= 0) put(T.group, ln.L + c.L);
        }
      }
      gAdj.set(g, [...nx].map(([q, [w, t]]) => [q, w, t]));
    }
    return gAdj;
  }
  // fast — הדרך המהירה (המונית): לפי הזמן, ולא לפי המרחק — כבישים ראשיים במקום סמטאות
  function dijkstra(g0, g1, fast = false) {
    if (g0 === g1) return [g0];
    const adj = groupAdj();
    const dist = new Map([[g0, 0]]), prev = new Map();
    const heap = [[0, g0]];
    const push = (it) => { heap.push(it); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    let n = 0;
    while (heap.length && n++ < 40000) {
      const [d, g] = pop();
      if (d > (dist.get(g) ?? 1e18)) continue;
      if (g === g1) break;
      for (const q of adj.get(g) || []) {
        const g2 = q[0], nd = d + (fast ? q[2] : q[1]);
        if (nd < (dist.get(g2) ?? 1e18)) { dist.set(g2, nd); prev.set(g2, g); push([nd, g2]); }
      }
    }
    if (!prev.has(g1)) return null;
    const out = [g1];
    while (out[out.length - 1] !== g0) out.push(prev.get(out[out.length - 1]));
    return out.reverse();
  }
  let riderIn = null; // המונית שהשחקן יושב בה
  // הנתיב שליד נקודה בכיוון h; בפתח צומת (הנתיבים נגמרים לפניו) — הנתיב שממשיך, או זה שלפני הצומת
  function roadLane(x, z, h, r = 40) { for (const k of [0, 8, -8, 16, -16, 26, -26]) { const q = nearestLane(x + Math.sin(h) * k, z - Math.cos(h) * k, h, r, ['road']); if (q) return q; } return null; }
  // גל ירוק: המונית עם השחקן מתקרבת לאדום — הירוק שממול מתקצר (לפחות 3 שנ' ירוק), והרמזור מתחלף כרגיל דרך צהוב. היא עצמה מצייתת לו
  function greenWave() {
    const a = byVid.get(riderIn); if (!a || a.lane.kind !== 'road') return; let ln = a.lane, d = ln.L - a.s; if (!ln.sig && a.path.length) for (const q of a.path) { if (d > 90 || q.sig) { ln = q; if (q.sig) d += q.L; break; } d += q.L; }
    if (!ln.sig || d > Math.max(32, a.v * 5.5)) return; const sg = net.signals[ln.sig.s]; if (sigState(sg, ln.sig.phase, simT) !== 'red') return;
    const g0 = sg.g[0], g1 = sg.g[1], cyc = g0 + g1 + 10, b = cyc / 2 + (g0 - g1) / 2; let u = (simT + sg.off) % cyc; if (u < 0) u += cyc; // b — תחילת הירוק השני (drive.js · sigState)
    if (ln.sig.phase === 0 ? u > b + 3 && u < b + g1 - 0.5 : u > 3 && u < g0 - 0.5) sg.off += (ln.sig.phase === 0 ? b + g1 : g0) - u;
  }
  const wayP = { s: 0, d: 0, i: 0, dist: 0 };
  const lenOf = (G, i, j) => { let n = 0; for (; i < j; i++) { const ids = net.groups.get(G[i]); n += (ids ? net.lanes[ids[0]].L : 0) + 14; } return n; };
  // היעד באותו רחוב, אבל כבר מאחור: סיבוב שלם וחזרה
  function loopOf(g) { let best = null, bd = Infinity; for (const [g2] of groupAdj().get(g) || []) { if (g2 === (g ^ 1)) continue; const p = dijkstra(g2, g), d = p ? lenOf(p, 0, p.length) : Infinity; if (d < bd) { bd = d; best = [g, ...p]; } } return best; }
  // הקבוצה של נקודה: הנתיב הקרוב (בשני הכיוונים — בוחרים את זה שהדרך אליו קצרה, כלומר בלי פניית פרסה)
  // q.h — הכיוון שבו צריך להגיע (המונית עוצרת בצד הנכון); אין דרך כזאת — מכל כיוון
  function planGroups(g0, pts, fast = false) {
    const groups = [g0], marks = [];
    let cur = g0;
    for (const q of pts) {
      const cands = [], hq = Number.isFinite(q.h) ? roadLane(q.x, q.z, q.h) : null;
      if (hq) { const p = dijkstra(cur, hq.lane.group, fast); if (p) { for (let i = 1; i < p.length; i++) groups.push(p[i]); cur = p[p.length - 1]; marks.push(groups.length - 1); continue; } }
      for (const h of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) { const hit = nearestLane(q.x, q.z, h, 40, ['road']); if (hit && !cands.includes(hit.lane.group)) cands.push(hit.lane.group); }
      let best = null;
      for (const g of cands) { const p = dijkstra(cur, g, fast); if (p && (!best || p.length < best.length)) best = p; }
      if (!best) continue;
      for (let i = 1; i < best.length; i++) groups.push(best[i]);
      cur = best[best.length - 1];
      marks.push(groups.length - 1);
    }
    return marks.length ? { groups, marks } : null;
  }

  // ---------- עקיפה בנתיב יחיד ----------
  // רכב שעומד לפניי (חונה, אוטובוס בתחנה, רכב שנפגע, השחקן) בכביש דו־סטרי עם נתיב אחד לכל כיוון:
  // כשהנתיב הנגדי פנוי מספיק רחוק — יוצאים אליו, עוברים, וחוזרים. רכב שמגיע מולנו רואה אותנו (מכשול) ועוצר.
  function standing(c) {
    if (c.pseudo) return Math.abs(c.v || 0) < 0.3;
    if (Math.abs(c.v) > 0.3) return false;
    return c.reason === 'dwell' || c.reason === 'shaken' || c.lostT > 1 || (c.reason === 'free' && c.stopT > 3);
  }
  function oppOf(ln) {
    const ids = net.groups.get(ln.group ^ 1);
    return ids && ids.length === 1 ? net.lanes[ids[0]] : null;
  }
  function oppClear(opp, lo, hi, self) {
    const oc = opp.cars;
    if (oc) for (let i = 0; i < oc.length; i++) {
      const c = oc[i];
      if (c === self || (c.pseudo && c.ref === self.ovRef)) continue;
      if (c.s + c.len / 2 > lo && c.s - c.len / 2 < hi) return false;
    }
    if (opp.ghosts && opp.ghosts.length) return false;
    if (lo < 0 && opp.inbound && opp.inbound.length) return false;
    return true;
  }
  function tryOvertake(a) {
    const ln = a.lane;
    if (a.overtake || a.kind !== 'car' || a.bus || ln.kind !== 'road' || ln.left >= 0 || a.ghost || a.holds.length || ln.cls === 'highway' || a.behavior === 'follow') { a.ovWait = 0; return; }
    // המכשול: הראשון לפניי בנתיב
    let c = null;
    const lc = ln.cars;
    if (lc) for (let i = 0; i < lc.length; i++) { const x = lc[i]; if (x !== a && x.s > a.s) { c = x; break; } }
    const gap = c ? c.s - c.len / 2 - (a.s + a.len / 2) : 1e9;
    if (!c || c.zeb || gap > 32 || !standing(c)) { a.ovWait = 0; return; }
    a.ovWait = (a.ovWait || 0) + 10 * ctx.STEP;
    if (a.ovWait < 2.2) return;
    if (ln.L - (c.s + c.len / 2) < 16 + a.len) return;
    const opp = oppOf(ln);
    if (!opp) return;
    // הנתיב הנגדי: מהמכשול ועוד מרחק "מפגש" (רכב שמגיע מולנו) ועד מעט מאחוריי
    project(opp, a.x, a.z, null, po);
    const sMe = po.s;
    const pF = pointAt(ln, Math.min(ln.L, c.s + c.len / 2), tmpP);
    project(opp, pF.x, pF.z, null, po);
    const sF = po.s;
    // המרחק בין הנתיבים במקום עצמו (ליד שורות חניה הם קרובים יותר — shared/parking.js)
    const fx = pF.x, fz = pF.z, pO = pointAt(opp, sF, tmpP), sep = Math.hypot(pO.x - fx, pO.z - fz);
    if (sep < 2.4 || sep > 5.6) return;
    const need = gap + c.len + a.len + 8; // הדרך שאעבור בנתיב הנגדי
    const tNeed = need / 6 + 2.5;
    const lo = sF - 6 - tNeed * opp.vmax * 1.05, hi = sMe + a.len;
    if (!oppClear(opp, lo, hi, a)) return;
    a.overtake = { obj: c.pseudo ? c.ref : c, objId: c.pseudo ? 0 : c.id, opp, sep, objLane: ln, t0: simT, done: false };
    a.ovWait = 0;
    stats.overtakes = (stats.overtakes || 0) + 1;
  }
  function stepOvertake(a, dt) {
    const ov = a.overtake;
    const obj = typeof ov.obj === 'object' ? ov.obj : null;
    // המכשול (במסלול שלי): המיקום שלו על הנתיב
    let objS = null, objLen = 4.5;
    if (obj) { if (!obj.dead && obj.id === ov.objId && obj.lane === ov.objLane) { objS = obj.s; objLen = obj.len; } }
    else if (ov.objLane.cars) { const oc = ov.objLane.cars; for (let i = 0; i < oc.length; i++) { const c = oc[i]; if (c.pseudo && c.ref === ov.obj) { objS = c.s; objLen = c.len; break; } } }
    const passed = objS == null || a.s - a.len / 2 > objS + objLen / 2 + 2.5;
    const beside = objS != null && a.s + a.len / 2 > objS - objLen / 2 - 0.5;
    let abort = a.lane !== ov.objLane || simT - ov.t0 > 16;
    // מולנו מגיע רכב — לפני שהתחלנו לעבור: מוותרים וחוזרים
    if (!abort && !beside && !passed) {
      project(ov.opp, a.x, a.z, null, po);
      const lo = po.s - 6 - Math.max(8, (a.v + ov.opp.vmax) * 2.2);
      if (!oppClear(ov.opp, lo, po.s + a.len, a)) abort = true;
    }
    if (passed || abort) {
      a.overtake = null;
      a.lcCool = Math.max(a.lcCool, 3);
      if (abort) stats.ovAbort = (stats.ovAbort || 0) + 1;
      return;
    }
    const tgt = -ov.sep;
    const st = (ov.obj === 'player' ? 3 : 1.5) * dt;
    a.lat = Math.abs(a.lat - tgt) <= st ? tgt : a.lat + Math.sign(tgt - a.lat) * st;
  }

  // ---------- קיפאון ----------
  // אין רכב לידי בנתיב שמימין (לפני שנצמדים אליו)
  // השחקן קרוב לפניי (לא באותו כיוון נסיעה), ואין אף אחד ב-9 המטרים שמאחוריי
  function canGiveRoom(a) {
    const long = a.tight || a.jamT > 10; // צמוד אליו, או כבר מחכה הרבה: נסוג גם כשהוא לא בדיוק מולי, וגם כשנשאר מאחוריי מקום קטן
    const fx = Math.sin(a.h), fz = -Math.cos(a.h), px = focus.x - a.x, pz = focus.z - a.z, al = px * fx + pz * fz;
    if (al < 1 || al > a.len / 2 + 8 || (!long && Math.cos(a.h - focus.h) > 0.6)) return false;
    if (a.lane.kind !== 'road' && !(a.lane.kind === 'conn' && (a.s < a.len / 2 + 1 || (long && a.s > 3)))) return false; // לא באמצע צומת: רק מי שהזנב שלו עוד על הרחוב שלו
    return roomBehind(a, long ? 5 : 9, long ? 2 : 0);
  }
  // m המטרים שמאחוריי פנויים. עומד שם רכב תנועה — מבקשים ממנו לסגת קודם (ask: כמה רכבים אחורה בתור), וכשיפנה מקום יגיע התור שלי
  function roomBehind(a, m, ask) {
    const fx = Math.sin(a.h), fz = -Math.cos(a.h), back = a.len / 2 + m;
    const behind = (x, z, half) => { const dx = x - a.x, dz = z - a.z, l = -(dx * fx + dz * fz); return l > 0 && l < back + half && Math.abs(dx * fz - dz * fx) < 2.6; };
    for (let i = 0; i < others.length; i++) { const g = V().get(others[i].id); if (g && behind(g.x, g.z, others[i].len / 2)) return false; } // רכב שאינו של התנועה
    const C = ctx.api('city'), slots = C && C.parkedSlots ? C.parkedSlots() : null; // מכוניות חונות
    if (slots) for (let i = 0; i < slots.length; i++) if (behind(slots[i].x, slots[i].z, 2.4)) return false;
    for (let i = 0; i < pseudos.length; i++) if (pseudos[i].zeb && pseudos[i].lane === a.lane && pseudos[i].s < a.s && a.s - pseudos[i].s < back) return false; // מעבר חצייה תפוס
    for (let i = 0; i < agents.length; i++) {
      const o = agents[i]; if (o === a) continue;
      const dx = o.x - a.x, dz = o.z - a.z, l = -(dx * fx + dz * fz);
      if (!(l > 0 && l < back + o.len / 2 && Math.abs(dx * fz - dz * fx) < 3)) continue;
      if (ask > 0 && o.kind === 'car' && !o.bus && Math.abs(o.v) < 0.5 && !(o.revT > 0) && o.lane.kind === 'road' && Math.cos(o.h - a.h) > 0.7 && roomBehind(o, 5, ask - 1)) { o.revT = 2.4; o.revSteer = 0; }
      return false;
    }
    return true;
  }
  function besideFree(a) {
    const cars = net.lanes[a.lane.right].cars;
    if (cars) for (let i = 0; i < cars.length; i++) if (Math.abs(cars[i].s - a.s) < (cars[i].len + a.len) / 2 + 4) return false;
    return true;
  }
  function chainLegit(a) {
    let x = a;
    for (let k = 0; k < 14 && x; k++) {
      if (x.pseudo) return x.zeb ? 'legit' : 'player';
      if (k > 0 && x.v > 0.8) return 'moving';
      const r = x.reason;
      if (r === 'signal' || r === 'dwell' || r === 'shaken' || r === 'ped') return 'legit';
      if (r === 'free') return x.v > 0.3 ? 'moving' : 'stuck';
      if (r === 'player' || r === 'end') return r;
      const b = x.blockAgent;
      if (!b || b === a || b.dead) return r === 'junction' || r === 'yield' ? 'wait' : 'stuck';
      x = b;
    }
    return 'cycle';
  }
  function breakJam(a) {
    if (a.halt) return false; // לכבאית יש דרך אחת — לא פונים סתם לרחוב אחר
    // 1) מוותרים על הפנייה: מחבר אחר מהנתיב הזה שאפשר לקבל עכשיו
    const ln = a.lane;
    if (ln.kind === 'road' || ln.kind === 'ring') {
      const dEnd = ln.L - a.s - a.len / 2;
      if (dEnd < 8) {
        for (let i = 0; i < ln.next.length; i++) {
          const c = net.lanes[ln.next[i]];
          if (c.kind !== 'conn' || c === a.path[0] || !net.lanes[c.to].main || (c.busOnly && a.kind !== 'bus')) continue;
          if (drv.tryAcquire(a, c, dEnd, ln)) {
            a.path.length = 0;
            a.path.push(c);
            a.want = net.lanes[c.to].group; a.wantFor = ln.group;
            drv.extendPath(a);
            stats.breaks++;
            return true;
          }
        }
      }
    }
    return false;
  }

  // ---------- תקלות ומשטרה ----------
  function onCollision(e) {
    if (!e || !e.vid) return;
    const a = byVid.get(e.vid), b = e.otherVid ? byVid.get(e.otherVid) : null;
    const pv = focus.vid;
    if (pv && ((e.vid === pv && b) || (e.otherVid === pv && a))) {
      const ai = e.vid === pv ? b : a;
      ai.shakenT = 1.8;
      ai.hornT = 0.2;
      stats.hits++;
      ctx.emit('traffic:hit', { vid: pv, aiVid: ai.vid, x: r1(e.x ?? ai.x), z: r1(e.z ?? ai.z), impulse: e.impulse });
    } else if (a && (e.impulse || 0) > 6) a.shakenT = Math.max(a.shakenT, 1.0);
  }

  // ---------- עדכון ----------
  // בדיקה תקופתית "כל n צעדים" לרכב שמתעדכן כל tierK צעדים: נכונה בצעד העדכון שהמועד נפל בטווח שלו
  const cadence = (a, n) => (stepNo + a.id) % n < a.tierK;
  function lowQ() {
    const R = ctx.api('render');
    return !!(R && R.quality && R.quality() === 'low');
  }
  const VC = { on: false, x: 0, z: 0 }; // כיוון המבט, במישור הרחוב
  function update(dt) {
    if (!net) return;
    const t0 = performance.now();
    simT += dt;
    stepNo++;
    drv.setStep(stepNo);
    const Vv = V();
    // השחקן
    const P = ctx.api('player');
    const pp = P ? (P.positionInto ? P.positionInto(_pp) : P.position ? P.position() : null) : null;
    if (pp && Number.isFinite(pp.x)) {
      focus.x = pp.x; focus.z = pp.z; focus.h = pp.heading || 0; focus.v = pp.speed || 0; focus.ok = true;
      focus.mode = P.mode ? P.mode() : 'drive'; focus.cab = riderIn != null && focus.mode === 'sky' && byVid.has(riderIn);
      const pv = P.vehicle ? P.vehicle() : null;
      if (VIEW.on) { focus.x = VIEW.x; focus.z = VIEW.z; focus.h = VIEW.h; focus.v = 0; focus.mode = 'view'; }
      if (pv !== focus.vid) { focus.vid = pv; focus.spec = null; if (pv) { const g = Vv.get(pv); if (g) focus.spec = specOf(g.type); } }
    }
    if (stepNo % 60 === 1) { const d = ctx.api('world').district(focus.x, focus.z); focus.district = d ? d.id : null; }
    // 1) קריאת המצב האמיתי — לפי דרגת מרחק (מהירות שלב 3): קרובים בכל צעד, בינוניים כל 2, רחוקים כל FAR_K צעדים
    //    (עם dt מצטבר). בצעד שבו רכב לא "מתקתק": אין קריאה ל-vehicles (get מקצה אובייקט), אין מיקום על הגרף ואין נהיגה —
    //    הפקודות האחרונות (setControls) נשארות ב-vehicles, ו-s/x/z מתקדמים בקירוב לפי המהירות (לרכבים שמאחור).
    //    דטרמיניסטי: לפי stepNo + id והמרחק מהשחקן.
    const farK = lowQ() ? TIER.farLow : TIER.far;
    { const R = ctx.api('render'), c = R && R.camera ? R.camera() : null; VC.on = false; if (c && c.matrixWorld) { const e = c.matrixWorld.elements, l = Math.sqrt(e[8] * e[8] + e[10] * e[10]); if (l > 0.3) { VC.on = true; VC.x = -e[8] / l; VC.z = -e[10] / l; } } }
    for (let i = agents.length - 1; i >= 0; i--) {
      const a = agents[i];
      a.udt += dt;
      const dx = a.x - focus.x, dz = a.z - focus.z, d2 = dx * dx + dz * dz + FV.alt * FV.alt; // r5-fly: והגובה (0 ברחוב)
      // היסטרזיס: גבול הדרגה זז 10 מ' לכיוון הדרגה הנוכחית
      let k = 1;
      if ((a.owner === 'traffic' || a.owner === 'port') && !a.overtake && !(a.revT > 0) && !(a.shakenT > 0) && !(a.yieldT > 0) && a.lostT === 0) {
        const hn = a.tierK === 1 ? TIER.hyst : -TIER.hyst, hm = a.tierK <= TIER.midK ? TIER.hyst : -TIER.hyst;
        const out = VC.on && dx * VC.x + dz * VC.z < 0.34 * Math.sqrt(d2); // מחוץ לתמונה: מ-45 מ'
        const n = (out ? TIER.out : TIER.near) + hn, m = TIER.mid + hm;
        k = d2 < n * n ? 1 : d2 < m * m ? TIER.midK : farK;
      }
      a.tierK = k;
      a.tick = k === 1 || (stepNo + a.id) % k === 0;
      if (!a.tick) {
        // קירוב בין עדכונים: ממשיכים קדימה במהירות האחרונה (בלי לעבור נתיב — זה ב-localize בעדכון הבא)
        const ds = a.v * dt;
        if (ds > 0 && a.s + ds < a.lane.L) { a.s += ds; a.x += Math.sin(a.h) * ds; a.z -= Math.cos(a.h) * ds; }
        continue;
      }
      const g = Vv.getInto ? Vv.getInto(a.vid, _g) : Vv.get(a.vid);
      if (!g || g.driver !== 'ai') { dropAgent(a, false); continue; }
      a.x = g.x; a.z = g.z; a.h = g.heading; a.v = g.speed;
    }
    // 2) מיקום על הגרף
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      if (!a.tick) continue;
      const dt = a.udt;
      drv.localize(a);
      a.age += dt;
      if (a.lcCool > 0) a.lcCool -= dt;
      if (a.yieldT > 0) a.yieldT -= dt;
      if (a.shakenT > 0) a.shakenT -= dt;
      if (a.pushT2 > 0) a.pushT2 -= dt;
      if (a.oncT > 0) a.oncT -= dt;
      a.holdT += dt;
      // עקיפה בנתיב יחיד: ההיסט הולך אל הנתיב הנגדי ונשאר שם עד שעוברים את המכשול
      if (a.overtake) stepOvertake(a, dt);
      // היסט צידי (החלפת נתיב) דועך לאפס
      else if (a.lat) {
        const st = 1.15 * dt;
        a.lat = Math.abs(a.lat) <= st ? 0 : a.lat - Math.sign(a.lat) * st;
        if (a.ghost && Math.abs(a.lat) < 1.1) { drv.ghostRemove(a.ghost, a); a.ghost = null; }
      } else if (a.ghost) { drv.ghostRemove(a.ghost, a); a.ghost = null; }
      // נדחף מהנתיב (התנגשות) — מסמנים
      const off = Math.abs(a.d - a.lat);
      a.lostT = off > 4.5 ? a.lostT + dt : 0;
      a.offT = off > 2.5 && Math.abs(a.v) < 1.5 && !a.overtake ? a.offT + dt : 0; // עומד ממש בנתיב אחר (עד ~2 מ' — עקיפה שבוטלה, הוא עוד חוסם את שלו)
    }
    // 3) מכשולים חיצוניים
    buildObstacles(); if (focus.cab && stepNo % 15 === 0) greenWave();
    drv.sortLanes();
    // 4) נהיגה
    const pv = policeCars.length;
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      if (!a.tick) continue;
      const dt = a.udt;
      if (pv && cadence(a, 15) && (a.owner === 'traffic' || !SIREN_TYPES.has(a.type))) {
        for (let k = 0; k < policeCars.length; k++) {
          const pc = policeCars[k];
          if (pc.vid === a.vid) continue;
          const dx = a.x - pc.x, dz = a.z - pc.z;
          const fx = Math.sin(pc.h), fz = -Math.cos(pc.h);
          const along = dx * fx + dz * fz;
          // מאחוריי באותו כיוון (עד ~5 שנ׳ נסיעה שלו), או מולי בנתיב הנגדי ממש קרוב
          const reach = Math.min(110, 30 + pc.v * 4.5);
          if (along > 2 && along < reach && Math.abs(dx * fz - dz * fx) < 7.5 && Math.cos(a.h - pc.h) > 0.5) { a.yieldT = 4.5; a.yieldFrom = pc.vid; }
        }
      }
      if (a.goalPlayer) a.goal = focus;
      else if (a.routePts) {
        // מסלול של משימה: מתקדמים על רצף קבוצות הנתיבים; נקודה "הושגה" כשהרכב בקבוצה שלה (או אחריה במסלול)
        const k = a.route ? a.route.groups.indexOf(a.lane.group, Math.max(0, a.routeK - 1)) : -1;
        if (k >= 0) while (a.rMarks.length && a.rMarks[0] <= k) { a.rMarks.shift(); a.routeI++; }
        if (!a.rMarks.length) { a.route = null; a.routePts = null; a.goal = null; a.wantFor = -1; a.nextWantFor = -1; }
        else if (k < 0 && a.lane.kind === 'road' && (stepNo + a.id) % 30 === 0) {
          // יצא מהמסלול (נתיב לא נכון, שחרור קיפאון) — מתכננים מחדש מהקבוצה הנוכחית לנקודות שנשארו
          const R = planGroups(a.lane.group, a.routePts.slice(a.routeI), a.vid === riderIn);
          if (R) { a.route = { groups: R.groups }; a.rMarks = R.marks; a.routeI = a.routePts.length - R.marks.length; a.routeK = 0; a.offRoute = false; a.wantFor = -1; a.nextWantFor = -1; drv.rebuildPath(a); stats.replans = (stats.replans || 0) + 1; }
        }
      }
      drv.control(a, Vv);
      // רכב תנועה שנוסע רגיל — מותר לחשב בקצב נמוך כשהוא רחוק (vehicles: easy). עוקף, נסוג, נדחף או מפנה דרך — לא
      if (Vv.easy && cadence(a, 30)) Vv.easy(a.vid, (a.owner === 'traffic' || a.owner === 'port' || a.owner === 'bus') && !SIREN_TYPES.has(a.type) && !a.overtake && !(a.revT > 0) && !(a.shakenT > 0) && !(a.yieldT > 0) && !(a.pushT2 > 0) && a.lostT === 0);
      // הרכב של השחקן עומד באלכסון בפינה, מולי, ואנחנו מחכים זה לזה: אחרי 5 שנ' נצמד ימינה ועובר לידו אם יש מקום (drive: sqzT).
      // בלי זה הנהג צפר ועמד לנצח (רכב שחוסם אותו השחקן לא נעלם מול העיניים)
      // וגם כשהוא עומד מיד אחרי צומת, ואנחנו לפניו: "אין מקום ביציאה" (space) — המתנה בלי סוף (pc2: 45 שנ' בסמטאות ליד המוסך)
      if ((a.reason === 'player' || (a.reason === 'space' && a.blockAgent && a.blockAgent.pseudo && a.blockAgent.ref === 'player')) && a.v < 1 && a.jamT > 5 && focus.mode === 'drive' && Math.abs(focus.v) < 1.5 && (a.lane.kind !== 'road' || a.lane.cls === 'lane' || !oppOf(a.lane) || Math.cos(a.h - focus.h) < 0.5 || a.jamT > 12)) a.sqzT = 4; // באותו כיוון ויש נתיב נגדי — קודם מנסים לעקוף (tryOvertake)
      else if (a.sqzT > 0) a.sqzT -= dt;
      // אין מקום לעבור (צומת צר, אף מול אף): אחרי 7 שנ' נסוג כ-3 מ' ומשאיר לשחקן מקום לסיים את הפנייה — עד פעמיים, ורק כשפנוי מאחור
      if (a.v > 3) a.giveN = 0;
      // נעצר צמוד אליו באמצע עקיפה (drive: tight) — נסוג אחרי 2 שנ', ומשם יש דרך לסטות ולעבור
      else if (a.reason === 'player' && a.jamT > (a.tight ? 2 : 7) && focus.mode === 'drive' && Math.abs(focus.v) < 1.5 && (a.giveN || 0) < (a.tight || a.jamT > 10 ? 5 : 2) && !(a.revT > 0) && cadence(a, 60) && canGiveRoom(a)) { a.giveN = (a.giveN || 0) + 1; a.revT = a.kind === 'car' ? 2.4 : 3; a.revSteer = 0; }
      if ((a.yieldT > 0 || a.oncT > 0 || a.sqzT > 0) && !a.ghost && (a.lane.kind === 'road' ? a.lane.right < 0 || (a.sqzT > 0 && besideFree(a)) : a.sqzT > 0 && a.lane.kind === 'conn')) a.lat = Math.min(Math.max(a.lane.park ? 1.45 - (a.wid || 1.9) / 2 : 1.4, a.lat || 0), (a.lat || 0) + 0.8 * dt * 2); // ליד שורת חניה — רק עד המכוניות החונות
      // (ברכב שמתעדכן כל k צעדים: הבדיקה בצעד העדכון הראשון שאחרי המועד)
      if (cadence(a, 10)) tryOvertake(a);
      if (cadence(a, a.yieldT > 0 ? 5 : 20)) { if (a.yieldT > 0 && a.lcCool > 1) a.lcCool = 0; drv.tryLaneChange(a); }
      // צופר: חסום ע"י השחקן
      if (a.reason === 'player' && (a.v < 1 || a.oncT > 0)) {
        a.hornT -= dt;
        if (a.hornT <= 0) {
          const hdx = a.x - focus.x, hdz = a.z - focus.z;
          const near = hdx * hdx + hdz * hdz < 45 * 45;
          if (near) { const A = ctx.api('audio'); if (A && A.play) A.play('horn', { x: a.x, z: a.z, volume: 0.6 }); }
          a.hornT = near ? (a.oncT > 0 ? 1.4 : 3.5 + rngDrv.next() * 3) : 0.2;
        }
      } else if (a.reason !== 'player') a.hornT = Math.min(a.hornT, 1.2 + (a.id % 5) * 0.3);
    }
    // 5) קיפאון
    const jb = cfg.jam.breakAfter, jf = cfg.jam.forceAfter;
    for (let i = agents.length - 1; i >= 0; i--) {
      const a = agents[i];
      if (!a.tick) continue;
      const dt = a.udt;
      a.udt = 0;
      a.stopT = a.v < 0.5 ? a.stopT + dt : 0;
      if (a.stopT > stats.maxStop) stats.maxStop = a.stopT;
      let jam = false;
      if (a.v < 0.6) { const c = chainLegit(a); jam = c !== 'legit' && c !== 'moving'; }
      a.jamT = jam ? a.jamT + dt : a.v > 1.0 ? 0 : Math.max(0, a.jamT - dt);
      if (a.lostT > 6) a.jamT = Math.max(a.jamT, a.lostT);
      if (a.jamT > stats.maxJam) stats.maxJam = a.jamT;
      if (a.jamT > 20 && !a.counted20) { a.counted20 = true; stats.jams20++; }
      if (a.jamT > 30 && !a.counted30) { a.counted30 = true; stats.jams30++; }
      if (a.jamT > jb) {
        if (cadence(a, 30) && breakJam(a)) continue;
        // לא נפתר, ורואים אותו: עובר לאט ובזהירות בין מי שעומד (drive: pushT2) — במקום להיעלם מול העיניים
        if (a.jamT > jb + 3 && !(a.pushT2 > 0) && cadence(a, 30)) a.pushT2 = 6;
        const mine = a.owner === 'traffic' || a.owner === 'bus' || a.owner === 'port';
        // השחקן (או רכב שהשאיר) חוסם, ורואים את זה — לא נעלמים מול העיניים: עומדים וצופרים, ועוקפים כשאפשר (tryOvertake)
        // (reason free — הדרך התפנתה והוא רק מתחיל לנסוע: נותנים לו עוד כמה שניות)
        if (mine && (!visible(a.x, a.z) || (a.jamT > jf + (a.reason === 'free' ? 2.5 : 0) && chainLegit(a) !== 'player'))) {
          stats.vanished++;
          const vk = a.reason + ':' + chainLegit(a) + ':' + a.lane.kind;
          stats.vr = stats.vr || {};
          stats.vr[vk] = (stats.vr[vk] || 0) + 1;
          dropAgent(a, true);
          continue;
        }
      }
      // רכב שנדחף רחוק מהנתיב ולא רואים אותו — מחזירים לנתיב
      if (a.lostT > 3 && !visible(a.x, a.z)) {
        const p = pointAt(a.lane, Math.max(0, Math.min(a.lane.L, a.s)), tmpP);
        if (a.lane.bridge || deckLift(p.x, p.z) > 0.8) {
          if (a.owner === 'traffic' || a.owner === 'bus' || a.owner === 'port') { dropAgent(a, true); continue; }
        } else {
          V().teleport(a.vid, { x: p.x, z: p.z, heading: Math.atan2(p.tx, -p.tz) });
          a.lostT = 0; a.vT = 0;
        }
      }
      // מתחת לסיפון (נפל מהגשר / הופיע מתחתיו) — הרכב לא יעלה בחזרה לבד: מעלימים (B07)
      if (cadence(a, 30) && (a.owner === 'traffic' || a.owner === 'bus' || a.owner === 'port')) {
        // (רק בנתיב גשר או מעל מים — לא רכב בכביש שעובר מתחת למחלף)
        if ((a.lane.bridge || ctx.api('world').isWater(a.x, a.z)) && deckLift(a.x, a.z) > 1.5) {
          const g = V().get(a.vid);
          if (g && g.y < ctx.api('world').raycastGround(a.x, a.z) - 1.5) { dropAgent(a, true); continue; }
        }
      }
    }
    // 6) הופעה והיעלמות
    if (stepNo % 4 === 0) {
      const R = cfg.spawn.despawn;
      let mine = 0, ahead = 0;
      for (let i = agents.length - 1; i >= 0; i--) {
        const a = agents[i];
        if (a.owner !== 'traffic') continue;
        const ddx = a.x - focus.x, ddz = a.z - focus.z;
        if (ddx * ddx + ddz * ddz > R * R) {
          // סרט הפתיחה: רכבים שכבר נוסעים במקום של השוט הבא נשארים
          const N = VIEW.on ? VIEW.next : null;
          if (!N || (a.x - N.x) ** 2 + (a.z - N.z) ** 2 > NEXT_R * NEXT_R) dropAgent(a, true); else ahead++;
          continue;
        }
        mine++;
      }
      const T = target();
      const initial = stepNo < 100;
      if (VIEW.on && VIEW.next && ahead < T * 0.6) spawnAhead(T * 0.6 - ahead);
      if (mine < T) {
        const tries = initial ? 80 : 6, cap = initial ? 4 : 2;
        let made = 0;
        for (let k = 0; k < tries && mine + made < T && made < cap; k++) if (trySpawn(initial)) made++;
      } else if (mine > T + 3) {
        // צפיפות ירדה: מעלימים רחוק שלא רואים
        for (let i = agents.length - 1; i >= 0; i--) {
          const a = agents[i];
          if (a.owner === 'traffic' && !visible(a.x, a.z) && (a.x - focus.x) ** 2 + (a.z - focus.z) ** 2 > 200 * 200) { dropAgent(a, true); break; }
        }
      }
    }
    // 7) רמזורים — אירוע כשמשתנה, עד 300 מ'
    if (stepNo % 6 === 0) {
      for (let i = 0; i < net.signals.length; i++) {
        const sg = net.signals[i];
        if ((sg.x - focus.x) ** 2 + (sg.z - focus.z) ** 2 > 300 * 300) { sigLast[i] = null; continue; }
        const st = sigState(sg, 0, simT);
        if (sigLast[i] && sigLast[i] !== st) ctx.emit('traffic:signal', { nodeId: sg.nodeId, state: st });
        sigLast[i] = st;
      }
    }
    // 8) תחבורה
    if (co_.update(dt) && !testMode) swapTaxi(co_.fresh());
    if (transit) transit.update(dt, focus, simT);
    if (fire) fire.update(dt, focus, !testMode && density > 0);
    // 9) מדידות לבדיקה
    if (testMode) measureOverlaps();
    const ms = performance.now() - t0;
    stats.updN++; stats.updSum += ms; if (ms > stats.updMax && stepNo > 30) stats.updMax = ms;
  }

  // חפיפות בין רכבי מחשב (מלבנים מסובבים, SAT) — רק במצב ?test=traffic
  function spaceDbg(a) {
    const c = a.path[0];
    if (!c || c.kind !== 'conn') return '';
    const T = net.lanes[c.to];
    const N = T.next.length === 1 ? net.lanes[T.next[0]] : null;
    return 'T' + T.id + ' L' + r1(T.L) + ' free' + r1(drv.freeSpace(T, a)) + ' cars' + (T.cars || []).map((x) => (x.pseudo ? 'P' : x.vid) + '@' + r1(x.s)).join(',') + ' gh' + (T.ghosts || []).length + ' in[' + (T.inbound || []).map((h) => h.vid + ':' + h.lane.kind + h.lane.id + ':' + h.reason + ':' + r1(h.v)).join(' ') + ']' + (N ? ' N' + N.id + ':' + N.kind + ' cars' + (N.cars || []).map((x) => (x.pseudo ? 'P' : x.vid) + '@' + r1(x.s) + ':' + x.reason).join(',') : '');
  }
  // הזוגות החופפים עכשיו / בצעד הקודם — מערכים קבועים (חפיפות נדירות: חיפוש ליניארי), בלי Set ובלי מערכים בכל צעד
  const ovNow = [], ovPrev = [];
  function measureOverlaps() {
    let now = 0;
    const n = agents.length;
    ovNow.length = 0;
    // המיקום האמיתי מ-vehicles (רכב רחוק לא נקרא בכל צעד — a.x שלו בקירוב); שדות נפרדים, לא משפיעים על הנהיגה
    const Vv = V();
    for (let i = 0; i < n; i++) {
      const A = agents[i];
      const g = A.tick ? null : Vv.get(A.vid);
      if (g) { A.mx = g.x; A.mz = g.z; A.mh = g.heading; } else { A.mx = A.x; A.mz = A.z; A.mh = A.h; }
    }
    for (let i = 0; i < n; i++) {
      const A = agents[i];
      for (let j = i + 1; j < n; j++) {
        const B = agents[j];
        const dx = B.mx - A.mx, dz = B.mz - A.mz;
        const rr = (A.len + B.len) / 2;
        if (dx * dx + dz * dz > rr * rr) continue;
        if (obbOverlap(A, B)) {
          now++;
          const key = A.id < B.id ? A.id * 100000 + B.id : B.id * 100000 + A.id;
          ovNow.push(key);
          if (ovPrev.indexOf(key) < 0) { stats.overlaps++; if (!stats.overlapEx || stats.overlapExN < 6) { stats.overlapExN = (stats.overlapExN || 0) + 1; const cf = A.lane.conf && A.lane.conf.find((c) => c.c === B.lane.id); stats.overlapLog = stats.overlapLog || []; stats.overlapLog.push([A.type, B.type, r1(A.x), r1(A.z), A.lane.kind + A.lane.id, r1(A.s) + '/' + r1(A.lane.L), B.lane.kind + B.lane.id, r1(B.s) + '/' + r1(B.lane.L), A.reason, B.reason, 'hA', A.holds.map((c) => c.id).join(','), 'hB', B.holds.map((c) => c.id).join(','), 'cf', cf ? r1(cf.start) + '-' + r1(cf.end) : 'none', 'lost', r1(A.d), r1(B.d), 'from', A.lane.from, B.lane.from, 'to', A.lane.to, B.lane.to, 'v', r1(A.v), r1(B.v)]); stats.overlapEx = stats.overlapLog[0]; } }
        }
      }
    }
    // (הזוגות שהיו קודם ונפרדו — נשכחים; מי שחופף עכשיו נספר שוב רק אחרי שנפרד)
    ovPrev.length = 0;
    for (let k = 0; k < ovNow.length; k++) ovPrev.push(ovNow[k]);
    stats.overlapNow = now;
  }
  // SAT לשני מלבנים מסובבים — ארבעת הצירים (שני הכיוונים של כל רכב), בלי מערכים
  function obbOverlap(A, B) {
    const axx = Math.sin(A.mh), axz = -Math.cos(A.mh), ayx = Math.cos(A.mh), ayz = Math.sin(A.mh);
    const bxx = Math.sin(B.mh), bxz = -Math.cos(B.mh), byx = Math.cos(B.mh), byz = Math.sin(B.mh);
    // מלבן מוקטן מעט (פינות מעוגלות של הגוף, מראות): 35 ס"מ באורך, 18 ס"מ ברוחב
    const ha0 = A.len / 2 - 0.35, ha1 = A.wid / 2 - 0.18, hb0 = B.len / 2 - 0.35, hb1 = B.wid / 2 - 0.18;
    const dx = B.mx - A.mx, dz = B.mz - A.mz;
    return satAxis(axx, axz, axx, axz, ayx, ayz, bxx, bxz, byx, byz, ha0, ha1, hb0, hb1, dx, dz)
      && satAxis(ayx, ayz, axx, axz, ayx, ayz, bxx, bxz, byx, byz, ha0, ha1, hb0, hb1, dx, dz)
      && satAxis(bxx, bxz, axx, axz, ayx, ayz, bxx, bxz, byx, byz, ha0, ha1, hb0, hb1, dx, dz)
      && satAxis(byx, byz, axx, axz, ayx, ayz, bxx, bxz, byx, byz, ha0, ha1, hb0, hb1, dx, dz);
  }

  // ---------- api ----------
  const api = {
    count: () => agents.length,
    density: () => density,
    /** הקלה זמנית בפקק (ch1_road.js): פחות תנועה סביב השחקן. לא נשמר בשמירה. 1 = רגיל */
    ease(k = 1) { easeK = Math.max(0.2, Math.min(1, k)); },
    fire: () => fire, // השריפה בעיר (fire.js): state(), start(x, z, r0, r1), stat() — לבדיקות
    setDensity(d) { if (Number.isFinite(d)) density = Math.max(0, Math.min(2, d)); },
    signal(nodeId, heading) {
      if (!net) return 'green';
      const i = sigByNode.get(nodeId);
      if (i == null) return 'green';
      const sg = net.signals[i];
      let phase = 0;
      if (Number.isFinite(heading)) {
        const fx = Math.sin(heading), fz = -Math.cos(heading);
        let best = -2;
        // heading = כיוון הזרוע החוצה מהצומת (כמו ב-city: ראש הרמזור של הזרוע). רכב שמתקרב בכיוון h — לשלוח h+π.
        for (let i = 0; i < sg.arms.length; i++) { const arm = sg.arms[i]; const d = arm.dx * fx + arm.dz * fz; if (d > best) { best = d; phase = arm.phase; } }
      }
      return sigState(sg, phase, simT);
    },
    clearArea(x, z, r = 60) {
      let n = 0;
      for (let i = agents.length - 1; i >= 0; i--) {
        const a = agents[i];
        if (a.owner === 'mission') continue;
        if ((a.x - x) ** 2 + (a.z - z) ** 2 <= r * r) { dropAgent(a, true); n++; }
      }
      exclusions.push({ x, z, r, until: simT + 20 });
      while (exclusions.length > 8) exclusions.shift();
      return n;
    },
    isAi: (vid) => byVid.has(vid),
    // r4-gfx-inside2: הצי של טורבו — רישום, ספירה, ורענון אחרי עליית שלב
    setFleet(fn) { fleetFn = typeof fn === 'function' ? fn : null; if (!fleetFn) for (let i = 0; i < agents.length; i++) agents[i].fleet = false; },
    fleetCount() { let n = 0; for (let i = 0; i < agents.length; i++) if (agents[i].fleet) n++; return n; },
    fleetStats() {
      let mine = 0;
      const list = [];
      for (let i = 0; i < agents.length; i++) { const a = agents[i]; if (a.owner === 'traffic') mine++; if (a.fleet) list.push({ vid: a.vid, type: a.type }); }
      return { count: list.length, traffic: mine, target: net ? target() : 0, list };
    },
    // מעלים עד n רכבים רגילים שלא רואים — ובמקומם ייוולדו כלי צי (ההופעה הרגילה של התנועה). n שלילי: מעלים כלי צי עודפים
    refreshFleet(n) {
      if (!fleetFn || testMode) return 0;
      let k = 0;
      const extra = n < 0, m = Math.abs(n);
      for (let i = agents.length - 1; i >= 0 && k < m; i--) {
        const a = agents[i];
        if (a.owner !== 'traffic' || !!a.fleet !== extra || visible(a.x, a.z)) continue;
        dropAgent(a, true); k++;
      }
      return k;
    },
    spawnAi(type, pose = {}, opts = {}) {
      if (!net || !pose || !Number.isFinite(pose.x)) return null;
      const h = Number.isFinite(pose.heading) ? pose.heading : 0;
      const hit = nearestLane(pose.x, pose.z, h, 40, ['road', 'ring', 'conn']);
      const behavior = ['cruise', 'flee', 'follow', 'race'].includes(opts.behavior) ? opts.behavior : 'cruise';
      const t = availTypes() && !availTypes().has(type) ? 'sedan' : type;
      const sp = specOf(t) || FALLBACK_DIMS;
      const vid = V().spawn(t, { x: pose.x, z: pose.z, heading: h }, { driver: 'ai', color: opts.color, livery: opts.livery });
      if (!vid) return null;
      if (V().get(vid) && V().get(vid).driver !== 'ai') V().setDriver(vid, 'ai');
      const lane = hit ? hit.lane : net.lanes[net.slots[0].lane];
      const a = newAgent(vid, t, sp, lane, hit ? hit.s : 0, { owner: opts.owner === 'traffic' ? 'traffic' : 'mission', behavior, aggressive: behavior !== 'cruise', color: opts.color });
      a.x = pose.x; a.z = pose.z; a.h = h;
      // מסלול: עוברים דרך כל הנקודות לפי הסדר (משימות מעקב / מירוץ) — היעד הנוכחי מכוון את הבחירה בכל צומת
      if (Array.isArray(opts.route) && opts.route.length) {
        a.routePts = opts.route.map((q) => (Array.isArray(q) ? { x: +q[0], z: +q[1] } : { x: +q.x, z: +q.z })).filter((q) => Number.isFinite(q.x) && Number.isFinite(q.z));
        a.routeI = 0;
        const g0 = lane.kind === 'road' ? lane.group : (nearestLane(pose.x, pose.z, h, 40, ['road']) || { lane: { group: -1 } }).lane.group;
        const R = a.routePts.length && g0 >= 0 ? planGroups(g0, a.routePts) : null;
        if (R) { a.route = { groups: R.groups }; a.rMarks = R.marks; a.routeI = a.routePts.length - R.marks.length; a.routeK = 0; }
        else if (a.routePts.length) { const q = a.routePts[a.routePts.length - 1]; a.goal = { x: q.x, z: q.z }; a.routePts = null; }
      }
      if (behavior === 'follow' || behavior === 'flee') a.goalPlayer = true;
      a.wantFor = -1; a.nextWantFor = -1; a.ringFor = -1;
      drv.rebuildPath(a);
      return vid;
    },
    // ---------- המונית (systems/taxi): רכב שכבר עומד ליד המדרכה נכנס לתנועה ונוסע אל הנקודה ----------
    /** to: { x, z, h — הכיוון בהגעה }; בלי to — נוסע לדרכו כמו כל רכב. false — אין לו דרך */
    driveTo(vid, to) {
      if (!net) return false; const g = V().get(vid); if (!g) return false;
      if (byVid.has(vid)) dropAgent(byVid.get(vid), false);
      const hit = nearestLane(g.x, g.z, g.heading, 9, ['road']) || roadLane(g.x, g.z, g.heading); if (!hit) return false; const g0 = hit.lane.group;
      let R = null; if (to) { const t = Number.isFinite(to.h) && roadLane(to.x, to.z, to.h); if (t && t.lane.group === g0 && t.s < hit.s + 8) { const p = loopOf(g0); if (p) R = { groups: p, marks: [p.length - 1] }; } else R = planGroups(g0, [to], true); } if (to && !R) return false;
      V().setDriver(vid, 'ai');
      const a = newAgent(vid, g.type, specOf(g.type) || FALLBACK_DIMS, hit.lane, hit.s, { owner: to ? 'mission' : 'traffic', aggressive: false });
      a.x = g.x; a.z = g.z; a.h = g.heading; a.v = g.speed || 0; if (to) { a.p.vf = 1.14; a.p.a = 2.1; a.p.pol = 0.15; } // נהג מונית זריז
      riderIn = to ? vid : riderIn === vid ? null : riderIn;
      if (R) { a.routePts = [{ ...to }]; a.route = { groups: R.groups }; a.rMarks = R.marks; a.routeI = 0; a.routeK = 0; }
      a.wantFor = -1; a.nextWantFor = -1; a.ringFor = -1; drv.rebuildPath(a); return true;
    },
    /** לבדיקות: למה הרכב נוסע במהירות הזאת */
    debugAgent(vid) { const a = byVid.get(vid), b = a && a.blockAgent; return a && { kind: a.lane.kind, cls: a.lane.cls, vmax: Math.round(a.lane.vmax * 10) / 10, vf: a.p.vf, v: a.v, reason: a.reason, lead: b && !b.pseudo ? b.type + ':' + b.reason : null }; },
    /** לבדיקות: קבוצות נתיבים שאי אפשר להגיע מהן לשאר העיר (או אליהן) */
    wayHoles() {
      const A = groupAdj(), R = new Map(); for (const [g, L] of A) for (const [q] of L) { if (!R.has(q)) R.set(q, []); R.get(q).push(g); }
      const walk = (g0, next) => { const S = new Set([g0]), Q = [g0]; while (Q.length) for (const q of next(Q.pop())) if (!S.has(q)) { S.add(q); Q.push(q); } return S; };
      let best = null; for (const g of [...A.keys()].filter((q, i) => i % 97 === 0)) { const F = walk(g, (q) => (A.get(q) || []).map((z) => z[0])), B = walk(g, (q) => R.get(q) || []), C = [...F].filter((q) => B.has(q)); if (!best || C.length > best.size) best = new Set(C); }
      const out = []; for (const [g, ids] of net.groups) { if (best.has(g)) continue; const ln = net.lanes[ids[0]], p = pointAt(ln, ln.L / 2, tmpP); out.push({ g, x: Math.round(p.x), z: Math.round(p.z), L: Math.round(ln.L), cls: ln.cls, out: (A.get(g) || []).length, in: (R.get(g) || []).length }); }
      return { n: net.groups.size, main: best.size, out };
    },
    /** כמה מ' בכביש מ-from אל to, או null כשאין דרך לרכב (אי, שביל) */
    wayTo(from, to) {
      if (!net) return null; let best = null;
      const near = (q) => { const L = []; for (const h of Number.isFinite(q.h) ? [q.h] : [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) { const hit = roadLane(q.x, q.z, h, q.r || 60); if (hit && !L.some((k) => k.lane.group === hit.lane.group)) L.push(hit); } return L; };
      const B = near(to); for (const a of near(from)) for (const b of B) { const p = dijkstra(a.lane.group, b.lane.group, true); if (!p) continue; if (p.length === 1 && b.s < a.s + 8) { const q = loopOf(a.lane.group); if (q) { const d = lenOf(q, 1, q.length - 1) + a.lane.L - a.s + b.s + 14; if (best == null || d < best) best = d; } continue; } const d = p.length === 1 ? b.s - a.s : lenOf(p, 1, p.length - 1) + Math.max(0, a.lane.L - a.s) + b.s + 14; if (best == null || d < best) best = d; }
      return best == null ? null : Math.round(best);
    },
    /** הנסיעה עכשיו: left — כמה מ' נשארו עד to, last — כבר בכביש של היעד, reason — למה עומד, stop — כמה שניות */
    driveInfo(vid, to, out = {}) {
      const a = byVid.get(vid); if (!a) return null;
      out.reason = a.reason; out.stop = a.stopT; out.jam = a.jamT; out.v = a.v; out.kind = a.lane.kind; out.last = !a.route; out.left = null;
      if (!a.route && a.lane.kind === 'road') { project(a.lane, to.x, to.z, null, wayP); if (wayP.dist < 14) out.left = wayP.s - a.s; } // כבר ברחוב של היעד: שלילי — עברנו אותו
      const r = a.route, k = r ? r.groups.indexOf(a.lane.group, Math.max(0, a.routeK - 1)) : -1, here = Math.max(0, a.lane.L - a.s);
      if (r && k >= 0) out.left = here + lenOf(r.groups, k + 1, r.groups.length - 1); else if (r && a.lane.kind !== 'road' && a.lane.to != null && net.lanes[a.lane.to]) { const j = r.groups.indexOf(net.lanes[a.lane.to].group); if (j >= 0) out.left = here + lenOf(r.groups, j, r.groups.length - 1); }
      if (r && out.left != null) { const g = r.groups[r.groups.length - 1], ids = net.groups.get(g), ln = ids && net.lanes[ids[0]]; if (ln && g !== a.lane.group) { project(ln, to.x, to.z, null, wayP); out.left += Math.max(0, Math.min(ln.L, wayP.s)); } }
      return out;
    },
    /** פקק שלא נפתר: הנקודה שעל הדרך, dist מ' קדימה (לקפיצה קצרה מאחורי מסך) */
    wayAhead(vid, dist) {
      const a = byVid.get(vid), r = a && a.route; if (!r) return null; let k = r.groups.indexOf(a.lane.group), left = dist - (a.lane.L - a.s); if (k < 0) k = 0;
      for (let i = k + 1; i < r.groups.length; i++) { const ln = net.lanes[net.groups.get(r.groups[i])[0]]; if ((left < ln.L - 12 && !ln.bridge) || i === r.groups.length - 1) { const s = Math.max(12, Math.min(ln.L - 12, left)), p = pointAt(ln, s, tmpP); return { x: p.x, z: p.z, heading: Math.atan2(p.tx, -p.tz) }; } left -= ln.L + 14; }
      return null;
    },
    release(vid) {
      const a = byVid.get(vid);
      if (!a) return;
      V().setControls(vid, { brake: 1 });
      dropAgent(a, false);
    },
    wakeFeed: (...a) => { if (transit && transit.wakeFeed) transit.wakeFeed(...a); },
    shipAway: (kind) => (transit && transit.shipAway ? transit.shipAway(kind) : null), // m31
    harbourShut(names, on) { if (transit && transit.shut) transit.shut(names, on); }, // סערה: המעבורת וסירות הדייגים לא יוצאות
    fleet: () => (transit && transit.fleet ? transit.fleet() : []), // האוניות והמעבורת עצמן ({kind, x, z, L}; לקריאה בלבד) — הסקיפר נותן להן זכות קדימה
    transit: () => (transit ? transit.counts() : { buses: 0, trains: 0, planes: 0, ships: 0 }),
    // סרט הפתיחה: המסלול פנוי למטוס של הסרט (airport/ops.js)
    runwayHold(on) { const A = transit && transit.airport; if (A && A.ops) A.ops.runwayHold(!!on); },
    // סרט הפתיחה: מקדמים את הרכבות עד שהשעון שלהן הוא sec, כדי שרכבת תעבור על גשר המיתרים בשוט שלו
    railSkip(sec) { if (transit && transit.railSkip && sec > simT) transit.railSkip(sec - simT, focus); },
    // הקרונות של הרכבות במרחק ≤ r — נוספים ל-out: {x,y,z,heading,len,w,h,side} (לשחקן ברגל: הרכבת היא קיר, לא רוח)
    trainsNear(x, z, r, out) { const R = transit && transit.rail ? transit.rail() : null; if (R && R.near) R.near(x, z, r, out); if (transit && transit.port) transit.port.near(x, z, r, out); return out; },
    makeShip: (kind, name, liv) => (transit && transit.makeShip ? transit.makeShip(kind, name, liv) : null),
    trainLeaves(station, sec) { const R = transit && transit.rail ? transit.rail() : null; return (R && R.leave && R.leave(station, sec)) || null; },
    callTrain(station, dist) { const R = transit && transit.rail ? transit.rail() : null; return R && R.call ? R.call(station, dist) : 0; },
    rail: () => (transit && transit.rail ? transit.rail() : null), // הרכבות (train.js): לוח הזמנים, ההליכה ברציף ובקרון, ולבדיקות
    ferry: () => (transit && transit.port ? transit.port.ferry.status() : null), // לוח המעבורת לאי
    port: () => (transit ? transit.port || null : null), // הנמל (systems/port) — למשמרות ולבדיקות
    // האוניות והמעבורת ליד הסירה של השחקן: {x,z,heading,len,w,v}
    shipsNear(x, z, r, out) { return transit && transit.shipsNear ? transit.shipsNear(x, z, r, out) : out; },
    boatAt: (x, z, pad) => !!(transit && transit.mooredAt && transit.mooredAt(x, z, pad)),
    boardBus(vid) {
      const a = byVid.get(vid);
      if (!a || !a.bus) return false;
      if (Math.abs(a.v) > 2.5) return false;
      V().setControls(vid, { brake: 1 });
      dropAgent(a, false);
      const P = ctx.api('player');
      const ok = P && P.enter ? P.enter(vid) : false;
      return ok !== false;
    },
  };

  return {
    id: 'traffic',
    needs: ['city', 'vehicles'],
    async init(c) {
      ctx = c;
      const tp = ctx.params && ctx.params.get ? ctx.params.get('test') : null;
      testMode = tp === 'traffic';
      const data = await ctx.data.json('traffic/config.json');
      cfg = mergeCfg(DEF_CFG, data || {});
      co_ = createCompanies(ctx);
      rngSpawn = ctx.rng('spawn'); rngTurn = ctx.rng('turns'); rngDrv = ctx.rng('drivers');
      const W = ctx.api('world');
      const world = W.data();
      // הגרף: הכבישים מ-world (או הרשת של city כשאין world)
      const roads = world && world.roads && world.roads.edges && world.roads.edges.length ? world : { roads: ctx.api('city').roadGraph() };
      net = roads === world ? await takeEarly('traffic.net') : null; // התחיל כבר בזמן שהעולם והעיר חיכו ל-Worker (core/early.js)
      if (!net) net = await sliced(buildNetSteps(roads, { district: (x, z) => { const d = W.district(x, z); return d ? d.id : null; } }));
      await breathe(); // בין השלבים הכבדים — הדפדפן מצייר את מסך הטעינה
      markBlocked(net, ctx.api('city'));
      markHarborGate(net, roads.roads);
      markCrossing(net, roads.roads);
      for (let i = 0; i < net.signals.length; i++) {
        const sg = net.signals[i];
        const cyc = sg.g[0] + sg.g[1] + 10;
        sg.off = ((Math.imul(sg.node + 17, 2654435761) >>> 0) / 4294967296) * cyc;
        sigByNode.set(sg.nodeId, i);
      }
      drv = createDriver({ net, rng: rngTurn, now: () => simT, cfg, focus, hooks: { busAcc: (a, v, v0, p) => (transit ? transit.busAcc(a, v, v0, p) : 1e9) } });
      await breathe();
      const airport = await import('./airport/index.js');
      const preFleet = await takePrebuilt('airport.fleet'), rowsP = airport.takeEarlyRows();
      // השורות עוד לא מוכנות (מחשב עמוס) — לא עומדים ומחכים: הצי עולה בלי הלוגואים, ו-fleet.preload מחכה להן ב-prewarm
      const finals = rowsP ? await Promise.race([rowsP, new Promise((r) => { setTimeout(r, 30, null); })]) : null;
      farCars = createFarCars({ ctx, root, isSiren: (t) => SIREN_TYPES.has(t) });
      primeTrainAtlas(await cached('train.atlas'));
      transit = await sliced(createTransitSteps({ ctx, cfg, net, world, root, drv, spawnAt, dropAgent, nearestLane, clearAt, dijkstra, adopt: (vid, type, lane, s, opts) => newAgent(vid, type, specOf(type) || FALLBACK_DIMS, lane, s, opts), agents, byVid, visible, now: () => simT, idm, far: farCars, co: co_, field: airport.hasField(world) }));
      await breathe();
      transit = airport.withAirport(transit, { ctx, world, root, pre: preFleet, finals, rowsP, co: co_ }); // שדה התעופה החי (סבב 3)
      await breathe();
      fire = createFire({
        ctx, root, rng: ctx.rng('fire'), now: () => simT,
        T: {
          net, world, V, focus, nearestLane, spawnAt, visible, deckLift, dropAgent, agents,
          rebuild: (a) => drv.rebuildPath(a), agent: (vid) => byVid.get(vid) || null,
          clearAt: (ln, s, len) => clearAt(ln, s, len),
          clearNear: (x, z, r) => { for (let i = agents.length - 1; i >= 0; i--) { const a = agents[i]; if (a.owner === 'traffic' && (a.x - x) ** 2 + (a.z - z) ** 2 < r * r) dropAgent(a, true); } },
          // רכב שעמד במקום (הכבאית בזמן הכיבוי) חוזר לנסוע בתנועה
          adopt(vid, lane, s) { const g = V().get(vid); if (!g || g.driver !== 'ai') return null; const a = newAgent(vid, g.type, specOf(g.type) || FALLBACK_DIMS, lane, s, { aggressive: false }); a.x = g.x; a.z = g.z; a.h = g.heading; return a; },
          // הרחוב שבו עומדת הכבאית: נהגים מעדיפים לא לפנות אליו, ורכבים חדשים לא מופיעים בו
          blockGroup(g, on) { for (const id of net.groups.get(g) || []) { const ln = net.lanes[id]; if (on) { if (ln.blocked) continue; ln.blocked = true; ln.fireHeld = true; } else if (ln.fireHeld) { ln.blocked = false; ln.fireHeld = false; } } },
        },
      });
      // כלי בדיקה בלבד (?test=traffic): לא חלק מה-api — לבדיקות ההתנהגות (tests/traffic/behave.mjs)
      if (testMode && typeof window !== 'undefined') {
        window.__TC3D_trafficDbg = {
          // כביש דו־סטרי עם נתיב אחד לכל כיוון, ישר יחסית ולפחות L מ', הקרוב ל-(x,z)
          singleLane(x, z, Lmin = 140) {
            let best = null, bd = 1e18;
            for (const ln of net.lanes) {
              if (ln.kind !== 'road' || ln.left >= 0 || ln.right >= 0 || ln.L < Lmin || ln.blocked || ln.cls === 'highway' || ln.bridge) continue;
              const ids = net.groups.get(ln.group ^ 1);
              if (!ids || ids.length !== 1) continue;
              const n = ln.xs.length;
              const chord = Math.hypot(ln.xs[n - 1] - ln.xs[0], ln.zs[n - 1] - ln.zs[0]);
              if (chord < ln.L * 0.97) continue;
              const d = (ln.xs[0] - x) ** 2 + (ln.zs[0] - z) ** 2;
              if (d < bd) { bd = d; best = ln; }
            }
            if (!best) return null;
            const P = (s) => { const p = pointAt(best, s, { x: 0, z: 0, tx: 0, tz: 0, i: 0 }); return { x: p.x, z: p.z, heading: (Math.atan2(p.tx, -p.tz) + Math.PI * 2) % (Math.PI * 2) }; };
            return { id: best.id, L: best.L, at: (s) => P(s), pts: [0, 20, 40, 60, 80, 100, 120].filter((s) => s <= best.L).map(P) };
          },
          agent(vid) {
            const a = byVid.get(vid);
            return a ? { lane: a.lane.id, kind: a.lane.kind, s: r1(a.s), d: r1(a.d), lat: r1(a.lat), right: a.lane.right, sqz: r1(a.sqzT || 0), v: r1(a.v), reason: a.reason, yieldT: r1(a.yieldT), overtake: !!a.overtake, routeI: a.routeI, routeN: a.routePts ? a.routePts.length : a.routeI } : null;
          },
          rail: () => (transit && transit.rail ? transit.rail() : null),
          // השרשרת של מי שחוסם: [vid, סיבה, נתיב, s, מהירות, מחזיק…] — לחקירת פקקים
          chain(vid) {
            const out = [];
            for (let x = byVid.get(vid), k = 0; x && k < 14; k++) {
              if (x.pseudo) { out.push(['pseudo', x.zeb ? 'zebra' : x.ref]); break; }
              out.push([x.vid, x.reason, x.lane.kind + x.lane.id, r1(x.s) + '/' + r1(x.lane.L), r1(x.v), r1(x.jamT), x.path.slice(0, 2).map((l) => l.kind + l.id).join('>')]);
              x = x.blockAgent; if (x && out.some((o) => o[0] === x.vid)) { out.push(['cycle', x.vid]); break; }
            }
            return out;
          },
          stats: () => ({ overtakes: stats.overtakes || 0, ovAbort: stats.ovAbort || 0, replans: stats.replans || 0 }),
          // הזרועות של צומת עם רמזור: כיוון החוצה (heading) והמצב שרואה רכב שמגיע בזרוע
          arms(nodeId) {
            const i = sigByNode.get(nodeId);
            if (i == null) return null;
            const sg = net.signals[i];
            return sg.arms.map((a) => ({ heading: (Math.atan2(a.dx, -a.dz) + Math.PI * 2) % (Math.PI * 2), phase: a.phase, state: sigState(sg, a.phase, simT) }));
          },
        };
      }
      heads = createHeads({ ctx, net, root, signalOf: (i, phase) => sigState(net.signals[i], phase, simT) });
      ctx.api('render').add(root);
      ctx.on('core:system-fallback', reAdd);
      ctx.on('vehicle:collision', onCollision);
      ctx.on('police:wanted', (e) => { wanted = e && Number.isFinite(e.level) ? e.level : 0; });
      ctx.on('vehicle:despawned', (e) => { const a = e && byVid.get(e.vid); if (a) dropAgent(a, false); });
    },
    update,
    // r6-cpu (בקשה מ-HANDOFF): השחקן מתחיל ליד רחבת שדה התעופה — מסך הטעינה ממתין גם ללוגואים של הצי
    // (fleet.preload), כמו city.prewarm לשלטים; עד 12 שנ׳. רחוק מהשדה — לא ממתינים
    async prewarm() {
      const ap = transit && transit.airport;
      if (!ap || !ap.fleet || !ap.fleet.preload) return null;
      let p = null;
      try { const P = ctx.api('player'); p = P && P.position ? P.position() : null; } catch { p = null; }
      if (!p || !Number.isFinite(p.x) || !(ap.fleet.near && ap.fleet.near(p.x, p.z))) return null;
      const t0 = performance.now();
      let timer = null;
      const capped = await Promise.race([Promise.resolve(ap.fleet.preload()).then(() => false, () => false), new Promise((r) => { timer = setTimeout(() => r(true), 12000); })]);
      clearTimeout(timer);
      return { fleetMs: Math.round(performance.now() - t0), capped };
    },
    frame(alpha, real) {
      // השכבה הרחוקה (farcars.js, קריאת ציור אחת): רכבים רחוקים במקום הרכב המלא (אחרי frame של vehicles — היא קודמת
      // לנו בסדר המערכות), ובתוך transit.frame — קרונות ואוניות רחוקים; end סוגר את הפריים
      if (farCars) { farCars.begin(); farCars.cars(agents); if (transit && transit.port) farCars.cars(transit.port.yardCars()); const D = ctx.api('depots'), run = D && D.drawn ? D.drawn() : null; if (run && run.length) farCars.cars(run); /* אוטובוס או משאית שיוצאים מהחניון */ const Q = ctx.api('landlots'), lr = Q && Q.drawn ? Q.drawn() : null; if (lr && lr.length) farCars.cars(lr); /* ההסעות ורכבי החניונים בשדה */ }
      if (heads) heads.frame(focus, real);
      if (fire) fire.frame();
      if (transit) transit.frame(alpha, real, focus);
      if (farCars) farCars.end();
    },
    save: () => ({ density, t: r3(simT), fire: fire ? fire.save() : null }),
    load(s) {
      easeK = 1;
      if (fire) fire.load(s && s.fire);
      if (!s) return;
      if (Number.isFinite(s.density)) density = Math.max(0, Math.min(2, s.density));
      if (Number.isFinite(s.t)) simT = s.t;
    },
    snapshot() {
      const out = {
        count: agents.length,
        traffic: agents.filter((a) => a.owner === 'traffic').length,
        target: net ? target() : 0,
        signals: net ? net.signals.length : 0,
        maxJam: r1(stats.maxJam),
        jams20: stats.jams20,
        overlaps: stats.overlaps,
        spawned: stats.spawned,
        vanished: stats.vanished,
        breaks: stats.breaks,
        overtakes: stats.overtakes || 0,
        ovAbort: stats.ovAbort || 0,
        transit: transit ? transit.snapshot() : null,
        fire: fire ? fire.state() : null,
      };
      if (testMode) {
        out.perf = { avg: r3(stats.updSum / Math.max(1, stats.updN)), max: r3(stats.updMax), n: stats.updN };
        out.jams30 = stats.jams30; out.maxStop = r1(stats.maxStop); out.overlapNow = stats.overlapNow; out.overlapEx = stats.overlapEx || null;
        out.net = net ? net.stats : null;
        out.reasons = {};
        for (const a of agents) out.reasons[a.reason] = (out.reasons[a.reason] || 0) + 1;
        out.vr = stats.vr || {};
        out.overlapLog = stats.overlapLog || [];
        out.slow = agents.filter((a) => a.v < 0.5).length;
        out.jamNow = agents.filter((a) => a.jamT > 4).map((a) => [a.vid, a.type, r1(a.x), r1(a.z), a.reason, r1(a.jamT), a.lane.kind + a.lane.id, r1(a.s) + '/' + r1(a.lane.L), 'd' + r1(a.d), 'lat' + r1(a.lat), 'vT' + r1(a.vT), 'v' + r1(a.v), 'acc' + r1(a.acc), 'un' + (a.unstuck || 0) + ':' + r1(a.revT), a.blockAgent ? 'b' + a.blockAgent.vid + ':' + a.blockAgent.reason + ':' + r1(a.blockAgent.v) : '-', a.path.map((l) => l.kind[0] + l.id).join(','), spaceDbg(a)]).slice(0, 10);
      }
      return out;
    },
    dispose() {
      for (const a of agents.slice()) { try { V().despawn(a.vid); } catch { /* מתעלמים */ } }
      agents.length = 0;
      byVid.clear();
      if (transit) transit.dispose();
      if (heads) heads.dispose();
      if (fire) fire.dispose();
      if (farCars) farCars.dispose();
      ctx && ctx.api('render').remove(root);
      root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    },
    api,
  };
}

// נתיבים שקופסאות ההתנגשות של city (collidersNear) נכנסות אליהם — לא מופיעים בהם ומעדיפים לא לפנות אליהם.
// (בגיבוי של city הקופסאות הן המלבן החוסם של הבניין, ולפעמים נכנסות לכביש צר.)
// (r4-bridges) קווי העצירה של גשר המגדלים (shared/bigbridges.js): gateS — המרחק על הנתיב שבו עוצרים כשהמחסום סגור
function markHarborGate(net, roads) {
  const ei = roads.edges.findIndex((e) => e.bridgeType === 'bascule');
  if (ei < 0) return;
  const o = { s: 0, d: 0, i: 0, dist: 0 };
  for (const ln of net.lanes) if (ln.edge === ei && ln.kind === 'road') ln.gateS = project(ln, TB.x, ln.dir > 0 ? TB.stopN : TB.stopS, null, o).s;
}

// מחסום הרכבת (shared/crossing.js): xingS — קו העצירה על כל נתיב של דרך המטענים שעובר במעבר
function markCrossing(net, roads) {
  const o = { s: 0, d: 0, i: 0, dist: 0 };
  roads.edges.forEach((e, ei) => {
    if (e.name !== ROADS.cargo.name) return;
    for (const ln of net.lanes) if (ln.edge === ei && ln.kind === 'road') { const q = project(ln, XING.x, XING.z, null, o); if (q.dist < 6 && q.s > XING.line && q.s < ln.L - 2) ln.xingS = q.s - XING.line; }
  });
}

function markBlocked(net, city) {
  if (!city || !city.collidersNear) return;
  let n = 0;
  for (const ln of net.lanes) {
    if (ln.kind === 'ring') continue;
    const xs = ln.xs, zs = ln.zs;
    for (let i = 0; i < xs.length; i += ln.kind === 'conn' ? 2 : 1) {
      const x = xs[i], z = zs[i];
      const near = city.collidersNear(x, z, 3) || [];
      let hit = false;
      for (const b of near) {
        if (b.y0 != null && b.y0 > 3) continue;
        const cx = x < b.minX ? b.minX : x > b.maxX ? b.maxX : x, cz = z < b.minZ ? b.minZ : z > b.maxZ ? b.maxZ : z;
        if ((x - cx) ** 2 + (z - cz) ** 2 < 1.15 * 1.15) { hit = true; break; }
      }
      if (hit) { ln.blocked = true; n++; break; }
    }
  }
  for (const ln of net.lanes) if (ln.blocked) ln.spawnable = false;
  net.stats.blocked = n;
}

// ציר אחד של SAT: האם ההטלות של שני המלבנים על הציר (ux,uz) נחתכות
function satAxis(ux, uz, axx, axz, ayx, ayz, bxx, bxz, byx, byz, ha0, ha1, hb0, hb1, dx, dz) {
  const pa = ha0 * Math.abs(axx * ux + axz * uz) + ha1 * Math.abs(ayx * ux + ayz * uz);
  const pb = hb0 * Math.abs(bxx * ux + bxz * uz) + hb1 * Math.abs(byx * ux + byz * uz);
  return Math.abs(dx * ux + dz * uz) <= pa + pb;
}

// '#RRGGBB' → מספר (מטמון: בלי מחרוזת חדשה בכל הופעה)
const hexCache = new Map();
function colorHex(c) {
  let v = hexCache.get(c);
  if (v === undefined) { v = parseInt(c.slice(1), 16); hexCache.set(c, v); }
  return v;
}

function mergeCfg(a, b) {
  const out = Array.isArray(a) ? a.slice() : { ...a };
  for (const k of Object.keys(b || {})) {
    const v = b[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) out[k] = mergeCfg(a[k], v);
    else out[k] = v;
  }
  return out;
}
