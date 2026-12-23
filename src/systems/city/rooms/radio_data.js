// "קול טורבו" מבפנים (מכונה 63) — התוכנית כנתונים. בלי three ובלי ערכת החדרים.
// צירים: 0 במרכז החזית, x לאורך החזית, z פנימה, y למעלה, במטרים.
// ry — כמו rotation.y: ‏0 פונה פנימה (+z), ‏π אל הרחוב, ‏π/2 אל +x. w לאורך x המקומי, d לאורך z המקומי.
// הטקסטים והחידון — radio_text.js. המצבים והחישובים — radio_logic.js. הציורים — radio_art.js.
const P = Math.PI, H = Math.PI / 2;

export const PLACE = { id: 'radio', poi: 'radio_station', name: 'קול טורבו', lot: [30, 25.8], floorH: 3.6, inside: [-14.4, 0.5, 14.4, 25] };

/* הפלטה: עץ דבש, תכלת כהה וזהב של השלט שעל הגג */
export const PAL = {
  night: '#0a141d', sky: '#62C8F4', gold: '#FFE08A', amber: '#f2a33a', red: '#ff3b2f',
  cream: '#EFE6D2', wall: '#e9e1d0', wallCool: '#c9d6db', oak: '#b98a58', walnut: '#6b4a33', teal: '#1f5563', felt: '#2c4652', brick: '#a8644a', steel: '#8d979c',
};

/* wall — צבע הקירות, wains — חיפוי תחתון עד 1.1 מ', floor — סוג וצבע */
export const ROOMS = [
  { id: 'lobby', name: 'המבואה', x0: -14.4, x1: 3, z0: 0.5, z1: 9, h: 3.6, wall: PAL.wall, wains: PAL.oak, floor: { kind: 'terrazzo', color: '#d9d2c3' }, ceil: '#f5f1e8' },
  { id: 'booth', name: 'עמדת ההקלטה', x0: 3.4, x1: 14.4, z0: 0.5, z1: 9, h: 3.2, wall: PAL.wallCool, wains: PAL.teal, floor: { kind: 'carpet', color: '#54707a' }, ceil: '#eef1f0' },
  { id: 'studio', name: 'האולפן', x0: -6, x1: 6, z0: 9.4, z1: 18, h: 3.6, wall: PAL.felt, wains: PAL.walnut, floor: { kind: 'wood', color: '#9c7148' }, ceil: '#25363f' },
  { id: 'tech', name: 'חדר הטכנאי', x0: 6.4, x1: 14.4, z0: 9.4, z1: 18, h: 3.6, wall: '#5b6f78', wains: '#3a4a52', floor: { kind: 'carpet', color: '#3d4b52' }, ceil: '#d5dadb' },
  { id: 'meeting', name: 'חדר הישיבות', x0: -14.4, x1: -6.4, z0: 9.4, z1: 18, h: 3.2, wall: '#efe7d6', wains: PAL.oak, floor: { kind: 'wood', color: '#b88d5e' }, ceil: '#f6f2e9' },
  { id: 'library', name: 'ספריית ההקלטות', x0: -14.4, x1: 2, z0: 18.4, z1: 25, h: 3.2, wall: '#dccfb6', wains: PAL.walnut, floor: { kind: 'wood', color: '#8d6540' }, ceil: '#f1ead9' },
  { id: 'store', name: 'מחסן הציוד', x0: 2.4, x1: 14.4, z0: 18.4, z1: 25, h: 3.2, wall: '#c8c6be', wains: '#8f938f', floor: { kind: 'concrete', color: '#9a9a94' }, ceil: '#cfcfc9' },
];

/* פתחים בקירות. n — כיוון הניצב לקיר; at — קו הקיר [מ-, עד]; c — המרכז לאורך הקיר; w — הרוחב.
   kind: door / glassdoor / open / window (לא עוברים) / cargo. בחלון ובזכוכית: y0..y1. */
export const OPENINGS = [
  { id: 'door_main', kind: 'glassdoor', n: 'z', at: [0, 0.5], c: 0.8, w: 1.9, y1: 2.5, a: 'street', b: 'lobby' },
  { id: 'win_lobby', kind: 'window', n: 'z', at: [0, 0.5], c: -9, w: 7, y0: 0.9, y1: 2.8, a: 'street', b: 'lobby' },
  { id: 'win_booth', kind: 'window', n: 'z', at: [0, 0.5], c: 11.4, w: 3.4, y0: 1.8, y1: 2.7, a: 'street', b: 'booth' },
  { id: 'glass_studio', kind: 'window', n: 'z', at: [9, 9.4], c: -1.5, w: 9, y0: 0.12, y1: 2.85, a: 'lobby', b: 'studio', main: true, door: 'door_studio' },
  { id: 'door_studio', kind: 'glassdoor', n: 'z', at: [9, 9.4], c: 2.3, w: 1.1, y1: 2.3, a: 'lobby', b: 'studio', inGlass: 'glass_studio' },
  { id: 'door_meeting', kind: 'door', n: 'z', at: [9, 9.4], c: -9, w: 1.1, y1: 2.15, a: 'lobby', b: 'meeting' },
  { id: 'door_booth', kind: 'door', n: 'x', at: [3, 3.4], c: 7.2, w: 1.1, y1: 2.15, a: 'lobby', b: 'booth' },
  { id: 'door_booth_tech', kind: 'door', n: 'z', at: [9, 9.4], c: 12.8, w: 1.1, y1: 2.15, a: 'booth', b: 'tech' },
  { id: 'win_booth_tech', kind: 'window', n: 'z', at: [9, 9.4], c: 9.1, w: 3.6, y0: 1, y1: 2.3, a: 'booth', b: 'tech' },
  { id: 'win_tech', kind: 'window', n: 'x', at: [6, 6.4], c: 12.8, w: 4.8, y0: 0.95, y1: 2.4, a: 'studio', b: 'tech' },
  { id: 'door_studio_tech', kind: 'door', n: 'x', at: [6, 6.4], c: 16.8, w: 1.1, y1: 2.15, a: 'studio', b: 'tech' },
  { id: 'door_meeting_library', kind: 'door', n: 'z', at: [18, 18.4], c: -12.6, w: 1.1, y1: 2.15, a: 'meeting', b: 'library' },
  { id: 'door_library_store', kind: 'door', n: 'x', at: [2, 2.4], c: 22.2, w: 1.1, y1: 2.15, a: 'library', b: 'store' },
  { id: 'door_tech_store', kind: 'door', n: 'z', at: [18, 18.4], c: 12.4, w: 1.2, y1: 2.15, a: 'tech', b: 'store' },
  { id: 'cargo', kind: 'cargo', n: 'z', at: [25, 25.5], c: 8.5, w: 3, y1: 2.8, a: 'store', b: 'street' },
];

/* רהיטים. y — גובה הבסיס (ברירת מחדל 0). flat — שטיח; on — מונח על רהיט; under — נכנס מתחת לשולחן; wall — תלוי על קיר.
   אלה (flat / on / wall) לא חוסמים הליכה. art — שם הציור ב-radio_art.js ומצבו. */
const F = (room, id, kind, x, z, w, d, h, ry = 0, o = {}) => ({ room, id, kind, x, z, w, d, h, ry, ...o });
export const ITEMS = [
  // ---------- המבואה ----------
  F('lobby', 'rug_entry', 'rug', -0.2, 3.4, 2.8, 4.4, 0.02, 0, { flat: true, color: PAL.teal, trim: PAL.gold }),
  F('lobby', 'desk_front', 'reception_desk', -5.6, 3.6, 3.2, 0.9, 1.08, H, { curved: true, color: PAL.oak, art: ['logo', {}] }),
  F('lobby', 'chair_front', 'office_chair', -6.75, 4.5, 0.6, 0.6, 1, H),
  F('lobby', 'desk_phone', 'phone', -5.6, 2.7, 0.25, 0.22, 0.12, H, { on: 'desk_front', y: 1.08 }),
  F('lobby', 'desk_bell', 'bell', -5.45, 3.6, 0.12, 0.12, 0.1, H, { on: 'desk_front', y: 1.08 }),
  F('lobby', 'desk_candy', 'candy_bowl', -5.45, 4.6, 0.26, 0.26, 0.12, H, { on: 'desk_front', y: 1.08 }),
  F('lobby', 'mail_rack', 'pigeonholes', -7.4, 0.72, 1.7, 0.4, 0.85, 0, { cells: [6, 3] }),
  F('lobby', 'sofa_west', 'sofa', -13.85, 3.6, 2.4, 0.95, 0.8, H, { color: '#2f6674' }),
  F('lobby', 'sofa_front', 'sofa', -11.3, 1.05, 2.2, 0.95, 0.8, 0, { color: '#2f6674' }),
  F('lobby', 'rug_wait', 'rug', -11.8, 3.4, 3.2, 2.8, 0.02, 0, { flat: true, color: '#c98f4a', trim: '#6b4a33' }),
  F('lobby', 'table_wait', 'low_table', -11.5, 3.5, 1.3, 0.8, 0.42, 0, { color: PAL.walnut }),
  F('lobby', 'mag_wait', 'magazines', -11.7, 3.45, 0.5, 0.36, 0.05, 0.3, { on: 'table_wait', y: 0.42 }),
  F('lobby', 'radio_old', 'showcase', -7.2, 8.65, 1, 0.55, 1.25, P, { inside: 'old_radio', glow: '#ffcf7a' }),
  F('lobby', 'quiz_desk', 'quiz_console', 2.55, 3.8, 1.1, 0.6, 1.1, -H, { color: PAL.teal, art: ['quizPoster', {}], buttons: 4 }),
  F('lobby', 'plant_door', 'plant', -2.2, 1, 0.55, 0.55, 1.5, 0),
  F('lobby', 'plant_quiz', 'plant', 2.5, 1, 0.55, 0.55, 1.7, 0),
  F('lobby', 'plant_west', 'plant', -13.95, 1, 0.55, 0.55, 1.4, 0),
  F('lobby', 'screen_now', 'screen', 2.97, 3.8, 2.3, 0.06, 1.3, -H, { wall: true, y: 1.55, art: ['nowScreen', {}], live: 'now' }),
  F('lobby', 'clock_lobby', 'wall_clock', -14.37, 4, 0.7, 0.06, 0.7, H, { wall: true, y: 2.2, art: ['clockFace', {}], live: 'clock' }),
  F('lobby', 'lamp_lobby', 'onair_sign', -3.4, 8.94, 1.5, 0.12, 0.5, P, { wall: true, y: 2.98, art: ['onAirSign', {}], live: 'onair' }),
  F('lobby', 'ticker_lobby', 'led_strip', 0.6, 8.97, 4.6, 0.08, 0.3, P, { wall: true, y: 3.08, art: ['ticker', {}], live: 'ticker' }),
  // ---------- עמדת ההקלטה ----------
  F('booth', 'cab_n_wall', 'cabin_wall', 11.6, 2.275, 4, 0.15, 2.5, 0, { glass: false }),
  F('booth', 'cab_e_wall', 'cabin_wall', 13.525, 4.2, 4, 0.15, 2.5, H, { glass: false }),
  F('booth', 'cab_s_wall', 'cabin_wall', 11.6, 6.125, 4, 0.15, 2.5, 0, { glass: [0.9, 2.1] }),
  F('booth', 'cab_w_wall', 'cabin_wall', 9.675, 3.45, 2.5, 0.15, 2.5, H, { glass: [0.9, 1.75] }),
  F('booth', 'cab_door', 'cabin_door', 9.675, 5.4, 1.3, 0.15, 2.2, H, { wall: true, y: 0, open: true }),
  F('booth', 'cab_foam', 'acoustic_foam', 13.42, 4.2, 3.4, 0.06, 1.8, -H, { wall: true, y: 0.4, color: PAL.teal }),
  F('booth', 'mic_booth', 'mic_stand', 10.85, 4.1, 0.4, 0.4, 1.55, H, { popFilter: true }),
  F('booth', 'text_stand', 'music_stand', 10.9, 3.15, 0.5, 0.4, 1.2, H, { art: ['greetingCard', {}] }),
  F('booth', 'phones_booth', 'headphones', 11.6, 2.4, 0.24, 0.12, 0.26, 0, { wall: true, y: 1.35 }),
  F('booth', 'wave_booth', 'screen', 9.79, 3.4, 1.9, 0.06, 0.62, H, { wall: true, y: 1.82, art: ['waveScreen', {}], live: 'rec' }),
  F('booth', 'desk_rec', 'rec_desk', 7.9, 3.6, 1.9, 0.8, 0.76, H, { color: PAL.oak }),
  F('booth', 'recorder', 'tape_recorder', 7.95, 4.1, 0.5, 0.4, 0.22, H, { on: 'desk_rec', y: 0.76, reels: true }),
  F('booth', 'desk_screen', 'monitor', 7.95, 3.1, 0.6, 0.18, 0.42, -H, { on: 'desk_rec', y: 0.76, art: ['waveScreen', {}], live: 'rec' }),
  F('booth', 'chair_rec', 'office_chair', 6.95, 3.6, 0.6, 0.6, 1, H),
  F('booth', 'bench', 'bench', 3.75, 3, 2, 0.5, 0.46, H, { color: '#4a3b2c' }),
  F('booth', 'cooler', 'water_cooler', 3.72, 5, 0.4, 0.4, 1.15, H),
  F('booth', 'gobo', 'acoustic_screen', 8.2, 0.85, 1.6, 0.3, 1.7, 0, { color: PAL.amber }),
  F('booth', 'plant_booth', 'plant', 14, 1, 0.55, 0.55, 1.5, 0),
  F('booth', 'shelf_booth', 'bookcase', 5.2, 8.76, 2, 0.4, 1.9, P, { fill: 'tapes' }),
  F('booth', 'board_cards', 'pinboard', 5.6, 0.53, 2.2, 0.06, 1.2, 0, { wall: true, y: 1.1, art: ['cardsBoard', {}], live: 'cards' }),
  // ---------- האולפן ----------
  F('studio', 'rug_studio', 'rug', -0.8, 14, 6.4, 5, 0.02, 0, { flat: true, color: '#8d3b34', trim: PAL.gold }),
  F('studio', 'desk', 'studio_desk', -0.8, 14, 3.8, 1.3, 0.76, P, { curved: true, color: PAL.walnut, trim: PAL.gold }),
  F('studio', 'chair_host', 'office_chair', -0.8, 15.2, 0.65, 0.65, 1.15, P),
  F('studio', 'chair_guest', 'guest_chair', 1.6, 12.6, 0.7, 0.7, 0.95, -0.76, { color: PAL.amber }),
  F('studio', 'chair_guest2', 'guest_chair', -3.2, 12.6, 0.7, 0.7, 0.95, 0.76, { color: PAL.amber }),
  F('studio', 'mic_host', 'mic_arm', -0.35, 14.25, 0.14, 0.14, 0.42, P, { on: 'desk', y: 0.76 }),
  F('studio', 'mic_guest', 'mic_arm', 0.85, 13.55, 0.14, 0.14, 0.4, 2.4, { on: 'desk', y: 0.76 }),
  F('studio', 'mic_guest2', 'mic_arm', -2.45, 13.55, 0.14, 0.14, 0.4, -2.4, { on: 'desk', y: 0.76 }),
  F('studio', 'phones_panel', 'phone_panel', -0.15, 13.8, 0.62, 0.3, 0.3, 2.48, { on: 'desk', y: 0.76, lamps: 6, art: ['phonePanel', {}], live: 'phones' }),
  F('studio', 'pc_host', 'monitor', -1.6, 14.15, 0.55, 0.16, 0.36, 0.35, { on: 'desk', y: 0.76, art: ['techScreen', { kind: 'list' }] }),
  F('studio', 'papers_host', 'papers', -0.95, 14.4, 0.32, 0.24, 0.03, 0.2, { on: 'desk', y: 0.76, live: 'papers' }),
  F('studio', 'mug_host', 'mug', -1.15, 14, 0.09, 0.09, 0.1, 0, { on: 'desk', y: 0.76, color: PAL.gold }),
  F('studio', 'choir_sheets', 'papers', -2, 13.75, 0.34, 0.26, 0.05, -0.2, { on: 'desk', y: 0.76 }),
  F('studio', 'phones_guest', 'headphones', 0.5, 13.65, 0.2, 0.2, 0.08, 0, { on: 'desk', y: 0.76 }),
  F('studio', 'sofa_studio', 'sofa', -5.5, 11, 1.9, 0.85, 0.78, H, { color: '#c98f4a' }),
  F('studio', 'cred_studio', 'sideboard', -4.6, 17.68, 2, 0.5, 0.8, P, { color: PAL.walnut }),
  F('studio', 'kettle', 'kettle', -4.9, 17.68, 0.22, 0.22, 0.28, P, { on: 'cred_studio', y: 0.8 }),
  F('studio', 'shelf_vinyl', 'record_shelf', 5.72, 12.8, 2.8, 0.42, 0.85, -H, { records: 60 }),
  F('studio', 'plant_studio', 'plant', 5.6, 9.85, 0.55, 0.55, 1.6, 0),
  F('studio', 'plant_studio2', 'plant', 3.6, 17.55, 0.55, 0.55, 1.4, 0),
  F('studio', 'logo_back', 'logo_sign', -0.8, 17.95, 3.2, 0.1, 0.8, P, { wall: true, y: 1.62, art: ['logo', {}], glow: PAL.sky }),
  F('studio', 'lamp_studio', 'onair_sign', -0.8, 17.95, 1.35, 0.14, 0.45, P, { wall: true, y: 2.52, art: ['onAirSign', {}], live: 'onair' }),
  F('studio', 'clock_sec', 'studio_clock', 1.75, 17.95, 0.75, 0.08, 0.75, P, { wall: true, y: 2.1, art: ['clockFace', { studio: true }], live: 'seconds' }),
  F('studio', 'rope_nahum', 'framed_rope', -3.35, 17.95, 0.6, 0.08, 0.6, P, { wall: true, y: 1.9 }),
  F('studio', 'foam_w', 'acoustic_foam', -5.97, 11, 1.9, 0.08, 1.2, H, { wall: true, y: 1.2, color: '#3c6472' }),
  F('studio', 'foam_back', 'acoustic_foam', 4.4, 17.95, 2.4, 0.08, 1.5, P, { wall: true, y: 1.5, color: '#3c6472' }),
  F('studio', 'photos', 'photo_wall', -5.97, 14.7, 4.4, 0.05, 1.3, H, { wall: true, y: 1.1, grid: [6, 2], art: ['photo', {}], live: 'photos' }),
  // ---------- חדר הטכנאי ----------
  F('tech', 'console', 'mix_console', 7.6, 12.8, 3.2, 1, 0.92, H, { faders: 24, art: ['vuPair', {}], live: 'vu' }),
  F('tech', 'chair_tech', 'office_chair', 8.6, 12.2, 0.65, 0.65, 1.1, -H),
  F('tech', 'stool_tech', 'stool', 8.6, 13.8, 0.45, 0.45, 0.65, -H),
  F('tech', 'scr_1', 'screen', 6.47, 11.3, 0.95, 0.06, 0.6, H, { wall: true, y: 2.55, art: ['techScreen', { kind: 'spectrum' }], live: 'vu' }),
  F('tech', 'scr_2', 'screen', 6.47, 12.3, 0.95, 0.06, 0.6, H, { wall: true, y: 2.55, art: ['techScreen', { kind: 'list' }], live: 'now' }),
  F('tech', 'scr_3', 'screen', 6.47, 13.3, 0.95, 0.06, 0.6, H, { wall: true, y: 2.55, art: ['techScreen', { kind: 'mast' }], live: 'onair' }),
  F('tech', 'scr_4', 'screen', 6.47, 14.3, 0.95, 0.06, 0.6, H, { wall: true, y: 2.55, art: ['techScreen', { kind: 'weather' }], live: 'weather' }),
  F('tech', 'rack_1', 'equipment_rack', 13.98, 11.4, 0.75, 0.8, 2.1, -H, { leds: 14 }),
  F('tech', 'rack_2', 'equipment_rack', 13.98, 12.2, 0.75, 0.8, 2.1, -H, { leds: 14 }),
  F('tech', 'rack_3', 'equipment_rack', 13.98, 13, 0.75, 0.8, 2.1, -H, { leds: 14 }),
  F('tech', 'reel_deck', 'reel_machine', 14, 15, 1.1, 0.7, 1.5, -H, { reels: true, live: 'reels' }),
  F('tech', 'bench_fix', 'workbench', 10, 17.6, 2.4, 0.7, 0.9, P, { color: PAL.oak }),
  F('tech', 'radio_open', 'open_radio', 10.3, 17.6, 0.5, 0.3, 0.3, P, { on: 'bench_fix', y: 0.9 }),
  F('tech', 'iron', 'soldering_iron', 9.5, 17.55, 0.3, 0.2, 0.15, P, { on: 'bench_fix', y: 0.9 }),
  F('tech', 'fridge', 'mini_fridge', 9.4, 9.78, 0.6, 0.6, 0.85, 0),
  F('tech', 'lamp_tech', 'onair_sign', 6.47, 16.8, 0.95, 0.1, 0.32, H, { wall: true, y: 2.3, art: ['onAirSign', {}], live: 'onair' }),
  F('tech', 'cables_tech', 'cable_hooks', 14.34, 16.8, 1.6, 0.12, 0.9, -H, { wall: true, y: 1.1 }),
  // ---------- חדר הישיבות ----------
  F('meeting', 'table', 'meeting_table', -10.4, 13.4, 3.4, 1.3, 0.75, H, { color: PAL.walnut }),
  ...[[-11.35, 12.3, H], [-11.35, 13.4, H], [-11.35, 14.5, H], [-9.45, 12.3, -H], [-9.45, 13.4, -H], [-9.45, 14.5, -H], [-10.4, 11.35, 0], [-10.4, 15.45, P]]
    .map(([x, z, ry], i) => F('meeting', 'seat_' + (i + 1), 'chair', x, z, 0.55, 0.55, 0.92, ry, { under: 'table', color: '#2f6674' })),
  F('meeting', 'pitcher', 'pitcher', -10.4, 13.2, 0.18, 0.18, 0.28, 0, { on: 'table', y: 0.75 }),
  F('meeting', 'cups', 'cups', -10.4, 13.65, 0.4, 0.3, 0.1, 0, { on: 'table', y: 0.75, n: 6 }),
  F('meeting', 'notes', 'papers', -10.75, 12.4, 0.3, 0.22, 0.02, H, { on: 'table', y: 0.75 }),
  F('meeting', 'schedule', 'schedule_board', -6.43, 13.5, 3.5, 0.06, 1.95, -H, { wall: true, y: 0.85, art: ['schedule', {}] }),
  F('meeting', 'whiteboard', 'whiteboard', -14.37, 13.4, 2.8, 0.06, 1.4, H, { wall: true, y: 0.95, art: ['whiteboard', {}], live: 'ideas' }),
  F('meeting', 'side_meeting', 'sideboard', -8.2, 17.7, 2.2, 0.5, 0.85, P, { color: PAL.oak }),
  F('meeting', 'cookies', 'plate', -8.6, 17.7, 0.3, 0.3, 0.08, P, { on: 'side_meeting', y: 0.85 }),
  F('meeting', 'plant_meeting', 'plant', -13.9, 9.95, 0.55, 0.55, 1.5, 0),
  F('meeting', 'clock_meeting', 'wall_clock', -10.4, 17.97, 0.55, 0.06, 0.55, P, { wall: true, y: 2.3, art: ['clockFace', {}], live: 'clock' }),
  // ---------- ספריית ההקלטות ----------
  ...[-13.2, -10.8, -8.4, -6, -3.6].map((x, i) => F('library', 'wall_shelf_' + (i + 1), 'record_shelves', x, 24.73, 2.3, 0.5, 2.6, P, { label: i, art: ['shelfLabel', { i }] })),
  F('library', 'aisle_1', 'record_shelves', -9.8, 20.2, 2.8, 0.8, 1.9, H, { double: true, label: 5, art: ['shelfLabel', { i: 5 }] }),
  F('library', 'aisle_2', 'record_shelves', -7.2, 20.2, 2.8, 0.8, 1.9, H, { double: true, label: 6, art: ['shelfLabel', { i: 6 }] }),
  F('library', 'listen_desk', 'listening_desk', -1.4, 18.9, 1.8, 0.85, 0.78, 0, { color: PAL.oak }),
  F('library', 'turntable', 'turntable', -1.75, 18.9, 0.48, 0.4, 0.16, 0, { on: 'listen_desk', y: 0.78, art: ['recordLabel', { i: 0 }], live: 'listen' }),
  F('library', 'phones_lib', 'headphones', -1.05, 18.95, 0.2, 0.2, 0.08, 0, { on: 'listen_desk', y: 0.78 }),
  F('library', 'chair_lib', 'chair', -1.4, 19.75, 0.55, 0.55, 0.92, P, { color: PAL.amber }),
  F('library', 'sort_table', 'sort_table', -3.9, 21.7, 2.2, 1, 0.8, 0, { color: PAL.walnut }),
  F('library', 'sort_pile', 'record_pile', -4.5, 21.7, 0.34, 0.34, 0.14, 0, { on: 'sort_table', y: 0.8, live: 'sort' }),
  F('library', 'sort_bins', 'record_bins', -3.5, 21.75, 1.1, 0.4, 0.22, 0, { on: 'sort_table', y: 0.8, bins: 3, live: 'sort' }),
  F('library', 'ladder', 'ladder', -9.6, 24.22, 0.5, 0.45, 2.5, P),
  F('library', 'gramophone', 'gramophone', 1.5, 24.4, 0.8, 0.8, 1.45, P),
  F('library', 'selector', 'station_selector', 1.93, 19.6, 1.1, 0.14, 0.8, -H, { wall: true, y: 1.1, art: ['stationDial', {}], live: 'station' }),
  // ---------- מחסן הציוד ----------
  F('store', 'rack_store_1', 'steel_rack', 14.05, 20.7, 2.4, 0.6, 2.3, -H, { fill: 'boxes' }),
  F('store', 'rack_store_2', 'steel_rack', 14.05, 23.5, 2.4, 0.6, 2.3, -H, { fill: 'gear' }),
  F('store', 'crate_1', 'crate', 3.1, 19.1, 1.1, 1.1, 1.1, 0, { art: ['crateLabel', { i: 0 }] }),
  F('store', 'crate_2', 'crate', 4.35, 18.95, 1, 0.8, 0.7, 0, { art: ['crateLabel', { i: 1 }] }),
  F('store', 'crate_3', 'crate', 3.1, 19.05, 0.8, 0.8, 0.6, 0.2, { on: 'crate_1', y: 1.1, art: ['crateLabel', { i: 2 }] }),
  F('store', 'spk_choir_1', 'speaker_tall', 4.6, 24.4, 0.65, 0.6, 1.3, P, { choir: true, art: ['crateLabel', { i: 3 }] }),
  F('store', 'spk_choir_2', 'speaker_tall', 5.6, 24.4, 0.65, 0.6, 1.3, P, { choir: true, art: ['crateLabel', { i: 3 }] }),
  F('store', 'spk_test', 'speaker_tall', 8.4, 18.85, 0.7, 0.6, 1.15, 0, { live: 'speaker' }),
  F('store', 'tripods', 'tripod_stack', 10, 18.85, 0.8, 0.6, 1.5, 0),
  F('store', 'cable_wall', 'cable_hooks', 6.3, 18.47, 2.2, 0.14, 1.2, 0, { wall: true, y: 1 }),
  F('store', 'drum', 'cable_drum', 11.6, 24.4, 0.8, 0.8, 0.8, 0.4),
  F('store', 'dolly', 'hand_truck', 2.95, 24.3, 0.6, 0.7, 1.2, 2.4),
];

/* התעודות על קירות המבואה: 8 משמאל לדלת הישיבות ו-4 על הקיר המערבי */
export const CERT_SPOTS = [];
for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) CERT_SPOTS.push({ x: -13.75 + c * 1.12, z: 8.97, y: 1.3 + (1 - r) * 0.78, w: 0.9, h: 0.64, ry: P });
for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) CERT_SPOTS.push({ x: -14.37, z: 6.5 + c * 1.12, y: 1.3 + (1 - r) * 0.78, w: 0.9, h: 0.64, ry: H });

/* כתמי אור אפויים (בלי מנורות חיות): x, z, רדיוס, צבע, חוזק */
export const POOLS = [
  ['lobby', 0, 2, 2.2, '#fff0cf', 0.5], ['lobby', -5.6, 3.6, 2.2, '#ffe2ae', 0.6], ['lobby', -12, 3.2, 2.4, '#ffdba0', 0.55], ['lobby', -12, 7.6, 2.2, '#fff3d8', 0.6], ['lobby', 1.4, 3.8, 1.6, '#bfe9ff', 0.45], ['lobby', -1.5, 7.8, 3, '#ffe9c4', 0.4],
  ['studio', -0.8, 14.4, 3, '#ffd596', 0.95], ['studio', 1.6, 12.6, 1.4, '#ffd596', 0.6], ['studio', -3.2, 12.6, 1.4, '#ffd596', 0.5], ['studio', -0.8, 17.4, 2.2, '#7fd4ff', 0.55], ['studio', -5, 14.7, 1.8, '#ffe4b8', 0.5],
  ['tech', 8, 12.8, 2.2, '#8fd0ff', 0.55], ['tech', 13, 12.4, 1.6, '#9fffc8', 0.3], ['tech', 10, 17, 1.6, '#ffe2ae', 0.7],
  ['booth', 11.6, 4.2, 1.9, '#ffd596', 0.8], ['booth', 7.6, 3.6, 1.9, '#fff0cf', 0.55], ['booth', 5.4, 1.8, 1.7, '#fff0cf', 0.5], ['booth', 8.5, 7.6, 2, '#dff2ff', 0.35],
  ['meeting', -10.4, 13.4, 2.8, '#fff0cf', 0.8], ['meeting', -7.2, 13.5, 1.8, '#fff6e2', 0.55],
  ['library', -1.4, 19.3, 1.8, '#ffd596', 0.85], ['library', -3.9, 21.7, 1.9, '#ffe2ae', 0.7], ['library', -8.5, 23.4, 3, '#ffe2ae', 0.45],
  ['store', 8.5, 21.6, 3, '#eef4f4', 0.55], ['store', 5.1, 23.4, 1.6, '#fff0cf', 0.5],
].map(([room, x, z, r, color, k]) => ({ room, x, z, r, color, k }));

/* אנשים. pose — מה הדמות עושה; seat — על איזה כיסא; spots — עובר בין נקודות (sec שניות בכל אחת). hands — מה ביד */
export const PEOPLE = [
  { id: 'mordechai', char: 'mordechai', room: 'studio', x: -0.8, z: 15.2, ry: P, seat: 'chair_host', pose: 'host', does: 'מדבר למיקרופון כשיש שידור, ומסדר דפים כשאין', wears: ['headphones'] },
  { id: 'technician', look: 'man', name: 'הטכנאי', room: 'tech', x: 8.6, z: 12.2, ry: -H, seat: 'chair_tech', pose: 'faders', does: 'מזיז מחוונים ומציץ באולפן' },
  { id: 'reception', look: 'man', name: 'איש הקבלה', room: 'lobby', x: -6.75, z: 3.4, ry: H, pose: 'greet', does: 'עונה לטלפון ורושם במחברת', hands: 'phone' },
  { id: 'father', look: 'man', name: 'אבא שבא לבקר', room: 'lobby', ry: 0, pose: 'point', does: 'מראה לילד את האולפן', spots: [{ room: 'lobby', x: -4.6, z: 8.1, ry: 0, sec: 40 }, { room: 'lobby', x: -11, z: 6.6, ry: 0, sec: 25 }, { room: 'booth', x: 6, z: 2, ry: P, sec: 30 }] },
  { id: 'child', look: 'boy', name: 'הילד', room: 'lobby', ry: 0, pose: 'wave', does: 'מנופף למרדכי דרך הזכוכית', spots: [{ room: 'lobby', x: -3.9, z: 8.2, ry: 0, sec: 40 }, { room: 'lobby', x: -10.3, z: 6.8, ry: 0, sec: 25 }, { room: 'booth', x: 5.2, z: 2, ry: P, sec: 30 }] },
  { id: 'operator', look: 'bachur', name: 'מפעיל ההקלטות', room: 'booth', x: 6.95, z: 3.6, ry: H, seat: 'chair_rec', pose: 'type', does: 'מכוון את מכשיר ההקלטה' },
  { id: 'editor_1', look: 'man', name: 'העורך', room: 'meeting', x: -11.35, z: 12.3, ry: H, seat: 'seat_1', pose: 'write', does: 'כותב את מהדורת הערב' },
  { id: 'editor_2', look: 'bachur', name: 'עורך המשנה', room: 'meeting', x: -9.45, z: 13.4, ry: -H, seat: 'seat_5', pose: 'argue', does: 'מתווכח על מקום של פסיק', hands: 'pen' },
  { id: 'librarian', look: 'old', name: 'הספרן', room: 'library', x: -3.9, z: 22.75, ry: P, pose: 'sort', does: 'ממיין תקליטים ומנגב אבק', hands: 'record' },
  { id: 'storeman', look: 'man', name: 'המחסנאי', room: 'store', x: 10.4, z: 21.6, ry: P, pose: 'coil', does: 'מגלגל כבל סביב היד', hands: 'cable' },
];
/* מי מצויר מכל חדר (עד 8 דמויות יחד): החדר עצמו, ומה שרואים דרך הזכוכית */
export const SEES = { lobby: ['lobby', 'studio'], booth: ['booth', 'tech'], studio: ['studio', 'lobby', 'tech'], tech: ['tech', 'studio', 'booth'], meeting: ['meeting'], library: ['library'], store: ['store'] };

/* פעולות: at — איפה עומדים (ry — לאן מסתכלים), item — החפץ, seat — יושבים עליו */
export const ACTIONS = [
  { id: 'quiz', room: 'lobby', item: 'quiz_desk', at: { x: 1.6, z: 3.8, ry: H }, label: 'חידון "קול העיר"' },
  { id: 'certs', room: 'lobby', item: 'certs', at: { x: -12, z: 7.4, ry: 0 }, label: 'לקרוא את התעודות' },
  { id: 'ask', room: 'lobby', item: 'desk_front', at: { x: -4.5, z: 3.6, ry: -H }, label: 'לשאול את איש הקבלה' },
  { id: 'old_radio', room: 'lobby', item: 'radio_old', at: { x: -7.2, z: 7.7, ry: 0 }, label: 'הרדיו הישן' },
  { id: 'record', room: 'booth', item: 'mic_booth', at: { x: 11.65, z: 4.2, ry: -H }, label: 'להקליט ברכה' },
  { id: 'cards', room: 'booth', item: 'board_cards', at: { x: 5.6, z: 1.4, ry: P }, label: 'הברכות ששודרו' },
  { id: 'guest', room: 'studio', item: 'chair_guest', at: { x: 2.35, z: 12.2, ry: -0.76 }, seat: 'chair_guest', label: 'לשבת בכיסא האורח' },
  { id: 'photos', room: 'studio', item: 'photos', at: { x: -4.7, z: 14.7, ry: -H }, label: 'קיר התמונות' },
  { id: 'rope', room: 'studio', item: 'rope_nahum', at: { x: -3.1, z: 17, ry: 0 }, label: 'החבל במסגרת' },
  { id: 'mixer', room: 'tech', item: 'console', at: { x: 8.75, z: 13, ry: -H }, label: 'לכוון את הקונסולה' },
  { id: 'reels', room: 'tech', item: 'reel_deck', at: { x: 13, z: 15, ry: H }, label: 'סליל השידורים' },
  { id: 'schedule', room: 'meeting', item: 'schedule', at: { x: -7.6, z: 13.5, ry: H }, label: 'לוח השידורים' },
  { id: 'ideas', room: 'meeting', item: 'whiteboard', at: { x: -13.3, z: 13.4, ry: -H }, label: 'להציע רעיון לתוכנית' },
  { id: 'listen', room: 'library', item: 'turntable', at: { x: -2.35, z: 19.85, ry: P }, seat: 'chair_lib', label: 'להאזין להקלטה' },
  { id: 'sort', room: 'library', item: 'sort_table', at: { x: -3.9, z: 20.65, ry: 0 }, label: 'לעזור לספרן למיין' },
  { id: 'station', room: 'library', item: 'selector', at: { x: 1, z: 19.6, ry: H }, label: 'לבחור מה מתנגן ברדיו' },
  { id: 'speaker', room: 'store', item: 'spk_test', at: { x: 8.4, z: 19.9, ry: P }, label: 'לבדוק את הרמקול' },
  { id: 'cargo', room: 'store', item: 'cargo', at: { x: 8.5, z: 24, ry: 0 }, label: 'דלת המשא' },
];

/* עוגנים לסיפור. stand — לאן הולכים ברגל כשהעוגן עצמו הוא כיסא */
export const ANCHORS = {
  radio_door: { room: 'lobby', x: 0, z: 1.6, y: 0, ry: 0, note: 'פנימה מהכניסה, מול הזכוכית' },
  studio_window: { room: 'lobby', x: -0.8, z: 8, y: 0, ry: 0, note: 'מול הזכוכית: מרדכי באמצע, הנורה מעליו' },
  studio_guest: { room: 'studio', x: 1.6, z: 12.6, y: 0, ry: -0.76, seat: 'chair_guest', stand: { x: 2.35, z: 12.2 }, note: 'כיסא האורח. רואים את מרדכי ואת לוח הטלפון' },
  mordechai_mic: { room: 'studio', x: -0.8, z: 15.2, y: 0, ry: P, seat: 'chair_host', stand: { x: -0.8, z: 16.1 }, note: 'המקום של מרדכי. לפני שמציבים אותו: host_hidden = true' },
  tech_desk: { room: 'tech', x: 8.75, z: 13, y: 0, ry: -H, note: 'ליד הקונסולה, מול החלון לאולפן' },
  record_booth: { room: 'booth', x: 11.65, z: 4.2, y: 0, ry: -H, note: 'בתוך התא האקוסטי, מול המיקרופון' },
  store_speakers: { room: 'store', x: 5.1, z: 23.2, y: 0, ry: 0, items: ['spk_choir_1', 'spk_choir_2'], note: 'שני הרמקולים של המקהלה (משימה 29)' },
};

/* מבטים: העין והנקודה שמסתכלים אליה */
export const VIEWS = {
  opening: { eye: [0, 1.65, 1.2], look: [-0.8, 1.35, 15.2], sees: ['mordechai', 'lamp_studio', 'logo_back'] },
  guest: { eye: [1.6, 1.2, 12.6], look: [-0.8, 1.2, 15.2], sees: ['mordechai', 'phones_panel', 'lamp_studio'] },
};

/* פקודות מבחוץ (מכונות הסיפור): state = command(state, id, value, t) ב-radio_logic.js. כולן מתאפסות ביציאה מהמבנה */
export const COMMANDS = {
  on_air: { values: 'true / false / null', note: 'כופה את נורת "בשידור"; null — חזרה למצב האמיתי של התחנה' },
  host_hidden: { values: 'true / false', note: 'המשימה מציבה את מרדכי בעצמה: הדמות הקבועה מפנה את המקום' },
  phones_blink: { values: '0..6', note: 'כמה נורות מהבהבות בלוח הטלפון; 0 מכבה' },
};
