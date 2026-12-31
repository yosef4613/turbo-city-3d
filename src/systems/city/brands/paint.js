// ציור חלק של מותג/סמל לתוך תא (משותף ל-Worker ולחוט הראשי כגיבוי).
// job: { kind: 'rects' | 'tcb', part, w, h, bg, pad (0..0.5), fit: 'contain' | 'cover', trim (חיתוך שוליים לבנים) }
// kind 'exact' (r4-load, pre.js): נתיבי TCB במלבן מדויק (x, y, bw, bh — גם שבר פיקסל), על רקע שקוף
//   או { kind: 'ad', form: 'side' | 'truck' | 'rear', brand } — פרסומת לאוטובוס/משאית שמצוירת בקוד (ads.js)
import { drawSide, drawTruck, drawRear } from './ads.js';

/** kind 'cell' (art.js): הלוגו במלבן x,y,w,h (פיקסלים, גם שבר) של טקסטורה W×H → הפיקסלים שלו בכל רמת הקטנה, רק מה שבתוך המלבן כולו */
export function renderCell(job, { drawFine, mk }) {
  const levels = [], { part, W, H, x, y, w, h } = job;
  for (let k = 0; k < job.levels; k++) {
    const sx = Math.max(1, W >> k) / W, sy = Math.max(1, H >> k) / H, x0 = Math.ceil(x * sx - 1e-6), y0 = Math.ceil(y * sy - 1e-6), nw = Math.floor((x + w) * sx + 1e-6) - x0, nh = Math.floor((y + h) * sy + 1e-6) - y0;
    if (nw < 1 || nh < 1) break;
    const c = mk(nw, nh), g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.fillStyle = part.L[0][0]; g.fillRect(0, 0, nw, nh); drawFine(g, part, x * sx - x0, y * sy - y0, w * sx, h * sy, 'contain', (a, b) => mk(a, b, 'c'));
    levels.push({ k, x: x0, y: y0, w: nw, h: nh, data: new Uint8Array(g.getImageData(0, 0, nw, nh).data.buffer) });
  }
  return { levels };
}
export function render(g, job, { texture, drawFine, mk }) {
  if (job.kind === 'exact') { drawFine(g, job.part, job.x, job.y, job.bw, job.bh, job.fit, mk); return; }
  const { w, h } = job, pad = job.pad || 0;
  if (job.kind === 'ad') { (job.form === 'rear' ? drawRear : job.form === 'truck' ? drawTruck : drawSide)(g, w, h, job.brand); return; }
  g.fillStyle = job.bg || '#ffffff'; g.fillRect(0, 0, w, h);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  const bx = w * pad, by = h * pad, bw = w - 2 * bx, bh = h - 2 * by;
  if (job.kind === 'tcb') {
    drawFine(g, job.part, bx, by, bw, bh, job.fit || 'contain', mk);
    return;
  }
  const src = texture(job.part);
  let sx = 0, sy = 0, sw = src.width, sh = src.height;
  if (job.trim) {
    const d = src.getContext('2d').getImageData(0, 0, sw, sh).data;
    let x0 = sw, x1 = -1, y0 = sh, y1 = -1;
    for (let y = 0; y < sh; y += 2) for (let x = 0; x < sw; x += 2) {
      const i = (y * sw + x) * 4;
      if (d[i + 3] > 20 && (d[i] < 232 || d[i + 1] < 232 || d[i + 2] < 232)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 > x0) { sx = x0; sy = y0; sw = x1 - x0 + 1; sh = y1 - y0 + 1; }
  }
  const k = job.fit === 'cover' ? Math.max(bw / sw, bh / sh) : Math.min(bw / sw, bh / sh);
  const dw = sw * k, dh = sh * k;
  // הקטנה בשלבים (חצי בכל פעם) — חד יותר מהקטנה אחת גדולה של 720→200
  let img = src, iw = sw, ih = sh, ix = sx, iy = sy;
  while (iw > dw * 2.2 && mk) {
    const c = mk(Math.ceil(iw / 2), Math.ceil(ih / 2)), cg = c.getContext('2d');
    cg.imageSmoothingEnabled = true; cg.imageSmoothingQuality = 'high';
    cg.drawImage(img, ix, iy, iw, ih, 0, 0, c.width, c.height);
    img = c; ix = 0; iy = 0; iw = c.width; ih = c.height;
  }
  g.save(); g.beginPath(); g.rect(bx, by, bw, bh); g.clip();
  g.drawImage(img, ix, iy, iw, ih, bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh);
  g.restore();
}
