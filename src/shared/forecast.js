// התחזית במילים ובמספרים (r8-seasons) — לטלפון (ui/apps/weather.js) ולרדיו (audio/index.js). הנתונים: render.forecast() — הלוח
// שלפיו מזג האוויר באמת משתנה, ולכן מה שכתוב כאן מתקיים.
import { seasonAt, dayHash } from './season.js';

export const KIND_NAME = { clear: 'בהיר', cloudy: 'מעונן', rain: 'גשם', fog: 'ערפל', storm: 'סערה', snow: 'שלג קל' };
const RANK = ['clear', 'cloudy', 'fog', 'rain', 'snow', 'storm'];
const PARTS = [['לפנות בוקר', 0, 6], ['בבוקר', 6, 12], ['בצהריים', 12, 18], ['בערב', 18, 24]];
const MEAN = [19, 29, 21, 11], COOL = { clear: 0, cloudy: -1, fog: -3, rain: -3, storm: -4, snow: -7 };

/** מעלות ביום ובשעה, לפי העונה והמצב */
export function tempAt(day, hour, kind) {
  const w = seasonAt(day, hour).w, m = MEAN[0] * w[0] + MEAN[1] * w[1] + MEAN[2] * w[2] + MEAN[3] * w[3];
  return Math.max(kind === 'snow' ? 0 : 3, Math.round(m + 4.5 * Math.cos(((hour - 15) / 24) * Math.PI * 2) + (dayHash(day, 11) - 0.5) * 4 + (COOL[kind] || 0)));
}
/** יום אחד מתוך משבצות התחזית: { day, kind — הבולט, parts: [{ name, kind, temp }], lo, hi, text } או null */
export function daySummary(slots, day) {
  const D = slots.filter((s) => s.day === day);
  if (!D.length) return null;
  const parts = [];
  for (const [name, a, b] of PARTS) {
    const q = D.filter((s) => s.hour >= a && s.hour < b);
    if (!q.length) continue;
    const kind = q.map((s) => s.kind).sort((x, y) => RANK.indexOf(y) - RANK.indexOf(x))[0];
    parts.push({ name, kind, temp: tempAt(day, Math.min(23, (a + b) / 2), kind) });
  }
  const T = D.map((s) => tempAt(day, s.hour + 1.5, s.kind));
  // מה שקורה לפני שקמים (00:00–06:00) — בציור, ולא קובע את הכותרת
  const main = parts.filter((p) => p.name !== PARTS[0][0]), use = main.length ? main : parts;
  const kind = use.map((p) => p.kind).sort((x, y) => RANK.indexOf(y) - RANK.indexOf(x))[0];
  return { day, kind, parts, lo: Math.min(...T), hi: Math.max(...T), text: words(use, kind) };
}
function words(P, kind) {
  const hit = P.filter((p) => p.kind === kind), rest = P.filter((p) => p.kind !== kind);
  const N = KIND_NAME[kind];
  if (!rest.length) return P.length > 1 ? `${N} כל היום` : `${N} ${P[0].name}`;
  const when = hit.map((p) => p.name).join(' ו');
  const other = rest.map((p) => p.kind).sort((x, y) => RANK.indexOf(x) - RANK.indexOf(y))[0];
  return `${N} ${when}, ובשאר היום ${KIND_NAME[other]}`;
}
/** שורת השדרן: "תחזית למחר: גשם בבוקר, ובשאר היום מעונן. 9 עד 15 מעלות." */
export function radioLine(slots, day, when) {
  const q = daySummary(slots, day);
  if (!q) return null;
  const tip = { storm: ' מי שלא חייב, שלא ייסע.', rain: ' הכבישים יהיו חלקים.', fog: ' סעו לאט ליד הנחל והים.', snow: ' בגבעות לבן, ובעיר חלקלק.' }[q.kind] || '';
  return `תחזית ל${when}: ${q.text}. ${q.lo} עד ${q.hi} מעלות.${tip}`;
}
