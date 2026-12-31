// "שומר האור" (r9-keeper) — המנוע: קומות, חידות, פריטים, רמזים, פנקס, צדפי זהב ודפי היומן. בלי three ובלי העולם:
// מי שמצייר (outside.js, rooms/keepernight.js, rooms/keepercave.js) מקבל את G וקורא ל-G.run(spot).
//
// קומה (levels/*.js): { n, id, name, enterText, next(c), items: {id: {name, desc, icon, view?}}, puzzles: {key: {kind: 'main'|'bonus', title, hints: [] | (c) => [], mount?(el, pc) → ניקוי}},
//   spots(c) → [{id, at: [x, z], r?, storey?, y?, text(c) | '…', sub?, when?(c), run(c)}], sync?(c), step?(c, dt, t) }
// c (הקשר של קומה): st (נשמר), mode, easy, hard, has, give, take, say, note, progress, open(key), solved(key), solve(key), view({title, html, note}), focus(spec), unfocus(), focused, sfx, tone, hiss, sleep, sync, h (החפצים שנבנו)
// focus(spec): מצלמה קרובה + לוח תחתון: {title, cam: {x, y, z, fov?}, look: {x, y, z}, status(), buttons(), press(id), puzzle?: key}
import { createUi, esc } from './ui.js';
import { createSound } from './sound.js';

export const FLOOR = ['מערת הצדפים', 'האי', 'מגורי השומר', 'חדר המפות והרדיו', 'חדר השעון', 'חדר הפנס'];
export const MODES = { easy: { name: 'קל', coins: 5, flash: 3, text: 'כל הרמזים בחינם, והחידות קצרות יותר' }, medium: { name: 'בינוני', coins: 3, flash: 2, text: 'מומלץ. 3 מטבעות רמז ושני פנסי הבזק' }, hard: { name: 'קשה', coins: 2, flash: 1, text: 'חידות ארוכות, 2 מטבעות רמז ופנס הבזק אחד' } };
// דפי היומן: קומה → סמל וספרה. הקוד של המבער בחדר הפנס
export const PIECES = { 1: { sym: 'anchor', name: 'עוגן', d: 3 }, 2: { sym: 'kettle', name: 'קומקום', d: 7 }, 3: { sym: 'compass', name: 'מצפן', d: 1 }, 4: { sym: 'gear', name: 'גלגל שיניים', d: 5 } };
export const ORDER = ['gear', 'anchor', 'compass', 'kettle']; // הסדר שחרוט על המבער: 5317
export const SYM = {
  anchor: '<g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"><circle cx="32" cy="12" r="6"/><path d="M32 18v36M20 26h24M10 38q4 18 22 18t22-18"/></g>',
  kettle: '<path d="M14 50q-4-26 18-26t18 26z" fill="currentColor"/><path d="M48 34l11-9M22 22q10-16 20 0" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>',
  compass: '<circle cx="32" cy="32" r="24" fill="none" stroke="currentColor" stroke-width="5"/><path d="M32 14l7 18-7 18-7-18z" fill="currentColor"/>',
  gear: '<circle cx="32" cy="32" r="15" fill="none" stroke="currentColor" stroke-width="8"/><g stroke="currentColor" stroke-width="8" stroke-linecap="round">' + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M32 11V7" transform="rotate(${a} 32 32)"/>`).join('') + '</g>',
};
export const SHELL = (fill = '#ffcf4a', line = '#8f6721', size = 26) => `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><path d="M32 57L6 31Q8 9 32 7q24 2 26 24z" fill="${fill}" stroke="${line}" stroke-width="4" stroke-linejoin="round"/><path d="M32 57L17 14M32 57V8M32 57l15-43" stroke="${line}" stroke-width="3" fill="none"/></svg>`;
export const freshState = (mode) => ({ v: 1, mode, lv: 1, t: 0, pen: 0, coins: MODES[mode].coins, flash: MODES[mode].flash, seen: {}, gold: [], solved: {}, hint: {}, hints: 0, inv: [], ls: {}, ps: {}, prog: {}, notes: [], secret: false, ready: false, done: false });

export function createEngine({ S, LEVELS, host }) {
  const ITEMS = {}, PUZ = {}, snd = createSound(host.audio), wait = new Set();
  for (const L of Object.values(LEVELS)) { Object.assign(ITEMS, L.items || {}); for (const k in L.puzzles) { const p = L.puzzles[k]; p.key = k; p.id = L.id + '.' + k; p.level = L; PUZ[p.id] = p; } }
  let mp = null, clean = null, focus = null, dead = false, G = null, queue = Promise.resolve();
  const ui = createUi({ onKey: (e) => { if (e.code === 'KeyT' && !e.repeat && host.free()) { notebook(); return true; } return false; } });
  const lvOf = (n) => LEVELS[n], cur = () => LEVELS[S.lv], plist = (L) => Object.values(L.puzzles), mains = (L) => plist(L).filter((p) => p.kind === 'main');
  const done = (L) => mains(L).every((p) => S.solved[p.id]), save = () => host.save();
  const sleep = (ms) => new Promise((r) => { const t = { id: setTimeout(() => { wait.delete(t); if (!dead) r(); }, host.fast ? Math.min(ms, 60) : ms) }; wait.add(t); }); // אחרי יציאה שום דבר לא ממשיך לרוץ
  const guard = (fn) => { try { return fn(); } catch (e) { host.fail(e); return undefined; } };

  // ---------- ההקשר של כל קומה ----------
  const cache = {};
  function C(L) {
    if (cache[L.n]) return cache[L.n]; const id = (k) => L.id + '.' + k;
    const c = cache[L.n] = {
      level: L, h: {}, get st() { return (S.ls[L.id] ||= {}); }, get mode() { return S.mode; }, get easy() { return S.mode === 'easy'; }, get hard() { return S.mode === 'hard'; },
      has: (i) => S.inv.includes(i),
      give(i, text) { if (!S.inv.includes(i)) S.inv.push(i); snd.sfx('pick'); save(); c.sync(); hud(); if (text !== false) say(text || `נכנס לתיק: ${ITEMS[i] ? ITEMS[i].name : i}`); },
      take(i) { S.inv = S.inv.filter((x) => x !== i); save(); c.sync(); hud(); },
      say: (t, o) => { say(t, o); }, note(text) { if (!S.notes.some((n) => n.text === text)) { S.notes.push({ lv: L.n, text }); save(); host.toast('נרשם בפנקס (T)'); } },
      progress(k, t) { S.prog[id(k)] = t; save(); }, open: (k) => openPuzzle(PUZ[id(k)]), solved: (k) => !!S.solved[id(k)], solve: (k) => solve(PUZ[id(k)]), done: () => done(L),
      view(o) { snd.sfx('paper'); if (o.note) c.note(o.note); ui.window({ id: 'view', title: o.title, html: o.html || `<svg viewBox="${o.viewBox || '0 0 800 500'}" style="width:100%;max-height:60vh;display:block">${o.svg}</svg>`, foot: '<div class="kpr-foot"><span>נשמר בפנקס (T)</span><button type="button" class="gold" data-close>הבנתי</button></div>', onClose: () => { host.lock(false); if (o.then) guard(o.then); } }); host.lock(true); },
      focus: (spec) => openFocus(L, spec), unfocus: () => closeFocus(), get focused() { return focus; },
      sfx: (n, a) => snd.sfx(n, a), tone: snd.tone, hiss: snd.hiss, sleep, save, sync: () => { if (L.sync) guard(() => L.sync(c)); if (ui.ops) ui.ops.draw(); }, gold: () => S.gold.length, wrong(t) { snd.sfx('error'); if (ui.modal) ui.modal.shake(); if (t) say(t); },
      G: null,
    };
    c.G = G; return c;
  }
  const say = (t, o = {}) => ui.say(t, o.who, o.long);

  // ---------- שורת המצב ----------
  function hud() {
    if (dead || !G || !G.shown) { ui.hud(''); return; } const L = cur();
    ui.hud(`<small>שומר האור</small><span>${esc(FLOOR[S.lv])}</span><span class="pp">${plist(L).map((p) => `<i class="${p.kind === 'bonus' ? 'b ' : ''}${S.solved[p.id] ? 'on' : ''}"></i>`).join('')}</span><span style="display:inline-flex;align-items:center;gap:5px">${SHELL('#ffcf4a', '#8f6721', 20)}${S.gold.length}/10</span>${S.inv.length ? `<span class="kpr-bag">${S.inv.slice(-6).map((i) => `<svg viewBox="0 0 64 64">${(ITEMS[i] || {}).icon || ''}</svg>`).join('')}</span>` : ''}<span><kbd>T</kbd> פנקס ורמזים</span>`);
    host.objective(S.done ? '' : tip(L));
  }
  function tip(L) {
    let t = guard(() => (L.next ? L.next(C(L)) : '')) || '';
    if (L.n && done(L) && S.gold.length >= 10 && !S.secret && !S.done) t = 'כל עשרת הצדפים אצלך. בחוף, מתחת למגדלור, נפתח שער של מערה.';
    if (S.ready && !S.done && L.n === 5) t = 'העדשה מכוונת והמבער בוער. מדליקים את האור!';
    return t;
  }

  // ---------- חידות ----------
  const TAG = { main: 'חידת חובה', bonus: 'אתגר בונוס' };
  function openPuzzle(p) {
    if (!p || dead) return; if (S.solved[p.id]) { say(`"${p.title}" כבר נפתר.`); return; } if (!p.mount) { say(tip(p.level)); return; }
    closeWindow(); mp = p; snd.sfx('paper'); host.lock(true);
    const M = ui.window({ id: p.id, title: p.title, tag: TAG[p.kind], foot: footOf(p), hint: () => hint(p), onClose: () => { if (clean) guard(clean); clean = null; mp = null; host.lock(false); C(p.level).sync(); hud(); }, onClick: (b) => { if (b.dataset.hint != null) hint(p); } });
    const c = C(p.level), pc = Object.create(c); Object.defineProperties(pc, { st: { get: () => (S.ps[p.id] ||= {}) }, ctx: { value: c }, puzzle: { value: p }, done: { get: () => !!S.solved[p.id] } }); pc.solve = () => solve(p); pc.close = () => M.close();
    clean = guard(() => p.mount(M.body, pc)) || null; const f = M.body.querySelector('button'); if (f) { for (const q of M.root.querySelectorAll('.sel')) q.classList.remove('sel'); f.classList.add('sel'); }
  }
  const closeWindow = () => { if (ui.modal) ui.modal.close(true); };
  function openFocus(L, spec) {
    closeWindow(); focus = spec; ui.low = !!spec.low; host.lock(true); host.camera(spec.cam, spec.look); host.hideMe(true);
    const p = spec.puzzle && PUZ[L.id + '.' + spec.puzzle];
    ui.panel({ ...spec, press: (id) => guard(() => spec.press(id)), hint: p ? () => { if (!S.solved[p.id]) { ui.window({ id: 'hint', title: p.title, tag: TAG[p.kind], html: '<p>רמזים לחידה הזאת:</p>', foot: footOf(p), onClick: (b) => { if (b.dataset.hint != null) hint(p); }, onClose: () => {} }); } } : null, onClose: () => { focus = null; ui.low = false; host.camera(null); host.hideMe(false); host.lock(false); if (spec.onClose) guard(spec.onClose); C(L).sync(); hud(); } });
  }
  const closeFocus = () => { if (ui.ops) ui.ops.close(true); };
  async function solve(p) {
    if (!p || S.solved[p.id] || dead) return; S.solved[p.id] = 1; delete S.prog[p.id]; save(); snd.sfx('solve'); ui.stamp(); G.busy++;
    try { await sleep(1150); if (dead) return; closeWindow(); if (p.onSolve) guard(() => p.onSolve(C(p.level))); if (!p.stay) closeFocus(); C(p.level).sync(); hud(); } finally { G.busy--; }
    if (p.kind === 'bonus') queue = queue.then(() => (p.level.n ? goldReward(p) : caveReward(p))); if (p.kind === 'main' && done(p.level)) queue = queue.then(() => levelDone(p.level)); queue = queue.catch((e) => host.fail(e));
  }
  function dialog(html, o = {}) { return new Promise((res) => { if (dead) return; closeWindow(); closeFocus(); host.lock(true); let v = null; const M = ui.window({ id: o.id || 'dialog', title: o.title, tag: o.tag, html, stay: !o.esc, onClick: (b) => { if (b.dataset.v == null) return; v = b.dataset.v; snd.sfx('click'); M.close(); }, onClose: () => { host.lock(false); res(v); } }); }); }

  // ---------- רמזים: הראשון בכל שלב חינם, אחר כך מטבע, ובלי מטבעות — 2 דקות ----------
  const list = (p) => (typeof p.hints === 'function' ? guard(() => p.hints(C(p.level))) || [] : p.hints || []);
  const hkey = (p) => { const s = String(list(p)[0] || ''); let x = 0; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return p.id + '#' + (x >>> 0).toString(36); };
  const cost = (p) => { const n = S.hint[hkey(p)] || 0; return n >= list(p).length ? null : n === 0 || S.mode === 'easy' ? 'free' : S.coins > 0 ? 'coin' : 'time'; };
  const hintBlock = (p) => { const n = S.hint[hkey(p)] || 0, k = cost(p), L = list(p).slice(0, n); return `<div class="kpr-hints" data-p="${esc(p.id)}">${L.length ? `<ol>${L.map((h) => `<li>${esc(h)}</li>`).join('')}</ol>` : ''}${k ? `<button type="button" data-hint="${esc(p.id)}">${k === 'free' ? 'רמז, חינם' : k === 'coin' ? `רמז, מטבע אחד (יש ${S.coins})` : 'רמז, 2 דקות נוספות'}</button>` : ''}</div>`; };
  const footOf = (p) => `<div class="kpr-foot"><div style="flex:1 1 60%">${hintBlock(p)}</div><button type="button" data-close>לחזור (E)</button></div>`;
  function hint(p) { const k = cost(p); if (!k) return; if (k === 'coin') { S.coins--; snd.sfx('coin'); } else if (k === 'time') { S.pen += 120; snd.sfx('click'); } else snd.sfx('paper'); const q = hkey(p); S.hint[q] = (S.hint[q] || 0) + 1; S.hints++; save(); for (const e of document.querySelectorAll('.kpr-hints')) if (e.dataset.p === p.id) e.outerHTML = hintBlock(p); hud(); }

  // ---------- הפנקס ----------
  function notebook(tab = 'now') {
    if (dead || G.busy) return; const L = cur(), T = [['now', 'מה עכשיו'], ['notes', 'הפנקס'], ['bag', 'התיק'], ['shells', 'צדפים'], ['tower', 'המקומות'], ['menu', 'אפשרויות']];
    const draw = (b) => {
      b.innerHTML = `<div class="row">${T.map(([k, n]) => `<button type="button" data-tab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div>` + ({
        now: () => `<p style="font-size:21px;font-weight:700;color:#ffe58a">${esc(tip(L))}</p>${plist(L).map((p) => `<h3>${esc(p.title)} <small class="muted">${S.solved[p.id] ? 'נפתר' : TAG[p.kind]}${!S.solved[p.id] && S.prog[p.id] ? ' · ' + esc(S.prog[p.id]) : ''}</small></h3>${S.solved[p.id] ? '' : hintBlock(p)}`).join('')}`,
        notes: () => (S.notes.length ? FLOOR.map((n, i) => { const q = S.notes.filter((x) => x.lv === i); return q.length ? `<h3>${n}</h3>${q.map((x) => `<p>• ${esc(x.text)}</p>`).join('')}` : ''; }).join('') : '<p>הפנקס עוד ריק. כל מה שקוראים ומוצאים נרשם כאן לבד.</p>') + pagesHtml(),
        bag: () => (S.inv.length ? S.inv.map((i) => { const it = ITEMS[i] || {}; return `<div class="row"><svg viewBox="0 0 64 64" width="56" height="56">${it.icon || ''}</svg><div style="flex:1"><b>${esc(it.name || i)}</b><br><span class="muted">${esc(it.desc || '')}</span></div>${it.view ? `<button type="button" data-look="${esc(i)}">להסתכל מקרוב</button>` : ''}</div>`; }).join('') : '<p>התיק ריק. כשעומדים ליד מקום, F משתמש לבד בפריט המתאים.</p>'),
        shells: () => `<p>כל אתגר בונוס נותן צדף זהב. אחרי 5 האור של הלילה יהיה זהוב, ואחרי 10 נפתחת מערה סודית בחוף.</p><div class="row" style="justify-content:center">${Array.from({ length: 10 }, (_, i) => (i < S.gold.length ? SHELL('#ffcf4a', '#8f6721', 58) : SHELL('none', 'rgba(255,207,74,.45)', 58))).join('')}</div>`,
        tower: () => `<p>אפשר לחזור לכל מקום שכבר היית בו.</p>${[5, 4, 3, 2, 1, 0].filter((n) => LEVELS[n] && S.seen[n]).map((n) => `<div class="row"><button type="button" data-go="${n}"${n === S.lv ? ' disabled' : ''}>${FLOOR[n]}</button><span class="muted">${plist(LEVELS[n]).filter((p) => S.solved[p.id]).length} מתוך ${plist(LEVELS[n]).length} נפתרו${n === S.lv ? ' · עכשיו כאן' : ''}</span></div>`).join('')}`,
        menu: () => `<p>רמה: ${MODES[S.mode].name} · זמן: ${fmt(S.t + S.pen)} · רמזים: ${S.hints}</p><div class="row"><button type="button" data-flash${S.flash ? '' : ' disabled'}>פנס הבזק: להראות לאן אפשר לגשת (נשארו ${S.flash})</button></div><div class="row"><button type="button" data-quit>לשמור ולצאת אל העיר</button><span class="muted">ממשיכים מאותו מקום דרך "חדרי בריחה"</span></div>`,
      }[tab])();
    };
    snd.sfx('page'); host.lock(true); const M = ui.window({ id: 'notebook', title: 'הפנקס של הלילה', foot: '<div class="kpr-foot"><span>חצים לבחור · F ללחוץ · E לסגור</span><button type="button" data-close>לסגור</button></div>', onClose: () => { host.lock(false); hud(); },
      onClick: (b, body) => { const d = b.dataset; if (d.tab) { tab = d.tab; draw(body); const n = body.querySelector(`[data-tab="${tab}"]`); if (n) n.classList.add('sel'); } else if (d.hint) hint(PUZ[d.hint]); else if (d.look) { const v = ITEMS[d.look].view; C(L).view(typeof v === 'function' ? v(C(L)) : v); } else if (d.go) { M.close(); host.go(+d.go); } else if (d.flash != null) { M.close(); flash(); } else if (d.quit != null) { M.close(); host.quit(); } } });
    draw(M.body); M.body.querySelector('button').classList.add('sel');
  }
  const pageSvg = (n, w = 200) => { const P = PIECES[n]; return `<svg viewBox="0 0 300 190" width="${w}" aria-hidden="true"><path d="M8 8h284l-4 40 6 40-6 50 4 44H10l-4-50 6-40-6-40z" fill="#efe0bb" stroke="#8b6a3a" stroke-width="3"/><g transform="translate(34 40) scale(1.4)" style="color:#2c4f6e">${SYM[P.sym]}</g><text x="80" y="168" fill="#2c4f6e" font-size="20" font-weight="700" text-anchor="middle">${P.name}</text><text x="210" y="132" fill="#8a2018" font-size="104" font-weight="900" text-anchor="middle">${P.d}</text></svg>`; };
  const pagesHtml = () => { const L = [1, 2, 3, 4].filter((n) => done(LEVELS[n] || { puzzles: { x: { kind: 'main', id: '-' } } })); return L.length ? `<h3>דפים מיומן השומר</h3><div class="row">${L.map((n) => pageSvg(n, 170)).join('')}</div>` : ''; };
  const fmt = (s) => { s = Math.max(0, Math.round(s)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  function flash() { if (S.flash <= 0) return; S.flash--; save(); snd.sfx('spark'); ui.dots(spots().filter((s) => !s.quiet && (!s.when || s.when(C(cur())))).map((s) => ({ text: val(s.text), xy: () => host.project(s) }))); }

  // ---------- פרסים ----------
  // המערה נפתחת אחרי כל עשרת הצדפים, ולכן בונוס שלה נותן מטבע רמז ומשפט, בלי צדף נוסף
  function caveReward(p) { if (dead) return; S.coins++; snd.sfx('coin'); save(); C(p.level).sync(); hud(); host.toast('מטבע רמז נוסף'); }
  async function goldReward(p) {
    if (dead) return; S.gold.push(p.id); save(); snd.sfx('gold'); hud(); const k = S.gold.length;
    const more = k === 10 ? 'כל הצדפים אצלך! בחוף, מתחת למגדלור, נפתח שער של מערה.' : k === 5 ? 'חצי אוסף. הלילה האור יהיה זהוב.' : k < 5 ? `עוד ${5 - k} לאור זהוב.` : `עוד ${10 - k} למערה הסודית.`;
    const v = await dialog(`<div style="text-align:center">${SHELL('#ffcf4a', '#8f6721', 90)}<p>פתרת את "${esc(p.title)}". ${more}</p><p class="muted">בחר גם פרס קטן:</p></div><div class="row" style="justify-content:center"><button type="button" class="gold" data-v="coin">מטבע רמז</button><button type="button" data-v="time">3 דקות מתנה</button><button type="button" data-v="flash">פנס הבזק</button></div>`, { title: 'צדף זהב!', id: 'gold' });
    if (v === 'time') S.pen -= 180; else if (v === 'flash') S.flash++; else S.coins++; save(); C(p.level).sync(); hud(); if (k === 10) host.cave();
  }
  async function levelDone(L) {
    if (dead) return; if (L.n >= 1 && L.n <= 4) {
      const P = PIECES[L.n], text = `דף ${L.n} מיומן השומר: ${P.name}, ספרה ${P.d}`; if (!S.notes.some((n) => n.text === text)) S.notes.push({ lv: L.n, text }); save(); snd.sfx('page');
      await dialog(`<div style="text-align:center">${pageSvg(L.n, 280)}</div><p>דף קרוע מיומן השומר: ${P.name}, והספרה <b>${P.d}</b>. הוא בפנקס. ארבעת הדפים יחד פותחים את המבער שלמעלה.</p><p>${L.n === 1 ? 'דלת המגדלור נפתחה.' : 'השער של המדרגות נפתח.'}</p><div class="row"><button type="button" class="gold" data-v="ok">ממשיכים</button></div>`, { title: 'מצאת דף מהיומן', id: 'page' }); snd.sfx('unlock'); C(L).sync(); hud(); host.opened(L.n);
    } else if (L.n === 0) { S.secret = true; save(); snd.sfx('gold'); await host.secret(); } else if (L.n === 5) { S.ready = true; save(); C(L).sync(); hud(); }
  }

  // ---------- מקומות ----------
  const val = (t) => (typeof t === 'function' ? guard(() => t(C(cur()))) : t), spots = (n = S.lv) => (LEVELS[n].spots ? LEVELS[n].spots(C(LEVELS[n])) : []);
  G = {
    S, LEVELS, ui, snd, busy: 0, shown: false, C: (n) => C(LEVELS[n]), cur, done: (n) => done(LEVELS[n]), spots, val, PUZ, ITEMS, fmt, dialog, say, hud, tip: () => tip(cur()), notebook, sleep, closeFocus, closeWindow, openPuzzle, spotRun(s) { if (dead || G.busy || ui.open) return; guard(() => s.run(C(cur()))); C(cur()).sync(); hud(); save(); },
    /** נכנסים לקומה: משפט הפתיחה בפעם הראשונה */
    enter(n) { const first = !S.seen[n], L = LEVELS[n]; S.lv = n; S.seen[n] = 1; save(); C(L).sync(); hud(); if (first && L.enterText) setTimeout(() => { if (!dead && S.lv === n) say(L.enterText, { long: true }); }, 700); return first; },
    step(dt, t) { if (dead) return; if (!S.done) S.t += dt; const L = cur(); if (L.step) guard(() => L.step(C(L), dt, t)); if (ui.ops) ui.ops.draw(); if ((G.hT = (G.hT || 0) - dt) <= 0) { G.hT = 1; hud(); } },
    frame() { ui.frame(); }, stars: () => { const m = (S.t + S.pen) / 60; return m <= 50 ? 3 : m <= 90 ? 2 : 1; },
    dispose() { if (dead) return; if (clean) { try { clean(); } catch { /* */ } } dead = true; for (const t of wait) clearTimeout(t.id); wait.clear(); ui.dispose(); snd.dispose(); }, get dead() { return dead; },
  };
  void lvOf; return G;
}
