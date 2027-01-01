// אזור התובלה (189): הציור של מה שזז — גוררים, מנוף החצר, מעמיסים ודלתות. הכול בשכבה המשותפת של התנועה (view.extra של הנמל): בלי קריאות ציור נוספות.
// המכולות עצמן מצוירות ב-port/view.js, כי הן בפנקס שלו; כאן רק מי שנוסע בשיפוע (הכבש של האף) ומי שחצי בפנים.
import * as THREE from 'three';
import { TRAILER_MID, TRAILER_Y } from '../../../port/sim.js';
import { loaderBody, loaderDeck, scissor, cargoHole, cargoDoor, HINGE, DOOR_OPEN } from './mesh.js';
import { RTG_CZ, RTG_RAIL, LD } from './sim.js';

const SEE = 900, E = Math.PI / 2;

export function createCargoDraw(C, F, ctx) {
  const S = C.S, sh = {}, one = (g) => { const id = F.shape([{ g }, g.userData.lamps && { g: g.userData.lamps, glow: 1 }]); g.dispose(); return id; };
  const steps = [() => { sh.body = one(loaderBody()); }, () => { sh.deck = one(loaderDeck()); sh.sci = one(scissor()); }, () => { sh.hole = one(cargoHole()); sh.door = one(cargoDoor()); }];
  let built = 0; if (F && ctx.defer) ctx.defer(() => { if (built < steps.length) steps[built++](); return built < steps.length; }, { key: 'air-cargo', maxWaitMs: 4500 });
  const m = new THREE.Matrix4(), b = new THREE.Matrix4(), e = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), W = new THREE.Color(1, 1, 1);
  const tilt = (x, y, z, h, pitch) => { e.set(pitch, -h, 0, 'YXZ'); return m.compose(p.set(x, y, z), q.setFromEuler(e), s.set(1, 1, 1)); };
  function draw(K) {
    if (!F || built < steps.length || K.sh.tr == null || K.sh.road == null) return;
    const gy = C.gY;
    if (K.d2(C.rtg.x, RTG_CZ) < SEE * SEE) { K.put(K.sh.rtg, C.rtg.x, gy - 0.02, RTG_CZ, E); const u = C.rtg.cargo; K.hook(C.rtg.x, C.rtg.y, C.rtg.z, E, u && u.boxes[0].len < 9 ? 6 : 12, gy + RTG_RAIL); }
    for (const t of S.tr) {
      if (K.d2(t.x, t.z) > SEE * SEE) continue;
      if (t.pitch || t.tp) { K.F.put(K.sh.tr, tilt(t.x, t.gy, t.z, t.h, t.pitch), K.tract[t.col]); tilt(t.x, t.gy, t.z, t.th, t.tp); K.F.put(K.sh.tl, m, W); if (t.cargo && t.cargo.truck === t) { b.makeTranslation(0, TRAILER_Y, TRAILER_MID).premultiply(m); K.drawBox(t.cargo.boxes[0], b); } } else {
        K.put(K.sh.tr, t.x, t.gy, t.z, t.h, K.tract[t.col]); K.put(K.sh.tl, t.x, t.gy, t.z, t.th); if (t.cargo && t.cargo.truck === t) t.cargo.truck = null;
      }
    }
    for (const st of S.stands.values()) {
      if (K.d2(st.s.x, st.zd) > SEE * SEE) continue;
      const l = st.ld, y = gy + LD.low + l.lift;
      K.put(sh.body, l.x, gy, st.zd, E); K.put(sh.deck, l.x, y, st.zd, E); K.put(sh.sci, l.x, gy + 0.6, st.zd, E, W, 1, Math.max(0.05, LD.low + l.lift - 0.95), 1);
      if (st.open > 0 && st.p) { K.put(sh.hole, st.s.x, gy, st.zd, 0); m.makeRotationZ(-DOOR_OPEN * st.open).setPosition(st.s.x + HINGE[0], gy + HINGE[1], st.zd); K.F.put(sh.door, m, W); }
      const u = l.box; if (u && u.truck === l) { const L = u.boxes[0].len, c = Math.min(L - 0.05, u.cut || 0), k = (L - c) / L; q.setFromAxisAngle(p.set(0, 1, 0), -E); m.compose(p.set(u.x - c / 2, u.y, u.z), q, s.set(1, 1, k)); s.set(1, 1, 1); if (c < L - 0.1) K.drawBox(u.boxes[0], m); }
    }
  }
  return {
    active: (d2) => d2(1380, 3420) < SEE * SEE, draw, stats: () => ({ built }),
    /** קירות לשחקן: גוררים, מעמיסים, רגלי המנוף והשורה התחתונה של הערימה */
    near(x, z, r, out) {
      if (x < 1040 - r || x > 1680 + r || z < 3350 - r || z > 3470 + r) return; const y = C.gY;
      for (const t of S.tr) { const mx = t.x - Math.sin(t.th) * 4, mz = t.z + Math.cos(t.th) * 4; if ((mx - x) ** 2 + (mz - z) ** 2 < (r + 10) ** 2) out.push({ x: mx, y: t.gy, z: mz, heading: t.th, len: 16.6, w: 2.6, h: 3.4, side: t.v > 0.5, v: t.v }); }
      for (const q0 of S.stands.values()) { const l = q0.ld; if ((l.x - x) ** 2 + (q0.zd - z) ** 2 < (r + 7) ** 2) out.push({ x: l.x, y, z: q0.zd, heading: E, len: 11, w: 3.6, h: l.lift + 1.3, side: false, v: 0 }); }
      for (const c of S.cells) if (c.us.length && (c.x - x) ** 2 + (c.z - z) ** 2 < (r + 7) ** 2) out.push({ x: c.x, y, z: c.z, heading: E, len: c.us[0].boxes[0].len, w: 2.5, h: 2.6 * c.us.length, side: false, v: 0 });
      for (const sd of [-13, 13]) for (const dx of [-4.2, 4.2]) { const gx = C.rtg.x + dx, gz = RTG_CZ + sd; if ((gx - x) ** 2 + (gz - z) ** 2 < (r + 2) ** 2) out.push({ x: gx, y, z: gz, heading: E, len: 1.6, w: 1.2, h: 12, side: false, v: 0 }); }
    },
  };
}
