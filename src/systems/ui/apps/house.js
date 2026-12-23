// אפליקציה: הבית שלי (house) — בית השחקן ב-8 רמות חוץ ו-8 רמות פנים (r3-home8). מחירים מהמשחק הקודם (027 HOME_UPGRADE_PRICES +
// 074zz5 H8): 4,200 / 9,000 / 17,000 / 28,000 / 35,000 / 55,000 / 80,000. כמו phoneHouse (057) — "רמה N / 8" ושורת "שדרג לרמה N+1 · מחיר",
// ו"הצץ" (074zz6) — המצלמה עוברת לבית ברמה הבאה בלי לקנות, וחוזרים ב-E / F. החוץ והפנים נקנים כל אחד בנפרד.
// הנתונים כולם מ-home (levels, levelsList, canBuy, buyLevel, peek). ה-DOM נבנה מחדש רק באירועים.
import './apps.css';

export default function create(K) {
  const { U, tok, h, num, fmtMoney, iconEl, sec, item, btn } = K;
  const onView = () => { const v = K.view(); return K.isOpen() && v && v.app === 'house'; };
  const H = (fn, ...a) => U.api('home', fn, ...a);
  const money = (n) => num(fmtMoney(n), 'gr-money');

  function buy(kind) {
    const c = H('canBuy', kind) || {};
    if (!c.ok) { U.toast(c.reason || 'אי אפשר לקנות עכשיו', { kind: 'warn', icon: 'lock' }); return; }
    if (H('buyLevel', kind)) { U.toast(kind === 'ext' ? 'הבית שלך גדל לרמה ' + c.next + '!' : 'עיצוב הפנים שודרג לרמה ' + c.next + '!', { kind: 'ok', icon: 'home' }); K.refresh(); }
    else U.toast('הקנייה לא הצליחה', { kind: 'warn' });
  }
  function peek(kind) {
    K.close();
    if (!H('peek', kind)) U.toast('ההצצה לא זמינה כרגע', { kind: 'warn' });
  }
  function navHome() {
    const p = U.poi && U.poi('player_home');
    if (!p) return;
    U.setGps({ x: p.x, z: p.z }, { user: true, label: 'הבית שלי' });
    U.toast('GPS: הבית שלי', { kind: 'info', icon: 'nav' });
    K.close();
  }

  const spots = (n) => (n > 1 ? [num(String(n)), ' חניות'] : n === 1 ? 'חניה אחת' : 'אין');
  function nextCard(kind, cur, list) {
    const c = H('canBuy', kind) || {};
    if (cur >= 8) return h('div', { class: 'ph-card', text: kind === 'ext' ? 'הבית ברמה הגבוהה ביותר — ארמון עם מנחת.' : 'עיצוב הפנים ברמה הגבוהה ביותר.' });
    const L = list[cur]; // הרמה הבאה (cur הוא 1..8, המערך מ-0)
    const title = kind === 'ext' ? L.name : 'עיצוב: ' + (L.inside || '').split(' — ')[0];
    const sub = kind === 'ext' ? L.he : L.inside;
    const ready = true;
    return h('div', { class: 'ph-card' },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } }, iconEl(kind === 'ext' ? 'home' : 'sliders', 30, tok['tc-gold']),
        h('div', { style: { flex: 1 } }, h('b', { style: { fontSize: '15px' }, text: 'רמה ' + (cur + 1) + ' — ' + title }), h('div', { style: { fontSize: '12px', color: 'var(--tc-mut)' }, text: sub }))),
      kind === 'ext' ? h('div', { style: { fontSize: '12px', margin: '6px 0', color: 'var(--tc-mut)' } }, 'מוסך: ', spots(L.garage), ' · ', L.insideHe || '') : null,
      h('div', { style: { display: 'flex', gap: '8px', marginTop: '8px', flexWrap: 'wrap' } },
        ready ? btn('הצץ', () => peek(kind), '', 'eye') : null,
        ready ? btn(c.ok ? 'שדרג לרמה ' + (cur + 1) + ' · ' + fmtMoney(c.price) : (c.reason || 'נעול'), () => buy(kind), c.ok ? 'primary' : 'dis', c.ok ? 'coin' : 'lock')
          : h('div', { style: { fontSize: '12px', color: 'var(--tc-mut)' }, text: 'עיצוב הפנים — בקרוב (' + fmtMoney(c.price || 0) + ')' })));
  }

  function view() {
    const lv = H('levels');
    const list = H('levelsList') || [];
    if (!lv || !list.length) return [h('div', { class: 'ph-card', text: 'הבית לא זמין כרגע.' })];
    const curE = list[lv.ext - 1], curI = list[lv.int - 1];
    const out = [];
    out.push(h('div', { class: 'ph-card' },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px' } }, iconEl('home', 38, tok['tc-gold']),
        h('div', { style: { flex: 1 } }, h('b', { style: { fontSize: '17px' }, text: 'הבית שלי' }),
          h('div', { style: { fontSize: '12px', color: 'var(--tc-mut)' } }, 'חוץ: רמה ', num(lv.ext + ' / 8'), ' · ', curE.name),
          h('div', { style: { fontSize: '12px', color: 'var(--tc-mut)' } }, 'פנים: רמה ', num(lv.int + ' / 8'), ' · ', (curI.inside || '').split(' — ')[0]),
          h('div', { style: { fontSize: '12px', color: 'var(--tc-mut)' } }, 'מוסך: ', spots(curE.garage)))),
      h('div', { style: { display: 'flex', gap: '8px', marginTop: '10px' } }, btn('נווט הביתה', navHome, '', 'nav'), h('div', { style: { flex: 1 } }), money(U.api('economy', 'money') || 0))));
    out.push(sec('הבית מבחוץ — הרמה הבאה'));
    out.push(nextCard('ext', lv.ext, list));
    out.push(sec('עיצוב הפנים — הרמה הבאה'));
    out.push(nextCard('int', lv.int, list));
    out.push(sec('כל הרמות'));
    for (const L of list) {
      const have = L.n <= lv.ext;
      out.push(item('hl_' + L.n, iconEl(have ? 'check' : 'home', 22, have ? tok['tc-ok'] : tok['tc-mut']), 'רמה ' + L.n + ' — ' + L.name, L.he,
        h('span', { class: 'pill ' + (have ? 'ok' : 'blue'), text: L.price ? fmtMoney(L.price) : 'חינם' }), () => {}));
    }
    return out;
  }

  return {
    views: { house: view },
    onEvent(type) {
      if (!onView()) return;
      if (type === 'money:changed' || type.startsWith('home:')) K.refresh();
    },
  };
}
