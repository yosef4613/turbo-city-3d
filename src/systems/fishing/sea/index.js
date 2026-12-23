// הים העמוק (מכונה 85): משכירים במרינה את "שחף" או "אלבטרוס", עולים לסירה בהליכה, הסקיפר משיט אל אחת מחמש הנקודות (או נותן את
// ההגה), דגים עם סונאר, משקולות, ג'יג, טרולינג וחכת עומק חשמלית, הסקיפר מרים את הדג ברשת או בגאף, וחוזרים ונקשרים במעגן.
// הכללים מ-074a_F3_fish3.js; המאבק והדגים — fight.js ו-engine.js של מכונה 84.
// S.at: null | 'berth' על הסירה במעגן · 'ride' הסקיפר משיט · 'spot' עומדים · 'helm' יוסף נוהג · 'home' חוזרים · 'done' קשורים, יורדים · 'land' קשורים לשובר הגלים, יורדים לדוג
// S.b.own — סירה שקנו בחנות הסירות (r5-boats): עוצרים בים, F, יוסף עובר לסיפון ודג לבד; E — חזרה להגה
// S.f (דיג): phase 'drop' | 'wait' | 'bite' | 'fight' | 'land' | 'show' | 'lost'
import { createModel, createExam, KNOT, wrap } from './model.js';
import { createFleet } from './fleet.js';
import { createDeck } from './deck.js';
import { createSeaUi } from './ui.js';
import { createProps } from './props.js';
import { createTackle } from './tackle.js';

const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
const HE_H = (h) => (h === 1 ? 'שעה' : h === 2 ? 'שעתיים' : h + ' שעות');

export async function createSea(ctx, core) {
  const D = await ctx.data.json('fishing/sea.json'); if (!D) throw new Error('חסר data/fishing/sea.json');
  const call = (id, fn, ...a) => { const A = ctx.api(id); return A && typeof A[fn] === 'function' ? A[fn](...a) : undefined; };
  const P = () => ctx.api('player'), rng = ctx.rng('fishing-sea'), rnd = () => rng.next();
  const model = createModel(D, { heightAt: (x, z) => ctx.api('world').heightAt(x, z), engine: core.engine() });
  const fleet = createFleet(ctx, D, model), deck = createDeck(ctx, D), ui = createSeaUi(ctx, rnd), props = createProps(ctx, D), gear = createTackle(ctx);
  fleet.setPlates(props);
  const G = { rental: null, exam: { tries: 0, best: null, passed: false }, trips: 0, caught: 0 };
  const S = { at: null, b: null, spot: null, f: null, cfg: null, t: 0, far: 0, asking: null, prompt: '', skip: 0, ex: null, wx: null, elec: false, jig: 0, jigT: 9, solids: null, pend: null, menuT: 0, warnT: 0, home: false, hudT: 0 };
  const toast = (t, kind = 'info', ms = 3600) => call('ui', 'toast', t, { kind, icon: 'pin', ms });
  const sfx = (id, volume = 0.7) => { try { call('audio', 'play', id, { volume }); } catch { /* */ } };
  const now = () => (ctx.clock.day - 1) * 1440 + ctx.clock.tod * 60;
  const baitN = (id) => (S.b && S.b.own ? S.b.def.baits[id] || 0 : (G.rental && G.rental.baits[id]) || 0) + core.gear.own(id);
  const useBait = (id) => { const b = core.engine().bait(id); if (!b || b.reuse) return; if (!(S.b && S.b.own) && G.rental && G.rental.baits[id] > 0) G.rental.baits[id]--; else core.gear.use(id); };

  // ---------- הים עכשיו ----------
  const PRE = { clear: [0.35, 0], cloudy: [0.6, 0.1], rain: [0.8, 0.35], fog: [0.15, 0], storm: [1, 1] };
  function sea() { const k = call('render', 'weather') || 'clear', q = PRE[k] || PRE.clear; return model.seaState({ kind: k, wind: q[0], swell: q[1], gust: Math.sin(ctx.clock.t * 0.05) * 1.2 }); }

  // ---------- שאלות (חלון הבחירה של המשחק) ----------
  function ask(q, opts, cancel) { S.asking = { id: 'sea:' + ctx.clock.t.toFixed(2) + ':' + opts.length, opts, cancel }; call('ui', 'choice', S.asking.id, q, opts.map((o, i) => ({ id: i, label: o[0] }))); }
  ctx.on('ui:choice', (e) => { const a = S.asking; if (!a || !e || e.id !== a.id) return; S.asking = null; const o = a.opts[e.choice]; if (o && e.choice != null) o[1](); else if (a.cancel) a.cancel(); });
  const quiet = () => S.asking || ui.open || call('ui', 'isOpen');

  // ---------- השכרה, על המזח ----------
  function places() {
    for (const b of fleet.boats) {
      const q = b.def.berth.deck, id = 'sea_' + b.id;
      call('ui', 'addPlace', b.def.school
        ? { id, name: 'מבחן לרישיון סירה', sub: 'בית הספר לשייט · ' + b.def.berth.pier, x: q[0] + 2, z: q[1], r: 5, when: () => idle(b) && core.licence('BOAT-B') !== 'owned', open: () => { offerExam(b); return false; } }
        : { id, name: `לשכור את "${b.def.name}"`, sub: `${b.def.kind} · ₪${b.def.price} לשעה`, x: q[0] + 2, z: q[1], r: 5, when: () => idle(b), open: () => { offer(b); return false; } });
    }
  }
  const idle = (b) => !S.at && !G.rental && !S.ex && b.mode === 'moored' && call('player', 'mode') === 'foot' && freeOf();
  // משימה פעילה חוסמת את ההשכרה, חוץ מסיפורי הדיג (life/missions_step.js: fish_*) — הם שולחים לים
  const freeOf = () => { const m = call('missions', 'active'); return !m || /^fish/.test(m.id || '') || m.type === 'fish_catch'; };
  // רישיון דיג עמוק: יש — true; אין — ההצעה לקנות (ואז again) או מה עוד חסר
  function licensed(again) {
    const L = core.licence('FISH-OFF');
    if (L !== 'owned') {
      if (L === 'can') { ask('לדיג בים העמוק צריך רישיון דיג עמוק. לקנות עכשיו?', [['לקנות · ₪250', () => { if (call('economy', 'spend', 250, 'fishing:רישיון דיג עמוק')) { core.grantLicence('FISH-OFF'); again(); } else toast('אין מספיק כסף — הרישיון עולה ₪250', 'warn'); }], ['לא עכשיו', () => {}]]); return false; }
      const w = core.log().water, a = Math.max(0, 15 - w.pond), c = Math.max(0, 10 - w.shore);
      toast('לים העמוק צריך רישיון דיג עמוק. חסרות עוד ' + [a ? a + ' תפיסות בבריכה' : '', c ? c + ' מהחוף' : ''].filter(Boolean).join(' ו-'), 'warn', 5200); return false;
    }
    return true;
  }
  function offer(b) {
    if (!licensed(() => offer(b))) return;
    const W = sea(); if (W.storm) { deck.say(b, 'יש סערה בים. היום לא יוצאים, תחזור כשיירגע.'); return; }
    ask(`"${b.def.name}" — ${b.def.kind}, ${b.def.knots} קשר, עם סקיפר. לכמה זמן?`, [...D.rental.hours.map((h) => [`${HE_H(h)} · ₪${model.price(b.def, h)}`, () => rent(b, h)]), ['לא עכשיו', () => {}]]);
  }
  function rent(b, hours) {
    const price = model.price(b.def, hours); if (!idle(b)) return;
    if (!call('economy', 'spend', price, 'fishing:השכרת סירה')) { toast(`אין מספיק כסף — צריך ₪${price}`, 'warn'); return; }
    gear.warm(); G.rental = { boat: b.id, from: now(), hours, paid: price, baits: { ...b.def.baits }, warned: false, out: false };
    deck.say(b, `יאללה, "${b.def.name}" מוכנה. עלה לסירה.`); ctx.emit('fishing:rent', { boat: b.id, hours, price });
  }
  function closeRental(why) {
    const r = G.rental; if (!r) return; const b = fleet.byId(r.boat), q = model.settle(b.def, r, now(), why); G.rental = null; G.trips++;
    if (q.sum) { const m = call('economy', 'money') || 0, pay = Math.min(q.sum, m); if (pay > 0) call('economy', 'spend', pay, 'fishing:תוספת השכרה'); }
    toast(why === 'berth' ? `"${b.def.name}" קשורה במעגן${q.extra ? ` · שעות נוספות ₪${q.extra}` : ''}` : `"${b.def.name}" חוזרת למעגן עם ${deck.name(b)}${q.sum ? ` · ₪${q.sum}` : ''}`, 'ok'); ctx.emit('fishing:rent-end', { boat: b.id, why, sum: q.sum });
  }
  function refund() { const r = G.rental; if (!r) return; call('economy', 'add', r.paid, 'fishing:החזר השכרה'); G.rental = null; toast('ההשכרה בוטלה והכסף הוחזר', 'ok'); }

  // ---------- סירה שלך (חנות הסירות) ----------
  // הסירה שיוסף נוהג בה עכשיו, אם היא שלו ויש עליה חכה
  function mine() {
    if (S.at || call('player', 'mode') !== 'drive') return null;
    const vid = P().vehicle(), u = vid && call('boats', 'boatOf', vid); if (!u || u.kind !== 'mine') return null;
    const g = call('boats', 'gear', vid), v = ctx.api('vehicles').get(vid); return g && g.rods.length && v && deck.has(v.type) ? { vid, u, g, v } : null;
  }
  const canOwn = (m) => m && Math.abs(m.v.speed) < 3.2 && !model.inBasin(m.v.x, m.v.z) && !call('boats', 'calm', m.v.x, m.v.z) && model.depthAt(m.v.x, m.v.z) > 6 && freeOf();
  function ownTick() {
    const m = mine(), on = !!canOwn(m); S.ownAt = !!m; if (m && !S.warmed) { S.warmed = true; gear.warm(); }
    // המקום קצת לצד הסירה: תדלוק וגרירה של חנות הסירות קודמים לו
    if (on) { const s = model.nearSpot(m.v.x, m.v.z, 30); call('ui', 'addPlace', { id: 'sea_own', name: 'לדוג כאן', sub: s ? s.name : 'ים פתוח', x: m.v.x + 6, z: m.v.z, r: 40, when: () => !!canOwn(mine()), open: () => { beginOwn(); return false; } }); S.ownPl = true; }
    else if (S.ownPl) { S.ownPl = false; call('ui', 'removePlace', 'sea_own'); }
  }
  function beginOwn() {
    const m = mine(); if (!canOwn(m) || !licensed(beginOwn)) return;
    if (sea().storm) { toast('יש סערה בים. בסערה לא דגים', 'warn'); return; }
    const g = m.g, b = { own: true, id: 'own', vid: m.vid, land: null, mode: 'idle', path: null, i: 0, vmax: 0, seq: null, onArrive: null, trollA: 0, wait: 0, hold: { x: m.v.x, z: m.v.z, heading: m.v.heading, k: 0.35, ky: 0.22, slack: 0.9 }, pose: { x: m.v.x, y: 0, z: m.v.z, heading: m.v.heading, speed: 0 },
      def: { id: 'own', type: m.v.type, name: m.u.name, rods: g.rods, tools: g.tools, weights: g.weights, baits: { 'sea-jig': 1, ...(g.rods.includes('SR-TROLL') ? { 'sea-plug': 1 } : {}) }, gear: [], sonar: g.elec > 0, workLights: true } };
    fleet.readPose(b); S.b = b; S.cfg = null; S.at = 'spot'; S.spot = model.nearSpot(b.pose.x, b.pose.z, 30); core.hold('sea'); prompt(null); call('ui', 'removePlace', 'sea_own'); S.ownPl = false;
    document.body.classList.add('sea-crew'); deck.S.b = b; P().setCrewed(true); deck.S.on = true; deck.seat(false); deck.camera(true); anchor(); ui.sonar.prime(() => echo(b)); sfx('splash', 0.5);
    ctx.emit('fishing:sea-spot', { id: S.spot ? S.spot.id : 'SEA', own: true }); openTackle();
  }
  // חזרה להגה: העוגן עולה, והנהיגה הרגילה
  function leaveOwn(text) {
    const b = S.b; if (!b || !b.own) return; if (S.f) endFish(false); if (ui.open) ui.tackle(null); if (S.asking) { const id = S.asking.id; S.asking = null; call('ui', 'closeChoice', id); }
    if (b.vid && ctx.api('vehicles').get(b.vid)) { fleet.idle(b); ctx.api('vehicles').setWorkLights(b.vid, false); } props.deckLight(b, false); deck.S.b = null; deck.helm(true); deck.S.lastYaw = null; deck.S.shot = null; finish(); if (text) toast(text, 'warn', 4500);
  }

  // ---------- עלייה וירידה ----------
  function solids(onOff) { // הרציפים ושובר הגלים עוצרים סירות (הפיזיקה של הסירה מכירה רק קרקע). נמוך: מי שהולך על הדק לא מרגיש
    const C = ctx.api('city'); if (!C.addSolid) return;
    if (!onOff) { if (S.solids) for (const s of S.solids) C.removeSolid(s); S.solids = null; return; }
    if (S.solids) return; S.solids = [];
    const add = (id, x0, x1, z0, z1) => { const s = C.addSolid({ id: 'sea-' + id, minX: x0, maxX: x1, minZ: z0, maxZ: z1, y0: -4, y1: 0.95, h: 0.05 }); if (s) S.solids.push(s); };
    [1050, 1095, 1140, 1185].forEach((z, i) => add('pier' + i, 840, 936, z - 2.4, z + 2.4));
    for (let i = 0; i < 12; i++) { const k = (i + 0.5) / 12, x = 787.3 + 25.5 * k, z = 1036 + 168 * k; add('break' + i, x - 5.4, x + (Math.abs(z - D.landing.z) < 8 ? 3.4 : 5.4), z - 7, z + 7); }
  }
  // ההליכה אל הסירה: עומדים בקצה המזח, מול הסירה, והולכים אליה
  // קשורה לשובר הגלים: אותו דבר מהצד השני (הולכים מזרחה)
  const quay = (b) => (b.land || b.def.berth).deck;
  function boardCheck(dt) {
    const b = S.ex ? S.ex.b : G.rental && fleet.byId(G.rental.boat); if (!b || !b.vid || (b.mode !== 'moored' && !b.land) || call('player', 'mode') !== 'foot') { S.far = 0; return; }
    const p = P().position(), q = quay(b), w = b.land ? -1 : 1, dx = (p.x - q[0]) * w, dz = Math.abs(p.z - q[1]);
    if (b.land && !S.armed) { if (Math.hypot(dx, dz) > 2.2) S.armed = true; S.far = 0; return; } // הרגע ירד: לא עולים שוב בטעות לפני שהתרחק
    if (dx < 0.95 && dx > -1 && dz < 2.4 && p.y < 4 && (ctx.input.axis('x') || ctx.input.axis('y')) && Math.sin(p.heading) * w < -0.25) { S.far += dt; if (S.far > 0.12) board(b); } else S.far = 0;
  }
  function board(b) {
    S.b = b; S.at = b.land ? 'land' : 'berth'; S.home = false; core.hold('sea'); solids(true); prompt(null);
    deck.skipperAt(b, S.ex ? 'mate' : 'helm'); sfx('bump', 0.4);
    document.body.classList.add('sea-crew'); ui.sonar.prime(() => echo(b));
    deck.board(b, () => { if (S.ex) startExam(); else menu(); });
  }
  function stepAshore(done) {
    const b = S.b; ui.hud(null); ui.keys(null); ui.status(null);
    deck.ashore(b, () => { const to = quay(b); if (b.land) { deck.off({ x: to[0] - 0.95, z: to[1] }, -Math.PI / 2); S.armed = false; if (b.vid) { fleet.tie(b, b.land); ctx.api('vehicles').setDriver(b.vid, 'none'); } finish(); toast('הסירה מחכה כאן. דגים מהאבנים, וחוזרים אליה בהליכה', 'info', 4200); return; } deck.off({ x: to[0] + 1.35, z: to[1] }, Math.PI / 2); if (b.vid) { fleet.moor(b); ctx.api('vehicles').setDriver(b.vid, 'none'); } deck.skipperAt(b, 'pier'); finish(); if (done) done(); });
    S.at = 'ashore';
  }
  function finish() { document.body.classList.remove('sea-crew'); S.at = null; S.b = null; S.spot = null; S.f = null; gear.clear(); core.hold(null); solids(false); ui.hud(null); ui.keys(null); ui.status(null); ui.tackle(null); ui.fight(null); ui.exam(null); prompt(null); }

  // ---------- לאן ----------
  const dist = (s) => Math.round(Math.hypot(s.x - S.b.pose.x, s.z - S.b.pose.z) / 50) * 50;
  function menu() {
    if (!S.b || S.f) return; const b = S.b, berth = S.at === 'berth', o = [];
    for (const s of D.spots) if (s !== S.spot) o.push([`${s.name} · ${s.depth} מ׳ עומק · ${dist(s)} מ׳ מכאן`, () => sail(s)]);
    if (!b.land) o.push([`${D.landing.name} · יורדים ודגים מהאבנים`, () => toLand()]);
    o.push(['אני אוהג', () => takeHelm()]); o.push(berth ? ['לרדת מהסירה', () => { stepAshore(() => refund()); }] : ['חזרה למרינה', () => home()]);
    ask(berth ? 'לאן מפליגים?' : 'לאן עכשיו?', o, () => { S.menuT = 0; });
  }
  function out(then) { const b = S.b; if (G.rental) G.rental.out = true; if (b.mode === 'moored') { sfx('ratchet', 0.5); fleet.leaveBerth(b, then); } else if (b.land) { sfx('ratchet', 0.5); deck.seat(true); deck.skipperAt(b, 'helm'); fleet.leaveLand(b, then); } else then(); }
  // מפליגים לשובר הגלים, נקשרים מהצד של המרינה, ויוסף יורד בהליכה
  function toLand() {
    const b = S.b, L = D.landing; S.at = 'ride'; S.spot = null; S.goal = L; S.skip = 0; deck.seat(true); deck.skipperAt(b, 'helm'); deck.say(b, `אל ${L.name}. ${L.desc}.`, 4.5);
    out(() => { if (S.at !== 'ride') return; fleet.land(b, L, cruise(b), () => { if (S.b !== b) return; S.at = 'land'; S.goal = null; deck.seat(false); sfx('bump', 0.5); deck.say(b, 'קשורים. אני מחכה כאן, קח את הזמן.'); }); });
  }
  function sail(s) {
    const b = S.b; S.at = 'ride'; S.spot = s; S.skip = 0; deck.seat(true); deck.skipperAt(b, 'helm'); deck.say(b, `מפליגים אל ${s.name}. ${s.desc}.`, 4.5);
    out(() => { if (S.at !== 'ride') return; const a = Math.atan2(b.pose.x - s.x, -(b.pose.z - s.z)), r = 7; fleet.go(b, fleet.route(b.pose.x, b.pose.z, s.x + Math.sin(a) * r, s.z - Math.cos(a) * r), cruise(b), arrived); });
  }
  const cruise = (b) => b.def.knots * KNOT * (sea().wave > 1.6 ? 0.55 : 0.8);
  function arrived() {
    const b = S.b, s = S.spot; S.at = 'spot'; anchor(); S.cfg = null; deck.seat(false); ui.sonar.prime(() => echo(b)); sfx('splash', 0.5);
    deck.say(b, `הגענו. העוגן במים, ${s.depth} מטר מתחתינו.`); ctx.emit('fishing:sea-spot', { id: s.id });
  }
  // העוגן: החרטום לאט אל הרוח
  function anchor() { const b = S.b, W = sea(); fleet.anchor(b, b.pose.x, b.pose.z, b.pose.heading + cl(wrap(W.dir + Math.PI - b.pose.heading), -0.9, 0.9)); }
  function takeHelm() {
    const b = S.b; S.spot = null; S.goal = null;
    out(() => { S.at = 'helm'; deck.skipperAt(b, 'mate'); fleet.helm(b); deck.helm(true); P().setCrewed('helm'); deck.say(b, model.inBasin(b.pose.x, b.pose.z) ? 'ההגה שלך. במרינה לאט, עד 5 קשר.' : 'ההגה שלך.'); });
    if (S.at === 'berth' || S.at === 'land') S.at = 'ride';
  }
  function giveBack(then) { const b = S.b; if (S.at !== 'helm') { then(); return; } fleet.idle(b); deck.skipperAt(b, 'helm'); deck.helm(false); then(); }
  function home(why) {
    const b = S.b; if (!b || S.home) return; if (b.own) { leaveOwn('סערה! העוגן למעלה, ואתה בהגה. כדאי לחזור למרינה'); return; } S.home = true;
    giveBack(() => { S.at = 'home'; S.goal = null; S.spot = null; S.skip = 0; deck.seat(true); deck.skipperAt(b, 'helm'); if (why) deck.say(b, why, 4.5); out(() => fleet.goHome(b, cruise(b), docked)); });
  }
  function docked() { const b = S.b; S.home = false; if (!b) return; if (S.ex) { finishExam(); return; } S.at = 'done'; deck.seat(false); sfx('bump', 0.5); deck.say(b, 'קשורים. כל הכבוד, נתראה בים!'); closeRental('berth'); }
  // דילוג על ההפלגה: מסך כהה קצר, והסירה כבר קרובה
  function skip() {
    const b = S.b; if (b.mode !== 'route' || !b.path || S.skipping) return; const path = b.path, n = path.length; S.skipping = true; call('ui', 'fade', true, 350);
    S.pend = { t: 0.5, fn: () => {
      const e = path[n - 1], q = n > 1 ? path[n - 2] : [b.pose.x, b.pose.z], a = Math.atan2(e[0] - q[0], -(e[1] - q[1])), inB = S.at === 'home' || !!S.goal, back = inB ? 6 : Math.min(45, Math.hypot(e[0] - q[0], e[1] - q[1]) * 0.7), h = inB ? 0 : a;
      const x = inB ? e[0] : e[0] - Math.sin(a) * back, z = inB ? e[1] + back : e[1] + Math.cos(a) * back, L = Math.hypot(x - b.pose.x, z - b.pose.z);
      if (L > 30) { ctx.api('vehicles').teleport(b.vid, { x, z, heading: h }); b.i = n - 1; fleet.readPose(b); deck.S.lastYaw = null; deck.S.first = true; }
      S.pend = { t: 0.35, fn: () => { call('ui', 'fade', false, 450); S.skipping = false; S.skip = -99; } };
    } };
  }

  // ---------- הסונאר ----------
  function echo(b) {
    const d = model.depthAt(b.pose.x, b.pose.z), s = model.nearSpot(b.pose.x, b.pose.z, 34), W = sea(), day = model.tod(ctx.clock.tod);
    const band = !s ? [2, d] : s.hab === 'reef' ? [d * 0.62, d - 0.5] : s.hab === 'shelf' ? [d * 0.2, d * 0.75] : s.hab === 'open' ? [5, 40] : day === 'night' ? [15, 90] : [20, Math.min(d, 200)];
    return { depth: d, fish: !!b.def.sonar, hab: s ? s.hab : 'none', school: s ? 0.9 : 0.05, band, lure: S.f && S.f.depth != null && S.f.phase !== 'show' ? S.f.depth : null, noise: W.wave * 0.5 };
  }

  // ---------- הציוד ----------
  const bottomNow = () => model.depthAt(S.b.pose.x, S.b.pose.z);
  const cond = () => ({ spot: model.nearSpot(S.b.pose.x, S.b.pose.z, 30), bottom: bottomNow(), sea: sea(), hour: ctx.clock.tod, knots: S.f && S.f.troll ? 4.5 : Math.abs(S.b.pose.speed) / KNOT, jig: S.jig });
  function openTackle() {
    const b = S.b, c = cond(); if (!S.cfg) S.cfg = model.advise(b.def, c.spot, c.bottom, c.sea, baitN);
    if (baitN(S.cfg.bait) <= 0) S.cfg.bait = (allBaits().find((x) => baitN(x) > 0)) || S.cfg.bait;
    drawTackle();
  }
  const allBaits = () => ['sea-live', 'sea-mackerel', 'sea-sardine', 'sea-chunk', 'sea-jig', 'sea-plug'].filter((x) => baitN(x) > 0 || x in S.b.def.baits);
  function drawTackle() {
    const e = core.engine(), q = S.cfg, c = cond(), c2 = { ...c, knots: q.weight === 'w0' ? 4.5 : 0, jig: 0.7 }, rod = e.rod(q.rod), bait = e.bait(q.bait), w = core.gear.item(q.weight), troll = q.weight === 'w0', dep = model.effDepth(q, c.bottom, c.sea), O = model.odds(q, c2).filter((r) => r.pct >= 1).slice(0, 4), want = q.bottom ? c.bottom : q.depth;
    const n = bait.reuse ? '' : ` · נשארו ${baitN(q.bait)}`;
    const tip = baitN(q.bait) <= 0 ? 'הפיתיון הזה נגמר' : troll && !['plug', 'live'].includes(bait.key) ? 'לטרולינג לוקחים רפלה או דגיג חי' : !troll && bait.key === 'plug' ? 'רפלה עובדת רק בטרולינג, בלי משקולת' : dep < want - 3 && !troll ? `המשקולת מגיעה רק ל-${dep} מ׳` : bait.key === 'jig' ? 'ג׳יג: מקפיצים אותו עם W' : model.seaText(c.sea);
    ui.tackle({ title: c.spot ? c.spot.name : 'ים פתוח', sub: c.spot ? `${c.spot.desc} · קרקעית ב-${Math.round(c.bottom)} מ׳` : `אין כאן להקה · קרקעית ב-${Math.round(c.bottom)} מ׳`,
      rows: [[rod.name, rod.reel], [bait.name, bait.desc + n], [w.name, w.desc], troll ? ['ליד פני המים', 'מאחורי הסירה בשיט איטי'] : [q.bottom ? `עד הקרקעית · ${dep} מ׳` : `${dep} מ׳`, q.bottom ? 'לוקוס ומורנה חיים למטה' : 'באמצע המים']], odds: O, tip, go: troll ? 'F — לזרוק ולהתחיל לשוט' : 'F — להוריד את הפיתיון' }, { change, go: startFish });
  }
  function change(row, d) {
    const b = S.b.def, q = S.cfg, cyc = (L, v) => L[(L.indexOf(v) + d + L.length * 4) % L.length]; ui.select(row); sfx('tick', 0.3);
    if (row === 0) q.rod = cyc(b.rods, q.rod); else if (row === 1) q.bait = cyc(allBaits(), q.bait); else if (row === 2) q.weight = cyc(b.weights, q.weight);
    else { const bt = Math.round(bottomNow()), st = bt > 150 ? 20 : bt > 60 ? 10 : 4; if (q.bottom) { if (d < 0) { q.bottom = false; q.depth = Math.max(4, bt - st); } } else { q.depth = Math.max(4, q.depth + d * st); if (q.depth >= bt) { q.bottom = true; } } }
    drawTackle();
  }

  // ---------- הדיג ----------
  function startFish() {
    const b = S.b, q = S.cfg, c = cond(); if (!q || S.f) return; if (baitN(q.bait) <= 0) { drawTackle(); return; }
    ui.tackle(null); useBait(q.bait); const troll = q.weight === 'w0'; S.jig = 0; S.jigT = 9; S.elec = false;
    const d = deck.deckOf(b), W = c.sea, side = troll ? 0 : Math.sin(wrap(W.dir - b.pose.heading)) >= 0 ? 1 : -1; // דגים בצד שהרוח דוחפת אליו: החוט מתרחק מהסירה
    S.f = { phase: 'drop', t: 0, cfg: { ...q }, troll, side, spot: c.spot, depth: troll ? 0.8 : 0, target: troll ? 2 : model.effDepth(q, c.bottom, c.sea), bite: 0, fish: null, fight: null, out: troll ? 15 : 0, look: 0 };
    const h = troll ? Math.PI : side * Math.PI / 2; S.f.stand = { x: troll ? 0 : side * d.fish[0], z: troll ? d.aft[3] : d.fish[1], h }; if (troll && d.troll) { S.f.stand.x = d.troll[0]; S.f.stand.z = d.troll[1]; }
    gear.clear();
    if (troll && c.spot) { deck.skipperAt(b, 'helm'); fleet.troll(b, c.spot, 4.5); } else if (troll) { fleet.troll(b, { x: b.pose.x, z: b.pose.z }, 4.5); } else deck.skipperAt(b, 'aft', -side);
    gear.start(b, S.f, q); sfx('reel', 0.6); ctx.emit('fishing:cast', { spot: c.spot ? c.spot.id : 'SEA', water: 'sea', rod: q.rod, bait: q.bait });
    deck.setShot(shot);
  }
  // המצלמה בזמן הדיג: מאחורי הכתף ומהצד, רואים את יוסף, החכה, החוט והמים
  function shot(C, p) {
    const b = S.b, f = S.f; if (!f) return; const h = b.pose.heading + f.stand.h, fx = Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h), show = f.phase === 'show', fight = f.phase === 'fight' || f.phase === 'land', d = deck.deckOf(b), k = b.own && f.side > 0 ? 1 : -1; // בסירה שלך — תמיד מצד הירכתיים: שם פתוח
    const sk = !b.own || f.troll ? 1.15 : (f.side > 0 ? 1 : -1) * (d.show ?? 1.15); // בסירה שלך — מצד הירכתיים
    if (show) { C.x = p.x + fx * 2.9 + rx * sk; C.z = p.z + fz * 2.9 + rz * sk; C.y = p.top + 1.6; C.lx = p.x + fx * 0.3; C.lz = p.z + fz * 0.3; C.ly = p.top + 0.92; C.fov = 47; return; }
    const back = f.troll ? 2.1 : 3.5, s = f.troll ? 3.3 : d.back || 2.5; const yaw = deck.S.view.yaw, dy = S.shotYaw == null ? 0 : wrap(yaw - S.shotYaw); if (S.shotYaw == null) S.shotYaw = yaw; S.look = cl(dy, -1.2, 1.2);
    const a = S.look, ca = Math.cos(a), sa = Math.sin(a), bx = -fx * back + rx * s * k, bz = -fz * back + rz * s * k;
    C.x = p.x + bx * ca - bz * sa; C.z = p.z + bx * sa + bz * ca; C.y = p.y + 2.15 - cl(deck.S.view.pitch + 0.2, -0.4, 0.3) * 2.4; C.lx = p.x + fx * (fight ? 3 : 2.2); C.lz = p.z + fz * (fight ? 3 : 2.2); C.ly = p.y + (fight ? 0.25 : 0.55); C.fov = 56;
  }
  function endFish(keepAnchor) {
    const f = S.f; S.f = null; S.shotYaw = null; gear.clear(); deck.setShot(null); ui.fight(null); ui.status(null);
    if (f && f.troll && S.b.mode === 'troll') { if (keepAnchor === false) fleet.idle(S.b); else { fleet.idle(S.b); anchor(); } }
  }
  function lose(why, text) { const f = S.f; f.phase = 'lost'; f.t = 0; ui.fight(null); core.lost(why, { spot: f.spot ? f.spot.id : 'SEA', id: f.fish && f.fish.id }); ui.status(text || core.lostText(why)); sfx(why === 'line' ? 'snap' : 'splash', 0.7); gear.lose(why); }
  function fishStep(dt, W) {
    const f = S.f, b = S.b, inp = ctx.input, F = inp.pressed('action'); f.t += dt;
    const spd = Math.abs(b.pose.speed);
    if (f.phase === 'drop') {
      const it = core.gear.item(f.cfg.weight), k = f.troll ? 3 : it.sink * 1.6;
      if (f.t > 0.9) f.depth = f.troll ? 0.8 : Math.min(f.target, f.depth + k * dt);
      if (f.t > 0.9 && (f.troll ? f.t > 2.4 : f.depth >= f.target - 0.01)) { f.phase = 'wait'; f.t = 0; roll(); }
      ui.status(f.troll ? 'הרפלה נכנסת למים' : `הפיתיון יורד · ${Math.round(f.depth)} / ${f.target} מ׳`); ui.keys([['F', 'לעצור ולהרים']]); if (F) { inp.consume('action'); reelUp(); }
    } else if (f.phase === 'wait') {
      if (f.troll) f.depth = cl(1.2 + spd * 0.4, 1, 4);
      const jig = core.engine().bait(f.cfg.bait).key === 'jig' && !f.troll;
      if (jig) { // ג'יגינג: משיכה חדה למעלה (W) כל 0.5–1.8 שנ' מקפיצה את הפיתיון; קצב טוב = נשיכות מהר
        S.jigT += dt; if (inp.pressed('up')) { const good = S.jigT > 0.45 && S.jigT < 2.2; S.jig = cl(S.jig + (good ? 0.3 : 0.08), 0, 1); S.jigT = 0; f.jerk = 1; sfx('reel', 0.25); f.bite -= good ? 0.9 : 0; } S.jig = Math.max(0, S.jig - dt * 0.13);
      }
      f.bite -= dt;
      ui.status(f.none ? 'אין נשיכות כאן' : f.troll ? 'שטים לאט, הרפלה שוחה מאחור' : jig ? 'מקפיצים את הג׳יג' : 'ממתינים לנשיכה', f.none ? 'לנסות עומק, פיתיון או נקודה אחרת' : `${Math.round(f.depth)} מ׳`);
      ui.keys(jig ? [['W', 'להקפיץ את הג׳יג'], ['F', 'להרים']] : [['F', 'להרים את החכה']]);
      if (F) { inp.consume('action'); reelUp(); return; }
      if (f.bite <= 0) {
        if (f.none) { roll(); return; }
        const fish = model.catchFish(f.cfg, cond(), rnd); if (!fish) { f.none = true; f.bite = 6; return; }
        f.fish = fish; f.phase = 'bite'; f.t = 0; sfx('ratchet', 0.9); gear.bite(); ctx.emit('fishing:bite', { water: 'sea', spot: f.spot ? f.spot.id : 'SEA' });
      }
    } else if (f.phase === 'bite') {
      ui.status('נשיכה!', 'F — להכות', true); ui.keys(null);
      if (F) { inp.consume('action'); hook(); return; }
      if (f.t > 3.2) { const bt = core.engine().bait(f.cfg.bait); if (!bt.reuse && rnd() < (core.gear.own('box') ? 0.2 : 0.5)) { if (baitN(f.cfg.bait) > 0) { useBait(f.cfg.bait); toast('הדג לקח את הפיתיון. שמים חדש'); } else { toast('הפיתיון נגמר', 'warn'); reelUp(); return; } } else toast('הדג עזב. ממתינים שוב'); f.phase = 'wait'; f.t = 0; f.fish = null; roll(); }
    } else if (f.phase === 'fight') {
      const elec = !!f.elec, side = inp.axis('x'); if (elec && F) { S.elec = !S.elec; sfx('ratchet', 0.4); }
      const q = f.fight.step(dt, { reel: elec ? S.elec : inp.down('action'), side }); f.depth = f.troll ? cl(q.dist * 0.18, 0.3, 4) : cl(q.dist - 4, 0, f.target);
      if (elec && q.T > 0.98) S.elec = false; // לסליל החשמלי יש בלם: הוא עוצר לבד רגע לפני הקריעה
      ui.status(null); ui.fight(q, f.first ? f.fish.name : 'דג על הקרס', elec); ui.keys(elec ? [['F', S.elec ? 'לעצור את הסליל' : 'להפעיל את הסליל'], ['A D', 'להטות נגד הדג']] : [['F', 'להחזיק — לגלגל'], ['A D', 'להטות נגד הדג']]);
      f.lean = side; f.reeling = elec ? S.elec : inp.down('action');
      if (q.dist < 7 && !f.seen) { f.seen = true; f.first = true; sfx('splash', 0.6); deck.say(b, `אני רואה אותו! ${f.fish.name}!`, 2); }
      if (q.done === 'lost') { lose(q.why); return; }
      if (q.done === 'landed') { const L = model.landing(b.def, f.fish, rnd, !!core.gear.own('net')); f.tool = L.tool; f.phase = 'land'; f.t = 0; f.ok = L.ok; if (!f.troll) deck.skipperAt(b, 'help', -f.side); ui.fight(null); ui.keys(null); ui.status(L.tool === 'net' ? 'הרשת מתחת לדג' : 'הגאף תופס אותו'); gear.land(L.tool); }
    } else if (f.phase === 'land') {
      if (f.t > 0.8 && !f.ok) { lose('hook', f.fish.kg > 15 ? 'הדג גדול מדי לרשת ונפל למים. לדגים גדולים צריך גאף, או רשת הרמה משלך' : 'הדג נפל ליד הסירה'); return; }
      if (f.t > 1.5) { f.phase = 'show'; f.t = 0; ui.status(null); const r = core.land(f.fish, { spot: f.spot ? f.spot.id : 'SEA', water: 'sea', rod: f.cfg.rod, bait: f.cfg.bait }); G.caught++; f.row = r; sfx('cash', 0.5); gear.show(f.fish); ui.catch({ ...f.fish, kg: core.weightText(f.fish.kg), record: r && r.record, note: (r && r.record ? 'שיא אישי! ' : '') + (f.fish.keep ? 'נכנס לצידנית' : 'תפוס ושחרר: מדדנו, וחוזר לים'), sec: 4.6 }); }
    } else if (f.phase === 'show') {
      ui.keys([['F', 'להמשיך']]); if (f.t > 4.6 || (f.t > 1 && F)) { if (F) inp.consume('action'); ui.catch(null); if (!f.fish.keep) { gear.release(); sfx('splash', 0.8); } endFish(); S.wait = 0.9; }
    } else if (f.phase === 'lost') { ui.keys(null); if (f.t > 2) endFish(); }
  }
  function roll() { const f = S.f, s = model.bite(f.cfg, cond(), rnd); f.none = s == null; f.bite = s == null ? 6 : S.b.own && S.b.def.sonar ? s * 0.85 : s; } // מאתר דגים בסירה שלך: 15% מהר יותר (catalog.js · UP.elec)
  function reelUp() { if (!S.f) return; sfx('reel', 0.5); endFish(); }
  function hook() {
    const f = S.f, W = sea(), e = core.engine().rod(f.cfg.rod); f.phase = 'fight'; f.t = 0; f.elec = f.cfg.rod === 'SR-DEEP'; S.elec = f.elec; f.first = false; f.seen = false;
    // עומק גדול לא הופך למאבק ארוך מדי: עד 70 מ' של חוט "אמיתי", והסליל החשמלי מושך מהר
    const len = f.troll ? f.out + 6 : Math.min(f.depth, 70) + 6 + rnd() * 6;
    f.fight = core.fight.begin({ species: f.fish.id, kg: f.fish.kg, len: f.fish.len, rod: f.cfg.rod, from: { dist: len, cap: e.cap, wave: W.wave, storm: W.storm, reef: f.spot && f.spot.hab === 'reef' } });
    if (f.troll) fleet.idle(S.b); ui.status(null); sfx('reel', 0.9); gear.hook();
  }

  // ---------- סערה ----------
  function weather(W, dt) {
    if (!S.b || S.ex || !['ride', 'spot', 'helm'].includes(S.at) || model.inBasin(S.b.pose.x, S.b.pose.z)) return;
    if (!W.storm) { S.stormT = 0; return; }
    S.stormT = (S.stormT || 0) + dt; if (S.stormT < 2.5) return;
    if (S.f) { if (S.f.phase === 'fight' || S.f.phase === 'wait' || S.f.phase === 'drop' || S.f.phase === 'bite') lose('line', 'הסערה קרעה את החוט'); if (S.f && S.f.phase !== 'lost') return; if (S.f.t < 1.6) return; endFish(false); }
    if (ui.open) ui.tackle(null); if (S.asking) call('ui', 'closeChoice', S.asking.id);
    home('סערה! מרימים עוגן וחוזרים למרינה.');
  }

  // ---------- המבחן ----------
  function offerExam(b) { ask('מבחן סירה: ארבעה שערים בים וחזרה למעגן. עד 4 דקות, בלי לגעת בכלום, ובמרינה עד 5 קשר.', [[`להתחיל · ₪${D.exam.fee}`, () => { if (!call('economy', 'spend', D.exam.fee, 'fishing:מבחן סירה')) { toast(`אין מספיק כסף — המבחן עולה ₪${D.exam.fee}`, 'warn'); return; } S.ex = { b, x: null, bad: null }; G.exam.tries++; props.exam(true); deck.say(b, 'עלה לסירה. אתה נוהג, אני יושב לידך.'); }], ['לא עכשיו', () => {}]]); }
  function startExam() {
    const b = S.b; S.at = 'helm'; S.ex.x = createExam(D, model); fleet.helm(b); deck.helm(true); P().setCrewed('helm'); deck.say(b, 'לאט החוצה מהמרינה, דרומה. אחר כך ארבעה שערים בין המצופים הכתומים.', 5); mark();
  }
  function mark() { const x = S.ex && S.ex.x, g = x && D.exam.gates[x.state.next]; const t = g || (S.ex ? { x: S.ex.b.def.berth.x, z: S.ex.b.def.berth.z } : null); if (t) call('ui', 'setMarker', 'sea_exam', { x: t.x, z: t.z, kind: 'target', color: '#f2c14e', label: g ? `שער ${x.state.next + 1}` : 'המעגן' }); else call('ui', 'removeMarker', 'sea_exam'); }
  function examStep(dt) {
    const E = S.ex, x = E.x; if (!x || S.at !== 'helm') return; const b = S.b, ev = x.step(dt, b.pose), st = x.state, left = x.left(), kn = Math.abs(b.pose.speed) / KNOT;
    if (ev && ev.type === 'gate') { sfx('ding', 0.8); mark(); toast(ev.all ? 'כל השערים! עכשיו חזרה למעגן, E ליד המזח' : `שער ${ev.n} מתוך ${D.exam.gates.length}`, 'ok', 2600); }
    if (ev && ev.type === 'missed') toast(`עברת ליד שער ${ev.n}. מסתובבים וחוזרים אליו`, 'warn', 2800);
    if (st.phase === 'failed') { failExam(); return; }
    const slow = model.inBasin(b.pose.x, b.pose.z) && kn > D.marina.knots * 1.3, outb = st.out > 0.2; ui.exam({ time: `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`, n: D.exam.gates.length, done: st.next, bad: slow || outb, text: slow ? 'לאט! עד 5 קשר במרינה' : outb ? 'לחזור אל המסלול!' : st.next >= D.exam.gates.length ? 'חזרה למעגן' : `שער ${st.next + 1}` });
  }
  function failExam() { const E = S.ex; E.bad = E.x.state.why; ui.exam(null); deck.say(S.b, `${E.bad}. לא נורא, אני מחזיר אותנו. תנסה שוב.`, 5); home(); }
  function finishExam() {
    const E = S.ex, r = E.bad ? { ok: false, why: E.bad } : E.x.finish(); S.ex = null; props.exam(false); ui.exam(null); mark(); call('ui', 'removeMarker', 'sea_exam');
    if (r.ok) { G.exam.passed = true; G.exam.best = Math.min(G.exam.best || 1e9, r.sec); core.grantLicence('BOAT-B'); deck.say(S.b, `עברת! ${r.sec} שניות. רישיון הסירה שלך.`, 4.5); } else { toast('המבחן לא עבר: ' + r.why, 'warn', 5000); }
    ctx.emit('fishing:exam', { ok: r.ok, why: r.why || null, sec: r.sec }); S.at = 'done'; deck.seat(false);
  }
  ctx.on('vehicle:collision', (e) => { if (S.ex && S.ex.x && S.b && e && e.vid === S.b.vid && S.at === 'helm' && (e.dv || e.speed || 1) > 0.6) S.ex.x.hit(e.kind === 'vehicle' ? 'סירה' : 'מזח'); });

  // ---------- ההנחיה ----------
  function prompt(p) { const k = p ? (p.keys || []).join() + p.text + (p.sub || '') : ''; if (k === S.prompt) return; S.prompt = k; call('ui', 'prompt', p); }

  // ---------- צעד ----------
  function aboard(dt, W) {
    const b = S.b, inp = ctx.input, f = S.f, moving = S.at === 'ride' || S.at === 'home', F = inp.pressed('action'), E = inp.pressed('use');
    if (P().vehicle() !== b.vid && S.at !== 'ashore' && !deck.S.hop) { abandoned(); return; }
    if (S.pend) { S.pend.t -= dt; if (S.pend.t <= 0) { const g = S.pend; S.pend = null; g.fn(); } }
    if (S.at === 'helm') {
      const q = b.def.berth, d = Math.hypot(b.pose.x - q.x, b.pose.z - q.z), slow = Math.abs(b.pose.speed) < 3.2, inB = model.inBasin(b.pose.x, b.pose.z), L = D.landing, nl = !S.ex && inB && Math.hypot(b.pose.x - L.x, b.pose.z - L.z) < 24, done = !S.ex || (S.ex.x && S.ex.x.state.next >= D.exam.gates.length);
      if (S.ex) examStep(dt); if (S.at !== 'helm') return;
      if (d < 26 && b.moved && done) { ui.keys([['E', slow ? 'לקשור במעגן' : 'להאט ולקשור במעגן']]); if (E && slow) { inp.consume('use'); b.moved = false; ui.keys(null); home(); } }
      else if (nl) { if (d > 30) b.moved = true; ui.keys([['F', slow ? 'לקשור בשובר הגלים ולרדת' : 'להאט ולקשור בשובר הגלים']]); if (F && slow && !quiet()) { inp.consume('action'); giveBack(() => toLand()); } }
      else { if (d > 30) b.moved = true; ui.keys(S.ex ? [['W S', 'מצערת'], ['A D', 'הגה'], ['Space', 'לעצור']] : inB ? [['W S', 'מצערת'], ['A D', 'הגה']] : [['W S', 'מצערת'], ['A D', 'הגה'], ['F', slow ? 'לעצור ולדוג' : 'להאט, ואז לדוג'], ['E', 'הסקיפר לוקח']]);
        if (!S.ex && !inB && F && slow && !quiet()) { inp.consume('action'); giveBack(() => { S.at = 'spot'; S.spot = model.nearSpot(b.pose.x, b.pose.z, 30); S.cfg = null; anchor(); deck.seat(false); openTackle(); }); }
        else if (!S.ex && E && !quiet()) { inp.consume('use'); giveBack(() => { S.at = 'spot'; S.spot = null; anchor(); deck.seat(false); menu(); }); } }
    } else if (f) { fishStep(dt, W); } else if (ui.open) {
      ui.keys([['W S', 'שורה'], ['A D', 'לשנות'], ['F', 'להתחיל'], ['E', 'לסגור']]);
      if (inp.pressed('up')) ui.select(ui.sel - 1); else if (inp.pressed('down')) ui.select(ui.sel + 1); else if (inp.pressed('left')) change(ui.sel, 1); else if (inp.pressed('right')) change(ui.sel, -1);
      if (F) { inp.consume('action'); startFish(); } else if (E) { inp.consume('use'); ui.tackle(null); }
    } else if (moving) {
      S.skip += dt; const can = S.skip > 3 && b.mode === 'route' && !S.skipping; ui.keys(can ? [['F', S.at === 'home' ? 'לדלג אל המרינה' : 'לדלג אל הנקודה'], ['W A S D', 'ללכת על הסיפון']] : null); ui.status(null);
      if (can && F) { inp.consume('action'); skip(); }
    } else if (S.at === 'spot' && !S.asking) {
      S.wait = Math.max(0, (S.wait || 0) - dt); ui.keys([['F', 'לדוג'], ['E', b.own ? 'חזרה להגה' : 'לאן עכשיו'], ['W A S D', 'ללכת על הסיפון']]); ui.status(null);
      if (F && !S.wait) { inp.consume('action'); openTackle(); } else if (E) { inp.consume('use'); if (b.own) leaveOwn(); else menu(); }
    } else if (S.at === 'berth' && !deck.S.hop && !S.asking) { ui.keys([['F', 'לאן מפליגים?']]); if (F) { inp.consume('action'); menu(); } }
    else if ((S.at === 'done' || S.at === 'land') && !deck.S.hop && !S.asking) { const L = S.at === 'land'; ui.keys(L ? [['W A S D', 'ללכת אל האבנים ולרדת'], ['F', 'לאן עכשיו']] : [['W A S D', 'ללכת אל המזח ולרדת']]); if (L && F) { inp.consume('action'); menu(); return; } // הליכה אל הדופן שליד המזח = יורדים
      const d = deck.deckOf(b), e = (quay(b)[0] - b.pose.x) * Math.cos(b.pose.heading) > 0 ? 1 : -1; if ((inp.axis('x') || inp.axis('y')) && deck.S.x * e > d.aft[1] - 0.06) { stepAshore(); return; } }
    else ui.keys(null);
    if (S.at !== 'helm') deck.step(dt, { walk: !f && !ui.open && !S.asking && S.at !== 'ashore' && S.at !== 'berth', fixed: f ? f.stand : null });
    if (S.b && S.f) gear.step(dt, S.b, S.f);
    // לוח הסירה
    if (S.b && S.at !== 'ashore') { ui.sonar.update(dt, S.sn = (S.hudT -= dt) <= 0 ? echo(b) : { ...S.sn, lure: S.f && S.f.phase !== 'show' ? S.f.depth : null }); if (S.hudT <= 0) { S.hudT = 0.2; const left = G.rental ? model.leftMin(G.rental, now()) : 0; ui.hud({ name: `"${b.def.name}"`.replace('"סירת המבחן"', 'סירת המבחן'), left: !G.rental ? '' : left >= 0 ? `נשארו ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` : 'שעה נוספת', depth: S.sn.depth, knots: Math.abs(b.pose.speed) / KNOT, sea: W }); } }
  }
  // השחקן כבר לא על הסירה (משימה, קפיצה במפה, חילוץ): הסירה חוזרת לבד
  function abandoned() {
    if (S.b.own) { const b = S.b; if (S.f) { S.f = null; } S.pend = null; ui.catch(null); const go = P().mode() !== 'drive'; leaveOwn(); if (go) deck.off(null); void b; return; }
    const b = S.b; if (S.f) { S.f = null; gear.clear(); } S.pend = null; S.skipping = false; call('ui', 'fade', false, 200); deck.off(null); if (S.ex) { S.ex = null; props.exam(false); call('ui', 'removeMarker', 'sea_exam'); } if (S.asking) { const id = S.asking.id; S.asking = null; call('ui', 'closeChoice', id); }
    b.land = null; if (b.vid && ctx.api('vehicles').get(b.vid)) { ctx.api('vehicles').setDriver(b.vid, 'ai'); deck.skipperAt(b, 'helm'); b.away = true; fleet.goHome(b, cruise(b), () => { b.away = false; if (b.vid) ctx.api('vehicles').setDriver(b.vid, 'none'); deck.skipperAt(b, 'pier'); }); } else { b.vid = null; fleet.moor(b); }
    S.home = false; if (G.rental) closeRental('left'); finish();
  }
  // הסירה מחכה בשובר הגלים, ויוסף כבר לא שם (משימה, קפיצה במפה, חילוץ): היא חוזרת לבד
  function leftLand() {
    const b = fleet.byId(G.rental.boat), p = P().position(); if (call('player', 'mode') === 'foot' && p.x < 822 && p.x > 770 && Math.hypot(p.x - b.land.x, p.z - b.land.z) < 190) return false;
    if (b.vid) { ctx.api('vehicles').setDriver(b.vid, 'ai'); deck.skipperAt(b, 'helm'); b.away = true; fleet.leaveLand(b, () => fleet.goHome(b, cruise(b), () => { b.away = false; if (b.vid) ctx.api('vehicles').setDriver(b.vid, 'none'); deck.skipperAt(b, 'pier'); })); } else fleet.moor(b);
    closeRental('left'); prompt(null); return true;
  }
  // השעון של ההשכרה עומד בזמן ההפלגה הלוך וחזור ובמעגן: משלמים על הדיג
  function pauseClock(dt) { if (G.rental && S.at && S.at !== 'spot' && !(S.at === 'helm' && !model.inBasin(S.b.pose.x, S.b.pose.z))) G.rental.from += dt * ctx.clock.scale; }
  function rentalTick() {
    const r = G.rental; if (!r) return; const left = model.leftMin(r, now());
    if (left < 0 && !r.warned) { r.warned = true; if (S.b) deck.say(S.b, 'הזמן נגמר. אפשר להמשיך, כל שעה נוספת במחיר מלא.', 4.5); else toast('זמן ההשכרה נגמר', 'warn'); }
    if (!S.at && !r.out && left < -D.rental.graceMin) { G.rental = null; toast('לא הגעת לסירה, וההשכרה נסגרה', 'warn'); }
  }

  // חמש הנקודות על המפה — בזמן שיש סירה שכורה
  let mapped = false;
  function mapSpots() { const on = !!G.rental || !!S.ownAt || !!(S.b && S.b.own); if (on === mapped) return; mapped = on; for (const s of D.spots) { if (on) call('ui', 'setMarker', s.id, { x: s.x, z: s.z, kind: 'item', label: `${s.name} · ${s.depth} מ׳`, color: '#58c6e8' }); else call('ui', 'removeMarker', s.id); } }

  let slow = 0;
  places();
  return {
    model, fleet, deck, ui, props, S, G, D,
    update(dt) {
      const W = S.wx && S.wxT > 0 ? S.wx : (S.wxT = 0.25, S.wx = sea()); S.wxT -= dt; ui.tick(dt);
      if ((slow -= dt) <= 0) { slow = 1; if (S.wait4) { const b = fleet.byId(S.wait4); S.wait4 = null; S.armed = true; if (b.vid) fleet.drop(b); fleet.spawn(b, D.landing); fleet.tie(b, D.landing); deck.skipperOn(b); deck.skipperAt(b, 'helm'); } const p = P().position(), d = fleet.presence(p.x, p.z); S.near = d; if (S.adopt) adopt(); for (const b of fleet.boats) { if (b.vid && d < 240 && !(b.mode === 'route' && !b.away && S.b !== b)) deck.skipperOn(b); else if (d > 300 && S.b !== b) deck.skipperOff(b); if (b.vid) { const wl = !!b.def.workLights && S.b === b && !!call('render', 'isNight'); ctx.api('vehicles').setWorkLights(b.vid, wl); props.deckLight(b, wl); props.lod(b, Math.hypot(p.x - b.pose.x, p.z - b.pose.z)); } } rentalTick(); ownTick(); if (S.b && S.b.own) { const n = !!call('render', 'isNight'); ctx.api('vehicles').setWorkLights(S.b.vid, n); { const d = deck.deckOf(S.b); props.deckLight(S.b, n, d.y - 1.05, d.fish[1] - 2.2); } } mapSpots(); if (G.rental && !S.at) call('ui', 'setMarker', 'sea_boat', { x: fleet.byId(G.rental.boat).def.berth.deck[0], z: fleet.byId(G.rental.boat).def.berth.deck[1], kind: 'target', color: '#f2c14e', label: `"${fleet.byId(G.rental.boat).def.name}"` }); else if (S.mk) call('ui', 'removeMarker', 'sea_boat'); S.mk = !!(G.rental && !S.at); }
      let any = false; for (const b of fleet.boats) if (b.vid && b.mode !== 'moored') { any = true; fleet.step(b, dt); fleet.drift(b, W, dt); fleet.basinCap(b); }
      if (S.b && S.b.own) fleet.step(S.b, dt);
      if (any) fleet.seeShips(dt);
      if (slow === 1) { const s = S.b && S.at !== 'berth' ? model.nearSpot(S.b.pose.x, S.b.pose.z, 260) : null; gear.birds(s); props.hide(s ? s.id : null); }
      if (S.b) { fleet.readPose(S.b); pauseClock(dt); if (S.at) { weather(W, dt); if (S.b) aboard(dt, W); } }
      else if (G.rental && fleet.byId(G.rental.boat).land && slow === 1 && leftLand()) { /* חזרה לבד */ }
      else if ((G.rental || S.ex) && S.near < 200) { const b = S.ex ? S.ex.b : fleet.byId(G.rental.boat); fleet.readPose(b); boardCheck(dt); if (!S.at) { const p = P().position(), d = Math.hypot(p.x - quay(b)[0], p.z - quay(b)[1]); prompt(d < (b.land ? 5 : 14) && !quiet() ? { keys: [], text: `לעלות אל "${b.def.name}"`.replace('"סירת המבחן"', 'סירת המבחן'), sub: b.land ? 'הולכים אל הסירה ועולים' : 'הולכים אל קצה המזח ונכנסים לסירה', small: true } : null); } }
    },
    frame(alpha, real) { const cam = call('render', 'camera'); props.frame(Math.min(0.1, real || 0.016), cam); if (S.f) gear.frame(real, S.b, S.f, deck); gear.after(real, !!S.b); },
    save() { const a = S.b && !S.b.own && ['ride', 'spot', 'helm', 'home'].includes(S.at) && !S.ex && !model.inBasin(S.b.pose.x, S.b.pose.z) ? { boat: S.b.id } : null; const w = !S.b && G.rental && fleet.byId(G.rental.boat); return { v: 1, land: !!(w && w.land), rental: G.rental ? { ...G.rental, baits: { ...G.rental.baits } } : null, aboard: a, exam: { ...G.exam }, trips: G.trips, caught: G.caught }; },
    load(s) {
      if (S.asking) S.asking = null; S.pend = null; S.adopt = null; S.home = false; S.skipping = false; if (S.f) S.f = null; gear.clear();
      if (S.b) { const b = S.b; deck.off(null); if (b.own) { if (b.vid) ctx.api('vehicles').setHold(b.vid, null); props.deckLight(b, false); } else { fleet.drop(b); fleet.moor(b); } }
      S.ex = null; props.exam(false); call('ui', 'removeMarker', 'sea_exam'); finish();
      const o = s && typeof s === 'object' ? s : {}, r = o.rental, ok = r && fleet.byId(r.boat) && Number.isFinite(r.from) && r.hours > 0;
      G.rental = ok ? { boat: r.boat, from: r.from, hours: r.hours, paid: r.paid || 0, baits: { ...(r.baits || {}) }, warned: !!r.warned, out: !!r.out } : null;
      G.exam = { tries: 0, best: null, passed: false, ...(o.exam || {}) }; G.trips = o.trips | 0; S.goal = null; S.wait4 = ok && o.land ? r.boat : null; G.caught = o.caught | 0;
      if (o.aboard && G.rental && fleet.byId(o.aboard.boat)) S.adopt = { boat: o.aboard.boat, n: 0 }; slow = 0;
    },
    snapshot: () => ({ at: S.at, boat: S.b ? S.b.id : null, spot: S.spot ? S.spot.id : null, phase: S.f ? S.f.phase : null, cfg: S.cfg ? { ...S.cfg } : null, rental: G.rental ? { boat: G.rental.boat, hours: G.rental.hours } : null, asking: S.asking ? S.asking.opts.map((q) => q[0]) : null, tackle: ui.open, fish: S.f && S.f.fish ? { id: S.f.fish.id, kg: S.f.fish.kg } : null, T: S.f && S.f.fight ? S.f.fight.T : null, dist: S.f && S.f.fight ? S.f.fight.dist : null, side: S.f && S.f.fight ? S.f.fight.side : 0, boats: fleet.boats.map((b) => ({ id: b.id, vid: b.vid, mode: b.mode, x: Math.round(b.pose.x * 10) / 10, z: Math.round(b.pose.z * 10) / 10, h: Math.round(b.pose.heading * 100) / 100 })), exam: S.ex && S.ex.x ? { ...S.ex.x.state } : null, trips: G.trips, caught: G.caught }),
    dispose() { G.rental = null; mapSpots(); finish(); deck.dispose(); fleet.dispose(); props.dispose(); gear.dispose(); ui.dispose(); for (const b of fleet.boats) call('ui', 'removePlace', 'sea_' + b.id); },
  };
  // שמירה שנעשתה בלב ים: player מחזיר את הסירה עצמה (רכב של השחקן) — מאמצים אותה, הסקיפר בהגה, ויוסף על הסיפון
  function adopt() {
    const a = S.adopt, b = fleet.byId(a.boat), vid = P().vehicle(), v = vid && ctx.api('vehicles').get(vid);
    if (!v || v.type !== b.def.type) { if (++a.n > 6) { S.adopt = null; if (G.rental) closeRental('left'); } return; }
    S.adopt = null; if (b.vid && b.vid !== vid) fleet.drop(b); b.vid = vid; ctx.api('vehicles').setLocked(vid, true); ctx.api('vehicles').setDamageMul(vid, 0); fleet.readPose(b); props.add(b); gear.warm();
    document.body.classList.add('sea-crew'); S.b = b; core.hold('sea'); solids(true); S.at = 'spot'; S.spot = model.nearSpot(b.pose.x, b.pose.z, 30); deck.skipperOn(b); deck.skipperAt(b, 'helm'); deck.S.b = b; P().setCrewed(true); deck.S.on = true; deck.seat(false); deck.camera(true); anchor(); ui.sonar.prime(() => echo(b));
  }
}
