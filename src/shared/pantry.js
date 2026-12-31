// המזווה והמקרר של הבית (r8-homelife): מה שקנית בחנויות עובר לכאן, תוצרת החווה נשארת בתיק (למכירה) ואפשר לבשל ממנה,
// תשעת המתכונים של המשחק הקודם (074zz8 · RECIPES) ועוד דג בתנור, ומה שהאוכל עושה: אנרגיה לריצה ומצב רוח.
// נתונים וכללים בלבד (בלי three ובלי מסך) — הבישול שרואים: systems/home/life/. שמירה וטעינה — אצל home.
// kind של מתכון: 'milk' חלבי · 'meat' בשרי · 'parve'. אף מתכון לא מערבב, וכל אחד מהם בכלים ובכיריים שלו.

export const ING = {
  egg: 'ביצים', bread: 'לחם', milk: 'חלב', cheese: 'גבינה', veg: 'ירקות', fruit: 'פירות', pasta: 'פסטה', rice: 'אורז', chicken: 'עוף', fish: 'דגים', meal: 'ארוחה מוכנה',
};
// איזה ציור לכל מצרך במסך (ui/shop/art.js)
export const ING_ART = { egg: 'eggs', bread: 'loaf', milk: 'milk', cheese: 'cheese', veg: 'crate', fruit: 'basketF', pasta: 'pasta', rice: 'rice', chicken: 'chicken', fish: 'fish', meal: 'takeaway' };
// שם המוצר בחנות → מה זה במטבח וכמה מנות. הראשון שמתאים. ציוד דיג ופיתיונות לא נכנסים (NOT)
const NOT = /פיתיון|זרעי|ארגז לחם|מגש לחלות|סל קטיף|סל פיקניק|צידנית|ברווז|תרמוס|כוס תרמית|מפת|מחצלת/;
const FROM = [
  [/ביצים/, 'egg', 4], [/לחם|חלה|לחמני/, 'bread', 3], [/^חלב/, 'milk', 3], [/גבינה צהובה/, 'cheese', 3], [/ארגז ירקות/, 'veg', 5], [/סל פירות/, 'fruit', 4], [/פסטה/, 'pasta', 3],
  [/חזה עוף/, 'chicken', 3], [/אורז/, 'rice', 4], [/דג סול|סלמון/, 'fish', 1], [/קרפיון/, 'fish', 2], [/טייק|ארוחת נהג|שניצל|מרק/, 'meal', 1], [/מגש משפחתי/, 'meal', 3],
];
// נאכל כמו שהוא, בשולחן. art — הציור במסך, look — מה רואים בצלחת (life/dishes.js)
const READY = /רוגלך|בורקס|עוגת|מאפה|קופסת מאפים|קינוחים|כריך|גלידה|קופסה משפחתית|סורבה|ריבת|סלט|קינוח|דגים מלוחים|חטיפים|פיצה/;
const TRAVEL = /לדרך|חם$/; // קפה ומאפה חם שאוכלים בדרך
// התוצרת של החווה → מה היא במטבח
export const FARM = { tomato: 'veg', cucumber: 'veg', veg: 'veg', pepper: 'veg', onion: 'veg', potato: 'veg', corn: 'veg', strawberry: 'fruit', melon: 'fruit', apple: 'fruit', egg: 'egg', milk: 'milk', goatmilk: 'milk' /* מחיות החווה (r8-herd) */ };

// how: board — רק חותכים ומסדרים · pan / pot — גם על האש. energy — שעות משחק של ריצה מהירה, k — כמה מהר יותר; mood — מצב רוח
export const RECIPES = [
  { id: 'omelet', name: 'חביתה עם לחם', need: { egg: 1, bread: 1 }, kind: 'parve', how: 'pan', energy: 4, k: 0.1, mood: 1 },
  { id: 'salad', name: 'סלט ירקות', need: { veg: 1 }, kind: 'parve', how: 'board', energy: 3, k: 0.1, mood: 1 },
  { id: 'pasta', name: 'פסטה ברוטב עגבניות', need: { pasta: 1, veg: 1 }, kind: 'parve', how: 'pot', energy: 6, k: 0.14, mood: 2 },
  { id: 'sandwich', name: 'כריך גבינה', need: { bread: 1, cheese: 1 }, kind: 'milk', how: 'board', energy: 3, k: 0.1, mood: 1 },
  { id: 'chicken', name: 'עוף עם אורז', need: { chicken: 1, rice: 1 }, kind: 'meat', how: 'pot', energy: 7, k: 0.16, mood: 2 },
  { id: 'fruit', name: 'סלט פירות', need: { fruit: 1 }, kind: 'parve', how: 'board', energy: 3, k: 0.12, mood: 2 },
  { id: 'family', name: 'ארוחת ערב משפחתית', need: { chicken: 1, veg: 1, bread: 1 }, kind: 'meat', how: 'pot', energy: 9, k: 0.18, mood: 3 },
  { id: 'breakfast', name: 'ארוחת בוקר', need: { egg: 1, milk: 1, bread: 1 }, kind: 'milk', how: 'pan', energy: 6, k: 0.16, mood: 2 },
  { id: 'meal', name: 'לחמם ארוחה מוכנה', dish: 'ארוחה מוכנה', need: { meal: 1 }, kind: 'meat', how: 'heat', energy: 5, k: 0.12, mood: 1 },
  { id: 'fish', name: 'דג בתנור עם ירקות', need: { fish: 1, veg: 1 }, kind: 'parve', how: 'pan', energy: 7, k: 0.16, mood: 2 },
];
export const recipe = (id) => RECIPES.find((r) => r.id === id) || null;
export const dishName = (id) => { const r = recipe(id); return r ? r.dish || r.name : ''; };
const START = { egg: 3, bread: 3, veg: 2, milk: 2, cheese: 1, pasta: 1, fruit: 1 }; // מה יש בבית בפעם הראשונה
const MEAT_H = 6; // שעות אחרי ארוחה בשרית: עוד שבעים ממנה, ומה שחלבי מחכה
const CAP = 20;

/** מה מוצר מהחנות הוא במטבח: { ing, n } · { ready: שם } · null */
export function fromShop(name, shop = '') {
  const s = String(name || '');
  if (!s || NOT.test(s) || /fishing|lakek$/.test(shop) && /פיתיון|לחם/.test(s)) return null;
  if (/פיצה/.test(s) || shop === 'pizza') return /פחית/.test(s) ? null : { ready: 'מגש פיצה' };
  for (const [re, ing, n] of FROM) if (re.test(s)) return { ing, n };
  return READY.test(s) && !TRAVEL.test(s) ? { ready: s.replace(/ — .*$/, '') } : null;
}
const isMilky = (name) => /גבינה|גלידה|פיצה|בורקס|קופסה משפחתית|קינוח|מאפה|מאפים|עוגת|רוגלך/.test(name);

/** farm: { count(ing), use(ing) } — התוצרת שבתיק של החווה */
export function createPantry({ now = () => 0, farm = null } = {}) {
  let ing = { ...START }, ready = {}, dishes = [], fed = null, meatAt = -1e9, cooked = 0, seen = {};
  const subs = new Set(), emit = () => { for (const f of [...subs]) { try { f(); } catch { /* */ } } };
  const farmN = (k) => { try { return farm ? farm.count(k) || 0 : 0; } catch { return 0; } };
  const count = (k) => (ing[k] || 0) + farmN(k);
  const api = {
    count, farmCount: farmN, ready: () => ({ ...ready }), dishes: () => dishes.slice(), cooked: () => cooked, seen: () => ({ ...seen }),
    /** קנו משהו. true — נכנס למטבח */
    bought(name, shop) {
      const q = fromShop(name, shop); if (!q) return false;
      if (q.ing) ing[q.ing] = Math.min(CAP, (ing[q.ing] || 0) + q.n); else ready[q.ready] = Math.min(9, (ready[q.ready] || 0) + 1);
      emit(); return true;
    },
    /** ישבו ואכלו בחנות — זה כבר לא מגיע הביתה */
    ate(name, shop) { const q = fromShop(name, shop); if (!q) return; if (q.ing) ing[q.ing] = Math.max(0, (ing[q.ing] || 0) - q.n); else { ready[q.ready] = (ready[q.ready] || 0) - 1; if (!(ready[q.ready] > 0)) delete ready[q.ready]; } emit(); },
    add(k, n = 1) { if (!ING[k]) return false; ing[k] = Math.min(CAP, (ing[k] || 0) + n); emit(); return true; },
    missing: (id) => { const r = recipe(id); return r ? Object.keys(r.need).filter((k) => count(k) < r.need[k]) : []; },
    can: (id) => !!recipe(id) && api.missing(id).length === 0,
    /** לוקחים את המצרכים: קודם מהמזווה, ואז מתוצרת החווה */
    take(id) {
      if (!api.can(id)) return false;
      for (const [k, n] of Object.entries(recipe(id).need)) for (let i = 0; i < n; i++) if (ing[k] > 0) ing[k]--; else if (farm) farm.use(k);
      cooked++; seen[id] = (seen[id] || 0) + 1; emit(); return true;
    },
    /** מנה מוכנה למקרר / ממנו */
    store(id, good = 0) { if (!recipe(id)) return false; if (dishes.length >= 8) dishes.shift(); dishes.push({ id, good: good ? 1 : 0 }); emit(); return true; },
    /** מצרך אחד יוצא (לתת לשכן): קודם מהבית, ואז מהחווה */
    spend(k) { if (count(k) <= 0) return false; if (ing[k] > 0) { if (!--ing[k]) delete ing[k]; } else if (farm) farm.use(k); emit(); return true; },
    unstore(id) { const i = dishes.findIndex((d) => d.id === id); if (i < 0) return null; const d = dishes.splice(i, 1)[0]; emit(); return d; },
    takeReady(name) { if (!(ready[name] > 0)) return false; if (!--ready[name]) delete ready[name]; emit(); return true; },
    /** לקחו מוצר מוכן ולא אכלו */
    takeBack(name) { if (!name) return; ready[name] = Math.min(9, (ready[name] || 0) + 1); emit(); },
    kindOf: (what) => { const r = recipe(what); return r ? r.kind : isMilky(what) ? 'milk' : 'parve'; },
    /** '' — אפשר לאכול עכשיו; אחרת למה לא */
    whyNot(what) { return api.kindOf(what) === 'milk' && now() - meatAt < MEAT_H ? 'עוד שבע מהארוחה הקודמת. אפשר משהו אחר' : ''; },
    /** אכלו: האנרגיה והמצב רוח. מחזיר את המצב החדש */
    eat(what, good = 0) {
      const r = recipe(what), t = now(), h = (r ? r.energy : 2) * (good ? 1.25 : 1), k = r ? r.k : 0.08;
      if (r && r.kind === 'meat') meatAt = t;
      const left = fed ? Math.max(0, fed.until - t) : 0;
      fed = { until: t + Math.min(12, h + left * 0.5), k: Math.max(k, left > 0 ? fed.k : 0), mood: Math.min(3, (r ? r.mood : 1) + (good ? 1 : 0)), name: r ? dishName(what) : what };
      emit(); return api.fed();
    },
    /** האנרגיה עכשיו: { until (שעות מאז תחילת המשחק), left, k, mood, name } או null */
    fed() { if (!fed) return null; const left = fed.until - now(); return left > 0 && left < 48 ? { ...fed, left } : null; },
    cheer(n = 1) { const f = api.fed(); if (f) fed.mood = Math.min(3, f.mood + n); else fed = { until: now() + 2, k: 0.06, mood: n, name: '' }; emit(); },
    onChange(fn) { subs.add(fn); return () => subs.delete(fn); },
    save: () => ({ v: 1, ing: Object.fromEntries(Object.entries(ing).filter((q) => q[1] > 0)), ready: { ...ready }, dishes: dishes.map((d) => ({ ...d })), fed: fed ? { ...fed } : null, meatAt: meatAt > -1e8 ? meatAt : null, cooked, seen: { ...seen } }),
    /** בלי s (שמירה ישנה, משחק חדש) — מה שיש בבית בפעם הראשונה */
    load(s) {
      ing = { ...START }; ready = {}; dishes = []; fed = null; meatAt = -1e9; cooked = 0; seen = {};
      if (s && typeof s === 'object') {
        const N = (v, m) => (Number.isFinite(v) ? Math.max(0, Math.min(m, Math.floor(v))) : 0);
        if (s.ing && typeof s.ing === 'object') { ing = {}; for (const k of Object.keys(ING)) { const n = N(s.ing[k], CAP); if (n) ing[k] = n; } }
        if (s.ready && typeof s.ready === 'object') for (const [k, v] of Object.entries(s.ready).slice(0, 24)) if (READY.test(k) && N(v, 9)) ready[k] = N(v, 9);
        for (const d of Array.isArray(s.dishes) ? s.dishes.slice(0, 8) : []) if (d && recipe(d.id)) dishes.push({ id: d.id, good: d.good ? 1 : 0 });
        if (s.fed && Number.isFinite(s.fed.until)) fed = { until: s.fed.until, k: Math.max(0, Math.min(0.2, +s.fed.k || 0)), mood: N(s.fed.mood, 3), name: String(s.fed.name || '').slice(0, 40) };
        if (Number.isFinite(s.meatAt)) meatAt = s.meatAt;
        cooked = N(s.cooked, 1e6); for (const r of RECIPES) { const n = s.seen && N(s.seen[r.id], 1e5); if (n) seen[r.id] = n; }
      }
      emit();
    },
  };
  return api;
}
