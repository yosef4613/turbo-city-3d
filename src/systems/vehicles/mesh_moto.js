// כלי רכב — דו־גלגליים וטרקטורון (r3-car-types; W17 של המשחק הישן — 074zd_w17_kit.js: W17K.TYPES / dims / lamps, רוכב עם קסדה).
// אותו מבנה כמו buildCar (mesh_car.js): shell (צבע + הרוכב ב-aDoor = 3, מוסתר כשאין נהג או כשיוסף רוכב), glass (מגן רוח),
// detail (שלדה, מנוע, מושב, כרום), lights (פנסים, איתותים, לוחית — אותן קבוצות אור, נדלקים בלילה) ו-glow. הגלגלים — mesh_wheel.js
// (InstancedMesh של index.js; באופנוע 2 על הציר, בטרקטורון 4). הצירים המקומיים: x ימינה, y למעלה, z אחורה (החרטום ב-‎-L/2).
// סגנונות (ds.bk): bicycle — אופניים · naked — אופנוע · tourer — אופנוע משטרה עם פיירינג, מגן רוח וארגזים · scooter — קטנוע (גם השליח, topBox) · atv.
// רמות פירוט: 0 — מלא · 1 — קרוב (פחות קטעים, בלי פרטים קטנים) · 2 — רחוק (גושים בלבד).
import * as THREE from 'three';
import { GeoBuilder, lin, LG, LIGHT_COLORS } from './geo.js';

const paint = { c: [1, 1, 1], m: 1 };
const fx = (c, mr) => ({ c: lin(c), m: 0, mr: mr || [0, 0.6] });
const M = {
  black: { c: lin('#121315'), mr: [0, 0.55] }, gloss: { c: lin('#0b0c0e'), mr: [0.05, 0.15] }, chrome: { c: lin('#dfe4e8'), mr: [1, 0.1] },
  alu: { c: lin('#b9bfc5'), mr: [0.9, 0.3] }, engine: { c: lin('#3a3e43'), mr: [0.7, 0.4] }, seat: { c: lin('#1a1b1d'), mr: [0, 0.75] },
  rubber: { c: lin('#1a1b1d'), mr: [0, 0.9] }, steel: { c: lin('#9aa2a8'), mr: [0.8, 0.4] }, housing: { c: lin('#1d2126'), mr: [0.85, 0.24] },
};
const L_HEAD = { c: lin('#e9eef2'), mr: [0.3, 0.1], g: LG.head };
const L_TAIL = { c: lin('#c0161e'), mr: [0.02, 0.25], g: LG.tail };
const amber = (sx) => ({ c: lin('#e08a1a'), mr: [0.1, 0.2], g: sx < 0 ? LG.indL : LG.indR });
const PLATE_R = { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateR };

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
// גליל בין שתי נקודות
function tube(B, p0, p1, r, a, seg = 8, r1 = r) {
  _a.set(p0[0], p0[1], p0[2]); _b.set(p1[0], p1[1], p1[2]);
  const len = _a.distanceTo(_b);
  if (len < 1e-4) return;
  const dir = _b.clone().sub(_a).normalize();
  _q.setFromUnitVectors(_up, dir);
  _m.compose(_a.clone().add(_b).multiplyScalar(0.5), _q, _s.set(1, 1, 1));
  B.addGeom(new THREE.CylinderGeometry(r1, r, len, seg, 1, false), _m, a);
}
function ell(B, c, rx, ry, rz, a, su = 12, sv = 8, rotX = 0) {
  _m.compose(_a.set(c[0], c[1], c[2]), _q.setFromEuler(new THREE.Euler(rotX, 0, 0)), _s.set(rx, ry, rz));
  B.addGeom(new THREE.SphereGeometry(1, su, sv), _m, a);
}
// דיסקה שפונה ל-n (פנס עגול)
function disc(B, c, n, r, a, seg = 14) {
  const g = new THREE.CircleGeometry(r, seg);
  _q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(n[0], n[1], n[2]).normalize());
  B.addGeom(g, _m.compose(_a.set(c[0], c[1], c[2]), _q, _s.set(1, 1, 1)), a);
}
// כנף: רצועה מעוגלת מעל גלגל (במישור y–z), ברוחב w
function fender(B, cz, cy, R, a0, a1, w, th, a, seg = 8, x = 0) {
  for (let k = 0; k < seg; k++) {
    const t0 = a0 + (a1 - a0) * (k / seg), t1 = a0 + (a1 - a0) * ((k + 1) / seg), tm = (t0 + t1) / 2;
    const zc = cz - Math.cos(tm) * R, yc = cy + Math.sin(tm) * R;
    const len = 2 * R * Math.sin((t1 - t0) / 2) + 0.004;
    B.box(x, yc, zc, w, th, len, a, 0, -(Math.PI / 2 - tm));
  }
}
const quad = (B, p0, p1, p2, p3, a, uv) => {
  // ריבוע עם UV (ללוחית)
  const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2], bx = p3[0] - p0[0], by = p3[1] - p0[1], bz = p3[2] - p0[2];
  let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
  const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  const P = [p0, p1, p2, p0, p2, p3], U = uv ? [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] : null;
  for (let i = 0; i < 6; i++) B.vert(P[i][0], P[i][1], P[i][2], nx, ny, nz, a, U ? U[i][0] : 0, U ? U[i][1] : 0);
};

// ---------- הרוכב (גבר עם קסדה; בגוף, aDoor = 3) ----------
// o: hip [y,z] (מרכז הישבן על המושב), hand [x,y,z], foot [x,y,z], lean — הטיית הגו קדימה (רדיאנים), col: {jacket, pants, helmet}
function rider(B, o, lod) {
  const R = (c, mr) => ({ c: lin(c), m: 0, mr: mr || [0, 0.7], g: 3 });
  const jacket = R(o.col.jacket), pants = R(o.col.pants), helmet = R(o.col.helmet, [0.1, 0.25]), visor = R('#101418', [0.3, 0.08]);
  const glove = R('#18191b'), boot = R('#141516', [0, 0.5]);
  const su = lod ? 8 : 12, sv = lod ? 6 : 8;
  const [hy, hz] = o.hip, lean = o.lean;
  const sh = [0, hy + 0.56 * Math.cos(lean), hz - 0.56 * Math.sin(lean)];
  // ישבן וגו
  ell(B, [0, hy + 0.06, hz + 0.02], 0.17, 0.12, 0.16, pants, su, sv);
  tube(B, [0, hy + 0.08, hz], sh, 0.15, jacket, su, 0.18);
  ell(B, [0, sh[1], sh[2]], 0.21, 0.1, 0.13, jacket, su, sv);
  // צוואר וקסדה
  const hd = [0, sh[1] + 0.2, sh[2] - 0.04];
  tube(B, [0, sh[1], sh[2]], [0, hd[1] - 0.08, hd[2]], 0.055, R('#c8a07a'), 8);
  ell(B, hd, 0.135, 0.145, 0.15, helmet, su, sv);
  if (!lod) ell(B, [0, hd[1] + 0.005, hd[2] - 0.085], 0.11, 0.06, 0.07, visor, 10, 6);
  else B.box(0, hd[1], hd[2] - 0.12, 0.18, 0.07, 0.04, visor);
  // ידיים: כתף → מרפק → יד על הכידון
  for (const sx of [-1, 1]) {
    const s0 = [sx * 0.19, sh[1] - 0.02, sh[2]], hnd = [sx * o.hand[0], o.hand[1], o.hand[2]];
    const el = [(s0[0] + hnd[0]) / 2 + sx * 0.06, (s0[1] + hnd[1]) / 2 - 0.06, (s0[2] + hnd[2]) / 2 + 0.03];
    tube(B, s0, el, 0.052, jacket, 8, 0.058);
    tube(B, el, hnd, 0.045, jacket, 8, 0.05);
    ell(B, hnd, 0.045, 0.04, 0.055, glove, 8, 6);
    // רגליים: ירך → ברך → כף רגל על הדוושה / הרצפה
    const hp = [sx * 0.11, hy + 0.06, hz];
    const ft = [sx * o.foot[0], o.foot[1], o.foot[2]];
    const kn = [sx * (o.knee ? o.knee[0] : 0.17), o.knee ? o.knee[1] : Math.max(hy + 0.02, ft[1] + 0.32), o.knee ? o.knee[2] : (hz + ft[2]) / 2 - 0.18];
    tube(B, hp, kn, 0.078, pants, 8, 0.07);
    tube(B, kn, [ft[0], ft[1] + 0.06, ft[2] + 0.04], 0.062, pants, 8, 0.055);
    B.rbox(ft[0], ft[1] + 0.03, ft[2] - 0.03, 0.1, 0.09, 0.24, 0.03, boot, 1);
  }
}

// ---------- הבנייה ----------
export function buildMoto(info, level = 0) {
  const lod = level | 0;
  const B = { shell: new GeoBuilder(6000), glass: new GeoBuilder(300), detail: new GeoBuilder(9000), lights: new GeoBuilder(600) };
  const glows = [];
  const dm = info.d, L = info.len, W = info.w, r = info.r, ds = info.ds, bk = ds.bk, feat = new Set(ds.feat || []);
  const zF = info.zF, zR = info.zR;
  const flare = (p, n, size, g, col, omni) => glows.push({ p, n, size, g, col: col || LIGHT_COLORS[g], omni });
  const seg = lod === 2 ? 6 : lod ? 8 : 14;
  const police = info.livery === 'police', courier = info.livery === 'courier';
  let seat = null; // [y, z] — הישבן של הרוכב
  const wheels = [];
  if (bk === 'atv') {
    const wx = W / 2 - info.tw / 2;
    for (const [z, front] of [[zF, true], [zR, false]]) for (const sx of [-1, 1]) wheels.push({ x: sx * wx, y: r, z, r, front, left: sx < 0 });
  } else for (const [z, front] of [[zF, true], [zR, false]]) wheels.push({ x: 0, y: r, z, r, front, left: false });

  if (bk === 'naked' || bk === 'tourer') {
    const head = [0, r + 0.62, zF + 0.3]; // צינור ההיגוי
    const rake = 0.44;
    // מזלג קדמי (2 צינורות כרום/זהב) מהציר אל ראש ההיגוי, משולש עליון, כידון
    for (const sx of [-1, 1]) {
      tube(B.detail, [sx * 0.085, r, zF], [sx * 0.085, head[1] + 0.04, head[2]], 0.026, M.chrome, seg);
      if (!lod) tube(B.detail, [sx * 0.085, r + 0.02, zF], [sx * 0.085, r + 0.28, zF + 0.28 * Math.tan(rake)], 0.034, M.housing, seg);
    }
    B.detail.box(0, head[1] + 0.05, head[2] + 0.02, 0.24, 0.04, 0.08, M.alu);
    const bar = [0.36, head[1] + 0.16, head[2] + 0.12];
    tube(B.detail, [-bar[0], bar[1], bar[2]], [bar[0], bar[1], bar[2]], 0.012, M.gloss, 8);
    for (const sx of [-1, 1]) {
      tube(B.detail, [sx * (bar[0] - 0.1), bar[1], bar[2]], [sx * (bar[0] + 0.01), bar[1], bar[2]], 0.018, M.rubber, 8);
      if (!lod) { // מראות
        tube(B.detail, [sx * 0.25, bar[1], bar[2]], [sx * 0.3, bar[1] + 0.2, bar[2] + 0.04], 0.006, M.gloss, 6);
        B.detail.rbox(sx * 0.31, bar[1] + 0.23, bar[2] + 0.04, 0.11, 0.06, 0.02, 0.01, M.gloss, 1);
      }
    }
    // כנף קדמית
    fender(B.shell, zF, r, r + 0.03, 0.15, 1.75, 0.12, 0.012, paint, lod ? 5 : 9);
    // מיכל הדלק, מושב, זנב
    const tank = [0, r + 0.6, zF + 0.62];
    ell(B.shell, tank, 0.17, 0.11, 0.27, paint, seg, lod ? 6 : 10);
    if (!lod) B.detail.cyl(0, tank[1] + 0.105, tank[2] - 0.05, 0.035, 0.035, 0.01, 'y', M.alu, 10);
    const sY = r + 0.5, sZ0 = zF + 0.86, sZ1 = zR - 0.2;
    B.detail.rbox(0, sY, (sZ0 + sZ1) / 2, 0.27, 0.09, sZ1 - sZ0, 0.04, M.seat, lod ? 1 : 2);
    seat = [sY + 0.04, sZ0 + 0.14];
    const tailZ = zR + 0.15;
    // זנב: גוש מחודד מתחת לקצה המושב, עולה מעט לאחור
    B.shell.rbox(0, sY - 0.02, sZ1 - 0.02, 0.24, 0.14, 0.34, 0.05, paint, 1);
    B.shell.rbox(0, sY + 0.03, tailZ - 0.04, 0.16, 0.09, 0.26, 0.04, paint, 1);
    // שלדה: צינורות מראש ההיגוי אל ציר הזרוע, ומנוע
    const piv = [0, r + 0.15, zF + 0.98];
    for (const sx of [-1, 1]) {
      tube(B.detail, [sx * 0.06, head[1], head[2]], [sx * 0.13, r + 0.42, zF + 0.95], 0.025, M.gloss, 8);
      tube(B.detail, [sx * 0.13, r + 0.42, zF + 0.95], [sx * 0.12, piv[1], piv[2]], 0.025, M.gloss, 8);
      // זרוע אחורית אל הציר האחורי
      B.detail.box(sx * 0.1, (piv[1] + r) / 2, (piv[2] + zR) / 2, 0.04, 0.07, zR - piv[2] + 0.06, M.black, 0, Math.atan2(piv[1] - r, zR - piv[2]));
    }
    B.detail.rbox(0, r + 0.15, zF + 0.66, 0.3, 0.32, 0.42, 0.04, M.engine, lod ? 1 : 2);
    if (!lod) {
      for (let k = 0; k < 4; k++) B.detail.box(0, r + 0.28 + k * 0.035, zF + 0.56, 0.36, 0.012, 0.2, M.alu);
      B.detail.rbox(0, r + 0.3, zF + 0.4, 0.28, 0.26, 0.05, 0.015, M.black, 1); // רדיאטור
      B.detail.cyl(-0.17, r + 0.1, zF + 0.72, 0.09, 0.09, 0.03, 'x', M.alu, 14);
      // מתלה אחורי
      tube(B.detail, [0, r + 0.3, zR - 0.25], [0, r + 0.5, zR - 0.1], 0.03, M.housing, 8);
      // דוושות
      for (const sx of [-1, 1]) B.detail.box(sx * 0.18, r + 0.06, zF + 1.0, 0.1, 0.02, 0.04, M.alu);
    }
    // פליטה בצד ימין
    tube(B.detail, [0.08, r + 0.02, zF + 0.6], [0.15, r - 0.02, zF + 1.05], 0.03, M.chrome, 8);
    tube(B.detail, [0.15, r - 0.02, zF + 1.05], [0.16, r + 0.22, zR - 0.05], 0.06, M.chrome, lod ? 8 : 12, 0.05);
    // פנס ראשי, איתותים
    const hl = [0, head[1] - 0.04, head[2] - 0.17];
    if (bk === 'tourer') {
      // פיירינג עם מגן רוח, פנסים כפולים
      ell(B.shell, [0, hl[1] + 0.02, hl[2] + 0.1], 0.3, 0.24, 0.22, paint, seg, lod ? 6 : 10);
      for (const sx of [-1, 1]) {
        disc(B.lights, [sx * 0.09, hl[1] - 0.02, hl[2] - 0.11], [0, 0.05, -1], 0.055, L_HEAD, 12);
        flare([sx * 0.09, hl[1] - 0.02, hl[2] - 0.13], [0, 0, -1], 0.5, LG.head);
      }
      B.glass.box(0, hl[1] + 0.32, hl[2] + 0.06, 0.42, 0.34, 0.012, { t: 1 }, 0, -0.5);
      // ארגזים בצדדים, וקשתות מגן
      for (const sx of [-1, 1]) {
        B.shell.rbox(sx * 0.32, r + 0.32, zR - 0.08, 0.2, 0.36, 0.5, 0.05, paint, lod === 2 ? 1 : 2);
        if (police) B.shell.box(sx * 0.425, r + 0.32, zR - 0.08, 0.004, 0.07, 0.5, fx('#1f4fa8'));
        if (lod < 2) tube(B.detail, [sx * 0.2, r + 0.45, zF + 0.5], [sx * 0.24, r + 0.12, zF + 0.6], 0.018, M.chrome, 8);
      }
      if (police) {
        // פס כחול על הפיירינג והמיכל, אורות כחול/אדום בקשתות ובמתלה
        if (lod < 2) ell(B.shell, [0, tank[1] - 0.02, tank[2]], 0.172, 0.04, 0.272, fx('#1f4fa8'), seg, 6);
        for (const sx of [-1, 1]) {
          const g = sx < 0 ? LG.sirA : LG.sirB, col = lin(sx < 0 ? '#a01010' : '#1030a8');
          B.lights.box(sx * 0.24, r + 0.48, zF + 0.46, 0.06, 0.05, 0.03, { c: col, mr: [0, 0.1], g });
          flare([sx * 0.24, r + 0.48, zF + 0.43], [0, 0, -1], 0.55, g, null, true);
          B.lights.box(sx * 0.1, r + 0.85, zR - 0.12, 0.08, 0.06, 0.06, { c: col, mr: [0, 0.1], g });
          flare([sx * 0.1, r + 0.88, zR - 0.12], [0, 1, 0], 0.6, g, null, true);
        }
        tube(B.detail, [0, r + 0.55, zR - 0.12], [0, r + 0.82, zR - 0.12], 0.012, M.gloss, 6);
      }
    } else {
      B.detail.cyl(0, hl[1], hl[2] + 0.04, 0.1, 0.085, 0.1, 'z', M.housing, seg);
      disc(B.lights, [0, hl[1], hl[2] - 0.012], [0, 0, -1], 0.088, L_HEAD, lod ? 10 : 16);
      if (!lod) B.detail.cyl(0, hl[1], hl[2] - 0.006, 0.098, 0.098, 0.012, 'z', M.chrome, 16, true);
      flare([0, hl[1], hl[2] - 0.03], [0, 0, -1], 0.55, LG.head);
    }
    for (const sx of [-1, 1]) {
      B.lights.box(sx * 0.15, hl[1] - 0.02, hl[2] + 0.06, 0.05, 0.025, 0.035, amber(sx));
      B.lights.box(sx * 0.12, sY - 0.06, tailZ + 0.1, 0.045, 0.025, 0.035, amber(sx));
    }
    // פנס אחורי ולוחית
    B.lights.box(0, sY + 0.06, tailZ + 0.14, 0.13, 0.045, 0.03, L_TAIL);
    flare([0, sY + 0.06, tailZ + 0.17], [0, 0, 1], 0.35, LG.tail);
    const pz = tailZ + 0.16, py = sY - 0.14;
    B.detail.box(0, py, pz - 0.01, 0.2, 0.15, 0.01, M.black);
    quad(B.lights, [0.09, py - 0.065, pz], [-0.09, py - 0.065, pz], [-0.09, py + 0.065, pz], [0.09, py + 0.065, pz], PLATE_R, true);
    tube(B.detail, [0, sY - 0.02, tailZ], [0, py + 0.07, pz - 0.02], 0.012, M.black, 6);
    fender(B.detail, zR, r, r + 0.03, 1.4, 2.6, 0.13, 0.01, M.black, lod ? 4 : 6);
    if (!lod || lod === 1) {
      const col = police ? { jacket: '#22324f', pants: '#1f2a3f', helmet: '#f2f2f0' } : { jacket: '#232427', pants: '#2a3a55', helmet: info.id === 'motorbike' ? '#c8262b' : '#1c1d20' };
      rider(B.shell, { hip: seat, hand: [bar[0] - 0.06, bar[1] + 0.01, bar[2] + 0.01], foot: [0.19, r + 0.06, zF + 1.0], knee: [0.2, r + 0.5, zF + 0.72], lean: 0.42, col }, lod);
    }
  } else if (bk === 'scooter') {
    // קטנוע: מגן רגליים בצבע, רצפה, גוף אחורי מעוגל, גלגלים קטנים
    const head = [0, r + 0.72, zF + 0.22];
    tube(B.detail, [0, r, zF], [0, head[1], head[2]], 0.035, M.black, seg);
    if (!lod) for (const sx of [-1, 1]) tube(B.detail, [sx * 0.05, r, zF], [sx * 0.05, r + 0.25, zF + 0.08], 0.025, M.chrome, 8);
    fender(B.shell, zF, r, r + 0.03, 0.3, 1.9, 0.13, 0.012, paint, lod ? 5 : 8);
    // מגן רגליים: משטח מעוקל מלפנים (שני חלקים — חזית ונוף)
    B.shell.rbox(0, r + 0.34, zF + 0.3, 0.42, 0.62, 0.1, 0.05, paint, lod ? 1 : 2);
    ell(B.shell, [0, r + 0.62, zF + 0.26], 0.2, 0.18, 0.12, paint, seg, lod ? 6 : 8);
    // כיסוי הכידון עם פנס
    const bar = [0.32, r + 0.86, zF + 0.32];
    B.shell.rbox(0, bar[1] - 0.02, bar[2], 0.38, 0.1, 0.18, 0.04, paint, 1);
    for (const sx of [-1, 1]) {
      tube(B.detail, [sx * 0.18, bar[1], bar[2]], [sx * (bar[0] + 0.02), bar[1] + 0.01, bar[2] + 0.02], 0.018, M.rubber, 8);
      if (!lod) {
        tube(B.detail, [sx * 0.17, bar[1] + 0.03, bar[2]], [sx * 0.24, bar[1] + 0.22, bar[2] + 0.04], 0.006, M.gloss, 6);
        B.detail.rbox(sx * 0.25, bar[1] + 0.25, bar[2] + 0.04, 0.1, 0.06, 0.02, 0.01, M.gloss, 1);
      }
    }
    B.lights.rbox(0, bar[1] - 0.01, bar[2] - 0.092, 0.16, 0.06, 0.02, 0.012, L_HEAD, 1);
    flare([0, bar[1] - 0.01, bar[2] - 0.12], [0, 0, -1], 0.5, LG.head);
    for (const sx of [-1, 1]) B.lights.box(sx * 0.17, r + 0.62, zF + 0.19, 0.06, 0.03, 0.03, amber(sx));
    // רצפה ומנהרה
    B.detail.rbox(0, r + 0.08, zF + 0.62, 0.36, 0.06, 0.5, 0.02, M.black, 1);
    if (!lod) for (let k = 0; k < 5; k++) B.detail.box(0, r + 0.112, zF + 0.42 + k * 0.1, 0.3, 0.006, 0.02, M.rubber);
    // הגוף האחורי, המושב והמנוע
    const bodyC = [0, r + 0.3, zR - 0.18];
    ell(B.shell, bodyC, 0.19, 0.23, 0.48, paint, seg, lod ? 6 : 10);
    B.shell.rbox(0, r + 0.2, (zF + 0.86 + zR - 0.1) / 2, 0.3, 0.3, zR - zF - 0.95, 0.06, paint, lod ? 1 : 2);
    const sY = r + 0.56;
    B.detail.rbox(0, sY, zR - 0.26, 0.3, 0.1, 0.62, 0.05, M.seat, lod ? 1 : 2);
    seat = [sY + 0.05, zR - 0.42];
    B.detail.rbox(-0.12, r + 0.02, zR - 0.18, 0.1, 0.16, 0.42, 0.03, M.engine, 1);
    if (!lod) tube(B.detail, [0.1, r - 0.02, zR - 0.32], [0.14, r + 0.08, zR + 0.05], 0.045, M.chrome, 10);
    fender(B.detail, zR, r, r + 0.025, 1.6, 2.7, 0.13, 0.01, M.black, 4);
    // פנס אחורי, איתותים, לוחית
    const tz = bodyC[2] + 0.46;
    B.lights.box(0, r + 0.38, tz, 0.12, 0.05, 0.03, L_TAIL);
    flare([0, r + 0.38, tz + 0.03], [0, 0, 1], 0.33, LG.tail);
    for (const sx of [-1, 1]) B.lights.box(sx * 0.12, r + 0.36, tz - 0.02, 0.04, 0.03, 0.03, amber(sx));
    const pz = tz + 0.04, py = r + 0.18;
    B.detail.box(0, py, pz - 0.01, 0.19, 0.14, 0.01, M.black);
    quad(B.lights, [0.085, py - 0.06, pz], [-0.085, py - 0.06, pz], [-0.085, py + 0.06, pz], [0.085, py + 0.06, pz], PLATE_R, true);
    if (feat.has('topBox')) {
      // "שליח טורבו": ארגז משלוחים כתום על מתלה מאחור, עם פס לבן וברק צהוב, ופנס ענבר מהבהב
      const bx = [0, sY + 0.32, zR - 0.02];
      tube(B.detail, [0, sY + 0.02, zR - 0.08], [0, sY + 0.12, zR - 0.02], 0.02, M.black, 6);
      B.shell.rbox(bx[0], bx[1], bx[2], 0.46, 0.4, 0.44, 0.03, paint, 2);
      for (const sx of [-1, 1]) {
        B.shell.box(sx * 0.232, bx[1] - 0.06, bx[2], 0.004, 0.06, 0.44, fx('#f1f1ee'));
        if (!lod) {
          const yb = bx[1] + 0.06, zb = bx[2];
          const T = fx('#ffd21a');
          B.shell.tri([sx * 0.234, yb + 0.12, zb - 0.02], [sx * 0.234, yb - 0.01, zb - 0.07], [sx * 0.234, yb + 0.0, zb + 0.03], T);
          B.shell.tri([sx * 0.234, yb + 0.0, zb - 0.03], [sx * 0.234, yb - 0.12, zb + 0.06], [sx * 0.234, yb + 0.02, zb + 0.06], T);
        }
      }
      B.lights.box(0, bx[1] + 0.23, bx[2], 0.08, 0.05, 0.08, { c: lin('#e08a1a'), mr: [0, 0.1], g: LG.aux });
      flare([0, bx[1] + 0.26, bx[2]], [0, 1, 0], 0.45, LG.aux, '#ffa020', true);
    }
    if (!lod || lod === 1) {
      const col = courier ? { jacket: '#E06A1A', pants: '#2b2f36', helmet: '#f2f2f0' } : { jacket: '#3a5a8a', pants: '#3b3f46', helmet: '#e9e9e6' };
      rider(B.shell, { hip: seat, hand: [bar[0] - 0.04, bar[1] + 0.02, bar[2] + 0.02], foot: [0.13, r + 0.11, zF + 0.6], knee: [0.17, sY + 0.12, zF + 0.6], lean: 0.12, col }, lod);
    }
  } else if (bk === 'bicycle') {
    // אופניים: שלדת יהלום מצינורות בצבע, מזלג, כידון, אוכף, ציר דוושות עם גלגל שיניים, מתלה אחורי וכנפיים דקות
    const fr = paint, tR = 0.019;
    const bb = [0, r - 0.05, zR - 0.43], sc = [0, r + 0.5, bb[2] + 0.17], ht = [0, r + 0.6, zF + 0.18], hb = [0, r + 0.43, zF + 0.23];
    tube(B.shell, sc, ht, tR, fr, 8);
    tube(B.shell, bb, hb, tR * 1.25, fr, 8);
    tube(B.shell, bb, sc, tR, fr, 8);
    tube(B.shell, hb, ht, tR * 1.4, fr, 8);
    for (const sx of [-1, 1]) {
      tube(B.shell, [sx * 0.012, bb[1], bb[2]], [sx * 0.055, r, zR], 0.011, fr, 6);
      tube(B.shell, [sx * 0.01, sc[1] - 0.02, sc[2]], [sx * 0.055, r, zR], 0.01, fr, 6);
      tube(B.detail, [sx * 0.02, hb[1], hb[2]], [sx * 0.05, r, zF], 0.012, M.chrome, 6);
    }
    // כידון ואוכף
    const bar = [0.29, ht[1] + 0.12, ht[2] - 0.04];
    tube(B.detail, ht, [0, bar[1], bar[2] - 0.04], 0.014, M.alu, 6);
    tube(B.detail, [-bar[0], bar[1], bar[2]], [bar[0], bar[1], bar[2]], 0.011, M.alu, 8);
    for (const sx of [-1, 1]) tube(B.detail, [sx * (bar[0] - 0.09), bar[1], bar[2]], [sx * (bar[0] + 0.01), bar[1], bar[2]], 0.016, M.rubber, 8);
    const sd = [0, sc[1] + 0.13, sc[2] + 0.05];
    tube(B.detail, sc, sd, 0.013, M.alu, 6);
    B.detail.rbox(0, sd[1] + 0.03, sd[2] - 0.02, 0.15, 0.05, 0.26, 0.02, M.seat, 1);
    seat = [sd[1] + 0.06, sd[2]];
    // ציר הדוושות: גלגל שיניים, זרועות ודוושות
    B.detail.cyl(0.05, bb[1], bb[2], 0.1, 0.1, 0.008, 'x', M.alu, lod ? 10 : 18);
    const pf = [bb[1] - 0.06, bb[2] - 0.15], pb = [bb[1] + 0.06, bb[2] + 0.15];
    for (const [sx, pp] of [[1, pf], [-1, pb]]) {
      tube(B.detail, [sx * 0.07, bb[1], bb[2]], [sx * 0.08, pp[0], pp[1]], 0.011, M.alu, 6);
      B.detail.box(sx * 0.12, pp[0], pp[1], 0.09, 0.018, 0.06, M.black);
    }
    if (!lod) B.detail.box(0.05, r - 0.02, (bb[2] + zR) / 2, 0.008, 0.012, zR - bb[2], M.engine); // שרשרת
    // מתלה אחורי וכנפיים
    if (!lod) {
      for (const sx of [-1, 1]) tube(B.detail, [sx * 0.07, r + 0.38, zR - 0.15], [sx * 0.06, r, zR], 0.007, M.black, 6);
      B.detail.box(0, r + 0.38, zR + 0.02, 0.14, 0.012, 0.36, M.black);
    }
    fender(B.detail, zF, r, r + 0.025, 0.3, 1.9, 0.05, 0.006, M.black, lod ? 4 : 7);
    fender(B.detail, zR, r, r + 0.025, 1.2, 2.8, 0.05, 0.006, M.black, lod ? 4 : 7);
    // פנס קדמי (לבן) ופנס אחורי (אדום) — נדלקים בלילה
    B.detail.cyl(0, bar[1] - 0.06, bar[2] - 0.08, 0.03, 0.028, 0.06, 'z', M.housing, 10);
    disc(B.lights, [0, bar[1] - 0.06, bar[2] - 0.112], [0, 0, -1], 0.026, L_HEAD, 10);
    flare([0, bar[1] - 0.06, bar[2] - 0.13], [0, 0, -1], 0.35, LG.head);
    B.lights.box(0, sd[1] - 0.1, sd[2] + 0.14, 0.05, 0.03, 0.02, L_TAIL);
    flare([0, sd[1] - 0.1, sd[2] + 0.16], [0, 0, 1], 0.25, LG.tail);
    if (!lod || lod === 1) rider(B.shell, { hip: seat, hand: [bar[0] - 0.05, bar[1] + 0.01, bar[2] + 0.01], foot: [0.13, bb[1], bb[2]], knee: [0.15, seat[0] - 0.12, bb[2] - 0.2], lean: 0.38, col: { jacket: '#2f6f8a', pants: '#2b2f36', helmet: '#e8e8e4' } }, lod);
  } else if (bk === 'atv') {
    // טרקטורון: כנפיים רחבות מלפנים ומאחור, מתלים מצינורות, מושב ארוך, כידון
    const fy = r + 0.42;
    for (const [z, front] of [[zF, true], [zR, false]]) {
      B.shell.rbox(0, fy, z + (front ? -0.02 : 0.04), W * 0.98, 0.1, 0.72, 0.05, paint, lod ? 1 : 2);
      for (const sx of [-1, 1]) fender(B.shell, z, r, r + 0.06, 0.25, Math.PI - 0.25, info.tw + 0.08, 0.012, paint, lod ? 4 : 7, sx * (W / 2 - info.tw / 2));
      if (!lod) {
        // מתלה
        const ry = fy + 0.12, z0 = z - 0.3, z1 = z + 0.3;
        for (const sx of [-1, 1]) tube(B.detail, [sx * W * 0.36, ry, z0], [sx * W * 0.36, ry, z1], 0.014, M.black, 6);
        for (let k = 0; k <= 4; k++) tube(B.detail, [-W * 0.36, ry, lerp(z0, z1, k / 4)], [W * 0.36, ry, lerp(z0, z1, k / 4)], 0.011, M.black, 6);
      }
    }
    // מרכב מרכזי, מיכל, מושב
    ell(B.shell, [0, fy + 0.08, zF + 0.5], 0.24, 0.16, 0.3, paint, seg, lod ? 6 : 8);
    B.detail.rbox(0, fy + 0.03, (zF + zR) / 2 + 0.1, 0.34, 0.12, 0.85, 0.05, M.seat, lod ? 1 : 2);
    seat = [fy + 0.1, (zF + zR) / 2 + 0.05];
    B.detail.rbox(0, r + 0.05, (zF + zR) / 2, 0.46, 0.4, 0.62, 0.04, M.engine, lod ? 1 : 2);
    for (const sx of [-1, 1]) B.detail.rbox(sx * 0.33, r + 0.12, (zF + zR) / 2, 0.22, 0.04, 0.55, 0.01, M.black, 1); // משטחי רגליים
    // מזלגות/זרועות לגלגלים
    for (const z of [zF, zR]) for (const sx of [-1, 1]) tube(B.detail, [sx * 0.15, r + 0.1, z], [sx * (W / 2 - info.tw - 0.02), r, z], 0.025, M.black, 6);
    // כידון
    const bar = [0.38, fy + 0.4, zF + 0.32];
    tube(B.detail, [0, fy + 0.08, zF + 0.4], [0, bar[1], bar[2]], 0.025, M.black, 8);
    tube(B.detail, [-bar[0], bar[1], bar[2]], [bar[0], bar[1], bar[2]], 0.014, M.gloss, 8);
    for (const sx of [-1, 1]) tube(B.detail, [sx * (bar[0] - 0.11), bar[1], bar[2]], [sx * (bar[0] + 0.01), bar[1], bar[2]], 0.02, M.rubber, 8);
    // פנסים בכנף הקדמית, אחוריים בכנף האחורית, לוחית
    const fz = zF - 0.38;
    for (const sx of [-1, 1]) {
      B.lights.rbox(sx * 0.2, fy - 0.01, fz, 0.16, 0.06, 0.02, 0.015, L_HEAD, 1);
      flare([sx * 0.2, fy - 0.01, fz - 0.03], [0, 0, -1], 0.5, LG.head);
      B.lights.box(sx * 0.36, fy - 0.02, fz + 0.01, 0.05, 0.03, 0.02, amber(sx));
      B.lights.box(sx * 0.3, fy, zR + 0.4, 0.12, 0.05, 0.02, L_TAIL);
      flare([sx * 0.3, fy, zR + 0.42], [0, 0, 1], 0.33, LG.tail);
    }
    B.detail.box(0, fy - 0.12, zF - 0.42, W * 0.5, 0.05, 0.05, M.black); // פגוש
    const pz = zR + 0.42, py = fy - 0.13;
    quad(B.lights, [0.09, py - 0.06, pz], [-0.09, py - 0.06, pz], [-0.09, py + 0.06, pz], [0.09, py + 0.06, pz], PLATE_R, true);
    if (!lod || lod === 1) rider(B.shell, { hip: seat, hand: [bar[0] - 0.06, bar[1] + 0.01, bar[2] + 0.01], foot: [0.33, r + 0.15, (zF + zR) / 2 - 0.1], knee: [0.26, seat[0] + 0.12, zF + 0.55], lean: 0.25, col: { jacket: '#3f5a36', pants: '#3b3a33', helmet: '#20262b' } }, lod);
  }
  // רחוק (L2): בלי רוכב — הוא קטן מדי; הצללית של הגוף מספיקה
  return {
    shell: B.shell.build('paint'), glass: B.glass.build('plain'), detail: B.detail.build('detail'), lights: lightsOf(B.lights),
    glows, wheels, S: null, door: null, flame: null, seat,
  };
}
function lerp(a, b, t) { return a + (b - a) * t; }
function lightsOf(b) {
  const g = b.build('detail');
  g.setAttribute('uv', new THREE.BufferAttribute(b.uv.slice(), 2));
  return g;
}
