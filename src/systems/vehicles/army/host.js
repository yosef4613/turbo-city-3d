// רכבי הבסיס בתוך vehicles: ציור, רמות פירוט, צריח ואבק. הדגמים עצמם (build.js) בקובץ שנטען לפי דרישה, כשהרכב הראשון נולד.
import * as THREE from 'three';
import { ARMY } from './types.js';
import { createTracked } from './drive.js';

const FAR = 62, DRAW = 900; let mod = null, loading = null;
/** טוען את הדגמים. Promise */
export const loadArmy = () => loading || (loading = import('./build.js').then((m) => (mod = m), (e) => { loading = null; throw e; }));
/** host: { root, smoke(p), ctx } */
export function createArmy(host) {
  const isArmy = (v) => !!v && v.info.form === 'army', _d = new THREE.Vector3(), _p = new THREE.Vector3();
  const stub = () => ({ color: new THREE.Color(), envMapIntensity: 1, userData: { U: { uRoof: { value: new THREE.Vector4() }, uWear: { value: 0 }, uLook: { value: new THREE.Vector4() } } }, dispose() {} });
  function fill(v) { if (!v.vis || v.vis.model || !mod) return; const m = mod.buildArmy(v.type); if (!m) return; v.vis.model = m; v.vis.grp.add(m.group); }
  return {
    isArmy,
    init(v) { v.info.army = ARMY[v.type].army; if (v.info.army.tracked) { v.rig = createTracked(v); v.forced = 'simple'; v.tier = 'simple'; } },
    makeVisual(v) { const grp = new THREE.Group(); grp.rotation.order = 'YXZ'; grp.name = 'vehicle-' + v.id; host.root.add(grp); v.vis = { grp, paint: stub(), air: true, army: true, model: null, dents: [], burnt: false }; if (mod) fill(v); else loadArmy().then(() => fill(v), (e) => host.ctx.warn('רכבי הבסיס: ' + (e && e.message))); },
    disposeVisual(v) { if (v.vis.model) v.vis.model.dispose(); host.root.remove(v.vis.grp); v.vis = null; },
    frameOne(v, dt, cam) {
      const vis = v.vis, g = vis.grp, d = cam ? g.position.distanceTo(cam.position) : 0; g.visible = d < DRAW || v.driver === 'player'; if (!g.visible || !vis.model) return;
      const S = v.rig && v.rig.S; vis.model.far(d > FAR);
      if (S) {
        if (v.driver === 'player' && cam) { // הצריח מביט לאן שהמצלמה מביטה: הנקודה שבמרכז התמונה, 140 מ' קדימה
          cam.getWorldDirection(_d); const R = v.aimD || 140, x = cam.position.x + _d.x * R - g.position.x, y = cam.position.y + _d.y * R - g.position.y - 2.1, z = cam.position.z + _d.z * R - g.position.z; v.rig.aim(Math.atan2(x, -z), Math.atan2(y, Math.hypot(x, z)) + (v.aimD ? v.aimUp || 0 : 0.035));
        } else v.rig.aim(null, 0);
        vis.model.pose({ l: S.dl, r: S.dr, yaw: S.tyaw, pitch: S.tpitch, recoil: S.recoil, lift: S.lift });
        dust(v, S, d, dt);
      } else if (vis.model.wheeled) vis.model.wheeled(v);
    },
    /** קצה הקנה והכיוון, בעולם: { x, y, z, dx, dy, dz } */
    muzzle(v, out = {}) { const m = v.vis && v.vis.model; if (!m || !m.gun) return null; m.gun.updateWorldMatrix(true, false); _p.set(0, 0.03, m.T.muzzle).applyMatrix4(m.gun.matrixWorld); _d.set(0, 0, -1).transformDirection(m.gun.matrixWorld); out.x = _p.x; out.y = _p.y; out.z = _p.z; out.dx = _d.x; out.dy = _d.y; out.dz = _d.z; return out; },
  };
  function dust(v, S, d, dt) {
    if (d > 150 || v.sleep) return; const sp = Math.abs(v.speed), sf = v.gnd && v.gnd.surf, soft = sf === 'dirt' || sf === 'grass' || sf === 'sand', w = Math.abs(S.yaw), dry = 1 - 0.9 * Math.min(1, Number(host.ctx.api('render').wetness()) || 0), g = v.vis.grp; g.updateMatrixWorld();
    if (soft && (sp > 1.5 || w > 0.25)) { const rate = Math.min(34, sp * 2.1 + w * 10) * dry * (sf === 'grass' ? 0.4 : 1) * dt; let n = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0); while (n-- > 0) { const s = Math.random() < 0.5 ? -1 : 1; _p.set(s * (1.5 + (Math.random() - 0.5) * 0.7), 0.15, sp > 1.5 ? 3.2 + Math.random() * 0.8 : (Math.random() - 0.5) * 5.6).applyMatrix4(g.matrixWorld);
      host.smoke({ x: _p.x, y: _p.y, z: _p.z, vx: v.vel.x * 0.2 + (Math.random() - 0.5) * 1.8, vy: 0.6 + Math.random() * 1.1, vz: v.vel.z * 0.2 + (Math.random() - 0.5) * 1.8, life: 0, max: 1.1 + 0.9 * Math.random(), s0: 0.5, s1: 2.4 + 1.2 * Math.random(), a0: 0.3, rot: Math.random() * 6, vr: 0.4 * (Math.random() - 0.5), seed: Math.random(), drag: 1.4, lift: 0.35, r: 0.56, g: 0.47, b: 0.34 }); } }
    if (v.driver !== 'none' && v.load > 0.35) { const r = 9 * v.load * dt; if (Math.random() < r) { _p.set(1.98, 1.5, -1.9).applyMatrix4(g.matrixWorld); host.smoke({ x: _p.x, y: _p.y, z: _p.z, vx: v.vel.x * 0.3 + (Math.random() - 0.5) * 0.4, vy: 0.7, vz: v.vel.z * 0.3 + (Math.random() - 0.5) * 0.4, life: 0, max: 0.9, s0: 0.25, s1: 1.1, a0: 0.16, rot: Math.random() * 6, vr: 0, seed: Math.random(), drag: 1.2, lift: 0.8, r: 0.24, g: 0.23, b: 0.22 }); } }
  }
}
