// אפליקציה: מזג האוויר (r8-seasons) — עכשיו, מה צפוי היום ומחר, עוד שלושה ימים, והעונה. הנתונים: render.forecast ו-render.season.
import './apps.css';
import { weatherEl } from '../icons.js';
import { KIND_NAME, daySummary, tempAt } from '../../../shared/forecast.js';
import { SEASON_NAME } from '../../../shared/season.js';
import { dayLabel } from '../../../shared/shabbat.js';

const ABOUT = {
  spring: 'הגבעות ירוקות, השקדיות פורחות, ויש שדות של כלניות.', summer: 'חם ויבש. השדות זהובים, וכמעט אין גשם.',
  autumn: 'העצים מצהיבים, ועלים על המדרכות. לפעמים גשם ראשון.', winter: 'שלג בגבעות, גשם בעיר. נוסעים לאט על כביש רטוב.',
};
export default function create(K) {
  const { U, h, sec, empty } = K;
  const deg = (n) => h('span', { dir: 'ltr', text: n + '°' });
  const onView = () => { const v = K.view(); return K.isOpen() && v && v.app === 'weather'; };
  let shown = '';
  const part = (p) => h('div', { class: 'wt-part' }, h('small', { text: p.name }), weatherEl(p.kind, p.name !== 'בבוקר' && p.name !== 'בצהריים', 34), h('b', {}, deg(p.temp)), h('small', { text: KIND_NAME[p.kind] }));
  function view() {
    const S = U.api('render', 'season'), F = U.api('render', 'forecast', 48) || [], t = U.time();
    if (!S || !F.length) return [empty('sunny', 'התחזית לא זמינה כרגע.')];
    const today = daySummary(F, t.day), next = daySummary(F, t.day + 1), now = F[0];
    shown = now.kind + t.day;
    const out = [h('div', { class: 'wt-now' }, weatherEl(now.kind, t.night, 74), h('div', { class: 'wt-tx' }, h('b', { class: 'wt-deg' }, deg(tempAt(t.day, t.tod, now.kind))), h('div', { text: `${KIND_NAME[now.kind]} · ${t.dayName}` }))),
      h('div', { class: 'ph-card wt-sea', data: { s: S.id } }, h('b', { text: `${S.name} · יום ${S.dayOf} מתוך ${S.days}` }), h('p', { text: ABOUT[S.id] }), h('small', { text: S.left === 1 ? `מחר מתחיל ה${SEASON_NAME[S.next]}` : `ה${SEASON_NAME[S.next]} מתחיל בעוד ${S.left} ימים` }))];
    if (next) out.push(sec('מחר'), h('div', { class: 'ph-card wt-day', data: { nav: '1', id: 'wt_next' } }, h('div', { class: 'wt-h' }, h('b', { text: next.text }), h('span', {}, deg(next.lo), ' עד ', deg(next.hi))), h('div', { class: 'wt-parts' }, ...next.parts.map(part))));
    if (today && today.parts.length) out.push(sec('בהמשך היום'), h('div', { class: 'ph-card wt-day', data: { nav: '1', id: 'wt_today' } }, h('div', { class: 'wt-parts' }, ...today.parts.map(part))));
    out.push(sec('הימים הבאים'));
    for (let d = 2; d <= 4; d++) {
      const q = daySummary(F, t.day + d); if (!q) continue;
      out.push(h('div', { class: 'wt-row', data: { nav: '1', id: 'wt_d' + d } }, h('b', { text: dayLabel(t.day + d, 12) }), weatherEl(q.kind, false, 30), h('span', { class: 'wt-w', text: q.text }), h('span', { class: 'wt-t' }, deg(q.lo), '–', deg(q.hi))));
    }
    return out;
  }
  return { views: { weather: view }, onTick() { if (onView() && shown !== (U.time().weather || '') + U.time().day) K.refresh(); }, onEvent() {} };
}
