// כסף ומוסך — גרסת הגיבוי: ארנק בלבד (הוספה, הוצאה, שמירה). בלי מוסך ובלי עסקים — הרשימות ריקות.
// החוזה המלא: PLAN.md, סעיף 12.9.
const START_MONEY = 500;

export default function createEconomyFallback() {
  let ctx = null;
  let money = START_MONEY;
  const unlockedSet = new Set();

  const change = (delta, reason) => {
    money = Math.round(money + delta);
    ctx.emit('money:changed', { money, delta: Math.round(delta), reason: reason || '' });
  };

  const api = {
    money: () => money,
    can: (amount) => money >= amount,
    add(amount, reason) {
      if (!(amount > 0)) return false;
      change(amount, reason);
      return true;
    },
    spend(amount, reason) {
      if (!(amount > 0) || money < amount) return false;
      change(-amount, reason);
      return true;
    },
    upgrades: () => ({}),
    upgradeCatalog: () => [],
    buyUpgrade: () => false,
    businesses: () => [],
    buyBusiness: () => false,
    canBuyHere: () => false,
    buy: () => ({ ok: false, reason: 'העסקים לא זמינים כרגע' }),
    own: () => false,
    branches: () => [],
    branchDeal: () => null,
    till: () => 0,
    repairCost: () => 0,
    repair: () => false,
    paint: () => false,
    unlock(feature) { if (!unlockedSet.has(feature)) { unlockedSet.add(feature); ctx.emit('economy:unlocked', { feature }); } },
    unlocked: (feature) => unlockedSet.has(feature),
    // הרחבות של המערכת המלאה (בקשה לחוזה — ראו index.js): בגיבוי — ערכים ריקים
    history: () => [],
    paintCatalog: () => [],
    vehicleCatalog: () => [],
    ownedVehicles: () => [],
    buyVehicle: () => false,
    takeVehicle: () => null,
    previewUpgrade: () => null,
    previewPaint: () => null,
    previewVehicle: () => null,
    ownedId: () => null, adoptVehicle: () => false, tuneView: () => null, tuneQuote: () => null, buyTune: () => false, tuneInstall: () => null,
    preview: () => null,
    endPreview: () => true,
    confirmPreview: () => false,
    garageView: () => null,
    sellBusiness: () => false,
    collect: () => 0,
    jobs: () => [],
    jobQuote: () => null,
    career: () => ({ xp: 0, rank: 1, name: '', lo: 0, next: null, progress: 0, max: 1 }),
    chapter: () => 1,
  };

  return {
    id: 'economy',
    needs: ['core'],
    async init(c) {
      ctx = c;
    },
    update() {},
    save: () => ({ money, unlocked: [...unlockedSet] }),
    load(s) {
      if (s && Array.isArray(s.unlocked)) for (const f of s.unlocked) unlockedSet.add(f);
      if (s && Number.isFinite(s.money)) {
        money = s.money;
        ctx.emit('money:changed', { money, delta: 0, reason: 'load' });
      }
    },
    snapshot: () => ({ money }),
    api,
  };
}
