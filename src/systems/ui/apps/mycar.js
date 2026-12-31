// אפליקציה: "הרכב שלי". בראש (r9-mygarage): הרכבים שלי בתמונות גדולות, עם השדרוגים; בוחרים — והרכב מגיע אליי תוך שנייה־שתיים (economy/summon.js).
// הכוכב — הרכב של מקש T. מתחת (r5-careers): הדלק והטווח, מצב הרכב, שירות הגרירה (economy/towservice.js), מיכל נייד ותחנת הדלק הקרובה.
// ה-DOM נבנה רק באירוע, ופעם בשנייה כשהמסך פתוח (הדלק יורד בנסיעה). התמונות נשארות אותו קנבס.
import './apps.css';
import { carShot } from './car_shot.js';
import { callCar, takeCar } from './take_car.js';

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

  // ---------- הרכבים שלי ----------
  const shots = new Map(); // הרכב → הקנבס שכבר צולם (עד שהצבע או החלקים משתנים)
  function shot(v) {
    const k = JSON.stringify([v.type, v.color, v.custom]), was = shots.get(v.id); if (was && was.k === k) return was.c;
    const c = carShot(U, v, 'mc'); shots.set(v.id, { k, c }); return c;
  }
  const nearShot = (vid, v) => { const st = U.api('vehicles', 'saveState', vid) || {}; return shot({ id: '_near', type: v.type, color: st.color, custom: st.custom || null }); };
  function star(id) { const on = eco('starredCar') === id; eco('starCar', on ? null : id); U.toast(on ? 'T מביא את הרכב האחרון שנהגת בו' : 'T מביא תמיד את הרכב הזה', { kind: 'ok', icon: 'star' }); K.rerender('mc_star_' + id); }
  function mine() {
    const list = (eco('ownedVehicles') || []).filter((v) => !v.boat), t = eco('favoriteCar'), st = eco('starredCar'), driving = U.api('player', 'vehicle');
    if (!list.length) return [K.empty('car', 'עוד אין לך רכב משלך. קונים בסוכנות הרכב.')];
    list.sort((a, b) => (b.id === t) - (a.id === t));
    const why = eco('callReason', (list.find((v) => !(v.vid && v.vid === driving)) || list[0]).id), blocked = why && !/^אתה כבר|^הרכב/.test(why) ? why : null;
    const card = (v) => {
      const me = v.vid && v.vid === driving, T = eco('takeInfo', v.id) || {}, fee = T.fee > 0 ? T.fee : 0, q = v.vid ? U.api('vehicles', 'get', v.vid) : null, bad = q && q.damage > 0.3 && !T.broken;
      const go = () => { if (me) { U.toast('אתה כבר נוהג ברכב הזה', { kind: 'info', icon: 'car' }); return; } if (T.broken && !T.garage) { takeCar(U, v.id, { done: () => K.close() }); return; } callCar(U, v.id, { done: () => K.close() }); };
      return h('div', { class: 'mc-card' + (me ? ' me' : '') + (v.id === t ? ' key' : '') },
        h('button', { class: 'mc-pick tc-interactive', data: { nav: '1', id: 'mc_' + v.id, ...(v.id === t ? { first: '1' } : {}) }, on: { click: go } }, shot(v),
          h('b', { text: v.name }), eco('carValue', v.id) > 0 ? h('small', { class: 'mc-val' }, 'שווה ', money(eco('carValue', v.id))) : null,
          h('span', { class: 'mc-go' }, me ? 'אתה נוהג בו עכשיו' : fee ? ['לתקן ולהביא · ', money(fee)] : 'להביא אותו אליי')),
        v.id === t ? h('span', { class: 'mc-key' }, h('span', { class: 'keycap', text: 'T' })) : null, bad ? h('span', { class: 'mc-bad', text: 'פגוע' }) : null,
        h('button', { class: 'mc-star tc-interactive' + (st === v.id ? ' on' : ''), title: 'הרכב של מקש T', 'aria-label': 'הרכב של מקש T', data: { nav: '1', id: 'mc_star_' + v.id }, on: { click: () => star(v.id) } }, iconEl('star', 20, st === v.id ? '#1b1503' : tok['tc-ink'], 'ico', 2)));
    };
    return [h('div', { class: 'mc-head' }, blocked ? [iconEl('lock', 18, tok['tc-warn'], 'ico', 2.2), h('span', { text: blocked })] : [h('span', { text: 'בוחרים רכב, והוא מגיע אליך תוך שנייה.' }), h('span', { class: 'mc-t' }, h('span', { class: 'keycap', text: 'T' }), ' מביא את הרכב המסומן בלי לפתוח את הטלפון')]),
      h('div', { class: 'mc-grid' + (list.length === 1 ? ' one' : '') }, ...list.map(card))];
  }

  function view() { return [...mine(), sec('הרכב שלידך'), ...now()]; }
  function now() {
    const vid = U.api('player', 'vehicle') || U.api('player', 'lastVehicle');
    const v = vid ? U.api('vehicles', 'get', vid) : null, sp = v ? U.api('vehicles', 'spec', v.type) || {} : {};
    const f = vid ? eco('fuel', vid) : null, out = [];
    if (!v) out.push(K.empty('car', 'אין רכב לידך. בוחרים רכב למעלה, והוא מגיע.'));
    else {
      const ok = Math.round((1 - Math.min(1, v.damage || 0)) * 100);
      out.push(h('div', { class: 'ph-card' },
        h('div', { class: 'mc-near' }, nearShot(vid, v), h('div', {}, h('b', { text: sp.name || 'הרכב' }), mut('מצב ', num(ok + '%')), f ? mut(f.kind === 'electric' ? 'סוללה ' : 'דלק ', num(Math.round(f.pct) + '%')) : null))));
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
    onEvent(type) { if (onView() && (type === 'money:changed' || type.startsWith('fuel:') || /^garage:(painted|tuned|vehicle)$/.test(type))) K.refresh(); },
  };
}
