// מסך השדרוגים של המוסך (r8-tuning), על כל המסך: כל חלק מצולם על הרכב של השחקן עצמו (vehicles/photo.js), ובצד — הרכב עם כל מה שבחרת,
// "לפני" בפינה, המחיר, והביצועים לפני ואחרי. בוחרים כמה חלקים, משלמים פעם אחת, והרכב עולה על המתקן (economy.buyTune · install.js).
//   ctx.api('ui').tuneHall({ tab }) → true אם נפתח. הנתונים: economy.tuneView / tuneQuote / buyTune
// מקשים: חצים — חלק (רואים אותו מיד על הרכב) · F — להוסיף להזמנה או להוריד ממנה · רווח / Enter — לשלם ולהתקין · 1–9, 0 — הלשונית · Q / R — הלשונית
// הקודמת / הבאה · C — הצבע הבא (חישוקים, עטיפה) · B — לפני / אחרי · E / Esc — לצאת. עכבר: לחיצה מראה, לחיצה שנייה מוסיפה, גרירה מסובבת את הרכב
import { createSure } from '../sure.js';
import './carhall.css';
import './tunehall.css';
import { h, num, fmtMoney } from '../dom.js';
import { createNav } from '../nav.js';
import { iconEl } from '../icons.js';

const WASD = { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' }, PW = 352, PH = 212;
const STATS = [['speed', 'מהירות'], ['accel', 'תאוצה'], ['brake', 'בלימה'], ['grip', 'אחיזה'], ['nitro', 'ניטרו']];
const PF_VIEW = { engine: 'front', brakes: 'wheel', grip: 'wheel', nitro: 'back' }, PF_KEY = { engine: 'e', brakes: 'b', grip: 'g', nitro: 'n' };
const PF_SEE = { engine: ['', 'הכוח במנוע, מבחוץ עוד לא רואים', 'רואים: פתחי אוורור במכסה המנוע', 'רואים: כונס אוויר על המכסה'], brakes: ['', 'רואים: קליפרים אדומים', 'רואים: קליפרים צהובים וגדולים', 'רואים: קליפרים כתומים של מירוץ'], grip: ['', 'צמיגים חדשים, אותו מראה', 'רואים: פס צהוב בדופן הצמיג', 'רואים: פס אדום בדופן הצמיג'], nitro: ['', 'רואים: פיות אגזוז כחולות מחום, ובטנדר מכל', 'רואים: פיות כחולות, ובטנדר שני מכלים', 'רואים: פיות כחולות, ובטנדר שני מכלים'] };

export function createTuneHall(U, ctx) {
  const root = h('div', { class: 'carhall tune' }), nav = createNav();
  const S = { on: false, tab: 'rim', V: null, order: {}, perf: new Set(), cur: null, color: {}, before: false, text: '', t: 0, cash: null, bigT: 0 }, E = {}, cards = new Map();
  let photo = null, seen = null;
  const eco = (fn, ...a) => U.api('economy', fn, ...a);

  // ---------- הנתונים ----------
  function read() {
    S.V = eco('tuneView') || { car: null, parts: [], reason: 'המוסך לא זמין כרגע' };
    const gv = eco('garageView') || {}, info = S.V.car && U.api('vehicles', 'spec', S.V.car.type);
    S.ups = !S.V.car || S.V.car.type === 'bicycle' || !info || info.kind === 'boat' ? [] : gv.upgrades || [];
    S.tabs = [...S.V.parts.map((p) => ({ id: p.id, name: p.name })), ...(S.ups.length ? [{ id: 'perf', name: 'ביצועים' }] : [])];
    if (!S.tabs.some((t) => t.id === S.tab)) S.tab = S.tabs.length ? S.tabs[0].id : 'rim';
  }
  const part = (id = S.tab) => S.V.parts.find((p) => p.id === id);
  const colorKey = (id) => (id === 'rim' ? 'rimC' : id === 'wrap' ? 'wrapC' : null);
  const colorOf = (id) => S.color[id] || (id in S.order && S.order[colorKey(id)]) || S.V.style[colorKey(id)] || (id === 'rim' ? 'silver' : S.V.wrapColors.map((c) => c[0]).find((c) => c.toLowerCase() !== String(S.V.car.color).toLowerCase()));
  /** מה רואים: מה שמותקן, ועליו ההזמנה, ועליה מה שהסימון עומד עליו */
  function look(extra, order = S.order, perf = S.perf) {
    const o = { ...S.V.style, ...order, ...(extra && extra.part !== 'perf' ? sel(extra) : null) }, pf = { ...((S.V.car.custom || {}).pf || { e: 0, b: 0, g: 0, n: 0 }) };
    const list = new Set(perf); if (extra && extra.part === 'perf') list.add(extra.id); for (const p of list) pf[PF_KEY[p]] = Math.min(3, (pf[PF_KEY[p]] || 0) + 1);
    const rf = extra && extra.part === 'roof' ? sel(extra) : order; if ('roof' in rf && (!rf.roof || rf.roof === 'black')) delete o.roofC;
    for (const k of Object.keys(o)) if (o[k] == null) delete o[k]; o.pf = pf; return o;
  }
  // הבחירה של כרטיס כהזמנה: { rim: 'mesh', rimC: 'black' }
  function sel(c) { const k = colorKey(c.part), o = { [c.part]: c.id === '__none' ? null : c.id === '__own' ? S.text || null : c.id }; if (k && c.id !== '__none') o[k] = colorOf(c.part); return o; }
  function same(c) { const st = S.V.style, o = sel(c), k = colorKey(c.part); return c.part === 'perf' ? false : (o[c.part] || null) === (st[c.part] || (c.part === 'roof' && st.roofC ? '__paint' : null)) && (!k || !o[c.part] || o[k] === st[k]); }
  const ordered = (c) => (c.part === 'perf' ? S.perf.has(c.id) : c.part in S.order && (S.order[c.part] || null) === (sel(c)[c.part] || null));
  const quote = (order = S.order, perf = S.perf) => eco('tuneQuote', order, [...perf]) || { price: 0, lines: [], ok: false, reason: 'המוסך לא זמין' };
  // בלי הזמנה — רווח קונה את מה שמסומן עכשיו
  function basket() { if (Object.keys(S.order).length || S.perf.size) return { order: S.order, perf: S.perf }; const c = S.cur; if (!c || same(c) || (c.part !== 'perf' && c.id === '__none' && !S.V.style[c.part])) return { order: {}, perf: new Set() }; return c.part === 'perf' ? { order: {}, perf: new Set([c.id]) } : { order: sel(c), perf: new Set() }; }

  // ---------- המסך ----------
  function open(o = {}) {
    sure.off(); if (S.on) close(true);
    S.on = true; S.tab = o.tab || 'rim'; S.order = {}; S.perf = new Set(); S.color = {}; S.cur = null; S.before = false; S.text = ''; S.t = performance.now(); S.cash = null; S.o = o; read();
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* */ }
    const key = (t) => h('span', { class: 'keycap', text: t }), btn = (cls, f, ...k) => h('div', { class: cls + ' tc-interactive', role: 'button', on: { click: f } }, ...k);
    E.chips = h('div', { class: 'ch-chips' }); E.grid = h('div', { class: 'ch-grid' }); E.list = h('div', { class: 'ch-list', on: { wheel: (e) => e.stopPropagation() } }, E.grid); E.cash = h('div', { class: 'ch-cash' });
    E.big = h('canvas', { class: 'ch-big', width: 880, height: 520 }); E.wait = h('span', { class: 'ch-wait', text: 'מביאים את הרכב…' }); E.old = h('canvas', { width: PW, height: PH }); E.inset = btn('th-old', () => flip(), E.old, h('b', { text: 'לפני' })); E.tag = h('span', { class: 'th-tag' });
    E.colors = h('div', { class: 'th-colors' }); E.info = h('div', { class: 'ch-info' }); E.msg = h('div', { class: 'ch-msg' }); E.add = btn('th-add', () => toggle()); E.buy = btn('ch-buy', () => pay());
    E.input = h('input', { class: 'th-input tc-interactive', type: 'text', maxlength: '8', placeholder: 'עד 8 אותיות וספרות', dir: 'auto', on: { input: () => { S.text = clean(E.input.value); if (E.input.value !== S.text) E.input.value = S.text; if (S.cur && S.cur.id === '__own') { if ('plate' in S.order) S.order.plate = S.text || null; refresh(); big(60); } }, keydown: (e) => { e.stopPropagation(); if (e.code === 'Enter' || e.code === 'Escape' || e.code === 'ArrowUp') { e.preventDefault(); E.input.blur(); } } } });
    const stage = h('div', { class: 'ch-stage' }, E.big, E.wait, E.tag, E.inset); let drag = null;
    stage.addEventListener('pointerdown', (e) => { if (e.target === E.big) { drag = e.clientX; stage.setPointerCapture(e.pointerId); } }); stage.addEventListener('pointermove', (e) => { if (drag != null && photo) { photo.nudge((e.clientX - drag) * 0.011); drag = e.clientX; } }); for (const t of ['pointerup', 'pointercancel']) stage.addEventListener(t, () => { drag = null; });
    root.replaceChildren(
      h('header', null, h('div', { class: 'tt' }, h('small', { text: 'המוסך של טורבו' }), h('h2', { text: S.V.car ? 'שדרוגים: ' + S.V.car.name : 'שדרוגים' })), E.cash, btn('ch-exit', () => close(), key('E'), 'לצאת')),
      E.chips, h('div', { class: 'ch-in' }, E.list, h('aside', null, stage, E.colors, E.info, E.msg, h('div', { class: 'th-acts' }, E.add, E.buy))),
      h('footer', null, h('span', null, key('▲▼◀▶'), ' לראות על הרכב'), h('span', null, key('F'), ' להזמנה'), h('span', null, key('רווח'), ' להתקין'), h('span', null, key('B'), ' לפני / אחרי'), h('span', null, key('Q'), key('R'), ' לשונית')));
    root.classList.add('on'); U.rootEl.classList.add('hall'); U.api('render', 'hideWorld', true);
    seen = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((q) => { for (const e of q) { const c = e.target._c; if (!c) continue; c.cv.dataset.seen = e.isIntersecting ? '1' : ''; if (e.isIntersecting) shoot(c); } }, { root: E.list, rootMargin: '200px 0px' });
    photo = U.api('vehicles', 'photo') || null; if (photo) photo.warm(); setTab(S.tab); money(); U.emit('ui:tune', { open: true });
    return true;
  }
  function close(silent) {
    if (!S.on) return false;
    S.on = false; clearTimeout(S.bigT); root.classList.remove('on'); U.rootEl.classList.remove('hall'); U.api('render', 'hideWorld', false); if (seen) seen.disconnect(); seen = null; if (photo) photo.drop();
    nav.setScope(null); cards.clear(); root.replaceChildren(); S.cur = null; if (!silent) U.emit('ui:tune', { open: false });
    return true;
  }
  const clean = (s) => String(s).toUpperCase().replace(/[^0-9A-Zא-ת\- ]/g, '').replace(/ {2,}/g, ' ').slice(0, 8);

  function chips() {
    E.chips.replaceChildren(...S.tabs.map((t, i) => h('button', { class: 'ch-chip tc-interactive' + (S.tab === t.id ? ' on' : ''), type: 'button', data: { tab: t.id }, on: { click: () => setTab(t.id) } }, i < 10 ? h('span', { class: 'n', text: String((i + 1) % 10) }) : null, t.name,
      (t.id === 'perf' ? S.perf.size : t.id in S.order) ? h('span', { class: 'th-dot' }) : null)));
  }
  function options() {
    if (S.tab === 'perf') return S.ups.map((u) => { const n = u.next; return { part: 'perf', id: u.part, name: u.name + (n ? ' · ' + (n.title || '') : ''), desc: n ? PF_SEE[u.part][n.level] : u.desc, price: n ? n.price : 0, level: u.level, max: u.level >= u.max, reason: n && n.reason && n.reason !== 'אין מספיק כסף' ? n.reason : null, view: PF_VIEW[u.part] }; });
    const p = part(); if (!p) return [];
    const L = p.options.map((o) => ({ ...o, part: p.id, view: p.view }));
    if (p.id === 'plate') { if (p.on && !L.some((o) => o.id === p.on)) L.unshift({ part: 'plate', id: p.on, name: p.on, desc: 'הלוחית שלך עכשיו', price: S.V.platePrice, view: p.view }); L.push({ part: 'plate', id: '__own', name: 'לכתוב בעצמך', desc: 'F — ומקלידים: עברית, אנגלית וספרות', price: S.V.platePrice, view: p.view }); }
    return [{ part: p.id, id: '__none', name: p.none, desc: 'כמו מהמפעל', price: 0, view: p.view }, ...L];
  }
  function setTab(id) {
    S.tab = id; cards.clear(); if (seen) seen.disconnect(); chips(); S.L = options();
    E.grid.replaceChildren(...S.L.map((o) => { const cv = h('canvas', { width: PW, height: PH }), el = h('button', { class: 'ch-card', type: 'button', data: { nav: '1', opt: String(o.id) } }), c = { o, el, cv, k: '' }; el._c = c; el.addEventListener('click', () => { const again = S.cur === c.o; nav.focus(el); if (again) toggle(); else pick(c.o); }); cards.set(o.id, c); if (seen) seen.observe(el); return el; }));
    if (!S.L.length) E.grid.append(h('div', { class: 'ch-none' }, iconEl('car', 46, '#8ea2b2', 'ico', 1.8), h('b', { text: S.V.reason || 'אין כאן מה להתקין' })));
    E.list.scrollTop = 0; const at = S.L.find((o) => ordered(o)) || S.L.find((o) => o.part !== 'perf' && same(o)) || S.L[0] || null;
    nav.setScope(E.grid, at ? cards.get(at.id).el : false); refresh(); pick(at); if (!seen) for (const c of cards.values()) shoot(c);
  }
  const step = (d) => { const i = S.tabs.findIndex((t) => t.id === S.tab); if (S.tabs.length) setTab(S.tabs[(i + d + S.tabs.length) % S.tabs.length].id); };

  // הכרטיס: הרכב שלך כמו שהוא עכשיו, ועליו רק החלק הזה
  function shoot(c) {
    if (!photo || !S.V.car || !S.on) return; const q = { type: S.V.car.type, color: S.V.car.color, custom: look(c.o, {}, new Set()), view: c.o.view }, k = JSON.stringify(q); if (c.k === k) return; c.k = k;
    photo.shot(q, c.cv).then((ok) => { if (ok && c.k === k) c.el.classList.add('ready'); else if (c.k === k) c.k = ''; });
  }
  function card(c) {
    const o = c.o, mine = o.part === 'perf' ? o.max : same(o), add = ordered(o), lock = !!o.reason, poor = !mine && o.price > U.money();
    c.el.className = 'ch-card tc-interactive' + (c.el.classList.contains('ready') ? ' ready' : '') + (mine ? ' own' : '') + (lock ? ' lock' : '') + (poor ? ' poor' : '') + (add ? ' add' : '') + (c.el === nav.current() ? ' focus' : '');
    c.el.replaceChildren(h('span', { class: 'pic' }, c.cv, add ? h('span', { class: 'cat th-in' }, iconEl('check', 15, '#1b1503', 'ico', 3), 'בהזמנה') : null, o.part === 'perf' ? h('span', { class: 'th-lv' }, ...[1, 2, 3].map((i) => h('i', { class: i <= o.level ? 'on' : i === o.level + 1 && add ? 'nx' : '' }))) : null), h('b', { text: o.name }), h('small', { text: o.desc || '' }),
      mine ? h('span', { class: 'st' }, iconEl('check', 16, '#8fd8ac', 'ico', 2.8), o.part === 'perf' ? 'ברמה המרבית' : o.id === '__none' ? 'כך הוא עכשיו' : 'מותקן') : h('span', { class: 'pr' }, o.price ? num(fmtMoney(o.price)) : h('span', { text: 'חינם' }), lock ? h('span', { class: 'lk' }, iconEl('lock', 14, '#f0c26a', 'ico', 2.4), h('span', { text: o.reason.replace(/ — .*/, '') })) : null));
  }
  function refresh() { for (const c of cards.values()) card(c); chips(); colors(); info(); }
  function pick(o) { S.cur = o || null; S.before = false; for (const c of cards.values()) c.el.classList.toggle('focus', c.o === o); colors(); info(); big(140); }

  // הרכב הגדול, ובפינה — איך הוא היה
  const changed = () => !!S.V.car && JSON.stringify(look(S.cur)) !== JSON.stringify(look(null, {}, new Set()));
  function big(wait = 0) {
    clearTimeout(S.bigT); if (!photo || !S.V.car) return; const car = S.V.car, ch = changed();
    E.inset.classList.toggle('on', ch); E.tag.textContent = !ch ? (car.id ? 'הרכב שלך' : 'הרכב הזה') : S.before ? 'לפני' : 'אחרי'; E.tag.className = 'th-tag' + (ch && !S.before ? ' new' : '');
    S.bigT = setTimeout(() => { if (!S.on) return; const view = S.cur ? S.cur.view : 'side', base = look(null, {}, new Set()), now = look(S.cur);
      photo.turn({ type: car.type, color: car.color, custom: S.before ? base : now, look: view }, E.big);
      if (ch) photo.shot({ type: car.type, color: car.color, custom: S.before ? now : base, view }, E.old); E.inset.lastChild.textContent = S.before ? 'אחרי' : 'לפני';
    }, ctx.sync ? 0 : wait);
  }
  function flip() { if (!changed()) return; S.before = !S.before; big(); }

  function colors() {
    const o = S.cur, k = o && colorKey(o.part), own = o && o.part === 'plate';
    if (own) { if (E.input.parentNode !== E.colors) E.colors.replaceChildren(h('span', { text: 'הכיתוב' }), E.input); E.colors.classList.toggle('on', o.id === '__own'); return; }
    E.colors.classList.toggle('on', !!k && o.id !== '__none'); if (!k) return;
    const L = o.part === 'rim' ? S.V.rimColors.map(([id, name, hex]) => [id, name, hex]) : S.V.wrapColors.map(([hex, name]) => [hex, name, hex]), now = colorOf(o.part);
    E.colors.replaceChildren(h('span', { class: 'keycap', text: 'C' }), ...L.map(([id, name, hex]) => h('button', { class: 'th-sw tc-interactive' + (id === now ? ' on' : ''), type: 'button', title: name, style: { background: hex }, data: { col: id }, on: { click: () => setColor(id) } })), h('span', { class: 'nm', text: (L.find((c) => c[0] === now) || [])[1] || '' }));
  }
  function setColor(id) { const o = S.cur, k = o && colorKey(o.part); if (!k) return; S.color[o.part] = id; if (S.order[o.part]) S.order[k] = id; refresh(); big(); for (const c of cards.values()) if (c.cv.dataset.seen === '1' || !seen) shoot(c); }
  function nextColor() { const o = S.cur, k = o && colorKey(o.part); if (!k || o.id === '__none') return; const L = o.part === 'rim' ? S.V.rimColors : S.V.wrapColors, i = L.findIndex((c) => c[0] === colorOf(o.part)); setColor(L[(i + 1) % L.length][0]); }

  function info() {
    const o = S.cur, B = basket(), q = quote(B.order, B.perf), m = U.money(), left = m - q.price, st = S.V.car ? eco('tuneStats', [...new Set([...S.perf, ...(o && o.part === 'perf' && !o.max ? [o.id] : [])])]) : null;
    const row = ([k, label]) => { const a = st.before[k] || 0, b = st.after[k] || 0, d = b - a; return h('div', { class: 'ch-stat' }, h('span', { class: 'l', text: label }), h('div', { class: 'bar' }, h('i', { style: { width: Math.max(2, a) + '%' } }), d > 0 ? h('em', { style: { insetInlineStart: a + '%', width: d + '%' } }) : null), h('span', { class: 'v' }, num(k === 'speed' ? st.after.kmh : b)), h('span', { class: 'd' + (d > 0 ? ' up' : '') }, d > 0 ? num('▲ ' + (k === 'speed' ? st.after.kmh - st.before.kmh : d)) : '')); };
    const perf = o && o.part === 'perf', any = q.lines.length > 0;
    E.info.replaceChildren(...[
      h('h3', { text: o ? (o.id === '__own' && S.text ? S.text : o.name) : S.V.reason || '' }), o ? h('p', { class: 'say', text: o.desc || '' }) : null,
      st && (perf || S.perf.size) ? h('div', { class: 'ch-stats' }, ...STATS.map(row)) : o ? h('p', { class: 'th-only', text: 'משנה את המראה בלבד. המהירות והאחיזה נשארות.' }) : null,
      h('div', { class: 'grow' }),
      any ? h('ul', { class: 'th-order' }, ...q.lines.map((l) => h('li', null, h('span', { text: l.name }), l.price ? num(fmtMoney(l.price)) : h('span', { text: 'חינם' })))) : null,
      any ? h('div', { class: 'ch-cost' + (left < 0 ? ' short' : '') }, num(fmtMoney(q.price), 'p'), h('span', null, ...(left < 0 ? ['חסרים לך ', num(fmtMoney(-left))] : ['יישאר לך ', num(fmtMoney(left))]))) : null,
      S.V.reason || (any && q.reason && q.reason !== 'אין מספיק כסף') ? h('p', { class: 'lk' }, iconEl('lock', 18, '#f0c26a', 'ico', 2.4), h('span', { text: S.V.reason && !perf ? S.V.reason : q.reason })) : null,
    ].filter(Boolean));
    const add = o && ordered(o), can = o && !S.V.reason && !o.reason && !o.max && !(same(o) && !(o.part in S.order));
    E.add.className = 'th-add tc-interactive' + (can ? '' : ' off'); E.add.replaceChildren(h('span', { class: 'keycap', text: 'F' }), o && o.id === '__own' && !S.text ? 'לכתוב' : add ? 'להוריד מההזמנה' : o && o.id === '__none' && S.V.style[o.part] ? 'להוריד את החלק' : 'להוסיף להזמנה');
    E.buy.className = 'ch-buy tc-interactive' + (q.ok ? '' : ' off'); E.buy.replaceChildren(h('span', { class: 'keycap', text: 'רווח' }), !any ? 'בחרו חלק' : q.ok && sure.key === bill(q) ? `בטוח? לשלם ${fmtMoney(q.price)}` : q.ok ? 'להתקין' : left < 0 ? 'אין מספיק כסף' : 'להתקין');
  }
  const say = (t, bad) => { E.msg.textContent = t; E.msg.className = 'ch-msg'; void E.msg.offsetWidth; E.msg.className = 'ch-msg on' + (bad ? ' bad' : ''); };
  function toggle() {
    const o = S.cur; if (!o) return; if (S.V.reason && o.part !== 'perf') { say(S.V.reason, true); return; } if (o.reason) { say(o.reason, true); return; } if (o.max) { say('כבר ברמה המרבית', true); return; }
    if (o.id === '__own' && !S.text) { E.colors.classList.add('on'); E.input.focus(); return; }
    if (o.part === 'perf') { if (S.perf.has(o.id)) S.perf.delete(o.id); else S.perf.add(o.id); refresh(); big(); return; }
    const k = colorKey(o.part);
    if (ordered(o) || same(o)) { delete S.order[o.part]; if (k) delete S.order[k]; } else { delete S.order[k]; Object.assign(S.order, sel(o)); }
    refresh(); big();
  }
  const sure = createSure(), bill = (q) => q.lines.map((l) => l.name).join('|'); // מעל ₪5,000: שאלת אישור אחת
  function pay() {
    if (performance.now() - S.t < 300) return; const B = basket(), q = quote(B.order, B.perf);
    if (!q.ok) { say(q.reason === 'אין מספיק כסף' ? 'חסרים לך ' + fmtMoney(q.price - U.money()) : S.V.reason || q.reason, true); return; }
    if (!sure.ask(bill(q), q.price)) { info(); say('קנייה גדולה: רווח כדי לאשר', false); return; }
    const names = q.lines.map((l) => l.name.replace(/^.*: /, '')).join(', '), ok = eco('buyTune', B.order, { perf: [...B.perf], show: true, done: () => U.toast('הותקן: ' + names, { kind: 'ok', icon: 'check', ms: 5000 }) });
    if (!ok) { say('ההתקנה לא הצליחה, נסו שוב', true); return; }
    U.api('audio', 'play', 'cash', { volume: 0.6 }); U.emit('ui:tune-buy', { price: q.price }); close();
  }
  function money() { const m = U.money(); if (m === S.cash || !E.cash) return; const first = S.cash == null; S.cash = m; E.cash.replaceChildren('יש לך ', num(fmtMoney(m))); if (!first) { read(); refresh(); } }

  return {
    root, open, close, warm: () => { photo = U.api('vehicles', 'photo') || null; return photo ? photo.warm() : Promise.resolve(false); },
    get isOpen() { return S.on; }, tick() { if (S.on) money(); },
    key(code, e) {
      if (!S.on) return false; if (e && (e.ctrlKey || e.metaKey || e.altKey)) return false;
      const rep = !!(e && e.repeat), arrow = WASD[code] || (/^Arrow/.test(code) ? code : null), d = /^(?:Digit|Numpad)([0-9])$/.exec(code);
      if (arrow) { nav.key(arrow); const el = nav.current(), c = el && el._c; if (c && c.o !== S.cur) pick(c.o); return true; }
      if (d) { const t = !rep && S.tabs[(Number(d[1]) + 9) % 10]; if (t) setTab(t.id); return true; }
      if (code === 'KeyQ' || code === 'KeyR') { step(code === 'KeyQ' ? -1 : 1); return true; }
      if (code === 'KeyC') { if (!rep) nextColor(); return true; }
      if (code === 'KeyB') { if (!rep) flip(); return true; }
      if (code === 'KeyF') { if (!rep && performance.now() - S.t > 250) toggle(); return true; }
      if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') { if (!rep) pay(); return true; }
      if (code === 'KeyE' || code === 'Escape' || code === 'Backspace') { if (!rep) { if (sure.off()) { info(); say(''); } else close(); } return true; }
      return !/^F\d+$/.test(code);
    },
    state: () => (S.on ? { tab: S.tab, tabs: S.tabs.map((t) => t.id), ids: S.L.map((o) => o.id), cur: S.cur && { id: S.cur.id, price: S.cur.price, reason: S.cur.reason || null }, order: { ...S.order }, perf: [...S.perf], color: S.cur && colorKey(S.cur.part) ? colorOf(S.cur.part) : null, before: S.before, reason: S.V.reason, quote: quote(basket().order, basket().perf), msg: E.msg.textContent, ready: [...cards.values()].filter((c) => c.el.classList.contains('ready')).length, big: E.big.dataset.on === '1', bigCar: E.big.dataset.car || '', photo: photo ? photo.stats() : null } : null),
  };
}
