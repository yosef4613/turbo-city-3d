// מידות האוניות שנבנות בגודל אחר מ-BOAT_T.real (quarry/vehicles/boats.js): [אורך, רוחב, גובה הסיפון]. בלי three —
// משותף לבונה (traffic/ships_q.js) ולבדיקת לוח התנועה (tests/port/fleet.mjs). type — צורת הגוף והצבעים מ-BOAT_T
import { BOAT_T } from '../../../quarry/vehicles/boats.js';
import { FERRY } from '../../shared/ferry.js';

export const SIZES = {
  carferry: { type: 'ferry', L: FERRY.L, B: FERRY.B, fb: FERRY.fb },
  container: { L: 132, B: 21 }, feeder: { type: 'container', L: 88, B: 15.5, fb: 5.2 }, bulk: { L: 98, B: 16.5, fb: 6 },
  cruise: { type: 'tour', L: 150, B: 24, fb: 7.5 }, police: { type: 'coast', L: 19, B: 5.2, fb: 1.35 }, fire: { type: 'tug', L: 28, B: 7.6, fb: 1.9 },
  sloop: { type: 'sail', L: 14, B: 4.2, fb: 1.15 }, mega: { type: 'yachtL', L: 48, B: 9.4, fb: 3.2 },
};
export function shipSize(kind) { const s = SIZES[kind] || {}, T = BOAT_T[s.type || kind]; return { type: s.type || kind, L: s.L || T.real[0], B: s.B || T.real[1], fb: s.fb || T.fb }; }
