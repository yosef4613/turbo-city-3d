// פנים — מרכיב מבנה שלם: בונה גאומטריה, מפת אור, אטלסים ורשתות. משותף לקניון (mall/index.js) ולעסקים (index.js).
// הכול generator: כל yield = "אפשר לעצור כאן". run(gen, ms) מריץ במנות של ms ומחזיר שליטה לדפדפן — בלי קיפאון במסך המעבר.
import * as THREE from 'three';
import { createGeo } from './geom.js';
import { createRoomMap } from './roommap.js';
import { createLabels } from './labels.js';
import { createKit } from './kit.js';
import { goodsTexture } from './goods.js';
import { createInsideUniforms, createInsideMaterial, createInsideGlass } from './material.js';

let MATS = null;
/** החומרים (נשמרים בין כניסות; אותם חומרים לקניון ולעסקים — תוכנית שיידר אחת) */
export function insideMats() { if (!MATS) { const U = createInsideUniforms(); MATS = { U, mat: createInsideMaterial(U), glass: createInsideGlass(U) }; } return MATS; }

/** מריץ generator במנות: עד budget מ"ש בכל מנה, ואז משחרר את הדפדפן (הודעה, לא setTimeout — בלי המתנה מיותרת) */
export async function run(gen, budget = 7, onStep = null) {
  let r; const stat = (run.last = { cpu: 0, max: 0, slices: 0 }); // זמן המעבד האמיתי והמנה הארוכה ביותר (לבדיקות)
  for (;;) {
    const t0 = performance.now();
    const end = () => { const d = performance.now() - t0; stat.cpu += d; stat.max = Math.max(stat.max, d); stat.slices++; };
    do { r = gen.next(); if (r.done) { end(); return r.value; } } while (performance.now() - t0 < (typeof budget === 'function' ? budget() : budget));
    end();
    if (onStep) onStep(r.value);
    await new Promise((ok) => { if (typeof document !== 'undefined' && document.hidden) setTimeout(ok, 0); else requestAnimationFrame(() => ok()); });
  }
}

/** build(K) — פונקציה או generator שמצייר את המבנה. o: { bounds, px, levels, y2, labels:[W,H], cap } */
export function* compose(o, build) {
  const t0 = performance.now(), ms = {};
  const geo = createGeo(o.cap || 60000), glass = createGeo(2000);
  const map = createRoomMap({ ...o.bounds, px: o.px || 0.06, levels: o.levels || 1, y2: o.y2 || 100 });
  const labels = createLabels(...(o.labels || [1024, 1024]));
  const K = createKit({ geo, glass, map, labels, y2: o.y2 || 0 });
  const it = build(K); if (it && it.next) yield* it;
  yield; ms.geo = Math.round(performance.now() - t0);
  const mapTex = yield* map.compute(); ms.map = Math.round(performance.now() - t0) - ms.geo;
  const goods = yield* goodsTexture();
  const signs = yield* labels.texture(); ms.tex = Math.round(performance.now() - t0) - ms.geo - ms.map;
  const M = insideMats();
  const main = new THREE.Mesh(geo.build(), M.mat); main.name = 'inside-main'; yield;
  const gl = new THREE.Mesh(glass.build(), M.glass); gl.name = 'inside-glass'; gl.renderOrder = 3;
  return {
    K, main, glass: gl, mapTex, signs, goods, labels, ms, tris: geo.tris + glass.tris,
    /** לפני הציור: מחבר את הטקסטורות של המבנה הזה לחומר המשותף */
    bind() { map.apply(M.U, mapTex); M.U.uGoods.value = goods; M.U.uSigns.value = signs; },
    dispose() { main.geometry.dispose(); gl.geometry.dispose(); mapTex.dispose(); labels.dispose(); },
  };
}
