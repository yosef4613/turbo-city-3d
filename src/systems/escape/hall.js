// מסך "חדרי בריחה" (הבעלים, 31.12: "הם יהיו משחקי צד לבחירה בתפריט חדרי בריחה"): כרטיס גדול לכל חדר עם צילום מתוך החדר עצמו, קושי, שיא,
// כוכבים, ו"להמשיך" כשנמצאים באמצע. הכרטיסים עומדים בשורה, מהקל אל הקשה (rooms.js ממיין לפי diff). נפתח מ-ui.escapeHall({ title?, pick?, modes? }) — מהטלפון, מההפסקה, ממסך הפתיחה וממקום בעולם. החדרים: rooms.js.
import './hall.css';
import { h, num } from '../ui/dom.js';
import { createNav } from '../ui/nav.js';
import { ESCAPE_ROOMS, shutWhy, savedMem, roomsApi } from './rooms.js';

const WASD = { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' };
const DIFF = ['', 'קל', 'בינוני', 'מאתגר'];
const PIC = 900; // הציור והצילום ריבועיים: הכרטיס גבוה וצר במסך גדול, וכמעט ריבועי ב-1280×720
const clock = (s) => { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const shots = new Map(); // הצילום של כל חדר נשמר עד סגירת הדף
const star = (on) => h('i', { class: 'eh-star' + (on ? ' on' : ''), html: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L10 14.8l-5.2 2.8 1-5.8L1.5 7.7l5.9-.8z"/></svg>' });

/** U — של ה-ui · open(o): o.title — נפתח ממסך הפתיחה: o.resume() מחזיר למשחק השמור, ומשם נכנסים */
export function createEscapeHall(U, ctx) {
  const root = h('div', { class: 'eschall' }), nav = createNav(); let win = null, O = {}, pickMode = null, busy = false, gen = 0;
  const toast = (t) => U.toast(t, { kind: 'warn', icon: 'lock', ms: 4200 });

  function open(o = {}) {
    if (win) return true; O = o; pickMode = null; busy = false; gen++; const M0 = o.modes && ESCAPE_ROOMS.find((r) => r.id === o.pick && r.modes); if (M0) pickMode = M0.id; render(M0 ? 'mode_' + M0.modes[0].id : o.pick ? 'go_' + o.pick : null);
    win = U.screen({ el: root, key, onClose: () => { win = null; nav.setScope(null); gen++; if (O.onClose) O.onClose(); } });
    if (!win) return false; photos(); return true;
  }
  const close = () => { if (win) win.close(); };

  async function go(room, how) {
    if (busy) return; const why = O.title ? '' : shutWhy(ctx, room); if (why) { toast(why); return; }
    if (how.fresh && room.modes && !how.mode) { pickMode = room.id; render('mode_' + room.modes[0].id); return; }
    busy = true; const T = O; close();
    try {
      if (T.title) { // קודם המשחק השמור, ורק כשהעולם מוכן — החדר
        if (T.resume) T.resume(); const t0 = performance.now(); await new Promise((r) => setTimeout(r, 600));
        while (performance.now() - t0 < 60000 && !(U.playing() && roomsApi(ctx))) await new Promise((r) => setTimeout(r, 250));
        await new Promise((r) => setTimeout(r, 900));
      }
      const r = await room.start(ctx, how); if (r !== true) toast(typeof r === 'string' && r ? r : 'אי אפשר להיכנס עכשיו');
    } catch (e) { ctx.warn('חדרי בריחה: ' + (e && e.message)); toast('הכניסה לא הצליחה. אפשר לנסות שוב.'); } finally { busy = false; }
  }

  const btn = (id, text, sub, on, cls = '') => h('button', { type: 'button', class: 'eh-btn tc-interactive ' + cls, data: { nav: '1', id }, on: { click: on } }, h('b', { text }), sub ? h('small', { text: sub }) : null);
  function card(room, i) {
    const S = room.state(ctx, O.title ? savedMem(ctx, room.photo ? room.photo.place : room.id) || {} : null), why = O.title ? (O.saved === false ? 'נפתח אחרי שמתחילים משחק. מתחילים משחק חדש, והחדרים מחכים בטלפון.' : '') : shutWhy(ctx, room), acts = [];
    if (pickMode === room.id) { for (const m of room.modes) acts.push(btn('mode_' + m.id, m.name, m.text, () => go(room, { fresh: true, mode: m.id }), 'mode')); acts.push(btn('back', 'חזרה', '', () => { pickMode = null; render('new_' + room.id); }, 'thin')); } else if (S.run) { acts.push(btn('go_' + room.id, 'להמשיך', S.run.label, () => go(room, {}), 'main running')); acts.push(btn('new_' + room.id, 'מההתחלה', '', () => go(room, { fresh: true }), 'thin')); } else acts.push(btn('go_' + room.id, S.wins ? 'לשחק שוב' : 'להיכנס', '', () => go(room, { fresh: true }), 'main'));
    const cv = h('canvas', { width: PIC, height: PIC, class: 'eh-pic' }), g = cv.getContext('2d'), old = shots.get(room.id); if (old) g.drawImage(old, 0, 0); else if (room.poster) room.poster(g, PIC, PIC); cv.dataset.room = room.id; if (old) cv.dataset.real = '1';
    const picking = pickMode === room.id;
    return h('section', { class: 'eh-card d' + (room.diff || 1) + (why ? ' shut' : '') + (picking ? ' picking' : ''), vars: { '--c': room.color[0], '--a': room.color[1] }, data: { card: room.id, i } },
      h('div', { class: 'eh-top' }, cv, h('span', { class: 'eh-diff' }, ...[1, 2, 3].map((k) => h('i', { class: k <= room.diff ? 'on' : '' })), DIFF[room.diff] || ''), S.wins ? h('span', { class: 'eh-done', text: 'הושלם' + (S.wins > 1 ? ' ×' + S.wins : '') }) : null,
        h('div', { class: 'eh-name' }, h('small', { text: room.kick || '' }), h('h3', { text: room.name }))),
      h('div', { class: 'eh-body' }, ...(picking ? [h('p', { class: 'eh-text', text: 'באיזו רמה?' })] : [h('p', { class: 'eh-text', text: room.text }), h('p', { class: 'eh-chips', text: (room.stats || []).join(' · ') }),
        h('div', { class: 'eh-facts' }, h('span', { class: 'eh-stars' }, ...[1, 2, 3].map((k) => star(S.best && S.best.stars >= k))), S.best ? h('span', null, 'הזמן הטוב ביותר ', num(clock(S.best.t))) : h('span', { text: 'עוד לא הושלם' })),
        S.run ? h('div', { class: 'eh-bar' }, h('i', { style: { width: Math.max(3, Math.round(S.run.k * 100)) + '%' } })) : null, why ? h('p', { class: 'eh-why', text: why }) : null]),
        h('div', { class: 'eh-acts' }, ...acts)));
  }
  function render(focus) {
    const L = ESCAPE_ROOMS, cur = focus || (nav.current() && nav.current().dataset.id);
    root.replaceChildren(h('header', null, h('div', { class: 'tt' }, h('h2', { text: 'חדרי בריחה' }), h('p', { text: 'משחקי צד. אפשר לעצור בכל רגע, וממשיכים בדיוק מאותו מקום.' })), h('button', { type: 'button', class: 'eh-x tc-interactive', on: { click: close } }, h('span', { class: 'keycap', text: 'E' }), 'לצאת')),
      h('div', { class: 'eh-grid n' + Math.min(4, L.length) }, ...L.map(card)),
      h('footer', null, h('span', null, h('span', { class: 'keycap', text: '◀▶▲▼' }), ' לבחור'), h('span', null, h('span', { class: 'keycap', text: 'F' }), ' להיכנס'), h('span', null, h('span', { class: 'keycap', text: 'E' }), ' לצאת')));
    const el = (cur && root.querySelector(`[data-id="${cur}"]`)) || root.querySelector('.eh-card:not(.shut) .running') || root.querySelector('[data-id^="go_"]'); // בלי בחירה: קודם חדר שנמצאים באמצע שלו nav.setScope(root, el || true);
  }
  function key(code, e) {
    if (e && (e.ctrlKey || e.metaKey)) return false;
    if (code === 'KeyE' || code === 'Escape' || code === 'Backspace') { if (e.repeat) return true; if (pickMode) { const id = pickMode; pickMode = null; render('new_' + id); } else close(); return true; }
    if (code === 'KeyF' || code === 'Enter' || code === 'Space' || code === 'NumpadEnter') { if (!e.repeat) nav.key('Enter'); return true; }
    nav.key(WASD[code] || code); return !/^F\d+$/.test(code);
  }
  /** הצילום האמיתי: המבנה נבנה ברקע, מצולם פעם אחת, והציור מתחלף בו */
  async function photos() {
    const me = gen, RM = roomsApi(ctx); if (!RM || !RM.picture) return;
    for (const room of ESCAPE_ROOMS) {
      if (!room.photo || shots.has(room.id)) continue; if (me !== gen) return;
      const c = document.createElement('canvas'); c.width = c.height = PIC;
      const ok = await RM.picture(room.photo.place, room.photo, c, () => me === gen).catch((e) => { ctx.warn('חדרי בריחה — הצילום: ' + (e && e.message)); return false; }); if (!ok) continue;
      shots.set(room.id, c); const cv = root.querySelector(`canvas[data-room="${room.id}"]`); if (cv) { cv.getContext('2d').drawImage(c, 0, 0); cv.dataset.real = '1'; }
    }
  }
  return { open, close, get isOpen() { return !!win; }, state: () => ({ open: !!win, rooms: ESCAPE_ROOMS.map((r) => r.id), real: [...shots.keys()], mode: pickMode, focus: nav.current() ? nav.current().dataset.id : null }) };
}
