// r9-cars-a: החישוקים של דגמי looks_a_*.js, לטבלת הסגנונות של mesh_wheel.js
import { CITY_RIMS } from './looks_a_city.js';
import { SEDAN_RIMS } from './looks_a_sedan.js';
import { CAB_RIMS } from './looks_a_cab.js';
import { WAGON_RIMS } from './looks_a_wagon.js';
import { OWN_RIMS } from './looks_a_own.js';
import { MPV_RIMS } from './looks_a_mpv.js';
import { PICK_RIMS } from './looks_a_pick.js';
export const rimsA = (FIN) => ({ ...CITY_RIMS(FIN), ...SEDAN_RIMS(FIN), ...CAB_RIMS(FIN), ...WAGON_RIMS(FIN), ...OWN_RIMS(FIN), ...MPV_RIMS(FIN), ...PICK_RIMS(FIN) });
