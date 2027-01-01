// חניוני הכלים והמסלולים: איפה כל כלי חונה, ואיך הוא נוסע משם אל המטוס ובחזרה. קוד טהור.
//   מערב (ליד עמדות המטען): טור מקומות לאורך המעבר, ורציף לרכבות המזוודות ; מזרח (צפונית לעמדות המרוחקות): שורה ארוכה ; אוטובוסים בקצה המזרחי.
// כאן רק הקווים; מתי יוצאים ומי קודם — road.js.
import { filletPath } from '../layout.js';
import { VEH, localsOf } from './plan.js';
import { parkPosts } from './services/parktow.js';
import { lotsOf } from '../../../../shared/gse_lots.js';

export function depotLayout(L) {
  const D = lotsOf(L), slots = D.slots, zF = L.terminal.zFace;
  // ציוד שעומד תמיד ליד העמדה שלו
  for (const s of D.ga ? [...L.stands, ...L.ga.stands] : L.stands) for (const q of localsOf(s, zF)) slots.push({ id: 'L' + s.id + q.kind, yard: 'L', stand: s.id, ...q, busy: 0 });
  slots.push(...parkPosts(L));
  return D;
}

export function createDepot(G) {
  const { L, C, road } = G, D = depotLayout(L), slots = D.slots, ZW = C.ZW, ZE = C.ZE, zF = C.zFace, W = D.W, E = D.E, Q = D.Q, ga = D.ga, Y = { E, C: Q };
  // ---------- הנתיבים: ישרים שנוסעים בהם בטור ----------
  road.addTrack('W', 'x', ZW, -1, L.apron.x1, L.apron.x0 - 700); road.addTrack('E', 'x', ZE, 1, L.apron.x0 - 700, L.apron.x1);
  road.addTrack('Ws', 'z', W.S, 1, zF, ZW - 5); road.addTrack('Wn', 'z', W.N, -1, ZE, zF);
  road.addTrack('Es', 'z', E.S, 1, E.lw, ZW - 5); road.addTrack('En', 'z', E.N, -1, ZE, E.le);
  road.addTrack('Ew', 'x', E.lw, -1, L.apron.x1, E.S); road.addTrack('Ee', 'x', E.le, 1, E.N, L.apron.x1);
  if (Q) { road.addTrack('Cs', 'z', Q.S, 1, Q.lw, ZW - 5); road.addTrack('Cn', 'z', Q.N, -1, ZE, Q.le); road.addTrack('Cw', 'x', Q.lw, 1, Q.end, Q.S); road.addTrack('Ce', 'x', Q.le, -1, Q.N, Q.end); }
  if (ga) { road.addTrack('Pw', 'x', ga.ZW, -1, ga.x1, ga.x0); road.addTrack('Pe', 'x', ga.ZE, 1, ga.x0, ga.x1); ga.cols.forEach((c, i) => road.addTrack('Pc' + i, 'z', c, 1, ga.ZW, ga.aisle)); }
  road.addTrack('Un', 'z', L.terminal.x1 - 12.6, -1, ZE, zF);

  const RC = (kind) => (kind === 'bus' ? 9 : kind === 'train' ? 3.5 : 5);
  /** הכלי של המקום s מתאים לעמדה stand: ציוד קבוע — רק שלו ; הפרטיים — מהמגרש שלהם ; אוטובוסים — המרוחקות שבמערב ממגרש התובלה */
  const fits = (s, stand) => (s.yard === 'R' ? false : s.yard === 'L' ? s.stand === stand.id : (s.yard === 'P') === !!stand.ga && (s.kind !== 'bus' || (s.yard === 'C') === !!stand.remote));
  const d = (s, x) => Math.abs(s.x - x) + (s.yard === 'E' || s.yard === 'C' ? 60 : 0);
  function near(kind, x, stand) { const out = []; for (const s of slots) if (s.kind === kind && !s.busy && fits(s, stand)) out.push(s); return out.sort((a, b) => d(a, x) - d(b, x)); }
  const etaOf = (slot, x) => slot.yard === 'L' ? 9 : slot.yard === 'P' ? Math.abs(slot.x - x) / 5.6 + 14 : (Math.abs(slot.x - x) + (slot.yard === 'E' ? 130 : slot.yard === 'C' ? 90 : 70)) / 5.6 + 8;
  const lanes = (slot) => (slot && slot.yard === 'P' ? ga : C);
  function line(pts, rs) {
    const P = [], R = [];
    pts.forEach((p, i) => { const q = P[P.length - 1]; if (q && Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.15) return; P.push([p[0], p[1]]); R.push(rs[i] == null ? 4.5 : rs[i]); });
    if (P.length < 2) { P.push([P[0][0] + 0.01, P[0][1]]); R.push(0); }
    return filletPath(P, R, 1);
  }
  // ---------- הקווים ----------
  /** מ-xa אל xb על הכביש. כלי ארוך שפונה בולט החוצה, אל הכנפיים שעל ציר ההסעה: במסלול הדרומי הוא פונה מעט לפני הנתיב ונכנס אליו בהדרגה */
  function along(kind, A, xa, xb, rc, add) {
    const Ln = (VEH[kind === 'train' ? 'tug' : kind] || VEH.tug).L, k = xb > xa && A === C && xb - xa > 44 ? (Ln > 7.4 ? 1.3 : Ln > 6.2 ? 0.7 : 0) : 0, z = xb > xa ? A.ZE : A.ZW;
    add([xa, z - k], rc); if (k) { add([xa + 18, z], 30); add([xb - 18, z], 30); } add([xb, z - k], rc);
  }
  /** מהמקום (slot, או from — נקודות מתוך אולם המיון) אל השירות sv */
  function toStand(kind, slot, sv, from) {
    if (sv.local) return [{ path: line(sv.local, [0, sv.r, sv.r, 0]) }];
    const legs = [], rc = RC(kind), pts = [], rs = [], add = (p, r) => { pts.push(p); rs.push(r); }; let col;
    if (from) { from.forEach((p) => add(p, 3.5)); col = from[from.length - 1][0]; }
    else if (slot.yard === 'W') { col = W.S; legs.push({ path: line([[slot.x, slot.z], [col, slot.z], [col, slot.z - 7]], [0, 3.6, 0]), rev: true }); add([col, slot.z - 7], 0); }
    else if (Y[slot.yard]) { const y = Y[slot.yard], r = kind === 'bus' ? 6.5 : 4; col = y.S; legs.push({ path: line([[slot.x, slot.z], [slot.x, y.lw], [slot.x + (r + 3) * y.sg, y.lw]], [0, r, 0]), rev: true }); add([slot.x + (r + 3) * y.sg, y.lw], 0); add([col, y.lw], 4.5); }
    else if (slot.yard === 'P') { col = slot.x; add([slot.x, slot.z], 0); }
    else if (slot.yard === 'B') return [{ path: line([[slot.x, slot.z], [slot.x, E.bus], [sv.xl, E.bus], ...sv.in], [0, rc, rc, 0]) }];   // אוטובוס: לאורך החזית, ודרומה אל ליד המטוס
    else { col = slot.x; add([col, slot.z], 0); }
    const A = lanes(slot), xl = sv.xi == null ? sv.xl : sv.xi;
    along(kind, A, col, xl, rc, add); for (const p of sv.in) add(p, sv.r);
    legs.push({ path: line(pts, rs) }); return legs;
  }
  // מהכביש (נקודה xl) אל המקום: הנקודות הנוספות
  function tail(kind, slot, home, xl, add) {
    const rc = RC(kind), A = lanes(slot), y = slot && Y[slot.yard], col = home ? home[0][0] : y ? y.N : slot.yard === 'P' ? slot.col : slot.yard === 'B' ? slot.x : slot.yard === 'T' ? slot.n : W.N;
    along(kind, A, xl, col, rc, add);
    if (home) home.forEach((p) => add(p, 3.5));
    else if (slot.yard === 'W') { add([col, slot.z], 4.5); add([slot.x, slot.z], 0); }
    else if (y) { add([col, y.le], 4.5); add([slot.x, y.le], 4.5); add([slot.x, slot.z], 0); }
    else if (slot.yard === 'P') { add([col, ga.aisle], 3.4); add([slot.x, ga.aisle], 3.4); add([slot.x, slot.z], 0); }
    else if (slot.yard === 'B') add([slot.x, slot.z], 0);
    else { add([col, zF + 9], 3.5); add([slot.x, zF + 9], 3.5); add([slot.x, slot.z], 0); }
  }
  /** מהעמדה הביתה (או אל נקודות home באולם) */
  function toHome(kind, slot, sv, home, stop) {
    if (sv.local) return [{ path: line(sv.local.slice().reverse(), [0, sv.r, sv.r, 0]), rev: true }];
    const legs = [], pts = [], rs = [], add = (p, r) => { pts.push(p); rs.push(r); };
    if (sv.out[0].rev) legs.push({ path: line(sv.out[0].pts, sv.out[0].rs || [0, sv.r, 0]), rev: true });
    for (const p of sv.out[sv.out.length - 1].pts) add(p, sv.r);
    tail(kind, slot, home, sv.xl, add); legs.push({ path: line(pts, rs) });
    if (stop) { legs[legs.length - 1].wait = stop.wait; legs.push(...fromHall(slot, stop.exit)); } return legs;
  }
  /** ישר ממטוס למטוס, בלי לחזור לחניון */
  function between(kind, a, b) {
    const legs = [], pts = [], rs = [], rc = RC(kind), add = (p, r) => { pts.push(p); rs.push(r); }, A = b.ga ? ga : C;
    if (a.out[0].rev) legs.push({ path: line(a.out[0].pts, [0, a.r, 0]), rev: true });
    for (const p of a.out[a.out.length - 1].pts) add(p, a.r);
    along(kind, A, a.xl, b.xl, rc, add); for (const p of b.in) add(p, b.r); legs.push({ path: line(pts, rs) }); return legs;
  }
  /** מנקודה על הרחבה (הגורר אחרי הניתוק) */
  function fromPoint(kind, slot, x, z, via) { const pts = [[x, z]], rs = [0]; if (via) for (const p of via) { pts.push(p); rs.push(4.5); } tail(kind, slot, null, via ? via[via.length - 1][0] : x, (p, r) => { pts.push(p); rs.push(r); }); return [{ path: line(pts, rs) }]; }
  /** מתוך אולם המיון (pts — עד הפתח) לרציף הרכבות */
  function fromHall(slot, home) { const pts = home.map((p) => p), rs = pts.map(() => 3.5); tail('train', slot, null, home[home.length - 1][0], (p, r) => { pts.push(p); rs.push(r); }); return [{ path: line(pts, rs) }]; }
  const plain = (pts, r = 3.5) => [{ path: line(pts, pts.map(() => r)) }];
  return { ...D, near, fits, etaOf, toStand, toHome, between, fromPoint, fromHall, plain };
}
