// אפליקציה: "המעגן שלי" (r5-boats) — חנות הסירות במרינה והסירות של השחקן. נפתחת ב-F על המזח (boats/index.js) או מהטלפון.
// סירה למכירה: רואים אותה באמת במזח (המצלמה מסתובבת סביבה), בוחרים צבע שמופיע עליה מיד, מנסים בים, וקונים.
// סירה שלך: דלק, שם, 5 סוגי שדרוג, צבע ועיצוב, מכירה. קנייה ועבודה — רק על המזח; רחוק ממנו — מצב הסירות וניווט.
import './garage.css';
import './boats.css';

const UP_ICON = { engine: 'gear', tank: 'fuel', fishing: 'anchor', elec: 'target', paint: 'sliders' };

export default function createBoats(K) {
  const { U, tok, h, num, fmtMoney, iconEl, sec, empty, btn } = K;
  const B = (fn, ...a) => U.api('boats', fn, ...a);
  const S = { view: 'shop', arg: null, liv: 0, custom: null, armed: null, paint: null, up: null };
  const on = () => { const v = K.view(); return !!(K.isOpen() && v && v.app === 'boats'); };
  const money = () => U.api('economy', 'money') || 0;
  const cat = () => B('catalog') || {};
  const at = () => !!B('atPier');
  const go = (view, arg = null) => { S.view = view; S.arg = arg; S.armed = null; S.paint = null; S.liv = 0; S.custom = null; show(); K.rerender(); };
  const say = (r, ok) => { U.toast(r && r.ok ? ok : (r && r.reason) || 'לא הצליח', { kind: r && r.ok ? 'ok' : 'warn', icon: 'anchor' }); K.rerender(); };
  const card = (...c) => h('div', { class: 'ph-card bt-card' }, ...c);
  const row = (l, v, cls = '') => h('div', { class: 'bt-row ' + cls }, h('span', { text: l }), h('b', {}, v));
  const boatIcon = (lv, size = 46) => h('i', { class: 'bt-ic', style: { width: size + 'px', background: `linear-gradient(180deg, ${lv[0]} 0 56%, ${lv[1]} 56% 74%, #2a2f35 74%)` } });

  // המצלמה והצבע על הסירה האמיתית
  function show() {
    if (S.view === 'model') { const m = B('model', S.arg); B('preview', 'show:' + S.arg, S.custom || (m && m.liv[S.liv])); }
    else if (S.view === 'mine') B('preview', S.arg, S.paint ? [S.paint.hull, S.paint.stripe] : null, S.paint ? S.paint.design : null);
    else B('preview', null);
  }
  function nav() {
    const p = B('pier');
    if (!p) return;
    U.setGps({ x: p.gate.x + 12, z: p.gate.z }, { user: true, label: 'חנות הסירות' });
    U.toast('ה-GPS מכוון לחנות הסירות במרינה', { kind: 'info', icon: 'nav' });
  }
  const farNote = () => (at() ? null : card(h('div', { class: 'bt-note', text: 'קונים, מנסים ומשדרגים על המזח של חנות הסירות, במרינה.' }), h('div', { class: 'bt-acts' }, btn('נווט לחנות הסירות', nav, 'primary', 'nav'))));
  const back = (view, text) => h('button', { class: 'bt-back tc-interactive', data: { nav: '1', id: 'bt_back' }, on: { click: () => go(view) } }, iconEl('back', 15, tok['tc-ink'], 'ico', 2.4), h('span', { text }));
  function bars(m, s, n) { // n — אחרי שדרוג
    const MAX = { kmh: 130, aK: 1, tank: 3200, seats: 12 };
    const line = (label, v, w, v2, w2) => h('div', { class: 'gr-stat' }, h('span', { class: 'l', text: label }), h('div', { class: 'bar' }, h('i', { class: 'b', style: { width: w + '%' } }), w2 > w ? h('i', { class: 'd', style: { left: w + '%', width: w2 - w + '%' } }) : null), h('span', { class: 'v' }, h('b', { text: v2 || v })));
    const p = (v, mx) => Math.max(4, Math.min(100, (v / mx) * 100)), acc = { jet: 88, motor: 62, fishing: 45, yacht: 24, sail: 12 }[m.type];
    const q = n || s;
    return h('div', { class: 'gr-stats' }, line('מהירות', `${s.kmh} קמ״ש`, p(s.kmh, MAX.kmh), `${q.kmh} קמ״ש`, p(q.kmh, MAX.kmh)), line('תאוצה', '', Math.min(100, acc * s.aK), n ? `+${Math.round((q.aK / s.aK - 1) * 100)}%` : '', Math.min(100, acc * q.aK)),
      line('מיכל', `${s.tank} ל׳`, p(Math.sqrt(s.tank), Math.sqrt(MAX.tank)), `${q.tank} ל׳`, p(Math.sqrt(q.tank), Math.sqrt(MAX.tank))), line('מקומות', String(m.seats), p(m.seats, MAX.seats)));
  }
  const swatch = (hex, name, cur, click, second) => h('button', { class: 'gr-swb tc-interactive' + (cur ? ' cur' : ''), title: name, data: { nav: '1', id: 'sw_' + hex + (second || '') }, on: { click } }, h('i', { class: 'gr-sw', style: { width: '32px', height: '32px', background: second ? `linear-gradient(135deg, ${hex} 0 58%, ${second} 58%)` : hex } }), h('span', { text: name }));

  // ===== החנות =====
  function shop() {
    const out = [tabs(), farNote()], C = cat();
    const have = money();
    for (const [t, name, sub] of C.types || []) {
      out.push(sec(`${name} · ${sub}`));
      for (const m of (B('models') || []).filter((x) => x.type === t)) out.push(K.item('m_' + m.id, boatIcon(m.liv[0]), m.name, `${m.he} · ${m.len} מ׳`, h('span', { class: 'pill ' + (have >= m.price ? 'gold' : '') }, num(fmtMoney(m.price))), () => go('model', m.id)));
    }
    return out;
  }
  function tabs() {
    const n = (B('owned') || []).length;
    const t = (id, name) => h('button', { class: 'bt-tab tc-interactive' + ((S.view === 'berth') === (id === 'berth') ? ' on' : ''), data: { nav: '1', id: 'tab_' + id }, on: { click: () => go(id) } }, h('span', { text: name }));
    return h('div', { class: 'bt-tabs' }, t('shop', 'למכירה'), t('berth', n ? `הסירות שלי (${n})` : 'הסירות שלי'));
  }
  function model() {
    const m = B('model', S.arg);
    if (!m) return shop();
    const can = B('can', m.id) || {}, near = at(), C = cat(), lv = S.custom || m.liv[S.liv];
    const pick = (i) => { S.custom = null; S.liv = i; show(); K.rerender(); };
    return [
      back('shop', 'כל הסירות'),
      card(h('div', { class: 'bt-h' }, h('b', { text: m.name }), h('span', { class: 'pill gold' }, num(fmtMoney(m.price)))), h('div', { class: 'bt-sub', text: m.he }), bars(m, B('statsOf', m.id)), row('אורך × רוחב', `${m.len} × ${m.beam} מ׳`), row('מנוע', m.engine), row('מקום במעגן', C.classes[m.cls]), m.type === 'sail' ? h('div', { class: 'bt-note', text: 'הכי מהירה כשהרוח מהצד. ישר נגד הרוח שטים רק עם מנוע העזר, לאט.' }) : null, m.fish0 ? row('מהמפעל', C.up.fishing.txt[m.fish0].split(':')[0]) : null),
      sec('צבע'),
      h('div', { class: 'gr-swatches' }, ...m.liv.map((l, i) => swatch(l[0], C.names[l[0]] || 'צבע ' + (i + 1), !S.custom && S.liv === i, () => pick(i), l[1]))),
      h('div', { class: 'bt-acts col' },
        near ? btn('לנסות בים, בחינם', () => { const r = B('tryBoat', m.id, lv); if (r && r.ok) K.close(); else say(r); }, '', 'wheel') : null,
        near ? btn(can.ok ? `קנייה · ${fmtMoney(m.price)}` : can.reason || 'אי אפשר', () => { if (can.ok && !U.sureBuy('boat:' + m.id, m.price)) return; const r = B('buy', m.id, lv); if (r && r.ok) { U.toast(`קנית את "${m.name}". היא מגיעה עכשיו מהים למקום ${r.berth}`, { kind: 'ok', icon: 'anchor', ms: 4500 }); K.close(); } else say(r); }, can.ok ? 'primary' : 'ghost', can.ok ? 'coin' : 'lock') : null),
      near ? null : farNote(),
    ];
  }

  // ===== הסירות שלי =====
  const AT = { berth: 'קשורה במקום', way: 'בדרך למקום', work: 'אצל המכונאי, מקום', out: 'עוגנת בחוף. המקום שלה:', sail: 'בשיט. המקום שלה:' };
  function berth() {
    const L = B('owned') || [], out = [tabs(), farNote()];
    if (!L.length) out.push(empty('anchor', 'עוד אין לך סירה. בוחרים אחת בלשונית "למכירה".'));
    for (const b of L) out.push(K.item('b_' + b.id, boatIcon(b.lv), `"${b.name}"`, `${(B('model', b.model) || {}).name} · ${AT[b.at]} ${b.berth}`, fuelPill(b), () => go('mine', b.id)));
    if (L.length) out.push(h('div', { class: 'bt-note', text: `${L.length} מתוך 10 מקומות תפוסים: 3 לאופנועי ים, 3 עד 8 מ׳, 2 עד 12 מ׳, 2 ליאכטות.` }));
    return out;
  }
  const fuelPill = (b) => h('span', { class: 'pill ' + (b.fuel < b.tank * 0.15 ? 'red' : 'blue') }, num(Math.round((b.fuel / b.tank) * 100) + '%'));
  function mine() {
    const b = B('boat', S.arg);
    if (!b) { S.view = 'berth'; return berth(); }
    const m = B('model', b.model), C = cat(), J = B('job'), near = at(), idle = near && b.at === 'berth', work = J && J.boat === b.id;
    const out = [back('berth', 'כל הסירות שלי')];
    const inp = h('input', { class: 'bt-name', maxlength: '14', value: b.name, dir: 'rtl', 'aria-label': 'שם הסירה' });
    inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') inp.blur(); });
    inp.addEventListener('change', () => say(B('rename', b.id, inp.value), 'השם החדש על הסירה'));
    out.push(card(h('div', { class: 'bt-h' }, inp, iconEl('sliders', 14, tok['tc-mut'])), h('div', { class: 'bt-sub', text: `${m.name} · ${AT[b.at]} ${b.berth}` }), bars(m, b.stats),
      h('div', { class: 'bt-fuel' }, h('span', { text: 'דלק' }), h('div', { class: 'meter' + (b.fuel < b.tank * 0.15 ? ' warn' : '') }, h('i', { style: { width: (b.fuel / b.tank) * 100 + '%' } })), h('b', { dir: 'ltr', text: `${b.fuel}/${b.tank}` })),
      idle && b.fuelCost > 0 ? h('div', { class: 'bt-acts' }, btn(`למלא דלק · ${fmtMoney(b.fuelCost)}`, () => { const r = B('refuel', b.id); say(r, r && r.full ? 'המיכל מלא' : `נוספו ${r && r.liters} ליטר`); }, 'primary', 'fuel')) : null));
    if (work) out.push(card(h('div', { class: 'bt-h' }, h('b', { text: `המכונאי עובד: ${C.up[J.cat].he}` })), h('div', { class: 'meter' }, h('i', { style: { width: Math.min(100, (J.t / J.sec) * 100) + '%' } })), h('div', { class: 'bt-note', text: 'הסירה מורמת מהמים. אפשר לעמוד ולראות.' })));
    if (!near) { out.push(farNote()); return out; }
    if (!work) {
      out.push(sec('שדרוגים'));
      for (const c of ['engine', 'tank', 'fishing', 'elec']) {
        const mx = B('upMax', m.id, c), lv = b.up[c] || 0;
        if (!mx) continue;
        const nx = lv < mx ? B('canOrder', b.id, c, lv + 1) : null, price = nx ? B('upPrice', m.id, c, lv + 1) : 0, open = S.up === c;
        out.push(h('div', { class: 'ph-card bt-up' + (open ? ' open' : '') },
          h('button', { class: 'bt-uph tc-interactive', data: { nav: '1', id: 'up_' + c }, on: { click: () => { S.up = open ? null : c; K.rerender(); } } }, iconEl(UP_ICON[c], 22, tok['tc-gold']), h('div', { class: 'tx' }, h('b', { text: C.up[c].he }), h('small', { text: C.up[c].txt[lv] })), h('span', { class: 'bt-dots' }, ...Array.from({ length: mx }, (_, i) => h('i', { class: i < lv ? 'on' : '' })))),
          open ? h('div', {}, nx ? h('div', { class: 'bt-note', text: 'הבא: ' + C.up[c].txt[lv + 1] }) : h('div', { class: 'bt-note', text: 'הדרגה הגבוהה ביותר' }),
            nx && (c === 'engine' || c === 'tank') ? bars(m, b.stats, B('statsOf', m.id, { ...b.up, [c]: lv + 1 })) : null,
            nx ? h('div', { class: 'bt-acts' }, btn(nx.ok && idle ? `להתקין · ${fmtMoney(price)}` : (!idle && 'הסירה צריכה להיות קשורה') || nx.reason, () => (!nx.ok || !idle || U.sureBuy(`up:${b.id}:${c}`, price)) && say(B('order', b.id, c, lv + 1), 'המכונאי מתחיל לעבוד על הסירה'), nx.ok && idle ? 'primary' : 'ghost', nx.ok && idle ? 'wrench' : 'lock')) : null) : null));
      }
      const P = S.paint;
      out.push(sec('צבע ועיצוב'));
      if (!P) out.push(h('div', { class: 'bt-acts' }, btn('לבחור צבע ועיצוב', () => { S.paint = { hull: b.lv[0], stripe: b.lv[1], design: b.up.design || 0 }; show(); K.rerender(); }, '', 'sliders')));
      else {
        const set = (k, v) => { P[k] = v; show(); K.rerender(); }, c = B('canOrder', b.id, 'paint', P) || {}, price = B('upPrice', m.id, 'paint', 1);
        out.push(h('div', { class: 'bt-note', text: 'גוף' }), h('div', { class: 'gr-swatches wide' }, ...C.hulls.map(([x, n]) => swatch(x, n, P.hull === x, () => set('hull', x)))),
          h('div', { class: 'bt-note', text: 'פס' }), h('div', { class: 'gr-swatches wide' }, ...C.stripes.map(([x, n]) => swatch(x, n, P.stripe === x, () => set('stripe', x), ''))),
          h('div', { class: 'bt-note', text: 'עיצוב' }), h('div', { class: 'bt-designs' }, ...C.designs.map((n, i) => h('button', { class: 'bt-tab tc-interactive' + (P.design === i ? ' on' : ''), data: { nav: '1', id: 'ds_' + i }, on: { click: () => set('design', i) } }, h('span', { text: n })))),
          h('div', { class: 'bt-acts' }, btn(c.ok && idle ? `לצבוע · ${fmtMoney(price)}` : c.reason || 'הסירה צריכה להיות קשורה', () => { if (c.ok && idle && !U.sureBuy('paint:' + b.id, price)) return; const r = B('order', b.id, 'paint', { ...P }); if (r && r.ok) { S.paint = null; show(); } say(r, 'המכונאי מתחיל לצבוע'); }, c.ok && idle ? 'primary' : 'ghost', c.ok && idle ? 'check' : 'lock'), btn('ביטול', () => { S.paint = null; show(); K.rerender(); }, 'ghost', 'close')));
      }
      out.push(sec('מכירה'));
      out.push(h('div', { class: 'bt-acts' }, btn(S.armed ? `בטוח? למכור ב-${fmtMoney(b.value)}` : `למכור · ${fmtMoney(b.value)}`, () => { if (!S.armed) { S.armed = true; K.rerender(); return; } const r = B('sell', b.id); if (r && r.ok) { go('berth'); } say(r, `"${b.name}" נמכרה · ${fmtMoney(b.value)}`); }, S.armed ? 'red' : 'ghost', 'coin')));
    }
    return out;
  }

  return {
    views: {
      boats() {
        const q = B('takeView');
        if (q) { S.view = q.view; S.arg = q.arg || null; S.liv = 0; S.custom = null; S.paint = null; S.armed = null; show(); }
        const M = B('models');
        if (!M || !M.length) return [empty('anchor', 'חנות הסירות לא זמינה כרגע')];
        const out = (S.view === 'model' ? model() : S.view === 'mine' ? mine() : S.view === 'berth' ? berth() : shop()).filter(Boolean);
        K.setMode(at() ? 'garage' : '');
        return out;
      },
    },
    onClose() { S.paint = null; S.armed = null; B('preview', null); if (K.view() && K.view().app === 'boats') K.setMode(''); },
    onEvent(type) { if (on() && /^boats:|^money:changed/.test(type)) K.refresh(); },
  };
}
