// דמויות הסיפור פנים אל פנים (npc): זאב, מרדכי באולפן, שוקי, שמואל ליד האמבולנס, שבתאי, גדעון, קפטן נחום, רס"ר אלון,
// ראש העיר ויוני. המראה — data/story/npc_looks.json (build.js), התנועה — anim.js, התפאורה והמקום — scene.js,
// השיחה הקולנועית — converse.js.
// הסימולציה (update) דטרמיניסטית: מיקום, סיבוב, הליכה, מבט, נראות ו-LOD (לפי מרחק מהשחקן / מהמצלמה של השיחה).
// frame — רק אינטרפולציה וציור (בלי הקצאות). כל האובייקטים בקבוצה אחת דרך render.add.
// api: spawn · despawn · scene · talk · lookAt · walkTo · converse · conversing · list · get
import * as THREE from 'three';
import { clamp, lerp, wrapAngle, angleLerp, headingOf } from '../../../core/util.js';
import { buildNpc, setNpcFill } from './build.js';
import { createNpcAnim } from './anim.js';
import { findSpot, spotFree, ringPts, buildStudio, buildBlueprints } from './scene.js';
import { createDirector } from './converse.js';

const VIS_R = 60, VIS_H = 4; // נראות (מטרים) + היסטרזיס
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
  const B = { x: 0, y: 0, z: 0 };

  const R = () => ctx.api('render');
  const W = () => ctx.api('world');
  const C = () => ctx.api('city');
  const P = () => ctx.api('player');
  const A = () => ctx.api('audio');
  const U = () => ctx.api('ui');
  const V = () => ctx.api('vehicles');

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
    return n.y + (n.state === 'sit' ? (e - 0.455) * k : e * k);
  }
  function headOf(n, out) {
    out.x = n.x + Math.sin(n.h) * 0.06; out.z = n.z - Math.cos(n.h) * 0.06; out.y = eyeY(n);
    return out;
  }
  // הראש של יוסף: ברגל — מעל המיקום; ברכב — מושב הנהג (שמאל־קדימה)
  function yosefHead(out) {
    const p = P().position();
    if (!p || !Number.isFinite(p.x)) { out.x = 2000; out.y = 1.6; out.z = 2000; return out; }
    const vid = P().vehicle && P().vehicle();
    const v = vid && V().get(vid);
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

  // ---------- יצירה, הצבה, ניקוי ----------
  function place(n, pose) {
    n.x = n.px = pose.x; n.z = n.pz = pose.z;
    n.h = n.ph = wrapAngle(Number(pose.heading) || 0);
    n.y = n.py = Number.isFinite(pose.y) ? pose.y : ground(pose.x, pose.z);
    n.walk = null; n.turnTo = null;
    const st = pose.state === 'sit' ? 'sit' : 'stand';
    if (st !== n.state) { n.state = st; n.anim.set(st); }
  }

  // pose.look — מראה חד־פעמי לדמות שאינה ב-npc_looks.json (נוסעי המונית — missions/jobs/taxi.js)
  function spawn(id, pose = {}) {
    const look = looks[id] || (pose.look && typeof pose.look === 'object' ? pose.look : null);
    if (!look || !Number.isFinite(pose.x) || !Number.isFinite(pose.z)) return false;
    let n = npcs.get(id);
    if (n) { place(n, pose); return true; }
    const b = buildNpc(look);
    const an = look.anim || {};
    const anim = createNpcAnim(b, { seed: hashId(id), posture: an.posture || 0, energy: an.energy ?? 0.5, gesture: an.gesture || 'calm' });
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
      studio.group.position.set(spot.x, gy, spot.z);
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
    // מכשולים שהמצלמה לא עוברת דרכם: רכב התפאורה של הדמות
    avoid(n, out) {
      out.length = 0;
      const vid = n.prop && n.prop.vid;
      const v = vid && V().get(vid);
      if (v) { const sp = V().spec(v.type) || { len: 5, w: 2 }; out.push({ x: v.x, z: v.z, r: Math.max(sp.len || 5, sp.w || 2) / 2 + 0.3 }); }
      return out;
    },
    nameOf: (c) => names.get(c) || c,
  });

  // ---------- סימולציה ----------
  function viewDist(n) {
    const p = P().position();
    let d = p && Number.isFinite(p.x) ? Math.hypot(p.x - n.x, p.z - n.z) : 1e9;
    const cam = director.cam();
    if (cam) d = Math.min(d, Math.hypot(cam.x - n.x, cam.z - n.z));
    return d;
  }

  function stepNpc(n, dt) {
    n.px = n.x; n.pz = n.z; n.py = n.y; n.ph = n.h;
    // מעקב (follow): מי שקרא קובע כל צעד את המקום, הכיוון והמצב — למשל נוסע שהולך אל הרכב ויושב בו
    if (n.follow) {
      let q = null;
      try { q = n.follow(); } catch { q = null; }
      if (q && Number.isFinite(q.x) && Number.isFinite(q.z)) {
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
    // הליכה קצרה
    if (n.walk) {
      const dx = n.walk.x - n.x, dz = n.walk.z - n.z, d = Math.hypot(dx, dz);
      if (d < 0.12) { n.walk = null; n.anim.set('stand'); }
      else {
        const want = headingOf(dx, dz), rel = wrapAngle(want - n.h);
        const rot = clamp(rel, -TURN_RATE * dt, TURN_RATE * dt);
        n.h = wrapAngle(n.h + rot);
        const sp = WALK_SPEED * clamp(Math.cos(rel) * 1.2, 0, 1) * clamp(d / 0.6 + 0.3, 0, 1);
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
        const lim = n.focus ? TURN_LIMIT_TALK : TURN_LIMIT;
        if (n.state !== 'sit' && !n.walk && !n.follow && Math.abs(rel) > lim) n.turnTo = want;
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
    if (n.turnTo !== null && !n.walk && !n.follow) {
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
    n.visible = n.visible ? d < VIS_R + VIS_H : d < VIS_R;
    if (n.focus) n.lod = 0;
    else n.lod = n.lod === 0 ? (d > LOD_R + LOD_H ? 1 : 0) : (d < LOD_R ? 0 : 1);
    if (n.visible) n.anim.update(dt);
  }

  // ---------- ציור ----------
  function drawNpc(n, alpha) {
    const g = n.group;
    if (g.visible !== n.visible) {
      g.visible = n.visible;
      if (n.prop && n.prop.obj) n.prop.obj.group.visible = n.visible;
    }
    if (!n.visible) return;
    if (n.lodShown !== n.lod) { n.b.setLod(n.lod); n.lodShown = n.lod; }
    g.position.set(lerp(n.px, n.x, alpha), lerp(n.py, n.y, alpha), lerp(n.pz, n.z, alpha));
    g.rotation.y = -angleLerp(n.ph, n.h, alpha);
    n.anim.apply();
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
    talk(id, on) {
      const n = npcs.get(id);
      if (!n) return false;
      talk(n, on);
      return true;
    },
    lookAt(id, x, y, z) {
      const n = npcs.get(id);
      if (!n) return false;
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
    // מחווה קצרה: 'brace' (נאחז) · 'watch' (מסתכל בשעון) · 'thanks' (יד על הלב) — jobs/taxi.js
    gesture(id, kind, sec) {
      const n = npcs.get(id);
      if (!n || !n.anim.gesture) return false;
      n.anim.gesture(kind, sec);
      return true;
    },
    // follow(id, fn) — fn() → {x, y?, z, heading, state:'stand'|'walk'|'sit', speed?} בכל צעד; null — מפסיקים
    follow(id, fn) {
      const n = npcs.get(id);
      if (!n) return false;
      n.follow = typeof fn === 'function' ? fn : null;
      if (!n.follow) { n.fstate = null; n.anim.set(n.state); }
      return true;
    },
    walkTo(id, x, z) {
      const n = npcs.get(id);
      if (!n || n.state === 'sit' || !Number.isFinite(x) || !Number.isFinite(z)) return false;
      if (Math.hypot(x - n.x, z - n.z) > 60) return false;
      n.walk = { x, z };
      n.turnTo = null;
      n.anim.set('walk');
      n.anim.setWalk(WALK_SPEED);
      return true;
    },
    // lines: [{id, char, text, ms?}] · opts: {poi?, side?, place?} → {id, done}. converse(null) — ביטול
    converse(id, lines, opts) {
      if (id === null || id === undefined) { director.cancel(); return null; }
      if (!looks[id]) return null;
      return director.start(id, lines, opts || {});
    },
    conversing: () => director.active(),
    list: () => arr.map((n) => n.id),
    get(id) {
      const n = npcs.get(id);
      if (!n) return null;
      return {
        id, x: r3(n.x), y: r3(n.y), z: r3(n.z), heading: r3(n.h), state: n.walk ? 'walk' : n.follow && n.fstate ? n.fstate : n.state, talking: n.talking,
        waving: n.anim.waving ? n.anim.waving() : false, gesture: n.anim.gesturing ? n.anim.gesturing() : null,
        lod: n.lod, visible: n.visible, triangles: (n.b.triangles || []).slice(), prop: n.prop ? n.prop.kind : null,
        vid: n.prop ? n.prop.vid : null, poi: n.sceneInfo ? n.sceneInfo.poi : null, onAir: n.studio ? n.studio.onAir() : null,
      };
    },
  };

  const reAdd = (e) => { if (e && e.id === 'render') R().add(root); };
  const onVoiceEnd = (e) => director.onVoiceEnd(e);
  const onVoiceStart = (e) => director.onVoiceStart(e);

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
      // r6-cpu (בקשת r6-flow): דמות LOD0 אחת מתחת לעיר (מחוץ לכל חרוט ראייה — לא מצוירת), כדי שהקומפילציה מראש של
      // render (renderer.compile — רק עצמים "נראים") תכיר את התוכניות של הדמויות, בלי עצירה בהופעה הראשונה במשימה.
      // מוסרת בצעד הראשון אחרי הטעינה
      try {
        warm = buildNpc({}, { lods: [0] });
        warm.root.position.set(0, -500, 0);
        warm.root.frustumCulled = true;
        root.add(warm.root);
      } catch { warm = null; }
    },
    update(dt) {
      if (warm) { const w = warm; warm = null; root.remove(w.root); if (w.dispose) { try { w.dispose(); } catch { /* */ } } }
      for (let i = 0; i < arr.length; i++) stepNpc(arr[i], dt);
      director.update(dt);
    },
    frame(alpha) {
      const a = Number.isFinite(alpha) ? alpha : 1;
      // אור מילוי: יום — מעט, דמדומים ולילה — יותר; בשיחה — עוד קצת
      const tod = ctx.clock && Number.isFinite(ctx.clock.tod) ? ctx.clock.tod : 12;
      const dark = tod < 6.5 ? 1 : tod < 8 ? (8 - tod) / 1.5 : tod < 17.5 ? 0 : tod < 20 ? (tod - 17.5) / 2.5 : 1;
      setNpcFill(0.04 + 0.2 * dark + (director.active() ? 0.04 + 0.06 * dark : 0));
      for (let i = 0; i < arr.length; i++) drawNpc(arr[i], a);
    },
    snapshot() {
      const out = { conversing: director.active(), convo: director.state(), count: arr.length, npcs: {} };
      for (const n of arr) {
        const a = n.anim.snapshot ? n.anim.snapshot() : null;
        out.npcs[n.id] = {
          x: r3(n.x), y: r3(n.y), z: r3(n.z), h: r3(n.h), state: n.walk ? 'walk' : n.state, talking: n.talking, lod: n.lod, visible: n.visible,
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
      R().remove(root);
    },
    api,
  };
}
