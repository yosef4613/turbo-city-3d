// שדה התעופה החי — המחזור (STUB זמני: מטוסים חונים בכל השערים). המימוש המלא מחליף את הקובץ.
import { PLANE_INFO, standOriginZ } from './layout.js';

export function createOps({ layout, fleet, emit }) {
  const parked = [];
  const types = ['AC-NB-01', 'AC-RJ-01', 'AC-MW-01', 'AC-NB-01', 'AC-TP-01', 'AC-MW-01', 'AC-NB-01', 'AC-NB-01'];
  layout.stands.forEach((s, i) => {
    const type = s.cls === 'E' ? (s.types[0]) : s.types[i % s.types.length];
    const t = types[i] && s.types.includes(types[i]) ? types[i] : type;
    const h = fleet.add(t, i);
    const info = PLANE_INFO[t];
    const zo = standOriginZ(s, t);
    const pose = { x: s.x, y: layout.ground + 0.07, z: zo + info.mainZ, heading: 0, pitch: 0, roll: 0, gear: 1, lights: {}, visible: true };
    fleet.set(h, pose);
    parked.push({ h, t, s, pose });
    if (s.bridge) emit('airport:bridge', { stand: s.id, dock: true, instant: true, door: doorWorld(s, t) });
  });
  function doorWorld(s, t) {
    const info = PLANE_INFO[t];
    const zo = standOriginZ(s, t);
    return { x: s.x - (info.fw / 2) * 0.97, y: layout.ground + 0.07 + info.zb + 0.42 * info.fh, z: zo + info.noseZ + info.door * info.L };
  }
  return {
    update() {},
    frame() {},
    planes: () => parked.map((p) => ({ id: 'p' + p.h, x: p.pose.x, y: p.pose.y, z: p.pose.z, vx: 0, vy: 0, vz: 0, phase: 'parked' })),
    snapshot: () => ({ planes: parked.map((p) => ({ id: p.h, type: p.t, stand: p.s.id, phase: 'parked' })) }),
    dispose() {},
  };
}
