// הבית של יוסף — בונה גיאומטריה ממוזגת: כל החלקים של שכבה (חוץ / פנים / זכוכית) נאספים למערך אחד
// עם צבע לקודקוד, "סוג חומר" (aKind — אבן, טיח, עץ, אריחים…) ואור אפוי (aBake). רשת אחת = קריאת ציור אחת.
// יחידות: מטרים, במערכת הצירים של three (X מזרחה, Y למעלה, Z דרומה) — במרחב המקומי של הבית.
import * as THREE from 'three';

// סוגי החומר — חייבים להתאים ל-material.js
export const K = {
  plain: 0, stone: 1, plaster: 2, wood: 3, tile: 4, paving: 5, grass: 6, fabric: 7, metal: 8,
  glass: 9, roof: 10, soil: 11, lamp: 12, lacquer: 13, marble: 14, leaf: 15, asphalt: 16,
};

export const EYE = 1.62; // גובה העיניים של ההולך בפנים

const tmpV = new THREE.Vector3();
const tmpN = new THREE.Vector3();
const nMat = new THREE.Matrix3();

// צבע → לינארי, במטמון (אלפי קופסאות חולקות כמה עשרות צבעים)
const LIN = new Map(), tmpC = new THREE.Color();
function linOf(c) {
  if (c instanceof THREE.Color) return { r: c.r, g: c.g, b: c.b };
  let v = LIN.get(c);
  if (!v) { tmpC.set(c); v = { r: tmpC.r, g: tmpC.g, b: tmpC.b }; if (LIN.size < 4096) LIN.set(c, v); } // hex → sRGB → לינארי (ColorManagement)
  return v;
}

// המערכים — מאגרי Float32 שגדלים (r4-stall-doors: פי ~3 מהר ממערכים רגילים, ובלי העתקה כפולה לזיכרון בסוף).
export function createBuilder() {
  let cap = 4096, n = 0; // קודקודים
  let pos = new Float32Array(cap * 3), nor = new Float32Array(cap * 3), col = new Float32Array(cap * 3), kind = new Float32Array(cap), bake = new Float32Array(cap);
  const stack = [new THREE.Matrix4()];
  let M = stack[0];
  let tris = 0;
  let ident = true; // המטריצה הנוכחית — יחידה (רוב הקופסאות): בלי הכפלות
  let lastC = { r: 1, g: 1, b: 1 };
  // צבע חסר (undefined) — הצבע הקודם, כמו שהיה תמיד (‏Color.set מתעלם ממנו)
  const setColor = (c) => (c == null ? lastC : (lastC = linOf(c)));

  function grow(need) {
    while (cap < need) cap *= 2;
    const g = (a, k) => { const b = new Float32Array(cap * k); b.set(a); return b; };
    pos = g(pos, 3); nor = g(nor, 3); col = g(col, 3); kind = g(kind, 1); bake = g(bake, 1);
  }
  // קודקוד במרחב הסופי (אחרי המטריצה)
  function put(x, y, z, nx, ny, nz, c, k, b) {
    if (n >= cap) grow(n + 1);
    const i = n * 3;
    pos[i] = x; pos[i + 1] = y; pos[i + 2] = z;
    nor[i] = nx; nor[i + 1] = ny; nor[i + 2] = nz;
    col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b;
    kind[n] = k; bake[n] = b; n++;
  }
  // קודקוד אחד במרחב המקומי של המטריצה הנוכחית
  function vert(x, y, z, nx, ny, nz, c, k, b) {
    tmpN.set(nx, ny, nz);
    if (ident) { tmpN.normalize(); put(x, y, z, tmpN.x, tmpN.y, tmpN.z, c, k, b); return; }
    tmpV.set(x, y, z).applyMatrix4(M);
    tmpN.applyMatrix3(nMat).normalize();
    put(tmpV.x, tmpV.y, tmpV.z, tmpN.x, tmpN.y, tmpN.z, c, k, b);
  }
  const ID = new THREE.Matrix4();
  function refreshN() { ident = M.equals(ID); if (!ident) nMat.getNormalMatrix(M); }

  // מרובע: 4 נקודות [x,y,z] בסדר נגד כיוון השעון כשמסתכלים מהצד של הנורמל
  const Q = new Float64Array(12);
  function quad(p0, p1, p2, p3, nn, c, k, b = 0) {
    const cc = setColor(c);
    tmpN.set(nn[0], nn[1], nn[2]);
    if (!ident) tmpN.applyMatrix3(nMat);
    tmpN.normalize();
    const P = [p0, p1, p2, p3];
    for (let i = 0; i < 4; i++) {
      const p = P[i];
      if (ident) { Q[i * 3] = p[0]; Q[i * 3 + 1] = p[1]; Q[i * 3 + 2] = p[2]; } else { tmpV.set(p[0], p[1], p[2]).applyMatrix4(M); Q[i * 3] = tmpV.x; Q[i * 3 + 1] = tmpV.y; Q[i * 3 + 2] = tmpV.z; }
    }
    emit4(tmpN.x, tmpN.y, tmpN.z, cc, k, b);
  }
  // שני המשולשים של Q (‎0,1,2 · 0,2,3)
  function emit4(nx, ny, nz, c, k, b) {
    if (n + 6 > cap) grow(n + 6);
    for (let t = 0; t < 6; t++) {
      const q = (t < 3 ? t : t === 3 ? 0 : t - 2) * 3, i = n * 3;
      pos[i] = Q[q]; pos[i + 1] = Q[q + 1]; pos[i + 2] = Q[q + 2];
      nor[i] = nx; nor[i + 1] = ny; nor[i + 2] = nz;
      col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b;
      kind[n] = k; bake[n] = b; n++;
    }
    tris += 2;
  }

  // קופסה: מרכז (x,y,z), מידות w (X) h (Y) d (Z), סיבוב ry סביב Y. faces — אילו פאות (ברירת מחדל: כולן)
  // skip: אובייקט {top, bottom, px, nx, pz, nz} — פאות שלא צריך (חוסך משולשים)
  const C8 = new Float64Array(24); // 8 הפינות: ביט 0 — ‎+x, ביט 1 — ‎+y, ביט 2 — ‎+z
  const face = (a, b2, c2, d2) => { for (let j = 0; j < 3; j++) { Q[j] = C8[a * 3 + j]; Q[3 + j] = C8[b2 * 3 + j]; Q[6 + j] = C8[c2 * 3 + j]; Q[9 + j] = C8[d2 * 3 + j]; } };
  function box(w, h, d, x, y, z, c, k = K.plain, ry = 0, skip = null, b = 0) {
    if (w <= 0.0005 || h <= 0.0005 || d <= 0.0005) return;
    const X = w / 2, Y = h / 2, Z = d / 2, cc = setColor(c), id = ident;
    const co = Math.cos(ry), si = Math.sin(ry);
    for (let v = 0; v < 8; v++) {
      const lx = v & 1 ? X : -X, ly = v & 2 ? Y : -Y, lz = v & 4 ? Z : -Z;
      let px = ry ? lx * co + lz * si + x : lx + x, py = ly + y, pz = ry ? -lx * si + lz * co + z : lz + z;
      if (!id) { tmpV.set(px, py, pz).applyMatrix4(M); px = tmpV.x; py = tmpV.y; pz = tmpV.z; }
      C8[v * 3] = px; C8[v * 3 + 1] = py; C8[v * 3 + 2] = pz;
    }
    // נורמל מקומי (nx, 0, nz) או (0, ny, 0) → סופי
    const go = (nx, ny, nz) => {
      tmpN.set(ry ? nx * co + nz * si : nx, ny, ry ? -nx * si + nz * co : nz);
      if (!id) tmpN.applyMatrix3(nMat);
      if (!id || ry) tmpN.normalize();
      emit4(tmpN.x, tmpN.y, tmpN.z, cc, k, b);
    };
    if (!skip || !skip.px) { face(5, 1, 3, 7); go(1, 0, 0); }
    if (!skip || !skip.nx) { face(0, 4, 6, 2); go(-1, 0, 0); }
    if (!skip || !skip.top) { face(6, 7, 3, 2); go(0, 1, 0); }
    if (!skip || !skip.bottom) { face(0, 1, 5, 4); go(0, -1, 0); }
    if (!skip || !skip.pz) { face(4, 5, 7, 6); go(0, 0, 1); }
    if (!skip || !skip.nz) { face(1, 0, 2, 3); go(0, 0, -1); }
  }

  // קופסה לפי קטע על הרצפה: מ-(ax,az) ל-(bx,bz), עובי t, מגובה y0 עד y1
  function segBox(ax, az, bx, bz, y0, y1, t, c, k, skip = null, b = 0) {
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    if (L < 0.001) return;
    box(L, y1 - y0, t, (ax + bx) / 2, (y0 + y1) / 2, (az + bz) / 2, c, k, Math.atan2(-dz, dx), skip, b);
  }

  // גליל אנכי (או מסובב דרך push/rotate)
  function cyl(r, h, x, y, z, c, k = K.plain, seg = 10, caps = true, r2 = r, b = 0) {
    const cc = setColor(c);
    push(); M.multiply(new THREE.Matrix4().makeTranslation(x, y, z)); refreshN();
    const y0 = -h / 2, y1 = h / 2;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const sl = (r - r2) / h;
      const p = [[c0 * r, y0, s0 * r], [c1 * r, y0, s1 * r], [c1 * r2, y1, s1 * r2], [c0 * r2, y1, s0 * r2]];
      const n0 = [c0, sl, s0], n1 = [c1, sl, s1];
      // צד (נורמל לכל קודקוד — עיגול חלק)
      for (const [pp, nn] of [[p[0], n0], [p[2], n1], [p[1], n1], [p[0], n0], [p[3], n0], [p[2], n1]]) vert(pp[0], pp[1], pp[2], nn[0], nn[1], nn[2], cc, k, b);
      tris += 2;
      if (caps) {
        vert(0, y1, 0, 0, 1, 0, cc, k, b); vert(p[2][0], y1, p[2][2], 0, 1, 0, cc, k, b); vert(p[3][0], y1, p[3][2], 0, 1, 0, cc, k, b);
        if (r > 0.001) { vert(0, y0, 0, 0, -1, 0, cc, k, b); vert(p[0][0], y0, p[0][2], 0, -1, 0, cc, k, b); vert(p[1][0], y0, p[1][2], 0, -1, 0, cc, k, b); }
        tris += 2;
      }
    }
    pop();
  }

  // מצולע אופקי (נקודות [x,z]) בגובה y; up=true — פונה למעלה. holes — מערך מצולעים
  // grid>0 — חלוקה לרשת (לאור אפוי חלק)
  function flat(poly, y, c, k, up = true, holes = [], b = 0, grid = 0) {
    if (poly.length < 3) return;
    const cc = setColor(c);
    const contour = poly.map((p) => new THREE.Vector2(p[0], p[1]));
    const hs = holes.map((h) => h.map((p) => new THREE.Vector2(p[0], p[1])));
    const faces = THREE.ShapeUtils.triangulateShape(contour, hs);
    const all = contour.concat(...hs);
    const ny = up ? 1 : -1;
    for (const f of faces) {
      let [a, bb, cI] = f;
      // כיוון: למעלה = נגד השעון במבט מלמעלה ב-(x, z) → בסדר (a, c, b) כש-z הוא "למטה" במסך
      const A = all[a], B = all[bb], C = all[cI];
      const cross = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x);
      const order = (cross < 0) === up ? [A, B, C] : [A, C, B];
      if (grid > 0) subTri(order, y, ny, cc, k, b, grid);
      else { for (const p of order) vert(p.x, y, p.y, 0, ny, 0, cc, k, b); tris++; }
    }
  }
  // חלוקת משולש לאור חלק (רקורסיבי לפי אורך הצלע)
  function subTri(t, y, ny, cc, k, b, g) {
    const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
    const [A, B, C] = t;
    const ab = d(A, B), bc = d(B, C), ca = d(C, A);
    const mx = Math.max(ab, bc, ca);
    if (mx <= g) { for (const p of t) vert(p.x, y, p.y, 0, ny, 0, cc, k, b); tris++; return; }
    const mid = (p, q) => new THREE.Vector2((p.x + q.x) / 2, (p.y + q.y) / 2);
    if (mx === ab) { const m = mid(A, B); subTri([A, m, C], y, ny, cc, k, b, g); subTri([m, B, C], y, ny, cc, k, b, g); }
    else if (mx === bc) { const m = mid(B, C); subTri([A, B, m], y, ny, cc, k, b, g); subTri([A, m, C], y, ny, cc, k, b, g); }
    else { const m = mid(C, A); subTri([A, B, m], y, ny, cc, k, b, g); subTri([m, B, C], y, ny, cc, k, b, g); }
  }

  // מנסרה: מצולע [x,z] מ-y0 עד y1, עם דפנות. sides=false — רק מכסים
  function prism(poly, y0, y1, c, k, sides = true, bottom = false, b = 0) {
    flat(poly, y1, c, k, true, [], b);
    if (bottom) flat(poly, y0, c, k, false, [], b);
    if (!sides) return;
    // כיוון המצולע — כדי שהדפנות יפנו החוצה
    let area = 0;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) area += (poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1]);
    const s = area > 0 ? 1 : -1; // area>0 = נגד השעון ב-(x,z)
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz);
      if (L < 1e-4) continue;
      const nx = (-dz / L) * -s, nz = (dx / L) * -s;
      if (s > 0) quad([q[0], y0, q[1]], [p[0], y0, p[1]], [p[0], y1, p[1]], [q[0], y1, q[1]], [nx, 0, nz], c, k, b);
      else quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], [nx, 0, nz], c, k, b);
    }
  }

  // מוט בין שתי נקודות (מעקים, מסגרות)
  function rod(a, b2, r, c, k = K.metal, seg = 6, caps = false) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b2);
    const dir = B.clone().sub(A); const L = dir.length();
    if (L < 1e-4) return;
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    push();
    M.multiply(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1))); refreshN();
    cyl(r, L, 0, 0, 0, c, k, seg, caps);
    pop();
  }

  function push(m) { const n = M.clone(); if (m) n.multiply(m); stack.push(n); M = n; refreshN(); }
  function pop() { stack.pop(); M = stack[stack.length - 1]; refreshN(); }
  // מעבר למערכת מקומית: מיקום + סיבוב (לרהיטים)
  function at(x, y, z, ry = 0, sx = 1) {
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
    if (sx !== 1) m.multiply(new THREE.Matrix4().makeScale(sx, 1, 1));
    push(m);
  }

  function build() {
    const g = new THREE.BufferGeometry();
    // העתק מדויק בגודל (המאגר גדול מהצורך) — הזיכרון הפנוי משתחרר עם הבונה
    g.setAttribute('position', new THREE.BufferAttribute(pos.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor.slice(0, n * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(col.slice(0, n * 3), 3));
    g.setAttribute('aKind', new THREE.BufferAttribute(kind.slice(0, n), 1));
    g.setAttribute('aBake', new THREE.BufferAttribute(bake.slice(0, n), 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }

  // גישה ישירה למערך האור האפוי
  return {
    quad, box, segBox, cyl, flat, prism, rod, push, pop, at, build,
    get tris() { return tris; },
    get count() { return n; },
    // חלון על המאגרים (כתיבה ל-bake נכנסת ל-build). לקרוא אחרי שכל הגאומטריה נוספה
    get arrays() { return { pos: pos.subarray(0, n * 3), nor: nor.subarray(0, n * 3), col: col.subarray(0, n * 3), kind: kind.subarray(0, n), bake: bake.subarray(0, n) }; },
  };
}

// נקודה בתוך מצולע ([x,y] / [x,z])
export function pointIn(x, y, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
