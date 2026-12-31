// חנות הסירות — מעטפת בטעינה עצלה (כמו growth/lazy.js): הקוד נטען ב-init בקובץ נפרד, וה-api יציב מרגע היצירה.
export const BOATS_API = ['models', 'model', 'berths', 'show', 'owned', 'leftHere', 'boat', 'boatOf', 'vehicleOf', 'buy', 'sell', 'rename', 'refuel', 'fuel', 'order', 'job', 'tryBoat', 'endTry', 'trying', 'gear', 'spawn', 'guest', 'release', 'calm', 'dock', 'info', 'openShop', 'openBerth', 'pier', 'preview', 'takeView', 'atPier', 'placeNear', 'helmPlace', 'catalog', 'can', 'canOrder', 'statsOf', 'upMax', 'upPrice', 'drain', 'hurry', 'hurryTry', 'moving'];
const LIST = new Set(['models', 'berths', 'show', 'owned', 'moving']);
const OBJ = new Set(['buy', 'sell', 'refuel', 'order', 'tryBoat']);

export default function create() {
  let inst = null, pending = null;
  const api = {};
  for (const k of BOATS_API) api[k] = (...a) => (inst ? inst.api[k](...a) : LIST.has(k) ? [] : OBJ.has(k) ? { ok: false, reason: 'טוען…' } : null);
  return {
    id: 'boats',
    needs: ['vehicles', 'player', 'economy'],
    async init(ctx) {
      const m = await import('./index.js');
      const i = m.default();
      await i.init(ctx);
      inst = i;
      if (pending) { i.load(pending); pending = null; }
    },
    prewarm() { return inst ? inst.prewarm() : null; },
    update(dt) { if (inst) inst.update(dt); },
    frame(alpha, real) { if (inst) inst.frame(alpha, real); },
    save() { return inst ? inst.save() : pending || {}; },
    load(s) { if (inst) inst.load(s); else pending = s; },
    snapshot() { return inst ? inst.snapshot() : {}; },
    dispose() { if (inst) { const i = inst; inst = null; i.dispose(); } },
    api,
  };
}
