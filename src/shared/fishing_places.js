// דיג — איפה דגים (מכונה 86): בריכת הדיג בגן הרכבת, מזח הדיג בטיילת, ועמדות על מזחי המרינה, שובר הגלים ונמל האי. טהור, בלי three.
// משותף ל-shared/parks.js (התכנון של הפארק), ל-city (הגאומטריה: systems/fishing/places) ולמערכת הדיג (העמדות).
// dir — כיוון המבט אל המים, רדיאנים: 0 צפון (‎-z), עם כיוון השעון. y — גובה הרצפה שעומדים עליה; המים בגובה waterY.
import { heightAt } from './terrain.js';

export const SEA_TOP = 0.25; // פני הים המצוירים
const N = 0, E = Math.PI / 2, S = Math.PI, W = -Math.PI / 2;
const r9 = (v) => Math.round(v * 1e9) / 1e9 + 0; // בלי 1e-16 במקום אפס
export const dirXZ = (a) => [r9(Math.sin(a)), r9(-Math.cos(a))];

// ---------- הבריכה ----------
export const POND_PARK = 'west_park';
export const PIER = { hw: 1.15, reach: 5.6, headHW: 1.8, headD: 2.2, up: 0.36 }; // חצי רוחב, כמה מהשפה למים, הראש הרחב, גובה מעל המים
// חיתוך של טבעת האגם עם קרן ישרה מהמרכז
function shore(l, dx, dz) {
  let best = 0; const R = l.ring;
  for (let i = 0; i < R.length; i++) {
    const a = R[i], b = R[(i + 1) % R.length], ax = a[0] - l.x, az = a[1] - l.z, ex = b[0] - a[0], ez = b[1] - a[1], det = dx * -ez + dz * ex;
    if (Math.abs(det) < 1e-9) continue;
    const t = (ax * -ez + az * ex) / det, u = (dx * az - dz * ax) / det; if (u >= 0 && u <= 1 && t > best) best = t;
  }
  return best;
}
// paths — השבילים (near(x, z) → המרחק מציר השביל); free(x, z, r) — מקום פנוי לביתן
export function planPond(l, { near, free }) {
  const y = l.y + PIER.up, piers = [];
  [['n', N, 'צפון'], ['e', E, 'מזרח'], ['s', S, 'דרום'], ['w', W, 'מערב']].forEach(([k, a, he], i) => {
    const [dx, dz] = dirXZ(a), r0 = shore(l, dx, dz); let r1 = r0 + 1.6; // מתחיל בשפת השביל שמסביב
    while (r1 < r0 + 5.4) { const q = near(l.x + dx * r1, l.z + dz * r1); if (q && q.d < q.p.w / 2 - 0.55) break; r1 += 0.1; }
    const tip = r0 - PIER.reach, P = (r) => [l.x + dx * r, l.z + dz * r], foot = P(r1), top = P(r0 + 0.35), end = P(tip);
    piers.push({ id: k, he, n: i + 1, a, dx, dz, foot, top, end, r0, r1, tip, y, yFoot: heightAt(foot[0], foot[1]) + 0.08 });
  });
  // הביתן: ליד השביל, בצד מזרח־דרום (הדרך מהרחבה), פונה אל המים
  let kiosk = null;
  for (let k = 0; k < 220 && !kiosk; k++) { const t = k * 0.7, r = 0.42 * Math.sqrt(k) * 1.6, x = 1262 + Math.cos(t) * r, z = 1027 + Math.sin(t) * r; if (free(x, z, 2.7)) { const q = near(x, z); if (q && q.d > q.p.w / 2 + 2.3 && q.d < 7) { const a = Math.abs(l.x - x) > Math.abs(l.z - z) ? (l.x > x ? E : W) : l.z > z ? S : N; kiosk = { x, z, a, w: 3.6, d: 2.6 }; } } }
  return { piers, kiosk, y };
}
// המלבנים שעליהם עומדים (AABB): שם המצולע שחוסם את המים נפתח
export function pondHoles(f) {
  const out = [];
  for (const p of f.piers) for (const [a, b, h] of [[p.r0 + 1.6, p.tip, PIER.hw], [p.tip + PIER.headD, p.tip, PIER.headHW]]) {
    const x0 = p.dx ? 0 : -h, x1 = p.dx ? 0 : h, z0 = p.dz ? 0 : -h, z1 = p.dz ? 0 : h, cx = p.end[0] - p.dx * p.tip, cz = p.end[1] - p.dz * p.tip;
    const xs = p.dx ? [cx + p.dx * a, cx + p.dx * b] : [cx + x0, cx + x1], zs = p.dz ? [cz + p.dz * a, cz + p.dz * b] : [cz + z0, cz + z1];
    out.push([Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]);
  }
  return out;
}
export function pondDecks(f) {
  const out = [], add = (a, b, ya, yb, w) => out.push({ ei: -1, ax: a[0], az: a[1], bx: b[0], bz: b[1], ya, yb, w, ext: false, park: true });
  for (const p of f.piers) {
    add(p.foot, p.top, p.yFoot, p.y, PIER.hw); add(p.top, p.end, p.y, p.y, PIER.hw);
    const c = [p.end[0] + p.dx * PIER.headD / 2, p.end[1] + p.dz * PIER.headD / 2], s = PIER.headHW - PIER.headD / 2; // הראש — קטע לרוחב
    add([c[0] - p.dz * s, c[1] - p.dx * s], [c[0] + p.dz * s, c[1] + p.dx * s], p.y, p.y, PIER.headD / 2);
  }
  return out;
}

// ---------- מזח הדיג של הטיילת: עץ, מהחול אל הים, ראש T ----------
export const JETTY = { z: 1590, x0: 880, ramp: 3, x1: 838, hw: 1.5, headX: 834, headHW: 6, y: 2.12, yFoot: 1.86 };
export function jettyDecks() {
  const J = JETTY, d = (ax, az, bx, bz, ya, yb, w) => ({ ei: -1, ax, az, bx, bz, ya, yb, w, ext: false, park: true });
  const hx = (J.x1 + J.headX) / 2, hw = (J.x1 - J.headX) / 2;
  return [d(J.x0, J.z, J.x0 - J.ramp, J.z, J.yFoot, J.y, J.hw), d(J.x0 - J.ramp, J.z, J.x1, J.z, J.y, J.y, J.hw), d(hx, J.z - J.headHW + hw, hx, J.z + J.headHW - hw, J.y, J.y, hw)];
}
// נמל האי: מתלה הרשתות ושולחן המיון; ומתלה נוסף ליד המזח הצפוני של המרינה
export const RACKS = [{ x: 549, z: 1831, a: 0.35, w: 5.2 }, { x: 946, z: 1061, a: -Math.PI / 2, w: 4.4 }];
export const SORTING = { x: 541, z: 1822.5, a: Math.PI / 4, w: 2.6, d: 1.1, h: 0.92 }; // a — כיוון הפנים של מי שעובד בו

const J = JETTY;
const SHORE = [
  { id: 'jetty_1', x: J.headX + 0.75, z: J.z - 4, y: J.y, dir: W, depth: 3.2, name: 'מזח הדיג · עמדה 1' },
  { id: 'jetty_2', x: J.headX + 0.75, z: J.z, y: J.y, dir: W, depth: 3.2, name: 'מזח הדיג · עמדה 2' },
  { id: 'jetty_3', x: J.headX + 0.75, z: J.z + 4, y: J.y, dir: W, depth: 3.2, name: 'מזח הדיג · עמדה 3' },
  { id: 'jetty_4', x: 850, z: J.z + J.hw - 0.75, y: J.y, dir: S, depth: 2.4, name: 'מזח הדיג · עמדה 4' },
  // אלה כבר ב-data/fishing/spots.json (מכונה 84): אותם id ומקום — כאן רק בשביל הציוד שעומד שם. known: לא להוסיף שוב ב-addSpot
  { id: 'marina_1', x: 842, z: 1050, y: 1.7, dir: W, depth: 5.8, name: 'מזח הדיג הצפוני', known: true },
  // בצד המזח, ברווח בין הסירות הקשורות: בקצות מזחים 2–4 קשורות סירות הדיג להשכרה וסירת המבחן (sea.json · berth)
  { id: 'marina_2', x: 854, z: 1093.9, y: 1.7, dir: N, depth: 9.8, name: 'המזח השני', known: true },
  { id: 'marina_3', x: 862, z: 1138.9, y: 1.7, dir: N, depth: 8.8, zone: 'rock', name: 'מזח המים העמוקים', known: true },
  { id: 'marina_4', x: 876, z: 1183.9, y: 1.7, dir: N, depth: 6, name: 'מזח המרינה', known: true },
  { id: 'breakwater', x: 799, z: 1120, y: 1.3, dir: W, depth: 14, zone: 'rock', name: 'שובר הגלים', boat: true, known: true }, // מגיעים בסירה
  { id: 'island_pier', x: 563.6, z: 1784.4, y: 1.7, dir: Math.PI / 4, depth: 3.5, zone: 'rock', name: 'נמל הדייגים באי', known: true },
  { id: 'promenade', x: 878, z: 1650, y: 1.8, dir: W, depth: 3, zone: 'sand', name: 'חוף הטיילת', known: true },
];
// כל העמדות: { id, x, z, y, dir, water:'pond'|'shore', waterY, depth, name, boat }. park — מ-planParks (הבריכה)
export function fishingSpots(parkPlan) {
  const out = SHORE.map((s) => ({ zone: 'pier', known: false, ...s, water: 'shore', waterY: SEA_TOP, boat: !!s.boat })), pk = parkPlan && parkPlan.parks.find((p) => p.lake && p.lake.fish);
  if (pk) for (const p of pk.lake.fish.piers) out.unshift({ id: 'pond_' + p.id, x: p.end[0] + p.dx * 0.75, z: p.end[1] + p.dz * 0.75, y: p.y, dir: r9(Math.atan2(-p.dx, p.dz)), water: 'pond', waterY: pk.lake.y + 0.02, depth: 2.5, zone: 'pier', known: false, name: 'בריכת הדיג · מזח ' + p.he, boat: false });
  return out;
}
// פני המים של הבריכה בנקודה, או null מחוץ לה
export function pondWater(parkPlan) {
  const pk = parkPlan && parkPlan.parks.find((p) => p.lake && p.lake.fish); if (!pk) return () => null;
  const l = pk.lake, R = l.ring;
  return (x, z) => { if (Math.abs(x - l.x) > 24 || Math.abs(z - l.z) > 26) return null; let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) if ((R[i][1] > z) !== (R[j][1] > z) && x < ((R[j][0] - R[i][0]) * (z - R[i][1])) / (R[j][1] - R[i][1]) + R[i][0]) c = !c; return c ? l.y + 0.02 : null; };
}
// בלי עצים ושיחים על המתקנים שמחוץ לפארקים
export function shoreKeepOut() {
  const disc = (x, z, r) => Array.from({ length: 10 }, (_, i) => [x + Math.cos(i * 0.6283) * r, z + Math.sin(i * 0.6283) * r]);
  return [...RACKS.map((r) => disc(r.x, r.z, r.w / 2 + 0.8)), disc(SORTING.x, SORTING.z, 3)];
}
