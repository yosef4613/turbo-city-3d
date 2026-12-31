// אפליקציה: "החווה" (farm, r5-farm) — מה שהיה כרטיסי החווה במשחק הקודם (074v_farm.js: farmFieldCard, farmMarketCards).
// שלושה מצבים לפי המקום: ליד חלקה חרושה — בוחרים מה לזרוע; בנקודת מכירה — כפתור אל מסך הקנייה הגדול (farm/shop.js); אחרת — סקירה של
// 20 החלקות, התיק, ומה הטרקטור יזרע. הכול מ-farm (info, plot, near, sow, openShop).
import './apps.css';

const PHASE = { raw: 'צריך לחרוש', plowed: 'חרוש — אפשר לזרוע', sown: 'צריך להשקות', growing: 'גדל', ready: 'מוכן לקציר' };
const HERD_C = { eggs: '#f0d9b8', milk: '#e6edf2', shear: '#d9cfbd', food: '#d9b65a', water: '#5fa8cc', brush: '#8a5a33' };
const OPN = { plow: 'בחרישה', sow: 'בזריעה', water: 'בהשקיה', harvest: 'בקציר' };

export default function create(K) {
  const { U, h, num, sec, empty, btn, item } = K;
  const F = (fn, ...a) => U.api('farm', fn, ...a);
  const onView = () => { const v = K.view(); return K.isOpen() && v && v.app === 'farm'; };
  const css = (el, o) => { Object.assign(el.style, o); return el; };
  const dot = (c) => css(h('i', {}), { width: '26px', height: '26px', borderRadius: '9px', background: c, flex: 'none', boxShadow: 'inset 0 -6px 8px rgba(0,0,0,.18)' });
  const line = (id, color, title, sub, ...side) => css(h('div', { class: 'ph-card' }, dot(color), css(h('div', {}, h('b', { text: title }), css(h('small', { text: sub }), { display: 'block', opacity: '.72', fontSize: '12px' })), { flex: '1', minWidth: '0' }), ...side.filter(Boolean)), { display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 11px' });
  const act = (id, label, on, dis, cls = '') => { const b = btn(label, on, cls + (dis ? ' dis' : '')); b.dataset.id = id; if (dis) b.disabled = true; return b; };
  const nav = (x, z, label) => { U.setGps({ x, z }, { user: true, label }); U.toast('ה-GPS מכוון אל ' + label, { kind: 'info', icon: 'nav' }); };

  // ---------- חלקה חרושה: מה לזרוע ----------
  function sowView(p, I) {
    const out = [sec('מה לזרוע ב' + p.name + '?')];
    const L = I.crops.filter((c) => p.choices.includes(c.id)).sort((a, b) => (I.seeds[b.id] || 0) - (I.seeds[a.id] || 0));
    for (const c of L) {
      const have = I.seeds[c.id] || 0;
      out.push(line('s_' + c.id, c.color, c.name, `${c.grow} שנ׳ · ${c.yield} × ${c.price} ₪${c.machine ? ' · אפשר בטרקטור' : ''}`, act('sow_' + c.id, have ? `לזרוע (${have})` : 'אין זרעים', () => { if (F('sow', p.id, c.id)) K.close(); }, !have, have ? 'primary' : '')));
    }
    if (!L.some((c) => I.seeds[c.id])) { const m = (F('markets') || [])[0]; out.push(h('div', { class: 'ph-card', text: 'אין זרעים בתיק. זרעים קונים בחנות החווה, ליד השער.' })); if (m) out.push(btn('נווט לחנות החווה', () => nav(m.x, m.z, m.name), 'primary', 'nav')); }
    return out;
  }
  // ---------- נקודת מכירה: הקנייה והמכירה במסך הגדול (farm/shop.js) ----------
  function marketView(I) {
    const bag = Object.entries(I.bag), n = bag.reduce((a, [, v]) => a + v, 0);
    return [sec('חנות החווה'), h('div', { class: 'ph-card', text: n ? `בתיק ${n} יחידות תוצרת. מוכרים אותן במסך החנות.` : 'זרעים, חיות, עגלה, מכירת תוצרת והחנות עצמה — במסך החנות.' }), act('farm_shop', 'לפתוח את החנות', () => { F('openShop'); }, false, 'primary')];
  }
  // ---------- סקירה ----------
  function overview(I) {
    const out = [], L = F('plots') || [], n = (f) => L.filter(f).length, by = Object.fromEntries(I.crops.map((c) => [c.id, c]));
    const st = (label, v) => h('div', { class: 'bz-stat' }, h('small', { text: label }), h('b', {}, num(String(v))));
    out.push(h('div', { class: 'bz-sum' }, h('div', { class: 'bz-stats' }, st('מוכנות', n((p) => p.phase === 'ready')), st('גדלות', n((p) => p.phase === 'growing')), st('נמכרו', I.n.sold || 0))));
    const m = (F('markets') || [])[0]; if (m) out.push(btn('נווט לחווה', () => nav(m.x, m.z, 'חוות טורבו'), 'primary', 'nav'));
    // החיות: מה מחכה לטיפול עכשיו (r8-herd). לחיצה — ניווט אל המכלאה
    const T = F('herdTodo') || []; out.push(sec('החיות'));
    if (T.length) for (const q of T) out.push(item('h_' + q.id, dot(HERD_C[q.what] || '#7d9c48'), q.title, q.sub, h('span', { class: 'pill', text: 'מחכה' }), () => nav(q.x, q.z, q.title))); else out.push(h('div', { class: 'ph-card', text: 'כל החיות אכלו, שתו וטופלו. התוצרת הבאה בדרך.' }));
    out.push(h('div', { class: 'ph-card', text: 'רכיבה: E ליד סוס. חיות חדשות ועגלה לסוס או לחמור קונים בחנות החווה.' }));
    // הכלב של יוסף (animals/pet.js)
    const D = U.api('animals', 'pet'); if (D && D.own) { const w = D.mode === 'with'; out.push(sec('הכלב')); out.push(line('dog', '#c39a5c', D.name, w ? (D.seat ? 'יושב איתך ברכב' : 'הולך איתך') : D.food > 0.05 ? 'מחכה בבית, שבע' : 'מחכה בבית, והקערה ריקה', act('dog_call', w ? 'שילך הביתה' : 'לקרוא לו', () => { U.api('animals', 'pet', w ? 'home' : 'call'); K.refresh(); }))); }
    // עד הזריעה הראשונה — איך עובדים כאן, בחמישה צעדים
    if (!I.n.sown) { out.push(sec('איך עובדים בחווה')); out.push(css(h('div', { class: 'ph-card' }, ...['1 · קונים זרעים: F בחנות החווה, ליד השער', '2 · חורשים: F ליד שדה שלא נחרש', '3 · זורעים: F ליד שדה חרוש, ובוחרים מה', '4 · משקים: F ליד השדה הזרוע', '5 · כשהשלט אומר מוכן — קוצרים ב-F ומוכרים בחנות'].map((t) => h('div', { text: t }))), { display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' })); }
    const bag = Object.entries(I.bag), seeds = Object.entries(I.seeds), all = I.crops.concat([I.apple], I.goods || []), nm = (k) => (all.find((c) => c.id === k) || {}).name;
    out.push(sec('בתיק')); out.push(h('div', { class: 'ph-card', text: (bag.length ? bag.map(([k, v]) => `${nm(k)} ${v}`).join(' · ') : 'אין תוצרת') + ' | זרעים: ' + (seeds.length ? seeds.map(([k, v]) => `${nm(k)} ${v}`).join(' · ') : 'אין') }));
    const fs = seeds.filter(([k]) => by[k] && by[k].kind === 'field' );
    if (fs.length) { out.push(sec('מה הטרקטור יזרע')); out.push(css(h('div', { class: 'ph-card' }, ...fs.map(([k]) => act('pref_' + k, nm(k), () => { F('setPref', I.pref === k ? null : k); K.refresh(); }, false, I.pref === k ? 'primary' : ''))), { display: 'flex', flexWrap: 'wrap', gap: '6px' })); }
    out.push(sec('החלקות'));
    const ord = { ready: 0, sown: 1, plowed: 2, raw: 3, growing: 4 };
    for (const p of L.slice().sort((a, b) => ord[a.phase] - ord[b.phase] || a.left - b.left)) out.push(item('p_' + p.id, dot(p.crop ? by[p.crop].color : p.phase === 'plowed' ? '#7d5232' : '#a8925c'), p.name, (p.cropName ? p.cropName + ' · ' : '') + (p.op ? `${OPN[p.op.kind]} ${Math.round(p.op.done * 100)}%` : PHASE[p.phase]) + (p.phase === 'growing' ? ` · עוד ${p.left} שנ׳` : ''), p.phase === 'ready' ? h('span', { class: 'pill ok', text: 'מוכן' }) : null, () => nav(p.x, p.z, p.name)));
    return out;
  }
  function view() {
    const I = F('info'); if (!I) return [empty('flower', 'החווה לא זמינה כרגע')];
    const at = F('near'), p = at && at.plot ? F('plot', at.plot) : null;
    if (at && at.market) return marketView(I).concat(overview(I));
    if (p && p.phase === 'plowed' && !p.op) return sowView(p, I).concat(overview(I));
    return overview(I);
  }
  let last = 0;
  return {
    views: { farm: view },
    onEvent(type) { if (onView() && (type.startsWith('farm:') || type.startsWith('business:') || type === 'money:changed')) { const t = Date.now(); if (t - last > 120) { last = t; K.refresh(); } } },
  };
}
