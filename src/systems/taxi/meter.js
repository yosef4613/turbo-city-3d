// הלוח בזמן הנסיעה: לאן, כמה נשאר, כמה המונה מראה, ושני כפתורים — "להגיע עכשיו" ו"לעצור כאן". עובד גם בלחיצת עכבר
import './meter.css';
import { h, num } from '../ui/dom.js';
import { iconEl } from '../ui/icons.js';

export function createMeter({ ctx, arrive, stop }) {
  let E = null, on = false, last = '', free = false;
  function build() {
    const key = (t) => h('span', { class: 'keycap', text: t }), btn = (cls, k, fn, ...kids) => h('button', { type: 'button', class: 'txm-b tc-interactive ' + cls, on: { click: (e) => { e.currentTarget.blur(); fn(); } } }, key(k), ...kids);
    E = { to: h('b'), left: h('span', { class: 'lf' }), bar: h('i'), cab: h('u', null, iconEl('taxi', 22, '#171204', 'ico', 2.2)), pay: h('strong'), nowP: h('small'), stopT: h('span', { text: 'לעצור כאן' }) };
    E.stop = btn('st', 'E', stop, E.stopT); E.root = h('div', { class: 'txm glass' }, h('div', { class: 'txm-band' }),
      h('div', { class: 'txm-in' }, h('div', { class: 'txm-top' }, h('div', { class: 'to' }, h('small', { text: 'בדרך אל' }), E.to), E.left, h('div', { class: 'mt' }, h('small', { text: 'המונה' }), E.pay)),
        h('div', { class: 'txm-bar' }, h('div', { class: 'trk' }, E.bar), E.cab), h('div', { class: 'txm-acts' }, btn('go', 'F', arrive, h('span', { text: 'להגיע עכשיו' }), E.nowP), E.stop)));
    (ctx.el.hud.querySelector('.tcui') || ctx.el.hud).append(E.root);
  }
  return {
    show(o) { if (!E) build(); on = true; free = !!o.free; last = ''; E.to.textContent = o.name; E.root.classList.add('on'); this.set({ k: 0, left: '', pay: 0, now: null, stop: false }); },
    set(o) {
      if (!on) return; const s = JSON.stringify(o); if (s === last) return; last = s;
      if (o.k != null) { E.bar.style.transform = `scaleX(${o.k.toFixed(3)})`; E.cab.style.insetInlineStart = (o.k * 100).toFixed(1) + '%'; }
      if (o.left) E.left.textContent = 'עוד ' + o.left; if (o.pay != null) E.pay.replaceChildren(free ? 'חינם' : num('₪' + o.pay)); if (o.now != null) E.nowP.replaceChildren(free ? '' : num('₪' + o.now));
      if (o.stop != null) { E.stop.classList.toggle('on', o.stop); E.stopT.textContent = o.stop ? 'עוצרים בצד…' : 'לעצור כאן'; }
    },
    hide() { if (!on) return; on = false; E.root.classList.remove('on'); },
  };
}
