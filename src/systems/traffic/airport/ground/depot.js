// חניוני הכלים והמסלולים: איפה כל כלי חונה, ואיך הוא נוסע משם אל המטוס ובחזרה. קוד טהור.
//   מערב (ליד עמדות המטען): טור מקומות לאורך המעבר, ורציף לרכבות המזוודות ; מזרח (צפונית לעמדות המרוחקות): שורה ארוכה ; אוטובוסים בקצה המזרחי.
// כאן רק הקווים; מתי יוצאים ומי קודם — road.js.
import { filletPath } from '../layout.js';
import { VEH, localsOf } from './plan.js';

// כמה כלים מכל סוג, ובאיזה חניון. הסדר — מהקרוב לכביש
const WEST = ['push', 'fuel', 'water', 'lav', 'cater', 'clean', 'push', 'fuel', 'loader', 'clean', 'loader', 'cater', 'push'];
const EAST = ['push', 'fuel', 'cater', 'clean', 'push', 'water', 'lav', 'fuel', 'cater', 'clean', 'push', 'crew', 'fuel', 'cater', 'clean', 'water', 'lav', 'push', 'crew', 'fuel', 'cater', 'clean', 'push'];
const N_BUS = 3;
const PITCH = (k) => (k === 'loader' ? 4.2 : 3.2);

export function depotLayout(L) {
  const x0 = L.terminal.x0, x1 = L.terminal.x1, zF = L.terminal.zFace, slots = [];
  const W = { id: 'W', S: x0 - 13.5, N: x0 - 8.1, bay: x0 - 23.5 }, E = { id: 'E', S: x1 + 2.3, N: x1 + 6.5, bay: zF - 20, lw: zF - 10.5, le: zF - 6, bus: zF + 2.6 };
  let z = zF + 62.4;
  for (const k of WEST) { z -= PITCH(k) / 2; slots.push({ id: 'W' + slots.length, yard: 'W', kind: k, x: W.bay, z, h: 1.5 * Math.PI, busy: 0 }); z -= PITCH(k) / 2; }
  let x = x1 + 10.6;
  EAST.forEach((k, i) => { x += PITCH(k) / 2; slots.push({ id: 'E' + i, yard: 'E', kind: k, x, z: E.bay, h: 0, busy: 0 }); x += PITCH(k) / 2; });
  // רציפי הרכבות: נכנסות מצפון, יוצאות דרומה. n — הטור שבו עולים אליהם
  for (let i = 0; i < 5; i++) slots.push({ id: 'T' + i, yard: 'T', n: W.N, kind: 'train', x: x0 - 4.2 + i * 2.05, z: zF + 60, h: Math.PI, busy: 0 });
  for (let i = 0; i < 4; i++) slots.push({ id: 'U' + i, yard: 'T', n: x1 - 12.6, kind: 'train', x: x1 - 9.6 + i * 2.4, z: zF + 60, h: Math.PI, busy: 0 });
  for (let i = 0; i < N_BUS; i++) slots.push({ id: 'B' + i, yard: 'B', kind: 'bus', x: L.apron.x1 - 7.75 + i * 3.2, z: zF + 30, h: 0, busy: 0 });
  // ציוד שעומד תמיד ליד העמדה שלו
  for (const s of L.stands) for (const q of localsOf(s, zF)) slots.push({ id: 'L' + s.id + q.kind, yard: 'L', stand: s.id, ...q, busy: 0 });
  return { W, E, slots, xEnd: x, player: { x: W.bay, z: z - 2, h: 0.5 * Math.PI }, yard: { x0: x1 + 0.5, x1: L.apron.x1, z0: zF - 27, z1: zF + 0.5 } };
}

export function createDepot(G) {
  const { L, C, road } = G, D = depotLayout(L), slots = D.slots, ZW = C.ZW, ZE = C.ZE, zF = C.zFace, W = D.W, E = D.E;
  // ---------- הנתיבים: ישרים שנוסעים בהם בטור ----------
  road.addTrack('W', 'x', ZW, -1, L.apron.x1, L.apron.x0 - 700); road.addTrack('E', 'x', ZE, 1, L.apron.x0 - 700, L.apron.x1);
  road.addTrack('Ws', 'z', W.S, 1, zF, ZW - 5); road.addTrack('Wn', 'z', W.N, -1, ZE, zF);
  road.addTrack('Es', 'z', E.S, 1, E.lw, ZW - 5); road.addTrack('En', 'z', E.N, -1, ZE, E.le);
  road.addTrack('Ew', 'x', E.lw, -1, L.apron.x1, E.S); road.addTrack('Ee', 'x', E.le, 1, E.N, L.apron.x1);
  road.addTrack('Un', 'z', L.terminal.x1 - 12.6, -1, ZE, zF);

  const RC = (kind) => (kind === 'bus' ? 9 : kind === 'train' ? 3.5 : 5);
  function near(kind, x, stand) {
    const out = []; for (const s of slots) if (s.kind === kind && !s.busy && (s.yard !== 'L' || s.stand === stand)) out.push(s);
    const d = (s) => Math.abs(s.x - x) + (s.yard === 'E' ? 60 : 0); return out.sort((a, b) => d(a) - d(b));
  }
  const etaOf = (slot, x) => slot.yard === 'L' ? 9 : (Math.abs(slot.x - x) + (slot.yard === 'E' ? 130 : 70)) / 5.6 + 8;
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
    else if (slot.yard === 'E') { col = E.S; legs.push({ path: line([[slot.x, slot.z], [slot.x, E.lw], [slot.x + 7, E.lw]], [0, 4, 0]), rev: true }); add([slot.x + 7, E.lw], 0); add([col, E.lw], 4.5); }
    else if (slot.yard === 'B') return [{ path: line([[slot.x, slot.z], [slot.x, E.bus], [sv.xl, E.bus], ...sv.in], [0, rc, rc, 0]) }];   // אוטובוס: לאורך החזית, ודרומה אל ליד המטוס
    else { col = slot.x; add([col, slot.z], 0); }
    const lz = sv.xl > col ? ZE : ZW;
    add([col, lz], rc); add([sv.xl, lz], rc); for (const p of sv.in) add(p, sv.r);
    legs.push({ path: line(pts, rs) }); return legs;
  }
  // מהכביש (נקודה xl) אל המקום: הנקודות הנוספות
  function tail(kind, slot, home, xl, add) {
    const rc = RC(kind), col = home ? home[0][0] : slot.yard === 'E' ? E.N : slot.yard === 'B' ? slot.x : slot.yard === 'T' ? slot.n : W.N, lz = col > xl ? ZE : ZW;
    add([xl, lz], rc); add([col, lz], rc);
    if (home) home.forEach((p) => add(p, 3.5));
    else if (slot.yard === 'W') { add([col, slot.z], 4.5); add([slot.x, slot.z], 0); }
    else if (slot.yard === 'E') { add([col, E.le], 4.5); add([slot.x, E.le], 4.5); add([slot.x, slot.z], 0); }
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
    const legs = [], pts = [], rs = [], rc = RC(kind), add = (p, r) => { pts.push(p); rs.push(r); }, lz = b.xl > a.xl ? ZE : ZW;
    if (a.out[0].rev) legs.push({ path: line(a.out[0].pts, [0, a.r, 0]), rev: true });
    for (const p of a.out[a.out.length - 1].pts) add(p, a.r);
    add([a.xl, lz], rc); add([b.xl, lz], rc); for (const p of b.in) add(p, b.r); legs.push({ path: line(pts, rs) }); return legs;
  }
  /** מנקודה על הרחבה (הגורר אחרי הניתוק) */
  function fromPoint(kind, slot, x, z) { const pts = [[x, z]], rs = [0]; tail(kind, slot, null, x, (p, r) => { pts.push(p); rs.push(r); }); return [{ path: line(pts, rs) }]; }
  /** מתוך אולם המיון (pts — עד הפתח) לרציף הרכבות */
  function fromHall(slot, home) { const pts = home.map((p) => p), rs = pts.map(() => 3.5); tail('train', slot, null, home[home.length - 1][0], (p, r) => { pts.push(p); rs.push(r); }); return [{ path: line(pts, rs) }]; }
  const plain = (pts, r = 3.5) => [{ path: line(pts, pts.map(() => r)) }];
  return { ...D, near, etaOf, toStand, toHome, between, fromPoint, fromHall, plain };
}
