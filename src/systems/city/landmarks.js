// בנייני הציון: המגדלור (אלומה מסתובבת בלילה), "קול טורבו" עם האנטנה, מסלול המירוצים,
// הטרמינל ומגדל הפיקוח, הנמל (עגורנים ומכולות), בית החולים, העירייה ומזרקת הכיכר, המוסך של טורבו, מגה־מוטורס,
// ובנייני ציבור אחרים (משטרה, כיבוי, קניון, ארכיון, מועדון המרינה, תחנות דלק).
// סבב 4 (מהירות 45): כל השלטים, המגרש ומנחת המסוקים — באטלס ורשת אחת (signs.js, env.signBoard); המכולות — בגאומטריית האריחים;
// החלקים הנעים של העגורנים — ברשת התפאורה המשותפת (pull.js, env.pull); המזרקה — רשת אחת שמוצגת רק מקרוב.
// סבב 4 (wt-landmarks): לכל בניין ציון צללית משלו (אגפים, מגדל, כניסה עם גגון מואר, כרכוב, ציוד גג) וחומר קיר משלו —
// הכול באותה גאומטריה של האריח (env.geo), בלי קריאות ציור. קופסת ההתנגשות נשארה בדיוק כמו שהייתה: כל בליטה מחוץ לקו
// הבניין היא עד 1.5 מ' מהקיר או מעל 3 מ' מהקרקע, והגגונים מתקצרים לבד לפני הכביש (reach).
import * as THREE from 'three';
import { Geo, col, mixCol, hash1, rngOf, onRoad } from './geo.js';
import { drain } from '../../shared/slice.js';
import { SignBoard } from './signs.js';
import { PullSet, partOf } from './pull.js';
import { K } from './materials.js';
import { containerBox, CONT, CARGO, cargoArt } from './containers.js';
import { normRing, wall, flatPoly, offsetRing, parapet } from './buildings.js';
import { isWater as terrainWater } from '../../shared/terrain.js';
import { FONT } from './brands.js';
import { SHOW } from './street/parked_kinds.js';
import { PORT } from '../../shared/portstate.js';
import { fuelSite, buildFuelSite } from './rooms/fuel_exterior.js'; // הרחבה, חלונות הראווה, והמרפסת במדרון
import { LAMP_LED, LAMP_SODIUM } from './lamps.js';
import { addDry } from '../../shared/dry.js';
import { buildPortQuay, inLiveYard, LIVE_YARD } from './portquay.js'; // הרציף, הנתיבים והערימה החיה (r5-port)
import { hospitalLayout } from './hospital/layout.js';
import { buildHospitalRoof, roofScopes } from './hospital/roof.js';
import { buildStuntRamps } from './stunt_ramps.js';

const PL = [K.PLAIN, 0, 3, 0], LV = [K.LOUVER, 1, 3, 0], LAMPP = [K.LAMP, 0, 3, 0], GLOWP = [K.GLOW, 0, 3, 0];
const WHITE = '#F4F1EA', WARM = '#FFE2B0';
const edgeLen = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
function centroid(r) { let x = 0, z = 0; for (const p of r) { x += p[0]; z += p[1]; } return [x / r.length, z / r.length]; }

// עמודי העירייה: 3.4 מ' לכל צד של אמצע החזית (שם הדלת), ואז כל 4 מ'
const hallCols = (L) => { const out = []; for (let d = 3.4; d < L / 2 - 2; d += 4) out.push(L / 2 - d, L / 2 + d); return out; };
export function buildLandmarks(world, env) { return drain(buildLandmarksSteps(world, env)); }
// (r4-load) כמחולל — yield לפני כל בניין ציון (shared/slice.js)
export function* buildLandmarksSteps(world, env) {
  const MK = env.marks || null; // ?test&budget — מקטעי זמן
  const group = new THREE.Group();
  group.name = 'city-landmarks';
  const anim = { beams: null, blink: [], t: 0, night: 0, cranes: [] };
  const board = env.signBoard || (env.signBoard = new SignBoard());
  const pull = env.pull || (env.pull = new PullSet());
  // תא באטלס לכל טקסטורת קנבס (tt / CanvasTexture) — מצייר את התמונה הנוכחית שלה (גם אחרי החלפה: המותגים, הסמלים)
  const cells = new Map();
  const cellOf = (tex, maxW) => {
    if (!cells.has(tex)) cells.set(tex, board.cell(tex.image.width, tex.image.height, (g, w, h) => g.drawImage(tex.image, 0, 0, w, h), maxW));
    return cells.get(tex);
  };
  const SIGN_EM = [0.08, 0.9]; // הזוהר של שלטי בנייני הציון (יום, תוספת בלילה)
  const pois = new Map((world.poi || []).map((p) => [p.id, p]));
  const byPoi = new Map();
  for (const b of world.buildings || []) if (b.poi) byPoi.set(b.poi, b);

  // בניין ציבורי כללי: קירות לפי kind, גג שטוח עם מעקה
  function block(b, o) {
    const ring = normRing(b.poly);
    const [cx, cz] = centroid(ring);
    const g = env.geo(cx, cz, 'walls');
    let gMin = Infinity, gMax = -Infinity;
    for (const p of ring) { const h = env.H(p[0], p[1]); gMin = Math.min(gMin, h); gMax = Math.max(gMax, h); }
    const y0 = gMax + 0.05, yb = gMin - 0.6;
    const top = y0 + (o.h || b.h) - (o.parapet === 0 ? 0 : 0.9);
    const base = col(o.color);
    let streetWall = -1, best = Infinity;
    ring.forEach((a, i) => {
      const c = ring[(i + 1) % ring.length];
      const L = edgeLen(a, c);
      if (L < 6) return;
      const mx = (a[0] + c[0]) / 2 + ((c[1] - a[1]) / L) * 3, mz = (a[1] + c[1]) / 2 - ((c[0] - a[0]) / L) * 3;
      const rd = env.roadDist(mx, mz);
      const score = (rd ? rd.dist : 999) - L * 0.05;
      if (score < best) { best = score; streetWall = i; }
    });
    ring.forEach((a, i) => {
      const c = ring[(i + 1) % ring.length];
      const L = edgeLen(a, c);
      wall(g, a, c, yb, y0, -(y0 - yb), 0, 1, mixCol(base, [0.3, 0.3, 0.3], 0.3), [K.PLAIN, 0, 3, 0]);
      // o.side(i, streetWall) — חומר אחר לקיר מסוים: { kind, flH, ex, color, bays }; o.lobby — גובה קומת קרקע אחרת (ויטרינות/לובי) בכל הקירות
      const w = (o.side && o.side(i, streetWall, L)) || o;
      const wc = w.color ? col(w.color) : base, wb = w.bays || Math.max(1, Math.round(L / (w.bay || o.bay || 3)));
      const h0 = o.lobby ? o.lobby.h : 0;
      if (h0) wall(g, a, c, y0, y0 + h0, 0, h0, Math.max(1, Math.round(L / o.lobby.bay)), col(o.lobby.color), [o.lobby.kind, b.id + i + (o.lobby.kind === K.STORE ? L / Math.max(1, Math.round(L / o.lobby.bay)) / 16 : 0), h0, o.lobby.ex]);
      // o.vitrine — קומת הקרקע בקיר הרחוב פתוחה משני צידי הכניסה (vitrine); הקיר מתחיל מעליה, ונשאר שלם רק מאחורי שער הכניסה
      if (o.vitrine && i === streetWall) {
        const { h, half } = o.vitrine, at = (t) => [a[0] + ((c[0] - a[0]) * t) / L, a[1] + ((c[1] - a[1]) * t) / L], pr = [w.kind, b.id + i, w.flH || 3.6, w.ex || 0];
        // שלושה קטעים: האמצעי רצוף מהקרקע עד הגג (גם הוא מסתיר את העיר שמאחור), ומעל החלונות — רק הקומה העליונה
        const m0 = at(L / 2 - half), m1 = at(L / 2 + half), nb = (l) => Math.max(1, Math.round((wb * l) / L));
        wall(g, a, m0, y0 + h, top, h, top - y0 - h, nb(L / 2 - half), wc, pr); wall(g, m1, c, y0 + h, top, h, top - y0 - h, nb(L / 2 - half), wc, pr);
        wall(g, m0, m1, yb, y0, -(y0 - yb), 0, 1, mixCol(base, [0.3, 0.3, 0.3], 0.3), PL); wall(g, m0, m1, y0, top, 0, top - y0, nb(half * 2), wc, pr);
        return;
      }
      wall(g, a, c, y0 + h0, top, 0, top - y0 - h0, wb, wc, [w.kind, b.id + i, w.flH || 3.6, w.ex || 0]);
    });
    flatPoly(g, offsetRing(ring, -0.27), top, col(o.roof || '#C9C3B8'), [K.ROOF, b.id, 3, 0]);
    if (o.cornice) {
      // כרכוב אמיתי: המעקה בולט מהקיר, עם תחתית בצל
      const { out, h: ch, color: cc } = o.cornice, R = offsetRing(ring, out), k = col(cc);
      parapet(g, R, top + 0.9 - ch, ch, k, mixCol(k, [1, 1, 1], 0.2));
      ring.forEach((p, i) => { const j = (i + 1) % ring.length; upQ(g, at3(p, top + 0.9 - ch), at3(ring[j], top + 0.9 - ch), at3(R[j], top + 0.9 - ch), at3(R[i], top + 0.9 - ch), mixCol(k, [0, 0, 0], 0.45), PL, -1); });
    } else if (o.parapet !== 0) parapet(g, ring, top, 0.9, base, mixCol(base, [1, 1, 1], 0.2));
    const roofTop = top + (o.parapet === 0 ? 0 : 0.9);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of ring) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
    env.addCollider({ minX, maxX, minZ, maxZ, h: roofTop - gMin, id: b.id, y0: yb, y1: roofTop }, ring);
    return { ring, cx, cz, y0, top, roofTop, g, streetWall, base };
  }
  // שלט על קיר (טקסטורת קנבס) — מוסיף Mesh לקבוצה
  function wallSign(info, wallIdx, w, h, y, tex, out = 0.2) {
    const r = info.ring;
    const a = r[wallIdx], c = r[(wallIdx + 1) % r.length];
    const L = edgeLen(a, c);
    const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L;
    const nx = uz, nz = -ux;
    const mx = (a[0] + c[0]) / 2 + nx * out, mz = (a[1] + c[1]) / 2 + nz * out;
    return board.add(cellOf(tex), new THREE.PlaneGeometry(w, h), mx, y + h / 2, mz, Math.atan2(nx, nz), SIGN_EM);
  }
  // שלט עומד על הגג (אותיות על מסגרת)
  function roofSign(info, w, h, tex, wallIdx = info.streetWall) {
    const r = info.ring;
    const a = r[wallIdx], c = r[(wallIdx + 1) % r.length];
    const L = edgeLen(a, c);
    const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L;
    const nx = uz, nz = -ux;
    const mx = (a[0] + c[0]) / 2 - nx * 2.2, mz = (a[1] + c[1]) / 2 - nz * 2.2;
    const y = info.roofTop + 0.6;
    const m = board.add(cellOf(tex), new THREE.PlaneGeometry(w, h), mx, y + h / 2, mz, Math.atan2(nx, nz), SIGN_EM);
    const steel = col('#3a3f44');
    for (const k of [-0.4, 0, 0.4]) info.g.beam(mx + ux * w * k - nx * 0.2, info.roofTop, mz + uz * w * k - nz * 0.2, mx + ux * w * k - nx * 0.2, y + h * 0.9, mz + uz * w * k - nz * 0.2, 0.15, steel, [K.PLAIN, 0, 3, 0]);
    return m;
  }

  // ---------- אבני הבניין של הצללית (סבב 4) ----------
  // המערכת המקומית של קיר: s — לאורך הקיר מהאמצע, d — החוצה מהקיר (שלילי = לתוך הבניין)
  function frameOf(info, i = info.streetWall) {
    const r = info.ring, a = r[i], c = r[(i + 1) % r.length], L = edgeLen(a, c);
    const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L, nx = uz, nz = -ux, mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
    return { g: info.g, y0: info.y0, L, ang: Math.atan2(uz, ux), P: (s, d) => [mx + ux * s + nx * d, mz + uz * s + nz * d] };
  }
  // כמה מותר לבלוט (מעל 3 מ') בלי להגיע אל מעל הכביש
  function reach(F, s0, s1, want) {
    for (let d = want; d > 1.5; d -= 0.5) if ([s0, (s0 + s1) / 2, s1].every((s) => { const p = F.P(s, d), r = env.roadDist(p[0], p[1]); return !r || r.dist > 0.4; })) return d;
    return Math.min(want, 1.4);
  }
  // (r7-roads) כמה מטרים מהקיר אפשר להעמיד עמוד (at(d) → [x, z]) בלי להגיע אל הכביש: עד want, ולא פחות מ-lo
  function clear(at, want, min = 0.6, lo = 0.35) {
    let d = want;
    while (d > lo && onRoad(env, ...at(d), min)) d -= 0.25;
    return Math.max(lo, d);
  }
  // לוח שטוח במקביל לקיר (2 משולשים)
  function pane(F, s0, s1, d, y0, y1, colr, par, bays = 1) { wall(F.g, F.P(s0, d), F.P(s1, d), y0, y1, 0, y1 - y0, bays, col(colr), par); }
  // נפח שבולט מהקיר: חזית, שני צדדים, ראש; o.bot — תחתית (חומר, צבע) · o.back — גם גב (נפח עומד)
  function bump(F, s0, s1, d0, d1, y0, y1, colr, par = PL, o = {}) {
    const g = F.g, H = y1 - y0, k = col(colr), A = F.P(s0, d1), C = F.P(s1, d1), iA = F.P(s0, d0), iC = F.P(s1, d0), bay = o.bay || 3;
    const n = (l) => Math.max(1, Math.round(Math.abs(l) / bay)), sp = o.side || par;
    wall(g, A, C, y0, y1, 0, H, n(s1 - s0), k, par);
    wall(g, iA, A, y0, y1, 0, H, n(d1 - d0), k, sp);
    wall(g, C, iC, y0, y1, 0, H, n(d1 - d0), k, sp);
    if (o.back) wall(g, iC, iA, y0, y1, 0, H, n(s1 - s0), k, sp);
    if (!o.noTop) upQ(g, at3(iA, y1), at3(iC, y1), at3(C, y1), at3(A, y1), o.top ? col(o.top) : mixCol(k, [1, 1, 1], 0.12), PL, 1);
    if (o.bot) upQ(g, at3(iA, y0), at3(iC, y0), at3(C, y0), at3(A, y0), col(o.bot[1]), o.bot[0], -1);
  }
  // גוף שלם עם גג וכרכוב בולט (26 משולשים): אגף, מגדל, קומת גג
  function mass(F, s0, s1, d0, d1, y0, y1, colr, par, o = {}) {
    bump(F, s0, s1, d0, d1, y0, y1, colr, par, { bay: o.bay, back: true, noTop: true, bot: o.bot });
    const e = o.out == null ? 0.35 : o.out, h = o.ch || 0.8, k = col(o.cap || WHITE), g = F.g;
    const R = [[s0, d1], [s1, d1], [s1, d0], [s0, d0]], S = (q) => [q[0] === s0 ? s0 - e : s1 + e, q[1] === d0 ? d0 - e : d1 + e];
    for (let i = 0; i < 4; i++) {
      const p = F.P(...R[i]), q = F.P(...R[(i + 1) % 4]), P = F.P(...S(R[i])), Q = F.P(...S(R[(i + 1) % 4]));
      wall(g, P, Q, y1 - h * 0.4, y1 + h * 0.6, 0, h, 1, k, PL);
      upQ(g, at3(p, y1 - h * 0.4), at3(q, y1 - h * 0.4), at3(Q, y1 - h * 0.4), at3(P, y1 - h * 0.4), mixCol(k, [0, 0, 0], 0.45), PL, -1);
    }
    const T = R.map((q) => at3(F.P(...S(q)), y1 + h * 0.6));
    upQ(g, T[0], T[1], T[2], T[3], col(o.roof || '#C9C3B8'), o.roofPar || [K.ROOF, 0, 3, 0], 1);
  }
  // פירמידה / גג ארבעה שיפועים מעל מלבן (4 משולשים)
  function spire(F, s0, s1, d0, d1, y, h, colr, par = PL) {
    const T = at3(F.P((s0 + s1) / 2, (d0 + d1) / 2), y + h), R = [[s0, d1], [s1, d1], [s1, d0], [s0, d0]].map((q) => at3(F.P(...q), y));
    for (let i = 0; i < 4; i++) F.g.triAuto(R[(i + 1) % 4], R[i], T, col(colr), par, [6, 0], [0, 0], [3, h * 1.3]);
  }
  // קופסת ציוד על הגג
  function gear(F, s, d, w, dp, y, h, colr, par = LV) { const p = F.P(s, d); F.g.box(p[0], y, p[1], w, dp, h, F.ang, col(colr), par, { topCol: mixCol(col(colr), [0.3, 0.3, 0.3], 0.3), topPar: PL }); }
  // גגון תלוי שתחתיתו מוארת בלילה, ואור על המדרכה (רשומה בנתוני הפנסים הקיימים — בלי אור חי)
  function canopy(F, s0, s1, D, y, th, colr, o = {}) {
    const d = reach(F, s0, s1, D);
    bump(F, s0, s1, 0, d, y, y + th, colr, PL, { bot: [PL, o.under || '#B9B4AA'] });
    const q = (s, k) => at3(F.P(s, k), y - 0.03);
    upQ(F.g, q(s0 + 0.5, d * 0.3), q(s1 - 0.5, d * 0.3), q(s1 - 0.5, d * 0.8), q(s0 + 0.5, d * 0.8), col(o.lamp || WARM), LAMPP, -1);
    if (env.spots && o.pool !== 0) { const p = F.P((s0 + s1) / 2, d + 0.6); env.spots.push([p[0], p[1], o.pool || 10, 0xffe2b0, 0.6, o.cool ? LAMP_LED : LAMP_SODIUM, Math.max(4, y - F.y0)]); }
    return d;
  }
  // כניסה ראשית: מסגרת בולטת, לובי זכוכית שדולק תמיד בלילה, וגגון
  function portal(F, s, w, h, colr, o = {}) {
    const out = o.out || 0.9;
    bump(F, s - w / 2, s + w / 2, 0, out, F.y0, F.y0 + h + 0.9, colr);
    pane(F, s - w / 2 + 0.6, s + w / 2 - 0.6, out + 0.04, F.y0 + 0.05, F.y0 + h, o.glass || '#7FA3BC', [K.CURTAIN, 7 + Math.round(w), h * 0.62, o.ex == null ? 20 : o.ex], Math.max(2, Math.round((w - 1.2) / 1.7)));
    if (o.D !== 0) canopy(F, s - w / 2 - 0.8, s + w / 2 + 0.8, o.D || 3, F.y0 + h + 0.05, 0.45, o.canopy || colr, o);
  }
  // אולם תצוגה שרואים מהרחוב: רצפה, קיר אחורי עם פס אור, תקרה מוארת, עמודוני חזית דקים, במות ורכבים. הצבע והאור אפויים (INDOOR), ~230 משולשים
  let showN = 0;
  function vitrine(F, s0, s1, h, top, deep = 6) {
    const g = F.g, y0 = F.y0, IN = [K.INDOOR, 0, 3, 0], p = (s, d, y) => at3(F.P(s, d), y), w = s1 - s0, n = Math.max(2, Math.round(w / 3.7));
    const Q = (a, b, c, d, k) => g.quadAuto(a, b, c, d, col(k), IN);
    for (let i = 0; i < n; i++) { // רצפה ותקרה בלוחות, מתכהות מעט לעומק
      const a = s0 + (w * i) / n, b = s0 + (w * (i + 1)) / n;
      for (const [d0, d1, f, c] of [[0, -deep / 2, i % 2 ? '#B4B9BE' : '#ABB0B6', '#C9CED3'], [-deep / 2, -deep, i % 2 ? '#969BA1' : '#8F949A', '#B3B8BE']]) {
        upQ(g, p(a, d0, y0 + 0.02), p(b, d0, y0 + 0.02), p(b, d1, y0 + 0.02), p(a, d1, y0 + 0.02), col(f), IN, 1);
        upQ(g, p(a, d0, y0 + h), p(b, d0, y0 + h), p(b, d1, y0 + h), p(a, d1, y0 + h), col(c), IN, -1);
      }
      upQ(g, p(a + 0.6, -1.6, y0 + h - 0.04), p(b - 0.6, -1.6, y0 + h - 0.04), p(b - 0.6, -2, y0 + h - 0.04), p(a + 0.6, -2, y0 + h - 0.04), [1, 1, 0.97], IN, -1);
    }
    // מעטפת הגומחה: שלושה קירות שלמים, מתחת לקרקע ועד הגג, צמודים מאחורי הקירות הצבועים. לא רואים אותם — הם מסתירים את העיר
    // שמאחור במקום החזית שנפתחה (occlusion.js סופר רק מרובע רחב ורצוף; בלעדיהם שלושה אריחי עיר חזרו להיות מצוירים)
    const e0 = s0 - 0.03, e1 = s1 + 0.03, dd = -deep - 0.03;
    for (const [A, B] of [[[e0, 0], [e0, dd]], [[e0, dd], [e1, dd]], [[e1, dd], [e1, 0]]]) wall(g, F.P(...A), F.P(...B), y0 - 3, top, 0, 1, 1, col('#59616A'), PL);
    for (const [a, b, k] of [[0, 1.1, '#3A4046'], [1.1, 1.22, '#C8312B'], [1.22, 3.9, '#59616A'], [3.9, h, '#747D87']]) wall(g, F.P(s0, -deep), F.P(s1, -deep), y0 + a, y0 + b, 0, b - a, 1, col(k), IN);
    for (const [s, e] of [[s0, 1], [s1, -1]]) { const a = p(s, 0, y0), b = p(s, -deep, y0), t = p(s, -deep, y0 + h), u = p(s, 0, y0 + h); if (e > 0) Q(b, a, u, t, '#6B747E'); else Q(a, b, t, u, '#6B747E'); }
    // החזית: מסד, משקוף ועמודונים דקים
    bump(F, s0, s1, -0.12, 0.06, y0 - 0.1, y0 + 0.16, '#D8DCDF'); bump(F, s0, s1, -0.12, 0.06, y0 + 3.9, y0 + 4.02, '#D8DCDF');
    for (let i = 1; i < n; i++) { const s = s0 + (w * i) / n; bump(F, s - 0.05, s + 0.05, -0.12, 0.05, y0 + 0.16, y0 + h, '#D8DCDF', PL, { noTop: true }); }
    const m = 3, q0 = F.P(0, 0), q1 = F.P(0, 1), fw = [q1[0] - q0[0], q1[1] - q0[1]]; // החוצה, אל הרחוב
    for (let i = 0; i < m; i++) {
      const s = s0 + (w * (i + 0.5)) / m, c = F.P(s, -3), [type, hex] = SHOW[showN++ % SHOW.length], turn = (i % 2 ? -1 : 1) * 0.95;
      g.cyl(c[0], y0 + 0.02, c[1], 2.75, 2.7, 0.16, 18, col('#E4E7EA'), IN, { topCol: col('#CDD2D7') });
      (env.showCars = env.showCars || []).push({ type, hex, x: c[0], y: y0 + 0.18, z: c[1], h: Math.atan2(fw[0], -fw[1]) + turn });
    }
  }
  const tt = env.textTexture;
  const done = new Set();
  const safe = (name, fn) => { try { fn(); } catch (e) { done.add('!' + name); console.warn('[city] landmarks ' + name + ': ' + (e && e.stack)); } };

  // ---------- המוסך של טורבו ----------
  yield;
  safe('garage', () => {
    const b = byPoi.get('garage_turbo'); if (!b) return;
    const info = block(b, { color: WHITE, kind: K.PLAIN, h: 7.5, cornice: { out: 0.3, h: 1.2, color: '#3A4148' },
      side: (k, sw, L) => (k === sw ? null : { kind: K.METAL, ex: 6.2, color: '#DDE3E6', bays: Math.round(L * 1.6) }) });
    // שתי דלתות גלילה גדולות בקיר לרחוב
    const r = info.ring, i = info.streetWall;
    const a = r[i], c = r[(i + 1) % r.length];
    const L = edgeLen(a, c), ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L;
    for (const t of [0.28, 0.72]) {
      const x = a[0] + (c[0] - a[0]) * t + uz * 0.05, z = a[1] + (c[1] - a[1]) * t - ux * 0.05;
      info.g.box(x, info.y0, z, 5.2, 0.12, 4.6, Math.atan2(uz, ux), col('#AEB4BA'), [K.LOUVER, 0, 3, 0]);
      info.g.box(x, info.y0 + 4.6, z, 5.6, 0.3, 0.35, Math.atan2(uz, ux), col('#F5B700'), [K.PLAIN, 0, 3, 0]);
    }
    // פס כחול טורבו לאורך החזית
    info.g.box((a[0] + c[0]) / 2 + uz * 0.08, info.y0 + 5.2, (a[1] + c[1]) / 2 - ux * 0.08, L, 0.12, 0.5, Math.atan2(uz, ux), col('#62C8F4'), [K.GLOW, 0, 3, 0]);
    const tex = tt('טורבו', { w: 1024, h: 256, draw: (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#0a141d'; roundRect(g, 6, 6, w - 12, h - 12, 28); g.fill();
      g.strokeStyle = '#62C8F4'; g.lineWidth = 10; roundRect(g, 14, 14, w - 28, h - 28, 22); g.stroke();
      g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `900 170px ${FONT}`;
      const grd = g.createLinearGradient(0, 40, 0, 220); grd.addColorStop(0, '#FFF2B8'); grd.addColorStop(1, '#F5B700');
      g.fillStyle = grd; g.shadowColor = '#F5B700'; g.shadowBlur = 18;
      g.fillText('טורבו', w / 2, h / 2 + 8);
    } });
    roofSign(info, 9, 2.25, tex);
    // בית מלאכה: גג שיניים (אור צפוני), מגדלון משרד עם דלת, גגון ארוך מעל שערי הגלילה, אומנות וארובת פליטה
    const F = frameOf(info), Y = info.roofTop - 0.6;
    for (let k = 0; k < 3; k++) {
      const d0 = -4.2 - k * 4.4, d1 = d0 - 4.4, w = L / 2 - 0.9, h = 3.7;
      const A = F.P(-w, d0), C2 = F.P(w, d0), E = F.P(w, d1), D = F.P(-w, d1);
      wall(info.g, A, C2, Y, Y + h, 0, h, 12, col('#8FB4C8'), [K.CURTAIN, 40 + k, h, 20]);
      upQ(info.g, at3(A, Y + h), at3(C2, Y + h), at3(E, Y), at3(D, Y), col('#AEB9C0'), [K.LOUVER, 0, 3, 0], 1);
      info.g.triAuto(at3(A, Y), at3(D, Y), at3(A, Y + h), col(WHITE), PL);
      info.g.triAuto(at3(E, Y), at3(C2, Y), at3(C2, Y + h), col(WHITE), PL);
    }
    mass(F, 7.95, L / 2 + 0.35, -5, 0.6, info.y0 - 0.4, info.y0 + 11.2, '#2B3A46', [K.RIBBON, 3, 3.6, 2], { bay: 1.8, cap: '#F5B700' });
    pane(F, 8.4, L / 2 - 0.1, 0.66, info.y0 + 0.05, info.y0 + 2.9, '#8FB4C8', [K.CURTAIN, 9, 2.9, 20], 2);
    for (const s of [-L / 2 + 0.3, 0]) bump(F, s - (s ? 0.35 : 1.4), s + (s ? 0.35 : 1.4), 0, 0.4, info.y0, info.y0 + 4.95, '#3A4148');
    // הפס הכחול של טורבו חוזר על שפת הגגון (הגגון מסתיר מהרחוב את הפס שעל הקיר)
    const D = canopy(F, -L / 2 - 0.3, L / 2 + 0.6, 1.8, info.y0 + 4.95, 0.34, '#3A4148', { pool: 13 });
    pane(F, -L / 2 - 0.3, L / 2 + 0.6, D + 0.03, info.y0 + 5, info.y0 + 5.24, '#62C8F4', GLOWP);
    { const p = F.P(-L / 2 + 1.6, -15); info.g.cyl(p[0], info.roofTop - 1, p[1], 0.45, 0.45, 5, 7, col('#8F9396'), LV); }
    done.add('garage');
  });

  // ---------- מגה־מוטורס ----------
  yield;
  safe('mega', () => {
    const b = byPoi.get('mega_motors'); if (!b) return;
    const info = block(b, { color: '#C9D3DA', kind: K.CURTAIN, flH: 5.55, bay: 3.4, ex: 21, h: 12, cornice: { out: 0.3, h: 1.5, color: '#F1F1EE' }, vitrine: { h: 5.3, half: 5 },
      side: (k, sw, L) => (k === (sw + 2) % 4 ? { kind: K.METAL, ex: 11.1, color: '#6B7680', bays: Math.round(L) } : null) });
    const tex = tt('', { w: 1024, h: 200, draw: (g, w, h) => {
      g.fillStyle = '#C8312B'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff'; g.fillRect(0, h - 26, w, 8);
      g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `900 120px ${FONT}`; g.fillStyle = '#ffffff';
      g.fillText('מגה־מוטורס', w / 2, h / 2 - 6);
    } });
    roofSign(info, 18, 3.5, tex);
    // דגלים על הגג, משני צידי השלט. (לפני כן הם עמדו 7 מ' מהחזית — באמצע הכביש: המדרכה כאן רק 2.25 מ')
    const r = info.ring, i = info.streetWall, a = r[i], c = r[(i + 1) % r.length];
    const L = edgeLen(a, c), ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L;
    for (const [k, s] of [-1, -0.5, 0.5, 1].entries()) {
      const u = Math.sign(s) * (11.5 + (L / 2 - 13) * (Math.abs(s) * 2 - 1)), x = (a[0] + c[0]) / 2 + ux * u - uz * 0.9, z = (a[1] + c[1]) / 2 + uz * u + ux * 0.9, y = info.roofTop;
      info.g.cyl(x, y - 0.2, z, 0.08, 0.05, 7.2, 6, col('#D8DCDF'), [K.PLAIN, 0, 3, 0]);
      info.g.box(x + ux * 1.25, y + 5.4, z + uz * 1.25, 2.4, 0.05, 1.5, Math.atan2(uz, ux), col(k % 2 ? '#C8312B' : '#F1F1EE'), [K.PLAIN, 0, 3, 0]);
    }
    // אולם תצוגה: מסגרת לבנה עמוקה סביב חזית הזכוכית המוארת, פס אדום, שער כניסה אדום, ומאחור גוף שירות גבוה
    const F = frameOf(info), T = info.roofTop;
    for (const e of [-1, 1]) bump(F, e * L / 2 - 0.7, e * L / 2 + 0.7, 0, 1.45, info.y0, T - 0.7, '#F1F1EE');
    const D = 1.5, V = T - 2.1; // נמוך וקצר — שלא יסתיר מהרחוב את השלט שעל הגג
    bump(F, -L / 2 - 0.7, L / 2 + 0.7, 0, D, V, T - 0.6, '#F1F1EE', PL, { bot: [PL, '#C9CDD0'] });
    pane(F, -L / 2 - 0.7, L / 2 + 0.7, D + 0.03, V + 0.1, V + 0.45, '#C8312B', GLOWP);
    for (let k = -2; k <= 2; k++) upQ(info.g, at3(F.P(k * 10 - 3.5, 0.7), V - 0.03), at3(F.P(k * 10 + 3.5, 0.7), V - 0.03), at3(F.P(k * 10 + 3.5, 1.3), V - 0.03), at3(F.P(k * 10 - 3.5, 1.3), V - 0.03), col('#F4F8FF'), LAMPP, -1);
    portal(F, 0, 9, 4.6, '#C8312B', { D: 3.4, cool: 1, lamp: '#F4F8FF', pool: 14 });
    mass(F, -L / 2 + 1.5, L / 2 - 14, -31, -17, T - 1, T + 5, '#4A545C', [K.METAL, 5, 3, 5.6], { bay: 0.8, cap: '#C8312B' });
    gear(F, L / 2 - 7, -22, 7, 5, T - 1, 3, '#8F9396'); gear(F, -L / 2 + 10, -23, 8, 4, T + 5.3, 2, '#B5B1AA');
    // חלונות הראווה: שני אולמות פתוחים אל הרחוב, ובהם רכבי תצוגה (ברשת התפאורה המשותפת — props.js; רחוק — הדגם הדל)
    vitrine(F, -L / 2 + 0.7, -5, 5.3, info.top); vitrine(F, 5, L / 2 - 0.7, 5.3, info.top);
    done.add('mega');
  });

  // ---------- סוכנות הרכב (r7-dealer) ----------
  yield;
  safe('dealer', () => { if (env.dealer && byPoi.get('car_dealer')) { env.dealer.buildDealer(world, { env, board, group, wall, bump, mass, pane, upQ, at3 }); done.add('dealer'); } });
  yield;
  safe('aquarium', () => { if (env.aquarium && byPoi.get('aquarium')) { env.aquarium.buildAquarium(world, { env, board, wall, bump, mass, pane, upQ, at3 }); done.add('aquarium'); } }); // r8-reef

  // ---------- בתי הכנסת בשכונות והישיבה (r8-shuls) ----------
  yield;
  safe('shuls', () => { if (env.shuls && byPoi.get('market_shul')) { env.shuls.buildShuls(world, { env, board, upQ }); done.add('shuls'); } });

  // ---------- "קול טורבו" — תחנת הרדיו והאנטנה ----------
  yield;
  safe('radio', () => {
    const b = byPoi.get('radio_station'); if (!b) return;
    const info = block(b, { color: '#EFE6D2', kind: K.RIBBON, flH: 3.9, bay: 3, ex: 3, h: 22, cornice: { out: 0.45, h: 1.4, color: '#1B2C3A' }, lobby: { h: 4.2, bay: 2.4, kind: K.CURTAIN, ex: 20, color: '#6F93A8' } });
    const tex = tt('', { w: 1024, h: 256, draw: (g, w, h) => {
      g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#62C8F4'; g.fillRect(0, h - 22, w, 10);
      g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `900 132px ${FONT}`; g.fillStyle = '#FFE08A';
      g.fillText('קול טורבו', w / 2 + 60, h / 2 - 4);
      // גלי שידור
      g.strokeStyle = '#62C8F4'; g.lineWidth = 12; g.lineCap = 'round';
      for (let k = 1; k <= 3; k++) { g.beginPath(); g.arc(150, h / 2, 22 * k, -0.9, 0.9); g.stroke(); g.beginPath(); g.arc(150, h / 2, 22 * k, Math.PI - 0.9, Math.PI + 0.9); g.stroke(); }
      g.fillStyle = '#FFE08A'; g.beginPath(); g.arc(150, h / 2, 12, 0, 7); g.fill();
    } });
    wallSign(info, info.streetWall, 14, 3.5, info.top - 5, tex);
    // בית שידור: אולפן זכוכית עגול שתלוי בפינה, "אקולייזר" זוהר על החזית, קומת גג סביב האנטנה, כניסה וצלחות
    {
      const F = frameOf(info), L = F.L, Y = info.y0, T = info.roofTop, q = F.P(L / 2 - 1.6, -1.6), nb = '#1B2C3A';
      info.g.cyl(q[0], Y + 4.1, q[1], 1.4, 4.1, 0.7, 12, col('#C4CDD3'), PL, { noTop: true });
      info.g.cyl(q[0], Y + 4.8, q[1], 4.1, 4.1, 7.2, 12, col('#6FA6C4'), [K.CURTAIN, 11, 3.6, 21], { noTop: true, bays: 1.9 });
      info.g.cyl(q[0], Y + 12, q[1], 4.45, 4.45, 0.8, 12, col('#62C8F4'), PL, { topCol: col('#C9C3B8') });
      pane(F, -8.2, 8.2, 0.12, Y + 5.2, info.top - 5.6, nb, PL);
      [2, 4, 7, 5, 8.6, 6, 9, 7, 4.4, 6.4, 3.6, 5, 2.4].forEach((h, k) => pane(F, k * 1.2 - 7.6, k * 1.2 - 6.8, 0.18, Y + 5.7, Y + 5.7 + h, k % 3 === 1 ? '#D08A20' : '#2A86CC', GLOWP));
      portal(F, 0, 7, 3.5, nb, { D: 3.2, cool: 1, canopy: '#62C8F4', lamp: '#DDF2FF' });
      mass(F, -9.5, 7.5, -21, -7, T - 0.6, T + 4.4, '#7FA3BC', [K.CURTAIN, 12, 4.6, 22], { bay: 1.6, cap: nb, out: 0.6 });
      for (const [s, d, r] of [[11, -20, 1.9], [-12, -4.5, 1.4]]) { const p = F.P(s, d); info.g.cyl(p[0], T - 0.9, p[1], 0.2, 0.2, 2, 4, col('#8F9396'), PL, { noTop: true }); info.g.cyl(p[0], T + 1.1, p[1], 0.3, r, r * 0.45, 9, col('#ECECEA'), PL, { topCol: col('#B9C0C4') }); }
    }
    // האנטנה: מגדל סריג משולש 44 מ', לבן־אדום
    const [cx, cz] = centroid(info.ring);
    const g = info.g, y0 = info.roofTop, H = 44, n = 18;
    const legR = (y) => 2.2 * (1 - (y - y0) / H) + 0.35;
    const leg = (k, y) => { const a = (k / 3) * Math.PI * 2 + 0.3, r = legR(y); return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]; };
    for (let s = 0; s < n; s++) {
      const ya = y0 + (s / n) * H, yb = y0 + ((s + 1) / n) * H;
      const c2 = col(Math.floor(s / 3) % 2 ? '#C8312B' : '#F1F1EE');
      for (let k = 0; k < 3; k++) {
        const A = leg(k, ya), B = leg(k, yb), C2 = leg((k + 1) % 3, yb), D = leg((k + 1) % 3, ya);
        g.beam(A[0], A[1], A[2], B[0], B[1], B[2], 0.14, c2, [K.PLAIN, 0, 3, 0]);
        g.beam(A[0], A[1], A[2], C2[0], C2[1], C2[2], 0.06, c2, [K.PLAIN, 0, 3, 0]);
        g.beam(D[0], D[1], D[2], B[0], B[1], B[2], 0.06, c2, [K.PLAIN, 0, 3, 0]);
      }
    }
    g.cyl(cx, y0 + H, cz, 0.12, 0.05, 6, 6, col('#F1F1EE'), [K.PLAIN, 0, 3, 0]);
    // צלחות
    for (const [hh, a] of [[18, 0.4], [26, 2.5]]) {
      const x = cx + Math.cos(a) * 1.6, z = cz + Math.sin(a) * 1.6;
      g.cyl(x, y0 + hh, z, 0.9, 0.9, 0.4, 12, col('#ECECEA'), [K.PLAIN, 0, 3, 0]);
    }
    // אורות אדומים מהבהבים
    const blinkGeo = new Geo();
    for (const hh of [H * 0.33, H * 0.66, H + 6]) blinkGeo.box(cx, y0 + hh, cz, 0.7, 0.7, 0.5, 0, col('#ff2a1a'), [K.GLOW, 0, 3, 0]);
    const bm = new THREE.Mesh(blinkGeo.build(), new THREE.MeshBasicMaterial({ color: 0xff3020 }));
    bm.userData.shadow = false;
    group.add(bm);
    anim.blink.push({ m: bm, rate: 1.1, ph: 0, x: cx, z: cz });
    done.add('radio');
  });

  // ---------- המגדלור ----------
  yield;
  safe('lighthouse', () => {
    const b = byPoi.get('lighthouse'); if (!b) return;
    const ring = normRing(b.poly);
    const [cx, cz] = centroid(ring);
    let r0 = 0;
    for (const p of ring) r0 = Math.max(r0, Math.hypot(p[0] - cx, p[1] - cz));
    r0 = Math.max(3.5, r0);
    const g = env.geo(cx, cz, 'walls');
    const y0 = env.H(cx, cz) - 0.5;
    const H = b.h || 34;
    // בסיס אבן, מגדל לבן מתחדד עם טבעת אדומה למעלה ("המגדל הלבן" של זאב, m01.09)
    g.cyl(cx, y0, cz, r0 + 1.2, r0 + 1.0, 3.2, 16, col('#D9C7A3'), [K.PLAIN, 0, 3, 0]);
    const bands = 6;
    for (let k = 0; k < bands; k++) {
      const ya = y0 + 3 + ((H - 9) * k) / bands, yb = y0 + 3 + ((H - 9) * (k + 1)) / bands;
      const ra = r0 * (1 - 0.32 * (k / bands)), rb = r0 * (1 - 0.32 * ((k + 1) / bands));
      g.cyl(cx, ya, cz, ra, rb, yb - ya, 20, col(k === bands - 1 ? '#C8312B' : k % 2 ? '#EAE6DB' : '#F6F3EC'), [K.PLAIN, 0, 3, 0], { noTop: true });
    }
    const yt = y0 + H - 6;
    const rt = r0 * 0.68;
    // מרפסת וגדר
    g.cyl(cx, yt, cz, rt + 1.3, rt + 1.3, 0.35, 20, col('#2B2F2C'), [K.PLAIN, 0, 3, 0]);
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2;
      g.beam(cx + Math.cos(a) * (rt + 1.2), yt + 0.35, cz + Math.sin(a) * (rt + 1.2), cx + Math.cos(a) * (rt + 1.2), yt + 1.4, cz + Math.sin(a) * (rt + 1.2), 0.05, col('#2B2F2C'), [K.PLAIN, 0, 3, 0]);
    }
    // חדר הפנס: זכוכית + מנורה (כבויה — הנורה הדולקת שייכת לאלומה, ונדלקת רק אחרי התיקון בסיפור) + כיפה אדומה
    g.cyl(cx, yt + 0.35, cz, rt * 0.82, rt * 0.82, 3.0, 12, col('#6E94A3'), [K.PLAIN, 0, 3, 0], { noTop: true }); // לא K.GLASS: שם חלק מהלוחות נדלקים בלילה כמו חלונות
    g.cyl(cx, yt + 1.0, cz, rt * 0.4, rt * 0.4, 1.4, 10, col('#8C897C'), [K.PLAIN, 0, 3, 0]);
    g.cyl(cx, yt + 3.35, cz, rt * 0.95, 0.15, 2.0, 12, col('#9E4430'), [K.PLAIN, 0, 3, 0]);
    g.cyl(cx, yt + 5.3, cz, 0.08, 0.02, 1.4, 4, col('#2B2F2C'), [K.PLAIN, 0, 3, 0]);
    env.addCollider({ minX: cx - r0 - 1, maxX: cx + r0 + 1, minZ: cz - r0 - 1, maxZ: cz + r0 + 1, h: H, id: b.id, y0, y1: y0 + H }, ring);
    // האלומה המסתובבת (שני חרוטים שקופים)
    const coneGeo = new THREE.CylinderGeometry(9, 0.4, 260, 20, 1, true).translate(0, 130, 0).rotateZ(-Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff4c2, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true, map: beamTexture() });
    const pivot = new THREE.Group();
    pivot.position.set(cx, yt + 1.7, cz);
    // שני החרוטים (גב אל גב) — גאומטריה אחת (קריאת ציור אחת)
    const c1 = new THREE.Mesh(mergeNonIndexed([coneGeo, coneGeo.clone().rotateY(Math.PI)]), beamMat);
    pivot.add(c1);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xfff4c2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    glow.scale.set(34, 34, 1);
    pivot.add(glow);
    pivot.add(new THREE.Mesh(new THREE.CylinderGeometry(rt * 0.84, rt * 0.84, 2.5, 12), new THREE.MeshBasicMaterial({ color: 0xfff4c2 })));
    pivot.visible = false;
    group.add(pivot);
    pivot.traverse((o) => { o.userData.shadow = false; });
    pivot.name = 'lighthouse_beam';
    anim.beams = { pivot, mat: beamMat, glow };
    done.add('lighthouse');
  });

  // האצטדיון של גרסה 1 הוחלף ב"היכל התערוכות" (r3-skytower: src/systems/city/skytower/expo.js) — בלי קבוצות, לוחות תוצאות וקהל

  // ---------- מסלול המירוצים: אבני שפה אדום־לבן, יציע, שער הזינוק ----------

  // ---------- הטרמינל ומגדל הפיקוח ----------
  yield;
  safe('terminal', () => {
    const b = byPoi.get('airport_terminal'); if (!b) return;
    const info = block(b, { color: '#7FA3BC', kind: K.CURTAIN, flH: 4.5, bay: 3.2, ex: 1, h: 16, parapet: 0 });
    // גג גלי בולט
    const ring = info.ring;
    const over = offsetRing(ring, 4.5);
    const yR = info.top + 0.4;
    const roofC = col('#E4E6E8');
    for (let i = 1; i + 1 < over.length; i++) {
      const a = over[0], bq = over[i], c = over[i + 1];
      info.g.tri([a[0], yR + 1.2, a[1]], [c[0], yR + 1.2, c[1]], [bq[0], yR + 1.2, bq[1]], [0, 1, 0], roofC, [0, 0], [0, 0], [0, 0], [K.METAL, 1, 3, 0]);
      info.g.tri([a[0], yR, a[1]], [bq[0], yR, bq[1]], [c[0], yR, c[1]], [0, -1, 0], col('#AEB4BA'), [0, 0], [0, 0], [0, 0], [K.PLAIN, 0, 3, 0]);
    }
    for (let i = 0; i < over.length; i++) wall(info.g, over[i], over[(i + 1) % over.length], yR, yR + 1.2, 0, 1.2, 1, roofC, [K.PLAIN, 0, 3, 0]);
    // הגג מלמעלה (r4-crit-look): היה משטח לבן ריק של 300 מ'. פנסי אור לרוחב, תעלות ויחידות מיזוג, ושם השדה בענק — לטסים מעל
    {
      let ax = 0; for (let i = 0; i < ring.length; i++) if (edgeLen(ring[i], ring[(i + 1) % ring.length]) > edgeLen(ring[ax], ring[(ax + 1) % ring.length])) ax = i;
      const p0 = ring[ax], p1 = ring[(ax + 1) % ring.length], p2 = ring[(ax + 2) % ring.length], LL = edgeLen(p0, p1), WW = edgeLen(p1, p2);
      const ux = (p1[0] - p0[0]) / LL, uz = (p1[1] - p0[1]) / LL, vx = (p2[0] - p1[0]) / WW, vz = (p2[1] - p1[1]) / WW, ang = Math.atan2(uz, ux), yT = yR + 1.2, PL = [K.PLAIN, 0, 3, 0];
      const at = (s, t) => [p0[0] + ux * s + vx * t, p0[1] + uz * s + vz * t], glassC = col('#6f9db8'), frame = col('#C3CACF'), duct = col('#AEB6BB'), unit = col('#8f989e');
      const n = Math.floor(LL / 22), step = LL / n, wS = WW * 0.62;
      for (let i = 0; i < n; i++) {
        const s = step * (i + 0.5), mid = Math.abs(i + 0.5 - n / 2) < 2.6;
        if (!mid) { const [x, z] = at(s, WW / 2); info.g.box(x, yT, z, 4.6, wS, 0.55, ang, frame, PL); for (let q = -2; q <= 2; q++) info.g.box(x + vx * q * wS / 5.2, yT + 1.05, z + vz * q * wS / 5.2, 3.7, 0.25, 0.08, ang, frame, PL); info.g.box(x, yT + 0.55, z, 3.6, wS - 1, 0.5, ang, glassC, [K.CURTAIN, 7820, 3, 1], { topCol: col('#4f86a6'), topPar: PL }); }
        for (const t of [0.07, 0.93]) { const [x, z] = at(s + step / 2, WW * t); if (i + 1 < n) { info.g.box(x, yT, z, 5.2, 2.6, 1.7, ang, unit, [K.METAL, 0, 3, 0]); info.g.cyl(x, yT + 1.7, z, 0.95, 0.95, 0.25, 10, col('#3a4046'), PL); } }
      }
      for (const t of [0.12, 0.88]) { const [x, z] = at(LL / 2, WW * t); info.g.box(x, yT + 0.15, z, LL - 14, 0.8, 0.5, ang, duct, PL); }
      const cell = board.cell(1024, 160, (c, W, H) => { c.fillStyle = '#E4E6E8'; c.fillRect(0, 0, W, H); c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#12405e'; c.font = `900 ${H * 0.86}px ${FONT}`; c.fillText('טורבו סיטי', W / 2, H * 0.55); }, 1024);
      const lw = step * 5 - 6, geo = new THREE.PlaneGeometry(lw, lw * 160 / 1024).rotateX(-Math.PI / 2), [x, z] = at(LL / 2, WW / 2); board.add(cell, geo, x, yT + 0.06, z, 0, [0.02, 0.3]);
    }
    // עמודים לאורך החזית
    const i0 = info.streetWall, a = ring[i0], c = ring[(i0 + 1) % ring.length];
    const L = edgeLen(a, c), ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L;
    for (let s = 6; s < L - 4; s += 12) {
      if (Math.abs(s - L / 2) < 4) continue; // מול הדלת הראשית — פנוי (אחרת העמוד מסתיר את השחקן כשהוא נכנס)
      const at = (d) => [a[0] + ux * s + uz * d, a[1] + uz * s - ux * d], [x, z] = at(clear(at, 3.6, 1.1, 0.5));
      info.g.cyl(x, info.y0, z, 0.45, 0.45, yR - info.y0, 10, col('#F1F1EE'), [K.PLAIN, 0, 3, 0]);
    }
    const tex = tt('נמל התעופה טורבו סיטי', { w: 2048, h: 192, bg: '#0a141d', fg: '#F3F7FA', size: 120 });
    wallSign(info, i0, Math.min(L * 0.5, 120), 6.5, info.top - 7.5, tex, 0.3);
    done.add('terminal');
  });
  yield;
  safe('tower', () => {
    const b = (world.buildings || []).find((x) => x.style === 'control_tower'); if (!b) return;
    const ring = normRing(b.poly);
    const [cx, cz] = centroid(ring);
    const g = env.geo(cx, cz, 'walls');
    const y0 = env.H(cx, cz) - 0.3, H = b.h || 44;
    g.cyl(cx, y0, cz, 4.2, 4.6, 4, 12, col('#D8D3CA'), [K.PLAIN, 0, 3, 0]);
    g.cyl(cx, y0 + 4, cz, 2.6, 2.2, H - 12, 12, col('#F1F1EE'), [K.PUNCHED, 4, 6, 0.2], { bays: 3 });
    g.cyl(cx, y0 + H - 8, cz, 2.4, 6.2, 2.0, 12, col('#D8D3CA'), [K.PLAIN, 0, 3, 0]);
    g.cyl(cx, y0 + H - 6, cz, 6.6, 7.4, 4.2, 12, col('#4A7A8F'), [K.GLASS, 5, 4.2, 0], { noTop: true });
    g.cyl(cx, y0 + H - 1.8, cz, 7.6, 5.0, 1.2, 12, col('#E9E4DA'), [K.PLAIN, 0, 3, 0]);
    g.cyl(cx, y0 + H - 0.6, cz, 1.2, 1.2, 1.6, 8, col('#D8D3CA'), [K.PLAIN, 0, 3, 0]);
    g.cyl(cx, y0 + H + 1, cz, 0.08, 0.04, 6, 4, col('#C9CDD0'), [K.PLAIN, 0, 3, 0]);
    g.box(cx, y0 + H + 7, cz, 0.5, 0.5, 0.5, 0, col('#ff2a1a'), [K.GLOW, 0, 3, 0]);
    env.addCollider({ minX: cx - 7, maxX: cx + 7, minZ: cz - 7, maxZ: cz + 7, h: H, id: b.id, y0, y1: y0 + H }, offsetRing(ring, 3));
    done.add('tower');
  });

  // ---------- הנמל: מכולות ועגורנים ----------
  yield;
  safe('port', () => port());
  function port() {
    const C = ['#C8312B', '#2F7FD1', '#1F8A70', '#E06A1A', '#AEB4BA', '#F5B700', '#6E1F2B', '#2AA6B8', '#4A4F55', '#E9DFC8', '#3E6E8E'];
    const list = [];
    for (const b of world.buildings || []) {
      if (b.style !== 'containers') continue;
      const ring = normRing(b.poly);
      { const c = centroid(ring); if (inLiveYard(c[0], c[1])) continue; } // כאן עומדת הערימה החיה (systems/port)
      // הציר הארוך
      let A = ring[0], B = ring[1], D = ring[3] || ring[2];
      if (edgeLen(ring[0], ring[1]) < edgeLen(ring[1], ring[2])) { A = ring[1]; B = ring[2]; D = ring[0]; }
      const Lx = edgeLen(A, B), Lz = edgeLen(A, D);
      const ux = (B[0] - A[0]) / Lx, uz = (B[1] - A[1]) / Lx, vx = (D[0] - A[0]) / Lz, vz = (D[1] - A[1]) / Lz;
      const nL = Math.max(1, Math.floor(Lx / 12.5)), nW = Math.max(1, Math.floor(Lz / 2.6));
      const tiers = Math.max(1, Math.min(4, Math.round((b.h || 5.2) / 2.6)));
      const r = rngOf(b.id * 17), hs = new Int8Array(nL * nW), lay = Math.sign(-uz * vx + ux * vz) || 1; // hs — גובה כל טור: פאות שנוגעות במכולה שכנה לא נבנות
      for (let i = 0; i < nL; i++) for (let j = 0; j < nW; j++) {
        const hgt = Math.max(1, tiers - (r() < 0.3 ? 1 : 0) - (r() < 0.12 ? 1 : 0));
        hs[i * nW + j] = hgt;
        for (let k = 0; k < hgt; k++) {
          const px = A[0] + ux * (6.25 + i * 12.5) * (Lx / (nL * 12.5)) + vx * (1.3 + j * 2.6), pz = A[1] + uz * (6.25 + i * 12.5) * (Lx / (nL * 12.5)) + vz * (1.3 + j * 2.6);
          list.push({ x: px, z: pz, y: env.H(px, pz) + 0.05 + k * 2.6, ang: Math.atan2(uz, ux), c: C[Math.floor(r() * C.length)], side: nW > 1 && j > 0 && j < nW - 1 ? 0 : j === 0 ? -1 : 1, hide: () => { const at = (q) => q >= 0 && q < nW && hs[i * nW + q] > k; return (at(j - lay) ? 1 : 0) | (at(j + lay) ? 4 : 0) | (k < hgt - 1 ? 16 : 0); } });
        }
      }
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const p of ring) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
      env.addCollider({ minX, maxX, minZ, maxZ, h: tiers * 2.6, id: b.id, y0: env.H(minX, minZ) - 0.3, y1: env.H(minX, minZ) + tiers * 2.6 }, ring);
    }
    { const S = LIVE_YARD.box; env.addCollider({ ...S, h: 2.6, id: 'port-stack', y0: 2.6, y1: 5.2 }, null); }
    // המכולות — בגאומטריית האריחים (סטטיות): בלי קריאת ציור משלהן (קודם InstancedMesh: קריאה + קריאה בצל, מכל העיר)
    // על כל דופן חיצונית חמישית לערך — לוח של חברת מטען (בגיליון השלטים: בלי קריאה נוספת)
    const art = CARGO.map(([n, hex]) => board.cell(512, 96, (c, W, H) => cargoArt(c, W, H, n, hex, FONT), 512));
    list.forEach((o, i) => {
      const n = (Math.imul(i + 11, 2654435761) >>> 0) % 1000;
      containerBox(env.geo(o.x, o.z, 'walls'), o.x, o.y, o.z, o.ang, col(o.c), n, o.hide());
      if (!o.side || n % 5) return;
      const s = o.side, nx = -Math.sin(o.ang) * s, nz = Math.cos(o.ang) * s, d = CONT.W / 2 + 0.03;
      board.add(art[(n / 5 | 0) % art.length], new THREE.PlaneGeometry(6.4, 1.2), o.x + nx * d, o.y + 1.36, o.z + nz * d, Math.atan2(nx, nz), [0.02, 0.12]);
    });
    // עגורני חוף (STS) על הרציפים הקרובים לנמל
    const pc = pois.get('port_containers') || pois.get('port_gate');
    if (!pc) return;
    const piers = (world.areas || []).filter((a) => a.kind === 'pier' && a.poly && a.poly.length >= 3).map((a) => ({ a, c: centroid(a.poly) }))
      .filter((p) => Math.hypot(p.c[0] - pc.x, p.c[1] - pc.z) < 900);
    let cranes = 0;
    // הרציף לפי נקודת העגינה של אוניית המטען (paths.ships cargo_in): הכיוון הקצר ביותר מהמים ליבשה
    const ship = ((world.paths && world.paths.ships) || []).find((x) => x.kind === 'cargo' && /in/.test(x.id)) || null;
    if (ship && ship.pts && ship.pts.length) {
      const B = ship.pts[ship.pts.length - 1];
      let best = null;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
        for (let d = 2; d < 160; d += 2) if (!terrainWater(B[0] + dx * d, B[1] + dz * d)) { if (!best || d < best.d) best = { d, dx, dz }; break; }
      }
      if (best) {
        const nx = -best.dx, nz = -best.dz; // מהיבשה אל המים
        const ux = -nz, uz = nx;
        for (const o of [52, 26, 0, -26]) { // מול ארבעת מפרצי המכולות החיות של האונייה (systems/port)
          const x = B[0] + best.dx * (best.d + 13) + ux * o, z = B[1] + best.dz * (best.d + 13) + uz * o;
          if (terrainWater(x, z) || !terrainWater(x + nx * 30, z + nz * 30)) continue;
          crane(env.geo(x, z, 'walls'), x, z, ux, uz, nx, nz, cranes % 2 ? '#E06A1A' : '#2F7FD1', env.H(x, z) + 0.3);
          cranes++;
        }
      }
    }
    for (const p of cranes ? [] : piers) {
      const ring = normRing(p.a.poly);
      // הצלע הארוכה שפונה למים
      let best = -1, bestL = 0;
      ring.forEach((a, i) => {
        const c = ring[(i + 1) % ring.length], L = edgeLen(a, c);
        const nx = (c[1] - a[1]) / L, nz = -(c[0] - a[0]) / L;
        const mx = (a[0] + c[0]) / 2 + nx * 12, mz = (a[1] + c[1]) / 2 + nz * 12;
        if (L > bestL && terrainWater(mx, mz)) { bestL = L; best = i; }
      });
      if (best < 0 || bestL < 40) continue;
      const a = ring[best], c = ring[(best + 1) % ring.length];
      const ux = (c[0] - a[0]) / bestL, uz = (c[1] - a[1]) / bestL, nx = uz, nz = -ux;
      const count = Math.min(4, Math.floor(bestL / 55));
      for (let k = 0; k < count; k++) {
        const t = (k + 0.5) / count;
        const x = a[0] + (c[0] - a[0]) * t - nx * 14, z = a[1] + (c[1] - a[1]) * t - nz * 14;
        crane(env.geo(x, z, 'walls'), x, z, ux, uz, nx, nz, k % 2 ? '#E06A1A' : '#2F7FD1', env.H(x, z) + 0.3);
        cranes++;
      }
    }
    buildPortQuay(world, env, board, anim.cranes);
    done.add('port:' + cranes);
  }
  // (r7-port) מה שהופך עגורן למכונה: בית מכונות, אלכסונים בצדדים, מדרגות ומעלית על הרגליים האחוריות, מעקות על הזרוע, זרקורים ומספר.
  // סטטי, כ-380 משולשים לעגורן. P(לאורך הרציף, אל המים, גובה)
  function craneFit(g, P, ux, uz, nx, nz, y0, H, gauge, c, w, par, no) {
    const ang = Math.atan2(uz, ux), b0 = gauge / 2, dk = col('#33383C'), st = col('#8C9298'), yl = col('#F5B700'), lamp = [K.LAMP, 0, 3, 0], cool = col('#F4F8FF');
    const bm = (A, B, t, k = c) => g.beam(A[0], A[1], A[2], B[0], B[1], B[2], t, k, par), bx = (a, b, y, la, lb, h, k, pr = par, o = {}) => { const q = P(a, b, y); g.box(q[0], q[1], q[2], la, lb, h, ang, k, pr, o); };
    // אלכסונים בשני הצדדים, וברכיים בפינות העליונות (הפתח שבו עוברת המכולה נשאר פנוי)
    for (const s of [-9, 9]) { bm(P(s, -b0, y0 + 12.4), P(s, b0, y0 + 27), 0.7); bm(P(s, b0, y0 + 27), P(s, -b0, y0 + H - 0.4), 0.7); for (const e of [-b0, b0]) bm(P(s, e, y0 + H - 6.5), P(s * 0.45, e, y0 + H - 0.4), 0.6); }
    // בית המכונות על הזרוע האחורית: רפפות, דלת ופס צבע
    bx(0, -b0 - 8.2, y0 + H + 2.15, 8.6, 10, 0.25, dk, par, { bottom: true }); bx(0, -b0 - 8.2, y0 + H + 2.4, 7, 8.4, 3.9, w, [K.LOUVER, 1, 3, 0], { topCol: st, topPar: par }); bx(0, -b0 - 8.2, y0 + H + 5.0, 7.1, 8.5, 0.7, c, par, { noTop: true });
    // מדרגות בזיגזג על רגל אחת, מעלית על השנייה
    const n = 6, hh = (H + 1.4) / n, lo = -b0 - 0.4, hi = -b0 + 3.2;
    for (let i = 0; i < n; i++) {
      const [f, t] = i % 2 ? [hi, lo] : [lo, hi], ya = y0 + i * hh, yb = ya + hh, a = -10.5;
      bm(P(a, f, ya + 0.1), P(a, t, yb), 0.5, st); bm(P(a - 0.35, f, ya + 1.1), P(a - 0.35, t, yb + 1.0), 0.09, yl);
      const q = [[a - 0.5, t - 0.7], [a + 0.9, t - 0.7], [a + 0.9, t + 0.7], [a - 0.5, t + 0.7]].map(([u, v]) => P(u, v, yb)); g.quadAuto(q[0], q[1], q[2], q[3], st, par); g.quadAuto(q[3], q[2], q[1], q[0], dk, par);
    }
    bx(10.5, -b0, y0 + 0.2, 1.5, 1.5, H + 1.6, st, par, { topCol: dk }); bx(10.5, -b0, y0 + 9 + no * 6, 1.62, 1.62, 2.4, yl, par, { noTop: true });
    // מעקות לאורך הזרוע
    for (const s of [-3.6, 3.6]) { const ya = y0 + H + 2.1; for (const h of [0.55, 1.1]) bm(P(s, -b0 - 3, ya + h), P(s, b0 + 46, ya + h), 0.09, yl); for (let i = 0; i < 6; i++) bx(s, -b0 - 3 + i * 12.8, ya, 0.1, 0.1, 1.1, yl, par, { noTop: true }); }
    // זרקורים על הקורה הנמוכה, אל הנתיבים
    for (const s of [-5.5, 5.5]) bx(s, -b0 + 0.7, y0 + 11.2, 1.1, 0.4, 0.4, cool, lamp, { bottom: true });
    // המספר על בית המכונות: אל החצר, ולשני הצדדים לאורך הרציף
    const cell = board && board.cell(512, 176, (q, W, h) => { q.fillStyle = '#F1F1EE'; q.fillRect(0, 0, W, h); q.fillStyle = '#1D1F21'; q.direction = 'rtl'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `900 132px ${FONT}`; q.fillText('עגורן ' + no, W / 2, h / 2 + 8); }, 512);
    if (cell) for (const [a, b, dx, dz] of [[0, -b0 - 12.45, -nx, -nz], [-3.55, -b0 - 8.2, -ux, -uz], [3.55, -b0 - 8.2, ux, uz]]) { const q = P(a, b, y0 + H + 3.75); board.add(cell, new THREE.PlaneGeometry(6.4, 2.2), q[0], q[1], q[2], Math.atan2(dx, dz), [0.12, 0.8]); }
  }
  function crane(g, x, z, ux, uz, nx, nz, colr, y0) {
    const c = col(colr), w = col('#F1F1EE'), par = [K.PLAIN, 0, 3, 0];
    const gauge = 15, span = 9, H = 42;
    const P = (a, b, y) => [x + ux * a + nx * b, y, z + uz * a + nz * b];
    const legs = [P(-span, -gauge / 2, 0), P(span, -gauge / 2, 0), P(span, gauge / 2, 0), P(-span, gauge / 2, 0)];
    for (const L of legs) { const t = P(0, 0, 0); void t; g.beam(L[0], y0, L[2], L[0], y0 + H, L[2], 1.2, c, par); }
    // קורות חיבור
    for (const y of [y0 + 12, y0 + H]) {
      g.beam(legs[0][0], y, legs[0][2], legs[1][0], y, legs[1][2], 1.0, c, par);
      g.beam(legs[3][0], y, legs[3][2], legs[2][0], y, legs[2][2], 1.0, c, par);
      g.beam(legs[0][0], y, legs[0][2], legs[3][0], y, legs[3][2], 1.0, c, par);
      g.beam(legs[1][0], y, legs[1][2], legs[2][0], y, legs[2][2], 1.0, c, par);
    }
    // הזרוע מעל המים (נ+) ואחורה
    for (const sd of [-1, 1]) {
      const A = P(sd * 2.5, -gauge / 2 - 22, y0 + H + 1.5), B = P(sd * 2.5, gauge / 2 + 48, y0 + H + 1.5);
      g.beam(A[0], A[1], A[2], B[0], B[1], B[2], 1.3, c, par);
    }
    // מגדל עליון ומתיחים
    const top = P(0, 0, y0 + H + 16);
    g.beam(legs[0][0], y0 + H, legs[0][2], top[0], top[1], top[2], 0.8, c, par);
    g.beam(legs[1][0], y0 + H, legs[1][2], top[0], top[1], top[2], 0.8, c, par);
    const tip = P(0, gauge / 2 + 46, y0 + H + 2.5), back = P(0, -gauge / 2 - 20, y0 + H + 2.5);
    g.beam(top[0], top[1], top[2], tip[0], tip[1], tip[2], 0.2, w, par);
    g.beam(top[0], top[1], top[2], back[0], back[1], back[2], 0.2, w, par);
    // תא המפעיל ומשקל נגד
    const cab = P(3.5, gauge / 2 + 2, 0);
    g.box(cab[0], y0 + H - 2.2, cab[2], 3, 3, 2.6, Math.atan2(uz, ux), w, [K.CURTAIN, 1, 1.2, 1]);
    const cw = P(0, -gauge / 2 - 17, 0);
    g.box(cw[0], y0 + H - 1, cw[2], 7, 5, 3.4, Math.atan2(uz, ux), col('#4A4F55'), par);
    // אורות על הזרוע
    g.box(tip[0], tip[1] + 0.6, tip[2], 0.5, 0.5, 0.5, 0, col('#ff2a1a'), [K.GLOW, 0, 3, 0]);
    // r3-buildings-gfx: אורות אזהרה אדומים בראש המגדל ובקצה האחורי, ופנסי הצפה לבנים מתחת לזרוע שמאירים את הרציף
    g.box(top[0], top[1] + 0.5, top[2], 0.7, 0.7, 0.6, 0, col('#ff2a1a'), [K.GLOW, 0, 3, 0]);
    g.box(back[0], back[1] + 0.5, back[2], 0.5, 0.5, 0.5, 0, col('#ff2a1a'), [K.GLOW, 0, 3, 0]);
    for (const sd of [-1, 1]) { const F = P(sd * 6, 0, y0 + H - 0.6); g.box(F[0], F[1], F[2], 1.6, 0.9, 0.35, Math.atan2(uz, ux), col('#F4F8FF'), [K.LAMP, 0, 3, 0], { bottom: true }); }
    if (env.spots) { env.spots.push([x, z, 70, 0xe8f0ff, 0.6]); const S2 = P(0, gauge / 2 + 14, 0); env.spots.push([S2[0], S2[2], 60, 0xe8f0ff, 0.6]); }
    for (let s = -10; s < 46; s += 8) { const L = P(0, gauge / 2 + s, y0 + H + 0.2); g.box(L[0], L[1], L[2], 0.9, 0.5, 0.25, Math.atan2(uz, ux), col('#E8F0FF'), [K.LAMP, 0, 3, 0]); }
    craneFit(g, P, ux, uz, nx, nz, y0, H, gauge, c, w, par, anim.cranes.length + 1);
    // החלקים הזזים: עגלה על הזרוע, כבלים ותופסן (מונפשים ב-frame) — פריטים ברשת התפאורה המשותפת (env.pull, מחלקה 2)
    const PP = (fn) => { const g2 = new Geo(); fn(g2); const geo = g2.build(); const a = partOf(geo); geo.dispose(); return [a]; };
    const kT = pull.kindOf('crane-trolley', () => PP((g2) => g2.box(0, -1.2, 0, 4.5, 6, 2.4, 0, col('#3A3F44'), [K.PLAIN, 0, 3, 0])));
    // התופסן לבד, והמכולה בנפרד — כדי שהמכולה תופיע רק מהרגע שהתופסן הרים אותה מהאונייה ועד שהניח אותה ברציף (סבב 2 של גרסה 2)
    const kS = pull.kindOf('crane-spreader', () => PP((g2) => g2.box(0, 0, 0, 2.6, 12.4, 0.6, 0, col('#F5B700'), [K.PLAIN, 0, 3, 0])));
    const kC = pull.kindOf('crane-cables', () => PP((g2) => { for (const o of [-1.6, 1.6]) g2.beam(0, 0, o, 0, -1, o, 0.06, col('#2B2F2C'), [K.PLAIN, 0, 3, 0]); }));
    const rotY = Math.atan2(-nz, nx); // ציר x מקומי → כיוון הזרוע (n)
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    const I = new THREE.Matrix4().compose(new THREE.Vector3(x, y0 + H, z), q, new THREE.Vector3(1, 1, 1));
    const cr = { x, z, nx, nz, y0, H, gauge, q, ph: anim.cranes.length * 17.3, items: [pull.add(kT, I, null, 2, true), pull.add(kS, I, null, 2, true), pull.add(kC, I, null, 2, true)], k: anim.cranes.length, placed: false };
    anim.cranes.push(cr);
    PORT.cranes[cr.k] = { x, z, y0, st: null }; // systems/port מחבר לכאן את מצב העגורן
    // כל רגל על בוגי משלה (גלגלי פלדה על המסילה), והתנגשות לכל רגל בנפרד — הולכים ונוסעים מתחת לעגורן
    const ang = Math.atan2(uz, ux), dk = col('#33383C'), st = col('#8C9298');
    for (const L of legs) {
      g.box(L[0], y0 + 0.35, L[2], 4.4, 1.25, 0.95, ang, c, par);
      for (const o of [-1.55, -0.55, 0.55, 1.55]) g.box(L[0] + ux * o, y0 - 0.22, L[2] + uz * o, 0.72, 0.5, 0.6, ang, dk, par, { topCol: st });
      for (const o of [-2.35, 2.35]) g.box(L[0] + ux * o, y0 + 0.2, L[2] + uz * o, 0.3, 0.8, 0.8, ang, col('#F5B700'), par);
      const ax = Math.abs(ux) * 2.5 + Math.abs(nx) * 0.75, az = Math.abs(uz) * 2.5 + Math.abs(nz) * 0.75;
      env.addCollider({ minX: L[0] - ax, maxX: L[0] + ax, minZ: L[2] - az, maxZ: L[2] + az, h: 4, id: 'crane', y0: y0 - 0.3, y1: y0 + 4 }, null);
    }
  }

  // ---------- בית החולים ----------
  yield;
  safe('hospital', () => {
    const b = byPoi.get('hospital'); if (!b) return;
    const info = block(b, { color: WHITE, kind: K.RIBBON, flH: 3.6, bay: 3.2, ex: 2, h: b.h, cornice: { out: 0.6, h: 1.5, color: '#2C7F92' }, lobby: { h: 4.6, bay: 2.6, kind: K.CURTAIN, ex: 20, color: '#8FB4C8' } });
    const tex = tt('', { w: 1024, h: 256, draw: (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      // סמל: קו דופק אדום
      g.strokeStyle = '#C8312B'; g.lineWidth = 14; g.lineJoin = 'round'; g.beginPath();
      g.moveTo(w - 225, 130); g.lineTo(w - 170, 130); g.lineTo(w - 145, 70); g.lineTo(w - 115, 190); g.lineTo(w - 90, 110); g.lineTo(w - 25, 110); g.stroke();
      g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'middle';
      g.fillStyle = '#1F3F8A';
      // הגופן מתכווץ עד שכל השם נכנס (קודם נחתך: "העירו")
      let fs = 96; do { g.font = `800 ${fs}px ${FONT}`; fs -= 4; } while (fs > 40 && g.measureText('בית החולים העירוני').width > w - 290);
      g.fillText('בית החולים העירוני', w - 260, h / 2 + 4);
    } });
    wallSign(info, info.streetWall, 30, 7.5, info.top - 9, tex);
    // הגג: מנחת, בית מעלית, גינה ומרפסת תצפית בצד המערבי, מול מרכז העיר (city/hospital)
    const HL = hospitalLayout(world, env.H), RF = HL.roof, rect = (x0, x1, z0, z1, y0, y1) => env.addCollider({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: y1 - y0, id: b.id, y0, y1 }, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
    buildHospitalRoof(info.g, HL, roofScopes(HL, world));
    board.add(cellOf(helipadTexture()), new THREE.CircleGeometry(HL.pad.r, 32).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), HL.pad.x, RF.y + 0.03, HL.pad.z, 0, [0, 0]);
    rect(HL.x0, RF.x1, RF.z0, RF.z1, RF.y - 1, RF.y); rect(HL.lift.x - HL.lift.w / 2, HL.lift.x + HL.lift.w / 2, HL.lift.z - HL.lift.d / 2, HL.lift.z + HL.lift.d / 2, RF.y, RF.y + 3.85);
    // בית חולים: אגפי אשפוז שבולטים מעל קומת הקרקע, פירי מעליות מזכוכית, מגדל טכני, כניסת מיון רחבה וכניסה ראשית
    const F = frameOf(info), n = info.ring.length, T = info.roofTop, Y = info.y0, L = F.L;
    const teal = '#2C7F92', WG = [K.PUNCHED, b.id + 20, 3.6, 170 + 3.75], GL = [K.CURTAIN, b.id + 30, 3.6, 22];
    for (const e of [-1, 1]) mass(F, e > 0 ? 17.5 : -L / 2 - 0.75, e > 0 ? L / 2 + 0.75 : -17.5, -11, 2.4, Y + 4.6, Y + 34.2, '#E3EAEA', WG, { bay: 3.2, cap: teal, out: 0.3, ch: 1.1, bot: [PL, '#8E9496'] });
    portal(F, 0, 14, 5, teal, { D: 6, cool: 1, lamp: '#F4F8FF', pool: 16 });
    for (const k of [1, 3]) {
      const S = frameOf(info, (info.streetWall + k) % n), w = S.L / 2;
      for (const e of [-1, 1]) {
        bump(S, e > 0 ? w - 32 : -w + 6, e > 0 ? w - 6 : -w + 32, 0, 2.4, Y + 4.6, T + 0.7, '#E3EAEA', WG, { bay: 3.2, bot: [PL, '#8E9496'], top: '#C9C3B8' });
        bump(S, e * 18 - 3, e * 18 + 3, 0, 1.3, Y, T + 4, '#7FB7C8', GL, { bay: 1.6, top: teal });
      }
      if (k === 3) { // הצד של נקודת בית החולים (צפון): חדר מיון — גגון אדום ארוך לאמבולנסים
        portal(S, 0, 20, 4.4, WHITE, { D: 8, canopy: '#C8312B', cool: 1, lamp: '#F4F8FF', pool: 20 });
        for (const e of [-9, 9]) { const p = S.P(e, 6.4), q = S.P(e, 0.1); info.g.beam(p[0], Y + 4.9, p[1], q[0], Y + 9.4, q[1], 0.16, col('#D8DCDF'), PL); }
      }
    }
    { const S = frameOf(info, (info.streetWall + 2) % n); bump(S, -11, 11, 0, 2.4, Y + 4.6, T - 1.6, '#E3EAEA', WG, { bay: 3.2, bot: [PL, '#8E9496'], top: '#C9C3B8' }); }
    mass(F, -14, 14, -58, -44, T - 1, T + 5, '#E3EAEA', [K.RIBBON, 3, 3.8, 1], { cap: teal, out: 0.5, ch: 1.1 });
    gear(F, 20, -32, 14, 20, T - 1, 3.4, '#B5B1AA'); gear(F, -22, -36, 10, 16, T - 1, 2.6, '#8F9396'); gear(F, 0, -51, 12, 8, T + 5.5, 2, '#8F9396');
    done.add('hospital');
  });

  // ---------- העירייה, המשטרה, הארכיון, הכיבוי, הקניון, המרינה ----------
  yield;
  safe('civic', () => {
    for (const b of world.buildings || []) {
      if (b.style === 'civic') civic(b);
      else if (b.style === 'firehouse') fire(b);
      else if (b.style === 'mall') mall(b);
      else if (b.style === 'marina') marinaClub(b);
      else if (b.style === 'gas') gas(b);
    }
  });
  function civic(b) {
    const isHall = b.poi === 'city_hall', isPolice = b.poi === 'police_hq';
    // ex: העירייה — לוחות אבן ומסד אבן מסותתת, המשטרה — לוחות בטון טרומי ומסד אבן (160+20), הארכיון — לבנים (80). וריאנט 3 והצבעים
    // המדויקים נבחרו כך שהשיידר לא ישים תריסי עץ של בית מגורים (bH ≥ 0.42 — הגרלה לפי צבע הקיר; לא לשנות גוון בלי לבדוק)
    const stone = '#DBCAA2', X = isHall ? 183.55 : isPolice ? 183.6 : 83.3;
    const info = block(b, { color: isHall ? stone : isPolice ? '#DCDED2' : '#C39B70', kind: K.PUNCHED, flH: 4.2, bay: 3.4, ex: X, h: b.h, cornice: { out: isHall ? 0.8 : 0.5, h: 1.3, color: isHall ? '#EFE3C6' : isPolice ? '#1F3F8A' : '#EADBBE' } });
    const F = frameOf(info), T = info.roofTop, Y = info.y0;
    const r = info.ring, i = info.streetWall, a = r[i], c = r[(i + 1) % r.length];
    const L = edgeLen(a, c), ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L, nx = uz, nz = -ux;
    if (isHall) {
      // עמודים, כרכוב ומדרגות
      const colH = Math.min(info.top - info.y0 - 2, 12);
      // (r7-roads) החזית קרובה לרחוב: העמודים נצמדים אליה כמה שצריך כדי לא לעמוד על הכביש
      const out = Math.min(...hallCols(L).map((s) => clear((d) => [a[0] + ux * s + nx * d, a[1] + uz * s + nz * d], 3, 1, 0.55)));
      for (const s of hallCols(L)) { // סימטרי סביב הדלת, עם מפתח אמצעי רחב
        const x = a[0] + ux * s + nx * out, z = a[1] + uz * s + nz * out;
        info.g.cyl(x, info.y0, z, 0.55, 0.5, colH, 9, col('#F4F1EA'), PL, { noTop: true });
        info.g.box(x, info.y0 + colH - 0.55, z, 1.4, 1.4, 0.55, Math.atan2(uz, ux), col('#EFE3C6'), PL, { noTop: true, bottom: true });
      }
      info.g.box((a[0] + c[0]) / 2 + nx * 2.2, info.y0 + colH, (a[1] + c[1]) / 2 + nz * 2.2, L, 4.6, 1.4, Math.atan2(uz, ux), col('#F4F1EA'), [K.PLAIN, 0, 3, 0]);
      for (let k = 0; k < 4; k++) info.g.box((a[0] + c[0]) / 2 + nx * (5.6 + k * 0.6), info.y0 - 0.6 + 0.0, (a[1] + c[1]) / 2 + nz * (5.6 + k * 0.6), L * 0.6, 0.6, 0.6 - k * 0.15, Math.atan2(uz, ux), col('#E6D3B3'), [K.STONE, 0, 3, 0]);
      // שני ביתני פינה עם גג נחושת, מגדל שטוח־גג עם דגל מעל האמצע, קיר עטרה מדורג, ואולם כניסה מואר מאחורי העמודים
      const cu = '#5E9A86', ST = [K.PUNCHED, b.id + 9, 4.2, X], ST2 = [K.PUNCHED, b.id + 9, 4.6, 10 + X];
      for (const e of [-1, 1]) {
        const s0 = e > 0 ? L / 2 - 11 : -L / 2 - 0.7, s1 = e > 0 ? L / 2 + 0.7 : -L / 2 + 11;
        mass(F, s0, s1, -11, 0.9, Y - 0.5, T + 2.6, stone, ST, { bay: 3.4, cap: '#EFE3C6', out: 0.6, ch: 1.1 });
        spire(F, s0 - 0.3, s1 + 0.3, -11.3, 1.2, T + 3.2, 4.2, cu, [K.TILES, 2, 3, 0]);
      }
      mass(F, -4.6, 4.6, -15, -5.8, T - 1, T + 10, stone, ST2, { bay: 3, cap: '#EFE3C6', out: 0.7, ch: 1.2 });
      mass(F, -3, 3, -13.4, -7.4, T + 10.6, T + 14.6, '#EFE3C6', [K.CURTAIN, 4, 4, 25], { bay: 1, cap: '#EFE3C6', out: 0.5 });
      // ראש שטוח עם כרכוב נחושת ודגל — מבנה ציבורי אזרחי (בלי צריח מחודד)
      mass(F, -3.6, 3.6, -14, -6.8, T + 14.9, T + 15.7, cu, PL, { cap: cu, out: 0.3, ch: 0.6, roof: cu });
      { const q = F.P(0, -10.4); info.g.cyl(q[0], T + 16, q[1], 0.09, 0.05, 6, 4, col('#D8DCDF'), PL, { noTop: true }); info.g.box(q[0] + ux * 1.1, T + 20.2, q[1] + uz * 1.1, 2.2, 0.05, 1.4, F.ang, col('#2F7FD1'), PL); }
      // קיר עטרה מלבני מדורג מעל הכניסה
      bump(F, -12, 12, -1.5, 0.85, T - 0.4, T + 1.8, '#EFE3C6', PL, { back: true, top: cu });
      bump(F, -7, 7, -1.5, 0.85, T + 1.8, T + 3.4, '#EFE3C6', PL, { back: true, top: cu });
      pane(F, -13.6, 13.6, 0.1, Y, Y + 5.4, '#8FA9B4', [K.CURTAIN, 6, 5.4, 25], 18);
      upQ(info.g, at3(F.P(-L / 2 + 11, 1.2), Y + colH - 0.02), at3(F.P(L / 2 - 11, 1.2), Y + colH - 0.02), at3(F.P(L / 2 - 11, 2), Y + colH - 0.02), at3(F.P(-L / 2 + 11, 2), Y + colH - 0.02), col(WARM), LAMPP, -1);
      if (env.spots) for (const s of [-10, 10]) { const q = F.P(s, 3.6); env.spots.push([q[0], q[1], 14, 0xffe2b0, 0.6, LAMP_SODIUM, 7]); }
      gear(F, 16, -26, 9, 7, T - 1, 2.6, '#B5B1AA'); gear(F, -16, -26, 9, 7, T - 1, 2.6, '#B5B1AA');
      // שעון ודגלים
      board.add(cellOf(clockTexture()), new THREE.CircleGeometry(2.2, 32), (a[0] + c[0]) / 2 + nx * 0.25, info.top - 3.2, (a[1] + c[1]) / 2 + nz * 0.25, Math.atan2(nx, nz), SIGN_EM);
      for (const t of [0.2, 0.8]) {
        const bx = a[0] + (c[0] - a[0]) * t, bz = a[1] + (c[1] - a[1]) * t;
        let d = 9; for (; d > 1.2; d -= 0.5) { const q = env.roadDist(bx + nx * d, bz + nz * d); if (!q || q.dist > 0.8) break; } // לא על הכביש
        const x = bx + nx * d, z = bz + nz * d;
        const y = env.H(x, z);
        info.g.cyl(x, y, z, 0.08, 0.05, 11, 6, col('#D8DCDF'), [K.PLAIN, 0, 3, 0]);
        info.g.box(x + ux * 0.9, y + 9.2, z + uz * 0.9, 1.8, 0.04, 1.2, Math.atan2(uz, ux), col('#F1F1EE'), [K.PLAIN, 0, 3, 0]);
        info.g.box(x + ux * 0.9, y + 9.55, z + uz * 0.9, 1.8, 0.05, 0.16, Math.atan2(uz, ux), col('#2F7FD1'), [K.PLAIN, 0, 3, 0]);
        info.g.box(x + ux * 0.9, y + 10.05, z + uz * 0.9, 1.8, 0.05, 0.16, Math.atan2(uz, ux), col('#2F7FD1'), [K.PLAIN, 0, 3, 0]);
      }
      wallSign(info, i, Math.min(L * 0.7, 26), 2.6, info.top - 0.2 - 2.6 - 4.8, tt('עיריית טורבו סיטי', { w: 1024, h: 110, bg: '#F4F1EA', fg: '#7a5a2a', size: 80 }), 0.25);
    } else if (isPolice) {
      wallSign(info, i, Math.min(L * 0.6, 18), 2.6, info.top - 4, tt('משטרה', { w: 1024, h: 150, bg: '#1F3F8A', fg: '#ffffff', size: 110 }));
      info.g.box((a[0] + c[0]) / 2 + nx * 0.1, info.y0 + 3.6, (a[1] + c[1]) / 2 + nz * 0.1, L, 0.2, 0.6, Math.atan2(uz, ux), col('#2F7FD1'), [K.GLOW, 0, 3, 0]);
      // מטה: מגדל פיקוד מזכוכית כחולה בפינה עם תורן וצלחת, כניסה כחולה מוגבהת עם פנסים כחולים, ושער רכב
      const nv = '#1F3F8A';
      mass(F, L / 2 - 11.5, L / 2 + 0.6, -12, 0.8, Y - 0.5, T + 8, '#4F86B8', [K.CURTAIN, 8, 4.2, 2], { bay: 1.7, cap: nv, out: 0.6, ch: 1.4 });
      { const p = F.P(L / 2 - 5.5, -5.5), y = T + 8.8; info.g.cyl(p[0], y, p[1], 0.25, 0.08, 10, 5, col('#D8DCDF'), PL, { noTop: true }); info.g.box(p[0], y + 10, p[1], 0.5, 0.5, 0.5, 0, col('#ff2a1a'), GLOWP);
        const q = F.P(L / 2 - 8.8, -8.5); info.g.cyl(q[0], y, q[1], 0.3, 1.7, 1.1, 9, col('#ECECEA'), PL, { topCol: col('#B9C0C4') }); }
      bump(F, -5.5, 5.5, 0, 0.7, Y, info.top - 4.6, '#E9E7DE');
      pane(F, -4.4, 4.4, 0.76, Y + 5.6, info.top - 5.2, '#4F86B8', [K.CURTAIN, 14, 3.6, 20], 5);
      portal(F, 0, 9, 3.7, nv, { out: 1.2, D: 3.6, cool: 1, lamp: '#DCEBFF', pool: 13 });
      for (const e of [-1, 1]) bump(F, e * 6.2 - 0.3, e * 6.2 + 0.3, 0, 0.6, Y + 2.5, Y + 3.3, '#2F7FD1', GLOWP);
      bump(F, -L / 2 + 2.6, -L / 2 + 10.4, 0, 0.5, Y, Y + 4.6, '#C9CCC8'); pane(F, -L / 2 + 3.3, -L / 2 + 9.7, 0.55, Y, Y + 3.8, '#54606A', LV, 6);
      mass(F, -L / 2 + 4, 6, -28, -12, T - 1, T + 3.4, '#DCDED2', [K.RIBBON, 4, 4.4, 1], { cap: nv }); gear(F, 14, -26, 8, 6, T - 1, 2.6, '#8F9396');
    } else {
      wallSign(info, i, Math.min(L * 0.6, 16), 2.2, info.top - 3.6, tt(b.poi === 'archive' ? 'ארכיון העיר' : 'בניין ציבורי', { w: 1024, h: 140, bg: '#EFE6D2', fg: '#5a4a2a', size: 96 }));
      // ארכיון: מגדל מחסן אטום (כספת) לצד הבניין, אכסדרה גבוהה עם עמודים מרובעים ומדרגות, ואולם קריאה מואר על הגג
      const lt = '#EADBBE', e = L / 2;
      mass(F, 8.5, e + 0.6, -17, 0.9, Y - 0.5, T + 7.5, '#8A6A4C', [K.METAL, 6, 3, 0], { bay: 0.9, cap: lt, out: 0.45, ch: 1.1 });
      pane(F, 8.9 + (e - 8.5) / 2 - 0.45, 8.9 + (e - 8.5) / 2 + 0.45, 0.96, Y + 5, T + 5.6, '#8FA9B4', [K.CURTAIN, 5, 3.4, 20], 1);
      pane(F, -7.2, 7.2, 0.1, Y, Y + 8.5, '#8FA9B4', [K.CURTAIN, 6, 4.25, 20], 8);
      for (const s of [-7.4, -3.7, 3.7, 7.4]) bump(F, s - 0.45, s + 0.45, 0, 1.1, Y, Y + 8.4, lt); // בלי עמוד באמצע: שם הדלת (rooms/entrance_civic.js)
      canopy(F, -8.3, 8.3, 1.5, Y + 8.4, 0.95, lt, { pool: 13, lamp: WARM });
      bump(F, -8.3, 8.3, 0, 1.5, Y - 0.4, Y + 0.18, '#D9CDB4');
      mass(F, -e + 3, 5, -20, -7, T - 1, T + 3.2, '#8FA9B4', [K.CURTAIN, 7, 4.2, 21], { bay: 1.6, cap: '#6B4F38', out: 0.6 });
    }
  }
  function fire(b) {
    const info = block(b, { color: '#B66448', kind: K.PUNCHED, flH: 4.5, bay: 3.6, ex: 83.6, h: b.h, cornice: { out: 0.4, h: 1.2, color: WHITE } });
    const r = info.ring, i = info.streetWall, a = r[i], c = r[(i + 1) % r.length];
    const L = edgeLen(a, c), ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L;
    for (const t of [0.2, 0.5, 0.8]) {
      const x = a[0] + (c[0] - a[0]) * t + uz * 0.06, z = a[1] + (c[1] - a[1]) * t - ux * 0.06;
      info.g.box(x, info.y0, z, Math.min(5, L * 0.26), 0.12, 4.4, Math.atan2(uz, ux), col('#C8312B'), [K.LOUVER, 0, 3, 0]);
    }
    wallSign(info, i, Math.min(L * 0.6, 16), 1.8, info.y0 + 5.2, tt('תחנת כיבוי והצלה', { w: 1024, h: 120, bg: '#C8312B', fg: '#ffffff', size: 80 }));
    // תחנת כיבוי: מגדל ייבוש צינורות ותצפית, מסגרות לבנות וצוהר בכל שער, גגון מואר לכל אורך השערים, מגורי הצוות על הגג
    const F = frameOf(info), Y = info.y0, T = info.roofTop, br = '#B66448', WN = [K.PUNCHED, b.id + 5, 4.5, 93.4];
    const hw = Math.min(5, L * 0.26) / 2;
    for (const s of [-0.3 * L, 0, 0.3 * L]) {
      for (const e of [-1, 1]) bump(F, s + e * (hw + 0.22) - 0.22, s + e * (hw + 0.22) + 0.22, 0, 0.4, Y, Y + 4.6, WHITE);
      pane(F, s - hw + 0.4, s + hw - 0.4, 0.16, Y + 2.35, Y + 3.15, '#8FA9B4', [K.CURTAIN, 5, 0.9, 20], 5);
    }
    canopy(F, -L / 2 + 0.6, 0.3 * L + hw + 0.6, 1.5, Y + 4.6, 0.4, WHITE, { cool: 1, lamp: '#F4F8FF', pool: 14 });
    const s0 = 0.3 * L + hw + 0.65, s1 = L / 2 + 0.5;
    mass(F, s0, s1, -4.6, 0.7, Y - 0.5, Y + 15, br, WN, { bay: 2.2, cap: WHITE, out: 0.3, ch: 0.7 });
    mass(F, s0 + 0.2, s1 - 0.2, -4.4, 0.5, Y + 15.4, Y + 18, '#5E6468', LV, { cap: '#C8312B', out: 0.55, ch: 0.9 });
    { const p = F.P((s0 + s1) / 2, -2); info.g.cyl(p[0], Y + 18.5, p[1], 0.5, 0.4, 0.8, 7, col('#ff3a2a'), GLOWP); }
    mass(F, -L / 2 + 3, 5, -17, -5, T - 1, T + 3, WHITE, [K.RIBBON, 6, 4, 2], { cap: '#C8312B' });
  }
  function mall(b) {
    const info = block(b, { color: '#B9C6C9', kind: K.CURTAIN, flH: 4.9, bay: 5, ex: 3, h: b.h, cornice: { out: 1, h: 2.2, color: '#EFE6D2' }, lobby: { h: 4.4, bay: 4.5, kind: K.STORE, ex: 14, color: '#8F8674' } });
    const tex = tt('', { w: 1024, h: 256, draw: (g, w, h) => {
      g.fillStyle = '#0f2a3a'; g.fillRect(0, 0, w, h);
      if (!env.brands.drawBrand(g, 'mall', 'logo', w - 330, 14, 310, h - 28, 'contain')) { g.fillStyle = '#FFE08A'; g.fillRect(w - 300, 40, 260, h - 80); }
      g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'middle';
      g.font = `900 120px ${FONT}`; g.fillStyle = '#FFE08A'; g.fillText('קניון טורבו', w - 360, h / 2 + 4);
    } });
    roofSign(info, 26, 6.5, tex);
    // קניון: אטריום זכוכית מואר בשתי הכניסות (הרחוב, והצד של נקודת הקניון), קופסאות צבע תלויות מעל החנויות, רצועת גגון, כיפת אור
    const T = info.roofTop, Y = info.y0, poi = pois.get('mall'), GLS = [K.CURTAIN, 21, 4.9, 22];
    let near = 0, nd = Infinity;
    info.ring.forEach((p, k) => { const q = info.ring[(k + 1) % info.ring.length], d = poi ? Math.hypot((p[0] + q[0]) / 2 - poi.x, (p[1] + q[1]) / 2 - poi.z) : 0; if (d < nd) { nd = d; near = k; } });
    const CB = ['#2FA39A', '#E8A648', '#DB6B55', '#7DB8CF', '#F0C65A'];
    // הדלתות הנוספות (mall/exterior.js): אמצע כל קיר חוץ מהחזית — הנקודה, הכיוון החוצה, וכמה הזכוכית בולטת שם
    b.gates = info.ring.map((_, k) => { const F = frameOf(info, k), o = F.P(0, 0), n = F.P(0, 1); return { x: o[0], z: o[1], nx: n[0] - o[0], nz: n[1] - o[1], wall: k, front: k === info.streetWall ? 1.45 : 0, len: F.L, near: k === near }; }).filter((q) => !q.near && q.len > 40);
    info.ring.forEach((_, k) => {
      const F = frameOf(info, k), w = F.L / 2, main = k === info.streetWall || k === near;
      if (main) {
        const v = w > 60 ? 15 : 12;
        bump(F, -v, v, -6, 1.45, Y, T + (k === near ? 5 : 0.4), '#7FB0BE', GLS, { bay: 2.4, top: '#C9C3B8' });
        for (const e of [-1, 1]) bump(F, e * v - 0.9, e * v + 0.9, -6, 1.5, Y, T + (k === near ? 6 : 1), '#EFE6D2');
        { const R = [F.P(-v - 0.9, -1), F.P(v + 0.9, -1), F.P(v + 0.9, 1.45), F.P(-v - 0.9, 1.45)], X = R.map((q) => q[0]), Z = R.map((q) => q[1]); env.addCollider({ minX: Math.min(...X), maxX: Math.max(...X), minZ: Math.min(...Z), maxZ: Math.max(...Z), h: T - Y, id: b.id, y0: Y - 1, y1: T, exact: true }, R); } // קיר הזכוכית שבולט — מוצק
        const D = reach(F, -v, v, 6); if (k === near) b.canopyD = D; { const q = b.gates.find((g) => g.wall === k); if (q) q.canopyD = D; }
        bump(F, -v - 1, v + 1, 1.45, D, Y + 5, Y + 5.8, '#EFE6D2', PL, { bot: [PL, '#D8D2C4'] });
        for (const s of [-8, 0, 8]) upQ(info.g, at3(F.P(s - 2.5, 2.2), Y + 4.97), at3(F.P(s + 2.5, 2.2), Y + 4.97), at3(F.P(s + 2.5, D - 1), Y + 4.97), at3(F.P(s - 2.5, D - 1), Y + 4.97), col(WARM), LAMPP, -1);
        if (env.spots) for (const s of [-8, 8]) { const p = F.P(s, D); env.spots.push([p[0], p[1], 15, 0xffe2b0, 0.6, LAMP_SODIUM, 5]); }
      }
      const xs = main ? (w > 60 ? [-57, -31, 29, 56] : [-33, 32]) : (w > 60 ? [-42, 20] : [-24, 18]);
      xs.forEach((s, j) => { const hw = 7 + ((j * 7 + k * 3) % 5), y1 = Y + 6.4 + ((j + k) % 3) * 1.6; bump(F, s - hw, s + hw, 0, 1.2 + (j % 2) * 0.8, y1, Math.min(T - 2.8, y1 + 8 + (j % 3)), CB[(j + k) % 5], PL, { bot: [PL, '#6E6A62'] }); });
    });
    {
      const F = frameOf(info, near), dp = frameOf(info, (near + 1) % 4).L, q = F.P(0, -dp / 2), gl = col('#8FC0D0');
      // רצועת אור לאורך הקניון וכיפת זכוכית במרכז
      const A = [F.P(-5, -7), F.P(5, -7), F.P(5, -dp / 2 + 11), F.P(-5, -dp / 2 + 11)], r0 = F.P(0, -7), r1 = F.P(0, -dp / 2 + 11), y = T - 0.9;
      info.g.quadAuto(at3(A[3], y), at3(A[0], y), at3(r0, y + 4.4), at3(r1, y + 4.4), gl, GLS, [16, 0], [0, 0], [0, 6], [16, 6]);
      info.g.quadAuto(at3(A[1], y), at3(A[2], y), at3(r1, y + 4.4), at3(r0, y + 4.4), gl, GLS, [0, 0], [16, 0], [16, 6], [0, 6]);
      info.g.cyl(q[0], y, q[1], 14, 14, 1.6, 12, col('#EFE6D2'), PL, { noTop: true });
      info.g.cyl(q[0], y + 1.6, q[1], 13.6, 10, 4.6, 12, gl, [K.CURTAIN, 22, 2.4, 21], { noTop: true, bays: 3 });
      info.g.cyl(q[0], y + 6.2, q[1], 10, 0, 3.2, 12, gl, [K.CURTAIN, 23, 2.4, 21], { noTop: true, bays: 3 });
      for (const [s, d, a, c] of [[-44, -40, 20, 12], [46, -62, 22, 12]]) gear(F, s, d, a, c, T - 0.9, 3.4, '#B5B1AA');
    }
    anim.mallSign = { tex, redraw: () => { tex.image = tt('', { w: 1024, h: 256, draw: (g, w, h) => {
      g.fillStyle = '#0f2a3a'; g.fillRect(0, 0, w, h);
      env.brands.drawBrand(g, 'mall', 'logo', w - 330, 14, 310, h - 28, 'contain');
      g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'middle';
      g.font = `900 120px ${FONT}`; g.fillStyle = '#FFE08A'; g.fillText('קניון טורבו', w - 360, h / 2 + 4);
    } }).image; board.redraw(cellOf(tex), env.renderer ? env.renderer() : null); } };
  }
  function marinaClub(b) {
    const info = block(b, { color: WHITE, kind: K.RIBBON, flH: 2.7, bay: 2.4, ex: 2, h: b.h, cornice: { out: 0.9, h: 0.75, color: '#14506A' } });
    wallSign(info, info.streetWall, 10, 1.6, info.top - 2.0, tt('מועדון השייט', { w: 1024, h: 160, bg: '#1E8FA6', fg: '#ffffff', size: 100 }));
    // מועדון שייט: "גשר פיקוד" מזכוכית על הגג, תורן ספינה עם מפרשים, מרפסת סיפון לכיוון המים, כניסה מוארת
    const F = frameOf(info), T = info.roofTop, Y = info.y0, e = F.L / 2, tl = '#1E8FA6';
    mass(F, 0.5, e - 1.2, -9, -2.4, T - 0.9, T + 2.9, '#7FB7C8', [K.CURTAIN, 5, 3.6, 21], { bay: 1.3, cap: WHITE, out: 0.9, ch: 0.5 });
    mass(F, 2.6, e - 3.4, -7.6, -4, T + 3.1, T + 5.4, WHITE, [K.CURTAIN, 6, 2.3, 21], { bay: 1.2, cap: tl, out: 0.6, ch: 0.45 });
    {
      const m = F.P(-4.4, -6), w = '#E9ECEC', H = 13.5;
      info.g.cyl(m[0], T - 0.9, m[1], 0.2, 0.09, H, 6, col(w), PL, { noTop: true });
      const B1 = F.P(-9.4, -6), B2 = F.P(-0.4, -6);
      info.g.beam(B1[0], T + 1.6, B1[1], m[0], T + 1.6, m[1], 0.16, col('#8A5A32'), PL);
      const sail = (p, q, r, c) => { info.g.triAuto(p, q, r, col(c), PL); info.g.triAuto(q, p, r, col(c), PL); };
      sail(at3(F.P(-9.2, -6), T + 1.8), at3(F.P(-4.6, -6), T + 1.8), at3(m, T + H - 2), WHITE);
      sail(at3(F.P(-4.2, -6), T + 3.4), at3(B2, T + 3.4), at3(m, T + H - 3.5), tl);
    }
    portal(F, 7.5, 3.6, 3.05, tl, { D: 2.6 });
    pane(F, -e, e, 0.06, Y, Y + 0.55, tl, PL);
    const S = frameOf(info, (info.streetWall + 2) % 4);
    bump(S, -e + 1, e - 1, 0, 3, Y + 3.05, Y + 3.35, WHITE, PL, { bot: [PL, '#8A5A32'], top: '#A9794C' });
    bump(S, -e + 1.1, e - 1.1, 0, 2.9, Y + 3.35, Y + 4.3, '#9FC8D8', [K.GLASS, 4, 0.95, 0], { noTop: true, bay: 1.4 });
  }
  function gas(b) {
    const ring = normRing(b.poly);
    const [cx, cz] = centroid(ring);
    const g = env.geo(cx, cz, 'walls');
    const y0 = env.H(cx, cz), site = fuelSite(b.poly, env.H), yS = site.floor; // yS — רצפת החנות (במדרון גבוהה מהמשאבות)
    // חנות קטנה בצד אחד, חופה גדולה מעל המשאבות
    let A = ring[0], B = ring[1], D = ring[3];
    if (edgeLen(ring[0], ring[1]) < edgeLen(ring[1], ring[2])) { A = ring[1]; B = ring[2]; D = ring[0]; }
    const Lx = edgeLen(A, B), Lz = edgeLen(A, D);
    const ux = (B[0] - A[0]) / Lx, uz = (B[1] - A[1]) / Lx, vx = (D[0] - A[0]) / Lz, vz = (D[1] - A[1]) / Lz;
    const ang = Math.atan2(uz, ux);
    const shopX = A[0] + ux * Lx * 0.82 + vx * Lz * 0.5, shopZ = A[1] + uz * Lx * 0.82 + vz * Lz * 0.5;
    // החנות: קופסת ויטרינות עם מסד (הקרקע משופעת), חזית מוארת לכביש, כרכוב צהוב וגגון
    const G = { g, y0, L: Lx, ang, P: (s, d) => [A[0] + ux * (Lx / 2 - s) + vx * (Lz + d), A[1] + uz * (Lx / 2 - s) + vz * (Lz + d)] }; // הצד של הכביש (מול A–B)
    const ss = -Lx * 0.32, sw = Lx * 0.15, d1 = -Lz * 0.1, d0 = -Lz * 0.9;
    mass(G, ss - sw, ss + sw, d0, d1, yS, yS + 4.2, WHITE, PL, { bay: 3, cap: '#F5B700', out: 0.3, ch: 0.9 });
    bump(G, ss - sw, ss + sw, d0, d1, Math.min(yS - 1.6, site.low - 0.6), yS, '#8F8A80', PL, { back: true, noTop: true });
    pane(G, ss - sw + 0.5, ss + sw - 0.5, d1 + 0.05, yS + 0.1, yS + 3.1, '#8FB4C8', [K.CURTAIN, 6, 3, 20], 4);
    { const F2 = { ...G, P: (s, d) => G.P(s, d + d1) }; canopy(F2, ss - sw, ss + sw, 1.8, yS + 3.15, 0.25, '#C8312B', { pool: 8, cool: 1 }); }
    gear(G, ss + 0.8, -Lz * 0.6, 2.4, 2, yS + 4.7, 1.3, '#B5B1AA');
    // החופה: תקרה לבנה עם לוחות אור, מצח צהוב עם פס אדום זוהר, ושכבה עליונה מוגבהת
    const canX = A[0] + ux * Lx * 0.36 + vx * Lz * 0.5, canZ = A[1] + uz * Lx * 0.36 + vz * Lz * 0.5, cs = Lx * 0.14;
    const cw = Lx * 0.31, cd = Lz * 0.45, md = -Lz * 0.5;
    addDry('gas-' + Math.round(cx) + ',' + Math.round(cz), [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => G.P(cs + i * cw, md + j * cd)), y0 - 2, y0 + 5.3);
    bump(G, cs - cw, cs + cw, md - cd, md + cd, y0 + 5.05, y0 + 6.2, '#F5B700', PL, { back: true, bot: [PL, '#F1F1EE'], top: '#E9E4DA' });
    bump(G, cs - cw - 0.04, cs + cw + 0.04, md - cd - 0.04, md + cd + 0.04, y0 + 5.05, y0 + 5.3, '#C8312B', GLOWP, { back: true, noTop: true });
    bump(G, cs - cw * 0.72, cs + cw * 0.72, md - cd * 0.55, md + cd * 0.55, y0 + 6.2, y0 + 7.1, WHITE, PL, { back: true, top: '#C9C3B8' });
    for (const s of [-0.62, 0, 0.62]) for (const t of [-0.5, 0.5]) {
      const c0 = cs + s * cw, e0 = md + t * cd, q = (i, j) => at3(G.P(c0 + i * 1.7, e0 + j * 1.5), y0 + 5.02);
      upQ(g, q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), col('#F4F8FF'), GLOWP, -1);
    }
    for (const s of [-0.22, 0.22]) for (const t of [-0.25, 0.25]) {
      const x = canX + ux * Lx * s + vx * Lz * t, z = canZ + uz * Lx * s + vz * Lz * t;
      const yp = env.H(x, z);
      g.cyl(x, yp - 0.8, z, 0.25, 0.25, y0 + 5.1 - yp + 0.8, 7, col('#D8DCDF'), PL, { noTop: true });
      g.box(x, yp - 0.8, z, 0.8, 0.8, 2.0, ang, col('#F5B700'), PL);
    }
    for (const t of [-0.25, 0.25]) {
      const x = canX + vx * Lz * t, z = canZ + vz * Lz * t;
      const yp = env.H(x, z);
      g.box(x, yp - 0.6, z, 4.6, 1.3, 0.8, ang, col('#D8D2C4'), PL);
      g.box(x, yp + 0.2, z, 1.0, 0.6, 1.75, ang, col('#F1F1EE'), PL);
      g.box(x, yp + 1.5, z, 1.02, 0.62, 0.3, ang, col('#C8312B'), GLOWP);
    }
    // עמוד מחירים עם המותג
    const px = A[0] + vx * 1.5, pz = A[1] + vz * 1.5, yq = env.H(px, pz);
    g.box(px, yq, pz, 0.5, 0.5, 7, ang, col('#4A4F55'), [K.PLAIN, 0, 3, 0]);
    const tex = tt('', { w: 256, h: 512, draw: (x2, w, h) => {
      x2.fillStyle = '#0f3a5a'; x2.fillRect(0, 0, w, h);
      if (!env.brands.drawBrand(x2, 'fuel', 'logo', 12, 12, w - 24, 200, 'contain')) { x2.fillStyle = '#F5B700'; x2.fillRect(12, 12, w - 24, 200); }
      x2.direction = 'rtl'; x2.textAlign = 'center'; x2.font = `800 44px ${FONT}`; x2.fillStyle = '#FFE08A'; x2.fillText('דלק טורבו', w / 2, 270);
      x2.font = `700 40px ${FONT}`; x2.fillStyle = '#F3F7FA'; x2.direction = 'ltr';
      x2.fillText('95   7.29', w / 2, 350); x2.fillText('98   8.11', w / 2, 410); x2.fillText('D    7.64', w / 2, 470);
    } });
    board.add(cellOf(tex), new THREE.PlaneGeometry(2.0, 4.0), px - vx * 0.3, yq + 5.0, pz - vz * 0.3, Math.atan2(-vx, -vz), SIGN_EM);
    board.add(cellOf(tex), new THREE.PlaneGeometry(2.0, 4.0), px + vx * 0.3, yq + 5.0, pz + vz * 0.3, Math.atan2(vx, vz), SIGN_EM);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of ring) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
    // לרכבים — הקופסה הישרה, כמו קודם (whole). ליוסף — הקיר עצמו: התחנה מסובבת, והקופסה עצרה אותו באלכסון לפני הדלת
    const wallAt = (u, v) => [A[0] + ux * Lx * u + vx * Lz * v, A[1] + uz * Lx * u + vz * Lz * v];
    env.addCollider({ minX: shopX - 4, maxX: shopX + 4, minZ: shopZ - 4, maxZ: shopZ + 4, h: 4.2 + yS - y0, id: b.id, y0, y1: yS + 4.2, exact: true, whole: true }, [wallAt(0.67, 0.1), wallAt(0.97, 0.1), wallAt(0.97, 0.9), wallAt(0.67, 0.9)]);
    buildFuelSite(env, site, board, b.id);
    void minX; void maxX; void minZ; void maxZ;
  }

  // ---------- מזרקת כיכר העיר ----------
  yield;
  safe('fountain', () => {
    const p = pois.get('city_square'); if (!p) return;
    const g = env.geo(p.x, p.z, 'walls');
    const y = env.H(p.x, p.z) + 0.25;
    g.cyl(p.x, y - 0.3, p.z, 7.5, 7.5, 0.85, 32, col('#E6D3B3'), [K.STONE, 0, 3, 0], { topCol: col('#EFE6D2') });
    g.cyl(p.x, y + 0.4, p.z, 1.4, 1.0, 1.6, 16, col('#EFE6D2'), [K.STONE, 0, 3, 0]);
    g.cyl(p.x, y + 2.0, p.z, 2.6, 2.4, 0.3, 20, col('#EFE6D2'), [K.STONE, 0, 3, 0]);
    // רכב לא נכנס למזרקה (נסעו לתוך הסילונים, והם יצאו מהגג). קופסאות דקות בתוך העיגול, לרכבים בלבד
    for (let k = -3; k <= 3; k++) { const z = p.z + k * 2.1, hw = Math.sqrt(Math.max(0, 7.5 * 7.5 - (Math.abs(k) * 2.1) ** 2)); env.addCollider({ minX: p.x - hw, maxX: p.x + hw, minZ: z - 1.05, maxZ: z + 1.05, h: 1.4, id: 'fountain:' + k, y0: y - 0.5, y1: y + 1.1, rail: true, vehOnly: true }); }
    // המים והסילונים — רשת אחת (קריאת ציור אחת), מוצגת רק מקרוב; הסילונים "נושמים" (גובה) רק כשהמצלמה ממש קרובה
    anim.jets = fountain(p.x, y, p.z);
    group.add(anim.jets.mesh);
    done.add('fountain');
  });

  // ---------- הרמפות של עשר הקפיצות ----------
  yield;
  safe('stunts', () => { buildStuntRamps(env, { K, col, hash1 }); done.add('stunts'); });

  // ---------- עדכון ----------
  return {
    group, done,
    onCrests() { if (anim.onCrests) anim.onCrests(); },
    onBrands() { if (anim.mallSign) anim.mallSign.redraw(); },
    // (היה: הסתרת המסכים של האצטדיון — הוחלף בהיכל התערוכות; נשאר לתאימות)
    hideBoards() { let n = 0; for (const b of anim.boards || []) if (!b.hidden) { board.hide(b); n++; } return n; },
    lightTint(c) { if (anim.beams) { anim.beams.mat.color.set(c); anim.beams.glow.material.color.set(c); } }, // אור זהוב ("שומר האור"): צבע בלבד
    frame(night, t, cam, lit = false) { // lit — מ-lighthouseLit (city/index.js); מי שעוטף את frame מעביר את כל הפרמטרים
      const tq = MK ? performance.now() : 0;
      const cx = cam ? cam.x : 2000, cz = cam ? cam.z : 2000;
      if (anim.beams) {
        anim.beams.pivot.rotation.y = -t * 0.8;
        anim.beams.mat.opacity = night * 0.22;
        anim.beams.pivot.visible = lit && night > 0.02;
        anim.beams.glow.material.opacity = lit ? night * 0.9 : 0;
      }
      // אורות האנטנה: בלילה — מכל מקום; ביום — רק מקרוב (קריאת ציור)
      for (const b of anim.blink) b.m.visible = Math.sin(t * Math.PI * 2 * b.rate * 0.5) > 0.2 && (night > 0.3 || Math.hypot(b.x - cx, b.z - cz) < 800);
      // עגורנים (סבב 2 של גרסה 2): עובדים רק כשאוניית המכולות עוגנת ברציף (PORT מ-transit.js). מחזור של 48 שנ' —
      // העגלה נוסעת מעל האונייה, התופסן יורד, מרים מכולה, חוזר מעל הרציף ומוריד אותה; המכולה האחרונה נשארת על הרציף.
      // בלי אונייה: העגלה חונה מעל הרציף והתופסן למעלה, ריק.
      // (r5-port) התנועה מגיעה מפנקס המכולות: PORT.cranes[k].st = { x — העגלה, z, y — ראש המכולה / תחתית התופסן }. המכולות מצוירות שם.
      for (const c of anim.cranes) {
        if (Math.abs(c.x - cx) + Math.abs(c.z - cz) > 2200) continue;
        const st = PORT.cranes[c.k] && PORT.cranes[c.k].st;
        const px = st ? st.x : c.x, pz = st ? st.z : c.z, ty = c.y0 + c.H + 1.0, sy = st ? st.y + 0.3 : ty - 6;
        // עומד: אותן מטריצות — לא כותבים אותן שוב (ולא מעלים שוב לכרטיס)
        if (c.sx === px && c.sy === sy && c.sz === pz) continue;
        c.sx = px; c.sy = sy; c.sz = pz;
        pull.setMatrix(c.items[0], _m4.compose(_v3.set(px, ty, pz), c.q, _s3.set(1, 1, 1)).elements);
        pull.setMatrix(c.items[1], _m4.compose(_v3.set(px, sy, pz), c.q, _s3.set(1, 1, 1)).elements);
        pull.setMatrix(c.items[2], _m4.compose(_v3.set(px, ty - 1.2, pz), c.q, _s3.set(1, Math.max(0.1, ty - 1.2 - sy), 1)).elements);
      }
      if (anim.jets) anim.jets.frame(night, t, cx, cz);
      if (MK) MK.add('city.lm.anim', performance.now() - tq);
    },
  };
}

const at3 = (p, y) => [p[0], y, p[1]];
const smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const _m4 = new THREE.Matrix4(), _v3 = new THREE.Vector3(), _s3 = new THREE.Vector3();
// איחוד גאומטריות (position/normal/uv) לגאומטריה אחת בלי אינדקס
function mergeNonIndexed(list) {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    if (!parts.every((g) => g.attributes[name])) continue;
    const n = parts[0].attributes[name].itemSize;
    const arr = new Float32Array(parts.reduce((s, g) => s + g.attributes[name].count * n, 0));
    let o = 0;
    for (const g of parts) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, n));
  }
  out.computeBoundingSphere();
  return out;
}
// מזרקת הכיכר: המים (עיגול) ו-9 סילונים (מנסרות מתחדדות, נוטות החוצה) — רשת אחת בצבע קודקוד; מוצגת עד 350 מ',
// והסילונים "נושמים" (גובה, ±10%) רק עד 150 מ' — עדכון הקודקודים של הסילונים בלבד (~430 קודקודים)
function fountain(px, y, pz) {
  const P = [], N = [], C = [];
  const water = new THREE.Color(0x1e8fa6), jet = new THREE.Color(0xf2fbfa);
  const push = (x, yy, z, n, c) => { P.push(x, yy, z); N.push(n[0], n[1], n[2]); C.push(c.r, c.g, c.b); };
  const seg = 40;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    // מעל פני האבן (y + 0.55): קודם המים היו 5 ס"מ בתוכה, והמזרקה נראתה כמו משטח לבן
    push(px, y + 0.6, pz, [0, 1, 0], water);
    push(px + Math.cos(a1) * 7, y + 0.6, pz + Math.sin(a1) * 7, [0, 1, 0], water);
    push(px + Math.cos(a0) * 7, y + 0.6, pz + Math.sin(a0) * 7, [0, 1, 0], water);
  }
  const jetStart = P.length / 3;
  // סילון מקומי: מנסרה של 8 צלעות, רדיוס 0.16 → 0.05, גובה 1 (מוגדל ב-scale)
  const JS = 8, local = [];
  for (let i = 0; i < JS; i++) {
    const a0 = (i / JS) * Math.PI * 2, a1 = ((i + 1) / JS) * Math.PI * 2;
    const q = (a, r, h) => [Math.cos(a) * r, h, Math.sin(a) * r];
    const A = q(a0, 0.16, 0), B = q(a1, 0.16, 0), Ct = q(a1, 0.05, 1), D = q(a0, 0.05, 1);
    const am = (a0 + a1) / 2, n = [Math.cos(am), 0.1, Math.sin(am)];
    for (const v of [A, Ct, B, A, D, Ct]) local.push([v, n]);
  }
  const jets = [];
  for (let k = 0; k < 9; k++) {
    const a = (k / 8) * Math.PI * 2;
    const mid = k === 8;
    const pos = mid ? new THREE.Vector3(px, y + 2.3, pz) : new THREE.Vector3(px + Math.cos(a) * 4.6, y + 0.5, pz + Math.sin(a) * 4.6);
    const q = mid ? new THREE.Quaternion() : new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25));
    const sc = mid ? [1.4, 4.5, 1.4] : [1, 3.2, 1];
    jets.push({ pos, q, sc, at: P.length / 3 });
    for (let i = 0; i < local.length; i++) push(0, 0, 0, [0, 1, 0], jet); // ממולא ב-place
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3));
  const pa = geo.attributes.position, na = geo.attributes.normal;
  const m = new THREE.Matrix4(), nm = new THREE.Matrix3(), s = new THREE.Vector3();
  // בלי סגירות, פירוק מערכים וקריאות setXYZ (רץ בכל פריים ליד הכיכר — ~430 קודקודים, ~33 ק"ב לפריים): הסילון המקומי
  // בטבלה שטוחה, המטריצות נקראות ישר, והתוצאה נכתבת ישר למערכים. אותו חישוב כמו applyMatrix4 / applyMatrix3().normalize()
  const nl = local.length, LT = new Float64Array(nl * 6);
  local.forEach(([lv, ln], i) => { LT.set(lv, i * 6); LT.set(ln, i * 6 + 3); });
  const PA = pa.array, NA = na.array, JR = { start: jetStart * 3, count: (pa.count - jetStart) * 3 };
  const place = (t) => {
    if (pa.updateRanges.length && na.updateRanges.length) return; // r8-fast: הקודם עוד לא עלה לכרטיס — המזרקה לא בתמונה
    const E = m.elements, Q = nm.elements;
    for (let k = 0; k < jets.length; k++) {
      const j = jets[k];
      m.compose(j.pos, j.q, s.set(j.sc[0], j.sc[1] * (0.9 + 0.1 * Math.sin(t * 6 + k)), j.sc[2]));
      nm.getNormalMatrix(m);
      for (let i = 0; i < nl; i++) {
        const o = i * 6, a = (j.at + i) * 3;
        const x = LT[o], yy = LT[o + 1], z = LT[o + 2];
        const w = 1 / (E[3] * x + E[7] * yy + E[11] * z + E[15]);
        PA[a] = (E[0] * x + E[4] * yy + E[8] * z + E[12]) * w;
        PA[a + 1] = (E[1] * x + E[5] * yy + E[9] * z + E[13]) * w;
        PA[a + 2] = (E[2] * x + E[6] * yy + E[10] * z + E[14]) * w;
        const lx = LT[o + 3], ly = LT[o + 4], lz = LT[o + 5];
        const nx = Q[0] * lx + Q[3] * ly + Q[6] * lz, ny = Q[1] * lx + Q[4] * ly + Q[7] * lz, nz = Q[2] * lx + Q[5] * ly + Q[8] * lz;
        const l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
        NA[a] = nx * l; NA[a + 1] = ny * l; NA[a + 2] = nz * l;
      }
    }
    // אותו טווח תמיד; נוסף רק אם הקודם כבר הועלה (כשהמזרקה לא בתמונה, רשימת הטווחים גדלה בכל פריים)
    if (!pa.updateRanges.length) pa.updateRanges.push(JR);
    if (!na.updateRanges.length) na.updateRanges.push(JR);
    pa.needsUpdate = true; na.needsUpdate = true;
  };
  place(0);
  pa.setUsage(THREE.DynamicDrawUsage); na.setUsage(THREE.DynamicDrawUsage);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(px, y + 3, pz), 9);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0, emissive: 0x9fd8ff, emissiveIntensity: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'fountain';
  mesh.matrixAutoUpdate = false;
  mesh.userData.shadow = false;
  return {
    mesh,
    frame(night, t, cx, cz) {
      const d = Math.hypot(px - cx, pz - cz);
      mesh.visible = d < 350;
      if (!mesh.visible) return;
      mat.emissiveIntensity = night * 0.25;
      if (d < 150) place(t);
    },
  };
}

// מרובע שפונה למעלה (dir=1) או למטה (dir=−1)
function upQ(g, a, b, c, d, colr, par, dir) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
  const ny = uz * wx - ux * wz;
  if (ny * dir >= 0) g.quadAuto(a, b, c, d, colr, par); else g.quadAuto(a, d, c, b, colr, par);
  void uy; void wy;
}
// מרובע אנכי שפונה אל הנקודה (px,pz)
function faceTo(g, a, b, c, d, colr, par, px, pz) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
  const nx = uy * wz - uz * wy, nz = ux * wy - uy * wx;
  const mx = (a[0] + c[0]) / 2, mz = (a[2] + c[2]) / 2;
  if (nx * (px - mx) + nz * (pz - mz) >= 0) g.quadAuto(a, b, c, d, colr, par); else g.quadAuto(a, d, c, b, colr, par);
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function beamTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(0.15, 'rgba(255,255,255,0.25)'); grd.addColorStop(1, 'rgba(255,255,255,1)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 256);
  return new THREE.CanvasTexture(c);
}
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.2, 'rgba(255,255,255,0.6)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
function helipadTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#3a3d41'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#F2C230'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 112, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#ffffff'; g.font = '900 150px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', 128, 136);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function clockTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#F4F1EA'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
  g.strokeStyle = '#2B2F2C'; g.lineWidth = 8; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.stroke();
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.beginPath(); g.moveTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100); g.lineTo(128 + Math.cos(a) * 114, 128 + Math.sin(a) * 114); g.stroke(); }
  g.lineWidth = 9; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 50); g.stroke();
  g.lineWidth = 6; g.beginPath(); g.moveTo(128, 128); g.lineTo(190, 128); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
void hash1;
