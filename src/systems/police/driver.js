// משטרה — הנהג: מתכנן מסלול על גרף הכבישים ונוהג בו (pure pursuit), עם האטה לפני פניות, היחלצות כשתקועים
// (רוורס), ובקרת מהירות. הנהג רק מחשב {throttle, brake, steer, handbrake, boost} — את הרכב מזיזה vehicles.
// אותו קוד משמש גם את הנהג האוטומטי של רצף הבדיקה (?test=police).
import { clamp, lerp, wrapAngle, headingOf } from '../../core/util.js';

// אורך המסלול לאורך קטע, מההיטל עליו (nearestRoad) ועד הצומת שבקצה
const lenOf = (p) => { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L; };
// נקודה לפחות כל step מטרים: ההיגוי מכוון אל נקודה קרובה. קטע אחרון של 160 מ' בנקודה אחת — הזווית גדולה אבל ההיגוי כמעט אפס,
// והניידת המשיכה ישר בצומת אל הקיר (תמיד באותה פינה)
function dense(pts, step = 12) {
  const out = [];
  for (const q of pts) {
    const a = out[out.length - 1];
    if (a) {
      const L = Math.hypot(q[0] - a[0], q[1] - a[1]);
      if (L < 0.5) continue;
      for (let k = 1, n = Math.round(L / step); k < n; k++) out.push([a[0] + ((q[0] - a[0]) * k) / n, a[1] + ((q[1] - a[1]) * k) / n]);
    }
    out.push(q);
  }
  return out;
}
// הקצוות של הקטע שליד נקודה: [{node, pre (נקודות עד הצומת, בלעדיו), len}]
function endsOf(net, r) {
  if (r.i == null) r.i = 1;
  return [r.edge.a, r.edge.b].map((id) => { const pre = net.partial(r, id), len = lenOf(pre); pre.pop(); return { node: net.nodes.get(id), pre, len }; });
}

// מסלול מנקודה לנקודה על הכבישים: [[x,z]...] או null (אין דרך).
// מכל קצה של הקטע שלנו ואל כל קצה של קטע היעד — לפי אורך הנסיעה האמיתי. קודם נבחר הקצה הקרוב בקו אווירי, ויצאו מסלולים שעוברים
// את היעד, חוזרים בפניית פרסה, או מתחילים בכיוון ההפוך
export function planRoute(net, x, z, heading, gx, gz) {
  if (!net || !net.size) return null;
  const r = net.nearestRoad(x, z, 45), gr = net.nearestRoad(gx, gz, 60);
  const fx = Math.sin(heading), fz = -Math.cos(heading);
  // היעד על אותו קטע — ישר לאורכו
  if (r && gr && r.edge === gr.edge) {
    const [ea] = endsOf(net, r), [ga] = endsOf(net, gr), e = r.edge.pts, up = ga.len < ea.len; // up — לכיוון a
    const mid = up ? e.slice(gr.i, Math.max(gr.i, r.i)).reverse() : e.slice(r.i, Math.max(r.i, gr.i));
    return dense([[r.x, r.z], ...mid, [gr.x, gr.z]]);
  }
  const from = r ? endsOf(net, r) : [{ node: net.nearestNode(x, z, 600), pre: [], len: 0 }];
  const to = gr ? endsOf(net, gr) : [{ node: net.nearestNode(gx, gz, 600), pre: [], len: 0 }];
  let best = null, bs = Infinity;
  for (const s of from) {
    if (!s.node) continue;
    const dx = s.node.x - x, dz = s.node.z - z, d = Math.hypot(dx, dz);
    const turn = d > 4 && (dx * fx + dz * fz) / d < -0.2 ? 90 : 0; // לא מסתובבים בלי סיבה
    for (const g of to) {
      if (!g.node) continue;
      // אי אפשר לקצר מקו אווירי — חוסך חיפוש
      if (s.len + turn + g.len + Math.hypot(g.node.x - s.node.x, g.node.z - s.node.z) >= bs) continue;
      const ids = net.pathNodes(s.node.id, g.node.id);
      if (!ids) continue;
      const pts = net.pointsOf(ids), L = s.len + turn + lenOf(pts) + g.len;
      if (L < bs) { bs = L; best = [...s.pre, ...pts, ...g.pre.slice().reverse()]; }
    }
  }
  if (!best) return null;
  best.push(gr ? [gr.x, gr.z] : [gx, gz]);
  return dense(best);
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

// מסלול של סיור רגוע: נקודה כל step מטרים, ו-off מטרים ימינה מאמצע הכביש. במסלול הרגיל הנקודות הן רק הפינות, ואחרי
// פנייה רחבה הניידת כיוונה אל הפינה הבאה — ונסעה באלכסון על המדרכה לאורך כל הרחוב
export function lanePath(path, off = 1.75, step = 6) {
  if (!path || path.length < 2) return path;
  const out = [];
  let px = path[0][0], pz = path[0][1];
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i], L = Math.hypot(x - px, z - pz);
    if (L < 0.5) continue;
    const dx = (x - px) / L, dz = (z - pz) / L, n = Math.max(1, Math.round(L / step)), m = Math.min(L * 0.4, off); // קרוב לצומת — קצת לפניו ואחריו, כדי שהפינה לא תתקפל
    for (let k = 0; k <= n; k++) { const q = clamp((L * k) / n, i > 1 ? m : 0, i < path.length - 1 ? L - m : L); out.push([px + dx * q - dz * off, pz + dz * q + dx * off]); }
    px = x; pz = z;
  }
  return out.length ? out : path;
}

export function newPilot() {
  return { path: null, pi: 0, pathT: -99, goalKey: '', stuckT: 0, revT: 0, revSteer: 1, lastSteer: 0 };
}

// מהירות מרבית לפנייה בזווית turn (רדיאנים); v90 — המהירות בפנייה של 90°
export function cornerSpeed(turn, v90) {
  if (turn < 0.28) return Infinity;
  return Math.max(5, v90 * Math.pow(1.5708 / turn, 0.75));
}

// מקדם את המצביע במסלול ומחזיר את נקודת המטרה הקרובה ואת המהירות המותרת לפני הפניות שלפנים:
// לכל קטע במרחק הבלימה — כמה הוא סוטה מהכיוון הנוכחי, ומזה: v = √(v_פנייה² + 2·תאוטה·מרחק)
export function followPath(p, v, look, v90 = 11, decel = 7) {
  const path = p.path;
  if (!path || !path.length) return null;
  const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
  while (p.pi < path.length - 1) {
    const a = path[p.pi];
    const dx = a[0] - v.x, dz = a[1] - v.z;
    const d = Math.hypot(dx, dz);
    if (d < look || ((dx * fx + dz * fz) < 0 && d < look * 2.5)) p.pi++;
    else break;
  }
  const tgt = path[p.pi];
  const sp = Math.abs(v.speed);
  const far = (sp * sp) / (2 * decel) + 30;
  let cap = Infinity;
  let px = v.x, pz = v.z, acc = 0;
  // הקטע הראשון — מהרכב אל נקודת המטרה; אחריו — קטעי המסלול
  for (let j = p.pi; j < path.length && acc < far; j++) {
    const q = path[j];
    const L = Math.hypot(q[0] - px, q[1] - pz);
    if (L > 0.5) {
      const turn = Math.abs(wrapAngle(headingOf(q[0] - px, q[1] - pz) - v.heading));
      const vc = cornerSpeed(turn, v90);
      if (vc < Infinity) cap = Math.min(cap, Math.sqrt(vc * vc + 2 * decel * Math.max(0, acc - 4)));
    }
    acc += L;
    px = q[0]; pz = q[1];
  }
  const left = path.length - 1 - p.pi;
  const end = path[path.length - 1];
  return { x: tgt[0], z: tgt[1], cap, last: left === 0, endDist: Math.hypot(end[0] - v.x, end[1] - v.z) };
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
    // vehicles: רוורס של נהג מחשב = controls.reverse + גז (הבלם לבד רק עוצר)
    c.reverse = 1;
    c.throttle = 0.6;
    c.steer = p.revSteer;
    return c;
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
  if (c.throttle > 0.3 && Math.abs(sp) < 1.0) p.stuckT += o.dt;
  else p.stuckT = Math.max(0, p.stuckT - o.dt * 0.5);
  if (p.stuckT > (o.stuckTime ?? 1.4)) {
    p.stuckT = 0;
    p.revT = o.reverseTime ?? 1.3;
    p.revSteer = -(Math.sign(ang) || 1);
    p.stuck = (p.stuck || 0) + 1;
  }
  p.lastSteer = lerp(p.lastSteer, c.steer, 0.5);
  return c;
}
