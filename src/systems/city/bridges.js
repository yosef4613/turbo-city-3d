// גשרים: פרופיל הסיפון (עלייה מהגדות), הקורה והעמודים, הגשר התלוי (מגדלים, כבלים ראשיים, כבלי תלייה, אורות בלילה),
// גשר האי הארוך, והמסילה המוגבהת עם התחנות.
import { col, mixCol } from './geo.js';
import { K } from './materials.js';
import { isWater as terrainWater } from '../../shared/terrain.js';
import { CURB_H, ROAD_LIFT } from './roads.js';

const HMAX = { suspension: 8, beam: 7, long: 8 };

// פרופיל הסיפון לכל קשת גשר: y(s). בקצוות — גובה הקרקע, באמצע — עד HMAX מעל הקו בין הקצוות
export function makeDeckFn(world, H) {
  const cache = new Map();
  return (q, s) => {
    if (!q.e.bridge) return null;
    let d = cache.get(q);
    if (!d) {
      const p0 = q.pts[0], p1 = q.pts[q.pts.length - 1];
      const hA = H(p0[0], p0[1]), hB = H(p1[0], p1[1]); // (סבב 5) גובה פיזי — המשטח המצויר ROAD_LIFT מעליו
      // (סבב 4) קטע "גשר" קצר שאין מתחתיו מים (חתיכה של 12 מ' בין צומת לגשר) — בלי גבנון של 7 מ' באמצע הכביש
      let wet = false;
      for (let k = 0; k <= 16 && !wet; k++) { const p = q.pts[Math.round((k / 16) * (q.pts.length - 1))]; const pm = q.pts[Math.min(q.pts.length - 1, Math.round((k / 16) * (q.pts.length - 1)) + 1)]; if (terrainWater((p[0] + pm[0]) / 2, (p[1] + pm[1]) / 2) || terrainWater(p[0], p[1])) wet = true; }
      const hm = wet ? HMAX[q.e.bridgeType] || 8 : 0;
      const ramp = Math.min(0.4, (q.e.bridgeType === 'long' ? 70 : q.e.bridgeType === 'suspension' ? 34 : 44) / Math.max(1, q.L));
      d = { hA, hB, hm, ramp };
      cache.set(q, d);
    }
    const t = Math.max(0, Math.min(1, s / Math.max(1e-6, q.L)));
    const sm = (x) => (x >= 1 ? 1 : x <= 0 ? 0 : x * x * (3 - 2 * x));
    const bump = sm(t / d.ramp) * sm((1 - t) / d.ramp);
    return d.hA + (d.hB - d.hA) * t + d.hm * bump;
  };
}

const rot = (x, z) => [-z, x];

/** המבנה של כל הגשרים (בשכבת walls). מחזיר רשימת אורות (לבדיקות). */
export function buildBridges(net, env) {
  const info = [];
  for (const q of net.E) {
    if (!q.e.bridge || !q.samples || q.samples.length < 2) continue;
    const mid = q.samples[q.samples.length >> 1];
    const g = env.geo(mid.x, mid.z, 'walls');
    const type = q.e.bridgeType || 'beam';
    deckStructure(q, g, env, type);
    railing(q, g, env, type);
    if (type === 'suspension') info.push(suspension(q, g, env));
    if (type === 'long') longBridgeLamps(q, g, env);
  }
  return info;
}

function deckStructure(q, g, env, type) {
  const S = q.samples;
  const edge = q.hw + q.sw + 0.35;
  const depth = type === 'suspension' ? 1.8 : type === 'long' ? 2.4 : 2.2;
  const concrete = col(type === 'suspension' ? '#E4DED2' : '#CFCBC4');
  const under = mixCol(concrete, [0.2, 0.2, 0.2], 0.35);
  const par = [K.PLAIN, 0, 3, 0];
  for (let i = 0; i + 1 < S.length; i++) {
    const a = S[i], b = S[i + 1];
    const [ra0, ra1] = rot(a.tx, a.tz), [rb0, rb1] = rot(b.tx, b.tz);
    const L1 = [a.x - ra0 * edge, a.z - ra1 * edge], R1 = [a.x + ra0 * edge, a.z + ra1 * edge];
    const L2 = [b.x - rb0 * edge, b.z - rb1 * edge], R2 = [b.x + rb0 * edge, b.z + rb1 * edge];
    const ya = a.deck + ROAD_LIFT, yb = b.deck + ROAD_LIFT;
    const topA = ya + CURB_H + 0.05, topB = yb + CURB_H + 0.05;
    // דופנות הקורה (פס שפה מעט בולט)
    g.quadAuto([L2[0], yb - depth, L2[1]], [L1[0], ya - depth, L1[1]], [L1[0], topA, L1[1]], [L2[0], topB, L2[1]], concrete, par);
    g.quadAuto([R1[0], ya - depth, R1[1]], [R2[0], yb - depth, R2[1]], [R2[0], topB, R2[1]], [R1[0], topA, R1[1]], concrete, par);
    // תחתית
    g.quadAuto([L1[0], ya - depth, L1[1]], [L2[0], yb - depth, L2[1]], [R2[0], yb - depth, R2[1]], [R1[0], ya - depth, R1[1]], under, par);
    // ראש הדופן (שפה עליונה) — בין הכביש לשפה
    const iL1 = [a.x - ra0 * (edge - 0.35), a.z - ra1 * (edge - 0.35)], iL2 = [b.x - rb0 * (edge - 0.35), b.z - rb1 * (edge - 0.35)];
    const iR1 = [a.x + ra0 * (edge - 0.35), a.z + ra1 * (edge - 0.35)], iR2 = [b.x + rb0 * (edge - 0.35), b.z + rb1 * (edge - 0.35)];
    topQuad(g, [L1[0], topA, L1[1]], [L2[0], topB, L2[1]], [iL2[0], topB, iL2[1]], [iL1[0], topA, iL1[1]], concrete, par);
    topQuad(g, [iR1[0], topA, iR1[1]], [iR2[0], topB, iR2[1]], [R2[0], topB, R2[1]], [R1[0], topA, R1[1]], concrete, par);
    // פס אור לאורך השפה (גשר תלוי וגשר האי)
    if (type !== 'beam') {
      const lc = col('#FFE3A3');
      g.beam(L1[0] + ra0 * 0.02, ya - 0.35, L1[1] + ra1 * 0.02, L2[0] + rb0 * 0.02, yb - 0.35, L2[1] + rb1 * 0.02, 0.12, lc, [K.LAMP, 0, 3, 0]);
      g.beam(R1[0] - ra0 * 0.02, ya - 0.35, R1[1] - ra1 * 0.02, R2[0] - rb0 * 0.02, yb - 0.35, R2[1] - rb1 * 0.02, 0.12, lc, [K.LAMP, 0, 3, 0]);
    }
  }
  // עמודים: כל ~34 מ' כשהסיפון גבוה מהקרקע
  const step = type === 'long' ? 36 : type === 'suspension' ? 1e9 : 30;
  for (let s = step / 2; s < q.L; s += step) {
    const p = sampleAt(q, s);
    if (!p) continue;
    const gnd = Math.min(env.H(p.x, p.z), 0.3);
    const ground = terrainWater(p.x, p.z) ? -3 : env.H(p.x, p.z) - 0.5;
    const top = p.deck + ROAD_LIFT - depth;
    if (top - Math.max(gnd, ground) < 2.5) continue;
    const [rx, rz] = rot(p.tx, p.tz);
    const ang = Math.atan2(p.tz, p.tx);
    const off = Math.max(2.5, q.hw * 0.55);
    for (const sd of [-1, 1]) g.cyl(p.x + rx * off * sd, ground, p.z + rz * off * sd, 1.0, 0.85, top - ground, 10, concrete, par);
    g.box(p.x, top - 1.3, p.z, 2.4, edge * 2 - 0.6, 1.3, ang, concrete, par);
  }
}

// מעקה (B09): מעקה פלדה נמוך על שפת הסיפון בשני הצדדים, וקופסאות התנגשות לאורכו (collidersNear → vehicles/foot).
// רק היכן שהסיפון מוגבה מעל הקרקע (בקצוות, בגובה הקרקע, אין מעקה — לא חוסם צמתים). קטעים קצרים (≤1.5 מ') —
// הקופסה הצירית של קטע אלכסוני כמעט לא נכנסת לסיפון. כמו בבניינים: y0/y1 מוחלטים, h = y1 − הקרקע; rail:true —
// גם ברשת נפרדת (collidersNear(x, z, r, 'rail')), כדי ש-vehicles יוכל לבדוק רק מעקות גם כשיש לו מצולעי בניינים משלו.
const RAIL_MIN = 0.6, RAIL_H = 1.0, RAIL_PIECE = 1.5, RAIL_T = 0.2;
function railing(q, g, env, type) {
  const S = q.samples;
  const o = q.hw + q.sw + 0.15;
  const steel = col(type === 'beam' ? '#B4B8BB' : '#C3C8CC');
  const par = [K.PLAIN, 0, 3, 0];
  const up = (p) => p.deck - env.H(p.x, p.z) > RAIL_MIN;
  for (let i = 0; i + 1 < S.length; i++) {
    const a = S[i], b = S[i + 1];
    if (!up(a) && !up(b)) continue;
    const [ra0, ra1] = rot(a.tx, a.tz), [rb0, rb1] = rot(b.tx, b.tz);
    for (const sd of [-1, 1]) {
      const ax = a.x + ra0 * o * sd, az = a.z + ra1 * o * sd, bx = b.x + rb0 * o * sd, bz = b.z + rb1 * o * sd;
      const ya = a.deck + ROAD_LIFT + CURB_H, yb = b.deck + ROAD_LIFT + CURB_H;
      // מראה: עמוד בתחילת הקטע, מאחז עליון ופס אמצעי
      g.box(ax, ya, az, 0.12, 0.12, RAIL_H, 0, steel, par);
      if (i + 2 === S.length || !up(S[i + 2])) g.box(bx, yb, bz, 0.12, 0.12, RAIL_H, 0, steel, par);
      g.beam(ax, ya + RAIL_H, az, bx, yb + RAIL_H, bz, 0.1, steel, par);
      g.beam(ax, ya + RAIL_H * 0.5, az, bx, yb + RAIL_H * 0.5, bz, 0.06, steel, par);
      // התנגשות
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / RAIL_PIECE));
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n;
        const x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0, x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1;
        const d0 = a.deck + ROAD_LIFT + (b.deck - a.deck) * t0, d1 = a.deck + ROAD_LIFT + (b.deck - a.deck) * t1;
        const y1 = Math.max(d0, d1) + CURB_H + RAIL_H;
        const gm = env.H((x0 + x1) / 2, (z0 + z1) / 2);
        env.addCollider({
          minX: Math.min(x0, x1) - RAIL_T, maxX: Math.max(x0, x1) + RAIL_T, minZ: Math.min(z0, z1) - RAIL_T, maxZ: Math.max(z0, z1) + RAIL_T,
          h: y1 - gm, id: `rail:${q.e.id}:${sd}:${i}:${k}`, y0: Math.min(d0, d1) - 0.3, y1, rail: true,
        }, null);
      }
    }
  }
}

function topQuad(g, a, b, c, d, colr, par) {
  const ux = b[0] - a[0], uz = b[2] - a[2], wx = c[0] - a[0], wz = c[2] - a[2];
  if (uz * wx - ux * wz >= 0) g.quadAuto(a, b, c, d, colr, par); else g.quadAuto(a, d, c, b, colr, par);
}

function sampleAt(q, s) {
  const S = q.samples;
  if (!S.length) return null;
  if (s <= S[0].s) return S[0];
  for (let i = 0; i + 1 < S.length; i++) {
    if (S[i + 1].s >= s) {
      const a = S[i], b = S[i + 1], t = (s - a.s) / (b.s - a.s || 1);
      return { s, x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, tx: a.tx, tz: a.tz, deck: a.deck + (b.deck - a.deck) * t };
    }
  }
  return S[S.length - 1];
}

// הגשר התלוי: שני מגדלים בגדות, כבל ראשי מעוקל בכל צד, כבלי תלייה כל 5 מ', שרשרת נורות על הכבלים
function suspension(q, g, env) {
  const S = q.samples;
  const s0 = S[0].s, s1 = S[S.length - 1].s;
  // היכן הנהר מתחיל ונגמר לאורך הגשר
  let w0 = null, w1 = null;
  for (let s = s0; s <= s1; s += 2) {
    const p = sampleAt(q, s);
    if (terrainWater(p.x, p.z)) { if (w0 == null) w0 = s; w1 = s; }
  }
  if (w0 == null) { w0 = s0 + (s1 - s0) * 0.25; w1 = s0 + (s1 - s0) * 0.75; }
  const tA = Math.max(s0 + 8, w0 - 3), tB = Math.min(s1 - 8, w1 + 3);
  const white = col('#EFEAE0'), steel = col('#9AA3AA'), lightC = col('#FFE3A3');
  const towerH = 46; // מעל הסיפון
  const off = q.hw + q.sw + 1.0;
  const par = [K.PLAIN, 0, 3, 0];
  const tops = [];
  for (const ts of [tA, tB]) {
    const p = sampleAt(q, ts);
    const [rx, rz] = rot(p.tx, p.tz);
    const ang = Math.atan2(p.tz, p.tx);
    const base = terrainWater(p.x, p.z) ? -2 : env.H(p.x, p.z) - 1;
    const topY = p.deck + towerH;
    const legs = [];
    for (const sd of [-1, 1]) {
      const lx = p.x + rx * (off + 0.6) * sd, lz = p.z + rz * (off + 0.6) * sd;
      // רגל מחודדת מעט (שתי קורות)
      g.box(lx, base, lz, 2.6, 2.2, p.deck - base + towerH * 0.55, ang, white, par);
      g.box(lx - rx * 0.12 * sd, p.deck + towerH * 0.55, lz - rz * 0.12 * sd, 2.1, 1.8, towerH * 0.45, ang, white, par);
      // אור עליון אדום ונורות לאורך הרגל
      g.box(lx, topY, lz, 0.5, 0.5, 0.5, 0, col('#ff3020'), [K.GLOW, 0, 3, 0]);
      for (let y = p.deck + 4; y < topY - 2; y += 6) g.box(lx + p.tx * 1.32, y, lz + p.tz * 1.32, 0.18, 0.5, 0.6, ang, lightC, [K.LAMP, 0, 3, 0]);
      for (let y = p.deck + 4; y < topY - 2; y += 6) g.box(lx - p.tx * 1.32, y, lz - p.tz * 1.32, 0.18, 0.5, 0.6, ang, lightC, [K.LAMP, 0, 3, 0]);
      legs.push([lx, lz]);
    }
    // קורות רוחב: מתחת לסיפון, באמצע ובראש (קשת)
    const span = (off + 0.6) * 2;
    for (const y of [p.deck - 2.2, p.deck + towerH * 0.62, topY - 2.4]) {
      g.box(p.x, y, p.z, 1.8, span, y < p.deck ? 1.6 : 2.0, ang, white, par);
    }
    g.box(p.x, topY - 0.2, p.z, 2.0, span + 2, 0.5, ang, mixCol(white, [1, 1, 1], 0.3), par);
    tops.push({ s: ts, y: topY - 0.6, p });
  }
  // הכבלים הראשיים: עוגן בקצה → ראש מגדל → שקיעה → ראש מגדל → עוגן
  const cableAt = (s) => {
    const [A, B] = tops;
    if (s <= A.s) { const t = (s - s0) / (A.s - s0 || 1); return sampleAt(q, s0).deck + 1.2 + (A.y - sampleAt(q, s0).deck - 1.2) * Math.pow(t, 1.25); }
    if (s >= B.s) { const t = (s1 - s) / (s1 - B.s || 1); return sampleAt(q, s1).deck + 1.2 + (B.y - sampleAt(q, s1).deck - 1.2) * Math.pow(t, 1.25); }
    const t = (s - A.s) / (B.s - A.s || 1);
    const lin = A.y + (B.y - A.y) * t;
    const deck = sampleAt(q, s).deck;
    const sag = lin - (deck + 2.8);
    return lin - sag * 4 * t * (1 - t);
  };
  const lights = [];
  for (const sd of [-1, 1]) {
    let prev = null;
    for (let s = s0; s <= s1 + 0.01; s += 2.5) {
      const p = sampleAt(q, Math.min(s, s1));
      const [rx, rz] = rot(p.tx, p.tz);
      const x = p.x + rx * (off + 0.6) * sd, z = p.z + rz * (off + 0.6) * sd;
      const y = cableAt(Math.min(s, s1));
      if (prev) g.beam(prev[0], prev[1], prev[2], x, y, z, 0.45, steel, par);
      prev = [x, y, z];
      // כבל תלייה
      const k = Math.round((s - s0) / 2.5);
      if (k % 2 === 0 && y - p.deck > 1.6) g.beam(x, p.deck + 0.4, z, x, y, z, 0.07, steel, par);
      // נורות על הכבל
      if (k % 2 === 1) { g.box(x, y + 0.25, z, 0.32, 0.32, 0.32, 0, lightC, [K.LAMP, 0, 3, 0]); lights.push([x, y, z]); }
    }
  }
  return { edge: q.e.id, towers: tops.map((t) => ({ x: t.p.x, z: t.p.z, y: t.y })), lights: lights.length };
}

function longBridgeLamps(q, g, env) {
  // עמודי תאורה לאורך גשר האי (כל 30 מ', לסירוגין)
  void env;
  for (let s = 15, k = 0; s < q.L - 10; s += 30, k++) {
    const p = sampleAt(q, s);
    if (!p) continue;
    const [rx, rz] = rot(p.tx, p.tz);
    const sd = k % 2 ? 1 : -1;
    const off = q.hw + q.sw - 0.1;
    const x = p.x + rx * off * sd, z = p.z + rz * off * sd;
    const y = p.deck + ROAD_LIFT + CURB_H;
    g.cyl(x, y, z, 0.14, 0.1, 9, 6, col('#AEB4BA'), [K.PLAIN, 0, 3, 0]);
    g.beam(x, y + 9, z, x - rx * sd * 1.6, y + 9.1, z - rz * sd * 1.6, 0.14, col('#AEB4BA'), [K.PLAIN, 0, 3, 0]);
    g.box(x - rx * sd * 1.6, y + 8.75, z - rz * sd * 1.6, 0.7, 0.35, 0.22, Math.atan2(rz, rx), col('#FFE3A3'), [K.LAMP, 0, 3, 0]);
  }
}

// ---------- המסילה המוגבהת ----------
export const RAIL_DECK = 9;
export function railY(H, x, z) { return Math.max(H(x, z), 0.3) + RAIL_DECK; }

export function buildRail(world, env) {
  const rail = world.rail;
  if (!rail || !Array.isArray(rail.loop) || rail.loop.length < 3) return null;
  const pts = rail.loop;
  const n = pts.length;
  const concrete = col('#D8D3CA'), dark = col('#6B6F73'), steel = col('#8E9499');
  const par = [K.PLAIN, 0, 3, 0];
  const hw = 3.4;
  const Y = pts.map((p) => railY(env.H, p[0], p[1]));
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const L = Math.hypot(dx, dz) || 1;
    const tx = dx / L, tz = dz / L;
    const [rx, rz] = rot(tx, tz);
    const ya = Y[i], yb = Y[(i + 1) % n];
    const g = env.geo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 'walls');
    const ext = 0.25; // חפיפה קטנה בין קטעים
    const ax = a[0] - tx * ext, az = a[1] - tz * ext, bx = b[0] + tx * ext, bz = b[1] + tz * ext;
    const P = (x, z, o, y) => [x + rx * o, y, z + rz * o];
    // סיפון: תיבה
    const A0 = P(ax, az, -hw, ya), A1 = P(ax, az, hw, ya), B0 = P(bx, bz, -hw, yb), B1 = P(bx, bz, hw, yb);
    topQuad(g, A0, B0, B1, A1, col('#9C978E'), par);
    g.quadAuto(P(bx, bz, -hw, yb - 1.4), P(ax, az, -hw, ya - 1.4), A0, B0, concrete, par);
    g.quadAuto(P(ax, az, hw, ya - 1.4), P(bx, bz, hw, yb - 1.4), B1, A1, concrete, par);
    g.quadAuto(P(ax, az, -hw * 0.7, ya - 1.9), P(bx, bz, -hw * 0.7, yb - 1.9), P(bx, bz, hw * 0.7, yb - 1.9), P(ax, az, hw * 0.7, ya - 1.9), mixCol(concrete, [0, 0, 0], 0.3), par);
    g.quadAuto(P(bx, bz, -hw * 0.7, yb - 1.9), P(ax, az, -hw * 0.7, ya - 1.9), P(ax, az, -hw, ya - 1.4), P(bx, bz, -hw, yb - 1.4), mixCol(concrete, [0, 0, 0], 0.15), par);
    g.quadAuto(P(ax, az, hw * 0.7, ya - 1.9), P(bx, bz, hw * 0.7, yb - 1.9), P(bx, bz, hw, yb - 1.4), P(ax, az, hw, ya - 1.4), mixCol(concrete, [0, 0, 0], 0.15), par);
    // דפנות נמוכות ופסים
    for (const sd of [-1, 1]) {
      const o = (hw - 0.15) * sd;
      g.beam(a[0] + rx * o, ya + 0.45, a[1] + rz * o, b[0] + rx * o, yb + 0.45, b[1] + rz * o, 0.3, concrete, par);
      for (const r of [0.75, -0.75]) {
        const ro = 1.5 * sd + r * 0.5;
        g.beam(a[0] + rx * ro, ya + 0.12, a[1] + rz * ro, b[0] + rx * ro, yb + 0.12, b[1] + rz * ro, 0.1, steel, par);
      }
    }
    // עמודים כל ~28 מ'
    acc += L;
    if (acc >= 28) {
      acc = 0;
      const gnd = terrainWater(a[0], a[1]) ? -3 : env.H(a[0], a[1]) - 0.5;
      g.cyl(a[0], gnd, a[1], 1.0, 0.9, ya - 1.9 - gnd, 10, concrete, par);
      g.box(a[0], ya - 2.6, a[1], 2.2, 5.2, 0.8, Math.atan2(tz, tx), concrete, par);
    }
    void dark;
  }
  // תחנות: רציפים בשני הצדדים וגגון על עמודים
  const stations = [];
  for (const st of rail.stations || []) {
    const i = st.index != null ? st.index : 0;
    const a = pts[(i - 3 + n) % n], b = pts[(i + 3) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const L = Math.hypot(dx, dz) || 1;
    const tx = dx / L, tz = dz / L;
    const [rx, rz] = rot(tx, tz);
    const ang = Math.atan2(tz, tx);
    const y = railY(env.H, st.x, st.z);
    const g = env.geo(st.x, st.z, 'walls');
    for (const sd of [-1, 1]) {
      const cx = st.x + rx * (hw + 2.2) * sd, cz = st.z + rz * (hw + 2.2) * sd;
      g.box(cx, y - 1.4, cz, 70, 4.4, 1.4 + 1.0, ang, col('#D9C7A3'), [K.STONE, 0, 3, 0]);
      g.box(cx, y + 1.0, cz, 70, 4.4, 0.05, ang, col('#BDB6A8'), par);
      // גגון
      for (let k = -30; k <= 30; k += 10) g.cyl(cx + tx * k + rx * 1.4 * sd, y + 1.0, cz + tz * k + rz * 1.4 * sd, 0.15, 0.15, 3.6, 6, col('#C9D3DA'), par);
      g.box(cx, y + 4.6, cz, 66, 5.6, 0.25, ang, col('#F4F1EA'), par, { topCol: col('#E9E4DA') });
      for (let k = -28; k <= 28; k += 8) g.box(cx + tx * k, y + 4.35, cz + tz * k, 2.2, 0.4, 0.15, ang, col('#E8F0FF'), [K.LAMP, 0, 3, 0]);
      // עמודי רציף עד הקרקע
      const gnd = env.H(cx, cz) - 0.5;
      for (let k = -25; k <= 25; k += 25) g.cyl(cx + tx * k, gnd, cz + tz * k, 0.7, 0.7, y - 1.4 - gnd, 8, col('#D8D3CA'), par);
    }
    stations.push({ id: st.id, name: st.name, x: st.x, z: st.z, y, ang });
  }
  return { stations, deckY: (x, z) => railY(env.H, x, z) };
}
