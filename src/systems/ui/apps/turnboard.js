// "על הרחבה" — לשונית באפליקציית הטיסות: מה כל מטוס שבעמדה מקבל עכשיו. האירוע 'airport:turns' (traffic/airport/turns.js), כל 2 שנ'.
const C = { wait: 'rgba(255,255,255,0.28)', way: '#4fa9ff', work: '#f5b700', done: '#57d27a' }, TXT = { wait: 'מחכה', way: 'בדרך', work: 'עכשיו', done: 'גמור' };
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
export function createTurnBoard(K) {
  const { h, sec, empty } = K; let rows = null;
  const dot = (c) => h('span', { style: { width: '9px', height: '9px', borderRadius: '50%', background: c, flex: 'none' } });
  const card = (r) => {
    const n = r.services.filter((q) => q.state === 'done').length, all = r.services.length;
    const state = r.leaving ? 'יוצא לדרך' : r.ready ? 'מוכן ליציאה' : `מוכן בעוד ${mmss(r.left)}`;
    return h('div', { data: { id: 'turn_' + r.stand }, style: { padding: '10px 12px', borderRadius: '12px', background: 'rgba(255,255,255,0.07)', marginBottom: '8px' } },
      h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'baseline' } },
        h('b', { style: { fontSize: '17px' }, text: r.name }),
        h('span', { style: { fontWeight: '700', color: r.ready ? C.done : r.late > 60 ? '#ff8a5c' : '#fff' }, text: state })),
      h('div', { style: { fontSize: '14px', opacity: '0.75', margin: '2px 0 7px' }, text: [r.flight, r.city, r.visit === 'in' ? 'ממשיך לחניון' : null, `${n} מתוך ${all} שירותים`].filter(Boolean).join(' · ') }),
      h('div', { style: { height: '5px', borderRadius: '3px', background: 'rgba(255,255,255,0.14)', overflow: 'hidden', marginBottom: '8px' } }, h('div', { style: { height: '100%', width: Math.round((n / Math.max(1, all)) * 100) + '%', background: C.done } })),
      h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '5px' } }, ...r.services.map((q) => h('span', { title: TXT[q.state], style: { display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '3px 8px', borderRadius: '999px', fontSize: 'max(13px, var(--tc-min))', background: q.state === 'work' ? 'rgba(245,183,0,0.22)' : 'rgba(255,255,255,0.06)', opacity: q.state === 'wait' ? '0.6' : '1' } }, dot(C[q.state]), h('span', { text: q.he })))));
  };
  return {
    event(e) { rows = e && e.rows ? e.rows : rows; },
    view() {
      if (!rows) return [empty('plane', 'הלוח מתעדכן מהשדה…')];
      if (!rows.length) return [empty('plane', 'אין עכשיו מטוסים בעמדות')];
      return [sec('מה כל מטוס מקבל עכשיו'),
        h('div', { style: { display: 'flex', gap: '12px', fontSize: '14px', opacity: '0.85', margin: '0 2px 8px' } }, ...['wait', 'way', 'work', 'done'].map((k) => h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '5px' } }, dot(C[k]), h('span', { text: TXT[k] })))),
        ...rows.map(card)];
    },
  };
}
