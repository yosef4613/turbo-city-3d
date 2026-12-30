// טוען את הטבלאות והנוסחאות של הדיג מהקוד הישן (quarry/fishing/old) כמו שהן — להשוואה מול המנוע החדש, ולייצור הנתונים.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => fs.readFileSync(path.join(ROOT, 'quarry/fishing/old', f), 'utf8');
export function loadOld() {
  const a = read('057_A4_B5_B6_p661.js'), b = read('028_C2_D2_D3_p332.js'), c = read('074a_F3_fish3.js');
  const cut = (s, from, to) => { const i = s.indexOf(from), j = s.indexOf(to, i); if (i < 0 || j < 0) throw new Error('לא נמצא בקוד הישן: ' + from); return s.slice(i, j); };
  const lineOf = (s, from) => { const i = s.indexOf(from); if (i < 0) throw new Error('לא נמצא: ' + from); return s.slice(i, s.indexOf('\n', i)); };
  const src = [
    'const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),cl=clamp;',
    cut(b, 'const RODS=[', ',BAITS=[') + ';',
    cut(a, 'const LAKE_FISH=[', 'function fishPriceGuideHtml'),
    cut(a, 'const COAST_FISH=[', 'function fishingContext'),
    lineOf(a, 'function fishingBaitsFor('), lineOf(a, 'function fishingSpeciesFor('), lineOf(a, 'function fishingSizeChances('),
    lineOf(a, 'function fishingSpeciesWeights('), lineOf(a, 'function fishingSpeciesChances('), lineOf(a, 'function fishSellValue('),
    cut(c, 'const RODS3={', '/* ---- דגי הים'), cut(c, 'const SEA=[', ' const SEA_ID'), cut(c, 'const SPOTS=[', ' const SPOT_ID'),
    lineOf(c, 'const TUNE='), lineOf(c, 'const tod=').replace(',TOD_HE', ';const TOD_HE'),
    lineOf(c, 'function effDepth('), cut(c, 'function weights(cfg', 'function pickSize('),
    'return {RODS,LAKE_FISH,COAST_FISH,LAKE_BAITS,COAST_BAITS,FISH_SIZE_HE,FISH_SIZE_SCALE,FISH_VALUE_MULT,ROD_SIZE_ODDS,COAST_ROD_SIZE_ODDS,fishPriceRange,fishingSizeChances,fishingSpeciesChances,fishSellValue,RODS3,BAITS3,WEIGHTS3,TOOLS3,SEA,SPOTS,TUNE,tod,effDepth,weights,odds,SIZE_ODDS};',
  ].join('\n');
  const SHOP = { 'bait-bread': 5, 'bait-worm': 13, 'bait-corn': 9, 'bait-insect': 17, 'bait-minnow': 22 };
  for (const [id, p] of Object.entries(SHOP)) if (!b.includes(`'${id}':{name:`) || !b.includes(`price:${p},store:'fishing'`)) throw new Error('המחיר של ' + id + ' השתנה');
  return { ...new Function(src)(), SHOP };
}
// השמות והמזהים שהוחלפו לפי המפרט (docs/v2/FISHING.md — "פיתיונות"): אותם מספרים בדיוק
export const RENAME = { 'bait-shrimp': 'bait-silicone', 'bait-shellfish': 'bait-paste', 'bait-squid': 'bait-mackerel', 'sea-squid': 'sea-mackerel' };
