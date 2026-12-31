// בית השכן (גרסה 7) — קורא את קובצי הנתונים שלנו (data/home/n7_*.nv; הכותב: tools/neighbor7/mesh.mjs · pack).
// הקובץ: '^' + ‏NV64 ← deflate-raw ← [אורך הכותרת, JSON, מערכים]. כל ערוץ נשמר בנפרד, כהפרשים (זיגזג), בית אחר בית.
// טהור: רץ גם ב-Worker (core/interior_jobs.js). DecompressionStream אסינכרוני, ולכן ההכנה לבדיקות סינכרוניות — ב-init.
import { isNoWords, decodeNoWords } from '../../../shared/nowords.js';

const NV64 = 'bcdfghjklmnpqrstvwzBCDFGHJKLMNPQRSTVWZ26789-_.~!*()$@#%&;:,=|?]+';
const LUT = new Int8Array(128).fill(-1);
for (let i = 0; i < 64; i++) LUT[NV64.charCodeAt(i)] = i;

// בבנייה הקובץ מקודד מחדש בלי אותיות סמוכות ('~'…, shared/nowords.js); בפיתוח ובבדיקות — '^' + ‏NV64 כמו במאגר
function bytes(text) {
  if (isNoWords(text)) return decodeNoWords(text);
  let e = text.length; while (e > 1 && (text.charCodeAt(e - 1) > 127 || LUT[text.charCodeAt(e - 1)] < 0)) e--;
  const z = new Uint8Array(((e - 1) * 3) >> 2);
  for (let i = 1, o = 0, acc = 0, bits = 0; i < e; i++) { const v = LUT[text.charCodeAt(i)]; if (v < 0) throw new Error('n7: תו לא חוקי'); acc = ((acc << 6) | v) & 0xffffff; bits += 6; if (bits >= 8) { bits -= 8; z[o++] = (acc >> bits) & 255; } }
  return z;
}
export async function openPack(text) {
  const z = bytes(text);
  const u = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  const h = u[0] | (u[1] << 8) | (u[2] << 16) | (u[3] << 24), H = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + h))), at = 4 + h, A = {};
  for (const [name, n, k, w, d, off] of H.A) A[name] = { n, k, w, d, off: at + off };
  return { H, A, u };
}
// מערך אחד → אל Type (Int32Array, Float32Array…). f(v) — המרה; signed — הערכים המקוריים שליליים/חיוביים
export function read(P, name, Type, { signed = true, f = null } = {}) {
  const a = P.A[name], { n, k, w, d, off } = a, u = P.u, out = new Type(n * k), M = w === 1 ? 256 : w === 2 ? 65536 : 16777216, H = M / 2;
  for (let c = 0; c < k; c++) {
    const b = off + c * n * w; let p = 0;
    for (let i = 0; i < n; i++) {
      let v = u[b + i]; if (w > 1) v |= u[b + n + i] << 8; if (w > 2) v |= u[b + 2 * n + i] << 16;
      if (d) { v = v & 1 ? -((v + 1) >> 1) : v >> 1; p = (p + v) & (M - 1); v = p; }
      if (signed && v >= H) v -= M;
      out[i * k + c] = f ? f(v) : v;
    }
  }
  return out;
}
export function readIndex(P, name, count) {
  const a = P.A[name], { n, off } = a, u = P.u, out = count > 65535 ? new Uint32Array(n) : new Uint16Array(n); let h = 0;
  for (let i = 0; i < n; i++) { const v = u[off + i] | (u[off + n + i] << 8) | (u[off + 2 * n + i] << 16), q = h - v; if (!v) h++; out[i] = q; }
  return out;
}
