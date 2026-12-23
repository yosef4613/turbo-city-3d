// היכל התערוכות מבפנים (מכונה 63) — התוכנית כנתונים. בלי three ובלי ערכת החדרים (המבנה מתאים ל-civic_build.js).
// צירים: 0 באמצע החזית, x לאורך החזית, z פנימה, y למעלה, מטרים. כשנכנסים ומביטים אל +z, ‏+x בצד שמאל.
// ry — כמו rotation.y: ‏0 פונה פנימה (+z), ‏π אל הרחוב, ‏π/2 אל +x. w לאורך x המקומי, d לאורך z המקומי. face — '+x' '-x' '+z' '-z'.
// הטקסטים ב-expo_text.js, הלוגיקה ב-expo_logic.js, הציורים ב-expo_art.js, הרכבים ב-expo_cars.js.
import { THEMES, BOOTHS } from './expo_text.js';
export * from './expo_text.js';

const P = Math.PI, H = P / 2;
export const PLACE = { id: 'expo', poi: 'stadium', name: 'היכל התערוכות', inside: [-42, 0.5, 42, 58], h: 14 };
export const FACE = { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] };
export const PAL = {
  wall: '#e8ecef', wallLow: '#3d5266', floor: '#cfd5da', floorAisle: '#8d2f36', roof: '#aeb8c0', truss: '#f2b92c', steel: '#c3cad0',
  night: '#0b1e2d', sky: '#62c8f4', gold: '#ffe6a6', cream: '#f5f1e8', pad: '#f4f4f1', padRim: '#62c8f4', ink: '#17222c', red: '#c8312b', cafe: '#d99a4e', oak: '#b98a58',
};

/* חדר אחד פתוח. האזורים — רק לשמות, לאור ולמפה */
export const ROOMS = [{ id: 'hall', name: 'אולם התצוגה', x0: -42, x1: 42, z0: 0.5, z1: 58, y: 0, h: 14 }];
export const ZONES = [
  { id: 'foyer', x0: -14, x1: 14, z0: 0.5, z1: 9 },
  { id: 'stage', x0: -8, x1: 8, z0: 25, z1: 42 },
  { id: 'cars', x0: -23, x1: 23, z0: 9, z1: 46 },
  { id: 'tech', x0: 26, x1: 41, z0: 10, z1: 45 },
  { id: 'booths', x0: -41.6, x1: -35, z0: 9, z1: 48 },
  { id: 'cafe', x0: -20, x1: 22, z0: 47, z1: 58 },
];
export const OPENINGS = [
  { id: 'entry', kind: 'double', n: 'z', at: [0, 0.5], c: 0, w: 4, y1: 3.4, a: 'out', b: 'hall' },
  // חלונות גבוהים: אור יום משני הצדדים ומעל הכניסה
  { id: 'win_front_l', kind: 'window', n: 'z', at: [0, 0.5], c: 18, w: 24, y0: 4.5, y1: 9.5, a: 'out', b: 'hall' },
  { id: 'win_front_r', kind: 'window', n: 'z', at: [0, 0.5], c: -18, w: 24, y0: 4.5, y1: 9.5, a: 'out', b: 'hall' },
];

/* ---------- משטחי התצוגה: שני טורים משני צדי השדרה, והחרטומים אל השדרה ואל הכניסה ---------- */
export const PAD = { w: 4.6, d: 10.6, h: 0.18 };
const COL_X = 16, ZS = [14, 23.6, 33.2, 42.8], TURN = 1.92;
// car_1..car_4 — הטור הימני של הנכנס (‎-x), car_5..car_8 — השמאלי
export const SLOTS = [-1, 1].flatMap((s, col) => ZS.map((z, i) => ({
  i: col * 4 + i, id: 'car_' + (col * 4 + i + 1), x: s * COL_X, z, ry: -s * TURN, side: s,
  post: { x: s * 9.6, z: z - 2.4 }, stand: { x: s * 8.7, z: z + 0.2 },
})));
export const STAGE = { x: 0, z: 33, r: 6, h: 0.6, spin: 0.28 };
export const SCREEN = { x: 0, z: 40.9, w: 11, h: 4.6, y: 4.2 };
/** התערוכה של היום: נושא → רכב הדגל ושמונה הרכבים במקומם */
export const showOf = (theme) => { const T = THEMES[theme]; return { theme: T, flag: T.cars[0], cars: SLOTS.map((s, i) => ({ ...T.cars[i + 1], slot: s })) }; };

/* ---------- רהיטים. y — גובה הבסיס. solid:false — לא חוסם (על קיר, על רהיט, תלוי, שטוח) ---------- */
const F = (id, kind, x, z, w, d, h, ry = 0, o = {}) => ({ id, kind, room: 'hall', x, z, w, d, h, ry, y: 0, solid: true, ...o });
const deco = (id, kind, x, y, z, w, d, h, ry = 0, o = {}) => F(id, kind, x, z, w, d, h, ry, { y, solid: false, ...o });

export const BOOTH_Z = [12.6, 19, 25.4, 31.8, 38.2, 44.6];
/** איי ישיבה בין הרכבים לדוכנים: עציץ גדול וארבעה ספסלים סביבו */
export const ISLANDS = [15.8, 28.6, 41.4];
const CAFE_TABLES = [[-12, 50.4], [-7, 52.6], [7, 52.6], [12, 50.4], [-17, 53.4], [-2.6, 49]];

export const FURNITURE = [
  // ---------- המבואה ----------
  F('ticket_counter', 'ticket_desk', 9.5, 4.4, 3.4, 0.9, 1.1, P, { art: 'tickets' }),
  deco('ticket_sign', 'sign', 9.5, 2.6, 4.4, 3, 0.08, 0.7, P, { art: 'tickets' }),
  F('map_board', 'map_stand', -8.2, 4.8, 2.6, 0.35, 2.3, P, { art: 'hallMap' }),
  F('gate_1', 'turnstile', -4.6, 8, 0.35, 1.2, 1.05), F('gate_2', 'turnstile', -2.2, 8, 0.35, 1.2, 1.05),
  F('gate_3', 'turnstile', 2.2, 8, 0.35, 1.2, 1.05), F('gate_4', 'turnstile', 4.6, 8, 0.35, 1.2, 1.05),
  F('bench_foyer_l', 'bench', 13.4, 1.2, 2.4, 0.6, 0.48, 0), F('bench_foyer_r', 'bench', -13.4, 1.2, 2.4, 0.6, 0.48, 0),
  F('plant_l', 'plant', 3.6, 1.3, 0.7, 0.7, 1.6, 0), F('plant_r', 'plant', -3.6, 1.3, 0.7, 0.7, 1.6, 0),
  deco('aisle_carpet', 'carpet', 0, 0, 17.6, 4.4, 16, 0.015),
  deco('theme_banner', 'hanging_sign', 0, 7.4, 16, 12, 0.12, 2.6, P, { art: 'themeSign' }),
  // ---------- הבמה, המסך והמציג ----------
  F('stage', 'turntable', STAGE.x, STAGE.z, STAGE.r * 2, STAGE.r * 2, STAGE.h, 0, { round: true }),
  F('screen_post_l', 'truss_post', 6.1, 40.9, 0.4, 0.4, 9), F('screen_post_r', 'truss_post', -6.1, 40.9, 0.4, 0.4, 9),
  deco('stage_screen', 'screen', SCREEN.x, SCREEN.y, SCREEN.z, SCREEN.w, 0.2, SCREEN.h, P, { art: 'stageScreen' }),
  F('lectern', 'lectern', -4.9, 26.2, 0.8, 0.6, 1.15, P),
  // ---------- תערוכת הרכבים ----------
  ...SLOTS.map((s) => F('pad_' + (s.i + 1), 'car_pad', s.x, s.z, PAD.w, PAD.d, PAD.h, s.ry, { slot: s.i })),
  ...SLOTS.map((s) => F('post_' + (s.i + 1), 'spec_post', s.post.x, s.post.z, 0.9, 0.16, 1.5, -s.side * H, { art: 'specPost', slot: s.i })),
  // ---------- מנועים וטכנולוגיה (+x) ----------
  F('engine', 'engine_cut', 32, 15, 5, 1.6, 2.3, -H),
  F('chassis', 'chassis', 33, 24.6, 3, 5.6, 1.2, -H * 0.55),
  F('gearbox', 'gearbox_stand', 32, 33.4, 3, 1.6, 1.8, -H),
  F('suspension', 'susp_rig', 32, 41, 2.4, 1.4, 2.1, -H),
  ...[['engine', 10], ['chassis', 24.6], ['gearbox', 33.4], ['suspension', 41]].map(([k, z]) => deco('tech_sign_' + k, 'sign', 41.85, 2.6, z, 4, 0.08, 1.8, -H, { art: 'techBoard', tech: k })),
  F('tool_cart', 'tool_cart', 37.6, 27.4, 1.2, 0.6, 1, -H),
  F('rail_tech_1', 'post_rope', 28.6, 19.6, 0.2, 0.2, 1), F('rail_tech_2', 'post_rope', 28.6, 29.2, 0.2, 0.2, 1),
  // ---------- דוכני היצרנים (‎-x, לאורך הקיר) ----------
  ...BOOTHS.flatMap((b, i) => { const z = BOOTH_Z[i], n = i + 1; return [
    F('booth_back_' + n, 'booth_back', -41.45, z, 5.6, 0.3, 3.4, H, { booth: i }),
    F('booth_counter_' + n, 'booth_counter', -37.6, z + 0.5, 2.6, 0.8, 1.05, H, { booth: i }),
    deco('booth_sign_' + n, 'sign', -41.22, 2.05, z, 4.6, 0.13, 1.25, H, { art: 'boothSign', booth: i }),
    deco('leaflets_' + n, 'leaflet_stack', -37.6, 1.05, z - 0.3, 0.34, 0.4, 0.1, H, { booth: i, on: 'booth_counter_' + n }),
    deco('booth_lamp_' + n, 'lamp', -38.4, 3.5, z, 1.6, 0.3, 0.2, H, { booth: i }),
  ]; }),
  ...ISLANDS.flatMap((z, i) => [F('isle_plant_' + i, 'plant', -29.4, z, 0.9, 0.9, 2.2, 0), ...[[0, -1.7, 0], [0, 1.7, P], [-1.7, 0, H], [1.7, 0, -H]].map(([dx, dz, ry], k) => F('isle_bench_' + i + k, 'bench', -29.4 + dx, z + dz, 2.2, 0.6, 0.48, ry))]),
  // ---------- קפה טורבו ופינת הילדים ----------
  F('cafe_counter', 'cafe_counter', 0, 55.6, 8, 1, 1.1, P),
  F('cafe_fridge', 'fridge', 5.2, 57.3, 1.4, 0.7, 2.1, P), F('cafe_machine', 'coffee_shelf', -2.4, 57.4, 2.6, 0.6, 1.1, P),
  deco('cafe_sign', 'sign', 0, 3.4, 57.9, 8, 0.08, 1.4, P, { art: 'cafeSign' }),
  deco('cafe_board', 'sign', 2.2, 1.5, 57.9, 3.4, 0.08, 1.6, P, { art: 'cafeMenu' }),
  ...CAFE_TABLES.flatMap(([x, z], i) => [
    F('table_' + (i + 1), 'cafe_table', x, z, 1.1, 1.1, 0.78),
    F('chair_' + (i + 1) + 'a', 'chair', x - 1.05, z, 0.5, 0.5, 0.95, H), F('chair_' + (i + 1) + 'b', 'chair', x + 1.05, z, 0.5, 0.5, 0.95, -H),
  ]),
  F('kids_table', 'kids_table', 18.5, 52.4, 3, 1.6, 0.6, P),
  F('kids_shelf', 'model_shelf', 24, 57.2, 3.4, 0.6, 1.4, P),
  deco('kids_mat', 'carpet', 18.5, 0, 52.4, 6, 5, 0.015),
  deco('kids_models', 'model_cars', 18.5, 0.6, 52.4, 2.4, 1.1, 0.2, P, { on: 'kids_table' }),
  // ---------- גג: קורות גלויות, ודגלי היצרנים ---------- (לאורך כל הרוחב)
  ...[8, 18, 28, 38, 48].map((z, i) => deco('truss_' + (i + 1), 'roof_truss', 0, 11.2, z, 83.6, 0.5, 1.4)),
  ...BOOTHS.map((b, i) => deco('flag_' + (i + 1), 'flag', -27 + i * 10.8, 8.4, 48, 1.4, 0.06, 2.6, P, { booth: i })),
];

/* ---------- עוגנים: איפה עומדים, לאן פונים, ועל מה מסתכלים ---------- */
const A = (x, z, face, look, o = {}) => ({ room: 'hall', x, z, y: 0, face, look, ...o });
export const ANCHORS = {
  entry: A(0, 2.2, '+z', [0, 1.6, 33]),
  expo_door: A(0, 1.6, '-z', [0, 1.6, 0]),
  ticket_desk: A(9.5, 2.9, '+z', [9.5, 1.3, 4.4]),
  hall_map: A(-8.2, 3.3, '+z', [-8.2, 1.5, 4.8]),
  stage: A(0, 25.4, '+z', [0, 1.6, 33]),
  host: A(-4.9, 24.6, '+z', [-4.9, 1.5, 27.2]),
  engine_cut: A(29.4, 15, '+x', [32, 1.5, 15]),
  chassis: A(28.8, 24.6, '+x', [33, 0.8, 24.6]),
  gearbox: A(29.6, 33.4, '+x', [32, 1.3, 33.4]),
  suspension: A(29.6, 41, '+x', [32, 1.2, 41]),
  cafe: A(0, 54.1, '+z', [0, 1.3, 55.6]),
  cafe_seat: A(-7, 51.2, '+z', [-7, 0.8, 52.6]),
  kids: A(18.5, 50.4, '+z', [18.5, 0.6, 52.4]),
};
for (const s of SLOTS) ANCHORS[s.id] = A(s.stand.x, s.stand.z, s.side > 0 ? '+x' : '-x', [s.x, 0.9, s.z], { slot: s.i });
BOOTHS.forEach((b, i) => { ANCHORS['booth_' + (i + 1)] = A(-36.4, BOOTH_Z[i] + 0.2, '-x', [-39, 1.4, BOOTH_Z[i] + 0.2], { booth: i }); });

/* ---------- פעולות ---------- */
export const ACTIONS = [
  { id: 'ticket', anchor: 'ticket_desk', label: 'קח כרטיס כניסה', kind: 'ticket' },
  { id: 'hall_map', anchor: 'hall_map', label: 'מפת ההיכל', kind: 'view' },
  { id: 'stage', anchor: 'stage', label: 'בחר מי עולה לבמה', kind: 'stage' },
  { id: 'host', anchor: 'host', label: 'שמע את המציג', kind: 'talk', who: 'host' },
  ...SLOTS.map((s) => ({ id: s.id, anchor: s.id, label: 'בחן את הרכב מקרוב', kind: 'inspect', slot: s.i })),
  { id: 'engine_cut', anchor: 'engine_cut', label: 'הפעל את המנוע / שנה קצב', kind: 'engine' },
  { id: 'gearbox', anchor: 'gearbox', label: 'החלף הילוך', kind: 'gearbox' },
  { id: 'suspension', anchor: 'suspension', label: 'החלף בולם', kind: 'suspension' },
  { id: 'chassis', anchor: 'chassis', label: 'סובב את ההגה', kind: 'chassis' },
  ...BOOTHS.map((b, i) => ({ id: 'booth_' + (i + 1), anchor: 'booth_' + (i + 1), label: 'עלון של ' + b.name, kind: 'leaflet', booth: i })),
  { id: 'cafe', anchor: 'cafe', label: 'להזמין בקפה טורבו', kind: 'cafe' },
  { id: 'cafe_sit', anchor: 'cafe_seat', label: 'שב לשולחן', kind: 'sit' },
];

/* ---------- אנשים (גברים, בחורים וילדים בלבד). extra — לא ב-low ---------- */
const who = (id, look, name, at, doing, o = {}) => ({ id, look, name, at: { room: 'hall', ...at }, pose: 'stand', doing, ...o });
export const PEOPLE = [
  who('host', 'clerk', 'המציג', { x: -4.9, z: 27, face: '-z' }, 'מציג את הרכב שעל הבמה ומצביע עליו'),
  who('ticket', 'clerk', 'מוכר הכרטיסים', { x: 9.5, z: 5.5, face: '-z' }, 'מדפיס כרטיסים ומברך את הנכנסים'),
  ...BOOTHS.map((b, i) => who('seller_' + (i + 1), 'seller', b.seller, { x: -39.4, z: BOOTH_Z[i] + 0.5, face: '+x' }, 'מסדר עלונים ומסביר לעוברים', { booth: i, extra: i % 2 !== 0 })),
  who('mechanic', 'worker', 'המכונאי', { x: 36, z: 22.4, face: '-x' }, 'מהדק ברגים בשלדה ובודק את ההיגוי'),
  who('photographer', 'visitor', 'הצלם', { x: 7.6, z: 22.4, face: '-x' }, 'מצלם את הרכבים מזוויות שונות', { extra: true }),
  who('father', 'visitor', 'אבא עם ילד', { x: 28.8, z: 17.6, face: '+x' }, 'מסביר לבנו איך עובדת הבוכנה'),
  who('kid', 'boy', 'ילד', { x: 28.8, z: 16.7, face: '+x' }, 'סופר בוכנות בקול'),
];

/* נקודות מבט לצילום ולבדיקת קווי הראייה */
export const VIEWS = {
  opening: { eye: [0, 1.75, 1.2], look: [0, 2.6, 33] },
  cars: { eye: [3, 1.75, 11], look: [-16, 0.9, 26] },
  tech: { eye: [25, 1.75, 13], look: [33, 1.2, 28] },
  booths: { eye: [-31, 1.75, 10], look: [-40, 1.6, 28] },
  cafe: { eye: [10, 1.75, 46], look: [-2, 1.3, 56] },
};
