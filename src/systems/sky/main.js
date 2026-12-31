// השמיים — הקוד שנטען ליד המקומות: הקפיצה, בית הספר לצניחה, מרפסות הקפיצה, הכדורים, הספינה והאתגרים.
import { speak } from './voice.js';
import { AIR } from '../../shared/air_plan.js';
import { SKYPAD } from '../city/skytower/layout.js';
import { fortW, FORT } from '../../shared/fortress.js';
import { createHud } from './hud.js';
import { createChute, MIN_JUMP } from './chute.js';
import { createBalloons } from './balloon/index.js';
import { createAirship } from './ship/index.js';
import { createChallenges } from './challenges.js';
import { buildPlaces, target } from './places.js';
import { fx, fz, ils, cloth } from './kit.js';

export function createMain({ ctx, store, call, holy }) {
  const P = () => ctx.api('player'), A = () => (ctx.api('vehicles') || {}).air, sfx = (id, volume = 0.6) => call('audio', 'play', id, { volume });
  let cfg = null, hud = null, chute = null, places = null, menu = null, menuN = 0, balloons = null, airship = null, trials = null, course = null, plane = null, slow = 0, t = 0; const mods = [];
  let lens = 0; const toast = (x, icon = 'info', ms = 4200) => call('ui', 'toast', x, { icon, ms }), say = (k) => { const x = cfg.lines[k]; speak(call, cfg.instructor, x, 'n.' + k); };
  const ask = (title, opts) => { const id = 'sky:' + ++menuN; menu = { id, opts }; call('ui', 'choice', id, title, opts.map((o, i) => ({ id: i, label: o.label })).concat([{ id: -1, label: 'לסגור' }])); };
  const pay = (n, why) => (n <= 0 ? true : call('economy', 'spend', n, 'sky:' + why) !== false);
  /** למה אי אפשר עכשיו, או null */
  function blocked() {
    if (holy()) return 'בשבת לא טסים. שבת שלום'; if ((call('police', 'wanted') || 0) > 0) return 'לא עכשיו, המשטרה מחפשת אותך'; const a = call('missions', 'active'); if (a && (a.scene || a.timeLeft != null || a.locked)) return 'קודם מסיימים את השלב של המשימה';
    if (call('air', 'session') || call('air', 'jobInfo')) return 'קודם מסיימים את הטיסה'; return null;
  }
  const busy = () => { for (const m of mods) { const b = m.busy(); if (b) return b; } return chute ? (chute.on() ? 'chute' : chute.roof() ? 'roof' : false) : false; };

  // ---------- הקפיצה מכלי טיס ----------
  function tryJump(vid) {
    const a = A(), s = a && a.state(vid); if (!s || s.ground) return false;
    if (!store.chute) { if (s.agl > 45 && store.told < 3) { store.told++; toast('עם מצנח על הגב E קופץ מכאן. קורס חינם אצל נחשון, בשדה התעופה', 'plane', 5200); return true; } return false; }
    if (holy()) return false; const m = call('missions', 'active');
    if (m && (m.needVid === vid || m.scene || m.locked)) { toast('המשימה צריכה אותך בכלי הטיס. קודם מסיימים אותה', 'info'); return true; } if (call('air', 'session') || (call('air', 'jobInfo') || {}).vid === vid) { toast('באמצע שיעור או עבודה לא קופצים', 'info'); return true; }
    if (s.agl < MIN_JUMP) { toast(`נמוך מדי לקפיצה. צריך לפחות ${MIN_JUMP} מטר מעל הקרקע`, 'info'); return true; }
    const h = s.heading, v = s.kmh / 3.6 * 0.8, side = h + Math.PI / 2; if (!P().leaveAir()) return false; const pad = a.goHome(vid); ctx.emit('sky:jumped', { vid, pad });
    chute.start({ x: s.x + fx(side) * 2.6, y: s.y - 0.4, z: s.z + fz(side) * 2.6, heading: h, vx: fx(h) * v + fx(side) * 2.5, vz: fz(h) * v + fz(side) * 2.5, vy: Math.min(0, s.vs) - 1, from: s.air }); if (pad && store.n.jumps < 3) toast(`כלי הטיס חוזר לבד אל ${pad.name}`, 'plane', 4600); return true;
  }

  // ---------- בית הספר לצניחה ----------
  const SC = () => cfg.school;
  function lift(o) { // המסוק של בית הספר מעלה, וקופצים ממנו
    call('ui', 'fade', true, 300); const go = () => {
      const c = SC(), ang = 0.9, d = 420, x = c.x + Math.sin(ang) * d, z = c.z - Math.cos(ang) * d, h = Math.atan2(c.x - x, -(c.z - z)), y = o.y || 560, a = A();
      if (call('player', 'mode') === 'drive') call('player', 'exit'); plane = a && a.ready && a.types().includes('heli_light') ? { vid: a.spawn('heli_light', { x: x - fx(h) * 2, z: z - fz(h) * 2, y: 3, alt: y - 1, heading: h }, { color: '#E8EDF0' }), t: 0 } : null;
      chute.start({ x: x + fx(h + 1.57) * 2.8, y, z: z + fz(h + 1.57) * 2.8, heading: h, vx: fx(h) * 9, vz: fz(h) * 9, vy: 0, from: o.course ? 'course' : 'heli', course: o.course }); if (plane && plane.vid) a.goHome(plane.vid); call('ui', 'fade', false, 500);
    }; if (ctx.test) go(); else setTimeout(go, 340);
  }
  function startCourse() { const b = blocked(); if (b) { toast(b); return false; } course = { t: 0, i: 0 }; say('c1'); lift({ course: true }); return true; }
  function courseStep(dt) {
    if (!course) return; course.t += dt; const s = chute.state(); if (!s) return; const k = course.i;
    if (k === 0 && s.t > 3.6) { say('c2'); course.i = 1; } else if (k === 1 && s.agl < 330) { say('c3'); course.i = 2; } else if (k <= 2 && s.ph === 'canopy' && s.open > 0.9) { say('c4'); course.i = 3; } else if (k === 3 && s.agl < 45) { say('c5'); course.i = 4; }
  }
  function schoolMenu() {
    const b = blocked(); if (b) { toast(b); return false; }
    if (!store.chute) { ask('בית הספר לצניחה', [{ label: 'קורס קצר וקפיצה ראשונה · חינם', run: startCourse }]); return false; }
    const m = chute.specOf(store.chute.model); ask(`בית הספר לצניחה · המצנח שלך: "${m.name}"`, [{ label: `המסוק מעלה אותך וקופצים · ${ils(SC().lift)}`, run: () => { if (pay(SC().lift, 'lift')) lift({}); else toast('אין מספיק כסף', 'coin'); } }, { label: 'אתגרים ומדליות', run: () => trials.menu('school') }, { label: 'מצנחים למכירה', run: shop }, { label: 'צבע אחר למצנח · ' + ils(150), run: colors }, { label: 'שוב את הקורס של נחשון', run: startCourse }]); return false;
  }
  function shop() { ask('איזה מצנח?', cfg.chutes.map((c) => ({ label: `"${c.name}" · ${c.desc} · ${store.chute.model === c.id ? 'אצלך' : ils(c.price)}`, run: () => { if (store.chute.model === c.id) return; if (!pay(c.price, 'chute')) { toast('אין מספיק כסף', 'coin'); return; } store.chute = { ...store.chute, model: c.id }; chute.prepare(); toast(`"${c.name}" ארוז על הגב. בהצלחה!`, 'trophy'); ctx.emit('sky:bought', { what: 'chute', id: c.id }); } }))); }
  function colors() { ask('הצבע של המצנח', cfg.colors.map((c) => ({ label: c.name, run: () => { if (store.chute.color === c.id) return; if (!pay(150, 'color')) { toast('אין מספיק כסף', 'coin'); return; } store.chute = { ...store.chute, color: c.id }; chute.prepare(); toast('נתפר ונארז מחדש', 'info'); } }))); }

  // ---------- מרפסות הקפיצה ----------
  const jumps = [];
  function jumpFrom(j) { const b = blocked(); if (b) { toast(b); return false; } if (!store.chute) { toast('כאן קופצים עם מצנח. קורס חינם אצל נחשון, בשדה התעופה', 'plane', 5200); return false; } chute.start({ x: j.x + fx(j.h) * 2.4, y: j.y + 1.1, z: j.z + fz(j.h) * 2.4, heading: j.h, vx: fx(j.h) * 6.5, vz: fz(j.h) * 6.5, vy: 3.2, from: 'deck' }); return false; }
  function setup() {
    const a = A(), sp = a.pad('sky_tower'); if (sp) { const r = SKYPAD.r - 1.4, h = Math.atan2(SKYPAD.dir.x, -SKYPAD.dir.z); jumps.push({ id: 'skytower', name: 'מרפסת הקפיצה של מגדל הרקיע', x: sp.x + fx(h) * r, z: sp.z + fz(h) * r, y: sp.y, h }); }
    { const [x, z] = fortW(100.6, 1.5), q = fortW(140, 1.5), y = FORT.top - 24; jumps.push({ id: 'fortress', name: 'מרפסת הקפיצה של המבצר', x, z, y, h: Math.atan2(q[0] - x, -(q[1] - z)) }); }
    for (const j of jumps) call('ui', 'addPlace', { id: 'sky:' + j.id, name: 'לקפוץ במצנח', sub: j.name, x: j.x, z: j.z, r: 3.2, when: () => { const p = P().position(); return !busy() && !!p && Math.abs(p.y - j.y) < 3 && call('player', 'mode') === 'foot'; }, open: () => jumpFrom(j) });
    call('ui', 'addPlace', { id: 'sky:school', name: 'בית הספר לצניחה', get sub() { return store.chute ? 'לקפוץ, מצנחים וצבעים' : 'קורס קצר וקפיצה ראשונה, חינם'; }, x: SC().x, z: SC().z, r: 4.5, when: () => !busy() && call('player', 'mode') === 'foot', open: schoolMenu });
    places = buildPlaces({ ctx, call, cfg, jumps, instructor: cfg.instructor }); void AIR;
  }

  return {
    async init() {
      cfg = await ctx.data.json('sky/sky.json'); hud = createHud(ctx.el.hud); chute = createChute({ ctx, call, store, cfg, hud, sfx }); cloth(); balloons = createBalloons({ ctx, call, store, cfg, hud, sfx, holy, toast, ask, pay, blocked, chute: () => chute, say: (who, x, id) => speak(call, who, x, id) }); airship = createAirship({ ctx, call, store, holy, toast, ask, pay, blocked, chute: () => chute }); mods.push(balloons, airship); trials = createChallenges({ ctx, call, store, cfg, hud, sfx, chute: () => chute, balloons: () => balloons, lift, toast, blocked, ask, target }); setup(); await chute.prepare();
      ctx.on('ui:choice', (e) => { if (!menu || !e || e.id !== menu.id) return; const q = menu; menu = null; const o = q.opts[e.choice]; if (o && o.run) o.run(); });
      ctx.on('sky:done', (e) => { if (e.course && course) { course = null; if (!store.chute) { store.chute = { model: 'anan', color: 'gold' }; say('c6'); toast('המצנח שלך! E קופץ ממסוק, ממטוס ומספינת האוויר, ו-F ממרפסת קפיצה', 'trophy', 7000); ctx.emit('sky:course', {}); } } });
      ctx.on('sky:cut', () => abort('cut')); // קפצו למקום אחר (מפה, משימה) באמצע האוויר
      ctx.on('police:busted', () => { if (busy()) abort('police'); });
    },
    update(dt) {
      t += dt; // מצלמת הטלפון ביד: E ו-F ו-C שלה, לא קפיצה מהסל ולא שחרור (גם רגע אחרי שהיא נסגרת)
      const cam = !!(ctx.engine && ctx.engine.phoneCam); hud.veil(cam); if (cam) lens = 0.25; else if (lens > 0) lens -= dt; if (lens > 0) for (const k of ['use', 'action', 'camera']) if (ctx.input.pressed(k)) ctx.input.consume(k);
      chute.step(dt); courseStep(dt); for (const m of mods) m.update(dt); trials.step(dt); if (plane && (plane.t += dt) > 14) { if (plane.vid) call('vehicles', 'despawn', plane.vid); plane = null; }
      if ((slow -= dt) <= 0) { slow = 0.5; const p = P().position(); if (p) { places.near(p); balloons.near(p); } }
    },
    frame(alpha, real) { chute.frame(alpha); places.frame(t); for (const m of mods) m.frame(alpha, real); },
    busy, tryJump, abort, balloons: () => balloons, airship: () => airship, trials: () => trials, photoList, blocked, startCourse, chute: () => chute, jumps: () => jumps.map((j) => ({ ...j })), jumpFrom: (id) => { const j = jumps.find((q) => q.id === id); return j ? (jumpFrom(j), chute.on()) : false; }, schoolMenu,
    keys: () => { for (const m of mods) { const k = m.keys(); if (k) return k; } return chute ? chute.keys() : null; },
    state: () => { for (const m of mods) { const s = m.state(); if (s) return s; } return chute ? chute.state() : null; },
    loaded() { course = null; menu = null; chute.prepare(); },
    dispose() { chute.dispose(); hud.dispose(); places.dispose(); for (const m of mods) m.dispose(); trials.dispose(); },
  };
  /** מה שרואים בשמיים, למצלמת הטלפון (goals/album) */
  function photoList() { const L = balloons ? balloons.flock().filter((b) => b.y > 25).map((b) => ({ kind: 'balloon', x: b.x, y: b.y, z: b.z, h: 25, w: 17 })) : [], s = airship && airship.plan(); if (s && !s.aboard && s.mode !== 'dock') L.push({ kind: 'airship', x: s.x, y: s.y, z: s.z, h: 26, w: 80 }); return L; }
  function abort(why) { if (trials) trials.clean(); course = null; let r = false; for (const m of mods) if (m.busy()) r = m.abort(why) || r; return chute.abort(why) || r; }
}
