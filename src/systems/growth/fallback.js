// מוסך טורבו גדל — גרסת הגיבוי: תמיד שלב 1 (המוסך של זאב), בלי בניינים חדשים, בלי מעבר ובלי צי. אותו api (החוזה).
export default function create() {
  const info = () => ({ stage: 1, build: null, next: null, cur: null, money: 0, rank: 1, rankName: '', jobs: 0, index: { turbo: 10, mega: 100, passed: false, stage: 1, jobs: 0 }, earned: 0, bonusPaid: 0, lot: null, fallback: true });
  return {
    id: 'growth', needs: ['world', 'economy'],
    async init() {},
    update() {}, frame() {},
    save() { return {}; }, load() {},
    snapshot() { return { stage: 1, fallback: true }; },
    dispose() {},
    api: {
      stage: () => 1, info, stages: () => [], invest: () => ({ ok: false, reasons: ['לא זמין כרגע'] }),
      grant: () => false,
      pois: () => [], poi: () => null, index: () => info().index, lot: () => null, site: () => ({ fallback: true }),
      setStage: () => 1, finishBuild: () => false, fleet: () => null, interior: () => null, solidAt: () => false, holdLift() {}, holdFleet() {}, liftHeld: () => false, liftSlot: () => null,
    },
  };
}
