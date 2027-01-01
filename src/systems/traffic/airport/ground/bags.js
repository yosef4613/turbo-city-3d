// המזוודות בצד הרחבה: הרכבות (טרקטור + 2 עגלות), הפריקה מהבטן לעגלות, ההעמסה מהעגלות לבטן, והמסירה בדלת הכבודה.
// createBags(G) — G הוא ההקשר של sim.js. הכלי v: v.carts [עגלה 1, עגלה 2] — כמה מזוודות בכל אחת; v.flying — על המסוע / ביד.
// הסבב ta.bags: { nDown, nUp — כמה צריך ; down, up — כמה ירדו ועלו }.
// האולם (r10-airport/186.md): רכבת ההעמסה של כל עמדה עומדת במפרץ שלה באולם המיון, מתמלאת לפי bagflow.js, יוצאת כשהכול עליה,
// וחוזרת ריקה למפרץ. רכבת הפריקה נכנסת לאולם, מתרוקנת אל המסוע של הנחיתות, ונוסעת לחניון. המפה: shared/bag_hall.js.
import { sampleAt } from '../layout.js';
import { VEH } from './plan.js';
import { rampAngle } from './services/belt.js';
import { createBagFlow } from './bagflow.js';
import { BAYS, BAY_TUG, LANE, INB, bayOf, pathToBay, pathFromBay, pathToInb, pathFromInb, dipOfGate } from '../../../../shared/bag_hall.js';

export const CAD = 2.2;            // שנ׳ למזוודה (S15BAG.cad)
export const BELT_T = 3.4;         // שנ׳ על המסוע
export const CART_CAP = 12;        // מזוודות בעגלה (מוצגות כערימה)
export const BAG_COLORS = ['#c2333a', '#2f7fbf', '#2e9e3e', '#e8b92b', '#7a4f9e', '#d9822b', '#3b3f46', '#1f8a8a'];

export function createBags(G) {
  const { rand, stats, emit } = G;
  // ---------- האולם: מקומי → עולם ----------
  const T0 = G.L.terminal, OX = Math.round((T0.x0 + T0.x1) / 2), OZ = T0.zFace - 52;
  const world = (pts) => pts.map(([x, z]) => [OX + x, OZ + z]);
  const flow = createBagFlow();
  const tags = new Map();      // התג של השחקן → { tag, plane, stage, he, i }
  const nOf = (p) => { let h = 7; for (const c of String(p.id)) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0; const [a, b] = { 'AC-TP-01': [14, 3], 'AC-RJ-01': [14, 4], 'AC-QJ-01': [14, 5], 'AC-NB-01': [14, 8] }[p.type] || [17, 7]; return a + (h >>> 5) % b; };   // לפי גודל המטוס; שתי עגלות מלאות = 24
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
  function plan(ta) {
    const nB = nOf(ta.plane), U = ta.P.svc.unload, Ld = ta.P.svc.load; ta.bags.nDown = nB; ta.bags.nUp = nB;
    const B = bayOf(ta.stand.id), zr = G.ZR, gx = G.C.gate.x; ta.bay = B;
    if (!U || !Ld) return;
    if (!B) {   // מטען: לא דרך הטרמינל — מהחניון ואליו
      U.leave = [{ ...U.leave[0], pts: [...U.leave[0].pts.slice(0, 4), [gx - 6, zr]] }]; Ld.arrive = { ...Ld.arrive, pts: [[gx, zr], ...Ld.arrive.pts.slice(2)] }; return;
    }
    // הפריקה — אל המסוע של הנחיתות; ההעמסה — מהמפרץ, וחזרה אליו
    U.leave = [{ ...U.leave[0], r: 3.5, pts: [...U.leave[0].pts.slice(0, 4), [OX + LANE.wait, zr], [OX + LANE.wait, OZ + 62], [OX + LANE.in, OZ + 56], ...world(pathToInb().slice(1))] }];
    Ld.arrive = { ...Ld.arrive, pts: [...world(pathFromBay(B.k)), [OX + LANE.out, zr], ...Ld.arrive.pts.slice(2)] };
    Ld.leave = [{ ...Ld.leave[0], r: 3.5, pts: [...Ld.leave[0].pts.slice(0, 4), [OX + LANE.in, zr], ...world(pathToBay(B.k))] }];
  }
  // כמה שניות מהיציאה מהמפרץ עד המטוס (כמו ב-sim.js · begin)
  const lenOf = (pts) => { let d = 0; for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return d; };
  const goAt = (ta) => { const sv = ta.P.svc.load; return sv.at - Math.min(sv.at, lenOf(sv.arrive.pts) / (VEH.tug.v * 0.8)); };
  const split = (n) => [Math.min(CART_CAP, n), Math.max(0, n - CART_CAP)];
  /** מטוס שחונה כבר בהתחלה: מה שכבר ירד ועלה עד עכשיו */
  function resume(ta, elapsed) {
    const U = ta.P.svc.unload, Ld = ta.P.svc.load;
    if (U && elapsed > U.end) ta.bags.down = ta.bags.nDown;
    if (Ld && elapsed > Ld.end) ta.bags.up = ta.bags.nUp;
    // מי שהרכבת שלו עוד לא יצאה: המזוודות כבר על המסועים, ובעגלות
    if (Ld && ta.bay && !ta.done.load && !ta.veh.load) openFor(ta.plane, G.simT - elapsed - 60, G.simT - elapsed + goAt(ta));
  }
  function openFor(p, t0, t1) { const F = flow.open({ plane: p.id, stand: p.stand.id, n: nOf(p), t0, t1 }); if (F) F.p = p; return F; }
  /** רכבת ההעמסה יוצאת מהטרמינל מלאה */
  function loaded(ta, v) {
    const F = flow.flights.get(ta.id);
    if (F) ta.bags.nUp = F.bags.length;   // כולל מזוודה של השחקן
    v.carts = [CART_CAP, Math.max(0, ta.bags.nUp - CART_CAP)]; if (ta.bags.nUp < CART_CAP) v.carts = [ta.bags.nUp, 0];
    v.bay = ta.bay ? ta.bay.k : null;
    if (!F) return;
    const mine = F.bags.filter((b) => b.tag).map((b) => b.tag); flow.leave(ta.id, G.simT); take(v);
    const m = { dir: 'out', stand: ta.stand.id, gate: ta.stand.gate || null, plane: ta.id, flight: api.flightOf(ta.id), n: ta.bags.nUp }; if (mine.length) m.tags = mine;
    if (emit) emit('airport:bags', m);
  }
  /** רכבת ההעמסה יכולה לצאת: הכול עליה, המפרץ והנתיב פנויים, והמזוודה של השחקן (שמורה עד 90 שנ') הגיעה */
  function canLeave(ta) {
    if (!ta.bay) return true;
    let F = flow.flights.get(ta.id); if (!F) { F = openFor(ta.plane, G.simT, G.simT + 60); if (!F) return true; }
    if (F.hold > G.simT) return false;
    return F.train && flow.full(ta.id, G.simT) && free();
  }
  /** רכבת שכבר עובדת בהתחלה: into — כמה שניות היא עובדת */
  function placed(ta, v, into) {
    const k = Math.floor(Math.max(0, into - 8) / CAD);
    if (v.name === 'unload') { const n = Math.min(ta.bags.nDown, k); ta.bags.down = n; v.carts = split(n); }
    else { const n = Math.min(ta.bags.nUp, k); ta.bags.up = n; v.carts = split(ta.bags.nUp - n); }
  }
  /** הרכבת נכנסה לדלת הכבודה. gate — לסרט הכבודה בטרמינל (המרוחקות → כמו שער 8; מטען — null) */
  function delivered(ta, player, v) {
    stats.bagTrainsIn++;
    if (v && ta.bay) inbound(ta, v);
    const m = { stand: ta.stand.id, plane: ta.id, n: ta.bags.down, dir: 'in', gate: ta.stand.gate || (ta.stand.cargo ? null : 8) };
    if (player) { m.player = true; if (ta.bay) flow.unload(ta.id, ta.bags.down, dipOfGate(m.gate || 8), G.simT + 8); }
    if (emit) emit('airport:bags', m);
  }

  // ---------- התנועה באולם ----------
  // הצומת (נתיב היציאה והנתיב המערבי): רכבת אחת בכל פעם. המפתח אצל mine; משתחרר כשהיא עברה את הצומת
  let mine = null, annex = null, seenT = 0, avg = 200, tickT = 0;
  const locZ = (v) => v.z - OZ, locX = (v) => v.x - OX;
  const past = (v) => v.state === 'gone' || v.state === 'work' || (locZ(v) > 33 && locX(v) > -202) || v.state === 'inb';
  const free = () => { if (mine && past(mine)) mine = null; return !mine; };
  const take = (v) => { mine = v; };
  /** באולם ובמסדרון נוסעים לאט (השלט: 15) */
  const limit = (v) => (locZ(v) < 53 && Math.abs(locX(v) + 178) < 32 ? 4 : 99);
  /** בתור לאולם ובתוכו לא עוקפים רכבת שעומדת, ושומרים מרחק גם מהעגלות שלה */
  const strict = (v) => v.kind === 'train' && locZ(v) < 124 && Math.abs(locX(v) + 178) < 32;
  const togo = (v) => { const P = v.legs[v.li] && v.legs[v.li].path; return P ? Math.round(P[P.length - 1].s - v.s) : 0; };
  /** הטרקטור או אחת העגלות של o לפני v, בתוך מרחק הבלימה? */
  function ahead(v, o, fx, fz) {
    // נכנסו לתור זו על זו (בכביש השירות עוקפים אחרי המתנה): מי שנשארה לה פחות דרך עוברת, והשנייה מחכה עד שהיא מתרחקת
    if (Math.hypot(o.x - v.x, o.z - v.z) < 4.6 && Math.cos(o.h - v.h) > 0 && o.state !== 'inb') { const a = togo(v), b = togo(o); return a > b || (a === b && +v.id.slice(2) > +o.id.slice(2)); }
    cartPoses(o, _c); const need = 4.6 + v.v * v.v / 4;
    for (let i = -1; i < _c.length; i++) { const p = i < 0 ? o : _c[i], dx = p.x - v.x, dz = p.z - v.z, f = dx * fx + dz * fz; if (f > 0.5 && f < need && Math.abs(dx * fz - dz * fx) < 1.9) return true; }
    return false;
  }
  /** רכבת הפריקה מחכה: בחוץ — עד שמקום הפריקה פנוי ; במסדרון — עד שהצומת פנוי */
  function red(v) {
    if (api.me && v.v > -1) { const dx = api.me.x - locX(v), dz = api.me.z - locZ(v), f = dx * Math.sin(v.h) - dz * Math.cos(v.h), sd = Math.abs(dx * Math.cos(v.h) + dz * Math.sin(v.h)); if (f > 0 && f < 7 && sd < 1.5) return true; }
    if (v.name !== 'unload' || !v.ta || !v.ta.bay || Math.abs(locX(v) - LANE.in) > 6) return false;
    const z = locZ(v);
    if (z > 62 && z < 76 && annex !== v) {
      for (const o of G.vehicles) if (o !== v && o.kind === 'train' && o.state !== 'gone' && Math.abs(locX(o) - LANE.in) < 1.5 && locZ(o) > 44 && locZ(o) < 92) return true;   // רכבת שחוזרת למפרץ עוברת קודם
      if (annex && annex.state !== 'gone' && !(annex.name === 'inb' && annex.state === 'leave' && past(annex))) return true; annex = v; }
    if (z > 33.5 && z < 41 && mine !== v) { if (!free()) return true; take(v); }
    return false;
  }
  // רכבת הפריקה עצרה ליד המסוע: מתרוקנת, ואז יוצאת לחניון
  function inbound(ta, v) {
    const q = G.newVehicle('train', null, { leave: null }, { name: 'inb', slot: v.slot }); v.slot = null;
    q.x = OX + INB.stop; q.z = OZ + LANE.annex; q.h = Math.PI / 2; q.state = 'inb'; q.inId = ta.id + ':' + Math.round(G.simT); q.n = ta.bags.down; q.carts = split(q.n);
    if (mine === v) mine = null; annex = q;
    q.until = G.simT + 3 + flow.unload(q.inId, q.n, dipOfGate(ta.stand.gate || 8), G.simT + 3);
  }
  function stepInb(v) {
    v.carts = split(flow.inbLeft(v.inId, G.simT)).reverse(); if (v.carts[0] > v.carts[1]) v.carts.reverse();
    if (G.simT < v.until || !free()) return;
    v.carts = [0, 0]; take(v);
    G.drive(v, G.legsOf([{ r: 3.5, pts: [...world(pathFromInb()), [OX + LANE.out, G.ZR], [G.C.gate.x - 6, G.ZR]] }]), () => { v.state = 'gone'; }); v.state = 'leave';
  }
  const SOON = { approach: 1, flare: 1, rollout: 1, taxi_in: 1 }, EST = { approach: 1, flare: 0.6, rollout: 0.5, taxi_in: 0.1 };   // כמה מהדרך עוד נשאר עד העמדה
  /** בכל צעד (זול): מטוס שקיבל עמדה — המזוודות של הטיסה היוצאת מתחילות להגיע ; העמסה לעגלות ; התגים */
  function tick(planes) {
    const t = G.simT;
    for (const v of G.vehicles) if (v.state === 'inb') stepInb(v);
    if (t < tickT) return; tickT = t + 0.25; seenT++;
    for (const p of planes) {
      if (!p.stand || !SOON[p.phase] || flow.flights.has(p.id) || !bayOf(p.stand.id)) continue;
      const F = openFor(p, t, t + avg * EST[p.phase] + 110); if (F && p.phase === 'approach') F.seen = t;
    }
    for (const F of flow.flights.values()) {
      const ta = G.tas.get(F.plane);
      if (ta && F.seen && !F.on) { F.on = true; avg += ((t - F.seen) - avg) * 0.25; }
      if (F.p.phase === 'gone' || (F.out != null && !ta)) { flow.close(F.plane); continue; }
      F.train = !G.vehicles.some((v) => v.bay === F.k && v.state !== 'gone');   // הרכבת של המפרץ בבית
    }
    flow.step(t);
    for (const g of tags.values()) track(g, t);
  }

  // ---------- המזוודה של השחקן: תג, מספר, ואיפה היא עכשיו ----------
  function track(g, t) {
    if (g.end) return;
    const ta = G.tas.get(g.plane); let w = flow.where(g.tag, t);
    if (w && w.stage === 'out') {
      const F = flow.flights.get(g.plane), v = ta && ta.veh.load; if (g.i == null) g.i = F.bags.length - F.bags.findIndex((b) => b.tag === g.tag);   // העגלות מתרוקנות מהסוף
      const up = ta ? ta.bags.up : 0, fl = v && v.flying ? v.flying.length : 0;
      if (!ta || up >= g.i || ta.done.load) w = { stage: 'hold', he: 'בבטן המטוס' };
      else if (v && v.state === 'work') w = up + fl >= g.i ? { stage: 'ramp', he: v.sv.hand ? 'עולה לבטן המטוס, ביד' : 'על המסוע, עולה לבטן המטוס' } : { stage: 'stand', he: 'בעגלה, ליד המטוס' };
      else w = { stage: 'ride', he: 'ברכבת השירות, בדרך למטוס' };
      if (v) { w.wx = v.x; w.wz = v.z; }
    } else if (!w) w = g.stage === 'hold' ? { stage: 'hold', he: g.he } : { stage: 'hold', he: 'בבטן המטוס' };
    if (w.x != null && w.wx == null) { w.wx = OX + w.x; w.wz = OZ + w.z; }
    g.x = w.wx; g.z = w.wz; g.u = w.u;
    if (w.stage !== g.stage) { g.stage = w.stage; g.he = w.he; if (emit) emit('airport:bagtag', { tag: g.tag, plane: g.plane, stand: g.stand, stage: g.stage, he: g.he, t }); }
    if (g.stage === 'hold' && (!ta || ta.plane.phase === 'gone')) g.end = true;
  }
  const api = {
    flow, tags, view: false, me: null, OX, OZ,   // view — מישהו באולם ; me — השחקן (מקומי), והרכבות עוצרות לפניו
    flightOf: () => null,            // traffic/airport/index.js מחבר ללוח הטיסות
    now: () => G.simT,
    /** אפשר עוד למסור מזוודה לטיסה הזאת? x — הדלפק (מקומי). מחזיר שניות עד העגלה, או null */
    eta: (plane, x = 0) => flow.eta(plane, x, G.simT),
    /** קנו כרטיס: הרכבת מחכה למזוודה עד sec שניות */
    reserve(plane, sec = 90) { const F = flow.flights.get(plane); if (!F || F.out != null) return false; F.hold = Math.max(F.hold || 0, G.simT + sec); return true; },
    /** מסירה בדלפק */
    drop(plane, tag, x) {
      const r = flow.drop(plane, tag, x, G.simT, { c: 8 }); if (!r) return null; const F = flow.flights.get(plane); F.hold = 0;
      tags.set(tag, { tag, plane, stand: F.stand, stage: '', he: '', i: null }); track(tags.get(tag), G.simT); return r;
    },
    where: (tag) => { const g = tags.get(tag); return g ? { ...g } : null; },
    /** הטיסה של המפרץ: { plane, n, done, out — הרכבת כבר בדרך למטוס } */
    bay: (k) => { const F = flow.bay(k) || flow.sent(k); return F ? { plane: F.plane, n: F.bags.length, done: F.picked, out: F.out != null } : null; },
    each: (cb) => flow.each(G.simT, cb),
    /** רכבות שנוסעות עכשיו ליד דלת הרחבה (לדלת הנגללת) */
    atDoor() { for (const v of G.vehicles) if (v.kind === 'train' && Math.abs(v.x - OX + 202) < 4 && Math.abs(locZ(v) - 52) < 13) return true; return false; },
    /** לבדיקות: כל הרכבות שבאולם ובתור אליו — [{ id, name, parts: [[x, z]…] }] מקומי */
    trains: () => G.vehicles.filter((v) => v.state !== 'gone' && strict(v)).map((v) => { cartPoses(v, _c); return { id: v.id, name: v.name, parts: [[locX(v), locZ(v)], ..._c.map((c) => [c.x - OX, c.z - OZ])] }; }),
    /** גוף של רכבת בנקודה? (מקומי) — כדי שהשחקן לא ילך דרכה */
    solid(x, z, r = 0.3) {
      for (const B of BAYS) if (Math.abs(x - B.x) < 0.75 + r && z > BAY_TUG - 8.6 - r && z < BAY_TUG + 1.5 + r && !G.vehicles.some((v) => v.bay === B.k && v.state !== 'gone')) return true;
      for (const v of G.vehicles) { if (v.kind !== 'train' || v.state === 'gone' || Math.abs(locX(v) + 180) > 40 || Math.abs(locZ(v) - 26) > 42) continue; if (hit(locX(v), locZ(v), v.h, 1.5, 0.75, x, z, r)) return true; cartPoses(v, _c); for (const c of _c) if (hit(c.x - OX, c.z - OZ, c.h, 1.4, 0.75, x, z, r)) return true; }
      return false;
    },
  };
  const _c = [];
  const hit = (cx, cz, h, hl, hw, x, z, r) => { const c = Math.cos(h), s = Math.sin(h), dx = x - cx, dz = z - cz; return Math.abs(dx * c + dz * s) < hw + r && Math.abs(-dx * s + dz * c) < hl + r; };
  // המעמיס של המפרץ: מתכופף אל הגלילים, מסתובב ומניח בעגלה; בין מזוודה למזוודה עומד ומביט אל המסוע
  function loader(cb, B, F) {
    const t = G.simT, b = F.bags[F.picked - 1], u = b && b.tl != null ? t - b.tl : 9, far = F.picked > CART_CAP ? 4.2 : 1.2;
    const z = u < 0.3 ? 13.1 : u < 1 ? 13.1 - (u - 0.3) / 0.7 * far : u < 1.9 ? 13.1 - far * (1 - (u - 1) / 0.9) : 13.1;
    cb('worker', { id: 'HL' + B.k, role: 'loader', x: OX + B.x + 1.22, y: 0, z: OZ + z, h: u < 0.3 ? Math.PI / 2 : u < 1 ? (u < 0.75 ? 0 : 1.5 * Math.PI) : u < 1.9 ? Math.PI : Math.PI / 2, pose: u < 0.3 || (u > 0.75 && u < 1) ? 'bend' : u < 1.9 && far > 2 ? 'walk' : 'stand', t: t + B.k, look: 0 });
  }
  /** הרכבות שעומדות במפרצים — רק כשמישהו באולם */
  function visit(cb) {
    if (!api.view) return;
    for (const v of G.vehicles) if (v.state === 'inb') cb('worker', { id: 'HI', role: 'loader', x: v.x - 5.2 + Math.sin(G.simT * 0.9), y: 0, z: v.z + 1.15, h: Math.sin(G.simT * 2.8) > 0 ? 0 : Math.PI, pose: Math.sin(G.simT * 2.8) > 0.4 ? 'bend' : 'stand', t: G.simT, look: 0 });
    for (const B of BAYS) {
      if (G.vehicles.some((v) => v.bay === B.k && v.state !== 'gone')) continue;
      const F = flow.bay(B.k), n = F ? flow.carts(F.plane, G.simT) : [0, 0]; cb('veh', { kind: 'tug', x: OX + B.x, z: OZ + BAY_TUG, h: Math.PI });
      for (let k = 0; k < 2; k++) cb('cart', { x: OX + B.x, z: OZ + BAY_TUG - 3.5 - k * 3.7, h: Math.PI, load: n[k] });
      if (F) loader(cb, B, F);
    }
  }
  const tagged = (ta, i) => { for (const g of tags.values()) if (g.plane === ta.id && g.i === i) return true; return false; };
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
      if (ta.bags.down + v.flying.length < ta.bags.nDown && v.bt >= CAD) { v.bt = 0; v.flying.push({ t: 0, c: Math.floor(rand() * 8) }); }
      for (const b of v.flying) b.t += dt;
      while (v.flying.length && v.flying[0].t >= flight + 0.6) {
        v.flying.shift(); ta.bags.down++; stats.bagsDown++;
        const k = v.carts[0] < CART_CAP ? 0 : 1; v.carts[k]++;
      }
    } else {
      if (!v.flying) v.flying = [];
      const left = v.carts[0] + v.carts[1];
      if (left > 0 && v.bt >= CAD) { v.bt = 0; const k = v.carts[1] > 0 ? 1 : 0; v.carts[k]--; v.flying.push({ t: 0, c: tagged(ta, ta.bags.up + v.flying.length + 1) ? 8 : Math.floor(rand() * 8) }); }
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
  return { api, tick, red, limit, strict, ahead, visit, canLeave, buildTrail, cartPoses, plan, resume, loaded, placed, delivered, step: stepBags, pos: bagPos,
    /** הרכבת גמרה (הזמן עבר וכל המזוודות במקום) */
    done: (ta, name, sv) => (name === 'unload' ? ta.t >= sv.end && ta.bags.down >= ta.bags.nDown : ta.bags.up >= ta.bags.nUp && ta.t >= sv.at + 10) };
}
