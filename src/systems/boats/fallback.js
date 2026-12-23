// חנות הסירות — גרסת הגיבוי: בלי חנות ובלי סירות. אותו api (החוזה). השמירה נשמרת כמו שהיא, כדי שהסירות לא יאבדו.
import { BOATS_API } from './lazy.js';
const LIST = new Set(['models', 'berths', 'show', 'owned', 'moving']);
const OBJ = new Set(['buy', 'sell', 'refuel', 'order', 'tryBoat']);
export default function create() {
  let kept = {};
  const api = {};
  for (const k of BOATS_API) api[k] = () => (LIST.has(k) ? [] : OBJ.has(k) ? { ok: false, reason: 'חנות הסירות לא זמינה כרגע' } : null);
  return {
    id: 'boats', needs: ['vehicles', 'player', 'economy'],
    async init() {}, update() {}, frame() {},
    save() { return kept; }, load(s) { kept = s || {}; },
    snapshot() { return { fallback: true }; }, dispose() {}, api,
  };
}
