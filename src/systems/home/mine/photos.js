// התמונות של השחקן כציור לכרטיס במסך הבחירה: קודם המוקטנת, ולתמונה הגדולה — המקור. ממלא את כל השטח.
export function cover(g, bmp, x, y, w, h) { const k = Math.max(w / bmp.width, h / bmp.height), sw = w / k, sh = h / k; g.drawImage(bmp, (bmp.width - sw) / 2, (bmp.height - sh) / 2, sw, sh, x, y, w, h); }
export function photoArt(A, p) {
  return { draw(c) {
    const g = c.getContext('2d'); g.fillStyle = '#2a3138'; g.fillRect(0, 0, c.width, c.height);
    const put = async (store) => { const b = await A.pics.blob(p.id, store); if (!b) return false; const m = await createImageBitmap(b); cover(g, m, 0, 0, c.width, c.height); m.close(); return true; };
    put('thumb').then(() => (c.width > 500 ? put('full') : true)).catch(() => {});
  } };
}
