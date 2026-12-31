// הנכסים שקונים: 120 עסקים, 8 דירות, 4 קומות משרדים ו-5 חברות (assets.js) — קנייה ומכירה, קופה, רמות ועובד.
// קונים מכל מקום: בעסק עצמו, בכל סניף שלו, בבנק המפרץ או ישר מהטלפון (בקשת הבעלים, 30.12). מהמשחק הקודם (074v_econ.js): econTill / econCollect — קופה עם תקרה; econSell — 75%.
// כל עסק הוא רשת: הסניפים הם הדלתות של אותו מותג בעיר (city.inside) והחנות שבקניון. קונים סניף אחד או את כל מה שנשאר (10% הנחה).
// קופה, רמה ועובד — אחד לכל העסק, והמחיר והתוספת לפי מספר הסניפים. s.br — הבניינים שלך; 'mall' — הסניף שבקניון (בקשת הבעלים, 30.12).
// הכול לפי שעות משחק (שעה = דקה אמיתית). כל קנייה — הנכס, שדרוג או עובד — מחזירה את עצמה ב-60, 75 או 90 דקות (econ.json · businesses.payback).
import { ASSETS } from './assets.js';
import { HOMES } from '../../shared/homes.js';
import { priceOf, incomeOf, upgradeOf, candidatesOf, tillAfter, branchValue, branchPrice, chainIncome, chainPrice } from './model.js';

// עסק שהוחלף בין גרסאות — מי שקנה אותו לפני v2.0.4 מקבל את החדש ולא מאבד את הכסף
const RENAMED = { cinema: 'books' };
// רשתות שגדלו מאז גרסה 3.3: כמה סניפים היו להן אז. מי שהחזיק את כולם נשאר בעל כל הרשת. שמירה חדשה זוכרת את המספר בעצמה (n)
const THEN = { bakery: 10 };
const BANKS = new Set(['bay', 'sela']); // בכל בנק בעיר קונים נכסים
const fresh = () => ({ owned: false, till: 0, earned: 0, lv: 1, w: null, br: [], x: 0, whole: false }); // x — סניפים ותיקים (r9-shops): הרשת קטנה בין גרסאות, וההכנסה והערך שלהם נשארו אצל הבעלים
export const MALL = 'mall'; // המזהה של הסניף שבקניון

export function createHoldings({ ctx, cfg, call, money, change, lockReason, lockOf }) {
  const has = (id) => !['missing', 'failed', 'fallback'].includes(ctx.status(id));
  const C = cfg.businesses, list = ASSETS.filter((a) => !a.needs || has(a.needs)); // חנות החווה — רק כשיש חווה
  const by = new Map(list.map((a) => [a.id, a]));
  const biz = {}; // id → {owned, till, earned, lv, w}
  for (const a of list) biz[a.id] = fresh();
  let reached = 0; // כמה אבני דרך כבר קיבלת (מכירה וקנייה חוזרת לא משלמות שוב)
  let slow = () => 1; // כמה מההכנסה נכנסת כשיש תקלה בעסק (live.js)

  // ---------- הסניפים: הדלתות של המותג בעיר. נקראים פעם אחת, אחרי שהעיר מוכנה (ready); עד אז — רק הסניף הראשי ----------
  const home = (a) => a.bid ?? a.id; // הסניף הראשי: הבניין שב-assets.js (לחנות החווה אין בניין)
  const chains = new Map(); // id → [{bid, x, z, nx, nz, main?, mall?}], הראשי ראשון
  let live = false, ownedAll = null;
  const mainOf = (a) => ({ bid: home(a), x: a.door[0], z: a.door[1], nx: a.door[2], nz: a.door[3], main: true });
  function branches(a) {
    let L = chains.get(a.id);
    if (L) return L;
    L = [mainOf(a)];
    if (!live) return L;
    if (a.group === 'biz' && a.bid != null && a.id !== 'fuel') { // תחנות הדלק וחנות החווה — סניף אחד
      const I = call('city', 'inside'), M = call('city', 'mall');
      for (const d of (I && I.open ? I.open() : [])) if (d.brand === a.brand && d.bid !== a.bid && !(d.biz && d.biz !== a.id)) L.push({ bid: d.bid, x: d.x, z: d.z, nx: d.nx, nz: d.nz });
      if (a.id !== 'mall' && M && M.brands && M.brands().includes(a.brand)) { const q = by.get('mall').door; L.push({ bid: MALL, x: q[0], z: q[1], nx: q[2], nz: q[3], mall: true }); }
    }
    chains.set(a.id, L);
    return L;
  }
  const total = (a) => branches(a).length;
  const have = (a) => biz[a.id].br.length;
  /** כמה סניפים מכניסים לך כסף: אלה שברחוב, והוותיקים */
  const paying = (a) => have(a) + biz[a.id].x;
  const mine = (id, bid) => biz[id].br.includes(bid);
  const branch = (a, bid) => branches(a).find((q) => q.bid === bid) || null;
  const missing = (a) => branches(a).filter((q) => !mine(a.id, q.bid));
  const doorOf = (id, bid) => { const q = branch(by.get(id), bid); return q ? [q.x, q.z, q.nx, q.nz] : by.get(id).door; };
  /** כל הסניפים שלך (של כל העסקים), רשימה אחת — נבנית מחדש רק כשהבעלות משתנה */
  function ownedList() {
    if (ownedAll) return ownedAll;
    const out = [];
    for (const a of list) if (biz[a.id].owned) for (const q of branches(a)) if (mine(a.id, q.bid)) out.push({ ...q, id: a.id });
    if (live) ownedAll = out;
    return out;
  }
  /** הסניף שלך הקרוב ברחוב (לא זה שבקניון), או null */
  function nearestOwned(id, p) {
    let best = null, bd = Infinity;
    for (const q of branches(by.get(id))) { if (q.mall || !mine(id, q.bid)) continue; const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; best = q; } }
    return best;
  }

  // סניף שמור שהבניין שלו כבר לא חנות של המותג (העיר השתנתה בין גרסאות) — מקבלים במקומו סניף אחר, ולא מאבדים את הכסף
  function settle() {
    const I = live && call('city', 'inside'); if (!I || !I.open || !I.open().length) return; // העיר לא עלתה — לא נוגעים
    let moved = 0;
    for (const a of list) {
      const s = biz[a.id];
      if (!s.owned) continue;
      const lost = s.br.filter((b) => !branch(a, b)).length, whole = s.whole; s.whole = false;
      if (!lost && !(whole && missing(a).length)) continue;
      const add = missing(a).slice(0, whole ? undefined : lost).map((q) => q.bid); // מי שהיו לו לפחות כמו כל הסניפים שיש היום — בעל כל הרשת
      s.br = s.br.filter((b) => branch(a, b)).concat(add); s.x += Math.max(0, lost - add.length); moved++; // מה שאין לו מקום ברחוב ממשיך להכניס, ונמכר עם העסק
    }
    ownedAll = null;
    if (moved) call('ui', 'toast', 'הרחובות סודרו מחדש: הסניפים שלך במקומות חדשים, וההכנסה נשארה כמו שהייתה', { icon: 'shop', ms: 9000 });
  }

  const unit = (a) => incomeOf(cfg, a, biz[a.id]);                         // סניף אחד
  const income = (a) => chainIncome(cfg, a, biz[a.id], Math.max(1, paying(a))); // כל מה ששלך (ולפני הקנייה — סניף אחד)
  /** מה קונים ובכמה. what: מזהה של סניף, או 'all' — כל מה שנשאר. {ids, n, price, add (₪ לשעה), back (דקות), full, confirm} */
  function deal(a, what) {
    const s = biz[a.id], left = missing(a), all = what === 'all', L = all ? left : left.filter((q) => q.bid === what);
    if (!L.length) return null;
    const T = total(a), n = L.length, sum = branchPrice(cfg, a, s) * n, price = all && T > 1 ? chainPrice(cfg, a, s, n) : sum;
    const add = chainIncome(cfg, a, s, have(a) + n) - (have(a) ? chainIncome(cfg, a, s, have(a)) : 0);
    return { ids: L.map((q) => q.bid), n, price, sum, add, back: Math.round(price / Math.max(1, add)), full: T > 1 && have(a) + n >= T, confirm: n > 1 || price >= C.chain.confirm };
  }
  const capOf = (a) => income(a) * C.tillHours;
  const price = new Map(list.map((a) => [a.id, priceOf(cfg, a)]));

  // ---------- איפה השחקן: ליד הנכס, או בבנק המפרץ ----------
  let banks = null;
  function bankDoors() {
    if (!banks || !banks.length) banks = (call('city', 'shops') || []).filter((s) => BANKS.has(s.brand) && s.sign).map((s) => ({ bid: s.bid, x: s.sign.x + s.sign.nx * 1.5, z: s.sign.z + s.sign.nz * 1.5 }));
    return banks;
  }
  const indoor = () => { const I = call('city', 'inside'); return I && I.inside && I.inside() ? I.stats() : null; };
  const indoorMall = () => { const M = call('city', 'mall'); return M && M.inside && M.inside() ? M : null; };
  function atBank() {
    const s = indoor();
    if (s) return BANKS.has(s.brand);
    const m = indoorMall();
    if (m) return m.nearAction() === 'shop-bay'; // הסניף של הקניון (C2-BANK במשחק הקודם)
    const p = call('player', 'position');
    return !!p && bankDoors().some((b) => (b.x - p.x) ** 2 + (b.z - p.z) ** 2 < C.bankRadius ** 2);
  }
  function atDoor(a, p) {
    if (!p) return false;
    const r = a.r || C.buyRadius;
    return (a.door[0] - p.x) ** 2 + (a.door[1] - p.z) ** 2 <= r * r;
  }
  /** איפה השחקן מול הנכס: 'place' (לידו או בתוכו) / 'bank' / null (רחוק — קונים מהטלפון או בסניף אחר) */
  function where(id, bid) {
    const a = by.get(id);
    if (!a) return null;
    const q = bid != null && bid !== home(a) && branch(a, bid), p = call('player', 'position');
    if (q ? p && (q.x - p.x) ** 2 + (q.z - p.z) ** 2 <= C.buyRadius ** 2 : atDoor(a, p)) return 'place';
    return atBank() ? 'bank' : null;
  }
  /** למה אי אפשר לקנות עכשיו (או null) */
  function why(id, what, story) { // story — קנייה מהסיפור או מבדיקה, בלי התנאי של משימה 2
    const a = by.get(id);
    if (!a) return 'הנכס לא קיים';
    if (what == null) return biz[id].owned ? 'הנכס כבר שלך' : lockOf(a, story) || lockReason(null, 0, price.get(id));
    const D = deal(a, what);
    if (!D) return what === 'all' || mine(id, what) ? (what === 'all' ? 'כל הרשת כבר שלך' : 'הסניף הזה כבר שלך') : 'הסניף לא קיים';
    return lockOf(a, story) || lockReason(null, 0, D.price);
  }

  const owned = () => list.reduce((n, a) => n + (biz[a.id].owned ? 1 : 0), 0);
  // אבן דרך: תואר ומענק (econ.json · milestones)
  function milestone() {
    const M = C.milestones;
    while (reached < M.length && owned() >= M[reached].n) {
      const m = M[reached++];
      change(m.bonus, 'business:milestone:' + m.n, 'business');
      ctx.emit('business:milestone', { n: m.n, title: m.title, bonus: m.bonus });
    }
  }
  function take(id, at = null, what = null) {
    const a = by.get(id);
    if (!a || why(id, what, true)) return false;
    const s = biz[id], D = deal(a, what == null ? home(a) : what), more = s.owned;
    change(-D.price, 'business:buy:' + id, 'business');
    if (!more) Object.assign(s, fresh(), { owned: true, earned: s.earned });
    s.br = s.br.concat(D.ids); ownedAll = null;
    ctx.emit('business:bought', { id, group: a.group, price: D.price, at, bid: D.ids[0], n: D.n, more, have: have(a), total: total(a), add: D.add });
    milestone();
    return true;
  }
  function collectOne(id, remote) {
    const s = biz[id];
    if (!s || !s.owned) return 0;
    let amount = Math.floor(s.till);
    if (amount <= 0) return 0;
    s.till -= amount;
    if (remote) amount = Math.floor(amount * (1 - C.remoteFee));
    if (amount <= 0) return 0;
    s.earned += amount;
    change(amount, 'business:' + id, 'business');
    ctx.emit('business:income', { id, amount });
    return amount;
  }

  // ---------- הבתים שגרים בהם (r9-homes): קבוצה לעצמה. לא נספרים ב-49 הנכסים, באבני הדרך ובהכנסה; המחיר ששולם נשמר, והמכירה מחזירה 75% ממנו ----------
  const casa = {}; // id → כמה שולם
  const homeWhy = (h, story) => (casa[h.id] != null ? 'הבית כבר שלך' : lockOf(h, story) || lockReason(null, 0, h.price));
  const homes = {
    list: () => HOMES.map((h) => {
      const owned = casa[h.id] != null, lock = owned ? null : lockOf(h), reason = owned ? null : homeWhy(h);
      return { id: h.id, group: 'home', name: h.name, type: h.kind, area: h.area, text: h.text, feats: h.feats, price: h.price, sell: Math.round((owned ? casa[h.id] : h.price) * C.sell), chapter: h.chapter, owned, available: !owned && !reason, reason, locked: !!lock, x: h.door.wx, z: h.door.wz, income: 0, till: 0 };
    }),
    own: (id) => casa[id] != null,
    why: (id, story) => { const h = HOMES.find((q) => q.id === id); return h ? homeWhy(h, story) : 'הבית לא קיים'; },
    buy(id, story) {
      const h = HOMES.find((q) => q.id === id), reason = h ? homeWhy(h, story) : 'הבית לא קיים';
      if (reason) return { ok: false, reason };
      casa[id] = h.price; change(-h.price, 'home:buy:' + id, 'home');
      ctx.emit('homes:bought', { id, name: h.name, price: h.price });
      return { ok: true, reason: null };
    },
    sell(id) {
      if (casa[id] == null) return 0;
      const h = HOMES.find((q) => q.id === id), back = Math.round(casa[id] * C.sell);
      delete casa[id]; change(back, 'home:sell:' + id, 'home');
      ctx.emit('homes:sold', { id, name: h ? h.name : id, price: back });
      return back;
    },
  };

  const api = {
    /** הבתים: list, own, why, buy, sell — docs/v2/r9-homes.md */
    homes: () => homes,
    // --- החוזה למכונות אחרות (docs/v2/r5-econ.md) ---
    /** כל 137 הנכסים (או קבוצה אחת: 'biz' / 'apt' / 'office' / 'company'), עם המצב שלהם */
    businesses(group) {
      if (group === 'home') return homes.list(); // רק כשמבקשים: הרשימה הרגילה נשארת 49 הנכסים
      const out = [];
      for (const a of list) {
        if (group && a.group !== group) continue;
        const s = biz[a.id], inc = income(a), pr = price.get(a.id), T = total(a);
        const lock = s.owned ? null : lockOf(a), reason = s.owned ? null : lock || lockReason(null, 0, pr);
        out.push({
          id: a.id, group: a.group, name: a.name, price: pr, income: inc, base: a.income, owned: s.owned, poi: null,
          brand: a.brand, type: a.type, kind: a.kind, colors: a.colors, slogan: a.slogan, note: a.note, chapter: a.chapter,
          till: Math.floor(s.till), cap: inc * C.tillHours, earned: Math.round(s.earned), sell: api.sellPrice(a.id),
          level: s.lv, worker: s.w, available: !s.owned && !reason, reason, locked: !!lock, x: a.door[0], z: a.door[1], building: a.bid, walkin: a.walkin || null,
          have: s.br.length, total: T, full: T > 1 && s.br.length >= T, unit: unit(a), extra: s.x,
        });
      }
      return out;
    },
    asset: (id) => by.get(id) || null,
    price: (id) => price.get(id) || 0,
    /** שלך? עם bid — הסניף הזה דווקא */
    own: (id, bid) => !!(biz[id] && biz[id].owned && (bid == null || mine(id, bid))),
    /** הסניפים של העסק: [{bid, x, z, nx, nz, main?, mall?, mine}] */
    branches: (id) => (by.has(id) ? branches(by.get(id)).map((q) => ({ ...q, mine: mine(id, q.bid) })) : []),
    /** הצעת מחיר לסניף (bid) או לכל מה שנשאר ('all'): {n, price, sum, add, back, full, confirm, reason} או null כשאין מה לקנות */
    branchDeal(id, what) { const a = by.get(id), D = a && deal(a, what); return D ? { ...D, reason: lockOf(a) || lockReason(null, 0, D.price) } : null; },
    till: (id) => (biz[id] && biz[id].owned ? Math.floor(biz[id].till) : 0),
    /** השחקן ליד הנכס, בתוכו, או בבנק המפרץ? הקנייה עצמה פתוחה מכל מקום (buy) */
    canBuyHere: (id) => !!where(id),
    buyWhere: (id, bid) => where(id, bid),
    whyNot: (id, what) => why(id, what),
    atBank: () => atBank(),
    /** הסניף הקרוב של בנק המפרץ: {x, z} (לנקודה שלפני הדלת) */
    nearestBank() {
      const p = call('player', 'position') || { x: 0, z: 0 };
      let best = null, bd = Infinity;
      for (const b of bankDoors()) { const d = (b.x - p.x) ** 2 + (b.z - p.z) ** 2; if (d < bd) { bd = d; best = b; } }
      return best && { x: best.x, z: best.z };
    },
    /** הקנייה של השחקן, מכל מקום. what: מזהה סניף, 'all' — כל מה שנשאר ברשת, ובלי — הסניף הראשי. מחזיר {ok, reason} */
    buy(id, what) {
      const reason = why(id, what);
      if (reason) return { ok: false, reason };
      return { ok: take(id, where(id, what === 'all' ? null : what) || 'phone', what), reason: null };
    },
    /** קנייה בלי סיבה חוזרת (סיפור, בדיקות) */
    buyBusiness: (id, what) => take(id, null, what),
    /** התואר עכשיו והבא: {owned, title, from, next: {n, title, bonus} | null} */
    /** מה שבבעלות עכשיו — המקור היחיד לכרטיס הכסף ולטלפון: {list, extra, n, rate (לשעה), waiting (בקופות)} */
    holdings() {
      const own = api.businesses().filter((b) => b.owned), sum = (k) => own.reduce((a, b) => a + (b[k] || 0), 0);
      // extra — פארק הטיילת (r8-park): נקנה ונאסף בקופה שלו. נספר עם כולם, אבל לא נאסף מהטלפון
      const F = call('city', 'funpark'), extra = F && F.own('park') ? [{ id: 'funpark', name: F.park.name, owned: true, income: F.manage.income(), till: F.manage.till(), cap: F.manage.income() * 16, colors: { accent: '#ef5a4c' } }] : [];
      return { list: own, extra, n: own.length + extra.length, rate: sum('income') + extra.reduce((a, b) => a + b.income, 0), waiting: sum('till') };
    },
    standing() {
      const M = C.milestones, cur = M[reached - 1];
      return { owned: owned(), title: cur ? cur.title : null, from: cur ? cur.n : 0, next: M[reached] || null };
    },
    /** 75% ממה ששווים הסניפים שלך; עם bid — סניף אחד */
    sellPrice(id, bid) {
      const a = by.get(id);
      return a ? Math.round(branchValue(cfg, a, biz[id]) * C.sell) * (bid != null ? 1 : Math.max(1, paying(a))) : 0;
    },
    /** מכירה: הכול, או סניף אחד (bid). הסניף האחרון שנמכר סוגר את העסק, והקופה עוברת אליך */
    sellBusiness(id, bid) {
      const s = biz[id];
      if (!s || !s.owned || (bid != null && !mine(id, bid))) return false;
      const last = bid == null || s.br.length === 1, n = last ? s.br.length : 1, back = api.sellPrice(id, last ? undefined : bid);
      if (last) { collectOne(id, false); Object.assign(s, fresh(), { earned: s.earned }); } else s.br = s.br.filter((x) => x !== bid);
      ownedAll = null;
      change(back, 'business:sell:' + id, 'business');
      ctx.emit('business:sold', { id, price: back, n, left: s.br.length });
      return true;
    },
    // איסוף הקופה (אחת לכל הרשת). בלי id — כל הנכסים. ליד סניף שלך, או מתוכו (at: bid) — הכול; מרחוק (remote, מהטלפון) — בעמלה של 10%
    collect(id, opts = {}) {
      let total = 0;
      const p = call('player', 'position');
      for (const a of id ? [by.get(id)].filter(Boolean) : list) {
        const near = biz[a.id].owned && (opts.at != null ? mine(a.id, opts.at) : !!p && branches(a).some((q) => mine(a.id, q.bid) && Math.hypot(p.x - q.x, p.z - q.z) <= C.collectRadius));
        if (!near && !opts.remote) continue;
        total += collectOne(a.id, !near);
      }
      return total;
    },
    // --- רמות (1–3): כל רמה מוסיפה רבע מההכנסה; מה שמשתנה בחנות — city/rooms/biz* ---
    level: (id) => (biz[id] ? biz[id].lv : 0),
    /** השדרוג הבא, לכל הסניפים שלך יחד: {level, price, add (₪ לשעה), reason} או null ברמה המרבית */
    nextUpgrade(id) {
      const a = by.get(id), s = biz[id];
      if (!a || !s.owned || s.lv >= C.levels) return null;
      const u = upgradeOf(cfg, a, s.lv + 1), n = paying(a);
      u.price *= n; u.add = chainIncome(cfg, a, { ...s, lv: s.lv + 1 }, n) - income(a);
      return { ...u, reason: money() < u.price ? 'אין מספיק כסף' : null };
    },
    upgradeBusiness(id) {
      const u = api.nextUpgrade(id);
      if (!u || u.reason) return false;
      change(-u.price, 'business:upgrade:' + id, 'business');
      biz[id].lv = u.level;
      ctx.emit('business:upgraded', { id, level: u.level, price: u.price });
      return true;
    },
    // --- עובד: אחד לכל עסק, מתוך שלושה מועמדים קבועים; הגיוס והתוספת — לפי מספר הסניפים ---
    /** [{id, name, trait, desc, add (₪ לשעה אחרי השכר), fee}] */
    candidates: (id) => (by.has(id) && by.get(id).group === 'biz' ? candidatesOf(cfg, by.get(id)).map((c) => { const a = by.get(id), n = Math.max(1, paying(a)); return { ...c, fee: c.fee * n, add: chainIncome(cfg, a, { ...biz[id], w: c.id }, n) - chainIncome(cfg, a, { ...biz[id], w: null }, n) }; }) : []),
    worker: (id) => (biz[id] && biz[id].w ? api.candidates(id).find((c) => c.id === biz[id].w) || null : null),
    hire(id, wid) {
      const c = api.candidates(id).find((x) => x.id === wid);
      if (!c || !biz[id].owned || biz[id].w === wid || money() < c.fee) return false;
      change(-c.fee, 'business:hire:' + id, 'business');
      biz[id].w = wid;
      ctx.emit('business:hired', { id, worker: wid, name: c.name });
      return true;
    },
    fire(id) {
      if (!biz[id] || !biz[id].w) return false;
      biz[id].w = null;
      ctx.emit('business:fired', { id });
      return true;
    },
  };

  return {
    api, biz, list, by, income, change, unit, have, mine, doorOf, ownedList, nearestOwned,
    /** העיר מוכנה: מעכשיו הסניפים נקראים מהדלתות שלה */
    ready() { live = true; chains.clear(); ownedAll = null; settle(); },
    setSlow(f) { slow = f; },
    /** תשלום לקופה (אירוע בעסק): עד התקרה, ולא פחות מ-0 */
    toTill(id, n) { const s = biz[id]; if (s && s.owned) s.till = Math.max(0, Math.min(Math.max(s.till, capOf(by.get(id))), s.till + n)); },
    accrue(hours) {
      if (!(hours > 0)) return;
      for (const a of list) {
        const s = biz[a.id];
        if (!s.owned) continue;
        const prev = s.till, inc = income(a), cap = inc * C.tillHours;
        s.till = Math.max(prev, tillAfter({ income: inc }, prev, hours * slow(a.id), C.tillHours));
        if (prev < cap && s.till >= cap) ctx.emit('business:full', { id: a.id, till: Math.round(s.till) });
      }
    },
    // איסוף אוטומטי של הקופה כשעוברים ליד נכס שלך (פעם בשנייה)
    passBy(p) {
      const R = C.collectRadius ** 2;
      for (const q of ownedList()) if (biz[q.id].till >= 1 && (p.x - q.x) ** 2 + (p.z - q.z) ** 2 <= R) collectOne(q.id, false);
    },
    save: () => Object.fromEntries(Object.entries(biz).filter(([, s]) => s.owned || s.earned).map(([k, s]) => [k, { owned: s.owned, till: Math.floor(s.till), earned: Math.round(s.earned), ...(s.lv > 1 ? { lv: s.lv } : {}), ...(s.w ? { w: s.w } : {}), ...(s.owned && !(s.br.length === 1 && s.br[0] === home(by.get(k))) ? { br: s.br.slice() } : {}), ...(s.owned && s.x ? { x: s.x } : {}), ...(s.owned && live && total(by.get(k)) > 1 ? { n: total(by.get(k)) } : {}) }])),
    // שמירה ישנה (10 עסקים, בלי lv ו-w) — אותם מזהים, והשאר ריק. בלי br — הסניף הראשי הוא שלך
    reached: () => reached,
    casa: { save: () => ({ ...casa }), load(s) { for (const k in casa) delete casa[k]; if (s && typeof s === 'object') for (const h of HOMES) if (Number.isFinite(s[h.id])) casa[h.id] = s[h.id]; ctx.emit('homes:loaded', {}); } },
    load(b, ms) {
      ownedAll = null;
      for (const a of list) {
        const x = b[a.id] || b[Object.keys(RENAMED).find((k) => RENAMED[k] === a.id)];
        const s = Object.assign(biz[a.id], fresh());
        if (!x) continue;
        s.owned = !!x.owned; s.till = Math.max(0, Number(x.till) || 0); s.earned = Math.max(0, Number(x.earned) || 0);
        if (s.owned) s.br = Array.isArray(x.br) && x.br.length ? [...new Set(x.br.filter((q) => Number.isFinite(q) || typeof q === 'string'))] : [home(a)];
        if (s.owned) s.x = Math.max(0, Math.min(99, Math.round(x.x) || 0));
        { const was = Number(x.n) || THEN[a.id] || 0; s.whole = s.owned && was > 1 && s.br.length >= was; } // היה בעל כל הרשת כשנשמר
        s.lv = Math.max(1, Math.min(C.levels, Math.round(x.lv) || 1));
        s.w = s.owned && candidatesOf(cfg, a).some((c) => c.id === x.w) ? x.w : null;
      }
      settle();
      // שמירה ישנה: התואר לפי מה שכבר יש, בלי מענק רטרואקטיבי
      const n = owned(), have = C.milestones.filter((m) => m.n <= n).length;
      reached = Number.isFinite(ms) ? Math.max(0, Math.min(C.milestones.length, ms)) : have;
    },
  };
}
