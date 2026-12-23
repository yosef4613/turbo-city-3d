// אפליקציה: "הרכב שלי" (r5-careers) — הדלק והטווח, מצב הרכב, שירות הגרירה בטלפון (economy/towservice.js), מיכל נייד,
// תחנת הדלק הקרובה, ומרכז הרישוי. ה-DOM נבנה רק באירוע, ופעם בשנייה כשהמסך פתוח (הדלק יורד בנסיעה).
import './apps.css';

export default function create(K) {
  const { U, tok, h, num, fmtMoney, iconEl, sec, btn } = K;
  const eco = (fn, ...a) => U.api('economy', fn, ...a);
  const onView = () => { const v = K.view(); return K.isOpen() && v && v.app === 'mycar'; };
  const money = (n) => num(fmtMoney(n), 'gr-money');
  const row = (...c) => h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } }, ...c);
  const mut = (...c) => h('div', { style: { fontSize: '12px', color: 'var(--tc-mut)', margin: '3px 0' } }, ...c);
  const bar = (k, tone) => h('div', { class: 'meter ' + tone, style: { margin: '8px 0' } }, h('i', { style: { width: Math.round(k * 100) + '%' } }));
  const acts = (...b) => h('div', { style: { display: 'flex', gap: '8px', marginTop: '8px', flexWrap: 'wrap' } }, ...b);
  let n = 0;

  function toStation() {
    if (!eco('gpsToGas')) { U.toast('לא נמצאה תחנה', { kind: 'warn' }); return; }
    const s = eco('gasStation');
    U.toast('GPS: ' + (s ? s.name : 'תחנת הדלק'), { kind: 'info', icon: 'nav' });
    K.close();
  }
  function tow() {
    const why = eco('towReason');
    if (why) { U.toast(why, { kind: 'warn', icon: 'crane' }); return; }
    K.close();
    eco('orderTow');
  }
  function buyCan() { if (eco('buyFuelCan')) U.toast('מיכל נייד בתא המטען', { kind: 'ok', icon: 'fuel' }); else U.toast((eco('fuelCans') || 0) >= 3 ? 'יש כבר שלושה מיכלים' : 'אין מספיק כסף', { kind: 'warn' }); K.refresh(); }

  function view() {
    const vid = U.api('player', 'vehicle') || U.api('player', 'lastVehicle');
    const v = vid ? U.api('vehicles', 'get', vid) : null, sp = v ? U.api('vehicles', 'spec', v.type) || {} : {};
    const f = vid ? eco('fuel', vid) : null, out = [];
    if (!v) out.push(K.empty('car', 'אין רכב לידך. רכב שלך מחכה במוסך.'));
    else {
      const ok = Math.round((1 - Math.min(1, v.damage || 0)) * 100);
      out.push(h('div', { class: 'ph-card' },
        row(iconEl('car', 34, tok['tc-gold']), h('div', { style: { flex: 1 } }, h('b', { style: { fontSize: '17px' }, text: sp.name || 'הרכב' }), mut('מצב ', num(ok + '%'))))));
      if (f) {
        const s = eco('gasStation'), cans = eco('fuelCans') || 0;
        out.push(h('div', { class: 'ph-card' },
          row(iconEl('fuel', 26, f.low ? tok['tc-red'] : tok['tc-gold']), h('b', { style: { flex: 1 }, text: f.kind === 'electric' ? 'סוללה' : 'דלק' }), h('b', {}, num(Math.round(f.pct) + '%'))),
          bar(f.pct / 100, f.low ? 'red' : 'ok'),
          mut('מספיק לעוד ', num(String(f.range)), ' ק"מ בערך'),
          s ? mut(s.name + ' · ', num((s.dist / 1000).toFixed(1)), ' ק"מ') : null,
          acts(btn('נווט לתחנה', toStation, 'primary', 'nav'),
            cans > 0 && f.pct < 99 ? btn('לשפוך מיכל · ‎+15%', () => { if (eco('useFuelCan')) K.close(); }, '', 'fuel') : null,
            cans < 3 ? btn('מיכל נייד · ' + fmtMoney(120), buyCan, '', 'plus') : null),
          cans ? mut('בתא המטען: ', num(String(cans)), cans === 1 ? ' מיכל' : ' מיכלים') : null));
      } else out.push(h('div', { class: 'ph-card' }, mut(sp.kind === 'boat' ? 'סירה — בלי מד דלק.' : 'הרכב הזה נוסע בלי דלק.')));
    }
    const q = eco('towQuote'), why = eco('towReason');
    out.push(sec('שירות הגרירה של טורבו'));
    out.push(h('div', { class: 'ph-card' },
      row(iconEl('crane', 30, tok['tc-warn']), h('div', { style: { flex: 1 } }, h('b', { text: 'גרירה למוסך' }), mut('הגרר אוסף את הרכב ואותך. במוסך משלימים דלק לרבע מיכל.'))),
      q ? mut(num((q.meters / 1000).toFixed(1)), ' ק"מ · ', num(String(q.minutes)), ' דקות · ', money(q.fee), q.fee < q.full ? ' (זאב משלים את השאר)' : '') : null,
      acts(btn(why || 'הזמן גרר', tow, why ? 'dis' : 'primary', why ? 'lock' : 'crane'))));
    return out;
  }
  return {
    views: { mycar: view },
    onTick() { if (onView() && ++n % 60 === 0) K.refresh(); },
    onEvent(type) { if (onView() && (type === 'money:changed' || type.startsWith('fuel:'))) K.refresh(); },
  };
}
