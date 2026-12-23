// הכניסה מבחוץ — נבנית לתוך הגאומטריה של העיר (env.geo): אפס קריאות ציור נוספות. סגנונות: 'glass' (חופה ודלתות זכוכית), 'bay' (מפרץ אמבולנסים
// רחב עם חופה), 'plain' (דלת וגגון), 'garage' (שער גלילה ודלת צד). הצבעים: d.color (המסגרת), d.accent (פס זוהר), d.label (שלט).
import * as THREE from 'three';
import { col } from '../geo.js';
import { K } from '../materials.js';

const P = [K.PLAIN, 0, 3, 0], GL = [K.GLOW, 0, 3, 0], LAMP = [K.LAMP, 0, 3, 0];
export function drawEntrance(env, pl, d) {
  if (!Number.isFinite(d.wx)) return;
  const g = env.geo(d.wx, d.wz, 'walls'), ang = Math.atan2(-d.nx, d.nz) , ux = Math.cos(ang), uz = Math.sin(ang), y0 = env.H(d.wx + d.nx * 1.2, d.wz + d.nz * 1.2);
  const at = (u, o) => [d.wx + ux * u + d.nx * o, d.wz + uz * u + d.nz * o];
  const box = (u, o, y, w, dp, h, c, par = P, opt) => { const [x, z] = at(u, o); g.box(x, y0 + y, z, w, dp, h, ang, col(c), par, opt); };
  const kind = d.kind || 'glass', W = d.w || (kind === 'bay' ? 9 : kind === 'plain' ? 2 : 4.4), fr = d.color || '#2b3a4a', ac = d.accent || '#ffe2a6', H = kind === 'bay' ? 3.6 : 2.7;
  // החלל המואר שרואים מבעד לדלת, והמסגרת
  box(0, 0.04, 0, W, 0.1, H, '#f3dcae', GL); for (const s of [-1, 1]) box(s * (W / 2 + 0.1), 0.12, 0, 0.24, 0.34, H + 0.2, fr); box(0, 0.12, H, W + 0.44, 0.34, 0.24, fr);
  const n = kind === 'plain' ? 1 : Math.max(2, Math.round(W / 1.1)); for (let i = 0; i <= n; i++) box(-W / 2 + (W * i) / n, 0.13, 0, 0.07, 0.1, H, fr); box(0, 0.13, 1.02, W, 0.08, 0.07, fr);
  for (let i = 0; i < n; i++) box(-W / 2 + (W * (i + 0.5)) / n, 0.1, 0.02, W / n - 0.1, 0.05, 0.98, kind === 'plain' ? '#6d4a2e' : '#7fa3b4');
  // חופה עם תאורה מתחת
  const dep = d.depth || (kind === 'bay' ? 5.2 : kind === 'plain' ? 1.2 : 2.6), CW = W + (kind === 'bay' ? 1.6 : 1.4), yC = H + 0.3; box(0, dep / 2 + 0.1, yC, CW, dep, 0.26, d.canopy || fr); box(0, dep + 0.12, yC + 0.05, CW + 0.04, 0.06, 0.16, ac, GL); box(0, dep / 2 + 0.1, yC - 0.05, CW * 0.7, dep * 0.5, 0.06, '#fff6df', LAMP, { noTop: true, bottom: true });
  if (kind !== 'plain') for (const s of [-1, 1]) box(s * (CW / 2 - 0.25), dep - 0.15, 0, 0.2, 0.2, yC, fr);
  box(0, 1.0, 0.0, W * 0.9, 1.7, 0.03, '#3b3f44');
  if (d.label && env.signBoard) {
    const c = document.createElement('canvas'), cell = env.signBoard.cell(512, 96, (x, w, h) => { x.fillStyle = d.labelBg || fr; x.fillRect(0, 0, w, h); x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = d.labelFg || '#ffffff'; let fs = h * 0.66; const F = '"Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif'; x.font = `800 ${fs}px ${F}`; const tw = x.measureText(d.label).width; if (tw > w * 0.92) x.font = `800 ${(fs * w * 0.92) / tw}px ${F}`; x.fillText(d.label, w / 2, h / 2 + 2); }, 512); void c;
    const sw = Math.min(CW * 0.8, 5), sh = (sw * 96) / 512, [x, z] = at(0, dep + 0.2); env.signBoard.add(cell, new THREE.PlaneGeometry(sw, sh), x, y0 + yC + 0.3 + sh / 2, z, Math.atan2(d.nx, d.nz), [0.6, 0.9]);
  }
}
