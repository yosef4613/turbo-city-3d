// המזוודות באולם המיון — רשימה אחת לכל מטוס (קוד טהור, בלי three). זו האמת היחידה: אותה רשימה נמסרת בדלפק, ממוינת,
// עולה לעגלה ועולה לבטן, ולכן נמסרו = מוינו = עלו.
// המקום של מזוודה על המסוע הוא פונקציה של הזמן בלבד (shared/bag_hall.js · bagAt): כשאין מי שיראה, אין עבודה בצעד. step() רק מעביר
// מהגלילים לעגלה את המזוודה הבאה של כל מפרץ. המפה והמידות במקומי של הטרמינל; הזמנים בשניות סימולציה.
// דטרמיניסטי: הכול נגזר ממזהה המטוס; אין זרם אקראי ואין Math.random.
import { LINES, ROLL, BAYS, BAY_TUG, bayOf, bagAt, counterSec, inbAt, inbSec } from '../../../../shared/bag_hall.js';

export const CAD = 2.0;          // שנ' בין מזוודה למזוודה בהעמסה לעגלה
const SLOT = 1.25;               // שנ' — מקום אחד על המסוע הראשי (1.1 מ'): שתי מזוודות לא נפגשות
const LIFT = 0.9;                // שנ' מהגלילים לעגלה
const INCAD = 1.1;               // שנ' בין מזוודה למזוודה בפריקה מהעגלה למסוע הנחיתות
export const CART = { d: [3.5, 7.2], cap: 12, y: 0.73 };   // מרכז העגלות מאחורי הטרקטור; גובה הרצפה שלהן

function fnv(s) { let h = 0x811c9dc5; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const look = (r, b) => { const q = r(); b.k = q < 0.4 ? 0 : q < 0.62 ? 1 : q < 0.79 ? 2 : q < 0.9 ? 3 : 4; b.c = Math.floor(r() * 8); b.sc = 0.86 + r() * 0.2; b.yaw = (r() - 0.5) * 0.5; return b; };   // סוג, צבע, גודל — כמו בסרטים

export function createBagFlow() {
  const flights = new Map(), slots = new Map(), inb = [], tags = new Map();
  const total = { delivered: 0, sorted: 0, carted: 0, left: 0, flights: 0 };
  // המקום הפנוי הראשון על המסוע הראשי מ-t והלאה
  function take(t) { let i = Math.ceil(t / SLOT); while (slots.has(i)) i++; slots.set(i, 1); return i * SLOT; }
  let clean = 0;

  /** טיסה חדשה: n מזוודות שנכנסות לאולם מ-t0 ועד t1 (t1 — מתי הרכבת רוצה לצאת) */
  function open({ plane, stand, n, t0, t1 }) {
    const B = bayOf(stand); if (!B || flights.has(plane)) return null;
    const r = rng(fnv(plane + stand)), L = LINES[B.k], b = Math.max(t0 + 6, t1 - L.T - n * 0.9 - 6), F = { plane, stand, k: B.k, bags: [], picked: 0, tNext: 0, train: false, out: null, t0 };
    for (let i = 0; i < n; i++) F.bags.push(look(r, { id: plane + '#' + i, t0: take(t0 + (b - t0) * (i + r() * 0.8) / n), tl: null, tag: null }));
    F.bags.sort((p, q) => p.t0 - q.t0);
    flights.set(plane, F); total.flights++; total.delivered += n;
    return F;
  }
  /** מזוודה של השחקן: נמסרה בדלפק ב-x (מקומי) ב-t. מחזיר { at — מתי תעלה לעגלה } או null (הרכבת כבר יצאה / אין טיסה) */
  function drop(plane, tag, x, t, o = {}) {
    const F = flights.get(plane); if (!F || F.out != null) return null;
    const b = { id: tag, t0: take(t + counterSec(x)), tl: null, tag, k: 0, c: -1, sc: 1.08, yaw: 0, ...o };
    let i = F.picked; while (i < F.bags.length && F.bags[i].t0 < b.t0) i++; F.bags.splice(i, 0, b);
    tags.set(tag, { F, b, t }); total.delivered++;
    return { at: b.t0 + LINES[F.k].T + CAD, tag };
  }
  /** עוד כמה שניות מזוודה שתימסר עכשיו תגיע לעגלה (null — הטיסה כבר סגורה) */
  function eta(plane, x, t) { const F = flights.get(plane); return !F || F.out != null ? null : counterSec(x) + LINES[F.k].T + CAD; }

  function step(t) {
    for (const F of flights.values()) {
      if (F.out != null || !F.train) continue;
      const T = LINES[F.k].T;
      while (F.picked < F.bags.length) { const b = F.bags[F.picked], at = Math.max(b.t0 + T, F.tNext); if (at > t) break; b.tl = at; F.tNext = at + CAD; F.picked++; total.carted++; total.sorted++; }
    }
    if (t > clean) { clean = t + 60; for (const i of slots.keys()) if (i * SLOT < t - 30) slots.delete(i); for (let i = inb.length - 1; i >= 0; i--) if (t > inb[i].end) inb.splice(i, 1); }
  }
  /** הרכבת הגיעה למפרץ / יצאה ממנו */
  const train = (plane, on) => { const F = flights.get(plane); if (F) F.train = on; };
  const full = (plane, t) => { const F = flights.get(plane); return !F || (F.picked >= F.bags.length && t > (F.bags.length ? F.bags[F.bags.length - 1].tl : 0) + LIFT); };
  function leave(plane, t) { const F = flights.get(plane); if (!F || F.out != null) return 0; F.out = t; total.left += F.bags.length; return F.bags.length; }
  function close(plane) { const F = flights.get(plane); if (!F) return; flights.delete(plane); for (const [k, v] of tags) if (v.F === F) tags.delete(k); }
  /** כמה בעגלות: [ראשונה, שנייה] */
  function carts(plane, t) { const F = flights.get(plane); let n = 0; if (F) { n = F.picked; while (n > 0 && F.bags[n - 1].tl + LIFT > t) n--; } return [Math.min(CART.cap, n), Math.max(0, n - CART.cap)]; }

  // מקום בעגלה: כמו הערימה שב-ground/index.js · drawCart (שתי עמודות, שלוש שורות, שכבות)
  function slotOf(k, i, out) { const c = i < CART.cap ? 0 : 1, j = (i - c * CART.cap) % CART.cap; out.x = BAYS[k].x + (j % 2 ? -0.34 : 0.34); out.z = BAY_TUG - CART.d[c] - ((j >> 1) % 3 - 1) * 0.85; out.y = CART.y + Math.floor(j / 6) * 0.36; return out; }
  const _a = {}, _b = {};
  /** המקום של מזוודה i של F בזמן t (מקומי), או null — עוד לא באולם או כבר על העגלה */
  function place(F, i, t, out) {
    const b = F.bags[i], L = LINES[F.k], dt = t - b.t0; if (dt < 0) return null;
    if (b.tl != null) {
      const u = (t - b.tl) / LIFT; if (u >= 1) return null; bagAt(F.k, L.T, _a); slotOf(F.k, i, _b); const e = Math.max(0, u);
      out.x = _a.x + (_b.x - _a.x) * e; out.z = _a.z - 0.3 + (_b.z - _a.z + 0.3) * e; out.y = _a.y + (_b.y - _a.y) * e + Math.sin(e * Math.PI) * 0.35; out.a = Math.PI + b.yaw * (1 - e); out.up = 0; out.part = 'lift'; return out;
    }
    bagAt(F.k, dt, out);
    // תור על הגלילים: מי שלפניה עוד לא הועמסה
    const q = i - F.picked, n = Math.floor((ROLL.z1 - ROLL.z0) / ROLL.pitch), zq = ROLL.z1 - 0.38 - (q % n) * ROLL.pitch;
    if (out.part === 'roll' && (out.z > zq || q >= n)) { out.z = zq; out.y += 0.3 * Math.floor(q / n); }   // מלא — שכבה שנייה
    return out;
  }
  const _p = {};
  /** כל המזוודות שרואים עכשיו באולם: cb(bag, place) */
  function each(t, cb) {
    for (const F of flights.values()) { if (F.out != null) continue; for (let i = 0; i < F.bags.length; i++) { const p = place(F, i, t, _p); if (p) cb(F.bags[i], p, F); } }
    for (const q of inb) for (let i = 0; i < q.n; i++) { const d = t - q.t - i * INCAD; if (d < 0) break; const p = inbAt(q.dip, d, _p); if (p) cb(q.bags[i], p, null); }
  }
  /** רכבת נחיתות מתחילה לפרוק: n מזוודות לפתח dip. מחזיר כמה שניות */
  function unload(id, n, dip, t) { const r = rng(fnv(id + 'in')), bags = Array.from({ length: n }, () => look(r, {})); inb.push({ id, n, dip, t, bags, end: t + n * INCAD + inbSec(dip) + 2 }); return n * INCAD + 1; }
  const inbLeft = (id, t) => { const q = inb.find((e) => e.id === id); return q ? Math.max(0, q.n - Math.floor((t - q.t) / INCAD)) : 0; };

  const SAY = { wall: 'במסוע שמאחורי הדלפקים', in: 'נכנסה לאולם המיון', xray: 'בשיקוף', up: 'עולה למסוע המיון', sort: 'במסוע המיון', chute: 'יורדת במגלשה', roll: 'מחכה ליד העגלה', lift: 'עולה לעגלה', cart: 'בעגלה, באולם המיון', out: 'ברכבת השירות' };
  /** איפה המזוודה עם התג: { stage, he, x, y, z (מקומי), stand } או null */
  function where(tag, t) {
    const q = tags.get(tag); if (!q) return null; const { F, b } = q, o = { stand: F.stand, plane: F.plane };
    if (F.out != null) return { ...o, stage: 'out', he: SAY.out };
    const i = F.bags.indexOf(b), p = place(F, i, t, {}), dt = b.t0 - q.t;
    if (t < b.t0) return { ...o, stage: 'wall', he: SAY.wall, u: dt > 0 ? Math.max(0, (t - q.t) / dt) : 1 };
    if (!p) { slotOf(F.k, i, _b); return { ...o, stage: 'cart', he: SAY.cart, x: _b.x, y: _b.y, z: _b.z }; }
    return { ...o, stage: p.part, he: SAY[p.part] || SAY.sort, x: p.x, y: p.y, z: p.z };
  }
  return { open, drop, eta, step, train, full, leave, close, carts, each, unload, inbLeft, where, flights, total,
    /** מפרץ k: הטיסה שהרכבת שלה כבר יצאה, כל עוד המטוס בעמדה */
    sent: (k) => { for (const F of flights.values()) if (F.k === k && F.out != null) return F; return null; },
    /** מפרץ k: הטיסה שמועמסת בו עכשיו */
    bay: (k) => { let B = null; for (const F of flights.values()) if (F.k === k && F.out == null && (!B || F.t0 < B.t0)) B = F; return B; } };
}
