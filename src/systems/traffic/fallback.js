// תנועה — גרסת הגיבוי: עיר ריקה מרכבים (אין תנועה, אין רמזורים — כל הרמזורים "ירוק").
// ה-api מלא, כך שמשימות ומשטרה לא נתקעות. החוזה המלא: PLAN.md, סעיף 12.7.
export default function createTrafficFallback() {
  let density = 1;
  const api = {
    count: () => 0,
    density: () => density,
    setDensity(d) { density = Math.max(0, Math.min(2, d)); },
    signal: () => 'green',
    clearArea: () => 0,
    isAi: () => false,
    transit: () => ({ buses: 0, trains: 0, planes: 0, ships: 0 }),
    spawnAi: () => null, // הגיבוי: אין נהגי מחשב
    release: () => {},
    boardBus: () => false,
  };
  return {
    id: 'traffic',
    needs: ['city', 'vehicles'],
    async init() {},
    update() {},
    save: () => ({ density }),
    load(s) { if (s && Number.isFinite(s.density)) density = s.density; },
    snapshot: () => ({ count: 0 }),
    api,
  };
}
