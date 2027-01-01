// מסך השדרוגים של המוסך (r9-mygarage; הבסיס — r8-tuning), על כל המסך: הרכב של השחקן גדול במרכז ומסתובב, ומתקרב לחלק שעובדים עליו; מתחתיו רצועה אחת של כרטיסים.
// ארבעה חלקים: מראה (צבע, חישוקים, ספוילר…), מדבקות, ביצועים, ערכות ועיצובים. בוחרים כמה דברים, משלמים פעם אחת, והרכב עולה על המתקן (economy.buyTune · install.js).
// מה שכבר נקנה לרכב הזה — "שלי", ומחליפים אותו חינם.
//   ctx.api('ui').tuneHall({ tab }) → true אם נפתח. הנתונים: economy.tuneView / tuneQuote / buyTune / saveDesign, vehicles.stickers / stickerPlaces
// מקשים: חצים — לעבור בין הכרטיסים (רואים מיד על הרכב) · F — להוסיף להזמנה או להוריד ממנה · רווח / Enter — לשלם ולהתקין · 1–4 — החלק · Q / R — הלשונית
// הקודמת / הבאה · C — הצבע הבא · G — הגודל · V — הקליפר, או מקום המדבקה · X — להפוך מדבקה · B — לפני / אחרי · E / Esc — לצאת. עכבר: גרירה מסובבת, גלגלת מקרבת
import { createSure } from '../sure.js';
import './carhall.css';
import './tunehall.css';
import { h, num, fmtMoney } from '../dom.js';
import { createNav } from '../nav.js';
import { iconEl } from '../icons.js';

const WASD = { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' }, PW = 352, PH = 212;
const GROUPS = [['look', 'מראה'], ['stk', 'מדבקות'], ['perf', 'ביצועים'], ['kits', 'ערכות ועיצובים']];
const PF_VIEW = { engine: 'front', brakes: 'wheel', grip: 'wheel', nitro: 'back' }, PF_KEY = { engine: 'e', brakes: 'b', grip: 'g', nitro: 'n' };
const PF_SEE = { engine: ['', 'יותר כוח. מבחוץ עוד לא רואים', 'יותר כוח, ופתחי אוורור במכסה', 'הכי הרבה כוח, וכונס אוויר על המכסה'], brakes: ['', 'עוצר מוקדם יותר, קליפרים אדומים', 'קליפרים צהובים וגדולים', 'קליפרים כתומים של מירוץ'], grip: ['', 'פחות מחליק בפנייה', 'פס צהוב בדופן הצמיג', 'פס אדום בדופן הצמיג'], nitro: ['', 'ניטרו ראשון, פיות כחולות', 'חזק יותר, ולזמן ארוך יותר', 'הניטרו החזק ביותר'] };
const PLACE = { doors: ['שתי הדלתות', 'right'], hood: ['מכסה המנוע', 'hood'], doorR: ['דלת ימין', 'right'], doorL: ['דלת שמאל', 'left'], fenderR: ['כנף ימין', 'wingR'], fenderL: ['כנף שמאל', 'wingL'], roof: ['גג', 'roof'], trunk: ['תא המטען', 'trunk'], rear: ['שמשה אחורית', 'glass'] };
const SIZES = [[1, 'קטן'], [2, 'רגיל'], [3, 'גדול'], [4, 'ענק']], STK_COLORS = [['#f1f1ee', 'לבן'], ['#15181c', 'שחור'], ['#f5b700', 'צהוב טורבו'], ['#c8312b', 'אדום'], ['#e06a1a', 'כתום'], ['#2f7fd1', 'כחול'], ['#2aa6b8', 'טורקיז'], ['#1f8a70', 'ירוק'], ['#6b4c8a', 'סגול'], ['#aeb4ba', 'כסף'], ['#d3a02c', 'זהב']];
const J = JSON.stringify, low = (s) => String(s || '').toLowerCase();

export function createTuneHall(U, ctx) {
  const root = h('div', { class: 'carhall tune' }), nav = createNav();
  let kept = null; // ההזמנה שמחכה למוסך
  const S = { on: false, tab: 'rim', V: null, order: {}, perf: new Set(), cur: null, pick: {}, before: false, text: '', t: 0, cash: null, bigT: 0, cat: 'bolt', draft: null, edit: -1 }, E = {}, cards = new Map();
  let photo = null, seen = null, SK = null, sizer = null;
  const eco = (fn, ...a) => U.api('economy', fn, ...a);

  // ---------- הנתונים ----------
  function read() {
    S.V = eco('tuneView') || { car: null, parts: [], reason: 'המוסך לא זמין כרגע' };
    const gv = eco('garageView') || {}, info = S.V.car && U.api('vehicles', 'spec', S.V.car.type), V = S.V;
    S.ups = !V.car || V.car.type === 'bicycle' || !info || info.kind === 'boat' ? [] : gv.upgrades || [];
    S.look = [...(V.parts.length ? [{ id: 'paint', name: 'צבע' }] : []), ...V.parts.map((p) => ({ id: p.id, name: p.name }))];
    S.tabs = [...S.look, ...(V.stickers ? [{ id: 'stk', name: 'מדבקות' }] : []), ...(S.ups.length ? [{ id: 'perf', name: 'ביצועים' }] : []), ...(V.parts.length ? [{ id: 'kits', name: 'ערכות' }] : [])];
    if (!S.tabs.some((t) => t.id === S.tab)) S.tab = S.tabs.length ? (S.tabs.some((t) => t.id === 'rim') ? 'rim' : S.tabs[0].id) : 'rim';
  }
  const group = (t = S.tab) => (['stk', 'perf', 'kits'].includes(t) ? t : 'look');
  const part = (id = S.tab) => S.V.parts.find((p) => p.id === id), st = () => S.V.style || {};
  const cKey = (id) => (id === 'rim' ? 'rimC' : id === 'wrap' ? 'wrapC' : null);
  const val = (k, d) => (k in S.pick ? S.pick[k] : k in S.order ? S.order[k] : st()[k] || d);
  const colorOf = (id) => val(cKey(id), id === 'rim' ? 'silver' : S.V.wrapColors.map((c) => c[0]).find((c) => c !== low(S.V.car.color)));
  const stickers = () => S.order.stk || st().stk || [];
  const places = () => (S.V.car && U.api('vehicles', 'stickerPlaces', S.V.car.type)) || ['doors', 'hood'];

  // מה כרטיס עושה, כהזמנה: { rim: 'mesh', rimC: 'black' }
  function sel(c) {
    if (c.part === 'paint') return { paint: c.id }; if (c.part === 'kits') return c.order || {}; if (c.part === 'stk') return S.draft && S.edit < 0 && stickers().length < S.V.stkMax ? { stk: [...stickers(), S.draft] } : {};
    const k = cKey(c.part), o = { [c.part]: c.id === '__none' ? null : c.id === '__own' ? S.text || null : c.id }; if (k && c.id !== '__none') o[k] = colorOf(c.part);
    if (c.part === 'rim' && S.V.rimSizes.length) o.rimS = c.id === '__none' ? null : val('rimS', '') || null; return o;
  }
  /** מה רואים: מה שמותקן, ועליו ההזמנה, ועליה מה שהסימון עומד עליו. paint — בנפרד */
  function look(extra, order = S.order, perf = S.perf) {
    const x = extra && extra.part !== 'perf' ? sel(extra) : null, o = { ...st(), ...order, ...x }, pf = { ...((S.V.car.custom || {}).pf || { e: 0, b: 0, g: 0, n: 0 }) };
    if (extra && extra.part === 'rim' && S.V.calipers) { const c = val('calC', null); if (c) o.calC = c; else delete o.calC; }
    const list = new Set(perf); if (extra && extra.part === 'perf' && !extra.max) list.add(extra.id); for (const p of list) pf[PF_KEY[p]] = Math.min(3, (pf[PF_KEY[p]] || 0) + 1);
    const rf = x && 'roof' in x ? x : order; if ('roof' in rf && (!rf.roof || rf.roof === 'black')) delete o.roofC; if (!o.rim) { delete o.rimC; delete o.rimS; } if (!o.wrap) delete o.wrapC;
    delete o.paint; delete o.kit; if (o.stk && !o.stk.length) delete o.stk; for (const k of Object.keys(o)) if (o[k] == null) delete o[k]; o.pf = pf; return o;
  }
  const paintOf = (extra, order = S.order) => (extra && sel(extra).paint) || order.paint || S.V.car.color;
  function same(c) {
    if (c.part === 'perf' || c.part === 'kits' || c.part === 'stk') return false; if (c.part === 'paint') return low(c.id) === low(S.V.car.color);
    const s = st(), o = sel(c), k = cKey(c.part); return (o[c.part] || null) === (s[c.part] || (c.part === 'roof' && s.roofC ? '__paint' : null)) && (!k || !o[c.part] || o[k] === s[k]) && (c.part !== 'rim' || !o.rim || (o.rimS || null) === (s.rimS || null));
  }
  const ordered = (c) => (c.part === 'perf' ? S.perf.has(c.id) : c.part === 'stk' ? false : c.part === 'kits' ? !!c.order && S.order.kit === c.order.kit && S.from === c.id : c.part === 'paint' ? low(S.order.paint) === low(c.id) : c.part in S.order && (S.order[c.part] || null) === (sel(c)[c.part] || null));
  const quote = (order = S.order, perf = S.perf) => eco('tuneQuote', order, [...perf]) || { price: 0, lines: [], ok: false, reason: 'המוסך לא זמין' };
  // מה קונים עכשיו: ההזמנה; ובלי הזמנה — מה שמסומן, עם הגודל והקליפר שנבחרו
  function basket() {
    if (Object.keys(S.order).length || S.perf.size) return { order: S.order, perf: S.perf }; const c = S.cur; if (!c) return { order: {}, perf: new Set() }; if (c.part === 'perf') return { order: {}, perf: new Set(c.max ? [] : [c.id]) };
    const o = same(c) || (c.id === '__none' && !st()[c.part]) ? {} : { ...sel(c) }; if (c.part === 'rim' && 'calC' in S.pick && (S.pick.calC || null) !== (st().calC || null)) o.calC = S.pick.calC; return { order: o, perf: new Set() };
  }

  // ---------- המסך ----------
  function open(o = {}) {
    sure.off(); if (S.on) close(true); SK = SK || U.api('vehicles', 'stickers') || null;
    Object.assign(S, { on: true, tab: o.tab || 'rim', order: {}, perf: new Set(), pick: {}, cur: null, before: false, text: '', t: performance.now(), cash: null, o, draft: null, edit: -1, from: null, view: null }); read(); if (kept && S.V.car && kept.id === S.V.car.id) { S.order = kept.order; S.perf = new Set(kept.perf); } kept = null;
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* */ }
    const key = (t) => h('span', { class: 'keycap', text: t }), btn = (cls, f, ...k) => h('div', { class: cls + ' tc-interactive', role: 'button', on: { click: f } }, ...k);
    E.groups = h('div', { class: 'tn-groups' }); E.chips = h('div', { class: 'tn-tabs' }); E.opts = h('div', { class: 'tn-opts' }); E.grid = h('div', { class: 'tn-strip' }); E.cash = h('div', { class: 'ch-cash' }); E.worth = h('div', { class: 'tn-worth' });
    E.list = h('div', { class: 'tn-list', on: { wheel: (e) => { e.stopPropagation(); E.list.scrollLeft -= (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : -e.deltaX) * (getComputedStyle(E.list).direction === 'rtl' ? 1 : -1); } } }, E.grid);
    E.big = h('canvas', { class: 'ch-big', width: 1360, height: 560 }); E.wait = h('span', { class: 'ch-wait', text: 'מביאים את הרכב…' }); E.tag = btn('th-tag', () => flip()); E.info = h('div', { class: 'tn-info' }); E.cart = h('div', { class: 'tn-cart' }); E.msg = h('div', { class: 'ch-msg' });
    E.add = btn('th-add', () => toggle()); E.buy = btn('ch-buy', () => pay());
    E.input = h('input', { class: 'th-input tc-interactive', type: 'text', dir: 'auto', on: { input: typed, keydown: (e) => { e.stopPropagation(); if (['Enter', 'Escape', 'ArrowUp', 'NumpadEnter'].includes(e.code)) { e.preventDefault(); E.input.blur(); } } } });
    const stage = h('div', { class: 'tn-stage' }, E.big, E.wait, E.tag, E.info, E.cart, E.msg); let drag = null;
    stage.addEventListener('pointerdown', (e) => { if (e.target === E.big) { drag = e.clientX; stage.setPointerCapture(e.pointerId); } }); stage.addEventListener('pointermove', (e) => { if (drag != null && photo) { photo.nudge((e.clientX - drag) * 0.009); drag = e.clientX; } }); for (const t of ['pointerup', 'pointercancel']) stage.addEventListener(t, () => { drag = null; });
    stage.addEventListener('wheel', (e) => { e.stopPropagation(); if (photo) photo.zoom(e.deltaY > 0 ? 0.9 : 1.11); }, { passive: true });
    root.replaceChildren(
      h('header', null, h('div', { class: 'tt' }, h('small', { text: 'המוסך של טורבו' }), h('h2', { text: S.V.car ? S.V.car.name : 'שדרוגים' })), E.groups, E.worth, E.cash, btn('ch-exit', () => close(), key('E'), 'לצאת')),
      stage, h('div', { class: 'tn-low' }, E.chips, E.opts, E.list),
      h('footer', null, h('span', null, key('◀▶'), ' לראות על הרכב'), h('span', null, key('F'), ' להזמנה'), h('span', null, key('רווח'), ' להתקין'), h('span', null, key('B'), ' לפני / אחרי'), h('span', null, key('Q'), key('R'), ' לשונית'), h('span', null, key('1–4'), ' חלק'), h('span', { class: 'm' }, 'גרירה מסובבת, גלגלת מקרבת')));
    root.classList.add('on'); U.rootEl.classList.add('hall'); U.api('render', 'hideWorld', true);
    // הקנבס באותו יחס של הבמה: הגובה שלה משתנה בין הלשוניות
    const fit = () => { const r = stage.getBoundingClientRect(); if (!r.width || !r.height) return; const w = Math.round(Math.min(1500, r.width) / 4) * 4, H = Math.round((w * r.height) / r.width / 2) * 2; if (E.big.width !== w || E.big.height !== H) { const was = document.createElement('canvas'); was.width = E.big.width; was.height = E.big.height; was.getContext('2d').drawImage(E.big, 0, 0); E.big.width = w; E.big.height = H; E.big.dataset.free = (1 - Math.min(0.2, (E.cart.offsetWidth || 350) * 0.5 / r.width)).toFixed(3); /* הרכב מעט שמאלה, שהסל לא יכסה גלגל */ E.big.getContext('2d').drawImage(was, 0, 0, w, H); } };
    if (sizer) sizer.disconnect(); sizer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit); if (sizer) sizer.observe(stage); fit();
    seen = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((q) => { for (const e of q) { const c = e.target._c; if (!c) continue; c.cv.dataset.seen = e.isIntersecting ? '1' : ''; if (e.isIntersecting) shoot(c); } }, { root: E.list, rootMargin: '0px 900px' });
    photo = U.api('vehicles', 'photo') || null; if (photo) photo.warm(); setTab(S.tab); money(); U.emit('ui:tune', { open: true });
    return true;
  }
  function close(silent) {
    if (!S.on) return false;
    S.on = false; clearTimeout(S.bigT); root.classList.remove('on'); U.rootEl.classList.remove('hall'); U.api('render', 'hideWorld', false); if (seen) seen.disconnect(); if (sizer) sizer.disconnect(); seen = sizer = null; if (photo) photo.drop();
    nav.setScope(null); cards.clear(); root.replaceChildren(); S.cur = null; if (!silent) U.emit('ui:tune', { open: false });
    return true;
  }
  const isText = () => S.tab === 'stk' && live() && live().k === 'text';
  const clean = (s) => (isText() ? String(s).replace(/[^0-9A-Za-zא-ת\-!?.'"&# ]/g, '').replace(/ {2,}/g, ' ').slice(0, 14) : String(s).toUpperCase().replace(/[^0-9A-Zא-ת\- ]/g, '').replace(/ {2,}/g, ' ').slice(0, 8));
  let typing = false;
  function typed() { typing = true; try { typedNow(); } finally { typing = false; } }
  function typedNow() {
    const v = clean(E.input.value); if (E.input.value !== v) E.input.value = v;
    if (S.naming) { S.name = v; return; }
    if (isText()) { edit({ t: v }); return; }
    S.text = v; if (S.cur && S.cur.id === '__own') { if ('plate' in S.order) S.order.plate = S.text || null; refresh(); big(60); }
  }

  // ---------- לשוניות וכרטיסים ----------
  function chips() {
    const g = group(), dot = (on) => (on ? h('span', { class: 'th-dot' }) : null), inOrder = (id) => (id === 'perf' ? S.perf.size > 0 : id === 'kits' ? !!S.from : id === 'rim' ? 'rim' in S.order || 'calC' in S.order || 'rimS' in S.order : id in S.order);
    E.groups.replaceChildren(...GROUPS.filter(([id]) => S.tabs.some((t) => group(t.id) === id)).map(([id, name]) => h('button', { class: 'tn-group tc-interactive' + (g === id ? ' on' : ''), type: 'button', data: { group: id }, on: { click: () => goGroup(id) } }, h('span', { class: 'n', text: String(GROUPS.findIndex((q) => q[0] === id) + 1) }), name, dot(id === 'look' ? S.look.some((t) => inOrder(t.id)) : inOrder(id)))));
    const L = g === 'look' ? S.look.map((t) => [t.id, t.name, S.tab === t.id, () => setTab(t.id), inOrder(t.id)]) : g === 'stk' ? ((SK && SK.cats) || []).map(([id, name]) => [id, name, S.cat === id, () => { S.cat = id; S.edit = -1; S.draft = null; setTab('stk'); }, false]) : [];
    E.chips.replaceChildren(...L.map(([id, name, on, f, d]) => h('button', { class: 'tn-tab tc-interactive' + (on ? ' on' : ''), type: 'button', data: { tab: id }, on: { click: f } }, name, dot(d)))); E.chips.classList.toggle('off', !L.length);
  }
  const goGroup = (id) => { if (group() !== id) setTab(id === 'look' ? S.lastLook || 'rim' : id); };
  function options() {
    const V = S.V; if (S.tab === 'perf') return S.ups.map((u) => { const n = u.next; return { part: 'perf', id: u.part, name: u.name + (n ? ' · רמה ' + n.level : ''), desc: n ? PF_SEE[u.part][n.level] : u.desc, price: n ? n.price : 0, level: u.level, max: u.level >= u.max, reason: n && n.reason && n.reason !== 'אין מספיק כסף' ? n.reason : null, view: PF_VIEW[u.part] }; });
    if (S.tab === 'paint') return V.paints.map((c) => ({ part: 'paint', id: c.hex, name: c.name, desc: c.special ? c.note || 'צבע מיוחד' : '', price: c.price, own: c.own, reason: c.own ? null : c.locked ? c.reason : null, view: 'whole', hex: c.hex }));
    if (S.tab === 'stk') return ((SK && SK.list) || []).filter((q) => q.cat === S.cat).map((q) => { const own = q.id === 'text' ? false : V.ownStk.includes(q.id); return { part: 'stk', id: q.id, name: q.name, desc: '', price: own ? 0 : q.price, own, view: 'side', d: q }; });
    if (S.tab === 'kits') return [...V.kits.map((k) => ({ part: 'kits', id: 'k_' + k.id, name: 'ערכת ' + k.name, desc: k.desc, order: k.order, price: quote(k.order, new Set()).price, view: 'whole', kit: true })), ...V.designs.map((d) => ({ part: 'kits', id: 'd_' + d.i, name: d.name, desc: 'העיצוב שלי', order: d.order, price: quote(d.order, new Set()).price, view: 'whole', design: d.i })), { part: 'kits', id: '__save', name: 'לשמור את העיצוב', desc: 'ולהחיל על כל רכב שלך', order: null, price: 0, view: 'whole', save: true }];
    const p = part(); if (!p) return []; const L = p.options.map((o) => ({ ...o, part: p.id, view: p.view }));
    if (p.id === 'plate') { if (p.on && !L.some((o) => o.id === p.on)) L.unshift({ part: 'plate', id: p.on, name: p.on, desc: 'הלוחית שלך עכשיו', price: 0, own: true, view: p.view }); L.push({ part: 'plate', id: '__own', name: 'לכתוב בעצמך', desc: 'F, ומקלידים: עברית, אנגלית וספרות', price: V.platePrice, view: p.view }); }
    return [{ part: p.id, id: '__none', name: p.none, desc: 'כמו מהמפעל', price: 0, own: true, view: p.view }, ...L];
  }
  function setTab(id) {
    if (S.tab !== id) { S.pick = {}; S.view = null; S.naming = false; } S.tab = id; if (group() === 'look') S.lastLook = id; root.dataset.group = group(); root.dataset.tab = id; cards.clear(); if (seen) seen.disconnect(); chips(); S.L = options();
    E.grid.replaceChildren(...S.L.map((o) => { const cv = h('canvas', { width: PW, height: PH }), el = h('button', { class: 'ch-card', type: 'button', data: { nav: '1', opt: String(o.id) } }), c = { o, el, cv, k: '' }; el._c = c; el.addEventListener('click', () => { const again = S.cur === c.o; nav.focus(el); if (again) toggle(); else pick(c.o); }); cards.set(o.id, c); if (seen) seen.observe(el); return el; }));
    if (!S.L.length) E.grid.append(h('div', { class: 'ch-none' }, iconEl('car', 46, '#8ea2b2', 'ico', 1.8), h('b', { text: S.V.reason || 'אין כאן מה להתקין' })));
    E.list.scrollLeft = 0; const at = S.L.find((o) => ordered(o)) || S.L.find((o) => o.part !== 'perf' && same(o)) || S.L[0] || null;
    nav.setScope(E.grid, at ? cards.get(at.id).el : false); refresh(); pick(at); if (!seen) for (const c of cards.values()) shoot(c);
  }
  const step = (d) => { const i = S.tabs.findIndex((t) => t.id === S.tab); if (S.tabs.length) setTab(S.tabs[(i + d + S.tabs.length) % S.tabs.length].id); };

  // הכרטיס: הרכב שלך כמו שהוא עכשיו, ועליו רק החלק הזה. מדבקות וצבעים — ציור, מיד
  function shoot(c) {
    const o = c.o; if (!S.on || !S.V.car || c.k === 'art') return;
    if (o.part === 'stk') { const g = c.cv.getContext('2d'); g.fillStyle = S.V.car.color; g.fillRect(0, 0, PW, PH); const sh = g.createLinearGradient(0, 0, 0, PH); sh.addColorStop(0, 'rgba(255,255,255,.28)'); sh.addColorStop(0.45, 'rgba(255,255,255,.04)'); sh.addColorStop(1, 'rgba(0,0,0,.26)'); g.fillStyle = sh; g.fillRect(0, 0, PW, PH); const q = { k: o.id, c: draftColor(o.d), t: S.stkText || 'הטקסט שלי' }, a = SK.aspect(q), H = Math.min(PH * 0.78, (PW * 0.86) / a), W = H * a; g.save(); g.translate((PW - W) / 2, (PH - H) / 2); const done = SK.draw(g, W, H, q, () => { c.k = ''; if (S.on && c.el.isConnected) shoot(c); }); g.restore(); if (done) c.k = 'art'; c.el.classList.add('ready'); return; }
    if (o.part === 'paint' || o.save || !photo) return; const q = { type: S.V.car.type, color: paintOf(o, {}), custom: look(o, {}, new Set()), view: o.part === 'kits' ? 'whole' : o.view }, k = J(q); if (c.k === k) return; c.k = k;
    photo.shot(q, c.cv).then((ok) => { if (ok && c.k === k) c.el.classList.add('ready'); else if (c.k === k) c.k = ''; });
  }
  function card(c) {
    const o = c.o, mine = o.part === 'perf' ? o.max : same(o), add = ordered(o), lock = !!o.reason, poor = !mine && o.price > U.money(), n = o.part === 'stk' ? stickers().filter((q) => q.k === o.id).length : 0;
    c.el.className = 'ch-card tc-interactive' + (c.el.classList.contains('ready') ? ' ready' : '') + (mine ? ' own' : '') + (lock ? ' lock' : '') + (poor ? ' poor' : '') + (add ? ' add' : '') + (c.el === nav.current() ? ' focus' : '') + (o.goal ? ' gold' : '');
    c.el.replaceChildren(...[h('span', { class: 'pic' + (o.hex ? ' hex' : ''), ...(o.hex ? { style: { background: `radial-gradient(120% 90% at 30% 18%, rgba(255,255,255,.55), rgba(255,255,255,0) 42%), linear-gradient(160deg, ${o.hex} 30%, color-mix(in srgb, ${o.hex} 62%, #000))` } } : null) }, o.save ? iconEl('save', 74, '#ffd766', 'ico', 1.7) : o.hex ? null : c.cv, o.save || o.hex || o.part === 'stk' ? null : h('span', { class: 'sk' }, iconEl(o.part === 'rim' ? 'wheel' : 'car', o.part === 'rim' ? 78 : 84, '#6f8597', 'ico', 1.5)), add ? h('span', { class: 'cat th-in' }, iconEl('check', 15, '#1b1503', 'ico', 3), 'בהזמנה') : n ? h('span', { class: 'cat', text: n > 1 ? n + ' על הרכב' : 'על הרכב' }) : o.goal ? h('span', { class: 'cat star' }, iconEl('star', 14, '#1b1503', 'ico', 2.4), 'מיוחד') : null, o.part === 'perf' ? h('span', { class: 'th-lv' }, ...[1, 2, 3].map((i) => h('i', { class: i <= o.level ? 'on' : i === o.level + 1 && add ? 'nx' : '' }))) : null),
      h('b', { text: o.name }), lock || o.part === 'perf' || o.part === 'kits' ? h('small', { text: lock ? o.reason : o.desc || '' }) : null,
      mine ? h('span', { class: 'st' }, iconEl('check', 16, '#8fd8ac', 'ico', 2.8), o.part === 'perf' ? 'ברמה המרבית' : o.id === '__none' ? 'כך הוא עכשיו' : 'מותקן') : lock ? h('span', { class: 'pr' }, num(fmtMoney(o.price)), iconEl('lock', 17, '#f0c26a', 'ico', 2.4)) : h('span', { class: 'pr' }, o.save ? h('span', { text: 'חינם' }) : o.own && o.id !== '__none' ? h('span', { class: 'free', text: 'שלי · חינם' }) : o.price > 0 ? num(fmtMoney(o.price)) : h('span', { class: 'free', text: 'חינם' }))].filter(Boolean));
  }
  function refresh() { for (const c of cards.values()) card(c); chips(); opts(); info(); }
  function pick(o) {
    S.cur = o || null; S.before = false; if (o && o.part === 'stk') { S.edit = -1; const d = o.d, was = S.draft || {}; S.draft = { k: o.id, p: places().includes(was.p) ? was.p : places()[0], s: was.s || 2, c: draftColor(d), ...(was.f ? { f: 1 } : {}), ...(o.id === 'text' ? { t: S.stkText || 'הטקסט שלי' } : {}) }; }
    for (const c of cards.values()) c.el.classList.toggle('focus', c.o === o); opts(); info(); big(140);
  }

  // ---------- הרכב הגדול ----------
  const changed = () => !!S.V.car && (J(look(S.cur)) !== J(look(null, {}, new Set())) || low(paintOf(S.cur)) !== low(S.V.car.color));
  function big(wait = 0) {
    clearTimeout(S.bigT); if (!photo || !S.V.car) return; const car = S.V.car, ch = changed();
    E.tag.replaceChildren(!ch ? (car.id ? 'הרכב שלך' : 'הרכב הזה') : S.before ? 'לפני' : 'אחרי', ch ? h('span', { class: 'keycap', text: 'B' }) : ''); E.tag.className = 'th-tag tc-interactive' + (ch && !S.before ? ' new' : '');
    S.bigT = setTimeout(() => { if (!S.on) return; const q = S.tab === 'stk' ? live() : null, view = q ? (PLACE[q.p] || PLACE.doors)[1] : S.cur ? S.cur.view : 'side', base = look(null, {}, new Set()); photo.turn({ type: car.type, color: S.before ? car.color : paintOf(S.cur), custom: S.before ? base : look(S.cur), look: view }, E.big); }, ctx.sync ? 0 : wait);
  }
  function flip() { if (!changed()) return; S.before = !S.before; big(); }

  // ---------- שורת האפשרויות: צבע, גודל, קליפר; ובמדבקות — מקום, גודל, צבע, היפוך והזזה ----------
  const seg = (label, key, L, on, f) => h('div', { class: 'tn-seg' }, h('span', { class: 'lb' }, key ? h('span', { class: 'keycap', text: key }) : null, label), ...L.map(([id, name]) => h('button', { class: 'tn-b tc-interactive' + (id === on ? ' on' : ''), type: 'button', data: { v: String(id) }, on: { click: () => f(id) } }, name)));
  const dots = (label, key, L, on, f) => h('div', { class: 'tn-seg col' }, h('span', { class: 'lb' }, key ? h('span', { class: 'keycap', text: key }) : null, label), ...L.map(([id, name, hex]) => h('button', { class: 'th-sw tc-interactive' + (id === on ? ' on' : '') + (hex ? '' : ' no'), type: 'button', title: name, 'aria-label': name, style: hex ? { background: hex } : {}, data: { col: String(id) }, on: { click: () => f(id) } })), h('span', { class: 'nm', text: (L.find((c) => c[0] === on) || [])[1] || '' }));
  function opts() {
    const o = S.cur, V = S.V, R = [], had = document.activeElement === E.input; /* לפני שהשדה עובר לשורה החדשה */ if (!V.car || !o) { E.opts.replaceChildren(); return; }
    if (S.tab === 'rim' && o.id !== '__none') { R.push(dots('צבע', 'C', V.rimColors, colorOf('rim'), setColor)); if (V.rimSizes.length) R.push(seg('גודל', 'G', V.rimSizes, val('rimS', '') || '', setSize)); }
    if (S.tab === 'rim' && V.calipers) R.push(dots('קליפר', 'V', [[null, 'של המפעל', null], ...V.calipers.colors], val('calC', null) || null, setCal));
    if (S.tab === 'wrap' && o.id !== '__none') R.push(dots('צבע', 'C', V.wrapColors.map(([c, n]) => [c, n, c]), colorOf('wrap'), setColor));
    if (S.tab === 'plate' && o.id === '__own') { inputFor(S.text, 8, 'עד 8 אותיות וספרות', true); R.push(h('div', { class: 'tn-seg' }, h('span', { class: 'lb', text: 'הכיתוב' }), E.input)); }
    if (S.naming) { inputFor(S.name || '', 14, 'שם לעיצוב'); R.push(h('div', { class: 'tn-seg' }, h('span', { class: 'lb', text: 'שם לעיצוב' }), E.input, h('button', { class: 'tn-b tc-interactive on', type: 'button', on: { click: saveNow } }, 'לשמור'))); }
    if (S.tab === 'stk') {
      const q = live(); if (q) {
        if (q.k === 'text') { inputFor(q.t === 'הטקסט שלי' ? '' : q.t || '', 14, 'מה לכתוב? עד 14 אותיות'); R.push(h('div', { class: 'tn-seg' }, h('span', { class: 'lb', text: 'הטקסט' }), E.input)); }
        R.push(seg('מקום', 'V', places().map((p) => [p, PLACE[p][0]]), q.p, (p) => edit({ p, x: 0, y: 0 }))); R.push(seg('גודל', 'G', SIZES, q.s, (s) => edit({ s })));
        const d = SK.list.find((z) => z.id === q.k); if (d && d.tint) R.push(dots('צבע', 'C', STK_COLORS.map(([c, n]) => [c, n, c]), q.c, setColor));
        const mv = (t, x, y) => h('button', { class: 'tn-b ar tc-interactive', type: 'button', title: 'להזיז', 'aria-label': 'להזיז', on: { click: () => edit({ x: cl((q.x || 0) + x), y: cl((q.y || 0) + y) }) } }, t); R.push(h('div', { class: 'tn-seg' }, h('span', { class: 'lb', text: 'להזיז' }), mv('▶', 0.2, 0), mv('◀', -0.2, 0), mv('▲', 0, 0.25), mv('▼', 0, -0.25), h('button', { class: 'tn-b tc-interactive' + (q.f ? ' on' : ''), type: 'button', on: { click: () => edit({ f: q.f ? 0 : 1 }) } }, h('span', { class: 'keycap', text: 'X' }), ' הפוך')));
      }
    }
    E.opts.replaceChildren(...R); E.opts.classList.toggle('off', !R.length); if (had && E.input.isConnected) E.input.focus();
  }
  function inputFor(v, max, ph, plate) { E.input.maxLength = max; E.input.placeholder = ph; E.input.classList.toggle('plain', !plate); if (!typing) E.input.value = v; }
  const cl = (v) => Math.max(-1, Math.min(1, Math.round(v * 20) / 20));
  function reshoot() { for (const c of cards.values()) if (c.cv.dataset.seen === '1' || !seen) shoot(c); }
  function setColor(id) { const o = S.cur; if (S.tab === 'stk') { S.stkC = id; edit({ c: id }); for (const c of cards.values()) { c.k = ''; } reshoot(); return; } const k = o && cKey(o.part); if (!k) return; S.pick[k] = id; if (S.order[o.part]) S.order[k] = id; refresh(); big(); reshoot(); }
  function setSize(id) { S.pick.rimS = id; if (S.order.rim) S.order.rimS = id || null; refresh(); big(); }
  function setCal(id) { S.pick.calC = id; if ((id || null) === (st().calC || null)) delete S.order.calC; else S.order.calC = id; refresh(); big(); }
  const cyc = (L, on) => L[(L.findIndex((q) => q === on) + 1) % L.length];
  function nextColor() { const o = S.cur; if (S.tab === 'stk') { const q = live(); if (q) setColor(cyc(STK_COLORS.map((c) => c[0]), q.c)); return; } const k = o && cKey(o.part); if (!k || o.id === '__none') return; setColor(cyc((o.part === 'rim' ? S.V.rimColors : S.V.wrapColors).map((c) => c[0]), colorOf(o.part))); }

  // ---------- המדבקות ----------
  const draftColor = (d) => S.stkC || (d && d.c) || '#f1f1ee';
  /** המדבקה שעורכים: אחת מאלה שעל הרכב, או הטיוטה */
  const live = () => (S.edit >= 0 ? stickers()[S.edit] : S.draft);
  function edit(o) {
    const q = { ...live(), ...o }; for (const k of ['f', 'x', 'y']) if (!q[k]) delete q[k]; if (o.t != null) { S.stkText = o.t; q.t = o.t || 'הטקסט שלי'; }
    if (S.edit >= 0) { const L = stickers().slice(); L[S.edit] = q; S.order.stk = L; } else S.draft = q; refresh(); big(40);
  }
  function addSticker() {
    const L = stickers(); if (S.edit >= 0) { S.edit = -1; pick(S.cur); refresh(); return; } if (!S.draft) return; if (L.length >= S.V.stkMax) { say(`עד ${S.V.stkMax} מדבקות על רכב`, true); return; }
    if (S.draft.k === 'text' && !(S.stkText || '').trim()) { E.input.focus(); return; }
    S.order.stk = [...L, { ...S.draft }]; const P = places(), used = S.order.stk.map((q) => q.p); S.draft = { ...S.draft, p: P.find((p) => !used.includes(p) && !(p === 'doors' && (used.includes('doorL') || used.includes('doorR'))) && !((p === 'doorL' || p === 'doorR') && used.includes('doors'))) || P[0] }; delete S.draft.x; delete S.draft.y; refresh(); big();
  }
  function dropSticker(i) { const L = stickers().slice(); L.splice(i, 1); S.order.stk = L; if (J(L) === J(st().stk || [])) delete S.order.stk; S.edit = -1; refresh(); big(); }

  // ---------- הלוחות שעל הרכב: מה זה עושה, ומה בהזמנה ----------
  function info() {
    const o = S.cur, V = S.V, B = basket(), q = quote(B.order, B.perf), m = U.money(), left = m - q.price, perfTab = S.tab === 'perf', any = q.lines.length > 0, want = [...new Set([...S.perf, ...(perfTab && o && !o.max ? [o.id] : [])])], T = V.car && (perfTab || S.perf.size) ? eco('tuneStats', want) : null;
    const rows = []; if (T) {
      const a = T.before, b = T.after, R0 = a.run, R1 = b.run, line = (name, x, y, unit, up) => { const d = Math.abs(y - x) > 0.04; rows.push(h('div', { class: 'tn-num' + (d ? ' up' : '') }, h('span', { class: 'l', text: name }), h('span', { class: 'v' }, num(String(x)), d ? h('i', { text: '←' }) : null, d ? num(String(y), 'to') : null, h('small', { text: unit }))), h('div', { class: 'tn-bar' }, h('i', { style: { width: up(x) + '%' } }), d ? h('em', { style: { width: Math.max(0, up(y) - up(x)) + '%', insetInlineStart: up(x) + '%' } }) : null)); };
      if (R0 && R1) { line('תאוצה, 0 עד ' + R0.goal, R0.sec, R1.sec, 'שניות', (v) => Math.max(4, Math.min(100, 100 - (v / (R0.goal > 100 ? 22 : 15)) * 100))); line('בלימה מ-' + R0.goal, R0.stop, R1.stop, 'מטר', (v) => Math.max(4, Math.min(100, 100 - (v / (R0.goal > 100 ? 160 : 46)) * 100))); }
      line('מהירות מרבית', a.kmh, b.kmh, 'קמ"ש', (v) => Math.min(100, v / 3.6)); line('אחיזה', a.grip, b.grip, '', (v) => v); line('ניטרו', a.nitro, b.nitro, '', (v) => v);
    }
    E.info.replaceChildren(...[
      h('h3', { text: o ? (S.tab === 'stk' && S.edit >= 0 ? 'עריכת מדבקה' : o.id === '__own' && S.text ? S.text : o.name) : V.reason || '' }), o && (o.reason || o.desc) ? h('p', { class: o.reason ? 'lk' : '' }, o.reason ? iconEl('lock', 17, '#f0c26a', 'ico', 2.4) : null, h('span', { text: o.reason || o.desc })) : null, ...rows,
      !T && o && S.tab !== 'kits' ? h('p', { class: 'th-only', text: S.tab === 'stk' ? `עד ${V.stkMax || 6} מדבקות. מה שקנית נשאר שלך.` : 'משנה את המראה. חלק שקנית נשאר שלך, וההחלפה חינם.' }) : null, perfTab ? h('p', { class: 'th-only', text: 'נמדד על כביש ישר. עובד בכל הרכבים שלך.' }) : null, V.reason && !perfTab ? h('p', { class: 'lk' }, iconEl('lock', 17, '#f0c26a', 'ico', 2.4), h('span', { text: V.reason })) : null].filter(Boolean));
    const nm = (z) => (z.k === 'text' ? '"' + z.t + '"' : (SK.list.find((d) => d.id === z.k) || {}).name || z.k), sl = S.tab === 'stk' ? stickers() : [];
    E.cart.replaceChildren(...[
      sl.length ? h('div', { class: 'tn-sl' }, h('h4', null, 'על הרכב ', num(sl.length + '/' + V.stkMax)), ...sl.map((z, i) => h('div', { class: 'tn-si' + (S.edit === i ? ' on' : '') }, h('button', { class: 'nm tc-interactive', type: 'button', data: { stk: String(i) }, on: { click: () => { S.edit = S.edit === i ? -1 : i; refresh(); big(); } } }, h('b', { text: nm(z) }), h('small', { text: (PLACE[z.p] || [''])[0] })), h('button', { class: 'x tc-interactive', type: 'button', title: 'להוריד', 'aria-label': 'להוריד', data: { drop: String(i) }, on: { click: () => dropSticker(i) } }, '✕')))) : null,
      h('div', { class: 'grow' }),
      any ? h('ul', { class: 'th-order' }, ...q.lines.map((l) => h('li', null, h('span', { text: l.name }), l.price ? num((l.price < 0 ? '\u2212' : '') + fmtMoney(Math.abs(l.price)), l.price < 0 ? 'off' : '') : h('span', { class: 'free', text: l.own ? 'שלי' : 'חינם' })))) : null,
      any ? h('div', { class: 'ch-cost' + (left < 0 ? ' short' : '') }, num(fmtMoney(q.price), 'p'), h('span', null, ...(left < 0 ? ['חסרים לך ', num(fmtMoney(-left))] : ['יישאר לך ', num(fmtMoney(left))]))) : null,
      any && q.reason && q.reason !== 'אין מספיק כסף' && !(o && q.reason === o.reason) && q.reason !== V.reason ? h('p', { class: 'lk' }, iconEl('lock', 17, '#f0c26a', 'ico', 2.4), h('span', { text: q.reason })) : null, h('div', { class: 'th-acts' }, E.add, E.buy)].filter(Boolean));
    const add = o && ordered(o), can = o && !V.reason && !o.reason && !o.max && !(same(o) && !(o.part in S.order));
    E.add.className = 'th-add tc-interactive' + (can ? '' : ' off'); E.add.replaceChildren(h('span', { class: 'keycap', text: 'F' }), !o ? 'להוסיף' : o.save ? 'לשמור' : S.tab === 'stk' ? (S.edit >= 0 ? 'סיימתי לערוך' : 'להדביק') : o.id === '__own' && !S.text ? 'לכתוב' : add ? 'להוריד מההזמנה' : o.id === '__none' && st()[o.part] ? 'להוריד את החלק' : 'להוסיף');
    E.buy.className = 'ch-buy tc-interactive' + (q.ok || q.reason === AWAY ? '' : ' off'); E.buy.replaceChildren(h('span', { class: 'keycap', text: 'רווח' }), !any ? 'בחר חלק' : q.reason === AWAY ? 'לסמן את המוסך' : q.ok && sure.key === bill(q) ? `בטוח? לשלם ${fmtMoney(q.price)}` : q.ok ? 'להתקין' : left < 0 ? 'אין מספיק כסף' : 'להתקין');
    if (V.car && V.car.id) { const up = Math.round((Math.max(0, q.lines.filter((l) => !['engine', 'brakes', 'grip', 'nitro'].includes(l.part)).reduce((s, l) => s + l.price, 0)) * 0.8 + q.lines.filter((l) => ['engine', 'brakes', 'grip', 'nitro'].includes(l.part)).reduce((s, l) => s + l.price, 0) * 0.4) / 10) * 10; E.worth.replaceChildren(h('small', { text: 'ערך הרכב' }), num(fmtMoney(V.car.value)), up > 0 ? h('span', { class: 'up' }, '▲ ', num(fmtMoney(up))) : ''); }
  }
  const say = (t, bad) => { E.msg.textContent = t; E.msg.className = 'ch-msg'; void E.msg.offsetWidth; E.msg.className = 'ch-msg on' + (bad ? ' bad' : ''); };
  function saveNow() { const c = look(null), p = paintOf(null), n = eco('saveDesign', S.name || '', c, p); S.naming = false; E.input.blur(); if (!n) { say('אין עדיין מה לשמור', true); refresh(); return; } read(); setTab('kits'); say('נשמר: ' + n); }
  function toggle() {
    const o = S.cur; if (!o) return; if (o.save) { S.naming = true; S.name = ''; opts(); E.input.value = ''; E.input.focus(); return; } if (S.V.reason && o.part !== 'perf') { say(S.V.reason, true); return; } if (o.part === 'stk') { addSticker(); return; } if (o.reason) { say(o.reason, true); return; } if (o.max) { say('כבר ברמה המרבית', true); return; }
    if (o.id === '__own' && !S.text) { opts(); E.input.focus(); return; }
    if (o.part === 'perf') { if (S.perf.has(o.id)) S.perf.delete(o.id); else S.perf.add(o.id); refresh(); big(); return; }
    if (o.part === 'kits') { if (ordered(o)) { S.order = {}; S.from = null; } else { S.order = JSON.parse(J(o.order)); S.from = o.id; } S.pick = {}; refresh(); big(); return; }
    if (o.part === 'paint') { if (ordered(o) || same(o)) delete S.order.paint; else S.order.paint = o.id; refresh(); big(); return; }
    const k = cKey(o.part), off = [o.part, k, o.part === 'rim' ? 'rimS' : null].filter(Boolean); if (ordered(o) || same(o)) for (const q of off) delete S.order[q]; else { for (const q of off) delete S.order[q]; Object.assign(S.order, sel(o)); } delete S.order.kit;
    refresh(); big();
  }
  // רחוק מהמוסך: בוחרים בכל מקום, והכפתור מסמן את המוסך במפה. ההזמנה מחכה עד שמגיעים
  const AWAY = 'מתקינים במוסך של טורבו';
  function toGarage() { const p = U.poi && U.poi('garage_turbo'), B = basket(); if (!p) return; kept = { id: S.V.car.id, order: B.order, perf: [...B.perf] }; U.setGps({ x: p.x, z: p.z }, { user: true, label: 'המוסך של טורבו' }); close(); U.toast('המוסך מסומן במפה, וההזמנה מחכה שם', { kind: 'ok', icon: 'nav' }); }
  const sure = createSure(), bill = (q) => q.lines.map((l) => l.name).join('|'); // מעל ₪5,000: שאלת אישור אחת
  function pay() {
    if (performance.now() - S.t < 300) return; const B = basket(), q = quote(B.order, B.perf);
    if (q.reason === AWAY) { toGarage(); return; }
    if (!q.ok) { say(q.reason === 'אין מספיק כסף' ? 'חסרים לך ' + fmtMoney(q.price - U.money()) : S.V.reason || q.reason, true); return; }
    if (!sure.ask(bill(q), q.price)) { info(); say('קנייה גדולה: רווח כדי לאשר', false); return; }
    const names = [...new Set(q.lines.filter((l) => l.part !== 'kit').map((l) => l.name.replace(/^.*: /, '')))].slice(0, 5).join(', '), ok = eco('buyTune', B.order, { perf: [...B.perf], show: true, done: () => U.toast('הותקן: ' + names, { kind: 'ok', icon: 'check', ms: 5000 }) });
    if (!ok) { say('ההתקנה לא הצליחה, נסה שוב', true); return; }
    U.api('audio', 'play', 'cash', { volume: 0.6 }); U.emit('ui:tune-buy', { price: q.price }); close();
  }
  function money() { const m = U.money(); if (m === S.cash || !E.cash) return; const first = S.cash == null; S.cash = m; E.cash.replaceChildren('יש לך ', num(fmtMoney(m))); if (!first) { read(); refresh(); } }

  return {
    root, open, close, warm: () => { photo = U.api('vehicles', 'photo') || null; return photo ? photo.warm() : Promise.resolve(false); },
    get isOpen() { return S.on; }, tick() { if (S.on) money(); },
    key(code, e) {
      if (!S.on) return false; if (e && (e.ctrlKey || e.metaKey || e.altKey)) return false;
      const rep = !!(e && e.repeat), arrow = WASD[code] || (/^Arrow/.test(code) ? code : null), d = /^(?:Digit|Numpad)([1-4])$/.exec(code);
      if (arrow) { if (arrow === 'ArrowUp' || arrow === 'ArrowDown') { if (!rep) { if (group() === 'stk') { const L = SK.cats.map((q) => q[0]), i = L.indexOf(S.cat) + (arrow === 'ArrowDown' ? 1 : -1); S.cat = L[(i + L.length) % L.length]; S.edit = -1; setTab('stk'); } else step(arrow === 'ArrowDown' ? 1 : -1); } return true; } nav.key(arrow); const el = nav.current(), c = el && el._c; if (c && c.o !== S.cur) pick(c.o); return true; }
      if (d) { const g = !rep && GROUPS[Number(d[1]) - 1]; if (g && S.tabs.some((t) => group(t.id) === g[0])) goGroup(g[0]); return true; }
      if (code === 'KeyQ' || code === 'KeyR') { step(code === 'KeyQ' ? -1 : 1); return true; }
      if (code === 'KeyC') { if (!rep) nextColor(); return true; }
      if (code === 'KeyG') { if (!rep) { if (S.tab === 'stk' && live()) edit({ s: (live().s % 4) + 1 }); else if (S.tab === 'rim' && S.V.rimSizes.length && S.cur && S.cur.id !== '__none') setSize(cyc(S.V.rimSizes.map((q) => q[0]), val('rimS', '') || '')); } return true; }
      if (code === 'KeyV') { if (!rep) { if (S.tab === 'stk' && live()) edit({ p: cyc(places(), live().p), x: 0, y: 0 }); else if (S.tab === 'rim' && S.V.calipers) setCal(cyc([null, ...S.V.calipers.colors.map((c) => c[0])], val('calC', null) || null)); } return true; }
      if (code === 'KeyX') { if (!rep && S.tab === 'stk' && live()) edit({ f: live().f ? 0 : 1 }); return true; }
      if (code === 'Delete') { if (!rep && S.tab === 'stk') { if (S.edit >= 0) dropSticker(S.edit); else if (stickers().length) dropSticker(stickers().length - 1); } return true; }
      if (code === 'KeyB') { if (!rep) flip(); return true; }
      if (code === 'KeyF') { if (!rep && performance.now() - S.t > 250) toggle(); return true; }
      if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') { if (!rep) pay(); return true; }
      if (code === 'KeyE' || code === 'Escape' || code === 'Backspace') { if (!rep) { if (sure.off()) { info(); say(''); } else if (S.edit >= 0) { S.edit = -1; refresh(); big(); } else close(); } return true; }
      return !/^F\d+$/.test(code);
    },
    state: () => (S.on ? { tab: S.tab, group: group(), tabs: S.tabs.map((t) => t.id), ids: S.L.map((o) => o.id), cur: S.cur && { id: S.cur.id, price: S.cur.price, reason: S.cur.reason || null, own: !!S.cur.own }, order: JSON.parse(J(S.order)), perf: [...S.perf], color: S.cur && cKey(S.cur.part) ? colorOf(S.cur.part) : null, live: S.tab === 'stk' ? live() : null, edit: S.edit, places: places(), before: S.before, reason: S.V.reason, value: S.V.car && S.V.car.value, quote: quote(basket().order, basket().perf), msg: E.msg.textContent, ready: [...cards.values()].filter((c) => c.el.classList.contains('ready')).length, big: E.big.dataset.on === '1', bigCar: E.big.dataset.car || '', photo: photo ? photo.stats() : null } : null),
  };
}
