// מסך הקנייה הגדול (בקשת הבעלים, 24.12: "מסך גדול עם תמונות של כל אופציה"). מצויר בתוך חלון הבחירה (menus.js .choice) במקום השורות הקטנות:
// משמאל לימין — כרטיס לכל מוצר עם תמונה, שם ומחיר; ובצד — תמונה גדולה, הסבר, מה כבר יש לך וכפתור הקנייה.
//   U.choice(id, שם החנות, [{ id, label, item? }], { shop: true | 'auto' | 'side' }) — 'auto': רק כשיש לפחות שני מחירים, ורק ברגל.
//   'side' — לא חנות: לוח בצד ימין של המסך, בלי כסף ובלי עמודת פרטים, והעולם נראה לידו (הארון בבית: יוסף במראה; השינה).
//   item (לא חובה; בלעדיו קוראים מהשורה עצמה "שם · ₪מחיר — הסבר"): { name, price, note, state, count, group, art, gain, verb }
//     quiet — מכירה: לא נבחרת לבד בפתיחה · lead — כרטיס רחב בראש המסך (קניית העסק), והבחירה הראשונה נשארת על המוצרים · facts — שורות קצרות על הכרטיס עצמו · say — ההסבר בצד
//     group — כותרת מעל הכרטיסים · state — "כבר שלך" וכו' במקום מחיר · gain — מקבלים כסף · art — { kind, c } ל-art.js · verb — הכתוב על הכפתור
// מקשים: חצים / WASD — לבחור · F / Enter — לקנות · 1–9 — ישר · E / Esc — לצאת · עכבר: בחנות לחיצה בוחרת, ולחיצה שנייה (או הכפתור) קונה; בלוח הצד, כשאין מחיר, לחיצה אחת מבצעת.
import './shop.css';
import { h, num, fmtMoney } from '../dom.js';

const STATE = /(כבר|עכשיו|בבעלותך|מלא|אצלך|עליך|נגמר|ריקה)/;
const VERB = /^(ל[א-ת]{3,}) /; // "לקנות את החנות", "למכור את הדגים" — פעולה ולא מוצר
/** השורה של התפריט → { name, price, note, state } */
export function parse(label) {
  const s = String(label || ''), m = /^(.+?)\s*(?:[·—–-]|ב-|ב)\s*₪\s?([\d,]+)\s*(.*)$/.exec(s);
  if (m) return { name: m[1].trim(), price: Number(m[2].replace(/,/g, '')), note: m[3].replace(/^[\s·—–-]+/, '').replace(/^\((.*)\)$/, '$1').trim() };
  const f = /^((?:ה)?(?:קומה \d+|קומת [א-ת]+|לובי|גג)(?: התצפית)?)\s*[—·]\s*(.+)$/.exec(s); if (f) return { name: f[1], note: f[2] }; // קומה במעלית
  const k = s.lastIndexOf(' · ');
  if (k > 0 && STATE.test(s.slice(k + 3))) return { name: s.slice(0, k).trim(), state: s.slice(k + 3).trim() };
  const d = s.indexOf(' — '); return d > 0 && VERB.test(s) ? { name: s.slice(0, d).trim(), note: s.slice(d + 3).trim() } : { name: s.trim() };
}
export const pricesIn = (options) => options.filter((o) => o && typeof o === 'object' && (o.item && o.item.price != null || parse(o.label).price != null)).length;

/** האפשרות שרק סוגרת את התפריט — לא כרטיס, אלא E */
export const isExit = (o) => /^(לסגור|ביטול|לא עכשיו|לא היום)$/.test(String((o && o.label) || '').trim());

/** U: { money(), nav, answer(i), close() } */
export function createShopScreen(el, U) {
  let side = false, rows = false, L = [], cur = null, lib = null, wait = null, title = '', pics = new Map(), raf = 0, cash = null, last = null;
  const load = () => wait || (wait = Promise.all([import('./art.js'), import('./say.js'), import('./scenes.js')]).then(([a, s, c]) => { lib = { art: (n, o) => a.productArt(n, o || (a.kindOf(n) ? null : c.sceneOf(n))), /* פעולה שאינה מוצר (שיעור, מבחן, תיקון) מקבלת ציור של הפעולה ולא שקית קניות */ say: s.sayOf, sceneFor: c.artFor }; }, () => { wait = null; }));
  const shut = isExit;
  const E = {}; // האלמנטים של המסך הפתוח
  const isAct = (q) => VERB.test(q.name) || q.verb;

  function show(question, options, mode) {
    side = mode === 'side';
    const same = title === question && cur ? { key: cur.key, top: E.list ? E.list.scrollTop : 0, at: L.indexOf(cur) } : null;
    title = question; if (!same) pics = new Map();
    L = options.map((o, i) => { const q = { ...parse(o.label), ...(o.item || {}), i, label: o.label }; q.key = (q.group || '') + '|' + q.name.replace(/\s*\(\d+\)$/, ''); if (!q.art && /לאן נוסעים|כרטיס אל/.test(question)) q.art = { kind: 'ticket', t: 'רכבת' }; return q; }).filter((q) => !shut(options[q.i]));
    { const seen = new Map(); for (const q of L) { const n = seen.get(q.key) || 0; seen.set(q.key, n + 1); if (n) q.key += '#' + n; } } // שני מוצרים באותו שם — לכל אחד ציור משלו
    { const G = [...new Set(L.filter((q) => q.lead).concat(L).map((q) => q.group || ''))]; L.sort((a, b) => G.indexOf(a.group || '') - G.indexOf(b.group || '') || a.i - b.i); } // כל סוג יחד
    // לוח הצד: כרטיסים עם ציור, או — כשלחלק מהאפשרויות אין מה לצייר, או שהטקסט ארוך — שורות רחבות עם ציור קטן
    if (side && lib) { const A = L.map((q) => q.art || lib.sceneFor(q)), all = A.every(Boolean); L.forEach((q, i) => { if (!q.art) q.art = (all && A[i]) || { kind: null, none: true }; }); } // לכולם ציור, או לאף אחד
    rows = side && (L.some((q) => !q.art || q.art.none) || L.some((q) => q.name.length > 26));
    const exit = options.findIndex(shut), few = !side && L.length <= 3;
    E.exit = exit; E.list = h('div', { class: 'sh-list' }); let box = null, name = null;
    for (const q of L) {
      if (!box || (q.group || '') !== name) { name = q.group || ''; if (name) E.list.append(h('h4', { text: name })); box = h('div', { class: 'sh-grid' }); E.list.append(box); }
      const own = q.state != null, tag = own ? h('span', { class: 'st', text: q.state }) : q.price != null ? h('span', { class: 'pr' + (q.gain ? ' gain' : '') }, num(fmtMoney(q.price))) : h('span', { class: 'go', text: q.tag || (side ? q.verb || 'לבחור' : isAct(q) ? 'לפתוח' : 'לבחור') });
      q.pic = h('span', { class: 'pic' });
      q.el = h('button', { class: 'sh-card tc-interactive' + (q.no ? ' no' : own ? ' own' : '') + (q.gain ? ' gain' : '') + (q.lead ? ' lead' : '') + (q.facts ? ' facts' : '') + (!few && !side && q.group && isAct(q) && L.filter((x) => x.group === q.group).length === 1 ? ' wide' : ''), type: 'button', data: { nav: '1', opt: String(q.i) }, on: { click: () => { if (cur === q || (side && q.price == null)) U.answer(q.i); else { U.nav.focus(q.el); pick(q); } } } },
        q.art && q.art.none ? null : q.pic, q.i < 9 ? h('span', { class: 'n', text: String(q.i + 1) }) : null, q.count ? h('span', { class: 'cnt', text: `יש לך ${q.count}` }) : null, h('span', { class: 'nm' }, h('span', { text: q.name }), (side ? q.note && (rows || q.note.length < 34) : q.lead && q.note) ? h('small', { text: q.note }) : null, ...(q.facts || []).map((t) => h('small', { text: t }))), rows && !own && q.price == null ? null : tag);
      box.append(q.el);
    }
    E.big = h('div', { class: 'big' }); E.nm = h('h3'); E.say = h('p', { class: 'say' }); E.note = h('p', { class: 'nt' }); E.have = h('p', { class: 'hv' }); E.price = h('div', { class: 'cost' });
    E.buy = h('div', { class: 'sh-buy tc-interactive', role: 'button', on: { click: () => cur && U.answer(cur.i) } });
    E.cash = h('div', { class: 'sh-cash' }); E.msg = h('div', { class: 'sh-msg' }); cash = null;
    el.classList.add('big'); el.classList.remove('glass'); el.classList.toggle('few', few); el.classList.toggle('mid', !side && !few && L.length < 9 && !L.some((q) => q.group)); el.classList.toggle('mid4', L.length > 6 || L.length === 4); el.classList.toggle('side', side); el.classList.toggle('rows', rows); el.classList.toggle('slim', side && L.length < 10); el.classList.toggle('duo', side && (L.length === 2 || L.length === 4));
    if (side) el.replaceChildren(h('div', { class: 'sh-panel', on: { wheel: (e) => e.stopPropagation() } },
      h('header', null, h('h2', { text: question || '' }), h('div', { class: 'sh-exit tc-interactive', role: 'button', on: { click: () => leave() } }, h('span', { class: 'keycap', text: 'E' }), 'לצאת')),
      h('div', { class: 'sh-in' }, E.list),
      h('footer', null, h('div', { class: 'sh-now' }, E.nm, E.note), E.msg, E.buy)));
    else el.replaceChildren(h('div', { class: 'sh-panel', on: { wheel: (e) => e.stopPropagation() } },
      h('header', null, h('h2', { text: question || '' }), E.cash, h('div', { class: 'sh-exit tc-interactive', role: 'button', on: { click: () => leave() } }, h('span', { class: 'keycap', text: 'E' }), 'לצאת')),
      h('div', { class: 'sh-in' }, E.list, h('aside', null, E.big, E.nm, E.say, E.note, h('div', { class: 'grow' }), E.have, E.price, E.buy)),
      h('footer', null, h('span', null, h('span', { class: 'keycap', text: '▲▼◀▶' }), ' לבחור'), h('span', null, h('span', { class: 'keycap', text: 'F' }), L.every((q) => q.price != null) ? ' לקנות' : ' לבחור'), h('span', null, h('span', { class: 'keycap', text: 'E' }), ' לצאת'), h('span', { class: 'dim', text: 'אפשר גם בעכבר, או ללחוץ על המספר' }), E.msg)));
    money(); if (same) told();
      const at = (same && (L.find((q) => q.key === same.key) || L[Math.min(same.at, L.length - 1)])) || L.find((q) => q.gain && !q.quiet) || (side && L.find((q) => q.state != null && !q.no)) || L.find((q) => !q.lead && !q.no) || L.find((q) => !q.no) || L[0] || null;
    U.nav.setScope(E.list, at ? at.el : false); if (same) E.list.scrollTop = same.top; pick(at);
    cancelAnimationFrame(raf); if (lib) paint(); else { const T0 = title, O = options; load().then(() => { if (!lib || !E.list || !E.list.isConnected || title !== T0) return; if (side) show(T0, O, mode); else { paint(); pick(cur); } }); }
  }
  // התמונות מצוירות בכמה פריימים, עד 7 מ"ש בכל אחד — הפתיחה לא נתקעת
  function paint() {
    if (!lib) return; const t = performance.now(); let left = 0;
    for (const q of L) { if (q.pic.firstChild || (q.art && q.art.none)) continue; let c = pics.get(q.key); if (!c && performance.now() - t < 7) { c = lib.art(q.name, q.art); pics.set(q.key, c); } if (c) q.pic.append(c); else left++; }
    if (left) raf = requestAnimationFrame(paint);
  }
  function pick(q) {
    cur = q; if (!q || !E.big) return;
    E.nm.textContent = q.name; E.say.textContent = q.say || (lib && lib.say(q.name)) || ''; E.note.textContent = q.note && q.note !== E.say.textContent && !rows ? q.note : '';
    if (lib && !side) E.big.replaceChildren(lib.art(q.name, q.art));
    E.have.textContent = q.state != null ? q.state : q.count ? `יש לך כבר ${q.count}` : '';
    cost();
  }
  function cost() {
    const q = cur; if (!q || !E.buy) return; const m = U.money(), short = q.price != null && !q.gain && q.state == null && m < q.price;
    E.price.replaceChildren(...(q.price != null && q.state == null ? [num(fmtMoney(q.price))] : [])); E.price.className = 'cost' + (q.gain ? ' gain' : short ? ' short' : '');
    const text = q.no ? 'עוד אי אפשר' : q.verb || (side && q.price == null ? q.state || 'לבחור' : q.state != null ? 'כבר יש לך' : short ? `חסרים לך ${fmtMoney(q.price - m)}` : isAct(q) ? q.name.replace(/\s*\(\d+\)$/, '') : q.price != null ? 'לקנות' : 'לבחור');
    E.buy.className = 'sh-buy tc-interactive' + (short || q.no || (q.state != null && !q.verb) ? ' off' : ''); E.buy.replaceChildren(h('span', { class: 'keycap', text: 'F' }), text);
  }
  function money() { const m = U.money(); if (m === cash || !E.cash) return; cash = m; E.cash.replaceChildren('יש לך ', num(fmtMoney(m))); for (const q of L) q.el.classList.toggle('dear', q.price != null && !q.gain && q.state == null && q.price > m); cost(); }
  function told() { if (!E.msg || !last || performance.now() - last.t > 1200) return; E.msg.textContent = last.text; E.msg.classList.remove('on'); void E.msg.offsetWidth; E.msg.classList.add('on'); }
  const leave = () => { if (E.exit >= 0) U.answer(E.exit); else U.close(); };
  const WASD = { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' };
  return {
    show, load, money,
    hide() { cancelAnimationFrame(raf); el.classList.remove('big', 'few', 'side', 'rows', 'slim', 'duo', 'mid', 'mid4'); el.classList.add('glass'); el.replaceChildren(); L = []; cur = null; title = ''; pics = new Map(); for (const k of Object.keys(E)) delete E[k]; },
    say(text) { last = { text, t: performance.now() }; told(); }, // גם באמצע קנייה: המסך נבנה שוב מיד אחריה, וההודעה נשארת
    // true — המקש שלנו ולא מגיע למשחק. הטלפון (P) ומקשי F1–F12 ממשיכים
    key(code, e) {
      if (e && (e.ctrlKey || e.metaKey || e.altKey)) return false;
      const rep = !!(e && e.repeat), arrow = WASD[code] || (/^Arrow/.test(code) ? code : null), d = /^(?:Digit|Numpad)([1-9])$/.exec(code);
      if (arrow) { if (WASD[code] && rep) return true; U.nav.key(arrow); const q = L.find((x) => x.el === U.nav.current()); if (q && q !== cur) pick(q); return true; }
      if (d) { if (!rep) { const i = Number(d[1]) - 1, q = L.find((x) => x.i === i); if (q) { U.nav.focus(q.el); pick(q); } U.answer(i); } return true; }
      if (code === 'KeyF' || code === 'Enter' || code === 'NumpadEnter') { if (!rep && cur) U.answer(cur.i); return true; }
      if (code === 'KeyE' || code === 'Escape' || code === 'Backspace') { if (!rep) leave(); return true; }
      return code !== 'KeyP' && /^(Key[A-Z]|Space|Tab|Shift|Digit|Numpad|Page|Home|End)/.test(code);
    },
    state: () => ({ title, items: L.map((q) => ({ name: q.name, price: q.price ?? null, state: q.state ?? null, count: q.count || 0, group: q.group || '', note: q.note || '', pic: !!q.pic.firstChild || !!(q.art && q.art.none) })), rows, side, cur: cur && cur.name, buy: E.buy ? E.buy.textContent : '', say: E.say ? E.say.textContent : '', msg: E.msg ? E.msg.textContent : '' }),
  };
}
