// היכל התערוכות (מכונה 63) — הרכבים לתצוגה, מתוך אותם בונים של המשחק (src/systems/vehicles). אין כאן צורה משלנו ולא קוד מועתק.
//
// expoCar(id, color, {lod}) → {id, lod, parts: {body, doorL, doorR}, hinge, tris, emit(G, flat, part?, at?)}
//   lod 'far'  — רמת הביניים של המשחק (L1, בערך 3,000 משולשים): לכל רכבי התערוכה.
//   lod 'near' — הרמה המלאה (L0, בערך 13,000 משולשים): לרכב שקרוב. הדלתות והזגוגיות (glass*) בחלקים נפרדים.
//   lod 'real' — קבוצה עם החומרים האמיתיים של הרכב: {group, car, dispose()}. צריך opts.createCar (מ-src/showroom/car.js)
//                ו-opts.env (מפת הסביבה של render — createCar קורא ל-setEnv, ולכן חייבים את המפה של המשחק).
// 'far' ו-'near' נכתבים ישירות לבונה של ערכת החדרים (RoomGeo): אותו חומר של החדר, צבע לקודקוד —
// בלי תוכנית שיידר חדשה, ורכב שלם = קריאת ציור אחת (או אפס, אם מציירים אותו לתוך הגאומטריה הקבועה של החדר).
import { mkInfo } from '../../vehicles/specs.js';
import { buildCar, buildWheel } from '../../vehicles/mesh_car.js';

export const LODS = { far: 1, near: 0 };
const PLATE = [0.905, 0.55, 0.005];      // לוחית צהובה (לינארי)
const WINDOW = [0.016, 0.034, 0.052], SOLID = [0.008, 0.008, 0.01];
const CACHE = new Map();

const wheelStyle = (info) => info.ds.rim || (info.kind !== 'car' ? 'truck' : 'alloy');
const bytes = (v) => Math.round(Math.sqrt(v < 0 ? 0 : v > 1 ? 1 : v) * 255); // כמו m() בערכה: שורש הצבע הלינארי

// אוסף משולשים: לכל קודקוד — מקום, נורמל, צבע (בתים), ברק, הסתרה
function part() { return { p: [], n: [], c: [], g: [], a: [] }; }
function push(o, pos, nor, i, rgb, gloss, ao, wm) {
  let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i);
  if (wm) { // גלגל: שמאל מסובב ב-π סביב y, ומוזז למקומו
    if (wm.left) { x = -x; z = -z; nx = -nx; nz = -nz; }
    x += wm.x; y += wm.y; z += wm.z;
  }
  o.p.push(x, y, z); o.n.push(nx, ny, nz); o.c.push(bytes(rgb[0]), bytes(rgb[1]), bytes(rgb[2])); o.g.push(gloss); o.a.push(ao);
}
function eachTri(geo, fn) {
  const ix = geo.index, n = ix ? ix.count : geo.attributes.position.count;
  for (let t = 0; t < n; t += 3) fn(ix ? ix.getX(t) : t, ix ? ix.getX(t + 1) : t + 1, ix ? ix.getX(t + 2) : t + 2);
}

function convert(info, color, lod) {
  const level = LODS[lod], near = level === 0;
  const G = buildCar(info, level); // מטמון משותף של mesh_car — קוראים בלבד, לא משנים ולא משחררים
  const paint = linear(color);
  const parts = { body: part(), doorL: part(), doorR: part() };
  if (near) Object.assign(parts, { glass: part(), glassL: part(), glassR: part() }); // זגוגיות החלונות — בנפרד, בחומר הזכוכית של הערכה
  const at = (door) => (near && door === 1 ? parts.doorL : near && door === 2 ? parts.doorR : parts.body);
  { // הגוף: aPaint.a = 1 → צבע הרכב, 0 → צבע הקודקוד. aDoor = 3 — הנהג: בתצוגה הרכב ריק
    const g = G.shell, A = g.attributes, P = A.aPaint, D = A.aDoor, AO = A.aAO;
    eachTri(g, (a, b, c) => {
      const d = D.getX(a); if (d === 3) return;
      const o = at(Math.round(d));
      for (const i of [a, b, c]) { const k = P.getW(i); push(o, A.position, A.normal, i, [P.getX(i) * (1 - k) + paint[0] * k, P.getY(i) * (1 - k) + paint[1] * k, P.getZ(i) * (1 - k) + paint[2] * k], 200, AO.getX(i) || 1); }
    });
  }
  { // זגוגיות: aTint 0 כיסוי פנס (לא צריך), 1 חלון, 2 אטום
    const g = G.glass, A = g.attributes;
    eachTri(g, (a, b, c) => {
      const t = Math.round(A.aTint.getX(a)); if (t === 0) return;
      const d = Math.round(A.aDoor.getX(a)), o = near && t === 1 ? (d === 1 ? parts.glassL : d === 2 ? parts.glassR : parts.glass) : at(d);
      for (const i of [a, b, c]) push(o, A.position, A.normal, i, t === 1 ? WINDOW : SOLID, 255, 1);
    });
  }
  for (const [g, lights] of [[G.detail, false], [G.lights, true]]) {
    const A = g.attributes;
    eachTri(g, (a, b, c) => {
      const code = Math.floor(A.aGrp.getX(a) / 100), grp = Math.round(A.aGrp.getX(a) % 100), to = at(code); // הדיפון, המראה והידית — עם הדלת (mesh_doors.js)
      if (!near && !lights && grp === 1) return; // תא הנוסעים מוסתר מאחורי זכוכית אטומה
      for (const i of [a, b, c]) {
        const plate = lights && (grp === 8 || grp === 9), rgb = plate ? PLATE : [A.color.getX(i), A.color.getY(i), A.color.getZ(i)];
        const metal = A.aMR.getX(i), rough = A.aMR.getY(i);
        push(to, A.position, A.normal, i, rgb, Math.round(255 * (1 - rough) * (0.4 + 0.6 * metal)), 1);
      }
    });
  }
  if (G.wheels.length) {
    const W = buildWheel(info.r, info.tw, wheelStyle(info), level, info), A = W.attributes;
    for (const w of G.wheels) eachTri(W, (a, b, c) => {
      for (const i of [a, b, c]) push(parts.body, A.position, A.normal, i, [A.color.getX(i), A.color.getY(i), A.color.getZ(i)], Math.round(255 * (1 - A.aMR.getY(i)) * (0.4 + 0.6 * A.aMR.getX(i))), 1, w);
    });
  }
  const hinge = near && G.hinge ? { z: G.hinge.f.z, x: G.hinge.f.x, max: 1.12 } : null; // הציר של הדלתות הקדמיות
  return { parts, hinge };
}
function linear(hex) {
  const v = parseInt(String(hex).replace('#', ''), 16);
  const f = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return [f((v >> 16) & 255), f((v >> 8) & 255), f(v & 255)];
}

/** כותב חלק של רכב לבונה של הערכה (RoomGeo). flat — החומר m('flat', '#fff') של הערכה. at: {x, z, y, yaw} — המקום; pivot — לדלת */
export function emit(G, flat, o, at = {}, pivot = null) {
  const mat = { layer: flat.layer, tile: flat.tile, r: 255, g: 255, b: 255, gloss: 0, glow: 0, kind: 0 };
  G.at(at.x || 0, at.z || 0, at.yaw || 0, at.y || 0);
  const px = pivot ? pivot.x : 0, pz = pivot ? pivot.z : 0, n = o.g.length;
  for (let i = 0; i < n; i += 3) {
    const id = [];
    for (let j = i; j < i + 3; j++) {
      mat.r = o.c[j * 3]; mat.g = o.c[j * 3 + 1]; mat.b = o.c[j * 3 + 2]; mat.gloss = o.g[j];
      id.push(G.v(o.p[j * 3] - px, o.p[j * 3 + 1], o.p[j * 3 + 2] - pz, o.n[j * 3], o.n[j * 3 + 1], o.n[j * 3 + 2], 0, 0, mat, o.a[j], 1));
    }
    G.tri(id[0], id[1], id[2]);
  }
  G.at(0, 0, 0, 0);
}

export function expoCar(id, color, { lod = 'far', createCar = null, env = null } = {}) {
  const info = mkInfo(id);
  if (!info || info.kind === 'boat') throw new Error('expoCar: דגם לא מוכר ' + id);
  if (lod === 'real') {
    if (!createCar || !env) throw new Error("expoCar: ל-'real' צריך createCar ו-env");
    const car = createCar(info.id, color, 0, env);
    return { id: info.id, lod, car, group: car.grp, dispose: () => car.dispose() };
  }
  const key = info.id + ':' + color + ':' + lod;
  let hit = CACHE.get(key);
  if (!hit) {
    const { parts, hinge } = convert(info, color, lod);
    const count = (o) => o.g.length / 3;
    hit = { id: info.id, lod, parts, hinge, tris: count(parts.body) + count(parts.doorL) + count(parts.doorR), size: [info.w, info.h, info.len], emit: (G, flat, name = 'body', at, pivot) => emit(G, flat, parts[name], at, pivot) };
    CACHE.set(key, hit);
    if (CACHE.size > 24) CACHE.delete(CACHE.keys().next().value); // הרמה המלאה כבדה בזיכרון — לא שומרים הכול
  }
  return hit;
}
/** כמה קריאות ציור וכמה משולשים יוצא לרכב, בכל דרך תצוגה (לבדיקה ולדוח) */
export function carCost(id, color = '#c8312b') {
  const far = expoCar(id, color, { lod: 'far' }), near = expoCar(id, color, { lod: 'near' }), info = mkInfo(id);
  const g = buildCar(info, 0), tri = (x) => (x.index ? x.index.count : x.attributes.position.count) / 3;
  const wheels = g.wheels.length ? tri(buildWheel(info.r, info.tw, wheelStyle(info), 0, info)) * g.wheels.length : 0;
  return {
    id, far: { tris: far.tris, calls: 1 }, near: { tris: near.tris, calls: near.hinge ? 3 : 1 },
    // real: גוף, זכוכית, פרטים, פנסים, הבזקים, גלגלים (מופעים) ולהבה נסתרת
    real: { tris: tri(g.shell) + tri(g.glass) + tri(g.detail) + tri(g.lights) + wheels, calls: 5 + (g.wheels.length ? 1 : 0) },
  };
}
