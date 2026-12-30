// גרסת הגיבוי: אם index.js נכשל, המשחק ממשיך בלי החלק הזה, והשורות שנשמרו לא הולכות לאיבוד
export default function create() {
  let kept = {};
  return {
    id: 'extra', needs: ['world', 'render', 'ui'],
    async init() {}, update() {}, frame() {}, dispose() {},
    save: () => kept, load(s) { kept = s || {}; }, snapshot: () => ({ n: 0, fallback: true }),
    api: { items: () => [], title: () => 'החלק שלי', add: () => 0 },
  };
}
