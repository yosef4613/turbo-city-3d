// גשרים: פרופיל הסיפון, הקורה, קירות התמך והעמודים, המעקה, הגשר התלוי (מגדלים, כבלים ראשיים, כבלי תלייה, אורות בלילה),
// גשר האי הארוך, והמסילה המוגבהת עם התחנות.
import { col, mixCol } from './geo.js';
import { K } from './materials.js';
import { isWater as terrainWater, inRiver, RIVER_LEVEL, SEA_LEVEL } from '../../shared/terrain.js';
import { CURB_H, ROAD_LIFT } from './roads.js';

// (סבב 5) פרופיל הסיפון — מחדש. קודם: גבנון של 7–8 מ' מעל קו ישר, בעלייה של 22–34 מ' (שיפוע 23%–31%, ובפסגה תאוצה
// אנכית של כמה g — הרכב "עף"), והקצה בגובה הקרקע בצומת שלפני המדרון. עכשיו, לכל "שרשרת" (גשר רטוב + גישות מוגבהות):
//  · קצה בצומת — גובה הצומת, שיפוע 0; קצה בחיבור חלק — גובה הקרקע בחיבור והשיפוע של הכביש שממשיך (רציף C1).
//  · בסיס: עקומה הרמיטית חלקה בין הקצוות; מעליה "קשת" sin²(πt) בגובה המינימלי שנותן מרווח מעל המים (שגדל מהגדה
//    ועד CLEAR מטרים במרכז), ולא פחות מהקרקע בצדי הסיפון.
//  · השיפוע המרבי ~5% והעקמומיות קטנה (ב-130 קמ"ש — פחות מ-0.5g), בלי שינוי בגדות.
// deck(q, s) = הגובה הפיזי (מה ש-heightOnRoad מחזיר לרכבים); המשטח המצויר — ROAD_LIFT מעליו (כמו ביבשה).
// clear — המרווח מעל המים במרכז; k — כמה הוא גדל לכל מטר מהגדה; D — עומק הקורה
const TYPE = {
  beam: { D: 1.6, clear: 2.6, k: 0.1, pierStep: 30 },
  suspension: { D: 1.5, clear: 3.6, k: 0.1, pierStep: 1e9 },
  long: { D: 1.9, clear: 5.0, k: 0.06, pierStep: 36 },
  approach: { D: 1.6, clear: 0, k: 0.1, pierStep: 30 },
  quay: { D: 6, clear: 0, k: 0, pierStep: 1e9 },
};
const D_MIN = 0.8;      // עומק המבנה הקטן ביותר ליד הגדה (הקורה מתעבה לכיוון המרכז)
const G_MAX = 0.07;     // השיפוע המרבי של הסיפון
const WALL_MAX = 5.5;   // ביבשה: עד גובה כזה מתחת לסיפון — קיר תומך עד הקרקע; מעל — קורה ועמודים

function pointAt(pts, arcS, d) {
  const L = arcS[arcS.length - 1];
  d = Math.max(0, Math.min(L, d));
  let i = 1;
  while (i < arcS.length - 1 && arcS[i] < d) i++;
  const a = pts[i - 1], b = pts[i];
  const seg = arcS[i] - arcS[i - 1] || 1e-6;
  const t = (d - arcS[i - 1]) / seg;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / seg, (b[1] - a[1]) / seg];
}
const sideW = (q) => (q.sw > 0 ? q.sw : 0.6);

export function makeDeckFn(world, H) {
  const nodes = world.roads.nodes, edges = world.roads.edges;
  const byNode = nodes.map(() => []);
  edges.forEach((e) => { byNode[e.a].push(e); if (e.b !== e.a) byNode[e.b].push(e); });
  const cache = new Map();
  const Hs = (x, z) => { const h = H(x, z); return Number.isFinite(h) ? h : 0; };

  // שיפוע הקרקע של הכביש שממשיך אחרי צומת חלק (עלייה למטר, בכיוון החוצה מהגשר)
  function outGrade(n, eId) {
    const o = byNode[n].filter((e) => e.id !== eId);
    if (o.length !== 1) return 0;
    const e = o[0], pts = e.pts && e.pts.length >= 2 ? e.pts : [[nodes[e.a].x, nodes[e.a].z], [nodes[e.b].x, nodes[e.b].z]];
    const P = e.a === n ? pts : pts.slice().reverse();
    const arc = [0]; for (let i = 1; i < P.length; i++) arc.push(arc[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const d = Math.min(14, arc[arc.length - 1]);
    if (d < 2) return 0;
    const p = pointAt(P, arc, d);
    return Math.max(-0.08, Math.min(0.08, (Hs(p[0], p[1]) - Hs(nodes[n].x, nodes[n].z)) / d));
  }

  // רציף: הסיפון = הקרקע בקו האמצע (כמו כביש רגיל), ובקטעים שהאמצע שלהם במים — קו בין נקודות היבשה שמשני הצדדים
  function quay(q) {
    const N = Math.max(2, Math.ceil(q.L));
    const h = q.L / N, Y = new Float32Array(N + 1), ok = new Uint8Array(N + 1);
    // בכל נקודה: הגבוה מבין האמצע ושתי שפות הכביש שביבשה (בטיילת על שפת הנהר — גובה הצד של היבשה, והצד של המים על קיר)
    for (let i = 0; i <= N; i++) {
      const p = pointAt(q.pts, q.arcS, i * h), rx = -p[3], rz = p[2];
      let y = -Infinity;
      for (const o of [0, -q.hw, q.hw]) { const x = p[0] + rx * o, z = p[1] + rz * o; if (!terrainWater(x, z)) y = Math.max(y, Hs(x, z)); }
      if (y > -Infinity) { Y[i] = y; ok[i] = 1; }
    }
    let last = -1;
    for (let i = 0; i <= N; i++) {
      if (!ok[i]) continue;
      if (last < 0) for (let k = 0; k < i; k++) Y[k] = Y[i];
      else for (let k = last + 1; k < i; k++) Y[k] = Y[last] + ((Y[i] - Y[last]) * (k - last)) / (i - last);
      last = i;
    }
    if (last < 0) Y.fill(0.6); else for (let k = last + 1; k <= N; k++) Y[k] = Y[last];
    // בקצוות: גובה אחד לצומת (הגבוה ביבשה בטבעת סביבו) — לכל הרציפים שנפגשים בו אותו גובה, בלי מדרגה ביניהם
    const nodeY = (n) => {
      const N0 = nodes[n], r = q.hw;
      let y = terrainWater(N0.x, N0.z) ? -Infinity : Hs(N0.x, N0.z);
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, x = N0.x + Math.cos(a) * r, z = N0.z + Math.sin(a) * r; if (!terrainWater(x, z)) y = Math.max(y, Hs(x, z)); }
      return y;
    };
    for (const [n, i0, dir] of [[q.e.a, 0, 1], [q.e.b, N, -1]]) {
      const yn = nodeY(n);
      if (!Number.isFinite(yn)) continue;
      const K = Math.min(N, Math.round(8 / h));
      for (let k = 0; k <= K; k++) { const i = i0 + dir * k, w = 1 - k / K, sm = w * w * (3 - 2 * w); Y[i] = Y[i] + (yn - Y[i]) * sm; }
    }
    const rec = { dry: false, ch: [{ q, dir: 1, off: 0 }], Lc: q.L, N, h, Y, quay: true };
    cache.set(q, rec);
    return rec;
  }

  function build(q) {
    if (q.quay) return quay(q);
    const root = q.approachOf || q;
    if (!root.wet) { const rec = { dry: true }; cache.set(q, rec); return rec; }
    // השרשרת לפי הסדר: גישה בקצה a של הגשר, הגשר, גישה בקצה b; dir — האם הקשת נסרקת a→b
    const ch = [];
    const ap = root.approaches || [];
    const apA = ap.find((p) => p.e.a === root.e.a || p.e.b === root.e.a);
    const apB = ap.find((p) => p !== apA && (p.e.a === root.e.b || p.e.b === root.e.b));
    if (apA) ch.push({ q: apA, dir: apA.e.b === root.e.a ? 1 : -1 });
    ch.push({ q: root, dir: 1 });
    if (apB) ch.push({ q: apB, dir: apB.e.a === root.e.b ? 1 : -1 });
    let off = 0;
    for (const m of ch) { m.off = off; off += m.q.L; }
    const Lc = off;
    // הקצוות: הצמתים, החיתוך (trim) והשיפוע
    const f = ch[0], l = ch[ch.length - 1];
    const nA = f.dir > 0 ? f.q.e.a : f.q.e.b, nB = l.dir > 0 ? l.q.e.b : l.q.e.a;
    const tA = f.dir > 0 ? f.q.trimA : f.q.trimB, tB = l.dir > 0 ? l.q.trimB : l.q.trimA;
    const s0 = tA, s1 = Lc - tB;
    // הקצה: בחיבור חלק — גובה הקרקע בצומת ושיפוע הכביש שממשיך (g בכיוון השרשרת). בקצה שהוא צומת — הקרקע בפה הצומת,
    // שטוח (הצומת עצמו נשאר על הקרקע, ראו roads.js); אם פה הצומת על שפת הגדה — גובה הצומת, שטוח
    const endOf = (m, n, t, atStart) => {
      const N0 = nodes[n], hN = Hs(N0.x, N0.z);
      if (t <= 0.01) return { y: hN, g: atStart ? -outGrade(n, m.q.e.id) : outGrade(n, m.q.e.id) };
      const sl = (m.dir > 0) === atStart ? t : m.q.L - t;
      const p = pointAt(m.q.pts, m.q.arcS, sl);
      // פה הצומת על שפת הגדה (מים עד 15 מ' ממנו) — הסיפון בגובה הצומת, שטוח (המישור שלו ממשיך עד מרכז הצומת)
      let bank = terrainWater(p[0], p[1]);
      for (let k = 0; k < 8 && !bank; k++) { const a = (k / 8) * Math.PI * 2; bank = terrainWater(p[0] + Math.cos(a) * 15, p[1] + Math.sin(a) * 15); }
      if (bank) return { y: hN, g: 0 };
      // בפה הצומת — שלושה רבעים משיפוע הקרקע אל מרכז הצומת (עד 6%): פחות "שבירה" בכניסה לצומת, בלי לגרום לשקע לפניו
      const hM = Hs(p[0], p[1]), gr = Math.max(-0.06, Math.min(0.06, (0.75 * (hN - hM)) / Math.max(1, t)));
      return { y: hM, g: atStart ? -gr : gr };
    };
    const eA = endOf(f, nA, tA, true), eB = endOf(l, nB, tB, false);
    const y0 = eA.y, y1 = eB.y, g0 = eA.g, g1 = eB.g;
    const T = TYPE[root.e.bridgeType] || TYPE.beam;
    // רשת של ~1 מ' לאורך השרשרת: מים / יבשה, הקרקע בצדי הסיפון
    const N = Math.max(8, Math.ceil(Lc));
    const h = Lc / N;
    const lb = new Float32Array(N + 1), wet = new Uint8Array(N + 1), wl = new Float32Array(N + 1);
    for (let i = 0; i <= N; i++) {
      const u = i * h;
      let m = ch[0]; for (const c of ch) if (u >= c.off - 1e-6) m = c;
      const sl = m.dir > 0 ? u - m.off : m.q.L - (u - m.off);
      const p = pointAt(m.q.pts, m.q.arcS, sl);
      const rx = -p[3], rz = p[2], hwid = m.q.hw + sideW(m.q);
      const C = [p[0], p[1]], Lp = [p[0] - rx * hwid, p[1] - rz * hwid], Rp = [p[0] + rx * hwid, p[1] + rz * hwid];
      const wc = terrainWater(C[0], C[1]), wL = terrainWater(Lp[0], Lp[1]), wR = terrainWater(Rp[0], Rp[1]);
      wet[i] = wc ? 2 : wL || wR ? 1 : 0;
      wl[i] = inRiver(C[0], C[1]) || inRiver(Lp[0], Lp[1]) || inRiver(Rp[0], Rp[1]) ? RIVER_LEVEL : SEA_LEVEL;
      let b = -Infinity;
      if (!wc) b = Hs(C[0], C[1]);
      if (!wL) b = Math.max(b, Hs(Lp[0], Lp[1]) - ROAD_LIFT);
      if (!wR) b = Math.max(b, Hs(Rp[0], Rp[1]) - ROAD_LIFT);
      lb[i] = b;
    }
    // מרחק מהגדה (לאורך השרשרת) → המרווח הנדרש מעל המים
    const dShore = new Float32Array(N + 1).fill(1e9);
    let last = -1e9;
    for (let i = 0; i <= N; i++) { if (wet[i] < 2) last = i * h; dShore[i] = i * h - last; }
    last = 1e9;
    for (let i = N; i >= 0; i--) { if (wet[i] < 2) last = i * h; dShore[i] = Math.min(dShore[i], last - i * h); }
    for (let i = 0; i <= N; i++) {
      if (!wet[i]) continue;
      const need = wl[i] + D_MIN + Math.min(T.clear, T.k * (wet[i] === 2 ? dShore[i] : 0)) - ROAD_LIFT;
      lb[i] = Math.max(lb[i], need);
    }
    // בסיס הרמיטי + קשת
    const span = Math.max(1, s1 - s0);
    const base = (u) => {
      if (u <= s0) return y0;
      if (u >= s1) return y1;
      const t = (u - s0) / span, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * span * g0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * span * g1;
    };
    // החלון: sin² עד Lr מכל קצה (בגשר קצר — sin²(πt) על כל האורך; בגשר ארוך — עלייה, מישור באמצע וירידה)
    const Lr = Math.min(span / 2, 130);
    const win = (u) => { if (u <= s0 || u >= s1) return 0; const sn = Math.sin((Math.PI / 2) * Math.min(1, Math.min(u - s0, s1 - u) / Lr)); return sn * sn; };
    let A = 0, gb = 0;
    for (let i = 0; i <= N; i++) {
      const u = i * h, w = win(u);
      if (i < N) gb = Math.max(gb, Math.abs(base(u + h) - base(u)) / h);
      if (w < 0.35 || !Number.isFinite(lb[i])) continue;
      A = Math.max(A, (lb[i] - base(u)) / w);
    }
    // תקרה: השיפוע לא עובר את G_MAX (אם המרווח לא מתאפשר — הקורה ליד הגדה דקה יותר, ראו bottomAt)
    A = Math.min(A, Math.max(0, ((G_MAX - gb) * 2 * Lr) / Math.PI));
    const Y = new Float32Array(N + 1);
    for (let i = 0; i <= N; i++) Y[i] = base(i * h) + A * win(i * h);
    const rec = { dry: false, ch, Lc, N, h, Y, wet, wl, s0, s1, A, root };
    for (const m of ch) cache.set(m.q, rec);
    return rec;
  }

  const fn = (q, s) => {
    if (!q.e.bridge) return null;
    const rec = cache.get(q) || build(q);
    if (rec.dry) { const p = pointAt(q.pts, q.arcS, s); return Hs(p[0], p[1]); } // קטע "גשר" בלי מים — כמו כביש רגיל
    const m = rec.ch.find((c) => c.q === q);
    const u = Math.max(0, Math.min(rec.Lc, m.off + (m.dir > 0 ? s : q.L - s)));
    const k = Math.min(rec.N - 1, Math.floor(u / rec.h)), t = u / rec.h - k;
    return rec.Y[k] + (rec.Y[k + 1] - rec.Y[k]) * t;
  };
  fn.info = (q) => cache.get(q) || null;
  return fn;
}

const rot = (x, z) => [-z, x];
const PAR = [K.PLAIN, 0, 3, 0];

/** המבנה של כל הגשרים (בשכבת walls). מחזיר רשימת אורות (לבדיקות). */
export function buildBridges(net, env) {
  const info = [];
  for (const q of net.E) {
    const S = q.draw || q.samples;
    if (!q.struct || !S || S.length < 2) continue;
    const mid = S[S.length >> 1];
    const g = env.geo(mid.x, mid.z, 'walls');
    const type = q.e.bridgeType || 'beam';
    deckStructure(q, g, env, type);
    railing(q, g, env, type);
    if (type === 'suspension') info.push(suspension(q, g, env));
    if (type === 'long' || (type === 'beam' && q.e.cls === 'highway')) bridgeLamps(q, g, env, type);
    void info;
  }
  return info;
}

// גובה תחתית הדופן בנקודה: מעל מים — קורה (מתעבה עד D, לא נוגעת במים); ביבשה קרוב לקרקע — קיר תומך עד הקרקע; גבוה — קורה
function bottomAt(env, x, z, y, D) {
  if (terrainWater(x, z)) {
    const wl = inRiver(x, z) ? RIVER_LEVEL : SEA_LEVEL;
    return { y: y - Math.max(0.45, Math.min(D, y - wl - 0.35)), wall: D > 3 }; // ברציף (D גדול) — קיר עד המים
  }
  const gh = env.H(x, z);
  if (y - gh < WALL_MAX) return { y: Math.min(gh - 0.4, y - 0.45), wall: true };
  return { y: y - D, wall: false };
}

function deckStructure(q, g, env, type) {
  const S = q.draw || q.samples;
  const T = TYPE[type] || TYPE.beam;
  const walk = q.sw > 0 ? CURB_H : 0;
  const edge = q.hw + sideW(q) + 0.3;
  const concrete = col(type === 'suspension' ? '#E4DED2' : '#CFCBC4');
  const under = mixCol(concrete, [0.2, 0.2, 0.2], 0.35);
  const wallC = mixCol(concrete, [0.62, 0.58, 0.52], 0.35);
  for (let i = 0; i + 1 < S.length; i++) {
    const a = S[i], b = S[i + 1];
    const [ra0, ra1] = rot(a.tx, a.tz), [rb0, rb1] = rot(b.tx, b.tz);
    const L1 = [a.x - ra0 * edge, a.z - ra1 * edge], R1 = [a.x + ra0 * edge, a.z + ra1 * edge];
    const L2 = [b.x - rb0 * edge, b.z - rb1 * edge], R2 = [b.x + rb0 * edge, b.z + rb1 * edge];
    const ya = a.deck + ROAD_LIFT, yb = b.deck + ROAD_LIFT;
    const topA = ya + walk + 0.05, topB = yb + walk + 0.05;
    const bl1 = bottomAt(env, L1[0], L1[1], ya, T.D), bl2 = bottomAt(env, L2[0], L2[1], yb, T.D);
    const br1 = bottomAt(env, R1[0], R1[1], ya, T.D), br2 = bottomAt(env, R2[0], R2[1], yb, T.D);
    // דופנות (קורה או קיר תומך)
    g.quadAuto([L2[0], bl2.y, L2[1]], [L1[0], bl1.y, L1[1]], [L1[0], topA, L1[1]], [L2[0], topB, L2[1]], bl1.wall && bl2.wall ? wallC : concrete, PAR);
    g.quadAuto([R1[0], br1.y, R1[1]], [R2[0], br2.y, R2[1]], [R2[0], topB, R2[1]], [R1[0], topA, R1[1]], br1.wall && br2.wall ? wallC : concrete, PAR);
    // תחתית — רק היכן שרואים אותה (לא מתחת לקיר תומך בתוך הקרקע)
    if (!(bl1.wall && bl2.wall && br1.wall && br2.wall)) {
      const da = Math.min(ya - bl1.y, ya - br1.y), db = Math.min(yb - bl2.y, yb - br2.y);
      g.quadAuto([L1[0], ya - da, L1[1]], [L2[0], yb - db, L2[1]], [R2[0], yb - db, R2[1]], [R1[0], ya - da, R1[1]], under, PAR);
    }
    // ראש הדופן (שפה עליונה) — בין המדרכה/רצועת השפה לקצה
    const iL1 = [a.x - ra0 * (edge - 0.3), a.z - ra1 * (edge - 0.3)], iL2 = [b.x - rb0 * (edge - 0.3), b.z - rb1 * (edge - 0.3)];
    const iR1 = [a.x + ra0 * (edge - 0.3), a.z + ra1 * (edge - 0.3)], iR2 = [b.x + rb0 * (edge - 0.3), b.z + rb1 * (edge - 0.3)];
    topQuad(g, [L1[0], topA, L1[1]], [L2[0], topB, L2[1]], [iL2[0], topB, iL2[1]], [iL1[0], topA, iL1[1]], concrete, PAR);
    topQuad(g, [iR1[0], topA, iR1[1]], [iR2[0], topB, iR2[1]], [R2[0], topB, R2[1]], [R1[0], topA, R1[1]], concrete, PAR);
    // פס אור לאורך השפה (הגשר התלוי וגשר האי)
    if (type === 'suspension' || type === 'long') {
      const lc = col('#FFE3A3');
      g.beam(L1[0] + ra0 * 0.02, ya - 0.35, L1[1] + ra1 * 0.02, L2[0] + rb0 * 0.02, yb - 0.35, L2[1] + rb1 * 0.02, 0.12, lc, [K.LAMP, 0, 3, 0]);
      g.beam(R1[0] - ra0 * 0.02, ya - 0.35, R1[1] - ra1 * 0.02, R2[0] - rb0 * 0.02, yb - 0.35, R2[1] - rb1 * 0.02, 0.12, lc, [K.LAMP, 0, 3, 0]);
    }
  }
  // עמודים: היכן שהקורה גבוהה מהמים/מהקרקע (ולא קיר תומך)
  const step = T.pierStep;
  const s0 = S[0].s, s1 = S[S.length - 1].s;
  for (let s = s0 + step / 2; s < s1; s += step) {
    const p = sampleAt(q, s);
    if (!p) continue;
    const y = p.deck + ROAD_LIFT;
    const bt = bottomAt(env, p.x, p.z, y, T.D);
    if (bt.wall) continue;
    const ground = terrainWater(p.x, p.z) ? -3 : env.H(p.x, p.z) - 0.5;
    const top = bt.y;
    if (top - Math.max(ground, 0.3) < 1.2) continue;
    const [rx, rz] = rot(p.tx, p.tz);
    const ang = Math.atan2(p.tz, p.tx);
    const off = Math.max(2.5, q.hw * 0.55);
    for (const sd of [-1, 1]) g.cyl(p.x + rx * off * sd, ground, p.z + rz * off * sd, 1.0, 0.85, top - ground, 10, concrete, PAR);
    g.box(p.x, top - 1.0, p.z, 2.2, edge * 2 - 0.6, 1.0, ang, concrete, PAR);
  }
}

// מעקה (B09) — על הקצה החיצוני של הסיפון בשני הצדדים, עם קופסאות התנגשות (collidersNear → vehicles/foot), רק היכן שהסיפון מוגבה.
// קטעים קצרים (≤1.5 מ'), y0/y1 מוחלטים, h = y1 − הקרקע; rail:true — גם ברשת נפרדת (collidersNear(x, z, r, 'rail')).
// (סבב 5) בכביש המהיר: מעקה הבטיחות של הכביש (קורה ב-0.75 מ', 0.55 מ' מהשפה) ממשיך על כל הגשר בלי הפסקה, ומעליו מאחז
// היכן שהסיפון גבוה; בשדרות — מעקה פלדה על השפה החיצונית של המדרכה, עם עמוד סיום בתחילתו ובסופו.
const RAIL_MIN = 0.6, RAIL_H = 1.0, RAIL_PIECE = 1.5, RAIL_T = 0.2;
function railing(q, g, env, type) {
  const S = q.draw || q.samples;
  const hwy = q.e.cls === 'highway';
  const o = hwy ? q.hw + 0.55 : q.hw + q.sw + 0.12;
  const steel = col(type === 'beam' ? '#B4B8BB' : '#C3C8CC'), guardC = col('#B9BEC2'), postC = col('#8E9499');
  // מוגבה = הסיפון מעל הקרקע או מעל מים; ברציף — נבדק בנקודת המעקה עצמה (רק בצד המים)
  const up = (p, sd) => {
    if (type !== 'quay' || sd == null) return p.deck - env.H(p.x, p.z) > RAIL_MIN || terrainWater(p.x, p.z);
    const x = p.x - p.tz * o * sd, z = p.z + p.tx * o * sd;
    return terrainWater(x, z) || p.deck - env.H(x, z) > RAIL_MIN + 0.2;
  };
  const base = (p) => p.deck + ROAD_LIFT + (q.sw > 0 ? CURB_H : 0);
  for (let i = 0; i + 1 < S.length; i++) {
    const a = S[i], b = S[i + 1];
    const elev = up(a) || up(b);
    if (!elev && !hwy && type !== 'quay') continue;
    const [ra0, ra1] = rot(a.tx, a.tz), [rb0, rb1] = rot(b.tx, b.tz);
    for (const sd of [-1, 1]) {
      const el = type === 'quay' ? up(a, sd) || up(b, sd) : elev;
      if (!el && !hwy) continue;
      const ax = a.x + ra0 * o * sd, az = a.z + ra1 * o * sd, bx = b.x + rb0 * o * sd, bz = b.z + rb1 * o * sd;
      const ya = base(a), yb = base(b);
      if (hwy) {
        g.beam(ax, ya + 0.75, az, bx, yb + 0.75, bz, 0.3, guardC, PAR);
        g.beam(ax, ya - 0.1, az, ax, ya + 0.75, az, 0.12, postC, PAR);
        if (el) g.beam(ax, ya + RAIL_H + 0.1, az, bx, yb + RAIL_H + 0.1, bz, 0.08, steel, PAR);
      } else {
        g.box(ax, ya, az, 0.12, 0.12, RAIL_H, 0, steel, PAR);
        if (i + 2 === S.length || !(up(S[i + 1], sd) || up(S[i + 2], sd))) g.box(bx, yb, bz, 0.12, 0.12, RAIL_H, 0, steel, PAR);
        g.beam(ax, ya + RAIL_H, az, bx, yb + RAIL_H, bz, 0.1, steel, PAR);
        g.beam(ax, ya + RAIL_H * 0.5, az, bx, yb + RAIL_H * 0.5, bz, 0.06, steel, PAR);
      }
      if (!el) continue;
      // התנגשות
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / RAIL_PIECE));
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n;
        const x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0, x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1;
        const d0 = ya + (yb - ya) * t0, d1 = ya + (yb - ya) * t1;
        const y1 = Math.max(d0, d1) + RAIL_H;
        const gm = env.H((x0 + x1) / 2, (z0 + z1) / 2);
        env.addCollider({
          minX: Math.min(x0, x1) - RAIL_T, maxX: Math.max(x0, x1) + RAIL_T, minZ: Math.min(z0, z1) - RAIL_T, maxZ: Math.max(z0, z1) + RAIL_T,
          h: y1 - gm, id: `rail:${q.e.id}:${sd}:${i}:${k}`, y0: Math.min(d0, d1) - 0.45, y1, rail: true,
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
  const S = q.draw || q.samples;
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
  const S = q.draw || q.samples;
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
  const off = q.hw + sideW(q) + 1.0;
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

// עמודי תאורה על הגשר (גשר האי — כל 30 מ'; גשרי הטבעת — כל 40 מ', כמו פנסי הכביש המהיר), לסירוגין, על השפה החיצונית.
// (סבב 5) הפנסים של העולם על קטעי גשר הוסרו (הם עמדו בגובה הקרקע — בתוך הנהר, B08); כאן — בגובה הסיפון.
function bridgeLamps(q, g, env, type) {
  void env;
  const S = q.draw || q.samples;
  const step = type === 'long' ? 30 : 40;
  const s0 = S[0].s, s1 = S[S.length - 1].s;
  const hwy = q.e.cls === 'highway';
  const off = hwy ? q.hw + 0.75 : q.hw + q.sw - 0.1;
  const poleC = col('#AEB4BA'), lampC = col('#FFE3A3');
  for (let s = s0 + step / 2, k = 0; s < s1 - 6; s += step, k++) {
    const p = sampleAt(q, s);
    if (!p) continue;
    const [rx, rz] = rot(p.tx, p.tz);
    const sd = k % 2 ? 1 : -1;
    const x = p.x + rx * off * sd, z = p.z + rz * off * sd;
    const y = p.deck + ROAD_LIFT + (q.sw > 0 ? CURB_H : 0);
    const reach = hwy ? 2.4 : 1.6;
    g.cyl(x, y, z, 0.14, 0.1, 9, 6, poleC, PAR);
    g.beam(x, y + 9, z, x - rx * sd * reach, y + 9.1, z - rz * sd * reach, 0.14, poleC, PAR);
    g.box(x - rx * sd * reach, y + 8.75, z - rz * sd * reach, 0.7, 0.35, 0.22, Math.atan2(rz, rx), lampC, [K.LAMP, 0, 3, 0]);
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
