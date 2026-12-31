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

const W = 2048;
const HALF = (W >> 1) - 1; // שני תאים רחבים בשורה: 1024 + רווח + 1024 לא נכנסים ב-2048, וכל שלט רחב תפס שורה שלמה

// אריזת "קו רקיע" (r4-stall-gc): כל תא במקום הנמוך ביותר שהוא נכנס בו. קודם — מדפים לפי הגובה, עם ~30% שטח ריק. מחזיר את הגובה
function packSkyline(cells, order, gap = 2) {
  let sky = [{ x: 0, y: 0, w: W }], H = 0;
  for (const i of order) {
    const c = cells[i], h = c.ph + gap;
    let bx = 0, by = Infinity;
    for (let k = 0; k < sky.length; k++) {
      const x = sky[k].x;
      if (x + c.pw > W) break;
      let y = 0, rem = Math.min(c.pw + gap, W - x);
      for (let j = k; rem > 0 && j < sky.length; j++) { y = Math.max(y, sky[j].y); rem -= sky[j].w; }
      if (y < by) { by = y; bx = x; }
    }
    c.x = bx; c.y = by; H = Math.max(H, by + c.ph);
    const x1 = Math.min(W, bx + c.pw + gap), next = [];
    for (const s of sky) {
      const e = s.x + s.w;
      if (e <= bx || s.x >= x1) { next.push(s); continue; }
      if (s.x < bx) next.push({ x: s.x, y: s.y, w: bx - s.x });
      if (e > x1) next.push({ x: x1, y: s.y, w: e - x1 });
    }
    next.push({ x: bx, y: by + h, w: x1 - bx });
    next.sort((p, q) => p.x - q.x);
    sky = [];
    for (const s of next) { const l = sky[sky.length - 1]; if (l && l.y === s.y) l.w += s.w; else sky.push(s); }
  }
  return H;
}

export class SignBoard {
  constructor() {
    this.cells = []; // { w, h, s (קנה מידה באטלס), draw, x, y, pw, ph }
    // התאמת הרזולוציה למה שרואים (r4-stall-gc; רק גיליון העיר — props.js): { rows — שורות פיקסלים במסך, maxH — גובה מרבי לגיליון,
    // atlas — קנה מידה לאטלס שלטי החוצות, ground(x, z) }. תא עם keep — לא מוקטן (שלטי החנויות: עוברים לידם ברגל). בלי fit — כל תא בגודל שביקשו
    this.fit = null;
    this.items = []; // { cell, geo, m (Matrix4), em, sub }
    this.mesh = null; this.canvas = null; this.tex = null;
  }
  // תא באטלס: w×h (פיקסלים של הציור), draw(g, w, h); maxW — רוחב מרבי באטלס (הקטנה); near — המרחק הקרוב ביותר (מ') שממנו רואים
  // את השלט, כשהגובה מעל הקרקע מטעה (רציף של רכבת, מזח); ‏'atlas' — אטלס של שלטים רבים.
  // draw = null — תא שמצויר בחלקים אחרי finish (paint)
  cell(w, h, draw, maxW = 1024, near = 0) {
    const s = Math.min(1, (maxW > HALF && maxW < W ? HALF : maxW) / w);
    this.cells.push({ w, h, s, draw, parts: null, near, x: 0, y: 0, pw: Math.ceil(w * s), ph: Math.ceil(h * s) });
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
  // כמה פיקסלים למטר צריך כל תא: בשלט במרחק d, מטר אחד תופס ‎0.866·rows/d שורות במסך (שדה ראייה 60°). מעבר לזה הכרטיס ממילא
  // דוגם רמה קטנה יותר. המרחק — לפי הגובה מעל העיניים (שלט על גג לא רואים מ-4 מ'), ולא פחות מ-5 מ' (3 מ' לשלט בגובה העיניים, שניגשים אליו ברגל)
  fitCells() {
    const F = this.fit, need = new Float64Array(this.cells.length), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (const it of this.items) {
      const cl = this.cells[it.cell], P = it.geo.attributes.position, U = it.geo.attributes.uv;
      if (cl.keep) { need[it.cell] = 1; continue; }
      if (cl.near === 'atlas') { need[it.cell] = Math.max(need[it.cell], F.atlas || 1); continue; }
      if (!U) continue;
      let mA = 0, uA = 0, y = 0, x = 0, z = 0;
      for (let k = 0; k + 2 < P.count; k += 3) {
        a.fromBufferAttribute(P, k); b.fromBufferAttribute(P, k + 1).sub(a); c.fromBufferAttribute(P, k + 2).sub(a);
        mA += b.cross(c).length() / 2;
        uA += Math.abs((U.getX(k + 1) - U.getX(k)) * (U.getY(k + 2) - U.getY(k)) - (U.getY(k + 1) - U.getY(k)) * (U.getX(k + 2) - U.getX(k))) / 2;
      }
      if (it.sub) uA *= Math.abs((it.sub[2] - it.sub[0]) * (it.sub[3] - it.sub[1]));
      if (!(mA > 0) || !(uA > 0)) continue;
      a.setFromMatrixPosition(it.m); x = a.x; y = a.y; z = a.z;
      const g = F.ground ? F.ground(x, z) : y, dy = Math.max(0, y - (Number.isFinite(g) ? g : y) - 1.7);
      const d = cl.near > 0 ? cl.near : Math.max(dy < 1.5 ? 3 : 5, 1.2 * dy);
      // שלט קטן (עד 8 מ"ר) גבוה מעל ה"קרקע" — אולי עומדים לידו על סיפון שהקרקע לא יודעת עליו: לא פחות מ-90 (‏1080 שורות)
      const ppm = Math.max((0.866 * F.rows) / d, mA < 8 ? (90 * F.rows) / 1080 : 0);
      need[it.cell] = Math.max(need[it.cell], ppm * Math.sqrt(mA / (uA * cl.pw * cl.ph)));
    }
    this.cells.forEach((cl, i) => { const k = need[i]; if (k > 0 && k < 1) { cl.pw = Math.max(16, Math.ceil(cl.pw * k)); cl.ph = Math.max(8, Math.ceil(cl.ph * k)); } });
  }
  finish(name = 'city-signs') { const it = this.finishSteps(name); let r = it.next(); while (!r.done) r = it.next(); return r.value; }
  // אותה בנייה בצעדים (r4-stall-doors): yield אחרי כל תא — לפנים שנבנים תוך כדי משחק. cpu — הקנבס בזיכרון הרגיל
  // (ההעלאה לכרטיס ברצועות לא מחכה לקריאה חזרה). maxH — גובה מרבי: אטלס גבוה מזה מוקטן מראש (הכרטיס היה מקטין אותו בעצמו, לאט)
  *finishSteps(name = 'city-signs', { cpu = false, maxH = this.fit ? this.fit.maxH : 8192 } = {}) {
    if (this.mesh || !this.items.length) return this.mesh;
    if (this.fit) this.fitCells();
    // אריזה (גובה יורד), רוחב 2048; גבוה מהמותר (גבול הכרטיס / התקציב) — מקטינים את כולם מעט ואורזים שוב
    const C = this.cells, order = C.map((c, i) => i);
    let top = 0;
    for (let k = 0; k < 24; k++) {
      order.sort((a, b) => C[b].ph - C[a].ph || C[b].pw - C[a].pw);
      top = packSkyline(C, order);
      if (!(top > maxH)) break;
      const f = Math.max(0.9, Math.sqrt(maxH / top));
      for (const c of C) if (!c.keep) { c.pw = Math.max(16, Math.floor(c.pw * f)); c.ph = Math.max(8, Math.floor(c.ph * f)); }
    }
    const H = Math.max(4, Math.ceil(top / 4) * 4);
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H;
    this.H = H;
    if (cpu) { this.canvas.getContext('2d', { willReadFrequently: true }).clearRect(0, 0, 1, 1); yield; } // הקצאת הזיכרון של הקנבס — צעד לעצמה
    for (let i = 0; i < this.cells.length; i++) { const c = this.cells[i]; if (!c.parts) this.draw(i); else { if (c.draw) this.within(i, c.draw); for (const fn of c.parts) { yield; this.within(i, fn, false); } } yield; } // חלקים (paint) — כל אחד בצעד
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    // הגאומטריה
    let nv = 0;
    for (const it of this.items) nv += it.geo.attributes.position.count;
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), UV = new Float32Array(nv * 2), EM = new Float32Array(nv * 2);
    const v = new THREE.Vector3(), nm = new THREE.Matrix3();
    let o = 0, ni = 0, nk = 0;
    for (const it of this.items) {
      nk += it.geo.attributes.position.count; if (++ni % 40 === 0 || nk > 4000) { nk = 0; yield; } // r8-fast: גם לפי קודקודים (העלים של החווה: 31 מ"ש בצעד אחד)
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
    { const R = this.items.filter((it) => it.roam); if (R.length) this.mesh.userData.roam = [R[0].start, R[R.length - 1].start + R[R.length - 1].count]; } // נרשמו ברצף (owner_sign.js) — ל-static_cull
    for (const it of this.items) { if (it.hidden) this.hide(it); it.geo = null; }
    return this.mesh;
  }
  draw(i, cv = this.canvas, x = this.cells[i].x, y = this.cells[i].y) {
    const c = this.cells[i];
    if (c.draw) this.within(i, c.draw, true, cv, x, y);
    if (c.parts) for (const fn of c.parts) this.within(i, fn, false, cv, x, y);
  }
  // ציור חלק מתא, מעל מה שכבר יש בו (העלאה לכרטיס — כשהקורא מסמן tex.needsUpdate). החלקים נשמרים — לציור מחדש (restore)
  paint(i, fn) { const c = this.cells[i]; (c.parts || (c.parts = [])).push(fn); if (this.canvas) this.within(i, fn, false); }
  within(i, fn, clear = true, cv = this.canvas, x = this.cells[i].x, y = this.cells[i].y) {
    const c = this.cells[i], g = cv.getContext('2d');
    g.save();
    g.beginPath(); g.rect(x, y, c.pw, c.ph); g.clip();
    if (clear) g.clearRect(x, y, c.pw, c.ph);
    g.translate(x, y); g.scale(c.pw / c.w, c.ph / c.h);
    try { fn(g, c.w, c.h); } catch (e) { /* שלט פגום */ }
    g.restore();
  }
  // ציור מחדש של תא (למשל אחרי טעינת המותגים). הגיליון כבר בכרטיס — מעלים רק את התא (r4-stall-gc: קודם עלו מחדש כל ~100 מ"ב)
  redraw(i, renderer = null) {
    if (!this.tex) return;
    if (this.canvas) this.draw(i);
    if (this.live(renderer)) this.patch(i, renderer);
    else if (this.canvas) this.tex.needsUpdate = true;
  }
  live(r) { return !!(r && r.properties && r.properties.has(this.tex) && this.tex.version > 0 && r.properties.get(this.tex).__version === this.tex.version); }
  patch(i, r) {
    const c = this.cells[i], gl = r.getContext(), cv = document.createElement('canvas');
    cv.width = c.pw; cv.height = c.ph;
    this.draw(i, cv, 0, 0);
    const src = new THREE.Texture(cv), auto = this.tex.mipmapsAutoUpdate;
    r.state.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
    this.tex.mipmapsAutoUpdate = true; // המיפמפים נבנים בכרטיס, אחרי התא
    try { r.copyTextureToTexture(src, this.tex, null, new THREE.Vector2(c.x, this.H - c.y - c.ph), 0, 0); } finally { this.tex.mipmapsAutoUpdate = auto; }
  }
  // כמו patch, אבל רק מלבן R בתוך תא (ביחידות הציור) — שלט של חנות אחת באטלס השלטים. last — לבנות את המיפמפים (פעם אחת, אחרי כל המלבנים)
  patchRect(i, R, fn, r, last = true) {
    const c = this.cells[i], sx = c.pw / c.w, sy = c.ph / c.h, x0 = Math.ceil(c.x + R.x * sx), y0 = Math.ceil(c.y + R.y * sy), w = Math.floor(c.x + (R.x + R.w) * sx) - x0, h = Math.floor(c.y + (R.y + R.h) * sy) - y0;
    const draw = (cv, ox, oy) => { const g = cv.getContext('2d'); g.save(); g.beginPath(); g.rect(x0 - ox, y0 - oy, w, h); g.clip(); g.clearRect(x0 - ox, y0 - oy, w, h); g.translate(c.x - ox, c.y - oy); g.scale(sx, sy); try { fn(g); } catch { /* שלט פגום */ } g.restore(); };
    if (!this.tex || w < 1 || h < 1) return; if (this.canvas) { draw(this.canvas, 0, 0); if (!this.live(r)) { this.tex.needsUpdate = true; return; } } if (!r) return;
    const cv = document.createElement('canvas'), gl = r.getContext(), auto = this.tex.mipmapsAutoUpdate, gen = this.tex.generateMipmaps; cv.width = w; cv.height = h; draw(cv, x0, y0);
    r.state.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL); this.tex.mipmapsAutoUpdate = last; this.tex.generateMipmaps = last && gen;
    const src = new THREE.Texture(cv); try { r.copyTextureToTexture(src, this.tex, null, new THREE.Vector2(x0, this.H - y0 - h), 0, 0); } finally { this.tex.mipmapsAutoUpdate = auto; this.tex.generateMipmaps = gen; src.dispose(); }
  }
  // הקנבס של הגיליון לא נחוץ אחרי שהוא בכרטיס (עשרות מ"ב בזיכרון הרגיל): משתחרר אחרי ההעלאה הבאה. redraw ממשיך לעבוד, תא תא
  release(renderer = null) {
    if (!this.canvas) return;
    const free = () => {
      this.tex.onUpdate = null;
      if (!this.canvas) return;
      this.tex.image = { width: W, height: this.H }; // three שואל על המידות (העתקת תאים)
      this.canvas.width = this.canvas.height = 1;
      this.canvas = null;
    };
    if (this.live(renderer)) free(); else this.tex.onUpdate = free;
  }
  // הכרטיס אותחל (אובדן הקשר): הטקסטורה תועלה מחדש, ולכן צריך שוב את הקנבס
  restore() {
    if (!this.tex) return;
    const freed = !this.canvas; // אובדן באמצע הטעינה: עוד לא צויר הכול, והקנבס נשאר
    if (freed) {
      this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = this.H;
      for (let i = 0; i < this.cells.length; i++) this.draw(i);
      this.tex.image = this.canvas;
    }
    this.tex.needsUpdate = true;
    if (freed) this.release();
  }
  // הסתרת שלט (כיווץ הקודקודים שלו לנקודה)
  hide(it) {
    it.hidden = true;
    if (!this.mesh) return;
    const P = this.mesh.geometry.attributes.position.array, a = it.start * 3;
    if (it.toggle && !it.pos) it.pos = P.slice(a, a + it.count * 3); // שלט שחוזר (בבעלות טורבו)
    for (let k = 1; k < it.count; k++) { P[a + k * 3] = P[a]; P[a + k * 3 + 1] = P[a + 1]; P[a + k * 3 + 2] = P[a + 2]; }
    this.moved(it);
  }
  /** החזרת שלט מוסתר שנרשם עם toggle */
  show(it) {
    it.hidden = false;
    if (!this.mesh || !it.pos) return;
    this.mesh.geometry.attributes.position.array.set(it.pos, it.start * 3);
    this.moved(it);
  }
  // רק הקודקודים של השלט עולים לכרטיס, לא כל הרשת
  moved(it) { const at = this.mesh.geometry.attributes.position; at.addUpdateRange(it.start * 3, it.count * 3); at.needsUpdate = true; }
}
