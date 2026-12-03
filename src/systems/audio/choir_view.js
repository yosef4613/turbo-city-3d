/* ===== src/systems/audio/choir_view.js — החלון של נגן יוטיוב בתחנות "פרחי שמיים", "רדיו לולי", "קלאסי" ו"רוגע" (בקשת הבעלים; השם, התדר והצבע — station()) =====
   אלמנט אחד וקבוע (position: fixed, בתוך #hud) — ה-iframe של יוטיוב לא זז ב-DOM אף פעם (הזזה טוענת אותו מחדש). שני מצבים:
   - פינה: מעל המיני־מפה (פינה תחתונה), נגן 208×117 (מעל המינימום של יוטיוב 200×113) + שם השיר, "דלג" ו"כבה".
   - עיגון: אפליקציית הרדיו בטלפון שומרת מקום (dock(el)) — החלון "יושב" מעליו, לפחות 200×200, וחותך את מה שגולש מגוף הטלפון.
   בלי עדכון DOM בכל פריים: המקום נבדק 4 פעמים בשנייה (ובגלילה), והסגנון נכתב רק כשמשהו השתנה.
   לחיצה בתוך הנגן מעבירה את המקלדת ל-iframe — מחזירים אותה למשחק מיד (אחרת WASD לא מגיעים לרכב). ===== */
import './choir.css';

const MIN = 200;
const uiK = () => Math.min(1.4, Math.max(0.62, Math.min(innerWidth / 1920, innerHeight / 1080)));   // כמו ‎--ui-k‎ של ui

export function createChoirView(o) {
  // o: { parent: HTMLElement, onSkip(), onOff(), skipText (ברירת מחדל: "דלג לשיר הבא"; בהקלטות הארוכות — "להקלטה הבאה") }
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const root = el('div', 'tc-yt hidden');
  root.dir = 'rtl';
  const tag = el('span', 'tc-yt-tag', '');
  const title = el('b', 'tc-yt-t', '');
  const credit = el('small', 'tc-yt-c', '');
  const box = el('div', 'tc-yt-box');
  const msg = el('div', 'tc-yt-msg', '');
  const btn = (text, cls, fn) => {
    const b = el('button', 'tc-yt-b' + (cls ? ' ' + cls : ''), text);
    b.type = 'button';
    b.addEventListener('mousedown', (e) => e.preventDefault());     // בלי מיקוד — Enter במשחק לא "ילחץ" עליו
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); b.blur(); fn(); });
    return b;
  };
  const skipB = btn(o.skipText || 'דלג לשיר הבא', '', () => o.onSkip && o.onSkip());
  const offB = btn('כבה', 'off', () => o.onOff && o.onOff());
  root.append(el('div', 'tc-yt-head'), box, msg, el('div', 'tc-yt-bar'));
  root.children[0].append(tag, title, credit);
  root.children[3].append(skipB, offB);
  (o.parent || document.body).appendChild(root);

  const S = { dock: null, sc: null, key: '', shown: false, timer: null, info: {}, silent: false, dead: false };

  function scrollBox(n) {
    for (let p = n.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (/(auto|scroll|hidden)/.test(s.overflowY + s.overflowX)) return p;
    }
    return null;
  }
  /* כותב מיקום רק כשהשתנה */
  function place() {
    if (S.dead) return;
    let key, css;
    if (S.dock && S.dock.isConnected) {
      const r = S.dock.getBoundingClientRect();
      const w = Math.max(MIN, r.width), h = Math.max(MIN, r.height);
      const x = Math.round(r.left - (w - r.width) / 2), y = Math.round(r.top - (h - r.height) / 2);
      let clip = 'none';
      const sc = S.sc;
      if (sc && sc.isConnected) {
        const c = sc.getBoundingClientRect();
        const t = Math.max(0, Math.round(c.top - y)), b = Math.max(0, Math.round(y + h - c.bottom)), l = Math.max(0, Math.round(c.left - x)), rr = Math.max(0, Math.round(x + w - c.right));
        if (t || b || l || rr) clip = `inset(${t}px ${rr}px ${b}px ${l}px)`;
      }
      key = `d${x},${y},${Math.round(w)},${Math.round(h)},${clip}`;
      css = { left: x + 'px', top: y + 'px', width: Math.round(w) + 'px', height: Math.round(h) + 'px', bottom: '', clipPath: clip };
    } else {
      const k = uiK();
      key = `c${k}`;
      // מעל המיני־מפה (ui: left 26, bottom 26, 200×200 — בקנה המידה ‎--ui-k‎); החלון עצמו לא מוקטן (המינימום של יוטיוב)
      css = { left: Math.round(26 * k) + 'px', bottom: Math.round(244 * k) + 'px', top: '', width: '', height: '', clipPath: 'none' };
    }
    if (key === S.key) return;
    S.key = key;
    root.classList.toggle('docked', key[0] === 'd');
    Object.assign(root.style, css);
  }
  function arm(on) {
    clearInterval(S.timer); S.timer = null;
    if (on) S.timer = setInterval(place, 250);
  }
  const onScroll = () => { if (S.dock) place(); };
  const onResize = () => place();
  // לחיצה בנגן: המקלדת עוברת ל-iframe → מחזירים אותה למשחק
  const onBlur = () => setTimeout(() => {
    const f = box.querySelector('iframe');
    if (f && document.activeElement === f) { try { f.blur(); window.focus(); } catch (e) { /* */ } }
  }, 0);
  document.addEventListener('scroll', onScroll, true);
  window.addEventListener('resize', onResize);
  window.addEventListener('blur', onBlur);

  const setText = (n, t) => { t = t || ''; if (n.textContent !== t) n.textContent = t; };

  const view = {
    root,
    /** מקום חדש לנגן (div ריק בתוך החלון) — YT.Player מחליף אותו ב-iframe */
    mount() { const m = el('div', 'tc-yt-mount'); box.replaceChildren(m); S.silent = false; root.classList.remove('silent'); return m; },
    clear() { box.replaceChildren(); },
    /** מצב בדיקה: "נגן שקט" — בלי יוטיוב, רק הכותרת */
    silent(text) { S.silent = true; root.classList.add('silent'); const d = el('div', 'tc-yt-silent'); d.append(el('b', '', '♪ ' + (text || '')), el('small', '', 'נגן שקט — מצב בדיקה, בלי יוטיוב')); box.replaceChildren(d); },
    iframe: () => box.querySelector('iframe'),
    /** שם התחנה, התדר והצבע (data/radio/stations.json) */
    station(st) { if (!st) return; setText(tag, st.name + (st.freq ? ' · ' + st.freq : '')); if (st.color) root.style.setProperty('--yt-st', st.color); },
    setInfo(i) {
      setText(title, i.title ? '♪ ' + i.title : ''); setText(credit, i.credit); setText(msg, i.msg);
      root.classList.toggle('err', !!i.err);
      root.classList.toggle('has-msg', !!i.msg);
      if (S.silent && i.title) { const b = box.querySelector('.tc-yt-silent b'); if (b) setText(b, '♪ ' + i.title); }
    },
    show(on) {
      on = !!on; if (on === S.shown) return;
      S.shown = on; root.classList.toggle('hidden', !on);
      if (on) place();
    },
    get shown() { return S.shown; },
    /** el — המקום שאפליקציית הרדיו שמרה (או null: חזרה לפינה) */
    dock(n) {
      n = n && n.isConnected ? n : null;
      if (n === S.dock) return;
      S.dock = n; S.key = ''; S.sc = n ? scrollBox(n) : null;
      place();
      arm(!!n);
      if (n) { requestAnimationFrame(place); for (const ms of [120, 260, 400]) setTimeout(place, ms); }   // הטלפון עולה מלמטה (320 מ"ש)
    },
    get docked() { return !!S.dock; },
    rect() { const r = root.getBoundingClientRect(); const f = box.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), pw: Math.round(f.width), ph: Math.round(f.height) }; },
    destroy() {
      S.dead = true; arm(false);
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('blur', onBlur);
      root.remove();
    },
  };
  return view;
}
