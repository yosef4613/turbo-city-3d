// "כוכב הים" — גשר הפיקוד (r7-cruise)
import { m, WALLS } from './cruise_parts.js';
import { ROOM, STAIR3 } from './cruise_plan.js';

const W = WALLS.navy;
export const rooms = {
  bridge: { id: 'bridge', name: 'גשר הפיקוד', r: ROOM.bridge, h: 2.9, ...W, floor: m('carpet', '#20344e'), also: ['bow'], windows: [{ side: 'n', a: 0.3, b: 25.7, y0: 1.0, y1: 2.5 }, { side: 'e', a: 0.4, b: 5.6, y0: 1, y1: 2.5 }, { side: 'w', a: 0.4, b: 5.6, y0: 1, y1: 2.5 }] },
  bhall: { id: 'bhall', name: 'חדר המפות', r: ROOM.bhall, h: 2.9, ...W, floor: m('carpet', '#20344e'), ceilHole: STAIR3.r }, bow: { id: 'bow', name: 'החרטום', r: ROOM.bow, h: 2.9, ...W, floor: null, ceil: null, noWall: 'nswe', sky: true, lamps: 'none' },
};
export const furnish = {};
export const people = () => [], actions = [];
export function start() {}
export function step() {}
