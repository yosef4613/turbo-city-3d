// ציור ואווירה — האם רואים את המים (r4-fast2x): שאילתת הסתרה של הכרטיס (ANY_SAMPLES_PASSED) סביב ציור המים.
// השער של ההשתקפות (water.js) יודע רק אם יש מים בכיוון המבט; ברחוב במרכז העסקים, בנמל ובגבעות הם מוסתרים בבניינים, ובכל
// זאת כל הסצנה צוירה פעם נוספת להשתקפות, ורשת המים המלאה (90 אלף קודקודים עם גלים) עוד פעם. התשובה מגיעה פריים-שניים
// אחרי הציור (בלי להמתין לה): "רואים" — מיד; "לא רואים" — רק אחרי HIDE תשובות רצופות, ובקפיצת מצלמה — מניחים שרואים.
const HIDE = 3, JUMP2 = 12 * 12;

export function createSeen(renderer) {
  const gl = renderer.getContext();
  let pool = [], live = [], zero = 0, vis = true, open = null, asked = 0;
  let px = 1e9, py = 0, pz = 0, fx = 0, fz = 0;
  function poll() {
    while (live.length) {
      const q = live[0];
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      live.shift(); pool.push(q);
      if (gl.getQueryParameter(q, gl.QUERY_RESULT)) { zero = 0; vis = true; } else if (++zero >= HIDE) vis = false;
    }
  }
  return {
    // פעם בפריים, לפני הציור
    visible(cam) {
      poll();
      const e = cam.matrixWorld.elements;
      const dx = e[12] - px, dy = e[13] - py, dz = e[14] - pz;
      if (dx * dx + dy * dy + dz * dz > JUMP2 || e[8] * fx + e[10] * fz < 0.9 * Math.hypot(e[8], e[10]) * Math.hypot(fx, fz)) { zero = 0; vis = true; }
      px = e[12]; py = e[13]; pz = e[14]; fx = e[8]; fz = e[10];
      return vis;
    },
    attach(mesh, camera) {
      mesh.onBeforeRender = (r, sc, cam) => {
        if (cam !== camera || open || live.length > 6 || gl.isContextLost()) return;
        open = pool.pop() || gl.createQuery();
        gl.beginQuery(gl.ANY_SAMPLES_PASSED, open); asked++;
      };
      mesh.onAfterRender = (r, sc, cam) => {
        if (cam !== camera || !open) return;
        gl.endQuery(gl.ANY_SAMPLES_PASSED);
        live.push(open); open = null;
      };
    },
    reset() { pool = []; live = []; open = null; zero = 0; vis = true; }, // הקשר חדש
    last: () => ({ visible: vis, asked }),
  };
}
