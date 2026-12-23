// הצללית הרחוקה של אי הדקל והגשר האדום: רשת אחת, קריאת ציור אחת, כמה אלפי משולשים. תמיד מצוירת כשהיא בחרוט הראייה; מקרוב היא
// חבויה בתוך הגרסה המפורטת (כל חלק בה מעט קטן ונמוך יותר), ולכן אין החלפה ואין קפיצה.
// ב-low טווח הראייה ברחוב הוא 1000 מ' (render/index.js, VIEW). הגשר והאי הם חלק מקו הרקיע של המפרץ, ולכן החומר כאן:
//  · מצמיד את העומק למישור הרחוק במקום להיחתך בו; · משתמש בערפל הרגיל (לפי מרחק) בלי הדעיכה של טווח הראייה.
import * as THREE from 'three';
import { Geo, col, mixCol } from '../geo.js';
import { K, U } from '../materials.js';
import { palmPlan, palmXZ, PALM } from '../../../shared/palm.js';
import { buildGround } from './ground.js';
import { buildBridge } from './bridge.js';

export function farMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.name = 'city-island-far';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = U.uNight;
    sh.vertexShader = 'attribute vec4 aPar;\nvarying float vGlow;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      // רק נורות (LAMP 9, GLOW 12) וחלונות (aPar.w בקירות) — לא הקרקע (20 ומעלה): החוף זהר בלבן בלילה
      vGlow = abs( aPar.x - 9.0 ) < 0.5 ? 3.0 : abs( aPar.x - 12.0 ) < 0.5 ? 2.5 : aPar.x < 8.5 ? aPar.w : 0.0;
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
  // הווילות: גוף וגג
  const walls = [col('#F3ECDD'), col('#EFE3CC'), col('#F6F1E7'), col('#E8D9BF')], roofs = [col('#C0653F'), col('#B5583A'), col('#D9D2C4'), col('#CFC8BA')];
  for (const v of pl.lots) {
    const c = palmXZ(v.s, v.l), e = palmXZ(v.s + v.dir[0], v.l + v.dir[1]), ang = Math.atan2(e[1] - c[1], e[0] - c[0]);
    const w = v.d * 0.8, d = v.w * 0.74, h = v.tip ? 6.4 : 5.2, wc = walls[v.type % 4], rc = roofs[(v.id * 7 + v.type) % 4];
    g.box(c[0], PALM.Y - 0.4, c[1], w, d, h, ang, wc, [K.PLAIN, 0, 3, 0.22], { topCol: rc });
    g.box(c[0], PALM.Y - 0.4 + h, c[1], w * 0.55, d * 0.55, 0.9, ang, mixCol(rc, [0, 0, 0], 0.06), [K.PLAIN, 0, 3, 0]);
  }
  for (const fn of extra) fn(g);
  buildBridge(g, D, { far: true });
  const mesh = new THREE.Mesh(g.build(), farMaterial());
  mesh.name = 'city-island-far';
  mesh.matrixAutoUpdate = false;
  mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.userData.tcShadowSet = true;
  return mesh;
}
