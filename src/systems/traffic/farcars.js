// רכבי התנועה הרחוקים — שכבה אחת של InstancedMesh (מהירות שלב 3, איכות נמוכה: HD 620).
// הרכב המלא שייך ל-vehicles (גוף, זכוכית, אורות, זוהר, גלגלים — כמה קריאות ציור לכל רכב). רכב תנועה רחוק מהמצלמה
// (מעל FAR_OUT מ', חוזר מתחת ל-FAR_IN — היסטרזיס נגד הבהוב) מוסתר (object3d(vid).visible = false — אחרי frame של
// vehicles, שמחליטה מחדש בכל פריים) ומצויר כאן כגוף פשוט: קופסת מרכב + תא נוסעים כהה, בצבע של הרכב.
// סה"כ: 2 קריאות ציור לכל הרכבים הרחוקים (רכב / אוטובוס-משאית) + 1 לאורות בלילה. ללא הקצאות בפריים.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const FAR_OUT = 90, FAR_IN = 78;
const CAP_CAR = 64, CAP_BIG = 24, CAP_LIGHT = CAP_CAR + CAP_BIG;
const _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _c = new THREE.Color(), _w = new THREE.Color(0xf2f2ee);

// קופסה ביחידות של הרכב: x ∈ [x0,x1] (רוחב), y ∈ [y0,y1] (גובה מהקרקע), z ∈ [z0,z1] (אורך; קדימה = ‎-z), גוון (צבע קודקוד);
// top — גוון הפאה העליונה (גג צבוע מעל תא נוסעים כהה)
function box(x0, x1, y0, y1, z0, z1, shade, top = shade) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const n = g.attributes.position.count, col = new Float32Array(n * 3).fill(shade);
  col.fill(top, 8 * 3, 12 * 3); // סדר הפאות ב-BoxGeometry: ‎+x, ‎-x, ‎+y (8–11), ‎-y, ‎+z, ‎-z
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('uv');
  return g;
}
function quad(x0, x1, y0, y1, z, back, rgb) {
  const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
  if (!back) g.rotateY(Math.PI); // הפנים קדימה (‎-z)
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, z);
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set(rgb, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('uv');
  return g;
}

export function createFarCars({ ctx, root, isSiren }) {
  // רכב: מרכב נמוך לכל האורך + תא נוסעים צר יותר (זכוכית כהה) מעט מאחורי האמצע
  const carG = mergeGeometries([box(-0.5, 0.5, 0.1, 0.58, -0.5, 0.5, 1), box(-0.43, 0.43, 0.58, 1, -0.2, 0.3, 0.55, 1)], false);
  // אוטובוס / משאית: קופסה אחת + פס חלונות כהה
  const bigG = mergeGeometries([box(-0.5, 0.5, 0.08, 0.55, -0.5, 0.5, 1), box(-0.49, 0.49, 0.55, 0.85, -0.5, 0.5, 0.32), box(-0.5, 0.5, 0.85, 1, -0.5, 0.5, 1)], false);
  const W = [1, 0.95, 0.8], Rd = [1, 0.08, 0.05];
  const lightG = mergeGeometries([
    quad(-0.45, -0.25, 0.38, 0.5, -0.505, false, W), quad(0.25, 0.45, 0.38, 0.5, -0.505, false, W),
    quad(-0.45, -0.28, 0.4, 0.5, 0.505, true, Rd), quad(0.28, 0.45, 0.4, 0.5, 0.505, true, Rd),
  ], false);
  const bodyM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 });
  // מילוי: לרכב המלא יש מפת סביבה (השתקפות שמיים) — בלי זה הגוף הפשוט נראה כהה מדי ביום. תוספת קבועה לפי צבע הרכב
  // ועוצמת היום (כמו envMapIntensity ב-vehicles)
  const uFill = { value: 0.3 };
  bodyM.onBeforeCompile = (sh) => {
    sh.uniforms.uFill = uFill;
    sh.fragmentShader = 'uniform float uFill;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * uFill;');
  };
  bodyM.customProgramCacheKey = () => 'traffic-far-fill';
  const lightM = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const mk = (g, m, cap, name) => {
    const im = new THREE.InstancedMesh(g, m, cap);
    im.name = name;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.frustumCulled = false; // הרכבים מפוזרים סביב השחקן — גבול משותף לא חוסך כלום
    im.count = 0;
    im.visible = false;
    root.add(im);
    return im;
  };
  const cars = mk(carG, bodyM, CAP_CAR, 'traffic-far-cars');
  const bigs = mk(bigG, bodyM, CAP_BIG, 'traffic-far-big');
  // צבע לכל מופע (setColorAt יוצר את instanceColor בפעם הראשונה — כאן, לא בפריים)
  for (const im of [cars, bigs]) { im.setColorAt(0, _c.set(0xffffff)); im.instanceColor.setUsage(THREE.DynamicDrawUsage); }
  const lights = mk(lightG, lightM, CAP_LIGHT, 'traffic-far-lights');
  lights.renderOrder = 3;

  function lightsOn() {
    const R = ctx.api('render');
    if (!R || !R.isNight) return false;
    if (R.isNight()) return true;
    const w = R.weather ? R.weather() : null;
    return w === 'fog' || w === 'storm' || w === 'rain';
  }

  // agents — רשימת הסוכנים של התנועה (a.vid, a.kind, a.len, a.wid, a.hgt, a.type, a.far)
  function frame(agents) {
    const R = ctx.api('render'), V = ctx.api('vehicles');
    const cam = R && R.camera ? R.camera() : null;
    const sd = R && R.sunDirection ? R.sunDirection() : null;
    const day = sd ? Math.max(0, Math.min(1, sd.y * 2.2 + 0.1)) : 1;
    uFill.value = 0.04 + 0.34 * day;
    let nc = 0, nb = 0, nl = 0;
    if (cam && V && V.object3d) {
      const cp = cam.position;
      const on = lightsOn();
      for (let i = 0; i < agents.length; i++) {
        const a = agents[i];
        const o = V.object3d(a.vid);
        // vehicles מסתירה רכב מעבר לטווח הציור — אז גם כאן לא מציירים
        if (!o || !o.visible) { a.far = false; continue; }
        const p = o.position;
        const dx = p.x - cp.x, dy = p.y - cp.y, dz = p.z - cp.z, d2 = dx * dx + dy * dy + dz * dz;
        const lim = a.far ? FAR_IN : FAR_OUT;
        a.far = d2 > lim * lim && !isSiren(a.type);
        if (!a.far) continue;
        const big = a.kind !== 'car';
        const im = big ? bigs : cars;
        const k = big ? nb : nc;
        if (k >= (big ? CAP_BIG : CAP_CAR)) { a.far = false; continue; }
        _s.set(a.wid, a.hgt, a.len);
        _m.compose(p, o.quaternion, _s);
        im.setMatrixAt(k, _m);
        // הצבע: חומר הצבע של הגוף (הילד הראשון — shell של vehicles), או צבע ההופעה
        const sh = o.children[0];
        const mc = sh && sh.material && sh.material.color;
        if (mc && mc.isColor) _c.copy(mc); else _c.set(a.color ?? 0xd8d8d8);
        // אוטובוס: הצבע של vehicles הוא רק הפס — רוב הגוף לבן
        if (a.kind === 'bus') _c.lerp(_w, 0.65);
        im.setColorAt(k, _c);
        if (big) nb++; else nc++;
        if (on && nl < CAP_LIGHT) lights.setMatrixAt(nl++, _m);
        o.visible = false;
      }
    }
    fin(cars, nc);
    fin(bigs, nb);
    lights.count = nl;
    lights.visible = nl > 0;
    if (nl) lights.instanceMatrix.needsUpdate = true;
  }

  function fin(im, n) {
    im.count = n;
    im.visible = n > 0;
    if (n) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  }

  function dispose() {
    for (const im of [cars, bigs, lights]) { root.remove(im); im.dispose(); }
    carG.dispose(); bigG.dispose(); lightG.dispose(); bodyM.dispose(); lightM.dispose();
  }
  return { frame, dispose, count: () => cars.count + bigs.count };
}
