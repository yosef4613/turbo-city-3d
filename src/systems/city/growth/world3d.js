// מוסך טורבו גדל — הבניינים בעולם (מבחוץ). נבנים מחדש בכל שינוי שלב (נדיר), בחומרים של העיר (חזיתות + קרקע) ובאטלס שלטים משלנו.
// שלב 2: חזית משופצת למוסך הישן + אולם פתוח עם 3 תאים במגרש הצמוד ממזרח (לפי GHALL של המשחק הקודם: 1 תיקון ושדרוגים, 2 שירות,
//        3 קבלת רכב גרור; שלושה חדרים מאחור — מחסן חלקים, תא צבע, חישוקים וצמיגים; גג שקוף; מתקן הרמה עם רכב מורם).
// שלב 3: הסניף — תחנת החילוץ (2 תאים, חדר כוננות, חניית גרר ואמבולנס).  שלב 4: המתחם — אולם 6 תאים, משרד וקבלה, חניית הצי, שער ועמוד שלט.
// שלב 5: המטה — מגדל 8 קומות עם מנחת ומסוק, אולם תצוגה מזכוכית עם במה מסתובבת, שלט ענק מול כביש הטבעת. אתר בנייה בזמן הבנייה.
// המוסך הישן משלב 4: "הסדנה של זאב — מוזיאון טורבו" (הטנדר הכחול בתא 1, לוחית).
// LOD: החלקים הנעים (מכונאים, מתקן, עגורן, במה, מסוק) מתעדכנים רק עד 260 מ' מהמצלמה, ומוסתרים מעבר ל-420 מ'.
// r4-gfx-inside2 (המתחם מבחוץ): לכל אתר (old / branch / lot) רשת קירות, רשת קרקע, רשת שלטים ורשת פרטים אחת (כלי הצי, רכבים, חצר,
//   צמחייה — עד 430 מ'), וקהל עובדים אחד ברשת אחת (crew.js). הציורים — art.js, החצר — yard.js, החזיתות — facades.js.
// התנגשות: קירות הבניינים נרשמים ב-vehicles.addStatic (ומוסרים בבנייה מחדש).
import * as THREE from 'three';
import { PADS } from '../../../shared/pads.js';
import { Geo, col, mixCol } from '../geo.js';
import { K, makeMaterials } from '../materials.js';
import { signGeometry, signMaterial } from '../signs.js';
import { StepBoard } from './board.js';
import { plateAtlas } from '../../vehicles/plates.js';
import { wall, flatPoly } from '../buildings.js';
import { liftArms } from './props3d.js';
import { Crew } from './crew.js';
import * as art from './art.js';
import * as yard from './yard.js';
import { tower, office, fastBack, showroom } from './facades.js';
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
const carKind = (kind) => (kind === SURF.glow ? K.GLOW : kind === SURF.carpaint ? K.CARPAINT : kind === SURF.glass ? K.CARGLASS : K.PLAIN);
// השמשות של כלי הצי: בלי השתקפויות (low) הן כתם שחור — שמיים בחלק העליון, כהה למטה, אפוי בקודקודים
function skyGlass(g, from) {
  const own = (i) => g.q[i * 4] === K.CARGLASS && g.c[i * 3 + 2] < 0.2;
  let lo = 1e9, hi = -1e9; for (let i = from; i < g.count; i++) if (own(i)) { const y = g.p[i * 3 + 1]; if (y < lo) lo = y; if (y > hi) hi = y; }
  for (let i = from; i < g.count; i++) if (own(i)) { const t = (g.p[i * 3 + 1] - lo) / (hi - lo || 1), a = i * 3; g.p[a] += g.n[a] * 0.035; g.p[a + 1] += g.n[a + 1] * 0.02; g.p[a + 2] += g.n[a + 2] * 0.035; g.c[a] = 0.025 + 0.07 * t; g.c[a + 1] = 0.045 + 0.13 * t; g.c[a + 2] = 0.07 + 0.2 * t; }
}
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
  let liftHeld = false, liftT0 = 0; // המתקן של האולם מוסתר עד שמרכיבים אותו במשימה (holdLift); liftT0 — מתי חזר: הרכב כבר למעלה

  function ensureRoot() {
    if (addedRoot) return;
    const R = A('render');
    if (R && R.add) { R.add(root); addedRoot = true; }
  }

  const pads = []; let padsNext = []; // משטחי הקרקע: של מה שעומד עכשיו, ושל מה שנבנה ברקע (shared/pads.js)
  // ---------- עזרי בנייה ----------
  function kit(group) {
    const board = new StepBoard();
    const statics = [], anim = [], info = { parts: [] }, once = {}, cells = new Map();
    const k = {
      geo: null, gnd: null, board, statics, anim, info, group, sites: {}, cur: '',
      // האתר שבונים עכשיו: old (המוסך הישן) / branch (הסניף) / lot (המתחם)
      site(name, x, z) {
        const S = k.sites[name] || (k.sites[name] = { x, z, geo: new Geo(8192), gnd: new Geo(4096), glass: [], crew: new Crew(H) });
        k.cur = name; k.S = S; k.geo = S.geo; k.gnd = S.gnd; k.crew = S.crew;
      },
      // כל מה שנבנה בתוך fn — לרשת הפרטים של האתר (לא מצוירת מרחוק)
      detail(site, fn) { const g = k.geo; k.geo = k.lots[site] || (k.lots[site] = new Geo(32768)); fn(); k.geo = g; },
      // קיר בין שתי נקודות עולם (הנורמל: ימינה מ-a→b כשמסתכלים מלמעלה — כמו wall של העיר)
      face(a, b, y0, y1, c, par = P0, bays = 1) { wall(k.geo, a, b, y0, y1, 0, y1 - y0, bays, col(c), par); },
      // תיבה במסגרת מקומית: מרכז (u,v), רוחב לאורך u, עומק לאורך v
      box(fr, u, v, y0, w, d, h, c, par = P0, opts) { const [x, z] = fr.p(u, v); k.geo.box(x, y0, z, w, d, h, fr.h, typeof c === 'string' ? col(c) : c, par, opts); },
      cyl(fr, u, v, y0, r0, r1, h, seg, c, par = P0) { const [x, z] = fr.p(u, v); k.geo.cyl(x, y0, z, r0, r1, h, seg, col(c), par); },
      beam(fr, u0, v0, y0, u1, v1, y1, tk, c, par = P0) { const [ax, az] = fr.p(u0, v0), [bx, bz] = fr.p(u1, v1); k.geo.beam(ax, y0, az, bx, y1, bz, tk, col(c), par); },
      // משטח קרקע שעוטף את השטח (אריחים של 5 מ'), סוג: K.CONCRETE / K.ASPHALT / K.PAVERS
      pad(fr, u0, v0, u1, v1, c, kind = K.CONCRETE, lift = 0.07, step = 5) {
        const nu = Math.max(1, Math.ceil((u1 - u0) / step)), nv = Math.max(1, Math.ceil((v1 - v0) / step));
        const cc = col(c), par = [kind, 0, 3, 0];
        padsNext.push({ fr, u0, v0, u1, v1, nu, nv, lift });
        const P = (i, j) => { const u = u0 + ((u1 - u0) * i) / nu, v = v0 + ((v1 - v0) * j) / nv; const [x, z] = fr.p(u, v); return [x, H(x, z) + lift, z]; };
        for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
          const a = P(i, j), b = P(i + 1, j), c2 = P(i + 1, j + 1), d = P(i, j + 1);
          upQuad(k.gnd, a, b, c2, d, cc, par);
        }
      },
      // קו צבוע על הקרקע (סימון)
      line(fr, u0, v0, u1, v1, w, c, lift = 0.1) {
        const L = Math.hypot(u1 - u0, v1 - v0) || 1, nu = (-(v1 - v0) / L) * w / 2, nv = ((u1 - u0) / L) * w / 2;
        const n = Math.max(1, Math.ceil(L / 4));
        for (let i = 0; i < n; i++) {
          const ua = u0 + ((u1 - u0) * i) / n, va = v0 + ((v1 - v0) * i) / n, ub = u0 + ((u1 - u0) * (i + 1)) / n, vb = v0 + ((v1 - v0) * (i + 1)) / n;
          const q = (u, v) => { const [x, z] = fr.p(u, v); return [x, H(x, z) + lift, z]; };
          upQuad(k.gnd, q(ua - nu, va - nv), q(ua + nu, va + nv), q(ub + nu, vb + nv), q(ub - nu, vb - nv), col(c), [K.MARK, 0, 3, 0]);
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
        let cell = cells.get(draw); // אותו ציור בשני צדדים — תא אחד באטלס
        if (cell == null) cells.set(draw, cell = board.cell(px, Math.round((px * h) / w), draw, 1024));
        const [x, z] = fr.p(u, v);
        put(board.add(cell, new THREE.PlaneGeometry(w, h), x, y + h / 2, z, fr.rotY + faceAng, em));
      },
      // שלט שוכב על הרצפה (מספר תא) — פונה למעלה
      floorSign(fr, u, v, y, w, h, draw) {
        const cell = board.cell(256, Math.round((256 * h) / w), draw, 512);
        const [x, z] = fr.p(u, v);
        const g = new THREE.PlaneGeometry(w, h); g.rotateX(-Math.PI / 2);
        put(board.add(cell, g, x, y, z, fr.rotY, [0.25, 0.5])); // קורא אותו מי שבא מהרחוב
      },
      // ציור על הקרקע (לוגו, חץ, מילה) שנצמד לגובה השטח; קורא אותו מי שמגיע מהשער (rot — סיבוב)
      ground(fr, u, v, w, h, draw, px = 512, rot = 0, em = [0.12, 0.25], lift = 0.15, yy = null) {
        const cell = board.cell(px, Math.round((px * h) / w), draw, 1024), nu = Math.max(1, Math.ceil(w / 5)), nv = Math.max(1, Math.ceil(h / 5)), g = new THREE.PlaneGeometry(w, h, nu, nv), p = g.attributes.position, n = g.attributes.normal, c = Math.cos(rot), s = Math.sin(rot);
        for (let i = 0; i < p.count; i++) { const a = -p.getX(i), b = -p.getY(i), q = fr.p(u + a * c - b * s, v + a * s + b * c); p.setXYZ(i, q[0], yy != null ? yy : H(q[0], q[1]) + lift, q[1]); n.setXYZ(i, 0, 1, 0); }
        put(board.add(cell, g, 0, 0, 0, 0, em));
      },
      cellOnce: (key, w, h, draw) => (once[key] != null ? once[key] : (once[key] = board.cell(w, h, draw, 1024))),
      // לוח מצויר בין ארבע נקודות עולם (שמאל־למטה, ימין־למטה, ימין־למעלה, שמאל־למעלה)
      quadSign(cell, P, uv, em) {
        const g = new THREE.BufferGeometry(), I = [0, 1, 2, 0, 2, 3], T = [[uv[0], 0], [uv[1], 0], [uv[1], 1], [uv[0], 1]];
        g.setAttribute('position', new THREE.Float32BufferAttribute(I.flatMap((i) => P[i]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(I.flatMap((i) => T[i]), 2)); g.computeVertexNormals();
        put(board.add(cell, g, 0, 0, 0, 0, em));
      },
      // זכוכית שקופה (שני הצדדים) — כל הזכוכיות של אתר ברשת אחת
      pane(a, b, y0, y1) { const A = [a[0], y0, a[1]], B = [b[0], y0, b[1]], C2 = [b[0], y1, b[1]], D = [a[0], y1, a[1]]; k.S.glass.push([A, B, C2, D], [B, A, D, C2]); },
      // מטיל הצל של חפץ גדול (קופסה פשוטה במקום כל המשולשים שלו); מתחיל מתחת לקרקע, שהצל לא יתנתק מהגלגלים
      shadowBox(fr, u, v, w, d, h, y) { const S = k.S, [x, z] = fr.p(u, v); (S.shadow || (S.shadow = new Geo(1024))).box(x, y - 0.6, z, w, d, h + 0.6, fr.h, [0, 0, 0], P0); },
      // גובה הקרקע במסגרת
      hy: (fr, u, v) => { const [x, z] = fr.p(u, v); return H(x, z); },
      // הגובה הגבוה/הנמוך במלבן
      span(fr, u0, v0, u1, v1) { let lo = Infinity, hi = -Infinity; for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1], [(u0 + u1) / 2, (v0 + v1) / 2]]) { const y = k.hy(fr, u, v); lo = Math.min(lo, y); hi = Math.max(hi, y); } return { lo, hi }; },
      person(o) { k.crew.add(o); },
      // חלק נע: אובייקט three + פונקציית עדכון
      moving(obj, fn) { group.add(obj); anim.push({ obj, fn }); return obj; },
      // כלי צי חונה: כל הכלים של אותו אתר מתמזגים לרשת אחת
      lots: {}, decals: {}, departs: [],
      park(site, fr, u, v, heading, kind, y, big = false) {
        const type = fleetModel(ctx, kind), [x, z] = fr.p(u, v), yy = y != null ? y : H(x, z) + 0.07; // פני הרחבה (pad), שלא יכסו את צל המגע
        const g = k.lots[site] || (k.lots[site] = new Geo(16384));
        const r0 = addCar(g, type, paintOf(type), { x, y: yy, z, yaw: -heading, lod: big ? 1 : 2, map: carKind, decals: k.decals[site] || (k.decals[site] = { P: [], N: [], UV: [] }) });
        skyGlass(g, r0.start);
        const L = LOGO[type]; // לדגמי turbo_* יש לוגו משלהם
        if (L) for (const side of [1, -1]) {
          const c = Math.cos(-heading), sn = Math.sin(-heading), px = side * L[0];
          if (k.logo == null) k.logo = board.cell(384, 128, signDraw('טורבו', { size: 92, frame: '#F5B700' }), 512);
          put(board.add(k.logo, new THREE.PlaneGeometry(L[3], L[4]), x + px * c + L[2] * sn, yy + L[1], z - px * sn + L[2] * c, -heading + (side * Math.PI) / 2, [0.2, 0.6]));
        }
        { const I = carInfo(type), c = Math.cos(-heading), s = Math.sin(-heading), q = (a, b) => [x + a * c + b * s, yy + 0.045, z - a * s + b * c], a = I.w / 2 + 0.12, b = I.len / 2 + 0.05; g.quad(q(-a, -b), q(-a, b), q(a, b), q(a, -b), [0, 1, 0], [0.012, 0.012, 0.013], [0, 0], [0, 0], [0, 0], [0, 0], P0); }
        const info = carInfo(type), h = heading - fr.h, al = Math.abs(Math.cos(h)), hw = (al > 0.5 ? info.w : info.len) / 2, hl = (al > 0.5 ? info.len : info.w) / 2;
        k.solid(fr, 'fleet-' + site + '-' + statics.length, u - hw, v - hl, u + hw, v + hl, info.h, yy);
        k.shadowBox(fr, u, v, hw * 2, hl * 2, info.h * 0.96, yy);
        (parked[site] || (parked[site] = [])).push({ x, z, heading, type });
      },
    };
    const parked = info.fleet = {};
    const put = (it) => { it.site = k.cur; return it; };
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
  // המוסך הישן (כל השלבים): שתי הדלתות שנכנסים בהן נראות פתוחות — תריס מורם, פנים מוארות, מסגרת זהב, שלט "כניסה" וחץ. בלי שום דבר שחוסם
  function buildDoors(k, stage) {
    const fr = oldFrame(), y0 = Math.max(k.hy(fr, 0, 0), k.hy(fr, -22, 0)) + 0.05;
    [-15.8, -6.2].forEach((u, i) => {
      k.box(fr, u, 0.1, y0 - 0.25, 5.2, 0.1, 4.7, '#20262c'); k.sign(fr, u, 0.17, y0 - 0.05, 4.8, 4.0, art.doorway(i), 0, [0.62, 0.25], 384);
      k.box(fr, u, 0.3, y0 + 3.95, 5.0, 0.42, 0.55, '#aeb4ba', [K.LOUVER, 0, 3, 0]);
      for (const e of [-1, 1]) k.box(fr, u + e * 2.52, 0.24, y0 - 0.25, 0.24, 0.36, 4.75, yard.Y.gold, yard.IN); k.box(fr, u, 0.26, y0 + 4.46, 5.28, 0.4, 0.16, yard.Y.gold, yard.IN);
      // שלב 1: מעל הפתח השני תלוי השלט הישן "טורבו" שיוני מנקה (missions/actions/ch1_m02.js) — שלט הכניסה לידו, על הקיר, ולא עליו
      const old = i === 1 && !(stage >= 2);
      if (old) yard.entry(k, fr, u + 4, 0.05, y0, 2.5, 2.2, { floor: false });
      yard.entry(k, fr, u, 1.72, y0, 4.05, 3.2, { off: 0.9, sign: !old });
    });
    k.info.parts.push('doors');
  }
  function buildRenovated(k, v) {
    const fr = oldFrame();
    const y0 = Math.max(k.hy(fr, 0, 0), k.hy(fr, -22, 0)) + 0.05;
    // פס שלט על הקיר לרחוב, מעל הדלתות: "צוות טורבו · מוסך ושירות" + פס ניאון כחול
    const museum = v.stage >= 4;
    k.sign(fr, -11, 0.32, y0 + 5.15, 13, 1.25, museum ? signDraw('הסדנה של זאב\nמוזיאון טורבו · מאז 1972', { bg: '#3a2414', frame: '#d9a55a', fg: '#f3e2bf' }) : art.brand('צוות טורבו · מוסך ושירות'), 0, [0.4, 0.8], 1024);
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
    k.sign(fr, (U0 + U1) / 2, V1 - 0.02, RY - 0.2, 11, 1.25, museum ? signDraw('הסדנה של זאב', { bg: '#3a2414', frame: '#d9a55a', fg: '#f3e2bf' }) : art.brand('המוסך של טורבו'), 0, [0.4, 0.8], 768);
    { const q = [[U0, V1], [U1, V1], [U1, VB], [U0, VB]].map(([u, v]) => { const [x, z] = fr.p(u, v); return [x, RY + 0.3, z]; }); k.S.glass.push(q, [q[3], q[2], q[1], q[0]]); }
    // פסי תאורה מתחת לגג
    for (let i = 0; i < 3; i++) k.box(fr, U0 + bw * (i + 0.5), (V1 + VB) / 2, RY - 0.12, 0.25, 6.5, 0.06, '#fff8e6', G);
    // ביתן הקבלה בתוך המוסך הישן: דלת זכוכית ושלט "קבלה וקופה" על הקיר לרחוב
    const fr0 = oldFrame();
    k.box(fr0, -2.4, 0.08, y0 - 0.05, 1.6, 0.1, 2.4, '#3d5a6e', [K.CARGLASS, 0, 3, 0]);
    k.sign(fr0, -2.4, 0.16, y0 + 2.55, 2.4, 0.5, signDraw('קבלה וקופה', { grad: false, size: 40 }), 0, [0.2, 0.9], 512);
    // התאים: תא 1 — מתקן הרמה עם רכב מורם (או הטנדר של סבא במוזיאון); תא 2 — רכב על הרצפה עם מכסה מנוע פתוח; תא 3 — ריק (גרירה)
    const u1 = U0 + bw * 0.5, u2 = U0 + bw * 1.5, vv = (V1 + VB) / 2;
    if (museum) {
      { const [x, z] = fr.p(u1, vv); k.solid(fr, 'annex-van', u1 - 1, vv - 2.6, u1 + 1, vv + 2.6, 1.7, y0); k.detail('annex', () => addCar(k.geo, 'oldpickup', '#2f6fb0', { x, y: y0, z, yaw: -fr.h, lod: 2, map: carKind })); }
      // חבל תצוגה סביב הטנדר
      for (const [du, dv] of [[-2.2, -3.2], [2.2, -3.2], [-2.2, 3.2], [2.2, 3.2]]) k.cyl(fr, u1 + du * 0.95, vv + dv * 0.95, y0, 0.05, 0.05, 0.95, 6, '#d9a55a');
      k.box(fr, u1, vv + 3.05, y0 + 0.8, 4.2, 0.05, 0.05, '#8a1c1c'); k.box(fr, u1, vv - 3.05, y0 + 0.8, 4.2, 0.05, 0.05, '#8a1c1c');
      addMechanics(k, fr, [[u2 - 1.6, vv + 0.4, 0.4, '#3f5a78']], y0);
    } else {
      addLift(k, fr, u1, vv, y0, '#2f6fb0', 1.6, { slot: true, type: 'oldpickup' }); // הטנדר הישן של זאב, כמו בסוף משימה g2
      { const [x, z] = fr.p(u2, vv); k.solid(fr, 'annex-car', u2 - 1, vv - 2.4, u2 + 1, vv + 2.4, 1.6, y0); k.detail('annex', () => yard.parkedCar(k.geo, 'suv', '#2f7fd1', x, y0, z, -fr.h)); }
      addMechanics(k, fr, [[u1 + 1.5, vv - 0.6, -1.2, '#2d5f8a'], [u2, vv + 2.6, Math.PI, '#2d5f8a']], y0);
    }
    // קיר כלים על הקיר האחורי של התא (לוח מחורר + כלים)
    k.box(fr, u2, VB + 0.25, y0 + 0.9, 3.4, 0.08, 1.8, '#5d6a75');
    for (let i = 0; i < 9; i++) k.box(fr, u2 - 1.4 + i * 0.35, VB + 0.32, y0 + 1.2 + (i % 3) * 0.45, 0.08, 0.06, 0.32, i % 2 ? '#c8312b' : '#d0d4d8');
    // r4-gfx-inside2: הצי של טורבו — טנדר עם הלוגו עומד בתא 3, עם החזית לרחוב
    if (!museum) k.park('annex', fr, U0 + bw * 2.5 - 0.2, vv + 0.6, wrap(fr.h), 'pickup', y0);
    k.detail('annex', () => {
      yard.tires(k, fr, U1 - 1.8, VB + 0.8, 3, y0); yard.toolcart(k, fr, U0 + bw + 0.9, VB + 0.7, y0); for (let j = 0; j < 2; j++) k.cyl(fr, U0 + 0.8 + j * 0.75, VB + 0.7, y0, 0.3, 0.3, 0.9, 9, j ? '#c8312b' : '#1f5fa8');
      yard.planter(k, fr, U0 + 0.9, V1 + 0.75, 1.5, 0.6, 1); yard.planter(k, fr, U1 - 0.9, V1 + 0.75, 1.5, 0.6, 2); if (!museum) yard.flagpole(k, fr, U1 + 0.2, V1 + 0.7, 0, 8);
    });
    // ערימות צמיגים בתא 3
    for (let i = 0; i < 4; i++) k.cyl(fr, U1 - 0.9, VB + 0.9, y0 + i * 0.26, 0.36, 0.36, 0.24, 12, '#1d1f22');
    k.info.parts.push('annex');
    k.info.bays = (k.info.bays || 0) + 3;
  }

  // ---------- מתקן הרמה (2 עמודים, זרועות ופלטפורמה נעה) ----------
  // slot — המתקן שיוסף מרכיב במשימה g2: העמודים, הזרועות והרכב מוסתרים יחד (holdLift) עד שהוא מורכב
  function addLift(k, fr, u, v, y0, carColor, H0 = 1.6, { slot = false, type = null } = {}) {
    const kind = type || ['sedan', 'hatch', 'crossover', 'minivan'][k.anim.length % 4];
    if (!slot) for (const s of [-1, 1]) { k.box(fr, u + s * 1.45, v, y0, 0.32, 0.5, 3.6, '#d9b52c'); k.box(fr, u + s * 1.45, v, y0 + 3.6, 0.42, 0.6, 0.12, '#3a3f44'); }
    // הזרועות והרכב שעליהן — רשת אחת שעולה ויורדת
    const g = new Geo(2048); liftArms(g);
    if (slot) addCar(g, kind, carColor, { x: 0, y: 0.16, z: 0, yaw: 0, lod: 1, map: carKind }); else yard.parkedCar(g, kind, carColor, 0, 0.16, 0, 0);
    const moving = new THREE.Mesh(g.build(), MATS.facade); moving.userData.shadow = false; // בתוך האולם — בלי צל
    placeIn(moving, fr, u, v, y0, Math.PI);
    const id = 'lift' + k.statics.length; k.solid(fr, id, u - 1.65, v - 2.3, u + 1.65, v + 2.3, 3.6, y0);
    const baseY = moving.position.y;
    k.moving(moving, (T) => { const c = ((slot ? T - liftT0 + 5 : T) % 28) / 28; const up = c < 0.12 ? c / 0.12 : c < 0.8 ? 1 : c < 0.92 ? 1 - (c - 0.8) / 0.12 : 0; moving.position.y = baseY + up * H0; });
    if (slot) {
      const pg = new Geo(256); for (const s of [-1, 1]) { pg.box(s * 1.45, 0, 0, 0.32, 0.5, 3.6, 0, col('#d9b52c'), P0); pg.box(s * 1.45, 3.6, 0, 0.42, 0.6, 0.12, 0, col('#3a3f44'), P0); pg.box(s * 1.45, 1.1, -0.36, 0.36, 0.2, 0.7, 0, col('#c8312b'), P0); pg.box(s * 1.45, 1.6, -0.48, 0.1, 0.05, 0.1, 0, col('#4cd17b'), P0); }
      pg.box(0, 3.72, 0, 2.9, 0.24, 0.1, 0, col('#3a3f44'), P0); // כמו המתקן שמרכיבים (ch7_garage.js · BUILD.lift)
      const posts = new THREE.Mesh(pg.build(), MATS.facade); posts.userData.shadow = false; posts.userData.liftPosts = true; placeIn(posts, fr, u, v, y0, Math.PI); k.moving(posts, () => {});
      k.liftSlot = { objs: [moving, posts], st: k.statics[k.statics.length - 1] };
    }
    k.info.parts.push('lift');
  }
  function placeIn(obj, fr, u, v, y, ang) { const [x, z] = fr.p(u, v); obj.position.set(x, y, z); obj.rotation.y = fr.rotY + ang; }
  // ---------- מכונאים (סרבל כחול־טורבו) שעובדים ----------
  function addMechanics(k, fr, list, y0) {
    for (const [u, v, ang, c] of list) { const [x, z] = fr.p(u, v); k.person({ role: 'work', suit: c, at: [x, z], yaw: wrap(fr.h + Math.PI - ang), y: Math.max(H(x, z), y0) }); }
    k.info.parts.push('crew' + list.length);
  }
  function glassMat() {
    if (!MATS.glass) MATS.glass = new THREE.MeshStandardMaterial({ color: 0xbfe6f7, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.32, depthWrite: false });
    return MATS.glass;
  }

  // ---------- שלב 3: הסניף — תחנת החילוץ ----------
  function buildBranch(k, v) {
    const E90 = Math.PI / 2;
    const b = v.branch, fr = frame(b.x, b.z, b.heading);
    const hu = b.w / 2, hv = b.d / 2;
    k.pad(fr, -hu, -hv, hu, hv, '#45494e', K.ASPHALT, 0.06);
    k.pad(fr, -hu + 1, -1, hu - 1, hv, '#9a9e9f', K.CONCRETE, 0.08);
    // הבניין: 34×24 מ', גובה 8.5 — 4 תאים בחזית (דלתות פתוחות) + חדר כוננות בצד (גדול מהמוסך המורחב: 816 מ"ר מול 800)
    const hall = serviceHall(k, fr, {
      id: 'branch', lot: 'branch', U0: -17, U1: 11, V0: -25, V1: -1, HH: 8.5, DH: 5.2, title: 'טורבו · תחנת חילוץ', tw: 21, th: 2.3, solar: 13, wall: '#eef3f6',
      bays: [{ no: 1, name: 'גרר', kind: 'lift', color: '#f5b700' }, { no: 2, name: 'אמבולנס', kind: 'car', color: '#f1f1ee' }, { no: 3, name: 'שירות דרכים', kind: 'lift', color: '#2f7fd1' }, { no: 4, name: 'קבלת רכב גרור', kind: 'empty' }],
      crew: [[0, 1.5, -3, -1.2], [1, -1.4, 0.5, 0.8], [2, 1.5, -4, -1.3]],
    });
    const y0 = hall.y0, yb = hall.yb;
    // חדר הכוננות: u 11..17 — חלון גדול, מפת העיר על הקיר ומכשירי קשר
    const U0 = 11, U1 = 17, V0 = -25, V1 = -1, HH = 8.5;
    const c1 = fr.p(U0, V1), c2 = fr.p(U1, V1), c3 = fr.p(U1, V0), c4 = fr.p(U0, V0);
    k.face(c1, c2, yb, y0 + HH, '#eef3f6'); k.face(c2, c3, yb, y0 + HH, '#eef3f6', [K.RIBBON, 31, 3.4, 0], 6); k.face(c3, c4, yb, y0 + HH, '#eef3f6');
    flatPoly(k.geo, [c1, c2, c3, c4], y0 + HH, col('#c9c3b8'), [K.ROOF, 33, 3, 0]);
    // חלון גבוה (חלוקה אנכית בלבד) ומתחתיו דלת זכוכית מוארת — נכנסים בה (growth/frames.js)
    k.box(fr, 14, V1 + 0.06, y0 + 4.4, 4.6, 0.08, 2.0, '#3d5a6e', [K.CARGLASS, 0, 3, 0]); for (const e of [-1.15, 0, 1.15]) k.box(fr, 14 + e, V1 + 0.1, y0 + 4.4, 0.08, 0.08, 2.0, '#e8ecee');
    k.box(fr, 14, V1 + 0.05, y0 - 0.4, 1.9, 0.08, 3.1, '#1d2a35'); k.sign(fr, 14, V1 + 0.1, y0 - 0.05, 1.86, 2.75, art.lobbyDoor, 0, [0.72, 0.18], 256); for (const e of [-1, 1]) { k.box(fr, 14 + e * 0.98, V1 + 0.12, y0 - 0.3, 0.12, 0.16, 3.05, yard.Y.gold, yard.IN); k.box(fr, 14 + e * 1.95, V1 + 0.06, y0 + 0.7, 1.5, 0.08, 2.0, '#3d5a6e', [K.CARGLASS, 0, 3, 0]); } yard.entry(k, fr, 14, V1, y0, 2.72, 1.9, { off: 2 });
    k.sign(fr, 14, V1 + 0.14, y0 + 3.4, 4.4, 0.6, signDraw('חדר כוננות', { grad: false, size: 44 }), 0, [0.15, 0.8], 512);
    k.solid(fr, 'branch-room', U0, V0, U1, V1, HH, yb);
    yard.ring(k, fr, U0, V0, U1, V1, y0 + HH - 1.95, 1.95, 0.14, yard.Y.navy); yard.ring(k, fr, U0, V0, U1, V1, y0 + HH, 0.34, 0.3, yard.Y.gold, yard.IN);
    // חניית הגרר והאמבולנס (קווים) + עמוד שלט ליד הרחוב
    for (let i = 0; i < 4; i++) k.line(fr, 3 + i * 4.6, 8, 3 + i * 4.6, 16.6, 0.15, '#f4f1ea');
    // עמוד השלט בקצה המגרש: מול הגרר של g3 (‎-14, 6) נשאר מסלול יציאה פנוי של 6 מ' עד הרחוב
    { const py = k.hy(fr, -16.9, 21); k.box(fr, -16.9, 21, py - 0.2, 1.1, 0.7, 8.6, yard.Y.navy); k.box(fr, -16.9, 21, py + 8.4, 1.5, 1.0, 0.25, C.gold, yard.IN); k.solid(fr, 'branch-pylon', -17.5, 20.6, -16.3, 21.4, 8, py);
      const d = art.brand('טורבו', 'חילוץ · גרירה · 24/7'); k.box(fr, -16.9, 21, py + 5.2, 5.2, 0.94, 2.6, yard.Y.navy); k.sign(fr, -16.9, 21.49, py + 5.35, 5, 2.3, d, 0, [0.5, 0.42], 512); k.sign(fr, -16.9, 20.51, py + 5.35, 5, 2.3, d, Math.PI, [0.5, 0.42], 512); }
    k.detail('branch', () => {
      yard.hedge(k, fr, -17.4, 2, -17.4, 23, 0.9, 0.7, 1); yard.hedge(k, fr, 17.5, 1, 17.5, 23, 0.9, 0.7);
      yard.flagpole(k, fr, -8.6, 23.4, 0, 8); yard.flagpole(k, fr, -5.4, 23.4, 1, 8); yard.mast(k, fr, -16.2, 3, 8, 1); yard.mast(k, fr, 16.6, 4, 8, 1);
      yard.planter(k, fr, 11.8, 1.2); yard.planter(k, fr, 16.2, 1.2, 1.8, 0.9, 2);
      yard.tires(k, fr, -16.3, 0.2, 5); yard.tires(k, fr, -15.4, 0.3, 3); yard.tires(k, fr, 4, 0, 4); yard.toolcart(k, fr, -9.95, 0.1, y0);
      for (const u of [-10.9, -7.1]) yard.cone(k, fr, u, 13.6);
      yard.tree(k, fr, -16.6, 12, 5, 2);
      k.park('branch', fr, -9, 14.2, wrap(fr.h), 'heavytow');
      // ציוד החילוץ: נגרר תאורה, מחסומים, ארגזים, גנרטור; גדר חיה ועצים לאורך הרחוב
      yard.hedge(k, fr, -17, 24.4, -10.4, 24.4, 0.8, 0.8, 1); yard.hedge(k, fr, -3.4, 24.4, 11, 24.4, 0.8, 0.8, 2); yard.tree(k, fr, 10.2, 22.8, 4.8, 4); for (const u of [-1.5, 4]) yard.planter(k, fr, u, 22, 2.4, 0.9, u < 0 ? 1 : 2);
      for (const [u, vv, c] of [[6.4, 21.6, '#c8312b'], [8.5, 21.6, '#1f5fa8'], [6.4, 20.1, '#d9a318']]) { const y = k.hy(fr, u, vv) + 0.08; k.box(fr, u, vv, y, 1.9, 1.2, 1.15, c, [K.LOUVER, 0, 3, 0], { topPar: P0 }); k.box(fr, u, vv, y + 1.15, 2, 1.3, 0.1, '#23282d'); k.solid(fr, 'crate' + vv, u - 1, vv - 0.65, u + 1, vv + 0.65, 1.2, y); }
      { const y = k.hy(fr, 11.8, 19.5) + 0.08; k.box(fr, 11.8, 19.5, y + 0.35, 1.3, 2.2, 0.9, '#d9a318'); k.cyl(fr, 11.8, 19.5, y + 1.25, 0.07, 0.05, 4.2, 6, '#8f989f'); k.box(fr, 11.8, 19.5, y + 5.4, 1.7, 0.2, 0.75, '#23282d'); for (const e of [-0.42, 0.42]) k.box(fr, 11.8 + e, 19.62, y + 5.48, 0.7, 0.06, 0.6, '#fff2cf', [K.LAMP, 0, 3, 0]); k.solid(fr, 'lighttower', 11.1, 18.3, 12.5, 20.7, 2, y); }
      for (let i = 0; i < 4; i++) { const u = -4.2 + i * 2, y = k.hy(fr, u, 21.3) + 0.08; if (i > 1) continue; k.box(fr, u - 4, 21.3, y, 1.7, 0.45, 0.8, i % 2 ? '#e8402a' : '#f3f5f6'); }
      yard.guest(k, fr, 4.6, 19.8, wrap(fr.h + E90), 'suv', '#dfe3e6');
    });
    // סימון הרחבה: פס עצירה לפני התאים, קו צהוב היקפי, חצים, מספרי חניה
    k.line(fr, -16.6, 5.2, 11, 5.2, 0.2, '#f2c230'); k.line(fr, -16.4, 23, 11.4, 23, 0.16, '#f2c230'); for (let i = 0; i < 4; i++) k.ground(fr, [3.4, 7, 10.6, 14.5][i], 17.4, 1.3, 1, art.word(String(i + 1), '#ffd34a'), 64, 0);
    k.ground(fr, 14.4, 20.6, 1.5, 3.4, art.arrow(), 64, Math.PI); for (let i = 0; i < 6; i++) k.line(fr, -16.6 + i * 1.1, 11.2, -15.6 + i * 1.1 - 0.4, 12.6, 0.16, '#f2c230');
    k.ground(fr, -3, 18.5, 9, 5, art.paintLogo, 512);
    { const w = (u, v) => fr.p(u, v); k.person({ path: [w(-6, 3), w(-6, 15), w(-7, 15), w(-7, 3)], suit: '#b23a22', vest: '#f0c419' }); k.person({ role: 'stand', at: w(3, 17.3), yaw: 0.6, suit: '#22466a', vest: '#f07a19' }); }
    k.info.parts.push('branch');
    k.info.bays = (k.info.bays || 0) + 4;
    // r4-gfx-inside2: הצי של טורבו — 3 חונים ורביעי שיוצא לעבודות
    k.info.parkBranch = [[3.4, 12.6, 'pickup'], [7, 12.6, 'ambulance'], [10.6, 12.6, 'tow']].map(([u, vv, kind]) => { k.park('branch', fr, u, vv, wrap(fr.h), kind); const [x, z] = fr.p(u, vv); return { x, z, heading: wrap(fr.h) }; });
    for (const u of [1.4, 16.8]) k.line(fr, u, 8, u, 16.6, 0.15, '#f4f1ea');
    k.departs.push({ site: 'branch', fr, u: 14.5, v: 12.6, kind: 'tow', via: [[14.5, hv - 6], [14.5, hv + 2]] });
  }

  // ---------- אולם שירות: תאים עם דלתות פתוחות בחזית (V1), רצפה ממוספרת, מתקנים, רכבים, תא צבע, מכונאים, מדפים וקיר כלים ----------
  // opt: {id, U0,U1,V0,V1, HH, DH, title, wall, bays:[{no, name, kind:'lift'|'car'|'paint'|'empty', color, hood}], crew:[[bay, du, dv, ang]]}
  function serviceHall(k, fr, o) {
    const { U0, U1, V0, V1, HH } = o, DH = o.DH || 5.6;
    const s = k.span(fr, U0, V0, U1, V1), y0 = s.hi + 0.07, yb = s.lo - 0.6;
    const wc = o.wall || '#eef1f3', wc2 = '#d9dde0';
    // edges — הגבולות בין התאים (ברירת מחדל: שווים; הפתחים שנכנסים בהם — growth/frames.js)
    const nb = o.bays.length, E = o.edges || o.bays.map((_, i) => U0 + ((U1 - U0) * i) / nb).concat([U1]), DWs = o.bays.map((_, i) => Math.min(8.2, E[i + 1] - E[i] - 1.4)), mid = (i) => (E[i] + E[i + 1]) / 2;
    const c1 = fr.p(U0, V1), c2 = fr.p(U1, V1), c3 = fr.p(U1, V0), c4 = fr.p(U0, V0);
    k.face(c2, c3, yb, y0 + HH, wc, [K.RIBBON, 51, 4.5, 0], 6); k.face(c3, c4, yb, y0 + HH, wc, P0, 1); k.face(c4, c1, yb, y0 + HH, wc, [K.RIBBON, 52, 4.5, 0], 6);
    const vv = (V0 + V1) / 2 + 1.5;
    o.bays.forEach((b, i) => {
      const um = mid(i), pierA = E[i], DW = DWs[i], bw = E[i + 1] - E[i], pierB = um - DW / 2;
      k.face(fr.p(pierA, V1), fr.p(pierB, V1), yb, y0 + HH, wc);
      k.face(fr.p(um + DW / 2, V1), fr.p(E[i + 1], V1), yb, y0 + HH, wc);
      k.face(fr.p(pierB, V1), fr.p(um + DW / 2, V1), y0 + DH, y0 + HH, wc);
      k.box(fr, um, V1 + 0.05, y0 + DH - 0.05, DW + 0.4, 0.2, 0.25, b.kind === 'paint' ? '#3f8f5a' : C.gold, yard.IN); // מסגרת זוהרת מעל כל דלת
      k.box(fr, um, V1 - 0.15, y0 + DH, DW, 0.35, 0.5, '#aeb4ba', [K.LOUVER, 0, 3, 0]);                               // הדלת מגוללת למעלה
      if (b.no != null) k.sign(fr, um, V1 + 0.18, y0 + DH + 0.28, 1.7, 1.15, art.plate(String(b.no)), 0, [0.35, 0.8], 128);
      else k.sign(fr, um, V1 + 0.18, y0 + DH + 0.28, 4.2, 1.15, art.plate(b.name), 0, [0.35, 0.8], 256);
      k.solid(fr, o.id + '-pier' + i, pierA, V1 - 0.4, pierB, V1, HH, yb);
      k.solid(fr, o.id + '-pierb' + i, um + DW / 2, V1 - 0.4, E[i + 1], V1, HH, yb);
      if (i > 0) k.line(fr, pierA, V0 + 6, pierA, V1 - 0.3, 0.16, '#f2c230', 0.12);
      if (b.no != null) k.floorSign(fr, um, V1 - 2.2, y0 + 0.07, Math.min(3.4, bw - 1), 1.7, numDraw(b.no, b.name));
      // מסגרת אור סביב הפתח, וחץ צבוע פנימה — כאן נכנסים
      if (b.kind !== 'paint') { for (const e of [-1, 1]) k.box(fr, um + e * (DW / 2 + 0.02), V1 + 0.06, y0 + 0.05, 0.16, 0.2, DH - 0.1, yard.Y.gold, yard.IN); yard.entry(k, fr, um, V1, y0, 0, 3, { sign: false, off: 2.6 }); }
      if (b.kind === 'lift') addLift(k, fr, um, vv, y0, b.color || '#c8312b', 1.7);
      else if (b.kind === 'car') { const [x, z] = fr.p(um, vv); k.solid(fr, o.id + '-car' + i, um - 1, vv - 2.4, um + 1, vv + 2.4, 1.5, y0); k.detail(o.lot, () => yard.parkedCar(k.geo, ['suv', 'minivan', 'sedan', 'pickup'][i % 4], b.color || '#2f7fd1', x, y0, z, -fr.h)); }
      else if (b.kind === 'paint') {
        // תא הצבע: תא סגור עם דלתות זכוכית ותאורה ירוקה, ארובות על הגג
        k.box(fr, um, vv, y0, DW - 0.4, 11, 4.8, '#e9eef1', P0);
        k.box(fr, um, vv + 5.52, y0 + 0.2, DW - 1.2, 0.06, 4.0, '#5f93ad', [K.CARGLASS, 0, 3, 0]);
        k.box(fr, um, vv + 5.5, y0 + 4.4, DW - 1.2, 0.1, 0.25, '#7fe0a0', G);
        for (const du of [-1.4, 1.4]) k.cyl(fr, um + du, vv, y0 + HH, 0.35, 0.35, 2, 10, '#9aa1a6');
        k.solid(fr, o.id + '-paint', um - (DW - 0.4) / 2, vv - 5.5, um + (DW - 0.4) / 2, vv + 5.5, 4.8, yb);
      }
    });
    { const e = o.entry != null ? o.entry : Math.floor(nb / 2); for (const i of [].concat(e)) k.sign(fr, mid(i), V1 + 0.2, y0 + DH - 1.15, 3.6, 0.9, art.plate('כניסה', { bg: '#0f7a45', fr: '#ffffff', fg: '#ffffff' }), 0, [0.5, 0.5], 256); }
    const crew = (o.crew || []).map(([bi, du, dv, ang]) => [mid(bi) + du, vv + dv, ang, '#2d5f8a']);
    if (crew.length) addMechanics(k, fr, crew, y0);
    // פנים: רצפת בטון, קירות פנימיים, מדפי חלקים לאורך הקיר האחורי, פסי אור בתקרה
    k.box(fr, (U0 + U1) / 2, (V0 + V1) / 2, y0 - 0.02, U1 - U0 - 0.6, V1 - V0 - 0.6, 0.05, '#8f979c');
    k.face(fr.p(U0 + 0.3, V0 + 0.3), fr.p(U1 - 0.3, V0 + 0.3), y0, y0 + HH - 0.3, '#c3cbd0', yard.IN);
    k.face(fr.p(U0 + 0.3, V1 - 0.3), fr.p(U0 + 0.3, V0 + 0.3), y0, y0 + HH - 0.3, '#aab4bb', yard.IN); k.face(fr.p(U1 - 0.3, V0 + 0.3), fr.p(U1 - 0.3, V1 - 0.3), y0, y0 + HH - 0.3, '#aab4bb', yard.IN);
    k.face(fr.p(U1 - 0.3, V1 - 0.3), fr.p(U0 + 0.3, V1 - 0.3), y0 + DH, y0 + HH - 0.3, wc2);
    for (let u = U0 + 2.5; u < U1 - 2.5; u += 4) { k.box(fr, u, V0 + 1.0, y0, 3.4, 1.0, 2.6, '#3b5e7d', [K.LOUVER, 0, 3, 0]); k.box(fr, u, V0 + 1.0, y0 + 2.6, 3.4, 1.0, 0.04, '#e0a020'); }
    for (let i = 0; i < nb; i++) k.box(fr, mid(i), (V0 + V1) / 2, y0 + HH - 0.5, 0.35, V1 - V0 - 4, 0.08, '#fff8e6', G);
    flatPoly(k.geo, [c1, c2, c3, c4], y0 + HH, col('#bdb8ae'), [K.ROOF, 53, 3, 0]);
    k.box(fr, (U0 + U1) / 2, (V0 + V1) / 2, y0 + HH - 0.35, U1 - U0 - 0.6, V1 - V0 - 0.6, 0.05, '#7d8890', yard.IN, { bottom: true, noTop: true }); // תקרה
    for (let q = V0 + 5; q < V1 - 2; q += 6) k.box(fr, (U0 + U1) / 2, q, y0 + HH - 0.75, U1 - U0 - 0.8, 0.25, 0.4, '#e3e7e9', yard.IN, { bottom: true, noTop: true }); // קורות
    // קו המותג: פס כהה בראש הקיר, כרכוב זהב מאיר, בסיס כהה, ועמודי הדלתות בצהוב־כהה
    yard.ring(k, fr, U0, V0, U1, V1, y0 + HH - 1.95, 1.95, 0.14, yard.Y.navy); yard.ring(k, fr, U0, V0, U1, V1, y0 + HH, 0.34, 0.3, yard.Y.gold, yard.IN);
    k.box(fr, (U0 + U1) / 2, V0 - 0.06, yb, U1 - U0, 0.12, y0 - yb + 0.9, yard.Y.navy); for (const u of [U0 - 0.06, U1 + 0.06]) k.box(fr, u, (V0 + V1) / 2, yb, 0.12, V1 - V0, y0 - yb + 0.9, yard.Y.navy);
    for (let i = 0; i <= nb; i++) { const a = i ? mid(i - 1) + DWs[i - 1] / 2 : U0, b = i < nb ? mid(i) - DWs[i] / 2 : U1, u = (a + b) / 2, ww = b - a; k.box(fr, u, V1 + 0.05, yb, ww + 0.04, 0.16, y0 - yb + 1.3, yard.Y.navy); k.box(fr, u, V1 + 0.05, y0 + 1.3, ww + 0.04, 0.16, 0.16, yard.Y.gold); }
    if (o.title) k.sign(fr, (U0 + U1) / 2, V1 + 0.32, y0 + HH - 2.15, o.tw || Math.min(26, (U1 - U0) * 0.6), o.th || 2.5, art.brand(o.title), 0, [0.5, 0.42], 1024);
    if (o.solar) { yard.solar(k, fr, U0 + 3, V0 + 3, U0 + 3 + o.solar, V1 - 5, y0 + HH); yard.rooftop(k, fr, [[U1 - 6, V0 + 5], [U1 - 6, V0 + 9], [U1 - 12, V0 + 5, 3.2, 2]], y0 + HH); }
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
  function* buildCompound(k, v) {
    const L = v.lot, fr = frame(L.x, L.z, L.heading || 0);
    const hu = L.w / 2, hv = L.d / 2;
    const hq = v.stage >= 5;
    const hqBuild = v.build && v.build.stage === 5;
    const real = L.x === 1640; // המגרש שנבחר (A): כביש גישה אל רחוב הגויאבה, ושלט העיר שמאחור
    if (hq) k.pad(fr, -hu, -hv, hu, hv, '#70777d', K.CONCRETE, 0.06, 7); else k.pad(fr, -hu, -hv, hu, hv, '#3e4247', K.ASPHALT, 0.06, 7);
    k.pad(fr, -66, -14, 10, hq ? -4 : 10, hq ? '#a9adae' : '#9a9e9f', K.CONCRETE, 0.085, 5); // הרחבה מול האולם
    fence(k, fr, hu, hv, hq ? [[-15.5, 15.5], [-50, -42]] : [[-20.5, 20.5]]);
    if (real) { driveway(k, fr, L, hv); cityBillboard(k); }
    // ---- האולם הראשי: 8 תאים + תא צבע (9 פתחים), דלתות פתוחות ----
    const NAMES = ['תיקון ושדרוגים', 'שירות', 'קבלת רכב גרור', 'צמיגים וחישוקים', 'מנוע וגיר', 'חשמל רכב', 'פחחות', 'בדיקת רישוי'];
    const hall = serviceHall(k, fr, {
      id: 'hall', lot: 'compound', U0: -66, U1: 10, V0: -42, V1: -14, HH: 9.5, DH: 5.8, title: 'צוות טורבו · המוסך', th: 2.7, solar: hq ? 26 : 0,
      bays: NAMES.map((n, i) => ({ no: i + 1, name: n, kind: i % 2 === 0 ? 'lift' : 'car', color: ['#c8312b', '#2f7fd1', '#f1f1ee', '#f5b700', '#15181c', '#1f8a70', '#e06a1a', '#6e1f2b'][i] })).concat([{ no: null, name: 'תא צבע', kind: 'paint' }]),
      crew: [[0, 1.6, -4, -1.3], [1, 0, 0.5, Math.PI], [2, -1.6, -5, 1.2], [5, 1.8, -2, -1.6], [6, -1.4, 0.5, 0.4]],
    });
    const y0 = hall.y0;
    yield;
    if (hq) k.ground(fr, -8, -29, 30, 11, art.roofLogo, 640, Math.PI, [0.3, 0.45], 0, y0 + 9.5 + 0.14);
    // ---- המשרד והקבלה (שלב 4) / המגדל (שלב 5) ----
    if (hq || hqBuild) buildTower(k, fr, hq ? 1 : v.build.t, !hq);
    else buildOffice(k, fr);
    yield;
    // ---- חניית הצי: הגדולים מול הכניסה. [u, v, כיוון (0 = אל הרחוב, 1 = אל שדרת הכניסה), דגם] ----
    const E = Math.PI / 2;
    const SLOTS = hq ? [
      [-20.4, 14.4, E, 'heavytow'], [-20.4, 18.6, E, 'truck'], [-20.4, 22.8, E, 'truck'], [-20.4, 27, E, 'light'], [-20.4, 31.2, E, 'truck'], [-20.4, 35.4, E, 'tow'], [-20.4, 39.6, E, 'bus'],
      [24.25, 8.1, 0, 'truck'], [29.75, 8.1, 0, 'tow'], [35.25, 8.1, 0, 'light'],
      [18.75, -8, 0, 'ambulance'], [24.25, -8, 0, 'pickup'], [51.75, -8, 0, 'van'], [57.25, -8, 0, 'taxi'], [62.75, -8, 0, 'pickup'],
    ] : [
      [24.25, 10, 0, 'truck'], [29.75, 10, 0, 'heavytow'], [35.25, 10, 0, 'truck'], [40.75, 10, 0, 'light'],
      [40.75, -8, 0, 'van'], [46.25, -8, 0, 'ambulance'], [51.75, -8, 0, 'tow'], [57.25, -8, 0, 'pickup'],
    ];
    k.info.parkCompound = [];
    k.detail('compound', () => SLOTS.forEach(([u, vv, a, kind], n) => {
      const h = wrap(fr.h + a); k.park('compound', fr, u, vv, h, kind, undefined, a > 0 && vv > 30); // הקרובים לשער — בפירוט מלא
      const [x, z] = fr.p(u, vv); k.info.parkCompound.push({ x, z, heading: h });
      if (a) k.ground(fr, u + 6.6, vv, 1.5, 1.1, art.word(String(n + 1), '#ffd34a'), 96, 0);
    }));
    yield;
    k.info.fleetParked = k.info.parkCompound.length + (hq ? 1 : 0); // + המובילית
    k.departs.push({ site: 'compound', fr, u: 18.75, v: 10, kind: hq ? 'truck' : 'tow', via: [[18.75, 16], [8, 27], [7, hv - 6], [7, hv + 2]] });
    // נתיב היציאה הפנוי (5 מ' לפחות) מחניית הצי אל הכביש — למשימות הסיפור (שיירה של 8 כלים)
    { const via = [[36, 1], [12, 1], [7, 6], [7, hv - 6], [7, hv + 2]].map(([u, v]) => { const [x, z] = fr.p(u, v); return { x, z }; }); k.info.exitPath = via.concat(roadOut(via[via.length - 1], fr).map((p) => ({ x: p.x, z: p.z }))); }
    // ---- סימון: מקומות החניה, שדרת הכניסה (קו מפריד, חיצים), מעבר חציה, קווי עצירה ----
    const slotLines = (list, half, len) => { for (const u of list) k.line(fr, u, half - len / 2, u, half + len / 2, 0.15, '#f4f1ea'); };
    slotLines([16, 21.5, 27, 32.5, 38].concat(hq ? [] : [43.5]), 10, 9); slotLines(hq ? [16, 21.5, 27, 49, 54.5, 60, 65.5] : [38, 43.5, 49, 54.5, 60], -8, 8.4);
    for (const e of [-12.6, 12.6]) k.line(fr, e, hq ? 11 : 13, e, hv - 1.5, 0.18, '#f2c230');
    for (let q = 14; q < hv - 5; q += 5) k.line(fr, 0, q, 0, q + 2.4, 0.15, '#f4f1ea');
    k.ground(fr, -6.5, 37, 1.7, 4.2, art.arrow(), 96, 0); k.ground(fr, 6.5, 33, 1.7, 4.2, art.arrow(), 96, Math.PI); k.ground(fr, -6.5, 31.5, 6.4, 2, art.word('כניסה'), 256, 0); k.ground(fr, 6.5, 38.5, 6.4, 2, art.word('יציאה'), 256, Math.PI);
    for (let i = 0; i < 12; i++) k.line(fr, -11 + i * 2, hv - 3.4, -11 + i * 2, hv - 0.8, 0.9, '#f4f1ea');
    if (hq) { // פסי הכוונה צבעוניים מהשער אל היעדים, והכיתוב לאורכם
      for (const [c, L] of [['#f2a900', [[-9.6, 29], [-9.6, 11], [-13, 6.4], [-28, -1], [-28, -7]]], ['#3fae62', [[-10.4, 29], [-10.4, 11], [-14.8, 3.7], [-34, 3.7], [-34, 4.4]]], ['#3a86d8', [[9.8, 29], [9.8, 10], [14, 4.4], [45, 4.4], [45, 16]]]]) for (let i = 0; i + 1 < L.length; i++) k.line(fr, ...L[i], ...L[i + 1], 0.42, c, 0.1);
      k.ground(fr, -15.5, 0.2, 5, 1.7, art.word('מוסך', '#ffc21a'), 192, 0); k.ground(fr, -27.5, 5.3, 5, 1.5, art.word('טעינה', '#7fe0a0'), 192, 0); k.ground(fr, 28, 3.1, 7, 1.5, art.word('שירות מהיר', '#8fc4ff'), 256, 0);
    }
    k.ground(fr, 0, hq ? 19.5 : 21, hq ? 17 : 12, hq ? 10.5 : 7.4, art.paintLogo, hq ? 768 : 512, 0, [0.16, 0.35]);
    const w = (a, b) => fr.p(a, b);
    if (!hq) {
      yard.gate(k, fr, hv, 13.4, false);
      { const py = k.hy(fr, 21.5, hv - 2); k.box(fr, 21.5, hv - 2, py - 0.3, 1.2, 1.0, 11, yard.Y.navy); k.solid(fr, 'pylon', 20.8, hv - 2.6, 22.2, hv - 1.4, 11, py); pylonSign(k, fr, 21.5, hv - 2, py + 6.2, 5.6, 3.6); k.box(fr, 21.5, hv - 2, py + 10.7, 1.6, 1.4, 0.3, C.gold, yard.IN); }
      k.detail('compound', () => {
        yard.hedge(k, fr, 21, hv + 0.8, 70, hv + 0.8, 1.05, 1.0, 1); yard.hedge(k, fr, -70, hv + 0.8, -21, hv + 0.8, 1.05, 1.0, 2);
        for (let i = 0; i < 6; i++) yard.tree(k, fr, -68, 38 - i * 11, 5.2 + (i % 3) * 0.6, i); for (let i = 0; i < 4; i++) yard.tree(k, fr, 68, 38 - i * 13, 5.4 + (i % 2) * 0.7, i + 2);
        yard.lawn(k, fr, -66, 30, -24, hv - 1.8); for (let i = 0; i < 4; i++) yard.tree(k, fr, -60 + i * 10.5, 36, 5.6 + (i % 2), i + 1);
        for (const [a, b] of [[-14.6, 14], [14.4, 30], [14.4, -5], [-40, 11]]) yard.mast(k, fr, a, b, 9);
        yard.flagpole(k, fr, -17, hv - 2.6, 0); yard.flagpole(k, fr, -20.4, hv - 2.6, 1);
        for (let i = 0; i < 6; i++) { yard.guest(k, fr, -62 + i * 3.4, 20, wrap(fr.h + (i % 3 ? 0 : Math.PI)), ['sedan', 'hatch', 'suv', 'minivan', 'crossover', 'polo'][i], ['#dfe3e6', '#a8202a', '#3a4650', '#2f6fb0', '#f1f1ee', '#7d868d'][i]); }
        // חניון העובדים והלקוחות (כאן ייבנה בשלב 5 אולם השירות המהיר): שתי שורות, מדשאה עם עצים באמצע, ומכולות חלקים
        yard.lawn(k, fr, 27, 29, 58, 33); for (let i = 0; i < 4; i++) yard.tree(k, fr, 30.5 + i * 8, 31, 4.6 + (i % 2) * 0.7, i + 5);
        [[0, 25, 'sedan', '#dfe3e6'], [1, 25, 'suv', '#2f6fb0'], [3, 25, 'minivan', '#7d868d'], [4, 25, 'hatch', '#a8202a'], [6, 25, 'crossover', '#f1f1ee'], [7, 25, 'sedan', '#3a4650'], [1, 37, 'polo', '#e0a020'], [2, 37, 'sedan', '#c9ced2'], [4, 37, 'suv', '#1f5f4a'], [5, 37, 'pickup', '#f1f1ee'], [8, 37, 'crossover', '#2f6fb0']].forEach(([i, b, t, c]) => yard.guest(k, fr, 28.7 + i * 3.4, b, wrap(fr.h + (i % 3 === 1 ? Math.PI : 0)), t, c));
        for (const [a, b, h, c] of [[64, 22, 0, '#d9a318'], [64, 25, 0, '#1f5fa8'], [64, 23.5, 2.6, '#c8312b'], [64, 34, 0, '#1f5fa8']]) { const y = k.hy(fr, a, b) + 0.1 + h; k.box(fr, a, b, y, 6.1, 2.44, 2.55, c, [K.CONTAINER, a + b, 3, 0]); if (!h) k.solid(fr, 'box' + b, a - 3.05, b - 1.25, a + 3.05, b + 1.25, 2.6, y); }
        yardProps(k, fr, y0, false);
      });
      slotLines([27, 30.4, 33.8, 37.2, 40.6, 44, 47.4, 50.8, 54.2, 57.6], 25, 5.4); slotLines([27, 30.4, 33.8, 37.2, 40.6, 44, 47.4, 50.8, 54.2, 57.6], 37, 5.4);
      slotLines([-63.7, -60.3, -56.9, -53.5, -50.1, -46.7, -43.3], 20, 5.4);
      k.person({ path: [w(-60, -9), w(-34, -9), w(-34, -7.5), w(-60, -7.5)], suit: '#22466a', vest: '#f0c419' }); k.person({ path: [w(17, 3.5), w(44, 3.5), w(44, 2.4), w(17, 2.4)], suit: '#b23a22', cap: '#22466a' });
      k.person({ role: 'stand', at: w(14.8, 36), yaw: 0.3, suit: '#22466a', vest: '#f07a19' });
    } else {
      yard.gate(k, fr, hv, 13.4, true); yard.booth(k, fr, 17.2, 38.6); yard.barrier(k, fr, 13.1, 41.4, -1); yard.barrier(k, fr, -13.1, 41.4, 1);
      { const py = k.hy(fr, 21.4, hv - 2); k.box(fr, 21.4, hv - 2, py - 0.3, 1.3, 1.1, 15.6, yard.Y.navy); k.solid(fr, 'pylon', 20.7, hv - 2.7, 22.1, hv - 1.3, 14, py); pylonSign(k, fr, 21.4, hv - 2, py + 9.6, 6.4, 4.6); k.box(fr, 21.4, hv - 2, py + 15.2, 1.7, 1.5, 0.3, C.gold, yard.IN); }
      buildShowroom(k, fr); yield; buildBillboard(k, fr, -hu + 2.1, -hv + 11);
      // אולם השירות המהיר (שלב 5): 5 תאים נוספים (9–13) בצד הצפון־מזרחי, הדלתות פונות אל חניית הצי
      const c = fr.p(45, 32.5), fr2 = frame(c[0], c[1], fr.h + Math.PI);
      k.pad(fr2, -21, 10.5, 21, 18, '#a9adae', K.CONCRETE, 0.085, 5);
      const h2 = serviceHall(k, fr2, { id: 'hall2', lot: 'compound', U0: -21, U1: 21, V0: -10, V1: 10.5, HH: 9.5, DH: 5.8, title: 'טורבו · שירות מהיר', tw: 24, solar: 13,
        bays: ['טיפול מהיר', 'צמיגים', 'שמשות', 'מיזוג', 'שטיפה'].map((n, i) => ({ no: 9 + i, name: n, kind: i % 2 ? 'car' : 'lift', color: ['#f5b700', '#2f7fd1', '#15181c', '#f1f1ee', '#1f8a70'][i] })),
        crew: [[0, 1.5, -3, -1.2], [2, -1.5, -3, 1.2], [3, 0, 0.5, Math.PI]] });
      fastBack(k, fr, { U0: 24, U1: 66, V: 42.5, y0: h2.y0, HH: 9.5 });
      k.sign(fr, 23.7, 32.5, h2.y0 + 7.45, 14, 2.2, art.brand('שירות מהיר'), Math.PI / 2, [0.5, 0.42], 512);
      k.ground(fr, 40, 32.5, 24, 9, art.roofLogo, 640, 0, [0.3, 0.45], 0, h2.y0 + 9.5 + 0.14);
      yield;
      // רחבת הלובי והמדשאות
      k.pad(fr, 28.5, -18, 47.5, -3.4, '#c9bfae', K.PAVERS, 0.1, 5);
      k.detail('compound', () => {
        yard.lawn(k, fr, -66, 37.6, -50.5, hv - 1.4); yard.lawn(k, fr, -41.5, 37.6, -27.5, hv - 1.4); k.pad(fr, -50, 36.2, -42, hv + 0.4, '#c9bfae', K.PAVERS, 0.12, 4);
        for (const u of [-63, -54, -38.4, -30.5]) yard.palm(k, fr, u, 41, 7 + (Math.abs(u) % 3) * 0.4, u);
        yard.hedge(k, fr, 24, hv + 0.8, 70, hv + 0.8, 1.05, 1.0, 1); yard.hedge(k, fr, 70.8, hv, 70.8, -10, 1.0, 0.9); yard.hedge(k, fr, -70, hv + 0.8, -50.5, hv + 0.8, 1.05, 1.0, 1); yard.hedge(k, fr, -41.5, hv + 0.8, -30.5, hv + 0.8, 1.05, 1.0, 1); yard.palm(k, fr, 19, hv + 1.4, 7.4, 3); yard.palm(k, fr, -18.6, hv + 1.4, 7.4, 1);
        for (let i = 0; i < 5; i++) yard.tree(k, fr, -68.2, 26 - i * 9, 5.2 + (i % 3) * 0.6, i); for (let i = 0; i < 4; i++) yard.tree(k, fr, 68.2, 16 - i * 9, 5.4 + (i % 2) * 0.7, i + 2);
        for (const [a, b] of [[-14.4, 11.4], [14.6, 33.5], [15.4, 7.4], [-36, 10.6], [-14.6, 43]]) yard.mast(k, fr, a, b, 9.5);
        for (const [i, u] of [-22, -25.4, -28.8].entries()) yard.flagpole(k, fr, u, hv + 1.2, i === 1 ? 1 : 0, 9.5);
        for (const [a, b] of [[30.4, -13.2], [45.6, -13.2]]) yard.planter(k, fr, a, b, 0.9, 3, 1); yard.planter(k, fr, 31, -5, 3, 0.9, 2); yard.planter(k, fr, 45, -5, 3, 0.9, 2);
        for (const b of [25.5, 30, 34.5]) yard.planter(k, fr, 22.5, b, 0.9, 2.6, b < 30 ? 1 : 2);
        // הלקוחות ועמדות הטעינה מאחורי אולם התצוגה, המובילית, השטיפה
        yard.charging(k, fr, -65, 8.1, 4); ['sedan', 'suv', 'hatch'].forEach((t, i) => yard.guest(k, fr, -63.4 + [0, 1, 3][i] * 3.2, 7.4, wrap(fr.h), t, ['#dfe3e6', '#2f6fb0', '#a8202a'][i]));
        ['minivan', 'crossover', 'polo', 'sedan'].forEach((t, i) => yard.guest(k, fr, -50.2 + [0, 1, 2, 4][i] * 3.2, 7.6, wrap(fr.h + (i % 2) * Math.PI), t, ['#3a4650', '#f1f1ee', '#7d868d', '#1f5f4a'][i]));
        yard.transporter(k, fr, -38.4, 0.2, wrap(fr.h + E)); yard.wash(k, fr, 60.5, 6.4, 8);
        [[-57.6, 'suv', '#dfe3e6'], [-49, 'sedan', '#1f5f4a'], [-15.2, 'hatch', '#2f7fd1'], [-6.8, 'crossover', '#a8202a'], [1.6, 'minivan', '#c9ced2']].forEach(([u, t, c], i) => yard.guest(k, fr, u, -7.6, wrap(fr.h + (i % 2 ? Math.PI : 0)), t, c));
        yardProps(k, fr, y0, true);
      });
      slotLines([-65, -61.8, -58.6, -55.4, -52.2, -48.6, -45.4, -42.2, -39, -35.8], 7.6, 5.6);
      for (let i = 0; i <= 7; i++) k.line(fr, -25.6, 12.3 + i * 4.2, -15.2, 12.3 + i * 4.2, 0.16, '#f4f1ea'); k.line(fr, -15.2, 12.3, -15.2, 41.7, 0.22, '#f2c230');
      // העובדים: סיור מול התאים, בין המשאיות, אל הלובי; שומר בשער
      k.person({ path: [w(-62, -9), w(-34, -9), w(-34, -7.4), w(-62, -7.4)], suit: '#22466a', vest: '#f0c419' }); k.person({ path: [w(-14, 13), w(-14, 38), w(-13.4, 38), w(-13.4, 13)], suit: '#b23a22', vest: '#f0c419' });
      k.person({ path: [w(41, -4), w(41, -12), w(42, -12), w(42, -4)], suit: '#3a4650', cap: '#2e241d' }); k.person({ path: [w(-33, 3.4), w(-16, 3.4), w(-16, 9), w(-17, 9), w(-17, 4.4), w(-33, 4.4)], suit: '#22466a', cap: '#c8312b' });
      k.person({ role: 'stand', at: w(14.6, 40.4), yaw: 0.2, suit: '#1b2a38', vest: '#f07a19' }); k.person({ role: 'stand', at: w(-14.6, 25), yaw: 1.2, suit: '#22466a', vest: '#f07a19' }); k.person({ role: 'stand', at: w(-13.6, 25.5), yaw: 4.2, suit: '#5a4632' });
      k.person({ role: 'work', at: w(-47.5, -1.6), yaw: Math.PI, suit: '#b23a22', vest: '#f0c419' });
    }
    k.info.parts.push(hq ? 'hq' : 'compound');
    k.info.hallFloor = y0;
  }
  // חפצי עבודה ליד עמודי האולם: ערמות צמיגים, עגלות כלים, חביות, קונוסים. לא לפני השער שנכנסים בו (u ‎-32…-24)
  function yardProps(k, fr, y0, hq) {
    const P = (i) => -66 + i * (76 / 9); // הקו בין תא לתא
    for (const [i, n] of [[1, 5], [2, 4], [3, 6], [6, 5], [7, 4], [8, 5]]) { yard.tires(k, fr, P(i) - 0.45, -13.2, n, y0); yard.tires(k, fr, P(i) + 0.5, -13.3, n - 2, y0); }
    yard.toolcart(k, fr, P(2) + 1.6, -13.3, y0); yard.toolcart(k, fr, P(7) - 1.7, -13.3, y0);
    for (let j = 0; j < 3; j++) k.cyl(fr, P(3) + 1.5 + j * 0.75, -13.3, y0, 0.3, 0.3, 0.9, 9, ['#1f5fa8', '#c8312b', '#1f5fa8'][j]);
    for (const [a, b] of hq ? [[-46.6, 2.6], [-62.6, 2.4], [-37, 2]] : [[14.6, 25], [15.6, 25]]) yard.cone(k, fr, a, b);
  }
  function pylonSign(k, fr, u, v, y, w, h) {
    const d = art.brand('טורבו', 'צוות טורבו · פתוח 24/7', { mark: false }); k.box(fr, u, v, y - 0.2, w + 0.4, 1.3, h + 0.4, yard.Y.navy);
    k.sign(fr, u, v + 0.67, y, w, h, d, 0, [0.5, 0.42], 512); k.sign(fr, u, v - 0.67, y, w, h, d, Math.PI, [0.5, 0.42], 512);
  }
  // כביש הגישה: מהשער אל סוף רחוב הגויאבה (growth.json: lots.A.drive — שורות [u שמאל, u ימין, v]), עם אבני שפה
  function driveway(k, fr, L, hv) {
    const D = L.drive; if (!D) return;
    const S = []; for (let i = 0; i + 1 < D.length; i++) { const n = Math.max(1, Math.round((D[i + 1][2] - D[i][2]) / 2.2)); for (let j = 0; j < n + (i + 2 === D.length ? 1 : 0); j++) { const f = j / n; S.push([0, 1, 2].map((q) => D[i][q] + (D[i + 1][q] - D[i][q]) * f)); } }
    const N = 6, q = (r, f, e = 0) => { const [x, z] = fr.p(r[0] + (r[1] - r[0]) * f, r[2]); return [x, H(x, z) + 0.12 + e, z]; };
    for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j < N; j++) upQuad(k.gnd, q(S[i], j / N), q(S[i], (j + 1) / N), q(S[i + 1], (j + 1) / N), q(S[i + 1], j / N), col('#62696f'), [K.CONCRETE, 0, 3, 0]);
    for (let i = 0; i + 1 < S.length - 2; i++) for (const f of [0, 1]) { const a = q(S[i], f), b = q(S[i + 1], f); k.geo.beam(a[0], a[1], a[2], b[0], b[1], b[2], 0.26, col('#d5d2ca'), P0); }
    for (let i = 0; i + 1 < S.length; i += 2) { const a = S[i], b = S[i + 1], m = (r) => (r[0] + r[1]) / 2; k.line(fr, m(a), a[2], m(b), b[2], 0.15, '#f4f1ea', 0.16); }
  }
  // גדר היקפית: לוחות רפפה כהים ומעקה עליון צהוב; gates — הפתחים בצד הרחוב
  function fence(k, fr, hu, hv, gates) {
    // ההתנגשות: קטע ארוך אחד בין פתח לפתח
    { const cuts = [-hu]; for (const g of [...gates].sort((a, b) => a[0] - b[0])) cuts.push(g[0], g[1]); cuts.push(hu); for (let i = 0; i < cuts.length; i += 2) k.solid(fr, 'fence-n' + i, cuts[i], hv - 0.1, cuts[i + 1], hv + 0.1, 1.2); }
    k.solid(fr, 'fence-s', -hu, -hv - 0.1, hu, -hv + 0.1, 1.2); for (const e of [-1, 1]) k.solid(fr, 'fence' + e, e * hu - 0.1, -hv, e * hu + 0.1, hv, 1.2);
    const seg = (ua, va, ub, vb) => {
      const L = Math.hypot(ub - ua, vb - va), n = Math.max(1, Math.round(L / 4));
      for (let i = 0; i < n; i++) {
        const um = ua + ((ub - ua) * (i + 0.5)) / n, vm = va + ((vb - va) * (i + 0.5)) / n;
        if (Math.abs(vm - hv) < 0.5 && gates.some((g) => um > g[0] && um < g[1])) continue;
        const ang = Math.atan2(vb - va, ub - ua);
        const [x, z] = fr.p(um, vm), yy = H(x, z);
        k.geo.box(x, yy, z, L / n, 0.06, 0.25, fr.h - ang, col('#5a6068'), P0);
        k.geo.box(x, yy + 1.15, z, L / n, 0.08, 0.1, fr.h - ang, col('#F5B700'), P0);
        k.geo.box(x, yy + 0.25, z, L / n - 0.1, 0.03, 0.9, fr.h - ang, col('#7d858d'), [K.LOUVER, 0, 3, 0]);
      }
    };
    seg(-hu, hv, hu, hv); seg(hu, hv, hu, -hv); seg(hu, -hv, -hu, -hv); seg(-hu, -hv, -hu, hv);
  }
  function buildOffice(k, fr) {
    const o = { U0: 16, U1: 60, V0: -42, V1: -20, HH: 8.2 }, q = k.span(fr, o.U0, o.V0, o.U1, o.V1);
    office(k, fr, { ...o, door: 31.75, y0: q.hi + 0.07, yb: q.lo - 0.6 });
    k.info.parts.push('office');
  }
  function buildTower(k, fr, prog, building) {
    const U0 = 18, U1 = 58, V0 = -42, V1 = -18, FL = 4, NF = 8;
    const s = k.span(fr, U0, V0, U1, V1), y0 = s.hi + 0.07, yb = s.lo - 0.6;
    const nf = building ? Math.max(1, Math.round(NF * prog)) : NF, HH = nf * FL;
    if (!building) tower(k, fr, { door: 38, U0, U1, V0, V1, FL, NF, y0, yb });
    if (building) {
      const c1 = fr.p(U0, V1), c2 = fr.p(U1, V1), c3 = fr.p(U1, V0), c4 = fr.p(U0, V0);
      for (const [a, b, n] of [[c1, c2, 13], [c2, c3, 8], [c3, c4, 13], [c4, c1, 8]]) k.face(a, b, yb, y0 + HH, '#dfe5e8', [K.RIBBON, 71, FL, 2], n);
      flatPoly(k.geo, [c1, c2, c3, c4], y0 + HH, col('#9aa0a6'), [K.ROOF, 72, 3, 0]);
      k.solid(fr, 'tower', U0, V0, U1, V1, HH + 2, yb);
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
    hg.box(0, 1.15, -1.6, 1.6, 1.4, 1.1, 0, col('#2a3b4a'), [K.CARGLASS, 0, 3, 0]);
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
    const o = { U0: -64, U1: -28, V0: 12, V1: 36, HH: 7 }, q = k.span(fr, o.U0, o.V0, o.U1, o.V1), y0 = q.hi + 0.08, um = (o.U0 + o.U1) / 2, vm = (o.V0 + o.V1) / 2;
    showroom(k, fr, { ...o, y0, yb: q.lo - 0.5 });
    // הבמה המסתובבת עם מכונית הדגל (הדגם האמיתי) + ארבע מכוניות על במות נמוכות
    const sg = new Geo(8192); sg.cyl(0, 0, 0, 4.2, 4.2, 0.3, 28, col('#1d2833'), P0); sg.cyl(0, 0.3, 0, 4.25, 4.25, 0.04, 28, col('#e9edf0'), yard.IN, { topPar: yard.IN }); sg.cyl(0, 0.12, 0, 4.3, 4.3, 0.1, 28, col(C.gold), G, { noTop: true });
    addCar(sg, 'sport', '#c8312b', { y: 0.34, lod: 2, map: carKind });
    const stage = new THREE.Mesh(sg.build(), MATS.facade); stage.userData.shadow = false;
    placeIn(stage, fr, um, vm, y0 + 0.12, 0);
    k.moving(stage, (T) => { stage.rotation.y = fr.rotY + T * 0.35; });
    k.detail('compound', () => { [[-13, 5, 'suv', '#f5b700'], [13, 5, 'sedan', '#2f7fd1'], [-13, -5.5, 'crossover', '#e9edf0'], [13, -5.5, 'pickup', '#15181c']].forEach(([du, dv, t, c]) => { const [x, z] = fr.p(um + du, vm + dv); k.box(fr, um + du, vm + dv, y0 + 0.1, 3.4, 6, 0.16, '#262f38', P0, { topPar: yard.IN, topCol: col('#8d979e') }); yard.parkedCar(k.geo, t, c, x, y0 + 0.27, z, -(fr.h + (du > 0 ? -0.5 : 0.5))); }); });
    k.info.parts.push('showroom');
  }
  // שלט החוצות של טורבו מול כביש הטבעת — פרסומת מצוירת משני הצדדים, תאורה מלמעלה
  function buildBillboard(k, fr, u, v) {
    const y = k.hy(fr, u, v);
    for (const dv of [-4, 4]) { k.box(fr, u, v + dv, y - 0.4, 0.7, 0.7, 14, '#5a636b'); k.beam(fr, u, v + dv, y + 6, u, v - dv, y + 13, 0.18, '#5a636b'); }
    k.box(fr, u, v, y + 13.4, 0.7, 18.6, 7.0, yard.Y.navy); k.box(fr, u, v, y + 13.2, 1.3, 18.8, 0.2, C.gold, yard.IN);
    for (const [a, n] of [[-1, 0], [1, 1]]) { k.sign(fr, u + a * 0.38, v, y + 13.65, 18, 6.5, art.billboard(n), -a * Math.PI / 2, [0.55, 0.38], 896); for (const dv of [-6, 0, 6]) { k.beam(fr, u, v + dv, y + 20.4, u + a * 1.7, v + dv, y + 20.9, 0.08, '#5a636b'); k.box(fr, u + a * 1.7, v + dv, y + 20.75, 0.4, 1.2, 0.18, '#fff2cf', [K.LAMP, 0, 3, 0], { bottom: true }); } }
    k.solid(fr, 'billboard', u - 0.5, v - 5, u + 0.5, v + 5, 22, y);
    k.info.parts.push('billboard');
  }
  // שלט החוצות של העיר שמאחורי האולם (bb25) מפנה למתחם גב שחור — מודבקת עליו פרסומת של טורבו
  function cityBillboard(k) {
    const bb = [1603.2, 3096.9, 3.832], [x, z, h] = bb, fx = Math.sin(h), fz = -Math.cos(h), y = H(x, z) + 7.2, b = frame(x - fx * 0.95, z - fz * 0.95, h + Math.PI);
    k.box(b, 0, -0.12, y - 0.1, 12.2, 0.16, 4.8, yard.Y.navy); k.sign(b, 0, 0, y, 11.8, 4.55, art.billboard(1), 0, [0.55, 0.38], 896);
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
    addCar(g, type, paintOf(type), { lod: 2, map: carKind, decals: dec }); skyGlass(g, 0);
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
        e.state = 'driving'; e.s = 0; e.v = 0; e.check = 0; e.st.off = true;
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
        e.car.visible = true; e.state = 'parked'; e.t = 20 + Math.random() * 20; e.st.off = false;
        if (V && V.addStatic) V.addStatic(e.st.pts, e.st.h, e.st.id, e.st.base);
      }
    }
  }

  // חומר שלא נראה — רק מטיל צל (הקופסאות הפשוטות של כלי הצי)
  function shadowMat() { if (!MATS.shadow) { MATS.shadow = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); MATS.shadow.name = 'growth-shadow'; } return MATS.shadow; }
  // השלטים של אתר אחד מתוך הרשת המאוחדת (אותו אטלס, אותו חומר)
  function signsOf(all, board, site) {
    const A = all.geometry.attributes, P = [], N = [], UV = [], EM = [];
    for (const it of board.items) if (it.site === site) { const a = it.start, b = a + it.count; P.push(A.position.array.subarray(a * 3, b * 3)); N.push(A.normal.array.subarray(a * 3, b * 3)); UV.push(A.uv.array.subarray(a * 2, b * 2)); EM.push(A.aEm.array.subarray(a * 2, b * 2)); }
    if (!P.length) return null;
    const cat = (L) => { const o = new Float32Array(L.reduce((n, q) => n + q.length, 0)); let i = 0; for (const q of L) { o.set(q, i); i += q.length; } return o; };
    return signGeometry(cat(P), cat(N), cat(UV), cat(EM));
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

  // הבנייה כמחולל: כל yield — הזדמנות לעבור לפריים הבא (set / frame). שום דבר לא נכנס לעולם לפני הסוף
  function* build(v) {
    const group = new THREE.Group();
    group.name = 'growth-stage-' + v.stage;
    const k = kit(group);
    const bs = v.build ? v.build.stage : 0;
    // המוסך הישן + האולם הצמוד: משלב 2 (או בזמן השיפוץ — פיגום ושלט)
    k.site('old', 1424, 2192); buildDoors(k, v.stage);
    if (v.stage >= 2) { buildRenovated(k, v); buildAnnex(k, v); yield; }
    else if (bs === 2) {
      const fr = oldFrame();
      buildSite(k, fr, 2.6, -18.4, 17.6, -0.6, v.build.t, { gate: [6, 14], crane: false, title: 'בשיפוץ\nצוות טורבו', fu0: 3.5, fu1: 16.5, fv0: -17.5, fv1: -11.5, colH: 3.6 });
    }
    if (v.stage >= 3 || bs === 3) k.site('branch', v.branch.x, v.branch.z);
    if (v.stage >= 3) { buildBranch(k, v); yield; }
    else if (bs === 3) { const b = v.branch, fr = frame(b.x, b.z, b.heading); buildSite(k, fr, -b.w / 2, -b.d / 2, b.w / 2, b.d / 2, v.build.t, { gate: [-6, 6], crane: false, title: 'בונים: תחנת החילוץ\nשל צוות טורבו', fu0: -17, fu1: 5, fv0: -24, fv1: -2, colH: 6 }); }
    if (v.stage >= 4 || bs === 4) k.site('lot', v.lot.x, v.lot.z);
    if (v.stage >= 4) yield* buildCompound(k, v);
    else if (bs === 4) { const L = v.lot, fr = frame(L.x, L.z, L.heading || 0); buildSite(k, fr, -L.w / 2, -L.d / 2, L.w / 2, L.d / 2, v.build.t, { gate: [-13, 13], fu0: -62, fu1: 6, fv0: -42, fv1: -14, colH: 8, cu: -66, cv: -38, craneH: 36 }); }
    // רשתות: לכל אתר — קירות, קרקע, פרטים (עם כלי הצי), לוגואים, זכוכית, שלטים, עובדים, ומטילי הצל הפשוטים של הפרטים
    const FLEET_OF = { old: 'annex', branch: 'branch', lot: 'compound' }, sites = [];
    yield;
    const departs = k.departs.map((d) => makeDepart(d, k, group)).filter(Boolean);
    yield;
    yield* k.board.paint();
    const all = k.board.items.length ? k.board.finish('growth-signs') : null, signs = all ? { material: all.material } : null;
    yield;
    let tris = 0;
    for (const name in k.sites) {
      const S = k.sites[name], far = [], near = [], lot = k.lots[FLEET_OF[name]];
      const mesh = (g, mat, nm, list, cast, recv = true) => { const m = new THREE.Mesh(g, mat); m.name = nm + '-' + name; m.castShadow = cast; m.receiveShadow = recv; m.matrixAutoUpdate = false; m.updateMatrix(); if (!cast) { m.userData.shadow = false; m.userData.tcShadowSet = true; } group.add(m); list.push(m); tris += (g.index ? g.index.count : g.attributes.position.count) / 3; return m; };
      if (S.geo.count) mesh(S.geo.build(), MATS.facade, 'growth-walls', far, true);
      yield;
      if (S.gnd.count) mesh(S.gnd.build(), MATS.ground, 'growth-ground', far, false);
      if (lot) mesh(lot.build(), MATS.facade, 'growth-fleet', near, false);
      yield;
      if (S.shadow) mesh(S.shadow.build(), shadowMat(), 'growth-shadow', near, true, false);
      { const d = decalMesh(k.decals[FLEET_OF[name]]); if (d) { group.add(d); near.push(d); } }
      if (S.glass.length) { const P = [], N = []; for (const q of S.glass) { const [a, b, c, e] = q, n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(e[0] - a[0], e[1] - a[1], e[2] - a[2])).normalize(); for (const p of [a, b, c, a, c, e]) { P.push(...p); N.push(n.x, n.y, n.z); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); mesh(g, glassMat(), 'growth-glass', near, false).renderOrder = 2; }
      if (all) { const g = signsOf(all, k.board, name); if (g) mesh(g, all.material, 'growth-signs', far, false); }
      yield;
      const c = S.crew.finish(MATS.facade); if (c) { group.add(c); tris += c.geometry.attributes.position.count / 3; }
      sites.push({ name, x: S.x, z: S.z, far, near, crew: S.crew, vis: true, visFar: true });
    }
    if (all) all.geometry.dispose();
    if (signs) for (const e of departs) departLogo(e, k.board, k.logo, signs.material);
    const fleetTris = {};
    for (const site in k.lots) fleetTris[site] = Math.round(k.lots[site].count / 3);
    for (const e of departs) fleetTris[e.d.site] = (fleetTris[e.d.site] || 0) + e.car.geometry.attributes.position.count / 3;
    return { group, key: keyOf(v), statics: k.statics, anim: k.anim, liftSlot: k.liftSlot || null, departs, signs, sites, info: { ...k.info, fleetTris, stage: v.stage, build: bs, statics: k.statics.length, tris: Math.round(tris), crew: sites.reduce((n, q) => n + q.crew.list.length, 0), signAtlas: k.board.H || 0 } };
  }

  const camPos = new THREE.Vector3(), fwd = new THREE.Vector3();
  const BUILD_MS = 5;
  let job = null; // בנייה שרצה עכשיו: {key, it, ms (סך הכול), max (הצעד הארוך), n}
  function advance(budget) {
    const t0 = performance.now();
    for (;;) {
      const a = performance.now(), j = job, q = j.it.next(), d = performance.now() - a;
      j.ms += d; j.n++; if (d > j.max) { j.max = d; j.at = j.n; }
      if (q.done) { clear(); built = q.value; mount(built); for (const p of padsNext) { pads.push(p); PADS.add(p); } const e = performance.now() - a; if (e > j.max) { j.max = e; j.at = -1; } built.info.ms = Math.round(j.ms); built.info.stepMs = Math.round(j.max * 10) / 10; built.info.steps = j.n; built.info.stepAt = j.at; job = null; return; }
      if (performance.now() - t0 > budget) return;
    }
  }
  function mount(b) {
    const V = A('vehicles');
    if (V && V.addStatic) for (const s of b.statics) V.addStatic(s.pts, s.h, s.id, s.base);
    root.add(b.group);
    if (liftHeld) liftApply();
  }
  // גם הקיר השקוף של המתקן יורד, כדי שאפשר יהיה ללכת בתא הריק
  function liftApply() {
    const L = built && built.liftSlot, V = A('vehicles'); if (!L) return;
    for (const o of L.objs) { o.userData.hold = liftHeld; o.visible = !liftHeld; }
    if (L.st.off === liftHeld) return; L.st.off = liftHeld;
    if (liftHeld) { if (V && V.removeStatic) V.removeStatic(L.st.id); } else if (V && V.addStatic) V.addStatic(L.st.pts, L.st.h, L.st.id, L.st.base);
  }
  return {
    set(v) {
      ensureRoot();
      const key = keyOf(v);
      if (job ? job.key === key : built && built.key === key) return;
      padsNext = [];
      job = { key, it: build(v), ms: 0, max: 0, n: 0, at: '' };
      // בבדיקה — הכול מיד; במשחק — עד BUILD_MS בפריים, והבניין הקודם עומד עד שהחדש מוכן (בלי קפיאה)
      if (ctx.sync ?? ctx.test) advance(Infinity);
    },
    frame(dt) {
      if (job) advance(BUILD_MS);
      if (!built) return;
      t += dt;
      const cam = A('render') && A('render').camera ? A('render').camera() : null;
      if (!cam) { for (const a of built.anim) a.fn(t); return; }
      cam.getWorldPosition(camPos);
      // LOD לפי אתר: הפרטים (חצר, רכבים, זכוכית) עד 430 מ'; הקירות, הקרקע והשלטים עד 1,100 מ' (המתחם והמגדל — 1,800)
      for (const S of built.sites) {
        const d = Math.hypot(S.x - camPos.x, S.z - camPos.z), vis = d < (S.vis ? 450 : 430), vf = d < (S.name === 'lot' ? 1800 : 1100);
        if (vis !== S.vis) { S.vis = vis; for (const m of S.near) m.visible = vis; }
        if (vf !== S.visFar) { S.visFar = vf; for (const m of S.far) m.visible = vf; }
        const c = S.crew.center; if (c) S.crew.frame(dt, Math.hypot(c.x - camPos.x, c.z - camPos.z), camPos);
      }
      for (const a of built.anim) { const p = a.obj.position, d = Math.hypot(p.x - camPos.x, p.z - camPos.z), vis = d < 420 && !a.obj.userData.hold; if (a.obj.visible !== vis) a.obj.visible = vis; if (d < 260) a.fn(t); }
    },
    // r4-gfx-inside2: הצי של טורבו — היציאה מהשער רצה בצעד הקבוע (אותה מהירות בכל קצב פריימים)
    fleetStep(dt) { if (built && built.departs.length) stepDeparts(dt); },
    info: () => (built ? { ...built.info, moving: built.anim.length, departs: built.departs.map((e) => ({ site: e.d.site, state: e.state, s: Math.round(e.s), len: Math.round(e.len), blocked: e.blocked })) } : null),
    root: () => root,
    // on — מסתירים את המתקן של האולם החדש (עמודים, זרועות, רכב); off — הוא עומד שם שוב, והרכב עליו למעלה
    holdLift(on) { on = !!on; if (on === liftHeld) return; liftHeld = on; if (!on) liftT0 = t; liftApply(); },
    liftSlot: () => { const L = built && built.liftSlot; return L ? { held: liftHeld, shown: L.objs.some((o) => o.visible), solid: !L.st.off } : null; },
    // יש כאן קיר, מבנה או חפץ גדול? (עולם; pad — שוליים). לחסימת ההולך — growth/interior/core.js
    solidAt(x, z, pad = 0.25) {
      if (!built) return false;
      for (const s of built.statics) {
        if (s.off) continue;
        const p = s.pts, b = s.box || (s.box = [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))]);
        if (x < b[0] - pad || x > b[2] + pad || z < b[1] - pad || z > b[3] + pad) continue;
        let area = 0; for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length]; area += a[0] * c[1] - c[0] * a[1]; }
        const sg = area > 0 ? 1 : -1;
        let inside = true;
        for (let i = 0; i < p.length && inside; i++) { const a = p[i], c = p[(i + 1) % p.length], dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz) || 1; if ((sg * (dx * (z - a[1]) - dz * (x - a[0]))) / L < -pad) inside = false; }
        if (inside) return true;
      }
      return false;
    },
    dispose() { job = null; clear(); const R = A('render'); if (addedRoot && R && R.remove) R.remove(root); addedRoot = false; },
  };
}
