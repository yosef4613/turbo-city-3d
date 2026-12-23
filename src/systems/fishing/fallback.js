// הדיג — גרסת הגיבוי: אין דיג, אבל אותו api (החוזה), והציוד, הצידנית והשיאים שנשמרו לא הולכים לאיבוד.
export default function create() {
  let kept = {};
  const none = () => null, no = () => false;
  return {
    id: 'fishing', needs: ['world', 'player', 'economy', 'ui'],
    async init() {}, update() {}, frame() {},
    save: () => kept, load(s) { kept = s && typeof s === 'object' ? s : {}; },
    snapshot: () => ({ phase: 'idle', fallback: true }),
    dispose() {},
    api: {
      spots: () => [], nearest: none, addSpot: no, removeSpot: no, start: no, stop: no, busy: no, hold: no,
      state: () => ({ phase: 'idle', spot: null, rod: null, bait: null }),
      gear: { own: () => 0, full: no, give: no, equip: no, list: () => [], baitsFor: () => [], use: () => 0, rod: none, bait: none, item: none },
      creel: () => [], sell: () => ({ sum: 0, count: 0, fish: [] }),
      log: () => ({ species: {}, total: 0, lost: 0, released: 0, sold: 0, earned: 0, granted: 0, water: { pond: 0, shore: 0, sea: 0 }, best: null }),
      ownedItem: no, shopItem: none, quote: () => 0, marketNote: () => '', price: (v) => v, slow: () => 1, seaWait: () => 1, land: none, lost: none, licence: () => 'none', grantLicence: no, licences: () => [], trialLeft: () => 0,
      engine: none, kgText: () => '', weightText: () => '', lostText: () => '', fight: { begin: none }, load: () => Promise.resolve(null), hud: none, scene: none, keys: none,
    },
  };
}
