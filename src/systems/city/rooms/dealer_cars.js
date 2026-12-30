// הרכבים באולם של סוכנות הרכב (r7-dealer): בדיוק הרכבים של הכביש — אותם בונים ואותם חומרים (צבע עם לכה, זכוכית שרואים דרכה את המושבים, חישוקים, פנסים).
// העלות: קריאת ציור אחת לצבע של כל רכב, ועוד שלוש לכולם יחד (זכוכית, פרטים וגלגלים, פנסים). הבמה המסתובבת — קבוצה משלה, באותו מבנה.
import * as THREE from 'three';
import { mkInfo } from '../../vehicles/specs.js';
import { buildCar, buildWheel } from '../../vehicles/mesh_car.js';
import { paintMaterial, glassMaterial, detailMaterial, lightMaterial } from '../../vehicles/materials.js';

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

/** list: [{type, color, at: [x, z, yaw], y}] (yaw של ערכת החדרים). env — מפת הסביבה של render. מחזיר {group, tris, calls, dispose} */
export async function realCars(list, { env, lod = 0, pause = async () => {} }) {
  const group = new THREE.Group(), glass = [], detail = [], lights = [], own = []; group.name = 'dealer-cars'; let tris = 0;
  for (const q of list) {
    const info = mkInfo(q.type), G = buildCar(info, lod), M = new THREE.Matrix4().makeRotationY(-q.at[2]).setPosition(q.at[0], q.y || 0, q.at[1]); await pause();
    const paint = paintMaterial(new THREE.Color(q.color), env, info.id), shell = new THREE.Mesh(G.shell, paint); if (paint.userData.U && paint.userData.U.uOcc) paint.userData.U.uOcc.value = 0; // בלי נהג
    shell.matrixAutoUpdate = false; shell.matrix.copy(M); shell.name = 'dealer-' + info.id; group.add(shell); own.push(paint); tris += count(G.shell) / 3;
    if (G.glass) glass.push({ geo: G.glass, m: M }); if (G.detail) detail.push({ geo: G.detail, m: M }); if (G.lights) lights.push({ geo: G.lights, m: M });
    if (G.wheels.length) { const W = wheelGeo(info, lod); for (const w of info.form === 'bike' ? G.wheels.slice(0, 2) : G.wheels) detail.push({ geo: W, m: M.clone().multiply(new THREE.Matrix4().makeRotationY(w.left ? Math.PI : 0).setPosition(w.x, w.y, w.z)) }); }
    await pause();
  }
  const add = async (parts, mat, name, order, shared) => { if (!parts.length) return; const geo = merge(parts), me = new THREE.Mesh(geo, mat); me.name = 'dealer-' + name; if (order) me.renderOrder = order; group.add(me); own.push(geo); if (!shared) own.push(mat); tris += count(geo) / 3; await pause(); };
  await add(detail, detailMaterial(env), 'detail', 0, true); /* חומר הפרטים משותף לכל רכבי המשחק */ await add(lights, lightMaterial(env, 'dealer'), 'lights'); await add(glass, glassMaterial(env), 'glass', 2);
  { const geo = shadowGeo(list), mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }), me = new THREE.Mesh(geo, mat); mat.name = me.name = 'dealer-shadow'; me.renderOrder = 1; group.add(me); own.push(geo, mat); }
  return { group, tris: Math.round(tris), calls: group.children.length, dispose() { for (const o of own) o.dispose(); group.removeFromParent(); } };
}
export const carInfo = (type) => mkInfo(type);
