// משימה 5 — הבוקר של "קול טורבו": עמדת השידור של מרדכי, הנוסע ששכח מזוודה, והערב במוסך ליד הרדיו.
//   { type: 'forgot', prop, who, run } — הנוסע הלך ושכח חפץ ברכב: לוקחים מהארגז, רצים אחריו ומוסרים.
//   { type: 'vignette', at:{x,z,heading}, time, cast:[{char, right, fwd, look}], props:[{kind, right, fwd}], cams:[…], lines, kind }
//     רגע קצר מבוים אחרי קפיצת זמן (החשכה): כולם במקום, המצלמה זזה לאט, השורות נשמעות, והשליטה חוזרת.
import * as THREE from 'three';
import { addFx, removeFx, sceneGroup, box, cyl, mat, groundY } from '../jobs/fx.js';
import { registerProps, makeProp } from './props.js';
import { npcOf, player, carPoint, specOf, D, clamp, headingOf, fwdX, fwdZ, cine } from './ch1_kit.js';
import { addPerson, dropPerson } from './ch1_people.js';
import { roomsOf, inside } from './ch1_rooms.js';
import { trunkPointOf, shutTrunk, carSlotFor } from '../jobs/delivery.js';

registerProps({
  suitcase: () => {
    const g = new THREE.Group(), c = mat('#7b3f24', { r: 0.55 }), m = mat('#d2b46a', { m: 0.7, r: 0.35 }), d = mat('#2a211b', { r: 0.7 });
    const b = box(0.52, 0.38, 0.17, c); b.position.y = 0.2; g.add(b);
    for (const x of [-0.17, 0.17]) { const s = box(0.035, 0.39, 0.176, d); s.position.set(x, 0.2, 0); g.add(s); const l = box(0.05, 0.04, 0.18, m); l.position.set(x, 0.33, 0); g.add(l); }
    const h = box(0.15, 0.025, 0.03, d); h.position.y = 0.42; g.add(h);
    return { group: g, size: [0.52, 0.42, 0.17], height: 0.42, dispose() {} };
  },
  // רדיו ישן על ארגז: סקאלה מאירה ואנטנה
  oldradio: () => {
    const g = new THREE.Group(), w = mat('#6b4426', { r: 0.6 }), cl = mat('#c9b48a', { r: 0.9 }), gl = mat('#ffd27a', { e: 0xffc25a, ei: 1.3, r: 0.4 }), st = mat('#c9ccd0', { m: 0.8, r: 0.3 }), cr = mat('#8a6a42', { r: 0.9 });
    const crate = box(0.62, 0.5, 0.46, cr); crate.position.y = 0.25; g.add(crate);
    for (const y of [0.1, 0.25, 0.4]) { const s = box(0.64, 0.03, 0.48, w); s.position.y = y; g.add(s); }
    const b = box(0.46, 0.28, 0.2, w); b.position.y = 0.64; g.add(b);
    const f = box(0.2, 0.19, 0.01, cl); f.position.set(-0.1, 0.64, 0.105); g.add(f);
    const d = box(0.17, 0.05, 0.012, gl); d.position.set(0.11, 0.7, 0.105); g.add(d);
    for (const x of [0.06, 0.16]) { const k = cyl(0.022, 0.03, st); k.rotation.x = Math.PI / 2; k.position.set(x, 0.59, 0.112); g.add(k); }
    const a = cyl(0.006, 0.55, st); a.position.set(0.24, 0.98, -0.05); a.rotation.z = -0.35; g.add(a);
    return { group: g, size: [0.64, 0.8, 0.48], height: 0.8, dispose() {} };
  },
});

// ---------- הנוסע שכח מזוודה ----------
const forgot = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    st.ph = st.phase = 'see'; st.t = 0;
    st.vid = E.pos().vid || M.lastCar || null;
    st.p = makeProp((s.prop && s.prop.kind) || 'suitcase', {});
    const V = E.api('vehicles'), obj = st.vid && V.object3d && V.object3d(st.vid), sp = specOf(E, st.vid);
    if (obj) { const q = V.trunkOf && V.trunkOf(st.vid) && carSlotFor(E, st.vid, 0, 1, { size: st.p.size }); obj.add(st.p.group); if (q) { st.p.group.position.set(q.x, q.y, q.z); st.p.group.scale.setScalar(q.s || 1); } else st.p.group.position.set(0, ((sp.d && sp.d.belt) || 0.85) - 0.1, (sp.len || 4.8) / 2 - 0.8); }
    const N = npcOf(E), me = E.pos();
    st.who = s.who || 'rider_client';
    st.door = E.place(s.run || 'airport_terminal', 'foot') || me;
    if (!N) return;
    let g = N.get(st.who);
    // נשאר לעמוד במקום האיסוף (יצאו לדרך לפני שהתיישב): יורד כאן, ליד הרכב — קודם "רוץ אחריו" שלח שני ק"מ חזרה
    if (g && D(g, me) > 40) { if (g.rider) N.unride(st.who); N.despawn(st.who); g = null; }
    const rp = st.vid && carPoint(E, st.vid, 3.5, 6);
    if (!g && rp) { addPerson(E, { id: st.who, look: 'suit', char: 'client' }, { x: rp.x, z: rp.z, heading: rp.h }); g = N.get(st.who); }
    if (g && g.rider) N.unride(st.who);
    st.g = g ? { x: g.x, z: g.z } : { x: me.x, z: me.z };
    // הולך אל הטרמינל ולא מסתכל לאחור
    const go = { ...st.g }, dir = headingOf(st.door.x - go.x, st.door.z - go.z), len = Math.min(D(go, st.door), 34);
    st.end = { x: go.x + fwdX(dir) * len, z: go.z + fwdZ(dir) * len };
    let d = 0;
    N.follow(st.who, () => {
      if (st.ph !== 'give' && st.ph !== 'done') d = Math.min(len, d + 1.5 / 60);
      const p = E.pos(), stop = st.ph === 'give' || st.ph === 'done' || d >= len;
      const x = go.x + fwdX(dir) * d, z = go.z + fwdZ(dir) * d;
      st.g = { x, z };
      return { x, z, heading: st.ph === 'give' || st.ph === 'done' ? headingOf(p.x - x, p.z - z) : dir, state: stop ? 'stand' : 'walk', speed: 1.5 };
    });
  },
  tick(M, s, st, E, dt) {
    st.t += dt;
    if (st.ph === 'see') { if (st.t > 0.6) { st.ph = st.phase = 'trunk'; st.req = { foot: true }; E.play('notify'); M.dirty = true; } return null; }
    const p = E.pos(), sp = forgot.spot(st, E);
    if (st.ph === 'trunk' && st.vid) trunkPointOf(E, st.vid); // המכסה נפתח כשמתקרבים
    if (st.ph === 'done') return st.t > 1.6 ? 'done' : null;
    if (st.ph === 'give') { if (st.t > 0.7) { player(E).setAction(null, { prop: null }); forgot.toHim(st, E); st.ph = st.phase = 'done'; st.t = 0; const N = npcOf(E); if (N && N.gesture) N.gesture(st.who, 'thanks', 1.5); } return null; }
    const n = sp ? D(p, sp) < 2 : true;
    if (n !== st.near) { st.near = n; M.dirty = true; }
    return null;
  },
  toHim(st, E) {
    st.held = sceneGroup(E, 'story-suitcase'); st.p.group.removeFromParent(); st.held.add(st.p.group);
    st.p.group.position.set(0, 0, 0);
    st.hfx = addFx({ frame() { const N = npcOf(E), g = N && N.get(st.who); if (!g) return; const h = g.heading; st.held.position.set(g.x + Math.cos(h) * 0.32, groundY(E, g.x, g.z) + 0.32, g.z + Math.sin(h) * 0.32); st.held.rotation.y = -h; } });
  },
  spot(st, E) { if (st.ph === 'trunk') return st.vid ? carPoint(E, st.vid, 0, -(specOf(E, st.vid).len || 4.8) / 2 - 0.8) : null; return st.ph === 'run' ? st.g : null; },
  interact(M, s, st, E) {
    if (!st.near) return false;
    if (st.ph === 'trunk') { shutTrunk(E, st.vid); st.p.group.removeFromParent(); st.p.group.scale.setScalar(1); st.p.group.rotation.set(0, 0, 0); player(E).setAction('carrySmall', { prop: st.p.group, dy: -0.62, ry: Math.PI / 2 }); E.play('pickup'); st.ph = st.phase = 'run'; st.near = false; M.dirty = true; return true; }
    if (st.ph === 'run') {
      // עומדים זה מול זה, במרחק הושטת יד (גם אם רצנו ממש לתוכו)
      const p = E.pos(), d = D(p, st.g), a = d > 0.25 ? headingOf(p.x - st.g.x, p.z - st.g.z) : headingOf(st.g.x - st.end.x, st.g.z - st.end.z);
      const q = d < 1.05 ? { x: st.g.x + fwdX(a) * 1.15, z: st.g.z + fwdZ(a) * 1.15 } : p, P = player(E), h = headingOf(st.g.x - q.x, st.g.z - q.z);
      if (!(P.guide && P.guide({ x: q.x, z: q.z, heading: h }))) P.teleport(q.x, q.z, h);
      player(E).setAction('give', { prop: st.p.group, dy: -0.4 }); st.ph = st.phase = 'give'; st.t = 0; M.dirty = true; return true; }
    return false;
  },
  target(M, s, st, E) { const p = forgot.spot(st, E); return p && !st.near ? { x: p.x, z: p.z, radius: 1.5, label: st.ph === 'trunk' ? 'המזוודה' : 'הנוסע' } : null; },
  objective(M, s, st) {
    if (st.ph === 'trunk') return st.near ? 'F — קח את המזוודה' : 'הוא שכח את המזוודה! קח אותה מהארגז';
    if (st.ph === 'run') return st.near ? 'F — תן לו את המזוודה' : 'רוץ אחריו! (Shift)';
    return s.objective;
  },
  exit(M, s, st, E) {
    player(E).setAction(null, { prop: null });
    if (st.hfx) { const fx = st.hfx, g = st.held, p = st.p, who = st.who, N = npcOf(E); setTimeout(() => { removeFx(fx); p.dispose(); g.userData.dispose(); }, 9000); if (N && N.get(who)) { N.follow(who, null); N.walkTo(who, st.end.x + 0.5, st.end.z); } setTimeout(() => dropPerson(E, who), 9000); } else { st.p.dispose(); const N = npcOf(E); if (N) N.follow(st.who, null); dropPerson(E, st.who); }
  },
};

// ---------- רגע מבוים אחרי קפיצת זמן ----------
const vignette = {
  enter(M, s, st, E) {
    const P = player(E), V = E.api('vehicles'), a = s.at;
    st.t = 0; st.i = -1;
    P.setControlEnabled(false); cine(true);
    E.api('ui').fade(true, 0); // חיתוך: כולם זזים מאחורי השחור
    const vid = E.pos().vid;
    if (vid) { P.exit(true); if (s.car) { E.makeRoom(s.car, vid); V.teleport(vid, s.car); } }
    if (s.time) E.setTimeOfDay(s.time);
    P.teleport(a.x, a.z, a.heading || 0);
    const at = (r, f) => ({ x: a.x + Math.cos(a.heading) * r + fwdX(a.heading) * f, z: a.z + Math.sin(a.heading) * r + fwdZ(a.heading) * f });
    st.at = at;
    // הגרר ממשימה 4 (וכל רכב חונה אחר) לא מסתיר את המוסך: זז אחורה, מעבר לרכב של יוסף
    const eye = (s.cams || []).slice(0, 1).flatMap((c) => [at(c.from[0], c.from[1]), at(c.to[0], c.to[1])]).concat([a]);
    let n = 0;
    for (const v of V.list ? V.list() || [] : []) {
      if (!v || v.id === vid || v.driver === 'ai' || !eye.some((q) => D(v, q) < 8)) continue;
      n++; V.teleport(v.id, s.car ? { x: s.car.x - fwdX(s.car.heading) * 12 * n, z: s.car.z - fwdZ(s.car.heading) * 12 * n, heading: s.car.heading } : { x: a.x - fwdX(a.heading) * 20 * n, z: a.z - fwdZ(a.heading) * 20 * n, heading: v.heading });
    }
    for (const c of s.cast || []) {
      const p = at(c.right, c.fwd), l = c.look ? at(c.look[0], c.look[1]) : { x: a.x, z: a.z }, N = npcOf(E);
      if (N && N.get(c.char)) N.despawn(c.char);
      addPerson(E, { id: c.char, look: c.char, char: c.char }, { x: p.x, z: p.z, heading: headingOf(l.x - p.x, l.z - p.z) });
    }
    st.g = sceneGroup(E, 'story-vignette');
    st.props = (s.props || []).map((o) => { const q = makeProp(o.kind, o), p = at(o.right, o.fwd); q.group.position.set(p.x, groundY(E, p.x, p.z), p.z); q.group.rotation.y = -(a.heading + (o.turn || 0)); st.g.add(q.group); return q; });
    setTimeout(() => E.api('ui').fade(false, 700), 350);
    st.camT = 0;
  },
  tick(M, s, st, E, dt) {
    st.t += dt; st.camT += dt;
    if (!st.said && st.t > 1.1) { st.said = true; E.say(M, { kind: s.kind || 'radio', lines: s.lines || [] }, () => { st.over = st.t; }); }
    // המצלמה: מסלולים איטיים, אחד אחרי השני
    const cams = s.cams || [];
    if (cams.length) {
      let k = 0, t = st.camT;
      while (k < cams.length - 1 && t > cams[k].sec) { t -= cams[k].sec; k++; }
      const c = cams[k], u = clamp(t / c.sec, 0, 1), e = u * u * (3 - 2 * u);
      const A = st.at(c.from[0], c.from[1]), B = st.at(c.to[0], c.to[1]), L = st.at(c.look[0], c.look[1]);
      const x = A.x + (B.x - A.x) * e, z = A.z + (B.z - A.z) * e, y0 = groundY(E, E.pos().x, E.pos().z);
      player(E).cameraCut({ x, y: y0 + c.from[2] + (c.to[2] - c.from[2]) * e, z, lx: L.x, ly: y0 + c.look[2], lz: L.z, fov: c.fov || 42, duration: 9, then: 'hold' });
    }
    return st.over != null && st.t > st.over + 0.8 ? 'done' : null;
  },
  target: () => null,
  exit(M, s, st, E) { const P = player(E); cine(false); P.cameraCut(null); P.setControlEnabled(true); for (const p of st.props || []) p.dispose(); if (st.g) st.g.userData.dispose(); },
};

// מרדכי ליד שולחן השידור (המראה והבמה — player/npc/scene.js ‏buildStudio)
function studio(E) {
  const N = npcOf(E);
  if (!N) return null;
  const g = N.get('mordechai');
  if (!g || g.prop !== 'studio') { dropPerson(E, 'mordechai'); N.scene('mordechai', { poi: 'radio_station' }); }
  return N.get('mordechai');
}
// הניידת חזרה לתחנה: מאחורי הגב של המצלמה הטנדר של זאב מחליף אותה ליד המדרכה (יוני הביא אותו)
export function bringPickup(M, E) {
  const V = E.api('vehicles'), van = M.vehicles.radio_van, v = van && V.get(van);
  if (M.vehicles.pickup_old && V.get(M.vehicles.pickup_old)) { M.vehicles._wait = M.vehicles.pickup_old; return; }
  const pose = v ? { x: v.x, z: v.z, heading: v.heading } : null;
  if (v) { V.despawn(van); delete M.vehicles.radio_van; }
  const vid = E.ensureRole(M, 'pickup_old', pose);
  if (vid && pose) V.teleport(vid, pose);
  if (vid) { M.vehicles._wait = vid; M.touched.add(vid); }
}

// האולפן האמיתי פתוח (ch1_studio.js) — בלי העמדה שבחוץ
const indoors = (M, E) => !M.noRooms && !!roomsOf(E, 'radio');

export const HANDLERS = { forgot, vignette };
export const HOOKS = {
  // מרדכי משדר מהעמדה שלו מול הרחוב, ונורת "בשידור" דולקת. (רק כשאין פנים לתחנה; אחרת — ch1_studio.js)
  'm05.s1': { enter(M, s, st, E) { if (!indoors(M, E)) studio(E); } },
  'm05.s4': { enter(M, s, st, E) { st.mk = E.place('mall', 'road'); }, target: (M, s, st) => (st.mk ? { x: st.mk.x, z: st.mk.z, radius: 15, label: 'הקניון' } : null) }, // מדברים בדרך, לא בעמידה
  'm05.s2': {
    enter(M, s, st, E) { if (indoors(M, E)) return; const g = studio(E); if (g) { st.tg = { x: g.x + fwdX(g.heading) * 2.7, z: g.z + fwdZ(g.heading) * 2.7 }; } },
  },
  'm05.s3': {
    enter(M, s, st, E) {
      if (indoors(M, E)) return;
      const N = npcOf(E), g = studio(E), p = E.pos();
      if (!g) return;
      N.lookAt('mordechai', p.x, null, p.z); st.g = g;
      const h = g.heading, sx = Math.cos(h), sz = Math.sin(h), y = g.y + 1.1;
      st.cams = [
        { x: g.x + fwdX(h) * 3.6 + sx * 1.5, y: y + 0.5, z: g.z + fwdZ(h) * 3.6 + sz * 1.5, lx: g.x, ly: y, lz: g.z, fov: 40 },
        { x: g.x + fwdX(h) * 1.7 - sx * 1.1, y: y + 0.15, z: g.z + fwdZ(h) * 1.7 - sz * 1.1, lx: g.x, ly: y + 0.05, lz: g.z, fov: 36 },
        { x: g.x - fwdX(h) * 1.5 + sx * 1.6, y: y + 0.7, z: g.z - fwdZ(h) * 1.5 + sz * 1.6, lx: p.x, ly: groundY(E, p.x, p.z) + 1.4, lz: p.z, fov: 44 }];
      player(E).setControlEnabled(false);
    },
    tick(M, s, st, E, dt) {
      if (!st.cams) return null;
      const cur = E.speaking(), N = npcOf(E);
      const i = cur && cur.char === 'mordechai' ? ['m05.01', 'm05.02', 'm05.03'].indexOf(cur.id) : -1;
      if (i === 1 && !st.swap) { st.swap = true; bringPickup(M, E); }
      if (i !== st.ci && i >= 0) { st.ci = i; player(E).cameraCut({ ...st.cams[i], duration: 30, then: 'hold' }); }
      const on = !!(cur && cur.char === 'mordechai'); if (on !== st.on && N) { st.on = on; N.talk('mordechai', on); }
      return null;
    },
    exit(M, s, st, E) { if (!st.swap) bringPickup(M, E); const N = npcOf(E); if (N && N.get('mordechai')) N.talk('mordechai', false); if (inside(E, 'radio')) return; player(E).cameraCut(null); player(E).setControlEnabled(true); },
  },
  // הנוסע לכיכר: המזוודה עולה איתו לארגז (רואים אותה כל הדרך)
  '*': { tick(M, s, st, E) { const v = E.pos().vid; if (v) M.lastCar = v; return null; } },
};
