// הקרקע סביב בית השכן: טבעת צפופה (תא ~1.2 מ') מהצד החיצוני של קירות המגרש והחוצה, באותו חומר של השטח ובאותו גובה בדיוק (heightAt).
// אריחי השטח (4–50 מ' לתא) גסים מדי ליד קירות תומכים: הם היו נכנסים לחצר ולחדרים. לכן הם יורדים מתחת לטבעת (tileSink ב-terrain_gen.js).
import * as THREE from 'three';
import { heightAt } from '../../shared/terrain.js';
import { SITE, LOT, APRON, LANE, ringAt } from '../../shared/homesite.js';

const ROWS = [0, 0.02, 0.06, 0.13, 0.22, 0.34, 0.5, 0.72, 1];
export function buildSiteGround(material, road, NA) {
  const n0 = LOT.length; let area = 0; for (let i = 0; i < n0; i++) { const a = LOT[i], b = LOT[(i + 1) % n0]; area += a[0] * b[1] - b[0] * a[1]; }
  const sg = area > 0 ? 1 : -1, N = LOT.map((a, i) => { const b = LOT[(i + 1) % n0], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(sg * (b[1] - a[1])) / l, (-sg * (b[0] - a[0])) / l]; }); // הנורמל החוצה של כל צלע
  const at = LOT.map((_, i) => { const p = N[(i + n0 - 1) % n0], q = N[i], x = p[0] + q[0], z = p[1] + q[1], l = Math.hypot(x, z) || 1; return [x / l, z / l]; }), P = [];
  for (let i = 0; i < n0; i++) { const a = LOT[i], b = LOT[(i + 1) % n0], k = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.2)), u = at[i], v = at[(i + 1) % n0]; for (let j = 0; j < k; j++) { const t = j / k, nx = u[0] + (v[0] - u[0]) * t, nz = u[1] + (v[1] - u[1]) * t, l = Math.hypot(nx, nz) || 1; P.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, nx / l, nz / l]); } }
  const n = P.length, R = ROWS.length, pos = new Float32Array(n * R * 3), nor = new Float32Array(n * R * 3), idx = [];
  // מתחת לריצוף ולאספלט — מעט נמוך יותר
  const paved = (x, z) => (z > APRON.z0 + 0.2 && z < APRON.z1 && x > APRON.x0 + 0.2 && x < APRON.x1 - 0.2) || (Math.abs(z - LANE.z) < LANE.hw - 0.2 && x < APRON.x0 + 1 && x > LANE.x0);
  const onRoad = (X, Z) => road && road[Math.floor((Z / 4000) * NA) * NA + Math.floor((X / 4000) * NA)]; // מתחת לכביש — כמו אריחי השטח
  const H = (x, z) => heightAt(SITE.ox + x, SITE.oz + z);
  P.forEach(([x0, z0, nx, nz], i) => { for (let r = 0; r < R; r++) {
    const w = ringAt(x0, z0) * ROWS[r], x = x0 + nx * w, z = z0 + nz * w, q = Math.max(w, 0.15), hx = x0 + nx * q, hz = z0 + nz * q, k = (r * n + i) * 3;
    pos[k] = SITE.ox + x; pos[k + 1] = H(hx, hz) - (paved(x, z) ? 0.12 : onRoad(SITE.ox + x, SITE.oz + z) ? 0.4 : 0); pos[k + 2] = SITE.oz + z;
    const f = Math.max(w, 0.85), X = SITE.ox + x0 + nx * f, Z = SITE.oz + z0 + nz * f, /* לא דוגמים מעבר לקיר */ gx = heightAt(X + 0.6, Z) - heightAt(X - 0.6, Z), gz = heightAt(X, Z + 0.6) - heightAt(X, Z - 0.6), c = 2.5, l = Math.hypot(Math.max(-c, Math.min(c, gx)) / 1.2, 1, Math.max(-c, Math.min(c, gz)) / 1.2);
    nor[k] = -Math.max(-c, Math.min(c, gx)) / 1.2 / l; nor[k + 1] = 1 / l; nor[k + 2] = -Math.max(-c, Math.min(c, gz)) / 1.2 / l;
  } });
  for (let r = 0; r + 1 < R; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + ((i + 1) % n), c = a + n, d = b + n; const up = (p, q, s) => (pos[q * 3 + 2] - pos[p * 3 + 2]) * (pos[s * 3] - pos[p * 3]) - (pos[q * 3] - pos[p * 3]) * (pos[s * 3 + 2] - pos[p * 3 + 2]) > 0; for (const [p, q, s] of [[a, b, d], [a, d, c]]) idx.push(...(up(p, q, s) ? [p, q, s] : [p, s, q])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aTile', new THREE.BufferAttribute(new Float32Array(n * R).fill(65), 1)); g.setIndex(idx); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, material); m.name = 'terrain_site'; m.castShadow = false; m.receiveShadow = true; m.userData.tcShadowSet = true; m.updateMatrix(); m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false;
  return m;
}
