// אטלס בכרטיס (סבב 4, המותגים): טקסטורה 2048×2048 שנוצרת פעם אחת בכרטיס (render target, בלי עותק בזיכרון),
// ואליה נכתבים רק התאים שהשתנו — copyTextureToTexture ‏(texSubImage2D) של קנבס קטן או ImageBitmap. בלי מיפמפים, בלי העלאה מלאה.
// התור מוגבל: כמה העלאות קטנות לכל פריים (budget) — אין קפיצות.
// בלי renderer (גיבוי / בדיקות בלי WebGL) — קנבס 2048 רגיל ו-CanvasTexture, מתעדכן לכל היותר פעם בשנייה.
//
// תאים בקואורדינטות פיקסל (x, y — הפינה העליונה של התמונה). uv(cell) → [u0, vTop, u1, vBottom] לשימוש ישיר בקודקודים.
import * as THREE from 'three';

export function createAtlas(ctx, { size = 2048, name = 'brands-atlas', budget = 3 } = {}) {
  let R = null, gpu = null, cpu = null, cpuG = null, tex = null, dirtyCpu = false, lastCpu = 0;
  const q = [];             // { cell, src (canvas | ImageBitmap) | draw(g, w, h), done }
  const scratch = new Map(); // "w×h" → קנבס עבודה לציור טקסט
  let uploads = 0, bytes = 0, credit = 0;
  try { R = ctx.api('render').renderer(); } catch { R = null; }
  if (R && typeof R.copyTextureToTexture === 'function' && typeof R.initRenderTarget === 'function') {
    gpu = new THREE.WebGLRenderTarget(size, size, {
      depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.SRGBColorSpace,
    });
    gpu.texture.name = name;
    gpu.texture.anisotropy = 1;
    try {
      R.initRenderTarget(gpu);
      // ניקוי פעם אחת (הזיכרון בכרטיס לא מאותחל) — לאפור כהה
      const prevRT = R.getRenderTarget(), prevC = new THREE.Color(), prevA = R.getClearAlpha();
      R.getClearColor(prevC);
      R.setRenderTarget(gpu); R.setClearColor(0x3a3f44, 1); R.clear(true, false, false);
      R.setRenderTarget(prevRT); R.setClearColor(prevC, prevA);
      tex = gpu.texture;
    } catch (e) { gpu.dispose(); gpu = null; }
  }
  if (!gpu) {
    cpu = document.createElement('canvas'); cpu.width = cpu.height = size;
    cpuG = cpu.getContext('2d'); cpuG.fillStyle = '#3a3f44'; cpuG.fillRect(0, 0, size, size);
    tex = new THREE.CanvasTexture(cpu);
    tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
    // הקנבס מועלה הפוך (flipY) — כדי ש-uv יהיה זהה בשני המצבים
    tex.flipY = false;
  }
  const _pos = new THREE.Vector2();
  const wrap = new THREE.Texture(); // עטיפה לקנבס/תמונה שמועלים (לא נכנסת ל-properties — לא מצוירת אף פעם)
  function work(w, h) {
    const k = w + 'x' + h; let c = scratch.get(k);
    if (!c) { c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true }); scratch.set(k, c); } // r4-stall-drive: בזיכרון הרגיל — ההעלאה לא מחכה לתור של הכרטיס
    return c;
  }
  function blit(cell, img) {
    const [x, y, w, h] = cell;
    if (gpu) {
      // התמונה צריכה להיות בדיוק בגודל התא (אחרת — דרך קנבס עבודה)
      let src = img;
      if (img.width !== w || img.height !== h) { src = work(w, h); const g = src.getContext('2d'); g.clearRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h); }
      wrap.image = src; wrap.flipY = false;
      _pos.set(x, y);
      R.copyTextureToTexture(wrap, tex, null, _pos);
      wrap.image = null;
    } else {
      cpuG.drawImage(img, x, y, w, h); dirtyCpu = true;
    }
    uploads++; bytes += w * h * 4;
  }
  return {
    texture: tex,
    size,
    gpu: !!gpu,
    uv(cell, inset = 0.5) { const [x, y, w, h] = cell; return [(x + inset) / size, (y + inset) / size, (x + w - inset) / size, (y + h - inset) / size]; },
    /** ציור לתוך תא: draw(g, w, h) על קנבס עבודה, ואז העלאה (בתור) */
    paint(cell, draw, prio = 0, done = null) { const j = { cell, draw, prio, done, drop: false }; q.push(j); return j; }, // המזמין רשאי לעדכן prio ולבטל (drop)
    /** תמונה מוכנה (ImageBitmap / קנבס) לתא */
    put(cell, img, prio = 0, done = null) { q.push({ cell, img, prio, done }); },
    pending: () => q.length,
    /** פעם בפריים: עד budget העלאות, בתקציב זמן ממוצע של ~ms מ"ש לפריים (סבב 4 · מהירות 45: אחרי קפיצה/טעינה התור
     *  מתמלא בעשרות תאים — כל אחד ציור טקסט והעלאה, ~0.3–0.6 מ"ש; בלי תקציב זה 1–2 מ"ש לכל פריים במשך שניות).
     *  "אשראי": כל פריים מוסיף ms (עד 4 פריימים), כל תא מוריד את הזמן שלקח — תא יקר מחכה כמה פריימים. */
    flush(n = budget, ms = 0.15) {
      if (q.length > 1) q.sort((a, b) => a.prio - b.prio);
      credit = Math.min(credit + ms, q.length ? ms * 4 : ms);
      while (q.length && q[0].drop) q.shift(); // בוטל — בלי לצייר (אחרת היה נכתב על תא שכבר ניתן לשם אחר)
      // near: כיתוב שהשחקן כבר עומד מולו (prio של השלטים = 2 + ק"מ) — אחד בפריים גם בלי אשראי: במחשב איטי הוא חיכה שניות
      for (let i = 0; i < n && q.length && (credit > 0 || (i === 0 && q[0].prio < 2.06)); i++) {
        const t0 = performance.now();
        const j = q.shift(); if (j.drop) { i--; continue; }
        try {
          if (j.img) { blit(j.cell, j.img); if (j.img.close) j.img.close(); }
          else {
            const [, , w, h] = j.cell; const c = work(w, h), g = c.getContext('2d');
            g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.direction = 'rtl';
            j.draw(g, w, h); blit(j.cell, c);
          }
          if (j.done) j.done();
        } catch (e) { /* תא אחד שנכשל לא עוצר את האטלס */ }
        credit -= performance.now() - t0;
      }
      if (cpu && dirtyCpu && performance.now() - lastCpu > 1000) { dirtyCpu = false; lastCpu = performance.now(); tex.needsUpdate = true; }
    },
    stats: () => ({ gpu: !!gpu, uploads, mb: Math.round(bytes / 1e5) / 10, queue: q.length }),
    dispose() { if (gpu) gpu.dispose(); else tex.dispose(); },
  };
}
