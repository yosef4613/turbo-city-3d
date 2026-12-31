// הגיבוי של הולכי הרגל: בלי הולכי רגל (העיר עובדת כרגיל). אותו api — ערכים ריקים.
import { PEDS_API } from './index.js';

export default function createFallback() {
  const api = {};
  for (const k of PEDS_API) api[k] = () => (k === 'near' || k === 'admire' || k === 'list' || k === 'zebras' || k === 'crossings' ? [] : k === 'count' || k === 'density' ? 0 : null);
  api.snapshot = () => ({ ready: false, fallback: true });
  return {
    id: 'peds',
    needs: ['city', 'player'],
    init() {},
    update() {},
    save() { return {}; },
    load() {},
    snapshot: () => ({ ready: false, fallback: true }),
    api,
  };
}
