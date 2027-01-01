// מסך ההזמנה של "מוניות טורבו", על כל המסך: מימין היעדים בתמונות (צילומים של העיר עצמה), ומשמאל המקום שנבחר ושני כפתורים:
// "לשבת ולצפות בנסיעה" ו"להגיע מיד", עם מחיר לכל אחד. המקומות — אותה רשימה כמו במפה (ui/destinations.js), והחלון — ui.screen.
// מקשים: חצים — לבחור · Enter — לבחור יעד, ואז נסיעה · הקלדה — חיפוש · Esc — צעד אחורה · העכבר: לחיצה על יעד, ולחיצה על הכפתור
import './hall.css';
import { h, num, fmtMoney, nf1 } from '../ui/dom.js';
import { createNav } from '../ui/nav.js';
import { iconEl } from '../ui/icons.js';
import { CATS, collect, catsOf, matches, districtOf, gpsTargetOf } from '../ui/destinations.js';
import { createShots } from './shots.js';

const PAGE = 30, distText = (d) => (d >= 950 ? nf1.format(d / 1000) + ' ק"מ' : Math.max(5, Math.round(d / 10) * 10) + " מ'");

export function createHall({ ctx, call, quote, reason, order, store }) {
  const U = call('ui', 'kit'), root = h('div', { class: 'taxihall' }), nav = createNav(), shots = createShots({ ctx, call });
  let win = null, E = {}, S = null, seen = null, t0 = 0, heroT = 0; // S: { items, cat, cur, at: 'list' | 'go', q, rows, shown }
  const key = (t) => h('span', { class: 'keycap', text: t });

  // ---------- היעדים ----------
  function read(o) {
    const P = call('player', 'position') || { x: 0, z: 0 }, items = collect(U); for (const r of items) r.d = Math.hypot(r.x - P.x, r.z - P.z); items.sort((a, b) => a.d - b.d);
    const byId = new Map(items.map((r) => [r.id, r])), quick = [], add = (r, tag, icon) => { if (r && r.d > 40 && !quick.some((q) => Math.hypot(q.x - r.x, q.z - r.z) < 12)) quick.push({ ...r, id: 'q_' + r.id, base: r, tag, tagIcon: icon }); };
    const free = (q, id, name) => q && Number.isFinite(q.x) && Number.isFinite(q.z) ? { id, name, x: q.x, z: q.z, nx: q.nx, nz: q.nz, d: Math.hypot(q.x - P.x, q.z - P.z), cat: [], icon: 'pin', tone: 'gold', free: true } : null;
    const spot = (q) => { const near = items.find((r) => Math.hypot(r.x - q.x, r.z - q.z) < 6); if (near) return near; const d = call('world', 'district', q.x, q.z); return free(q, 'spot', q.name || (d && d.name ? 'נקודה ב' + String(d.name).replace(/^ה(?=.)/, '') : 'הנקודה שסימנת')); };
    if (o.dest) add({ ...spot(o.dest), ...(o.dest.name ? { name: o.dest.name } : null), d: Math.max(41, Math.hypot(o.dest.x - P.x, o.dest.z - P.z)) }, 'סימנת במפה', 'pin');
    const A = call('missions', 'active'), T = A && A.target; if (T && Number.isFinite(T.x)) add(free(T, 'mission', String(A.objective || A.title || 'המטרה של המשימה').replace(/^F — /, '')), 'המטרה של המשימה', 'target');
    const g = call('ui', 'gps'); if (!o.dest && g && g.user) add(g.label ? { ...spot(g), name: g.label } : spot(g), 'סימנת במפה', 'pin');
    add(byId.get('player_home'), 'הבית', 'home'); add(items.find((r) => /^garage_/.test(r.id)), 'המוסך', 'wrench');
    for (const q of store.recent) { const r = (q.id && byId.get(q.id)) || items.find((i) => Math.hypot(i.x - q.x, i.z - q.z) < 6) || free(q, 'r' + Math.round(q.x) + '_' + Math.round(q.z), q.name); add(r, 'נסעת לשם', 'clock'); }
    S.items = items; S.quick = quick.slice(0, 8);
  }
  /** השורות שמוצגות: מכל סניף — הקרוב; בחיפוש — ההתאמות הטובות קודם */
  function rowsOf() {
    const q = S.q.trim(), G = new Map(); for (const r of S.items) { if ((r.extra && !q) || r.d < 40 || r.src === 'shop' && !q && S.cat === 'all' && r.d > 900 || (S.cat !== 'all' && !catsOf(r).includes(S.cat))) continue; if (q) { const m = matches(U, r, q); if (!m) continue; r.m = m; } if (!G.has(r.group)) G.set(r.group, r); }
    const L = [...G.values()]; if (q) L.sort((a, b) => b.m - a.m || a.d - b.d); else if (S.cat === 'all') L.sort((a, b) => (a.src === 'shop') - (b.src === 'shop') || a.d - b.d); return L; // "הכול": קודם המקומות הגדולים
  }
  const destOf = (r) => { const b = r.base || r; const t = Number.isFinite(b.nx) ? gpsTargetOf(U, b) : null; return { id: b.free ? null : b.id, name: r.name, x: b.x, z: b.z, nx: b.nx, nz: b.nz, ...(t && t.via ? { via: t.via } : null) }; };

  // ---------- המסך ----------
  function open(o = {}) {
    if (win) return true; if (!U) return false; S = { items: [], quick: [], cat: 'all', q: '', cur: null, at: 'list', rows: [], shown: 0, busy: false }; read(o);
    E = { list: h('div', { class: 'tx-list', on: { scroll: () => { const e = E.list; if (e.scrollTop + e.clientHeight > e.scrollHeight - 500) more(); }, wheel: (e) => e.stopPropagation() } }), chips: h('div', { class: 'tx-chips' }), cash: h('div', { class: 'tx-cash' }), logo: h('canvas', { class: 'tx-logo', width: 300, height: 110 }),
      input: h('input', { class: 'tx-q tc-interactive', type: 'text', placeholder: 'חיפוש מקום: פשוט להקליד', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'חיפוש מקום' }), hero: h('canvas', { class: 'tx-hero', width: 960, height: 600 }), name: h('h3'), facts: h('div', { class: 'tx-facts' }), why: h('div', { class: 'tx-why' }), map: h('button', { type: 'button', class: 'tx-map tc-interactive', data: { nav: '1', id: 'map' }, on: { click: toMap } }, iconEl('map', 20, '#ffe08a', 'ico', 2.2), 'לבחור נקודה במפה') };
    E.input.addEventListener('input', () => { S.q = E.input.value; S.at = 'list'; fill(true); }); E.input.addEventListener('keydown', (e) => { e.stopPropagation(); if (/^(Arrow(Up|Down)|Enter|NumpadEnter|Escape|Tab)$/.test(e.code) && onKey(e.code, e)) e.preventDefault(); }); // הממשק לא שולח למסך מקשים של שדה כתיבה
    const go = (id, icon, title) => { const b = { price: h('strong'), sub: h('small') }; b.el = h('button', { type: 'button', class: 'tx-go tc-interactive ' + id, data: { nav: '1', id }, on: { click: () => ride(id) } }, h('span', { class: 'ic' }, iconEl(icon, 34, id === 'now' ? '#171204' : '#ffe08a', 'ico', 2)), h('span', { class: 'tx' }, h('b', { text: title }), b.sub), b.price); return b; };
    E.watch = go('watch', 'eye', 'לשבת ולצפות בנסיעה'); E.now = go('now', 'bolt', 'להגיע מיד');
    root.replaceChildren(h('div', { class: 'tx-band' }), h('header', null, E.logo, h('div', { class: 'tt' }, h('small', { text: 'מוניות טורבו' }), h('h2', { text: 'לאן נוסעים?' })), E.cash, h('button', { type: 'button', class: 'tx-exit tc-interactive', on: { click: () => close() } }, key('Esc'), 'לצאת')),
      h('div', { class: 'tx-in' }, h('section', null, h('div', { class: 'tx-find' }, E.input, E.chips), E.list), h('aside', null, h('div', { class: 'tx-stage' }, E.hero, h('div', { class: 'cap' }, E.name, E.facts)), E.why, E.watch.el, E.now.el, E.map)),
      h('footer', null, h('span', null, key('▲▼◀▶'), ' לבחור'), h('span', null, key('Enter'), ' לאשר'), h('span', null, key('הקלדה'), ' חיפוש'), h('span', null, key('Esc'), ' חזרה')));
    win = U.screen({ el: root, key: onKey, onClose: () => { win = null; clearTimeout(heroT); if (seen) seen.disconnect(); seen = null; shots.stop(); nav.setScope(null); root.replaceChildren(); if (o.onClose) o.onClose(); } }); if (!win) return false;
    t0 = performance.now(); E.cash.replaceChildren('יש לך ', num(fmtMoney(call('economy', 'money') || 0))); logo(); chips(); fill(true);
    if (o.dest) { S.at = 'go'; focusGo(); } ctx.emit('taxi:hall', { open: true }); return true;
  }
  const close = () => { if (win) win.close(); };
  function logo() { const c = E.logo; import('../city/brands.js').then(async (B) => { if (B.loadArt) await B.loadArt('taxi').catch(() => 0); const g = c.getContext('2d'); g.clearRect(0, 0, 300, 110); if (B.drawLogo(g, 'taxi', 0, 0, 300, 110) !== false) c.classList.add('on'); }).catch(() => {}); }
  function chips() {
    const n = (id) => new Set(S.items.filter((r) => !r.extra && (id === 'all' || catsOf(r).includes(id))).map((r) => r.group)).size;
    E.chips.replaceChildren(...CATS.filter(([id]) => n(id)).map(([id, name]) => h('button', { type: 'button', class: 'tx-chip tc-interactive' + (S.cat === id ? ' on' : ''), data: { nav: '1', cat: id }, on: { click: () => { S.cat = id; S.at = 'list'; chips(); fill(true); } } }, name)));
  }
  function card(r) {
    const cv = h('canvas', { width: shots.W, height: shots.H }), el = h('button', { type: 'button', class: 'tx-card tc-interactive', data: { nav: '1', place: r.id }, on: { click: () => { S.at = 'list'; nav.focus(el); pick(r); } } },
      h('span', { class: 'pic' }, cv, h('span', { class: 'km', text: distText(r.d) }), r.tag ? h('span', { class: 'tag' }, iconEl(r.tagIcon, 15, '#171204', 'ico', 2.4), r.tag) : null), h('b', { text: r.name }), h('small', { text: districtOf(U, r) || '' }));
    el._r = r; el._cv = cv; r.el = el; if (seen) seen.observe(el); else shots.card(r, cv, el); return el;
  }
  function fill(top) {
    S.rows = rowsOf(); S.shown = 0; if (seen) seen.disconnect(); shots.clear();
    seen = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((L) => { for (const e of L) { e.target._on = e.isIntersecting; if (e.isIntersecting) shots.card(e.target._r, e.target._cv, e.target); } }, { root: E.list, rootMargin: '160px 0px' });
    const quick = !S.q.trim() && S.cat === 'all' && S.quick.length ? S.quick : []; E.grid = h('div', { class: 'tx-grid' });
    E.list.replaceChildren(...(quick.length ? [h('h4', { text: 'היעדים שלך' }), h('div', { class: 'tx-grid' }, ...quick.map(card)), h('h4', { text: 'כל המקומות' })] : []), E.grid); more();
    if (!S.rows.length && !quick.length) E.grid.append(h('div', { class: 'tx-none' }, S.q.trim() ? `לא נמצא מקום בשם "${S.q.trim()}"` : 'אין כאן מקומות'));
    if (top) E.list.scrollTop = 0; const first = quick[0] || S.rows[0] || null; nav.setScope(root, first ? first.el : false); pick(first);
  }
  function more() { const L = S.rows.slice(S.shown, S.shown + PAGE); S.shown += L.length; for (const r of L) E.grid.append(card(r)); }

  // ---------- המקום שנבחר ----------
  function pick(r) {
    if (!r) { S.cur = null; E.name.textContent = ''; E.facts.replaceChildren(); for (const b of [E.watch, E.now]) b.el.classList.add('dis'); return; }
    if (S.cur && S.cur.el) S.cur.el.classList.remove('sel'); const same = S.cur === r; S.cur = r; if (r.el) r.el.classList.add('sel'); if (same) return;
    const q = (S.quote = quote(destOf(r))), why = reason() || (q && q.near ? 'המקום ממש לידך. אפשר ללכת ברגל' : ''), m = call('economy', 'money') || 0; E.name.textContent = r.name;
    E.facts.replaceChildren(...[q && (q.way ? distText(q.way) + ' בכביש' : distText(r.d)), districtOf(U, r), q && q.road && q.walk > 60 && `${Math.round(q.walk / 10) * 10} מ' אחרונים ברגל`, r.note].filter(Boolean).map((t) => h('span', { text: t })));
    E.why.textContent = why; E.why.classList.toggle('on', !!why); if (!q) return;
    const can = q.pick && (q.road || q.ferry), set = (b, off, price, sub) => { b.off = off || (price > m ? 'אין מספיק כסף' : ''); b.el.classList.toggle('dis', !!(why || b.off)); b.price.replaceChildren(q.free ? 'חינם' : off ? '' : num('₪' + price)); b.sub.textContent = b.off || sub; };
    set(E.watch, can ? '' : q.pick ? 'אין לשם כביש' : 'המונית לא מגיעה לכאן', q.watch, q.ferry ? 'עד מסוף המעבורת, ומשם באונייה' : q.mins < 2 ? 'כדקה של נסיעה' : `כ-${q.mins} דקות, עם מונה רץ`); set(E.now, '', q.now, q.free ? 'החברה שלך' : 'תוך כמה שניות');
    clearTimeout(heroT); shots.peek(r, E.hero); heroT = setTimeout(() => { if (win && S.cur === r) shots.hero(r, E.hero); }, ctx.sync ? 0 : 160);
  }
  function focusGo() { const b = [E.watch, E.now].find((q) => !q.el.classList.contains('dis')); if (!b) return false; S.at = 'go'; nav.focus(b.el); return true; }
  function ride(mode) {
    if (S.busy || !S.cur || performance.now() - t0 < 250) return; const b = mode === 'now' ? E.now : E.watch; if (b.off || b.el.classList.contains('dis')) { shake(); return; }
    const d = destOf(S.cur), r = order(d, mode); if (!r.ok) { E.why.textContent = r.reason; E.why.classList.add('on'); shake(); return; } S.busy = true; close();
  }
  const shake = () => { E.why.classList.remove('shake'); void E.why.offsetWidth; E.why.classList.add('shake'); };
  function toMap() { close(); call('ui', 'openMap'); call('ui', 'toast', 'לוחצים על מקום במפה, ואז "מונית לכאן"', { kind: 'info', icon: 'taxi', ms: 4200 }); }

  /** לאן זז המיקוד: בתוך הכרטיסים — לפי השורות שלהם; מהכרטיס השמאלי — אל הכפתורים; מהשורה העליונה — אל הסינון, ומשם אל החיפוש */
  function step(code, c) {
    const up = code === 'ArrowUp', dn = code === 'ArrowDown', lf = code === 'ArrowLeft', cards = [...E.list.querySelectorAll('.tx-card')], home = S.cur && S.cur.el && S.cur.el.isConnected ? S.cur.el : cards[0];
    if (!c || !root.contains(c)) return home; const go = [E.watch.el, E.now.el, E.map];
    if (go.includes(c)) return up || dn ? go[go.indexOf(c) + (dn ? 1 : -1)] || null : lf ? null : home;
    if (c.dataset.cat) { const L = [...E.chips.children], i = L.indexOf(c); return dn ? home : up ? null : L[i + (lf ? 1 : -1)] || (lf ? go[0] : null); }
    const a = c.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2, H2 = a.height / 2; let best = null, bd = 1e9;
    for (const q of cards) { if (q === c) continue; const b = q.getBoundingClientRect(), dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay, same = Math.abs(dy) < H2; if (up ? dy > -H2 : dn ? dy < H2 : !same || (lf ? dx > -4 : dx < 4)) continue; const d = up || dn ? Math.abs(dy) * 4 + Math.abs(dx) : Math.abs(dx); if (d < bd) { bd = d; best = q; } }
    return best || (up ? E.chips.querySelector('.on') : lf ? go.find((b) => !b.classList.contains('dis')) || null : null);
  }

  function onKey(code, e) {
    if (e && (e.ctrlKey || e.metaKey || e.altKey)) return false; const typing = document.activeElement === E.input, rep = !!(e && e.repeat);
    if (code === 'Escape') { if (rep) return true; if (S.at === 'go') { S.at = 'list'; if (S.cur && S.cur.el) nav.focus(S.cur.el); } else if (S.q) { E.input.value = S.q = ''; E.input.blur(); fill(true); } else close(); return true; }
    if (/^Arrow/.test(code)) {
      if (typing && /Left|Right/.test(code)) return false; if (typing) E.input.blur();
      if (code === 'ArrowUp' && nav.current() && nav.current().dataset.cat) { E.input.focus({ preventScroll: true }); return true; }
      const c = step(code, nav.current()); if (!c) return true; nav.focus(c); if (c._r) { S.at = 'list'; pick(c._r); if (S.rows.indexOf(c._r) > S.shown - 8) more(); } else S.at = /^(watch|now|map)$/.test(c.dataset.id || '') ? 'go' : 'list'; return true;
    }
    if (code === 'Enter' || code === 'NumpadEnter') { if (rep) return true; if (typing) E.input.blur(); const c = nav.current(); if (!c) return true; if (c._r) { pick(c._r); if (!focusGo()) shake(); } else c.click(); return true; }
    if (code === 'Tab' || (!typing && e && e.key && e.key.length === 1 && code !== 'Space')) { E.input.focus({ preventScroll: true }); return code === 'Tab'; }
    return !typing && (code === 'Space' || code === 'Backspace');
  }
  return {
    open, close, get isOpen() { return !!win; },
    state: () => (win ? { n: S.rows.length, quick: S.quick.map((r) => [r.name, r.tag]), cat: S.cat, q: S.q, at: S.at, cur: S.cur && { id: S.cur.id, name: S.cur.name }, quote: S.quote, why: E.why.classList.contains('on') ? E.why.textContent : '', watch: [E.watch.el.textContent, !E.watch.el.classList.contains('dis')], now: [E.now.el.textContent, !E.now.el.classList.contains('dis')], ready: root.querySelectorAll('.tx-card.ready').length, hero: E.hero.classList.contains('ready'), focus: nav.current() && (nav.current().dataset.place || nav.current().dataset.id || nav.current().dataset.cat) } : null),
  };
}
