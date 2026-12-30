// אפליקציה: רישיונות (licenses) — כל הרישיונות של יוסף ככרטיסים, כמו רישיון נהיגה (במשחק הקודם: 057 phoneLicenses).
// לכל כרטיס: סוג, חותמת מצב (בבעלותך / אפשר להיבחן / חסר X), מה הוא פותח, האגרה (הניסיון החוזר — חצי מחיר), הציון הטוב ביותר,
// והתרגילים שבמבחן. ליד מרכז הרישוי — לחיצה מתחילה את המבחן; רחוק — מנווטת לשם. סירה, דיג וטיסה — נבחנים במרינה / בשדה.
// הנתונים והמבחן: missions.license · missions.license.center (systems/missions/licenses).
import './licenses.css';

const ICON = { B: 'key', TAXI: 'car', C1: 'briefcase', BUS: 'person', TOW: 'crane', SOS: 'cross', 'BOAT-A': 'boat', 'BOAT-B': 'anchor', 'FISH-A': 'boat', 'FISH-OFF': 'anchor', PPL: 'plane', HELI: 'plane' };
const JOB = { taxi: 'מונית', delivery: 'משלוחים', tow: 'גרר', ambulance: 'אמבולנס' };
const WHERE = { marina: ['נבחנים במרינה', 'sea'], airport_terminal: ['נבחנים בשדה התעופה', 'air'] };

export default function create(K) {
  const { U, tok, h, num, fmtMoney, iconEl, sec, btn, empty } = K;
  const L = () => { try { return U.ctx.api('missions').license || null; } catch { return null; } };
  const onView = () => { const v = K.view(); return K.isOpen() && v && v.app === 'licenses'; };

  function gpsCenter(C) {
    U.setGps({ x: C.at.x, z: C.at.z }, { user: true, label: C.at.name });
    U.toast('ה-GPS מכוון למרכז הרישוי', { kind: 'ok', icon: 'nav' }); K.close();
  }
  function opensText(l) {
    const cs = U.api('missions', 'careers') || [], names = (l.opens || []).map((id) => (cs.find((c) => c.id === id) || {}).name || (id === 'bus' ? 'נהג אוטובוס' : id === 'logistics' ? 'לוגיסטיקה' : ''));
    const out = names.filter(Boolean).length ? 'פותח עבודה: ' + names.filter(Boolean).join(', ') : '';
    const pro = l.job ? `‏+10% שכר ב${JOB[l.job] || 'עבודה'}` : '';
    return [out, pro].filter(Boolean).join(' · ');
  }
  function card(l, C) {
    const exam = !!(C && C.has(l.id)), place = WHERE[l.at], here = exam && C.near(), can = exam ? C.canStart(l.id) : null, state = l.state;
    const stamp = state === 'owned' ? ['בבעלותך', ''] : state === 'open' ? [place ? 'פתוח' : 'אפשר להיבחן', 'open'] : ['נעול', 'lock'];
    const fee = exam ? C.fee(l.id) : l.fee || 0, half = exam && l.tries > 0 && state !== 'owned';
    const left = state === 'owned' ? (l.best ? ['ציון: ', num(String(l.best))] : ['בתוקף']) : state === 'locked' ? [`חסר: רישיון ${l.missing.join(', ')}`]
      : [fee ? 'אגרה: ' : 'בלי אגרה', fee ? num(fmtMoney(fee)) : null, half ? ' (חצי מחיר)' : null, l.best ? ` · הכי טוב: ${l.best}` : null];
    const right = state === 'owned' ? null : place ? h('span', { class: 'go far', text: place[0] }) : state === 'open' && exam ? h('span', { class: 'go' + (here ? '' : ' far'), text: here ? 'להתחיל מבחן' : 'לנווט למרכז' }) : null;
    const click = () => {
      if (state === 'owned') { U.toast(`רישיון ${l.name} — ${l.desc}`, { kind: 'info', icon: 'card' }); return; }
      if (place) { const p = U.poi(l.at); if (p) { U.setGps({ x: p.x, z: p.z }, { user: true, label: p.name }); U.toast(`${place[0]} — ה-GPS מכוון לשם`, { kind: 'info', icon: 'nav' }); K.close(); } return; }
      if (!exam) return;
      if (here) { if (can !== true) { U.toast(can, { kind: 'warn', icon: 'lock' }); return; } K.close(); C.start(l.id); return; }
      if (state === 'locked') { U.toast(`קודם צריך רישיון ${l.missing.join(', ')}`, { kind: 'info', icon: 'lock' }); return; }
      gpsCenter(C);
    };
    const op = opensText(l), ex = exam && state !== 'owned' ? C.exercises(l.id) : [];
    return h('button', { class: 'lc-card tc-interactive ' + (place ? place[1] : '') + (state === 'locked' ? ' locked' : ''), data: { nav: '1', id: 'lic_' + l.id, state }, on: { click } },
      h('div', { class: 'lc-hd' }, h('span', { text: place && place[1] === 'sea' ? 'רישיון ים' : place ? 'רישיון טיס' : 'רישיון נהיגה' }), h('span', { dir: 'ltr', text: l.code + ' · ' + l.id })),
      h('div', { class: 'lc-bd' },
        h('div', { class: 'lc-ph' }, iconEl(ICON[l.code] || 'card', 28, state === 'locked' ? '#5b6770' : place ? (place[1] === 'sea' ? '#0f7f8c' : '#5a4bb0') : '#1f5fa8')),
        h('div', { class: 'lc-tx' }, h('b', { text: l.name }), h('small', { text: l.desc }), op ? h('small', { class: 'op', text: op }) : null),
        h('span', { class: 'lc-st ' + stamp[1], text: stamp[0] })),
      ex.length ? h('div', { class: 'lc-ex', text: 'בבחינה: ' + ex.join(' · ') }) : null,
      h('div', { class: 'lc-ft' }, h('span', {}, ...left.filter((x) => x != null)), right));
  }

  function view() {
    const lic = L(); if (!lic) return [empty('card', 'הרישיונות עוד נטענים')];
    const C = lic.center, all = lic.list(), own = all.filter((l) => l.state === 'owned').length, here = !!(C && C.near());
    const out = [h('div', { class: 'lc-top' }, iconEl('wheel', 34, '#ffd34a'), h('div', {}, h('b', { text: 'מרכז הרישוי' }), h('small', { text: here ? 'אתה כאן. בחר רישיון ואבנר הבוחן יעלה איתך לרכב' : 'סוף רחוב האלון, ליד הפארק · רכב המבחן מחכה שם' })), h('div', { class: 'n' }, num(`${own}/${all.length}`), h('small', { text: 'בכיס' })))];
    if (C && !here) out.push(btn('נווט למרכז הרישוי', () => gpsCenter(C), 'lc-nav', 'nav'));
    const rank = { open: 0, owned: 1, locked: 2 }, land = all.filter((l) => !l.at).sort((a, b) => rank[a.state] - rank[b.state]);
    out.push(sec('על הכביש'), ...land.map((l) => card(l, C)), sec('בים ובאוויר'), ...all.filter((l) => l.at).map((l) => card(l, C)));
    void tok;
    return out;
  }
  return {
    views: { licenses: view },
    onEvent(type) { if (onView() && (type.startsWith('mission:') || type === 'money:changed' || type === 'license:granted')) K.refresh(); },
  };
}
