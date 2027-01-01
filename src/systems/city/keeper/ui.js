// "שומר האור" (r9-keeper) — המסך: שורת מצב קטנה, משפטים, חלון חידה, לוח הפעלה תחתון (כשהמצלמה קרובה לחפץ), וסימון המקומות.
// הכול עובד גם במקלדת בלבד: חצים — לעבור בין כפתורים · F או Enter — ללחוץ · 1–9 — ישר לכפתור (בלוח התחתון) · E או Esc — לסגור.
import { ESC } from '../../../shared/escape_state.js';
const FN = 'Rubik,Assistant,Heebo,"Arial Hebrew",Arial,sans-serif';
const CSS = `
.kpr,.kpr *{box-sizing:border-box}
.kpr{font-family:${FN};direction:rtl;color:#fff}
.kpr-hud{position:fixed;top:92px;left:50%;transform:translateX(-50%);z-index:44;display:flex;align-items:center;gap:14px;background:rgba(12,30,42,.88);border-radius:14px;padding:7px 16px;font-size:17px;font-weight:700;box-shadow:0 6px 22px rgba(0,0,0,.4);border-bottom:4px solid #f0b43c;white-space:nowrap}
.kpr-hud small{font-size:15px;color:#ffe58a;font-weight:700}.kpr-hud .pp{display:inline-flex;gap:4px;direction:rtl}.kpr-hud .pp i{width:13px;height:13px;border-radius:50%;border:2px solid #f0b43c;display:block}.kpr-hud .pp i.on{background:#f0b43c}.kpr-hud .pp i.b{border-radius:3px;transform:rotate(45deg);width:11px;height:11px;margin:1px 3px}
.kpr-hud kbd,.kpr-foot kbd{font:800 14px ${FN};background:rgba(255,255,255,.18);border-radius:6px;padding:2px 8px;margin-inline-start:2px}
.kpr-bag{display:inline-flex;gap:5px}.kpr-bag svg{width:32px;height:32px;background:rgba(255,255,255,.1);border-radius:8px;padding:2px}
.kpr-say{position:fixed;left:50%;top:146px;transform:translate(-50%,-10px);z-index:56;max-width:min(860px,calc(100vw - 60px));background:rgba(12,30,42,.94);border-radius:14px;padding:12px 22px;font-size:21px;font-weight:600;line-height:1.45;text-align:center;opacity:0;transition:opacity .2s,transform .2s;pointer-events:none;border-inline-start:6px solid #f0b43c}
.kpr-say.low{top:auto}.kpr-say.on{opacity:1;transform:translate(-50%,0)}.kpr-say b{color:#ffe58a;display:block;font-size:17px}
.kpr-veil{position:fixed;inset:0;z-index:54;background:rgba(3,9,14,.55);display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .18s}
.kpr-veil.on{opacity:1}
.kpr-box{width:min(900px,calc(100vw - 40px));max-height:calc(100vh - 40px);overflow:auto;background:#10283a;border-radius:18px;border-top:7px solid #f0b43c;box-shadow:0 20px 60px rgba(0,0,0,.6);padding:16px 24px 18px;font-size:19px;line-height:1.5}
.kpr-box h2{margin:0 0 6px;font-size:27px;font-weight:900}.kpr-box h2 span{font-size:15px;font-weight:700;background:#1d4256;border-radius:8px;padding:3px 10px;margin-inline-start:12px;color:#ffe58a;vertical-align:4px}
.kpr-box h3{margin:14px 0 4px;font-size:20px;color:#ffe58a}.kpr-box p{margin:6px 0}
.kpr .muted{color:#a9cbda;font-size:17px}
.kpr .row{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin:10px 0}
.kpr button{font:700 18px ${FN};color:#fff;background:#1d4256;border:2px solid rgba(255,255,255,.2);border-radius:12px;padding:9px 18px;cursor:pointer;line-height:1.2}
.kpr button:hover{background:#28566f}.kpr button.gold{background:#f0b43c;color:#1d2a30;border-color:#ffe08a}
.kpr button.on{background:#f0b43c;color:#1d2a30}.kpr button[disabled]{opacity:.45;cursor:default}
.kpr button.sel,.kpr button:focus{outline:4px solid #ffe58a;outline-offset:2px}
.kpr-box.shake{animation:kprS .32s}@keyframes kprS{25%{transform:translateX(-9px)}50%{transform:translateX(8px)}75%{transform:translateX(-5px)}}
.kpr-foot{margin-top:12px;padding-top:10px;border-top:1px solid rgba(255,255,255,.15);font-size:16px;color:#a9cbda;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between}
.kpr-hints ol{margin:6px 0;padding-inline-start:0;list-style:none}.kpr-hints li{background:#17384d;border-radius:10px;padding:7px 14px;margin:5px 0;font-size:18px;color:#fff}
.kpr-done{position:fixed;left:50%;top:40%;transform:translate(-50%,-50%) rotate(-4deg) scale(1.5);z-index:58;font:900 54px ${FN};color:#1d2a30;background:#f0b43c;border-radius:18px;padding:8px 40px;opacity:0;transition:all .22s;pointer-events:none;box-shadow:0 14px 50px rgba(0,0,0,.5)}
.kpr-done.on{opacity:1;transform:translate(-50%,-50%) rotate(-4deg) scale(1)}
.kpr-ops{position:fixed;left:50%;bottom:24px;transform:translate(-50%,20px);z-index:53;width:min(980px,calc(100vw - 60px));background:rgba(12,30,42,.94);border-radius:16px;border-top:6px solid #f0b43c;box-shadow:0 10px 36px rgba(0,0,0,.45);padding:9px 16px 8px;opacity:0;transition:opacity .2s,transform .2s}
.kpr-ops.on{opacity:1;transform:translate(-50%,0)}
.kpr-ops .h{display:flex;gap:14px;align-items:baseline}.kpr-ops .h b{font-size:22px;font-weight:900}.kpr-ops .h span{font-size:18px;color:#cfeaf6;font-weight:600}
.kpr-ops .b{display:flex;gap:8px;margin:8px 0}.kpr-ops .b button{flex:1 1 0;min-width:0;padding:9px 6px}.kpr-ops .b button i{font-style:normal;font-size:14px;background:rgba(0,0,0,.25);border-radius:6px;padding:1px 7px;margin-inline-end:7px}
.kpr-dot{position:fixed;z-index:43;transform:translate(-50%,-50%);font:700 16px ${FN};color:#1d2a30;background:#ffe58a;border-radius:10px;padding:3px 10px;pointer-events:none;box-shadow:0 0 22px 6px rgba(255,220,120,.6);white-space:nowrap}
.kpr-shade{position:fixed;inset:0;z-index:52;background:#04090d;opacity:0;transition:opacity .5s;pointer-events:none;display:flex;align-items:center;justify-content:center;text-align:center;font:800 32px/1.5 ${FN};color:#ffe9b0;direction:rtl;padding:0 10vw}
.kpr-shade.on{opacity:1}
.kpr table.grid{border-collapse:collapse;margin:8px auto;direction:ltr}.kpr table.grid td{border:1px solid #4d7488;width:44px;height:44px;text-align:center;padding:0}
@media (max-height:640px){.kpr-box{font-size:17px;padding:12px 18px}.kpr-say{font-size:18px}}`;
export const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const el = (cls, html, tag = 'div') => { const e = document.createElement(tag); e.className = 'kpr ' + cls; if (html != null) e.innerHTML = html; return e; };

export function createUi({ onKey, sfx }) {
  let style = document.getElementById('kpr-css'); if (!style) { style = document.createElement('style'); style.id = 'kpr-css'; style.textContent = CSS; document.head.append(style); }
  const live = new Set(), add = (e) => { document.body.append(e); live.add(e); return e; }, drop = (e) => { live.delete(e); e.remove(); };
  const hud = add(el('kpr-hud', '')), say = add(el('kpr-say', '')), done = add(el('kpr-done', 'נפתר!')), shade = add(el('kpr-shade', ''));
  hud.style.display = 'none'; let hudKey = '', sayT = 0, doneT = 0, modal = null, ops = null, dots = [], dead = false;

  // ---------- מקלדת: רק כשחלון או לוח פתוחים; שאר המשחק לא מקבל אותם ----------
  const buttons = (root) => [...root.querySelectorAll('button:not([disabled])')].filter((b) => b.offsetParent !== null || b.getClientRects().length);
  function move(root, dx, dy) {
    const L = buttons(root); if (!L.length) return; const cur = L.find((b) => b.classList.contains('sel')) || null; if (!cur) { select(root, L[0]); return; }
    const c = cur.getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2; let best = null, bd = 1e9;
    for (const b of L) { if (b === cur) continue; const r = b.getBoundingClientRect(), x = r.left + r.width / 2 - cx, y = r.top + r.height / 2 - cy, a = x * dx + y * dy, o = Math.abs(x * dy) + Math.abs(y * dx); if (a < 4) continue; const d = a + o * 2.4; if (d < bd) { bd = d; best = b; } }
    if (best) select(root, best);
  }
  function select(root, b) { for (const q of root.querySelectorAll('.sel')) q.classList.remove('sel'); if (b) { b.classList.add('sel'); b.scrollIntoView({ block: 'nearest' }); } }
  // אחרי ציור מחדש של החידה הכפתור הנבחר נשאר אותו כפתור (לפי ה-data שלו)
  const keyOf = (b) => (b ? JSON.stringify(b.dataset) + (b.id || '') : '');
  function press(root) { const b = root.querySelector('button.sel'); if (!b) { move(root, 0, 1); return; } const k = keyOf(b), i = buttons(root).indexOf(b); b.click(); if (!root.isConnected) return; if (!root.querySelector('button.sel')) { const L = buttons(root), n = L.find((q) => keyOf(q) === k) || L[Math.min(i, L.length - 1)]; if (n) select(root, n); } }
  function key(e) {
    if (dead) return; const top = modal || ops;
    if (!top) { if (onKey(e)) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    const c = e.code, t = e.target && e.target.tagName; if (t === 'INPUT') return;
    if (e.ctrlKey || e.altKey || e.metaKey || /^F\d/.test(c)) return; // צילום מסך, מסך מלא
    e.preventDefault(); e.stopImmediatePropagation();
    if (c === 'Escape' || c === 'KeyE') { if (!e.repeat && !top.stay) top.close(); return; }
    if (c === 'ArrowUp' || c === 'KeyW') return move(top.root, 0, -1); if (c === 'ArrowDown' || c === 'KeyS') return move(top.root, 0, 1);
    if (c === 'ArrowLeft' || c === 'KeyA') return move(top.root, -1, 0); if (c === 'ArrowRight' || c === 'KeyD') return move(top.root, 1, 0);
    if (e.repeat) return; if (c === 'KeyF' || c === 'Enter' || c === 'Space') return press(top.root);
    if (c === 'KeyT' && top.hint) return top.hint();
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(c); if (n && top === ops) { const L = buttons(top.root), b = L[+n[1] - 1]; if (b) { select(top.root, b); press(top.root); } }
  }
  window.addEventListener('keydown', key, true); ESC.key = key; // הממשק של המשחק מאזין לפנינו, ושואל את ESC.key

  const U = {
    get open() { return !!(modal || ops); }, get modal() { return modal; }, get ops() { return ops; },
    hud(html) { hud.style.display = html ? '' : 'none'; if (html !== hudKey) { hudKey = html; hud.innerHTML = html || ''; } },
    /** low — ההודעה למטה: כשהדבר החשוב נמצא למעלה (גלגלים, תוף), ובמרפסת */
    low: false, deck: false,
    say(text, who, long) { if (!text) return; const lo = U.low || U.deck, pan = lo && document.querySelector('.kpr-ops.on'); say.classList.toggle('low', lo); say.style.bottom = lo ? `${pan ? Math.round(innerHeight - pan.getBoundingClientRect().top) + 12 : 176}px` : ''; say.innerHTML = (who ? `<b>${esc(who)}</b>` : '') + esc(text); say.classList.add('on'); clearTimeout(sayT); const off = () => { if (U.talking && U.talking()) { sayT = setTimeout(off, 250); return; } say.classList.remove('on'); }; /* ההקלטה עוד מדברת — הכתובית נשארת */ sayT = setTimeout(off, Math.max(3800, text.length * 78) + (long ? 3000 : 0)); U.last = text; },
    hush() { clearTimeout(sayT); say.classList.remove('on'); },
    stamp(t = 'נפתר!') { done.textContent = t; done.classList.add('on'); clearTimeout(doneT); doneT = setTimeout(() => done.classList.remove('on'), 1250); },
    /** חלון: {title, tag, html, foot, stay (בלי סגירה), onClose, onClick(button, body)} → {body, foot, close, shake} */
    window(o) {
      if (modal) modal.close(true); U.hush(); done.classList.remove('on');
      const root = el('kpr-veil', ''), box = document.createElement('div'); box.className = 'kpr-box'; box.dataset.keeper = o.id || 'window';
      box.innerHTML = `<h2>${esc(o.title || '')}${o.tag ? `<span>${esc(o.tag)}</span>` : ''}</h2><div class="bd"></div><div class="ft"></div>`; root.append(box); add(root);
      const body = box.querySelector('.bd'), foot = box.querySelector('.ft'); body.innerHTML = o.html || ''; foot.innerHTML = o.foot || '';
      const M = modal = { root: box, body, foot, stay: !!o.stay, hint: o.hint, id: o.id, close(quiet) { if (modal !== M) return; modal = null; root.classList.remove('on'); live.delete(root); setTimeout(() => root.remove(), 200); if (o.onClose) o.onClose(!!quiet); }, shake() { box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake'); } };
      box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; b.blur(); if (b.dataset.close != null) { M.close(); return; } if (o.onClick) o.onClick(b, body); });
      void root.offsetWidth; root.classList.add('on'); const f = body.querySelector('button') || foot.querySelector('button'); if (f) select(box, f); return M;
    },
    /** לוח תחתון כשהמצלמה קרובה לחפץ: {title, status() → טקסט, buttons() → [{id, label, on?}], press(id), onClose, stay} */
    panel(o) {
      if (ops) ops.close(true); done.classList.remove('on'); const root = el('kpr-ops', '<div class="h"><b></b><span></span></div><div class="b"></div><div class="kpr-foot"><span>◄ ► לבחור · F ללחוץ · 1–9 ישר לכפתור</span><span>T רמז · E לחזור</span></div>'); add(root);
      root.querySelector('b').textContent = o.title; const st = root.querySelector('.h span'), row = root.querySelector('.b'); let last = '';
      const P = ops = { root, hint: o.hint, stay: false, close(quiet) { if (ops !== P) return; ops = null; root.classList.remove('on'); live.delete(root); setTimeout(() => root.remove(), 220); if (o.onClose) o.onClose(!!quiet); },
        draw() { if (ops !== P) return; const s = o.status ? o.status() || '' : ''; if (st.textContent !== s) st.textContent = s; const L = o.buttons(), k = JSON.stringify(L); if (k === last) return; last = k; const sel = row.querySelector('.sel'), id = sel && sel.dataset.id; row.innerHTML = L.map((b, i) => `<button type="button" data-id="${esc(b.id)}" class="${b.on ? 'on' : ''}"${b.off ? ' disabled' : ''}><i>${i + 1}</i>${esc(b.label)}</button>`).join(''); const n = [...row.children].find((b) => b.dataset.id === id && !b.disabled) || row.querySelector('button:not([disabled])'); if (n) select(row, n); } };
      row.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !b.disabled) { b.blur(); o.press(b.dataset.id); P.draw(); } });
      P.draw(); void root.offsetWidth; root.classList.add('on'); return P;
    },
    /** סימון המקומות (פנס ההבזק): list = [{text, xy() → [x, y] | null}] */
    dots(list, sec = 7) { for (const d of dots) drop(d.e); dots = list.map((q) => ({ q, e: add(el('kpr-dot', esc(q.text))) })); clearTimeout(U.dT); if (list.length) U.dT = setTimeout(() => U.dots([]), sec * 1000); },
    frame() { for (const d of dots) { const p = d.q.xy(); d.e.style.display = p ? '' : 'none'; if (p) { d.e.style.left = p[0] + 'px'; d.e.style.top = p[1] + 'px'; } } },
    shade(on, text = '') { if (on || text) shade.innerHTML = text; shade.classList.toggle('on', !!on); },
    closeAll() { if (modal) modal.close(true); if (ops) ops.close(true); },
    dispose() { dead = true; window.removeEventListener('keydown', key, true); if (ESC.key === key) ESC.key = null; modal = ops = null; clearTimeout(sayT); clearTimeout(doneT); clearTimeout(U.dT); for (const e of live) e.remove(); live.clear(); dots = []; },
  };
  void sfx; return U;
}
