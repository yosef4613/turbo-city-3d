// האפליקציה בטלפון. K — ערכת הכלים של הטלפון (h בונה אלמנט, sec כותרת, empty הודעה ריקה, refresh מצייר מחדש).
export default function create(K) {
  const { U, h, sec, empty } = K;
  const open = () => { const v = K.view(); return K.isOpen() && v && v.app === 'extra'; };
  function view() {
    const list = U.api('extra', 'items') || [];
    if (!list.length) return [empty('flag', 'עוד אין כאן כלום')];
    return [sec(U.api('extra', 'title') || 'החלק שלי'),
      ...list.map((q) => h('div', { class: 'ph-card' }, h('b', { text: q.title }), h('p', { style: { margin: '4px 0 0' }, text: q.text }), q.at ? h('small', { style: { opacity: '0.6' }, text: `יום ${q.day} · ${q.at}` }) : null))];
  }
  return { views: { extra: view }, onEvent(type) { if (type === 'extra:added' && open()) K.refresh(); } };
}
