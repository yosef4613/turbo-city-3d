// מסך הבחירה הגדול: כל חנות וכל נותן שירות, על כל המסך (בקשת הבעלים, 24.12: "מסך גדול עם תמונות של כל אופציה"; 30.12: "כל החנויות
// ונותני השירות … מסכי בחירה גדולים ומעוצבים מחדש עם תמונות"). מצויר בתוך חלון הבחירה (menus.js .choice).
//   U.choice(id, שם המקום, [{ id, label, item? }], { shop?, place? }) — המקום מזוהה לבד (themes.js · whereIs), וממנו המראה: תפריט מסעדה, קטלוג,
//   דלפק מלון, לוח נסיעות, מרפאה, בנק… התמונות הן צילומים מהמשחק (studio.js — מוצר או יוסף לובש; views.js — חדר, קומה, המקום עצמו).
//   'side' — לא מסך מלא: לוח בצד ימין, והעולם נראה לידו (הארון והשינה בבית).
//   item (לא חובה; בלעדיו קוראים מהשורה עצמה "שם · ₪מחיר — הסבר"): { name, price, note, say, state, count, group, art, wear, gain, verb }
//     group — כותרת מעל הכרטיסים · state — "כבר שלך" וכו' במקום מחיר · gain — מקבלים כסף · verb — הכתוב על הכפתור · wear — מזהה בגד (צילום על יוסף)
//     art — מה מצלמים: { kind, c, …} מוצר מ-models/ · { view: { room } | { storey, at } | { cam, look } } חדר במבנה · { city: { x, y, z, lx, ly, lz } } מקום בעיר ·
//           { car: { type, color } } רכב · { draw(canvas) } ציור משלך · { none: true } בלי תמונה
// מקשים: חצים / WASD / 1–9 — לבחור · F / Enter — לאשר (מעל ₪5,000 שואלים פעם אחת: sure.js) · במסך בלי מחירים 1–9 מבצע מיד · E / Esc — לצאת · עכבר: לחיצה מסמנת, לחיצה שנייה (או הכפתור) מאשרת; בלוח הצד, כשאין מחיר, לחיצה אחת מבצעת.
//     quiet — מכירה: לא נבחרת לבד בפתיחה · lead — כרטיס רחב בראש המסך (קניית העסק), והבחירה הראשונה נשארת על המוצרים · facts — שורות קצרות על הכרטיס עצמו · say — ההסבר בצד
import './shop.css';
import './place.css';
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

const VERBS = { menu: 'להזמין', market: 'לקנות', catalog: 'לקנות', desk: 'לבחור', board: 'לבחור', clinic: 'לקנות', civic: 'לבחור', tower: 'לעלות לכאן', bench: 'לקנות', talk: 'לבחור' };
const SIZE = { catalog: [264, 330], tower: [480, 270], desk: [420, 260], board: [240, 150] };

/** U: { money(), nav, answer(i), close(), api(id), ctx } */
export function createShopScreen(el, U) {
  let side = false, rows = false, L = [], cur = null, lib = null, wait = null, title = '', pics = new Map(), raf = 0, cash = null, last = null, th = null, seen = null, hid = false, heroK = '', heroT = 0, info = null, gen = 0, asked = null;
  const api = (id) => { try { return U.api(id); } catch { return null; } };
  const load = () => wait || (wait = Promise.all([import('./art.js'), import('./say.js'), import('./scenes.js'), import('./pics.js'), import('./studio.js'), import('./views.js'), import('./themes.js')]).then(([a, s, c, p, st, v, t]) => { lib = { art: (n, x) => a.productArt(n, x || (a.kindOf(n) ? null : c.sceneOf(n))), /* פעולה שאינה מוצר מקבלת ציור של הפעולה ולא שקית קניות */ say: s.sayOf, sceneFor: c.artFor, subjectOf: p.subjectOf, whereIs: t.whereIs, themeOf: t.themeOf, studio: U.ctx ? st.studio(U.ctx) : null, views: U.ctx ? v.createViews(U.ctx) : null }; }, () => { wait = null; }));
  /** כשנכנסים למקום: הקוד, והחומרים של הצילום — ברקע */
  const warm = () => load().then(() => { if (lib && lib.studio) lib.studio.warm(); });
  const shut = isExit;
  const E = {}; // האלמנטים של המסך הפתוח
  const isAct = (q) => VERB.test(q.name) || q.verb;

  function read(question, options) {
    L = options.map((o, i) => { const q = { ...parse(o.label), ...(o.item || {}), i, label: o.label }; if (o.item && !o.item.name && q.name === undefined) q.name = o.label; q.key = (q.group || '') + '|' + q.name.replace(/\s*\(\d+\)$/, ''); if (!q.art && /לאן נוסעים|כרטיס אל/.test(question)) q.art = { kind: 'ticket', t: 'רכבת' }; return q; }).filter((q) => !shut(options[q.i]));
    { const m = new Map(); for (const q of L) { const n = m.get(q.key) || 0; m.set(q.key, n + 1); if (n) q.key += '#' + n; } } // שני מוצרים באותו שם — לכל אחד ציור משלו
    { const G = [...new Set(L.filter((q) => q.lead).concat(L).map((q) => q.group || ''))]; L.sort((a, b) => G.indexOf(a.group || '') - G.indexOf(b.group || '') || a.i - b.i); } // כל סוג יחד
  }
  function show(question, options, mode, x) { asked = null;
    side = mode === 'side'; info = x || info || {};
    if (!lib) { const me = ++gen; title = question; el.classList.add('big'); el.classList.remove('glass'); el.replaceChildren(h('div', { class: 'sh-panel ps wait' })); read(question, options); load().then(() => { if (me === gen && lib) show(question, options, mode, x); }); return; }
    gen++; const same = title === question && cur ? { key: cur.key, top: E.list ? E.list.scrollTop : 0, at: L.indexOf(cur) } : null;
    title = question; if (!same) pics = new Map(); read(question, options);
    const exit = options.findIndex(shut); E.exit = exit; if (side) showSide(question, same); else showFull(question, same);
    money(); if (same) told();
    const at = (same && (L.find((q) => q.key === same.key) || L[Math.min(same.at, L.length - 1)])) || L.find((q) => q.gain && !q.quiet) || (side && L.find((q) => q.state != null && !q.no)) || L.find((q) => !q.lead && !q.no) || L.find((q) => !q.no) || L[0] || null;
    U.nav.setScope(E.list, at ? at.el : false); if (same) E.list.scrollTop = same.top; pick(at); cancelAnimationFrame(raf); paint();
  }
  const priceTag = (q) => (q.state != null ? h('span', { class: 'st', text: q.state }) : q.price != null ? h('span', { class: 'pr' + (q.gain ? ' gain' : '') }, num(fmtMoney(q.price))) : null);
  const go = (q) => () => { if (cur === q || ((side || (th && th.layout === 'talk')) && q.price == null)) U.answer(q.i); else { U.nav.focus(q.el); pick(q); } };
  const exitBtn = () => h('div', { class: 'sh-exit tc-interactive', role: 'button', on: { click: () => leave() } }, h('span', { class: 'keycap', text: 'E' }), 'לצאת');
  function parts() { E.nm = h('h3'); E.say = h('p', { class: 'say' }); E.note = h('p', { class: 'nt' }); E.have = h('p', { class: 'hv' }); E.price = h('div', { class: 'cost' }); E.left = h('div', { class: 'left' }); E.buy = h('div', { class: 'sh-buy tc-interactive', role: 'button', on: { click: () => cur && U.answer(cur.i) } }); E.cash = h('div', { class: 'sh-cash' }); E.msg = h('div', { class: 'sh-msg' }); cash = null; }
  function groups(card, cls) { E.list = h('div', { class: 'sh-list' }); let box = null, name = null; for (const q of L) { if (!box || (q.group || '') !== name) { name = q.group || ''; if (name) E.list.append(h('h4', null, h('span', { text: name }))); box = h('div', { class: 'sh-grid' + (cls || '') }); E.list.append(box); } card(q); box.append(q.el); } }

  // ---------- המסך המלא ----------
  function showFull(question, same) {
    const w = lib.whereIs(api, info.id, info.o); th = lib.themeOf(w, question); const n = L.length;
    const subj = L.map((q) => lib.subjectOf(q, api, th.key)), base = L.filter((q) => !q.lead).length, all = n > 0 && L.filter((q, i) => subj[i] && !q.lead).length >= base - (n > 5 ? 1 : 0); L.forEach((q, i) => { q.subj = all || subj[i] && !/^(model|flat)$/.test(subj[i].type) ? subj[i] : null; }); const pic = L.some((q) => q.subj);
    if (!pic && th.layout !== 'board' && th.layout !== 'tower') th = { ...th, from: th.layout, layout: 'talk' }; rows = !pic || th.layout === 'board'; const sz = SIZE[th.layout] || [320, 240];
    groups((q) => {
      const own = q.state != null; q.pic = q.subj ? h('canvas', { class: 'pic', width: sz[0], height: sz[1] }) : null; if (q.pic) q.pic._q = q; const nm = q.name.replace(/^(.+?) · (רמה \d)$/, '$1 · $2');
      q.el = h('button', { class: 'sh-card tc-interactive' + (q.no ? ' no' : own ? ' own' : '') + (q.gain ? ' gain' : '') + (q.lead ? ' lead' : '') + (q.facts ? ' facts' : '') + (q.pic ? '' : ' bare'), type: 'button', data: { nav: '1', opt: String(q.i) }, on: { click: go(q) } },
        q.pic ? h('span', { class: 'ph' }, q.pic) : null, h('span', { class: 'n', text: q.i < 9 ? String(q.i + 1) : '' }), q.count ? h('span', { class: 'cnt', text: `יש לך ${q.count}` }) : null,
        h('span', { class: 'tx' }, h('span', { class: 'nm', text: nm }), q.note && (q.lead || q.note.length < 60) ? h('small', { text: q.note }) : null, ...(q.facts || []).map((t) => h('small', { class: 'ft', text: t }))), h('span', { class: 'dots' }), priceTag(q) || (th.layout === 'talk' || th.layout === 'tower' ? null : h('span', { class: 'go', text: q.tag || q.verb || 'לבחור' })));
    });
    parts(); E.hero = h('canvas', { class: 'hero', width: th.layout === 'catalog' ? 640 : 960, height: th.layout === 'catalog' ? 860 : 660 }); E.heroBox = h('div', { class: 'ps-hero' }, E.hero, h('div', { class: 'shade' })); E.bg = h('canvas', { class: 'ps-bg', width: 480, height: 270 }); E.logo = h('div', { class: 'ps-logo' }); heroK = '';
    const name = question || '', key = (t) => h('span', { class: 'keycap', text: t }), P = h('div', { class: `sh-panel ps L-${th.layout}` + (th.tex ? ' tx-' + th.tex : '') + (th.light ? ' lite' : '') + (th.serif ? ' serif' : '') + (pic ? '' : ' nopic') + (th.from ? ' from-' + th.from : '') + ` n${n < 3 ? 2 : n < 5 ? 4 : n < 7 ? 6 : n < 9 ? 8 : 12}`, on: { wheel: (e) => e.stopPropagation() } });
    P.style.setProperty('--d', th.c[0]); P.style.setProperty('--a', th.c[1]); P.style.setProperty('--l', th.c[2]); P.style.setProperty('--on', ink(th.c[1])); P.style.setProperty('--ah', th.layout === 'kids' ? '#22304a' : th.light || /^(catalog|clinic)$/.test(th.layout) ? th.c[0] : readable(th.c[1], th.c[0])); // כתב מודגש: כהה על מסך בהיר, בהיר על מסך כהה
    P.append(E.bg, h('div', { class: 'ps-tex' }), h('header', null, E.logo, h('div', { class: 'tt' }, th.sub ? h('small', { text: th.sub }) : null, h('h2', { text: name })), E.cash, exitBtn()),
      h('div', { class: 'sh-in' }, E.list, E.heroBox, h('aside', null, h('div', { class: 'what' }, E.nm, E.say, E.note, E.have), h('div', { class: 'deal' }, h('div', { class: 'sum' }, E.price, E.left), E.buy))),
      h('footer', null, h('span', null, key('▲▼◀▶'), ' לבחור'), h('span', null, key('F'), ' לאשר'), h('span', null, key('E'), ' לצאת'), n > 1 ? h('span', { class: 'dim', text: L.some((q) => q.price != null && !q.gain) ? `מספר 1–${Math.min(9, n)} בוחר, F מאשר` : `או מספר, 1–${Math.min(9, n)}` }) : null, E.msg));
    el.classList.remove('side', 'rows', 'slim', 'duo', 'few', 'mid', 'mid4', 'glass'); el.classList.add('big'); el.replaceChildren(P); { const r = E.heroBox, W = r.clientWidth, H = r.clientHeight; if (W > 60 && H > 60) { const k = Math.min(1, 1100 / W, 900 / H) || 1; E.hero.width = Math.round(W * k); E.hero.height = Math.round(H * k); } } { const p = L.find((q) => q.pic), r = p && p.pic.parentElement, W = r ? r.clientWidth : 0, H = r ? r.clientHeight : 0; if (H > 50 && Math.abs(W / H - sz[0] / sz[1]) > 0.04 && /^(civic|bank|clinic|vitrine|tech|kids|bench|dock|market)$/.test(th.layout) && P.querySelectorAll('.sh-grid').length === 1) for (const q of L) if (q.pic) q.pic.height = Math.round(Math.min(420, (sz[0] * H) / W)); } // וגם הכרטיסים
    logo(); cover(true, same); // התמונה הגדולה ביחס של המסגרת שלה: שום דבר לא נחתך
    if (seen) seen.disconnect(); seen = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((Q) => { for (const e of Q) { e.target.dataset.seen = e.isIntersecting ? '1' : ''; if (e.isIntersecting) shoot(e.target._q); } }, { root: E.list, rootMargin: '220px 0px' }); for (const q of L) if (q.pic) { if (seen) seen.observe(q.pic); else shoot(q); }
  }
  // הלוגו של העסק, מהמותגים של העיר; בלי לוגו — רק השם
  function logo() {
    const b = th.brand, box = E.logo, me = gen; if (!b) return; import('../../city/brands.js').then(async (B) => {
      if (B.loadArt) await B.loadArt(b).catch(() => 0);
      if (B.hasPart(b, 'logo')) { const c = h('canvas', { width: 420, height: 150 }), draw = () => { const g = c.getContext('2d'); g.clearRect(0, 0, 420, 150); return B.drawBrandBitmap(g, b, 'logo', 0, 0, 420, 150); }; const p = B.brandBitmap(b, 'logo', 420, 150); if (p) await p; if (me === gen && draw()) { box.append(c); box.classList.add('on'); } }
      else if (B.hasExtra(b)) { const c = h('canvas', { width: 150, height: 150 }); if (B.drawExtraLogo(c.getContext('2d'), b, 0, 0, 150) !== false && me === gen) { box.append(c); box.classList.add('on'); } }
    }).catch(() => {});
  }
  // המסך אטום: העולם לא מצויר מאחוריו (המחשב פנוי לצילומים), והרקע — צילום אחד מטושטש של המקום
  function cover(on, same) {
    const R = api('render'); if (on) { if (R && R.hideWorld && !hid) { R.hideWorld(true); hid = true; } if (lib.views && !same) { const me = gen, c = E.bg; lib.views.here(c).then((ok) => { if (ok && me === gen) { c.classList.add('on'); cover.last = c; if (E.heroBox && E.heroBox.dataset.k === 'here') heroHere(); } }); } else if (same && cover.last && E.bg) { E.bg.getContext('2d').drawImage(cover.last, 0, 0); E.bg.classList.add('on', 'now'); cover.last = E.bg; } }
    else if (hid) { hid = false; if (R && R.hideWorld) R.hideWorld(false); }
  }
  const opts = () => ({ set: th.set, bg: null });
  function shoot(q) {
    if (!q || q.asked || !q.subj || !q.pic) return; q.asked = true; const c = q.pic, me = gen, done = (ok) => { if (ok) c.classList.add('ready'); else if (me === gen && c.isConnected) { flat(q, c); c.classList.add('ready', 'flat'); } };
    const old = pics.get(q.key); if (old && old.width === c.width) { c.getContext('2d').drawImage(old, 0, 0); done(true); pics.set(q.key, c); return; } pics.set(q.key, c); take(q.subj, c).then(done, () => done(false));
  }
  function take(s, c) {
    if (s.type === 'room') return lib.views.room(c, s.v); if (s.type === 'city') return lib.views.city(c, s.p); if (s.type === 'draw') { s.draw(c); return Promise.resolve(true); }
    if (s.type === 'car') { const P = api('vehicles') && api('vehicles').photo && api('vehicles').photo(); return P ? P.shot(s.car, c) : Promise.resolve(false); }
    return lib.studio ? lib.studio.shot(s, c, opts()) : Promise.resolve(false);
  }
  const flat = (q, c) => { const a = lib.art(q.name, q.art && q.art.kind ? q.art : null), g = c.getContext('2d'), k = Math.min(c.width / a.width, c.height / a.height); g.fillStyle = '#dfe7eb'; g.fillRect(0, 0, c.width, c.height); g.drawImage(a, (c.width - a.width * k) / 2, (c.height - a.height * k) / 2, a.width * k, a.height * k); };
  // התמונה הגדולה: מוצר או יוסף — מסתובבים לאט; חדר — צילום; בלי תמונה — המקום עצמו
  function hero(q) {
    if (side || !E.hero || !lib) return; const s = q && q.subj && q.subj.type !== 'flat' ? q.subj : null, k = s ? q.key : 'here'; /* flat — ציור קטן: הגדולה היא המקום עצמו */ if (k === heroK) return; heroK = k; clearTimeout(heroT); const box = E.heroBox, c = E.hero, me = gen;
    if (lib.studio && (!s || !/model|wear/.test(s.type))) lib.studio.turn(null); { const P = hero.car; if (P && (!s || s.type !== 'car')) { P.turn(null); hero.car = null; } }
    box.dataset.k = s ? s.type : 'here'; if (!s) { heroHere(); return; }
    let free = 1; if (s.type === 'car') { const b = box.getBoundingClientRect(), l = E.list.getBoundingClientRect(), f = b.width ? (l.left - b.left) / b.width : 1; if (f > 0.3 && f < 0.97 && l.right > b.right - b.width * 0.2 && l.top < b.bottom - b.height * 0.2) free = f; c.dataset.free = free.toFixed(3); } // הרשימה מכסה חלק מהתמונה: הרכב כולו בשטח הפנוי
    const small = pics.get(q.key), g = c.getContext('2d'); if (small && small.classList.contains('ready')) { const z = Math.max(c.width / small.width, c.height / small.height); g.imageSmoothingQuality = 'high'; if (free < 1) g.clearRect(0, 0, c.width, c.height); g.drawImage(small, (c.width * free - small.width * z) / 2, (c.height - small.height * z) / 2, small.width * z, small.height * z); box.classList.add('on'); } else box.classList.remove('on');
    const ok = () => { if (me === gen && heroK === k) { box.classList.add('on'); box.classList.remove('soft'); } }; box.classList.add('soft');
    heroT = setTimeout(() => { if (me !== gen || heroK !== k) return; if (s.type === 'model' || s.type === 'wear') { c.dataset.on = ''; if (lib.studio) lib.studio.turn(s.type === 'wear' ? { ...s, focus: s.focus === 'body' || s.focus === 'legs' ? 'all' : s.focus } : s, c, opts()).then((y) => { if (y) setTimeout(ok, 40); }); } else if (s.type === 'car') { const P = api('vehicles').photo(); hero.car = P; P.turn(s.car, c).then((y) => y && ok()); } else take(s, c).then((y) => y && ok()); }, small ? 110 : 20); // רצים על הכרטיסים בחצים — מצלמים רק את מי שעצרו עליו
  }
  function heroHere() { const c = E.hero, b = cover.last || E.bg; if (!c || !b || !b.classList.contains('on')) return; const me = gen, box = E.heroBox; if (box.dataset.shot === '1') { box.classList.add('on'); return; } box.dataset.shot = '1'; lib.views.here(c).then((ok) => { if (ok && me === gen) box.classList.add('on'); }); }

  // ---------- לוח הצד ----------
  function showSide(question) {
    th = null; cover(false); { const A = L.map((q) => q.art || lib.sceneFor(q)), all = A.every(Boolean); L.forEach((q, i) => { if (!q.art || (!q.art.kind && !q.art.draw)) q.art = (all && A[i] && (A[i].kind !== undefined || A[i].draw) && A[i]) || { kind: null, none: true }; }); } // לכולם ציור, או לאף אחד
    rows = L.some((q) => !q.art || q.art.none) || L.some((q) => q.name.length > 26);
    groups((q) => { const own = q.state != null, tag = priceTag(q) || h('span', { class: 'go', text: q.verb || 'לבחור' }); q.pic = h('span', { class: 'pic' });
      q.el = h('button', { class: 'sh-card tc-interactive' + (q.no ? ' no' : own ? ' own' : '') + (q.gain ? ' gain' : '') + (q.lead ? ' lead' : '') + (q.facts ? ' facts' : ''), type: 'button', data: { nav: '1', opt: String(q.i) }, on: { click: go(q) } }, q.art && q.art.none ? null : q.pic, q.i < 9 ? h('span', { class: 'n', text: String(q.i + 1) }) : null, q.count ? h('span', { class: 'cnt', text: `יש לך ${q.count}` }) : null, h('span', { class: 'nm' }, h('span', { text: q.name }), q.note && (rows || q.note.length < 34) ? h('small', { text: q.note }) : null, ...(q.facts || []).map((t) => h('small', { text: t }))), rows && !own && q.price == null ? null : tag); });
    parts(); el.classList.add('big', 'side'); el.classList.remove('glass'); el.classList.toggle('rows', rows); el.classList.toggle('slim', L.length < 10); el.classList.toggle('duo', L.length === 2 || L.length === 4);
    el.replaceChildren(h('div', { class: 'sh-panel', on: { wheel: (e) => e.stopPropagation() } }, h('header', null, h('h2', { text: question || '' }), exitBtn()), h('div', { class: 'sh-in' }, E.list), h('footer', null, h('div', { class: 'sh-now' }, E.nm, E.note), E.msg, E.buy)));
  }
  // לוח הצד: הציורים בכמה פריימים, עד 7 מ"ש בכל אחד — הפתיחה לא נתקעת
  function paint() {
    if (!lib || !side) return; const t = performance.now(); let left = 0;
    for (const q of L) { if (q.pic.firstChild || (q.art && q.art.none)) continue; let c = pics.get(q.key); if (!c && performance.now() - t < 7) { c = lib.art(q.name, q.art); pics.set(q.key, c); } if (c) q.pic.append(c); else left++; }
    if (left) raf = requestAnimationFrame(paint);
  }
  function pick(q) {
    if (asked && asked !== q) { asked = null; last = null; E.msg.textContent = ''; if (U.unsure) U.unsure(); } cur = q; if (!q || !E.nm) return; const say = q.say || (lib && lib.say(q.name)) || '';
    E.nm.textContent = q.name; E.say.textContent = say; E.note.textContent = q.note && q.note !== say && !(rows && side) ? q.note : ''; E.have.textContent = q.state != null ? q.state : q.count ? `יש לך כבר ${q.count}` : '';
    hero(q); cost();
  }
  function cost() {
    const q = cur; if (!q || !E.buy) return; const m = U.money(), short = q.price != null && !q.gain && q.state == null && m < q.price;
    E.price.replaceChildren(...(q.price != null && q.state == null ? [num(fmtMoney(q.price))] : [])); E.price.className = 'cost' + (q.gain ? ' gain' : short ? ' short' : ''); E.left.textContent = q.price != null && q.state == null && !short ? (q.gain ? `יהיו לך ${fmtMoney(m + q.price)}` : `יישאר לך ${fmtMoney(m - q.price)}`) : '';
    const text = q.no ? 'עוד אי אפשר' : q.verb || (q.facts && q.price != null && q.state == null && !short ? 'לקנות' : '') || (side && q.price == null ? q.state || 'לבחור' : q.state != null ? 'כבר יש לך' : short ? `חסרים לך ${fmtMoney(q.price - m)}` : isAct(q) ? (q.name.length < 26 ? q.name.replace(/\s*\(\d+\)$/, '') : 'לאשר') : (th && q.price == null ? (/^(menu|market|catalog|clinic|bench)$/.test(th.layout) ? 'לבחור' : VERBS[th.layout]) : th && VERBS[th.layout] !== 'לבחור' && VERBS[th.layout]) || (q.price != null ? 'לקנות' : 'לבחור'));
    const sure = asked === q; E.buy.className = 'sh-buy tc-interactive' + (sure ? ' sure' : '') + (short || q.no || (q.state != null && !q.verb) || /נעול/.test(q.verb || '') ? ' off' : ''); E.buy.replaceChildren(h('span', { class: 'keycap', text: 'F' }), sure ? `בטוח? לשלם ${fmtMoney(q.price)}` : text);
  }
  function money() { const m = U.money(); if (m === cash || !E.cash) return; cash = m; E.cash.replaceChildren('יש לך ', num(fmtMoney(m))); for (const q of L) q.el.classList.toggle('dear', q.price != null && !q.gain && q.state == null && q.price > m); cost(); }
  function told() { if (!E.msg || !last || performance.now() - last.t > 1200) return; E.msg.textContent = last.text; E.msg.classList.remove('on'); void E.msg.offsetWidth; E.msg.classList.add('on'); }
  const leave = () => { if (asked) { asked = null; last = null; E.msg.textContent = ''; E.msg.classList.remove('on'); if (U.unsure) U.unsure(); cost(); return; } if (E.exit >= 0) U.answer(E.exit); else U.close(); };
  const WASD = { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' };
  return {
    show, load, warm, money,
    hide() { gen++; asked = null; cancelAnimationFrame(raf); clearTimeout(heroT); if (seen) seen.disconnect(); seen = null; if (lib) { if (lib.studio) lib.studio.drop(); if (lib.views) lib.views.drop(); } if (hero.car) { hero.car.drop(); hero.car = null; } cover(false); cover.last = null; el.classList.remove('big', 'few', 'side', 'rows', 'slim', 'duo', 'mid', 'mid4'); el.classList.add('glass'); el.replaceChildren(); L = []; cur = null; title = ''; th = null; info = null; heroK = ''; pics = new Map(); for (const k of Object.keys(E)) delete E[k]; },
    say(text) { last = { text, t: performance.now() }; told(); }, // גם באמצע קנייה: המסך נבנה שוב מיד אחריה, וההודעה נשארת
    sure(i) { const q = L.find((x) => x.i === i); if (!q) return; if (q !== cur) { if (q.el) U.nav.focus(q.el); pick(q); } asked = q; cost(); last = { text: 'קנייה גדולה: F לאשר, E לבטל', t: performance.now() }; told(); },
    // true — המקש שלנו ולא מגיע למשחק. הטלפון (P) ומקשי F1–F12 ממשיכים
    key(code, e, digitPicks) {
      if (e && (e.ctrlKey || e.metaKey || e.altKey)) return false;
      const rep = !!(e && e.repeat), arrow = WASD[code] || (/^Arrow/.test(code) ? code : null), d = /^(?:Digit|Numpad)([1-9])$/.exec(code);
      if (arrow) { if (WASD[code] && rep) return true; U.nav.key(arrow); const q = L.find((x) => x.el === U.nav.current()); if (q && q !== cur) pick(q); return true; }
      if (d) { if (!rep) { const i = Number(d[1]) - 1, q = L.find((x) => x.i === i); if (q) { if (q.el) U.nav.focus(q.el); pick(q); } if (!q || !digitPicks) U.answer(i); } return true; }
      if (code === 'KeyF' || code === 'Enter' || code === 'NumpadEnter') { if (!rep && cur) U.answer(cur.i); return true; }
      if (code === 'KeyE' || code === 'Escape' || code === 'Backspace') { if (!rep) leave(); return true; }
      return code !== 'KeyP' && /^(Key[A-Z]|Space|Tab|Shift|Digit|Numpad|Page|Home|End)/.test(code);
    },
    state: () => ({ title, layout: th ? th.layout : null, place: th ? th.key : null, items: L.map((q) => ({ i: q.i, name: q.name, price: q.price ?? null, state: q.state ?? null, count: q.count || 0, group: q.group || '', note: q.note || '', pic: side ? !!(q.pic && q.pic.firstChild) || !!(q.art && q.art.none) : true, shot: q.subj ? q.subj.type : null, ready: !!(q.pic && q.pic.classList.contains('ready')), flat: !!(q.pic && q.pic.classList.contains('flat')) })), rows, side, cur: cur && cur.name, buy: E.buy ? E.buy.textContent : '', say: E.say ? E.say.textContent : '', msg: E.msg ? E.msg.textContent : '', hero: E.heroBox ? { type: E.heroBox.dataset.k, on: E.heroBox.classList.contains('on') } : null, studio: lib && lib.studio ? lib.studio.stats() : null }),
  };
}
const lum = (c) => { const n = parseInt(String(c).slice(1), 16), f = (v) => { v /= 255; return v < 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
const ink = (c) => (lum(c) > 0.32 ? '#17120a' : '#ffffff');
// צבע ההדגשה ככתב על הרקע הכהה של המקום: מבהירים עד שהוא נקרא
function readable(c, bg) { let n = parseInt(String(c).slice(1), 16), v = [n >> 16, (n >> 8) & 255, n & 255]; const b = Math.min(0.06, lum(bg)); for (let i = 0; i < 14; i++) { const s = '#' + v.map((x) => Math.round(x).toString(16).padStart(2, '0')).join(''); if ((lum(s) + 0.05) / (b + 0.05) > 6) return s; v = v.map((x) => x + (255 - x) * 0.14); } return '#ffe9b8'; }
