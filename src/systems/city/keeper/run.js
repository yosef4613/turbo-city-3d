// "שומר האור" (r9-keeper) — הלילה עצמו: סערה, חושך במגדלור, הקומות, המעברים, הסוף, ומה שקורה כשיוצאים באמצע.
// העולם האמיתי לא משתנה: השעה היא תצוגה בלבד (clock.view), הסיפור עומד (ESC.on ב-missions/engine.js), והחושך הוא ESC.dark. end() מחזיר הכול, מכל מצב.
import * as THREE from 'three';
import { ESC } from '../../../shared/escape_rooms.js';
import { createEngine, freshState, MODES, SHELL, FLOOR } from './engine.js';
import { createOutside } from './outside.js';
import { live } from './live.js';
import { esc } from './ui.js';
import { LEVELS } from './levels/index.js';
import { AT } from './levels/l1_island.js';
import { PEOPLE } from './people.js';
import { finale } from './finale.js';

const TOD = 22.2, HOME = [207, 2050], NATI = 'keeper_nati';
export function createRun({ ctx, world, env, lm, call, mem, onEnd }) {
  let G = null, out = null, over = false, faults = 0, R = null, where = 'none', back = null, wx = 'clear', wasFrozen = false, scene = null, free = 0, moving = false, objT = '';
  const wait = (ms) => new Promise((r) => setTimeout(r, ctx.sync ?? ctx.test ? Math.min(ms, 30) : ms)), P = {}, pos = () => { const p = ctx.api('player'); return p.positionInto ? p.positionInto(P) || P : p.position(); };
  const host = {
    fast: !!ctx.test, audio: { context: () => { try { return ctx.api('audio').context(); } catch { return null; } }, volume: () => (ctx.settings.get('volumeMaster') ?? 0.8) * (ctx.settings.get('volumeSfx') ?? 0.8) },
    free: () => !over && !scene && !moving && G && !G.busy && call('core', 'mode') === 'play' && !call('ui', 'isOpen'),
    save() { mem.S = G ? G.S : mem.S; }, fail: (e) => fault(e), toast: (t) => call('ui', 'toast', t, { icon: 'book', ms: 1800 }),
    objective(t) { if (hall()) t = 'לעלות במדרגות אל מגורי השומר'; if (t !== objT) { objT = t; call('ui', 'showObjective', t || ''); } },
    lock(on) { if (R) { R.locked = on || !!(G && (G.ui.open)); } else if (out) call('player', 'setControlEnabled', !on && !scene); },
    camera(cam, look) { if (R) { if (cam) R.shot(cam, look, 1e9); else R.shot(null, null, 0); } else out.camera(cam, look); },
    project(s) { const c = call('render', 'camera'); if (!c) return null; const v = R ? (() => { if (s.storey != null && s.storey !== R.storey()) return null; const w = R.world3(s.at[0], (s.y ?? 1.3), s.at[1], R.storey()); return new THREE.Vector3(w.x, w.y, w.z); })() : new THREE.Vector3(s.at[0], env.H(s.at[0], s.at[1]) + (s.y ?? 1.4), s.at[1]); if (!v) return null; v.project(c); return v.z > 1 || Math.abs(v.x) > 0.97 || Math.abs(v.y) > 0.95 ? null : [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]; },
    go, quit: () => end('quit'), opened(n) { if (n === 1) G.say('הדלת נפתחה. זלמן השאיר בפנים עוד הפתעות.'); else if (R) G.say('השער של המדרגות נפתח. אפשר לעלות.'); }, cave() {},
    async secret() { mem.allShells = 1; await G.dialog(`<div style="text-align:center">${SHELL('#ffcf4a', '#8f6721', 110)}</div><p>זה הצדף שזלמן הסתיר כשהיה ילד. מהיום האור של המגדלור יכול להיות זהוב, בכל לילה: בחדר הפנס יש מתג.</p><div class="row"><button type="button" class="gold" data-v="ok">יפה!</button></div>`, { title: 'הסוד של זלמן', id: 'secret' }); },
  };
  const hall = () => !!R && R.B.id === 'keepernight' && R.storey() === 0;

  // ---------- התחלה והמשך ----------
  async function start(o = {}) {
    const s = o.fresh ? null : mem.S; let S = s && !s.done && LEVELS[s.lv] ? s : null; if (!S) { const mode = o.mode || (await pickMode()); if (!mode) { end('quit'); return; } S = freshState(mode); }
    const p = pos(); back = { x: p.x, z: p.z, h: p.heading || 0, vid: call('player', 'vehicle') || null }; ESC.on = 'keeper'; live.run = self; call('player', 'setControlEnabled', false);
    G = createEngine({ S, LEVELS, host }); G.ui.shade(true, S.t > 1 ? 'חוזרים אל הסערה…' : 'ליל סערה מעל האי'); await wait(520); if (over) return;
    if (R0() !== 'out') { try { lm.rooms.exit(); } catch { /* */ } } if (back.vid) call('player', 'exit');
    wasFrozen = ctx.clock.frozen; ctx.clock.view(TOD); ctx.clock.frozen = true; wx = mem.wx = call('render', 'weather') || 'clear'; call('render', 'setWeather', 'storm', 0); host.save();
    out = createOutside({ ctx, env, call, G, H: env.H }); const lv = S.lv; S.lv = lv === 0 ? 1 : lv; await out.mount(lv === 0 ? 1 : lv); if (over) return;
    call('player', 'teleport', AT.start[0], AT.start[1], Math.PI * 1.5); where = 'out'; nati(); await wait(700); if (over) return;
    if (S.t < 1 && !S.seen[1]) { await intro(); if (over) return; } else ESC.dark = true;
    if (S.lv === 1) { S.seen[1] ? G.enter(1) : G.enter(1); G.shown = true; G.hud(); call('player', 'setControlEnabled', true); G.ui.shade(false); if (lv === 0) go(0); } else { G.shown = true; await go(S.lv, true); }
  }
  const R0 = () => (lm.rooms ? lm.rooms.state() : 'out');
  function pickMode() { // החלון לפני שיש מנוע: בוחרים רמה
    return new Promise((res) => { import('./ui.js').then(({ createUi }) => { const u = createUi({ onKey: () => false }); let v = null; call('player', 'setControlEnabled', false); u.window({ id: 'mode', title: 'שומר האור', html: `<p>ליל סערה. ברק פגע במגדלור, וזלמן השומר יצא לים לעזור לדייגים. ספינת הדואר מתקרבת לסלעים, ונתי, הנכד שלו, מתקשר אליך.</p>${Object.entries(MODES).map(([k, m]) => `<div class="row"><button type="button" class="${k === 'medium' ? 'gold' : ''}" data-m="${k}" style="min-width:130px">${m.name}</button><span class="muted">${esc(m.text)}</span></div>`).join('')}`, foot: '<div class="kpr-foot"><span>אין זמן שנגמר, ואי אפשר להפסיד. אפשר לצאת ולחזור בכל רגע.</span><button type="button" data-close>לא עכשיו</button></div>', onClick: (b) => { if (b.dataset.m) { v = b.dataset.m; u.modal.close(); } }, onClose: () => { setTimeout(() => u.dispose(), 230); call('player', 'setControlEnabled', true); res(v); } }); }); });
  }
  // הפתיחה: האור דולק, ברק, חושך. נתי בטלפון
  async function intro() {
    ESC.dark = false; const y = env.H(196, 2050); scene = 'intro'; const cam = (t) => call('render', 'setCameraOverride', { x: 236 - t * 6, y: y + 9 + t * 2, z: 2078 - t * 3, lx: 197, ly: y + 21, lz: 2050, fov: 50 });
    let t = 0; out.live = (dt) => { t += dt; cam(Math.min(1, t / 14)); }; cam(0); await wait(300); G.ui.shade(false);
    const line = async (who, text, ms) => { G.say(text, { who }); await skip(ms); }; await wait(1800); if (over) return; G.snd.sfx('thunder', 1.2); G.ui.shade(true); ESC.dark = true; await wait(150); G.ui.shade(false); await wait(900); if (over) return;
    await line('נתי', 'יוסף? זה נתי, מהמגדלור. היה ברק, והאור כבה!', 4600); if (over) return; await line('נתי', 'סבא זלמן יצא בסירה לעזור לדייגים. וספינת הדואר באה ישר לסלעים.', 5200); if (over) return; await line('יוסף', 'אני בדרך. אל תזוז מהדלת.', 3400); if (over) return;
    G.ui.shade(true); await wait(420); out.live = null; call('render', 'setCameraOverride', null); scene = null;
  }
  /** מחכים או F */
  const skip = (ms) => new Promise((r) => { const t0 = performance.now(), f = () => { if (over || performance.now() - t0 > (ctx.test ? 30 : ms) || (free && performance.now() - t0 > 350)) { free = 0; r(); } else setTimeout(f, 40); }; free = 0; f(); });
  function nati() { try { const N = ctx.api('npc'); N.spawn(NATI, { x: AT.nati[0], z: AT.nati[1], heading: 1.4, look: PEOPLE.boy }); } catch { /* */ } }

  // ---------- מעברים ----------
  const SPOT = { 2: { room: 'quarters', storey: 1 }, 3: { room: 'charts', storey: 2 }, 4: { room: 'clock', storey: 3 }, 5: { room: 'lamp', storey: 4 } };
  async function go(n, quiet) {
    if (moving || over) return; moving = true; G.closeWindow(); G.closeFocus();
    try {
      if (n === 1) { if (R) { R.exit(R.doorId); R = null; await wait(300); } call('player', 'teleport', AT.start[0], AT.start[1], Math.PI * 1.5); out.show(true); G.enter(1); G.ui.shade(false); }
      else if (n === 0) { if (R) { R.exit(R.doorId); R = null; await wait(300); } await lm.rooms.enter('keepercave', { force: true }); G.ui.shade(false); }
      else { const A = lm.keeperStairs || {}, a = (A[n] && A[n].up) || { x: 0, z: -3, yaw: 0 }; if (R && R.B.id === 'keepernight') R.travel(a, SPOT[n].storey, FLOOR[n]); else { if (R) { R.exit(R.doorId); R = null; await wait(300); } await lm.rooms.enter('keepernight', { force: true, room: SPOT[n].room, at: [a.x, a.z], yaw: a.yaw, storey: SPOT[n].storey }); } G.ui.shade(false); }
    } finally { moving = false; } void quiet;
  }

  // ---------- כל צעד ----------
  function step(dt) {
    if (over || !G) return; if (ctx.input.pressed('action')) free = 1;
    if (Math.abs(ctx.clock.tod - TOD) > 0.01) ctx.clock.view(TOD); ctx.clock.frozen = true; const RM = lm.rooms, st = RM.state();
    if (R && (st !== 'in' || RM.R() !== R)) { R = null; where = 'out'; out.show(true); if (G.S.lv !== 1 && !moving) G.enter(1); nati(); }
    if (out && out.live) out.live(dt); if (scene || moving) { call('ui', 'prompt', null); if (scene) call('player', 'setControlEnabled', false); }
    if (where === 'out' && st === 'out' && !scene && !moving) {
      if (G.ui.open) { call('player', 'setControlEnabled', false); call('ui', 'prompt', null); } else out.step(dt, pos());
      const p = pos(), d = Math.hypot(p.x - HOME[0], p.z - HOME[1]); if (d > 150 && (self.farT = (self.farT || 0) - dt) <= 0) { self.farT = 6; G.say('המגדלור מאחוריך. הספינה מחכה לאור.'); } if (d > 260 && !G.ui.open) { call('player', 'teleport', AT.start[0], AT.start[1], Math.PI * 1.5); G.say('הרוח החזירה אותך אל המגדלור.'); }
    }
    G.step(dt, ctx.clock.t); faults = Math.max(0, faults - dt * 0.05);
  }
  function frame() { if (over || !G) return; G.frame(); if (out) out.frame(); }
  function fault(e) { ctx.warn('שומר האור: ' + ((e && e.stack) || e)); self.err = (e && e.stack) || String(e); if (++faults >= 3) end('fail'); }

  // ---------- החדרים מודיעים ----------
  const self = {
    get G() { return G; }, THREE, call, ctx, step, frame, fault, end, go, start, where: () => (R ? R.B.id + ':' + R.room() : where), out: () => out, hall, get R() { return R; }, scene: () => scene, skip, wait,
    /** true או למה הדלת סגורה */
    door: () => (scene || moving ? 'רגע' : G && G.done(1) ? true : 'נעול במנעול מספרים'),
    entered(r) { R = r; where = 'in'; R.locked = false; if (out) out.show(false); call('ui', 'prompt', null); },
    left(r) { if (R === r) { R = null; where = 'out'; if (out && !over) out.show(true); } },
    enterLevel(n) { if (G && !over && G.S.lv !== n) G.enter(n); else if (G && !G.S.seen[n]) G.enter(n); },
    async light() { if (scene || !G.S.ready) return; const S = G.S; const v = S.gold.length < 10 || S.secret ? await G.dialog(`<p>העדשה מכוונת והמבער בוער. אספת ${S.gold.length} מתוך 10 צדפי זהב.</p>${S.gold.length < 10 ? '<p class="muted">אפשר גם לחזור לחפש את הצדפים שנשארו, ואז להדליק.</p>' : ''}<div class="row"><button type="button" class="gold" data-v="go">להדליק את האור</button><button type="button" data-v="no">עוד רגע</button></div>`, { title: 'המגדלור מוכן', id: 'light' }) : await G.dialog('<p>כל עשרת הצדפים אצלך, ובחוף מחכה מערה פתוחה. אפשר לבקר בה לפני שמדליקים.</p><div class="row"><button type="button" class="gold" data-v="go">להדליק את האור</button><button type="button" data-v="cave">קודם למערה</button></div>', { title: 'המגדלור מוכן', id: 'light' }); if (v === 'cave') go(0); if (v !== 'go') return; scene = 'finale'; try { await finale({ self, G, ctx, call, env, lm, mem, world, R, setScene: (s) => { scene = s; }, dropRoom: () => { R = null; } }); } catch (e) { fault(e); } finally { if (!over) end('done'); } },
  };

  // ---------- הסוף: מכל מצב, פעם אחת, והכול חוזר ----------
  function end(why) {
    if (over) return; over = true; host.save(); if (why === 'load') delete live.run; const inRoom = R || (cur() && /^keeper/.test(cur())); scene = null; const T = (f) => { try { f(); } catch (e) { ctx.warn('שומר האור, יציאה: ' + (e && e.message)); } };
    T(() => { if (G) G.dispose(); }); T(() => { ESC.on = ''; ESC.dark = false; ESC.gold = !!mem.gold; }); T(() => { if (inRoom && why !== 'load') lm.rooms.exit(); }); T(() => { if (lm.decks && lm.decks.active()) lm.decks.close(); }); T(() => { if (out) out.dispose(); }); T(() => { ctx.api('npc').despawn(NATI); });
    T(() => { ctx.clock.view(null); ctx.clock.frozen = wasFrozen; }); T(() => { if (mem.wx && why !== 'load') { call('render', 'setWeather', wx, 0); delete mem.wx; } }); T(() => { call('render', 'setCameraOverride', null); call('ui', 'prompt', null); if (objT) call('ui', 'showObjective', ''); });
    live.run = null; T(() => { call('player', 'setControlEnabled', true); if (back && why !== 'load') { const go2 = () => { call('player', 'teleport', back.x, back.z, back.h); }; go2(); if (inRoom) setTimeout(() => { if (!ESC.on) go2(); }, 120); } });
    if (why === 'quit' && G) call('ui', 'toast', 'הלילה נשמר. ממשיכים דרך "חדרי בריחה"', { icon: 'info', ms: 4200 }); if (why === 'fail') call('ui', 'toast', 'משהו השתבש, וחזרת לעיר. הלילה נשמר', { icon: 'info', ms: 4200 }); G = null; onEnd(why); ctx.emit('escape:end', { id: 'keeper', why });
  }
  const cur = () => { try { return lm.rooms.building(); } catch { return null; } };
  return self;
}
