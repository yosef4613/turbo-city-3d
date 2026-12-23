// תחנות הדלק — ארבע חנויות, קובץ פנים אחד (fuel.js). הדלת בקיר החנות שפונה אל המשאבות,
// בדיוק איפה ש-landmarks.js (gas) בונה את החנות: ב-0.82 מאורך המגרש, ברוחב 0.3. כך הדלת לא נופלת בין המשאבות.
import { normRing } from '../buildings.js';

const NAMES = ['תחנת דלק — מערב', 'תחנת דלק — הגבעות', 'תחנת דלק — שדה התעופה', 'תחנת דלק — מזרח'];
const HELLO = ['דלק טורבו, התחנה הוותיקה. ריח של עץ ושל קפה.', 'דלק טורבו בגבעות — מדף למטיילים ושוקו חם.', 'דלק טורבו ליד שדה התעופה. לוח הטיסות על הקיר.', 'דלק טורבו מזרח — הבית של נהגי המשאיות.'];

export default ({ building, H, env }) => {
  const logo = (g, x, y, w, h) => !!(env.brands && env.brands.drawBrand && env.brands.drawBrand(g, 'fuel', 'logo', x, y, w, h, 'contain'));
  return [1, 2, 3, 4].map((n) => {
    const b = building('gas_station_' + n); if (!b) return null;
    const ring = normRing(b.poly), len = (a, c) => Math.hypot(c[0] - a[0], c[1] - a[1]);
    let A = ring[0], B = ring[1], D = ring[3];
    if (len(ring[0], ring[1]) < len(ring[1], ring[2])) { A = ring[1]; B = ring[2]; D = ring[0]; }
    const Lx = len(A, B), Lz = len(A, D), ux = (B[0] - A[0]) / Lx, uz = (B[1] - A[1]) / Lx, vx = (D[0] - A[0]) / Lz, vz = (D[1] - A[1]) / Lz;
    const at = (u) => [A[0] + ux * Lx * u + vx * Lz * 0.5, A[1] + uz * Lx * u + vz * Lz * 0.5];
    const [wx, wz] = at(0.67), [cx, cz] = at(0.82), nx = -ux, nz = -uz;
    const door = { wx, wz, nx, nz, x: wx + nx * 1.6, z: wz + nz * 1.6, heading: (Math.atan2(-nx, nz) + Math.PI * 2) % (Math.PI * 2) };
    return {
      id: 'fuel_' + n, file: 'fuel', n, logo, name: NAMES[n - 1], x: cx, z: cz, y: H(cx, cz), row: ['קפה', 'חטיפים', 'שמנים', 'מקרר'], icon: '⛽', hello: HELLO[n - 1],
      bg: 'radial-gradient(ellipse at 50% 40%,#1d5f86 0%,#0f3a5a 55%,#07192a 100%)',
      // sill: קו הסף רחוק מספיק מקופסת ההתנגשות (±4 מ') שעיר שמה סביב החנות, אחרת יוסף נעצר לפניו
      doors: [{ id: 'main', ...door, sill: Math.max(0.8, 4.5 / Math.max(Math.abs(ux), Math.abs(uz)) - 0.15 * Lx), kind: 'glass', view: 'shop', w: 2.4, depth: 1.2, color: '#0f3a5a', accent: '#f5b700', label: 'דלק טורבו · חנות', to: { room: 'shop', at: [0, -1.9], yaw: 0 } }],
    };
  });
};
