// m41 "כל עסק נותן אחד" (פרק 8, מכונה 136): החוקים של ההעמסה, בלי ציור — כדי שגם הבדיקות ב-Node יריצו אותם.
// המשטח: 7 עמודות (0 — הסוף של המשאית, 6 — ליד התא), 3 קומות. לכל דבר רוחב w, משקל m, ואולי fragile.
export const COLS = 7, ROWS = 3, LIMIT = 0.5;

// מה עסק נותן: שתי אפשרויות. kind — הציור (st8_goods.js)
const G = {
  veg: { name: 'ארגזי ירקות', w: 2, m: 4 }, coffee: { name: 'מכונת קפה', w: 1, m: 3 }, seats: { name: 'שולחן וכיסאות', w: 2, m: 3 }, oven: { name: 'תנור אפייה', w: 2, m: 5 }, bread: { name: 'ארגזי לחם', w: 1, m: 2 },
  icecream: { name: 'מקרר גלידה', w: 2, m: 4 }, plants: { name: 'עציצים', w: 2, m: 3 }, shelf: { name: 'ארון ספרים', w: 1, m: 4 }, bench: { name: 'שולחן נגרים', w: 2, m: 4 }, swing: { name: 'נדנדה', w: 2, m: 3 },
  toys: { name: 'ארגז צעצועים', w: 1, m: 2 }, blankets: { name: 'שמיכות וכריות', w: 1, m: 2 }, lamps: { name: 'פנסי גינה', w: 1, m: 2 }, generator: { name: 'גנרטור', w: 2, m: 5 }, antenna: { name: 'אנטנה לכפר', w: 1, m: 3 }, tools: { name: 'ארגז כלים גדול', w: 1, m: 4 },
};
export const GIFTS = G;
const BY = {
  corner: ['veg', 'bread'], shibolet: ['veg', 'blankets'], farmshop: ['veg', 'plants'], market: ['veg', 'seats'], fishmarket: ['icecream', 'veg'],
  cafe: ['coffee', 'seats'], lakec: ['coffee', 'seats'], driverscafe: ['coffee', 'seats'], coastcafe: ['coffee', 'seats'], table: ['oven', 'seats'], bistro: ['oven', 'seats'],
  bakery: ['oven', 'bread'], icecream: ['icecream', 'seats'], stationk: ['coffee', 'lamps'], lakek: ['icecream', 'seats'], flowers: ['plants', 'lamps'], books: ['shelf', 'toys'], judaica: ['shelf', 'lamps'],
  antenna: ['antenna', 'lamps'], tools: ['bench', 'tools'], toys: ['swing', 'toys'], homeware: ['blankets', 'lamps'], dept: ['blankets', 'seats'], hotel: ['blankets', 'seats'], mall: ['swing', 'blankets'], fuel: ['generator', 'tools'],
};
// m41.s1b (r9): שניים מארבעה שהשחקן מביא בעצמו (st8_fetch.js). בדגל ch8_gifts הם מסומנים fetch — שמירות שנעשו לפני שנוספו פשוט באות בלעדיהם
export const FETCH = {
  hay: { name: 'חציר ושמיכות מהמשק', w: 1, m: 3, line: 'f_hay' }, fish: { name: 'ארגז דגים בקרח', w: 1, m: 2, line: 'f_fish' },
  cups: { name: 'ארגז הכוסות מהיאכטה', w: 1, m: 2, line: 'f_cups' }, parcel: { name: 'החבילה מהרכבת', w: 1, m: 3, line: 'f_parcel' },
};
export const GARAGE = { id: 'garage', name: 'המוסך', two: ['generator', 'tools'] };
export const offerOf = (biz) => ({ id: biz.id, name: biz.name, two: BY[biz.id] || ['blankets', 'lamps'] });

// מה שכל העיר מביאה. who — מי הביא (דמות או look), line — המפתח ב-talk
const TOWN = [
  { id: 'stove', name: 'תנור לכל בית', w: 2, m: 7, who: 'shmuel', line: 'stove' },
  { id: 'flour', name: 'שקי קמח', w: 2, m: 6, who: 'grocer', line: 'flour' },
  { id: 'chest', name: 'ארגז הכלים של זאב', w: 1, m: 4, who: 'zeev', line: 'chest' },
  { id: 'books', name: 'ספרים מהארכיון', w: 2, m: 3, who: 'yoni', line: 'books' },
  { id: 'glass', name: 'שמשות לחלונות', w: 2, m: 2, fragile: true, who: 'gideon', line: 'glass' },
  { id: 'cake', name: 'העוגה של מלכי', w: 2, m: 1, fragile: true, who: 'baker', line: 'cake' },
];
// gifts: [{kind, from}] — עד 3. הסדר: מהכבד לקל, והעוגה תמיד אחרונה
export function itemsFor(gifts) {
  const L = TOWN.map((t) => ({ ...t }));
  (gifts || []).filter((g) => !g.fetch).slice(0, 3).forEach((g, i) => { const d = G[g.kind] || G.generator; L.push({ id: 'gift' + i, kind: g.kind, name: d.name, w: d.w, m: d.m, who: 'yosef', gift: true, from: g.from, line: i ? null : 'gift' }); });
  (gifts || []).filter((g) => g.fetch && FETCH[g.kind]).slice(0, 2).forEach((g) => { const d = FETCH[g.kind]; L.push({ id: g.kind, name: d.name, w: d.w, m: d.m, who: 'yosef', line: d.line }); });
  return L.map((q, i) => ({ ...q, _i: i })).sort((a, b) => b.m - a.m || a._i - b._i).map(({ _i, ...q }) => q);
}

// placed: [{i, c, r}] — אינדקס הדבר, העמודה השמאלית, והקומה
export const heights = (items, placed) => { const h = new Array(COLS).fill(0); for (const p of placed) for (let c = p.c; c < p.c + items[p.i].w; c++) h[c] = Math.max(h[c], p.r + 1); return h; };
const under = (items, placed, i, c, r) => placed.filter((p) => p.r === r - 1 && p.c < c + items[i].w && p.c + items[p.i].w > c);
// אפשר להניח כאן? מחזיר { r, bad }: bad — null | 'gap' (לא עומד ישר) | 'fragile' (מעל משהו שביר) | 'heavy' (כבד ממה שמתחתיו) | 'high'
export function tryAt(items, placed, i, c) {
  const it = items[i], h = heights(items, placed).slice(c, c + it.w), r = Math.max(...h);
  const U = under(items, placed, i, c, r);
  if (U.some((p) => items[p.i].fragile)) return { r, bad: 'fragile', on: U.find((p) => items[p.i].fragile).i };
  if (r >= ROWS) return { r, bad: 'high' };
  if (h.some((v) => v !== r)) return { r, bad: 'gap' };
  if (U.some((p) => items[p.i].m < it.m)) return { r, bad: 'heavy', on: U[0].i };
  return { r, bad: null };
}
// האיזון: שלילי — אחורה, חיובי — אל התא. בין ‎-LIMIT ל-LIMIT זה מאוזן
export function balance(items, placed) { let t = 0, m = 0; for (const p of placed) { const q = items[p.i]; t += q.m * (p.c + q.w / 2 - COLS / 2); m += q.m; } return m ? t / (m + 6) : 0; } // 6 — המשקל של המשטח עצמו
export const level = (items, placed) => Math.abs(balance(items, placed)) <= LIMIT;

// לאן להניח את הדבר הבא כך שאפשר לסיים: חיפוש לעומק עם תקרה. null — אין דרך מכאן (מחזירים אחד)
export function advise(items, placed, cap = 6000) {
  let n = 0;
  const go = (P) => {
    const i = P.length; if (i >= items.length) return level(items, P) ? [] : null;
    if (++n > cap) return null;
    const opts = [];
    for (let c = 0; c + items[i].w <= COLS; c++) { const q = tryAt(items, P, i, c); if (!q.bad) opts.push({ i, c, r: q.r, s: q.r * 0.4 + Math.abs(balance(items, [...P, { i, c, r: q.r }])) + (items[i].fragile ? -q.r * 0.8 : 0) }); }
    opts.sort((a, z) => a.s - z.s);
    for (const o of opts) { const q = { i, c: o.c, r: o.r }, rest = go([...P, q]); if (rest) return [q, ...rest]; }
    return null;
  };
  const r = go(placed); return r && r[0] ? r[0] : null;
}
