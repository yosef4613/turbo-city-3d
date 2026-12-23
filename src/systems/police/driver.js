// משטרה — הנהג: מתכנן מסלול על גרף הכבישים ונוהג בו (pure pursuit), עם האטה לפני פניות, היחלצות כשתקועים
// (רוורס), ובקרת מהירות. הנהג רק מחשב {throttle, brake, steer, handbrake, boost} — את הרכב מזיזה vehicles.
// אותו קוד משמש גם את הנהג האוטומטי של רצף הבדיקה (?test=police).
import { clamp, lerp, wrapAngle, headingOf } from '../../core/util.js';

// נקודת ההתחלה של מסלול: הקצה של הקטע הנוכחי שנמצא "לפנים" (לא מסתובבים בלי סיבה)
function startOf(net, x, z, heading, gx, gz, uturn) {
  const r = net.nearestRoad(x, z, 45);
  const fx = Math.sin(heading), fz = -Math.cos(heading);
  if (!r) return { node: net.nearestNode(x, z, 600), pre: [] };
  if (r.i == null) r.i = 1;
  const e = r.edge;
  let best = null, bs = Infinity;
  for (const id of [e.a, e.b]) {
    const n = net.nodes.get(id);
    const dx = n.x - x, dz = n.z - z;
    const d = Math.hypot(dx, dz);
    const behind = d > 4 && (dx * fx + dz * fz) / d < -0.2;
    const s = d + Math.hypot(gx - n.x, gz - n.z) + (behind ? uturn : 0);
    if (s < bs) { bs = s; best = n; }
  }
  const pre = net.partial(r, best.id);
  pre.pop(); // הצומת עצמו מגיע מהמסלול
  return { node: best, pre };
}

// מסלול מנקודה לנקודה על הכבישים: [[x,z]...] או null (אין דרך)
// uturn — כמה מטרים "עולה" להתחיל בפניית פרסה
export function planRoute(net, x, z, heading, gx, gz, uturn = 90) {
  if (!net || !net.size) return null;
  const s = startOf(net, x, z, heading, gx, gz, uturn);
  const gr = net.nearestRoad(gx, gz, 60);
  let goalNode = null;
  if (gr) {
    // נכנסים לקטע של היעד מהצד הקרוב אלינו
    const a = net.nodes.get(gr.edge.a), b = net.nodes.get(gr.edge.b);
    goalNode = Math.hypot(a.x - x, a.z - z) <= Math.hypot(b.x - x, b.z - z) ? a : b;
  } else goalNode = net.nearestNode(gx, gz, 600);
  if (!s.node || !goalNode) return null;
  const ids = net.pathNodes(s.node.id, goalNode.id);
  if (!ids) return null;
  const pts = s.pre.concat(net.pointsOf(ids));
  if (gr) pts.push([gr.x, gr.z]);
  else pts.push([gx, gz]);
  return pts;
}

// מסלול "בורח": צומת אחרי צומת, בלי פניות פרסה — היציאה שהכי מתאימה לכיוון away (ולכיוון הנסיעה)
export function fleeRoute(net, x, z, heading, away, length = 450, straight = 0.7) {
  const r = net.nearestRoad(x, z, 45);
  if (!r) return null;
  const e = r.edge;
  const fx = Math.sin(heading), fz = -Math.cos(heading);
  const na = net.nodes.get(e.a), nb = net.nodes.get(e.b);
  const da = (na.x - x) * fx + (na.z - z) * fz, db = (nb.x - x) * fx + (nb.z - z) * fz;
  let node = db >= da ? nb : na, from = db >= da ? na.id : nb.id;
  const pts = net.partial(r, node.id);
  let acc = 0;
  for (let i = 1; i < pts.length; i++) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  let dirH = heading;
  for (let hop = 0; hop < 30 && acc < length; hop++) {
    let best = null, bs = -Infinity;
    for (const l of node.links) {
      if (l.to === from && node.links.length > 1) continue;
      const lp = l.edge.a === node.id ? l.edge.pts : [...l.edge.pts].reverse();
      const q = lp[Math.min(2, lp.length - 1)];
      const h = headingOf(q[0] - node.x, q[1] - node.z);
      const s = Math.cos(wrapAngle(h - away)) + Math.cos(wrapAngle(h - dirH)) * straight;
      if (s > bs) { bs = s; best = { l, lp }; }
    }
    if (!best) break;
    for (let k = 1; k < best.lp.length; k++) {
      acc += Math.hypot(best.lp[k][0] - best.lp[k - 1][0], best.lp[k][1] - best.lp[k - 1][1]);
      pts.push(best.lp[k]);
    }
    const n = net.nodes.get(best.l.to);
    const lp = best.lp;
    dirH = headingOf(lp[lp.length - 1][0] - lp[lp.length - 2][0], lp[lp.length - 1][1] - lp[lp.length - 2][1]);
    from = node.id;
    node = n;
  }
  return pts;
}

export function newPilot() {
  return { path: null, pi: 0, pathT: -99, goalKey: '', stuckT: 0, revT: 0, revSteer: 1, revN: 0, revD: 0, rx: 0, rz: 0, lastSteer: 0 };
}

// מהירות מרבית לפנייה בזווית turn (רדיאנים); v90 — המהירות בפנייה של 90°
export function cornerSpeed(turn, v90) {
  if (turn < 0.28) return Infinity;
  return Math.max(5, v90 * Math.pow(1.5708 / turn, 0.75));
}

// מוצא איפה הרכב על המסלול (הנקודה הקרובה, רק קדימה), ומחזיר נקודת מטרה במרחק look *לאורך המסלול*, ואת המהירות המותרת
// לפני הפניות שלפנים: לכל קטע במרחק הבלימה — כמה הוא סוטה מהכיוון הנוכחי, ומזה: v = √(v_פנייה² + 2·תאוטה·מרחק)
// (קודם: דילגו על כל נקודה "מאחור" עד הראשונה שלפנים — גם אם היא מעבר לפינה, והניידת חתכה ישר דרך המדרכה ונתקעה בבניין)
const WINDOW = 45; // כמה מטרים קדימה לאורך המסלול מחפשים את הנקודה הקרובה
export function followPath(p, v, look, v90 = 11, decel = 7) {
  const path = p.path;
  if (!path || !path.length) return null;
  const end = path[path.length - 1];
  const endDist = Math.hypot(end[0] - v.x, end[1] - v.z);
  // הקטע הנוכחי: מ-path[seg-1] אל path[seg], ו-k — כמה מטרים בתוכו
  let seg = Math.max(1, p.pi), k = 0, tx = end[0], tz = end[1];
  if (path.length > 1) {
    seg = Math.min(seg, path.length - 1);
    const first = seg;
    let bd = Infinity, acc = 0;
    for (let i = seg; i < path.length && acc < WINDOW; i++) {
      const a = path[i - 1], b = path[i];
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      const u = L > 0.01 ? Math.max(0, Math.min(L, ((v.x - a[0]) * dx + (v.z - a[1]) * dz) / L)) : 0;
      const d = L > 0.01 ? Math.hypot(a[0] + (dx * u) / L - v.x, a[1] + (dz * u) / L - v.z) : Math.hypot(a[0] - v.x, a[1] - v.z);
      if (d < bd - 0.01) { bd = d; seg = i; k = u; }
      acc += i === first ? L - u : L; // מהמקום של הרכב, לא מתחילת הקטע
    }
    p.pi = seg;
    // מתקדמים look מטרים לאורך המסלול
    let left = look + k;
    while (seg < path.length) {
      const a = path[seg - 1], b = path[seg], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (left <= L && L > 0.01) { tx = a[0] + ((b[0] - a[0]) * left) / L; tz = a[1] + ((b[1] - a[1]) * left) / L; break; }
      left -= L;
      seg++;
    }
  } else seg = 1;
  const last = seg >= path.length;
  const sp = Math.abs(v.speed);
  const far = (sp * sp) / (2 * decel) + 30;
  let cap = Infinity;
  let px = v.x, pz = v.z, acc = 0;
  // הקטע הראשון — מהרכב אל נקודת המטרה; אחריו — קטעי המסלול
  for (let j = seg - 1; j < path.length && acc < far; j++) {
    const x = j < seg ? tx : path[j][0], z = j < seg ? tz : path[j][1];
    const L = Math.hypot(x - px, z - pz);
    if (L > 0.5) {
      const turn = Math.abs(wrapAngle(headingOf(x - px, z - pz) - v.heading));
      const vc = cornerSpeed(turn, v90);
      if (vc < Infinity) cap = Math.min(cap, Math.sqrt(vc * vc + 2 * decel * Math.max(0, acc - 4)));
    }
    acc += L;
    px = x; pz = z;
  }
  return { x: tx, z: tz, cap, last, endDist };
}

// מהמטרה ומהמהירות הרצויה → בקרות. o: {tx,tz, vT, dt, cap, corner, boostOk, avoid:{brake,steer}}
export function steerTo(p, v, o) {
  const ang = wrapAngle(headingOf(o.tx - v.x, o.tz - v.z) - v.heading);
  const sp = v.speed;
  let vT = o.vT;
  // האטה לפני הפניות שלפנים (מ-followPath) ובפנייה עצמה
  if (o.cap != null) vT = Math.min(vT, o.cap);
  vT = Math.min(vT, Math.max(6, cornerSpeed(Math.abs(ang), o.corner ?? 11)));
  const c = { throttle: 0, brake: 0, steer: 0, handbrake: 0, boost: 0 };
  // רוורס להיחלצות
  if (p.revT > 0) {
    p.revT -= o.dt;
    p.revN += o.dt;
    // נוסעים אחורה *מרחק* (revD), לא זמן: קודם 1.3 שנ' בחצי גז הזיזו את הניידת מטר וחצי, והיא חזרה לאותו קיר שוב ושוב.
    // משהו חוסם גם מאחור (0.6 שנ' בלי תזוזה) — מוותרים ומנסים קדימה
    if (Math.hypot(v.x - p.rx, v.z - p.rz) < p.revD && !(p.revN > 0.6 && sp > -0.3) && !(p.revN > 1.2 && Math.hypot(v.x - p.rx, v.z - p.rz) < p.revN * 0.8)) {
      // vehicles: רוורס של נהג מחשב = controls.reverse + גז (הבלם לבד רק עוצר)
      c.reverse = 1;
      c.throttle = 1;
      c.steer = p.revSteer;
      return c;
    }
    p.revT = 0;
  }
  if (Math.abs(ang) > 1.7) {
    // המטרה מאחור: במהירות — בולמים; לאט — פניית פרסה
    if (sp > 9) { c.brake = 1; c.steer = Math.sign(ang); }
    else { c.throttle = 0.55; c.steer = Math.sign(ang); }
  } else {
    const dv = vT - sp;
    if (vT < 0.8 && Math.abs(sp) < 2) c.handbrake = 1; // עצירה במקום (בלם "רגיל" בעמידה = רוורס)
    else if (dv > 0) c.throttle = clamp(0.25 + dv * 0.3, 0, 1);
    else if (dv < -1.2 && sp > 0.5) c.brake = clamp(-dv * 0.14, 0, 1);
    // pure pursuit: זווית הגלגלים שמובילה בקשת אל נקודת המטרה, מחולקת בזווית המרבית של vehicles במהירות הזו
    // (maxSteer 0.62 → 0.13 בין 3 ל-45 מ"ש) — בלי היגוי־יתר שזורק את הרכב לקיר במהירות
    const dist = Math.max(3, Math.hypot(o.tx - v.x, o.tz - v.z));
    const wb = o.wb || 2.8;
    const delta = Math.atan((2 * wb * Math.sin(ang)) / dist);
    const asp = Math.abs(sp);
    const lim = 0.62 + (0.13 - 0.62) * clamp((asp - 3) / 42, 0, 1);
    c.steer = clamp((delta / lim) * 1.05, -1, 1);
    if (o.boostOk && dv > 6 && Math.abs(ang) < 0.12) c.boost = 1;
  }
  if (o.avoid) {
    c.brake = Math.max(c.brake, o.avoid.brake);
    if (o.avoid.brake > 0.3) c.throttle = Math.min(c.throttle, 0.2);
    c.steer = clamp(c.steer + o.avoid.steer, -1, 1);
  }
  if (sp < -0.5) c.steer = -c.steer; // נוסעים אחורה בטעות — ההיגוי הפוך
  // נוסעים אחורה (אחרי הסתובבות / רוורס): בולמים עד עצירה — ב-vehicles הרכב נשאר בהילוך אחורי עד מהירות ‎> −1 מ"ש,
  // וגז בזמן הזה דוחף אותו עוד אחורה
  if (sp < -0.4) { c.throttle = 0; c.boost = 0; c.brake = 1; c.reverse = 0; }
  // תקועים: מנסים לנסוע ולא זזים → רוורס עם היגוי הפוך
  if (c.throttle > 0.3 && Math.abs(sp) < 1.0) p.stuckT += Math.abs(sp) < 0.15 ? o.dt * 1.6 : o.dt; // צמוד לקיר ממש — מזהים מהר יותר
  else p.stuckT = Math.max(0, p.stuckT - o.dt * 0.5);
  if (p.stuckT > (o.stuckTime ?? 0.7)) {
    p.stuckT = 0;
    // נתקעה שוב מיד — נסיגה ארוכה יותר בכל פעם
    p.row = (p.freeT || 0) < 6 ? Math.min(3, (p.row || 0) + 1) : 0;
    p.freeT = 0;
    p.revT = 4;
    p.revN = 0;
    p.revD = (o.reverseDist ?? 4.5) + p.row * 2.5;
    p.rx = v.x; p.rz = v.z;
    p.revSteer = -(Math.sign(ang) || 1);
    p.stuck = (p.stuck || 0) + 1;
  }
  p.freeT = (p.freeT ?? 99) + o.dt;
  p.lastSteer = lerp(p.lastSteer, c.steer, 0.5);
  return c;
}
