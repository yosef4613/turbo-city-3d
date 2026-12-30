// גשרים: פרופיל הסיפון, הקורה, קירות התמך והעמודים, המעקה, הגשר התלוי (מגדלים, כבלים ראשיים, כבלי תלייה, אורות בלילה),
// גשר האי הארוך, והמסילה המוגבהת עם התחנות.
import { col, mixCol, inRoad, railSpans } from './geo.js';
import { drain } from '../../shared/slice.js';
import { K } from './materials.js';
import { isWater as terrainWater, inRiver, RIVER_LEVEL, SEA_LEVEL } from '../../shared/terrain.js';
import { CURB_H, ROAD_LIFT } from './roads.js';
import { buildRailV2 } from './rail.js';
import { TB, harborDeckReq } from '../../shared/bigbridges.js';

// (סבב 5) פרופיל הסיפון — גשרים גבוהים עם מרווח שיט. לכל "שרשרת" (גשר רטוב + הגישות שלו עד הצומת האמיתי הראשון):
//  · דרישה מעל המים: פני המים + עומק הקורה (0.45 מ' בגדה, מתעבה עד D) + 0.4 מ'; ובתעלת השיט — עוד 'clear' לסוג הגשר.
//  · המעטפת הנמוכה ביותר עם שיפוע ≤ G (6.5%) שמעל הדרישות (max_v[req(v) − G·|u−v|]), ובאזור הגשר גם מעל הקרקע; ואז
//    ממוצע נע ברוחב W = 2·G·R (R = 300 מ') — קשת אנכית פרבולית בכל שבירה (ב-120 קמ"ש: a = v²/R ≈ 3.7 מ'/ש², פחות מ-g).
//  · הקצוות: בגדה — גובה מרכז הצומת; צומת על רמה — הגובה שלה, והמישור ממשיך לתוכו; צומת על מדרון — הסיפון "נכנס"
//    מתחת לקרקע ויוצא ממנה במישיק לשיפוע שלה; צומת על צלע גבעה (שיפוע רוחבי גדול) — "פה מדומה": הקטע שעל הקרקע נשאר
//    כביש רגיל, והסיפון מתחיל איפה שהחתך נעשה שטוח. הנחיתה מסתיימת לפני הפה; אם האורך לא מספיק למרווח המלא, המרווח
//    קטן (חיפוש בינארי) — הגשר הגבוה ביותר שנכנס בלי להזיז צמתים (ראו BRIDGE_REPORT, tests/roads/clearance.mjs).
// deck(q, s) = הגובה הפיזי (מה ש-heightOnRoad מחזיר לרכבים); המשטח המצויר — max(סיפון, קרקע) + ROAD_LIFT (כמו ביבשה).
// clear — מרווח השיט המבוקש מעל המים (מ'); D — עומק הקורה
const TYPE = {
  beam: { D: 1.2, clear: 8, pierStep: 30, ch: 8 }, // גשר קורות על הנהר: תעלה צרה (16 מ') — לסירות
  suspension: { D: 1.2, clear: 13, pierStep: 1e9 },
  long: { D: 2.2, clear: 20, pierStep: 36 },
  golden: { D: 1.4, clear: 24, pierStep: 1e9, G: 0.07, ease: 44 }, // הגשר האדום (r4-island): הסיפון והמעקה כאן; המגדלים, הכבלים והמסבך — city/island/bridge.js
  approach: { D: 1.6, clear: 0, pierStep: 30 },
  quay: { D: 6, clear: 0, pierStep: 1e9 },
  bascule: { D: 1.6, clear: TB.clear, pierStep: 1e9, ch: 44 }, // (r4-bridges) גשר המגדלים הנפתח — העמודים, הקשתות והכנפיים ב-bigbridges/tower
};
const G_STD = 0.065;    // השיפוע המרבי של הסיפון
const R_V = 300;        // רדיוס הקשת האנכית (מ')
const CH_HALF = 12;      // חצי רוחב תעלת השיט (מ') — שם המרווח המלא; הקשת יורדת משני צדיה
const WALL_MAX = 5.5;   // ביבשה: עד גובה כזה מתחת לסיפון — קיר תומך עד הקרקע; מעל — קורה ועמודים
export const BRIDGE_REPORT = []; // מה הושג בכל גשר (לבדיקות ולדיווח)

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
  BRIDGE_REPORT.length = 0; // דוח לכל בנייה של העיר
  const Hs = (x, z) => { const h = H(x, z); return Number.isFinite(h) ? h : 0; };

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
    // השרשרת לפי הסדר: הגישות בצד a (מהקצה החיצוני פנימה), הגשר, הגישות בצד b. dir — האם הקשת נסרקת a→b בכיוון השרשרת
    const ch = [];
    for (const p of (root.chainA || []).slice().reverse()) ch.push({ q: p, dir: p.e.b === p.chainInner ? 1 : -1 });
    ch.push({ q: root, dir: 1 });
    for (const p of root.chainB || []) ch.push({ q: p, dir: p.e.a === p.chainInner ? 1 : -1 });
    let off = 0;
    for (const m of ch) { m.off = off; off += m.q.L; }
    const Lc = off;
    const f = ch[0], l = ch[ch.length - 1];
    const nA = f.dir > 0 ? f.q.e.a : f.q.e.b, nB = l.dir > 0 ? l.q.e.b : l.q.e.a;
    const tA = f.dir > 0 ? f.q.trimA : f.q.trimB, tB = l.dir > 0 ? l.q.trimB : l.q.trimA;
    const s0 = tA, s1 = Lc - tB;
    // גובה הסיפון בפה על מדרון: מתחת לנמוך לרוחב (הקרקע היא המשטח), אבל לא יותר מ-0.45 מ' מתחת לגבוה — אחרת
    // world.raycastGround (שמקבל סיפון עד 0.5 מ' מתחת לקרקע) "קופץ" חצי מטר בצד הגבוה; כשאי אפשר את שניהם — מתחת לנמוך
    // (שיפוע רוחבי קטן, עד 0.6 מ' לרוחב: במרכז — המדרגה בנתיב, בפיזיקה וב-raycastGround, היא לכל היותר רבע מזה)
    const slopeY = (hc, hl, hr) => {
      const mn = Math.min(hc, hl, hr), mx = Math.max(hc, hl, hr);
      if (mx - mn <= 0.6) return hc - Math.min(0.06, (mx - mn) / 4 + 0.01); // מדרגה בנתיב: לרכב בצד הנמוך ~5 ס"מ, ל-raycastGround בצד הגבוה ~25
      return mx - mn <= 0.9 ? Math.max(mn - 0.03, mx - 0.45) : mn - 0.03;
    };
    // הקצה: פה הצומת על הקרקע; על שפת הגדה (מים עד 15 מ') — בגובה מרכז הצומת
    const endOf = (m, n, t, atStart) => {
      const N0 = nodes[n], hN = Hs(N0.x, N0.z);
      const sl = (m.dir > 0) === atStart ? t : m.q.L - t;
      const p = pointAt(m.q.pts, m.q.arcS, sl);
      let bank = terrainWater(p[0], p[1]);
      for (let k = 0; k < 8 && !bank; k++) { const a = (k / 8) * Math.PI * 2; bank = terrainWater(p[0] + Math.cos(a) * 15, p[1] + Math.sin(a) * 15); }
      const rx = -p[3], rz = p[2], w = m.q.hw + sideW(m.q);
      if (bank) return { y: hN, bank, plat: false };
      const hc = Hs(p[0], p[1]), hl = Hs(p[0] - rx * w, p[1] - rz * w), hr = Hs(p[0] + rx * w, p[1] + rz * w);
      // צומת על רמה (הקרקע בתוך הצומת בגובה הגבוה שבפה, ±0.3 מ'): הסיפון נכנס בגובה הזה, ומישור הסיפון ממשיך
      // לתוך הצומת (roads.js); צומת על מדרון: הסיפון "נכנס" מתחת לקרקע (הנמוך לרוחב), והקרקע היא המשטח עד שהוא יוצא ממנה
      const top = Math.max(hc, hl - ROAD_LIFT, hr - ROAD_LIFT);
      let plat = Math.min(hc, hl, hr) > top - 0.7;
      for (let f = 0.25; f <= 1.001 && plat; f += 0.25) {
        const x = p[0] + (N0.x - p[0]) * f, z = p[1] + (N0.z - p[1]) * f;
        for (const o of [-m.q.hw, 0, m.q.hw]) if (Math.abs(Hs(x + rx * o, z + rz * o) - top) > 0.3) plat = false;
      }
      return { y: plat ? top : slopeY(hc, hl, hr), bank, plat };
    };
    let eA = endOf(f, nA, tA, true), eB = endOf(l, nB, tB, false);
    const T = TYPE[root.e.bridgeType] || TYPE.beam;
    const G_MAX = T.G || G_STD;
    // רשת של 1 מ' לאורך השרשרת
    const N = Math.max(8, Math.ceil(Lc)), h = Lc / N;
    const land = new Float64Array(N + 1), cen = new Float64Array(N + 1), ctr = new Float64Array(N + 1), wet = new Uint8Array(N + 1), wl = new Float64Array(N + 1);
    const xc = new Float64Array(N + 1); // השיפוע הרוחבי (הפרש הגובה בין שתי שפות האספלט)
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
      ctr[i] = b;
      cen[i] = wc || wL || wR ? -Infinity : slopeY(b, Hs(Lp[0], Lp[1]), Hs(Rp[0], Rp[1]));
      xc[i] = Math.abs(Hs(p[0] - rx * m.q.hw, p[1] - rz * m.q.hw) - Hs(p[0] + rx * m.q.hw, p[1] + rz * m.q.hw));
      if (!wL) b = Math.max(b, Hs(Lp[0], Lp[1]) - ROAD_LIFT);
      if (!wR) b = Math.max(b, Hs(Rp[0], Rp[1]) - ROAD_LIFT);
      land[i] = b;
    }
    // מרחק מהגדה (על הקו) — לתעלת השיט
    const dS = new Float64Array(N + 1).fill(1e9);
    let last = -1e9;
    for (let i = 0; i <= N; i++) { if (wet[i] < 2) last = i * h; dS[i] = i * h - last; }
    last = 1e9;
    for (let i = N; i >= 0; i--) { if (wet[i] < 2) last = i * h; dS[i] = Math.min(dS[i], last - i * h); }
    let i0 = Math.max(0, Math.round(s0 / h)), i1 = Math.min(N, Math.round(s1 / h));
    const W = 2 * G_MAX * R_V, half = Math.max(1, Math.round(W / 2 / h));
    // ליד פה הצומת החלון מצטמצם (עד hs) — קשת השקע שם קצרה יותר, והסיפון נוחת בדיוק בפה ולא בתוך הצומת
    const hs = Math.max(1, Math.round(10 / h));
    // "פה מדומה": צומת על צלע גבעה (שיפוע רוחבי של יותר מ-0.6 מ' בין שפות האספלט בפה) — סיפון שטוח לרוחב לא נפגש איתו
    // בלי מדרגה. שם הקטע שעל הקרקע נשאר כביש רגיל (deck = null: הקרקע, החתך שלה, הפיזיקה שלה), והסיפון מתחיל במקום
    // הראשון בדרך פנימה שבו השיפוע הרוחבי ≤ 0.3 מ' — לפני האזור שהגשר מתרומם בו
    let gA = -1, gB = N + 1;
    {
      let fw = -1, lw = -1;
      for (let i = 0; i <= N; i++) if (wet[i]) { if (fw < 0) fw = i; lw = i; }
      const vm = (im, dir, e) => {
        if (e.bank || e.plat || fw < 0 || xc[im] <= 0.6) return -1;
        const lim = dir > 0 ? fw - 2 * half - hs : lw + 2 * half + hs;
        for (let i = im; dir > 0 ? i <= lim : i >= lim; i += dir) if (xc[i] <= 0.3 && Number.isFinite(cen[i])) return i;
        return -1;
      };
      const va = vm(i0, 1, eA), vb = vm(i1, -1, eB);
      if (va > i0) { gA = i0 = va; eA = { y: cen[va], bank: false, plat: false, virt: true }; }
      if (vb >= 0 && vb < i1) { gB = i1 = vb; eB = { y: cen[vb], bank: false, plat: false, virt: true }; }
    }
    // ליד פה צומת ביבשה — הנמוך לרוחב הכביש (הסיפון "נכנס" מתחת לקרקע, והמשטח והפיזיקה — max(סיפון, קרקע) — הם הקרקע
    // עצמה, עם השיפוע הרוחבי שלה, כמו לוח הצומת), ובהדרגה עד 50 מ' פנימה — הגבוה מבין שפות הכביש
    const MB = Math.round(50 / h);
    for (const [im, dir, bank] of [[i0, 1, eA.bank || eA.plat], [i1, -1, eB.bank || eB.plat]]) {
      if (bank) continue;
      for (let k2 = -MB; k2 <= MB; k2++) {
        const i = im + dir * k2; if (i < 0 || i > N || !Number.isFinite(cen[i]) || !Number.isFinite(land[i])) continue;
        const w = k2 <= 0 ? 1 : 1 - k2 / MB, sm = w * w * (3 - 2 * w);
        land[i] = land[i] + (cen[i] - land[i]) * sm;
      }
    }
    // תעלת השיט: 24 מ' (בגשר קורות 16) סביב הנקודה הרחוקה ביותר מהגדות (באמצע הנהר / המצר) — שם המרווח המלא; בשאר המים — רק מעל המים
    let ic = -1; for (let i = 0; i <= N; i++) if (wet[i] === 2 && (ic < 0 || dS[i] > dS[ic])) ic = i;
    // (r4-bridges) גשר המגדלים: התעלה במקום הפתח (לא באמצע המים), והסיפון עולה בהדרגה מהגדה הצפונית
    const bas = root.e.bridgeType === 'bascule' ? new Float64Array(N + 1).fill(-Infinity) : null;
    if (bas) {
      const mr = ch.find((c) => c.q === root);
      for (let i = 0; i <= N; i++) { const u = i * h - mr.off; if (u >= 0 && u <= root.L) bas[i] = harborDeckReq(pointAt(root.pts, root.arcS, u)[1]); }
      ic = Math.round((mr.off + Math.abs(TB.zc - root.pts[0][1])) / h);
    }
    const CH = Math.round((T.ch || CH_HALF) / h);
    const crestLoss = (G_MAX * W) / 4;
    // הקרקע בפועל (מה שהסיפון לא יכול להיות מתחתיו): ביבשה — הקרקע; בקצוות שעל שפת הגדה — גובה הצומת
    const floor = (i) => {
      if (i <= i0 && eA.bank) return eA.y;
      if (i >= i1 && eB.bank) return eB.y;
      return Number.isFinite(land[i]) ? land[i] : -Infinity;
    };
    // הפרופיל לגורם מרווח k (0..1):
    //  1. מעטפת (שיפוע ≤ G) סביב הדרישות מעל המים (ובקצה על הגדה — גובה הצומת);
    //  2. באזור המתוכנן (ו-W סביבו) גם הקרקע נכנסת למעטפת — הסיפון לא "צולל" עם מצוק בשיפוע של יותר מ-G;
    //  3. ממוצע נע ברוחב W באזור הזה (קשתות פרבוליות), ומחוצה לו — הקרקע בדיוק כמו קודם.
    const dg = G_MAX * h;
    // ease (r4-island): השיפוע גדל בהדרגה ב-ease המטרים שאחרי הפה — עלייה רכה לגשר, בלי קפיצה גם במהירות
    const dgAt = (i) => (T.ease ? dg * Math.min(1, Math.max(0.1, (Math.min(i - i0, i1 - i) * h) / T.ease)) : dg);
    const env = (a) => { const e = Float64Array.from(a); for (let i = 1; i <= N; i++) e[i] = Math.max(e[i], e[i - 1] - dgAt(i)); for (let i = N - 1; i >= 0; i--) e[i] = Math.max(e[i], e[i + 1] - dgAt(i)); return e; };
    const dilate = (act, r) => { const o = new Uint8Array(N + 1); for (let i = 0, la = -1e9; i <= N; i++) { if (act[i]) la = i; if (i - la <= r) o[i] = 1; } for (let i = N, la = 1e9; i >= 0; i--) { if (act[i]) la = i; if (la - i <= r) o[i] = 1; } return o; };
    let designed = null, lastEnv = null;
    const yA = eA.y, yB = eB.y;
    // קצה ביבשה קרוב למים (עד 60 מ' — מצוק, גדה גבוהה): הסיפון לא יורד מתחת לגובה הפה עד המים (בלי "שקע" בין הצומת לגשר)
    let padA = -1, padB = N + 1;
    for (let i = i0; i <= i1; i++) if (wet[i]) { if ((i - i0) * h <= 60) padA = i; break; }
    for (let i = i1; i >= i0; i--) if (wet[i]) { if ((i1 - i) * h <= 60) padB = i; break; }
    const inside = (i) => i >= i0 && i <= i1;
    const solve = (k) => {
      const req = new Float64Array(N + 1).fill(-Infinity);
      for (let i = i0; i <= i1; i++) {
        if (wet[i]) {
          const c = ic >= 0 && Math.abs(i - ic) <= CH ? k * T.clear : 0;
          // הקורה מתעבה מהגדה (0.45 מ') פנימה (10 ס"מ למטר, עד D) — כמו בציור (bottomAt); ליד הגדה הסיפון יכול להיות נמוך
          const Dq = Math.min(T.D, 0.45 + 0.1 * (wet[i] === 2 ? dS[i] : 0));
          req[i] = wl[i] + Dq + 0.4 + c + (c > 0.5 ? crestLoss : 0) - ROAD_LIFT;
        }
        if (bas && k > 0) req[i] = Math.max(req[i], bas[i]);
        if (T.ease) req[i] = Math.max(req[i], i * h < Lc / 2 ? eA.y : eB.y); // לא יורדים מתחת לגובה הפה (בלי שקע לפני החוף)
        if (eA.bank ? i <= i0 + half : i <= padA) req[i] = Math.max(req[i], eA.y);
        if (eB.bank ? i >= i1 - half : i >= padB) req[i] = Math.max(req[i], eB.y);
      }
      if (eA.bank) req[i0] = Math.max(req[i0], yA);
      if (eB.bank) req[i1] = Math.max(req[i1], yB);
      const E1 = env(req), act = new Uint8Array(N + 1);
      for (let i = i0; i <= i1; i++) if (E1[i] > floor(i) + 0.01) act[i] = 1;
      const zone = dilate(act, 2 * half);
      for (let i = 0; i <= N; i++) if (!inside(i)) zone[i] = 0;
      const req2 = Float64Array.from(req);
      for (let i = 0; i <= N; i++) if (zone[i]) req2[i] = Math.max(req2[i], floor(i));
      // מעבר לפה (בתוך הצומת) — גובה הפה: לוח הצומת שטוח
      const E2 = env(req2), P = new Float64Array(N + 1);
      for (let i = 0; i <= N; i++) P[i] = i < i0 ? (eA.virt && Number.isFinite(cen[i]) ? cen[i] : yA) : i > i1 ? (eB.virt && Number.isFinite(cen[i]) ? cen[i] : yB) : Math.max(E2[i], floor(i));
      const C = new Float64Array(N + 2);
      for (let i = 0; i <= N; i++) C[i + 1] = C[i] + P[i];
      const sumP = (a, b) => { // סכום P[a..b] עם ריפוד בקצוות
        let x = 0;
        if (a < 0) { x += -a * P[0]; a = 0; }
        if (b > N) { x += (b - N) * P[N]; b = N; }
        return x + (b >= a ? C[b + 1] - C[a] : 0);
      };
      const Y = new Float64Array(N + 1);
      for (let i = 0; i <= N; i++) {
        const fl = floor(i);
        if (!zone[i]) { Y[i] = inside(i) && Number.isFinite(fl) ? fl : P[i]; continue; }
        const r = Math.min(half, Math.max(hs, Math.min(i - i0, i1 - i)));
        Y[i] = Math.max(sumP(i - r, i + r) / (2 * r + 1), fl);
      }
      designed = zone; lastEnv = E2;
      return Y;
    };
    // אפשרי = דרישת המרווח לא מגיעה ל-hs המטרים שלפני פה הצומת: שם המעטפת כמו בלי מרווח שיט (k = 0)
    solve(0);
    const base = lastEnv.map((v, i) => (Number.isFinite(floor(i)) ? Math.max(v, floor(i)) : v));
    const okEnds = () => {
      for (let i = Math.max(0, i0); i <= Math.min(N, i0 + hs); i++) if (lastEnv[i] > base[i] + 0.05) return false;
      for (let i = Math.max(0, i1 - hs); i <= Math.min(N, i1); i++) if (lastEnv[i] > base[i] + 0.05) return false;
      return true;
    };
    let lo = 0, hi = 1, Y = solve(1);
    if (!okEnds()) {
      for (let it = 0; it < 12; it++) { const m = (lo + hi) / 2; solve(m); if (okEnds()) lo = m; else hi = m; }
      Y = solve(lo);
    } else lo = 1;
    // בפה הצומת בדיוק — גובה הפה (קרקע, או מרכז הצומת על הגדה): תיקון הדרגתי (smoothstep) ב-12 המ' האחרונים,
    // ומעבר לפה (בתוך הצומת) — אותו גובה
    const blend = Math.round(12 / h);
    for (const [im, tgt, dir] of [[i0, yA, 1], [i1, yB, -1]]) {
      if (im < 0 || im > N || !Number.isFinite(tgt)) continue;
      const d = tgt - Y[im];
      for (let k2 = 0; k2 <= blend; k2++) {
        const i = im + dir * k2; if (i < 0 || i > N) break;
        const w = 1 - k2 / blend; Y[i] += d * w * w * (3 - 2 * w);
      }
      for (let i = im - dir; i >= 0 && i <= N; i -= dir) Y[i] = (im === i0 ? eA : eB).virt && Number.isFinite(cen[i]) ? cen[i] : Y[im];
    }
    // בפה צומת ביבשה: הסיפון יוצא באותו שיפוע כמו הקרקע שבתוך הצומת (מישיק), וחוזר לפרופיל בעקומה של 30 מ' —
    // בלי "שבירה" בפה כשהצומת עצמו על מדרון
    const LB = Math.round(30 / h), m6 = Math.round(6 / h);
    for (const [im, dir, bank] of [[i0, 1, eA.bank || eA.plat], [i1, -1, eB.bank || eB.plat]]) {
      const ib = im - dir * Math.min(m6, dir > 0 ? im : N - im);
      if (bank || Math.abs(im - ib) < 2 || !Number.isFinite(ctr[ib]) || !Number.isFinite(ctr[im])) continue;
      const gT = Math.max(-G_MAX * 1.5, Math.min(G_MAX * 1.5, (ctr[im] - ctr[ib]) / (Math.abs(im - ib) * h))); // שיפוע הקרקע במרכז, לכיוון פנימה
      const gY = (Y[im + dir] - Y[im]) / h;
      const d0 = gT - gY;
      if (Math.abs(d0) < 0.005) continue;
      for (let k2 = 1; k2 <= LB; k2++) {
        const i = im + dir * k2; if (i < 0 || i > N) break;
        const d = k2 * h, t = 1 - d / (LB * h);
        Y[i] += d0 * d * t * t;
      }
    }
    // מה הושג: המרווח המזערי מתחת לקורה בתעלה (נקודות שהאמצע שלהן מעל מים, 40 מ' ויותר מהגדה)
    let clearMin = Infinity, gMax = 0;
    for (let i = 0; i <= N; i++) {
      if (ic >= 0 && Math.abs(i - ic) <= CH && wet[i] === 2) clearMin = Math.min(clearMin, Y[i] + ROAD_LIFT - T.D - wl[i]);
      // השיפוע של מה שתוכנן (הסיפון מעל הקרקע או מעל מים); איפה שהכביש על הקרקע — השיפוע שלה
      if (i >= i0 && i < i1 && (wet[i] || Y[i] > floor(i) + 0.3 || Y[i + 1] > floor(i + 1) + 0.3)) gMax = Math.max(gMax, Math.abs(Y[i + 1] - Y[i]) / h);
    }
    if (!Number.isFinite(clearMin)) for (let i = 0; i <= N; i++) if (wet[i] === 2) clearMin = Math.min(Number.isFinite(clearMin) ? clearMin : Infinity, Y[i] + ROAD_LIFT - T.D - wl[i]);
    let top = 0; for (let i = i0; i <= i1; i++) top = Math.max(top, Y[i]);
    const rec = { dry: false, ch, Lc, N, h, Y, wet, wl, s0, s1, root, k: lo, clear: clearMin, top, gMax, chHalf: CH * h, gA: gA >= 0 ? gA * h : -1, gB: gB <= N ? gB * h : Infinity };
    const repo = { edge: root.e.id, type: root.e.bridgeType, chain: ch.map((c) => c.q.e.id), k: +lo.toFixed(2), want: T.clear, clear: +clearMin.toFixed(1), deck: +top.toFixed(1), grade: +(gMax * 100).toFixed(1) };
    Object.defineProperty(repo, 'rec', { value: Object.assign(rec, { i0, i1, ic, floorA: Array.from({ length: N + 1 }, (_, i) => floor(i)), base }) });
    BRIDGE_REPORT.push(repo);
    for (const m of ch) cache.set(m.q, rec);
    return rec;
  }

  const fn = (q, s) => {
    if (!q.e.bridge) return null;
    const rec = cache.get(q) || build(q);
    if (rec.dry) { const p = pointAt(q.pts, q.arcS, s); return Hs(p[0], p[1]); } // קטע "גשר" בלי מים — כמו כביש רגיל
    const m = rec.ch.find((c) => c.q === q);
    const u = Math.max(0, Math.min(rec.Lc, m.off + (m.dir > 0 ? s : q.L - s)));
    if (rec.gA != null && (u < rec.gA - 1e-3 || u > rec.gB + 1e-3)) return null; // הקטע שלפני "הפה המדומה" — כביש רגיל על הקרקע
    const k = Math.min(rec.N - 1, Math.floor(u / rec.h)), t = u / rec.h - k;
    return rec.Y[k] + (rec.Y[k + 1] - rec.Y[k]) * t;
  };
  fn.info = (q) => cache.get(q) || null;
  // נקודות שהדגימה של הקשת חייבת לכלול (הפה המדומה) — מרחק לאורך הקשת
  fn.breaks = (q) => {
    if (!q.e.bridge) return [];
    if (q.e.bridgeType === 'bascule') { const a = q.pts[0][1]; return [TB.hingeN - TB.pier - a, TB.hingeN - a, TB.hingeS - a, TB.hingeS + TB.pier - a]; } // הפתח והמגדלים
    const rec = cache.get(q) || build(q);
    if (rec.dry || rec.quay || !rec.ch) return [];
    const m = rec.ch.find((c) => c.q === q), out = [];
    for (const u of [rec.gA, rec.gB]) {
      if (!(u >= 0) || !Number.isFinite(u)) continue;
      const sl = m.dir > 0 ? u - m.off : q.L - (u - m.off);
      if (sl > 0.5 && sl < q.L - 0.5) out.push(sl);
    }
    return out;
  };
  return fn;
}

const NULL_GEO = { box() {}, beam() {} };
const rot = (x, z) => [-z, x];
const PAR = [K.PLAIN, 0, 3, 0];

/** המבנה של כל הגשרים (בשכבת walls). מחזיר רשימת אורות (לבדיקות). */
export function buildBridges(net, env) { return drain(buildBridgesSteps(net, env)); }
export function* buildBridgesSteps(net, env) { // (r4-load) yield אחרי כל קשת
  const info = [];
  for (const q of net.E) {
    const S = q.draw || q.samples;
    if (!q.struct || !S || S.length < 2) continue;
    yield;
    const mid = q.e.bridgeType === 'bascule' ? { x: 1010, z: TB.zc - 30 } : S[S.length >> 1]; // (r4-bridges) באריח הנמל השכן
    const g = env.geo(mid.x, mid.z, 'walls');
    const type = q.e.bridgeType || 'beam';
    deckStructure(q, g, env, type);
    // (r4-bridges) גשר המגדלים: המעקה (עמוד כל 6 מ', ~5 אלף משולשים) מצויר רק ליד המצלמה — שכבת הפרטים; ההתנגשות תמיד
    if (type === 'bascule' && env.detail) {
      railing(q, NULL_GEO, env, type);
      const S = q.draw || q.samples, n = 10;
      for (let i = 0; i + 1 < S.length; i += n) { const part = S.slice(i, i + n + 1), m = part[part.length >> 1]; env.detail(m.x, m.z, (dg) => railing({ ...q, draw: part }, dg, { ...env, addCollider() {} }, type)); }
    } else railing(q, g, env, type);
    if (type === 'suspension') info.push(suspension(q, g, env));
    if (type === 'long' || (type === 'beam' && q.e.cls === 'highway')) bridgeLamps(q, g, env, type);
    void info;
  }
  gores(net, env);
  return info;
}

// (r5-story-drives) פתח בין שני מעקות: בצומת שממנו יוצאים שני גשרים המעקות מתחילים במרחק 3–14 מ' זה מזה, וביניהם ירידה ישר למים.
// משאית שלקחה את הפנייה רחב נכנסה לשם וטבעה (g4, ליד 1133,2248). סוגרים בקטע מעקה — רק כשהקו לא חוצה כביש ויש מים מאחוריו
function gores(net, env) {
  const L = env.railEnds || [], used = new Set(), pairs = [];
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j], d = Math.hypot(a.x - b.x, a.z - b.z);
    if (a.e === b.e || (a.bank && b.bank) || d < 3 || d > 14 || Math.abs(a.y - b.y) > 1.6) continue;
    pairs.push([d, a, b]);
  }
  pairs.sort((p, q) => p[0] - q[0]);
  for (const [d, a, b] of pairs) {
    if (used.has(a) || used.has(b)) continue;
    const nx = -(b.z - a.z) / d, nz = (b.x - a.x) / d;
    let road = false, wet = 0;
    for (let k = 1; k < 8 && !road; k++) { const x = a.x + (b.x - a.x) * k / 8, z = a.z + (b.z - a.z) * k / 8, r = env.roadDist(x, z); road = k > 1 && k < 7 && !!r && r.dist < 0.25; /* מטר מהקצה — עוד על השוליים */ for (const s of [-6, 6]) if (terrainWater(x + nx * s, z + nz * s)) wet++; }
    // (r7-roads) גם חציה קצרה של פינת צומת: כל 0.4 מ' (חוץ ממטר בקצוות) — לא על משטח כביש
    const F = env.net && env.net.FP;
    for (let s = 1.2; F && !road && s < d - 1.2; s += 0.4) road = inRoad(F, a.x + ((b.x - a.x) * s) / d, a.z + ((b.z - a.z) * s) / d, a.y + ((b.y - a.y) * s) / d);
    if (road || !wet) continue;
    used.add(a); used.add(b);
    // קצה שני באותה נקודה (קשת קצרה בין שני צמתים) — כבר סגור
    for (const q of L) if (Math.hypot(q.x - a.x, q.z - a.z) < 1.2 || Math.hypot(q.x - b.x, q.z - b.z) < 1.2) used.add(q);
    const g = env.geo((a.x + b.x) / 2, (a.z + b.z) / 2, 'walls'), n = Math.ceil(d / RAIL_PIECE), at = (t) => [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t];
    const guardC = col('#B9BEC2'), postC = col('#8E9499');
    for (let k = 0; k < n; k++) {
      const [x0, y0, z0] = at(k / n), [x1, y1, z1] = at((k + 1) / n), foot = Math.min(y0, env.H(x0, z0));
      g.beam(x0, y0 + 0.75, z0, x1, y1 + 0.75, z1, 0.3, guardC, PAR);
      g.beam(x0, foot - 0.1, z0, x0, y0 + 0.75, z0, 0.12, postC, PAR);
      const top = Math.max(y0, y1) + RAIL_H, lo = Math.min(y0, y1, env.H(x0, z0), env.H(x1, z1));
      env.addCollider({ minX: Math.min(x0, x1) - RAIL_T, maxX: Math.max(x0, x1) + RAIL_T, minZ: Math.min(z0, z1) - RAIL_T, maxZ: Math.max(z0, z1) + RAIL_T, h: top - lo, id: `rail:gore:${a.e}-${b.e}:${k}`, y0: lo - 0.45, y1: top, rail: true, seg: [x0, z0, x1, z1, RAIL_T, 0, 0] }, null);
    }
  }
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
  const concrete = col(type === 'suspension' ? '#E4DED2' : type === 'golden' ? '#C8432A' : '#CFCBC4');
  const under = mixCol(concrete, [0.2, 0.2, 0.2], 0.35);
  const wallC = mixCol(concrete, [0.62, 0.58, 0.52], 0.35);
  for (let i = 0; i + 1 < S.length; i++) {
    const a = S[i], b = S[i + 1];
    if (a.deck == null || b.deck == null || a.gap) continue; // הקטע שעל הקרקע (לפני "הפה המדומה") — כביש רגיל; gap — הכנפיים הנפתחות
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
    if (type === 'suspension' || type === 'long' || type === 'golden') {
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
    if (!p || p.deck == null) continue;
    const y = p.deck + ROAD_LIFT;
    const bt = bottomAt(env, p.x, p.z, y, T.D);
    if (bt.wall) continue;
    const ground = terrainWater(p.x, p.z) ? -3 : env.H(p.x, p.z) - 0.5;
    const top = bt.y;
    if (top - Math.max(ground, 0.3) < 1.2) continue;
    const [rx, rz] = rot(p.tx, p.tz);
    const ang = Math.atan2(p.tz, p.tx);
    const off = Math.max(2.5, q.hw * 0.55);
    // (סבב 5) 8 פאות ובלי מכסה (הראש מוסתר בקורת הראש) — עמודים רבים יותר בגישות הגבוהות, באותו תקציב משולשים
    for (const sd of [-1, 1]) g.cyl(p.x + rx * off * sd, ground, p.z + rz * off * sd, 1.0, 0.85, top - ground, 8, concrete, PAR, { noTop: true });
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
  const steel = col(type === 'beam' ? '#B4B8BB' : type === 'golden' ? '#D24A2E' : '#C3C8CC'), guardC = col('#B9BEC2'), postC = col('#8E9499');
  // מוגבה = הסיפון מעל הקרקע או מעל מים; ברציף — נבדק בנקודת המעקה עצמה (רק בצד המים)
  const up = (p, sd) => {
    if (p.deck == null) return false;
    if (type !== 'quay' || sd == null) return p.deck - env.H(p.x, p.z) > RAIL_MIN || terrainWater(p.x, p.z);
    const x = p.x - p.tz * o * sd, z = p.z + p.tx * o * sd;
    return terrainWater(x, z) || p.deck - env.H(x, z) > RAIL_MIN + 0.2;
  };
  // בקטע שעל הקרקע (deck = null) — מעקה הבטיחות של הכביש המהיר ממשיך על הקרקע, באותו היסט
  const base = (p) => (p.deck != null ? p.deck : env.H(p.x, p.z)) + ROAD_LIFT + (q.sw > 0 ? CURB_H : 0);
  for (let i = 0; i + 1 < S.length; i++) {
    const a = S[i], b = S[i + 1];
    const elev = up(a) || up(b);
    if (a.gap || a.tower) continue; // (r4-bridges) הפתח: המעקה על הכנפיים; בתוך המגדל — קירות השער
    if (!elev && !hwy && type !== 'quay') continue;
    const railAt = (j, sd) => j >= 0 && j + 1 < S.length && (type === 'quay' ? up(S[j], sd) || up(S[j + 1], sd) : up(S[j]) || up(S[j + 1]));
    const [ra0, ra1] = rot(a.tx, a.tz), [rb0, rb1] = rot(b.tx, b.tz);
    for (const sd of [-1, 1]) {
      const el = type === 'quay' ? up(a, sd) || up(b, sd) : elev;
      if (!el && !hwy) continue;
      const Ax = a.x + ra0 * o * sd, Az = a.z + ra1 * o * sd, Bx = b.x + rb0 * o * sd, Bz = b.z + rb1 * o * sd;
      const Ya = base(a), Yb = base(b);
      for (const [s0, s1] of railSpans(env.net && env.net.FP, Ax, Az, Ya, Bx, Bz, Yb)) { // (r7-roads) החלק שחוצה כביש אחר לא נבנה
      const ax = Ax + (Bx - Ax) * s0, az = Az + (Bz - Az) * s0, bx = Ax + (Bx - Ax) * s1, bz = Az + (Bz - Az) * s1, ya = Ya + (Yb - Ya) * s0, yb = Ya + (Yb - Ya) * s1;
      if (hwy) {
        g.beam(ax, ya + 0.75, az, bx, yb + 0.75, bz, 0.3, guardC, PAR);
        g.beam(ax, ya - 0.1, az, ax, ya + 0.75, az, 0.12, postC, PAR);
        if (el) g.beam(ax, ya + RAIL_H + 0.1, az, bx, yb + RAIL_H + 0.1, bz, 0.08, steel, PAR);
      } else {
        g.box(ax, ya, az, 0.12, 0.12, RAIL_H, 0, steel, PAR);
        if (s1 < 1 || i + 2 === S.length || !(up(S[i + 1], sd) || up(S[i + 2], sd))) g.box(bx, yb, bz, 0.12, 0.12, RAIL_H, 0, steel, PAR);
        g.beam(ax, ya + RAIL_H, az, bx, yb + RAIL_H, bz, 0.1, steel, PAR);
        g.beam(ax, ya + RAIL_H * 0.5, az, bx, yb + RAIL_H * 0.5, bz, 0.06, steel, PAR);
      }
      if (!el) continue;
      if (env.railEnds && (i === 0 || i + 2 === S.length)) env.railEnds.push(i === 0 ? { x: ax, z: az, y: ya, e: q.e.id } : { x: bx, z: bz, y: yb, e: q.e.id });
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
          h: y1 - gm, id: `rail:${q.e.id}:${sd}:${i}:${k}${s0 ? ':' + Math.round(s0 * 100) : ''}`, y0: Math.min(d0, d1) - 0.45, y1, rail: true,
          // קו המעקה עצמו (לרכבים — vehicles/railPoly): קצוות, חצי עובי, והאם הקצה פתוח (1) או ממשיך לקטע הבא (0)
          seg: [x0, z0, x1, z1, RAIL_T, k > 0 || (s0 === 0 && railAt(i - 1, sd)) ? 0 : 1, k + 1 < n || (s1 === 1 && railAt(i + 1, sd)) ? 0 : 1],
        }, null);
      }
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
      return { s, x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, tx: a.tx, tz: a.tz, deck: a.deck == null || b.deck == null ? null : a.deck + (b.deck - a.deck) * t };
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

// ---------- המסילה המוגבהת (גרסה 1 — לעולם ישן בלי פרופיל; גרסה 2 ב-city/rail.js) ----------
export const RAIL_DECK = 9;
export function railY(H, x, z) { return Math.max(H(x, z), 0.3) + RAIL_DECK; }

export function buildRail(world, env) {
  const rail = world.rail;
  if (!rail || !Array.isArray(rail.loop) || rail.loop.length < 3) return null;
  // (r3-rail) גרסה 2: פרופיל גובה, עמודים מחוץ לכבישים, קטעים על הקרקע, תחנות אמיתיות — city/rail.js
  if (rail.version === 2 && Array.isArray(rail.y)) return buildRailV2(world, env);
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
