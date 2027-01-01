// הכבישים: רצועה לכל קשת (חתוכה בצמתים), פוליגון צומת אמיתי עם פינות מעוגלות (בשיטה של streets-gl: חיתוך שולי
// הכבישים השכנים → מרחק החיתוך לכל כביש → פוליגון), כיכרות עם אי מרכזי, מדרכות ואבני שפה, סימוני נתיבים, מעברי חצייה,
// קווי עצירה ומיקומי הרמזורים. הגבהים: הקרקע (heightAt) או סיפון הגשר (bridges.deckY).
import { BAY_L, BAY_W, PARK_END, PARK_IN, STOP_GAP, busStops, parkSide } from '../../shared/parking.js';
import { col, hash1, railSpans } from './geo.js';
import { K } from './materials.js';
import earcut from 'earcut';
import { farFromWater, isWater as terrainWater, onHillBank } from '../../shared/terrain.js';
import { TB } from '../../shared/bigbridges.js';
import { drain } from '../../shared/slice.js';
import { hypot2 } from '../../shared/hypot.js';
import { free } from '../../shared/free.js';

export const ROAD_LIFT = 0.1;     // הכביש מעל הקרקע
export const BANK_W = 0.8;       // רוחב הסוללה שמחברת את גב המדרכה לקרקע (פרברים וגבעות)
export const CURB_H = 0.15;       // גובה המדרכה מעל הכביש

const C = {
  // (r4-gfx-streets) אספלט אמיתי מחזיר ~9–11% מהאור (היה 4% — שחור); המרקם והכתמים — street/shader.js
  asphalt: col('#5A5752'), asphaltHw: col('#5F5C57'), asphaltLane: col('#5E5A54'), asphaltNorth: col('#7E7970'),
  pavers: col('#BDB6A8'), curb: col('#D6D0C3'), back: col('#CFC9BD'), stone: col('#CDBB98'), concrete: col('#B8B3AA'), grass: col('#6F9A4E'),
  dirt: col('#A08A68'), white: col('#EDEDE6', 1.05), yellow: col('#F2C230'), red: col('#C8312B'),
};

// פרמטרים לכל סוג כביש (width מ-classes; sw = רוחב מדרכה)
function profileOf(cls, width, district) {
  const hw = width / 2;
  if (cls === 'highway') return { hw, sw: 0, shoulder: true, surf: K.ASPHALT, color: C.asphaltHw };
  if (cls === 'avenue') return { hw, sw: district === 'downtown' ? 4.6 : 3.6, surf: K.ASPHALT, color: C.asphalt };
  if (cls === 'street') return { hw, sw: district === 'downtown' ? 3.6 : district === 'hills' || district === 'rural' ? 1.6 : 2.6, surf: K.ASPHALT, color: C.asphalt };
  if (cls === 'lane') {
    if (district === 'oldtown' || district === 'island') return { hw, sw: 0, surf: K.STONE, color: C.stone, alley: true };
    return { hw, sw: district === 'rural' || district === 'hills' ? 0 : 1.4, surf: K.ASPHALT, color: C.asphaltLane };
  }
  return { hw, sw: 0, surf: K.DIRT, color: C.dirt };
}

const rot = (x, z) => [-z, x]; // ימין לכיוון הנסיעה (ראו הערה ב-index.js)

function polyLen(pts) {
  let L = 0;
  const s = [0];
  for (let i = 1; i < pts.length; i++) { L += hypot2(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); s.push(L); }
  return { L, s };
}
// נקודה וכיוון במרחק d לאורך הקו
function at(pts, arcS, d) {
  const L = arcS[arcS.length - 1];
  d = Math.max(0, Math.min(L, d));
  let i = 1;
  while (i < arcS.length - 1 && arcS[i] < d) i++;
  const a = pts[i - 1], b = pts[i];
  const seg = arcS[i] - arcS[i - 1] || 1e-6;
  const t = (d - arcS[i - 1]) / seg;
  const tx = (b[0] - a[0]) / seg, tz = (b[1] - a[1]) / seg;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, tx, tz];
}
function intersect(px, pz, dx, dz, qx, qz, ex, ez) {
  const den = dx * ez - dz * ex;
  if (Math.abs(den) < 1e-4) return null;
  const t = ((qx - px) * ez - (qz - pz) * ex) / den;
  const s = ((qx - px) * dz - (qz - pz) * dx) / den;
  return [t, s];
}
function bez(a, c, b, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
  }
  return out;
}

/**
 * מכין את רשת הכבישים: פרופיל לכל קשת, החיתוכים בצמתים, דגימות לאורך כל קשת.
 * env: { H, district(x,z) → id, deckY(edge, s) | null, isWater }
 */
export function prepareRoads(world, env) { return drain(prepareRoadsSteps(world, env)); }
export function* prepareRoadsSteps(world, env) { // (r4-load) yield בלולאות הארוכות
  const R = world.roads;
  const classes = R.classes || {};
  const nodes = R.nodes, edges = R.edges;
  const E = edges.map((e) => {
    const pts = e.pts && e.pts.length >= 2 ? e.pts : [[nodes[e.a].x, nodes[e.a].z], [nodes[e.b].x, nodes[e.b].z]];
    const { L, s } = polyLen(pts);
    const mid = at(pts, s, L / 2);
    const dist = env.district(mid[0], mid[1]);
    const width = (classes[e.cls] && classes[e.cls].width) || 10;
    const pr = profileOf(e.cls, width, dist);
    // (סבב 5) גשר — אותה מדרכה כמו בגישה (בלי צומת "הצרה" בקצה הגשר); בכביש המהיר — רצועת שפה של 0.6 מ' במקום שוליים
    if (e.bridge && e.cls === 'highway') pr.sw = 0;
    if (e.north && pr.surf === K.ASPHALT) pr.color = C.asphaltNorth; // הצפון (r8-north): אספלט ישן ובהיר — לא נבלע בחושך בערב
    if (e.tag === 'racetrack') { pr.sw = 0; pr.race = true; }
    if (e.tag === 'promenade') pr.sw = Math.max(pr.sw, 5);
    return { e, pts, arcS: s, L, dist, ...pr, trimA: 0, trimB: 0, tanA: null, tanB: null, marginA: 0, marginB: 0, xwA: false, xwB: false, samples: null };
  });
  // (סבב 5) גשרים: "רטוב" = יש מים מתחת לקו. גישה מוגבהת = קשת קצרה (≤ 60 מ') בהמשך גשר רטוב, באותו סוג כביש, דרך צומת של
  // 2 זרועות, שהשטח בה תלול (> 6%, למשל צוק בגדה או עלייה לאי) — הסיפון ממשיך מעליה בשיפוע מתון (קיר תומך), במקום צלילה עם המדרון אל הגשר.
  // הגישה מקבלת עותק של הקשת עם bridge:true (רק בתוך city — כך heightOnRoad מכסה אותה); הנתונים של העולם לא משתנים.
  {
    const H0 = (x, z) => { const h = env.H(x, z); return Number.isFinite(h) ? h : 0; };
    const byNode = nodes.map(() => []);
    E.forEach((q) => { byNode[q.e.a].push(q); if (q.e.b !== q.e.a) byNode[q.e.b].push(q); });
    for (const q of E) {
      if (!q.e.bridge) continue;
      q.wet = false;
      for (let k = 0; k <= 32 && !q.wet; k++) { const p = at(q.pts, q.arcS, (q.L * k) / 32); if (terrainWater(p[0], p[1])) q.wet = true; }
    }
    for (const q of E) {
      if (!q.wet) continue;
      // (סבב 5, גשרים גבוהים) הגישות: כל ההמשך של אותו כביש דרך צמתים של 2 זרועות בלי רמזור, עד הצומת האמיתי הראשון
      // (או 420 מ') — הסיפון עולה עליהן בשיפוע ≤ 6.5% (על סוללה/עמודים), ונוחת על הקרקע לפני הצומת. chainA/chainB — לפי הסדר
      // מהגשר החוצה; chainInner — הצומת שבצד הגשר.
      for (const [n0, key] of [[q.e.a, 'chainA'], [q.e.b, 'chainB']]) {
        const list = (q[key] = []);
        let n = n0, cur = q, tot = 0;
        for (let hop = 0; hop < 8; hop++) {
          const arms = byNode[n];
          if (arms.length !== 2 || nodes[n].signal || nodes[n].kind === 'roundabout') break; // (כיכר — הסיפון נוחת לפניה: הגשר האדום, r4-island)
          const p = arms[0] === cur ? arms[1] : arms[0];
          if (!p || p === q || (p.e.bridge && p.wet) || p.e.cls !== q.e.cls || p.race || p.approachOf) break;
          if (tot + p.L > 420) break;
          tot += p.L;
          p.e = { ...p.e, bridge: true, bridgeType: 'approach' };
          p.approachOf = q; p.sw = q.sw; p.chainInner = n;
          list.push(p);
          (q.approaches || (q.approaches = [])).push(p);
          cur = p; n = p.e.a === n ? p.e.b : p.e.a;
        }
      }
    }
    // (סבב 5) רציף: כביש רגיל שהטביעה שלו (עד שפת המדרכה) נוגעת במים — בגובה המים יש "צוק" ב-heightAt (1–1.8 מ'), והכביש
    // והרכב צללו לתוכו (הטיילת לאורך הנהר, רחובות המרינה). כמו גישה: עותק עם bridge:true ו-bridgeType 'quay' — הסיפון בגובה
    // היבשה (bridges.js), קיר רציף עד המים ומעקה בצד המים. הנתונים של העולם לא משתנים.
    for (const q of E) {
      yield;
      if (q.e.bridge || q.race || q.L < 4) continue;
      const half = q.hw + Math.max(q.sw, 0.6);
      let wetPts = 0;
      for (let d = 0; d <= q.L && wetPts < 2; d += 2) {
        const p = at(q.pts, q.arcS, d), rx = -p[3], rz = p[2];
        for (const o of [0, -half, half]) if (terrainWater(p[0] + rx * o, p[1] + rz * o)) wetPts++;
      }
      if (wetPts < 2) continue;
      q.e = { ...q.e, bridge: true, bridgeType: 'quay' };
      q.quay = true;
    }
    for (const q of E) q.struct = !!(q.e.bridge && (q.wet || q.approachOf || q.quay)); // מבנה (קורה/קירות/מעקה) — לא קטע "גשר" יבש
  }
  // סבב 4: שני קצוות מתים באותה נקודה (לולאה שלא נסגרה בגרף — מסלול המירוצים ועוד) → צומת אחד בבנייה
  const deg = nodes.map(() => 0);
  for (const e of edges) { deg[e.a]++; deg[e.b]++; }
  const alias = nodes.map((n, i) => i);
  const ends = [];
  nodes.forEach((n, i) => {
    if (deg[i] !== 1) return;
    const twin = ends.find((k) => Math.hypot(nodes[k].x - n.x, nodes[k].z - n.z) < 1);
    if (twin != null) alias[i] = twin; else ends.push(i);
  });
  // הקשרים בכל צומת
  const inc = nodes.map(() => []);
  E.forEach((q, i) => {
    const d = Math.min(14, q.L / 2);
    const p0 = q.pts[0], pA = at(q.pts, q.arcS, d);
    const p1 = q.pts[q.pts.length - 1], pB = at(q.pts, q.arcS, q.L - d);
    let ax = pA[0] - p0[0], az = pA[1] - p0[1]; let l = Math.hypot(ax, az) || 1; ax /= l; az /= l;
    let bx = pB[0] - p1[0], bz = pB[1] - p1[1]; l = Math.hypot(bx, bz) || 1; bx /= l; bz /= l;
    inc[alias[q.e.a]].push({ ei: i, end: 0, dx: ax, dz: az, ang: Math.atan2(az, ax) });
    inc[alias[q.e.b]].push({ ei: i, end: 1, dx: bx, dz: bz, ang: Math.atan2(bz, bx) });
  });
  const J = nodes.map((n, ni) => {
    const list = inc[ni].sort((a, b) => a.ang - b.ang);
    let type = 'junction';
    if (n.kind === 'roundabout') type = 'round';
    else if (list.length === 1) type = 'end';
    else if (list.length === 2) {
      const [a, b] = list, qa = E[a.ei], qb = E[b.ei];
      const straight = a.dx * b.dx + a.dz * b.dz < -0.55; // הכיוונים כמעט מנוגדים
      if (straight && Math.abs(qa.hw - qb.hw) < 0.5 && Math.abs(qa.sw - qb.sw) < 0.5 && !n.signal) type = 'smooth';
    } else if (list.length === 0) type = 'none';
    return { n, ni, list, type, R: 0, island: n.r || 0, corners: [], bulb: type === 'end' ? n.bulb : 0 };
  });
  // (סבב 5) כביש מהיר שנכנס לגשר: השוליים (1.6 מ') והמעקה מצטמצמים בהדרגה לרצועת השפה של הגשר — בלי "מדרגה" במעקה
  for (const j of J) {
    if (j.type !== 'smooth') continue;
    const [a, b] = j.list, qa = E[a.ei], qb = E[b.ei];
    if (qa.shoulder && !qa.struct && qb.struct) qa[a.end === 0 ? 'flareA' : 'flareB'] = true;
    if (qb.shoulder && !qb.struct && qa.struct) qb[b.end === 0 ? 'flareA' : 'flareB'] = true;
  }
  // חיתוך הכבישים בצמתים (סבב 5): קודם ה"דרישה" של כל זרוע (core = עד שהשוליים נפרדים מהשכנות, בלי מגבלת אורך),
  // אחר כך צמתים צמודים מתאחדים לצומת אחד, ובסוף כל קשת מחולקת בין שני קצותיה — בלי שצומת "יחתוך" את הפינות של עצמו
  // (המגבלה הישנה, 45% מהקשת לכל קצה, השאירה יציאות מכיכר בתוך הטבעת ופינות ישרות עם חורים ליד צמתים צמודים).
  const GAP = 1; // רצועה מינימלית בין שני צמתים
  const armOf = new Map(); // ei*2+end → הזרוע
  for (const j of J) {
    j.cx = j.n.x; j.cz = j.n.z;
    for (const it of j.list) {
      const q = E[it.ei];
      it.node = it.end === 0 ? q.e.a : q.e.b;
      it.ox = nodes[it.node].x; it.oz = nodes[it.node].z; // המקור של הזרוע (בצומת מאוחד — הצומת שלה)
      it.sig = !!nodes[it.node].signal;
      armOf.set(it.ei * 2 + it.end, it);
    }
  }
  const demand = (j) => {
    const L = j.list;
    const trims = L.map(() => 0);
    const trimsO = L.map(() => 0);
    if (j.type === 'round') {
      let maxW = 0;
      for (const it of L) maxW = Math.max(maxW, E[it.ei].hw * 2);
      const rw = Math.max(7, Math.min(10, maxW * 0.62));
      j.R = j.island + rw;
      for (let k = 0; k < L.length; k++) {
        const hw = E[L[k].ei].hw;
        trims[k] = Math.sqrt(Math.max(0, (j.R + 1.5) ** 2 - hw * hw)) + 2.5;
      }
    } else if (L.length >= 2) {
      for (let k = 0; k < L.length; k++) {
        const a = L[k], b = L[(k + 1) % L.length];
        const qa = E[a.ei], qb = E[b.ei];
        const [ra0, ra1] = rot(a.dx, a.dz), [rb0, rb1] = rot(b.dx, b.dz);
        // כביש: שול ימין של a (פונה ל-b) מול שול שמאל של b
        for (const [extra, arr] of [[0, trims], [1, trimsO]]) {
          const wa = qa.hw + (extra ? qa.sw : 0), wb = qb.hw + (extra ? qb.sw : 0);
          const hit = intersect(a.ox + ra0 * wa, a.oz + ra1 * wa, a.dx, a.dz, b.ox - rb0 * wb, b.oz - rb1 * wb, b.dx, b.dz);
          const cross = a.dx * b.dz - a.dz * b.dx; // >0 — הזווית בין a ל-b קטנה מ-180
          if (hit && cross > 0.05) {
            arr[k] = Math.max(arr[k], Math.min(45, hit[0]));
            arr[(k + 1) % L.length] = Math.max(arr[(k + 1) % L.length], Math.min(45, hit[1]));
          }
        }
      }
    }
    for (let k = 0; k < L.length; k++) {
      const it = L[k], q = E[it.ei];
      it.core = Math.max(trims[k], trimsO[k] - 1.2, q.hw * 0.7);
      it.xw = j.type === 'junction' && L.length >= 3 && (q.e.cls === 'avenue' || q.e.cls === 'street') && !q.alley &&
        (it.sig || hash1(j.ni * 13 + k) < 0.45);
      it.margin = it.xw ? 4.6 : 0.6;
    }
  };
  const live = (j) => j.type === 'junction' || j.type === 'round';
  for (const j of J) if (live(j)) demand(j);
  const dropArm = (j, it) => { const i = j.list.indexOf(it); if (i >= 0) j.list.splice(i, 1); };
  const noRibbon = (q) => { q.inner = true; q.trimA = q.L; q.trimB = 0; };
  // (סבב 5) צמתים צמודים: קשת בין שני צמתים שקצרה מהדרישות של שניהם (המשטחים חופפים — z-fighting, מעבר חצייה באמצע
  // הצומת, פינות ישרות עם חורים) → צומת אחד. הקשתות הקצרות שבתוכו לא נבנות; כל הזרועות סביב מרכז משותף,
  // וכל זרוע נחתכת מהצומת שלה. קבוצה רחבה מדי (שרשרת צמתים) — לא מתאחדת.
  const root = nodes.map((n, i) => i);
  const find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  const tight = [];
  E.forEach((q, ei) => {
    const A = armOf.get(ei * 2), Bq = armOf.get(ei * 2 + 1);
    if (!A || !Bq || q.e.bridge) return;
    const ja = J[alias[q.e.a]], jb = J[alias[q.e.b]];
    if (ja === jb || ja.type !== 'junction' || jb.type !== 'junction') return;
    if (q.L > 16 || A.core + Bq.core <= q.L - 0.5) return;
    tight.push(ei);
    const ra = find(ja.ni), rb = find(jb.ni);
    if (ra !== rb) root[rb] = ra;
  });
  const groups = new Map();
  for (const ei of tight) for (const n of [alias[E[ei].e.a], alias[E[ei].e.b]]) {
    const r = find(n);
    if (!groups.has(r)) groups.set(r, new Set());
    groups.get(r).add(n);
  }
  for (const set of groups.values()) {
    const grp = [...set].map((n) => J[n]);
    const cx = grp.reduce((s, j) => s + j.n.x, 0) / grp.length, cz = grp.reduce((s, j) => s + j.n.z, 0) / grp.length;
    if (grp.length > 4 || grp.some((j) => Math.hypot(j.n.x - cx, j.n.z - cz) > 20)) continue;
    const inner = new Set(tight.filter((ei) => set.has(alias[E[ei].e.a]) && set.has(alias[E[ei].e.b])));
    // הצומת המייצג: עם רמזור אם יש (תמרורי העצור ב-props נקבעים לפיו), אחר כך הכי הרבה זרועות
    const rank = (j) => (j.n.signal ? 1000 : 0) + j.list.length;
    const rep = grp.reduce((b, j) => (rank(j) > rank(b) || (rank(j) === rank(b) && j.ni < b.ni) ? j : b));
    const arms = [];
    for (const j of grp) {
      j.list = j.list.filter((it) => !inner.has(it.ei));
      arms.push(...j.list);
      if (j !== rep) { j.type = 'none'; j.into = rep.ni; } // הרשימה נשארת (ל-onRoad באינדקס), אבל הצומת לא נבנה
    }
    for (const ei of inner) noRibbon(E[ei]);
    // סדר הזרועות סביב המרכז המשותף: לפי נקודה על הזרוע (כמו הכיוון בצומת רגיל)
    for (const it of arms) {
      const q = E[it.ei], d = Math.min(14, q.L / 2);
      const p = at(q.pts, q.arcS, it.end === 0 ? d : q.L - d);
      it.cang = Math.atan2(p[1] - cz, p[0] - cx);
    }
    rep.list = arms.sort((a, b) => a.cang - b.cang);
    rep.cx = cx; rep.cz = cz;
    demand(rep);
  }
  // (סבב 5) לולאה קצרה (עד 50 מ') ששני קצותיה באותו צומת היא שלוחה שחוזרת על עצמה (הרגל השנייה עוברת על הראשונה
  // או על כביש שכן — חפיפות ורסיס רצועה): זרוע אחת, מהקצה הקרוב לנקודה הרחוקה, שנגמרת בכיפה עגולה בנקודה הרחוקה
  for (const j of J) {
    if (j.type !== 'junction') continue;
    for (const A of [...j.list]) {
      if (A.end !== 0) continue;
      const Bq = j.list.find((it) => it.ei === A.ei && it.end === 1);
      const q = E[A.ei];
      if (!Bq || q.L > 50) continue;
      let far = 0, fd = -1;
      q.pts.forEach((p, i) => { const d = Math.hypot(p[0] - j.cx, p[1] - j.cz); if (d > fd) { fd = d; far = q.arcS[i]; } });
      const keep = far <= q.L - far ? A : Bq, gone = keep === A ? Bq : A;
      // אורך השלוחה: עד 2 מ' לפני הנקודה הרחוקה (הכיוון בדגימות הוא ממוצע של ±2 מ' — בפנייה החדה הוא לא אמין)
      const reach = (keep === A ? far : q.L - far) - 2.05;
      dropArm(j, gone);
      demand(j);
      if (reach - keep.core - 0.6 < GAP) { dropArm(j, keep); noRibbon(q); demand(j); continue; }
      q.cap = gone.end; // הקצה שבו הכיפה (כמו בכל קצה מת היא בולטת hw מעבר לסוף הרצועה — עד מעבר לנקודה הרחוקה)
      if (gone.end === 1) q.trimB = q.L - reach; else q.trimA = q.L - reach;
      (j.stubs || (j.stubs = [])).push(gone);
    }
  }
  // כל קשת: החלוקה בין שני הקצוות. לא נכנס — קודם בלי מעבר חצייה, אחר כך הכיכר קודמת (היציאה לא מתחילה בתוך הטבעת),
  // ואם עדיין לא — לפי היחס בין הדרישות
  E.forEach((q, ei) => {
    if (q.inner) return;
    const A = armOf.get(ei * 2), Bq = armOf.get(ei * 2 + 1);
    const ja = J[alias[q.e.a]], jb = J[alias[q.e.b]];
    const use = (it, jj) => it && it.core != null && q.cap !== it.end && (live(jj) || (jj.into != null && live(J[jj.into])));
    const ua = use(A, ja) ? A : null, ub = use(Bq, jb) ? Bq : null;
    if (!ua && !ub) return;
    // רצועה מינימלית: בין שני צמתים GAP; מול חיבור חלק עם פנייה — מספיק כדי ששתי השורות שלה (בכיוונים שונים) לא יתהפכו
    let rest = ua && ub ? GAP : 0.6;
    const jf = ua ? jb : ja;
    if (!(ua && ub) && jf.type === 'smooth') {
      const [u, v] = jf.list, cosB = -(u.dx * v.dx + u.dz * v.dz);
      rest = Math.max(rest, q.hw * Math.sqrt(Math.max(0, 1 - cosB * cosB)) * 0.6 + 0.3);
    }
    const room = q.L - (q.cap === 0 ? q.trimA : q.cap === 1 ? q.trimB : 0) - rest;
    const want = (it) => (it ? it.core + it.margin : 0);
    for (const it of [ua, ub]) if (it && it.xw && want(ua) + want(ub) > room) { it.xw = false; it.margin = 0.6; }
    // שני מעברי חצייה צמודים (פחות מ-4 מ' ביניהם) על קשת קצרה בין שני צמתים — רק אחד: ליד הרמזור, או בצומת הגדול
    if (ua && ub && ua.xw && ub.xw && room - want(ua) - want(ub) < 4) {
      const drop = ua.sig !== ub.sig ? (ua.sig ? ub : ua) : (ja.list.length >= jb.list.length ? ub : ua);
      drop.xw = false; drop.margin = 0.6;
    }
    let tA = want(ua), tB = want(ub);
    if (tA + tB > room) {
      const rA = ua && ja.type === 'round', rB = ub && jb.type === 'round';
      if (rA !== rB && ua && ub) {
        if (rA) { tA = Math.min(tA, Math.max(room - tB, room * 0.7)); tB = room - tA; } else { tB = Math.min(tB, Math.max(room - tA, room * 0.7)); tA = room - tB; }
      } else { const k = Math.max(0, room) / (tA + tB); tA *= k; tB *= k; }
    }
    if (ua) { q.trimA = tA; q.marginA = ua.margin; q.xwA = ua.xw; }
    if (ub) { q.trimB = tB; q.marginB = ub.margin; q.xwB = ub.xw; }
  });
  // סבב 4: קצה מת שנוגע בכביש אחר (הכיפה והמדרכה שלה נכנסות לכביש השכן) — מקצרים את הקצה עד מרווח של 0.8 מ'
  const sideW = (q) => (q.sw > 0 ? q.sw : q.shoulder ? 1.6 : 0.6);
  const boxes = E.map((o) => { // המלבן החוסם של כל קשת — פעם אחת, לא מחדש לכל קצה מת
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of o.pts) { if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0]; if (p[1] < minZ) minZ = p[1]; if (p[1] > maxZ) maxZ = p[1]; }
    return [minX, maxX, minZ, maxZ];
  });
  for (const j of J) {
    if (j.type !== 'end') continue;
    yield;
    const it = j.list[0], q = E[it.ei];
    const own = q.hw + q.sw;
    const near = [];
    for (let n = 0; n < E.length; n++) {
      const o = E[n];
      if (o === q) continue;
      const [minX, maxX, minZ, maxZ] = boxes[n], pad = 70;
      if (j.n.x < minX - pad || j.n.x > maxX + pad || j.n.z < minZ - pad || j.n.z > maxZ + pad) continue;
      near.push(o);
    }
    if (!near.length) continue;
    const clear = (t) => {
      const p = at(q.pts, q.arcS, it.end === 0 ? t : q.L - t);
      let best = Infinity;
      for (const o of near) for (let i = 0; i + 1 < o.pts.length; i++) {
        const a = o.pts[i], b = o.pts[i + 1];
        const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
        const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2));
        best = Math.min(best, hypot2(a[0] + dx * u - p[0], a[1] + dz * u - p[1]) - o.hw - sideW(o) - own);
      }
      return best;
    };
    let t = 0;
    const tMax = Math.min(q.L * 0.6, 45);
    while (t < tMax && clear(t) < 0.8) t += 1;
    if (t > 0) { if (it.end === 0) q.trimA = Math.max(q.trimA, t); else q.trimB = Math.max(q.trimB, t); }
  }
  // דגימה של כל רצועה: נקודות כל ≤6 מ' בין החיתוכים
  for (const q of E) {
    yield;
    const s0 = q.trimA, s1 = q.L - q.trimB;
    if (s1 - s0 < 0.5) { q.samples = []; continue; }
    const ss = [s0];
    // (סבב 4: בלי נקודות כפולות — קטעים באורך 0 יצרו משולשים מנוונים)
    // (סבב 5) גם נקודות שהסיפון מבקש (הפה המדומה של גשר — המעבר מכביש על הקרקע לסיפון)
    const brk = q.e.bridge && env.deckY && env.deckY.breaks ? env.deckY.breaks(q) : [];
    const pts = [];
    for (let i = 1; i < q.arcS.length - 1; i++) pts.push(q.arcS[i]);
    for (const b of brk) pts.push(b);
    pts.sort((a, b) => a - b);
    for (const v of pts) if (v > s0 + 0.5 && v < s1 - 0.5 && v > ss[ss.length - 1] + 0.05) ss.push(v);
    ss.push(s1);
    const out = [];
    for (let i = 0; i < ss.length - 1; i++) {
      const a = ss[i], b = ss[i + 1];
      // (סבב 5) על מבנה גשר — כל 8 מ' (הפרופיל חלק: קשתות ברדיוס 300 מ', סטייה של 3 ס"מ; הפיזיקה — כל 2 מ'); מאזן את המעקות
      // והעמודים הנוספים של הגישות הגבוהות
      const bank = (t) => { const p = at(q.pts, q.arcS, a + (b - a) * t); return onHillBank(p[0], p[1]); };
      const hill = !q.e.bridge && (bank(0) || bank(0.5) || bank(1)); // סוללה: הקרקע מתעקלת — כל 3 מ'
      const nseg = Math.max(1, Math.ceil((b - a) / (hill ? 3 : q.struct && !q.quay ? 8 : q.e.cls === 'highway' || q.e.cls === 'avenue' || q.e.bridge ? 6 : 10)));
      for (let k = 0; k < nseg; k++) out.push(a + ((b - a) * k) / nseg);
    }
    out.push(s1);
    q.samples = out.map((s) => {
      const p = at(q.pts, q.arcS, s);
      // כיוון מוחלק: ממוצע סביב הנקודה
      const pa = at(q.pts, q.arcS, Math.max(0, s - 2)), pb = at(q.pts, q.arcS, Math.min(q.L, s + 2));
      let tx = pb[0] - pa[0], tz = pb[1] - pa[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      const dy = env.deckY(q, s);
      return { s, x: p[0], z: p[1], tx, tz, deck: dy };
    });
    // (r4-bridges) גשר המגדלים: הקטע שבין הצירים לא נבנה כאן (gap) — הכנפיים הן רשת נעה (bigbridges/tower)
    if (q.e.bridgeType === 'bascule') for (const p of q.samples) { if (p.z > TB.hingeN - 0.05 && p.z < TB.hingeS - 0.05) p.gap = true; else if (p.z > TB.hingeN - TB.pier - 0.05 && p.z < TB.hingeS + TB.pier - 0.05) p.tower = true; }
  }
  // חיבורים חלקים (2 קשתות באותו רוחב): כיוון משותף בנקודת החיבור
  for (const j of J) {
    if (j.type !== 'smooth') continue;
    const [a, b] = j.list;
    const qa = E[a.ei], qb = E[b.ei];
    // הכיוון "החוצה" של a ושל b — הממוצע של a ו-(-b)
    let mx = a.dx - b.dx, mz = a.dz - b.dz; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    const setEnd = (q, end, sign) => {
      if (!q.samples.length) return;
      const smp = end === 0 ? q.samples[0] : q.samples[q.samples.length - 1];
      smp.tx = mx * sign; smp.tz = mz * sign;
      smp.x = j.n.x; smp.z = j.n.z;
    };
    // עבור a: הכיוון החוצה הוא m; ברצועה הכיוון הוא a→b של הקשת: בקצה 0 — אותו כיוון, בקצה 1 — הפוך
    setEnd(qa, a.end, a.end === 0 ? 1 : -1);
    setEnd(qb, b.end, b.end === 0 ? -1 : 1);
  }
  // מצב הקצוות לכל הקשרים (נקודה וכיוון החוצה מהצומת)
  for (const j of J) {
    for (const it of j.list) {
      const q = E[it.ei];
      if (!q.samples.length) { it.ok = false; continue; }
      const smp = it.end === 0 ? q.samples[0] : q.samples[q.samples.length - 1];
      const sign = it.end === 0 ? 1 : -1;
      it.ok = true;
      it.px = smp.x; it.pz = smp.z; it.tx = smp.tx * sign; it.tz = smp.tz * sign; it.deck = smp.deck;
      it.trim = it.end === 0 ? q.trimA : q.trimB;
      it.margin = it.end === 0 ? q.marginA : q.marginB;
      it.xw = it.end === 0 ? q.xwA : q.xwB;
    }
  }
  // (סבב 5) החתך של הרצועה — שתי שפות (קו ישר לרוחב), וקטעים של 6–10 מ'. בקרקע עם "גב" לרוחב (רכס, כתף של גבעה, שפת צוק)
  // הקרקע — והרכב שנוסע עליה — גבוהה מהאספלט באמצע (הגלגלים "מרחפים"), או נמוכה ממנו (נבלעים). לכן:
  //  · crown — בשורה פנימית שבה האמצע סוטה מהקו בין השפות ביותר מ-5 ס"מ: קודקוד אמצע בגובה הקרקע (חתך "גגון"); בקטעים
  //    האלה הרצועה נבנית משני מרובעים (+2 משולשים לקטע, ~300 קטעים בכל העיר). שורות הקצה (מול הצומת) — בלי.
  //  · lift — מה שנשאר (בין השורות לאורך, ובתוך כל חצי) — מגביהים את השורה (עד 0.3 מ'), כך שהאספלט ≥ הקרקע + ROAD_LIFT.
  for (const q of E) {
    const S = q.samples;
    if (!S || S.length < 3) continue;
    yield;
    const hw = q.hw, offs = [-0.5 * hw, 0, 0.5 * hw];
    const H0 = (x, z) => { const h = env.H(x, z); return Number.isFinite(h) ? h : 0; };
    const row = S.map((p, i) => {
      if (p.deck != null) return null;
      const hL = H0(p.x + p.tz * hw, p.z - p.tx * hw), hR = H0(p.x - p.tz * hw, p.z + p.tx * hw), hC = H0(p.x, p.z);
      p.hL = hL; p.hR = hR; p.hC = hC; // (גם לרצועה ולסימונים — בלי לחשב שוב)
      const dc = hC - (hL + hR) / 2;
      const crown = i > 0 && i + 1 < S.length && Math.abs(dc) > 0.05 ? dc : 0;
      return { hL, hR, hC, hM: (hL + hR) / 2 + crown, crown, flat: Math.abs(hL - hC) < 0.03 && Math.abs(hR - hC) < 0.03 };
    });
    // החתך של שורה בהיסט o (L = −hw, R = +hw): שבור באמצע אם יש crown
    const prof = (i, o) => { const r = row[i]; return o <= 0 ? r.hL + ((r.hM - r.hL) * (o + hw)) / hw : r.hM + ((r.hR - r.hM) * o) / hw; };
    const dev = S.map(() => 0);
    for (let i = 0; i < S.length; i++) {
      if (!row[i]) continue;
      const p = S[i];
      // שורה שטוחה לרוחב — רק האמצע (כבר ידוע); אחרת גם רבעי הרוחב
      if (row[i].flat) dev[i] = Math.max(dev[i], row[i].hC - prof(i, 0));
      else for (const o of offs) dev[i] = Math.max(dev[i], (o === 0 ? row[i].hC : H0(p.x - p.tz * o, p.z + p.tx * o)) - prof(i, o));
      if (i + 1 < S.length && row[i + 1]) {
        const b = S[i + 1], mx = (p.x + b.x) / 2, mz = (p.z + b.z) / 2;
        let tx = p.tx + b.tx, tz = p.tz + b.tz; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
        let dm = 0;
        // שתי שורות שטוחות לרוחב ובלי קמירות לאורך (לפי ההפרש השני של האמצעים) — אין מה לבדוק באמצע הקטע
        if (row[i].flat && row[i + 1].flat) {
          const d2 = (k) => (k > 0 && k + 1 < S.length && row[k - 1] && row[k + 1] ? row[k - 1].hC - 2 * row[k].hC + row[k + 1].hC : -1);
          if (-Math.min(d2(i), d2(i + 1)) / 8 < 0.008) continue;
        }
        const oo = row[i].flat && row[i + 1].flat ? [0] : offs;
        for (const o of oo) dm = Math.max(dm, H0(mx - tz * o, mz + tx * o) - (prof(i, o) + prof(i + 1, o)) / 2);
        dev[i] = Math.max(dev[i], dm); dev[i + 1] = Math.max(dev[i + 1], dm);
      }
    }
    for (let i = 0; i < S.length; i++) {
      if (!row[i]) continue;
      if (row[i].crown) S[i].crown = row[i].crown;
      if (i > 0 && i + 1 < S.length && dev[i] > 0.015) S[i].lift = Math.min(0.3, dev[i]);
    }
  }
  // (סבב 5) q.draw — הדגימות שמציירים; q.samples (ל-heightOnRoad) — צפופות על הגשר, ועם דגימות "המשך" מתחת לקרקע מעבר
  // לקצה: אחרת heightOnRoad מחזיר את גובה קצה הסיפון כ"מישור" במעגל ברוחב הכביש סביב הקצה — ובמקום שהקרקע יורדת, מדרגה
  // ברגע היציאה מהמעגל.
  for (const q of E) q.draw = q.samples;
  // סיפון שחוצה קרקע בשיפוע רוחבי (בפה צומת על מדרון): המשטח = max(סיפון, קרקע) בכל קודקוד — עם קודקוד אמצע ("גגון"),
  // אחרת הקו הישר בין השפות (אחת על הקרקע, אחת על הסיפון) עובר מעל הקרקע הפיזית באמצע
  for (const q of E) {
    if (!q.struct || !q.draw) continue;
    for (const p of q.draw) {
      if (p.deck == null) continue;
      const rx = -p.tz, rz = p.tx;
      const yl = Math.max(p.deck, env.H(p.x - rx * q.hw, p.z - rz * q.hw)), yr = Math.max(p.deck, env.H(p.x + rx * q.hw, p.z + rz * q.hw));
      const c = Math.max(p.deck, env.H(p.x, p.z)) - (yl + yr) / 2;
      if (Math.abs(c) > 0.04) p.crown = c;
    }
  }
  for (const q of E) {
    if (!q.struct || !q.samples || q.samples.length < 2) continue;
    yield;
    // הפיזיקה (heightOnRoad) מקבלת דגימות צפופות (כל 2 מ') של פרופיל הסיפון — קו שבור כל 6 מ' היה "מכה" קטנה בכל דגימה;
    // הציור נשאר עם q.draw (ההפרש בין הקו השבור לעקומה — פחות מ-2 ס"מ)
    const dense = [];
    // (פה מדומה) הקטע שעל הקרקע (deck = null) — כביש רגיל: לא בפיזיקה של הסיפון
    const D0 = q.draw.findIndex((p) => p.deck != null);
    let D1 = -1; for (let i = q.draw.length - 1; i >= 0; i--) if (q.draw[i].deck != null) { D1 = i; break; }
    if (D0 < 0 || D1 <= D0) { q.samples = []; continue; }
    for (let i = D0; i < D1; i++) {
      const a = q.draw[i], b = q.draw[i + 1];
      const n = Math.max(1, Math.round((b.s - a.s) / 2));
      for (let k = 0; k < n; k++) {
        const s = a.s + ((b.s - a.s) * k) / n, t = k / n;
        dense.push({ s, x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, tx: a.tx, tz: a.tz, deck: k ? env.deckY(q, s) : a.deck });
        if (a.gap) dense[dense.length - 1].gap = true;
      }
    }
    { const e = q.draw[D1]; dense.push({ s: e.s, x: e.x, z: e.z, tx: e.tx, tz: e.tz, deck: e.deck }); }
    q.samples = dense;
    // מעבר לקצה: שתי דגימות "המשך" 1 מ' מתחת לקרקע — הראשונה 2 מ"מ אחרי הקצה (קפיצה כמעט מיידית: world.raycastGround
    // מקבל את הגשר רק אם הוא מעל הקרקע − 0.5, כך שהולך רגל לא "שוקע" בירידה הדרגתית), השנייה 24 מ' בהמשך הכביש.
    // בקצה שהוא צומת — רק אם הקרקע בפה הצומת בגובה הסיפון (אחרת, בגדה נמוכה, הצומת צריך את מישור הסיפון).
    const ext = [], landEnd = [], virt = [];
    for (const end of [0, 1]) {
      const j = J[alias[end === 0 ? q.e.a : q.e.b]];
      const smp = end === 0 ? q.draw[D0] : q.draw[D1];
      const sgn = end === 0 ? -1 : 1;
      const mk = (x, z, ds) => ({ s: end === 0 ? smp.s - ds : smp.s + ds, x, z, tx: smp.tx, tz: smp.tz, deck: env.H(x, z) - 1.0, ext: true });
      if ((end === 0 ? D0 : D1) !== (end === 0 ? 0 : q.draw.length - 1)) {
        // הפה המדומה: הכביש ממשיך על הקרקע — רמפה קצרה ואז "המשך" מתחת לקרקע (כמו בחיבור חלק)
        virt[end] = true;
        const room = end === 0 ? smp.s - q.draw[0].s : q.draw[q.draw.length - 1].s - smp.s;
        const d = Math.min(24, room), dr = Math.min(3, d * 0.5);
        if (d < 1) continue;
        const at2 = (u) => at(q.pts, q.arcS, smp.s + sgn * u);
        const pr = at2(dr), p1 = at2(dr + 0.002), p2 = at2(d);
        // הרמפה — באותו עומק מתחת לקרקע כמו הסיפון בפה (לא 12 ס"מ: כאן החתך כבר כמעט שטוח לרוחב)
        const sink = Math.max(0.03, Math.min(0.12, env.H(smp.x, smp.z) - smp.deck));
        const ramp = { ...mk(pr[0], pr[1], dr), deck: env.H(pr[0], pr[1]) - sink, ext: false };
        ext[end] = [ramp, mk(p1[0], p1[1], dr + 0.002), mk(p2[0], p2[1], d)];
        continue;
      }
      if (j.type === 'smooth') {
        const it = j.list.find((t) => E[t.ei] !== q);
        if (!it) continue;
        const p = E[it.ei];
        if (p.struct) continue;
        landEnd[end] = true;
        // רמפה קצרה (3 מ') עד 12 ס"מ מתחת לקרקע ורק אז הירידה המיידית: בשיפוע רוחבי, לגלגלים בצד הנמוך אין מדרגה
        // (הולך רגל שוקע לכל היותר 12 ס"מ לאורך 3 מ')
        const d = Math.min(24, p.L * 0.5), dr = Math.min(3, d * 0.5);
        const at2 = (u) => at(p.pts, p.arcS, it.end === 0 ? u : p.L - u);
        const pr = at2(dr), p1 = at2(dr + 0.002), p2 = at2(d);
        const ramp = { ...mk(pr[0], pr[1], dr), deck: env.H(pr[0], pr[1]) - 0.12, ext: false }; // הרמפה — משטח (לא ext)
        ext[end] = [ramp, mk(p1[0], p1[1], dr + 0.002), mk(p2[0], p2[1], d)];
      } else if (j.type === 'junction' || j.type === 'round') {
        const hw = q.hw, rx = -smp.tz, rz = smp.tx;
        const hs = [env.H(smp.x, smp.z), env.H(smp.x + rx * hw, smp.z + rz * hw), env.H(smp.x - rx * hw, smp.z - rz * hw)];
        const nx = j.n.x - smp.x, nz = j.n.z - smp.z, nl = Math.hypot(nx, nz);
        if (nl < 1) continue;
        // גדה נמוכה / צומת במים — המישור של קצה הסיפון ממשיך עד מרכז הצומת (בגובה הסיפון), שלא יישאר בור באמצע
        if (Math.min(...hs, env.H(j.n.x, j.n.z)) < smp.deck - 0.25 || terrainWater(j.n.x, j.n.z)) {
          // (לא ext: heightOnRoad מחזיר null על קטעי ext — וכאן זה משטח אמיתי בגובה הסיפון)
          ext[end] = [{ s: end === 0 ? smp.s - nl : smp.s + nl, x: j.n.x, z: j.n.z, tx: smp.tx, tz: smp.tz, deck: smp.deck, plane: true }];
          continue;
        }
        ext[end] = [mk(smp.x + (nx / nl) * 0.002, smp.z + (nz / nl) * 0.002, 0.002), mk(j.n.x, j.n.z, nl)];
      }
    }
    if (ext[0] || ext[1]) q.samples = [...(ext[0] ? ext[0].slice().reverse() : []), ...dense, ...(ext[1] || [])];
    // השיפוע הרוחבי בחיבור לכביש הרגיל: הסיפון שטוח לרוחב (כמו המישור שהרכב רואה, heightOnRoad), והכביש ביבשה בנוי לפי
    // הקרקע בשתי השפות. ב-15 המ' האחרונים של הכביש שלפני הגשר החתך שלו נעשה שטוח בהדרגה (flat) — בלי מדרגה בשפה ובמדרכה,
    // והאספלט שם בגובה של הרכב (ולא הרכב "מרחף" מעל השפה הנמוכה).
    const sm = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
    // (פה מדומה) גם השורות של הקטע שעל הקרקע באותה קשת נעשות שטוחות לרוחב ב-15 המ' שלפני הסיפון
    for (const end of [0, 1]) {
      if (!virt[end]) continue;
      const sj = (end === 0 ? q.draw[D0] : q.draw[D1]).s;
      for (const smp of q.draw) {
        if (smp.deck != null) continue;
        const c = sm(1 - Math.abs(smp.s - sj) / 15);
        if (c > 1e-3) smp.flat = Math.max(smp.flat || 0, c);
      }
    }
    for (const end of [0, 1]) {
      if (!landEnd[end]) continue;
      const j = J[alias[end === 0 ? q.e.a : q.e.b]];
      const it = j.list.find((t) => E[t.ei] !== q);
      const p = E[it.ei];
      if (!p.draw || !p.draw.length) continue;
      const sj = it.end === 0 ? p.draw[0].s : p.draw[p.draw.length - 1].s;
      for (const smp of p.draw) {
        const c = sm(1 - Math.abs(smp.s - sj) / 15);
        if (c > 1e-3) smp.flat = Math.max(smp.flat || 0, c);
      }
    }
  }
  return { E, J, nodes, edges, classes, poi: (world.poi || []).map((p) => [p.x, p.z]) };
}

// גובה הכביש בנקודה: סיפון (אם גשר) או קרקע
// (סבב 5) deck = הגובה הפיזי של הסיפון (מה ש-heightOnRoad מחזיר לרכבים); המשטח המצויר — ROAD_LIFT מעליו, בדיוק כמו ביבשה
// (הרכבים ביבשה נוסעים על heightAt, והכביש מצויר 0.1 מ' מעליו) — בלי מדרגה פיזית או חזותית בקצות הגשר.
// על סיפון: הגבוה מבין הסיפון והקרקע (כמו הפיזיקה — max(קרקע, heightOnRoad)): בקצה ביבשה הסיפון "נכנס" מתחת לקרקע,
// והמשטח ממשיך עם הקרקע (והשיפוע הרוחבי שלה) עד לוח הצומת — בלי מדרגה
function yAt(env, deck, x, z) { const h = env.H(x, z); return (deck != null && deck > h ? deck : h) + ROAD_LIFT; }

/**
 * בונה את הגאומטריה של הכבישים לאריחים. מחזיר רשימת רמזורים ומעברי חצייה (לאביזרים).
 * env: { H, geo(x,z,layer) }
 */
export function buildRoads(net, env) { return drain(buildRoadsSteps(net, env)); }
// (r4-load) אותה בנייה כמחולל — yield אחרי כל קשת / צומת / מנת מדרכות (מסך הטעינה, shared/slice.js)
export function* buildRoadsSteps(net, env) {
  const { E, J } = net;
  const signalHeads = [];
  // סבב 4: הבנייה בשני שלבים — קודם כל משטחי הכביש (נאספים ל"טביעת רגל"), ואז המדרכות, אבני השפה ומעברי החצייה,
  // שנחתכים לפי טביעת הרגל: "הכביש מנצח" — מדרכה לא נכנסת לשום משטח של כביש (גם של צומת שכן), והאבן נבנית לאורך החיתוך.
  const ctx = { FP: new FootGrid(8), SH: new FootGrid(8), walks: [], xmarks: [], cross: [], H: env.H };
  parkBays(net, env.world, env.H);
  const mouth = (j) => j.type === 'junction' || j.type === 'round';
  for (const q of E) {
    if (!q.draw || q.draw.length < 2) continue;
    q._inA = mouth(J[q.e.a]) ? 1 : 0; q._inB = mouth(J[q.e.b]) ? 1 : 0;
    let mid = q.draw[q.draw.length >> 1];
    if (q.e.bridgeType === 'bascule') mid = { x: 1010, z: TB.zc - 30 }; // (r4-bridges) באריח הנמל השכן — בלי אריח חדש (שתי קריאות ציור) רק לגשר
    const gg = env.geo(mid.x, mid.z, 'ground');
    const mg = env.geo(mid.x, mid.z, 'marks');
    const wg = env.geo(mid.x, mid.z, 'walls');
    q._wg = wg;
    ribbon(q, gg, env, ctx);
    markings(q, mg, env);
    yield;
  }
  for (const j of J) {
    if (j.type === 'none' || j.type === 'smooth') continue;
    const gg = env.geo(j.n.x, j.n.z, 'ground');
    const mg = env.geo(j.n.x, j.n.z, 'marks');
    if (j.type === 'end') endCap(j, E, gg, env, ctx);
    else junction(j, E, gg, mg, env, signalHeads, ctx);
    yield;
  }
  // מעקות הבטיחות — אחרי הצמתים (r7-roads): קטע שחוצה כביש אחר (מחלף, פינת צומת) לא נבנה
  for (const q of E) if (q._wg && (q.shoulder || q.race) && !q.struct) { rails(q, q._wg, env, ctx.FP); yield; } // (סבב 5) מעקה הגשרים — ב-bridges.js, ברצף עם המעקה של הכביש
  // (סבב 5) מעקה גדה — אחרי הצמתים: טביעת הרגל של כל משטחי הכביש כבר ידועה (המעקה לא חוצה כביש אחר)
  for (const q of E) if (q._wg && !q.struct && !q.e.beach /* סמטאות אי הדקל: חוף ומזחים (r4-island) */ && q.e.cls !== 'dirt') { bankRails(q, q._wg, env, ctx, net.poi || []); yield; }
  for (const q of E) q._wg = null; // לא מחזיקים את בוני האריחים (עשרות מ"ב) אחרי הבנייה
  // (r4-gfx-streets) משולשי המדרכה ליד עצים ומעברי חצייה נשמרים (WK) — לגומות ולהנמכות (street/marks.js)
  ctx.WK = net.WK = new FootGrid(8);
  const want = [], add = (x, z) => want.push(Math.floor(x / 4), Math.floor(z / 4));
  for (const t of env.trees || []) add(t[0], t[1]);
  if (env.trees) for (const x of ctx.xmarks) if (x.ped) for (const s of [-1, 1]) for (const o of [0, 1.5, 3, 4.5]) for (const k of [-1.5, 0, 1.5]) add(x.ped.x - x.ped.tz * (x.ped.hw + o) * s + x.ped.tx * k, x.ped.z + x.ped.tx * (x.ped.hw + o) * s + x.ped.tz * k);
  // התאים המבוקשים (4 מ') — מפת סיביות במלבן שמכיל את כולם
  let wi0 = Infinity, wj0 = Infinity, wi1 = -Infinity, wj1 = -Infinity;
  for (let k = 0; k < want.length; k += 2) { wi0 = Math.min(wi0, want[k]); wi1 = Math.max(wi1, want[k]); wj0 = Math.min(wj0, want[k + 1]); wj1 = Math.max(wj1, want[k + 1]); }
  const wW = wj1 - wj0 + 1, bits = new Uint8Array(want.length ? (wi1 - wi0 + 1) * wW : 0);
  for (let k = 0; k < want.length; k += 2) bits[(want[k] - wi0) * wW + want[k + 1] - wj0] = 1;
  ctx.need = (x0, x1, z0, z1) => {
    const i1 = Math.min(wi1, Math.floor(x1 / 4)), j0 = Math.max(wj0, Math.floor(z0 / 4)), j1 = Math.min(wj1, Math.floor(z1 / 4));
    for (let i = Math.max(wi0, Math.floor(x0 / 4)); i <= i1; i++) for (let j = j0; j <= j1; j++) if (bits[(i - wi0) * wW + j - wj0]) return true;
    return false;
  };
  // מדרכה שמרחפת מעל גדה או מדרון (גם בפינות הצמתים): סיפון בגובה המצויר — אחרת הולכים בתוכה ושוקעים
  if (env.addDeck) for (const w of ctx.walks) {
    const { I0, I1, O0, O1 } = w;
    if (!(Math.max(w.bO0 - env.H(O0[0], O0[1]), w.bO1 - env.H(O1[0], O1[1])) > 0.6)) continue;
    const width = Math.max(Math.hypot(O0[0] - I0[0], O0[1] - I0[1]), Math.hypot(O1[0] - I1[0], O1[1] - I1[1]));
    env.addDeck({ ei: -1, ax: (I0[0] + O0[0]) / 2, az: (I0[1] + O0[1]) / 2, bx: (I1[0] + O1[0]) / 2, bz: (I1[1] + O1[1]) / 2, ya: (w.bI0 + w.bO0) / 2, yb: (w.bI1 + w.bO1) / 2, w: width / 2 + 0.2, ext: false });
  }
  { let n = 0; for (const w of ctx.walks) { emitWalk(w, ctx); if ((++n & 31) === 0) yield; } }
  yield* emitMarks(ctx);
  // (r2-roads-clean) עמוד רמזור שנפל על משטח של כביש אחר (צמתים צמודים, זרוע שכנה) — זז הרחק מהזרוע שלו, ואם צריך
  // לאורכה (הרחק מהצומת), עד שהוא מחוץ לכל משטח כביש (+ 0.35 מ'). הגובה — מחדש, באותו כלל
  // (אין מקום פנוי — באמצע אספלט בין שני צמתים צמודים: העמוד מוסר; הרמזורים האחרים של הצומת נשארים)
  const free = clearOfRoads(E, ctx.FP);
  net.clearAt = free; // (גם לתמרורי העצור ב-props.js)
  net.FP = ctx.FP.seal(); net.SH = ctx.SH.seal();
  // פינות הצמתים וקצות הרחובות: המדרכה שם לא לאורך קטע כביש, ו-city.standLift צריך לדעת שהיא מוגבהת (הנעליים על הריצוף)
  const WK = new FootGrid(24);
  for (const w of ctx.walks) if (w.corner) {
    const I0 = [w.I0[0], w.bI0 + CURB_H, w.I0[1]], I1 = [w.I1[0], w.bI1 + CURB_H, w.I1[1]], O0 = [w.O0[0], w.bO0 + CURB_H, w.O0[1]], O1 = [w.O1[0], w.bO1 + CURB_H, w.O1[1]];
    WK.add(I0, I1, O1, -1); WK.add(I0, O1, O0, -1);
  }
  net.WK = WK.seal();
  net.crossings = ctx.cross; // (r3-pedestrians) מעברי החצייה שנבנו בפועל — להולכי הרגל (src/systems/peds)     // (r3-pedestrians) טביעת הרגל של משטחי הכביש — השטחים והבלוקים (areas.js) נחתכים לפיה
  for (let hi = signalHeads.length - 1; hi >= 0; hi--) {
    const h = signalHeads[hi];
    if (free(h.x, h.z)) { delete h.side; delete h.Y; continue; }
    const to = placeClear(free, h.x, h.z, h.rx, h.rz, h.tx, h.tz);
    if (to) { h.x = to[0]; h.z = to[1]; h.y = h.Y(to[0], to[1]) + h.side; } else signalHeads.splice(hi, 1);
    delete h.side; delete h.Y;
  }
  return { signalHeads };
}

// (r2-roads-clean) מקום פנוי לעמוד ליד (x, z): קודם הרחק מהכביש (ox, oz — עד 3 מ'), ואז לאורך הזרוע, הרחק מהצומת
// (tx, tz — עד 8 מ', עם היסט של 0–2 מ' החוצה). null — אין
export function placeClear(free, x, z, ox, oz, tx, tz) {
  if (free(x, z)) return [x, z];
  for (let d = 0.25; d <= 3; d += 0.25) if (free(x + ox * d, z + oz * d)) return [x + ox * d, z + oz * d];
  for (let d = 0.5; d <= 8; d += 0.5) for (const o of [0, 1, 2]) { const px = x + tx * d + ox * o, pz = z + tz * d + oz * o; if (free(px, pz)) return [px, pz]; }
  return null;
}

// (r2-roads-clean) "פנוי מכביש": לא על אף משטח כביש (FP — רצועות ומשטחי צמתים) ברדיוס 0.35 מ', ולא על השוליים של כביש
// בלי מדרכה (חצי רוחב + 0.6 מ', בכביש מהיר 1.6 מ' + 0.3 מ'). לעמודי רמזור ולתמרורים
function clearOfRoads(E, FP) {
  const CELL = 40, grid = new Map();
  E.forEach((q) => {
    if (q.sw > 0 || !q.draw || q.draw.length < 2) return;
    const r = q.hw + (q.shoulder ? 1.6 : 0.6) + 0.3;
    for (let i = 0; i + 1 < q.draw.length; i++) {
      const a = q.draw[i], b = q.draw[i + 1], seg = { ax: a.x, az: a.z, bx: b.x, bz: b.z, r };
      for (let gx = Math.floor((Math.min(a.x, b.x) - r) / CELL); gx <= Math.floor((Math.max(a.x, b.x) + r) / CELL); gx++)
        for (let gz = Math.floor((Math.min(a.z, b.z) - r) / CELL); gz <= Math.floor((Math.max(a.z, b.z) + r) / CELL); gz++) {
          const k = gx * 100003 + gz; let l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push(seg);
        }
    }
  });
  const RING = [0, 0, 1, 0, 0.7, 0.7, 0, 1, -0.7, 0.7, -1, 0, -0.7, -0.7, 0, -1, 0.7, -0.7], none = [];
  return (x, z) => {
    for (let k = 0; k < 18; k += 2) if (FP.yAt(x + RING[k] * 0.35, z + RING[k + 1] * 0.35, null) != null) return false;
    const l = grid.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)) || none;
    for (let k = 0; k < l.length; k++) {
      const s = l[k];
      const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / l2));
      if (Math.hypot(s.ax + dx * t - x, s.az + dz * t - z) < s.r) return false;
    }
    return true;
  };
}

// (סבב 5) מעקה גדה: כביש ביבשה שהמים קרובים לשפה שלו (עד 35 מ', בצד אחד) — מעקה פלדה נמוך על קו החוף (מטר לפני המים),
// עם התנגשות (collidersNear: רכבים והולכי רגל): רכב שירד מהכביש לא נכנס לנהר (הטנדר של ההדרכה ליד המוסך). המעקה על
// קו המים — לא על שפת הכביש: הכניסות (מוסך, חניות) נשארות פתוחות. לא ליד מקום (POI, 25 מ' — גישה למים) ולא על משטח כביש.
const BANK_MAX = 35, BANK_POI = 25, BANK_PIECE = 1.5;
function bankRails(q, g, env, ctx, poiPts) {
  const S = q.draw;
  const e0 = q.hw + (q.sw > 0 ? q.sw : q.shoulder ? 1.6 : 0.6);
  const steel = col('#A9B0B5'), postC = col('#8E9499'), par = [K.PLAIN, 0, 3, 0];
  for (const sd of [-1, 1]) {
    const pts = S.map((p) => {
      if (farFromWater(p.x, p.z, e0 + BANK_MAX + 1)) return null; // רוב העיר: אין מים בטווח — בלי לבדוק מטר אחר מטר
      const rx = -p.tz * sd, rz = p.tx * sd; // החוצה מהכביש, בצד sd
      let hit = -1;
      for (let d = e0 + 0.5; d <= e0 + BANK_MAX; d += 1) if (terrainWater(p.x + rx * d, p.z + rz * d)) { hit = d; break; }
      if (hit < 0) return null;
      const d = Math.max(e0 + 0.3, hit - 1), x = p.x + rx * d, z = p.z + rz * d;
      for (const [px, pz] of poiPts) if ((px - x) ** 2 + (pz - z) ** 2 < BANK_POI * BANK_POI) return null;
      if (ctx.FP.yAt(x, z, null, 0.3) != null) return null;
      for (const r of env.piers || []) if (x > r.x0 - 1.5 && x < r.x1 + 1.5 && z > r.z0 - 1.5 && z < r.z1 + 1.5) return null;
      return [x, env.H(x, z), z];
    });
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      if (!a || !b || Math.hypot(b[0] - a[0], b[2] - a[2]) > 14) continue;
      const mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2;
      if (terrainWater(mx, mz) || ctx.FP.yAt(mx, mz, null, 0.3) != null) continue;
      g.beam(a[0], a[1] + 0.85, a[2], b[0], b[1] + 0.85, b[2], 0.1, steel, par);
      g.beam(a[0], a[1] - 0.1, a[2], a[0], a[1] + 0.9, a[2], 0.1, postC, par);
      if (i + 2 >= pts.length || !pts[i + 2]) g.beam(b[0], b[1] - 0.1, b[2], b[0], b[1] + 0.9, b[2], 0.1, postC, par);
      if (!env.addCollider) continue;
      if (env.railEnds) { if (!pts[i - 1]) env.railEnds.push({ x: a[0], z: a[2], y: a[1], e: q.e.id, bank: true }); if (!pts[i + 2]) env.railEnds.push({ x: b[0], z: b[2], y: b[1], e: q.e.id, bank: true }); } // bridges.js, gores
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / BANK_PIECE));
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n;
        const x0 = a[0] + (b[0] - a[0]) * t0, z0 = a[2] + (b[2] - a[2]) * t0, x1 = a[0] + (b[0] - a[0]) * t1, z1 = a[2] + (b[2] - a[2]) * t1;
        const y0 = a[1] + (b[1] - a[1]) * t0, y1 = a[1] + (b[1] - a[1]) * t1, top = Math.max(y0, y1) + 1.0;
        env.addCollider({
          minX: Math.min(x0, x1) - 0.15, maxX: Math.max(x0, x1) + 0.15, minZ: Math.min(z0, z1) - 0.15, maxZ: Math.max(z0, z1) + 0.15,
          h: top - Math.min(y0, y1), id: `bank:${q.e.id}:${sd}:${i}:${k}`, y0: Math.min(y0, y1) - 0.3, y1: top, rail: true,
          seg: [x0, z0, x1, z1, 0.15, k > 0 || pts[i - 1] ? 0 : 1, k + 1 < n || pts[i + 2] ? 0 : 1], // כמו ב-bridges.js
        }, null);
      }
    }
  }
}

// ---------- טביעת הרגל של משטחי הכביש (סבב 4) ----------
// r4-stall-gc: המשולשים במערכים שטוחים. קודם כל משולש היה אובייקט עם 4 מערכים ו-5 מספרים מקופסים — ~47 אלף משולשים = כמיליון צמתים
// בערימה, רבע מכל מה שאיסוף הזבל הגדול עובר עליו (‏36–63 מ"ש בפריים אחד במעבד איטי). ו-yAt (הולכי הרגל, בכל צעד) יצר Set לכל
// שאילתה — עכשיו בלי הקצאות. התוצאות זהות: אותם מספרים (Float64), אותו סדר. query (בנייה בלבד) מחזיר אובייקטים זמניים.
const FT = 13; // לכל משולש: ax az bx bz cx cz · ay by cy · minX maxX minZ maxZ
// רשת שהגיעה מה-Worker (roads_job.js): אותם מערכים, עם המתודות
const footGrid = (o) => Object.assign(Object.create(FootGrid.prototype), o);
/** הרשת אחרי המעבר מה-Worker: הפניות לעולם (קשתות, צמתים) והפונקציות, שלא עוברות */
export function relinkNet(net, world) {
  const R = world.roads, edges = R.edges, nodes = R.nodes;
  net.nodes = nodes; net.edges = edges; net.classes = R.classes || {};
  net.E.forEach((q, i) => { if (q.e === null) q.e = edges[i]; else if (q.e.pts === null) q.e.pts = edges[i].pts; if (q.pts === null) q.pts = edges[i].pts; });
  for (const j of net.J) j.n = nodes[j.ni];
  for (const k of ['FP', 'SH', 'WK']) net[k] = footGrid(net[k]);
  net.clearAt = clearOfRoads(net.E, net.FP);
  return net;
}
class FootGrid {
  constructor(cell) {
    this.c = cell; this.n = 0;
    // תא → הראש של רשימת המשולשים שלו (ב-next/item), ועוד 1 (0 — תא ריק). מערך צפוף על כל העולם (‎-1000..5000 מ'); מחוץ לו — במפה
    this.org = Math.floor(-1000 / cell); this.w = Math.ceil(6000 / cell); this.head = new Int32Array(this.w * this.w); this.m = new Map();
    this.d = new Float64Array(FT * 256);
    this.own = []; this.ring = new Uint8Array(256);
    // רשימות התאים: item[e] — משולש, next[e] — הבא באותו תא (‎-1 — סוף), last[ראש] — סוף הרשימה (להוספה)
    this.item = new Int32Array(1024); this.next = new Int32Array(1024); this.last = new Int32Array(1024); this.ne = 0;
  }
  // הראש של תא (i, j), או ‎-1
  first(i, j) {
    const a = i - this.org, b = j - this.org, w = this.w;
    if (a >= 0 && b >= 0 && a < w && b < w) return this.head[a * w + b] - 1;
    const h = this.m.get(i * 100003 + j);
    return h === undefined ? -1 : h;
  }
  add(a, b, c, own, ring = false) {
    // a,b,c = [x,y,z]; שומרים נגד כיוון השעון במישור x-z (שטח חיובי)
    let A = a, B = b, Cc = c;
    if ((B[0] - A[0]) * (Cc[2] - A[2]) - (B[2] - A[2]) * (Cc[0] - A[0]) < 0) { B = c; Cc = b; }
    const area = ((B[0] - A[0]) * (Cc[2] - A[2]) - (B[2] - A[2]) * (Cc[0] - A[0])) / 2;
    if (area < 1e-4) return;
    const t = this.n++;
    if (t >= this.ring.length) {
      const d = new Float64Array(this.d.length * 2); d.set(this.d); free(this.d); this.d = d;
      const r = new Uint8Array(this.ring.length * 2); r.set(this.ring); this.ring = r;
    }
    const d = this.d, o = t * FT;
    d[o] = A[0]; d[o + 1] = A[2]; d[o + 2] = B[0]; d[o + 3] = B[2]; d[o + 4] = Cc[0]; d[o + 5] = Cc[2];
    d[o + 6] = A[1]; d[o + 7] = B[1]; d[o + 8] = Cc[1];
    const minX = d[o + 9] = Math.min(A[0], B[0], Cc[0]), maxX = d[o + 10] = Math.max(A[0], B[0], Cc[0]);
    const minZ = d[o + 11] = Math.min(A[2], B[2], Cc[2]), maxZ = d[o + 12] = Math.max(A[2], B[2], Cc[2]);
    this.own.push(own); this.ring[t] = ring ? 1 : 0;
    const c0 = this.c;
    for (let i = Math.floor(minX / c0); i <= Math.floor(maxX / c0); i++)
      for (let j = Math.floor(minZ / c0); j <= Math.floor(maxZ / c0); j++) {
        const e = this.ne++;
        if (e >= this.item.length || e >= this.last.length) {
          const big = (a) => { const b = new Int32Array(e * 2); b.set(a); free(a); return b; };
          this.item = big(this.item); this.next = big(this.next); this.last = big(this.last);
        }
        this.item[e] = t; this.next[e] = -1;
        const h = this.first(i, j);
        if (h >= 0) { this.next[this.last[h]] = e; this.last[h] = e; continue; }
        const a = i - this.org, b = j - this.org, w = this.w;
        if (a >= 0 && b >= 0 && a < w && b < w) this.head[a * w + b] = e + 1; else this.m.set(i * 100003 + j, e);
        this.last[e] = e;
      }
  }
  // סוף הבנייה: חותכים את המערכים לגודל. אפשר להוסיף גם אחר כך (סופי הרשימות נשמרים)
  seal() {
    this.d = this.d.slice(0, Math.max(1, this.n) * FT); this.ring = this.ring.slice(0, Math.max(1, this.n));
    this.item = this.item.slice(0, Math.max(1, this.ne)); this.next = this.next.slice(0, Math.max(1, this.ne)); this.last = this.last.slice(0, Math.max(1, this.ne)); this.qs = null;
    return this;
  }
  view(t) {
    const d = this.d, o = t * FT;
    return { p: [[d[o], d[o + 1]], [d[o + 2], d[o + 3]], [d[o + 4], d[o + 5]]], y: [d[o + 6], d[o + 7], d[o + 8]],
      ym: (d[o + 6] + d[o + 7] + d[o + 8]) / 3, own: this.own[t], ring: this.ring[t] === 1, minX: d[o + 9], maxX: d[o + 10], minZ: d[o + 11], maxZ: d[o + 12] };
  }
  // כל הנקודות של המצולע Q מעבר לאחת הצלעות של המשולש (או עליה, עד עובי שערה) — אין חפיפה: כך כל מדרכה מול הכביש שלה
  apart(o, Q) {
    const d = this.d;
    for (let s = 0; s < 6; s += 2) {
      const n = s === 4 ? 0 : s + 2, ax = d[o + s], az = d[o + s + 1], ex = d[o + n] - ax, ez = d[o + n + 1] - az;
      let out = true;
      for (let i = 0; i < Q.length && out; i++) out = ex * (Q[i][1] - az) - ez * (Q[i][0] - ax) <= 1e-4;
      if (out) return true;
    }
    return false;
  }
  // Q, yb — רק משולשים בגובה yb (עד 1.5 מ') שבאמת יכולים לחפוף למצולע Q
  query(minX, maxX, minZ, maxZ, Q = null, yb = 0) {
    // (r4-load) חותמת במקום Set: כל משולש פעם אחת, אותו סדר — פי כמה מהר בבנייה
    const c0 = this.c, out = [], d = this.d;
    if (!this.qs || this.qs.length < this.ring.length) { this.qs = new Int32Array(this.ring.length); this.qn = 0; }
    const qs = this.qs, qn = ++this.qn;
    for (let i = Math.floor(minX / c0); i <= Math.floor(maxX / c0); i++)
      for (let j = Math.floor(minZ / c0); j <= Math.floor(maxZ / c0); j++) {
        for (let e = this.first(i, j); e >= 0; e = this.next[e]) {
          const t = this.item[e], o = t * FT;
          if (!(d[o + 10] >= minX && d[o + 9] <= maxX && d[o + 12] >= minZ && d[o + 11] <= maxZ) || qs[t] === qn) continue;
          qs[t] = qn;
          if (Q !== null && (Math.abs((d[o + 6] + d[o + 7] + d[o + 8]) / 3 - yb) > 1.5 || this.apart(o, Q))) continue;
          out.push(this.view(t));
        }
      }
    return out;
  }
  // הגובה של משטח הכביש בנקודה (null — לא על כביש)
  yAt(x, z, yNear, eps = 0) {
    const h = this.first(Math.floor(x / this.c), Math.floor(z / this.c));
    if (h < 0) return null;
    const d = this.d, item = this.item, next = this.next, any = yNear == null, yn = any ? 0 : +yNear;
    let best = 0, found = false;
    for (let e = h; e >= 0; e = next[e]) {
      const o = item[e] * FT;
      if (!(d[o + 10] >= x && d[o + 9] <= x && d[o + 12] >= z && d[o + 11] <= z)) continue;
      const ax = d[o], az = d[o + 1], bx = d[o + 2], bz = d[o + 3], cx = d[o + 4], cz = d[o + 5];
      const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(den) < 1e-9) continue;
      const w0 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / den;
      const w1 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / den;
      const w2 = 1 - w0 - w1;
      if (w0 < -eps || w1 < -eps || w2 < -eps) continue;
      const y = w0 * d[o + 6] + w1 * d[o + 7] + w2 * d[o + 8];
      if (!any && Math.abs(y - yn) > 1.2) continue;
      if (!found || (!any && Math.abs(y - yn) < Math.abs(best - yn))) { best = y; found = true; }
    }
    return found ? best : null;
  }
}
const cross2 = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
// חיתוך מצולע קמור בחצי מישור: keepLeft — שומרים את הצד שמשמאל ל-a→b
export function clipHalf(poly, a, b, keepLeft) {
  const out = [];
  const n = poly.length;
  if (!n) return out;
  // (r4-load) המרחק החתום של כל קודקוד מחושב פעם אחת (היה פעמיים)
  const k = keepLeft ? 1 : -1;
  const d0 = cross2(a, b, poly[0]) * k;
  let dq = d0;
  for (let i = 0; i < n; i++) {
    const last = i + 1 === n, P = poly[i], Q = poly[last ? 0 : i + 1], dp = dq;
    dq = last ? d0 : cross2(a, b, Q) * k;
    if (dp >= 0) out.push(P);
    if ((dp >= 0) !== (dq >= 0)) { const t = dp / (dp - dq); out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]); }
  }
  return out;
}
function polyArea(p) { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; }
// מצולע קמור פחות משולש (נגד כיוון השעון) → חלקים קמורים
export function subtractTri(poly, T) {
  const out = [];
  let rest = poly;
  for (let i = 0; i < 3 && rest.length >= 3; i++) {
    const a = T[i], b = T[(i + 1) % 3];
    const o = clipHalf(rest, a, b, false);
    if (o.length >= 3 && polyArea(o) > 0.003) out.push(o);
    rest = clipHalf(rest, a, b, true);
  }
  return out;
}
// (r4-load) מצולע קמור ∩ משולש — אותו חיתוך כמו שלוש קריאות ל-clipHalf(…, true), בשני מאגרים קבועים (עשרות אלפי
// בדיקות חפיפה בעליית המשחק, רובן "אין"). מחזיר את מספר הקודקודים; הנקודות — ב-clipTri.out: ‏[x0, z0, x1, z1, …]
let CA = new Float64Array(256), CB = new Float64Array(256);
export function clipTri(poly, T) {
  let n = poly.length;
  if (n * 2 + 16 > CA.length) { CA = new Float64Array(n * 4 + 32); CB = new Float64Array(n * 4 + 32); }
  let src = CA, dst = CB;
  for (let i = 0; i < n; i++) { src[i * 2] = poly[i][0]; src[i * 2 + 1] = poly[i][1]; }
  for (let e = 0; e < 3 && n >= 3; e++) {
    const a = T[e], b = T[e === 2 ? 0 : e + 1], ax = a[0], az = a[1], ex = b[0] - ax, ez = b[1] - az;
    const d0 = ex * (src[1] - az) - ez * (src[0] - ax);
    let dq = d0, m = 0;
    for (let i = 0; i < n; i++) {
      const last = i + 1 === n, k = last ? 0 : i * 2 + 2, px = src[i * 2], pz = src[i * 2 + 1], qx = src[k], qz = src[k + 1], dp = dq;
      dq = last ? d0 : ex * (qz - az) - ez * (qx - ax);
      if (dp >= 0) { dst[m++] = px; dst[m++] = pz; }
      if ((dp >= 0) !== (dq >= 0)) { const t = dp / (dp - dq); dst[m++] = px + (qx - px) * t; dst[m++] = pz + (qz - pz) * t; }
    }
    n = m >> 1;
    const w = src; src = dst; dst = w;
  }
  clipTri.out = src;
  return n;
}
export function interArea(poly, T) {
  const n = clipTri(poly, T), r = clipTri.out;
  if (n < 3) return 0;
  let s = 0;
  for (let i = 0; i < n; i++) { const a = i * 2, b = i + 1 === n ? 0 : a + 2; s += r[a] * r[b + 1] - r[b] * r[a + 1]; }
  return Math.abs(s) / 2;
}
const distSeg = (p, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2));
  return hypot2(a[0] + dx * t - p[0], a[1] + dz * t - p[1]);
};

// מדרכה אחת (מרובע): I0→I1 שפת הכביש, O0→O1 השפה החיצונית; b* — גובה הבסיס (פני הכביש), החלק העליון = b + CURB_H
// extra: style — דוגמת הריצוף (שכבה ב-ground_paint.js), u0 — המרחק לאורך הכביש בתחילת הקטע, curbPar (הצבע ב-[3])
function walkRec(g, I0, I1, O0, O1, bI0, bI1, bO0, bO1, sc, surf, down, own, extra = {}) {
  const len = hypot2(I1[0] - I0[0], I1[1] - I0[1]), u0 = extra.u0 || 0;
  const wd = Math.min(hypot2(O0[0] - I0[0], O0[1] - I0[1]), hypot2(O1[0] - I1[0], O1[1] - I1[1]));
  return { u0, u1: u0 + len, wd: Math.max(wd, 0.4), par: [surf, 1 + (extra.curbPar ? extra.curbPar[3] : 0), Math.max(wd, 0.4), extra.style || 0], g, I0, I1, O0, O1, bI0, bI1, bO0, bO1, sc, surf, down, own, curbPar: extra.curbPar || [K.CURB, 0, 3, 0], bank: extra.bank || null, ring: extra.ring ?? -1, corner: extra.corner === true };
}
// גב המדרכה: במקום מדרגה של 25 ס"מ מעל הקרקע — סוללת עפר/דשא משופעת. אותו מספר משולשים כמו הדופן
export const BANK = { suburbs: [K.GRASS, C.grass], rural: [K.GRASS, C.grass], sports: [K.GRASS, C.grass], hills: [K.GRASS, col('#A8996A')] }; // בגבעות — עשב יבש (K.DIRT נחשב שול של כביש)
function bankFace(g, w, H) {
  const P = [[w.O0, w.I0, w.bO0], [w.O1, w.I1, w.bO1]].map(([o, i, y]) => {
    const l = Math.hypot(o[0] - i[0], o[1] - i[1]) || 1, x = o[0] + ((o[0] - i[0]) / l) * BANK_W, z = o[1] + ((o[1] - i[1]) / l) * BANK_W;
    return [[o[0], y + CURB_H - 0.01, o[1]], [x, H(x, z) - 0.03, z]];
  });
  if (P.some(([t, b]) => t[1] - b[1] < 0.05 || t[1] - b[1] > 0.6)) return false; // הקרקע גבוהה או נופלת — נשארת הדופן
  upQuad(g, P[0][0], P[1][0], P[1][1], P[0][1], w.bank[1], [w.bank[0], 0, 3, 0]);
  return true;
}
function emitWalk(w, ctx) {
  const { g } = w;
  const quad = [w.I0, w.I1, w.O1, w.O0];
  const minX = Math.min(w.I0[0], w.I1[0], w.O0[0], w.O1[0]), maxX = Math.max(w.I0[0], w.I1[0], w.O0[0], w.O1[0]);
  const minZ = Math.min(w.I0[1], w.I1[1], w.O0[1], w.O1[1]), maxZ = Math.max(w.I0[1], w.I1[1], w.O0[1], w.O1[1]);
  const yb = (w.bI0 + w.bI1 + w.bO0 + w.bO1) / 4;
  const ix = (w.I0[0] + w.I1[0] + w.O0[0] + w.O1[0]) / 4, iz = (w.I0[1] + w.I1[1] + w.O0[1] + w.O1[1]) / 4;
  // מרובע לא קמור / מתהפך (פינה בין זרועות חופפות) → שני משולשים
  const c0 = cross2(quad[0], quad[1], quad[2]), c1 = cross2(quad[1], quad[2], quad[3]), c2 = cross2(quad[2], quad[3], quad[0]), c3 = cross2(quad[3], quad[0], quad[1]);
  const convex = (c0 > 1e-6 && c1 > 1e-6 && c2 > 1e-6 && c3 > 1e-6) || (c0 < -1e-6 && c1 < -1e-6 && c2 < -1e-6 && c3 < -1e-6);
  let pieces = convex ? [quad] : [[w.I0, w.I1, w.O1], [w.I0, w.O1, w.O0]].filter((t) => polyArea(t) > 1e-4);
  const cut = [];
  for (const t of ctx.FP.query(minX, maxX, minZ, maxZ, quad, yb)) { // (בלי מעבר בגובה אחר — גשר)
    if (t.ring && t.own === w.ring) continue;            // הטבעת של אותה כיכר (האספלט שלה נכנס מעט מתחת לפינות)
    if (pieces.some((p) => interArea(p, t.p) > 0.02)) cut.push(t);
  }
  if (!pieces.length) return;
  // קצה צדדי של מדרכה שהשכנה שלה נחתכה (יש שם כביש) — צריך דופן
  const sideOpen = (P, Q, px, pz) => {
    const mx = (P[0] + Q[0]) / 2, mz = (P[1] + Q[1]) / 2;
    let dx = mx - px, dz = mz - pz; const l = hypot2(dx, dz) || 1; dx /= l; dz /= l;
    return ctx.FP.yAt(mx + dx * 0.2, mz + dz * 0.2, yb) != null;
  };
  if (!cut.length && convex) {
    // המסלול הרגיל — בדיוק כמו קודם
    vface(g, [w.I0[0], w.bI0, w.I0[1]], [w.I1[0], w.bI1, w.I1[1]], CURB_H, ix, iz, w.curbPar, C.curb, w.u0, w.u1);
    const a = [w.I0[0], w.bI0 + CURB_H, w.I0[1]], b = [w.I1[0], w.bI1 + CURB_H, w.I1[1]], c = [w.O1[0], w.bO1 + CURB_H, w.O1[1]], d = [w.O0[0], w.bO0 + CURB_H, w.O0[1]];
    up(g, a, b, c, w.sc, w.par, [w.u0, 0], [w.u1, 0], [w.u1, w.wd]); up(g, a, c, d, w.sc, w.par, [w.u0, 0], [w.u1, w.wd], [w.u0, w.wd]);
    if (ctx.need(minX, maxX, minZ, maxZ)) { const an = Math.atan2(b[2] - a[2], b[0] - a[0]); ctx.WK.add(a, b, c, an); ctx.WK.add(a, c, d, an); }
    if (!(w.bank && bankFace(g, w, ctx.H))) vface(g, [w.O0[0], w.bO0 - w.down, w.O0[1]], [w.O1[0], w.bO1 - w.down, w.O1[1]], CURB_H + w.down, ix, iz, [K.CURB, 0, 3, 3], C.back); // הדופן החיצונית: אבן כהה — הלבנה זהרה בלילה מתחת לפנסים
    if (sideOpen(w.I0, w.O0, ix, iz)) vface(g, [w.I0[0], w.bI0, w.I0[1]], [w.O0[0], w.bO0, w.O0[1]], CURB_H, ix, iz, w.curbPar, C.curb);
    if (sideOpen(w.I1, w.O1, ix, iz)) vface(g, [w.I1[0], w.bI1, w.I1[1]], [w.O1[0], w.bO1, w.O1[1]], CURB_H, ix, iz, w.curbPar, C.curb);
    return;
  }
  // חיתוך: המרובע פחות כל משולשי הכביש שחופפים
  for (const t of cut) {
    const next = [];
    for (const p of pieces) { if (interArea(p, t.p) > 1e-4) next.push(...subtractTri(p, t.p)); else next.push(p); }
    pieces = next;
    if (!pieces.length) break;
  }
  // גובה הבסיס בנקודה: אינטרפולציה בין השפה הפנימית לחיצונית
  const yOf = (x, z) => {
    const dI = distSeg([x, z], w.I0, w.I1), dO = distSeg([x, z], w.O0, w.O1);
    const v = dI + dO > 1e-6 ? dI / (dI + dO) : 0;
    const mx0 = (w.I0[0] + w.O0[0]) / 2, mz0 = (w.I0[1] + w.O0[1]) / 2, mx1 = (w.I1[0] + w.O1[0]) / 2, mz1 = (w.I1[1] + w.O1[1]) / 2;
    const dx = mx1 - mx0, dz = mz1 - mz0, l2 = dx * dx + dz * dz || 1e-9;
    const u = Math.max(0, Math.min(1, ((x - mx0) * dx + (z - mz0) * dz) / l2));
    return (w.bI0 + (w.bI1 - w.bI0) * u) * (1 - v) + (w.bO0 + (w.bO1 - w.bO0) * u) * v;
  };
  const onLine = (P, Q, a, b) => distSeg(P, a, b) < 0.03 && distSeg(Q, a, b) < 0.03;
  // בלי רסיסים: חתיכה קטנה או צרה מדי (פחות מ-15 ס"מ) לא נבנית
  pieces = pieces.filter((p) => {
    const A = polyArea(p);
    let per = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; per += hypot2(b[0] - a[0], b[1] - a[1]); }
    const wd = (2 * A) / per;
    return A > 0.05 && wd > 0.15 && !(A < 1.5 && wd < 0.45);
  });
  for (const p of pieces) {
    // (סבב 5) קודקוד על קו החיתוך יושב על הכביש שחתך אותו: הבסיס = פני הכביש שם (אבן שפה של 15 ס"מ בדיוק). האינטרפולציה
    // בין השפה הפנימית לחיצונית (שמורמת לקרקע במדרון) השאירה את האבן עד 7 ס"מ מעל הכביש — סדק מתחת לאבן
    const Y = p.map((q) => {
      const y0 = yOf(q[0], q[1]), yr = ctx.FP.yAt(q[0], q[1], y0, 1e-3);
      return yr != null && Math.abs(yr - y0) < 0.3 ? yr : y0;
    });
    const cxp = p.reduce((s, q) => s + q[0], 0) / p.length, czp = p.reduce((s, q) => s + q[1], 0) / p.length;
    // (r4-gfx-streets) (אורך, מרחק מהשפה) לכל קודקוד — ראש אבן השפה והפסים בשיידר
    const F = p.map((q) => { const dx = w.I1[0] - w.I0[0], dz = w.I1[1] - w.I0[1], l = Math.hypot(dx, dz) || 1; return [w.u0 + ((q[0] - w.I0[0]) * dx + (q[1] - w.I0[1]) * dz) / l, distSeg(q, w.I0, w.I1)]; });
    for (let i = 1; i + 1 < p.length; i++)
      up(g, [p[0][0], Y[0] + CURB_H, p[0][1]], [p[i][0], Y[i] + CURB_H, p[i][1]], [p[i + 1][0], Y[i + 1] + CURB_H, p[i + 1][1]], w.sc, w.par, F[0], F[i], F[i + 1]);
    if (ctx.need(minX, maxX, minZ, maxZ)) { const an = Math.atan2(w.I1[1] - w.I0[1], w.I1[0] - w.I0[0]); for (let i = 1; i + 1 < p.length; i++) ctx.WK.add([p[0][0], Y[0] + CURB_H, p[0][1]], [p[i][0], Y[i] + CURB_H, p[i][1]], [p[i + 1][0], Y[i + 1] + CURB_H, p[i + 1][1]], an); }
    for (let i = 0; i < p.length; i++) {
      const k = (i + 1) % p.length, P = p[i], Q = p[k];
      if (hypot2(Q[0] - P[0], Q[1] - P[1]) < 0.02) continue;
      if (onLine(P, Q, w.I0, w.O0) || onLine(P, Q, w.I1, w.O1)) {                  // ממשיכה במדרכה הבאה (אלא אם שם כביש)
        if (sideOpen(P, Q, cxp, czp)) vface(g, [P[0], Y[i], P[1]], [Q[0], Y[k], Q[1]], CURB_H, cxp, czp, w.curbPar, C.curb);
        continue;
      }
      if (onLine(P, Q, w.O0, w.O1)) { vface(g, [P[0], Y[i] - w.down, P[1]], [Q[0], Y[k] - w.down, Q[1]], CURB_H + w.down, cxp, czp, [K.CURB, 0, 3, 3], C.back); continue; }
      // שפת הכביש (המקורית או קו החיתוך) — אבן שפה
      vface(g, [P[0], Y[i], P[1]], [Q[0], Y[k], Q[1]], CURB_H, cxp, czp, w.curbPar, C.curb, F[i][0], F[k][0]);
    }
  }
}
// דופן אנכית שפונה הרחק מנקודה בתוך המדרכה (ix, iz)
function vface(g, a, b, h, ix, iz, par = [K.CURB, 0, 3, 0], colr = C.curb, ua = 0, ub = null) { sideFace(g, a, b, h, ix, iz, true, par, colr, ua, ub); }

// מעברי החצייה וקווי העצירה: רק במקום שכולו על משטח כביש, בגובה המשטח עצמו; מעבר חצייה שעולה על מעבר של זרוע אחרת
// (צמתים קרובים) — לא נבנה כולו; קו עצירה שעולה על מעבר חצייה — לא נבנה
function* emitMarks(ctx) {
  const bands = new FootGrid(6);
  const onRoad = (m) => {
    const pts = [...m.p, [(m.p[0][0] + m.p[2][0]) / 2, (m.p[0][1] + m.p[2][1]) / 2]];
    const ys = [];
    for (const p of pts) { const y = ctx.FP.yAt(p[0], p[1], m.y, 0.002); if (y == null) return null; ys.push(y); }
    return ys;
  };
  const clash = (band, arm) => {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of band) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
    for (const t of bands.query(minX, maxX, minZ, maxZ)) if (t.own !== arm && interArea(band, t.p) > 0.15) return true;
    return false;
  };
  // (r2-roads-clean) פס ארוך (קו עצירה לרוחב הכביש, פס של מעבר חצייה) נחתך לחתיכות של עד 1.5 מ', וכל קודקוד לוקח את
  // הגובה של המשטח עצמו מתחתיו: משטח הצומת הוא מניפה של משולשים גדולים, ו"מיתר" ישר של 5–8 מ' שקע מתחתיו עד 4 ס"מ
  const put = (m, ys) => {
    let [A, Bp, Cp, D] = m.p, [ya, yb, yc, yd] = ys;
    if (Math.hypot(Bp[0] - A[0], Bp[1] - A[1]) < Math.hypot(Cp[0] - Bp[0], Cp[1] - Bp[1])) { [A, Bp, Cp, D] = [Bp, Cp, D, A]; [ya, yb, yc, yd] = [yb, yc, yd, ya]; }
    const pt = (P, Q, yP, yQ, t) => { const x = P[0] + (Q[0] - P[0]) * t, z = P[1] + (Q[1] - P[1]) * t, y0 = yP + (yQ - yP) * t; const y = t === 0 || t === 1 ? y0 : ctx.FP.yAt(x, z, y0); return [x, (y ?? y0) + 0.016, z]; };
    // רק כשהמיתר באמת סוטה מהמשטח (יותר מ-6 מ"מ ברבע/חצי/שלושת רבעי האורך) — אחרת חתיכה אחת (בלי משולשים מיותרים)
    const sag = (P, Q, yP, yQ) => Math.max(...[0.25, 0.5, 0.75].map((t) => Math.abs(pt(P, Q, yP, yQ, t)[1] - 0.016 - (yP + (yQ - yP) * t))));
    const k = Math.max(sag(A, Bp, ya, yb), sag(D, Cp, yd, yc)) > 0.006 ? Math.max(1, Math.ceil(Math.hypot(Bp[0] - A[0], Bp[1] - A[1]) / 1.5)) : 1;
    for (let i = 0; i < k; i++) {
      const t0 = i / k, t1 = (i + 1) / k;
      upQuad(m.g, pt(A, Bp, ya, yb, t0), pt(A, Bp, ya, yb, t1), pt(D, Cp, yd, yc, t1), pt(D, Cp, yd, yc, t0), C.white, [K.PLAIN, 0, 3, 0]);
    }
  };
  let nm = 0;
  for (const x of ctx.xmarks) {
    if ((++nm & 15) === 0) yield;
    if (!x.band) continue;
    if (clash(x.band, x.arm)) continue;
    let n = 0;
    for (const m of x.stripes) { const ys = onRoad(m); if (ys) { put(m, ys); n++; } }
    if (n) { const B = x.band.map((p) => [p[0], 0, p[1]]); bands.add(B[0], B[1], B[2], x.arm); bands.add(B[0], B[2], B[3], x.arm); if (x.ped) ctx.cross.push(x.ped); }
  }
  for (const m of ctx.xmarks) {
    if ((++nm & 15) === 0) yield;
    if (m.band) continue;
    if (clash(m.p, m.arm)) continue;
    const ys = onRoad(m);
    if (ys) put(m, ys);
  }
}

// (r4-gfx-streets) הנתיבים לכל סוג כביש (לשני הכיוונים), ודוגמת הריצוף לפי השכונה (שכבות ב-street/ground_paint.js):
// גרניט במרכז ובשדה התעופה, אבן משתלבת בפרברים, גלים בטיילת ובמרינה, אבן ירושלמית בעיר העתיקה
// שפה כחולה-לבנה (חניה מוסדרת) בצד הזה של הכביש — רק איפה שיש באמת שורת חניה (shared/parking.js)
const PAINTED = new Set(['downtown', 'suburbs', 'marina']);
export const blueCurb = (q, side) => PAINTED.has(q.dist) && q.sw >= 2.4 && !q.struct && parkSide(q.e, q.dist, side);
// נקודה וכיוון במרחק s לאורך הרצועה
export function drawAt(q, s) {
  const S = q.draw; let i = 0;
  for (let hi = S.length - 2; i < hi;) { const m = (i + hi) >> 1; if (S[m + 1].s < s) i = m + 1; else hi = m; } // הראשון ש-S[i + 1].s >= s
  const a = S[i], b = S[i + 1], f = (s - a.s) / (b.s - a.s || 1), L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, tx: (b.x - a.x) / L, tz: (b.z - a.z) / L };
}
// מקומות החניה לאורך המדרכות (כולם על הכביש): [{q, side, s, x, z, fx, fz}] — לסימון (markings) ולמכוניות (street/parked.js).
// לא ליד צומת, לא בתחנת אוטובוס, ולא במקום שכביש אחר עובר בו
export function parkBays(net, world, H) {
  if (net.bays) return net.bays;
  const stops = busStops(world || {}), out = net.bays = [], G = 40, grid = new Map();
  for (const q of net.E) for (const p of q.draw || []) { const k = Math.floor(p.x / G) * 100003 + Math.floor(p.z / G), l = grid.get(k); if (l) l.push([q, p]); else grid.set(k, [[q, p]]); }
  const busy = (q, x, z) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = grid.get((Math.floor(x / G) + i) * 100003 + Math.floor(z / G) + j); if (l) for (let k = 0; k < l.length; k++) { const o = l[k][0], p = l[k][1]; if (o !== q && hypot2(p.x - x, p.z - z) < o.hw + 3.2 && !(p.deck != null && p.deck > H(x, z) + 3.5)) return true; } } return false; };
  for (const q of net.E) {
    const S = q.draw; if (!S || S.length < 2 || !(q.sw >= 2.4) || q.struct || q.alley || q.race) continue;
    for (const side of [-1, 1]) {
      if (!parkSide(q.e, q.dist, side)) continue;
      const s0 = S[0].s + (side > 0 ? PARK_IN : PARK_END), s1 = S[S.length - 1].s - (side > 0 ? PARK_END : PARK_IN), n = Math.floor((s1 - s0) / BAY_L);
      if (n < 1) continue;
      const first = (s0 + s1 - n * BAY_L) / 2;
      const o = (q.hw - BAY_W / 2) * side, near = stops.filter((b) => { const m = drawAt(q, (s0 + s1) / 2); return Math.hypot(b.x - m.x, b.z - m.z) < (s1 - s0) / 2 + 60; });
      for (let k = 0; k < n; k++) {
        const s = first + (k + 0.5) * BAY_L, p = drawAt(q, s), pa = drawAt(q, s - BAY_L * 0.7), pb = drawAt(q, s + BAY_L * 0.7);
        if (Math.abs(pa.tx * pb.tz - pa.tz * pb.tx) > 0.16) continue;    // עיקול חד — רכב ישר לא נכנס למקום
        // מי שיוצא מעיקול מתרחב לכיוון השפה: אין מקומות ב-18 המ' שאחריו, בכיוון הנסיעה של הצד הזה
        let wide = false; for (const u of [-5, 5, 9, 13, 18]) { const c = drawAt(q, s - side * u); if (Math.abs(c.tx * p.tz - c.tz * p.tx) > 0.22) { wide = true; break; } }
        if (wide) continue;
        const x = p.x - p.tz * o, z = p.z + p.tx * o;
        if (near.some((b) => Math.hypot(b.x - x, b.z - z) < STOP_GAP + BAY_L / 2) || busy(q, x, z)) continue;
        out.push({ q, side, s, x, z, fx: p.tx * side, fz: p.tz * side });
      }
    }
  }
  for (const b of out) (b.q.bays || (b.q.bays = [])).push(b);
  return out;
}
const LANES = { highway: 6, avenue: 4, street: 2, lane: 2 };
function paveStyle(q) {
  if (q.dist === 'oldtown') return 4;
  if (q.e.tag === 'promenade' || q.dist === 'marina') return 5;
  return q.dist === 'suburbs' || q.dist === 'hills' || q.dist === 'rural' || q.dist === 'sports' ? 3 : 2;
}
const CURB_PAR = [0, 1, 2].map((c) => [K.CURB, 0, 3, c]); // צבע אבן השפה: רגילה, אדום-לבן, כחול-לבן
// הרצועה: אספלט + שוליים + אבן שפה + מדרכה + דופן חיצונית
function ribbon(q, g, env, ctx) {
  const S = q.draw;
  const hw = q.hw, sw = q.sw;
  // (r4-gfx-streets) נתיבים ורוחב לשיידר: פסי צמיגים במרכז כל נתיב, תעלה ליד אבן השפה (רוחב שלילי — שוליים בלי מדרכה)
  const par = q.surf === K.ASPHALT && !q.race ? [q.surf, LANES[q.e.cls] || 2, 3, (sw > 0 ? 2 : -2) * hw] : [q.surf, 0, 3, q.surf === K.STONE && q.alley ? -2 * hw : 0];
  const style = paveStyle(q);
  const rows = S.map((p) => {
    const [rx, rz] = rot(p.tx, p.tz);
    const L = [p.x - rx * hw, p.z - rz * hw], Rr = [p.x + rx * hw, p.z + rz * hw];
    // (סבב 5) לפני גשר — החתך נעשה שטוח בהדרגה (flat, ראו prepareRoads)
    const land = p.deck == null && p.hL != null; // הגבהים כבר חושבו ב-prepareRoads
    const hL = land ? p.hL + ROAD_LIFT : yAt(env, p.deck, L[0], L[1]), hR = land ? p.hR + ROAD_LIFT : yAt(env, p.deck, Rr[0], Rr[1]);
    const lf = p.lift || 0;
    const fl = p.flat && land ? p.flat : 0;
    const yL = hL + (fl ? fl * (p.hC - p.hL) : 0) + lf, yR = hR + (fl ? fl * (p.hC - p.hR) : 0) + lf;
    return { p, rx, rz, L, R: Rr, yL, yR, yC: (yL + yR) / 2 + (p.crown || 0) };
  });
  const own = { e: q.e.id };
  for (let i = 0; i + 1 < rows.length; i++) {
    const a = rows[i], b = rows[i + 1];
    if (a.p.gap) continue;
    // u = אורך (מ'), v = רוחב (מ' מהשול השמאלי) — לפסי הצמיגים
    const A = [a.L[0], a.yL, a.L[1]], Bq = [b.L[0], b.yL, b.L[1]], Cq = [b.R[0], b.yR, b.R[1]], D = [a.R[0], a.yR, a.R[1]];
    if (a.p.crown || b.p.crown) {
      // (סבב 5) חתך "גגון": שני מרובעים עם קודקוד אמצע
      const Ma = [a.p.x, a.yC, a.p.z], Mb = [b.p.x, b.yC, b.p.z];
      upQuadF(g, A, Bq, Mb, Ma, q.color, par, [a.p.s, 0], [b.p.s, 0], [b.p.s, hw], [a.p.s, hw]);
      upQuadF(g, Ma, Mb, Cq, D, q.color, par, [a.p.s, hw], [b.p.s, hw], [b.p.s, hw * 2], [a.p.s, hw * 2]);
      ctx.FP.add(A, Bq, Mb, own); ctx.FP.add(A, Mb, Ma, own); ctx.FP.add(Ma, Mb, Cq, own); ctx.FP.add(Ma, Cq, D, own);
      continue;
    }
    upQuadF(g, A, Bq, Cq, D, q.color, par, [a.p.s, 0], [b.p.s, 0], [b.p.s, hw * 2], [a.p.s, hw * 2]);
    ctx.FP.add(A, Bq, Cq, own); ctx.FP.add(A, Cq, D, own);
  }
  // נורמל למעלה: quadAuto לפי הסדר; מוודאים — הסדר L(a)→L(b)→R(b)→R(a) עם R מימין לכיוון: פונה למעלה
  if (sw > 0) {
    const surf = q.alley ? K.STONE : (q.dist === 'oldtown' ? K.STONE : K.PAVERS);
    const sc = surf === K.STONE ? C.stone : C.pavers;
    const paint = (q.e.cls === 'street' || q.e.cls === 'avenue') && PAINTED.has(q.dist);
    for (const side of [-1, 1]) {
      for (let i = 0; i + 1 < rows.length; i++) {
        const a = rows[i], b = rows[i + 1];
        if (a.p.gap) continue;
        const ia = side > 0 ? a.R : a.L, ib = side > 0 ? b.R : b.L;
        const yia = side > 0 ? a.yR : a.yL, yib = side > 0 ? b.yR : b.yL;
        const oa = [ia[0] + a.rx * sw * side, ia[1] + a.rz * sw * side], ob = [ib[0] + b.rx * sw * side, ib[1] + b.rz * sw * side];
        // אבן שפה (הדופן) — צבועה לפעמים
        // (r4-gfx-streets: רציף ולא אקראי) אדום-לבן ליד הצמתים, כחול-לבן (חניה) באמצע חלק מהרחובות
        const cp = !paint ? 0 : i < 2 || i > rows.length - 4 ? 1 : blueCurb(q, side) ? 2 : 0;
        // השפה החיצונית: ביבשה — לא שוקעת בקרקע; על הסיפון — בגובה הפנימית (ובקצה שמתחבר ליבשה — עוברת בהדרגה לכלל של היבשה)
        const gy = (r, P, y) => {
          const land = Math.max(y, env.H(P[0], P[1]) + ROAD_LIFT);
          return r.p.deck != null ? y : r.p.flat ? land + r.p.flat * (y - land) : land;
        };
        const yoa = gy(a, oa, yia), yob = gy(b, ob, yib);
        // (סבב 5) הדופן החיצונית יורדת עד הקרקע שמעבר לשפה (קיר קטן) — במדרון שיורד מהמדרכה לא נשאר רווח מתחתיה
        // (רק כשהשפה כבר מעל הקרקע שתחתיה — אחרת הדופן הרגילה, 0.5 מ', מספיקה)
        const need = (y, yi, P, r) => (y - yi < 0.02 && y > env.H(P[0], P[1]) + ROAD_LIFT + 0.05 ? y - env.H(P[0] + r.rx * 0.4 * side, P[1] + r.rz * 0.4 * side) + 0.3 : 0);
        const down = a.p.deck != null ? 1.2 : Math.min(4, Math.max(0.5, need(yoa, yia, oa, a), need(yob, yib, ob, b)));
        ctx.walks.push(walkRec(g, ia, ib, oa, ob, yia, yib, yoa, yob, sc, surf, down, own, { curbPar: CURB_PAR[cp], style, u0: a.p.s, bank: down <= 0.5 && a.p.deck == null && b.p.deck == null ? BANK[q.dist] : null }));
      }
    }
  } else {
    // בלי מדרכה: שוליים (חצץ/בטון) בכביש מהיר, דופן קטנה בשאר. (סבב 5) על גשר — רצועת שפה של 0.6 מ', ובגישה אליו השוליים מצטמצמים בהדרגה
    const shwAt = (r) => (q.shoulder && !q.struct ? 0.6 + 1.0 * flareF(q, r.p.s) : 0.6);
    const sc = q.shoulder ? C.concrete : q.surf === K.STONE ? C.stone : q.surf === K.DIRT ? C.dirt : col('#8d8a80');
    for (const side of [-1, 1]) {
      for (let i = 0; i + 1 < rows.length; i++) {
        const a = rows[i], b = rows[i + 1];
        const ia = side > 0 ? a.R : a.L, ib = side > 0 ? b.R : b.L;
        const yia = side > 0 ? a.yR : a.yL, yib = side > 0 ? b.yR : b.yL;
        const wa = shwAt(a), wb = shwAt(b);
        const oa = [ia[0] + a.rx * wa * side, ia[1] + a.rz * wa * side], ob = [ib[0] + b.rx * wb * side, ib[1] + b.rz * wb * side];
        const dropA = a.p.deck != null ? 0 : 0.25, dropB = b.p.deck != null ? 0 : 0.25;
        // השפה החיצונית: יורדת לקרקע כשהיא נמוכה; (סבב 5) כשהקרקע גבוהה (חפירה) — עולה אליה (עד 0.8 מ') במקום להיקבר בה
        // ובמדרון שיורד מהשוליים — השפה יורדת אל מתחת לקרקע שמעבר לה (בלי רווח מתחת לשפה; בלי משולשים נוספים)
        const outY = (y, P, drop, r) => {
          const land = env.H(P[0], P[1]) + ROAD_LIFT;
          if (land > y + 0.05) return Math.min(land - 0.05, y + 0.8);
          // (השטח שמשחק מצייר שוקע 0.22 מ' עד 1.2 מ' מעבר לאספלט — השפה יורדת עד מתחתיו)
          return Math.min(land - drop, env.H(P[0] + r.rx * 0.6 * side, P[1] + r.rz * 0.6 * side) + ROAD_LIFT - 0.4);
        };
        const yoa = a.p.deck != null ? yia : outY(yia, oa, dropA, a);
        const yob = b.p.deck != null ? yib : outY(yib, ob, dropB, b);
        const k = q.shoulder ? K.CONCRETE : q.surf;
        upQuad(g, [ia[0], yia, ia[1]], [ib[0], yib, ib[1]], [ob[0], yob, ob[1]], [oa[0], yoa, oa[1]], sc, [k, 0, 3, 0]);
        // (r3-pedestrians) השוליים של כביש מהיר — בטביעת רגל נפרדת (רצועת השפה הצרה של כביש רגיל יורדת אל הקרקע — לא) (לא ב-FP: המדרכות והעמודים לא נחתכים לפיהם); השטחים נחתכים גם לפיהן
        if (ctx.SH && q.shoulder && !q.struct) { ctx.SH.add([ia[0], yia, ia[1]], [ib[0], yib, ib[1]], [ob[0], yob, ob[1]], own); ctx.SH.add([ia[0], yia, ia[1]], [ob[0], yob, ob[1]], [oa[0], yoa, oa[1]], own); }
      }
    }
  }
}

// (סבב 5) כביש מהיר לפני גשר: 0 בנקודת החיבור לגשר → 1 אחרי 24 מ' (השוליים והמעקה מתרחבים בהדרגה)
function flareF(q, s) {
  const sm = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  let f = 1;
  if (q.flareA) f = Math.min(f, sm(s / 24));
  if (q.flareB) f = Math.min(f, sm((q.L - s) / 24));
  return f;
}

const SQ = new Float64Array(12); // ארבע הפינות של קטע הרצועה (line)
// קו סימון לאורך הרצועה: off — היסט מהמרכז (ימינה +), w — רוחב, dash/gap — 0 = רציף
function line(q, g, env, off, w, dash, gap, colr, r0 = null, r1 = null) {   // r0..r1 — רק בקטע הזה (מ' לאורך)
  const S = q.draw;
  const par = [K.PLAIN, 0, 3, 0];
  // (סבב 4) הגובה של הקו = פני הרצועה עצמה (ליניארי בין שתי השפות, כמו המשולשים), לא הקרקע בנקודה —
  // בכביש רחב על גבעה הקווים שקעו מתחת לאספלט או ריחפו מעליו
  const edgeY = (smp) => {
    if (smp.yl == null) {
      const [rx, rz] = rot(smp.tx, smp.tz);
      const lx = smp.x - rx * q.hw, lz = smp.z - rz * q.hw, Rx = smp.x + rx * q.hw, Rz = smp.z + rz * q.hw;
      // (סבב 5) כמו ב-ribbon: הגבהים מ-prepareRoads, חתך שטוח לפני גשר (flat), הגבהה (lift)
      const land = smp.deck == null && smp.hL != null, fl = smp.flat && land ? smp.flat : 0;
      smp.yl = (land ? smp.hL + ROAD_LIFT + (fl ? fl * (smp.hC - smp.hL) : 0) : yAt(env, smp.deck, lx, lz)) + (smp.lift || 0);
      smp.yr = (land ? smp.hR + ROAD_LIFT + (fl ? fl * (smp.hC - smp.hR) : 0) : yAt(env, smp.deck, Rx, Rz)) + (smp.lift || 0);
      smp.crn = smp.crown || 0;
    }
    return smp;
  };
  const fOf = (o) => Math.max(0, Math.min(1, (o + q.hw) / (2 * q.hw)));
  // (סבב 5) כל קטע של הרצועה הוא שני משולשים על האלכסון L(a)→R(b) (במרחב t לאורך / f לרוחב: t = f). כל קודקוד של
  // הקו — מהמפה של המשולש שהוא עליו (מיקום וגובה), לא אינטרפולציה בין השפות: בקטע "מפותל" (שיפוע רוחבי שמשתנה)
  // על מדרון הקו ריחף עד 0.2 מ' מעל האספלט או שקע עד 0.4 מ' מתחתיו, ובעיקול "ברח" עד 15 ס"מ אל מחוץ לשפה
  const corner = (o, smp, side) => { const rx = -smp.tz, rz = smp.tx; SQ[o] = smp.x + rx * q.hw * side; SQ[o + 1] = side < 0 ? smp.yl : smp.yr; SQ[o + 2] = smp.z + rz * q.hw * side; };
  // (סבב 5) בקטע עם crown (חתך "גגון") הרצועה היא שני מרובעים עם קודקוד אמצע — כל חצי עם האלכסון שלו
  const crowned = (a, b) => !!(a.crn || b.crn);
  const midP = (o, smp) => { SQ[o] = smp.x; SQ[o + 1] = (smp.yl + smp.yr) / 2 + (smp.crn || 0); SQ[o + 2] = smp.z; };
  // המרובע ב-SQ: ‏La, Lb, Rb, Ra (שלושה מספרים לכל פינה); half — הקטע כולו / החצי השמאלי / הימני של חתך "גגון"
  const load = (a, b, half) => {
    if (half === 2) { midP(0, a); midP(3, b); } else { corner(0, a, -1); corner(3, b, -1); }
    if (half === 1) { midP(6, b); midP(9, a); } else { corner(6, b, 1); corner(9, a, 1); }
  };
  const at3 = (k, t, ff) => (t >= ff ? SQ[k] + (SQ[k + 3] - SQ[k]) * t + (SQ[k + 6] - SQ[k + 3]) * ff : SQ[k] + (SQ[k + 9] - SQ[k]) * ff + (SQ[k + 6] - SQ[k + 9]) * t);
  const onSurf = (t, ff) => [at3(0, t, ff), at3(1, t, ff) + 0.015, at3(2, t, ff)];
  const F0 = fOf(off - w / 2), F1 = fOf(off + w / 2);
  const piece = (a, b, t0, t1) => {
    const cr = crowned(a, b), h0 = !cr ? 0 : F0 <= 0.5 ? 1 : 2, h1 = !cr ? 0 : F1 <= 0.5 ? 1 : 2;
    const f0 = h0 === 0 ? F0 : h0 === 1 ? F0 * 2 : F0 * 2 - 1, f1 = h1 === 0 ? F1 : h1 === 1 ? F1 * 2 : F1 * 2 - 1;
    load(a, b, h0);
    const p0 = onSurf(t0, f0), p1 = onSurf(t1, f0);
    if (h1 !== h0) load(a, b, h1);
    upQuad(g, p0, p1, onSurf(t1, f1), onSurf(t0, f1), colr, par);
  };
  const quadSeg = (a, b, sa, sb) => {
    // a,b — דגימות; sa,sb — מרחקים בתוך הקטע (לחתיכת מקף)
    if (a.gap) return;
    edgeY(a); edgeY(b);
    const span = b.s - a.s || 1;
    const ta = (sa - a.s) / span, tb = (sb - a.s) / span, fc = fOf(off);
    // הקו חוצה את האלכסון ובקטע יש פיתול של ממש — שתי חתיכות, כל אחת על המשולש שלה
    if (crowned(a, b)) {
      const lf = fc <= 0.5 ? fc * 2 : fc * 2 - 1; // האלכסון של החצי שהקו עליו
      if (ta < lf - 0.02 && tb > lf + 0.02) { piece(a, b, ta, lf); piece(a, b, lf, tb); } else piece(a, b, ta, tb);
      // (r2-roads-clean) הסף 3.5 ס"מ → 6 מ"מ: הקו מורם 1.5 ס"מ בלבד, ובפיתול של 1.5–3.5 ס"מ הוא שקע מתחת לאספלט
      // (r5) גם עיקול בעלייה "מפתל" את הקטע: הקו שחוצה את האלכסון בדרך הגבעה שקע עד 1.2 ס"מ מתחת לאספלט
    } else if ((Math.abs(a.yl - a.yr - (b.yl - b.yr)) + Math.abs(a.tx * b.tz - a.tz * b.tx) * q.hw * Math.abs(b.yl + b.yr - a.yl - a.yr) / span) * fc * (1 - fc) > 0.006 && ta < fc - 0.02 && tb > fc + 0.02) { piece(a, b, ta, fc); piece(a, b, fc, tb); } else piece(a, b, ta, tb);
  };
  // (r2-roads-clean) בקצה שנגמר בצומת הקו נעצר מטר לפני הפה — לא נכנס לקו העצירה / למעבר החצייה שעל הזרוע
  const inA = q._inA || 0, inB = q._inB || 0;
  if (!dash && !inA && !inB && r0 == null) {
    for (let i = 0; i + 1 < S.length; i++) quadSeg(S[i], S[i + 1], S[i].s, S[i + 1].s);
    return;
  }
  const s0 = r0 ?? S[0].s + inA, s1 = r1 ?? S[S.length - 1].s - inB;
  if (s1 - s0 < (r0 == null ? 0.5 : 0.02)) return;
  const solid = !dash;
  if (solid) { dash = s1 - s0; gap = 1; }
  const period = dash + gap;
  let i = 0;
  for (let d = solid ? s0 : Math.ceil(s0 / period) * period; d + dash <= s1 + 1e-6; d += period) {
    while (i < S.length - 2 && S[i + 1].s < d) i++;
    let j = i;
    while (j < S.length - 2 && S[j + 1].s < d + dash) j++;
    if (j === i) quadSeg(S[i], S[i + 1], d, d + dash);
    else {
      quadSeg(S[i], S[i + 1], d, S[i + 1].s);
      for (let k = i + 1; k < j; k++) quadSeg(S[k], S[k + 1], S[k].s, S[k + 1].s);
      quadSeg(S[j], S[j + 1], S[j].s, d + dash);
    }
  }
}

function markings(q, g, env) {
  const S = q.draw;
  if (S.length < 2) return;
  const cls = q.e.cls;
  const F = q.e.lanesF || 1, B = q.e.lanesB || 0;
  const W = q.hw * 2;
  if (q.race) {
    // מסלול מירוצים: קווי שוליים לבנים
    line(q, g, env, -q.hw + 0.4, 0.25, 0, 0, C.white);
    line(q, g, env, q.hw - 0.4, 0.25, 0, 0, C.white);
    return;
  }
  if (cls === 'highway') {
    const inner = 0.7, outer = q.hw - 0.55;
    if (B > 0) {
      line(q, g, env, -inner, 0.15, 0, 0, C.yellow);
      line(q, g, env, inner, 0.15, 0, 0, C.yellow);
    }
    line(q, g, env, -outer, 0.2, 0, 0, C.white);
    line(q, g, env, outer, 0.2, 0, 0, C.white);
    const lw = (outer - inner) / Math.max(1, F);
    for (let k = 1; k < F; k++) line(q, g, env, inner + lw * k, 0.15, 3, 9, C.white);
    const lwb = (outer - inner) / Math.max(1, B);
    for (let k = 1; k < B; k++) line(q, g, env, -(inner + lwb * k), 0.15, 3, 9, C.white);
    return;
  }
  if (cls === 'avenue') {
    if (B > 0) { line(q, g, env, -0.14, 0.12, 0, 0, C.white); line(q, g, env, 0.14, 0.12, 0, 0, C.white); }
    const lw = (q.hw - 0.3) / Math.max(1, F);
    for (let k = 1; k < F; k++) line(q, g, env, 0.2 + lw * k, 0.12, 3, 5, C.white);
    for (let k = 1; k < B; k++) line(q, g, env, -(0.2 + lw * k), 0.12, 3, 5, C.white);
    return;
  }
  if (cls === 'street' && !q.alley) {
    if (B > 0) line(q, g, env, 0, 0.12, 3, 4, C.white);
    else for (let k = 1; k < F; k++) line(q, g, env, -q.hw + (W / F) * k, 0.12, 3, 4, C.white);
    // מקומות החניה: קו לאורך, וקו לרוחב בין מקום למקום
    const by = q.bays || [];
    for (let i = 0; i < by.length; i++) {
      const b = by[i], h = BAY_L / 2, joined = (o) => o && o.side === b.side && Math.abs(Math.abs(o.s - b.s) - BAY_L) < 0.1;
      const tick = (at) => line(q, g, env, (q.hw - 0.12 - (BAY_W - 0.12) / 2) * b.side, BAY_W - 0.12, 0, 0, C.white, at - 0.05, at + 0.05);
      line(q, g, env, (q.hw - BAY_W) * b.side, 0.1, 0, 0, C.white, b.s - h, b.s + h);
      tick(b.s - h);
      if (!joined(by[i + 1])) tick(b.s + h);
    }
  }
}

// מעקות בטיחות (כביש מהיר, גשרים, מסלול): קורה על עמודים
function rails(q, g, env, FP) {
  const S = q.draw;
  // (סבב 5) בכביש מהיר — על השוליים (1.4 מ' מהשפה), ובגישה לגשר מתקרב בהדרגה לקו המעקה של הגשר (0.55 מ' מהשפה)
  const offAt = (smp) => q.hw + (q.shoulder ? 0.55 + 0.85 * flareF(q, smp.s) : q.sw > 0 ? q.sw - 0.15 : 0.3);
  const railC = q.race ? col('#D9DCDE') : col('#B9BEC2');
  for (const side of [-1, 1]) {
    for (let i = 0; i + 1 < S.length; i++) {
      const a = S[i], b = S[i + 1];
      const [ra, rb] = rot(a.tx, a.tz), [sa, sb] = rot(b.tx, b.tz);
      const oa = offAt(a), ob = offAt(b);
      const Ax = a.x + ra * oa * side, Az = a.z + rb * oa * side;
      const Bx = b.x + sa * ob * side, Bz = b.z + sb * ob * side;
      const fl = (p, x, z) => (p.flat && p.deck == null ? p.flat * (env.H(p.x, p.z) - env.H(x, z)) : 0) + (p.lift || 0);
      const Ya = yAt(env, a.deck, Ax, Az) + fl(a, Ax, Az), Yb = yAt(env, b.deck, Bx, Bz) + fl(b, Bx, Bz);
      for (const [t0, t1] of railSpans(FP, Ax, Az, Ya, Bx, Bz, Yb)) { // (r7-roads)
      const ax = Ax + (Bx - Ax) * t0, az = Az + (Bz - Az) * t0, bx = Ax + (Bx - Ax) * t1, bz = Az + (Bz - Az) * t1, ya = Ya + (Yb - Ya) * t0, yb = Ya + (Yb - Ya) * t1;
      g.beam(ax, ya + 0.75, az, bx, yb + 0.75, bz, 0.3, railC, [K.PLAIN, 0, 3, 0]);
      g.beam(ax, ya - 0.1, az, ax, ya + 0.75, az, 0.12, col('#8E9499'), [K.PLAIN, 0, 3, 0]);
      // r4: מוצק לרכבים (קודם עברו דרכו). רק ברשת של הרכבים (vehOnly): יוסף ברגל עובר מעל מעקה נמוך, והתנועה לא סופרת אותו כמחסום.
      // מסלול המירוצים — בלי: מהמתחם שלידו נכנסים אליו דרך המעקה (data/garage/growth.json)
      if (!env.addCollider || q.race) continue; // (בתוך קטע ה-t)
      const lo = Math.min(ya, yb), hi = Math.max(ya, yb) + 0.8;
      env.addCollider({
        minX: Math.min(ax, bx) - 0.15, maxX: Math.max(ax, bx) + 0.15, minZ: Math.min(az, bz) - 0.15, maxZ: Math.max(az, bz) + 0.15,
        h: hi - lo, id: `guard:${q.e.id}:${side}:${i}${t0 ? ':' + Math.round(t0 * 100) : ''}`, y0: lo - 0.3, y1: hi, rail: true, vehOnly: true,
        seg: [ax, az, bx, bz, 0.15, i > 0 && t0 === 0 ? 0 : 1, i + 2 < S.length && t1 === 1 ? 0 : 1],
      }, null);
      }
    }
  }
}

function endCap(j, E, g, env, ctx) {
  const it = j.list[0];
  if (!it || !it.ok) return;
  const q = E[it.ei];
  const r = q.hw;
  const cx = it.px, cz = it.pz;
  const base = Math.atan2(it.tz, it.tx); // הכיוון החוצה (לתוך הכביש)
  const seg = 10;
  const yc = yAt(env, it.deck, cx, cz);
  const own = { n: j.ni };
  if (j.bulb) { bulbCap(j, q, it, env, g, ctx, own); return; }
  for (let i = 0; i < seg; i++) {
    const a0 = base + Math.PI / 2 + (i / seg) * Math.PI, a1 = base + Math.PI / 2 + ((i + 1) / seg) * Math.PI;
    const p0 = [cx + Math.cos(a0) * r, cz + Math.sin(a0) * r], p1 = [cx + Math.cos(a1) * r, cz + Math.sin(a1) * r];
    const y0 = yAt(env, it.deck, p0[0], p0[1]), y1 = yAt(env, it.deck, p1[0], p1[1]);
    up(g, [cx, yc, cz], [p0[0], y0, p0[1]], [p1[0], y1, p1[1]], q.color, [q.surf, 0, 3, 0]);
    ctx.FP.add([cx, yc, cz], [p0[0], y0, p0[1]], [p1[0], y1, p1[1]], own);
    if (q.sw > 0) {
      const o0 = [cx + Math.cos(a0) * (r + q.sw), cz + Math.sin(a0) * (r + q.sw)], o1 = [cx + Math.cos(a1) * (r + q.sw), cz + Math.sin(a1) * (r + q.sw)];
      const sc = q.dist === 'oldtown' ? C.stone : C.pavers, sk = q.dist === 'oldtown' ? K.STONE : K.PAVERS;
      // (סבב 4: השפה החיצונית לא שוקעת בקרקע במדרון)
      const yo0 = it.deck != null ? y0 : Math.max(y0, yAt(env, null, o0[0], o0[1])), yo1 = it.deck != null ? y1 : Math.max(y1, yAt(env, null, o1[0], o1[1]));
      ctx.walks.push(walkRec(g, p0, p1, o0, o1, y0, y1, yo0, yo1, sc, sk, 0.5, own, { corner: true, style: paveStyle(q) }));
    }
  }
}

// מבוי סתום עם רחבת פנייה (node.bulb — רדיוס): עיגול אספלט שמעבר לקצה, עם מדרכה צרה סביבו; הפתח — ברוחב הכביש
function bulbCap(j, q, it, env, g, ctx, own) {
  const R = j.bulb, hw = q.hw, sw = Math.min(q.sw, 1.6), d = Math.sqrt(R * R - hw * hw);
  const cx = it.px - it.tx * d, cz = it.pz - it.tz * d, base = Math.atan2(it.tz, it.tx), m = Math.asin(hw / R), seg = 22;
  const P = (a, r) => [cx + Math.cos(a) * r, cz + Math.sin(a) * r], V = (p) => [p[0], yAt(env, null, p[0], p[1]), p[1]];
  const tri = (a, b) => { const c = V([cx, cz]); up(g, c, V(a), V(b), q.color, [q.surf, 0, 3, 0]); ctx.FP.add(c, V(a), V(b), own); };
  tri(P(base - m, R), [it.px, it.pz]); tri([it.px, it.pz], P(base + m, R));
  for (let i = 0; i < seg; i++) {
    const a0 = base + m + (i / seg) * (Math.PI * 2 - 2 * m), a1 = base + m + ((i + 1) / seg) * (Math.PI * 2 - 2 * m), p0 = P(a0, R), p1 = P(a1, R);
    tri(p0, p1);
    if (sw > 0) { const o0 = P(a0, R + sw), o1 = P(a1, R + sw); ctx.walks.push(walkRec(g, p0, p1, o0, o1, V(p0)[1], V(p1)[1], V(o0)[1], V(o1)[1], C.pavers, K.PAVERS, 0.5, own, { corner: true, style: paveStyle(q) })); }
  }
}

// (סבב 5) הכיפה בקצה של שלוחה (לולאה מקופלת שהפכה לזרוע אחת) — כמו קצה מת
function stubCap(j, it, E, g, env, ctx) {
  const q = E[it.ei];
  const S = q.draw || q.samples;
  if (!S || S.length < 2) return;
  const smp = it.end === 0 ? S[0] : S[S.length - 1], sign = it.end === 0 ? 1 : -1;
  endCap({ ni: j.ni, list: [{ ei: it.ei, ok: true, px: smp.x, pz: smp.z, tx: smp.tx * sign, tz: smp.tz * sign, deck: smp.deck }] }, E, g, env, ctx);
}

// משולש שפונה למעלה (מסדר לפי הצורך)
function up(g, a, b, c, colr, par, fa, fb, fc) {
  const ux = b[0] - a[0], uz = b[2] - a[2], wx = c[0] - a[0], wz = c[2] - a[2];
  const ny = uz * wx - ux * wz;
  if (ny >= 0) g.triAuto(a, b, c, colr, par, fa, fb, fc); else g.triAuto(a, c, b, colr, par, fa, fc, fb);
}
function upQuad(g, a, b, c, d, colr, par) { up(g, a, b, c, colr, par); up(g, a, c, d, colr, par); }
function upQuadF(g, a, b, c, d, colr, par, fa, fb, fc, fd) {
  const ux = b[0] - a[0], uz = b[2] - a[2], wx = c[0] - a[0], wz = c[2] - a[2];
  if (uz * wx - ux * wz >= 0) g.quadAuto(a, b, c, d, colr, par, fa, fb, fc, fd);
  else g.quadAuto(a, d, c, b, colr, par, fa, fd, fc, fb);
}
// דופן אנכית בין שתי נקודות, פונה החוצה ממרכז (outward=true) או אליו
function sideFace(g, a, b, h, cx, cz, outward, par = [K.CURB, 0, 3, 0], colr = C.curb, ua = 0, ub = null) {
  if (ub == null) ub = ua + Math.hypot(b[0] - a[0], b[2] - a[2]);
  const mx = (a[0] + b[0]) / 2 - cx, mz = (a[2] + b[2]) / 2 - cz;
  const nx = b[2] - a[2], nz = -(b[0] - a[0]); // נורמל של הסדר b,a,a',b'
  const facesOut = nx * mx + nz * mz > 0;
  const A = [a[0], a[1], a[2]], B = [b[0], b[1], b[2]], A2 = [a[0], a[1] + h, a[2]], B2 = [b[0], b[1] + h, b[2]];
  if (facesOut === outward) g.quadAuto(B, A, A2, B2, colr, par, [ub, 0], [ua, 0], [ua, h], [ub, h]); else g.quadAuto(A, B, B2, A2, colr, par, [ua, 0], [ub, 0], [ub, h], [ua, h]);
}

function junction(j, E, g, mg, env, signalHeads, ctx) {
  const L = j.list.filter((it) => it.ok);
  if (L.length < 2 && j.type !== 'round') return;
  const cx = j.cx ?? j.n.x, cz = j.cz ?? j.n.z; // (סבב 5) בצומת מאוחד — המרכז המשותף
  for (const it of j.stubs || []) stubCap(j, it, E, g, env, ctx);
  const Y = (x, z) => env.H(x, z) + ROAD_LIFT;
  // (r2-roads-clean) סימון על הטבעת: בגובה המשטח שנבנה בפועל (המילוי — משולשים גדולים, לא הקרקע בנקודה) + 1.5 ס"מ
  const YS = (x, z) => { const y0 = Y(x, z); return (ctx.FP.yAt(x, z, y0) ?? y0) + 0.015; };
  const own = { n: j.ni };
  // (סבב 4) גובה הפה של כל זרוע: סיפון הגשר אם יש — בלי מדרגה בין גשר לצומת
  const yArm = (it, P) => yAt(env, it.deck, P[0], P[1]);
  const poly = [], PY = [];
  const corners = [];
  let maxHw = 0;
  for (const it of L) maxHw = Math.max(maxHw, E[it.ei].hw);
  for (let k = 0; k < L.length; k++) {
    const a = L[k], b = L[(k + 1) % L.length];
    const qa = E[a.ei], qb = E[b.ei];
    const [ra0, ra1] = rot(a.tx, a.tz), [rb0, rb1] = rot(b.tx, b.tz);
    const Pm = [a.px - ra0 * qa.hw, a.pz - ra1 * qa.hw], Pp = [a.px + ra0 * qa.hw, a.pz + ra1 * qa.hw];
    const yPp = yArm(a, Pp), yQm = yArm(b, [b.px - rb0 * qb.hw, b.pz - rb1 * qb.hw]);
    poly.push(Pm, Pp); PY.push(yArm(a, Pm), yPp);
    const Qm = [b.px - rb0 * qb.hw, b.pz - rb1 * qb.hw];
    // הפינה בין a (צד +) ל-b (צד −)
    let inner, outer;
    const swA = qa.sw, swB = qb.sw;
    const Po = [Pp[0] + ra0 * swA, Pp[1] + ra1 * swA], Qo = [Qm[0] - rb0 * swB, Qm[1] - rb1 * swB];
    if (j.type === 'round') {
      inner = arcBetween(cx, cz, Pp, Qm, j.R);
      outer = arcBetween(cx, cz, Po, Qo, j.R + Math.max(swA, swB, 0.01));
      if (L.length === 1) { inner = []; outer = []; }
    } else {
      const cross = a.tx * b.tz - a.tz * b.tx;
      const hit = intersect(Pp[0], Pp[1], -a.tx, -a.tz, Qm[0], Qm[1], -b.tx, -b.tz);
      const rj = cross < -0.08 && a.node != null && a.node === b.node ? roundJoin(a, b, qa, qb) : null;
      if (rj) {
        // (סבב 5) הצד החיצוני של עיקול / זווית גדולה מ-180°: "חיבור עגול" — לאורך שפת כל זרוע עד החתך שלה בצומת, וקשת
        // סביב הצומת ביניהן (העקומה הקודמת קיצרה את הפינה וחתכה את שולי הזרועות עצמן)
        inner = [Pp, ...rj.inner, Qm];
        outer = [Po, ...rj.outer, Qo];
      } else if (hit && cross > 0.08 && hit[0] > 0 && hit[1] > 0 && hit[0] < 60 && hit[1] < 60) {
        const Cr = [Pp[0] - a.tx * hit[0], Pp[1] - a.tz * hit[0]];
        inner = bez(Pp, Cr, Qm, 8);
        const ho = intersect(Po[0], Po[1], -a.tx, -a.tz, Qo[0], Qo[1], -b.tx, -b.tz);
        if (ho && ho[0] > -2 && ho[1] > -2 && ho[0] < 70 && ho[1] < 70) outer = bez(Po, [Po[0] - a.tx * ho[0], Po[1] - a.tz * ho[0]], Qo, 8);
        else outer = bez(Po, [(Po[0] + Qo[0]) / 2, (Po[1] + Qo[1]) / 2], Qo, 8);
      } else if (hit && cross < -0.08 && hit[0] > 0 && hit[1] > 0 && hit[0] < maxHw * 4 + 10 && hit[1] < maxHw * 4 + 10) {
        // (סבב 4) הצד החיצוני של עיקול חד / זווית גדולה מ-180°: פינה מעוגלת מלאה במקום קו ישר — בלי חור בשולי הצומת
        const M0 = [Pp[0] - a.tx * hit[0], Pp[1] - a.tz * hit[0]];
        // נקודת הבקרה מעט מעבר לפינה — העקומה עוברת קרוב לפינה החדה (80% מהדרך)
        const M = [M0[0] + (M0[0] - (Pp[0] + Qm[0]) / 2) * 0.6, M0[1] + (M0[1] - (Pp[1] + Qm[1]) / 2) * 0.6];
        inner = bez(Pp, M, Qm, 6);
        const ho = intersect(Po[0], Po[1], -a.tx, -a.tz, Qo[0], Qo[1], -b.tx, -b.tz);
        if (ho && ho[0] > 0 && ho[1] > 0 && ho[0] < maxHw * 5 + 16 && ho[1] < maxHw * 5 + 16) {
          const N0 = [Po[0] - a.tx * ho[0], Po[1] - a.tz * ho[0]];
          outer = bez(Po, [N0[0] + (N0[0] - (Po[0] + Qo[0]) / 2) * 0.6, N0[1] + (N0[1] - (Po[1] + Qo[1]) / 2) * 0.6], Qo, 6);
        } else outer = bez(Po, [(Po[0] + Qo[0]) / 2 + (M[0] - (Pp[0] + Qm[0]) / 2), (Po[1] + Qo[1]) / 2 + (M[1] - (Pp[1] + Qm[1]) / 2)], Qo, 6);
      } else {
        inner = [Pp, Qm];
        outer = [Po, Qo];
      }
    }
    const deck = a.deck != null || b.deck != null;
    const yIn = inner.map((p, i) => (deck ? yPp + ((yQm - yPp) * i) / Math.max(1, inner.length - 1) : Y(p[0], p[1])));
    for (let i = 1; i < inner.length - 1; i++) { poly.push(inner[i]); PY.push(yIn[i]); }
    // גובה השפה החיצונית בקצוות (ליד גשר): כמו המדרכה של הזרוע עצמה — בלי מדרגה ביניהן
    const yo0 = a.deck != null ? yPp : Math.max(yPp, Y(Po[0], Po[1])), yo1 = b.deck != null ? yQm : Math.max(yQm, Y(Qo[0], Qo[1]));
    corners.push({ inner, outer, yIn, deck, swA, swB, qa, qb, yo0, yo1 });
  }
  // מילוי הצומת — אספלט. מניפה מהמרכז (צמודה לקרקע), ואם המצולע לא "כוכבי" מהמרכז — earcut (בלי גלישה החוצה)
  const q0 = E[L[0].ei];
  const surf = L.every((it) => E[it.ei].surf === K.STONE) ? K.STONE : L.every((it) => E[it.ei].surf === K.DIRT) ? K.DIRT : K.ASPHALT; // צומת של דרכי עפר — עפר (r8-north)
  const jc = surf === K.STONE ? C.stone : surf === K.DIRT ? C.dirt : q0.e.cls === 'highway' ? C.asphaltHw : q0.e.north ? C.asphaltNorth : C.asphalt;
  const anyDeck = L.some((it) => it.deck != null);
  const yc = anyDeck ? PY.reduce((s, y) => s + y, 0) / Math.max(1, PY.length) : Y(cx, cz);
  let sgn = 0, star = true;
  for (let i = 0; i < poly.length && star; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const c = (a[0] - cx) * (b[1] - cz) - (a[1] - cz) * (b[0] - cx);
    if (Math.abs(c) < 1e-3) continue;
    const s = Math.sign(c);
    if (!sgn) sgn = s; else if (s !== sgn) star = false;
  }
  const fillTri = (A, B, Cc) => { up(g, A, B, Cc, jc, [surf, 0, 3, 0]); ctx.FP.add(A, B, Cc, own); };
  if (star || poly.length < 3) {
    for (let i = 0; i < poly.length; i++) {
      const k = (i + 1) % poly.length, a = poly[i], b = poly[k];
      fillTri([cx, yc, cz], [a[0], PY[i], a[1]], [b[0], PY[k], b[1]]);
    }
  } else {
    const flat = [];
    for (const p of poly) flat.push(p[0], p[1]);
    const T = earcut(flat);
    for (let i = 0; i < T.length; i += 3) {
      const [a, b, c] = [T[i], T[i + 1], T[i + 2]];
      fillTri([poly[a][0], PY[a], poly[a][1]], [poly[b][0], PY[b], poly[b][1]], [poly[c][0], PY[c], poly[c][1]]);
    }
  }
  if (j.type === 'round') {
    const seg = 32;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const p0 = [cx + Math.cos(a0) * (j.R + 0.6), cz + Math.sin(a0) * (j.R + 0.6)], p1 = [cx + Math.cos(a1) * (j.R + 0.6), cz + Math.sin(a1) * (j.R + 0.6)];
      // (סבב 4) הטבעת עצמה כבר מכוסה במילוי (המצולע עובר דרך הקשתות ברדיוס R) — רק בכיכר בלי פינות צריך אותה
      if (L.length < 2) {
        const RA = [cx, Y(cx, cz), cz], RB = [p0[0], Y(p0[0], p0[1]), p0[1]], RC = [p1[0], Y(p1[0], p1[1]), p1[1]];
        up(g, RA, RB, RC, C.asphalt, [K.ASPHALT, 0, 3, 0]);
        ctx.FP.add(RA, RB, RC, j.ni, true);
      }
      // האי: אבן שפה + דשא מוגבה
      const r = j.island;
      const i0 = [cx + Math.cos(a0) * r, cz + Math.sin(a0) * r], i1 = [cx + Math.cos(a1) * r, cz + Math.sin(a1) * r];
      const yi0 = Y(i0[0], i0[1]), yi1 = Y(i1[0], i1[1]);
      sideFace(g, [i0[0], yi0, i0[1]], [i1[0], yi1, i1[1]], 0.25, cx, cz, true, [K.CURB, 0, 3, 1], C.curb);
      const r2 = r - 0.5;
      const k0 = [cx + Math.cos(a0) * r2, cz + Math.sin(a0) * r2], k1 = [cx + Math.cos(a1) * r2, cz + Math.sin(a1) * r2];
      upQuad(g, [i0[0], yi0 + 0.25, i0[1]], [i1[0], yi1 + 0.25, i1[1]], [k1[0], yi1 + 0.25, k1[1]], [k0[0], yi0 + 0.25, k0[1]], C.curb, [K.CURB, 0, 3, 0]);
      up(g, [cx, Y(cx, cz) + 0.32, cz], [k0[0], yi0 + 0.3, k0[1]], [k1[0], yi1 + 0.3, k1[1]], C.grass, [K.GRASS, 0, 3, 0]);
      // קו שוליים לבן סביב האי ובשפה החיצונית
      const w0 = [cx + Math.cos(a0) * (r + 0.6), cz + Math.sin(a0) * (r + 0.6)], w1 = [cx + Math.cos(a1) * (r + 0.6), cz + Math.sin(a1) * (r + 0.6)];
      const v0 = [cx + Math.cos(a0) * (r + 0.8), cz + Math.sin(a0) * (r + 0.8)], v1 = [cx + Math.cos(a1) * (r + 0.8), cz + Math.sin(a1) * (r + 0.8)];
      upQuad(mg, [w0[0], YS(w0[0], w0[1]), w0[1]], [w1[0], YS(w1[0], w1[1]), w1[1]], [v1[0], YS(v1[0], v1[1]), v1[1]], [v0[0], YS(v0[0], v0[1]), v0[1]], C.white, [K.PLAIN, 0, 3, 0]);
      if (i % 2 === 0 && j.R - r > 8.5) {
        const m = r + (j.R - r) / 2;
        const d0 = [cx + Math.cos(a0) * (m - 0.07), cz + Math.sin(a0) * (m - 0.07)], d1 = [cx + Math.cos(a1) * (m - 0.07), cz + Math.sin(a1) * (m - 0.07)];
        const e0 = [cx + Math.cos(a0) * (m + 0.07), cz + Math.sin(a0) * (m + 0.07)], e1 = [cx + Math.cos(a1) * (m + 0.07), cz + Math.sin(a1) * (m + 0.07)];
        upQuad(mg, [d0[0], YS(d0[0], d0[1]), d0[1]], [d1[0], YS(d1[0], d1[1]), d1[1]], [e1[0], YS(e1[0], e1[1]), e1[1]], [e0[0], YS(e0[0], e0[1]), e0[1]], C.white, [K.PLAIN, 0, 3, 0]);
      }
    }
  }
  // מדרכות בפינות (נחתכות אחר כך לפי משטחי הכביש — ראו emitWalk)
  for (const c of corners) {
    if (c.swA <= 0 && c.swB <= 0) continue;
    const n = Math.min(c.inner.length, c.outer.length);
    if (n < 2) continue;
    const inner = resample(c.inner, n), outer = resample(c.outer, n);
    const yIn = n === c.inner.length ? c.yIn : inner.map((p, i) => (c.deck ? c.yIn[0] + ((c.yIn[c.yIn.length - 1] - c.yIn[0]) * i) / (n - 1) : Y(p[0], p[1])));
    const sk = c.qa.dist === 'oldtown' ? K.STONE : K.PAVERS, sc = sk === K.STONE ? C.stone : C.pavers;
    const sI = polyLen(inner), sO = polyLen(outer);
    const yAcross = (k) => {
      const d = sO.L > 1e-6 ? (sO.s[k] / sO.L) * sI.L : (k / (n - 1)) * sI.L;
      let m = 1;
      while (m < n - 1 && sI.s[m] < d) m++;
      const t = Math.max(0, Math.min(1, (d - sI.s[m - 1]) / (sI.s[m] - sI.s[m - 1] || 1e-9)));
      return yIn[m - 1] + (yIn[m] - yIn[m - 1]) * t;
    };
    for (let i = 0; i + 1 < n; i++) {
      const a = inner[i], b = inner[i + 1], oa = outer[i], ob = outer[i + 1];
      const ya = yIn[i], yb = yIn[i + 1];
      // (סבב 5) השפה החיצונית: לא נמוכה מהשפה הפנימית ה"מולה" — באותו חלק יחסי מאורך העקומה, לא באותו אינדקס (בפינה בין
      // סמטה בלי מדרכה לרחוב עם מדרכה הנקודות של העקומה החיצונית צפופות בקצה אחד — השפה קיבלה גובה של נקודה רחוקה במעלה,
      // עד 7 ס"מ מעל הכביש שלידה)
      const yoa = c.deck ? c.yo0 + ((c.yo1 - c.yo0) * i) / (n - 1) : Math.max(yAcross(i), Y(oa[0], oa[1]));
      const yob = c.deck ? c.yo0 + ((c.yo1 - c.yo0) * (i + 1)) / (n - 1) : Math.max(yAcross(i + 1), Y(ob[0], ob[1]));
      ctx.walks.push(walkRec(g, a, b, oa, ob, ya, yb, yoa, yob, sc, sk, 0.5, own, { corner: true, ring: j.type === 'round' ? j.ni : -1, style: paveStyle(c.qa) }));
    }
  }
  // מעברי חצייה, קווי עצירה ורמזורים (הסימונים נבנים בסוף — רק על משטח כביש, ראו emitMarks)
  L.forEach((it, k) => {
    const q = E[it.ei];
    const [rx, rz] = rot(it.tx, it.tz);
    const hw = q.hw;
    const arm = j.ni * 16 + k;
    if (it.xw) {
      // הפסים: מקבילים לכיוון הנסיעה, ב-[trim − margin + 0.6, trim − 0.8] מהקצה (לכיוון הצומת)
      const d0 = it.margin - 0.7, d1 = 0.6; // מרחק אחורה מנקודת הקצה
      const stripes = Math.floor((hw * 2 - 0.8) / 1.0);
      const p = (back, off) => [it.px - it.tx * back + rx * off, it.pz - it.tz * back + rz * off];
      const y = yAt(env, it.deck, it.px, it.pz);
      // (לבדיקת התנגשות: הרצועה מורחבת ב-1.5 מ' לכל צד — שני מעברים צמודים בקשת קצרה בין צמתים = אחד מיותר)
      const x = { band: [p(d0 + 1.5, -hw + 0.4), p(d1 - 1.5, -hw + 0.4), p(d1 - 1.5, hw - 0.4), p(d0 + 1.5, hw - 0.4)], stripes: [], arm };
      // (r3-pedestrians) מעבר החצייה להולכי הרגל: המרכז, הכיוון של הזרוע (החוצה מהצומת), חצי הרוחב והאם יש רמזור
      const pc = p((d0 + d1) / 2, 0);
      x.ped = { node: j.ni, nid: j.n.id, ei: it.ei, x: pc[0], z: pc[1], y, tx: it.tx, tz: it.tz, hw, sig: !!(it.sig ?? j.n.signal) };
      for (let s = 0; s < stripes; s++) {
        const o = -hw + 0.6 + s * 1.0;
        x.stripes.push({ g: mg, p: [p(d0, o), p(d1, o), p(d1, o + 0.5), p(d0, o + 0.5)], y });
      }
      ctx.xmarks.push(x);
    }
    if (it.sig ?? j.n.signal) {
      // קו עצירה על הנתיבים הנכנסים (צד −r של הכיוון החוצה)
      const p = (fwd, off) => [it.px + it.tx * fwd + rx * off, it.pz + it.tz * fwd + rz * off];
      ctx.xmarks.push({ g: mg, p: [p(0.2, -hw + 0.3), p(0.6, -hw + 0.3), p(0.6, -0.2), p(0.2, -0.2)], y: yAt(env, it.deck, it.px, it.pz), arm });
      // הרמזור: על המדרכה בצד הנכנס, זרוע מעל הכביש
      const back = it.xw ? 0.2 : 0;
      // (r2-roads-clean) בלי מדרכה — מעבר לשוליים (0.6 מ', בכביש מהיר 1.6), לא עליהם
      const off = q.sw > 0 ? hw + Math.min(0.8, Math.max(0.5, q.sw * 0.4)) : hw + (q.shoulder ? 1.6 : 0.6) + 0.4;
      const px = it.px - it.tx * back - rx * off, pz = it.pz - it.tz * back - rz * off;
      signalHeads.push({ node: it.node ?? j.ni, x: px, z: pz, y: Y(px, pz) + (q.sw > 0 ? CURB_H : 0), tx: it.tx, tz: it.tz, rx: -rx, rz: -rz, arm: Math.min(hw - 0.8, q.e.cls === 'highway' ? 8 : 5.5), dirx: it.tx, dirz: it.tz, side: q.sw > 0 ? CURB_H : 0, Y });
    }
  });
}

// (סבב 5) חיבור עגול בצד החיצוני של זווית > 180° בין a (צד +) ל-b (צד −): החתך של כל זרוע בצומת (במרחק hw מהצומת,
// בכיוון היציאה שלה) וקשת סביב הצומת ביניהם; לשפת המדרכה — אותו דבר ב-hw+sw. null — אם הקשת לא בכיוון הצפוי
function roundJoin(a, b, qa, qb) {
  const [ra0, ra1] = rot(a.dx, a.dz), [rb0, rb1] = rot(b.dx, b.dz);
  const a0 = Math.atan2(ra1, ra0);
  let a1 = Math.atan2(-rb1, -rb0);
  while (a1 < a0) a1 += Math.PI * 2;
  const sweep = a1 - a0;
  if (sweep > Math.PI * 0.95) return null;
  const n = Math.max(1, Math.ceil(sweep / 0.4));
  const inner = [], outer = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, ang = a0 + sweep * t;
    const r = qa.hw + (qb.hw - qa.hw) * t, ro = r + qa.sw + (qb.sw - qa.sw) * t;
    inner.push([a.ox + Math.cos(ang) * r, a.oz + Math.sin(ang) * r]);
    outer.push([a.ox + Math.cos(ang) * ro, a.oz + Math.sin(ang) * ro]);
  }
  return { inner, outer };
}

function arcBetween(cx, cz, P, Q, r) {
  let a0 = Math.atan2(P[1] - cz, P[0] - cx), a1 = Math.atan2(Q[1] - cz, Q[0] - cx);
  while (a1 < a0) a1 += Math.PI * 2;
  const n = Math.max(2, Math.ceil((a1 - a0) / 0.15));
  const out = [P];
  for (let i = 1; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n; out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  out.push(Q);
  return out;
}
function resample(pts, n) {
  if (pts.length === n) return pts;
  const { L, s } = polyLen(pts);
  const out = [];
  for (let i = 0; i < n; i++) { const p = at(pts, s, (L * i) / (n - 1)); out.push([p[0], p[1]]); }
  return out;
}
