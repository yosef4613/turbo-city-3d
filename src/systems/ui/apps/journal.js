// אפליקציה: "יומן" — 40 הדפים של רב־החובל שמעון (נפתח אחרי "הארכיון", m11). הנתונים — missions.journal() (journal_hint.js).
// למעלה: כמה נמצאו מתוך 40 והפרס; "קנה רמז לדף הבא — ₪150" (missions.journalHint: סימון במפה ובמיני־מפה + GPS).
// הרשימה: הדפים שלא נמצאו — המקום והרמז המילולי (לחיצה — GPS למקום, בלי לגלות את הנקודה); אחר כך הדפים שנמצאו, עם הטקסט.
// ה-DOM נבנה רק בפתיחה ובאירוע (activity:collected / money:changed → refresh).
import './apps.css';

export default function create(K) {
  const { U, tok, h, num, fmtMoney, iconEl, sec, empty, item, btn } = K;
  const onView = () => { const v = K.view(); return K.isOpen() && v && v.app === 'journal'; };
  const fmtD = (d) => (d >= 1000 ? (Math.round(d / 100) / 10).toFixed(1) + ' ק"מ' : d + " מ'");

  function buy() {
    const r = U.api('missions', 'journalHint');
    if (r && r.ok) {
      U.toast((r.paid ? 'רמז נקנה: ' : 'מסומן: ') + 'דף ביומן ליד ' + r.place + ' — במפה וב-GPS', { kind: 'ok', icon: 'book' });
      K.refresh();
    } else U.toast((r && r.reason) || 'הרמז לא זמין כרגע', { kind: 'warn', icon: 'lock' });
  }

  function map() {
    const r = U.api('missions', 'journalMap');
    if (r && r.ok) {
      U.toast((r.paid ? 'כל הדפים מסומנים במפה! ' : '') + 'GPS לדף הקרוב: ליד ' + r.place, { kind: 'ok', icon: 'book' });
      K.refresh();
    } else U.toast((r && r.reason) || 'המפה לא זמינה כרגע', { kind: 'warn', icon: 'lock' });
  }

  function view() {
    const J = U.api('missions', 'journal');
    if (!J || !J.on) return [empty('book', 'היומן של "הנשר" ייפתח בהמשך הסיפור — אחרי המשימה "הארכיון".')];
    const out = [];
    const f = J.total ? J.found / J.total : 0;
    out.push(h('div', { class: 'ph-card mis-active' },
      h('div', { class: 'pill gold', text: 'יומן "הנשר"' }),
      h('div', { class: 'o' }, 'נמצאו ', num(String(J.found)), ' מתוך ', num(String(J.total)), ' דפים'),
      h('div', { class: 'meter', style: { margin: '8px 0' } }, h('i', { style: { width: Math.round(f * 100) + '%' } })),
      h('small', { style: { color: 'var(--tc-mut)' } }, num(fmtMoney(J.perPage)), ' לכל דף', J.all ? [' · ', num(fmtMoney(J.all)), ' ו"הנשר" על כל ה-', num(String(J.total))] : null),
      h('div', { style: { marginTop: '6px', fontSize: 'max(12px, var(--tc-min))', color: 'var(--tc-mut)' }, text: 'הדפים הם צד — הסיפור ממשיך גם בלעדיהם.' })));
    if (J.found < J.total) {
      const m = btn(J.map ? 'לדף הקרוב — הפעל GPS' : 'המפה של כל הדפים — ' + fmtMoney(J.mapPrice), map, 'primary', J.map ? 'nav' : 'map');
      m.dataset.id = 'j_map';
      out.push(h('div', { class: 'ph-card' }, m,
        h('div', { style: { marginTop: '6px', fontSize: 'max(12px, var(--tc-min))', color: 'var(--tc-mut)' }, text: J.map ? 'כל הדפים שנשארו מסומנים במפה (M), ספר זהוב. אחרי כל דף ה-GPS עובר לבא.' : 'משלמים פעם אחת: כל הדפים שנשארו מסומנים במפה, וה-GPS לוקח אותך מדף לדף.' })));
    }
    if (J.found < J.total && !J.map) {
      const hinted = J.hint ? J.pages.find((p) => p.id === J.hint.id) : null;
      const label = hinted ? 'נווט לדף המסומן · ' + hinted.place : 'קנה רמז לדף הבא — ' + fmtMoney(J.price);
      const b = btn(label, buy, 'ghost', hinted ? 'nav' : 'pin');
      b.dataset.id = 'j_buy';
      out.push(h('div', { class: 'ph-card' }, b,
        h('div', { style: { marginTop: '6px', fontSize: 'max(12px, var(--tc-min))', color: 'var(--tc-mut)' }, text: hinted ? 'הדף מסומן במפה ובמיני־מפה (סמן זהוב).' : 'הדף הקרוב שעוד לא נמצא — מסומן במפה ובמיני־מפה, עם יעד GPS.' })));
    }
    const left = J.pages.filter((p) => !p.found).sort((a, b) => a.dist - b.dist);
    if (left.length) {
      out.push(sec('לא נמצאו (' + left.length + ')'));
      for (const p of left) {
        out.push(item('jp_' + p.id, iconEl(p.hinted ? 'pin' : 'book', 26, p.hinted ? tok['tc-gold'] : tok['tc-mut']), 'דף ' + p.num + ' · ' + p.place, 'רמז: ' + p.hint + ' · ' + fmtD(p.dist),
          h('span', { class: 'pill blue', text: 'נווט' }), () => {
            const poi = U.poi(p.near);
            if (poi) { U.setGps({ x: poi.x, z: poi.z }, { user: true, label: p.place }); U.toast('GPS: ' + p.place + ' — הדף בסביבה (' + p.hint + ')', { kind: 'info', icon: 'nav' }); }
          }));
      }
    }
    const got = J.pages.filter((p) => p.found).sort((a, b) => a.num - b.num);
    if (got.length) {
      out.push(sec('נמצאו (' + got.length + ')'));
      for (const p of got) out.push(h('div', { class: 'ph-card', data: { id: 'jf_' + p.id } }, h('b', { text: 'דף ' + p.num + ' · ' + p.place }), h('div', { style: { fontSize: 'max(13px, var(--tc-min))', lineHeight: 1.5, marginTop: '4px' }, text: p.text || '' })));
    }
    return out;
  }

  return {
    views: { journal: view },
    onEvent(type) {
      if (!onView()) return;
      if (type === 'money:changed' || type === 'activity:collected' || type === 'economy:unlocked') K.refresh();
    },
  };
}
