// הדיג הגדול — מהמזח, מהחוף ומהבריכה: ההטלה, ההמתנה, הנשיכה, המאבק, הרשת, והדג ביד.
// נטען רק כשמתקרבים לעמדה (index.js · load). הסימולציה ב-update (צעדים קבועים, ctx.rng), והציור ב-frame.
// F עושה הכול: מחזיקים ועוזבים — הטלה · לוחצים — להכות בנשיכה · מחזיקים — לגלגל. A/D — כיוון ההטלה, ובמאבק להטות נגד הדג.
// לפני ההטלה: מסך הבחירה (tackle_panel.js) — Q חכה, C פיתיון, חצים או עכבר, F סוגר ומתחילים. אחרי תפיסה: F שוב, E לסיים, C ציוד. P תמיד הטלפון (הדיג מחכה כשחלון פתוח).
// הים מצויר אטום (render/water.js), ולכן הדג שמתחת למים הוא צללית כהה על פני המים, והדג עצמו נראה כשהוא שובר את פני המים.
import * as THREE from 'three';
import * as F3 from './models/index.js';
import { createRig, fishingPose, fishPlace, rodDir } from './pose.js';
import { createHud } from './hud.js';
import { createTacklePanel } from './tackle_panel.js';
import { LOST_TEXT } from './fight.js';
import { todOf } from './engine.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const SEA_Y = 0.25;          // פני הים המצוירים (render/water.js · SEA_Y)
const CHARGE = 1.15;         // שניות עד כוח מלא
const NET_KG = 4, SLIP = 0.4;  // דג כבד מזה נשמט לפעמים מהרשת הקטנה (עם רשת הרמה משלך — לא)
const SWING = 0.34;          // ההנפה עד שהקרס משתחרר
const BITE_SEC = 3.2;        // כמו במקור (074a); לדג הראשון — 9
const LAND_SEC = 1.5;        // הרשת יורדת ומרימה
const REEL_S = { none: 0, open: 1, spin: 1.15, free: 1.3, surf: 1.6 };

export function createShore({ ctx, api, engine, call, toast, state: gearState, useBait, busy }) {
  const rng = ctx.rng('shore'), rnd = rng.next, inp = ctx.input;
  const hud = createHud(ctx.el.hud, { kgText: api.weightText }), panel = createTacklePanel(hud.root, { engine, gear: api.gear, data: api.gearData(), onPick: (k, id) => pickItem(k, id), onGo: () => closeMenu() });
  const group = new THREE.Group(); group.name = 'fishing-shore'; group.visible = false;
  const fx = F3.createFx(), line = F3.line(), net = F3.landingNet(true), cooler = F3.cooler();
  // בלילה: מקל אור צהוב על המצוף (כמו המצוף הזוהר במשחק הקודם), ובמאבק — על החוט ליד הדג
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe34d, transparent: true, opacity: 0.95, depthWrite: false })), halo = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: 0xffd83a, transparent: true, vertexColors: true, depthWrite: false }));
  { const n = halo.geometry.attributes.position.count, c = new Float32Array(n * 4).fill(1); for (let i = 0; i < n; i++) c[i * 4 + 3] = i ? 0 : 0.6; halo.geometry.setAttribute('color', new THREE.BufferAttribute(c, 4)); } // דעיכה מהמרכז לקצה
  halo.scale.setScalar(4.2); glow.add(halo); glow.visible = false; glow.name = 'float-glow';
  group.add(fx.group, line.mesh, cooler.group, glow);
  let R3 = ctx.api('render'), added = false;
  const R = createRig();
  let on = false, S = null, rod = null, rodId = null, tackle = null, tackleKind = null, fish = null, shade = null, root = null;
  const V = new THREE.Vector3(), V2 = new THREE.Vector3(), tip = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), D = { x: 0, y: 0, z: 0 }, PLACE = {};
  const sfx = (id, x, z, v = 1, o) => call('audio', 'play', id, { x, z, volume: v, ...o });
  // בחוף חולי הים המצויר מטפס על מדרגת החול בעשרת המטרים הראשונים (render/water.js · lift)
  function waterY(x, z) {
    if (S.spot.water === 'pond') return S.level;
    const w = call('render', 'surfaceAt', x, z, S.spot.depth) || 0;
    if (S.spot.zone !== 'sand') return S.level + w;
    const lift = 1 - ease((Math.hypot(x - S.x, z - S.z) - S.edge - 1) / 10);
    return S.level + lift * 1.64 + w * (1 - 0.85 * lift);
  }
  // על מזח, סיפון או גשר נמוך — לא מים
  const onDeck = (x, z) => { const W = ctx.api('world'); if (W.deckAt && W.deckAt(x, z) != null) return true; const h = ctx.api('city').heightOnRoad(x, z); return h != null && h > S.level + 0.15; };
  const isWater = (x, z) => (S.spot.water === 'pond' && S.spot.isWater ? S.spot.isWater(x, z) : ctx.api('world').isWater(x, z)) && !onDeck(x, z);

  // ---------- דגמים ----------
  function ensureScene() { if (added) return; added = true; R3.add(group); }
  function setRod(id) {
    if (rodId === id && rod) return;
    if (rod) rod.dispose();
    rod = F3.rodMesh(id); rodId = id;
    if (root) root.add(rod.group);
    S && (S.info = engine.rod(id), R.reelScale = REEL_S[S.info.reel] || 0);
  }
  const kindOf = () => { const b = engine.bait(S.bait); return b && b.lure ? b.id : 'float'; };
  function setTackle(kind) { if (tackleKind === kind && tackle) return; if (tackle) tackle.dispose(); tackle = F3.rig(kind); tackleKind = kind; group.add(tackle.group); }
  function setFish(c) {
    dropFish();
    if (!c) return;
    fish = F3.fishMesh(c.id, c.len); group.add(fish.group); fish.group.visible = false;
    shade = fx.shadow(c.id, c.len);
  }
  function dropFish() { if (shade) { shade.dispose(); shade = null; } if (fish) { fish.dispose(); fish = null; } }

  // צביעת הדגים ברקע והשיידרים מראש — כשמתקרבים לעמדה, לפני שרואים אותם
  const warm = () => { ensureScene(); return F3.setup(ctx).then(() => (R3.prepare ? R3.prepare(glow) : 0)); };

  // ---------- התחלה וסיום ----------
  function start(spot, { gift = false, sure = false, assist = 0 } = {}) {
    const p = call('player', 'position');
    if (on || !p) return false;
    root = R3.scene() && R3.scene().getObjectByName('yosef-root');
    if (!root) return false;
    on = true; busy('shore');
    const G = gearState();
    S = { spot, phase: 'aim', t: 0, T: 0, base: spot.dir || 0, aim: 0, aimS: 0, charge: 0, dirUp: 1, charging: false, held: true, far: 0, rod: G.rod, bait: null, info: engine.rod(G.rod), level: Number.isFinite(spot.waterY) ? spot.waterY : SEA_Y,
      x: p.x, y: p.y, z: p.z, hx: 0, hy: 0, hz: 0, edge: 1, biteAt: 0, dip: 0, msg: '', msgT: 0, fight: null, c: null, row: null, k: 0, crank: 0, first: G.total === 0 || sure, assist, fails: 0, auto: false, told: false, uiOpen: false, off: 0, reeling: false, jumpT: 0, cam: null, sndT: 0 };
    ensureScene(); group.visible = true;
    setRod(G.rod); pickBait(); S.then = null; if (S.bait) openMenu();
    call('player', 'setControlEnabled', false);
    call('player', 'guide', spot.free ? { heading: S.base } : { x: spot.x, z: spot.z, heading: S.base });
    call('player', 'setAction', 'custom', { pose: (q, e, t) => fishingPose(R, q, e, t) });
    S.night = !!call('render', 'isNight');
    Object.assign(R, { elev: 0.55, yaw: 0, gx: 0.12, gy: 1.02, gz: -0.34, show: 0, netK: 0, netP: 0, back: 0, lean: 0, reelK: 0 });
    root.add(net.group);
    cooler.open(0); cooler.setFish(api.creel()); S.cool = coolerSpot();
    hud.show(true); hud.card(null);
    if (gift) say('קיבלת חכה טלסקופית ו-10 כדורי לחם — מתנת הנמל', 5);
    ctx.emit('fishing:start', { spot: spot.id });
    return true;
  }
  // הצידנית על הרציף: משמאל, ואם שם כבר מים — מימין או מאחור
  function coolerSpot() {
    const h = S.base, s = Math.sin(h), c = -Math.cos(h), sx = S.spot.free ? S.x : S.spot.x, sz = S.spot.free ? S.z : S.spot.z;
    for (const [r, f] of [[-1.15, 0.1], [1.15, 0.1], [-0.7, -1], [0, -1.3]]) { const x = sx - c * r + s * f, z = sz + s * r + c * f; if (S.spot.zone === 'sand' || onDeck(x, z) || !ctx.api('world').isWater(x, z)) return { x, z }; }
    return { x: sx, z: sz };
  }
  function stop(quiet = false) {
    if (!on) return;
    on = false;
    if (S.phase === 'show' && !S.freed) release();
    group.visible = false; net.group.visible = false; net.group.removeFromParent();
    if (rod) { rod.dispose(); rod = null; rodId = null; }
    dropFish(); hud.show(false); hud.setKeys(null); hud.options(null); panel.hide();
    reelSound(false);
    call('player', 'setAction', null); call('player', 'guide', null); call('player', 'cameraCut', null); call('player', 'setControlEnabled', true);
    const id = S.spot.id; S = null; busy(null);
    if (!quiet) ctx.emit('fishing:stop', { spot: id });
  }
  const say = (t, sec = 3) => { S.msg = t; S.msgT = sec; };

  // ---------- ציוד בזמן הדיג ----------
  const rodsOwned = () => api.gear.list().filter((i) => i.kind === 'rod').map((i) => i.id);
  const cycle = (L, cur, d) => L[(L.indexOf(cur) + d + L.length) % L.length];
  function pickBait(next = 0) {
    const L = api.gear.baitsFor(S.rod, S.spot.water), cur = next ? S.bait : api.gear.bait();
    S.bait = !L.length ? null : next ? cycle(L, cur, next) : L.includes(cur) ? cur : L.includes(S.bait) ? S.bait : L[0];
    if (S.bait) api.gear.equip(S.bait);
    setTackle(kindOf());
  }
  // ההמתנה לנשיכה, ומתארכת כשדגו כאן הרבה (api.slow)
  const waitFor = (o) => { const k = S.first || S.auto ? 1 : api.slow(S.spot); if (k > 1.6 && !S.told) { S.told = true; say('הדגים כאן כבר נזהרים. במקום אחר ינשכו מהר יותר', 5); } return engine.waitSec(o, rnd) * k; };
  const canSwap = () => S.phase === 'wait' && !S.c && !S.reeling && !!api.gear.own('vest') && api.gear.baitsFor(S.rod, S.spot.water).length > 1;
  function swapBait() {
    pickBait(1); S.w = 0; S.dip = 0.8; fx.ripple(S.hx, S.hy, S.hz, 0.7); sfx('click', S.x, S.z, 0.6);
    S.wait = waitFor({ far: S.dist0 / reach(), tod: todOf(ctx.clock.tod), easy: S.first }); S.nib = [S.wait - 1.9, S.wait - 1.1, S.wait - 0.55];
    S.msg = `${engine.bait(S.bait).name} על הקרס`; S.msgT = 2.5;
  }
  function useRod(id) { if (!id || id === S.rod) return; S.rod = id; api.gear.equip(id); setRod(id); pickBait(); }
  const nextRod = (d = 1) => useRod(cycle(rodsOwned(), S.rod, d));
  // ---------- מסך הבחירה ----------
  function openMenu(col) { S.menu = true; S.col = col || (rodsOwned().length > 1 ? 'rod' : 'bait'); S.held = true; sfx('click', S.x, S.z, 0.5); }
  function closeMenu() { if (!on || !S.menu) return; S.menu = false; S.held = true; sfx('click', S.x, S.z, 0.6); }
  function pickItem(kind, id) { // בעכבר
    if (!on || !S.menu) return; S.col = kind;
    if (!api.gear.own(id)) { toast('עוד אין לך. קונים בחנות הדיג'); return; }
    if (kind === 'rod') useRod(id); else if (engine.baitFits(S.rod, id, S.spot.water)) { api.gear.equip(id); pickBait(); } else { toast('הפיתיון הזה לא מתאים לחכה שביד'); return; }
    sfx('click', S.x, S.z, 0.6);
  }
  function stepMenu(tap) {
    const v = (inp.pressed('down') ? 1 : 0) - (inp.pressed('up') ? 1 : 0), q = inp.pressed('lookBack'), c = inp.pressed('camera');
    if (inp.pressed('right')) S.col = 'rod'; else if (inp.pressed('left')) S.col = 'bait';
    if (q) { S.col = 'rod'; nextRod(); } else if (c) { S.col = 'bait'; pickBait(1); } else if (v) { if (S.col === 'rod') nextRod(v); else pickBait(v); }
    if (q || c || v) sfx('click', S.x, S.z, 0.6);
    if (tap) closeMenu();
  }
  function noBait() {
    const free = engine.baitFits(S.rod, 'bait-bread', S.spot.water);
    say(free ? 'נגמר הפיתיון. F — לקנות 5 לחם מהדייג השכן (₪25)' : 'אין פיתיון שמתאים לחכה הזאת. Q — חכה אחרת', 1);
    return free;
  }

  // ---------- השלבים ----------
  const go = (ph) => { S.phase = ph; S.t = 0; };
  function toAim() { dropFish(); S.fight = null; S.c = null; S.row = null; S.charge = 0; S.dirUp = 1; S.charging = false; S.held = true; S.far = 0; if (!on) return; go('aim'); if (S.bait && !api.gear.own(S.bait)) pickBait(); if (!S.bait) pickBait(); hud.card(null); if (api.trialLeft() <= 0) { stop(); api.start(null); return; } if (S.then === 'menu' && S.bait) openMenu(); S.then = null; }
  // מיקום בעולם במרחק d מהדייג, בכיוון ההטלה (off — סטייה לצד)
  function at(d, off = 0) { const h = S.base + S.aimS; const s = Math.sin(h), c = -Math.cos(h); V.set(S.x + s * d - c * off, 0, S.z + c * d + s * off); return V; }
  function findEdge() { let e = 0.6; for (let d = 0.6; d < 14; d += 0.2) { const p = at(d); if (isWater(p.x, p.z)) { e = d; break; } e = d; } S.edge = e; }
  const reach = () => (S.spot.water === 'pond' ? S.info.lake + 1 : S.info.throw); // באגם — lakeM של המשחק הקודם
  // לאן הקרס מגיע: אם יש שם מזח או סירה עוגנת — עד לפניהם
  function castTo(k) {
    findEdge();
    const want = S.edge + Math.max(1.8, reach() * (0.2 + 0.8 * k)); let best = S.edge + 0.8;
    for (let d = S.edge; d <= want; d += 0.5) { const p = at(d); if (!isWater(p.x, p.z) || call('traffic', 'boatAt', p.x, p.z, 0.8)) break; best = d; }
    return best;
  }
  function cast() {
    S.power = Math.max(0.1, S.charge); S.to = castTo(S.power); S.fromTip = null; S.fly = 0.6 + (S.to - S.edge) * 0.032;
    go('cast'); sfx('cast', S.x, S.z, 1);
  }
  function water() {
    S.far = S.to; S.dist0 = S.to - S.edge; go('wait');
    fx.splash(S.hx, S.hy, S.hz, tackleKind === 'float' ? 0.55 : 0.8); sfx('plop', S.hx, S.hz, 1);
    S.wait = waitFor({ far: S.dist0 / reach(), tod: todOf(ctx.clock.tod), wave: Math.abs(call('render', 'waveAt', S.hx, S.hz) || 0) * 2, easy: S.first });
    S.w = 0; S.nib = [S.wait - 1.9, S.wait - 1.1, S.wait - 0.55]; S.c = null; S.reelT = 0;
    ctx.emit('fishing:cast', { spot: S.spot.id, dist: Math.round(S.dist0 * 10) / 10, power: Math.round(S.power * 100) / 100, rod: S.rod, bait: S.bait });
  }
  function hookFish() {
    S.c = engine.catchFish({ rod: S.rod, bait: S.bait, water: S.spot.water, zone: S.spot.zone, easy: S.first }, rnd);
    if (api.special) S.c = api.special(S.c, S.spot.id); // דג היום (life/rewards.js)
    setFish(S.c);
    S.comeFrom = (rnd() - 0.5) * 2.4;
  }
  function bite() {
    go('bite'); S.window = S.first ? 9 : BITE_SEC + (S.spot.water === 'shore' && api.gear.own('rod-stand') ? 1 : 0);
    sfx('bite', S.x, S.z, 1); fx.splash(S.hx, S.hy, S.hz, 0.5);
    ctx.emit('fishing:bite', { spot: S.spot.id, id: S.c.id });
  }
  function strike() {
    useBait(S.bait);
    const wave = Math.abs(call('render', 'waveAt', S.hx, S.hz) || 0);
    S.fight = api.fight.begin({ species: S.c.id, len: S.c.len, kg: S.c.kg, rod: S.rod, from: { dist: S.far - S.edge + 1.6, wave, storm: call('render', 'weather') === 'storm', reef: S.spot.zone === 'rock' }, easy: S.first });
    go('fight'); S.off = 0; S.jumpT = 0; S.lastRun = 0; fx.splash(S.hx, S.hy, S.hz, 0.9); sfx('splash', S.hx, S.hz, 0.8);
  }
  function lose(why, back) {
    S.fails++; if (S.assist && S.fails >= S.assist) { S.first = true; S.auto = true; } // הסיפור: אחרי כמה כישלונות הבאה מצליחה לבד
    api.lost(why, { id: S.c && S.c.id, fails: S.fails });
    say(LOST_TEXT[why] || LOST_TEXT.hook, 3.2); sfx('fishLost', S.x, S.z, 1); reelSound(false);
    if (fish) fx.splash(fish.group.position.x, S.hy, fish.group.position.z, 1);
    if (back) { if (!engine.bait(S.bait).reuse && rnd() < (api.gear.own('box') ? 0.2 : S.spot.water === 'shore' && api.gear.own('coast-case') ? 0.35 : 0.5)) useBait(S.bait); dropFish(); if (!api.gear.own(S.bait)) { toAim(); return; } go('wait'); S.w = 0; S.wait = waitFor({ tod: todOf(ctx.clock.tod), easy: S.first }); S.nib = [S.wait - 1.9, S.wait - 1.1, S.wait - 0.55]; S.c = null; } else toAim();
  }
  function landed() {
    go('land'); reelSound(false); S.landX = null;
    fx.splash(S.hx, S.hy, S.hz, 0.8 + Math.min(1.2, S.c.kg / 5)); sfx('splash', S.hx, S.hz, 1);
  }
  function show() {
    S.row = api.land(S.c, { spot: S.spot.id, water: S.spot.water, rod: S.rod, bait: S.bait });
    S.first = false; S.auto = false; S.fails = 0; S.freed = false; S.piled = false; S.leave = 0; S.held = true;
    go('show'); sfx('fishLanded', S.x, S.z, 1); if (S.row.value >= 600 || S.row.size === 3) sfx('cash', S.x, S.z, 0.8);
    hud.card({ ...S.row, sizeName: engine.SIZES[S.row.size] });
  }
  function release() { S.freed = true; if (S.row && !S.row.keep && fish) sfx('splashSmall', S.x, S.z, 1); }

  // ---------- צעד ----------
  let loop = null;
  function reelSound(v) { if (v === !!loop) return; if (v) loop = call('audio', 'play', 'reel', { loop: true, volume: 0.5 }) || null; else { call('audio', 'stop', loop); loop = null; } }
  function update(dt) {
    if (!on) return;
    const p = call('player', 'position');
    if (!p || call('player', 'mode') !== 'foot' || Math.hypot(p.x - S.x, p.z - S.z) > 7) { stop(); return; }
    S.x = p.x; S.y = p.y; S.z = p.z;
    const ui = call('ui', 'isOpen');
    if (ui || call('core', 'mode') === 'cutscene') { S.uiOpen = true; S.held = true; reelSound(false); inp.consume('action'); return; }
    S.uiOpen = false;
    call('player', 'setControlEnabled', false);
    S.t += dt; S.T += dt; if (S.msgT > 0) S.msgT -= dt;
    // F: held — לחוץ מלפני השלב הזה (לא נחשב עד שעוזבים)
    const raw = inp.down('action'); if (!raw) S.held = false;
    // וכשכתוב "להחזיק" (הטלה, גלגול) וממשיכים להחזיק חצי שנייה — מתחילים. קודם מי שלא עזב את ה-F שפתח את הדיג ראה מד שלא זז
    S.heldT = raw && S.held && ((S.phase === 'aim' && !S.menu && S.bait) || S.phase === 'fight') ? (S.heldT || 0) + dt : 0; if (S.heldT > 0.5) S.held = false;
    const F = raw && !S.held, press = F && !S.prev; S.prev = F;
    const tap = press || (inp.pressed('action') && !raw && !S.held);
    if (inp.pressed('use') && S.phase !== 'fight' && S.phase !== 'land') { inp.consume('use'); if (S.phase === 'show') { S.then = 'quit'; putAway(); } else { stop(); return; } } // דג ביד: קודם הוא נכנס לצידנית, ואז מסיימים
    const side = inp.axis('x');
    ({ aim: stepAim, cast: stepCast, wait: stepWait, bite: stepBite, fight: stepFight, land: stepLand, show: stepShow })[S.phase](dt, F, tap, side);
    inp.consume('action');
    if (!on) return;
    pose(dt, F, side); camera(dt); screen(F);
  }

  function stepAim(dt, F, tap, side) {
    if (S.menu) { stepMenu(tap); return; }
    if (side && !S.charging) { S.aim = clamp(S.aim + side * dt * 0.8, -0.75, 0.75); }
    if (S.bait && !S.charging && (inp.pressed('camera') || inp.pressed('lookBack'))) { openMenu(inp.pressed('camera') ? 'bait' : 'rod'); return; }
    if (!S.bait && inp.pressed('lookBack')) nextRod();
    S.aimS = damp(S.aimS, S.aim, 9, dt);
    if (!S.bait) { if (noBait() && tap) { if (call('economy', 'spend', 25, 'fishing:לחם')) { for (let i = 0; i < 5; i++) api.gear.give('bait-bread'); pickBait(); S.msgT = 0; S.held = true; } else toast('אין מספיק כסף לפיתיון', 'warn'); } return; }
    if (F) { S.charging = true; S.charge += (dt / CHARGE) * S.dirUp; if (S.charge >= 1) { S.charge = 1; S.dirUp = -1; } else if (S.charge <= 0.12 && S.dirUp < 0) S.dirUp = 1; }
    else if (S.charging) { S.charging = false; cast(); }
    if (Math.abs(S.aim) > 0.01 || S.t < 0.1) face();
  }
  const face = () => { const h = wrap(S.base + S.aimS); if (Math.abs(wrap(h - (S.faced ?? 99))) > 0.02 && S.T > 0.6) { S.faced = h; call('player', 'guide', { heading: h }); } };
  function stepCast() {
    const u = (S.t - SWING) / S.fly;
    if (u >= 1) { const q = at(S.to); S.hx = q.x; S.hz = q.z; S.hy = waterY(q.x, q.z); water(); }
  }
  const reelV = () => S.info.reelSpeed * 0.62 * 1.5;
  function place(dt) { const q = at(S.far, S.off); S.hx = q.x; S.hz = q.z; S.hy = waterY(q.x, q.z); }
  function stepWait(dt, F) {
    const lure = engine.bait(S.bait).lure;
    // לגלגל בזמן ההמתנה: נצנץ וכפית עובדים רק כשהם זזים; מצוף — מושכים חזרה כדי להטיל שוב
    S.reelT = F ? S.reelT + dt : 0;
    S.reeling = S.reelT > 0.28 && (lure || !S.c);
    reelSound(S.reeling);
    if (S.reeling) { S.far -= reelV() * dt; if (S.far <= S.edge + 0.9) { reelSound(false); toAim(); return; } }
    S.w += dt * (lure ? (S.reeling ? 1.05 : 0.25) : S.reeling ? 0 : 1);
    // אפוד דייג: הפיתיונות בכיסים — מחליפים בלי לגלגל חזרה ובלי להטיל שוב
    if (canSwap() && inp.pressed('camera')) { inp.consume('camera'); swapBait(); }
    place(dt);
    if (S.nib.length && S.w >= S.nib[0]) { S.nib.shift(); S.dip = 1; fx.ripple(S.hx, S.hy, S.hz, 0.5); if (S.nib.length < 2) sfx('splashSmall', S.hx, S.hz, 0.35); }
    if (!S.c && S.w >= S.wait - 2.4 && S.wait - S.w < 2.4) hookFish();
    if (S.w >= S.wait) { if (lure && F) { bite(); strike(); } else bite(); }
  }
  function stepBite(dt, F, tap) {
    place(dt); if (S.auto && S.t > 0.8) { strike(); return; }
    if ((S.pt = (S.pt || 0) + dt) > 0.35) { S.pt = 0; fx.ripple(S.hx, S.hy, S.hz, 0.9); }
    if (tap || (F && S.t > 0.15)) { strike(); return; }
    if (S.t > S.window) lose('time', true);
  }
  function stepFight(dt, F, tap, side) {
    if (S.auto) { F = S.fight.T < 0.7; side = S.fight.big && Math.abs(S.fight.side) > 0.4 ? -Math.sign(S.fight.side) : 0; }
    const f = S.fight.step(dt, { reel: F, side });
    S.far = S.edge + f.dist - 1.6;
    S.off = damp(S.off, f.side * Math.min(3.2, 0.8 + f.dist * 0.16), 2.2, dt); place(dt);
    S.crank += F ? dt * 11 * (1 - Math.min(0.8, f.run * 0.7)) : 0;
    reelSound(F || (f.big && f.run > 0.4));
    if (f.run > 0.42 && f.run !== S.lastRun) { S.lastRun = f.run; fx.splash(S.hx, S.hy, S.hz, 0.7 + S.c.kg * 0.05); sfx('splashSmall', S.hx, S.hz, 0.8); if (S.c.len > 34 && rnd() < 0.4 && f.dist > 3) S.jumpT = 0.85; }
    if (S.jumpT > 0) { S.jumpT -= dt; if (S.jumpT <= 0) { fx.splash(S.hx, S.hy, S.hz, 1.3); sfx('splash', S.hx, S.hz, 0.7); } }
    if ((S.pt = (S.pt || 0) + dt) > 0.4) { S.pt = 0; fx.ripple(S.hx, S.hy, S.hz, 0.7 + f.run); }
    if (f.done === 'landed') { if (S.c.kg > NET_KG && !S.first && !api.gear.own('net') && rnd() < SLIP) slip(f); else landed(); } else if (f.done === 'lost') lose(f.why);
  }
  // דג גדול ובלי רשת הרמה משלך: ב-40% מההרמות הוא נשמט. שליש מהפעמים הוא בורח לגמרי, ובשאר — עוד סיבוב
  function slip(f) {
    fx.splash(S.hx, S.hy, S.hz, 1.6); sfx('splash', S.hx, S.hz, 1);
    if (rnd() < 1 / 3) { lose('net'); return; }
    f.slip(); S.msg = 'דג כבד, והוא נשמט מהרשת הקטנה. עם רשת הרמה זה לא יקרה'; S.msgT = 3; S.slips = (S.slips || 0) + 1;
  }
  function stepLand() { if (S.t >= LAND_SEC) show(); }
  function putAway() { if (S.leave) return; S.leave = 0.0001; hud.card(null); if (S.row.keep) sfx('doorOpen', S.x, S.z, 0.4); }
  function stepShow(dt, F, tap) {
    if (!S.leave && inp.pressed('camera')) { S.then = 'menu'; putAway(); }
    if ((tap && S.t > 0.5) || S.t > 14) putAway();
    if (S.leave) {
      S.leave += dt;
      if (!S.freed && S.leave > 0.6) {
        S.freed = true;
        if (!S.row.keep) { const q = at(S.edge + 1.2); S.hx = q.x; S.hz = q.z; S.hy = waterY(q.x, q.z); fx.splash(S.hx, S.hy, S.hz, 1.1); sfx('splash', S.hx, S.hz, 0.9); } else sfx('splashSmall', S.x, S.z, 0.4);
      }
      if (S.leave > (S.row.keep ? 0.9 : 2.3)) { if (S.then === 'quit') stop(); else toAim(); }
    }
  }

  // ---------- הגוף, החכה והמצלמה (יעדים; ההחלקה כאן) ----------
  function pose(dt, F, side) {
    let el = 0.5, yaw = 0, gx = 0.12, gy = 1.02, gz = -0.34, back = 0, lean = 0, reel = 0, sh = 0, nk = 0, np = 0, k = 9, look = 0;
    const f = S.fight;
    switch (S.phase) {
      case 'aim': if (S.charging) { const c = ease(S.charge * 1.6); el = lerp(0.75, 2.35, c); gx = lerp(0.12, 0.2, c); gy = lerp(1.05, 1.5, c); gz = lerp(-0.32, -0.1, c); back = 0.25 * c; k = 11; } else el = 0.62; break;
      case 'cast': { const u = S.t / SWING; if (u < 1) { const e = ease(u); el = lerp(2.35, 0.3, e); gx = 0.16; gy = lerp(1.5, 1.22, e); gz = lerp(-0.1, -0.5, e); k = 26; } else { el = 0.34; gy = 1.12; gz = -0.44; k = 8; } break; }
      case 'wait': el = tackleKind === 'float' ? 0.44 : 0.36; look = 0.03; if (S.reeling) { reel = 1; el += 0.12 * Math.max(0, Math.sin(S.T * 2.6)); } break;
      case 'bite': el = 0.36 + 0.05 * Math.sin(S.T * 22); break;
      case 'fight': { const T = Math.min(1.1, f.T); el = 1.12 + (F ? 0.1 * Math.sin(S.T * 3.2) : -0.12) - 0.12 * T; if (S.t < 0.45) el = lerp(0.4, 1.5, ease(S.t / 0.25)); yaw = side * 0.6; lean = -side; back = 0.35 + 0.65 * T; reel = F ? 1 : 0; gy = 1.06; gz = -0.38; break; }
      case 'land': el = 1.35; yaw = -0.35; gx = -0.16; gy = 1.12; gz = -0.3; nk = ease(S.t / 0.25); np = ease((S.t - 0.1) / 0.35) * (1 - ease((S.t - 0.72) / 0.6)); k = 10; break;
      case 'show': sh = S.leave ? 1 - ease((S.leave - 0.45) / 0.35) : 1; el = 0.6; break;
      default:
    }
    const d = (n, v, r = k) => { R[n] = damp(R[n], v, r, dt); };
    d('elev', el); d('yaw', yaw, 6); d('gx', gx); d('gy', gy); d('gz', gz); d('back', back, 5); d('lean', lean, 6); d('reelK', reel, 12); d('show', sh, 9); d('look', look, 4);
    R.netK = nk; R.netP = damp(R.netP, np, 14, dt); R.crank = S.crank;
    if (S.phase === 'wait' && S.reeling) S.crank += dt * 9;
    // כיפוף החכה: הנפה, משקל הקצה, המתח
    let b = 0.05, bs = 0;
    if (S.phase === 'cast') b = S.t < SWING ? -0.32 : 0.12 * Math.exp(-(S.t - SWING) * 5) * Math.cos(S.t * 26); else if (S.phase === 'aim' && S.charging) b = 0.1; else if (S.phase === 'bite') b = 0.2 + 0.1 * Math.sin(S.T * 19);
    else if (S.phase === 'fight') { b = 0.16 + 0.74 * Math.min(1, f.T); bs = clamp(S.off * 0.12, -0.5, 0.5); } else if (S.phase === 'wait') b = 0.05 + 0.06 * S.dip + (S.reeling ? 0.1 : 0); else if (S.phase === 'land') b = 0.45;
    S.bend = damp(S.bend || 0, b, S.phase === 'cast' ? 30 : 12, dt); S.bendS = damp(S.bendS || 0, bs, 6, dt);
    S.dip = Math.max(0, S.dip - dt * 2.6);
  }
  function camera(dt) {
    const h = S.base + S.aimS * 0.6, s = Math.sin(h), c = -Math.cos(h), rx = -c, rz = s; // קדימה (s, c), ימינה (rx, rz)
    let ex, ey, ez, lx, ly, lz, fov = 50;
    if (S.phase === 'show') { // מלפנים: יוסף והדג, והעיר מאחור
      const big = clamp((S.c.len - 40) / 100, 0, 1), d = 1.75 + big * 0.9;
      ex = S.x + s * d + rx * 0.5; ez = S.z + c * d + rz * 0.5; ey = S.y + 1.5; lx = S.x - rx * (0.42 + big * 0.15); lz = S.z - rz * (0.42 + big * 0.15); ly = S.y + (R.fishK === 3 ? 0.72 : 1.22); fov = 46;
    } else {
      const far = S.phase === 'aim' ? S.edge + 5 : S.phase === 'cast' ? lerp(S.edge + 5, S.to, ease((S.t - 0.2) / S.fly)) : S.far, near = S.phase === 'land' ? 1 : 0, play = S.phase === 'wait' || S.phase === 'bite' || S.phase === 'fight', f = Math.max(S.edge + 1.4, far);
      const bk = play ? 2.35 : 3.1 - near * 0.6, rt = play ? 1.3 : 0.95 + near * 0.3; // בהמתנה ובמאבק המים במרכז, ויוסף בצד שמאל
      ex = S.x - s * bk + rx * rt; ez = S.z - c * bk + rz * rt; ey = S.y + (play ? 2.45 : 2.6);
      const w = play ? 0.96 : clamp(0.7 + f * 0.012, 0, 0.9); lx = S.x + s * f * w + rx * 0.1; lz = S.z + c * f * w + rz * 0.1; ly = play ? S.level - clamp(3.4 / f, 0.1, 0.4) : lerp(S.y + 0.9, S.level, clamp(f / 12, 0.2, 0.85));
      // רחוק — מתקרבים: סביב המצוף רואים תמיד כ-7 מ' של מים
      fov = S.phase === 'aim' ? 52 : S.phase === 'cast' ? 48 : S.phase === 'land' ? 42 : clamp(114.6 * Math.atan(3.5 / (f + 1.5)), 19, 42);
    }
    const G = S.cam || (S.cam = { ex, ey, ez, lx, ly, lz, fov }), k = S.phase === 'show' ? 5 : 3.4;
    G.ex = damp(G.ex, ex, k, dt); G.ey = damp(G.ey, ey, k, dt); G.ez = damp(G.ez, ez, k, dt); G.lx = damp(G.lx, lx, k, dt); G.ly = damp(G.ly, ly, k, dt); G.lz = damp(G.lz, lz, k, dt); G.fov = damp(G.fov, fov, 3, dt);
    if (!call('player', 'cameraMove', G.ex, G.ey, G.ez, G.lx, G.ly, G.lz, G.fov)) call('player', 'cameraCut', { x: G.ex, y: G.ey, z: G.ez, lx: G.lx, ly: G.ly, lz: G.lz, fov: G.fov, duration: 1e9, then: 'hold', blend: 0.8 });
  }

  // ---------- המסך: הוראה אחת ----------
  const END = ['E', 'לסיים לדוג'];
  function screen(F) {
    const b = S.bait && engine.bait(S.bait), msg = S.msgT > 0 ? S.msg : '';
    const L = api.gear.baitsFor(S.rod, S.spot.water).length;
    hud.gear(S.phase === 'aim' || S.phase === 'wait' ? { rod: S.info.name, bait: b ? b.name : null, n: b ? api.gear.own(b.id) : 0, reuse: !!(b && b.reuse), canBait: S.phase === 'aim' || (L > 1 && canSwap()), canRod: S.phase === 'aim' } : null);
    if (S.phase !== 'fight') hud.info('', '');
    if (S.phase !== 'show' || S.leave) hud.options(null);
    if (S.phase === 'aim' && S.menu) {
      hud.gear(null); hud.gauge(null); hud.say('', '');
      panel.show({ rod: S.rod, bait: S.bait, water: S.spot.water, zone: S.spot.zone, first: S.first, species: api.journal, col: S.col });
      hud.setKeys([['F', 'להתחיל לדוג', true], ['Q', 'חכה אחרת'], ['C', 'פיתיון אחר'], ['E', 'לצאת']]); return;
    }
    panel.hide();
    switch (S.phase) {
      case 'aim':
        if (!b) { hud.gauge(null); hud.say('F', S.msg, '', { down: F }); hud.setKeys([['F', 'לקנות לחם', true], ['Q', 'חכה אחרת'], END]); break; }
        hud.gauge(S.charging ? 'pow' : null, S.charge);
        if (S.charging) hud.say('F', 'עכשיו לעזוב — והקרס עף', '', { down: true, alert: S.charge > 0.75 }); else hud.say('F', 'להחזיק — ולעזוב כדי להטיל', msg || 'A / D — כיוון ההטלה');
        hud.setKeys([['F', 'להחזיק ולעזוב — הטלה', true], ['A D', 'כיוון'], ['C', 'חכה, פיתיון וסיכויים'], END]);
        break;
      case 'cast': hud.gauge(null); hud.say('', '', ''); break;
      case 'wait':
        hud.gauge(null);
        if (b && b.lure) hud.say('F', S.reeling ? 'ככה, לאט…' : 'להחזיק — הפיתיון שוחה במים', msg || 'הדגים רודפים אחריו רק כשהוא זז', { down: F });
        else hud.say('', S.dip > 0.05 || S.c ? 'משהו נוגע בפיתיון…' : 'מחכים. מסתכלים על המצוף', msg || (S.reeling ? 'מגלגלים חזרה' : 'F ארוך — להחזיר את הקרס ולהטיל שוב'));
        hud.setKeys([['F', b && b.lure ? 'להחזיק — לגלגל' : 'ארוך — להחזיר ולהטיל שוב', true], ...(canSwap() ? [['C', 'פיתיון אחר']] : []), END]);
        break;
      case 'bite': hud.gauge(null); hud.say('F', 'נשיכה! ללחוץ עכשיו!', '', { alert: true }); hud.setKeys([['F', 'להכות!', true]]); break;
      case 'fight': {
        const f = S.fight, pull = f.big && Math.abs(f.side) > 0.4 ? Math.sign(f.side) : 0;
        hud.gauge('fight', f.T);
        hud.info(`${Math.max(0, f.dist - 1.6).toFixed(0)} מ׳ עד הרשת`, pull ? (pull > 0 ? 'הדג מושך ימינה — A' : 'הדג מושך שמאלה — D') : '');
        if (f.T > 0.8) hud.say('F', 'לעזוב! החוט עומד להיקרע', '', { red: true, down: F }); else hud.say('F', F ? 'מגלגלים… הוא מתקרב' : 'להחזיק — לגלגל', S.msgT > 0 ? S.msg : S.first ? 'כשהמד מגיע לאדום — עוזבים לרגע' : '', { down: F });
        hud.setKeys([['F', 'להחזיק — לגלגל · לעזוב באדום', true], ['A D', 'להטות נגד הדג']]);
        break;
      }
      case 'land': hud.gauge(null); hud.say('', 'הרשת במים…', ''); hud.setKeys([]); break;
      case 'show': hud.gauge(null); if (S.leave) hud.say('', S.row.keep ? 'לצידנית' : 'חזר למים', ''); else { hud.say('', ''); hud.options([['F', 'להטיל שוב'], ['E', 'לסיים לדוג'], ['C', 'להחליף חכה או פיתיון']], S.row.keep ? 'הדג נכנס לצידנית. מה עכשיו?' : 'הדג חוזר למים. מה עכשיו?'); } hud.setKeys([['F', 'להטיל שוב', true], ['E', 'לסיים לדוג'], ['C', 'חכה או פיתיון אחר']]); break;
      default:
    }
  }

  // ---------- ציור ----------
  const LX = new THREE.Vector3(), M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  // הדג בין שתי נקודות: הראש אל (hx, hz)
  function putFish(o, x, y, z, yaw, pitch = 0, roll = 0) { o.position.set(x, y, z); o.rotation.set(pitch, yaw, roll, 'YXZ'); }
  function frame(alpha, real) {
    if (!on || !rod) return;
    const dt = clamp(real || 0.016, 0.001, 0.1);
    if (!S.uiOpen) { fx.update(dt); F3.frame(dt, S.T); }
    if (rod.group.parent !== root) root.add(rod.group);
    root.updateMatrixWorld(true);
    // החכה: בידיים, ובזמן ההצגה — מונחת על הרציף מימין
    const onDeck = S.phase === 'show';
    if (onDeck) { rod.group.position.set(0.95, 0.05, 0.7); rod.group.rotation.set(-Math.PI / 2, 0, 0); rod.bend(0); }
    else {
      rodDir(R, D); Y.set(D.x, D.y, D.z); X.set(Math.cos(R.yaw), 0, Math.sin(R.yaw)); Z.crossVectors(X, Y).normalize(); X.crossVectors(Y, Z).normalize();
      M.makeBasis(X, Y, Z); rod.group.quaternion.setFromRotationMatrix(M); rod.group.position.set(R.gx, R.gy, R.gz);
      rod.bend(S.bend || 0, S.bendS || 0);
    }
    rod.reel(S.crank);
    rod.group.updateMatrixWorld(true); rod.tip.getWorldPosition(tip);
    cooler.group.position.set(S.cool.x, S.y, S.cool.z); cooler.group.rotation.y = -S.base + 0.35;
    // הרשת
    net.group.visible = R.netK > 0.3 && S.phase === 'land';
    if (net.group.visible) { const q = R.netP; net.group.position.set(0.2, 1.02 - 0.3 * q, -0.42 - 0.08 * q); net.group.rotation.set(-0.12 - 0.95 * q, 0, 0); net.group.updateMatrixWorld(true); }
    if (S.phase === 'wait' || S.phase === 'bite' || S.phase === 'fight') S.hy = waterY(S.hx, S.hz); // הים זז בזמן הציור
    glow.visible = false; tackleAt(dt); fishAt(dt);
  }
  const cam = () => call('render', 'camera');
  const lineTo = (x, y, z, slack, floor = -1e9) => line.path(rod, LX.set(x, y, z), slack, floor);
  function tackleAt() {
    const g = tackle.group, ph = S.phase, fl = tackleKind === 'float';
    g.visible = ph === 'aim' || ph === 'cast' || ph === 'wait' || ph === 'bite'; line.show(ph !== 'show'); g.rotation.set(0, 0, 0);
    if (ph === 'aim' || (ph === 'cast' && S.t < SWING)) { // תלוי מקצה החכה
      const sw = Math.sin(S.T * 2.2) * 0.05, L = ph === 'cast' ? 0.5 : 0.8; let x = tip.x + sw, z = tip.z + sw * 0.6;
      if (ph === 'aim' && S.charging) { const h = S.base + S.aimS; x -= Math.sin(h) * 0.25; z += Math.cos(h) * 0.25; }
      g.position.set(x, tip.y - L, z); tackle.bob(0, 0, 0); lineTo(x, tip.y - L + 0.05, z, 0);
    } else if (ph === 'cast') {
      const u = clamp((S.t - SWING) / S.fly, 0, 1), q = at(S.to), wy = waterY(q.x, q.z);
      if (!S.fromTip) S.fromTip = tip.clone();
      const a = S.fromTip, H = 1.2 + (S.to - S.edge) * 0.11, x = lerp(a.x, q.x, u), z = lerp(a.z, q.z, u), y = lerp(a.y, wy, u) + H * 4 * u * (1 - u);
      g.position.set(x, y, z); g.rotation.z = u * 9; tackle.spin(S.T); lineTo(x, y, z, 0.15 + 0.4 * u);
      S.hx = x; S.hy = y; S.hz = z;
    } else if (ph === 'wait' || ph === 'bite') {
      g.position.set(S.hx, S.hy - (fl ? 0 : 0.03), S.hz);
      if (fl) { tackle.bob(S.T, ph === 'bite' ? 0.85 + 0.15 * Math.sin(S.T * 13) : 0.6 * Math.sin(Math.min(1, S.dip) * Math.PI), S.reeling ? 1.5 : 0.4); } else tackle.spin(S.T, S.reeling ? 1 : 0.1);
      lineTo(S.hx, S.hy + 0.02, S.hz, ph === 'bite' ? 0.03 : S.reeling ? 0.06 : clamp(3 / S.far, 0.07, 0.32), S.hy + 0.01);
    }
    if (g.visible && cam()) { const k = tackle.view(cam()); if (fl && ph !== 'aim') shine(g.position.x, g.position.y + 0.12 * k - (ph === 'bite' ? 0.1 * k : 0), g.position.z); }
  }
  function fishAt() {
    const ph = S.phase; if (!fish) return;
    const o = fish.group, L = fish.len, h = S.base + S.aimS, toMe = Math.PI - h; // הראש (‎-Z) אל הדייג
    // במים, ממרחק, דג של 30 ס"מ הוא כמה פיקסלים: מוגדל עד פי 2.4 לפי המרחק, וחוזר לגודל האמיתי עד הרשת
    const big = clamp(0.95 / L, 1, 2.4), wz = lerp(1, big, clamp((S.far - S.edge - 0.5) / 3, 0, 1));
    let vis = false, near = 0, sx = S.hx, sz = S.hz, head = h + Math.PI, sp = 0.6, zoom = 1; // head — הכיוון של הצללית (0 = צפון, עם השעון)
    if (ph === 'wait' || ph === 'bite') { // מתקרב אל הפיתיון מהצד, מתחת למים
      const u = ph === 'bite' ? 1 : ease(1 - (S.wait - S.w) / 2.4), a = h + S.comeFrom, r = lerp(4.2, 0.12, u) + L * 0.45;
      sx = S.hx + Math.sin(a) * r; sz = S.hz - Math.cos(a) * r; head = a + Math.PI; near = ph === 'bite' ? 1 : 0.95 * ease(1 - (S.wait - S.w) / 1.8);
    } else if (ph === 'fight') {
      const f = S.fight, j = S.jumpT > 0 ? 1 - S.jumpT / 0.85 : 0, up = j > 0 ? Math.sin(j * Math.PI) : 0, deep = f.stam > 0.85 && f.dist > 5 && !up ? 0.3 : 0;
      zoom = wz; sp = 0.8 + f.run; fish.swim(S.T, sp, clamp(f.side, -1, 1) * 0.7);
      const yaw = toMe + f.side * 0.9 + Math.sin(S.T * 3) * 0.12; head = -yaw;
      putFish(o, S.hx, S.hy + (up ? up * (0.5 + L * 0.5) : (fish.girth.up * 0.15 + 0.02 * Math.sin(S.T * 6) + 0.05 * (1 - f.stam)) * zoom - deep), S.hz, yaw, up ? 0.9 * Math.cos(j * Math.PI) : 0.1, 0.35 * f.side + Math.sin(S.T * 7) * 0.15);
      vis = true; near = up ? 0.3 : 0.9; mouth(o, zoom); shine(V2.x + (tip.x - V2.x) * 0.06, Math.max(V2.y, S.hy) + (tip.y - V2.y) * 0.06, V2.z + (tip.z - V2.z) * 0.06); lineTo(V2.x, Math.max(V2.y, S.hy), V2.z, 0.12 * Math.max(0, 0.5 - f.T), S.hy);
    } else if (ph === 'land') { // אל הרשת, ואיתה למעלה
      const u = ease((S.t - 0.15) / 0.5); V.copy(net.centre); net.group.localToWorld(V); if (S.landX === null) { S.landX = S.hx; S.landY = S.hy - 0.05; S.landZ = S.hz; }
      fish.flop(S.T, 0.5 + 0.5 * u); putFish(o, lerp(S.landX, V.x, u), lerp(S.landY, V.y, u), lerp(S.landZ, V.z, u), toMe + u * 0.9, 0.1 + 0.25 * u, 0); vis = true;
      mouth(o, 1); lineTo(V2.x, V2.y, V2.z, 0.03);
    } else if (ph === 'show') {
      // ההחזקה לפי הגודל: יד אחת, שתיים, או דג כבד קרוב לגוף (pose.js · fishPlace)
      fish.hold(S.T, S.t < 1.6 ? 0.9 : 0.35); const HP = fishPlace(R, fish, PLACE);
      V.set(HP.x, HP.y + Math.sin(S.T * 1.5) * 0.008, HP.z).applyMatrix4(root.matrixWorld); let x = V.x, y = V.y, z = V.z, a = HP.yaw - h;
      vis = true;
      if (S.leave > 0.2) {
        const u = ease((S.leave - 0.2) / 0.4);
        if (S.row.keep) { x = lerp(x, S.cool.x, u); z = lerp(z, S.cool.z, u); y = lerp(y, S.y + 0.22, u) + 0.35 * Math.sin(u * Math.PI); vis = u < 0.98; }
        else {
          const q = at(S.edge + 1.2), qx = q.x, qz = q.z;
          if (u < 1) { x = lerp(x, qx, u); z = lerp(z, qz, u); y = lerp(y, waterY(qx, qz), u) + 0.5 * Math.sin(u * Math.PI); a = lerp(a, -h, u); }
          else { const m = (S.leave - 0.6) * 1.7, q2 = at(S.edge + 1.2 + m * m * 0.9 + m); sx = q2.x; sz = q2.z; head = h; sp = 1.3; vis = false; near = clamp(1.7 - (S.leave - 0.6), 0, 1); }
        }
      }
      if (vis) putFish(o, x, y, z, a, HP.pitch, HP.roll * (1 - ease((S.leave - 0.2) / 0.4)));
      const lid = S.row.keep && S.leave ? ease(S.leave / 0.3) * (1 - ease((S.leave - 0.75) / 0.25)) : 0; cooler.open(lid);
      if (S.row.keep && S.freed && !S.piled) { S.piled = true; cooler.setFish(api.creel()); }
    }
    o.visible = vis; o.scale.setScalar(zoom);
    if (near > 0.01) shade.set(sx, sz, head, near, S.T, sp); else shade.hide();
  }
  function shine(x, y, z) { if (!S.night) return; const c = cam(), d = c ? Math.hypot(c.position.x - x, c.position.z - z) : 8; glow.visible = true; glow.position.set(x, y, z); glow.scale.setScalar(0.022 * clamp(d / 5, 1, 4)); if (c) halo.quaternion.copy(c.quaternion); }
  // הפה של הדג, בעולם → V2
  const mouth = (o, k) => V2.copy(fish.mouth).multiplyScalar(k).applyEuler(o.rotation).add(o.position);

  F3.setPond((x, z) => { const P = api.places(); return P ? P.waterY(x, z) : null; });
  const ready = warm();
  return {
    hud, ready, scene: group, start, stop, update, frame, active: () => on,
    state: () => ({ phase: S ? S.phase : 'idle', spot: S ? S.spot.id : null, menu: !!(S && S.menu), rod: S ? S.rod : null, bait: S ? S.bait : null, dist: S ? Math.max(0, S.far - S.edge) : 0, fishIn: S && S.phase === 'wait' && S.c ? 1 - (S.wait - S.w) / 2.4 : 0, fight: S && S.fight ? { T: S.fight.T, dist: S.fight.dist, from: S.dist0, side: S.fight.side, stam: S.fight.stam, big: S.fight.big, jump: S.jumpT } : null }),
    snapsalert: () => ({ phase: S.phase, t: +S.t.toFixed(2), charge: +S.charge.toFixed(2), bait: S.bait, fish: S.c ? S.c.id : null, text: hud.text(), panel: panel.text() }),
    dispose(keep = false) { stop(true); panel.dispose(); hud.dispose(); dropFish(); if (tackle) tackle.dispose(); fx.dispose(); line.dispose(); net.dispose(); cooler.dispose(); glow.geometry.dispose(); glow.material.dispose(); halo.geometry.dispose(); halo.material.dispose(); group.removeFromParent(); if (!keep) F3.teardown(); },
  };
}
