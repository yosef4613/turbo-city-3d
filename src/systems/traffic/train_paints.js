// הציורים של כל דגמי הרכבות באטלס המשותף (train_mesh.js · atlasSteps), לפי הסדר — לרכבות עצמן ולציור המוקדם בטעינה (city/index.js)
import { paint as ic } from './train_ic.js';
import { paint as steam } from './train_steam.js';
import { paint as freight } from './train_freight.js';

export const PAINTS = [ic, steam, freight];
