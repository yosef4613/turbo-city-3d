// משימות המוסך — הצי בתנועה (מכונה 60): g_tow (הגרר החדש, והאמבולנס על המשטח שלו, g3) · g_convoy (השיירה והשלט שעף, g4) · g_gate (הכניסה למתחם, g4) ·
// g_parade (כל הצי יוצא לקריאות, g5) · g_finale (התצפית, g5). העזרים: ch7_kit.js, ch7_garage.js.
import * as THREE from 'three';
import {
  REAL, D, clamp, lerp, smooth, fwdX, fwdZ, headingOf, wrap, KEY, rel, gy, P, V, N, quiet, sfx, lock, cine, dip,
  createCam, shotOf, Boxes, disposeTree, world, scene, lane, along, createConvoy,
} from './ch7_kit.js';
import { box as cube, cyl, mat, beam } from '../jobs/fx.js';
import { site, spot, floorY, setTod, tod, route, wayOut, atSite, cargoOf, ensureCargo, loader, leadTruck, ownCar, W_drop, rideAlong, SETS, link } from './ch7_garage.js';

const runs = (p) => { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return c; };
const left = (E, a, b) => { const r = route(E, a, b); return runs(r)[r.length - 1]; };

// ==================== g_tow ====================
// האמבולנס (6.4 מ') עולה ברמפות על המשטח של הגרר הארוך, ונשאר עליו כל הדרך (vehicles.attachTow + towSlide, כמו jobs/tow.js).
// כאן רק הציור: הרמפות והכבל בזמן ההעלאה, והרצועות אחריה
const TOW = 'turbo_flatbed', UP_S = 4.2;
const climb = (k) => smooth(clamp((k - 0.12) / 0.86));
function bed(W, E, tow, amb) {
  const T = V(E).spec(TOW), A = V(E).spec('ambulance'), half = T.len / 2, deck = T.bed.gc + 1.02, g = new THREE.Group(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const steel = mat('#8b9197', { m: 0.6, r: 0.45 }), dark = mat('#1c2025', { r: 0.6 }), band = mat('#e8a516', { r: 0.8 });
  const ramps = [0, 1].map(() => cube(0.5, 0.05, 1, steel)), wire = cyl(1, 1, dark), straps = [0, 1, 2, 3].map(() => cyl(1, 1, band));
  for (const o of [...ramps, wire, ...straps]) { o.visible = false; g.add(o); } W.root.add(g);
  const st = { open: 0, k: 0, up: false }, at = (v, o, x, y, z) => o.localToWorld(v.set(x, y, z));
  const off = W.frame((dt) => {
    const t = V(E).object3d(tow), c = V(E).object3d(amb); if (!t || !c) { g.visible = false; return; } g.visible = true;
    st.open = clamp(st.open + (st.up ? -dt : dt) * 1.8);
    ramps.forEach((o, i) => {
      o.visible = st.open > 0.02; if (!o.visible) return; const x = (i ? 1 : -1) * 0.8;
      at(a, t, x, deck - 0.02, half); at(b, t, x, deck + (0.03 - deck) * smooth(st.open), half + 3.1 * (0.35 + 0.65 * st.open));
      o.position.lerpVectors(a, b, 0.5); o.scale.z = a.distanceTo(b); o.lookAt(b);
    });
    wire.visible = false; if (!st.up) beam(wire, at(a, t, 0, deck + 0.2, T.bed.head + 0.45), at(b, c, 0, 0.42, -A.len / 2 + 0.05), 0.017);
    straps.forEach((o, i) => { o.visible = false; if (!st.up) return; const sx = i % 2 ? 1 : -1, sz = i < 2 ? -1 : 1; at(a, c, sx * (A.w / 2 - 0.05), 0.55, (sz * A.wb) / 2); t.worldToLocal(b.copy(a)); at(b, t, sx * T.w * 0.48, deck + 0.08, Math.min(half - 0.08, b.z + sz * 0.5)); beam(o, a, b, 0.028); });
  });
  return { st, end() { off(); g.removeFromParent(); } };
}
// אדים מהמנוע (פססס)
function steam(W, E, vid) {
  const m = new THREE.MeshBasicMaterial({ color: 0xf2f4f5, transparent: true, opacity: 0.3, depthWrite: false }), geo = new THREE.SphereGeometry(0.5, 8, 6), g = new THREE.Group(), L = []; let t = 0;
  for (let i = 0; i < 7; i++) { const q = new THREE.Mesh(geo, m); L.push([q, i / 7]); g.add(q); } W.root.add(g);
  const off = W.frame((dt) => { t += dt; const v = V(E).get(vid); if (!v) return; const q = rel({ x: v.x, z: v.z, h: v.heading }, 0.1, 2.6); g.position.set(q.x, (v.y || 0) + 1.25, q.z); for (const [s, o] of L) { const k = (t * 0.45 + o) % 1; s.position.set(Math.sin(o * 20 + t) * 0.25 * k, k * 2.1, Math.cos(o * 14) * 0.2 * k); s.scale.setScalar(0.25 + k * 1.0); s.visible = k < 0.9; } });
  return () => { off(); g.removeFromParent(); geo.dispose(); m.dispose(); };
}
// הגרר נעמד לפני האמבולנס, עם הגב אליו, והכבל מחובר
function hookUp(st, E, W) {
  const T = V(E).spec(TOW), A = V(E).spec('ambulance'), q = rel(st.at, 0, T.len / 2 + 3.1 + A.wb / 2 + 0.3);
  dip(E, true, 90); quiet(() => { E.api('traffic').clearArea(q.x, q.z, 9); E.api('city').parkedClear([q, rel(st.at, 0, 5), rel(st.at, 0, 14)], 4); });
  V(E).teleport(W.mem.tow, { x: q.x, z: q.z, heading: st.at.h }); V(E).setControls(W.mem.tow, { brake: 1, handbrake: 1 }); V(E).teleport(W.mem.amb, { x: st.at.x, z: st.at.z, heading: st.at.h });
  { const p = E.pos(), s2 = rel(st.at, 3.4, 6.2), d = D(p, q); if (d < 7 || D(p, st.at) < 3) quiet(() => P(E).teleport(s2.x, s2.z, st.at.h - Math.PI / 2)); } // מי שירד בדיוק איפה שהגרר נעמד
  st.up = 0; V(E).attachTow(W.mem.tow, W.mem.amb, { slide: true }); st.B = bed(W, E, W.mem.tow, W.mem.amb); dip(E, false, 380);
}
const g_tow = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    const W = (st.W = world(M, E)), f = site(E, 3); st.phase = 'truck'; st.req = null; if (SETS[s.set]) SETS[s.set](M, s, st, E);
    const a = W.mem.tow && V(E).get(W.mem.tow); if (!a) W.mem.tow = ownCar(W, E, TOW) || W.car(TOW, atSite(f, -13.6, 5.5)); quiet(() => V(E).detachTow(W.mem.tow)); quiet(() => V(E).setLights(W.mem.tow, true));
    const r = (st.at = (() => { const q = E.env().net.nearest(s.at.x, s.at.z, { maxDist: 80 }); const h = s.at.h; const w = rel({ x: q.x, z: q.z, h }, 2.9, 0); return { x: w.x, z: w.z, h }; })());
    const old = W.mem.amb && V(E).get(W.mem.amb); if (!old) W.mem.amb = W.car('ambulance', { x: r.x, z: r.z, heading: r.h }); else V(E).teleport(W.mem.amb, { x: r.x, z: r.z, heading: r.h }); W.drop0 = null; quiet(() => V(E).setLights(W.mem.amb, true));
    st.puff = steam(W, E, W.mem.amb); st.hosp = spot(E, s.hospital); st.hr = E.place(s.hospital, 'road');
    const folk = [['shmuel', [3.0, 2.2]], ['g3_father', [3.4, 0.7], 'man'], ['g3_kid', [2.6, 0.3], 'child']]; st.folk = folk.map((q) => q[0]);
    for (const [id, at, look] of folk) { const q = rel(r, ...at); W.npc(id, { ...q, h: r.h - Math.PI / 2 }, { look }); }
  },
  tick(M, s, st, E, dt) {
    const W = st.W, p = E.pos(), v = V(E).get(W.mem.tow), c = REAL.rt(E); st.t = (st.t || 0) + dt;
    if (!v || ((v.damage || 0) >= 0.99)) { if (p.vid !== W.mem.tow) { W.drop(W.mem.tow); const q = REAL.roadNear(E, p) || p; W.mem.tow = W.car(TOW, { x: q.x + 3, z: q.z, heading: q.heading || 0 }); if (st.B) { st.B.end(); st.B = null; st.up = 0; V(E).teleport(W.mem.amb, { x: st.at.x, z: st.at.z, heading: st.at.h }); st.phase = 'drive'; } } else return { fail: 'wrecked' }; return null; }
    if (st.phase === 'truck') { st.req = null; if (p.vid === W.mem.tow) { st.phase = 'drive'; E.stepChanged(M); } return null; }
    if (st.phase === 'drive') {
      if (p.vid !== W.mem.tow && !(D(p, st.at) < 30)) { st.phase = 'truck'; return null; }
      REAL.setMark(c, null); if ((st.pf = (st.pf || 0) - dt) < 0 && D(p, st.at) < 60) { st.pf = 3; sfx(E, 'airBrake', 0.4); quiet(() => N(E).wave('shmuel', true)); }
      if (D(p, st.at) < 20 && (!p.vid || p.kmh < 5)) { st.phase = 'hook'; st.req = { foot: true }; st.prog = 0; E.stepChanged(M); } return null;
    }
    if (st.phase === 'hook') {
      // הידית בצד הגרר, מאחור: מחזיקים F, הרמפות נפתחות, והכננת מושכת את האמבולנס אל המשטח
      const f = rel(st.at, 1.2, 6.2), stand = (st.stand = rel(st.at, 2.35, 6.2)); quiet(() => N(E).wave('shmuel', false)); st.req = p.vid ? { foot: true } : null;
      if (!st.B && !p.vid) hookUp(st, E, W);
      if (!st.holding) REAL.setMark(c, stand.x, stand.z, 1.3); else REAL.setMark(c, null);
      st.holdSec = UP_S; const near = D(p, stand) <= 2.2;
      if (REAL.holdTick(M, s, st, E, dt, near, { seconds: UP_S, label: 'מעלה את האמבולנס על הגרר', camDist: 7.5, focus: { x: f.x, z: f.z, y: gy(E, f.x, f.z) + 1.2 }, onProgress(k) { st.up = Math.max(st.up || 0, k); quiet(() => V(E).towSlide(W.mem.tow, climb(st.up))); if (Math.floor(k * 7) !== st.bk) { st.bk = Math.floor(k * 7); sfx(E, 'clank', 0.4); } } })) {
        REAL.setMark(c, null); V(E).towSlide(W.mem.tow, 1); st.B.st.up = true; if (st.puff) { st.puff(); st.puff = null; } dip(E, true, 120); quiet(() => P(E).enter(W.mem.tow, true));
        const n = N(E); if (n) { quiet(() => n.board('g3_kid', { vid: W.mem.tow, seat: 'front', instant: true, kid: true, hurt: true, priority: 5 })); quiet(() => n.board('shmuel', { vid: W.mem.amb, seat: 'front', instant: true, priority: 5 })); } W.gone('g3_father');
        st.phase = 'tow'; st.left = s.time || 180; st.req = null; REAL.act(M, s, E, 'install', { kind: 'hitch' }); E.notify('האמבולנס על הגרר וקשור — לבית החולים!', { kind: 'ok', urgent: true }); dip(E, false, 380); st.kid = 0; E.stepChanged(M);
      }
      return null;
    }
    if (st.phase === 'tow') {
      st.left -= dt; if (st.kid != null && p.kmh > 12 && (st.kid += dt) > 4) { st.kid = null; if (s.onHook) E.say(M, s.onHook); } if (st.left <= 0) return { fail: 'time' };
      if (D(p, st.hr) <= 18 && p.kmh < 7 && p.vid === W.mem.tow) { st.phase = 'talk'; st.t = 0; dip(E, true, 160); E.stepChanged(M); } return null;
    }
    if (st.phase === 'talk') {
      if (!st.sc) { if (st.t < 0.3) return null; const h = v.heading, at = { x: v.x, z: v.z, h }; quiet(() => N(E).unride('g3_kid')); quiet(() => N(E).unride('shmuel')); quiet(() => P(E).exit()); const w = rel(at, 4.2, -3.2); st.sc = scene(M, E, W, { at: { ...w, h: h + Math.PI / 2 }, cast: [{ char: 'yosef', to: [-1.6, 0.2], look: 'shmuel' }, { char: 'shmuel', to: [0.1, 0.9], look: 'yosef', stay: true }, { char: 'g3_father', to: [1.5, 1.1], look: 'g3_kid', as: 'man', stay: true }, { char: 'g3_kid', from: [0.6, -1.2], to: [0.9, 0.2], look: 'shmuel', as: 'child', stay: true }], open: { cam: [-3.4, 1.9, 5.4, 0.2, 1.1, 0, 52], sec: 1.4 } }, s.lines || []); st.sc.start(); dip(E, false, 300); }
      return st.sc.tick(dt) ? 'done' : null;
    }
    return null;
  },
  interact(M, s, st, E) { return st.phase === 'hook' && st.stand && D(E.pos(), st.stand) <= 2.8 ? REAL.holdStart(M, s, st, E) : false; },
  target(M, s, st, E) { const v = V(E).get(st.W.mem.tow), p = E.pos(); if (st.phase === 'truck') return v && { x: v.x, z: v.z, radius: 4, label: 'הגרר של טורבו' }; if (st.phase === 'drive') return { x: st.at.x, z: st.at.z, radius: 15, label: 'האמבולנס' }; if (st.phase === 'hook') return st.stand && D(p, st.stand) > 2 ? { x: st.stand.x, z: st.stand.z, radius: 1.5, label: 'ידית הכננת' } : null; if (st.phase === 'tow' && p.vid !== st.W.mem.tow) return v && { x: v.x, z: v.z, radius: 4, label: 'הגרר' }; if (st.phase === 'tow') return { x: st.hr.x, z: st.hr.z, radius: 18, label: 'בית החולים' }; return null; },
  objective(M, s, st, E) { if (st.phase === 'truck') return `היכנס לגרר החדש של טורבו (${KEY('use')})`; if (st.phase === 'drive') return 'סע אל האמבולנס ועצור לידו'; if (st.phase === 'hook') return REAL.holdObjective(st, st.stand && D(E.pos(), st.stand) > 2.2 ? 'לך אל ידית הכננת, בצד הגרר' : null, 'העלה את האמבולנס על הגרר'); if (st.phase === 'tow' && E.pos().vid !== st.W.mem.tow) return `היכנס לגרר (${KEY('use')})`; if (st.phase === 'tow') { const q = Math.ceil(st.left); return `הבא את האמבולנס לבית החולים · ${Math.floor(q / 60)}:${String(q % 60).padStart(2, '0')}`; } return s.objective; },
  timeLeft: (M, s, st) => (st.phase === 'tow' ? Math.max(0, st.left) : null),
  exit(M, s, st, E) { if (st.sc) st.sc.stop(); if (st.B) st.B.end(); if (st.phase === 'hook') quiet(() => V(E).detachTow(st.W.mem.tow)); if (st.puff) st.puff(); REAL.holdEnd(st, E, true); REAL.setMark(REAL.rt(E), null); if (st.phase === 'talk') { dip(E, false, 200); } else for (const id of st.folk || []) { quiet(() => N(E).unride(id)); st.W.gone(id); } },
};

// ==================== g_convoy ====================
function followers(W, E, lead, types) {
  // הכלים מאחורי המשאית, על הכביש שמאחוריה
  const v = V(E).get(lead), at = { x: v.x, z: v.z, h: v.heading }, C = createConvoy(E, { gap: 14, first: 14 }), back = rel(at, 0, -150), r = route(E, back, at); let tr = r.length > 2 && left(E, back, at) < 230 ? lane(r, 2.6) : null;
  if (!tr) { tr = []; for (let k = 90; k >= 0; k -= 5) { const q = rel(at, 0, -k); tr.push([q.x, q.z]); } }
  tr = tr.filter((q) => Math.hypot(q[0] - at.x, q[1] - at.z) > 6); tr.push([at.x, at.z]); C.trail(tr); C.lead(lead); const L = C.length(), R = runs(tr);
  types.forEach((t, i) => { const s = Math.max(1, L - C.gap * (i + 1)), q = along(tr, R, s), vid = W.car(t, q); if (vid) { C.add(vid, s); if (t === 'ambulance') quiet(() => V(E).setSiren(vid, true)); } });
  return C;
}
const lowQ = (E) => quiet(() => E.api('render').quality()) === 'low';
function thin(W, E, d) { const T = E.api('traffic'), was = quiet(() => T.density()); quiet(() => T.setDensity(d)); const Q = E.api('police'); quiet(() => { Q.setEnabled(false); if (Q.clear) Q.clear('convoy'); }); // בשיירה — בלי מרדף משטרה על נגיעה
  let on = true; const back = () => { if (!on) return; on = false; if (Number.isFinite(was)) quiet(() => T.setDensity(was)); quiet(() => Q.setEnabled(true)); }; W.onEnd(back); return back; }
// המשאית נפלה למים (פינתה רחב מדי ליד גשר, נדחפה): מוציאים אותה אל המקום היבש האחרון על הכביש, והשיירה ממשיכה. קודם — "הרכב הושבת" ונכשלים
function dryOut(M, s, st, E, v, dt) {
  if (st.undip > 0 && (st.undip -= dt) <= 0) dip(E, false, 500);
  const tm = quiet(() => V(E).telemetry(st.vid)) || {};
  if (!tm.inWater) {
    st.wet = 0; if ((st.dt = (st.dt || 0) - dt) < 0 && E.pos().vid === st.vid) { st.dt = 1; const q = E.env().net.nearest(v.x, v.z, { maxDist: 9 }); if (q && !q.bridge) { st.dry = st.dry2; st.dry2 = { x: q.x, z: q.z, heading: Math.cos(q.heading - v.heading) < 0 ? q.heading + Math.PI : q.heading }; } }
    return false;
  }
  if ((st.wet = (st.wet || 0) + dt) < 0.9) return true;
  st.wet = 0; const r = REAL.roadNear(E, v) || v, q = st.dry || st.dry2 || { x: r.x, z: r.z, heading: r.heading || 0 };
  dip(E, true, 150); V(E).teleport(st.vid, q); V(E).repair(st.vid); if (E.pos().vid !== st.vid) quiet(() => P(E).enter(st.vid, true)); st.undip = 0.35;
  if (!st.wetSaid && s.onWater) { st.wetSaid = true; E.say(M, s.onWater); }
  return true;
}
const CONVOY = ['tow', 'ambulance', 'pickup', 'taxi'];
const g_convoy = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    const W = (st.W = world(M, E)); st.phase = 'roll'; st.to = spot(E, s.to); st.t = 0; st.vid = leadTruck(W, E, E.pos()); ensureCargo(W, E, s.items, st.vid); st.req = null; if (SETS[s.set]) SETS[s.set](M, s, st, E);
    quiet(() => V(E).setLights(st.vid, true)); st.C = followers(W, E, st.vid, CONVOY.slice(0, lowQ(E) ? 3 : 4)); W.mem.convoy = st.C; st.back = thin(W, E, 0.35); st.d0 = left(E, E.pos(), st.to); st.dl = st.d0; if (st.d0 < 500) st.flown = true;
    if (s.weather) E.weather(s.weather);
  },
  tick(M, s, st, E, dt) {
    const W = st.W, p = E.pos(), v = V(E).get(st.vid); st.C.tick(dt); st.t += dt; rideAlong(st, E);
    if (v && dryOut(M, s, st, E, v, dt)) return null;
    if (!v || (v.damage || 0) >= 0.99) return { fail: 'wrecked' };
    if ((st.rt = (st.rt || 0) - dt) < 0) { st.rt = 1; st.dl = left(E, v, st.to); }
    if (st.phase === 'roll') {
      st.req = null; if (p.vid !== st.vid) { if (!p.vid) V(E).setControls(st.vid, { brake: 1, handbrake: 1 }); return null; }
      if (!st.said && st.t > 9 && p.kmh > 15 && !E.busy(M)) { st.said = true; if (s.radio) E.say(M, s.radio); }
      if (!st.flown && st.dl < st.d0 * 0.56 && p.kmh > 24) { const q = E.env().net.nearest(p.x, p.z, { maxDist: 14 }); if (q && !q.bridge) { g_convoy.gust(M, s, st, E, v); return null; } }
      return D(v, st.to) <= 15 && p.kmh < 12 && p.vid === st.vid ? 'done' : null;
    }
    if (st.phase === 'gust') { st.fly(dt); return null; }
    if (st.phase === 'stop') {
      for (const c of st.C.cars) quiet(() => V(E).setLights(c.vid, Math.floor(st.t * 2.4) % 2 === 0));
      if (!st.L) { if (!p.vid || (D(p, st.fall) < 32 && p.kmh < 5)) { st.L = loader(M, s, st, E, W, [st.sign], { vid: () => st.vid }); E.stepChanged(M); } else return null; }
      st.L.tick(dt); if (!st.L.done()) return null;
      st.sign.p.group.visible = true; for (const c of st.C.cars) quiet(() => V(E).setLights(c.vid, true)); st.phase = 'roll'; st.req = null; if (s.onSign) E.say(M, s.onSign); E.stepChanged(M); return null;
    }
    return null;
  },
  // משב רוח: השלט ניתק מהגג, עף קדימה מעל המשאית, מתהפך ונופל בשוליים
  gust(M, s, st, E, v) {
    const W = st.W, it = cargoOf(W).find((q) => q.spec.roof); st.flown = true; if (!it) return; const g = it.p.group, a = new THREE.Vector3(); g.getWorldPosition(a);
    const r = route(E, v, st.to), R = runs(r), q = along(r, R, Math.min(R[R.length - 1] - 5, 46)), w = rel({ x: q.x, z: q.z, h: q.heading }, 5.4, 0); st.fall = { x: w.x, z: w.z }; const y1 = gy(E, w.x, w.z), h0 = v.heading;
    W_drop(W, it); it.state = 'fly'; it.vid = null; it.p.state = 'world'; REAL.rt(E).root.add(g); g.position.copy(a); st.sign = it; st.phase = 'gust'; st.t = 0; sfx(E, 'whoosh', 1); sfx(E, 'clank', 0.6);
    // עלים שהרוח סוחפת
    const lv = new THREE.Group(), LF = []; for (let i = 0; i < 16; i++) { const m = new Boxes().add(0.22, 0.02, 0.14, 0, 0, 0, i % 3 ? '#7d8a3c' : '#b9822f').mesh(); lv.add(m); LF.push([m, (i * 37) % 17 - 8, (i * 13) % 5, (i * 7) % 11]); } W.root.add(lv);
    let k = 0; E.say(M, s.onFly);
    st.fly = (dt) => { k += dt / 2.7; const e = clamp(k), arc = Math.sin(e * Math.PI) * 6.5; g.position.set(lerp(a.x, w.x, e), lerp(a.y, y1 + 0.5, e * e) + arc, lerp(a.z, w.z, e)); g.rotation.set(-1.5 + e * 11, -h0 + e * 5, e * 7); for (const [m, x, y, z] of LF) { const q2 = rel({ x: v.x, z: v.z, h: h0 }, x, -8 + z + e * 60); m.position.set(q2.x, gy(E, v.x, v.z) + 1 + y + Math.sin(e * 9 + x) * 0.8, q2.z); m.rotation.set(e * 20 + x, e * 13, 0); } if (e < 1) return; disposeTree(lv); g.position.set(w.x, y1 + 0.02, w.z); g.rotation.set(-0.35, -h0 + 0.7, 0.05); sfx(E, 'clank', 0.8); sfx(E, 'place', 0.7); it.state = 'shop'; it.p.state = 'shop'; st.phase = 'stop'; st.t = 0; E.stepChanged(M); };
    st.leaf = () => disposeTree(lv); E.stepChanged(M);
  },
  interact(M, s, st) { return st.phase === 'stop' && st.L ? st.L.interact() : false; },
  target(M, s, st, E) { if (st.phase === 'gust') return null; if (st.phase === 'stop') return st.L ? st.L.target() : { x: st.fall.x, z: st.fall.z, radius: 26, label: 'השלט הישן' }; const v = V(E).get(st.vid); if (v && E.pos().vid !== st.vid) return { x: v.x, z: v.z, radius: 4, label: 'המשאית של טורבו' }; return { x: st.to.x, z: st.to.z, radius: 15, label: s.where || '' }; },
  objective(M, s, st, E) { if (st.phase === 'gust') return 'השלט עף ברוח!'; if (st.phase === 'stop') return st.L ? st.L.text() : 'עצור ליד השלט'; return E.pos().vid === st.vid ? s.objective : `היכנס למשאית של טורבו (${KEY('use')})`; },
  exit(M, s, st, E) { if (st.L) st.L.drop(); if (st.leaf) st.leaf(); if (st.sign && st.sign.state !== 'car') { REAL.dropProp(REAL.rt(E), st.sign.p); } st.back(); REAL.setMark(REAL.rt(E), null); if (M.st === st && !(st.phase === 'roll')) for (const c of st.C.cars) st.W.drop(c.vid); },
};

// ==================== g_gate: השער נפתח, המצלמה עולה, והשיירה חונה בשורה ====================
// כנפי השער (הזזה) — בין שני עמודי הזהב של הגדר
export function gate(W, E) {
  if (W.mem.gate) return W.mem.gate; const f = site(E, 4), v = f.d / 2, L = [];
  for (const s of [-1, 1]) { const b = new Boxes(); for (let i = 0; i < 9; i++) b.add(0.08, 1.9, 0.08, s * (0.7 + i * 1.5), 0.15, 0, '#5a6068'); b.add(12.9, 0.12, 0.1, s * 6.5, 0.15, 0, '#f5b700').add(12.9, 0.12, 0.1, s * 6.5, 1.98, 0, '#f5b700').add(12.9, 0.5, 0.05, s * 6.5, 0.8, 0, '#0d2238'); const m = b.mesh(), g = new THREE.Group(), q = rel(f, 0, v + 0.35); g.add(m); g.position.set(q.x, gy(E, q.x, q.z), q.z); g.rotation.y = -f.h; g.userData.at = { x: q.x, z: q.z }; W.root.add(g); L.push([m, s]); }
  let k = 0, to = 0; W.frame((dt) => { if (k === to) return; k = to > k ? Math.min(to, k + dt / 2.6) : Math.max(to, k - dt / 2.6); for (const [m, s] of L) m.position.x = s * 12.6 * smooth(k); });
  return (W.mem.gate = { open(on = true) { if (on && !to) sfx(E, 'motor', 0.5); to = on ? 1 : 0; }, set(q) { to = q; k = q; for (const [m, s] of L) m.position.x = s * 12.6 * q; } });
}
const g_gate = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    const W = (st.W = world(M, E)), f = (st.f = site(E, 4)); st.phase = 'film'; st.t = 0; st.cam = createCam(E); st.G = gate(W, E); st.vid = leadTruck(W, E, { x: f.x, z: f.z }); ensureCargo(W, E, s.items, st.vid); hideParked(W, E);
    st.C = W.mem.convoy; if (!st.C) { const q = atSite(f, -5, f.d / 2 + 16, Math.PI); V(E).teleport(st.vid, q); st.C = followers(W, E, st.vid, CONVOY.slice(0, 3)); }
    lock(E, true); cine(true); const y = floorY(E, f, -66, -42, 10, -14); st.at = { ...f, y };
    st.C.cars.forEach((c, i) => { st.C.leave(c.vid, null); });
    const hv = f.d / 2; st.cam.go(shotOf(E, st.at, [-19, 5.4, hv + 31, -3, 2.6, hv, 54]), shotOf(E, st.at, [-15, 4.2, hv + 23, -4, 2.6, hv - 8, 54]), 4); st.G.open();
    if (s.lines) st.lines = true;
  },
  tick(M, s, st, E, dt) {
    st.t += dt; st.cam.tick(dt); const f = st.f, hv = f.d / 2, n = st.C.cars.length; if (st.phase === 'film' && st.t < 3.4) { st.C.tick(dt); if (E.pos().vid) V(E).setControls(E.pos().vid, { brake: 1, handbrake: 1 }); return null; }
    if (!st.cut) {
      st.cut = true; dip(E, true, 160); st.G.set(1);
      // המשאית של יוסף כבר ליד המשרד; האחרים נכנסים אחד אחרי השני וחונים בשורה
      V(E).teleport(st.vid, atSite(f, 14.5, -10.5, Math.PI / 2)); quiet(() => { if (E.pos().vid !== st.vid) P(E).enter(st.vid, true); });
      st.C.cars.forEach((c, i) => { const a = atSite(f, -1.5, hv + 12 + i * 13, Math.PI); V(E).teleport(c.vid, a); const way = [[-1.5, hv + 12 + i * 13], [-2, hv], [-2, 27], [1, 14], [8, 7], [18, 4.5], [30, 4], [24 + (n - 1 - i) * 10.5, 4]].map(([u, v]) => { const q = rel(f, u, v); return [q.x, q.z]; }).filter((q, k, L) => k < 2 || k === L.length - 1 || rel(f, 24 + (n - 1 - i) * 10.5, 0).x > q[0] + 3 || Math.abs(f.h) > 0.2); st.C.leave(c.vid, way); c.speed = 9.5; });
      st.cam.go(shotOf(E, st.at, [-3, 3.2, hv + 24, -3, 3, -8, 54]), shotOf(E, st.at, [-22, 40, hv + 30, 2, 0, -8, 55]), 8.5); dip(E, false, 260); if (s.lines) E.say(M, { kind: s.kind || 'radio', lines: s.lines }); return null;
    }
    st.C.tick(dt); return st.skip || st.t > 13 ? 'done' : null;
  },
  interact(M, s, st) { if (st.cut) st.skip = true; return true; }, target: () => null, objective: (M, s) => s.objective,
  exit(M, s, st, E) { st.cam.end(); cine(false); lock(E, false); dip(E, false, 300); const C = st.C, W = st.W; if (!W.mem.roll) { W.mem.roll = true; W.frame((dt) => { if (W.mem.convoy !== C) C.tick(dt); }); } W.mem.convoy = null; quiet(() => { const t = V(E).get(st.vid); if (t) V(E).setLights(st.vid, null); }); },
};
// כלי הצי שמצוירים חונים במתחם (world3d) — מוסתרים כל עוד הצי האמיתי של המשימה שם
export function hideParked(W, E) {
  if (W.mem.parked) return; W.mem.parked = true; const L = []; let n = 0;
  const find = () => { const i = quiet(() => E.api('growth').site()), g = quiet(() => E.api('render').scene().getObjectByName('growth')); L.length = 0; if (!i || !i.parkCompound || !g) return; for (const q of i.parkCompound) for (const k of g.children) for (const c of k.children) if (c.isMesh && Math.hypot(c.position.x - q.x, c.position.z - q.z) < 0.2) L.push(c); };
  W.frame(() => { if (n++ % 40 === 0) find(); for (const c of L) c.visible = false; }); W.onDispose(() => { for (const c of L) c.visible = true; });
}

// ==================== g_parade: כל הצי יוצא, ובכל צומת אחד פונה לקריאה שלו ====================
const FLEET = ['tow', 'ambulance', 'taxi', 'pickup', 'servicevan', 'ambulance', 'tow'];
const ROWS = [[-13, 24], [7, 24], [-13, 13], [7, 13], [-13, 2], [7, 2], [-13, -9]]; // שתי שורות משני צדי השביל, מול האולם
export function rows(W, E) {
  if (W.mem.fleet && W.mem.fleet.every((v) => V(E).get(v))) return W.mem.fleet; const f = site(E, 5); hideParked(W, E);
  for (const v of W.mem.fleet || []) W.drop(v); W.mem.fleet = FLEET.map((t, i) => W.car(t, atSite(f, ROWS[i][0], ROWS[i][1], 0))).filter(Boolean);
  const v = W.mem.truck && V(E).get(W.mem.truck); if (!v) W.mem.truck = W.car('truck', atSite(f, -3, 33, 0)); return W.mem.fleet;
}
const g_parade = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    const W = (st.W = world(M, E)), f = (st.f = site(E, 5)), hv = f.d / 2; if (SETS[s.set]) SETS[s.set](M, s, st, E); st.fleet = rows(W, E); st.truck = W.mem.truck; st.t = 0; st.out = [];
    st.to = spot(E, s.to); st.way = wayOut(E, f, [[-3, 33], [-3, hv], [-6, hv + 10], [-9, hv + 19]], st.to); st.R = runs(st.way);
    st.C = createConvoy(E, { gap: 13, first: 14 }); W.mem.convoy = st.C; st.back = thin(W, E, 0.3); st.cam = createCam(E); st.phase = 'film'; st.req = null; for (const v of [st.truck, ...st.fleet]) { quiet(() => V(E).setLights(v, true)); if (V(E).get(v).type === 'ambulance') quiet(() => V(E).setSiren(v, true)); }
    // המשאית הראשונה מתגלגלת אל הרחוב, והשאר אחריה — כל אחד מהמקום שלו בשורה
    st.C.add(st.truck, 0); st.C.leave(st.truck, st.way); lock(E, true); cine(true); dip(E, true, 120);
    st.fleet.forEach((v, i) => { st.C.add(v, 0); const [u, w] = ROWS[i], pts = [[u, w], [u * 0.8 - 0.6, w + 7], [-3, Math.min(hv - 2, w + 16)], [-3, hv], [-6, hv + 10], [-9, hv + 19]].filter((q, k, L) => k === 0 || q[1] > L[0][1] + 2); st.C.leave(v, wayOut(E, f, pts, st.to)); });
    for (const c of st.C.cars) c.speed = 0;
    const p = E.pos(); if (!p.vid || p.vid !== st.truck) { if (p.vid) quiet(() => P(E).exit()); const q = rel(f, -20, 30); quiet(() => P(E).teleport(q.x, q.z, f.h + 1.3)); quiet(() => P(E).setHidden(true)); st.hid = true; }
    st.y = floorY(E, f, -20, 0, 20, 40); st.ci = -1; const q = rel(f, -3, hv + 20); quiet(() => E.api('traffic').clearArea(q.x, q.z, 70));
  },
  CAMS: (hv) => [[[3, 1.7, hv + 6, -4, 1.9, 24, 50], [4.5, 2.2, hv + 9, -4, 1.9, 26, 50], 3.6], [[-19, 3.0, 30, -2, 1.6, 16, 54], [-19, 3.6, 38, -3, 1.6, 26, 54], 4.4], [[-34, 26, hv + 26, -2, 1, 26, 56], [-22, 36, hv + 34, -5, 1, 34, 56], 5.2]],
  tick(M, s, st, E, dt) {
    const W = st.W, f = st.f, hv = f.d / 2, p = E.pos(); st.t += dt;
    if (st.phase === 'film') {
      st.cam.tick(dt); const C3 = g_parade.CAMS(hv); let a = 0, k = 0; while (k < C3.length - 1 && st.t > a + C3[k][2]) { a += C3[k][2]; k++; } if (k !== st.ci) { st.ci = k; const at = { ...f, y: st.y }; st.cam.go(shotOf(E, at, C3[k][0]), shotOf(E, at, C3[k][1]), C3[k][2]); if (k === 0) dip(E, false, 260); }
      st.C.cars.forEach((c, i) => { const on = st.t > 0.7 + i * 1.35; if (on && !c.on) { c.on = true; sfx(E, 'horn', 0.3); } c.speed = on ? (i === 0 ? 7.5 : 8) : 0; }); st.C.tick(dt);
      if (W.mem.crowd) W.mem.crowd.cheer = Math.min(1, st.t / 2);
      if ((st.t > 13.2 || st.skip) && !E.busy(M)) g_parade.go(M, s, st, E); return null;
    }
    // ---- הנסיעה: יוסף מוביל ----
    const v = V(E).get(st.truck); if (!v || (v.damage || 0) >= 0.99) return { fail: 'wrecked' }; st.C.tick(dt); if (p.vid !== st.truck) { if (!p.vid) V(E).setControls(st.truck, { brake: 1, handbrake: 1 }); return null; }
    if ((st.rt = (st.rt || 0) - dt) < 0) { st.rt = 0.5; st.dl = left(E, v, st.to); if (st.d0 == null) st.d0 = st.dl; }
    const k = clamp(1 - st.dl / st.d0); st.k = Math.max(st.k || 0, k); if (s.hours) setTod(E, Math.max(tod(E), lerp(s.hours[0], s.hours[1], st.k)));
    // בכל צומת אחד פונה
    const total = st.n0, due = Math.floor(st.k * (total + 0.6)); if (st.out.length < due && st.out.length < total && (st.cd = (st.cd || 0) - dt) < 0) { const cs = st.C.cars.filter((c) => !c.own); const c = cs[cs.length - 1]; if (c && g_parade.peel(st, E, c)) { st.cd = 5; const i = st.out.length; st.out.push(c.vid); sfx(E, 'horn', 0.5); E.notify(`${s.calls[i] || 'קריאה'} · יצאו ${st.out.length} מתוך ${total}`, { kind: 'ok' }); const l = s.radio && s.radio[i]; if (l) E.say(M, { kind: 'radio', lines: [l] }); E.stepChanged(M); } else st.cd = 1; }
    for (const vid of st.out) { const w = V(E).get(vid); if (w && D(w, v) > 190) { st.C.remove(vid); W.drop(vid); } }
    return D(v, st.to) <= 26 && p.vid === st.truck ? 'done' : null;
  },
  peel(st, E, c) {
    const v = V(E).get(c.vid); if (!v || Math.abs(v.speed) < 3) return false;
    for (const da of [1.4, -1.4, 0.9, -0.9]) for (const L of [420, 300]) { const q = { x: v.x + fwdX(v.heading + da) * L, z: v.z + fwdZ(v.heading + da) * L }; const r = route(E, { x: v.x + fwdX(v.heading) * 12, z: v.z + fwdZ(v.heading) * 12 }, q); if (r.length < 4) continue; const R = runs(r), a = along(r, R, 14); if (R[R.length - 1] < 90 || Math.abs(wrap(headingOf(a.x - v.x, a.z - v.z) - v.heading)) > 1.2) continue; const own = lane(r, 2.6).filter((w) => (w[0] - v.x) * fwdX(v.heading) + (w[1] - v.z) * fwdZ(v.heading) > 6 || Math.hypot(w[0] - v.x, w[1] - v.z) > 25); own.unshift([v.x, v.z]); st.C.leave(c.vid, own); c.speed = 14; return true; }
    return false;
  },
  go(M, s, st, E) {
    st.phase = 'drive'; dip(E, true, 160); st.cam.end(); if (st.hid) { quiet(() => P(E).setHidden(false)); st.hid = false; } const v = V(E).get(st.truck); st.C.remove(st.truck);
    // כל מי שיצא נכנס לשיירה מאחורי יוסף, לפי הסדר
    const s0 = Math.max(60, (() => { let b = 0, bd = 1e9; for (let q = 0; q < st.R[st.R.length - 1]; q += 3) { const w = along(st.way, st.R, q), d = D(w, v); if (d < bd) { bd = d; b = q; } } return b; })()); const cars = st.C.cars.slice(), tr = []; const lead = Math.max(s0, 118); for (let q = 0; q <= lead; q += 4) { const w = along(st.way, st.R, q); tr.push([w.x, w.z]); } const at = along(st.way, st.R, lead);
    quiet(() => V(E).setDriver(st.truck, 'none')); V(E).teleport(st.truck, at); quiet(() => P(E).enter(st.truck, true)); st.C.trail(tr); st.C.lead(st.truck); const TL = runs(tr); cars.forEach((c, i) => { c.own = null; c.s = Math.max(1, lead - 14 - i * 13); V(E).teleport(c.vid, along(tr, TL, c.s)); });
    st.n0 = cars.length; lock(E, false); cine(false); dip(E, false, 420); if (s.onGo) E.say(M, s.onGo); E.stepChanged(M);
  },
  interact(M, s, st, E) { if (st.phase !== 'film') return false; if (E.busy(M)) return false; st.skip = true; return true; },
  target: (M, s, st, E) => (st.phase === 'drive' ? E.pos().vid !== st.truck && V(E).get(st.truck) ? { x: V(E).get(st.truck).x, z: V(E).get(st.truck).z, radius: 4, label: 'המשאית שלך' } : { x: st.to.x, z: st.to.z, radius: 26, label: s.where || '' } : null),
  objective: (M, s, st, E) => (st.phase === 'drive' ? E.pos().vid !== st.truck ? `היכנס למשאית של טורבו (${KEY('use')})` : `${s.objective} · בדרך לקריאות: ${st.out.length}/${st.n0}` : s.film || s.objective),
  exit(M, s, st, E) { if (st.hid) quiet(() => P(E).setHidden(false)); st.cam.end(); cine(false); lock(E, false); dip(E, false, 300); st.back(); for (const c of st.C.cars.slice()) if (c.vid !== st.truck) st.W.drop(c.vid); st.W.mem.fleet = null; if (SETS.g5_off) SETS.g5_off(st.W, E); },
};

// ==================== g_finale: התצפית ====================
const CREDITS = (() => { try { return import.meta.glob('./ch56_credits.js'); } catch { return {}; } })();
// הגג של המטה בערב: יוסף וזאב מול העיר, ואז המצלמה ממריאה מעליהם אל העיר, אורות הצי והמגדלור הדולק. יוסף "האמיתי" והמשאית מחכים בכניסה למגדל
const g_finale = {
  wantsInteract: () => false,
  enter(M, s, st, E) {
    const W = (st.W = world(M, E)), f = site(E, 5); st.phase = 'arrive'; st.t = 0; st.cam = createCam(E); lock(E, true); cine(true); dip(E, true, 200); if (s.hour) setTod(E, s.hour); hideParked(W, E);
    const G = quiet(() => E.api('growth').site()) || {}, top = (Number.isFinite(G.towerTop) ? G.towerTop : floorY(E, f, 18, -42, 58, -18) + 32) + 0.02, a = rel(f, 20.3, -31); st.at = { x: a.x, z: a.z, h: f.h - 1.38, y: top }; // הצד השמאלי של הגג: בפינה הקדמית עומדת עמודת המדרגות של המגדל (city/growth/facades.js), והמצלמה הייתה בתוכה
    if (E.pos().vid) quiet(() => P(E).exit()); const v = W.mem.truck && V(E).get(W.mem.truck), q = atSite(f, 27, -9.5, Math.PI / 2); if (!v) W.mem.truck = W.car('truck', q); else V(E).teleport(W.mem.truck, q); quiet(() => V(E).setLights(W.mem.truck, true));
    const d = rel(f, 36, -12.5); quiet(() => P(E).teleport(d.x, d.z, f.h)); st.yo = { x: a.x, y: top, z: a.z, heading: st.at.h, speed: 0 }; quiet(() => P(E).puppet(st.yo)); const z = rel(st.at, 1.35, 0.1); W.npc('zeev', { x: z.x, z: z.z, y: top, h: st.at.h - 0.12 }); st.z = z;
  },
  lights(st, E, s) {
    // אורות הצי בעיר: נקודות צהובות שזזות על הכבישים (ציור אחד)
    const W = st.W, n = 26, pos = new Float32Array(n * 3), paths = []; for (let i = 0; i < n; i++) { const c = s.city[i % s.city.length], a = { x: c[0] + ((i * 137) % 340) - 170, z: c[1] + ((i * 211) % 340) - 170 }, b = { x: c[0] - ((i * 97) % 500) + 250, z: c[1] + ((i * 61) % 500) - 250 }, r = route(E, a, b), p = r.map((q) => [q[0], q[1], (E.api('world').heightAt(q[0], q[1]) || 0) + 3]); paths.push([r, runs(r), (i * 53) % 100, p]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const m = new THREE.PointsMaterial({ color: 0xffc933, size: 8, sizeAttenuation: false, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false, fog: false }), o = new THREE.Points(g, m); o.frustumCulled = false; o.userData.own = [g, m]; W.root.add(o); let t = 0;
    const f = (dt) => { t += dt; for (let i = 0; i < n; i++) { const [r, R, o0] = paths[i], L = R[R.length - 1] || 1, q = along(r, R, (o0 + t * 11) % L); pos[i * 3] = q.x; pos[i * 3 + 1] = (E.api('world').heightAt(q.x, q.z) || 0) + 4; pos[i * 3 + 2] = q.z; } g.attributes.position.needsUpdate = true; }; f(0); st.lf = W.frame(f); st.lo = o;
  },
  tick(M, s, st, E, dt) {
    st.t += dt; st.cam.tick(dt); if (!st.off) quiet(() => P(E).puppet(st.yo)); const n = N(E), S = (c) => shotOf(E, st.at, c);
    if (st.phase === 'arrive') { if (st.t < 0.8) return null; g_finale.lights(st, E, s); st.phase = 'talk'; st.t = 0; st.i = -1; st.cam.go(S([2.3, 2.2, -5.2, 0.5, 1.25, 7, 52]), S([1.7, 1.95, -3.7, 0.6, 1.35, 7, 50]), 5); dip(E, false, 800); E.stepChanged(M); return null; }
    if (st.phase === 'talk') {
      if (st.i < 0 && st.t > 4.2) { st.i = 0; st.said = false; st.cam.go(S([-1.2, 1.62, 2.5, 0.75, 1.42, 0.05, 40]), S([-0.9, 1.6, 2.2, 0.8, 1.44, 0.05, 36]), 6); if (n) { n.lookAt('zeev', st.at.x, st.at.y + 1.6, st.at.z); n.talk('zeev', true); } E.say(M, { kind: 'scene', lines: s.lines }, () => { st.said = true; if (n) n.talk('zeev', false); }); st.ts = st.t; }
      if (!st.said || st.t < st.ts + 3.2) return null; if (st.tb == null) { st.tb = st.t; if (n) { const q = rel(st.at, 0, 60); n.lookAt('zeev', q.x, st.at.y, q.z); } } if (st.t < st.tb + 0.9) return null;
      // ממריאים: מאחוריהם, מעל הראשים, ואל העיר
      st.phase = 'end'; st.t = 0; const A = S([1.5, 2.0, -4.4, 0.5, 1.4, 7, 52]), F0 = s.flight[0], k0 = (x, y, z, k) => (1 - k) * (1 - k) * x + 2 * k * (1 - k) * y + k * k * z, m = rel(st.at, 0, 45); st.T0 = F0.sec; st.cam.track((t) => { const k = smooth(t / F0.sec), kl = smooth(t / (F0.sec * 0.75)); return { x: k0(A.x, m.x, F0.b[0], k), y: k0(A.y, st.at.y + 58, F0.b[1], smooth(t / (F0.sec * 0.6))) /* קודם עולים מעל הגג, אחר כך עוברים — לא דרך גוש המדרגות */, z: k0(A.z, m.z, F0.b[2], k), lx: lerp(A.lx, F0.b[3], kl), ly: lerp(A.ly, F0.b[4], kl), lz: lerp(A.lz, F0.b[5], kl), fov: 52 }; }); st.ci = 0; E.stepChanged(M); if (s.outro) E.say(M, s.outro); return null;
    }
    if (st.phase === 'end') {
      let a = 0, k = 0; const F = s.flight; while (k < F.length - 1 && st.t > a + F[k].sec) { a += F[k].sec; k++; } if (k !== st.ci) { st.ci = k; const q = F[k], C = (c) => ({ x: c[0], y: c[1], z: c[2], lx: c[3], ly: c[4], lz: c[5], fov: q.fov || 50 }); st.cam.go(C(q.a), C(q.b), q.sec); }
      const T = F.reduce((x, q) => x + q.sec, 0); if (st.t < T || (E.busy(M) && st.t < T + 22)) return null;
      st.phase = 'fin'; st.t = 0; const load = Object.values(CREDITS)[0]; if (!load) return 'done'; st.wait = true; load().then((m) => { if (m && m.playCredits) m.playCredits(E, { onDone: () => { st.wait = false; } }); else st.wait = false; }).catch(() => { st.wait = false; }); return null;
    }
    return st.phase === 'fin' && (!st.wait || st.t > 240) ? 'done' : null;
  },
  target: () => null, objective: (M, s) => s.objective,
  exit(M, s, st, E) { st.off = true; quiet(() => P(E).puppet(null)); st.W.gone('zeev'); st.cam.end(); if (st.lf) st.lf(); if (st.lo) disposeTree(st.lo); cine(false); lock(E, false); dip(E, false, 500); },
};
link({ rows, gate });
export const HANDLERS = { g_tow, g_convoy, g_gate, g_parade, g_finale };
