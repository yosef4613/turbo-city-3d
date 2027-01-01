// מבנים גדולים בשדה (המסוף, ההאנגרים): הצורה — באריח הקבוע של העיר, נראית מכל מקום; הפרטים (מסגרות, קורות, מנורות, פסים, מעקות) —
// רשת אחת נפרדת, שמצוירת רק עד NEAR מ'. אותו חומר בניינים, ולכן אין שיידר חדש. כל קריאה ל-Geo (קופסה, קורה, גליל, מרובע) נשפטת לפי המידות שלה.
import * as THREE from 'three';
import { Geo } from '../geo.js';

export const NEAR = 280;
const CALLS = ['box', 'cyl', 'beam', 'quad', 'tri', 'quadAuto', 'triAuto'];

/** Geo רגיל לכל דבר, שזוכר איפה כל צורה התחילה. כותבים אליו במקום לאריח, ובסוף split */
export function collect() {
  const g = new Geo(16384), R = []; let inside = false;
  for (const k of CALLS) { const f = Geo.prototype[k]; g[k] = function (...a) { if (inside) return f.apply(g, a); const c0 = g.count; inside = true; f.apply(g, a); inside = false; R.push(c0, g.count); return undefined; }; }
  g.ranges = R; return g;
}
// קטן או דק: לא נראה מ-300 מ'
function small(p, a, b) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = a; i < b; i++) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const d = [x1 - x0, y1 - y0, z1 - z0].sort((q, r) => q - r); return d[1] < 0.7 || d[2] < 3.2;
}
/** הצורות הגדולות → tile, הפרטים → רשת (או null). box — הגבולות שמהם נמדד המרחק */
export function split(g, tile, mats, name) {
  const R = g.ranges, T = new Uint8Array(g.count / 3), mark = (a, b) => { if (small(g.p, a, b)) T.fill(1, a / 3, b / 3); }; let at = 0;
  for (let i = 0; i < R.length; i += 2) { for (let q = at; q < R[i]; q += 3) mark(q, q + 3); /* קודקודים שנכתבו ישירות: משולש משולש */ mark(R[i], R[i + 1]); at = R[i + 1]; } for (let q = at; q < g.count; q += 3) mark(q, q + 3);
  tile.append(g, (s, i) => !T[i / 3]); const f = new Geo(8192); f.append(g, (s, i) => !!T[i / 3]); if (!f.count) return null;
  const mesh = new THREE.Mesh(f.build(), mats.facade), B = mesh.geometry.boundingBox || (mesh.geometry.computeBoundingBox(), mesh.geometry.boundingBox);
  mesh.name = name; mesh.matrixAutoUpdate = false; mesh.castShadow = false; mesh.receiveShadow = true; mesh.userData.tcShadowSet = true; mesh.visible = false;
  return { mesh, tris: f.count / 3, far: (g.count - f.count) / 3, see(cam) { const dx = Math.max(B.min.x - cam.x, cam.x - B.max.x, 0), dz = Math.max(B.min.z - cam.z, cam.z - B.max.z, 0); mesh.visible = dx * dx + dz * dz < NEAR * NEAR; } };
}
