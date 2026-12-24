// המסך של הדיג: הוראה אחת בכל רגע (המקש ומה הוא עושה), מד אחד (כוח ההטלה או מתח החוט), הציוד, וכרטיס התפיסה.
// ה-DOM מתעדכן רק כשהערך משתנה. גם הדיג מהסירה (sea/*) משתמש בו: api.hud() אחרי api.load().
//   hud.show(on) · hud.say(key, text, sub, {alert, red, down}) · hud.options([[key, text]…] | null) — בחירה אחרי תפיסה · hud.gauge(null | 'pow' | 'fight', 0..1) · hud.info(left, right)
//   hud.gear({rod, bait, n, reuse, canRod, canBait} | null) · hud.card(fish | null) · hud.setKeys([[key, text, alert]]) · hud.keys()
import './hud.css';

const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const num = (n) => new Intl.NumberFormat('he-IL').format(n);

export function createHud(parent, { kgText }) {
  const key = el('kbd'), txt = el('span'), sub = el('small'), doIt = el('div', 'fh-do', key, el('div', '', txt, sub)), opts = el('div', 'fh-opts fh-hide');
  const fill = el('i'), meter = el('div', 'fh-gauge', fill, el('b')), left = el('span'), right = el('span', 'fh-side'), row = el('div', 'fh-row', left, right);
  const gear = el('div', 'fh-gear'), box = el('div', 'fh-box', row, meter, doIt, opts, gear), card = el('div', 'fh-card'), root = el('div', 'fishhud', box, card);
  parent.appendChild(root);
  let on = false, keys = null;
  const last = {};
  const put = (k, v, fn) => { if (last[k] === v) return; last[k] = v; fn(v); };

  return {
    root,
    show(v) { on = !!v; root.classList.toggle('on', on); if (!on) { keys = null; card.classList.remove('on'); } },
    say(k, text, small = '', o = {}) {
      put('key', k || '', (v) => { key.textContent = v; key.classList.toggle('fh-hide', !v); });
      put('txt', text || '', (v) => { txt.textContent = v; doIt.classList.toggle('fh-hide', !v); });
      put('sub', small, (v) => { sub.textContent = v; sub.classList.toggle('fh-hide', !v); });
      put('alert', !!o.alert, (v) => root.classList.toggle('alert', v));
      put('red', !!o.red, (v) => root.classList.toggle('red', v));
      put('down', !!o.down, (v) => key.classList.toggle('down', v));
    },
    options(L, title = '') { put('opts', L ? title + JSON.stringify(L) : '', (v) => { opts.classList.toggle('fh-hide', !v); opts.replaceChildren(...(v ? [el('h4', '', title), ...L.map(([k, t], i) => el('div', i ? '' : 'first', el('kbd', '', k), t))] : [])); }); },
    gauge(kind, k = 0) {
      put('bk', kind || '', (v) => { meter.classList.toggle('fh-hide', !v); meter.classList.toggle('pow', v === 'pow'); });
      if (!kind) return;
      const q = Math.round(Math.min(1, Math.max(0, kind === 'fight' ? k * 0.8 : k)) * 200) / 200;
      put('bv', q, (v) => { fill.style.transform = `scaleX(${v})`; });
      put('bt', kind === 'fight' ? (k > 0.92 ? 2 : k > 0.7 ? 1 : 0) : 0, (v) => { meter.classList.toggle('t1', v === 1); meter.classList.toggle('t2', v === 2); });
    },
    info(a = '', b = '') { put('ia', a, (v) => { left.textContent = v; }); put('ib', b, (v) => { right.textContent = v; }); put('ir', !!(a || b), (v) => row.classList.toggle('fh-hide', !v)); },
    gear(g) {
      put('gear', g ? JSON.stringify(g) : '', () => {
        gear.classList.toggle('fh-hide', !g);
        if (!g) { gear.replaceChildren(); return; }
        const chip = (t, k, low) => el('span', 'fh-chip' + (low ? ' low' : ''), ...(k ? [el('kbd', '', k)] : []), t);
        gear.replaceChildren(chip(g.bait ? (g.reuse ? g.bait : `${g.bait} · ${g.n}`) : 'אין פיתיון', g.canBait ? 'C' : '', !g.bait || (!g.reuse && g.n < 3)), chip(g.rod, g.canRod ? 'Q' : ''));
      });
    },
    // c: מה ש-api.land החזיר, ועוד sizeName
    card(c) {
      if (!c) { card.classList.remove('on'); return; }
      const dl = el('dl'), add = (a, b) => dl.append(el('dt', '', a), el('dd', '', b));
      add('אורך', `${c.len} ס״מ`); add('משקל', kgText(c.kg)); add(c.keep ? 'שווי' : 'מענק', `₪${num(c.value)}`);
      card.className = 'fh-card s' + c.size;
      const kids = [el('h4', '', c.name), el('div', 'sz', `${c.sizeName}${c.first ? ' · תפיסה ראשונה של המין' : ''}`), dl];
      if (c.record && !c.first) kids.push(el('div', 'rec', 'שיא אישי חדש!'));
      if (c.value >= 600 || c.size === 3) kids.push(el('div', 'rec big', c.value >= 600 ? 'תפיסה ענקית! שווה כמו כמה משלוחים' : 'דג בגודל שיא!'));
      if (!c.keep) kids.push(el('div', 'note', 'תפוס ושחרר: מדדנו, צילמנו, והוא חוזר למים. המענק ממכון חקר הים.'));
      card.replaceChildren(...kids);
      void card.offsetWidth;
      card.classList.add('on');
    },
    setKeys(k) { keys = k; },
    keys: () => (on ? keys : null),
    text: () => ({ key: last.key, text: last.txt, sub: last.sub, options: last.opts || null, card: card.classList.contains('on') ? card.textContent : null }),
    dispose() { root.remove(); },
  };
}
