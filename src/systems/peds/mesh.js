// הולכי הרגל — הדמות: גאומטריה אחת לכל הדמויות (InstancedMesh), עם "שלד" בשיידר: כל קודקוד שייך לחלק
// (גוף, ראש, ירך/שוק שמאל וימין, יד שמאל וימין, עגלה, מטרייה), והשיידר מסובב את החלקים סביב המפרקים לפי
// מצב ההליכה של המופע (שלב, משרעת, תנוחה) — רגליים וידיים זזות באמת, בקריאת ציור אחת לכל רמת פירוט.
// הצבעים — לכל מופע (חולצה, מכנסיים, עור+שיער, אביזר) ו"משבצת צבע" לכל קודקוד. האביזרים (כובע שחור, כובע מצחייה,
// כיפה, זקן, תיק, תרמיל, עגלת קניות, מטרייה) — לפי דגלים: אביזר שלא שייך למופע מתכווץ לנקודה (משולשים ריקים).
// כולם גברים, בחורים וילדים; לבוש צנוע (שרוולים, מכנסיים ארוכים). מרחב הדמות: Y למעלה, פנים אל ‎+Z, הקרקע ב-0, גובה 1.75.
import * as THREE from 'three';

// חלקים
export const P = { BODY: 0, HEAD: 1, THL: 2, SHL: 3, THR: 4, SHR: 5, ARL: 6, ARR: 7, CART: 8, UMB: 9 };
// משבצות צבע
const S = { SKIN: 0, SHIRT: 1, PANTS: 2, SHOE: 3, HAIR: 4, ACC: 5, SHADOW: 6, METAL: 7, WHITE: 8, BLACK: 9, SLEEVE: 10 };
// דגלי אביזרים (מספר שלם במופע)
export const F = { HAT: 1, CAP: 2, KIPPAH: 4, BEARD: 8, BAG: 16, PACK: 32, CART: 64, UMB: 128, JACKET: 256 };

// המפרקים (גובה 1.75)
const HIP_Y = 0.9, HIP_X = 0.095, KNEE_Y = 0.48, SH_Y = 1.42, SH_X = 0.2, NECK_Y = 1.5;

class G {
  constructor() { this.pos = []; this.nrm = []; this.part = []; this.slot = []; this.flag = []; this.idx = []; }
  // קופסה מחודדת: מרכז התחתית (x, y0, z) עד y1, רוחב/עומק בתחתית ובחלק העליון
  box(part, slot, x, y0, y1, w0, d0, w1 = w0, d1 = d0, flag = 0, zOff1 = 0, caps = true) {
    const b = [[x - w0 / 2, y0, -d0 / 2], [x + w0 / 2, y0, -d0 / 2], [x + w0 / 2, y0, d0 / 2], [x - w0 / 2, y0, d0 / 2]];
    const t = [[x - w1 / 2, y1, -d1 / 2 + zOff1], [x + w1 / 2, y1, -d1 / 2 + zOff1], [x + w1 / 2, y1, d1 / 2 + zOff1], [x - w1 / 2, y1, d1 / 2 + zOff1]];
    const quad = (a, bb, c, d) => this.quad(part, slot, flag, a, bb, c, d);
    quad(b[0], b[1], t[1], t[0]); // אחורה (‎-Z)
    quad(b[2], b[3], t[3], t[2]); // קדימה
    quad(b[1], b[2], t[2], t[1]); // ימין
    quad(b[3], b[0], t[0], t[3]); // שמאל
    if (caps) { quad(t[0], t[1], t[2], t[3]); quad(b[3], b[2], b[1], b[0]); }
  }
  // קופסה חופשית (מרכז, מידות) — לאביזרים
  cube(part, slot, cx, cy, cz, sx, sy, sz, flag = 0) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    const q = (a, b, c, d) => this.quad(part, slot, flag, a, b, c, d);
    q([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]);
    q([x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1]);
    q([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]);
    q([x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]);
    q([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]);
    q([x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]);
  }
  quad(part, slot, flag, a, b, c, d) {
    // נורמל — מהמכפלה הווקטורית; הסדר: נגד כיוון השעון כשמסתכלים מבחוץ
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const i0 = this.pos.length / 3;
    for (const p of [a, b, c, d]) { this.pos.push(p[0], p[1], p[2]); this.nrm.push(nx, ny, nz); this.part.push(part); this.slot.push(slot); this.flag.push(flag); }
    this.idx.push(i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2);
  }
  tri(part, slot, flag, a, b, c, n) {
    const i0 = this.pos.length / 3;
    for (const p of [a, b, c]) { this.pos.push(p[0], p[1], p[2]); this.nrm.push(n[0], n[1], n[2]); this.part.push(part); this.slot.push(slot); this.flag.push(flag); }
    this.idx.push(i0, i0 + 1, i0 + 2);
  }
  // כיפה (חצי כדור שטוח) / קונוס: טבעת של n צלעות ברדיוס r בגובה y, וקודקוד ב-(cx, top, cz)
  cone(part, slot, flag, cx, y, cz, r, top, n, rz = r) {
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      const A = [cx + Math.cos(a0) * r, y, cz + Math.sin(a0) * rz], B = [cx + Math.cos(a1) * r, y, cz + Math.sin(a1) * rz], T = [cx, top, cz];
      const am = (a0 + a1) / 2;
      const n0 = [Math.cos(am) * 0.7, top > y ? 0.7 : -0.7, Math.sin(am) * 0.7];
      if (top > y) this.tri(part, slot, flag, A, T, B, n0); else this.tri(part, slot, flag, A, B, T, n0);
    }
  }
  // דיסק אופקי
  disc(part, slot, flag, cx, y, cz, r, n, up = true, rz = r) {
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      const A = [cx + Math.cos(a0) * r, y, cz + Math.sin(a0) * rz], B = [cx + Math.cos(a1) * r, y, cz + Math.sin(a1) * rz];
      if (up) this.tri(part, slot, flag, A, [cx, y, cz], B, [0, 1, 0]); else this.tri(part, slot, flag, A, B, [cx, y, cz], [0, -1, 0]);
    }
  }
  // גוף סיבוב (ראש): פרופיל [y, r] מלמטה למעלה, n צלעות, rz — יחס עומק; slotAt(x, y, z) — משבצת הצבע לכל קודקוד
  lathe(part, prof, n, rz, slotAt, cz = 0, flag = 0) {
    const ring = (k) => { const [y, r] = prof[k]; const out = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; out.push([Math.sin(a) * r, y, cz + Math.cos(a) * r * rz]); } return out; };
    const nrmOf = (p, k) => { const dy = k + 1 < prof.length ? prof[k + 1][1] - prof[Math.max(0, k - 1)][1] : -1; const l = Math.hypot(p[0], (p[2] - cz) / rz) || 1; const ny = -dy * 0.8; const L2 = Math.hypot(p[0] / l, ny, (p[2] - cz) / rz / l) || 1; return [p[0] / l / L2, ny / L2, (p[2] - cz) / rz / l / L2]; };
    for (let k = 0; k + 1 < prof.length; k++) {
      const A = ring(k), B = ring(k + 1);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const quad = [A[i], A[j], B[j], B[i]], ks = [k, k, k + 1, k + 1];
        const i0 = this.pos.length / 3;
        quad.forEach((p, m) => { const nn = nrmOf(p, ks[m]); this.pos.push(p[0], p[1], p[2]); this.nrm.push(nn[0], nn[1], nn[2]); this.part.push(part); this.slot.push(slotAt(p[0], p[1], p[2])); this.flag.push(flag); });
        this.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
      }
    }
    // מכסה עליון
    const T = ring(prof.length - 1), top = [0, prof[prof.length - 1][0] + 0.01, cz];
    for (let i = 0; i < n; i++) this.tri(part, slotAt(0, top[1], cz - 0.05), flag, T[i], T[(i + 1) % n], top, [0, 1, 0]);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.part, 1));
    g.setAttribute('aSlot', new THREE.Float32BufferAttribute(this.slot, 1));
    g.setAttribute('aFlag', new THREE.Float32BufferAttribute(this.flag, 1));
    g.setIndex(this.idx);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.2);
    return g;
  }
}

// רמה 0 (קרוב): ~250 משולשים
function nearGeometry() {
  const g = new G();
  // צל רך מתחת לרגליים
  g.disc(P.BODY, S.SHADOW, 0, 0, 0.012, 0, 0.32, 6, true, 0.24);
  // נעליים (חלק מהשוק — זזות איתה)
  for (const [sd, part] of [[-1, P.SHL], [1, P.SHR]]) {
    g.box(part, S.SHOE, sd * HIP_X, 0, 0.08, 0.1, 0.24, 0.1, 0.22, 0, 0.03);
    g.box(part, S.PANTS, sd * HIP_X, 0.08, KNEE_Y, 0.105, 0.12, 0.12, 0.135, 0, 0, false);
  }
  for (const [sd, part] of [[-1, P.THL], [1, P.THR]]) g.box(part, S.PANTS, sd * HIP_X, KNEE_Y - 0.02, HIP_Y + 0.02, 0.13, 0.145, 0.16, 0.17, 0, 0, false);
  // אגן וגו (חולצה; מעיל — הגו ארוך יותר בצבע האביזר? לא: מעיל = שרוולים בצבע החולצה וגוף כהה — דגל JACKET בשיידר)
  g.box(P.BODY, S.PANTS, 0, HIP_Y - 0.06, HIP_Y + 0.06, 0.34, 0.2, 0.35, 0.2);
  g.box(P.BODY, S.SHIRT, 0, HIP_Y + 0.06, SH_Y + 0.02, 0.35, 0.21, 0.42, 0.24, 0, 0.0);
  g.box(P.BODY, S.SHIRT, 0, SH_Y + 0.02, SH_Y + 0.07, 0.42, 0.24, 0.16, 0.14, 0, 0, false);
  g.box(P.BODY, S.WHITE, 0, SH_Y + 0.05, SH_Y + 0.08, 0.15, 0.13, 0.13, 0.12, 0, 0.0, false); // צווארון
  // צוואר וראש
  g.box(P.HEAD, S.SKIN, 0, NECK_Y - 0.03, NECK_Y + 0.07, 0.09, 0.09, 0.09, 0.09, 0, 0, false);
  // הראש: גוף סיבוב של 8 צלעות; השיער — הקודקודים העליונים והאחוריים (מעבר רך בין עור לשיער)
  const Y0 = NECK_Y;
  const hair = (x, y, z) => (y > Y0 + 0.235 || (z < -0.035 && y > Y0 + 0.11) ? S.HAIR : S.SKIN);
  g.lathe(P.HEAD, [[Y0 + 0.05, 0.062], [Y0 + 0.085, 0.08], [Y0 + 0.14, 0.095], [Y0 + 0.2, 0.1], [Y0 + 0.25, 0.092], [Y0 + 0.285, 0.06]], 8, 1.12, hair, 0.005);
  g.cube(P.HEAD, S.SKIN, 0, Y0 + 0.155, 0.105, 0.03, 0.045, 0.035); // אף
  g.cube(P.HEAD, S.BLACK, -0.036, Y0 + 0.185, 0.098, 0.022, 0.014, 0.01); // עיניים
  g.cube(P.HEAD, S.BLACK, 0.036, Y0 + 0.185, 0.098, 0.022, 0.014, 0.01);
  for (const sd of [-1, 1]) g.cube(P.HEAD, S.SKIN, sd * 0.1, Y0 + 0.16, 0, 0.02, 0.05, 0.035); // אוזניים
  // זקן
  g.box(P.HEAD, S.HAIR, 0, NECK_Y + 0.035, NECK_Y + 0.135, 0.12, 0.06, 0.185, 0.07, F.BEARD, 0.065);
  // כיפה
  g.cone(P.HEAD, S.ACC, F.KIPPAH, 0, NECK_Y + 0.29, -0.03, 0.065, NECK_Y + 0.31, 6);
  // כובע שחור עם שוליים
  g.disc(P.HEAD, S.BLACK, F.HAT, 0, NECK_Y + 0.255, 0, 0.18, 8, true);
  g.disc(P.HEAD, S.BLACK, F.HAT, 0, NECK_Y + 0.25, 0, 0.18, 8, false);
  g.box(P.HEAD, S.BLACK, 0, NECK_Y + 0.25, NECK_Y + 0.4, 0.2, 0.2, 0.17, 0.17, F.HAT);
  // כובע מצחייה
  g.cone(P.HEAD, S.ACC, F.CAP, 0, NECK_Y + 0.24, -0.005, 0.105, NECK_Y + 0.33, 6, 0.115);
  g.box(P.HEAD, S.ACC, 0, NECK_Y + 0.235, NECK_Y + 0.25, 0.15, 0.1, 0.15, 0.1, F.CAP, 0, true);
  // ידיים: שרוול ארוך עד פרק היד, כף יד
  for (const [sd, part] of [[-1, P.ARL], [1, P.ARR]]) {
    const x = sd * (SH_X + 0.03);
    g.box(part, S.SLEEVE, x, 0.8, SH_Y + 0.04, 0.085, 0.09, 0.105, 0.115);
    g.box(part, S.SKIN, x, 0.66, 0.8, 0.07, 0.08, 0.08, 0.085);
  }
  // תיק ביד ימין
  g.cube(P.ARR, S.ACC, SH_X + 0.06, 0.56, 0.0, 0.07, 0.24, 0.32, F.BAG);
  // תרמיל על הגב
  g.cube(P.BODY, S.ACC, 0, 1.18, -0.17, 0.3, 0.36, 0.12, F.PACK);
  // עגלת קניות לפני הגוף (הידיים קדימה — תנוחה 3)
  g.box(P.CART, S.METAL, 0, 0.45, 0.85, 0.5, 0.6, 0.56, 0.7, F.CART, 0, true);
  g.cube(P.CART, S.ACC, 0, 0.82, 0.62, 0.4, 0.08, 0.5, F.CART); // הקניות (צבע)
  g.cube(P.CART, S.BLACK, 0, 0.92, 0.24, 0.52, 0.04, 0.04, F.CART); // הידית
  g.cube(P.CART, S.BLACK, 0, 0.2, 0.62, 0.46, 0.4, 0.04, F.CART);   // הגלגלים (מסגרת)
  // מטרייה (מעל הראש, ביד ימין)
  g.cone(P.UMB, S.ACC, F.UMB, 0.12, 1.98, 0.12, 0.55, 2.2, 8);
  g.cone(P.UMB, S.ACC, F.UMB, 0.12, 1.98, 0.12, 0.55, 1.93, 8);
  g.box(P.UMB, S.BLACK, 0.12, 1.2, 2.2, 0.02, 0.02, 0.02, 0.02, F.UMB, 0, false);
  return g.geometry();
}

// רמה 1 (רחוק): ~70 משולשים — אותם חלקים, צורות פשוטות
function farGeometry() {
  const g = new G();
  for (const [sd, part] of [[-1, P.SHL], [1, P.SHR]]) { g.box(part, S.SHOE, sd * HIP_X, 0, 0.07, 0.11, 0.22, 0.11, 0.2, 0, 0, false); g.box(part, S.PANTS, sd * HIP_X, 0.07, KNEE_Y, 0.11, 0.13, 0.12, 0.14, 0, 0, false); }
  for (const [sd, part] of [[-1, P.THL], [1, P.THR]]) g.box(part, S.PANTS, sd * HIP_X, KNEE_Y - 0.02, HIP_Y + 0.04, 0.14, 0.15, 0.16, 0.17, 0, 0, false);
  g.box(P.BODY, S.SHIRT, 0, HIP_Y - 0.02, SH_Y + 0.06, 0.36, 0.21, 0.42, 0.24, 0, 0, true);
  g.box(P.HEAD, S.SKIN, 0, NECK_Y, NECK_Y + 0.25, 0.16, 0.19, 0.16, 0.19, 0, 0, false);
  g.box(P.HEAD, S.HAIR, 0, NECK_Y + 0.22, NECK_Y + 0.29, 0.17, 0.2, 0.15, 0.18, 0, 0, true);
  g.box(P.HEAD, S.BLACK, 0, NECK_Y + 0.25, NECK_Y + 0.4, 0.26, 0.26, 0.17, 0.17, F.HAT, 0, true);
  for (const [sd, part] of [[-1, P.ARL], [1, P.ARR]]) g.box(part, S.SLEEVE, sd * (SH_X + 0.03), 0.68, SH_Y + 0.04, 0.08, 0.09, 0.1, 0.11, 0, 0, false);
  g.cube(P.CART, S.METAL, 0, 0.65, 0.6, 0.5, 0.45, 0.6, F.CART);
  g.cone(P.UMB, S.ACC, F.UMB, 0.12, 1.98, 0.12, 0.55, 2.2, 6);
  return g.geometry();
}

const VERT_HEAD = /* glsl */ `
attribute float aPart;
attribute float aSlot;
attribute float aFlag;
attribute vec4 iShirt;   // rgb, אור לילה (0..1)
attribute vec4 iPants;   // rgb, -
attribute vec4 iSkin;    // rgb עור, w = גוון השיער (0 שחור .. 1 לבן)
attribute vec4 iAcc;     // rgb אביזר, w = דגלים
attribute vec4 iAnim;    // שלב ההליכה, משרעת, תנוחה (0 הליכה/עמידה, 1 ישיבה, 2 ידיים למעלה, 3 עגלה, 4 נפנוף), סיבוב הראש
varying vec3 vPedCol;
mat3 rX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
`;

// הסיבוב "קדימה" (‎+Z) של איבר שתלוי כלפי מטה: rX(-a)
const VERT_RIG = /* glsl */ `
  vec3 pp = position; vec3 nn = normal;
  int fl = int(iAcc.w + 0.5);
  int need = int(aFlag + 0.5);
  float part = aPart;
  float ph = iAnim.x, amp = iAnim.y, pose = iAnim.z;
  float sw = sin(ph);
  float thL = sw * 0.5 * amp, thR = -thL;
  float knL = max(0.0, sin(ph + 1.9)) * 0.75 * amp, knR = max(0.0, sin(ph + 1.9 + 3.14159)) * 0.75 * amp;
  float arL = -sw * 0.42 * amp - 0.04, arR = sw * 0.42 * amp - 0.04;
  if (pose > 0.5 && pose < 1.5) { thL = thR = 1.5; knL = knR = 1.5; arL = arR = 0.45; }
  else if (pose > 1.5 && pose < 2.5) { arL = arR = 2.7; }
  else if (pose > 2.5 && pose < 3.5) { arL = arR = 1.05; }
  else if (pose > 3.5) { arR = 2.5 + 0.3 * sin(ph * 3.0); }
  if ((fl & ${F.CART}) != 0) { arL = arR = 1.05; }
  if ((fl & ${F.UMB}) != 0) { arR = 1.2; }
  if (need != 0 && (fl & need) == 0) { pp = vec3(0.0, 1.0, 0.0); }
  else if (part > 0.5 && part < 1.5) {
    vec3 pv = vec3(0.0, ${NECK_Y.toFixed(3)}, 0.0);
    mat3 r = rY(iAnim.w); pp = pv + r * (pp - pv); nn = r * nn;
  } else if (part > 1.5 && part < 5.5) {
    bool left = part < 3.5; bool shin = (part > 2.5 && part < 3.5) || part > 4.5;
    float th = left ? thL : thR, kn = left ? knL : knR;
    vec3 hip = vec3(left ? -${HIP_X} : ${HIP_X}, ${HIP_Y}, 0.0);
    if (shin) {
      vec3 knee = vec3(hip.x, ${KNEE_Y}, 0.0);
      vec3 knee2 = hip + rX(-th) * (knee - hip);
      mat3 r = rX(-(th - kn)); pp = knee2 + r * (pp - knee); nn = r * nn;
    } else { mat3 r = rX(-th); pp = hip + r * (pp - hip); nn = r * nn; }
  } else if (part > 5.5 && part < 7.5) {
    bool left = part < 6.5;
    vec3 sh = vec3(left ? -${SH_X} : ${SH_X}, ${SH_Y}, 0.0);
    mat3 r = rX(-(left ? arL : arR)); pp = sh + r * (pp - sh); nn = r * nn;
  }
  // צבע
  float sl = aSlot;
  vec3 c = iShirt.rgb;
  if (sl < 0.5) c = iSkin.rgb;
  else if (sl < 1.5) c = ((fl & ${F.JACKET}) != 0) ? iAcc.rgb * 0.35 + vec3(0.03) : iShirt.rgb;
  else if (sl < 2.5) c = iPants.rgb;
  else if (sl < 3.5) c = vec3(0.06, 0.05, 0.045);
  else if (sl < 4.5) c = mix(vec3(0.07, 0.055, 0.045), vec3(0.72, 0.71, 0.69), iSkin.w);
  else if (sl < 5.5) c = iAcc.rgb;
  else if (sl < 6.5) c = vec3(0.13, 0.13, 0.14);
  else if (sl < 7.5) c = vec3(0.62, 0.64, 0.66);
  else if (sl < 8.5) c = vec3(0.9, 0.9, 0.88);
  else if (sl < 9.5) c = vec3(0.04, 0.04, 0.045);
  else c = ((fl & ${F.JACKET}) != 0) ? iAcc.rgb * 0.35 + vec3(0.03) : iShirt.rgb;
  vPedCol = c;
  vec3 objectNormal = nn;
`;

export function makePedMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0 });
  m.name = 'peds';
  m.userData.glow = { value: 0 }; // בלילה — מעט "אור" עצמי (פנסי הרחוב בעיר מזויפים, לא אורות אמיתיים)
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = VERT_HEAD + sh.vertexShader
      .replace('#include <beginnormal_vertex>', VERT_RIG)
      .replace('#include <begin_vertex>', 'vec3 transformed = pp;');
    sh.uniforms.uPedGlow = m.userData.glow;
    sh.fragmentShader = 'varying vec3 vPedCol;\nuniform float uPedGlow;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= vPedCol;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vPedCol * uPedGlow;');
  };
  m.customProgramCacheKey = () => 'peds-v1';
  return m;
}

// InstancedMesh עם תכונות המופע; שתי רמות פירוט חולקות חומר אחד (תוכנית שיידר אחת)
export function makePedMeshes(maxNear, maxFar) {
  const mat = makePedMaterial();
  const mk = (geo, max, name) => {
    const ATTR = ['iShirt', 'iPants', 'iSkin', 'iAcc', 'iAnim'];
    for (const a of ATTR) { const at = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); at.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(a, at); }
    const m = new THREE.InstancedMesh(geo, mat, max);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.count = 0;
    m.frustumCulled = false; // הסינון לפי חרוט הראייה — ב-JS (רק מי שבתמונה נכנס למאגר)
    // לא מטילים צל במפת הצל (תוספת קריאות; ושיידר העומק לא מכיר את השלד) — יש צל רך בגאומטריה; כן מקבלים צל
    m.userData.shadow = false; m.castShadow = false; m.receiveShadow = true;
    m.name = name;
    return m;
  };
  return { near: mk(nearGeometry(), maxNear, 'peds-near'), far: mk(farGeometry(), maxFar, 'peds-far'), material: mat };
}
