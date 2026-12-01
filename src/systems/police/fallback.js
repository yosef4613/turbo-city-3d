// משטרה — גרסת הגיבוי: רמת חיפוש 0–5 בלי ניידות. החום דועך עם הזמן, וכל כוכב נעלם אחרי 20 שניות שקטות.
// החוזה המלא: PLAN.md, סעיף 12.10.
const DECAY_SEC = 20;

export default function createPoliceFallback() {
  let ctx = null;
  let level = 0;
  let quiet = 0;

  const set = (n, reason) => {
    n = Math.max(0, Math.min(5, Math.round(n)));
    if (n === level) return;
    const prev = level;
    level = n;
    quiet = 0;
    ctx.emit('police:wanted', { level, prev, reason: reason || '' });
    if (level === 0 && prev > 0) ctx.emit('police:escaped', { prev });
  };

  const api = {
    wanted: () => level,
    setWanted: set,
    addHeat(amount, reason) { set(level + Math.max(0, amount), reason); },
    clear: (reason = 'clear') => set(0, reason),
    units: () => 0,
    setEnabled() {},
    searchArea: () => null,
  };

  return {
    id: 'police',
    needs: ['player'],
    async init(c) { ctx = c; },
    update(dt) {
      if (level === 0) return;
      quiet += dt;
      if (quiet >= DECAY_SEC) set(level - 1, 'decay');
    },
    save: () => ({}),
    load() {},
    snapshot: () => ({ wanted: level }),
    api,
  };
}
