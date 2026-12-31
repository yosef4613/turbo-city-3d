// r9-planes: heli_medevac (אמבולנס), heli_fire (כיבוי), heli_rescue (חילוץ), heli_cargo (תובלה, שני רוטורים), heli_police (משטרה) — אותה ערכה כמו models_shop_heli.js.
// כל דגם: { make() → { hull, blur, fin, logo, rotors, lamps }, seat (כמו SEATS_SHOP), dials (כמו DIALS), hex? { 'r9…': צבע }, glass? — אטימות הזכוכית }
// EXTRAS9: נקודות וחלקים להנפשה בעולם (מים, כבל, וו, פנס). הנקודות בקואורדינטות הדגם (y=0 הקרקע), החלקים — Part: geom(bake(p, () => true, shopColor)).
import { workHeli, LIFT, DOORS, SNORKEL, snorkel, snorkelHead, bucketDoor } from './models_r9_heli_work.js';
import { heliCargo, heliPolice, HOOKS, POLICE } from './models_r9_heli_big.js';
import { cable, hookPart, dials2, dials3 } from './models_r9_heli_kit.js';

const HEX9 = { r9white: '#f2f3ef', r9green: '#1f8a4c', r9yel: '#f4d21f', r9gold: '#e8b32a', r9red: '#c81f1a', r9orange: '#f0701c', r9ink: '#14171b', r9mat: '#2f5f9a', r9water: '#5fb7e6', r9hose: '#2b2f34', r9lens: '#e9f1f4', r9navy: '#17345f', r9grey: '#7d868d', r9pwhite: '#e8e8ea', r9blue: '#1f56c4' };
const up3 = ([x, y, z], u) => [x, +(y + u).toFixed(3), z];
const workSeat = (u) => ({ seat: { x: 0.54, y: 0.78 + u, z: -2.78 }, eye: { x: 0.54, y: 2.0 + u, z: -2.44 }, door: { x: 2.1, z: -2.85 } });
const work = (kind, o) => ({ make: () => workHeli(kind), seat: workSeat(LIFT[kind]), dials: dials3(1.42 + LIFT[kind], -3.575, 0.2, 0.5, 0.38, 0.22), hex: HEX9, ...o });
export const HELIS9 = {
  heli_medevac: work('medevac', { glass: 0.5 }),
  heli_fire: work('fire'),
  heli_rescue: work('rescue'),
  heli_cargo: { make: heliCargo, seat: { seat: { x: 0.6, y: 0.96, z: -5.98 }, eye: { x: 0.6, y: 2.18, z: -5.64 }, door: { x: 2.3, z: -4.66 } }, dials: dials3(1.58, -6.79, 0.2, 0.54, 0.4, 0.23), hex: HEX9 },
  heli_police: { make: heliPolice, seat: { seat: { x: 0.46, y: 0.58, z: -1.62 }, eye: { x: 0.46, y: 1.8, z: -1.3 }, door: { x: 1.95, z: -1.8 } }, dials: dials2(1.21, -2.478, 0.2, -0.21, 0.21, 0.2), hex: HEX9, glass: 0.6 },
};
const F = LIFT.fire;
export const EXTRAS9 = {
  heli_medevac: { searchlight: { at: [0.4, 0.437, -3.316] }, door: { at: [1.18, 0.96, -0.83], side: 1 } },
  heli_fire: { tankAt: [0, F, -0.1], bucketDoorsAt: DOORS.map((p) => up3(p, F)), bucketDoor, snorkelAt: up3([SNORKEL[0] - 0.3, SNORKEL[1] - 0.04, SNORKEL[2] + 0.2], F), snorkel, snorkelHead, searchlight: { at: [0, 0.437 + F, -3.216] } },
  heli_rescue: { hoist: { at: [1.45, 2.88, -0.82] }, cable, hookPart, searchlight: { at: [0, 0.32, -3.283] }, door: { at: [1.18, 0.96, -0.83], side: 1 } },
  heli_cargo: { hook: { at: HOOKS[0] }, hooks: HOOKS, cable, hookPart, searchlight: { at: [0.42, 0.36, -6.645] }, ramp: { at: [0, 0.62, 4.46], w: 2.0, len: 2.4 } },
  heli_police: { searchlight: { at: [POLICE.light[0], POLICE.light[1] - 0.09, POLICE.light[2] - 0.164] }, camera: { at: POLICE.cam } },
};
