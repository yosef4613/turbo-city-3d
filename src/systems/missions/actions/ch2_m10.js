// משימה 10 — האגדה: ספסל בגינת בית החולים, מעבר משקיעה ללילה, והתצפית: מביטים במשקפת אל המגדלור הכבוי.
//   { type: 'lapse', from, to, sec, cam:{poi, …}, then:{x,z,heading} } — השעות עוברות מול העיניים; אחר כך כבר בדרך.
//   { type: 'binoculars', at, look, lines } — ניגשים למעקה, F — עיגול המשקפת והמגדלור החשוך.
import * as THREE from 'three';
import { box, cyl, mat, groundY, sceneGroup } from '../jobs/fx.js';
import { registerProps, makeProp } from './props.js';
import { npcOf, player, D, headingOf, fwdX, fwdZ, cine } from './ch1_kit.js';
import { addPerson, dropPerson } from './ch1_people.js';

registerProps({
  bench: () => {
    const g = new THREE.Group(), w = mat('#7a5233', { r: 0.8 }), m = mat('#2b2f33', { m: 0.5, r: 0.5 });
    for (const z of [-0.14, 0, 0.14]) { const b = box(1.7, 0.04, 0.11, w); b.position.set(0, 0.46, z); g.add(b); }
    for (const y of [0.66, 0.82]) { const b = box(1.7, 0.1, 0.03, w); b.position.set(0, y, 0.22); g.add(b); }
    for (const x of [-0.7, 0.7]) { const l = box(0.05, 0.46, 0.4, m); l.position.set(x, 0.23, 0); g.add(l); const p = box(0.05, 0.5, 0.04, m); p.position.set(x, 0.68, 0.23); g.add(p); }
    return { group: g, size: [1.7, 0.9, 0.5], height: 0.9, dispose() {} };
  },
  jelly: () => {
    const g = new THREE.Group(), c = cyl(0.04, 0.06, mat('#e8e6df', { r: 0.4 })); c.position.y = 0.03; g.add(c);
    const j = cyl(0.036, 0.035, mat('#d9304a', { r: 0.15 })); j.position.y = 0.075; g.add(j);
    return { group: g, size: [0.08, 0.1, 0.08], height: 0.1, dispose() {} };
  },
  viewer: () => { // משקפת תצפית על עמוד
    const g = new THREE.Group(), m = mat('#3c5a4a', { m: 0.5, r: 0.45 }), b = mat('#b98a35', { m: 0.8, r: 0.35 }), k = mat('#15181c', { r: 0.4 });
    const p = cyl(0.06, 1.2, m); p.position.y = 0.6; g.add(p); const f = cyl(0.2, 0.05, m); f.position.y = 0.025; g.add(f);
    const h = box(0.36, 0.2, 0.34, m); h.position.y = 1.35; g.add(h);
    for (const x of [-0.09, 0.09]) { const t = cyl(0.055, 0.2, b); t.rotation.x = Math.PI / 2; t.position.set(x, 1.36, -0.24); g.add(t); const l = cyl(0.048, 0.21, k); l.rotation.x = Math.PI / 2; l.position.set(x, 1.36, -0.24); g.add(l); }
    return { group: g, size: [0.4, 1.46, 0.5], height: 1.46, focus: { y: 1.35, z: 0 }, dispose() {} };
  },
});

let BENCH = null;
const SPOT = { x: 2676, z: 1270.5, h: 0 };
export function hospitalBench(M, E) {
  const N = npcOf(E);
  if (!N) return;
  if (!BENCH) { const p = makeProp('bench', {}), G = sceneGroup(E, 'story-bench'); G.add(p.group); G.position.set(SPOT.x, groundY(E, SPOT.x, SPOT.z), SPOT.z); G.rotation.y = -SPOT.h; const j = makeProp('jelly', {}); j.group.position.set(0.55, 0.48, 0); G.add(j.group); BENCH = { p, G, j }; }
  const y = groundY(E, SPOT.x, SPOT.z);
  if (!N.get('menashe')) N.spawn('menashe', { x: SPOT.x, z: SPOT.z, heading: SPOT.h });
  N.follow('menashe', () => ({ x: SPOT.x + 0.1, y: y - 0.02, z: SPOT.z, heading: SPOT.h, state: 'sit' }));
  if (!N.get('shmuel')) addPerson(E, { id: 'shmuel', look: 'shmuel', char: 'shmuel', wave: true }, { x: SPOT.x + 1.6, z: SPOT.z - 0.5, heading: -0.7 });
}
export function benchOff(E) { if (BENCH) { BENCH.p.dispose(); BENCH.j.dispose(); BENCH.G.userData.dispose(); BENCH = null; } dropPerson(E, 'menashe'); dropPerson(E, 'shmuel'); }

const lapse = {
  enter(M, s, st, E) {
    st.t = -1.5; st.n = -1; // שחור קצר: הקול כבר מתחיל, והעולם סביב המגדלור נטען
    const P = player(E); P.setControlEnabled(false); cine(true);
    E.api('ui').fade(true, 280);
    st.vid = E.pos().vid || M.lastCar;
    st.c = E.api('world').poi(s.cam.poi);
    if (s.lines) E.say(M, { kind: 'scene', lines: s.lines }); // הקול ממשיך מעל השקיעה
  },
  tick(M, s, st, E, dt) {
    st.t += dt;
    const P = player(E), core = E.api('core'), sec = s.sec || 6;
    if (st.t < -1.1) return null;
    const u = Math.max(0, Math.min(1, st.t / sec)), n = Math.floor(u * 10);
    if (n !== st.n) { st.n = n; core.setTime(s.from + (s.to - s.from) * (n / 10)); }
    if (st.t >= 0 && !st.lit) { st.lit = true; E.api('ui').fade(false, 600); }
    const c = st.c, y = 0, e = u * u * (3 - 2 * u), C = s.cam;
    P.cameraCut({ x: c.x + C.from[0] + (C.to[0] - C.from[0]) * e, y: y + C.from[1] + (C.to[1] - C.from[1]) * e, z: c.z + C.from[2] + (C.to[2] - C.from[2]) * e, lx: c.x, ly: y + (C.ly || 20), lz: c.z, fov: C.fov || 40, duration: 9, then: 'hold' });
    if (u >= 1 && !st.out && (!s.lines || !E.speaking() || st.t > sec + 9)) {
      st.out = 0.001; E.api('ui').fade(true, 350);
    }
    if (st.out) {
      st.out += dt;
      if (st.out > 0.45 && !st.moved) {
        st.moved = true;
        const V = E.api('vehicles'), a = s.then, v = st.vid && V.get(st.vid);
        if (a) { const q = E.place({ x: a.x, z: a.z, approx: true }, 'road') || a, pose = { x: q.x, z: q.z, heading: Number.isFinite(a.heading) ? a.heading : q.heading || 0 }; if (v) { V.teleport(st.vid, pose); if (!E.pos().vid) P.enter(st.vid, true); } else P.teleport(pose.x, pose.z, pose.heading); }
        P.cameraCut(null); cine(false); E.api('ui').fade(false, 700);
      }
      if (st.out > 0.8) return 'done';
    }
    return null;
  },
  target: () => null,
  exit(M, s, st, E) { const P = player(E); cine(false); P.cameraCut(null); P.setControlEnabled(true); if (E.api('core').time && Math.abs(E.api('core').time().tod - s.to) > 0.6 && !st.moved) E.api('core').setTime(s.to); },
};

let mask = null;
function lens(on) {
  if (typeof document === 'undefined') return;
  if (!mask) { mask = document.createElement('div'); mask.style.cssText = 'position:fixed;inset:0;z-index:20;pointer-events:none;opacity:0;transition:opacity .35s;background:radial-gradient(circle at 36% 50%,transparent 0 31vh,rgba(0,0,0,.96) 33vh),radial-gradient(circle at 64% 50%,transparent 0 31vh,rgba(0,0,0,.96) 33vh);background-blend-mode:normal;-webkit-mask-composite:source-in'; const p = 'radial-gradient(circle at 38% 50%,transparent 0 33vh,#000 33.6vh),radial-gradient(circle at 62% 50%,transparent 0 33vh,#000 33.6vh)'; mask.style.background = 'rgba(2,4,8,.97)'; mask.style.webkitMaskImage = p; mask.style.maskImage = p; mask.style.webkitMaskComposite = 'source-in'; mask.style.maskComposite = 'intersect'; document.body.appendChild(mask); }
  mask.style.opacity = on ? '1' : '0';
}
const binoculars = {
  wantsInteract: () => true,
  enter(M, s, st, E) {
    st.req = { foot: true }; st.ph = st.phase = 'walk'; st.t = 0;
    const a = E.place(s.at, 'foot'), L = E.api('world').poi(s.look || 'lighthouse'), h = headingOf(L.x - a.x, L.z - a.z);
    st.at = { x: a.x + fwdX(h) * 3, z: a.z + fwdZ(h) * 3 }; st.h = h; st.L = L;
    // על שפת הרחבה, בצד הרחוק מתחנת הרכבל (שם F קונה כרטיס)
    { let t = null; try { t = E.api('city').cablecar().stations().top; } catch { t = null; } const c = E.api('world').poi('hills_lookout'); if (t && c && s.at === 'hills_lookout') { let b = -1; for (let i = 0; i < 24; i++) { const q = (i / 24) * Math.PI * 2, x = c.x + Math.sin(q) * 19, z = c.z - Math.cos(q) * 19, d = D({ x, z }, t); if (d > b) { b = d; st.at = { x, z }; } } } }
    st.p = makeProp('viewer', {}); st.g = sceneGroup(E, 'story-viewer'); st.g.add(st.p.group);
    st.g.position.set(st.at.x, groundY(E, st.at.x, st.at.z), st.at.z); st.g.rotation.y = -h;
    st.stand = { x: st.at.x - fwdX(h) * 0.75, z: st.at.z - fwdZ(h) * 0.75 };
  },
  tick(M, s, st, E, dt) {
    if (st.ph === 'walk') { const n = D(E.pos(), st.stand) < 1.8; if (n !== st.near) { st.near = n; M.dirty = true; } return null; }
    st.t += dt;
    // המבט: מתרחק ומתקרב לאט אל המגדלור שעומד חשוך מעל המים
    const L = st.L, y = groundY(E, L.x, L.z), u = Math.min(1, st.t / 11), r = 520 - 110 * u, a = 1.14 + 0.05 * u; // מהכיוון של התצפית, מעל העצים
    if (!st.back) player(E).cameraCut({ x: L.x + Math.sin(a) * r, y: 74 - 10 * u, z: L.z - Math.cos(a) * r, lx: L.x + Math.sin(st.t * 0.7) * 0.8, ly: y + 21 + Math.sin(st.t * 1.1) * 0.5, lz: L.z, fov: 10, duration: 9, then: 'hold' });
    if (!st.said && st.t > 2.2) { st.said = true; E.say(M, { kind: s.kind || 'scene', lines: s.lines }, () => { st.over = st.t; }); }
    if (st.over != null && !st.back && st.t > st.over + 0.6) { st.back = st.t; lens(false); cine(false); player(E).cameraCut(null); player(E).setAction(null); }
    return st.back && st.t > st.back + 0.5 ? 'done' : null;
  },
  interact(M, s, st, E) {
    if (st.ph !== 'walk' || !st.near) return false;
    const P = player(E); P.teleport(st.stand.x, st.stand.z, st.h); P.setControlEnabled(false); P.setAction('look'); cine(true); lens(true); E.play('click');
    st.ph = st.phase = 'look'; st.t = 0; M.dirty = true;
    return true;
  },
  target: (M, s, st) => (st.ph === 'walk' && !st.near ? { ...st.stand, radius: 1.4, label: 'המשקפת' } : null),
  objective: (M, s, st) => (st.ph === 'walk' ? (st.near ? 'F — הבט במשקפת' : 'לך אל המשקפת שליד המעקה') : 'המגדלור. כבוי.'),
  exit(M, s, st, E) { lens(false); cine(false); const P = player(E); P.cameraCut(null); P.setAction(null); P.setControlEnabled(true); const p = st.p, g = st.g; setTimeout(() => { p.dispose(); g.userData.dispose(); }, st.ph === 'look' ? 30000 : 0); },
};

export const HANDLERS = { lapse, binoculars };
export const HOOKS = {
  'm10.s1': { enter(M, s, st, E) { hospitalBench(M, E); } },
  'm10.s2': { enter(M, s, st, E) { hospitalBench(M, E); } },
  'm10.s3': { enter(M, s, st, E) { hospitalBench(M, E); } },
  'm10.s4': { enter(M, s, st, E) { benchOff(E); } },
};
