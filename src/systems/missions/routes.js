// מסלולים למשימות: מירוץ (נקודות ביקורת לאורך כבישים אמיתיים), מעקב, מרדף. קוד טהור — גם למחולל הפעילויות.
import { resolvePlace } from './places.js';
import { runLengths, polyLength, sampleCheckpoints, headingOf, pointAlong } from './roadnet.js';

// מעגל מסלול המירוצים (קשתות עם tag 'racetrack') — לולאה סגורה, מתחילה בנקודה הקרובה ל-near
export function racetrackLoop(net, near) {
  const es = net.edges.filter((e) => e.tag === 'racetrack');
  if (!es.length) return null;
  // מחברים את הקשתות לפי הצמתים
  const left = es.slice();
  let loop = left.shift().pts.map((p) => [p[0], p[1]]);
  let guard = 0;
  while (left.length && guard++ < 100) {
    const end = loop[loop.length - 1];
    const i = left.findIndex((e) => Math.hypot(e.pts[0][0] - end[0], e.pts[0][1] - end[1]) < 1 || Math.hypot(e.pts[e.pts.length - 1][0] - end[0], e.pts[e.pts.length - 1][1] - end[1]) < 1);
    if (i < 0) break;
    const e = left.splice(i, 1)[0];
    const pts = Math.hypot(e.pts[0][0] - end[0], e.pts[0][1] - end[1]) < 1 ? e.pts : e.pts.slice().reverse();
    for (let k = 1; k < pts.length; k++) loop.push([pts[k][0], pts[k][1]]);
  }
  // מתחילים בנקודה הקרובה ל-near
  if (near) {
    let bi = 0, bd = Infinity;
    loop.forEach((p, i) => { const d = (p[0] - near.x) ** 2 + (p[1] - near.z) ** 2; if (d < bd) { bd = d; bi = i; } });
    const closed = Math.hypot(loop[0][0] - loop[loop.length - 1][0], loop[0][1] - loop[loop.length - 1][1]) < 1;
    const body = closed ? loop.slice(0, -1) : loop;
    loop = body.slice(bi).concat(body.slice(0, bi + 1));
  }
  return loop;
}

// רשימת מקומות → קו שבור לאורך הכבישים (או במים, לסירה — קווים ישרים בין נקודות במים)
export function buildPath(route, env, opts = {}) {
  const mode = opts.boat ? 'water' : 'road';
  const pts = (route || []).map((p) => resolvePlace(p, env, mode)).filter(Boolean);
  if (!pts.length) return null;
  // מסלול המירוצים: מקום יחיד "racetrack" → הלולאה
  if (!opts.boat && pts.length === 1 && route[0] === 'racetrack') {
    const loop = racetrackLoop(env.net, pts[0]);
    if (loop) return { places: pts, path: loop, loop: true };
  }
  if (pts.length === 1) return { places: pts, path: [[pts[0].x, pts[0].z]], loop: false };
  const loopRoute = typeof route[0] === 'string' && route[0] === route[route.length - 1];
  let path = [];
  for (let i = 1; i < pts.length; i++) {
    let seg = null;
    if (!opts.boat && env.net && env.net.count) seg = env.net.route(pts[i - 1], pts[i], opts.routeOpts);
    if (!seg) seg = [[pts[i - 1].x, pts[i - 1].z], [pts[i].x, pts[i].z]];
    for (const p of seg) {
      const l = path[path.length - 1];
      if (!l || Math.hypot(l[0] - p[0], l[1] - p[1]) > 0.5) path.push([p[0], p[1]]);
    }
  }
  path = removeSpurs(path);
  return { places: pts, path, loop: loopRoute };
}

// מסירים "שלוחות" — קטעים שהמסלול נכנס אליהם ויוצא באותה דרך (בגלל נקודה שהוצמדה לרחוב צדדי)
export function removeSpurs(path) {
  let out = path.slice();
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (let i = 1; i < out.length - 1; i++) {
      const a = out[i - 1], c = out[i + 1];
      if (Math.hypot(a[0] - c[0], a[1] - c[1]) < 1.5) { out.splice(i, 2); changed = true; i = Math.max(0, i - 2); }
    }
    if (!changed) break;
  }
  return out;
}

// מסלול → מירוץ: נקודת זינוק, נקודות ביקורת (כולל הקפות), אורך
export function buildCourse(route, env, opts = {}) {
  const b = buildPath(route, env, opts);
  if (!b) return null;
  const spacing = opts.spacing || (opts.boat ? 260 : 190);
  let path = b.path;
  if (path.length < 2) {
    // מקום יחיד בלי לולאה — מעגל קטן סביבו
    const c = b.places[0];
    path = [];
    for (let k = 0; k <= 12; k++) { const a = (k / 12) * Math.PI * 2; path.push([c.x + Math.cos(a) * 120, c.z + Math.sin(a) * 120]); }
  }
  const lap = sampleCheckpoints(path, spacing);
  // נקודות הסיפור (המקומות שבמסלול) נשמרות כנקודות ביקורת — מחליפים את הדגימה הקרובה אליהן
  for (const p of b.places.slice(1)) {
    let bi = -1, bd = 90 * 90;
    lap.forEach((c, i) => { const d = (c.x - p.x) ** 2 + (c.z - p.z) ** 2; if (d < bd && i > 0) { bd = d; bi = i; } });
    if (bi > 0 && opts.boat) { lap[bi].x = p.x; lap[bi].z = p.z; }
    if (bi > 0 && p.label) lap[bi].label = p.label;
  }
  const laps = Math.max(1, opts.laps || 1);
  const closed = b.loop || laps > 1;
  const cps = [];
  for (let l = 0; l < laps; l++) {
    const part = l === 0 ? lap.slice(1) : lap.slice(closed ? 1 : 0);
    for (const c of part) cps.push({ ...c, lap: l + 1 });
  }
  if (closed && Math.hypot(lap[0].x - lap[lap.length - 1].x, lap[0].z - lap[lap.length - 1].z) > 40) {
    // לולאה שלא נסגרת — מוסיפים את קו הסיום על קו הזינוק
    cps.push({ ...lap[0], lap: laps });
  }
  const start = lap[0];
  // הזינוק לאורך הכביש עצמו (14 מ' ראשונים של המסלול), לא ישר אל הנקודה הבאה — היא יכולה להיות מאחורי בניין (m30)
  const g = lap.length > 1 && runLengths(path).at(-1) > 30 ? pointAlong(path, 14) : null;
  const near = g && Math.hypot(path[0][0] - start.x, path[0][1] - start.z) < 5 ? g : null;
  return {
    start: { x: start.x, z: start.z, heading: near ? headingOf(near.x - start.x, near.z - start.z) : lap.length > 1 ? headingOf(lap[1].x - start.x, lap[1].z - start.z) : start.heading },
    checkpoints: cps,
    path: path.map((p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]),
    length: Math.round(polyLength(path) * laps),
    loop: closed,
  };
}

// הקו שהיריבים נוסעים בו: בין נקודות הביקורת לאורך הכביש ולא בקו ישר (בטבעת הקו הישר חצה מים).
// קטע שהדרך בו ארוכה בהרבה מהקו הישר — נקודה מחוץ לרשת או צד שני של כביש — נשאר ישר
export function alongRoads(pts, net) {
  if (!net || !net.count) return pts;
  const out = [pts[0]];
  const on = (p) => !!net.nearest(p[0], p[1], { maxDist: 15 }); // במסלול ההמראה אין כבישים — נשארים בקו שלו
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const seg = d > 30 && on(a) && on(b) ? net.route({ x: a[0], z: a[1] }, { x: b[0], z: b[1] }) : null;
    if (seg && seg.length > 1 && runLengths(seg).at(-1) <= d * 1.6 + 30) for (const q of seg.slice(1, -1)) { const l = out[out.length - 1]; if (Math.hypot(l[0] - q[0], l[1] - q[1]) > 1) out.push([q[0], q[1]]); }
    out.push([b[0], b[1]]);
  }
  return out;
}

export { runLengths };
