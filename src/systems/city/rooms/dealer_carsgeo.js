// הרכבים של סוכנות הרכב — הגאומטריה (r7-dealer). חישוב טהור: רץ ב-Worker (core/interior_jobs.js · 'dealer.cars'), כי דגם מלא לוקח 40–100 מ"ש,
// ובאולם יש 12. בלי Worker — אותה עבודה בחוט הראשי. החומרים והרשתות: dealer_cars.js.
import * as THREE from 'three';
import { mkInfo } from '../../vehicles/specs.js';
import { buildCar, buildWheel } from '../../vehicles/mesh_car.js';
import { lookOf } from '../../vehicles/geo.js';

const wheelGeo = (info, lod) => buildWheel(info.r, info.tw, info.ds.rim || (info.kind !== 'car' ? 'truck' : 'alloy'), lod, info);
const count = (g) => (g.index ? g.index.count : g.attributes.position.count);

// איחוד גאומטריות עם מטריצה לכל אחת. התכונות — אלה שיש לכולן; בלי אינדקס
function merge(parts) {
  const names = Object.keys(parts[0].geo.attributes).filter((k) => parts.every((p) => p.geo.attributes[k])), n = parts.reduce((s, p) => s + count(p.geo), 0), out = new THREE.BufferGeometry(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const k of names) {
    const size = parts[0].geo.attributes[k].itemSize, a = new Float32Array(n * size); let o = 0;
    for (const { geo, m } of parts) {
      const A = geo.attributes[k], ix = geo.index, c = count(geo); if (k === 'normal') nm.getNormalMatrix(m);
      for (let i = 0; i < c; i++) {
        const j = ix ? ix.getX(i) : i;
        if (k === 'position' || k === 'normal') { v.fromBufferAttribute(A, j); if (k === 'position') v.applyMatrix4(m); else v.applyMatrix3(nm).normalize(); a[o] = v.x; a[o + 1] = v.y; a[o + 2] = v.z; } else for (let q = 0; q < size; q++) a[o + q] = A.getComponent(j, q);
        o += size;
      }
    }
    out.setAttribute(k, new THREE.BufferAttribute(a, size));
  }
  out.computeBoundingSphere(); return out;
}

// צל המגע: כתם רך מתחת לכל רכב, על הבמה שלו. שקיפות לקודקוד, רשת אחת לכולם
function shadowGeo(list) {
  const P = [], C = [], I = [], N = 28, R = [[0, 0.62], [0.72, 0.56], [0.9, 0.3], [1.16, 0]];
  for (const q of list) {
    const info = mkInfo(q.type), hw = info.form === 'bike' ? 0.16 : info.w / 2, hl = info.len / 2, c = Math.cos(q.at[2]), s = Math.sin(q.at[2]), b = P.length / 3;
    R.forEach(([k, a], j) => { for (let i = 0; i < N; i++) { const t = (i / N) * Math.PI * 2, u = Math.cos(t), v = Math.sin(t), x = Math.sign(u) * Math.abs(u) ** 0.5 * hw * k, z = Math.sign(v) * Math.abs(v) ** 0.5 * hl * k; P.push(q.at[0] + x * c - z * s, (q.y || 0) + 0.006, q.at[1] + x * s + z * c); C.push(0.05, 0.04, 0.03, a); if (j) { const m = b + j * N, n = m - N, i1 = (i + 1) % N; I.push(n + i, n + i1, m + i, n + i1, m + i1, m + i); } } });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); g.computeBoundingSphere(); return g;
}

/** list: [{type, at: [x, z, yaw], y}] → {cars: [{id, shell, look, m}], glass, detail, lights, shadow, tris} */
export function carsGeo(list, lod = 0) {
  const cars = [], glass = [], detail = [], lights = []; let tris = 0;
  for (const q of list) {
    const info = mkInfo(q.type), G = buildCar(info, lod), M = new THREE.Matrix4().makeRotationY(-q.at[2]).setPosition(q.at[0], q.y || 0, q.at[1]), shell = G.shell.clone(); shell.userData = {};
    cars.push({ id: info.id, shell, look: lookOf(info.id) || null, m: M.toArray() }); tris += count(shell) / 3;
    for (const [L, g] of [[glass, G.glass], [detail, G.detail], [lights, G.lights]]) if (g) L.push({ geo: g, m: M });
    if (G.wheels.length) { const W = wheelGeo(info, lod); for (const w of info.form === 'bike' ? G.wheels.slice(0, 2) : G.wheels) detail.push({ geo: W, m: M.clone().multiply(new THREE.Matrix4().makeRotationY(w.left ? Math.PI : 0).setPosition(w.x, w.y, w.z)) }); }
  }
  const out = { cars, glass: merge(glass), detail: merge(detail), lights: merge(lights), shadow: shadowGeo(list), tris: 0 }; out.tris = Math.round(tris + (count(out.glass) + count(out.detail) + count(out.lights)) / 3); return out;
}
