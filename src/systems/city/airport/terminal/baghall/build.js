// אולם מיון המזוודות — הגאומטריה הקבועה. קוד טהור (בלי document/canvas/ctx), רץ ב-Worker (core/interior_jobs.js · 'terminal.baghall').
// המפה: shared/bag_hall.js. אותו בונה, אותם רהיטים ואותם חומרים כמו הטרמינל (material.js), ולכן אין תוכנית שיידר חדשה.
// buildBagHall() → { B, Gb, signs, colliders, lamps, spots }. terminal/build.js לוקח מכאן את האור (למפה האפויה), את ההתנגשויות ואת
// הנקודות לאנשים כבר בבנייה של הטרמינל; הרשת עצמה נבנית רק כשמתקרבים (bagHallGeo).
import { SURF as S, createSurfBuilder, fixtures, BAGS } from '../material.js';
import { HALLBOX as H, ANNEX as N, RAMP as R, DOORS, LANE, BAYS, BAY_TUG, BELT, TRUNK as T, XRAY, ROLL, INB } from '../../../../../shared/bag_hall.js';

const C = { wall: '#c9cbc6', dado: '#5f6b73', floor: '#8b908f', floor2: '#7f8584', steel: '#a9b0b5', dark: '#2a2e33', frame: '#4f6d86', yellow: '#e2ae22', black: '#1a1c1f', green: '#4f8f63', white: '#e9e9e4', truss: '#7d868d', duct: '#aeb6ba', rubber: '#1f2124' };
export const HUES = ['#c2333a', '#2f7fbf', '#2e9e3e', '#d9a71c', '#7a4f9e', '#d9742b', '#1f8a8a', '#a33f78', '#5b7fb5', '#7f9a2f', '#9a5b34'];   // צבע לכל מפרץ

export function buildBagHall() {
  const B = createSurfBuilder({ y0: 0, f: 1, cap: 98304 }), Gb = createSurfBuilder({ cap: 512 }), F = fixtures(B);
  const { box, bx, flat } = B, signs = [], segs = [], boxes = [], cams = [], lamps = [], spots = [];
  const block = (x0, z0, x1, z1) => boxes.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: Math.abs(x1 - x0) / 2, hd: Math.abs(z1 - z0) / 2, c: 1, s: 0 });
  const tall = (x0, z0, x1, z1, top = 5) => cams.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: Math.abs(x1 - x0) / 2, hd: Math.abs(z1 - z0) / 2, top });
  const seg = (ax, az, x1, z1, t = 0.2) => segs.push([ax, az, x1, z1, t / 2]);
  const sign = (cell, x, y, z, w, h, face, glow = 1, dynamic = false) => signs.push({ cell, x, y, z, w, h, face, glow, dynamic });
  const lamp = (x, z, I = 0.8, r = 7, o = {}) => lamps.push({ x, z, I, r, f: 1, w: 0.4, d: 0.4, h: 4, ...o });
  const ROOM = [H.x0, H.z0, H.x1, R.z1];

  // ================= רצפה, קירות, תקרה =================
  // הרצפה במלבנים שלא חופפים: נתיבי הרכבות (כהה), השביל להולכים (ירוק), והשאר
  const laid = [];
  const floor = (x0, z0, x1, z1, c, k = S.epoxy) => {
    let P = [[x0, z0, x1, z1]];
    for (const h of laid) P = P.flatMap((r) => { const a = Math.max(r[0], h[0]), b = Math.max(r[1], h[1]), c2 = Math.min(r[2], h[2]), d = Math.min(r[3], h[3]); if (a >= c2 || b >= d) return [r]; return [[r[0], r[1], r[2], b], [r[0], d, r[2], r[3]], [r[0], b, a, d], [c2, b, r[2], d]].filter((q) => q[2] - q[0] > 1e-3 && q[3] - q[1] > 1e-3); });
    for (const r of P) flat(r[0], r[1], r[2], r[3], 0, c, k); laid.push([x0, z0, x1, z1]);
  };
  const hatchBand = (x0, z0, x1, z1, al) => { const n = Math.round((al === 'x' ? x1 - x0 : z1 - z0) / 0.5), st = (al === 'x' ? x1 - x0 : z1 - z0) / n; for (let i = 0; i < n; i++) { const c = i % 2 ? C.black : C.yellow; if (al === 'x') floor(x0 + i * st, z0, x0 + (i + 1) * st, z1, c, S.paint); else floor(x0, z0 + i * st, x1, z0 + (i + 1) * st, c, S.paint); } };
  const hw = 1.15, PZ = [17.35, 19.35], PX = [-155.85, -154.15], PC = [-198.9, -196.95];
  hatchBand(DOORS.apron.x - DOORS.apron.w / 2, 50.9, DOORS.apron.x + DOORS.apron.w / 2, 51.5, 'x'); hatchBand(INB.dips[0] - 0.9, INB.zEnd + 0.15, INB.dips[2] + 0.6, INB.zEnd + 0.4, 'x');
  for (const d of INB.dips) floor(d - 0.5, INB.z + 1.9, d + 0.5, INB.zEnd + 0.15, '#050607', S.paint);          // הפתח ברצפה
  // פסי שוליים צהובים של הנתיבים
  const edge = (x0, z0, x1, z1) => floor(x0, z0, x1, z1, C.yellow, S.paint);
  for (const e of [-hw, hw - 0.1]) { edge(LANE.in + e, 3.3, LANE.in + e + 0.1, 50.9); edge(LANE.out + e, 22.2, LANE.out + e + 0.1, 50.9); }
  for (const z of [LANE.back - hw, LANE.back + hw - 0.1]) edge(-201.2, z, -157.3, z + 0.1);
  edge(-202.7, 3.2, BAYS[10].x - 1.2, 3.28);
  // מעברי חצייה: פסים לבנים במקום שבו השביל חוצה נתיב
  for (let i = 0; i < 4; i++) { const z = 20.0 + i * 0.55; floor(-194.9, z, -193.3, z + 0.28, C.white, S.paint); const q = 25.4 + i * 0.55; floor(-194.9, q, -193.3, q + 0.28, C.white, S.paint); }
  // השביל הירוק: מדלת הצ'ק-אין, מתחת למסוע, לאורך חזית המפרצים, ואל דלת הטיילת ואל הרחבה
  floor(PX[0], 2.6, -150.5, 4.2, C.green, S.paint); floor(PX[0], 4.2, PX[1], PZ[1], C.green, S.paint); floor(-194.9, PZ[0], PX[0], PZ[1], C.green, S.paint);
  floor(-194.9, PZ[1], -193.3, 31.6, C.green, S.paint); floor(-194.9, 31.6, -189.8, 33.2, C.green, S.paint); floor(PC[0], 30.6, PC[1], 50.9, C.green, S.paint); floor(PC[0], 29.0, -194.9, 30.6, C.green, S.paint);
  for (const b of BAYS) { floor(b.x - 0.98, 6.0, b.x - 0.9, 17.0, C.white, S.paint); floor(b.x + 0.9, 6.0, b.x + 0.98, 17.0, C.white, S.paint); floor(b.x - 0.9, 16.9, b.x + 0.9, 17.0, HUES[b.k], S.paint); }   // תאי החניה של הרכבות
  floor(H.x0, H.z0, H.x1, H.z1, C.floor); floor(N.x0, N.z0, N.x1, N.z1, C.floor); floor(R.x0, R.z0, R.x1, R.z1 + 0.5, C.floor2);

  // קיר: לוח בלוקים צבוע, פס כהה למטה וקו צהוב; door — פתח [מרכז, רוחב, גובה]
  function wall(ax, az, x1, z1, h, n, door = null) {
    const alongX = Math.abs(x1 - ax) > Math.abs(z1 - az), a = alongX ? ax : az, b = alongX ? x1 : z1, at = alongX ? az : ax;
    const W = (p, q, y0, y1, c, k, d = 0) => { if (q - p < 0.02) return; if (alongX) B.wall(p, at + n[2] * d, q, at + n[2] * d, y0, y1, c, k, n); else B.wall(at + n[0] * d, p, at + n[0] * d, q, y0, y1, c, k, n); };
    const parts = door ? [[a, door[0] - door[1] / 2], [door[0] + door[1] / 2, b]] : [[a, b]];
    for (const [p, q] of parts) { W(p, q, 0, 1.3, C.dado, S.block); W(p, q, 1.3, 1.42, C.yellow, S.paint); W(p, q, 1.42, h, C.wall, S.block); if (q - p > 0.02) { if (alongX) seg(p, at, q, at); else seg(at, p, at, q); } }
    if (door) {
      W(door[0] - door[1] / 2, door[0] + door[1] / 2, door[2], h, C.wall, S.block);
      for (const e of [-1, 1]) { const c = door[0] + e * (door[1] / 2 + 0.06); if (alongX) box(c - 0.08, 0, at - 0.22, c + 0.08, door[2] + 0.12, at + 0.22, C.dark, S.metal); else box(at - 0.22, 0, c - 0.08, at + 0.22, door[2] + 0.12, c + 0.08, C.dark, S.metal); }
      if (alongX) box(door[0] - door[1] / 2, door[2], at - 0.22, door[0] + door[1] / 2, door[2] + 0.12, at + 0.22, C.dark, S.metal, { bot: true }); else box(at - 0.22, door[2], door[0] - door[1] / 2, at + 0.22, door[2] + 0.12, door[0] + door[1] / 2, C.dark, S.metal, { bot: true });
    }
  }
  const D = DOORS;
  wall(H.x0, H.z0, H.x1, H.z0, H.h, [0, 0, 1]); wall(H.x0, H.z0, H.x0, R.z1, H.h, [1, 0, 0]);
  wall(H.x1, H.z0, H.x1, H.z1, H.h, [-1, 0, 0], [D.land.z, D.land.w, D.land.h]);
  wall(N.x1, H.z1, H.x1, H.z1, H.h, [0, 0, -1]); wall(N.x1, N.z0, N.x1, N.z1, H.h, [-1, 0, 0]);
  wall(R.x1, N.z1, N.x1, N.z1, H.h, [0, 0, -1], [D.air.x, D.air.w, D.air.h]); wall(R.x1, N.z1, R.x1, R.z1, R.h, [-1, 0, 0]);
  wall(R.x0, R.z1, R.x1, R.z1, R.h, [0, 0, -1], [D.apron.x, D.apron.w, D.apron.h]);
  flat(H.x0, H.z0, H.x1, H.z1, H.h, '#8f9596', S.plaster, false); flat(N.x0, N.z0, N.x1, N.z1, H.h, '#8f9596', S.plaster, false); flat(R.x0, R.z0, R.x1, R.z1, R.h, '#8f9596', S.plaster, false);
  B.wall(R.x0, N.z1, R.x1, N.z1, R.h, H.h, C.wall, S.block, [0, 0, -1]);

  // קורות פלדה, צינור אוויר, ומנורות תעשייה
  for (let x = -203; x < -151; x += 9.4) {
    box(x - 0.12, H.h - 0.9, H.z0, x + 0.12, H.h - 0.78, H.z1, C.truss, S.metal, { bot: true, skip: 'ns', ao: 0 }); box(x - 0.12, H.h - 0.14, H.z0, x + 0.12, H.h, H.z1, C.truss, S.metal, { bot: true, skip: 'tns', ao: 0 });
    for (let z = H.z0 + 1; z < H.z1 - 1.5; z += 3) { B.beam([x, H.h - 0.84, z], [x, H.h - 0.1, z + 1.5], 0.06, C.truss, S.metal); B.beam([x, H.h - 0.1, z + 1.5], [x, H.h - 0.84, z + 3], 0.06, C.truss, S.metal); }
  }
  box(H.x0 + 3, H.h - 1.75, 15.1, H.x1 - 1, H.h - 1.0, 15.95, C.duct, S.metal, { bot: true, ao: 0 }); for (let x = -204; x < -152; x += 3.2) { box(x - 0.04, H.h - 1.78, 15.06, x + 0.04, H.h - 0.97, 15.99, C.steel, S.metal, { bot: true, ao: 0 }); if (Math.round(x) % 2) box(x + 0.8, H.h - 1.77, 15.3, x + 1.7, H.h - 1.74, 15.75, C.dark, S.rib, { bot: true, ao: 0 }); }
  const light = (x, z, y, al, I = 0.95) => { const a = al === 'x' ? 2.2 : 0.17, b = al === 'x' ? 0.17 : 2.2; box(x - a, y, z - b, x + a, y + 0.12, z + b, C.dark, S.metal, { skip: 'b', ao: 0 }); box(x - a + 0.04, y - 0.02, z - b + 0.04, x + a - 0.04, y, z + b - 0.04, '#f6f4e6', S.glow, { bot: true, skip: 't', ao: 0 }); for (const e of [-0.8, 0.8]) B.beam([x + (al === 'x' ? e * a : 0), y + 0.1, z + (al === 'x' ? 0 : e * b)], [x + (al === 'x' ? e * a : 0), y + 1.1, z + (al === 'x' ? 0 : e * b)], 0.02, C.dark, S.metal); lamp(x, z, I, 9, { w: a * 2, d: b * 2, room: ROOM }); };
  for (let x = -202; x < -151; x += 7.1) { light(x, 11.2, 5.7, 'x'); light(x, 18.9, 5.5, 'x'); }
  for (const x of [-202, -192, -181]) light(x, 28, 5.6, 'x', 0.85); for (const z of [37, 42.5, 48]) light(-202, z, 4.9, 'z', 0.8);
  // עמודים בין האולם לפריקה, עם מגן צהוב
  for (const x of [-196.6, -186.4]) { box(x - 0.2, 0, H.z1 - 0.2, x + 0.2, H.h, H.z1 + 0.2, C.truss, S.metal, { ao: 0.9 }); box(x - 0.26, 0, H.z1 - 0.26, x + 0.26, 1.2, H.z1 + 0.26, C.yellow, S.paint, { ao: 0.9 }); for (const y of [0.3, 0.7]) box(x - 0.265, y, H.z1 - 0.265, x + 0.265, y + 0.2, H.z1 + 0.265, C.black, S.paint, { ao: 0 }); block(x - 0.26, H.z1 - 0.26, x + 0.26, H.z1 + 0.26); tall(x - 0.3, H.z1 - 0.3, x + 0.3, H.z1 + 0.3, 7); }

  // ================= המסועים: מסגרת כחולה, שפות נירוסטה, רגליים. הרצועה עצמה זזה — dyn.js =================
  const W2 = BELT.w / 2;
  // קטע ישר וישר־גובה לאורך x או z
  function run(x0, z0, x1, z1, y, { legs = 2.4, guard = 0.2, to = 0, skipLeg = null } = {}) {
    const ax = Math.abs(x1 - x0) > Math.abs(z1 - z0), a = Math.min(ax ? x0 : z0, ax ? x1 : z1), b = Math.max(ax ? x0 : z0, ax ? x1 : z1), c = ax ? z0 : x0;
    const q = (p0, p1, o0, o1, ya, yb, col, k, o) => (ax ? box(p0, ya, c + o0, p1, yb, c + o1, col, k, o) : box(c + o0, ya, p0, c + o1, yb, p1, col, k, o));
    q(a, b, -W2, W2, y - 0.3, y - 0.05, '#3a4046', S.metal, { bot: true, ao: 0.5 });
    for (const e of [-1, 1]) { const o0 = Math.min(e * W2, e * (W2 + 0.07)), o1 = Math.max(e * W2, e * (W2 + 0.07)); q(a, b, o0, o1, y - 0.34, y + 0.02, C.frame, S.carpaint, { bot: true, ao: 0 }); q(a, b, o0, o1, y + 0.02, y + guard, C.steel, S.metal, { bot: true, ao: 0 }); }
    for (let p = a + Math.min(0.5, legs / 2); p < b; p += legs) { if (skipLeg && skipLeg(p)) continue; for (const e of [-1, 1]) q(p - 0.05, p + 0.05, e * (W2 + 0.02) - 0.05, e * (W2 + 0.02) + 0.05, to, y - 0.3, '#6b7278', S.metal, { ao: to < 0.1 ? 0.5 : 0 }); if (y > 0.7 && to < 0.1) q(p - 0.03, p + 0.03, -W2, W2, 0.28, 0.33, '#6b7278', S.metal, { ao: 0 }); }
  }
  // קטע משופע לאורך z: (z0,y0) → (z1,y1)
  function slope(x, z0, y0, z1, y1, w = BELT.w, g = 0.2, col = C.frame) {
    const h = w / 2;
    for (const e of [-1, 1]) { const X = x + e * (h + 0.035), n = [e, 0, 0]; for (const [xx, nn] of [[X + 0.035 * e, n], [X - 0.035 * e, [-e, 0, 0]]]) { const q = [[xx, y0 - 0.3, z0], [xx, y1 - 0.3, z1], [xx, y1 + g, z1], [xx, y0 + g, z0]]; if ((z1 > z0) === (nn[0] < 0)) B.quad(q[0], q[1], q[2], q[3], nn, col, S.carpaint, { flat: true }); else B.quad(q[1], q[0], q[3], q[2], nn, col, S.carpaint, { flat: true }); } B.beam([X, y0 + g, z0], [X, y1 + g, z1], 0.06, C.steel, S.chrome); }
    const u = [[x - h, y0 - 0.3, z0], [x + h, y0 - 0.3, z0], [x + h, y1 - 0.3, z1], [x - h, y1 - 0.3, z1]]; if (z1 > z0) B.quad(u[0], u[1], u[2], u[3], [0, -1, 0], '#3a4046', S.metal, { flat: true }); else B.quad(u[3], u[2], u[1], u[0], [0, -1, 0], '#3a4046', S.metal, { flat: true });
  }
  // ---- מהקיר, דרך השיקוף, ולמעלה ----
  run(T.x + W2, T.zIn, H.x1, T.zIn, BELT.low, { legs: 1.4 }); run(T.x, T.zUp, T.x, T.zIn + W2 + 0.07, BELT.low, { skipLeg: (p) => p > XRAY.z0 - 0.3 && p < XRAY.z1 + 0.3 });
  slope(T.x, T.zUp, BELT.low, T.zTop, BELT.high); for (const [z, y] of [[13.2, 1.2], [10.6, 1.9], [8, 2.6]]) for (const e of [-1, 1]) box(T.x + e * 0.56 - 0.05, 0, z - 0.05, T.x + e * 0.56 + 0.05, y, z + 0.05, '#6b7278', S.metal, { ao: 0.5 }); block(T.x - 0.62, 7.94, T.x + 0.62, 8.06);
  run(T.x, T.zSort - W2, T.x, T.zTop, BELT.high, { skipLeg: () => true });
  box(H.x1 - 0.12, 0.66, T.zIn - 0.62, H.x1, 2.0, T.zIn + 0.62, C.dark, S.metal); for (let i = 0; i < 6; i++) box(H.x1 - 0.16, BELT.low + 0.04, T.zIn - 0.47 + i * 0.158, H.x1 - 0.13, 1.86, T.zIn - 0.33 + i * 0.158, i % 2 ? '#2b2e32' : C.rubber, S.rubber, { ao: 0 });
  sign('bh-from', H.x1 - 0.02, 2.5, T.zIn, 2.6, 0.55, 'w'); block(T.x - 0.62, 22.0, H.x1, 24.3); block(T.x - 0.58, 10.4, T.x + 0.58, 22.1); tall(T.x - 0.6, 4, T.x + 0.6, 23, 4);
  // ---- מכונת השיקוף, ועמדת המפענח ----
  {
    const x = T.x, a = XRAY.z0, b = XRAY.z1, w = 0.86;
    box(x - w, 0, a, x + w, 0.72, b, '#8f979d', S.metal, { ao: 0.95 }); box(x - w, 1.86, a, x + w, 2.35, b, C.white, S.carpaint, { bot: true }); for (const e of [-1, 1]) box(x + Math.min(e * w, e * 0.55), 0.72, a, x + Math.max(e * w, e * 0.55), 1.86, b, C.white, S.carpaint, { ao: 0 });
    box(x - w - 0.01, 1.95, a + 0.2, x + w + 0.01, 2.1, b - 0.2, '#1f5f96', S.carpaint, { ao: 0 }); box(x - 0.55, 1.0, (a + b) / 2 - 0.06, x + 0.55, 1.86, (a + b) / 2 + 0.06, '#0b0c0d', S.rubber, { ao: 0 });
    for (const z of [a + 0.02, b - 0.02]) for (let i = 0; i < 7; i++) box(x - 0.54 + i * 0.155, 1.06, z - 0.012, x - 0.395 + i * 0.155, 1.86, z + 0.012, i % 2 ? '#26292d' : '#1c1f22', S.rubber, { ao: 0 });
    for (const z of [a + 0.35, b - 0.35]) { B.cyl(x - 0.6, 2.35, z, 0.07, 0.16, '#ffb03a', S.glow, 8); } sign('bh-xray', x - w - 0.015, 1.52, (a + b) / 2, 1.9, 0.56, 'w');
    block(x - w, a, x + w, b); tall(x - w, a, x + w, b, 2.4); lamp(x - 1.3, (a + b) / 2, 0.5, 3.4, { h: 3 });
    F.desk(-151.75, 19.0, 1.7, 0.62, -Math.PI / 2, { h: 0.9, body: '#4a5158', panel: '#59646d', pk: S.metal, glow: null }); for (const z of [18.55, 19.35]) F.monitor(-151.7, 0.9, z, Math.PI / 2, 0.62, 0.4, '#d99a52'); bx(-151.45, 0.9, 19, 0.2, 0.02, 0.5, '#22252a', S.rubber);
    block(-152.1, 18.1, -151.4, 19.9); F.chair(-150.85, 19, -Math.PI / 2, '#33404a', S.fabric); block(-151.4, 18.3, H.x1, 20.3); spots.push({ kind: 'bagwork', role: 'staff', x: -150.85, z: 19, yaw: -Math.PI / 2, tag: 'bh-xray' }); block(-152.5, 20.3, H.x1, 22);
    box(-152.3, 0, 20.5, -150.5, 1.95, 21.1, '#55626c', S.metal); for (let i = 0; i < 3; i++) { box(-152.25 + i * 0.6, 0.08, 20.48, -151.7 + i * 0.6, 1.88, 20.5, '#6c7a85', S.carpaint, { ao: 0 }); }
  }
  // ---- מסוע המיון, גבוה, עם מסילת תחזוקה לאורך הקיר ----
  run(T.end, T.zSort, T.x - W2 - 0.1, T.zSort, BELT.high, { skipLeg: () => true, guard: 0.26 });
  for (let x = T.end + 1; x < T.x; x += 3.8) { box(x - 0.06, BELT.high - 0.34, T.zSort + 0.5, x + 0.06, BELT.high + 1.0, T.zSort + 0.56, C.yellow, S.paint, { ao: 0 }); B.beam([x, BELT.high - 0.34, H.z0 + 0.05], [x, BELT.high - 0.34, T.zSort + 0.5], 0.09, C.truss, S.metal); B.beam([x, H.h - 0.9, T.zSort], [x, BELT.high + 0.3, T.zSort - 0.53], 0.03, C.truss, S.metal); }
  box(T.end, BELT.high - 0.3, H.z0 + 0.06, T.x - 1, BELT.high - 0.24, T.zSort - 0.62, '#6d767c', S.rib, { bot: true, ao: 0 }); for (const y of [0.5, 1.0]) B.beam([T.end, BELT.high + y, T.zSort - 0.7], [T.x - 1, BELT.high + y, T.zSort - 0.7], 0.045, C.yellow, S.paint);
  box(T.end - 0.3, BELT.high - 0.4, T.zSort - 0.62, T.end, BELT.high + 0.55, T.zSort + 0.62, C.yellow, S.carpaint, { bot: true }); sign('bh-sort', -190.2, BELT.high + 1.45, T.zSort + 0.6, 5.2, 0.8, 's'); box(-192.9, BELT.high + 1.0, T.zSort + 0.5, -187.5, BELT.high + 1.9, T.zSort + 0.58, C.black, S.paint, { bot: true, ao: 0 });
  // ---- המגלשות, הגלילים, והשלט של כל מפרץ ----
  for (const b of BAYS) {
    const x = b.chute, hue = HUES[b.k];
    slope(x, T.zSort + 0.5, BELT.high - 0.05, ROLL.z0 - 0.3, BELT.low, 0.9, 0.24, hue);
    { const y0 = BELT.high - 0.05, z0 = T.zSort + 0.5, z1 = ROLL.z0 - 0.3; B.quad([x - 0.45, BELT.low, z1], [x + 0.45, BELT.low, z1], [x + 0.45, y0, z0], [x - 0.45, y0, z0], [0, 0.88, 0.47], '#c4cacd', S.chrome, { flat: true }); }
    box(x - 0.45, 0.72, ROLL.z0 - 0.3, x + 0.45, 0.9, ROLL.z1, '#3a4046', S.metal, { bot: true, ao: 0.6 }); for (let z = ROLL.z0 - 0.2; z < ROLL.z1 - 0.05; z += 0.16) box(x - 0.43, 0.9, z, x + 0.43, 0.965, z + 0.09, C.steel, S.chrome, { skip: 'ew', ao: 0 });
    for (const e of [-1, 1]) { box(x + e * 0.48 - 0.035, 0.68, ROLL.z0 - 0.3, x + e * 0.48 + 0.035, 1.1, ROLL.z1 + 0.05, hue, S.carpaint, { ao: 0 }); for (const z of [9.2, 11.4, 13.4]) box(x + e * 0.46 - 0.04, 0, z - 0.04, x + e * 0.46 + 0.04, 0.7, z + 0.04, '#6b7278', S.metal); }
    box(x - 0.52, 0.68, ROLL.z1, x + 0.52, 1.25, ROLL.z1 + 0.08, hue, S.carpaint, { ao: 0 }); box(x - 0.06, 0, 4.3, x + 0.06, 2.9, 4.42, '#6b7278', S.metal, { ao: 0.5 }); block(x - 0.06, 4.3, x + 0.06, 4.42);
    block(x - 0.52, 6.3, x + 0.52, ROLL.z1 + 0.08); tall(x - 0.55, 4, x + 0.55, 9, 3.6);
    // השלט: לוח חי על שני מוטות, מעל קצה הגלילים
    const sx = b.x + 0.55, y = 3.35; box(sx - 1.66, y - 0.62, 14.1, sx + 1.66, y + 0.62, 14.2, C.black, S.paint, { bot: true, ao: 0 }); box(sx - 1.66, y + 0.62, 14.08, sx + 1.66, y + 0.72, 14.22, hue, S.carpaint, { bot: true, ao: 0 }); for (const e of [-1.4, 1.4]) B.beam([sx + e, y + 0.7, 14.15], [sx + e, H.h - 0.8, 14.15], 0.03, C.truss, S.metal);
    sign('bay-' + b.k, sx, y, 14.215, 3.24, 1.16, 's', 1.2, true);
    // כפתור חירום וקורא ברקוד בקצה
    box(x - 0.1, 1.25, ROLL.z1, x + 0.1, 1.5, ROLL.z1 + 0.1, C.yellow, S.paint, { ao: 0 }); B.cyl(x, 1.5, ROLL.z1 + 0.05, 0.05, 0.05, '#c8282c', S.carpaint, 8, { ao: 0 });
  }

  // ================= עמדת האחראי: מסכים על הקיר המזרחי =================
  {
    const x = H.x1; box(x - 0.14, 1.5, 6.3, x - 0.02, 3.35, 12.1, C.black, S.paint, { bot: true }); sign('bh-board', x - 0.15, 2.42, 9.2, 5.6, 1.7, 'w', 1.25, true); sign('bh-title', x - 0.1, 3.75, 9.2, 4.2, 0.6, 'w');
    F.desk(-150.95, 9.2, 4.6, 0.8, -Math.PI / 2, { h: 0.95, body: '#4a5158', panel: '#3f5c74', pk: S.metal, glow: '#9fd0ff' }); for (const z of [7.7, 9.0, 10.3]) F.monitor(-150.85, 0.95, z, -Math.PI / 2, 0.56, 0.34, z === 9 ? '#6fd08a' : '#7fb4dd'); for (const z of [7.7, 9.0, 10.3]) bx(-151.15, 0.95, z, 0.16, 0.02, 0.42, '#22252a', S.rubber); bx(-151.05, 0.95, 8.3, 0.08, 0.1, 0.08, '#efe7d6', S.tile);
    block(-151.4, 6.85, x, 11.55); lamp(x - 1, 9.2, 0.6, 4, { w: 0.3, d: 5 }); spots.push({ kind: 'bagwork', role: 'staff', x: -151.75, z: 8.4, yaw: Math.PI / 2, tag: 'bh-boss' });
    // ארון חשמל ומטף
    box(x - 0.45, 0, 13.0, x - 0.02, 2.1, 15.4, '#8c969d', S.metal); for (const z of [13.75, 14.6]) { box(x - 0.47, 0.1, z - 0.38, x - 0.45, 2.0, z + 0.38, '#a2abb1', S.carpaint, { ao: 0 }); box(x - 0.475, 1.5, z - 0.1, x - 0.47, 1.66, z + 0.1, '#6fe08a', S.glow, { ao: 0 }); } block(x - 0.47, 13, x, 15.4); sign('bh-volt', x - 0.48, 1.25, 14.18, 0.44, 0.44, 'w');
    extinguisher(x - 0.16, 5.6);
  }
  function extinguisher(x, z) { B.lathe(x, 0.5, z, [[0.09, 0], [0.095, 0.04], [0.095, 0.42], [0.04, 0.5], [0.03, 0.56, '#1a1c1f'], [0, 0.57]], 10, '#c8282c', S.carpaint, { ao: 0 }); }

  // ================= האחסון המוקדם: מדפים לאורך הקיר המערבי =================
  for (const [z0, z1] of [[5.2, 11.6], [13.4, 19.8]]) {
    const x0 = H.x0 + 0.1, x1 = H.x0 + 1.15; for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / 3) for (const x of [x0 + 0.05, x1 - 0.05]) box(x - 0.05, 0, z - 0.05, x + 0.05, 3.3, z + 0.05, '#2f5f8f', S.carpaint, { ao: 0.5 });
    for (let l = 0; l < 3; l++) { const y = 0.35 + l * 1.05; box(x0, y, z0, x1, y + 0.08, z1, '#d9742b', S.carpaint, { bot: true, ao: l ? 0 : 0.6 }); B.quiet(() => { for (let i = 0; i < 8; i++) { const q = (i * 7 + l * 5 + Math.round(z0)) % 10; if (q < 3) continue; F.suitcase((x0 + x1) / 2, y + 0.08, z0 + 0.45 + i * 0.78, Math.PI / 2 + (q - 5) * 0.03, BAGS[(i * 3 + l) % 8], 0.86 + (q % 3) * 0.05, q > 6); } }); }
    block(x0, z0 - 0.05, x1, z1 + 0.05); tall(x0, z0, x1, z1, 3.4);
  }
  box(H.x0 + 0.02, 3.5, 9.6, H.x0 + 0.1, 4.3, 15.4, C.black, S.paint, { bot: true }); sign('bh-store', H.x0 + 0.11, 3.9, 12.5, 5.6, 0.7, 'e');

  // ================= הקיר הדרומי: פינת העובדים =================
  {
    const z = H.z1; for (let i = 0; i < 9; i++) { const x = -173.4 + i * 0.62; box(x, 0, z - 0.55, x + 0.6, 1.95, z - 0.02, i % 2 ? '#3f5c74' : '#4b6a84', S.carpaint); box(x + 0.44, 1.0, z - 0.57, x + 0.48, 1.16, z - 0.55, C.steel, S.chrome, { ao: 0 }); for (let k = 0; k < 3; k++) box(x + 0.15, 1.6 + k * 0.07, z - 0.556, x + 0.42, 1.625 + k * 0.07, z - 0.55, C.dark, S.paint, { ao: 0 }); } block(-173.4, z - 0.57, -167.8, z);
    for (let i = 0; i < 3; i++) box(-167.2, 0.42, z - 0.55 + i * 0.16, -164.0, 0.47, z - 0.42 + i * 0.16, '#9a6c42', S.wood, { bot: true, ao: 0.4 }); for (const x of [-167, -164.2]) box(x - 0.04, 0, z - 0.52, x + 0.04, 0.42, z - 0.08, C.dark, S.metal); block(-167.2, z - 0.55, -164, z);
    F.vending(-163, z - 0.5, Math.PI, { body: '#2f6b9a' }); block(-163.6, z - 1, -162.4, z); B.cyl(-161.7, 0, z - 0.3, 0.16, 1.0, C.white, S.carpaint, 10); B.cyl(-161.7, 1.0, z - 0.3, 0.13, 0.4, '#9fcfe6', S.glass, 10); block(-161.9, z - 0.5, -161.5, z);
    box(-160.9, 1.1, z - 0.06, -157.9, 2.5, z, '#6b4a2e', S.wood, { ao: 0 }); sign('bh-notice', -159.4, 1.8, z - 0.07, 2.8, 1.25, 'n'); extinguisher(-157.2, z - 0.16); box(-173.4, 2.3, z - 0.08, -162.4, 3.1, z, C.black, S.paint, { bot: true, ao: 0 }); sign('bh-safe', -167.9, 2.7, z - 0.09, 10.8, 0.72, 'n');
    // וסטים על ווים
    B.quiet(() => { for (let i = 0; i < 5; i++) bx(-156.6 + i * 0.34, 1.15, z - 0.08, 0.3, 0.55, 0.06, i % 2 ? '#d9e021' : '#e8742a', S.fabric, { ao: 0 }); });
  }

  // ================= פריקת הנחיתות =================
  {
    run(INB.x0, INB.z, INB.x1, INB.z, BELT.low, { legs: 2.2 }); box(INB.x1, 0.6, INB.z - 0.6, INB.x1 + 0.08, 1.3, INB.z + 0.6, C.yellow, S.carpaint);
    INB.dips.forEach((x, i) => {
      slope(x, INB.z + 0.55, BELT.low - 0.1, INB.zEnd, -0.9, BELT.w, 0.2); box(x - 0.62, 0, INB.zEnd - 0.05, x + 0.62, 1.5, INB.zEnd + 0.12, C.dark, S.metal); for (const e of [-1, 1]) box(x + e * 0.6 - 0.04, 0, INB.z + 0.6, x + e * 0.6 + 0.04, 0.95, INB.zEnd, C.dark, S.metal, { ao: 0.5 });
      sign('bh-dip-' + (i + 1), x, 1.12, INB.zEnd - 0.06, 1.0, 0.6, 'n'); block(x - 0.64, INB.z + 0.5, x + 0.64, INB.zEnd + 0.12);
      if (i) { const c = (x + INB.dips[i - 1]) / 2; for (const z of [30.0, 31.6]) B.cyl(c, 0, z, 0.05, 1.0, C.yellow, S.paint, 8); B.beam([c, 0.95, 30.0], [c, 0.95, 31.6], 0.05, C.yellow, S.paint); block(INB.dips[i - 1], INB.z + 0.5, x, INB.zEnd + 0.12); }   // בין הפתחים: מעקה
    });
    block(INB.x0, INB.z - 0.56, INB.x1 + 0.08, INB.z + 0.56); block(INB.dips[2] + 0.5, INB.z - 0.56, N.x1, N.z1);
    box(-187.5, 3.0, N.z1 - 0.1, -177.9, 3.9, N.z1 - 0.02, C.black, S.paint, { bot: true, ao: 0 }); sign('bh-inb', -182.7, 3.45, N.z1 - 0.11, 9.4, 0.8, 'n');
    // גלאי עובדים ליד דלת הטיילת
    for (const e of [-1, 1]) { box(D.air.x + e * 0.78 - 0.09, 0, 32.2, D.air.x + e * 0.78 + 0.09, 2.2, 32.7, C.white, S.carpaint, { ao: 0.8 }); block(D.air.x + e * 0.78 - 0.09, 32.2, D.air.x + e * 0.78 + 0.09, 32.7); } box(D.air.x - 0.87, 2.2, 32.2, D.air.x + 0.87, 2.42, 32.7, C.white, S.carpaint, { bot: true }); box(D.air.x - 0.4, 2.27, 32.18, D.air.x + 0.4, 2.35, 32.2, '#57d27a', S.glow);
    F.desk(-187.4, 32.2, 1.5, 0.6, Math.PI, { h: 1.0, body: '#4a5158', panel: '#3f5c74', pk: S.metal, glow: null }); block(-188.2, 31.85, -186.6, 32.55); spots.push({ kind: 'bagwork', role: 'guard', x: -188.7, z: 32.6, yaw: 0, tag: 'bh-guard' });
    // ערימת משטחים ועגלה ידנית ליד העמוד
    for (let i = 0; i < 5; i++) box(-186.0, i * 0.15, 31.5 - (i % 2) * 0.05, -184.8, i * 0.15 + 0.11, 32.7, '#b58a5a', S.planks, { ao: i ? 0 : 0.8 }); block(-186.0, 31.45, -184.8, 32.7);
  }

  // ================= המסדרון ודלת הרחבה =================
  for (const e of [-1, 1]) { const x = D.apron.x + e * (D.apron.w / 2 + 0.35); B.cyl(x, 0, 50.9, 0.11, 1.15, C.yellow, S.paint, 10); B.cyl(x, 0.5, 50.9, 0.115, 0.2, C.black, S.paint, 10, { ao: 0, open: true }); block(x - 0.11, 50.79, x + 0.11, 51.01); }
  box(D.apron.x - D.apron.w / 2 - 0.1, D.apron.h + 0.1, 51.2, D.apron.x + D.apron.w / 2 + 0.1, D.apron.h + 0.8, 51.78, C.steel, S.metal, { bot: true, ao: 0 }); sign('bh-ramp', R.x1 - 0.02, 2.4, 42, 5.0, 0.8, 'w'); sign('bh-speed', R.x0 + 0.02, 2.5, 42, 1.0, 1.0, 'e'); extinguisher(R.x1 - 0.16, 36.2);
  for (const z of [38, 46]) box(R.x0 + 0.02, 0.3, z - 3, R.x0 + 0.14, 0.5, z + 3, C.yellow, S.rubber, { ao: 0 });
  // העובדים שליד העגלות מצוירים עם הרכבות (ground); כאן — מי שעומד קבוע
  spots.push({ kind: 'bagwork', role: 'staff', x: -193.5, z: 30.0, yaw: 0.6, tag: 'bh-inb' });
  for (const k of [2, 6, 9]) spots.push({ kind: 'bagwork', role: 'staff', x: BAYS[k].x + 1.27, z: 12.2, yaw: Math.PI / 2, tag: 'bh-load-' + k });
  void BAY_TUG; void Gb;
  return { B, signs, colliders: { segs, boxes, cams }, lamps, spots };
}

/** הרשת של האולם בלבד (ה-Worker) */
export function bagHallGeo() {
  const G = buildBagHall();
  return { main: G.B.build().main, signs: G.signs, tris: G.B.tris };
}
