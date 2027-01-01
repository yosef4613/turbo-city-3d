// "שומר האור" (r9-keeper) — הלילה עצמו: סערה, חושך במגדלור, הקומות, המעברים, הסוף, ומה שקורה כשיוצאים באמצע.
// העולם האמיתי לא משתנה: השעה היא תצוגה בלבד (clock.view), הסיפור עומד (ESC.on ב-missions/engine.js), והחושך הוא ESC.dark. end() מחזיר הכול, מכל מצב.
import * as THREE from 'three';
import { ESC } from '../../../shared/escape_state.js';
import { oneVoice } from '../../../shared/onevoice.js';
import { createEngine, freshState, MODES, SHELL, FLOOR } from './engine.js';
import { createOutside } from './outside.js';
import { createDeck } from './floors/f5_deck.js';
import { live } from './live.js';
import { LEVELS } from './levels/index.js';
import { AT } from './levels/l1_island.js';
import { ARRIVE, STOREY, TOWER } from './plan.js';
import { PEOPLE } from './people.js';
import { finale, cleanup } from './finale.js';
import { createSea } from './sea.js';

const HOME = [207, 2050], NATI = 'keeper_nati', DECK = 'lighthouse_deck';
export function createRun({ ctx, world, env, lm, call, mem, onEnd }) {
  const quick = !!ctx.test && !ctx.params.has('kslow'); // בבדיקות בלי המתנות; ‎&kslow — בקצב האמיתי
  const V = oneVoice(call); let TOD = 22.2, sea = null; const seaOwn = [];
  let G = null, out = null, deck = null, over = false, faults = 0, R = null, where = 'none', back = null, wx = 'clear', wasFrozen = false, scene = null, free = 0, moving = false, objT = '';
  const wait = (ms) => new Promise((r) => setTimeout(r, quick ? Math.min(ms, 30) : ms)), P = {}, pos = () => { const p = ctx.api('player'); return p.positionInto ? p.positionInto(P) || P : p.position(); };
  let near = 0;
  const host = {
    fast: quick, audio: { context: () => { try { return ctx.api('audio').context(); } catch { return null; } }, volume: () => (ctx.settings.get('volumeMaster') ?? 0.8) * (ctx.settings.get('volumeSfx') ?? 0.8) },
    free: () => !over && !scene && !moving && G && !G.busy && call('core', 'mode') === 'play' && !call('ui', 'isOpen'),
    save() { mem.S = G ? G.S : mem.S; }, fail: (e) => fault(e), toast: (t) => call('ui', 'toast', t, { icon: 'book', ms: 1800 }),
    objective(t) { if (hall()) t = 'לעלות במדרגות אל מגורי השומר'; if (t !== objT) { objT = t; call('ui', 'showObjective', t || ''); } },
    lock(on) { if (R) { R.locked = on || !!(G && (G.ui.open)); } else if (out) call('player', 'setControlEnabled', !on && !scene); },
    camera(cam, look) { if (R) { if (cam) { const y = R.plan.storeys[R.storey()].y; R.shot({ ...cam, y: cam.y + y }, { ...look, y: look.y + y }, 1e9); } else R.shot(null, null, 0); } else out.camera(cam, look); },
    hideMe(on) { call('player', 'setHidden', !!on); const m = call('player', 'puppetMesh'); if (m && m.isObject3D) m.visible = !on; }, // בצילום קרוב יוסף לא עומד מול המצלמה
    project(s) { const c = call('render', 'camera'); if (!c) return null; const v = R ? (() => { if (s.storey != null && s.storey !== R.storey()) return null; const w = R.world3(s.at[0], (s.y ?? 1.3), s.at[1], R.storey()); return new THREE.Vector3(w.x, w.y, w.z); })() : new THREE.Vector3(s.at[0], (deck ? deck.Y : env.H(s.at[0], s.at[1])) + (s.y ?? 1.4), s.at[1]); if (!v) return null; v.project(c); return v.z > 1 || Math.abs(v.x) > 0.97 || Math.abs(v.y) > 0.95 ? null : [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]; },
    go, quit: () => end('quit'), opened(n) { if (n === 1) G.say('הדלת נפתחה. זלמן השאיר בפנים עוד הפתעות.'); else if (R) G.say('השער של המדרגות נפתח. אפשר לעלות.'); }, cave() {},
    async secret() { mem.allShells = 1; await G.dialog(`<div style="text-align:center">${SHELL('#ffcf4a', '#8f6721', 110)}</div><p>זה הצדף שזלמן הסתיר כשהיה ילד. מהיום האור של המגדלור יכול להיות זהוב, בכל לילה: בחדר הפנס יש מתג.</p><div class="row"><button type="button" class="gold" data-v="ok">יפה!</button></div>`, { title: 'הסוד של זלמן', id: 'secret' }); },
  };
  const hall = () => !!R && R.B.id === 'keepernight' && R.storey() === 0;

  // ---------- התחלה והמשך ----------
  async function start(o = {}) {
    const s = o.fresh ? null : mem.S; let S = s && !s.done && LEVELS[s.lv] ? s : null; if (!S) S = freshState(MODES[o.mode] ? o.mode : 'medium');
    const p = pos(); back = { x: p.x, z: p.z, h: p.heading || 0, vid: call('player', 'vehicle') || null }; mem.back = { x: back.x, z: back.z, h: back.h }; ESC.on = 'keeper'; live.run = self; call('player', 'setControlEnabled', false);
    G = createEngine({ S, LEVELS, host }); G.ui.talking = V.on; G.ui.shade(true, S.t > 1 ? 'חוזרים אל הסערה…' : 'ליל סערה מעל האי'); await wait(520); if (over) return;
    if (R0() !== 'out') { try { lm.rooms.exit(); } catch { /* */ } } if (back.vid) call('player', 'exit');
    wasFrozen = ctx.clock.frozen; ctx.clock.view(TOD); ctx.clock.frozen = true; wx = mem.wx = call('render', 'weather') || 'clear'; call('render', 'setWeather', 'storm', 0); host.save();
    out = createOutside({ ctx, env, call, G, H: env.H }); sea = createSea({ THREE, call, env, own: seaOwn }); call('render', 'add', sea.root); const lv = S.lv; S.lv = lv === 0 ? 1 : lv; await out.mount(lv === 0 ? 1 : lv); if (over) return;
    call('player', 'teleport', AT.start[0], AT.start[1], Math.PI * 1.5); where = 'out'; nati(); await wait(700); if (over) return;
    if (S.t < 1 && !S.seen[1]) { await intro(); if (over) return; } else ESC.dark = true;
    if (S.lv === 1) { S.seen[1] ? G.enter(1) : G.enter(1); G.shown = true; G.hud(); call('player', 'setControlEnabled', true); G.ui.shade(false); if (lv === 0) go(0); } else { G.shown = true; await go(S.lv, true); }
  }
  const R0 = () => (lm.rooms ? lm.rooms.state() : 'out');
  // הפתיחה: האור דולק, ברק, חושך. נתי בטלפון
  async function intro() {
    ESC.dark = false; const y = env.H(196, 2050); scene = 'intro'; ctx.emit('scene:cine', { on: true }); const cam = (t) => call('render', 'setCameraOverride', { x: 236 - t * 6, y: y + 9 + t * 2, z: 2078 - t * 3, lx: 197, ly: y + 21, lz: 2050, fov: 50 });
    let t = 0; out.live = (dt) => { t += dt; cam(Math.min(1, t / 14)); }; cam(0); await wait(300); G.ui.shade(false);
    const line = async (who, text, ms, id) => { G.say(text, { who }); self.voice(id, who, text); await skip(ms); }; await wait(1800); if (over) return; G.snd.sfx('thunder', 1.2); G.ui.shade(true); ESC.dark = true; await wait(150); G.ui.shade(false); await wait(900); if (over) return;
    await line('נתי', 'יוסף? זה נתי, מהמגדלור. היה ברק, והאור כבה!', 4600); if (over) return; await line('נתי', 'סבא זלמן יצא בסירה לעזור לדייגים. וספינת הדואר באה ישר לסלעים.', 5200); if (over) return; await line('יוסף', 'אני בדרך. אל תזוז מהדלת.', 3400, 'keeper.start.y1'); if (over) return;
    G.ui.shade(true); await wait(420); out.live = null; call('render', 'setCameraOverride', null); scene = null; ctx.emit('scene:cine', { on: false });
  }
  /** מחכים או F */
  const skip = (ms) => new Promise((r) => { const t0 = performance.now(), f = () => { const d = performance.now() - t0, F = free && d > 350; if (over || d > (quick ? 30 : ms) && (quick || d > ms + 12000 || !V.on()) || F) { if (F) V.stop(); free = 0; r(); } else setTimeout(f, 40); }; free = 0; f(); });
  function nati() { try { const N = ctx.api('npc'); N.spawn(NATI, { x: AT.nati[0], z: AT.nati[1], heading: 1.4, look: PEOPLE.boy }); } catch { /* */ } }

  // ---------- מעברים ----------
  async function go(n, quiet) {
    if (moving || over) return; moving = true; G.closeWindow(); G.closeFocus(); if (where === 'deck') offDeck();
    try {
      if (n === 1) { if (R) { R.exit(R.doorId); R = null; await wait(300); } call('player', 'teleport', AT.start[0], AT.start[1], Math.PI * 1.5); out.show(true); G.enter(1); G.ui.shade(false); }
      else if (n === 0) { if (R) { R.exit(R.doorId); R = null; await wait(300); } await lm.rooms.enter('keepercave', { force: true }); G.ui.shade(false); }
      else { const si = STOREY[n], room = TOWER[si], a = ARRIVE[room].up; if (R && R.B.id === 'keepernight') R.travel(a, si, FLOOR[n]); else { if (R) { R.exit(R.doorId); R = null; await wait(300); } await lm.rooms.enter('keepernight', { force: true, room, at: [a.x, a.z], yaw: a.yaw, storey: si }); } G.ui.shade(false); }
    } finally { moving = false; } void quiet;
  }

  // המרפסת של חדר הפנס (rooms/lighthouse.deck.js): יוצאים מהחדר אל העולם, 28 מ' מעל הצוק, והקומה נשארת 5. חוזרים בפעולה "לחזור אל הפנס" של המרפסת
  async function toDeck() {
    if (moving || over || !R || !lm.decks) return; moving = true; G.closeWindow(); G.closeFocus();
    try { G.ui.shade(true); await wait(450); if (over || !R) return; R.exit(R.doorId); R = null; if (!lm.decks.open(DECK)) { where = 'out'; G.enter(1); return; } where = 'deck'; G.ui.deck = true; near = 1; sea.at(1); sea.step(0, ctx.clock.t); deck = createDeck({ env, call, ctx, G, D: lm.decks.def(DECK).dims, sea }); G.C(5).sync(); G.hud(); await wait(250); } catch (e) { fault(e); } finally { moving = false; if (G) G.ui.shade(false); }
  }
  function offDeck() { if (G) G.ui.deck = false; if (deck) { deck.dispose(); deck = null; } if (where === 'deck') where = 'out'; if (lm.decks && lm.decks.active()) lm.decks.close(); }

  // ---------- כל צעד ----------
  function step(dt) {
    if (over || !G) return; if (ctx.input.pressed('action')) free = 1;
    if (Math.abs(ctx.clock.tod - TOD) > 0.01) ctx.clock.view(TOD); ctx.clock.frozen = true; const RM = lm.rooms, st = RM.state();
    if (R && st !== 'entering' && (st !== 'in' || RM.R() !== R)) { R = null; where = 'out'; out.show(true); if (G.S.lv !== 1 && !moving) G.enter(1); nati(); }
    if (sea) { const n = Math.max(1, ...Object.keys(G.S.seen).map(Number)); near += ((n - 1) / 4 - near) * Math.min(1, dt * 0.05); sea.at(near); sea.step(dt, ctx.clock.t); }
    if (where === 'deck' && !moving) { if (lm.decks.active() === DECK) { if (G.ui.open) { call('player', 'setControlEnabled', false); call('ui', 'prompt', null); } deck.step(dt, pos(), !G.ui.open && !scene); } else if (st === 'out') { offDeck(); G.enter(1); nati(); } }
    if (!R && where === 'out' && st === 'out' && G.shown && !scene && !moving && G.S.lv !== 1) { if (!G.S.lv) call('player', 'teleport', AT.cave[0] - 8.4, AT.cave[1], Math.PI * 1.5); G.enter(1); nati(); } // יצאו בהליכה (מהמערה או מהמגדלור): שוב באי. לפני המערה עומדים קצת רחוק, כדי שהמצלמה לא תהיה בתוך הסלע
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
    get G() { return G; }, THREE, call, ctx, step, frame, fault, end, go, start, toDeck, where: () => (R ? R.B.id + ':' + R.room() : where), out: () => out, hall, get R() { return R; }, scene: () => scene, skip, wait, quick, sea: () => sea,
    /** השורה בקול, אם כבר הוקלטה (data/voices/QUEUE.json · keeper.*). נתי ילד: כתובית בלבד */
    voice(id, who, text) { V.say(who, text, id, { sub: false }); }, setLive: (f) => { if (out) out.live = f; }, setTod: (h) => { TOD = h; ctx.clock.view(h); },
    /** true או למה הדלת סגורה */
    door: () => (scene || moving ? 'רגע' : G && G.done(1) ? true : 'נעול במנעול מספרים'),
    entered(r) { offDeck(); R = r; where = 'in'; R.locked = false; if (out) out.show(false); call('ui', 'prompt', null); },
    left(r) { if (R === r) { R = null; where = 'out'; if (out && !over) out.show(true); } },
    enterLevel(n) { if (G && !over && G.S.lv !== n) G.enter(n); else if (G && !G.S.seen[n]) G.enter(n); },
    async light() { if (scene || !G.S.ready) return; const S = G.S; const v = S.gold.length < 10 || S.secret ? await G.dialog(`<p>העדשה מכוונת והמבער בוער. אספת ${S.gold.length} מתוך 10 צדפי זהב.</p>${S.gold.length < 10 ? '<p class="muted">אפשר גם לחזור לחפש את הצדפים שנשארו, ואז להדליק.</p>' : ''}<div class="row"><button type="button" class="gold" data-v="go">להדליק את האור</button><button type="button" data-v="no">עוד רגע</button></div>`, { title: 'המגדלור מוכן', id: 'light' }) : await G.dialog('<p>כל עשרת הצדפים אצלך, ובחוף מחכה מערה פתוחה. אפשר לבקר בה לפני שמדליקים.</p><div class="row"><button type="button" class="gold" data-v="go">להדליק את האור</button><button type="button" data-v="cave">קודם למערה</button></div>', { title: 'המגדלור מוכן', id: 'light' }); if (v === 'cave') go(0); if (v !== 'go') return; scene = 'finale'; try { await finale({ self, G, ctx, call, env, lm, mem, world, R, setScene: (s) => { scene = s; }, dropRoom: () => { R = null; } }); } catch (e) { fault(e); } finally { if (!over) end('done'); } },
  };

  // ---------- הסוף: מכל מצב, פעם אחת, והכול חוזר ----------
  function end(why) {
    if (over) return; over = true; V.stop(); host.save(); if (why === 'load') delete live.run; if (scene) ctx.emit('scene:cine', { on: false }); const inRoom = R || (cur() && /^keeper/.test(cur())); scene = null; const T = (f) => { try { f(); } catch (e) { ctx.warn('שומר האור, יציאה: ' + (e && e.message)); } };
    T(() => { if (G) G.dispose(); host.hideMe(false); }); T(() => { ESC.on = ''; ESC.dark = false; ESC.gold = !!mem.gold; }); T(() => { if (inRoom && why !== 'load') lm.rooms.exit(); }); T(offDeck); T(() => { if (lm.decks && lm.decks.active()) lm.decks.close(); }); T(() => { if (out) out.dispose(); }); T(() => { if (sea) { call('render', 'remove', sea.root); sea.dispose(); for (const o of seaOwn) if (o.dispose) o.dispose(); sea = null; } cleanup(ctx); }); T(() => { ctx.api('npc').despawn(NATI); });
    T(() => { ctx.clock.view(null); ctx.clock.frozen = wasFrozen; }); T(() => { if (mem.wx && why !== 'load') { call('render', 'setWeather', wx, 0); delete mem.wx; } if (why !== 'load') delete mem.back; }); T(() => { call('render', 'setCameraOverride', null); call('ui', 'prompt', null); if (objT) call('ui', 'showObjective', ''); });
    live.run = null; T(() => { call('player', 'setControlEnabled', true); if (back && why !== 'load') { const go2 = () => { call('player', 'teleport', back.x, back.z, back.h); }; go2(); if (inRoom) setTimeout(() => { if (!ESC.on) go2(); }, 120); } });
    if (why === 'quit' && G) call('ui', 'toast', 'הלילה נשמר. ממשיכים דרך "חדרי בריחה"', { icon: 'info', ms: 4200 }); if (why === 'fail') call('ui', 'toast', 'משהו השתבש, וחזרת לעיר. הלילה נשמר', { icon: 'info', ms: 4200 }); G = null; onEnd(why); ctx.emit('escape:end', { id: 'keeper', why });
  }
  const cur = () => { try { return lm.rooms.building(); } catch { return null; } };
  return self;
}
