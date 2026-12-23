// הדירות וקומות המשרדים שאפשר לקנות (r5-biz-inside; הכלכלה — מכונה 77). המזהים הישנים: 074v_econ.js ECON_PROPS ו-074v_places.js.
// הבניינים נבחרו לפי מה שבאמת רואים מהם. bid — הבניין ב-world.json, door — צלע הדלת, view — צלע הנוף, y — גובה העין מעל הקרקע.
export const BUILDINGS = [
  { id: 'apt_n0', kind: 'apt', bid: 1721, name: 'טיילת הדקלים 12', door: 0, view: 2, color: '#e9e4d8', accent: '#2f8e99', view2: 'המרינה והים' },
  { id: 'apt_n1', kind: 'apt', bid: 241, name: 'רחוב הגדה 4', door: 0, view: 2, color: '#8a6a4a', accent: '#c98a3a', view2: 'הנהר' },
  { id: 'apt_n2', kind: 'apt', bid: 278, name: 'שדרות העצמאות 6', door: 2, view: 0, color: '#4a5a48', accent: '#7aa36a', view2: 'השכונה והשדרה' },
  { id: 'apt_n3', kind: 'apt', bid: 198, name: 'שדרות הנביאים 10', door: 2, view: 0, color: '#4c4038', accent: '#b8653a', view2: 'הגבעות' },
  { id: 'off_hq', kind: 'office', bid: 344, name: 'מגדל המטה', door: 0, view: 1, color: '#20303f', accent: '#ffe2a6', view2: 'מרכז העסקים' },
  { id: 'off_sq', kind: 'office', bid: 362, name: 'מגדל הכיכר', door: 2, view: 2, color: '#3a2a4a', accent: '#d9b56a', view2: 'כיכר העיר' },
];
// storey — הקומה בתוכנית (0 = הכניסה), floor — המספר במעלית
export const PROPS = [
  { id: 'apt_n0a', src: 'B4-N0-A', place: 'apt_n0', storey: 1, floor: 4, y: 14, name: 'דירה 8 — דירת המפרשים' },
  { id: 'apt_n0b', src: 'B4-N0-B', place: 'apt_n0', storey: 2, floor: 8, y: 27, name: 'דירה 16 — הפנטהאוז הלבן' },
  { id: 'apt_n1a', src: 'B4-N1-A', place: 'apt_n1', storey: 1, floor: 2, y: 7, name: 'דירה 3 — בית האבן' },
  { id: 'apt_n1b', src: 'B4-N1-B', place: 'apt_n1', storey: 2, floor: 3, y: 11, name: 'דירה 5 — דירת הסופר' },
  { id: 'apt_n2a', src: 'B4-N2-A', place: 'apt_n2', storey: 1, floor: 2, y: 8, name: 'דירה 4 — דירת המשפחה' },
  { id: 'apt_n2b', src: 'B4-N2-B', place: 'apt_n2', storey: 2, floor: 5, y: 17, name: 'דירה 10 — דירת הגינה' },
  { id: 'apt_n3a', src: 'B4-N3-A', place: 'apt_n3', storey: 1, floor: 3, y: 11, name: 'דירה 6 — דירת הנגר' },
  { id: 'apt_n3b', src: 'B4-N3-B', place: 'apt_n3', storey: 2, floor: 6, y: 20, name: 'דירה 12 — דירת הכוכבים' },
  { id: 'off_hq12', src: 'D2-OFFICE-1-A', place: 'off_hq', storey: 1, floor: 12, y: 46, name: 'קומה 12 — משרד האדריכלים' },
  { id: 'off_hq18', src: 'D2-OFFICE-1-B', place: 'off_hq', storey: 2, floor: 18, y: 68, name: 'קומה 18 — חברת הספנות' },
  { id: 'off_sq6', src: 'A5-OFFICE-A', place: 'off_sq', storey: 1, floor: 6, y: 24, name: 'קומה 6 — מערכת העיתון' },
  { id: 'off_sq10', src: 'A5-OFFICE-B', place: 'off_sq', storey: 2, floor: 10, y: 38, name: 'קומה 10 — משרד עורכי הדין' },
];
export const propsOf = (place) => PROPS.filter((p) => p.place === place);

// ---------- המצב בכלכלה (חוזה עם 77): economy.business(id) → {owned, level 0..2, price, income, upgradeCost, till, lock} ----------
export function bizOf(ctx, id) {
  let E = null; try { E = ctx.api('economy'); } catch { return null; }
  if (!E) return null;
  try { if (E.business) { const b = E.business(id); if (b) return b; } if (E.businesses) return (E.businesses() || []).find((b) => b.id === id) || null; } catch { /* הכלכלה עוד לא מכירה את הנכס */ }
  return null;
}
let force = null; // לבדיקות ולצילומים: forceLevel(1) — כל המקומות ברמה הזאת
export const forceLevel = (n) => { force = n; };
export const levelOf = (ctx, id) => { if (force != null) return force; const b = bizOf(ctx, id); return b && b.owned ? Math.max(0, Math.min(2, b.level | 0)) : 0; };
export const ownedOf = (ctx, id) => { const b = bizOf(ctx, id); return !!(b && b.owned); };
