// ביתן הנוסעים של המעבורת, במדשאה שמדרום למזח (המקום: מכונה 82): מסד אבן, קירות זכוכית, גג לבן בשני גלים ומגדלון שעון עם פנס. הכול ב-env.geo — אפס קריאות ציור.
// לא חוסמים: המזח (860–928 × 1229–1235) והכניסה לרכבים בין (942,1238) ל-(921,1232).
import * as THREE from 'three';
import { heightAt } from '../../../shared/terrain.js';
import { addDry } from '../../../shared/dry.js';
import { col } from '../geo.js';
import { K } from '../materials.js';

const PL = [K.PLAIN, 0, 3, 0], ASH = [K.ASHLAR, 0, 1, 0], MET = [K.METAL, 1, 3, 0], LAMP = [K.LAMP, 0, 3, 0], PAV = [K.PAVERS, 0, 3, 0];
export const HALL = { x0: 887, x1: 906, z0: 1247, z1: 1259.5, door: { x: 906, z: 1253 } };

export function buildFerryHall(env, logo) {
  const { x0, x1, z0, z1 } = HALL, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, L = x1 - x0, D = z1 - z0, g = env.geo(cx, cz, 'walls'), gr = env.geo(cx, cz, 'ground');
  let hi = -1e9, lo = 1e9; for (const x of [x0, cx, x1]) for (const z of [z0, cz, z1]) { const h = heightAt(x, z); hi = Math.max(hi, h); lo = Math.min(lo, h); }
  const Y = Math.round((Math.max(hi, heightAt(x1 + 1.5, HALL.door.z)) + 0.14) * 100) / 100, low = lo - 1, T = 4.6;
  const stone = col('#d9cdb4'), navy = col('#12314f'), white = col('#f4f1ea'), glass = col('#86a9b8'), sand = col('#ffd9a0'), wood = col('#a8703f'), lamp = col('#ffe2a8'), GL = [K.CURTAIN, 5, 3.4, 22];
  const box = (x, y, z, w, d, h, c, par = PL, o) => g.box(x, y, z, w, d, h, 0, c, par, o);
  box(cx, low, cz, L + 0.5, D + 0.5, Y - 0.02 - low, stone, ASH); box(cx, Y - 0.02, cz, L, D, 0.92, stone, ASH, { topCol: white, topPar: PL });
  // זכוכית מכל הצדדים, עמודי עץ, וקורה כחולה
  box(cx, Y + 0.9, cz, L - 0.3, D - 0.3, T - 0.9, glass, GL, { bays: 1.6, noTop: true });
  for (let i = 0; i <= 5; i++) for (const s of [-1, 1]) box(x0 + 0.15 + ((L - 0.3) * i) / 5, Y + 0.9, cz + s * (D / 2 - 0.1), 0.26, 0.26, T - 0.9, wood); for (const x of [x0 + 0.1, x1 - 0.1]) for (const k of [-0.5, -0.25, 0.25, 0.5]) box(x, Y + 0.9, cz + k * (D - 0.4), 0.26, 0.26, T - 0.9, wood);
  box(cx, Y + T, cz, L + 0.3, D + 0.3, 0.4, navy, PL, { bottom: true });
  // הגג: שני גלים, כמו מפרש; עשר רצועות, עובי ושפה כחולה
  const n = 20, xa = x0 - 1.3, xb = x1 + 1.7, za = z0 - 1.2, zb = z1 + 1.2, y = (k) => Y + T + 0.75 + Math.abs(Math.sin(k * Math.PI * 2)) * 1.55 + k * 0.5;
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, X = xa + (xb - xa) * a, W = xa + (xb - xa) * b, A = y(a), B = y(b); g.quadAuto([X, A, za], [X, A, zb], [W, B, zb], [W, B, za], white, PL); g.quadAuto([X, A - 0.2, za], [W, B - 0.2, za], [W, B - 0.2, zb], [X, A - 0.2, zb], white, PL);
    g.quadAuto([X, A - 0.2, zb], [W, B - 0.2, zb], [W, B, zb], [X, A, zb], navy, PL); g.quadAuto([W, B - 0.2, za], [X, A - 0.2, za], [X, A, za], [W, B, za], navy, PL);
    for (const [z, s] of [[z1 + 0.02, 1], [z0 - 0.02, -1]]) { const p = [[X, Y + T + 0.4, z], [W, Y + T + 0.4, z], [W, B - 0.2, z], [X, A - 0.2, z]]; if (X >= x0 && W <= x1 + 0.2) g.quadAuto(...(s > 0 ? p : [p[1], p[0], p[3], p[2]]), glass, GL); } }
  g.quadAuto([xb, y(1) - 0.2, zb], [xb, y(1) - 0.2, za], [xb, y(1), za], [xb, y(1), zb], navy, PL); g.quadAuto([xa, y(0) - 0.2, za], [xa, y(0) - 0.2, zb], [xa, y(0), zb], [xa, y(0), za], navy, PL);
  addDry('ferry-hall', [[xa, za], [xb, za], [xb, zb], [xa, zb]], low, Y + T + 0.6);
  // מגדלון השעון בפינה שליד המזח, עם פנס בראשו
  const tx = x0 + 2.2, tz = z0 + 1.6; box(tx, Y, tz, 2.3, 2.3, 9.2, white); for (const q of [3.2, 6.2]) box(tx, Y + q, tz, 2.36, 2.36, 0.9, navy); box(tx, Y + 9.2, tz, 2.9, 2.9, 0.25, navy, PL, { bottom: true }); g.cyl(tx, Y + 9.45, tz, 0.75, 0.75, 1.2, 10, lamp, LAMP); g.cyl(tx, Y + 10.65, tz, 1.05, 0.1, 0.8, 10, navy, MET);
  // רחבה מרוצפת מהדלת אל המדרכה, וספסלים מול הים
  const on = (x, z) => [x, heightAt(x, z) + 0.05, z]; for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { const a = x1 + i * 1.2, b = HALL.door.z - 4 + j * 1.6; gr.quadAuto(on(a, b), on(a, b + 1.6), on(a + 1.2, b + 1.6), on(a + 1.2, b), stone, PAV); }
  for (const z of [1250, 1256]) { const h = heightAt(x0 - 2, z); box(x0 - 2, h, z, 0.5, 2.0, 0.42, stone, ASH, { topCol: wood, topPar: PL }); }
  const B = env.signBoard; if (B) {
    const F = '"Rubik","Assistant","Arial Hebrew",Arial,sans-serif', name = B.cell(1024, 150, (c, w, h) => { c.fillStyle = '#12314f'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd9a0'; c.fillRect(0, h * 0.93, w, h * 0.07); c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f3e3c7'; c.font = `800 ${h * 0.6}px ${F}`; c.fillText('מסוף המעבורת לאי', w / 2, h * 0.5); }, 768);
    B.add(name, new THREE.PlaneGeometry(8.2, 1.2), x1 + 1.75, Y + T + 1.35, HALL.door.z, Math.PI / 2, [0.5, 0.85]); B.add(name, new THREE.PlaneGeometry(8.2, 1.2), cx + 1, Y + T + 0.65, z0 - 1.25, Math.PI, [0.5, 0.85]);
    const lg = B.cell(320, 252, (c, w, h) => { c.fillStyle = '#021833'; c.fillRect(0, 0, w, h); logo(c, 0, 0, w, h); }); B.add(lg, new THREE.PlaneGeometry(2.0, 1.58), x1 + 0.08, Y + 1.5, HALL.door.z + 4.4, Math.PI / 2, [0.5, 0.85]);
    const clock = B.cell(256, 256, (c, w, h) => { c.fillStyle = '#f4f1ea'; c.fillRect(0, 0, w, h); c.strokeStyle = '#12314f'; c.lineWidth = w * 0.06; c.beginPath(); c.arc(w / 2, h / 2, w * 0.42, 0, 7); c.stroke(); c.lineWidth = w * 0.045; c.beginPath(); c.moveTo(w * 0.36, h * 0.36); c.lineTo(w / 2, h / 2); c.lineTo(w * 0.7, h * 0.3); c.stroke(); }); for (const [dx, dz, r] of [[1.17, 0, Math.PI / 2], [0, -1.17, Math.PI], [-1.17, 0, -Math.PI / 2]]) B.add(clock, new THREE.PlaneGeometry(1.7, 1.7), tx + dx, Y + 8.1, tz + dz, r, [0.3, 0.8]);
  }
  env.addCollider({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: Y + T + 2 - low, id: 'ferry-hall', y0: low, y1: Y + T + 2, exact: true }, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  return { Y };
}
