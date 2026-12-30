// חוות טורבו — גרסת הגיבוי: אין חווה (השטח ריק), אותו api. מה שנשמר נשאר כמו שהוא.
export default function create() {
  let kept = {};
  return {
    id: 'farm', needs: ['world', 'economy'], async init() {}, update() {}, frame() {}, save: () => kept, load(s) { kept = s || {}; }, snapshot: () => ({ fallback: true }), dispose() {},
    api: { info: () => null, plots: () => [], plot: () => null, markets: () => [], near: () => null, sow: () => false, work: () => false, buySeed: () => false, sell: () => 0, price: () => 0, value: () => 0, fullPrice: () => 0, setPref: () => null, tractor: () => null, openShop: () => false, grow: () => 0, draw: () => null },
  };
}
