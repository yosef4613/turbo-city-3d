// חוות טורבו — מעטפת בטעינה עצלה (כמו growth/lazy.js): הקוד נטען ב-init בקובץ נפרד. ה-api יציב מרגע היצירה.
const API = { info: null, plots: [], plot: null, markets: [], near: null, sow: false, work: false, buySeed: false, giveSeeds: false, ripen: 0, useAtHome: 0, sell: 0, price: 0, value: 0, fullPrice: 0, setPref: null, tractor: null, openShop: false, grow: 0, draw: null, camHit: null, site: null, herd: null, herdTodo: [], photoList: [], photoShape: null, riding: false, debugStage: null, debugSeeds: null };
export default function create() {
  let inst = null, pending = null;
  const api = {};
  for (const [k, v] of Object.entries(API)) api[k] = (...a) => (inst ? inst.api[k](...a) : Array.isArray(v) ? [] : v);
  return {
    id: 'farm', needs: ['world', 'economy'],
    async init(ctx) { const m = await import('./index.js'), i = m.default(); await i.init(ctx); inst = i; if (pending) { i.load(pending); pending = null; } },
    update(dt) { if (inst) inst.update(dt); },
    frame(alpha, real) { if (inst) inst.frame(alpha, real); },
    save() { return inst ? inst.save() : pending || {}; },
    load(s) { if (inst) inst.load(s); else pending = s; },
    snapshot() { return inst ? inst.snapshot() : {}; },
    dispose() { if (inst) { const i = inst; inst = null; i.dispose(); } },
    api,
  };
}
