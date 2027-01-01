// הקריירות של המשחק הקודם שנוספו ב-r5-careers (074v_econ ECON_PRO): שליחויות · סיורים · שירותי העירייה · מחסן ומלגזה ·
// לוגיסטיקה · אוטובוס · מגדל הפיקוח. (מונית, משלוחים, אמבולנס, גרר ושירותי קרקע — jobs/*.js; נמל, דיג וחקלאות — מכונות אחרות)
// קובץ משלהן (vite: careers) שנטען ב-missions/index.js לפני המנוע — כדי ש-missions יישאר מתחת ל-1.3 מ"ב.
//
// כל קריירה — מודול עם export default:
//   { id, name, after: 'm05' (משימת הסיפור שאחריה היא נפתחת), lic: 'LIC-05' | null (רישיון שחייבים),
//     depot: { x, z, r?, name, sub } | (E) => {...} — איפה מתחילים אותה בעולם (F ליד המקום, ui.addPlace),
//     desc, icon, color (צוות טורבו בטלפון), quote: [{distance, timeLimit}, …] (טווח השכר הצפוי),
//     data: 'jobs/bus.json' | null (נטען ל-J.data), roles: { bus_city: { types: ['bus'], name, color } } (story.js ROLES),
//     variants: [{ id: 'line', name }, …] — לפחות שלושה מצבים שונים באמת; makeJob מקבל J.v,
//     next(variants) → variant | null (סדר קבוע, רשות), mem(fn) (fn() — אובייקט שנשמר עם המשחק), world(ctx, dt) (בכל צעד, גם בלי משמרת — jobs/desk.js),
//     makeJob(J) → def (כמו jobs/ground.js), handlers: { bus_line: { enter, tick, target, objective, timeLeft, exit, event, debug } } }
//   J = { E, base, here, v, data, dist, randomRoad, choosePoi, poiName, heb }
//   st.req — מה השחקן צריך עכשיו: { role } · { vehicle: true } · { foot: true } · null. st.result = { timeLeft, time, dmg } — לשכר.
import courier from './courier.js';
import tours from './tours.js';
import cityworks from './cityworks.js';
import warehouse from './warehouse.js';
import logistics from './logistics.js';
import bus from './bus.js';
import tower from './tower.js';
import loco from './loco.js'; // r9: נהג קטר, אחרי m49
import { HANDLERS } from '../../steps.js';
import { ROLES } from '../../story.js';

import { createForklift } from './forklift.js';
import { depotKit, pallet } from './depot_kit.js';

/** הכלים המשותפים — למשמרות הנמל (jobs/port.js), שיושב בקובץ של missions */
export const TOOLS = { createForklift, depotKit, pallet };
export const CAREERS = [courier, tours, cityworks, warehouse, logistics, bus, tower, loco].filter((c) => c && c.makeJob);
export const careerById = (id) => CAREERS.find((c) => c.id === id) || null;

const DATA = {};
export async function loadCareers(ctx) {
  for (const c of CAREERS) {
    Object.assign(ROLES, c.roles || {});
    for (const [k, h] of Object.entries(c.handlers || {})) HANDLERS[k] = { career: c.id, ...h };
    if (c.data) DATA[c.id] = await ctx.data.json(c.data).catch(() => null);
  }
  return CAREERS;
}

// ההצעה הבאה: מצב (variant) אחר בכל פעם, עד שעברו על כולם
export function careerJob(J, c, used) {
  const all = c.variants || [{ id: 'std' }];
  let free = all.filter((v) => !used.includes(v.id));
  if (!free.length) { const last = used[used.length - 1]; used.length = 0; free = all.length > 1 ? all.filter((v) => v.id !== last) : all; }
  const v = (c.next && c.next(all)) || free[Math.floor(J.E.rng().next() * free.length)] || all[0]; // next — קריירה שיש לה סדר (מגדל הפיקוח)
  if (!used.includes(v.id)) used.push(v.id);
  const base = { id: 'job:' + c.id, kind: 'job', job: c.id, title: c.name + (v.name ? ' · ' + v.name : ''), giver: c.giver || 'rivi', chapter: 0, start: {}, reward: { money: 0 } };
  const def = c.makeJob({ ...J, v, base, data: DATA[c.id] || null });
  if (def) { if (!def.summary) def.summary = v.desc || c.desc || ''; def.variant = v.id; def.career = c.id; }
  return def;
}
export const careerData = (id) => DATA[id] || null;
