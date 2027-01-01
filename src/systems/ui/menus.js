// התפריטים: מסך הפתיחה (הלוגו החי מ-quarry/ui — "המשך / משחק חדש / הגדרות"), ההפסקה (Esc), ההגדרות
// (קול לפי ערוצים, גרפיקה, שליטה, מקשים), חלון אישור, ובחירה (choice) של משימות.
// הלוגו נטען בעצלתיים (import דינמי — קובץ משלו, 620 ק"ב), וכל עוד לא נטען — כותרת טקסט מעוצבת.
import { h, num, fmtMoney } from './dom.js';
import { iconEl } from './icons.js';
import { settingsSections } from './controls.js';
import { createSure } from './sure.js';
import { createShopScreen, pricesIn, isExit, parse } from './shop/index.js';
import { whereIs, hasPlace } from './shop/themes.js';
import { createNav } from './nav.js';
import { buildId } from '../../ui/version.js';

const WASD = { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' };
export function createMenus(U) {
  const { tok } = U;
  const nav = createNav();
  const scrim = h('div', { class: 'scrim' });
  const inner = h('div', { class: 'inner' });
  const root = h('div', { class: 'menu' }, scrim, inner);
  const M = { screen: null, stack: [], logo: null, confirm: null, kind: null };

  const btn = (text, on, cls = '', extra) => h('button', { class: 'btn tc-interactive ' + cls, data: { nav: '1' }, on: { click: on } }, h('span', { text }), extra || null);

  // ===== מסך הפתיחה =====
  // הגרסה האמיתית (ui/version.js); המספר הקצר מופיע תמיד גם בפינת המסך
  const verEl = h('div', { class: 'ttl-ver', text: 'Turbo City 3D' });
  if (!U.test) buildId().then((t) => { if (t) verEl.textContent = 'Turbo City 3D · ' + t; });
  const logoBox = h('div', { class: 'ttl-logo' }, h('div', { class: 'fallback-logo' }, h('b', {}, 'טורבו ', h('span', { text: 'סיטי' }))));
  const ttlMenu = h('div', { class: 'ttl-menu' });
  const scrTitle = h('div', { class: 'scr' }, logoBox, h('div', { class: 'ttl-sub', text: 'צוות טורבו וסוד המגדלור' }), ttlMenu,
    verEl);
  function buildTitle() {
    const has = U.api('core', 'hasSave', 'auto');
    const items = [];
    // הפתיחה (src/ui/opening) מחליפה את "המשך" / "משחק חדש" (משבצות, סרט) — אותה דרך לעכבר ולמקלדת (R5-02)
    if (has) items.push(btn('המשך', () => { if (!U.titleAction('continue')) U.menuContinue(); }, 'primary'));
    items.push(btn('משחק חדש', () => {
      if (U.titleAction('new')) return;
      if (has) confirm('משחק חדש?', 'המשחק השמור יימחק ותתחילו מההתחלה — מהטרמינל בשדה התעופה.', 'כן, מההתחלה', () => U.menuNewGame());
      else U.menuNewGame();
    }, has ? '' : 'primary'));
    items.push(btn('חדרי בריחה', () => { const saved = ['auto', 'slot1', 'slot2', 'slot3'].some((q) => U.api('core', 'hasSave', q)); U.escapeHall({ title: true, saved, resume: () => { if (!U.titleAction('continue')) U.menuContinue(); }, onClose: () => { if (M.screen === 'title') nav.setScope(scrTitle, true); } }); }));
    items.push(btn('הגדרות', () => go('settings')));
    ttlMenu.replaceChildren(...items);
  }
  async function mountLogo() {
    if (M.logo || U.test && !U.params.has('logo') && U.params.get('test') !== 'ui') return;
    M.logo = 'loading';
    try {
      const L = await import('../../ui/logo_view.js'); // ב-Worker (אותו אחד של מסך הטעינה)
      if (M.kind !== 'title') { M.logo = null; return; }
      const o = { fps: () => (M.kind === 'title' ? (U.test ? 8 : 30) : 0), dpr: 1.25 };
      M.logo = L.takeLogo(logoBox, o) || L.mountLogoView(logoBox, o); // הלוגו של מסך הטעינה, אם הוא עוד שם
      M.logo.ready.then((ok) => { logoBox.classList.add(ok ? 'ready' : 'text'); });
    } catch { M.logo = null; logoBox.classList.add('text'); }
  }

  // ===== ההפסקה =====
  const pzCards = h('div', { class: 'pz-cards' });
  const scrPause = h('div', { class: 'scr' },
    h('div', { class: 'pz-side' }, h('h1', { text: 'הפסקה' }), h('p', { text: 'טורבו סיטי' }),
      h('div', { class: 'pz-list' },
        btn('המשך לשחק', () => U.menuResume(), 'primary', h('span', { class: 'k', text: 'Esc' })),
        btn('מפת העיר', () => U.menuMap(), '', h('span', { class: 'k', text: 'M' })),
        btn('הגדרות', () => go('settings')),
        btn('שמירה', () => { const ok = U.doSave('auto'); U.toast(ok ? 'המשחק נשמר' : 'השמירה נכשלה', { kind: ok ? 'ok' : 'warn', icon: 'save' }); buildPause(); }),
        btn('חדרי בריחה', () => U.escapeHall()),
        btn('מצב צילום', () => U.menuPhoto(), '', h('span', { class: 'k', text: 'O' })),
        btn('תפריט ראשי', () => U.menuTitle()))),
    pzCards); // המקשים — בשורה הקבועה (help/), לא פעמיים
  function buildPause() {
    const act = U.api('missions', 'active');
    const list = U.api('missions', 'list') || [];
    const m = act && list.find((x) => x.id === act.id);
    const done = list.filter((x) => x.status === 'done').length;
    const t = U.time();
    const card = (title, ...kids) => h('div', { class: 'pz-card glass' }, h('h3', { text: title }), ...kids);
    const next = !act && !U.objective() && U.storyNext ? U.storyNext() : null; // "הבא בסיפור" — אותו משפט כמו למעלה במשחק
    pzCards.replaceChildren(
      card(next ? U.storyHead() : 'המשימה', h('div', { class: 'big', text: act ? (m ? m.title : act.title || 'משימה') : U.objective() || next || 'נסיעה חופשית' }), next ? null : h('div', { style: { color: 'var(--tc-mut)', marginTop: '6px', fontSize: 'max(14px, var(--tc-min))' }, text: act ? act.objective || '' : U.objective() ? 'ה-GPS מסומן במפה' : 'ריבי תודיע כשתגיע משימה חדשה.' })),
      card('המצב', h('div', { class: 'st' },
        h('div', {}, h('small', { text: 'כסף' }), h('b', { dir: 'ltr', text: fmtMoney(U.api('economy', 'money') || 0), style: { color: 'var(--tc-ok)' } })),
        h('div', {}, h('small', { text: 'שעה' }), h('b', { dir: 'ltr', text: t.label })),
        h('div', {}, h('small', { text: 'משימות שהושלמו' }), h('b', {}, num(done + (list.length ? ' / ' + list.length : '')))),
        h('div', {}, h('small', { text: 'רובע' }), h('b', { style: { fontSize: '17px', fontFamily: 'var(--tc-font)' }, text: t.district || '—' })))),
    );
  }

  // ===== ההגדרות =====
  const setNav = h('div', { class: 'set-nav' });
  const setBody = h('div', { class: 'set-in' });
  const scrSettings = h('div', { class: 'scr' }, h('div', { class: 'set-wrap glass' }, setNav, setBody));
  let setTab = 'sound';
  function buildSettings() {
    const secs = settingsSections(U);
    setNav.replaceChildren(h('h2', { text: 'הגדרות' }), ...secs.map((s) => {
      const b = h('button', { class: 'btn tc-interactive' + (s.id === setTab ? ' on' : ''), data: { nav: '1', tab: s.id } }, iconEl(s.icon, 20, tok['tc-ink']), h('span', { text: s.name }));
      b.addEventListener('click', () => { setTab = s.id; buildSettings(); nav.focus(setNav.querySelector(`[data-tab="${s.id}"]`)); });
      return b;
    }), h('div', { class: 'sp' }), btn('חזרה', () => back(), '', h('span', { class: 'k', text: 'Backspace' })));
    const cur = secs.find((s) => s.id === setTab) || secs[0];
    setBody.replaceChildren(...cur.build());
  }

  const SCREENS = { title: scrTitle, pause: scrPause, settings: scrSettings };
  inner.append(scrTitle, scrPause, scrSettings);

  function go(name, { push = true } = {}) {
    if (push && M.screen && M.screen !== name) M.stack.push(M.screen);
    M.screen = name;
    for (const [k, el] of Object.entries(SCREENS)) el.classList.toggle('on', k === name);
    if (name === 'title') { buildTitle(); mountLogo(); }
    if (name === 'pause') buildPause();
    if (name === 'settings') buildSettings();
    root.classList.toggle('title', M.kind === 'title');
    nav.setScope(SCREENS[name], true);
    U.emit('ui:menu', { open: true, screen: name });
  }
  function back() {
    if (M.confirm) { closeConfirm(); return true; }
    if (!M.stack.length) return false;
    go(M.stack.pop(), { push: false });
    return true;
  }

  // ===== אישור =====
  function confirm(title, text, yes, onYes) {
    closeConfirm();
    const el = h('div', { class: 'confirm glass' }, h('h3', { text: title }), h('p', { text }), h('div', { class: 'acts' },
      btn('ביטול', () => closeConfirm()),
      btn(yes, () => { closeConfirm(); onYes(); }, 'primary danger')));
    M.confirm = el;
    inner.append(el);
    nav.setScope(el, el.querySelector('.primary'));
  }
  function closeConfirm() {
    if (!M.confirm) return;
    M.confirm.remove();
    M.confirm = null;
    nav.setScope(SCREENS[M.screen], true);
  }

  // ===== בחירה (משימות) =====
  const choiceEl = h('div', { class: 'choice glass' });
  const CH = { id: null, opts: [], nav: createNav(), age: 0, x: 0, z: 0, big: false };
  const sure = createSure(); // קנייה מעל ₪5,000: שאלת אישור אחת
  const shop = createShopScreen(choiceEl, { api: (id) => (U.ctx ? U.ctx.api(id) : null), ctx: U.ctx || null, money: () => U.money(), nav: CH.nav, answer: (i) => answer(i), unsure: () => sure.off(), close: () => closeChoice('closed') });
  // o.keep — החלטה בסיפור: נשארת פתוחה עד שעונים (או מתרחקים)
  // שלושה מראות, ובכולם אותם מקשים (F / Enter — לבחור, E / Esc — לצאת, חצים או WASD, מספרים, עכבר):
  //   חנות או נותן שירות (shop/themes.js מזהה לפי המקום) — המסך המלא · 'side', או מקום בלי מראה משלו — לוח הצד · החלטה בסיפור, "לנסות שוב?" וכן או לא — חלון קטן
  function lookOf(id, question, o) {
    if (CH.keep) return null;
    if (o && o.shop && (o.shop !== 'auto' || pricesIn(CH.opts) > 1)) return o.shop;
    const L = CH.opts.filter((q) => !isExit(q)), p = U.playerPose && U.playerPose();
    if (p && Math.abs(p.kmh || 0) > 12) return null; // נוסעים — לא מכסים את הכביש
    const yes = L.length <= 2 && L.some((q) => /^(כן|לא|בעד|נגד|נסה|מסכים)(\s|$|,)/.test(q.label));
    if (!yes && !/^(missions|side|biz-event|home8|closet|wardrobe)/.test(String(id)) && hasPlace(whereIs((n) => { try { return U.ctx ? U.ctx.api(n) : null; } catch { return null; } }, id, o)) && (L.length > 1 || pricesIn(L) || L.some((q) => q.item && q.item.art))) return true;
    return L.length > 3 || L.some((q) => q.item && q.item.art) || (/^(ה?מעלית|לאן (יורדים|עולים))/.test(question) && pricesIn(L) === 0) ? 'side' : null;
  }
  function choice(id, question, options, o) {
    CH.id = id; sure.off();
    CH.keep = !!(o && o.keep);
    CH.age = 0; CH.fAt = -1;
    CH.asked = !CH.keep && !/^missions:/.test(String(id)); // השחקן ביקש את התפריט (F ליד משהו); אחרת הוא קפץ מעצמו
    const p = U.playerPose && U.playerPose();
    CH.x = p ? p.x : 0; CH.z = p ? p.z : 0;
    CH.opts = (options || []).map((o, i) => (typeof o === 'object' && o ? { id: o.id ?? i, label: o.label ?? o.text ?? String(o.id ?? i), item: o.item } : { id: i, label: String(o) }));
    const look = lookOf(id, question || '', o), big = !!look;
    if (CH.big && !big) shop.hide();
    CH.big = big; CH.side = look === 'side'; choosing(true);
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* */ }
    if (big) { choiceEl.classList.add('on'); shop.show(question || '', CH.opts, look, { id, o }); return; }
    const key = (...k) => k.map((t) => h('span', { class: 'keycap', text: t }));
    let n = 0;
    choiceEl.replaceChildren(
      h('div', { class: 'q', text: question || '' }),
      h('div', { class: 'opts' }, ...CH.opts.map((o, i) => { const out = isExit(o); if (!out) n++; return h('button', { class: 'btn tc-interactive' + (out ? ' out' : ''), data: { nav: '1' }, on: { click: () => answer(i) } }, h('span', { class: 'keycap', text: out ? 'E' : String(i + 1) }), h('span', { text: o.label })); })),
      h('div', { class: 'hint' }, h('span', {}, ...key('▲', '▼'), ' או מספר'), h('span', {}, ...key('F'), ' לבחור'), CH.keep ? h('span', { text: 'הסיפור מחכה לתשובה' }) : h('span', {}, ...key('E'), ' לצאת')));
    choiceEl.classList.add('on');
    CH.nav.setScope(choiceEl, true);
  }
  // כמה עולה האפשרות — רק קנייה שיש לה כסף (מכירה, "כבר שלך", חסר כסף והחלטה בסיפור עוברים בלי שאלה)
  function bigCost(o) {
    if (CH.keep || isExit(o)) return 0; const q = { ...parse(o.label), ...(o.item || {}) }, p = Number(q.price) || 0;
    return q.ask === false || q.gain || q.state != null || /^למכור|נעול/.test(o.label) || /נעול/.test(q.verb || '') || p > (U.money() || 0) ? 0 : p;
  }
  function askSmall(i) {
    const b = choiceEl.querySelectorAll('.opts button')[i], s = b && b.lastElementChild; if (!s) return;
    CH.nav.focus(b); s.textContent = `בטוח? ללחוץ שוב כדי לשלם ${fmtMoney(bigCost(CH.opts[i]))}`; b.classList.add('sure');
  }
  // במסך עם מחירים מספר רק בוחר, ו-F קונה. בלי מחירים (מעלית, שיחה, כן או לא) מספר עונה מיד
  const digitPicks = () => !CH.keep && !/^missions:/.test(String(CH.id)) && CH.opts.some((o) => !/^(כן|לא)(\s|$|,)/.test(o.label) && priced(o));
  const priced = (o) => !(o.item && o.item.gain) && !/^(למכור|למסור)/.test(o.label) && ((o.item && o.item.price != null) || parse(o.label).price != null); // מה שמשלמים עליו; שכר ומכירה הם לא קנייה
  function answer(i) {
    if (CH.id == null) return;
    const o = CH.opts[i];
    if (!o) return;
    if (!sure.ask(i, bigCost(o))) { if (CH.big) shop.sure(i); else askSmall(i); return; }
    const id = CH.id;
    CH.id = null;
    if (!CH.big) hideChoice();
    U.emit('ui:choice', { id, choice: o.id, index: i, label: o.label });
    if (CH.big && CH.id == null) hideChoice(); // החנות נשארה פתוחה (נפתחה שוב מיד אחרי הקנייה) — בלי הבהוב
  }
  // כל זמן שמחליטים — ההנחיה "F …" שבתחתית המסך מוסתרת (ui.css), כדי שלא תציץ מאחורי החלון
  function choosing(on) { const r = choiceEl.closest('.tcui'); if (r) { r.classList.toggle('choosing', on); r.classList.toggle('siding', on && CH.big && CH.side); } }
  function hideChoice() { choosing(false); choiceEl.classList.remove('on'); CH.nav.setScope(null); if (CH.big) { CH.big = false; shop.hide(); } }
  const exitIndex = () => CH.opts.findIndex((o) => isExit(o));
  // החלון הקטן. מספר ו-E — תמיד; חצים, F ו-Enter — כשעומדים (בנסיעה הם של הנהיגה, R5-03); WASD — רק ברגל, כדי שרכב עומד יוכל לצאת לדרך.
  // חלון שקפץ מעצמו (החלטה בסיפור, "לנסות שוב?"): מי שלוחץ F ברצף כדי לדלג על דיבור לא בוחר בטעות — צריך חצי שנייה בלי F
  function choiceKey(code, e) {
    if (CH.id == null) return false;
    if (CH.big) return shop.key(code, e, digitPicks());
    if (e && (e.ctrlKey || e.metaKey || e.altKey)) return false;
    const rep = !!(e && e.repeat), m = /^(?:Digit|Numpad)([1-9])$/.exec(code);
    if (m) {
      const i = Number(m[1]) - 1, b = choiceEl.querySelectorAll('.opts button')[i], q = U.playerPose && U.playerPose(), go = q && Math.abs(q.kmh || 0) > 3 && U.api('player', 'vehicle');
      if (!rep) { if (b && !go && digitPicks()) CH.nav.focus(b); else answer(i); } return true; // בנסיעה F הוא של הנהיגה, ולכן מספר עונה מיד
    }
    if (code === 'KeyE' || code === 'Escape' || code === 'Backspace') {
      if (CH.keep) return code !== 'Escape'; // בהחלטה בסיפור Esc נשאר ההפסקה
      if (!rep) { const i = exitIndex(); if (i >= 0) answer(i); else closeChoice('closed'); }
      return true;
    }
    const p = U.playerPose && U.playerPose();
    if (p && Math.abs(p.kmh || 0) > 3 && U.api('player', 'vehicle')) return false;
    if (code === 'KeyF' || code === 'Enter' || code === 'NumpadEnter') {
      if (rep) return true;
      const calm = CH.age - Math.max(0, CH.fAt) > (CH.asked ? 0.05 : 0.5); if (code === 'KeyF') CH.fAt = CH.age;
      if (code === 'KeyF' && !calm) return true;
      return CH.nav.key('Enter');
    }
    const a = WASD[code] && !U.api('player', 'vehicle') ? WASD[code] : code === 'ArrowUp' || code === 'ArrowDown' ? code : null;
    if (!a) return false;
    if (rep && a !== code) return CH.asked; // הולך עם W כשהחלון קופץ — ממשיך ללכת
    return CH.nav.key(a);
  }
  // חלון שלא נענה נסגר לבד: אחרי ~20 שנ' משחק, ביציאה מהאזור (150 מ'), או כשמתחילה משימה אחרת (closeChoice מבחוץ).
  // ui:choice עם choice:null, expired:true — כמו "לא עכשיו" (missions מנקה את ההצעה)
  function closeChoice(reason) {
    if (CH.id == null) return false;
    const id = CH.id;
    CH.id = null;
    hideChoice();
    U.emit('ui:choice', { id, choice: null, index: -1, label: null, expired: true, reason: reason || 'closed' });
    return true;
  }
  function choiceTick(dt) {
    if (CH.id == null) return;
    CH.age += dt;
    const p = U.playerPose && U.playerPose();
    if (CH.big) shop.money();
    if (CH.age > 20 && !CH.keep && !CH.big) closeChoice('timeout');
    else if (p && Math.hypot(p.x - CH.x, p.z - CH.z) > (CH.keep ? 25 : 150)) closeChoice('left');
  }

  return {
    root, choiceEl, choice, choiceKey, closeChoice, choiceTick,
    get choiceOpen() { return CH.id != null; },
    get choiceId() { return CH.id; },
    get choiceCount() { return CH.id != null ? CH.opts.length : 0; },
    get digitPicks() { return CH.id != null && digitPicks(); }, // לבדיקות: כאן מספר רק בוחר, ו-F מאשר
    get shop() { return CH.id != null && CH.big ? shop : null; },
    preloadShop: () => shop.warm(),
    shopSay(text) { if (CH.big) shop.say(text); },
    open(kind, screen) {
      M.kind = kind;
      M.stack = [];
      root.classList.add('on');
      go(screen || kind);
    },
    close() {
      if (!root.classList.contains('on')) return;
      closeConfirm();
      root.classList.remove('on');
      for (const el of Object.values(SCREENS)) el.classList.remove('on');
      nav.setScope(null);
      // כפתור שנלחץ בעכבר נשאר בפוקוס גם כשהתפריט מוסתר — Enter במשחק היה "לוחץ" עליו
      const a = document.activeElement;
      if (a && a !== document.body && root.contains(a) && typeof a.blur === 'function') a.blur();
      if (M.logo && M.logo !== 'loading') { M.logo.stop(); M.logo = null; logoBox.classList.remove('ready'); }
      M.kind = null;
      M.screen = null;
      U.emit('ui:menu', { open: false, screen: null });
    },
    go, back,
    get isOpen() { return !!M.kind; },
    get kind() { return M.kind; },
    get screen() { return M.confirm ? 'confirm' : M.screen; },
    get sub() { return !!M.confirm || M.stack.length > 0; },
    key(code) {
      if (!M.kind) return false;
      // אותם מקשים כמו בכל תפריט: F — לבחור, E — חזרה (ומההפסקה — למשחק), WASD — כמו החצים
      if (code === 'Backspace') return back();
      if (code === 'KeyE') { if (!back() && M.kind === 'pause') U.menuResume(); return true; }
      if (code === 'KeyF') return nav.key('Enter');
      return nav.key(WASD[code] || code);
    },
    refresh() { if (M.screen === 'pause') buildPause(); },
    // מיקוד במקלדת על אלמנט בתוך המסך הפתוח (למשל הכפתור הראשון בחלון המשבצות) — בלי אירועי מקלדת מלאכותיים
    navFocus(el) { if (M.kind && el) nav.focus(el); },
  };
}
