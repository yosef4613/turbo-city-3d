// התנועה ברחבה: כל נסיעה מתוכננת מראש, במקום ובזמן (כמו s15w4Clear של המשחק הקודם: "מול כל מטוס ורכב"). קוד טהור, דטרמיניסטי.
// נסיעה = קו + לוח זמנים. הקו מתחלק לקטעים: "נתיב" (track — ישר שנוסעים בו בטור: כביש השירות, המעברים בחניונים) ו"מעבר" (zone — כל השאר:
// יציאה ממקום, פנייה, כניסה לעמדה; כל המלבנים שהכלי תופס בדרך). לפני היציאה מחשבים מול כל נסיעה אחרת אילו שעות יציאה אסורות, ויוצאים
// בשעה הפנויה הראשונה. לכן אף כלי לא מחכה על הכביש, ואין נעילות.
// מה שלא מתוכנן: מטוס שמתעכב, או השחקן. לכן נשמר גם הסדר (holds): מי שתוכנן אחרי מישהו לא נכנס לשטח שלו לפני שההוא יצא. הסדר נגזר מלוח
// זמנים תקין, ולכן גם כשמישהו מתעכב לא נוצר מעגל של המתנות.
// מטוס שחוצה את הכביש הוא "חצייה" (X) עם חלון זמן משלו: מי שלפניו עובר, מי שאחריו מחכה, ו-clearFor אומר ל-ops מתי אפשר.
import { sampleAt } from '../layout.js';
import { VEH, rectOf, polyHit, polysOf, placePoly, shapeOf } from './plan.js';
import { wrapA, dAng } from './services/util.js';

const base = (v) => VEH[v.kind === 'train' ? 'tug' : v.kind] || VEH.tug;
const TRAIN = VEH.tug.L / 2 + 0.6 + 2 * VEH.cart.L + VEH.cart.gap;   // כמה הרכבת נמשכת מאחורי מרכז הטרקטור
const DT = 0.25, M = 0.9, INF = 1e9, CRUISE = 7;
const lenOf = (v) => base(v).L * (v.scale || 1), widOf = (v) => base(v).W, tailOf = (v) => (v.kind === 'train' ? TRAIN : lenOf(v) / 2);

export function createRoad(G) {
  const { C, vehicles } = G;
  const tracks = [];              // { id, ax: 'x'|'z', c, dir, a, b } — u = dir * הקואורדינטה לאורך הציר
  const trips = [];               // הנסיעות הפעילות: { v, … }
  const cross = new Map();        // plane.id → חצייה
  const MV = new Map(), HIT = new Map();
  const stats = { trips: 0, waitMax: 0, waitSum: 0, held: 0, drops: 0 };
  let now = 0;

  const addTrack = (id, ax, c, dir, a, b) => tracks.push({ id, ax, c, dir, a: Math.min(dir * a, dir * b), b: Math.max(dir * a, dir * b), h: ax === 'x' ? (dir > 0 ? Math.PI / 2 : 1.5 * Math.PI) : dir > 0 ? Math.PI : 0 });

  // ---------- מעברים: מלבנים, וההיטל שלהם על הנתיבים ----------
  function zone(v, parts) {
    const Ln = lenOf(v), Wd = widOf(v), q = {}, e = parts[parts.length - 1], k0 = sampleAt(parts[0].path, parts[0].s0, {}), k1 = sampleAt(e.path, e.s1, {});
    const key = `${v.kind}${(v.scale || 1).toFixed(2)}|${k0.x.toFixed(1)},${k0.z.toFixed(1)},${k0.h.toFixed(1)}|${k1.x.toFixed(1)},${k1.z.toFixed(1)},${k1.h.toFixed(1)}|${parts.length}|${parts.reduce((n, g) => n + g.s1 - g.s0, 0).toFixed(0)}`;
    let m = MV.get(key); if (m) return m;
    m = { key, rects: [], sp: new Map() };
    for (const g of parts) for (let s = g.s0; ; s = Math.min(g.s1, s + 1.2)) { sampleAt(g.path, s, q); m.rects.push(rectOf(q.x, q.z, g.rev ? q.h + Math.PI : q.h, Ln, Wd)); if (s >= g.s1) break; }
    if (v.kind === 'train') { const g = parts[0], a = sampleAt(g.path, g.s0, {}); for (const d of [3.5, 7.2]) m.rects.push(rectOf(a.x - Math.sin(a.h) * d, a.z + Math.cos(a.h) * d, a.h, VEH.cart.L, VEH.cart.W)); }
    boxOf(m); MV.set(key, m); return m;
  }
  function boxOf(m) { m.x0 = m.z0 = INF; m.x1 = m.z1 = -INF; for (const r of m.rects) { r.x0 = r.z0 = INF; r.x1 = r.z1 = -INF; for (const p of r) { r.x0 = Math.min(r.x0, p[0]); r.x1 = Math.max(r.x1, p[0]); r.z0 = Math.min(r.z0, p[1]); r.z1 = Math.max(r.z1, p[1]); } m.x0 = Math.min(m.x0, r.x0); m.x1 = Math.max(m.x1, r.x1); m.z0 = Math.min(m.z0, r.z0); m.z1 = Math.max(m.z1, r.z1); } return m; }
  const far = (a, b, m) => a.x1 + m < b.x0 || b.x1 + m < a.x0 || a.z1 + m < b.z0 || b.z1 + m < a.z0;
  function hits(a, b, m) { if (far(a, b, m)) return false; for (const r of a.rects) { if (far(r, b, m)) continue; for (const q of b.rects) if (!far(r, q, m) && polyHit(r, q, m)) return true; } return false; }
  function zoneHit(a, b) {
    if (far(a, b, 0.35)) return false; if (!a.key || !b.key) return hits(a, b, 0.34);
    const k = a.key < b.key ? a.key + '/' + b.key : b.key + '/' + a.key; let h = HIT.get(k);
    if (h === undefined) { if (HIT.size > 20000) HIT.clear(); HIT.set(k, h = hits(a, b, 0.34)); } return h;
  }
  /** הקטע [u0, u1] שהמעבר תופס על נתיב T, לכלי ברוחב w ; null — לא נוגע */
  function span(m, T, w) {
    const id = T.id + (w > 3 ? '2' : ''); if (m.sp && m.sp.has(id)) return m.sp.get(id);
    const hw = w / 2 + 0.15; let a = INF, b = -INF;
    for (const r of m.rects) { if (T.ax === 'x' ? r.z1 < T.c - hw || r.z0 > T.c + hw : r.x1 < T.c - hw || r.x0 > T.c + hw) continue; clip(r, T, hw, (u) => { if (u < a) a = u; if (u > b) b = u; }); }
    const out = b > a && b > T.a - 9 && a < T.b + 9 ? [a, b] : null; if (m.sp) m.sp.set(id, out); return out;
  }
  function clip(P, T, hw, cb) {
    const i = T.ax === 'x' ? 1 : 0, j = 1 - i;
    for (let k = 0; k < P.length; k++) { const p = P[k], q = P[(k + 1) % P.length]; if (Math.abs(p[i] - T.c) <= hw) cb(T.dir * p[j]); for (const z of [T.c - hw, T.c + hw]) if ((p[i] - z) * (q[i] - z) < 0) cb(T.dir * (p[j] + (q[j] - p[j]) * (z - p[i]) / (q[i] - p[i]))); }
  }

  // ---------- מקו לנסיעה ----------
  const onTrack = (q) => { for (const T of tracks) { const u = T.dir * (T.ax === 'x' ? q.x : q.z); if (Math.abs((T.ax === 'x' ? q.z : q.x) - T.c) < 0.06 && u > T.a && u < T.b && Math.abs(dAng(q.h, T.h)) < 0.02) return T; } return null; };
  /** legs: [{ path, rev }] → נסיעה: קטעים, וזמן לכל מרחק */
  function route(v, legs) {
    const L = []; let off = 0;
    for (const g of legs) { const end = g.path[g.path.length - 1].s; L.push({ path: g.path, rev: !!g.rev, off, end, wait: g.wait || 0 }); off += end; }
    const P = []; let cur = null;
    const close = (b) => { if (cur) { cur.b = b; cur = null; } };
    for (const g of L) {
      if (g.off && cur && L[L.indexOf(g) - 1].wait) { close(g.off); }      // עצירה ארוכה — החלק שלפניה והחלק שאחריה נפרדים
      for (let s = 0; ; s = Math.min(g.end, s + 1)) {
        const q = sampleAt(g.path, s, {}), T = g.rev ? null : onTrack(q), o = g.off + s;
        if (!cur || cur.T !== T) { close(o); cur = { T, a: o, b: o, u: T ? T.dir * (T.ax === 'x' ? q.x : q.z) : 0 }; P.push(cur); }
        cur.b = o; if (s >= g.end) break;
      }
    }
    // נתיב קצר מדי — חלק מהמעבר
    for (let i = P.length - 1; i >= 0; i--) if (P[i].T && P[i].b - P[i].a < 5) P[i].T = null;
    const whole = []; for (const p of P) { const l = whole[whole.length - 1]; if (l && !l.T && !p.T && !L.some((g) => g.wait && Math.abs(g.off + g.end - p.a) < 0.01)) l.b = p.b; else whole.push({ ...p }); }
    // מעבר ארוך מתחלק לחלקים של ~9 מ': כל חלק תפוס רק בזמן שהכלי באמת בו
    const pieces = []; for (const p of whole) { const n = p.T ? 1 : Math.max(1, Math.round((p.b - p.a) / 9)); for (let i = 0; i < n; i++) pieces.push({ ...p, a: p.a + (p.b - p.a) * i / n, b: p.a + (p.b - p.a) * (i + 1) / n }); }
    const ext = tailOf(v) - lenOf(v) / 2;   // העגלות עוד במעבר אחרי שהטרקטור יצא ממנו
    for (const p of pieces) { p.e = p.T ? p.b : Math.min(off, p.b + ext); }
    for (const p of pieces) if (!p.T) { const parts = []; for (const g of L) { const a = Math.max(0, p.a - g.off), b = Math.min(g.end, p.b - g.off); if (b > a || (b === a && !parts.length && p.a === p.b)) parts.push({ path: g.path, rev: g.rev, s0: a, s1: b }); } p.mv = zone(v, parts); }
    // לוח הזמנים: האצה, האטה בפניות, ועצירה בסוף כל קטע ברוורס
    const D = [0], marks = []; let s = 0, li = 0, sp = 0; const q = {}, q2 = {};
    for (let n = 0; n < 4000 && li < L.length; n++) {
      const g = L[li], left = g.end - s; let vt = g.rev ? 3 : CRUISE;
      const turn = Math.abs(dAng(sampleAt(g.path, s, q).h, sampleAt(g.path, Math.min(g.end, s + 6.5), q2).h));
      if (turn > 0.25) vt = Math.min(vt, 3.4); else if (turn > 0.06) vt = Math.min(vt, 5);
      vt = Math.min(vt, Math.sqrt(2 * 1.3 * Math.max(0, left)) + 0.12);
      sp = vt > sp ? Math.min(vt, sp + 1.5 * DT) : Math.max(vt, sp - 2.4 * DT);
      s += sp * DT; if (s >= g.end - 0.02) { s = g.end; D.push(g.off + s); if (g.wait) { marks.push(D.length * DT); for (let w = 0; w < g.wait; w += DT) D.push(g.off + s); } s = 0; sp = 0; li++; } else D.push(g.off + s);
    }
    return { v, L, pieces, D, marks, len: off, dur: (D.length - 1) * DT };
  }
  const sAt = (R, t) => { if (t <= 0) return 0; const i = t / DT, k = Math.floor(i); return k >= R.D.length - 1 ? R.len : R.D[k] + (R.D[k + 1] - R.D[k]) * (i - k); };
  const tAt = (R, s) => { const D = R.D; if (s <= 0) return 0; if (s >= R.len) return R.dur; let lo = 0, hi = D.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (D[m] <= s) lo = m; else hi = m; } return (lo + (s - D[lo]) / Math.max(1e-6, D[hi] - D[lo])) * DT; };
  const pose = (R, s, out = {}) => { let g = R.L[0]; for (const k of R.L) if (s >= k.off) g = k; sampleAt(g.path, s - g.off, out); if (g.rev) out.h = wrapA(out.h + Math.PI); return out; };
  /** מתי הנסיעה o תהיה במרחק s (עם העיכובים שכבר ידועים) */
  const when = (o, s) => { let t = now + tAt(o, s) - o.tt; for (const g of o.lag) if (s >= g.at) t += g.by; return t; };
  const doneTrip = (o) => o.end;

  // עיכובים: מי שמחכה למישהו שמאחר — מאחר גם הוא, וכן הלאה לאורך השרשרת. בלי זה נסיעה חדשה הייתה נכנסת לסדר הלא נכון
  function relag() {
    for (const o of trips) o.lag.length = 0;
    for (let k = 0, ch = true; ch && k < 14; k++) {
      ch = false;
      for (const X of cross.values()) { if (X.ok || X.on) continue; if (!k) { X.ta = Math.max(X.t0, now); X.tb = X.ta + X.w; } for (const b of X.before) { if (b.o.end) continue; const w = when(b.o, b.s) + 0.5; if (w > X.ta + 0.05) { X.ta = w; X.tb = w + X.w; ch = true; } } }
      for (const o of trips) {
        let sum = 0; for (const g of o.lag) sum += g.by; const L = []; o.lag = L; let n = 0;
        for (const h of o.holds) { if (h.ok) continue; const need = h.fn ? (h.fn() ? now : now + 25) : h.x ? (h.x.done ? now : h.x.tb) : h.o.end ? now : when(h.o, h.s) + 0.2, arr = when(o, h.at); if (need > arr + 0.01) { L.push({ at: h.at, by: need - arr }); n += need - arr; } }
        if (Math.abs(n - sum) > 0.05) ch = true;
      }
    }
  }

  // ---------- התכנון ----------
  /** שעות היציאה האסורות לנסיעה R, והסדר מול כל אחד. מחזיר שעת יציאה (מ-t0 והלאה, עד max) או null */
  function plan(R, t0, max, dest, skip) {
    const bad = [], pairs = [], v = R.v, hv = lenOf(v) / 2, tv = tailOf(v), no = (a, b) => bad.push([a, b]);
    for (const o of vehicles) {                                             // מי שעומד (עובד ליד מטוס) בתוך השטח שלי
      if (o === v || o.trip || o.state === 'gone' || (skip && skip.includes(o)) || (o.kind === 'push' && o.state !== 'hooked' && o.state !== 'pivot')) continue;
      const F = boxOf({ rects: rectsOf(o) }); for (const p of R.pieces) if (!p.T && hits(p.mv, F, 0.12)) { v.no = o.id; return null; }
    }
    for (const o of trips) {
      if (o === R || o.v === v) continue; const O = o.v, ho = lenOf(O) / 2, to = tailOf(O), so = sAt(o, o.tt);
      for (const p of R.pieces) for (const q of o.pieces) {
        if (q.e < so - 0.01) { if (!(q.T && p.T !== q.T && so - q.b < to)) continue; }
        let a = null;                                                       // [כניסה, יציאה] שלי ושל האחר, במרחק לאורך הקו
        if (!p.T && !q.T) { if (zoneHit(p.mv, q.mv)) a = [p.a, p.e, q.a, q.e]; }
        else if (!p.T) { const iv = span(p.mv, q.T, widOf(O)); if (iv) a = cut(p.a, p.e, q, iv, ho, to, false); }
        else if (!q.T) { const iv = span(q.mv, p.T, widOf(v)); if (iv) a = cut(q.a, q.e, p, iv, hv, tv, true); }
        else if (p.T === q.T) {                                             // אותו נתיב: לשמור מרחק לכל אורך הקטע המשותף
          const u0 = Math.max(p.u, q.u), u1 = Math.min(p.u + p.b - p.a, q.u + q.b - q.a); if (u1 <= u0) continue;
          const d0 = when(o, q.a + u0 - q.u) - tAt(R, p.a + u0 - p.u), d1 = when(o, q.a + u1 - q.u) - tAt(R, p.a + u1 - p.u);
          no(Math.min(d0, d1) - (tv + ho + 3.5) / 5, Math.max(d0, d1) + (to + hv + 3.5) / 5);
          for (const u of [u0, u1]) pairs.push({ o, a: [p.a + u - p.u, p.a + u - p.u + tv + ho + 2, q.a + u - q.u, q.a + u - q.u + to + hv + 2], mid: (d0 + d1) / 2 });   // הסדר בטור נשמר גם כשמישהו מתעכב
          continue;
        }
        if (!a) continue;
        const oa = o.tt < 0 && a[2] < 0.5 ? now : when(o, a[2]), ob = when(o, a[3]), va = tAt(R, a[0]), vb = tAt(R, a[1]);
        no(oa - vb - M, ob - va + M); pairs.push({ o, a, mid: (oa + ob - va - vb) / 2 });
      }
      // המקום שהאחר יעמוד בו, והמקום שאני אעמוד בו
      if (o.foot) for (const p of R.pieces) if (!p.T && hits(p.mv, o.foot, 0.12)) { no(when(o, o.len) - tAt(R, p.e) - M, INF); pairs.push({ o, a: [p.a, p.e, o.len - 1, o.len], mid: INF }); }
      if (dest) for (const q of o.pieces) if (!q.T && q.e >= so && hits(q.mv, dest, 0.12)) { no(-INF, when(o, q.e) - R.dur + M); pairs.push({ o, a: [R.len - 0.5, R.len, q.a, q.b], mid: -INF }); }
    }
    for (const X of cross.values()) for (const p of R.pieces) {
      const a = meetX(p, X, hv, tv, widOf(v)); if (!a) continue;
      const va = tAt(R, a[0]), vb = tAt(R, a[1]); no(X.ok ? -INF : X.ta - vb - 2.5, X.tb - va + 2); pairs.push({ x: X, a, mid: X.ok ? -INF : (X.ta + X.tb - va - vb) / 2 });
    }
    bad.sort((p, q) => p[0] - q[0]);
    let t = t0; for (const b of bad) if (b[1] > t && b[0] < t) t = b[1] + 0.01;
    for (let k = 0; k < 3; k++) for (const b of bad) if (b[1] > t && b[0] < t) t = b[1] + 0.01;
    if (t > t0 + max) { v.no = 'עמוס ' + Math.round(t - t0); return null; }
    return { t, pairs };
  }
  // מעבר [a,b] של אחד מול קטע נתיב q של האחר: מתי השני נכנס לקטע iv ומתי הזנב שלו יוצא
  function cut(a, b, q, iv, h, tail, flip) {
    const s0 = q.a + iv[0] - h - 0.5 - q.u, s1 = q.a + iv[1] + tail + 0.5 - q.u; if (s1 < q.a || s0 > q.b) return null;
    const A = Math.max(q.a, s0), B = Math.min(s1, q.b + tail); return flip ? [A, B, a, b] : [a, b, A, B];
  }
  function meetX(p, X, h, tail, w) {
    if (!p.T) return hits(p.mv, X.mv, 0.5) ? [p.a, p.e] : null;
    const iv = span(X.mv, p.T, w); if (!iv) return null; const c = cut(0, 0, p, [iv[0] - 1, iv[1] + 1], h, tail, true); return c && [c[0], c[1]];
  }
  /** מבין כמה דרכים [{ route }] — זו שיוצאים בה הכי מוקדם */
  function best(v, list, at, max) { now = G.simT; relag(); let b = null, t = INF; for (const q of list) { const P = plan(q.route, Math.max(now, at || 0), max, null, null); if (P && P.t < t) { t = P.t; b = q; } } return b; }
  /** יוצאים לדרך: מחזיר true אם נמצאה שעה. legs → v נוסע, ובסוף then(v). at — לא לפני. foot — איפה הוא יעמוד (מלבנים) */
  function go(v, legs, then, o = {}) {
    now = G.simT; relag(); const R = o.route || route(v, legs), dest = o.foot ? boxOf({ rects: o.foot }) : null, P = plan(R, Math.max(now, o.at || 0), o.max == null ? 40 : o.max, dest, o.skip);
    if (!P) return false;
    Object.assign(R, { tt: now - P.t, lag: [], holds: [], rate: 1, foot: dest, end: false, asked: now });
    for (const k of P.pairs) {                                              // מי קודם — לפי השעה שנבחרה
      const meFirst = P.t < k.mid;
      if (k.x) { if (meFirst) k.x.before.push({ o: R, s: k.a[1] }); else R.holds.push({ at: k.a[0], x: k.x, a: k.a }); }
      else if (meFirst) { const b = k.o.v, h = { at: k.a[2], o: R, s: k.a[1] }; void b; if (sAt(k.o, k.o.tt) < h.at + 0.01) { k.o.holds.push(h); k.o.holds.sort((x, y) => x.at - y.at); } }
      else R.holds.push({ at: k.a[0], o: k.o, s: k.a[3] });
    }
    if (o.gate) R.holds.push({ at: R.len - o.gate.back, fn: o.gate.fn });
    R.holds.sort((x, y) => x.at - y.at); trips.push(R); v.trip = R; v.then = then; v.no = null; v.v = 0;
    stats.trips++; const w = P.t - now; stats.waitSum += w; stats.waitMax = Math.max(stats.waitMax, w);
    if (G.dbg) { relag(); G.dbg(R, P); }
    if (v.kind === 'train') { v.trail = G.bags.buildTrail(R.L.map((g) => ({ path: g.path }))); v.ts = 0; }
    return true;
  }
  const met = (h) => { if (h.ok) return true; if (h.fn ? h.fn() : h.x ? h.x.done || !stillHits(h) : h.o.end || sAt(h.o, h.o.tt) >= h.s - 0.05) h.ok = true; return !!h.ok; };
  const stillHits = (h) => { const X = h.x; if (X.ver === h.ver) return h.hit; h.ver = X.ver; const R = h.R; h.hit = !R || R.pieces.some((p) => p.b >= h.a[0] && p.a <= h.a[1] && meetX(p, X, lenOf(R.v) / 2, tailOf(R.v), widOf(R.v))); return h.hit; };

  // ---------- נסיעה ----------
  const _p = {};
  function step(v, dt) {
    const R = v.trip; if (!R) return;
    if (R.tt < 0) { R.tt += dt; if (R.tt < 0) return; }
    const s = sAt(R, R.tt), vn = Math.max(0.3, (sAt(R, R.tt + 0.3) - s) / 0.3); let lim = INF; v.why = null;
    for (const h of R.holds) { if (h.x && !h.R) h.R = R; if (h.at - s > 30) break; if (!met(h)) { if (h.at > s - 1.2) { lim = h.at - s; v.why = h.fn ? 'האולם' : h.x ? h.x.p.id : h.o.v.id; } break; } }
    if (v.kind === 'train' && G.bags.red) { const r = G.bags.red(v); if (r < lim) { lim = r; v.why = 'רמזור'; } }
    if (!(R.ft > G.simT)) { const w = v.why; v.why = null; R.ft = G.simT + 0.1; R.fl = s + follow(v, R, s); R.fw = v.why; v.why = w; }   // מי לפניי: עשר פעמים בשנייה
    if (R.fl - s < lim) { lim = Math.max(0, R.fl - s); v.why = R.fw; }
    const allow = lim > 60 ? 9 : Math.sqrt(2 * 2.4 * Math.max(0, lim - 0.05)), want = Math.min(1, allow / vn);
    R.rate = want < R.rate ? Math.max(want, R.rate - 2.2 * dt, want > 0.02 ? 0 : 0) : Math.min(want, R.rate + 0.7 * dt); if (want < 0.02) R.rate = 0; else if (want < R.rate) R.rate = want;
    if (R.rate < 0.5) { stats.held += dt; v.blocked = (v.blocked || 0) + dt; } else v.blocked = 0;
    R.tt += dt * R.rate; const s2 = sAt(R, R.tt); v.v = (s2 - s) / Math.max(1e-6, dt);
    pose(R, s2, _p); v.x = _p.x; v.z = _p.z; v.h = _p.h; if (v.trail) v.ts = s2;
    if (R.marks.length && R.tt >= R.marks[0]) { R.marks.shift(); if (v.onStop) v.onStop(v); }
    if (R.tt >= R.dur - 1e-6) finish(v);
  }
  function finish(v) { const R = v.trip; R.end = true; v.trip = null; v.v = 0; const i = trips.indexOf(R); if (i >= 0) trips.splice(i, 1); const f = v.then; v.then = null; v.state = 'arrived'; if (f) f(v); }
  // מי שלפניי באותו נתיב (כשכולם בזמן — תמיד רחוק), והשחקן על הכביש
  function follow(v, R, s) {
    let lim = INF; const hl = lenOf(v) / 2;
    if (R.slow || stats.any) for (const p of R.pieces) {
      if (!p.T || p.b < s || p.a > s + 16) continue; const u = p.u + s - p.a;
      for (const o of trips) { if (o === R || o.tt < 0 || (s < p.a && o.holds.some((h) => !h.ok && h.o === R))) continue;   // עוד לא על הנתיב, והוא מחכה לי — אני קודם
        const so = sAt(o, o.tt); for (const q of o.pieces) { if (q.T !== p.T || so < q.a - 0.01 || so > q.b + tailOf(o.v)) continue; const g = q.u + so - q.a - u; if (g > 0 && g < 60) { const d = g - hl - tailOf(o.v) - 2.2; if (d < lim) { lim = d; v.why = o.v.id; } } } }
    }
    // מסתובב ליד ציר ההסעה, והכנף של מטוס שמסיע עוברת שם: ממתין שתעבור (עד 25 שנ')
    if (taxiing.length && v.z > C.ZE - 5 && v.z < C.ZE + 12 && !(R.wing > 25) && !(v.kind === 'push' && v.z > C.ZE + 4)) for (const g of taxiing) {
      if (Math.abs(g.p.nx - v.x) > 125) continue; let hit = false;
      for (const e of [0, 3, 6, 9, 12, 15]) { const sk = Math.min(R.len, s + e); let on = false; for (const p of R.pieces) if (p.T && sk >= p.a && sk <= p.b) on = true; if (on) continue; pose(R, sk, _p); const q = rectOf(_p.x, _p.z, _p.h, lenOf(v), widOf(v)); if (g.P.some((w) => polyHit(w, q, 0.25))) { if (e > 0 || R.rate < 0.3) { hit = true; lim = Math.min(lim, e - 5.5); v.why = g.p.id; } break; } }
      if (hit) { R.wing = (R.wing || 0) + Math.max(0.1, G.dt); break; }
    }
    const J = G.job && G.job.veh(); if (J && J.ta !== undefined) {
      const dx = J.x - v.x, dz = J.z - v.z; if (dx * dx + dz * dz < 625) { const hr = [rectOf(J.x, J.z, J.h, lenOf(J) + 0.6, widOf(J) + 0.6)]; for (let e = 0; e < 11; e += 1.5) { pose(R, Math.min(R.len, s + hl * 0 + e), _p); if (polyHit(rectOf(_p.x, _p.z, _p.h, lenOf(v), widOf(v)), hr[0], 0)) { if (e > 0) { lim = Math.min(lim, e - 2); v.why = 'השחקן'; } break; } } }
    }
    // השחקן — ברגל או ברכב — עומד על הדרך: עוצרים לפניו. מי שלא זז 20 שנ': עוקפים לאט, שהשדה לא ייתקע בגללו
    const Y = G.you; if (Y && Y.ok) {
      const dx = Y.x - v.x, dz = Y.z - v.z; let on = false;
      if (dx * dx + dz * dz < 400) { const r = Y.car ? 1.3 : 0.55, me = rectOf(Y.x, Y.z, Y.h || 0, Y.car ? 4.6 : 1.1, 2 * r); for (let e = 0; e < 13; e += 1.2) { pose(R, Math.min(R.len, s + e), _p); if (polyHit(rectOf(_p.x, _p.z, _p.h, lenOf(v) + 0.4, widOf(v) + 0.4), me, 0)) { on = true; if (e > 0 && (R.you || 0) < 20) { lim = Math.min(lim, e - 2.4); v.why = 'השחקן'; } break; } } }
      R.you = on ? (R.you || 0) + 0.1 : 0;
    }
    return Math.max(0, lim);
  }

  // ---------- מטוסים ----------
  const TUGGED = new Map();
  const KINDS = { taxi_in: 1, pushback: 1, undock: 1 };
  // הקלים יוצאים ונכנסים באותו נתיב, וכלי השירות חוצים אותו: החצייה שלהם נמשכת גם בהנעה ובהסעה החוצה
  const live = (p) => KINDS[p.phase] || (p.back && (p.phase === 'start' || p.phase === 'taxi_out'));
  // הדרך של המטוס. בזמן שהשרוול נסוג — הדחיפה שעומדת להתחיל (ops: p.pushP), כדי להזמין את החלון מראש
  const pathOf = (p) => (p.phase === 'undock' ? p.pushP : p.path), sOf = (p) => (p.phase === 'undock' ? 0 : p.s), isBack = (p) => p.phase === 'pushback' || p.phase === 'undock' || p.phase === 'start';
  // בדחיפה: המטוס והגורר שלפניו הם גוף אחד
  function shapes(p) { const A = polysOf(p.type); if (!isBack(p) || shapeOf(p.type).E.nopush) return A; let q = TUGGED.get(p.type); if (!q) { const n = shapeOf(p.type).nz; q = [...A, [[-1.4, n - 6.2], [1.4, n - 6.2], [1.4, n + 1], [-1.4, n + 1]]]; TUGGED.set(p.type, q); } return q; }
  function sweep(p, s0, s1, st) {
    const rev = isBack(p), P = pathOf(p), end = P[P.length - 1].s, S = shapeOf(p.type), q = {}, m = { rects: [] }; s1 = Math.min(s1, end);
    for (let s = s0; ; s = Math.min(s1, s + st)) { sampleAt(P, s, q); const h = rev ? q.h + Math.PI : q.h, x = rev ? q.x + Math.sin(h) * S.mainZ : q.x, z = rev ? q.z - Math.cos(h) * S.mainZ : q.z; for (const A of shapes(p)) m.rects.push(placePoly(A, x, z, h)); if (s >= s1) break; }
    return boxOf(m);
  }
  const body = (p) => boxOf({ rects: shapes(p).map((A) => placePoly(A, p.nx, p.nz, p.heading)) });
  const poly = (x0, z0, x1, z1) => { const q = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; q.z0 = z0; q.z1 = z1; return q; }, GB = G.L.ga && G.L.ga.box;
  // איפה המטוס פוגש כלי שירות: כביש השירות ; סילון פרטי — העמדות שלהם ; קל — הנתיב והעמדות שמאחוריו
  const ROAD = poly(-1e5, C.ZW - 1.5, 1e5, C.ZE + 1.5), JETS = GB && poly(GB.x0 + 15, G.L.ga.laneZ + 6, GB.x1 + 4, GB.z1 - 2), LIGHT = GB && poly(GB.x0 + 15, GB.z0 - 4, GB.x1 + 4, G.L.ga.laneZ + 6.5);
  const bandOf = (p) => (p.back && LIGHT) || (p.ga && JETS) || ROAD;
  const inBand = (m, B) => m.rects.some((r) => r.z1 > B.z0 - 0.1 && r.z0 < B.z1 + 0.1 && polyHit(r, B, 0));
  const undockLeft = (p) => (p.phase === 'undock' ? Math.max(0, (p.stand && p.stand.bridge ? 18 : 6) - p.t) : 0);
  // בעוד כמה שניות המטוס נכנס לכביש, לפי המהירות שלו
  const reach = (p, s0) => undockLeft(p) + Math.max(0, s0 - sOf(p)) / (isBack(p) ? 2 : Math.max(5, Math.abs(p.v) || 0));
  /** איפה המטוס נכנס לשטח הכלים (s0), איפה הוא יוצא ממנו (s1), ומה הוא סוחף בדרך */
  function aim(p) {
    const P = pathOf(p), rev = isBack(p), s = sOf(p), B = bandOf(p), out = p.phase !== 'taxi_in', end = Math.min(P[P.length - 1].s, p.phase === 'taxi_out' ? s + 130 : 1e9);
    let s0 = end, s1 = end, any = false; const at = (k) => inBand(sweep(p, k, k, 9), B);
    for (let k = s; k <= end + 2; k += 2) if (at(Math.min(k, end))) { s0 = Math.min(k, end); any = true; break; }
    if (out) for (let k = end; k > s; k -= 2) if (at(k)) { s1 = Math.min(end, k + 2); break; }
    const m = sweep(p, s, p.phase === 'taxi_out' ? s1 : end, rev ? 2 : 2.5);
    // קל שנדחף: אחר כך הוא יוצא מערבה בכל הנתיב — כבר עכשיו כולו שלו
    if (p.back && rev) { const z = G.L.ga.laneZ; m.rects.push(poly(GB.x0, z - 5.8, p.nx + 20, z + 5.8)); boxOf(m); }
    return { m, s0, s1, any, rev };
  }
  function openX(p) {
    now = G.simT; const { m, s0, s1, any, rev } = aim(p);
    const ta = reach(p, s0), tb = ta + (s1 - s0) / (rev ? 2.4 : 4.5) + 3 + (p.back && rev ? 24 : 0);
    const X = { p, ph: p.phase, mv: m, before: [], ta: now + ta, tb: now + tb, t0: now + ta, w: tb - ta, s0, s1, any, done: false, ver: 1, on: false, still: 0, t: now };
    // החלון הפנוי הראשון בין הכלים שכבר בדרך
    const bad = [], list = [], own = ownTug(p); relag();
    for (const o of trips.slice()) {
      if (o.v === own) continue; const hl = lenOf(o.v) / 2, tl = tailOf(o.v), w = widOf(o.v);
      // עוד לא יצא — המטוס קודם, והוא יתוכנן מחדש
      if (o.tt < -1 && !trips.some((g) => g.holds.some((h) => !h.ok && h.o === o)) && o.pieces.some((q) => meetX(q, X, hl, tl, w)) && G.cancel(o.v)) continue;
      const so = sAt(o, o.tt);
      for (const q of o.pieces) {
        if (q.e + (q.T ? tl : 0) < so) continue; const a = meetX(q, X, hl, tl, w); if (!a || a[1] < so) continue;
        const oa = when(o, a[0]), ob = when(o, a[1]), sure = so > a[0] - 9;
        bad.push([sure ? -INF : oa - X.tb - 1, ob - X.ta + 0.5]); list.push({ o, a, mid: (oa + ob - X.ta - X.tb) / 2, sure });
      }
    }
    bad.sort((a, b) => a[0] - b[0]); let d = 0; for (let k = 0; k < 2; k++) for (const b of bad) if (b[1] > d && b[0] < d) d = b[1] + 0.01;
    X.ta += d; X.tb += d; X.d = d;
    for (const k of list) { if (d >= k.mid || k.sure) X.before.push({ o: k.o, s: k.a[1] }); else { k.o.holds.push({ at: k.a[0], x: X, a: k.a, R: k.o }); k.o.holds.sort((x, y) => x.at - y.at); } }
    cross.set(p.id, X); return X;
  }
  const ownTug = (p) => { const ta = G.tas.get(p.id); return ta ? ta.push : null; };
  function dropX(X) { X.done = true; cross.delete(X.p.id); }
  /** החצייה של המטוס אושרה? */
  function passed(p, X) {
    if (X.ok) return true;
    // המטוס כבר על הכביש ועומד, והכלים שלפניו בתור מחכים לו: אם אף כלי לא בשטח שהוא יעבור בו — הוא ממשיך, אחרת אף אחד לא זז לעולם
    if (X.on && X.still > 25) { const own = ownTug(p); if (!vehicles.some((o) => o.state !== 'gone' && o !== own && hits(X.mv, boxOf({ rects: rectsOf(o) }), 0.3))) return (X.ok = true); }
    for (const b of X.before) if (!b.o.end && sAt(b.o, b.o.tt) < b.s) { p._why = b.o.v.id; return false; }
    const own = ownTug(p); for (const o of vehicles) if (!o.trip && o.state !== 'gone' && o !== own && hits(X.mv, boxOf({ rects: rectsOf(o) }), 0.3)) { p._why = o.id + ' עומד'; return false; }
    return (X.ok = true);
  }
  const getX = (p) => (p._cool > G.simT ? null : cross.get(p.id) || openX(p));
  /** ops: אפשר להמשיך? (דחיפה, וכניסה לעמדה) */
  function clearFor(p) {
    if (!live(p) || !pathOf(p)) return true; const X = getX(p); if (!X) return false;
    if (X.s0 - sOf(p) > (p.v * p.v) / 1.8 + 5) { X.green = G.simT; return true; }     // עוד רחוק מהכביש
    return passed(p, X);
  }
  /** ops: המהירות המותרת למטוס שמסיע לעמדה, כדי שיספיק לעצור לפני כביש השירות אם הוא לא פנוי */
  function taxiCap(p) {
    if (p.phase !== 'taxi_in' || !p.path || p.path[p.path.length - 1].s - p.s > 190) return INF;
    const X = getX(p); if (X && passed(p, X)) return INF;
    return Math.sqrt(2 * 0.85 * Math.max(0, (X ? X.s0 : p._s0 || 0) - 2.5 - p.s));
  }
  let pt = 0; const taxiing = [];   // מי שנוסע עכשיו בציר, והכנפיים שלו כשנייה קדימה
  function planes(list) {
    if (now < pt) return; pt = now + 0.2; taxiing.length = 0;
    for (const p of list) if ((p.phase === 'taxi_out' || p.phase === 'taxi_in' || p.phase === 'tow_out' || p.phase === 'tow_in') && p.v > 0.5 && p.nz > C.ZE && p.nz < C.ZE + 60) {
      const P = polysOf(p.type).map((A) => placePoly(A, p.nx, p.nz, p.heading)), sx = Math.sin(p.heading), sz = -Math.cos(p.heading);
      for (const a of [1.5, 3, 4.5, 6]) for (const A of polysOf(p.type).slice(1)) P.push(placePoly(A, p.nx + sx * p.v * a, p.nz + sz * p.v * a, p.heading)); taxiing.push({ p, P });
    }
    for (const X of [...cross.values()]) {
      const p = X.p, P = pathOf(p), s = sOf(p), rev = isBack(p);
      if (p.back && p.phase === 'start') { X.tb = now + 14; X.still = 0; continue; }       // קל על הנתיב שלו, מניע
      if (p.back && p.phase === 'taxi_out' && X.ph !== p.phase && P) { const a = aim(p); Object.assign(X, { ph: p.phase, mv: a.m, s0: a.s0, s1: a.s1, ok: true }); X.ver++; }
      const end = P ? (p.phase === 'taxi_out' ? X.s1 : P[P.length - 1].s) : 0;
      if (!live(p) || !P || (p.phase !== 'taxi_in' && s > X.s1) || (p.phase === 'undock' && !undockLeft(p))) { dropX(X); continue; }   // השרוול נסוג, והמטוס מחכה לציר פנוי — לא סוגרים בינתיים את הכביש
      X.on = X.on || inBand(body(p), bandOf(p)); p._s0 = X.s0;
      if (Math.abs(p.v) >= 0.05) { X.still = 0; if (X.ok || X.on) { X.mv = p.back && rev ? aim(p).m : sweep(p, s, end, rev ? 2 : 2.5); X.ver++; } } else if (p.phase !== 'undock') X.still += 0.2;
      if (p.phase !== 'undock' && (X.ok || X.on)) X.tb = now + Math.max(0, (rev ? X.s1 : end) - s) / (rev ? 2.4 : 4.5) + 2 + (p.back && rev ? 24 : 0);
      else { X.t0 = now + reach(p, X.s0); X.ta = Math.max(X.ta, X.t0); X.tb = X.ta + X.w; }
      // קיבל אישור ולא זז (מחכה למטוס אחר): מוותרים על החלון, וייקח חלון חדש בעוד 6 שנ׳ (בינתיים הכלים שחיכו לו עוברים)
      if (!X.on && X.still > 7 && (X.ok || X.green > now - 1 || X.still > 100)) { stats.drops++; dropX(X); p._cool = now + 6; }
    }
    // מזמינים חלון מראש: מי שבדרך לעמדה, ומי שעומד להידחף
    for (const p of list) if (p.back && !cross.has(p.id) && (p.phase === 'start' || p.phase === 'taxi_out') && p.path && inBand(body(p), bandOf(p))) { openX(p); cross.get(p.id).on = true; }
    for (const p of list) if ((p.phase === 'undock' ? p.pushP && undockLeft(p) > 0.5 : p.phase === 'taxi_in' && p.path && Math.abs(p.v) > 0.5 && p.path[p.path.length - 1].s - p.s < 190) && !(p._cool > now) && !cross.has(p.id)) openX(p);
  }

  // ---------- איפה כל כלי ----------
  const _c = [];
  function rectsOf(v) {
    const R = [rectOf(v.x, v.z, v.h, lenOf(v), widOf(v))];
    if (v.kind === 'train') { G.bags.cartPoses(v, _c); for (const q of _c) R.push(rectOf(q.x, q.z, q.h, VEH.cart.L, VEH.cart.W)); }
    return R;
  }
  return {
    when, addTrack, route, go, best, step, clearFor, taxiCap, rectsOf, lenOf, stats, trips, cross, shapes,
    begin(list) { now = G.simT; stats.any = trips.some((o) => o.rate < 0.98); planes(list); },
    /** הנסיעה מבוטלת (הכלי הוסר) */
    drop(v) { const R = v.trip; if (!R) return; R.end = true; v.trip = null; const i = trips.indexOf(R); if (i >= 0) trips.splice(i, 1); },
    started: (v) => !!(v.trip && v.trip.tt > 0), left: (v) => (v.trip ? Math.max(0, v.trip.dur - v.trip.tt) : 0),
  };
}
