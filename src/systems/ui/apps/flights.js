// אפליקציה: לוח הטיסות (flights) — הטיסות שבאמת קורות בשדה התעופה, בזמן אמת.
// הנתונים: האירוע 'airport:flights' מ-traffic (src/systems/traffic/airport/flights.js) — { now, arr: [...], dep: [...] },
// כל שורה: { time, late, lateTime (עיכוב), flight, name (החברה), city, gate, he (סטטוס), c (צבע), cargo, ga }. נשלח כל 2 שניות סימולציה.
// לשוניות: המראות / נחיתות / על הרחבה (turnboard.js) / המזוודה שלי (mybag.js). שעה · טיסה · חברה · יעד/מוצא · שער · סטטוס (כמו הלוח בטרמינל).
import './apps.css';
import { createMyBag } from './mybag.js';
import { createTurnBoard } from './turnboard.js';

export default function create(K) {
  const { h, sec, empty, iconEl, tok } = K;
  const S = { data: null, tab: 'dep', cargo: false }, bag = createMyBag(K), turns = createTurnBoard(K);
  const onView = () => { const v = K.view(); return K.isOpen() && v && v.app === 'flights'; };

  function row(r, kind) {
    return h('div', { class: 'fl-row', style: { display: 'grid', gridTemplateColumns: '3.1em 4.6em 1fr 2.4em 6.4em', gap: '6px', alignItems: 'center', padding: '7px 4px', borderBottom: '1px solid rgba(255,255,255,0.07)', fontSize: 'max(13px, var(--tc-min))' } },
      h('span', { dir: 'ltr', style: { fontVariantNumeric: 'tabular-nums', fontWeight: '700', lineHeight: '1.15' } },
        h('span', { style: r.late ? { opacity: '0.6' } : {}, text: r.time }), r.late ? h('span', { style: { display: 'block', color: '#ff7a5c' }, text: r.lateTime }) : null),
      h('span', { dir: 'ltr', style: { fontWeight: '600', color: tok['tc-gold'] || '#f5b700' }, text: r.flight }),
      h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
        h('b', { text: r.city }), h('span', { style: { opacity: '0.65', fontSize: '14px', marginInlineStart: '5px' }, text: r.name + (r.cargo && !r.ga ? ' · מטען' : '') })),
      h('span', { style: { textAlign: 'center', fontWeight: '700' }, text: r.gate || '—' }),
      h('span', { style: { color: r.c, fontWeight: '700', textAlign: 'end' }, text: r.he }),
    );
    void kind;
  }
  function view() {
    const out = [];
    const tabs = h('div', { style: { display: 'flex', gap: '6px', margin: '4px 0 8px' } },
      ...[['dep', 'המראות', 'plane'], ['arr', 'נחיתות', 'plane'], ['turn', 'על הרחבה', 'plane'], ['bag', 'המזוודה שלי', 'briefcase']].map(([k, label]) => h('button', {
        class: 'btn small tc-interactive' + (S.tab === k ? ' primary' : ''), style: { flex: '1', justifyContent: 'center' }, data: { nav: '1', id: 'fl_' + k }, text: label,
        on: { click: () => { S.tab = k; K.refresh(); } }, // לא onclick: h() שם פונקציה בתכונת HTML והיא לא רצה — הלשונית "נחיתות" לא נפתחה
      })));
    out.push(tabs); if (S.tab === 'bag') return out.concat(bag.view()); if (S.tab === 'turn') return out.concat(turns.view());
    const D = S.data;
    if (!D) { out.push(empty('plane', 'הלוח מתעדכן מהשדה… (טיסות מופיעות כשהשדה פעיל)')); return out; }
    const list = (D[S.tab] || []).filter((r) => S.cargo || !r.cargo);
    out.push(sec((S.tab === 'dep' ? 'המראות' : 'נחיתות') + ' · שדה התעופה טורבו סיטי'));
    out.push(h('div', { style: { display: 'grid', gridTemplateColumns: '3.1em 4.6em 1fr 2.4em 6.4em', gap: '6px', padding: '2px 4px 6px', fontSize: '14px', opacity: '0.6' } },
      h('span', { text: 'שעה' }), h('span', { text: 'טיסה' }), h('span', { text: S.tab === 'dep' ? 'יעד' : 'מוצא' }), h('span', { text: 'שער' }), h('span', { style: { textAlign: 'end' }, text: 'מצב' })));
    if (!list.length) out.push(empty('plane', S.tab === 'dep' ? 'אין המראות כרגע' : 'אין נחיתות כרגע'));
    for (const r of list.slice(0, 14)) out.push(row(r, S.tab));
    out.push(h('button', { class: 'btn small tc-interactive', style: { width: '100%', marginTop: '10px' }, data: { nav: '1', id: 'fl_cargo' }, on: { click: () => { S.cargo = !S.cargo; K.refresh(); } } },
      iconEl(S.cargo ? 'check' : 'plane', 18, tok[S.cargo ? 'tc-ok' : 'tc-mut']), h('span', { text: S.cargo ? 'מטען וטיסות פרטיות מוצגות' : 'להציג גם מטען וטיסות פרטיות' })));
    return out;
  }
  let last = 0;
  return {
    views: { flights: view },
    onEvent(type, e) {
      if (type === 'airport:bagtag') { if (bag.event(e) && onView() && S.tab === 'bag') K.refresh(); return; }
      if (type === 'airport:turns') { turns.event(e); const t = Date.now(); if (S.tab === 'turn' && onView() && t - last > 900) { last = t; K.refresh(); } return; }
      if (type !== 'airport:flights' || !e) return;
      S.data = e;
      // מרעננים את המסך רק כשהוא פתוח, ולכל היותר פעם בשנייה
      const t = Date.now();
      if (onView() && S.tab !== 'bag' && S.tab !== 'turn' && t - last > 900) { last = t; K.refresh(); }
    },
  };
}
