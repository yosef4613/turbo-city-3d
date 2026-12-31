// הדיג הגדול — המערכת (מכונה 84). החוזה: docs/v2/FISHING.md; הפירוט למכונות האחרות: docs/v2/r5-fish-core.md.
// הקובץ הזה נטען עם המשחק ולכן הוא קל: עמדות, ציוד, צידנית, שיאים, רישיונות, שמירה, וה-api. ההטלה, הציור והמסך — shore.js
// (קובץ נפרד, נטען כשמתקרבים לעמדה). כשלא דגים: רק בדיקת מרחק לעמדות, פעם בשנייה.
// קניות: 'mall:bought' / 'inside:bought' — שם המוצר → הציוד (gear.json · shop).
import { createMarket, createRest, priceOf as payOf } from './market.js';
import { createFishEngine, kgText, kgExact, kgAbout } from './engine.js';
import { createFight, LOST_TEXT } from './fight.js';
import { createSeaGate } from './sea/gate.js'; // הים העמוק (מכונה 85) — נטען ליד המרינה
import { createTrawlGate } from './trawl/gate.js';
import { NETPIER, TRAWL_BERTH } from '../../shared/trawl.js';
import { PORT } from '../../shared/portstate.js';

const WARM_R = 90;      // מ' מעמדה — טוענים את shore.js ברקע
const FREE_R = 600;     // מ' — רחוק: הדגמים והטקסטורה משתחררים
const SPOT_R = 3.4;     // מ' — "לדוג כאן"
const BAIT_MAX = 20;
const CREEL_MAX = 50;   // כמו במשחק הקודם; עם צידנית מהחנות — פי שניים
const int = (v, d = 0) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : d);
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

const fresh = () => ({ own: {}, rod: null, bait: null, creel: [], rec: {}, n: {}, water: { pond: 0, shore: 0, sea: 0 }, total: 0, lost: 0, freed: 0, sold: 0, earned: 0, granted: 0, best: null, lic: {}, gift: false, ease: null });

export default function create() {
  let ctx = null, eng = null, gear = null, G = fresh();
  const spots = new Map(), items = new Map();
  let sea = null, trawl = null;
  let market = null, rest = null; // הרווח: השוק שמתמלא והמקום שמתרוקן
  // בריכה — מקום אחד עם ארבעה מזחים; הטלה חופשית — לפי האזור
  const restKey = (s) => (s.water === 'pond' ? s.place || 'pond' : s.free || s.id === 'free' ? `free:${Math.round((s.x || 0) / 60)}:${Math.round((s.z || 0) / 60)}` : s.id);
  let places = null, shore = null, shoreP = null, busy = null, near = null, tick = 0, farT = 0, away = false;
  let life = null; // מכונה 87: יומן, מכירה, משמרות, קיר שיאים, סיפורים (life/*)
  const call = (id, fn, ...a) => { const A = ctx.api(id); return A && typeof A[fn] === 'function' ? A[fn](...a) : undefined; };
  const toast = (t, kind = 'ok') => call('ui', 'toast', t, { kind, icon: 'pin', ms: 3600 });

  // ---------- טעינה עצלה ----------
  function load() {
    if (shoreP) return shoreP;
    shoreP = import('./shore.js').then((m) => m.createShore({ ctx, api, engine: eng, call, toast, state: () => G, useBait, busy: (b) => { busy = b; } }))
      .then((s) => { shore = s; return s; })
      .catch((e) => { shoreP = null; ctx.warn('הדיג לא נטען: ' + (e && e.message)); return null; });
    return shoreP;
  }

  // ---------- עמדות ----------
  function addSpot(s) {
    if (!s || !s.id || !Number.isFinite(s.x) || !Number.isFinite(s.z)) return false;
    spots.set(s.id, { dir: 0, water: 'shore', zone: 'pier', depth: 4, name: 'עמדת דיג', ...s });
    return true;
  }
  // הסיפון שעומדים עליו: מזח (world.deckAt) או סיפון עץ (city: מזח הדיג, מזחי הווילות)
  const deckY = (x, z) => { const d = ctx.api('world').deckAt(x, z); if (d != null) return d; const h = ctx.api('city').heightOnRoad(x, z); return h != null && h < 4 ? h : null; };
  // כל מקום על מזח ליד מים: העומק והכיוון נבדקים בשטח
  function freeSpot(x, z, heading) {
    const W = ctx.api('world');
    if (!W.deckAt || deckY(x, z) == null) return null;
    let best = null, bs = -9;
    for (let i = 0; i < 8; i++) {
      const h = (i * Math.PI) / 4, wx = x + Math.sin(h) * 4.5, wz = z - Math.cos(h) * 4.5;
      if (!W.isWater(wx, wz) || deckY(wx, wz) != null) continue;
      const d = -W.heightAt(wx, wz), s = Math.cos(h - (heading || 0)) + Math.min(1, d / 6);
      if (d > 0.9 && s > bs && clear(x, z, h)) { bs = s; best = { id: 'free', name: 'המזח', x, z, dir: h, water: 'shore', zone: 'pier', depth: Math.round(d * 10) / 10, free: true }; }
    }
    return best;
  }
  // בלי סירה קשורה בקו ההטלה
  const clear = (x, z, h) => { for (let d = 1.5; d <= 10; d += 0.4) if (call('traffic', 'boatAt', x + Math.sin(h) * d, z - Math.cos(h) * d, 0.8)) return false; return true; }; // צעד קטן: סירה צרה בין שתי דגימות שלחה את המצוף אל תוכה
  function closest(x, z) {
    let b = null, bd = 1e9;
    for (const s of spots.values()) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; b = s; } }
    return b ? { spot: b, dist: bd } : null;
  }
  const pos = () => call('player', 'position');
  // עמדה שאפשר להתחיל בה עכשיו: מסומנת, ואם אין — כל מקום על מזח
  function here(p) {
    if (sea && sea.owns(p.x, p.z)) return null;
    if (Math.hypot(p.x - NETPIER.x, p.z - TRAWL_BERTH.z - 0.5) < 6.5) return null; // ליד הכבש של ספינת הדיג: F עולה לספינה, לא מטיל
    if (api.placeBusy && api.placeBusy(p.x, p.z)) return null; // לוח התחרות: F פותח אותו, לא מטיל (life/rewards.js)
    const c = closest(p.x, p.z);
    if (c && c.dist < SPOT_R && c.spot.water !== 'sea') return c.spot;
    if (call('boats', 'placeNear')) return null; // על המזח של חנות הסירות, ליד סירה או הדלפק: F שלהם. דגים שם בעמדה המסומנת, או בין הסירות
    return freeSpot(p.x, p.z, p.heading);
  }
  function setNear(s) {
    if (s === near || (s && near && s.id === near.id && Math.hypot(s.x - near.x, s.z - near.z) < 1)) return;
    near = s;
    call('ui', 'removePlace', 'fishing');
    if (s) call('ui', 'addPlace', { id: 'fishing', name: 'לדוג כאן', sub: s.name, x: s.x, z: s.z, r: 5, shy: true, when: () => !busy && !PORT.onFerry && call('player', 'mode') === 'foot', open: () => { api.start(s.id); return false; } });
  }
  function scan() {
    const p = call('player', 'mode') === 'foot' ? pos() : null;
    if (!p || !Number.isFinite(p.x)) { away = true; setNear(null); return; }
    const c = closest(p.x, p.z);
    if (c && c.dist < WARM_R) load();
    // רחוק מכל עמדה: משחררים. הים העמוק טעון — הסירה משתמשת באותם דגמים, אז רק את מה ששייך ליבשה
    else if (shore && (!c || c.dist > FREE_R)) { shore.dispose(!!(sea && sea.ready())); shore = null; shoreP = null; }
    const s = here(p);
    if (s && s.free) load();
    away = !s && !(c && c.dist < 30);
    setNear(s);
  }

  // ---------- ציוד ----------
  const own = (id) => G.own[id] || 0;
  function give(id, n = 1) {
    const it = items.get(id);
    if (!it || !(n > 0)) return false;
    if (it.licence) return api.grantLicence(id);
    const once = it.kind !== 'bait' || it.reuse;
    G.own[id] = once ? 1 : own(id) + Math.floor(n) * (it.pack || 1);
    if (it.kind === 'rod' && (!G.rod || eng.lvOf(id) > eng.lvOf(G.rod))) equip(id);
    else if (it.kind === 'bait' && !G.bait) G.bait = id;
    ctx.emit('fishing:gear', { id, count: G.own[id] });
    return true;
  }
  function equip(id) {
    const it = items.get(id);
    if (!it || !own(id) || (it.kind !== 'rod' && it.kind !== 'bait')) return false;
    if (it.kind === 'rod') G.rod = id; else G.bait = id;
    ctx.emit('fishing:gear', { id, count: own(id), equipped: true });
    return true;
  }
  // הפיתיונות שיש ומתאימים לחכה ולמים
  const baitsFor = (rod, water) => gear.baits.filter((b) => own(b.id) > 0 && eng.baitFits(rod, b.id, water)).map((b) => b.id);
  // כמה פיתיונות מכל סוג נכנסים לתיק: 20, ועם אפוד דייג 60. מתנות וקנייה מהדייג השכן תמיד נכנסות; נבדק רק בחנות
  const baitMax = () => (own('vest') ? BAIT_MAX * 3 : BAIT_MAX);
  const baitFull = (id) => { const it = items.get(id); return !!it && it.kind === 'bait' && !it.reuse && own(id) + (it.pack || 1) > baitMax(); };
  function useBait(id) {
    const b = eng.bait(id);
    if (!b || b.reuse || !own(id)) return own(id);
    if (--G.own[id] <= 0) delete G.own[id];
    return own(id);
  }
  const gearApi = {
    own, give, equip, baitsFor, use: useBait, full: baitFull,
    rod: () => G.rod, bait: () => G.bait, item: (id) => items.get(id) || null,
    list: () => [...items.values()].filter((i) => !i.licence && own(i.id)).map((i) => ({ id: i.id, name: i.name, kind: i.kind, count: own(i.id), desc: i.desc || '', reuse: !!i.reuse, equipped: i.id === G.rod || i.id === G.bait })),
  };
  // קנייה בחנות (קרס וחכה, חנות דיג החוף, ביתן): שם המוצר → הציוד
  function bought(e) {
    const id = e && e.item && gear.shop[e.item];
    if (!id) return;
    const had = own(id), it = items.get(id);
    if (!give(id)) return;
    if (it.licence) return;
    if (it.kind === 'rod') toast(had ? `${it.name} כבר בציוד שלך` : `${it.name} — בציוד. זאת החכה שתהיה לך ביד`);
    else if (it.kind === 'bait') toast(`${it.name}: ${own(id)} בתיק הדיג`);
    else if (it.desc) toast(`${it.name} — ${it.desc}`);
  }

  // מה שקונים פעם אחת (חכה, נצנץ, רישיון, כלי) וכבר יש — החנות כותבת "בבעלותך" ולא גובה כסף שוב
  function ownedItem(name) {
    const id = gear && gear.shop[name], it = id && items.get(id);
    return !!it && (it.licence ? !!G.lic[id] : (it.kind !== 'bait' || !!it.reuse) && own(id) > 0);
  }

  // מה החנות כותבת ליד המוצר לפני שקונים: null — לא ציוד דיג; block: 'owned' | 'full' — לא גובים; note — מה הוא עושה
  const GROUPS = ['חכות', 'פיתיונות', 'ציוד', 'רישיונות'];
  /** הסחורה של חנות דיג מסודרת לפי סוגים (מסך הקנייה) */
  const shopSort = (list) => { const at = (it) => { const q = shopItem(it[0]); return q ? GROUPS.indexOf(q.group) : GROUPS.length; }; return list.slice().sort((a, b) => at(a) - at(b)); };
  function shopItem(name) {
    const id = gear && gear.shop[name], it = id && items.get(id);
    if (!it) return null;
    const group = it.kind === 'rod' ? 'חכות' : it.kind === 'bait' ? 'פיתיונות' : it.kind === 'licence' || /^FISH/.test(id) ? 'רישיונות' : 'ציוד', count = it.kind === 'bait' ? own(id) || 0 : 0;
    if (ownedItem(name)) return { group, count: 0, block: 'owned', note: 'בבעלותך' };
    if (baitFull(id)) return { group, count, block: 'full', note: own('vest') ? 'התיק מלא' : 'התיק מלא. עם אפוד דייג נכנס יותר' };
    return { group, count, block: null, note: it.kind === 'rod' ? `הטלה עד ${it.throw} מ׳, לדגים כבדים פי ${+(it.power / 2).toFixed(1)}` : `${it.pack > 1 ? it.pack + ' יחידות · ' : ''}${it.desc || ''}` };
  }

  // ---------- תפיסות, שיאים, מכירה ----------
  // c: { id, name, size, len, kg, value, keep } (engine.catchFish / seaCatch) · o: { spot, water, rod, bait }
  let lastLand = null;
  function xpNow() { const X = gear.pay.xp, t = ctx.clock.t, d = lastLand == null ? 25 : t - lastLand; lastLand = t; return Math.round((X.perMin * Math.min(X.max, Math.max(X.min, d))) / 60); }
  function land(c, o = {}) {
    if (!c || !eng.species(c.id)) return null;
    const water = G.water[o.water] === undefined ? 'shore' : o.water, prev = G.rec[c.id], record = !prev || c.len > prev.len;
    const row = { id: c.id, size: int(c.size), len: c.len, kg: c.kg, value: c.value, spot: o.spot || null, water, rod: o.rod || null, bait: o.bait || null, day: ctx.clock.day };
    G.n[c.id] = int(G.n[c.id]) + 1; G.total++; G.water[water]++;
    if (record) G.rec[c.id] = { ...row };
    if (!G.best || c.value > G.best.value) G.best = { ...row };
    const keep = c.keep !== false;
    if (keep) { G.creel.push(row); if (G.creel.length > CREEL_MAX * (own('cooler') ? 2 : 1)) { const min = G.creel.reduce((m, r) => (r.value < m.value ? r : m)); G.creel.splice(G.creel.indexOf(min), 1); toast(`הצידנית מלאה — ${eng.species(min.id).name} (₪${min.value}) חזר למים. כדאי למכור`, 'warn'); } } // מוותרים על הזול ביותר, ואומרים
    else { G.freed++; const k = market.apply([{ id: c.id, value: c.value }], hours(), true)[0]; row.value = c.value = Math.max(1, Math.round(c.value * k)); G.granted += c.value; // גם המכון משלם פחות על עוד ועוד מאותו מין
      call('economy', 'add', c.value, 'fishing:מענק ממכון חקר הים'); }
    if (o.spot) { const p = pos() || {}; rest.take(restKey(spots.get(o.spot) || { id: o.spot, water, x: p.x, z: p.z }), ctx.clock.t); }
    ctx.emit('fishing:landed', { id: c.id, len: c.len, kg: c.kg, size: row.size, value: c.value, keep, spot: row.spot, record, water, xp: xpNow() });
    if (!keep) ctx.emit('fishing:released', { id: c.id, len: c.len, kg: c.kg, grant: c.value });
    checkLicences();
    return { ...row, name: c.name, keep, record, first: G.n[c.id] === 1 };
  }
  function lost(why, extra = {}) { G.lost++; ctx.emit('fishing:lost', { why, ...extra }); }
  // מחיר של דג אחד בדלפק; עם משקל דגים — 5% יותר (המוכר לא מעגל למטה)
  const priceOf = (r, rate) => Math.max(1, Math.floor(r.value * rate * (own('scale') ? items.get('scale').sale : 1) + 1e-6));
  // השוק: מי שמוכר הרבה מאותו מין מקבל פחות על הבאים (market.js). hours — שעות משחק מתחילת המשחק
  const hours = () => (ctx.clock.day - 1) * 24 + ctx.clock.tod;
  const priced = (rate, commit = false) => { const k = market.apply(G.creel, hours(), commit && rate > 0); return G.creel.map((r, i) => priceOf({ value: r.value * k[i] }, rate)); };
  const quote = (rate = 1) => priced(rate).reduce((n, v) => n + v, 0);
  // המין שהשוק מלא בו (ויש כאלה בצידנית): מה לומר לשחקן ליד המחיר, או ''
  function marketNote() {
    const k = market.apply(G.creel, hours()); let lo = 1, id = null; k.forEach((f, i) => { if (f < lo) { lo = f; id = G.creel[i].id; } });
    return id && lo < 0.75 ? `השוק מלא ב${eng.species(id).name}, ומחר המחיר יעלה` : '';
  }
  const weightText = (kg) => (own('scale') ? kgExact(kg) : kgAbout(kg));
  function sell(rate = 1, where = 'fishing') {
    const P = priced(rate, true), fish = G.creel.map((r, i) => ({ ...r, name: eng.species(r.id).name, price: P[i] }));
    const sum = rate > 0 ? fish.reduce((n, r) => n + r.price, 0) : 0; // rate 0 — תרומה (המטבח בשוק)
    if (!fish.length) return { sum: 0, count: 0, fish };
    G.creel = [];
    if (sum > 0) { G.sold += fish.length; G.earned += sum; call('economy', 'add', sum, 'fishing:מכירת דגים'); ctx.emit('fishing:sold', { sum, count: fish.length, where }); }
    return { sum, count: fish.length, fish };
  }

  // הזמנה: דג אחד מהמין הזה (היקר ביותר) יוצא מהצידנית ומשולם פי mult · מחזיר את הדג עם paid, או null
  function take(id, where = 'order', mult = 2) {
    let i = -1;
    for (let k = 0; k < G.creel.length; k++) if (G.creel[k].id === id && (i < 0 || G.creel[k].value > G.creel[i].value)) i = k;
    if (i < 0) return null;
    const [r] = G.creel.splice(i, 1), paid = Math.round(priceOf(r, 1) * mult);
    G.sold += 1; G.earned += paid; call('economy', 'add', paid, 'fishing:הזמנה'); ctx.emit('fishing:sold', { sum: paid, count: 1, where });
    return { ...r, paid };
  }

  // ---------- רישיונות ----------
  function licence(id) {
    if (G.lic[id]) return 'owned';
    const L = gear.licences.find((l) => l.id === id);
    if (!L) return 'none';
    return !L.need || licenceLeft(id).sum <= 0 ? 'can' : 'none';
  }
  // מה חסר לרישיון: {pond, shore, sum}. מה שכבר נתפס נספר. easeLicence(id, n) (סיפור): לכל היותר עוד n תפיסות מעכשיו, מכל מקום — ואז sum קטן מ-pond+shore
  function licenceLeft(id) {
    const L = gear.licences.find((l) => l.id === id) || {}, o = { sum: 0 }; for (const [k, n] of Object.entries(L.need || {})) { o[k] = Math.max(0, n - (G.water[k] || 0)); o.sum += o[k]; }
    if (G.ease && G.ease.id === id) o.sum = Math.min(o.sum, Math.max(0, G.ease.at - G.total)); return o;
  }
  const easeLicence = (id, n) => { if (!G.lic[id] && !(G.ease && G.ease.id === id)) G.ease = { id, at: G.total + n }; };
  const told = new Set();
  function checkLicences() {
    if (told.has('FISH-OFF') || licence('FISH-OFF') !== 'can') return;
    told.add('FISH-OFF');
    toast('תפסת מספיק — אפשר לקנות רישיון דיג עמוק');
  }
  function grantLicence(id) {
    const L = gear.licences.find((l) => l.id === id);
    if (!L) return false;
    if (G.lic[id]) return true;
    G.lic[id] = 1;
    ctx.emit('fishing:licence', { id });
    toast(`${L.name} — בבעלותך!`);
    return true;
  }
  // בלי רישיון: GIFT.trial תפיסות ניסיון, ואז צריך FISH-A
  const trialLeft = () => (G.lic['FISH-A'] ? Infinity : Math.max(0, gear.gift.trial - G.total));

  // ---------- התחלה וסיום ----------
  function firstGift() {
    if (G.gift) return false;
    G.gift = true;
    give(gear.gift.rod); G.own[gear.gift.bait] = own(gear.gift.bait) + gear.gift.count; G.bait = G.bait || gear.gift.bait;
    return true;
  }
  function askLicence(spot) {
    const price = gear.licences[0].price;
    ask('fishing:licence-ask', `נגמרו תפיסות הניסיון. רישיון דיג בסיסי עולה ₪${price}`, [
      ['לקנות עכשיו ולהמשיך לדוג', () => { if (call('economy', 'spend', price, 'fishing:רישיון דיג')) { grantLicence('FISH-A'); api.start(spot); } else toast(`אין מספיק כסף — הרישיון עולה ₪${price}`, 'warn'); }],
      ['לא עכשיו', () => {}],
    ]);
  }
  let asking = null;
  function ask(id, q, opts) { asking = { id, opts }; call('ui', 'choice', id, q, opts.map((o, i) => ({ id: i, label: o[0] }))); }

  const api = {
    // עמדות
    spots: () => [...spots.values()].map((s) => ({ ...s })), freeAt: freeSpot, addSpot, removeSpot: (id) => spots.delete(id),
    nearest(x, z) { const c = closest(x, z); return c ? { ...c.spot, dist: c.dist } : null; },
    // start(id, {sure, assist}) — לסיפור: sure — הדג הראשון עכשיו בטוח (בינוני, נשמר, החוט לא נקרע) גם למי שכבר דג; assist: 3 — אחרי
    // כל כך הרבה כישלונות ברצף התפיסה הבאה אוטומטית. התפיסה מגיעה ב-fishing:landed {id, …}, ‏fishing:lost {why, fails}
    start(id, opts = {}) {
      if (busy || !eng) return false;
      const p = pos(), s = (id && id !== 'free' && spots.get(id)) || (p && here(p));
      if (!s || call('player', 'mode') !== 'foot') return false;
      if (trialLeft() <= 0 && !opts.sure) { askLicence(s.id); return false; }
      const gift = firstGift();
      if (!G.rod) give(gear.gift.rod);
      busy = 'load';
      load().then((m) => { if (busy !== 'load') return; busy = null; if (m) m.start(s, { ...opts, gift }); });
      return true;
    },
    stop() { if (shore && shore.active()) { shore.stop(); return true; } busy = null; return false; },
    state: () => (shore && shore.active() ? shore.state() : { phase: 'idle', spot: null, rod: G.rod, bait: G.bait }),
    busy: () => !!busy,
    // sea/* תופס את הדיג בזמן שהשחקן דג מהסירה (שלא תיפתח הטלה מהיבשה) — hold(null) משחרר, ורק את מה שהסירה תפסה: דיג מהמזח
    // שבאמצע ('shore', 'load') נשאר תפוס, אחרת "F לדוג כאן" מופיע מתחת ללוח הדיג
    hold(who) { if (who) { if (busy && busy !== who) return false; busy = who; } else if (busy !== 'shore' && busy !== 'load') busy = null; return true; },
    // ציוד
    gear: gearApi, gearData: () => gear, ownedItem, shopItem, shopSort,
    // צידנית, יומן, מכירה
    creel: () => G.creel.map((r) => ({ ...r, name: eng.species(r.id).name })),
    // לאקווריום שבבית (home/mine/aqua.js): דג אחד יוצא מהצידנית לפי המקום בה, בלי תשלום, או חוזר אליה
    pick: (i) => { const r = G.creel.splice(i, 1)[0]; return r ? { ...r, name: eng.species(r.id).name } : null; },
    keep: (r) => { if (!r || !eng.species(r.id) || G.creel.length >= CREEL_MAX * (own('cooler') ? 2 : 1)) return false; const { name, ...q } = r; void name; G.creel.push(q); return true; }, sell, quote, take, marketNote, price: (v) => payOf(gear.pay, v),
    // slow(spot) — פי כמה ההמתנה ארוכה כי דגו כאן הרבה (1 — רגיל); seaWait — קצב הנשיכות בים
    slow: (s) => (rest && s ? rest.slow(restKey(s), ctx.clock.t) : 1), seaWait: () => gear.pay.seaWait,
    log: () => ({ species: Object.fromEntries(Object.entries(G.n).map(([id, n]) => [id, { n, best: G.rec[id] ? { ...G.rec[id] } : null }])), total: G.total, lost: G.lost, released: G.freed, sold: G.sold, earned: G.earned, granted: G.granted, water: { ...G.water }, best: G.best ? { ...G.best } : null }),
    land, lost,
    // רישיונות
    licence, licenceLeft, easeLicence, grantLicence, licences: () => gear.licences.map((l) => ({ ...l, state: licence(l.id) })), trialLeft,
    // מנוע, מאבק ומסך משותפים (גם לסירה)
    engine: () => eng, kgText, weightText, lostText: (why) => LOST_TEXT[why] || LOST_TEXT.hook,
    // begin({ species, len, kg, rod, line?, from: {dist, cap?, wave?, storm?} }) → המאבק של fight.js (step בכל צעד)
    fight: {
      begin(o) {
        const q = eng.species(o.species) || {}, r = eng.rod(o.rod) || {}, F = o.from || {}, strong = /^FS-SE/.test(o.species) && own('line-salt') ? 1.4 : own('line-strong') ? 1.25 : 1;
        return createFight({ kg: o.kg, pow: q.sea ? q.sea.pow : 1, line: (o.line || r.line || r.power || 2) * strong, reelSpeed: r.reelSpeed, dist: F.dist, cap: F.cap || r.cap || (r.throw ? r.throw * 2 + 14 : 60), wave: F.wave, storm: F.storm, easy: o.easy, shore: !!r.power, reef: o.species === 'FS-SE-05' && !!F.reef, rnd: ctx.rng('fight').next });
      },
    },
    sea: () => (sea ? sea.get() : null), loadSea: () => (sea ? sea.load() : null),
    // ספינת הרשת (r9-trawler): trawl() — אחרי הטעינה; trawlTrips — כמה הפלגות (גם לפני)
    onTrawl: () => { const t = trawl && trawl.get(); return !!(t && t.aboard()); }, trawl: () => (trawl ? trawl.get() : null), loadTrawl: () => (trawl ? trawl.load() : null), trawlTrips: () => (trawl ? trawl.trips() : 0),
    load, places: () => places, hud: () => (shore ? shore.hud : null), scene: () => (shore ? shore.scene : null),
    // שורת המקשים הקבועה (ui/help) — null כשלא דגים
    keys: () => (busy === 'trawl' ? trawl.get().keys() : shore && busy ? shore.hud.keys() : null),
  };

  return {
    id: 'fishing',
    needs: ['world', 'player', 'economy', 'ui'],
    async init(c) {
      ctx = c;
      const [sp, ge, st] = await Promise.all(['species', 'gear', 'spots'].map((n) => ctx.data.json(`fishing/${n}.json`)));
      if (!sp || !ge || !st) throw new Error('חסרים נתוני דיג (data/fishing)');
      gear = ge; market = createMarket(ge.pay); rest = createRest(ge.pay.rest); eng = createFishEngine({ species: sp, gear: ge });
      for (const [k, L] of [['rod', ge.rods], ['searod', ge.seaRods], ['bait', ge.baits], ['weight', ge.weights], ['tool', ge.tools]]) for (const i of L) items.set(i.id, { ...i, kind: k });
      for (const l of ge.licences) items.set(l.id, { ...l, kind: 'licence', licence: true });
      for (const s of st.spots) addSpot(s);
      // הבריכה, מזח הדיג בטיילת והעמדות שלהם (places/ — מכונה 86)
      const { placesOf } = await import('./places/index.js');
      places = placesOf(ctx.api('world').data());
      for (const s of places.spots) if (!s.known) addSpot({ ...s, isWater: s.water === 'pond' ? (x, z) => places.waterY(x, z) != null : undefined });
      ctx.on('mall:bought', bought); ctx.on('inside:bought', bought); ctx.on('fishing:bought', bought);
      sea = createSeaGate(ctx, api); trawl = createTrawlGate(ctx, api);
      ctx.emit('fishing:ready', {});
      try { life = (await import('./life/index.js')).createLife(ctx); if (await life.init()) Object.assign(api, life.api); else life = null; }
      catch (e) { life = null; ctx.warn('הדיג — מסביב: ' + (e && e.message)); }
      ctx.on('ui:choice', (e) => { if (!asking || !e || e.id !== asking.id) return; const a = asking; asking = null; const o = a.opts[e.choice]; if (o) o[1](); });
    },
    update(dt) {
      if (sea) sea.update(dt); if (trawl) trawl.update(dt);
      if (life) life.update(dt);
      if (shore && shore.active()) { shore.update(dt); return; }
      if (busy) return;
      tick++;
      farT += dt;
      if (farT < (away ? 1 : 0.2)) return;
      farT = 0;
      scan();
    },
    frame(alpha, real) { if (sea) sea.frame(alpha, real); if (trawl) trawl.frame(alpha, real); if (life) life.frame(); if (shore && shore.active()) shore.frame(alpha, real); },
    save: () => ({ v: 1, own: { ...G.own }, rod: G.rod, bait: G.bait, creel: G.creel.map((r) => ({ ...r })), rec: { ...G.rec }, n: { ...G.n }, water: { ...G.water }, total: G.total, lost: G.lost, freed: G.freed, sold: G.sold, earned: G.earned, granted: G.granted, best: G.best, lic: { ...G.lic }, gift: G.gift, ease: G.ease ? { ...G.ease } : null, market: market.save(), sea: sea ? sea.save() : null, trawl: trawl ? trawl.save() : null, life: life ? life.save() : undefined }),
    load(s) {
      if (shore && shore.active()) shore.stop(true);
      busy = null; asking = null; told.clear();
      const N = fresh();
      market.load(isObj(s) ? s.market : null); rest.clear(); lastLand = null;
      if (isObj(s)) {
        if (isObj(s.own)) for (const [k, v] of Object.entries(s.own)) if (items.has(k) && int(v)) N.own[k] = int(v);
        N.rod = N.own[s.rod] && eng.rod(s.rod) ? s.rod : null; N.bait = N.own[s.bait] && eng.bait(s.bait) ? s.bait : null;
        const row = (r) => isObj(r) && eng.species(r.id) && Number.isFinite(r.len) && Number.isFinite(r.value);
        if (Array.isArray(s.creel)) N.creel = s.creel.filter(row).slice(-CREEL_MAX * 2).map((r) => ({ ...r }));
        if (isObj(s.rec)) for (const [k, r] of Object.entries(s.rec)) if (row(r)) N.rec[k] = { ...r };
        if (isObj(s.n)) for (const [k, v] of Object.entries(s.n)) if (eng.species(k)) N.n[k] = int(v);
        if (isObj(s.water)) for (const k of Object.keys(N.water)) N.water[k] = int(s.water[k]);
        for (const k of ['total', 'lost', 'freed', 'sold', 'earned', 'granted']) N[k] = int(s[k]);
        N.best = row(s.best) ? { ...s.best } : null;
        if (isObj(s.lic)) for (const l of gear.licences) if (s.lic[l.id]) N.lic[l.id] = 1;
        N.gift = !!s.gift; N.ease = isObj(s.ease) && gear.licences.some((l) => l.id === s.ease.id) ? { id: s.ease.id, at: int(s.ease.at) } : null;
      }
      G = N;
      if (life) life.load(s && s.life);
      if (sea) sea.load_(isObj(s) ? s.sea : null); if (trawl) trawl.load_(isObj(s) ? s.trawl : null);
    },
    snapshot: () => ({ phase: api.state().phase, near: near ? near.id : null, rod: G.rod, bait: G.bait, own: { ...G.own }, creel: G.creel.length, total: G.total, sea: sea ? sea.snapshot() : null, loaded: !!shore, ...(shore && shore.active() ? { live: shore.snapshot() } : {}) }),
    dispose() { if (life) life.dispose(); life = null; if (sea) sea.dispose(); sea = null; if (trawl) trawl.dispose(); trawl = null; if (shore) shore.dispose(); shore = null; call('ui', 'removePlace', 'fishing'); },
    api,
  };
}
