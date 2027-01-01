// שדה התעופה החי — מבנים נוספים: חלונות מוארים ואנטנות במגדל הפיקוח, שרוול רוח מתנופף, גדר רשת עם תיל,
// ומקום התצפית מחוץ לגדר המזרחית (משטח מוגבה, מעקה, ספסלים ושלט מידע).
import * as THREE from 'three';
import { col } from '../geo.js';
import { K } from '../materials.js';
import { flatFan } from './util.js';

const PL = [K.PLAIN, 0, 3, 0];

// ---------- מגדל הפיקוח ----------
export function buildTower(L, env) {
  const T = L.tower;
  if (!T) return null;
  const y0 = env.H(T.x, T.z) - 0.3, H = T.h;
  const g = env.geo(T.x, T.z, 'walls');
  const steel = col('#C9CDD0'), dark = col('#3a3f44');
  // אנטנות על הגג: שני תרנים, זרועות ומכ"ם קטן
  const yR = y0 + H + 1.0;
  for (const [dx, dz, h] of [[2.6, 1.2, 5.5], [-2.2, -2.0, 4.2], [0.4, 3.1, 3.0]]) {
    g.beam(T.x + dx, yR - 0.4, T.z + dz, T.x + dx, yR + h, T.z + dz, 0.12, steel, PL);
    g.beam(T.x + dx - 0.6, yR + h * 0.7, T.z + dz, T.x + dx + 0.6, yR + h * 0.7, T.z + dz, 0.06, steel, PL);
    g.beam(T.x + dx, yR + h * 0.85, T.z + dz - 0.5, T.x + dx, yR + h * 0.85, T.z + dz + 0.5, 0.06, steel, PL);
  }
  g.cyl(T.x - 3.2, yR - 1.0, T.z + 2.4, 0.5, 0.5, 1.4, 8, dark, PL);
  g.box(T.x - 3.2, yR + 0.4, T.z + 2.4, 2.6, 0.35, 0.6, 0.6, col('#E9E4DA'), PL);   // מכ"ם (קורה מסתובבת — סטטית)
  g.cyl(T.x + 3.6, yR - 1.0, T.z - 1.8, 0.75, 0.0, 1.2, 10, col('#F1F1EE'), PL);   // כיפה
  // מעקה סביב הגג
  const rr = 6.9, yP = y0 + H - 0.6;
  for (let i = 0; i < 24; i++) {
    const a0 = (i / 24) * Math.PI * 2, a1 = ((i + 1) / 24) * Math.PI * 2;
    g.beam(T.x + Math.cos(a0) * rr, yP + 1.0, T.z + Math.sin(a0) * rr, T.x + Math.cos(a1) * rr, yP + 1.0, T.z + Math.sin(a1) * rr, 0.06, steel, PL);
    if (i % 2 === 0) g.beam(T.x + Math.cos(a0) * rr, yP, T.z + Math.sin(a0) * rr, T.x + Math.cos(a0) * rr, yP + 1.0, T.z + Math.sin(a0) * rr, 0.05, steel, PL);
  }
  // חלונות מוארים בתא: לוחות זוהרים מעט מחוץ לזכוכית (נראים רק בלילה — תוסף), מחיצות כהות ביניהם
  const seg = 12, ya = y0 + H - 5.65, yb = y0 + H - 2.15;
  const rAt = (y) => 6.6 + ((y - (y0 + H - 6)) / 4.2) * 0.8 + 0.06;
  const pos = [], colA = [];
  const warm = new THREE.Color('#e8e2a8'), cool = new THREE.Color('#7fc0a0');
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    for (const [yl, yh, cc] of [[ya, ya + 1.3, cool], [ya + 1.3, yb, warm]]) {
      const ia = a0 + 0.025, ib = a1 - 0.025;
      const P = (a, y) => [T.x + Math.cos(a) * rAt(y), y, T.z + Math.sin(a) * rAt(y)];
      const A = P(ia, yl), B = P(ib, yl), C = P(ib, yh), D = P(ia, yh);
      // חלק תחתון כהה יותר (קונסולות), חלק עליון בהיר; קצת שונות בין חלונות
      const k = (i % 3 === 1 ? 0.75 : 1) * (yl === ya ? 0.55 : 1);
      for (const p of [A, B, C, A, C, D]) { pos.push(...p); colA.push(cc.r * k, cc.g * k, cc.b * k); }
    }
    // מחיצה כהה (בכל קודקוד של התא)
    const ax = Math.cos(a0), az = Math.sin(a0);
    g.beam(T.x + ax * rAt(ya - 0.3), ya - 0.3, T.z + az * rAt(ya - 0.3), T.x + ax * rAt(yb + 0.3), yb + 0.3, T.z + az * rAt(yb + 0.3), 0.16, col('#2a2d30'), PL);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colA, 3));
  geo.computeBoundingSphere();
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false });
  const glow = new THREE.Mesh(geo, mat);
  glow.name = 'airport-tower-glow';
  glow.userData.tcShadowSet = true; glow.castShadow = false; glow.receiveShadow = false;
  glow.visible = false;
  return {
    object: glow, top: y0 + H + 7.3, x: T.x, z: T.z,
    frame(night) { mat.opacity = Math.min(1, night * 1.1) * 0.6; glow.visible = night > 0.02; },
  };
}

// ---------- שרוול הרוח ----------
export function buildWindsock(L, env) {
  const W = L.windsock;
  if (!W) return null;
  const G = env.H(W.x, W.z);
  const g = env.geo(W.x, W.z, 'walls');
  const white = col('#F1F1EE'), red = col('#C8312B'), grey = col('#9a968f');
  // בסיס בטון, עמוד מפוספס 6 מ', טבעת המסתובבת, פנסי הצפה
  g.cyl(W.x, G - 0.2, W.z, 1.6, 1.5, 0.35, 12, grey, PL);
  for (let j = 0; j < 6; j++) g.cyl(W.x, G + j, W.z, 0.1, 0.09, 1, 8, j % 2 ? white : red, PL, { noTop: j < 5 });
  g.cyl(W.x, G + 6.0, W.z, 0.14, 0.14, 0.4, 8, col('#3a3f44'), PL);
  for (const a of [0.6, 2.7, 4.8]) {
    const x = W.x + Math.cos(a) * 1.3, z = W.z + Math.sin(a) * 1.3;
    g.box(x, G + 0.15, z, 0.35, 0.3, 0.3, a, col('#2a2d30'), PL);
    g.box(x - Math.cos(a) * 0.18, G + 0.2, z - Math.sin(a) * 0.18, 0.04, 0.26, 0.22, a, col('#fff4d8'), [K.LAMP, 0, 3, 0]);
  }
  // השרוול: חרוט קטום 3.6 מ', 5 פסים כתום/לבן, נבנה מחדש בכל פריים (גלים קטנים)
  const RINGS = 11, SEG = 12, LEN = 3.6, R0 = 0.45, R1 = 0.2;
  const nV = RINGS * SEG;
  const pos = new Float32Array(nV * 3), colr = new Float32Array(nV * 3);
  const orange = new THREE.Color('#ff6a1a'), wht = new THREE.Color('#f4f4ef');
  for (let r = 0; r < RINGS; r++) {
    const band = Math.min(4, Math.floor((r / (RINGS - 1)) * 5 - 1e-6));
    const c = band % 2 ? wht : orange;
    for (let s = 0; s < SEG; s++) { const i = (r * SEG + s) * 3; colr[i] = c.r; colr[i + 1] = c.g; colr[i + 2] = c.b; }
  }
  // פסים חדים: כל פס בין שתי טבעות — טבעות כפולות בגבולות לא נדרשות כי הצבע לפי קודקוד; מספיק לקבוצת טבעות לפס
  const idx = [];
  for (let r = 0; r + 1 < RINGS; r++) for (let s = 0; s < SEG; s++) {
    const a = r * SEG + s, b = r * SEG + ((s + 1) % SEG), c = (r + 1) * SEG + s, d = (r + 1) * SEG + ((s + 1) % SEG);
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colr, 3));
  geo.setIndex(idx);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, emissive: new THREE.Color(0, 0, 0) });
  const sock = new THREE.Mesh(geo, mat);
  sock.name = 'airport-windsock';
  sock.position.set(W.x, G + 6.15, W.z);
  sock.castShadow = false; sock.userData.tcShadowSet = true; // קטן — בלי הטלת צל (סבב 4)
  const shape = (t) => {
    // הרוח ממזרח (נוחתים מזרחה מול הרוח) → השרוול מצביע מערבה (‎-X), עם תנודה
    const yaw = Math.PI + Math.sin(t * 0.37) * 0.12 + Math.sin(t * 1.3) * 0.04;
    const droop = 0.18 + 0.08 * Math.sin(t * 0.21);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    for (let r = 0; r < RINGS; r++) {
      const u = r / (RINGS - 1), s0 = u * LEN;
      const rad = R0 + (R1 - R0) * u;
      const wav = Math.sin(t * 7.0 - u * 5.0) * 0.07 * u, wav2 = Math.cos(t * 5.3 - u * 4.0) * 0.05 * u;
      const ax = s0, ay = -droop * s0 * u - 0.05 * u + wav2, az = wav;
      for (let s = 0; s < SEG; s++) {
        const a = (s / SEG) * Math.PI * 2;
        const ly = Math.cos(a) * rad * (1 - 0.12 * u * (1 + Math.sin(t * 9 + u * 6) * 0.5)), lz = Math.sin(a) * rad;
        const x = ax, y = ay + ly, z = az + lz;
        const i = (r * SEG + s) * 3;
        pos[i] = x * cy - z * sy; pos[i + 1] = y; pos[i + 2] = x * sy + z * cy;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  };
  shape(0);
  geo.computeBoundingSphere();
  // הטבעת על העמוד (סטטית, בכיוון הרוח הממוצע)
  g.cyl(W.x - 0.1, G + 5.7, W.z, 0.47, 0.47, 0.06, 12, col('#3a3f44'), PL, { noTop: true });
  let acc = 0;
  return {
    object: sock,
    frame(night, t, near) {
      mat.emissive.setRGB(0.32 * night, 0.26 * night, 0.2 * night);
      if (!near) return;
      // עדכון ב-30 הרץ מספיק
      if (Math.abs(t - acc) < 1 / 30) return;
      acc = t; shape(t);
    },
  };
}

// ---------- הגדר ----------
function fenceTexture() {
  // DataTexture (לא קנבס): הצבע קבוע גם בפיקסלים השקופים — כך המיפמאפים לא מחשיכים, והגדר מרחוק נראית כאובך אפור דק
  const W = 64, Hh = 512, pxm = Hh / 4; // 0.5 מ' × 4 מ' (הרשת 0..2.8, התיל בראש)
  const data = new Uint8Array(W * Hh * 4);
  const tri = (d, w) => Math.max(0, 1 - Math.abs(d) / w);
  for (let j = 0; j < Hh; j++) {
    const yM = j / pxm; // מטרים מלמטה (שורה 0 = v 0)
    for (let i = 0; i < W; i++) {
      let a = 0;
      if (yM <= 2.8) {
        // רשת יהלומים 8 פיקסלים
        const d1 = ((i + j) % 8 + 8) % 8, d2 = ((i - j) % 8 + 8) % 8;
        a = Math.max(tri(Math.min(d1, 8 - d1), 1.1), tri(Math.min(d2, 8 - d2), 1.1));
        if (yM > 2.74 || yM < 0.04) a = 1; // צינור עליון ותחתון
      } else if (yM > 3.4) {
        // שלושה חוטי תיל עם דוקרנים (v 0.85..0.985 → 3.4..3.94 מ')
        for (const yw of [3.47, 3.66, 3.85]) {
          const dy = (yM - yw) * pxm;
          a = Math.max(a, tri(dy, 1.2));
          const bi = (i + Math.round(yw * 37)) % 16;
          if (bi < 5 && Math.abs(Math.abs(dy) - Math.abs(bi - 2)) < 0.9) a = Math.max(a, 0.9);
        }
      }
      const k = (j * W + i) * 4;
      data[k] = 168; data[k + 1] = 174; data[k + 2] = 178; data[k + 3] = Math.round(Math.min(1, a) * 255);
    }
  }
  const t = new THREE.DataTexture(data, W, Hh, THREE.RGBAFormat);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export function buildFence(L, env) {
  const F = L.fence;
  if (!F || F.length < 2) return null;
  const cxF = (L.field.x0 + L.field.x1) / 2, czF = (L.field.z0 + L.field.z1) / 2;
  const pos = [], uv = [], nrm = [];
  const HF = 2.8, vTop = 2.8 / 4; // טווחי v: הרשת 0..0.7 (2.8 מ'), התיל — בראש הטקסטורה (0.85..0.985)
  const PSTEP = 6;
  let sAcc = 0;
  const quad = (A, B, C, D, ua, ub, va, vb, n) => {
    pos.push(...A, ...B, ...C, ...A, ...C, ...D);
    uv.push(ua, va, ub, va, ub, vb, ua, va, ub, vb, ua, vb);
    for (let k = 0; k < 6; k++) nrm.push(...n);
  };
  for (let i = 0; i + 1 < F.length; i++) {
    const [ax, az] = F[i], [bx, bz] = F[i + 1];
    const len = Math.hypot(bx - ax, bz - az); if (len < 0.5 || F[i].gap) continue; // gap — כאן עומד מבנה (טורבו אוויר)
    const tx = (bx - ax) / len, tz = (bz - az) / len;
    // החוצה (הרחק מהשדה)
    let ox = -tz, oz = tx;
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    if (ox * (mx - cxF) + oz * (mz - czF) < 0) { ox = -ox; oz = -oz; }
    const n = Math.max(1, Math.round(len / PSTEP));
    for (let k = 0; k < n; k++) {
      const s0 = (len * k) / n, s1 = (len * (k + 1)) / n;
      const x0 = ax + tx * s0, z0 = az + tz * s0, x1 = ax + tx * s1, z1 = az + tz * s1;
      const y0 = env.H(x0, z0), y1 = env.H(x1, z1);
      const u0 = (sAcc + s0) / 0.5, u1 = (sAcc + s1) / 0.5;
      quad([x0, y0, z0], [x1, y1, z1], [x1, y1 + HF, z1], [x0, y0 + HF, z0], u0, u1, 0, vTop, [ox, 0, oz]);
      // התיל: רצועה נטויה החוצה ב-45°
      const d = 0.45;
      quad([x0, y0 + HF + 0.1, z0], [x1, y1 + HF + 0.1, z1], [x1 + ox * d, y1 + HF + 0.1 + d, z1 + oz * d], [x0 + ox * d, y0 + HF + 0.1 + d, z0 + oz * d], u0, u1, 0.85, 0.985, [0, 0.7, 0]);
    }
    // עמודים כל ~6 מ' + זרוע לתיל — באותה רשת (שני מלבנים מצטלבים לעמוד, אחד לזרוע; ה-v בפס האטום שבתחתית הטקסטורה)
    for (let k = 0; k <= n; k++) {
      if (k === n && i + 2 < F.length && !F[i + 1].gap) continue;
      const s = (len * k) / n, x = ax + tx * s, z = az + tz * s, y = env.H(x, z);
      const w = 0.05, top = y + HF + 0.15;
      quad([x - tx * w, y - 0.1, z - tz * w], [x + tx * w, y - 0.1, z + tz * w], [x + tx * w, top, z + tz * w], [x - tx * w, top, z - tz * w], 0, 0.01, 0.002, 0.004, [ox, 0, oz]);
      quad([x - ox * w, y - 0.1, z - oz * w], [x + ox * w, y - 0.1, z + oz * w], [x + ox * w, top, z + oz * w], [x - ox * w, top, z - oz * w], 0, 0.01, 0.002, 0.004, [tx, 0, tz]);
      quad([x - tx * w, top - 0.1, z - tz * w], [x + tx * w, top - 0.1, z + tz * w], [x + tx * w + ox * 0.5, top + 0.45, z + tz * w + oz * 0.5], [x - tx * w + ox * 0.5, top + 0.45, z - tz * w + oz * 0.5], 0, 0.01, 0.002, 0.004, [0, 0.7, 0]);
    }
    sAcc += len;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeBoundingSphere();
  const mat = new THREE.MeshStandardMaterial({ map: fenceTexture(), transparent: true, depthWrite: false, alphaTest: 0.03, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.2, color: 0xffffff });
  mat.forceSinglePass = true; // שקוף דו־צדדי: מעבר אחד (three מצייר אחרת פעמיים — גב ופנים)
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'airport-fence';
  mesh.castShadow = false; mesh.receiveShadow = false; mesh.userData.tcShadowSet = true;
  return { object: mesh };
}

// ---------- מקום התצפית ----------
export function buildViewpoint(L, env) {
  const V = L.view;
  if (!V) return null;
  // המשטח: 20×12 מ' (הצד הארוך לאורך ציר צפון־דרום — פונה מערבה אל המסלול)
  const W = 12, D = 20; // W לאורך X, D לאורך Z
  const x0 = V.x - W / 2, x1 = V.x + W / 2, z0 = V.z - D / 2, z1 = V.z + D / 2;
  let gMin = Infinity, gMax = -Infinity;
  for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [V.x, V.z]]) { const h = env.H(x, z); gMin = Math.min(gMin, h); gMax = Math.max(gMax, h); }
  const yT = gMax + 1.5;
  const g = env.geo(V.x, V.z, 'walls');
  const stone = col('#D6C49F'), stoneD = col('#B8A884'), steel = col('#5B6166'), wood = col('#8a5a32');
  // דפנות (קיר אבן) ומשטח עליון מרוצף
  g.box(V.x, gMin - 0.6, V.z, W, D, yT - gMin + 0.6, 0, stoneD, PL, { noTop: true });
  flatFan(env.geo(V.x, V.z, 'ground'), [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], yT, stone, [K.STONE, 0, 3, 0]);
  // מדרגות בצד המזרחי (מהשביל)
  const nSt = Math.ceil((yT - gMin) / 0.17);
  for (let k = 0; k < nSt; k++) {
    const hh = yT - (k + 1) * ((yT - gMin) / nSt);
    g.box(x1 + 0.2 + k * 0.32, gMin - 0.3, V.z, 0.34, 3.2, hh - gMin + 0.3 + 0.01, 0, stone, PL);
  }
  // מעקה: עמודים ושני מאחזים, בשלושה צדדים (בלי פתח המדרגות)
  const rail = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 1.6));
    for (let k = 0; k <= n; k++) { const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n; g.beam(x, yT, z, x, yT + 1.1, z, 0.06, steel, PL); }
    g.beam(ax, yT + 1.1, az, bx, yT + 1.1, bz, 0.07, steel, PL);
    g.beam(ax, yT + 0.55, az, bx, yT + 0.55, bz, 0.04, steel, PL);
  };
  const e = 0.25;
  rail(x0 + e, z0 + e, x0 + e, z1 - e);
  rail(x0 + e, z0 + e, x1 - e, z0 + e);
  rail(x0 + e, z1 - e, x1 - e, z1 - e);
  rail(x1 - e, z0 + e, x1 - e, V.z - 1.8);
  rail(x1 - e, V.z + 1.8, x1 - e, z1 - e);
  // ספסלים (פונים מערבה), עם משענת
  for (const dz of [-6, 0, 6]) {
    const bx = V.x + 1.8, bz = V.z + dz;
    for (const s of [-0.8, 0.8]) g.box(bx, yT, bz + s, 0.45, 0.08, 0.42, 0, steel, PL);
    g.box(bx, yT + 0.42, bz, 0.45, 2.0, 0.06, 0, wood, PL);
    g.box(bx + 0.24, yT + 0.48, bz, 0.06, 2.0, 0.42, 0, wood, PL);
  }
  // פח ופנס
  g.cyl(V.x + 4.5, yT, V.z - 8.5, 0.25, 0.25, 0.8, 8, col('#2B6B3F'), PL);
  g.cyl(V.x + 4.5, yT, V.z + 8.6, 0.07, 0.07, 3.6, 6, steel, PL);
  g.box(V.x + 4.5, yT + 3.6, V.z + 8.6, 0.5, 0.5, 0.2, 0, col('#3a3f44'), PL);
  g.box(V.x + 4.5, yT + 3.58, V.z + 8.6, 0.42, 0.42, 0.04, 0, col('#ffe2b0'), [K.LAMP, 0, 3, 0], { bottom: true, noTop: true });
  if (env.spots) env.spots.push([V.x + 4.5, V.z + 8.6, 7, 0xffd9a0, 0.4]);
  // שלט המידע: לוח על שתי רגליים
  const sx = V.x - 3.2, sz = V.z - 7.5;
  for (const s of [-0.75, 0.75]) g.box(sx, yT, sz + s, 0.08, 0.08, 1.9, 0, steel, PL);
  g.box(sx, yT + 0.9, sz, 0.08, 1.8, 1.1, 0, steel, PL);
  const tex = signTexture(env);
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.06, roughness: 0.6 });
  // לוח אחד, פונה מזרחה — אל העומדים על המשטח (שמביטים מערבה אל המסלול ורואים אותו בדרכם)
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.0), mat);
  sign.position.set(sx + 0.05, yT + 1.45, sz);
  sign.rotation.y = Math.PI / 2;
  sign.castShadow = false; sign.userData.tcShadowSet = true;
  sign.name = 'airport-view-sign';
  env.addCollider({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: yT - gMin, id: 'airport-view', y0: gMin - 0.6, y1: yT }, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  return { object: sign, frame(night) { mat.emissiveIntensity = 0.06 + night * 0.5; } };
}

function signTexture(env) {
  const draw = (x, w, h) => {
    x.fillStyle = '#123a5a'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#F2C230'; x.fillRect(0, 0, w, 14);
    x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#F3F7FA';
    const font = (env.brands && env.brands.FONT) || 'Arial, sans-serif';
    x.font = `800 54px ${font}`; x.fillText('תצפית המטוסים', w / 2, 70);
    x.font = `500 30px ${font}`;
    x.fillText('מסלול 09 — ההמראות מזרחה, מעל ראשכם', w / 2, 140);
    x.fillText('אורך המסלול 1,750 מ׳ · רוחב 48 מ׳', w / 2, 185);
    x.fillText('שעות הפעילות: כל היום, כל השנה', w / 2, 230);
    // מטוס קטן (סימן)
    x.save(); x.translate(w / 2, 270); x.fillStyle = '#F2C230';
    x.beginPath(); x.moveTo(-60, 0); x.lineTo(60, 0); x.lineTo(70, -4); x.lineTo(60, -8); x.lineTo(-50, -8); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(0, -6); x.lineTo(-20, -40); x.lineTo(-8, -40); x.lineTo(20, -6); x.closePath(); x.fill();
    x.restore();
  };
  if (env.textTexture) return env.textTexture('', { w: 512, h: 300, draw: (x, w, h) => draw(x, w, h) });
  const c = document.createElement('canvas'); c.width = 512; c.height = 300;
  draw(c.getContext('2d'), 512, 300);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
