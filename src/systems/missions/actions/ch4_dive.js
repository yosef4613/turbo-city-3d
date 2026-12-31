// m20 "מרוץ במפרץ" (מכונה 66): מהבית אל הסירה (to_boat) · הזרם במרוץ · הצלילה אל "הנשר" (wreck_dive) ·
// הבריחה בין הסלעים (boat_escape) · התיבה על המזח בזריחה (pier_chest).
// התפאורה — ch4_wreck.js; המצלמה, המד והדמויות — ch34_kit.js.
// הצלילה היא סצנה בשכבה משלה (render.setInterior): יוסף — player.puppet בתנוחת 'swim', והסירה מחכה למעלה.
import * as THREE from 'three';
import { REAL, D as dist, clamp, lerp, smooth, wrap, headingOf, fwdX, fwdZ, KEY, keyDown, lockPlayer, createCam, prompt, showMeter, linesOf, sfx, cine, hopRoad } from './ch34_kit.js';
import { makeProp } from './props.js';
import { createDriver } from '../driver.js';
import { WRECK, ROCKS, START, DIVE_LAYER, CHEST_AT, DAVIT, BOAT, SHIP_M, seaTick, createDive, createBuoys, createStream, createSpray, createRig, crewGeo, davitGeo, scoped, peekScope, unscope, marinaDock, pierWay, onBoat, noYoni, pierSolid, namePlate, dressChest, heat } from './ch4_wreck.js';

const P = (E) => E.api('player'), V = (E) => E.api('vehicles');
const near = (a, b, r) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < r * r;
const ANCHOR = { x: WRECK.x + START.x - 1.8, z: WRECK.z + START.z - 2.5 };
const AIR = 90;
const sea = (E, st, dt) => { st.seaT = (st.seaT ?? 1) + dt; if (st.seaT > 0.5) { st.seaT = 0; seaTick(E.api); } };
const radio = (E, M, lines, fin) => { if (lines.length) E.say(M, { kind: 'radio', lines }, fin); else if (fin) fin(); };
// הסירה של מגה־מוטורס (עם הנהג ושני הצוללנים): אחת לכל המשימה
function mmBoat(E, M, make) {
  const Va = V(E), all = (M.npcs || []).filter((v) => { const q = Va.get(v); return q && (Va.spec(q.type) || {}).kind === 'boat'; });
  let vid = all[all.length - 1];
  if (!vid && make) vid = E.spawnNpc(M, 'speedboat_mm', make, { driver: 'ai', ai: { behavior: 'follow' } });
  if (vid) scoped(E, M, 'crew', () => createRig(crewGeo(), 'crew')).ensure(E, vid);
  return vid || null;
}
function steerTo(E, vid, q, speed) {
  const v = V(E).get(vid); if (!v) return 0;
  const e = wrap(headingOf(q.x - v.x, q.z - v.z) - v.heading), d = dist(v, q);
  V(E).setControls(vid, d < 6 ? { brake: 1 } : { steer: clamp(e * 1.8, -1, 1), throttle: v.speed < speed * (Math.abs(e) > 1 ? 0.5 : 1) ? 0.7 : 0, brake: v.speed > speed + 2 ? 0.5 : 0 });
  return d;
}
const spray = (E, M) => scoped(E, M, 'spray', () => createSpray(E));
const dive = (E, M) => scoped(E, M, 'dive', () => createDive(E));
const dolphinVid = (E, M) => { const p = E.pos(); return p.vid || (M.vehicles && M.vehicles.boat_motor) || null; };

// שלבי הים מתחילים בסירה ובמים: מי שנכנס לשלב ביבשה (ניסיון חוזר, אתחול) — ברכב יוצא ממנו ועובר לסירה, ומהמזח הסירה עוברת למקום
function seatInBoat(E, M, at) {
  const p = E.pos(), Va = V(E), isBoat = (id) => { const v = id && Va.get(id); return !!v && (Va.spec(v.type) || {}).kind === 'boat'; };
  if (isBoat(p.vid)) { if (!E.isWater(p.x, p.z)) Va.teleport(p.vid, at); return; }
  if (!p.vid) return; // ברגל — המנוע מכוון אל הסירה (st.req)
  let b = M.vehicles.boat_motor;
  if (!isBoat(b)) b = Va.spawn('motorboat', at, { driver: 'none' });
  if (!b) return;
  M.vehicles.boat_motor = b;
  Va.teleport(b, at); P(E).exit(true); P(E).enter(b, true);
}

// ================= מהבית אל הסירה: עובד גם כשכבר עומדים במרינה (ישר אחרי m19) =================
// נסע עם הרכב עד קצה הרציף ונפל למים: הרכב כבר לא נחוץ, אז יוסף עומד על הרציף והרכב חוזר לכביש. קודם — "הרכב הושבת" ונכשלים
function dryFoot(E, st, dt) {
  const p = E.pos(); if (!p.vid) { st.sunk = 0; return false; }
  const tm = V(E).telemetry(p.vid) || {}; if (tm.kind === 'boat') return false;
  if (!tm.inWater) { st.sunk = 0; if ((st.dryT = (st.dryT || 0) - dt) < 0) { st.dryT = 0.4; if (!E.env().isWater(p.x, p.z)) { st.dry = st.dry1; st.dry1 = { x: p.x, z: p.z, h: p.heading }; } } return false; }
  if ((st.sunk = (st.sunk || 0) + dt) < 0.7) return true;
  const q = st.dry || st.dry1, vid = p.vid; st.sunk = 0; if (!q) return false;
  E.api('ui').fade(true, 150); P(E).exit(true); P(E).teleport(q.x, q.z, q.h); V(E).respawnNear(vid); try { V(E).repair(vid); } catch { /* */ } E.api('ui').fade(false, 450);
  E.notify('הרכב נשאר על הכביש. מכאן — ברגל אל הסירה', { ms: 3200 });
  return true;
}
const to_boat = {
  enter(M, s, st, E) {
    st.dk = marinaDock(E); st.t = 0; st.req = null; noYoni(E, M); pierSolid(E, M);
    if (!M.vehicles.boat_motor) { const p = E.pos(), v = p.vid && V(E).get(p.vid); if (v && (V(E).spec(v.type) || {}).kind === 'boat') M.vehicles.boat_motor = p.vid; }
  },
  tick(M, s, st, E, dt) {
    st.t += dt; hopRoad(E, st, st.dk);
    if (dryFoot(E, st, dt)) return null;
    const p = E.pos(), d = dist(p, st.dk);
    if (d < 420) { const b = V(E).get(M.vehicles.boat_motor); if (!b || !near(b, st.dk, 260)) { const id = V(E).nearest(st.dk.x, st.dk.z, 60, (v) => v.type === 'motorboat' && v.driver === 'none' && !(M.npcs || []).includes(v.id)); if (id) M.vehicles.boat_motor = id; else { delete M.vehicles.boat_motor; E.ensureRole(M, 'boat_motor', E.place('marina', 'road')); } } }
    // הסירה מחכה עם החרטום החוצה (אחרי העגינה של m19 היא עמדה הפוך)
    if (E.inRole(M, 'boat_motor')) { const v = V(E).get(p.vid); if (near(v, st.dk, 9) && Math.abs(wrap(v.heading - st.dk.heading)) > 0.6) { E.api('ui').fade(true, 200); V(E).teleport(p.vid, st.dk); E.api('ui').fade(false, 500); } return 'done'; }
    if (!st.turned && d < 300 && d > 40) { const b = V(E).get(M.vehicles.boat_motor); if (b && near(b, st.dk, 12)) { st.turned = true; V(E).teleport(b.id, st.dk); } }
    if (d < 330) {
      // הסירה של גדעון יוצאת מהמזח הסמוך, עם הצוללנים, אל פתח המרינה
      const mm = mmBoat(E, M, { x: 832, z: 1172, heading: Math.PI });
      if (mm) { if (d < 170 && !st.off) { st.off = true; E.notify('הסירה של גדעון יוצאת!', { ms: 3000, urgent: true }); } if (st.off) steerTo(E, mm, { x: 822, z: 1222 }, 5); else V(E).setControls(mm, { brake: 1 }); }
    }
    return null;
  },
  // G: קפיצה לכניסה של המרינה (ביבשה, עם הרכב), ומשם ברגל
  travel(M, s, st, E) { if (dist(E.pos(), (st && st.dk) || marinaDock(E)) < 260) return false; /* גם בזמן שיחת הפתיחה, לפני enter */ const q = E.place('marina', 'road'); E.travelTo({ x: q.x, z: q.z, heading: q.heading || 0 }); if (st) st.hopped = 3; return true; },
  target(M, s, st, E) { const b = V(E).get(M.vehicles.boat_motor), p = E.pos(), q = b && dist(p, b) < 420 ? b : st.dk, g = E.place('marina', 'road'), w = p.vid && g && !E.isWater(p.x, p.z) ? { x: g.x, z: g.z, radius: 14, label: 'המרינה' } : pierWay(E, p); return w || { x: q.x, z: q.z, radius: 4, label: '"הדולפין"' }; },
  objective(M, s, st, E) { const p = E.pos(), b = V(E).get(M.vehicles.boat_motor), d = dist(p, b && dist(p, b) < 90 ? b : st.dk); return d > (p.vid ? 135 : 90) ? 'מהר למרינה — גדעון כבר בסירה' : p.vid ? 'צא מהרכב ורוץ אל "הדולפין" (E)' : d > 4.9 ? 'רוץ על המזח אל "הדולפין"' : 'E — עלה ל"דולפין"'; },
  exit() {},
};

// ================= m20.s1: מצופים אמיתיים, צוללנים בסירה, והזרם =================
// הזרם זורם מצפון־מערב לקו הישר שבין המצופים: מי שמכוון מעט צפונה מהמצוף נדחף קדימה, ורואים את פסי הקצף
const CURRENT = [[737, 2246], [690, 2300], [640, 2356], [590, 2414], [545, 2482], [500, 2572], [462, 2662]];
const race1 = {
  enter(M, s, st, E) {
    st.c4 = { t: 0, bt: 0 }; noYoni(E, M);
    E.weather('fog');
    scoped(E, M, 'buoys', () => createBuoys(E, [[812, 1272], [650, 1752], [764, 2236], [571, 2456]].map(([x, z], i) => ({ x, z, h: i === 0 ? 1.2 : 0.4 + i * 0.3, s: 1.5 })), 'race-buoys'));
  },
  tick(M, s, st, E, dt) {
    const c = st.c4 || (st.c4 = { t: 0, bt: 0 }), p = E.pos();
    c.t += dt; sea(E, c, dt);
    const b = peekScope(M, 'buoys'); if (b) b.tick(c.t, dt);
    // כשהיריב של המרוץ עולה על קו הזינוק — הסירה שיצאה מהמזח היא הוא
    if (st.rivals && st.rivals.length) { if (!c.one) { c.one = true; for (const v of [...M.npcs]) if (v !== st.rivals[0].vid) { V(E).despawn(v); M.npcs.splice(M.npcs.indexOf(v), 1); } } mmBoat(E, M); } else if (st.phase === 'gather') { const mm = mmBoat(E, M); if (mm) steerTo(E, mm, { x: 788, z: 1250 }, 6); }
    if (!c.clear && near(p, { x: 748, z: 2230 }, 420)) { c.clear = true; E.weather('clear'); }
    if (near(p, WRECK, 900)) { const d = dive(E, M); c.bt += dt; if (!d.ready && c.bt > 0.25) { c.bt = 0; d.buildStep(); } }
    const cur = scoped(E, M, 'current', () => createStream(E, CURRENT));
    cur.tick(dt);
    if (st.phase !== 'run') return;
    if (!c.cue && near(p, { x: 748, z: 2230 }, 170)) { c.cue = true; if (s.cue) E.say(M, s.cue); }
    const q = p.vid ? cur.at(p.x, p.z) : null;
    if (q) {
      const v = V(E).get(p.vid), a = 2.7 * q.k * dt, along = fwdX(v.heading) * q.dx + fwdZ(v.heading) * q.dz;
      if (V(E).push && v.speed * along < 27) V(E).push(p.vid, q.dx * a, q.dz * a);
      if (!c.in) { c.in = true; E.flash('הזרם דוחף אותך!', 1600, 'ok'); }
    }
  },
  exit(M) { unscope(M, 'buoys'); unscope(M, 'current'); },
};

// ================= הצלילה =================
const _c = new THREE.Vector3(), _q = new THREE.Vector3();
export function interior(E, D, on, S) {
  const R = E.api('render'), cam = R.camera && R.camera(), sc = R.scene && R.scene();
  if (on) {
    if (R.add && !D.root.parent) R.add(D.root);
    D.root.visible = true; D.root.updateMatrixWorld(true);
    R.setInterior(DIVE_LAYER);
    if (cam) { S.near = cam.near; cam.near = 0.12; cam.updateProjectionMatrix(); }
    // הערפל של המים: render קובע את הערפל בכל פריים, וכאן הוא מוחלף רגע לפני הציור
    if (!S.cine) { S.cine = true; cine(true); } // בלי מד מהירות, מפה ומזג אוויר: רק האוויר, המטרה והרמז
    if (sc) { const prev = sc.onBeforeRender; S.sc = sc; S.prev = prev; S.live = true; S.hook = function hook(...a) { prev.apply(this, a); if (S.live && this.fog) { this.fog.color.copy(D.fog.color); this.fog.density = D.fog.density; } }; sc.onBeforeRender = S.hook; }
  } else {
    S.live = false; if (S.cine) { S.cine = false; cine(false); }
    R.setInterior(0); D.root.visible = false;
    if (cam && S.near != null) { cam.near = S.near; cam.updateProjectionMatrix(); S.near = null; }
    if (S.sc && S.sc.onBeforeRender === S.hook) S.sc.onBeforeRender = S.prev;
    S.sc = null;
  }
}
// הבובה: c — מרכז הגוף (עולם). השורש של הדמות בכפות הרגליים, ולכן מפצים על ההטיה
export function puppetAt(E, c, h, pitch, layer) {
  const k = 0.95, up = k * Math.cos(pitch), bk = k * Math.sin(pitch);
  P(E).puppet({ x: c.x + fwdX(h) * bk, y: c.y - up, z: c.z + fwdZ(h) * bk, heading: h, pitch, speed: 0, layer, visible: true });
}

const wreck_dive = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    st.phase = 'go'; st.req = BOAT; st.t = 0; st.cam = createCam(E); noYoni(E, M);
    seatInBoat(E, M, marinaDock(E));
    E.weather('clear');
  },
  travel(M, s, st, E) { const p = E.pos(); if (st.phase !== 'go' || !p.vid || dist(p, ANCHOR) < 500) return false; E.travelTo({ x: ANCHOR.x + 90, z: ANCHOR.z - 150, heading: headingOf(-90, 150) }); return true; },
  tick(M, s, st, E, dt) {
    st.t += dt; sea(E, st, dt); spray(E, M).tick(dt); st.cam.tick(dt);
    prompt(st.phase === 'ready' || st.phase === 'mini_dive' || st.phase === 'mini_up' || (st.phase === 'winch' && st.w < 1));
    const p = E.pos(), D = dive(E, M), vid = dolphinVid(E, M);
    if (st.phase !== 'go' && P(E).controlEnabled()) lockPlayer(E, true); // הסירה עוגנת כל הצלילה (שיחה שנגמרת מחזירה שליטה — לא כאן)
    if (!D.ready && near(p, WRECK, 900)) { st.bt = (st.bt || 0) + dt; if (st.bt > 0.2) { st.bt = 0; D.buildStep(); } }
    if (D.ready && !D.hot && st.phase === 'go') { D.hot = true; heat(E, D); } // השיידרים והטקסטורות של הצלילה — בהפלגה לתורן, לא בקפיצה
    namePlate(E, M);
    if (vid && st.phase !== 'go') scoped(E, M, 'davit', () => createRig(davitGeo(), 'davit')).ensure(E, vid);
    const mm = mmBoat(E, M);
    // הסירה של גדעון מחפשת במקום הלא נכון, ומסתובבת 90 מ' משם
    if (mm) { st.ca = (st.ca ?? 0) + dt * 0.09; steerTo(E, mm, { x: WRECK.x + 96 + Math.cos(st.ca) * 34, z: WRECK.z + 50 + Math.sin(st.ca) * 34 }, 5); }
    switch (st.phase) {
      case 'go':
        if (p.vid && dist(p, ANCHOR) < 30 && p.kmh < 14) { // 30 מ': מי שמחזיק S נעצר קצת לפני, ואז הסירה כבר נוסעת אחורה
          if (st.hooked) { lockPlayer(E, true); wreck_dive.startWinch(M, st, E); return null; }
          st.phase = 'ready'; st.t = 0; lockPlayer(E, true);
          radio(E, M, linesOf(s, 'm20.21'));
          // הסירה מתייצבת, והמצלמה מראה את התורן מעל יוסף
          const b = onBoat(E, vid, 0, 0, 0), dx = WRECK.x - b.x, dz = WRECK.z - b.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
          st.cam.go({ x: b.x - ux * 11 - uz * 5, y: 4.6, z: b.z - uz * 11 + ux * 5, lx: WRECK.x, ly: 3.2, lz: WRECK.z, fov: 50 }, { x: b.x - ux * 6.6 - uz * 4.2, y: 3.0, z: b.z - uz * 6.6 + ux * 4.2, lx: WRECK.x - ux * 6, ly: 2.7, lz: WRECK.z - uz * 6, fov: 44 }, 6);
          E.stepChanged(M);
        }
        return null;
      case 'ready':
        if (st.t > 14 && !st.nudged) { st.nudged = true; E.notify('יש לך אוויר לדקה וחצי. נגמר — עולים, נושמים ויורדים שוב', { ms: 3500 }); }
        return null;
      case 'jump': return wreck_dive.jump(M, s, st, E, dt, D, vid);
      case 'mini_dive': case 'mini_up': return wreck_dive.swim(M, s, st, E, dt, D);
      case 'winch': return wreck_dive.winch(M, s, st, E, dt, vid);
      default: return null;
    }
  },
  interact(M, s, st, E) {
    if (st.phase === 'ready') {
      st.phase = 'jump'; st.t = 0; st.h0 = V(E).get(dolphinVid(E, M)).heading + Math.PI / 2; REAL.act(M, s, E, 'jump', null); E.stepChanged(M);
      return true;
    }
    if (st.phase === 'mini_dive') { if (st.nearChest) { if (!keyDown(E, 'action')) st.auto = true; return true; } return false; }
    if (st.phase === 'winch') { st.holding = true; st.auto = !keyDown(E, 'action'); return true; }
    return false;
  },
  jump(M, s, st, E, dt, D, vid) {
    const t = st.t, a = onBoat(E, vid, 0.95, 1.05, 0.4), h = st.h0, out = 3.1, k = clamp((t - 0.55) / 0.75);
    const x = a.x + fwdX(h) * out * k, z = a.z + fwdZ(h) * out * k, fy = k <= 0 ? a.y : a.y + 1.5 * Math.sin(Math.min(1, k * 1.12) * Math.PI) * (1 - k * 0.35) - k * (a.y + 1.5);
    if (!st.jc) { st.jc = true; st.cam.hold({ x: a.x + fwdX(h) * 5.4 + fwdZ(h) * -4.6, y: 1.7, z: a.z + fwdZ(h) * 5.4 + fwdX(h) * 4.6, lx: a.x + fwdX(h) * 1.3, ly: 1.35, lz: a.z + fwdZ(h) * 1.3, fov: 50 }); }
    P(E).setAction(k > 0.25 ? 'swim' : 'inspect');
    if (fy > -1.1) puppetAt(E, { x, y: fy + 0.95, z }, h, k > 0.3 ? -0.55 * smooth((k - 0.3) / 0.5) : 0, 0);
    else P(E).puppet({ x, y: -9, z, heading: h, visible: false });
    if (!st.splash && k > 0 && fy < 0.1) { st.splash = true; spray(E, M).burst(x, 0.1, z, 40, 1.25); sfx(E, 'splash', 0.9); }
    if (t > 1.75 && !st.fade) { st.fade = true; E.api('ui').fade(true, 260); }
    if (t > 2.15) {
      st.fade = false; st.cam.end(); if (!D.ready) D.buildAll();
      st.S = {}; interior(E, D, true, st.S);
      st.p = { x: START.x, y: START.y, z: START.z }; st.yaw = headingOf(-START.x * 0.7, 21); st.vel = { f: 0.6, y: -0.6 }; st.pst = { inside: false }; st.air = AIR; st.silt = 0; st.lift = 0; st.b2 = 0; st.help = 0; st.led = false; st.tips = null; st.k = 0; st.reveal = 0;
      const g = (st.chest = dressChest(makeProp('chest', {}))).group; D.toDive(CHEST_AT[0], CHEST_AT[1], CHEST_AT[2], g.position); g.rotation.setFromRotationMatrix(SHIP_M); g.rotateY(0.5); g.scale.setScalar(1.15); g.traverse((o) => { o.layers.set(DIVE_LAYER); o.castShadow = o.receiveShadow = false; }); D.root.add(g);
      st.phase = 'mini_dive'; st.t = 0; P(E).setAction('swim'); E.api('ui').fade(false, 500); E.stepChanged(M);
      wreck_dive.swim(M, s, st, E, 1 / 60, D);
    }
    return null;
  },
  manual(M, s, st, E, name) {
    if (name !== 'solve') return false;
    if (st.phase === 'mini_dive') { st.hooked = true; st.phase = 'mini_up'; st.lift = 1; REAL.act(M, s, E, 'hook', st.chest); return true; }
    if (st.phase === 'mini_up') { wreck_dive.surface(M, s, st, E); return true; }
    return false;
  },
  swim(M, s, st, E, dt, D) {
    const p = st.p, W = (a) => keyDown(E, a), fast = W('boost');
    // --- תנועה --- מקש חדש אחד בכל פעם: W, ואז A/D, ורק בעלייה Space
    st.tips = st.tips || { w: 0, ad: 0, sp: 0 }; if (W('up')) st.tips.w += dt; if (W('left') || W('right')) st.tips.ad += dt; if (W('handbrake')) st.tips.sp += dt;
    // עזרה: 40 שנ' (או אחרי שנגמר האוויר פעם אחת) — החבל מוביל בעדינות אל היעד הבא; 60 שנ' — עד הסוף
    st.help = (st.help || 0) + dt; { const g = st.hooked ? (st.pst.inside ? [0, 5.4, -1.1] : null) : st.pst.inside ? [CHEST_AT[0], CHEST_AT[1] + 0.7, CHEST_AT[2] + 0.9] : [0, 6.2, -1.1], over = st.help - (st.breaths ? 12 : 40);
      if (g && over > 0 && !(st.nearChest && !st.hooked)) { if (!st.led) { st.led = true; E.notify('החבל מוביל אותך אל הפתח', { ms: 2600 }); } D.toDive(...g, _q); if (!st.hooked && !st.pst.inside && Math.hypot(p.x - _q.x, p.z - _q.z) < 1.2) D.toDive(0, 3.6, -1.6, _q); const L = Math.hypot(_q.x - p.x, _q.y - p.y, _q.z - p.z) || 1, k = clamp(over / 20) * 2.2 * dt / L; p.x += (_q.x - p.x) * k; p.y += (_q.y - p.y) * k; p.z += (_q.z - p.z) * k; if (over > 8 && !W('left') && !W('right')) st.yaw = wrap(st.yaw + clamp(wrap(headingOf(_q.x - p.x, _q.z - p.z) - st.yaw), -dt, dt)); }
      if (st.nearChest && !st.hooked && over > 25) st.auto = true; }
    const busy = !st.hooked && st.nearChest && (W('action') || !!st.auto);
    const turn = (W('right') ? 1 : 0) - (W('left') ? 1 : 0), fw = (W('up') ? 1 : 0) - (W('down') ? 0.5 : 0);
    st.tr = lerp(st.tr || 0, busy ? 0 : turn, 1 - Math.exp(-6 * dt)); st.yaw = wrap(st.yaw + st.tr * 1.75 * dt);
    st.vel.f = lerp(st.vel.f, busy ? 0 : fw * (fast ? 3.9 : 2.5), 1 - Math.exp(-2.6 * dt));
    const rise = W('handbrake'), sink = st.hooked ? 0.35 : W('up') ? -1.25 : -0.7;
    st.vel.y = lerp(st.vel.y, busy ? 0 : rise ? (fast ? 2.9 : 2.1) : sink, 1 - Math.exp(-2.4 * dt));
    p.x += fwdX(st.yaw) * st.vel.f * dt; p.z += fwdZ(st.yaw) * st.vel.f * dt; const y0 = p.y; p.y += st.vel.y * dt;
    D.collide(p, 0.45, st.pst); const vy = (p.y - y0) / Math.max(dt, 1e-3);
    // --- הדגים שבמחסן פורצים החוצה כשמתקרבים לפתח ---
    D.toDive(0, 5.2, -1.1, _q); if (!st.burst && Math.hypot(p.x - _q.x, p.y - _q.y, p.z - _q.z) < 4.6) { st.burst = true; sfx(E, 'splashSmall', 0.4); }
    // --- התיבה ---
    const ch = st.chest.group.position, dc = Math.hypot(p.x - ch.x, p.y - ch.y - 0.5, p.z - ch.z);
    const was = st.nearChest; st.nearChest = !st.hooked && dc < 2.3; if (!!was !== st.nearChest) E.stepChanged(M);
    if (!st.nearChest && !st.hooked) { st.auto = false; if (st.k > 0) { REAL.showBar(null); st.k = Math.max(0, st.k - dt * 0.2); } }
    if (st.nearChest) {
      if (busy) {
        st.k = Math.min(1, st.k + dt / 3); { const L = Math.hypot(p.x - ch.x, p.z - ch.z) || 1, e = 1 - Math.exp(-3 * dt); p.x = lerp(p.x, ch.x + ((p.x - ch.x) / L) * 0.85, e); p.z = lerp(p.z, ch.z + ((p.z - ch.z) / L) * 0.85, e); p.y = lerp(p.y, ch.y + 0.92, e); } // יורד אל התיבה ועומד מולה
        st.yaw = wrap(st.yaw + clamp(wrap(headingOf(ch.x - p.x, ch.z - p.z) - st.yaw), -3 * dt, 3 * dt));
        REAL.showBar({ label: 'מחבר את הוו לתיבה…', k: st.k, hint: st.auto ? '' : `החזק ${KEY()}` });
        if (st.k > 0.4) { st.lift = smooth((st.k - 0.4) / 0.35); st.siltOn = true; if (!st.crk) { st.crk = true; sfx(E, 'bump', 0.6); } }
        if (st.k >= 1) { st.hooked = true; st.auto = false; st.phase = 'mini_up'; REAL.showBar(null); REAL.act(M, s, E, 'hook', st.chest); sfx(E, 'pickup', 0.6); st.help = 15; st.led = true; st.b2 = 0.001; E.stepChanged(M); }
      } else if (st.k > 0) REAL.showBar({ label: 'חבר את הוו', k: st.k, hint: `החזק ${KEY()} כדי להמשיך` });
    }
    st.silt = clamp(st.silt + (st.siltOn && !st.hooked ? 0.5 : -0.11) * dt, 0, 0.72);
    // הסירה של גדעון עוברת מעל, והאור נחלש
    if (st.b2 > 0) st.b2 += dt;
    const b2 = st.b2 > 0 ? { h: 2.2, x: -30 + st.b2 * 5.2, z: -18 + st.b2 * 3.6 } : null, dim = b2 ? Math.exp(-((Math.hypot(b2.x, b2.z + 1) / 8) ** 2)) : 0;
    if (b2 && b2.x > 4) { b2.x = 4 + (b2.x - 4) * 0.25; b2.z = 5.5 + (b2.z - 5.5) * 0.2; }
    // --- אוויר: נגמר — עולים, נושמים ויורדים שוב ---
    st.air = p.y > -0.75 ? Math.min(AIR, st.air + 45 * dt) : st.air - dt;
    if (st.air <= 0 && !st.gasp) { st.gasp = 0.001; E.api('ui').fade(true, 350); }
    if (st.gasp) { st.gasp += dt; if (st.gasp > 0.7 && st.gasp < 5) { st.gasp = 10; st.breaths = (st.breaths || 0) + 1; p.x = START.x; p.y = -0.6; p.z = START.z; st.pst.inside = st.pst.neck = false; st.yaw = headingOf(-p.x * 0.7, 21); st.air = AIR; st.cp = null; E.api('ui').fade(false, 500); E.notify('נשמת. עכשיו שוב למטה', { ms: 2600 }); } if (st.gasp > 11) st.gasp = 0; }
    const a = clamp(st.air / AIR); showMeter('air', { label: 'אוויר', k: a, color: a < 0.25 ? '#e5533d' : a < 0.5 ? '#f2b33a' : '#5cc8f0', hint: st.hooked ? (st.tips.sp < 1 ? 'Space — למעלה' : '') : st.nearChest ? `${KEY()} — החזק: חבר את הוו` : st.tips.w < 1.2 ? 'W — צלול קדימה' : st.tips.ad < 0.6 && !st.pst.inside ? 'A/D — פנייה' : a < 0.25 ? 'נגמר האוויר? עולים, נושמים וחוזרים' : '' });
    // --- יוסף ---
    if (busy) { P(E).setAction('work'); st.pitch = lerp(st.pitch || 0, 0.1, 0.1); } else { P(E).setAction('swim'); st.pitch = lerp(st.pitch || 0, clamp(Math.atan2(vy, Math.max(0.9, Math.abs(st.vel.f))) * 0.85, -0.95, 0.95), 1 - Math.exp(-4 * dt)); }
    puppetAt(E, { x: WRECK.x + p.x, y: p.y, z: WRECK.z + p.z }, st.yaw, st.pitch, DIVE_LAYER);
    const hk = st.hooked ? _c.set(ch.x, ch.y + 0.62, ch.z) : _c.set(p.x + fwdX(st.yaw) * 0.25, p.y - 0.42, p.z + fwdZ(st.yaw) * 0.25);
    D.tick(dt, p, { silt: st.silt, lift: st.lift, burst: st.burst, boat2: b2, dim, hookAt: hk, eye: st.cp, mouth: { x: p.x + fwdX(st.yaw) * 0.85, y: p.y + 0.25, z: p.z + fwdZ(st.yaw) * 0.85 } });
    wreck_dive.view(st, E, dt, D);
    if (typeof window !== 'undefined' && window.__TC3D) window.__TC3D.dive = st; // ‎?test: מצב הצולל לבדיקות
    if (st.hooked && p.y > -0.85) wreck_dive.surface(M, s, st, E);
    return null;
  },
  // מצלמה מאחורי הצולל, בלי לחתוך את האונייה; ורגע אחד של הנשר כשיורדים אליו
  view(st, E, dt, D) {
    const p = st.p, h = st.yaw, ins = st.pst.inside && !st.pst.neck, d = ins ? 2.5 : 4.1;
    const put = (c, l, fov) => P(E).cameraCut({ x: WRECK.x + c.x, y: c.y, z: WRECK.z + c.z, lx: WRECK.x + l.x, ly: l.y, lz: WRECK.z + l.z, fov, duration: 1e6, then: 'hold' });
    st.reveal += dt;
    if (st.reveal > 1.5 && st.reveal < 5.4 && !st.hooked && !st.pst.inside) {
      const k = smooth((st.reveal - 1.5) / 3.9); D.toDive(lerp(4.6, 3.3, k), lerp(6.3, 7.3, k), lerp(-23.2, -21.4, k), _c); D.toDive(0, 6.9, -14.7, _q);
      put(_c, _q, 46); st.cp = null;
      if (st.reveal > 2 && keyDown(E, 'action')) st.reveal = 6;
      return;
    }
    if (ins && !st.hooked && st.k > 0 && st.nearChest) {
      // מחברים את הוו: מהצד, רואים את הידיים, התיבה והקורה
      const ch = st.chest.group.position, a = headingOf(ch.x - p.x, ch.z - p.z), q0 = { x: (p.x + ch.x) / 2 - Math.cos(a) * 2.7 - fwdX(a) * 0.5, y: ch.y + 1.35, z: (p.z + ch.z) / 2 - Math.sin(a) * 2.7 - fwdZ(a) * 0.5 }; D.collide(q0, 0.25, { inside: true });
      st.cp = st.cp || { ...q0, l: { ...p } }; const e = 1 - Math.exp(-4 * dt), l = st.cp; for (const k of ['x', 'y', 'z']) l[k] = lerp(l[k], q0[k], e); l.l.x = lerp(l.l.x, (p.x + ch.x) / 2, e); l.l.y = lerp(l.l.y, ch.y + 0.8, e); l.l.z = lerp(l.l.z, (p.z + ch.z) / 2, e);
      put(l, l.l, 62); return;
    }
    const up = ins ? 0.75 : 1.0 - clamp(st.pitch, -0.8, 0.5) * 1.5, sd = ins ? 0.85 : 0, c = { x: p.x - fwdX(h) * d - Math.cos(h) * sd, y: p.y + up, z: p.z - fwdZ(h) * d - Math.sin(h) * sd };
    D.collide(c, 0.28, { inside: ins });
    if (!st.cp) st.cp = { ...c, l: { ...p } };
    const q = 1 - Math.exp(-(ins ? 7 : 4.2) * dt), l = st.cp; l.x = lerp(l.x, c.x, q); l.y = lerp(l.y, c.y, q); l.z = lerp(l.z, c.z, q);
    const e = 1 - Math.exp(-7 * dt), ah = ins ? 0.6 : 1.3; l.l.x = lerp(l.l.x, p.x + fwdX(h) * ah, e); l.l.y = lerp(l.l.y, p.y + 0.1 + clamp(st.pitch, -0.6, 0.6) * 0.8, e); l.l.z = lerp(l.l.z, p.z + fwdZ(h) * ah, e);
    put(l, l.l, 64);
  },
  surface(M, s, st, E) {
    interior(E, dive(E, M), false, st.S || {}); st.S = null; if (st.chest) { st.chest.dispose(); st.chest = null; }
    P(E).cameraCut(null); showMeter('air', null); REAL.showBar(null);
    E.api('ui').fade(true, 0); E.api('ui').fade(false, 700); sfx(E, 'splash', 0.8);
    wreck_dive.startWinch(M, st, E);
  },
  // שמירה: טעינה באמצע הצלילה מחזירה לסירה מעל האונייה; אחרי שהוו חובר — ישר לכננת
  save: (st) => ({ hooked: !!st.hooked }),
  restore(M, s, st, E, d) { if (d && d.hooked) st.hooked = true; },
  startWinch(M, st, E) {
    const c = REAL.rt(E); st.box = dressChest(REAL.spawnProp(c, 'chest', {}, { x: 0, y: -20, z: 0 })); st.line = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 6), new THREE.MeshStandardMaterial({ color: 0xd9c79a, roughness: 0.9 })); c.root.add(st.line);
    st.phase = 'winch'; st.t = 0; st.w = 0; st.auto = false; st.holding = false; st.swing = 0; st.kf = 0; E.stepChanged(M);
  },
  // יוסף ליד המנוף הקטן: מחזיקים F, התיבה עולה נוטפת, המנוף מסתובב והיא נוחתת בסירה
  winch(M, s, st, E, dt, vid) {
    if (!vid || !V(E).get(vid)) return null;
    const me = onBoat(E, vid, 0.86, 1.02, 1.62), h = V(E).get(vid).heading;
    if (st.holding && !st.auto && !keyDown(E, 'action')) st.holding = false;
    if (st.w < 1 && st.t > 40) { st.holding = st.auto = true; }
    if (st.holding && st.w < 1) { st.w = Math.min(1, st.w + dt / 4.2); st.kf += dt; if (st.kf > 0.45) { st.kf = 0; sfx(E, 'reel', 0.35); } }
    if (st.w >= 1) st.swing = Math.min(1, st.swing + dt / 1.5);
    P(E).setAction(st.swing >= 1 ? 'look' : st.holding ? 'pull' : 'work'); P(E).puppet({ x: me.x, y: me.y, z: me.z, heading: h + Math.PI * 1.08, speed: 0, visible: true });
    // הדרך של התיבה: ישר למעלה מתחת לקצה המנוף, ואז פנימה אל הספסל האחורי
    const sw = smooth(st.swing), tx = lerp(DAVIT.tip[0], 0, sw), tz = lerp(DAVIT.tip[2], 1.62, sw), y = lerp(lerp(-1.6, 2.15, st.w), 1.44, clamp((sw - 0.55) / 0.45)), b = onBoat(E, vid, tx, y, tz), tip = onBoat(E, vid, lerp(DAVIT.tip[0], 0.1, sw), DAVIT.tip[1], lerp(DAVIT.tip[2], 1.9, sw));
    const swg = 0.09 * Math.sin(st.t * 2.1) * (1 - sw) * st.w; b.x += swg * Math.cos(h); b.z += swg * Math.sin(h);
    st.box.group.position.set(b.x, b.y, b.z); st.box.group.rotation.set(0.05 * Math.sin(st.t * 1.7) * (1 - sw), -h + Math.PI + 0.35 * (1 - sw), swg);
    const lt = { x: b.x, y: b.y + 0.5, z: b.z }, L = Math.hypot(tip.x - lt.x, tip.y - lt.y, tip.z - lt.z) || 1; st.line.visible = st.swing < 0.97; st.line.position.set((tip.x + lt.x) / 2, (tip.y + lt.y) / 2, (tip.z + lt.z) / 2); st.line.scale.y = L; st.line.quaternion.setFromUnitVectors(_c.set(0, 1, 0), _q.set(tip.x - lt.x, tip.y - lt.y, tip.z - lt.z).normalize());
    if (b.y > 0.05 && st.swing < 1) { st.dr = (st.dr || 0) - dt; if (st.dr <= 0) { st.dr = 0.05; spray(E, M).drip(b.x, b.y + 0.05, b.z); } if (!st.out) { st.out = true; spray(E, M).burst(b.x, 0.1, b.z, 26, 0.8); sfx(E, 'splash', 0.7); radio(E, M, linesOf(s, 'm20.05'), () => { st.said = true; }); } }
    // מצלמה: מהצד, רואים את יוסף, החבל והמים. בסוף — קרוב על הנשר שעל המכסה
    if (!st.wc) { st.wc = true; st.cam.track(() => {
      const c0 = onBoat(E, vid, -3.1, 2.5, 7.4), l0 = onBoat(E, vid, 0.25, 1.35, 2.9), c1 = onBoat(E, vid, -0.95, 2.95, 0.1), l1 = onBoat(E, vid, 0, 1.75, 1.66), k = smooth((st.close || 0) / 1.3);
      return { x: lerp(c0.x, c1.x, k), y: lerp(c0.y, c1.y, k), z: lerp(c0.z, c1.z, k), lx: lerp(l0.x, l1.x, k), ly: lerp(l0.y, l1.y, k), lz: lerp(l0.z, l1.z, k), fov: lerp(46, 42, k) };
    }); }
    if (st.swing >= 1) {
      st.close = (st.close || 0) + dt;
      if (!st.landed) { st.landed = true; sfx(E, 'bump', 0.8); spray(E, M).burst(b.x, b.y + 0.1, b.z, 12, 0.45); REAL.act(M, s, E, 'winch', st.box); }
      if (st.close > 2.4 && (st.said || st.close > 9)) return 'done';
    }
    return null;
  },
  target(M, s, st) { return st.phase === 'go' ? { ...ANCHOR, radius: 14, label: 'התורן של "הנשר"' } : null; },
  help: (M, s, st) => ({ go: 'התורן בולט מהמים ומסומן במפה (M). מתקרבים עד 20 מטר ועוצרים עם S', mini_dive: 'הפתח באמצע הסיפון. W/A/S/D — לשחות, והתיבה מתחת לקורה', mini_up: 'שוחים אל הפתח המואר, ו-Space למעלה', winch: 'החזק F, והכננת מרימה את התיבה' }[st.phase] || ''),
  objective(M, s, st, E) {
    const k = KEY();
    switch (st.phase) {
      case 'go': { const d = dist(E.pos(), ANCHOR); return d > 500 ? 'G — הפלג אל התורן של "הנשר"' : d < 40 ? 'התקרב לתורן ועצור (S)' : 'הפלג אל התורן של "הנשר"'; }
      case 'ready': return `${k} — קפוץ למים עם הוו`;
      case 'jump': return 'קח אוויר…';
      case 'mini_dive': return st.nearChest ? `${k} — החזק: חבר את הוו לתיבה` : st.pst && st.pst.inside ? 'שחה אל התיבה שמתחת לקורה' : 'צלול אל האונייה, דרך הפתח שבסיפון';
      case 'mini_up': return st.pst && st.pst.inside ? 'צא דרך הפתח — Space למעלה' : 'עלה אל האור — Space';
      case 'winch': return st.w >= 1 ? 'התיבה בסירה!' : st.holding ? `מרים… ${Math.round(st.w * 100)}%` : `${k} — החזק: הרם את התיבה`;
      default: return s.objective;
    }
  },
  exit(M, s, st, E) {
    if (st.S) { interior(E, dive(E, M), false, st.S); st.S = null; }
    if (st.chest) { st.chest.dispose(); st.chest = null; }
    prompt(false); showMeter('air', null); REAL.showBar(null); st.cam.end(); P(E).cameraCut(null);
    P(E).setAction(null, { prop: null }); P(E).puppet(null); lockPlayer(E, false);
    if (st.fade || st.gasp) E.api('ui').fade(false, 200);
    unscope(M, 'dive');
    if (st.line) { st.line.removeFromParent(); st.line.geometry.dispose(); st.line.material.dispose(); }
    // התיבה נשארת על הספסל האחורי של הסירה
    const vid = dolphinVid(E, M);
    if (st.box && st.landed && vid && V(E).object3d(vid)) loadChest(E, vid, st.box); else if (st.box && REAL.cur()) REAL.dropProp(REAL.cur(), st.box);
  },
};
function loadChest(E, vid, box) {
  const c = REAL.rt(E), o = V(E).object3d(vid); if (!o) return;
  o.add(box.group); box.group.position.set(0, 1.44, 1.62); box.group.rotation.set(0, Math.PI, 0); box.state = 'car'; box.vid = vid; if (!c.cargo.includes(box)) c.cargo.push(box);
}
const chestOf = (E) => { const c = REAL.cur(); return c ? c.cargo.find((p) => p.kind === 'chest') || null : null; };

// ================= m20.s3: הבריחה — הרודפים נרתעים מהסלעים =================
const GATE = ROCKS.gate;
const boat_escape = {
  wantsInteract: (M, s, st) => st.phase === 'flinch',
  enter(M, s, st, E) {
    st.phase = 'show'; st.req = BOAT; st.t = 0; st.cam = createCam(E); noYoni(E, M);
    seatInBoat(E, M, { x: ANCHOR.x, z: ANCHOR.z, heading: headingOf(GATE.x - ANCHOR.x, GATE.z - ANCHOR.z) });
  },
  tick(M, s, st, E, dt) {
    st.t += dt; sea(E, st, dt); st.cam.tick(dt); spray(E, M).tick(dt); namePlate(E, M);
    const p = E.pos(), Va = V(E); if (!p.vid) return null;
    if (!chestOf(E)) loadChest(E, p.vid, dressChest(REAL.spawnProp(REAL.rt(E), 'chest', {}, null)));
    if (Va.get(p.vid).damage > 0.75) { Va.repair(p.vid); E.notify('"הדולפין" חזקה יותר ממה שהיא נראית', { ms: 2500 }); }
    const mm = mmBoat(E, M, { x: p.x - 60, z: p.z + 70, heading: headingOf(60, -70) }), v = mm && Va.get(mm);
    if (!v) return null;
    if (!st.placed) {
      // הם ראו את התיבה: באים מאחור, 85 מ'
      st.placed = true; const a = headingOf(GATE.x - p.x, GATE.z - p.z) + Math.PI + 0.5, q = { x: p.x + fwdX(a) * 85, z: p.z + fwdZ(a) * 85 };
      if (E.isWater(q.x, q.z)) Va.teleport(mm, { ...q, heading: headingOf(p.x - q.x, p.z - q.z) });
      if (dist(p, GATE) > 120) Va.teleport(p.vid, { x: p.x, z: p.z, heading: headingOf(GATE.x - p.x, GATE.z - p.z) });
      if (s.say2) E.say(M, s.say2);
      st.cam.track(() => { const o = onBoat(E, mm, 1.9, 2.7, 6.4), w = Va.get(mm) || v, q2 = E.pos(); return { x: o.x, y: Math.max(1.6, o.y), z: o.z, lx: lerp(w.x, q2.x, 0.8), ly: 1.2, lz: lerp(w.z, q2.z, 0.8), fov: 46 }; });
      lockPlayer(E, true);
    }
    const d = dist(p, v);
    if (st.phase === 'show') { Va.setControls(mm, { throttle: 0.8, steer: clamp(wrap(headingOf(p.x - v.x, p.z - v.z) - v.heading) * 2, -1, 1) }); if (st.t > 2.8) { st.phase = 'run'; st.t = 0; st.cam.end(); lockPlayer(E, false); E.stepChanged(M); } return null; }
    if (st.phase === 'run') {
      // רודפים צמוד, אבל לא נוגחים. כשהשחקן רחוק — מאיצים
      if (!st.drv || (st.rt = (st.rt || 0) - dt) <= 0) { st.rt = 1; st.drv = createDriver([[v.x, v.z], [p.x + fwdX(p.heading) * 12, p.z + fwdZ(p.heading) * 12]], { speed: 20 }); }
      const out = st.drv.control(v, dt, d > 90 ? 26 : d > 45 ? 19 : d > 26 ? 15 : 7); out.controls.boost = d > 110 ? 1 : 0; Va.setControls(mm, out.controls);
      if (d > 190) { const a = p.heading + Math.PI + 0.25, q = { x: p.x + fwdX(a) * 120, z: p.z + fwdZ(a) * 120 }; if (E.isWater(q.x, q.z)) Va.teleport(mm, { ...q, heading: headingOf(p.x - q.x, p.z - q.z) }); }
      showMeter('gap', { label: 'הרודפים', k: clamp(1 - (d - 15) / 110), hint: `${Math.round(d)} מ' מאחוריך` });
      // נתקעו על סלע: גל אחד מחזיר למים
      st.stk = p.kmh < 4 && near(p, GATE, 70) ? (st.stk || 0) + dt : 0; if (st.stk > 2.5) { st.stk = 0; E.api('ui').fade(true, 200); Va.teleport(p.vid, { x: 654, z: 2264, heading: headingOf(GATE.x - 654, GATE.z - 2264) }); E.api('ui').fade(false, 500); }
      const inX = Math.abs(p.x - GATE.x) < 46;
      if (st.t > 60 && !st.hint2) { st.hint2 = true; E.notify('המעבר מסומן בין שני הסלעים הגדולים', { ms: 3000 }); }
      if ((st.t > 110 && dist(p, GATE) < 500) || p.z < GATE.z + 6 && (inX || p.z < GATE.z - 45)) {
        st.phase = 'flinch'; st.t = 0; st.pass = inX; showMeter('gap', null);
        // הם מגיעים אל המעבר בדיוק מאחורינו, בכל הכוח. המצלמה בין הסלעים, מסתכלת אחורה אליהם
        Va.teleport(mm, { x: GATE.x - 1, z: GATE.z + 37, heading: 0 }); if (Va.push) for (let i = 0; i < 15; i++) Va.push(mm, 0, -1);
        st.path = createDriver([[p.x, p.z], [GATE.x + 6, GATE.z - 60], [672, 2080], [676, 1960], [676, 1800]], { speed: 18 }); lockPlayer(E, true);
        st.cam.track((q3, t) => { const w = Va.get(mm) || v; return { x: GATE.x + 6.5 - t * 0.5, y: 1.9 + t * 0.2, z: GATE.z - 9, lx: lerp(GATE.x - 1, w.x, 0.8), ly: 1.7, lz: w.z, fov: lerp(46, 31, smooth((t - 0.3) / 1.3)) }; });
        REAL.act(M, s, E, 'rocks', null); E.stepChanged(M);
      }
      return null;
    }
    if (st.phase === 'flinch') {
      // יוסף ממשיך ישר בזמן המבט לאחור (קצר), ואז ההגה חוזר אליו
      Va.setControls(p.vid, st.path.control(Va.get(p.vid), dt, 17).controls);
      const S = ROCKS.shoal, t = st.t;
      if (t < 0.7) Va.setControls(mm, { throttle: 1 });
      else if (t < 3) { Va.setControls(mm, { brake: 1, steer: -1 }); if (Va.push && v.speed > 3) Va.push(mm, -fwdX(v.heading) * 9 * dt, -fwdZ(v.heading) * 9 * dt); if (!st.sp && t > 0.95) { st.sp = true; const o = onBoat(E, mm, 0, 0.2, -3.2); spray(E, M).burst(o.x, 0.2, o.z, 44, 1.5); sfx(E, 'splash', 0.8); } } else {
        // פונים שמאלה, אל המים הרדודים של האי — ועולים על שרטון
        const at = near(v, S, 9), e = wrap(headingOf(S.x - v.x, S.z - v.z) - v.heading); Va.setControls(mm, { throttle: at || st.ground ? 0 : 1, steer: clamp(e * 2.2, -1, 1), brake: at || st.ground ? 1 : 0 });
        if (!st.ground && t > 3.6 && (v.speed < 1.2 || at)) { st.ground = true; const o = onBoat(E, mm, 0, 0, -3); spray(E, M).burst(o.x, 0.5, o.z, 30, 1); sfx(E, 'bump', 0.9); }
      }
      if (t > 3 && !st.near2) {
        // חיתוך: הם בורחים שמאלה מהסלעים — ועולים על השרטון של האי. מהחוף, מולם
        st.near2 = true; Va.teleport(mm, { x: S.x + 24, z: S.z + 1.5, heading: -Math.PI / 2 }); if (Va.push) for (let i = 0; i < 11; i++) Va.push(mm, -1, 0);
        st.cam.track((q3, t2) => { const w = Va.get(mm) || v; return { x: S.x - 7, y: 2.6, z: S.z + 9 - t2 * 0.6, lx: w.x + 1, ly: 1.1, lz: w.z, fov: 48 }; });
      }
      if (t > 7.4 || (t > 1 && st.skip)) { st.phase = 'home'; st.t = 0; st.cam.end(); lockPlayer(E, false); E.notify(st.pass ? 'הם על השרטון. אתה — לא' : 'הם ניסו לקצר בין הסלעים, ונשארו שם', { kind: 'ok', ms: 3500 }); E.stepChanged(M); }
      return null;
    }
    // 'home': מפליגים הביתה אל תוך הזריחה, ואחרי כמה שניות — המזח
    Va.setControls(mm, { brake: 1, handbrake: 1 });
    const dk = st.dk || (st.dk = marinaDock(E));
    if (st.cut) { st.cut += dt; return st.cut > 0.8 ? 'done' : null; }
    if (dist(p, dk) < 26 || st.t > 11) { st.cut = 0.001; E.api('ui').fade(true, 500); }
    return null;
  },
  save: (st) => ({ home: st.phase === 'home' }),
  restore(M, s, st, E, d) { if (d && d.home) { st.phase = 'home'; st.placed = true; st.t = 0; const mm = mmBoat(E, M, { ...ROCKS.shoal, heading: -1.2 }); if (mm) V(E).setControls(mm, { brake: 1 }); } },
  interact(M, s, st) { if (st.phase === 'flinch') { st.skip = true; return true; } return false; },
  target(M, s, st, E) {
    if (st.phase === 'run') return { x: GATE.x, z: GATE.z + 4, radius: 10, label: 'המעבר בין הסלעים' };
    if (st.phase === 'home' && !st.cut) { const d = st.dk || marinaDock(E); return { x: d.x, z: d.z, radius: 22, label: 'המרינה' }; }
    return null;
  },
  objective(M, s, st) { return st.phase === 'show' ? 'הם ראו את התיבה!' : st.phase === 'run' ? 'ברח בין הסלעים שליד האי' : st.phase === 'flinch' ? 'הם נרתעים!' : 'הפלג הביתה, למרינה'; },
  exit(M, s, st, E) {
    st.cam.end(); showMeter('gap', null); lockPlayer(E, false);
    if (st.cut) { const p = E.pos(), d = st.dk; if (st.cut > 0.7 && p.vid && dist(p, d) > 5) V(E).teleport(p.vid, { x: d.x, z: d.z, heading: d.heading }); E.api('ui').fade(false, 700); }
  },
};

// ================= m20.s4: התיבה על המזח =================
const pier_chest = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    st.phase = 'off'; st.t = 0; st.cam = createCam(E); st.req = null;
    const d = st.dk = marinaDock(E);
    // המקום על הדק: באמצע הרציף, כמה צעדים לכיוון החוף
    st.spot = d.sz ? { x: d.x + 5, z: d.z + d.sz * (d.edge + 2.4), y: d.deck } : { x: d.x + d.sx * (d.edge + 2.4), z: d.z + 5, y: d.deck };
    st.box = chestOf(E); // בוקר: השמש נמוכה מעל הבניינים (לא קופצים בזמן)
    if (!st.box) { st.box = dressChest(REAL.spawnProp(REAL.rt(E), 'chest', {}, { ...st.spot, h: Math.PI / 2 })); st.phase = 'open'; }
  },
  // יוסף מול התיבה, 1.12 מ' ממרכזה, פנים אליה — גם אם עמד בדיוק על המקום שלה
  stand(st, E) {
    const p = E.pos(), q = st.spot, L = dist(p, q), ux = L > 0.25 ? (p.x - q.x) / L : -1, uz = L > 0.25 ? (p.z - q.z) / L : 0;
    st.me = { x: q.x + ux * 1.12, z: q.z + uz * 1.12 }; st.a = headingOf(-ux, -uz); P(E).teleport(st.me.x, st.me.z, st.a);
  },
  boatAt(st, E) { const v = st.box && st.box.vid && V(E).get(st.box.vid); return v ? { x: v.x, z: v.z } : st.dk; },
  tick(M, s, st, E, dt) {
    st.t += dt; sea(E, st, dt); st.cam.tick(dt);
    const p = E.pos(), c = REAL.rt(E), sp = st.spot;
    if (st.phase === 'off') { // ממתינים שיוסף יסיים לרדת לדק (תנועת היציאה מהסירה), ורק אז ניגשים לתיבה
      if (!p.vid && !st.out) E.stepChanged(M); st.out = p.vid ? 0 : (st.out || 0) + dt; if (st.out > 1.8) { st.phase = 'pick'; E.stepChanged(M); } return null; }
    if (st.phase === 'pick') { const b = pier_chest.boatAt(st, E); REAL.setMark(c, b.x, b.z, 2.2, false, 0.3); return null; }
    if (st.phase === 'carry') { REAL.setMark(c, sp.x, sp.z, 1.0, true, sp.y); return null; }
    if (st.phase === 'open') { REAL.setMark(c, sp.x, sp.z, 0.8, false, sp.y); return null; }
    // look: המכסה נפתח, ויוסף מרים את חצי המפה אל האור
    const b = st.box;
    if (!st.map) b.open(clamp((st.t - 0.7) / 1.5));
    if (st.t > 2.7 && !st.map) {
      b.open(1); b.inside.visible = false;
      st.map = REAL.spawnProp(c, 'paper', { kind: 'map_half', w: 0.44, d: 0.3 }, null); c.hand = st.map;
      P(E).setAction('give', { prop: st.map.group, dy: 0.12 }); if (st.map.sheet) { st.map.sheet.rotation.x = -0.55; st.map.sheet.castShadow = false; if (b.mapMat) st.map.sheet.material = b.mapMat; } // הקלף שהיה בתיבה
      REAL.act(M, s, E, 'take', st.map); pier_chest.shot(st, 1);
    }
    // מקרוב: חצי המפה ממלא את המסך
    if (st.map && st.t > 4.4 && !st.zoom) { st.zoom = true; const g = st.map.sheet || st.map.group, w = new THREE.Vector3(), fx = fwdX(st.a), fz = fwdZ(st.a), rx = Math.cos(st.a), rz = Math.sin(st.a); st.cam.track((_t, t) => { g.getWorldPosition(w); const k = lerp(1.25, 1, smooth(t / 1.4)); return { x: w.x - (fx * 0.07 - rx * 0.03) * k, y: w.y + 0.62 * k, z: w.z - (fz * 0.07 - rz * 0.03) * k, lx: w.x, ly: w.y, lz: w.z, fov: 42 }; }); }
    if (st.t > 1.6 && !st.said) { st.said = true; E.say(M, { kind: s.kind || 'scene', lines: s.lines || [] }, () => { st.fin = true; }); }
    return st.fin && st.t > 7.2 ? 'done' : null;
  },
  shot(st, n) {
    const q = st.spot, a = st.a, y = q.y, rx = Math.cos(a), rz = Math.sin(a), fx = fwdX(a), fz = fwdZ(a), m = st.me; // a — הכיוון מיוסף אל התיבה
    if (n === 0) { // מהצד של יוסף: הוא, המנעול, והמכסה שנפתח ממנו והלאה
      const C = (side, f, h, lf, ly, fov) => ({ x: q.x + rx * side + fx * f, y: y + h, z: q.z + rz * side + fz * f, lx: q.x + fx * lf, ly: y + ly, lz: q.z + fz * lf, fov });
      st.cam.go(C(2.7, -0.7, 1.5, -0.45, 0.7, 46), C(1.75, -0.75, 1.55, -0.3, 0.5, 46), 2.6);
    }
    else st.cam.go({ x: m.x - fx * 0.55 + rx * 1.0, y: y + 1.95, z: m.z - fz * 0.55 + rz * 1.0, lx: m.x + fx * 0.6 + rx * 0.1, ly: y + 1.12, lz: m.z + fz * 0.6 + rz * 0.1, fov: 46 }, { x: m.x - fx * 0.25 + rx * 0.62, y: y + 1.82, z: m.z - fz * 0.25 + rz * 0.62, lx: m.x + fx * 0.62 + rx * 0.12, ly: y + 1.14, lz: m.z + fz * 0.62 + rz * 0.12, fov: 40 }, 7);
  },
  interact(M, s, st, E) {
    const p = E.pos(), c = REAL.rt(E); if (p.vid) { if (!pier_chest.aboard(st, E)) return false; P(E).exit(); return true; } // גם F מוריד למזח
    if (st.phase === 'pick' && near(p, pier_chest.boatAt(st, E), 6)) {
      c.cargo = c.cargo.filter((q) => q !== st.box); st.box.state = 'carry'; st.box.vid = null; c.hand = st.box; P(E).setAction('carryHeavy', { prop: st.box.group }); REAL.act(M, s, E, 'unload', st.box); st.phase = 'carry'; sfx(E, 'pickup', 0.7); E.stepChanged(M); return true;
    }
    if (st.phase === 'carry' && near(p, st.spot, 2.4)) {
      P(E).setAction(null, { prop: null }); c.hand = null; if (dist(p, st.spot) < 1.12) pier_chest.stand(st, E); /* לא מניחים אותה על הרגליים */ { const w = E.pos(); REAL.placeAt(c, st.box, { ...st.spot, h: headingOf(st.spot.x - w.x, st.spot.z - w.z) }); } st.box.state = 'placed'; REAL.act(M, s, E, 'place', st.box); st.phase = 'open'; sfx(E, 'bump', 0.6); E.stepChanged(M); return true;
    }
    if (st.phase === 'open' && near(p, st.spot, 2.4)) {
      st.phase = 'look'; st.t = 0; REAL.setMark(c, null); { const b = typeof document !== 'undefined' && document.querySelector('.tcui .banner'); if (b) b.classList.remove('on'); } // כותרת שנשארה (הניצחון במירוץ) לא יושבת על התמונה
      lockPlayer(E, true);
      pier_chest.stand(st, E);
      REAL.placeAt(c, st.box, { ...st.spot, h: st.a }); P(E).setAction('inspect'); REAL.act(M, s, E, 'inspect', st.box); pier_chest.shot(st, 0); E.stepChanged(M); return true;
    }
    return false;
  },
  // עדיין בסירה (או ברכב) ליד המזח: קודם יורדים. שמירה שנטענה כשיוסף בסירה פותחת ישר בשלב התיבה, ו-F לא עשה שם כלום
  aboard(st, E) { const p = E.pos(); return !!p.vid && (st.phase === 'off' || dist(p, st.spot) < 25); },
  target(M, s, st, E) {
    const p = E.pos();
    if (pier_chest.aboard(st, E)) return null;
    if (st.phase === 'pick') { const b = pier_chest.boatAt(st, E); return near(p, b, 5.6) ? null : { x: b.x, z: b.z, radius: 4.5, label: 'התיבה' }; }
    if (st.phase === 'carry' || st.phase === 'open') return near(p, st.spot, 2.1) ? null : { x: st.spot.x, z: st.spot.z, radius: 1.4, label: st.phase === 'carry' ? 'המקום על המזח' : 'התיבה' };
    return null;
  },
  objective(M, s, st, E) {
    const k = KEY(), t = pier_chest.target(M, s, st, E);
    if (pier_chest.aboard(st, E) && st.phase !== 'look') return 'E — רד מהסירה למזח';
    if (st.phase === 'off') return 'גש אל הסירה';
    if (st.phase === 'pick') return t ? 'גש אל הסירה' : `${k} — הרם את התיבה`;
    if (st.phase === 'carry') return t ? 'שא את התיבה אל המזח' : `${k} — הנח את התיבה`;
    if (st.phase === 'open') return t ? 'גש אל התיבה' : `${k} — פתח את התיבה`;
    return s.objective;
  },
  exit(M, s, st, E) { st.cam.end(); P(E).setAction(null, { prop: null }); lockPlayer(E, false); if (REAL.cur()) REAL.setMark(REAL.cur(), null); },
};

export { mmBoat };
export const HANDLERS = { to_boat, wreck_dive, boat_escape, pier_chest };
export const HOOKS = { 'm20.s1': race1 };
