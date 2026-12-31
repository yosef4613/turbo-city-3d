// המלתחה של יוסף: מה קנה, מה הוא לובש עכשיו, והתספורת — ואיך זה נראה על הדמות (character.js · human.js: אותו מחולל, מראה אחר).
// הקטלוג והמחירים מהמשחק הקודם (WDR.ITEMS, ‏D2_HAIR — docs/old_game/01_businesses.md 49, 85), בהתאמה לתוכן: לבוש של אברך; הכיפה, הפאות
// והציצית תמיד נשארות, והזקן מסודר ולא מגולח. אין כאן כסף: החנות גובה (economy.spend) ואז קוראת ל-own/wear.
//
// פריט: { id, slot, shop, name, price, look } — look: מה משתנה במראה ({ outfit, acc, glasses, hair, beard }).
// slot — מקום אחד על הגוף: פריט חדש מחליף את הקודם באותו מקום.
const it = (id, slot, shop, name, price, look) => ({ id, slot, shop, name, price, look });
const over = (top, main) => ({ outfit: { top, main } });

export const SLOTS = { shirt: 'חולצות', over: 'חליפות, אפודות וסוודרים', trousers: 'מכנסיים', neck: 'עניבות וצעיפים', hat: 'כובעים', brim: 'עיצוב המגבעת', kippah: 'כיפות', shoes: 'נעליים', glasses: 'משקפיים', hair: 'תספורת', beard: 'זקן' };
/** המקומות שאפשר להוריד מהם (חוזרים למה שיש מתחת) */
export const OPTIONAL = { over: 'בלי שכבה עליונה', neck: 'בלי עניבה וצעיף', hat: 'בלי כובע', glasses: 'בלי משקפיים' };

export const ITEMS = [
  it('shirt-white', 'shirt', 'dept', 'חולצה לבנה', 0, { outfit: { shirt: '#f3f1ec' } }),
  it('shirt-sky', 'shirt', 'dept', 'חולצה תכלת', 130, { outfit: { shirt: '#a9c9e2' } }),
  it('shirt-cream', 'shirt', 'dept', 'חולצת קרם', 130, { outfit: { shirt: '#e8dcbc' } }),
  it('shirt-blue', 'shirt', 'dept', 'חולצה כחולה', 150, { outfit: { shirt: '#3f6493' } }),
  it('shirt-grey', 'shirt', 'dept', 'חולצה אפורה', 110, { outfit: { shirt: '#a3a8ad' } }),
  it('shirt-green', 'shirt', 'dept', 'חולצה ירוקה', 110, { outfit: { shirt: '#5f7f62' } }),
  it('suit-black', 'over', 'dept', 'ז׳קט חליפה שחור', 520, over('suit', '#17181c')),
  it('suit-navy', 'over', 'dept', 'ז׳קט חליפה כחול', 520, over('suit', '#1f2f4d')),
  it('suit-grey', 'over', 'dept', 'ז׳קט חליפה אפור', 480, over('suit', '#565c66')),
  it('vest-black', 'over', 'dept', 'אפודה שחורה', 240, over('vest', '#1b1c21')),
  it('vest-wine', 'over', 'dept', 'אפודה בורדו', 240, over('vest', '#5c1f2b')),
  it('sweater-blue', 'over', 'dept', 'סוודר כחול', 170, over('shirt_sweater', '#2f4e78')),
  it('sweater-green', 'over', 'dept', 'סוודר ירוק', 170, over('shirt_sweater', '#3f5e45')),
  it('coat-blue', 'over', 'dept', 'מעיל קצר כחול', 260, over('sport_jacket', '#274a78')),
  it('coat-olive', 'over', 'dept', 'מעיל קצר ירוק זית', 260, over('sport_jacket', '#5a5f38')),
  it('tr-dark', 'trousers', 'dept', 'מכנסיים כהים', 0, { outfit: { trousers: '#41444c' } }),
  it('tr-black', 'trousers', 'dept', 'מכנסי חליפה שחורים', 240, { outfit: { trousers: '#1d1e23' } }),
  it('tr-navy', 'trousers', 'dept', 'מכנסי חליפה כחולים', 240, { outfit: { trousers: '#25344f' } }),
  it('tr-beige', 'trousers', 'dept', 'מכנסי בד בז׳', 140, { outfit: { trousers: '#a8926c' } }),
  it('tr-brown', 'trousers', 'dept', 'מכנסי בד חומים', 140, { outfit: { trousers: '#5d4632' } }),
  it('tie-blue', 'neck', 'dept', 'עניבה כחולה', 80, { acc: 'tie', outfit: { trim: '#2b4f86' } }),
  it('tie-wine', 'neck', 'dept', 'עניבה בורדו', 80, { acc: 'tie', outfit: { trim: '#7a2434' } }),
  it('tie-silver', 'neck', 'dept', 'עניבה כסופה', 80, { acc: 'tie', outfit: { trim: '#9aa3ad' } }),
  it('scarf-grey', 'neck', 'dept', 'צעיף אפור', 90, { acc: 'scarf', outfit: { trim: '#7d838b' } }),
  it('scarf-wine', 'neck', 'dept', 'צעיף בורדו', 90, { acc: 'scarf', outfit: { trim: '#7d2c37' } }),
  it('hat-black', 'hat', 'dept', 'מגבעת שחורה', 150, { acc: 'hat', outfit: { hat: '#0d0d10' } }),
  it('hat-grey', 'hat', 'dept', 'מגבעת אפורה', 150, { acc: 'hat', outfit: { hat: '#3e434b' } }),
  it('cap-blue', 'hat', 'dept', 'כובע מצחייה כחול', 50, { acc: 'cap', outfit: { cap: '#234e80' } }),
  // כובעי הדר (סבב 5): מגבעות, מצחיות וכיפות. SOLD_ALSO — מה שהחנות מוכרת וכבר היה בכלבו וביודאיקה
  it('hat-wide', 'hat', 'hats', 'מגבעת שחורה רחבת שוליים', 320, { acc: 'hat', outfit: { hat: '#0d0d10', hatWide: 0.08, hatBand: '#26282e' } }),
  it('hat-round', 'hat', 'hats', 'מגבעת שחורה עגולה', 280, { acc: 'hat', outfit: { hat: '#101014', hatRound: true, hatBand: '#2a2c33' } }),
  it('hat-navy', 'hat', 'hats', 'מגבעת כחול לילה', 240, { acc: 'hat', outfit: { hat: '#1c2742', hatBand: '#0b0f1c' } }),
  it('hat-brown', 'hat', 'hats', 'מגבעת חומה', 220, { acc: 'hat', outfit: { hat: '#4a3220', hatBand: '#1d130c' } }),
  it('hat-straw', 'hat', 'hats', 'כובע קש לקיץ', 90, { acc: 'hat', outfit: { hat: '#c9a566', hatWide: 0.08, hatBand: '#4a2f1c' } }),
  it('cap-black', 'hat', 'hats', 'כובע מצחייה שחור', 60, { acc: 'cap', outfit: { cap: '#1c1e23' } }),
  it('cap-green', 'hat', 'hats', 'כובע מצחייה ירוק', 60, { acc: 'cap', outfit: { cap: '#2f6b45' } }),
  it('cap-red', 'hat', 'hats', 'כובע מצחייה אדום', 60, { acc: 'cap', outfit: { cap: '#a8322a' } }),
  it('cap-turbo', 'hat', 'hats', 'כובע מצחייה של טורבו', 75, { acc: 'cap', outfit: { cap: '#e0a514' } }),
  it('kippah-white', 'kippah', 'hats', 'כיפה לבנה לשבת', 35, { outfit: { kippah: '#ece8dc' } }),
  it('kippah-brown', 'kippah', 'hats', 'כיפת זמש חומה', 45, { outfit: { kippah: '#5b3a24' } }),
  it('kippah-grey', 'kippah', 'hats', 'כיפה אפורה', 40, { outfit: { kippah: '#5a5f68' } }),
  // עיצוב מגבעת בקיטור — שירות: נשאר על המגבעת, לא פריט בארון
  it('brim-down', 'brim', 'steam', 'שוליים למטה מלפנים', 30, { outfit: { hatBrim: 'down' } }),
  it('brim-flat', 'brim', 'steam', 'שוליים ישרים', 30, { outfit: { hatBrim: 'flat' } }),
  it('brim-up', 'brim', 'steam', 'שוליים למעלה', 30, { outfit: { hatBrim: 'up' } }),
  it('coat-fisher', 'over', 'prize', 'מעיל דייגים צהוב', 0, over('sport_jacket', '#d8a61c')),
  it('cap-fisher', 'hat', 'prize', 'כובע דייג ירוק', 0, { acc: 'cap', outfit: { cap: '#2f5d46' } }),
  it('kippah-black', 'kippah', 'judaica', 'כיפת קטיפה שחורה', 0, { outfit: { kippah: '#101218' } }),
  it('kippah-navy', 'kippah', 'judaica', 'כיפת קטיפה כחולה', 45, { outfit: { kippah: '#16264a' } }),
  it('kippah-large', 'kippah', 'judaica', 'כיפה שחורה גדולה', 55, { outfit: { kippah: '#101218', kippahSize: 0.74 } }),
  it('shoes-black', 'shoes', 'sole', 'נעליים שחורות', 0, { outfit: { shoes: '#17110e' } }),
  it('shoes-brown', 'shoes', 'sole', 'נעלי עור חומות', 420, { outfit: { shoes: '#6a3d1e' } }),
  it('boots', 'shoes', 'sole', 'מגפי עבודה', 380, { outfit: { shoes: '#a06a2c', sole: '#2a2018' } }),
  it('walk-white', 'shoes', 'sole', 'נעלי הליכה לבנות', 320, { outfit: { shoes: '#e9e9e4', sneakers: true } }),
  it('walk-blue', 'shoes', 'sole', 'נעלי הליכה כחולות', 180, { outfit: { shoes: '#2f5f9a', sole: '#e4e2da', sneakers: true } }),
  it('gl-read', 'glasses', 'eyes', 'משקפי קריאה', 90, { glasses: { style: 'rect', color: '#23262b' } }),
  it('gl-round', 'glasses', 'eyes', 'משקפיים עגולים', 140, { glasses: { style: 'round', color: '#6b5226' } }),
  it('gl-blue', 'glasses', 'eyes', 'מסגרת כחולה', 180, { glasses: { style: 'rect', color: '#1f4c86' } }),
  it('hair-short', 'hair', 'haircut', 'תספורת קצרה', 60, { hair: { style: 'short' } }),
  it('hair-crop', 'hair', 'haircut', 'תספורת קצוצה', 70, { hair: { style: 'slick' } }),
  it('hair-side', 'hair', 'haircut', 'תספורת עם שביל בצד', 60, { hair: { style: 'side' } }),
  it('hair-curly', 'hair', 'haircut', 'שיער מתולתל', 70, { hair: { style: 'curly' } }),
  it('beard-short', 'beard', 'haircut', 'זקן קצר ומסודר', 40, { beard: { style: 'short' } }),
  it('beard-full', 'beard', 'haircut', 'זקן מלא', 55, { beard: { style: 'full' } }),
];
// המערכות של הארון בבית (r4-review-world: outfits / outfit / setOutfit): חולצה, מכנסיים וחגורה שיש ליוסף מההתחלה. לא נמכרות (home)
export const SETS = [
  { id: 'white', name: 'חולצה לבנה, מכנסיים כהים', shirt: 'shirt-white', trousers: 'tr-dark' },
  ...[['blue', 'חולצה תכלת, מכנסיים כחולים', '#9dbfe0', '#1f2c47', '#2a1c14'], ['navy', 'חולצת עבודה כחולה', '#2c4a78', '#2b2d31', '#15110e'], ['turbo', 'חולצת צוות טורבו', '#f5b700', '#22262d', '#15110e'],
    ['green', 'חולצה ירוקה, מכנסי חאקי', '#3f6b52', '#8a7a5c', '#4a3322'], ['gray', 'חולצה אפורה, מכנסיים שחורים', '#8f969e', '#17191d', '#15110e']].map(([id, name, a, b, belt]) => {
    const [sn, tn] = name.includes(',') ? name.split(', ') : [name, 'מכנסי עבודה כהים']; ITEMS.push({ ...it('home-' + id + '-s', 'shirt', 'home', sn, 0, { outfit: { shirt: a, ...(id === 'turbo' ? { emblem: 1 } : {}) } }), home: true }, { ...it('home-' + id + '-t', 'trousers', 'home', tn + (id === 'turbo' ? ' (טורבו)' : ''), 0, { outfit: { trousers: b, belt } }), home: true });
    return { id, name, shirt: 'home-' + id + '-s', trousers: 'home-' + id + '-t' };
  }),
];
const SOLD_ALSO = { hats: new Set(['hat-black', 'hat-grey', 'cap-blue', 'kippah-black', 'kippah-navy', 'kippah-large']),
  halifa: new Set(['suit-black', 'suit-navy', 'suit-grey', 'vest-black', 'vest-wine', 'coat-blue', 'coat-olive', 'tr-dark', 'tr-black', 'tr-navy', 'tie-blue', 'tie-wine', 'tie-silver']), hultza: new Set(['shirt-white', 'shirt-sky', 'shirt-cream', 'shirt-blue', 'shirt-grey', 'shirt-green', 'tie-blue', 'tie-wine', 'tie-silver']) }; // r9-shops: חליפות וחולצות
const SERVICE = new Set(['haircut', 'steam']); // נעשה במקום: לא נכנס לארון
export const BY_ID = new Map(ITEMS.map((x) => [x.id, x]));
export const BASE = { shirt: 'shirt-white', trousers: 'tr-dark', kippah: 'kippah-black', shoes: 'shoes-black', hair: 'hair-short', beard: 'beard-short' };

const CREW = 'home-turbo-s';
/** base — YOSEF (character.js). מחזיר מראה מלא לפי מה שלובשים */
export function lookOf(base, worn, badge = 0) {
  const o = { ...base, outfit: { ...base.outfit }, hair: { ...base.hair }, beard: { ...base.beard }, accessories: base.accessories.slice(), glasses: base.glasses || null };
  for (const slot of Object.keys(SLOTS)) {
    const x = BY_ID.get(worn[slot]); if (!x) continue; const L = x.look;
    if (L.outfit) Object.assign(o.outfit, L.outfit); if (L.hair) Object.assign(o.hair, L.hair); if (L.beard) Object.assign(o.beard, L.beard);
    if (L.glasses) o.glasses = L.glasses; if (L.acc) o.accessories.push(L.acc);
  }
  if (badge > 0 && worn.shirt === CREW && !worn.over) o.outfit.crewBadge = badge; // תג הזהב — רק על חולצת צוות טורבו
  return o;
}

/** base — המראה הרגיל. apply(look) — בונה את יוסף מחדש ומחליף (index.js); נקרא פעם אחת גם אחרי כמה שינויים ברצף */
export function createWardrobe(base, apply) {
  const START = [...Object.values(BASE), ...ITEMS.filter((x) => x.home).map((x) => x.id)]; // מה שיש לו מההתחלה
  let owned = new Set(START), mine = null, worn = { ...BASE }, badge = 0, shown = JSON.stringify(worn) + 0, busy = 0, last = null;
  const tag = () => (worn.shirt === CREW && !worn.over ? badge : 0);
  function refresh() { const k = JSON.stringify(worn) + tag(); if (k === shown) return null; shown = k; busy++; return (last = Promise.resolve(apply(lookOf(base, worn, badge))).finally(() => { busy--; })); }
  // המערכת שלובשים עכשיו: אחת מ-SETS, או 'mine' — צירוף משלו (מה שקנה)
  const outfit = () => { const q = !worn.over && !worn.neck && SETS.find((o) => o.shirt === worn.shirt && o.trousers === worn.trousers); return q ? q.id : 'mine'; };
  const api = {
    outfits() { const L = SETS.map((o) => ({ ...o })), m = outfit() === 'mine' ? worn : mine; if (m) L.push({ id: 'mine', name: 'הבגדים שקניתי', shirt: m.shirt, trousers: m.trousers, over: m.over }); return L; },
    outfit,
    setOutfit(id) {
      const o = SETS.find((q) => q.id === id), cur = outfit(); if (!o && id !== 'mine') return false;
      if (id === cur) return true;
      if (o) { if (cur === 'mine') mine = { shirt: worn.shirt, trousers: worn.trousers, over: worn.over, neck: worn.neck }; const w = { ...worn, shirt: o.shirt, trousers: o.trousers }; delete w.over; delete w.neck; worn = w; } else { if (!mine) return false; const w = { ...worn }; for (const k of Object.keys(mine)) if (mine[k]) w[k] = mine[k]; else delete w[k]; worn = w; }
      refresh(); return true;
    },
    items: (shop, slot) => ITEMS.filter((x) => (!shop || x.shop === shop || (SOLD_ALSO[shop] && SOLD_ALSO[shop].has(x.id))) && (!slot || x.slot === slot)).map((x) => ({ id: x.id, slot: x.slot, shop: x.shop, name: x.name, price: x.price, owned: owned.has(x.id), worn: worn[x.slot] === x.id })),
    owned: (id) => owned.has(id), worn: () => ({ ...worn }),
    bought: () => [...owned].filter((x) => !START.includes(x)), // מה שקנה או זכה בו (לא מה שהיה מההתחלה)
    /** קנו: נכנס לארון. תספורת וזקן — שירות, לא נשמרים בארון */
    own(id) { const x = BY_ID.get(id); if (!x) return false; if (!SERVICE.has(x.shop)) owned.add(id); return true; },
    /** ללבוש. מחזיר הבטחה שמתקיימת כשיוסף כבר נראה כך (או null אם אין שינוי) */
    wear(id) { const x = BY_ID.get(id); if (!x || (!SERVICE.has(x.shop) && !owned.has(id))) return null; worn = { ...worn, [x.slot]: id }; if (x.slot === 'hair') delete worn.hat; /* כדי לראות את התספורת; הכובע נשאר בארון */ return refresh(); },
    takeOff(slot) { if (!OPTIONAL[slot] || !worn[slot]) return null; const w = { ...worn }; delete w[slot]; worn = w; return refresh(); },
    /** תגי הזהב מהמקצועות (goals): על חולצת הצוות. מתעדכן רק כשהיא עליו */
    setBadge(n) { const v = Math.max(0, Math.min(6, n | 0)); if (v === badge) return null; badge = v; return refresh(); }, badge: () => badge,
    /** בגד לזמן קצר (בריכה): לא נכנס לארון ולא נשמר. null — חוזרים למה שלובשים */
    temp(look) { if (look) { const w = { ...worn }; delete w.over; delete w.neck; delete w.hat; delete w.glasses; const q = lookOf(base, w); Object.assign(q.outfit, look); shown = ''; return apply(q); } shown = ''; return refresh(); },
    /** איך הוא ייראה עם הפריט הזה (בלי ללבוש): לצילום במסך הבחירה. id — פריט, או 'set:<מערכת>' */
    tryLook(id) { const o = /^set:/.test(id) && SETS.find((q) => 'set:' + q.id === id); if (o) { const w = { ...worn, shirt: o.shirt, trousers: o.trousers }; delete w.over; delete w.neck; return { look: lookOf(base, w, badge), key: JSON.stringify(w), slot: 'set' }; } const x = BY_ID.get(id); if (!x) return null; const w = { ...worn, [x.slot]: id }; if (x.slot === 'hair' || x.slot === 'kippah' || x.slot === 'beard' || x.slot === 'glasses') delete w.hat; if (x.slot === 'brim' && !/^hat/.test(w.hat || '')) w.hat = 'hat-black'; return { look: lookOf(base, w, badge), key: JSON.stringify(w), slot: x.slot }; },
    look: () => lookOf(base, worn, badge), busy: () => busy > 0, done: () => last, // ההבטחה של ההחלפה האחרונה
  };
  return {
    api,
    save: () => ({ owned: [...owned].filter((x) => !START.includes(x)), worn: { ...worn }, ...(mine ? { mine: { ...mine } } : {}) }),
    load(s) {
      owned = new Set(START); worn = { ...BASE }; mine = null;
      for (const id of (s && s.owned) || []) if (BY_ID.has(id)) owned.add(id);
      for (const [slot, id] of Object.entries((s && s.worn) || {})) { const x = BY_ID.get(id); if (x && x.slot === slot && (owned.has(id) || SERVICE.has(x.shop))) worn[slot] = id; }
      if (s && s.mine && Object.values(s.mine).every((id) => !id || owned.has(id))) mine = { ...s.mine };
      return refresh();
    },
  };
}
