// חניוני הכלים והמסלולים: איפה כל כלי חונה, ואיך הוא נוסע משם אל המטוס ובחזרה. קוד טהור.
//   מערב (ליד עמדות המטען): טור מקומות לאורך המעבר, ורציף לרכבות המזוודות ; מזרח (צפונית לעמדות המרוחקות): שורה ארוכה ; אוטובוסים בקצה המזרחי.
// כאן רק הקווים; מתי יוצאים ומי קודם — road.js.
import { filletPath } from '../layout.js';
import { VEH, localsOf } from './plan.js';

// כמה כלים מכל סוג, ובאיזה חניון. הסדר — מהקרוב לכביש
const WEST = ['push', 'fuel', 'water', 'lav', 'cater', 'clean', 'push', 'fuel', 'loader', 'clean', 'loader', 'cater', 'push'];
const EAST = ['push', 'fuel', 'cater', 'clean', 'push', 'water', 'lav', 'fuel', 'cater', 'clean', 'push', 'crew', 'fuel', 'cater', 'clean', 'water', 'lav', 'push', 'crew', 'fuel', 'cater', 'clean', 'push'];
// מגרש התובלה (ליד המסוף): משרת את המטען ואת המרוחקות שבמערב. מהעמודות שבמזרח אל קצה המגרש
const CARGO = ['bus', 'bus', 'bus', 'push', 'fuel', 'water', 'lav', 'cater', 'clean', 'push', 'loader', 'crew', 'fuel', 'cater', 'clean', 'push'];
// המגרש של הפרטיים: שלושה גושים בין מעברי המכליות, עם הפנים אל הנתיב
const GA = [['crew', 'push', 'fuel'], ['lav', 'crew', 'push'], ['fuel', 'crew', 'push']];
const N_BUS = 3;
const PITCH = (k) => (k === 'loader' ? 4.2 : k === 'bus' ? 5 : 3.2);

export function depotLayout(L) {
  const x0 = L.terminal.x0, x1 = L.terminal.x1, zF = L.terminal.zFace, slots = [];
  const W = { id: 'W', S: x0 - 13.5, N: x0 - 8.1, bay: x0 - 23.5 }, E = { id: 'E', S: x1 + 2.3, N: x1 + 6.5, bay: zF - 20, lw: zF - 10.5, le: zF - 6, bus: zF + 2.6, sg: 1 };
  const cg = L.stands.some((s) => s.id === 'K3'), Q = cg ? { id: 'C', S: 1474.7, N: 1470.5, bay: zF + 48, lw: zF + 58.3, le: zF + 62.8, sg: -1, end: 1404 } : null;
  const ga = L.ga && L.ga.stands ? gaLanes(L) : null;
  let z = zF + 62.4;
  for (const k of WEST) { z -= PITCH(k) / 2; slots.push({ id: 'W' + slots.length, yard: 'W', kind: k, x: W.bay, z, h: 1.5 * Math.PI, busy: 0 }); z -= PITCH(k) / 2; }
  let x = x1 + 10.6;
  if (Q) { let q = Q.N - 4.1; CARGO.forEach((k, i) => { q -= PITCH(k) / 2; slots.push({ id: 'C' + i, yard: 'C', kind: k, x: q, z: Q.bay + (k === 'bus' ? 1.5 : 0), h: 0, busy: 0 }); q -= PITCH(k) / 2; }); }
  if (ga) ga.cols.forEach((c, j) => GA[j].forEach((k, i) => slots.push({ id: 'P' + j + i, yard: 'P', kind: k, col: c, x: c + 7 + i * 3.2, z: ga.bay, h: Math.PI, busy: 0, scale: k === 'fuel' ? 0.72 : 1 })));
  EAST.forEach((k, i) => { x += PITCH(k) / 2; slots.push({ id: 'E' + i, yard: 'E', kind: k, x, z: E.bay, h: 0, busy: 0 }); x += PITCH(k) / 2; });
  // רציפי הרכבות: נכנסות מצפון, יוצאות דרומה. n — הטור שבו עולים אליהם
  for (let i = 0; i < 5; i++) slots.push({ id: 'T' + i, yard: 'T', n: W.N, kind: 'train', x: x0 - 4.2 + i * 2.05, z: zF + 60, h: Math.PI, busy: 0 });
  for (let i = 0; i < 4; i++) slots.push({ id: 'U' + i, yard: 'T', n: x1 - 12.6, kind: 'train', x: x1 - 9.6 + i * 2.4, z: zF + 60, h: Math.PI, busy: 0 });
  for (let i = 0; i < N_BUS; i++) slots.push({ id: 'B' + i, yard: 'B', kind: 'bus', x: L.apron.x1 - 7.75 + i * 3.2, z: zF + 30, h: 0, busy: 0 });
  // ציוד שעומד תמיד ליד העמדה שלו
  for (const s of ga ? [...L.stands, ...L.ga.stands] : L.stands) for (const q of localsOf(s, zF)) slots.push({ id: 'L' + s.id + q.kind, yard: 'L', stand: s.id, ...q, busy: 0 });
  return { W, E, Q, ga, slots, xEnd: x, player: { x: W.bay, z: z - 2, h: 0.5 * Math.PI }, yard: { x0: x1 + 0.5, x1: L.apron.x1, z0: zF - 27, z1: zF + 0.5 } };
}

/** הפרטיים: שני נתיבי שירות בין הנתיב של הקלים לבין אפי הסילונים, ומעברים צפונה אל הקלים. booths — ביתני העובדים */
function gaLanes(L) {
  const z = L.ga.laneZ, back = L.ga.stands.filter((s) => s.back).map((s) => s.x + 6.5);
  return { ZW: z + 25, ZE: z + 28.7, lane: z + 2, bay: z + 17.5, aisle: z + 8.5, x0: L.ga.box.x0 + 8, x1: L.ga.box.x1, cols: back.slice(1, 4), zFace: L.terminal.zFace, booths: [{ x: 2554, z: z + 17 }, { x: 2625, z: z + 17 }] };
}

export function createDepot(G) {
  const { L, C, road } = G, D = depotLayout(L), slots = D.slots, ZW = C.ZW, ZE = C.ZE, zF = C.zFace, W = D.W, E = D.E, Q = D.Q, ga = D.ga, Y = { E, C: Q };
  // ---------- הנתיבים: ישרים שנוסעים בהם בטור ----------
  road.addTrack('W', 'x', ZW, -1, L.apron.x1, L.apron.x0 - 700); road.addTrack('E', 'x', ZE, 1, L.apron.x0 - 700, L.apron.x1);
  road.addTrack('Ws', 'z', W.S, 1, zF, ZW - 5); road.addTrack('Wn', 'z', W.N, -1, ZE, zF);
  road.addTrack('Es', 'z', E.S, 1, E.lw, ZW - 5); road.addTrack('En', 'z', E.N, -1, ZE, E.le);
  road.addTrack('Ew', 'x', E.lw, -1, L.apron.x1, E.S); road.addTrack('Ee', 'x', E.le, 1, E.N, L.apron.x1);
  if (Q) { road.addTrack('Cs', 'z', Q.S, 1, Q.lw, ZW - 5); road.addTrack('Cn', 'z', Q.N, -1, ZE, Q.le); road.addTrack('Cw', 'x', Q.lw, 1, Q.end, Q.S); road.addTrack('Ce', 'x', Q.le, -1, Q.N, Q.end); }
  if (ga) { road.addTrack('Pw', 'x', ga.ZW, -1, ga.x1, ga.x0); road.addTrack('Pe', 'x', ga.ZE, 1, ga.x0, ga.x1); }
  road.addTrack('Un', 'z', L.terminal.x1 - 12.6, -1, ZE, zF);

  const RC = (kind) => (kind === 'bus' ? 9 : kind === 'train' ? 3.5 : 5);
  /** הכלי של המקום s מתאים לעמדה stand: ציוד קבוע — רק שלו ; הפרטיים — מהמגרש שלהם ; אוטובוסים — המרוחקות שבמערב ממגרש התובלה */
  const fits = (s, stand) => (s.yard === 'L' ? s.stand === stand.id : (s.yard === 'P') === !!stand.ga && (s.kind !== 'bus' || (s.yard === 'C') === !!stand.remote));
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
    const A = lanes(slot), xl = sv.xi == null ? sv.xl : sv.xi, lz = xl > col ? A.ZE : A.ZW;
    add([col, lz], rc); add([xl, lz], rc); for (const p of sv.in) add(p, sv.r);
    legs.push({ path: line(pts, rs) }); return legs;
  }
  // מהכביש (נקודה xl) אל המקום: הנקודות הנוספות
  function tail(kind, slot, home, xl, add) {
    const rc = RC(kind), A = lanes(slot), y = slot && Y[slot.yard], col = home ? home[0][0] : y ? y.N : slot.yard === 'P' ? slot.col : slot.yard === 'B' ? slot.x : slot.yard === 'T' ? slot.n : W.N, lz = col > xl ? A.ZE : A.ZW;
    add([xl, lz], rc); add([col, lz], rc);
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
    const legs = [], pts = [], rs = [], rc = RC(kind), add = (p, r) => { pts.push(p); rs.push(r); }, A = b.ga ? ga : C, lz = b.xl > a.xl ? A.ZE : A.ZW;
    if (a.out[0].rev) legs.push({ path: line(a.out[0].pts, [0, a.r, 0]), rev: true });
    for (const p of a.out[a.out.length - 1].pts) add(p, a.r);
    add([a.xl, lz], rc); add([b.xl, lz], rc); for (const p of b.in) add(p, b.r); legs.push({ path: line(pts, rs) }); return legs;
  }
  /** מנקודה על הרחבה (הגורר אחרי הניתוק) */
  function fromPoint(kind, slot, x, z, via) { const pts = [[x, z]], rs = [0]; if (via != null) { pts.push([via, z]); rs.push(5); } tail(kind, slot, null, via == null ? x : via, (p, r) => { pts.push(p); rs.push(r); }); return [{ path: line(pts, rs) }]; }
  /** מתוך אולם המיון (pts — עד הפתח) לרציף הרכבות */
  function fromHall(slot, home) { const pts = home.map((p) => p), rs = pts.map(() => 3.5); tail('train', slot, null, home[home.length - 1][0], (p, r) => { pts.push(p); rs.push(r); }); return [{ path: line(pts, rs) }]; }
  const plain = (pts, r = 3.5) => [{ path: line(pts, pts.map(() => r)) }];
  return { ...D, near, fits, etaOf, toStand, toHome, between, fromPoint, fromHall, plain };
}
