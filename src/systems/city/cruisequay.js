// מסוף הנוסעים (r6-cruise): הרציף של "כוכב הים" על חוף הטיילת — קיר, פגושים ועמודי קשירה, מעקה, מגדל עלייה עם כבש מקורה,
// אולם נוסעים פתוח שנכנסים אליו בהליכה, סככת המתנה, חניה, וכניסה לרכב מהצומת של טיילת הדקלים עם רחוב המפרש.
// הכול בגאומטריית האריחים ובגיליון השלטים של העיר (0 קריאות ציור). מה שזז — הגשרון, הדלת בדופן והחבלים — בשכבה המשותפת של
// הנמל (port/view.js, extra; גם 0). הנוסעים — standers.js (קריאה אחת, שתיים כשעומדים ממש לידם, ורק עד 150 מ'). המידות — port/routes.js.
import * as THREE from 'three';
import { Geo, col, mixCol } from './geo.js';
import { K } from './materials.js';
import { addDry } from '../../shared/dry.js';
import { FONT } from './brands.js';
import { LAMP_LED, LAMP_SODIUM } from './lamps.js';
import { ROAD_LIFT } from './roads.js';
import { QUAY_LIFTS } from './portquay.js';
import { CRUISE_QUAY as Q } from '../port/routes.js';
import { PORT } from '../../shared/portstate.js';
import { createStanders } from '../peds/standers.js';
import { makeLook } from '../peds/sim.js';
import { setQuay, quayStep } from './rooms/cruise_sail_plan.js';

const LIFT = 0.07, Y = Q.y + LIFT, M = 0.014;
const PM = [K.PLAIN, 0, 3, 0], LAMP = [K.LAMP, 0, 3, 0], CONC = [K.CONCRETE, 0, 3, 0], PAVE = [K.PAVERS, 0, 3, 0], ASPH = [K.ASPHALT, 0, 3, 0], IN = [K.INDOOR, 0, 3, 0], GLS = [K.GLASS, 7610, 3.4, 1], GRASS = [K.GRASS, 0, 3, 0];
const C = {
  white: col('#f3f4f1'), off: col('#dfe3e2'), navy: col('#1b4f82'), blue: col('#1f6fb0'), sky: col('#2f9fd6'), yellow: col('#f4b62c'), black: col('#1d1f21'), steel: col('#9aa3a8'), dark: col('#2a3036'), lamp: col('#ffe9c4'),
  conc: col('#b9b4aa'), concD: col('#989389'), pave: col('#c9bfae'), paveD: col('#b3a794'), asph: col('#474a4d'), rubber: col('#1b1c1e'), glass: col('#7fb2c4'), wood: col('#a9764a'), green: col('#4c7f3a'), red: col('#c8372d'), line: col('#ecece6'),
};
const RAIL_X = Q.face + 1.3, HW = 1.0;                         // קו המעקה; חצי רוחב הכבש
const HALL = { x0: 918, x1: 938, z0: 2212.6, z1: 2227, h: 4.5, west: [2217.3, 2221.7], north: [924.6, 930.2], door: 3.2 };
const SHELTER = { x: 915.6, z0: 2188.6, z1: 2199.2 };
const FLAP = { x: Q.ramp.x - HW + 0.02, z: 2201.9, hw: 0.8, len: Q.ramp.x - HW - (Q.face - Q.fend - 0.35) - 0.05 }; // הציר, והאורך עד הדופן
/** הגובה שהולכים בו על הכבש (z), ומחוץ לו — הרציף */
export const rampY = (z) => { const R = Q.ramp; return z >= R.zFoot ? Q.y : z <= R.zTop ? R.head : Q.y + ((R.head - Q.y) * (R.zFoot - z)) / (R.zFoot - R.zTop); };

function build({ env, world }) {
  const board = env.signBoard, H = env.H, net = env.net || {}, R = Q.ramp;
  const box = (x, y, z, w, d, h, c, par = PM, o = {}, layer = 'walls') => env.geo(x, z, layer).box(x, y, z, w, d, h, 0, c, par, o);
  const solid = (minX, maxX, minZ, maxZ, y0, y1, id, rail) => env.addCollider({ minX, maxX, minZ, maxZ, h: y1 - y0, id: 'cruise-' + id, y0, y1, ...(rail ? { rail: true } : {}) }, null);
  const up = (g, xa, xb, za, zb, y, c, par) => g.quadAuto([xa, y, zb], [xb, y, zb], [xb, y, za], [xa, y, za], c, par);
  const flat = (xa, xb, za, zb, c, par, y = Y, layer = 'ground', step = 12) => {
    const n = Math.max(1, Math.ceil((zb - za) / step));
    for (let i = 0; i < n; i++) { const a = za + ((zb - za) * i) / n, b = za + ((zb - za) * (i + 1)) / n; up(env.geo((xa + xb) / 2, (a + b) / 2, layer), xa, xb, a, b, y, typeof c === 'function' ? c(i) : c, par); }
  };
  const mark = (xa, xb, za, zb, c = C.line, y = Y + M) => flat(xa, xb, za, zb, c, PM, y, 'marks', 60);
  const rtl = (g, s, x, y, size, color, w = 800, maxW = 9e9) => { g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; let q = size; do { g.font = `${w} ${q}px ${FONT}`; q -= 2; } while (q > 12 && g.measureText(s).width > maxW); g.fillText(s, x, y); };
  const plate = (cell, w, h, x, y, z, yaw, em = [0.12, 0.95]) => { if (board) board.add(cell, new THREE.PlaneGeometry(w, h), x, y, z, yaw, em); };
  const cell = (w, h, draw, maxW, near) => (board ? board.cell(w, h, draw, maxW, near) : null);
  const waves = (c, W, H0) => { [['#2f9fd6', 0.8], ['#f4b62c', 0.88]].forEach(([k, t], i) => { c.fillStyle = k; c.beginPath(); c.moveTo(0, H0); for (let x = 0; x <= W; x += 16) c.lineTo(x, H0 * t + Math.sin(x / W * 9 + i) * H0 * 0.035); c.lineTo(W, H0); c.fill(); }); };

  // ---------- המשטח: בטון לאורך הרציף, ריצוף ברחבה, אספלט בכניסה ובחניה ----------
  const P = Q.plaza, gz0 = Q.gate.z - Q.gate.hw, gz1 = Q.gate.z + Q.gate.hw;
  flat(Q.face, 904.6, Q.z0, Q.z1, (i) => mixCol(C.conc, C.concD, ((i * 7) % 5) * 0.06), CONC);
  flat(904.6, Q.x1, Q.z0, Q.z1, (i) => mixCol(C.conc, C.concD, 0.3 + ((i * 3) % 5) * 0.06), CONC);
  flat(P.x0, P.x1, P.z0, 2189.6, C.pave, PAVE); flat(P.x0, 917.4, 2189.6, gz0, C.pave, PAVE); flat(940.6, P.x1, 2189.6, gz0, C.pave, PAVE);
  flat(917.4, 940.6, 2189.6, gz0, C.asph, ASPH); flat(P.x0, P.x1, gz0, gz1, C.asph, ASPH);
  flat(P.x0, HALL.x0, gz1, P.z1, C.pave, PAVE); flat(HALL.x0, HALL.x1, gz1, HALL.z0, C.pave, PAVE); flat(HALL.x1, P.x1, gz1, P.z1, C.pave, PAVE); flat(HALL.x0, HALL.x1, HALL.z1, P.z1, C.pave, PAVE);
  flat(P.x1, 947, P.z0, gz0, C.pave, PAVE); flat(P.x1, 947, gz1, P.z1, C.pave, PAVE); // עד מתחת לשפת המדרכה
  QUAY_LIFTS.push({ poly: [[Q.face, Q.z0], [Q.x1, Q.z0], [Q.x1, Q.z1], [Q.face, Q.z1]], lift: LIFT }, { poly: [[P.x0, P.z0], [P.x1, P.z0], [P.x1, P.z1], [P.x0, P.z1]], lift: LIFT });
  // מעל המים: סיפון (הקרקע שבמזרח הרציף ממשיכה באותו גובה). הרצועות לא עוברות מתחת לכבש ולגשרון (heightOnRoad — הסיפון הקרוב ביותר)
  const deck = (ax, az, bx, bz, ya, yb, w) => { const d = { ei: -1, ax, az, bx, bz, ya, yb, w, ext: false, cruise: true }; env.addDeck(d); return d; };
  deck(901.0, Q.z0 + 1.4, 901.0, R.z0 - 2.8, Q.y, Q.y, 2.2); deck(902.1, R.z0 - 3, 902.1, R.z0 - 1, Q.y, Q.y, 1.05); deck(902.3, R.zFoot + 1.2, 902.3, R.zFoot + 4, Q.y, Q.y, 1.05); deck(901.0, R.zFoot + 2.9, 901.0, Q.z1 - 1.4, Q.y, Q.y, 2.2); deck(905.5, Q.z0 + 1.6, 905.5, Q.z1 - 1.6, Q.y, Q.y, 2.4); deck(909.4, Q.z0 + 1.2, 909.4, Q.z1 - 1.2, Q.y, Q.y, 1.9);
  // שפת הבטון מסביב, בקו הדשא (נמוכה — עולים עליה ברגל וברכב)
  for (const [xa, xb, za, zb] of [[Q.x1 - 0.1, Q.x1 + 0.1, Q.z0, P.z0], [Q.x1 - 0.1, Q.x1 + 0.1, P.z1, Q.z1], [P.x0, P.x1, P.z0 - 0.1, P.z0 + 0.1], [P.x0, P.x1, P.z1 - 0.1, P.z1 + 0.1]]) {
    const n = Math.ceil(Math.max(xb - xa, zb - za) / 24);
    for (let i = 0; i < n; i++) { const alongX = xb - xa > zb - za, a0 = alongX ? xa + ((xb - xa) * i) / n : xa, a1 = alongX ? xa + ((xb - xa) * (i + 1)) / n : xb, b0 = alongX ? za : za + ((zb - za) * i) / n, b1 = alongX ? zb : za + ((zb - za) * (i + 1)) / n; box((a0 + a1) / 2, Q.y - 0.1, (b0 + b1) / 2, a1 - a0, b1 - b0, LIFT + 0.13, C.off); }
  }

  // ---------- הירידה מהכביש: מהאספלט, מעל המדרכה, אל הרחבה ----------
  {
    const roadY = (x, z) => { const h = H(x, z); return net.FP ? net.FP.yAt(x, z, h + ROAD_LIFT) : null; }, walkY = (x, z) => { const h = H(x, z); return net.WK ? net.WK.yAt(x, z, h + ROAD_LIFT + 0.15) : null; };
    let edge = P.x1 + 7; for (const z of [gz0, Q.gate.z, gz1]) { let x = P.x1; while (x < 956 && roadY(x, z) == null) x += 0.1; edge = z === gz0 ? x : Math.max(edge, x); }
    const xs = []; for (let x = P.x1 - 0.4; x < edge - 0.35; x += 0.9) xs.push(x); xs.push(edge - 0.3, edge + 0.45);
    const zs = [gz0, gz0 + 2, Q.gate.z, gz1 - 2, gz1];
    // הגובה: מעל כל מה שמצויר מתחת, ובקצה — גובה האספלט
    const yx = xs.map((x, i) => { if (i === xs.length - 1) return Q.y + ROAD_LIFT + 0.012; let y = Y; for (const z of zs) for (const e of [-0.45, 0, 0.45]) { const w = walkY(x + e, z); if (w != null) y = Math.max(y, w + 0.02); } return y; });
    for (let i = 0; i + 1 < xs.length; i++) {
      const g = env.geo(xs[i], Q.gate.z, 'ground'), mg = env.geo(xs[i], Q.gate.z, 'marks'), a = xs[i], b = xs[i + 1];
      g.quadAuto([a, yx[i], gz1], [b, yx[i + 1], gz1], [b, yx[i + 1], gz0], [a, yx[i], gz0], C.asph, ASPH);
      for (const z of [gz0 + 0.1, gz1 - 0.25]) mg.quadAuto([a, yx[i] + M, z + 0.15], [b, yx[i + 1] + M, z + 0.15], [b, yx[i + 1] + M, z], [a, yx[i] + M, z], C.yellow, PM);
      for (const z of [gz0, gz1]) g.quadAuto([a, yx[i] - 0.3, z], [b, yx[i + 1] - 0.3, z], [b, yx[i + 1], z], [a, yx[i], z], C.concD, CONC);
    }
    QUAY_LIFTS.push({ poly: [[P.x1, gz0], [edge - 0.5, gz0], [edge - 0.5, gz1], [P.x1, gz1]], lift: Math.max(...yx) - Q.y });
  }
  // סימונים: שולי הכביש, קו אמצע, חצים, חניות, מעבר חצייה אל הכבש, הנתיב לאורך הרציף
  mark(P.x0, P.x1 - 0.5, gz1 - 0.28, gz1 - 0.14); mark(P.x0, 917.4, gz0 + 0.14, gz0 + 0.28); for (let x = 916; x < 942; x += 5) mark(x, x + 2.6, Q.gate.z - 0.07, Q.gate.z + 0.07);
  for (let i = 0; i <= 9; i++) mark(918.4 + i * 2.4 - 0.05, 918.4 + i * 2.4 + 0.05, 2190, 2195.4); mark(918.35, 940.05, 2189.9, 2190);
  for (let i = 0; i < 9; i++) box(919.6 + i * 2.4, Y, 2190.6, 1.7, 0.16, 0.13, C.yellow);
  for (let z = 2216.9, i = 0; i < 6; i++) mark(904.9, 911.6, z + i * 0.9, z + i * 0.9 + 0.5, i % 2 ? C.line : C.yellow);
  for (let z = Q.z0 + 6; z < Q.z1 - 6; z += 8) if (z < 2214 || z > 2222) mark(908.3, 908.42, z, z + 3);
  mark(904.72, 904.86, Q.z0 + 1, Q.z1 - 1, C.yellow); mark(912.3, 912.42, Q.z0 + 1, gz0); mark(912.3, 912.42, gz1, Q.z1 - 1);

  // ---------- קיר הרציף, פגושים, עמודי קשירה ----------
  const wall = col('#8b877e'), tide = col('#4b5047');
  for (let z = Q.z0; z < Q.z1 - 0.01; z += 21.5) {
    const zb = Math.min(Q.z1, z + 21.5), g = env.geo(Q.face, (z + zb) / 2, 'walls'), x = Q.face, W = (ya, yb, c) => g.quadAuto([x, ya, z], [x, ya, zb], [x, yb, zb], [x, yb, z], c, PM);
    W(-4, 0.55, tide); W(0.55, 1.35, wall); W(1.35, Y, C.conc);
    g.quadAuto([x, Y, z], [x, Y, zb], [x, Y + 0.16, zb], [x, Y + 0.16, z], C.yellow, PM); g.quadAuto([x, Y + 0.16, z], [x, Y + 0.16, zb], [x + 0.35, Y + 0.16, zb], [x + 0.35, Y + 0.16, z], C.yellow, PM); g.quadAuto([x + 0.35, Y + 0.16, z], [x + 0.35, Y + 0.16, zb], [x + 0.35, Y, zb], [x + 0.35, Y, z], C.yellow, PM);
  }
  for (const [z, s] of [[Q.z0, -1], [Q.z1, 1]]) { const g = env.geo(904, z - s, 'walls'); for (const [ya, yb, c] of [[-4, 0.55, tide], [0.55, Y, wall]]) if (s < 0) g.quadAuto([Q.x1, ya, z], [Q.face, ya, z], [Q.face, yb, z], [Q.x1, yb, z], c, PM); else g.quadAuto([Q.face, ya, z], [Q.x1, ya, z], [Q.x1, yb, z], [Q.face, yb, z], c, PM); }
  for (let z = Q.z0 + 8; z < Q.z1 - 4; z += 14) { // פגוש: גליל גומי שוכב ולוח כחול לפניו
    box(Q.face - 0.24, 0.5, z, 0.48, 1.5, 1.15, C.rubber); box(Q.face - 0.6, 0.15, z, 0.26, 2.3, 1.75, C.blue, PM, { topCol: C.steel }); box(Q.face - 0.735, 0.3, z, 0.02, 0.16, 1.5, C.white);
  }
  const BOLL = [2095, 2109, 2131, 2153, 2175, 2189, 2218, 2232, 2247, 2261];
  for (const z of BOLL) { const g = env.geo(900.8, z, 'walls'); g.cyl(900.8, Y, z, 0.32, 0.32, 0.05, 7, C.steel, PM); g.cyl(900.8, Y + 0.05, z, 0.19, 0.16, 0.36, 7, C.yellow, PM, { noTop: true }); g.cyl(900.8, Y + 0.41, z, 0.28, 0.24, 0.17, 7, C.black, PM, { topCol: C.yellow }); }

  // ---------- המעקה: קיר נמוך ומעליו מעקה פלדה; גם בשני הקצוות ----------
  const rail = (xa, xb, za, zb, id) => {
    const alongX = xb - xa > zb - za, L = alongX ? xb - xa : zb - za, n = Math.max(1, Math.round(L / 9));
    for (let i = 0; i < n; i++) {
      const a = (L * i) / n, b = (L * (i + 1)) / n, x0 = alongX ? xa + a : xa, x1 = alongX ? xa + b : xa, z0 = alongX ? za : za + a, z1 = alongX ? za : za + b, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, g = env.geo(cx, cz, 'walls');
      g.box(cx, Y, cz, alongX ? b - a : 0.24, alongX ? 0.24 : b - a, 0.46, 0, C.white, PM, { topCol: C.off });
      for (const h of [0.78, 1.1]) g.beam(x0, Y + h, z0, x1, Y + h, z1, h > 1 ? 0.08 : 0.05, C.steel, PM);
      for (let k = 0; k < 3; k++) { const t = (k + 0.5) / 3; g.box(x0 + (x1 - x0) * t, Y + 0.46, z0 + (z1 - z0) * t, 0.06, 0.06, 0.64, 0, C.navy, PM, { noTop: true }); }
      if (!alongX) g.box(xa + 0.125, Y + 0.26, cz, 0.02, 0.5, 0.09, 0, C.lamp, LAMP);
      solid(Math.min(x0, x1) - 0.13, Math.max(x0, x1) + 0.13, Math.min(z0, z1) - 0.13, Math.max(z0, z1) + 0.13, Q.y - 0.2, Y + 1.15, id + i, true);
    }
  };
  rail(RAIL_X, RAIL_X, Q.z0 + 0.3, R.z0, 'rail-a'); rail(RAIL_X, RAIL_X, R.zFoot, Q.z1 - 0.3, 'rail-b'); rail(RAIL_X, RAIL_X, R.z0, R.zFoot, 'rail-c'); rail(RAIL_X, 909.6, Q.z0 + 0.3, Q.z0 + 0.3, 'rail-n'); rail(RAIL_X, 909.6, Q.z1 - 0.3, Q.z1 - 0.3, 'rail-s');

  // ---------- מגדל העלייה: כבש מקורה מהרציף אל גובה הדלת שבדופן ----------
  {
    const xa = R.x - HW, xb = R.x + HW, g = env.geo(R.x, 2208, 'walls'), n = 6, zf = R.zFoot, zt = R.zTop, y = (z) => rampY(z) + LIFT;
    const side = (x, s, z0, z1, a0, a1, b0, b1, c, par = PM) => { const p = [[x, a0, z0], [x, a1, z1], [x, b1, z1], [x, b0, z0]]; if (s < 0) g.quadAuto(p[0], p[1], p[2], p[3], c, par); else g.quadAuto(p[1], p[0], p[3], p[2], c, par); };
    for (let i = 0; i < n; i++) {
      const z0 = zt + ((zf - zt) * i) / n, z1 = zt + ((zf - zt) * (i + 1)) / n, y0 = y(z0), y1 = y(z1);
      g.quadAuto([xa, y1, z1], [xb, y1, z1], [xb, y0, z0], [xa, y0, z0], C.steel, PM);
      for (const [x, s] of [[xa, -1], [xb, 1]]) { side(x + s * 0.06, s, z0, z1, Q.y - 0.1, Q.y - 0.1, y0 + 0.55, y1 + 0.55, C.white); side(x + s * 0.065, s, z0, z1, y0 - 0.12, y1 - 0.12, y0 + 0.2, y1 + 0.2, C.blue); side(x - s * 0.02, -s, z0, z1, y0, y1, y0 + 0.55, y1 + 0.55, C.off); g.beam(x, y0 + 1.05, z0, x, y1 + 1.05, z1, 0.08, C.steel, PM); solid(x - 0.1, x + 0.1, z0, z1, Q.y - 0.2, Math.max(y0, y1) + 1.1, `ramp${s}${i}`); }
      for (const x of [xa, xb]) { g.box(x, y1 + 0.5, z1 - 0.05, 0.08, 0.08, 1.95, 0, C.navy, PM, { noTop: true }); }
      const r0 = y0 + 2.45, r1 = y1 + 2.45; // הגג
      g.quadAuto([xa - 0.25, r1, z1], [xb + 0.25, r1, z1], [xb + 0.25, r0, z0], [xa - 0.25, r0, z0], C.blue, PM); g.quadAuto([xa - 0.25, r0 - 0.1, z0], [xb + 0.25, r0 - 0.1, z0], [xb + 0.25, r1 - 0.1, z1], [xa - 0.25, r1 - 0.1, z1], C.white, PM);
      for (const [x, s] of [[xa - 0.25, -1], [xb + 0.25, 1]]) side(x, s, z0, z1, r0 - 0.1, r1 - 0.1, r0, r1, C.yellow);
      if (i % 2) g.box(R.x, (r0 + r1) / 2 - 0.2, (z0 + z1) / 2, 0.22, 0.5, 0.07, 0, C.lamp, LAMP, { bottom: true });
    }
    // המשטח העליון: סגור בצפון ובמזרח, פתוח למערב מול הגשרון
    const T = R.head + LIFT, zc = (R.z0 + zt) / 2, dz = zt - R.z0;
    up(g, xa, xb, R.z0, zt, T, C.steel, PM);
    side(xa - 0.06, -1, R.z0, zt, Q.y - 0.1, Q.y - 0.1, T, T, C.white); side(xa - 0.07, -1, R.z0, zt, T - 0.12, T - 0.12, T + 0.02, T + 0.02, C.yellow);
    side(xb + 0.06, 1, R.z0, zt, Q.y - 0.1, Q.y - 0.1, T + 1.05, T + 1.05, C.white); side(xb + 0.065, 1, R.z0, zt, T - 0.12, T - 0.12, T + 0.2, T + 0.2, C.blue); side(xb - 0.02, -1, R.z0, zt, T, T, T + 1.05, T + 1.05, C.off);
    g.box(R.x, Q.y - 0.1, R.z0, 2 * HW + 0.12, 0.12, T + 1.15 - Q.y, 0, C.white, PM, { topCol: C.off }); g.box(R.x, T - 0.12, R.z0 - 0.065, 2 * HW + 0.12, 0.02, 0.32, 0, C.blue, PM);
    solid(xa - 0.1, xb + 0.1, R.z0 - 0.1, R.z0 + 0.08, Q.y - 0.2, T + 1.1, 'top-n'); solid(xb - 0.1, xb + 0.1, R.z0, zt, Q.y - 0.2, T + 1.1, 'top-e');
    for (const [a, b] of [[R.z0, FLAP.z - FLAP.hw], [FLAP.z + FLAP.hw, zt]]) { g.box(xa, T, (a + b) / 2, 0.1, b - a, 1.05, 0, C.white, PM, { topCol: C.off }); solid(xa - 0.1, xa + 0.1, a, b, Q.y - 0.2, T + 1.1, 'top-w' + Math.round(a)); }
    for (const x of [xa, xb]) g.box(x, T, R.z0 + 0.06, 0.1, 0.1, 2.45, 0, C.navy, PM, { noTop: true });
    g.box(R.x, T + 2.35, zc - 0.1, 2 * HW + 0.5, dz + 0.3, 0.1, 0, C.blue, PM, { bottom: true, topCol: C.blue }); g.box(R.x, T + 2.24, zc, 0.3, 1.2, 0.07, 0, C.lamp, LAMP, { bottom: true });
    deck(R.x, zf, R.x, zt, Q.y, R.head, HW); deck(R.x, zt - 0.02, R.x, R.z0 + 0.6, R.head, R.head, HW);
    // שלט מעל הכניסה לכבש, פונה דרומה (אל הממתינים)
    g.box(R.x, Y + 2.35, zf + 0.02, 2.7, 0.12, 0.62, 0, C.navy, PM, { bottom: true });
    plate(cell(768, 176, (c, W, H0) => { c.fillStyle = '#1b4f82'; c.fillRect(0, 0, W, H0); rtl(c, 'עלייה לאונייה', W / 2, H0 / 2 + 4, 104, '#ffffff', 800, W - 40); }, 512, 5), 2.6, 0.58, R.x, Y + 2.66, zf + 0.09, 0);
  }

  // ---------- אולם הנוסעים: פתוח ממערב (אל האונייה) ומצפון (אל הכביש) ----------
  {
    const { x0, x1, z0, z1, h, west, north, door } = HALL, t = 0.24, g = env.geo(928, 2220, 'walls'), top = Y + h;
    // קיר חיצוני: מסד לבן, זכוכית, מלבן כחול למעלה. פנים הקיר — מואר (INDOOR)
    const wallSeg = (alongX, at, a, b, s, id) => { // s — הצד החיצוני
      const cx = alongX ? (a + b) / 2 : at, cz = alongX ? at : (a + b) / 2, w = alongX ? b - a : t, d = alongX ? t : b - a, g1 = env.geo(cx, cz, 'walls');
      g1.box(cx, Y, cz, w, d, 0.75, 0, C.white, PM, { noTop: true }); g1.box(cx, Y + 0.75, cz, w, d, 2.45, 0, C.glass, GLS, { noTop: true, bays: 1.7 }); g1.box(cx, Y + door, cz, w, d, h - door, 0, C.navy, PM, { noTop: true });
      const n = Math.max(1, Math.round((b - a) / 1.7)); for (let i = 0; i <= n; i++) { const p = a + ((b - a) * i) / n; g1.box(alongX ? p : at + s * 0.04, Y, alongX ? at + s * 0.04 : p, alongX ? 0.1 : t + 0.06, alongX ? t + 0.06 : 0.1, door, 0, C.white, PM, { noTop: true }); }
      const q = at - s * (t / 2 + 0.05), up2 = (y0, y1, c) => { const p = alongX ? [[a, y0, q], [b, y0, q], [b, y1, q], [a, y1, q]] : [[q, y0, a], [q, y0, b], [q, y1, b], [q, y1, a]]; const f = alongX ? -s > 0 : s > 0; if (f) g1.quadAuto(p[0], p[1], p[2], p[3], c, IN); else g1.quadAuto(p[1], p[0], p[3], p[2], c, IN); };
      up2(Y, Y + 0.75, col('#a9a39a')); up2(Y + 0.75, Y + door, col('#7fa9bb')); up2(Y + door, top, col('#c9c4b8'));
      solid(cx - w / 2 - 0.05, cx + w / 2 + 0.05, cz - d / 2 - 0.05, cz + d / 2 + 0.05, Q.y - 0.2, top, 'hall-' + id);
    };
    wallSeg(false, x0, z0, west[0], -1, 'w1'); wallSeg(false, x0, west[1], z1, -1, 'w2'); wallSeg(false, x1, z0, z1, 1, 'e'); wallSeg(true, z1, x0, x1, 1, 's'); wallSeg(true, z0, x0, north[0], -1, 'n1'); wallSeg(true, z0, north[1], x1, -1, 'n2');
    // משקופים מעל שני הפתחים
    g.box(x0, Y + door, (west[0] + west[1]) / 2, t, west[1] - west[0], h - door, 0, C.navy, PM, { bottom: true }); g.box((north[0] + north[1]) / 2, Y + door, z0, north[1] - north[0], t, h - door, 0, C.navy, PM, { bottom: true });
    for (const z of west) g.box(x0, Y, z, 0.4, 0.3, door, 0, C.yellow, PM); for (const x of north) g.box(x, Y, z0, 0.3, 0.4, door, 0, C.yellow, PM);
    // גג: לוח לבן שבולט מעל הכניסות, שפה צהובה, ופתחי אור
    addDry('cruise-hall', [[x0 - 2.8, z0 - 2.5], [x1 + 0.6, z0 - 2.5], [x1 + 0.6, z1 + 0.5], [x0 - 2.8, z1 + 0.5]], Y - 1, top + 0.1);
    g.box((x0 + x1) / 2 - 1.1, top, (z0 + z1) / 2 - 1, x1 - x0 + 3.4, z1 - z0 + 3, 0.34, 0, C.white, PM, { bottom: true, topCol: C.off }); g.box((x0 + x1) / 2 - 1.1, top + 0.34, (z0 + z1) / 2 - 1, x1 - x0 + 3.5, z1 - z0 + 3.1, 0.1, 0, C.sky, PM, { topCol: C.off });
    for (const [x, z] of [[x0 - 2.4, z0 - 2], [x0 - 2.4, 2217], [x0 - 2.4, 2222], [x0 - 2.4, z1 + 0.1], [924, z0 - 2], [931, z0 - 2], [x1 - 0.2, z0 - 2]]) { env.geo(x, z, 'walls').cyl(x, Y, z, 0.13, 0.13, h, 8, C.white, PM, { noTop: true }); solid(x - 0.15, x + 0.15, z - 0.15, z + 0.15, Q.y, top, 'col' + Math.round(x) + '_' + Math.round(z)); }
    for (const z of [2214.5, 2219.5, 2224.5]) g.box(x0 - 1.4, top - 0.07, z, 0.5, 2.2, 0.07, 0, C.lamp, LAMP, { bottom: true }); for (const x of [921, 927.4, 934]) g.box(x, top - 0.07, z0 - 1.1, 2.2, 0.4, 0.07, 0, C.lamp, LAMP, { bottom: true });
    // פנים: רצפה, תקרה עם פסי אור, דלפק, ספסלים, מסוע מזוודות
    up(g, x0, x1, z0, z1, Y + 0.012, col('#a89c88'), IN); for (let i = 0; i < 6; i++) up(g, x0 + 0.4, x1 - 0.4, z0 + 1 + i * 2.35, z0 + 1.08 + i * 2.35, Y + 0.02, col('#8d8271'), IN);
    g.quadAuto([x0, top - 0.02, z0], [x1, top - 0.02, z0], [x1, top - 0.02, z1], [x0, top - 0.02, z1], col('#b9b5ab'), IN); for (const z of [2215.5, 2219.8, 2224.1]) g.box((x0 + x1) / 2, top - 0.14, z, x1 - x0 - 3, 0.3, 0.1, 0, col('#fff6e2'), IN, { bottom: true, noTop: true });
    const cx = x1 - 2.6; g.box(cx, Y, 2221.6, 0.75, 7.6, 1.05, 0, col('#2a6a9e'), IN, { topCol: col('#d8d4c8') }); g.box(cx - 0.4, Y + 0.72, 2221.6, 0.04, 7.6, 0.14, 0, col('#e0a92a'), IN); solid(cx - 0.42, cx + 0.4, 2217.8, 2225.4, Q.y, Y + 1.1, 'desk');
    for (const z of [2219.2, 2221.6, 2224]) { g.box(cx + 0.05, Y + 1.05, z, 0.08, 0.6, 0.42, 0, col('#26323a'), IN); }
    for (const [x, z] of [[922.4, 2224.4], [922.4, 2214.6], [929, 2225.2]]) { g.box(x, Y + 0.4, z, 3.6, 0.55, 0.09, 0, col('#2f86b8'), IN, { bottom: true }); g.box(x, Y + 0.55, z + 0.27, 3.6, 0.07, 0.45, 0, col('#2f86b8'), IN); for (const s of [-1.5, 1.5]) g.box(x + s, Y, z, 0.1, 0.45, 0.4, 0, col('#4a5257'), IN); solid(x - 1.8, x + 1.8, z - 0.3, z + 0.32, Q.y, Y + 0.95, 'seat' + Math.round(x + z)); }
    // השלטים: חזית מערב (אל הים), צפון (אל הכביש), מזרח (אל הטיילת); ולוח הפלגות בפנים
    const big = cell(1024, 176, (c, W, H0) => { c.fillStyle = '#1b4f82'; c.fillRect(0, 0, W, H0); waves(c, W, H0); rtl(c, 'מסוף נוסעים', W / 2, 76, 124, '#ffffff', 800, W - 60); }, 1024, 9);
    plate(big, 7, 1.2, x0 - 2.92, top + 0.95, (z0 + z1) / 2 - 0.5, -Math.PI / 2, [0.16, 1]); plate(big, 7, 1.2, 928, top + 0.95, z0 - 2.32, Math.PI, [0.16, 1]); plate(big, 6.6, 1.13, x1 + 0.15, Y + 3.86, 2219.8, Math.PI / 2, [0.16, 1]);
    for (const [x, z, w, d] of [[x0 - 2.8, (z0 + z1) / 2 - 0.5, 0.18, 7.2], [928, z0 - 2.2, 7.2, 0.18]]) env.geo(x, z, 'walls').box(x, top + 0.34, z, w, d, 1.24, 0, C.navy, PM);
    plate(cell(1024, 448, (c, W, H0) => {
      c.fillStyle = '#10202c'; c.fillRect(0, 0, W, H0); c.fillStyle = '#1f6fb0'; c.fillRect(0, 0, W, 92); rtl(c, 'הפלגות', W / 2, 50, 66, '#ffffff');
      [['כוכב הים', 'חופי הים התיכון', 'רציף 1'], ['מעבורת האי', 'האי', 'המרינה'], ['אוניית המפרץ', 'אי הדקל', 'המפרץ']].forEach((r, i) => { const y = 150 + i * 104; if (i % 2 === 0) { c.fillStyle = '#17303f'; c.fillRect(0, y - 50, W, 100); } rtl(c, r[0], W - 200, y, 56, '#f4c64e', 800, 360); rtl(c, r[1], W / 2 - 60, y, 50, '#e8f1f5', 600, 380); rtl(c, r[2], 130, y, 46, '#9ed0e6', 600, 230); });
    }, 1024, 4), 5.4, 2.36, x1 - 0.22, Y + 2.95, 2221.6, -Math.PI / 2, [0.6, 1]);
  }

  // ---------- סככת ההמתנה על הרציף, צפונית לכניסה ----------
  {
    const { x, z0, z1 } = SHELTER, zc = (z0 + z1) / 2, L = z1 - z0, g = env.geo(x, zc, 'walls');
    addDry('cruise-shelter', [[x - 2.1, z0 - 0.3], [x + 0.7, z0 - 0.3], [x + 0.7, z1 + 0.3], [x - 2.1, z1 + 0.3]], Y - 1, Y + 2.8);
    g.box(x + 0.6, Y, zc, 0.12, L, 0.5, 0, C.white, PM, { noTop: true }); g.box(x + 0.6, Y + 0.5, zc, 0.08, L, 1.75, 0, C.glass, GLS, { bays: 1.7 }); solid(x + 0.5, x + 0.72, z0, z1, Q.y, Y + 2.4, 'shelter');
    for (let i = 0; i <= 4; i++) { const z = z0 + (L * i) / 4; g.box(x + 0.6, Y, z, 0.14, 0.14, 2.75, 0, C.navy, PM); g.beam(x + 0.6, Y + 2.72, z, x - 1.9, Y + 3.0, z, 0.12, C.navy, PM); }
    g.quadAuto([x + 0.9, Y + 2.8, z0 - 0.3], [x - 2.1, Y + 3.12, z0 - 0.3], [x - 2.1, Y + 3.12, z1 + 0.3], [x + 0.9, Y + 2.8, z1 + 0.3], C.white, PM); g.quadAuto([x + 0.9, Y + 2.7, z1 + 0.3], [x - 2.1, Y + 3.02, z1 + 0.3], [x - 2.1, Y + 3.02, z0 - 0.3], [x + 0.9, Y + 2.7, z0 - 0.3], C.off, PM);
    g.box(x - 2.1, Y + 2.95, zc, 0.1, L + 0.6, 0.26, 0, C.blue, PM, { bottom: true });
    for (const z of [z0 + 2, zc, z1 - 2]) g.box(x - 0.7, Y + 2.78, z, 0.24, 1.6, 0.06, 0, C.lamp, LAMP, { bottom: true });
    for (const z of [z0 + 1.9, zc, z1 - 1.9]) { g.box(x + 0.15, Y + 0.42, z, 0.5, 2.7, 0.07, 0, C.wood, PM, { bottom: true }); g.box(x + 0.42, Y + 0.6, z, 0.06, 2.7, 0.38, 0, C.wood, PM); for (const s of [-1.1, 1.1]) g.box(x + 0.15, Y, z + s, 0.42, 0.08, 0.42, 0, C.dark, PM); solid(x - 0.1, x + 0.5, z - 1.35, z + 1.35, Q.y, Y + 0.9, 'bench' + Math.round(z)); }
    plate(cell(1024, 128, (c, W, H0) => { c.fillStyle = '#1f6fb0'; c.fillRect(0, 0, W, H0); rtl(c, 'המתנה לנוסעים', W / 2, H0 / 2 + 4, 86, '#ffffff'); }, 512, 6), 4.2, 0.52, x - 2.2, Y + 3.36, zc, -Math.PI / 2); g.box(x - 2.12, Y + 3.08, zc, 0.08, 4.4, 0.6, 0, C.blue, PM);
  }

  // ---------- השער מהטיילת: שני קירות לבנים, השלט, ודגל ----------
  for (const [a, b, id] of [[2197.2, 2200.3, 'gn'], [2209.7, 2213.6, 'gs']]) { const zc = (a + b) / 2, x = 942.4; box(x, Y, zc, 0.5, b - a, 1.5, C.white, PM, { topCol: C.off }); box(x, Y + 1.5, zc, 0.6, b - a + 0.1, 0.12, C.yellow); box(x, Y, zc, 0.56, b - a + 0.06, 0.2, C.navy); solid(x - 0.3, x + 0.3, a, b, Q.y - 0.2, Y + 1.6, id); }
  plate(cell(1024, 320, (c, W, H0) => { c.fillStyle = '#1b4f82'; c.fillRect(0, 0, W, H0); waves(c, W, H0); rtl(c, 'מסוף נוסעים', W / 2, 96, 150, '#ffffff', 800, W - 40); rtl(c, 'רציף 1 · כוכב הים', W / 2, 206, 78, '#ffe08a', 700, W - 60); }, 768, 7), 3.7, 1.15, 942.68, Y + 0.86, 2211.65, Math.PI / 2, [0.14, 0.95]);
  plate(cell(512, 256, (c, W, H0) => { c.fillStyle = '#1b4f82'; c.fillRect(0, 0, W, H0); rtl(c, 'ברוכים', W / 2, 84, 92, '#ffffff'); rtl(c, 'הבאים', W / 2, 178, 92, '#ffe08a'); }, 384, 7), 2.4, 1.15, 942.68, Y + 0.86, 2198.75, Math.PI / 2, [0.14, 0.95]);
  { const x = 941.2, z = 2214.6, g = env.geo(x, z, 'walls'); g.cyl(x, Y, z, 0.09, 0.05, 9, 7, C.off, PM); g.cyl(x, Y, z, 0.5, 0.45, 0.35, 8, C.white, PM); g.cyl(x, Y + 9, z, 0.1, 0.02, 0.16, 6, C.yellow, PM);
    const fl = cell(256, 176, (c, W, H0) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H0); c.fillStyle = '#1746a0'; c.fillRect(0, 18, W, 26); c.fillRect(0, H0 - 44, W, 26); c.strokeStyle = '#1746a0'; c.lineWidth = 7; for (const s of [1, -1]) { c.beginPath(); for (let k = 0; k <= 3; k++) { const a = (k * 2 * Math.PI) / 3 - (s * Math.PI) / 2; const X = W / 2 + Math.cos(a) * 34, y = H0 / 2 + Math.sin(a) * 34; if (k) c.lineTo(X, y); else c.moveTo(X, y); } c.closePath(); c.stroke(); } }, 256, 12);
    for (const [yaw, e] of [[0, 0.012], [Math.PI, -0.012]]) plate(fl, 2.0, 1.38, x - 1.06, Y + 8.1, z + e, yaw, [0.1, 0.35]); }

  // ---------- פנסים לאורך הרציף וברחבה, עציצים, עגלות מזוודות ----------
  const lampPost = (x, z, dx, h = 6.2) => {
    const g = env.geo(x, z, 'walls'); g.cyl(x, Y, z, 0.17, 0.15, 0.7, 7, C.navy, PM); g.cyl(x, Y + 0.7, z, 0.08, 0.055, h - 0.7, 6, C.off, PM, { noTop: true }); g.beam(x, Y + h, z, x + dx * 1.5, Y + h + 0.18, z, 0.09, C.off, PM); g.box(x + dx * 1.45, Y + h + 0.06, z, 0.8, 0.26, 0.09, 0, C.lamp, LAMP, { bottom: true, topCol: C.navy });
    solid(x - 0.13, x + 0.13, z - 0.13, z + 0.13, Q.y, Y + h, `lamp${Math.round(x)}_${Math.round(z)}`); if (env.spots) env.spots.push([x + dx * 1.4, z, 15, 0xfff0d8, 0.8, LAMP_LED, h]);
  };
  for (const z of [2099, 2119, 2139, 2159, 2179, 2234, 2254]) lampPost(913.8, z, -1); lampPost(916.4, 2210.4, -1); lampPost(941.6, 2196, -1); lampPost(929.5, 2189, 0.001);
  if (env.spots) for (const [x, z, r] of [[915, 2219.5, 9], [928, 2211, 9], [914, 2194, 9], [R.x, 2212, 7]]) env.spots.push([x, z, r, 0xffe2b0, 0.7, LAMP_SODIUM, 4]);
  for (const [x, z] of [[914.6, 2215.3], [914.6, 2223.8], [921.5, 2211.2], [934, 2211.2], [941.4, 2220], [941.4, 2226]]) { const g = env.geo(x, z, 'walls'); g.cyl(x, Y, z, 0.62, 0.75, 0.6, 8, C.white, PM, { topCol: C.green, topPar: GRASS }); g.cyl(x, Y + 0.6, z, 0.55, 0.3, 0.55, 7, C.green, PM, { topCol: mixCol(C.green, C.yellow, 0.2) }); g.cyl(x + 0.3, Y + 0.95, z - 0.2, 0.12, 0.09, 0.12, 5, C.red, PM); g.cyl(x - 0.28, Y + 0.92, z + 0.22, 0.12, 0.09, 0.12, 5, C.yellow, PM); solid(x - 0.65, x + 0.65, z - 0.65, z + 0.65, Q.y, Y + 1, `pot${Math.round(x)}_${Math.round(z)}`); }
  // ספסלים מול הים לאורך הרציף
  for (const z of [2106, 2128, 2148, 2168, 2243]) { const x = 912.2; box(x, Y + 0.42, z, 0.55, 2.4, 0.08, C.wood, PM, { bottom: true }); box(x + 0.28, Y + 0.6, z, 0.07, 2.4, 0.42, C.wood); for (const s of [-0.95, 0.95]) box(x, Y, z + s, 0.45, 0.1, 0.42, C.dark); solid(x - 0.28, x + 0.32, z - 1.2, z + 1.2, Q.y, Y + 1, 'sit' + z); }
  for (let i = 0; i < 3; i++) { const x = 916.9, z = 2224.6 + i * 1.15, g = env.geo(x, z, 'walls'); g.box(x, Y + 0.24, z, 1.7, 0.8, 0.08, 0, C.steel, PM, { bottom: true }); g.beam(x - 0.8, Y + 0.3, z - 0.36, x - 0.8, Y + 1.05, z - 0.36, 0.05, C.steel, PM); g.beam(x - 0.8, Y + 0.3, z + 0.36, x - 0.8, Y + 1.05, z + 0.36, 0.05, C.steel, PM); g.beam(x - 0.8, Y + 1.05, z - 0.38, x - 0.8, Y + 1.05, z + 0.38, 0.06, C.red, PM); for (const s of [-0.6, 0.6]) g.box(x + s, Y, z, 0.24, 0.7, 0.24, 0, C.black, PM); [[-0.35, 0.72, C.red], [0.35, 0.5, C.blue], [-0.35, 0, C.dark]].slice(0, 2).forEach(([dx, h, c], k) => g.box(x + dx, Y + 0.32, z, 0.5, 0.62, h, 0, (i + k) % 2 ? c : [C.navy, C.wood, C.green][(i + k) % 3], PM)); }
  solid(915.9, 917.8, 2224.1, 2227.4, Q.y, Y + 1, 'bags');
}

// ---------- הנוסעים: ממתינים בסככה ובאולם, תור לכבש, ומשפחה. וכשהגשרון למטה — יורדים מהאונייה, ואחר כך עולים ----------
const WAY = [[Q.face - 0.9, FLAP.z], [Q.ramp.x, FLAP.z], [Q.ramp.x, Q.ramp.zFoot + 0.9], [906.4, 2219.4], [919, 2219.6], [923.5, 2219.8]]; // מהדלת בדופן אל האולם
const WALK_N = 7;
function people() {
  const at = (x, z, yaw, kind, seed, o = {}) => ({ x, y: Y, z, yaw, L: makeLook(7000 + seed * 7919, false, kind), ...o });
  const W = -Math.PI / 2, E = Math.PI / 2, S = 0, N = Math.PI, B = SHELTER.x + 0.12; // yaw 0 = דרומה
  const list = [
    at(B, 2190, W, 'man', 1, { sit: 1 }), at(B, 2191.1, W, 'kid', 2, { sit: 1 }), at(B, 2194.2, W, 'old', 3, { sit: 1 }), at(913.4, 2196.6, W + 0.3, 'man', 4), at(912.8, 2197.6, W + 0.9, 'teen', 5), at(913.6, 2189.6, W - 0.4, 'kid', 6),
    at(903.0, 2219.4, N, 'man', 7), at(903.1, 2220.7, N, 'man', 8), at(903.7, 2221.3, N + 0.3, 'kid', 9), at(902.9, 2222.4, N, 'teen', 10), at(903.0, 2223.7, N - 0.2, 'old', 11), at(903.2, 2225.1, N, 'man', 12), at(902.5, 2225.5, N + 0.5, 'kid', 13),
    at(934, 2220, E, 'man', 14), at(933.8, 2222.6, E, 'man', 15), at(933.2, 2223.2, E - 0.4, 'kid', 16), at(936.4, 2219.2, W, 'man', 17), at(936.4, 2221.6, W, 'teen', 18),
    at(916.2, 2213.4, S + 0.5, 'man', 19), at(915.4, 2214.1, S + 2.2, 'kid', 20),
  ];
  const walkers = []; for (let i = 0; i < WALK_N; i++) { const a = at(0, 0, 0, ['man', 'kid', 'teen', 'man', 'old', 'man', 'kid'][i], 31 + i, { hidden: true, ph: i, amp: 0.9 }); walkers.push(a); list.push(a); }
  return { list, walkers };
}

/** מחבר את הרציף ל-lm (frame / step). lm.cruise: { info(), quay } */
export function withCruiseQuay(lm, { world, env, ctx }) {
  build({ env, world });
  const call = (id, fn, ...a) => { try { const A = ctx.api(id); return A && A[fn] ? A[fn](...a) : null; } catch { return null; } };
  const F = people(), men = createStanders(F.list, 'cruise-people');
  men.group.visible = false; env.extra.push(men.group);
  const segL = [0]; for (let i = 1; i < WAY.length; i++) segL.push(segL[i - 1] + Math.hypot(WAY[i][0] - WAY[i - 1][0], WAY[i][1] - WAY[i - 1][1]));
  const WL = segL[segL.length - 1];

  // הגשרון: סיפון שנוסעים והולכים עליו רק כשהוא למטה, מעקות, ושער סגור בראש הכבש כשהוא למעלה
  const T = Q.ramp.head, flapDeck = { ei: -1, ax: FLAP.x + 0.2, az: FLAP.z, bx: FLAP.x - FLAP.len, bz: FLAP.z, ya: T, yb: T, w: FLAP.hw, ext: false, cruise: true };
  env.addDeck(flapDeck); flapDeck.w = -1;
  const S = { amt: 0, down: null, ship: null, solids: [], shapes: null, hooked: false, drawn: 0, walkT: 0, near: false };
  const bx = (minX, maxX, minZ, maxZ) => ({ minX, maxX, minZ, maxZ, y0: T - 0.1, y1: T + 1.2 });
  const GATE = [bx(FLAP.x - 0.1, FLAP.x + 0.08, FLAP.z - FLAP.hw, FLAP.z + FLAP.hw)], OPEN = [bx(FLAP.x - FLAP.len - 0.1, FLAP.x, FLAP.z - FLAP.hw - 0.12, FLAP.z - FLAP.hw + 0.02), bx(FLAP.x - FLAP.len - 0.1, FLAP.x, FLAP.z + FLAP.hw - 0.02, FLAP.z + FLAP.hw + 0.12), bx(FLAP.x - FLAP.len - 0.2, FLAP.x - FLAP.len + 0.05, FLAP.z - FLAP.hw, FLAP.z + FLAP.hw)];
  function setDown(on) {
    S.down = on; flapDeck.w = on ? FLAP.hw : -1;
    if (!on) { const p = call('player', 'position'); if (p && p.y > T - 0.6 && p.x < FLAP.x && p.x > FLAP.x - FLAP.len - 1 && Math.abs(p.z - FLAP.z) < 1.2) call('player', 'teleport', Q.ramp.x, FLAP.z + 0.4, Math.PI); } // לא נשארים על גשרון שמתרומם
    for (const b of S.solids) call('city', 'removeSolid', b);
    S.solids = (on ? OPEN : GATE).map((b) => call('city', 'addSolid', { ...b })).filter(Boolean);
  }
  let idle = false;
  function step(dt) {
    if (!S.ship) { if (!PORT.fleet) return; S.ship = PORT.fleet.find((s) => s.kind === 'cruise') || null; if (!S.ship) return; }
    const sh = S.ship, ph = sh.phases[sh.ph], docked = ph.kind === 'dock' && ph.quay != null, want = docked && sh.t > 6 && sh.t < ph.t - 12;
    S.amt = Math.max(0, Math.min(1, S.amt + (want ? dt : -dt) / 7));
    const on = S.amt > 0.985;
    if (on !== S.down) setDown(on);
    if (on) S.walkT += dt; else if (S.amt === 0) S.walkT = 0;
    if (!on) { if (!idle) { idle = true; for (let i = 0; i < WALK_N; i++) F.walkers[i].hidden = true; } return; } // בלי גשרון אין הולכים
    idle = false;
    // ההולכים: דקה וחצי יורדים, ואחר כך עולים; כולם נכנסים או יוצאים בדלתות, אף אחד לא נעלם באמצע הדרך
    const out = S.walkT < 95, tw = out ? S.walkT : S.walkT - 95, left = ph.t - 12 - sh.t;
    for (let i = 0; i < WALK_N; i++) {
      const a = F.walkers[i], v = a.L.h < 1.45 ? 1.15 : 1.25, gap = 3.1 + (i % 3) * 0.9, per = WL / v + 26, start = i * gap, k = Math.floor((tw - start) / per), s = (tw - start - k * per) * v, t0 = start + k * per;
      const ok = on && tw >= start && s < WL && (out ? t0 + WL / v < 95 : left > (WL - s) / v + 1);
      if (!ok) { a.hidden = true; continue; }
      const q = out ? s : WL - s; let j = 1; while (j < WAY.length - 1 && segL[j] < q) j++;
      const f = (q - segL[j - 1]) / (segL[j] - segL[j - 1]), A = WAY[j - 1], D = WAY[j], sg = out ? 1 : -1, ox = ((i % 3) - 1) * 0.16;
      const dx = (D[0] - A[0]) * sg, dz = (D[1] - A[1]) * sg, l = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz);
      a.x = A[0] + (D[0] - A[0]) * f - (dz / l) * ox; a.z = A[1] + (D[1] - A[1]) * f + (dx / l) * ox;
      a.y = (j === 1 ? T : j === 2 ? rampY(a.z) : Q.y) + LIFT;
      a.yaw = a.hidden ? yaw : a.yaw + Math.atan2(Math.sin(yaw - a.yaw), Math.cos(yaw - a.yaw)) * Math.min(1, dt * 7);
      a.hidden = false; a.ph = (s * 4.6) / (a.L.h / 1.75);
    }
  }

  // ---------- הציור בשכבה המשותפת: הגשרון, הדלת הפתוחה בדופן, והחבלים ----------
  const M4 = new THREE.Matrix4(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), ONE = new THREE.Color(1, 1, 1), QT = new THREE.Quaternion(), SC = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  function shapes(FC) {
    const flap = new Geo(512), door = new Geo(128), lit = new Geo(64), rope = new Geo(64), L = FLAP.len, w = FLAP.hw;
    flap.box(-L / 2, -0.06, 0, L, 2 * w, 0.12, 0, C.steel, PM, { bottom: true, topCol: col('#6d767b') });
    for (const s of [-1, 1]) { flap.box(-L / 2, 0.02, s * w, L, 0.08, 0.2, 0, C.yellow, PM); for (const h of [0.6, 1.05]) flap.beam(0, h, s * w, -L, h, s * w, 0.06, C.white, PM); for (let k = 0; k <= 4; k++) flap.box(-0.05 - ((L - 0.1) * k) / 4, 0.1, s * w, 0.05, 0.05, 0.95, 0, C.white, PM); }
    // הדלת בדופן (ראשית: סף, על הדופן; פונה ‎+X): מסגרת, חלל מואר, והכנף הפתוחה לצד
    door.box(0.02, -0.12, 0, 0.1, 2.5, 0.12, 0, C.yellow, PM); door.box(0.02, 2.2, 0, 0.1, 2.5, 0.16, 0, C.navy, PM, { bottom: true }); for (const s of [-1, 1]) door.box(0.02, 0, s * 1.17, 0.1, 0.16, 2.2, 0, C.navy, PM); door.box(0.09, 0.05, -2.35, 0.08, 2.1, 2.1, 0, C.off, PM);
    lit.quadAuto([0.03, 0, 1.1], [0.03, 0, -1.1], [0.03, 2.2, -1.1], [0.03, 2.2, 1.1], col('#a8875a'), PM);
    rope.beam(0, 0, 0, 0, 0, 1, 0.09, col('#3b3d35'), PM);
    return { flap: FC.shape([{ g: flap.build() }]), door: FC.shape([{ g: door.build() }, { g: lit.build(), glow: 4 }]), rope: FC.shape([{ g: rope.build() }]) };
  }
  const put = (K, id, x, y, z, q, sx = 1, sy = 1, sz = 1) => { M4.compose(V.set(x, y, z), q, SC.set(sx, sy, sz)); K.F.put(id, M4, ONE); };
  // [z ברציף, z של הבית בדופן, מרחק הבית מציר האונייה, גובה]
  const LINES = [[2095, 2110, 7.5, 8.6], [2109, 2118, 10.6, 8.2], [2131, 2146, 12, 7.5], [2232, 2222, 12, 7.5], [2247, 2243, 11.8, 7.9], [2261, 2250, 11.2, 8.1]];
  const extra = {
    active: () => !!S.ship && S.near,
    draw(K) {
      if (!S.ship || !S.near) return;
      if (!S.shapes) { S.shapes = shapes(K.F); return; }
      S.drawn++;
      put(K, S.shapes.flap, FLAP.x, T + LIFT, FLAP.z, QT.setFromAxisAngle(Z, -(1 - S.amt * S.amt * (3 - 2 * S.amt)) * 1.38));
      const sh = S.ship, ph = sh.phases[sh.ph];
      if (ph.kind !== 'dock' || ph.quay == null) return;
      if (S.amt > 0.02) put(K, S.shapes.door, sh.x + sh.B / 2 + 0.03, T + LIFT, FLAP.z, QT.identity());
      if (sh.t < 4 || sh.t > ph.t - 6) return;
      for (const [zb, zs, hw, hy] of LINES) {
        let ax = 900.8, ay = Y + 0.42, az = zb; const X = sh.x + hw, n = 3;
        for (let i = 1; i <= n; i++) { const t = i / n, x = 900.8 + (X - 900.8) * t, y = Y + 0.42 + (hy - Y - 0.42) * t - Math.sin(t * Math.PI) * 0.45, z = zb + (zs - zb) * t; V2.set(x - ax, y - ay, z - az); const l = V2.length(); QT.setFromUnitVectors(Z, V2.divideScalar(l)); put(K, S.shapes.rope, ax, ay, az, QT, 1, 1, l); ax = x; ay = y; az = z; }
      }
    },
  };
  const prevFrame = lm.frame, prevStep = lm.step; let signT = 0;
  setQuay(() => S); // הפנים של האונייה (r7-cruise): הדלת פתוחה כשהגשרון למטה
  lm.step = function (dt) { if (prevStep) prevStep.call(lm, dt); step(dt); if (S.near && (signT -= dt) <= 0) { signT = 0.25; quayStep(ctx, call); } };
  lm.frame = function (night, t, cam, ...rest) {
    if (prevFrame) prevFrame.call(lm, night, t, cam, ...rest);
    if (!S.hooked) { const P = call('traffic', 'port'); if (P && P.view) { P.view.extra.push(extra); S.hooked = true; } }
    const d = cam ? Math.hypot(cam.x - 910, cam.z - 2210) : 1e9, near = d < 190;
    S.near = d < 420;
    men.group.visible = near; if (near) men.frame(night, t, cam);
  };
  lm.cruise = { quay: Q, flap: FLAP, hall: HALL, info: () => ({ amt: S.amt, down: !!S.down, phase: S.ship ? S.ship.phases[S.ship.ph].kind : null, t: S.ship ? S.ship.t : 0, x: S.ship ? S.ship.x : 0, z: S.ship ? S.ship.z : 0, h: S.ship ? S.ship.h : 0, walkers: F.walkers.filter((a) => !a.hidden).length, people: men.count(), drawn: S.drawn }) };
  return lm;
}
