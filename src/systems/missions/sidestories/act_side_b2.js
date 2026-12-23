// רגעים מצולמים לסיפורי הצד (מכונה 80):
//   ss_page  — חפץ על שולחן, תקריב, ושורות. hold: שניות — מחזיקים F והחפץ מתקדם (כתיבה בספר). {at, prop, hold?, label?, cam?}
//   ss_sleep — ילד שנרדם ברכב: מסתכלים עליו דרך החלון, ואז הוא יורד. {kid, who, from}
//   ss_watch — מסתתרים ורואים מהצד: דמות יוצאת אל נקודה ומדברת, ואז הילד שליד יוסף הולך אליה. {at, spot, who, from, kid, box?: הארגז עם הספר, back?: כמה שורות אחרונות אצל יוסף}
import { REAL, D, fwdX, fwdZ, createCam, lockPlayer, npcPath } from '../actions/ch34_kit.js';
import { makeProp } from '../actions/props.js';
import { condOk } from './cond.js';
import { registerMark } from './world.js';

const passes = (l) => condOk(l.if);
const say = (M, E, lines, done) => (lines.length ? E.say(M, { kind: 'scene', lines }, done) : done());
const keyed = (E) => E.actionDown && E.actionDown();
const N = (E) => REAL.npcOf(E);

const ss_page = {
  enter(M, s, st, E) {
    const p = makeProp(s.prop.kind, s.prop), h = s.at.h || 0, y = REAL.groundY(E, s.at.x, s.at.z);
    st.p = p; p.group.position.set(s.at.x, y, s.at.z); p.group.rotation.y = -h + Math.PI; E.api('render').add(p.group);
    st.f = p.focus || { x: 0, y: 0.85, z: 0 }; st.y = y; st.k = 0; st.req = { foot: true }; st.phase = 'go'; st.t = 0;
    st.pt = { x: s.at.x + fwdX(h) * 0.95, z: s.at.z + fwdZ(h) * 0.95 };
    // who: מי שעומד ליד השולחן בזמן הזה (נשאר גם לסצנה שאחרי)
    const n = N(E); if (n) for (const q of (s.who || []).filter(passes)) { if (n.get(q.char)) n.despawn(q.char); n.spawn(q.char, { x: q.x, z: q.z, heading: q.h ?? Math.atan2(s.at.x - q.x, -(s.at.z - q.z)), ...(q.sit ? { state: 'sit', y: REAL.groundY(E, q.x, q.z) } : {}) }); if (q.h == null) n.lookAt(q.char, s.at.x, y + 0.85, s.at.z); }
    if (!s.hold && D(E.pos(), s.at) < 9) ss_page.start(M, s, st, E);
  },
  // הקורא עומד בצד שאליו פונה h, והמצלמה מעל הכתף שלו
  shot(s, st, k = 1) {
    const h = s.at.h || 0, c = s.cam || {}, d = (c.dist || 0.3) * k, u = (c.up || 0.5) * k, q = c.side || 0;
    const fx = s.at.x + st.f.x * -Math.cos(h) * (c.focusX ?? 1), fz = s.at.z + st.f.x * -Math.sin(h) * (c.focusX ?? 1);
    return { x: fx + fwdX(h) * d + Math.cos(h) * q, y: st.y + st.f.y + u, z: fz + fwdZ(h) * d + Math.sin(h) * q, lx: fx, ly: st.y + st.f.y, lz: fz, fov: c.fov || 34 };
  },
  start(M, s, st, E) {
    st.phase = 'say'; st.t = 0; st.fin = false; M.dirty = true; lockPlayer(E, true); REAL.faceTo(E, s.at);
    if (!st.cam) { st.cam = createCam(E); st.cam.go(ss_page.shot(s, st, 1.5), ss_page.shot(s, st), 3.5); }
    say(M, E, (s.lines || []).filter(passes), () => { st.fin = true; });
  },
  tick(M, s, st, E, dt) {
    if (st.cam) st.cam.tick(dt);
    if (st.phase === 'say') { st.t += dt; return st.fin && st.t > (s.min || 2.5) ? 'done' : null; }
    const p = E.pos(), near = !p.vid && D(p, st.pt) < 2;
    if (near !== st.near) { st.near = near; M.dirty = true; }
    if (!s.hold) { if (near) ss_page.start(M, s, st, E); return null; }
    const on = near && keyed(E);
    if (on && !st.on) { lockPlayer(E, true); REAL.faceTo(E, s.at); if (!st.cam) { st.cam = createCam(E, { hud: true }); st.cam.go(ss_page.shot(s, st, 1.4), ss_page.shot(s, st), 1.2); } }
    if (!on && st.on) { lockPlayer(E, false); if (st.cam) { st.cam.end(); st.cam = null; } }
    st.on = on; if (!on) return null;
    st.k = Math.min(1, st.k + dt / s.hold); if (st.p.open) st.p.open(st.k);
    const pc = Math.round(st.k * 20); if (pc !== st.pc) { st.pc = pc; M.dirty = true; }
    if (st.k >= 1) ss_page.start(M, s, st, E);
    return null;
  },
  exit(M, s, st, E) { lockPlayer(E, false); if (st.cam) st.cam.end(); if (st.p) { st.p.group.removeFromParent(); st.p.dispose(); st.p = null; } if (st.phase !== 'say') { const n = N(E); if (n) for (const q of s.who || []) n.despawn(q.char); } },
  manual(M, s, st, E, name) { if (name !== 'ss-go' || st.phase === 'say') return false; st.k = 1; if (st.p.open) st.p.open(1); ss_page.start(M, s, st, E); return true; },
  wantsInteract: () => true,
  target: (M, s, st) => (st.phase === 'go' ? { x: st.pt.x, z: st.pt.z, radius: 2, label: s.where || '' } : null),
  objective: (M, s, st) => (s.hold && st.near && st.phase === 'go' ? `החזק F · ${s.label || s.objective} ${Math.round(st.k * 100)}%` : s.objective),
};

const ss_watch = {
  enter(M, s, st, E) { st.req = { foot: true }; st.phase = 'go'; st.t = 0; if (D(E.pos(), s.at) < 3) ss_watch.start(M, s, st, E); },
  start(M, s, st, E) {
    st.phase = 'come'; st.t = 0; M.dirty = true; lockPlayer(E, true); REAL.faceTo(E, s.spot);
    const n = N(E), pl = E.pos(), h = Math.atan2(s.spot.x - s.at.x, -(s.spot.z - s.at.z));
    st.mine = [];
    const put = (id, x, z, hd) => { if (!n) return; if (n.get(id)) n.despawn(id); n.spawn(id, { x, z, heading: hd }); st.mine.push(id); };
    put(s.who, s.from.x, s.from.z, h + Math.PI);
    put(s.kid, pl.x + Math.cos(h) * 0.85 + Math.sin(h) * 0.3, pl.z + Math.sin(h) * 0.85 - Math.cos(h) * 0.3, h);
    if (s.box) { // הארגז, והספר שיוסף הניח עליו
      const c = makeProp('book_crate', {}); c.group.position.set(s.box.x, REAL.groundY(E, s.box.x, s.box.z), s.box.z); c.group.rotation.y = Math.PI - (s.box.h || 0); st.props = [c]; E.api('render').add(c.group);
    }
    st.w = npcPath(E, s.who, [{ x: s.spot.x, z: s.spot.z }], { speed: 0.95 });
    if (!E.api('player').cameraCut) return;
    st.cam = createCam(E); st.cam.hold(ss_watch.view(s, st, E));
  },
  // מאחורי יוסף והילד, אל הדלת; אחר כך תקריב לפי השורה
  view(s, st, E, close) {
    const g = N(E) && N(E).get(s.who), w = s.view || s.at, y = REAL.groundY(E, w.x, w.z), L = D(w, s.spot) || 1, ux = (s.spot.x - w.x) / L, uz = (s.spot.z - w.z) / L;
    if (!close) return { x: w.x - ux * 1.6, y: y + 2.7, z: w.z - uz * 1.6, lx: s.spot.x, ly: y + 1, lz: s.spot.z, fov: 38 };
    const q = g || s.spot, b = s.box || q, mx = (q.x + b.x) / 2, mz = (q.z + b.z) / 2; return { x: mx - ux * 2.4 + uz * 1.5, y: y + 1.7, z: mz - uz * 2.4 - ux * 1.5, lx: mx, ly: y + (s.box ? 1.05 : 1.32), lz: mz, fov: 44 };
  },
  tick(M, s, st, E, dt) {
    st.t += dt; if (st.cam) st.cam.tick(dt);
    const n = N(E), L = (s.lines || []).filter(passes), nb = s.back || 1;
    if (st.phase === 'go') { if (!E.pos().vid && D(E.pos(), s.at) < 2.6) ss_watch.start(M, s, st, E); return null; }
    if (st.phase === 'come' && (st.t > 7 || (st.t > 1.5 && (!st.w || st.w.done())))) {
      st.phase = 'find'; st.fin = false; if (st.w) st.w.stop(); if (n) n.lookAt(s.who, s.at.x, null, s.at.z);
      if (st.cam) st.cam.hold(ss_watch.view(s, st, E, true)); say(M, E, L.slice(0, -nb), () => { st.fin = true; });
    } else if (st.phase === 'find' && st.fin) {
      st.phase = 'back'; st.fin = false; st.t = 0;
      if (st.cam) { const g = n && n.get(s.kid), p = E.pos(), a = g || p, y = REAL.groundY(E, p.x, p.z), mx = (a.x + p.x) / 2, mz = (a.z + p.z) / 2, L = Math.hypot(a.x - p.x, a.z - p.z) || 1, k = (-(a.z - p.z) * (s.spot.x - mx) + (a.x - p.x) * (s.spot.z - mz) > 0 ? 1 : -1) / L, h = Math.atan2(-(a.z - p.z) * k, -(a.x - p.x) * k); st.cam.hold({ x: mx + fwdX(h) * 2.4, y: y + 1.55, z: mz + fwdZ(h) * 2.4, lx: mx, ly: y + 1.3, lz: mz, fov: 46 }); }
      if (n) n.lookAt(s.kid, E.pos().x, null, E.pos().z);
      say(M, E, L.slice(-nb), () => { st.fin = true; });
    } else if (st.phase === 'back' && st.fin) {
      st.phase = 'walk'; st.t = 0; st.w = npcPath(E, s.kid, [{ x: s.spot.x + (s.at.x - s.spot.x) * 0.12 + 0.5, z: s.spot.z + (s.at.z - s.spot.z) * 0.12 }], { speed: 1.5 }); if (st.cam) st.cam.hold(ss_watch.view(s, st, E));
    } else if (st.phase === 'walk' && (st.t > 6 || (st.t > 1 && (!st.w || st.w.done())))) return 'done';
    return null;
  },
  exit(M, s, st, E) { lockPlayer(E, false); if (st.cam) st.cam.end(); if (st.w && st.w.stop) st.w.stop(); const n = N(E); if (n) for (const id of st.mine || []) n.despawn(id); for (const q of st.props || []) { q.group.removeFromParent(); q.dispose(); } st.props = null; },
  manual(M, s, st, E, name) { if (name !== 'ss-go' || st.phase !== 'go') return false; ss_watch.start(M, s, st, E); return true; },
  target: (M, s, st) => (st.phase !== 'go' ? null : { x: s.at.x, z: s.at.z, radius: 2.4, label: s.at.label || '' }),
  objective: (M, s, st) => (st.phase === 'go' ? s.objective : 'שקט…'),
};

// ילד רוכב הלוך וחזור לאורך הטיילת, ומצלצל כשעוברים לידו. {who, path: [[x,z],[x,z]]}
registerMark('kid_ride', {
  on(E, w) {
    const n = N(E), p = makeProp('kid_bike', {}), [a, b] = w.path, L = Math.hypot(b[0] - a[0], b[1] - a[1]), W = E.api('world');
    const h = { p, id: w.who, s: L * 0.3, dir: 1, q: { x: a[0], y: 0, z: a[1], heading: 0, state: 'sit' }, L, a, u: [(b[0] - a[0]) / L, (b[1] - a[1]) / L], turn: 0, W };
    E.api('render').add(p.group); if (n) { if (n.get(w.who)) n.despawn(w.who); n.spawn(w.who, { x: a[0], z: a[1], heading: 0 }); n.follow(w.who, () => h.q); }
    return h;
  },
  tick(E, w, h, dt) {
    const pl = E.pos(), q = h.q, ahead = (pl.x - q.x) * h.u[0] * h.dir + (pl.z - q.z) * h.u[1] * h.dir, stop = ahead > -0.4 && ahead < 2.6 && Math.hypot(pl.x - q.x, pl.z - q.z) < 2.8;
    if (!stop) h.s += h.dir * 2.6 * dt; if (h.s > h.L) { h.s = h.L; h.dir = -1; } else if (h.s < 0) { h.s = 0; h.dir = 1; }
    const want = Math.atan2(h.u[0] * h.dir, -h.u[1] * h.dir), d = Math.atan2(Math.sin(want - q.heading), Math.cos(want - q.heading)); q.heading += d * Math.min(1, dt * 5);
    // נוסעים בנתיב הימני, כדי שהסיבוב בקצה ייראה כמו סיבוב
    h.side = (h.side || 0) + (h.dir - (h.side || 0)) * Math.min(1, dt * 2.5);
    q.x = h.a[0] + h.u[0] * h.s - h.u[1] * 0.6 * h.side; q.z = h.a[1] + h.u[1] * h.s + h.u[0] * 0.6 * h.side; const y = h.W.heightAt(q.x, q.z); q.y = y + 0.2;
    h.p.group.position.set(q.x, y, q.z); h.p.group.rotation.y = Math.PI / 2 - q.heading;
  },
  off(E, w, h) { const n = N(E); if (n && n.get(h.id)) n.despawn(h.id); E.api('render').remove(h.p.group); h.p.dispose(); },
});

// ילד שנרדם ברכב: מי שמחכה ניגש לחלון, מסתכלים פנימה, ורק אז הוא מתעורר ויורד. {kid, who, from, lines}
const ss_sleep = {
  enter(M, s, st, E) {
    const n = N(E), p = E.pos(), r = n && n.riding(s.kid); st.t = 0; st.phase = 'come'; st.fin = false;
    if (!n || !r || !p.vid) { st.phase = 'out'; return; }
    lockPlayer(E, true); const v = E.api('vehicles').get(p.vid), h = v.heading, g = n.get(s.kid), rx = Math.cos(h), rz = Math.sin(h), side = (g.x - v.x) * rx + (g.z - v.z) * rz >= 0 ? 1 : -1;
    st.o = { x: rx * side, z: rz * side, fx: fwdX(h), fz: fwdZ(h) }; st.k = g; st.y = REAL.groundY(E, v.x, v.z); st.v = v;
    if (n.get(s.who)) n.despawn(s.who); n.spawn(s.who, { x: s.from.x, z: s.from.z, heading: Math.atan2(v.x - s.from.x, -(v.z - s.from.z)) });
    const o = st.o, d = (v.x - s.from.x) * o.x + (v.z - s.from.z) * o.z, w = { x: g.x + o.x * 1.25 - o.fx * 0.35, z: g.z + o.z * 1.25 - o.fz * 0.35 };
    // בא מהצד השני — עוקף את הרכב מאחור
    st.w = npcPath(E, s.who, d > 0 ? [{ x: v.x - o.x * 1.9 - o.fx * 3.4, z: v.z - o.z * 1.9 - o.fz * 3.4 }, { x: v.x + o.x * 1.9 - o.fx * 3.4, z: v.z + o.z * 1.9 - o.fz * 3.4 }, w] : [w], { speed: 1.35 });
    st.cam = createCam(E); st.cam.hold({ x: g.x + o.x * 4.4 + o.fx * 2.4, y: st.y + 1.75, z: g.z + o.z * 4.4 + o.fz * 2.4, lx: g.x + o.x * 0.5, ly: st.y + 1.05, lz: g.z + o.z * 0.5, fov: 42 });
  },
  nod(st, E, s) { const n = N(E), g = n && n.get(s.kid); if (g) n.lookAt(s.kid, g.x + st.o.fx * 0.35 + st.o.x * 0.25, st.y + 0.15, g.z + st.o.fz * 0.35 + st.o.z * 0.25); },
  tick(M, s, st, E, dt) {
    st.t += dt; if (st.cam) st.cam.tick(dt); const n = N(E);
    if (st.phase === 'come') {
      ss_sleep.nod(st, E, s);
      if (st.t > 9 || (st.t > 1.2 && (!st.w || st.w.done()))) {
        st.phase = 'say'; if (st.w) st.w.stop(); const g = n.get(s.kid) || st.k, o = st.o; n.lookAt(s.who, g.x, null, g.z);
        st.cam.go({ x: g.x + o.x * 1.7 + o.fx * 1.15, y: st.y + 1.5, z: g.z + o.z * 1.7 + o.fz * 1.15, lx: g.x, ly: st.y + 0.92, lz: g.z, fov: 40 }, { x: g.x + o.x * 1.45 + o.fx * 1.0, y: st.y + 1.42, z: g.z + o.z * 1.45 + o.fz * 1.0, lx: g.x, ly: st.y + 0.92, lz: g.z, fov: 36 }, 9);
        say(M, E, (s.lines || []).filter(passes), () => { st.fin = true; });
      }
    } else if (st.phase === 'say') { ss_sleep.nod(st, E, s); if (st.fin) { st.phase = 'wake'; st.t = 0; const g = n.get(s.who); if (g) n.lookAt(s.kid, g.x, st.y + 1.55, g.z); } }
    else if (st.phase === 'wake') { if (st.t > 2.6) st.phase = 'out'; } // מתעורר: הראש עולה אל אבא
    else if (st.phase === 'out') { st.phase = 'gone'; st.t = 0; if (n && n.riding(s.kid)) n.alight(s.kid, { stay: true, despawn: false }); if (st.cam) { st.cam.end(); st.cam = null; } lockPlayer(E, false); }
    else if (st.t > 1.4) return 'done';
    return null;
  },
  exit(M, s, st, E) { lockPlayer(E, false); if (st.cam) st.cam.end(); if (st.w && st.w.stop) st.w.stop(); },
  target: () => null,
  objective: (M, s, st) => (st.phase === 'wake' || st.phase === 'gone' ? 'הוא התעורר' : 'שקט… הוא ישן'),
};
// ילד יושב ומחכה (עד שמדברים איתו): ארגז קטן והילד עליו. {who}
registerMark('sit_kid', {
  on(E, w, pt) {
    const n = N(E), p = makeProp(w.seat || 'kid_seat', {}); p.group.position.set(pt.x, pt.y, pt.z); p.group.rotation.y = Math.PI - pt.h; E.api('render').add(p.group);
    if (n) { if (n.get(w.who)) n.despawn(w.who); n.spawn(w.who, { x: pt.x, z: pt.z, y: pt.y, heading: pt.h, state: 'sit' }); }
    return { p, id: w.who };
  },
  off(E, w, h) { const n = N(E); if (n && n.get(h.id) && n.get(h.id).state === 'sit') n.despawn(h.id); E.api('render').remove(h.p.group); h.p.dispose(); },
});

export const HANDLERS = { ss_page, ss_watch, ss_sleep };
