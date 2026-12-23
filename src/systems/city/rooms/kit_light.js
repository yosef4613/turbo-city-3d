// ערכת החדרים — האור האפוי: טקסטורה אחת לקומה (8 פיקסלים למטר, מבט מלמעלה). מחושבת פעם אחת בבנייה, בקנבס:
//   R — אור המנורות (שורש), G — אור יום מהחלונות (שורש), B — צל מגע מתחת לרהיטים ולאורך הקירות, A — המנורות עצמן (להשתקפות ברצפה).
// כל המשטחים (רצפה, קיר, רהיט) דוגמים אותה לפי המיקום שלהם — כתמי אור ופינות חשוכות בלי אף אור חי ובלי פיצול משטחים.
import * as THREE from 'three';

const PPM = 8, MAXPX = 1536;
export async function bakeStorey(S, pause = async () => {}) {
  const pad = 1;
  const x0 = S.x0 - pad, z0 = S.z0 - pad, w = S.x1 - S.x0 + pad * 2, d = S.z1 - S.z0 + pad * 2;
  const k = Math.min(PPM, MAXPX / Math.max(w, d));
  const W = Math.max(8, Math.ceil(w * k)), H = Math.max(8, Math.ceil(d * k));
  const X = (x) => (x - x0) * k, Z = (z) => (z - z0) * k;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true });
  const grab = () => g.getImageData(0, 0, W, H).data;
  const reset = (c) => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = c; g.fillRect(0, 0, W, H); };
  const v = (a) => { const n = Math.round(Math.max(0, Math.min(1, a)) * 255); return `rgb(${n},${n},${n})`; };
  const clipRoom = (r) => { g.save(); g.beginPath(); g.rect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * k, (r.z1 - r.z0) * k); g.clip(); };

  // 1) המנורות
  reset('#000');
  for (const r of S.rooms) {
    clipRoom(r);
    g.fillStyle = v(0.44 * r.light); g.fillRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * k, (r.z1 - r.z0) * k);
    g.globalCompositeOperation = 'lighter';
    for (const l of r.lampList) {
      const R = (l.range || 2.7) * k, cx = X(l.x), cz = Z(l.z), a = 0.31 * (l.power ?? 1) * r.light;
      const gr = g.createRadialGradient(cx, cz, 0, cx, cz, R);
      gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.35, `rgba(255,255,255,${a * 0.62})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(cx - R, cz - R, R * 2, R * 2);
    }
    g.globalCompositeOperation = 'multiply';
    // הצללה בפינות לאורך הקירות (לא בפתחים הפתוחים)
    const edge = (ax, az, bx, bz, nx, nz, dep, dark) => {
      const gr = g.createLinearGradient(X(ax), Z(az), X(ax + nx * dep), Z(az + nz * dep));
      gr.addColorStop(0, v(dark)); gr.addColorStop(0.3, v(1 - (1 - dark) * 0.45)); gr.addColorStop(1, '#fff');
      g.fillStyle = gr; g.fillRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * k, (r.z1 - r.z0) * k);
      void bx; void bz;
    };
    const dep = Math.min(1.4, Math.min(r.x1 - r.x0, r.z1 - r.z0) * 0.4);
    if (!r.openSides.s) edge(r.x0, r.z1, r.x1, r.z1, 0, -1, dep, 0.74);
    if (!r.openSides.n) edge(r.x0, r.z0, r.x1, r.z0, 0, 1, dep, 0.74);
    if (!r.openSides.w) edge(r.x0, r.z0, r.x0, r.z1, 1, 0, dep, 0.74);
    if (!r.openSides.e) edge(r.x1, r.z0, r.x1, r.z1, -1, 0, dep, 0.74);
    g.restore();
  }
  // מעבר רך בפתחי הדלתות
  g.globalCompositeOperation = 'source-over';
  for (const p of S.doors) { const R = (p.w * 0.75) * k; const gr = g.createRadialGradient(X(p.x), Z(p.z), 0, X(p.x), Z(p.z), R); gr.addColorStop(0, 'rgba(140,140,140,.7)'); gr.addColorStop(1, 'rgba(140,140,140,0)'); g.fillStyle = gr; g.fillRect(X(p.x) - R, Z(p.z) - R, 2 * R, 2 * R); }
  const A = grab();

  await pause();
  // 2) אור יום מהחלונות
  reset('#000');
  for (const r of S.rooms) {
    if (!r.winList.length && !r.sky) continue;
    clipRoom(r);
    if (r.sky) { g.fillStyle = v(0.7); g.fillRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * k, (r.z1 - r.z0) * k); }
    else { g.fillStyle = v(0.16); g.fillRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * k, (r.z1 - r.z0) * k); }
    g.globalCompositeOperation = 'lighter';
    for (const q of r.winList) {
      const len = 4.6, hw = q.w / 2, sp = 1.1;
      const tx = -q.nz, tz = q.nx;
      const gr = g.createLinearGradient(X(q.x), Z(q.z), X(q.x + q.nx * len), Z(q.z + q.nz * len));
      gr.addColorStop(0, 'rgba(255,255,255,.5)'); gr.addColorStop(0.5, 'rgba(255,255,255,.26)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath();
      g.moveTo(X(q.x + tx * hw), Z(q.z + tz * hw)); g.lineTo(X(q.x - tx * hw), Z(q.z - tz * hw));
      g.lineTo(X(q.x - tx * (hw + sp) + q.nx * len), Z(q.z - tz * (hw + sp) + q.nz * len)); g.lineTo(X(q.x + tx * (hw + sp) + q.nx * len), Z(q.z + tz * (hw + sp) + q.nz * len));
      g.closePath(); g.fill();
    }
    g.restore();
  }
  const B = grab();

  await pause();
  // 3) צל מגע: טביעת הרגל של כל רהיט, מטושטשת
  reset('#fff');
  for (const f of S.shadows) {
    g.save(); g.translate(X(f.x), Z(f.z)); g.rotate(f.yaw || 0);
    g.fillStyle = `rgba(0,0,0,${f.a ?? 0.62})`; const e = 0.04;
    g.fillRect(-(f.w / 2 + e) * k, -(f.d / 2 + e) * k, (f.w + e * 2) * k, (f.d + e * 2) * k); g.restore();
  }
  const C = new Uint8ClampedArray(W * H); { const t = grab(); for (let i = 0; i < W * H; i++) C[i] = t[i * 4]; }
  await pause(); blur(C, W, H, 2); await pause(); blur(C, W, H, 1); await pause();

  // 4) המנורות (להשתקפות)
  reset('#000');
  for (const r of S.rooms) {
    clipRoom(r);
    for (const l of r.lampList) { g.fillStyle = v(Math.min(1, 0.85 * (l.power ?? 1))); if (l.round) { g.beginPath(); g.arc(X(l.x), Z(l.z), (l.w / 2) * k, 0, 6.3); g.fill(); } else g.fillRect(X(l.x - l.w / 2), Z(l.z - l.d / 2), l.w * k, l.d * k); }
    g.restore();
  }
  const D = grab();
  await pause();
  const out = new Uint8Array(W * H * 4);
  for (let i = 0, j = 0; i < W * H; i++, j += 4) { out[j] = A[j]; out[j + 1] = B[j]; out[j + 2] = C[i]; out[j + 3] = D[j]; }
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; t.name = 'rooms-light';
  return { tex: t, rect: new THREE.Vector4(x0, z0, 1 / w, 1 / d), px: W * H, sample: (x, z) => { const i = Math.max(0, Math.min(W - 1, Math.round(X(x)))), j = Math.max(0, Math.min(H - 1, Math.round(Z(z)))); const q = out[(j * W + i) * 4] / 255; return q * q * 1.55; } };
}
function blur(a, W, H, r) {
  const n = r * 2 + 1, t = new Uint8ClampedArray(a.length);
  for (let y = 0; y < H; y++) { let s = 0; const o = y * W; for (let x = -r; x <= r; x++) s += a[o + Math.max(0, Math.min(W - 1, x))]; for (let x = 0; x < W; x++) { t[o + x] = s / n; s += a[o + Math.min(W - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
  for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[Math.max(0, Math.min(H - 1, y)) * W + x]; for (let y = 0; y < H; y++) { a[y * W + x] = s / n; s += t[Math.min(H - 1, y + r + 1) * W + x] - t[Math.max(0, y - r) * W + x]; } }
}
