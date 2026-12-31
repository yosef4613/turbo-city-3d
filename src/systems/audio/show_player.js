/* ===== src/systems/audio/show_player.js — שיר אמיתי של "פרחי שמיים" בהופעה בכיכר (r8-pirchei) =====
   הנגן הרשמי של יוטיוב, אותו נגן, אותה בדיקה מושתקת ואותו זיכרון חסומים כמו בתחנה (choir.js), אבל בלי שדרן ובלי רשימה:
     const p = createShowPlayer({ memo, test, parent(), volume() → 0..1, credit, warn })
     p.prepare([{ id, title, credit, start }…]) — בזמן הנאומים: החלון "שידור חי מהכיכר" עולה, והשיר נבדק מושתק. חסום → השיר הבא ברשימה.
     p.state — 'idle' | 'loading' | 'ready' | 'playing' | 'failed'   ·   p.song — השיר שנבחר   ·   p.time() — שניות מתחילת הקטע (NaN: לא ידוע)
     p.start() — מתחיל להישמע (רק אחרי 'ready')   ·   p.level(0..1, sec) — דעיכה   ·   p.env(paused)   ·   p.stop()
     p.onFail — נקרא אם השיר נעצר באמצע: ההופעה ממשיכה עם המנגינה המקורית.
   המסגרת עולה רק כשהנגן עצמו מוכן (onReady): עד אז שום דבר לא מתנגן, ואם הסינון חוסם או מחזיר דף חסימה — לא רואים כלום, ותוך 4 שניות 'failed'.
   מרגע שהנגן מוכן הוא תמיד גלוי: 200×200 (המינימום של יוטיוב), בפינה, גם בזמן הבדיקה המושתקת. אין הורדה ואין הקלטה. בבדיקות (?test בלי yt=1) — 'failed' מיד, בלי רשת. ===== */
import { ytBackend } from './choir.js';
import './show_player.css';

const READY_MS = 4000, PROBE_MS = 4000, START_MS = 2500, STALL_MS = 4000, POLL_MS = 200; // קצר: אצל הרבה שחקנים יוטיוב חסום, וההופעה לא מחכה לו
const PLAYING = 1, ENDED = 0;
const now = () => performance.now();

function createFrame(parent) {
  const el = (cls, text) => { const e = document.createElement('div'); e.className = cls; if (text) e.textContent = text; return e; };
  const root = el('tc-show'), head = el('tc-show-h'), box = el('tc-show-box'), foot = el('tc-show-f'), title = el('tc-show-t'), credit = el('tc-show-c');
  root.dir = 'rtl'; root.style.visibility = 'hidden';
  head.append(el('tc-show-dot'), el('tc-show-live', 'שידור חי מהכיכר'), el('tc-show-ch', 'פרחי שמיים'));
  foot.append(title, credit); root.append(head, box, foot); parent.appendChild(root);
  // לחיצה בתוך הנגן מעבירה אליו את המקלדת — מחזירים אותה למשחק (כמו choir_view.js)
  const onBlur = () => setTimeout(() => { const f = box.querySelector('iframe'); if (f && document.activeElement === f) { try { f.blur(); window.focus(); } catch (e) { /* */ } } }, 0);
  window.addEventListener('blur', onBlur);
  return {
    mount() { const m = el('tc-show-mount'); box.replaceChildren(m); return m; },
    clear() { box.replaceChildren(); },
    show() { root.style.visibility = 'visible'; },
    info(t, c) { title.textContent = t || ''; credit.textContent = c || ''; },
    rect() { const r = box.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; },
    destroy() { window.removeEventListener('blur', onBlur); root.remove(); },
  };
}

export function createShowPlayer(o) {
  const S = { state: 'idle', list: [], song: null, be: null, ready: false, ys: -1, t0: 0, base: NaN, begun: 0, mv: { t: NaN, at: 0 }, lvl: 1, rampT: null, poll: null, view: null, paused: false, why: '' };
  const warn = (e) => { try { if (o.warn) o.warn(e); } catch (x) { /* */ } };
  const vol = () => Math.round(Math.max(0, Math.min(1, +o.volume() || 0)) * S.lvl * 100);
  const applyVol = () => { if (S.be && S.ready) S.be.volume(S.state === 'playing' ? vol() : 0); };
  function close() {
    clearInterval(S.poll); clearInterval(S.rampT); S.poll = S.rampT = null;
    const be = S.be; S.be = null; S.ready = false; S.ys = -1;
    if (be) be.destroy();
    if (S.view) { S.view.destroy(); S.view = null; }
  }
  function fail(why) {
    if (S.state === 'failed' || S.state === 'idle') return;
    const was = S.state; S.state = 'failed'; S.why = why; close();
    if (was === 'playing' && api.onFail) { try { api.onFail(why); } catch (e) { warn(e); } }
  }
  function nextSong(why) {
    if (S.song && why) { S.why = why; o.memo.mark(S.song.id, false, why, S.song.title); }
    S.song = S.list.shift() || null;
    if (!S.song) { fail(why || 'blocked'); return; }
    if (S.view) S.view.info(S.song.title, S.song.credit);
    S.t0 = now(); S.base = NaN;
    if (S.be && S.ready) { S.be.volume(0); S.be.load(S.song.id, S.song.start || 0); }
  }
  function tick() {
    if (S.paused) { S.t0 += POLL_MS; S.mv.at += POLL_MS; S.begun += POLL_MS; return; }
    if (S.state === 'loading') {
      if (!S.ready) { if (now() - S.t0 > READY_MS) fail('הנגן לא עלה'); return; }
      const t = S.be.time();
      if (S.ys === PLAYING) {
        if (!Number.isFinite(t)) { pass(); return; }
        if (!Number.isFinite(S.base)) S.base = t; else if (t - S.base > 0.2) { pass(); return; }
      }
      if (now() - S.t0 > PROBE_MS) fail('לא התחיל'); // רשת איטית או חסומה: לא מנסים עוד שיר, ולא רושמים אותו כחסום
      return;
    }
    if (S.state === 'playing') {
      const t = S.be.time(), moving = S.ys === PLAYING && (!Number.isFinite(t) || !Number.isFinite(S.mv.t) || Math.abs(t - S.mv.t) > 0.03);
      if (moving) { S.mv = { t, at: now() }; S.heard = true; return; }
      if (now() - S.mv.at > (S.heard ? STALL_MS : START_MS)) fail('נעצר');
    }
  }
  function pass() {
    S.state = 'ready'; S.be.pause(); S.be.seek(S.song.start || 0); S.ys = 2;
    o.memo.mark(S.song.id, true, 'show', S.song.title);
  }
  const api = {
    onFail: null,
    get state() { return S.state; }, get song() { return S.song; }, get why() { return S.why; },
    rect: () => (S.view ? S.view.rect() : null),
    prepare(songs) {
      if (S.state !== 'idle') return;
      S.state = 'loading';
      S.list = (songs || []).filter((s) => s && s.id && !o.memo.blocked(s.id));
      if (o.test) { fail('בדיקה'); return; }
      if (!S.list.length) { fail('כל השירים חסומים'); return; }
      S.view = createFrame(o.parent());
      nextSong();
      const H = {
        onReady: () => { S.ready = true; S.view.show(); S.be.quality(); S.base = NaN; S.be.volume(0); S.be.load(S.song.id, S.song.start || 0); },
        onState: (ys) => { S.ys = ys; if (ys === ENDED && S.state === 'playing') fail('נגמר'); },
        onError: (c) => { if (S.state === 'loading') nextSong('error ' + c); else fail('error ' + c); },
        title: () => '', warn,
      };
      const be = S.be = ytBackend(S.view, H);
      Promise.resolve().then(() => be.open(S.song.id)).catch(() => { if (S.be === be) fail('ה-API חסום'); });
      S.poll = setInterval(tick, POLL_MS);
    },
    start() {
      if (S.state !== 'ready') return false;
      S.state = 'playing'; S.lvl = 1; S.heard = false; S.mv = { t: NaN, at: now() };
      applyVol(); S.be.play();
      return true;
    },
    time() { if (S.state !== 'playing' || !S.heard || S.ys !== PLAYING) return NaN; const t = S.be.time(); return Number.isFinite(t) ? t - (S.song.start || 0) : NaN; },
    applyVolume: applyVol,
    level(v, sec = 0.4) {
      const from = S.lvl, t0 = now(); clearInterval(S.rampT);
      S.rampT = setInterval(() => { const k = Math.min(1, (now() - t0) / (sec * 1000)); S.lvl = from + (v - from) * k; applyVol(); if (k >= 1) { clearInterval(S.rampT); S.rampT = null; } }, 60);
    },
    // הפסקה, תפריט, לשונית מוסתרת — השיר עוצר וממשיך מאותה נקודה
    env(paused) {
      paused = !!paused; if (paused === S.paused) return;
      S.paused = paused;
      if (!S.be || !S.ready) return;
      if (S.state === 'playing') { if (paused) S.be.pause(); else S.be.play(); }
      else if (S.state === 'loading') { if (paused) S.be.pause(); else { S.base = NaN; S.be.play(); } }
    },
    stop() { S.state = 'idle'; close(); S.list = []; S.song = null; S.paused = false; },
  };
  return api;
}
