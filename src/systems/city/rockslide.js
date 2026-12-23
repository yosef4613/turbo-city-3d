// מפולת הסלעים בדרך לראש הגבעה, ורמפת העפר באתר הבנייה לידה (פרק 3, CH3-L-01): מ-m12 בשלב s3 ("הדרך חסומה, סלעים
// נפלו") ועד סוף m14 (הקפיצה מעל הסלעים). מחוץ לחלון — לא קיימת (לא נראית, בלי התנגשות, בלי רמפה).
//   · הסלעים: רשת אחת (קריאת ציור אחת + צל), אבנים במשולשים שטוחים בצבע קודקוד; קופסאות התנגשות ל-vehicles (רשת המעקות —
//     'rail', עם y0/y1) ולהולך רגל (collidersNear הרגיל)
//   · הרמפה: באותה רשת. פיזית — "סיפון" ב-heightOnRoad (כמו גשר): הגלגלים עולים בשיפוע ונזרקים בקצה; מעבר לקצה —
//     קטע "המשך" מתחת לקרקע, כדי שהסיפון לא יתפשט כמישור. לא נחשפת כ-city.ramps(): missions/jump.js היה עובר אז
//     ל"טיסה אמיתית בלבד" גם בקפיצות הצד, שאין להן רמפות בעיר
// המיקומים — SPEC (הכביש: קשת 295, מערבה מהצומת (3556,724) לכיוון (3266,617); כל הגישה לראש עוברת בה).
import * as THREE from 'three';

export const SPEC = {
  // ערימת הסלעים: מרכז, כיוון הכביש (רדיאנים, ב-xz: 0 = ‎+x), אורך לאורך הכביש ורוחב לרוחבו
  // (r3) ערימה קצרה צמוד אחרי קצה הרמפה (3418): בגרר/טנדר מגיעים ל-60–75 קמ"ש בעלייה ועפים ~15 מ' — הערימה הישנה (22 מ', 20 מ' אחרי הקצה) לא הייתה עבירה
  rocks: { x: 3409, z: 667.5, dir: Math.PI, len: 8.5, wid: 22, n: 26, seed: 7 },
  // הרמפה: התחלה (על הקרקע), כיוון הנסיעה, אורך, גובה הקצה, רוחב. 12° ≈ ‎atan(2.1/10)
  ramp: { x: 3428, z: 668.5, dir: Math.PI + 0.06, len: 10, rise: 2.1, wid: 5 },
};

/**
 * @param env { root, H(x,z), addBox(b), removeBox(b), addDeck(seg), removeDeck(seg) }
 * @returns { group, set(on), on() , snapshot() }
 */
export function createRockslide(env, spec = SPEC) {
  const group = new THREE.Group();
  group.name = 'city-rockslide';
  group.visible = false;
  env.root.add(group);

  // ---------- הגיאומטריה (פעם אחת) ----------
  const pos = [], col = [];
  const tri = (a, b, c, k) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) col.push(k[0], k[1], k[2]); };
  const quad = (a, b, c, d, k) => { tri(a, b, c, k); tri(a, c, d, k); };
  let s = spec.rocks.seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  // אבן: כדור משולשים (80 פאות) מעוך ומחוספס, עם שתי "שבירות" שטוחות — פאות בגוונים של אבן גיר, בהירות למעלה וכהות למטה
  const sph = new THREE.IcosahedronGeometry(1, 1).attributes.position, V = [], F = [];
  { const ids = new Map(); for (let i = 0; i < sph.count; i++) { const p = [sph.getX(i), sph.getY(i), sph.getZ(i)], q = p.map((c) => Math.round(c * 1e3)).join(); if (!ids.has(q)) { ids.set(q, V.length); V.push(p); } F.push(ids.get(q)); } }
  const rock = (x, y, z, rx, ry, rz) => {
    const yaw = rnd() * 6.283, tilt = (rnd() - 0.5) * 0.7, c = Math.cos(yaw), n = Math.sin(yaw), ct = Math.cos(tilt), nt = Math.sin(tilt);
    const cuts = [0, 1].map(() => { const a = rnd() * 6.283, e = rnd() * 0.9; return [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e), 0.62 + rnd() * 0.2]; });
    const pts = V.map((p) => {
      const j = 0.86 + rnd() * 0.24;
      let [a, b, d] = [p[0] * j, p[1] * j, p[2] * j];
      for (const k of cuts) { const o = a * k[0] + b * k[1] + d * k[2] - k[3]; if (o > 0) { a -= k[0] * o; b -= k[1] * o; d -= k[2] * o; } }
      a *= rx; b *= ry; d *= rz;
      const b2 = b * ct - a * nt, a2 = a * ct + b * nt;
      return [x + a2 * c - d * n, y + b2, z + a2 * n + d * c];
    });
    const shade = 0.2 + rnd() * 0.12, warm = 0.03 + rnd() * 0.05;
    for (let i = 0; i < F.length; i += 3) {
      const A = pts[F[i]], B = pts[F[i + 1]], C = pts[F[i + 2]], top = ((A[1] + B[1] + C[1]) / 3 - y) / ry; // ‎-1..1
      const g = shade * (0.86 + top * 0.3 + rnd() * 0.2);
      tri(A, B, C, [g + warm, g + warm * 0.55, g - 0.02]);
    }
  };
  const R = spec.rocks, cu = Math.cos(R.dir), su = Math.sin(R.dir), cv = -su, sv = cu;
  for (let i = 0; i < R.n; i++) {
    const a = (rnd() - 0.5) * R.len, b = (rnd() - 0.5) * R.wid;
    const x = R.x + cu * a + cv * b, z = R.z + su * a + sv * b;
    // הגדולים במרכז הכביש (אין מעבר), קטנים בשוליים
    const edge = Math.abs(b) / (R.wid / 2);
    const r = (0.9 + rnd() * 1.4) * (1.15 - 0.45 * edge);
    const g = env.H(x, z);
    const h = r * (0.75 + rnd() * 0.4);
    rock(x, g + h * 0.28, z, r * (0.8 + rnd() * 0.25), h * 0.5, r * (0.7 + rnd() * 0.3));
  }
  // שברים קטנים סביב הערימה — שהמפולת תיראה כמו מפולת ולא כמו אבנים שהונחו
  for (let i = 0; i < 26; i++) {
    const a = (rnd() - 0.5) * (R.len + 5), b = (rnd() - 0.5) * R.wid, x = R.x + cu * a + cv * b, z = R.z + su * a + sv * b, r = 0.16 + rnd() * 0.28;
    rock(x, env.H(x, z) + r * 0.3, z, r, r * 0.7, r * 0.9);
  }
  // הרמפה: משטח משופע, שני צדדים וחזית בקצה (עפר)
  const P = spec.ramp, cr = Math.cos(P.dir), sr = Math.sin(P.dir), nx = -sr, nz = cr, hw = P.wid / 2;
  const g0 = env.H(P.x, P.z);
  const ex = P.x + cr * P.len, ez = P.z + sr * P.len, g1 = env.H(ex, ez);
  const y0 = g0 + 0.02, y1 = g1 + P.rise;
  const A = [P.x + nx * hw, y0, P.z + nz * hw], B = [P.x - nx * hw, y0, P.z - nz * hw];
  const C = [ex - nx * hw, y1, ez - nz * hw], D = [ex + nx * hw, y1, ez + nz * hw];
  const Cb = [C[0], g1 - 0.3, C[2]], Db = [D[0], g1 - 0.3, D[2]];
  const dirtD = [0.27, 0.185, 0.11];
  // המשטח (CCW מלמעלה): רשת במישור אחד — עפר לא אחיד ושני פסי גלגלים כבושים
  const at = (u, v) => [0, 1, 2].map((k) => (A[k] * (1 - v) + B[k] * v) * (1 - u) + (D[k] * (1 - v) + C[k] * v) * u);
  const NU = 16, NV = 10;
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    const v = (j + 0.5) / NV, track = Math.min(Math.abs(v - 0.35), Math.abs(v - 0.65)) < 0.06 ? 0.72 : 1;
    const p = at(i / NU, j / NV), q = at((i + 1) / NU, j / NV), w = at((i + 1) / NU, (j + 1) / NV), o = at(i / NU, (j + 1) / NV);
    for (const T of [[p, q, w], [p, w, o]]) { const m = track * (0.86 + rnd() * 0.28); tri(...T, [0.38 * m, 0.265 * m, 0.16 * m]); }
  }
  tri(A, Db, D, dirtD); tri(B, C, Cb, dirtD); // הצדדים
  quad(D, Db, Cb, C, dirtD);        // החזית בקצה
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true });
  mat.name = 'city-rockslide';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'city-rockslide-mesh';
  mesh.matrixAutoUpdate = false;
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.userData.tcShadowSet = true;
  mesh.userData.shadowMaxDist = 150;
  group.add(mesh);

  // ---------- התנגשות: 3 רצועות לרוחב הכביש (קופסאות מיושרות לצירים סביב רצועה מסובבת — הערימה לאורך x) ----------
  const boxes = [];
  const gC = env.H(R.x, R.z);
  // גובה ההתנגשות נמוך מהאבנים הגבוהות (רכב שעף מעליהן לא "נתפס" בקצה); עדיין חוסם נסיעה רגילה
  const topY = gC + 1.3;
  for (let j = 0; j < 3; j++) {
    const b0 = -R.wid / 2 + (j * R.wid) / 3, b1 = b0 + R.wid / 3;
    const pts = [[-R.len * 0.42, b0], [R.len * 0.42, b0], [R.len * 0.42, b1], [-R.len * 0.42, b1]].map(([a, b]) => [R.x + cu * a + cv * b, R.z + su * a + sv * b]);
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    const box = {
      id: 'rockslide-' + j, kind: 'rocks', rail: true,
      minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs),
      y0: gC - 1.5, y1: topY, h: topY - (gC - 1.5),
    };
    boxes.push(box);
  }
  // ---------- הרמפה בפיזיקה: סיפון + קטע "המשך" מתחת לקרקע אחרי הקצה ----------
  const deck = { ax: P.x, az: P.z, bx: ex, bz: ez, ya: y0, yb: y1, w: hw, ext: false, ramp: true };
  const tail = { ax: ex + cr * 0.05, az: ez + sr * 0.05, bx: ex + cr * 6, bz: ez + sr * 6, ya: g1 - 1, yb: env.H(ex + cr * 6, ez + sr * 6) - 1, w: hw + 1, ext: true, ramp: true };

  let on = false;
  function set(v) {
    v = !!v;
    if (v === on) return on;
    on = v;
    group.visible = on;
    for (const b of boxes) (on ? env.addBox : env.removeBox)(b);
    (on ? env.addDeck : env.removeDeck)(deck);
    (on ? env.addDeck : env.removeDeck)(tail);
    return on;
  }
  return {
    group,
    set,
    on: () => on,
    snapshot: () => ({ on, at: { x: R.x, z: R.z, r: R.wid / 2 + 3 }, rocks: R.n, tris: pos.length / 9, ramp: { x: P.x, z: P.z, endX: Math.round(ex * 10) / 10, endZ: Math.round(ez * 10) / 10, rise: P.rise } }),
  };
}
