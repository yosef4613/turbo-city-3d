// "סוד המבצר" — המנוע: חידות, תיק, פנקס, רמזים (השלישי עולה כוכב), ומקומות שעומדים לידם. בלי three.
// חידה: PUZ[id] = { id, zone, title, hints: [3], next(c), } · מקום: { id, a, b, y, r, text, sub, when, run(c) }
import { createUi, esc } from '../keeper/ui.js';
import { createSound } from '../keeper/sound.js';
import { MODES, SIG, TOTAL, NAME, ZONES } from './data.js';

export { esc };
const THEME = `.fs-on .kpr-hud,.fs-on .kpr-say,.fs-on .kpr-ops{background:rgba(38,26,16,.93);border-color:#3fb6b0}.fs-on .kpr-box{background:#2b1e13;border-top-color:#3fb6b0}.fs-on .kpr-hud .pp i{border-color:#3fb6b0}.fs-on .kpr-hud .pp i.on{background:#3fb6b0}
.fs-on .kpr button{background:#4a3421}.fs-on .kpr button:hover{background:#654830}.fs-on .kpr button.gold{background:#3fb6b0;border-color:#a8ece6;color:#10221f}.fs-on .kpr button.on{background:#3fb6b0;color:#10221f}.fs-on .kpr-box h2 span{background:#4a3421}.fs-on .kpr .muted,.fs-on .kpr-foot{color:#d9c4a4}.fs-on .kpr-hints li{background:#3b2a1a}.fs-on .kpr-done{background:#3fb6b0;color:#10221f}
.fs-focus .kpr-hud,.fs-map .kpr-hud,.fs-map .kpr-say{visibility:hidden}.fs-on .kpr button svg{display:block;margin:auto}.fs-grid{display:grid;gap:8px;justify-content:center;margin:8px auto;direction:ltr}.fs-grid button{padding:4px}.fs-tablet{background:#d9b98a;color:#3a2413;border-radius:10px;padding:8px 18px;margin:8px 0;font-weight:700;box-shadow:inset 0 0 0 3px #a97b4a}.fs-tablet p{margin:5px 0}`;
export const sigSvg = (s, size = 40, col = 'currentColor') => `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><path d="${SIG[s].d}" fill="none" stroke="${col}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const freshState = (mode) => ({ v: 1, mode, t: 0, solved: {}, bag: [], ls: {}, hint: {}, third: 0, eased: false, notes: [], marks: [], pos: null, seen: {}, done: false });

export function createEngine({ S, PUZ, ITEMS, spots, host }) {
  const snd = createSound(host.audio), wait = new Set(); let dead = false, focus = null, clean = null, G = null, hudT = 0; const LIST = Object.values(PUZ);
  const st = document.createElement('style'); st.textContent = THEME; document.head.append(st); document.body.classList.add('fs-on');
  const ui = createUi({ onKey: (e) => { if (e.code === 'KeyT' && !e.repeat && host.free()) { notebook(); return true; } return false; } });
  const save = () => host.save(), guard = (f) => { try { return f(); } catch (e) { host.fail(e); return undefined; } };
  const sleep = (ms) => new Promise((r) => { const t = { id: setTimeout(() => { wait.delete(t); if (!dead) r(); }, host.fast ? Math.min(ms, 40) : ms) }; wait.add(t); });
  const say = (t, who, long) => { if (dead || !t) return; ui.say(t, who, long); const e = document.querySelector('.kpr-say'); if (e) e.style.top = ui.modal ? '8px' : ''; }; // מעל חלון פתוח, בלי להסתיר אותו
  const cur = () => LIST.find((p) => !S.solved[p.id] && (!p.open || p.open(G))) || null;
  const tip = () => { const L = LIST.filter((p) => !S.solved[p.id] && (!p.open || p.open(G))); return S.done || !L.length ? '' : guard(() => (L.length > 1 && host.near ? host.near(L) : L[0]).next(G)) || ''; };

  function hud() {
    if (dead) return; if (!G.shown) { ui.hud(''); return; } const n = LIST.filter((p) => S.solved[p.id]).length;
    ui.hud(`<small>${NAME}</small><span>${ZONES[host.zone()]}</span><span class="pp">${LIST.map((p) => `<i class="${S.solved[p.id] ? 'on' : ''}"></i>`).join('')}</span><span>${n}/${TOTAL}</span>${S.bag.length ? `<span class="kpr-bag">${S.bag.filter((i) => !(ITEMS[i] || {}).hide).slice(-7).map((i) => (ITEMS[i] || {}).icon || '').join('')}</span>` : ''}<span><kbd>T</kbd> פנקס${S.mode === 'hard' ? ' ורמזים' : ''}</span>`);
    host.objective(tip());
  }

  // ---------- רמזים: שני הראשונים חינם, השלישי מוריד כוכב. ב"קשה מאוד" אין ----------
  const hintBlock = (p) => {
    if (S.solved[p.id]) return ''; const n = S.hint[p.id] || 0, L = p.hints.slice(0, n);
    const b = S.mode === 'vhard' ? '<p class="muted">בלי רמזים. אפשר לעבור ל"קשה" בלשונית האפשרויות.</p>' : n < 3 ? `<button type="button" data-hint="${p.id}">${n < 2 ? `רמז ${n + 1} מתוך 3, חינם` : 'הרמז השלישי מגלה כמעט הכול, ומוריד כוכב'}</button>` : '';
    return `<div class="kpr-hints" data-p="${p.id}">${L.length ? `<ol>${L.map((h) => `<li>${esc(h)}</li>`).join('')}</ol>` : ''}${b}</div>`;
  };
  function hint(p) { const n = S.hint[p.id] || 0; if (n > 2 || S.mode === 'vhard' || S.solved[p.id]) return; S.hint[p.id] = n + 1; if (n === 2) S.third++; snd.sfx(n === 2 ? 'coin' : 'paper'); if (p.onHint) guard(() => p.onHint(G, n + 1)); save(); for (const e of document.querySelectorAll('.kpr-hints')) if (e.dataset.p === p.id) e.outerHTML = hintBlock(p); hud(); }
  const footOf = (p) => `<div class="kpr-foot"><div style="flex:1 1 60%">${p ? hintBlock(p) : 'נשמר בפנקס (T)'}</div><button type="button" data-close>לחזור (E)</button></div>`;

  // ---------- חלונות ----------
  function view(title, html, o = {}) { snd.sfx('paper'); host.lock(true); if (o.note) note(o.note); return ui.window({ id: o.id || 'view', title, tag: o.tag, html, foot: o.foot || footOf(o.puzzle), onClick: (b, body) => { if (b.dataset.hint) hint(PUZ[b.dataset.hint]); else if (o.click) o.click(b, body); }, onClose: () => { host.lock(false); if (o.then) guard(o.then); hud(); } }); }
  /** חידה בחלון: mount(el, M) → ניקוי. M.redraw בידי החידה */
  function openPuzzle(id, mount) { const p = PUZ[id]; ui.closeAll(); snd.sfx('paper'); host.lock(true); const M = ui.window({ id, title: p.title, foot: footOf(p), hint: () => hint(p), onClick: (b) => { if (b.dataset.hint) hint(p); }, onClose: () => { if (clean) guard(clean); clean = null; host.lock(false); host.sync(); hud(); } }); clean = guard(() => mount(M.body, M)) || null; const f = M.body.querySelector('[data-first]') || M.body.querySelector('button'); if (f) { for (const q of M.root.querySelectorAll('.sel')) q.classList.remove('sel'); f.classList.add('sel'); } return M; }
  /** מצלמה קרובה ולוח כפתורים: { title, puzzle, cam, look, status(), buttons(), press(id), onClose, low } */
  function openFocus(spec) { ui.closeAll(); document.body.classList.toggle('fs-focus', !!spec.wide); focus = spec; ui.low = !!spec.low; host.lock(true); host.camera(spec.cam, spec.look); host.hideMe(!spec.me); const p = spec.puzzle && PUZ[spec.puzzle];
    ui.panel({ ...spec, press: (id) => guard(() => spec.press(id)), hint: p ? () => { if (!S.solved[p.id]) ui.window({ id: 'hint', title: p.title, html: '<p>רמזים לחידה הזאת:</p>', foot: footOf(p), onClick: (b) => { if (b.dataset.hint) hint(p); } }); } : null, onClose: () => { focus = null; ui.low = false; document.body.classList.remove('fs-focus'); host.camera(null); host.hideMe(false); host.lock(false); if (spec.onClose) guard(spec.onClose); host.sync(); hud(); } }); }
  function dialog(html, o = {}) { return new Promise((res) => { if (dead) return; ui.closeAll(); host.lock(true); let v = null; const M = ui.window({ id: o.id || 'dialog', title: o.title, html, stay: !o.esc, onClick: (b) => { if (b.dataset.v == null) return; v = b.dataset.v; snd.sfx('click'); M.close(); }, onClose: () => { host.lock(false); res(v); } }); }); }

  function note(t) { if (S.notes.includes(t)) return; S.notes.push(t); save(); host.toast('נרשם בפנקס (T)'); }
  function give(i, text) { if (!S.bag.includes(i)) S.bag.push(i); snd.sfx('pick'); save(); host.sync(); hud(); if (text !== false) say(text || `נכנס לתיק: ${ITEMS[i].name}`); }
  const take = (i) => { S.bag = S.bag.filter((x) => x !== i); save(); host.sync(); hud(); }, has = (i) => S.bag.includes(i);
  async function solve(id) { if (dead || S.solved[id]) return; S.solved[id] = 1; save(); host.auto(); snd.sfx('solve'); ui.stamp(); G.busy++; try { await sleep(1200); if (dead) return; const p = PUZ[id]; if (!p.keep) ui.closeAll(); host.sync(); hud(); if (p.after) await p.after(G); } catch (e) { host.fail(e); } finally { G.busy--; if (!dead) { save(); host.sync(); hud(); } } }

  // ---------- הפנקס ----------
  const fmt = (s) => { s = Math.max(0, Math.round(s)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  function notebook(tab = 'now') {
    if (dead || G.busy) return; const T = [['now', 'מה עכשיו'], ['notes', 'מה שמצאתי'], ['bag', 'התיק'], ['signs', 'הסימנים'], ['menu', 'אפשרויות']];
    const draw = (b) => { b.innerHTML = `<div class="row">${T.map(([k, n]) => `<button type="button" data-tab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div>` + ({
      now: () => { const L = LIST.filter((p) => !S.solved[p.id] && (!p.open || p.open(G))); return L.map((p) => `<h3>${esc(p.title)} <small class="muted">${ZONES[p.zone]}</small></h3><p>${esc(guard(() => p.next(G)) || '')}</p>${hintBlock(p)}`).join('') || '<p>הכול פתוח.</p>'; },
      notes: () => { const v = Object.keys(ITEMS).filter((i) => ITEMS[i].view && has(i)); return (v.length ? `<div class="row">${v.map((i) => `<button type="button" data-look="${i}">${esc(ITEMS[i].name)}</button>`).join('')}</div>` : '') + (S.notes.length ? S.notes.map((x) => `<p>• ${esc(x)}</p>`).join('') : '<p>הפנקס עוד ריק. מה שקוראים ומוצאים נרשם כאן לבד.</p>'); },
      bag: () => { const L = S.bag.filter((i) => !(ITEMS[i] || {}).hide); return L.length ? L.map((i) => `<div class="row"><span style="color:#ffe58a">${ITEMS[i].icon || ''}</span><div style="flex:1"><b>${esc(ITEMS[i].name)}</b><br><span class="muted">${esc(ITEMS[i].desc || '')}</span></div></div>`).join('') : '<p>התיק ריק.</p>'; },
      signs: () => `<p>לכל קבוצת בנאים היה סימן. הסימנים חוזרים בכל המבצר, ושבעה מהם חרוטים בקירות.</p><div class="row" style="justify-content:center">${SIG.map((q, i) => `<div style="text-align:center;color:${S.marks.includes(i) ? '#7fe0d8' : '#cdb48e'}">${sigSvg(i, 62)}<div>${q.n}</div></div>`).join('')}</div><p class="muted">מצאת ${S.marks.length} מתוך 7 בקירות.</p>`,
      menu: () => `<p>רמה: ${MODES[S.mode].name} · זמן: ${fmt(S.t)} · כוכבים עכשיו: ${G.stars()}</p>${S.mode === 'vhard' ? '<div class="row"><button type="button" data-ease>לעבור ל"קשה", עם רמזים</button><span class="muted">ההתקדמות נשמרת. הכתר של "קשה מאוד" לא יינתן</span></div>' : ''}<div class="row"><button type="button" data-unstick>להחזיר אותי למקום בטוח</button></div><div class="row"><button type="button" data-quit>לשמור ולצאת אל העיר</button><span class="muted">ממשיכים מאותו מקום דרך "חדרי בריחה"</span></div>`,
    }[tab])(); };
    snd.sfx('page'); host.lock(true); const M = ui.window({ id: 'notebook', title: 'הפנקס', foot: '<div class="kpr-foot"><span>חצים לבחור · F ללחוץ · E לסגור</span><button type="button" data-close>לסגור</button></div>', onClose: () => { host.lock(false); hud(); },
      onClick: (b, body) => { const d = b.dataset; if (d.tab) { tab = d.tab; draw(body); const n = body.querySelector(`[data-tab="${tab}"]`); if (n) n.classList.add('sel'); } else if (d.hint) hint(PUZ[d.hint]); else if (d.look) view(ITEMS[d.look].name, ITEMS[d.look].view(G)); else if (d.ease != null) { S.mode = 'hard'; S.eased = true; save(); draw(body); hud(); } else if (d.unstick != null) { M.close(); host.unstick(); } else if (d.quit != null) { M.close(); host.quit(); } } });
    draw(M.body); M.body.querySelector('button').classList.add('sel');
  }

  const ctxSpots = () => spots.filter((s) => !s.when || guard(() => s.when(G)));
  G = {
    S, PUZ, ITEMS, ui, snd, busy: 0, shown: false, h: {}, say, note, give, take, has, view, openPuzzle, openFocus, dialog, solve, sleep, save, hud, tip, fmt, notebook, cur, solved: (id) => !!S.solved[id], ls: (id, d) => (S.ls[id] ||= d), sfx: (n, a) => snd.sfx(n, a), tone: snd.tone, hiss: snd.hiss, sync: () => host.sync(),
    close: () => ui.closeAll(), wrong(t) { snd.sfx('error'); if (ui.modal) ui.modal.shake(); if (t) say(t); }, get focus() { return focus; }, spots: ctxSpots, val: (t) => (typeof t === 'function' ? guard(() => t(G)) : t), stars: () => Math.max(1, 3 - S.third),
    run(s) { if (dead || G.busy || ui.open) return; guard(() => s.run(G)); host.sync(); hud(); save(); },
    step(dt) { if (dead) return; if (!S.done) S.t += dt; if (ui.ops) ui.ops.draw(); if ((hudT -= dt) <= 0) { hudT = 1; hud(); } }, frame() { ui.frame(); },
    dispose() { if (dead) return; if (clean) { try { clean(); } catch { /* */ } } dead = true; for (const t of wait) clearTimeout(t.id); wait.clear(); ui.dispose(); snd.dispose(); st.remove(); document.body.classList.remove('fs-on', 'fs-map', 'fs-focus'); }, get dead() { return dead; },
  };
  return G;
}
