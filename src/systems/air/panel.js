// מסך הכלי: שם, נתונים, צבעים, סמל ומחיר — כרטיס בצד שמאל, והכלי האמיתי נשאר באמצע המסך. מקלדת: ↑ ↓ שורה, ← → בחירה, F לבצע, E לסגור. וגם עכבר.
// openPanel({ title, sub, desc, stats: [{name, v 0..1, text}], rows: [{id, kind:'swatch'|'pick'|'button', label, options, value, primary, off, note}], onChange(id, value), onRun(id), onClose() })
//   → { step(input), set(patch), close(), state() }
import './air.css';
const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
export function openPanel(o, root = document.body) {
  let q = { ...o }, sel = 0, closed = false; const el = h('div', 'airp'); el.dir = 'rtl'; el.dataset.air = 'panel'; root.appendChild(el);
  const hud = document.querySelector('.tcui'); if (hud) hud.classList.add('airp-on'); // מה שמתחת לכרטיס (רדיו, מקשים, מפה) מוסתר עד שהוא נסגר
  const live = () => q.rows.filter((r) => !r.hide);
  const clampSel = () => { const L = live(); sel = Math.max(0, Math.min(L.length - 1, sel)); };
  function change(r, d, abs) { const n = r.options.length, i = r.options.findIndex((x) => x.id === r.value), k = abs != null ? abs : (i + d + n) % n; if (r.options[k] && r.options[k].id !== r.value) { r.value = r.options[k].id; if (q.onChange) q.onChange(r.id, r.value); draw(); } }
  function run(r) { if (!r) return; if (r.kind !== 'button') { const b = live().find((x) => x.primary && !x.off); if (b) { sel = live().indexOf(b); draw(); } return; } if (r.off) { if (q.onOff) q.onOff(r.off); return; } if (q.onRun) q.onRun(r.id); }
  function draw() {
    if (closed) return; clampSel(); el.textContent = '';
    const head = h('div', 'airp-h'); head.append(h('div', 'airp-k', q.sub || ''), h('div', 'airp-t', q.title)); el.append(head); if (q.desc) el.append(h('div', 'airp-d', q.desc));
    if (q.stats) { const s = h('div', 'airp-s'); for (const t of q.stats) { const r = h('div', 'airp-sr'), b = h('i'), f = h('u'); f.style.width = Math.round(t.v * 100) + '%'; b.append(f); r.append(h('span', '', t.name), b, h('b', '', t.text)); s.append(r); } el.append(s); }
    live().forEach((r, i) => {
      const on = i === sel, row = h('div', 'airp-r ' + r.kind + (on ? ' on' : '') + (r.off ? ' off' : '') + (r.primary ? ' pri' : '')); row.dataset.id = r.id; row.onpointerenter = () => { if (sel !== i && !closed) { sel = i; for (const x of el.querySelectorAll('.airp-r')) x.classList.toggle('on', x === row); } };
      if (r.kind === 'button') { row.append(h('span', '', r.label)); if (r.note || r.off) row.append(h('small', '', r.off || r.note)); row.onclick = () => run(r); }
      else {
        const cur = r.options.find((x) => x.id === r.value); const l = h('div', 'airp-l'); l.append(h('span', '', r.label), h('b', '', cur ? cur.name : '')); row.append(l); const w = h('div', 'airp-o');
        r.options.forEach((x, k) => { const c = h('button', x.id === r.value ? 'cur' : '', r.kind === 'swatch' ? null : x.name); c.tabIndex = -1; c.title = x.name; if (r.kind === 'swatch') c.style.background = x.hex; c.onclick = (e) => { e.stopPropagation(); sel = i; change(r, 0, k); }; w.append(c); }); row.append(w);
      }
      el.append(row);
    });
    el.append(h('div', 'airp-f', q.foot || '↑ ↓ לעבור · ← → לבחור · F לאשר · E לסגור'));
  }
  draw(); requestAnimationFrame(() => el.classList.add('in')); setTimeout(() => el.classList.add('in'), 60);
  return {
    step(I) {
      if (closed) return; const P = (a) => { if (I.pressed(a)) { I.consume(a); return true; } return false; }, r = live()[sel];
      if (P('up')) { sel = (sel - 1 + live().length) % live().length; draw(); } if (P('down')) { sel = (sel + 1) % live().length; draw(); }
      if (r && r.options) { if (P('left')) change(r, 1); if (P('right')) change(r, -1); } // עברית: הרשימה מימין לשמאל
      if (P('action')) run(live()[sel]); else if (P('use')) this.close();
    },
    set(p) { q = { ...q, ...p }; draw(); }, row: (id) => q.rows.find((r) => r.id === id), focus(id) { const i = live().findIndex((r) => r.id === id); if (i >= 0) { sel = i; draw(); } },
    close() { if (closed) return; closed = true; if (hud) hud.classList.remove('airp-on'); el.classList.remove('in'); el.classList.add('out'); setTimeout(() => el.remove(), 220); if (q.onClose) q.onClose(); }, closed: () => closed,
    state: () => ({ title: q.title, sel: live()[sel] && live()[sel].id, rows: live().map((r) => ({ id: r.id, value: r.value, off: r.off || null, label: r.label })) }),
  };
}

/** תעודת רישיון: כרטיס שמופיע כמה שניות */
export function showCertificate({ name, stars, time, who = 'יוסף יהודה' }, sec = 7) {
  const el = h('div', 'airc'); el.dir = 'rtl'; el.dataset.air = 'cert'; const c = h('div', 'airc-c'); c.append(h('div', 'airc-k', 'טורבו אוויר · בית הספר לטיסה'), h('div', 'airc-t', 'רישיון ' + name), h('div', 'airc-n', who), h('div', 'airc-s', '★'.repeat(stars) + '☆'.repeat(3 - stars)), h('div', 'airc-d', `זמן: ${Math.floor(time / 60)}:${String(Math.round(time % 60)).padStart(2, '0')}`)); el.append(c); document.body.appendChild(el);
  setTimeout(() => el.classList.add('in'), 40); setTimeout(() => el.classList.remove('in'), sec * 1000); setTimeout(() => el.remove(), sec * 1000 + 500); return el;
}
/** פס המבחן למעלה: שלבים, זמן */
export function createBar() {
  const el = h('div', 'airb'); el.dir = 'rtl'; el.dataset.air = 'bar'; const t = h('b'), d = h('div', 'airb-d'), k = h('span'); el.append(k, d, t); document.body.appendChild(el); let key = '';
  return { set(name, i, n, left) { const s = left == null ? '' : `${Math.floor(left / 60)}:${String(Math.max(0, Math.floor(left % 60))).padStart(2, '0')}`, q = name + i + s; if (q === key) return; key = q; k.textContent = name; t.textContent = s; t.className = left != null && left < 30 ? 'low' : ''; d.textContent = ''; for (let j = 0; j < n; j++) d.append(h('i', j < i ? 'ok' : j === i ? 'cur' : '')); }, dispose() { el.remove(); } };
}
