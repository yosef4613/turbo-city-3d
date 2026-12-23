// ארכיון העירייה (poi: archive) — התוכנית כנתונים: חדרים, פתחים, מדפים, רהיטים, עוגנים, פעולות, אנשים ואורות.
// קוד טהור, בלי three. הטקסטים ב-archive_text.js, הלוגיקה ב-archive_logic.js, הציורים ב-archive_art.js.
// צירים: 0 באמצע החזית, x לאורך החזית, z פנימה, y למעלה, מטרים. face = לאן החפץ (או האדם) פונה: '+x' '-x' '+z' '-z'.
// כשנכנסים ומביטים אל +z, ‏+x נמצא בצד שמאל. אם בערכה x הפוך — הופכים בפונקציה אחת (mirror), לא בכל רהיט.
import { TOPICS, TOPIC_IDS, LABELS, TOP_BOXES } from './archive_text.js';

export const PLACE = 'archive';
export const FACE = { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] };
export const BASEMENT_Y = -3.6;

// ---------- חדרים ----------
export const ROOMS = {
  hall: { name: 'אולם העיון', x0: -16, x1: 7.6, z0: 0.5, z1: 10, y: 0, h: 5.2 },
  stacks: { name: 'המדפים', x0: -16, x1: 7.6, z0: 10.4, z1: 24, y: 0, h: 5.2 },
  maps: { name: 'חדר המפות', x0: 8, x1: 16, z0: 0.5, z1: 12, y: 0, h: 4 },
  stairs: { name: 'המדרגות', x0: 8, x1: 16, z0: 12.4, z1: 16, y: 0, h: 4 },
  basement: { name: 'המרתף', x0: -8, x1: 16, z0: 12.4, z1: 24, y: BASEMENT_Y, h: 3.2, notch: { x0: 7.6, x1: 16, z0: 12.4, z1: 16.4 } },
};
// פתחים. axis = הציר שלאורכו נמדד הרוחב w; t0..t1 = עובי הקיר בציר השני
export const OPENINGS = [
  { id: 'entry', from: 'out', to: 'hall', axis: 'x', c: 0, w: 2.2, h: 3, t0: 0, t1: 0.5, y: 0, door: 'double' },
  { id: 'arch', from: 'hall', to: 'stacks', axis: 'x', c: 0, w: 4.4, h: 3.4, t0: 10, t1: 10.4, y: 0, door: null },
  { id: 'maps', from: 'hall', to: 'maps', axis: 'z', c: 8.4, w: 1.4, h: 2.4, t0: 7.6, t1: 8, y: 0, door: 'open' },
  { id: 'stairs', from: 'stacks', to: 'stairs', axis: 'z', c: 14.2, w: 1.6, h: 2.4, t0: 7.6, t1: 8, y: 0, door: 'open' },
  { id: 'foot', from: 'stairs', to: 'basement', axis: 'x', c: 15.15, w: 1.5, h: 2.3, t0: 16, t1: 16.4, y: BASEMENT_Y, door: null },
];
// המדרגות: 20 מדרגות אבן ממערב למזרח, משטח עליון ומשטח תחתון
export const STAIR = { x0: 9.3, x1: 14.3, z0: 12.4, z1: 16, y0: 0, y1: BASEMENT_Y, steps: 20, rise: 0.18, tread: 0.25 };

// ---------- משטחי הליכה (לפיהם עובדת groundAt) ----------
const ramp = { x0: STAIR.x0, x1: STAIR.x1, z0: STAIR.z0, z1: STAIR.z1, ramp: true };
export const FLOORS = [
  { id: 'hall', x0: -16, x1: 7.6, z0: 0.5, z1: 10, y: 0 },
  { id: 'stacks', x0: -16, x1: 7.6, z0: 10.4, z1: 24, y: 0 },
  { id: 'maps', x0: 8, x1: 16, z0: 0.5, z1: 12, y: 0 },
  { id: 'landing', x0: 8, x1: STAIR.x0, z0: 12.4, z1: 16, y: 0 },
  { id: 'stair', ...ramp },
  { id: 'foot', x0: STAIR.x1, x1: 16, z0: 12.4, z1: 16, y: BASEMENT_Y },
  { id: 'cellarA', x0: 7.6, x1: 16, z0: 16.4, z1: 24, y: BASEMENT_Y },
  { id: 'cellarB', x0: -8, x1: 7.6, z0: 12.4, z1: 24, y: BASEMENT_Y },
  ...OPENINGS.map((o) => (o.axis === 'x'
    ? { id: 'door_' + o.id, x0: o.c - o.w / 2, x1: o.c + o.w / 2, z0: o.t0, z1: o.t1, y: o.y }
    : { id: 'door_' + o.id, x0: o.t0, x1: o.t1, z0: o.c - o.w / 2, z1: o.c + o.w / 2, y: o.y })),
];

// ---------- המדפים: 6 שורות (נושא מכל צד) ומדף קיר לעיתונים ----------
export const SHELF = { z0: 12.6, z1: 22.4, d: 0.9, h: 4.4, bays: 8, levels: [0.12, 0.72, 1.3, 1.9, 2.5, 3.1, 3.72] };
export const ROWS = [
  { id: 0, x: -11.9, west: 'water', east: 'streets' },
  { id: 1, x: -8.5, west: 'gardens', east: 'recipes' },
  { id: 2, x: -5.1, west: 'maps', east: 'bridges' },
  { id: 3, x: -1.7, west: 'buildings', east: 'ships' },
  { id: 4, x: 1.7, west: 'misc', east: 'letters' },
  { id: 5, x: 5.1, west: 'port', east: 'education' },
];
export const NEWS_WALL = { x: -15.75, d: 0.5, topic: 'news' };
// הפנים של כל נושא: המישור, הכיוון, והאור של השורה שלו (לעיתונים — האור של שורה 0)
const slotZ = { water: 16.2, streets: 18.6, gardens: 17.4, recipes: 19.2, maps: 16.2, bridges: 18.6, buildings: 17.4, ships: 15.6, misc: 14.4, letters: 18.6, port: 16.2, education: 19.2, news: 17.4 };
export const FACES = {};
for (const r of ROWS) {
  FACES[r.west] = { topic: r.west, row: r.id, x: r.x - SHELF.d / 2, face: '-x', slotZ: slotZ[r.west] };
  FACES[r.east] = { topic: r.east, row: r.id, x: r.x + SHELF.d / 2, face: '+x', slotZ: slotZ[r.east] };
}
FACES.news = { topic: 'news', row: 0, x: NEWS_WALL.x + NEWS_WALL.d / 2, face: '+x', slotZ: slotZ.news };
export const SLOT_Y = SHELF.levels[2];                 // הספר שנשלף: תחתית בגובה 1.3
export const SHIPS_GAP = { w: 0.34, h: 0.42 };          // הרווח הריק במדף הספינות; האבק סביבו נקי
// y = תחתית השלט. השלטים בראש השורות: פונים אל אולם העיון (‎-z). left/right = כמו שהשחקן רואה כשהוא נכנס (‎+x בצד שמאל)
export const ROW_SIGNS = [
  ...ROWS.map((r) => ({ id: 'row_' + r.id, row: r.id, x: r.x, y: 3.1, z: SHELF.z0 - 0.06, w: 2, h: 0.72, face: '-z', left: r.east, right: r.west })),
  { id: 'row_news', row: 0, x: -15.1, y: 3.1, z: SHELF.z0 - 0.06, w: 1.4, h: 0.72, face: '-z', left: 'news', right: null },
];

const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// מה עומד על המדפים של נושא: רצועות של תיבות, תיקים וספרים. קבוע לכל נושא. הבונה מאחד הכול לגאומטריה אחת.
// מחזיר [{kind, z0, z1, y, h, n, labels?, seed}] — z לאורך המדף, y = תחתית
export function shelfLayout(topic) {
  const f = FACES[topic], out = [], bay = (SHELF.z1 - SHELF.z0) / SHELF.bays;
  const seed0 = TOPIC_IDS.indexOf(topic) * 101 + 7;
  let label = 0;
  for (let l = 0; l < SHELF.levels.length; l++) {
    const y = SHELF.levels[l], room = (SHELF.levels[l + 1] ?? SHELF.h) - y - 0.06;
    for (let b = 0; b < SHELF.bays; b++) {
      const z0 = SHELF.z0 + b * bay + 0.05, z1 = z0 + bay - 0.1, s = seed0 + l * 17 + b * 3, k = hash(s);
      const isSlot = l === 2 && f.slotZ > z0 - 0.05 && f.slotZ <= z1 + 0.05;
      if (topic === 'misc' && l === SHELF.levels.length - 1) continue; // כאן עומדות תיבות הסולם
      if (isSlot) { out.push({ kind: 'slot', z0, z1, y, h: 0.36, n: 1, seed: s }); continue; }
      if (k < 0.42) {
        const n = topic === 'news' ? 2 : 3;
        const labels = []; for (let i = 0; i < n; i++) labels.push(label++ % LABELS[topic].length);
        out.push({ kind: 'box', z0, z1, y, h: Math.min(0.34, room), n, labels, seed: s });
      } else if (k < 0.72) out.push({ kind: 'files', z0, z1: z0 + (z1 - z0) * (0.75 + 0.25 * hash(s + 1)), y, h: Math.min(0.36, room), n: 12, seed: s });
      else if (k < 0.94) out.push({ kind: 'books', z0, z1: z0 + (z1 - z0) * (0.6 + 0.4 * hash(s + 2)), y, h: Math.min(0.3, room), n: 16, seed: s });
      else out.push({ kind: 'rolls', z0, z1, y, h: Math.min(0.3, room), n: 6, seed: s });
    }
  }
  return out;
}

// ---------- הסולם הנע ----------
// נע על מסילה לאורך הפנים של "שונות" (בשדרה המרכזית, רואים אותו מהכניסה)
export const LADDER = {
  topic: 'misc', railX: FACES.misc.x, dir: -1, railY: 3.95, w: 0.5, lean: 0.75,
  z0: 13.1, z1: 21.9, start: 14.6, climb: 2.5, // climb = כמה הרגליים עולות. ידיים מגיעות לתיבות העליונות
  boxes: TOP_BOXES.map((b, i) => ({ id: b.id, z: 13.5 + i * 1.35, y: SHELF.levels[6], w: 0.5, h: 0.34 })),
};

// ---------- רהיטים וחפצים ----------
// x,z = מרכז; w לאורך x, d לאורך z, h גובה; y = מעל רצפת החדר; solid — חוסם הליכה; on — מונח על רהיט אחר
const F = (id, kind, room, x, z, w, d, h, face, more = {}) => ({ id, kind, room, x, z, w, d, h, face, y: 0, solid: true, ...more });
const deco = (id, kind, room, x, y, z, w, d, h, face, more = {}) => ({ id, kind, room, x, y, z, w, d, h, face, solid: false, ...more });
const chair = (id, room, x, z, face) => F(id, 'chair', room, x, z, 0.5, 0.5, 0.95, face);

export const FURNITURE = [
  // אולם העיון — הצד של הדלפק (+x)
  F('desk_archivist', 'reception_desk', 'hall', 4.7, 4.2, 0.9, 3.2, 1.05, '-x'),
  F('pigeonholes', 'pigeonholes', 'hall', 7.35, 4.2, 0.5, 4, 2.6, '-x'),
  F('catalog', 'card_catalog', 'hall', 4.9, 9.68, 3, 0.62, 1.35, '-z', { drawers: [5, 3] }),
  F('bench_entry', 'bench', 'hall', 3.2, 0.85, 1.8, 0.5, 0.48, '+z'),
  F('coat_rack', 'coat_rack', 'hall', 7.1, 0.95, 0.5, 0.5, 1.8, '-z'),
  F('plant_entry', 'plant', 'hall', 1.75, 0.85, 0.45, 0.45, 1.3, '+z'),
  // אולם העיון — שולחנות האלון (‎-x)
  F('table_1', 'reading_table', 'hall', -5.2, 4.6, 2.8, 1.3, 0.78, '-z', { lamp: 'green' }),
  F('table_2', 'reading_table', 'hall', -9.1, 4.6, 2.8, 1.3, 0.78, '-z', { lamp: 'green' }),
  F('table_3', 'reading_table', 'hall', -13, 4.6, 2.8, 1.3, 0.78, '-z', { lamp: 'green' }),
  chair('chair_1a', 'hall', -5.9, 5.65, '-z'), chair('chair_1b', 'hall', -4.5, 5.65, '-z'),
  chair('chair_2a', 'hall', -9.8, 5.65, '-z'), chair('chair_2b', 'hall', -8.4, 5.65, '-z'),
  chair('chair_2c', 'hall', -9.1, 3.55, '+z'),
  chair('chair_3a', 'hall', -13.7, 5.65, '-z'), chair('chair_3b', 'hall', -12.3, 5.65, '-z'),
  chair('chair_3c', 'hall', -13, 3.55, '+z'),
  F('deed_cabinet', 'drawer_cabinet', 'hall', -3.4, 0.8, 0.8, 0.5, 1.15, '+z', { drawers: [1, 4], locked: 1 }),
  F('low_cases', 'low_bookcase', 'hall', -9.6, 0.72, 10.4, 0.42, 0.9, '+z'),
  F('bookcase_west', 'bookcase', 'hall', -15.75, 5, 0.5, 6.4, 3.4, '+x'),
  F('bookcase_back', 'bookcase', 'hall', -9, 9.74, 11.4, 0.5, 3.4, '-z'),
  // המדפים
  ...ROWS.map((r) => F('row_' + r.id, 'shelf_row', 'stacks', r.x, (SHELF.z0 + SHELF.z1) / 2, SHELF.d, SHELF.z1 - SHELF.z0, SHELF.h, '-z', { row: r.id })),
  F('row_news', 'shelf_wall', 'stacks', NEWS_WALL.x, (SHELF.z0 + SHELF.z1) / 2, NEWS_WALL.d, SHELF.z1 - SHELF.z0, SHELF.h, '+x', { row: 0 }),
  F('trolley', 'book_trolley', 'stacks', -13.9, 10.85, 1.1, 0.5, 1, '+z'),
  F('returns_case', 'low_bookcase', 'stacks', -7.6, 10.62, 9.4, 0.4, 1.1, '+z'),
  F('plan_rack', 'plan_rack', 'stacks', 7.36, 19.6, 0.44, 5.6, 1.7, '-x'),
  F('step_stool', 'step_stool', 'stacks', 3.4, 23.75, 0.45, 0.4, 0.45, '-z'),
  // חדר המפות
  F('light_table', 'light_table', 'maps', 12.4, 6.6, 2.4, 1.6, 0.95, '-z'),
  F('slide_tray', 'slide_tray', 'maps', 14.6, 6.6, 0.6, 1, 0.95, '-x'),
  F('flat_file', 'flat_file', 'maps', 12.4, 1.02, 4, 1, 1.1, '+z', { drawers: [2, 7] }),
  F('roll_bins', 'roll_bins', 'maps', 8.32, 3.4, 0.6, 3, 1.9, '+x'),
  F('plant_maps', 'plant', 'maps', 15.55, 11.55, 0.5, 0.5, 1.5, '-z'),
  F('stool_maps', 'stool', 'maps', 10.4, 7.2, 0.4, 0.4, 0.6, '+x'),
  // המרתף
  F('pier_a1', 'pier', 'basement', 8, 16.9, 0.8, 1, 3.2, '+z'), F('pier_a2', 'pier', 'basement', 8, 23.5, 0.8, 1, 3.2, '+z'),
  F('pier_b1', 'pier', 'basement', 0, 12.9, 0.8, 1, 3.2, '+z'), F('pier_b2', 'pier', 'basement', 0, 17.2, 0.8, 0.8, 3.2, '+z'), F('pier_b3', 'pier', 'basement', 0, 23.5, 0.8, 1, 3.2, '+z'),
  F('safe', 'safe', 'basement', -7.4, 19.4, 1, 1, 1.45, '+x'),
  F('press', 'printing_press', 'basement', 3.8, 14.1, 1.8, 1.5, 2.1, '+z'),
  F('type_case', 'type_case', 'basement', 6.5, 12.85, 1.7, 0.7, 1.2, '+z'),
  F('ink_barrels', 'barrels', 'basement', 1.4, 13, 1, 0.9, 0.9, '+z'),
  F('bindery', 'workbench', 'basement', 5, 20.9, 2.4, 0.9, 0.92, '-z'),
  F('old_shelf_n', 'old_shelf', 'basement', -4, 12.75, 5, 0.6, 2.2, '+z'),
  F('old_shelf_s', 'old_shelf', 'basement', -3.6, 23.65, 5, 0.6, 2.2, '-z'),
  F('boiler', 'boiler', 'basement', -7.25, 14.4, 1.2, 1.3, 2.2, '+x'),
  F('crates_1', 'crates', 'basement', 10.6, 23.25, 2.8, 1.2, 1.9, '-z'),
  F('crates_2', 'crates', 'basement', 13.8, 23.4, 1.6, 1, 1.2, '-z'),
  F('crates_3', 'crates', 'basement', 15.45, 20.6, 0.9, 2, 1.5, '-x'),
  F('crates_4', 'crates', 'basement', -7.3, 22.2, 1.1, 1.6, 1.3, '+x'),
  F('crates_5', 'crates', 'basement', 11, 16.95, 1.8, 0.9, 1.3, '+z'),

  // ---------- דברים קטנים: על שולחנות, על קירות ומהתקרה ----------
  deco('guest_book', 'guest_book', 'hall', 4.62, 1.05, 3.3, 0.36, 0.5, 0.05, '-x', { on: 'desk_archivist' }),
  deco('desk_bell', 'desk_bell', 'hall', 4.5, 1.05, 4.2, 0.12, 0.12, 0.09, '-x', { on: 'desk_archivist' }),
  deco('desk_lamp', 'green_lamp', 'hall', 4.85, 1.05, 5.3, 0.3, 0.42, 0.45, '-x', { on: 'desk_archivist' }),
  deco('desk_ledger', 'open_book', 'hall', 4.85, 1.05, 4.25, 0.36, 0.5, 0.05, '+x', { on: 'desk_archivist' }),
  deco('sign_hours', 'sign', 'hall', 4.24, 0.62, 4.2, 0.02, 0.9, 0.5, '-x', { art: 'hours' }),
  deco('lamp_1', 'green_lamp', 'hall', -5.2, 0.78, 4.75, 0.6, 0.25, 0.45, '-z', { on: 'table_1' }),
  deco('lamp_2', 'green_lamp', 'hall', -9.1, 0.78, 4.6, 0.6, 0.25, 0.45, '-z', { on: 'table_2' }),
  deco('lamp_3', 'green_lamp', 'hall', -13, 0.78, 4.6, 0.6, 0.25, 0.45, '-z', { on: 'table_3' }),
  deco('archive_book', 'open_book', 'hall', -5.95, 0.78, 4.25, 0.5, 0.38, 0.05, '-z', { on: 'table_1' }),
  deco('quiet_sign', 'sign', 'hall', -11.05, 1.9, 9.47, 1.1, 0.02, 0.4, '-z', { art: 'quiet' }),
  deco('clock', 'wall_clock', 'hall', 0, 3.7, 9.97, 1.2, 0.05, 1.2, '-z', { art: 'clock' }),
  deco('sign_catalog', 'sign', 'hall', 4.9, 1.95, 9.98, 1.8, 0.02, 0.45, '-z', { art: 'catalog' }),
  deco('sign_maps', 'sign', 'hall', 7.58, 2.75, 8.4, 0.02, 1.4, 0.42, '-x', { art: 'maps' }),
  deco('sign_front', 'sign', 'hall', 0, 3.6, 0.52, 3, 0.02, 0.7, '+z', { art: 'front' }),
  deco('sign_basement', 'sign', 'stacks', 7.58, 2.75, 14.2, 0.02, 1.4, 0.42, '-x', { art: 'basement' }),
  deco('sign_returns', 'sign', 'stacks', -13.9, 1.75, 10.42, 1.1, 0.02, 0.4, '+z', { art: 'returns' }),
  deco('ships_card', 'card', 'stacks', FACES.ships.x - 0.1, SLOT_Y, slotZ.ships, 0.02, 0.24, 0.15, '+x', { art: 'shipsCard' }),
  deco('city_map', 'wall_map', 'maps', 15.97, 0.5, 6.6, 0.04, 3.1, 3.1, '-x', { art: 'cityMap' }),
  deco('bay_map', 'wall_map', 'maps', 12.2, 0.85, 11.97, 3.2, 0.04, 2.4, '-z', { art: 'bayMap' }),
  deco('maps_card', 'card', 'maps', 11.55, 0.95, 6.0, 0.24, 0.02, 0.15, '-z', { on: 'light_table', art: 'mapsCard' }),
  deco('magnifier', 'magnifier', 'maps', 13.3, 0.95, 6.1, 0.12, 0.24, 0.02, '-z', { on: 'light_table' }),
  deco('stair_lamp', 'bulb', 'stairs', 11.6, 2.6, 12.55, 0.2, 0.2, 0.3, '+z'),
  deco('handrail', 'handrail', 'stairs', 11.8, 0, 15.9, 5, 0.06, 0.95, '-z', { slope: true }),
  deco('safe_note', 'note', 'basement', -7.97, 1.62, 20.35, 0.02, 0.42, 0.52, '+x', { art: 'safeNote' }),
  deco('safe_lamp', 'bulb', 'basement', -6.9, 2.75, 19.4, 0.2, 0.2, 0.35, '+x'),
  deco('pipes', 'pipes', 'basement', 2, 2.75, 12.6, 19, 0.3, 0.3, '+z'),
  deco('poster_line', 'drying_line', 'basement', 3.6, 1.9, 16.1, 3.2, 0.02, 0.45, '+z', { art: 'poster' }),
];

// ---------- עוגנים ----------
// x,z = איפה עומדים; face = לאן פונים; look = על מה מסתכלים (y מעל רצפת החדר); alias — שם נוסף לאותו מקום
const A = (room, x, z, face, look, more = {}) => ({ room, x, z, y: ROOMS[room].y, face, look, ...more });
export const ANCHORS = {
  entry: A('hall', 0, 1.6, '+z', [0, 2, 16]),
  archive_desk: A('hall', 3.65, 3.3, '+x', [4.62, 1.08, 3.3]),
  clerk: A('hall', 3.65, 4.4, '+x', [5.85, 1.5, 4.2]),
  catalog: A('hall', 4.9, 8.6, '+z', [4.9, 1, 9.4]),
  reading_desk: A('hall', -4.75, 3.35, '+z', [-4.75, 0.8, 4.2]),   // כאן מניחים את היומן
  reading_stand: A('hall', -5.75, 3.35, '+z', [-5.75, 0.85, 4.3]), // מול ספר הארכיון הפתוח והמנורה (משימה 25)
  deed_drawer: A('hall', -3.4, 1.75, '-z', [-3.4, 0.95, 1.05]),
  returns: A('stacks', -13.9, 11.75, '-z', [-13.9, 0.9, 10.85]),
  ladder: A('stacks', -0.2, 14.6, '+x', [1.25, 2.2, 14.6]),
  map_table: A('maps', 12, 5.2, '+z', [12.2, 0.95, 6.4]),
  city_map: A('maps', 15.05, 8.4, '+x', [15.97, 2, 6.9]),
  bay_map: A('maps', 13.3, 10.8, '+z', [12.2, 2, 11.97]),
  basement_safe: A('basement', -6.1, 19.4, '-x', [-6.9, 0.85, 19.4]),
  press: A('basement', 3.8, 15.5, '-z', [3.8, 1, 14.1]),
  bindery: A('basement', 5, 19.8, '+z', [5, 1, 20.9]),
};
for (const t of TOPIC_IDS) {
  const f = FACES[t], s = f.face === '+x' ? 1 : -1;
  ANCHORS['shelf_' + t] = A('stacks', +(f.x + s * 0.85).toFixed(3), f.slotZ, f.face === '+x' ? '-x' : '+x', [f.x, SLOT_Y + 0.17, f.slotZ], { topic: t });
  // slot_<נושא> — המקום המדויק שממנו נשלף הספר: מרכז השדרה שלו, על פני המדף
  ANCHORS['slot_' + t] = { room: 'stacks', slot: true, topic: t, x: f.x, z: f.slotZ, y: SLOT_Y, face: f.face, w: 0.06, h: 0.32, d: 0.24 };
}
ANCHORS.read_table = { ...ANCHORS.reading_desk, alias: 'reading_desk' };
ANCHORS.visitors_book = { ...ANCHORS.archive_desk, alias: 'archive_desk' };

// ---------- פעולות ----------
export const ACTIONS = [
  { id: 'visitors_book', anchor: 'archive_desk', label: 'פתח את ספר המבקרים', kind: 'find' },
  { id: 'talk_clerk', anchor: 'clerk', label: 'שאל את הארכיונאי', kind: 'talk', who: 'clerk' },
  { id: 'catalog', anchor: 'catalog', label: 'חפש בקטלוג', kind: 'catalog' },
  ...TOPIC_IDS.map((t) => ({ id: 'shelf_' + t, anchor: 'shelf_' + t, label: 'מדף ' + TOPICS[t].name, kind: 'shelf', topic: t })),
  { id: 'read', anchor: 'reading_desk', label: 'הנח על השולחן וקרא', kind: 'desk' },
  { id: 'archive_book', anchor: 'reading_stand', label: 'עמוד מול הספר הפתוח', kind: 'desk' },
  { id: 'deed_drawer', anchor: 'deed_drawer', label: 'נסה את המגירה', kind: 'drawer' },
  { id: 'ladder', anchor: 'ladder', label: 'הסולם', kind: 'ladder' },
  { id: 'map_table', anchor: 'map_table', label: 'שולחן האור', kind: 'slides' },
  { id: 'city_map', anchor: 'city_map', label: 'מפת העיר', kind: 'view' },
  { id: 'bay_map', anchor: 'bay_map', label: 'מפת המפרץ', kind: 'view' },
  { id: 'safe', anchor: 'basement_safe', label: 'סובב את החוגה', kind: 'safe' },
  { id: 'press', anchor: 'press', label: 'הפעל את המכבש', kind: 'press' },
];

// ---------- אנשים ----------
// at — איפה עומד או יושב; doing — מה הוא עושה (התנועה ב-archive_logic: peoplePose); hours — מתי הוא כאן [משעה, עד שעה]
// notDuring — לא נמצא בזמן המשימות האלה (במשימה 25 נכנסים בלילה עם המפתח של ריבי, והבניין ריק)
export const PEOPLE = [
  { id: 'clerk', look: 'elder', name: 'הארכיונאי', at: { room: 'hall', x: 5.85, z: 4.2, face: '-x' }, pose: 'stand', doing: 'רושם בפנקס ומרים עיניים לשעון', hours: [8, 18] },
  { id: 'researcher', look: 'elder', name: 'חוקר תולדות העיר', at: { room: 'hall', x: -8.4, z: 5.65, face: '-z', seat: 'chair_2b' }, pose: 'sit', doing: 'הופך דפים ליד המנורה ורושם', hours: [8, 18] },
  { id: 'returner', look: 'youth', name: 'בחור מהארכיון', at: { room: 'stacks', x: -13.9, z: 11.6, face: '-z' }, pose: 'walk', doing: 'מחזיר תיבות מהעגלה אל המדפים', hours: [8, 18] },
  { id: 'avrech', look: 'avrech', name: 'אברך', at: { room: 'maps', x: 11.4, z: 11.1, face: '+z' }, pose: 'stand', doing: 'עוקב עם האצבע אחרי דרך במפת המפרץ', hours: [9, 18] },
  { id: 'binder', look: 'worker', name: 'הכורך', at: { room: 'basement', x: 5, z: 21.8, face: '-z' }, pose: 'stand', doing: 'תופר גב של ספר ומהדק', hours: [8, 18] },
  { id: 'guard', look: 'elder', name: 'שומר הלילה', at: { room: 'hall', x: 5.85, z: 4.2, face: '-x' }, pose: 'stand', doing: 'קורא לאור המנורה', hours: [18, 8], notDuring: ['m25'] },
];
// הסיבוב של הבחור שמחזיר תיבות: מהעגלה, אל המדפים, ובחזרה. wait — שניות של עבודה במקום
export const RETURN_ROUTE = [
  { x: -13.9, z: 11.6, wait: 3, act: 'pick', face: '-z' },
  { x: -10.2, z: 11.6 },
  { x: -10.2, z: 15.2, wait: 3, act: 'put', face: '-x' },
  { x: -10.2, z: 20.8, wait: 3, act: 'put', face: '+x' },
  { x: -10.2, z: 23.2 },
  { x: -13.9, z: 23.2 },
  { x: -13.9, z: 19.8, wait: 3, act: 'put', face: '+x' },
];

// ---------- אורות ----------
// אפויים / חומר פולט אור, לא מנורות חיות. lights.row[i] נשלט מהלוגיקה (setRowLight).
export const LIGHTS = {
  rows: ROWS.map((r) => ({ row: r.id, x: r.x + 1.7 * (r.id === 5 ? 0.75 : 1), y: 4.75, z0: 12.8, z1: 22.2 })),
  autoOrder: [5, 0, 4, 2, 3, 1],   // סדר הכיבוי במשימה 11; האחרונה (1, "מתכונים") נשארת דולקת
  autoEvery: 45,
  pools: [ // כתמי אור אפויים על הרצפה והשולחנות
    { room: 'hall', x: -5.2, z: 4.6, r: 1.9, c: '#ffd89a' }, { room: 'hall', x: -9.1, z: 4.6, r: 1.9, c: '#ffd89a' }, { room: 'hall', x: -13, z: 4.6, r: 1.9, c: '#ffd89a' },
    { room: 'hall', x: 4.7, z: 4.4, r: 2.2, c: '#ffe2b0' }, { room: 'hall', x: 0, z: 3, r: 3, c: '#fff1d6' },
    { room: 'maps', x: 12.4, z: 6.6, r: 2.6, c: '#eaf4ff' }, { room: 'basement', x: -6.6, z: 19.4, r: 2, c: '#ffcf8a' },
    { room: 'basement', x: 4.6, z: 18.5, r: 2.6, c: '#ffcf8a' }, { room: 'stairs', x: 11.6, z: 13.6, r: 2, c: '#ffcf8a' },
  ],
};
// נקודות מבט לצילום ולמצלמת הפתיחה
export const VIEWS = {
  opening: { eye: [0, 1.75, 1.2], look: [0, 1.9, 16] },
  aisle: { eye: [0, 1.75, 11], look: [0.4, 2, 22] },
  maps: { eye: [9, 1.75, 9.6], look: [14, 1.2, 5.5] },
  cellar: { eye: [12.5, BASEMENT_Y + 1.7, 19.2], look: [-7, BASEMENT_Y + 1, 19.4] },
};
export const HOURS = { open: 8, close: 18 };
export const FLAGS = { legend: 'legend_heard', logbook: 'logbook_found', clues: 'clues_decoded', deed: 'deed_verified', done: 'story_complete' };

// פלטה אחת לבונה ולציורים
export const PALETTE = {
  oak: '#7a4e2b', oakDark: '#4b2f1b', oakLight: '#a9743f', wall: '#e6dcc4', wallLow: '#5d6b56', floor: '#8a6238', brass: '#c79a3e',
  lampGreen: '#2f7d57', stone: '#9b8f7d', stoneDark: '#5f574c', iron: '#3b3f44', paper: '#efe3c4', ink: '#3b2616', red: '#9c2f22', boxes: ['#8c7355', '#6f7f6a', '#7d6a80', '#94603f', '#5f7484', '#a08a55'],
};
export * from './archive_text.js';
