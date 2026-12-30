// נוסעים אמיתיים (r3-companion-riders) — קוד אחד לכל מי שנכנס לרכב של יוסף: נוסע המונית, נוסע ומטופל בסיפור,
// נוסעי משימות הצד, והחבר לדרך (יוני). הדמות הולכת אל הדלת, הדלת נפתחת, היא נכנסת, יושבת ונראית דרך החלון כל
// הנסיעה (צמודה למושב במערכת המקומית של הרכב — זזה איתו בדיוק, גם בנטייה ובקפיצה), וביעד יוצאת והולכת לדרכה.
// מהמשחק הקודם (turbo-city, parts/074zf_doors ‏drTaxiDoor): הנוסע נכנס ויוצא בדלת שבצד המדרכה (ימין).
// המושבים: vehicles.seats(vid) אם קיים (החוזה של מכונה 22, ענף r3-car-types — לכל דגם; דו־גלגלי: spec.form 'bike' → pillion), אחרת מחושבים מ-seat(vid,'passenger') ומה-spec:
//   front — ליד הנהג · rearR / rearL / rearM — מאחור (אורך מעל 4 מ' ויותר משני מושבים) · pillion — מאחורי הנהג בדו־גלגלי.
// הכוריאוגרפיה (זמנים כמו בעבודת המונית — jobs/taxi.js, שעברה לכאן):
//   walk  — הליכה אל הדלת (מקיפים את הרכב מלפנים/מאחור אם באים מצד הנהג) · enter — 1.35 שנ': פתיחה 0–0.35, כניסה,
//   סגירה 0.7–1 · in — יושבים (חגורה) · swap — מעבר למושב אחר בתוך הרכב (1.2 שנ') · exit — 1.3 שנ' · out — צעד אל
//   המדרכה · leave — הולכים לדרכם (ונעלמים רחוק מהשחקן אם despawn).
// הכול דטרמיניסטי (בלי Math.random), ובלי הקצאות בצעד הרגיל של מי שיושב.
import { clamp, lerp, wrapAngle, headingOf } from '../../../core/util.js';
import { driveRig } from '../seat.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const TWO_WHEEL = new Set(['bike', 'moto', 'motorcycle', 'motorbike', 'scooter', 'twowheel']);
export const ENTER_T = 1.35, EXIT_T = 1.3, SWAP_T = 1.2;
const OUT_D = 1.6, LEAVE_SPEED = 1.25;
// גובה העין בישיבה מעל השורש: (1.686 − 0.455) — כמו npc/index.js ‏eyeY
const EYE_SIT = 1.231;

export function createRiders(sys) {
  // sys: { V, ground, playerPos, despawn(id) }
  const seatCache = new Map(); // type → [{id, x, y, z, eyeY, door}]
  const occ = new Map(); // vid → Map(seatId → npcId)
  const doorReq = new Map(); // `${vid}|${side}` → {vid, side, a}
  const doorOn = new Map(); // אותו מפתח → מה שהוחל בצעד הקודם
  const tmpV = {};

  function carNow(vid) {
    const V = sys.V();
    return V.getInto ? V.getInto(vid, tmpV) : V.get(vid);
  }

  // ---------- המושבים ----------
  function seatsOf(vid) {
    const V = sys.V();
    const v = V.get(vid);
    if (!v) return [];
    if (typeof V.seats !== 'function' && typeof V.seat !== 'function') return []; // הרכבים בגיבוי: אין מושבים (ולא נופלים)
    const key = v.type;
    if (seatCache.has(key)) return seatCache.get(key);
    let out = [];
    const sp = (V.spec && V.spec(v.type)) || {};
    const ext = typeof V.seats === 'function' ? V.seats(vid) : null;
    if (Array.isArray(ext) && ext.length) {
      for (const s of ext) {
        if (!s || s.id === 'driver' || !Number.isFinite(s.x) || !Number.isFinite(s.z)) continue;
        const y = Number.isFinite(s.y) ? s.y : 0.3;
        out.push({ id: String(s.id), x: s.x, y, z: s.z, eyeY: s.eye && Number.isFinite(s.eye.y) ? s.eye.y : y + 1.05, door: s.door === 'left' || s.door === 'right' ? s.door : null, saddle: s.id === 'pillion' });
      }
    } else if (sp.form === 'atv') {
      // טרקטורון — רק הנהג (r3-car-types: spec.form)
    } else if (TWO_WHEEL.has(sp.kind) || sp.form === 'bike') {
      const d = V.seat(vid, 'driver');
      if (d) out.push({ id: 'pillion', x: 0, y: d.y + 0.06, z: d.z + 0.5, eyeY: (d.eye && Number.isFinite(d.eye.y) ? d.eye.y : d.y + 1.1) + 0.06, door: null, saddle: true });
    } else {
      const n = Number.isFinite(sp.seats) ? sp.seats : 4;
      const f = n > 1 ? V.seat(vid, 'passenger') : null;
      if (f) {
        const boat = sp.kind === 'boat';
        const eyeY = f.eye && Number.isFinite(f.eye.y) ? f.eye.y : f.y + 1.05;
        const door = boat ? null : 'right';
        out.push({ id: 'front', x: f.x, y: f.y, z: f.z, eyeY, door });
        if (n > 2 && (boat || ((sp.len || 4.6) > 4 && sp.kind !== 'truck' && sp.kind !== 'bus'))) {
          const dz = boat ? 1.3 : 0.95, ey = eyeY + (boat ? 0 : 0.02);
          out.push({ id: 'rearR', x: f.x, y: f.y, z: f.z + dz, eyeY: ey, door });
          out.push({ id: 'rearL', x: -f.x, y: f.y, z: f.z + dz, eyeY: ey, door });
          if (n >= 5 && !boat) out.push({ id: 'rearM', x: 0, y: f.y, z: f.z + dz, eyeY: ey, door });
        }
      }
    }
    for (const s of out) s.low = lowRig(sp, v.type, s);
    out = Object.freeze(out);
    seatCache.set(key, out);
    return out;
  }
  const seatById = (vid, id) => seatsOf(vid).find((s) => s.id === id) || null;
  function occOf(vid) { let m = occ.get(vid); if (!m) { m = new Map(); occ.set(vid, m); } return m; }
  function holder(vid, seatId) { const m = occ.get(vid); return m ? m.get(seatId) || null : null; }
  function release(n) {
    const r = n.rider;
    if (!r || !r.vid || !r.seat) return;
    const m = occ.get(r.vid);
    if (m && m.get(r.seat.id) === n.id) m.delete(r.seat.id);
    if (m && !m.size) occ.delete(r.vid);
  }
  function take(n, vid, seat) { occOf(vid).set(seat.id, n.id); }
  // המושב הפנוי הראשון לפי סדר העדפה (prefs: 'front' | 'rear' | id | מערך)
  function freeSeat(vid, prefs) {
    const all = seatsOf(vid);
    const order = prefOrder(prefs);
    for (const id of order) { const s = all.find((x) => x.id === id); if (s && !holder(vid, s.id)) return s; }
    for (const s of all) if (!holder(vid, s.id) && (!prefs || prefs === 'any')) return s;
    return null;
  }
  function prefOrder(prefs) {
    if (Array.isArray(prefs)) return prefs;
    if (prefs === 'rear') return ['rearR', 'rearL', 'rearM'];
    if (prefs === 'front') return ['front', 'pillion'];
    if (typeof prefs === 'string' && prefs !== 'any') return [prefs];
    return ['front', 'pillion', 'rearR', 'rearL', 'rearM'];
  }

  // ---------- גיאומטריה ----------
  // מקומי (x ימינה, z אחורה) → עולם, לפי מצב הסימולציה
  function toWorld(v, lx, lz, out) {
    const s = Math.sin(v.heading), c = Math.cos(v.heading);
    out.x = v.x + lx * c - lz * s; out.z = v.z + lx * s + lz * c;
    return out;
  }
  function toLocal(v, x, z, out) {
    const s = Math.sin(v.heading), c = Math.cos(v.heading), dx = x - v.x, dz = z - v.z;
    out.x = dx * c + dz * s; out.z = -dx * s + dz * c;
    return out;
  }
  const carY = (v) => (Number.isFinite(v.y) ? v.y : sys.ground(v.x, v.z));
  // גובה השורש בישיבה (מקומי לרכב): העין של הנוסע בגובה העין של המושב; ילד — על כרית
  // מכונית נמוכה (ספורט, סדאן): מי שיושב זקוף עובר עם הראש את הגג. שם יושבים כמו יוסף על ההגה — ירך נמוכה ומשענת מוטה לפי הדגם
  // (drive_rigs.js), והשורש על רצפת התא. seat.low — null כשיש מקום לשבת זקוף (ג'יפ, ואן, משאית, סירה, אופנוע)
  function seatLy(seat, k, kid) { return seat.low ? seat.y - seat.low.dy - Math.max(0, k - 1) * 0.9 : Math.max(0.02, seat.eyeY - 0.04 - EYE_SIT * k - (kid ? 0.22 : 0)); }
  function lowRig(sp, type, s) {
    if (sp.kind !== 'car' || sp.form || s.saddle || !(sp.h < 2.2)) return null;
    if (Math.max(0.02, s.eyeY - 0.04 - EYE_SIT) + EYE_SIT + 0.28 < sp.h - 0.03) return null; // 0.28 — מהעין עד קצה הכובע
    const g = driveRig(type);
    return g && !g.bar ? { hipY: g.hipY, hipZ: g.hipZ, rec: g.rec, dy: s.id.startsWith('rear') ? 0.13 : 0.06 } : null; // dy — מקום לכובע; מאחור הגג משתפל
  }
  // נקודת העמידה ליד הדלת (מקומי): בצד הדלת, מול המושב
  function doorLocal(vid, seat, out) {
    const V = sys.V();
    const v = V.get(vid);
    const sp = (v && V.spec && V.spec(v.type)) || { w: 1.85 };
    const side = seat.door === 'left' ? -1 : seat.door === 'right' ? 1 : Math.sign(seat.x) || 1;
    out.x = side * ((sp.w || 1.85) / 2 + 0.55); out.z = seat.z + 0.12; out.side = side;
    return out;
  }

  // ---------- הדלתות: כל מי שצריך דלת מבקש, ובסוף הצעד מחילים את המקסימום ----------
  function wantDoor(vid, side, a) {
    if (!side) return;
    const key = vid + '|' + side;
    const r = doorReq.get(key);
    if (r) { if (a > r.a) r.a = a; } else doorReq.set(key, { vid, side, a });
  }
  function flushDoors() {
    const V = sys.V();
    for (const [key, r] of doorReq) {
      const prev = doorOn.get(key);
      if (prev == null || Math.abs(prev - r.a) > 1e-3) { try { V.setDoor(r.vid, r.side, r.a); } catch { /* */ } doorOn.set(key, r.a); }
    }
    for (const [key, prev] of doorOn) {
      if (doorReq.has(key)) continue;
      if (prev > 0) { const i = key.lastIndexOf('|'); try { V.setDoor(key.slice(0, i), key.slice(i + 1), 0); } catch { /* */ } }
      doorOn.delete(key);
    }
    doorReq.clear();
  }

  // ---------- הכוריאוגרפיה ----------
  // r: { vid, seat, phase, t, path, L, speed, kid, k, hurt, opts, from, out, leaveH, ... }
  const W1 = {}, W2 = {}, L1 = {};
  function pathPoint(r, d, out) {
    const P = r.path;
    let acc = 0;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], l = D(a, b);
      if (acc + l >= d || i === P.length - 1) {
        const t = l > 1e-6 ? clamp((d - acc) / l, 0, 1) : 1;
        out.x = lerp(a.x, b.x, t); out.z = lerp(a.z, b.z, t); out.heading = l > 1e-6 ? headingOf(b.x - a.x, b.z - a.z) : out.heading || 0;
        return out;
      }
      acc += l;
    }
    out.x = P[0].x; out.z = P[0].z; out.heading = out.heading || 0;
    return out;
  }
  // הדרך מהמקום של הדמות אל הדלת: באים מהצד השני — מקיפים את הרכב מלפנים או מאחור (הקרוב)
  function planWalk(n, r, v) {
    const V = sys.V();
    const sp = (V.spec && V.spec(v.type)) || { len: 4.6, w: 1.85 };
    const dl = doorLocal(r.vid, r.seat, {});
    const me = toLocal(v, n.x, n.z, {});
    const path = [{ x: n.x, z: n.z }];
    if (Math.sign(me.x || 1) !== dl.side && Math.abs(me.z) < (sp.len || 4.6) / 2 + 0.8) {
      const zc = me.z < 0 ? -((sp.len || 4.6) / 2 + 1.1) : (sp.len || 4.6) / 2 + 1.1;
      const hw = (sp.w || 1.85) / 2 + 0.8;
      path.push(toWorld(v, -dl.side * hw, zc, {}), toWorld(v, dl.side * hw, zc, {}));
    }
    path.push(toWorld(v, dl.x, dl.z, {}));
    let L = 0;
    for (let i = 1; i < path.length; i++) L += D(path[i - 1], path[i]);
    r.path = path; r.L = L;
    const base = r.opts.speed || clamp(L / 4.5, 1.3, 2.0); // רחוק — ממהר בהליכה; עד ~6 שנ'
    r.speed = r.hurt ? Math.min(base, 0.85) : base;
    r.carAt = { x: v.x, z: v.z };
  }

  function seatedPose(r, q) {
    q.vid = r.vid; q.lx = r.seat.x; q.lz = r.seat.z; q.ly = seatLy(r.seat, r.k, r.kid); q.lh = 0; q.state = 'sit'; q.belt = !r.seat.saddle; q.low = r.seat.low || null;
    return q;
  }

  // צעד אחד של הנוסע → pose (עולם {x,z,y?,heading,state,speed} או מקומי {vid,lx,ly,lz,lh,state,belt})
  function step(n, dt, q) {
    const r = n.rider;
    const V = sys.V();
    const v = r.vid ? carNow(r.vid) : null;
    q.vid = null; q.y = undefined; q.belt = false; q.speed = 0;
    if (r.phase === 'walk') {
      if (!v) return null;
      r.t += dt;
      if (D(v, r.carAt) > 6) { abort(n, 'moved'); return null; }
      const d = r.t * r.speed;
      if (d < r.L) { pathPoint(r, d, q); q.state = 'walk'; q.speed = r.speed; return q; }
      r.phase = 'enter'; r.t = 0;
    }
    if (r.phase === 'enter') {
      if (!v) return null;
      r.t += dt;
      const k = r.t / ENTER_T;
      wantDoor(r.vid, r.seat.door, k < 0.26 ? k / 0.26 : k < 0.7 ? 1 : Math.max(0, 1 - (k - 0.7) / 0.3));
      if (k >= 1) { r.phase = 'in'; r.t = 0; if (r.opts.onSeated) { const f = r.opts.onSeated; r.opts.onSeated = null; try { f(); } catch { /* */ } } return seatedPose(r, q); }
      const m = smooth((k - 0.3) / 0.6);
      const dl = doorLocal(r.vid, r.seat, L1);
      const lx = lerp(dl.x, r.seat.x, m), lz = lerp(dl.z, r.seat.z, m);
      toWorld(v, lx, lz, q);
      q.heading = m < 0.4 ? wrapAngle(v.heading - dl.side * Math.PI / 2) : v.heading;
      q.state = m > 0.45 ? 'sit' : 'stand';
      if (m > 0.5) q.y = carY(v) + lerp(seatLy(r.seat, r.k, r.kid) + 0.15, seatLy(r.seat, r.k, r.kid), (m - 0.5) * 2);
      return q;
    }
    if (r.phase === 'in') { if (!v) return null; return seatedPose(r, q); }
    if (r.phase === 'swap') {
      if (!v) return null;
      r.t += dt;
      const k = clamp(r.t / SWAP_T, 0, 1), m = smooth(k);
      const a = r.from, b = r.seat;
      q.vid = r.vid; q.lx = lerp(a.x, b.x, m); q.lz = lerp(a.z, b.z, m);
      q.ly = lerp(seatLy(a, r.k, r.kid), seatLy(b, r.k, r.kid), m) - 0.12 * Math.sin(Math.PI * k); q.lh = 0.5 * Math.sin(Math.PI * k) * Math.sign(b.z - a.z || 1);
      q.state = 'sit'; q.belt = false;
      if (k >= 1) { r.phase = 'in'; r.from = null; }
      return q;
    }
    if (r.phase === 'exit') {
      r.t += dt;
      const k = r.t / EXIT_T;
      if (v) wantDoor(r.vid, r.seat.door, k < 0.25 ? k / 0.25 : k < 0.75 ? 1 : Math.max(0, 1 - (k - 0.75) / 0.25));
      if (!v) { r.phase = 'out'; r.t = 0; }
      else if (k < 1) {
        const m = smooth((k - 0.2) / 0.55);
        const dl = doorLocal(r.vid, r.seat, L1);
        toWorld(v, lerp(r.seat.x, dl.x, m), lerp(r.seat.z, dl.z, m), q);
        q.heading = m < 0.6 ? v.heading : wrapAngle(v.heading + dl.side * Math.PI / 2);
        q.state = m < 0.55 ? 'sit' : 'stand';
        if (m < 0.5) q.y = carY(v) + seatLy(r.seat, r.k, r.kid) + 0.1 * m;
        return q;
      } else {
        // מחוץ לרכב: המושב משתחרר; משם אל המדרכה
        const dl = doorLocal(r.vid, r.seat, L1);
        r.door = toWorld(v, dl.x, dl.z, { x: 0, z: 0 });
        const o = r.opts;
        const fw = { x: Math.sin(v.heading), z: -Math.cos(v.heading) }, rt = { x: Math.cos(v.heading) * dl.side, z: Math.sin(v.heading) * dl.side };
        r.out = o.out && Number.isFinite(o.out.x) ? { x: o.out.x, z: o.out.z } : { x: r.door.x + rt.x * OUT_D + fw.x * 0.3, z: r.door.z + rt.z * OUT_D + fw.z * 0.3 };
        r.leaveH = Number.isFinite(o.leaveH) ? o.leaveH : v.heading;
        release(n);
        r.phase = 'out'; r.t = 0;
        if (o.onOut) { const f = o.onOut; o.onOut = null; try { f(); } catch { /* */ } }
        if (n.rider !== r) return null; // מי שקרא ל-onOut כבר לקח את הדמות (החבר — חוזר ללכת אחרי יוסף)
      }
    }
    if (r.phase === 'out') {
      r.t += dt;
      const a = r.door || { x: n.x, z: n.z }, b = r.out || a;
      const d1 = D(a, b), dd = r.t * LEAVE_SPEED;
      if (dd < d1) { const t = dd / Math.max(0.01, d1); q.x = lerp(a.x, b.x, t); q.z = lerp(a.z, b.z, t); q.heading = headingOf(b.x - a.x, b.z - a.z); q.state = 'walk'; q.speed = LEAVE_SPEED; return q; }
      if (r.opts.stay) { q.x = b.x; q.z = b.z; q.heading = r.leaveH; q.state = 'stand'; r.phase = 'stood'; return q; }
      r.phase = 'leave'; r.t = 0; r.lx = b.x; r.lz = b.z;
    }
    if (r.phase === 'stood') { q.x = n.x; q.z = n.z; q.heading = n.h; q.state = 'stand'; return q; }
    if (r.phase === 'leave') {
      r.t += dt;
      r.lx += Math.sin(r.leaveH) * LEAVE_SPEED * dt; r.lz -= Math.cos(r.leaveH) * LEAVE_SPEED * dt;
      q.x = r.lx; q.z = r.lz; q.heading = r.leaveH; q.state = 'walk'; q.speed = LEAVE_SPEED;
      if (r.opts.despawn !== false) {
        const p = sys.playerPos();
        if (r.t > 25 || (r.t > 4 && p && Math.hypot(p.x - r.lx, p.z - r.lz) > 55)) { r.phase = 'gone'; sys.despawn(n.id); return null; }
      }
      return q;
    }
    return null;
  }

  function abort(n, why) {
    const r = n.rider;
    if (!r) return;
    release(n);
    n.rider = null;
    const f = r.opts && r.opts.onAbort;
    if (f) { try { f(why); } catch { /* */ } }
  }

  // ---------- הפעולות ----------
  // board(n, {vid, seat?, speed?, hurt?, kid?, instant?, onSeated?, onAbort?, priority?}) → seatId | null
  // priority: 0 — החבר לדרך (מפנה את המקום), 1 — נוסע (ברירת מחדל)
  function board(n, opts, bump) {
    const vid = opts && opts.vid;
    const V = sys.V();
    const v = vid && V.get(vid);
    if (!v) return null;
    if (n.rider) { release(n); n.rider = null; }
    const pri = Number.isFinite(opts.priority) ? opts.priority : 1;
    // לפי סדר ההעדפה: מושב פנוי — לוקחים; תפוס על ידי מי שמוכן לפנות (החבר) — הוא עובר מושב או יוצא, ולוקחים
    let seat = null;
    const all = seatsOf(vid);
    for (const id of prefOrder(opts.seat)) {
      const s = all.find((x) => x.id === id);
      if (!s) continue;
      const h = holder(vid, id);
      if (!h) { seat = s; break; }
      if (bump && bump(h, pri, vid, id) && !holder(vid, id)) { seat = s; break; }
    }
    if (!seat && (!opts.seat || opts.seat === 'any')) seat = freeSeat(vid, 'any');
    if (!seat) return null;
    const k = (n.height || 1.78) / 1.78;
    const r = { vid, seat, phase: 'walk', t: 0, path: null, L: 0, speed: 1.3, kid: !!opts.kid || k < 0.8, k, hurt: !!opts.hurt, pri, opts: { ...opts } };
    n.rider = r;
    take(n, vid, seat);
    if (opts.instant) { r.phase = 'in'; return seat.id; }
    planWalk(n, r, v);
    return seat.id;
  }
  // מעבר למושב אחר באותו רכב (בלי לצאת) — למשל החבר מפנה את המושב הקדמי לנוסע
  function swapTo(n, prefs) {
    const r = n.rider;
    if (!r || !r.vid || (r.phase !== 'in' && r.phase !== 'swap')) return false;
    const s = freeSeat(r.vid, prefs || 'rear');
    if (!s || s.id === r.seat.id) return false;
    release(n);
    r.from = r.seat; r.seat = s; r.phase = 'swap'; r.t = 0;
    take(n, r.vid, s);
    return true;
  }
  // עדיין בדרך אל הרכב (walk / enter) — מחליפים את המושב שאליו הולכים
  function retarget(n, prefs) {
    const r = n.rider;
    if (!r || !r.vid || (r.phase !== 'walk' && r.phase !== 'enter')) return false;
    const s = freeSeat(r.vid, prefs || 'rear');
    if (!s || s.id === r.seat.id) return false;
    release(n);
    r.seat = s;
    take(n, r.vid, s);
    return true;
  }
  // alight(n, {out?, leaveH?, stay?, despawn?, onOut?}) — יוצאים בדלת והולכים לדרכם
  function alight(n, opts = {}) {
    const r = n.rider;
    if (!r) return false;
    if (r.phase === 'walk') { abort(n, 'alight'); return false; }
    Object.assign(r.opts, opts);
    if (opts.onOut === undefined) r.opts.onOut = null;
    r.phase = 'exit'; r.t = 0;
    return true;
  }
  // סצנה מתחילה באמצע הכניסה או היציאה מהרכב (m01 → m02: זאב בטנדר): קודם הוא היה נשאר "יושב" בתוך הרכב,
  // והמצלמה צילמה את כל השיחה מתוך התא. כאן הוא כבר עומד בחוץ, ליד הדלת שלו. מחזיר את המקום, או null
  function settle(n) {
    const r = n.rider, v = r && r.vid && (r.phase === 'exit' || r.phase === 'enter') ? carNow(r.vid) : null;
    if (!v) return null;
    const dl = doorLocal(r.vid, r.seat, L1), a = toWorld(v, dl.x, dl.z, { x: 0, z: 0 });
    return { x: a.x + Math.cos(v.heading) * dl.side * OUT_D, z: a.z + Math.sin(v.heading) * dl.side * OUT_D, heading: v.heading, state: 'stand' };
  }
  // נוסע שנעלם (despawn) — המושב מתפנה, הדלת נסגרת
  function drop(n) { release(n); n.rider = null; }
  function info(n) {
    const r = n.rider;
    return r ? { vid: r.vid, seat: r.seat ? r.seat.id : null, phase: r.phase } : null;
  }
  function seatsInfo(vid) {
    return seatsOf(vid).map((s) => ({ id: s.id, x: Math.round(s.x * 100) / 100, y: Math.round(s.y * 100) / 100, z: Math.round(s.z * 100) / 100, door: s.door, by: holder(vid, s.id) }));
  }

  return { seatsOf, seatsInfo, board, swapTo, alight, settle, drop, abort, step, info, flushDoors, holder, freeSeat, releaseNow: release, retarget };
}
