// מה שרואים ביד ובמים בזמן הדיג מהסירה: החכה ביד של יוסף (מתכופפת, הסליל מסתובב), החוט דרך הטבעות, הפיתיון, הדג שעולה מהעומק
// ונלחם ליד הסירה, הרשת והגאף של הסקיפר, והדג ביד. הדגמים — models/ (מכונה 86); נבנים כשמתחילים לדוג ומשתחררים בסוף.
import * as THREE from 'three';
import * as F from '../models/index.js';
import { createRig, fishingPose, fishPlace } from '../pose.js'; // הגוף של יוסף כשהוא דג — משותף עם היבשה (מכונה 84)

const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const RIGS = { 'sea-mackerel': 'strips' };

export function createTackle(ctx) {
  const R = () => ctx.api('render'), P = () => ctx.api('player');
  const root = new THREE.Group(); root.name = 'sea-tackle';
  let on = false, rod = null, holder = null, ln = null, lure = null, sink = null, fish = null, tool = null, gulls = null, gullAt = null, bend = 0, dip = 0, spin = 0, crank = 0, gone = null, K = {}, inRoot = false;
  const HOLD = {}, GUNWALE = 0.34; // גובה שפת הסירה מעל הסיפון (mesh_boat.js — topZ)
  const J = createRig(), pose = (p, k, t) => fishingPose(J, p, k, t), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const _v = new THREE.Vector3(), tip = new THREE.Vector3(), L = new THREE.Vector3(), G = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ');
  const attach = () => { if (!inRoot) { R().add(root); inRoot = true; } };
  const detach = () => { if (inRoot && !on && !gone && !gulls) { R().remove(root); root.removeFromParent(); inRoot = false; } };
  function local(b, x, y, z, out) { const o = ctx.api('vehicles').object3d(b.vid); return o ? out.set(x, y, z).applyMatrix4(o.matrixWorld) : out.set(b.pose.x, 1, b.pose.z); }
  function clear() {
    if (!on) return; on = false; P().setAction(null, { prop: null });
    for (const m of [rod, ln, lure, sink, fish, tool]) if (m) m.dispose(); if (holder) holder.removeFromParent();
    rod = holder = ln = lure = sink = fish = tool = null; detach();
  }

  return {
    // כששוכרים: צביעת הדגים, והתוכניות של הדיג ושל יוסף על הסיפון (בובה) מתקמפלות עכשיו — ולא כשעולים או מטילים
    warm: () => F.setup(ctx).then(() => { const m = P().puppetMesh && P().puppetMesh(), r = R(); return m && r.prepare ? r.prepare(m) : null; }).catch((e) => ctx.warn('דיג בים, חימום: ' + (e && e.message))), active: () => on,
    // להקת השחפים של הנקודה הקרובה (הדגם המפורט; props.js מצייר את הרחוקות)
    birds(s) { if ((s && s.id) === gullAt) return; if (gulls) { gulls.dispose(); gulls = null; } gullAt = s ? s.id : null; if (s) { attach(); gulls = F.birds(s.x, s.z, { n: 7, r: 13, h: 9 }); root.add(gulls.group); } else detach(); },
    start(b, f, cfg) {
      clear(); on = true; bend = 0.05; dip = 0; attach(); K = { splashed: false };
      rod = F.rodMesh(cfg.rod); holder = new THREE.Group(); holder.name = 'sea-rod'; holder.add(rod.group); root.add(holder); ln = F.line(); lure = F.rig(RIGS[cfg.bait] || cfg.bait); sink = cfg.weight === 'w0' || cfg.bait === 'sea-jig' ? null : F.rig('sinker');
      root.add(ln.group, lure.group); if (sink) root.add(sink.group); Object.assign(J, createRig(), { elev: 0.55, reelScale: cfg.rod === 'SR-JIG' ? 1.4 : -1.1 });
      P().setAction('custom', { prop: null, pose });
    },
    resting: () => K.show && J.fishK === 3,
    bite() { dip = 1; }, hook() { dip = 0; },
    lose() { if (fish) { fish.dispose(); fish = null; } for (const m of [ln, lure, sink]) if (m) m.group.visible = false; },
    land(kind) { if (tool) tool.dispose(); tool = kind === 'net' ? F.landingNet(true) : F.gaff(); tool.kind = kind; root.add(tool.group); F.splash(L.x, L.z, 1.3); },
    show(f) { K.show = true; for (const m of [ln, lure, sink, tool]) if (m) m.group.visible = false; holder.visible = false; K.showT = 0; },
    // "תפוס ושחרר": הדג חוזר למים ושוחה לדרכו
    release() { if (!fish) return; if (gone) gone.m.dispose(); gone = { m: fish, t: 0, x: K.rx, z: K.rz, h: K.h || 0 }; fish = null; F.splash(gone.x, gone.z, 1.4); },
    step(dt, b, f) { if (f.jerk) { dip = -0.8; f.jerk = 0; } },
    frame(real, b, f, deck, player) {
      const dt = Math.min(0.05, real || 0.016); if (!on || !rod) return; const d = deck.deckOf(b), S = deck.S, h = S.h, bh = b.pose.heading; spin += dt; void player;
      const fight = f.phase === 'fight', q = f.fight, tight = fight ? cl(0.2 + q.T * 0.85, 0, 1.15) : f.phase === 'bite' ? 0.42 + 0.34 * Math.sin(spin * 17) : f.phase === 'land' ? 0.8 : f.troll ? 0.26 + 0.05 * Math.sin(spin * 5) : 0.09 + 0.03 * Math.sin(spin * 1.7) + Math.max(0, dip) * 0.4 - Math.min(0, dip) * 0.35;
      bend += (tight - bend) * (1 - Math.exp(-dt * 9)); dip += (0 - dip) * Math.min(1, dt * 5);
      const o = ctx.api('vehicles').object3d(b.vid); if (!o) return; o.updateMatrixWorld();
      // החכה בידיים: רגילה — מעט מעל האופק; במאבק — נמשכת למעלה ויורדת (פמפום), ונוטה נגד הדג. pose.js מניח את הידיים על אותו מצב
      const pump = fight && f.reeling ? 0.16 * Math.sin(spin * 2.6) : 0, k0 = 1 - Math.exp(-dt * 8);
      J.elev += ((fight || f.phase === 'land' ? 0.92 + pump : f.phase === 'bite' ? 0.42 : 0.55 - dip * 0.55) - J.elev) * k0; J.yaw += ((fight ? (f.lean || 0) * 0.55 : 0) - J.yaw) * k0; J.back += ((fight ? 0.35 + 0.65 * q.T : 0) - J.back) * k0 * 0.6; J.lean = J.yaw;
      crank += (fight && f.reeling ? (f.elec ? 24 : 9.5) : 0) * dt; J.reelK += ((fight && f.reeling && !f.elec ? 1 : 0) - J.reelK) * k0; J.crank = crank; J.look += ((fight ? 0.1 : 0.04) - J.look) * k0; J.show += ((K.show ? 1 : 0) - J.show) * (1 - Math.exp(-dt * 7));
      if (!K.show) {
        local(b, S.x, d.y, S.z, holder.position); o.getWorldQuaternion(_q); holder.quaternion.copy(_q).multiply(_q2.setFromAxisAngle(UP, -h));
        rod.group.position.set(J.gx, J.gy, J.gz); E.set(J.elev, -J.yaw, 0); rod.group.quaternion.setFromEuler(E); rod.bend(cl(bend, 0, 1.2), fight ? cl(q.side * 0.7 - J.yaw * 0.7, -1, 1) : 0); rod.reel(f.phase === 'drop' ? spin * 20 : crank);
        holder.updateWorldMatrix(true, true); rod.tip.getWorldPosition(tip);
      }
      // איפה החוט נכנס למים, ביחס ליוסף
      const sx = Math.sin(h), sz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h), far = f.troll ? 15 : fight ? cl(1.7 + q.dist * 0.16, 1.7, 9) : 1.75 + Math.min(1.2, f.depth * 0.03), sw = fight ? q.side * cl(q.dist * 0.2, 0.4, 5) : 0;
      local(b, S.x + sx * far + rx * sw, 0, S.z + sz * far + rz * sw, _v); K.wx = K.wx == null || !fight ? _v.x : K.wx + (_v.x - K.wx) * Math.min(1, dt * 5); K.wz = K.wz == null || !fight ? _v.z : K.wz + (_v.z - K.wz) * Math.min(1, dt * 5);
      const wx = K.wx, wz = K.wz, wy = F.waterY(wx, wz);
      if (f.phase === 'drop' && f.t < 0.9) { const k = cl(f.t / 0.8, 0, 1); L.set(tip.x + (wx - tip.x) * k, tip.y - 0.5 + (wy - tip.y + 0.4) * k * k, tip.z + (wz - tip.z) * k); if (k >= 0.99 && !K.splashed) { K.splashed = true; F.splash(wx, wz, 0.6); } }
      else L.set(wx, wy - (f.troll ? 0.3 : fight ? cl(q.dist * 0.16 - 0.5, 0.12, 3) : Math.min(2.8, f.depth)), wz);
      const out = f.phase === 'drop' || f.phase === 'wait' || f.phase === 'bite';
      lure.group.visible = out; lure.group.position.copy(L); lure.group.rotation.set(0, f.troll ? -bh : spin * 0.6, 0); if (sink) { sink.group.visible = out; sink.group.position.set(L.x, L.y - 0.35, L.z); }
      if (fish && (fight || f.phase === 'land')) { G.copy(fish.mouth).applyMatrix4(fish.group.matrixWorld); L.copy(G); }
      if (!K.show && f.phase !== 'lost') ln.path(rod, L, fight ? 0.01 : f.phase === 'land' ? 0.05 : f.troll ? 0.06 : 0.1);
      if (fight && (K.rip = (K.rip || 0) - dt) <= 0) { K.rip = 0.3 + (1 - q.run) * 0.5; if (q.dist < 22) { F.ring(wx, wz, 0.6 + q.run); if (q.big && q.dist < 8) F.splash(wx, wz, 0.9); } }
      if (f.troll && out && (K.rip = (K.rip || 0) - dt) <= 0) { K.rip = 0.4; F.wake(wx, wz, bh, 0.5); }
      // הדג: רואים אותו מתחת למים כשהוא קרוב, ואז עולה אל הרשת, ואל הידיים
      if (f.fish && (f.phase === 'land' || f.phase === 'show' || (fight && q.dist < 14))) {
        if (!fish) { fish = F.fishMesh(f.fish.id, f.fish.len / 100); fish.group.rotation.order = 'YXZ'; root.add(fish.group); }
        const g = fish.group, yaw = bh + h;
        if (f.phase === 'show') {
          const H = fishPlace(J, fish, HOLD, GUNWALE); // בידיים לפי הגודל; דג כבד מונח על שפת הסירה
          local(b, S.x - sx * H.z + rx * H.x, d.y + H.y, S.z - sz * H.z + rz * H.x, _v); g.position.copy(_v); g.rotation.set(H.pitch + (J.fishK === 3 ? 0 : 0.04 * Math.sin(spin * 7)), H.yaw - yaw, H.roll);
          if (f.t < 2.6) fish.flop(spin, 0.35); else fish.hold(spin, 0.6); K.h = yaw; K.rx = _v.x + Math.sin(yaw) * 1.7; K.rz = _v.z - Math.cos(yaw) * 1.7;
        } else if (f.phase === 'land') {
          const k = cl((f.t - 0.45) / 0.95, 0, 1), e = k * k * (3 - 2 * k); local(b, S.x + sx * 0.55, d.y + 1.0, S.z + sz * 0.55, _v); g.position.set(wx + (_v.x - wx) * e, wy - 0.08 + (_v.y - wy) * e + 0.3 * Math.sin(e * Math.PI), wz + (_v.z - wz) * e); g.rotation.set(tool && tool.kind === 'gaff' ? 0.7 * (1 - e * 0.6) : 0.15, -yaw + (Math.PI / 2) * e + 1.2 * (1 - e), 0); fish.flop(spin, 0.9);
          if (tool) { // הידית אל הסקיפר שעומד ליד יוסף; החישוק מתחת לדג
            local(b, S.x + Math.sign(S.x || 1) * -0.1 + sx * 0.15, d.y + 1.15, S.z - 0.95, _v); const T = tool.group, dx = g.position.x - _v.x, dy = g.position.y - 0.12 - _v.y, dz = g.position.z - _v.z, D = Math.hypot(dx, dy, dz) || 1, reach = tool.kind === 'net' ? -tool.centre.z : -tool.point.z;
            T.rotation.order = 'YXZ'; T.rotation.set(Math.asin(cl(dy / D, -1, 1)), Math.atan2(-dx, -dz), 0); const s = 1 - reach / D; T.position.set(_v.x + dx * s, _v.y + dy * s, _v.z + dz * s); }
        } else {
          const y = wy - cl((q.dist - 2.4) * 0.15, 0.03, 2) - fish.girth.up * 0.7; g.position.set(wx, y, wz); const a = yaw + (q.side > 0 ? 1.35 : -1.35) * (0.35 + 0.65 * Math.abs(q.side)); K.a = K.a == null ? a : K.a + wrap(a - K.a) * Math.min(1, dt * 4); g.rotation.set(0.1 * Math.sin(spin * 2) + 0.12, -K.a, 0.55 * Math.sin(spin * 1.6) * (1 - q.stam)); fish.swim(spin, 0.45 + q.run * 0.9, cl(wrap(a - K.a), -1, 1));
        }
      }
    },
    // בכל פריים שהים פעיל: המים של הדיג, השחפים, והדג ששוחרר
    after(real, active) {
      const dt = Math.min(0.05, real || 0.016); if (gulls) gulls.frame((K.gt = (K.gt || 0) + dt), (x, z) => F.splash(x, z, 0.35));
      if (gone) { gone.t += dt; const g = gone.m.group, k = gone.t; g.position.set(gone.x + Math.sin(gone.h) * k * 1.1, F.waterY(gone.x, gone.z) - 0.1 - k * 0.3, gone.z - Math.cos(gone.h) * k * 1.1); g.rotation.set(-0.2, -gone.h, 0, 'YXZ'); gone.m.swim(k * 1.4, 0.9); if (k > 4.5) { gone.m.dispose(); gone = null; detach(); } }
      if (active || gone || gulls) F.frame(dt, spin += on ? 0 : dt, ctx.api('render').camera());
    },
    clear, dispose() { on = true; clear(); if (gone) { gone.m.dispose(); gone = null; } if (gulls) { gulls.dispose(); gulls = null; } R().remove(root); root.removeFromParent(); },
  };
}
