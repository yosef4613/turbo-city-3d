// ראלי היער (r8-north): הקפה אחת על דרכי העפר של הצפון, לבד מול השעון. השערים — shared/north.js (rallyGates).
// ההתחלה, הספירה לאחור, השערים, הקו במפה והתשלום — של המירוצים הרגילים (steps.js · race, side.js). כאן: ההגדרה, הפרס והמדליה.
import { RALLY, rallyGates } from '../../shared/north.js';

export const MEDALS = [105, 130, 170]; // שניות: זהב, כסף, ארד
const PRIZE = [650, 180];              // הניצחון הראשון, וכל הקפה אחריו
const BONUS = [300, 150, 0];           // תוספת למדליה — רק כשהיא טובה מהקודמת
const NAMES = ['זהב', 'כסף', 'ארד'];
const L = (id, text) => ({ id, char: 'shuki', text });
export const medalOf = (t) => { const i = MEDALS.findIndex((m) => t <= m); return i < 0 ? 3 : i; };
export const rallyPrize = (best) => (best == null ? PRIZE[0] : PRIZE[1]);

export function northRally() {
  const g = rallyGates(), s = g[0];
  return {
    id: RALLY.id, name: RALLY.name, kind: 'sprint', laps: 1, giver: 'shuki', unlockAfter: null, rivals: 0, reward: PRIZE[0], time: null, loop: false, clock: true, medals: MEDALS,
    start: { x: s.x, z: s.z, heading: s.heading }, checkpoints: [...g.slice(1).map((p) => ({ ...p, lap: 1, built: true })), { x: s.x, z: s.z, heading: s.heading, lap: 1, built: true, label: 'קו הסיום' }], length: g.length_m,
    intro: [L('race.north.i1', 'ראלי היער: הקפה אחת על עפר, רק אתה והשעון. עם רכב שטח זה הרבה יותר קל. זהב — מתחת ל-1:45.')],
    win: [L('race.north.w1', 'חזרת עם אבק עד הגג. ככה נראה נהג ראלי!')],
    lose: [L('race.north.l1', 'לא נורא. היער לא הולך לשום מקום, ננסה שוב.')],
  };
}

/** בסיום: המדליה, השיא והתוספת. was — השיא הקודם (שניות) או undefined */
export function rallyDone(E, was, result) {
  const t = Math.round((result && result.time) || 0); if (!t) return;
  const m = medalOf(t), before = was == null ? 3 : medalOf(was), f = (v) => `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
  const bonus = m < before ? BONUS[m] - (before < 3 ? BONUS[before] : 0) : 0;
  if (bonus > 0) E.api('economy').add(bonus, 'rally:' + NAMES[m]);
  E.notify(`${m < 3 ? `מדליית ${NAMES[m]}` : 'סיימת את הראלי'} — ${f(t)}${was == null ? '' : t < was ? ` · שיא חדש! הקודם ${f(was)}` : ` · השיא שלך ${f(was)}`}${bonus > 0 ? ` · בונוס ₪${E.nf(bonus)}` : ''}`, { kind: 'ok', urgent: true, ms: 7000 });
  E.emit('rally:finished', { time: t, medal: m < 3 ? m : null, record: was == null || t < was });
}
