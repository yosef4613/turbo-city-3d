// דיג — האטלס: כל 24 הדגים מצוירים בקוד, פיקסל אחרי פיקסל (בלי קנבס ובלי קובצי תמונה), בטקסטורה אחת של 2048×1024.
// תא לכל מין: 512×170 — למעלה הגוף (u לאורך הגוף מהחרטום, v מהבטן לגב; שני הצדדים זהים), למטה פס הסנפירים
// (גב 0–0.5, זנב 0.5–0.75, השאר 0.75–1; לאורך הבסיס, והגובה מהבסיס לקצה). האלפא — כמה כסוף (mat.js).
// הציור מחולק לשורות: bakeStep(deadline) רץ בזמן פנוי; מין שצריך אותו מיד נצבע במקום (ensureCell).
import * as THREE from 'three';
import { SPECIES, IDS } from './species.js';

export const AW = 2048, AH = 1024, CW = 512, CH = 170, BODY_H = 124, FIN_Y = 127, FIN_H = 42;
let tex = null, data = null;
const done = new Set();
let job = null;

export const cellOf = (k) => [(k % 4) * CW, Math.floor(k / 4) * CH];
// uv של נקודה על הגוף / על סנפיר (band: 0 גב, 1 זנב, 2 אחר)
export function bodyUV(k, u, v) { const [x, y] = cellOf(k); return [(x + 1.5 + u * (CW - 3)) / AW, (y + 1.5 + v * (BODY_H - 3)) / AH]; }
export function finUV(k, band, u, v) { const [x, y] = cellOf(k), b0 = [0, 256, 384][band], w = [256, 128, 128][band]; return [(x + b0 + 1.5 + u * (w - 3)) / AW, (y + FIN_Y + 1.5 + v * (FIN_H - 3)) / AH]; }

export function atlasTexture() {
  if (tex) return tex;
  data = new Uint8Array(AW * AH * 4).fill(255);
  for (let i = 3; i < data.length; i += 4) data[i] = 0;
  tex = new THREE.DataTexture(data, AW, AH, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.name = 'fishing-atlas'; tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
function* paintCell(k) {
  const sp = SPECIES[IDS[k]], [x0, y0] = cellOf(k), out = [0, 0, 0, 0], f2 = [0, 0, 0, 0];
  const put = (x, y) => { const o = (y * AW + x) * 4; for (let q = 0; q < 4; q++) data[o + q] = out[q] <= 0 ? 0 : out[q] >= 1 ? 255 : Math.round(out[q] * 255); };
  for (let y = 0; y < CH; y++) {
    if (y < FIN_Y) { const v = Math.min(1, Math.max(0, (y - 1) / (BODY_H - 3))); for (let x = 0; x < CW; x++) { const u = Math.min(1, Math.max(0, (x - 1) / (CW - 3))); sp.paint(u, v, out, sp); if (u > 0.93 && sp.tail) { // העור נמוג אל בסיס הזנב
          const t = (u - 0.93) / 0.07, k2 = t * t * (3 - 2 * t); f2[3] = 0; sp.fin(1, 0.5 + (v - 0.5) * 0.9, 0.02, f2, sp); for (let q = 0; q < 4; q++) out[q] += (f2[q] - out[q]) * k2; } put(x0 + x, y0 + y); } }
    else {
      const v = Math.min(1, Math.max(0, (y - FIN_Y - 1) / (FIN_H - 3)));
      for (let x = 0; x < CW; x++) { const b = x < 256 ? 0 : x < 384 ? 1 : 2, w = b ? 128 : 256, u = Math.min(1, Math.max(0, (x - [0, 256, 384][b] - 1) / (w - 3))); out[3] = 0; sp.fin(b, u, v, out, sp); put(x0 + x, y0 + y); }
    }
    if (y % 6 === 5) yield;
  }
}
// צובע מיד את המין הזה (אם עוד לא)
export function ensureCell(k) {
  atlasTexture();
  if (done.has(k)) return;
  for (const _ of paintCell(k)) { /* הכול */ }
  done.add(k); tex.needsUpdate = true;
}
function* all() { for (let k = 0; k < IDS.length; k++) if (!done.has(k)) { yield* paintCell(k); done.add(k); } }
// צעד רקע עד deadline ‏(performance.now); מחזיר true כל עוד נשארה עבודה. ההעלאה לכרטיס — פעם אחת, בסוף
export function bakeStep(deadline) {
  atlasTexture();
  if (done.size === IDS.length && !job) return false;
  if (!job) job = all();
  do { if (job.next().done) { job = null; tex.needsUpdate = true; return false; } } while (performance.now() < deadline);
  return true;
}
export const baked = () => done.size === IDS.length;
export function disposeAtlas() { if (tex) tex.dispose(); tex = null; data = null; job = null; done.clear(); }
