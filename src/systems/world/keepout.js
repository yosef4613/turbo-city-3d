// שטחים שאסור שתצמח בהם צמחייה (סבב 4), מעבר למה שב-world.json:
//   · שדה התעופה של city — המסלול, ציר ההסעה והקישורים, הרחבה (ומצולעי האספלט הנוספים). הגאומטריה — עותק של
//     החלק הרלוונטי מ-airportLayout (src/systems/city/airport/layout.js; מערכת לא מייבאת מתיקייה של מערכת אחרת).
//     כשמשנים שם את המסלול / ציר ההסעה / הרחבה / paved — לעדכן כאן.
//   · מגרש בית השכן (home) — מ-data/home/home.json (lot, drive), באותה המרה מקומי → עולם כמו ב-src/systems/home/n7.
//   · (r3-rail) המסילה בקטעים שעל הקרקע ועל הסוללה (חצץ, אדנים ומדרון) ומגדלי היציאה של התחנות — world.rail (גרסה 2).
// פונקציות טהורות (בלי three): מחזירות רשימת מצולעים [[x,z]…].
import { CRUISE_QUAY } from '../port/routes.js';
import { RAIL, railPath } from '../../shared/rail.js';
import { AIR } from '../../shared/air_plan.js';
import { CARGO, keepOut as airfieldKeep } from '../../shared/airfield_ext.js';

const bbox = (poly) => {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return { x0, x1, z0, z1 };
};
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const findArea = (world, id, kind) => (world.areas || []).find((a) => a.id === id) || (world.areas || []).find((a) => a.kind === kind);

// שדה התעופה: [המסלול, הקישור המערבי, הקישור המזרחי, ציר ההסעה, הרחבה] (כמו runway / paved ב-airportLayout)
export function airportKeepOut(world) {
  if (!world) return [];
  const rw = findArea(world, 'runway', 'runway');
  const term = (world.buildings || []).find((b) => b.poi === 'airport_terminal') || (world.buildings || []).find((b) => b.style === 'terminal');
  if (!rw || !Array.isArray(rw.poly) || !term || !Array.isArray(term.poly)) return [];
  const R = bbox(rw.poly), T = bbox(term.poly);
  const runway = { x0: R.x0, x1: R.x1, z: (R.z0 + R.z1) / 2, w: R.z1 - R.z0 };
  const zFace = T.z1;
  const taxi = { z: zFace + 94, x0: runway.x0 + 90, x1: runway.x1 - 85, w: 23 };
  const apron = { x0: 1480, x1: 2236, z0: zFace, z1: taxi.z - taxi.w / 2 };
  const hw = taxi.w / 2, xW = taxi.x0, xE = taxi.x1;
  return [
    rect(R.x0, R.z0, R.x1, R.z1),
    rect(xW - hw, taxi.z - hw, xW + hw, runway.z - runway.w / 2 + 2),
    rect(xE - hw, taxi.z - hw, xE + hw, runway.z - runway.w / 2 + 2),
    rect(xW - 30, taxi.z - hw, xE + 30, taxi.z + hw),
    rect(apron.x0, apron.z0, apron.x1, apron.z1 + 0.5),
    // "טורבו אוויר" (city/airport/aircenter.js): הדרך והחניה, האולם וההאנגר, הרחבה
    rect(AIR.road.x0 + 6, AIR.road.z - AIR.road.hw - 2, AIR.forecourt.x1 + 1, AIR.hall.z0), rect(AIR.hall.x0 - 3, AIR.hall.z0, AIR.hangar.x1 + 3, AIR.hall.z1), rect(AIR.apron.x0 - 3, AIR.apron.z0, AIR.apron.x1 + 3, AIR.apron.z1 + 1),
    ...(world.airfieldExt ? airfieldKeep() : []), // חניון המטוסים, הדרך ההיקפית והמצפה
    // אזור התובלה (city/airport/cargo): החצר, הדרך מהשער, הדרך הפנימית, ומשם עד המסוף ועמדות המטען; יציאת המשאיות
    rect(CARGO.yard.out.x - 8, CARGO.yard.z0 - 1, 1268, 3430), rect(1268, CARGO.lane.z - 6, CARGO.lane.x1 + 6, 3502), rect(1040, 3429, 1269, 3502), rect(CARGO.yard.out.x - 8, CARGO.yard.out.z - 10, CARGO.yard.out.x + 8, CARGO.yard.z0), [[1176, 3320], [1196, 3316], [1240, 3366], [1212, 3366]],
  ];
}

// מגרש בית השכן: גבול המגרש (cfg.lot, כולל הבית הצמוד) והשביל (cfg.drive), עם שוליים; → מצולעים בעולם
export function homeKeepOut(cfg, margin = 1.5) {
  if (!cfg || !Array.isArray(cfg.origin) || !Number.isFinite(cfg.rotY) || !Array.isArray(cfg.lot)) return [];
  const b = bbox(cfg.lot), m = margin, c = Math.cos(cfg.rotY), s = Math.sin(cfg.rotY), ox = cfg.origin[0], oz = cfg.origin[1];
  const W = ([x, z]) => [ox + x * c + z * s, oz - x * s + z * c]; // כמו toWorld של home
  return [rect(b.x0 - m, b.z0 - m, b.x1 + m, b.z1 + m), ...(cfg.drive || []).map((d) => rect(d.x0 - m, d.z0 - m, d.x1 + m, d.z1 + m))].map((q) => q.map(W));
}

// (r3-rail) המסילה על הקרקע/הסוללה: רצועה ברוחב הסוללה (+ שוליים), במקטעים של ~8 מ'; ומגדלי היציאה של התחנות
export function railKeepOut(world, heightAt) {
  const R = world && world.rail;
  if (!R || R.version !== 2 || !Array.isArray(R.y) || typeof heightAt !== 'function') return [];
  const P = railPath(R), out = [], a = {}, b = {};
  const step = 8;
  for (let s = 0; s < P.L; s += step) {
    P.at(s, a); P.at(Math.min(P.L, s + step), b);
    const ea = a.y - heightAt(a.x, a.z), eb = b.y - heightAt(b.x, b.z);
    if (ea >= RAIL.viaductMin && eb >= RAIL.viaductMin) continue;
    const wa = RAIL.hw + 1.5 * Math.max(0, Math.min(ea, RAIL.viaductMin)) + 2.0, wb = RAIL.hw + 1.5 * Math.max(0, Math.min(eb, RAIL.viaductMin)) + 2.0;
    out.push([[a.x + a.tz * wa, a.z - a.tx * wa], [b.x + b.tz * wb, b.z - b.tx * wb], [b.x - b.tz * wb, b.z + b.tx * wb], [a.x - a.tz * wa, a.z + a.tx * wa]]);
  }
  for (const st of R.stations || []) for (const ex of [st.exit, st.exit2]) if (ex) out.push(rect(ex.x - 6, ex.z - 6, ex.x + 6, ex.z + 6));
  // רכבת המשא: כל הקו על הקרקע, והמסופים (עגורן, ערימות, מחסן) — מלבן לאורך המסילה
  const F = R.freight;
  if (F && Array.isArray(F.pts) && Array.isArray(F.y)) {
    const FP = railPath(F), w = (F.hw || 2.4) + 4;
    for (let s = 0; s < FP.L; s += step) {
      FP.at(s, a); FP.at(Math.min(FP.L, s + step), b);
      out.push([[a.x + a.tz * w, a.z - a.tx * w], [b.x + b.tz * w, b.z - b.tx * w], [b.x - b.tz * w, b.z + b.tx * w], [a.x - a.tz * w, a.z + a.tx * w]]);
    }
    for (const t of F.terminals || []) {
      FP.at(t.s, a);
      const L2 = (t.len || 110) / 2 + 6, sg = t.stack || 1, nx = -a.tz * sg, nz = a.tx * sg;
      const c = (al, lat) => [a.x + a.tx * al + nx * lat, a.z + a.tz * al + nz * lat];
      out.push([c(-L2, -8), c(L2, -8), c(L2, 26), c(-L2, 26)]);
    }
  }
  return out;
}

// מוסך טורבו גדל (growth, data/garage/growth.json): המגרש של המתחם והסניף — בלי עצים ושיחים (שם נבנים המתחם והמטה, ושם האספלט)
export function growthKeepOut(cfg, margin = 2) {
  if (!cfg) return [];
  const out = [];
  const rect = (x, z, w, d, h) => {
    const f = [Math.sin(h), -Math.cos(h)], r = [Math.cos(h), Math.sin(h)], hu = w / 2 + margin, hv = d / 2 + margin;
    const P = (u, v) => [x + r[0] * u + f[0] * v, z + r[1] * u + f[1] * v];
    out.push([P(-hu, hv), P(hu, hv), P(hu, -hv), P(-hu, -hv)]);
  };
  const L = cfg.lots && (cfg.lots[cfg.lot] || cfg.lots.A);
  if (L) rect(L.x, L.z, L.w, L.d, L.heading || 0);
  // (r4-gfx-inside2) כביש הגישה של המתחם: מהשער עד סוף רחוב הגויאבה — בלי שיחים ופרחים באמצע (שורות [u שמאל, u ימין, v])
  if (L && L.drive) { const h = L.heading || 0, P = (u, v) => [L.x + Math.cos(h) * u + Math.sin(h) * v, L.z + Math.sin(h) * u - Math.cos(h) * v]; out.push([...L.drive.map((d) => P(d[0] - 1, d[2])), ...L.drive.map((d) => P(d[1] + 1, d[2])).reverse()]); }
  const b = cfg.branch;
  if (b) rect(b.x, b.z, b.w, b.d, b.heading || 0);
  const a = cfg.annex && cfg.annex.box; // האולם של שלב 2, ליד המוסך הישן: העשב הגבוה צמח מתוך הרצפה שלו
  if (a) out.push([[a[0] - 0.5, a[1] - 0.5], [a[2] + 0.5, a[1] - 0.5], [a[2] + 0.5, a[3] + 0.5], [a[0] - 0.5, a[3] + 0.5]]);
  return out;
}
// r3-home8: מגרש בית השחקן (data/home/house8.json) — המגרש, השביל מהרחוב, הטרסה הדרומית והמנחת; המקומי = עולם פחות origin (בלי סיבוב)
export function lotKeepOut(c8, margin = 1.5) {
  if (!c8 || !Array.isArray(c8.origin) || !c8.lot) return [];
  const [ox, oz] = c8.origin, m = margin;
  const R = (x0, z0, x1, z1) => rect(ox + x0 - m, oz + z0 - m, ox + x1 + m, oz + z1 + m);
  const out = [R(c8.lot.x0, c8.lot.z0, c8.lot.x1, c8.lot.z1)];
  if (c8.drive) out.push(R(c8.drive.x0, c8.drive.z0 - 0.5, c8.lot.x0, c8.drive.z1 + 0.5));
  for (const e of c8.ext || []) out.push(R(e[0], e[1], e[2], e[3]));
  if (c8.pad) out.push(R(c8.pad.x - c8.pad.r, c8.pad.z - c8.pad.r, c8.pad.x + c8.pad.r, c8.pad.z + c8.pad.r));
  return out;
}


// (r4-inside-civic) השביל אל מוזיאון המדע: עצים צמחו באמצע הריצוף והסתירו את הדלת. הרצועה לפי skytower/extras.js (safe('dome'))
// רציף מחסן הסירות במרינה (משימה 17, missions/actions/ch4_tail.js): בלי סלעים ועשב שבולטים מהבטון
// ורחבת מגדל השעון (משימה 12): שיחים פורחים כיסו את שושנת הרוחות שבאבן
export const quayKeepOut = () => [rect(935, 1155, 961, 1198), rect(1460, 1715, 1487, 1744), rect(3413, 638, 3436, 664)]; // האחרון: מסלול הסלע המתגלגל (m12.s3) — שיח הסתיר אותו מהמצלמה
export const cruiseKeepOut = () => { const Q = CRUISE_QUAY, P = Q.plaza; return [rect(Q.face - 14, Q.z0 - 1, Q.x1 + 1, Q.z1 + 1), rect(P.x0, P.z0 - 1, P.x1 + 2.5, P.z1 + 1)]; };
export function museumKeepOut(world) {
  const b = ((world && world.buildings) || []).find((q) => q.lm === 'dome'), poi = ((world && world.poi) || []).find((p) => p.id === 'science_museum');
  if (!b || !poi) return [];
  const c = bbox(b.poly), cx = (c.x0 + c.x1) / 2, zDoor = c.z0 - 5, hw = 5.5;
  return [[[poi.x - hw, poi.z + 4], [poi.x + hw, poi.z + 4], [cx + hw + 2.5, zDoor], [cx + hw + 2.5, c.z0], [cx - hw - 2.5, c.z0], [cx - hw - 2.5, zDoor]]];
}

// (פרקים 5–6) m27: חצר הסדנה ליד המוסך, והקיצורים של השיעור (החניון וטיילת הנהר) — בלי קני סוף, דשא ופרחים בתוכם
const M27_YARD = { x: 1432.35, z: 2190.3, r: 7.6 };
const M27_LOT = [[1214, 2403], [1286, 2431], [1303, 2435], [1313, 2467], [1319, 2473]];
const M27_PARK = [[1541, 2334], [1553, 2331], [1572, 2319], [1620, 2301], [1722, 2248], [1739, 2249], [1744, 2256]];
export function missionKeepOut() {
  const out = [], band = (P, hw) => { for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, e = 1.5; out.push([[a[0] - ux * e - uz * hw, a[1] - uz * e + ux * hw], [b[0] + ux * e - uz * hw, b[1] + uz * e + ux * hw], [b[0] + ux * e + uz * hw, b[1] + uz * e - ux * hw], [a[0] - ux * e + uz * hw, a[1] - uz * e - ux * hw]]); } };
  out.push(Array.from({ length: 12 }, (_, i) => [M27_YARD.x + Math.cos((i / 12) * Math.PI * 2) * M27_YARD.r, M27_YARD.z + Math.sin((i / 12) * Math.PI * 2) * M27_YARD.r]));
  // "התרופה מהאוויר": מנחת ראש הגבעה, השולחן לידו, והקרחת שבה מחכה רפאל
  for (const [x, z, r] of [[3464, 506, 11.5], [3470, 514, 7], [3458, 655, 9.5]]) out.push(Array.from({ length: 12 }, (_, i) => [x + Math.cos((i / 12) * Math.PI * 2) * r, z + Math.sin((i / 12) * Math.PI * 2) * r]));
  band(M27_LOT, 4.9); band(M27_PARK, 3.2);
  out.push(rect(1605.5, 256, 1618.5, 280.5)); // האסם של סיפור הצד (missions/sidestories/barn_build.js): לא צומח עשב ברצפה
  return out;
}

// (r4-inside-towers) הרחבה הסלולה של תחנות הדלק: המגרש ועוד כ-4 מ' עד המדרכה (rooms/fuel_exterior.js)
export function fuelKeepOut(world) {
  return ((world && world.buildings) || []).filter((b) => b.style === 'gas' && Array.isArray(b.poly)).map((b) => {
    const n = b.poly.length, cx = b.poly.reduce((a, q) => a + q[0], 0) / n, cz = b.poly.reduce((a, q) => a + q[1], 0) / n;
    return b.poly.map(([x, z]) => { const d = Math.hypot(x - cx, z - cz) || 1, k = (d + 5.5) / d; return [cx + (x - cx) * k, cz + (z - cz) * k]; });
  });
}

// (r4-gfx-inside1) הריצוף שלפני חנות הצעצועים בעיר העתיקה: גבעולי דשא צמחו מתוך האבן
export const shopKeepOut = () => [rect(1581, 1449, 1599, 1467)];

// (r5-careers) חצר המחסן שמאחורי מחסני הנמל, והדרך אליה בין שני המחסנים (missions/jobs/careers/yard.js) — בלי שיחים ודשא
export const depotKeepOut = () => [rect(1088, 2521, 1168, 2565), [[1164, 2521], [1170, 2520.5], [1186.8, 2502], [1190, 2496], [1200, 2501], [1195.4, 2507.5], [1184, 2531], [1166, 2549]]];
// מרכז הרישוי (missions/licenses/center_plan.js · LOT) והכביש שנכנס אליו מקצה רחוב האלון
export const licenseKeepOut = () => [rect(2505, 2783, 2613, 2863), rect(2517, 2764, 2528, 2785)];
