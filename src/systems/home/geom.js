// הבית של יוסף — בונה גיאומטריה ממוזגת: כל החלקים של שכבה (חוץ / פנים / זכוכית) נאספים למערך אחד
// עם צבע לקודקוד, "סוג חומר" (aKind — אבן, טיח, עץ, אריחים…) ואור אפוי (aBake). רשת אחת = קריאת ציור אחת.
// יחידות: מטרים, במערכת הצירים של three (X מזרחה, Y למעלה, Z דרומה) — במרחב המקומי של הבית.
import * as THREE from 'three';

// סוגי החומר — חייבים להתאים ל-material.js
export const K = {
  plain: 0, stone: 1, plaster: 2, wood: 3, tile: 4, paving: 5, grass: 6, fabric: 7, metal: 8,
  glass: 9, roof: 10, soil: 11, lamp: 12, lacquer: 13, marble: 14, leaf: 15, asphalt: 16,
};

const tmpV = new THREE.Vector3();
const tmpN = new THREE.Vector3();
const nMat = new THREE.Matrix3();

export function createBuilder() {
  const pos = [], nor = [], col = [], kind = [], bake = [];
  const stack = [new THREE.Matrix4()];
  let M = stack[0];
  let tris = 0;
  const color = new THREE.Color();

  function setColor(c) {
    if (c instanceof THREE.Color) color.copy(c);
    else color.set(c); // hex → sRGB → לינארי (ColorManagement)
    return color;
  }

  // קודקוד אחד במרחב המקומי של המטריצה הנוכחית
  function vert(x, y, z, nx, ny, nz, c, k, b) {
    tmpV.set(x, y, z).applyMatrix4(M);
    tmpN.set(nx, ny, nz).applyMatrix3(nMat).normalize();
    pos.push(tmpV.x, tmpV.y, tmpV.z);
    nor.push(tmpN.x, tmpN.y, tmpN.z);
    col.push(c.r, c.g, c.b);
    kind.push(k);
    bake.push(b);
  }
  function refreshN() { nMat.getNormalMatrix(M); }
  refreshN();

  // מרובע: 4 נקודות [x,y,z] בסדר נגד כיוון השעון כשמסתכלים מהצד של הנורמל
  function quad(p0, p1, p2, p3, n, c, k, b = 0) {
    const cc = setColor(c);
    for (const p of [p0, p1, p2, p0, p2, p3]) vert(p[0], p[1], p[2], n[0], n[1], n[2], cc, k, b);
    tris += 2;
  }

  // קופסה: מרכז (x,y,z), מידות w (X) h (Y) d (Z), סיבוב ry סביב Y. faces — אילו פאות (ברירת מחדל: כולן)
  // skip: אובייקט {top, bottom, px, nx, pz, nz} — פאות שלא צריך (חוסך משולשים)
  function box(w, h, d, x, y, z, c, k = K.plain, ry = 0, skip = null, b = 0) {
    if (w <= 0.0005 || h <= 0.0005 || d <= 0.0005) return;
    push();
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
    M.multiply(m); refreshN();
    const X = w / 2, Y = h / 2, Z = d / 2;
    if (!skip || !skip.px) quad([X, -Y, Z], [X, -Y, -Z], [X, Y, -Z], [X, Y, Z], [1, 0, 0], c, k, b);
    if (!skip || !skip.nx) quad([-X, -Y, -Z], [-X, -Y, Z], [-X, Y, Z], [-X, Y, -Z], [-1, 0, 0], c, k, b);
    if (!skip || !skip.top) quad([-X, Y, Z], [X, Y, Z], [X, Y, -Z], [-X, Y, -Z], [0, 1, 0], c, k, b);
    if (!skip || !skip.bottom) quad([-X, -Y, -Z], [X, -Y, -Z], [X, -Y, Z], [-X, -Y, Z], [0, -1, 0], c, k, b);
    if (!skip || !skip.pz) quad([-X, -Y, Z], [X, -Y, Z], [X, Y, Z], [-X, Y, Z], [0, 0, 1], c, k, b);
    if (!skip || !skip.nz) quad([X, -Y, -Z], [-X, -Y, -Z], [-X, Y, -Z], [X, Y, -Z], [0, 0, -1], c, k, b);
    pop();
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
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
    g.setAttribute('aBake', new THREE.Float32BufferAttribute(bake, 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }

  // גישה ישירה למערך האור האפוי (interior.js מחשב אותו אחרי הבנייה)
  return {
    quad, box, segBox, cyl, flat, prism, rod, push, pop, at, build,
    get tris() { return tris; },
    get count() { return pos.length / 3; },
    arrays: { pos, nor, col, kind, bake },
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
