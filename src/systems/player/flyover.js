// מעוף קולנועי מעל העיר — למסך הפתיחה. מסלול סגור (Catmull-Rom) מעל המקומות המרכזיים, במהירות קבועה,
// עם מבט קדימה־ומטה ונטייה קלה בפניות. רץ בזמן אמיתי (קישוט), לא בסימולציה.
import * as THREE from 'three';

const ROUTE = [
  // [poi, dx, גובה מעל הקרקע, dz]
  ['city_square', -60, 150, 120],
  ['river_bridge_suspension', -40, 85, 50],
  ['promenade', 60, 70, -20],
  ['marina', 40, 60, 40],
  ['lighthouse', 120, 75, 80],
  ['island_bridge', 0, 65, 0],
  ['old_town_market', 80, 95, 60],
  ['hills_lookout', -60, 140, -40],
  ['stadium', 40, 120, 60],
  ['mall', 0, 160, -60],
];

export function createFlyover(world, ground, opts = {}) {
  const pts = [];
  for (const [id, dx, dy, dz] of ROUTE) {
    const p = world.poi(id);
    if (!p) continue;
    const x = p.x + dx, z = p.z + dz;
    pts.push(new THREE.Vector3(x, Math.max(0, ground(x, z)) + dy, z));
  }
  if (pts.length < 4) {
    pts.length = 0;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      pts.push(new THREE.Vector3(2000 + Math.cos(a) * 900, 170 + 30 * Math.sin(a * 2), 2000 + Math.sin(a) * 900));
    }
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
  const len = curve.getLength();
  const speed = opts.speed || 24;
  let u = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  let roll = 0;
  return {
    frame(dt) {
      u = (u + (speed * Math.min(dt, 0.1)) / len) % 1;
      curve.getPointAt(u, a);
      curve.getPointAt((u + 70 / len) % 1, b);
      curve.getPointAt((u + 140 / len) % 1, c);
      // מבט: קדימה ומטה אל העיר
      const lx = b.x, lz = b.z, ly = Math.max(ground(lx, lz), 0) + (b.y - Math.max(ground(lx, lz), 0)) * 0.35;
      // נטייה לפי עקמומיות
      const t1x = b.x - a.x, t1z = b.z - a.z, t2x = c.x - b.x, t2z = c.z - b.z;
      const cross = t1x * t2z - t1z * t2x;
      const target = Math.max(-0.12, Math.min(0.12, -cross / 9000));
      roll += (target - roll) * Math.min(1, dt * 1.5);
      return { x: a.x, y: a.y, z: a.z, lx, ly, lz, fov: 52, roll };
    },
  };
}
