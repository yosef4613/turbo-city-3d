// האירועים שרואים בדרך (r5-story-drives). החוזה: SHOWS[שם]({ E, M, R, ahead(מטרים, ימינה) → {x,z,h}, say }, הקטע) →
//   { at() → {x,z}, tick(dt, {near, saw, tail}) → true כשנגמר, passed?(), dispose() } | null (אין כאן מקום מתאים — ינסו שוב).
// הכלים: ch1_road_kit.js · רכבים: ch1_road_cars.js · אנשים ושלטים: ch1_road_folk.js · חיות, אבטיחים, כפתורים ועץ: ch1_road_beasts.js · מפגשים ובחירות: ch1_road_meet.js
import { greet, overtake, lead, convoy, siren } from './ch1_road_cars.js';
import { fans, fork_sign, workers, balloons, hat } from './ch1_road_folk.js';
import { ducks, sheep, melons, buttons, tree } from './ch1_road_beasts.js';
import { towboat, pulled, tickets, eagle, lookout } from './ch1_road_meet.js';

export const SHOWS = { greet, overtake, lead, convoy, siren, fans, fork_sign, workers, balloons, hat, ducks, sheep, melons, buttons, tree, towboat, pulled, tickets, eagle, lookout };
