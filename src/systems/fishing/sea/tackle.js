// מה שרואים ביד ובמים בזמן הדיג מהסירה: החכה (מתכופפת, הסליל מסתובב), החוט, הפיתיון, הדג שעולה מהעומק ונלחם ליד הסירה,
// הרשת והגאף של הסקיפר, והדג ביד. הדגמים — models/ (מכונה 86); נבנים כשמתחילים לדוג ומשתחררים בסוף.
import * as THREE from 'three';
import { fishMesh, rodMesh, rig, line, createFx, material } from '../models/index.js';

const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
const RIG = { jig: 'jig', plug: 'plug' };

export function createTackle(ctx) {
  const root = new THREE.Group(); root.name = 'sea-tackle';
  let on = false, rod = null, ln = null, lure = null, fish = null, fx = null, tool = null, t = 0, bend = 0, dip = 0, spin = 0, gone = null, K = null;
  const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), tipW = new THREE.Vector3(), L = new THREE.Vector3(), H = new THREE.Vector3();
  const R = () => ctx.api('render');
  function toolGeo(kind) { // רשת הרמה (חישוק, ידית, שק) או גאף (מוט עם קרס)
    const g = new THREE.Group(), P = [], N = [], C = [], add = (geo, m, h) => { const c = new THREE.Color(h), q = geo.toNonIndexed(); q.applyMatrix4(m); const p = q.attributes.position, n = q.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(c.r, c.g, c.b); } geo.dispose(); q.dispose(); };
    const M = (x, y, z, rx = 0) => new THREE.Matrix4().makeRotationX(rx).setPosition(x, y, z);
    add(new THREE.CylinderGeometry(0.016, 0.018, 1.5, 6), M(0, 0, 0.55, Math.PI / 2), '#c9d0d5'); add(new THREE.CylinderGeometry(0.024, 0.024, 0.3, 6), M(0, 0, 1.2, Math.PI / 2), '#23282d');
    if (kind === 'net') { add(new THREE.TorusGeometry(0.34, 0.014, 5, 18), M(0, 0, -0.52, Math.PI / 2), '#c9d0d5'); add(new THREE.SphereGeometry(0.33, 12, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M(0, 0, -0.52), '#2f8f74'); }
    else { add(new THREE.TorusGeometry(0.075, 0.009, 5, 10, Math.PI * 1.15), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(0, -0.07, -0.2), '#e8edf0'); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.add(new THREE.Mesh(geo, material())); g.userData.geo = geo; return g;
  }
  function clear() { if (!on && !gone) return; on = false; if (rod) rod.dispose(); if (ln) ln.dispose(); if (lure) lure.dispose(); if (fish) fish.dispose(); if (tool) { tool.removeFromParent(); tool.userData.geo.dispose(); } rod = ln = lure = fish = tool = null; if (!gone && fx) { fx.dispose(); fx = null; } if (!gone) root.removeFromParent(); }
  // נקודה בעולם לפי הסירה המצוירת
  function local(b, x, y, z, out) { const o = ctx.api('vehicles').object3d(b.vid); return o ? out.set(x, y, z).applyMatrix4(o.matrixWorld) : out.set(b.pose.x, 1, b.pose.z); }
  const waterY = (x, z) => (R().waveAt ? R().waveAt(x, z) : 0);

  const api = {
    active: () => on,
    start(b, f, cfg) {
      clear(); gone = null; on = true; t = 0; bend = 0.05; dip = 0; spin = 0; R().add(root);
      rod = rodMesh(cfg.rod); ln = line(); lure = rig(RIG[cfg.bait.replace('sea-', '')] || 'sinker'); if (!fx) fx = createFx(); root.add(rod.group, ln.mesh, lure.group, fx.group); K = { splashed: false, lift: 0, hold: false };
      ctx.api('player').setAction('rod', { prop: null });
    },
    bite() { dip = 1; }, hook() { dip = 0; bend = 0.7; },
    lose() { if (fish) { fish.dispose(); fish = null; } bend = 0; if (ln) ln.mesh.visible = false; if (lure) lure.group.visible = false; },
    land(kind) { if (tool) { tool.removeFromParent(); tool.userData.geo.dispose(); } tool = toolGeo(kind); root.add(tool); if (fx) fx.splash(L.x, waterY(L.x, L.z), L.z, 1.2); },
    show() { K.hold = true; if (ln) ln.mesh.visible = false; if (lure) lure.group.visible = false; if (tool) tool.visible = false; if (rod) rod.group.visible = false; ctx.api('player').setAction(fish && fish.len > 0.75 ? 'carryHeavy' : 'carry', { prop: null }); },
    // "תפוס ושחרר": הדג חוזר למים ושוחה לדרכו
    release() { if (!fish) return; gone = { m: fish, t: 0, x: L.x, z: L.z, h: K.h || 0, y: 0 }; fish = null; root.add(gone.m.group); if (fx) fx.splash(gone.x, waterY(gone.x, gone.z), gone.z, 1); },
    step(dt, b, f) { t += dt; void b; if (f.jerk) { dip = Math.max(dip, 0.55); f.jerk = 0; } },
    frame(real, b, f, deck) {
      const dt = Math.min(0.05, real || 0.016); if (!on || !rod) return; const d = deck.deckOf(b), S = deck.S, h = S.h; spin += dt;
      const fight = f.phase === 'fight', q = f.fight, want = fight ? cl(0.25 + q.T * 0.75, 0, 1) : f.phase === 'bite' ? 0.45 + 0.35 * Math.sin(spin * 17) : f.phase === 'land' ? 0.85 : f.troll ? 0.22 + 0.05 * Math.sin(spin * 5) : 0.08 + 0.03 * Math.sin(spin * 1.7) + dip * 0.4;
      bend += (want - bend) * (1 - Math.exp(-dt * 9)); dip = Math.max(0, dip - dt * 2.4);
      // הידיים: החכה מול החזה, הקצה קדימה ולמעלה; במאבק היא נמשכת למעלה וחזרה (פמפום)
      const o = ctx.api('vehicles').object3d(b.vid); if (!o) return; o.updateMatrixWorld(); o.getWorldQuaternion(_q);
      const sx = Math.sin(h), sz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h), pump = fight && f.reeling ? 0.14 * Math.sin(spin * 3.1) : 0, raise = (fight ? 0.95 : 0.72) + pump - dip * 0.3, lean = fight ? (f.lean || 0) * 0.5 : 0;
      local(b, S.x + sx * 0.34 + rx * 0.1, d.y + 1.06 + pump * 0.3, S.z + sz * 0.34 + rz * 0.1, H); rod.group.position.copy(H);
      // ‎+Y של החכה → קדימה-למעלה; ‎-Z שלה → למטה
      const up = new THREE.Vector3(sx * Math.cos(raise) + rx * lean, Math.sin(raise), sz * Math.cos(raise) + rz * lean).normalize(), fw = new THREE.Vector3(sx, 0, sz), back = new THREE.Vector3().crossVectors(up, new THREE.Vector3().crossVectors(fw, up)).normalize(), xa = new THREE.Vector3().crossVectors(up, back).normalize();
      // בסיס: Y=up, Z=‎-(קדימה-למטה)
      const zA = new THREE.Vector3().crossVectors(xa, up); if (zA.y < 0) { zA.negate(); xa.negate(); } rod.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xa, up, zA)).premultiply(_q);
      rod.bend(cl(bend, 0, 1), fight ? cl(q.side * 0.6 - lean, -1, 1) : 0); rod.reel(f.phase === 'drop' ? spin * 14 : fight && f.reeling ? -spin * (f.elec ? 26 : 11) : 0); if (rod.group.visible) { rod.group.updateMatrixWorld(); rod.tip.getWorldPosition(tipW); }
      // איפה החוט נכנס למים
      const far = f.troll ? 15 : fight ? cl(1.4 + q.dist * 0.16, 1.4, 9) : 1.15 + Math.min(1.4, f.depth * 0.03), sw = fight ? q.side * cl(q.dist * 0.2, 0.4, 5) : 0;
      local(b, S.x + sx * far + rx * sw, 0, S.z + sz * far + rz * sw, _v); const wx = _v.x, wz = _v.z, wy = waterY(wx, wz);
      if (f.phase === 'drop' && f.t < 0.9) { const k = cl(f.t / 0.8, 0, 1); L.set(tipW.x + (wx - tipW.x) * k, tipW.y - 0.5 + (wy - tipW.y + 0.4) * k * k, tipW.z + (wz - tipW.z) * k); if (k >= 1 && !K.splashed) { K.splashed = true; fx.splash(wx, wy, wz, 0.55); } }
      else L.set(wx, wy - (f.troll ? 0.25 : fight ? cl(q.dist * 0.16 - 0.5, 0.12, 3) : Math.min(2.5, f.depth)), wz);
      lure.group.position.copy(L); lure.group.visible = !fight && f.phase !== 'land' && f.phase !== 'lost' && !K.hold;
      if (f.phase !== 'show' && f.phase !== 'lost') ln.set(tipW.x, tipW.y, tipW.z, L.x, L.y, L.z, fight ? 0.02 : 0.12);
      if (!K.splashed && f.phase === 'wait') K.splashed = true;
      if (fight && (K.rip = (K.rip || 0) - dt) <= 0) { K.rip = 0.35 + (1 - q.run) * 0.5; if (q.dist < 22) { fx.ripple(wx, wy, wz, 0.5 + q.run); if (q.big && q.dist < 7) fx.splash(wx, wy, wz, 0.8); } }
      // הדג: רואים אותו מתחת למים כשהוא קרוב, ואז עולה
      if (f.fish && (f.phase === 'land' || f.phase === 'show' || (fight && q.dist < 13))) {
        if (!fish) { fish = fishMesh(f.fish.id, f.fish.len); fish.len = f.fish.len / 100; root.add(fish.group); }
        const g = fish.group, bh = b.pose.heading;
        if (f.phase === 'show') { // בידיים, מול החזה: הדג לרוחב
          const w = Math.min(0.02 + 0.5, 0.5), big = fish.len > 0.75; local(b, S.x + sx * (0.36 + fish.len * 0.04) , d.y + (big ? 0.98 : 1.1), S.z + sz * (0.36 + fish.len * 0.04), _v); g.position.copy(_v); g.rotation.set(0.05 * Math.sin(spin * 9) * (f.t < 2 ? 1 : 0.3), -(bh + h) + Math.PI / 2, 0, 'YXZ'); fish.flop(spin * (f.t < 2.2 ? 1 : 0.3)); L.set(_v.x + Math.sin(bh + h) * 1.6, 0, _v.z - Math.cos(bh + h) * 1.6); K.h = bh + h; void w;
        } else if (f.phase === 'land') { const k = cl((f.t - 0.5) / 0.9, 0, 1), e = k * k * (3 - 2 * k); local(b, S.x + sx * 0.5, d.y + 1.05, S.z + sz * 0.5, _v); g.position.set(wx + (_v.x - wx) * e, wy - 0.05 + (_v.y - wy) * e + 0.25 * Math.sin(e * Math.PI), wz + (_v.z - wz) * e); g.rotation.set(-0.5 * (1 - e), -(bh + h) + Math.PI / 2 * e, 0, 'YXZ'); fish.flop(spin); if (tool) { tool.position.copy(g.position); tool.position.y -= 0.12; tool.rotation.set(0.35 - 0.5 * e, -(bh + h) + 2.5, 0, 'YXZ'); } }
        else { const y = wy - cl((q.dist - 2.4) * 0.17, 0.02, 2.2) - 0.12 - (1 - q.run) * 0.05; g.position.set(wx, y, wz); const a = bh + h + (q.side > 0 ? 1.3 : -1.3) * (0.4 + 0.6 * Math.abs(q.side)); K.a = K.a == null ? a : K.a + Math.atan2(Math.sin(a - K.a), Math.cos(a - K.a)) * Math.min(1, dt * 4); g.rotation.set(0.12 * Math.sin(spin * 2), -K.a, 0.5 * Math.sin(spin * 1.6) * (1 - q.stam), 'YXZ'); fish.swim(spin, 0.4 + q.run); }
      }
      fx.update(dt);
    },
    // אחרי השחרור: הדג שוחה ומתרחק (נקרא תמיד — גם כשלא דגים)
    after(real) { if (!gone) return; const dt = Math.min(0.05, real || 0.016); gone.t += dt; const g = gone.m.group, k = gone.t; g.position.set(gone.x + Math.sin(gone.h) * k * 1.4, waterY(gone.x, gone.z) - 0.12 - k * 0.42, gone.z - Math.cos(gone.h) * k * 1.4); g.rotation.set(-0.22, -gone.h, 0, 'YXZ'); gone.m.swim(k * 1.3, 0.9); if (fx && !on) fx.update(dt); if (k > 4) { gone.m.dispose(); gone = null; if (!on) { if (fx) { fx.dispose(); fx = null; } root.removeFromParent(); } } },
    clear, dispose() { if (gone) { gone.m.dispose(); gone = null; } on = true; clear(); },
  };
  return api;
}
