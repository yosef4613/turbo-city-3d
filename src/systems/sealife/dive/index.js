// הצלילה החופשית (מכונה 139): F מכל סירה שעומדת במים עמוקים, או מחוף האי. נטען ונבנה בחלקים קטנים כשנמצאים ליד הים (sealife/index.js).
// הבסיס — הצלילה של משימה m20 (missions/actions/ch4_dive.js): יוסף הוא player.puppet בתנוחת 'swim', בשכבת ציור משלו, והסירה מחכה למעלה.
// מה שונה: חליפה מלאה ומסכה, מצלמה שהעכבר מסובב, עולם לפי המקום במפה (world.js), חיות שמגיבות (actors.js), ואוויר שלא מפסידים בגללו:
// כשהוא נגמר יוסף עולה לבד, נושם, וממשיכים.
import * as THREE from 'three';
import { createDiveWorld, DIVE_LAYER2 as LAYER, REEF, reefK, RANGE } from './world.js';
import { createActors, FACTS } from './actors.js';
import { PARTS } from './reef_geo.js';
import { diverParts, SUIT } from './gear.js';
import { divePose } from './pose.js';
import * as F3 from '../../fishing/models/index.js';
import './dive.css';

const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), fx = (h) => Math.sin(h), fz = (h) => -Math.cos(h);
const ROOT = document.documentElement;
export const AIR = 100, PAY = { shell: 25, coin: 60, part: 150, set: 1500, meet: 60, all: 500 };
const el = (c, t = 'div') => { const e = document.createElement(t); if (c) e.className = c; return e; };

export function createDive(ctx, store) {
  const call = (id, fn, ...a) => { const A = ctx.api(id); return A && typeof A[fn] === 'function' ? A[fn](...a) : undefined; };
  const P = () => ctx.api('player'), W = createDiveWorld(ctx), A = createActors(ctx, W), inp = ctx.input; let built = false, warm = null, S = null, gear = null, t = 0;
  W.root.add(A.root);
  const sfx = (id, volume = 0.6) => call('audio', 'play', id, { volume });
  // ---------- הבנייה, ברקע ----------
  function build(deadline = Infinity) {
    while (!built) { if (!(W.left() ? (W.step(), true) : A.ready ? false : (A.step(), true))) { built = true; W.layer(W.root); call('render', 'add', W.root); } if (performance.now() >= deadline) return !built; } return false;
  }
  /** בונה הכול בזמן פנוי, ומקמפל את השיידרים לשכבה של הצלילה — לפני שצוללים */
  function prepare() {
    if (warm) return warm;
    warm = (async () => {
      if (ctx.sync ?? ctx.test) build(); else await new Promise((ok) => { const go = (dl) => { const more = build(dl); if (!more) ok(); return more; }; if (ctx.defer) ctx.defer(go, { key: 'reef-build', maxWaitMs: 200 }); else { build(); ok(); } });
      await F3.setup(ctx); W.low = call('render', 'quality') !== 'high'; W.place(REEF.x, REEF.z, {}); A.place(); W.layer(W.root); gear = gear || diverParts(); gear.layer(LAYER);
      const y = P().puppetMesh && P().puppetMesh(), g = new THREE.Group(); for (const o of Object.values(gear.parts)) g.add(o); W.root.add(g); W.layer(g); W.root.visible = true; /* האורות של הצלילה נספרים רק כשהם גלויים — אחרת מתקמפלות תוכניות אחרות */ try { await call('render', 'prepare', W.root, { layer: LAYER }); if (y) await call('render', 'prepare', y, { layer: LAYER }); } catch (e) { ctx.warn('צלילה: חימום — ' + (e && e.message)); } W.root.visible = false; g.removeFromParent(); A.clear(); return true;
    })().catch((e) => { ctx.warn('הצלילה לא נבנתה: ' + (e && (e.stack || e.message))); warm = null; return false; });
    return warm;
  }
  // ---------- מאיפה צוללים ----------
  const depth = (x, z) => (call('world', 'isWater', x, z) ? -(call('world', 'heightAt', x, z) || 0) : 0);
  /** { from: 'boat' | 'shore', x, z, heading, vid } — או null, ו-why מסביר */
  function spot() {
    const p = P().position(), vid = P().vehicle(); if (!p || S || P().puppetOn()) return null; if (P().crewed && P().crewed()) return null;
    const m = call('missions', 'active'); if (m && (m.scene || m.timeLeft != null || (m.target && Math.hypot(m.target.x - p.x, m.target.z - p.z) < 140) || /dive|boat|sea|wreck/.test(m.type || ''))) return null; // המשימה קורית כאן ועכשיו
    if (vid && call('boats', 'helmPlace')) return null; // נגמר הדלק (F — סירת הגרירה) או עמדת הדלק: ה-F הזה קודם לצלילה
    if (vid) { const tm = call('vehicles', 'telemetry', vid); if (!tm || tm.kind !== 'boat' || Math.abs(p.kmh || 0) > 9 || depth(p.x, p.z) < 2.8 || (p.x > 812 && p.x < 945 && p.z > 1006 && p.z < 1226)) return null; // לא בין המזחים של המרינה
      return { from: 'boat', x: p.x + fx(p.heading + 1.57) * 3, z: p.z + fz(p.heading + 1.57) * 3, heading: p.heading + 1.2, vid }; }
    if (P().mode() !== 'foot' || p.x < 540 || p.x > 660 || p.z < 1770 || p.z > 2260 || p.y > 2.6) return null; // חוף האי, בצד של השונית
    const n = call('fishing', 'nearest', p.x, p.z); if (n && n.dist < 9) return null;
    let sea = 0; for (let d = 0; d <= 10; d += 1.5) if (call('world', 'isWater', p.x + d, p.z)) { sea = d + 0.01; break; } if (!sea) return null;
    for (let d = 10; d < 60; d += 2) if (depth(p.x + d, p.z) > 3.2) return { from: 'shore', x: p.x + d, z: p.z, heading: Math.PI / 2, back: { x: p.x, z: p.z, h: p.heading } };
    return null;
  }

  // ---------- המסך ----------
  const hud = el('divehud'), air = el('dv-air'), airT = el('', 'b'), tube = el('dv-tube'), fill = el('', 'i'), act = el('dv-act dv-hide'), bag = el('dv-bag'), keys = el('dv-keys'), note = el('dv-note'), nb = el('', 'b'), ns = el('', 'span'), last = {};
  airT.textContent = 'אוויר'; tube.append(fill); air.append(airT, tube); note.append(nb, ns); hud.append(air, act, bag, keys, note); ctx.el.hud.appendChild(hud);
  keys.innerHTML = 'W — לשחות קדימה<br>A / D או העכבר — לפנות<br>Space — למעלה · S — למטה<br>Shift — מהר<br>E — לסיים ולעלות';
  const M = { sw: 0, ph: 0, amp: 1 }, pose = { pose: divePose(M) }, E3 = new THREE.Euler(0, 0, 0, 'YXZ'), H3 = new THREE.Vector3(), HIP = 0.95;
  const f1 = (e) => { if (e.code === 'F1' && S && S.phase === 'swim') { e.preventDefault(); if (!e.repeat) S.keysT = S.keysT > 0 ? 0 : 8; } }; window.addEventListener('keydown', f1); // בצלילה F1 מראה את המקשים שלה (ui/index.js מוותר עליו)
  const set = (k, v, f) => { if (last[k] !== v) { last[k] = v; f(v); } };
  let noteT = 0; const say = (b, s = '', sec = 3.4) => { nb.textContent = b; ns.textContent = s; note.classList.add('on'); noteT = sec; };
  function paint() {
    set('air', Math.round(cl(S.air / AIR) * 200) / 200, (v) => { fill.style.transform = `scaleX(${v})`; hud.classList.toggle('low', v < 0.25); airT.textContent = v < 0.25 ? 'האוויר נגמר. Space — לעלות לנשום' : 'אוויר'; });
    const b = S.got; set('bag', `${b.shell}|${b.coin}|${store.parts.length}|${store.met.length}|${W.wreck}`, () => { bag.innerHTML = `צדפים <b>${b.shell}</b> · מטבעות <b>${b.coin}</b>${W.wreck || store.parts.length ? `<br>חלקים של "כוכב הצפון" <b>${store.parts.length}</b> מתוך ${PARTS.length}` : ''}<br>חיות שפגשתי <b>${store.met.length}</b> מתוך ${Object.keys(FACTS).length}`; });
    const back = S.spot.from === 'boat' ? 'לעלות לסירה' : 'לחזור לחוף'; set('act', S.p.y > -1 ? 'F' + back : S.home ? '…עולים' : 'E' + (S.spot.from === 'boat' ? 'לסיים ולעלות לסירה' : 'לסיים ולחזור לחוף'), (v) => { act.classList.remove('dv-hide'); act.innerHTML = v[0] === '…' ? 'עולים למעלה…' : `<kbd>${v[0]}</kbd>${v.slice(1)}`; });
    set('keys', S.keysT > 0, (v) => keys.classList.toggle('dv-hide', !v));
  }

  // ---------- פנימה והחוצה ----------
  const cam = () => call('render', 'camera');
  function layerOn(on) {
    const R = ctx.api('render'), c = cam(), sc = R.scene();
    if (on) {
      W.root.visible = true; R.setInterior(LAYER); S.near = c.near; c.near = 0.12; c.updateProjectionMatrix(); ROOT.classList.add('diving'); hud.classList.add('on');
      // render קובע את הערפל בכל פריים; כאן הוא מוחלף רגע לפני הציור במים (לדגים, לחיות וליוסף — לשאר יש חומר משלו)
      const prev = sc.onBeforeRender; S.sc = sc; S.prev = prev; S.live = true; S.hook = function hook(...a) { prev.apply(this, a); if (S && S.live && this.fog) { this.fog.color.set('#1c86a6').multiplyScalar(0.2 + 0.8 * S.day); this.fog.density = 0.03; } }; sc.onBeforeRender = S.hook;
    } else {
      S.live = false; W.root.visible = false; R.setInterior(0); c.near = S.near; c.updateProjectionMatrix(); ROOT.classList.remove('diving'); hud.classList.remove('on'); note.classList.remove('on'); if (S.sc.onBeforeRender === S.hook) S.sc.onBeforeRender = S.prev;
    }
  }
  const newDay = () => { if (store.day !== ctx.clock.day) { store.day = ctx.clock.day; store.taken = []; } };
  /** צוללים. false — אי אפשר עכשיו */
  function start(at = spot()) {
    if (S || !at) return false; S = { spot: at, phase: 'load', t: 0, got: { shell: 0, coin: 0, part: 0 }, earned: 0 };
    P().setControlEnabled(false); if (at.vid) call('vehicles', 'setControls', at.vid, { throttle: 0, steer: 0, brake: 1 }); call('ui', 'fade', true, 280); sfx('splash', 0.7); const mine = S;
    (async () => {
      const ok = await prepare(); if (S !== mine) return; if (!ok) { call('ui', 'fade', false, 300); P().setControlEnabled(true); S = null; return; }
      await F3.setup(ctx); if (!(ctx.sync ?? ctx.test)) await new Promise((r) => setTimeout(r, 300)); if (S !== mine) return;
      newDay(); W.low = call('render', 'quality') !== 'high'; W.place(at.x, at.z, { day: ctx.clock.day, taken: new Set(store.taken), parts: new Set(store.parts) }); A.place(); W.layer(W.root);
      const dress = P().costume(SUIT); if (!(ctx.sync ?? ctx.test)) await Promise.race([dress, new Promise((r) => setTimeout(r, 1600))]); if (S !== mine) return; Promise.resolve(dress).then(() => { if (S === mine) P().wearParts(gear.parts); });
      Object.assign(S, { phase: 'swim', p: { x: at.x, y: Math.max(-1.3, W.ground(at.x, at.z) + 0.8), z: at.z }, yaw: at.heading, pitch: -0.25, vf: 0.6, vy: -0.4, air: AIR, idle: 0, day: 1, view: P().viewInto({}).yaw, vp: -0.2, cp: null, gasp: 0, bt: 0, roll: 0, held: true, keysT: 8 }); Object.assign(M, { sw: 0, ph: 0, amp: 1 });
      const c = Math.hypot(REEF.x - at.x, REEF.z - at.z); if (c < 90 && c > 10) S.yaw = Math.atan2(REEF.x - at.x, -(REEF.z - at.z)); layerOn(true); P().setAction('custom', pose); store.dives++; step(1 / 60); call('ui', 'fade', false, 600); ctx.emit('dive:start', { x: at.x, z: at.z, from: at.from });
      say(reefK(at.x, at.z) > 0.3 ? 'השונית של האי' : 'מתחת לסירה', W.wreck && !store.parts.length ? 'איפשהו כאן שקעה "כוכב הצפון". החלקים שלה מנצנצים' : 'מה שמנצנץ אפשר לאסוף: פשוט שוחים אליו', 5);
    })().catch((e) => { ctx.warn('צלילה: ' + (e && (e.stack || e.message))); stop(true); });
    return true;
  }
  function stop(quiet = false) {
    if (!S) return; const q = S; if (q.phase !== 'load') layerOn(false); S = null; P().wearParts(null); P().costume(null); P().setAction(null); P().puppet(null); P().cameraCut(null, { jump: true }); P().setControlEnabled(true); A.clear();
    if (q.spot.back) P().teleport(q.spot.back.x, q.spot.back.z, q.spot.back.h); for (const k of Object.keys(last)) delete last[k];
    const g = q.got; if (!quiet && g.shell + g.coin + g.part) call('ui', 'toast', `מהצלילה: ${[g.shell ? (g.shell === 1 ? 'צדף אחד' : `${g.shell} צדפים`) : '', g.coin ? (g.coin === 1 ? 'מטבע אחד' : `${g.coin} מטבעות`) : '', g.part ? (g.part === 1 ? 'חלק אחד מהאונייה' : `${g.part} חלקים מהאונייה`) : ''].filter(Boolean).join(', ')} · ₪${q.earned}`, { kind: 'ok', ms: 5200 });
    if (!quiet) ctx.emit('dive:end', { ...g, earned: q.earned, sec: Math.round(q.t) }); if (store.parts.length === PARTS.length && !quiet && !store.told) { store.told = true; call('ui', 'toast', 'כל חלקי "כוכב הצפון" אצלך. הם מוצגים באקווריום הגדול', { kind: 'ok', ms: 6000 }); }
  }
  function surface() { if (S.phase !== 'swim') return; S.phase = 'out'; call('ui', 'fade', true, 260); sfx('splashSmall', 0.7); S.outT = 0; }

  // ---------- שוחים ----------
  function pay(sum, why) { S.earned += sum; call('economy', 'add', sum, 'dive:' + why); }
  function collect(it) {
    W.take(it); sfx(it.kind === 'part' ? 'pickup' : 'plop', 0.6); S.got[it.kind]++; for (let i = 0; i < 4; i++) W.bubble(it.x + (i % 2) * 0.12, it.y + 0.1, it.z + i * 0.05, 0.04 + i * 0.012);
    if (it.kind === 'part') { store.parts.push(it.id); pay(PAY.part, 'חלק מאונייה'); if (store.parts.length === PARTS.length) { pay(PAY.set, 'כוכב הצפון'); say('מצאת את כל החלקים של "כוכב הצפון"!', `₪${PAY.set} מהמוזיאון הימי`, 6); } else say(it.name, `מהאונייה "כוכב הצפון" · ${store.parts.length} מתוך ${PARTS.length}`); ctx.emit('dive:part', { id: it.id, n: store.parts.length }); return; }
    store.taken.push(it.id); store[it.kind === 'coin' ? 'coins' : 'shells']++; pay(PAY[it.kind], it.kind === 'coin' ? 'מטבע ישן' : 'צדף'); if (S.got.shell + S.got.coin === 1) say(it.kind === 'coin' ? 'מטבע ישן' : 'צדף', `₪${PAY[it.kind]}`, 2.4);
  }
  function met(k) { if (store.met.includes(k)) return; store.met.push(k); pay(PAY.meet, 'מפגש'); const f = FACTS[k]; const last1 = store.met.length === Object.keys(FACTS).length; say(f.name, last1 ? `פגשת את כל חיות השונית · ₪${PAY.all}` : f.text, last1 ? 6 : 4.6); ctx.emit('dive:met', { id: k }); if (last1) pay(PAY.all, 'כל החיות'); }
  const V0 = {};
  function step(dt) {
    t += dt; S.t += dt; if (S.keysT > 0) S.keysT -= dt; const p = S.p, yaw0 = S.yaw, D = (a) => inp.down(a), fast = D('boost'), v0 = P().viewInto(V0), sd = call('render', 'sunDirection'); S.day += (cl(((sd ? sd.y : 0.7) + 0.06) * 3.2) - S.day) * Math.min(1, dt * 2);
    // העכבר מסובב את הצולל; מקשים — A/D
    const dy = wrap(v0.yaw - S.view), dp = v0.pitch - S.vp; S.view = v0.yaw; S.vp = v0.pitch; if (Math.abs(dy) + Math.abs(dp) > 1e-4) S.mouse = 2.5; else S.mouse = Math.max(0, (S.mouse || 0) - dt); P().view(v0.yaw, S.mouse > 0 ? cl(v0.pitch, -0.8, 0.45) : -0.2); S.vp = S.mouse > 0 ? cl(v0.pitch, -0.8, 0.45) : -0.2;
    const turn = (D('right') ? 1 : 0) - (D('left') ? 1 : 0); S.tr = lerp(S.tr || 0, turn, 1 - Math.exp(-6 * dt)); S.yaw = wrap(S.yaw + S.tr * 1.85 * dt + dy); S.aim = S.mouse > 0 ? cl((S.vp + 0.2) * 1.5, -1, 1) : lerp(S.aim || 0, 0, Math.min(1, dt * 1.5));
    const fw = D('up') ? (fast ? 4.1 : 2.6) : 0, noAir = S.air <= 0, up = noAir || S.home ? 2.8 : D('handbrake') ? (fast ? 3 : 2.2) : D('down') ? (fast ? -2.8 : -2) : fw * Math.sin(S.aim); S.idle = fw || up ? 0 : S.idle + dt;
    S.vf = lerp(S.vf, noAir ? 0.4 : fw * Math.cos(S.aim), 1 - Math.exp(-2.6 * dt)); S.vy = lerp(S.vy, up, 1 - Math.exp(-2.8 * dt)); const y0 = p.y;
    p.x += fx(S.yaw) * S.vf * dt; p.z += fz(S.yaw) * S.vf * dt; p.y += S.vy * dt; const ex = Math.hypot(p.x - W.cx, p.z - W.cz); W.collide(p, 0.42); if (ex > RANGE && !(S.edge > t)) { S.edge = t + 14; say('מתרחקים מדי', S.spot.from === 'boat' ? 'הסירה מחכה מאחור' : 'החוף מאחור', 2.6); }
    // אוויר
    const top = p.y > -0.75; S.air = top ? Math.min(AIR, S.air + 60 * dt) : Math.max(0, S.air - dt * (fast && fw ? 1.35 : 1)); if (noAir && !S.gasp) { S.gasp = 1; say('עולים לנשום', 'האוויר מתמלא למעלה, ואפשר לרדת שוב', 3); } if (top) { if (S.under) { sfx('splashSmall', 0.5); S.under = false; } if (S.air > AIR * 0.6) S.gasp = 0; } else if (p.y < -1.4) S.under = true;
    if ((S.bt -= dt) <= 0 && !top) { S.bn = (S.bn || 0) + 1; S.bt = S.bn % 5 ? 0.13 : 2.4; const m = 0.55; W.bubble(p.x + fx(S.yaw) * m, p.y + 0.24, p.z + fz(S.yaw) * m, 0.05 + 0.05 * ((S.bn * 7) % 5) / 5); if (S.bn % 5 === 1) sfx('plop', 0.12); }
    // הגוף
    const vy = (p.y - y0) / Math.max(dt, 1e-3), hv = Math.hypot(S.vf, vy), ease = (k) => 1 - Math.exp(-k * dt);
    M.sw = lerp(M.sw, cl((S.vf - 0.25) / 1.1), ease(S.vf > 0.6 ? 3.2 : 1.8)); M.amp = lerp(M.amp, fw || up ? (fast ? 1.25 : 1) : 0.55, ease(3)); M.ph = (M.ph + dt * (2.2 + 2.1 * Math.min(4.2, hv))) % (Math.PI * 2000);
    S.pitch = lerp(S.pitch, cl(Math.atan2(vy, Math.max(0.9, S.vf)) * 0.85, -0.95, 0.95) * M.sw, ease(4)); S.roll = lerp(S.roll, cl(-wrap(S.yaw - yaw0) / Math.max(dt, 1e-3) * 0.3, -0.62, 0.62) * (0.15 + 0.85 * M.sw), ease(3.5));
    H3.set(0, HIP, 0).applyEuler(E3.set(S.pitch, -S.yaw, S.roll, 'YXZ')); P().setAction('custom', pose); P().puppet({ x: p.x - H3.x, y: p.y - H3.y, z: p.z - H3.z, heading: S.yaw, pitch: S.pitch, roll: S.roll, swim: true, speed: 0, layer: LAYER, visible: true });
    for (let i = W.items.length - 1; i >= 0; i--) { const it = W.items[i], dx = it.x - p.x, dz = it.z - p.z; if (dx * dx + dz * dz < 2.1 && Math.abs(it.y - p.y) < 1.55) collect(it); }
    W.tick(dt, t, p, S.day); A.tick(dt, t, p, met, W.bubble); W.sprites(dt, t, p); view(dt); paint(); if (noteT > 0 && (noteT -= dt) <= 0) note.classList.remove('on');
    if (inp.pressed('action')) { inp.consume('action'); if (p.y > -1) surface(); else S.home = true; }
    if (inp.pressed('use')) { inp.consume('use'); S.home = true; } if (S.home) { if (D('down')) S.home = false; else if (p.y > -1) surface(); } // E — עולים לבד ויוצאים (S מבטל)
  }
  // מאחורי הצולל ומעט מעליו; לא בתוך הקרקעית ולא בתוך סלע
  function view(dt) {
    const p = S.p, h = S.yaw, a = cl(S.pitch, -0.8, 0.55), d = 3.3, o = 1.55, rx = fx(h + Math.PI / 2), rz = fz(h + Math.PI / 2), c = { x: p.x - fx(h) * d * Math.cos(a * 0.7) + rx * o, y: p.y + 0.72 - Math.sin(a) * d * 0.62, z: p.z - fz(h) * d * Math.cos(a * 0.7) + rz * o }; // מהצד ומאחור: רואים שהגוף אופקי
    const g = W.ground(c.x, c.z) + 0.45; if (c.y < g) c.y = g; if (c.y > -0.22) c.y = -0.22; for (const q of W.rocks) { const ax = c.x - q.x, ay = c.y - q.y, az = c.z - q.z, m = q.r + 0.35, e = ax * ax + ay * ay + az * az; if (e < m * m && e > 1e-6) { const k = m / Math.sqrt(e); c.y = q.y + Math.max(ay * k, Math.abs(ay)); c.x = q.x + ax * k; c.z = q.z + az * k; } }
    if (!S.cp) S.cp = { ...c, lx: p.x, ly: p.y, lz: p.z }; const q = 1 - Math.exp(-4.6 * dt), e = 1 - Math.exp(-8 * dt), l = S.cp; l.x = lerp(l.x, c.x, q); l.y = lerp(l.y, c.y, q); l.z = lerp(l.z, c.z, q); l.lx = lerp(l.lx, p.x + fx(h) * 1.7 + rx * 0.45, e); l.ly = lerp(l.ly, p.y + 0.15 + Math.sin(a) * 1.1, e); l.lz = lerp(l.lz, p.z + fz(h) * 1.7 + rz * 0.45, e);
    P().cameraCut({ x: l.x, y: l.y, z: l.z, lx: l.lx, ly: l.ly, lz: l.lz, fov: 66, duration: 1e6, then: 'hold', blend: 0.001 });
  }
  return {
    prepare, spot, start, stop, surface, active: () => !!S, phase: () => (S ? S.phase : 'off'), built: () => built,
    update(dt) {
      if (!S) return; if (S.phase === 'load') { S.t += dt; return; }
      if (S.phase === 'out') { S.outT += dt; P().cameraCut({ x: S.cp.x, y: S.cp.y, z: S.cp.z, lx: S.cp.lx, ly: S.cp.ly, lz: S.cp.lz, fov: 66, duration: 1e6, then: 'hold', blend: 0.001 }); if (S.outT > 0.3) { stop(); call('ui', 'fade', false, 500); } return; }
      if (call('ui', 'isOpen')) return; step(dt);
    },
    state: () => (S ? { phase: S.phase, ...S.p, yaw: S.yaw, air: S.air, got: S.got, earned: S.earned, pose: { sw: M.sw, pitch: S.pitch, roll: S.roll }, t: S.t, wreck: W.wreck, items: W.items.map((i) => ({ kind: i.kind, id: i.id, x: i.x, y: i.y, z: i.z })), rocks: W.rocks.length } : null),
    // לבדיקות ולצילומים
    put(x, y, z, yaw) { if (!S || S.phase !== 'swim') return false; Object.assign(S.p, { x, y, z }); if (Number.isFinite(yaw)) S.yaw = yaw; S.vf = S.vy = 0; S.cp = null; W.collide(S.p, 0.42); return true; }, actors: () => A.list(), ground: (x, z) => W.ground(x, z),
    dispose() { stop(true); window.removeEventListener('keydown', f1); A.dispose(); W.dispose(); if (gear) gear.dispose(); hud.remove(); },
  };
}
