// משימה 6 — שוקי: הקופה הישנה של זאב מתחת לכיסוי, מירוץ לאורך הטיילת עם יריב שיש לו אופי, ופלאפל למנצח.
//   { type: 'uncover', role } — ליד המוסך רכב מכוסה: F מושך את הבד, ונשאר רכב אמיתי של התפקיד.
//   על race: "drama": true — שוקי קופץ רגע לפני ה"צא", צופר כשהוא עוקף, מנסה הכול לפני הסוף — ונכנס רחב מדי לסיבוב האחרון.
import { progressOn } from '../roadnet.js';
import * as THREE from 'three';
import { box, cyl, sphere, mat, sceneGroup, groundY } from '../jobs/fx.js';
import { registerProps } from './props.js';
import { npcOf, player, carPoint, specOf, D, clamp, smooth, headingOf } from './ch1_kit.js';
import { addPerson, dropPerson } from './ch1_people.js';

registerProps({
  // מנת פלאפל: פיתה, כדורים, ירק וטחינה, עטופה בנייר
  falafel: () => {
    const g = new THREE.Group(), pita = mat('#d9b77c', { r: 0.9 }), ball = mat('#8a5a2b', { r: 0.9 }), gr = mat('#5c9a3c', { r: 0.8 }), rd = mat('#c8402f', { r: 0.6 }), pp = mat('#f2efe6', { r: 0.8 });
    const p = sphere(0.075, pita); p.scale.set(0.15, 0.13, 0.07); p.position.y = 0.1; g.add(p);
    const w = cyl(0.055, 0.1, pp); w.position.y = 0.05; g.add(w);
    for (let i = 0; i < 4; i++) { const b = sphere(0.022, ball); b.position.set(-0.04 + i * 0.027, 0.162 + (i % 2) * 0.008, 0.004); g.add(b); }
    for (let i = 0; i < 3; i++) { const l = box(0.03, 0.012, 0.03, i % 2 ? rd : gr); l.position.set(-0.03 + i * 0.03, 0.155, -0.016); l.rotation.z = i * 0.7; g.add(l); }
    return { group: g, size: [0.15, 0.19, 0.08], height: 0.19, dispose() {} };
  },
});

// בד מכוסה על רכב: רשת שיורדת לפי הצללית של הדגם, עם קפלים
function sheet(sp) {
  const d = sp.d || {}, L = (d.L || sp.len || 4.8) + 0.4, W = (d.W || sp.w || 1.9) + 0.5, H = (d.H || 1.4) + 0.12; // רווח מהגוף: המכסה, המראות והירכתיים בלטו דרך הבד וגילו את ההפתעה
  const nose = (d.nose || 0.75) + 0.14, belt = (d.belt || 0.95) + 0.12, hood = d.hood || 1.4, ws = d.ws || 0.7, roof = d.roof || 1.2, rw = d.rw || 0.6;
  const top = (u) => { const s = u * L; const a = hood + 0.1, b = a + ws, c = b + roof, e = c + rw; const m = (x, x0, x1, y0, y1) => y0 + (y1 - y0) * smooth((x - x0) / (x1 - x0)); return s < 0.12 ? nose * 0.9 : s < a ? m(s, 0, a, nose, belt) : s < b ? m(s, a, b, belt, H) : s < c ? H : s < e ? m(s, c, e, H, belt + 0.06) : belt + 0.03; };
  const nx = 13, nz = 27, pos = [], idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const u = j / nz, v = (i / nx) * 2 - 1, av = Math.abs(v), side = clamp((av - 0.62) / 0.38, 0, 1);
    const t = top(clamp(u, 0, 1)), end = Math.min(1, Math.min(u, 1 - u) / 0.035);
    const fold = Math.sin(u * 46) * 0.035 * side + Math.sin(u * 23 + 1) * 0.02 * side;
    const x = Math.sign(v) * (Math.min(av, 0.62) / 0.62 * (W / 2 - 0.13) + side * (0.13 + fold));
    const y = (t * (1 - side * side) + 0.1 * side * side - 0.03 * Math.cos(v * 3)) * end + 0.08 * (1 - end);
    pos.push(x, Math.max(0.05, y), (u - 0.5) * L);
    if (i < nx && j < nz) { const a = j * (nx + 1) + i; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat('#a7a596', { r: 0.95, m: 0, ds: true })); m.castShadow = true; m.receiveShadow = true;
  m.userData.p0 = Float32Array.from(pos);
  return m;
}
const uncover = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    st.req = { foot: true }; st.k = 0;
    const V = E.api('vehicles'), a = s.at;
    if (E.pos().vid) player(E).exit();
    if (E.api('traffic').clearArea) E.api('traffic').clearArea(a.x, a.z, 8);
    st.vid = E.ensureRole(M, s.role, { x: a.x, z: a.z });
    E.makeRoom(a, st.vid);
    if (st.vid) V.teleport(st.vid, a);
    st.g = sceneGroup(E, 'story-cover');
    st.m = sheet(specOf(E, st.vid));
    st.g.add(st.m); st.g.position.set(a.x, groundY(E, a.x, a.z), a.z); st.g.rotation.y = -a.heading;
  },
  spot: (st, E) => carPoint(E, st.vid, -(specOf(E, st.vid).w || 1.9) / 2 - 0.9, 0.4),
  tick(M, s, st, E, dt) {
    const sp = uncover.spot(st, E);
    if (!sp) return 'done';
    // מכל צד של הרכב, ולא רק מנקודה אחת משמאלו (r8-clear)
    const v0 = E.vehicle(st.vid), n = D(E.pos(), sp) < 2.3 || (!E.pos().vid && !!v0 && D(E.pos(), v0) < (specOf(E, st.vid).len || 4.5) / 2 + 1.5);
    if (n !== st.near) { st.near = n; M.dirty = true; }
    if (!st.pull) return null;
    st.k = Math.min(1, st.k + dt / 1.5);
    // הבד נמשך אל יוסף (שמאלה), גולש מהגג ונערם על הרצפה
    const p0 = st.m.userData.p0, P = st.m.geometry.attributes.position, k = smooth(st.k);
    for (let i = 0; i < P.count; i++) {
      const x = p0[i * 3], y = p0[i * 3 + 1], z = p0[i * 3 + 2], lag = clamp(k * 1.7 - (x + 1.1) * 0.3, 0, 1);
      P.setXYZ(i, x + (-2.1 - x * 0.45) * lag, y + Math.sin(lag * Math.PI) * 0.35 + (0.08 + 0.06 * Math.sin(z * 9 + x * 5) - y) * lag * lag, z * (1 - 0.45 * lag));
    }
    P.needsUpdate = true; st.m.geometry.computeVertexNormals();
    if (st.k >= 1) { st.rest = (st.rest || 0) + dt; if (st.rest > 0.7) return 'done'; }
    return null;
  },
  interact(M, s, st, E) {
    if (!st.near || st.pull) return false;
    const p = E.pos(), v = E.vehicle(st.vid);
    player(E).teleport(p.x, p.z, headingOf(v.x - p.x, v.z - p.z)); player(E).setAction('pull');
    st.pull = true; E.play('whoosh'); M.dirty = true;
    return true;
  },
  target(M, s, st, E) { const p = uncover.spot(st, E); return p && !st.near ? { x: p.x, z: p.z, radius: 1.5, label: 'הכיסוי שליד המוסך' } : null; },
  objective: (M, s, st) => (st.pull ? 'הופה!' : st.near ? 'F — הסר את הכיסוי' : s.objective),
  exit(M, s, st, E) { player(E).setAction(null); const g = st.g, m = st.m; setTimeout(() => { m.geometry.dispose(); g.userData.dispose(); }, st.k >= 1 ? 12000 : 0); if (st.vid) M.touched.add(st.vid); },
};

// שוקי נוהג: הדמות במושב הנהג של הקופה שלו
function atWheel(E, vid) {
  const N = npcOf(E), V = E.api('vehicles');
  if (!N || !V.get(vid)) return;
  if (!N.get('shuki')) { const v = V.get(vid); N.spawn('shuki', { x: v.x, z: v.z, heading: v.heading }); }

  N.follow('shuki', () => {
    const v = V.get(vid), q = v && V.seat && V.seat(vid, 'driver');
    if (!q) return { ...last, state: 'stand' };
    const s = Math.sin(v.heading), c = Math.cos(v.heading), eye = q.eye && Number.isFinite(q.eye.y) ? q.eye.y : q.y + 1.05;
    last = { x: v.x + q.x * c - q.z * s, z: v.z + q.x * s + q.z * c, y: (Number.isFinite(v.y) ? v.y : 0) + Math.max(0.02, eye - 0.04 - 1.231), heading: v.heading, state: 'sit' };
    return last;
  });
}
let last = { x: 0, z: 0, heading: 0 };
const START = { x: 960, z: 2227 };
function shukiAtStart(M, E) {
  const V = E.api('vehicles');
  if (!M.vehicles.shuki_coupe || !V.get(M.vehicles.shuki_coupe)) { const vid = E.ensureRole(M, 'shuki_coupe', START); if (vid) { M.vehicles.shuki_coupe = vid; } }
  const vid = M.vehicles.shuki_coupe, p = vid && carPoint(E, vid, 1.7, 1.6);
  if (p && !(npcOf(E) || { get: () => 1 }).get('shuki')) addPerson(E, { id: 'shuki', look: 'shuki', char: 'shuki', wave: true }, { x: p.x, z: p.z, heading: p.h + Math.PI / 2 });
  return vid;
}

export const HANDLERS = { uncover };
export const HOOKS = {
  'm06.s2': { enter(M, s, st, E) { shukiAtStart(M, E); } },
  'm06.s3': { enter(M, s, st, E) { shukiAtStart(M, E); } },
  'm06.s4': {
    tick(M, s, st, E, dt) {
      const V = E.api('vehicles'), r = st.rivals && st.rivals[0];
      if (!r) return null;
      if (!st.dr) {
        st.dr = { base: r.base, t: 0 };
        // הקופה שעמדה בזינוק היא עצמה היריב
        const deco = M.vehicles.shuki_coupe; if (deco && deco !== r.vid) { V.despawn(deco); delete M.vehicles.shuki_coupe; }
        dropPerson(E, 'shuki'); atWheel(E, r.vid);
      }
      const o = st.dr, v = V.get(r.vid);
      if (!v) return null;
      if (st.phase === 'count') { if (st.cd < 0.45 && !o.jump) { o.jump = true; V.setControls(r.vid, { throttle: 1 }); } return null; }
      if (st.phase !== 'run') return null;
      o.t += dt;
      const total = st.lens[st.lens.length - 1], prog = r.drv.progress(), p = E.pos();
      const d = D(p, v), left = total - prog;
      // צופר כשהוא חולף צמוד
      if (d < 7 && !o.near && o.t > 4) { o.near = 6; E.play('horn'); } o.near = Math.max(0, (o.near || 0) - dt) || 0;
      // הקטע האחרון: נותן הכול — ואז רחב מדי בסיבוב
      // המירוץ הראשון צמוד לכל נהג: הפער ביניכם קובע כמה הוא לוחץ (מוביל בהרבה — משוויץ ומאט, מפגר — רודף)
      const pr = progressOn(st.full, st.lens, p.x, p.z, st.pi, 30), gap = prog - pr.s; // חיובי: שוקי לפנים
      const press = gap > 60 ? 0.55 : gap > 25 ? 0.7 : gap > 6 ? 0.86 : gap < -45 ? 1.12 : 1;
      if (left > 95) r.base = o.base * press;
      if (left < 330 && left > 150 && gap < 12) r.base = o.base * 1.14;
      else if (left <= 150 && left > 95 && !o.miss) { o.miss = true; o.missT = 1.5; E.play('skid'); E.flash('שוקי רחב מדי בסיבוב!', 1400, 'ok'); }
      else if (left <= 95) r.base = o.base * (gap > 0 ? 0.7 : 0.95); // אחרי הטעות הוא מתאושש לאט: מי שנצמד — עובר אותו
      if (o.missT > 0) { o.missT -= dt; r.base = o.base * 0.45; }
      return null;
    },
    exit(M, s, st, E) { const N = npcOf(E); if (N && N.get('shuki')) { N.follow('shuki', null); N.despawn('shuki'); } },
  },
  'm06.s5': {
    // במרינה: שוקי יוצא מהקופה עם פלאפל ביד
    enter(M, s, st, E) {
      const p = E.pos(), v = p.vid;
      const at = v ? carPoint(E, v, -3.2, 1.5) : { x: p.x + 2, z: p.z, h: 0 };
      dropPerson(E, 'shuki');
      addPerson(E, { id: 'shuki', look: 'shuki', char: 'shuki' }, { x: at.x, z: at.z, heading: headingOf(p.x - at.x, p.z - at.z) });
      const c = v && carPoint(E, v, -6.5, 1), V = E.api('vehicles'), vid = c && E.ensureRole(M, 'shuki_coupe', c);
      if (vid) { V.teleport(vid, { x: c.x, z: c.z, heading: c.h }); M.vehicles.shuki_coupe = vid; }
      if (v) player(E).exit();
    },
  },
};
