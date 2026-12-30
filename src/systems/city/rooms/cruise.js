// "כוכב הים" מבפנים (r7-cruise): לובי, טיילת, תאים, גשר פיקוד וסיפון עליון — מחוברים במדרגות ובמעלית. נבנה על ערכת החדרים (docs/v2/rooms_kit.md).
// כל אזור בקובץ משלו (cruise_<שם>.js) ומייצא: rooms, furnish, people(R), actions, start(R), step(R, dt). כאן: התוכנית, הדלתות, המעלית וההפלגה.
// הצירים — של האונייה (cruise_plan.js): ‎-z החרטום, ‎+x ימין. החלונות פתוחים אל העולם החי (kit_run.js · live).
import * as LB from './cruise_lobby.js';
import * as DN from './cruise_dining.js';
import * as LI from './cruise_library.js';
import * as SH from './cruise_shop.js';
import * as KD from './cruise_kids.js';
import * as CB from './cruise_cabins.js';
import * as BR from './cruise_bridge.js';
import * as SN from './cruise_sun.js';
import { FL, HX, DOOR, STAIR2, STAIR3 } from './cruise_plan.js';
import * as SL from './cruise_sail.js';
import * as SHIP from './cruise_sail_plan.js';

const MODS = [LB, DN, LI, SH, KD, CB, BR, SN], P = Math.PI;
const LIFT = [
  { storey: 4, label: 'הסיפון העליון', at: { x: -2.6, z: -23.7, yaw: P } },
  { storey: 3, label: 'גשר הפיקוד', at: { x: -2.6, z: -18.9, yaw: 0 } },
  { storey: 2, label: 'קומת התאים', at: { x: 1.6, z: -12.6, yaw: P } },
  { storey: 1, label: 'הטיילת: חדר אוכל וספרייה', at: { x: 0, z: 14.4, yaw: P } },
  { storey: 0, label: 'הלובי, החנות וחדר הילדים', at: { x: 0, z: 14.4, yaw: P } },
];
const LIFT_AT = [['lobby', 0, 13.5], ['gallery', 0, 13.5], ['cabhall', 1.6, -13.4], ['bhall', -2.6, -18.1], ['house', -2.6, -24.4]]; // ליד הדלת של המעלית בכל קומה

export default () => {
  const rooms = Object.assign({}, ...MODS.map((q) => q.rooms)), furnish = Object.assign({}, ...MODS.map((q) => q.furnish)), pick = (...a) => a.map((id) => rooms[id]);
  return {
    style: 'lobby', keep: true, ambience: [{ id: 'crowd', volume: 0.035 }],
    storeys: [
      { id: 'lobby', name: 'הלובי', y: FL.lobby, h: 4, horizon: 10, rooms: pick('lobby', 'shop', 'kids'), stairs: LB.stairs, doors: [
        { at: [DOOR.x, DOOR.z], w: 1.5, h: 2.3, kind: 'slide', porch: false }, { at: [7, 12.9], w: 3, h: 2.75, kind: 'open', frame: true, frameColor: '#7a4a2a' }, { at: [-7, 12.9], w: 3, h: 2.75, kind: 'open', frame: true, frameColor: '#7a4a2a' }] },
      { id: 'prom', name: 'הטיילת', y: FL.prom, h: 4.5, horizon: 10, rooms: pick('gallery', 'dining', 'library', 'shul', 'stairhall'), stairs: [{ ...STAIR2, room: 'stairhall' }], doors: [
        { at: [0, 34.9], w: 3.4, h: 2.9, kind: 'open', frame: true, frameColor: '#7a4a2a' }, { at: [-7, 12.9], w: 2.8, h: 2.9, kind: 'open', frame: true, frameColor: '#7a4a2a' }, { at: [7, 12.9], w: 2.8, h: 2.9, kind: 'open', frame: true, frameColor: '#7a4a2a' }, { at: [-6, -2], w: 1.7, h: 2.4, kind: 'open', frame: true, frameColor: '#7a4a2a', sign: 'בית הכנסת' }, { at: [3, -2], w: 2, h: 2.5, kind: 'open', frame: true, frameColor: '#7a4a2a' }] },
      { id: 'cabins', name: 'התאים', y: FL.cabins, h: 2.7, horizon: 10, rooms: pick('cabhall', 'corridor', 'cabin', 'cabin2', 'suiteent', 'suite', 'suitebath', 'balcony'), doors: [
        { at: [4.3, -2], w: 1.8, h: 2.3, kind: 'open', frame: true, frameColor: '#7a4a2a' }, { at: [5.2, 4.2], w: 0.95, h: 2.05, color: '#8a5430' }, { at: [5.2, 12.2], w: 0.95, h: 2.05, color: '#8a5430' }, { at: [3.4, 5], w: 1.1, h: 2.1, color: '#6b3f22' }, { at: [-1.4, 4.6], w: 1.8, h: 2.3, kind: 'open', frame: true, frameColor: '#7a4a2a' }, { at: [1, 7], w: 1.1, h: 2.05, color: '#8a5430' }, { at: [-HX, 7], w: 2.4, h: 2.3, kind: 'slide' }] },
      { id: 'bridge', name: 'גשר הפיקוד', y: FL.bridge, h: 2.9, horizon: 10, rooms: pick('bridge', 'bhall', 'bow'), stairs: [{ ...STAIR3, room: 'bhall' }], doors: [{ at: [-1, -25.4], w: 1.8, h: 2.3, kind: 'open', frame: true, frameColor: '#7a4a2a' }] },
      { id: 'sun', name: 'הסיפון העליון', y: FL.sun, h: 2.7, horizon: 10, rooms: pick('sides', 'sun', 'house'), doors: [{ at: [0, -15.5], w: 2, h: 2.3, kind: 'slide' }] },
    ],
    furnish,
    people: (R) => [SL.DAD, ...MODS.flatMap((q) => (q.people ? q.people(R) : []))],
    actions: [...SL.quest, SL.doorAct, ...LIFT_AT.map(([room, x, z]) => ({ id: 'lift-' + room, room, at: [x, z], r: 1.3, text: 'מעלית', sub: 'לבחור קומה', run: (R) => R.lift(LIFT) })), ...MODS.flatMap((q) => q.actions || [])],
    start(R) { const s = SHIP.ship(); if (s) s.ghost = true; SHIP.aboard(true); SL.start(R); for (const q of MODS) if (q.start) q.start(R); },
    step(R, dt) { for (const D of R.plan.storeys[0].doors) if (D.rooms.length === 1) D.lock = SHIP.canLeave() !== true; SL.step(R, dt); for (const q of MODS) if (q.step) q.step(R, dt); },
    stop(R) { SL.stop(R); const s = SHIP.ship(); if (s) { s.ghost = false; s.rud = 0; } SHIP.aboard(false); },
  };
};
