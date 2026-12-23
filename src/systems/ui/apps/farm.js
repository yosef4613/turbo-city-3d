// אפליקציה: "החווה" (farm, r5-farm) — מה שהיה כרטיסי החווה במשחק הקודם (074v_farm.js: farmFieldCard, farmMarketCards).
// שלושה מצבים לפי המקום: ליד חלקה חרושה — בוחרים מה לזרוע; בנקודת מכירה — זרעים, מכירת תוצרת והחנות עצמה; אחרת — סקירה של
// 20 החלקות, התיק, ומה הטרקטור יזרע. הכול מ-farm (info, plot, near, sow, buySeed, sell) ומ-economy (העסק).
import './apps.css';

const PHASE = { raw: 'צריך לחרוש', plowed: 'חרוש — אפשר לזרוע', sown: 'צריך להשקות', growing: 'גדל', ready: 'מוכן לקציר' };
const OPN = { plow: 'בחרישה', sow: 'בזריעה', water: 'בהשקיה', harvest: 'בקציר' };

export default function create(K) {
  const { U, tok, h, num, fmtMoney, iconEl, sec, empty, btn, item } = K;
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
  // ---------- נקודת מכירה ----------
  function marketView(id, I) {
    const out = [], money = U.api('economy', 'money') || 0, bag = Object.entries(I.bag), all = I.crops.concat([I.apple]), by = Object.fromEntries(all.map((c) => [c.id, c]));
    out.push(sec('מכירת תוצרת'));
    if (!bag.length) out.push(h('div', { class: 'ph-card', text: 'אין תוצרת בתיק. קוצרים או קוטפים, וחוזרים לכאן.' }));
    else {
      const sum = bag.reduce((a, [k]) => a + F('value', k), 0);
      out.push(act('sell_all', `למכור הכול · ${fmtMoney(sum)}`, () => { let s = 0; for (const [k] of bag) s += F('sell', k, true) || 0; if (s) U.toast('מכרת תוצרת ב-' + fmtMoney(s), { kind: 'ok', icon: 'coin' }); K.refresh(); }, false, 'primary'));
      for (const [k, n] of bag) out.push(line('b_' + k, by[k].color, `${n} × ${by[k].unit}`, `${fmtMoney(F('value', k))} על הכול${F('value', k) < n * F('fullPrice', k) ? ' · הביקוש ירד, עם הזמן המחיר חוזר' : ` · ${F('price', k)} ₪ ליחידה`}`, act('sell_' + k, 'למכור', () => { const s = F('sell', k, true); if (s) U.toast('מכרת ב-' + fmtMoney(s), { kind: 'ok', icon: 'coin' }); K.refresh(); })));
    }
    out.push(sec('זרעים — מנה אחת לחלקה'));
    for (const c of I.crops) out.push(line('c_' + c.id, c.color, 'זרעי ' + c.name, `${c.kind === 'beds' ? 'ערוגות וחממות' : 'שדה פתוח'} · בתיק ${I.seeds[c.id] || 0}`, act('seed_' + c.id, fmtMoney(c.seed), () => { F('buySeed', c.id, 1); K.refresh(); }, money < c.seed)));
    if (id === 'A6-MARKET') {
      const b = (U.api('economy', 'businesses') || []).find((q) => q.id === 'farmshop');
      if (b) { out.push(sec('החנות עצמה')); out.push(item('farm_biz', iconEl('shop', 24, tok['tc-gold']), b.owned ? 'החנות שלך' : 'לקנות את החנות · ' + fmtMoney(b.price), b.owned ? `בקופה ${fmtMoney(b.till)} · 10% יותר על כל מכירה` : `הכנסה ${fmtMoney(b.income)} לשעה, ו-10% יותר על התוצרת שלך`, null, () => K.openApp('bizinfo', { id: 'farmshop', title: b.name }))); }
    }
    return out;
  }
  // ---------- סקירה ----------
  function overview(I) {
    const out = [], L = F('plots') || [], n = (f) => L.filter(f).length, by = Object.fromEntries(I.crops.map((c) => [c.id, c]));
    const st = (label, v) => h('div', { class: 'bz-stat' }, h('small', { text: label }), h('b', {}, num(String(v))));
    out.push(h('div', { class: 'bz-sum' }, h('div', { class: 'bz-stats' }, st('מוכנות', n((p) => p.phase === 'ready')), st('גדלות', n((p) => p.phase === 'growing')), st('נמכרו', I.n.sold || 0))));
    const m = (F('markets') || [])[0]; if (m) out.push(btn('נווט לחווה', () => nav(m.x, m.z, 'חוות טורבו'), 'primary', 'nav'));
    const bag = Object.entries(I.bag), seeds = Object.entries(I.seeds), all = I.crops.concat([I.apple]), nm = (k) => (all.find((c) => c.id === k) || {}).name;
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
    if (at && at.market) return marketView(at.market, I).concat([sec('')]);
    if (p && p.phase === 'plowed' && !p.op) return sowView(p, I).concat(overview(I));
    return overview(I);
  }
  let last = 0;
  return {
    views: { farm: view },
    onEvent(type) { if (onView() && (type.startsWith('farm:') || type.startsWith('business:') || type === 'money:changed')) { const t = Date.now(); if (t - last > 120) { last = t; K.refresh(); } } },
  };
}
