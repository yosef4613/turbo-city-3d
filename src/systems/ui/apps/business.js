// אפליקציה: "נכסים" (business) — 45 הנכסים ו-4 החברות של העיר, לפי קבוצות: שלי, עסקים, דירות, משרדים, חברות.
// הרשימה: סיכום (כמה נכסים, הכנסה לשעה, כמה מחכה בקופות + "אסוף הכול מרחוק"), לשוניות, וכרטיס לכל נכס עם הלוגו שלו.
// מסך הנכס ('bizinfo' — view נפרד, כדי ש"חזרה" תחזיר לרשימה): קנייה, אסוף / מכור (אישור כפול) / נווט, שדרוג, ועובד.
// קונים מכאן, מכל מקום בעיר (בקשת הבעלים, 30.12); ואפשר גם בעסק עצמו ובכל סניף שלו (city/inside, city/mall).
// עסק עם כמה סניפים: במסך שלו שתי בחירות — הסניף הקרוב, או כל הרשת — ורשימת הסניפים במסך 'bizbranches' (לפי המרחק: קנייה, ניווט ומכירה).
// ה-DOM נבנה רק באירוע (business:* / money:changed / clock:hour → refresh), לא בכל פריים.
import './apps.css';
import { setMoving, loadLogos, logoEl } from './brands.js';
import { nearestRoad } from '../mapdata.js';
import { SHOP_GROUPS, groupOf } from '../../city/shop_groups.js';

const FEE = 0.1; // העמלה על איסוף מרחוק (econ.json: businesses.remoteFee)
const NEAR_R = 45; // ליד העסק — בלי עמלה (econ.json: businesses.collectRadius)

export default function create(K) {
  const { U, tok, h, num, fmtMoney, iconEl, sec, empty, btn, pic } = K;
  let armed = null; // מפתח של קנייה יקרה או מכירה שמחכה לאישור (עד שיוצאים ממסך העסק)
  let keepScroll = 0; // המקום ברשימה כשחוזרים מפרטי עסק

  const list = () => U.api('economy', 'businesses') || [];
  const money = () => U.api('economy', 'money') || 0;
  const onView = () => { const v = K.view(); return K.isOpen() && v && (v.app === 'business' || v.app === 'bizinfo' || v.app === 'bizbranches'); };
  const many = (b) => b.total > 1;
  const brandVars = (b) => { const c = b.colors || {}; return { '--bd': c.deep || tok['tc-bg'], '--ba': c.accent || tok['tc-gold'], '--bl': c.light || tok['tc-ink'] }; };
  const logo = (b, w, hh, cls) => logoEl(b.brand || b.id, w, hh, b.colors, b.name, cls, ':' + b.id);
  setMoving(() => U.api('player', 'mode') !== 'foot' && Math.abs((U.api('player', 'position') || {}).speed || 0) > 0.6);
  const ensureLogos = () => loadLogos(() => { if (onView()) K.rerender(); });
  // "דירת גג — שדרת המערב 12": השם לחוד והכתובת לחוד
  const short = (b) => b.name.split(' — ')[0];
  const addr = (b) => b.name.split(' — ')[1] || '';
  const mny = (n) => num(fmtMoney(n));
  // כפתור עם תווית מעורבת (טקסט + סכום ב-LTR)
  const abtn = (parts, on, cls, icon) => { const b = btn('', on, cls, icon); b.querySelector('span').replaceChildren(...parts); return b; };
  const TABS = [['own', 'שלי'], ['biz', 'עסקים'], ['apt', 'דירות'], ['office', 'משרדים'], ['company', 'חברות'], ['home', 'בתים']]; // בתים — לגור בהם (shared/homes.js): לא נספרים בנכסים
  let tab = null; // הלשונית הפתוחה (נשמרת עד סגירת הדף)
  let kind = 'all'; // סוג העסקים שמוצג בלשונית "עסקים" (city/shop_groups.js)
  let lastView = null; // איזה מסך שלי צויר אחרון (לשחזור המקום ברשימה רק בחזרה מפרטי עסק)

  // ליד העסק? (אז האיסוף מלא, בלי עמלה)
  function isNear(b) {
    const p = U.playerPose && U.playerPose(), near = (q) => q.x != null && Math.hypot(p.x - q.x, p.z - q.z) <= NEAR_R;
    return !!p && (many(b) && b.owned ? branches(b).some((q) => q.mine && near(q)) : near(b));
  }
  const net = (b) => (isNear(b) ? Math.floor(b.till) : Math.floor(Math.floor(b.till) * (1 - FEE)));

  function disarm() { armed = null; }
  /** אישור כפול: הלחיצה הראשונה מבקשת אישור (עד שיוצאים מהמסך), והשנייה מבצעת */
  function twice(key, text, run) {
    if (armed === key) { disarm(); run(); return; }
    armed = key;
    U.toast(text, { kind: 'warn', icon: 'shop' });
    K.rerender();
  }

  // ---------- הסניפים ----------
  const places = new Map(); // סניף → {street, area}: לא משתנה, מחושב פעם אחת
  function placeOf(q) {
    let r = places.get(q.bid);
    if (!r) {
      const road = !q.mall && U.map ? nearestRoad(U.map, q.x, q.z, 120) : null, d = U.district && U.district(q.x, q.z), area = (d && d.name) || '';
      places.set(q.bid, r = q.mall ? { street: 'בתוך קניון טורבו', area } : { street: (road && road.edge && road.edge.name) || area || 'סניף', area });
    }
    return r;
  }
  /** הסניפים של העסק, מהקרוב אל הרחוק: {bid, x, z, mine, d} */
  function branches(b) {
    const p = U.playerPose && U.playerPose();
    return (U.api('economy', 'branches', b.id) || []).map((q) => ({ ...q, d: p ? Math.hypot(q.x - p.x, q.z - p.z) : 0 })).sort((x, y) => x.d - y.d);
  }
  const far = (d) => (d < 950 ? Math.max(10, Math.round(d / 10) * 10) + ' מ׳' : (Math.round(d / 100) / 10).toFixed(1) + ' ק״מ');
  const where = (q) => { const r = placeOf(q); return [r.area !== r.street ? r.area : '', 'במרחק ' + far(q.d)].filter(Boolean).join(' · '); };
  function buyBranch(b, what, D) {
    const go = () => {
      const r = U.api('economy', 'buy', b.id, what) || {};
      if (r.ok) U.toast(D.full ? 'כל הרשת של ' + b.name + ' שלך!' : D.n > 1 ? D.n + ' סניפים של ' + b.name + ' שלך!' : 'קנית סניף של ' + b.name + '! הקופה תתמלא כל שעה במשחק', { kind: 'ok', icon: 'shop' });
      else U.toast(r.reason || 'אי אפשר לקנות עכשיו', { kind: 'warn', icon: 'lock' });
      K.refresh();
    };
    if (D.reason) { U.toast(D.reason + (D.reason === 'אין מספיק כסף' ? ' — חסרים ' + fmtMoney(D.price - money()) : ''), { kind: 'warn', icon: 'lock' }); return; }
    if (D.confirm) twice('buy:' + b.id + ':' + what, 'לחץ שוב כדי לאשר: ' + (D.n > 1 ? D.n + ' סניפים' : 'סניף אחד') + ' ב-' + fmtMoney(D.price) + '. יישארו לך ' + fmtMoney(money() - D.price), go); else go();
  }
  const openBranches = (b) => { disarm(); K.openApp('bizbranches', { id: b.id, title: 'הסניפים של ' + b.name }); };
  /** שתי הבחירות: הסניף הקרוב, וכל הרשת (או מה שנשאר ממנה) */
  function choices(b) {
    const near = branches(b).find((q) => !q.mine);
    if (!near) return [];
    const offer = (what, icon, title, sub, D) => {
      const on = armed === 'buy:' + b.id + ':' + what, lock = !!D.reason && D.reason !== 'אין מספיק כסף'; // נעול: מתי נפתח, בשורה משלו (ליד המחיר המשפט דחס את השם לטור של אות)
      return h('button', { class: 'bz-offer tc-interactive' + (what === 'all' ? '' : ' bz-buy') + (D.reason ? ' off' : '') + (on ? ' armed' : ''), data: { nav: '1', id: 'buy_' + (what === 'all' ? 'all' : 'one'), offer: what === 'all' ? 'all' : 'one' }, on: { click: () => buyBranch(b, what, D) } },
        iconEl(icon, 30, D.reason ? tok['tc-mut'] : tok['tc-gold']),
        h('span', { class: 'bz-tx' }, h('b', { text: title }), h('small', { text: sub }), lock ? h('small', { class: 'bz-why' }, iconEl('lock', 13, tok['tc-warn']), D.reason) : h('small', { class: 'bz-gain' }, 'עוד ', mny(D.add), ' לשעה · חוזר תוך ', num(D.back), ' דקות אמיתיות')),
        h('span', { class: 'bz-offer-p' }, D.price < D.sum ? h('s', {}, mny(D.sum)) : null, h('b', {}, mny(D.price)), h('small', { text: on ? 'בטוח? יישארו ' + fmtMoney(money() - D.price) : !D.reason ? 'לקנות' : lock ? 'עוד לא נפתח' : 'חסר כסף' })));
    };
    const one = U.api('economy', 'branchDeal', b.id, near.bid), all = U.api('economy', 'branchDeal', b.id, 'all');
    return [h('div', { class: 'bz-offers' }, offer(near.bid, 'pin', 'הסניף הקרוב', placeOf(near).street + ' · ' + far(near.d), one),
      all.n > 1 ? offer('all', 'shop', b.have ? 'כל מה שנשאר — ' + all.n + ' סניפים' : 'כל הרשת — ' + all.n + ' סניפים', '10% הנחה על הכול ביחד', all) : null)];
  }
  const share = (b) => h('div', { class: 'ph-card bz-share' }, h('div', { class: 'bz-box-h' }, h('b', {}, b.full ? 'בעל הרשת — כל ' + b.total + ' הסניפים שלך' : ['יש לך ', num(b.have), ' מתוך ', num(b.total), ' סניפים']), b.extra ? h('small', { text: 'ועוד הכנסה של ' + b.extra + ' סניפים ותיקים' }) : b.full ? h('small', { text: 'קופה אחת לכולם' }) : null),
    h('div', { class: 'meter' }, h('i', { style: { width: Math.round((b.have / b.total) * 100) + '%' } })));
  let show = 'sale'; // הלשונית ברשימת הסניפים: 'sale' / 'own'
  function branchView(v) {
    lastView = 'bizbranches';
    const b = list().find((x) => x.id === v.id);
    if (!b) return [empty('shop', 'העסק לא נמצא')];
    const L = branches(b), own = L.filter((q) => q.mine), sale = L.filter((q) => !q.mine);
    if (!sale.length) show = 'own'; else if (!own.length) show = 'sale';
    const tabs = h('div', { class: 'bz-tabs two' }, ...[['sale', 'למכירה', sale.length], ['own', 'שלי', own.length]].map(([id, name, n]) => h('button', { class: 'bz-tab tc-interactive' + (show === id ? ' on' : ''), data: { nav: '1', id: 'br_' + id, tab: id }, on: { click: () => { show = id; disarm(); K.rerender(); } } }, h('span', { text: name }), h('small', {}, num(n)))));
    const rows = (show === 'own' ? own : sale).map((q) => {
      const P = placeOf(q), D = q.mine ? null : U.api('economy', 'branchDeal', b.id, q.bid), sellFor = q.mine ? U.api('economy', 'sellPrice', b.id, q.bid) : 0, key = q.mine ? 'sell:' + b.id + ':' + q.bid : 'buy:' + b.id + ':' + q.bid, on = armed === key;
      const act = q.mine
        ? abtn(on ? ['בטוח? שוב'] : ['מכור ב-', mny(sellFor)], () => twice(key, 'לחץ שוב כדי למכור את הסניף ב-' + fmtMoney(sellFor), () => { if (U.api('economy', 'sellBusiness', b.id, q.bid)) U.toast('הסניף נמכר ב-' + fmtMoney(sellFor), { kind: 'ok', icon: 'coin' }); K.refresh(); }), 'danger' + (on ? ' armed' : ''), 'close')
        : abtn(on ? ['בטוח? שוב'] : ['קנה ב-', mny(D.price)], () => buyBranch(b, q.bid, D), 'primary' + (D.reason ? ' dis' : ''), D.reason ? 'lock' : 'shop');
      act.dataset.id = 'act_' + q.bid;
      const go = btn('נווט', () => { U.setGps({ x: q.x, z: q.z }, { user: true, label: b.name + ' — ' + P.street }); U.toast('ה-GPS מכוון אל ' + P.street, { kind: 'info', icon: 'nav' }); }, '', 'nav');
      return h('div', { class: 'ph-card bz-br', data: { bid: String(q.bid) } }, h('span', { class: 'bz-tx' }, h('b', { text: P.street }), h('small', { text: (q.main ? 'הסניף הראשי · ' : '') + where(q) })), h('span', { class: 'bz-br-a' }, act, go));
    });
    return [share(b), tabs, ...rows];
  }

  // ---------- הפעולות ----------
  const bought = (b) => (b.group === 'biz' ? 'קנית את ' + b.name + '!' : b.name + ' — בבעלותך!');
  function buy(b) {
    if (!U.sureBuy('biz:' + b.id, b.price)) return;
    const r = U.api('economy', 'buy', b.id) || {};
    if (r.ok) { U.toast(bought(b) + ' הקופה תתמלא כל שעה במשחק', { kind: 'ok', icon: 'shop' }); K.refresh(); }
    else { U.toast(r.reason || 'אי אפשר לקנות עכשיו', { kind: 'warn', icon: 'lock' }); K.rerender(); }
  }
  function upgrade(b) {
    const u = U.api('economy', 'nextUpgrade', b.id);
    if (u && U.api('economy', 'upgradeBusiness', b.id)) { U.toast(b.name + ' ברמה ' + u.level + ': +' + fmtMoney(u.add) + ' לשעה', { kind: 'ok', icon: 'upgrades' }); K.refresh(); }
    else U.toast((u && u.reason) || 'אי אפשר לשדרג עכשיו', { kind: 'warn', icon: 'lock' });
  }
  function hire(b, c) {
    if (U.api('economy', 'hire', b.id, c.id)) { U.toast(c.name + ' מתחיל לעבוד ב' + b.name, { kind: 'ok', icon: 'person' }); K.refresh(); }
    else U.toast('אין מספיק כסף — דמי הגיוס ' + fmtMoney(c.fee), { kind: 'warn', icon: 'coin' });
  }
  function collect(b) {
    const got = U.api('economy', 'collect', b.id, { remote: true }) || 0;
    if (got > 0) U.toast('אספת ' + fmtMoney(got) + ' מ' + b.name + (isNear(b) ? '' : ' (אחרי עמלה)'), { kind: 'ok', icon: 'coin' });
    else U.toast('הקופה של ' + b.name + ' ריקה', { kind: 'info', icon: 'coin' });
    K.refresh();
  }
  function collectAll() {
    const got = U.api('economy', 'collect', null, { remote: true }) || 0;
    if (got > 0) U.toast('אספת מכל הקופות: ' + fmtMoney(got) + ' (אחרי עמלה)', { kind: 'ok', icon: 'coin' });
    else U.toast('הקופות ריקות', { kind: 'info', icon: 'coin' });
    K.refresh();
  }
  // מכירה באישור כפול: של כל מה ששלך בעסק (סניף אחד מוכרים ברשימת הסניפים)
  const sell = (b) => twice('sell:' + b.id, 'לחץ שוב על "מכור" כדי לאשר — תקבל ' + fmtMoney(b.sell), () => {
    if (U.api('economy', 'sellBusiness', b.id)) { U.toast('מכרת את ' + b.name + ' ב-' + fmtMoney(b.sell), { kind: 'ok', icon: 'coin' }); K.refresh(); }
    else { U.toast('המכירה לא הצליחה', { kind: 'warn' }); K.rerender(); }
  });
  function navTo(b) {
    let t = b.x != null ? { x: b.x, z: b.z } : null;
    if (!t) { const p = U.poi(b.poi); if (p) t = { x: p.x, z: p.z }; }
    if (!t) { U.toast('המיקום של ' + b.name + ' לא ידוע', { kind: 'warn' }); return; }
    U.setGps(t, { user: true, label: b.name });
    U.toast('ה-GPS מכוון אל ' + b.name, { kind: 'info', icon: 'nav' });
  }
  function openInfo(b) {
    keepScroll = K.body.scrollTop;
    disarm();
    K.openApp('bizinfo', { id: b.id, title: b.name });
  }

  // ---------- רכיבים ----------
  function till(b, big) {
    const f = b.cap ? Math.min(1, b.till / b.cap) : 0;
    const full = f >= 0.999;
    return h('div', { class: 'bz-till' + (big ? ' big' : '') },
      h('div', { class: 'meter' + (full ? ' warn' : '') }, h('i', { style: { width: Math.round(f * 100) + '%' } })),
      h('div', { class: 'bz-till-t' }, h('span', { text: full ? 'הקופה מלאה' : 'בקופה' }), h('span', { class: 'v' }, mny(b.till), h('small', {}, ' / ', mny(b.cap)))));
  }

  function card(b) {
    const side = b.owned ? h('span', { class: 'pill ok' }, ...(many(b) ? [num(b.have), ' מתוך ', num(b.total)] : ['שלך']))
      : b.available ? h('span', { class: 'pill gold' }, mny(b.price))
        : h('span', { class: 'pill' }, iconEl('lock', 12, tok['tc-mut']), b.locked && b.reason.startsWith('נפתח') ? 'פרק ' + b.chapter : mny(b.price));
    const head = h('div', { class: 'bz-row' },
      h('div', { class: 'bz-lg' }, logo(b, 66, 44)),
      h('div', { class: 'bz-tx' }, h('b', { text: short(b) }), h('small', { text: [addr(b) || b.type, b.owned && b.level > 1 ? 'רמה ' + b.level : many(b) && !b.owned ? b.total + ' סניפים' : b.group === 'biz' ? b.kind : ''].filter(Boolean).join(' · ') })),
      side);
    const foot = b.owned
      ? [till(b), h('div', { class: 'bz-meta' }, h('span', {}, num('+' + fmtMoney(b.income)), ' לשעה'), h('span', {}, 'הרווחת ', mny(b.earned)))]
      : [h('div', { class: 'bz-meta' }, h('span', {}, 'הכנסה ', mny(b.income), many(b) ? ' לשעה מסניף' : ' לשעה'), h('span', {}, 'מחזיר את עצמו ב-', num(Math.ceil(b.price / Math.max(1, b.income))), ' דקות אמיתיות'))];
    return h('button', { class: 'bz-card tc-interactive' + (b.owned ? ' own' : '') + (!b.owned && !b.available ? ' locked' : ''), data: { nav: '1', id: 'b_' + b.id, biz: b.id }, vars: brandVars(b), on: { click: () => openInfo(b) } }, head, ...foot);
  }

  function summary(all) {
    const { list: own, rate: inc, waiting, extra = [] } = U.api('economy', 'holdings') || { list: [], rate: 0, waiting: 0 }; // אותו מקור כמו כרטיס הכסף
    const netAll = own.reduce((a, b) => a + net(b), 0);
    const stat = (label, val, cls) => h('div', { class: 'bz-stat' + (cls ? ' ' + cls : '') }, h('small', { text: label }), h('b', {}, val));
    const all10 = h('bdi', { dir: 'ltr', class: 'num', text: own.length + extra.length + '/' + (all.length + extra.length) });
    const b2 = btn(waiting > 0 ? 'אסוף הכול מרחוק' : 'הקופות ריקות', () => collectAll(), 'primary bz-collect-all' + (waiting > 0 ? '' : ' dis'), 'coin');
    if (waiting <= 0) b2.disabled = true;
    const st = U.api('economy', 'standing'), nx = st && st.next;
    const rank = st && (st.title || nx) ? h('div', { class: 'bz-rank' },
      h('div', { class: 'bz-rank-t' }, h('b', { text: st.title || 'הנכס הראשון' }), nx ? h('small', {}, 'עוד ', num(nx.n - st.owned), ' ל״' + nx.title + '״ · ', mny(nx.bonus)) : h('small', { text: 'הכול שלך' })),
      h('div', { class: 'meter' }, h('i', { style: { width: Math.round(nx ? Math.max(0, Math.min(1, (st.owned - st.from) / (nx.n - st.from))) * 100 : 100) + '%' } }))) : null;
    return h('div', { class: 'bz-sum' },
      rank, h('div', { class: 'bz-stats' }, stat('נכסים', all10), stat('הכנסה לשעה', mny(inc), 'ok'), stat('בקופות', mny(waiting), 'gold')),
      ...extra.map((x) => h('small', { class: 'bz-sum-hint' }, x.name + ': בקופה ', mny(x.till), '. אוספים אותה בפארק')),
      own.length ? h('div', { class: 'bz-sum-act' }, b2, h('small', {}, waiting > 0 ? [h('b', {}, 'תקבל ', mny(netAll)), h('br'), 'אחרי עמלה של 10%'] : 'הקופות מתמלאות כל שעה שאתה ער (בשינה העסקים סגורים)')) :
        h('small', { class: 'bz-sum-hint', text: 'קנה נכס, והקופה שלו תתמלא כל שעה במשחק. קונים מכאן, או בכל סניף של העסק: סניף אחד, או את כל הרשת. אוספים בביקור, או מכאן בעמלה של 10%.' }));
  }

  // ---------- בתים לגור בהם (r9-homes) ----------
  const homes = () => U.api('economy', 'businesses', 'home') || [], city = () => U.api('city', 'homes') || null;
  function homeCard(b) {
    const X = city(), main = !!(X && X.main() === b.id), key = (b.owned ? 'sell:' : 'buy:') + b.id, on = armed === key;
    const go = () => {
      if (b.owned) { twice(key, 'לחץ שוב כדי למכור את ' + b.name + ' ב-' + fmtMoney(b.sell), () => { const n = X ? X.sell(b.id) : 0; if (n) U.toast('מכרת את ' + b.name + ' ב-' + fmtMoney(n), { kind: 'ok', icon: 'coin' }); K.refresh(); }); return; }
      if (b.reason) { U.toast(b.reason + (b.reason === 'אין מספיק כסף' ? ' — חסרים ' + fmtMoney(b.price - money()) : ''), { kind: 'warn', icon: 'lock' }); return; }
      twice(key, 'לחץ שוב כדי לקנות את ' + b.name + ' ב-' + fmtMoney(b.price) + '. יישארו לך ' + fmtMoney(money() - b.price), () => { const r = X ? X.buy(b.id) : {}; U.toast(r.ok ? 'מזל טוב! ' + b.name + ' שלך' : r.reason || 'אי אפשר לקנות עכשיו', { kind: r.ok ? 'ok' : 'warn', icon: 'home' }); K.refresh(); });
    };
    const acts = h('div', { class: 'bz-acts' }, abtn(on ? ['בטוח? שוב'] : b.owned ? ['מכור ב-', mny(b.sell)] : ['קנה ב-', mny(b.price)], go, (b.owned ? '' : 'primary') + (b.reason ? ' dis' : ''), b.owned ? 'coin' : b.reason ? 'lock' : 'home'), btn('נווט', () => navTo(b), '', 'nav'));
    if (b.owned) acts.append(btn(main ? 'הבית הראשי' : 'לקבוע כראשי', () => { X.setMain(main ? null : b.id); U.toast(main ? 'הבית המקורי הוא שוב הראשי' : 'אחרי טעינה תקום ב' + b.name, { kind: 'ok', icon: 'home' }); K.refresh(); }, main ? 'primary' : '', 'home'));
    return h('div', { class: 'ph-card bz-home' + (b.owned ? ' own' : ''), data: { home: b.id } },
      h('div', { class: 'bz-row' }, pic('home8', { n: Math.min(8, 1 + homes().findIndex((q) => q.id === b.id)) }, 'bz-home-pic'), h('div', { class: 'bz-tx' }, h('b', { text: b.name }), h('small', { text: b.type + ' · ' + b.area })), b.owned ? h('span', { class: 'pill ok', text: main ? 'הבית הראשי' : 'שלך' }) : h('span', { class: 'pill' + (b.locked ? '' : ' gold') }, b.locked ? 'פרק ' + b.chapter : mny(b.price))),
      h('small', { text: b.text }), h('small', { text: b.feats.join(' · ') }), acts, b.locked ? h('small', { text: b.reason }) : null);
  }
  function homesView() { return [h('div', { class: 'bz-meta bz-home-top' }, h('span', { text: 'בתים לגור בהם: ישנים, שומרים, מחנים. נכנסים לראות גם לפני הקנייה.' })), ...homes().sort((a, b) => (b.owned - a.owned) || (a.price - b.price)).map(homeCard)]; }

  // מה שקורה עכשיו באחד העסקים (economy/live.js): משלוח, תקלה או לקוח גדול — מטפלים במקום עצמו; בתקלה אפשר גם טכנאי
  function eventCard(id) {
    const e = U.api('economy', 'businessEvent');
    if (!e || (id && e.id !== id)) return [];
    const acts = h('div', { class: 'bz-ev-acts' }, btn('נווט לשם', () => { U.setGps({ x: e.x, z: e.z }, { user: true, label: e.name }); U.toast('ה-GPS מכוון אל ' + e.name, { kind: 'info', icon: 'nav' }); }, 'primary', 'nav'));
    if (e.technician) acts.append(abtn(['טכנאי ב-', mny(e.technician)], () => { if (U.api('economy', 'callTechnician')) K.refresh(); else U.toast('אין מספיק כסף לטכנאי', { kind: 'warn', icon: 'coin' }); }, 'bz-tech', 'wrench'));
    return [h('div', { class: 'ph-card bz-ev', data: { event: e.kind } }, h('div', { class: 'bz-ev-h' }, iconEl(e.kind === 'fault' ? 'wrench' : e.kind === 'customer' ? 'person' : 'shop', 20, tok['tc-gold']), h('b', { text: e.name })), h('small', { text: e.text }), acts)];
  }
  // השדרוג הבא: שלוש רמות, כל אחת מוסיפה רבע מההכנסה
  function grow(b) {
    const u = U.api('economy', 'nextUpgrade', b.id), max = 3;
    const dots = h('span', { class: 'bz-lv' }, ...Array.from({ length: max }, (_, i) => h('i', { class: i < b.level ? 'on' : '' })));
    const box = h('div', { class: 'ph-card bz-grow' }, h('div', { class: 'bz-box-h' }, h('b', { text: 'רמה ' + b.level + (b.have > 1 ? ' — בכל ' + b.have + ' הסניפים' : '') }), dots));
    if (u) {
      box.append(h('small', {}, 'שדרוג לרמה ', num(u.level), ': עוד ', mny(u.add), ' לשעה. מחזיר את עצמו ב-', num(Math.round(u.price / u.add)), ' דקות אמיתיות'));
      const ub = abtn(['שדרג ב-', mny(u.price)], () => upgrade(b), 'bz-up' + (u.reason ? ' dis' : ''), u.reason ? 'lock' : 'upgrades');
      if (u.reason) ub.disabled = true;
      box.append(ub);
    } else box.append(h('small', { text: 'הרמה הגבוהה ביותר — הכול חדש ומשודרג' }));
    return [box];
  }
  // העובד: אחד בכל עסק, שלושה מועמדים. "עד" — כמה ההכנסה עולה אחרי השכר שלו
  function staff(b) {
    const C = U.api('economy', 'candidates', b.id) || [];
    if (!C.length) return [];
    return [h('div', { class: 'ph-card bz-staff' }, h('div', { class: 'bz-box-h' }, h('b', { text: 'העובד' }), b.worker ? null : h('small', { text: 'בוחרים אחד מהשלושה' })),
      ...C.map((c) => {
        const on = b.worker === c.id;
        return h('button', { class: 'bz-man tc-interactive' + (on ? ' on' : ''), data: { nav: '1', id: 'w_' + c.id, worker: c.id }, on: { click: () => { if (!on) hire(b, c); } } },
          iconEl('person', 22, on ? tok['tc-ok'] : tok['tc-mut']),
          h('span', { class: 'bz-tx' }, h('b', { text: c.name + ' · ' + c.trait }), h('small', { text: c.desc })),
          on ? h('span', { class: 'pill ok', text: 'עובד כאן' }) : h('span', { class: 'bz-man-r' }, h('b', {}, num('+' + fmtMoney(c.add)), ' לשעה'), h('small', {}, 'גיוס ', mny(c.fee))));
      }))];
  }

  // ---------- המסכים ----------
  function listView() {
    ensureLogos();
    const all = list();
    if (!all.length) return [empty('shop', 'עסקים למכירה יופיעו כאן: קנייה אחת — הכנסה קבועה כל שעה במשחק.')];
    const own = all.filter((b) => b.owned);
    const n = (g) => all.filter((b) => b.group === g).length;
    if (!tab) tab = own.length ? 'own' : 'biz';
    const out = [...eventCard(), summary(all), h('div', { class: 'bz-tabs' }, ...TABS.map(([id, name]) => {
      const cnt = id === 'own' ? own.length : id === 'home' ? homes().length : n(id);
      return h('button', { class: 'bz-tab tc-interactive' + (tab === id ? ' on' : ''), data: { nav: '1', id: 'tab_' + id, tab: id }, on: { click: () => { tab = id; keepScroll = 0; K.rerender(); } } }, h('span', { text: name }), h('small', {}, num(cnt)));
    }))];
    if (tab === 'home') { keepScroll = 0; lastView = 'business'; return out.concat(homesView()); }
    const inKind = (b) => tab !== 'biz' || kind === 'all' || (groupOf(b.brand) || {}).id === kind;
    if (tab === 'biz') out.push(h('div', { class: 'bz-kinds' }, ...[{ id: 'all', name: 'הכול' }, ...SHOP_GROUPS.filter((g) => all.some((b) => b.group === 'biz' && g.brands.includes(b.brand)))].map((g) => h('button', { class: 'bz-kind tc-interactive' + (kind === g.id ? ' on' : ''), data: { nav: '1', id: 'kind_' + g.id, kind: g.id }, text: g.name, on: { click: () => { kind = g.id; keepScroll = 0; K.rerender(); } } }))));
    const show = tab === 'own' ? own : all.filter((b) => b.group === tab && inKind(b)).sort((a, b) => (b.owned - a.owned) || (b.available - a.available) || (a.chapter - b.chapter) || (a.price - b.price));
    if (!show.length) out.push(empty('shop', 'עוד אין לך נכסים. הראשון עולה פחות מ-₪500, ומחזיר את עצמו תוך שעה אמיתית.'));
    let lock = 0;
    for (const b of show) {
      if (b.locked && b.chapter !== lock) { lock = b.chapter; out.push(h('div', { class: 'bz-lock' }, iconEl('lock', 14, tok['tc-mut']), h('span', { text: b.reason }))); }
      out.push(card(b));
    }
    if (keepScroll && (lastView === 'bizinfo' || lastView === 'bizbranches')) { const s = keepScroll; requestAnimationFrame(() => { K.body.scrollTop = s; }); }
    keepScroll = 0;
    lastView = 'business';
    disarm();
    return out;
  }

  function infoView(v) {
    ensureLogos();
    lastView = 'bizinfo';
    if (armed && armed.split(':')[1] !== v.id) disarm();
    const b = list().find((x) => x.id === v.id);
    if (!b) return [empty('shop', 'העסק לא נמצא')];
    const out = [];
    out.push(h('div', { class: 'bz-hero', vars: brandVars(b) },
      h('div', { class: 'bz-hero-lg' }, logo(b, 296, 172, 'bz-logo big')),
      h('div', { class: 'bz-hero-tx' },
        h('div', { class: 'bz-hero-n' }, h('b', { text: short(b) }), b.owned && !many(b) ? h('span', { class: 'pill ok', text: 'שלך' }) : null),
        h('small', { text: [addr(b), b.type, many(b) ? b.total + ' סניפים בעיר' : b.group === 'biz' ? 'עסק ' + b.kind : ''].filter(Boolean).join(' · ') }),
        b.slogan ? h('div', { class: 'bz-slogan', text: '״' + b.slogan + '״' }) : null)));
    if (b.owned) out.push(...eventCard(b.id));
    if (many(b)) { if (b.owned) out.push(share(b)); out.push(...choices(b)); }
    if (b.owned) out.push(h('div', { class: 'ph-card bz-till-card' }, till(b, true)));
    const acts = h('div', { class: 'bz-acts' });
    if (many(b)) acts.append(btn(b.full ? 'הסניפים שלי' : b.owned ? 'הסניפים שלי, ועוד סניפים לקנייה' : 'לבחור סניף מרשימה', () => openBranches(b), 'bz-list', 'list'));
    if (!b.owned && !many(b)) {
      const can = b.available;
      const bb = abtn(can ? ['קנה ב-', mny(b.price)] : ['קנה'], () => buy(b), 'primary bz-buy' + (can ? '' : ' dis'), can ? 'shop' : 'lock');
      if (!can) bb.disabled = true;
      acts.append(bb);
      if (!can && b.reason) acts.append(h('div', { class: 'bz-reason' }, iconEl('lock', 14, tok['tc-warn']), h('span', { text: b.reason + (b.reason === 'אין מספיק כסף' ? ' — חסרים ' + fmtMoney(b.price - money()) : '') })));
    } else if (b.owned) {
      const n = net(b), near = isNear(b);
      const cb = abtn(b.till > 0 ? ['אסוף ', mny(n)] : ['הקופה ריקה'], () => collect(b), 'primary bz-collect' + (b.till > 0 ? '' : ' dis'), 'coin');
      if (!(b.till > 0)) cb.disabled = true;
      acts.append(cb);
      if (b.till > 0) acts.append(h('div', { class: 'bz-fee' }, near ? 'אתה במקום — בלי עמלה' : ['בקופה ', mny(b.till), ' · עמלה מרחוק 10%: ', mny(b.till - n)]));
      const isArmed = armed === 'sell:' + b.id;
      acts.append(abtn(isArmed ? ['בטוח? לחץ שוב — תקבל ', mny(b.sell)] : [b.have > 1 ? 'מכור את כל ' + b.have + ' הסניפים ב-' : 'מכור ב-', mny(b.sell)], () => sell(b), 'danger bz-sell' + (isArmed ? ' armed' : ''), 'close'));
    }
    if (!many(b)) acts.append(btn(b.group === 'biz' ? 'נווט לעסק' : 'נווט למקום', () => navTo(b), 'bz-nav', 'nav'));
    out.push(acts);
    if (b.owned) out.push(...grow(b), ...staff(b));
    if (b.note) out.push(h('div', { class: 'bz-note' }, iconEl('pin', 16, tok['tc-mut']), h('span', { text: b.note })));
    const kv = (k, val, cls) => h('div', { class: 'bz-kv' + (cls ? ' ' + cls : '') }, h('small', { text: k }), h('b', {}, val));
    out.push(h('div', { class: 'bz-grid' },
      kv(b.owned ? 'שווי במכירה' : many(b) ? 'מחיר סניף' : 'מחיר', mny(b.owned ? b.sell : b.price)),
      kv('הכנסה לשעה', mny(b.income), 'ok'),
      kv('תקרת הקופה', mny(b.cap)),
      kv('הרווחת ממנו', mny(b.earned), 'gold')));
    const twins = list().filter((x) => x.id !== b.id && x.building === b.building);
    if (twins.length) { out.push(sec('באותו בניין')); for (const x of twins) out.push(card(x)); }
    return out;
  }

  return {
    views: { business: listView, bizinfo: infoView, bizbranches: branchView },
    onClose() { disarm(); keepScroll = 0; },
    onEvent(type) {
      if (!onView()) return;
      if (type.startsWith('business:') || type.startsWith('homes:') || type === 'money:changed' || type === 'clock:hour') K.refresh();
    },
  };
}
