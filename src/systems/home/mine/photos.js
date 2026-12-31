// התמונות של השחקן כציור לכרטיס במסך הבחירה: בכרטיס — המוקטנת, על כל השטח; ובתמונה הגדולה — המקור, ביחס שלו, בתוך המסגרת שבה היא תיתלה.
export function cover(g, bmp, x, y, w, h) { const k = Math.max(w / bmp.width, h / bmp.height), sw = w / k, sh = h / k; g.drawImage(bmp, (bmp.width - sw) / 2, (bmp.height - sh) / 2, sw, sh, x, y, w, h); }
const BIG = 420;
// קיר, מסגרת עץ ופספרטו; pic(g, x, y, w, h) מצייר בפנים. ratio — רוחב לגובה של מה שבתוך המסגרת
function onWall(c, ratio, pic) {
  const g = c.getContext('2d'), W = c.width, H = c.height, s = g.createRadialGradient(W / 2, H * 0.1, 0, W / 2, H * 0.4, Math.max(W, H) * 0.8); s.addColorStop(0, '#f1e9d8'); s.addColorStop(1, '#b9ab90'); g.fillStyle = s; g.fillRect(0, 0, W, H); g.fillStyle = '#e4d9c2'; g.fillRect(0, H * 0.9, W, H * 0.1); g.fillStyle = 'rgba(90,70,40,.25)'; g.fillRect(0, H * 0.9, W, 3);
  const f = Math.min(W, H) * 0.05, w = Math.min(W * 0.88 - f * 2, (H * 0.8 - f * 2) * ratio), h = w / ratio, x = (W - w) / 2, y = (H * 0.9 - h) / 2;
  g.save(); g.shadowColor = 'rgba(40,25,10,.5)'; g.shadowBlur = f * 1.2; g.shadowOffsetY = f * 0.5; g.fillStyle = '#7a4e2a'; g.fillRect(x - f, y - f, w + f * 2, h + f * 2); g.restore();
  const b = g.createLinearGradient(0, y - f, 0, y + h + f); b.addColorStop(0, '#a87443'); b.addColorStop(0.5, '#7d5230'); b.addColorStop(1, '#5d3a1f'); g.fillStyle = b; g.fillRect(x - f, y - f, w + f * 2, h + f * 2); g.strokeStyle = 'rgba(255,225,170,.4)'; g.lineWidth = Math.max(1, f * 0.08); g.strokeRect(x - f * 0.8, y - f * 0.8, w + f * 1.6, h + f * 1.6); g.fillStyle = '#2b1b0e'; g.fillRect(x - 2, y - 2, w + 4, h + 4); pic(g, x, y, w, h);
}
export function photoArt(A, p, at = null) {
  return { draw(c) {
    const g = c.getContext('2d'), big = c.width > BIG; if (!big) { g.fillStyle = '#2a3138'; g.fillRect(0, 0, c.width, c.height); }
    const put = async (store) => { const b = await A.pics.blob(p.id, store); if (!b) return false; const m = await createImageBitmap(b); g.imageSmoothingQuality = 'high'; if (big) onWall(c, at ? at.w / at.h : m.width / m.height, (q, x, y, w, h) => cover(q, m, x, y, w, h)); else cover(g, m, 0, 0, c.width, c.height); m.close(); return true; };
    if (big) put('full').then((ok) => ok || put('thumb')).catch(() => put('thumb').catch(() => {})); else put('thumb').catch(() => {});
  } };
}
/** הנוף שבא עם הבית: שמיים, שמש, הרים וגבעות */
export function sceneArt(at = null) {
  const pic = (g, x, y, w, h) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#5fa8d8'); s.addColorStop(1, '#d8ecf2'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#f6e6a8'; g.beginPath(); g.arc(w * 0.3, h * 0.26, h * 0.075, 0, 7); g.fill(); for (const [c, P] of [['#8d9bad', [[0, 0.6], [0.2, 0.38], [0.42, 0.62], [0.66, 0.34], [1, 0.62]]], ['#5f9a4a', [[0, 0.72], [0.3, 0.6], [0.62, 0.74], [1, 0.58]]], ['#3f7a35', [[0, 0.9], [0.45, 0.74], [1, 0.86]]]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (const [a, b] of P) g.lineTo(a * w, b * h); g.lineTo(w, h); g.fill(); } g.restore(); };
  return { draw(c) { if (c.width > BIG) onWall(c, at ? at.w / at.h : 1.5, pic); else pic(c.getContext('2d'), 0, 0, c.width, c.height); } };
}
