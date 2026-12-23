// מוזיאון המדע (poi: science_museum) — התוכנית כנתונים. בלי three ובלי ערכת החדרים.
// צירים: 0 במרכז החזית, x לאורך החזית, z פנימה, y למעלה, במטרים. ‎+x בצד שמאל של מי שנכנס.
// ry — כמו rotation.y: ‏0 פונה פנימה (+z), ‏π אל הרחוב, ‏π/2 אל +x. w לאורך x המקומי, d לאורך z המקומי.
// הטקסטים — museum_text.js. המודלים של התצוגות — museum_logic.js. הציורים — museum_art.js.
import { EXHIBITS, EXHIBIT_IDS, TITLE, CARD } from './museum_text.js';

const P = Math.PI, H = Math.PI / 2;
export const CENTER = { x: 0, z: 30 }, RADIUS = 28.5, DRUM_H = 7;
export const PLACE = { id: 'museum', poi: 'science_museum', name: TITLE, inside: [-RADIUS, CENTER.z - RADIUS, RADIUS, CENTER.z + RADIUS], center: [CENTER.x, CENTER.z], radius: RADIUS };

export const PAL = {
  night: '#0e2430', teal: '#1f6e8c', sky: '#62C8F4', gold: '#F5B700', cream: '#f6f1e4', ink: '#22313a', red: '#d8432f', green: '#2f9a5a', blue: '#3d7fd1',
  wall: '#e8e2d2', wains: '#1f6e8c', floor: '#cbbd9f', dome: '#dfeaf0', oak: '#b98a58', steel: '#8d979c', dark: '#28424f',
};

/* אולם עגול אחד. x0..z1 — הריבוע החוסם; shape: 'circle' קובע את הקיר */
export const ROOMS = [
  { id: 'hall', name: 'אולם המדע', shape: 'circle', cx: CENTER.x, cz: CENTER.z, r: RADIUS, x0: -RADIUS, x1: RADIUS, z0: CENTER.z - RADIUS, z1: CENTER.z + RADIUS, h: DRUM_H, domeH: 17, wall: PAL.wall, wains: PAL.wains, floor: { kind: 'terrazzo', color: PAL.floor }, ceil: PAL.dome },
];
/* הכניסה בצד הרחוב, בנקודה הקרובה של העיגול */
export const OPENINGS = [
  { id: 'door_main', kind: 'glassdoor', n: 'z', at: [CENTER.z - RADIUS - 0.5, CENTER.z - RADIUS], c: 0, w: 3.6, y1: 3, a: 'street', b: 'hall' },
];

/* מקום על הרדיוס: deg = זווית מהכניסה, לכיוון יד ימין של הנכנס (‎-x). 0 — הכניסה, 180 — מולה */
export function polar(deg, r) { const a = (deg * P) / 180; return { x: +(CENTER.x - r * Math.sin(a)).toFixed(3), z: +(CENTER.z - r * Math.cos(a)).toFixed(3) }; }
const facing = (x, z) => Math.atan2(CENTER.x - x, CENTER.z - z);   // ry שפונה אל המרכז
/** נקודה במערכת של חפץ: side לאורך ה-x המקומי, front לאורך ה-z המקומי (אל מי שמסתכל) */
export function local(it, side, front) { const c = Math.cos(it.ry), s = Math.sin(it.ry); return { x: +(it.x + side * c + front * s).toFixed(3), z: +(it.z - side * s + front * c).toFixed(3) }; }

const F = (id, kind, x, z, w, d, h, ry = 0, o = {}) => ({ room: 'hall', id, kind, x, z, w, d, h, ry, ...o });

/* ---------- שמונה התצוגות על ההיקף ----------
   w,d,h — התיבה התוחמת; lookY — גובה התוצאה שמסתכלים עליה; dist — כמה הצופה עומד מחזית התיבה */
const RING = [
  ['levers', 45, 22, 7, 1.6, 2.2, 1.2, 2.2],
  ['gears', 80, 23, 9, 0.8, 4, 2.1, 2.6],
  ['electric', 115, 22.5, 5.2, 1.2, 2.8, 1.6, 2],
  ['water', 150, 22, 7.6, 1.4, 2.4, 1.3, 2.2],
  ['bridges', 210, 22, 9.6, 1.8, 2.2, 1.3, 2.4],
  ['engine', 245, 22, 3.8, 1.6, 3.2, 1.8, 2],
  ['light', 280, 22.5, 5.6, 3.6, 3.2, 1.7, 1.8],
  ['workshop', 315, 21.5, 6.2, 2.4, 2.6, 1.6, 2],
];
export const EXHIBIT_PLAN = {};
const exhibitItems = [], exhibitAnchors = {};
for (const [id, deg, r, w, d, h, lookY, dist] of RING) {
  const { x, z } = polar(deg, r), ry = facing(x, z);
  const it = F('x_' + id, 'exhibit_' + id, x, z, w, d, h, ry, { exhibit: id });
  const stand = local(it, -(w / 2 + 0.75), d / 2 - 0.1);   // לצד התצוגה, כדי לא להסתיר אותה
  const view = local(it, 0, d / 2 + dist);
  exhibitItems.push(it, F('stand_' + id, 'exhibit_stand', stand.x, stand.z, 1, 0.45, 1.25, ry, { exhibit: id, art: ['sign', { id }], buttons: EXHIBITS[id].ops.length }));
  EXHIBIT_PLAN[id] = { id, deg, item: it.id, box: { x, z, w, d, h, ry }, anchor: id, lookY, view };
  exhibitAnchors[id] = { room: 'hall', x: view.x, z: view.z, y: 0, ry: +(ry + P).toFixed(4), look: [x, lookY, z], note: EXHIBITS[id].name };
}

/* ---------- המרכז: מודל כוכבי הלכת תלוי, ומתחתיו עיגול ישיבה ---------- */
export const ORRERY = {
  x: CENTER.x, z: CENTER.z, y: 6.3, sunR: 1.15,
  orbit: [2, 2.8, 3.7, 4.6, 6, 8.1, 9.9, 11.2],       // רדיוס המסלול בתצוגה (לא בקנה מידה)
  size: (km) => +(0.09 + 0.55 * Math.sqrt(km / 142984)).toFixed(3),
  ring: [1.35, 1.9],                                     // הטבעת של שבתאי, ביחס לרדיוס שלו
  wireY: 9.5,
};
const BENCH_R = 4.5;
const benches = [30, 90, 150, 210, 270, 330].map((deg, i) => { const p = polar(deg, BENCH_R); return F('bench_' + (i + 1), 'curved_bench', p.x, p.z, 2.8, 0.6, 0.46, facing(p.x, p.z), { color: PAL.oak }); });
const consoleAt = polar(0, 5.8);
export const PLANET_PLAN = { id: 'planets', deg: null, item: 'planet_console', box: { x: CENTER.x, z: CENTER.z, w: 2 * ORRERY.orbit[7] + 1, d: 2 * ORRERY.orbit[7] + 1, h: 8, ry: 0 }, anchor: 'planets', lookY: ORRERY.y, view: polar(0, 7.4) };
EXHIBIT_PLAN.planets = PLANET_PLAN;

/* ---------- כל החפצים ----------  flat / wall / hang — לא חוסמים הליכה */
export const ITEMS = [
  ...exhibitItems,
  ...benches,
  F('planet_console', 'planet_console', consoleAt.x, consoleAt.z, 1.4, 0.6, 1.1, P, { exhibit: 'planets', art: ['planetScreen', {}], live: 'planets', buttons: 3 }),
  F('planet_sign', 'sign_post', consoleAt.x - 1.5, consoleAt.z, 0.9, 0.2, 1.4, P, { art: ['sign', { id: 'planets' }] }),
  F('orrery', 'orrery', CENTER.x, CENTER.z, 23, 23, 1.6, 0, { hang: true, y: 5.5, live: 'orrery' }),
  F('rug_center', 'round_rug', CENTER.x, CENTER.z, 12.4, 12.4, 0.02, 0, { flat: true, color: PAL.night, trim: PAL.gold }),
  F('rug_entry', 'rug', 0, 6.5, 4, 8, 0.02, 0, { flat: true, color: PAL.teal, trim: PAL.gold }),
  // ---------- ליד הכניסה ----------
  F('ticket_desk', 'reception_desk', -7, 7, 3.2, 0.9, 1.08, H, { color: PAL.teal, art: ['ticketSign', {}] }),
  F('ticket_chair', 'office_chair', -8.2, 7.9, 0.6, 0.6, 1, H),
  F('map_board', 'sign_post', 6.4, 6.4, 2.2, 0.25, 2.2, P, { art: ['museumMap', {}] }),
  F('card_stand', 'sign_post', 7.2, 10, 1.2, 0.25, 1.6, -H, { art: ['researcherCard', {}], live: 'card' }),
  F('entry_sign', 'hanging_sign', 0, 3.2, 5, 0.1, 1, P, { hang: true, y: 3.8, art: ['entranceSign', {}] }),
  F('plant_l', 'plant', 4.6, 3.6, 0.7, 0.7, 1.7, 0), F('plant_r', 'plant', -4.6, 3.6, 0.7, 0.7, 1.7, 0),
  // ---------- מול הכניסה: דוכן החוקר ---------- */
  F('prize_desk', 'reception_desk', polar(180, 22).x, polar(180, 22).z, 3, 0.9, 1.08, P, { color: PAL.gold, art: ['prizeSign', {}] }),
  F('cert_wall', 'screen', polar(180, 26).x, polar(180, 26).z, 3, 0.2, 2.6, P, { art: ['certificate', {}], live: 'card' }),
  // ---------- מסכים חיים ליד התצוגות ----------
  ...[['ammeter', 'electric', ['ammeter', {}], 'electric', 1.2, 0.9], ['loadBoard', 'bridges', ['loadBoard', {}], 'bridges', 1.8, 1.1], ['strokeScreen', 'engine', ['strokeScreen', {}], 'engine', 1.4, 0.9]].map(([id, ex, art, live, w, h]) => {
    const it = exhibitItems.find((i) => i.id === 'x_' + ex), p = local(it, it.w / 2 + w / 2 + 0.2, 0.2);
    return F(id, 'screen_post', p.x, p.z, w, 0.3, 1.5 + h, it.ry, { exhibit: ex, art, live, screen: [w, h, 1.5] });
  }),
  // ---------- כרזות הסדנה ----------
  ...[0, 1, 2].map((i) => { const p = polar(307 + i * 8, RADIUS - 0.12); return F('poster_' + (i + 1), 'poster', p.x, p.z, 1.4, 0.06, 2, facing(p.x, p.z), { wall: true, y: 1.3, art: ['poster', { i }] }); }),
  // ---------- ספסלים וצמחים על ההיקף ----------
  ...[62, 97, 132, 228, 263, 297].map((deg, i) => { const p = polar(deg, RADIUS - 0.8); return F('wall_bench_' + (i + 1), 'bench', p.x, p.z, 2.2, 0.55, 0.46, facing(p.x, p.z), { color: PAL.oak }); }),
  ...[20, 165, 195, 340].map((deg, i) => { const p = polar(deg, RADIUS - 1.2); return F('wall_plant_' + (i + 1), 'plant', p.x, p.z, 0.8, 0.8, 1.9, 0); }),
];

/* ---------- עוגנים ---------- */
const look = (id, y) => { const i = ITEMS.find((x) => x.id === id); return [i.x, y, i.z]; };
export const ANCHORS = {
  museum_door: { room: 'hall', x: 0, z: 3, y: 0, ry: 0, look: [0, 4, CENTER.z], note: 'פנימה מהכניסה, מול המודל' },
  ticket_desk: { room: 'hall', x: -5.4, z: 7, y: 0, ry: -H, look: look('ticket_desk', 1.1), note: 'מול הקופאי' },
  museum_map: { room: 'hall', x: 6.4, z: 4.8, y: 0, ry: 0, look: look('map_board', 1.4), note: 'מפת המוזיאון' },
  researcher_card: { room: 'hall', x: 5.7, z: 10, y: 0, ry: H, look: look('card_stand', 1.2), note: 'כרטיס החוקר' },
  prize_desk: { room: 'hall', x: polar(180, 20.4).x, z: polar(180, 20.4).z, y: 0, ry: 0, look: look('prize_desk', 1.1), note: 'דוכן החוקר' },
  planets: { room: 'hall', x: PLANET_PLAN.view.x, z: PLANET_PLAN.view.z, y: 0, ry: 0, look: [CENTER.x, ORRERY.y, CENTER.z], note: 'מול לוח הכוכבים, ומסתכלים למעלה' },
  planets_seat: { room: 'hall', x: CENTER.x, z: CENTER.z, y: 0, ry: P, look: [CENTER.x, ORRERY.y, CENTER.z - 0.5], note: 'באמצע עיגול הישיבה, מתחת לשמש' },
  ...exhibitAnchors,
};

/* ---------- פעולות ---------- */
export const ACTIONS = [
  ...EXHIBIT_IDS.map((id) => ({ id, room: 'hall', item: EXHIBIT_PLAN[id].item, anchor: id, at: { x: ANCHORS[id].x, z: ANCHORS[id].z, ry: ANCHORS[id].ry }, label: EXHIBITS[id].name, kind: 'exhibit', ops: EXHIBITS[id].ops.concat(EXHIBITS[id].more || []).map(([op, label]) => ({ op, label })) })),
  { id: 'ticket', anchor: 'ticket_desk', item: 'ticket_desk', label: 'לדבר עם הקופאי', kind: 'talk', who: 'cashier' },
  { id: 'map', anchor: 'museum_map', item: 'map_board', label: 'מפת המוזיאון', kind: 'view', art: 'museumMap' },
  { id: 'card', anchor: 'researcher_card', item: 'card_stand', label: CARD.title, kind: 'view', art: 'researcherCard' },
  { id: 'prize', anchor: 'prize_desk', item: 'prize_desk', label: 'לקבל את פרס החוקר', kind: 'prize' },
  { id: 'sit', anchor: 'planets_seat', item: 'orrery', label: 'לשבת מתחת לשמש', kind: 'view' },
].map((a) => ({ room: 'hall', at: { x: ANCHORS[a.anchor].x, z: ANCHORS[a.anchor].z, ry: ANCHORS[a.anchor].ry }, ...a }));

/* ---------- אנשים (8): מדריך בחלוק, קופאי, שני אבות עם ילדים, שני בחורים ליד המנוע ---------- */
const at = (id, side, front) => { const it = ITEMS.find((i) => i.id === 'x_' + id), p = local(it, side, front); return { room: 'hall', x: p.x, z: p.z, ry: +(it.ry + P).toFixed(4) }; };
const spots = (list) => list.map(([id, side, front, sec]) => ({ ...at(id, side, front), sec }));
export const PEOPLE = [
  { id: 'cashier', look: 'man', name: 'הקופאי', room: 'hall', x: -8.2, z: 7, ry: H, pose: 'greet', does: 'מחלק כרטיסי חוקר ומחתים אותם' },
  { id: 'guide', look: 'man', name: 'המדריך', room: 'hall', ry: 0, pose: 'point', coat: '#f4f6f6', does: 'עובר בין התצוגות, מצביע ושואל שאלות', spots: spots([['levers', 2.4, 2.4, 30], ['gears', 1.8, 2.4, 30], ['electric', 1.6, 2.2, 30], ['water', 1.8, 2.2, 30]]) },
  { id: 'father_a', look: 'man', name: 'אבא', ...at('bridges', 2.2, 2.7), pose: 'point', does: 'מראה לבן את הקשת' },
  { id: 'child_a', look: 'boy', name: 'ילד', ...at('bridges', 3.2, 2.2), pose: 'press', does: 'לוחץ על הכפתורים של הגשרים' },
  { id: 'father_b', look: 'man', name: 'אבא', room: 'hall', ry: 0, pose: 'count', does: 'סופר סיבובים עם הבן', spots: spots([['gears', -1.6, 2.8, 45], ['light', 1.6, 2.6, 45]]) },
  { id: 'child_b', look: 'boy', name: 'ילד', room: 'hall', ry: 0, pose: 'jump', does: 'מסובב, מדליק ומתלהב', spots: spots([['gears', -2.6, 1.9, 45], ['light', 0.9, 2.2, 45]]) },
  { id: 'bachur_a', look: 'bachur', name: 'בחור', ...at('engine', 1.5, 1.9), pose: 'explain', does: 'מסביר לחברו את הדחיסה' },
  { id: 'bachur_b', look: 'bachur', name: 'בחור', ...at('engine', -2.1, 2.1), pose: 'think', does: 'מסתכל על השסתומים ומגרד בראש' },
];
export const SEES = { hall: ['hall'] };

/* כתמי אור אפויים (בלי מנורות חיות) */
export const POOLS = [
  ...EXHIBIT_IDS.filter((id) => id !== 'planets').map((id) => ({ room: 'hall', x: EXHIBIT_PLAN[id].box.x, z: EXHIBIT_PLAN[id].box.z, r: EXHIBIT_PLAN[id].box.w / 2 + 1.2, color: id === 'light' ? '#2a3440' : '#fff0cf', k: 0.6 })),
  { room: 'hall', x: CENTER.x, z: CENTER.z, r: 8, color: '#bfe4ff', k: 0.45 },
  { room: 'hall', x: 0, z: 5, r: 5, color: '#fff6e2', k: 0.55 },
];
export const VIEWS = {
  opening: { eye: [0, 1.65, 2.6], look: [0, 5.2, 26] },
  center: { eye: [0, 1.5, 30], look: [0, 6.3, 29] },
};
/* אין פקודות מבחוץ: אין במוזיאון משימה */
export const COMMANDS = {};
