// מצלמת הטיסה: רחוקה וגבוהה מזו של הרכב, מתרחקת עם המהירות והגובה, ומסתכלת מעט למטה ככל שגבוהים יותר — כדי לראות את
// העיר שמתחת ואת המקום שאליו נוחתים. chase / far / near לפי C; ‏hood — תא הטייס (המצלמה הרגילה של הרכב).
import { clamp, damp, wrapAngle, angleLerp } from '../../../core/util.js';

const MODE = { chase: [1, 1], far: [1.55, 1.35], near: [0.72, 0.8] };
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function createAirCam() {
  const S = { yaw: null, dist: 16, h: 6, dip: 0, y: 0, roll: 0, oy: 0, op: 0, idle: 9, back: 0 };
  /** מחזיר {x,y,z, lx,ly,lz, roll, fov} — a: air.state, p: מקום הכלי בציור, info: כמו ב-rig.update */
  const out = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, roll: 0, fov: 62, px: 0, py: 0, pz: 0 };
  function update(a, p, mode, info, dt) {
    const m = MODE[mode] || MODE.chase, heli = a.air === 'heli', v = a.kmh / 3.6, sp = sm(4, heli ? 50 : 62, v), hi = sm(8, 120, a.agl);
    if (S.yaw === null) { S.yaw = a.heading; S.y = p.y; S.oy = S.op = 0; }
    S.yaw = angleLerp(S.yaw, a.heading, 1 - Math.exp(-(heli ? 2.6 : 2.2) * dt));
    const ms = info.mouse;
    if (ms.active) { S.oy -= ms.dx * 0.0032; S.op = clamp(S.op - ms.dy * 0.0024, -0.7, 0.9); S.idle = 0; } else S.idle += dt;
    if (S.idle > 1.6 && v > 3) { S.oy = damp(S.oy, 0, 1.8, dt); S.op = damp(S.op, 0, 1.8, dt); }
    S.back = damp(S.back, info.lookBack ? Math.PI : 0, 9, dt);
    // בנחיתה (נמוך ואיטי) — מתקרבים ומסתכלים מלמעלה: רואים את המנחת והצל
    const land = a.ground ? 0 : (1 - sm(6, 30, a.agl)) * (1 - sm(4, 16, v)) * (heli ? 1 : 0);
    S.dist = damp(S.dist, ((heli ? 14 : 16) + 5.5 * sp + 5 * hi - 2 * land) * m[0] * clamp(a.len / 9.1, 1, 1.5), 1.8, dt);
    S.h = damp(S.h, ((heli ? 5.4 : 5) + 3.2 * hi + 3.4 * land - (heli ? 0 : 1) * sp) * m[1] * clamp(a.len / 9.1, 1, 1.35), 1.8, dt);
    S.dip = damp(S.dip, 0.02 + 0.1 * hi + 0.1 * land, 1.8, dt);
    S.y = damp(S.y, p.y, 6, dt);
    const yaw = S.yaw + S.oy + S.back, el = S.op, ce = Math.cos(el);
    out.px = p.x; out.py = S.y + 2; out.pz = p.z;
    const flat = S.dist * ce;
    out.x = p.x - Math.sin(yaw) * flat; out.z = p.z + Math.cos(yaw) * flat; out.y = S.y + S.h + Math.sin(el) * S.dist;
    // לאן מסתכלים: לפני הכלי, ונמוך יותר כשגבוהים
    const L = 22;
    out.lx = p.x + Math.sin(yaw) * L; out.lz = p.z - Math.cos(yaw) * L; out.ly = S.y + 2.6 - (L + S.dist) * (S.dip + el * 0.9);
    S.roll = damp(S.roll, clamp(a.roll * (heli ? 0.12 : 0.22), -0.14, 0.14), 3, dt);
    out.roll = S.roll; out.fov = 62 + 8 * sp + 2 * hi;
    return out;
  }
  return { update, reset() { S.yaw = null; }, state: S, wrap: wrapAngle };
}
