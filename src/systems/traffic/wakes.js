// תנועה — השובל של האוניות והסירות (סבב 2 של גרסה 2): גל קלווין בצורת V שנפתח מאחורי החרטום — שתי "זרועות" לבנות
// בשוליים וקצף באמצע שדועך מהר יותר — לכל אונייה וסירה שזזה, וגם לסירה של השחקן. רשת אחת (קריאת ציור אחת) שנבנית
// מחדש בכל פריים מהיסטוריית המיקומים; מוסתרת כשאין שובל ליד המצלמה.
import * as THREE from 'three';

const NS = 22;          // דגימות בהיסטוריה לכל מקור
const MAXSRC = 18;
// 9 נקודות לרוחב: זרוע דקה שנגמרת ברכות משני צדיה, מים כמעט נקיים, והקצף של המדחף במרכז (ברוחב הסירה, רק מהירכתיים אחורה)
const ACROSS = [-1, -1, -1, -1, 0, 1, 1, 1, 1];
// סילוני המים של סירת הכיבוי: באותה רשת ובאותו חומר (בלי קריאת ציור נוספת). כל סילון — קשת של NJ מקטעים משתי רצועות מצטלבות
const JETS = 3, NJ = 16, JV = JETS * (NJ + 1) * 4, JI = JETS * NJ * 12;
const NOISE = (t, k) => { const v = Math.sin(t * 91.7 + k * 47.3) * 4375.5; return v - Math.floor(v); };
const Y = 0.42;         // מעל פני הים (SEA_Y 0.25) — עם polygonOffset

const ptAt = (hd, H, j) => (j === 0 ? hd : H[j - 1]);

export function createWakes(root) {
  const maxV = JV + MAXSRC * NS * ACROSS.length;
  const pos = new Float32Array(maxV * 3), colr = new Float32Array(maxV * 4);
  const idx = [];
  for (let j = 0; j < JETS; j++) for (let i = 0; i < NJ; i++) { const a = (j * (NJ + 1) + i) * 4, b = a + 4; idx.push(a, b, a + 1, a + 1, b, b + 1, a + 2, b + 2, a + 3, a + 3, b + 2, b + 3); }
  for (let s = 0; s < MAXSRC; s++) for (let i = 0; i + 1 < NS; i++) for (let k = 0; k + 1 < ACROSS.length; k++) {
    const a = JV + (s * NS + i) * ACROSS.length + k, b = a + ACROSS.length;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(colr, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setIndex(idx);
  geo.setDrawRange(0, 0);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide });
  // r3-perf3: רצועות שטוחות על פני המים — מעבר אחד (שקוף דו־צדדי מצויר אחרת בשני מעברים: 2 קריאות ו-2 תוכניות)
  mat.forceSinglePass = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'wakes';
  mesh.frustumCulled = false;
  mesh.userData.shadow = false;
  mesh.renderOrder = 2;
  root.add(mesh);
  const src = new Map(); // key → { pts: [{x,z,t,w}], head }
  let T = 0, jetOn = 0, fc = 0;
  return {
    mesh,
    // מקור: מיקום החרטום, כיוון (h — קדימה = (sin h, ‎−cos h)), מהירות, חצי רוחב ואורך
    feed(key, x, z, h, v, halfB, L) {
      let s = src.get(key);
      if (!s) { s = { pts: [], seen: 0 }; src.set(key, s); }
      s.seen = T;
      const bx = x + Math.sin(h) * L * 0.48, bz = z - Math.cos(h) * L * 0.48;
      s.v = v; s.b = halfB; s.L = L; s.bx = bx; s.bz = bz;
      const last = s.pts[0];
      const gap = Math.max(1.2, L * 0.12, v * 0.7);
      if (v > 0.6 && (!last || Math.hypot(bx - last.x, bz - last.z) > gap)) { s.pts.unshift({ x: bx, z: bz, t: T, w: halfB, v }); if (s.pts.length > NS - 1) s.pts.length = NS - 1; }
    },
    // cam — מקום המצלמה; dir — לאן היא מביטה (וקטור, לא חובה): שובל שכולו מאחוריה לא מחושב ולא עולה לכרטיס
    frame(dt, cam, dir = null) {
      T += dt; fc++;
      let n = 0;
      for (const [key, s] of src) {
        if (T - s.seen > 3 && (!s.pts.length || T - s.pts[0].t > 25)) { src.delete(key); continue; }
        if (n >= MAXSRC || !s.pts.length) continue;
        const away = cam ? Math.abs(s.bx - cam.x) + Math.abs(s.bz - cam.z) : 0;
        if (away > (s.L > 40 ? 1800 : 700)) continue; // שובל של סירה קטנה לא נראה מרחוק
        if (cam && dir) { // r8-fast: כל הנקודות מאחורי המצלמה (עם שוליים לרוחב השובל)
          const lim = (cam.y - Y) * dir.y - 60; let seen = (s.bx - cam.x) * dir.x + (s.bz - cam.z) * dir.z > lim;
          for (let i = 0; i < s.pts.length && !seen; i++) seen = (s.pts[i].x - cam.x) * dir.x + (s.pts[i].z - cam.z) * dir.z > lim;
          if (!seen) continue;
        }
        const life = 14 + s.b * 0.6;
        if (!(s.v > 0.6) && T - s.pts[0].t > life) continue; // עומדת, והשובל שלה כבר דעך
        // רחוק מ-160 מ' — הרצועה נבנית מחדש בכל פריים שלישי (כשהיא באותו מקום ברשת)
        if (away > 160 && s.slot === n && s.fr === fc - 1 && (fc + n) % 3) { s.fr = fc; n++; continue; }
        s.slot = n; s.fr = fc;
        // r3-perf3: החרטום + ההיסטוריה בלי מערך חדש בכל פריים (היה [{...}, ...s.pts] לכל מקור, 45 פעמים בשנייה)
        const hd = s.hd || (s.hd = { x: 0, z: 0, t: 0, w: 0, v: 0 });
        hd.x = s.bx; hd.z = s.bz; hd.t = T; hd.w = s.b; hd.v = s.v;
        const H = s.pts, PN = H.length + 1;
        let o = JV + n * NS * ACROSS.length;
        for (let i = 0; i < NS; i++) {
          const p = ptAt(hd, H, Math.min(i, PN - 1));
          const q = ptAt(hd, H, Math.min(i + 1, PN - 1)), r = ptAt(hd, H, Math.min(Math.max(0, i - 1), PN - 1));
          let dx = r.x - q.x, dz = r.z - q.z; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
          const age = T - p.t, f = i >= PN ? 0 : Math.max(0, 1 - age / life);
          const open = Math.min(1, (age * p.v) / (s.L * 0.4)); // נפתח בהדרגה מהחרטום
          const half = p.w * (0.3 + 1.06 * open * (2 - open)) + age * (0.5 + p.v * 0.1);
          const arm = Math.min(half * 0.62, 0.7 + p.w * 0.42 + age * 0.4), lane = Math.min(half - arm, p.w * (0.72 + age * 0.03));
          const strength = Math.min(1, (p.v + 2) / 6) * f * Math.sqrt(f) * (0.2 + 0.8 * open);
          const behind = Math.max(0, Math.min(1, (age * p.v - s.L * 0.8) / (s.L * 0.25 + 0.5))); // הקצף מתחיל בירכתיים
          const cf = Math.exp(-age / 9) * behind;
          for (let k = 0; k < ACROSS.length; k++, o++) {
            const sd = k < 4 ? -1 : k > 4 ? 1 : 0, m = k < 4 ? k : 8 - k; // m: 0 שפה חיצונית, 1 רכס הזרוע, 2 סוף הזרוע, 3 שולי הקצף, 4 המרכז
            const d = sd * (m === 0 ? half : m === 1 ? half - arm * 0.45 : m === 2 ? half - arm : m === 3 ? lane : 0);
            pos[o * 3] = p.x - dz * d; pos[o * 3 + 1] = Y; pos[o * 3 + 2] = p.z + dx * d;
            const nz = 0.6 + 0.4 * NOISE(p.t, k); // הקצף נשבר — לא פס אחיד
            colr[o * 4] = 0.95; colr[o * 4 + 1] = 0.985; colr[o * 4 + 2] = 1;
            colr[o * 4 + 3] = m === 0 ? 0 : strength * (m === 1 ? 1.05 * nz : m === 2 ? 0.16 : m === 3 ? cf * 0.62 * nz : cf * 0.95 * nz);
          }
        }
        n++;
      }
      if (n || jetOn > 0) { geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; }
      const wi = n * (NS - 1) * (ACROSS.length - 1) * 6, jet = jetOn > 0;
      if (jet) jetOn--;
      geo.setDrawRange(jet ? 0 : JI, jet ? JI + wi : wi);
      mesh.visible = n > 0 || jet;
      return n;
    },
    // סילון j: יוצא מ-(x, y, z) בכיוון h, במהירות v ובזווית el מעל האופק; k — העוצמה (0–1). לקרוא בכל פריים שבו הוא פועל
    jet(j, x, y, z, h, v, el, k) {
      jetOn = 2;
      const c = Math.cos(el) * v, up = Math.sin(el) * v, end = (up + Math.sqrt(up * up + 19.6 * Math.max(0.1, y - 0.5))) / 9.8, sx = Math.sin(h), sz = -Math.cos(h);
      for (let i = 0; i <= NJ; i++) {
        const f = i / NJ, t = end * f, d = c * t, w = 0.16 + 1.5 * f * f + (i === NJ ? 1.6 : 0), px = x + sx * d, py = Math.max(0.5, y + up * t - 4.9 * t * t), pz = z + sz * d;
        // הטיפות רצות לאורך הקשת, והקצה דועך לרסס
        const a = k * (0.95 - 0.55 * f) * (0.72 + 0.28 * Math.sin(f * 34 - T * 22 + j * 2)) * (i === NJ ? 0.55 : 1);
        const o = (j * (NJ + 1) + i) * 4;
        for (let q = 0; q < 4; q++) {
          const s = q % 2 ? 1 : -1, side = q < 2 ? w * s : 0;
          pos[(o + q) * 3] = px - sz * side; pos[(o + q) * 3 + 1] = py + (q < 2 ? 0 : w * s * 0.8); pos[(o + q) * 3 + 2] = pz + sx * side;
          colr[(o + q) * 4] = 0.93; colr[(o + q) * 4 + 1] = 0.98; colr[(o + q) * 4 + 2] = 1; colr[(o + q) * 4 + 3] = a;
        }
      }
    },
    count: () => src.size,
    night(n) { mat.color.setScalar(n ? 0.22 : 1); }, // חומר בלי תאורה: בלילה הקצף לא זוהר
    dispose() { root.remove(mesh); geo.dispose(); mat.dispose(); },
  };
}
