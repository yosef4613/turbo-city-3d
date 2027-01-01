// הפאנל "לאן נוסעים?" שבמפה המלאה: חיפוש, קטגוריות, שורה לכל מקום (סניפים של אותה חנות — שורה אחת), ממוין לפי קרבה.
// נבנה מחדש רק כשמשהו השתנה (פתיחה, חיפוש, קטגוריה, פתיחת סניפים) — לא בכל פריים. בחירת יעד רק מעדכנת את השורות.
import { h, nf1, rgba } from './dom.js';
import { iconEl } from './icons.js';
import { CATS, collect, catsOf, matches, districtOf, walkOf } from './destinations.js';

const distText = (d) => (d >= 1000 ? nf1.format(d / 1000) + ' ק"מ' : Math.round(d / 5) * 5 + " מ'");

/** o: { pick(item), cancel(), isDest(item), onData(items), onFilter(onlyDoors), close() } */
export function createPlaceList(U, o) {
  const { tok } = U;
  let items = [], cat = 'all', sel = null, open = new Set(), only = false, rows = [];
  // כל סמל מצויר פעם אחת ומשמש את כל השורות (קנבס לכל שורה — יקר בזיכרון כשיש מאות סניפים)
  const icons = new Map();
  const icon = (name, size, color) => {
    const key = name + size + color;
    let src = icons.get(key);
    if (!src) icons.set(key, (src = iconEl(name, size, color, 'ico', 2.1, true).toDataURL()));
    return h('img', { class: 'ico', src, width: size, height: size, alt: '' });
  };
  const input = h('input', { class: 'pl-q tc-interactive', type: 'text', placeholder: 'חיפוש — פשוט להקליד', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'חיפוש מקום' });
  const chips = h('div', { class: 'pl-cats' });
  const dest = h('div', { class: 'pl-dest' });
  const list = h('div', { class: 'pl-list' });
  const count = h('small', { class: 'pl-n' });
  const sw = h('button', { class: 'pl-only tc-interactive', 'aria-pressed': 'false', on: { click: () => { only = !only; sw.classList.toggle('on', only); sw.setAttribute('aria-pressed', String(only)); o.onFilter(only); sw.blur(); } } }, h('i'), 'במפה: רק מקומות שנכנסים אליהם');
  const el = h('div', { class: 'places glass' },
    h('div', { class: 'pl-head' }, h('div', {}, h('b', { text: 'לאן נוסעים?' }), count),
      h('button', { class: 'pl-x tc-interactive', title: 'סגירה (Esc)', on: { click: () => o.close() } }, iconEl('close', 16, tok['tc-ink'], 'ico', 2.4))),
    input, chips, sw, dest, list);

  input.addEventListener('input', () => { sel = null; render(); list.scrollTop = 0; });
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.shiftKey && e.key === 'Enter' && o.cab) { e.preventDefault(); o.cab(); return; }
    if (e.key === 'Escape') { e.preventDefault(); const typed = !!input.value; esc(); if (!typed) o.close(); return; } // שדה ריק — אין מה לנקות, סוגרים את המפה
    if (e.code === 'ArrowDown' || e.code === 'ArrowUp' || e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); key(e.code); }
  });

  // (r8-map) הכנה מראש, כשעומדים: מרחקים, רובעים וסמלים של כל המקומות — הפתיחה הראשונה של המפה קצרה כמו הבאות.
  // עד deadline בכל קריאה; מחזיר true כשנגמר
  let warmL = null, warmI = 0;
  function warm(deadline) {
    if (warmI < 0) return true;
    if (!warmL) { warmL = collect(U); return false; }
    while (warmI < warmL.length) {
      const r = warmL[warmI++]; walkOf(U, r); districtOf(U, r); icon(r.icon, 17, tok['ui-tone-' + r.tone] || tok['tc-mut']);
      if (performance.now() > deadline) return false;
    }
    icon('door', 12, tok['tc-ok']); warmL = null; warmI = -1;
    return true;
  }
  function reload() {
    const P = U.playerPose() || { x: 2000, z: 2000 };
    items = collect(U);
    for (const r of items) { r.d = Math.hypot(r.x - P.x, r.z - P.z); r.walk = walkOf(U, r); }
    items.sort((a, b) => a.d - b.d);
    if (o.onData) o.onData(items);
    renderChips();
    render();
  }

  function renderChips() {
    chips.replaceChildren(...CATS.map(([id, name]) => {
      const n = new Set(items.filter((r) => !r.extra && (id === 'all' || catsOf(r).includes(id))).map((r) => (r.kind ? kindKey(r) : r.group))).size;
      return h('button', { class: 'pl-cat tc-interactive' + (id === cat ? ' on' : '') + (n ? '' : ' empty'), data: { cat: id }, on: { click: (e) => { cat = id; sel = null; e.currentTarget.blur(); renderChips(); render(); list.scrollTop = 0; } } }, name, h('i', { text: String(n) }));
    }));
  }

  // קבוצה לפי סוג (r9-shops): "בתי קפה" היא שורה אחת, ובתוכה שורה לכל שם — עם הסניף הקרוב שלו. בחיפוש — ישר לפי השם
  const kindRow = (key, g, on) => {
    const G = g[0].kind, col = tok['ui-tone-' + G.tone] || tok['tc-mut'], brands = new Set(g.map((r) => r.group)).size;
    return h('button', { class: 'pl-row pl-kind tc-interactive' + (on ? ' open' : ''), data: { kind: G.id }, 'aria-expanded': String(on), on: { click: (e) => { e.currentTarget.blur(); toggle(key); } } },
      h('span', { class: 'pl-ic', style: { background: rgba(tok['tc-bg'], 0.9), boxShadow: 'inset 0 0 0 1.5px ' + col } }, icon(G.icon, 17, col)),
      h('span', { class: 'pl-main' }, h('span', { class: 'pl-name' }, h('span', { text: G.name }), g.some((r) => r.mine) ? h('em', { text: 'שלי' }) : null),
        h('span', { class: 'pl-meta', text: `הקרוב: ${g[0].name} · ${districtOf(U, g[0])}` }), h('span', { class: 'pl-badge', text: `${brands} שמות · ${g.length} סניפים` })),
      h('span', { class: 'pl-side' }, h('bdi', { class: 'pl-d', text: distText(g[0].d) }), h('span', { class: 'pl-arrow', text: on ? '▴' : '▾' })));
  };
  const kindKey = (r) => 'kind:' + r.kind.id;
  function row(r, extra = {}) {
    const col = tok['ui-tone-' + r.tone] || tok['tc-mut'];
    const disc = h('span', { class: 'pl-ic', style: { background: rgba(tok['tc-bg'], 0.9), boxShadow: 'inset 0 0 0 1.5px ' + col } }, icon(r.icon, 17, col));
    const badge = r.shut ? h('span', { class: 'pl-badge shut', title: r.shut, text: 'סגור עכשיו' }) : h('span', { class: 'pl-badge' }, icon(r.outdoor ? r.icon : 'door', 12, tok['tc-ok']), r.outdoor || 'נכנסים פנימה'); // outdoor — מקום פתוח, בלי דלת (r8-north)
    const b = h('button', { class: 'pl-row tc-interactive' + (extra.sub ? ' sub' : ''), data: { id: r.id, group: r.group }, on: { click: (e) => { e.currentTarget.blur(); choose(r); } } },
      disc,
      h('span', { class: 'pl-main' },
        h('span', { class: 'pl-name' }, h('span', { text: r.name }), r.mine ? h('em', { text: 'שלי' }) : null),
        h('span', { class: 'pl-meta' }, [extra.near ? 'הסניף הקרוב' : '', districtOf(U, r), r.note || '', r.walk > 60 ? `${Math.round(r.walk / 10) * 10} מ' אחרונים ברגל` : ''].filter(Boolean).join(' · ')),
        badge),
      h('span', { class: 'pl-side' }, h('bdi', { class: 'pl-d', text: distText(r.d) }), h('span', { class: 'pl-cancel', text: 'ביטול' })));
    rows.push({ el: b, r });
    return b;
  }

  function render() {
    const q = input.value.trim(), top = list.scrollTop;
    const groups = new Map();
    for (const r of items) {
      if ((r.extra && !q) || (cat !== 'all' && !catsOf(r).includes(cat)) || !matches(U, r, q)) continue;
      let g = groups.get(r.group);
      if (!g) groups.set(r.group, (g = []));
      g.push(r); // items ממוין לפי קרבה — הראשון הוא הקרוב
    }
    rows = [];
    const out = [];
    // התאמה בשם לפני התאמה לרובע או לקטגוריה (המיון לפי קרבה נשמר בתוך כל חלק)
    // בלי חיפוש: מותגים מאותו סוג מתחת לכותרת אחת
    const kinds = new Map(); if (!q) for (const [key, g] of groups) if (g[0].kind) { const k = kindKey(g[0]), a = kinds.get(k); if (a) a.push(...g); else kinds.set(k, g.slice()); void key; }
    const heads = new Set(), brandRows = (key, g, sub) => {
      out.push(row(g[0], { near: g.length > 1, sub }));
      if (g.length < 2) return;
      const isOpen = open.has(key);
      out.push(h('button', { class: 'pl-more tc-interactive' + (sub ? ' sub' : ''), data: { group: key }, 'aria-expanded': String(isOpen), on: { click: (e) => { e.currentTarget.blur(); toggle(key); } } }, isOpen ? 'לסגור את הסניפים ▴' : (g.length === 2 ? 'עוד סניף אחד ▾' : `עוד ${g.length - 1} סניפים ▾`)));
      if (isOpen) for (const r of g.slice(1)) out.push(row(r, { sub: true }));
    };
    for (const [key, g] of q ? [...groups].sort((a, b) => matches(U, b[1][0], q) - matches(U, a[1][0], q)) : groups) {
      const k = !q && g[0].kind ? kindKey(g[0]) : null, all = k && kinds.get(k);
      if (!all || all.length === g.length) { brandRows(key, g, false); continue; } // מותג יחיד בסוג שלו: בלי כותרת
      if (heads.has(k)) continue; heads.add(k);
      all.sort((a, b) => a.d - b.d); const on = open.has(k); out.push(kindRow(k, all, on));
      if (on) for (const [bk, bg] of groups) if (bg[0].kind && kindKey(bg[0]) === k) brandRows(bk, bg, true);
    }
    if (!out.length) out.push(h('div', { class: 'pl-empty' }, q ? `לא נמצא מקום בשם "${q}"` : cat === 'mine' ? 'עוד אין לך נכסים עם פנים' : 'אין כאן מקומות עדיין'));
    list.replaceChildren(...out);
    list.scrollTop = top;
    const shown = q ? groups.size : new Set([...groups.values()].map((g) => (g[0].kind ? kindKey(g[0]) : g[0].group))).size; count.textContent = shown === 1 ? 'מקום אחד' : shown + (q ? ' מקומות' : ' סוגי מקומות');
    mark();
  }

  // מה נבחר ומה היעד — בלי לבנות את הרשימה מחדש
  function mark() {
    const d = items.find((r) => o.isDest(r));
    for (const x of rows) { x.el.classList.toggle('sel', x.r.id === sel); x.el.classList.toggle('on', x.r === d); }
    dest.replaceChildren(...(d ? [h('span', {}, 'היעד: ', h('b', { text: d.name })), h('button', { class: 'tc-interactive', on: { click: (e) => { e.currentTarget.blur(); o.cancel(); mark(); } } }, 'ביטול')] : []));
    dest.style.display = d ? '' : 'none';
  }

  function toggle(key) { if (open.has(key)) open.delete(key); else open.add(key); render(); }
  function choose(r) {
    sel = r.id;
    if (o.isDest(r)) o.cancel(); else o.pick(r);
    mark();
  }
  /** בחירה מתוך המפה (לחיצה על סמל דלת): פותחת את הסניפים אם צריך, ומגלגלת אל השורה */
  function reveal(r) {
    if (cat !== 'all' && !catsOf(r).includes(cat)) { cat = 'all'; renderChips(); }
    input.value = '';
    if (r.kind) open.add(kindKey(r)); if (items.find((q) => q.group === r.group) !== r) open.add(r.group);
    sel = r.id;
    render();
    const x = rows.find((q) => q.r.id === r.id);
    if (x) x.el.scrollIntoView({ block: 'center' });
  }

  // חצים / Enter / ימינה־שמאלה (סניפים). true — טופל כאן
  function key(code) {
    if (code === 'ArrowDown' || code === 'ArrowUp') {
      if (!rows.length) return true;
      let i = rows.findIndex((x) => x.r.id === sel);
      i = i < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, i + (code === 'ArrowDown' ? 1 : -1)));
      sel = rows[i].r.id; mark();
      rows[i].el.scrollIntoView({ block: 'nearest' });
      return true;
    }
    const x = rows.find((q) => q.r.id === sel) || (input.value.trim() && document.activeElement === input ? rows[0] : null);
    if (code === 'Enter' || code === 'NumpadEnter') { if (!x) return false; choose(x.r); return true; }
    if ((code === 'ArrowLeft' || code === 'ArrowRight') && x && items.filter((q) => q.group === x.r.group).length > 1) {
      // בעברית: שמאלה פותח, ימינה סוגר
      if (open.has(x.r.group) !== (code === 'ArrowLeft')) { sel = items.find((q) => q.group === x.r.group).id; toggle(x.r.group); }
      return true;
    }
    return false;
  }

  // Esc: קודם החיפוש, ורק אחר כך המפה. true — היה מה לסגור
  function esc() {
    const had = !!input.value || document.activeElement === input;
    if (had) { input.value = ''; input.blur(); sel = null; render(); }
    return had;
  }

  return {
    el, input, reload, render, warm, mark, key, esc, reveal,
    reset() { input.value = ''; input.blur(); sel = null; cat = 'all'; open = new Set(); list.scrollTop = 0; },
    focus() { input.focus({ preventScroll: true }); },
    get typing() { return document.activeElement === input; },
    get only() { return only; },
    items: () => items.filter((r) => !r.extra),
  };
}
