// העירייה (poi: city_hall) מבפנים (מכונה 63) — התוכנית כנתונים. בלי three ובלי ערכת החדרים.
// צירים: 0 במרכז החזית, x לאורך החזית, z פנימה, y למעלה, במטרים. כשנכנסים ומביטים אל +z, ‏+x בצד שמאל.
// ry — כמו rotation.y: ‏0 פונה פנימה (+z), ‏π אל הרחוב, ‏π/2 אל +x. w לאורך x המקומי, d לאורך z המקומי.
// y של חפץ, ושל פתח — מעל רצפת החדר. שתי קומות: הקרקע 0, העליונה 4.2.
// הטקסטים — cityhall_text.js. המצבים, ההליכה ודגם העיר — cityhall_logic.js. הציורים — cityhall_art.js.
import { SERVICES, HISTORY, MEMBERS } from './cityhall_text.js';

const P = Math.PI, H = Math.PI / 2;
export const UP = 4.2;
export const PLACE = { id: 'cityhall', poi: 'city_hall', name: 'העירייה', lot: [60, 39.9], floorH: UP, inside: [-29, 0.5, 29, 39] };

export const PAL = {
  marble: '#e8e0cf', marbleDark: '#8d7f6a', stone: '#e6d3b3', white: '#f4f1ea', gold: '#c9a24a', brass: '#c79a3e', wine: '#5a0d18', wineDark: '#3a060e',
  green: '#2f5d3a', wood: '#6e4a2c', woodDark: '#43281a', woodLight: '#b98a58', ink: '#2b1a0c', paper: '#f1e7cc', red: '#a3281c', blue: '#1f4a6e',
  water: '#4f8fb3', sand: '#e5cf96', land: '#d9cfae', park: '#8fae66', road: '#5d5348',
};

export const ROOMS = [
  { id: 'hall', name: 'אולם הכניסה', x0: -12, x1: 12, z0: 0.5, z1: 22, y: 0, h: 9.6, wall: PAL.white, wains: PAL.stone, floor: { kind: 'marble', color: PAL.marble }, ceil: '#f8f5ee' },
  { id: 'services', name: 'דלפקי השירות', x0: 12.4, x1: 29, z0: 0.5, z1: 16, y: 0, h: 4.2, wall: '#ece4d2', wains: PAL.woodLight, floor: { kind: 'terrazzo', color: '#d6cdb8' }, ceil: '#f6f2e8' },
  { id: 'model', name: 'דגם העיר', x0: -29, x1: -12.4, z0: 0.5, z1: 16, y: 0, h: 4.2, wall: '#dfe4df', wains: '#5d7266', floor: { kind: 'wood', color: '#a87c4f' }, ceil: '#f4f4ee' },
  { id: 'gallery', name: 'היציע', x0: -12, x1: 12, z0: 17, z1: 22, y: UP, h: 5.4, wall: PAL.white, wains: PAL.stone, floor: { kind: 'marble', color: '#ded3bd' }, ceil: '#f8f5ee', open: true },
  { id: 'council', name: 'אולם המועצה', x0: -14, x1: 14, z0: 22.4, z1: 39, y: UP, h: 6, wall: '#efe6d3', wains: PAL.wood, floor: { kind: 'carpet', color: '#6b1a26' }, ceil: '#f5efe2' },
  { id: 'office', name: 'לשכת ראש העיר', x0: 14.4, x1: 29, z0: 22.4, z1: 39, y: UP, h: 4, wall: '#e9dcc3', wains: PAL.woodDark, floor: { kind: 'wood', color: '#8d6540' }, ceil: '#f3ecdd' },
  { id: 'secretariat', name: 'המזכירות', x0: -29, x1: -14.4, z0: 22.4, z1: 39, y: UP, h: 4, wall: '#e3e6e2', wains: '#7d8b86', floor: { kind: 'carpet', color: '#5f6b70' }, ceil: '#eef0ec' },
];

/* פתחים בקירות. n — כיוון הניצב לקיר; at — קו הקיר [מ-, עד]; c — המרכז לאורך הקיר; w — הרוחב; y — רצפת הפתח */
export const OPENINGS = [
  { id: 'door_main', kind: 'door', n: 'z', at: [0, 0.5], c: 0, w: 2.6, y: 0, y1: 3.5, a: 'street', b: 'hall' },
  { id: 'arch_services', kind: 'open', n: 'x', at: [12, 12.4], c: 8, w: 3.4, y: 0, y1: 3.2, a: 'hall', b: 'services' },
  { id: 'arch_model', kind: 'open', n: 'x', at: [-12.4, -12], c: 8, w: 3.4, y: 0, y1: 3.2, a: 'model', b: 'hall' },
  { id: 'door_council', kind: 'door', n: 'z', at: [22, 22.4], c: 0, w: 2.6, y: UP, y1: 3.4, a: 'gallery', b: 'council' },
  { id: 'door_office', kind: 'door', n: 'x', at: [14, 14.4], c: 30, w: 1.4, y: UP, y1: 2.6, a: 'council', b: 'office' },
  { id: 'door_secretariat', kind: 'door', n: 'x', at: [-14.4, -14], c: 30, w: 1.4, y: UP, y1: 2.6, a: 'secretariat', b: 'council' },
];
// הדלת מהרחוב (walkdoor): הקו, הנורמל החוצה וחצי הרוחב, בקואורדינטות של הפנים
export const DOOR = { at: [0, 0.5], out: [0, -1], halfW: 1.3, y: 0 };

/* ---------- גרם המדרגות ---------- עולה מ-z0 (רצפה) אל z1 (היציע). rail — עובי המעקה משני הצדדים */
export const STAIR = { x0: -2.5, x1: 2.5, z0: 9, z1: 17, y0: 0, y1: UP, steps: 24, rise: UP / 24, tread: 8 / 24, rail: 0.2 };
/* מעקים (לציור). ההליכה לא עוברת אותם כי משני צדיהם אין רצפה רצופה */
export const RAILS = [
  { id: 'stair_l', x0: 2.5, x1: 2.7, z0: 9, z1: 17, y0: 0, y1: UP, h: 1.05, slope: true },
  { id: 'stair_r', x0: -2.7, x1: -2.5, z0: 9, z1: 17, y0: 0, y1: UP, h: 1.05, slope: true },
  { id: 'gallery_l', x0: 2.5, x1: 12, z0: 17, z1: 17.15, y0: UP, y1: UP, h: 1.05 },
  { id: 'gallery_r', x0: -12, x1: -2.5, z0: 17, z1: 17.15, y0: UP, y1: UP, h: 1.05 },
];

/* ---------- משטחי הליכה (לפיהם עובדת groundAt) ---------- */
const S = STAIR, sx = S.x1 + S.rail;
export const FLOORS = [
  { id: 'hall_front', x0: -12, x1: 12, z0: 0.5, z1: S.z0, y: 0 },
  { id: 'hall_l', x0: sx, x1: 12, z0: S.z0, z1: S.z1, y: 0 },
  { id: 'hall_r', x0: -12, x1: -sx, z0: S.z0, z1: S.z1, y: 0 },
  { id: 'hall_back', x0: -12, x1: 12, z0: S.z1, z1: 22, y: 0 },
  { id: 'stair', x0: S.x0, x1: S.x1, z0: S.z0, z1: S.z1, ramp: true },
  ...ROOMS.filter((r) => r.id !== 'hall').map((r) => ({ id: r.id, x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y: r.y })),
  ...OPENINGS.map((o) => (o.n === 'z'
    ? { id: o.id, x0: o.c - o.w / 2, x1: o.c + o.w / 2, z0: o.at[0], z1: o.at[1], y: o.y }
    : { id: o.id, x0: o.at[0], x1: o.at[1], z0: o.c - o.w / 2, z1: o.c + o.w / 2, y: o.y })),
];

/* ---------- רהיטים וחפצים ----------
   flat — מונח שטוח על הרצפה; on — מונח על רהיט; wall — תלוי על קיר; hang — תלוי מהתקרה. אלה לא חוסמים הליכה.
   art — [שם הציור ב-cityhall_art.js, מצב]. live — משתנה בזמן. show — 'unsaved' / 'saved' / 'deed' (ראה visible ב-logic) */
const F = (room, id, kind, x, z, w, d, h, ry = 0, o = {}) => ({ room, id, kind, x, z, w, d, h, ry, ...o });
const W = (room, id, kind, x, z, w, h, y, ry, o = {}) => F(room, id, kind, x, z, w, 0.06, h, ry, { wall: true, y, ...o });

const COLUMNS = [3, 7.6, 12.4, 19.4].flatMap((z, i) => [-1, 1].map((s) => F('hall', `col_${i}_${s > 0 ? 'l' : 'r'}`, 'column', s * 4.6, z, 0.8, 0.8, i === 3 ? UP - 0.3 : 9.6, 0)));
const COUNTER_X = [15.7, 19.1, 22.5, 25.9];
const MEMBER_DESKS = [...[-1, 1].flatMap((s) => [31, 33.4, 35.8].map((z, i) => ({ x: s * 6.5, z, ry: -s * H, n: (s < 0 ? 0 : 3) + i }))), { x: 0, z: 37.2, ry: P, n: 6 }];
const chairBehind = (m, k) => ({ x: +(m.x - Math.sin(m.ry) * k).toFixed(2), z: +(m.z - Math.cos(m.ry) * k).toFixed(2) });

export const ITEMS = [
  // ---------- אולם הכניסה ----------
  F('hall', 'emblem_floor', 'medallion', 0, 5.2, 5.2, 5.2, 0.02, 0, { flat: true, art: ['emblem', { round: true }] }),
  ...COLUMNS,
  F('hall', 'chandelier', 'chandelier', 0, 6.4, 2.8, 2.8, 2.2, 0, { hang: true, y: 6.2, live: 'chandelier' }),
  F('hall', 'info_desk', 'reception_desk', 8, 4.6, 2.8, 0.9, 1.1, -H, { color: PAL.wood, art: ['sign', { id: 'info' }] }),
  F('hall', 'info_bell', 'bell', 8, 3.8, 0.12, 0.12, 0.1, -H, { on: 'info_desk', y: 1.1 }),
  F('hall', 'guest_stand', 'lectern', -7.6, 4.4, 0.8, 0.6, 1.1, H, { color: PAL.wood }),
  F('hall', 'guest_book', 'open_book', -7.6, 4.4, 0.6, 0.45, 0.06, H, { on: 'guest_stand', y: 1.1, art: ['guestBook', {}], live: 'guest' }),
  F('hall', 'flag_l', 'flag', 3.5, 9.6, 0.5, 0.5, 2.8, P, { art: ['flag', {}] }),
  F('hall', 'flag_r', 'flag', -3.5, 9.6, 0.5, 0.5, 2.8, P, { art: ['flag', {}] }),
  F('hall', 'plant_door_l', 'plant', 2.4, 1.1, 0.6, 0.6, 1.6),
  F('hall', 'plant_door_r', 'plant', -2.4, 1.1, 0.6, 0.6, 1.6),
  F('hall', 'bench_l', 'bench', 11.4, 13.6, 2.4, 0.6, 0.5, -H),
  F('hall', 'bench_r', 'bench', -11.4, 13.6, 2.4, 0.6, 0.5, H),
  F('hall', 'mop_bucket', 'mop_bucket', -9.6, 11.6, 0.55, 0.55, 0.5),
  W('hall', 'sign_services', 'sign', 11.97, 8, 2.4, 0.6, 3.4, -H, { art: ['sign', { id: 'services' }] }),
  W('hall', 'sign_model', 'sign', -11.97, 8, 2.4, 0.6, 3.4, H, { art: ['sign', { id: 'model' }] }),
  W('hall', 'welcome', 'sign', 0, 0.53, 3.6, 0.8, 4.2, 0, { art: ['welcome', {}] }),
  W('hall', 'hall_clock', 'wall_clock', -11.97, 4, 0.9, 0.9, 3.2, H, { live: 'clock' }),

  // ---------- דלפקי השירות ----------
  ...SERVICES.map((s, i) => F('services', 'counter_' + s.counter, 'counter', COUNTER_X[i], 12.8, 3.4, 0.8, 1.15, P, { color: PAL.wood, service: s.id, art: ['counterSign', { id: s.id }] })),
  ...SERVICES.map((s, i) => F('services', 'counter_sign_' + s.counter, 'sign', COUNTER_X[i], 12.8, 1.8, 0.08, 0.56, P, { hang: true, y: 2.1, art: ['counterSign', { id: s.id }], live: 'counter' })),
  F('services', 'partition', 'partition', 13.2, 12.8, 1.6, 0.8, 1.5),
  F('services', 'end_cabinet', 'filing', 28.3, 12.8, 1.4, 0.8, 1.6, P),
  F('services', 'ticket_machine', 'ticket_machine', 13.3, 3.4, 0.6, 0.5, 1.45, H, { art: ['sign', { id: 'ticket' }], live: 'ticket' }),
  W('services', 'queue_board', 'screen', 20.8, 15.97, 4.6, 1.3, 2.75, P, { art: ['queueBoard', {}], live: 'queue' }),
  F('services', 'row_a', 'chair_row', 21, 5.2, 6.4, 0.6, 0.9, 0),
  F('services', 'row_b', 'chair_row', 21, 8, 6.4, 0.6, 0.9, 0),
  F('services', 'forms_stand', 'forms_stand', 28.3, 5.4, 1.6, 0.9, 1.1, -H, { art: ['sign', { id: 'forms' }] }),
  F('services', 'plant_services', 'plant', 28.4, 1.2, 0.7, 0.7, 1.6),
  F('services', 'water_cooler', 'water_cooler', 28.6, 9.4, 0.45, 0.45, 1.3, -H),

  // ---------- דגם העיר ----------
  F('model', 'city_table', 'city_model', -21, 8.3, 7.4, 7.4, 0.9, 0, { live: 'model' }),
  W('model', 'model_title', 'sign', -20.7, 15.97, 2.8, 0.7, 2.9, P, { art: ['sign', { id: 'model' }] }),
  ...HISTORY.map((h, i) => { const at = [[-28.97, 3.6, H], [-28.97, 8.3, H], [-28.97, 13, H], [-25.4, 15.97, P], [-16, 15.97, P]][i]; return W('model', 'history_' + h.id, 'panel', at[0], at[1], 2.2, 1.54, 1.05, at[2], { art: ['history', { id: h.id }] }); }),
  F('model', 'model_bench', 'bench', -20.7, 14.6, 2.8, 0.6, 0.5, P),
  F('model', 'plant_model', 'plant', -28.3, 1.2, 0.7, 0.7, 1.6),

  // ---------- היציע ----------
  F('gallery', 'gal_bench_l', 'bench', 7.4, 21.6, 3, 0.6, 0.5, P),
  F('gallery', 'gal_bench_r', 'bench', -7.4, 21.6, 3, 0.6, 0.5, P),
  W('gallery', 'emblem_wall', 'emblem', 0, 21.97, 2.1, 1.66, 3.55, P, { art: ['emblem', {}] }),
  W('gallery', 'sign_council', 'sign', 3.1, 21.97, 2.6, 0.65, 2.1, P, { art: ['sign', { id: 'council' }] }),

  // ---------- אולם המועצה ----------
  F('council', 'aisle_rug', 'rug', 0, 28.2, 1.8, 11, 0.02, 0, { flat: true, color: PAL.wine, trim: PAL.gold }),
  F('council', 'dais', 'rug', 0, 37.4, 11, 2.8, 0.02, 0, { flat: true, color: PAL.wineDark, trim: PAL.gold }),
  ...[24.8, 26.6, 28.4].flatMap((z, i) => [-1, 1].map((s) => F('council', `aud_${i}_${s > 0 ? 'l' : 'r'}`, 'chair_row', s * 5, z, 5.2, 0.6, 0.9, 0))),
  ...MEMBER_DESKS.map((m) => F('council', 'desk_m' + m.n, 'council_desk', m.x, m.z, m.n === 6 ? 2.6 : 1.7, 0.75, 0.95, m.ry, { color: PAL.woodDark })),
  ...MEMBER_DESKS.map((m) => { const c = chairBehind(m, 0.75); return F('council', 'seat_m' + m.n, 'chair', c.x, c.z, 0.55, 0.55, 1.05, m.ry); }),
  F('council', 'sign_table', 'signing_table', 0, 34.6, 2.4, 1, 0.8, P, { color: PAL.woodDark, live: 'desk' }),
  F('council', 'contract', 'paper', 0.45, 34.55, 0.34, 0.44, 0.015, P, { on: 'sign_table', y: 0.8, show: 'unsaved', art: ['contract', {}], live: 'desk' }),
  F('council', 'gold_pen', 'gold_pen', 0.85, 34.6, 0.22, 0.08, 0.06, P + 0.4, { on: 'sign_table', y: 0.8, show: 'unsaved', live: 'desk' }),
  F('council', 'deed_on_table', 'paper', -0.35, 34.55, 0.5, 0.64, 0.015, P, { on: 'sign_table', y: 0.8, show: 'deed', art: ['deed', {}], live: 'desk' }),
  F('council', 'podium', 'lectern', -3.2, 31, 0.8, 0.6, 1.15, 0, { color: PAL.wood, art: ['emblem', {}] }),
  W('council', 'emblem_council', 'emblem', 0, 38.97, 3.4, 2.7, 2.4, P, { art: ['emblem', {}] }),
  W('council', 'vote_board', 'screen', -13.97, 35, 3.2, 2.1, 1.4, H, { art: ['voteBoard', {}], live: 'vote' }),
  W('council', 'deed_frame', 'frame', 13.97, 34.8, 1.3, 1.7, 1.25, -H, { show: 'saved', art: ['deed', { framed: true }] }),
  W('council', 'torn_frame', 'frame', 13.97, 33.2, 0.7, 0.55, 1.7, -H, { show: 'saved', art: ['contract', { torn: true, framed: true }] }),
  F('council', 'flag_c_l', 'flag', 5.4, 38.5, 0.5, 0.5, 3, P, { art: ['flag', {}] }),
  F('council', 'flag_c_r', 'flag', -5.4, 38.5, 0.5, 0.5, 3, P, { art: ['flag', {}] }),

  // ---------- לשכת ראש העיר ----------
  F('office', 'office_rug', 'rug', 23, 31.6, 6, 6, 0.02, 0, { flat: true, color: '#7a2a22', trim: PAL.gold }),
  F('office', 'mayor_table', 'heavy_desk', 24.4, 31.6, 2.8, 1.25, 0.85, -H, { color: PAL.woodDark }),
  F('office', 'mayor_chair', 'armchair', 25.8, 31.6, 0.85, 0.85, 1.35, -H, { color: PAL.wine }),
  F('office', 'speech_page', 'paper', 24.2, 32.3, 0.3, 0.4, 0.015, -H, { on: 'mayor_table', y: 0.85, art: ['speech', {}] }),
  F('office', 'desk_lamp_m', 'green_lamp', 24.6, 30.6, 0.3, 0.3, 0.45, -H, { on: 'mayor_table', y: 0.85 }),
  F('office', 'library_wall', 'bookcase', 21.4, 38.7, 9, 0.5, 2.9, P),
  F('office', 'flag_o_l', 'flag', 28.4, 28.6, 0.5, 0.5, 2.7, -H, { art: ['flag', {}] }),
  F('office', 'flag_o_r', 'flag', 28.4, 35.4, 0.5, 0.5, 2.7, -H, { art: ['flag', {}] }),
  F('office', 'sofa', 'sofa', 18.6, 23.1, 2.6, 0.95, 0.85, 0, { color: PAL.green }),
  F('office', 'arm_a', 'armchair', 16.4, 25.2, 0.9, 0.9, 0.95, H, { color: PAL.green }),
  F('office', 'arm_b', 'armchair', 21, 25.2, 0.9, 0.9, 0.95, -H, { color: PAL.green }),
  F('office', 'coffee_table', 'low_table', 18.7, 25.2, 1.3, 0.8, 0.42, 0, { color: PAL.wood }),
  F('office', 'lighthouse_model', 'lighthouse_model', 26.8, 24.4, 1.1, 1.1, 1.7, 0, { live: 'lighthouse' }),
  W('office', 'window_square', 'window', 28.97, 32, 4.4, 2.2, 0.9, -H, { view: 'city_square' }),
  W('office', 'sign_office', 'sign', 14.43, 32.2, 1.8, 0.5, 1.7, H, { art: ['sign', { id: 'office' }] }),

  // ---------- המזכירות ----------
  F('secretariat', 'work_a', 'work_desk', -19.4, 26.4, 2, 1, 0.78, H, { color: PAL.woodLight }),
  F('secretariat', 'work_b', 'work_desk', -19.4, 34, 2, 1, 0.78, H, { color: PAL.woodLight }),
  F('secretariat', 'work_c', 'work_desk', -24.4, 26.4, 2, 1, 0.78, H, { color: PAL.woodLight }),
  F('secretariat', 'chair_work_a', 'office_chair', -20.55, 26.4, 0.6, 0.6, 1, H),
  F('secretariat', 'cabinets', 'filing', -28.65, 30.4, 7, 0.65, 1.6, H),
  F('secretariat', 'coffee_corner', 'coffee_corner', -27.6, 38.55, 2.4, 0.7, 1.1, P),
  F('secretariat', 'plant_sec', 'plant', -15.1, 23.1, 0.7, 0.7, 1.6),
  W('secretariat', 'events_board', 'board', -21.5, 38.97, 3.4, 2.1, 0.95, P, { art: ['events', {}], live: 'events' }),
  W('secretariat', 'sign_secretariat', 'sign', -14.43, 32.2, 1.8, 0.5, 1.7, -H, { art: ['sign', { id: 'secretariat' }] }),
];

/* כתמי אור אפויים (בלי מנורות חיות): x, z, רדיוס, צבע, חוזק */
export const POOLS = [
  ['hall', 0, 2, 2.4, '#fff1d0', 0.5], ['hall', 0, 6.4, 4.2, '#ffe6b0', 0.75], ['hall', 8, 4.6, 2, '#ffe2ae', 0.55], ['hall', -7.6, 4.4, 1.6, '#ffe2ae', 0.5], ['hall', 0, 18, 3.4, '#fff0cf', 0.45],
  ['services', 15.7, 11.4, 1.8, '#fff6e2', 0.55], ['services', 19.1, 11.4, 1.8, '#fff6e2', 0.55], ['services', 22.5, 11.4, 1.8, '#fff6e2', 0.55], ['services', 25.9, 11.4, 1.8, '#fff6e2', 0.55], ['services', 13.6, 3.4, 1.4, '#ffd596', 0.6],
  ['model', -21, 8.3, 4.6, '#fff4da', 0.65], ['model', -27.6, 8.3, 1.8, '#ffe2ae', 0.5],
  ['gallery', 0, 20.6, 3, '#ffe9c4', 0.5],
  ['council', 0, 34.6, 2.6, '#ffe2a4', 0.85], ['council', 0, 37.4, 4, '#ffd596', 0.5], ['council', 0, 26, 3.6, '#fff0cf', 0.4],
  ['office', 24, 31.6, 3, '#ffd596', 0.75], ['office', 18.7, 25, 2.2, '#ffe2ae', 0.55], ['office', 27.4, 32, 2.4, '#eaf6ff', 0.5],
  ['secretariat', -20, 26.4, 2, '#f4f8ff', 0.5], ['secretariat', -20, 34, 2, '#f4f8ff', 0.5], ['secretariat', -27.4, 37.6, 1.6, '#ffdba0', 0.5],
].map(([room, x, z, r, color, k]) => ({ room, x, z, r, color, k }));

/* ---------- אנשים ----------
   pose — מה הדמות עושה; seat — על איזה כיסא; spots — עובר בין נקודות (sec שניות בכל אחת). staff — staff_hidden מסתיר אותו */
const man = (id, name, room, x, z, ry, pose, does, o = {}) => ({ id, look: 'man', name, room, x, z, ry, pose, does, staff: true, ...o });
const LOOK = { pinchas: 'old', hillel: 'bachur', nehemia: 'old' };
export const PEOPLE = [
  man('info', 'איש המודיעין', 'hall', 9.1, 4.6, -H, 'greet', 'מחייך, מצביע לכיוון הנכון ומגלגל עט'),
  man('guard', 'השומר', 'hall', -3.4, 1.4, 0, 'stand', 'עומד ליד הדלת, מסתכל אל הנברשת וחוזר להסתכל אל הדלת'),
  man('cleaner', 'איש הניקיון', 'hall', -8.6, 11.6, H, 'mop', 'שוטף את השיש, ואז עובר לצחצח ליד הסמל', { spots: [{ x: -8.6, z: 11.6, ry: H, sec: 30 }, { x: -3.4, z: 6.6, ry: H, sec: 25 }, { x: -9, z: 17.8, ry: 0, sec: 25 }] }),
  man('clerk_a', 'הפקיד בדלפקים 1–2', 'services', 17.4, 14.2, P, 'stamp', 'חותם על טפסים, ומדי פעם עובר לדלפק השני', { spots: [{ x: 15.7, z: 14.2, ry: P, sec: 20 }, { x: 19.1, z: 14.2, ry: P, sec: 20 }] }),
  man('clerk_b', 'הפקיד בדלפקים 3–4', 'services', 24.2, 14.2, P, 'type', 'מקליד, ומציץ בלוח התור', { spots: [{ x: 22.5, z: 14.2, ry: P, sec: 24 }, { x: 25.9, z: 14.2, ry: P, sec: 18 }] }),
  man('waiter_a', 'פונה בתור', 'services', 19.4, 5.2, 0, 'sit', 'מסובב את הפתק בין האצבעות ומסתכל בלוח', { seat: 'row_a', look: 'old', staff: false }),
  man('waiter_b', 'בחור בתור', 'services', 22.8, 8, 0, 'sit', 'קורא ספר קטן ומרים עיניים ללוח', { seat: 'row_b', look: 'bachur', staff: false }),
  man('visitor', 'ילד ליד הדגם', 'model', -16.5, 10.4, -H, 'point', 'מקיף את הדגם ומחפש את הבית שלו', { look: 'boy', staff: false, spots: [{ x: -16.6, z: 10.4, ry: -H, sec: 20 }, { x: -18.5, z: 3.4, ry: 0, sec: 14 }, { x: -25.8, z: 7, ry: H, sec: 20 }] }),
  man('member_talk_a', 'חבר מועצה', 'gallery', -6.2, 19.4, H, 'argue', 'מסביר בשתי ידיים', { look: 'old' }),
  man('member_talk_b', 'חבר מועצה', 'gallery', -4.9, 19.4, -H, 'listen', 'מהנהן, ולא מסכים'),
  ...MEMBERS.map((m, i) => { const d = MEMBER_DESKS[i], c = chairBehind(d, 0.75); return man(m.id, m.name, 'council', c.x, c.z, d.ry, 'sit', 'מדפדף בניירות, לוגם מים ומרים יד בהצבעה', { seat: 'seat_m' + i, look: LOOK[m.id] || 'man', member: true }); }),
  { id: 'mayor', char: 'mayor', name: 'ראש העיר', room: 'office', x: 22.4, z: 34.6, ry: -H, pose: 'speech', does: 'מתאמן על נאום ליד השולחן, בתנועות ידיים גדולות', staff: false },
  man('secretary', 'המזכיר', 'secretariat', -20.55, 26.4, H, 'type', 'מקליד את טיוטה 24 ונאנח', { seat: 'chair_work_a', look: 'bachur', spots: [{ x: -20.55, z: 26.4, ry: H, seat: 'chair_work_a', sec: 45 }, { x: -27.6, z: 37.4, ry: 0, sec: 15 }] }),
];
/* מי מצויר מכל חדר (עד 8 דמויות יחד) */
export const SEES = { hall: ['hall', 'services', 'model'], services: ['services', 'hall'], model: ['model', 'hall'], gallery: ['gallery', 'hall'], council: ['council'], office: ['office'], secretariat: ['secretariat'] };

/* ---------- פעולות ---------- at — איפה עומדים (ry — לאן מסתכלים), item — החפץ */
const A = (id, room, item, x, z, ry, label, o = {}) => ({ id, room, item, at: { x, z, ry }, label, ...o });
export const ACTIONS = [
  A('info', 'hall', 'info_desk', 6.8, 4.6, H, 'לשאול במודיעין'),
  A('guestbook', 'hall', 'guest_book', -6.5, 4.4, -H, 'לחתום בספר האורחים'),
  A('ticket', 'services', 'ticket_machine', 14.3, 3.4, -H, 'לקחת מספר'),
  ...SERVICES.map((s, i) => A('counter_' + s.counter, 'services', 'counter_' + s.counter, COUNTER_X[i], 11.8, 0, 'דלפק ' + s.counter + ': ' + s.name, { service: s.id })),
  A('city_model', 'model', 'city_table', -21, 3.9, 0, 'לסובב את הדגם ולבחור מקום'),
  ...HISTORY.map((h, i) => { const at = [[-27.8, 3.6, -H], [-27.8, 8.3, -H], [-27.8, 13, -H], [-25.4, 14.8, 0], [-16, 14.8, 0]][i]; return A('history_' + h.id, 'model', 'history_' + h.id, at[0], at[1], at[2], 'לקרוא: ' + h.title); }),
  A('council', 'council', 'podium', -3.2, 30, 0, 'להציע הצעה למועצה'),
  A('vote_board', 'council', 'vote_board', -12.6, 35, -H, 'לקרוא את לוח ההצבעות'),
  A('sign_table', 'council', 'sign_table', 0, 33.6, 0, 'להסתכל על שולחן החתימה'),
  A('deed_frame', 'council', 'deed_frame', 12.6, 34.2, H, 'לקרוא את השטר', { show: 'saved' }),
  A('ask_mayor', 'office', 'mayor_table', 21, 34.6, H, 'לשאול את ראש העיר', { who: 'mayor' }),
  A('speech', 'office', 'speech_page', 22.6, 32.3, H, 'להציץ בנאום'),
  A('gallery_view', 'gallery', 'gal_bench_l', 6, 18.1, P, 'להשקיף על האולם'),
  A('gallery_rest', 'gallery', 'gal_bench_r', -7.4, 20.7, 0, 'לשבת רגע על הספסל'),
  A('coffee', 'secretariat', 'coffee_corner', -26.6, 37.5, 0, 'להכין כוס קפה'),
  A('events', 'secretariat', 'events_board', -21.5, 37.7, 0, 'לקרוא את לוח האירועים'),
];

/* ---------- עוגנים לסיפור ---------- y — מוחלט */
const N = (room, x, z, ry, note) => ({ room, x, z, y: ROOMS.find((r) => r.id === room).y, ry, note });
export const ANCHORS = {
  hall_door: N('hall', 0, 1.6, 0, 'פנימה מהכניסה: הסמל, העמודים, הנברשת והמדרגות'),
  info_desk: N('hall', 6.8, 4.6, H, 'מול דלפק המודיעין'),
  city_model: N('model', -21, 3.9, 0, 'מול הדגם, הצפון רחוק והמזרח מימין'),
  council_door: N('council', 0, 22.9, 0, 'בתוך דלת המועצה; קו ישר ופנוי אל שולחן החתימה'),
  council_table: N('council', 0, 33.6, 0, 'כאן מניחים את השטר'),
  council_mayor: N('council', 0, 35.65, P, 'ראש העיר, מאחורי שולחן החתימה'),
  council_gideon: N('council', 2.2, 34.6, -H, 'גדעון, לצד השולחן'),
  council_alon: N('council', -2.2, 34.6, H, 'רס״ר אלון, בצד השני'),
  council_yosef: N('council', -1, 33.4, 0.3, 'יוסף, מול ראש העיר'),
  council_seats: N('council', 1.4, 27.5, 0, 'בין שורות הקהל'),
  mayor_desk: N('office', 22.8, 31.6, H, 'מול השולחן של ראש העיר'),
};

/* מבטים: העין והנקודה שמסתכלים אליה (y מוחלט) */
export const VIEWS = {
  opening: { eye: [0, 1.7, 1.1], look: [0, 2.6, 17] },
  council: { eye: [0, UP + 1.7, 22.9], look: [0, UP + 1.4, 36] },
  model: { eye: [-21, 3.2, 2.2], look: [-21, 0.9, 8.6] },
};

/* פקודות מבחוץ (מכונות הסיפור): state = command(state, id, value, t) ב-cityhall_logic.js. כולן מתאפסות ביציאה מהמבנה */
export const COMMANDS = {
  signing: { values: "'ready' / 'pen_up' / 'pen_down' / 'cancelled' / null", note: 'מצב שולחן החתימה. ready: החוזה פתוח והעט לידו; pen_up: העט ביד ראש העיר; pen_down: העט חזר לשולחן; cancelled: החוזה קרוע' },
  deed_placed: { values: 'true / false', note: 'השטר מונח על שולחן החתימה; במעבר ל-true נשלח האירוע deed_placed (commandEvents)' },
  mayor_hidden: { values: 'true / false', note: 'המשימה מציבה את ראש העיר בעצמה' },
  staff_hidden: { values: 'true / false', note: 'מסתיר את הפקידים, השומר, הניקיון, המזכיר וחברי המועצה' },
};
