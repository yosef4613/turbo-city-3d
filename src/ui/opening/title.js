// מסך הפתיחה החי: מעוף קולנועי מעל העיר בשעת זהב (data/opening/title.json — שוטים אוויריים בלולאה, מעבר דרך שחור),
// מאחורי התפריט של ui (הלוגו והכפתורים — של menus.js). כאן: השקיפות של הרקע, כיתוב המקום, מוזיקה, ותפריט המשבצות.
// התפריט של ui נשאר — מוסיפים לו: "המשך" עם שם השמירה, "טען משחק" (3 משבצות), ו"משחק חדש" שעובר דרך בחירת משבצת.
// ניווט במקלדת: כל כפתור עם data-nav (nav.js של ui בוחר אותם לבד).
import { createResolver, shotCamera } from './cine.js';
import { h } from './dom.js';

export function createTitle(U, slots, hooks) {
  const R = createResolver(U);
  const T = { data: null, on: false, i: 0, t: 0, fading: false, menuEl: null, observer: null, prevTod: null, prevStation: null, panel: null, panelOpen: false };

  const fadeEl = h('div', { class: 'tco-tfade' });
  const placeEl = h('div', { class: 'tco-tplace' }, h('b'), h('small'));
  const shade = h('div', { class: 'tco-tshade' });
  const PLACE = { bay: ['המפרץ', 'שעת זהב'], bridge: ['הגשר התלוי', 'מעל הנהר'], downtown: ['מרכז העסקים', 'שעת זהב'], lighthouse: ['המגדלור', 'האי'], promenade: ['הטיילת', 'לאורך החוף'] };

  async function load() {
    if (!T.data) T.data = await U.ctx.data.json('opening/title.json').catch(() => null);
    return T.data;
  }
  const menuEl = () => T.menuEl || (T.menuEl = U.rootEl.querySelector(':scope > .menu'));

  // ===== המעוף =====
  async function start() {
    if (T.on) return;
    const d = await load();
    const m = menuEl();
    if (!m) return;
    T.on = true;
    m.classList.add('tco-live');
    if (!shade.parentNode) m.insertBefore(shade, m.firstChild.nextSibling);
    if (!fadeEl.parentNode) U.rootEl.insertBefore(fadeEl, m);
    if (!placeEl.parentNode) m.appendChild(placeEl);
    const ct = U.api('core', 'time');
    T.prevTod = ct ? ct.tod : null;
    if (d && Number.isFinite(d.tod)) U.api('core', 'setTime', d.tod);
    T.prevStation = U.api('audio', 'station');
    U.api('audio', 'setStation', (d && d.music) || 'classic');
    T.i = 0; T.t = 0;
    showPlace();
    fadeEl.classList.add('on');
    setTimeout(() => fadeEl.classList.remove('on'), 60);
    hookMenu();
    if (hooks && hooks.onStart) hooks.onStart();
  }
  function stop({ restore = true, film = false } = {}) {
    if (!T.on) return;
    T.on = false;
    const m = menuEl();
    if (m) m.classList.remove('tco-live');
    closePanel();
    placeEl.classList.remove('on');
    fadeEl.classList.remove('on');
    U.api('player', 'cameraCut', null);
    if (restore && Number.isFinite(T.prevTod)) U.api('core', 'setTime', T.prevTod);
    if (T.prevStation && !film) U.api('audio', 'setStation', T.prevStation); // המוזיקה של מסך הפתיחה → התחנה של השחקן (בסרט — המוזיקה של הסרט)
    if (hooks && hooks.onStop) hooks.onStop();
  }
  function showPlace() {
    const shot = T.data && T.data.shots[T.i];
    if (!shot) return;
    const p = shot.place || PLACE[shot.id] || ['טורבו סיטי', ''];
    placeEl.children[0].textContent = p[0];
    placeEl.children[1].textContent = p[1] || '';
    placeEl.classList.remove('on');
    setTimeout(() => { if (T.on) placeEl.classList.add('on'); }, 700);
  }
  function frame(dt) {
    if (!T.on || !T.data || !T.data.shots.length) return;
    T.t += Math.min(dt, 0.1);
    const shot = T.data.shots[T.i];
    const dur = shot.dur || 10;
    const fade = (T.data.fadeMs || 900) / 1000;
    if (!T.fading && T.t >= dur - fade) { T.fading = true; fadeEl.classList.add('on'); placeEl.classList.remove('on'); }
    if (T.t >= dur) {
      T.i = (T.i + 1) % T.data.shots.length;
      T.t = 0;
      T.fading = false;
      // החיתוך קורה מאחורי השחור; מחזיקים את השעה (השעון עוצר בתפריט, אבל ליתר ביטחון)
      if (Number.isFinite(T.data.tod)) U.api('core', 'setTime', T.data.tod);
      setTimeout(() => fadeEl.classList.remove('on'), 80);
      showPlace();
    }
    const s2 = T.data.shots[T.i];
    U.api('player', 'cameraCut', { ...shotCamera(R, s2, T.t), then: 'hold' });
  }

  // ===== התפריט =====
  const mkBtn = (text, on, cls = '', sub) => h('button', { class: 'btn tc-interactive tco-btn ' + cls, data: { nav: '1', tco: '1' }, on: { click: (e) => { e.stopPropagation(); on(); } } }, h('span', { text }), sub ? h('small', { text: sub }) : null);
  function hookMenu() {
    const m = menuEl();
    const ttl = m && m.querySelector('.ttl-menu');
    if (!ttl) return;
    decorate(ttl);
    if (!T.observer) {
      T.observer = new MutationObserver(() => { if (!ttl.querySelector('[data-tco]')) decorate(ttl); });
      T.observer.observe(ttl, { childList: true });
      // לחיצה על "המשך" / "משחק חדש" של ui → שלנו (בשלב הלכידה, לפני המאזין של הכפתור)
      ttl.addEventListener('click', (e) => {
        const b = e.target && e.target.closest && e.target.closest('button');
        if (!b || b.dataset.tco) return;
        const txt = (b.textContent || '').trim();
        if (txt.startsWith('המשך')) { e.stopPropagation(); e.preventDefault(); hooks.continueGame(); }
        else if (txt.startsWith('משחק חדש')) { e.stopPropagation(); e.preventDefault(); openPanel('new'); }
      }, true);
    }
  }
  function decorate(ttl) {
    for (const e of ttl.querySelectorAll('[data-tco]')) e.remove(); // חוזרים למסך הפתיחה בלי שהתפריט נבנה מחדש — שלא יהיו שני "טען משחק"
    const btns = [...ttl.querySelectorAll('button')];
    const latest = slots.latest();
    for (const b of btns) {
      const txt = (b.textContent || '').trim();
      if (txt.startsWith('המשך')) {
        b.classList.add('tco-cont');
        if (latest && !b.querySelector('small')) b.appendChild(h('small', { text: slots.label(latest) }));
      }
    }
    const anyUsed = slots.list().some((s) => s.used) || U.api('core', 'hasSave', 'auto');
    const settingsBtn = btns.find((b) => (b.textContent || '').trim().startsWith('הגדרות'));
    if (anyUsed) {
      const lb = mkBtn('טען משחק', () => openPanel('load'));
      if (settingsBtn) ttl.insertBefore(lb, settingsBtn); else ttl.appendChild(lb);
    } else {
      ttl.appendChild(h('i', { data: { tco: '1' }, style: { display: 'none' } }));
    }
  }

  // ===== המשבצות =====
  function openPanel(mode) {
    const m = menuEl();
    const scr = m && m.querySelector('.ttl-menu') && m.querySelector('.ttl-menu').parentNode;
    if (!scr) return;
    closePanel();
    const list = slots.list();
    const rows = list.map((s, i) => {
      const parts = s.parts;
      const b = h('button', { class: 'btn tc-interactive tco-slot' + (s.used ? '' : ' empty'), data: { nav: '1', tco: '1', slot: s.slot } },
        h('span', { class: 'n', text: String(i + 1) }),
        h('span', { class: 'tx' },
          h('b', { text: parts ? parts.chapter : s.used ? 'משחק שמור' : 'משבצת ריקה' }),
          h('small', { text: parts ? `${parts.place} · זמן משחק ${parts.time}` : mode === 'new' ? 'מתחילים כאן משחק חדש' : '—' })));
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        if (mode === 'load') { if (s.used) hooks.loadSlot(s.slot); return; }
        if (s.used && !b.classList.contains('arm')) {
          for (const x of T.panel.querySelectorAll('.arm')) { x.classList.remove('arm'); x.querySelector('small').textContent = x._sub; }
          b._sub = b.querySelector('small').textContent;
          b.classList.add('arm');
          b.querySelector('small').textContent = 'לחץ שוב כדי למחוק ולהתחיל כאן מההתחלה';
          return;
        }
        hooks.newGame(s.slot);
      });
      if (mode === 'load' && !s.used) b.classList.add('dis');
      return b;
    });
    T.panel = h('div', { class: 'tco-slots glass', data: { mode } },
      h('h3', { text: mode === 'new' ? 'משחק חדש — בחר משבצת' : 'טען משחק' }),
      ...rows,
      mkBtn('חזרה', () => closePanel(), 'tco-back'));
    scr.appendChild(T.panel);
    scr.classList.add('tco-panel');
    T.panelOpen = true;
    // הניווט במקלדת של ui: מסמנים ישירות את המשבצת הראשונה (בלי keydown מלאכותי — הוא נשאר "לחוץ" ב-core, R5-01)
    // משחק חדש: על משבצת ריקה, ואם אין — על "חזרה". אף פעם לא על משחק שמור. טעינה: על המשחק האחרון
    const last = mode === 'load' ? slots.latest() : null;
    const first = (mode === 'new' ? T.panel.querySelector('.tco-slot.empty') || T.panel.querySelector('.tco-back') : (last && T.panel.querySelector(`.tco-slot[data-slot="${last}"]`)) || T.panel.querySelector('.tco-slot:not(.dis)')) || T.panel.querySelector('[data-nav]');
    if (U.menuFocus) U.menuFocus(first);
  }
  function closePanel() {
    if (!T.panel) return;
    const scr = T.panel.parentNode;
    T.panel.remove();
    T.panel = null;
    T.panelOpen = false;
    if (scr) scr.classList.remove('tco-panel');
    const b = T.on && scr && scr.querySelector('.ttl-menu [data-nav]');
    if (b && U.menuFocus) U.menuFocus(b);
  }

  function dispose() {
    stop({ restore: false });
    if (T.observer) T.observer.disconnect();
    for (const e of [fadeEl, placeEl, shade]) e.remove();
  }

  // "המשך" / "משחק חדש" של התפריט של ui (עכבר ומקלדת — menus.js → U.titleAction)
  function menuAction(kind) {
    if (kind === 'continue') hooks.continueGame();
    else openPanel('new');
  }

  return {
    load, start, stop, frame, openPanel, closePanel, dispose, menuAction,
    get on() { return T.on; },
    state: () => ({ on: T.on, shot: T.data && T.data.shots[T.i] ? T.data.shots[T.i].id : null, t: Math.round(T.t * 10) / 10, panel: T.panel ? T.panel.dataset.mode : null }),
  };
}
