// מוסך טורבו גדל — הבניינים בעולם (מבחוץ). נבנים מחדש בכל שינוי שלב (נדיר), בחומרים של העיר (חזיתות + קרקע) ובאטלס שלטים משלנו.
// שלב 2: חזית משופצת למוסך הישן + אולם פתוח עם 3 תאים במגרש הצמוד ממזרח (לפי GHALL של המשחק הקודם: 1 תיקון ושדרוגים, 2 שירות,
//        3 קבלת רכב גרור; שלושה חדרים מאחור — מחסן חלקים, תא צבע, חישוקים וצמיגים; גג שקוף; מתקן הרמה עם רכב מורם).
// שלב 3: הסניף — תחנת החילוץ (2 תאים, חדר כוננות, חניית גרר ואמבולנס).  שלב 4: המתחם — אולם 6 תאים, משרד וקבלה, חניית הצי, שער ועמוד שלט.
// שלב 5: המטה — מגדל 8 קומות עם מנחת ומסוק, אולם תצוגה מזכוכית עם במה מסתובבת, שלט ענק מול כביש הטבעת. אתר בנייה בזמן הבנייה.
// המוסך הישן משלב 4: "הסדנה של זאב — מוזיאון טורבו" (הטנדר הכחול בתא 1, לוחית).
// LOD: החלקים הנעים (מכונאים, מתקן, עגורן, במה, מסוק) מתעדכנים רק עד 260 מ' מהמצלמה, ומוסתרים מעבר ל-420 מ'.
// התנגשות: קירות הבניינים נרשמים ב-vehicles.addStatic (ומוסרים בבנייה מחדש).
import * as THREE from 'three';
import { PADS } from '../../../shared/pads.js';
import { Geo, col, mixCol } from '../geo.js';
import { K, makeMaterials } from '../materials.js';
import { SignBoard, signGeometry, signMaterial } from '../signs.js';
import { plateAtlas } from '../../vehicles/plates.js';
import { wall, flatPoly } from '../buildings.js';
import { carGeo, mechanic, liftGeo } from './props3d.js';
import { addCar, carInfo } from '../../growth/interior/cars.js';
import { SURF } from '../../../shared/interior_surf.js';
import { fleetModel, own } from '../../growth/fleet.js';

const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial","Liberation Sans","DejaVu Sans",sans-serif';
const C = { gold: '#F5B700', sky: '#62C8F4', navy: '#0a141d', blue: '#1f4f7a', white: '#F4F1EA', steel: '#9aa4ab', dark: '#2a3036', concrete: '#a9aaa5', asphalt: '#3b3f44' };
const P0 = [K.PLAIN, 0, 3, 0];
const G = [K.GLOW, 0, 3, 0];
// r4-gfx-inside2: הצי של טורבו — כלי הצי בחניה: הדגמים האמיתיים (lod 2) בחומר החזיתות, לוגו על הדופן
const TURBO = '#F5B700', TURBO_N = 0xF5B700;
const paintOf = (type) => (own(type) ? carInfo(type).colors[0] : TURBO); // בדגמי turbo_* — הצבע של הדגם
const carKind = (kind) => (kind === SURF.glow ? K.GLOW : K.PLAIN);
// בדגמי turbo_* הלוגו הוא כיתוב מאטלס הלוחיות של הרכבים — רשת נוספת אחת לכל חניה, בלי לשחרר את האטלס המשותף
function decalMesh(d) {
  if (!d || !d.P.length) return null;
  if (!MATS.decal) MATS.decal = signMaterial(plateAtlas());
  const EM = new Float32Array((d.P.length / 3) * 2);
  for (let i = 0; i < EM.length; i += 2) { EM[i] = 0.12; EM[i + 1] = 0.5; }
  const m = new THREE.Mesh(signGeometry(d.P, d.N, d.UV, EM), MATS.decal);
  m.userData.shadow = false;
  return m;
}
// הלוגו שלנו על הדופן (לדגמים הרגילים), לפי דגם: [x הדופן, גובה המרכז, z (לאורך; החזית ב-‎-z), רוחב, גובה]
const LOGO = {
  truck: [1.29, 2.45, 1.05, 3.9, 1.3], tow: [1.19, 1.62, -2.3, 1.15, 0.46], pickup: [0.95, 0.82, 0.05, 1.0, 0.36],
  servicevan: [0.99, 1.55, 1.15, 1.9, 0.66], ambulance: [1.14, 1.95, 1.7, 2.5, 0.85], longvan: [1.04, 1.7, 1.2, 2.4, 0.8],
};
const SPEED = 4.5; // מ'/שנ' ביציאה מהחניה
let MATS = null;

// מרובע אופקי שפונה תמיד למעלה (סדר הנקודות מתהפך לפי הצורך)
function upQuad(g, a, b, c, d, cc, par) {
  const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
  if (ny >= 0) g.quadAuto(a, b, c, d, cc, par); else g.quadAuto(a, d, c, b, cc, par);
}
// מסגרת מקומית: u ימינה, v קדימה (אל הרחוב). heading — הכיוון שהחזית פונה אליו (0 = צפון, ‎-Z).
function frame(cx, cz, h) {
  const f = [Math.sin(h), -Math.cos(h)], r = [Math.cos(h), Math.sin(h)];
  return { h, f, r, cx, cz, p: (u, v) => [cx + r[0] * u + f[0] * v, cz + r[1] * u + f[1] * v], rotY: Math.atan2(f[0], f[1]) };
}

export function createGrowthWorld(ctx) {
  const A = (id) => { try { return ctx.api(id); } catch (e) { return null; } };
  const H = (x, z) => { const W = A('world'); const v = W && W.heightAt ? W.heightAt(x, z) : 0; return Number.isFinite(v) ? v : 0; };
  if (!MATS) MATS = makeMaterials();
  const root = new THREE.Group();
  root.name = 'growth';
  let built = null;     // {group, key, statics:[], anim:[], signs, info}
  let addedRoot = false;
  let t = 0;

  function ensureRoot() {
    if (addedRoot) return;
    const R = A('render');
    if (R && R.add) { R.add(root); addedRoot = true; }
  }

  const pads = []; // משטחי הקרקע של הבנייה הנוכחית (shared/pads.js)
  // ---------- עזרי בנייה ----------
  function kit(group) {
    const geo = new Geo(4096), gnd = new Geo(2048), board = new SignBoard();
    const statics = [], anim = [], info = { parts: [] };
    const k = {
      geo, gnd, board, statics, anim, info, group,
      // קיר בין שתי נקודות עולם (הנורמל: ימינה מ-a→b כשמסתכלים מלמעלה — כמו wall של העיר)
      face(a, b, y0, y1, c, par = P0, bays = 1) { wall(geo, a, b, y0, y1, 0, y1 - y0, bays, col(c), par); },
      // תיבה במסגרת מקומית: מרכז (u,v), רוחב לאורך u, עומק לאורך v
      box(fr, u, v, y0, w, d, h, c, par = P0, opts) { const [x, z] = fr.p(u, v); geo.box(x, y0, z, w, d, h, fr.h, typeof c === 'string' ? col(c) : c, par, opts); },
      cyl(fr, u, v, y0, r0, r1, h, seg, c, par = P0) { const [x, z] = fr.p(u, v); geo.cyl(x, y0, z, r0, r1, h, seg, col(c), par); },
      beam(fr, u0, v0, y0, u1, v1, y1, tk, c, par = P0) { const [ax, az] = fr.p(u0, v0), [bx, bz] = fr.p(u1, v1); geo.beam(ax, y0, az, bx, y1, bz, tk, col(c), par); },
      // משטח קרקע שעוטף את השטח (אריחים של 5 מ'), סוג: K.CONCRETE / K.ASPHALT / K.PAVERS
      pad(fr, u0, v0, u1, v1, c, kind = K.CONCRETE, lift = 0.07, step = 5) {
        const nu = Math.max(1, Math.ceil((u1 - u0) / step)), nv = Math.max(1, Math.ceil((v1 - v0) / step));
        const cc = col(c), par = [kind, 0, 3, 0];
        pads.push({ fr, u0, v0, u1, v1, nu, nv, lift });
        const P = (i, j) => { const u = u0 + ((u1 - u0) * i) / nu, v = v0 + ((v1 - v0) * j) / nv; const [x, z] = fr.p(u, v); return [x, H(x, z) + lift, z]; };
        for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
          const a = P(i, j), b = P(i + 1, j), c2 = P(i + 1, j + 1), d = P(i, j + 1);
          upQuad(gnd, a, b, c2, d, cc, par);
        }
      },
      // קו צבוע על הקרקע (סימון)
      line(fr, u0, v0, u1, v1, w, c, lift = 0.1) {
        const L = Math.hypot(u1 - u0, v1 - v0) || 1, nu = (-(v1 - v0) / L) * w / 2, nv = ((u1 - u0) / L) * w / 2;
        const n = Math.max(1, Math.ceil(L / 4));
        for (let i = 0; i < n; i++) {
          const ua = u0 + ((u1 - u0) * i) / n, va = v0 + ((v1 - v0) * i) / n, ub = u0 + ((u1 - u0) * (i + 1)) / n, vb = v0 + ((v1 - v0) * (i + 1)) / n;
          const q = (u, v) => { const [x, z] = fr.p(u, v); return [x, H(x, z) + lift, z]; };
          upQuad(gnd, q(ua - nu, va - nv), q(ua + nu, va + nv), q(ub + nu, vb + nv), q(ub - nu, vb - nv), col(c), [K.MARK, 0, 3, 0]);
        }
      },
      // התנגשות: מלבן מקומי
      solid(fr, id, u0, v0, u1, v1, h, base) {
        const pts = [fr.p(u0, v1), fr.p(u1, v1), fr.p(u1, v0), fr.p(u0, v0)];
        let b = base;
        if (!Number.isFinite(b)) { b = Infinity; for (const p of pts) b = Math.min(b, H(p[0], p[1])); }
        statics.push({ id: 'growth:' + id, pts, h, base: b });
      },
      // שלט (מישור) — במסגרת, פונה ל-+v (או לכיוון אחר: face = 'back' / 'left' / 'right' / זווית)
      sign(fr, u, v, y, w, h, draw, faceAng = 0, em = [0.12, 1.0], px = 512) {
        const cell = board.cell(px, Math.round((px * h) / w), draw, 1024);
        const [x, z] = fr.p(u, v);
        board.add(cell, new THREE.PlaneGeometry(w, h), x, y + h / 2, z, fr.rotY + faceAng, em);
      },
      // שלט שוכב על הרצפה (מספר תא) — פונה למעלה
      floorSign(fr, u, v, y, w, h, draw) {
        const cell = board.cell(256, Math.round((256 * h) / w), draw, 512);
        const [x, z] = fr.p(u, v);
        const g = new THREE.PlaneGeometry(w, h); g.rotateX(-Math.PI / 2);
        board.add(cell, g, x, y, z, fr.rotY + Math.PI, [0.25, 0.5]);
      },
      // גובה הקרקע במסגרת
      hy: (fr, u, v) => { const [x, z] = fr.p(u, v); return H(x, z); },
      // הגובה הגבוה/הנמוך במלבן
      span(fr, u0, v0, u1, v1) { let lo = Infinity, hi = -Infinity; for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1], [(u0 + u1) / 2, (v0 + v1) / 2]]) { const y = k.hy(fr, u, v); lo = Math.min(lo, y); hi = Math.max(hi, y); } return { lo, hi }; },
      // חלק נע: אובייקט three + פונקציית עדכון
      moving(obj, fn) { group.add(obj); anim.push({ obj, fn }); return obj; },
      // כלי צי חונה: כל הכלים של אותו אתר מתמזגים לרשת אחת
      lots: {}, decals: {}, departs: [],
      park(site, fr, u, v, heading, kind, y) {
        const type = fleetModel(ctx, kind), [x, z] = fr.p(u, v), yy = y != null ? y : H(x, z);
        const g = k.lots[site] || (k.lots[site] = new Geo(16384));
        addCar(g, type, paintOf(type), { x, y: yy, z, yaw: -heading, lod: 2, map: carKind, decals: k.decals[site] || (k.decals[site] = { P: [], N: [], UV: [] }) });
        const L = LOGO[type]; // לדגמי turbo_* יש לוגו משלהם
        if (L) for (const side of [1, -1]) {
          const c = Math.cos(-heading), sn = Math.sin(-heading), px = side * L[0];
          if (k.logo == null) k.logo = board.cell(384, 128, signDraw('טורבו', { size: 92, frame: '#F5B700' }), 512);
          board.add(k.logo, new THREE.PlaneGeometry(L[3], L[4]), x + px * c + L[2] * sn, yy + L[1], z - px * sn + L[2] * c, -heading + (side * Math.PI) / 2, [0.2, 0.6]);
        }
        const info = carInfo(type), h = heading - fr.h, al = Math.abs(Math.cos(h)), hw = (al > 0.5 ? info.w : info.len) / 2, hl = (al > 0.5 ? info.len : info.w) / 2;
        k.solid(fr, 'fleet-' + site + '-' + statics.length, u - hw, v - hl, u + hw, v + hl, info.h, yy);
        (parked[site] || (parked[site] = [])).push({ x, z, heading, type });
      },
    };
    const parked = info.fleet = {};
    return k;
  }

  // ---------- טקסט לשלטים ----------
  const signDraw = (text, o = {}) => (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = o.bg || C.navy;
    if (o.round !== false) { rr(g, 4, 4, w - 8, h - 8, Math.min(28, h * 0.18)); g.fill(); } else g.fillRect(0, 0, w, h);
    if (o.frame !== false) { g.strokeStyle = o.frame || C.sky; g.lineWidth = Math.max(4, h * 0.05); rr(g, h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14, Math.min(22, h * 0.14)); g.stroke(); }
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = String(text).split('\n');
    const fs = o.size || Math.min(h * (lines.length > 1 ? 0.36 : 0.62), (w * 1.5) / Math.max(4, Math.max(...lines.map((l) => l.length))));
    lines.forEach((l, i) => {
      g.font = `${i === 0 ? 900 : 700} ${i === 0 ? fs : fs * 0.62}px ${FONT}`;
      if (i === 0 && o.grad !== false) { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#FFF2B8'); gr.addColorStop(1, C.gold); g.fillStyle = gr; } else g.fillStyle = o.fg || '#ffffff';
      const y = lines.length === 1 ? h / 2 + fs * 0.05 : h * (0.38 + i * 0.36);
      g.fillText(l, w / 2, y);
    });
  };
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  const numDraw = (n, label) => (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(242,194,48,.95)'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(242,194,48,.95)';
    g.font = `900 ${h * 0.5}px ${FONT}`; g.fillText(String(n), w / 2, h * 0.38);
    g.font = `700 ${h * 0.16}px ${FONT}`; g.fillText(label, w / 2, h * 0.8);
  };

  // ---------- המוסך הישן: חזית משופצת (שלב ≥ 2) / מוזיאון (שלב ≥ 4) ----------
  const OLD = { a: [1403.2, 2187.4], b: [1425.1, 2185.4] }; // הקיר לרחוב (בניין 0 ב-world.json)
  function oldFrame() {
    const dx = OLD.b[0] - OLD.a[0], dz = OLD.b[1] - OLD.a[1], L = Math.hypot(dx, dz);
    const r = [dx / L, dz / L], f = [r[1], -r[0]];
    return frame(OLD.b[0], OLD.b[1], Math.atan2(f[0], -f[1]));
  }
  function buildRenovated(k, v) {
    const fr = oldFrame();
    const y0 = Math.max(k.hy(fr, 0, 0), k.hy(fr, -22, 0)) + 0.05;
    // פס שלט על הקיר לרחוב, מעל הדלתות: "צוות טורבו · מוסך ושירות" + פס ניאון כחול
    const museum = v.stage >= 4;
    k.sign(fr, -11, 0.32, y0 + 5.15, 13, 1.25, signDraw(museum ? 'הסדנה של זאב\nמוזיאון טורבו · מאז 1972' : 'צוות טורבו · מוסך ושירות', museum ? { bg: '#3a2414', frame: '#d9a55a', fg: '#f3e2bf' } : {}), 0, [0.15, 1.1], 1024);
    k.box(fr, -11, 0.22, y0 + 4.95, 14, 0.12, 0.12, museum ? '#d9a55a' : C.sky, G);
    k.box(fr, -11, 0.22, y0 + 6.55, 14, 0.12, 0.12, museum ? '#d9a55a' : C.sky, G);
    // מנורות הצפה מעל הדלתות
    for (const u of [-16, -6]) { k.box(fr, u, 0.5, y0 + 4.75, 1.1, 0.6, 0.18, C.dark); k.box(fr, u, 0.62, y0 + 4.68, 0.9, 0.36, 0.06, '#fff4cf', [K.LAMP, 0, 3, 0]); }
    k.info.parts.push(museum ? 'museum' : 'renovated');
    if (museum) {
      // לוחית עץ על עמוד ליד הדלת + ספסל + שתי משאבות דלק ישנות
      const yy = k.hy(fr, -1.6, 1.4);
      k.box(fr, -1.6, 1.4, yy, 0.12, 0.12, 1.6, '#4a3020');
      k.sign(fr, -1.6, 1.48, yy + 1.5, 1.6, 0.8, signDraw('הסדנה של זאב\nכאן נולד צוות טורבו', { bg: '#5a3a22', frame: '#d9a55a', fg: '#f3e2bf' }), 0, [0.2, 0.7], 512);
      for (const u of [-20.6, -19.3]) { const y = k.hy(fr, u, 1.0); k.box(fr, u, 1.0, y, 0.55, 0.42, 1.55, u < -20 ? '#c8312b' : '#2f6fb0'); k.box(fr, u, 1.0, y + 1.55, 0.5, 0.36, 0.22, '#f1f1ee', G); }
    }
  }

  // ---------- שלב 2: האולם הפתוח עם 3 התאים (GHALL) ----------
  function buildAnnex(k, v) {
    const fr = oldFrame();
    const U0 = 2.6, U1 = 17.6, V0 = -18.4, V1 = -0.6, VB = -11.2; // התאים: V1..VB · החדרים: VB..V0
    const { hi } = k.span(fr, U0, V0, U1, V1);
    const y0 = hi + 0.06;
    const museum = v.stage >= 4;
    k.pad(fr, U0 - 0.4, V0, U1 + 0.4, V1 + 1.2, '#9a9e9f', K.CONCRETE, 0.08, 3);
    // הרצפה בתאים — בטון מוחלק, פסי התאים והמספרים
    const BAYS = [['1', 'תיקון ושדרוגים'], ['2', 'שירות'], ['3', 'קבלת רכב גרור']];
    const bw = (U1 - U0) / 3;
    for (let i = 0; i <= 3; i++) k.line(fr, U0 + bw * i, VB, U0 + bw * i, V1, 0.14, '#f2c230', 0.12);
    BAYS.forEach((b, i) => k.floorSign(fr, U0 + bw * (i + 0.5), V1 - 1.6, y0 + 0.07, 3.2, 1.6, numDraw(museum && i === 0 ? '★' : b[0], museum && i === 0 ? 'הטנדר של סבא' : b[1])));
    // תעלת ניקוז לאורך החזית
    k.box(fr, (U0 + U1) / 2, V1 - 0.15, y0 - 0.02, U1 - U0 - 0.6, 0.3, 0.06, '#4a4f55');
    // שלושת החדרים מאחור: קירות, דלתות גלילה ושלטים
    const ROOMS = [['מחסן חלקים', '#c9a24a'], ['תא צבע', '#3f8f5a'], ['חישוקים וצמיגים', '#9aa4ad']];
    const RH = 4.4, base = k.span(fr, U0, V0, U1, VB).lo - 0.6;
    const wallC = '#ece8df';
    const pa = fr.p(U0, VB), pb = fr.p(U1, VB), pc = fr.p(U1, V0), pd = fr.p(U0, V0);
    k.face(pa, pb, base, y0 + RH, wallC, [K.PLAIN, 0, 3, 0]);   // הקיר הקדמי של החדרים (פונה אל התאים)
    k.face(pb, pc, base, y0 + RH, wallC); k.face(pc, pd, base, y0 + RH, wallC); k.face(pd, pa, base, y0 + RH, wallC);
    flatPoly(k.geo, [pa, pb, pc, pd], y0 + RH, col('#b9b4aa'), [K.ROOF, 7, 3, 0]);
    ROOMS.forEach((r, i) => {
      const u = U0 + bw * (i + 0.5);
      k.box(fr, u, VB + 0.08, y0, 3.0, 0.1, 2.9, '#aeb4ba', [K.LOUVER, 0, 3, 0]);
      k.box(fr, u - 1.55, VB + 0.1, y0, 0.12, 0.14, 3.0, r[1]); k.box(fr, u + 1.55, VB + 0.1, y0, 0.12, 0.14, 3.0, r[1]);
      k.sign(fr, u, VB + 0.14, y0 + 3.15, 3.6, 0.62, signDraw(r[0], { bg: '#151516', frame: r[1], grad: false, size: 46 }), 0, [0.15, 0.8], 512);
    });
    // ארובות תא הצבע על הגג
    for (const du of [-1.2, 1.2]) k.cyl(fr, U0 + bw * 1.5 + du, (VB + V0) / 2, y0 + RH, 0.32, 0.32, 1.7, 10, '#9aa1a6');
    k.solid(fr, 'annex-rooms', U0, V0, U1, VB, RH + 1, base);
    // הגג השקוף מעל התאים: מסגרת פלדה, עמודים בפינות הקדמיות, לוחות זכוכית (שקופים למחצה — חומר נפרד)
    const RY = y0 + 4.6;
    for (const u of [U0 + 0.2, U1 - 0.2]) { k.box(fr, u, V1 - 0.2, y0 - 0.5, 0.26, 0.26, 4.6 + 0.5, C.steel); k.solid(fr, 'annex-post' + u, u - 0.15, V1 - 0.35, u + 0.15, V1 - 0.05, 4.6, y0 - 0.5); }
    k.box(fr, (U0 + U1) / 2, V1 - 0.2, RY, U1 - U0, 0.3, 0.32, C.steel);
    for (let i = 0; i <= 3; i++) k.box(fr, U0 + bw * i + (i === 0 ? 0.15 : i === 3 ? -0.15 : 0), (V1 + VB) / 2, RY, 0.18, V1 - VB, 0.26, C.steel);
    k.sign(fr, (U0 + U1) / 2, V1 - 0.02, RY - 0.05, 9, 0.9, signDraw(museum ? 'הסדנה של זאב' : 'המוסך של טורבו', museum ? { bg: '#3a2414', frame: '#d9a55a', fg: '#f3e2bf' } : {}), 0, [0.15, 1.1], 1024);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(U1 - U0, 0.04, V1 - VB), glassMat());
    const [gx, gz] = fr.p((U0 + U1) / 2, (V1 + VB) / 2);
    glass.position.set(gx, RY + 0.3, gz); glass.rotation.y = fr.rotY; glass.renderOrder = 2; glass.userData.shadow = false;
    k.group.add(glass);
    // פסי תאורה מתחת לגג
    for (let i = 0; i < 3; i++) k.box(fr, U0 + bw * (i + 0.5), (V1 + VB) / 2, RY - 0.12, 0.25, 6.5, 0.06, '#fff8e6', G);
    // ביתן הקבלה בתוך המוסך הישן: דלת זכוכית ושלט "קבלה וקופה" על הקיר לרחוב
    const fr0 = oldFrame();
    k.box(fr0, -2.4, 0.08, y0 - 0.05, 1.6, 0.1, 2.4, '#8fb3c6', [K.GLASS, 0, 3, 0]);
    k.sign(fr0, -2.4, 0.16, y0 + 2.55, 2.4, 0.5, signDraw('קבלה וקופה', { grad: false, size: 40 }), 0, [0.2, 0.9], 512);
    // התאים: תא 1 — מתקן הרמה עם רכב מורם (או הטנדר של סבא במוזיאון); תא 2 — רכב על הרצפה עם מכסה מנוע פתוח; תא 3 — ריק (גרירה)
    const u1 = U0 + bw * 0.5, u2 = U0 + bw * 1.5, vv = (V1 + VB) / 2;
    if (museum) {
      const van = new THREE.Mesh(carGeo('#2f6fb0', { kind: 'pickup', old: true }), MATS.facade);
      placeIn(van, fr, u1, vv, y0, Math.PI); k.group.add(van);
      // חבל תצוגה סביב הטנדר
      for (const [du, dv] of [[-2.2, -3.2], [2.2, -3.2], [-2.2, 3.2], [2.2, 3.2]]) k.cyl(fr, u1 + du * 0.95, vv + dv * 0.95, y0, 0.05, 0.05, 0.95, 6, '#d9a55a');
      k.box(fr, u1, vv + 3.05, y0 + 0.8, 4.2, 0.05, 0.05, '#8a1c1c'); k.box(fr, u1, vv - 3.05, y0 + 0.8, 4.2, 0.05, 0.05, '#8a1c1c');
      addMechanics(k, fr, [[u2 - 1.6, vv + 0.4, 0.4, '#3f5a78']], y0);
    } else {
      addLift(k, fr, u1, vv, y0, '#c8312b', 1.6);
      const car = new THREE.Mesh(carGeo('#2f7fd1', { hood: true }), MATS.facade);
      placeIn(car, fr, u2, vv, y0, Math.PI); k.group.add(car);
      addMechanics(k, fr, [[u1 + 1.5, vv - 0.6, -1.2, '#2d5f8a'], [u2, vv + 2.6, Math.PI, '#2d5f8a']], y0);
    }
    // קיר כלים על הקיר האחורי של התא (לוח מחורר + כלים)
    k.box(fr, u2, VB + 0.25, y0 + 0.9, 3.4, 0.08, 1.8, '#5d6a75');
    for (let i = 0; i < 9; i++) k.box(fr, u2 - 1.4 + i * 0.35, VB + 0.32, y0 + 1.2 + (i % 3) * 0.45, 0.08, 0.06, 0.32, i % 2 ? '#c8312b' : '#d0d4d8');
    // r4-gfx-inside2: הצי של טורבו — טנדר עם הלוגו עומד בתא 3, עם החזית לרחוב
    if (!museum) k.park('annex', fr, U0 + bw * 2.5 - 0.2, vv + 0.6, wrap(fr.h), 'pickup', y0);
    // ערימות צמיגים בתא 3
    for (let i = 0; i < 4; i++) k.cyl(fr, U1 - 0.9, VB + 0.9, y0 + i * 0.26, 0.36, 0.36, 0.24, 12, '#1d1f22');
    k.info.parts.push('annex');
    k.info.bays = (k.info.bays || 0) + 3;
  }

  // ---------- מתקן הרמה (2 עמודים, זרועות ופלטפורמה נעה) ----------
  function addLift(k, fr, u, v, y0, carColor, H0 = 1.6) {
    for (const s of [-1, 1]) { k.box(fr, u + s * 1.45, v, y0, 0.32, 0.5, 3.6, '#d9b52c'); k.box(fr, u + s * 1.45, v, y0 + 3.6, 0.42, 0.6, 0.12, '#3a3f44'); }
    const moving = new THREE.Group();
    const arms = new THREE.Mesh(liftGeo(), MATS.facade);
    const car = new THREE.Mesh(carGeo(carColor, {}), MATS.facade);
    car.position.y = 0.16;
    moving.add(arms, car);
    placeIn(moving, fr, u, v, y0, Math.PI);
    const baseY = moving.position.y;
    k.moving(moving, (T) => { const c = (T % 28) / 28; const up = c < 0.12 ? c / 0.12 : c < 0.8 ? 1 : c < 0.92 ? 1 - (c - 0.8) / 0.12 : 0; moving.position.y = baseY + up * H0; });
    k.info.parts.push('lift');
  }
  function placeIn(obj, fr, u, v, y, ang) { const [x, z] = fr.p(u, v); obj.position.set(x, y, z); obj.rotation.y = fr.rotY + ang; }
  // ---------- מכונאים (סרבל כחול־טורבו) שעובדים ----------
  function addMechanics(k, fr, list, y0) {
    for (const [u, v, ang, c] of list) {
      const m = mechanic(MATS.facade, c);
      const [x, z] = fr.p(u, v);
      m.group.position.set(x, H(x, z) > y0 ? H(x, z) : y0, z);
      m.group.rotation.y = fr.rotY + ang;
      k.moving(m.group, (T) => m.update(T));
    }
    k.info.parts.push('crew' + list.length);
  }
  function glassMat() {
    if (!MATS.glass) MATS.glass = new THREE.MeshStandardMaterial({ color: 0xbfe6f7, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.32, depthWrite: false });
    return MATS.glass;
  }

  // ---------- שלב 3: הסניף — תחנת החילוץ ----------
  function buildBranch(k, v) {
    const b = v.branch, fr = frame(b.x, b.z, b.heading);
    const hu = b.w / 2, hv = b.d / 2;
    k.pad(fr, -hu, -hv, hu, hv, '#45494e', K.ASPHALT, 0.06);
    k.pad(fr, -hu + 1, -1, hu - 1, hv, '#9a9e9f', K.CONCRETE, 0.08);
    // הבניין: 34×24 מ', גובה 8.5 — 4 תאים בחזית (דלתות פתוחות) + חדר כוננות בצד (גדול מהמוסך המורחב: 816 מ"ר מול 800)
    const hall = serviceHall(k, fr, {
      id: 'branch', U0: -17, U1: 11, V0: -25, V1: -1, HH: 8.5, DH: 5.2, title: 'טורבו — תחנת חילוץ', wall: '#eef3f6',
      bays: [{ no: 1, name: 'גרר', kind: 'lift', color: '#f5b700' }, { no: 2, name: 'אמבולנס', kind: 'car', color: '#f1f1ee' }, { no: 3, name: 'שירות דרכים', kind: 'lift', color: '#2f7fd1' }, { no: 4, name: 'קבלת רכב גרור', kind: 'empty' }],
      crew: [[0, 1.5, -3, -1.2], [1, -1.4, 0.5, 0.8], [2, 1.5, -4, -1.3]],
    });
    const y0 = hall.y0, yb = hall.yb;
    // חדר הכוננות: u 11..17 — חלון גדול, מפת העיר על הקיר ומכשירי קשר
    const U0 = 11, U1 = 17, V0 = -25, V1 = -1, HH = 8.5;
    const c1 = fr.p(U0, V1), c2 = fr.p(U1, V1), c3 = fr.p(U1, V0), c4 = fr.p(U0, V0);
    k.face(c1, c2, yb, y0 + HH, '#eef3f6'); k.face(c2, c3, yb, y0 + HH, '#eef3f6', [K.RIBBON, 31, 3.4, 0], 6); k.face(c3, c4, yb, y0 + HH, '#eef3f6');
    flatPoly(k.geo, [c1, c2, c3, c4], y0 + HH, col('#c9c3b8'), [K.ROOF, 33, 3, 0]);
    k.box(fr, 14, V1 + 0.06, y0 + 0.9, 4.6, 0.08, 2.4, '#8fb3c6', [K.GLASS, 0, 3, 0]);
    k.box(fr, 14, V1 + 0.06, y0 + 4.4, 4.6, 0.08, 2.4, '#8fb3c6', [K.GLASS, 0, 3, 0]);
    k.sign(fr, 14, V1 + 0.14, y0 + 3.4, 4.4, 0.6, signDraw('חדר כוננות', { grad: false, size: 44 }), 0, [0.15, 0.8], 512);
    k.solid(fr, 'branch-room', U0, V0, U1, V1, HH, yb);
    // חניית הגרר והאמבולנס (קווים) + עמוד שלט ליד הרחוב
    for (let i = 0; i < 4; i++) k.line(fr, 3 + i * 4.6, 6, 3 + i * 4.6, 16, 0.15, '#f4f1ea');
    const py = k.hy(fr, -14, 21);
    k.box(fr, -14, 21, py, 0.5, 0.5, 6.2, C.steel); k.solid(fr, 'branch-pylon', -14.3, 20.7, -13.7, 21.3, 6.2, py);
    k.sign(fr, -14, 21.28, py + 4.4, 3.4, 1.6, signDraw('טורבו\nחילוץ · גרירה · 24/7'), 0, [0.2, 1.1], 512);
    k.sign(fr, -14, 20.72, py + 4.4, 3.4, 1.6, signDraw('טורבו\nחילוץ · גרירה · 24/7'), Math.PI, [0.2, 1.1], 512);
    k.info.parts.push('branch');
    k.info.bays = (k.info.bays || 0) + 4;
    // r4-gfx-inside2: הצי של טורבו — 3 חונים ורביעי שיוצא לעבודות
    k.info.parkBranch = [[0.7, 11, 'pickup'], [5.3, 11, 'ambulance'], [9.9, 11, 'tow']].map(([u, vv, kind]) => { k.park('branch', fr, u, vv, wrap(fr.h), kind); const [x, z] = fr.p(u, vv); return { x, z, heading: wrap(fr.h) }; });
    for (const u of [-1.6, 16.8]) k.line(fr, u, 6, u, 16, 0.15, '#f4f1ea');
    k.departs.push({ site: 'branch', fr, u: 14.5, v: 11, kind: 'tow', via: [[14.5, hv - 6], [14.5, hv + 2]] });
  }

  // ---------- אולם שירות: תאים עם דלתות פתוחות בחזית (V1), רצפה ממוספרת, מתקנים, רכבים, תא צבע, מכונאים, מדפים וקיר כלים ----------
  // opt: {id, U0,U1,V0,V1, HH, DH, title, wall, bays:[{no, name, kind:'lift'|'car'|'paint'|'empty', color, hood}], crew:[[bay, du, dv, ang]]}
  function serviceHall(k, fr, o) {
    const { U0, U1, V0, V1, HH } = o, DH = o.DH || 5.6;
    const s = k.span(fr, U0, V0, U1, V1), y0 = s.hi + 0.07, yb = s.lo - 0.6;
    const wc = o.wall || '#eef1f3', wc2 = '#d9dde0';
    const nb = o.bays.length, bw = (U1 - U0) / nb, DW = Math.min(8.2, bw - 1.4);
    const c1 = fr.p(U0, V1), c2 = fr.p(U1, V1), c3 = fr.p(U1, V0), c4 = fr.p(U0, V0);
    k.face(c2, c3, yb, y0 + HH, wc, [K.RIBBON, 51, 4.5, 0], 6); k.face(c3, c4, yb, y0 + HH, wc, P0, 1); k.face(c4, c1, yb, y0 + HH, wc, [K.RIBBON, 52, 4.5, 0], 6);
    k.box(fr, (U0 + U1) / 2, V0 + 0.2, y0 + HH - 2.7, U1 - U0 - 1, 0.1, 1.6, '#8fb3c6', [K.GLASS, 0, 3, 0]);
    const vv = (V0 + V1) / 2 + 1.5;
    o.bays.forEach((b, i) => {
      const um = U0 + bw * (i + 0.5), pierA = U0 + bw * i, pierB = um - DW / 2;
      k.face(fr.p(pierA, V1), fr.p(pierB, V1), yb, y0 + HH, wc);
      k.face(fr.p(um + DW / 2, V1), fr.p(U0 + bw * (i + 1), V1), yb, y0 + HH, wc);
      k.face(fr.p(pierB, V1), fr.p(um + DW / 2, V1), y0 + DH, y0 + HH, wc);
      k.box(fr, um, V1 + 0.05, y0 + DH - 0.05, DW + 0.4, 0.2, 0.25, b.kind === 'paint' ? '#3f8f5a' : C.gold, G); // מסגרת זוהרת מעל כל דלת
      k.box(fr, um, V1 - 0.15, y0 + DH, DW, 0.35, 0.5, '#aeb4ba', [K.LOUVER, 0, 3, 0]);                               // הדלת מגוללת למעלה
      if (b.no != null) k.sign(fr, um, V1 + 0.18, y0 + DH + 0.3, 1.3, 0.9, signDraw(String(b.no), { size: 70 }), 0, [0.2, 1.0], 256);
      else k.sign(fr, um, V1 + 0.18, y0 + DH + 0.3, 3.2, 0.9, signDraw(b.name, { size: 48, grad: false }), 0, [0.2, 1.0], 512);
      k.solid(fr, o.id + '-pier' + i, pierA, V1 - 0.4, pierB, V1, HH, yb);
      k.solid(fr, o.id + '-pierb' + i, um + DW / 2, V1 - 0.4, U0 + bw * (i + 1), V1, HH, yb);
      if (i > 0) k.line(fr, pierA, V0 + 6, pierA, V1 - 0.3, 0.16, '#f2c230', 0.12);
      if (b.no != null) k.floorSign(fr, um, V1 - 2.2, y0 + 0.07, Math.min(3.4, bw - 1), 1.7, numDraw(b.no, b.name));
      if (b.kind === 'lift') addLift(k, fr, um, vv, y0, b.color || '#c8312b', 1.7);
      else if (b.kind === 'car') { const car = new THREE.Mesh(carGeo(b.color || '#2f7fd1', { hood: !!b.hood }), MATS.facade); placeIn(car, fr, um, vv, y0, Math.PI); k.group.add(car); }
      else if (b.kind === 'paint') {
        // תא הצבע: תא סגור עם דלתות זכוכית ותאורה ירוקה, ארובות על הגג
        k.box(fr, um, vv, y0, DW - 0.4, 11, 4.8, '#e9eef1', P0);
        k.box(fr, um, vv + 5.52, y0 + 0.2, DW - 1.2, 0.06, 4.0, '#9fd3ea', [K.GLASS, 0, 3, 0]);
        k.box(fr, um, vv + 5.5, y0 + 4.4, DW - 1.2, 0.1, 0.25, '#7fe0a0', G);
        for (const du of [-1.4, 1.4]) k.cyl(fr, um + du, vv, y0 + HH, 0.35, 0.35, 2, 10, '#9aa1a6');
        k.solid(fr, o.id + '-paint', um - (DW - 0.4) / 2, vv - 5.5, um + (DW - 0.4) / 2, vv + 5.5, 4.8, yb);
      }
    });
    const crew = (o.crew || []).map(([bi, du, dv, ang]) => [U0 + bw * (bi + 0.5) + du, vv + dv, ang, '#2d5f8a']);
    if (crew.length) addMechanics(k, fr, crew, y0);
    // פנים: רצפת בטון, קירות פנימיים, מדפי חלקים לאורך הקיר האחורי, פסי אור בתקרה
    k.box(fr, (U0 + U1) / 2, (V0 + V1) / 2, y0 - 0.02, U1 - U0 - 0.6, V1 - V0 - 0.6, 0.05, '#8f979c');
    k.face(fr.p(U0 + 0.3, V0 + 0.3), fr.p(U1 - 0.3, V0 + 0.3), y0, y0 + HH - 0.3, '#cfd4d8');
    k.face(fr.p(U0 + 0.3, V1 - 0.3), fr.p(U0 + 0.3, V0 + 0.3), y0, y0 + HH - 0.3, wc2); k.face(fr.p(U1 - 0.3, V0 + 0.3), fr.p(U1 - 0.3, V1 - 0.3), y0, y0 + HH - 0.3, wc2);
    k.face(fr.p(U1 - 0.3, V1 - 0.3), fr.p(U0 + 0.3, V1 - 0.3), y0 + DH, y0 + HH - 0.3, wc2);
    for (let u = U0 + 2.5; u < U1 - 2.5; u += 4) { k.box(fr, u, V0 + 1.0, y0, 3.4, 1.0, 2.6, '#3b5e7d', [K.LOUVER, 0, 3, 0]); k.box(fr, u, V0 + 1.0, y0 + 2.6, 3.4, 1.0, 0.04, '#e0a020'); }
    for (let i = 0; i < nb; i++) k.box(fr, U0 + bw * (i + 0.5), (V0 + V1) / 2, y0 + HH - 0.5, 0.35, V1 - V0 - 4, 0.08, '#fff8e6', G);
    flatPoly(k.geo, [c1, c2, c3, c4], y0 + HH, col('#bdb8ae'), [K.ROOF, 53, 3, 0]);
    k.box(fr, (U0 + U1) / 2, V1 + 0.12, y0 + HH - 1.9, U1 - U0, 0.14, 0.25, C.sky, G);
    if (o.title) k.sign(fr, (U0 + U1) / 2, V1 + 0.25, y0 + HH - 1.6, Math.min(26, (U1 - U0) * 0.6), Math.min(2.6, (U1 - U0) * 0.06), signDraw(o.title), 0, [0.15, 1.1], 1024);
    k.solid(fr, o.id + '-back', U0, V0, U1, V0 + 0.5, HH, yb); k.solid(fr, o.id + '-l', U0, V0, U0 + 0.5, V1, HH, yb); k.solid(fr, o.id + '-r', U1 - 0.5, V0, U1, V1, HH, yb);
    k.solid(fr, o.id + '-shelves', U0, V0, U1, V0 + 1.6, 3, yb);
    k.info.bays = (k.info.bays || 0) + o.bays.filter((b) => b.no != null).length;
    return { y0, yb };
  }

  // ---------- אתר בנייה ----------
  function buildSite(k, fr, u0, v0, u1, v1, prog, opts = {}) {
    const y = (u, v) => k.hy(fr, u, v);
    k.pad(fr, u0, v0, u1, v1, '#7d6a52', K.DIRT, 0.05, 6);
    // גדר אתר: לוחות עם פס טורבו, פתח בחזית
    const gate = opts.gate || [-6, 6];
    const panel = (ua, va, ub, vb) => {
      const L = Math.hypot(ub - ua, vb - va), n = Math.max(1, Math.round(L / 3));
      for (let i = 0; i < n; i++) {
        const um = ua + ((ub - ua) * (i + 0.5)) / n, vm = va + ((vb - va) * (i + 0.5)) / n;
        if (Math.abs(vm - v1) < 0.5 && um > gate[0] && um < gate[1]) continue;
        const ang = Math.atan2(vb - va, ub - ua);
        const [x, z] = fr.p(um, vm), yy = H(x, z);
        k.geo.box(x, yy, z, L / n - 0.1, 0.06, 2.1, fr.h - ang, col(i % 2 ? '#e8e4da' : '#dcd7cc'), P0);
        k.geo.box(x, yy + 1.2, z, L / n - 0.1, 0.08, 0.35, fr.h - ang, col(C.gold), P0);
      }
    };
    panel(u0, v1, u1, v1); panel(u1, v1, u1, v0); panel(u1, v0, u0, v0); panel(u0, v0, u0, v1);
    k.sign(fr, gate[0] - 4.5, v1 + 0.1, y(gate[0] - 4.5, v1) + 0.4, 6, 1.6, signDraw(opts.title || 'בקרוב: המתחם החדש\nשל צוות טורבו'), 0, [0.15, 0.9], 1024);
    // יסודות ועמודים שעולים עם ההתקדמות
    const fu0 = opts.fu0 != null ? opts.fu0 : u0 + 8, fu1 = opts.fu1 != null ? opts.fu1 : u1 - 8, fv0 = opts.fv0 != null ? opts.fv0 : v0 + 6, fv1 = opts.fv1 != null ? opts.fv1 : v0 + 34;
    const fy = Math.max(y(fu0, fv0), y(fu1, fv1)) + 0.1;
    k.box(fr, (fu0 + fu1) / 2, (fv0 + fv1) / 2, fy - 0.5, fu1 - fu0, fv1 - fv0, 0.55, '#b9b8b2');
    const colH = 1 + prog * (opts.colH || 8);
    for (let u = fu0 + 1; u <= fu1 - 1; u += 8) for (const vv of [fv0 + 1, fv1 - 1]) { k.box(fr, u, vv, fy, 0.5, 0.5, colH, '#c9c7c0'); k.box(fr, u, vv, fy + colH, 0.05, 0.05, 1.2, '#7a4a30'); }
    if (prog > 0.5) k.box(fr, (fu0 + fu1) / 2, fv1 - 1, fy + colH - 0.4, fu1 - fu0 - 1, 0.6, 0.4, '#c9c7c0');
    // קרוואן האתר, ערימות חומר, מערבל בטון
    k.box(fr, u1 - 6, v1 - 4, y(u1 - 6, v1 - 4), 6, 2.4, 2.6, '#e9e3d0', [K.RIBBON, 41, 2.6, 0], { bays: 2 });
    k.box(fr, u0 + 6, v1 - 6, y(u0 + 6, v1 - 6), 4, 3, 0.8, '#8a8172'); k.box(fr, u0 + 6, v1 - 10, y(u0 + 6, v1 - 10), 3, 1.2, 1.1, '#6d5a3f');
    k.cyl(fr, u0 + 12, v1 - 6, y(u0 + 12, v1 - 6) + 1.2, 0.9, 0.6, 1.6, 10, C.gold);
    // עגורן מגדל: תורן סריג + זרוע מסתובבת
    if (opts.crane !== false) {
      const cu = opts.cu != null ? opts.cu : u0 + 4, cv = opts.cv != null ? opts.cv : v0 + 4, cy = y(cu, cv), CH = opts.craneH || 34;
      for (let i = 0; i < CH; i += 2.5) { k.box(fr, cu, cv, cy + i, 1.6, 1.6, 0.12, '#e0a020'); for (const [a, b] of [[-0.75, -0.75], [0.75, -0.75], [0.75, 0.75], [-0.75, 0.75]]) k.box(fr, cu + a, cv + b, cy + i, 0.14, 0.14, 2.5, '#e0a020'); }
      const jib = new THREE.Group();
      const jg = new Geo(512);
      jg.box(0, 0, 9, 1.1, 30, 1.1, 0, col('#e0a020'), P0);
      jg.box(0, 0, -6, 1.2, 8, 1.4, 0, col('#e0a020'), P0);
      jg.box(0, -0.3, -9, 2.2, 2.4, 1.6, 0, col('#8a8f94'), P0);  // משקל נגד
      jg.box(0, 1.1, 0, 0.6, 0.6, 4, 0, col('#e0a020'), P0);
      jg.box(0, -2.4, 0.6, 1.8, 1.6, 2.2, 0, col('#f1f1ee'), [K.RIBBON, 3, 2.2, 0]); // תא המפעיל
      jg.beam(0, -0.1, 20, 0, -12, 20, 0.05, col('#222'), P0);
      jg.box(0, -12.5, 20, 0.8, 0.8, 0.5, 0, col('#c8312b'), P0);
      const jm = new THREE.Mesh(jg.build(), MATS.facade);
      jib.add(jm);
      const [x, z] = fr.p(cu, cv);
      jib.position.set(x, cy + CH, z);
      k.moving(jib, (T) => { jib.rotation.y = fr.rotY + Math.sin(T * 0.07) * 1.4 + 0.6; });
      k.solid(fr, 'crane', cu - 0.9, cv - 0.9, cu + 0.9, cv + 0.9, CH, cy);
    }
    k.info.parts.push('site');
  }

  // ---------- שלב 4–5: המתחם והמטה ----------
  function buildCompound(k, v) {
    const L = v.lot, fr = frame(L.x, L.z, L.heading || 0);
    const hu = L.w / 2, hv = L.d / 2;
    const hq = v.stage >= 5;
    const hqBuild = v.build && v.build.stage === 5;
    k.pad(fr, -hu, -hv, hu, hv, '#3e4247', K.ASPHALT, 0.06, 7);
    k.pad(fr, -66, -14, 10, 10, '#9a9e9f', K.CONCRETE, 0.085, 5); // הרחבה מול האולם
    // גדר היקפית נמוכה עם שער בחזית
    fence(k, fr, hu, hv, [-13, 13]);
    // ---- האולם הראשי: 8 תאים + תא צבע (9 פתחים), דלתות פתוחות ----
    const NAMES = ['תיקון ושדרוגים', 'שירות', 'קבלת רכב גרור', 'צמיגים וחישוקים', 'מנוע וגיר', 'חשמל רכב', 'פחחות', 'בדיקת רישוי'];
    const hall = serviceHall(k, fr, {
      id: 'hall', U0: -66, U1: 10, V0: -42, V1: -14, HH: 9.5, DH: 5.8, title: 'צוות טורבו · המוסך',
      bays: NAMES.map((n, i) => ({ no: i + 1, name: n, kind: i % 2 === 0 ? 'lift' : 'car', color: ['#c8312b', '#2f7fd1', '#f1f1ee', '#f5b700', '#15181c', '#1f8a70', '#e06a1a', '#6e1f2b'][i], hood: i === 1 || i === 5 })).concat([{ no: null, name: 'תא צבע', kind: 'paint' }]),
      crew: [[0, 1.6, -4, -1.3], [1, 0, 0.5, Math.PI], [2, -1.6, -5, 1.2], [5, 1.8, -2, -1.6], [6, -1.4, 0.5, 0.4]],
    });
    const y0 = hall.y0;
    // ---- המשרד והקבלה (שלב 4) / המגדל (שלב 5) ----
    if (hq || hqBuild) buildTower(k, fr, hq ? 1 : v.build.t, !hq);
    else buildOffice(k, fr);
    // ---- חניית הצי ----
    for (let i = 0; i <= 8; i++) k.line(fr, 16 + i * 5.5, -12, 16 + i * 5.5, -4, 0.15, '#f4f1ea');
    for (let i = 0; i <= 8; i++) k.line(fr, 16 + i * 5.5, 6, 16 + i * 5.5, 14, 0.15, '#f4f1ea');
    // r4-gfx-inside2: הצי של טורבו — שורה מלאה (8), ובמטה עוד 5 בשורה הקדמית; מקום 0 בשורה הקדמית — הכלי שיוצא
    k.info.parkCompound = [];
    const slot = (u, v, heading, kind) => { k.park('compound', fr, u, v, heading, kind); const [x, z] = fr.p(u, v); k.info.parkCompound.push({ x, z, heading }); };
    ['truck', 'tow', 'truck', 'van', 'truck', 'ambulance', 'tow', 'pickup'].forEach((kind, i) => slot(18.75 + i * 5.5, -8, wrap(fr.h + Math.PI), kind));
    if (hq) ['truck', 'bus', 'truck', 'van', 'tow'].forEach((kind, i) => slot(24.25 + i * 5.5, 10, wrap(fr.h), kind));
    k.info.fleetParked = k.info.parkCompound.length;
    k.departs.push({ site: 'compound', fr, u: 18.75, v: 10, kind: hq ? 'truck' : 'tow', via: [[18.75, 16], [8, 27], [7, hv - 6], [7, hv + 2]] });
    // נתיב היציאה הפנוי (5 מ' לפחות) מחניית הצי אל הכביש — למשימות הסיפור (שיירה של 8 כלים)
    { const via = [[36, 1], [12, 1], [7, 6], [7, hv - 6], [7, hv + 2]].map(([u, v]) => { const [x, z] = fr.p(u, v); return { x, z }; }); k.info.exitPath = via.concat(roadOut(via[via.length - 1], fr).map((p) => ({ x: p.x, z: p.z }))); }
    // ---- עמוד השלט בשער ----
    const py = k.hy(fr, 18, hv - 2);
    k.box(fr, 18, hv - 2, py, 1.2, 1.2, 14, C.navy); k.solid(fr, 'pylon', 17.3, hv - 2.7, 18.7, hv - 1.3, 14, py);
    k.sign(fr, 18, hv - 1.35, py + 8.2, 4.6, 5.4, signDraw('טורבו\nצוות טורבו', { size: 150 }), 0, [0.25, 1.2], 512);
    k.sign(fr, 18, hv - 2.65, py + 8.2, 4.6, 5.4, signDraw('טורבו\nצוות טורבו', { size: 150 }), Math.PI, [0.25, 1.2], 512);
    k.box(fr, 18, hv - 2, py + 14, 1.4, 1.4, 0.3, C.gold, G);
    if (hq) {
      buildShowroom(k, fr); buildBillboard(k, fr, hu, hv);
      // אולם השירות המהיר (שלב 5): 5 תאים נוספים (9–13) בצד הצפון־מזרחי, הדלתות פונות אל חניית הצי
      const c = fr.p(45, 32.5), fr2 = frame(c[0], c[1], fr.h + Math.PI);
      k.pad(fr2, -21, 10.5, 21, 18, '#9a9e9f', K.CONCRETE, 0.085, 5);
      serviceHall(k, fr2, { id: 'hall2', U0: -21, U1: 21, V0: -10, V1: 10.5, HH: 9.5, DH: 5.8, title: 'שירות מהיר',
        bays: ['טיפול מהיר', 'צמיגים', 'שמשות', 'מיזוג', 'שטיפה'].map((n, i) => ({ no: 9 + i, name: n, kind: i % 2 ? 'car' : 'lift', color: ['#f5b700', '#2f7fd1', '#15181c', '#f1f1ee', '#1f8a70'][i] })),
        crew: [[0, 1.5, -3, -1.2], [2, -1.5, -3, 1.2], [3, 0, 0.5, Math.PI]] });
    }
    k.info.parts.push(hq ? 'hq' : 'compound');
    k.info.hallFloor = y0;
  }
  function fence(k, fr, hu, hv, gate) {
    const seg = (ua, va, ub, vb) => {
      const L = Math.hypot(ub - ua, vb - va), n = Math.max(1, Math.round(L / 4));
      for (let i = 0; i < n; i++) {
        const um = ua + ((ub - ua) * (i + 0.5)) / n, vm = va + ((vb - va) * (i + 0.5)) / n;
        if (Math.abs(vm - hv) < 0.5 && um > gate[0] && um < gate[1]) continue;
        const ang = Math.atan2(vb - va, ub - ua);
        const [x, z] = fr.p(um, vm), yy = H(x, z);
        k.geo.box(x, yy, z, L / n, 0.06, 0.25, fr.h - ang, col('#5a6068'), P0);
        k.geo.box(x, yy + 1.15, z, L / n, 0.06, 0.08, fr.h - ang, col('#5a6068'), P0);
        k.geo.box(x, yy + 0.25, z, L / n - 0.1, 0.03, 0.9, fr.h - ang, col('#7d858d'), [K.LOUVER, 0, 3, 0]);
      }
    };
    seg(-hu, hv, hu, hv); seg(hu, hv, hu, -hv); seg(hu, -hv, -hu, -hv); seg(-hu, -hv, -hu, hv);
    k.box(fr, gate[0], hv, k.hy(fr, gate[0], hv), 0.6, 0.6, 2.4, C.gold); k.box(fr, gate[1], hv, k.hy(fr, gate[1], hv), 0.6, 0.6, 2.4, C.gold);
  }
  function buildOffice(k, fr) {
    const U0 = 16, U1 = 60, V0 = -42, V1 = -20, HH = 8.2;
    const s = k.span(fr, U0, V0, U1, V1), y0 = s.hi + 0.07, yb = s.lo - 0.6;
    const c1 = fr.p(U0, V1), c2 = fr.p(U1, V1), c3 = fr.p(U1, V0), c4 = fr.p(U0, V0);
    k.face(c1, c2, yb, y0 + HH, '#dfe8ee', [K.CURTAIN, 61, 4.1, 1], 11); k.face(c2, c3, yb, y0 + HH, '#eef1f3', [K.RIBBON, 62, 4.1, 0], 6);
    k.face(c3, c4, yb, y0 + HH, '#eef1f3', [K.RIBBON, 63, 4.1, 0], 11); k.face(c4, c1, yb, y0 + HH, '#eef1f3', [K.RIBBON, 64, 4.1, 0], 6);
    flatPoly(k.geo, [c1, c2, c3, c4], y0 + HH, col('#c9c3b8'), [K.ROOF, 65, 3, 0]);
    // גגון כניסה + שלט קבלה
    k.box(fr, 26, V1 + 2, y0 + 3.4, 8, 4, 0.3, C.navy); k.box(fr, 26, V1 + 3.9, y0 + 3.4, 8, 0.12, 0.3, C.gold, G);
    for (const du of [-3.6, 3.6]) k.box(fr, 26 + du, V1 + 3.8, y0, 0.2, 0.2, 3.4, C.steel);
    k.sign(fr, 26, V1 + 4.0, y0 + 3.75, 6, 0.9, signDraw('קבלה · שירות לקוחות', { grad: false, size: 50 }), 0, [0.2, 1.0], 512);
    k.sign(fr, 40, V1 + 0.2, y0 + HH - 1.6, 16, 1.6, signDraw('צוות טורבו'), 0, [0.15, 1.1], 1024);
    k.solid(fr, 'office', U0, V0, U1, V1, HH + 1, yb);
    k.info.parts.push('office');
  }
  function buildTower(k, fr, prog, building) {
    const U0 = 18, U1 = 58, V0 = -42, V1 = -18, FL = 4, NF = 8;
    const s = k.span(fr, U0, V0, U1, V1), y0 = s.hi + 0.07, yb = s.lo - 0.6;
    const nf = building ? Math.max(1, Math.round(NF * prog)) : NF, HH = nf * FL;
    const c1 = fr.p(U0, V1), c2 = fr.p(U1, V1), c3 = fr.p(U1, V0), c4 = fr.p(U0, V0);
    for (const [a, b, n] of [[c1, c2, 10], [c2, c3, 6], [c3, c4, 10], [c4, c1, 6]]) k.face(a, b, yb, y0 + HH, '#cfe3ee', [K.CURTAIN, 71, FL, 1], n);
    flatPoly(k.geo, [c1, c2, c3, c4], y0 + HH, col('#9aa0a6'), [K.ROOF, 72, 3, 0]);
    // סנפירים כחולים לאורך החזית + פסי זהב בין הקומות
    for (let u = U0; u <= U1; u += 4) k.box(fr, u, V1 + 0.25, yb, 0.28, 0.5, y0 + HH - yb, C.blue);
    for (let f = 1; f <= nf; f++) k.box(fr, (U0 + U1) / 2, V1 + 0.3, y0 + f * FL - 0.2, U1 - U0, 0.12, 0.2, C.gold);
    k.solid(fr, 'tower', U0, V0, U1, V1, HH + 2, yb);
    // לובי: קומת קרקע שקופה עם גגון
    k.box(fr, 38, V1 + 2.5, y0 + 4.2, 14, 5, 0.35, C.navy); k.box(fr, 38, V1 + 4.95, y0 + 4.2, 14, 0.1, 0.35, C.gold, G);
    k.sign(fr, 38, V1 + 5.05, y0 + 4.6, 10, 1.0, signDraw('מטה צוות טורבו · לובי', { grad: false, size: 52 }), 0, [0.2, 1.0], 512);
    if (building) {
      // פיגום ועגורן על המגדל בבנייה
      for (let f = 0; f < nf; f++) k.box(fr, (U0 + U1) / 2, V1 + 1.6, y0 + f * FL + 1.5, U1 - U0 + 2, 0.1, 0.1, '#c9a24a');
      for (let u = U0 - 1; u <= U1 + 1; u += 4) k.box(fr, u, V1 + 1.6, y0, 0.08, 0.08, HH + 1, '#8a8f94');
      buildSite(k, fr, U0 - 2, V0 - 2, U1 + 2, V1 + 6, prog, { gate: [30, 46], crane: true, cu: U1 + 4, cv: V0 + 3, craneH: 44, fu0: U0, fu1: U0 + 1, fv0: V0, fv1: V0 + 1, colH: 0, title: 'בונים: מטה צוות טורבו' });
      return;
    }
    // הגג: מנחת מסוקים (עיגול צהוב עם H), מסוק עם רוטור מסתובב, אורות
    const ry = y0 + HH;
    k.box(fr, 38, -30, ry, 22, 20, 0.35, '#4a4f55');
    k.floorSign(fr, 38, -30, ry + 0.4, 16, 16, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.strokeStyle = C.gold; g.lineWidth = w * 0.05; g.beginPath(); g.arc(w / 2, h / 2, w * 0.42, 0, 7); g.stroke();
      g.fillStyle = '#ffffff'; g.font = `900 ${h * 0.55}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', w / 2, h / 2 + h * 0.03);
    });
    for (const [du, dv] of [[-10, -9], [10, -9], [10, 9], [-10, 9]]) k.box(fr, 38 + du, -30 + dv, ry + 0.35, 0.4, 0.4, 0.3, '#ffd34a', [K.LAMP, 0, 3, 0]);
    const heli = new THREE.Group();
    const hg = new Geo(1024);
    hg.box(0, 0.9, 0, 1.8, 4.2, 1.7, 0, col(C.gold), P0);
    hg.box(0, 1.15, -1.6, 1.6, 1.4, 1.1, 0, col('#2a3b4a'), [K.GLASS, 0, 3, 0]);
    hg.box(0, 1.4, 3.6, 0.35, 4.2, 0.4, 0, col(C.gold), P0);
    hg.box(0.25, 1.5, 5.6, 0.1, 0.5, 1.2, 0, col(C.navy), P0);
    hg.box(-0.75, 0.0, 0, 0.1, 3.6, 0.1, 0, col('#30343a'), P0); hg.box(0.75, 0.0, 0, 0.1, 3.6, 0.1, 0, col('#30343a'), P0);
    hg.box(0, 2.6, 0, 0.3, 0.3, 0.3, 0, col('#30343a'), P0);
    hg.box(0, 1.05, 0, 1.82, 1.2, 0.25, 0, col(C.navy), P0);
    const body = new THREE.Mesh(hg.build(), MATS.facade);
    const rg = new Geo(64); rg.box(0, 0, 0, 0.3, 10.5, 0.06, 0, col('#25282c'), P0); rg.box(0, 0, 0, 10.5, 0.3, 0.06, 0, col('#25282c'), P0);
    const rotor = new THREE.Mesh(rg.build(), MATS.facade); rotor.position.y = 2.9;
    heli.add(body, rotor);
    placeIn(heli, fr, 38, -30, ry + 0.4, 0.7);
    k.moving(heli, (T) => { rotor.rotation.y = T * 1.6; });
    k.info.parts.push('tower', 'helipad');
    k.info.towerTop = ry;
  }
  function buildShowroom(k, fr) {
    const U0 = -64, U1 = -28, V0 = 12, V1 = 36, HH = 7;
    const s = k.span(fr, U0, V0, U1, V1), y0 = s.hi + 0.08, yb = s.lo - 0.5;
    const c1 = fr.p(U0, V1), c2 = fr.p(U1, V1), c3 = fr.p(U1, V0), c4 = fr.p(U0, V0);
    // שלד: עמודים, קורת גג, גג; קירות זכוכית (חומר שקוף) כך שרואים את הבמה והרכבים מבחוץ
    for (const [u, v] of [[U0, V0], [U1, V0], [U1, V1], [U0, V1], [(U0 + U1) / 2, V1], [(U0 + U1) / 2, V0]]) k.box(fr, u, v, yb, 0.4, 0.4, y0 + HH - yb, C.navy);
    k.box(fr, (U0 + U1) / 2, (V0 + V1) / 2, y0 + HH, U1 - U0 + 1, V1 - V0 + 1, 0.6, C.navy);
    k.box(fr, (U0 + U1) / 2, V1 + 0.52, y0 + HH, U1 - U0 + 1, 0.1, 0.6, C.gold, G);
    k.box(fr, (U0 + U1) / 2, (V0 + V1) / 2, y0, U1 - U0, V1 - V0, 0.12, '#e8e6e0');
    for (let i = 0; i < 4; i++) k.box(fr, U0 + 4.5 + i * 9, (V0 + V1) / 2, y0 + HH - 0.12, 0.3, V1 - V0 - 3, 0.08, '#fff8e6', G);
    k.sign(fr, (U0 + U1) / 2, V1 + 0.58, y0 + HH - 0.1, 18, 1.0, signDraw('אולם התצוגה של טורבו', { size: 64 }), 0, [0.2, 1.2], 1024);
    const gm = glassMat();
    const mk = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const m = new THREE.Mesh(new THREE.PlaneGeometry(L, HH), gm); m.position.set((a[0] + b[0]) / 2, y0 + HH / 2, (a[1] + b[1]) / 2); m.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]) - Math.PI / 2; m.renderOrder = 2; m.userData.shadow = false; const m2 = m.clone(); m2.rotation.y += Math.PI; k.group.add(m, m2); };
    mk(c1, c2); mk(c2, c3); mk(c3, c4); mk(c4, c1);
    k.solid(fr, 'showroom', U0, V0, U1, V1, HH, yb);
    // הבמה המסתובבת עם מכונית הדגל + שתי מכוניות בצד
    const stage = new THREE.Group();
    const sg = new Geo(256); sg.cyl(0, 0, 0, 4.2, 4.2, 0.3, 32, col('#1d2833'), P0); sg.cyl(0, 0.3, 0, 4.25, 4.25, 0.04, 32, col(C.gold), G);
    stage.add(new THREE.Mesh(sg.build(), MATS.facade));
    const star = new THREE.Mesh(carGeo('#c8312b', { sport: true }), MATS.facade); star.position.y = 0.34; stage.add(star);
    placeIn(stage, fr, (U0 + U1) / 2, (V0 + V1) / 2, y0 + 0.12, 0);
    k.moving(stage, (T) => { stage.rotation.y = fr.rotY + T * 0.35; });
    for (const [u, c] of [[U0 + 5, '#f5b700'], [U1 - 5, '#15181c']]) { const car = new THREE.Mesh(carGeo(c, { sport: c === '#f5b700' }), MATS.facade); placeIn(car, fr, u, (V0 + V1) / 2, y0 + 0.12, 0.5); k.group.add(car); }
    k.info.parts.push('showroom');
  }
  function buildBillboard(k, fr, hu, hv) {
    // שלט ענק בפינה הדרומית־מערבית, פונה אל כביש הטבעת
    const u = -hu + 4, v = -hv + 6, y = k.hy(fr, u, v);
    for (const du of [-5, 5]) k.box(fr, u, v + du, y, 0.7, 0.7, 14, '#5a6068');
    k.box(fr, u, v, y + 13.5, 0.6, 22, 7.6, C.navy);
    k.sign(fr, u - 0.35, v, y + 13.7, 21, 7.2, signDraw('צוות טורבו\nהמוסך הכי גדול בעיר · יציאה הבאה'), -Math.PI / 2, [0.3, 1.3], 1024);
    k.solid(fr, 'billboard', u - 0.5, v - 6, u + 0.5, v + 6, 22, y);
    k.info.parts.push('billboard');
  }
  const wrap = (h) => { h %= Math.PI * 2; return h < 0 ? h + Math.PI * 2 : h; };

  // ---------- r4-gfx-inside2: הצי של טורבו — יציאה מהשער לעבודות ----------
  // מהנקודה שמעבר לשער אל הנתיב הימני בכביש הקרוב (פנייה ימינה): [נקודת הנתיב, 8 מ' קדימה, הכיוון]
  function roadOut(gate, fr) {
    const W = A('world'), r = W && W.nearestRoad ? W.nearestRoad(gate.x, gate.z, 60) : null;
    if (!r || r.bridge) return [];
    let h = r.heading;
    if (Math.cos(h - (fr.h + Math.PI / 2)) < 0) h += Math.PI;
    h = wrap(h);
    const x = r.x + Math.cos(h) * 2.2, z = r.z + Math.sin(h) * 2.2;
    return [{ x, z, heading: h }, { x: x + Math.sin(h) * 9, z: z - Math.cos(h) * 9, heading: h }];
  }
  // הכלי שיוצא: רשת אחת לאתר (+ רשת לוגו), ממוחזרת בכל יציאה
  function makeDepart(d, k, group) {
    const type = fleetModel(ctx, d.kind), info = carInfo(type);
    const g = new Geo(9000), dec = { P: [], N: [], UV: [] };
    addCar(g, type, paintOf(type), { lod: 2, map: carKind, decals: dec });
    const raw = g.build();
    const car = new THREE.Mesh(raw, MATS.facade);
    const dm = decalMesh(dec);
    car.name = 'growth-depart'; car.castShadow = true; car.receiveShadow = true;
    const [x, z] = d.fr.p(d.u, d.v), pts = [{ x, z }];
    for (const [u, v] of d.via) { const [px, pz] = d.fr.p(u, v); pts.push({ x: px, z: pz }); }
    const out = roadOut(pts[pts.length - 1], d.fr);
    if (!out.length) { raw.dispose(); return null; }
    pts.push(...out);
    const acc = [0];
    for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    const hw = info.w / 2, hl = info.len / 2;
    const st = { id: 'growth:fleet-depart-' + d.site, pts: [d.fr.p(d.u - hw, d.v + hl), d.fr.p(d.u + hw, d.v + hl), d.fr.p(d.u + hw, d.v - hl), d.fr.p(d.u - hw, d.v - hl)], h: info.h, base: H(x, z) };
    k.statics.push(st);
    if (dm) car.add(dm);
    group.add(car);
    const e = { d, type, info, car, logo: LOGO[type], sign: null, pts, acc, len: acc[acc.length - 1], heading0: wrap(d.fr.h), endH: out[out.length - 1].heading, st, state: 'parked', t: 8 + Math.random() * 12, s: 0, v: 0, blocked: false, check: 0 };
    place(e, x, z, e.heading0);
    return e;
  }
  // הלוגו של הכלי היוצא — אחרי שהאטלס נבנה: שני מישורים עם אותו תא
  function departLogo(e, board, cell, material) {
    if (!e.logo || cell == null || !material) return;
    const c = board.cells[cell], L = e.logo, W = board.canvas.width, Ht = board.H;
    const P = [], N = [], UV = [], EM = [];
    const u0 = c.x / W, u1 = (c.x + c.pw) / W, v0 = 1 - (c.y + c.ph) / Ht, v1 = 1 - c.y / Ht;
    for (const side of [1, -1]) {
      const g = new THREE.PlaneGeometry(L[3], L[4]).toNonIndexed(), p = g.attributes.position, uv = g.attributes.uv;
      g.rotateY((side * Math.PI) / 2); g.translate(side * L[0], L[1], L[2]);
      for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(side, 0, 0); UV.push(uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0); EM.push(0.2, 0.6); }
      g.dispose();
    }
    e.sign = new THREE.Mesh(signGeometry(P, N, UV, EM), material);
    e.sign.userData.shadow = false;
    e.car.add(e.sign);
  }
  function place(e, x, z, heading) { e.car.position.set(x, H(x, z), z); e.car.rotation.y = -heading; }
  // נקודה על המסלול במרחק s
  function along(e, s, out) {
    const a = e.acc, p = e.pts;
    let i = 1;
    while (i < a.length - 1 && a[i] < s) i++;
    const f = (s - a[i - 1]) / (a[i] - a[i - 1] || 1);
    out.x = p[i - 1].x + (p[i].x - p[i - 1].x) * f; out.z = p[i - 1].z + (p[i].z - p[i - 1].z) * f;
    return out;
  }
  const _a = {}, _b = {}, _c = {}, _pl = {}, _vl = [];
  const gone = []; // רכבי ה-AI שיצאו: {vid}
  // יש שחקן או רכב בטווח 6 מ' לפני (x, z)? ‏(dx, dz) — כיוון הנסיעה; 0,0 — מכל צד
  function inWay(x, z, dx, dz) {
    const near = (px, pz) => { const ax = px - x, az = pz - z, d2 = ax * ax + az * az; return d2 < 36 && (d2 < 4 || ax * dx + az * dz >= 0); };
    const P = A('player'), p = P && (P.positionInto ? P.positionInto(_pl) : P.position());
    if (p && near(p.x, p.z)) return true;
    const V = A('vehicles');
    const list = V && (V.listInto ? V.listInto(_vl) : V.list());
    if (list) for (let i = 0; i < list.length; i++) if (near(list[i].x, list[i].z)) return true;
    return false;
  }
  function stepDeparts(dt) {
    const P = A('player'), p = P && (P.positionInto ? P.positionInto(_pl) : P.position());
    if (!p) return;
    const px = p.x, pz = p.z, V = A('vehicles'), T = A('traffic');
    for (let i = gone.length - 1; i >= 0; i--) {
      const g = V && (V.getInto ? V.getInto(gone[i], _c) : V.get(gone[i]));
      if (g && g.driver !== 'player' && Math.hypot(g.x - px, g.z - pz) < 350) continue;
      if (g && g.driver !== 'player') { if (T && T.release) T.release(gone[i]); V.despawn(gone[i]); }
      gone.splice(i, 1);
    }
    for (const e of built.departs) {
      const home = e.pts[0], far = Math.hypot(home.x - px, home.z - pz);
      if (e.state === 'parked') {
        e.car.visible = far < 420;
        if (far < 25 || far > 220 || gone.length >= 2) continue;
        if ((e.t -= dt) > 0) continue;
        if (inWay(home.x, home.z, 0, 0)) { e.t = 3; continue; }
        e.state = 'driving'; e.s = 0; e.v = 0; e.check = 0;
        if (V && V.removeStatic) V.removeStatic(e.st.id);
      } else if (e.state === 'driving') {
        if ((e.check -= dt) <= 0) {
          e.check = 0.2;
          along(e, e.s + e.info.len / 2, _a); along(e, e.s + e.info.len / 2 + 2, _b);
          const L = Math.hypot(_b.x - _a.x, _b.z - _a.z) || 1;
          e.blocked = inWay(_a.x, _a.z, (_b.x - _a.x) / L, (_b.z - _a.z) / L);
        }
        e.v = e.blocked ? 0 : Math.min(SPEED, e.v + 2 * dt);
        e.s = Math.min(e.len, e.s + e.v * dt);
        along(e, e.s, _a); along(e, Math.max(0, e.s - 2.5), _b); along(e, Math.min(e.len, e.s + 2.5), _c);
        const h = e.s < 0.01 ? e.heading0 : Math.atan2(_c.x - _b.x, -(_c.z - _b.z));
        place(e, _a.x, _a.z, h);
        if (e.s >= e.len) {
          const vid = T && T.spawnAi ? T.spawnAi(e.type, { x: _a.x, z: _a.z, heading: e.endH }, { behavior: 'cruise', color: own(e.type) ? undefined : TURBO_N }) : null;
          if (vid) gone.push(vid);
          e.car.visible = false; e.state = 'gone'; e.t = 20 + Math.random() * 20;
        }
      } else if ((e.t -= dt) <= 0) {
        // חוזר לחניה כשלא רואים את המקום (או כשהשחקן רחוק)
        const R = A('render'), cam = R && R.camera ? R.camera() : null;
        if (cam && far < 220) {
          cam.getWorldDirection(fwd); cam.getWorldPosition(camPos);
          const ax = home.x - camPos.x, az = home.z - camPos.z, d = Math.hypot(ax, az) || 1;
          if (d < 25 || (ax * fwd.x + az * fwd.z) / d > 0.4) { e.t = 2; continue; }
        }
        if (inWay(home.x, home.z, 0, 0)) { e.t = 3; continue; }
        place(e, home.x, home.z, e.heading0);
        e.car.visible = true; e.state = 'parked'; e.t = 20 + Math.random() * 20;
        if (V && V.addStatic) V.addStatic(e.st.pts, e.st.h, e.st.id, e.st.base);
      }
    }
  }

  // ---------- הרכבה ----------
  function clear() {
    for (const p of pads) PADS.delete(p); pads.length = 0;
    if (!built) return;
    const V = A('vehicles');
    if (V && V.removeStatic) for (const s of built.statics) V.removeStatic(s.id);
    root.remove(built.group);
    built.group.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    if (built.signs && built.signs.material) { if (built.signs.material.map) built.signs.material.map.dispose(); built.signs.material.dispose(); }
    built = null;
  }
  function keyOf(v) { return [v.stage, v.build ? v.build.stage + ':' + Math.round(v.build.t * 4) : '-', v.lot ? v.lot.x + ',' + v.lot.z : ''].join('|'); }

  function build(v) {
    const group = new THREE.Group();
    group.name = 'growth-stage-' + v.stage;
    const k = kit(group);
    const bs = v.build ? v.build.stage : 0;
    // המוסך הישן + האולם הצמוד: משלב 2 (או בזמן השיפוץ — פיגום ושלט)
    if (v.stage >= 2) { buildRenovated(k, v); buildAnnex(k, v); }
    else if (bs === 2) {
      const fr = oldFrame();
      buildSite(k, fr, 2.6, -18.4, 17.6, -0.6, v.build.t, { gate: [6, 14], crane: false, title: 'בשיפוץ\nצוות טורבו', fu0: 3.5, fu1: 16.5, fv0: -17.5, fv1: -11.5, colH: 3.6 });
    }
    if (v.stage >= 3) buildBranch(k, v);
    else if (bs === 3) { const b = v.branch, fr = frame(b.x, b.z, b.heading); buildSite(k, fr, -b.w / 2, -b.d / 2, b.w / 2, b.d / 2, v.build.t, { gate: [-6, 6], crane: false, title: 'בונים: תחנת החילוץ\nשל צוות טורבו', fu0: -17, fu1: 5, fv0: -24, fv1: -2, colH: 6 }); }
    if (v.stage >= 4) buildCompound(k, v);
    else if (bs === 4) { const L = v.lot, fr = frame(L.x, L.z, L.heading || 0); buildSite(k, fr, -L.w / 2, -L.d / 2, L.w / 2, L.d / 2, v.build.t, { gate: [-13, 13], fu0: -62, fu1: 6, fv0: -42, fv1: -14, colH: 8, cu: -66, cv: -38, craneH: 36 }); }
    // רשתות
    if (k.geo.count) { const m = new THREE.Mesh(k.geo.build(), MATS.facade); m.name = 'growth-walls'; m.castShadow = true; m.receiveShadow = true; group.add(m); }
    if (k.gnd.count) { const m = new THREE.Mesh(k.gnd.build(), MATS.ground); m.name = 'growth-ground'; m.receiveShadow = true; m.userData.shadow = false; group.add(m); }
    // r4-gfx-inside2: הצי של טורבו — רשת אחת לכל חניה, והכלים שיוצאים
    for (const site in k.lots) { const m = new THREE.Mesh(k.lots[site].build(), MATS.facade); m.name = 'growth-fleet-' + site; m.castShadow = true; m.receiveShadow = true; group.add(m); }
    for (const site in k.decals) { const m = decalMesh(k.decals[site]); if (m) group.add(m); }
    const departs = k.departs.map((d) => makeDepart(d, k, group)).filter(Boolean);
    const signs = k.board.items.length ? k.board.finish('growth-signs') : null;
    if (signs) { signs.userData.shadow = false; group.add(signs); for (const e of departs) departLogo(e, k.board, k.logo, signs.material); }
    const V = A('vehicles');
    if (V && V.addStatic) for (const s of k.statics) V.addStatic(s.pts, s.h, s.id, s.base);
    root.add(group);
    const fleetTris = {};
    for (const site in k.lots) fleetTris[site] = Math.round(k.lots[site].count / 3);
    for (const e of departs) fleetTris[e.d.site] = (fleetTris[e.d.site] || 0) + e.car.geometry.attributes.position.count / 3;
    return { group, key: keyOf(v), statics: k.statics, anim: k.anim, departs, signs, info: { ...k.info, fleetTris, stage: v.stage, build: bs, statics: k.statics.length, tris: Math.round((k.geo.count + k.gnd.count) / 3) } };
  }

  const camPos = new THREE.Vector3(), fwd = new THREE.Vector3();
  let near = true;
  return {
    set(v) {
      ensureRoot();
      if (built && built.key === keyOf(v)) return;
      clear();
      built = build(v); for (const p of pads) PADS.add(p);
    },
    frame(dt) {
      if (!built) return;
      t += dt;
      const cam = A('render') && A('render').camera ? A('render').camera() : null;
      // LOD: רק קרוב לאחד המקומות
      let dmin = 0;
      if (cam) {
        cam.getWorldPosition(camPos);
        dmin = Infinity;
        for (const a of built.anim) { const p = a.obj.position; const d = Math.hypot(p.x - camPos.x, p.z - camPos.z); if (d < dmin) dmin = d; }
      }
      const vis = dmin < 420;
      if (vis !== near) { near = vis; for (const a of built.anim) a.obj.visible = vis; }
      if (!vis) return;
      for (const a of built.anim) { const p = a.obj.position; if (cam && Math.hypot(p.x - camPos.x, p.z - camPos.z) > 260) continue; a.fn(t); }
    },
    // r4-gfx-inside2: הצי של טורבו — היציאה מהשער רצה בצעד הקבוע (אותה מהירות בכל קצב פריימים)
    fleetStep(dt) { if (built && built.departs.length) stepDeparts(dt); },
    info: () => (built ? { ...built.info, moving: built.anim.length, departs: built.departs.map((e) => ({ site: e.d.site, state: e.state, s: Math.round(e.s), len: Math.round(e.len), blocked: e.blocked })) } : null),
    root: () => root,
    dispose() { clear(); const R = A('render'); if (addedRoot && R && R.remove) R.remove(root); addedRoot = false; },
  };
}
