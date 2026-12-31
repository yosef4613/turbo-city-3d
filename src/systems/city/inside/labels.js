// פנים — אטלס השלטים של מבנה אחד (שלט המותג, מחירון, מחלקות, פוסטרים). תאים מקבלים מקום מיד (uv ידוע בזמן הבנייה),
// והציור עצמו נעשה אחר כך במנות (texture() — generator). הלוגואים — של שלטי העיר (env.brands), מוזרקים ב-setBrands.
import * as THREE from 'three';

const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif';
let BR = null;
export const setBrands = (b) => { BR = b; };
export const loadLogos = (files = ['city_0.js', 'city_1.js', 'city_2.js', 'street.js']) => (BR && BR.loadFiles ? BR.loadFiles(files).catch(() => null) : Promise.resolve(null));
export const loadArt = (id) => (BR && BR.loadArt ? BR.loadArt(id).catch(() => false) : Promise.resolve(false));
export const brandMeta = (id) => (BR && BR.brandMeta ? BR.brandMeta(id) : null);
export const deep = (id, d = '#1f3b4d') => { const m = brandMeta(id); return (m && m.colors && m.colors.deep) || d; };
export const accent = (id, d = '#ffe08a') => { const m = brandMeta(id); return (m && m.colors && m.colors.accent) || d; };
export const drawBrand = (...a) => (BR && BR.drawBrand ? BR.drawBrand(...a) : false);

export function rr(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
/** טקסט עברי שמתכווץ לרוחב maxW; y — אמצע השורה */
export function text(g, str, x, y, maxW, size, color, align = 'right', weight = 700) {
  g.save(); g.direction = 'rtl'; g.textAlign = align; g.textBaseline = 'middle';
  let s = size; do { g.font = `${weight} ${s}px ${FONT}`; if (g.measureText(str).width <= maxW) break; s -= 2; } while (s > 8);
  g.fillStyle = color; g.fillText(str, x, y); g.restore();
}
/** שלט המותג של חנות (לוגו + שם) — אותו ציור של שלטי העיר */
export function shopSign(g, id, w, h, name) {
  if (BR && BR.drawShopSign && brandMeta(id)) { const k = h / 74; g.save(); g.scale(k, k); BR.drawShopSign(g, id, 0, 0, w / k, h / k); g.restore(); return; } // הציור של העיר מוגבל לגופן 44 — בקנה מידה, כדי שהשם ימלא את השלט
  g.fillStyle = '#1f3b4d'; g.fillRect(0, 0, w, h); text(g, name || id, w / 2, h / 2 + 2, w - 20, h * 0.55, '#fff', 'center', 800);
}
/** שלט מחלקה: רקע, טקסט, שורה משנית */
export function plate(g, w, h, main, sub, bg = '#1d2b36', fg = '#ffffff', ac = '#f2c230') {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = ac; g.fillRect(0, h - Math.max(4, h * 0.06), w, Math.max(4, h * 0.06));
  if (sub) { text(g, main, w / 2, h * 0.38, w * 0.92, h * 0.46, fg, 'center', 800); text(g, sub, w / 2, h * 0.74, w * 0.92, h * 0.22, ac, 'center', 600); } else text(g, main, w / 2, h * 0.5, w * 0.92, h * 0.58, fg, 'center', 800);
}
/** מחירון: [[שם, מחיר]…] על לוח כהה (או גיר) */
export function menuBoard(g, w, h, items, o = {}) {
  { const n = parseInt(String(o.ac || '').slice(1), 16) || 0; if (((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 < 130) o = { ...o, ac: '#f2c230' }; } // צבע מותג כהה — לא קריא על הלוח
  g.fillStyle = o.bg || '#15181c'; g.fillRect(0, 0, w, h);
  g.strokeStyle = o.frame || '#8a5a30'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
  let y = 24;
  if (o.title) { text(g, o.title, w / 2, y + 26, w - 60, 46, o.ac || '#f2c230', 'center', 800); y += 62; }
  const n = Math.min(items.length, o.max || 8), st = Math.min(56, (h - y - 18) / Math.max(1, n));
  for (let i = 0; i < n; i++) { const yy = y + st * (i + 0.5); text(g, items[i][0], w - 28, yy, w * 0.64, st * 0.68, '#f4f1e6', 'right', 600); text(g, '₪' + items[i][1], 28, yy, 130, st * 0.72, o.ac || '#f2c230', 'left', 800); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(24, yy + st * 0.46, w - 48, 1.5); }
}
/** פוסטר פרסומת (בלי דמויות): צבע, כותרת, שורה, ציור קטן */
export function poster(g, w, h, title, line, c1, c2, art) {
  const q = g.createLinearGradient(0, 0, w * 0.4, h); q.addColorStop(0, c1); q.addColorStop(1, c2); g.fillStyle = q; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.arc(w * 0.5, h * 0.6, w * 0.4, 0, 7); g.fill();
  if (art) { g.save(); g.translate(w / 2, h * 0.58); art(g, w * 0.32); g.restore(); }
  text(g, title, w / 2, h * 0.13, w * 0.9, h * 0.12, '#ffffff', 'center', 900); if (line) text(g, line, w / 2, h * 0.92, w * 0.9, h * 0.065, '#fff6d8', 'center', 700);
  g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16);
}

/** early — RegExp: שמות השלטים שרואים מיד בכניסה. כל השאר מצוירים אחרי שנכנסו (S.after), שלט אחד בכל פעם. בלי early — הכול לפני */
export function createLabels(W = 1024, H = 1024, early = null) {
  const cells = [], byName = new Map(), shelves = [];
  let top = 0, tex = null, until = Infinity;
  function alloc(w, h) {
    let best = null;
    for (const s of shelves) if (s.h >= h && s.h <= Math.max(h * 1.9, h + 30) && s.x + w <= W && (!best || s.h < best.h)) best = s;
    if (!best) { if (top + h > H) return null; best = { x: 0, y: top, h }; shelves.push(best); top += h + 2; }
    const r = [best.x, best.y]; best.x += w + 2; return r;
  }
  return {
    /** תא: draw(g, w, h) — מצייר ב-0..w, ‏0..h. אותו שם = אותו תא */
    cell(name, w, h, draw) {
      if (byName.has(name)) return name;
      const p = alloc(w, h);
      if (!p) { console.warn('[inside] אטלס השלטים מלא: ' + name); byName.set(name, null); return name; }
      const c = { name, x: p[0], y: p[1], w, h, draw }; cells.push(c); byName.set(name, c); return name;
    },
    uv(name) { const c = byName.get(name); if (!c) return null; return [(c.x + 0.6) / W, 1 - (c.y + c.h - 0.6) / H, (c.x + c.w - 0.6) / W, 1 - (c.y + 0.6) / H]; },
    ratio(name) { const c = byName.get(name); return c ? c.w / c.h : 1; },
    get used() { return top; }, get until() { return until; }, get count() { return cells.length; }, H,
    * texture(S = null) {
      const cv = document.createElement('canvas'); cv.width = W; cv.height = Math.max(256, Math.min(H, Math.ceil(top / 256) * 256));
      const k = H / cv.height; if (k !== 1) cv.height = H; // גובה קבוע (ה-uv כבר חושבו)
      const g = cv.getContext('2d'); g.fillStyle = '#23262b'; g.fillRect(0, 0, W, H); yield;
      const paint = (g, c, x, y) => { g.save(); g.beginPath(); g.rect(x, y, c.w, c.h); g.clip(); g.clearRect(x, y, c.w, c.h); g.translate(x, y); try { c.draw(g, c.w, c.h); } catch (e) { console.warn('[inside] שלט ' + c.name + ': ' + e.message); } g.restore(); };
      const late = early && S && !S.sync && S.after && S.patch ? cells.filter((c) => !early.test(c.name)) : [];
      // (r7-fast) לוגו כבד מצויר ב-Worker: מעבר ראשון שולח אותו, ואחרי שהוא מוכן התא מצויר שוב
      const two = S && !S.sync && BR && BR.deferLogos;
      function* put(g, c, x, y) { const w = two ? BR.deferLogos(() => paint(g, c, x, y)) : (paint(g, c, x, y), null); if (w) { yield w; BR.readyLogos(() => paint(g, c, x, y)); } yield; }
      for (const c of cells) if (!late.includes(c)) yield* put(g, c, c.x, c.y);
      until = late.length ? Math.max(0, ...cells.filter((c) => !late.includes(c)).map((c) => c.y + c.h)) : Infinity; // עד איזו שורה צריך להעלות עכשיו
      if (late.length) S.after(function* () {
        for (let i = 0; i < late.length; i++) {
          const c = late[i], q = document.createElement('canvas'); q.width = c.w; q.height = c.h; yield* put(q.getContext('2d'), c, 0, 0);
          if (!tex) return; g.drawImage(q, c.x, c.y); S.patch(tex, q, c.x, c.y, i === late.length - 1); yield;
        }
      });
      tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return tex;
    },
    dispose() { if (tex) tex.dispose(); tex = null; },
  };
}
