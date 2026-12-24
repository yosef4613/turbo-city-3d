// "יומן הדגים" בטלפון: 24 המינים (מה נתפס, שיא אישי — אורך ומשקל, ואיפה ומתי מוצאים), הרישיונות, ההישגים והמחברת של נסים.
import './app.css';
import { fishCanvas } from './draw.js';

export default function create(K) {
  const { U, h, num, fmtMoney, iconEl, sec, item, btn } = K;
  const onView = () => { const v = K.view(); return K.isOpen() && v && (v.app === 'fish' || v.app === 'fishsp'); };
  const J = () => { try { return U.api('fishing', 'journal') || null; } catch { return null; } };
  const F = (fn, ...a) => U.api('fishing', fn, ...a);
  let tab = 'species', filter = 'all';

  const chips = (cur, list, pick, cls) => h('div', { class: 'fj-chips ' + cls }, list.map(([id, label]) => h('button', { class: 'fj-chip tc-interactive' + (cur === id ? ' on' : ''), data: { nav: '1', id: cls + '-' + id }, on: { click: () => { pick(id); K.rerender(); } } }, label)));
  const kgText = (kg) => (kg >= 10 ? Math.round(kg) : kg.toFixed(1)) + ' ק״ג';
  const empty = () => [h('div', { class: 'ph-card', text: 'יומן הדגים נפתח אחרי הביקור הראשון ליד המים.' })];

  function card(sp) {
    const L = sp.log;
    return h('button', { class: 'fj-card tc-interactive' + (L ? ' got' : ''), data: { nav: '1', id: 'sp-' + sp.id }, on: { click: () => K.openApp('fishsp', { sid: sp.id, title: sp.name }) } },
      h('div', { class: 'fj-art' }, fishCanvas(sp, 132, 58, { silhouette: !L })),
      h('b', { text: sp.name }),
      L ? h('small', {}, num(L.len + ' ס״מ', 'fj-n'), ' · ', kgText(L.kg)) : h('small', { class: 'mut', text: 'עוד לא נתפס' }),
      L ? h('span', { class: 'fj-badge', text: '×' + L.n }) : null,
      L ? h('span', { class: 'fj-sticker', text: '★' }) : null,
      sp.keep ? null : h('span', { class: 'fj-release', text: 'תפוס ושחרר' }));
  }
  // המטרה הבאה — למעלה, עם סימון במפה
  const goalCard = (j) => (j.goal ? h('div', { class: 'ph-card fj-goal' }, h('b', { text: 'המטרה הבאה' }), h('p', { text: j.goal.text }), btn('לסמן במפה', () => { F('markGoal'); }, 'primary', 'pin')) : null);
  function speciesTab(j) {
    const list = j.species.filter((s) => filter === 'all' || s.water === filter);
    const total = j.species.length;
    return [
      goalCard(j),
      h('div', { class: 'ph-card fj-head' },
        h('div', { class: 'fj-count' }, h('b', {}, num(j.caught + ' / ' + total)), h('small', { text: 'מינים ביומן' })),
        h('div', { class: 'fj-count' }, h('b', {}, num(j.counts.total)), h('small', { text: 'דגים שתפסת' })),
        h('div', { class: 'fj-count' }, h('b', {}, num(fmtMoney(j.sold.sum))), h('small', { text: 'ממכירות' })),
        h('div', { class: 'fj-bar' }, h('i', { style: { width: Math.round((j.caught / total) * 100) + '%' } }))),
      j.creel.count ? h('div', { class: 'ph-card fj-creel' }, iconEl('shop', 20, K.tok['tc-gold']), h('span', {}, 'בצידנית: ', num(j.creel.count), ' דגים · ', kgText(j.creel.kg), ' · ', num(fmtMoney(j.creel.value)))) : null,
      chips(filter, [['all', 'הכל'], ...Object.entries(j.habitats).map(([id, q]) => [id, q.tab])], (v) => { filter = v; }, 'f'),
      h('div', { class: 'fj-grid' }, list.map(card)),
    ];
  }
  function licTab(j) {
    const out = [sec('רישיונות')];
    for (const L of j.licences) {
      const owned = L.status === 'owned', can = L.status === 'can';
      out.push(h('div', { class: 'ph-card fj-lic' + (owned ? ' on' : '') },
        h('div', { class: 'fj-lichead' }, iconEl(owned ? 'check' : can ? 'card' : 'lock', 26, owned ? K.tok['tc-ok'] : can ? K.tok['tc-gold'] : K.tok['tc-mut']),
          h('div', { class: 'tx' }, h('b', { text: L.name }), h('small', { text: L.sub })),
          h('span', { class: 'pill ' + (owned ? 'ok' : can ? 'gold' : ''), text: owned ? 'בבעלותך' : L.exam ? 'במבחן' : fmtMoney(L.price) })),
        L.progress && !owned ? h('div', {}, h('div', { class: 'fj-prog' }, h('span', { text: 'בבריכה' }), h('div', { class: 'fj-bar' }, h('i', { style: { width: (L.progress.pond / L.progress.needPond) * 100 + '%' } })), num(L.progress.pond + '/' + L.progress.needPond)),
          h('div', { class: 'fj-prog' }, h('span', { text: 'בחוף' }), h('div', { class: 'fj-bar' }, h('i', { style: { width: (L.progress.shore / L.progress.needShore) * 100 + '%' } })), num(L.progress.shore + '/' + L.progress.needShore))) : null,
        !owned && can && L.id === 'FISH-OFF' ? btn('לקנות · ' + fmtMoney(L.price), () => { F('buyLicence', L.id); K.rerender(); }, 'primary', 'coin')
          : !owned ? h('small', { class: 'mut', text: L.progress && !L.progress.ready ? L.progress.missing : 'משיגים ' + L.at }) : null));
    }
    return out;
  }
  function achTab(j) {
    const out = [sec('הישגי הדיג')];
    for (const a of j.achievements) {
      out.push(h('div', { class: 'ph-card fj-ach' + (a.on ? ' on' : '') }, h('div', { class: 'fj-medal' }, iconEl('trophy', 24, a.on ? '#5a3c08' : '#2d343b')),
        h('div', { class: 'tx' }, h('b', { text: a.name }), h('small', { text: a.desc + (a.money ? ' · ' + fmtMoney(a.money) : '') }), a.on || a.n < 2 ? null : h('div', { class: 'fj-bar' }, h('i', { style: { width: (a.have / a.n) * 100 + '%' } }))),
        h('span', { class: 'pill ' + (a.on ? 'ok' : ''), text: a.on ? 'יום ' + a.day : 'נעול' })));
    }
    if (j.trophies.length) {
      out.push(sec('דגי השיא שעל הקיר בבית'));
      for (const t of j.trophies) out.push(h('div', { class: 'ph-card fj-trophy' }, fishCanvas(t.sp, 104, 44), h('div', { class: 'tx' }, h('b', { text: t.sp.name }), h('small', {}, num(t.len + ' ס״מ'), ' · ', kgText(t.kg), ' · ', j.sizes[t.size], ' · יום ', num(t.day)))));
    }
    return out;
  }
  // ---------- פרסים: אלבומים, היום, התחרות והשיאים ----------
  function prizeTab(j) {
    const p = j.prizes;
    if (!p) return [h('div', { class: 'ph-card', text: 'הפרסים יופיעו כאן.' })];
    const line = (icon, title, sub, pill, on) => h('div', { class: 'ph-card fj-ach' + (on ? ' on' : '') }, h('div', { class: 'fj-medal' }, iconEl(icon, 24, on ? '#5a3c08' : '#2d343b')),
      h('div', { class: 'tx' }, h('b', { text: title }), h('small', { text: sub })), pill ? h('span', { class: 'pill ' + (on ? 'ok' : 'gold'), text: pill }) : null);
    const out = [sec('אלבומים')];
    for (const a of p.albums) {
      out.push(h('div', { class: 'ph-card fj-album' + (a.on ? ' on' : '') },
        h('div', { class: 'fj-lichead' }, iconEl(a.on ? 'check' : 'book', 24, a.on ? K.tok['tc-ok'] : K.tok['tc-gold']),
          h('div', { class: 'tx' }, h('b', { text: a.name }), h('small', { text: 'הפרס: ' + a.prize + ' ו-' + fmtMoney(a.money) })),
          h('span', { class: 'pill ' + (a.on ? 'ok' : ''), text: a.on ? 'שלך' : a.have + '/' + a.need })),
        a.on ? null : h('div', { class: 'fj-bar' }, h('i', { style: { width: (a.have / a.need) * 100 + '%' } }))));
    }
    out.push(sec('היום'));
    const d = p.dayFish;
    out.push(d ? line('star', (d.giant ? 'דג ענק: ' : 'דג היום: ') + d.name, d.caught ? 'נתפס!' : d.spot + ' · מסומן במפה · משלם כפול', d.caught ? 'שלך' : null, d.caught) : line('star', 'דג היום', 'יסומן במפה אחרי כמה תפיסות', null, false));
    for (const o of p.orders) out.push(line('coin', o.name, o.done ? 'נמסר' : o.buyer + ' · ' + (o.counter === 'market' ? 'בשוק הדגים' : 'בשולחן המיון') + ' · עד ' + o.until + ':00 · מחיר כפול', o.done ? 'שולם' : null, o.done));
    const c = p.contest;
    out.push(sec('תחרות שבועית'), line('trophy', c.today ? 'התחרות היום, ' + c.from + ':00–' + c.to + ':00' : 'התחרות הבאה: יום ' + c.next, 'במזח המרינה · פרסים: ' + c.money.map(fmtMoney).join(' / '), c.wins ? 'ניצחונות: ' + c.wins : null, c.wins > 0));
    const R = p.records, rows = [['kg', 'הדג הכבד', (r) => r.name + ' · ' + kgText(r.kg)], ['len', 'הדג הארוך', (r) => r.name + ' · ' + r.len + ' ס״מ'], ['value', 'הדג היקר', (r) => r.name + ' · ' + fmtMoney(r.value)], ['day', 'יום הדיג הטוב', (r) => 'יום ' + r.day + ' · ' + r.n + ' דגים · ' + fmtMoney(r.value)]];
    out.push(sec('השיאים שלך'), h('div', { class: 'ph-card' }, rows.map(([k, label, text]) => h('div', { class: 'fj-row' }, h('span', { class: 'l', text: label }), h('span', { class: 'v', text: R[k] ? text(R[k]) : '—' })))));
    return out;
  }
  function noteTab(j) {
    if (!j.notebook) return [h('div', { class: 'ph-card', text: 'אומרים שלדייג הוותיק מהמרינה יש מחברת. אולי יום אחד הוא יראה אותה.' })];
    return [h('div', { class: 'fj-page' }, h('b', { class: 'fj-title', text: 'המחברת של נסים אלמליח' }), j.notebook.map((q) => h('p', {}, h('b', { text: q.name + ' — ' }), q.text)), h('p', { class: 'fj-sign', text: '"מי שמחכה, חוזר עם דג." — נסים' }))];
  }

  function view(v) {
    if (v && v.tab) { tab = v.tab; v.tab = null; } // "הדברים שלי": ישר לרישיונות / להישגים
    const j = J();
    if (!j) return empty();
    const tabs = [['species', 'מינים'], ['prize', 'פרסים'], ['lic', 'רישיונות'], ['ach', 'הישגים'], ...(j.notebook ? [['note', 'המחברת']] : [])];
    if (!tabs.some((q) => q[0] === tab)) tab = 'species';
    const body = tab === 'prize' ? prizeTab(j) : tab === 'lic' ? licTab(j) : tab === 'ach' ? achTab(j) : tab === 'note' ? noteTab(j) : speciesTab(j);
    return [chips(tab, tabs, (v) => { tab = v; }, 't'), ...body];
  }

  function detail(v) {
    const j = J();
    const sp = j && j.species.find((q) => q.id === v.sid);
    if (!sp) return empty();
    const L = sp.log;
    const row = (icon, label, value) => h('div', { class: 'fj-row' }, iconEl(icon, 18, K.tok['tc-blue']), h('span', { class: 'l', text: label }), h('span', { class: 'v', text: value }));
    const price = (m, mult) => { const v = Math.max(8, Math.round(sp.value * mult * m)); return F('price', v) || v; };
    return [
      h('div', { class: 'fj-big' + (L ? '' : ' none') }, fishCanvas(sp, 300, 140, { silhouette: !L })),
      h('div', { class: 'ph-card fj-rec' },
        L ? [h('div', {}, h('b', {}, num(L.len)), h('small', { text: 'ס״מ — השיא שלך' })), h('div', {}, h('b', { text: L.kg >= 10 ? String(Math.round(L.kg)) : L.kg.toFixed(1) }), h('small', { text: 'ק״ג' })), h('div', {}, h('b', {}, num(L.n)), h('small', { text: 'פעמים' }))]
          : h('p', { class: 'mut', text: 'עוד לא תפסת את המין הזה.' })),
      h('div', { class: 'ph-card' },
        row('pin', 'איפה', sp.where),
        row('compass', 'מתי', sp.when),
        row('target', 'פיתיון', sp.bait),
        row('anchor', 'חכה', sp.rod > 1 ? 'מרמה ' + sp.rod + ' ומעלה' : 'כל חכה'),
        row('stats', 'אורך מצוי', sp.len + ' ס״מ'),
        row(sp.keep ? 'shop' : 'check', sp.keep ? 'שווי' : 'מענק', fmtMoney(price(0.8, 0.8)) + ' – ' + fmtMoney(price(1.48, 4)))),
      sp.keep ? null : h('div', { class: 'ph-card fj-note', text: 'תפוס ושחרר: מודדים, מצלמים ומחזירים למים. מכון חקר הים משלם מענק.' }),
    ];
  }

  return {
    views: { fish: view, fishsp: detail },
    onEvent(type) { if (onView() && (type.startsWith('fishing:') || type === 'money:changed')) K.refresh(); },
  };
}
