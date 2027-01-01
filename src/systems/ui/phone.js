// הטלפון (P / Tab, או הקשה קצרה על ↑ כשעומדים): מסגרת בהשראת הטלפון של המשחק הקודם (quarry/ui/phone.js),
// 360×640, עולה מלמטה מימין. אפליקציות: צוות טורבו (משימות — ריבי), אנשי קשר, הודעות, מפה, מוסך, רדיו, נכסים,
// שמירה, הגדרות; ושיחה נכנסת (כרטיס דמות + כתוביות). במקלדת: חצים, Enter, Backspace — חזרה.
import { h, num, nf, fmtMoney, hiCanvas, clamp, nf1 } from './dom.js';
import { iconEl, tileEl, avatarEl, weatherEl, WEATHER_NAME } from './icons.js';
import { drawBase, drawRoute, toScreen } from './mapdata.js';
import { settingsSections } from './controls.js';
import { createNav } from './nav.js';
import { APP_MODULES } from './apps/index.js';

// האפליקציות (הצבעים — כמו PHONE_APPS במחצבה; "צוות טורבו" — בצבע של ריבי)
export const APPS = [
  { id: 'team', name: 'צוות טורבו', icon: 'team', c: '#8e5bd6' },
  { id: 'mycar', name: 'הרכב שלי', icon: 'car', c: '#d9772e' }, // r9-mygarage: הרכבים שלי מגיעים אליי, ודלק, מצב וגרירה (apps/mycar.js)
  { id: 'taxi', name: 'מוניות טורבו', icon: 'taxi', c: '#e0a512', when: (U) => !!U.ctx.api('taxi'), go: (U) => U.api('taxi', 'open') }, // r10-taxi: מסך מלא (systems/taxi/hall.js)
  { id: 'contacts', name: 'אנשי קשר', icon: 'card', c: '#19a7c7' },
  { id: 'msg', name: 'הודעות', icon: 'msg', c: '#2fb36b' },
  { id: 'map', name: 'מפה', icon: 'map', c: '#2f8fd6' },
  { id: 'camera', name: 'מצלמה', icon: 'camera', c: '#e0556a' }, // r8-goals: מצלמים דרך הטלפון (ui/camera.js)
  { id: 'gallery', name: 'גלריה', icon: 'image', c: '#3aa6a0' }, // התמונות, האלבומים והמסך הגדול (apps/gallery.js)
  { id: 'garage', name: 'מוסך', icon: 'garage', c: '#e0a43a' },
  // מוסך טורבו גדל (apps/growth.js): השלבים, ההשקעה, ומדד טורבו מול מגה — אחרי שהמוסך נפתח (m02)
  { id: 'growth', name: 'טורבו גדל', icon: 'trophy', c: '#f5b700', when: (U) => !!(U.api('economy', 'unlocked', 'garage')) },
  { id: 'radio', name: 'רדיו', icon: 'radio', c: '#ff5a5f' },
  { id: 'news', name: 'חדשות', icon: 'mic', c: '#d8402f' }, // apps/news.js: מה שקרה בעיר, תוצאות ושיאים
  { id: 'weather', name: 'מזג אוויר', icon: 'sunny', c: '#3b8fd9', when: (U) => !!U.api('render', 'season') }, // apps/weather.js: התחזית והעונה (r8-seasons)
  { id: 'business', name: 'נכסים', icon: 'shop', c: '#c24f86' },
  { id: 'stuff', name: 'הדברים שלי', icon: 'briefcase', c: '#c9862e' }, // apps/stuff.js: כל מה שקנית ויש לך
  { id: 'goals', name: 'הישגים', icon: 'medal', c: '#d6b12f', when: (U) => (U.api('goals', 'count') || {}).n > 0 }, // r8-goals (apps/goals.js): הישגים, מקצועות וכמה עשיתי
  { id: 'escape', name: 'חדרי בריחה', icon: 'key', c: '#8a2f3f', when: (U) => !!U.escapeHall, go: (U) => U.escapeHall() }, // r9: מסך מלא (systems/escape/hall.js)
  { id: 'flights', name: 'טיסות', icon: 'plane', c: '#3f7fd8' },     // לוח הטיסות של השדה (apps/flights.js)
  { id: 'house', name: 'הבית', icon: 'home', c: '#3f9a6a' }, // r3-home8: בית השחקן — רמות, קנייה, הצצה (apps/house.js)
  { id: 'farm', name: 'החווה', icon: 'flower', c: '#5c9a3c', when: (U) => !!U.api('farm', 'info') }, // r7-farm: מההתחלה, כדי שאפשר יהיה למצוא את החווה (apps/farm.js)
  { id: 'safari', name: 'ספארי', icon: 'paw', c: '#d8681f', when: (U) => !!U.api('safari', 'status') }, // r8-safari: הרשימה "צילמתי את כולן" (apps/safari.js)
  { id: 'air', name: 'כלי טיס', icon: 'plane', c: '#1d6f9c', when: (U) => { const i = U.api('air', 'info'); return !!(i && i.app); } }, // r5-air-shop: ההאנגר והרישיונות (apps/air.js)
  { id: 'boats', name: 'המעגן שלי', icon: 'anchor', c: '#1e8fa6' }, // r5-boats: חנות הסירות והסירות שלך (apps/boats.js)
  { id: 'licenses', name: 'רישיונות', icon: 'wheel', c: '#2a74c4' }, // r5c-d: apps/licenses.js
  { id: 'save', name: 'שמירה', icon: 'save', c: '#4aa86a' },
  { id: 'settings', name: 'הגדרות', icon: 'gear', c: '#7d8c99' },
  { id: 'fish', name: 'יומן דגים', icon: 'fish', c: '#1b8fb8', when: (U) => !!U.api('fishing', 'journal') }, // הדיג הגדול (fishing/life/app.js)
  { id: 'map9', name: 'המפה שלנו', icon: 'map', c: '#7fae52', when: (U) => { const m = U.api('missions', 'map9Info'); return !!(m && m.on); } }, // פרק 9 (apps/map9.js)
  // יומן רב־החובל (apps/journal.js) — רק אחרי שנפתח (m11)
  { id: 'journal', name: 'יומן', icon: 'book', c: '#b8874a', when: (U) => { const j = U.api('missions', 'journal'); return !!(j && j.on); } },
];
const TYPE_NAME = { sedan: 'משפחתית', hatch: 'עירונית', van: 'הטנדר הישן', sport: 'מכונית ספורט', taxi: 'מונית', police: 'ניידת', ambulance: 'אמבולנס', tow: 'גרר', bus: 'אוטובוס', truck: 'משאית', firetruck: 'כבאית', pickup_old: 'הטנדר הישן', race_car: 'מכונית המירוץ' };
const PART_NAME = { engine: 'מנוע', brakes: 'בלמים', grip: 'אחיזה', nitro: 'ניטרו' };
const PART_ICON = { engine: 'gear', brakes: 'target', grip: 'wheel', nitro: 'bolt' };
const PAINTS = [['#C8312B', 'אדום'], ['#2F7FD1', 'כחול'], ['#F1F1EE', 'לבן פנינה'], ['#15181C', 'שחור'], ['#AEB4BA', 'כסף'], ['#F5B700', 'צהוב טורבו'], ['#1F8A70', 'ירוק ים'], ['#E06A1A', 'כתום'], ['#6E1F2B', 'בורדו'], ['#2AA6B8', 'טורקיז'], ['#4A4F55', 'אפור כהה'], ['#E9DFC8', 'שמנת']];
// המשבצות — אותן שלוש של מסך הפתיחה (src/ui/opening/slots.js): מה שנשמר כאן מופיע ב"טען משחק". save1..3 — משבצות הטלפון הישנות: רק לטעינה, אם יש
const KEEPS = [['auto', 'שמירה אוטומטית'], ['slot1', 'משבצת 1'], ['slot2', 'משבצת 2'], ['slot3', 'משבצת 3'], ['save1', 'שמירה ישנה 1', true], ['save2', 'שמירה ישנה 2', true], ['save3', 'שמירה ישנה 3', true]];

export function createPhone(U) {
  const { tok } = U;
  const nav = createNav();
  const timeEl = h('span', { class: 'tm', text: '--:--' });
  const sig = hiCanvas(18, 11);
  [[0, 7, 4], [4.6, 5, 6], [9.2, 2.5, 8.5], [13.8, 0, 11]].forEach(([x, y, hh]) => { sig.g.fillStyle = tok['tc-ink']; sig.g.beginPath(); sig.g.roundRect(x, y, 3.2, hh, 1); sig.g.fill(); });
  const bat = hiCanvas(25, 12);
  bat.g.strokeStyle = tok['tc-ink']; bat.g.fillStyle = tok['tc-ink'];
  bat.g.beginPath(); bat.g.roundRect(0.5, 0.5, 21, 11, 3.5); bat.g.stroke();
  bat.g.beginPath(); bat.g.roundRect(2.5, 2.5, 15, 7, 2); bat.g.fill();
  bat.g.beginPath(); bat.g.roundRect(22.5, 4, 2, 4, 1); bat.g.fill();
  const status = h('div', { class: 'status' }, timeEl, h('div', { class: 'r' }, sig.c, bat.c));
  const backBtn = h('button', { class: 'ib tc-interactive', title: 'חזרה', on: { click: () => back() } }, iconEl('back', 18, tok['tc-ink'], 'ico', 2.4));
  const ttl = h('div', { class: 'ttl' });
  // מסך גדול (B, או הכפתור): אותה אפליקציה על כל המסך — מעטפת לכל הטלפון. E או Esc מחזירים לטלפון
  const bigBtn = h('button', { class: 'ib big-b tc-interactive', title: 'מסך גדול (B)', on: { click: () => setBig(!P.big) } }, iconEl('expand', 18, tok['tc-ink'], 'ico', 2.4));
  const head = h('div', { class: 'head home' }, backBtn, ttl, bigBtn);
  const body = h('div', { class: 'pcont' });
  const callLayer = h('div', { class: 'call-layer' });
  const screen = h('div', { class: 'screen' }, h('div', { class: 'island' }), status, head, body, h('div', { class: 'homeln tc-interactive', title: 'מסך הבית', on: { click: () => home() } }, h('i')), callLayer);
  const phone = h('div', { class: 'phone' }, screen);
  const root = h('div', { class: 'phone-wrap', data: { mode: '' } }, phone);

  const P = { big: false, open: false, app: 'home', stack: [], call: null, refreshT: null };

  // אריחי מסך הבית מצוירים פעם אחת (צל, מעבר ואייקון בקנבס לכל אחד), והאלמנט עובר מציור לציור של המסך
  const tiles = new Map();
  function tile(a) { const k = a.id + '@' + (window.devicePixelRatio || 1); let e = tiles.get(k); if (!e) tiles.set(k, (e = tileEl(a, 47))); return e; }


  // ===== ניתוב =====
  function show(view, { push = true } = {}) {
    if (push && P.app !== view.app) P.stack.push(P.viewArgs || { app: P.app });
    P.app = view.app;
    P.viewArgs = view;
    render();
    U.emit('ui:phone-app', { app: view.app });
  }
  // מסך רחב (טאבלט) לאפליקציות עם הרבה כרטיסים: המוסך, הנכסים, הבית, הדברים שלי. בנסיעה נשאר טלפון צר, שרואים את הכביש
  const WIDE = new Set(['garage', 'mycar', 'growth', 'business', 'bizinfo', 'bizbranches', 'house', 'stuff', 'stuffcat', 'fish', 'team', 'flights', 'news', 'goals', 'gallery', 'galbum', 'gphoto', 'ghang']);
  const isWide = () => root.classList.contains('tab');
  function shape(app) { root.dataset.app = app; const p = U.playerPose && U.playerPose(); root.classList.toggle('tab', P.big || WIDE.has(app) && !(p && Math.abs(p.kmh || 0) > 8 && !isWide())); }
  function setBig(on, quiet) {
    on = !!on; if (on === P.big) return false; const p = U.playerPose && U.playerPose(); if (on && (!P.open || P.call || root.dataset.mode || (p && Math.abs(p.kmh || 0) > 8))) return false;
    P.big = on; root.classList.toggle('big', on); if (U.rootEl) U.rootEl.classList.toggle('phone-big', on); if (P.open && !P.call && !quiet) render(); U.emit('ui:phone-big', { on }); return true;
  }
  // תמונה מצוירת (ui/shop/art.js, scenes.js) — נטענת פעם אחת, ונכנסת כשהיא מוכנה
  let art = null, artP = null;
  const loadArt = () => (art ? Promise.resolve(art) : (artP || (artP = Promise.all([import('./shop/art.js'), import('./shop/scenes.js'), import('./shop/goals_art.js')]).then(([a]) => (art = a.productArt)))).catch((e) => { artP = null; throw e; }));
  function pic(kind, o, cls = '', name = '') { // בלי kind — הציור נבחר לפי שם המוצר
    const e = h('span', { class: 'ph-pic ' + cls }), put = () => e.append(art(name, kind ? { kind, ...o } : null));
    if (art) put(); else loadArt().then(put, () => {});
    return e;
  }
  const byId = (id) => { try { return id ? body.querySelector(`[data-id="${window.CSS && CSS.escape ? CSS.escape(id) : id}"]`) : null; } catch { return null; } };
  // השיחה נגמרה והטלפון נשאר פתוח
  const settle = () => { if (P.bare && P.open && !P.closeAfterCall) render(); };
  function render() {
    P.bare = false;
    const v = P.viewArgs || { app: 'home' };
    const isHome = v.app === 'home';
    head.classList.toggle('home', isHome); shape(v.app);
    const app = APPS.find((a) => a.id === v.app);
    ttl.textContent = v.app === 'news' ? 'חדשות טורבו' : v.title || (app ? app.name : '');
    const same = P.lastApp === v.app;
    const prevScroll = same ? body.scrollTop : 0;
    // רענון של אותו מסך (כסף, רדיו, שעה…) — המיקוד של המקלדת נשאר על אותו פריט, לא קופץ לראשון
    let keepId = null, keepIdx = -1;
    const cur = same && !P.focusId ? nav.current() : null;
    if (cur && body.contains(cur)) { keepId = cur.dataset.id || null; keepIdx = nav.items().indexOf(cur); }
    const el = h('div', { class: 'view' }, ...[].concat(VIEWS[v.app] ? VIEWS[v.app](v) : VIEWS.home(v)));
    if (same) el.style.animation = 'none';
    body.replaceChildren(el);
    body.scrollTop = prevScroll;
    P.lastApp = v.app;
    const first = P.focusId ? byId(P.focusId) : keepId ? byId(keepId) || nav.items()[keepIdx] : keepIdx >= 0 ? nav.items()[keepIdx] : null;
    nav.setScope(body, first || body.querySelector('[data-first]') || true);
    P.focusId = null;
  }
  // בכל סגירה — חזרה למסך הבית (הציור עצמו — בפתיחה הבאה, לא באמצע אנימציית הסגירה)
  function resetHome() { P.stack = []; P.app = 'home'; P.viewArgs = { app: 'home' }; P.focusId = null; P.lastApp = null; }
  function back() {
    if (P.call) return endCall(true);
    if (!P.stack.length || P.app === 'home') return close();
    const prev = P.stack.pop();
    P.app = prev.app;
    P.viewArgs = prev;
    P.focusId = prev.focus;
    render();
  }
  function home() { if (P.call && P.call.live) return; P.stack = []; P.app = 'home'; P.viewArgs = { app: 'home' }; render(); }
  function openApp(id, args = {}) { const own = APPS.find((a) => a.id === id && a.go); if (own) { close(); own.go(U); return; } if (P.viewArgs) P.viewArgs.focus = id; show({ app: id, ...args }); }
  const refresh = () => { if (!P.open || P.call) return; clearTimeout(P.refreshT); P.refreshT = setTimeout(() => { if (P.open && !P.call) render(); }, 60); };

  // ===== רכיבים =====
  const sec = (t) => h('div', { class: 'ph-sec', text: t });
  const empty = (icon, text) => h('div', { class: 'ph-empty' }, iconEl(icon, 44, tok['tc-mut']), h('div', { text }));
  const item = (id, left, title, sub, side, on) => {
    const b = h('button', { class: 'ph-item tc-interactive', data: { nav: '1', id }, on: { click: on } }, left, h('div', { class: 'tx' }, h('b', { text: title }), sub ? h('small', { text: sub }) : null), side || null);
    return b;
  };
  const btn = (text, on, cls = '', icon) => h('button', { class: 'btn small tc-interactive ' + cls, data: { nav: '1' }, on: { click: on } }, icon ? iconEl(icon, 16, tok['tc-ink']) : null, h('span', { text }));

  // ===== האפליקציות =====
  const VIEWS = {
    home() {
      const t = U.time();
      const money = U.api('economy', 'money') || 0;
      const unread = U.unreadCount();
      const grid = h('div', { class: 'ph-grid' }, ...APPS.filter((a) => !a.when || a.when(U)).map((a) => {
        const b = h('button', { class: 'ph-app tc-interactive', data: { nav: '1', id: a.id }, on: { click: () => openApp(a.id) } }, tile(a), h('span', { text: a.name }));
        if (a.id === 'msg' && unread) b.append(h('i', { class: 'badge', text: String(unread) }));
        if (a.id === 'news' && U.news && U.news.unread) b.append(h('i', { class: 'badge', text: String(U.news.unread) }));
        if (a.id === 'team' && U.api('missions', 'active')) b.append(h('i', { class: 'badge', text: '!' }));
        return b;
      }));
      return [
        h('div', { class: 'ph-hero' },
          h('div', { class: 't', text: t.label }),
          h('div', { class: 'wx', title: 'התחזית', on: { click: () => openApp('weather') } }, weatherEl(t.weather, t.night, 38), h('div', { text: WEATHER_NAME[t.weather] || '' })),
          h('div', { class: 'd', text: t.dayName + ' · ' + (t.district || 'טורבו סיטי') }),
          h('div', { class: 'm' }, h('span', { text: 'בחשבון' }), h('b', { dir: 'ltr', text: fmtMoney(money) }))),
        grid,
        h('div', { class: 'ph-hint', text: 'חצים · F — פתיחה · Backspace — חזרה · E — סגירה' }),
      ];
    },

    team() {
      const rivi = U.char('rivi');
      const act = U.api('missions', 'active');
      const list = U.api('missions', 'list') || [];
      const avail = list.filter((m) => m.status === 'available');
      const done = list.filter((m) => m.status === 'done');
      const jobs = (U.api('missions', 'jobs') || []).filter(Boolean);
      const out = [];
      const greet = act ? 'יש לנו משימה פתוחה. אני על המפה איתך.' : avail.length ? `יש ${avail.length === 1 ? 'משימה אחת שמחכה' : avail.length + ' משימות שמחכות'} לצוות.` : 'שקט כרגע. שווה לבדוק את העבודות.';
      out.push(h('div', { class: 'rivi' }, avatarEl(rivi, 46), h('p', {}, h('b', { text: 'ריבי: ' }), greet)));
      if (act) {
        const m = list.find((x) => x.id === act.id) || {};
        out.push(sec('משימה פעילה'));
        out.push(h('div', { class: 'ph-card mis-active' },
          h('div', { class: 'pill gold', text: m.chapter ? 'פרק ' + m.chapter : 'משימה' }),
          h('div', { class: 'o', text: m.title || act.id }),
          h('small', { style: { color: 'var(--tc-mut)' }, text: act.timeLeft != null ? (act.objective || '').replace(/ · \d+:\d\d(?!\d)/, '') : act.objective || '' }),
          act.timeLeft != null ? h('div', { style: { marginTop: '6px' } }, h('span', { class: 'pill red' }, 'נשאר ', num(fmtTime(act.timeLeft)))) : null,
          h('div', { class: 'phoneActions', style: { display: 'flex', gap: '8px', marginTop: '10px' } },
            act.target ? btn('נווט ליעד', () => U.setGps({ x: act.target.x, z: act.target.z }, { mission: true, label: act.objective }), '', 'nav') : null)));
      }
      else if (U.objective()) {
        out.push(sec('המטרה עכשיו'));
        const tg = U.gpsRoute();
        out.push(h('div', { class: 'ph-card mis-active' }, h('div', { class: 'pill gold', text: 'משימה' }), h('div', { class: 'o', text: U.objective() }),
          tg && tg.mission ? h('small', { style: { color: 'var(--tc-mut)' }, text: 'ה-GPS מסומן במפה' }) : null));
      }
      if (avail.length) {
        out.push(sec('זמינות עכשיו'));
        for (const m of avail.slice(0, 8)) {
          const giver = U.char(m.giver);
          out.push(item(m.id, avatarEl(giver || rivi, 38), m.title, (giver ? giver.short || giver.name : 'ריבי') + (m.chapter ? ' · פרק ' + m.chapter : ''), h('span', { class: 'pill gold', text: 'התחל' }), () => {
            if (U.api('missions', 'start', m.id)) { U.toast('משימה: ' + m.title, { kind: 'ok' }); close(); }
            else U.toast('המשימה לא זמינה כרגע', { kind: 'warn' });
          }));
        }
      }
      if (jobs.length) {
        out.push(sec('עבודות'));
        for (const j of jobs) out.push(item('job_' + j.id, iconEl(jobIcon(j.id), 30, j.available ? tok['tc-gold'] : tok['tc-mut']), j.name, j.available ? 'פתוחה — אפשר להתחיל' : 'תיפתח בהמשך', j.available ? h('span', { class: 'pill ok', text: 'התחל' }) : iconEl('lock', 16, tok['tc-mut']), () => {
          if (j.available && U.api('missions', 'startJob', j.id)) { U.toast('עבודה: ' + j.name, { kind: 'ok' }); close(); }
        }));
      }
      // התקדמות לפי פרקים
      const chs = U.chapters();
      if (chs.length) {
        out.push(sec('הסיפור — צוות טורבו וסוד המגדלור'));
        const doneSet = new Set(done.map((m) => m.id).concat((U.api('missions', 'progress') || {}).done || []));
        out.push(h('div', { class: 'ph-card' }, ...chs.map((c) => {
          const n = (c.missions || []).filter((id) => doneSet.has(id)).length;
          const f = c.missions && c.missions.length ? n / c.missions.length : 0;
          return h('div', { class: 'chap' }, h('div', { class: 'n' }, h('b', { text: 'פרק ' + c.num }), h('small', { text: c.name || '' })), h('div', { class: 'meter' }, h('i', { style: { width: Math.round(f * 100) + '%', background: c.color || '' } })), num(n + '/' + (c.missions || []).length));
        })));
      }
      if (!act && !avail.length && !jobs.length && !chs.length) out.push(empty('missions', 'אין משימות כרגע. ריבי תשלח הודעה כשמשהו יגיע.'));
      return out;
    },

    contacts() {
      const me = U.char('yosef');
      const out = [];
      if (me) out.push(item('me', avatarEl(me, 46), me.name + ' (אני)', me.role, null, () => openApp('contact', { id: me.id, title: me.short })));
      out.push(sec('הצוות והעיר'));
      for (const c of U.chars()) {
        if (c.id === 'yosef') continue;
        const last = U.lastMessage(c.id);
        out.push(item('c_' + c.id, avatarEl(c, 42), c.name, last ? last.text : c.role, U.unreadFrom(c.id) ? h('i', { class: 'unread' }) : null, () => openApp('contact', { id: c.id, title: c.short || c.name })));
      }
      return out;
    },

    contact(v) {
      const c = U.char(v.id);
      if (!c) return empty('card', 'איש הקשר לא נמצא');
      const msgs = U.thread(c.id);
      U.markRead(c.id);
      return [
        h('div', { class: 'contact-hero' }, avatarEl(c, 96, { glow: true }), h('b', { text: c.name }), h('small', { text: c.role }), c.personality ? h('div', { class: 'q', text: c.personality }) : null),
        msgs.length ? sec('הודעות') : null,
        msgs.length ? h('div', { class: 'bubbles' }, ...msgs.slice(-12).map(bubble)) : h('div', { class: 'ph-empty', text: 'אין הודעות עדיין.' }),
      ];
    },

    msg() {
      const th = U.threads();
      if (!th.length) return empty('msg', 'אין הודעות עדיין. ריבי, זאב ומרדכי ישלחו כאן עדכונים.');
      return th.map((t) => {
        const c = U.char(t.from) || { name: t.name, color: tok['tc-mut'], icon: 'person' };
        return item('t_' + t.from, avatarEl(c, 44), c.name || t.name, t.last.text, h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '5px' } }, h('span', { class: 'side', dir: 'ltr', text: t.last.t || '' }), t.unread ? h('i', { class: 'unread' }) : null), () => openApp('thread', { id: t.from, title: c.short || c.name || t.name }));
      });
    },

    thread(v) {
      const msgs = U.thread(v.id);
      U.markRead(v.id);
      setTimeout(() => { body.scrollTop = body.scrollHeight; }, 0);
      return h('div', { class: 'bubbles' }, ...msgs.map(bubble));
    },

    map() {
      const box = h('div', { class: 'phmap' });
      const W = P.big ? Math.round(Math.min(1500, innerWidth / (parseFloat(getComputedStyle(root).zoom) || 1) - 60)) : 326, H = P.big ? Math.round(W * 0.42) : 330;
      const cvx = hiCanvas(W, H);
      box.append(cvx.c);
      const pose = U.playerPose() || { x: 2000, z: 2000, heading: 0 };
      const route = U.gpsRoute();
      const s = 0.42;
      const cam = { x: pose.x, z: pose.z, s, rot: 0, cx: W / 2, cy: H / 2, w: W, h: H };
      const paint = () => {
        drawBase(cvx.g, U.map, cam, U.pal, { dpr: cvx.dpr, tiles: U.tiles });
        if (route) drawRoute(cvx.g, cam, route.pts, route.mission ? U.pal.gpsMission : U.pal.gps, { dpr: cvx.dpr, width: 5, halo: U.pal.halo });
        const g = cvx.g;
        g.setTransform(cvx.dpr, 0, 0, cvx.dpr, 0, 0);
        for (const p of U.map.pois) { if (!p.icon) continue; const [x, y] = toScreen(cam, p.x, p.z); if (x > -10 && y > -10 && x < W + 10 && y < H + 10) U.hud.poiDot(g, x, y, p, 9); }
        for (const m of U.allMarkers()) { const [x, y] = toScreen(cam, m.x, m.z); U.hud.markerDot(g, x, y, m, 9); }
        g.save(); g.translate(W / 2, H / 2); g.rotate(pose.heading || 0);
        g.fillStyle = tok['tc-ink']; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 6;
        g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 9); g.lineTo(0, 5); g.lineTo(-8, 9); g.closePath(); g.fill();
        g.shadowBlur = 0; g.strokeStyle = tok['tc-blue']; g.lineWidth = 1.6; g.stroke();
        g.restore();
        P.mapWait = cam.miss ? { rev: U.tiles ? U.tiles.rev : 0, paint, c: cvx.c } : null; // r8-map: חסרו משבצות — ציור חוזר כשיגיעו
      };
      if (U.map) paint();
      const dest = (id, label, icon) => {
        const p = U.poi(id);
        if (!p) return null;
        const d = Math.hypot(p.x - pose.x, p.z - pose.z);
        return item('d_' + id, iconEl(icon, 26, tok['tc-gold']), label, (p.name !== label ? p.name + ' · ' : '') + (d >= 1000 ? nf1.format(d / 1000) + ' ק"מ' : Math.round(d) + " מ'"), h('span', { class: 'pill blue', text: 'נווט' }), () => { U.setGps({ x: p.x, z: p.z }, { user: true, label: p.name }); U.toast('GPS: ' + p.name, { kind: 'info', icon: 'nav' }); refresh(); });
      };
      // (r3-rail) תחנות הרכבת — היעד: הכניסה לתחנה מהמדרכה
      const stations = ((U.map && U.map.railStations) || []).map((st) => ({ ...st, d: Math.hypot(st.gx - pose.x, st.gz - pose.z) })).sort((a, b) => a.d - b.d);
      const stItem = (st, label) => item('rail_' + st.id + (label ? '_n' : ''), iconEl('train', 26, tok['tc-gold']), label || st.name, (label ? st.name + ' · ' : '') + (st.d >= 1000 ? nf1.format(st.d / 1000) + ' ק"מ' : Math.round(st.d) + " מ'"), h('span', { class: 'pill blue', text: 'נווט' }), () => { U.setGps({ x: st.gx, z: st.gz }, { user: true, label: st.name }); U.toast('GPS: ' + st.name, { kind: 'info', icon: 'nav' }); refresh(); });
      return [
        box,
        h('div', { style: { display: 'flex', gap: '8px', margin: '10px 0 4px' } },
          btn('מפה מלאה', () => { close(); U.openMap(); }, 'primary', 'map'),
          route ? btn('בטל GPS', () => { U.setGps(null, { user: true }); refresh(); }, '', 'close') : null),
        item('places', iconEl('door', 26, tok['tc-ok']), 'לאן נוסעים?', 'כל המקומות שנכנסים אליהם', h('span', { class: 'pill blue', text: 'לרשימה' }), () => { close(); U.openPlaces(); }),
        sec('יעדים מהירים'),
        dest('player_home', 'הבית שלי', 'home'),
        dest('garage_turbo', 'המוסך של טורבו', 'wrench'),
        dest('car_dealer', 'סוכנות הרכב', 'car'),
        dest('hospital', 'בית החולים', 'cross'),
        dest('radio_station', 'קול טורבו', 'mic'),
        dest('lighthouse', 'המגדלור', 'lighthouse'),
        dest('sky_tower', 'מגדל הרקיע ומופע המזרקות', 'skytower'),
        dest('great_synagogue', 'בית הכנסת הגדול', 'shul'),
        stations.length ? stItem(stations[0], 'תחנת הרכבת הקרובה') : null,
        stations.length ? sec('תחנות הרכבת') : null,
        ...stations.map((st) => stItem(st)),
      ];
    },

    garage() {
      const vid = U.api('player', 'vehicle');
      const open = U.api('economy', 'unlocked', 'garage') || U.api('economy', 'unlocked', 'garage_upgrades');
      const out = [];
      const zeev = U.char('zeev');
      if (vid) {
        const v = U.api('vehicles', 'get', vid) || {};
        const spec = U.api('vehicles', 'spec', v.type) || {};
        const dmg = clamp((v.damage || 0) > 1 ? v.damage / 100 : v.damage || 0, 0, 1);
        const cost = U.api('economy', 'repairCost', vid) || 0;
        out.push(h('div', { class: 'ph-card' },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px' } }, iconEl('car', 34, tok['tc-gold']), h('div', { style: { flex: 1 } }, h('b', { style: { fontSize: '16px' }, text: (spec.name && /[\u0590-\u05ff]/.test(spec.name) ? spec.name : TYPE_NAME[v.type]) || 'הרכב שלך' }), h('div', { style: { fontSize: 'max(12px, var(--tc-min))', color: 'var(--tc-mut)' } }, 'מצב: ', num(Math.round((1 - dmg) * 100) + '%')))),
          h('div', { class: 'meter ' + (dmg > 0.6 ? 'red' : dmg > 0.3 ? 'warn' : 'ok'), style: { margin: '10px 0' } }, h('i', { style: { width: Math.round((1 - dmg) * 100) + '%' } })),
          h('div', { style: { display: 'flex', gap: '8px' } }, btn(cost > 0 ? 'תיקון · ' + fmtMoney(cost) : 'הרכב תקין', () => {
            if (cost > 0 && U.api('economy', 'repair', vid)) { U.toast('הרכב תוקן', { kind: 'ok', icon: 'wrench' }); refresh(); }
            else if (cost > 0) U.toast('אין מספיק כסף לתיקון', { kind: 'warn' });
          }, cost > 0 ? 'primary' : 'dis', 'wrench'))));
      } else out.push(h('div', { class: 'ph-card', style: { fontSize: '14px', color: 'var(--tc-mut)' }, text: 'כדי לשדרג, לתקן או לצבוע — שב ברכב.' }));
      if (!open) {
        out.push(h('div', { class: 'rivi', style: { background: 'linear-gradient(140deg, rgba(160,112,60,.32), rgba(160,112,60,.08))', borderColor: 'rgba(160,112,60,.5)' } }, avatarEl(zeev, 46), h('p', {}, h('b', { text: 'זאב: ' }), 'השדרוגים מחכים במוסך. קודם תכיר את העיר — אחר כך נדבר על מנועים.')));
        return out;
      }
      const cat = U.api('economy', 'upgradeCatalog') || [];
      const lv = U.api('economy', 'upgrades') || {};
      out.push(sec('שדרוגים'));
      for (const part of ['engine', 'brakes', 'grip', 'nitro']) {
        const cur = lv[part] || 0;
        const next = cat.find((c) => c.part === part && c.level === cur + 1);
        const dots = h('span', { class: 'dots' }, ...[1, 2, 3].map((i) => h('i', { class: i <= cur ? 'on' : '' })));
        const r = h('div', { class: 'ph-card upg', data: { nav: '1', id: 'u_' + part } },
          iconEl(PART_ICON[part], 28, tok['tc-gold']),
          h('div', {}, h('div', { class: 'nm', text: PART_NAME[part] }), dots),
          next ? h('div', { class: 'pr', dir: 'ltr', text: fmtMoney(next.price) }) : h('span', { class: 'pill ' + (cur >= 3 ? 'ok' : ''), text: cur >= 3 ? 'מקסימום' : 'בקרוב' }));
        r._act = () => {
          if (!next) return;
          if (U.api('economy', 'buyUpgrade', part)) { U.toast('שודרג: ' + PART_NAME[part] + ' ' + (cur + 1), { kind: 'ok', icon: 'upgrades' }); refresh(); }
          else U.toast(next.reason || 'אי אפשר לקנות עכשיו', { kind: 'warn' });
        };
        r.addEventListener('click', r._act);
        r.style.cursor = 'pointer';
        out.push(r);
      }
      if (vid) {
        out.push(sec('צבע'));
        out.push(h('div', { class: 'swatches' }, ...PAINTS.map(([col, name]) => {
          const s = h('button', { class: 'sw tc-interactive', title: name, data: { nav: '1' }, style: { background: col } });
          s.addEventListener('click', () => { if (U.api('economy', 'paint', vid, col)) U.toast('נצבע: ' + name, { kind: 'ok' }); else U.toast('הצביעה לא זמינה כרגע', { kind: 'warn' }); });
          return s;
        })));
      }
      return out;
    },

    radio() {
      const cur = U.api('audio', 'station') || 'off';
      const np = U.api('audio', 'nowPlaying');
      const out = U.stations().map((s) => {
        const b = h('button', { class: 'stn tc-interactive' + (cur === s.id ? ' on' : ''), data: { nav: '1', id: 's_' + s.id }, vars: { '--st': s.color || tok['tc-gold'] } },
          h('div', { class: 'fq', dir: 'ltr', text: s.freq || '' }),
          h('div', { style: { flex: 1 } }, h('b', { text: s.name }), h('small', { text: cur === s.id && np && np.title ? '♪ ' + np.title : s.tagline || '' })),
          cur === s.id ? iconEl('music', 22, s.color || tok['tc-gold']) : iconEl('play', 18, tok['tc-mut']));
        b.addEventListener('click', () => { U.api('audio', 'pick', s.id); refresh(); });
        return b;
      });
      const off = h('button', { class: 'stn tc-interactive' + (cur === 'off' ? ' on' : ''), data: { nav: '1', id: 's_off' }, vars: { '--st': tok['tc-mut'] } }, iconEl('power', 26, tok['tc-mut']), h('div', { style: { flex: 1 } }, h('b', { text: 'כבוי' }), h('small', { text: 'שקט בדרכים' })));
      off.addEventListener('click', () => { U.api('audio', 'pick', 'off'); refresh(); });
      return [...out, off, h('div', { class: 'ph-hint', text: 'R — החלפת תחנה גם בלי הטלפון' })];
    },

    business() {
      const list = U.api('economy', 'businesses') || [];
      if (!list.length) return [empty('shop', 'עסקים למכירה יופיעו כאן: קנייה אחת — הכנסה קבועה כל שעה במשחק.')];
      const owned = list.filter((b) => b.owned);
      const out = [];
      if (owned.length) {
        const inc = owned.reduce((a, b) => a + (b.income || 0), 0);
        out.push(h('div', { class: 'ph-card mis-active' }, h('div', { class: 'pill gold', text: 'הנכסים שלך' }), h('div', { class: 'o' }, num(owned.length), ' עסקים · ', num(fmtMoney(inc)), ' לשעה')));
      }
      out.push(sec('בעיר'));
      for (const b of list) {
        out.push(item('b_' + b.id, iconEl('shop', 28, b.owned ? tok['tc-ok'] : tok['tc-gold']), b.name, (b.owned ? 'שלך · ' : 'מחיר ' + fmtMoney(b.price) + ' · ') + 'הכנסה ' + fmtMoney(b.income) + ' לשעה', b.owned ? h('span', { class: 'pill ok', text: 'שלך' }) : h('span', { class: 'pill gold', text: 'קנה' }), () => {
          if (b.owned) { const p = U.poi(b.poi); if (p) U.setGps({ x: p.x, z: p.z }, { user: true, label: b.name }); return; }
          if (b.available && !U.sureBuy('biz:' + b.id, b.price)) return;
          if ((U.api('economy', 'buy', b.id) || {}).ok) { U.toast('קנית את ' + b.name + '!', { kind: 'ok' }); refresh(); }
          else U.toast(U.api('economy', 'whyNot', b.id) || 'אי אפשר לקנות עכשיו', { kind: 'warn' });
        }));
      }
      return out;
    },

    // שומרים רק למשחק הזה או למשבצת ריקה; משבצת של משחק אחר אפשר לטעון, ואי אפשר לדרוס (הבעלים, 30.12)
    save() {
      const meta = U.saveMeta();
      const O = U.opening && U.opening.slots ? U.opening.slots : null; // המשבצות של מסך הפתיחה: תיאור, המשבצת של המשחק הזה
      const mine = O ? O.active() || O.firstEmpty() : null, real = O ? O.active() : null;
      const num = (sv) => (KEEPS.find((k) => k[0] === sv) || ['', sv])[1];
      const has = (sv) => U.api('core', 'hasSave', sv), small = { fontSize: 'max(12px, var(--tc-min))', color: 'var(--tc-mut)' };
      const desc = (sv) => (!has(sv) ? 'ריק' : O && /^slot/.test(sv) ? O.label(sv) : meta[sv] ? meta[sv].label : 'נשמר');
      const saved = (sv, t) => { if (U.doSave(sv)) { if (sv === mine && !real) O.setActive(sv); U.toast(t, { kind: 'ok', icon: 'save' }); refresh(); } else U.toast('השמירה נכשלה', { kind: 'warn' }); };
      const row = (id, title, sub, on, ...acts) => h('div', { class: 'ph-card', data: { id: 'sv_' + id } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', marginBottom: acts.length ? '10px' : '0' } }, iconEl('save', 24, on ? tok['tc-ok'] : tok['tc-mut']), h('div', { style: { flex: 1 } }, h('b', { text: title }), h('div', { style: small, text: sub })), id === mine && real ? h('span', { class: 'pill gold', text: 'המשחק הזה' }) : null),
        acts.length ? h('div', { style: { display: 'flex', gap: '8px' } }, ...acts) : null);
      // טעינה של משחק אחר: קודם המשחק הזה נשמר במקום שלו
      const load = (sv, label) => btn('טען', () => { if (real && sv !== real && sv !== 'auto') U.doSave('auto'); if (O && /^slot/.test(sv) ? O.load(sv) : U.api('core', 'load', sv)) { U.toast('נטען: ' + label, { kind: 'ok' }); close(); } else U.toast('הטעינה נכשלה', { kind: 'warn' }); }, '', 'play');
      const out = [];
      if (mine) {
        out.push(row(mine, real ? 'המשחק הזה · ' + num(mine) : num(mine), desc(mine), true, btn('לשמור עכשיו', () => saved(mine, 'המשחק נשמר ב' + num(mine)), 'primary', 'save'), ...(real && has(mine) ? [load(mine, num(mine))] : [])));
      } else out.push(row('auto', 'שמירה אוטומטית', desc('auto'), true, btn('לשמור עכשיו', () => saved('auto', 'המשחק נשמר'), 'primary', 'save')));
      out.push(h('div', { class: 'ph-card', style: { ...small, fontSize: 'max(13px, var(--tc-min))', lineHeight: 1.5 } }, 'המשחק נשמר לבד כל שתי דקות וגם כשסוגרים את הדף, תמיד במקום של המשחק הזה. עותק אפשר לשמור רק במשבצת ריקה; משחק אחר לא נדרס.'));
      for (const [sv, label, old] of KEEPS) {
        if (sv === mine || (sv === 'auto' && !mine) || (old && !has(sv))) continue;
        if (has(sv)) out.push(row(sv, sv === 'auto' || old ? label : 'משחק אחר · ' + label, desc(sv), true, load(sv, label)));
        else if (sv !== 'auto') out.push(row(sv, label, 'ריק', false, btn('לשמור כאן עותק', () => saved(sv, 'עותק נשמר ב' + label), '', 'save')));
      }
      return out;
    },

    settings() {
      const out = [];
      for (const s of settingsSections(U)) {
        if (s.id === 'keys') continue;
        out.push(h('div', { class: 'ph-card set-in' }, ...s.build()));
      }
      return out;
    },
  };

  // ===== אפליקציות מקבצים נפרדים (apps/*.js) — כל מודול מקבל ערכת כלים ומחזיר {שם: view}. דורסות את המובנות =====
  const K = {
    U, tok, h, num, nf, nf1, fmtMoney, hiCanvas, clamp, iconEl, tileEl, avatarEl, sec, empty, item, btn,
    refresh: () => refresh(), rerender: (focus) => { if (focus) P.focusId = focus; if (P.open && !P.call) render(); }, close: () => close(), openApp: (id, args) => openApp(id, args),
    back: () => back(), view: () => P.viewArgs, body, phoneRoot: root, isOpen: () => P.open, inCall: () => !!P.call,
    setMode: (m) => { root.dataset.mode = m || ''; },
    big: () => P.big, setBig: (on) => setBig(on), focus: (id) => { const e = byId(id); if (e) nav.focus(e); },
    pic, app: (id) => appApis[id], hasView: (name) => !!VIEWS[name],
  };
  const appApis = {};
  for (const [id, make] of Object.entries(APP_MODULES)) {
    const mod = make(K) || {};
    for (const [name, fn] of Object.entries(mod.views || {})) VIEWS[name] = fn;
    appApis[id] = mod;
  }
  const hookAll = (name, ...a) => { for (const m of Object.values(appApis)) if (typeof m[name] === 'function') m[name](...a); };

  function bubble(m) { return h('div', { class: 'bubble' + (m.me ? ' me' : '') }, m.text, h('small', { dir: 'ltr', text: m.t || '' })); }
  function jobIcon(id) { return { taxi: 'car', delivery: 'shop', ambulance: 'cross', tow: 'garage', ground: 'plane', port: 'anchor', races: 'flag', race: 'flag', photo: 'eye' }[id] || 'missions'; }
  function fmtTime(s) { const m = Math.floor(s / 60); return m + ':' + String(Math.floor(s % 60)).padStart(2, '0'); }

  // ===== שיחה =====
  // incoming: מסך "שיחה נכנסת" עם טבעות; אחרי רגע (או Enter) — "בשיחה" עם שעון וכתוביות
  const RING = 2400; // הצלצול (audio/index.js: pre 2.3)
  // out: יוסף הוא שמתקשר — "מתקשר…", ובלי כפתור מענה
  function startCall(ch, name, out = false) {
    setBig(false, true);
    P.call = { ch, name, t0: performance.now(), live: false, lines: [] };
    const cap = h('div', { class: 'cap', text: '' });
    const tm = h('div', { class: 'tm', dir: 'ltr' });
    const lbl = h('div', { class: 'lbl', text: out ? 'מתקשר…' : 'שיחה נכנסת…' });
    const okb = h('button', { class: 'cb ok tc-interactive', title: 'מענה', on: { click: () => answer() } }, iconEl('call', 28, tok['tc-bg'], 'ico', 2.4));
    const nob = h('button', { class: 'cb no tc-interactive', title: 'ניתוק', on: { click: () => endCall(true) } }, iconEl('call', 28, tok['tc-ink'], 'ico', 2.4));
    const el = h('div', { class: 'call' }, lbl, h('div', { class: 'nm', text: name }), h('div', { class: 'rl', text: ch && ch.id !== 'client' ? ch.role : '' }), h('div', { class: 'av' }, avatarEl(ch, 120, { glow: true })), tm, cap, h('div', { class: 'acts' }, nob, okb));
    el.style.setProperty('--cc', (ch && ch.color) || tok['tc-blue']);
    P.call.el = el; P.call.cap = cap; P.call.tm = tm; P.call.lbl = lbl;
    if (out) okb.style.display = 'none';
    callLayer.replaceChildren(el);
    P.call.answerT = setTimeout(answer, RING); // או כשהקול מתחיל (ui/index.js: voice-start)
  }
  function callName(ch, name) { if (!P.call) return; P.call.ch = ch; P.call.name = name; const q = (c) => P.call.el.querySelector(c); q('.nm').textContent = name; q('.rl').textContent = ch && ch.id !== 'client' ? ch.role : ''; }
  function answer() {
    if (!P.call || P.call.live) return;
    clearTimeout(P.call.answerT);
    P.call.live = true;
    P.call.t0 = performance.now();
    P.call.el.classList.add('live');
    P.call.lbl.textContent = 'בשיחה';
    if (P.call.wait) { const [w, t] = P.call.wait; P.call.wait = null; callLine(w, t); }
  }
  // מי שמדבר עכשיו התחלף באמצע השיחה: השם, התפקיד, התמונה והצבע
  function callWho(ch, name) {
    if (!P.call) return;
    P.call.ch = ch; P.call.name = name;
    const el = P.call.el, set = (q, t) => { const n = el.querySelector(q); if (n) n.textContent = t; };
    set('.nm', name); set('.rl', ch ? ch.role : '');
    const av = el.querySelector('.av'); if (av) av.replaceChildren(avatarEl(ch, 120, { glow: true }));
    el.style.setProperty('--cc', (ch && ch.color) || tok['tc-blue']);
  }
  function callLine(who, text) {
    if (!P.call) return;
    if (!P.call.live) { P.call.wait = [who, text]; return; } // עוד מצלצל: לא קוראים מה שנאמר לפני שענו (r8-clear)
    P.call.cap.replaceChildren(h('b', { text: who + ': ' }), text);
  }
  function endCall(byUser, closeAfter) {
    if (closeAfter) P.closeAfterCall = true;
    if (!P.call) return;
    clearTimeout(P.call.answerT);
    const c = P.call;
    P.call = null;
    settle();
    c.lbl.textContent = 'השיחה הסתיימה';
    c.el.classList.add('live');
    setTimeout(() => { if (c.el.parentNode) c.el.remove(); if (P.closeAfterCall && !P.call) { P.closeAfterCall = false; close(); } }, byUser ? 0 : 900);
    if (byUser) U.onCallHangup && U.onCallHangup();
  }

  // השיחה עוברת לדיבורית (ui/index.js): הכרטיס הגדול יורד מיד, והטלפון נסגר אם נפתח בשביל השיחה
  function dropCall(closePhone) {
    if (!P.call) return;
    clearTimeout(P.call.answerT);
    const c = P.call;
    P.call = null;
    if (c.el.parentNode) c.el.remove();
    // closeAfterCall: הטלפון נפתח בשביל השיחה הקודמת, ושיחה חדשה התחילה לפני שהספיק להיסגר — קודם הוא נשאר פתוח על מסך הבית
    if (closePhone || P.closeAfterCall) { P.closeAfterCall = false; close(); }
    settle();
  }

  // ===== פתיחה וסגירה =====
  // P פותח תמיד את הטלפון — מסך הבית — גם ליד המוסך וליד כל מקום אחר. תפריט של מקום נפתח רק ב-F (places.js; בקשת הבעלים 23.12)
  function open(app) {
    const was = P.open;
    if (!P.open) {
      P.open = true; P.t0 = performance.now();
      root.classList.add('on');
      try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* */ }
      if (U.rootEl) U.rootEl.dataset.phone = 'on';
      U.emit('ui:phone', { open: true });
    }
    if (app && app !== 'home' && app !== 'call') { P.stack = [{ app: 'home' }]; P.app = app; P.viewArgs = { app }; render(); U.emit('ui:phone-app', { app }); }
    // פתיחה מחדש: תמיד מסך הבית, מצויר מחדש ועם מיקוד במקלדת (גם כשיש שיחה — המסך שמתחת לשיחה)
    // שיחה נכנסת שפותחת את הטלפון: כרטיס השיחה מכסה את כל המסך. מסך הבית מצויר רק אם הטלפון נשאר פתוח אחריה (settle)
    else if (!was && app === 'call') { resetHome(); body.replaceChildren(); P.bare = true; shape('call'); /* אחרי המוסך הטלפון נשאר רחב, וכיסה את הכתובית */ }
    else if (!was || app === 'home' || !P.viewArgs) { resetHome(); render(); }
    return true;
  }
  // כפתור שקיבל פוקוס בלחיצת עכבר נשאר "בפוקוס" גם כשהטלפון מוסתר — ו-Enter (כניסה לרכב) היה לוחץ עליו
  function blurInside() {
    const a = document.activeElement;
    if (a && a !== document.body && root.contains(a) && typeof a.blur === 'function') a.blur();
  }
  function close() {
    if (!P.open) return false;
    if (P.call && P.call.live) { P.closeAfterCall = true; }
    setBig(false, true); P.open = false;
    root.classList.remove('on');
    hookAll('onClose');
    clearTimeout(P.refreshT);
    nav.setScope(null);
    blurInside();
    resetHome();
    if (U.rootEl) U.rootEl.dataset.phone = '';
    U.emit('ui:phone', { open: false });
    return true;
  }

  function key(code) {
    if (!P.open) return false;
    if (P.call) {
      if (code === 'Enter' || code === 'NumpadEnter') { answer(); return true; }
      if (code === 'Backspace') { endCall(true); return true; }
      return code.startsWith('Arrow');
    }
    if (code === 'Backspace') { back(); return true; }
    for (const m of Object.values(appApis)) if (m.key && m.key(code)) return true; // אפליקציה עם מקשים משלה (תמונה בגלריה: חצים)
    return nav.key(code);
  }

  function tick() {
    hookAll('onTick', P.open);
    if (!P.open) return;
    if (P.mapWait && U.tiles && U.tiles.rev !== P.mapWait.rev) { if (P.mapWait.c.isConnected) P.mapWait.paint(); else P.mapWait = null; }
    const now = U.time().label;
    if (timeEl.textContent !== now) {
      timeEl.textContent = now;
      const big = P.app === 'home' ? body.querySelector('.ph-hero .t') : null; // גם השעון הגדול במסך הבית (עמד על השעה שבה נפתח הטלפון)
      if (big) big.textContent = now;
    }
    if (P.call && P.call.live) {
      const s = (performance.now() - P.call.t0) / 1000;
      P.call.tm.textContent = Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
    }
  }

  return {
    root, open, close, art: loadArt, key, tick, refresh, startCall, callName, callLine, callWho, endCall, dropCall, answer,
    get isOpen() { return P.open; },
    get app() { return P.call ? 'call' : P.app; },
    get inCall() { return !!P.call; },
    openApp: (id, args) => { if (!P.open) open('home'); openApp(id, args); },
    get wide() { return P.open && !P.call && (isWide() || P.big); }, get big() { return P.big; }, setBig: (on) => setBig(on), focus: (id) => { const e = byId(id); if (e) nav.focus(e); }, get age() { return performance.now() - P.t0; },
    shrink: () => !!(appApis.gallery && appApis.gallery.cancel()) || setBig(false), // Esc: מהמצגת ומהמסך הגדול חוזרים לטלפון; מכל מקום אחר בטלפון — למשחק
    cancel: () => Object.values(appApis).some((m) => typeof m.cancel === 'function' && m.cancel()) || setBig(false), // תצוגה פתוחה בתוך אפליקציה (המוסך): E סוגר רק אותה
    apps: appApis, hook: hookAll,
    back, home,
  };
}
