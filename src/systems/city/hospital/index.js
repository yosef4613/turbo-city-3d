// האנשים שמסביב לבית החולים ועל הגג (r9-hospital): אותה דמות של הולכי הרגל (peds/standers.js), רשימה אחת — עד שתי קריאות ציור, ורק עד NEAR מ'.
// הבניין והקרקע: building.js, grounds.js (נקראים מ-landmarks.js). הפנים: rooms/hospital.js. הגג: rooms/hospital_roof.deck.js.
import { inScene } from '../../../core/far_region.js';
import { createPeople } from '../north/people.js';
import { PEOPLE, hospitalOrigin } from '../../../shared/hospital_grounds.js';
import { hospitalLayout } from './layout.js';

const NEAR = 150;
export function withHospital(lm, { world, env, ctx }) {
  const o = hospitalOrigin(world), L = o && hospitalLayout(world, env.H); if (!lm || !L) return lm;
  const r = L.roof, W = -Math.PI / 2;
  const roof = [{ kind: 'old', x: r.x0 + 4.5, z: L.pad.z - 9.2, h: W, sit: 1, from: 8, to: 21 }, { kind: 'man', x: r.x0 + 1.3, z: L.pad.z - 4, h: W - 0.3, from: 8, to: 23 }, { kind: 'kid', x: r.x0 + 1.4, z: L.pad.z - 5.1, h: W, from: 8, to: 19 }].map((p) => ({ ...p, y: r.y + (p.sit ? 0.02 : 0.01) }));
  const folk = createPeople(PEOPLE.map((p) => ({ ...p, x: o.x + p.x, z: o.z + p.z, walk: p.walk && p.walk.map(([x, z]) => [o.x + x, o.z + z]) })).concat(roof), env, 'hospital-people');
  env.extra.push(folk.group); folk.group.visible = false; let near = false;
  const ps = lm.step, pf = lm.frame, cx = o.x + 60, cz = o.z + 10;
  lm.step = function (dt) { if (ps) ps.call(lm, dt); if (near) folk.step(dt, ctx.clock.tod, false); };
  lm.frame = function (night, t, cam, ...rest) {
    if (pf) pf.call(lm, night, t, cam, ...rest);
    near = !!cam && Math.abs(cam.x - cx) < NEAR && Math.abs(cam.z - cz) < NEAR; folk.group.visible = near; inScene(ctx, folk.group, near); if (near) folk.frame(night, t, cam);
  };
  lm.hospital = { people: () => folk.count() };
  return lm;
}
