// טקסטורת הבד המשותפת לכל הדמויות (מצוירת בקוד, פעם אחת): קפלים, תפרים, כיסים ופס כפתורים כשדה גבהים — ומתוכו נורמלים
// (R, G) והצללה (B, ‏0.5 = ללא שינוי). הצבע עצמו — בצבעי הקודקודים, ולכן אטלס אחד משרת חולצה לבנה, חליפה כהה ומדים.
// ארבעה אזורים (REG): גוף־חולצה, גוף־ז'קט, שרוול, מכנס. המידות במטרים: [רוחב סביב הגוף, גובה].
import * as THREE from 'three';

export const TEX = 1024;
// [u0, v0, u1, v1, רוחב במטרים, גובה במטרים, y תחתון (מרחב הדמות)]
export const REG = {
  shirt: [0, 0, 1, 0.3125, 1.0, 0.78, 0.78],
  jacket: [0, 0.3125, 1, 0.625, 1.04, 0.78, 0.78],
  sleeve: [0, 0.625, 0.5, 1, 0.34, 0.6, 0.88],
  leg: [0.5, 0.625, 1, 1, 0.44, 1.02, 0.0],
};
// uv של נקודה: t — ‏0..1 מסביב (0 = חזית הגוף / הצד החיצוני של השרוול והמכנס), y — גובה במרחב הדמות
export function clothUv(reg, t, y) {
  const r = REG[reg], pad = 1.5 / TEX;
  const v = (y - r[6]) / r[5];
  return [r[0] + pad + (r[2] - r[0] - 2 * pad) * t, r[1] + pad + (r[3] - r[1] - 2 * pad) * (v < 0 ? 0 : v > 1 ? 1 : v)];
}

let CACHE = null;
export function clothTexture() {
  if (CACHE) return CACHE;
  const N = TEX;
  const H = new Float32Array(N * N); // גובה (מ"מ)
  const S = new Float32Array(N * N).fill(1); // הצללה נוספת (תפרים)
  let seed = 7;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const rr = (a, b) => a + (b - a) * rnd();

  // קפל: רכס לאורך עקומה (קשת) מ-(x0,y0) ל-(x1,y1) במטרים בתוך האזור; w — חצי רוחב, h — גובה במ"מ, bow — קימור
  function fold(reg, x0, y0, x1, y1, w, h, bow = 0, sharp = 1) {
    const r = REG[reg];
    const X0 = r[0] * N, Y0 = r[1] * N, WW = (r[2] - r[0]) * N, HH = (r[3] - r[1]) * N;
    const sx = r[4] / WW, sy = r[5] / HH; // מטר לפיקסל
    const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1e-9, L = Math.sqrt(L2);
    const m = 3 * w + Math.abs(bow);
    const ax = Math.floor((Math.min(x0, x1) - m) / sx), bx = Math.ceil((Math.max(x0, x1) + m) / sx);
    const ay = Math.max(0, Math.floor((Math.min(y0, y1) - m) / sy)), by = Math.min(HH - 1, Math.ceil((Math.max(y0, y1) + m) / sy));
    const wrap = WW | 0;
    for (let py = ay; py <= by; py++) {
      const y = (py + 0.5) * sy - y0;
      for (let px = ax; px <= bx; px++) {
        const x = (px + 0.5) * sx - x0;
        const t = (x * dx + y * dy) / L2;
        if (t <= 0 || t >= 1) continue;
        const d = ((x * -dy + y * dx) / L - bow * 4 * t * (1 - t)) / w;
        if (d > 3 || d < -3) continue;
        const env = Math.pow(4 * t * (1 - t), 0.7);
        // רכס, ועמק עדין בצד אחד (הבד נשפך)
        const v = Math.exp(-d * d * sharp) - 0.55 * Math.exp(-((d - 1.35) * (d - 1.35)) * 1.4);
        const qx = ((px % wrap) + wrap) % wrap;
        H[(Y0 + py) * N + X0 + qx] += h * env * v;
      }
    }
  }
  // תפר: קו דק שקוע וכהה, ורכס קטן לצידו (dbl — תיפור כפול)
  function seam(reg, x0, y0, x1, y1, { depth = 0.5, dark = 0.22, w = 0.0016, lip = 0.35, bow = 0 } = {}) {
    const r = REG[reg];
    const X0 = r[0] * N, Y0 = r[1] * N, WW = (r[2] - r[0]) * N, HH = (r[3] - r[1]) * N;
    const sx = r[4] / WW, sy = r[5] / HH;
    const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1e-9, L = Math.sqrt(L2);
    const horiz = Math.abs(dy) < Math.abs(dx);
    const ww = Math.max(w, (horiz ? sy : sx) * 0.75);
    const m = 5 * ww + Math.abs(bow);
    const ax = Math.floor((Math.min(x0, x1) - m) / sx), bx = Math.ceil((Math.max(x0, x1) + m) / sx);
    const ay = Math.max(0, Math.floor((Math.min(y0, y1) - m) / sy)), by = Math.min(HH - 1, Math.ceil((Math.max(y0, y1) + m) / sy));
    const wrap = WW | 0;
    for (let py = ay; py <= by; py++) for (let px = ax; px <= bx; px++) {
      const x = (px + 0.5) * sx - x0, y = (py + 0.5) * sy - y0;
      const t = (x * dx + y * dy) / L2;
      if (t < 0 || t > 1) continue;
      const d = ((x * -dy + y * dx) / L - bow * 4 * t * (1 - t)) / ww;
      if (d > 5 || d < -5) continue;
      const g = Math.exp(-d * d);
      const qx = ((px % wrap) + wrap) % wrap, o = (Y0 + py) * N + X0 + qx;
      H[o] += -depth * g + lip * Math.exp(-((d - 2.4) * (d - 2.4)) * 0.8);
      S[o] *= 1 - dark * g;
    }
  }
  // שכבה מונחת (כיס, פס כפתורים): מלבן מורם עם קצוות
  function slab(reg, x0, y0, x1, y1, h, dark = 0.12) {
    const r = REG[reg];
    const X0 = r[0] * N, Y0 = r[1] * N, WW = (r[2] - r[0]) * N, HH = (r[3] - r[1]) * N;
    const sx = r[4] / WW, sy = r[5] / HH, wrap = WW | 0;
    const e = 0.0022;
    for (let py = Math.max(0, Math.floor((y0 - 0.006) / sy)); py <= Math.min(HH - 1, Math.ceil((y1 + 0.006) / sy)); py++) for (let px = Math.floor((x0 - 0.006) / sx); px <= Math.ceil((x1 + 0.006) / sx); px++) {
      const x = (px + 0.5) * sx, y = (py + 0.5) * sy;
      const d = Math.min(x - x0, x1 - x, y - y0, y1 - y); // חיובי בפנים
      const k = d < -e ? 0 : d > e ? 1 : (d + e) / (2 * e);
      const qx = ((px % wrap) + wrap) % wrap, o = (Y0 + py) * N + X0 + qx;
      H[o] += h * k;
      S[o] *= 1 - dark * Math.exp(-((d + 0.0015) ** 2) / 4e-6) - 0.5 * dark * Math.exp(-((d - 0.006) ** 2) / 1.5e-6);
    }
  }

  // ===== חולצה: x=0 (וגם 1.0) = חזית, 0.25 = צד ימין (‎+X), 0.5 = גב. y ממוספר מ-0.78 =====
  const Y = (y) => y - 0.78;
  {
    const R = 'shirt';
    slab(R, -0.0155, Y(1.03), 0.0155, Y(1.53), 0.9, 0.16); // פס הכפתורים
    slab(R, -0.125, Y(1.265), -0.045, Y(1.365), 0.6, 0.13); // כיס
    seam(R, -0.125, Y(1.347), -0.045, Y(1.347), { depth: 0.2, dark: 0.1, lip: 0.1 });
    seam(R, 0.3, Y(1.437), 0.7, Y(1.437), { depth: 0.7, dark: 0.2, bow: -0.006 }); // תפר הכתפה (גב)
    // קפל קופסה באמצע הגב
    seam(R, 0.482, Y(1.436), 0.49, Y(1.16), { depth: 0.8, dark: 0.18, w: 0.0025, lip: 0.6 });
    seam(R, 0.518, Y(1.16), 0.518, Y(1.436), { depth: 0.8, dark: 0.18, w: 0.0025, lip: 0.6 });
    for (const x of [0.25, 0.75]) seam(R, x, Y(1.03), x, Y(1.4), { depth: 0.4, dark: 0.12 });
    // מתיחה מבית השחי אל החזה והגב, ונפילה אלכסונית אל המותן
    for (const [s, c] of [[1, 0], [-1, 0], [1, 0.5], [-1, 0.5]]) {
      const bk = c === 0.5;
      for (let k = 0; k < 4; k++) fold(R, c + s * 0.215, Y(1.375 - k * 0.035), c + s * rr(0.05, 0.1), Y(1.30 - k * 0.065 + rr(-0.015, 0.015)), rr(0.008, 0.013), rr(1.6, 2.6), s * rr(0.006, 0.016));
      for (let k = 0; k < 4; k++) fold(R, c + s * rr(0.19, 0.23), Y(rr(1.2, 1.3)), c + s * (0.045 + k * 0.045), Y(1.07 + rr(0, 0.03)), rr(0.009, 0.015), rr(1.8, bk ? 3.4 : 2.8), s * rr(-0.02, 0.02));
    }
    // כיווצים מעל החגורה
    for (let k = 0; k < 30; k++) { const x = (k + rr(0.1, 0.9)) / 30; fold(R, x, Y(1.035), x + rr(-0.02, 0.02), Y(1.1 + rr(0, 0.075)), rr(0.005, 0.009), rr(1.4, 2.8), rr(-0.006, 0.006)); }
    // קפלים רוחביים רכים של בד שיושב על החגורה
    for (let k = 0; k < 9; k++) { const x = rnd(); fold(R, x - 0.08, Y(1.085 + rr(-0.01, 0.03)), x + 0.08, Y(1.085 + rr(-0.01, 0.03)), 0.011, rr(1.2, 2.2), rr(-0.012, -0.004)); }
    // צווארון → שכמות
    for (const s of [1, -1]) for (let k = 0; k < 2; k++) fold(R, 0.5 + s * 0.05, Y(1.425), 0.5 + s * (0.13 + 0.03 * k), Y(1.27), 0.014, 1.6, s * 0.012);
  }
  // ===== ז'קט / חליפה / מדים =====
  {
    const R = 'jacket';
    seam(R, 0.52, Y(0.8), 0.52, Y(1.49), { depth: 0.8, dark: 0.22 }); // תפר הגב
    seam(R, 0.523, Y(0.78), 0.523, Y(0.98), { depth: 2.2, dark: 0.45, w: 0.0028, lip: 1.0 }); // השסע
    for (const s of [-1, 1]) {
      seam(R, 0.52 + s * 0.14, Y(0.8), 0.52 + s * 0.17, Y(1.38), { depth: 0.6, dark: 0.16, bow: s * 0.012 }); // תפר נסיכה (גב)
      seam(R, s * 0.115, Y(1.02), s * 0.11, Y(1.3), { depth: 0.5, dark: 0.12 }); // צמצום בחזית
      slab(R, s * 0.13 - 0.065, Y(0.995), s * 0.13 + 0.065, Y(1.045), 1.1, 0.24); // דש הכיס
      for (let k = 0; k < 3; k++) fold(R, s * 0.2, Y(1.36 - k * 0.05), s * rr(0.07, 0.1), Y(1.2 - k * 0.06), rr(0.013, 0.018), rr(1.5, 2.4), s * 0.015);
      for (let k = 0; k < 3; k++) fold(R, s * 0.21, Y(1.05 + k * 0.05), s * 0.03, Y(1.13 + k * 0.012), 0.013, rr(1.5, 2.5), s * 0.01); // מתיחה אל הכפתור
      for (let k = 0; k < 4; k++) fold(R, 0.52 + s * 0.22, Y(1.34 - k * 0.07), 0.52 + s * rr(0.04, 0.09), Y(1.2 - k * 0.08), rr(0.013, 0.02), rr(1.6, 2.8), s * rr(0.008, 0.02));
      for (let k = 0; k < 4; k++) fold(R, 0.26 * (s > 0 ? 1 : 3) + rr(-0.1, 0.1), Y(0.8), 0.26 * (s > 0 ? 1 : 3) + rr(-0.08, 0.08), Y(1.0), 0.018, rr(1.6, 2.6), rr(-0.01, 0.01));
    }
    seam(R, 0.3, Y(1.45), 0.74, Y(1.45), { depth: 0.4, dark: 0.1, bow: 0.012 });
  }
  // ===== שרוול: x=0 = צד חיצוני, 0.085 = אחורה, 0.17 = פנימה, 0.255 = קדימה (מתהפך בשיקוף). y מ-0.88 =====
  {
    const R = 'sleeve', E = 1.155 - 0.88;
    seam(R, 0.17, 0.01, 0.17, 0.52, { depth: 0.5, dark: 0.14 });
    // כפל המרפק: מקדימה (הצד הפנימי של הכיפוף) — קפלים שמתכנסים; מאחור — מתיחה
    for (let k = 0; k < 6; k++) { const y = E + (k - 2.5) * 0.026; fold(R, 0.165, y + (k - 2.5) * 0.012, 0.34, y - (k - 2.5) * 0.004, rr(0.007, 0.01), rr(2.0, 3.4), rr(-0.008, 0.008)); }
    for (let k = 0; k < 3; k++) fold(R, 0.02, E + 0.03 * (k - 1), 0.16, E + 0.035 * (k - 1) + rr(-0.01, 0.01), 0.01, rr(1.2, 2.0), rr(-0.01, 0.01));
    // סיבוב הבד לאורך הזרוע והאמה
    for (let k = 0; k < 6; k++) { const x = rr(0, 0.34); fold(R, x, rr(0.34, 0.4), x + rr(0.05, 0.11), rr(0.47, 0.55), rr(0.009, 0.013), rr(1.6, 2.8), rr(-0.012, 0.012)); }
    for (let k = 0; k < 7; k++) { const x = rr(0, 0.34); fold(R, x, rr(0.09, 0.13), x + rr(-0.08, 0.08), rr(0.19, 0.24), rr(0.007, 0.011), rr(1.6, 2.6), rr(-0.01, 0.01)); }
    // כיווצים מעל החפת
    for (let k = 0; k < 13; k++) { const x = (k + rr(0.2, 0.8)) / 13 * 0.34; fold(R, x, 0.076, x + rr(-0.008, 0.008), 0.076 + rr(0.03, 0.06), rr(0.004, 0.006), rr(1.4, 2.4)); }
    seam(R, 0, 0.0765, 0.34, 0.0765, { depth: 0.9, dark: 0.22 });
    seam(R, 0, 0.0335, 0.34, 0.0335, { depth: 0.1, dark: 0.1 });
  }
  // ===== מכנס: x=0 = צד חיצוני, 0.11 = אחורה, 0.22 = פנימה, 0.33 = חזית. y מהקרקע =====
  {
    const R = 'leg';
    seam(R, 0.004, 0.03, 0.004, 1.0, { depth: 0.6, dark: 0.16 });
    seam(R, 0.22, 0.03, 0.22, 0.86, { depth: 0.6, dark: 0.16 });
    fold(R, 0.33, 0.03, 0.33, 0.98, 0.006, 1.8, 0, 1.4); // קפל הגיהוץ
    fold(R, 0.11, 0.03, 0.11, 0.86, 0.006, 1.5, 0, 1.4);
    // ברך: מאחור — קפלים, מלפנים — מתיחה קלה
    for (let k = 0; k < 5; k++) { const y = 0.5 + (k - 2) * 0.034; fold(R, 0.03, y + (k - 2) * 0.012, 0.19, y - (k - 2) * 0.006, rr(0.009, 0.012), rr(2.2, 3.6), rr(-0.01, 0.01)); }
    for (let k = 0; k < 3; k++) fold(R, 0.25, 0.46 + k * 0.045, 0.41, 0.475 + k * 0.045 + rr(-0.01, 0.01), 0.012, rr(1.0, 1.8), rr(-0.012, 0.012));
    // מפשעה → ירך
    for (let k = 0; k < 4; k++) fold(R, 0.235, 0.83 - k * 0.018, 0.38 + k * 0.012, 0.9 - k * 0.055, 0.011, rr(1.8, 3.0), 0.012);
    for (let k = 0; k < 3; k++) fold(R, 0.205, 0.83 - k * 0.02, 0.06, 0.88 - k * 0.055, 0.012, rr(1.8, 2.8), -0.012);
    // נפילה על הנעל
    for (let k = 0; k < 7; k++) { const y = 0.055 + k * 0.019, x = rr(0, 0.44); fold(R, x, y, x + rr(0.12, 0.2), y + rr(-0.012, 0.02), rr(0.007, 0.01), rr(2.0, 3.6) * (1 - k * 0.09), rr(-0.01, 0.01)); }
    for (let k = 0; k < 6; k++) { const x = rr(0, 0.44); fold(R, x, rr(0.2, 0.3), x + rr(-0.05, 0.05), rr(0.36, 0.44), 0.014, rr(0.8, 1.6), rr(-0.01, 0.01)); }
    seam(R, 0.02, 0.985, 0.075, 0.86, { depth: 0.9, dark: 0.3, w: 0.002 }); // כיס צד
    slab(R, 0.075, 0.82, 0.175, 0.9, 0.5, 0.16); // כיס אחורי
    seam(R, 0, 0.034, 0.44, 0.034, { depth: 0.3, dark: 0.12 });
  }

  // ===== גבהים → נורמל + הצללה =====
  const out = new Uint8Array(N * N * 4);
  for (const key of Object.keys(REG)) {
    const r = REG[key];
    const X0 = r[0] * N | 0, Y0 = r[1] * N | 0, WW = (r[2] - r[0]) * N | 0, HH = (r[3] - r[1]) * N | 0;
    const kx = 0.001 / (2 * r[4] / WW), ky = 0.001 / (2 * r[5] / HH);
    for (let y = 0; y < HH; y++) {
      const ym = Math.max(0, y - 1), yp = Math.min(HH - 1, y + 1);
      for (let x = 0; x < WW; x++) {
        const xm = x ? x - 1 : WW - 1, xp = x < WW - 1 ? x + 1 : 0;
        const o = (Y0 + y) * N + X0 + x;
        const gx = (H[(Y0 + y) * N + X0 + xp] - H[(Y0 + y) * N + X0 + xm]) * kx;
        const gy = (H[(Y0 + yp) * N + X0 + x] - H[(Y0 + ym) * N + X0 + x]) * ky * (yp - ym === 2 ? 1 : 2);
        const l = 1 / Math.sqrt(gx * gx + gy * gy + 1);
        const h = H[o];
        let lum = S[o] * (1 + (h < 0 ? 0.13 * h : 0.018 * h));
        // אריג עדין
        lum *= 0.985 + 0.03 * (((x * 7 + y * 13) ^ (x * 3)) & 7) / 7;
        lum = lum < 0.4 ? 0.4 : lum > 1.12 ? 1.12 : lum;
        const q = o * 4;
        out[q] = 127.5 - 127.5 * gx * l; out[q + 1] = 127.5 - 127.5 * gy * l; out[q + 2] = lum * 127.5; out[q + 3] = 255;
      }
    }
  }
  const t = new THREE.DataTexture(out, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.name = 'human-cloth';
  t.needsUpdate = true;
  CACHE = t;
  return t;
}
