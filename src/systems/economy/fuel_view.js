// מה שרואים בתחנת הדלק (r5-careers): מתדלק שעומד ליד המשאבות, ניגש לרכב, מחבר צינור, ומחכה שהמיכל יתמלא; ומיכל אדום שנשפך.
// נטען רק ליד תחנה (fuel.js). מתדלק אחד בלבד, בתחנה הקרובה, מ-75 מ'. הציור — אותם עזרים של העבודות (missions/jobs/fx.js).
import * as THREE from 'three';
import { fuelSite } from '../city/rooms/fuel_exterior.js';
import { addFx, removeFx, sceneGroup, makePerson, LOOKS, mat, box, cyl, headingOf } from '../missions/jobs/fx.js';

const LOOK = { ...LOOKS.worker, age: 46, height: 1.76, beard: { style: 'short', color: '#4a4038' }, outfit: { top: 'overalls', shirt: '#f5b700', main: '#0f3a5a', trousers: '#0f3a5a' }, accessories: ['kippah'] };
const N = 14; // מקטעי הצינור

export function createFuelView(ctx, sites) {
  const E = { api: (id) => ctx.api(id) };
  const H = (x, z) => { const C = ctx.api('city'), r = C.heightOnRoad ? C.heightOnRoad(x, z) : null, up = (C.standLift && C.standLift(x, z)) || 0; return (Number.isFinite(r) ? r : ctx.api('world').heightAt(x, z) || 0) + up; };
  const S = new Map();
  for (const s of sites) {
    const q = fuelSite(s.poly, (x, z) => ctx.api('world').heightAt(x, z) || 0), oc = q.Lx * 0.31, [x, z] = q.P(oc, 0);
    S.set(s.n, { x, z, r: Math.max(8, q.Lz * 0.5) + 3, pumps: [-0.25, 0.25].map((t) => q.P(oc, t * q.Lz)), rest: q.P(oc - 3.6, 0) });
  }
  let cur = null, man = null, wait = false, g = null, hose = null, fx = null, job = null, pour = null;

  function open(n) {
    cur = n; g = sceneGroup(E, 'fuel-view'); fx = addFx({ frame });
    const rest = S.get(n).rest; wait = true;
    makePerson(LOOK, 77).then((m) => {
      wait = false;
      if (!m) return;
      if (cur !== n || !g) { m.dispose(); return; }
      man = m; m.root.name = 'fuel-man'; m.root.position.set(rest[0], H(rest[0], rest[1]), rest[1]); m.yaw = 0; g.add(m.root);
    });
  }
  function close() {
    if (cur == null) return;
    cur = null; job = null;
    if (fx) removeFx(fx); fx = null;
    if (man) { man.dispose(); man = null; }
    if (hose) { hose.geometry.dispose(); hose = null; }
    if (g) g.userData.dispose(); g = null; pour = null;
  }
  // הצינור: צינור עגול דרך עקומה תלויה מהמשאבה עד פתח המיכל
  function hoseTo(a, b) {
    const mid = new THREE.Vector3((a.x + b.x) / 2, Math.min(a.y, b.y) - 0.55, (a.z + b.z) / 2);
    const geo = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), N, 0.035, 6);
    if (hose) { hose.geometry.dispose(); hose.geometry = geo; } else { hose = new THREE.Mesh(geo, mat(0x16181b, { r: 0.6, m: 0.1 })); hose.name = 'fuel-hose'; g.add(hose); }
    hose.visible = true;
  }
  // פתח המיכל: הצד השמאלי או הימני מאחור, לפי מה שקרוב למשאבה
  function portOf(vid, pump) {
    const o = ctx.api('vehicles').object3d(vid), v = ctx.api('vehicles').get(vid), sp = v && ctx.api('vehicles').spec(v.type);
    if (!o || !sp) return null;
    o.updateMatrixWorld();
    const at = (s) => o.localToWorld(new THREE.Vector3(s * (sp.w / 2 + 0.02), Math.min(0.95, sp.h * 0.6), sp.len * 0.3));
    const a = at(1), b = at(-1), d = (p) => Math.hypot(p.x - pump[0], p.z - pump[1]);
    const p = d(a) < d(b) ? a : b, s = p === a ? 1 : -1;
    const out = o.localToWorld(new THREE.Vector3(s * (sp.w / 2 + 0.55), 0, sp.len * 0.3 + 0.25));
    return { p, out };
  }
  function face(m, x, z, dt) { const want = headingOf(x - m.root.position.x, z - m.root.position.z), d = Math.atan2(Math.sin(want - m.yaw), Math.cos(want - m.yaw)); m.yaw += d * Math.min(1, dt * 8); m.root.rotation.y = -m.yaw; }
  function walk(m, to, dt, sp) {
    const dx = to.x - m.root.position.x, dz = to.z - m.root.position.z, d = Math.hypot(dx, dz);
    if (d < 0.12) { m.set('stand'); return true; }
    m.set('walk'); face(m, to.x, to.z, dt);
    const k = Math.min(1, (sp * dt) / d), x = m.root.position.x + dx * k, z = m.root.position.z + dz * k;
    m.root.position.set(x, H(x, z), z);
    return false;
  }
  function frame(dt) {
    if (pour) {
      pour.t += dt;
      const k = Math.min(1, pour.t / 0.5) * Math.min(1, Math.max(0, (3 - pour.t) / 0.4));
      pour.g.rotation.x = -1.15 * k;
      if (pour.t > 3) { pour.g.removeFromParent(); pour = null; if (cur === -1) { close(); return; } }
    }
    if (!man) return;
    if (job) {
      if (walk(man, job.out, dt, job.done ? 1.5 : 4.2)) face(man, job.port.x, job.port.z, dt);
      if (!job.on && (job.t += dt) > 1.1) { job.on = true; hoseTo(job.pump, job.port); nozzle(true); }
    } else if (cur > 0) { const r = S.get(cur).rest, p = ctx.api('player').position(); if (walk(man, { x: r[0], z: r[1] }, dt, 1.5) && p) face(man, p.x, p.z, dt); }
    man.update(dt);
  }
  let noz = null;
  function nozzle(on) {
    if (!on) { if (noz) noz.visible = false; return; }
    if (!noz || !noz.parent) { noz = new THREE.Group(); const a = box(0.07, 0.16, 0.22, mat(0xc8312b, { r: 0.45 })), b = cyl(0.022, 0.26, mat(0xb8bcc2, { m: 0.8, r: 0.3 })); b.rotation.x = Math.PI / 2; b.position.z = 0.2; noz.add(a, b); noz.name = 'fuel-nozzle'; g.add(noz); }
    noz.visible = true; noz.position.set(job.port.x + (job.out.x - job.port.x) * 0.35, job.port.y, job.port.z + (job.out.z - job.port.z) * 0.35); noz.lookAt(job.port);
  }

  return {
    site: (n) => S.get(n) || null,
    near(s, d) {
      if (cur === -1) return;
      if (cur != null && (cur !== s.n || d > 110) && !job) close();
      if (cur == null && d < 75 && !wait) open(s.n);
    },
    begin(n, vid) {
      if (cur !== n) { close(); open(n); }
      const q = S.get(n), v = ctx.api('vehicles').get(vid);
      const pump = q.pumps.slice().sort((a, b) => Math.hypot(a[0] - v.x, a[1] - v.z) - Math.hypot(b[0] - v.x, b[1] - v.z))[0];
      const at = portOf(vid, pump);
      if (at) job = { pump: new THREE.Vector3(pump[0], H(pump[0], pump[1]) + 1.25, pump[1]), port: at.p, out: at.out, t: 0, on: false };
    },
    progress() {},
    end() { job = null; if (hose) hose.visible = false; nozzle(false); },
    // המיכל הנייד: ג'ריקן אדום שנשפך לפתח המיכל
    can(vid) {
      const v = ctx.api('vehicles').get(vid), at = v && portOf(vid, [v.x + 5, v.z]);
      if (!at) return;
      if (cur == null) { cur = -1; g = sceneGroup(E, 'fuel-view'); fx = addFx({ frame }); }
      const c = new THREE.Group(), red = mat(0xc8312b, { r: 0.5, m: 0.05 });
      const b = box(0.17, 0.42, 0.32, red); b.position.y = 0.12; const h = box(0.05, 0.05, 0.2, red); h.position.y = 0.4; const sp = cyl(0.025, 0.22, mat(0xf5b700)); sp.position.set(0, 0.32, -0.2); sp.rotation.x = -0.8;
      c.add(b, h, sp); c.position.set(at.p.x + (at.out.x - at.p.x) * 0.7, at.p.y + 0.12, at.p.z + (at.out.z - at.p.z) * 0.7); c.rotation.order = 'YXZ'; c.rotation.y = Math.atan2(at.out.x - at.p.x, at.out.z - at.p.z); c.name = 'fuel-can';
      g.add(c); pour = { g: c, t: 0 };
    },
    state: () => ({ cur, man: !!man, hose: !!(hose && hose.visible), job: !!job }),
    dispose: close,
  };
}
