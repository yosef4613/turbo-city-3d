// טרסת האבן בקצות העולם (r8-north): גדר אבנים נמוכה ורציפה לפני חגורת היער, כדי שיראו למה אי אפשר להמשיך.
// הקו — shared/world_edge.js (edgeLine). שכבת הפרטים של העיר (env.detail): נבנית רק מקרוב, ובכיכר לא עולה כלום.
import { PL, C, mul, blob } from '../parks/prims.js';
import { edgeLine } from '../../../shared/world_edge.js';

const h2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export function buildEdge(env, wet) {
  const base = C('#A8997C'), tone = ['#C9BB9C', '#B7A684', '#D6CAAE', '#A39373'].map(C); let n = 0, job = [];
  const flush = () => { if (!job.length) return; const L = job, m = L[L.length >> 1]; job = []; env.detail(m[0], m[1], (g) => { for (const p of L) piece(g, p); }, true); };
  function piece(g, [ax, az, bx, bz, id]) {
    const l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l, ang = Math.atan2(uz, ux), ya = env.H(ax, az), yb = env.H(bx, bz), lo = Math.min(ya, yb) - 0.4, mx = (ax + bx) / 2, mz = (az + bz) / 2;
    g.box(mx, lo, mz, l + 0.1, 0.62, 0.4 + 0.5 + Math.abs(ya - yb) * 0.6, ang, mul(base, 0.9 + 0.15 * h2(id, 1)), PL);
    for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6 + (h2(id, i) - 0.5) * 0.06, r = 0.36 + 0.14 * h2(i, id), y = ya + (yb - ya) * t; blob(g, ax + (bx - ax) * t - uz * (h2(id, i + 9) - 0.5) * 0.3, y + 0.28 + 0.2 * h2(id, i + 20), az + (bz - az) * t + ux * (h2(id, i + 9) - 0.5) * 0.3, r, 0.5 + 0.25 * h2(id, i + 30), r * 0.9, () => h2(id * 3, i), mul(tone[(id + i) % 4], 0.9 + 0.2 * h2(i, id + 5)), 6, 0.68); }
  }
  for (const L of edgeLine()) { for (let i = 0; i + 1 < L.length; i++) { const a = L[i], b = L[i + 1]; if (wet(a[0], a[1]) || wet(b[0], b[1])) { flush(); continue; } job.push([a[0], a[1], b[0], b[1], ++n]); if (job.length >= 8) flush(); } flush(); }
  return n;
}
