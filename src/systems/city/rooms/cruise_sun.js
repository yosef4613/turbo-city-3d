// "כוכב הים" — הסיפון העליון (r7-cruise)
import { m, WALLS } from './cruise_parts.js';
import { ROOM, STAIR3 } from './cruise_plan.js';

const W = WALLS.grand;
export const rooms = {
  house: { id: 'house', name: 'היציאה לסיפון', r: ROOM.house, h: 2.7, ...W, floor: m('wood', '#b98a5a'), floorHole: STAIR3.r },
  sun: { id: 'sun', name: 'הסיפון העליון', r: ROOM.sun, h: 9, ...W, floor: m('wood', '#c69a66'), ceil: null, sky: true, noWall: 'swe', lamps: 'none' },
};
export const furnish = {};
export const people = () => [], actions = [];
export function start() {}
export function step() {}
