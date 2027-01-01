// המזוודות בצד הרחבה: הרכבות (טרקטור + 2 עגלות), הפריקה מהבטן לעגלות, ההעמסה מהעגלות לבטן, והמסירה בדלת הכבודה.
// createBags(G) — G הוא ההקשר של sim.js. הכלי v: v.carts [עגלה 1, עגלה 2] — כמה מזוודות בכל אחת; v.flying — על המסוע / ביד.
// הסבב ta.bags: { nDown, nUp — כמה צריך ; down, up — כמה ירדו ועלו }.
import { sampleAt } from '../layout.js';
import { VEH } from './plan.js';
import { rampAngle } from './services/belt.js';

export const CAD = 2.2;            // שנ׳ למזוודה (S15BAG.cad)
export const BELT_T = 3.4;         // שנ׳ על המסוע
export const CART_CAP = 12;        // מזוודות בעגלה (מוצגות כערימה)
export const BAG_COLORS = ['#c2333a', '#2f7fbf', '#2e9e3e', '#e8b92b', '#7a4f9e', '#d9822b', '#3b3f46', '#1f8a8a'];

export function createBags(G) {
  const { rand, stats, emit } = G;
  // רכבת: כל הנתיב רציף אחד (בלי רוורס) — העגלות דוגמות מאחור על אותו נתיב
  function buildTrail(legs) {
    const out = [];
    // התחלה: 12 מ' ישרים מאחורי נקודת היציאה (כדי שהעגלות יופיעו מאחור)
    const p0 = legs[0].path[0];
    const bx = -Math.sin(p0.h), bz = Math.cos(p0.h);
    for (let k = 12; k > 0; k -= 2) out.push({ x: p0.x + bx * k, z: p0.z + bz * k, h: p0.h, s: 0 });
    for (const g of legs) for (const q of g.path) out.push({ x: q.x, z: q.z, h: q.h, s: 0 });
    for (let i = 1; i < out.length; i++) out[i].s = out[i - 1].s + Math.hypot(out[i].x - out[i - 1].x, out[i].z - out[i - 1].z);
    return { pts: out, s0: 12 };
  }
  // העגלות של רכבת: לאורך הנתיב מאחורי הטרקטור
  function cartPoses(v, out) {
    out.length = 0;
    if (!v.trail) { // עומדת (חונה בחניון / הופיעה במקום)
      const bx = -Math.sin(v.h), bz = Math.cos(v.h);
      for (let k = 0; k < v.carts.length; k++) { const d = VEH.tug.L / 2 + 0.6 + VEH.cart.L / 2 + k * (VEH.cart.L + VEH.cart.gap); out.push({ x: v.x + bx * d, z: v.z + bz * d, h: v.h }); }
      return out;
    }
    const T = v.trail, s = T.s0 + (v.ts || 0);
    for (let k = 0; k < v.carts.length; k++) {
      const d = VEH.tug.L / 2 + 0.6 + VEH.cart.L / 2 + k * (VEH.cart.L + VEH.cart.gap);
      const q = sampleAt(T.pts, Math.max(0, s - d), {});
      out.push({ x: q.x, z: q.z, h: q.h });
    }
    return out;
  }
  /** כמה מזוודות בסבב הזה (n+n: אותה כמות יורדת ועולה) */
  function plan(ta) { const nB = 14 + Math.floor(rand() * 10); ta.bags.nDown = nB; ta.bags.nUp = nB; }
  const split = (n) => [Math.min(CART_CAP, n), Math.max(0, n - CART_CAP)];
  /** מטוס שחונה כבר בהתחלה: מה שכבר ירד ועלה עד עכשיו */
  function resume(ta, elapsed) {
    const U = ta.P.svc.unload, Ld = ta.P.svc.load;
    if (U && elapsed > U.end) ta.bags.down = ta.bags.nDown;
    if (Ld && elapsed > Ld.end) ta.bags.up = ta.bags.nUp;
  }
  /** רכבת ההעמסה יוצאת מהטרמינל מלאה */
  function loaded(ta, v) { v.carts = [CART_CAP, Math.max(0, ta.bags.nUp - CART_CAP)]; }
  /** רכבת שכבר עובדת בהתחלה: into — כמה שניות היא עובדת */
  function placed(ta, v, into) {
    const k = Math.floor(Math.max(0, into - 8) / CAD);
    if (v.name === 'unload') { const n = Math.min(ta.bags.nDown, k); ta.bags.down = n; v.carts = split(n); }
    else { const n = Math.min(ta.bags.nUp, k); ta.bags.up = n; v.carts = split(ta.bags.nUp - n); }
  }
  /** הרכבת נכנסה לדלת הכבודה. gate — לסרט הכבודה בטרמינל (המרוחקות → כמו שער 8; מטען — null) */
  function delivered(ta, player) {
    stats.bagTrainsIn++;
    const m = { stand: ta.stand.id, plane: ta.id, n: ta.bags.down, dir: 'in', gate: ta.stand.gate || (ta.stand.cargo ? null : 8) };
    if (player) m.player = true;
    if (emit) emit('airport:bags', m);
  }
  // המזוודות: פריקה — מהבטן במורד המסוע אל העגלה; העמסה — מהעגלה במעלה המסוע אל הבטן (או ביד באזוריים)
  function stepBags(v, dt) {
    const ta = v.ta, belt = ta.veh.belt, hand = v.sv.hand;
    const beltOk = hand || (belt && belt.state === 'work' && belt.anim.ramp >= 0.99 && !belt.lowering);
    if (!beltOk || v.t < 3) return;
    v.bt = (v.bt || 0) + dt;
    const flight = hand ? 1.2 : BELT_T;
    if (v.name === 'unload') {
      // מזוודה יוצאת מהבטן כל CAD שניות; מגיעה לעגלה אחרי flight
      if (!v.flying) v.flying = [];
      if (ta.bags.down + v.flying.length < ta.bags.nDown && v.bt >= CAD) { v.bt = 0; v.flying.push({ t: 0, c: Math.floor(rand() * BAG_COLORS.length) }); }
      for (const b of v.flying) b.t += dt;
      while (v.flying.length && v.flying[0].t >= flight + 0.6) {
        v.flying.shift(); ta.bags.down++; stats.bagsDown++;
        const k = v.carts[0] < CART_CAP ? 0 : 1; v.carts[k]++;
      }
    } else {
      if (!v.flying) v.flying = [];
      const left = v.carts[0] + v.carts[1];
      if (left > 0 && v.bt >= CAD) { v.bt = 0; const k = v.carts[1] > 0 ? 1 : 0; v.carts[k]--; v.flying.push({ t: 0, c: Math.floor(rand() * BAG_COLORS.length) }); }
      for (const b of v.flying) b.t += dt;
      while (v.flying.length && v.flying[0].t >= flight + 0.6) { v.flying.shift(); ta.bags.up++; stats.bagsUp++; }
    }
  }
  function bagPos(v, b, carts) {
    const ta = v.ta, hand = v.sv.hand;
    const flight = hand ? 1.2 : BELT_T;
    // u: 0 בראש המסוע (בטן) → 1 ברגל. פריקה: במורד ואז לעגלה; העמסה: מהעגלה לרגל (0.6 שנ׳) ואז במעלה
    const u = v.name === 'load' ? 1 - Math.max(0, Math.min(1, (b.t - 0.6) / flight)) : Math.min(1, b.t / flight);
    const toCart = b.t > flight ? Math.min(1, (b.t - flight) / 0.6) : 0;
    let x, y, z;
    if (hand) {
      const H = v.sv.hold, c0 = carts[0] || { x: v.x, z: v.z };
      const t = v.name === 'load' ? (b.t > 0.6 ? Math.min(1, (b.t - 0.6) / flight) : 0) : Math.min(1, b.t / flight);
      const from = v.name === 'load' ? c0 : H, to = v.name === 'load' ? H : c0;
      x = from.x + (to.x - from.x) * t; z = from.z + (to.z - from.z) * t; y = (from.y || 1.2) + ((to.y || 1.2) - (from.y || 1.2)) * t + Math.sin(Math.PI * t) * 0.7;
      return { x, y, z, h: 0, c: b.c };
    }
    const belt = ta.veh.belt;
    if (!belt) return { x: v.x, y: -50, z: v.z, h: 0, c: b.c };
    const c = Math.cos(belt.h), s = Math.sin(belt.h);
    const ang = rampAngle(belt) * belt.anim.ramp;
    // המסוע: מהרגל (אחורי הכלי, z מקומי ‎+L/2) אל הראש (‎-L/2)
    const foot = VEH.belt.L / 2 - 0.2, len = VEH.belt.L - 0.6;
    const along = foot - (1 - u) * len * Math.cos(ang);
    const yy = 0.95 + (1 - u) * len * Math.sin(ang) + 0.25;
    x = belt.x - along * s; z = belt.z + along * c; y = yy;
    // מהרגל אל העגלה הקרובה
    const pre = v.name === 'load' ? (b.t < 0.6 ? 1 - b.t / 0.6 : 0) : toCart;
    if (pre > 0 && carts[0]) { const q = carts[0]; x += (q.x - x) * pre; z += (q.z - z) * pre; y += (1.2 - y) * pre + Math.sin(Math.PI * pre) * 0.5; }
    return { x, y, z, h: belt.h, c: b.c };
  }
  return { buildTrail, cartPoses, plan, resume, loaded, placed, delivered, step: stepBags, pos: bagPos,
    /** הרכבת גמרה (הזמן עבר וכל המזוודות במקום) */
    done: (ta, name, sv) => (name === 'unload' ? ta.t >= sv.end && ta.bags.down >= ta.bags.nDown : ta.bags.up >= ta.bags.nUp && ta.t >= sv.at + 10) };
}
