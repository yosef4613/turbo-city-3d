// "שומר האור" — המגדלור בלילה של הסערה: אותו מקום ואותה דלת כמו lighthouse.place.js, ונכנסים אליו רק כשהלילה פעיל (rooms/index.js: keeper.swap).
import { live } from '../keeper/live.js';
export default ({ building, H }) => {
  const b = building('lighthouse'); if (!b) return null; const n = b.poly.length, cx = b.poly.reduce((s, q) => s + q[0], 0) / n, cz = b.poly.reduce((s, q) => s + q[1], 0) / n, r = Math.max(...b.poly.map((q) => Math.hypot(q[0] - cx, q[1] - cz))), wx = cx + r + 1.16, x = wx + 1.7;
  return { id: 'keepernight', name: 'המגדלור', secret: true, x: cx, z: cz, y: H(x, cz), sub: 'הדלת כבדה. דוחפים…', row: ['המגורים', 'המפות', 'השעון', 'הפנס'], icon: '✦', bg: 'radial-gradient(ellipse at 50% 30%,#3a5a6a 0%,#16242c 48%,#0b0d12 100%)',
    near: () => false, variant: () => (live.run && live.run.G ? live.run.G.S.mode : 'medium'),
    doors: [{ id: 'main', hidden: true, draw: false, x, z: cz, heading: Math.PI * 1.5, wx, wz: cz, nx: 1, nz: 0, w: 1.7, to: { room: 'mech', at: [0, -1.5], yaw: 0 } }] };
};
