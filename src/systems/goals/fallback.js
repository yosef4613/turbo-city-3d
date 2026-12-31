// מטרות לטווח ארוך — גרסת הגיבוי: אין הישגים, אין מצב צילום ואין מצלמה בטלפון, אותו api. מה שנשמר נשאר כמו שהוא.
export default function create() {
  let kept = {};
  return {
    id: 'goals', needs: ['player', 'economy', 'missions', 'ui', 'home'], async init() {}, update() {}, save: () => kept, load(s) { kept = s || {}; }, snapshot: () => ({ fallback: true }), dispose() {},
    api: { list: () => [], areas: () => [], nearest: () => [], count: () => ({ have: 0, n: 0 }), xp: () => 0, bump() {}, mark: () => false, seen: () => [], stat: () => 0, check: () => [], totals: () => [], percent: () => 0, careers: () => [], arm: () => false, disarm: () => false, golds: () => [], photo: () => false, photoOpen: () => false, shelf: () => null, album: () => null, frames: () => [] },
  };
}
