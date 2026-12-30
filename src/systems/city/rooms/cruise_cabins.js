// "כוכב הים" — קומת התאים (r7-cruise)
import { m, WALLS } from './cruise_parts.js';
import { ROOM, STAIR2 } from './cruise_plan.js';

const W = WALLS.grand, carpet = m('carpet', '#1d3f6e');
export const rooms = {
  cabhall: { id: 'cabhall', name: 'קומת התאים', r: ROOM.cabhall, h: 2.7, ...W, floor: carpet, floorHole: STAIR2.r, windows: [{ side: 'e', n: 3, w: 2 }] }, corridor: { id: 'corridor', name: 'מסדרון התאים', r: ROOM.corridor, h: 2.5, ...W, floor: carpet },
  cabin: { id: 'cabin', name: 'תא 214', r: ROOM.cabin, h: 2.5, ...W, floor: carpet }, cabin2: { id: 'cabin2', name: 'תא 218', r: ROOM.cabin2, h: 2.5, ...W, floor: carpet },
  suiteent: { id: 'suiteent', name: 'הסוויטה, מבואה', r: ROOM.suiteent, h: 2.7, ...W, floor: carpet }, suite: { id: 'suite', name: 'הסוויטה', r: ROOM.suite, h: 2.7, ...W, floor: carpet }, suitebath: { id: 'suitebath', name: 'חדר הרחצה', r: ROOM.suitebath, h: 2.7, ...W, floor: m('marble', '#f0e6d3') }, balcony: { id: 'balcony', name: 'המרפסת', r: ROOM.balcony, h: 2.7, ...W, floor: m('wood', '#b98a5a'), ceil: null, sky: true, noWall: 'nsw', lamps: 'none' },
};
export const furnish = {};
export const people = () => [], actions = [];
export function start() {}
export function step() {}
