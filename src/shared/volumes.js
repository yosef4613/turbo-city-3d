// "מקומות עם נפח" (r4-fortress) — רצפות זו מעל זו, חדרים, מדרגות ובורות שהולכים בהם ברגל, בלי מסך מעבר.
// הקרקע של המשחק היא גובה אחד לכל (x, z); מקום שיש בו כמה מפלסים (מגדל עם מדרגות, בור מים בתוך ההר) נרשם כאן, והשחקן
// שואל לפי הגובה שלו: floor(x, z, y) — הרצפה הגבוהה ביותר שלא יותר מצעד מעליו. בלי three ובלי DOM (רץ גם בבדיקות Node).
//   floors — מצולעים קמורים או קעורים עם מישור גובה (שטוח, מדרגות = שיפוע). solids — גוף מלא: ההר, מהצד הוא קיר ומלמעלה רצפה (cam: false — לא חוסם מצלמה; walk: false — לא עומדים עליו).
//   voids — חלל בתוך גוף מלא (בור, חדר). walls — קירות אנכיים (עיגול הדמות נדחף מהם). ceils — תקרות (רק למצלמה).
// מי ששואל: player/index.js (קרקע, התנגשות וקרן המצלמה). מחוץ לתחום של מקום — שום עבודה (בדיקת תחום אחת לכל מקום).
// קופסת התנגשות של העיר (city.addCollider) ששייכת למקום כזה מקבלת מזהה "vol:<id>": רכבים נעצרים בה, והולך הרגל מדלג עליה.
const CELL = 8;
const STEP_UP = 0.62;
const list = [];

const inPoly = (x, z, P) => {
  let c = false;
  for (let i = 0, n = P.length, j = n - 1; i < n; j = i++) {
    const zi = P[i][1], zj = P[j][1];
    if (zi > z !== zj > z && x < ((P[j][0] - P[i][0]) * (z - zi)) / (zj - zi) + P[i][0]) c = !c;
  }
  return c;
};
const hAt = (s, x, z) => s.c + s.gx * x + s.gz * z;

// frame: { x, z, ax, az } — ראשית, וכיוון הציר המקומי a (b = סיבוב של a ב-90° עם כיוון השעון במבט מלמעלה)
export function createVolume(id, frame, opts = {}) {
  const { x: ox, z: oz, ax, az } = frame, bx = -az, bz = ax;
  const W = (a, b) => [ox + ax * a + bx * b, oz + az * a + bz * b];
  const L = (x, z) => [(x - ox) * ax + (z - oz) * az, (x - ox) * bx + (z - oz) * bz];
  const v = { id, W, L, minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, floors: [], solids: [], voids: [], walls: [], ceils: [], grid: new Map(), enterY: opts.enterY, top: opts.top };
  const put = (kind, o, pts, pad) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    o.x0 = x0; o.x1 = x1; o.z0 = z0; o.z1 = z1;
    v[kind].push(o);
    v.minX = Math.min(v.minX, x0 - pad); v.maxX = Math.max(v.maxX, x1 + pad); v.minZ = Math.min(v.minZ, z0 - pad); v.maxZ = Math.max(v.maxZ, z1 + pad);
    for (let i = Math.floor((x0 - pad) / CELL); i <= Math.floor((x1 + pad) / CELL); i++) for (let j = Math.floor((z0 - pad) / CELL); j <= Math.floor((z1 + pad) / CELL); j++) {
      const k = i * 100000 + j;
      let c = v.grid.get(k);
      if (!c) v.grid.set(k, (c = { floors: [], solids: [], voids: [], walls: [], ceils: [] }));
      c[kind].push(o);
    }
    return o;
  };
  // h: מספר, או [h0, ga, gb] — הגובה בראשית המקומית ושיפוע למטר לאורך a ו-b
  const plane = (poly, h) => {
    const P = poly.map((p) => W(p[0], p[1]));
    const [h0, ga, gb] = Array.isArray(h) ? h : [h, 0, 0];
    const gx = ga * ax + gb * bx, gz = ga * az + gb * bz;
    return { P, gx, gz, c: h0 - gx * ox - gz * oz };
  };
  const rect = (a0, b0, a1, b1) => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
  Object.assign(v, {
    rect,
    floor(poly, h) { const o = plane(poly, h); return put('floors', o, o.P, 0.1); },
    // רמפה/גרם מדרגות: מ-(a0,b0) בגובה h0 ל-(a1,b1) בגובה h1, חצי רוחב w
    ramp(a0, b0, h0, a1, b1, h1, w) {
      const da = a1 - a0, db = b1 - b0, l2 = da * da + db * db || 1e-9, l = Math.sqrt(l2), na = (-db / l) * w, nb = (da / l) * w, s = (h1 - h0) / l2;
      const o = plane([[a0 + na, b0 + nb], [a1 + na, b1 + nb], [a1 - na, b1 - nb], [a0 - na, b0 - nb]], [h0 - s * (da * a0 + db * b0), s * da, s * db]);
      return put('floors', o, o.P, 0.1);
    },
    solid(poly, h) { const o = plane(poly, h); return put('solids', o, o.P, 0.1); },
    hollow(poly, y0, y1) { const P = poly.map((p) => W(p[0], p[1])); return put('voids', { P, y0, y1 }, P, 0.1); },
    ceil(poly, h) { const o = plane(poly, h); return put('ceils', o, o.P, 0.1); },
    // קיר: ya/yb — התחתית בשני הקצוות (שיפוע), h — הגובה, t — חצי עובי
    wall(a0, b0, a1, b1, y0, h, t = 0.15, y0b = y0, cam = true) {
      const p = W(a0, b0), q = W(a1, b1);
      return put('walls', { ax: p[0], az: p[1], bx: q[0], bz: q[1], ya: y0, yb: y0b, h, t, cam }, [p, q], t + 0.6);
    },
    ring(poly, y0, h, t = 0.15, skip = null) { for (let i = 0; i < poly.length; i++) { if (skip && skip.includes(i)) continue; const p = poly[i], q = poly[(i + 1) % poly.length]; v.wall(p[0], p[1], q[0], q[1], y0, h, t); } },
  });
  return v;
}

// field — מקום שמביא מפת הליכה משלו במקום מצולעים (בית השכן, home/n7/field7.js): { id, minX, maxX, minZ, maxZ, field: { floor(x, z, y, base), move(x0, z0, x, z, y, r, out), ray(o, d, far) } }
export function addVolume(v) { const i = list.findIndex((o) => o.id === v.id); if (i >= 0) list[i] = v; else list.push(v); return v; }
export function removeVolume(id) { const i = list.findIndex((o) => o.id === id); if (i >= 0) list.splice(i, 1); }
export const volumes = () => list;
export function volumeAt(x, z, m = 0) {
  for (let i = 0; i < list.length; i++) { const v = list[i]; if (x >= v.minX - m && x <= v.maxX + m && z >= v.minZ - m && z <= v.maxZ + m) return v; }
  return null;
}
const cellOf = (v, x, z) => v.grid.get(Math.floor(x / CELL) * 100000 + Math.floor(z / CELL));
const hollowAt = (c, x, z, y) => { for (const h of c.voids) if (y >= h.y0 - 0.8 && y <= h.y1 && inPoly(x, z, h.P)) return h; return null; };

// הרצפה בנקודה למי שנמצא בגובה y (בלי y — גובה הכניסה של המקום, או הכי גבוה). base — הקרקע הרגילה
export function volumeFloor(x, z, y, base) {
  const v = volumeAt(x, z);
  if (!v) return base;
  if (v.field) return v.field.floor(x, z, y, base);
  const c = cellOf(v, x, z);
  if (!c) return base;
  if (y == null) y = v.enterY != null ? v.enterY : Infinity;
  const lim = y + STEP_UP;
  let best = base;
  for (const f of c.floors) { const h = hAt(f, x, z); if (h <= lim && h > best && inPoly(x, z, f.P)) best = h; }
  if (c.solids.length && !hollowAt(c, x, z, y)) for (const s of c.solids) { if (s.walk === false) continue; const h = hAt(s, x, z); if (h <= lim && h > best && inPoly(x, z, s.P)) best = h; }
  return best;
}
// גוף מלא חוסם את הנקודה למי שבגובה y?
function blocked(v, x, z, y) {
  const c = cellOf(v, x, z);
  if (!c || !c.solids.length) return false;
  let hit = false;
  for (const s of c.solids) if (hAt(s, x, z) > y + STEP_UP && inPoly(x, z, s.P)) { hit = true; break; }
  if (!hit || hollowAt(c, x, z, y)) return false;
  // רצפה מוכרזת על פני הגוף (שביל, מרפסת חצובה) פותחת אותו
  for (const f of c.floors) { const h = hAt(f, x, z); if (h <= y + STEP_UP && h > y - 1.2 && inPoly(x, z, f.P)) return false; }
  return true;
}
const _q = { x: 0, z: 0 };
// תנועה של עיגול ברדיוס r מ-(x0,z0) אל (x,z) בגובה y → המקום המותר (אובייקט משותף)
export function volumeMove(x0, z0, x, z, y, r) {
  _q.x = x; _q.z = z;
  const v = volumeAt(x, z, 1);
  if (!v) return _q;
  if (v.field) { v.field.move(x0, z0, x, z, y, r, _q); return _q; }
  if (blocked(v, x, z, y) && !blocked(v, x0, z0, y)) {
    if (!blocked(v, x, z0, y)) _q.z = z0; else if (!blocked(v, x0, z, y)) _q.x = x0; else { _q.x = x0; _q.z = z0; }
  }
  for (let pass = 0; pass < 2; pass++) {
    const c = cellOf(v, _q.x, _q.z);
    if (!c) return _q;
    let moved = false;
    for (const w of c.walls) {
      const dx = w.bx - w.ax, dz = w.bz - w.az, l2 = dx * dx + dz * dz || 1e-9;
      const t = Math.max(0, Math.min(1, ((_q.x - w.ax) * dx + (_q.z - w.az) * dz) / l2));
      const base = w.ya + (w.yb - w.ya) * t;
      if (y > base + w.h - 0.05 || y + 1.75 < base) continue;
      const px = _q.x - w.ax - dx * t, pz = _q.z - w.az - dz * t, d = Math.hypot(px, pz), R = r + w.t;
      if (d >= R) continue;
      moved = true;
      if (d > 1e-5) { const k = (R - d) / d; _q.x += px * k; _q.z += pz * k; } else {
        // בדיוק על הקו — חוזרים לצד שממנו באו
        const l = Math.sqrt(l2), s = (x0 - w.ax) * -dz + (z0 - w.az) * dx >= 0 ? 1 : -1;
        _q.x += (-dz / l) * R * s; _q.z += (dx / l) * R * s;
      }
    }
    if (!moved) break;
  }
  return _q;
}
// קרן המצלמה: המרחק עד קיר / רצפה / תקרה / דופן של גוף מלא, או Infinity. o, d — {x,y,z}, d מנורמל; עד far (קצר — המצלמה)
const seen = new Set();
export function volumeRay(o, d, far) {
  const ex = o.x + d.x * far, ez = o.z + d.z * far;
  let v = volumeAt(o.x, o.z, 1) || volumeAt(ex, ez, 1);
  if (!v) return Infinity;
  if (v.field) return v.field.ray(o, d, far);
  let best = Infinity;
  seen.clear();
  const i0 = Math.floor(Math.min(o.x, ex) / CELL), i1 = Math.floor(Math.max(o.x, ex) / CELL), j0 = Math.floor(Math.min(o.z, ez) / CELL), j1 = Math.floor(Math.max(o.z, ez) / CELL);
  if ((i1 - i0 + 1) * (j1 - j0 + 1) > 64) return Infinity;
  const seg = (ax, az, bx, bz) => { // מרחק לאורך הקרן עד הקטע (בתוכנית), או -1
    const sx = bx - ax, sz = bz - az, den = d.x * sz - d.z * sx;
    if (Math.abs(den) < 1e-9) return -1;
    const t = ((ax - o.x) * sz - (az - o.z) * sx) / den, u = ((ax - o.x) * d.z - (az - o.z) * d.x) / den;
    _u = u;
    return u >= 0 && u <= 1 && t > 0.01 ? t : -1;
  };
  const flat = (f) => {
    const den = d.y - f.gx * d.x - f.gz * d.z;
    if (Math.abs(den) < 1e-6) return;
    const t = (hAt(f, o.x, o.z) - o.y) / den;
    if (t > 0.01 && t < best && t <= far && inPoly(o.x + d.x * t, o.z + d.z * t, f.P)) best = t;
  };
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const c = v.grid.get(i * 100000 + j);
    if (!c) continue;
    for (const w of c.walls) {
      if (!w.cam || seen.has(w)) continue; seen.add(w);
      const t = seg(w.ax, w.az, w.bx, w.bz);
      if (t < 0 || t > far || t >= best) continue;
      const y = o.y + d.y * t, b = w.ya + (w.yb - w.ya) * _u;
      if (y >= b && y <= b + w.h) best = Math.max(0.01, t - w.t);
    }
    for (const f of c.floors) { if (seen.has(f)) continue; seen.add(f); flat(f); }
    for (const f of c.ceils) { if (seen.has(f)) continue; seen.add(f); flat(f); }
    for (const s of c.solids) {
      if (s.cam === false || seen.has(s)) continue; seen.add(s);
      if (hollowAt(c, o.x, o.z, o.y)) continue;
      flat(s);
      for (let k = 0, n = s.P.length; k < n; k++) {
        const a = s.P[k], b = s.P[(k + 1) % n], t = seg(a[0], a[1], b[0], b[1]);
        if (t < 0 || t > far || t >= best) continue;
        if (o.y + d.y * t < hAt(s, o.x + d.x * t, o.z + d.z * t)) best = t;
      }
    }
  }
  return best;
}
let _u = 0;
