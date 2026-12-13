// (r2-roads-clean) "ניקוי נוסף של הכבישים" — תיקונים 8–10 של fixups, על הגאומטריה שהעיר באמת בונה.
// populate מציב עצים, פנסים ובניינים לפי המרחק מקו האמצע פחות חצי הרוחב — בלי המדרכות, בלי הפינות המעוגלות של
// הצמתים ובלי הטבעת של הכיכרות. לכן מאות פנסים ועצים עמדו על האספלט של צמתים, ובניינים נכנסו לכיכרות.
// כאן בונים את רשת הכבישים בדיוק כמו המשחק (prepareRoads + buildRoads, דרך tests/roads/lib.mjs) ובודקים מולה:
//   8. עץ / פנס / שלט חוצות על משטח נסיעה (אספלט, שוליים, משטח צומת) → זז אחורה, הרחק מהכביש, עד שהוא על המדרכה
//      או מעבר לה (בלי בניין ובלי מים); אם אין מקום — מוסר
//   9. בניין שנכנס למשטח נסיעה (או עומד עמוק על המדרכה) → הצלע נסוגה פנימה במקביל (מרובע נשאר מרובע), ואם צריך יותר
//      מחצי מהשטח — כל הבניין זז הרחק מהכביש
//  10. תאורה: בכל כביש שצריך להיות מואר (מהיר, שדרה, רחוב; סמטה בעיר העתיקה ובאי) — קטע חשוך של LIT_GAP מ' ומעלה
//      מקבל פנסים (כל ~30 מ', לסירוגין, באותו כלל מיקום כמו populate), כך שאין קטע חשוך בלילה
// דטרמיניסטי ובלי RNG. מזהים של עצים/פנסים לא נשמרים ממילא (מערכים); המערכים רק מתעדכנים במקום.
import { buildNet, hits, triY } from '../../tests/roads/lib.mjs';
import { ROAD_LIFT } from '../../src/systems/city/roads.js';
import { pointInPoly, isWater } from '../../src/shared/terrain.js';

const r1 = (v) => Math.round(v * 10) / 10;
const TAU = Math.PI * 2;
const headingOf = (fx, fz) => { let h = Math.atan2(fx, -fz) % TAU; if (h < 0) h += TAU; return Math.round(h * 1000) / 1000; };
const MARGIN = 0.6;   // מרווח של בניין משפת משטח הנסיעה
export const LIT_GAP = 24;   // קטע חשוך ארוך מזה — מקבל פנסים
export const LIT_STEP = 30;  // מרווח הפנסים החדשים
const CLASSIC = new Set(['oldtown', 'island']);
// ראש הפנס (props.js): מודרני — 1.75 מ' לכיוון ה-heading, רדיוס 19; קלאסי — על העמוד, רדיוס 12.5. השימושי ~0.65–0.7 מהרדיוס
export const lampHead = (l, district) => (CLASSIC.has(district) ? [l[0], l[1], 12.5 * 0.7] : [l[0] + Math.sin(l[2]) * 1.75, l[1] - Math.cos(l[2]) * 1.75, 19 * 0.65]);
// אילו כבישים צריכים להיות מוארים בלילה (גשרים — פנסי הסיפון של bridges.js)
export const wantsLight = (q) => !q.e.bridge && (q.e.cls === 'highway' || q.e.cls === 'avenue' || q.e.cls === 'street' || (q.e.cls === 'lane' && CLASSIC.has(q.dist)));

export function clearProps(world, log = () => {}) {
  const res = { lampsMoved: 0, lampsDropped: 0, treesMoved: 0, treesDropped: 0, billboardsMoved: 0, buildings: [], buildingsLeft: [], lampsAdded: 0 };
  const B = buildNet(world);
  const { net, H } = B;
  const E = net.E;

  // ---- שאילתות ----
  const driveTri = (x, z) => {
    const g = H(x, z) + ROAD_LIFT;
    return hits(B, x, z, (t) => (t.cls === 'road' || t.cls === 'shoulder') && Math.abs(triY(t, x, z) - g) < 1.2, 0)[0] || null;
  };
  const RING = [[1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]];
  const onDrive = (x, z, r) => {
    if (driveTri(x, z)) return true;
    for (const [a, b] of RING) if (driveTri(x + a * r, z + b * r)) return true;
    return false;
  };
  // בניינים ברשת
  const BC = 40, bgrid = new Map();
  world.buildings.forEach((b, i) => {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of b.poly) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
    for (let a = Math.floor(minX / BC); a <= Math.floor(maxX / BC); a++) for (let c = Math.floor(minZ / BC); c <= Math.floor(maxZ / BC); c++) {
      const k = a * 1000 + c; let l = bgrid.get(k); if (!l) bgrid.set(k, (l = [])); l.push(i);
    }
  });
  const inBuilding = (x, z, pad = 0) => {
    for (const i of bgrid.get(Math.floor(x / BC) * 1000 + Math.floor(z / BC)) || []) {
      const P = world.buildings[i].poly;
      if (pointInPoly(x, z, P)) return true;
      if (pad > 0) for (const [a, b] of RING) if (pointInPoly(x + a * pad, z + b * pad, P)) return true;
    }
    return false;
  };
  // הקו הקרוב (קשת) — הכיוון "הרחק מהכביש" לעץ בלי heading
  const nearestAxis = (x, z) => {
    let best = null;
    for (const q of E) {
      const P = q.pts;
      for (let i = 0; i + 1 < P.length; i++) {
        const a = P[i], b = P[i + 1];
        if (Math.min(a[0], b[0]) - 40 > x || Math.max(a[0], b[0]) + 40 < x || Math.min(a[1], b[1]) - 40 > z || Math.max(a[1], b[1]) + 40 < z) continue;
        const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9;
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
        const px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(px - x, pz - z);
        if (!best || d < best.d) best = { d, px, pz, q };
      }
    }
    return best;
  };
  const awayFrom = (x, z, t) => {
    // משטח צומת/כיכר — רדיאלית מהמרכז שלו; קשת — בניצב לקו שלה
    if (t && t.o.t === 'n') { const n = net.J[t.o.id].n; const d = Math.hypot(x - n.x, z - n.z) || 1; return [(x - n.x) / d, (z - n.z) / d]; }
    const a = nearestAxis(x, z);
    if (!a || a.d < 1e-3) return null;
    return [(x - a.px) / a.d, (z - a.pz) / a.d];
  };
  // חיפוש מקום פנוי: אחורה לאורך הכיוון, ואז בזוויות ±30°/±60°
  const relocate = (x, z, dir, r, opts = {}) => {
    if (!dir) return null;
    for (const rot of [0, 0.5236, -0.5236, 1.0472, -1.0472]) {
      const c = Math.cos(rot), s = Math.sin(rot), ux = dir[0] * c - dir[1] * s, uz = dir[0] * s + dir[1] * c;
      for (let d = 0.5; d <= (opts.max || 8); d += 0.5) {
        const nx = x + ux * d, nz = z + uz * d;
        if (onDrive(nx, nz, r + 0.3) || isWater(nx, nz) || inBuilding(nx, nz, r + 0.3)) continue;
        if (opts.ok && !opts.ok(nx, nz)) continue;
        return [nx, nz];
      }
    }
    return null;
  };

  // ---- 8. עצים, פנסים ושלטי חוצות על משטח נסיעה ----
  const P = world.props;
  const lamps = [];
  for (const l of P.lamps) {
    if (!onDrive(l[0], l[1], 0.25)) { lamps.push(l); continue; }
    const f = [-Math.sin(l[2]), Math.cos(l[2])]; // הפנס פונה אל הכביש — אחורה = הרחק ממנו
    const to = relocate(l[0], l[1], f, 0.25, { max: 6 });
    if (to) { lamps.push([r1(to[0]), r1(to[1]), l[2]]); res.lampsMoved++; } else res.lampsDropped++;
  }
  P.lamps = lamps;
  const trees = [];
  for (const t of P.trees) {
    if (!onDrive(t[0], t[1], 0.4)) { trees.push(t); continue; }
    const tri = driveTri(t[0], t[1]);
    const to = relocate(t[0], t[1], awayFrom(t[0], t[1], tri), 0.4, { max: 8, ok: (x, z) => !trees.some((o) => Math.abs(o[0] - x) < 2 && Math.abs(o[1] - z) < 2 && Math.hypot(o[0] - x, o[1] - z) < 2) });
    if (to) { trees.push([r1(to[0]), r1(to[1]), t[2]]); res.treesMoved++; } else res.treesDropped++;
  }
  P.trees = trees;
  for (const b of P.billboards) {
    const W = b.size === 'large' ? 12 : 6.4, ux = Math.cos(b.heading), uz = Math.sin(b.heading);
    const bad = (x, z) => [-0.5, 0, 0.5].some((s) => onDrive(x + ux * W * s, z + uz * W * s, 0.4));
    if (!bad(b.x, b.z)) continue;
    const f = [-Math.sin(b.heading), Math.cos(b.heading)];
    for (let d = 1; d <= 10; d++) if (!bad(b.x + f[0] * d, b.z + f[1] * d)) { b.x = r1(b.x + f[0] * d); b.z = r1(b.z + f[1] * d); res.billboardsMoved++; break; }
  }
  log(`תיקון 8: על משטח נסיעה — פנסים: ${res.lampsMoved} זזו, ${res.lampsDropped} הוסרו; עצים: ${res.treesMoved} זזו, ${res.treesDropped} הוסרו; שלטי חוצות: ${res.billboardsMoved}`);

  // ---- 9. בניינים שנכנסים למשטח נסיעה ----
  // הצלע שנכנסת למשטח זזה פנימה, במקביל: שני הקודקודים שלה נעים לאורך הצלעות השכנות (מרובע נשאר מרובע — הגגות
  // של buildings.js בנויים על ארבעה קודקודים), בצעדים של 0.25 מ', עד שאין אף נקודה של הקיר על המשטח (+ MARGIN)
  const area = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length]; s += a[0] * c[1] - c[0] * a[1]; } return s / 2; };
  // קיר שעומד "עמוק" על המדרכה — כל הסביבה שלו ברדיוס 0.6 מ' מדרכה (הולכי הרגל נכנסים בקיר); עד שפת המדרכה — בסדר
  const walkAt = (x, z) => { const g = H(x, z) + ROAD_LIFT; return hits(B, x, z, (t) => t.cls === 'walk' && Math.abs(triY(t, x, z) - g) < 1.2, 0).length > 0; };
  const deepWalk = (x, z) => walkAt(x, z) && RING.every(([u, v]) => walkAt(x + u * 0.6, z + v * 0.6));
  const badEdges = (poly, walk = true) => {
    const out = new Set();
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], c = poly[(i + 1) % poly.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(2, Math.ceil(L / 0.75));
      for (let k = 0; k <= n; k++) { const x = a[0] + ((c[0] - a[0]) * k) / n, z = a[1] + ((c[1] - a[1]) * k) / n; if (onDrive(x, z, k === 0 || k === n ? 0 : MARGIN) || (walk && k > 0 && k < n && deepWalk(x, z))) { out.add(i); break; } }
    }
    return out;
  };
  for (const b of world.buildings) {
    const bad0 = badEdges(b.poly);
    if (!bad0.size) continue;
    let poly = b.poly.map((p) => p.slice());
    const a0 = area(b.poly);
    let ok = false;
    // הזזת הצלעות הרעות פנימה, עד שנשאר minFrac מהשטח
    const shrink = (minFrac, walk) => {
      let P = b.poly.map((p) => p.slice());
      for (let it = 0; it < 120; it++) {
        const bad = badEdges(P, walk);
        if (!bad.size) return P;
        const n = P.length, next = P.map((p) => p.slice());
        for (const i of bad) {
          const j = (i + 1) % n, pi = (i - 1 + n) % n, nj = (j + 1) % n;
          for (const [v, w] of [[i, pi], [j, nj]]) {
            const dx = P[w][0] - P[v][0], dz = P[w][1] - P[v][1], L = Math.hypot(dx, dz);
            if (L > 0.6) { next[v][0] += (dx / L) * 0.25; next[v][1] += (dz / L) * 0.25; }
          }
        }
        P = next;
        if (Math.abs(area(P)) < Math.abs(a0) * minFrac || Math.sign(area(P)) !== Math.sign(a0)) return null;
      }
      return null;
    };
    const sh = shrink(0.5, true);
    if (sh) { poly = sh; ok = true; }
    if (!ok) {
      // לא מספיק להזיז צלע (בעיקר בכיכרות — populate לא ידע על הטבעת): כל הבניין זז הרחק מהמשטח, בלי לשנות צורה,
      // עד 24 מ' — בלי לגעת בבניין אחר, במים או במשטח נסיעה אחר
      let cx = 0, cz = 0; for (const p of b.poly) { cx += p[0] / b.poly.length; cz += p[1] / b.poly.length; }
      let t = null;
      for (const [x, z] of b.poly) { t = driveTri(x, z); if (t) break; }
      if (!t) for (let i = 0; i < b.poly.length && !t; i++) { const a = b.poly[i], c = b.poly[(i + 1) % b.poly.length]; for (let k = 1; k < 8 && !t; k++) t = driveTri(a[0] + ((c[0] - a[0]) * k) / 8, a[1] + ((c[1] - a[1]) * k) / 8); }
      const dir = awayFrom(cx, cz, t);
      const others = (x, z) => { for (const i of bgrid.get(Math.floor(x / BC) * 1000 + Math.floor(z / BC)) || []) { const o = world.buildings[i]; if (o !== b && pointInPoly(x, z, o.poly)) return true; } return false; };
      // הכיוונים: הרחק מהמשטח (±45°, ±90°), ואחריהם כל שמונת הכיוונים; המרחק הקצר ביותר שעובד
      const dirs = [];
      if (dir) for (const rot of [0, 0.7854, -0.7854, 1.5708, -1.5708]) dirs.push([dir[0] * Math.cos(rot) - dir[1] * Math.sin(rot), dir[0] * Math.sin(rot) + dir[1] * Math.cos(rot)]);
      for (let k = 0; k < 8; k++) dirs.push([Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)]);
      for (let d = 0.5; d <= 24 && !ok; d += 0.5) for (const [ux, uz] of dirs) {
        if (ok) break;
        const cand = b.poly.map(([x, z]) => [x + ux * d, z + uz * d]);
        if (badEdges(cand).size) continue;
        let clash = false;
        for (let i = 0; i < cand.length && !clash; i++) {
          const a = cand[i], c = cand[(i + 1) % cand.length];
          for (let k = 0; k < 6 && !clash; k++) { const x = a[0] + ((c[0] - a[0]) * k) / 6, z = a[1] + ((c[1] - a[1]) * k) / 6; if (others(x, z) || isWater(x, z)) clash = true; }
        }
        // (וגם בניין אחר שנכנס למקום החדש)
        if (!clash) for (const [x, z] of cand) for (const i of bgrid.get(Math.floor(x / BC) * 1000 + Math.floor(z / BC)) || []) { const o = world.buildings[i]; if (o !== b && o.poly.some((p) => pointInPoly(p[0], p[1], cand))) { clash = true; break; } }
        if (clash) continue;
        poly = cand; ok = true; res.buildingsShifted = (res.buildingsShifted || 0) + 1;
      }
    }
    if (!ok) {
      // מוצא אחרון: רק מחוץ למשטח הנסיעה (לא בהכרח מחוץ למדרכה), עד חמישית מהשטח
      const sh2 = shrink(0.2, false);
      if (sh2) { poly = sh2; ok = true; }
    }
    if (ok) {
      b.poly = poly.map(([x, z]) => [r1(x), r1(z)]);
      res.buildings.push({ id: b.id, edges: bad0.size, area: Math.round((1 - area(b.poly) / a0) * 100) });
    } else res.buildingsLeft.push({ id: b.id, edges: bad0.size });
  }
  if (res.buildings.length || res.buildingsLeft.length) log(`תיקון 9: בניינים שנכנסו למשטח נסיעה — ${res.buildings.length} נסוגו (${res.buildings.map((b) => `${b.id} −${b.area}%`).join(', ')})${res.buildingsLeft.length ? `; לא טופלו: ${res.buildingsLeft.map((b) => b.id).join(', ')}` : ''}`);

  // ---- 10. תאורה ----
  const heads = [];
  const HG = new Map(), HC = 25;
  const addHead = (h) => { heads.push(h); const k = Math.floor(h[0] / HC) * 100003 + Math.floor(h[1] / HC); let l = HG.get(k); if (!l) HG.set(k, (l = [])); l.push(h); };
  for (const l of P.lamps) addHead(lampHead(l, B.districtAt(l[0], l[1])));
  for (const a of world.areas || []) {
    if (!a.poly) continue;
    if (a.kind === 'plaza') for (const p of a.poly) addHead([p[0], p[1], 12.5 * 0.7]);
    if (['yard', 'apron', 'parking', 'runway', 'taxiway'].includes(a.kind)) for (const p of a.poly) addHead([p[0], p[1], 40]);
  }
  for (const s of B.signalHeads || []) addHead([s.x, s.z, 6]);
  const litAt = (x, z) => {
    const gx = Math.floor(x / HC), gz = Math.floor(z / HC);
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const h of HG.get((gx + a) * 100003 + gz + b) || []) if (Math.hypot(h[0] - x, h[1] - z) <= h[2]) return true;
    return false;
  };
  const along = (q, s) => {
    const A = q.arcS, Q = q.pts; s = Math.max(0, Math.min(q.L, s));
    let i = 1; while (i < A.length - 1 && A[i] < s) i++;
    const a = Q[i - 1], b = Q[i], seg = A[i] - A[i - 1] || 1e-6, t = (s - A[i - 1]) / seg;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / seg, (b[1] - a[1]) / seg];
  };
  // מואר = אחד משני הנתיבים (רבע רוחב מכל צד של הקו) בטווח של פנס — בשדרה רחבה פנס קלאסי מהמדרכה לא מגיע לקו האמצע
  const laneLit = (q, s) => { const p = along(q, s), o = q.hw / 2; return litAt(p[0] - p[3] * o, p[1] + p[2] * o) || litAt(p[0] + p[3] * o, p[1] - p[2] * o); };
  const added = new Map();
  for (const q of E) {
    if (!wantsLight(q)) continue;
    const s0 = q.trimA, s1 = q.L - q.trimB;
    if (s1 - s0 < 10) continue;
    // הקטעים החשוכים
    const runs = [];
    let st = null;
    for (let s = s0; s <= s1 + 1e-6; s += 2) {
      if (laneLit(q, s)) { if (st != null && s - st >= LIT_GAP) runs.push([st, s]); st = null; } else if (st == null) st = s;
    }
    if (st != null && s1 - st >= LIT_GAP) runs.push([st, s1]);
    for (const [ra, rb] of runs) {
      const n = Math.max(1, Math.ceil((rb - ra) / LIT_STEP));
      for (let k = 0; k < n; k++) {
        const s = ra + ((rb - ra) * (k + 0.5)) / n;
        if (laneLit(q, s)) continue; // פנס קודם בקטע כבר מאיר כאן
        const side0 = (q.e.id + Math.round(s / LIT_STEP)) % 2 ? 1 : -1;
        let placed = null;
        for (const side of [side0, -side0]) {
          for (const ds of [0, 4, -4, 8, -8]) {
            const p = along(q, s + ds), rx = -p[3], rz = p[2];
            const off = q.sw >= 1.2 ? q.hw + Math.min(1, q.sw - 0.4) : q.hw + (q.shoulder ? 1.6 : 0.6) + 0.7;
            const x = p[0] + rx * off * side, z = p[1] + rz * off * side;
            if (onDrive(x, z, 0.4) || isWater(x, z) || inBuilding(x, z, 0.6)) continue;
            if (P.trees.some((t) => Math.abs(t[0] - x) < 1.5 && Math.abs(t[1] - z) < 1.5)) continue;
            placed = [r1(x), r1(z), headingOf(-rx * side, -rz * side)];
            break;
          }
          if (placed) break;
        }
        if (!placed) continue;
        P.lamps.push(placed);
        addHead(lampHead(placed, B.districtAt(placed[0], placed[1])));
        added.set(q.dist, (added.get(q.dist) || 0) + 1);
        res.lampsAdded++;
      }
    }
  }
  log(`תיקון 10: נוספו ${res.lampsAdded} פנסים בקטעים חשוכים (${[...added].map(([d, n]) => `${d} ${n}`).join(', ')})`);
  return res;
}
