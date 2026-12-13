// תיקונים לרשת הכבישים אחרי הבנייה והאכלוס (סבב 5). רצים על העולם המוכן, לפני הכתיבה:
//  1. קצה מת שנגמר על כביש אחר בלי צומת בגרף → צומת אמיתי (הכביש החצוי מתפצל בנקודה)
//  2. צומת בקצה גשר שיושב על גדת הנהר (נמוך) → הזרועות עוברות לצומת הבא, על הקרקע השטוחה
//  3. לולאה עצמית מנוונת (קשת שיוצאת מצומת וחוזרת אליו על עצמה) → מוסרת
//  4. כביש שהשוליים/המדרכה שלו נכנסים למים → הנקודות זזות פנימה (אם אין בניין בדרך)
//  5. פנסים על סיפון גשר או על גישה מוגבהת אליו → מוסרים (העיר מציירת פנסים לגשרים בעצמה; פנס בגובה הקרקע נופל לנהר)
//  6. (סבב 5, גשרים גבוהים) פנסים ליד קטעים מוגבהים של הגישות לפי פרופיל הסיפון של העיר עצמה (prepareRoads + makeDeckFn) —
//     פנס בגובה הקרקע ליד סיפון שעולה עד 12 מ' "נבלע" בסוללה או עומד מתחת לשפה
//  8–10. (r2-roads-clean, clearprops.mjs) עץ/פנס/שלט על משטח נסיעה → זז אחורה; בניין שנכנס למשטח → נסוג; קטע חשוך → פנסים
//  1ג. (r2-roads-clean) שתי קשתות בין אותם שני צמתים (לולאה סביב קשת קצרה) → נשארת אחת
//  1ב. (r2-roads-clean) שלוחה ללא מוצא קצרה מ-12 מ' שיוצאת מצומת → מוסרת; תיקון 1 מחבר גם קצה שנגמר עד 8 מ' לפני כביש
//  7. (סבב 5, R5-11) פינות בניינים בפניות החדות שאחרי הקצה הצפוני של גשר הטבעת המערבי (n36 → e40 → n37 → e557):
//     הקודקודים שקרובים לשפת הכביש מ-6 מ' זזים בניצב לכביש, הרחק ממנו (נסיגה / פינה קטומה) — מרווח וקו ראייה
// דטרמיניסטי ובלי RNG — כל מה ש-populate יצר נשאר כמו שהוא, חוץ ממה שחייבים.
// מזהים (אינדקסים) של צמתים וקשתות נשמרים: קשת/צומת חדשים רק בסוף המערך; ההפניות (קווי אוטובוס, poi.edge) מתעדכנות.
import { heightAt, isWater } from '../../src/shared/terrain.js';
import { pointSeg, segInter, plLength, plAt, polyArea, polyBBox, polySegDist, r1 } from './geom.mjs';
import { hw as halfW } from './roadgraph.mjs';
import { districtAt } from './skeleton.mjs';
import { junctionSignal } from './roads.mjs';
import { prepareRoads } from '../../src/systems/city/roads.js';
import { makeDeckFn } from '../../src/systems/city/bridges.js';
import { clearProps } from './clearprops.mjs';
import { railRebuild } from './rail.mjs';

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const plDist = (x, z, pts) => { let d = Infinity; for (let i = 1; i < pts.length; i++) d = Math.min(d, pointSeg(x, z, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]).d); return d; };
const bbox = pts => polyBBox(pts);
const STUB_KEEP = 20;     // קטע אחרי החצייה: קצר מזה — נחתך; ארוך — נשאר כקשת (צומת של 4)
const PARK_CLEAR = 20;    // populate לא מחנה רכבים ב-20 מ' הראשונים של רחוב (ליד צומת)
const BANK_LOW = 1.5;     // צומת בקצה גשר נמוך מזה (מ') — על הגדה
const BANK_STEP = 20;
const END_REACH = 20;     // (r2-roads-clean) כמה מעבר לקצה מת מחפשים כביש לחבר אליו
const STUB_MIN = 12;      // (r2-roads-clean) שלוחה ללא מוצא קצרה מזה — מוסרת
const PAR_SHORT = 40;     // (r2-roads-clean) קשת כפולה: הקצרה קצרה מזה — אחת מוסרת
const PAR_NEAR = 25;      // ... או שהארוכה עוברת עד כאן מהקצרה
const END_GAP = 8;        // ... ועד כמה מעבר לשפת האספלט שלו     // אורך מרבי של קטע ההמשך (C) מקצה הגשר לצומת הבא

export function fixups(world, log = () => {}) {
  const { nodes, edges } = world.roads;
  const res = { junctions: [], moved: [], wetFixed: [], wetLeft: [], lampsBridge: [], removed: { lamps: [], trees: [], parked: [], billboards: [] }, newEdges: [], changedEdges: new Set() };
  const incident = id => edges.filter(e => e.a === id || e.b === id);
  const degree = id => { let d = 0; for (const e of edges) { if (e.a === id) d++; if (e.b === id) d++; if (e.a === id && e.b === id) d--; } return d; };
  // סוג הצומת והרמזור — אותם כללים כמו בסוף buildRoads (roads.mjs)
  const retype = id => {
    const n = nodes[id], d = degree(id), cl = new Set(); let race = false;
    for (const e of incident(id)) { cl.add(e.cls); if (e.tag === 'racetrack') race = true; }
    if (d === 1) n.kind = 'end'; else if (n.kind === 'end') n.kind = 'junction';
    n.signal = n.kind === 'junction' && d >= 3 ? junctionSignal(d, cl, districtAt(n.x, n.z).style === 'downtown', race) : false;
  };
  // פיצול קשת: e שומרת על המזהה לחלק a→j (p1), החלק j→b (p2) נוסף בסוף עם אותן תכונות
  const splitEdge = (e, p1, p2, jid) => {
    const ne = { ...e, id: edges.length, a: jid, b: e.b, pts: p2 };
    e.b = jid; e.pts = p1;
    edges.push(ne);
    res.newEdges.push(ne.id); res.changedEdges.add(e.id);
    for (const L of world.bus.loops) {
      if (!L.edges.includes(e.id)) continue;
      const E2 = [], D2 = [];
      L.edges.forEach((id, k) => {
        if (id !== e.id) { E2.push(id); D2.push(L.dirs[k]); }
        else if (L.dirs[k] > 0) { E2.push(e.id, ne.id); D2.push(1, 1); }
        else { E2.push(ne.id, e.id); D2.push(-1, -1); }
      });
      L.edges = E2; L.dirs = D2;
    }
    for (const p of world.poi) if (p.edge === e.id && plDist(p.x, p.z, ne.pts) < plDist(p.x, p.z, e.pts)) p.edge = ne.id;
    return ne;
  };
  // הסרת חפצים (פנסים, עצים, רכבים חונים, שלטים) לפי תנאי; נרשם בדוח
  const dropProps = (why, test) => {
    const pr = world.props, sp = world.spawns;
    const keep = (arr, kind, xz) => arr.filter((o, i) => { const [x, z] = xz(o); if (!test(kind, x, z)) return true; res.removed[kind].push({ i, x, z, why }); return false; });
    pr.lamps = keep(pr.lamps, 'lamps', o => o);
    pr.trees = keep(pr.trees, 'trees', o => o);
    sp.parked = keep(sp.parked, 'parked', o => [o.x, o.z]);
    pr.billboards = keep(pr.billboards, 'billboards', o => [o.x, o.z]);
  };
  // בניין קרוב מדי לקו כביש חדש/שהשתנה (כמו בבדיקה: פחות מחצי הרוחב)
  const buildingClear = (pts, h) => {
    let worst = Infinity;
    const bb = bbox(pts);
    for (const b of world.buildings) {
      const q = polyBBox(b.poly);
      if (q[2] < bb[0] - h - 5 || q[0] > bb[2] + h + 5 || q[3] < bb[1] - h - 5 || q[1] > bb[3] + h + 5) continue;
      for (let i = 1; i < pts.length; i++) worst = Math.min(worst, polySegDist(b.poly, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]) - h);
    }
    return worst;
  };

  // ---------- 1. קצה מת שנגמר על כביש אחר ----------
  const ebb = edges.map(e => bbox(e.pts));
  // (r2-roads-clean) שני מעברים: הראשון כמו בסבב 5 (הארכה של מטר), השני — עד END_REACH. כך המזהים של הצמתים והקשתות
  // שסבב 5 יצר נשארים כמו שהם, והחדשים נוספים אחריהם
  for (const reach of [1, END_REACH]) for (const N of nodes) {
    if (degree(N.id) !== 1) continue;
    const D = incident(N.id)[0];
    if (D.bridge || D.a === D.b) continue;
    const rev = D.a === N.id; // Q: מהקצה הרחוק אל הקצה המת
    const Q = rev ? D.pts.slice().reverse() : D.pts.slice();
    const far = Q[0];
    let best = null, acc = 0;
    for (let i = Q.length - 2; i >= 0; i--) {
      const a = Q[i], b0 = Q[i + 1], L = dist(a, b0) || 1;
      // הקטע האחרון מוארך — קצה שנח בדיוק על קו האמצע של כביש אחר. (r2-roads-clean) עד END_REACH מ': גם קצה שנגמר בתוך
      // האספלט של כביש אחר (n395 — 1.6 מ' בתוך e432) או ממש לפני השוליים שלו (n228 — שדרה שנגמרת 5.5 מ' לפני כביש מהיר);
      // הנקודה מתקבלת רק אם היא עד חצי רוחב הכביש החצוי + END_GAP מעבר לקצה (בדיקה למטה)
      const last = i === Q.length - 2;
      const b = last ? [b0[0] + ((b0[0] - a[0]) / L) * reach, b0[1] + ((b0[1] - a[1]) / L) * reach] : b0;
      const sx0 = Math.min(a[0], b[0]), sx1 = Math.max(a[0], b[0]), sz0 = Math.min(a[1], b[1]), sz1 = Math.max(a[1], b[1]);
      for (const F of edges) {
        if (F === D || F.bridge) continue;
        const fb = ebb[F.id] || bbox(F.pts);
        if (fb[0] > sx1 || fb[2] < sx0 || fb[1] > sz1 || fb[3] < sz0) continue;
        for (let j = 0; j + 1 < F.pts.length; j++) {
          const c = F.pts[j], d = F.pts[j + 1];
          const h = segInter(a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]);
          if (!h) continue;
          const X = [h.x, h.z];
          if (dist(X, far) < 1) continue; // בצומת הרחוק של הקשת עצמה
          if (last && dist(a, X) > L + 1 && dist(a, X) - L > halfW(F.cls) + END_GAP) continue; // רחוק מדי מעבר לקצה
          const stub = acc + Math.max(0, L - dist(a, X));
          if (!best || stub < best.stub) best = { i, X, F, j, stub };
        }
      }
      acc += L;
    }
    if (!best) continue;
    const { i, F, j, stub } = best;
    const X = [r1(best.X[0]), r1(best.X[1])];
    if (dist(X, [nodes[F.a].x, nodes[F.a].z]) < 6 || dist(X, [nodes[F.b].x, nodes[F.b].z]) < 6) { if (reach > 1) continue; log(`תיקון 1: e${D.id} נגמר ליד צומת של e${F.id} — לא טופל`); continue; }
    // הכביש החצוי: פיצול בנקודה (או בקודקוד קיים קרוב)
    const fp = F.pts;
    let F1, F2;
    if (j > 0 && dist(X, fp[j]) < 0.6) { X[0] = fp[j][0]; X[1] = fp[j][1]; F1 = fp.slice(0, j + 1); F2 = fp.slice(j); }
    else if (j + 1 < fp.length - 1 && dist(X, fp[j + 1]) < 0.6) { X[0] = fp[j + 1][0]; X[1] = fp[j + 1][1]; F1 = fp.slice(0, j + 2); F2 = fp.slice(j + 1); }
    else { F1 = [...fp.slice(0, j + 1), [X[0], X[1]]]; F2 = [[X[0], X[1]], ...fp.slice(j + 1)]; }
    const Q1 = Q.slice(0, i + 1);
    if (i > 0 && dist(Q1[i], X) < 0.6) Q1[i] = [X[0], X[1]]; else Q1.push([X[0], X[1]]);
    let jid, kept = null;
    const old = [N.x, N.z];
    if (stub < STUB_KEEP) {
      // הקטע שאחרי החצייה קצר — נחתך; הצומת של הקצה המת עובר לנקודת החצייה ונעשה צומת
      jid = N.id; N.x = X[0]; N.z = X[1];
      D.pts = rev ? Q1.reverse() : Q1;
      res.changedEdges.add(D.id);
    } else {
      // הקטע ארוך — נשאר כקשת משלו (צומת של 4)
      jid = nodes.length;
      nodes.push({ id: jid, x: X[0], z: X[1], kind: 'junction', signal: false });
      const Q2 = [[X[0], X[1]], ...Q.slice(i + 1)];
      kept = rev ? splitEdge(D, Q2.reverse(), Q1.reverse(), jid) : splitEdge(D, Q1, Q2, jid);
    }
    const ne = splitEdge(F, F1, F2, jid);
    retype(jid); retype(N.id);
    // רכבים חונים: כמו ב-populate — לא ב-20 מ' הראשונים של רחוב, ליד הצומת החדש
    const legs = [F, ne, D, ...(kept ? [kept] : [])];
    dropProps(`צומת חדש n${jid}`, (kind, x, z) => kind === 'parked' && Math.hypot(x - X[0], z - X[1]) < PARK_CLEAR && legs.some(e => plDist(x, z, e.pts) < halfW(e.cls) + 0.5));
    const n = nodes[jid];
    log(`תיקון 1: e${D.id} (${D.name}) × e${F.id} (${F.name}) → צומת n${jid} (${n.x}, ${n.z}) ${n.kind}${n.signal ? ' רמזור' : ''}, קשת חדשה e${ne.id}${kept ? `, המשך e${kept.id}` : `, נחתכו ${stub.toFixed(1)} מ'`}`);
    res.junctions.push({ node: jid, deadEnd: D.id, crossed: F.id, newEdge: ne.id, kept: kept && kept.id, stub: r1(stub), from: old, at: [n.x, n.z] });
  }

  // ---------- 1ב. (r2-roads-clean) שלוחה ללא מוצא קצרה מ-STUB_MIN מ' שיוצאת מצומת ----------
  // המשטח שלה נבלע כולו בצומת (לא נבנה כלום), אבל בגרף היא "רחוב ללא מוצא" — התנועה יכולה לפנות אליה ולהיתקע.
  // מוסרים את הקשת (כמו בתיקון 3: הקשת האחרונה עוברת למקום שלה); הצומת של הקצה נשאר בלי קשתות (המשחק מדלג עליו)
  for (let id = 0; id < edges.length; id++) {
    const e = edges[id];
    if (e.a === e.b || e.bridge || plLength(e.pts) >= STUB_MIN) continue;
    const endN = degree(e.a) === 1 ? e.a : degree(e.b) === 1 ? e.b : -1;
    const hub = endN === e.a ? e.b : e.a;
    if (endN < 0 || degree(hub) < 3) continue;
    if (world.bus.loops.some(L => L.edges.includes(id)) || world.poi.some(p => p.edge === id)) continue;
    const last = edges.pop();
    let moved = null;
    if (last !== e) {
      moved = last.id;
      last.id = id; edges[id] = last;
      for (const L of world.bus.loops) L.edges = L.edges.map(x => (x === moved ? id : x));
      for (const p of world.poi) if (p.edge === moved) p.edge = id;
      res.newEdges = res.newEdges.map(x => (x === moved ? id : x));
    }
    retype(hub); retype(endN);
    log(`תיקון 1ב: הוסרה השלוחה e${id} (${e.name}, ${plLength(e.pts).toFixed(1)} מ' מ-n${hub}; n${endN} נשאר בלי קשתות)${moved != null ? `; הקשת e${moved} עברה למקום ${id}` : ''}`);
    (res.stubs || (res.stubs = [])).push({ edge: id, node: endN, hub, movedFrom: moved });
    id--;
  }

  // ---------- 1ג. (r2-roads-clean) שתי קשתות בין אותם שני צמתים ----------
  // המחולל השאיר חמישה זוגות כאלה (למשל e17 כביש מהיר 24 מ' ו-e18 שדרה 68 מ' בין n16 ל-n18): השנייה מסתובבת סביב
  // הראשונה, הרצועות והמשטחים של הצמתים נבלעים זה בזה — "משולש" אספלט עם קווים שבורים, מדרכות שנחתכות וחור (n235).
  // אם הן קרובות (נקודת האמצע של הארוכה עד PAR_NEAR מ' מהקצרה, או שהקצרה קצרה מ-PAR_SHORT) — נשארת אחת: זו שיש אליה
  // הפניות (קו אוטובוס / מקום), אחרת הסוג הגבוה, אחרת הקצרה. ההסרה — כמו בתיקון 3
  const RANK = { highway: 5, avenue: 4, street: 3, lane: 2, dirt: 1 };
  const refd = (id) => world.bus.loops.some(L => L.edges.includes(id)) || world.poi.some(p => p.edge === id);
  const removeEdge = (id, why) => {
    const e = edges[id], last = edges.pop();
    let moved = null;
    if (last !== e) {
      moved = last.id; last.id = id; edges[id] = last;
      for (const L of world.bus.loops) L.edges = L.edges.map(x => (x === moved ? id : x));
      for (const p of world.poi) if (p.edge === moved) p.edge = id;
      res.newEdges = res.newEdges.map(x => (x === moved ? id : x));
    }
    retype(e.a); retype(e.b);
    log(`${why}: הוסרה e${id} (${e.cls} '${e.name}', ${plLength(e.pts).toFixed(0)} מ', n${e.a}–n${e.b})${moved != null ? `; הקשת e${moved} עברה למקום ${id}` : ''}`);
    return e;
  };
  for (let changed = true; changed;) {
    changed = false;
    const byPair = new Map();
    for (const e of edges) { if (e.a === e.b || e.bridge) continue; const k = Math.min(e.a, e.b) * 100000 + Math.max(e.a, e.b); if (!byPair.has(k)) byPair.set(k, []); byPair.get(k).push(e); }
    for (const pair of byPair.values()) {
      if (pair.length < 2) continue;
      const [A, Bq] = pair.sort((x, y) => plLength(x.pts) - plLength(y.pts));
      const mid = plAt(Bq.pts, plLength(Bq.pts) / 2);
      if (plLength(A.pts) >= PAR_SHORT && plDist(mid.x, mid.z, A.pts) > PAR_NEAR) continue;
      const score = (e) => (refd(e.id) ? 100 : 0) + RANK[e.cls] * 10 - plLength(e.pts) / 1000;
      if (refd(A.id) && refd(Bq.id)) continue;
      const drop = score(A) >= score(Bq) ? Bq : A;
      const removed = removeEdge(drop.id, 'תיקון 1ג');
      (res.parallel || (res.parallel = [])).push({ removed: removed.name, cls: removed.cls, a: removed.a, b: removed.b });
      dropProps(`קשת כפולה n${removed.a}–n${removed.b}`, (kind, x, z) => kind === 'parked' && plDist(x, z, removed.pts) < halfW(removed.cls) + 0.5 && plDist(x, z, (drop === A ? Bq : A).pts) > halfW((drop === A ? Bq : A).cls));
      changed = true;
      break;
    }
  }

  // ---------- 2. צומת בקצה גשר על גדת הנהר ----------
  // J — צומת בקצה גשר, נמוך (על הגדה). המשך אותו כביש (C, קצר) מגיע לצומת בדרגה 2 (K) על הקרקע השטוחה:
  // שאר הזרועות עוברות מ-J ל-K (K נעשה הצומת), ו-J נשאר נקודת הנחיתה של הגשר (דרגה 2). אף צומת לא זז.
  // (להזיז את J עצמו פנימה היה הופך את הגשר לזרוע של הצומת: חיתוך של ~25 מ' וסיפון של ~6 מ' בתוך הצומת)
  const endOf = (id, d) => (d > 0 ? edges[id].b : edges[id].a), startOf = (id, d) => (d > 0 ? edges[id].a : edges[id].b);
  const ang = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]);
  const angGap = (a, b) => { const d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; };
  const wetSeg = (p, q) => isWater(p[0], p[1]) || isWater(q[0], q[1]) || isWater((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  for (const B of edges.filter(e => e.bridge)) {
    for (const jid of [B.a, B.b]) {
      const J = nodes[jid];
      if (degree(jid) < 3 || heightAt(J.x, J.z) >= BANK_LOW) continue;
      const same = e => e !== B && e.cls === B.cls && e.name === B.name;
      const Cs = incident(jid).filter(same);
      const C = Cs.length === 1 ? Cs[0] : null;
      const kid = C && (C.a === jid ? C.b : C.a), K = C && nodes[kid];
      if (!C || C.a === C.b || plLength(C.pts) > BANK_STEP || degree(kid) !== 2 || heightAt(K.x, K.z) < BANK_LOW) { log(`תיקון 2: n${jid} נמוך (${heightAt(J.x, J.z).toFixed(2)} מ') אבל בלי המשך קצר לקרקע שטוחה — לא טופל`); continue; }
      const kP = [K.x, K.z];
      const cPts = C.a === kid ? C.pts : C.pts.slice().reverse(); // מ-K אל J
      const cAng = ang(cPts[0], cPts[1]);
      const legs = incident(jid).filter(e => e !== B && e !== C && e.a !== e.b);
      const notes = [];
      for (const e of legs) {
        const fwd = e.a === jid;
        let pts = fwd ? e.pts.slice() : e.pts.slice().reverse();
        pts[0] = kP.slice();
        // זרוע חדה מול C (פחות מ-60°) — מוותרים על נקודה פנימית בתחילתה, אם הקו החדש יבש ורחוק מבניינים כמו ב-populate (1.5 מ')
        while (pts.length > 2 && angGap(ang(pts[0], pts[1]), cAng) < Math.PI / 3) {
          const cand = [pts[0], ...pts.slice(2)];
          if (wetSeg(cand[0], cand[1]) || buildingClear(cand.slice(0, 2), halfW(e.cls)) < 1.5) break;
          notes.push(`e${e.id} בלי (${pts[1]})`);
          pts = cand;
        }
        e.pts = fwd ? pts : pts.reverse();
        if (fwd) e.a = kid; else e.b = kid;
      }
      // C נשאר כמו שהוא (גם אם הוא "גשר" יבש: הסיפון שלו עולה בקו ישר מהגדה אל הצומת, והשוליים ליד המים לא נשקעים)
      retype(jid); retype(kid);
      for (const e of legs) res.changedEdges.add(e.id);
      // קווי אוטובוס: C בין שתי זרועות שעברו ל-K — מיותר; זרוע שפוגשת את צד הגשר ב-J — עוברת דרך C
      for (const L of world.bus.loops) {
        if (!L.edges.some(id => id === C.id || legs.includes(edges[id]))) continue;
        const E2 = L.edges.slice(), D2 = L.dirs.slice();
        for (let i = 0; i < E2.length; i++) {
          if (E2[i] !== C.id) continue;
          const p = (i - 1 + E2.length) % E2.length, n = (i + 1) % E2.length;
          if (endOf(E2[p], D2[p]) === startOf(E2[n], D2[n])) { E2.splice(i, 1); D2.splice(i, 1); i--; }
        }
        for (let i = 0; i < E2.length; i++) {
          const n = (i + 1) % E2.length, a = endOf(E2[i], D2[i]), b = startOf(E2[n], D2[n]);
          if (a !== b && ((a === jid && b === kid) || (a === kid && b === jid))) { E2.splice(i + 1, 0, C.id); D2.splice(i + 1, 0, C.a === a ? 1 : -1); i++; }
        }
        if (E2.length !== L.edges.length) notes.push(`${L.id}: ${L.edges.length}→${E2.length} קשתות`);
        L.edges = E2; L.dirs = D2;
      }
      // חפצים בתוך הקטעים הראשונים החדשים של הזרועות
      const segs = legs.map(e => ({ p: e.a === kid ? e.pts.slice(0, 2) : e.pts.slice(-2), h: halfW(e.cls) }));
      dropProps(`צומת n${kid}`, (kind, x, z) => segs.some(s => plDist(x, z, s.p) < s.h + 0.5));
      const clear = legs.map(e => `e${e.id} ${buildingClear(e.a === kid ? e.pts.slice(0, 2) : e.pts.slice(-2), halfW(e.cls)).toFixed(1)}`);
      log(`תיקון 2: הצומת n${jid} (${J.x}, ${J.z}, גובה ${heightAt(J.x, J.z).toFixed(2)}) → n${kid} (${K.x}, ${K.z}, גובה ${heightAt(K.x, K.z).toFixed(2)}${K.signal ? ', רמזור' : ''}); זרועות ${legs.map(e => 'e' + e.id).join(', ')}${notes.length ? '; ' + notes.join('; ') : ''}; מרווח מבניינים מעבר לשפת הכביש: ${clear.join(', ')}`);
      res.moved.push({ from: jid, to: kid, at: kP, bridge: B.id, cont: C.id, legs: legs.map(e => e.id) });
    }
  }
  // ---------- 3. לולאה עצמית מנוונת ----------
  // קשת a === b ששטחה כמעט אפס (יוצאת מהצומת וחוזרת על עצמה): חפיפת אספלט ו"גבנון". אם שום דבר לא מפנה אליה — מוסרים אותה;
  // כדי שהמזהים יישארו רציפים, הקשת האחרונה במערך עוברת למקום שלה (וההפניות אליה מתעדכנות).
  for (let id = 0; id < edges.length; id++) {
    const e = edges[id];
    if (e.a !== e.b || Math.abs(polyArea(e.pts)) > 100) continue;
    if (world.bus.loops.some(L => L.edges.includes(id)) || world.poi.some(p => p.edge === id)) { log(`תיקון 3: e${id} — לולאה מנוונת, אבל יש אליה הפניות — לא טופל`); continue; }
    const own = lampsOf(e);
    const last = edges.pop();
    if (last !== e) {
      const from = last.id;
      last.id = id; edges[id] = last;
      for (const L of world.bus.loops) L.edges = L.edges.map(x => (x === from ? id : x));
      for (const p of world.poi) if (p.edge === from) p.edge = id;
      res.newEdges = res.newEdges.map(x => (x === from ? id : x));
      res.slot = { dropped: id, movedFrom: from };
    }
    retype(e.a);
    dropProps(`הלולאה e${id}`, (kind, x, z) => kind === 'lamps' && own.has(`${x},${z}`));
    log(`תיקון 3: הוסרה הלולאה המנוונת e${id} (${e.name}, ${plLength(e.pts).toFixed(0)} מ' בצומת n${e.a})${last !== e ? `; הקשת e${res.slot.movedFrom} עברה למקום ${id}` : ''}; n${e.a}: ${nodes[e.a].kind}${nodes[e.a].signal ? ' רמזור' : ''}`);
    id--;
  }

  // ---------- 4. כביש שהשוליים שלו נכנסים למים ----------
  // heightAt יורד בצוק בשפת המים, כך שמדרכה/שוליים מעבר לשפה נשקעים במים. מזיזים את נקודות הכביש (וגם פינות וקצוות מתים —
  // לא צמתים של 3 דרכים ומעלה) פנימה,
  // הרחק מהמים, עד שכל הרוחב (חצי רוחב + מדרכה, כמו profileOf בעיר) רחוק 0.5 מ' מהמים. מקבלים רק אם: התזוזה ≤ 10 מ',
  // אף בניין לא מתקרב לשפת כביש יותר ממה שהיה (ולא פחות מ-1.5 מ', כמו ב-populate), אין חצייה חדשה של כביש אחר,
  // ושום קשת אחרת לא נכנסת למים יותר מקודם. אחרת — חוזרים למצב הקודם ורושמים למה.
  const sideW = e => { // כמו profileOf ב-src/systems/city/roads.js
    if (e.tag === 'racetrack') return 0;
    const m = plAt(e.pts, plLength(e.pts) / 2), d = districtAt(m.x, m.z).id;
    let sw = e.cls === 'avenue' ? (d === 'downtown' ? 4.6 : 3.6)
      : e.cls === 'street' ? (d === 'downtown' ? 3.6 : d === 'hills' || d === 'rural' ? 1.6 : 2.6)
        : e.cls === 'lane' ? (d === 'oldtown' || d === 'island' || d === 'rural' || d === 'hills' ? 0 : 1.4) : 0;
    if (e.tag === 'promenade') sw = Math.max(sw, 5);
    return sw;
  };
  const reach = e => halfW(e.cls) + sideW(e) + 0.5;
  // דגימות של הרוחב שנוגעות במים: {k: קטע, t, depth: כמה חסר, u: הכיוון הרחק מהמים}
  const wetHits = (pts, R, ds = 1, dq = 0.25) => {
    const out = [];
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k], L = dist(a, b);
      if (L < 1e-6) continue;
      const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
      for (let s = 0; ; s = Math.min(L, s + ds)) {
        const px = a[0] + tx * s, pz = a[1] + tz * s;
        for (const sd of [1, -1]) for (let o = 0; o <= R; o += dq) if (isWater(px - tz * o * sd, pz + tx * o * sd)) { out.push({ k, t: s / L, depth: R - o, ux: tz * sd, uz: -tx * sd }); break; }
        if (s >= L) break;
      }
    }
    return out;
  };
  const nearWater = e => wetHits(e.pts, reach(e) + 2, 3, 1).length > 0; // סינון מהיר
  const wetDepth = e => wetHits(e.pts, reach(e)).reduce((m, h) => Math.max(m, h.depth), 0);
  const crossesOther = (e, ids) => {
    for (let k = 1; k < e.pts.length; k++) {
      const a = e.pts[k - 1], b = e.pts[k];
      for (const f of edges) {
        if (ids.has(f.id) || f.a === e.a || f.a === e.b || f.b === e.a || f.b === e.b) continue;
        for (let j = 1; j < f.pts.length; j++) if (segInter(a[0], a[1], b[0], b[1], f.pts[j - 1][0], f.pts[j - 1][1], f.pts[j][0], f.pts[j][1])) return f.id;
      }
    }
    return -1;
  };
  for (const e of edges.slice()) {
    if (e.bridge || e.a === e.b || !nearWater(e) || !wetHits(e.pts, reach(e)).length) continue;
    const R = reach(e);
    const sE = new Map(), sN = new Map(), before = new Map();
    const save = f => { if (!sE.has(f.id)) { sE.set(f.id, f.pts.map(p => p.slice())); before.set(f.id, { wet: wetDepth(f) }); } };
    let why = null;
    const moveNode = (nid, dx, dz) => {
      const n = nodes[nid];
      // צמתים של 3 דרכים ומעלה, כיכרות וקצוות גשר לא זזים (רק פינות וקצוות מתים)
      if (degree(nid) >= 3 || n.kind === 'roundabout' || incident(nid).some(f => f.bridge)) { why = why || `הצומת n${nid} (דרגה ${degree(nid)}${incident(nid).some(f => f.bridge) ? ', קצה גשר' : ''}) קרוב מדי למים`; return; }
      if (!sN.has(nid)) sN.set(nid, [n.x, n.z]);
      n.x += dx; n.z += dz;
      for (const f of incident(nid)) { save(f); if (f.a === nid) f.pts[0] = [n.x, n.z]; if (f.b === nid) f.pts[f.pts.length - 1] = [n.x, n.z]; }
    };
    save(e);
    for (let it = 0; it < 60 && !why; it++) {
      const hits = wetHits(e.pts, R + 0.25); // מרווח לעיגול
      if (!hits.length) break;
      const push = e.pts.map(() => [0, 0, 0]);
      for (const h of hits) for (const [i, wg] of [[h.k - 1, 1 - h.t], [h.k, h.t]]) {
        if (wg < 0.05) continue;
        const P = push[i]; P[0] += h.ux * wg * h.depth; P[1] += h.uz * wg * h.depth; P[2] = Math.max(P[2], h.depth * wg);
      }
      push.forEach((P, i) => {
        const l = Math.hypot(P[0], P[1]);
        if (!l || P[2] < 0.01) return;
        const st = Math.min(0.25, P[2]), dx = P[0] / l * st, dz = P[1] / l * st;
        if (i === 0) moveNode(e.a, dx, dz); else if (i === e.pts.length - 1) moveNode(e.b, dx, dz);
        else e.pts[i] = [e.pts[i][0] + dx, e.pts[i][1] + dz];
      });
    }
    // עיגול לעשירית ובדיקות
    for (const [nid] of sN) { const n = nodes[nid]; n.x = r1(n.x); n.z = r1(n.z); for (const f of incident(nid)) { if (f.a === nid) f.pts[0] = [n.x, n.z]; if (f.b === nid) f.pts[f.pts.length - 1] = [n.x, n.z]; } }
    for (const [id] of sE) edges[id].pts = edges[id].pts.map(p => [r1(p[0]), r1(p[1])]);
    let shift = 0;
    for (const [id, old] of sE) old.forEach((p, i) => { const q = edges[id].pts[i]; if (q) shift = Math.max(shift, dist(p, q)); });
    const touched = new Set(sE.keys());
    if (!why && wetHits(e.pts, R).some(h => h.depth > 0.05)) why = 'לא יוצא מהמים';
    if (!why && shift > 10) why = `צריך להזיז ${shift.toFixed(1)} מ'`;
    if (!why) for (const id of touched) {
      const f = edges[id], old = sE.get(id), h = halfW(f.cls);
      if (id !== e.id && wetDepth(f) > before.get(id).wet + 0.05) { why = `e${id} נכנס למים`; break; }
      const c = crossesOther(f, touched);
      if (c >= 0) { why = `e${id} חוצה את e${c}`; break; }
      for (const b of world.buildings) {
        const bb = polyBBox(b.poly), fb = bbox([...f.pts, ...old]);
        if (bb[2] < fb[0] - h - 3 || bb[0] > fb[2] + h + 3 || bb[3] < fb[1] - h - 3 || bb[1] > fb[3] + h + 3) continue;
        const d = pts => { let m = Infinity; for (let i = 1; i < pts.length; i++) m = Math.min(m, polySegDist(b.poly, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]) - h); return m; };
        const d0 = d(old), d1 = d(f.pts);
        if (d1 < Math.min(d0, 1.5) - 0.05) { why = `בניין b${b.id} (${d0.toFixed(1)} → ${d1.toFixed(1)} מ' משפת e${id})`; break; }
      }
      if (why) break;
    }
    if (why) {
      for (const [id, old] of sE) edges[id].pts = old;
      for (const [nid, p] of sN) { nodes[nid].x = p[0]; nodes[nid].z = p[1]; }
      log(`תיקון 4: e${e.id} (${e.cls} '${e.name}') — השוליים במים עד ${before.get(e.id).wet.toFixed(1)} מ'; לא תוקן: ${why}`);
      res.wetLeft.push({ edge: e.id, depth: r1(before.get(e.id).wet), why });
      continue;
    }
    for (const id of touched) res.changedEdges.add(id);
    // חפצים: מה שנמצא עכשיו בתוך הכביש, ורכבים חונים שכבר לא על הכביש שלהם
    const T = [...touched].map(id => ({ now: edges[id].pts, old: sE.get(id), h: halfW(edges[id].cls) }));
    dropProps(`הזזת e${e.id}`, (kind, x, z) => T.some(t => {
      const d0 = plDist(x, z, t.old), d1 = plDist(x, z, t.now);
      return kind === 'parked' ? d0 < t.h && Math.abs(d1 - d0) > 0.5 : d1 < t.h + 0.5 && d0 >= t.h + 0.5;
    }));
    log(`תיקון 4: e${e.id} (${e.cls} '${e.name}') זז פנימה עד ${shift.toFixed(1)} מ'${sN.size ? ` (גם ${[...sN.keys()].map(n => 'n' + n).join(', ')})` : ''}; קשתות: ${[...touched].map(id => 'e' + id).join(', ')}`);
    res.wetFixed.push({ edge: e.id, shift: r1(shift), nodes: [...sN.keys()], edges: [...touched] });
  }

  // ---------- 5. פנסים על גשר או על גישה מוגבהת אליו ----------
  // גישה (כמו prepareRoads בעיר): בקצה גשר רטוב, צומת בדרגה 2 בלי רמזור; הקשת השנייה — לא גשר, אותו סוג, ≤ 60 מ', שיפוע ≥ 6%
  const wetBridge = e => e.pts.some((p, i) => isWater(p[0], p[1]) || (i > 0 && isWater((p[0] + e.pts[i - 1][0]) / 2, (p[1] + e.pts[i - 1][1]) / 2)));
  const decks = edges.filter(e => e.bridge), approaches = [];
  for (const B of decks.filter(wetBridge)) for (const nid of [B.a, B.b]) {
    const n = nodes[nid];
    if (degree(nid) !== 2 || n.signal) continue;
    const p = incident(nid).find(f => f !== B);
    if (!p || p.bridge || p.cls !== B.cls) continue;
    const L = plLength(p.pts);
    if (L > 60) continue;
    const far = p.a === nid ? p.pts[p.pts.length - 1] : p.pts[0];
    let g = Math.abs(heightAt(far[0], far[1]) - heightAt(n.x, n.z)) / L;
    for (let k = 0; k < 8; k++) { const A = plAt(p.pts, (L * k) / 8), Q = plAt(p.pts, (L * (k + 1)) / 8); g = Math.max(g, Math.abs(heightAt(Q.x, Q.z) - heightAt(A.x, A.z)) / (L / 8)); }
    if (g >= 0.06) approaches.push(p);
  }
  // על הגשר: כל פנס עד חצי רוחב + 3 מ' מהקו. על הגישה: רק הפנסים של הגישה עצמה (או בתוך הכביש שלה) —
  // הפנסים של הרחובות בצומת שבקצה היבשתי שלה נשארים (הם על הקרקע, לא על הסיפון)
  const own = approaches.map(lampsOf);
  dropProps('על גשר', (kind, x, z) => kind === 'lamps' && (decks.some(e => plDist(x, z, e.pts) < halfW(e.cls) + 3) ||
    approaches.some((e, i) => own[i].has(`${x},${z}`) || plDist(x, z, e.pts) < halfW(e.cls))));
  res.lampsBridge = res.removed.lamps.filter(l => l.why === 'על גשר');
  res.approaches = approaches.map(e => e.id);
  if (res.lampsBridge.length) log(`תיקון 5: הוסרו ${res.lampsBridge.length} פנסים מסיפוני הגשרים ומהגישות המוגבהות (${approaches.map(e => 'e' + e.id).join(', ')})`);

  // ---------- 6. פנסים ליד קטע מוגבה של גישה (לפי הסיפון שהעיר בונה) ----------
  {
    const H = (x, z) => heightAt(x, z);
    const net = prepareRoads(world, { H, district: (x, z) => { const d = districtAt(x, z); return d ? d.id : 'rural'; }, deckY: makeDeckFn(world, H) });
    const segs = [];
    for (const q of net.E) {
      if (!q.struct || !q.draw || !q.approachOf) continue; // רק הגישות (הגשר עצמו — תיקון 5; רציפים — הפנסים שלהם במקומם)
      for (let i = 0; i + 1 < q.draw.length; i++) {
        const a = q.draw[i], b = q.draw[i + 1];
        if (a.deck == null || b.deck == null) continue;
        if (Math.max(a.deck - H(a.x, a.z), b.deck - H(b.x, b.z)) < 0.8) continue; // על הקרקע — הפנס במקומו
        segs.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, r: q.hw + (q.sw > 0 ? q.sw : 0.6) + 3, id: q.e.id });
      }
    }
    const hit = new Set();
    dropProps('ליד גישה מוגבהת', (kind, x, z) => {
      if (kind !== 'lamps') return false;
      for (const s of segs) {
        if (x < Math.min(s.ax, s.bx) - s.r || x > Math.max(s.ax, s.bx) + s.r || z < Math.min(s.az, s.bz) - s.r || z > Math.max(s.az, s.bz) + s.r) continue;
        if (pointSeg(x, z, s.ax, s.az, s.bx, s.bz).d < s.r) { hit.add(s.id); return true; }
      }
      return false;
    });
    const n6 = res.removed.lamps.filter(l => l.why === 'ליד גישה מוגבהת').length;
    res.lampsElevated = n6;
    if (n6) log(`תיקון 6: הוסרו ${n6} פנסים ליד קטעים מוגבהים של גישות לגשרים (${[...hit].map(id => 'e' + id).join(', ')})`);
  }

  // ---------- 7. מרווח בפינות הפנייה אחרי גשר הטבעת המערבי (R5-11) ----------
  // [בניין, הקשת, הצומת שבקצה שלה]: הבניין — בצד החיצוני של הפנייה ב-n37 (633, מול e557) ובפינה הפנימית של הפנייה
  // ב-n36 (1732, מול e40). רק קודקודים שבתוך 60 מ' מהצומת; הבניין מתכווץ פנימה — לא חופף לשום דבר חדש.
  const CORNER_CLEAR = 6;
  for (const [bid, eid, nid] of [[633, 557, 37], [1732, 40, 36]]) {
    const b = world.buildings[bid], e = edges[eid], n = nodes[nid];
    if (!b || !e || !n || (e.a !== nid && e.b !== nid)) { log(`תיקון 7: דילוג (b${bid}/e${eid}/n${nid} לא נמצאו כמצופה)`); continue; }
    const pts = e.a === nid ? e.pts : e.pts.slice().reverse();
    const need = halfW(e.cls) + CORNER_CLEAR;
    let moved = 0;
    b.poly = b.poly.map(([x, z]) => {
      if (Math.hypot(x - n.x, z - n.z) > 60) return [x, z];
      let best = null;
      for (let i = 1; i < pts.length; i++) { const r = pointSeg(x, z, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]); if (!best || r.d < best.d) best = r; }
      if (!best || best.d >= need) return [x, z];
      const cx = best.x, cz = best.z; // הנקודה הקרובה על הקו
      const ux = (x - cx) / best.d, uz = (z - cz) / best.d;
      moved = Math.max(moved, need - best.d);
      return [r1(cx + ux * need), r1(cz + uz * need)];
    });
    if (moved) log(`תיקון 7: בניין ${bid} — הפינה מול e${eid} (צומת n${nid}) נסוגה עד ${moved.toFixed(1)} מ' (מרווח ${CORNER_CLEAR} מ' משפת הכביש)`);
    (res.corners || (res.corners = [])).push({ building: bid, edge: eid, moved: r1(moved) });
  }

  // ---------- 8–10. (r2-roads-clean) עצמים ובניינים על משטח הנסיעה, ותאורה — clearprops.mjs ----------
  Object.assign(res, { clean: clearProps(world, log) });

  // ---------- 11. (r3-rail) המסילה: תוואי, פרופיל גובה, עמודים מחוץ לכבישים, תחנות — rail.mjs ----------
  Object.assign(res, { rail: railRebuild(world, log) });

  // רציפות קווי האוטובוס, ואורכם (אם קשת בקו השתנתה)
  for (const L of world.bus.loops) L.edges.forEach((id, i) => {
    const n = (i + 1) % L.edges.length;
    if (endOf(id, L.dirs[i]) !== startOf(L.edges[n], L.dirs[n])) throw new Error(`fixups: ${L.id} נקטע אחרי e${id}`);
  });
  for (const L of world.bus.loops) L.length = Math.round(L.edges.reduce((s, id) => s + plLength(edges[id].pts), 0));
  // הקשתות מסודרות לפי המזהה, ונקודות הקצה תואמות לצמתים
  edges.forEach((e, i) => {
    if (e.id !== i) throw new Error(`fixups: e${e.id} במקום ${i}`);
    for (const [nid, p] of [[e.a, e.pts[0]], [e.b, e.pts[e.pts.length - 1]]]) if (dist([nodes[nid].x, nodes[nid].z], p) > 0.01) throw new Error(`fixups: e${i} לא נגמר ב-n${nid}`);
  });
  return res;
}

// הפנסים ש-populate שם לאורך קשת (makeProps) — לזיהוי מדויק של הפנסים של קשת שהוסרה
function lampsOf(e) {
  const out = new Set();
  if (e.cls === 'dirt') return out;
  const step = e.cls === 'highway' ? 40 : e.tag === 'promenade' ? 24 : 32, L = plLength(e.pts), h = halfW(e.cls);
  let side = 1;
  for (let s = 8; s < L - 8; s += step) {
    const P = plAt(e.pts, s);
    for (const sd of e.cls === 'highway' || e.cls === 'avenue' || e.bridge ? [1, -1] : [side]) {
      const off = h + (e.bridge ? -0.6 : 1);
      out.add(`${r1(P.x - P.tz * sd * off)},${r1(P.z + P.tx * sd * off)}`);
    }
    side = -side;
  }
  return out;
}
