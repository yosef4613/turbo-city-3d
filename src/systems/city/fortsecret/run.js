// "סוד המבצר" (r9-escape-hard) — הלילה עצמו: כניסה, מקומות, מצלמה, מעברים, סוף, ומה שקורה כשיוצאים באמצע.
// העולם האמיתי לא משתנה: השעה היא תצוגה בלבד (clock.view), הסיפור עומד (ESC.on), ונפח ההליכה של המבצר חוזר ב-end(), מכל מצב.
import { ESC } from '../../../shared/escape_state.js';
import { oneVoice } from '../../../shared/onevoice.js';
import { addVolume } from '../../../shared/volumes.js';
import { fortVolume, fortW, fortL, fortHeading, FORT } from '../../../shared/fortress.js';
import { createEngine, freshState } from './engine.js';
import { createKit } from './kit.js';
import { secretVolume, zoneAt } from './layout.js';
import { MODES, Y } from './data.js';
import { LINES } from './lines.js';
import * as top from './top.js';
import * as water from './water.js';
import * as works from './works.js';
import * as deep from './deep.js';
import * as palace from './palace.js';

const PARTS = [top, water, works, deep, palace], TOD = 22.4, START = { a: 14, b: -43.3, y: Y, d: [0, 1] };
export function createRun({ ctx, env, lm, call, mem, onEnd }) {
  const quick = !!ctx.test && !ctx.params.has('kslow'), wait = (ms) => new Promise((r) => setTimeout(r, quick ? Math.min(ms, 30) : ms)), P = {}, V = oneVoice(call);
  let G = null, kit = null, vol = null, over = false, faults = 0, back = null, wx = 'clear', frozen0 = false, scene = null, moving = false, cam = null, sweep = null, skipF = 0, objT = '', hintKey = '', posT = 0, B = [], L = { a: 0, b: 0, y: 0, h: 0 }, t = 0, meshes = {}, Z = {};
  const pos = () => { const p = ctx.api('player'); return p.positionInto ? p.positionInto(P) || P : p.position(); };
  const local = () => { const p = pos(), q = fortL(p.x, p.z); L.a = q[0]; L.b = q[1]; L.y = p.y; L.h = p.heading || 0; return L; };
  const put = (s) => { const p = fortW(s.a, s.b); call('player', 'teleport', p[0], p[1], s.h != null ? s.h : fortHeading(s.d[0], s.d[1]), s.y); local(); };
  const host = {
    fast: quick, audio: { context: () => { try { return ctx.api('audio').context(); } catch { return null; } }, volume: () => (ctx.settings.get('volumeMaster') ?? 0.8) * (ctx.settings.get('volumeSfx') ?? 0.8) },
    free: () => !over && !scene && !moving && G && !G.busy && call('core', 'mode') === 'play' && !call('ui', 'isOpen'),
    save() { if (G) { G.S.zone = host.zone(); mem.S = G.S; } }, auto() { if (!ctx.test) setTimeout(() => { if (!over) call('core', 'save', 'auto'); }, 1500); }, fail: (e) => fault(e), toast: (x) => call('ui', 'toast', x, { icon: 'book', ms: 1800 }), objective(x) { if (x !== objT) { objT = x; call('ui', 'showObjective', x || ''); } },
    lock(on) { call('player', 'setControlEnabled', !on && !scene && !moving); }, camera(c, l) { cam = c ? camOf(c, l) : null; if (cam && Math.hypot(cam.lx - cam.x, cam.lz - cam.z) > 0.2) { const p = pos(); call('player', 'teleport', p.x, p.z, Math.atan2(cam.lx - cam.x, -(cam.lz - cam.z)), p.y); } /* המפה הקטנה פונה לאותו כיוון כמו המצלמה */ if (!cam) call('render', 'setCameraOverride', null); }, hideMe(on) { call('player', 'setHidden', !!on); const m = call('player', 'puppetMesh'); if (m && m.isObject3D) m.visible = !on; },
    zone: () => zoneAt(L.a, L.b, L.y), near(list) { const z = host.zone(), f = (p) => (p.zone === z ? 0 : 500) + (p.at ? Math.hypot(p.at[0] - L.a, p.at[1] - L.b) : 0); return list.slice().sort((x, y) => f(x) - f(y))[0]; },
    sync() { if (G && !over) for (const q of B) if (q.sync) { try { q.sync(G); } catch (e) { fault(e); } } }, quit: () => end('quit'), unstick() { put(PARTS_SAFE()); },
  };
  const camOf = (c, l) => { const p = fortW(c.a, c.b), q = fortW(l.a, l.b); return { x: p[0], y: c.y, z: p[1], lx: q[0], ly: l.y, lz: q[1], fov: c.fov || 46 }; };
  const PARTS_SAFE = () => { const z = host.zone(); return z === 2 && G.solved('arch') ? works.SAFE : z === 1 || z === 2 ? water.SAFE : z === 3 && G.solved('sluice') ? palace.SAFE : G.solved('gate') ? top.SAFE : START; };

  // ---------- התחלה והמשך ----------
  async function start(o = {}) {
    let S = !o.fresh && mem.S && !mem.S.done ? mem.S : null; const fresh = !S; if (!S) S = freshState(MODES[o.mode] ? o.mode : 'hard');
    const p = pos(); back = { x: p.x, z: p.z, h: p.heading || 0, y: p.y, vid: call('player', 'vehicle') || null }; mem.back = { x: back.x, z: back.z, h: back.h, y: back.y }; ESC.on = 'fort'; call('player', 'setControlEnabled', false);
    const PUZ = {}, ITEMS = {}, spots = []; for (const m of PARTS) { Object.assign(PUZ, m.PUZ); Object.assign(ITEMS, m.ITEMS); spots.push(...m.spots(self)); }
    G = createEngine({ S, PUZ, ITEMS, spots, host }); self.G = G; G.ui.talking = V.on; mem.S = S; G.ui.shade(true, fresh ? 'לילה במבצר הצוק' : 'חוזרים אל המבצר…'); await wait(520); if (over) return;
    try { if (lm.rooms && lm.rooms.state() !== 'out') lm.rooms.exit(); } catch { /* */ } if (back.vid) call('player', 'exit');
    frozen0 = ctx.clock.frozen; ctx.clock.view(TOD); ctx.clock.frozen = true; wx = mem.wx = call('render', 'weather') || 'clear'; call('render', 'setWeather', 'clear', 0);
    put(START); lm.fortress.load(); const t0 = performance.now(); while (!lm.fortress.near() && performance.now() - t0 < 25000) await new Promise((r) => setTimeout(r, 60)); if (over) return; if (!lm.fortress.near()) throw new Error('המבצר הקרוב לא נטען');
    vol = secretVolume(); addVolume(vol.v); self.D = vol.D; kit = createKit(env); self.kit = kit;
    for (const [i, m] of PARTS.entries()) { kit.into(['top', 'pool', 'works', 'works', 'palace'][i]); B.push(m.build(self, kit)); await wait(20); if (over) return; }
    lm.fortress.near().group.traverse((m) => { if (/^fortress-(main|cistern|signs|people)$/.test(m.name)) meshes[m.name.slice(9)] = m; });
    kit.into('end'); for (const g of kit.root.children) Z[g.name.slice(14)] = g; call('render', 'add', kit.root); const r = ctx.api('render'); try { if (r.prewarm) await Promise.race([r.prewarm(kit.root), new Promise((q) => setTimeout(q, 5000))]); } catch { /* ייבנה בציור הראשון */ } if (over) return;
    host.sync(); for (const q of B) if (q.snap) q.snap(G); put(S.pos || START); await wait(500); if (over) return;
    if (fresh) { await intro(); if (over) return; } G.shown = true; G.hud(); call('player', 'setControlEnabled', true); G.ui.shade(false);
  }
  const line = async (id) => { const l = LINES[id]; if (!l || over || !G || G.dead) return; G.say(l[1], l[0]); V.say(l[0], l[1], id, { sub: false }); await skip(l[2]); };
  const skip = (ms) => new Promise((r) => { const t0 = performance.now(), f = () => { const d = performance.now() - t0, F = skipF && d > 350; if (over || d > (quick ? 30 : ms) && (quick || d > ms + 12000 || !V.on()) || F) { if (F) V.stop(); skipF = 0; r(); } else setTimeout(f, 40); }; skipF = 0; f(); });
  /** קטע מצולם: fn(play) — בלי שליטה; play(t => מצלמה) */
  async function cine(name, fn) { scene = name; call('player', 'setControlEnabled', false); call('ui', 'prompt', null); hintKey = ''; ctx.emit('scene:cine', { on: true }); try { await fn((f) => { sweep = f ? { f, t: 0 } : null; if (f) apply(0); }); } finally { sweep = null; scene = null; ctx.emit('scene:cine', { on: false }); if (!over) { call('render', 'setCameraOverride', null); call('player', 'setControlEnabled', true); } } }
  const apply = (dt) => { if (sweep) { sweep.t += dt; const c = sweep.f(sweep.t); if (c) call('render', 'setCameraOverride', c.x != null ? c : camOf(c, c.l)); } };
  const intro = () => cine('intro', async (play) => {
    play((s) => { const k = Math.min(1, s / 20), a = 118 - k * 26, b = -74 + k * 6; return { a, b, y: Y - 26 + k * 14, fov: 48, l: { a: 26 - k * 8, b: -8, y: Y - 6 } }; }); await wait(300); G.ui.shade(false); await wait(1500);
    await line('fort.start.1'); await line('fort.start.2'); if (over) return; play((s) => ({ a: 13.4, b: -47.6 + Math.min(1, s / 9) * 1.2, y: Y + 2.6, fov: 54, l: { a: 14, b: -38, y: Y + 2.0 } })); await line('fort.start.3'); await line('fort.start.4');
  });
  /** מעבר קצר בחושך */
  async function pass(s, fn) { if (moving || over) return; moving = true; call('player', 'setControlEnabled', false); G.ui.shade(true); await wait(420); if (over) return; put(s); if (fn) fn(); host.sync(); await wait(160); moving = false; if (over) return; call('player', 'setControlEnabled', true); G.ui.shade(false); }

  // ---------- כל צעד ----------
  const prompt = (h) => { const k = h ? h.text + '|' + (h.sub || '') : ''; if (k === hintKey) return; hintKey = k; call('ui', 'prompt', h); };
  function step(dt) {
    if (over || !G) return; t += dt; if (ctx.input.pressed('action')) skipF = 1; if (Math.abs(ctx.clock.tod - TOD) > 0.01) ctx.clock.view(TOD); ctx.clock.frozen = true; local();
    if (kit) kit.waterStep(dt); if (vol) for (const q of B) if (q.step) q.step(G, dt, t); if (scene) { apply(dt); call('player', 'setControlEnabled', false); }
    document.body.classList.toggle('fs-map', !!call('ui', 'isOpen')); if (!G.shown) return; if (!scene && !moving) {
      const d = Math.hypot(L.a - 10, L.b); if (d > 128 || L.y < Y - 60) { put(G.solved('gate') ? top.SAFE : START); G.say('הלילה עוד לא נגמר. המבצר מחכה.'); }
      if (G.ui.open) { call('player', 'setControlEnabled', false); prompt(null); } else spotStep(dt);
      if ((posT -= dt) <= 0 && !G.ui.open) { posT = 1; G.S.pos = { a: +L.a.toFixed(2), b: +L.b.toFixed(2), y: +L.y.toFixed(2), h: +L.h.toFixed(2) }; }
    } else prompt(null);
    G.step(dt); faults = Math.max(0, faults - dt * 0.05);
  }
  function spotStep() {
    if (G.busy || call('player', 'mode') !== 'foot') { prompt(null); return; } let b = null, bd = 1e9; for (const s of G.spots()) { const d = Math.hypot(s.a - L.a, s.b - L.b); if (Math.abs((s.y ?? Y) - L.y) < (s.dy || 1.6) && d < (s.r || 1.6) && d - (s.pri || 0) < bd) { b = s; bd = d - (s.pri || 0); } }
    self.spot = b ? b.id : null; if (!b) { prompt(null); return; } prompt({ keys: ['F'], text: G.val(b.text), sub: G.val(b.sub) || '' }); if (ctx.input.pressed('action')) { ctx.input.consume('action'); prompt(null); G.run(b); }
  }
  function frame() { if (over || !G) return; if (cam && !scene) call('render', 'setCameraOverride', cam); G.frame(); const z = scene === 'finale' ? 0 : host.zone(); if (meshes.main) { if (z === 2) meshes.main.visible = false; if (z === 1) meshes.cistern.visible = true; } if (Z.top) { const f = scene === 'finale'; Z.top.visible = f || z === 0 || z === 3; Z.pool.visible = z < 2 && !f; Z.works.visible = z === 2; Z.palace.visible = f || z === 3 || z === 0; } if (kit) kit.face(call('render', 'camera')); for (const q of B) if (q.frame) q.frame(z, !!scene); }
  function fault(e) { ctx.warn('סוד המבצר: ' + ((e && e.stack) || e)); self.err = (e && e.stack) || String(e); if (++faults >= 3) end('fail'); }

  const self = { ctx, call, lm, mem, env, start, step, frame, fault, end, line, skip, wait, quick, cine, pass, put, local: () => L, host, pos, camOf, G: null, D: null, kit: null, spot: null, scene: () => scene, moving: () => moving, setMoving: (v) => { moving = v; }, home: () => back, setTod: (h) => ctx.clock.view(h), parts: () => B, goto: (s) => put(s) };

  // ---------- הסוף: מכל מצב, פעם אחת, והכול חוזר ----------
  function end(why) {
    if (over) return; if (G && !G.S.done) host.save(); over = true; V.stop(); const T = (f) => { try { f(); } catch (e) { ctx.warn('סוד המבצר, יציאה: ' + (e && e.message)); } }; if (scene) ctx.emit('scene:cine', { on: false }); scene = null;
    T(() => { if (G) G.dispose(); host.hideMe(false); }); for (const q of B) T(() => q.dispose && q.dispose()); T(() => { if (kit) { call('render', 'remove', kit.root); kit.dispose(); } }); T(() => addVolume(fortVolume())); T(() => { ESC.on = ''; });
    T(() => { ctx.clock.view(null); ctx.clock.frozen = frozen0; }); T(() => { if (mem.wx && why !== 'load') { call('render', 'setWeather', wx, 0); delete mem.wx; } if (why !== 'load') delete mem.back; }); T(() => { call('render', 'setCameraOverride', null); call('ui', 'prompt', null); if (objT) call('ui', 'showObjective', ''); });
    T(() => { if (meshes.main) meshes.main.visible = true; }); T(() => { call('player', 'setControlEnabled', true); if (back && why !== 'load') call('player', 'teleport', back.x, back.z, back.h, back.y); });
    if (!ctx.test && (why === 'quit' || why === 'done')) call('core', 'save', 'auto'); if (why === 'quit') call('ui', 'toast', 'הלילה נשמר. ממשיכים דרך "חדרי בריחה"', { icon: 'info', ms: 4200 }); if (why === 'fail') call('ui', 'toast', 'משהו השתבש, וחזרת לעיר. ההתקדמות נשמרה', { icon: 'info', ms: 4200 }); G = self.G = null; onEnd(why); ctx.emit('escape:end', { id: 'fort', why });
  }
  void FORT; return self;
}
