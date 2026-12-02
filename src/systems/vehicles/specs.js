// כלי רכב — טבלת הדגמים: המידות האמיתיות (במטרים, מהמחצבה: quarry/vehicles — carDims / BOAT_T / BOAT_PARTS, בלי ×1.125),
// והפרמטרים לנהיגה (מסה, הספק, מהירות מרבית, הנעה, אחיזה, הילוכים). המידות הועתקו מהמחצבה (מערכת לא מייבאת מחוץ לתיקייה שלה).
// d — המידות: L,W,H, wb (בין הסרנים), of (בליטה קדמית), hood/ws/roof/rw/trunk (אורכים מהחרטום), nose/belt/tail/gc (גבהים), wd (קוטר גלגל).
// ds — העיצוב: zf/pf, zr/pr (עיגול החרטום/הזנב במבט מלמעלה), fl (קשתות), hl/gr/tl (פנסים, גריל, פנסי זנב), feat (פרטים).

export const PALETTE = {
  red: '#C8312B', blue: '#2F7FD1', pearl: '#F1F1EE', black: '#15181C', silver: '#AEB4BA', yellow: '#F5B700',
  seagreen: '#1F8A70', orange: '#E06A1A', bordeaux: '#6E1F2B', teal: '#2AA6B8', graphite: '#4A4F55', cream: '#E9DFC8',
};
const P = PALETTE;
const CITY = [P.pearl, P.silver, P.black, P.graphite, P.red, P.blue, P.pearl, P.silver, P.teal, P.bordeaux, P.cream, P.seagreen];

// kind: car | bus | truck | boat · drive: rwd | fwd | awd · power: קו"ט · vmax: מ"ש · mu: אחיזה · gears: מספר הילוכים (1 — חשמלית)
const T = {
  hatch: {
    q: 'VH-HB-03', name: 'עירונית', kind: 'car', seats: 4, mass: 1250, power: 100, vmax: 57, drive: 'fwd', mu: 1.16, gears: 6, colors: [P.red, P.yellow, P.teal, P.pearl, P.blue, P.cream],
    d: { L: 4, W: 1.73, H: 1.43, wb: 2.57, of: 0.78, hood: 0.95, ws: 0.72, roof: 1.7, rw: 0.33, trunk: 0.3, nose: 0.72, belt: 0.98, tail: 0.95, gc: 0.14, wd: 0.63 },
    ds: { zf: 0.11, pf: 2.6, zr: 0.07, pr: 4.2, fl: 0.9, hl: 'round', gr: 'oval', tl: 'L', doors: 4, rim: 'twin5', feat: ['roofContrast'] },
  },
  sedan: {
    q: 'VH-SD-02', name: 'משפחתית', kind: 'car', seats: 5, mass: 1500, power: 150, vmax: 58, drive: 'fwd', mu: 1.12, gears: 6, colors: CITY,
    d: { L: 4.8, W: 1.85, H: 1.45, wb: 2.8, of: 0.95, hood: 1.42, ws: 0.62, roof: 1.52, rw: 0.42, trunk: 0.82, nose: 0.72, belt: 0.97, tail: 1, gc: 0.15, wd: 0.67 },
    ds: { zf: 0.13, pf: 3.1, zr: 0.09, pr: 3.6, fl: 0.7, hl: 'slim', gr: 'wide', tl: 'line', doors: 4, rim: 'alloy', feat: ['fin'] },
  },
  jeep: {
    q: 'VH-SU-06', name: 'ג׳יפ', kind: 'car', seats: 5, mass: 2000, power: 125, vmax: 45, drive: 'awd', mu: 1.06, gears: 5, colors: [P.seagreen, P.cream, P.graphite, P.orange, P.pearl],
    d: { L: 4.64, W: 1.79, H: 2, wb: 2.794, of: 0.696, hood: 1.15, ws: 0.319, roof: 2.852, rw: 0.048, trunk: 0.271, nose: 1.1, belt: 1.3, tail: 1.3, gc: 0.25, wd: 0.81 },
    ds: { zf: 0.04, pf: 8, zr: 0.03, pr: 9, fl: 0.6, hl: 'round', gr: 'ribs', tl: 'vert', doors: 4, tumble: 0.05, rim: 'offroad', feat: ['roofContrast', 'spare', 'cladding', 'rails'] },
    doors: [[2.562, 3.441, 0.45, 1.88], [1.692, 2.523, 0.45, 1.88]],
  },
  pickup: {
    q: 'VH-PK-02', name: 'טנדר', kind: 'car', seats: 5, mass: 2100, power: 130, vmax: 48.6, drive: 'awd', mu: 1.06, gears: 6, colors: [P.pearl, P.silver, P.graphite, P.bordeaux, P.blue],
    d: { L: 5.33, W: 1.86, H: 1.82, wb: 3.08, of: 0.918, hood: 1.402, ws: 0.543, roof: 1.53, rw: 0.099, trunk: 1.757, nose: 1.02, belt: 1.22, tail: 1.18, gc: 0.23, wd: 0.78, floor: 0.88 },
    ds: { zf: 0.08, pf: 5, zr: 0.03, pr: 8, fl: 1.7, hl: 'rect', gr: 'big', tl: 'vert', doors: 4, tumble: 0.09, rim: 'offroad', feat: ['tonneau', 'cladding'] },
  },
  sport: {
    q: 'VH-SP-01', name: 'ספורט', kind: 'car', seats: 2, mass: 1550, power: 375, vmax: 86, drive: 'rwd', mu: 1.3, gears: 6, colors: [P.red, P.yellow, P.graphite, P.black, P.blue, P.seagreen],
    d: { L: 4.47, W: 1.94, H: 1.27, wb: 2.682, of: 0.854, hood: 1.689, ws: 0.795, roof: 0.596, rw: 0.795, trunk: 0.596, nose: 0.635, belt: 0.913, tail: 0.943, gc: 0.11, wd: 0.7 },
    ds: { zf: 0.2, pf: 2.3, zr: 0.12, pr: 2.9, fl: 1.9, hl: 'slim', gr: 'intakes', tl: 'line', doors: 2, tumble: 0.24, rim: 'sport', feat: ['stripes', 'spoiler', 'quad'] },
    doors: [[1.44, 2.732, 0.258, 1.21]],
  },
  wedge: {
    q: 'VH-SP-05', name: 'מכונית־על "טריז"', kind: 'car', seats: 2, mass: 1600, power: 520, vmax: 94, drive: 'awd', mu: 1.42, gears: 6, colors: ['#8fd31a', '#ff6d10', '#ffc40c'],
    d: { L: 4.78, W: 2, H: 1.13, wb: 2.7, of: 1.1, hood: 1.12, ws: 1, roof: 0.62, rw: 1.3, trunk: 0.74, nose: 0.4, belt: 0.8, tail: 0.96, gc: 0.11, wd: 0.69 },
    ds: { zf: 0.13, pf: 2.5, zr: 0.07, pr: 2.2, fl: 1.25, hl: 'slim', gr: 'intakes', tl: 'line', doors: 2, tumble: 0.3, rim: 'sport', feat: ['wing', 'sideIntake', 'centerExhaust', 'superFront', 'diffuser'] },
    doors: [[1.98, 3.26, 0.16, 1.1]],
  },
  comet: {
    q: 'VH-SP-06', name: 'מכונית־על "שביט"', kind: 'car', seats: 2, mass: 1450, power: 480, vmax: 91.7, drive: 'rwd', mu: 1.36, gears: 6, colors: ['#4fb8e6', '#c8102e', '#6a34c4', '#202328'],
    d: { L: 4.8, W: 1.98, H: 1.06, wb: 2.82, of: 1, hood: 1.3, ws: 0.8, roof: 0.45, rw: 0.6, trunk: 1.65, nose: 0.34, belt: 0.64, tail: 0.72, gc: 0.1, wd: 0.66 },
    ds: { zf: 0.17, pf: 2.6, zr: 0.16, pr: 2, fl: 1.5, hl: 'slim', gr: 'none', tl: 'line', doors: 2, tumble: 0.32, rim: 'sport', feat: ['fin', 'sideIntake', 'lightLine', 'superFront', 'diffuser', 'spoiler'] },
    doors: [[2.25, 3.38, 0.16, 1.02]],
  },
  suv: {
    q: 'VH-SU-02', name: 'רכב שטח', kind: 'car', seats: 7, mass: 1900, power: 180, vmax: 55.5, drive: 'awd', mu: 1.1, gears: 6, colors: CITY,
    d: { L: 4.81, W: 1.9, H: 1.7, wb: 2.826, of: 0.922, hood: 1.202, ws: 0.651, roof: 2.425, rw: 0.23, trunk: 0.301, nose: 0.929, belt: 1.087, tail: 1.067, gc: 0.2, wd: 0.74 },
    ds: { zf: 0.09, pf: 4.6, zr: 0.05, pr: 5.5, fl: 1.5, hl: 'rect', gr: 'big', tl: 'vert', doors: 4, tumble: 0.12, rim: 'twin5', feat: ['rails', 'cladding'] },
  },
  minivan: {
    q: 'VH-MV-02', name: 'מיניוואן', kind: 'car', seats: 7, mass: 1600, power: 110, vmax: 52.8, drive: 'fwd', mu: 1.06, gears: 6, colors: CITY,
    d: { L: 4.53, W: 1.83, H: 1.66, wb: 2.754, of: 0.87, hood: 0.844, ws: 0.906, roof: 2.309, rw: 0.195, trunk: 0.275, nose: 0.85, belt: 1.008, tail: 0.988, gc: 0.15, wd: 0.68 },
    ds: { zf: 0.1, pf: 3.4, zr: 0.04, pr: 6, fl: 0.6, hl: 'wrap', gr: 'wide', tl: 'vert', doors: 4, tumble: 0.1, rim: 'alloy', feat: ['pano'] },
  },
  luxury: {
    q: 'VH-PR-02', name: 'יוקרה', kind: 'car', seats: 5, mass: 2050, power: 320, vmax: 69.4, drive: 'rwd', mu: 1.18, gears: 6, colors: [P.black, P.silver, P.graphite, P.pearl, P.bordeaux],
    d: { L: 5.15, W: 1.92, H: 1.48, wb: 3.13, of: 0.959, hood: 1.565, ws: 0.666, roof: 1.666, rw: 0.454, trunk: 0.798, nose: 0.73, belt: 0.99, tail: 1.03, gc: 0.14, wd: 0.7 },
    ds: { zf: 0.14, pf: 3, zr: 0.1, pr: 3.4, fl: 0.8, hl: 'split', gr: 'big', tl: 'line', doors: 4, rim: 'multi', feat: ['pano', 'chromeLine'] },
  },
  ev: {
    q: 'VH-SD-06', name: 'חשמלית', kind: 'car', seats: 5, mass: 1850, power: 300, vmax: 62.5, drive: 'awd', mu: 1.2, gears: 1, ev: true, colors: [P.pearl, P.black, P.silver, P.blue, P.red],
    d: { L: 4.72, W: 1.85, H: 1.44, wb: 2.871, of: 0.855, hood: 1.052, ws: 1.003, roof: 1.298, rw: 0.698, trunk: 0.669, nose: 0.66, belt: 0.95, tail: 0.98, gc: 0.14, wd: 0.67 },
    ds: { zf: 0.15, pf: 2.5, zr: 0.09, pr: 3.2, fl: 0.7, hl: 'slim', gr: 'none', tl: 'L', doors: 4, rim: 'aero', feat: ['glassRoof'] },
    doors: [[2.576, 3.619, 0.29, 1.38], [1.593, 2.537, 0.29, 1.38]],
  },
  oldpickup: {
    q: 'VH-GV-01', name: 'הטנדר הישן', kind: 'car', seats: 2, mass: 1900, power: 110, vmax: 41.7, drive: 'rwd', mu: 0.98, gears: 4, colors: ['#2c62a6'],
    d: { L: 4.98, W: 2, H: 1.78, wb: 2.97, of: 0.86, hood: 1.56, ws: 0.3, roof: 0.76, rw: 0.08, trunk: 2.28, nose: 1.08, belt: 1.2, tail: 1.12, gc: 0.22, wd: 0.72, floor: 0.78 },
    ds: { zf: 0.06, pf: 3.2, zr: 0.025, pr: 7, fl: 1.2, hl: 'round', gr: 'ribs', tl: 'round', doors: 2, tumble: 0.06, rim: 'steel', feat: ['oldCargo', 'chromeBumpers', 'whiteRoof'] },
    doors: [[2.28, 3.3, 0.38, 1.74]],
  },
  // ---- שירות ----
  taxi: {
    q: 'VS-TX-01', name: 'מונית', kind: 'car', seats: 5, mass: 1550, power: 140, vmax: 55.5, drive: 'fwd', mu: 1.1, gears: 6, colors: [P.yellow], livery: 'taxi',
    d: { L: 4.8, W: 1.85, H: 1.45, wb: 2.8, of: 0.95, hood: 1.42, ws: 0.62, roof: 1.52, rw: 0.42, trunk: 0.82, nose: 0.72, belt: 0.97, tail: 1, gc: 0.15, wd: 0.67 },
    ds: { zf: 0.13, pf: 3.1, zr: 0.09, pr: 3.6, fl: 0.7, hl: 'rect', gr: 'slit', tl: 'line', doors: 4, rim: 'van', feat: ['taxiSign'] },
  },
  police: {
    q: 'VS-PL-01', name: 'ניידת', kind: 'car', seats: 5, mass: 1700, power: 270, vmax: 68, drive: 'rwd', mu: 1.22, gears: 6, colors: [P.pearl], livery: 'police', siren: true,
    d: { L: 4.9, W: 1.86, H: 1.47, wb: 2.85, of: 0.96, hood: 1.45, ws: 0.63, roof: 1.55, rw: 0.43, trunk: 0.84, nose: 0.73, belt: 0.98, tail: 1, gc: 0.15, wd: 0.67 },
    ds: { zf: 0.13, pf: 3.1, zr: 0.09, pr: 3.6, fl: 0.7, hl: 'slim', gr: 'wide', tl: 'line', doors: 4, rim: 'alloy', feat: ['pushguard', 'beacon'] },
  },
  ambulance: {
    q: 'VS-AM-01', name: 'אמבולנס', kind: 'car', seats: 4, mass: 3500, power: 140, vmax: 44.4, drive: 'rwd', mu: 1.02, gears: 6, colors: [P.pearl], livery: 'ambulance', siren: true,
    d: { L: 6.4, W: 2.25, H: 2.75, wb: 3.594, of: 0.935, hood: 0.788, ws: 0.729, roof: 4.775, rw: 0, trunk: 0.108, nose: 1, belt: 1.15, tail: 1.12, gc: 0.2, wd: 0.7, cab: 1.28 },
    ds: { zf: 0.06, pf: 5.5, zr: 0.03, pr: 9, fl: 0.5, hl: 'rect', gr: 'slit', tl: 'vert', doors: 2, tumble: 0.04, rim: 'van', feat: ['beacon', 'vanBox'] },
  },
  firetruck: {
    q: 'VS-FR-01', name: 'כבאית', kind: 'truck', seats: 6, mass: 14000, power: 300, vmax: 32, drive: 'rwd', mu: 0.95, gears: 6, colors: ['#C41E1E'], livery: 'fire', siren: true,
    d: { L: 9.5, W: 2.5, H: 3.3, wb: 4.8, of: 1.4, hood: 0.3, ws: 0.35, roof: 2.3, rw: 0.02, trunk: 6.53, nose: 1.4, belt: 1.55, tail: 1.4, gc: 0.28, wd: 0.95, box: 3.3 },
    ds: { zf: 0.05, pf: 6.5, zr: 0.02, pr: 10, fl: 0.4, hl: 'quad', gr: 'ribs', tl: 'vert', doors: 4, tumble: 0.03, rim: 'truck', feat: ['beacon', 'ladder'] },
  },
  bus: {
    q: 'BUS-01', name: 'אוטובוס', kind: 'bus', seats: 60, mass: 12000, power: 220, vmax: 26.4, drive: 'rwd', mu: 0.95, gears: 6, colors: [P.seagreen, P.blue, P.teal], livery: 'bus',
    d: { L: 12, W: 2.55, H: 3.1, wb: 5.9, of: 2.7, hood: 0.05, ws: 0.3, roof: 11.55, rw: 0.05, trunk: 0.05, nose: 0.95, belt: 1.05, tail: 3, gc: 0.3, wd: 1 },
    ds: { zf: 0.018, pf: 6, zr: 0.012, pr: 8, fl: 0.3, hl: 'rect', gr: 'slit', tl: 'vert', doors: 3, tumble: 0.025, rim: 'bus', feat: ['busDoors', 'destination'] },
  },
  truck: {
    q: 'VS-DL-02', name: 'משאית', kind: 'truck', seats: 2, mass: 7500, power: 180, vmax: 30.5, drive: 'rwd', mu: 0.95, gears: 6, colors: [P.pearl, P.blue, P.red, P.orange], livery: 'box',
    d: { L: 8, W: 2.5, H: 3.4, wb: 4.533, of: 1.156, hood: 0.178, ws: 0.284, roof: 1.422, rw: 0.018, trunk: 6.098, nose: 1.381, belt: 1.541, tail: 1.381, gc: 0.26, wd: 0.95, box: 3.4 },
    ds: { zf: 0.05, pf: 6.5, zr: 0.02, pr: 10, fl: 0.4, hl: 'rect', gr: 'slit', tl: 'vert', doors: 2, tumble: 0.03, rim: 'truck', feat: ['cargoBox'] },
  },
  tow: {
    q: 'VS-TW-01', name: 'גרר', kind: 'truck', seats: 2, mass: 5000, power: 170, vmax: 36, drive: 'rwd', mu: 1.0, gears: 6, colors: [P.orange, P.yellow, P.pearl], tow: true,
    d: { L: 6.8, W: 2.3, H: 2.6, wb: 3.778, of: 0.982, hood: 0.68, ws: 0.34, roof: 0.831, rw: 0.023, trunk: 4.926, nose: 1.156, belt: 1.329, tail: 1.059, gc: 0.25, wd: 0.95 },
    ds: { zf: 0.05, pf: 6.5, zr: 0.02, pr: 10, fl: 0.4, hl: 'rect', gr: 'ribs', tl: 'vert', doors: 2, tumble: 0.03, rim: 'truck', feat: ['flatdeck', 'beaconAmber'] },
  },
  // ---- סירות (BOAT_T / BOAT_PARTS; ציר הסירה: x לאורך (+ לחרטום), y לרוחב, z למעלה מקו המים) ----
  motorboat: {
    q: 'SH-MB-01', name: 'סירת מנוע', kind: 'boat', seats: 6, mass: 1300, power: 160, vmax: 21, drive: 'rwd', mu: 1, gears: 1, colors: ['#f6f6f2', '#1d6fa5', '#c8312b'],
    b: { L: 6, B: 2.5, fb: 1, draft: 0.45, shape: { bow: 0.36, stern: 0.06, tr: 0.88, sheer: 0.3 }, lv: { hull: '#f6f6f2', stripe: '#1d6fa5', deck: '#d8c9a8', boot: '#1d3a63' } },
    parts: [
      { k: 'box', x0: 0.12, x1: 1.8, y0: -0.75, y1: 0.75, z0: 1, z1: 1.5, col: '#f6f6f2', top: '#f6f6f2' },
      { k: 'glass', x0: 0, x1: 0.6, y0: -1, y1: 1, z0: 1, z1: 1.9 },
      { k: 'box', x0: -0.423, x1: -0.057, y0: -0.725, y1: -0.125, z0: 1, z1: 1.45, col: '#f2efe6', top: '#e8e2d4' },
      { k: 'box', x0: -0.423, x1: -0.057, y0: 0.125, y1: 0.725, z0: 1, z1: 1.45, col: '#f2efe6', top: '#e8e2d4' },
      { k: 'box', x0: -2.16, x1: -1.08, y0: -0.95, y1: 0.95, z0: 1, z1: 1.42, col: '#f2efe6', top: '#e8e2d4' },
      { k: 'motor', x: -3 }, { k: 'rail', f0: 0.62, f1: 1, h: 0.7 }, { k: 'ring', x: -2.4, y: 1.05, z: 1.6 }, { k: 'flag', x: -2, y: 0, z: 1.3 },
    ],
    nav: { mast: [-2.52, 0, 2.6], side: [1.92, 0.9, 1.3], stern: [-3, 0, 1.4] },
  },
  yacht: {
    q: 'SH-YT-01', name: 'יאכטה', kind: 'boat', seats: 12, mass: 30000, power: 1500, vmax: 15, drive: 'rwd', mu: 1, gears: 1, colors: ['#f6f8fa', '#24497a'],
    b: { L: 20, B: 5.3, fb: 2.1, draft: 1.3, shape: { bow: 0.3, stern: 0.05, tr: 0.84, sheer: 0.6, bp: 1.7, bq: 0.62 }, lv: { hull: '#f6f8fa', stripe: '#24497a', deck: '#c9a77a', boot: '#24497a' } },
    parts: [
      { k: 'box', x0: -6.4, x1: 4, y0: -2.12, y1: 2.12, z0: 2.1, z1: 4.1, col: '#fbfcfd', band: [2.75, 3.75] },
      { k: 'box', x0: -5.2, x1: 2.8, y0: -1.908, y1: 1.908, z0: 4.1, z1: 5.9, col: '#fbfcfd', top: '#eef1f3', band: [4.6, 5.6] },
      { k: 'glass', x0: 4, x1: 5, y0: -1.908, y1: 1.908, z0: 2.1, z1: 4 },
      { k: 'box', x0: -3.8, x1: -1.8, y0: -1.59, y1: 1.59, z0: 5.9, z1: 6.15, col: '#f4f6f8', top: '#e4e8ea' },
      { k: 'mast', x: -2.8, y: 0, z0: 6.15, z1: 8.5, w: 0.8, col: '#e8ecee', radar: 0.742 },
      { k: 'box', x0: -6, x1: -4.2, y0: -1.272, y1: 1.272, z0: 4.15, z1: 4.7, col: '#f2efe6', top: '#e8e2d4' },
      { k: 'flat', x0: -11.2, x1: -10, w: 2.1, z: 0.45, col: '#c9a77a' }, { k: 'flat', x0: -9.4, x1: -6.4, w: 1.86, z: 2.13, col: '#c49a66' },
      { k: 'tender', x: -6.8, len: 2.6 }, { k: 'rail', f0: 0.08, f1: 0.98, h: 1 }, { k: 'ring', x: -8.4, y: 2.12, z: 2.9 }, { k: 'flag', x: -11, y: 0, z: 0.9 },
    ],
    nav: { mast: [-2.8, 0, 8.5], side: [4, 2.12, 3.9], stern: [-10, 0, 2.7] },
  },
  fishboat: {
    q: 'SH-FB-01', name: 'סירת דייגים', kind: 'boat', seats: 4, mass: 9000, power: 300, vmax: 8.5, drive: 'rwd', mu: 1, gears: 1, colors: ['#2a5a8a', '#f2f0e8', '#1f8a70'],
    b: { L: 11, B: 3.5, fb: 0.9, draft: 0.9, shape: { bow: 0.34, stern: 0.1, tr: 0.8, sheer: 0.45 }, lv: { hull: '#2a5a8a', stripe: '#f2f0e8', deck: '#c9a77a', boot: '#7a2a24' } },
    parts: [
      { k: 'box', x0: -0.22, x1: 1.98, y0: -1.05, y1: 1.05, z0: 0.9, z1: 3, col: '#f2ead8', top: '#e8e2d0', band: [2.1, 2.7] },
      { k: 'mast', x: 1.1, y: 0, z0: 3, z1: 6.1, w: 1.1, col: '#d8dcde', yard: 1.05 },
      { k: 'gantry', x: -4.18, w: 1.26, h: 3 },
      { k: 'box', x0: -3, x1: -2.5, y0: -1.17, y1: -0.93, z0: 0.9, z1: 1.65, col: '#5a6268', top: '#6a7278' },
      { k: 'box', x0: -3, x1: -2.5, y0: 0.93, y1: 1.17, z0: 0.9, z1: 1.65, col: '#5a6268', top: '#6a7278' },
      { k: 'hcyl', x: -2.75, z: 1.65, r: 0.6, w: 0.98, col: '#4f6a44', end: '#c43b2f' },
      { k: 'box', x0: 2.31, x1: 3.41, y0: -0.595, y1: 0.595, z0: 0.9, z1: 1.12, col: '#8a7a5a', top: '#a08e68' },
      { k: 'box', x0: 2.64, x1: 2.97, y0: 1.05, y1: 1.33, z0: 0.9, z1: 1.6, col: '#3a4046', top: '#5a6268' },
      { k: 'box', x0: -1.32, x1: -0.99, y0: 0.42, y1: 1.05, z0: 0.9, z1: 1.4, col: '#e07a1f', top: '#f08a2a' },
      { k: 'box', x0: -0.935, x1: -0.605, y0: 0.42, y1: 1.05, z0: 0.9, z1: 1.4, col: '#4a8ac0', top: '#5a9ad0' },
      { k: 'box', x0: -0.55, x1: -0.22, y0: 0.42, y1: 1.05, z0: 0.9, z1: 1.4, col: '#e07a1f', top: '#f08a2a' },
      { k: 'ring', x: 2.09, y: 1.05, z: 2.1 }, { k: 'flag', x: -4.5, y: 0, z: 1.4 },
    ],
    nav: { mast: [1.1, 0, 6.1], side: [1.54, 1.05, 2.7], stern: [-5.5, 0, 1.9] },
  },
};

// ---- הפנסים לפי הדגם (r7-cars2): חריגים מהכלל של lamps.js, במטרים — מהרכב האמיתי שהוא הייחוס ומהנתונים המדויקים של המשחק
// הישן (המקור: quarry/vehicles/lights.js — LAMP_M). hs/ts — סגנון; hc/tc — מרכזי פנסים עגולים (x), hy/ty — גובה המרכז, hr/tr — רדיוס;
// ht/tt — הקצה העליון, hh/th — הגובה, hx0/hx1, tx0/tx1 — הקצוות; ind — איתות עגול נפרד [x, y, r]; gw/gy0/gy1 — הגריל; pf/pr — הלוחיות
export const LAMP = {
  // מיני 5 דלתות: פנסים עגולים גדולים בפינות העליונות (קוטר ~20 ס"מ), פנסים אחוריים אנכיים בפינות
  hatch: { hs: 'round', hc: [0.56], hr: 0.1, ts: 'vert', tx0: 0.6 },
  // לנד רובר דיפנדר (הקלאסי): עגולים 7″ בלוח החזית, האיתות בפינת הכנף, אשכול קטן ונמוך בפינות האחוריות
  jeep: { hc: [0.6], hr: 0.092, hy: 0.93, ind: [0.79, 0.93, 0.04], tt: 1.02, th: 0.32, tx0: 0.66 },
  // טויוטה היילקס: פנסי ארגז אנכיים גבוהים בפינות הארגז
  pickup: { th: 0.4, tx0: 0.7 },
  // מכונית־העל טריז: פנסי Y דקים בחלק העליון של הדופן האחורית (TC_SP05: v 0.46–0.96 מ׳)
  wedge: { ts: 'line', tx0: 0.46, tx1: 0.95, th: 0.1, bar: 0 },
  // הטנדר של סבא (GVAN_DETAIL של המשחק הישן, מ׳): פנס עגול ‎x 0.72, ‏y 0.86, ‏r 0.125; פנס חניה ענבר 0.72 / 0.65 / 0.045;
  // פנס אחורי עגול אחד 0.86 / 0.95 / 0.065; הסורג: חצי רוחב 0.56, ‏0.60–0.98; הפגוש הקדמי 0.40–0.60 (הלוחית בו)
  oldpickup: { hc: [0.72], hy: 0.86, hr: 0.125, ind: [0.72, 0.65, 0.045], tc: [0.86], ty: 0.95, tr: 0.065, gw: 0.56, gy0: 0.6, gy1: 0.98, pf: 0.445 },
  // אוטובוס עירוני: פנסים בפינות התחתונות של החזית
  bus: { ht: 0.86 },
};

// שמות ישנים (הגיבוי, מערכות אחרות) → הדגם
export const ALIAS = { van: 'minivan', hatchback: 'hatch', sports: 'sport', fire: 'firetruck', boat: 'motorboat', fishing: 'fishboat', oldtruck: 'oldpickup',
  // תפקידי הסיפור (missions): הטנדר של זאב, הגרר, מכונית המרוץ, סירת המנוע, הקופה של שוקי
  pickup_old: 'oldpickup', tow_truck: 'tow', race_car: 'wedge', boat_motor: 'motorboat', shuki_coupe: 'sport' };
for (const k of Object.keys(LAMP)) if (T[k] && T[k].ds) T[k].ds.lamp = LAMP[k];
export const TYPES = Object.keys(T);
export const PRIVATE = ['hatch', 'sedan', 'jeep', 'pickup', 'sport', 'wedge', 'comet', 'suv', 'minivan', 'luxury', 'ev', 'oldpickup'];
export const SERVICE = ['taxi', 'police', 'ambulance', 'firetruck', 'bus', 'truck', 'tow'];
export const BOATS = ['motorboat', 'yacht', 'fishboat'];

export function resolveType(type) {
  if (T[type]) return type;
  if (ALIAS[type]) return ALIAS[type];
  return null;
}

// הטבלה המלאה של דגם, עם ערכים נגזרים (מחושב פעם אחת)
const cache = new Map();
// r6-cpu: צורה אחת לכל ה-info (וה-d) ב-V8 — אותם מפתחות באותו סדר לכל הדגמים. קודם {id, ...t} נתן צורה שונה לכל
// סוג (doors, ev, siren, tow…), והגישה ל-info.len/w/kind… בפיזיקה ובציור הייתה מגה־מורפית: כל קריאה של מספר
// עשרוני הקצתה "קופסה" חדשה (~25 ק"ב לצעד ב-stepFull). שדה שאין לדגם — undefined, כמו קודם.
let KEYS = null, DKEYS = null;
function shapeKeys() {
  if (KEYS) return;
  const k = new Set(['id']), dk = new Set();
  for (const t of Object.values(T)) {
    for (const key of Object.keys(t)) k.add(key);
    if (t.d) for (const key of Object.keys(t.d)) dk.add(key);
  }
  KEYS = [...k]; DKEYS = [...dk];
}
export function mkInfo(type) {
  const id = resolveType(type);
  if (!id) return null;
  if (cache.has(id)) return cache.get(id);
  const t = T[id];
  shapeKeys();
  const info = {};
  for (const key of KEYS) info[key] = key === 'id' ? id : t[key];
  if (t.d) { const d = {}; for (const key of DKEYS) d[key] = t.d[key]; info.d = d; }
  info.len = undefined; info.w = undefined; info.h = undefined; info.wb = undefined; info.r = undefined; info.tw = undefined;
  info.zF = undefined; info.zR = undefined; info.track = undefined;
  info.taxiSign = !!(t.ds && Array.isArray(t.ds.feat) && t.ds.feat.includes('taxiSign'));
  if (t.kind === 'boat') {
    info.len = t.b.L; info.w = t.b.B; info.h = (t.b.fb + 1.2); info.wb = t.b.L * 0.6;
  } else {
    const d = t.d;
    info.len = d.L; info.w = d.W; info.h = d.H; info.wb = d.wb;
    info.r = d.wd / 2;
    info.tw = t.tyre || (t.kind === 'car' ? (id === 'sport' || id === 'wedge' || id === 'comet' ? 0.29 : id === 'jeep' || id === 'pickup' || id === 'suv' || id === 'oldpickup' ? 0.27 : id === 'ambulance' ? 0.24 : 0.225) : 0.3);
    info.zF = d.of - d.L / 2; // הסרן הקדמי (z מקומי; החרטום ב-‎-L/2)
    info.zR = d.of + d.wb - d.L / 2;
    info.track = d.W - info.tw - 0.05;
  }
  cache.set(id, info);
  return info;
}
