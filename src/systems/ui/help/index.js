// עזרה: (1) שורת מקשים קטנה וקבועה בפינה, שמשתנה לפי מה שעושים עכשיו — ותמיד "F1 — כל המקשים וההוראות" (בקשת הבעלים);
// (2) מסך F1 — כל המקשים לפי נושאים, "איך משחקים" והמשימה הנוכחית. המשחק עוצר כשהוא פתוח; F1 או Esc סוגרים;
// (3) כרטיס הוראות בתחילת כל משימה (סיפור / צד): מה עושים, לאן, כמה זמן, עם איזה רכב, מה מקבלים, והמקשים החשובים.
//     נסגר ב-Enter / רווח / לחיצה, או לבד אחרי כמה שניות של נסיעה. לא קוטע שיחה (מחכה כשהטלפון / חלון בחירה פתוחים,
//     ובפתיח שחוסם) ולא חוסם את השליטה ברכב (WASD, Shift ושאר המקשים ממשיכים למשחק). J — הכרטיס שוב.
// מהמשחק הקודם: הרמז הקבוע ‎#help‎ (‎.key‎), טבלת המקשים (TCSET.KEYS), "איך משחקים" (sHowto), כרטיס המשימה ‎#tcMbCard‎
// והעיצוב של ‎#tcoRoot‎ (הפאנל, ‎kbd‎, ‎h3::after‎) — מותאמים לפלטה של theme.css.
import './help.css';
import { h } from '../dom.js';
import { iconEl, avatarEl } from '../icons.js';
import { KEY_GROUPS, HOWTO, barFor } from './keys.js';
import { formatBrief, minimalBrief } from './brief.js';

const CARD_DRIVE_SEC = 6;     // נסיעה רצופה (מעל DRIVE_KMH) עד שהכרטיס נסגר לבד
const CARD_FOOT_SEC = 20; // ברגל: לא נשאר על המסך (ופעולה ב-F סוגרת מיד)
const CARD_MIN_SEC = 2.5;     // לפחות כך הכרטיס על המסך לפני שנסגר לבד
const DRIVE_KMH = 12;
const REPEAT_SEC = 180;       // "נסה שוב" מיד אחרי כישלון — בלי כרטיס אוטומטי נוסף (J עדיין פותח)
const BAR_EVERY = 0.12;       // עדכון השורה — כמה פעמים בשנייה (ה-DOM רק כשהתוכן משתנה)

/** מקש אחד או כמה ("W A S D", "↑ ↓") → ‎<kbd>‎ */
function kbds(key, cls = '') {
  const parts = String(key).split(' ').filter(Boolean);
  return parts.map((p) => h('kbd', { class: cls, text: p }));
}

/**
 * @param U    האובייקט של ui
 * @param env  () → { mode, menuKind, open, choice, nChoices, call, subOn, storyNext, hud }
 */
export function createHelp(U, env) {
  const S = {
    screen: false, pauseOwned: false, card: null, pending: null, rowKey: '', rowId: '', barKeys: [], rowT: 0,
    lastClosed: new Map(), cardsShown: 0, briefCache: null,
  };
  const api = (id, fn, ...a) => { try { return U.api(id, fn, ...a); } catch { return undefined; } };

  // ===== DOM =====
  const bar = h('div', { class: 'kline', 'aria-live': 'polite' });
  const card = h('div', { class: 'mbrief tc-interactive', role: 'dialog', 'aria-label': 'הוראות המשימה' });
  const cardBar = h('i', { class: 'mb-auto' });
  const scr = h('div', { class: 'helpscr tc-interactive', role: 'dialog', 'aria-label': 'כל המקשים וההוראות' });
  scr.addEventListener('pointerdown', (e) => { if (e.target === scr) closeScreen(); });
  const root = h('div', { class: 'helpl' }, bar, card, scr);

  // ===== תקציר המשימה =====
  function briefOf(id) {
    let b = null;
    try { const M = U.ctx.api('missions'); b = M && typeof M.brief === 'function' ? M.brief(id) : null; } catch { b = null; }
    if (!b && id) {
      const a = api('missions', 'active');
      const l = (api('missions', 'list') || []).find((x) => x.id === id);
      b = minimalBrief(id, (l && l.title) || id, a && a.objective);
    }
    return b;
  }
  const activeBrief = (act) => {
    if (!act) { S.briefCache = null; return null; }
    if (!S.briefCache || S.briefCache.id !== act.id) S.briefCache = briefOf(act.id);
    return S.briefCache;
  };

  // ===== השורה הקבועה =====
  // בתוך מבנה (כל סוג): אין רכב להיכנס אליו ואין צופר — רק הליכה, פעולה והדלת
  const aloft = () => { try { const R = api('city', 'rooms'); return !!R && /^up_/.test(R.building() || ''); } catch { return false; } }; // קומה שעלו אליה במעלית: אין בה דלת לרחוב
  const inRoom = () => {
    for (const k of ['rooms', 'inside', 'mall', 'terminal', 'skytower', 'synagogue']) { const R = api('city', k); try { if (R && R.inside && R.inside() === true) return true; } catch { /* */ } }
    const G = api('growth', 'interior'); return !!(G && G.inside && G.inside() === true);
  };
  const isBoat = (t) => { const sp = api('vehicles', 'spec', t); return !!sp && sp.kind === 'boat'; };
  function barState() {
    const e = env();
    if (S.screen || (U.ctx && U.ctx.engine && U.ctx.engine.phoneCam)) return null; // המצלמה בטלפון: המקשים שלה כתובים מתחת למסך
    if (e.mode === 'cutscene' || e.hud === 'cine') return null;
    const p = U.playerPose ? U.playerPose() : null;
    const kmh = p ? Math.abs(p.kmh || 0) : 0;
    const vid = api('player', 'vehicle'), inCar = !!vid;
    const veh = vid ? api('vehicles', 'get', vid) : null; // (r6-bikes) על אופניים השורה שונה: בלי ניטרו ובלי רדיו
    const air = inCar && U.airNow ? U.airNow() : null; // r5-fly
    const s = { ctx: 'free', inCar, air, bike: !!veh && veh.type === 'bicycle', tractor: !!veh && veh.type === 'tractor', horse: !!veh && veh.type === 'horse', boat: !!veh && isBoat(veh.type), aboard: inCar ? null : (U.softE && U.softE()) || ((q) => (q === true ? 'כניסה לרכב' : q || null))(api('player', 'canGetIn')), /* E בשורה רק כשיש למה להיכנס */ kmh, mission: null, phoneCall: e.call === 'phone', menuSub: e.menuSub, nChoices: e.nChoices, shop: e.shop || e.overlay, over: e.storyHead === 'העיר ממשיכה' }; // over — הסיפור נגמר
    if (e.open === 'menu') s.ctx = e.menuKind === 'title' ? 'title' : 'menu';
    else if (e.mode === 'menu') s.ctx = 'title';
    else if (e.open === 'map') s.ctx = 'map';
    else if (e.open === 'phone') { s.ctx = 'phone'; s.place = !!e.placeOpen || e.wide; }
    else if (e.choice) s.ctx = 'choice';
    else if (api('home', 'inside')) s.ctx = 'home';
    else if (api('sky', 'keys')) { s.ctx = 'ride'; s.ride = api('sky', 'keys'); } // r9-sky: מצנח, כדור פורח, ספינת אוויר
    else if (api('taxi', 'keys')) { s.ctx = 'ride'; s.ride = api('taxi', 'keys'); } // נוסעים במונית
    else if (api('city', 'funpark')?.riding()) { s.ctx = 'ride'; s.ride = api('city', 'funpark').keys(); } // על מתקן בפארק הטיילת: אין הליכה ואין רכב
    else if (api('farm', 'riding')) s.ctx = 'cart'; // העגלה של החווה (r8-herd)
    else if (inRoom()) { s.ctx = 'room'; s.place = U.placeNear ? U.placeNear() : null; s.aloft = aloft(); } // r4-inside-civic: בתוך מבנה אין רכב להיכנס אליו
    else {
      const act = api('missions', 'active');
      // שיחה ממש (שלב talk / פתיח) — שורת שיחה; בדיבורית או בכתובית בזמן משימה — המקשים של המשימה + "F — המשפט הבא"
      const talking = (act && ((act.type === 'talk' && act.phase !== 'walk') || act.intro)) /* walk — עוד הולכים אל הדמות (m02.s1), F עוד לא עושה כלום */ || (!act && e.call === 'hands');
      s.sub = !!e.subOn || e.call === 'hands';
      // ליד מקום עם תפריט (המוסך, עסק — ui/places.js): "F — המוסך של טורבו" גם בשורה
      s.place = U.placeNear ? U.placeNear() : null;
      s.myCar = !inCar && !!api('economy', 'favoriteCar');               // T: הרכב שלי מגיע אליי (r9-mygarage)
      s.phones = !inCar && api('audio', 'listening') === 'headphones';   // באוזניות R מחליף תחנה גם ברגל
      if (talking) s.ctx = 'talk';
      else if (act) {
        const b = activeBrief(act);
        const st = b && b.steps ? b.steps[act.index] || {} : {};
        s.mission = { id: act.id, type: act.type, need: act.need, minSpeed: st.minSpeed, interact: st.interact, skippable: st.skippable, keys: act.keys, mode: st.mode, f: /^F — /.test(act.objective || '') };
      }
    }
    return s;
  }
  function renderBar() {
    const s = barState();
    const fk = s && s.ctx === 'free' ? api('fishing', 'keys') : null; // דגים עכשיו: המקשים של הדיג
    if (!s) { if (S.rowKey !== '-') { S.rowKey = '-'; S.rowId = 'hidden'; bar.classList.remove('on'); } return; }
    const b = fk ? { id: 'fishing', keys: [...fk, ['F1', 'כל המקשים וההוראות', 'f1']] } : barFor(s);
    bar.classList.toggle('tut', !!(U.opening && U.opening.steps && U.opening.steps.on) && s.ctx !== 'phone' && s.ctx !== 'map' && s.ctx !== 'menu'); // בהדרכה — רק המקש החשוב ו-F1; השאר בכרטיס שלה
    if (s.shop) b.keys = []; // במסך הקנייה המקשים כתובים במסך עצמו
    const key = b.id + '|' + b.keys.map((k) => k[0] + ':' + k[1]).join('|');
    if (key === S.rowKey) return;
    S.rowKey = key;
    S.rowId = b.id;
    S.barKeys = b.keys.map((k) => k[0] + ' — ' + k[1]);
    bar.replaceChildren(...b.keys.map(([k, t, hot]) => h('div', { class: 'kb-row' + (hot === 'f1' ? ' f1' : hot ? ' hot' : '') }, h('span', { class: 'kb-k' }, ...kbds(k)), h('span', { class: 'kb-t', text: t }))));
    bar.dataset.ctx = b.id;
    bar.classList.add('on');
  }

  // ===== כרטיס ההוראות =====
  function buildCard(b, manual) {
    const f = formatBrief(b);
    const ch = b.giver && U.char ? U.char(b.giver) : null;
    const close = h('button', { class: 'mb-x', 'aria-label': 'סגירה', on: { click: () => closeCard('click') } }, iconEl('close', 16, '#ffffff'));
    const head = h('div', { class: 'mb-head' },
      ch ? avatarEl(ch, 40) : h('span', { class: 'mb-ico' }, iconEl('missions', 22, '#ffe08a')),
      h('div', { class: 'mb-ht' }, h('small', { text: f.label + (ch ? ' · ' + (ch.short || ch.name) : '') }), h('b', { text: f.title })),
      close);
    const rows = h('dl', { class: 'mb-rows' }, ...f.rows.flatMap(([id, lab, val]) => [h('dt', { class: 'r-' + id, text: lab }), h('dd', { class: 'r-' + id, text: val })]));
    const keys = h('div', { class: 'mb-keys' }, ...f.keys.map(([k, t]) => h('span', { class: 'mb-key' }, ...kbds(k), h('i', { text: t }))));
    const foot = h('button', { class: 'mb-foot', on: { click: () => closeCard('click') } },
      h('span', {}, ...kbds('Enter'), h('i', { text: 'או' }), ...kbds('רווח')), h('b', { text: 'הבנתי, יוצאים לדרך' }), h('small', { text: manual ? 'J — שוב' : 'נסגר לבד בנסיעה' }));
    card.replaceChildren(head, rows, h('div', { class: 'mb-kh', text: 'המקשים למשימה הזאת' }), keys, foot, cardBar);
    cardBar.style.transform = 'scaleX(0)';
    return f;
  }
  function showCard(id, { manual = false } = {}) {
    const b = briefOf(id);
    if (!b) return false;
    S.pending = null;
    buildCard(b, manual);
    S.card = { id: b.id, manual, age: 0, moveT: 0, visible: false };
    S.cardsShown++;
    return true;
  }
  function closeCard(why = 'api', pending = false) {
    if (pending) S.pending = null;
    if (!S.card) return false;
    S.lastClosed.set(S.card.id, performance.now());
    S.card = null;
    card.classList.remove('on'); document.body.classList.remove('tc-brief');
    bar.classList.remove('slim');
    U.emit('ui:brief', { open: false, why });
    return true;
  }
  /** משימה התחילה → כרטיס בתור (מוצג כשמותר) */
  function missionStarted(id) {
    if (!id) return;
    S.briefCache = null;
    const last = S.lastClosed.get(id);
    if (last && performance.now() - last < REPEAT_SEC * 1000) return;
    if (S.card) closeCard('replaced');
    S.pending = { id, t: 0 };
  }
  function missionEnded(id) {
    if (S.pending && (!id || S.pending.id === id)) S.pending = null;
    if (S.card && (!id || S.card.id === id)) closeCard('mission-end');
    S.briefCache = null;
  }
  // מתי מותר להציג: משחק רץ, בלי חלון פתוח, בלי שיחה בטלפון / חלון בחירה, ולא בפתיח שחוסם (שיחה שהיא השלב הראשון)
  function cardAllowed(e) {
    if (S.screen || e.mode !== 'play' || e.hud === 'cine' || e.open || e.choice || e.call === 'phone') return false;
    const act = api('missions', 'active');
    if (act && act.intro && act.type === 'talk') return false;
    if (act && /^mini/.test(act.phase || '')) return false; // טעינה באמצע חידה: הכרטיס כיסה את המפה
    if (act && act.scene) return false; // סצנה פנים אל פנים — הכרטיס מחכה לסופה (מכונה 68)
    return true;
  }
  function tickCard(dt, e) {
    if (S.pending) {
      const act = api('missions', 'active');
      S.pending.t += dt;
      if (!act || act.id !== S.pending.id) { if (S.pending.t > 2) S.pending = null; }
      else if (act.type === 'race' && act.phase === 'run') S.pending = null; // המירוץ כבר רץ: הכרטיס היה מכסה את המפה בפנייה הראשונה
      else if (act.card === false) S.pending = null; // המשימה ביקשה בלי כרטיס
      // משחק חדש: ההדרכה בצעדים (opening/steps.js) כבר אומרת מה עושים במשימה 1 — כרטיס שני עם אותו דבר רק מכסה. J עדיין מראה אותו
      else if (S.pending.id === 'm01' && U.opening && U.opening.steps && U.opening.steps.on) S.pending = null;
      else if (cardAllowed(e)) showCard(S.pending.id);
    }
    const c = S.card;
    if (!c) return;
    if (!c.manual) { const a = api('missions', 'active'); if (a && a.id === c.id && a.type === 'race' && a.phase === 'run') return void closeCard('race'); }
    const allow = cardAllowed(e);
    if (allow !== c.visible) {
      c.visible = allow;
      card.classList.toggle('on', allow); document.body.classList.toggle('tc-brief', !!allow); // המד של העבודה (‎.tc-bus…) מחכה שהכרטיס ייסגר — אותו מקום על המסך
      bar.classList.toggle('slim', allow); // הכרטיס כבר מראה את המקשים — בשורה נשאר רק F1
      if (allow) U.emit('ui:brief', { open: true, id: c.id });
    }
    if (!allow) return;
    c.age += dt;
    const p = U.playerPose ? U.playerPose() : null;
    const kmh = p ? Math.abs(p.kmh || 0) : 0;
    if (kmh > DRIVE_KMH) c.moveT += dt;
    if (!c.manual && !api('player', 'vehicle')) { c.footT = (c.footT || 0) + dt; if (c.footT >= CARD_FOOT_SEC) return void closeCard('foot'); }
    cardBar.style.transform = 'scaleX(' + Math.min(1, c.moveT / CARD_DRIVE_SEC).toFixed(3) + ')';
    if (c.moveT >= CARD_DRIVE_SEC && c.age >= CARD_MIN_SEC) closeCard('drive');
  }
  function toggleCardJ() {
    if (S.card) { closeCard('key'); return true; }
    const act = api('missions', 'active');
    if (!act) {
      // מה שכתוב למעלה עכשיו קודם: "שיחה נכנסת — לחץ G כדי לענות", "לחץ G — המשך…", או "הבא בסיפור"
      const now = U.objective && U.objective(), next = U.storyNext && U.storyNext();
      U.toast(now || (next ? `הבא בסיפור: ${next}` : 'אין משימה פעילה · G — ליד עמוד האור הצהוב · F1 — כל ההוראות'), { kind: 'info', icon: 'missions', ms: now || next ? 4200 : 2600 });
      return false;
    }
    return showCard(act.id, { manual: true });
  }

  // ===== מסך F1 =====
  function missionBox() {
    const act = api('missions', 'active');
    const box = h('section', { class: 'hs-mission' }, h('h3', {}, iconEl('target', 20, '#ffe08a'), h('span', { text: 'המשימה עכשיו' })));
    if (!act) {
      const e = env();
      box.append(h('p', { class: 'hs-none', text: 'אין משימה פעילה.' }));
      if (e.storyNext) box.append(h('p', { class: 'hs-next' }, h('b', { text: (e.storyHead || 'הבא בסיפור') + ': ' }), e.storyNext));
      box.append(h('p', { class: 'hs-tip' }, ...kbds('G'), ' ליד עמוד האור הצהוב — מתחילים משימה. בלי סמן קרוב, G אומר לאן לנסוע.'));
      return box;
    }
    const b = briefOf(act.id);
    if (!b) return box;
    const f = formatBrief(b);
    box.append(h('div', { class: 'hs-mt' }, h('small', { text: f.label }), h('b', { text: f.title })));
    if (act.objective) box.append(h('p', { class: 'hs-obj' }, h('b', { text: 'עכשיו: ' }), act.objective));
    box.append(h('dl', { class: 'mb-rows' }, ...f.rows.flatMap(([id, lab, val]) => [h('dt', { text: lab }), h('dd', { text: val })])));
    box.append(h('div', { class: 'mb-keys' }, ...f.keys.map(([k, t]) => h('span', { class: 'mb-key' }, ...kbds(k), h('i', { text: t })))));
    box.append(h('button', { class: 'hs-btn', on: { click: () => { closeScreen(); showCard(act.id, { manual: true }); } } }, ...kbds('J'), h('span', { text: 'הכרטיס על המסך' })));
    return box;
  }
  function buildScreen() {
    const groups = KEY_GROUPS.map(([title, ico, rows]) => h('section', { class: 'hs-grp' },
      h('h3', {}, iconEl(ico, 20, '#ffe08a'), h('span', { text: title })),
      h('table', { class: 'hs-tbl' }, h('tbody', {}, ...rows.map(([lab, a, b]) => h('tr', {},
        h('td', { class: 'k' }, ...a.flatMap((k) => kbds(k)), b ? h('i', { class: 'or', text: 'או' }) : null, ...(b || []).flatMap((k) => kbds(k))),
        h('td', { text: lab })))))));
    const howto = h('section', { class: 'hs-howto' }, h('h3', {}, iconEl('book', 20, '#ffe08a'), h('span', { text: 'איך משחקים' })),
      h('div', { class: 'hs-cards' }, ...HOWTO.map(([t, ico, ps]) => h('div', { class: 'hc' }, h('h4', {}, iconEl(ico, 18, '#ffe08a'), h('span', { text: t })), ...ps.map((p) => h('p', { text: p }))))));
    const pan = h('div', { class: 'hs-pan' },
      h('header', { class: 'hs-ph' }, h('span', { class: 'hs-logo' }, iconEl('keyboard', 28, '#10141c')),
        h('div', { class: 'hs-t' }, h('h2', { text: 'כל המקשים וההוראות' }), h('small', { text: 'המקשים לפי המקום במקלדת — עובדים גם כשהמקלדת בעברית. המשחק עוצר כל עוד המסך פתוח.' })),
        // הקופסה השחורה (core/blackbox.js): "העתק דוח תקיעות" גם מכאן; ההעתקה חסומה — הטקסט המסומן בהגדרות
        h('button', { class: 'hs-x hs-bb', on: { click: async () => { const bb = U.ctx.engine && U.ctx.engine.blackbox; if (bb) U.toast(await bb.copy() ? 'הדוח הועתק. מדביקים בצ׳אט עם Ctrl+V' : 'ההעתקה נחסמה. הדוח בהגדרות, בלשונית "תקיעות"', { kind: 'info', ms: 3200 }); } } }, h('span', { text: 'העתק דוח תקיעות' })),
        h('button', { class: 'hs-x', on: { click: () => closeScreen() } }, ...kbds('F1'), h('i', { text: 'או' }), ...kbds('Esc'), h('span', { text: 'סגירה' }))),
      h('div', { class: 'hs-pb' }, h('div', { class: 'hs-grid' }, ...groups), h('div', { class: 'hs-low' }, missionBox(), howto)));
    scr.replaceChildren(pan);
  }
  function openScreen() {
    if (S.screen) return true;
    const e = env();
    if (e.mode === 'cutscene') return false;
    buildScreen();
    S.screen = true;
    if (e.mode === 'play') { S.pauseOwned = true; api('core', 'pause'); }
    scr.classList.add('on'); document.body.classList.add('tc-cover');
    bar.classList.remove('on'); S.rowKey = '';
    try { U.ctx.input.clearKeys?.(); } catch { /* */ }
    U.emit('ui:help', { open: true });
    return true;
  }
  function closeScreen() {
    if (!S.screen) return false;
    S.screen = false;
    scr.classList.remove('on'); document.body.classList.remove('tc-cover');
    if (S.pauseOwned) { S.pauseOwned = false; if (api('core', 'mode') === 'pause') api('core', 'resume'); }
    U.emit('ui:help', { open: false });
    renderBar();
    return true;
  }

  // ===== מקלדת (נקרא מ-onKeyDown של ui, לפני כל השאר) — true: המקש נבלע =====
  function key(e) {
    const code = e.code;
    if (S.screen) {
      if (!e.repeat && (code === 'F1' || code === 'Escape')) closeScreen();
      // גלילה במקלדת (בחלון נמוך "המשימה עכשיו" ו"איך משחקים" מתחת לקצה)
      const pb = scr.querySelector('.hs-pb');
      const dy = { ArrowDown: 90, ArrowUp: -90, PageDown: 420, PageUp: -420, Space: 420, KeyS: 90, KeyW: -90, End: 1e5, Home: -1e5 }[code];
      if (pb && dy) pb.scrollTop += dy;
      return true; // המשחק עוצר — שום מקש לא מגיע אליו
    }
    if (code === 'F1') { if (!e.repeat) openScreen(); return true; }
    const en = env();
    if (code === 'KeyJ' && !e.repeat && !en.open && en.mode === 'play') { toggleCardJ(); return true; }
    if (S.card && S.card.visible && !e.repeat) {
      if (code === 'Enter' || code === 'NumpadEnter') { closeCard('key'); return true; }
      if (code === 'KeyF' && !S.card.manual && !e.repeat) closeCard('act'); // הפעולה הראשונה: הכרטיס כבר לא נחוץ, והמקש ממשיך אל המשימה
      if (code === 'Space') {
        closeCard('key');
        const p = U.playerPose ? U.playerPose() : null;
        return !((p && Math.abs(p.kmh || 0) > 5) || (U.airNow && U.airNow())); // בנסיעה — הרווח ממשיך גם לבלם היד, ובאוויר — לירידה
      }
    }
    return false;
  }

  return {
    root,
    key,
    frame(dt) {
      const e = env();
      tickCard(dt, e);
      S.rowT += dt;
      if (S.rowT >= BAR_EVERY || U.test) { S.rowT = 0; renderBar(); }
    },
    missionStarted, missionEnded, missionStep() { S.briefCache = null; S.rowT = BAR_EVERY; },
    openScreen, closeScreen, toggleScreen: () => (S.screen ? closeScreen() : openScreen()),
    showCard: (id, o) => showCard(id || (api('missions', 'active') || {}).id, o), closeCard, cardOpen: () => !!(S.card || S.pending),
    get pausing() { return S.pauseOwned; },
    get screenOpen() { return S.screen; },
    get cardVisible() { return !!(S.card && S.card.visible); },
    snapshot: () => ({
      bar: S.rowId, barKeys: S.barKeys.slice(), screen: S.screen,
      card: S.card ? { id: S.card.id, visible: S.card.visible, manual: S.card.manual, age: Math.round(S.card.age * 10) / 10 } : null,
      pending: S.pending ? S.pending.id : null, cardsShown: S.cardsShown,
    }),
  };
}
