// השכבה הרחוקה של התנועה — BatchedMesh אחד (קריאת ציור אחת לכל הסוגים, ועוד אחת במעבר הצל) — מהירות 45, HD 620.
// · רכבי תנועה: הרכב המלא שייך ל-vehicles (גוף, זכוכית, פרטים, אורות, זוהר, גלגלים — ~6 קריאות לכל רכב). רכב תנועה
//   רחוק מהמצלמה (מעל FAR_OUT מ', חוזר מתחת ל-FAR_IN — היסטרזיס נגד הבהוב; ב-low ‏55/47, אחרת 90/78) מוסתר
//   (object3d(vid).visible = false — אחרי frame של vehicles, שמחליטה מחדש בכל פריים) ומצויר כאן כצללית לפי הדגם:
//   חתכים לאורך הרכב שנדגמים פעם אחת מהגאומטריה של vehicles עצמה (shell + glass): מכסה מנוע, שמשה משופעת, גג, תא מטען,
//   פס חלונות כהה, צבע הגוף (כולל חלקים בצבע קבוע — האוטובוס הלבן עם הפס), גלגלים כהים ופנסים (נדלקים בלילה).
//   ~150 משולשים לרכב. רכבי צפירה — תמיד מלאים.
// · ב-low: רכב תנועה קרוב שכולו מחוץ לשדה הראייה (עם שוליים לצל) מוסתר — הגלגלים של vehicles (InstancedMesh בלי חיתוך)
//   מצוירים גם כשהרכב מאחורי המצלמה.
// · תחבורה (transit.js): קרונות הרכבת והאוניות הרחוקים — אותה שכבה (shape + put), גוף וחלונות בקריאה אחת.
// הצבעים: color (צבע קבוע) · aFx = [ערבוב לצבע הרכב, מילוי יום, סוג זוהר (1 פנס, 2 פנס אחורי, 3 חלון, 4 מואר תמיד) / 4, 0].
// · עטיפת מותג של city (brands/wraps.js, ילד 'brands-wrap' בקבוצת הרכב) נשארת גלויה מעל הצללית — מוסתרים רק חלקי vehicles.
// · צל: לא כאן — render/shadows.js (ב-low רכבים מטילים צל רק מהגוף ועד 45 מ').
// ללא הקצאות בפריים (הצללית של דגם נבנית פעם אחת — בזמן פנוי אחרי ההופעה, ctx.defer; לכל היותר אחת בפריים כגיבוי).
import * as THREE from 'three';

const FAR_LOW = [55, 47], FAR_DEF = [90, 78];
const MAX_INST = 160, CAP_CARS = 140;
const CULL_PAD = 6;
const NB = 48;
const GLASS = new THREE.Color(0x0f161d), RUBBER = new THREE.Color(0x141618), HEAD = new THREE.Color(0xcfd7de), TAIL = new THREE.Color(0x6a0b10), WHITE = new THREE.Color(1, 1, 1);
const _m = new THREE.Matrix4(), _pm = new THREE.Matrix4(), _one = new THREE.Vector3(1, 1, 1), _c = new THREE.Color();
const _fr = new THREE.Frustum(), _sph = new THREE.Sphere();

// ---------- בונה גאומטריה: משולשים עם נורמל שטוח, צבע ו-aFx לקודקוד ----------
function builder() {
  const P = [], N = [], C = [], F = [];
  const tri = (a, b, c, col, fx, hint) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-7) return;
    nx /= l; ny /= l; nz /= l;
    if (hint && nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) { const t = b; b = c; c = t; nx = -nx; ny = -ny; nz = -nz; }
    for (const p of [a, b, c]) { P.push(p[0], p[1], p[2]); N.push(nx, ny, nz); C.push(col.r, col.g, col.b); F.push(fx[0], fx[1], fx[2], fx[3]); }
  };
  return {
    tri,
    quad(a, b, c, d, col, fx, hint) { tri(a, b, c, col, fx, hint); tri(a, c, d, col, fx, hint); },
    // גאומטריה קיימת (position, normal, אופציונלי color) — צבע קבוע או מהקודקודים, ו-fx אחד לכולם
    add(g, col, fx) {
      const p = g.attributes.position, n = g.attributes.normal, cc = col ? null : g.attributes.color, idx = g.index;
      const cnt = idx ? idx.count : p.count;
      for (let k = 0; k < cnt; k++) {
        const i = idx ? idx.getX(k) : k;
        P.push(p.getX(i), p.getY(i), p.getZ(i));
        if (n) N.push(n.getX(i), n.getY(i), n.getZ(i)); else N.push(0, 1, 0);
        if (cc) C.push(cc.getX(i), cc.getY(i), cc.getZ(i)); else C.push(col ? col.r : 1, col ? col.g : 1, col ? col.b : 1);
        F.push(fx[0], fx[1], fx[2], fx[3]);
      }
    },
    count: () => P.length / 3,
    // דחוס: נורמל Int8, צבע ו-aFx ב-Uint8 מנורמל (22 בתים לקודקוד במקום 52); aFx.z = סוג הזוהר / 4
    build() {
      const g = new THREE.BufferGeometry();
      const q8 = (src, k = 1) => { const o = new Uint8Array(src.length); for (let i = 0; i < src.length; i++) o[i] = Math.round(Math.max(0, Math.min(1, src[i] * k)) * 255); return o; };
      const n8 = new Int8Array(N.length);
      for (let i = 0; i < N.length; i++) n8[i] = Math.round(Math.max(-1, Math.min(1, N[i])) * 127);
      const f8 = new Uint8Array(F.length);
      for (let i = 0; i < F.length; i += 4) { f8[i] = Math.round(Math.min(1, F[i]) * 255); f8[i + 1] = Math.round(Math.min(1, F[i + 1]) * 255); f8[i + 2] = Math.round((F[i + 2] / 4) * 255); f8[i + 3] = 0; }
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(n8, 3, true));
      g.setAttribute('color', new THREE.BufferAttribute(q8(C), 3, true));
      g.setAttribute('aFx', new THREE.BufferAttribute(f8, 4, true));
      g.computeBoundingSphere();
      return g;
    },
  };
}

// ---------- הצללית של דגם מהגאומטריה של vehicles ----------
// עוברים על המשולשים של shell ו-glass ודוגמים NB חתכים לאורך הרכב: גובה עליון ותחתון, רוחב מתחת ומעל קו החלונות,
// תחום הזכוכית, שמשה "עליונה" (קדמית/אחורית — נורמל כלפי מעלה), וצבע ממוצע של הצד ושל הגג (aPaint: צבע קבוע + מסכת צבע).
// סבב r2-perf1: הדגימה היא מחולל (yield כל SCAN_CHUNK משולשים) — העבודה הדחויה של prepare מתחלקת על פני כמה
// פריימים בתקציב של core/idle.js, במקום משימה אחת של 15–40 מ"ש (בפעם הראשונה, לפני שה-JIT התחמם). אותו חישוב
// בדיוק, באותו סדר — אותה צללית.
const SCAN_CHUNK = 64; // r4-stall-drive: ‏192 → 64 (משולש ארוך נדגם בעשרות חתכים — מנה אחת הגיעה ל-8 מ"ש)
// sg / gg — הגאומטריות של הגוף והזכוכית (נלקחות מהרכב פעם אחת, בהתחלה)
function* sampleProfile(sg, gg, L) {
  if (!sg || !sg.attributes.position || !sg.attributes.aPaint) return null;
  const S = {
    top: new Float32Array(NB).fill(-1e9), bot: new Float32Array(NB).fill(1e9), xlo: new Float32Array(NB), xhi: new Float32Array(NB),
    gb: new Float32Array(NB).fill(1e9), gt: new Float32Array(NB).fill(-1e9), gUp: new Float32Array(NB),
    side: new Float32Array(NB * 5), roof: new Float32Array(NB * 5), // r,g,b,mix,weight
  };
  const binOf = (z) => Math.max(0, Math.min(NB - 1, Math.floor(((z + L / 2) / L) * NB)));
  const pts = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  // החיתוך של משולש עם המישור z=zc → עד 3 נקודות (x,y) במערך pts; מחזיר את מספרן
  const cut = (P, i0, i1, i2, zc) => {
    let k = 0;
    const I = [i0, i1, i2];
    for (let e = 0; e < 3; e++) {
      const a = I[e], b = I[(e + 1) % 3];
      const az = P.getZ(a), bz = P.getZ(b);
      if ((az - zc) * (bz - zc) > 0) continue;
      const t = bz === az ? 0 : (zc - az) / (bz - az);
      pts[k * 2] = P.getX(a) + (P.getX(b) - P.getX(a)) * t;
      pts[k * 2 + 1] = P.getY(a) + (P.getY(b) - P.getY(a)) * t;
      k++;
    }
    return k;
  };
  function* scan(g, fn) {
    const P = g.attributes.position, idx = g.index;
    const n = idx ? idx.count : P.count;
    for (let k = 0, c = 0; k + 2 < n; k += 3) {
      if (++c === SCAN_CHUNK) { c = 0; yield; }
      const i0 = idx ? idx.getX(k) : k, i1 = idx ? idx.getX(k + 1) : k + 1, i2 = idx ? idx.getX(k + 2) : k + 2;
      const z0 = P.getZ(i0), z1 = P.getZ(i1), z2 = P.getZ(i2);
      const zmin = Math.min(z0, z1, z2), zmax = Math.max(z0, z1, z2);
      const b0 = binOf(zmin), b1 = binOf(zmax);
      const ax = P.getX(i1) - P.getX(i0), ay = P.getY(i1) - P.getY(i0), az = z1 - z0;
      const bx = P.getX(i2) - P.getX(i0), by = P.getY(i2) - P.getY(i0), bz = z2 - z0;
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, nl = Math.hypot(nx, ny, nz) || 1;
      for (let b = b0; b <= b1; b++) {
        const zc = Math.max(zmin, Math.min(zmax, -L / 2 + ((b + 0.5) / NB) * L));
        const k = cut(P, i0, i1, i2, zc);
        if (k) fn(b, k, nx / nl, ny / nl, nz / nl, nl / 2, i0, i1, i2);
      }
    }
  }
  if (gg && gg.attributes.position) {
    yield* scan(gg, (b, k, nx, ny) => {
      for (let j = 0; j < k; j++) { const y = pts[j * 2 + 1]; if (y < S.gb[b]) S.gb[b] = y; if (y > S.gt[b]) S.gt[b] = y; if (y > S.top[b]) S.top[b] = y; }
      // שמשה קדמית / אחורית (או גג זכוכית): פונה למעלה, לא לצד
      if (Math.abs(ny) > 0.25 && Math.abs(nx) < 0.6) S.gUp[b] = 1;
    });
  }
  const pa = sg.attributes.aPaint;
  yield* scan(sg, (b, k, nx, ny, nz, area, i0, i1, i2) => {
    const belt = S.gt[b] > S.gb[b] + 0.06 ? S.gb[b] : 1e9;
    let ymid = 0;
    for (let j = 0; j < k; j++) {
      const x = Math.abs(pts[j * 2]), y = pts[j * 2 + 1];
      ymid += y / k;
      if (y > S.top[b]) S.top[b] = y;
      if (y < S.bot[b]) S.bot[b] = y;
      if (y <= belt + 0.03) { if (x > S.xlo[b]) S.xlo[b] = x; } else if (x > S.xhi[b]) S.xhi[b] = x;
    }
    // צבע: הממוצע של שלושת הקודקודים (צבע קבוע / לבן לחלק הצבוע) ומסכת הצבע, משוקלל בשטח
    const A = ny > 0.6 ? S.roof : Math.abs(nx) > 0.5 && ymid < belt ? S.side : null;
    if (!A || area <= 0) return;
    for (const i of [i0, i1, i2]) {
      const m = pa.getW(i);
      A[b * 5] += area * (m + (1 - m) * pa.getX(i)); A[b * 5 + 1] += area * (m + (1 - m) * pa.getY(i)); A[b * 5 + 2] += area * (m + (1 - m) * pa.getZ(i));
      A[b * 5 + 3] += area * m; A[b * 5 + 4] += area;
    }
  });
  // תאים ריקים — מהשכן
  for (let pass = 0; pass < 2; pass++) for (let b = 0; b < NB; b++) {
    if (S.top[b] > -1e8) continue;
    const nb = pass ? b + 1 : b - 1;
    if (nb < 0 || nb >= NB || S.top[nb] < -1e8) continue;
    S.top[b] = S.top[nb]; S.bot[b] = S.bot[nb]; S.xlo[b] = S.xlo[nb]; S.xhi[b] = S.xhi[nb];
  }
  for (let b = 0; b < NB; b++) if (S.top[b] < -1e8) return null;
  // תחתית אחת לכל האורך (הנמוכה — סף הדלתות): מעל הגלגלים בגוף המלא יש קשתות; כאן הגלגלים מצוירים על הצד
  let bmin = 1e9;
  for (let b = 0; b < NB; b++) if (S.bot[b] < bmin) bmin = S.bot[b];
  S.bot.fill(Math.max(0.05, bmin));
  return S;
}

// הצללית: חתכים בנקודות השבירה של קו הגג (דאגלס־פויקר) ובמעברי הזכוכית; בין חתכים — 4 פאות לכל צד
// מחולל (ראו sampleProfile): כל מה שנקרא מהרכב (הגוף, הזכוכית, הפנסים, מיקומי הגלגלים) — נלקח בהתחלה, לפני ה-yield
// הראשון: התוצאה זהה לבנייה ברגע ההתחלה גם אם הרכב זז, החליף רמת פירוט או נעלם בינתיים
function* silhouetteGen(o, a, dbg = null) {
  const L = a.len, W = a.wid, H = a.hgt;
  const shell = o.children[0], glass = o.children[1];
  const sg = shell && shell.isMesh ? shell.geometry : null, gg = glass && glass.isMesh ? glass.geometry : null;
  let wheels = null;
  for (const ch of o.children) if (ch.isInstancedMesh && ch.count >= 4) { wheels = ch; break; }
  const wp = [];
  if (wheels) {
    const e = wheels.instanceMatrix.array;
    for (let k = 0; k < Math.min(wheels.count, 8); k++) if (Math.abs(e[k * 16 + 12]) > 0.2 && e[k * 16 + 13] > 0.15) wp.push([e[k * 16 + 12], e[k * 16 + 13], e[k * 16 + 14]]);
  }
  const lg = o.children[3] && o.children[3].isMesh ? o.children[3].geometry : null;
  const S = yield* sampleProfile(sg, gg, L);
  const B = builder();
  const zc = (b) => -L / 2 + ((b + 0.5) / NB) * L;
  const hasG = (b) => S.gt[b] > S.gb[b] + 0.06;
  // החתכים
  const keep = new Uint8Array(NB);
  keep[0] = keep[NB - 1] = 1;
  const dp = (i, j, tol) => {
    let best = -1, bd = tol;
    for (let k = i + 1; k < j; k++) {
      const t = (zc(k) - zc(i)) / (zc(j) - zc(i));
      const d = Math.abs(S.top[k] - (S.top[i] + (S.top[j] - S.top[i]) * t));
      if (d > bd) { bd = d; best = k; }
    }
    if (best < 0) return;
    keep[best] = 1;
    dp(i, best, tol); dp(best, j, tol);
  };
  dp(0, NB - 1, Math.max(0.04, H * 0.03));
  for (let b = 1; b < NB; b++) if (hasG(b) !== hasG(b - 1) || S.gUp[b] !== S.gUp[b - 1]) { keep[b] = 1; keep[b - 1] = 1; }
  const st = [];
  for (let b = 0; b < NB; b++) if (keep[b]) st.push(b);
  // חתך: [z, תחתית, קו חלונות, ראש החלון, גג, רוחב למטה, רוחב בחלון, רוחב בגג]
  const sec = st.map((b, i) => {
    const z = i === 0 ? -L / 2 : i === st.length - 1 ? L / 2 : zc(b);
    const T = S.top[b], Bo = Math.max(0.02, Math.min(S.bot[b], T - 0.2));
    const xl = Math.min(W / 2, S.xlo[b] || W * 0.46);
    if (!hasG(b)) return [z, Bo, T, T, T, xl, xl, xl];
    const belt = Math.max(Bo + 0.1, Math.min(S.gb[b], T));
    let win = Math.min(S.gt[b], T);
    if (T - win < 0.12) win = T;
    const xh = Math.min(xl, S.xhi[b] || xl * 0.9);
    return [z, Bo, belt, win, T, xl, xl + (xh - xl) * 0.75, xh];
  });
  if (dbg) dbg.sec = sec;
  // הצבע של קטע (b0..b1): ממוצע של התאים
  const col = (A, b0, b1, out) => {
    let r = 0, g = 0, bl = 0, m = 0, w = 0;
    for (let b = b0; b <= b1; b++) { r += A[b * 5]; g += A[b * 5 + 1]; bl += A[b * 5 + 2]; m += A[b * 5 + 3]; w += A[b * 5 + 4]; }
    if (w <= 0) return false;
    out.c.setRGB(r / w, g / w, bl / w); out.m = m / w;
    return true;
  };
  const frac = (f, b0, b1) => { let n = 0; for (let b = b0; b <= b1; b++) n += f(b) ? 1 : 0; return n / (b1 - b0 + 1); };
  const sideC = { c: new THREE.Color(1, 1, 1), m: 1 }, roofC = { c: new THREE.Color(1, 1, 1), m: 1 }, prevSide = { c: new THREE.Color(1, 1, 1), m: 1 };
  const fx = (m, glow = 0) => [m, 1, glow, 0];
  for (let i = 0; i + 1 < sec.length; i++) {
    const b0 = st[i], b1 = Math.max(b0, st[i + 1] - (i + 1 < sec.length - 1 ? 1 : 0));
    if (col(S.side, b0, b1, sideC)) { prevSide.c.copy(sideC.c); prevSide.m = sideC.m; } else { sideC.c.copy(prevSide.c); sideC.m = prevSide.m; }
    if (!col(S.roof, b0, b1, roofC)) { roofC.c.copy(sideC.c); roofC.m = sideC.m; }
    const glassBand = frac(hasG, b0, b1) > 0.5, glassTop = frac((b) => S.gUp[b] > 0 && hasG(b), b0, b1) > 0.5;
    const p = sec[i], q = sec[i + 1];
    for (const s of [1, -1]) {
      const v = (X, Y, Z) => [s * X, Y, Z];
      const hs = [s, 0, 0], hw = [s, 0.35, 0], ht = [0, 1, 0];
      B.quad(v(p[5], p[1], p[0]), v(q[5], q[1], q[0]), v(q[5], q[2], q[0]), v(p[5], p[2], p[0]), sideC.c, fx(sideC.m), hs);
      B.quad(v(p[5], p[2], p[0]), v(q[5], q[2], q[0]), v(q[6], q[3], q[0]), v(p[6], p[3], p[0]), glassBand ? GLASS : sideC.c, fx(glassBand ? 0 : sideC.m), hw);
      B.quad(v(p[6], p[3], p[0]), v(q[6], q[3], q[0]), v(q[7], q[4], q[0]), v(p[7], p[4], p[0]), sideC.c, fx(sideC.m), hw);
      B.quad(v(p[7], p[4], p[0]), v(q[7], q[4], q[0]), [0, q[4], q[0]], [0, p[4], p[0]], glassTop ? GLASS : roofC.c, fx(glassTop ? 0 : roofC.m), ht);
    }
  }
  // חזית ואחור
  for (const [i, hz, b] of [[0, -1, st[0]], [sec.length - 1, 1, st[st.length - 1]]]) {
    const p = sec[i], h = [0, 0, hz];
    if (!col(S.side, Math.max(0, b - 3), Math.min(NB - 1, b + 3), sideC)) { sideC.c.set(1, 1, 1); sideC.m = 1; }
    B.quad([-p[5], p[1], p[0]], [p[5], p[1], p[0]], [p[5], p[2], p[0]], [-p[5], p[2], p[0]], sideC.c, fx(sideC.m), h);
    B.quad([-p[5], p[2], p[0]], [p[5], p[2], p[0]], [p[6], p[3], p[0]], [-p[6], p[3], p[0]], hasG(b) ? GLASS : sideC.c, fx(hasG(b) ? 0 : sideC.m), h);
    B.quad([-p[6], p[3], p[0]], [p[6], p[3], p[0]], [p[7], p[4], p[0]], [-p[7], p[4], p[0]], sideC.c, fx(sideC.m), h);
  }
  yield; // r4-stall-drive: גם החיתוך, הגלגלים, הפנסים והאריזה — כל אחד במנה משלו
  // גלגלים: מהמופעים של vehicles (המרכז במערכת המקומית; wp — נאסף בהתחלה); בלי — לפי בסיס הגלגלים
  if (wp.length < 4) {
    wp.length = 0;
    const r = Math.min(0.5, H * 0.22), hw = W / 2 - 0.15;
    for (const z of [-a.wb / 2, a.wb / 2]) for (const s of [1, -1]) wp.push([s * hw, r, z]);
  }
  const atZ = (z) => S.xlo[Math.max(0, Math.min(NB - 1, Math.floor(((z + L / 2) / L) * NB)))] || W / 2;
  // גלגל: מתומן כהה על הצד (בולט 2 ס"מ מהגוף) ופס הצמיג בחצי התחתון — נראה גם מלפנים / מאחור מתחת לפגוש
  const f0 = [0, 0, 0, 0];
  for (const [x, r, z] of wp) {
    const s = Math.sign(x), xi = Math.abs(x) - 0.12, xo = Math.max(Math.abs(x) + 0.1, Math.min(W / 2, atZ(z)) + 0.02);
    const P = (k, X) => { const t = (k + 0.5) * (Math.PI / 4); return [s * X, r - Math.cos(t) * r, z + Math.sin(t) * r]; };
    const c = [s * xo, r, z];
    for (let k = 0; k < 8; k++) {
      B.tri(c, P(k, xo), P(k + 1, xo), RUBBER, f0, [s, 0, 0]);
      const m = (k + 1) * (Math.PI / 4); // אמצע הצלע
      if (Math.cos(m) > -0.2) B.quad(P(k, xi), P(k + 1, xi), P(k + 1, xo), P(k, xo), RUBBER, f0, [0, -Math.cos(m), Math.sin(m)]);
    }
  }
  yield;
  // פנסים: לפי הפנסים של vehicles (קבוצה 0 קדמי, 1 אחורי — LG ב-mesh_car), אחרת ליד קו החלונות
  const lb = [[1e9, -1e9, 1e9, -1e9], [1e9, -1e9, 1e9, -1e9]];
  if (lg && lg.attributes.aGrp) {
    const P = lg.attributes.position, G = lg.attributes.aGrp;
    for (let i = 0; i < P.count; i++) {
      const g = Math.round(G.getX(i)), z = P.getZ(i);
      if (!(g === 0 && z < 0) && !(g === 1 && z > 0)) continue;
      const x = Math.abs(P.getX(i)), y = P.getY(i), e = lb[g];
      if (x < e[0]) e[0] = x; if (x > e[1]) e[1] = x; if (y < e[2]) e[2] = y; if (y > e[3]) e[3] = y;
    }
  }
  for (let g = 0; g < 2; g++) {
    const e = lb[g], p = g ? sec[sec.length - 1] : sec[0];
    if (!(e[1] > e[0] + 0.03 && e[3] > e[2] + 0.02)) { e[0] = p[5] * 0.5; e[1] = p[5] * 0.92; e[2] = Math.max(p[1] + 0.1, p[2] - 0.22); e[3] = Math.max(e[2] + 0.1, p[2] - 0.06); }
    e[0] = Math.max(0.05, Math.min(e[0], p[5] * 0.8)); e[1] = Math.min(e[1], p[5] - 0.01);
    const z = p[0] + (g ? 0.02 : -0.02), h = [0, 0, g ? 1 : -1];
    for (const s of [1, -1]) B.quad([s * e[0], e[2], z], [s * e[1], e[2], z], [s * e[1], e[3], z], [s * e[0], e[3], z], g ? TAIL : HEAD, [0, 0, g ? 2 : 1, 0], h);
  }
  yield;
  return B.build();
}
// בנייה מלאה ברצף (בדיקות, ובלי ctx.defer)
function buildSilhouette(o, a, dbg = null) {
  const it = silhouetteGen(o, a, dbg);
  for (;;) { const r = it.next(); if (r.done) return r.value; }
}
// דגם בלי גאומטריה מוכרת (גיבוי של vehicles): קופסה עם תא נוסעים
function boxSilhouette(a) {
  const L = a.len, W = a.wid, H = a.hgt, B = builder();
  const big = a.kind !== 'car';
  const box = (x0, x1, y0, y1, z0, z1, c, m) => {
    const f = [m, 1, 0, 0];
    B.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], c, f, [0, 1, 0]);
    for (const s of [1, -1]) { const x = s > 0 ? x1 : x0; B.quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], c, f, [s, 0, 0]); }
    for (const s of [1, -1]) { const z = s > 0 ? z1 : z0; B.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], c, f, [0, 0, s]); }
  };
  if (big) { box(-W / 2, W / 2, 0.15 * H, 0.55 * H, -L / 2, L / 2, WHITE, 1); box(-W / 2 + 0.02, W / 2 - 0.02, 0.55 * H, 0.85 * H, -L / 2, L / 2, GLASS, 0); box(-W / 2, W / 2, 0.85 * H, H, -L / 2, L / 2, WHITE, 1); }
  else { box(-W / 2, W / 2, 0.12 * H, 0.6 * H, -L / 2, L / 2, WHITE, 1); box(-W * 0.43, W * 0.43, 0.6 * H, H, -L * 0.2, L * 0.3, GLASS, 0); }
  return B.build();
}

// לבדיקות (node): החתכים והמשולשים של צללית
export function _debugSilhouette(o, a) {
  const dbg = {};
  const g = buildSilhouette(o, a, dbg);
  return { tris: g.attributes.position.count / 3, sec: dbg.sec };
}

export function createFarCars({ ctx, root, isSiren }) {
  const U = { uFill: { value: 0.3 }, uHead: { value: 0 }, uTail: { value: 0 }, uWin: { value: 0.04 } };
  // DoubleSide: המטוס (כנפיים דקות) — לגופים הסגורים אין הבדל נראה
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide });
  // צבע: קבוע, או מעורבב לצבע של המופע (aFx.x). מילוי יום (aFx.y): לרכב המלא יש מפת סביבה — בלי זה הצללית כהה מדי ביום.
  // זוהר (aFx.z): פנס קדמי / אחורי (כשהאורות דולקים), חלון (בלילה)
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute vec4 aFx;\nvarying vec4 vFx;\n' + sh.vertexShader.replace('#include <color_vertex>', `vFx = aFx;
      vColor = vec4( color, 1.0 );
      #ifdef USE_BATCHING_COLOR
        vColor.rgb = mix( color, color * getBatchingColor( getIndirectIndex( gl_DrawID ) ).rgb, aFx.x );
      #endif`);
    sh.fragmentShader = 'uniform float uFill, uHead, uTail, uWin;\nvarying vec4 vFx;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * ( uFill * vFx.y );
      float gk = vFx.z * 4.0;
      if ( gk > 3.5 ) totalEmissiveRadiance += diffuseColor.rgb * 2.5;
      else if ( gk > 0.5 ) totalEmissiveRadiance += gk < 1.5 ? vec3( 1.0, 0.93, 0.8 ) * uHead : gk < 2.5 ? vec3( 1.0, 0.05, 0.03 ) * uTail : vec3( 1.0, 0.69, 0.35 ) * uWin;`);
  };
  mat.customProgramCacheKey = () => 'traffic-far-batch';

  let bm = null, failed = false;
  let used = 0, shown = 0;
  const geoOf = new Map(); // דגם → מזהה גאומטריה
  function ensure(verts) {
    if (failed) return false;
    try {
      if (!bm) {
        bm = new THREE.BatchedMesh(MAX_INST, Math.max(24000, verts * 2), undefined, mat);
        bm.name = 'traffic-far';
        bm.sortObjects = false; // אטום — בלי מיון (וקריאה ל-sort בכל פריים)
        bm.frustumCulled = false; // החיתוך — לכל מופע (perObjectFrustumCulled)
        bm.visible = false;
        bm.matrixAutoUpdate = false; // r6-cpu: בראשית, המיקומים — במטריצות המופעים
        root.add(bm);
      } else if (bm.unusedVertexCount < verts) bm.setGeometrySize(bm._maxVertexCount + Math.max(verts, 16000), bm._maxIndexCount);
      return true;
    } catch (e) { failed = true; ctx.warn('traffic: השכבה הרחוקה לא נבנתה — ' + e.message); return false; }
  }
  function addGeo(g) {
    if (!ensure(g.attributes.position.count)) return -1;
    try {
      const id = bm.addGeometry(g);
      // מופע ראשון (מוסתר) עם צבע — טקסטורת הצבעים קיימת כבר בקומפילציה מראש (render.prewarm), בלי תוכנית חדשה בשימוש הראשון
      if (bm.instanceCount === 0) { const k = bm.addInstance(id); bm.setColorAt(k, WHITE); bm.setVisibleAt(k, false); }
      return id;
    } catch (e) { ctx.warn('traffic: גאומטריה רחוקה — ' + e.message); return -1; } finally { g.dispose(); }
  }
  // מופע: מזהה גאומטריה, מטריצה וצבע; false — אין מקום (ממשיכים לצייר את המקור)
  // (מה שכבר במקום — הגאומטריה, הצבע, הנראות של המקום מהפריים הקודם — לא נכתב שוב; רק המטריצה בכל פריים)
  const slotGid = new Int32Array(MAX_INST).fill(-1), slotCol = new Float32Array(MAX_INST * 3).fill(-1);
  function put(gid, m, color) {
    if (gid < 0 || !bm || used >= MAX_INST) return false;
    const k = used;
    if (k >= bm.instanceCount) { bm.addInstance(gid); slotGid[k] = gid; } else if (slotGid[k] !== gid) { bm.setGeometryIdAt(k, gid); slotGid[k] = gid; }
    bm.setMatrixAt(k, m);
    if (slotCol[k * 3] !== color.r || slotCol[k * 3 + 1] !== color.g || slotCol[k * 3 + 2] !== color.b) {
      bm.setColorAt(k, color);
      slotCol[k * 3] = color.r; slotCol[k * 3 + 1] = color.g; slotCol[k * 3 + 2] = color.b;
    }
    if (k >= shown) bm.setVisibleAt(k, true);
    used++;
    return true;
  }

  function lightsOn(R) {
    if (!R || !R.isNight) return false;
    if (R.isNight()) return true;
    const w = R.weather ? R.weather() : null;
    return w === 'fog' || w === 'storm' || w === 'rain';
  }

  let cam = null, low = false, night = false;
  // כלי בדיקה (?test&far=all): כל רכבי התנועה בשכבה הרחוקה — לצילום הצלליות מקרוב
  const forceAll = !!(ctx.params && ctx.params.get && ctx.params.get('test') != null && ctx.params.get('far') === 'all');
  function begin() {
    const R = ctx.api('render');
    cam = R && R.camera ? R.camera() : null;
    low = !!(R && R.quality && R.quality() === 'low');
    const sd = R && R.sunDirection ? R.sunDirection() : null;
    const day = sd ? Math.max(0, Math.min(1, sd.y * 2.2 + 0.1)) : 1;
    night = !!(R && R.isNight && R.isNight());
    const on = lightsOn(R);
    U.uFill.value = 0.04 + 0.34 * day;
    U.uHead.value = on ? 1.6 : 0;
    U.uTail.value = on ? 1.1 : 0;
    U.uWin.value = night ? 1.6 : 0.04;
    used = 0;
    if (cam && low) {
      cam.updateMatrixWorld();
      _pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      _fr.setFromProjectionMatrix(_pm, cam.coordinateSystem, cam.reversedDepth);
    }
  }

  // agents — רשימת הסוכנים של התנועה (a.vid, a.type, a.len, a.wid, a.hgt, a.kind, a.wb, a.far)
  function cars(agents) {
    const V = ctx.api('vehicles');
    if (!cam || !V || !V.object3d) { for (let i = 0; i < agents.length; i++) agents[i].far = false; return; }
    const cp = cam.position;
    const FQ = low ? FAR_LOW : FAR_DEF, fo = FQ[0], fi = FQ[1];
    let built = 0;
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      const o = V.object3d(a.vid);
      // vehicles מסתירה רכב מעבר לטווח הציור — אז גם כאן לא מציירים
      if (!o || !o.visible) { a.far = false; continue; }
      const p = o.position;
      const dx = p.x - cp.x, dy = p.y - cp.y, dz = p.z - cp.z, d2 = dx * dx + dy * dy + dz * dz;
      const siren = isSiren(a.type);
      const lim = a.far ? fi : fo;
      a.far = (d2 > lim * lim || forceAll) && !siren && used < CAP_CARS;
      if (!a.far) {
        if (a.partMask) showParts(o, a, d2);
        // קרוב ומחוץ לשדה הראייה (low): מסתירים את כל הרכב — אחרת הגלגלים (בלי חיתוך) נשארים קריאת ציור
        if (low && !siren) {
          _sph.center.set(p.x, p.y + a.hgt * 0.5, p.z);
          _sph.radius = a.len * 0.5 + CULL_PAD;
          if (!_fr.intersectsSphere(_sph)) o.visible = false;
        }
        continue;
      }
      let gid = geoOf.get(a.type);
      // צללית שעוד לא מוכנה: נבנית במנות בעבודה הדחויה (prepare; r2-perf1 — לא בתוך הפריים) ועד אז הרכב נשאר מלא.
      // בלי ctx.defer — כאן, אחת בכל פריים לכל היותר
      if (gid === undefined && ctx.defer) { prepare(a); a.far = false; if (a.partMask) showParts(o, a, d2); continue; }
      if (gid === undefined && built >= 1) { a.far = false; if (a.partMask) showParts(o, a, d2); continue; }
      if (gid === undefined) { built++; gid = buildType(a.type, o, a); }
      _m.compose(p, o.quaternion, _one);
      // הצבע: חומר הצבע של הגוף (הילד הראשון — shell של vehicles), או צבע ההופעה
      const sh = o.children[0];
      const mc = sh && sh.material && sh.material.color;
      if (mc && mc.isColor) _c.copy(mc); else _c.set(a.color ?? 0xd8d8d8);
      if (!put(gid, _m, _c)) { a.far = false; if (a.partMask) showParts(o, a, d2); continue; }
      // עטיפת מותג של city (brands/wraps.js — רשת 'brands-wrap' בתוך קבוצת הרכב, אוטובוס/משאית עד 160 מ'): נשארת גלויה מעל
      // הצללית — מסתירים רק את החלקים של vehicles. בלי עטיפה — את כל הקבוצה
      const wi = o.children.length > 6 ? wrapIndex(o) : -1; // (רכב בלי ילדים נוספים — אין עטיפה)
      if (wi < 0) { if (a.partMask) showParts(o, a, d2); o.visible = false; } else hideParts(o, a, wi);
    }
  }
  function wrapIndex(o) {
    const ch = o.children;
    for (let k = ch.length - 1; k >= 0; k--) if (ch[k].name === 'brands-wrap') return k;
    return -1;
  }
  // a.partMask — החלקים שהוסתרו (כל פריים: vehicles מחליפה LOD ומדליקה את detail בעצמה)
  function hideParts(o, a, wi) {
    const ch = o.children;
    for (let k = 0; k < ch.length && k < 30; k++) if (k !== wi && ch[k].visible) { ch[k].visible = false; a.partMask |= 1 << k; }
  }
  // החזרה: detail (הילד השלישי) רק כש-vehicles בפירוט מלא (עד 70 מ' — LOD_FAR שלה)
  function showParts(o, a, d2) {
    const ch = o.children;
    for (let k = 0; k < ch.length && k < 30; k++) if (a.partMask & (1 << k)) ch[k].visible = k !== 2 || d2 < 70 * 70;
    a.partMask = 0;
  }

  // הרכב יוצא מהתנועה (index.js dropAgent) — מחזירים את החלקים שהוסתרו (רכב רחוק עם עטיפה)
  function release(a) {
    if (!a.partMask) return;
    const V = ctx.api('vehicles');
    const o = V && V.object3d ? V.object3d(a.vid) : null;
    if (o) showParts(o, a, 0);
    a.partMask = 0;
  }

  // הצללית של דגם: נבנית פעם אחת (בזמן פנוי אחרי ההופעה — prepare; ואם עדיין אין — כאן, אחת בפריים)
  function buildType(type, o, dims) {
    let g = null;
    try { g = buildSilhouette(o, dims); } catch (e) { ctx.warn('traffic: צללית ' + type + ' — ' + e.message); }
    return finishType(type, g, dims);
  }
  function finishType(type, g, dims) {
    const gid = addGeo(g || boxSilhouette(dims));
    geoOf.set(type, gid);
    return gid;
  }
  // רכב תנועה חדש (index.js newAgent): אם לדגם עוד אין צללית — לבנות אותה בזמן פנוי (ctx.defer; בבדיקה — בסוף הצעד),
  // לפני שהרכב מתרחק. לא נוגע בסימולציה
  const pending = new Set();
  function prepare(a) {
    const type = a.type;
    if (geoOf.has(type) || pending.has(type) || !ctx.defer || isSiren(type)) return;
    pending.add(type);
    const vid = a.vid, dims = { len: a.len, wid: a.wid, hgt: a.hgt, wb: a.wb, kind: a.kind };
    // r2-perf1: במנות — כל הרצה מקדמת את המחולל עד ה-deadline של העבודה הדחויה, ו-true מחזיר אותה לתור
    let it = null, built = null;
    ctx.defer((deadline) => {
      if (geoOf.has(type)) { pending.delete(type); return false; }
      // r3-perf3: ההוספה ל-BatchedMesh (העתקה + העלאה) — במנה נפרדת, לא באותה מנה עם סוף בניית הצללית
      if (built) { pending.delete(type); finishType(type, built.g, dims); return false; }
      if (!it) {
        const V = ctx.api('vehicles');
        const o = V && V.object3d ? V.object3d(vid) : null;
        if (!o || o.children.length < 2) { pending.delete(type); return false; }
        it = silhouetteGen(o, dims);
      }
      let g = null;
      try {
        for (;;) {
          const r = it.next();
          if (r.done) { g = r.value; break; }
          if (performance.now() >= deadline) return true;
        }
      } catch (e) { ctx.warn('traffic: צללית ' + type + ' — ' + e.message); g = null; }
      built = { g };
      return true;
    }, { key: 'traffic-far:' + type, maxWaitMs: 1500 });
  }

  // תחבורה: צורה מכמה חלקים [{g, glass?, glow?}] (צבעי הקודקודים; זכוכית — כהה; glow 3 חלון בלילה, 4 מואר תמיד) → מזהה,
  // ‎-1 אם אין שכבה
  function shape(parts) {
    const B = builder();
    for (const p of parts) if (p && p.g && p.g.attributes.position) B.add(p.g, p.glass ? GLASS : null, [0, 0, p.glow || 0, 0]);
    return B.count() ? addGeo(B.build()) : -1;
  }

  function end() {
    if (!bm) return;
    for (let k = used; k < shown; k++) bm.setVisibleAt(k, false);
    shown = used;
    bm.visible = used > 0;
  }

  function dispose() {
    if (bm) { root.remove(bm); bm.dispose(); }
    mat.dispose();
  }
  return {
    begin, cars, end, shape, prepare, release, dispose,
    // תחבורה: מופע של צורה (מטריצה מקומית=עולם) — false כשאין מקום או שאין שכבה
    put: (gid, m) => put(gid, m, WHITE),
    lowQ: () => low,
    camera: () => cam,
    count: () => used,
  };
}
