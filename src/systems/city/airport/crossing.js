// מחסום הרכבת של דרך המטענים: משטח חצייה בין הפסים, קווי עצירה, שתי זרועות, פנסים אדומים מהבהבים, שלטי X ופעמון.
// הסגירה נקבעת ברכבת המשא (shared/crossing.js ← traffic/train.js); כאן רק מציירים. הקבוע — בגאומטריית האריח (env.geo),
// הזרועות והעדשות — ברשת התפאורה המשותפת (env.pull, כמו השרוולים): בלי קריאות ציור. אין קיר — מי שפורץ רק מזיז זרוע.
import * as THREE from 'three';
import { Geo, col } from '../geo.js';
import { K } from '../materials.js';
import { partOf, K_LENS } from '../pull.js';
import { RAIL, railPath } from '../../../shared/rail.js';
import { XING } from '../../../shared/crossing.js';

const ARM = 5.7, POST = 6.3, PX = 5.6, UP = 1.45; // אורך הזרוע · מרחק העמוד מציר הדרך · מרחק הזרוע מהמסילה · זווית פתוחה
const FLAT = [K.PLAIN, 0, 3, 0], MET = [K.METAL, 0, 3, 0];

export function buildCrossing(env, world, ctx) {
  const F = world.rail && world.rail.freight, pull = env.pull;
  if (!F || !pull || !world.airfieldExt) return null;
  const P = railPath(F), n = P.nearest(XING.x, XING.z);
  if (n.d > 3) return null;
  const X = XING.x, Z = XING.z, H = env.H, g = env.geo(X, Z, 'ground');
  const up = (gm, a, b, c, d, color, par) => { const ux = c[0] - a[0], uz = c[2] - a[2], wx = d[0] - b[0], wz = d[2] - b[2]; if (uz * wx - ux * wz >= 0) gm.quadAuto(a, b, c, d, color, par); else gm.quadAuto(a, d, c, b, color, par); }; // תמיד פונה למעלה
  // ---- המשטח: לוחות בין הפסים ומשני צדיהם; על המדרכות — מוגבה אליהן, עם שני פסי פלדה ---- (lat — מהציר של המסילה)
  const q = {}, q2 = {}, at = (p, o, y) => [p.x - p.tz * o, y, p.z + p.tx * o], h2 = RAIL.gauge / 2;
  const strip = (s0, s1, o0, o1, dy, color, par) => { for (let s = s0; s < s1 - 0.01; s += 0.9) { P.at(s, q); P.at(Math.min(s1, s + 0.9), q2); const y = (p, o) => H(p.x - p.tz * o, p.z + p.tx * o) + dy; up(g, at(q, o0, y(q, o0)), at(q2, o0, y(q2, o0)), at(q2, o1, y(q2, o1)), at(q, o1, y(q, o1)), color, par); } };
  const dark = col('#34363a'), pale = col('#8d8a83'), steel = col('#b9bec4'), ROAD = 5.5, SIDE = 8.3;
  for (const [s0, s1, dy] of [[n.s - ROAD, n.s + ROAD, 0.125], [n.s - SIDE, n.s - ROAD, 0.265], [n.s + ROAD, n.s + SIDE, 0.265]]) {
    strip(s0, s1, -h2 + 0.09, h2 - 0.09, dy, dark, FLAT);
    for (const sg of [-1, 1]) { strip(s0, s1, sg < 0 ? -1.6 : h2 + 0.07, sg < 0 ? -h2 - 0.07 : 1.6, dy, pale, FLAT); strip(s0, s1, sg * h2 - 0.05, sg * h2 + 0.05, dy + 0.025, steel, MET); }
    for (const sg of [-1, 1]) strip(s0, s1, sg * h2 - 0.09, sg * h2 + 0.09, dy - 0.012, col('#141517'), FLAT); // חריץ האוגן
  }
  // ---- קווי עצירה (על הנתיב שמגיע: נוסעים בימין), משולשי אזהרה לפניהם ----
  const flat = (x0, x1, z0, z1, color) => g.quadAuto([x0, H(x0, z0) + 0.122, z0], [x0, H(x0, z1) + 0.122, z1], [x1, H(x1, z1) + 0.122, z1], [x1, H(x1, z0) + 0.122, z0], color, [K.MARK, 0, 3, 0]);
  const white = col('#EDEDE6');
  for (const d of [1, -1]) { // d: כיוון הנסיעה (+x / ‎-x). הנתיב: z ‏+d
    const xs = X - d * XING.line;
    flat(Math.min(xs, xs - d * 0.45), Math.max(xs, xs - d * 0.45), Math.min(Z + d * 0.2, Z + d * 5.2), Math.max(Z + d * 0.2, Z + d * 5.2), white);
    for (const k of [0, 1]) for (const w of [-1, 1]) g.beam(xs - d * (3 + k * 1.4), H(xs, Z) + 0.08, Z + d * 2.75 + w * 1.3, xs - d * (4 + k * 1.4), H(xs, Z) + 0.08, Z + d * 2.75, 0.1, white, [K.MARK, 0, 3, 0]);
  }
  // ---- העמודים: מימין לנהג המגיע. עמוד, בסיס, שלט X לכיוון הבאים, ומארז לשתי העדשות ----
  const posts = [1, -1].map((d) => { const x = X - d * PX, z = Z + d * POST, y = H(x, z) + 0.25; return { d, x, y, z }; });
  for (const p of posts) {
    const { d, x, y, z } = p;
    g.box(x, y - 0.15, z, 0.55, 0.55, 0.45, 0, col('#c9c5bb'), FLAT);
    g.cyl(x, y, z, 0.09, 0.08, 3.9, 8, col('#d8dcdf'), MET);
    g.box(x - d * 0.05, y + 2.35, z, 0.16, 1.0, 0.42, 0, col('#17191c'), FLAT);
    for (const s of [-1, 1]) { // שני קרשים מוצלבים: לבן עם קצוות אדומים
      const P3 = (t) => [x - d * (0.12 + (s > 0 ? 0.03 : 0)), y + 3.45 + t * 0.5 * s, z + t * 0.62];
      for (const [t0, t1, c] of [[-1, -0.6, '#c8261e'], [-0.6, 0.6, '#f2f2ee'], [0.6, 1, '#c8261e']]) g.beam(...P3(t0), ...P3(t1), 0.17, col(c), FLAT);
    }
    env.addCollider({ minX: x - 0.22, maxX: x + 0.22, minZ: z - 0.22, maxZ: z + 0.22, h: 3, id: 'xing-post:' + d, y0: y - 0.3, y1: y + 3 });
  }
  // ---- הזרוע (ציר x מקומי) והעדשות (פונות אל ‎-x מקומי) ----
  const part = (fn) => () => { const gm = new Geo(); fn(gm); const geo = gm.build(); const a = partOf(geo); geo.dispose(); return [a]; };
  const kArm = pull.kindOf('xing-arm', part((gm) => {
    for (let i = 0; i < 7; i++) gm.box(0.25 + ((i + 0.5) * (ARM - 0.25)) / 7, -0.06, 0, (ARM - 0.25) / 7, 0.09, 0.13, 0, col(i % 2 ? '#f2f2ee' : '#d22b22'), FLAT, { bottom: true });
    gm.box(-0.35, -0.2, 0, 0.6, 0.2, 0.36, 0, col('#33363a'), FLAT, { bottom: true }); gm.box(0.05, -0.1, 0, 0.5, 0.18, 0.18, 0, col('#d8dcdf'), MET, { bottom: true });
  }));
  const red = col('#ff2318'), kLens = pull.kindOf('xing-lens', part((gm) => {
    for (const [slot, zc] of [[0, -0.23], [1, 0.23]]) {
      const r = 0.17, pt = (k) => [0, Math.sin((k / 10) * Math.PI * 2) * r, zc + Math.cos((k / 10) * Math.PI * 2) * r];
      for (let k = 0; k < 10; k++) gm.tri([0, 0, zc], pt(k), pt(k + 1), [-1, 0, 0], red, [0, 0], [0, 0], [0, 0], [K_LENS, slot, 3, 0]);
    }
  }));
  const M = new THREE.Matrix4(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), Q = new THREE.Quaternion(), Qz = new THREE.Quaternion(), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
  const pose = (a) => M.compose(V.set(a.x - a.d * 0.17, a.y + 1.05, a.z), Q.setFromAxisAngle(AY, (a.d * Math.PI) / 2 + a.broken * 1.2).multiply(Qz.setFromAxisAngle(AZ, a.lift)), ONE).elements;
  for (const p of posts) {
    p.lift = UP; p.broken = 0;
    p.arm = pull.add(kArm, pose(p), null, 3, false);
    p.lens = pull.add(kLens, M.compose(V.set(p.x - p.d * 0.14, p.y + 2.85, p.z), Q.setFromAxisAngle(AY, p.d > 0 ? 0 : Math.PI), ONE).elements, [0, 0, 0], 3, false);
  }
  XING.built = true;
  const S = { arm: 0, t: 0, bell: 0, blink: -1 };
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  function step(dt) {
    const on = XING.closed;
    if (!on && S.arm <= 0 && S.blink < 0) return;
    S.t += dt;
    S.arm = Math.max(0, Math.min(1, S.arm + (on ? dt / 3 : -dt / 2.5)));
    const e = S.arm * S.arm * (3 - 2 * S.arm), lit = on || S.arm > 0, f = lit ? Math.floor(S.t * 2) % 2 : -1;
    // פורצים: רכב השחקן שנוסע דרך זרוע שירדה — הזרוע מוסטת הצידה (בלי נזק), עד שנפתח
    const Pl = api('player'), vid = lit && S.arm > 0.6 && Pl && Pl.vehicle ? Pl.vehicle() : null, v = vid && api('vehicles') ? api('vehicles').get(vid) : null;
    for (const p of posts) {
      if (v && !p.broken && Math.abs(v.speed || 0) > 1.5 && Math.abs(v.x - p.x) < 1.8 && (p.z - v.z) * p.d > -0.8 && (p.z - v.z) * p.d < POST + 0.5) { p.broken = 0.01; const A = api('audio'); if (A && A.play) A.play('crash', { v: 0.35, pos: { x: v.x, y: v.y, z: v.z } }); }
      if (p.broken) p.broken = lit ? Math.min(1, p.broken + dt * 5) : Math.max(0, p.broken - dt * 2);
      p.lift = UP * (1 - e);
      pull.setMatrix(p.arm, pose(p));
    }
    if (f !== S.blink) { S.blink = f; for (const p of posts) pull.setTint(p.lens, f === 0 ? 1 : 0, f === 1 ? 1 : 0, 0); }
    if (on && (S.bell -= dt) <= 0) { S.bell = 0.55; const A = api('audio'); if (A && A.play) A.play('ding', { v: 1.1, rate: 0.85, pos: { x: X, y: H(X, Z) + 3, z: Z } }); }
  }
  return { step, info: () => ({ closed: XING.closed, arm: S.arm, blink: S.blink, broken: posts.map((p) => p.broken), posts: posts.map((p) => [p.x, p.z]) }) };
}
