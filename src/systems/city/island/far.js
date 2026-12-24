// הצללית הרחוקה של אי הדקל והגשר האדום: רשת אחת, קריאת ציור אחת, כמה אלפי משולשים. תמיד מצוירת כשהיא בחרוט הראייה; מקרוב היא
// חבויה בתוך הגרסה המפורטת (כל חלק בה מעט קטן ונמוך יותר), ולכן אין החלפה ואין קפיצה.
// ב-low טווח הראייה ברחוב הוא 1000 מ' (render/index.js, VIEW). הגשר והאי הם חלק מקו הרקיע של המפרץ, ולכן החומר כאן:
//  · מצמיד את העומק למישור הרחוק במקום להיחתך בו; · משתמש בערפל הרגיל (לפי מרחק) בלי הדעיכה של טווח הראייה.
import * as THREE from 'three';
import { Geo, col } from '../geo.js';
import { K, U } from '../materials.js';
import { palmPlan, palmXZ, PALM } from '../../../shared/palm.js';
import { buildGround } from './ground.js';
import { buildBridge } from './bridge.js';
import { MASS, villaLooks } from './villaspec.js';
import { lotFrame, frameXZ } from './decks.js';
import { FAR_PARTS } from './resort.js';
import { moorPart } from '../../../shared/moorings.js'; // r6-moored

export function farMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.name = 'city-island-far';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = U.uNight;
    sh.vertexShader = 'attribute vec4 aPar;\nvarying float vGlow;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vGlow = abs( aPar.x - 9.0 ) < 0.5 ? 3.0 : abs( aPar.x - 12.0 ) < 0.5 ? 2.5 : aPar.x < 8.5 ? aPar.w : 0.0; // LAMP, GLOW, תאורת הצפה — לא קרקע (20+)
      #ifdef USE_REVERSED_DEPTH_BUFFER
        gl_Position.z = max( gl_Position.z, gl_Position.w * 1e-7 );
      #else
        gl_Position.z = min( gl_Position.z, gl_Position.w * 0.999999 );
      #endif`);
    const fog = THREE.ShaderChunk.fog_fragment.replace('atmoView.y > 0.0', 'false');
    sh.fragmentShader = 'uniform float uNight;\nvarying float vGlow;\n' + sh.fragmentShader
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * vGlow * uNight;')
      .replace('#include <fog_fragment>', fog);
  };
  m.customProgramCacheKey = () => 'tc3d-island-far-1';
  return m;
}

// שיפוע רעפים שפונה למעלה (מרובע, או משולש כשהרכס נקודה)
function tile(g, a, b, c, d, colr) {
  const par = [K.PLAIN, 0, 3, 0], up = (p, q, r) => (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]) > 0;
  const T = (p, q, r) => (up(p, q, r) ? g.triAuto(p, q, r, colr, par) : g.triAuto(p, r, q, colr, par));
  T(a, b, c);
  if (Math.hypot(c[0] - d[0], c[2] - d[2]) > 0.05) T(a, c, d);
}

/** extra: פונקציות נוספות (g) — מלון, מגדלור, מרינה (כל אחת בונה את הצללית שלה) */
export function buildFar(D, extra = []) {
  const g = new Geo(16384);
  buildGround(g, { dy: -0.45, sink: 0 });
  // הכבישים: פסים כהים דקים על הרמה
  const road = col('#5A5C5E');
  const pl = palmPlan();
  const strip = (pts, w) => { for (let i = 0; i + 1 < pts.length; i++) { const a = palmXZ(...pts[i]), b = palmXZ(...pts[i + 1]), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = (-dz / l) * w, nz = (dx / l) * w, y = PALM.Y - 0.25; g.quadAuto([a[0] - nx, y, a[1] - nz], [a[0] + nx, y, a[1] + nz], [b[0] + nx, y, b[1] + nz], [b[0] - nx, y, b[1] - nz], road, [K.PLAIN, 0, 3, 0]); } };
  for (const r of pl.roads) strip(r.filter((_, i) => i % 3 === 0 || i === r.length - 1), 3.4);
  strip([[PALM.base, 0], [PALM.R, 0]], 8);
  // הווילות: המסות של אותו דגם, אותו שיקוף ואותם צבעים כמו מקרוב (villaspec.js) — מעט קטנות יותר, ולכן חבויות בתוך הווילה המפורטת
  const looks = villaLooks(), IN = 0.22;
  for (const v of pl.lots) {
    const L = looks[v.id], F = lotFrame(v, L.flip);
    for (const [u0, u1, v0, v1, y0, y1, rh, k] of MASS[L.type]) {
      const c = frameXZ(F, (u0 + u1) / 2, (v0 + v1) / 2), w = u1 - u0 - 2 * IN, d = v1 - v0 - 2 * IN, top = PALM.Y + y1 - (rh ? 0 : 0.12), base = PALM.Y + (y0 ? y0 + 0.1 : -0.4);
      const flat = rh && L.style === 1, hip = rh && !flat, wc = k ? L.acc : L.wall;
      g.box(c[0], base, c[1], w, d, top - base, Math.atan2(F.uz, F.ux), wc, [K.PLAIN, 0, 3, 0.22], { topCol: L.roof, topPar: [K.PLAIN, 0, 3, 0], noTop: !!hip });
      // גג רעפים: ארבעה שיפועים
      if (hip) {
        const o = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([a, b]) => frameXZ(F, a, b)), U = u1 - u0 >= v1 - v0, h = Math.min(u1 - u0, v1 - v0) / 2, y = top - 0.05, yr = top + rh * 0.8;
        const m0 = U ? frameXZ(F, u0 + h, (v0 + v1) / 2) : frameXZ(F, (u0 + u1) / 2, v0 + h), m1 = U ? frameXZ(F, u1 - h, (v0 + v1) / 2) : frameXZ(F, (u0 + u1) / 2, v1 - h);
        for (let i = 0; i < 4; i++) {
          const a = o[i], b = o[(i + 1) % 4], ra = U ? (i === 0 || i === 3 ? m0 : m1) : i < 2 ? m0 : m1, rb = U ? (i === 0 || i === 1 ? m1 : m0) : i === 0 || i === 3 ? m0 : m1;
          tile(g, [a[0], y, a[1]], [b[0], y, b[1]], [rb[0], yr, rb[1]], [ra[0], yr, ra[1]], L.roof);
        }
      }
    }
  }
  for (const fn of extra) fn(g);
  buildBridge(g, D, { far: true });
  const mesh = new THREE.Mesh(g.build(), farMaterial());
  for (const [id, a, b] of FAR_PARTS) moorPart(id, 'far', mesh.geometry, a, b);
  mesh.name = 'city-island-far';
  mesh.matrixAutoUpdate = false;
  mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.userData.tcShadowSet = true;
  return mesh;
}
