// העלאה חלקית של CanvasTexture גדול (אטלס) לכרטיס — רק המלבן שצויר מחדש (עותק זהה: src/systems/traffic/airport/tex_patch.js).
// למה: tex.needsUpdate על אטלס של 2048×2304 מעלה את כל ~19 מ"ב ובונה את כל המיפמפים מחדש — על GPU משולב (Intel HD 620)
// זה 0.3–1.3 שנ׳ לפריים, וכשמסמנים את זה כל כמה פריימים בזמן שהלוגואים נטענים — חצי דקה של 2–10 fps.
//   const P = createPatcher(tex, () => renderer)
//   P.patch(x, y, w, h)  — המלבן (בפיקסלים של הקנבס, מלמעלה) כבר צויר בקנבס של tex: מעלים רק אותו, לרמה 0, בלי מיפמפים
//                          (texSubImage2D דרך renderer.copyTextureToTexture). לפני ההעלאה הראשונה — כלום: ההעלאה המלאה
//                          הראשונה (בציור או ב-prime) לוקחת את הקנבס כמו שהוא.
//   P.mips()             — בונה את המיפמפים פעם אחת (בסוף סדרת עדכונים), אם היו עדכונים מאז הפעם הקודמת
//   P.queue(x, y, w, h)  — כמו patch, אבל המלבן עולה ברצועות קטנות (STRIP_PX פיקסלים), רצועה בכל pump() — תא של 1024×640 הוא
//                          2.6 מ"ב ו-7 מ"ש בקריאה אחת (r4-stall-drive). המלבן נקרא מהקנבס בזמן ההעלאה של כל רצועה
//   P.pump()             — רצועה אחת (פעם בפריים); מחזיר true אם נשארו עוד
//   P.prime()            — ההעלאה המלאה הראשונה עכשיו (בזמן מסך הטעינה), עם מיפמפים
//   P.stale()            — יש עדכונים ברמה 0 שעוד לא נכנסו למיפמפים
import * as THREE from 'three';

function makeCanvas(w, h) {
  if (typeof document !== 'undefined' && document.createElement) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  return new OffscreenCanvas(w, h);
}

const STRIP_PX = 64 * 1024; // 256 ק"ב להעלאה

export function createPatcher(tex, getRenderer) {
  const scratch = new Map();   // 'w×h' → { cv, g, src }
  const pos = new THREE.Vector2();
  let dirty = false;
  const R = () => { try { const r = getRenderer(); return r && r.properties && r.copyTextureToTexture ? r : null; } catch { return null; } };
  // כבר בכרטיס, ובגרסה העדכנית (אחרת — העלאה מלאה ממתינה בלאו הכי, והיא תיקח את הקנבס העדכני)
  const live = (r) => r.properties.has(tex) && tex.version > 0 && r.properties.get(tex).__version === tex.version && !!r.properties.get(tex).__webglTexture;
  function patch(x, y, w, h) {
    const r = R();
    if (!r || !live(r)) return false;
    x = Math.max(0, Math.floor(x)); y = Math.max(0, Math.floor(y));
    w = Math.min(tex.image.width - x, Math.ceil(w)); h = Math.min(tex.image.height - y, Math.ceil(h));
    if (w <= 0 || h <= 0) return false;
    const key = w + 'x' + h;
    let s = scratch.get(key);
    if (!s) {
      const cv = makeCanvas(w, h);
      // r4-stall-drive: קנבס בזיכרון הרגיל — המקור כבר ב-CPU, ו-texSubImage2D לא מחכה לתור של הכרטיס
      s = { cv, g: cv.getContext('2d', { willReadFrequently: true }), src: new THREE.Texture(cv) };   // src לא נכנס לכרטיס — רק המקור של texSubImage2D
      scratch.set(key, s);
    }
    s.g.clearRect(0, 0, w, h);
    s.g.drawImage(tex.image, x, y, w, h, 0, 0, w, h);
    const gl = r.getContext();
    // flipY: שורה 0 של הטקסטורה היא התחתית של הקנבס
    pos.set(x, tex.flipY ? tex.image.height - y - h : y);
    const auto = tex.mipmapsAutoUpdate;
    tex.mipmapsAutoUpdate = false;   // copyTextureToTexture בונה מיפמפים אחרי כל העתקה — לא כאן
    try {
      r.state.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, tex.colorSpace === THREE.NoColorSpace ? gl.NONE : gl.BROWSER_DEFAULT_WEBGL);
      r.copyTextureToTexture(s.src, tex, null, pos, 0, 0);
    } finally { tex.mipmapsAutoUpdate = auto; }
    if (tex.generateMipmaps) dirty = true;
    return true;
  }
  const pend = [];   // { x, y, w, h } — מה שנשאר להעלות
  function queue(x, y, w, h) {
    const r = R();
    if (!r || !live(r)) return false;
    x = Math.floor(x); y = Math.floor(y); w = Math.ceil(w); h = Math.ceil(h);
    // אותו תא שוב לפני שהסתיים — מתחילים אותו מחדש, בלי כפילות
    for (let i = pend.length - 1; i >= 0; i--) if (pend[i].x === x && pend[i].w === w && pend[i].y1 === y + h) pend.splice(i, 1);
    pend.push({ x, y, w, y1: y + h });
    return true;
  }
  function pump() {
    const q = pend[0];
    if (!q) return false;
    const rows = Math.min(q.y1 - q.y, Math.max(4, Math.floor(STRIP_PX / q.w)));
    patch(q.x, q.y, q.w, rows);
    q.y += rows;
    if (q.y >= q.y1) pend.shift();
    return pend.length > 0;
  }
  function mips() {
    if (!dirty) return false;
    dirty = false;
    const r = R();
    if (!r || !live(r)) return false;
    const gl = r.getContext();
    r.state.bindTexture(gl.TEXTURE_2D, r.properties.get(tex).__webglTexture);
    gl.generateMipmap(gl.TEXTURE_2D);
    r.state.unbindTexture();
    return true;
  }
  function prime() {
    const r = R();
    if (!r || !r.initTexture) return false;
    if (!live(r)) r.initTexture(tex);
    dirty = false;
    return true;
  }
  return {
    patch, queue, pump, mips, prime,
    pending: () => pend.length > 0,
    stale: () => dirty,
    uploaded: () => { const r = R(); return !!(r && live(r)); },
    dispose() { scratch.clear(); },
  };
}
