// הבית החי (r8-homelife): מה שעושים בבית השחקן, וכל פעולה נראית. house8/index.js קורא לכאן: כניסה ויציאה, פעולה ליד רהיט, צעד ופריים.
//   מטבח — מה שקנית בחנויות מחכה במקרר ובמזווה (shared/pantry.js). F בכיריים: בוחרים מתכון, יוסף הולך למשטח וחותך (F בקצב), עובר לאש
//   ובוחש, והמנה בידיים שלו. בשולחן — יושב ואוכל; במקרר — שומר לאחר כך. האוכל נותן כמה שעות משחק של ריצה מהירה.
//   שולחן ונרות — room.js. כל החפצים בחומר של הפנים, בלי שיידר חדש ובלי תמונות.
import { ACTIONS } from '../../../core/input.js';
import { createPantry, RECIPES, recipe, dishName, ING, ING_ART, FARM } from '../../../shared/pantry.js';
import { createCam8 } from '../house8/cam8.js';
import { createRoom, shabbatStage, boardX } from './room.js';
import { findPath, follow } from './nav.js';
import { createGuests } from './guests.js';
import { createYard } from './yard.js';
import { DECO, KEYS, clean, keyOf as decoKeyOf } from './deco.js';
import * as D from './dishes.js';
import * as PS from './poses.js';

const keyOf = (a) => { const k = (ACTIONS[a] || [])[0] || ''; return k.startsWith('Key') ? k.slice(3) : k; };
const F = () => keyOf('action');
const STAND = 0.6; // המרחק של יוסף ממרכז המשטח
const SIDE = [[1.2, 0.62, 0.5], [-1.2, 0.62, 0.5], [1.0, 0.7, 0.62], [-1.0, 0.7, 0.62], [0.85, 0.8, 0.75], [-0.85, 0.8, 0.75], [1.35, 0.78, 1.35], [-1.35, 0.78, 1.35], [1.05, 0.95, 1.0], [-1.05, 0.95, 1.0], [0.75, 1.0, 1.45], [-0.75, 1.0, 1.45], [0.6, 1.1, 0.95], [-0.6, 1.1, 0.95]];
const CUTS = 5, STIRS = 4;
const hhmm = (h) => { const m = ((Math.round(h * 60) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

export function createHomeLife({ ctx, call, api, say, hint }) {
  const clock = () => call('core', 'time') || ctx.clock || { day: 1, tod: 12 };
  const nowH = () => { const t = clock(); return ((Number.isFinite(t.day) ? t.day : 1) - 1) * 24 + (Number.isFinite(t.tod) ? t.tod : 12); };
  const farmBag = () => { const i = call('farm', 'info'); return (i && i.bag) || {}; };
  const pantry = createPantry({
    now: nowH,
    farm: { count: (k) => { let n = 0; const b = farmBag(); for (const id of Object.keys(b)) if (FARM[id] === k) n += b[id]; return n; }, use(k) { const b = farmBag(), id = Object.keys(b).filter((q) => FARM[q] === k).sort((p, q) => b[q] - b[p])[0]; if (id) call('farm', 'useAtHome', id, 1); } },
  });
  let I = null, W = null, V = null, room = null, env = null, cam = null, T = 0, menu = null, menuN = 0, stageT = 0;
  let busy = null;   // הפעולה הנוכחית: { step(dt, input) → true כשנגמרה, frame(dt, wst), stop() }
  let held = null;   // המנה שבידיים: { what, good, d }
  let hot = null;    // הסיר שעל האש: { g, brewA, brewB, puffs, ring, on }
  let eaten = null;  // הצלחת שעל השולחן
  let calling = '', hintNow = '', aside = null; // aside — צעד הצידה מהמקרר, שיראו מה יש בו
  const sfx = (id, v = 0.5) => { const A = api('audio'); try { if (A && A.play) A.play(id, { volume: v }); } catch { /* */ } };
  const tip = (o) => { const k = o ? o.text + (o.sub || '') : ''; if (k !== hintNow) { hintNow = k; hint(o); } };
  const world = (x, y, z) => { const w = env.toW(x, z); return [w.x, env.Y0 + y, w.z]; };

  const stageNow = () => { const t = clock(); return call('missions', 'active') ? 'plain' : shabbatStage(t.day, t.tod); };
  // ---------- תפריט בצד המסך ----------
  // cards: [{ item, run }] — מה שנבחר רץ; בלי run — מידע בלבד. shut — כשסוגרים בלי לבחור
  function open(title, cards, shut = null, mode = 'side') {
    menu = { id: 'home8-life:' + ++menuN, cards, shut };
    call('ui', 'choice', menu.id, title, cards.map((c, i) => ({ id: i, label: c.item.name, item: c.item })).concat([{ id: -1, label: 'לסגור' }]), mode ? { shop: mode } : undefined);
  }
  function onChoice(e) {
    if (!menu || !e || e.id !== menu.id) return false;
    const m = menu, c = m.cards[e.choice]; menu = null;
    if (c && c.run) c.run(); else if (c && c.item.no) { say(c.item.no, 'info', 2600); if (m.shut) m.shut(); } else if (m.shut) m.shut();
    return true;
  }

  // ---------- המנה שבידיים ----------
  function take(what, good) {
    letGo(); const d = D.dish(what); held = { what, good, d };
    call('player', 'setAction', 'carry', { prop: d.group, dz: 0.02 });
  }
  function letGo() { if (!held) return null; const h = held; held = null; call('player', 'setAction', null); h.d.dispose(); return h; }
  function stash(quiet) { // למקרר
    const h = letGo(); if (!h) return;
    if (recipe(h.what)) pantry.store(h.what, h.good); else pantry.takeBack(h.what);
    if (!quiet) say(`${dishName(h.what) || h.what} — נשמר במקרר`, 'home', 2600);
  }

  // ---------- המצלמה ליד המטבח ----------
  // מבט מהצד אל הידיים ואל הסיר; הנקודה הראשונה שפנויה מקירות ומרהיטים
  function shot(tx, ty, tz, sec = 60, L = SIDE, look = null, fov = 55) {
    for (const [dx, dy, dz] of L) {
      let ok = true; for (let k = 0.45; k <= 1.001 && ok; k += 0.11) if (cam.block(tx + dx * k, tz + dz * k, ty + dy * k)) ok = false;
      const top = cam.ceiling(tx + dx, tz + dz, ty + dy); if (!ok || ty + dy > top - 0.15) continue;
      const a = world(tx + dx, ty + dy, tz + dz), b = look ? world(...look) : world(tx - dx * 0.08, ty + 0.24, tz + 0.24);
      call('player', 'cameraCut', { x: a[0], y: a[1], z: a[2], lx: b[0], ly: b[1], lz: b[2], fov, duration: sec, then: 'back' });
      return true;
    }
    return false;
  }
  const unshot = () => call('player', 'cameraCut', null);

  // ---------- הליכה לבד ----------
  // נקודת עמידה מול פריט (מצפון — כל המטבח), או הנקודה הפנויה הקרובה אליה
  function goTo(x, z, yaw, f = W.st.f) {
    const p = W.free(f, x, z) ? [x, z] : W.nearestFree(f, x, z) || [x, z], path = findPath(W.free, f, W.st.x, W.st.z, p[0], p[1]) || [[W.st.x, W.st.z], p];
    if (p[0] !== x || p[1] !== z) path.push([x, z]);
    return follow(path, yaw);
  }

  // ---------- הבישול ----------
  function cookMenu() {
    const cards = RECIPES.map((r) => {
      const miss = pantry.missing(r.id), names = Object.keys(r.need).map((k) => ING[k]).join(', ');
      return { item: { name: r.name, verb: 'לבשל', art: { kind: 'dish', c: r.id }, note: miss.length ? '' : names, ...(miss.length ? { state: 'חסר: ' + miss.map((k) => ING[k]).join(', '), no: `${r.name} — חסר: ${miss.map((k) => ING[k]).join(', ')}. קונים בסופר, במכולת או בחווה` } : null) }, ok: !miss.length, run: miss.length ? null : () => cook(r.id) };
    }).sort((a, b) => b.ok - a.ok);
    open('מה מבשלים?', cards);
  }
  function cook(id) {
    const r = recipe(id), st = room.stove, pr = room.prep || null, bX = pr ? boardX(pr, st) : 0;
    if (!r || !st || !pantry.take(id)) return false;
    if (held) stash(true);
    clearHot(); clearPlate();
    const red = r.kind === 'meat', bx = st.x + (red ? 1 : -1) * (st.w / 4), fire = r.how !== 'board', chop = r.how !== 'heat' && !!pr;
    const c = { ph: '', t: 0, go: null, n: 0, auto: 0, good: 0, cut: 0, pile: null, raw: null, knife: null, ladle: null };
    const M = [];
    const put = (f, m, x, y, z) => { room.floors[f].add(m); m.position.set(x, y, z); M.push(m); return m; };
    const done = (all) => { done0(); call('player', 'setAction', null); if (all) unshot(); tip(null); };
    const done0 = () => { for (const m of M) D.drop(m); M.length = 0; if (pr && room && room.props.board) room.props.board.visible = !pr.over; };
    const phase = (p) => { c.ph = p; c.t = 0; c.n = 0; c.auto = 0; };
    // 1. אל המשטח, עם המצרכים מונחים
    function toBoard() {
      phase('go1'); const x = pr.x + bX; c.go = goTo(x, pr.z + STAND, 0, pr.f);
      if (room.props.board) room.props.board.visible = true;
      const y = pr.y + pr.h; c.raw = put(pr.f, D.mesh((B) => { const L = Object.keys(r.need); L.forEach((k, i) => D.RAW[k](B, (i - (L.length - 1) / 2) * 0.2, 0, -0.17)); }, 'home-raw', 5000), x, y, pr.z + 0.1);
      shot(x, y, pr.z);
    }
    function toFire() {
      phase('go2'); c.go = goTo(bx, st.z + STAND, 0, st.f);
      if (!hot) light(r, bx, red);
      shot(bx, st.y + st.h, st.z);
    }
    function plate() { done(false); phase('serve'); if (hot) hot.on = false; take(id, c.good); sfx('ding', 0.5); }
    if (chop) toBoard(); else if (fire) toFire(); else plate();
    ctx.emit('home:cook', { id, phase: 'start' });
    const tap = (input) => c.t > 0.2 && input.pressed('action');
    busy = {
      kind: 'cook', id,
      step(dt, input) {
        c.t += dt; const s = W.st;
        if (input.pressed('use') && c.ph !== 'serve') { // E — עוצרים; המצרכים חוזרים
          for (const k of Object.keys(r.need)) pantry.add(k, r.need[k]); done(true); clearHot(); say('הפסקת לבשל. המצרכים חזרו למקום', 'home', 2200); return true;
        }
        if (c.ph === 'go1') { if (c.go(dt, s)) { phase('chop'); call('player', 'setAction', 'custom', { pose: PS.chop }); c.knife = put(pr.f, D.mesh(D.knife, 'home-knife', 200), s.x, pr.y + 1, s.z); c.pile = put(pr.f, D.mesh((B) => D.chopped(B, id), 'home-chopped', 4000), pr.x + bX, pr.y + pr.h, pr.z + 0.1); c.pile.scale.setScalar(0.001); } return false; }
        if (c.ph === 'chop') {
          tip({ keys: [F()], text: 'לחתוך', sub: `${c.n} מתוך ${CUTS}`, small: true });
          c.auto += dt; const me = tap(input);
          if (c.cut <= 0 && (me || c.auto > 1.15)) { c.cut = 1; c.auto = 0; c.n++; if (me) c.good++; sfx('clank', 0.12); sfx('click', 0.4); }
          c.cut = Math.max(0, c.cut - dt * 3.6); PS.live.chop = Math.sin(Math.min(1, c.cut) * Math.PI);
          if (c.n >= CUTS && c.cut <= 0) { if (fire) { done(false); toFire(); } else plate(); }
          return false;
        }
        if (c.ph === 'go2') { if (c.go(dt, s)) { phase('stir'); call('player', 'setAction', 'custom', { pose: PS.stir }); c.ladle = put(st.f, D.mesh(D.ladle, 'home-ladle', 300), s.x, st.y + 1, s.z); } return false; }
        if (c.ph === 'stir') {
          tip({ keys: [F()], text: r.how === 'pan' ? 'להפוך' : 'לבחוש', sub: `${c.n} מתוך ${STIRS}`, small: true });
          c.auto += dt; const me = tap(input);
          if (c.cut <= 0 && (me || c.auto > 1.7)) { c.cut = 1; c.auto = 0; c.n++; if (me) c.good++; sfx('splashSmall', 0.16); }
          c.cut = Math.max(0, c.cut - dt * 1.7); PS.live.stir = 0.7 + 1.5 * c.cut; if (hot) hot.k = c.n / STIRS;
          if (c.n >= STIRS && c.cut <= 0) plate();
          return false;
        }
        if (c.t > 0.9) { // המנה בידיים
          const all = (chop ? CUTS : 0) + (fire ? STIRS : 0), well = c.good >= all * 0.6; if (held) held.good = well ? 1 : 0;
          done0(); env.passTime(r.how === 'board' ? 10 : 20); unshot(); tip(null);
          say(`${dishName(id)} ${well ? '— יצא מצוין!' : '— מוכן.'} לשולחן לאכול, או למקרר לשמור`, 'home', 4200); ctx.emit('home:cooked', { id, good: well }); return true;
        }
        return false;
      },
      frame() {
        const s = W.st, o = PS.TOOL;
        const at = (m, dy = 0) => { m.position.set(s.x + o.x, I.floors[s.f].y0 + o.y + dy, s.z + o.z); };
        if (c.knife && c.ph === 'chop') { at(c.knife); c.knife.rotation.set(o.tilt, 0.15, 0); const k = Math.min(1, (c.n - Math.min(1, c.cut)) / CUTS + 0.001); c.pile.scale.set(Math.max(0.001, k), Math.max(0.001, 0.4 + 0.6 * k), Math.max(0.001, k)); if (c.raw) c.raw.scale.set(1, 1, 1 - 0.75 * k); }
        if (c.ladle && c.ph === 'stir') at(c.ladle);
      },
      stop() { done(true); clearHot(); if (c.ph !== 'serve') for (const k of Object.keys(r.need)) pantry.add(k, r.need[k]); },
    };
    return true;
  }
  // הסיר על האש: כלי, מה שמתבשל, טבעת אש ואדים
  function light(r, x, red) {
    const st = room.stove, g = D.mesh((B) => D.vessel(B, r.how, red), 'home-vessel', 3000); room.floors[st.f].add(g); g.position.set(x, st.y + st.h + 0.026, st.z + 0.11);
    const A = D.mesh((B) => D.brew(B, r.id, 0.15), 'home-brew', 4000), Z = D.mesh((B) => D.brew(B, r.id, 1), 'home-brew2', 4000); Z.visible = false; g.add(A, Z);
    const ring = D.mesh((B) => { for (let i = 0; i < 10; i++) { const a = i * 0.6283; B.lathe(Math.cos(a) * 0.078, -0.016, Math.sin(a) * 0.078, [[0.001, 0], [0.0065, 0.005], [0, 0.017]], 5, i % 2 ? 0x5aa0ff : 0xffa040, 120); } }, 'home-fire', 400); g.add(ring);
    const puffs = Array.from({ length: 5 }, (_, i) => { const p = D.puff(0.1, 0.8, [2.6, 2.25, 2.1]); p.userData.o = i / 5; g.add(p); return p; });
    if (red ? room.props.pan : room.props.kettle) (red ? room.props.pan : room.props.kettle).visible = false;
    hot = { g, A, Z, ring, puffs, on: true, k: 0, heat: 0, red, top: r.how === 'pan' ? 0.05 : 0.13 };
    sfx('spark', 0.3);
  }
  function clearHot() { if (hot) { D.drop(hot.g); hot = null; } if (room) for (const m of [room.props.kettle, room.props.pan]) if (m) m.visible = true; }
  function hotFrame(dt) {
    if (!hot) return;
    hot.heat += ((hot.on ? 1 : 0) - hot.heat) * Math.min(1, dt * (hot.on ? 1.2 : 0.35)); hot.ring.visible = hot.on; hot.ring.scale.set(1, 0.85 + 0.25 * Math.sin(T * 31), 1);
    if (!hot.on) { hot.A.visible = hot.Z.visible = false; } else { hot.Z.visible = hot.k > 0.5; hot.A.visible = !hot.Z.visible; }
    const cm = call('render', 'camera');
    for (const p of hot.puffs) { const k = (T * 0.42 + p.userData.o) % 1, s = (0.35 + k * 1.15) * hot.heat * Math.sin(Math.PI * Math.min(1, k * 1.05)); p.visible = s > 0.02; p.scale.setScalar(Math.max(0.01, s)); p.position.set(Math.sin(T * 0.9 + p.userData.o * 9) * 0.03 * (0.4 + k), hot.top + k * 0.42, Math.cos(T * 0.7 + p.userData.o * 7) * 0.02); if (cm) p.quaternion.copy(cm.quaternion); }
  }

  // ---------- המקרר והמזווה ----------
  const haveNow = () => ({ ing: Object.fromEntries(Object.keys(ING).map((k) => [k, pantry.count(k)])), dishes: pantry.dishes().length });
  function fridge(a) {
    W.st.yaw = Math.atan2(a.cx - a.x, -(a.cz - a.z)); W.st.speed = 0;
    if (held) { room.openDoor(a.k, haveNow()); busy = wait(1.5, 0.75, () => { stash(false); }, () => { room.closeDoor(); }); sfx('doorOpen', 0.25); return; }
    room.openDoor(a.k, haveNow()); sfx('doorOpen', 0.25); call('player', 'setAction', 'reach');
    // המקרר בשליש השמאלי של המסך: הימין מכוסה בלוח
    { const q = room.spots.find((o) => o.k === a.k && o.f === a.f); if (q) { const c = Math.cos(q.ry), n = Math.sin(q.ry), g = (x, z) => [x * c + z * n, -x * n + z * c], P0 = [[0.35, 2.1], [0.1, 2.1], [0.6, 1.7], [-0.4, 2.0], [0.2, 1.6]].map(([x, z]) => { const r = g(x, z); return [r[0], 0.42, r[1]]; }), l = g(0.95, 0); shot(q.x, q.y + 1.05, q.z, 600, P0, [q.x + l[0], q.y + 1.0, q.z + l[1]], 60); } }
    { const q = room.spots.find((o) => o.k === a.k && o.f === a.f); if (q) for (const dx of [0.62, 0.8, -0.75]) { const c = Math.cos(q.ry), n = Math.sin(q.ry), x = q.x + dx * c + (q.d / 2 + 0.55) * n, z = q.z - dx * n + (q.d / 2 + 0.55) * c; if (W.free(a.f, x, z)) { aside = follow([[W.st.x, W.st.z], [x, z]], Math.atan2(q.x - x, -(q.z - z)), 1.1); break; } } }
    busy = wait(0.9, 9, null, () => { call('player', 'setAction', null); foodMenu(true); });
  }
  function foodCards(eatNow) {
    const out = [], n = {}; for (const d of pantry.dishes()) n[d.id] = (n[d.id] || 0) + 1;
    const pick = (what, get) => { const why = pantry.whyNot(what); return why ? { no: why, run: null } : { run: () => { const d = get(); if (d) eatNow(what, d.good || 0); } }; };
    for (const id of Object.keys(n)) { const p = pick(id, () => pantry.unstore(id)); out.push({ item: { name: dishName(id), group: 'מוכן לאכול', count: n[id], verb: 'לקחת', art: { kind: 'dish', c: id }, no: p.no }, run: p.run }); }
    for (const [name, c] of Object.entries(pantry.ready())) { const p = pick(name, () => (pantry.takeReady(name) ? {} : null)); out.push({ item: { name, group: 'מוכן לאכול', count: c, verb: 'לקחת', no: p.no }, run: p.run }); }
    return out;
  }
  function foodMenu(door) {
    const shut = () => { if (room) room.closeDoor(); unshot(); }, cards = foodCards((what, good) => { shut(); take(what, good); say('לשולחן — לשבת ולאכול', 'home', 2600); });
    if (door) for (const k of Object.keys(ING)) { const c = pantry.count(k), fr = pantry.farmCount(k); if (c) cards.push({ item: { name: ING[k], group: 'מצרכים', state: `${c} ${c === 1 ? 'מנה' : 'מנות'}`, note: fr ? (fr === c ? 'מהחווה שלך' : `${fr} מהחווה שלך`) : '', verb: 'לבישול בכיריים', art: { kind: ING_ART[k] }, no: 'מבשלים בכיריים' } }); }
    if (!cards.length) { say('המטבח ריק. קונים אוכל בסופר, במכולת או במאפייה', 'home', 3200); shut(); return; }
    open('מה יש במטבח', cards, shut);
  }
  // פעולה קצרה: at — מתי לקרוא ל-mid, end — בסוף
  function wait(sec, at, mid, end) { let t = 0, m = false; return { kind: 'wait', step(dt) { t += dt; W.st.speed = 0; if (aside && t > 0.35 && aside(dt, W.st)) aside = null; if (mid && !m && t > at) { m = true; mid(); } if (t >= sec) { aside = null; if (end) end(); return true; } return false; }, frame() {}, stop() { call('player', 'setAction', null); unshot(); if (room) room.closeDoor(true); } }; }

  // ---------- לאכול ----------
  const clearPlate = () => { if (eaten) { eaten.dispose(); eaten = null; } };
  function table(a) {
    if (held) { eat(a); return; }
    const cards = foodCards((what, good) => { take(what, good); eat(a); });
    if (!cards.length) { say('אין אוכל מוכן. מבשלים בכיריים', 'home', 2800); return; }
    open('מה אוכלים?', cards);
  }
  function eat(a) {
    const { what, good } = held, s = W.st, yaw = Math.atan2(a.cx - a.x, -(a.cz - a.z)), snack = a.k === 'snack', q = room.spots.find((o) => o.k === a.k && o.f === a.f && Math.hypot(o.x - a.cx, o.z - a.cz) < 0.05);
    // הצד של השולחן שיושבים בו: ישר מולו (הכיסאות בצדדים לא מכוונים אל המרכז)
    let dx = Math.sin(yaw), dz = -Math.cos(yaw), y = Math.atan2(dx, -dz); if (q) { const side = q.ry && Math.abs(Math.abs(q.ry) - Math.PI / 2) < 0.1, hw = (side ? q.d : q.w) / 2, hd = (side ? q.w : q.d) / 2; if (Math.abs(a.x - q.x) > hw) { dx = Math.sign(q.x - a.x); dz = 0; } else if (Math.abs(a.z - q.z) > hd) { dx = 0; dz = Math.sign(q.z - a.z); } y = Math.atan2(dx, -dz); }
    const px = a.x + dx * 0.5, pz = a.z + dz * 0.5, top = I.floors[a.f].y0 + 0.012 + (snack ? 1.1 : 0.768);
    s.x = a.x; s.z = a.z; s.yaw = y; s.speed = 0; clearPlate();
    let t = 0, ph = 0, fork = null, bites = 0, was = false; const N = 6;
    // מול יוסף, מעבר לשולחן ומהצד: רואים אותו אוכל
    { const c = Math.cos(y), n = Math.sin(y), P0 = [[0.75, 0.62, -1.45], [-0.75, 0.62, -1.45], [1.15, 0.6, -0.95], [-1.15, 0.6, -0.95], [0.95, 0.75, -0.2], [-0.95, 0.75, -0.2], [0.8, 0.9, 0.9], [-0.8, 0.9, 0.9]].map(([x, h, z]) => [x * c - z * n, h, x * n + z * c]); shot(a.x, I.floors[a.f].y0 + 0.95, a.z, 600, P0, [a.x + dx * 0.22, I.floors[a.f].y0 + 0.95, a.z + dz * 0.22], 46); }
    tip({ keys: [F()], text: 'לקום', small: true });
    busy = {
      kind: 'eat', what,
      step(dt, input) {
        t += dt; s.speed = 0;
        if (!ph && t > 0.55) { ph = 1; t = 0; letGo(); eaten = D.dish(what); eaten.group.position.set(px, top, pz); eaten.group.rotation.y = -y; room.floors[a.f].add(eaten.group); fork = D.mesh((B) => { B.rod([0, 0, 0.13], [0, 0, 0], 0.0035, 0xd5d9dc, 105, 5); B.box(0.02, 0.003, 0.05, 0, 0, -0.02, 0xd5d9dc, 105); }, 'home-fork', 100); room.floors[a.f].add(fork); call('player', 'setAction', 'custom', { pose: PS.dine }); return false; }
        if (!ph) return false;
        PS.live.bite = Math.pow((1 - Math.cos(t * 3.7)) / 2, 1.6); const up = PS.live.bite > 0.75; /* המזלג: 1.7 שנ' לביס */ if (up && !was) { bites++; eaten.left(1 - bites / N); } was = up;
        const leave = t > 0.6 && (input.pressed('action') || input.pressed('use') || input.down('up') || input.down('down'));
        if (bites < N && !leave) return false;
        D.drop(fork); fork = null; call('player', 'setAction', null); tip(null); unshot();
        if (bites * 2 < N) { clearPlate(); if (recipe(what)) pantry.store(what, good); else pantry.takeBack(what); say('נשמר במקרר לאחר כך', 'home', 2200); return true; }
        eaten.left(0); const f = pantry.eat(what, good); env.passTime(15); fuel();
        say(`בתיאבון! מלא אנרגיה עד ${hhmm(f.until)} — רצים מהר יותר`, 'home', 4200); ctx.emit('home:ate', { what, until: f.until, k: f.k, mood: f.mood }); return true;
      },
      frame(dt, w) {
        w.seated = true; w.x = a.x; w.z = a.z; w.seatH = snack ? 0.74 : 0.46; w.yaw = y; w.speed = 0;
        if (fork) { const o = PS.TOOL, c = Math.cos(y), n = Math.sin(y); fork.position.set(a.x + o.x * c - o.z * n, I.floors[a.f].y0 + (snack ? 0.28 : 0) + o.y, a.z + o.x * n + o.z * c); fork.rotation.set(0.3 - o.tilt * 0.9, -y + 0.5 * o.tilt, 0, 'YXZ'); }
      },
      stop() { unshot(); if (fork) D.drop(fork); clearPlate(); call('player', 'setAction', null); if (!ph && held) stash(true); },
    };
  }

  // ---------- האנרגיה (גם בחוץ) ----------
  let was = 0, restK = () => 0, ate0 = 0; // restK — יום טוב אחרי לילה בבית (home/mine/days.js)
  function fuel() { const f = pantry.fed(), k0 = f ? f.k : 0, k = Math.min(0.25, k0 + restK()); if (k !== was) { if (!k0 && ate0 > 0) say('האנרגיה מהארוחה נגמרה. בבית אפשר לבשל שוב', 'home', 3000); ate0 = k0; was = k; call('player', 'setVigor', k); } }

  ctx.on('mall:bought', (e) => e && pantry.bought(e.item, e.shop)); ctx.on('inside:bought', (e) => e && pantry.bought(e.item, e.shop)); ctx.on('terminal:bought', (e) => e && pantry.bought(e.item, e.shop));
  ctx.on('mall:ate', (e) => e && pantry.ate(e.item, e.shop)); ctx.on('inside:ate', (e) => e && pantry.ate(e.item, e.shop));

  // ---------- אורחים, ולוח הבית שבמבואה ----------
  const guests = createGuests({ ctx, call, api, say, sfx, nowH, clock, pantry, F, tip: (o) => tip(o), world: (...a) => world(...a), shot: (...a) => shot(...a), unshot });
  const yard = createYard({ ctx, call, say, hint, sfx, nowH, clock, pantry, F });
  function panel() {
    const L = guests.friends();
    open('לוח הבית', [
      { item: { name: 'לסדר את הבית', note: 'צבעים, ספה, שטיח וסידור', verb: 'להתחיל', art: { kind: 'deco', c: 'plan', v: 1 } }, run: () => decoMenu() },
      ...(env && env.cards ? env.cards() : []),
      { item: { name: 'להזמין חבר', note: L.length ? 'הוא יבוא תוך רגע' : 'עוד אין את מי. הסיפור יכיר לך חברים', verb: 'להזמין', art: { kind: 'chair' }, no: L.length ? '' : 'עוד אין את מי להזמין' }, run: L.length ? () => inviteMenu() : null },
      { item: { name: 'לשדרג את הבית', note: 'גודל, מוסך ועיצוב', verb: 'לפתוח', art: { kind: 'store' } }, run: () => call('ui', 'openPhone', 'house') },
    ]);
  }
  // ---------- סידור הבית: צבעים ורהיטים, ורואים מיד ----------
  let deco = null;
  function sceneOf() { // הסלון בצד שמאל של המסך (הימין מכוסה בלוח): מהפינה הרחוקה ביותר שפנויה
    const L = I.floors[0].rooms.filter((r) => r.t === 'living' || r.t === 'lounge')[0]; if (!L) return;
    const xs = L.poly.map((p) => p[0]), zs = L.poly.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, y = I.floors[0].y0, so = room.spots.find((s) => /^sofa/.test(s.k) && !s.f);
    const C = []; for (const m of [0.5, 0.8, 1.15]) for (const [a, b] of [[x0 + m, z0 + m], [x1 - m, z0 + m], [x0 + m, z1 - m], [x1 - m, z1 - m]]) for (const h of [1.95, 1.65]) if (!cam.block(a, b, y + h) && h < cam.ceiling(a, b, y + 1) - y - 0.2) C.push([Math.hypot(a - (so ? so.x : cx), b - (so ? so.z : cz)) - m * 0.4 + h * 0.2, a, b, h]);
    if (!C.length) return; C.sort((p, q) => q[0] - p[0]); const [, a, b, h] = C[0], tx = so ? (cx + so.x) / 2 : cx, tz = so ? (cz + so.z) / 2 : cz, dx = tx - a, dz = tz - b, d = Math.hypot(dx, dz) || 1, k = 0.42 * d; // מביטים ימינה מהמרכז
    const e = world(a, y + h, b), l = world(tx - (dz / d) * k, y + 0.75, tz + (dx / d) * k); call('player', 'cameraCut', { x: e[0], y: e[1], z: e[2], lx: l[0], ly: l[1], lz: l[2], fov: 74, duration: 900, then: 'back' });
  }
  function decoMenu() {
    sceneOf(); if (held) stash(true);
    const cur = (k) => { const q = deco && DECO[k].opts.find((o) => o[1] === deco[k]); return q ? q[0] : 'כמו במקור'; };
    const cards = KEYS.map((k) => ({ item: { name: DECO[k].name, note: cur(k), verb: 'להחליף', art: { kind: 'deco', c: DECO[k].art, v: (deco && deco[k]) || DECO[k].opts[0][1] } }, run: () => decoPick(k) }));
    if (deco) cards.push({ item: { name: 'להחזיר הכול', note: 'כמו שהיה', verb: 'להחזיר', art: { kind: 'deco', c: 'back' } }, run: () => { setDeco(null); decoMenu(); } });
    open('לסדר את הבית', cards, unshot);
  }
  function decoPick(k) {
    const D0 = DECO[k], now = deco ? deco[k] : undefined;
    const cards = D0.opts.map(([n, v]) => ({ item: { name: n, verb: 'לראות', art: { kind: 'deco', c: D0.art, v }, ...(now === v ? { state: 'עכשיו' } : null) }, run: () => { setDeco({ ...(deco || {}), [k]: v }); decoPick(k); } }));
    cards.push({ item: { name: 'כמו במקור', verb: 'לראות', art: { kind: 'deco', c: 'back' }, ...(now === undefined ? { state: 'עכשיו' } : null) }, run: () => { const o = { ...(deco || {}) }; delete o[k]; setDeco(o); decoPick(k); } });
    open(D0.name, cards, () => decoMenu());
  }
  function setDeco(d) { deco = clean(d); if (env && env.redeco) env.redeco(); return deco; }
  function inviteMenu() {
    open('את מי מזמינים?', guests.friends().map((w) => ({ item: { name: guests.name(w), note: guests.hasStory(w) ? 'יש לו מה לספר' : 'סתם לשבת יחד', verb: 'להזמין', art: { kind: null, none: true } }, run: () => { if (guests.invite(w)) say(`${guests.name(w)} בדרך אליך`, 'home', 2400); else say('עכשיו אי אפשר. אולי עוד מעט', 'home', 2400); } })));
  }

  let fuelT = 0;
  const life = {
    pantry, onChoice,
    /** e: { group, toW(x, z), Y0, passTime(minutes) } */
    enter(i, w, v, e) { I = i; W = w; V = v; env = e; cam = createCam8(I); room = createRoom(I, e.group); room.setStage(stageNow()); stageT = 0; guests.enter(I, W, room); },
    setRest(fn) { restK = fn; }, deco: () => deco, decoKey: () => decoKeyOf(deco), setDeco,
    /** הפנים התחלף באמצע ביקור (סידור הבית) */
    redo(i, w) { const s = room.stage(); I = i; W = w; guests.leave(); clearHot(); clearPlate(); room.dispose(); cam = createCam8(I); room = createRoom(I, env.group); room.setStage(s); guests.enter(I, W, room); if (menu) sceneOf(); },
    leave() {
      if (menu) { const m = menu; menu = null; call('ui', 'closeChoice', m.id); unshot(); }
      if (busy) { const b = busy; busy = null; b.stop(); }
      if (held) stash(false);
      guests.leave(); if (calling) { calling = ''; call('ui', 'promptLow', null); } clearHot(); clearPlate(); if (room) room.dispose(); room = null; I = W = V = env = cam = null; hintNow = '';
    },
    busy: () => !!busy, holding: () => (held ? held.what : null),
    /** מה מותר לעשות ליד הרהיט עכשיו, ומה כתוב: null — לא מציעים */
    label(a) {
      if (held && a.act === 'sit' && a.k !== 'fire' && !I.actions.some((q) => q.act === 'eat')) return 'לשבת ולאכול';
      if (a.act === 'eat') return held ? 'לשבת ולאכול' : a.label;
      if (a.act === 'fridge') return held ? 'לשמור במקרר' : a.label;
      return held && a.act !== 'stairs' ? null : a.label;
    },
    act(a) {
      if (!room || busy) return false;
      const x = a.life;
      if (x) {
        hint(null);
        if (x.act === 'open') busy = guests.greet(); else if (x.act === 'talk') busy = guests.talk(x.g); else if (x.act === 'phone') busy = guests.answer();
        else if (x.act === 'serve') { const h = held; busy = wait(1.2, 0.5, () => { letGo(); guests.serve(x.g, h); }, null); }
        return true;
      }
      if (a.act === 'house') { panel(); return true; }
      if (a.act === 'design') { decoMenu(); return true; }
      if (a.act === 'cook' && room.stove) { W.st.yaw = Math.atan2(a.cx - a.x, -(a.cz - a.z)); cookMenu(); return true; }
      if (a.act === 'fridge') { fridge(a); return true; }
      if (a.act === 'eat' || (held && a.act === 'sit')) { table(a); return true; }
      return false;
    },
    /** מה עוד אפשר לעשות כאן, חוץ מהרהיטים: { life, label, d } | null */
    near() { if (!room || busy) return null; const x = guests.near(!!held); return x ? { act: 'life', life: x, label: x.label, k: x.act, d: x.d } : null; },
    door: () => guests.door(),
    /** המקום הפנוי בספה או בכורסה: seat מוזז לצד הפנוי, או null כשהכול תפוס */
    freeSeat(a, seat) {
      const s = room && room.spots.find((o) => o.k === a.k && o.f === a.f && Math.hypot(o.x - a.cx, o.z - a.cz) < 0.05); if (!s || a.f || !guests.usedSeat(seat.x, seat.z)) return seat;
      for (const u of s.k === 'arm' ? [] : [-0.25, 0.25]) { const x = seat.x + Math.cos(s.ry) * s.w * u, z = seat.z - Math.sin(s.ry) * s.w * u; if (!guests.usedSeat(x, z)) return { ...seat, x, z }; }
      return null;
    },
    /** בפנים, תמיד — גם כשיוסף יושב או ישן */
    always(dt) { if (room) { guests.step(dt, !!busy || !!menu); const c = guests.call(); if (c !== calling) { calling = c; call('ui', 'promptLow', c ? { keys: [], text: c, small: true } : null); if (c) say(c, 'home', 4000); } } },
    /** בפנים, בכל צעד. true — יוסף עסוק, וההולך לא מקשיב למקשים */
    step(dt, input) {
      if (!room) return false;
      if ((stageT -= dt) <= 0) { stageT = 1; const s = stageNow(); if (!busy && room.setStage(s) && s === 'lit') say('הנרות דולקים והשולחן ערוך', 'home', 3200); }
      if (busy) { if (busy.step(dt, input)) { if (busy.end) busy.end(); busy = null; hintNow = ''; hint(null); } return true; }
      // תפריט של מישהו אחר החליף את שלנו בלי להודיע — לא נשארים קפואים
      if (menu) { menu.t = (menu.t || 0) + dt; if (menu.t > 1.2 && call('ui', 'choiceNow') !== menu.id) { const m = menu; menu = null; if (m.shut) m.shut(); } }
      return !!menu;
    },
    /** בכל מקום */
    tick(dt) { yard.frame(dt); if ((fuelT -= dt) <= 0) { fuelT = 0.5; fuel(); } },
    frame(dt, w, show) { T += dt; if (!room) return; if (busy) busy.frame(dt, w); hotFrame(dt); room.show(show); room.frame(dt, T, call('render', 'camera')); },
    save: () => ({ pantry: pantry.save(), guests: guests.save(), deco, yard: yard.save() }), load(s) { const q = s && typeof s === 'object' ? s : {}; pantry.load(q.pantry); guests.load(q.guests); deco = clean(q.deco); yard.load(q.yard); was = -1; fuel(); },
    info: () => ({ meshes: D.aliveNow(), pantry: { ing: Object.fromEntries(Object.keys(ING).map((k) => [k, pantry.count(k)])), ready: pantry.ready(), dishes: pantry.dishes(), fed: pantry.fed(), cooked: pantry.cooked() }, busy: busy ? { kind: busy.kind, id: busy.id || busy.what || null } : null, holding: held ? held.what : null, menu: menu ? menu.cards.map((c) => c.item.name) : null, menuId: menu ? menu.id : null, room: room ? room.info() : null, guests: guests.info(), deco, yard: yard.info(), prep: room && room.prep ? 1 : 0 }),
    // לבדיקות ולצילומים
    spot: (k) => (room ? room.spots.find((s) => s.k.startsWith(k)) || null : null),
    guests, yard, decoMenu, panel: () => panel(),
    cook: (id) => (room && !busy ? cook(id) : false),
  };
  return life;
}
