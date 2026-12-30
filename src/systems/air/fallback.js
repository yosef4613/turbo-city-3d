// טורבו אוויר — גרסת הגיבוי: אין קניות ואין טיסות, והכול מחזיר "לא". אותו api.
export default function create() {
  const no = () => false, list = () => [];
  return {
    id: 'air', needs: ['economy', 'player'], async init() {}, update() {}, frame() {}, save: () => null, load() {}, dispose() {}, snapshot: () => ({ fallback: true }),
    api: { catalog: list, model: () => null, owned: list, buy: no, sell: no, look: no, licenses: () => ({ 'LIC-14': false, 'LIC-16': false }), canFly: () => true, session: () => null, start: no, openCatalog: no, stop: no, info: () => ({ fallback: true }), config: () => null, bring: no, place: no, jobs: list, startJob: no, cancelJob: no, jobInfo: () => null, quizPassed: no, openPanel: () => null, plan: () => null },
  };
}
