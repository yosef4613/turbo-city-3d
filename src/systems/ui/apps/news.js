// אפליקציה: "חדשות טורבו" — מה שקרה בעיר: תוצאות, שיאים, עסקים, נמל ומזג אוויר. הנתונים: ui/news.js (רק אירועים אמיתיים, עד 30 שורות).
import './apps.css';
import { KINDS } from '../news.js';

const PIC = { story: 'newspage', race: 'flag', fish: 'fish', biz: 'store', port: 'ship', weather: 'wind', police: 'cop', fire: 'blaze', home: 'home8', feast: 'newspage' };
export default function create(K) {
  const { U, h, empty, pic, num } = K, S = { tab: 'all', fresh: 0 };
  const onView = () => { const v = K.view(); return K.isOpen() && v && v.app === 'news'; };
  function view() {
    const W = U.news, all = W ? W.rows() : [], out = [];
    if (!onView.was) S.fresh = W ? W.unread : 0; onView.was = true; if (W) W.read();
    if (!all.length) return [empty('mic', 'עוד לא קרה כלום היום. כל משימה, מירוץ, דג גדול, עסק חדש וסערה — יופיעו כאן.')];
    const kinds = Object.keys(KINDS).filter((k) => all.some((r) => r.k === k)); if (S.tab !== 'all' && !kinds.includes(S.tab)) S.tab = 'all';
    if (kinds.length > 1) out.push(h('div', { class: 'nw-tabs' }, ...[['all', 'הכול'], ...kinds.map((k) => [k, KINDS[k][0]])].map(([k, n]) => h('button', { class: 'nw-tab tc-interactive' + (S.tab === k ? ' on' : ''), data: { nav: '1', id: 'nw_' + k }, on: { click: () => { S.tab = k; K.rerender(); } } }, h('span', { text: n })))));
    const today = U.ctx.clock.day; let day = null;
    for (const r of S.tab === 'all' ? all : all.filter((q) => q.k === S.tab)) {
      if (r.d !== day) { day = r.d; out.push(h('div', { class: 'ph-sec', text: day === today ? 'היום' : day === today - 1 ? 'אתמול' : `לפני ${today - day} ימים` })); }
      out.push(h('div', { class: 'nw-row' + (all.indexOf(r) < S.fresh ? ' new' : ''), data: { nav: '1', id: 'nwr_' + r.d + r.t + r.h } /* בחצים גוללים */ }, pic(PIC[r.k] || 'newspage', { n: 4 }, 'nw-pic'), h('div', { class: 'nw-tx' }, h('div', { class: 'nw-m' }, num(r.t), h('span', { text: KINDS[r.k] ? KINDS[r.k][0] : '' }), all.indexOf(r) < S.fresh ? h('i', { text: 'חדש' }) : null), h('b', { text: r.h }), r.s ? h('p', { text: r.s }) : null)));
    }
    return out;
  }
  return { views: { news: view }, onTick(open) { if (onView.was && (!open || !onView())) { onView.was = false; S.tab = 'all'; } }, onClose() { onView.was = false; S.tab = 'all'; }, onEvent(type) { if (type === 'ui:news' && onView()) { S.fresh++; K.refresh(); } } };
}
