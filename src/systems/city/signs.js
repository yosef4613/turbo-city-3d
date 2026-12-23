// שלטי העיר הסטטיים (סבב 4 · מהירות 45): השלטים של בנייני הציון (המוסך, הרדיו, בית החולים, העירייה…), שלטי החנויות
// ושלטי החוצות — אטלס קנבס אחד ורשת אחת (קריאת ציור אחת; קודם רשת וחומר וטקסטורה לכל שלט — 8–18 קריאות).
// כל שלט: תא באטלס (ציור על קנבס) + גאומטריה בעולם (מישור/עיגול של three, מוזז ומסובב) + עקומת זוהר לקודקוד
// (aEm = [יום, תוספת בלילה] — signMaterial), כך ששלטים שזוהרים אחרת בלילה חולקים חומר אחד.
// השימוש: env.signBoard (נוצר ב-landmarks, נסגר ב-props.js אחרי כל הרישום): cell(w, h, draw) → תא; add(תא, גאומטריה, מיקום,
// סיבוב y, זוהר) → ידית (להסתרה); finish() → הרשת; redraw(תא) — ציור מחדש (טעינת מותגים).
import * as THREE from 'three';
import { U } from './materials.js';

// חומר שלטים: map = emissiveMap = האטלס, הזוהר לקודקוד (aEm.x + aEm.y × לילה; הלילה — U.uNight של העיר).
// alphaTest — שלט עם פינות שקופות (המוסך) בלי מעבר שקוף. משותף לכל רשתות השלטים של העיר (אותה תוכנית).
export function signMaterial(map, opts = {}) {
  const m = new THREE.MeshStandardMaterial(Object.assign({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 1, roughness: 0.55, metalness: 0.05, alphaTest: 0.5 }, opts));
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSignNight = U.uNight;
    sh.vertexShader = 'attribute vec2 aEm;\nvarying float vEm;\nuniform float uSignNight;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEm = aEm.x + aEm.y * uSignNight;');
    sh.fragmentShader = 'varying float vEm;\n' + sh.fragmentShader
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vEm;');
  };
  m.customProgramCacheKey = () => 'tc3d-sign-em';
  return m;
}

// גאומטריות (מערכים שטוחים: position, normal, uv, aEm) → BufferGeometry לא מאונדקס
export function signGeometry(P, N, UV, EM) {
  const A = (a, n) => (a instanceof Float32Array ? new THREE.BufferAttribute(a, n) : new THREE.Float32BufferAttribute(a, n));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', A(P, 3));
  g.setAttribute('normal', A(N, 3));
  g.setAttribute('uv', A(UV, 2));
  g.setAttribute('aEm', A(EM, 2));
  g.computeBoundingSphere();
  return g;
}

// הרוחב: שני תאים של 1024 והמרווחים (2 פיקסלים) בשורה אחת. (r4-load: ב-2048 נכנס רק אחד — האטלס היה בגובה 10656, מעל
// המותר בחלק מהכרטיסים, ו-three הקטין אותו — שלטים מטושטשים)
const W = 2052;
export class SignBoard {
  constructor() {
    this.cells = []; // { w, h, s (קנה מידה באטלס), draw, x, y, pw, ph }
    this.items = []; // { cell, geo, m (Matrix4), em, sub }
    this.mesh = null; this.canvas = null; this.tex = null;
  }
  // תא באטלס: w×h (פיקסלים של הציור), draw(g, w, h); maxW — רוחב מרבי באטלס (הקטנה)
  // draw = null — תא שמצויר בחלקים אחרי finish (paint)
  cell(w, h, draw, maxW = 1024) {
    const s = Math.min(1, maxW / w);
    this.cells.push({ w, h, s, draw, x: 0, y: 0, pw: Math.ceil(w * s), ph: Math.ceil(h * s) });
    return this.cells.length - 1;
  }
  // גאומטריה של three (position, normal, uv 0..1 בתוך התא) במיקום (x, y, z) ובסיבוב y (כמו mesh.position / mesh.rotation.y);
  // em = [יום, לילה]; sub = מלבן בתוך התא [u0, v0, u1, v1] (v מלמטה) — לאטלסים קיימים (שלטי החנויות). מחזיר ידית.
  add(cell, geo, x = 0, y = 0, z = 0, rotY = 0, em = [0.08, 0.9], sub = null) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY), new THREE.Vector3(1, 1, 1));
    const it = { cell, geo: geo.index ? geo.toNonIndexed() : geo, m, em, sub, start: 0, count: 0, hidden: false };
    this.items.push(it);
    return it;
  }
  finish(name = 'city-signs') { const it = this.finishSteps(name); let r = it.next(); while (!r.done) r = it.next(); return r.value; }
  // אותה בנייה בצעדים (r4-stall-doors): yield אחרי כל תא — לפנים שנבנים תוך כדי משחק. cpu — הקנבס בזיכרון הרגיל
  // (ההעלאה לכרטיס ברצועות לא מחכה לקריאה חזרה). maxH — גובה מרבי: אטלס גבוה מזה מוקטן מראש (הכרטיס היה מקטין אותו בעצמו, לאט)
  *finishSteps(name = 'city-signs', { cpu = false, maxH = 8192 } = {}) {
    if (this.mesh || !this.items.length) return this.mesh;
    // אריזה במדפים (גובה יורד), רוחב 2048
    const order = this.cells.map((c, i) => i).sort((a, b) => this.cells[b].ph - this.cells[a].ph);
    // כל תא — במדף הראשון שיש בו מקום לרוחבו (הגבהים יורדים, אז הוא תמיד נכנס לגובה): האטלס נמוך יותר — מתחת ל-8192
    // ועדיין גבוה מדי (maxH) — כל התאים מוקטנים ואורזים שוב
    let y;
    for (let k = 1; ; ) {
      const shelves = []; y = 0; // { x, y }
      for (const i of order) {
        const c = this.cells[i];
        let s = shelves.find((q) => q.x + c.pw <= W);
        if (!s) { s = { x: 0, y }; shelves.push(s); y += c.ph + 2; }
        c.x = s.x; c.y = s.y; s.x += c.pw + 2;
      }
      if (y - 2 <= maxH || k < 0.2) break;
      k *= Math.min(0.96, Math.sqrt(maxH / (y - 2)));
      for (const c of this.cells) { c.pw = Math.max(4, Math.ceil(c.w * c.s * k)); c.ph = Math.max(4, Math.ceil(c.h * c.s * k)); }
    }
    const H = Math.max(4, Math.ceil((y - 2) / 4) * 4);
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H;
    this.H = H;
    if (cpu) this.canvas.getContext('2d', { willReadFrequently: true });
    for (let i = 0; i < this.cells.length; i++) { this.draw(i); yield; }
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    // הגאומטריה
    let nv = 0;
    for (const it of this.items) nv += it.geo.attributes.position.count;
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), UV = new Float32Array(nv * 2), EM = new Float32Array(nv * 2);
    const v = new THREE.Vector3(), nm = new THREE.Matrix3();
    let o = 0, ni = 0;
    for (const it of this.items) {
      if (++ni % 40 === 0) yield;
      const c = this.cells[it.cell], g = it.geo, pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv;
      nm.getNormalMatrix(it.m);
      const u0 = c.x / W, du = c.pw / W, v0 = 1 - (c.y + c.ph) / H, dv = c.ph / H;
      const sb = it.sub || [0, 0, 1, 1];
      it.start = o; it.count = pa.count;
      for (let k = 0; k < pa.count; k++, o++) {
        v.fromBufferAttribute(pa, k).applyMatrix4(it.m); P[o * 3] = v.x; P[o * 3 + 1] = v.y; P[o * 3 + 2] = v.z;
        if (na) { v.fromBufferAttribute(na, k).applyMatrix3(nm).normalize(); N[o * 3] = v.x; N[o * 3 + 1] = v.y; N[o * 3 + 2] = v.z; } else N[o * 3 + 1] = 1;
        let uu = ua ? ua.getX(k) : 0.5, vv = ua ? ua.getY(k) : 0.5;
        if (it.sub) { uu = sb[0] + uu * (sb[2] - sb[0]); vv = sb[1] + vv * (sb[3] - sb[1]); }
        // חצי טקסל פנימה בקצוות התא (בלי דימום מהשכן)
        UV[o * 2] = u0 + Math.min(du - 0.5 / W, Math.max(0.5 / W, uu * du)); UV[o * 2 + 1] = v0 + Math.min(dv - 0.5 / H, Math.max(0.5 / H, vv * dv));
        EM[o * 2] = it.em[0]; EM[o * 2 + 1] = it.em[1];
      }
      // מרכז ונורמל (לבדיקות ולצילומים)
      let cx = 0, cy = 0, cz = 0;
      for (let k = it.start; k < o; k++) { cx += P[k * 3]; cy += P[k * 3 + 1]; cz += P[k * 3 + 2]; }
      it.c = [cx / it.count, cy / it.count, cz / it.count]; it.n = [N[it.start * 3], N[it.start * 3 + 1], N[it.start * 3 + 2]];
    }
    const geo = signGeometry(P, N, UV, EM);
    this.mesh = new THREE.Mesh(geo, signMaterial(this.tex));
    this.mesh.name = name;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.castShadow = false; this.mesh.receiveShadow = true;
    this.mesh.userData.tcShadowSet = true; // שלטים דקים — בלי הטלת צל
    Object.defineProperty(this.mesh.userData, 'board', { value: this, enumerable: false }); // לבדיקות (לא נכנס ל-JSON)
    for (const it of this.items) { if (it.hidden) this.hide(it); it.geo = null; }
    return this.mesh;
  }
  draw(i) { if (this.cells[i].draw) this.within(i, this.cells[i].draw); }
  // ציור חלק מתא, מעל מה שכבר יש בו (העלאה לכרטיס — כשהקורא מסמן tex.needsUpdate)
  paint(i, fn) { if (this.canvas) this.within(i, fn, false); }
  within(i, fn, clear = true) {
    const c = this.cells[i], g = this.canvas.getContext('2d');
    g.save();
    g.beginPath(); g.rect(c.x, c.y, c.pw, c.ph); g.clip();
    if (clear) g.clearRect(c.x, c.y, c.pw, c.ph);
    g.translate(c.x, c.y); g.scale(c.pw / c.w, c.ph / c.h);
    try { fn(g, c.w, c.h); } catch (e) { /* שלט פגום */ }
    g.restore();
  }
  // ציור מחדש של תא (למשל אחרי טעינת המותגים) — העלאה של האטלס בפריים הבא
  redraw(i) { if (!this.canvas) return; this.draw(i); this.tex.needsUpdate = true; }
  // הסתרת שלט (כיווץ הקודקודים שלו לנקודה)
  hide(it) {
    it.hidden = true;
    if (!this.mesh) return;
    const P = this.mesh.geometry.attributes.position.array, a = it.start * 3;
    for (let k = 1; k < it.count; k++) { P[a + k * 3] = P[a]; P[a + k * 3 + 1] = P[a + 1]; P[a + k * 3 + 2] = P[a + 2]; }
    this.mesh.geometry.attributes.position.needsUpdate = true;
  }
}
