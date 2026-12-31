// כלי רכב — טבלת הדגמים: המידות האמיתיות (במטרים, מהמחצבה: quarry/vehicles — carDims / BOAT_T / BOAT_PARTS, בלי ×1.125),
// והפרמטרים לנהיגה (מסה, הספק, מהירות מרבית, הנעה, אחיזה, הילוכים). המידות הועתקו מהמחצבה (מערכת לא מייבאת מחוץ לתיקייה שלה).
// d — המידות: L,W,H, wb (בין הסרנים), of (בליטה קדמית), hood/ws/roof/rw/trunk (אורכים מהחרטום), nose/belt/tail/gc (גבהים), wd (קוטר גלגל).
// ds — העיצוב: zf/pf, zr/pr (עיגול החרטום/הזנב במבט מלמעלה), fl (קשתות), hl/gr/tl (פנסים, גריל, פנסי זנב), feat (פרטים).

import { luxTypes } from './specs_lux.js';

import { applyBodies, applyFleet } from './specs_body.js';
import { applyLooksC } from './looks_c.js';
import { applyA } from './looks_a.js';
import { applyB } from './looks_b.js';
import { TUK } from './looks_a_mpv.js';
import { AIR, AIR_ALIAS } from './air/types.js';
import { ARMY } from './army/types.js'; // r9-base: רכבי בסיס הגבעה — מחוץ ל-TYPES, כמו AIR
export const PALETTE = {
  red: '#C8312B', blue: '#2F7FD1', pearl: '#F1F1EE', black: '#15181C', silver: '#AEB4BA', yellow: '#F5B700',
  seagreen: '#1F8A70', orange: '#E06A1A', bordeaux: '#6E1F2B', teal: '#2AA6B8', graphite: '#4A4F55', cream: '#E9DFC8',
};
const P = PALETTE;
const CITY = [P.pearl, P.silver, P.black, P.graphite, P.red, P.blue, P.pearl, P.silver, P.teal, P.bordeaux, P.cream, P.seagreen];

// הגג של הקבינות הכבדות (trim_trucks.js heavyCab): חתכים [d מהחרטום, תחתית, גובה, חצי רוחב]
const CAB_DEFL = [[0.56, 2.69, 2.8, 0.86], [0.7, 2.69, 2.93, 0.95], [0.95, 2.69, 3.1, 1.02], [1.3, 2.69, 3.24, 1.06], [1.65, 2.69, 3.31, 1.08], [1.94, 2.69, 3.33, 1.09]]; // מסיט רוח לפני תיבה
const CAB_HIGH = [[0.36, 2.69, 2.9, 1.06], [0.4, 2.69, 3.06, 1.1], [0.5, 2.69, 3.34, 1.135], [0.68, 2.69, 3.55, 1.16], [0.95, 2.69, 3.68, 1.17], [1.4, 2.69, 3.74, 1.175], [2.2, 2.69, 3.75, 1.175]]; // גג גבוה מעל תא השינה
const CAB_LOW = [[0.44, 2.63, 2.74, 1.0], [0.6, 2.63, 2.85, 1.06], [1.0, 2.63, 2.93, 1.1], [1.8, 2.63, 2.95, 1.11]]; // גג מוגבה מעט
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
    d: { L: 8, W: 2.5, H: 3.4, wb: 4.533, of: 1.156, hood: 0.178, ws: 0.284, roof: 1.422, rw: 0.018, trunk: 6.098, nose: 1.381, belt: 1.541, tail: 1.381, gc: 0.26, wd: 0.95, box: 3.4, cabH: 2.72, cabWin: 1.5 },
    ds: { zf: 0.05, pf: 6.5, zr: 0.02, pr: 10, fl: 0.4, hl: 'rect', gr: 'slit', tl: 'vert', doors: 2, tumble: 0.03, rim: 'truck', feat: ['cargoBox', 'tailLift'], cab: { visor: true, roof: CAB_DEFL } },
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
  // ---- סירות הדיג להשכרה במרינה (מכונה 85; quarry/vehicles/boats.js ‏console / sport, ‏074a_F3_fish3.js BOATS): "שחף", "אלבטרוס", וסירת המבחן ----
  // fit — הציוד (mesh_fishing.js) · fore — מכאן קדימה סיפון חרטום סגור · name על הדופן — systems/fishing/sea/boats.js
  seagull: {
    q: 'F3-RB-A', name: 'סירת דיג "שחף"', kind: 'boat', seats: 3, mass: 1450, power: 120, vmax: 11.4, drive: 'rwd', mu: 1, gears: 1, colors: ['#f5f5f1'],
    b: { L: 6, B: 2.4, fb: 0.9, draft: 0.42, turn: 0.66, fit: 'console', fore: 1.62, shape: { bow: 0.36, stern: 0.05, tr: 0.88, sheer: 0.35 }, lv: { hull: '#f5f5f1', stripe: '#1d6fa5', deck: '#d8d3c4', boot: '#7a2a24' } },
    nav: { mast: [-0.55, 0, 3.12], side: [1.38, 0.9, 1.32], stern: [-2.7, 0.75, 1.36] },
  },
  albatross: {
    q: 'F3-RB-B', name: 'סירת דיג "אלבטרוס"', kind: 'boat', seats: 5, mass: 2700, power: 260, vmax: 14.4, drive: 'rwd', mu: 1, gears: 1, colors: ['#1f3f66'],
    b: { L: 7.4, B: 2.8, fb: 1.05, draft: 0.5, turn: 0.58, fit: 'cabin', fore: 1.95, shape: { bow: 0.34, stern: 0.05, tr: 0.88, sheer: 0.4 }, lv: { hull: '#1f3f66', stripe: '#e8e4d8', deck: '#e6e0d0', boot: '#7a2a24' } },
    nav: { mast: [0.35, 0, 3.95], side: [1.75, 1.0, 1.55], stern: [-3.4, 0.85, 1.52] },
  },
  schoolboat: {
    q: 'F3-SB-X', name: 'סירת המבחן', kind: 'boat', seats: 3, mass: 1400, power: 100, vmax: 10.4, drive: 'rwd', mu: 1, gears: 1, colors: ['#ffffff'],
    b: { L: 5.8, B: 2.3, fb: 0.88, draft: 0.42, turn: 0.66, fit: 'console', school: true, fore: 1.56, shape: { bow: 0.36, stern: 0.05, tr: 0.88, sheer: 0.35 }, lv: { hull: '#ffffff', stripe: '#c43b2f', deck: '#d8d3c4', boot: '#2a2f35' } },
    nav: { mast: [-0.55, 0, 3.1], side: [1.34, 0.86, 1.3], stern: [-2.6, 0.72, 1.34] },
  },
};

// ---- r7-cars2: 32 דגמים נוספים מהמחצבה (CAR_T) — המידות מותאמות לרכב האמיתי שהוא הייחוס (CAR_REF: אורך, רוחב, גובה ובין הסרנים
// של הרכב האמיתי; האורכים והגבהים של הפרופיל — מהטבלה של המשחק הישן, ביחס), העיצוב מגיליון העיצוב (DESIGN_T + DESIGN_M) ומתוקן לפי
// הייחוס, הצבעים לפי PAINTS (והצבעים של cars14 במשחק הישן), החישוקים לפי RIM_T. cat — הקבוצה באולם התצוגה.
const X = {
  // ---- עירוניות ----
  polo: {
    q: 'VH-HB-01', name: 'עירונית 5 דלתות', cat: 'city', kind: 'car', seats: 5, mass: 1150, power: 95, vmax: 52, drive: 'fwd', mu: 1.12, gears: 5, colors: [P.silver, P.pearl, P.blue, P.red, P.graphite, P.cream],
    d: { L: 4.07, W: 1.75, H: 1.46, wb: 2.56, of: 0.833, hood: 1.018, ws: 0.712, roof: 1.648, rw: 0.366, trunk: 0.326, nose: 0.71, belt: 0.957, tail: 0.937, gc: 0.148, wd: 0.63 },
    ds: { zf: 0.13, pf: 2.9, zr: 0.07, pr: 4.2, fl: 0.9, hl: 'rect', gr: 'slit', tl: 'L', doors: 4, tumble: 0.15, rim: 'alloy', feat: [] },
  },
  hothatch: {
    q: 'VH-HB-02', name: 'האצ׳בק ספורטיבית', cat: 'city', kind: 'car', seats: 4, mass: 1400, power: 180, vmax: 69, drive: 'fwd', mu: 1.2, gears: 6, colors: [P.red, P.pearl, P.graphite, P.blue, P.black],
    d: { L: 4.29, W: 1.79, H: 1.45, wb: 2.63, of: 0.935, hood: 1.126, ws: 0.794, roof: 1.609, rw: 0.429, trunk: 0.332, nose: 0.7, belt: 0.955, tail: 0.94, gc: 0.13, wd: 0.66 },
    ds: { zf: 0.13, pf: 2.9, zr: 0.07, pr: 4.2, fl: 1.1, hl: 'slim', gr: 'wide', tl: 'L', doors: 2, tumble: 0.16, rim: 'sport', feat: ['roofBlack', 'roofSpoiler', 'lip'] },
  },
  micro: {
    q: 'VH-HB-05', name: 'מיקרו', cat: 'city', kind: 'car', seats: 2, mass: 900, power: 60, vmax: 42, drive: 'rwd', mu: 1.08, gears: 6, colors: [P.red, P.pearl, P.orange, P.black, P.blue],
    d: { L: 2.7, W: 1.66, H: 1.55, wb: 1.87, of: 0.45, hood: 0.45, ws: 0.75, roof: 1.1, rw: 0.25, trunk: 0.15, nose: 0.78, belt: 1, tail: 1, gc: 0.15, wd: 0.6 },
    ds: { zf: 0.14, pf: 2.4, zr: 0.08, pr: 3.4, fl: 0.5, hl: 'round', gr: 'wide', tl: 'vert', doors: 2, tumble: 0.12, rim: 'alloy', feat: ['roofContrast'] },
    doors: [[1.1, 2.2, 0.3, 1.48]],
  },
  evhatch: {
    q: 'VH-HB-04', name: 'האצ׳בק חשמלית', cat: 'city', kind: 'car', seats: 5, mass: 1800, power: 150, vmax: 44, drive: 'rwd', mu: 1.12, gears: 1, ev: true, colors: [P.teal, P.pearl, P.graphite, P.silver, P.blue],
    d: { L: 4.26, W: 1.81, H: 1.56, wb: 2.77, of: 0.734, hood: 0.745, ws: 1.054, roof: 1.747, rw: 0.405, trunk: 0.309, nose: 0.78, belt: 1, tail: 1, gc: 0.14, wd: 0.69 },
    ds: { zf: 0.13, pf: 2.6, zr: 0.07, pr: 4, fl: 0.6, hl: 'wrap', gr: 'none', tl: 'line', doors: 4, tumble: 0.14, rim: 'aero', feat: ['roofBlack', 'lightLine'] },
    doors: [[2.418, 3.461, 0.29, 1.5], [1.491, 2.375, 0.29, 1.5]],
  },
  // ---- משפחתיות ----
  compact: {
    q: 'VH-SD-01', name: 'סדאן קומפקטית', cat: 'family', kind: 'car', seats: 5, mass: 1350, power: 120, vmax: 55, drive: 'fwd', mu: 1.1, gears: 6, colors: CITY,
    d: { L: 4.63, W: 1.78, H: 1.43, wb: 2.7, of: 0.876, hood: 1.331, ws: 0.598, roof: 1.447, rw: 0.434, trunk: 0.82, nose: 0.71, belt: 0.957, tail: 0.966, gc: 0.148, wd: 0.66 },
    ds: { zf: 0.13, pf: 3.1, zr: 0.09, pr: 3.6, fl: 0.7, hl: 'rect', gr: 'slit', tl: 'L', doors: 4, rim: 'alloy', feat: [] },
  },
  liftback: {
    q: 'VH-SD-03', name: 'ליפטבק', cat: 'family', kind: 'car', seats: 5, mass: 1400, power: 150, vmax: 62, drive: 'fwd', mu: 1.12, gears: 6, colors: CITY,
    d: { L: 4.69, W: 1.83, H: 1.47, wb: 2.69, of: 0.95, hood: 1.348, ws: 0.684, roof: 1.319, rw: 0.782, trunk: 0.557, nose: 0.74, belt: 0.987, tail: 1.007, gc: 0.154, wd: 0.67 },
    ds: { zf: 0.13, pf: 3.1, zr: 0.11, pr: 2.8, fl: 0.7, hl: 'split', gr: 'vslits', tl: 'L', doors: 4, rim: 'twin5', feat: ['hatchline'] },
  },
  wagon: {
    q: 'VH-WG-01', name: 'סטיישן', cat: 'family', kind: 'car', seats: 5, mass: 1450, power: 150, vmax: 61, drive: 'fwd', mu: 1.1, gears: 6, colors: [P.silver, P.blue, P.graphite, P.pearl, P.seagreen, P.black],
    d: { L: 4.69, W: 1.83, H: 1.47, wb: 2.69, of: 0.907, hood: 1.251, ws: 0.723, roof: 2.101, rw: 0.303, trunk: 0.313, nose: 0.72, belt: 0.97, tail: 0.95, gc: 0.14, wd: 0.64 },
    ds: { zf: 0.12, pf: 3, zr: 0.05, pr: 5, fl: 0.7, hl: 'slim', gr: 'wide', tl: 'L', doors: 4, rim: 'alloy', feat: ['rails'] },
    doors: [[2.413, 3.39, 0.29, 1.4], [1.417, 2.374, 0.29, 1.4]],
  },
  allroad: {
    q: 'VH-WG-02', name: 'סטיישן מוגבהת', cat: 'family', kind: 'car', seats: 5, mass: 1650, power: 140, vmax: 58, drive: 'awd', mu: 1.1, gears: 6, colors: [P.seagreen, P.pearl, P.graphite, P.blue, P.cream],
    d: { L: 4.87, W: 1.88, H: 1.6, wb: 2.75, of: 0.933, hood: 1.299, ws: 0.791, roof: 2.232, rw: 0.264, trunk: 0.284, nose: 0.8, belt: 1.02, tail: 1, gc: 0.21, wd: 0.73 },
    ds: { zf: 0.1, pf: 3.4, zr: 0.05, pr: 4.6, fl: 1.3, hl: 'split', gr: 'big', tl: 'L', doors: 4, tumble: 0.13, rim: 'twin5', feat: ['rails', 'cladding'] }, tyre: 0.24,
    doors: [[2.455, 3.521, 0.36, 1.55], [1.441, 2.415, 0.36, 1.55]],
  },
  sportsedan: {
    q: 'VH-SD-05', name: 'סדאן ספורט', cat: 'sport', kind: 'car', seats: 5, mass: 1730, power: 375, vmax: 80, drive: 'rwd', mu: 1.28, gears: 6, colors: [P.blue, P.pearl, P.black, P.graphite, P.seagreen],
    d: { L: 4.79, W: 1.9, H: 1.43, wb: 2.86, of: 0.836, hood: 1.417, ws: 0.719, roof: 1.297, rw: 0.619, trunk: 0.738, nose: 0.7, belt: 0.94, tail: 0.98, gc: 0.12, wd: 0.68 },
    ds: { zf: 0.12, pf: 3.2, zr: 0.09, pr: 3.4, fl: 1.25, hl: 'slim', gr: 'vslits', tl: 'L', doors: 4, tumble: 0.2, rim: 'sport', feat: ['lip', 'roofBlack', 'quad'] }, tyre: 0.27,
    doors: [[2.275, 3.323, 0.27, 1.38], [1.317, 2.235, 0.27, 1.38]],
  },
  // ---- ג׳יפים ורכבי שטח ----
  crossover: {
    q: 'VH-SU-01', name: 'קרוסאובר', cat: 'suv', kind: 'car', seats: 5, mass: 1600, power: 140, vmax: 52, drive: 'fwd', mu: 1.08, gears: 6, colors: CITY,
    d: { L: 4.5, W: 1.87, H: 1.65, wb: 2.68, of: 0.837, hood: 1.125, ws: 0.675, roof: 1.969, rw: 0.375, trunk: 0.356, nose: 0.896, belt: 1.08, tail: 1.069, gc: 0.194, wd: 0.74 },
    ds: { zf: 0.09, pf: 4.6, zr: 0.05, pr: 5.5, fl: 1.5, hl: 'split', gr: 'big', tl: 'line', doors: 4, tumble: 0.12, rim: 'twin5', feat: ['railsBlack', 'cladding'] }, tyre: 0.25,
  },
  minisuv: {
    q: 'VH-SU-08', name: 'קרוסאובר קטן', cat: 'suv', kind: 'car', seats: 5, mass: 1250, power: 115, vmax: 49, drive: 'fwd', mu: 1.08, gears: 6, colors: [P.orange, P.pearl, P.graphite, P.red, P.blue],
    d: { L: 4.18, W: 1.77, H: 1.56, wb: 2.56, of: 0.867, hood: 1.003, ws: 0.752, roof: 1.599, rw: 0.449, trunk: 0.376, nose: 0.88, belt: 1.03, tail: 1.02, gc: 0.17, wd: 0.67 },
    ds: { zf: 0.1, pf: 3.8, zr: 0.06, pr: 4.5, fl: 1.4, hl: 'split', gr: 'big', tl: 'L', doors: 4, tumble: 0.12, rim: 'twin5', feat: ['railsBlack', 'roofBlack', 'cladding'] },
    doors: [[2.142, 3.125, 0.32, 1.5], [1.254, 2.1, 0.32, 1.5]],
  },
  offroader: {
    q: 'VH-SU-04', name: 'רכב שטח קלאסי', cat: 'suv', kind: 'car', seats: 7, mass: 2200, power: 150, vmax: 47, drive: 'awd', mu: 1.05, gears: 6, colors: [P.pearl, P.silver, P.graphite, P.black, P.cream],
    d: { L: 4.84, W: 1.89, H: 1.85, wb: 2.79, of: 0.85, hood: 1.16, ws: 0.484, roof: 2.84, rw: 0.121, trunk: 0.235, nose: 0.984, belt: 1.161, tail: 1.132, gc: 0.25, wd: 0.77 },
    ds: { zf: 0.06, pf: 7, zr: 0.05, pr: 5.5, fl: 1.9, hl: 'rect', gr: 'vslits', tl: 'vert', doors: 4, tumble: 0.07, rim: 'offroad', feat: ['spare', 'rails', 'cladding'] }, tyre: 0.27,
  },
  coupesuv: {
    q: 'VH-SU-05', name: 'קרוסאובר קופה', cat: 'suv', kind: 'car', seats: 5, mass: 1900, power: 250, vmax: 66, drive: 'awd', mu: 1.15, gears: 6, colors: [P.graphite, P.pearl, P.blue, P.black, P.silver],
    d: { L: 4.75, W: 1.92, H: 1.62, wb: 2.86, of: 0.869, hood: 1.207, ws: 0.713, roof: 1.534, rw: 0.772, trunk: 0.524, nose: 0.88, belt: 1.06, tail: 1.02, gc: 0.19, wd: 0.74 },
    ds: { zf: 0.09, pf: 4.6, zr: 0.09, pr: 3.4, fl: 1.5, hl: 'slim', gr: 'vslits', tl: 'line', doors: 4, tumble: 0.14, rim: 'twin5', feat: ['cladding'] }, tyre: 0.26,
  },
  evsuv: {
    q: 'VH-SU-07', name: 'קרוסאובר חשמלי', cat: 'suv', kind: 'car', seats: 5, mass: 2000, power: 230, vmax: 51, drive: 'awd', mu: 1.12, gears: 1, ev: true, colors: [P.silver, P.pearl, P.black, P.graphite, P.teal],
    d: { L: 4.64, W: 1.89, H: 1.61, wb: 3, of: 0.805, hood: 1.005, ws: 0.918, roof: 1.953, rw: 0.377, trunk: 0.387, nose: 0.82, belt: 1, tail: 1.05, gc: 0.16, wd: 0.74 },
    ds: { zf: 0.06, pf: 5, zr: 0.04, pr: 5.5, fl: 1, hl: 'rect', gr: 'none', tl: 'line', doors: 4, tumble: 0.1, rim: 'aero', feat: ['railsBlack'] }, tyre: 0.25,
    doors: [[2.533, 3.586, 0.31, 1.56], [1.498, 2.494, 0.31, 1.56]],
  },
  // ---- מיניוואנים ----
  mpv: {
    q: 'VH-MV-01', name: 'מיניוואן גדולה', cat: 'mpv', kind: 'car', seats: 8, mass: 2050, power: 180, vmax: 50, drive: 'fwd', mu: 1.06, gears: 6, colors: CITY,
    d: { L: 5.17, W: 1.99, H: 1.77, wb: 3.06, of: 1.009, hood: 0.912, ws: 1.014, roof: 2.737, rw: 0.203, trunk: 0.304, nose: 0.885, belt: 1.046, tail: 1.026, gc: 0.161, wd: 0.7 },
    ds: { zf: 0.1, pf: 3.4, zr: 0.04, pr: 6, fl: 0.6, hl: 'wrap', gr: 'slit', tl: 'vert', doors: 4, tumble: 0.1, rim: 'alloy', feat: [] }, tyre: 0.24,
  },
  // ---- טנדרים ----
  workpickup: {
    q: 'VH-PK-01', name: 'טנדר עבודה', cat: 'pickup', kind: 'car', seats: 2, mass: 1700, power: 150, vmax: 47, drive: 'rwd', mu: 1.05, gears: 6, colors: [P.pearl, P.silver, P.graphite, P.blue],
    d: { L: 5.27, W: 1.8, H: 1.7, wb: 3.09, of: 0.943, hood: 1.386, ws: 0.537, roof: 0.83, rw: 0.098, trunk: 2.42, nose: 0.953, belt: 1.14, tail: 1.102, gc: 0.215, floor: 0.822, wd: 0.76 },
    ds: { zf: 0.08, pf: 5, zr: 0.03, pr: 8, fl: 1.7, hl: 'rect', gr: 'ribs', tl: 'vert', doors: 2, tumble: 0.09, rim: 'steel', feat: ['bed'] }, tyre: 0.24,
  },
  offpickup: {
    q: 'VH-PK-04', name: 'טנדר שטח', cat: 'pickup', kind: 'car', seats: 5, mass: 2450, power: 290, vmax: 52, drive: 'awd', mu: 1.08, gears: 6, colors: [P.orange, P.graphite, P.pearl, P.black, P.blue],
    d: { L: 5.38, W: 2.03, H: 1.92, wb: 3.27, of: 0.941, hood: 1.445, ws: 0.548, roof: 1.544, rw: 0.1, trunk: 1.744, nose: 1.12, belt: 1.3, tail: 1.22, gc: 0.27, floor: 0.95, wd: 0.83 },
    ds: { zf: 0.07, pf: 5.5, zr: 0.03, pr: 8, fl: 2.1, hl: 'rect', gr: 'big', tl: 'vert', doors: 4, tumble: 0.09, rim: 'offroad', feat: ['bed', 'cladding', 'rollbar'] }, tyre: 0.3,
    doors: [[2.909, 3.886, 0.42, 1.78], [2.022, 2.869, 0.42, 1.78]],
  },
  // ---- ספורט ----
  muscle: {
    q: 'VH-SP-04', name: 'קופה שרירים', cat: 'sport', kind: 'car', seats: 4, mass: 1750, power: 330, vmax: 69, drive: 'rwd', mu: 1.22, gears: 6, colors: [P.orange, P.red, P.black, P.blue, P.yellow, P.graphite],
    d: { L: 4.79, W: 1.92, H: 1.38, wb: 2.72, of: 0.95, hood: 1.703, ws: 0.724, roof: 1.064, rw: 0.585, trunk: 0.713, nose: 0.71, belt: 0.934, tail: 0.974, gc: 0.132, wd: 0.7 },
    ds: { zf: 0.12, pf: 3.4, zr: 0.12, pr: 2.9, fl: 1.5, hl: 'rect', gr: 'big', tl: 'vert', doors: 2, tumble: 0.22, rim: 'sport', feat: ['stripes', 'spoiler'] }, tyre: 0.28,
  },
  midengine: {
    q: 'VH-SP-02', name: 'מכונית־על', cat: 'sport', kind: 'car', seats: 2, mass: 1420, power: 530, vmax: 93, drive: 'rwd', mu: 1.4, gears: 6, colors: [P.orange, P.pearl, P.black, P.blue, P.yellow],
    d: { L: 4.54, W: 1.93, H: 1.2, wb: 2.67, of: 1.022, hood: 1.009, ws: 0.989, roof: 0.726, rw: 0.928, trunk: 0.888, nose: 0.488, belt: 0.793, tail: 0.966, gc: 0.102, wd: 0.68 },
    ds: { zf: 0.2, pf: 2.2, zr: 0.12, pr: 2.9, fl: 1.9, hl: 'slim', gr: 'intakes', tl: 'line', doors: 2, tumble: 0.28, rim: 'sport', feat: ['sideIntake', 'diffuser', 'spoiler'] }, tyre: 0.29,
  },
  // ---- יוקרה ----
  exec: {
    q: 'VH-PR-01', name: 'סדאן פרימיום', cat: 'lux', kind: 'car', seats: 5, mass: 1800, power: 250, vmax: 69, drive: 'rwd', mu: 1.18, gears: 6, colors: [P.black, P.silver, P.graphite, P.pearl, P.blue],
    d: { L: 4.94, W: 1.87, H: 1.48, wb: 2.98, of: 0.887, hood: 1.501, ws: 0.639, roof: 1.501, rw: 0.465, trunk: 0.833, nose: 0.725, belt: 0.987, tail: 1.027, gc: 0.141, wd: 0.7 },
    ds: { zf: 0.14, pf: 3, zr: 0.1, pr: 3.4, fl: 0.8, hl: 'split', gr: 'vslits', tl: 'L', doors: 4, tumble: 0.16, rim: 'multi', feat: ['sun', 'chromeLine'] },
  },
  gt: {
    q: 'VH-PR-03', name: 'גרנד טורר', cat: 'lux', kind: 'car', seats: 4, mass: 1900, power: 390, vmax: 69, drive: 'rwd', mu: 1.25, gears: 6, colors: [P.graphite, P.black, P.silver, P.bordeaux, P.blue],
    d: { L: 4.85, W: 1.9, H: 1.34, wb: 2.82, of: 0.884, hood: 1.664, ws: 0.685, roof: 0.999, rw: 0.666, trunk: 0.837, nose: 0.67, belt: 0.914, tail: 0.964, gc: 0.122, wd: 0.7 },
    ds: { zf: 0.18, pf: 2.6, zr: 0.1, pr: 3.4, fl: 1, hl: 'slim', gr: 'wide', tl: 'line', doors: 2, tumble: 0.2, rim: 'multi', feat: ['hoodvents', 'quad'] }, tyre: 0.27,
  },
  luxsuv: {
    q: 'VH-PR-04', name: 'שטח יוקרתי', cat: 'lux', kind: 'car', seats: 5, mass: 2100, power: 250, vmax: 68, drive: 'awd', mu: 1.15, gears: 6, colors: [P.black, P.pearl, P.silver, P.graphite, P.blue],
    d: { L: 4.93, W: 1.98, H: 1.7, wb: 2.9, of: 0.918, hood: 1.237, ws: 0.696, roof: 2.223, rw: 0.387, trunk: 0.387, nose: 0.92, belt: 1.1, tail: 1.08, gc: 0.21, wd: 0.76 },
    ds: { zf: 0.1, pf: 4, zr: 0.07, pr: 4.5, fl: 1.3, hl: 'split', gr: 'big', tl: 'line', doors: 4, tumble: 0.13, rim: 'multi', feat: ['rails', 'sun'] }, tyre: 0.27,
  },
  limo: {
    q: 'VH-LM-01', name: 'לימוזינה', cat: 'lux', kind: 'car', seats: 8, mass: 2700, power: 240, vmax: 55, drive: 'rwd', mu: 1.1, gears: 6, colors: [P.black, P.pearl, P.silver],
    d: { L: 8.53, W: 1.99, H: 1.48, wb: 6.17, of: 1.07, hood: 1.55, ws: 0.7, roof: 4.6, rw: 0.55, trunk: 1.13, nose: 0.73, belt: 0.98, tail: 1, gc: 0.15, wd: 0.7 },
    // העמודים של המתיחה (מהישן: ‎3.375, 4.925, 5.90 מ׳ מהזנב → מהחרטום)
    ds: { zf: 0.07, pf: 3.2, zr: 0.06, pr: 3.4, fl: 0.6, hl: 'slim', gr: 'big', tl: 'line', doors: 4, rim: 'multi', feat: ['chromeLine'], pillars: [2.63, 3.605, 5.155] },
    doors: [[5.95, 7, 0.3, 1.4], [3.4, 4.9, 0.3, 1.42]],
  },
  // ---- מסחריות ----
  citivan: {
    q: 'VH-VN-03', name: 'ואן חלוקה קטן', cat: 'work', kind: 'car', seats: 2, mass: 1700, power: 110, vmax: 45, drive: 'fwd', mu: 1.05, gears: 6, colors: [P.pearl, P.silver, P.red, P.blue],
    d: { L: 4.9, W: 1.9, H: 2, wb: 2.94, of: 0.873, hood: 0.731, ws: 0.624, roof: 3.368, rw: 0, trunk: 0.178, nose: 0.873, belt: 1, tail: 0.982, gc: 0.18, wd: 0.66, cab: 1.069 },
    ds: { zf: 0.07, pf: 5, zr: 0.03, pr: 9, fl: 0.6, hl: 'rect', gr: 'slit', tl: 'vert', doors: 2, tumble: 0.05, rim: 'van', feat: ['vanBox'] }, tyre: 0.23,
  },
  cargovan: {
    q: 'VH-VN-01', name: 'ואן מטען', cat: 'work', kind: 'car', seats: 3, mass: 2300, power: 130, vmax: 44, drive: 'rwd', mu: 1.02, gears: 6, colors: [P.pearl, P.silver, P.blue, P.graphite],
    d: { L: 5.5, W: 2, H: 2.35, wb: 3.4, of: 0.95, hood: 0.78, ws: 0.72, roof: 3.82, rw: 0, trunk: 0.18, nose: 0.98, belt: 1.12, tail: 1.1, gc: 0.19, wd: 0.7, cab: 1.25 },
    ds: { zf: 0.06, pf: 5.5, zr: 0.03, pr: 9, fl: 0.5, hl: 'rect', gr: 'slit', tl: 'vert', doors: 2, tumble: 0.04, rim: 'van', feat: ['vanBox'] }, tyre: 0.23,
  },
  delivan: {
    q: 'VS-DL-01', name: 'ואן משלוחים', cat: 'work', kind: 'car', seats: 2, mass: 2400, power: 130, vmax: 44, drive: 'rwd', mu: 1.02, gears: 6, colors: [P.pearl], livery: 'deliv',
    d: { L: 5.5, W: 2, H: 2.4, wb: 3.4, of: 0.95, hood: 0.78, ws: 0.72, roof: 3.82, rw: 0, trunk: 0.18, nose: 0.98, belt: 1.12, tail: 1.1, gc: 0.19, wd: 0.7, cab: 1.25 },
    ds: { zf: 0.06, pf: 5.5, zr: 0.03, pr: 9, fl: 0.5, hl: 'wrap', gr: 'wide', tl: 'vert', doors: 2, tumble: 0.04, rim: 'van', feat: ['vanBox'] }, tyre: 0.23,
  },
  servicevan: {
    q: 'VS-GS-01', name: 'ואן שירות', cat: 'work', kind: 'car', seats: 3, mass: 2100, power: 120, vmax: 44, drive: 'rwd', mu: 1.02, gears: 6, colors: ['#2E7D5B'], livery: 'svc',
    d: { L: 5, W: 1.95, H: 2.2, wb: 3.091, of: 0.864, hood: 0.727, ws: 0.655, roof: 3.436, rw: 0, trunk: 0.182, nose: 0.937, belt: 1.071, tail: 1.052, gc: 0.19, wd: 0.7, cab: 1.136 },
    ds: { zf: 0.06, pf: 5.5, zr: 0.03, pr: 9, fl: 0.5, hl: 'rect', gr: 'slit', tl: 'vert', doors: 2, tumble: 0.05, rim: 'van', feat: ['vanBox', 'beaconAmber'] }, tyre: 0.23,
  },
  lighttruck: {
    q: 'VH-TR-01', name: 'משאית קלה', cat: 'heavy', kind: 'truck', seats: 2, mass: 6500, power: 170, vmax: 31, drive: 'rwd', mu: 0.96, gears: 6, colors: [P.blue, P.pearl, P.red, P.seagreen, P.orange],
    d: { L: 7.4, W: 2.45, H: 2.75, wb: 4.2, of: 1.2, hood: 0.18, ws: 0.32, roof: 1.6, rw: 0.02, trunk: 5.28, nose: 1.3, belt: 1.47, tail: 1.3, gc: 0.25, wd: 0.92 },
    ds: { zf: 0.05, pf: 6.5, zr: 0.02, pr: 10, fl: 0.4, hl: 'rect', gr: 'ribs', tl: 'vert', doors: 2, tumble: 0.03, rim: 'truck', feat: ['dropside'] },
  },
  // משאית מכולות (r5-port): קשיחה, 3 סרנים (tandem — המרחק בין שני הסרנים האחוריים; הפיזיקה: סרן אחד באמצע), שלדה חשופה
  // עם נועלי פינה. מכולת 20 רגל יושבת עליה לפי CONT_DECK (systems/port/mesh.js). לא בתמהיל התנועה — רק הנמל מציב אותה, והשחקן נוהג
  conttruck: {
    q: 'VH-TR-02', name: 'משאית מכולות', cat: 'heavy', kind: 'truck', seats: 2, mass: 9000, power: 250, vmax: 30, drive: 'rwd', mu: 0.96, gears: 8, colors: [P.blue, P.pearl, P.red, P.orange, P.seagreen], tandem: 1.32,
    d: { L: 8.4, W: 2.5, H: 2.95, wb: 5.1, of: 1.2, hood: 0.18, ws: 0.3, roof: 1.42, rw: 0.02, trunk: 6.48, nose: 1.36, belt: 1.52, tail: 1.36, gc: 0.26, wd: 0.95, cabH: 2.66, cabWin: 1.5 },
    ds: { zf: 0.05, pf: 6.5, zr: 0.02, pr: 10, fl: 0.4, hl: 'rect', gr: 'ribs', tl: 'vert', doors: 2, tumble: 0.03, rim: 'truck', feat: ['skeletal'], cab: { visor: true, roof: CAB_LOW } },
  },
  // ---- משאיות כבדות (trim_trucks.js): לא בתמהיל התנועה — הנמל מציב אותן, והשחקן נוהג. com — גובה מרכז הכובד (physics.js derive) ----
  // hitch — החוזה עם הנגרר (systems/port): פין הגרירה, מטרים ביחס למרכז הרכב, חזית ‎-Z. גב הקבינה ב-z ‎-0.9 (2.45 מ' לפני הפין),
  // וכל מה שמאחוריו נמוך מ-hitch.y (הארובה והכבלים — צמודים לגב הקבינה, עד z ‎-0.5)
  semi: {
    q: 'VH-TR-03', name: 'ראש תורן', cat: 'heavy', kind: 'truck', seats: 2, mass: 8500, power: 340, vmax: 31, drive: 'rwd', mu: 0.98, gears: 8, colors: [P.blue, P.red, P.pearl, P.seagreen, P.graphite], tandem: 1.35, hitch: { y: 1.2, z: 1.55 }, com: 1.05,
    d: { L: 6.3, W: 2.5, H: 3.75, wb: 3.575, of: 1.35, hood: 0.16, ws: 0.32, roof: 1.67, rw: 0.02, trunk: 4.13, nose: 1.42, belt: 1.58, tail: 1.4, gc: 0.3, wd: 1, cabH: 2.76, cabWin: 1.4 },
    ds: { zf: 0.07, pf: 4.5, zr: 0.02, pr: 10, fl: 0.4, hl: 'rect', gr: 'ribs', tl: 'vert', doors: 2, tumble: 0.03, rim: 'truck', feat: ['tractor'], lamp: { gy1: 1.25, gw: 0.66 }, cab: { visor: true, roof: CAB_HIGH, sleeper: ['#23272c', '#c9ced3'] } },
  },
  tanker: {
    q: 'VH-TR-04', name: 'מכלית דלק', cat: 'heavy', kind: 'truck', seats: 2, mass: 13000, power: 300, vmax: 28, drive: 'rwd', mu: 0.96, gears: 8, colors: [P.pearl, P.blue, P.orange], tandem: 1.32, com: 1.2,
    d: { L: 9.2, W: 2.5, H: 3.3, wb: 5.9, of: 1.25, hood: 0.17, ws: 0.31, roof: 1.37, rw: 0.02, trunk: 7.33, nose: 1.37, belt: 1.53, tail: 1.37, gc: 0.27, wd: 0.95, cabH: 2.68, cabWin: 1.47 },
    ds: { zf: 0.07, pf: 4.5, zr: 0.02, pr: 10, fl: 0.4, hl: 'rect', gr: 'ribs', tl: 'vert', doors: 2, tumble: 0.03, rim: 'truck', feat: ['tanker'], cab: { visor: true, roof: CAB_LOW } },
  },
  carrier: {
    q: 'VH-TR-05', name: 'מוביל רכבים', cat: 'heavy', kind: 'truck', seats: 2, mass: 14000, power: 300, vmax: 27.5, drive: 'rwd', mu: 0.96, gears: 8, colors: [P.red, P.blue, P.pearl, P.yellow], tandem: 1.1, com: 1.2,
    d: { L: 10.2, W: 2.5, H: 4.0, wb: 6.3, of: 1.2, hood: 0.17, ws: 0.31, roof: 1.27, rw: 0.02, trunk: 8.43, nose: 1.32, belt: 1.47, tail: 1.32, gc: 0.24, wd: 0.84, cabH: 2.42, cabWin: 1.4 },
    ds: { zf: 0.07, pf: 4.5, zr: 0.02, pr: 10, fl: 0.4, hl: 'rect', gr: 'ribs', tl: 'vert', doors: 2, tumble: 0.03, rim: 'truck', feat: ['carrier', 'cars'], cab: {} },
  },
  // ---- שירות ----
  taximpv: {
    q: 'VS-TX-02', name: 'מונית מיניוואן', cat: 'service', kind: 'car', seats: 7, mass: 1750, power: 140, vmax: 50, drive: 'fwd', mu: 1.06, gears: 6, colors: [P.yellow], livery: 'taxi',
    d: { L: 4.8, W: 1.85, H: 1.72, wb: 2.9, of: 0.95, hood: 0.92, ws: 0.95, roof: 2.45, rw: 0.2, trunk: 0.28, nose: 0.88, belt: 1.04, tail: 1.02, gc: 0.16, wd: 0.68 },
    ds: { zf: 0.1, pf: 3.4, zr: 0.04, pr: 6, fl: 0.6, hl: 'wrap', gr: 'slit', tl: 'vert', doors: 4, tumble: 0.1, rim: 'aero' /* עם 'van' הרכב עובר 15,000 משולשים */, feat: ['taxiSign'] }, tyre: 0.23,
  },
  policesuv: {
    q: 'VS-PL-02', name: 'ניידת שטח', cat: 'service', kind: 'car', seats: 5, mass: 2100, power: 250, vmax: 60, drive: 'awd', mu: 1.15, gears: 6, colors: [P.pearl], livery: 'police', siren: true,
    d: { L: 4.9, W: 1.95, H: 1.75, wb: 2.88, of: 0.94, hood: 1.22, ws: 0.66, roof: 2.42, rw: 0.25, trunk: 0.35, nose: 0.94, belt: 1.11, tail: 1.09, gc: 0.21, wd: 0.76 },
    ds: { zf: 0.09, pf: 4.6, zr: 0.05, pr: 5.5, fl: 1.5, hl: 'split', gr: 'big', tl: 'vert', doors: 4, tumble: 0.12, rim: 'offroad' /* כמו taximpv */, feat: ['pushguard', 'beacon'] }, tyre: 0.26,
  },
  maint: {
    q: 'VS-MN-01', name: 'טנדר תחזוקה', cat: 'service', kind: 'car', seats: 5, mass: 2200, power: 150, vmax: 47, drive: 'rwd', mu: 1.05, gears: 6, colors: ['#F08A1C'], livery: 'maint',
    d: { L: 5.35, W: 1.9, H: 1.95, wb: 3.22, of: 0.921, hood: 1.407, ws: 0.545, roof: 1.536, rw: 0.099, trunk: 1.764, nose: 1.02, belt: 1.22, tail: 1.18, gc: 0.23, floor: 0.88, wd: 0.78 },
    ds: { zf: 0.08, pf: 5, zr: 0.03, pr: 8, fl: 1.7, hl: 'rect', gr: 'ribs', tl: 'vert', doors: 4, tumble: 0.09, rim: 'steel', feat: ['bed', 'beaconAmber'] }, tyre: 0.26,
  },
  pumper: {
    q: 'VS-FR-02', name: 'כבאית מים', cat: 'service', kind: 'truck', seats: 6, mass: 13000, power: 300, vmax: 32, drive: 'rwd', mu: 0.95, gears: 6, colors: ['#C41E1E'], livery: 'fire', siren: true,
    d: { L: 8.6, W: 2.5, H: 3.2, wb: 4.164, of: 1.267, hood: 0.272, ws: 0.317, roof: 2.037, rw: 0.018, trunk: 5.957, nose: 1.4, belt: 1.55, tail: 1.4, gc: 0.28, wd: 0.95, box: 3.2 },
    ds: { zf: 0.05, pf: 6.5, zr: 0.02, pr: 10, fl: 0.4, hl: 'quad', gr: 'ribs', tl: 'vert', doors: 4, tumble: 0.03, rim: 'truck', feat: ['beacon', 'shutters'] },
  },
};

// ---- r3-car-types: דו־גלגליים, טרקטורון וג׳יפ פתוח (W17 של המשחק הישן — 074zd_w17_kit.js: W17K.TYPES / dims, ‏074ze_w17_live.js:
// W17.prof, ‏074zv_w17_ride.js: capKmh, המחירים והצבעים). form — צורת הבנייה (mesh_moto.js): 'bike' (שני גלגלים, נוטה בפניות),
// 'atv' (טרקטורון). המידות — של כלי אמיתי מקביל (קטנוע 125 סמ״ק, אופנוע 650, אופנוע משטרה תיור, טרקטורון 450); המהירות לפי
// capKmh / הפרופיל (קטנוע 50 קמ״ש, אופנוע — הכי מהיר מבין W17, טרקטורון איטי); הצבע הבסיסי מ-W17.prof (קטנוע ‎#b9c0c7, אופנוע
// וטרקטורון ‎#c8262b). H — הגובה עם הרוכב. הפיזיקה: אותו מודל של 4 גלגלים, במסלול פיזיקלי רחב (pTrack) כדי שלא יתהפך; בתמונה הגלגלים על הציר.
const W2 = {
  scooter: {
    q: 'W17-SC', name: 'קטנוע עירוני', cat: 'moto', kind: 'car', form: 'bike', seats: 2, mass: 150, power: 9, vmax: 15.3, drive: 'rwd', mu: 1.05, gears: 1, colors: ['#b9c0c7', P.red, P.pearl, P.black, P.teal, P.cream],
    d: { L: 1.9, W: 0.72, H: 1.62, wb: 1.32, of: 0.3, wd: 0.5, gc: 0.14, nose: 0.9, belt: 0.8, tail: 0.85, hood: 0.45, ws: 0.25, roof: 0.7, rw: 0, trunk: 0.3 }, tyre: 0.12, pTrack: 1.05,
    ds: { rim: 'alloy', bk: 'scooter', feat: [] },
  },
  courier: {
    q: 'W17-CR', name: 'קטנוע שליח "שליח טורבו"', cat: 'moto', kind: 'car', form: 'bike', seats: 1, mass: 165, power: 9, vmax: 15.3, drive: 'rwd', mu: 1.05, gears: 1, colors: ['#E06A1A'], livery: 'courier',
    d: { L: 1.95, W: 0.72, H: 1.62, wb: 1.32, of: 0.3, wd: 0.5, gc: 0.14, nose: 0.9, belt: 0.8, tail: 0.85, hood: 0.45, ws: 0.25, roof: 0.7, rw: 0, trunk: 0.3 }, tyre: 0.12, pTrack: 1.05,
    ds: { rim: 'alloy', bk: 'scooter', feat: ['topBox'] },
  },
  motorbike: {
    q: 'W17-MC', name: 'אופנוע', cat: 'moto', kind: 'car', form: 'bike', seats: 2, mass: 200, power: 50, vmax: 50, drive: 'rwd', mu: 1.15, gears: 6, colors: ['#c8262b', P.black, P.blue, P.graphite, P.yellow, P.pearl],
    d: { L: 2.12, W: 0.8, H: 1.58, wb: 1.43, of: 0.33, wd: 0.62, gc: 0.15, nose: 1.0, belt: 0.82, tail: 0.86, hood: 0.5, ws: 0.25, roof: 0.8, rw: 0, trunk: 0.3 }, tyre: 0.17, pTrack: 1.1,
    ds: { rim: 'sport', bk: 'naked', feat: [] },
  },
  policebike: {
    q: 'W17-PM', name: 'אופנוע משטרה', cat: 'moto', kind: 'car', form: 'bike', seats: 1, mass: 260, power: 70, vmax: 50, drive: 'rwd', mu: 1.15, gears: 6, colors: [P.pearl], livery: 'police', siren: true,
    d: { L: 2.3, W: 0.95, H: 1.62, wb: 1.5, of: 0.36, wd: 0.64, gc: 0.15, nose: 1.1, belt: 0.85, tail: 0.9, hood: 0.55, ws: 0.25, roof: 0.9, rw: 0, trunk: 0.35 }, tyre: 0.17, pTrack: 1.15,
    ds: { rim: 'sport', bk: 'tourer', feat: ['beacon'] },
  },
  // אופניים (W17-BK, 600 ₪ בישן, בלי רישיון; מהירות מרבית לשחקן 22 קמ"ש — capKmh; צבע ‎#1f9aa6)
  bicycle: {
    q: 'W17-BK', name: 'אופניים', cat: 'moto', kind: 'car', form: 'bike', seats: 1, mass: 95, power: 0.8, vmax: 6.2, drive: 'rwd', mu: 1.0, gears: 1, ev: true, colors: ['#1f9aa6', P.red, P.black, P.yellow, P.pearl],
    d: { L: 1.76, W: 0.6, H: 1.72, wb: 1.07, of: 0.34, wd: 0.68, gc: 0.3, nose: 1.0, belt: 0.9, tail: 0.9, hood: 0.4, ws: 0.25, roof: 0.7, rw: 0, trunk: 0.3 }, tyre: 0.04, pTrack: 0.95,
    ds: { rim: 'bicycle', bk: 'bicycle', feat: [] },
  },
  // סוס רכיבה (r8-herd): אותה פיזיקה של האופניים (הכוח מהרגליים), בלי גלגלים שרואים. כאן רק האוכף והרתמה (mesh_moto.js · horse);
  // הסוס עצמו — farm/horse_ride.js. הצבע — של השמיכה שמתחת לאוכף. קונים אותו בחווה, לא בסוכנות
  horse: {
    q: 'TB-HR-01', name: 'סוס', cat: 'moto', kind: 'car', form: 'bike', seats: 1, mass: 420, power: 4, vmax: 11.5, drive: 'awd', mu: 1.1, gears: 1, ev: true, colors: ['#7d1d17', '#2f5d34', '#1f4fa8', '#3a3230'],
    d: { L: 2.3, W: 0.72, H: 2.4, wb: 1.2, of: 0.55, wd: 0.66, gc: 0.5, nose: 1.0, belt: 0.9, tail: 0.9, hood: 0.4, ws: 0.25, roof: 0.7, rw: 0, trunk: 0.3 }, tyre: 0.1, pTrack: 1.0,
    ds: { rim: 'moto', bk: 'horse', feat: [] },
  },
  atv: {
    q: 'W17-AT', name: 'טרקטורון', cat: 'moto', kind: 'car', form: 'atv', seats: 1, mass: 330, power: 22, vmax: 19.4, drive: 'awd', mu: 1.05, gears: 5, colors: ['#c8262b', '#2f6b3a', P.yellow, P.blue, P.graphite],
    d: { L: 2.05, W: 1.18, H: 1.65, wb: 1.27, of: 0.4, wd: 0.6, gc: 0.25, nose: 0.85, belt: 0.88, tail: 0.85, hood: 0.5, ws: 0.25, roof: 0.8, rw: 0, trunk: 0.3 }, tyre: 0.24, pTrack: 1.2,
    ds: { rim: 'offroad', bk: 'atv', feat: [] },
  },
  // הטרקטור של חוות טורבו (r5-farm): mesh_tractor.js. wd — הגלגל האחורי (הקדמי קטן יותר, FRONT_K). לא נכנס לתנועה, לחניות ולקבוצות
  tractor: {
    q: 'TB-FT-01', name: 'טרקטור טורבו', cat: 'work', kind: 'car', form: 'tractor', seats: 1, mass: 3300, power: 78, vmax: 9, drive: 'awd', mu: 1.0, gears: 4, colors: ['#1c5a2b', '#a82018', '#1b4d92', '#d9680f'],
    d: { L: 3.9, W: 2.0, H: 2.75, wb: 2.2, of: 0.75, wd: 1.5, gc: 0.42, nose: 1.3, belt: 1.35, tail: 1.0, hood: 1.5, ws: 0.13, roof: 1.7, rw: 0, trunk: 0.3 }, tyre: 0.46,
    ds: { rim: 'tractor', bk: 'tractor', feat: [] },
  },
  // ג׳יפ פתוח (W17 ‏"ג׳יפ פתוח", 14,500 ₪): בסיס קצר — בלי גג ובלי חלונות צד, קשת גלגול, שמשה קדמית
  jeepopen: {
    q: 'W17-OJ', name: 'ג׳יפ פתוח', cat: 'suv', kind: 'car', seats: 4, mass: 1650, power: 110, vmax: 41.7, drive: 'awd', mu: 1.05, gears: 5, colors: ['#c9b27a', P.seagreen, P.orange, P.graphite, P.red],
    d: { L: 4.0, W: 1.79, H: 1.9, wb: 2.36, of: 0.62, hood: 1.15, ws: 0.3, roof: 2.25, rw: 0.04, trunk: 0.26, nose: 1.1, belt: 1.25, tail: 1.25, gc: 0.25, wd: 0.81 },
    ds: { zf: 0.04, pf: 8, zr: 0.03, pr: 9, fl: 0.6, hl: 'round', gr: 'ribs', tl: 'vert', doors: 2, tumble: 0.04, rim: 'offroad', feat: ['openTop', 'rollbar', 'spare', 'cladding'], lamp: { hc: [0.6], hr: 0.092, hy: 0.93 } },
    doors: [[2.2, 3.08, 0.45, 1.25]],
  },
};
// ---- r3-car-types, שלב 3: עשרת הדגמים האחרונים מהטבלה של המשחק הישן (CAR_T, 61 דגמים) — המידות: carDims() של המחצבה
// (מותאמות לרכב האמיתי שהוא הייחוס, CAR_REF), העיצוב לפי הייחוס. עכשיו כל 61 הדגמים של המשחק הישן קיימים.
const X3 = {
  sedan3: {
    q: 'VH-SD-04', name: 'סדאן קומפקטית ספורטיבית', cat: 'family', kind: 'car', seats: 5, mass: 1350, power: 120, vmax: 58, drive: 'fwd', mu: 1.13, gears: 6, colors: [P.red, P.graphite, P.pearl, P.silver, P.blue, P.black],
    d: { L: 4.66, W: 1.8, H: 1.44, wb: 2.728, of: 0.893, hood: 1.359, ws: 0.602, roof: 1.379, rw: 0.485, trunk: 0.835, nose: 0.7, belt: 0.96, tail: 0.98, gc: 0.14, wd: 0.67 },
    ds: { zf: 0.15, pf: 2.8, zr: 0.1, pr: 3.2, fl: 0.8, hl: 'slim', gr: 'big', tl: 'line', doors: 4, tumble: 0.18, rim: 'twin5', feat: ['chromeLine'] },
  },
  midsuv: {
    q: 'VH-SU-03', name: 'רכב שטח בינוני', cat: 'suv', kind: 'car', seats: 5, mass: 1650, power: 160, vmax: 53, drive: 'awd', mu: 1.09, gears: 6, colors: [P.silver, P.blue, P.pearl, P.graphite, P.seagreen, P.red],
    d: { L: 4.45, W: 1.85, H: 1.66, wb: 2.614, of: 0.853, hood: 1.094, ws: 0.649, roof: 2.132, rw: 0.25, trunk: 0.324, nose: 0.909, belt: 1.087, tail: 1.067, gc: 0.2, wd: 0.74 },
    ds: { zf: 0.08, pf: 5, zr: 0.05, pr: 5.5, fl: 1.6, hl: 'slim', gr: 'big', tl: 'L', doors: 4, tumble: 0.12, rim: 'twin5', feat: ['railsBlack', 'cladding', 'roofBlack'] }, tyre: 0.25,
  },
  grandmpv: {
    q: 'VH-MV-03', name: 'מיניוואן משפחתית גדולה', cat: 'mpv', kind: 'car', seats: 8, mass: 2100, power: 200, vmax: 52, drive: 'fwd', mu: 1.06, gears: 8, colors: [P.black, P.pearl, P.silver, P.graphite, P.bordeaux],
    d: { L: 5.15, W: 1.99, H: 1.8, wb: 3.11, of: 0.99, hood: 0.959, ws: 0.959, roof: 2.777, rw: 0.182, trunk: 0.273, nose: 0.9, belt: 1.06, tail: 1.04, gc: 0.17, wd: 0.68 },
    ds: { zf: 0.08, pf: 4, zr: 0.04, pr: 6, fl: 0.7, hl: 'split', gr: 'big', tl: 'line', doors: 4, tumble: 0.08, rim: 'multi', feat: ['railsBlack', 'chromeLine'] }, tyre: 0.24,
  },
  minipickup: {
    q: 'VH-PK-03', name: 'טנדר קומפקטי', cat: 'pickup', kind: 'car', seats: 5, mass: 1700, power: 140, vmax: 50, drive: 'fwd', mu: 1.06, gears: 8, colors: [P.blue, P.graphite, P.pearl, P.orange, P.silver],
    d: { L: 5, W: 1.85, H: 1.75, wb: 2.917, of: 0.852, hood: 1.25, ws: 0.509, roof: 1.065, rw: 0.093, trunk: 2.083, nose: 0.98, belt: 1.18, tail: 1.14, gc: 0.22, floor: 0.84, wd: 0.78 },
    ds: { zf: 0.08, pf: 5, zr: 0.03, pr: 8, fl: 1.4, hl: 'rect', gr: 'wide', tl: 'vert', doors: 4, tumble: 0.09, rim: 'alloy', feat: ['bed', 'cladding'] }, tyre: 0.25,
  },
  roadster: {
    q: 'VH-SP-03', name: 'רודסטר', cat: 'sport', kind: 'car', seats: 2, mass: 1080, power: 135, vmax: 61, drive: 'rwd', mu: 1.25, gears: 6, colors: [P.red, P.pearl, P.blue, P.graphite, P.seagreen],
    d: { L: 4.2, W: 1.8, H: 1.25, wb: 2.333, of: 0.859, hood: 1.4, ws: 0.513, roof: 0.84, rw: 0.28, trunk: 1.167, nose: 0.657, belt: 0.911, tail: 0.953, gc: 0.12, wd: 0.66 },
    ds: { zf: 0.2, pf: 2.4, zr: 0.12, pr: 2.9, fl: 1.5, hl: 'slim', gr: 'oval', tl: 'L', doors: 2, tumble: 0.2, rim: 'sport', feat: ['openTop'] }, tyre: 0.25,
  },
  longvan: {
    q: 'VH-VN-02', name: 'ואן מטען ארוך', cat: 'work', kind: 'car', seats: 3, mass: 2700, power: 140, vmax: 42, drive: 'rwd', mu: 1.0, gears: 6, colors: [P.pearl, P.silver, P.graphite, P.blue],
    d: { L: 6, W: 2.05, H: 2.5, wb: 3.818, of: 1.004, hood: 0.785, ws: 0.818, roof: 4.2, rw: 0, trunk: 0.196, nose: 1, belt: 1.143, tail: 1.122, gc: 0.19, wd: 0.7, cab: 1.364 },
    ds: { zf: 0.06, pf: 5.5, zr: 0.03, pr: 9, fl: 0.5, hl: 'rect', gr: 'wide', tl: 'vert', doors: 2, tumble: 0.04, rim: 'van', feat: ['vanBox'] }, tyre: 0.23,
  },
  boxamb: {
    q: 'VS-AM-02', name: 'אמבולנס עם תיבה', cat: 'service', kind: 'truck', seats: 4, mass: 5000, power: 150, vmax: 40, drive: 'rwd', mu: 1.0, gears: 6, colors: [P.pearl], livery: 'ambulance', siren: true,
    d: { L: 7, W: 2.4, H: 3, wb: 4.092, of: 1.023, hood: 1.023, ws: 0.485, roof: 1.508, rw: 0.032, trunk: 3.952, nose: 1.1, belt: 1.3, tail: 1.2, gc: 0.24, wd: 0.7, box: 3 },
    ds: { zf: 0.06, pf: 5.5, zr: 0.02, pr: 10, fl: 0.5, hl: 'rect', gr: 'wide', tl: 'vert', doors: 2, tumble: 0.04, rim: 'van', feat: ['cargoBox', 'beacon'] },
  },
  heavytow: {
    q: 'VS-TW-02', name: 'גרר כבד', cat: 'service', kind: 'truck', seats: 2, mass: 11000, power: 280, vmax: 30, drive: 'rwd', mu: 0.96, gears: 8, colors: [P.yellow, P.orange, P.pearl], tow: true,
    d: { L: 9.5, W: 2.55, H: 3.1, wb: 5.383, of: 1.425, hood: 0.317, ws: 0.369, roof: 1.794, rw: 0.021, trunk: 6.998, nose: 1.395, belt: 1.55, tail: 1.24, gc: 0.28, wd: 0.95 },
    ds: { zf: 0.05, pf: 6.5, zr: 0.02, pr: 10, fl: 0.4, hl: 'rect', gr: 'ribs', tl: 'vert', doors: 2, tumble: 0.03, rim: 'truck', feat: ['flatdeck', 'beaconAmber', 'boom'] },
  },
  cabrio: {
    q: 'VH-PR-05', name: 'קבריולט יוקרה', cat: 'lux', kind: 'car', seats: 4, mass: 2000, power: 350, vmax: 75, drive: 'rwd', mu: 1.24, gears: 10, colors: [P.pearl, P.bordeaux, P.blue, P.black, P.silver],
    d: { L: 4.77, W: 1.92, H: 1.35, wb: 2.873, of: 0.922, hood: 1.548, ws: 0.7, roof: 1.145, rw: 0.445, trunk: 0.933, nose: 0.765, belt: 1.035, tail: 1.069, gc: 0.13, wd: 0.73 },
    ds: { zf: 0.17, pf: 2.6, zr: 0.1, pr: 3.2, fl: 1.2, hl: 'slim', gr: 'big', tl: 'line', doors: 2, tumble: 0.2, rim: 'multi', feat: ['openTop', 'quad', 'chromeLine'] }, tyre: 0.27,
  },
  // מונית 1 (סיפור הצד "הרכב באסם"): מונית משנות השמונים — פנסים עגולים, פגושי כרום, גג לבן; איטית. השלט והמונה — sidestories/act_barn.js
  oldtaxi: {
    q: 'VS-TX-02', name: 'מונית 1', cat: 'service', kind: 'car', seats: 5, mass: 1400, power: 74, vmax: 21, drive: 'rwd', mu: 1.02, gears: 4, colors: ['#E9A91C'], livery: 'taxi',
    d: { L: 4.62, W: 1.76, H: 1.47, wb: 2.74, of: 0.86, hood: 1.36, ws: 0.5, roof: 1.42, rw: 0.4, trunk: 0.94, nose: 0.82, belt: 0.98, tail: 0.98, gc: 0.17, wd: 0.66 },
    ds: { zf: 0.06, pf: 4.5, zr: 0.05, pr: 5, fl: 0.6, hl: 'round', gr: 'ribs', tl: 'vert', doors: 4, tumble: 0.12, rim: 'steel', feat: ['chromeBumpers', 'whiteRoof'], lamp: { hc: [0.62], hr: 0.1, hy: 0.7 } },
  },
  jogger: {
    q: 'VH-MV-04', name: 'סטיישן 7 מקומות', cat: 'mpv', kind: 'car', seats: 7, mass: 1250, power: 81, vmax: 50, drive: 'fwd', mu: 1.06, gears: 6, colors: [P.orange, P.graphite, P.pearl, P.silver, P.blue],
    d: { L: 4.55, W: 1.78, H: 1.63, wb: 2.901, of: 0.739, hood: 0.948, ws: 0.853, roof: 2.18, rw: 0.209, trunk: 0.36, nose: 0.895, belt: 1.073, tail: 1.054, gc: 0.2, wd: 0.66 },
    ds: { zf: 0.1, pf: 3.6, zr: 0.05, pr: 5, fl: 1.1, hl: 'slim', gr: 'wide', tl: 'vert', doors: 4, tumble: 0.11, rim: 'alloy', feat: ['rails', 'cladding'] },
  },
};
Object.assign(T, X, W2, X3, luxTypes(P)); // luxTypes — דגמי היוקרה והעל (r6-luxury)
applyBodies(T); // r9-cars: הגוף, החזית והאחור החדשים — מראה בלבד
applyLooksC(T); // r9-cars-c: ספורט, יוקרה ומיוחדים — דגם אחרי דגם

// ---- r4-gfx: צי טורבו (בקשת הבעלים: "משאיות עם הלוגו — זו ההצלחה של השחקן") — גופים קיימים, בצהוב ושחור של טורבו ועם הלוגו
// (trim.js liveryBands / decals, השלטים באטלס של plates.js). אותן מידות ואותה פיזיקה של דגם הבסיס. מי שמציב אותם: growth/fleet.js
{
  const Y = '#F5B700', noF = (d, ...x) => ({ ...d, feat: (d.feat || []).filter((f) => !x.includes(f)) });
  // base — דגם המקור (לבדיקות "איזה סוג זה" בתא הנהג, במושב ובפיזיקה)
  T.carrier_empty = { ...T.carrier, base: 'carrier', q: 'VH-TR-06', name: 'מוביל רכבים ריק', mass: 9500, d: { ...T.carrier.d, H: 2.95 }, ds: { ...T.carrier.ds, feat: ['carrier'] } }; // בלי המכוניות: אותה גאומטריה חוץ מהן
  T.watertank = { ...T.tanker, base: 'tanker', q: 'TB-TR-07', name: 'מכלית מים', colors: ['#3f8fc4'], ds: { ...T.tanker.ds, feat: ['tanker', 'water'] } }; // m45: בלי שלטי דלק וחומר דליק
  // הטנדר הישן של זאב (m01 והלאה; ALIAS הישן הפנה ל-oldpickup): המידות, המושבים, הגלגלים, הפיזיקה והארגז של pickup, בגוף ישן — פנסים עגולים,
  // סבכת פסים, פגושי כרום וצלחות פח. הצבע הדהוי, החלודה והדלת בגוון האחר — בשיידר (trim.js · liveryBands, feat 'worn'). לא נמכר ולא בתנועה
  T.pickup_old = {
    ...T.pickup, base: 'pickup', cat: 'service', q: 'TB-PK-00', name: 'הטנדר הישן של זאב', colors: ['#2f6fb0'], tyre: 0.27, livery: undefined,
    d: { L: 5.33, W: 1.86, H: 1.82, wb: 3.08, of: 0.918, hood: 1.52, ws: 0.4, roof: 1.55, rw: 0.099, trunk: 1.761, nose: 1.08, belt: 1.22, tail: 1.18, gc: 0.23, wd: 0.78, floor: 0.88 },
    ds: { zf: 0.05, pf: 3.6, zr: 0.025, pr: 7, fl: 1.2, hl: 'round', gr: 'ribs', tl: 'round', doors: 4, tumble: 0.06, rim: 'steel', feat: ['tonneau', 'chromeBumpers', 'worn'],
      lamp: { hc: [0.67], hy: 0.86, hr: 0.12, lift: 0.035, ind: [0.67, 0.65, 0.042], tc: [0.8], ty: 0.98, tr: 0.062, gw: 0.52, gy0: 0.62, gy1: 0.98, pf: 0.325 } },
  };
  const mk = (base, q, name, cat, x = {}) => ({ ...T[base], base, q, name, cat, colors: [Y], livery: 'turbo', ...x });
  Object.assign(T, {
    turbo_truck: mk('truck', 'TB-TR-01', 'משאית טורבו', 'heavy'),
    turbo_light: mk('truck', 'TB-LT-01', 'משאית משלוחים טורבו', 'heavy', {
      mass: T.lighttruck.mass, power: T.lighttruck.power, d: { ...T.lighttruck.d, box: 2.85 }, ds: { ...noF(T.lighttruck.ds, 'dropside'), feat: ['cargoBox'] },
    }),
    turbo_tow: mk('tow', 'TB-TW-01', 'גרר טורבו', 'heavy'),
    turbo_heavytow: mk('heavytow', 'TB-TW-02', 'גרר כבד טורבו', 'heavy'),
    // בלי זרוע המנוף: היא עוברת בדיוק איפה שהאמבולנס (6.4 מ') יושב על המשטח (g3)
    turbo_flatbed: mk('heavytow', 'TB-TW-03', 'גרר משטח ארוך טורבו', 'heavy', { ds: noF(T.heavytow.ds, 'boom') }),
    turbo_van: mk('cargovan', 'TB-VN-01', 'ואן שירות טורבו', 'work'),
    turbo_pickup: mk('workpickup', 'TB-PK-01', 'טנדר טורבו', 'work'),
    turbo_bus: mk('longvan', 'TB-MB-01', 'אוטובוסון טורבו', 'work', { seats: 8, ds: { ...noF(T.longvan.ds, 'vanBox'), doors: 4 } }),
    // האוטובוס העירוני של חברת האוטובוסים (r5-econ: הנכס co_bus) — שלושת הקווים נוסעים בו אחרי הקנייה (traffic/transit.js)
    turbo_citybus: mk('bus', 'TB-BS-01', 'אוטובוס עירוני טורבו', 'work', { ds: { ...T.bus.ds, feat: [...T.bus.ds.feat, 'blackPillars'] } }),
    turbo_ambulance: mk('ambulance', 'TB-AM-01', 'אמבולנס טורבו', 'service'),
    turbo_taxi: mk('taxi', 'TB-TX-01', 'מונית טורבו', 'service'),
    semi_turbo: mk('semi', 'TB-TR-03', 'ראש תורן טורבו', 'heavy'),
    conttruck_turbo: mk('conttruck', 'TB-TR-02', 'משאית מכולות טורבו', 'heavy'),
    tanker_turbo: mk('tanker', 'TB-TR-04', 'מכלית דלק טורבו', 'heavy'),
    carrier_turbo: mk('carrier', 'TB-TR-05', 'מוביל רכבים טורבו', 'heavy'),
  });
}
applyFleet(T); // r9-cars: הקבינות ודגמי הצי
Object.assign(T, TUK); // טוק־טוק (r9-cars-a): form 'tuk', הגאומטריה — looks_a_tuk.js
applyA(T); // r9-cars-a: פרטיים, משפחתיים, טנדרים ומוניות — כל דגם לפי רכב אחד (looks_a.js)
applyB(T); // r9-cars-b: מסחריות, משאיות, גררים, אמבולנסים וכבאיות — כל דגם לפי רכב אמיתי אחד
export const FLEET = Object.keys(T).filter((k) => T[k].livery === 'turbo');

// ---- הפנסים לפי הדגם (r7-cars2): חריגים מהכלל של lamps.js, במטרים — מהרכב האמיתי שהוא הייחוס ומהנתונים המדויקים של המשחק
// הישן (המקור: quarry/vehicles/lights.js — LAMP_M). hs/ts — סגנון; hc/tc — מרכזי פנסים עגולים (x), hy/ty — גובה המרכז, hr/tr — רדיוס;
// ht/tt — הקצה העליון, hh/th — הגובה, hx0/hx1, tx0/tx1 — הקצוות; ind — איתות עגול נפרד [x, y, r]; gw/gy0/gy1 — הגריל; pf/pr — הלוחיות
export const LAMP = {
  // מיני 5 דלתות: פנסים עגולים גדולים בפינות העליונות (קוטר ~20 ס"מ), פנסים אחוריים אנכיים בפינות
  hatch: { hs: 'round', hc: [0.56], hr: 0.1, ts: 'vert', tx0: 0.6 },
  // עגולים 7″ בלוח החזית, האיתות בפינת הכנף, אשכול קטן ונמוך בפינות האחוריות
  jeep: { hc: [0.6], hr: 0.092, hy: 0.93, ind: [0.79, 0.93, 0.04], tt: 1.02, th: 0.32, tx0: 0.66 },
  // פנסי ארגז אנכיים גבוהים בפינות הארגז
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
// ---- r5-boats: 10 הדגמים של חנות הסירות (boats/catalog.js — MODELS.vtype). המידות והקו מ-BOAT_T (t34), המהירות = קשר × 1.3.
// b.as — הצורה של mesh_boat.js שמשמשת לדגם (עם מתיחה למידות), כשאין לו צורה משלו ב-mesh_boats5.js. shop — מזהה הדגם בקטלוג.
// seatAt [x, y, z] — המושב של הנהג בציר הסירה: z — הרצפה שעליה רגליו (באופנוע ים — 0.42 מ' מתחת לאוכף). nav — הפנסים, על הסירה. ----
{
  const S = (kn) => Math.round(kn * 0.514444 * 1.3 * 10) / 10;
  const SH = {
    console: { bow: 0.36, stern: 0.05, tr: 0.88, sheer: 0.35 }, sport: { bow: 0.34, stern: 0.05, tr: 0.88, sheer: 0.4 }, fish: { bow: 0.34, stern: 0.1, tr: 0.8, sheer: 0.45 },
    jetski: { bow: 0.45, stern: 0.05, tr: 0.8, sheer: 0.15, bp: 1.4, bq: 0.8 }, motor: { bow: 0.36, stern: 0.06, tr: 0.88, sheer: 0.3 }, rent: { bow: 0.38, stern: 0.06, tr: 0.86, sheer: 0.25 }, sail: { bow: 0.38, stern: 0.05, tr: 0.7, sheer: 0.3 }, speed: { bow: 0.42, stern: 0.04, tr: 0.9, sheer: 0.25, bp: 1.5, bq: 0.75 },
    cruiser: { bow: 0.34, stern: 0.05, tr: 0.86, sheer: 0.5, bp: 1.7, bq: 0.62 }, yacht: { bow: 0.3, stern: 0.05, tr: 0.84, sheer: 0.6, bp: 1.7, bq: 0.62 },
  };
  const N = (id, shop, q, name, t34, L, B, fb, draft, mass, power, kn, seats, hull, stripe, deck, as, seatAt, nav, extra = {}) => {
    T[id] = { q, name, kind: 'boat', seats, mass, power, vmax: S(kn), drive: 'rwd', mu: 1, gears: 1, colors: [hull], shop, seatAt, b: { L, B, fb, draft, t34, as, shape: SH[t34], lv: { hull, stripe, deck, boot: '#2a2f35' } }, nav, fish0: { 'F-600': 1, 'F-740': 1, 'F-1100': 2 }[shop] || 0, turnK: { 'J-110': 0.95, 'J-180': 1, 'M-650': 0.8, 'M-600': 0.78, 'F-600': 0.8, 'F-740': 0.68, 'M-800': 0.64, 'F-1100': 0.5, 'R-380': 1, 'S-720': 0.42, 'Y-46': 0.4, 'Y-60': 0.3 }[shop], ...extra };
  };
  N('boat_f600', 'F-600', 'F3-RB-A', 'דייג 600', 'console', 6, 2.4, 0.9, 0.42, 1100, 105, 22, 3, '#f5f5f1', '#1d6fa5', '#d8d3c4', null, [-0.75, -0.24, 0.5], { mast: [-0.2, 0, 2.64], side: [2.0, 0.84, 1.24], stern: [-2.93, 0.62, 1.11] });
  N('boat_f740', 'F-740', 'F3-RB-B', 'ים תיכון 740', 'sport', 7.4, 2.8, 1.05, 0.5, 2100, 225, 28, 5, '#1f3f66', '#e8e4d8', '#e6e0d0', null, [0.45, -0.42, 0.6], { mast: [-0.72, 0, 3.22], side: [2.4, 1.0, 1.43], stern: [-3.63, 0.9, 1.29] });
  N('boat_f1100', 'F-1100', 'SH-FB-01', 'לבנטין 1100', 'fish', 11, 3.5, 0.9, 0.9, 9000, 300, 16, 6, '#2a5a8a', '#f2f0e8', '#c9a77a', 'fishboat', [0.62, -0.62, 0.9], T.fishboat.nav);
  N('boat_j110', 'J-110', 'SH-JS-01', 'גל 110', 'jetski', 3.6, 1.3, 0.5, 0.24, 420, 82, 42, 2, '#f4f4f4', '#d8302a', '#2a2f35', null, [-0.21, 0, 0.57], { mast: [-1.7, 0.42, 1.06], side: [0.95, 0.47, 0.76], stern: [-1.76, -0.3, 0.62] }, { jet: true });
  N('boat_j180', 'J-180', 'SH-JS-02', 'ברק 180', 'jetski', 3.8, 1.4, 0.5, 0.25, 460, 134, 52, 3, '#1d1f22', '#f2c230', '#2a2f35', null, [-0.23, 0, 0.48], { mast: [-1.8, 0.44, 0.98], side: [0.95, 0.4, 0.765], stern: [-1.85, -0.3, 0.58] }, { jet: true });
  N('boat_m600', 'M-600', 'SH-MB-02', 'חופית 600', 'motor', 6, 2.4, 1, 0.45, 1200, 135, 30, 6, '#f6f6f2', '#1d6fa5', '#d8c9a8', null, [-0.25, -0.55, 0.52], { mast: [-2.75, -0.86, 1.84], side: [2.0, 0.86, 1.27], stern: [-2.93, 0.7, 1.2] });
  N('boat_m650', 'M-650', 'SH-SP-01', 'חץ 650', 'speed', 6.5, 2.3, 0.8, 0.42, 1250, 210, 46, 4, '#d8302a', '#f4f4f4', '#e8e8e8', null, [-0.35, -0.44, 0.44], { mast: [-1.95, -0.36, 2.215], side: [2.0, 0.7, 1.02], stern: [-3.18, 0.7, 1.0] });
  N('boat_m800', 'M-800', 'SH-MB-03', 'אלמוג 800', 'motor', 8, 2.7, 1.1, 0.55, 2300, 250, 34, 8, '#f6f6f2', '#2a2f35', '#d8c9a8', null, [0.05, -0.55, 0.62], { mast: [-1.66, -0.4, 2.71], side: [2.7, 0.93, 1.5], stern: [-3.93, 0.85, 1.32] });
  // הצורות של שני אלה — mesh_boats6.js (seatAt ו-nav: SEAT6 / NAV6 שם)
  N('boat_r380', 'R-380', 'SH-RB-02', 'גומי 380', 'rent', 3.8, 1.8, 0.35, 0.2, 260, 19, 20, 4, '#8f979c', '#d8302a', '#5b6166', null, [-0.8, 0.34, 0.24], { mast: [-1.4, -0.42, 1.2], side: [0.72, 0.655, 0.65], stern: [-1.62, -0.67, 0.65] }, { lift: 0.3 });
  N('boat_s720', 'S-720', 'SH-SL-02', 'רוח 720', 'sail', 7.2, 2.5, 0.75, 0.7, 2200, 26, 11, 5, '#f6f6f2', '#1d6fa5', '#c9a77a', null, [-2.75, 0, 0.52], { mast: [0.5, 0, 9.42], side: [2.55, 0.56, 1.27], stern: [-3.45, 0.72, 1.06] }, { sail: true });
  N('boat_y46', 'Y-46', 'SH-PB-01', 'אופק 46', 'cruiser', 14, 4.2, 1.7, 0.95, 13000, 780, 26, 10, '#f6f8fa', '#1d3a63', '#c9a77a', null, [1.0, -0.75, 1.5], { mast: [-2.84, 0, 4.44], side: [3.0, 1.86, 2.17], stern: [-6.93, 1.2, 1.93] });
  N('boat_y60', 'Y-60', 'SH-YT-03', 'אדמירל 60', 'yacht', 18, 4.9, 1.95, 1.2, 26000, 1350, 24, 12, '#f6f8fa', '#24497a', '#c9a77a', null, [0.55, -0.75, 3.84], { mast: [-3.6, 0, 7.41], side: [4.0, 2.25, 2.68], stern: [-8.92, 1.4, 2.27] });
}

export const ALIAS = { van: 'minivan', hatchback: 'hatch', sports: 'sport', fire: 'firetruck', boat: 'motorboat', fishing: 'fishboat', oldtruck: 'oldpickup', truck_turbo: 'turbo_truck', tractor: 'semi',
  // תפקידי הסיפור (missions): הטנדר של זאב, הגרר, מכונית המרוץ, סירת המנוע, הקופה של שוקי
  tow_truck: 'tow', race_car: 'wedge', boat_motor: 'motorboat', shuki_coupe: 'sport' };
for (const k of Object.keys(LAMP)) if (T[k] && T[k].ds) T[k].ds.lamp = T[k].ds.nu ? { ...LAMP[k], ...T[k].ds.lamp } : LAMP[k];
T.turbo_citybus.ds.lamp = LAMP.bus;
export const TYPES = Object.keys(T);
export const PRIVATE_BASE = ['hatch', 'sedan', 'jeep', 'pickup', 'sport', 'wedge', 'comet', 'suv', 'minivan', 'luxury', 'ev', 'oldpickup'];
export const SERVICE_BASE = ['taxi', 'police', 'ambulance', 'firetruck', 'bus', 'truck', 'tow'];
// r3-car-types: הקבוצות כוללות את כל הדגמים (19 הוותיקים + 32 של r7-cars2). שירות = דגם עם עיצוב שירות (livery) או צופר
const isSvc = (k) => k === 'pickup_old' || SERVICE_BASE.includes(k) || ['service', 'work', 'heavy'].includes(T[k].cat) && !!(T[k].livery || T[k].siren);
export const BIKES = Object.keys(T).filter((k) => T[k].form && T[k].form !== 'tractor' && k !== 'horse');
export const SERVICE = [...SERVICE_BASE, ...Object.keys(T).filter((k) => !SERVICE_BASE.includes(k) && T[k].kind !== 'boat' && isSvc(k))];
export const PRIVATE = [...PRIVATE_BASE, ...Object.keys(T).filter((k) => !PRIVATE_BASE.includes(k) && T[k].kind !== 'boat' && T[k].form !== 'tractor' && k !== 'horse' && !SERVICE.includes(k))];
// הקבוצות של אולם התצוגה (cat): לכל דגם — הקבוצה שלו (הוותיקים לפי הסוג)
const CAT0 = { hatch: 'city', sedan: 'family', jeep: 'suv', pickup: 'pickup', sport: 'sport', wedge: 'sport', comet: 'sport', suv: 'suv', minivan: 'mpv', luxury: 'lux', ev: 'family', oldpickup: 'pickup' };
export const CAT_NAMES = { city: 'עירוניות', family: 'משפחתיות', suv: 'ג׳יפים ושטח', mpv: 'מיניוואנים', pickup: 'טנדרים', sport: 'ספורט', lux: 'יוקרה', work: 'מסחריות ומשאיות', moto: 'דו־גלגליים וטרקטורון', service: 'שירות וחירום' };
export const CATS = Object.keys(CAT_NAMES);
export function catOf(k) {
  k = baseOf(k);
  const t = T[k];
  if (!t || t.kind === 'boat') return null;
  if (SERVICE.includes(k) && !t.form) return 'service';
  if (t.cat === 'heavy') return 'work';
  return t.cat || CAT0[k] || (t.kind === 'car' ? 'family' : 'work');
}
// הצבע ברחוב (r9-cars): רכב יומיומי מקבל צבע מהתמהיל של הרחוב (data/traffic/config.json · colors — רוב לבן, כסוף, אפור ושחור);
// ספורט, יוקרה, דו־גלגלי, משאיות, רכבי שירות ודגמים מיוחדים — מהצבעים שלהם
const OWN_PAINT = new Set(['cyber', 'sixsix', 'monster', 'buggy', 'camper', 'jeepopen', 'oldpickup', 'offpickup', 'tractor']);
export const ownPaint = (k) => { const t = T[baseOf(k)] || T[k]; return !t || t.colors.length < 2 || t.kind === 'truck' || t.kind === 'bus' || OWN_PAINT.has(baseOf(k)) || ['sport', 'lux', 'moto', 'service'].includes(catOf(k)); };
export const FISHING_BOATS = ['seagull', 'albatross', 'schoolboat']; // להשכרה בלבד (systems/fishing/sea)
export const BOATS = Object.keys(T).filter((k) => T[k].kind === 'boat' && !FISHING_BOATS.includes(k)); // 3 של הסיפור ו-12 של חנות הסירות (r5-boats)

export function resolveType(type) {
  if (T[type] || AIR[type] || ARMY[type]) return type;
  if (AIR_ALIAS[type]) return AIR_ALIAS[type];
  if (ALIAS[type]) return ALIAS[type];
  if (typeof type === 'string' && SIZED.test(type) && T[baseOf(type)] && T[baseOf(type)].kind === 'boat') return type;
  return null;
}

// r6-moored: סירה במידות אחרות — 'boat_y60@20x5.3' (אורך × רוחב במטרים): אותו דגם ואותה גאומטריה, מתוחים למידות של הסירה
// שחנתה במקום. השם הוא גם הסוג בשמירה, ולכן הסירה נטענת באותו גודל
const SIZED = /^[a-z0-9_]+@[\d.]+x[\d.]+$/;
export const baseOf = (type) => { const i = typeof type === 'string' ? type.indexOf('@') : -1; return i < 0 ? type : type.slice(0, i); };
export function sizedBoat(type, L, B) {
  const b = T[type] && T[type].b;
  return !b || (Math.abs(b.L - L) < 0.35 && Math.abs(b.B - B) < 0.15) ? type : `${type}@${Math.round(L * 100) / 100}x${Math.round(B * 100) / 100}`;
}
function sized(id) {
  const t = T[baseOf(id)], [L, B] = id.slice(id.indexOf('@') + 1).split('x').map(Number), b = t.b;
  const kz = L / b.L, kx = B / b.B, ky = Math.sqrt(kx * kz), p = (q) => q && [q[0] * kz, q[1] * kx, q[2] * ky];
  return {
    ...t, mass: Math.round(t.mass * kx * ky * kz), power: t.power * kx * kz, vmax: t.vmax * Math.sqrt(Math.min(1, kz)), lift: t.lift ? t.lift * ky : t.lift,
    b: { ...b, L, B, fb: b.fb * ky, draft: b.draft * ky }, seatAt: p(t.seatAt), nav: { mast: p(t.nav.mast), side: p(t.nav.side), stern: p(t.nav.stern) }, sc: [kx, ky, kz],
  };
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
// המושב הקדמי במשאית: מטרים מהחרטום. האמבולנס עם התיבה — מכסה מנוע של 1 מ', ולכן המושב רחוק יותר (קודם הנהג ישב בתוך השמשה)
export const cabSeatD = (info) => { if (info.d && info.d.seat) return info.d.seat; const t = info.base || info.id; return t === 'tow' ? 1.5 : t === 'boxamb' ? 1.95 : 1.0; };
export function mkInfo(type) {
  const id = resolveType(type);
  if (!id) return null;
  if (cache.has(id)) return cache.get(id);
  const t = T[id] || AIR[id] || ARMY[id] || sized(id); // sized — סירה חונה במידה משלה; AIR — כלי טיס (r5-fly, air/types.js): דגם לכל דבר, אבל לא ב-TYPES
  shapeKeys();
  const info = {};
  for (const key of KEYS) info[key] = key === 'id' ? id : t[key];
  if (t.d) { const d = {}; for (const key of DKEYS) d[key] = t.d[key]; info.d = d; }
  info.len = undefined; info.w = undefined; info.h = undefined; info.wb = undefined; info.r = undefined; info.tw = undefined;
  info.zF = undefined; info.zR = undefined; info.track = undefined;
  info.taxiSign = !!(t.ds && Array.isArray(t.ds.feat) && t.ds.feat.includes('taxiSign'));
  info.v2 = t.v2 || 0; // r9-base: מהירות עם מבער
  info.sc = t.sc || null; // [רוחב, גובה, אורך] — המתיחה של הגאומטריה (sizedBoat)
  if (t.kind === 'air') {
    info.len = t.a.L; info.w = t.a.W; info.h = t.a.H; info.wb = t.a.L * 0.3; info.r = 0.2; info.tw = 0.15;
    info.a = t.a; info.air = t.air; info.amph = t.amph || null; info.climb = t.climb; info.sink = t.sink; info.ds = { feat: [] }; info.d = { L: t.a.L, W: t.a.W, H: t.a.H, gc: 0.5, hood: 1, ws: 0.5, nose: 1, belt: 1, tail: 1 };
  } else if (t.kind === 'boat') {
    info.len = t.b.L; info.w = t.b.B; info.h = (t.b.fb + 1.2); info.wb = t.b.L * 0.6;
  } else {
    const d = t.d;
    info.len = d.L; info.w = d.W; info.h = d.H; info.wb = d.wb;
    info.r = d.wd / 2;
    info.tw = t.tyre || (t.kind === 'car' ? (id === 'sport' || id === 'wedge' || id === 'comet' ? 0.29 : id === 'jeep' || id === 'pickup' || id === 'suv' || id === 'oldpickup' ? 0.27 : (t.base || id) === 'ambulance' ? 0.24 : 0.225) : 0.3);
    info.zF = d.of - d.L / 2; // הסרן הקדמי (z מקומי; החרטום ב-‎-L/2)
    info.zR = d.of + d.wb - d.L / 2;
    info.track = d.W - info.tw - 0.05;
    if (t.pTrack) info.track = t.pTrack; // דו־גלגלי / טרקטורון: מסלול פיזיקלי רחב (יציבות); הגלגלים בתמונה — לפי הצורה
  }
  cache.set(id, info);
  return info;
}
