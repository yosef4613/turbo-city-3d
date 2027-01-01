// אפליקציית המוסך של טורבו (דורסת את ה-view המובנה 'garage' של phone.js).
// שלוש לשוניות: שדרוג וצבע · הרכבים שלי · תיקון. השדרוגים, הצבע והמדבקות — במסך אחד גדול (ui/shop/tunehall.js), וכאן הדלתות אליו.
// רכב שלא שלי: אפשר רק לצבוע ולתקן. הצבע — תצוגה לפני קנייה (economy.previewPaint), והטלפון מתכווץ ל"כרטיס תצוגה" נמוך (data-mode='preview').
// ליד המוסך (garageView().open), כשפותחים ב-F או מהטלפון — "מסך המוסך": פאנל רחב בצד ימין (data-mode='garage') עם זאב.
// הנתונים כולם מ-economy (garageView, הקטלוגים). עדכון ה-DOM רק באירועים (garage:* / money:changed), לא בכל פריים.
import { logoEl } from '../../../shared/turbo_mark.js';
import './garage.css';
import { callCar, takeCar } from './take_car.js';
import { carShot, dropShots } from './car_shot.js';

const TABS = [
  { id: 'upgrades', name: 'שדרוג וצבע', icon: 'upgrades' },
  { id: 'cars', name: 'הרכבים שלי', icon: 'car' },
  { id: 'repair', name: 'תיקון', icon: 'wrench' },
];
const STATS = [['speed', 'מהירות'], ['accel', 'תאוצה'], ['brake', 'בלימה'], ['grip', 'אחיזה'], ['nitro', 'ניטרו']];
const BACK_KEYS = new Set(['Backspace']);

export default function createGarage(K) {
  const { U, tok, h, num, fmtMoney, iconEl, avatarEl, pic } = K;
  const S = { tab: 'upgrades', pv: null, mode: '', poll: 0 };
  const eco = (fn, ...a) => U.api('economy', fn, ...a);
  const money = (n) => num(fmtMoney(n), 'gr-money');
  const onGarage = () => { const v = K.view(); return !!(K.isOpen() && v && v.app === 'garage'); };

  function setMode(m) { if (S.mode !== m) { S.mode = m; K.setMode(m); } }

  // ===== תצוגה לפני קנייה: צבע לרכב שלא שלי (לרכב שלי — הכול במסך השדרוגים, ui/shop/tunehall.js) =====
  function startPreview(key) {
    const res = eco('previewPaint', key);
    if (!res) { U.toast('כדי לראות צבע — שב ברכב', { kind: 'warn' }); return; }
    S.pv = { key, res, stage: !!eco('preview') };
    K.rerender('pv_buy'); // F קונה מיד; בחזרה לרשימה — הסימון על אותו פריט
  }
  function endPreview(rer = true) {
    if (!S.pv) return;
    const at = 'p_' + S.pv.key; S.pv = null;
    eco('endPreview');
    if (rer) K.rerender(at);
  }
  // הצבע הבא / הקודם — בלי לצאת מהתצוגה
  function stepPreview(d) {
    const pv = S.pv, list = eco('paintCatalog') || []; if (!pv || !list.length) return;
    const cur = list.findIndex((c) => c.id === pv.key || c.hex === pv.res.color); startPreview(list[((cur < 0 ? 0 : cur) + d + list.length) % list.length].id);
  }
  function buy() {
    const pv = S.pv; if (!pv) return;
    const live = eco('preview'), vid = U.api('player', 'vehicle'), ok = live ? !!eco('confirmPreview') : !!(vid && eco('paint', vid, pv.key));
    if (!ok) { U.toast(pv.res.reason || 'אין מספיק כסף', { kind: 'warn' }); return; }
    U.toast('נצבע: ' + pv.res.name, { kind: 'ok', icon: 'check' }); S.pv = null; if (live) eco('endPreview'); K.rerender('p_' + pv.key);
  }
  function takeOut(id) { return takeCar(U, id, { before: () => endPreview(false), done: () => K.close(), stay: () => K.rerender() }); }
  function openTune(tab) { if (!U.api('ui', 'tuneHall', { tab: typeof tab === 'string' ? tab : undefined })) U.toast('אי אפשר לפתוח את המסך עכשיו', { kind: 'warn' }); }
  // הקטלוג, גם מהטלפון (r7-dealer): אותו מסך רכבים, אבל הכפתור רק מסמן את הסוכנות במפה — קונים שם
  function openCatalog() { U.api('ui', 'carHall', { place: 'הקטלוג של סוכנות הרכב', title: 'כל הרכבים', buyWord: 'לסמן את הסוכנות במפה', buy: () => { U.api('ui', 'closeCarHall'); toDealer(); return false; } }); }
  // לקנות רכב — בסוכנות הרכב: מסמנים אותה במפה. עד שיש סוכנות בעיר (נקודה 'car_dealer') — המסך נפתח מכאן
  function toDealer() {
    const p = U.poi && U.poi('car_dealer');
    if (p) { U.setGps({ x: p.x, z: p.z }, { user: true, label: p.name || 'סוכנות הרכב' }); U.toast('סוכנות הרכב מסומנת במפה — ה-GPS מוביל לשם', { kind: 'ok', icon: 'nav' }); return; }
    U.api('ui', 'carHall', { place: 'המוסך של טורבו', title: 'רכבים' });
  }

  // ===== רכיבים =====
  const tbtn = (text, on, cls = '', icon, id) => h('button', { class: 'gr-btn tc-interactive ' + cls, data: { nav: '1', id: id || '' }, on: { click: on } },
    icon ? iconEl(icon, 18, cls.includes('primary') ? tok['tc-bg'] : tok['tc-ink'], 'ico', 2.2) : null, h('span', { text }));

  // פסי נתונים: before (אפור־כחול) ו-after (ההפרש בזהב) + המספר
  function statBars(before, after, compact) {
    if (!before) return null;
    return h('div', { class: 'gr-stats' + (compact ? ' compact' : '') }, ...STATS.map(([k, label]) => {
      const b = Math.max(0, Math.min(100, before[k] || 0));
      const a = after ? Math.max(0, Math.min(100, after[k] || 0)) : b;
      const d = a - b;
      return h('div', { class: 'gr-stat' },
        h('span', { class: 'l', text: label }),
        h('div', { class: 'gauge' }, h('i', { class: 'b', style: { width: Math.min(a, b) + '%' } }), d > 0 ? h('i', { class: 'd', style: { left: b + '%', width: d + '%' } }) : null),
        h('span', { class: 'v' }, num(String(a)), d > 0 ? num('+' + d, 'up') : null));
    }));
  }
  function lockLine(reason) { return reason ? h('div', { class: 'gr-lock' }, iconEl('lock', 14, tok['tc-warn'], 'ico', 2.2), h('span', { text: reason })) : null; }
  function swatch(hex, size, cls = '') { return h('i', { class: 'gr-sw ' + cls, style: { background: hex, width: size + 'px', height: size + 'px' } }); }

  // ===== הכותרת: "המוסך של טורבו" (במסך המוסך) או רצועה קטנה (בטלפון) =====
  // משלב 4 המוסך יושב במתחם החדש, ומשלב 5 — במטה
  const placeText = () => { const n = Number(U.api('growth', 'stage')) || 1; return n >= 5 ? 'המטה · כביש הטבעת' : n >= 4 ? 'המתחם · כביש הטבעת' : 'העיר העתיקה · מאז 1974'; };
  function zeevLine(gv) {
    const v = gv.vehicle;
    if (!gv.unlocked.garage) return 'המוסך עוד סגור. קודם תכיר את העיר — אחר כך נדבר על מנועים.';
    if (v && v.damage > 0.35) return 'אוי, מה עשית לה? תשאיר אותה אצלי רבע שעה.';
    if (!gv.unlocked.upgrades) return 'כיוונון קטן, רפידות חדשות, צבע טרי — זה מה שיש לי בינתיים.';
    if (gv.money > 5000) return 'יש כסף בכיס? יש לי בדיוק את המנוע בשבילך.';
    return 'בוא, תסתכל. כל בורג פה עבר דרך הידיים שלי.';
  }
  function header(gv, wide) {
    const zeev = U.char('zeev');
    if (wide) {
      return h('div', { class: 'gr-hero' },
        h('div', { class: 'top' },
          avatarEl(zeev, 58, { glow: true }),
          h('div', { class: 'tt' }, h('small', { text: placeText() }), h('b', { text: 'המוסך של טורבו' })), logoEl('emblem', 46),
          h('button', { class: 'gr-x tc-interactive', title: 'סגירה', data: { nav: '1', id: 'g_close' }, on: { click: () => K.close() } }, iconEl('close', 18, tok['tc-ink'], 'ico', 2.4))),
        h('div', { class: 'say' }, h('b', { text: (zeev && zeev.short) || 'זאב' }), h('span', { text: zeevLine(gv) })),
        h('div', { class: 'wallet' }, iconEl('coin', 18, tok['tc-gold'], 'ico', 2), h('span', { text: 'בחשבון' }), money(gv.money)));
    }
    return h('div', { class: 'gr-zeev' }, avatarEl(zeev, 34), h('span', { class: 'z', text: zeevLine(gv) }), logoEl('emblem', 30), money(gv.money));
  }
  // צילום של הרכב עצמו, בזווית של החלק
  const pics = new Map();
  function carPic(v, custom, view, cls) {
    const k = JSON.stringify([v.type, v.color, custom, view]), at = cls + view, was = pics.get(at); if (was && was.k === k) return was.c;
    const c = carShot(U, { type: v.type, color: v.color, custom, view }, cls); pics.set(at, { k, c }); return c;
  }
  const mineCar = () => { const V = eco('tuneView'); return V && V.car && V.car.id && !V.reason ? V : null; };
  function carCard(gv) {
    const v = gv.vehicle;
    if (!v) return null;
    const cond = Math.round((1 - (v.damage || 0)) * 100), V = mineCar(), worth = V && V.car.vid === v.vid ? V.car.value : 0;
    return h('div', { class: 'gr-card gr-car' },
      h('div', { class: 'row' },
        carPic(v, v.custom, 'side', 'me'),
        h('div', { class: 'nm' }, h('b', { text: v.name || 'הרכב שלך' }), worth ? h('small', { class: 'worth' }, 'ערך הרכב ', money(worth)) : null, h('small', {}, 'מצב ', num(cond + '%'), ' · עד ', num(v.stats ? v.stats.kmh : '—'), ' קמ"ש'))));
  }
  function tabs() {
    return h('div', { class: 'gr-tabs' }, ...TABS.map((t) => h('button', {
      class: 'gr-tab tc-interactive' + (S.tab === t.id ? ' on' : ''), data: { nav: '1', id: 'tab_' + t.id, ...(S.tab === t.id ? { first: '1' } : {}) },
      on: { click: () => { if (S.tab !== t.id) { S.tab = t.id; K.rerender(); } } },
    }, iconEl(t.icon, 18, S.tab === t.id ? tok['tc-gold'] : tok['tc-mut'], 'ico', 2.1), h('span', { text: t.name }))));
  }

  // ===== הלשוניות =====
  // הכול במסך אחד גדול (ui/shop/tunehall.js): כאן רק חמש דלתות אליו, כל אחת עם תמונה של הרכב שלי ומה כבר יש עליו
  function upgradesTab(gv) {
    const V = mineCar(), v = gv.vehicle;
    if (!V) {
      const fav = eco('favoriteCar'), why = v ? 'הרכב הזה לא שלך, ולכן אפשר רק לצבוע ולתקן אותו.' : 'כדי לשדרג ולצבוע צריך את הרכב שלך לידך.';
      return [h('div', { class: 'gr-note' }, iconEl('car', 18, tok['tc-warn'], 'ico', 2.2), h('span', { text: why })),
        v && v.vid === U.api('player', 'vehicle') ? tbtn('לצבוע את הרכב הזה', () => { S.tab = 'paint'; K.rerender('p_blue'); }, '', 'sliders', 'g_paint') : null,
        fav ? tbtn('להביא את הרכב שלי', () => callCar(U, fav, { done: () => K.close() }), 'primary', 'car', 'g_call') : tbtn('לסוכנות הרכב', toDealer, 'primary', 'car', 'g_dealer')];
    }
    const c = V.car.custom || {}, up = Object.fromEntries((gv.upgrades || []).map((u) => [u.part, u.level])), all = (gv.upgrades || []).reduce((a, u) => a + u.level, 0), rim = V.parts.find((p) => p.id === 'rim'), rn = rim && c.rim && rim.options.find((o) => o.id === c.rim);
    const T = [['paint', 'צבע ומראה', V.paints.length + ' צבעים, ספוילר, גג, פנסים, אגזוז', 'side'],
      rim ? ['rim', 'חישוקים', (rn ? 'עכשיו: ' + rn.name + '. ' : '') + 'בוחרים גם צבע, גודל וקליפר', 'wheel'] : null,
      V.stkMax ? ['stk', 'מדבקות', (c.stk || []).length ? 'על הרכב ' + c.stk.length + ' מתוך ' + V.stkMax : 'עד ' + V.stkMax + ' על הרכב, וגם טקסט שלך', 'top'] : null,
      ['perf', 'ביצועים', all >= 12 ? 'הכול ברמה המרבית' : `מנוע ${up.engine || 0}, בלמים ${up.brakes || 0}, אחיזה ${up.grip || 0}, ניטרו ${up.nitro || 0} (עד 3)`, 'back'],
      ['kits', 'ערכות ועיצובים', 'מראה שלם בלחיצה, ומה ששמרת', 'front']].filter(Boolean);
    return [h('div', { class: 'gr-doors' }, ...T.map(([id, name, sub, view]) => h('button', { class: 'gr-door tc-interactive', data: { nav: '1', id: 'g_' + id }, on: { click: () => openTune(id) } }, carPic(V.car, V.car.custom, view, 'door'), h('span', { class: 'tx' }, h('b', { text: name }), h('small', { text: sub })))))];
  }

  function paintTab(gv, wide) {
    const all = gv.paints || [];
    const cur = gv.vehicle && gv.vehicle.color ? String(gv.vehicle.color).toLowerCase() : '';
    const mine = gv.vehicle && gv.vehicle.type; // הרכב שלך עצמו, בכל צבע
    const base = all.filter((c) => !c.special);
    const sp = all.filter((c) => c.special);
    const out = [];
    if (!gv.vehicle) out.push(h('div', { class: 'gr-note' }, iconEl('car', 16, tok['tc-warn'], 'ico', 2.2), h('span', { text: 'הצביעה — על הרכב שאתה נוהג בו. שב ברכב ובוא.' })));
    out.push(h('div', { class: 'gr-sec' }, h('span', { text: 'הקלאסיקות' }), h('small', {}, num(base.length), ' צבעים · ', money(base[0] ? base[0].price : 0), ' לצביעה')));
    out.push(h('div', { class: 'gr-swatches' + (wide ? ' wide' : '') }, ...base.map((c) => h('button', {
      class: 'gr-swb tc-interactive' + (cur === c.hex.toLowerCase() ? ' cur' : '') + (c.locked ? ' locked' : ''), title: c.name + (c.reason ? ' — ' + c.reason : ''), data: { nav: '1', id: 'p_' + c.id },
      on: { click: () => startPreview(c.id) },
    }, mine ? carShot(U, { type: mine, color: c.hex, custom: gv.vehicle.custom }, 'sw') : pic('ride', { c: c.hex }, 'gr-pic sw'), h('span', { text: c.name })))));
    out.push(h('div', { class: 'gr-sec' }, h('span', { text: 'הצבעים המיוחדים' }), h('small', {}, num(sp.length), ' צבעים · נפתחים בסיפור')));
    out.push(h('div', { class: 'gr-list' + (wide ? ' two' : '') }, ...sp.map((c) => h('button', {
      class: 'gr-row tc-interactive' + (c.locked ? ' locked' : '') + (cur === c.hex.toLowerCase() ? ' cur' : ''), data: { nav: '1', id: 'p_' + c.id },
      on: { click: () => startPreview(c.id) },
    }, mine ? carShot(U, { type: mine, color: c.hex, custom: gv.vehicle.custom }, 'row') : pic('ride', { c: c.hex }, 'gr-pic row'), h('div', { class: 'tx' }, h('b', { text: c.name }), c.locked ? h('small', { class: 'warn' }, iconEl('lock', 11, tok['tc-warn'], 'ico', 2.4), h('span', { text: c.reason })) : h('small', { text: c.note || 'צבע מיוחד' })),
    c.locked ? null : money(c.price)))));
    return out;
  }

  function carsTab(gv) {
    const mine = (gv.vehicles || []).filter((v) => v.owned);
    const out = [h('button', { class: 'gr-row dealer tc-interactive', data: { nav: '1', id: 'g_dealer' }, on: { click: toDealer } }, h('span', { class: 'cic' }, iconEl('car', 24, tok['tc-gold'], 'ico', 2)), h('div', { class: 'tx' }, h('b', { text: 'לקנות רכב: סוכנות הרכב' }), h('small', { text: U.poi && U.poi('car_dealer') ? 'לסמן אותה במפה' : 'כל הרכבים, עם תמונות ומחירים' })), iconEl('back', 18, tok['tc-gold'], 'ico', 2.4)),
      U.poi && U.poi('car_dealer') ? h('button', { class: 'gr-row dealer tc-interactive', data: { nav: '1', id: 'g_catalog' }, on: { click: openCatalog } }, h('span', { class: 'cic' }, iconEl('eye', 24, tok['tc-gold'], 'ico', 2)), h('div', { class: 'tx' }, h('b', { text: 'הקטלוג של הסוכנות' }), h('small', { text: 'כל הרכבים בתמונות, לראות בלבד. הקנייה בסוכנות' }))) : null,
      h('div', { class: 'gr-sec' }, h('span', { text: 'הרכבים שלך' }), h('small', {}, num(String(mine.length))))];
    out.push(h('div', { class: 'gr-cars' }, ...mine.map((v) => {
      const T = eco('takeInfo', v.id) || {}, note = T.garage ? 'להזמין אותו אליי' : T.reason || (T.fee > 0 ? 'מושבת · גרירה ותיקון ' + fmtMoney(T.fee) : T.far ? 'להביא אותו לכאן' : 'להוציא');
      return h('button', { class: 'gr-mine tc-interactive', data: { nav: '1', id: 'v_' + v.id }, on: { click: () => takeOut(v.id) } }, carShot(U, v, 'mine'), h('b', { text: v.name }), h('small', { class: T.fee > 0 ? 'warn' : '', text: note }));
    })));
    return out;
  }

  function repairTab(gv) {
    const v = gv.vehicle;
    if (!v) return [h('div', { class: 'gr-note' }, iconEl('car', 16, tok['tc-warn'], 'ico', 2.2), h('span', { text: 'אין רכב לתקן — שב ברכב ובוא למוסך.' }))];
    const d = v.damage || 0;
    const cond = Math.round((1 - d) * 100);
    const cost = v.repairCost || 0;
    const tone = d > 0.6 ? 'red' : d > 0.3 ? 'warn' : 'ok';
    const word = d > 0.6 ? 'במצב קשה' : d > 0.3 ? 'צריך טיפול' : d > 0.02 ? 'שריטות קטנות' : 'כמו חדש';
    return [
      h('div', { class: 'gr-card gr-repair' },
        h('div', { class: 'big' }, h('div', { class: 'pc ' + tone }, num(cond + '%')), h('div', {}, h('b', { text: v.name }), h('small', { text: 'מצב הרכב · ' + word }))),
        h('div', { class: 'meter ' + tone }, h('i', { style: { width: cond + '%' } })),
        h('div', { class: 'cost' }, h('span', { text: cost > 0 ? 'מחיר התיקון' : 'אין מה לתקן' }), cost > 0 ? money(cost) : iconEl('check', 18, tok['tc-ok'], 'ico', 2.6)),
        h('div', { class: 'acts' }, tbtn(cost > 0 ? 'תקן עכשיו' : 'הרכב תקין', () => {
          if (!(cost > 0)) return;
          if (eco('repairCost', v.vid) !== cost) { U.toast('הנזק השתנה — המחיר עודכן', { kind: 'info', icon: 'wrench' }); K.rerender(); return; } // יורד רק המחיר שמוצג
          if (eco('repair', v.vid)) { U.toast('הרכב תוקן — כמו חדש', { kind: 'ok', icon: 'wrench' }); K.rerender(); }
          else U.toast(!gv.unlocked.garage ? 'המוסך עוד סגור' : Number(U.api('police', 'wanted')) > 0 ? 'אי אפשר לתקן בזמן מרדף — קודם להתחמק' : 'אין מספיק כסף לתיקון', { kind: 'warn' });
        }, cost > 0 ? 'primary' : 'dis', 'wrench', 'g_repair'))),
      h('div', { class: 'gr-card gr-st' }, h('h4', {}, 'הנתונים של הרכב', h('small', { text: 'עם השדרוגים שלך' })), statBars(v.stats, null)),
    ];
  }

  // ===== כרטיס התצוגה =====
  function previewCard(gv) {
    const pv = S.pv, r = pv.res, price = r.price || 0, list = gv.paints || [], i = list.findIndex((c) => c.id === pv.key || c.hex === r.color), c = list[i] || {}, idx = [i + 1, list.length];
    let sub = c.special ? c.note || 'צבע מיוחד' : 'צבע קלאסי', reason = r.reason || null;
    if (reason === 'אין מספיק כסף' && gv.money >= price) reason = null; else if (!reason && gv.money < price) reason = 'אין מספיק כסף'; // לפי הכסף של עכשיו, לא של רגע הפתיחה
    if (gv.vehicle && gv.vehicle.color && String(gv.vehicle.color).toLowerCase() === String(r.color).toLowerCase()) sub = 'הצבע הנוכחי שלך';
    const canBuy = !reason;
    const acts = h('div', { class: 'gr-pvacts' },
      h('button', { class: 'gr-btn buy tc-interactive primary' + (canBuy ? '' : ' dis'), data: { nav: '1', id: 'pv_buy' }, on: { click: () => (canBuy ? U.sureBuy('paint:' + pv.key, price) && buy() : U.toast(reason || 'לא זמין', { kind: 'warn' })) } },
        iconEl(canBuy ? 'check' : 'lock', 18, tok['tc-bg'], 'ico', 2.4), h('span', { text: 'קנה' }), money(price)),
      tbtn('ביטול', () => endPreview(), '', 'close', 'pv_cancel'));
    const arrows = [
      h('button', { class: 'gr-arr prev tc-interactive', title: 'הקודם', data: { nav: '1', id: 'pv_prev' }, on: { click: () => stepPreview(-1) } }, iconEl('back', 20, tok['tc-ink'], 'ico', 2.6)),
      h('button', { class: 'gr-arr next tc-interactive', title: 'הבא', data: { nav: '1', id: 'pv_next' }, on: { click: () => stepPreview(1) } }, iconEl('back', 20, tok['tc-ink'], 'ico', 2.6)),
    ];
    return h('div', { class: 'gr-pv k-paint' },
      acts, // ראשון ב-DOM (המיקוד של המקלדת נוחת על "קנה"), מוצג למטה (order)
      h('div', { class: 'gr-pvhd' },
        h('span', { class: 'pill gold', text: 'תצוגה · צבע' }), h('span', { class: 'ix' }, num(idx[0] + '/' + idx[1])),
        h('span', { class: 'wl' }, iconEl('coin', 14, tok['tc-gold'], 'ico', 2), money(gv.money))),
      h('div', { class: 'gr-pvmain' }, arrows[0], swatch(r.color, 44, 'pv'), h('div', { class: 'nm' }, h('b', { text: r.name || '' }), h('small', { text: sub })), arrows[1]),
      reason ? lockLine(reason) : null,
      h('div', { class: 'gr-hint', text: 'F — לקנות · E — ביטול · ← → — הצבע הבא' }));
  }

  // ===== ה-view =====
  function garage(v) {
    if (v && (v.tab === 'style' || (v.tab === 'paint' && mineCar()))) { const t = v.tab === 'paint' ? 'paint' : 'rim'; v.tab = null; setTimeout(() => openTune(t), 0); } // הלשוניות הישנות: היום — מסך השדרוגים
    if (v && v.tab && (v.tab === 'paint' || TABS.some((t) => t.id === v.tab))) { S.tab = v.tab; v.tab = null; }
    const gv = eco('garageView');
    if (!gv) { setMode(''); return [K.empty('garage', 'המוסך לא זמין כרגע. נסה שוב עוד רגע.')]; }
    if (S.pv) { setMode('preview'); return [previewCard(gv)]; }
    const wide = !!gv.open;
    setMode(wide ? 'garage' : '');
    const out = [header(gv, wide)];
    if (!gv.unlocked.garage) {
      out.push(h('div', { class: 'gr-closed' }, iconEl('lock', 40, tok['tc-mut'], 'ico', 2), h('b', { text: 'המוסך עוד סגור' }), h('small', { text: 'נפתח במשימה 2 — המפתחות' })));
      return out;
    }
    out.push(...[carCard(gv), tabs()].filter(Boolean));
    const body = S.tab === 'paint' ? paintTab(gv, wide) : S.tab === 'cars' ? carsTab(gv) : S.tab === 'repair' ? repairTab(gv) : upgradesTab(gv);
    out.push(h('div', { class: 'gr-in t-' + S.tab }, ...body));
    out.push(h('div', { class: 'gr-hint', text: S.tab === 'cars' ? 'F על רכב — להוציא אותו · E — לצאת' : S.tab === 'repair' ? 'F — לתקן · E — לצאת' : S.tab === 'paint' ? 'F על צבע — רואים אותו על הרכב לפני שקונים · E — לצאת' : 'F — לפתוח · E — לצאת' }));
    return out;
  }

  // המקלדת בתצוגה: Backspace — ביטול (חזרה לרשימה, לא יציאה מהאפליקציה), ← → — הפריט הבא/הקודם.
  // נרשם לפני המאזין של ui (המודול נוצר בתוך createPhone, לפני ש-ui מוסיף את שלו) — ולכן קודם לו.
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', (e) => {
      if (!S.pv || !onGarage()) return;
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      let used = false;
      if (BACK_KEYS.has(e.code)) { endPreview(); used = true; }
      else if (e.code === 'ArrowLeft') { stepPreview(1); used = true; }
      else if (e.code === 'ArrowRight') { stepPreview(-1); used = true; }
      if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
  }

  return {
    cancel: () => { if (!S.pv || !onGarage()) return false; endPreview(); return true; },
    views: { garage },
    takeOut, // "תביאו לי" — גם מ"הדברים שלי" (apps/stuff.js)
    onTick(open) {
      if (!open) return;
      if (S.mode || S.pv) {
        // מעבר לאפליקציה אחרת (או חזרה) — סוגרים את התצוגה ומחזירים את הטלפון לצורתו
        if (!onGarage()) { if (S.pv) endPreview(false); setMode(''); return; }
        // התצוגה נסגרה מבחוץ (פג הזמן, יצאת מהמוסך) — חזרה לרשימה
        if (S.pv && S.pv.stage && ++S.poll % 15 === 0 && !eco('preview')) { S.pv = null; K.rerender(); }
      }
    },
    onClose() { if (S.pv) endPreview(false); setMode(''); dropShots(U); },
    onEvent(type) {
      if (!onGarage()) return;
      if ((type.startsWith('garage:') && type !== 'garage:preview') || type === 'money:changed' || type === 'economy:unlocked') {
        if (type === 'garage:close' && S.pv) { S.pv = null; }
        K.rerender();
      }
    },
  };
}
