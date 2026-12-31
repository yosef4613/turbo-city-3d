// דמויות הסיפור פנים אל פנים (npc): זאב, מרדכי באולפן, שוקי, שמואל ליד האמבולנס, שבתאי, גדעון, קפטן נחום, רס"ר אלון,
// ראש העיר ויוני. המראה — data/story/npc_looks.json (build.js), התנועה — anim.js, התפאורה והמקום — scene.js,
// השיחה הקולנועית — converse.js.
// הסימולציה (update) דטרמיניסטית: מיקום, סיבוב, הליכה, מבט, נראות ו-LOD (לפי מרחק מהשחקן / מהמצלמה של השיחה).
// frame — רק אינטרפולציה וציור (בלי הקצאות). כל האובייקטים בקבוצה אחת דרך render.add.
// api: spawn · despawn · scene · talk · lookAt · walkTo · converse · conversing · list · get
import * as THREE from 'three';
import { clamp, lerp, wrapAngle, angleLerp, headingOf } from '../../../core/util.js';
import { buildNpc, setNpcFill } from './build.js';
import { takePrebuilt } from '../../../core/prebuild.js';
import { prebuildNpc, takeNpc } from './pool.js';
import { createNpcAnim } from './anim.js';
import { findSpot, spotFree, ringPts, buildStudio, buildBlueprints } from './scene.js';
import { createDirector } from './converse.js';
import { CONDUCT } from '../gestures.js';
import { createRiders } from './riders.js';
import { createCompanion } from './companion.js';
import { createSurface } from '../surface.js'; // הנעליים על המדרכה שרואים, לא בתוכה

const VIS_R = 60, VIS_H = 4; // נראות (מטרים) + היסטרזיס
const VIS_RIDE = 45;
const RIDE_LOD_R = 3.2; // ברכב: LOD0 רק כשהמצלמה עד 3.2 מ' ממנו // יושב ברכב: רואים אותו רק דרך החלון — מעבר לזה לא מציירים (r3-companion-riders, ביצועים)
const LOD_R = 14, LOD_H = 2.5;
const WALK_SPEED = 1.2;
const TURN_RATE = 2.4; // רד'/ש — סיבוב הגוף
const TURN_LIMIT = 1.22; // ~70° — מעבר לזה הגוף מסתובב אל המטרה
const TURN_LIMIT_TALK = 0.3; // בשיחה — פונים אל יוסף
const LOOK_PLAYER_AFTER = 5; // שניות של מבט ביוסף אחרי שיחה
// רכבים של התפאורה: סוג וצבע
const PROP_VEHICLE = { van: { type: 'van', color: '#35609a' }, ambulance: { type: 'ambulance' } };
const STEP = 1 / 60;

function hashId(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) % 100000 + 1;
}
const r3 = (v) => Math.round(v * 1000) / 1000;

export function createNpc(ctx) {
  let looks = {};
  let warm = null; // דמות החימום (קומפילציה מראש) — עד הצעד הראשון
  const names = new Map(); // char → שם קצר
  const npcs = new Map();
  const arr = []; // אותם אובייקטים — לולאות בלי איטרטורים
  const root = new THREE.Group();
  root.name = 'npc';
  const tmpV = new THREE.Vector3(), tmpH = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion(), tmpQ2 = new THREE.Quaternion(), AXY = new THREE.Vector3(0, 1, 0);
  const carTmp = {};
  const B = { x: 0, y: 0, z: 0 };

  const R = () => ctx.api('render');
  const W = () => ctx.api('world');
  const C = () => ctx.api('city');
  const P = () => ctx.api('player');
  const A = () => ctx.api('audio');
  const U = () => ctx.api('ui');
  const V = () => ctx.api('vehicles');
  const M = () => ctx.api('missions');

  function ground(x, z) {
    const w = W();
    let g = w.raycastGround(x, z);
    if (!Number.isFinite(g)) g = w.heightAt(x, z);
    return Number.isFinite(g) ? g : 0;
  }
  const env = {
    boxes: (x, z, r) => C().collidersNear(x, z, r) || [],
    water: (x, z) => {
      const w = W();
      if (!w.isWater(x, z)) return false;
      const h = w.heightAt(x, z);
      return !Number.isFinite(h) || h < -0.3;
    },
    road: (x, z) => !!C().onRoad(x, z),
    // הקופסאות של city.collidersNear הן קירוב גס לבניינים מסובבים — בודקים גם את המצולע האמיתי מ-world.data().buildings
    covered: (x, z) => insideBuilding(x, z, 0.4) || occupied(x, z),
  };

  // ---------- מצולעי הבניינים (רשת של 64 מ', נבנית בפעם הראשונה) ----------
  let bgrid = null;
  const CELL = 64;
  function buildGrid() {
    bgrid = new Map();
    const d = W().data();
    for (const b of (d && d.buildings) || []) {
      const p = b.poly;
      if (!Array.isArray(p) || p.length < 3) continue;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
      for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) {
        const k = cx * 4096 + cz;
        if (!bgrid.has(k)) bgrid.set(k, []);
        bgrid.get(k).push(p);
      }
    }
  }
  function insideBuilding(x, z, margin) {
    if (!bgrid) buildGrid();
    const list = bgrid.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL));
    if (!list) return false;
    for (const p of list) {
      let inside = false, near = false;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const xi = p[i][0], zi = p[i][1], xj = p[j][0], zj = p[j][1];
        if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
        const dx = xj - xi, dz = zj - zi, L2 = dx * dx + dz * dz || 1e-9;
        const t = clamp(((x - xi) * dx + (z - zi) * dz) / L2, 0, 1);
        if (Math.hypot(xi + dx * t - x, zi + dz * t - z) < margin) near = true;
      }
      if (inside || near) return true;
    }
    return false;
  }

  // דמות אחרת (או הרכב / השולחן שלה) כבר במקום — בזמן scene() בלבד
  let placing = null;
  function occupied(x, z) {
    if (!placing) return false;
    for (const n of arr) {
      if (n.id === placing) continue;
      if (Math.hypot(n.x - x, n.z - z) < 1.3) return true;
      const pr = n.prop;
      if (pr && pr.obj && Math.hypot(pr.obj.group.position.x - x, pr.obj.group.position.z - z) < (pr.kind === 'studio' ? 2.4 : 1.1)) return true;
      const v = pr && pr.vid && V().get(pr.vid);
      if (v && Math.hypot(v.x - x, v.z - z) < 3.2) return true;
    }
    return false;
  }

  // ---------- ראשים (לשיחה ולמבט) ----------
  // גובה העיניים של הדמות (הערכה דטרמיניסטית — לא מהעצמות)
  function eyeY(n) {
    const k = n.height / 1.78;
    const e = n.eye;
    // ישיבה: האגן יורד מ-0.95 ל-0.495 (NPC_SIT/chairPose)
    if (n.state === 'sit' && n.lowSeat) return n.y + (n.lowSeat.hipY + (e - 1.05) * Math.cos(n.lowSeat.rec) + 0.1) * k; // מושב נמוך: נשענים לאחור (riders.js)
    return n.y + (n.state === 'sit' ? (e - 0.455) * k : e * k);
  }
  function headOf(n, out) {
    out.x = n.x + Math.sin(n.h) * 0.06; out.z = n.z - Math.cos(n.h) * 0.06; out.y = eyeY(n);
    return out;
  }
  // הראש של יוסף: ברגל — מעל המיקום; ברכב — מושב הנהג (שמאל־קדימה)
  const yPos = {}, yCar = {};
  function yosefHead(out) {
    const p = P().positionInto ? P().positionInto(yPos) : P().position();
    if (!p || !Number.isFinite(p.x)) { out.x = 2000; out.y = 1.6; out.z = 2000; return out; }
    const vid = P().vehicle && P().vehicle();
    const v = vid && (V().getInto ? V().getInto(vid, yCar) : V().get(vid));
    if (v) {
      const s = Math.sin(v.heading), c = Math.cos(v.heading);
      const lx = -0.38, lz = 0.05; // מקומי: X ימינה, Z אחורה
      out.x = v.x + lx * c - lz * s; out.z = v.z + lx * s + lz * c;
      out.y = (Number.isFinite(v.y) ? v.y : ground(v.x, v.z)) + 1.12;
      return out;
    }
    out.x = p.x; out.z = p.z; out.y = (Number.isFinite(p.y) ? p.y : ground(p.x, p.z)) + 1.66;
    return out;
  }

  // ---------- נוסעים ברכב (riders.js) והחבר לדרך (companion.js) ----------
  const riders = createRiders({ V, ground: (x, z) => ground(x, z), playerPos: () => P().position(), despawn: (id) => despawn(id) });
  // מי שיושב במושב בעדיפות נמוכה (החבר) מפנה אותו לנוסע: עובר אחורה, ואם אין — יוצא ומחכה בצד
  function bump(hid, pri) {
    const h = npcs.get(hid);
    if (!h || !h.rider || h.rider.pri >= pri) return false;
    if (riders.swapTo(h, ['rearL', 'rearM', 'rearR']) || riders.retarget(h, ['rearL', 'rearM', 'rearR'])) { if (hid === companionId()) comp.note('move'); return true; }
    riders.alight(h, { stay: true, despawn: false });
    riders.releaseNow(h);
    if (hid === companionId()) comp.note('wait');
    return true;
  }
  const companionId = () => 'yoni';
  // הממשק הפנימי של החבר (על הרשומות עצמן)
  const CN = {
    spawn: (id, pose) => spawn(id, pose),
    get: (id) => npcs.get(id) || null,
    despawn: (id) => despawn(id),
    talk: (id, on) => { const n = npcs.get(id); if (n) talk(n, on); },
    board: (id, opts) => { const n = npcs.get(id); return n ? riders.board(n, opts || {}, bump) : null; },
    alight: (id, opts) => { const n = npcs.get(id); return n ? riders.alight(n, opts || {}) : false; },
    riding: (id) => { const n = npcs.get(id); return n ? n.rider || null : null; }, // הרשומה עצמה (vid, phase) — בלי הקצאה
    rider: (id, v) => { const n = npcs.get(id); if (n && v === null && n.rider) riders.drop(n); },
    follow: (id, fn) => api.follow(id, fn),
    freeSeat: (vid) => riders.freeSeat(vid, 'any'),
    stand: (id) => { const n = npcs.get(id); if (n) { n.drive = null; if (!n.follow && !n.rider && n.state !== 'sit') n.anim.set('stand'); } },
    walkToward: (id, x, z, speed) => { const n = npcs.get(id); if (!n) return false; n.drive = { x, z, dir: null, speed }; return n.driveOk !== false; },
    walkDir: (id, h, speed) => { const n = npcs.get(id); if (n) n.drive = { x: 0, z: 0, dir: h, speed }; },
    lookPlayer: (id) => { const n = npcs.get(id); if (n) { n.look3 = null; n.lookPlayer = Math.max(n.lookPlayer, 0.5); n.lookNear = true; } },
    look: (id, x, y, z) => { const n = npcs.get(id); if (n) { n.lookPlayer = 0; n.look3 = n.look3 || { x: 0, y: 0, z: 0 }; n.look3.x = x; n.look3.y = y; n.look3.z = z; } },
    point: (id, on) => { const n = npcs.get(id); if (n && n.anim.point) n.anim.point(on, n.rider && n.rider.seat && n.rider.seat.x < 0 ? 'L' : 'R'); },
  };
  const comp = createCompanion({
    V, P, W, M, A, N: CN,
    data: (f) => ctx.data.json(f),
    // הסצנה (stage) מזיזה את יוני — החבר לדרך מפנה לה את המקום; יוני שיושב ברכב נשאר בידיים שלו
    conversing: () => director.active() || (onStage ? (onStage.ids.includes('yoni') && !(npcs.get('yoni') || {}).rider ? 'yoni' : 'scene') : null),
  });

  // ---------- יצירה, הצבה, ניקוי ----------
  function place(n, pose) {
    n.x = n.px = pose.x; n.z = n.pz = pose.z;
    n.h = n.ph = wrapAngle(Number(pose.heading) || 0);
    n.y = n.py = Number.isFinite(pose.y) ? pose.y : ground(pose.x, pose.z);
    n.walk = null; n.turnTo = null; n.leave = null;
    const st = pose.state === 'sit' ? 'sit' : 'stand';
    if (st !== n.state) { n.state = st; n.anim.set(st); }
  }

  // pose.look — מראה חד־פעמי לדמות שאינה ב-npc_looks.json (נוסעי המונית — missions/jobs/taxi.js)
  function spawn(id, pose = {}) {
    const look = pose.dress || looks[id] || (pose.look && typeof pose.look === 'object' ? pose.look : null);
    if (!look || !Number.isFinite(pose.x) || !Number.isFinite(pose.z)) return false;
    let n = npcs.get(id);
    if (n) { place(n, pose); return true; }
    const b = takeNpc(look);
    const an = look.anim || {};
    const anim = createNpcAnim(b, { seed: hashId(id), posture: an.posture || 0, energy: an.energy ?? 0.5, gesture: an.gesture || 'calm', belly: (look.build && look.build.belly) || 0 });
    const group = new THREE.Group();
    group.name = 'npc-' + id;
    group.add(b.root);
    group.visible = false;
    root.add(group);
    n = {
      id, look, b, anim, group, height: b.height || look.height || 1.78,
      eye: b.points && b.points.eye ? b.points.eye[1] : 1.686,
      x: 0, z: 0, y: 0, h: 0, px: 0, pz: 0, py: 0, ph: 0, state: 'stand',
      talking: false, look3: null, lookPlayer: 0, turnTo: null, walk: null, focus: false, listen: false, listenT: 0,
      visible: false, lod: 0, lodShown: -1, prop: null, studio: null, fitWait: 0, sceneInfo: null,
    };
    npcs.set(id, n);
    arr.push(n);
    place(n, pose);
    // דמות שמתחילה בישיבה — בלי מעבר נראה מעמידה
    if (n.state === 'sit') for (let i = 0; i < 45; i++) anim.update(STEP);
    return true;
  }

  function dropHeld(n) { if (n.held) { if (n.grip && n.held.parent === n.grip) n.grip.remove(n.held); n.held = null; } }
  function clearProps(n) {
    const pr = n.prop;
    n.prop = null; n.studio = null;
    if (!pr) return;
    if (pr.obj) { root.remove(pr.obj.group); pr.obj.dispose(); }
    if (pr.vid) {
      const v = V().get(pr.vid);
      const mine = P().vehicle && P().vehicle() === pr.vid;
      if (v && !mine && v.driver === 'none') V().despawn(pr.vid);
    }
  }

  function despawn(id) {
    const n = npcs.get(id);
    if (!n) return false;
    if (director.active() === id) director.cancel();
    if (n.rider) riders.drop(n);
    dropHeld(n);
    clearProps(n);
    root.remove(n.group);
    n.b.dispose();
    npcs.delete(id);
    arr.splice(arr.indexOf(n), 1);
    return true;
  }

  // ---------- המקום בסיפור ----------
  const NEAR_HOME = 30;
  // המקום של הדמות בסיפור (ה-poi שהתבקש, הבית, או ה-alt — הקרוב)
  function homeOf(id, want) {
    const s = looks[id] && looks[id].scene;
    if (!s) return null;
    const w = W();
    return (want && w.poi(want)) || w.poi(s.poi) || (s.alt && w.poi(s.alt)) || null;
  }
  function scene(id, opts = {}) {
    const look = looks[id];
    const s = look && look.scene;
    if (!s) return false;
    const w = W();
    let poi;
    if (opts.at) {
      // מקום חופשי (מול יוסף): הדמות פונה אל יוסף
      const f = opts.at.face || opts.at;
      poi = { id: null, x: f.x, z: f.z, heading: 0 };
    } else {
      poi = w.poi(opts.poi || s.poi);
      if (!poi && !opts.poi && s.alt) poi = w.poi(s.alt);
    }
    if (!poi) return false;
    const ph = Number(poi.heading) || 0;
    const off = opts.at ? [0, 0] : Array.isArray(s.offset) ? s.offset : [0, 6];
    const rx = Math.cos(ph), rz = Math.sin(ph), fx = Math.sin(ph), fz = -Math.cos(ph);
    const x0 = opts.at ? opts.at.x : poi.x + rx * off[0] + fx * off[1], z0 = opts.at ? opts.at.z : poi.z + rz * off[0] + fz * off[1];
    const face = opts.at ? null : s.face;
    const headingFn = (x, z) => (typeof face === 'number' ? face
      : face === 'out' ? wrapAngle(headingOf(poi.x - x, poi.z - z) + Math.PI)
        : Math.hypot(poi.x - x, poi.z - z) < 0.5 ? ph : headingOf(poi.x - x, poi.z - z));
    const prop = opts.prop !== undefined ? opts.prop : s.prop;
    const k = (look.height || 1.78) / 1.78;
    let pts, studio = null, side = 1, vspec = null;
    // לא על הכביש: הדמות, המקום של יוסף מולה (ובאולפן — כל הבמה)
    let roadPts = [0, 0, 0, 1.5, 0.5, 0, -0.5, 0];
    if (prop === 'studio') {
      pts = ringPts(2.1, 10, [0, 2.6, -1.2, 2.4, 1.2, 2.4]);
      roadPts = [0, 0, -1.8, 1.45, 1.8, 1.45, -1.8, -1.15, 1.8, -1.15, 0, 2.4];
    } else if (prop === 'blueprints') {
      pts = ringPts(0.7, 8, [0, 1.8, 1.15, 0.8, 1.15, -0.8, 1.6, 0]);
      roadPts = roadPts.concat([1.15, 0.75, 1.15, -0.75]);
    } else if (PROP_VEHICLE[prop]) {
      vspec = V().spec(PROP_VEHICLE[prop].type) || { len: 5, w: 2 };
      pts = null;
    } else pts = ringPts(0.7, 8, [0, 1.8]);
    let spot;
    placing = id;
    if (vspec) {
      // הרכב לצד הדמות (ימין, ואם אין מקום — שמאל). רכב רשאי לעמוד על הכביש; הדמות — לא
      const lat = (vspec.w || 2) / 2 + 1.25, hl = (vspec.len || 5) / 2;
      for (const sd of [1, -1]) {
        const p2 = ringPts(0.7, 8, [0, 1.8, sd * lat, 0, sd * lat, hl, sd * lat, -hl, sd * (lat + 0.9), hl * 0.6, sd * (lat + 0.9), -hl * 0.6]);
        spot = findSpot(env, x0, z0, headingFn, p2, 16, roadPts);
        side = sd;
        if (spot.moved >= 0 && !spot.road) break;
      }
    } else spot = findSpot(env, x0, z0, headingFn, pts, opts.at ? 6 : 16, roadPts);
    placing = null;
    const gy = ground(spot.x, spot.z);
    const state = !opts.at && (s.pose === 'sit' || opts.state === 'sit') ? 'sit' : 'stand';
    let y = gy;
    if (prop === 'studio') { studio = buildStudio(k); y = gy + studio.seatY; }
    if (!spawn(id, { x: spot.x, z: spot.z, heading: spot.heading, y, state })) { if (studio) studio.dispose(); return false; }
    const n = npcs.get(id);
    clearProps(n);
    n.sceneInfo = { poi: poi.id, moved: spot.moved, road: !!spot.road };
    if (studio) {
      n.liftT = surface.lift(spot.x, spot.z, gy);
      studio.group.position.set(spot.x, gy + n.liftT, spot.z);
      studio.group.rotation.y = -spot.heading;
      studio.group.visible = false;
      root.add(studio.group);
      n.prop = { kind: 'studio', obj: studio, vid: null };
      n.studio = studio;
      n.fitWait = 3;
    } else if (prop === 'blueprints') {
      const bp = buildBlueprints();
      const s2 = Math.sin(spot.heading), c2 = Math.cos(spot.heading);
      const lx = 1.15, lf = 0.05;
      bp.group.position.set(spot.x + lx * c2 + lf * s2, 0, spot.z + lx * s2 - lf * c2);
      bp.group.position.y = ground(bp.group.position.x, bp.group.position.z);
      bp.group.position.y += surface.lift(bp.group.position.x, bp.group.position.z, bp.group.position.y);
      bp.group.rotation.y = -spot.heading;
      bp.group.visible = false;
      root.add(bp.group);
      n.prop = { kind: 'blueprints', obj: bp, vid: null };
    } else if (vspec) {
      const pv = PROP_VEHICLE[prop];
      const lat = side * ((vspec.w || 2) / 2 + 1.25);
      const s2 = Math.sin(spot.heading), c2 = Math.cos(spot.heading);
      const vx = spot.x + lat * c2 - 0.6 * s2, vz = spot.z + lat * s2 + 0.6 * c2;
      const vid = V().spawn(pv.type, { x: vx, z: vz, heading: spot.heading }, { driver: 'none', color: pv.color });
      n.prop = { kind: prop, obj: null, vid: typeof vid === 'string' ? vid : null };
    }
    return true;
  }

  // ---------- שיחה ----------
  function setFocus(n, on) {
    n.focus = !!on;
    if (on) { n.lookPlayer = 1e9; }
    else { n.lookPlayer = LOOK_PLAYER_AFTER; }
  }
  function talk(n, on) {
    n.talking = !!on;
    n.anim.talk(!!on);
  }
  const director = createDirector({
    P, A, U, V, C, W, R, env,
    emit: (t, p) => ctx.emit(t, p),
    ensure(id, opts) {
      // opts.at = {x, z, heading} — איפה יוסף עומד (missions). הבית של הדמות רחוק ממנו (> NEAR_HOME) — הדמות
      // מוצבת 6–10 מ' מולו, על המדרכה, בלי רכב התפאורה (CH2-D01: מסגרת ריקה כשהדמות נוצרה 231 מ' / 1.45 ק"מ משם)
      const at = opts && opts.at && Number.isFinite(opts.at.x) && Number.isFinite(opts.at.z) ? opts.at : null;
      if (at) {
        const n0 = npcs.get(id);
        if (n0 && Math.hypot(n0.x - at.x, n0.z - at.z) > NEAR_HOME) despawn(id);
        if (!npcs.has(id)) {
          const home = homeOf(id, opts.poi);
          if (!home || Math.hypot(home.x - at.x, home.z - at.z) > NEAR_HOME) {
            const h = Number(at.heading) || 0;
            if (scene(id, { at: { x: at.x + Math.sin(h) * 8, z: at.z - Math.cos(h) * 8, face: at }, prop: null })) return npcs.get(id) || null;
          }
        }
      }
      if (!npcs.has(id) && !scene(id, opts && opts.poi ? { poi: opts.poi } : {})) {
        // אין מקום בסיפור — מול יוסף
        const p = P().position();
        if (!p || !Number.isFinite(p.x)) return null;
        const h = p.heading || 0;
        const x = p.x + Math.sin(h) * 2, z = p.z - Math.cos(h) * 2;
        if (!spawn(id, { x, z, heading: wrapAngle(h + Math.PI) })) return null;
      }
      return npcs.get(id) || null;
    },
    headOf, yosefHead, setFocus, talk,
    say(n, text, sec) { n.anim.say(text, sec); }, expect(n) { n.anim.expect(); }, listen(n, on) { n.anim.listen(on); },
    // מכשולים שהמצלמה לא עוברת דרכם: רכב התפאורה של הדמות
    avoid(n, out) {
      out.length = 0;
      const vid = n.prop && n.prop.vid;
      const v = vid && V().get(vid);
      if (v) { const sp = V().spec(v.type) || { len: 5, w: 2 }; out.push({ x: v.x, z: v.z, r: Math.max(sp.len || 5, sp.w || 2) / 2 + 0.3 }); }
      return out;
    },
    nameOf: (c) => names.get(c) || (looks[c] && looks[c].name) || c, // looks — גם דמויות של סיפורי צד, שנוספות אחרי הטעינה
  });

  // ---------- הבמה (w68-scene, missions/scenes.js) ----------
  // stage([ids]) → ידית לבמאי הסצנות: הדמויות "על הבמה" (פירוט מלא, פונות בדיוק אל מי שמסתכלים עליו, החבר לדרך לא מזיז אותן).
  // conversing() מחזיר את הדמות הראשונה — כך ש"שליטה נעולה" בסצנה נחשבת לגיטימית (player/rescue.js). הידית לא מקצה בקריאות של כל צעד.
  let onStage = null; // { ids, cam:{x,z,on} }
  const FREE_PTS = ringPts(0.28, 6);
  const stageHead = { x: 0, y: 0, z: 0 };
  // המדרכה המצוירת גבוהה מקרקע המשחק — הגבהים לבמאי הם מה שרואים
  const liftAt = (x, z) => { const c = C(); return (c && c.standLift && c.standLift(x, z)) || 0; };
  const drawLift = (x, y, z) => { const c = C(); return c && c.standLift && Math.abs(y - ground(x, z)) < 0.03 ? c.standLift(x, z) : 0; }; // כמה הציור גבוה ממיקום המשחק
  function unstage() {
    const s = onStage;
    onStage = null;
    if (s) for (const id of s.ids) { const n = npcs.get(id); if (n && n.staged) { n.staged = false; n.listen = false; if (n.lookPlayer <= 0) n.lookPlayer = LOOK_PLAYER_AFTER; } }
  }
  function stage(ids) {
    unstage();
    if (!Array.isArray(ids)) return null;
    const me = onStage = { ids: ids.slice(), cam: { x: 0, z: 0, on: false } };
    const adopt = (id) => {
      const n = npcs.get(id);
      if (!n) return false;
      n.staged = true; n.leave = null; n.lookPlayer = 0;
      // r8: ישב ברכב, ויוסף כבר בחוץ — הדמות יורדת אל ליד הדלת לפני הסצנה. קודם היא נשארה "עומדת" בתוך הרכב: זאב מסר את המפתחות
      // ונפרד מיוסף מתוך הטנדר, וראו רק דלת (m01 → m02)
      const r = n.rider, rv = r && r.phase !== 'walk' && r.phase !== 'out' && r.phase !== 'stood' ? r.vid : null;
      if (rv && (P().vehicle ? P().vehicle() : null) !== rv) {
        const v = V().get(rv), sp = v && V().spec(v.type), y = P().position();
        riders.drop(n); if (n.ride) n.ride.vid = null; n.follow = null; n.fstate = null; n.state = 'stand';
        if (v) {
          const s = Math.sin(v.heading), c = Math.cos(v.heading), w = ((sp && sp.w) || 1.9) / 2 + 0.75, l = ((sp && sp.len) || 4.6) / 2 + 0.8, L = [];
          for (const [a, b] of [[w, 0.4], [-w, 0.4], [w, -1.2], [-w, -1.2], [0, l], [0, -l]]) { const x = v.x + c * a + s * b, z = v.z + s * a - c * b; L.push({ x, z, d: Math.hypot(x - y.x, z - y.z), ok: spotFree(env, x, z, 0, FREE_PTS, 0.12) }); }
          L.sort((p, q) => (q.ok - p.ok) || p.d - q.d);
          place(n, { x: L[0].x, z: L[0].z, heading: Math.atan2(y.x - L[0].x, -(y.z - L[0].z)), state: 'stand' });
        }
      }
      if (!(n.ride && n.ride.vid)) { if (n.rider) riders.drop(n); n.follow = null; n.drive = null; n.walk = null; n.fstate = null; if (n.state !== 'sit') n.anim.set('stand'); }
      return true;
    };
    for (const id of me.ids) adopt(id);
    const st = {
      ok: () => onStage === me,
      adopt,
      // דמות שלא בסצנה אבל בסביבה: הבמאי מזיז אותה הצידה. מי שמשימה מוליכה (follow) או נוסע — לא
      join(id) { const n = npcs.get(id); if (!n || n.leave || n.follow || (n.rider && n.ride && n.ride.vid) || me.ids.includes(id)) return false; me.ids.push(id); return adopt(id); },
      // הראש (x,y,z), הקרקע (gy), הכיוון (h), הולך / יושב / ברכב. 'yosef' — יוסף
      into(id, o) {
        if (id === 'yosef') {
          yosefHead(stageHead);
          const p = P().positionInto ? P().positionInto(yPos) : P().position();
          const lf = drawLift(p.x, p.y, p.z); // המצלמה מביטה בראש המצויר — על מדרכה הוא 25 ס"מ מעל קרקע המשחק
          o.x = stageHead.x; o.y = stageHead.y + lf; o.z = stageHead.z; o.gy = p.y + lf; o.h = p.heading; o.walk = false; o.sit = false; o.ride = (P().vehicle && P().vehicle()) || null;
          return true;
        }
        const n = npcs.get(id);
        if (!n) return false;
        const lf = drawLift(n.x, n.y, n.z);
        o.x = n.x; o.y = eyeY(n) + lf; o.z = n.z; o.gy = n.y + lf; o.h = n.h; o.walk = !!n.walk; o.sit = n.state === 'sit'; o.ride = n.ride && n.ride.vid ? n.ride.vid : null;
        return true;
      },
      look(id, x, y, z) { const n = npcs.get(id); if (!n) return; y -= drawLift(n.x, n.y, n.z); n.lookPlayer = 0; if (!n.look3) n.look3 = { x, y, z }; n.look3.x = x; n.look3.y = y; n.look3.z = z; },
      listen(id, on) { const n = npcs.get(id); if (n && n.listen !== !!on) { n.listen = !!on; n.listenT = 0; } },
      place(id, x, z, h) { const n = npcs.get(id); if (!n) return false; place(n, { x, z, heading: h, state: n.state }); return true; },
      // יוצאת מהסצנה: הולכת ל-(x,z) ונעלמת כשלא רואים אותה
      leave(id, x, z) { const n = npcs.get(id); if (n) n.leave = { x, z, t: 0 }; },
      free: (x, z, margin = 0.15) => spotFree(env, x, z, 0, FREE_PTS, margin),
      open: (x, z, margin = 0.3) => spotFree(env, x, z, 0, CAM_PT, margin), // מקום למצלמה
      road: (x, z) => env.road(x, z),
      ground: (x, z) => ground(x, z) + liftAt(x, z),
      lift: liftAt,
      cam(x, z) { me.cam.x = x; me.cam.z = z; me.cam.on = true; },
      release() { if (onStage === me) unstage(); },
    };
    return st;
  }
  const CAM_PT = [0, 0];
  const stageId = () => (onStage ? onStage.ids[0] || null : null);
  // מי שיצא מהסצנה: אחרי רגע הולך משם, ונעלם רק כשלא רואים אותו
  function stepLeave(dt) {
    for (let i = arr.length - 1; i >= 0; i--) {
      const n = arr[i], l = n.leave;
      if (!l) continue;
      if (n.rider || n.follow || n.drive || n.staged || n.focus) { n.leave = null; continue; }
      const t0 = l.t;
      l.t += dt;
      if (t0 < 1.4 && l.t >= 1.4) { n.look3 = null; n.lookPlayer = 0; n.talking = false; n.walk = { x: l.x, z: l.z }; n.anim.set('walk'); n.anim.setWalk(WALK_SPEED); }
      if (l.t < 4) continue;
      const cam = R().camera ? R().camera() : null;
      let seen = n.visible;
      if (seen && cam) {
        const e = cam.matrixWorld.elements, dx = n.x - cam.position.x, dz = n.z - cam.position.z, L = Math.hypot(dx, dz), f = Math.hypot(e[8], e[10]) || 1;
        seen = L < 2 || -(dx * e[8] + dz * e[10]) / (L * f) > 0.62;
      }
      if (!seen || l.t > 90) despawn(n.id);
    }
  }

  // ---------- סימולציה ----------
  function viewDist(n) {
    const p = P().position();
    let d = p && Number.isFinite(p.x) ? Math.hypot(p.x - n.x, p.z - n.z) : 1e9;
    const cam = director.cam() || (P().cutNow && P().cutNow()); // גם מצלמה של קטע מצולם (player.cameraCut) רואה דמויות שלידה
    if (cam) d = Math.min(d, Math.hypot(cam.x - n.x, cam.z - n.z));
    if (onStage && onStage.cam.on) d = Math.min(d, Math.hypot(onStage.cam.x - n.x, onStage.cam.z - n.z));
    return d;
  }

  // pose של נוסע במערכת המקומית של הרכב: המיקום בעולם (לנראות ולמבט) לפי מצב הסימולציה; הציור — לפי object3d
  function applyLocal(n, q) {
    const Va = V();
    const v = Va.getInto ? Va.getInto(q.vid, carTmp) : Va.get(q.vid);
    if (!v) return false;
    const rd = n.ride || (n.ride = { vid: null, lx: 0, ly: 0, lz: 0, lh: 0, belt: false });
    rd.vid = q.vid; rd.lx = q.lx; rd.ly = q.ly; rd.lz = q.lz; rd.lh = q.lh || 0; rd.belt = !!q.belt;
    const s = Math.sin(v.heading), c = Math.cos(v.heading);
    n.x = v.x + q.lx * c - q.lz * s; n.z = v.z + q.lx * s + q.lz * c;
    n.y = (Number.isFinite(v.y) ? v.y : ground(v.x, v.z)) + q.ly;
    n.h = wrapAngle(v.heading + rd.lh);
    n.walk = null; n.turnTo = null;
    // q.stand — עומד על סיפון של סירה (systems/fishing/sea); אחרת יושב
    const st = q.stand ? 'stand' : 'sit';
    if (n.state !== st) n.state = st;
    n.anim.set(st); if (st === 'sit' && n.anim.setLegs) n.anim.setLegs(q.legs);
    n.fstate = st;
    return true;
  }
  // הרכב של השחקן עוצר (או כבר עומד) בדיוק במקום של דמות: היא זזה הצידה, ולא עומדת בתוך מכסה המנוע לאורך כל השיחה
  const myCar = { on: false, x: 0, z: 0, h: 0, hl: 0, hw: 0, v: 0 }, carInfo = {};
  function readCar() {
    myCar.on = false;
    const Pl = P(), Va = V(), vid = (Pl.vehicle && Pl.vehicle()) || (Pl.lastVehicle && Pl.lastVehicle());
    if (!vid) return;
    const v = Va.getInto ? Va.getInto(vid, carInfo) : Va.get(vid), sp = v && Va.spec ? Va.spec(v.type) : null;
    if (!sp || sp.kind === 'boat') return;
    myCar.on = true; myCar.x = v.x; myCar.z = v.z; myCar.h = v.heading; myCar.hl = (sp.len || 4.6) / 2 + 0.3; myCar.hw = (sp.w || 1.9) / 2 + 0.3; myCar.v = Number(v.speed) || 0;
  }
  function sidestep(n, dt) {
    const dx = n.x - myCar.x, dz = n.z - myCar.z;
    if (dx * dx + dz * dz > 144) { n.aside = 0; n.asideHit = false; return; }
    const s = Math.sin(myCar.h), c = Math.cos(myCar.h), lx = dx * c + dz * s, lz = -dx * s + dz * c; // ימינה, אחורה
    const front = myCar.hl + clamp(myCar.v, 0, 8) * 0.45, back = myCar.hl + clamp(-myCar.v, 0, 8) * 0.45;
    if (Math.abs(lx) > myCar.hw + (n.aside ? 0.35 : 0) || lz < -front || lz > back) { if (n.aside) { n.aside = 0; n.asideHit = false; n.anim.set('stand'); } return; }
    if (!n.aside) n.aside = lx < 0 ? -1 : 1;
    let nx = n.x + c * n.aside * 3.2 * dt, nz = n.z + s * n.aside * 3.2 * dt;
    if (!spotFree(env, nx, nz, n.h, [0, 0.3], 0.12)) { if (n.asideHit) return; n.asideHit = true; n.aside = -n.aside; return; } // קיר — מהצד השני; משני הצדדים — נשארת
    n.walk = null; n.x = nx; n.z = nz; n.y = ground(nx, nz);
    n.anim.set('walk'); n.anim.setWalk(2.2);
  }
  function stepNpc(n, dt) {
    n.px = n.x; n.pz = n.z; n.py = n.y; n.ph = n.h;
    const wasRide = !!(n.ride && n.ride.vid);
    let local = false;
    // נוסע (riders.js): הולך אל הרכב, נכנס, יושב, יוצא — קוד אחד לכולם
    if (n.rider) {
      const q = riders.step(n, dt, n.rq || (n.rq = {}));
      if (q && q.vid) local = applyLocal(n, q);
      else if (q && Number.isFinite(q.x) && Number.isFinite(q.z)) {
        n.walk = null; n.turnTo = null; n.drive = null;
        n.x = q.x; n.z = q.z; n.h = wrapAngle(Number(q.heading) || 0);
        n.y = Number.isFinite(q.y) ? q.y : ground(q.x, q.z);
        const s = q.state === 'sit' || q.state === 'walk' ? q.state : 'stand';
        n.state = s === 'sit' ? 'sit' : 'stand';
        n.anim.set(s);
        if (s === 'walk') n.anim.setWalk(q.speed || WALK_SPEED);
        n.fstate = s;
      }
    }
    if (!local && n.ride) n.ride.vid = null;
    // ברכב: ידיים על הירכיים וגב למשענת (גם בכניסה וביציאה); החגורה — רק כשיושבים
    const inCar = (local && n.state === 'sit') || !!(n.rider && n.rider.phase !== 'walk' && n.rider.phase !== 'out' && n.rider.phase !== 'leave' && n.rider.phase !== 'stood');
    const low = inCar && n.rider && n.rider.seat ? n.rider.seat.low || null : null;
    if (n.anim.setSeat && (inCar !== !!n.carSeat || low !== (n.lowSeat || null))) { n.carSeat = inCar; n.lowSeat = low; n.anim.setSeat(inCar ? 'car' : 'chair', low); }
    if (wasRide !== local) { n.px = n.x; n.pz = n.z; n.py = n.y; n.ph = n.h; }
    // הליכה מכוונת (החבר שהולך אחרי יוסף): אל נקודה או בכיוון, במהירות נתונה; נחסם — עוצרים
    n.driving = false;
    if (n.drive && !n.rider && !n.follow) {
      const dv = n.drive;
      n.drive = null;
      n.driving = true;
      let want, d = 1;
      if (dv.dir !== null && dv.dir !== undefined) want = dv.dir;
      else { const dx = dv.x - n.x, dz = dv.z - n.z; d = Math.hypot(dx, dz); want = headingOf(dx, dz); }
      if (d < 0.1) { n.anim.set('stand'); n.driveOk = true; }
      else {
        const rel = wrapAngle(want - n.h);
        n.h = wrapAngle(n.h + clamp(rel, -TURN_RATE * 2 * dt, TURN_RATE * 2 * dt));
        const sp = dv.speed * clamp(Math.cos(rel) * 1.3, 0.15, 1) * clamp(d / 0.5 + 0.2, 0, 1);
        const nx = n.x + Math.sin(n.h) * sp * dt, nz = n.z - Math.cos(n.h) * sp * dt;
        if (spotFree(env, nx, nz, n.h, [0, 0.3], 0.12)) { n.x = nx; n.z = nz; n.y = ground(nx, nz); n.driveOk = true; }
        else { n.driveOk = false; n.blockT = (n.blockT || 0) + dt; }
        n.walk = null; n.turnTo = null;
        if (n.state === 'sit') n.state = 'stand';
        n.anim.set('walk'); n.anim.setWalk(Math.max(0.6, sp));
      }
    }
    // מעקב (follow): מי שקרא קובע כל צעד את המקום, הכיוון והמצב — למשל נוסע שהולך אל הרכב ויושב בו
    if (n.follow && !n.rider) {
      let q = null;
      try { q = n.follow(); } catch { q = null; }
      if (q && q.vid) { applyLocal(n, q); if (q.legs && n.anim.setSeat) { n.carSeat = true; n.anim.setSeat('car'); } } // r5-air-shop: נוסע בכלי טיס
      else if (q && Number.isFinite(q.x) && Number.isFinite(q.z)) {
        n.walk = null; n.turnTo = null;
        n.x = q.x; n.z = q.z; n.h = wrapAngle(Number(q.heading) || 0);
        n.y = Number.isFinite(q.y) ? q.y : ground(q.x, q.z);
        const s = q.state === 'sit' || q.state === 'walk' ? q.state : 'stand';
        n.state = s === 'sit' ? 'sit' : 'stand';
        n.anim.set(s);
        if (s === 'walk') n.anim.setWalk(q.speed || WALK_SPEED);
        n.fstate = s;
      }
    }
    if (myCar.on && !n.rider && !n.follow && !n.driving && !n.staged && n.state !== 'sit' && Math.abs(n.y - ground(n.x, n.z)) < 0.6) sidestep(n, dt);
    // הליכה קצרה
    if (n.walk) {
      const dx = n.walk.x - n.x, dz = n.walk.z - n.z, d = Math.hypot(dx, dz);
      if (d < 0.12) { n.walk = null; n.anim.set('stand'); }
      else {
        const want = headingOf(dx, dz), rel = wrapAngle(want - n.h);
        const rot = clamp(rel, -TURN_RATE * dt, TURN_RATE * dt);
        n.h = wrapAngle(n.h + rot);
        const sp = (n.walk.speed || WALK_SPEED) * clamp(Math.cos(rel) * 1.2, 0, 1) * clamp(d / 0.6 + 0.3, 0, 1);
        const nx = n.x + Math.sin(n.h) * sp * dt, nz = n.z - Math.cos(n.h) * sp * dt;
        if (spotFree(env, nx, nz, n.h, [0, 0.3], 0.15)) { n.x = nx; n.z = nz; n.y = ground(nx, nz); }
        else { n.walk = null; n.anim.set('stand'); }
      }
    }
    // מבט
    let tx = 0, ty = 0, tz = 0, has = false;
    if (n.lookPlayer > 0) {
      n.lookPlayer -= dt;
      yosefHead(B);
      const d = Math.hypot(B.x - n.x, B.z - n.z);
      if (n.focus || d < 7) { tx = B.x; ty = B.y; tz = B.z; has = true; }
    }
    if (!has && n.look3) { tx = n.look3.x; ty = n.look3.y; tz = n.look3.z; has = true; }
    let yaw = 0, pitch = 0;
    if (has) {
      const dx = tx - n.x, dz = tz - n.z, hd = Math.hypot(dx, dz);
      if (hd > 0.05) {
        const want = headingOf(dx, dz);
        const rel = wrapAngle(want - n.h);
        const lim = n.staged ? 0.16 : n.focus ? TURN_LIMIT_TALK : TURN_LIMIT;
        if (n.state !== 'sit' && !n.walk && !n.follow && !n.rider && !n.drive && Math.abs(rel) > lim) n.turnTo = want;
        yaw = -clamp(rel, -1.1, 1.1); // anim: חיובי = שמאלה
        pitch = clamp(Math.atan2(ty - eyeY(n), hd), -0.5, 0.5);
      }
    }
    // הנהונים כשמקשיבים ליוסף
    if (n.listen) {
      n.listenT += dt;
      const q = (n.listenT - 0.7) % 1.45;
      if (n.listenT > 0.7 && q < 0.5) pitch -= 0.075 * Math.sin((Math.PI * q) / 0.5);
    }
    n.anim.setLook(yaw, pitch);
    // סיבוב הגוף אל המטרה (חלק: מאיץ ומאט)
    if (n.turnTo !== null && !n.walk && !n.follow && !n.rider) {
      const dh = wrapAngle(n.turnTo - n.h);
      const ad = Math.abs(dh);
      if (ad < 0.01) { n.h = n.turnTo; n.turnTo = null; }
      else {
        const sp = TURN_RATE * clamp(ad / 0.6, 0.25, 1) * dt;
        n.h = wrapAngle(n.h + Math.sign(dh) * Math.min(ad, sp));
      }
    }
    // נראות ו-LOD
    const d = viewDist(n);
    const vr = n.ride && n.ride.vid ? VIS_RIDE : VIS_R;
    n.visible = n.visible ? d < vr + VIS_H : d < vr;
    // על הבמה: פירוט מלא; יותר משלוש דמויות — רק למי שמדבר או קרוב למצלמה (מחשב חלש)
    if (n.focus || (n.staged && (!onStage || onStage.ids.length <= 3 || n.talking || d < 2.6))) n.lod = 0;
    else if (n.staged) n.lod = 1;
    else if (n.ride && n.ride.vid) {
      // יושב ברכב: הפירוט המלא רק כשהמצלמה ממש לידו (מבט מבפנים); מבחוץ, דרך החלון — LOD1 (‎~‎14 קריאות ו-‎76k משולשים פחות)
      const cam = R().camera ? R().camera() : null;
      const cd = cam ? Math.hypot(cam.position.x - n.x, cam.position.y - n.y - 1, cam.position.z - n.z) : d;
      n.lod = n.lod === 0 ? (cd > RIDE_LOD_R + 0.5 ? 1 : 0) : (cd < RIDE_LOD_R ? 0 : 1);
    } else n.lod = n.lod === 0 ? (d > LOD_R + LOD_H ? 1 : 0) : (d < LOD_R ? 0 : 1);
    // בתוך רכב — בלי צל (הוא ממילא בצל של הגג; חוסך את מעבר הצל)
    const rideNow = !!(n.ride && n.ride.vid);
    if (rideNow !== !!n.noShadow) { n.noShadow = rideNow; n.group.traverse((o) => { if (o.isMesh) { if (o.userData.cs0 === undefined) o.userData.cs0 = o.castShadow; o.castShadow = rideNow ? false : o.userData.cs0; } }); }
    n.anim.place(n.x, n.z, n.h, dt);
    if (n.visible) n.anim.update(dt);
  }

  // ---------- חגורת הבטיחות (רק מי שיושב ברכב): רצועה אלכסונית מהכתף שבצד הדלת אל המותן, ורצועת מותניים ----------
  let beltGeo = null, beltMat = null;
  function makeBelt(n) {
    if (!beltGeo) { beltGeo = new THREE.BoxGeometry(1, 1, 1); beltMat = new THREE.MeshStandardMaterial({ color: 0x202226, roughness: 0.85, metalness: 0 }); }
    const k = (n.height || 1.78) / 1.78;
    const side = n.rider && n.rider.seat && n.rider.seat.x < 0 ? -1 : 1;
    const belly = (n.look && n.look.build && n.look.build.belly) || 0;
    const g = new THREE.Group();
    g.name = 'npc-belt';
    const strap = (a, b, w) => {
      const m = new THREE.Mesh(beltGeo, beltMat);
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz);
      m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(dx / len, dy / len, dz / len));
      m.scale.set(w, 0.008, len);
      m.castShadow = false; m.receiveShadow = false;
      g.add(m);
    };
    const fz = -0.085 - belly * 0.1;
    strap([side * 0.16, 1.0, -0.06], [-side * 0.13, 0.6, fz], 0.05);
    strap([-side * 0.17, 0.585, fz + 0.01], [side * 0.17, 0.585, fz + 0.01], 0.05);
    g.scale.setScalar(k);
    g.visible = false;
    n.group.add(g);
    return g;
  }

  // ---------- ציור ----------
  // המדרכה, הכביש והרחבה מצוירים מעל קרקע המשחק (city.standLift, דרך surface.js) — רק הציור מורם; המיקום ב-API לא משתנה
  const surface = createSurface(ctx);
  function standLift(n) {
    if (n.studio) return n.liftT || 0; // האולפן: הבמה כולה הורמה (scene)
    const cty = ctx.api('city'), rev = cty && cty.surfaceRev ? cty.surfaceRev() : 0;
    if (n.lx == null || n.upRev !== rev || Math.abs(n.x - n.lx) > 0.2 || Math.abs(n.z - n.lz) > 0.2 || Math.abs(n.y - n.ly) > 0.03) {
      const first = n.lx == null || Math.abs(n.x - n.lx) + Math.abs(n.z - n.lz) > 3, was = n.upT, ly = n.ly;
      n.lx = n.x; n.lz = n.z; n.ly = n.y; n.upRev = rev;
      n.upT = surface.lift(n.x, n.z, n.y);
      if (first) n.up = n.upT;
      else if (!was !== !n.upT && Math.abs(ly - n.y) < 0.4) n.up += ly - n.y; // הועמדה על המשטח המצויר עצמו והתחילה ללכת — בלי קפיצה
    }
    n.up += (n.upT - n.up) * 0.2;
    return n.up;
  }
  function drawNpc(n, alpha) {
    const g = n.group;
    if (g.visible !== n.visible) {
      g.visible = n.visible;
      if (n.prop && n.prop.obj) n.prop.obj.group.visible = n.visible;
    }
    if (!n.visible) return;
    if (n.lodShown !== n.lod) { n.b.setLod(n.lod); n.lodShown = n.lod; }
    const rd = n.ride;
    const o = rd && rd.vid ? V().object3d(rd.vid) : null;
    if (o) {
      // יושב ברכב: צמוד למושב לפי האובייקט המצויר של הרכב (כמו יוסף — player/index.js placeCharacter), כולל נטייה
      o.updateMatrixWorld();
      tmpV.set(rd.lx, rd.ly, rd.lz).applyMatrix4(o.matrixWorld);
      g.position.copy(tmpV);
      o.getWorldQuaternion(tmpQ);
      g.quaternion.copy(tmpQ).multiply(tmpQ2.setFromAxisAngle(AXY, -rd.lh));
    } else {
      g.position.set(lerp(n.px, n.x, alpha), lerp(n.py, n.y, alpha) + standLift(n), lerp(n.pz, n.z, alpha));
      g.rotation.set(0, -angleLerp(n.ph, n.h, alpha), 0);
    }
    const c = g.userData.contact || (g.userData.contact = { k: 1, y: 0 }); // צל המגע — render/contact.js
    c.k = o ? 0 : 1; c.y = g.position.y;
    if (!n.shadeOff && n.b.setShade) { n.shadeOff = true; n.b.setShade(0); }
    const belt = !!(o && rd.belt);
    if (belt && !n.belt) n.belt = makeBelt(n);
    if (n.belt && n.belt.visible !== belt) n.belt.visible = belt;
    if (o) n.anim.apply(); else n.anim.apply(g.position.x, g.position.z, -g.rotation.y);
    const st = n.studio;
    if (st) {
      st.setOnAir(n.talking);
      // הכיסא והמיקרופון לפי הראש והאגן האמיתיים (פעם אחת, אחרי שהתנוחה התייצבה)
      if (n.fitWait > 0 && --n.fitWait === 0) {
        const bones = n.b.bones || {};
        g.updateMatrixWorld(true);
        st.group.updateMatrixWorld(true);
        const hb = bones.head, hip = bones.hips;
        const hd = hb ? st.group.worldToLocal(hb.getWorldPosition(tmpV)) : null;
        const hp = hip ? st.group.worldToLocal(hip.getWorldPosition(tmpH)) : null;
        if (hd) hd.y += 0.03 * (n.height / 1.78); // מהמפרק אל גובה הפה
        st.fit(hd, hp);
      }
    }
  }

  // ---------- api ----------
  const api = {
    spawn: (id, pose) => spawn(id, pose || {}),
    despawn,
    scene: (id, opts) => scene(id, opts || {}),
    // text, sec — השורה שנאמרת: הפה והידיים לפי המילים (בלי — תנועת דיבור כללית)
    talk(id, on, text, sec) {
      const n = npcs.get(id);
      if (!n) return false;
      talk(n, on);
      if (on && text && n.anim.say) n.anim.say(text, sec);
      return true;
    },
    lookAt(id, x, y, z) {
      const n = npcs.get(id);
      if (!n) return false;
      if (n.staged) return true; // על הבמה — רק הבמאי קובע לאן מסתכלים
      if (x === null || x === undefined || !Number.isFinite(x)) { n.look3 = null; n.lookPlayer = n.focus ? n.lookPlayer : 0; return true; }
      if (!Number.isFinite(z)) return false;
      n.look3 = { x, y: Number.isFinite(y) ? y : ground(x, z) + 1.6, z };
      n.lookPlayer = n.focus ? n.lookPlayer : 0;
      return true;
    },
    // נפנוף ביד (עומדים בלבד)
    wave(id, on) {
      const n = npcs.get(id);
      if (!n || !n.anim.wave) return false;
      n.anim.wave(on);
      return true;
    },
    // מחווה בשם ל-sec שניות (gestures.js): brace · watch · thanks · nod · shake · shrug · think · count · open · beckon · give · take ·
    // lift · work · connect. null — מפסיקים. שם או דמות לא מוכרים — false
    gesture(id, kind, sec) {
      const n = npcs.get(id);
      if (!n || !n.anim.gesture) return false;
      return n.anim.gesture(kind, sec) !== false;
    },
    /** ניצוח על מקהלה: beat — הפעימה עכשיו, big — גודל התנועה 0..1, n — פעימות בתיבה (3 / 4). לקרוא בכל צעד; null — מפסיק */
    conduct(id, beat, big = 0.5, n = 4) {
      const q = npcs.get(id);
      if (!q || !q.anim.gesture) return false;
      if (beat == null) return q.anim.gesture(null);
      CONDUCT.b = beat; CONDUCT.big = big; CONDUCT.n = n;
      return q.anim.gesture('conduct', 1);
    },
    // חפץ ביד ימין (Object3D): נתלה בנקודת האחיזה של כף היד — ציר Y לאורך האצבעות (‎-Y אל הקצות), ‎-X אל כף היד. המיקום והסיבוב
    // של החפץ עצמו נשמרים (יחסית לנקודה). null — מורידים. הגאומטריה והחומרים נשארים של מי שהעביר (לא משחררים אותם)
    hold(id, obj) {
      const n = npcs.get(id);
      if (!n || (obj && !obj.isObject3D)) return false;
      const hand = n.b.bones && n.b.bones.handR;
      if (!hand) return false;
      dropHeld(n);
      if (obj) {
        if (!n.grip) { n.grip = new THREE.Group(); n.grip.name = 'npc-grip'; n.grip.position.set(-0.024, -0.082, 0); hand.add(n.grip); }
        n.grip.add(obj); n.held = obj;
      }
      n.anim.hold(!!obj);
      return true;
    },
    // חפץ על הראש (קסדה, כובע): מצויר בלבד, של מי שהעביר. null — מורידים
    wear(id, obj) {
      const n = npcs.get(id), head = n && n.b.bones && n.b.bones.head;
      if (!head) return false;
      if (n.worn) { n.worn.removeFromParent(); n.worn = null; }
      if (obj) { head.add(obj); n.worn = obj; }
      return true;
    },
    // follow(id, fn) — fn() → {x, y?, z, heading, state:'stand'|'walk'|'sit', speed?} בכל צעד; null — מפסיקים
    follow(id, fn) {
      const n = npcs.get(id);
      if (!n) return false;
      n.leave = null;
      n.follow = typeof fn === 'function' ? fn : null;
      if (!n.follow) { n.fstate = null; n.anim.set(n.state); }
      return true;
    },
    // ---- נוסעים ברכב (riders.js) — קוד אחד למונית, לאמבולנס, לסיפור ולמשימות הצד ----
    // board(id, {vid, seat?:'front'|'rear'|id, speed?, hurt?, kid?, instant?, priority?}) → מזהה המושב או null.
    // הדמות הולכת אל הדלת, הדלת נפתחת, נכנסת ויושבת (חגורה), וזזה עם הרכב. החבר לדרך מפנה מקום (עובר אחורה / יוצא)
    board(id, opts) {
      const n = npcs.get(id);
      if (!n || !opts) return null;
      n.follow = null; n.walk = null; n.drive = null; n.leave = null;
      return riders.board(n, opts, bump);
    },
    // alight(id, {out?:{x,z}, leaveH?, stay?, despawn?}) — יוצאת בדלת, צעד אל המדרכה, והולכת לדרכה (ונעלמת רחוק — despawn ברירת מחדל)
    alight(id, opts) {
      const n = npcs.get(id);
      return n ? riders.alight(n, opts || {}) : false;
    },
    // {vid, seat, phase:'walk'|'enter'|'in'|'swap'|'exit'|'out'|'stood'|'leave'} | null
    riding(id) { const n = npcs.get(id); return n ? riders.info(n) : null; },
    unride(id) { const n = npcs.get(id); if (!n || !n.rider) return false; riders.drop(n); return true; },
    seats: (vid) => riders.seatsInfo(vid),
    point(id, on) { const n = npcs.get(id); if (!n || !n.anim.point) return false; n.anim.point(on); return true; },
    companion: (cmd) => comp.api(cmd),
    // המראה של דמות סיפור (npc_looks.json) — לנוסע שהוא דמות מוכרת (שמואל בצעד deliver)
    lookOf: (id) => looks[id] || null,
    // דמויות הסיפור שעוד מעט יופיעו — נבנות מראש, אחת בכל פריים (missions/engine.js בתחילת משימה)
    prefetch(ids) { for (const id of ids || []) if (looks[id] && !npcs.has(id)) prebuildNpc(looks[id]); return true; },
    walkTo(id, x, z, speed) {
      const n = npcs.get(id);
      if (!n || n.state === 'sit' || !Number.isFinite(x) || !Number.isFinite(z)) return false;
      if (Math.hypot(x - n.x, z - n.z) > 60) return false;
      const v = Number.isFinite(speed) ? clamp(speed, 0.6, 2.4) : WALK_SPEED;
      n.walk = { x, z, speed: v };
      n.leave = null;
      n.turnTo = null;
      n.anim.set('walk');
      n.anim.setWalk(v);
      return true;
    },
    // lines: [{id, char, text, ms?}] · opts: {poi?, side?, place?} → {id, done}. converse(null) — ביטול
    converse(id, lines, opts) {
      if (id === null || id === undefined) { director.cancel(); unstage(); return null; } // scenes.js רואה שהבמה נלקחה ומסיים
      if (!looks[id]) return null;
      return director.start(id, lines, opts || {});
    },
    conversing: () => director.active() || stageId(),
    stage,
    list: () => arr.map((n) => n.id),
    get(id) {
      const n = npcs.get(id);
      if (!n) return null;
      return {
        id, x: r3(n.x), y: r3(n.y), z: r3(n.z), heading: r3(n.h), state: n.walk || (n.driving && n.driveOk) ? 'walk' : (n.follow || n.rider) && n.fstate ? n.fstate : n.state, talking: n.talking,
        ride: n.ride && n.ride.vid ? n.ride.vid : null, rider: riders.info(n), belt: !!(n.belt && n.belt.visible), pointing: n.anim.pointing ? n.anim.pointing() : false,
        waving: n.anim.waving ? n.anim.waving() : false, gesture: n.anim.gesturing ? n.anim.gesturing() : null,
        lod: n.lod, visible: n.visible, triangles: (n.b.triangles || []).slice(), prop: n.prop ? n.prop.kind : null,
        vid: n.prop ? n.prop.vid : null, poi: n.sceneInfo ? n.sceneInfo.poi : null, onAir: n.studio ? n.studio.onAir() : null,
      };
    },
  };

  const reAdd = (e) => { if (e && e.id === 'render') R().add(root); };
  const onVoiceEnd = (e) => { director.onVoiceEnd(e); comp.onVoiceEnd(e); };
  // הפה של כל דמות שמדברת עכשיו — לפי הטקסט והמשך האמיתי של השורה (גם הקלטה)
  const lipSync = (e) => { const n = e && npcs.get(e.who); if (n && n.talking) n.anim.say(e.text || '', Number(e.duration) || 0); };
  const onVoiceStart = (e) => { director.onVoiceStart(e); comp.onVoiceStart(e); lipSync(e); };
  const onMStart = (e) => comp.onMission('started', e), onMDone = (e) => comp.onMission('completed', e), onMFail = (e) => comp.onMission('failed', e);

  return {
    async init() {
      const [lk, ch] = await Promise.all([ctx.data.json('story/npc_looks.json'), ctx.data.json('story/characters.json')]);
      if (!lk || !lk.characters) throw new Error('חסר data/story/npc_looks.json');
      looks = lk.characters;
      for (const c of (ch && ch.characters) || []) names.set(c.id, c.short || c.name || c.id);
      for (const [id, l] of Object.entries(looks)) if (!names.has(id)) names.set(id, l.name || id);
      R().add(root);
      ctx.on('core:system-fallback', reAdd);
      ctx.on('audio:voice-end', onVoiceEnd);
      ctx.on('audio:voice-start', onVoiceStart);
      ctx.on('mission:started', onMStart); ctx.on('mission:completed', onMDone); ctx.on('mission:failed', onMFail);
      await comp.init();
      if (!(ctx.sync ?? ctx.test) && ctx.defer) ctx.defer(() => { if (!bgrid) buildGrid(); }, { key: 'npc-grid', maxWaitMs: 8000 }); // קודם: בתוך הפריים של השיחה הראשונה
      // r6-cpu (בקשת r6-flow): דמות LOD0 אחת מתחת לעיר (מחוץ לכל חרוט ראייה — לא מצוירת), כדי שהקומפילציה מראש של
      // render (renderer.compile — רק עצמים "נראים") תכיר את התוכניות של הדמויות, בלי עצירה בהופעה הראשונה במשימה.
      // מוסרת בצעד הראשון אחרי הטעינה
      try {
        warm = buildNpc({}, { lods: [0], ...(await takePrebuilt('npc.all#warm')) }); // הרשת והפנים — מה-Worker (core/main.js)
        warm.root.position.set(0, -500, 0);
        warm.root.frustumCulled = true;
        root.add(warm.root);
      } catch { warm = null; }
    },
    update(dt) {
      if (warm) { const w = warm; warm = null; root.remove(w.root); if (w.dispose) { try { w.dispose(); } catch { /* */ } } }
      try { comp.update(dt); } catch (e) { if (!comp.err) { comp.err = true; console.warn('companion', e); } }
      if (arr.length) readCar();
      for (let i = 0; i < arr.length; i++) stepNpc(arr[i], dt);
      riders.flushDoors();
      stepLeave(dt);
      director.update(dt);
    },
    frame(alpha) {
      const a = Number.isFinite(alpha) ? alpha : 1;
      // אור מילוי: יום — מעט, דמדומים ולילה — יותר; בשיחה — עוד קצת
      const tod = ctx.clock && Number.isFinite(ctx.clock.tod) ? ctx.clock.tod : 12;
      const dark = tod < 6.5 ? 1 : tod < 8 ? (8 - tod) / 1.5 : tod < 17.5 ? 0 : tod < 20 ? (tod - 17.5) / 2.5 : 1;
      setNpcFill(0.025 + 0.055 * dark + (director.active() || onStage ? 0.02 + 0.04 * dark : 0));
      for (let i = 0; i < arr.length; i++) drawNpc(arr[i], a);
    },
    save: () => ({ companion: comp.save() }),
    load(s) { if (s && s.companion) comp.load(s.companion); },
    snapshot() {
      const out = { conversing: director.active(), convo: director.state(), count: arr.length, npcs: {}, companion: comp.api() };
      for (const n of arr) {
        const a = n.anim.snapshot ? n.anim.snapshot() : null;
        out.npcs[n.id] = {
          x: r3(n.x), y: r3(n.y), z: r3(n.z), h: r3(n.h), state: n.walk ? 'walk' : n.state, talking: n.talking, lod: n.lod, visible: n.visible, ride: n.ride && n.ride.vid ? n.ride.vid : null, rider: riders.info(n),
          tris: (n.b.triangles || [])[0] || 0, prop: n.prop ? n.prop.kind : null, t: a ? a.t : null,
        };
      }
      return out;
    },
    dispose() {
      director.cancel();
      for (const id of arr.map((n) => n.id)) despawn(id);
      ctx.off && ctx.off('core:system-fallback', reAdd);
      ctx.off && ctx.off('audio:voice-end', onVoiceEnd);
      ctx.off && ctx.off('audio:voice-start', onVoiceStart);
      if (ctx.off) { ctx.off('mission:started', onMStart); ctx.off('mission:completed', onMDone); ctx.off('mission:failed', onMFail); }
      R().remove(root);
    },
    api,
  };
}
