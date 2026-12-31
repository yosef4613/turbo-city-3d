// החלון של החדר: חידה, מסמך, פנקס והודעות גדולות. נפתח מעל הקרון דרך ui.screen. חצים או WASD עוברים בין מה שאפשר ללחוץ עליו, F לוחץ,
// H — רמז, E — סוגר; ובעכבר לוחצים ישר. עובד גם על ציור (SVG): המסגרת הזהובה עוקבת אחרי מה שמסומן.
import './express.css';

const WASD = { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' }, DIR = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const PICK = 'button,[data-t],[role="button"],.c4-star,[data-pan],[data-pw],a[href],input';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** ui — ה-api של הממשק · defs — הגדרות הציור המשותפות (SVG) */
export function createPanel(ui, defs) {
  let W = null;
  const mk = (cls, html) => { const e = document.createElement('div'); e.className = cls; if (html != null) e.innerHTML = html; return e; };
  function open(o) { // {title, kind, cls, foot(): html, onClose(reason), hint(), free: אי אפשר לסגור ב-E}
    if (W) close('replace');
    const root = mk('esx'), art = mk('esx-defs', `<svg width="0" height="0" aria-hidden="true">${defs}</svg>`), box = mk('esx-box' + (o.cls ? ' ' + o.cls : '')), head = mk('esx-head'), body = mk('esx-body'), msg = mk('esx-msg'), foot = mk('esx-foot'), ring = mk('esx-ring');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
    if (o.title) { head.innerHTML = `<h2>${esc(o.title)}</h2>${o.kind ? `<span class="esx-kind ${o.kind}">${o.kind === 'main' ? 'חידת חובה' : 'אתגר בונוס'}</span>` : ''}${o.free ? '' : '<button type="button" class="esx-x" data-close><kbd>E</kbd>לסגור</button>'}`; box.append(head); }
    box.append(body, msg, foot); root.append(art, box, ring);
    const me = (W = { o, root, box, body, msg, foot, ring, cur: null, cursor: null, raf: 0, t: 0, done: false, clean: null }); me.setFoot = () => { foot.innerHTML = o.foot ? o.foot() : ''; };
    me.win = ui.screen({ el: root, key: (c, e) => key(c, e), see: true, onClose: () => { if (W === me) finish('closed'); } }); me.setFoot();
    root.addEventListener('click', (e) => { const c = e.target.closest('[data-close]'); if (c) close('x'); else if (e.target.closest('[data-hint]')) hint(); }); root.addEventListener('pointerdown', (e) => { me.mouse = true; me.cur = null; me.cursor = null; void e; });
    const loop = () => { if (W !== me) return; me.raf = requestAnimationFrame(loop); paint(); }; loop();
    return me;
  }
  function finish(why) { const w = W; if (!w || w.done) return; w.done = true; W = null; cancelAnimationFrame(w.raf); if (w.clean) { try { w.clean(); } catch (e) { console.warn(e); } } if (w.o.onClose) w.o.onClose(why); }
  function close(why) { const w = W; if (!w) return; if (w.o.free && why === 'x') return; finish(why); w.win && w.win.close(); }
  function hint() { if (W && W.o.hint) { W.o.hint(); W.setFoot(); say('', ''); } }
  const items = () => (W ? [...W.root.querySelectorAll(PICK)].filter((e) => { if (e.disabled || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; }) : []);
  const rectOf = (e) => (e.querySelector(':scope > .c1-ed') || e).getBoundingClientRect(); // קטע של תמונה חתוכה: המסגרת שלו, לא כל התמונה
  const mid = (e) => { const r = rectOf(e); return [r.left + r.width / 2, r.top + r.height / 2, r]; };
  const focus = (el) => { if (!W) return; W.cur = el || null; W.cursor = null; W.mouse = false; if (el && el.scrollIntoView && el.closest('.esx-body')) el.scrollIntoView({ block: 'nearest' }); };
  function move(dx, dy) {
    const free = W.body.querySelectorAll('.c4-pic'); // ציור שמחפשים בו: כוונת חופשית
    if (free.length) {
      const a = free[0].getBoundingClientRect(), b = free[free.length - 1].getBoundingClientRect(), x0 = Math.min(a.left, b.left), x1 = Math.max(a.right, b.right), y0 = Math.min(a.top, b.top), y1 = Math.max(a.bottom, b.bottom);
      const c = W.cursor || { x: a.left + a.width / 2, y: a.top + a.height / 2 }, st = a.width / 22; W.cursor = { x: Math.max(x0 + 4, Math.min(x1 - 4, c.x + dx * st)), y: Math.max(y0 + 4, Math.min(y1 - 4, c.y + dy * st)) }; W.cur = null; W.mouse = false; return;
    }
    const all = items(); if (!all.length) return; if (!W.cur || !all.includes(W.cur)) { focus(first(all)); return; }
    const [ax, ay, a] = mid(W.cur); let best = null, bd = 1e9;
    for (const e of all) { if (e === W.cur) continue; const [bx, by, b] = mid(e), vx = bx - ax, vy = by - ay, al = vx * dx + vy * dy; if (al <= Math.max(2, 0.3 * (dy ? Math.min(a.height, b.height) : Math.min(a.width, b.width)))) continue; const ac = Math.abs(vx * dy - vy * dx), gap = Math.max(0, ac - (dy ? a.width + b.width : a.height + b.height) / 2), d = al + gap * 2.2 + Math.min(ac, 60) * 0.25; if (d < bd) { bd = d; best = e; } }
    if (best) focus(best);
  }
  const first = (all) => all.find((e) => e.closest('.esx-body')) || all.find((e) => !e.matches('[data-close]')) || all[0];
  function press() {
    if (W.cursor) { const t = document.elementsFromPoint(W.cursor.x, W.cursor.y).find((e) => W.body.contains(e)); if (t) t.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: W.cursor.x, clientY: W.cursor.y })); return; }
    const all = items(); if (!W.cur || !all.includes(W.cur)) { focus(first(all)); return; }
    const el = W.cur, [x, y] = mid(el); if (el instanceof HTMLElement) el.click(); else el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y }));
  }
  function key(code, e) {
    if (!W || (e && (e.ctrlKey || e.metaKey || e.altKey))) return false; if (performance.now() - (W.at || (W.at = performance.now())) < 0) return true;
    if (code === 'KeyE' || code === 'Escape') { if (!e.repeat) close('x'); return true; }
    if (code === 'KeyH') { if (!e.repeat) hint(); return true; }
    const d = DIR[WASD[code] || code]; if (d) { move(...d); return true; }
    if (code === 'KeyF' || code === 'Enter' || code === 'Space' || code === 'NumpadEnter') { if (!e.repeat) press(); return true; }
    if (/^(Digit|Numpad)\d$|^Backspace$/.test(code)) { const t = W.body.querySelector('[data-digits]') || W.body, q = new KeyboardEvent('keydown', { key: code === 'Backspace' ? 'Backspace' : code.slice(-1), bubbles: false }); q._pass = true; t.dispatchEvent(q); return true; }
    return !/^F\d+$/.test(code);
  }
  function paint() {
    const w = W; if (!w) return; if (w.cur && !w.cur.isConnected) { const id = w.curKey, all = items(); w.cur = (id && all.find((e) => keyOf(e) === id)) || null; }
    if (w.cur) w.curKey = keyOf(w.cur); let r = null; if (w.cursor) r = { left: w.cursor.x - 15, top: w.cursor.y - 15, width: 30, height: 30 }; else if (w.cur) r = rectOf(w.cur); const s = w.ring.style;
    if (!r || w.mouse) { if (s.opacity !== '0') s.opacity = '0'; return; } const b = w.root.getBoundingClientRect(), k = b.width / (w.root.offsetWidth || b.width) || 1; s.opacity = '1'; s.borderRadius = w.cursor ? '50%' : '10px'; s.transform = `translate(${(r.left - b.left) / k - 5}px,${(r.top - b.top) / k - 5}px)`; s.width = r.width / k + 10 + 'px'; s.height = r.height / k + 10 + 'px';
  }
  const keyOf = (e) => e.dataset ? [e.dataset.t, e.dataset.d, e.dataset.s, e.dataset.i, e.dataset.k, e.dataset.a, e.id, e.getAttribute('aria-label')].join('|') : '';
  function say(text, cls) { if (!W) return false; W.msg.textContent = text || ''; W.msg.className = 'esx-msg' + (text ? ' on' : '') + (cls ? ' ' + cls : ''); return true; }
  return {
    open, close, say, focus: (el) => focus(el || first(items())), get on() { return !!W; }, get body() { return W && W.body; }, get box() { return W && W.box; }, get win() { return W; },
    shake() { if (!W) return; W.box.classList.remove('shake'); void W.box.offsetWidth; W.box.classList.add('shake'); },
    stamp() { if (W) W.body.append(mk('esx-stamp', '<span>נפתר!</span>')); },
    /** הודעה גדולה עם כפתורים (data-v): Promise של מה שנבחר */
    dialog(html, cls = '') { return new Promise((res) => { const w = open({ cls: 'dlg ' + cls, free: true, onClose: () => res(w.answer) }); w.body.innerHTML = html; w.body.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; w.answer = b.dataset.v; close('pick'); }); requestAnimationFrame(() => { if (W === w) focus(w.body.querySelector('[data-v]')); }); }); },
  };
}
