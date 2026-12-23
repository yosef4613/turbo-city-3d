// צורות עזר: ויטרינת "רק אצלנו" (upgrade.js, רמה 2) ושולחן "חדש במדף" (רמה 1). על כל כן עומד המוצר שכתוב בלוח שמעליו, ולא אריזת מתנה.
// לא חדר — אין export default, ולכן לא נרשם. כל צורה: (K, x, y, z), עומדת על y, פונה ל-‎-z, עד 0.34 מ׳ רוחב ו-0.36 מ׳ גובה. הכול באותו חומר ובאותו אטלס.
import { S } from '../material.js';
import { shade } from '../geom.js';
import { single } from '../goods.js';
import { hat, cap, hatbox, suitcase, satchel, pot, kettle, lamp, vase } from './shapes_r5.js';
import { drum, disc } from './shapes_r1.js';
import { hatBrush, folio, notebook, safe, tape, padded, stickers, takeBox, goCup, tumbler, soup, schnitzel, salad, babka, jerry, wipers, barBox, rcCar, pickBasket, bunch, jug } from './shapes_stock.js';
import { boule, jam } from './shapes_food.js';
const DK = '#1d2126', WH = '#f6f2e8', BR = '#c79a45', CR = '#cfd4d8';

/** מוצר מהאטלס על כן קטן, כדי שיעמוד ולא ירחף (6–10) */
const pic = (id, sc = 0.85) => (K, x, y, z) => { K.box(x - 0.08, y, z - 0.03, x + 0.08, y + 0.015, z + 0.05, BR, S.gloss, { skip: 'b' }); single(K, id, x, y + 0.015, z, sc); };
/** בקבוק: גוף, צוואר ופקק */
function bottle(K, x, y, z, c, capC = DK, r = 0.04, h = 0.17, label = WH) { K.cyl(x, y, z, r, h, c, S.gloss, { seg: 8, caps: '' }); K.cyl(x, y + h, z, r, 0.03, c, S.gloss, { seg: 8, r2: r * 0.45, caps: '' }); K.cyl(x, y + h + 0.03, z, r * 0.5, 0.035, capC, S.gloss, { seg: 6 }); K.box(x - r * 0.75, y + h * 0.25, z - r - 0.003, x + r * 0.75, y + h * 0.75, z - r * 0.7, label, S.plain, { skip: 'kb' }); }
/** מברשת גילוח: שיער, צוואר וידית (24) */
function shaveBrush(K, x, y, z, c) { K.cyl(x, y, z, 0.028, 0.06, c, S.gloss, { seg: 7, r2: 0.02 }); K.cyl(x, y + 0.06, z, 0.022, 0.025, BR, S.gloss, { seg: 7, caps: '' }); K.cyl(x, y + 0.085, z, 0.022, 0.075, '#efe6d2', S.fabric, { seg: 7, r2: 0.036 }); }
/** מברשת שיער עומדת: ידית, ראש ושיניים */
function hairBrush(K, x, y, z, c) { K.cyl(x, y, z, 0.05, 0.015, DK, S.gloss, { seg: 8 }); K.box(x - 0.012, y + 0.015, z - 0.01, x + 0.012, y + 0.15, z + 0.012, c, S.wood); K.box(x - 0.036, y + 0.14, z - 0.01, x + 0.036, y + 0.3, z + 0.014, c, S.wood); K.box(x - 0.028, y + 0.15, z - 0.032, x + 0.028, y + 0.29, z - 0.01, '#23262b', S.fabric, { skip: 'k' }); }
/** מספריים ומסרק בתוך כוס */
function combCup(K, x, y, z) {
  K.cyl(x, y, z, 0.055, 0.12, '#8ec5dc', S.gloss, { seg: 9, r2: 0.06, top: '#4f93b3' }); K.box(x - 0.045, y + 0.1, z - 0.004, x - 0.012, y + 0.29, z + 0.004, DK, S.gloss, { skip: 'b' });
  for (const s of [-1, 1]) { K.geo.rod([x + 0.022, y + 0.1, z], [x + 0.022 + s * 0.022, y + 0.23, z], 0.006, CR, S.chrome, { seg: 4 }); K.geo.torus(x + 0.022 + s * 0.027, y + 0.255, z, 0.022, 0.006, CR, S.chrome, { seg: 8, tube: 3, up: 0 }); }
}
/** מכונת תספורת על מעמד טעינה */
function clipper(K, x, y, z) { K.box(x - 0.06, y, z - 0.05, x + 0.06, y + 0.035, z + 0.05, DK, S.gloss); K.box(x - 0.032, y + 0.035, z - 0.025, x + 0.032, y + 0.2, z + 0.025, '#a92f2a', S.gloss); K.box(x - 0.036, y + 0.2, z - 0.028, x + 0.036, y + 0.24, z + 0.022, CR, S.chrome); K.box(x - 0.01, y + 0.1, z - 0.031, x + 0.01, y + 0.15, z - 0.025, BR, S.gloss, { skip: 'k' }); }
/** תרמיל: גוף, כיס, רצועות וידית */
function backpack(K, x, y, z, c) { const d = shade(c, 0.7); K.box(x - 0.115, y, z - 0.07, x + 0.115, y + 0.25, z + 0.07, c, S.fabric); K.box(x - 0.095, y + 0.25, z - 0.055, x + 0.095, y + 0.3, z + 0.06, shade(c, 1.12), S.fabric, { skip: 'b' }); K.box(x - 0.085, y + 0.03, z - 0.105, x + 0.085, y + 0.14, z - 0.07, shade(c, 1.18), S.fabric, { skip: 'k' }); for (const s of [-1, 1]) K.box(x + s * 0.06 - 0.01, y + 0.02, z - 0.112, x + s * 0.06 + 0.01, y + 0.26, z - 0.07, d, S.fabric, { skip: 'k' }); K.box(x - 0.03, y + 0.3, z - 0.008, x + 0.03, y + 0.33, z + 0.012, d, S.fabric); K.geo.rod([x - 0.1, y + 0.2, z + 0.02], [x + 0.1, y + 0.2, z + 0.02], 0.001, d, S.fabric, { seg: 3 }); }
/** צלחות: ערימה, וצלחת עומדת עם פס */
function plates(K, x, y, z) { for (let i = 0; i < 4; i++) K.cyl(x, y + i * 0.018, z - 0.05, 0.06, 0.016, i % 2 ? '#dbe7ee' : WH, S.gloss, { seg: 10, r2: 0.105, caps: 't' }); K.box(x - 0.07, y, z + 0.06, x + 0.07, y + 0.045, z + 0.14, '#8a5a33', S.wood); drum(K, x, y + 0.17, z + 0.1, 0.13, 0.016, WH, S.gloss, { seg: 14 }); disc(K, x, y + 0.17, z + 0.082, 0.112, '#2f6f8a', S.gloss, { seg: 14 }); disc(K, x, y + 0.17, z + 0.08, 0.1, '#ffffff', S.gloss, { seg: 14 }); disc(K, x, y + 0.17, z + 0.078, 0.07, '#dbe7ee', S.gloss, { seg: 14 }); }
/** שעון קיר על מעמד */
function clock(K, x, y, z) { K.box(x - 0.06, y, z - 0.03, x + 0.06, y + 0.03, z + 0.06, DK, S.wood); drum(K, x, y + 0.17, z + 0.03, 0.145, 0.03, '#2f6f8a', S.gloss, { seg: 14 }); disc(K, x, y + 0.17, z - 0.002, 0.12, WH, S.plain, { seg: 14 }); K.box(x - 0.005, y + 0.165, z - 0.009, x + 0.005, y + 0.26, z - 0.004, DK, S.plain, { skip: 'k' }); K.box(x - 0.005, y + 0.165, z - 0.009, x + 0.07, y + 0.176, z - 0.004, DK, S.plain, { skip: 'k' }); }
/** רכבת עץ: קטר וקרון */
function train(K, x, y, z) { for (const [a, c] of [[-0.09, '#d23a34'], [0.09, '#2f7fd8']]) { K.box(x + a - 0.075, y + 0.03, z - 0.04, x + a + 0.075, y + 0.085, z + 0.04, c, S.gloss); for (const s of [-0.045, 0.045]) K.geo.rod([x + a + s, y + 0.026, z - 0.05], [x + a + s, y + 0.026, z + 0.05], 0.026, '#f2c230', S.gloss, { seg: 7 }); } K.box(x - 0.075, y + 0.085, z - 0.04, x - 0.02, y + 0.16, z + 0.04, '#f2c230', S.gloss); K.cyl(x - 0.13, y + 0.085, z, 0.016, 0.06, DK, S.gloss, { seg: 6, r2: 0.024 }); for (let i = 0; i < 3; i++) K.box(x + 0.035 + i * 0.04, y + 0.085, z - 0.03, x + 0.065 + i * 0.04, y + 0.12 + (i % 2) * 0.03, z + 0.03, ['#3f9a4a', '#f08a1d', '#8a4fc4'][i], S.gloss, { skip: 'b' }); }
/** מגדל קוביות */
function cubes(K, x, y, z) { [[-0.07, 0, '#d23a34'], [0.02, 0, '#2f7fd8'], [0.11, 0, '#3f9a4a'], [-0.025, 1, '#f2c230'], [0.065, 1, '#8a4fc4'], [0.02, 2, '#f08a1d']].forEach(([a, r, c]) => K.box(x + a - 0.042, y + r * 0.084, z - 0.042, x + a + 0.042, y + r * 0.084 + 0.082, z + 0.042, c, S.gloss)); }
/** דובי יושב */
function teddy(K, x, y, z) { const c = '#a8703f', l = '#e2bd8a', b = (dx, dy, dz, r, q = c) => K.ball(x + dx, y + dy, z + dz, r, q, S.fabric, { seg: 7, rings: 4 }); b(0, 0.09, 0, 0.09); b(0, 0.23, 0, 0.07); b(0, 0.215, -0.055, 0.03, l); for (const s of [-1, 1]) { b(s * 0.055, 0.29, 0, 0.026); b(s * 0.075, 0.035, -0.07, 0.036, l); b(s * 0.095, 0.13, -0.03, 0.032); K.box(x + s * 0.026 - 0.006, y + 0.243, z - 0.072, x + s * 0.026 + 0.006, y + 0.255, z - 0.06, DK, S.gloss); } }
/** אפוד הצלה עומד: שתי חזיתות, רצועות ופס זוהר */
function lifeVest(K, x, y, z) { const c = '#f2752a'; for (const s of [-1, 1]) { K.box(x + s * 0.075 - 0.06, y, z - 0.05, x + s * 0.075 + 0.06, y + 0.24, z + 0.05, c, S.fabric); K.box(x + s * 0.085 - 0.035, y + 0.24, z - 0.04, x + s * 0.085 + 0.035, y + 0.32, z + 0.05, c, S.fabric, { skip: 'b' }); K.box(x + s * 0.075 - 0.061, y + 0.17, z - 0.053, x + s * 0.075 + 0.061, y + 0.2, z - 0.049, '#f4f6f6', S.gloss, { skip: 'k' }); } K.box(x - 0.137, y + 0.07, z - 0.057, x + 0.137, y + 0.1, z - 0.05, DK, S.fabric, { skip: 'k' }); K.box(x - 0.022, y + 0.062, z - 0.066, x + 0.022, y + 0.108, z - 0.056, '#e8ecee', S.gloss, { skip: 'k' }); }
/** ארגז ירקות */
function crate(K, x, y, z) { K.box(x - 0.15, y, z - 0.1, x + 0.15, y + 0.11, z + 0.1, '#c08a4e', S.wood, { top: '#4a3018' }); K.box(x - 0.153, y + 0.045, z - 0.104, x + 0.153, y + 0.06, z - 0.099, '#7a5228', S.wood, { skip: 'k' }); ['#d8332a', '#5fa83a', '#f08a1d', '#d8332a', '#f2c84b', '#5fa83a'].forEach((c, i) => K.ball(x - 0.095 + (i % 3) * 0.095, y + 0.125, z + (i > 2 ? 0.045 : -0.045), 0.045, c, S.gloss, { seg: 6, rings: 3 })); }
/** ארגז כלים פתוח מעט: גוף, מכסה, ידית וסגר */
function toolbox(K, x, y, z, c) { K.box(x - 0.15, y, z - 0.075, x + 0.15, y + 0.12, z + 0.075, c, S.gloss); K.box(x - 0.155, y + 0.12, z - 0.08, x + 0.155, y + 0.16, z + 0.08, shade(c, 0.75), S.gloss); K.box(x - 0.06, y + 0.16, z - 0.012, x + 0.06, y + 0.2, z + 0.012, DK, S.gloss); for (const s of [-1, 1]) K.box(x + s * 0.09 - 0.016, y + 0.09, z - 0.086, x + s * 0.09 + 0.016, y + 0.135, z - 0.075, CR, S.chrome, { skip: 'k' }); }
/** מגש ארוחת בוקר: צלחת, לחמנייה, ביצה וקפה */
function breakfast(K, x, y, z) { K.box(x - 0.17, y, z - 0.12, x + 0.17, y + 0.016, z + 0.12, '#8a5a33', S.wood); K.cyl(x - 0.05, y + 0.016, z - 0.01, 0.07, 0.014, WH, S.gloss, { seg: 10, r2: 0.1 }); boule(K, x - 0.085, y + 0.03, z + 0.01, 0.045); K.ball(x - 0.01, y + 0.03, z - 0.03, 0.028, '#f4f1e8', S.gloss, { seg: 6, rings: 2, half: true }); goCup(K, x + 0.115, y + 0.016, z + 0.03, WH, null, { lid: '#4a2814' }); }
/** ספל תה */
function mug(K, x, y, z, c, drink) { K.cyl(x, y, z, 0.075, 0.012, WH, S.gloss, { seg: 9, r2: 0.09 }); K.cyl(x, y + 0.012, z, 0.042, 0.09, c, S.gloss, { seg: 9, r2: 0.052, top: drink }); K.geo.torus(x + 0.062, y + 0.058, z, 0.028, 0.008, c, S.gloss, { seg: 8, tube: 3, up: 0 }); }
/** שישיית מים */
function waterPack(K, x, y, z) { for (let i = 0; i < 6; i++) { const X = x - 0.075 + (i % 3) * 0.075, Z = z + (i > 2 ? 0.038 : -0.038); K.cyl(X, y, Z, 0.034, 0.17, '#9fd3ea', S.gloss, { seg: 6, caps: '' }); K.cyl(X, y + 0.17, Z, 0.034, 0.035, '#9fd3ea', S.gloss, { seg: 6, r2: 0.014, caps: '' }); K.cyl(X, y + 0.205, Z, 0.015, 0.018, '#2f6fd0', S.gloss, { seg: 5 }); } K.box(x - 0.113, y + 0.05, z - 0.077, x + 0.113, y + 0.12, z + 0.077, '#2f6fd0', S.gloss, { skip: 'tb' }); }
/** חבל עגינה מגולגל */
function coil(K, x, y, z) { for (let i = 0; i < 4; i++) K.geo.torus(x, y + 0.02 + i * 0.034, z, 0.105 - (i % 2) * 0.008, 0.019, i % 2 ? '#e8dcc0' : '#2f6fa8', S.fabric, { seg: 12, tube: 4 }); }
/** מונית קטנה לצד הכרטיסייה */
function cabCard(K, x, y, z) { rcCar(K, x, y, z - 0.03, '#f2b705'); K.box(x - 0.1, y, z + 0.09, x + 0.1, y + 0.26, z + 0.105, '#f2b705', S.plain); for (let i = 0; i < 4; i++) K.box(x - 0.085, y + 0.05 + i * 0.05, z + 0.086, x + 0.085, y + 0.08 + i * 0.05, z + 0.09, i % 2 ? WH : DK, S.plain, { skip: 'k' }); }
/** פעמון קבלה ומפתח חדר */
function bellKey(K, x, y, z) { K.cyl(x - 0.04, y, z, 0.07, 0.02, DK, S.gloss, { seg: 10 }); K.ball(x - 0.04, y + 0.02, z, 0.06, BR, S.gloss, { seg: 9, rings: 3, half: true }); K.cyl(x - 0.04, y + 0.078, z, 0.01, 0.018, BR, S.gloss, { seg: 5 }); K.box(x + 0.06, y, z - 0.07, x + 0.12, y + 0.014, z + 0.02, '#7a3a22', S.wood); K.geo.rod([x + 0.09, y + 0.008, z + 0.02], [x + 0.09, y + 0.008, z + 0.09], 0.007, BR, S.gloss, { seg: 4 }); }
/** גביע על תחתית */
function goblet(K, x, y, z) { K.cyl(x, y, z, 0.085, 0.012, CR, S.chrome, { seg: 10 }); K.cyl(x, y + 0.012, z, 0.045, 0.02, CR, S.chrome, { seg: 9, r2: 0.012 }); K.cyl(x, y + 0.032, z, 0.012, 0.07, CR, S.chrome, { seg: 6, caps: '' }); K.cyl(x, y + 0.1, z, 0.026, 0.11, CR, S.chrome, { seg: 10, r2: 0.055, top: '#6a7076' }); K.cyl(x, y + 0.16, z, 0.0475, 0.014, BR, S.gloss, { seg: 10, caps: '' }); }
const flowers = (i, c) => (K, x, y, z) => { vase(K, x, y, z, 0.055, 0.15, c); bunch(K, x, y + 0.1, z, i, 0.26, 0.25); };

/** מוצר בלוח ← מה עומד על הכן */
export const SHOW = {
  // כובעים
  'קופסת כובע לנסיעה': (K, x, y, z) => { hatbox(K, x, y, z, 0.13, 0.15, '#4b2a63', BR); hat(K, x, y + 0.15, z, '#17181b', { s: 0.95 }); },
  'מברשת לכובעים': (K, x, y, z) => { K.box(x - 0.13, y, z - 0.05, x + 0.13, y + 0.05, z + 0.05, '#5b3420', S.wood); hatBrush(K, x + 0.02, y + 0.05, z, '#b9803f'); hatBrush(K, x + 0.02, y + 0.05, z + 0.09, '#7a4a26'); },
  'כיסוי גשם למגבעת': (K, x, y, z) => { K.cyl(x, y, z, 0.05, 0.1, '#5b3420', S.wood, { seg: 8 }); hat(K, x, y + 0.1, z, '#8fb9cc', { s: 1.15, k: S.gloss, band: '#d6ecf4' }); },
  'מצחייה': (K, x, y, z) => { K.cyl(x, y, z, 0.05, 0.1, '#5b3420', S.wood, { seg: 8 }); cap(K, x, y + 0.1, z, '#1f4d8a', { s: 1.15 }); },
  // תיקים
  'מזוודה גדולה בורדו': (K, x, y, z) => suitcase(K, x, y, z, 0.25, 0.3, 0.13, '#7c1f2b', {}), 'מזוודת עלייה למטוס כחולה': (K, x, y, z) => suitcase(K, x, y, z, 0.2, 0.22, 0.11, '#2f6fd0', { handle: 0.05 }),
  'תרמיל טיולים ירוק': (K, x, y, z) => backpack(K, x, y, z, '#3f7a45'), 'תרמיל כחול': (K, x, y, z) => backpack(K, x, y, z, '#2f5d9a'), 'תיק מסמכים שחור': (K, x, y, z) => folio(K, x, y, z - 0.03, '#1b1d21', 0.31, 0.22), 'תיק יד מעור חום': (K, x, y, z) => satchel(K, x, y, z, 0.28, 0.2, 0.1, '#8a5a33'),
  // כלי בית
  'סט סירים': (K, x, y, z) => { pot(K, x, y, z, 0.12, 0.12, '#c0302b'); pot(K, x, y + 0.15, z, 0.08, 0.075, '#c0302b'); }, 'סט צלחות': plates, 'מנורת שולחן': (K, x, y, z) => lamp(K, x, y, z, 0.75, '#2f6f8a'), 'שעון קיר': clock, 'קומקום': (K, x, y, z) => kettle(K, x, y, z, 0.1, '#e8a81e'),
  // בנק ודואר
  'כספת מסמכים קטנה': (K, x, y, z) => safe(K, x, y, z, 0.32, 0.27, 0.24), 'תיק מסמכים עסקי': (K, x, y, z) => folio(K, x, y, z - 0.03, '#6b4024', 0.32, 0.23), 'נרתיק מסמכים': (K, x, y, z) => { folio(K, x + 0.02, y, z + 0.03, '#142f58', 0.26, 0.28); padded(K, x - 0.04, y, z - 0.05, 0.2, 0.2, '#f1e4c4'); }, 'פנקס הפקדות': (K, x, y, z) => { notebook(K, x - 0.05, y, z + 0.04, '#142f58', 0.15, 0.24); notebook(K, x + 0.05, y, z - 0.04, '#7c1f2b', 0.13, 0.17); },
  'קופסת משלוח': (K, x, y, z) => { takeBox(K, x, y, z, 0.3, 0.17, 0.2, '#c99a62', '#d8ad74'); takeBox(K, x - 0.03, y + 0.17, z, 0.19, 0.11, 0.15, '#b98a55', '#c99a62'); K.box(x - 0.02, y + 0.03, z - 0.108, x + 0.11, y + 0.1, z - 0.1, WH, S.plain, { skip: 'k' }); }, 'סרט אריזה': (K, x, y, z) => { tape(K, x - 0.05, y, z, '#c98a45', 0.085); tape(K, x - 0.05, y + 0.055, z, '#d2352b', 0.085); tape(K, x + 0.1, y, z - 0.08, '#e8d2a4', 0.06); }, 'מדבקות כתובת': (K, x, y, z) => stickers(K, x, y, z), 'מעטפה מרופדת': (K, x, y, z) => { padded(K, x + 0.03, y, z + 0.05); padded(K, x - 0.04, y, z - 0.03, 0.18, 0.21, '#e8d2a4'); },
  // מספרה: בלוח כתובות התספורות, ועל הכנים הכלים של הספר
  'תספורת קצוצה': clipper, 'תספורת קצרה': combCup, 'גילוח ראש': (K, x, y, z) => { hairBrush(K, x - 0.06, y, z, '#8a5a33'); hairBrush(K, x + 0.06, y, z + 0.03, '#3a2014'); }, 'גילוח זקן': (K, x, y, z) => { shaveBrush(K, x - 0.09, y, z - 0.03, '#a92f2a'); K.cyl(x + 0.03, y, z, 0.05, 0.06, BR, S.gloss, { seg: 9, r2: 0.075, top: '#ffffff' }); K.ball(x + 0.03, y + 0.055, z, 0.06, '#ffffff', S.plain, { seg: 7, rings: 2, half: true, sy: 0.6 }); bottle(K, x + 0.11, y, z + 0.09, '#3a8f9a', BR, 0.032, 0.16); },
  // אוכל ובתי קפה
  'ארגז ירקות': crate, 'ערכת ניקיון ביתית': pic('cleankit', 0.9), 'מארז לבית הספר': pic('school', 0.9), 'לחם שכונתי': (K, x, y, z) => { K.box(x - 0.15, y, z - 0.09, x + 0.15, y + 0.02, z + 0.09, '#8a5a33', S.wood); boule(K, x, y + 0.02, z, 0.11); },
  'סל קטיף': (K, x, y, z) => { pickBasket(K, x, y, z, 0.12, 0.11); for (const [a, b, c] of [[-0.04, -0.03, '#d8332a'], [0.045, -0.02, '#5fa83a'], [0, 0.05, '#d8332a']]) K.ball(x + a, y + 0.125, z + b, 0.038, c, S.gloss, { seg: 6, rings: 3 }); }, 'כפפות עבודה': pic('gloves', 0.9), 'זרעים': pic('seeds', 0.9), 'ריבת תפוחים': (K, x, y, z) => { jam(K, x - 0.07, y, z, '#d8902a', '#c8281e', 1.25); jam(K, x + 0.08, y, z - 0.03, '#b8482a', '#f2c84b', 1.05); },
  'כבל טעינה': pic('cable', 0.9), 'נרתיק כרטיס נסיעה': pic('sleeve', 0.9), 'קפה תחנה': (K, x, y, z) => goCup(K, x, y, z, WH, '#8a5a34', { s: 1.6 }), 'עיתון התחנה': pic('paper', 0.9), 'פנס ראש': pic('headlamp', 0.9), 'מחצלת פיקניק': pic('mat', 0.9), 'מחצלת חוף': pic('mat', 0.9), 'כובע שמש': (K, x, y, z) => { K.cyl(x, y, z, 0.05, 0.1, '#5b3420', S.wood, { seg: 8 }); hat(K, x, y + 0.1, z, '#e2c37a', { s: 1.1, round: true, band: '#2f6fd0' }); }, 'כריך': pic('sandwich', 0.9), 'כריך פיקניק': pic('sandwich', 0.9),
  'תרמוס': (K, x, y, z) => tumbler(K, x, y, z, '#c0302b', 0.3), 'תרמוס קטן': (K, x, y, z) => tumbler(K, x, y, z, '#3f7a45', 0.24), 'מארז פיקניק לחוף': (K, x, y, z) => { pickBasket(K, x, y, z, 0.13, 0.13); goCup(K, x + 0.02, y + 0.12, z, '#f2c84b', null, { straw: '#d8332a' }); }, 'קפה האגם': (K, x, y, z) => mug(K, x, y, z, '#f6f2e8', '#6b3f22'), 'לימונדה': (K, x, y, z) => jug(K, x, y, z),
  'ארוחת נהג ארוזה': (K, x, y, z) => { takeBox(K, x, y, z, 0.27, 0.09, 0.19); takeBox(K, x, y + 0.09, z, 0.2, 0.07, 0.15, '#e9e4da', '#f6f2e8'); }, 'תרמוס קפה לנהג': (K, x, y, z) => { tumbler(K, x - 0.05, y, z, '#23262b', 0.28); goCup(K, x + 0.08, y, z - 0.03); }, 'מארז מים לנסיעה': waterPack, 'חטיף אנרגיה לנהג': (K, x, y, z) => barBox(K, x, y, z, 0.28),
  'שניצל עם תוספת': (K, x, y, z) => schnitzel(K, x, y, z, 0.15), 'מרק היום': (K, x, y, z) => soup(K, x, y, z), 'סלט גדול': (K, x, y, z) => salad(K, x, y, z, 0.14), 'קינוח': (K, x, y, z) => babka(K, x, y, z, 0.28),
  // פרחים, צעצועים, סירות
  'זר ורדים': flowers(0, '#e9e4da'), 'זר פרחי שדה': flowers(3, '#2f6fa8'), 'חמניות': flowers(1, '#3f7a45'), 'עציץ תבלינים': (K, x, y, z) => { K.cyl(x, y, z, 0.06, 0.11, '#c0683a', S.plain, { seg: 9, r2: 0.08, top: '#4a2f1a' }); for (const [a, b, r] of [[-0.03, 0.02, 0.055], [0.035, -0.02, 0.06], [0, 0.03, 0.065]]) K.ball(x + a, y + 0.15 + r * 0.4, z + b, r, '#5f9a3a', S.leaf, { seg: 6, rings: 3 }); },
  'מכונית שלט': (K, x, y, z) => rcCar(K, x, y, z), 'רכבת עץ': train, 'קוביות בנייה': cubes, 'דובי גדול': teddy,
  'אפוד הצלה': lifeVest, 'חבל עגינה': coil, 'קרם הגנה': pic('sunscreen', 0.85), 'מפת החוף': pic('map', 0.9), 'מפת העיר': pic('map', 0.9), 'מפת שבילים': pic('map', 0.9),
  // רכב ונסיעות
  'מיכל דלק 10 ליטר': (K, x, y, z) => jerry(K, x, y - 0.0, z), 'שמן מנוע': (K, x, y, z) => { bottle(K, x - 0.05, y, z, '#23262b', '#e8a81e', 0.06, 0.2, '#e8a81e'); bottle(K, x + 0.08, y, z - 0.03, '#23262b', '#c0302b', 0.045, 0.15, '#c0302b'); }, 'נוזל שמשות': (K, x, y, z) => bottle(K, x, y, z, '#4aa3e0', WH, 0.07, 0.21), 'קפה נהג': (K, x, y, z) => goCup(K, x, y, z, WH, '#c0302b', { s: 1.6 }),
  'ערכת תיקון': (K, x, y, z) => toolbox(K, x, y, z, '#c0302b'), 'מגבים': (K, x, y, z) => wipers(K, x, y, z, 0.34), 'נורות לפנסים': (K, x, y, z) => { for (const s of [-1, 1]) { K.box(x + s * 0.07 - 0.05, y, z - 0.04, x + s * 0.07 + 0.05, y + 0.07, z + 0.04, '#2f5d8a', S.gloss); K.cyl(x + s * 0.07, y + 0.07, z, 0.022, 0.03, CR, S.chrome, { seg: 7 }); K.ball(x + s * 0.07, y + 0.125, z, 0.036, '#fff3c8', S.lamp, { seg: 7, rings: 4 }); } },
  'כרטיסיית נסיעות': cabCard, 'קפה מהמכונה': (K, x, y, z) => goCup(K, x, y, z, WH, '#f2b705', { s: 1.6 }), 'ארוחת בוקר': breakfast, 'עיתון': pic('paper', 0.9), 'תה חם': (K, x, y, z) => mug(K, x, y, z, '#a92f2a', '#b5652a'),
  // יודאיקה
  'גביע כסף': goblet, 'פמוטים': (K, x, y, z) => { for (const s of [-1, 1]) { K.cyl(x + s * 0.07, y, z, 0.05, 0.02, CR, S.chrome, { seg: 9, r2: 0.03 }); K.cyl(x + s * 0.07, y + 0.02, z, 0.013, 0.14, CR, S.chrome, { seg: 6, caps: '' }); K.cyl(x + s * 0.07, y + 0.16, z, 0.016, 0.03, CR, S.chrome, { seg: 7, r2: 0.03 }); K.cyl(x + s * 0.07, y + 0.19, z, 0.013, 0.1, '#fbf6e8', S.plain, { seg: 6 }); } }, 'סידור מהודר': (K, x, y, z) => { K.box(x - 0.08, y, z - 0.03, x + 0.08, y + 0.24, z + 0.03, '#5b1f28', S.gloss); K.box(x - 0.06, y + 0.03, z - 0.034, x + 0.06, y + 0.21, z - 0.03, BR, S.gloss, { skip: 'k' }); K.box(x - 0.05, y + 0.04, z - 0.037, x + 0.05, y + 0.2, z - 0.034, '#5b1f28', S.gloss, { skip: 'k' }); }, 'מגש לחלות': (K, x, y, z) => { K.box(x - 0.16, y, z - 0.09, x + 0.16, y + 0.02, z + 0.09, CR, S.chrome, { top: '#8a5a33' }); for (const s of [-0.045, 0.045]) K.ball(x, y + 0.02, z + s, 0.05, '#b8692a', S.gloss, { seg: 7, rings: 2, half: true, sx: 2.3, sz: 0.8 }); },
};
// חדרים שיש בהם פחות מארבעה מוצרים בלוח: עוד משהו מאותה חנות
const MORE = { hats: ['מצחייה'], taxi: ['עיתון'], hotel: ['תה חם'], seahotel: ['תה חם'], hostel: ['עיתון'] };
const EXTRA = { hotel: [bellKey], seahotel: [bellKey] };

/** ארבעת המוצרים של הוויטרינה לפי הלוח (items ממוינים לפי מחיר); null — לחנות אין צורות כאן, ו-upgrade.js משתמש בשלו */
export function showcase(id, items) {
  const L = items.map((it) => SHOW[it[0]]).filter(Boolean); if (!L.length) return null;
  for (const n of MORE[id] || []) if (L.length < 4) L.push(SHOW[n]); for (const f of EXTRA[id] || []) if (L.length < 4) L.push(f);
  return L.slice(0, 4);
}
