// העיר — הסתרה אמיתית (r4-fast2x): אריח שכל כולו מאחורי בניינים קרובים לא מצויר.
// three יודע רק מה מחוץ לחרוט הראייה. ברחוב, מתוך ~15 אריחים שבחרוט רואים 3–5, וכל השאר (קירות, קרקע, פרטים, מעבר מקדים)
// צוירו ונדחו פיקסל אחר פיקסל. כאן: לכל אריח תיבה (מורחבת ב-PAD מ') שנבדקת מול העומק המקדים של הבניינים (ANY_SAMPLES_PASSED),
// והתשובה מגיעה בפריימים הבאים, בלי להמתין לה.
//  · זהיר: "מוסתר" רק אחרי HIDE תשובות רצופות; "נראה" — מיד. אריח שנכנס עכשיו לחרוט, קפיצת מצלמה, או מצלמה בתוך התיבה —
//    נראה. התיבה המורחבת מתגלה לפני האריח עצמו, כך שהוא כבר מצויר כשהפינה נחשפת.
//  · רק מהמצלמה הראשית: מסתירים דרך שכבה 0 (layers) ולא visible — האריח ממשיך להטיל צל (הביטים של שכבות הצל לא משתנים).
//    כשרואים מים עם השתקפות (מצלמה אחרת, שכבה 0) — הכול מוצג.
//  · כמה תיבות בפריים: עד PER; המוסתרים נבדקים כל פריים-שניים, הנראים — מדי פעם.
import * as THREE from 'three';

const PAD = 8, HIDE = 3, PER = 7, SEEN_EVERY = 14, JUMP2 = 15 * 15;

export function createOccluder({ renderer, parent }) {
  const gl = renderer.getContext();
  const mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, fog: false, toneMapped: false });
  mat.name = 'city-occl';
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const list = []; // { objs, box, mesh, q, zero, hidden, last, inV }
  const pool = [];
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4();
  let on = true, tick = 0, cur = null, cursor = 0, cam0 = null;
  const last = new THREE.Vector3(1e9, 0, 0), dir = new THREE.Vector3(), lastDir = new THREE.Vector3();
  const stats = { hidden: 0, inView: 0, asked: 0 };

  // objs — הרשתות של האריח (null נדלג); box — THREE.Box3 בעולם
  function add(objs, box) {
    const b = box.clone().expandByScalar(PAD);
    const m = new THREE.Mesh(geo, mat);
    m.name = 'city-occl';
    b.getCenter(m.position); b.getSize(m.scale);
    m.matrixAutoUpdate = false; m.updateMatrix();
    m.frustumCulled = false; m.visible = false; m.renderOrder = -9; // אחרי העומק המקדים (‎-10), לפני כל השאר (render: DRAW.pre)
    m.castShadow = false; m.receiveShadow = false; m.userData.shadow = false; m.userData.tcShadowSet = true;
    const e = { objs, box: b, mesh: m, q: null, zero: 0, hidden: false, last: -1e9, inV: false };
    m.onBeforeRender = (r, sc, c) => {
      if (c !== cam0 || cur || e.q || gl.isContextLost()) return;
      cur = pool.pop() || gl.createQuery();
      gl.beginQuery(gl.ANY_SAMPLES_PASSED, cur);
    };
    m.onAfterRender = (r, sc, c) => {
      if (c !== cam0 || !cur) return;
      gl.endQuery(gl.ANY_SAMPLES_PASSED);
      e.q = cur; cur = null; e.last = tick; stats.asked++;
    };
    parent.add(m);
    list.push(e);
    return e;
  }
  function set(e, hidden) {
    e.hidden = hidden;
    for (const o of e.objs) if (o) { if (hidden) o.layers.disable(0); else o.layers.enable(0); }
  }
  function showAll() { for (const e of list) { e.zero = 0; e.mesh.visible = false; if (e.hidden) set(e, false); } stats.hidden = 0; }

  return {
    add,
    remove(e) {
      const i = list.indexOf(e);
      if (i < 0) return;
      if (e.hidden) set(e, false);
      list.splice(i, 1); parent.remove(e.mesh);
      if (e.q) { gl.deleteQuery(e.q); e.q = null; }
    },
    // פעם בפריים, לפני הציור. active=false — הכול מוצג (השתקפות, איכות אחרת)
    update(cam, active) {
      cam0 = cam; tick++;
      if (!on || !active) { if (stats.hidden || cursor >= 0) { showAll(); cursor = -1; } return; }
      if (cursor < 0) cursor = 0;
      const p = cam.position;
      cam.getWorldDirection(dir);
      const jump = p.distanceToSquared(last) > JUMP2 || dir.dot(lastDir) < 0.94; // ~20° בפריים
      last.copy(p); lastDir.copy(dir);
      pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      fr.setFromProjectionMatrix(pm, THREE.WebGLCoordinateSystem, !!(cam.reversedDepth ?? cam._reversedDepth));
      let ask = 0, hid = 0, inn = 0;
      const n = list.length;
      for (let k = 0; k < n; k++) {
        const e = list[(k + cursor) % n];
        e.mesh.visible = false;
        if (e.q && gl.getQueryParameter(e.q, gl.QUERY_RESULT_AVAILABLE)) {
          const seen = gl.getQueryParameter(e.q, gl.QUERY_RESULT);
          pool.push(e.q); e.q = null;
          if (seen) { e.zero = 0; if (e.hidden) set(e, false); } else if (++e.zero >= HIDE && !e.hidden) set(e, true);
        }
        let any = false;
        for (let j = 0; j < e.objs.length && !any; j++) any = !!(e.objs[j] && e.objs[j].visible);
        const inV = any && fr.intersectsBox(e.box);
        if (!inV) { e.inV = false; continue; } // מחוץ לחרוט — three מוריד אותו ממילא
        inn++;
        if (!e.inV || jump || e.box.containsPoint(p)) { e.zero = 0; if (e.hidden) set(e, false); e.last = Math.min(e.last, tick - SEEN_EVERY); }
        e.inV = true;
        if (e.hidden) hid++;
        // "מועמד להסתרה" (כבר קיבל 0) ומוסתר — נבדקים מיד שוב; נראה — רק מדי פעם
        if (ask < PER && !e.q && !e.box.containsPoint(p) && (e.hidden || e.zero > 0 || tick - e.last >= SEEN_EVERY)) { e.mesh.visible = true; ask++; }
      }
      cursor = n ? (cursor + PER) % n : 0;
      stats.hidden = hid; stats.inView = inn;
    },
    enable(v) { on = !!v; if (!on) showAll(); },
    lost() { pool.length = 0; cur = null; for (const e of list) e.q = null; showAll(); },
    stats: () => ({ ...stats }),
    dispose() { showAll(); for (const e of list) parent.remove(e.mesh); geo.dispose(); mat.dispose(); },
  };
}
