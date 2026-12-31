// הכדורים הפורחים: שדה ההמראה ליד החווה, הלהקה של הבוקר והשקיעה, ושיט חופשי או מודרך.
// הלהקה — פונקציה של השעה (בלי סימולציה): מתמלאים, עולים, מקיפים את האזור, נוחתים ומתקפלים. הסל של השחקן — פיזיקה: חום, הרמה, רוח לפי הגובה.
import * as THREE from 'three';
import { balloonGeo, balloonMaterial, flameGeo, flock, DIM } from './geo.js';
import { COLORS } from '../chute_mesh.js';
import { skyPose } from '../poses.js';
import { windAt, LAYERS, layer } from '../wind.js';
import { C, cl, lerp, wrap, damp, smooth, fx, fz, ils, mesh } from '../kit.js';
import { setSkyView } from '../../../shared/flight_view.js';

export const WIN = [[5.8, 9.7], [15.8, 19]], SEE = 3600, NEAR = 95, KIND = { pasim: 0, tabaot: 1, galim: 2, borag: 3, hagora: 4 };
const COL = Object.fromEntries(Object.entries(COLORS).map(([k, v]) => [k, v.map(C)]));
// הלהקה: צבע, דוגמה, רדיוס המסלול, כיוון, גובה
const FLOCK = [['gold', 'pasim', 0, 0, 0], ['red', 'galim', 150, 0.4, 150], ['sky', 'tabaot', 120, 2.1, 95], ['violet', 'borag', 170, 3.6, 205], ['orange', 'hagora', 135, 5.0, 125], ['green', 'pasim', 160, 1.2, 175]];
const FAR = [['sky', 'galim', 900, 900, 260, 520], ['red', 'pasim', 2900, 900, 300, 600], ['gold', 'borag', 2450, -350, 230, 480]]; // רואים אותם מהעיר: x, z, גובה, אורך הסחיפה
export function createBalloons({ ctx, call, store, cfg, hud, sfx, holy, toast, ask, pay, blocked, chute, say }) {
  const P = () => ctx.api('player'), A = () => ctx.api('vehicles').air, inp = ctx.input, F = cfg.field, H = (x, z) => call('world', 'heightAt', x, z) || 0;
  let low = null, high = null, flame = null, mat = null, geoL = null, geoH = null, S = null, t = 0, prof = null, warm = null; const M = { mode: 'rail', up: 0, rail: 1.2 }, pose = { pose: skyPose(M) }, W = {}, V0 = {}, Fl = { y: 0 }, F2 = { y: 0 }, O = { x: 0, y: 0, z: 0 }, D = { x: 0, y: 0, z: 0 };
  const slot = (i) => { const a = (i % 3 - 1) * 30, b = i < 3 ? -14 : 20; return { x: F.x + a, z: F.z + b }; };
  /** בונה הכול ומהדר — כשמתקרבים לשדה, או בשעות היפות */
  function prepare() {
    if (!warm) warm = (async () => {
      mat = balloonMaterial(); geoL = balloonGeo(false); geoH = balloonGeo(true); low = flock(geoL, mat, 14, 'sky-balloons'); high = flock(geoH, mat, 2, 'sky-balloon-near'); flame = mesh(flameGeo(), 'sky-flame', new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); flame.visible = false;
      for (const o of [low.im, high.im, flame]) call('render', 'add', o); for (const o of [low.im, high.im]) { o.count = 1; o.visible = true; } flame.visible = true; try { await call('render', 'prepare', low.im); await call('render', 'prepare', high.im); await call('render', 'prepare', flame); } catch { /* */ } low.im.count = high.im.count = 0; flame.visible = false; return true;
    })().catch((e) => { warm = null; ctx.warn('כדורים: ' + (e && e.message)); return false; }); return warm;
  }
  // ---------- הלהקה לפי השעה ----------
  const friday = () => (((Math.floor(ctx.clock.day || 1) - 1) % 7) + 7) % 7 === 5, win = (h) => WIN.findIndex(([a, b], i) => h > a - 0.05 && h < b + 0.45 && !(i === 1 && friday()));
  function where(i, h, o) { // → false, או {x, y, z, fill, tilt, glow, yaw}
    const w = win(h), c = FLOCK[i], s = slot(i); o.x = s.x; o.z = s.z; o.y = H(s.x, s.z); o.fill = 1; o.tilt = 0; o.glow = 0; o.yaw = i * 1.1; if (i === 0) return h > 5.7 && h < 19.3 && !holy(); if (w < 0 || holy()) return false; const [a, b] = WIN[w], t0 = a + i * 0.2, f = (h - t0) / 0.42; if (f < 0) return false;
    const up = t0 + 0.55, dn = b - 0.05 + i * 0.03, k = (h - up) / (dn - up); if (f < 1) { o.fill = smooth(0, 0.72, f); o.tilt = (1 - smooth(0.62, 1, f)) * 1.5; o.glow = f > 0.4 ? 0.7 + 0.5 * Math.sin(h * 900 + i) : 0; return true; } if (k <= 0) { o.glow = 0.4; return true; }
    if (k >= 1) { const g = (h - dn) / 0.34; if (g > 1) return false; o.fill = 1 - smooth(0.2, 1, g); o.tilt = smooth(0.05, 0.6, g) * 1.5; return true; }
    const R = c[2], q = k * Math.PI * 2, lift = smooth(0, 0.2, k) * (1 - smooth(0.8, 1, k)); o.x = s.x + R * (Math.cos(c[3]) - Math.cos(c[3] + q)); o.z = s.z + R * (Math.sin(c[3]) - Math.sin(c[3] + q)); o.y = Math.max(o.y + c[4] * lift + 6 * Math.sin(k * 23 + i) * lift, H(o.x, o.z) + 20 * lift); o.yaw += k * 2.4; o.glow = Math.max(0, Math.sin(h * 260 + i * 2.2) * 1.5 - 0.7); return true;
  }
  function far(i, h, o) { const w = win(h), c = FAR[i]; if (w < 0 || holy()) return false; const [a, b] = WIN[w], k = (h - a - 0.35) / (b - a - 0.35); if (k < 0 || k > 1) return false; const e = smooth(0, 0.14, k) * (1 - smooth(0.86, 1, k)); o.x = c[2] + (k - 0.5) * c[5]; o.z = c[3] + Math.sin(k * 3 + i) * 90; o.y = H(o.x, o.z) + 2 + (c[4] - 2) * e; o.fill = 1; o.tilt = 0; o.yaw = k * 3; o.glow = Math.max(0, Math.sin(h * 230 + i * 2.2) * 1.5 - 0.7); return e > 0.004; }
  let foes = null; // המתחרים במירוץ: צבע, דוגמה, כמה שניות עד הסיום
  const mx = new THREE.Matrix4(), q4 = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), at = {};
  const put = (L, o, c, k, roll = 0, pitch = 0) => { mx.compose(v3.set(o.x, o.y + Math.sin(o.tilt || 0) * 0.75, o.z), q4.setFromEuler(E.set((o.tilt || 0) + pitch, -(o.yaw || 0), roll)), one); L.put(mx, COL[c][0], COL[c][1], KIND[k] ?? 0, o.glow || 0, o.fill ?? 1); };
  let live0 = 0, skip = 0, lh = -1, lx = 0, lz = 0, wide = false, calm = false; const cur = [];
  function frame(alpha) {
    if (!low || !low.im.parent) return; const cam = call('render', 'camera'); if (!cam) return; const h = ctx.clock.tod, c = cam.position;
    // כולם רחוקים (300 מ') ואין שיט: מעדכנים פעם ב-4 פריימים. מצלמה שקפצה, שעון שקפץ או "הסתר" — מיד
    if (calm && !S && !foes && ++skip < 4 && Math.abs(h - lh) < 0.01 && Math.abs(c.x - lx) + Math.abs(c.z - lz) < 12 && wide === (cam.far > 5000)) return; skip = 0; lh = h; lx = c.x; lz = c.z; wide = cam.far > 5000; calm = prof !== 'off'; const see = Math.min(SEE, cam.far + 30); low.begin(); high.begin(); cur.length = 0; let nh = S ? 1 : 0; const mine = store.balloon;
    if (S) { const x = lerp(S.px, S.x, alpha), y = lerp(S.py, S.y, alpha), z = lerp(S.pz, S.z, alpha), o = { x, y, z, yaw: S.byaw, fill: S.fill, tilt: 0, glow: S.fire * (0.85 + 0.15 * Math.sin(t * 40)) }; put(high, o, S.color, S.model, S.sway, S.swayP); flame.visible = S.fire > 0.05; if (flame.visible) { flame.position.set(x, y, z); flame.rotation.y = -S.byaw; flame.scale.set(1, 0.7 + 0.5 * S.fire + 0.12 * Math.sin(t * 60), 1); flame.position.y = y + (1 - flame.scale.y) * 2.5; } } else flame.visible = false;
    if (!(prof === 'off')) for (let i = 0; i < FLOCK.length + FAR.length; i++) {
      const f = i >= FLOCK.length, ok = f ? far(i - FLOCK.length, h, at) : where(i, h, at); if (!ok) continue; const own = i === 1 && mine && win(h) < 0; if ((i === 0 && S && S.slot === 0) || own || (foes && !f && i > 2)) continue; const d = Math.hypot(at.x - c.x, at.y - c.y, at.z - c.z); if (d > SEE) continue; const q = f ? FAR[i - FLOCK.length] : FLOCK[i]; cur.push({ i, x: at.x, y: at.y, z: at.z }); if (d < 300) calm = false; if (d > see) continue; if (d < NEAR && nh < 2) { nh++; put(high, at, q[0], q[1], 0.02 * Math.sin(t * 0.6 + i)); } else put(low, at, q[0], q[1], 0.02 * Math.sin(t * 0.6 + i));
    }
    if (foes && S) for (let i = 0; i < foes.L.length; i++) { const f = foes.L[i], s = slot(3 + i), k = Math.min(1, foes.t / f[2]), y0 = H(s.x, s.z), o = { x: lerp(s.x, foes.x + (i - 1) * 22, k), z: lerp(s.z, foes.z + (i - 1) * 14, k), y: y0 + (95 + i * 22 + 7 * Math.sin(foes.t * 0.12 + i * 2)) * smooth(0, 0.22, k) * (1 - 0.8 * smooth(0.84, 1, k)), yaw: foes.t * 0.02 + i, fill: 1, tilt: 0, glow: Math.max(0, Math.sin(foes.t * 0.9 + i * 2) * 1.5 - 0.7) }; put(low, o, f[0], f[1], 0.03 * Math.sin(t + i)); }
    if (mine && !(S && S.slot === 1) && !holy()) { const s = slot(1), d = Math.hypot(s.x - c.x, s.z - c.z); if (win(h) < 0 && h > 5.7 && h < 19.3 && d < 1200) { const o = { x: s.x, y: H(s.x, s.z), z: s.z, yaw: 1, fill: 1, tilt: 0, glow: 0 }; if (d < 300) calm = false; if (d > see) { /* מעבר לקצה הראייה */ } else if (d < NEAR && nh < 2) { nh++; put(high, o, mine.color, mine.model); } else put(low, o, mine.color, mine.model); } }
    low.end(); high.end(); live0 = low.im.count + high.im.count;
  }
  // ---------- השיט ----------
  const live = { x: 0, y: 0, z: 0, heading: 0, safe: () => { const s = S || live; return s.agl < 3 && P().canStand(s.x + 2, s.z) ? { x: s.x + 2, z: s.z, heading: 0 } : { x: F.x + 8, z: F.z + 8, heading: 0 }; } }, view = {};
  function start(o = {}) {
    if (S) return false; const s = slot(o.slot || 0), m = o.own && store.balloon ? store.balloon : { model: FLOCK[0][1], color: FLOCK[0][0] }; prepare();
    S = { slot: o.slot || 0, x: o.x ?? s.x, z: o.z ?? s.z, y: 0, vx: 0, vy: 0, vz: 0, heat: 0, fire: 0, fill: 1, yaw: o.heading ?? 2.6, byaw: 0.2, model: m.model, color: m.color, t: 0, air: 0, land: 0, sway: 0, swayP: 0, tour: o.tour || null, race: o.race || null, cam: 'near', orbit: 0, view: P().viewInto({}).yaw, vp: -0.12, top: 0, max: 0, warned: 0, n: 0 }; S.y = o.y ?? H(S.x, S.z); S.px = S.x; S.py = S.y; S.pz = S.z; S.x0 = S.x; S.z0 = S.z; A().floor(S.x, S.z, S.y + 2, Fl); S.agl = S.y - Fl.y;
    P().view(S.yaw, -0.12); S.view = S.yaw; P().setControlEnabled(false); P().setAloft(live); sync(); P().setAction('custom', pose); hud.show(true); body(1 / 60); store.n.flights++; ctx.emit('sky:balloon', { state: 'start', tour: !!S.tour, own: !!o.own });
    if (S.tour) { pilot(true); } else hud.tip('*רווח* מבעיר ועולים · לעזוב ויורדים לאט · *S* יורדים מהר', 7); return true;
  }
  const seat = (lx, lz, o) => { const c = Math.cos(S.byaw), s = Math.sin(S.byaw); o.x = lx * c - lz * s; o.z = lx * s + lz * c; return o; }, _s = {};
  function sync() { live.x = S.x; live.y = S.y + DIM.floor; live.z = S.z; live.heading = S.yaw; Object.assign(view, { x: S.x, y: S.y, z: S.z, vx: S.vx, vy: S.vy, vz: S.vz, agl: S.agl }); setSkyView(view, Fl.kind === 'roof' ? H(S.x, S.z) : Fl.y); }
  let man = false; const MAN = { state: 'stand' };
  function pilot(on) { const n = ctx.api('npc'); if (on && !man) { man = !!call('npc', 'spawn', 'sky_barak2', { x: S.x, z: S.z, y: S.y, heading: 0, look: { ...cfg.pilot.look, name: cfg.pilot.name } }); if (man) n.follow('sky_barak2', () => { if (!S) return null; seat(0.5, 0.28, _s); MAN.x = S.x + _s.x; MAN.z = S.z + _s.z; MAN.y = S.y + DIM.floor; MAN.heading = S.byaw + 2.6; return MAN; }); } else if (!on && man) { man = false; n.follow('sky_barak2', null); call('npc', 'despawn', 'sky_barak2'); } }

  function step(dt) {
    t += dt; if (!S) return; const s = S; s.t += dt; if (foes) foes.t += dt; s.px = s.x; s.py = s.y; s.pz = s.z; const v0 = P().viewInto(V0), dy = wrap(v0.yaw - s.view); s.view = v0.yaw; s.vp = v0.pitch; const turn = (inp.down('right') ? 1 : 0) - (inp.down('left') ? 1 : 0); s.yaw = wrap(s.yaw + dy + turn * 1.3 * dt);
    let burn = inp.down('handbrake') || inp.down('boost'), vent = inp.down('down'); if (ctx.engine.phoneCam) burn = vent = false; if (s.tour) [burn, vent] = tourStep(dt);
    // קיר בדרך: הכדוראי שבך מבעיר לבד בזמן
    if ((s.look = (s.look || 0) - dt) <= 0 && s.agl > 0.3) { s.look = 0.25; const v = Math.hypot(s.vx, s.vz); s.wallUp = false; if (v > 0.3) { O.x = s.x; O.z = s.z; D.x = s.vx / v; D.z = s.vz / v; for (const y of [1, 14]) { O.y = s.y + y; const q = call('city', 'raycast', O, D, v * 9 + 14); if (q && q.distance < v * 9 + 14) { s.wallUp = true; s.wallD = q.distance; break; } } } } if (s.wallUp) { burn = true; vent = false; if (s.wallD < 13) { s.vx *= 0.94; s.vz *= 0.94; } }
    s.fire = damp(s.fire, burn ? 1 : 0, burn ? 12 : 7, dt); s.heat = cl(s.heat + (burn ? 0.42 : vent ? -0.6 : -0.15 * (s.heat > -0.28 ? 1 : 0)) * dt, -0.9, 1); if (burn && !s.snd) s.snd = call('audio', 'play', 'nitro', { loop: true, volume: 0.9 }); else if (!burn && s.snd) { call('audio', 'stop', s.snd); s.snd = null; }
    s.agl = s.y - Fl.y; windAt(Math.max(0, s.agl), ctx.clock.day, t, W); if (s.race || s.tour) void 0; const g = s.agl < 0.05; const vt = s.heat * (s.heat > 0 ? 5.2 : 4.4); s.vy = damp(s.vy, g ? Math.max(0, vt - 0.8) : vt, 0.9, dt); if (s.vy < 0) s.vy = Math.max(s.vy, -(0.5 + s.agl * 0.35)); if (s.y > 590 && s.vy > 0) s.vy = damp(s.vy, 0, 4, dt);
    const f = g ? 0 : smooth(0, 14, s.agl), wx = s.tour ? s.twx : W.x, wz = s.tour ? s.twz : W.z; s.vx = damp(s.vx, wx * f, g ? 5 : 0.45, dt); s.vz = damp(s.vz, wz * f, g ? 5 : 0.45, dt); s.x = cl(s.x + s.vx * dt, 60, 3940); s.z = cl(s.z + s.vz * dt, s.x > 1050 && s.x < 2950 ? -950 : 60, 3940);
    A().floor(s.x, s.z, s.y + 2.4, F2); let y = s.y + s.vy * dt; const fl = F2.y + (F2.water ? 1.2 : 0); s.over = F2.water ? 'water' : F2.kind; if (y <= fl) { if (s.vy < -0.6 && s.air > 2) { sfx('land', 0.35); s.sway = 0.07; } y = fl; s.vy = Math.max(0, s.vy); if (F2.water || F2.kind === 'roof') s.heat = Math.max(s.heat, 0.12); } s.y = y; Object.assign(Fl, F2); s.agl = y - F2.y; s.air = s.agl > 1 ? s.air + dt : 0; s.max = Math.max(s.max, s.agl); s.land = s.agl < 0.06 && Math.hypot(s.vx, s.vz) < 0.8 ? s.land + dt : 0;
    s.byaw = wrap(s.byaw + 0.012 * dt); s.sway = damp(s.sway, 0.014 * Math.sin(t * 0.8) + (W.v || 0) * 0.002, 1.2, dt); s.swayP = 0.012 * Math.sin(t * 0.63 + 1); M.up = damp(M.up, burn && !s.tour ? 1 : 0, 9, dt);
    if (inp.pressed('camera')) { inp.consume('camera'); s.cam = { near: 'far', far: 'eye', eye: 'near' }[s.cam]; s.cut = 0; }
    if (s.land > 0.4 && s.max > 6 && !s.done) { s.done = true; ctx.emit('sky:balloon', { state: 'land', x: s.x, z: s.z, max: Math.round(s.max), tour: !!s.tour, home: Math.hypot(s.x - F.x, s.z - F.z) < 60, dist: Math.round(Math.hypot(s.x - s.x0, s.z - s.z0)) }); if (s.tour) { stop(); return; } hud.tip('נחתת! *E* לרדת מהסל · *רווח* להמריא שוב', 6); } if (s.agl > 8) s.done = false;
    if (inp.pressed('use')) { inp.consume('use'); if (leave()) return; } if (inp.pressed('action') && !s.race) { inp.consume('action'); home(); return; }
    sync(); body(dt); view3(dt); paint(dt);
  }
  /** E: על הקרקע יורדים, בגובה קופצים במצנח */
  function leave() {
    if (S.agl < 0.4 && S.over !== 'water' && S.over !== 'roof') { stop(); return true; } if (S.agl < 32) { toast(S.over === 'water' ? 'מים מתחתינו. להמשיך עד החוף' : 'קודם נוחתים: לעזוב את המבער, או S', 'info', 2600); return false; }
    if (!store.chute) { toast('לקפוץ מהסל אפשר עם מצנח. קורס חינם אצל נחשון, בשדה התעופה', 'plane', 4600); return false; } if (holy()) return false;
    const h = S.yaw, o = { x: S.x + fx(h) * 2, y: S.y + 1.4, z: S.z + fz(h) * 2, heading: h, vx: S.vx + fx(h) * 3.2, vz: S.vz + fz(h) * 3.2, vy: 1.6, from: 'balloon' }; end(); ctx.emit('sky:balloon', { state: 'jump' }); chute().start(o); return true;
  }
  function home() { call('ui', 'fade', true, 260); const go = () => { end(); P().teleport(F.x + 6, F.z + 12, 0); P().setControlEnabled(true); call('ui', 'fade', false, 600); toast('הצוות הביא אותך ואת הכדור חזרה לשדה', 'info', 3200); }; go(); }
  function end() { foes = null; ctx.emit('sky:balloon', { state: 'end' }); if (S.snd) call('audio', 'stop', S.snd); pilot(false); S = null; P().setAction(null); P().puppet(null); P().cameraCut(null); hud.show(false); setSkyView(null); P().setAloft(null); }
  function stop() { // יורדים מהסל
    const s = S, tour = s.tour; let o = null; for (const r of [2.4, 3.4, 5]) for (let i = 0; i < 12 && !o; i++) { const a = s.yaw + (i / 12) * 6.283, x = s.x + fx(a) * r, z = s.z + fz(a) * r; if (P().canStand(x, z) && Math.abs(H(x, z) - s.y) < 1.2) o = { x, z }; } if (!o) o = P().roadSpot(s.x, s.z); end(); P().teleport(o.x, o.z, s.yaw, s.y); P().setControlEnabled(true); if (!tour && Math.hypot(s.x - F.x, s.z - F.z) > 80) toast('הצוות מקפל את הכדור ומחזיר אותו לשדה', 'info', 3600); if (tour) say(cfg.pilot.name, cfg.pilot.lines.bye, 'b.bye'); return true;
  }
  // השיט המודרך: ברק מבעיר, הרוח שלו יודעת לחזור הביתה
  const TOUR = [[0, 0, 0], [40, -30, 42], [150, 60, 85], [210, 210, 120], [70, 330, 135], [-120, 270, 110], [-150, 90, 70], [-50, 12, 26], [0, 0, 0]];
  function tourStep(dt) {
    const s = S, q = s.tour; q.t += dt; if (q.i == null) { q.i = 1; q.say = 0; } const T = TOUR[Math.min(q.i, TOUR.length - 1)], tx = s.x0 + T[0], tz = s.z0 + T[1], dx = tx - s.x, dz = tz - s.z, d = Math.hypot(dx, dz) || 1, last = q.i >= TOUR.length - 1, v = Math.min(last ? 2.6 : 7.5, d * 0.4 + 0.4); s.twx = dx / d * v; s.twz = dz / d * v; if (d < (last ? 3 : 24) && !last) q.i++;
    const L = cfg.pilot.lines.tour; if (q.t > 2 + q.say * 13 && q.say < L.length) { say(cfg.pilot.name, L[q.say], 'b.' + q.say); q.say++; } if (inp.pressed('action')) return [false, false]; const gy = H(s.x, s.z), want = (last && d < 14 ? -3 : Math.max(T[2], last ? 14 : 0)) + Math.max(gy, Fl.kind === 'roof' ? Fl.y : gy), e = want - s.y - s.vy * 2.6; return [e > 3 && q.t > 1.2, e < -7];
  }
  function body() { seat(-0.42, -0.2, _s); P().setAction('custom', pose); P().puppet({ x: S.x + _s.x, y: S.y + DIM.floor, z: S.z + _s.z, heading: S.yaw, speed: 0, visible: S.cam !== 'eye', noShade: true, sync: ip }); }
  function ip(q, a) { if (!S) return; seat(-0.42, -0.2, _s); q.x = lerp(S.px, S.x, a) + _s.x; q.y = lerp(S.py, S.y, a) + DIM.floor; q.z = lerp(S.pz, S.z, a) + _s.z; }
  function view3(dt) {
    const s = S, h = s.yaw, p = cl(s.vp, -1.1, 0.5), k = s.cam, d = k === 'far' ? 38 : k === 'eye' ? 0 : 5.2, e = k === 'far' ? 0.1 - p * 0.9 : 0.16 - p * 0.9, ty = k === 'far' ? 11 : k === 'eye' ? 1.72 : 1.75; let x, y, z, lx, ly, lz;
    if (k === 'eye') { seat(-0.42, -0.2, _s); x = _s.x + fx(h) * 0.12; z = _s.z + fz(h) * 0.12; y = ty; lx = x + fx(h) * Math.cos(p) * 10; lz = z + fz(h) * Math.cos(p) * 10; ly = y + Math.sin(p) * 10; } else { const q = cl(e, -0.3, 1.3); x = -fx(h) * d * Math.cos(q); z = -fz(h) * d * Math.cos(q); y = ty + d * Math.sin(q); if (k === 'near' && y > 2.15 && y < 5.4) { const l = Math.hypot(x, z), m = Math.max(l, 3.4) / (l || 1); x *= m; z *= m; } lx = fx(h) * 3; lz = fz(h) * 3; ly = k === 'far' ? 12 : 1.5; }
    const w = { x: s.x + x, y: s.y + y, z: s.z + z }, g = H(w.x, w.z) + 0.5; if (w.y < g) w.y = g; const n = (s.cut || 0) < 1; const c = [w.x, w.y, w.z, s.x + lx, s.y + ly, s.z + lz, k === 'eye' ? 68 : k === 'far' ? 58 : 64]; if (n) { s.cut = 1; P().cameraCut({ x: c[0], y: c[1], z: c[2], lx: c[3], ly: c[4], lz: c[5], fov: c[6], duration: 1e9, then: 'hold', blend: s.t < 0.2 ? 0.9 : 0.5 }); } else P().cameraMove(...c); void dt;
  }
  function paint(dt) {
    hud.step(dt); const s = S; let i = 0; while (i < LAYERS.length - 1 && s.agl > LAYERS[i + 1]) i++; const up = layer(Math.min(LAYERS.length - 1, i + 1), ctx.clock.day), dir = (h) => ['צפון', 'צפון־מזרח', 'מזרח', 'דרום־מזרח', 'דרום', 'דרום־מערב', 'מערב', 'צפון־מערב'][Math.round((((h % 6.2832) + 6.2832) % 6.2832) / 0.7854) % 8];
    hud.paint({ alt: Math.max(0, s.agl), warn: false, bar: cl((s.heat + 0.9) / 1.9), rows: [['חום במעטפת', ''], [s.vy > 0.15 ? 'עולים' : s.vy < -0.15 ? 'יורדים' : 'מרחפים', Math.abs(s.vy).toFixed(1) + ' מ\' לשנייה'], ...(s.tour ? [] : [[`מעל ${LAYERS[Math.min(LAYERS.length - 1, i + 1)]} מ'`, 'רוח ל' + dir(up.h)]])], wind: s.tour ? null : { rel: wrap(W.h - s.yaw), v: W.v, text: `הרוח כאן: ל${dir(W.h)}` } });
  }

  // ---------- התפריט בשדה ----------
  function menu() {
    const b = blocked(); if (b) { toast(b); return false; } const h = ctx.clock.tod; if (h < 5.6 || h > 19) { toast('בלילה הכדורים ישנים. ממריאים מהבוקר ועד השקיעה', 'clock'); return false; } const R = cfg.field.prices, go = (n, o) => () => { if (!pay(n, 'balloon')) { toast('אין מספיק כסף', 'coin'); return; } start(o); }, mine = store.balloon, free = !!call('sky', 'owned');
    ask('שדה הכדורים', [{ label: `שיט עם ${cfg.pilot.name} · כשתי דקות · ${free ? 'חינם, זה העסק שלך' : ils(R.tour)}`, run: go(free ? 0 : R.tour, { tour: { t: 0 } }) }, ...(mine ? [{ label: 'להמריא בכדור שלי', run: go(0, { own: true, slot: 1 }) }] : [{ label: `להטיס לבד · ${free ? 'חינם' : ils(R.rent)}`, run: go(free ? 0 : R.rent, {}) }]), { label: 'אתגרים ומדליות', run: () => ctx.api('sky').main().trials().menu('field') }, { label: mine ? 'להחליף דוגמה או צבע · ' + ils(R.paint) : 'לקנות כדור משלי', run: mine ? () => look(R.paint) : buy }]); return false;
  }
  const MODELS = [['pasim', 'פסים'], ['tabaot', 'טבעות'], ['galim', 'גלים'], ['borag', 'בורג'], ['hagora', 'חגורה']];
  function buy() { ask('הכדור שלי', cfg.field.models.map((m) => ({ label: `"${m.name}" · ${m.desc} · ${ils(m.price)}`, run: () => { if (!pay(m.price, 'balloon-buy')) { toast('אין מספיק כסף', 'coin'); return; } store.balloon = { model: m.kind, color: m.color }; toast(`"${m.name}" שלך! הוא מחכה בשדה, ואפשר לבחור לו צבע`, 'trophy', 5600); ctx.emit('sky:bought', { what: 'balloon', id: m.id }); } }))); }
  function look(n) { ask('איזו דוגמה?', MODELS.map(([id, name]) => ({ label: name, run: () => ask('ואיזה צבע?', cfg.colors.map((c) => ({ label: c.name, run: () => { if (!pay(n, 'balloon-paint')) { toast('אין מספיק כסף', 'coin'); return; } store.balloon = { model: id, color: c.id }; toast('הבד נתפר מחדש', 'info'); } }))) }))); }
  call('ui', 'addPlace', { id: 'sky:field', name: 'שדה הכדורים', sub: 'שיט מודרך, להטיס לבד, כדור משלי', x: F.x, z: F.z + 34, r: 5, when: () => !ctx.api('sky').busy() && call('player', 'mode') === 'foot', open: menu });
  { const s = slot(0); call('ui', 'addPlace', { id: 'sky:basket', name: 'לעלות לסל', sub: 'שיט בכדור פורח', x: s.x, z: s.z, r: 4, when: () => !ctx.api('sky').busy() && call('player', 'mode') === 'foot', open: menu }); }
  return {
    /** המירוץ: שלושה מתחרים שטים אל הנקודה · free — האתגר נגמר, ממשיכים לשוט חופשי */
    rivals(L, to) { foes = { L, x: to.x, z: to.z, t: 0 }; }, free() { if (S) S.race = null; },
    busy: () => (S ? 'balloon' : false), update: step, frame, prepare, start, menu, buy: (m) => { store.balloon = m; }, field: F, slot, flock: () => cur.slice(), count: () => live0, hide: (on) => { prof = on ? 'off' : null; calm = false; },
    near(p) { const d = Math.hypot(p.x - F.x, p.z - F.z); if (!warm && (d < 700 || (win(ctx.clock.tod) >= 0 && d < 2600))) prepare(); },
    keys: () => (!S ? null : S.tour ? [['A D', 'להסתכל מסביב'], ['C', 'מצלמה'], ['F', 'לסיים ולחזור לשדה'], ...(S.agl > 32 && store.chute ? [['E', 'לקפוץ במצנח', true]] : [])] : [['רווח', 'להבעיר ולעלות', true], ['S', 'לרדת מהר'], ['A D', 'להסתכל מסביב'], S.agl < 0.4 ? ['E', 'לרדת מהסל', S.max > 6] : S.agl > 32 && store.chute ? ['E', 'לקפוץ במצנח'] : ['C', 'מצלמה'], S.race && S.race.id === 'cargo' ? ['F', 'לשחרר את הארגז', true] : ['F', 'לחזור לשדה']]),
    state: () => (S ? { ph: 'balloon', x: S.x, y: S.y, z: S.z, vx: S.vx, vy: S.vy, vz: S.vz, agl: S.agl, heat: S.heat, land: S.land, tour: S.tour && S.tour.i, cam: S.cam, yaw: S.yaw, over: S.over } : null),
    putAt(o) { if (S) { Object.assign(S, o); S.px = S.x; S.py = S.y; S.pz = S.z; A().floor(S.x, S.z, S.y + 2, Fl); S.agl = S.y - Fl.y; } },
    abort(why) { if (!S) return false; const o = live.safe(); end(); P().setControlEnabled(true); if (why !== 'load' && why !== 'cut') P().teleport(o.x, o.z, o.heading); return true; },
    dispose() { if (S) end(); if (low) { low.dispose(); high.dispose(); low.im.removeFromParent(); high.im.removeFromParent(); flame.removeFromParent(); mat.dispose(); } },
  };
}
