// האסם של מנחם (סיפור הצד "הרכב באסם") — הבנייה עצמה: קירות מלוחות, גג אדום, דלתות, חבילות קש, טרקטור, שולחן עבודה, מנורה, ברזנט ותרנגולות.
// צירים מקומיים: ‎0,0 באמצע קו הדלתות · x ימינה (מזרח) · z פנימה (דרום) · y למעלה. הדלתות פונות צפונה, כך שבעולם רק מוסיפים את BARN.x / BARN.z.
// ביצועים: כל מה שלא זז — רשת אחת עם צבעי קודקודים והצללה אפויה; ועוד רשת לכל דלת, קרני האור, הברזנט, והתרנגולות (מופעים). בלי טקסטורות חוץ מהשלט.
import * as THREE from 'three';
import { canvasTex, text, plane } from '../actions/props.js';

// חומר קרני האור: אחד קבוע, ונכנס לסצנה מוסתר כבר בטעינה (act_barn · WORLD.init) — אחרת השיידר התקמפל בכניסה למתבן
let BEAM = null;
export const beamMat = () => BEAM || (BEAM = Object.assign(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), { name: 'barn-beams' }));
export const BARN = { x: 1612, z: 264.5, w: 11, d: 15, wall: 3.9, door: 2.1, doorH: 3.4 };
const H = BARN.w / 2, D = BARN.d, WH = BARN.wall;
// קו הגג (גג אסם שבור): חצי רוחב → גובה
const RIDGE = [[H + 0.45, 3.62], [3.55, 6.05], [0, 7.35]];
const roofY = (x) => { const a = Math.abs(x); for (let i = 0; i < 2; i++) { const [x0, y0] = RIDGE[i], [x1, y1] = RIDGE[i + 1]; if (a <= x0 && a >= x1) return y1 + ((y0 - y1) * (a - x1)) / (x0 - x1); } return RIDGE[0][1]; };

let VM = null, VMD = null;
export const vmat = () => VM || (VM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.02 }));
const vmatD = () => VMD || (VMD = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide }));
const rnd = (s) => { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Vector3();

// בונה קטן: צורות לתוך מאגר אחד. shade(x,y,z,nx,ny,nz) — ההצללה האפויה
export function maker(shade) {
  const pos = [], nor = [], col = [], idx = [];
  const face = (a, b, c, d, color, k = 1) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    _n.set(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx).normalize();
    const o = pos.length / 3;
    for (const q of [a, b, c, d]) {
      pos.push(q[0], q[1], q[2]); nor.push(_n.x, _n.y, _n.z);
      const s = k * (shade ? shade(q[0], q[1], q[2], _n.x, _n.y, _n.z) : 1);
      _c.set(color); col.push(_c.r * s, _c.g * s, _c.b * s);
    }
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  const M = {
    face,
    // תיבה עם ראש משופע: y1a בצד x0, ‏y1b בצד x1. צבע לכל צד: out — חוץ, in — פנים (ax: הציר שמפריד, sg: לאן החוץ)
    slab(x0, x1, z0, z1, y0, y1a, y1b, cOut, cIn, ax, sg) {
      const A = [x0, y0, z0], B = [x1, y0, z0], C = [x1, y0, z1], E = [x0, y0, z1], a = [x0, y1a, z0], b = [x1, y1b, z0], c = [x1, y1b, z1], e = [x0, y1a, z1];
      const pick = (nx, nz) => ((ax === 'x' ? nx : nz) * sg > 0 ? cOut : cIn);
      face(B, A, a, b, pick(0, -1)); face(E, C, c, e, pick(0, 1)); face(A, E, e, a, pick(-1, 0)); face(C, B, b, c, pick(1, 0)); face(a, e, c, b, cIn);
    },
    // צורות רגילות: ['b',w,h,d] · ['c',r,len,פאות,r2?] (עומד) · ['s',rx,ry,rz]
    add(f, color, at, rot, k = 1) {
      const src = f[0] === 'b' ? new THREE.BoxGeometry(f[1], f[2], f[3]) : f[0] === 'c' ? new THREE.CylinderGeometry(f[4] ?? f[1], f[1], f[2], f[3] || 10) : new THREE.SphereGeometry(1, 9, 6);
      _q.setFromEuler(_e.set(rot ? rot[0] : 0, rot ? rot[1] : 0, rot ? rot[2] : 0));
      _m.compose(_p.set(at[0], at[1], at[2]), _q, f[0] === 's' ? _s.set(f[1], f[2], f[3]) : _s.set(1, 1, 1));
      src.applyMatrix4(_m);
      const P = src.attributes.position, N = src.attributes.normal, o = pos.length / 3;
      _c.set(color); const r = _c.r, g = _c.g, b = _c.b;
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), s = k * (shade ? shade(x, y, z, nx, ny, nz) : 0.78 + 0.22 * Math.min(1, Math.max(0, y) / 0.7));
        pos.push(x, y, z); nor.push(nx, ny, nz); col.push(r * s, g * s, b * s);
      }
      for (let i = 0; i < src.index.count; i++) idx.push(o + src.index.getX(i));
      src.dispose();
      return M;
    },
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(idx); g.computeBoundingSphere();
      return g;
    },
  };
  return M;
}
const meshOf = (M, mat) => { const m = new THREE.Mesh(M.build(), mat || vmat()); m.castShadow = true; m.receiveShadow = true; return m; };

// ההצללה: בפנים חשוך יותר, הכי חשוך בפינות ולמעלה ליד הגג; ליד הדלתות בהיר
const inside = (x, z) => Math.abs(x) < H + 0.02 && z > -0.02 && z < D + 0.02;
function shade(x, y, z, nx, ny, nz) {
  const out = (nx < -0.5 && x < -H + 0.05) || (nx > 0.5 && x > H - 0.05) || (nz < -0.5 && z < 0.05) || (nz > 0.5 && z > D - 0.05) || !inside(x, z);
  const foot = 0.72 + 0.28 * Math.min(1, Math.max(0, y) / 0.9);
  if (out) return foot;
  const door = Math.max(0, 1 - Math.hypot(x * 0.7, z) / 9), corner = Math.min(1, (Math.min(H - Math.abs(x), D - z) + 0.7) / 2.2), high = y > 4 ? Math.max(0.45, 1 - (y - 4) * 0.2) : 1;
  return foot * high * (1.0 + 0.35 * corner + 0.6 * door); // מעל 1: בפנים יש צל אמיתי, והקירות עצמם מחזירים מעט אור
}

const RED = ['#93382a', '#8a3226', '#9c4030', '#84301f', '#a04a38'], WOOD = ['#8d6a45', '#7e5d3b', '#987550', '#85643f', '#735434'], WHITE = '#e6dfcd', DARK = '#3a2c1f';

// ---------- שלב 1: הקירות ----------
export const parts = [
  (o) => {
    const M = (o.M = maker(shade)), r = rnd(41), T = 0.05;
    const pk = (l) => l[Math.floor(r() * l.length)];
    o.gaps = [];
    // קירות הצד והקיר האחורי: לוחות עומדים, ופה ושם חריץ שהאור נכנס בו
    for (const s of [-1, 1]) for (let z = 0, i = 0; z < D - 0.05; i++) {
      const w = Math.min(0.3 + r() * 0.06, D - z), gap = i % 6 === 4 && z > 2 ? 0.045 : 0.006, x = s * H;
      M.slab(Math.min(x, x - s * T), Math.max(x, x - s * T), z, z + w - gap, -0.6, WH, WH, pk(RED), pk(WOOD), 'x', s);
      if (gap > 0.04) o.gaps.push({ s, z: z + w - gap / 2 });
      z += w;
    }
    for (let x = -H, i = 0; x < H - 0.05; i++) {
      const w = Math.min(0.3 + r() * 0.06, H - x), gap = i % 5 === 3 ? 0.05 : 0.006;
      M.slab(x, x + w - gap, D - T, D, -0.6, roofY(x) - 0.03, roofY(x + w) - 0.03, pk(RED), pk(WOOD), 'z', 1);
      if (gap > 0.04) o.gaps.push({ back: true, x: x + w - gap / 2 });
      x += w;
    }
    // החזית: מסביב לפתח הדלתות, והגמלון שמעליו
    const dw = BARN.door, dh = BARN.doorH;
    for (let x = -H; x < H - 0.05;) {
      let w = Math.min(0.3 + r() * 0.06, H - x);
      if (x < -dw && x + w > -dw) w = -dw - x; else if (x < dw && x + w > dw) w = dw - x;
      if (w < 0.02) { x += 0.021; continue; }
      const mid = x + w / 2, y0 = Math.abs(mid) < dw ? dh : -0.6;
      M.slab(x, x + w - 0.006, 0, T, y0, roofY(x) - 0.03, roofY(x + w) - 0.03, pk(RED), pk(WOOD), 'z', -1);
      x += w;
    }
  },
  // ---------- שלב 2: מסגרות לבנות, עמודים, קורות וגג ----------
  (o) => {
    const M = o.M, r = rnd(77), dw = BARN.door, dh = BARN.doorH, B = (w, h, d, c, x, y, z, rot, k) => M.add(['b', w, h, d], c, [x, y, z], rot, k);
    for (const s of [-1, 1]) { B(0.2, dh + 0.1, 0.09, WHITE, s * (dw + 0.1), dh / 2, -0.045); B(0.22, WH + 0.4, 0.1, WHITE, s * (H - 0.09), WH / 2 - 0.2, -0.05); B(0.22, WH + 0.4, 0.1, WHITE, s * (H - 0.09), WH / 2 - 0.2, D + 0.05); B(0.09, 0.16, D + 0.1, WHITE, s * (H + 0.04), 0.3, D / 2); }
    B(dw * 2 + 0.42, 0.2, 0.1, WHITE, 0, dh + 0.1, -0.05);
    // דלת עליית הקש, מעל הפתח
    B(1.5, 1.35, 0.06, '#7b2c20', 0, 5.2, -0.03); for (const y of [4.5, 5.9]) B(1.7, 0.12, 0.09, WHITE, 0, y, -0.06); for (const x of [-0.8, 0.8]) B(0.12, 1.4, 0.09, WHITE, x, 5.2, -0.06);
    for (const a of [0.73, -0.73]) B(0.1, 1.95, 0.07, WHITE, 0, 5.2, -0.065, [0, 0, a]);
    B(0.16, 0.16, 1.5, '#6b4f33', 0, 6.75, -0.55); M.add(['c', 0.16, 0.05, 12], '#3b3f42', [0, 6.5, -1.15], [0, 0, Math.PI / 2]); M.add(['c', 0.012, 0.9, 5], '#c9b184', [0.02, 6.05, -1.3]);
    // עמודים, קורות רוחב ותמיכות
    for (const z of [0.25, 3.9, 7.55, 11.2, D - 0.25]) {
      for (const s of [-1, 1]) { B(0.2, WH, 0.2, '#6b4f33', s * (H - 0.16), WH / 2, z); B(0.12, 1.25, 0.12, '#6b4f33', s * (H - 0.62), WH - 0.52, z, [0, 0, s * 0.78]); }
      if (z > 1 && z < D - 1) { B(BARN.w - 0.3, 0.2, 0.18, '#64492e', 0, WH, z); B(0.14, 2.1, 0.14, '#5b4229', 0, WH + 1.1, z); for (const s of [-1, 1]) B(0.12, 2.6, 0.12, '#5b4229', s * 1.75, WH + 0.95, z, [0, 0, s * -0.86]); }
    }
    // הגג: גלי פח אדומים מבחוץ, קורות ולוחות מבפנים
    const z0 = -0.75, z1 = D + 0.55, n = 26;
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
      const [xa, ya] = RIDGE[i], [xb, yb] = RIDGE[i + 1], th = 0.1;
      for (let k = 0; k < n; k++) {
        const a = z0 + ((z1 - z0) * k) / n, b = z0 + ((z1 - z0) * (k + 1)) / n, rust = r(), c = rust > 0.9 ? '#7a4a34' : rust > 0.8 ? '#9a4a38' : k % 2 ? '#a5402f' : '#93382a', lift = k % 2 ? 0.03 : 0;
        const p = (x, y, z) => [s * x, y, z], q = [p(xa, ya + th + lift, a), p(xa, ya + th + lift, b), p(xb, yb + th + lift, b), p(xb, yb + th + lift, a)];
        if (s > 0) M.face(q[3], q[2], q[1], q[0], c); else M.face(q[0], q[1], q[2], q[3], c);
      }
      for (let k = 0; k < 13; k++) { // הצד שרואים מבפנים
        const a = z0 + ((z1 - z0) * k) / 13, b = z0 + ((z1 - z0) * (k + 1)) / 13, c = WOOD[Math.floor(r() * 5)], q = [[s * xa, ya, a], [s * xa, ya, b], [s * xb, yb, b], [s * xb, yb, a]];
        if (s > 0) M.face(q[0], q[1], q[2], q[3], c, 0.8); else M.face(q[3], q[2], q[1], q[0], c, 0.8);
      }
      // השפה הלבנה של הגמלון ושל המרזב
      for (const z of [z0, z1]) { const L = Math.hypot(xa - xb, ya - yb); B(L + 0.06, 0.2, 0.06, WHITE, (s * (xa + xb)) / 2, (ya + yb) / 2 + 0.03, z, [0, 0, -s * Math.atan2(yb - ya, xa - xb)]); }
    }
    for (const s of [-1, 1]) B(0.05, 0.14, z1 - z0, WHITE, s * RIDGE[0][0], RIDGE[0][1] + 0.03, (z0 + z1) / 2);
    B(0.5, 0.08, z1 - z0, '#7d2e22', 0, 7.47, (z0 + z1) / 2);
    // שבשבת: תרנגול
    M.add(['c', 0.02, 0.9, 6], '#2f3336', [0, 7.95, 2.2]); B(0.02, 0.26, 0.5, '#2f3336', 0, 8.45, 2.2); B(0.02, 0.24, 0.12, '#2f3336', 0, 8.65, 1.98, [0.3, 0, 0]); B(0.02, 0.36, 0.16, '#2f3336', 0, 8.6, 2.5, [-0.5, 0, 0]); B(0.9, 0.025, 0.025, '#2f3336', 0, 8.1, 2.2);
  },
  // ---------- שלב 3: מה שיש בפנים ----------
  (o) => {
    const M = o.M, r = rnd(9), B = (w, h, d, c, x, y, z, rot) => M.add(['b', w, h, d], c, [x, y, z], rot), C = (rad, len, c, x, y, z, rot, n, r2) => M.add(['c', rad, len, n || 10, r2], c, [x, y, z], rot), PI = Math.PI;
    // חבילות קש
    const bale = (x, y, z, ry = 0) => { const c = ['#d9b75e', '#cfa94f', '#e0c06a'][Math.floor(r() * 3)]; B(1.0, 0.44, 0.5, c, x, y + 0.22, z, [0, ry, 0]); for (const k of [-0.26, 0.26]) B(0.03, 0.455, 0.515, '#8a6a2c', x + Math.cos(ry) * k, y + 0.22, z - Math.sin(ry) * k, [0, ry, 0]); for (let i = 0; i < 4; i++) B(0.3 + r() * 0.3, 0.012, 0.02, '#ecd488', x + (r() - 0.5) * 0.9, y + 0.45, z + (r() - 0.5) * 0.45, [0, r() * 3, 0.1]); };
    o.bale = bale;
    for (const z of [2.0, 2.55, 3.1]) bale(4.75, 0, z, 0.03); for (const z of [2.2, 2.8]) bale(4.78, 0.44, z, -0.05); bale(4.72, 0.88, 2.45, 0.08); bale(3.7, 0, 2.25, 1.2);
    for (const x of [-4.8, -3.7]) for (const z of [14.45, 13.9]) for (let y = 0; y < 3; y++) if (!(y === 2 && x > -4)) bale(x, y * 0.44, z, (r() - 0.5) * 0.12);
    bale(-4.8, 1.32, 14.3, 0.2); bale(-2.7, 0, 14.4, 0.4);
    // קש מפוזר
    for (let i = 0; i < 150; i++) { const x = (r() - 0.5) * 10, z = 0.6 + r() * 14; B(0.16 + r() * 0.3, 0.012, 0.018, r() > 0.5 ? '#dcbf6c' : '#b99544', x, o.fy(x, z) + 0.05, z, [0, r() * 3.1, 0]); }
    // שולחן העבודה והכלים (הקיר השמאלי)
    const X = -4.85; B(0.95, 0.09, 2.7, '#8a6640', X, 0.92, 4.9); B(0.85, 0.05, 2.5, '#6f5233', X, 0.3, 4.9); for (const z of [3.7, 6.1]) for (const x of [-0.38, 0.38]) B(0.1, 0.9, 0.1, '#5b4229', X + x, 0.45, z);
    B(0.05, 1.15, 2.4, '#5d4a37', -H + 0.12, 1.85, 4.9);
    const W = -H + 0.17; // הכלים על הלוח
    B(0.03, 0.44, 0.05, '#a5733f', W, 1.8, 3.95); B(0.05, 0.09, 0.22, '#7f868b', W, 2.04, 3.95); // פטיש
    B(0.02, 0.17, 0.62, '#aab0b4', W, 2.1, 4.6, [0.12, 0, 0]); B(0.04, 0.2, 0.16, '#b3472f', W, 2.06, 4.98); // מסור
    for (let i = 0; i < 5; i++) { const L = 0.2 + i * 0.05; B(0.02, L, 0.035, '#9aa1a6', W, 1.95 - L / 2 + 0.2, 5.25 + i * 0.1); B(0.025, 0.05, 0.08, '#9aa1a6', W, 2.17, 5.25 + i * 0.1); }
    M.add(['c', 0.16, 0.05, 14], '#c9b184', [W + 0.03, 1.55, 5.95], [0, 0, PI / 2]); C(0.07, 0.07, '#5d4a37', W + 0.03, 1.55, 5.95, [0, 0, PI / 2]);
    B(0.2, 0.17, 0.3, '#3f6b8c', X + 0.05, 1.05, 5.75); B(0.22, 0.03, 0.32, '#2c4d66', X + 0.05, 1.15, 5.75); // ארגז כלים
    B(0.16, 0.14, 0.3, '#4c5257', X + 0.25, 1.04, 3.85); B(0.1, 0.08, 0.1, '#4c5257', X + 0.25, 1.14, 3.72); C(0.012, 0.3, '#8b9196', X + 0.25, 1.04, 3.62, [0, 0, PI / 2], 6); // מלחציים
    for (let i = 0; i < 4; i++) { C(0.055, 0.14, ['#c9a65a', '#9fb2a4', '#b9705a', '#8f9bb0'][i], X - 0.25, 1.04, 4.35 + i * 0.15); C(0.058, 0.02, '#5b5f63', X - 0.25, 1.12, 4.35 + i * 0.15); }
    // משאבה, חביות, כדי חלב, צמיגים, קלשון, סולם, גלגל עגלה, מעיל על וו
    for (const [x, z, c] of [[-4.9, 8.3, '#3c6b52'], [-4.75, 9.1, '#8c3b2a']]) { C(0.3, 0.9, c, x, 0.45, z, null, 14); for (const y of [0.3, 0.62]) C(0.31, 0.03, '#25292c', x, y, z, null, 14); C(0.27, 0.02, '#1d2022', x, 0.905, z, null, 14); }
    for (const [x, z] of [[-4.9, 10.1], [-4.45, 10.45]]) { C(0.17, 0.5, '#b7bdc1', x, 0.25, z, null, 12); C(0.17, 0.12, '#b7bdc1', x, 0.56, z, null, 12, 0.1); C(0.11, 0.08, '#8d9398', x, 0.66, z, null, 12); }
    for (let i = 0; i < 3; i++) { M.add(['c', 0.36, 0.2, 16], '#23262a', [4.85, 0.1 + i * 0.205, 5.0 + i * 0.04]); M.add(['c', 0.18, 0.206, 12], '#3d4146', [4.85, 0.1 + i * 0.205, 5.0 + i * 0.04]); }
    C(0.02, 1.7, '#a5733f', 5.12, 0.9, 6.1, [0, 0, -0.16]); for (const k of [-0.1, 0, 0.1]) C(0.009, 0.34, '#6e757a', 5.29, 1.9, 6.1 + k, [0, 0, -0.16], 5); B(0.03, 0.03, 0.24, '#6e757a', 5.26, 1.74, 6.1);
    for (const x of [6.75, 7.25]) B(0.06, 3.7, 0.07, '#8d6a45', 5.05, 1.85, x, [0, 0, -0.1]); for (let i = 0; i < 9; i++) B(0.05, 0.05, 0.52, '#a5824f', 4.9 + i * 0.038, 0.35 + i * 0.38, 7.0);
    { const cx = 5.38, cy = 2.4, cz = 12.6; for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2; B(0.08, 0.1, 0.33, '#7a5836', cx, cy + Math.sin(a) * 0.75, cz + Math.cos(a) * 0.75, [-a + PI / 2, 0, 0]); if (i % 2) B(0.05, 0.7, 0.05, '#8d6a45', cx, cy + Math.sin(a) * 0.36, cz + Math.cos(a) * 0.36, [PI / 2 - a, 0, 0]); } C(0.12, 0.14, '#4c3a26', cx - 0.02, cy, cz, [0, 0, PI / 2]); }
    B(0.08, 0.05, 0.14, '#3b3f42', -5.25, 2.05, 7.2); B(0.14, 0.75, 0.42, '#4e6378', -5.2, 1.62, 7.2); B(0.1, 0.62, 0.12, '#465a6e', -5.14, 1.6, 6.95); C(0.17, 0.02, '#c8a95c', -5.18, 2.12, 7.2, [0, 0, 1.2], 14); C(0.1, 0.1, '#c8a95c', -5.13, 2.14, 7.2, [0, 0, 1.2], 12);
    // המנורה הישנה
    C(0.01, 0.75, '#2b2e30', -1.6, WH - 0.45, 3.9, null, 5); C(0.27, 0.17, '#3f6157', -1.6, 3.02, 3.9, null, 16, 0.06); M.add(['s', 0.075, 0.095, 0.075], '#ffe9a8', [-1.6, 2.93, 3.9], null, 1.9);
  },
  // ---------- שלב 4: הטרקטור ----------
  (o) => {
    const M = o.M, PI = Math.PI, ox = 3.75, oz = 11.0, rd = '#b0392b', dk = '#2a2d30', B = (w, h, d, c, x, y, z, rot) => M.add(['b', w, h, d], c, [ox + x, y, oz + z], rot), C = (r, l, c, x, y, z, rot, n, r2) => M.add(['c', r, l, n || 12, r2], c, [ox + x, y, oz + z], rot), S = [0, 0, PI / 2];
    B(0.52, 0.5, 1.5, rd, 0, 1.0, -0.75); B(0.46, 0.1, 1.4, '#c4493a', 0, 1.28, -0.75); B(0.5, 0.44, 0.05, '#d8d2c0', 0, 1.0, -1.52); for (let i = 0; i < 5; i++) B(0.4, 0.02, 0.02, dk, 0, 0.86 + i * 0.07, -1.55); for (const s of [-1, 1]) C(0.09, 0.08, '#efe7c4', s * 0.33, 1.13, -1.4, [PI / 2, 0, 0]);
    B(0.4, 0.35, 1.9, dk, 0, 0.62, -0.5); B(0.62, 0.35, 0.7, '#8e2e22', 0, 0.85, 0.45); C(0.035, 0.8, '#55595c', 0.18, 1.65, -0.95, null, 8); C(0.05, 0.05, '#55595c', 0.18, 2.06, -0.95, null, 8);
    for (const s of [-1, 1]) {
      C(0.68, 0.36, '#1e2022', s * 0.78, 0.68, 0.55, S, 20); C(0.36, 0.37, '#d9b23a', s * 0.78, 0.68, 0.55, S, 14); C(0.12, 0.4, '#8c6f1e', s * 0.78, 0.68, 0.55, S, 8);
      for (let i = 0; i < 14; i++) { const a = (i / 14) * PI * 2; B(0.36, 0.05, 0.1, '#17191a', s * 0.78, 0.68 + Math.sin(a) * 0.68, 0.55 + Math.cos(a) * 0.68, [-a, 0, 0]); }
      C(0.34, 0.18, '#1e2022', s * 0.6, 0.34, -1.2, S, 16); C(0.17, 0.19, '#d9b23a', s * 0.6, 0.34, -1.2, S, 12);
      B(0.4, 0.05, 1.0, rd, s * 0.78, 1.42, 0.55); B(0.4, 0.4, 0.05, rd, s * 0.78, 1.25, 0.06, [0.3, 0, 0]);
    }
    B(1.2, 0.09, 0.09, dk, 0, 0.36, -1.2); B(0.46, 0.07, 0.42, '#c9a24a', 0, 1.22, 0.6); B(0.46, 0.36, 0.06, '#c9a24a', 0, 1.42, 0.82, [-0.15, 0, 0]);
    C(0.02, 0.55, dk, 0, 1.42, 0.12, [0.6, 0, 0], 6); C(0.21, 0.025, dk, 0, 1.64, 0.27, [0.6, 0, 0], 18); C(0.17, 0.03, '#8e2e22', 0, 1.645, 0.272, [0.6, 0, 0], 18);
  },
  // ---------- שלב 5: הרצפה, הדרך אל הדלת, השלט, הדלתות וקרני האור ----------
  (o) => {
    const M = o.M, r = rnd(5);
    // הרצפה והמשטח שלפני הדלת: רשת שיושבת על הקרקע
    const patch = (x0, x1, z0, z1, nx, nz, fn) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const X = (k) => x0 + ((x1 - x0) * k) / nx, Z = (k) => z0 + ((z1 - z0) * k) / nz, p = (a, b) => [X(a), o.fy(X(a), Z(b)) + 0.045, Z(b)]; M.face(p(i, j + 1), p(i + 1, j + 1), p(i + 1, j), p(i, j), fn(X(i + 0.5), Z(j + 0.5))); } };
    patch(-H, H, 0, D, 22, 30, () => ['#a5814f', '#a07c4b', '#ab8755', '#a28052'][Math.floor(r() * 4)]);
    patch(-3.2, 3.2, -3.6, 0, 8, 5, () => ['#bfa06a', '#b79863', '#c4a670'][Math.floor(r() * 3)]);
    const shell = meshOf(M); shell.name = 'barn-shell'; o.root.add(shell);
    o.M = null;
    // הדלתות: ציר בצד, נפתחות החוצה
    o.doors = [-1, 1].map((s) => {
      const L = maker((x, y) => 0.78 + 0.22 * Math.min(1, y / 0.9)), w = BARN.door - 0.02, h = BARN.doorH - 0.04, q = rnd(20 + s);
      for (let i = 0; i < 6; i++) { const a = (w * i) / 6, b = (w * (i + 1)) / 6 - 0.008; L.slab(Math.min(-s * a, -s * b), Math.max(-s * a, -s * b), -0.05, 0, 0.05, h, h, RED[Math.floor(q() * 5)], WOOD[Math.floor(q() * 5)], 'z', -1); }
      for (const y of [0.22, h / 2, h - 0.12]) L.add(['b', w, 0.17, 0.05], WHITE, [(-s * w) / 2, y, -0.075]);
      for (const x of [0.09, w - 0.09]) L.add(['b', 0.17, h - 0.06, 0.05], WHITE, [-s * x, h / 2 + 0.02, -0.075]);
      for (const [y, a] of [[h * 0.27, 1], [h * 0.75, -1]]) L.add(['b', 0.14, Math.hypot(w, h / 2) - 0.35, 0.04], WHITE, [(-s * w) / 2, y, -0.072], [0, 0, a * s * 0.87]);
      L.add(['b', 0.05, 0.42, 0.05], '#2f3336', [-s * (w - 0.24), 1.15, -0.13]); L.add(['b', 0.05, 0.42, 0.05], '#2f3336', [-s * (w - 0.24), 1.15, 0.03]);
      for (const y of [0.45, h - 0.4]) L.add(['b', 0.6, 0.07, 0.03], '#2f3336', [-s * 0.3, y, -0.11]);
      const m = meshOf(L), g = new THREE.Group(); g.position.set(s * BARN.door, o.y0, -0.01); g.add(m); o.root.add(g);
      return { g, s };
    });
    // קרני אור דרך החריצים: מקבילית שקופה אחת לכל חריץ, בהירה למעלה ונעלמת למטה (תוספתי — שחור לא נראה)
    const pos = [], col = [], idx = [];
    // קרן = ארבע רצועות לאורך, השוליים שחורים (רכים), ודועכת לאורך הדרך. a,b — ליד החריץ · c,d — למטה (c מתחת ל-b)
    const quad = (a, b, c, d, k) => { const n = pos.length / 3, mix = (p, q, u) => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u];
      for (const v of [0, 0.4, 1]) for (const u of [0, 0.28, 0.72, 1]) { const p = mix(mix(a, b, u), mix(d, c, u), v), e = (u > 0 && u < 1 ? k : 0) * (v === 0 ? 1 : v < 1 ? 0.5 : 0); pos.push(...p); col.push(e, e * 0.86, e * 0.55); }
      for (let v = 0; v < 2; v++) for (let u = 0; u < 3; u++) { const i = n + v * 4 + u; idx.push(i, i + 1, i + 5, i, i + 5, i + 4); } };
    for (const g of o.gaps) {
      if (g.back && Math.abs(g.x) < 4.9) for (const [y0, y1, k] of [[1.7, 3.6, 0.1], [0.7, 2.0, 0.07]]) quad([g.x, y1, D - 0.1], [g.x, y0, D - 0.1], [g.x - 0.9, Math.max(0.05, y0 - 2.4), D - 5.2], [g.x - 0.9, Math.max(0.9, y1 - 2.4), D - 5.2], k);
      if (!g.back && g.s > 0 && g.z > 3) quad([H - 0.1, 3.4, g.z], [H - 0.1, 1.5, g.z], [H - 4.2, 0.05, g.z - 0.5], [H - 4.2, 1.2, g.z - 0.5], 0.045);
    }
    // הילת המנורה
    { const x = -1.6, y = 2.92, z = 3.9; for (const a of [0, 1.05, 2.1]) { const c = Math.cos(a), s = Math.sin(a); quad([x - c * 0.16, y, z - s * 0.16], [x + c * 0.16, y, z + s * 0.16], [x + c * 0.85, 0.7, z + s * 0.85], [x - c * 0.85, 0.7, z - s * 0.85], 0.1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    const mt = beamMat();
    o.beams = new THREE.Mesh(g, mt); o.beams.position.y = o.y0; o.beams.renderOrder = 3; o.beams.castShadow = false; o.beams.userData.tcShadowSet = true; o.root.add(o.beams);
    // השלט שמעל הדלת
    const tex = canvasTex(768, 150, (q, w, h) => { q.fillStyle = '#e9dfc4'; q.fillRect(0, 0, w, h); q.strokeStyle = '#6b3a28'; q.lineWidth = 9; q.strokeRect(9, 9, w - 18, h - 18); text(q, 'משק מנחם · עגבניות', w / 2, h / 2 + 4, 80, '#5b2417', 900); });
    const sg = plane(2.9, 0.56, tex, { r: 0.9, e: 0.08 }); sg.rotation.y = Math.PI; sg.position.set(0, o.y0 + 3.98, -0.1); o.root.add(sg); o.sign = sg; o.own.push(tex);
  },
  // ---------- שלב 6: תרנגולות וברזנט ----------
  (o) => {
    o.hens = hens(o); o.root.add(o.hens.mesh);
    o.tarp = tarp(); o.tarp.position.set(0, o.fy(0, 8.6), 8.6); o.root.add(o.tarp);
  },
];

// ---------- הברזנט: יורד לפי הצללית של המונית, מאובק, עם קפלים ----------
export function tarp() {
  const L = 5.15, W = 2.3, nx = 13, nz = 27, pos = [], col = [], idx = [], sm = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, r = rnd(3);
  const top = (s) => { const m = (a, b, y0, y1) => y0 + (y1 - y0) * sm((s - a) / (b - a)); return s < 0.12 ? 0.8 : s < 1.3 ? m(0.1, 1.3, 0.94, 1.12) : s < 2.0 ? m(1.3, 2.0, 1.12, 1.6) : s < 3.55 ? 1.6 : s < 4.1 ? m(3.55, 4.1, 1.6, 1.14) : 1.12; };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const u = j / nz, v = (i / nx) * 2 - 1, av = Math.abs(v), hump = 0.27 * Math.exp(-(((u * L - 2.7) / 0.3) ** 2)) * (1 - sm(av / 0.42)), side = Math.max(0, Math.min(1, (av - 0.6) / 0.4)), end = Math.min(1, Math.min(u, 1 - u) / 0.035), fold = (Math.sin(u * 44) * 0.05 + Math.sin(u * 21 + 1) * 0.03) * side;
    pos.push(Math.sign(v) * ((Math.min(av, 0.6) / 0.6) * (W / 2 - 0.14) + side * (0.14 + fold)), Math.max(0.06, ((top(u * L) + hump) * (1 - side * side) + 0.12 * side * side - 0.03 * Math.cos(v * 3)) * end + 0.09 * (1 - end)), (u - 0.5) * L);
    const k = 1.05 + 0.2 * r() - 0.24 * side, d = r() > 0.8 ? 1.1 : 1; _c.set('#b09a62'); col.push(_c.r * k * d + 0.05, _c.g * k * d + 0.045, _c.b * k * d + 0.03);
    if (i < nx && j < nz) { const a = j * (nx + 1) + i; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, vmatD()); m.castShadow = true; m.receiveShadow = true; m.userData.p0 = Float32Array.from(pos); m.userData.sm = sm;
  return m;
}
// k: ‏0 מכוסה · 1 נערם על הרצפה בצד שמאל (מערב)
export function pullTarp(m, k0) {
  const p0 = m.userData.p0, P = m.geometry.attributes.position, k = m.userData.sm(k0);
  for (let i = 0; i < P.count; i++) {
    const x = p0[i * 3], y = p0[i * 3 + 1], z = p0[i * 3 + 2], lag = Math.max(0, Math.min(1, k * 1.7 - (x + 1.1) * 0.3));
    P.setXYZ(i, x + (-2.35 - x * 0.62) * lag, y + Math.sin(lag * Math.PI) * 0.35 + (0.12 + 0.09 * Math.sin(z * 9 + x * 5) - y) * lag * lag, z * (1 - 0.4 * lag));
  }
  P.needsUpdate = true; m.geometry.computeVertexNormals();
}

// ---------- תרנגולות: רשת אחת, מופע לכל אחת. הן הולכות, מנקרות, ובורחות מיוסף ומהמונית ----------
const HENS = 24;
function hens(o) {
  const M = maker((x, y) => 0.8 + 0.2 * Math.min(1, y / 0.3)), w = '#ffffff';
  M.add(['s', 0.12, 0.12, 0.17], w, [0, 0.24, 0]); M.add(['s', 0.06, 0.13, 0.08], w, [0, 0.34, 0.12], [-0.45, 0, 0]); M.add(['s', 0.055, 0.055, 0.06], w, [0, 0.45, -0.15]); M.add(['c', 0.05, 0.16, 8, 0.075], w, [0, 0.36, -0.12], [0.3, 0, 0]);
  M.add(['b', 0.05, 0.16, 0.12], '#d8d2c6', [0, 0.36, 0.2], [0.7, 0, 0]); for (const s of [-1, 1]) { M.add(['s', 0.03, 0.08, 0.12], '#e6e0d4', [s * 0.11, 0.25, 0.02]); M.add(['c', 0.012, 0.14, 5], '#e0a030', [s * 0.05, 0.07, 0]); M.add(['b', 0.05, 0.012, 0.08], '#e0a030', [s * 0.05, 0.006, -0.02]); }
  M.add(['b', 0.015, 0.06, 0.09], '#d0281e', [0, 0.51, -0.15]); M.add(['c', 0.022, 0.05, 6, 0.004], '#e8a52e', [0, 0.445, -0.225], [-Math.PI / 2, 0, 0]); M.add(['b', 0.02, 0.04, 0.02], '#d0281e', [0, 0.4, -0.19]);
  const mesh = new THREE.InstancedMesh(M.build(), vmat(), HENS);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(HENS * 3), 3); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = true; mesh.receiveShadow = false; mesh.count = 0; mesh.frustumCulled = true; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 3), 16);
  const r = rnd(12), COL = ['#f4efe4', '#b06a34', '#f4efe4', '#8a4a26', '#d9b98a', '#4a4038'], list = [];
  for (let i = 0; i < HENS; i++) { _c.set(COL[i % 6]); mesh.instanceColor.setXYZ(i, _c.r, _c.g, _c.b); list.push({ x: 0, z: 0, h: r() * 6, t: r() * 3, go: false, tx: 0, tz: 0, v: 0.5, ph: r() * 9, fly: 0, y: 0 }); }
  const solid = (x, z) => (z > -0.35 && z < 0.4 && Math.abs(x) > 1.7) || (z >= 0 && (Math.abs(x) > 4.0 || z > 13.2)) || (x > 2.4 && z > 8.8 && z < 12.6);
  const dummy = new THREE.Object3D();
  return {
    mesh, list,
    // n — כמה; zone — [x0, x1, z0, z1]; keep: כבר מסתובבות
    set(n, zone, spots) { if (mesh.count === n && this.zone === zone) return; for (let i = mesh.count; i < n; i++) { const q = list[i], s = spots && spots[i]; for (let k = 0; k < 20; k++) { q.x = s ? s[0] : zone[0] + r() * (zone[1] - zone[0]); q.z = s ? s[1] : zone[2] + r() * (zone[3] - zone[2]); if (s || !solid(q.x, q.z)) break; } } mesh.count = n; this.zone = zone; },
    // threats: [[x, z, r]…] במקומי; closed — הדלתות סגורות
    step(dt, threats, closed) {
      const Z = this.zone; if (!mesh.count || !Z) return;
      for (let i = 0; i < mesh.count; i++) {
        const q = list[i]; q.ph += dt;
        if (!(q.fly > 0)) for (const [x, z, R] of threats) { const dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz) || 1; if (d < R) { q.tx = q.x + (dx / d) * 2; q.tz = q.z + (dz / d) * 2; q.go = true; q.v = 2.1; q.t = 1.1; } }
        if ((q.t -= dt) <= 0) { q.go = r() > 0.45; q.t = q.go ? 1.5 + r() * 2.5 : 1.5 + r() * 4; q.v = 0.45; if (q.go) { q.tx = Math.max(Z[0], Math.min(Z[1], q.x + (r() - 0.5) * 4)); q.tz = Math.max(Z[2], Math.min(Z[3], q.z + (r() - 0.5) * 4)); } }
        let bob = 0, pitch = 0;
        if (q.go) {
          const dx = q.tx - q.x, dz = q.tz - q.z, d = Math.hypot(dx, dz);
          if (d < 0.1) q.go = false; else {
            const h = Math.atan2(dx, -dz); q.h += Math.atan2(Math.sin(h - q.h), Math.cos(h - q.h)) * Math.min(1, dt * 7);
            const nx = q.x + (dx / d) * q.v * dt, nz = q.z + (dz / d) * q.v * dt;
            if (solid(nx, nz) && !solid(q.x, q.z)) q.go = false; else if (closed && (q.z < 0) !== (nz < 0)) q.go = false; else { q.x = nx; q.z = nz; }
          }
          bob = Math.abs(Math.sin(q.ph * (q.v > 1 ? 19 : 9))) * 0.025;
        } else pitch = Math.sin(q.ph * 1.1 + i) > 0.35 ? 0.55 + 0.35 * Math.sin(q.ph * 10) : 0; // מנקרת
        if (q.fly > 0) { q.fly -= dt; q.x -= dt * 1.7; q.z -= dt * 1.4; bob = Math.max(0, q.fly) * 1.35 + Math.sin(q.fly * 30) * 0.04; if (q.fly <= 0) { q.y = 0; q.go = true; q.tx = q.x - 1; q.tz = q.z - 2; q.v = 2; q.t = 1; } }
        dummy.position.set(q.x, o.fy(q.x, q.z) + 0.05 + (q.fly > 0 ? bob : bob + q.y), q.z); dummy.rotation.set(-pitch, -q.h, 0, 'YXZ'); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// מה שלא עוברים דרכו (מקומי): [x0, x1, z0, z1, גובה]
export const SOLIDS = [[-H - 0.08, -H + 0.1, 0, D, 4], [H - 0.1, H + 0.08, 0, D, 4], [-H, H, D - 0.1, D + 0.08, 4], [-H, -BARN.door, -0.06, 0.1, 4], [BARN.door, H, -0.06, 0.1, 4],
  [-5.4, -4.35, 3.5, 6.3, 1], [4.2, 5.4, 1.7, 3.4, 1.3], [3.35, 4.1, 1.75, 2.75, 0.45], [-5.4, -2.15, 13.6, 14.9, 1.3], [-5.4, -4.4, 7.95, 9.45, 1], [-5.3, -4.2, 9.85, 10.7, 0.7], [2.7, 4.8, 9.4, 12.3, 1.6], [4.45, 5.4, 4.6, 7.4, 1.6]];
export const DOOR_SHUT = [[-BARN.door, BARN.door, -0.08, 0.05, 3.4]];
export const DOOR_OPEN = []; // פתוחות עד הסוף: שוכבות על הקיר, ולא מפריעות למונית
