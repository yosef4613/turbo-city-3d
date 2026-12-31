// פנים — מרכיב מבנה שלם: בונה גאומטריה, מפת אור, אטלסים ורשתות. משותף לקניון (mall/index.js) ולעסקים (index.js).
// הכול generator: כל yield = "אפשר לעצור כאן". מורץ בתוך core/interior_loader.js (פרוסות ברקע או מאחורי מסך המעבר).
import * as THREE from 'three';
import { createGeo } from './geom.js';
import { createRoomMap } from './roommap.js';
import { roomMapSteps } from './roommap_calc.js';
import { createLabels } from './labels.js';
import { createKit } from './kit.js';
import { viewSort } from '../../../shared/view_sort.js';
import { goodsTexture } from './goods.js';
import './goods_more.js';
import { plugTexture } from '../../../shared/plug_texture.js';
import { createInsideUniforms, createInsideMaterial, createInsideGlass } from './material.js';

let MATS = null;
/** החומרים (נשמרים בין כניסות; אותם חומרים לקניון ולעסקים — תוכנית שיידר אחת) */
export function insideMats() { if (!MATS) { const U = createInsideUniforms(); MATS = { U, mat: createInsideMaterial(U), glass: createInsideGlass(U) }; } return MATS; }

/** build(K) — פונקציה או generator שמצייר את המבנה. o: { bounds, px, levels, y2, labels:[W,H], cap }; S — של interior_loader (מפת האור מחושבת ב-Worker) */
export function* compose(o, build, S = null) {
  const t0 = performance.now(), ms = {};
  const geo = createGeo(o.cap || 60000), glass = createGeo(2000);
  const map = createRoomMap({ ...o.bounds, px: o.px || 0.06, levels: o.levels || 1, y2: o.y2 || 100 });
  const labels = createLabels(...(o.labels || [1024, 1024]), o.early || null);
  const K = createKit({ geo, glass, map, labels, y2: o.y2 || 0 });
  const it = build(K); if (it && it.next) yield* it;
  yield; ms.geo = Math.round(performance.now() - t0);
  const far = S && !S.sync ? S.job('inside.map', map.data()) : null; if (far) far.catch(() => {}); // במקביל לציור האטלסים
  const goods = yield* goodsTexture();
  const signs = yield* labels.texture(S); ms.tex = Math.round(performance.now() - t0) - ms.geo;
  const M = insideMats();
  yield; const main = new THREE.Mesh(yield* geo.buildSteps(), M.mat); main.name = 'inside-main'; yield;
  yield* viewSort(main); // רק מה שבחרוט הראייה
  const t1 = performance.now(), mapTex = map.texture(far ? yield far : yield* roomMapSteps(map.data())); ms.map = Math.round(performance.now() - t1);
  const gl = new THREE.Mesh(glass.build(), M.glass); gl.name = 'inside-glass'; gl.renderOrder = 3;
  return {
    K, main, glass: gl, mapTex, signs, goods, labels, ms, tris: geo.tris + glass.tris,
    /** לפני הציור: מחבר את הטקסטורות של המבנה הזה לחומר המשותף */
    bind() { map.apply(M.U, mapTex); M.U.uGoods.value = goods; plugTexture(M.U.uSigns, signs); },
    dispose() { main.geometry.dispose(); gl.geometry.dispose(); mapTex.dispose(); labels.dispose(); },
  };
}
