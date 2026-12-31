// אפליקציה: כלי טיס (air) — ההאנגר בטלפון (r5-air-shop): הכלים שלך, איפה כל אחד, להביא להאנגר או למנחת בבית, לנווט אליו, והרישיונות.
// הנתונים והפעולות: ctx.api('air') (src/systems/air). מופיעה אחרי שיש כלי, רישיון או ביקור באולם "טורבו אוויר".
import './apps.css';
export default function create(K) {
  const { U, tok, h, num, fmtMoney, iconEl, sec, btn } = K, A = (fn, ...a) => U.api('air', fn, ...a);
  const act = (r, good) => { if (r && r.ok) { U.toast(good, { kind: 'ok', icon: 'plane' }); K.refresh(); } else U.toast((r && r.reason) || 'לא עכשיו', { kind: 'warn', icon: 'lock' }); };
  const gps = (x, z, label) => { U.setGps({ x, z }, { user: true, label }); U.toast('GPS: ' + label, { kind: 'info', icon: 'nav' }); K.close(); };
  const shop = () => { const p = A('plan'); if (p) gps(p.doorN.x, p.doorN.z - 8, 'טורבו אוויר'); };
  // על איזה מנחת הוא נשאר: מהגבוהים עולים במעלית של הבניין
  const parked = (at) => { let p = null; try { p = (U.ctx.api('vehicles').air.pads() || []).find((q) => q.kind === 'heli' && Math.hypot(q.x - at.x, q.z - at.z) < 12) || null; } catch { /* */ } return p ? `חונה על ${p.name}${p.high ? ' (עולים במעלית)' : ''}` : 'חונה בחוץ'; };
  function craft(o, P, cfg) {
    const m = A('model', o.m), at = o.at === 'bay' ? 'בהאנגר, מקום ' + (o.bay + 1) : o.at === 'home' ? 'על המנחת בבית' : parked(o.at), b = P.bays[o.bay], fee = ' · ' + fmtMoney(cfg.fees.fetch);
    const xz = typeof o.at === 'object' ? o.at : o.at === 'bay' ? b : U.poi('player_home') || b;
    return h('div', { class: 'ph-card' }, h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } }, h('span', { style: { width: '30px', height: '30px', borderRadius: '50%', background: o.color, boxShadow: `inset 0 0 0 5px ${o.accent}` } }), h('div', { style: { flex: 1 } }, h('b', { style: { fontSize: '16px' }, text: m.title }), h('div', { style: { fontSize: '12px', color: 'var(--tc-mut)' }, text: at }))),
      h('div', { style: { display: 'flex', gap: '8px', marginTop: '8px', flexWrap: 'wrap' } }, btn('לנווט אליו', () => gps(xz.x, xz.z, m.name), '', 'nav'), o.at !== 'bay' ? btn('להאנגר' + fee, () => act(A('bring', o.id, 'bay'), 'הכלי בהאנגר'), '', 'plane') : null, m.home && o.at !== 'home' ? btn('הביתה' + fee, () => act(A('bring', o.id, 'home'), 'המסוק על המנחת בבית'), '', 'home') : null));
  }
  function view() {
    const cfg = A('config'), P = A('plan'); if (!cfg || !P) return [h('div', { class: 'ph-card', text: 'לא זמין כרגע.' })]; const own = A('owned') || [], L = A('licenses') || {}, out = [];
    out.push(sec('הכלים שלי')); if (!own.length) out.push(h('div', { class: 'ph-card' }, h('div', { text: 'עוד אין לך כלי טיס. האולם של טורבו אוויר נמצא בשדה התעופה.' }))); for (const o of own) out.push(craft(o, P, cfg)); out.push(btn('לנווט לטורבו אוויר', shop, 'primary', 'nav'));
    out.push(btn('כל המסוקים והמטוסים', () => A('openCatalog', { phone: shop }), own.length ? '' : 'primary', 'plane'));
    if (L['LIC-14'] || L['LIC-16']) { // עבודות אוויר: אותו לוח שבהאנגר
      const now = A('jobInfo'); out.push(sec('עבודות אוויר'));
      for (const j of now ? [] : A('jobs') || []) out.push(h('div', { class: 'ph-card' }, h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '8px' } }, h('b', { style: { fontSize: '15px' }, text: j.title }), h('b', { text: fmtMoney(j.pay) })), h('div', { style: { fontSize: '13px', color: 'var(--tc-mut)', margin: '3px 0 8px' }, text: j.sum }),
        btn('לקחת את העבודה', () => { const r = A('startJob', j.id); if (r && r.ok) { U.toast(j.title, { kind: 'ok', icon: 'plane' }); K.close(); } else act(r); }, 'primary', j.craft === 'heli' ? 'nav' : 'plane')));
      if (now) out.push(h('div', { class: 'ph-card' }, h('div', { text: now.text }), h('div', { style: { marginTop: '8px' } }, btn('לבטל את העבודה', () => { A('cancelJob'); K.refresh(); }))));
    }
    out.push(sec('רישיונות')); for (const [id, l] of Object.entries(cfg.licenses)) { const i = A('license', id); out.push(h('div', { class: 'ph-card', style: { display: 'flex', alignItems: 'center', gap: '10px' } }, iconEl(L[id] ? 'check' : 'lock', 24, L[id] ? tok['tc-ok'] : tok['tc-mut']), h('div', { style: { flex: 1 } }, h('b', { text: 'רישיון ' + l.name }), h('div', { style: { fontSize: '12px', color: 'var(--tc-mut)' }, text: L[id] ? 'בתוקף ' + '★'.repeat(i ? i.stars : 1) : A('examBlock', id) || 'מוכן למבחן המעשי' })), L[id] ? null : num(fmtMoney(l.fee)))); }
    return out;
  }
  return { views: { air: view }, onEvent(type) { if (/^(air:|license:)/.test(type) && K.isOpen() && K.view() && K.view().app === 'air') K.refresh(); } };
}
