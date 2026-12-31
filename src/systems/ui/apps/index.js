// רישום האפליקציות של הטלפון שבקבצים נפרדים. כל מודול: export default function (K) → { views: {app: (v) => nodes}, onTick?(open), onClose?(), onEvent?(type, e) }.
// K — ערכת הכלים של phone.js (U, tok, h, item, btn, sec, empty, refresh, close, openApp, body, phoneRoot…).
import garage from './garage.js';
import business from './business.js';
import team from './team.js';
import radio from './radio.js';
import journal from './journal.js';
import flights from './flights.js';
import growth from './growth.js';
import house from './house.js';
import farm from './farm.js';
import safari from './safari.js';
import air from './air.js';
import boats from './boats.js'; // r5-boats
import mycar from './mycar.js'; // דלק, מצב וגרירה (r5-careers)
import licenses from './licenses.js'; // הרישיונות ומרכז הרישוי
import stuff from './stuff.js';
import news from './news.js';
import goals from './goals.js';
import weather from './weather.js';
import gallery from './gallery.js';
import map9 from './map9.js'; // המפה של אליקים ויוני (פרק 9)
import fish from '../../fishing/life/app.js';

export const APP_MODULES = { garage, business, team, radio, journal, flights, growth, house, farm, safari, fish, stuff, news, air, boats, mycar, licenses, goals, weather, gallery, map9 };
