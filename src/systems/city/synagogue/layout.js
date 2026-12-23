// בית הכנסת הגדול — הפריסה המשותפת (בלי three): נתוני העולם (applySite), החוץ, הפנים, כללי הרחבה והבדיקות קוראים מכאן.
// המקום: מצפון למרכז העסקים, על ציר רחוב המדע — הרחוב עולה ישר אל המדרגות. בהשראת בית הכנסת הגדול של בעלז בירושלים:
// (מקורות: ויקיפדיה, JTA 1984) אולם ל-~2,600 מתפללים, ארון קודש 12 מ', תשע נברשות 5.5×3.4 מ', והבניין ההיסטורי מ-1843 —
// "כמו מבצר": קירות עבים, גג משונן וכדורים מוזהבים. המידות כאן נבחרו לפי הפרופורציות, לא העתקה.
//
// מערכת צירים מקומית: v — מזרחה, s — דרומה (אל הרחוב), (0,0) — מרכז האולם. F — רצפת הרחבה העליונה (הפודיום).
//   s 104: שפת המדרכה (עמודוני מחסום) · 69–104 רחבה מרוצפת · 56–69 המדרגות · ‎-44–56 הפודיום (6 מ' מעל הרחבה)
//   36–46 האכסדרה (שלוש קשתות) · ‎-36–36 האולם · ‎±30–42 האגפים הנמוכים (מדורגים)
import { heightAt } from '../../../shared/terrain.js';

export const SYN = {
  id: 'great_synagogue',
  name: 'בית הכנסת הגדול',
  C: [1778.5, 1047.4],
  ang: 0.0595,
  hall: { v: 30, s0: -36, s1: 36, h: 31 },          // גוף האולם: חצי רוחב, קצוות, גובה הקיר מעל F
  attic: 5.2,                                         // המעקה המשונן מעל קיר האולם
  tower: { half: 4.6, h: 39.5 },                      // מגדלי הפינה: חצי צלע, גובה מעל F (הכדור המוזהב — מעליו)
  wing: { v0: 30, v1: 42, s0: -30, s1: 24, h: 17 },   // האגפים (סימטרי)
  portico: { v: 21, s0: 36, s1: 46, h: 22.4 },          // האכסדרה
  podium: { v: 50, s0: -44, s1: 56, h: 6 },
  stairs: { v: 26, s0: 56, s1: 69, landing: [61.8, 63.2] },
  plaza: { v: 46, s0: 56, s1: 104 },
  lot: { v: 56, s0: -48, sMid: 84, vFront: 46, s1: 104 }, // הגבול (חומה נמוכה); מ-sMid והלאה צר יותר — בין הבתים
  // בניינים קיימים במגרש (ארבעה בתים קטנים ברחוב הכרמל) שמקבלים צורה ותפקיד חדשים — המזהים נשמרים (id = מקום במערך)
  ids: { hall: 1221, wingW: 1220, wingE: 1242, portico: 1243 },
  street: 114,                                        // s של ציר רחוב הכרמל
};
const ca = Math.cos(SYN.ang), sa = Math.sin(SYN.ang);
/** (v, s) → [x, z] */
export function toWorld(v, s) { return [SYN.C[0] + v * ca + s * sa, SYN.C[1] - v * sa + s * ca]; }
/** [x, z] → [v, s] */
export function toLocal(x, z) { const dx = x - SYN.C[0], dz = z - SYN.C[1]; return [dx * ca - dz * sa, dx * sa + dz * ca]; }
/** כיוון מקומי (dv, ds) → heading של העולם (0 צפון, עם כיוון השעון) */
export function headingOf(dv, ds) {
  const fx = dv * ca + ds * sa, fz = -dv * sa + ds * ca;
  let h = Math.atan2(fx, -fz); if (h < 0) h += Math.PI * 2;
  return h;
}
const R1 = (p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
export const rectL = (v0, v1, s0, s1) => [toWorld(v0, s0), toWorld(v1, s0), toWorld(v1, s1), toWorld(v0, s1)];

/** גובה הרחבה (הריצוף) ורצפת הפודיום — גובה עולם */
export const G0 = heightAt(...toWorld(0, SYN.stairs.s1)) + 0.13;
export const F = G0 + SYN.podium.h;
/** הדלת הראשית: נקודת העמידה לפניה (באכסדרה), והכיוון פנימה */
export const DOOR = { v: 0, s: 39.4 };
/** שלוש דלתות הכניסה בחזית (v) */
export const DOORS = [-13, 0, 13];
export const doorOut = () => { const p = toWorld(DOOR.v, DOOR.s); return { x: p[0], z: p[1], y: F, heading: headingOf(0, -1) }; };
/** נקודת הורדה/איסוף: על המדרכה, לפני עמודוני המחסום */
export const curbPoint = () => { const p = toWorld(0, SYN.plaza.s1 + 1.6); return { x: p[0], z: p[1], heading: headingOf(0, -1) }; };

/** בתוך תחום המקום (המגרש כולו: גן, רחבה, פודיום)? pad — מרווח החוצה (שלילי: פנימה) */
export function inLot(x, z, pad = 0) {
  const L = SYN.lot, [v, s] = toLocal(x, z);
  if (s < L.s0 - pad || s > L.s1 + pad) return false;
  return Math.abs(v) <= (s <= L.sMid + pad ? L.v : L.vFront) + pad;
}
/** שוליים מסביב לכבוד המקום (הרדיו נחלש, אין אירועים): מרחק מהמגרש בקירוב */
export const lotRing = () => {
  const L = SYN.lot;
  return [[-L.v, L.s0], [L.v, L.s0], [L.v, L.sMid], [L.vFront, L.sMid], [L.vFront, L.s1], [-L.vFront, L.s1], [-L.vFront, L.sMid], [-L.v, L.sMid]].map((p) => toWorld(p[0], p[1]));
};

/** שבת לפי לוח המשחק (day 1 = ראשון): מיום שישי בשקיעה עד מוצאי שבת */
export function isShabbat(day, tod) {
  const d = (((day || 1) - 1) % 7 + 7) % 7;
  return (d === 5 && tod >= 18) || (d === 6 && tod < 19.5);
}

// שיח/עץ בגן: [v, s, סוג] — סוגי העצים של העולם
export function siteTrees() {
  const out = [];
  for (const m of [-1, 1]) {
    for (let s = -40; s <= 50; s += 9) out.push([m * 53.2, s, 'cypress']);
    for (const s of [75.5, 84, 92.5]) out.push([m * 36.5, s, 'olive']);
    for (const s of [80, 97]) out.push([m * 43, s, 'cypress']);
    for (const s of [62, 70, 78]) out.push([m * 51.5, s, 'olive']);
  }
  for (let v = -44; v <= 44; v += 11) out.push([v, -46.2, 'cypress']);
  return out.map(([v, s, t]) => [...R1(toWorld(v, s)), t]);
}

/**
 * מחיל את המגרש על נתוני העולם שנטענו (בזיכרון, אידמפוטנטי): ארבעת הבתים → האולם, האגפים והאכסדרה; הרחבה; העצים; המקום.
 * בזמן ריצה ולא בקובצי data/world — כל קובץ שם הוא שורה אחת, וכמה מכונות מוסיפות מקומות במקביל.
 */
export function applySite(world) {
  if (!world || !Array.isArray(world.buildings) || !world.buildings[SYN.ids.hall] || !Array.isArray(world.areas)) return world;
  if (world.areas.some((a) => a.id === 'synagogue_plaza')) return world;
  const { hall, wing, portico, tower } = SYN, B = world.buildings;
  const set = (id, poly, h) => {
    const b = B[id];
    if (!b || b.id !== id) return;
    Object.assign(b, { poly: poly.map(R1), h: Math.round(h * 10) / 10, floors: Math.max(1, Math.round(h / 8)), style: 'synagogue', use: 'landmark' });
    delete b.brand;
  };
  set(SYN.ids.hall, rectL(-hall.v, hall.v, hall.s0, hall.s1), tower.h + 6);
  B[SYN.ids.hall].poi = SYN.id;
  set(SYN.ids.wingW, rectL(-wing.v1, -wing.v0, wing.s0, wing.s1), wing.h + 6);
  set(SYN.ids.wingE, rectL(wing.v0, wing.v1, wing.s0, wing.s1), wing.h + 6);
  set(SYN.ids.portico, rectL(-portico.v, portico.v, portico.s0, portico.s1), portico.h + 6);
  // הרחבה: הריצוף מצויר עם שאר הכיכרות (areas.js), בלי קריאת ציור נוספת; ומתחת לפודיום ולגן — בלי דשא גבוה
  const P = SYN.plaza;
  world.areas.push({ id: 'synagogue_plaza', kind: 'plaza', name: 'רחבת בית הכנסת הגדול', poly: rectL(-P.v, P.v, P.s0 + 11, P.s1).map(R1) });
  const pr = world.props || (world.props = {});
  // גם עצי הרחוב שמול הרחבה יוצאים — שהמבט מהרחוב אל המדרגות יהיה פתוח
  const facing = (t) => { const [v, s] = toLocal(t[0], t[1]); return Math.abs(v) < 44 && s > SYN.lot.s1 - 1 && s < SYN.street - 3; };
  pr.trees = (pr.trees || []).filter((t) => !inLot(t[0], t[1], 2) && !facing(t)).concat(siteTrees());
  if (Array.isArray(pr.lamps)) pr.lamps = pr.lamps.filter((l) => !inLot(l[0], l[1], 0));
  const c = curbPoint();
  world.poi = (world.poi || []).filter((p) => p.id !== SYN.id);
  world.poi.push({ id: SYN.id, kind: 'place', name: SYN.name, x: Math.round(c.x * 10) / 10, z: Math.round(c.z * 10) / 10, heading: Math.round(c.heading * 1000) / 1000, building: SYN.ids.hall, edge: 367 });
  return world;
}
