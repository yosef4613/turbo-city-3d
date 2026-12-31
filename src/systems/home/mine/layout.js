// איפה עומד כל מה שהשחקן קנה והזיז בבית (r9-myhome). חישוב בלבד, בלי three: רץ גם בבנייה (house8/interior8.js, ב-Worker) וגם בזמן ההעמדה (place.js).
// המרחב: מטרים בתוך הבניין, כמו plan8.js — x מזרחה, y דרומה. f — קומה, a — לאן החזית פונה ('S' 'N' 'E' 'W').
// השמירה לכל גודל בית לחוד: { put: { מזהה: [f, x, y, a] }, moved: { מפתח של רהיט: [f, x, y, a] }, gone: [מפתחות] }.
//   פריט קיר: [f, x, y, a, גובה המרכז] — x, y על פני הקיר.
import { piece } from '../../../shared/furnish.js';

export const FACES = ['S', 'W', 'N', 'E'], DIR = { S: [0, 1], N: [0, -1], E: [1, 0], W: [-1, 0] };
// רהיטים שבאו עם הבית ומותר להזיז או לפנות. מיטה, מטבח, שולחן האוכל, ארון הספרים, שולחן העבודה והארונות — לא: הסיפור והפעולות צריכים אותם
export const MOVABLE = { sofa: 'הספה', sofa3: 'הספה', arm: 'הכורסה', coffee: 'השולחן הקטן', cabinet: 'המזנון', rug: 'השטיח', plant: 'העציץ', lamp: 'המנורה', books: 'הספרייה', shelf: 'המדף', trophy: 'ארון הגביעים', vitrine: 'הוויטרינה', chess: 'שולחן השחמט', statue: 'הכד', piano: 'הפסנתר', foosball: 'הכדורגל השולחני', pingpong: 'שולחן הפינג־פונג', cue: 'שולחן הביליארד', minis: 'שולחן הדגמים', coat: 'הקולב', shoebench: 'הספסל', ottoman: 'ההדום', toys: 'מדף הצעצועים', tread: 'ההליכון', bench: 'ספסל הכושר', weights: 'המשקולות' };
const SOFT = new Set(['rug', 'mat', 'chand', 'chand2', 'panel', 'swatch']);
export const isSoft = (it) => SOFT.has(it.k) || !!it.top || !!it.wall;
export const keyOf = (f, it) => `${f}:${it.k}:${Math.round(it.x0 * 20)}:${Math.round(it.y0 * 20)}`; // המקום המקורי של הרהיט — יציב כל עוד הבית באותו גודל ועיצוב
export const boxAt = (x, y, a, w, d) => { const v = a === 'E' || a === 'W', W = v ? d : w, D = v ? w : d; return { x0: x - W / 2, x1: x + W / 2, y0: y - D / 2, y1: y + D / 2 }; };
export const hits = (a, b, m = 0) => a.x0 < b.x1 + m - 1e-4 && a.x1 > b.x0 - m + 1e-4 && a.y0 < b.y1 + m - 1e-4 && a.y1 > b.y0 - m + 1e-4;
export const roomOf = (rooms, x, y) => rooms.find((r) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1) || null;
const LEG = 'לא נכנס כאן', DOOR = 'חוסם דלת או מעבר';

/**
 * מותר לעמוד כאן? G — קומה { rooms, items, clear }. it — { k, soft, wall }, b — המלבן. מחזיר null כשטוב, או הסיבה.
 * קיר: הרהיט כולו בתוך חדר אחד. דלתות, מדרגות והכניסה פנויות; ליד שולחן האוכל נשאר מקום לשבת.
 */
export function why(G, it, b, skip = null) {
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, r = roomOf(G.rooms, cx, cy); if (!r) return LEG; if (r.out) return 'רק בתוך הבית';
  if (b.x0 < r.x0 + r.mW - 0.012 || b.x1 > r.x1 - r.mE + 0.012 || b.y0 < r.y0 + r.mN - 0.012 || b.y1 > r.y1 - r.mS + 0.012) return 'חורג מהחדר';
  if (it.top) return G.items.some((q) => q !== skip && q.top && hits(b, q)) ? LEG : G.wells && G.wells.some((q) => hits(b, q, 0.1)) ? LEG : null;
  if (it.k === 'rug') return G.items.some((q) => q !== skip && q.k === 'mat' && hits(b, q)) ? LEG : G.items.some((q) => q !== skip && q.k === 'rug' && hits(b, q)) ? 'שטיח על שטיח'  : G.wells && G.wells.some((q) => hits(b, q)) ? LEG : null;
  if (G.clear.some((c) => hits(b, c))) return DOOR;
  if (it.h > 1.1 && !/^(lamp|plant|guitar)$/.test(it.k) && G.items.some((q) => q !== skip && q.wall && hits(b, q, 0.12))) return 'תלויה כאן תמונה';
  for (const q of G.items) { if (q === skip || isSoft(q)) continue; if (hits(b, q, /^table/.test(q.k) ? 0.52 : q.k === 'chair' || q.k === 'dchair' ? 0.06 : 0)) return LEG; }
  return null;
}
// נקודת העמידה ליד רהיט עם פעולה: מול החזית, ואם תפוס — מהצדדים
function stand(G, q) {
  const n = DIR[q.face], cx = (q.x0 + q.x1) / 2, cy = (q.y0 + q.y1) / 2, hx = (q.x1 - q.x0) / 2 + 0.42, hy = (q.y1 - q.y0) / 2 + 0.42, L = [[cx + n[0] * hx, cy + n[1] * hy], [cx + n[1] * hx, cy + n[0] * hy], [cx - n[1] * hx, cy - n[0] * hy]];
  const ok = ([x, y]) => { const r = roomOf(G.rooms, x, y); return r && !r.out && x > r.x0 + r.mW + 0.24 && x < r.x1 - r.mE - 0.24 && y > r.y0 + r.mN + 0.24 && y < r.y1 - r.mS - 0.24 && !G.items.some((o) => o !== q && !isSoft(o) && x > o.x0 - 0.25 && x < o.x1 + 0.25 && y > o.y0 - 0.25 && y < o.y1 + 0.25); };
  return L.find(ok) || null;
}
const withRoom = (G) => { for (const r of G.rooms) r.out = r.t === 'balcony' || r.t === 'terrace'; return G; };

/** מחיל על תוצאת המחולל (gens — קומה לקומה) את מה שהשחקן קנה, הזיז ופינה. S — השמירה של גודל הבית הזה, owned — [{ u, p }] */
export function applyMine(gens, S, owned, HOLE = null) {
  gens.forEach((G, f) => { withRoom(G); G.f = f; for (const it of G.items) it.key = keyOf(f, it); if (HOLE) G.wells = HOLE(f); });
  if (!S) return [];
  const lost = [], gone = new Set(S.gone || []), mv = S.moved || {}, put = S.put || {}, own = new Map(owned.map((q) => [q.u, piece(q.p)])), seat = (it) => /^sofa3?$/.test(it.k);
  // בבית תמיד נשארת ספה: מותר לפנות את הספה המקורית רק כשיש אחרת על הרצפה
  const mySofa = Object.entries(put).some(([u, q]) => own.get(u) && own.get(u).k === 'sofa' && q[0] === 0);
  const lift = []; for (const G of gens) for (const it of G.items.slice()) { if (!MOVABLE[it.k]) continue; const out = gone.has(it.key) && !(seat(it) && G.f === 0 && !mySofa && !S.loose); if (out || mv[it.key]) G.items.splice(G.items.indexOf(it), 1); if (!out && mv[it.key]) lift.push([it, mv[it.key], it.x1 - it.x0, it.y1 - it.y0]); }
  const set = (it, q, w, d) => { const G = gens[q[0]]; if (!G) return false; const b = boxAt(q[1], q[2], q[3], w, d), r = roomOf(G.rooms, q[1], q[2]); if (!r) return false; Object.assign(it, b, { face: q[3], room: r.i, f: q[0] }); return G; };
  for (const [it, q, ew, eh] of lift) { const v = it.face === 'E' || it.face === 'W', G = set(it, q, v ? eh : ew, v ? ew : eh); if (!G || why(G, it, it)) { lost.push(it.key); continue; } it.moved = 1; G.items.push(it); }
  for (const [u, q] of Object.entries(put)) {
    const p = own.get(u); if (!p) continue; const it = { k: p.k, p: p.id, u, h: p.h, act: p.act || null, key: 'u' + u, top: p.top, wall: p.wall }, G = set(it, q, p.w, p.d); if (!G) { lost.push(u); continue; }
    if (p.wall) { it.y = q[4] || p.y; (G.hung = G.hung || []).push(it); continue; }
    // רהיט של הבית שעומד עכשיו במקום הזה (סידור סלון אחר) — זז למחסן, ומה שקנית נשאר
    for (const o of G.items.slice()) if (!isSoft(it) && !isSoft(o) && !o.p && MOVABLE[o.k] && hits(it, o)) G.items.splice(G.items.indexOf(o), 1);
    if (why(G, it, it)) { lost.push(u); continue; } G.items.push(it);
  }
  for (const G of gens) for (const it of G.items) { if (!it.p && !it.moved && !(it.act && !isSoft(it))) continue; if (!it.act && it.noAp) it.act = it.noAp; if (it.act && (it.p || it.moved || (it.ap && G.items.some((o) => (o.p || o.moved) && !isSoft(o) && it.ap[0] > o.x0 - 0.22 && it.ap[0] < o.x1 + 0.22 && it.ap[1] > o.y0 - 0.22 && it.ap[1] < o.y1 + 0.22)))) { if (/^(table|cot|stove|snack|mat|stairs|panel)/.test(it.k)) continue; const s = stand(G, it); if (s) it.ap = s; else if (it.p || it.moved) { it.act = null; it.ap = null; } } }
  return lost;
}
/** מה שמצב ההעמדה צריך לדעת על הבית: חדרים, רהיטים, מעברים, וקירות פנויים */
export const planOf = (gens, gone = () => false) => gens.map((G, f) => ({
  f, P: G.P, rooms: G.rooms.map((r) => ({ i: r.i, t: r.t, x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1, mN: r.mN, mS: r.mS, mW: r.mW, mE: r.mE, out: !!r.out })), clear: G.clear.map((c) => ({ x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1 })), wells: (G.wells || []).map((c) => ({ x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1 })),
  items: G.items.filter((it) => !gone(it, f)).map((it) => ({ k: it.k, key: it.key, p: it.p || null, u: it.u || null, x0: it.x0, y0: it.y0, x1: it.x1, y1: it.y1, face: it.face || 'S', h: it.h, top: it.top || 0, room: it.room, ap: it.ap || null, act: it.act || null })).concat((G.hung || []).map((it) => ({ k: it.k, key: it.key, p: it.p, u: it.u, x0: it.x0, y0: it.y0, x1: it.x1, y1: it.y1, face: it.face, h: it.h, wall: 1, y: it.y, room: it.room }))),
}));
