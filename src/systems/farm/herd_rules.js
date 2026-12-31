// חיות החווה — הכללים בלבד (r8-herd, בלי three ובלי מנוע): אוכל ומים בכל מכלאה, מה מוכן אצל כל חיה, וכמה היא נותנת.
// חיה אף פעם לא מתה, לא חולה ולא נעלמת: מי שלא בא — מוצא תוצרת אחת שמחכה, ומי שהאכיל והשקה מקבל עד פי שלושה. בלי רבייה ובלי שחיטה.
// השעון — של החווה (rules.js): שנייה אמיתית = שנייה, ושינה מקדמת דקה בשעון כשנייה.
export const PEN_IDS = ['cows', 'sheep', 'horses', 'hens', 'ducks'];
export const PEN_OF = { cow: 'cows', sheep: 'sheep', goat: 'sheep', horse: 'horses', draft: 'horses', donkey: 'horses', hen: 'hens', rooster: 'hens', duck: 'ducks' };
export const PULLS = { horse: 5.2, draft: 4.6, donkey: 3.8 }; // מי מושך את העגלה (ומקבל הברשה), ומהירות — מ'/ש'
export const EMPTY_SEC = 900;     // אבוס או שוקת מלאים מספיקים לרבע שעה
export const BRUSH_SEC = 900;     // כמה זמן סוס או חמור נשארים מוברשים
// good — התוצרת · sec — כל כמה זמן · base — בלי טיפול · more — תוספת מלאה למי שאכל ושתה
export const GIVES = {
  cow: { good: 'milk', sec: 420, base: 1, more: 2, act: 'milk' }, goat: { good: 'goatmilk', sec: 420, base: 1, more: 1, act: 'milk' },
  sheep: { good: 'wool', sec: 900, base: 1, more: 2, act: 'shear' }, hen: { good: 'egg', sec: 240, base: 1, more: 1, act: 'eggs' },
};
export const ANIMALS = {
  cow: { name: 'פרה', many: 'פרות', price: 900, max: 6, start: 3 }, sheep: { name: 'כבשה', many: 'כבשים', price: 420, max: 8, start: 4 }, goat: { name: 'עז', many: 'עיזים', price: 380, max: 6, start: 3 },
  horse: { name: 'סוס', many: 'סוסים', price: 1800, max: 4, start: 2 }, draft: { name: 'סוס עבודה', many: 'סוסי עבודה', price: 2400, max: 2, start: 0 }, donkey: { name: 'חמור', many: 'חמורים', price: 950, max: 4, start: 2 },
  hen: { name: 'תרנגולת', many: 'תרנגולות', price: 90, max: 14, start: 6 }, rooster: { name: 'תרנגול', many: 'תרנגולים', price: 0, max: 1, start: 1 }, duck: { name: 'ברווז', many: 'ברווזים', price: 110, max: 8, start: 4 },
};
export const KIND_LIST = Object.keys(ANIMALS);
const num = (v, d = 0) => (Number.isFinite(v) ? v : d), c01 = (v) => Math.max(0, Math.min(1, v));

export function createHerdRules() {
  const S = { cart: false, clock: 0, pens: {}, list: [], n: { fed: 0, watered: 0, milk: 0, wool: 0, eggs: 0, brushed: 0, rides: 0, bought: 0 } };
  const mk = (kind, i, o = {}) => ({ id: kind + i, kind, i, t: 0, care: 0, brush: -1e9, ...o }); // t — שניות שעברו לתוצרת הבאה, care — כמה מהן היו עם אוכל ומים
  function reset() {
    S.clock = 0; S.cart = false; S.list = []; for (const k of Object.keys(S.n)) S.n[k] = 0;
    for (const p of PEN_IDS) S.pens[p] = { food: 0.35, water: 0.35 };
    // בביקור הראשון יש מה לעשות: ביצים בקן, פרה ושתי כבשים מוכנות
    for (const k of KIND_LIST) for (let i = 0; i < ANIMALS[k].start; i++) { const g = GIVES[k], f = k === 'hen' ? 1 : i === 0 || (k === 'sheep' && i === 1) ? 1 : 0.3 + 0.2 * i; S.list.push(mk(k, i, g ? { t: g.sec * Math.min(1, f), care: g.sec * Math.min(1, f) * 0.5 } : {})); }
  }
  /** מקדם את הזמן. גם קפיצה גדולה (שינה, ביקור אחרי יום) בחישוב אחד */
  function tick(sec) {
    if (!(sec > 0)) return; S.clock += sec; const use = {};
    for (const p of PEN_IDS) { const q = S.pens[p], f = Math.min(sec, q.food * EMPTY_SEC), w = Math.min(sec, q.water * EMPTY_SEC); use[p] = (f + w) / 2; q.food = c01(q.food - sec / EMPTY_SEC); q.water = c01(q.water - sec / EMPTY_SEC); }
    for (const a of S.list) { const g = GIVES[a.kind]; if (!g || a.t >= g.sec) continue; const d = Math.min(sec, g.sec - a.t); a.care += Math.min(d, use[PEN_OF[a.kind]]); a.t += d; }
  }
  const ready = (a) => { const g = GIVES[a.kind]; return !!g && a.t >= g.sec; };
  const units = (a) => { const g = GIVES[a.kind]; return g ? g.base + Math.round(g.more * c01(a.care / g.sec)) : 0; };
  const left = (a) => { const g = GIVES[a.kind]; return g ? Math.max(0, Math.ceil(g.sec - a.t)) : 0; };
  /** לוקחים את התוצרת של חיה אחת → כמה יחידות */
  function take(a) { if (!ready(a)) return 0; const n = units(a); a.t = 0; a.care = 0; return n; }
  const of = (kind) => S.list.filter((a) => a.kind === kind);
  const eggs = () => { let n = 0; for (const a of S.list) if (a.kind === 'hen' && ready(a)) n += units(a); return n; };
  function takeEggs() { let n = 0; for (const a of S.list) if (a.kind === 'hen') n += take(a); if (n) S.n.eggs += n; return n; }
  const brushed = (a) => S.clock - a.brush < BRUSH_SEC;
  // הצמר חוזר בהדרגה: כבשה נראית גזוזה עד חצי הדרך
  const shorn = (a) => a.kind === 'sheep' && a.t < GIVES.sheep.sec * 0.5 && a.cut === true;
  function fill(pen, what) { const p = S.pens[pen]; if (!p) return false; p[what] = 1; S.n[what === 'food' ? 'fed' : 'watered']++; return true; }
  const room = (kind) => { const free = ANIMALS[kind].max - of(kind).length; return kind === 'horse' || kind === 'draft' ? Math.max(0, Math.min(free, 4 - of('horse').length - of('draft').length)) : free; }; // ארבעה תאים לסוסים, משני הסוגים
  function add(kind) { if (!ANIMALS[kind] || room(kind) <= 0) return null; const used = new Set(of(kind).map((a) => a.i)); let i = 0; while (used.has(i)) i++; const a = mk(kind, i); S.list.push(a); S.n.bought++; return a; }
  /** מה מחכה לטיפול: [{ pen, what: 'food'|'water'|'eggs'|'milk'|'shear'|'brush', n }] */
  function todo() {
    const L = [], many = (f) => S.list.filter(f).length;
    const e = eggs(); if (e) L.push({ pen: 'hens', what: 'eggs', n: e });
    const m = many((a) => (a.kind === 'cow' || a.kind === 'goat') && ready(a)); if (m) L.push({ pen: many((a) => a.kind === 'cow' && ready(a)) ? 'cows' : 'sheep', what: 'milk', n: m });
    const w = many((a) => a.kind === 'sheep' && ready(a)); if (w) L.push({ pen: 'sheep', what: 'shear', n: w });
    for (const p of PEN_IDS) for (const q of ['food', 'water']) if (!(p === 'ducks' && q === 'water') && S.pens[p][q] < 0.15) L.push({ pen: p, what: q, n: 1 });
    const b = many((a) => PULLS[a.kind] && !brushed(a)); if (b) L.push({ pen: 'horses', what: 'brush', n: b });
    return L;
  }
  const save = () => ({ v: 1, clock: Math.round(S.clock), cart: S.cart ? 1 : 0, pens: Object.fromEntries(PEN_IDS.map((p) => [p, [Math.round(S.pens[p].food * 1000) / 1000, Math.round(S.pens[p].water * 1000) / 1000]])), list: S.list.map((a) => [a.kind, a.i, Math.round(a.t), Math.round(a.care), a.brush > -1e8 ? Math.round(a.brush) : null, a.cut ? 1 : 0, ...(a.kind === 'horse' || a.kind === 'draft' ? [Number.isInteger(a.look) ? a.look : null, a.nm || null, a.out ? [Math.round(a.out.x * 10) / 10, Math.round(a.out.z * 10) / 10, Math.round(a.out.h * 100) / 100] : null, a.riding ? 1 : 0] : [])]), n: { ...S.n } });
  function load(d) {
    reset(); if (!d || typeof d !== 'object' || !Array.isArray(d.list)) return; // שמירה מלפני החיות — מצב התחלתי
    S.clock = Math.max(0, num(d.clock)); S.cart = !!d.cart; for (const k of Object.keys(S.n)) S.n[k] = Math.max(0, num(d.n && d.n[k]));
    for (const p of PEN_IDS) { const q = d.pens && d.pens[p]; if (Array.isArray(q)) S.pens[p] = { food: c01(num(q[0])), water: c01(num(q[1])) }; }
    const L = [], seen = new Set();
    for (const q of d.list) { if (!Array.isArray(q) || !ANIMALS[q[0]]) continue; const [k, i, t, care, br, cut, look, nm, out, riding] = q, g = GIVES[k], id = k + i; if (!Number.isInteger(i) || i < 0 || i >= ANIMALS[k].max || seen.has(id)) continue; seen.add(id); L.push(mk(k, i, { t: g ? Math.max(0, Math.min(g.sec, num(t))) : 0, care: g ? Math.max(0, Math.min(g.sec, num(care))) : 0, brush: Number.isFinite(br) ? br : -1e9, cut: !!cut, ...(k === 'horse' || k === 'draft' ? { look: Number.isInteger(look) && look >= 0 ? look % (k === 'horse' ? 6 : 4) : undefined, nm: typeof nm === 'string' ? nm.slice(0, 16) : undefined, out: Array.isArray(out) && out.length === 3 && out.every(Number.isFinite) ? { x: out[0], z: out[1], h: out[2] } : null, riding: !!riding } : {}) })); }
    for (const a of S.list) if (!seen.has(a.id) && L.filter((q) => q.kind === a.kind).length < ANIMALS[a.kind].start) L.push(a); // חיה לא נעלמת, גם משמירה פגומה
    S.list = L;
  }
  reset();
  return { S, reset, tick, ready, units, left, take, eggs, takeEggs, brushed, shorn, fill, room, add, of, todo, save, load };
}
