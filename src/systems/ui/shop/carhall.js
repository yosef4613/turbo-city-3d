// מסך הרכבים (בקשת הבעלים, 30.12: "צריך תמונות כמו שזה באמת על הכביש ובמשחק ולא ציור פשוט", "חשבתי שזה בסוכנות רכב").
// רכיב שנפתח מכל מקום, על כל המסך: כרטיס לכל רכב עם צילום של המודל האמיתי (vehicles/photo.js), סינון, ובצד — הרכב המסומן
// מסתובב, הנתונים שלו מול הרכב שלך, המחיר וכמה יישאר.
//
//   ctx.api('ui').carHall({ place, title, filter, onBuy }) → true אם נפתח
//     place   — שם המקום בכותרת ("סוכנות הרכב"). ברירת מחדל: "סוכנות הרכב"
//     title   — הכותרת הגדולה. ברירת מחדל: "רכבים"
//     filter  — אילו רכבים: פונקציה (v) => bool, או רשימת מזהים / סוגים ("sport", "jeep"…). בלי — הכול
//     onBuy   — (v, vid) אחרי קנייה שהצליחה (הכסף ירד והרכב נרשם על שמך): למשל להעמיד אותו ברחבה. מחזיר true → המסך נסגר
//   אפשר גם:
//     buy     — (v) => bool במקום economy.buyVehicle · take — (v) => bool במקום "להוציא מהמוסך" · tab — הסינון הראשון ('all','mine','sport'…)
//     mine    — true: רק הרכבים שלי ("הרכבים שלי" במוסך) · items — () => רשימה משלך: { id, type, name, price, desc, color, custom, owned, reason, stats, cat }
//     compare — true: גם רשימה משלך מושווית לרכב שלי · buyWord — הכתוב על הכפתור · onClose — כשהמסך נסגר
//     cats    — [[מזהה, שם בסינון, שם על הכרטיס], …]: סינון משלך (סירות, כלי טיס) · pick — מזהה הפריט שמסומן בפתיחה · noun — "סירה" במקום "רכב" בהודעות
//     בכל פריט: looks — [{ name, color, custom }] צבעים לבחירה (C, או לחיצה על הצבע) · rows — [{ name, v 0..100, text }] נתונים משלך
//       במקום מהירות/תאוצה · have — כמה כאלה כבר יש לך. buy(v, look) יכול להחזיר גם { ok, reason }
//     more    — [{ key: 'KeyT', cap: 'T', label, on?(v), run(v, look) → true סוגר, after?(v) — אחרי שנסגר }] עוד פעולות ליד הקנייה (ניסיון בים, טיסת ניסיון)
//   ui.carHallWarm() — כשמתקרבים אל המקום: מחמם את הצילום ברקע, כדי שהתמונות יהיו מוכנות מהר יותר
//   ui.closeCarHall() · ui.state().hall — מה פתוח (לבדיקות)
// מקשים: חצים / WASD — לבחור · F / Enter — לקנות או להוציא · 1–9 — הסינון · R — המיון · E / Esc — לצאת · עכבר: לחיצה מסמנת, הכפתור קונה
import { createSure } from '../sure.js';
import './carhall.css';
import { h, num, fmtMoney } from '../dom.js';
import { createNav } from '../nav.js';
import { iconEl } from '../icons.js';
import { takeCar } from '../apps/take_car.js';

const SMALL = new Set(['micro', 'polo', 'hatch', 'compact', 'evhatch', 'hothatch', 'tuk']); // הטוק־טוק: שלושה גלגלים, לא דו־גלגלי
/** הסוג של רכב — לסינון ולתווית */
export function carCat(v) {
  if (v.cat) return v.cat;
  const t = String(v.type || v.id);
  if (/^(bicycle|scooter|motorbike)$/.test(t)) return 'bike';
  if (v.class === 'sport' || v.class === 'super') return 'sport';
  if (v.class === 'luxury') return 'lux';
  if (v.class === 'offroad') return 'off';
  if (v.class === 'work' || v.class === 'story') return v.class === 'story' && !/pickup|tow|truck/.test(t) ? 'lux' : 'work';
  return SMALL.has(t) ? 'small' : 'family';
}
const CARS = [['all', 'הכול'], ['small', 'קטנים'], ['family', 'משפחתיים'], ['sport', 'ספורט'], ['lux', 'יוקרה'], ['off', 'שטח'], ['work', 'מסחריים'], ['bike', 'דו־גלגליים'], ['mine', 'שלי']];
const CAT_ONE = { small: 'קטן', family: 'משפחתי', sport: 'ספורט', lux: 'יוקרה', off: 'שטח', work: 'מסחרי', bike: 'דו־גלגלי' };
const STATS = [['speed', 'מהירות'], ['accel', 'תאוצה'], ['brake', 'בלימה'], ['grip', 'אחיזה']];
const WASD = { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' };
const PW = 352, PH = 212;

/** U: של ה-ui. root — מוצמד ל-.tcui */
export function createCarHall(U, ctx) {
  const root = h('div', { class: 'carhall' }), nav = createNav();
  const S = { on: false, o: {}, cat: 'all', rich: false, desc: false, cur: null, L: [], all: [], t: 0, bought: 0, cash: null };
  const E = {}, cards = new Map(), looks = new Map(); // looks: איזה צבע נבחר לכל דגם
  const cats = () => (S.o.cats ? [['all', 'הכול'], ...S.o.cats] : CARS), catOne = (id) => (S.o.cats ? (S.o.cats.find((c) => c[0] === id) || [])[2] : CAT_ONE[id]), noun = () => S.o.noun || 'רכב';
  const lookOf = (v) => (v && v.looks && v.looks.length ? v.looks[looks.get(v.id) || 0] || v.looks[0] : null);
  let photo = null, photoP = null, seen = null;
  const eco = (fn, ...a) => U.api('economy', fn, ...a);
  const loadPhoto = () => photoP || (photoP = Promise.resolve(photo = U.api('vehicles', 'photo') || null));
  const warm = () => loadPhoto().then((p) => p && p.warm());

  function read() {
    const o = S.o, V = o.items ? o.items() || [] : ((eco('garageView') || {}).vehicles || []), f = o.filter;
    const ok = !f ? () => true : typeof f === 'function' ? f : (v) => f.includes(v.id) || f.includes(v.type) || f.includes(v.class) || f.includes(carCat(v));
    S.all = V.filter((v) => ok(v) || v.owned).map((v) => ({ ...v, cat: carCat(v) }));
    S.me = eco('compareVehicle');
  }
  const rich = (v) => !v.owned && v.price <= U.money() && !(v.reason && v.reason !== 'אין מספיק כסף');
  const inCat = (v, c) => (c === 'mine' ? v.owned : c === 'all' ? true : v.cat === c);
  function filtered() {
    const L = S.all.filter((v) => inCat(v, S.cat) && (S.o.mine ? v.owned : true) && (!S.rich || rich(v)));
    return L.sort((a, b) => (S.cat === 'mine' ? 0 : (a.owned ? 1 : 0) - (b.owned ? 1 : 0)) || (S.desc ? b.price - a.price : a.price - b.price) || 0);
  }

  // ---------- המסך ----------
  function open(o = {}) {
    sure.off(); if (S.on) close(true);
    S.on = true; S.o = o; S.cat = o.mine ? 'mine' : o.tab || 'all'; S.rich = false; S.desc = false; S.cur = null; S.t = performance.now(); S.cash = null; S.bought = 0; S.wait = 0; looks.clear();
    read();
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* */ }
    E.chips = h('div', { class: 'ch-chips' }); E.grid = h('div', { class: 'ch-grid' }); E.list = h('div', { class: 'ch-list', on: { wheel: (e) => e.stopPropagation() } }, E.grid);
    E.cash = h('div', { class: 'ch-cash' }); E.big = h('canvas', { class: 'ch-big', width: 880, height: 520 }); E.wait = h('span', { class: 'ch-wait', text: o.wait || 'מביאים את הרכב…' });
    E.info = h('div', { class: 'ch-info' }); E.buy = h('div', { class: 'ch-buy tc-interactive', role: 'button', on: { click: () => act() } }); E.msg = h('div', { class: 'ch-msg' }); E.more = h('div', { class: 'ch-more' });
    const key = (t) => h('span', { class: 'keycap', text: t });
    root.replaceChildren(
      h('header', null, h('div', { class: 'tt' }, h('small', { text: o.place || 'סוכנות הרכב' }), h('h2', { text: o.title || (o.mine ? 'הרכבים שלי' : 'רכבים') })), E.cash,
        h('div', { class: 'ch-exit tc-interactive', role: 'button', on: { click: () => close() } }, key('E'), 'לצאת')),
      E.chips,
      h('div', { class: 'ch-in' }, E.list, h('aside', null, h('div', { class: 'ch-stage' }, E.big, E.wait), E.info, E.msg, E.buy, o.more ? E.more : null)),
      h('footer', null, h('span', null, key('▲▼◀▶'), ' לבחור'), h('span', null, key('F'), o.mine ? ' להוציא' : ' לקנות'), o.mine ? null : h('span', null, key('1–9'), ' סינון'), o.mine ? null : h('span', null, key('R'), ' מיון'), o.items ? h('span', null, key('C'), ' צבע') : null, h('span', null, key('E'), ' לצאת')));
    root.classList.toggle('solo', !!o.mine);
    root.classList.add('on'); U.rootEl.classList.add('hall');
    U.api('render', 'hideWorld', true);
    if (seen) seen.disconnect();
    seen = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((q) => { for (const e of q) { const c = e.target._cv; if (!c) continue; c.dataset.seen = e.isIntersecting ? '1' : ''; if (e.isIntersecting) shoot(e.target); } }, { root: E.list, rootMargin: '260px 0px' });
    cards.clear(); if (o.pick) S.cur = S.all.find((v) => v.id === o.pick) || null; fill(); money();
    if (S.cur && o.pick) { const c = cards.get(S.cur.id); if (c && c.el.scrollIntoView) c.el.scrollIntoView({ block: 'center' }); }
    loadPhoto().then((p) => { if (!p || !S.on) return; if (!seen) for (const c of cards.values()) shoot(c.el); else for (const c of cards.values()) if (c.cv.dataset.seen === '1') shoot(c.el); big(); });
    U.emit('ui:hall', { open: true, place: o.place || null });
    return true;
  }
  function close(silent) {
    if (!S.on) return false;
    S.on = false; root.classList.remove('on'); U.rootEl.classList.remove('hall'); U.api('render', 'hideWorld', false);
    if (seen) seen.disconnect(); seen = null; if (photo) photo.drop(); nav.setScope(null); cards.clear(); root.replaceChildren(); S.cur = null;
    const f = S.o.onClose; S.o = {}; if (!silent) U.emit('ui:hall', { open: false }); if (f) f();
    return true;
  }
  const picOf = (v, l) => ({ type: v.type, color: (l && l.color) || v.color || '#8a8f96', custom: (l && l.custom) || v.custom || null }); // הכרטיס — הצבע הראשון; הגדול — הצבע שנבחר
  function shoot(el) {
    const c = el._c; if (!photo || !c || c.asked) return; c.asked = true;
    photo.shot(picOf(c.v), c.cv).then((ok) => { if (ok) c.el.classList.add('ready'); else if (S.on) c.asked = false; });
  }

  function chips() {
    if (S.o.mine) { E.chips.replaceChildren(); return; }
    const C = cats().filter(([id]) => id === 'all' || id === 'mine' || S.all.some((v) => v.cat === id)); S.chips = C.map((c) => c[0]);
    E.chips.replaceChildren(
      ...C.map(([id, name], i) => h('button', { class: 'ch-chip tc-interactive' + (S.cat === id ? ' on' : ''), type: 'button', data: { cat: id }, on: { click: () => setCat(id) } }, h('span', { class: 'n', text: String(i + 1) }), name, h('i', null, num(String(S.all.filter((v) => inCat(v, id)).length))))),
      h('span', { class: 'grow' }),
      h('button', { class: 'ch-chip money tc-interactive' + (S.rich ? ' on' : ''), type: 'button', data: { rich: '1' }, on: { click: () => { S.rich = !S.rich; fill(); } } }, iconEl('coin', 18, S.rich ? '#1b1503' : '#ffe08a', 'ico', 2.2), 'יש לי כסף אליו'),
      h('button', { class: 'ch-chip sort tc-interactive', type: 'button', data: { sort: '1' }, on: { click: () => sort() } }, h('span', { class: 'n', text: 'R' }), S.desc ? 'מהיקר לזול' : 'מהזול ליקר'));
  }
  const setCat = (id) => { S.cat = id; if (id === 'mine') S.rich = false; fill(true); };
  const sort = () => { S.desc = !S.desc; fill(true); };

  // הכרטיסים נבנים פעם אחת; סינון ומיון רק מסדרים אותם מחדש, כך שתמונה שכבר צולמה לא נעלמת
  function card(v) {
    let c = cards.get(v.id);
    if (!c) {
      const cv = h('canvas', { width: PW, height: PH }), el = h('button', { class: 'ch-card tc-interactive', type: 'button', data: { nav: '1', car: v.id }, on: { click: () => { nav.focus(el); pick(S.all.find((q) => q.id === v.id)); } } });
      c = { el, cv, v, asked: false }; el._cv = cv; el._c = c; cards.set(v.id, c); if (seen) seen.observe(el);
    }
    c.v = v;
    const poor = !v.owned && v.price > U.money(), lock = !v.owned && v.reason && v.reason !== 'אין מספיק כסף';
    c.el.className = 'ch-card tc-interactive' + (c.asked && c.el.classList.contains('ready') ? ' ready' : '') + (v.owned ? ' own' : '') + (lock ? ' lock' : '') + (poor ? ' poor' : '') + (c.el === nav.current() ? ' focus' : '');
    c.el.replaceChildren(h('span', { class: 'pic' }, c.cv, catOne(v.cat) ? h('span', { class: 'cat', text: catOne(v.cat) }) : null), h('b', { text: v.name }), h('small', { text: v.desc || '' }),
      v.owned ? h('span', { class: 'st' }, iconEl('check', 16, '#8fd8ac', 'ico', 2.8), 'שלך') : lock ? h('span', { class: 'pr' }, num(fmtMoney(v.price)), h('span', { class: 'lk' }, iconEl('lock', 14, '#f0c26a', 'ico', 2.4), h('span', { text: v.reason.replace(/ — .*/, '').replace(/^נפתח ב/, '') }))) : h('span', { class: 'pr' }, num(fmtMoney(v.price))));
    return c.el;
  }
  function fill(top) {
    chips(); S.L = filtered();
    E.grid.replaceChildren(...S.L.map(card));
    if (!S.L.length) E.grid.append(h('div', { class: 'ch-none' }, iconEl('car', 46, '#8ea2b2', 'ico', 1.8), h('b', { text: S.cat === 'mine' ? 'עוד אין לך כאן כלום' : S.rich ? `אין כאן ${noun()} שהכסף שלך מספיק ${S.o.nounF ? 'לה' : 'לו'}` : 'אין כאן כלום בסינון הזה' }), h('span', { text: 'בחרו סינון אחר למעלה' })));
    if (top) E.list.scrollTop = 0;
    const at = (!top && S.L.find((v) => S.cur && v.id === S.cur.id)) || S.L[0] || null; // סינון או מיון חדש — מההתחלה
    nav.setScope(E.grid, at ? cards.get(at.id).el : false); pick(at);
  }
  function pick(v) { const was = S.cur && S.cur.id; S.cur = v || null; if (!v || v.id !== was) sure.off(); info(); if (!v || v.id !== was) { if (was && E.msg) { E.msg.textContent = ''; E.msg.className = 'ch-msg'; } big(); } }
  function big() {
    if (!E.big) return; const v = S.cur; E.big.dataset.on = ''; root.classList.toggle('empty', !v); if (!photo) return;
    clearTimeout(S.bigT); if (!v) { photo.turn(null); return; }
    { const g = E.big.getContext('2d'), c = cards.get(v.id); if (c && c.el.classList.contains('ready')) { g.filter = 'blur(3px)'; g.drawImage(c.cv, 0, 0, E.big.width, E.big.height); g.filter = 'none'; } else g.clearRect(0, 0, E.big.width, E.big.height); } // עד שהוא מגיע — התמונה מהכרטיס
    S.bigT = setTimeout(() => { if (S.on && S.cur === v && photo) photo.turn(picOf(v, lookOf(v)), E.big); }, ctx.sync ? 0 : 140); // מדפדפים מהר — לא בונים כל רכב בדרך
  }
  function info() {
    const v = S.cur; if (!v) { E.info.replaceChildren(); E.buy.className = 'ch-buy off'; E.buy.replaceChildren('—'); return; }
    const m = U.money(), st = v.rows ? null : v.stats || (S.o.items && !S.o.compare ? null : eco('vehicleStats', v.id)) || null, L = lookOf(v), me = S.me, same = !me || (S.o.items && !S.o.compare) || (me.type === v.type && v.owned && me.vid === v.vid), lock = !v.owned && v.reason && v.reason !== 'אין מספיק כסף', left = m - v.price;
    const row = ([k, label]) => {
      const a = st ? st[k] || 0 : 0, b = !same && me.stats ? me.stats[k] || 0 : null, d = b == null ? 0 : a - b;
      return h('div', { class: 'ch-stat' }, h('span', { class: 'l', text: label }), h('div', { class: 'bar' }, h('i', { style: { width: Math.max(2, a) + '%' } }), b == null ? null : h('u', { style: { insetInlineStart: b + '%' } })), h('span', { class: 'v' }, num(k === 'speed' && st ? st.kmh + '' : String(a))), h('span', { class: 'd ' + (d > 0 ? 'up' : d < 0 ? 'dn' : '') }, b == null ? '' : d === 0 ? 'אותו דבר' : num((d > 0 ? '▲ ' : '▼ ') + Math.abs(k === 'speed' ? st.kmh - me.stats.kmh : d))));
    };
    E.info.replaceChildren(...[
      h('h3', { text: v.name }), h('p', { class: 'say', text: [catOne(v.cat), v.desc].filter(Boolean).join(' · ') }),
      v.rows ? h('div', { class: 'ch-stats free' }, ...v.rows.map((r) => h('div', { class: 'ch-stat' }, h('span', { class: 'l', text: r.name }), h('div', { class: 'bar' }, h('i', { style: { width: Math.max(2, Math.min(100, r.v)) + '%' } })), h('span', { class: 't', text: r.text })))) : null,
      st ? h('div', { class: 'ch-stats' }, ...STATS.map(row)) : null,
      L ? h('div', { class: 'ch-looks' }, h('span', { class: 'l' }, h('span', { class: 'keycap', text: 'C' }), L.name), ...v.looks.map((q, i) => h('button', { class: 'ch-look tc-interactive' + (q === L ? ' on' : ''), type: 'button', title: q.name, data: { look: String(i) }, style: { background: `linear-gradient(135deg, ${q.color} 0 62%, ${q.c2 || q.color} 62%)` }, on: { click: () => setLook(i) } }))) : null,
      v.have ? h('p', { class: 'own' }, iconEl('check', 20, '#8fd8ac', 'ico', 2.8), v.have === 1 ? (S.o.nounF ? 'כבר יש לך אחת כזאת' : 'כבר יש לך אחד כזה') : `כבר יש לך ${v.have} כאלה`) : null,
      st && !same ? h('p', { class: 'cmp' }, h('u'), 'הקו והחצים: מול ', h('b', { text: me.name }), ' שלך') : null,
      h('div', { class: 'grow' }),
      v.owned ? h('p', { class: 'own' }, iconEl('check', 20, '#8fd8ac', 'ico', 2.8), 'הרכב הזה שלך') : h('div', { class: 'ch-cost' + (left < 0 ? ' short' : '') }, num(fmtMoney(v.price), 'p'), h('span', null, ...(left < 0 ? ['חסרים לך ', num(fmtMoney(-left))] : ['יישאר לך ', num(fmtMoney(left))]))),
      v.need && !lock ? h('p', { class: 'lk' }, iconEl('lock', 18, '#f0c26a', 'ico', 2.4), h('span', { text: v.need })) : null, // לא חוסם קנייה: מה עוד צריך כדי להשתמש (רישיון)
      lock ? h('p', { class: 'lk' }, iconEl('lock', 18, '#f0c26a', 'ico', 2.4), h('span', { text: v.reason })) : null,
    ].filter(Boolean));
    const T = v.owned && !S.o.take ? eco('takeInfo', v.id) || {} : {}, off = v.owned ? !!(T.reason && !T.garage) : lock || left < 0;
    E.buy.className = 'ch-buy tc-interactive' + (off ? ' off' : '') + (v.owned ? ' take' : '') + (sure.key === v.id ? ' sure' : '');
    E.buy.replaceChildren(h('span', { class: 'keycap', text: 'F' }), v.owned ? (T.garage ? 'מחכה במוסך — לנווט לשם' : T.reason || 'להוציא אותו') : lock ? v.lockWord || 'עוד נעול' : left < 0 ? 'אין מספיק כסף' : sure.key === v.id ? `בטוח? לשלם ${fmtMoney(v.price)}` : S.o.buyWord || 'לקנות');
    if (S.o.more) E.more.replaceChildren(...S.o.more.filter((q) => !q.on || q.on(v)).map((q) => h('div', { class: 'ch-act tc-interactive', role: 'button', data: { act: q.key }, on: { click: () => extra(q) } }, h('span', { class: 'keycap', text: q.cap }), q.label)));
  }
  function setLook(i) { const v = S.cur; if (!v || !v.looks || v.looks.length < 2) return; looks.set(v.id, (i + v.looks.length) % v.looks.length); info(); if (photo) photo.turn(picOf(v, lookOf(v)), E.big); }
  function extra(q) { const v = S.cur, o = S.o; if (!v || (q.on && !q.on(v))) return; const r = q.run(v, lookOf(v)); if (r === true) { if (S.o === o) close(); if (q.after) q.after(v); } else if (r && r.reason) say(r.reason, true); }
  const say = (t, bad) => { if (!E.msg) return; E.msg.textContent = t; E.msg.className = 'ch-msg'; void E.msg.offsetWidth; E.msg.className = 'ch-msg on' + (bad ? ' bad' : ''); };
  const sure = createSure(); // מעל ₪5,000: שאלת אישור אחת
  function act() {
    const v = S.cur; if (!v || S.wait > 0 || performance.now() - S.bought < 700) return; // לחיצה כפולה על F לא מוציאה מיד את מה שנקנה עכשיו
    if (v.owned) { const o = S.o; if (o.take) { if (o.take(v)) close(); return; } if (takeCar(U, v.id, { done: () => close() }) === false && ((eco('takeInfo', v.id) || {}).garage)) close(); return; }
    if (v.reason && v.reason !== 'אין מספיק כסף') { say(v.reason, true); return; }
    if (v.price > U.money()) { say('חסרים לך ' + fmtMoney(v.price - U.money()), true); return; }
    if (!sure.ask(v.id, v.price)) { info(); say('קנייה גדולה: F לאשר, או לבחור משהו אחר', false); return; }
    const got = S.o.buy ? S.o.buy(v, lookOf(v)) : eco('buyVehicle', v.id), ok = got && got.ok !== false;
    if (!ok) { say((got && got.reason) || 'הקנייה לא הצליחה — נסו שוב', true); return; }
    S.bought = performance.now(); S.wait = 10; const tick = () => { if (--S.wait > 0) requestAnimationFrame(tick); }; requestAnimationFrame(tick); /* וגם 10 ציורים של המסך: במחשב איטי הזמן לבדו עובר לפני שרואים שנקנה */ read(); const n = S.all.find((q) => q.id === v.id) || v; S.cur = n;
    if (S.rich) S.rich = false;
    refresh(); say('בשעה טובה! ' + v.name + ' שלך'); U.emit('ui:hall-buy', { id: v.id, vid: n.vid || null });
    if (S.o.onBuy && S.o.onBuy(n, n.vid || null) === true) close();
  }
  function refresh() { const id = S.cur && S.cur.id; read(); S.L = filtered(); for (const v of S.all) if (cards.has(v.id)) card(v); if (S.L.length !== E.grid.children.length) fill(); else { S.cur = S.all.find((v) => v.id === id) || S.cur; info(); chips(); } }
  function money() { const m = U.money(); if (m === S.cash || !E.cash) return; const first = S.cash == null; S.cash = m; E.cash.replaceChildren('יש לך ', num(fmtMoney(m))); if (!first) refresh(); }

  return {
    root, open, close, warm, load: loadPhoto,
    get isOpen() { return S.on; },
    tick() { if (S.on) money(); },
    key(code, e) {
      if (!S.on) return false; if (e && (e.ctrlKey || e.metaKey || e.altKey)) return false;
      const rep = !!(e && e.repeat), arrow = WASD[code] || (/^Arrow/.test(code) ? code : null), d = /^(?:Digit|Numpad)([1-9])$/.exec(code);
      if (arrow) { if (nav.current() || S.L.length) { nav.key(arrow); const el = nav.current(), id = el && el.dataset.car; if (id && (!S.cur || S.cur.id !== id)) pick(S.all.find((v) => v.id === id)); } return true; }
      if (d) { const id = !rep && !S.o.mine && S.chips && S.chips[Number(d[1]) - 1]; if (id) setCat(id); return true; }
      if (code === 'KeyC') { if (!rep && S.cur && S.cur.looks) setLook((looks.get(S.cur.id) || 0) + 1); return true; }
      if (S.o.more) { const q = S.o.more.find((x) => x.key === code); if (q) { if (!rep && performance.now() - S.t > 250) extra(q); return true; } }
      if (code === 'KeyR') { if (!rep && !S.o.mine) sort(); return true; }
      if (code === 'KeyF' || code === 'Enter' || code === 'NumpadEnter') { if (!rep && performance.now() - S.t > 250) act(); return true; }
      if (code === 'KeyE' || code === 'Escape' || code === 'Backspace') { if (!rep) { if (sure.off()) { info(); say(''); } else close(); } return true; }
      return !/^F\d+$/.test(code);
    },
    state: () => (S.on ? { place: S.o.place || '', title: S.o.title || '', cat: S.cat, rich: S.rich, desc: S.desc, n: S.L.length, all: S.all.length, ids: S.L.map((v) => v.id), cur: S.cur && { id: S.cur.id, name: S.cur.name, owned: !!S.cur.owned, price: S.cur.price, reason: S.cur.reason || null, look: S.cur.looks ? looks.get(S.cur.id) || 0 : null }, buy: E.buy.textContent, msg: E.msg.textContent, ready: [...cards.values()].filter((c) => c.el.classList.contains('ready')).length, big: E.big.dataset.on === '1', photo: photo ? photo.stats() : null } : null),
  };
}
