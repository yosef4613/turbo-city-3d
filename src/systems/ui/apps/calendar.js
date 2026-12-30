// אפליקציה: "לוח שנה" (r8-chagim) — התאריך העברי, מה קורה עכשיו בעיר, החגים הבאים ומעבר אליהם, והבחירה בין קצב המשחק לתאריך של היום.
// הנתונים: shared/calendar.js (הלוח) ו-missions (משימת החג). המעבר לחג — מאחורי מסך שחור; התפאורה נבנית שם (city/feasts).
import './apps.css';
import { calendar as cal } from '../../../shared/calendar.js';
import { seg } from '../controls.js';

// מה רואים בעיר: לפני החג, ובימי החג
const ABOUT = {
  hanuka: 'חנוכיות בחלונות וליד הדלתות, חנוכייה גדולה בכיכר ודוכני סופגניות.', purim: 'דגלונים ובלונים, ילדים בתחפושות ומשלוחי מנות ליד הדלתות.', pesach: 'שטיחים מתאווררים בחלונות, מאפיית מצות בשוק וחלוקת ארגזים בכיכר.',
  omer: 'קרשים ליד הדלתות, וערמות למדורות מול הטיילת.', shavuot: 'שערי פרחים בכיכר, ירק ועציצים בחלונות ובפתחים.', sukkot: 'סוכות במרפסות ובחצרות, סוכה גדולה בכיכר ושוק ארבעת המינים.', shvat: 'שתילים בפארק העיר, דוכני פירות ועצים בכיכר.', rosh: 'תפוחים ודבש בשוק ובכיכר, ושולחנות קטנים ליד הדלתות.',
};
export default function create(K) {
  const { U, h, sec, btn } = K, C = () => U.ctx.clock, S = U.ctx.settings;
  const onView = () => { const v = K.view(); return K.isOpen() && v && v.app === 'calendar'; };
  const inDays = (n) => (n <= 0 ? 'היום' : n === 1 ? 'מחר' : n === 2 ? 'בעוד יומיים' : `בעוד ${n} ימים`);
  let shown = '';
  const mission = (id) => (U.api('missions', 'available') || []).find((m) => m.id === 'ss_feast_' + id);
  function jump(f) {
    const p = U.api('player', 'position') || {};
    if (U.api('missions', 'active')) { U.toast('קודם מסיימים את המשימה', { kind: 'warn', icon: 'missions' }); return; }
    if (U.api('police', 'wanted')) { U.toast('לא באמצע מרדף', { kind: 'warn', icon: 'lock' }); return; }
    if (Math.abs(p.speed || 0) > 1) { U.toast('עצור את הרכב קודם', { kind: 'warn', icon: 'car' }); return; }
    K.close(); U.api('player', 'setControlEnabled', false); U.api('ui', 'fade', true, 400);
    setTimeout(() => {
      C().jumpToFeast(f.id); const F = U.api('city', 'feasts'); if (F) F.refresh();
      U.api('ui', 'fadeText', cal.text(C().day, C().tod, true), `מתכוננים: ${f.name}`);
    }, 450);
    setTimeout(() => { U.api('player', 'setControlEnabled', true); U.api('ui', 'fade', false, 800); setTimeout(() => U.api('ui', 'fadeText', null), 900); }, 2300);
  }
  function view() {
    const c = C(), t = U.time(), D = cal.date(c.day, c.tod), now = cal.feast(c.day, c.tod), list = cal.coming(c.day, c.tod);
    shown = D.abs + (now ? now.key : '') + t.dayName;
    const out = [h('div', { class: 'cal-now', data: { f: now ? now.id : '' } }, h('b', { text: D.text }), h('span', { text: `${t.dayName} · ${D.year}` }))];
    if (now) {
      const m = mission(now.id), done = U.api('missions', 'isDone', 'ss_feast_' + now.id);
      out.push(h('div', { class: 'ph-card cal-feast' }, h('b', { text: now.during ? (now.id === 'hanuka' ? `חנוכה · יום ${now.n}` : now.name) : `${now.name} ${inDays(now.left)}` }), h('p', { text: now.id === 'shvat' && cal.shmita(c.day, c.tod) ? 'שולחנות פירות בפארק ובכיכר, ודוכני פירות בשוק.' : now.id === 'pesach' && now.during ? 'חול המועד: מצות בשוק, חלוקת ארגזים בכיכר ופרחים ליד הדלתות.' : ABOUT[now.id] }),
        m ? h('div', { class: 'gr-acts' }, btn(`למשימה: ${m.title || m.name}`, () => { const at = m.at; if (at) U.setGps({ x: at.x, z: at.z }, { user: true, label: m.title || m.name }); K.close(); }, '', 'nav')) : done ? h('small', { text: 'משימת החג הושלמה. תודה!' }) : null));
    }
    out.push(sec('החגים הבאים'));
    for (const f of list) if (!f.now) out.push(h('div', { class: 'cal-row', data: { nav: '1', id: 'cal_' + f.id } }, h('div', {}, h('b', { text: f.name }), h('small', { text: `${f.text} · ${inDays(f.days)}` })), S.get('calendar') === 'real' ? null : btn('לעבור לשם', () => jump(f), '', 'clock')));
    out.push(sec('איך התאריך מתקדם'));
    const sg = seg([['game', 'עם ימי המשחק'], ['real', 'התאריך של היום']], S.get('calendar') === 'real' ? 'real' : 'game', (v) => { S.set('calendar', v); const F = U.api('city', 'feasts'); if (F && !U.api('player', 'vehicle')) F.refresh(); setTimeout(() => K.refresh(), 0); });
    out.push(h('div', { class: 'ph-card' }, sg.el, h('small', { class: 'cal-note', text: S.get('calendar') === 'real' ? 'מתחילים בתאריך האמיתי של היום, וממשיכים משם.' : 'כל עונה במשחק היא שבוע אחד: כמעט בכל שבוע מגיע חג אחר.' })));
    return out;
  }
  return { views: { calendar: view }, onTick() { if (!onView()) return; const c = C(), f = cal.feast(c.day, c.tod); if (shown !== cal.eve(c.day, c.tod) + (f ? f.key : '') + U.time().dayName) K.refresh(); }, onEvent() {} };
}
