// חנות הסירות והמעגן של השחקן (r5-boats, מכונה 76). המקום: berths.js · הדגמים: catalog.js · הכללים והשמירה: state.js · המראה: dock.js.
// כל סירה היא רכב אמיתי (vehicles, kind 'boat'): במעגן היא קשורה (vehicles.moor — עומדת ומתנודדת על הגל), וכשעולים עליה (E) — שטים.
// סירה קיימת כרכב רק כשהשחקן קרוב; רחוק ממנה — רק הרשומה. סירה שזזה לבד (מסירה, מכירה, קשירה) — glide.js.
// F ליד סירה או ליד הדלפק — התפריט (אפליקציית "המעגן שלי" בטלפון). P — תמיד הטלפון.
import { MODELS, MOD, UP, FGEAR, CLASS_HE, TYPES, HULLS, STRIPES, DESIGNS, EXTRA_NAMES, modelOf, statsOf, upMax, upPrice } from './catalog.js';
import * as B from './berths.js';
import { createState } from './state.js';
import { createDock } from './dock.js';
import { createFleet } from './fleet.js';
import { createBoatShop } from './shop.js';
import { createGlide, routeIn, routeOut, routeHome } from './glide.js';

const NEAR = 12, FAR = 20;        // מ' מהמזח שליד הסירה: סירה שלך נולדת כרכב / חוזרת להיות תמונה (fleet.js)
const AWAY = 150;                 // סירה שלא במקום שלה (בדרך, בחוף אחר, בעבודה)
const LEFT_FAR = 320;             // סירה שהושארה בחוף אחר: איש המעגן מחזיר אותה כשהשחקן רחוק מזה
const TRY_T = 150;                // שניות לניסיון
const TRY_R = 900;                // כמה רחוק מותר בניסיון
const LIFT_T = 4, LIFT_Y = 1.9;   // עבודה: הסירה עולה מהמים
const hyp = Math.hypot;

export default function create() {
  let ctx = null, S = null, shopUi = null, dock = null, fleet = null, tick = 0, loaded = false;
  const call = (id, fn, ...a) => { try { const s = ctx.api(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  const toast = (t, kind = 'info', ms) => call('ui', 'toast', t, { kind, icon: 'anchor', ...(ms ? { ms } : {}) });
  const msg = (t) => call('ui', 'phoneMessage', 'חנות הסירות', t, { app: 'boats' });

  // ---------- הסירות בעולם: mine (הרשומה ב-S), show (למכירה), guest (סירות של מערכת אחרת במעגני האורח) ----------
  const units = new Map(); // key → {key, kind, berth, mdl, vid, glide, lock, rec, spec}
  const guests = new Map();
  let pv = null;           // התצוגה לפני קנייה: {u, t}
  let trial = null;        // {model, vid, t, key, warned}
  let P0 = { x: 0, z: 0 };
  const poseOf = (u) => (u.rec && u.rec.out ? { x: u.rec.out.x, z: u.rec.out.z, heading: u.rec.out.h } : u.out || B.berthPose(u.berth, u.mdl.len));
  const look = (u) => { const r = u.rec || u.spec || {}, lv = r.lv || u.mdl.liv[0]; return { color: lv[0], custom: { stripe: lv[1], up: r.up || { fishing: u.mdl.fish0 } } }; };
  const lockOf = (u) => (u.kind === 'show' ? 'הסירה למכירה. F ← פרטים, ניסיון וקנייה' : u.glide ? 'הסירה בדרך למקום שלה' : u.rec && S.data.job && S.data.job.boat === u.rec.id ? 'המכונאי עובד עליה עכשיו' : (u.spec && u.spec.lock) || null);

  function tune(u) {
    const s = statsOf(u.mdl, (u.rec && u.rec.up) || (u.spec && u.spec.up) || {});
    call('vehicles', 'tuneBoat', u.vid, { v: s.vK, a: s.aK });
  }
  function moor(u, extra) { if (u.vid) call('vehicles', 'moor', u.vid, { ...poseOf(u), lock: lockOf(u), ...(extra || {}) }); }
  function appear(u) {
    if (u.vid) return u.vid;
    const p = u.glide ? u.glide.pose : poseOf(u), l = look(u);
    u.vid = call('vehicles', 'spawn', u.mdl.vtype, p, { driver: 'none', color: l.color, custom: l.custom }) || null;
    if (u.vid) { tune(u); call('vehicles', 'moor', u.vid, { ...p, lock: lockOf(u), ph: fleet ? fleet.ph(u.berth) : undefined }); }
    return u.vid;
  }
  function vanish(u) { if (u.vid) { const v = u.vid; u.vid = null; call('vehicles', 'despawn', v); } }
  function redress(u) { // צבע או שדרוג חדש על הסירה שכבר בעולם
    if (!u.vid) return;
    const l = look(u);
    call('vehicles', 'setCustom', u.vid, l.custom); call('vehicles', 'setColor', u.vid, l.color); tune(u);
  }
  const keyOfVid = (vid) => { if (vid) for (const u of units.values()) if (u.vid === vid) return u; return null; };
  function addMine(rec) { const u = { key: rec.id, kind: 'mine', berth: B.berth(rec.berth), mdl: MOD[rec.model], vid: null, glide: null, rec, spec: null, out: null }; units.set(u.key, u); return u; }
  function rebuild() {
    for (const [k, u] of [...units]) if (u.kind === 'mine') { const vid = u.vid; units.delete(k); if (vid && call('player', 'vehicle') !== vid) call('vehicles', 'despawn', vid); }
    for (const r of S.data.boats) addMine(r);
  }

  function stream() {
    const p = call('player', 'position');
    if (!p || !Number.isFinite(p.x)) return;
    P0 = p;
    let made = 0;
    for (const u of units.values()) {
      if (trial && trial.key === u.key) continue;
      const q = u.glide ? u.glide.pose : poseOf(u), d = hyp(q.x - p.x, q.z - p.z);
      if (u.rec && u.rec.out && d > LEFT_FAR && !(u.vid && call('player', 'vehicle') === u.vid)) { // הושארה בחוף — חוזרת למעגן
        vanish(u); u.rec.out = null;
        msg(`השארת את "${u.rec.name}" בחוף. איש המעגן החזיר אותה למקום ${u.berth.n}.`);
        continue;
      }
      // רכב אמיתי רק כשצריך: סירה למכירה — כשפותחים את התפריט שלה (preview) או מנסים; שלך — כשעומדים לידה, או כשהיא לא במקום
      const loose = !!u.glide || !!(u.rec && u.rec.out) || !!u.out || !!(S.data.job && u.rec && S.data.job.boat === u.rec.id), b = B.boardPose(u.berth), e = hyp(b.x - p.x, b.z - p.z), mine = call('player', 'vehicle') === u.vid;
      if (u.kind === 'show') { if (u.vid && !(pv && pv.u === u) && !mine) vanish(u); }
      else if (!u.vid && (loose ? d < AWAY : e < NEAR || d < NEAR * 0.7)) { if (made < 1 || ctx.sync) { appear(u); made++; } }
      else if (u.vid && !mine && (loose ? d > AWAY + 40 : e > FAR && d > FAR)) vanish(u);
    }
    syncFleet();
  }
  let fleetMade = 0, fleetFull = false;
  // הסירות העוגנות בסצנה: 0 — עוד לא, 1 — מתקמפלות (מוסתרות), 2 — מוצגות. הן נראות מ-800 מ' (fleet.js); מקמפלים מ-1,400 מ' כשהשחקן עומד, ומ-950 מ' בכל מקרה
  let fleetOn = 0, attach = null;
  function showFleet() { if (!fleetOn) call('render', 'add', fleet.root); fleetOn = 2; }
  function warmFleet(R, c) {
    if (fleetOn) return;
    const d = hyp(c.x - 888, c.z - 1050); if (d > 1400) return;
    if (d > 950) { const v = call('player', 'vehicle'), q = v && call('vehicles', 'get', v), p = call('player', 'position') || {}; if (Math.abs((q ? q.speed : p.speed) || 0) > 0.5) return; }
    fleetOn = 1; call('render', 'add', fleet.root);
    Promise.resolve(R.warmObject ? R.warmObject(fleet.root) : true).then(() => { fleetOn = 2; });
  }
  const FL = [];
  function syncFleet(all) {
    const d = hyp(P0.x - 888, P0.z - 1050);
    if (d > 1000 && !all) return; // מצוירות רק עד 800 מ' (fleet.js · SHOWN)
    FL.length = 0;
    for (const u of units.values()) {
      if (u.kind === 'gone' || u.glide || u.out || (u.rec && u.rec.out)) { if (u.kind === 'gone') continue; }
      const l = look(u), gone = !!u.glide || !!u.out || !!(u.rec && u.rec.out);
      FL.push({ key: u.key, mdl: u.mdl, berth: u.berth, color: l.color, custom: l.custom, hidden: gone || !!u.vid });
    }
    const r = fleet.sync(FL, all); fleetMade = r.made; fleetFull = r.ready;
  }

  // ---------- תנועה לבד ----------
  function glideTo(u, legs, done) { u.glide = createGlide(legs, u.mdl.len); u.glideDone = done || null; if (u.vid) call('vehicles', 'moor', u.vid, { ...u.glide.pose, lock: lockOf(u) }); }
  function stepGlides(dt) {
    for (const u of units.values()) {
      if (!u.glide) continue;
      const on = u.glide.step(dt);
      if (u.vid) call('vehicles', 'moor', u.vid, { ...u.glide.pose, lock: 'הסירה בדרך למקום שלה', v: u.glide.speed });
      if (!on) { u.glide = null; const f = u.glideDone; u.glideDone = null; moor(u); if (f) f(); }
    }
  }

  // ---------- קנייה, מכירה, עבודה ----------
  function buy(mid, lv, o = {}) {
    if (trial) endTry('buy');
    preview(null);
    const r = S.buy(mid, lv);
    if (!r.ok) return r;
    const u = addMine(r.boat);
    if (!o.now) glideTo(u, routeIn(u.berth, u.mdl.len), () => { msg(`"${r.boat.name}" הגיעה וקשורה במעגן שלך, במקום ${u.berth.n}. עולים עליה מהמזח עם E.`); });
    appear(u);
    ctx.emit('boats:bought', { id: r.boat.id, model: mid, berth: u.berth.n, price: MOD[mid].price });
    msg(`מזל טוב! "${MOD[mid].name}" שלך. הסקיפר משיט אותה עכשיו מהים אל מקום ${u.berth.n} במעגן שלך, בצד הצפוני של המזח.`);
    return { ok: true, id: r.boat.id, name: r.boat.name, berth: u.berth.n };
  }
  const docked = (u) => !u.glide && !(u.rec && u.rec.out) && !(u.vid && call('player', 'vehicle') === u.vid);
  function sell(id) {
    const u = units.get(id);
    if (!u || u.kind !== 'mine') return { ok: false, reason: 'אין סירה כזו' };
    if (!docked(u)) return { ok: false, reason: 'הסירה צריכה להיות קשורה במקום שלה' };
    const name = u.rec.name, r = S.sell(id);
    if (!r.ok) return r;
    units.delete(id);
    // הסקיפר לוקח אותה: עד שהיא בים — יחידה זמנית
    const g = { ...u, key: 'gone:' + id, kind: 'gone', rec: null, spec: { lv: u.rec.lv, up: u.rec.up } };
    units.set(g.key, g);
    glideTo(g, routeOut(u.berth, u.mdl.len), () => { vanish(g); units.delete(g.key); });
    ctx.emit('boats:sold', { id, model: u.mdl.id, value: r.value });
    msg(`קנינו ממך את "${name}" ב-${S.fmt(r.value)}. הסקיפר שלנו לוקח אותה עכשיו מהמעגן.`);
    return { ok: true, value: r.value };
  }
  function order(id, cat, val) {
    const u = units.get(id);
    if (!u || u.kind !== 'mine') return { ok: false, reason: 'אין סירה כזו' };
    if (!docked(u)) return { ok: false, reason: 'הסירה צריכה להיות קשורה במקום שלה' };
    const r = S.order(id, cat, val);
    if (r.ok) { moor(u); ctx.emit('boats:work', { id, cat, val }); }
    return r;
  }
  let jobOn = true;
  function stepJob(dt) {
    const J = S.data.job;
    if (!J) { if (jobOn) { jobOn = false; dock.setJob(null, 0); } return; }
    jobOn = true;
    const u = units.get(J.boat);
    if (!u) { S.finish(); return; }
    J.t += dt;
    if (!J.applied && J.t >= J.sec * 0.7) { S.apply(); redress(u); moor(u); ctx.emit('boats:upgraded', { id: J.boat, cat: J.cat, val: J.val }); }
    const up = Math.min(1, J.t / LIFT_T, Math.max(0, (J.sec + LIFT_T - J.t) / LIFT_T)), k = up * up * (3 - 2 * up);
    if (u.vid) call('vehicles', 'moor', u.vid, { ...poseOf(u), lock: 'המכונאי עובד עליה עכשיו', lift: k * LIFT_Y });
    dock.setJob(u, k * LIFT_Y);
    if (J.t >= J.sec + LIFT_T) {
      S.finish(); moor(u);
      msg(`"${u.rec.name}" מוכנה במקום ${u.berth.n}: ${J.cat === 'paint' ? 'הצבע והעיצוב החדשים עליה' : UP[J.cat].txt[J.val]}.`);
      ctx.emit('boats:work-done', { id: J.boat, cat: J.cat });
    }
  }

  // ---------- ניסיון ----------
  function tryBoat(mid, lv) {
    const u = units.get('show:' + mid);
    if (!u) return { ok: false, reason: 'אין דגם כזה' };
    if (trial) return { ok: false, reason: 'כבר בניסיון' };
    if (call('player', 'mode') !== 'foot') return { ok: false, reason: 'קודם יורדים מהרכב' };
    if ((call('police', 'wanted') || 0) > 0) return { ok: false, reason: 'לא כשהמשטרה מחפשת אותך' };
    if (!appear(u)) return { ok: false, reason: 'הסירה עוד לא מוכנה' };
    pv = null; call('player', 'cameraCut', null);
    trial = { key: u.key, model: mid, vid: u.vid, t: TRY_T, warned: false };
    call('vehicles', 'moor', u.vid, null);
    if (!call('player', 'enter', u.vid, true)) { trial = null; moor(u); return { ok: false, reason: 'אי אפשר לעלות עכשיו' }; }
    S.data.stats.tried++;
    toast(`ניסיון: "${u.mdl.name}". ${Math.round(TRY_T / 60 * 10) / 10} דקות בים. E ליד המזח — לסיים`, 'ok', 5000);
    ctx.emit('boats:try', { model: mid, vid: u.vid });
    return { ok: true, vid: u.vid, seconds: TRY_T };
  }
  function endTry(why = 'end') {
    if (!trial) return false;
    const t = trial, u = units.get(t.key);
    trial = null;
    if (call('player', 'vehicle') === t.vid) {
      call('ui', 'fade', true, 180);
      const b = B.boardPose(u.berth);
      call('vehicles', 'teleport', t.vid, B.berthPose(u.berth, u.mdl.len));
      call('player', 'exit', true);
      call('player', 'teleport', b.x, b.z, b.heading);
      call('ui', 'fade', false, 260);
    }
    if (u) { u.vid = null; call('vehicles', 'despawn', t.vid); syncFleet(); }
    ctx.emit('boats:try-end', { model: t.model, why });
    if (why === 'time') toast('הניסיון נגמר. הסירה מחכה לך במזח', 'info');
    return true;
  }
  function stepTry(dt) {
    if (!trial) return;
    trial.t -= dt;
    const vid = call('player', 'vehicle');
    if (vid !== trial.vid) { endTry('left'); return; }
    if (trial.t <= 0) { endTry('time'); return; }
    if (tick % 30) return;
    const p = P0 = call('player', 'position') || P0, d = hyp(p.x - 880, p.z - 1050);
    if (d > TRY_R) { toast('זה רחוק מדי לניסיון. חוזרים למזח', 'warn'); endTry('far'); return; }
    if (d > TRY_R * 0.8 && !trial.warned) { trial.warned = true; toast('עוד מעט זה רחוק מדי לניסיון. מסתובבים חזרה', 'warn'); }
  }

  // ---------- שיט בסירה שלך ----------
  const tele = {};
  let lowT = -99, dryT = -99, sail = null; // sail — {id, far}
  const away = () => {
    if (trial || pv || sail || S.data.job || hyp(P0.x - 888, P0.z - 1050) < 800) return false;
    for (const u of units.values()) if (u.vid || u.glide || u.out || (u.rec && u.rec.out)) return false;
    return true;
  };
  function stepSail(dt) {
    if (!sail && tick % 6) return;
    const vid = call('player', 'vehicle'), u = keyOfVid(vid);
    if (!u || !u.rec) { sail = null; return; }
    const r = u.rec, T = call('vehicles', 'telemetryInto', vid, tele) || {}, s = statsOf(u.mdl, r.up);
    if (!sail || sail.id !== r.id) sail = { id: r.id, far: 0 };
    const thr = Math.abs(Number(T.throttle) || 0) || (ctx.input && (ctx.input.down('up') || ctx.input.down('down')) ? 1 : 0);
    if (r.fuel > 0) {
      r.fuel = Math.max(0, r.fuel - (0.06 + 0.94 * Math.min(1, thr)) * s.burn * dt);
      if (r.fuel < s.tank * 0.12 && ctx.clock.t - lowT > 40) { lowT = ctx.clock.t; toast(`מעט דלק ב"${r.name}". מתדלקים בקצה המזח במרינה`, 'warn'); }
      if (r.fuel <= 0) call('vehicles', 'tuneBoat', vid, { v: 0.25, a: 0.05 });
    } else if (ctx.clock.t - dryT > 12) { dryT = ctx.clock.t; toast('המיכל ריק. F — לקרוא לסירת הגרירה', 'warn'); }
    const p = call('player', 'position');
    if (p) sail.far = Math.max(sail.far, hyp(p.x - u.berth.x, p.z - u.berth.edge));
  }
  function tow() { // נגמר הדלק: סירת השירות גוררת למקום (150 ₪ ועוד לפי המרחק, כמו במשחק הקודם)
    const u = keyOfVid(call('player', 'vehicle'));
    if (!u || !u.rec || u.rec.fuel > 0) return false;
    const p = call('player', 'position'), fee = 150 + Math.round(hyp(p.x - u.berth.x, p.z - u.berth.edge) / 4 / 5) * 5;
    call('economy', 'spend', Math.min(fee, call('economy', 'money') || 0), 'boat-tow');
    u.rec.fuel = Math.max(u.rec.fuel, 0.08 * S.tank(u.rec));
    home(u);
    toast(`נגררת למעגן שלך · ₪ ${fee}`, 'ok');
    return true;
  }
  function home(u) {
    const b = B.boardPose(u.berth);
    if (u.rec) u.rec.out = null; else u.out = null;
    call('ui', 'fade', true, 200);
    call('vehicles', 'teleport', u.vid, B.berthPose(u.berth, u.mdl.len));
    call('player', 'exit', true);
    call('player', 'teleport', b.x, b.z, b.heading);
    u.glide = null; u.glideDone = null;
    moor(u); tune(u);
    call('ui', 'fade', false, 300);
  }
  // E בסירה: מתי איש המעגן קושר אותה — ליד המקום שלה ולאט. גם כשהמזח רחוק מכדי לקפוץ אליו (player:exit-blocked)
  const DOCK_R = 55;
  function canDock(u, p) { const q = B.berthPose(u.berth, u.mdl.len); return hyp(p.x - q.x, p.z - q.z) < DOCK_R; }
  function onBlocked(e) {
    if (trial && e.vid === trial.vid) { const p = call('player', 'position'); if (p && hyp(p.x - 888, p.z - 1050) < 70) { e.handled = true; endTry('left'); } return; }
    const u = keyOfVid(e.vid), p = u && call('player', 'position');
    if (!u || !p || u.kind === 'show' || !canDock(u, p)) return;
    e.handled = true;
    if (Math.abs(p.kmh || 0) > 25) { toast('מאטים לפני הקשירה', 'info'); return; }
    home(u);
    toast(`איש המעגן קושר את "${u.rec ? u.rec.name : u.mdl.name}" במקום ${u.berth.n}`, 'ok');
    ctx.emit('boats:moored', { id: u.key, berth: u.berth.n });
  }
  // שורת השיט: דלק · המעגן (כיוון ומרחק — עם מכ״ם, דרגת אלקטרוניקה 2, או כשמתקרבים) · הניסיון
  const ARROW = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
  let hint = false;
  function hud() {
    const vid = call('player', 'vehicle'), u = keyOfVid(vid), p = P0;
    const show = (h) => { if (!!h !== hint) { hint = !!h; call('ui', 'prompt', h || null); } };
    if (!u) { dock.hud(null); show(null); return; }
    const out = [];
    if (trial) out.push([`ניסיון ${Math.floor(trial.t / 60)}:${String(Math.floor(trial.t % 60)).padStart(2, '0')}`, trial.t < 20]);
    if (u.rec) { const f = Math.round((u.rec.fuel / S.tank(u.rec)) * 100); out.push([`דלק ${f}%`, f < 15]); }
    const d = hyp(u.berth.x - p.x, u.berth.edge - p.z), radar = u.rec && u.rec.up.elec >= 2;
    if (trial || radar || d < 700) out.push([`המזח ${ARROW[Math.round((((Math.atan2(u.berth.x - p.x, -(u.berth.edge - p.z)) - (p.heading || 0)) / (Math.PI * 2) + 2) % 1) * 8) % 8]} ${d < 1000 ? Math.round(d / 10) * 10 + ' מ׳' : (d / 1000).toFixed(1) + ' ק״מ'}`]);
    dock.hud(out);
    const near = u.kind !== 'show' && canDock(u, p) && Math.abs(p.kmh || 0) < 25 && !(place && mode() === 'drive');
    show(near && (d > 14 || (sail && sail.far > 30)) ? { keys: ['E'], text: `קשירה במקום ${u.berth.n}`, sub: 'איש המעגן קושר את הסירה', small: true } : null);
  }
  const mode = () => call('player', 'mode');
  // ירדו מסירה: ליד המקום שלה — איש המעגן מושך אותה פנימה; בחוף אחר — היא קשורה שם
  function onExit(vid) {
    if (trial && trial.vid === vid) { endTry('left'); return; }
    const u = keyOfVid(vid);
    if (!u || (u.kind !== 'mine' && u.kind !== 'guest')) return;
    const v = call('vehicles', 'get', vid);
    if (!v) return;
    if (sail && sail.far > 150) S.data.stats.trips++;
    sail = null;
    const out = { x: v.x, z: v.z, h: v.heading }, q = B.berthPose(u.berth, u.mdl.len), d = hyp(v.x - q.x, v.z - q.z);
    if (d < 75) {
      if (u.rec) u.rec.out = null; else u.out = null;
      glideTo(u, routeHome(out, u.berth, u.mdl.len));
      // ירד לחוף שממול או לאצבע רחוקה — עומד על המזח, ליד המקום שלו
      { const b = B.boardPose(u.berth), p = call('player', 'position'); if (p && hyp(p.x - b.x, p.z - b.z) > 13) { call('ui', 'fade', true, 160); call('player', 'teleport', b.x, b.z, b.heading); call('ui', 'fade', false, 260); } }
      toast(`איש המעגן קושר את "${u.rec ? u.rec.name : u.mdl.name}" במקום ${u.berth.n}`, 'ok');
      ctx.emit('boats:moored', { id: u.key, berth: u.berth.n });
    } else {
      if (u.rec) u.rec.out = out; else u.out = { x: out.x, z: out.z, heading: out.h };
      call('vehicles', 'moor', vid, { x: out.x, z: out.z, heading: out.h });
    }
  }
  function onEnter(vid) {
    const u = keyOfVid(vid);
    if (!u) return;
    if (u.rec) { u.rec.out = null; tune(u); if (u.rec.fuel <= 0) call('vehicles', 'tuneBoat', vid, { v: 0.25, a: 0.05 }); ctx.emit('boats:sail', { id: u.key, model: u.mdl.id, vid }); }
  }

  // ---------- F: הדלפק, סירה למכירה, המעגנים, הדלק ----------
  let nextView = null; // מה האפליקציה תציג כשתיפתח
  const phone = (view, id) => { nextView = { view, arg: id || null }; call('ui', 'openPhone', 'boats'); return true; };
  // על המזח קונים במסך הקנייה הגדול (shop.js); הסירות שלך, הסתכלות על סירה אמיתית ומרחוק — באפליקציה
  const open = (view, id) => ((view === 'shop' || view === 'model') && shopUi && atPier() && mode() === 'foot' ? shopUi.open(view === 'model' ? id : null) || phone(view, id) : phone(view, id));
  const atPier = () => P0.x > B.PIER.x0 - 12 && P0.x < B.PIER.x1 + 14 && Math.abs(P0.z - 1050) < 22;

  // ---------- תצוגה לפני קנייה: המצלמה סביב הסירה האמיתית במזח, והצבע שבוחרים מופיע עליה מיד ----------
  function preview(key, lv, design) {
    const u = key ? units.get(key) : null;
    if (pv && (!u || pv.u !== u)) { if (pv.u.vid) redress(pv.u); const o = pv.u; pv = null; if (o.kind === 'show' && !(trial && trial.key === o.key)) vanish(o); syncFleet(); if (!u) { call('player', 'cameraCut', null); return true; } }
    if (!u || !atPier() || u.glide || !appear(u)) return false;
    syncFleet();
    const o = look(u);
    if (lv) { o.color = lv[0]; o.custom = { stripe: lv[1], up: { ...o.custom.up, ...(design == null ? {} : { design }) } }; }
    call('vehicles', 'setCustom', u.vid, o.custom); call('vehicles', 'setColor', u.vid, o.color);
    if (!pv) { pv = { u, t: 0 }; camPv(0, true); }
    return true;
  }
  function camPv(dt, first) {
    pv.t += dt;
    const u = pv.u, L = u.mdl.len, p = B.berthPose(u.berth, L), base = u.berth.heading, a = base + 0.55 + Math.sin(pv.t * 0.22) * 0.5;
    const d = 3.4 + L * 0.95, y = 1.5 + L * 0.2, fx = Math.sin(a), fz = -Math.cos(a), x = p.x + fx * d, z = p.z + fz * d;
    // הטלפון תופס את הצד הימני של המסך: מסתכלים קצת ימינה מהסירה, והיא נמצאת במרכז החלק הפנוי
    const rx = -fz * -1, rz = fx * -1, k = d * 0.3, lx = p.x + rx * k, lz = p.z + rz * k, ly = 0.7 + L * 0.05;
    if (first) call('player', 'cameraCut', { x, y, z, lx, ly, lz, fov: 48, duration: 3600, then: 'hold', blend: 0.6 });
    else call('player', 'cameraMove', x, y, z, lx, ly, lz);
  }
  let place = null, onText = '';
  // "E — לעלות" ליד הסירה שלך, יחד עם ה-F של המעגן (כמו בסירות החונות — moored.js)
  function aboard(t) { if (t === onText) return; onText = t; call('ui', 'prompt', t ? { keys: ['E'], text: t, soft: true } : null); }
  function setPlace() {
    const mode = call('player', 'mode'), p = P0;
    let pl = null;
    if (mode === 'foot' && p.x > B.PIER.x0 - 25 && p.x < B.PIER.x1 + 25 && Math.abs(p.z - 1050) < 40) {
      let bd = 1e9;
      const near = (x, z, r, o, k = 0) => { const d = hyp(p.x - x, p.z - z); if (d < r && d - k < bd) { bd = d - k; pl = o; } }; // k — הסירה שלך קודמת לסירה למכירה שממולה
      for (const u of units.values()) {
        if (u.kind === 'show' && !trial) { const b = B.boardPose(u.berth); near(b.x, b.z, 4.2, { id: u.key, name: `לקנות: ${u.mdl.name}`, sub: `${S.fmt(u.mdl.price)} · אפשר גם לנסות בחינם`, view: 'model', arg: u.mdl.id }); }
        if (u.kind === 'mine') { const b = B.boardPose(u.berth); near(b.x, b.z, 4.2, { id: 'my:' + u.key, name: `הסירה שלך: ${u.rec.name}`, sub: u.glide ? 'הסקיפר מביא אותה לכאן עכשיו. עוד רגע' : 'דלק, שדרוגים, צבע ומכירה', view: 'mine', arg: u.key, unit: u }, 2.5); }
      }
      near(B.DESK.x, B.DESK.z, 4.5, { id: 'desk', name: 'חנות הסירות', sub: `${MODELS.length} דגמים, והמעגן שלך`, view: 'shop' });
    } else if (mode === 'drive') {
      const u = keyOfVid(call('player', 'vehicle'));
      if (u && u.rec) {
        if (u.rec.fuel <= 0) pl = { id: 'tow', name: 'סירת הגרירה', sub: 'גוררת אותך למעגן שלך', x: p.x, z: p.z, fn: tow };
        else if (hyp(p.x - B.FUEL.x, p.z - B.FUEL.z) < B.FUEL.r + u.mdl.len / 2 && S.fuelCost(u.rec) > 0) pl = { id: 'fuel', name: 'תדלוק', sub: `מיכל מלא · ${S.fmt(S.fuelCost(u.rec))}`, fn: () => { const r = S.refuel(u.key); if (r.ok) { tune(u); toast(`${r.full ? 'המיכל מלא' : r.liters + ' ליטר'} · ₪ ${r.cost}`, 'ok'); } else toast(r.reason, 'warn'); return true; } };
      }
    }
    // קשורה בחוף אחר: גם שם כתוב איך חוזרים אליה
    let far = null; if (!pl && mode === 'foot') for (const u of units.values()) if (u.kind === 'mine' && u.rec.out && hyp(p.x - u.rec.out.x, p.z - u.rec.out.z) < Math.max(13, u.mdl.len / 2 + 2.6)) far = u; // 13 — כמו player.boatBeside
    { const u = far || (pl && pl.unit), lk = u && !u.glide && u.vid ? call('vehicles', 'moored', u.vid) : null; aboard(!lk ? '' : lk.lock ? 'לעלות (קודם צריך רישיון סירה)' : `לעלות על "${u.rec.name}"`); }
    if ((pl && pl.id + pl.sub) === (place && place.id + place.sub)) return;
    if (pl && !place) call('ui', 'preloadShop'); // הציורים של מסך הקנייה
    if (place) call('ui', 'removePlace', 'boats');
    place = pl;
    if (pl) call('ui', 'addPlace', { id: 'boats', name: pl.name, sub: pl.sub, x: p.x, z: p.z, r: 60, app: ['boats'], open: pl.fn || (() => open(pl.view, pl.arg)) });
  }

  const pubOwned = (u) => { const r = u.rec, s = statsOf(u.mdl, r.up); return { id: r.id, model: r.model, name: r.name, berth: r.berth, lv: r.lv.slice(), up: { ...r.up }, fuel: Math.round(r.fuel), tank: s.tank, stats: s, value: S.value(r), fuelCost: S.fuelCost(r), vid: u.vid, at: u.glide ? 'way' : S.data.job && S.data.job.boat === r.id ? 'work' : r.out ? 'out' : u.vid && call('player', 'vehicle') === u.vid ? 'sail' : 'berth' }; };

  const mv = [];
  const api = {
    // ---- הנתונים (catalog.js / berths.js — אפשר גם לייבא ישר) ----
    models: () => MODELS, model: modelOf, berths: () => B.BERTHS.map((b) => ({ ...b, boat: [...units.values()].filter((u) => u.berth === b && u.kind !== 'gone').map((u) => u.key)[0] || null })), show: () => B.SHOW, pier: () => ({ ...B.PIER, gate: B.GATE, desk: B.DESK, fuel: B.FUEL }),
    // ---- הסירות של השחקן ----
    leftHere: (vid) => { const u = keyOfVid(vid); return !!(u && u.kind === 'mine' && u.rec.out); }, // הושארה בחוף, לא במעגן
    owned: () => [...units.values()].filter((u) => u.kind === 'mine').map(pubOwned),
    boat: (id) => { const u = units.get(id); return u && u.kind === 'mine' ? pubOwned(u) : null; },
    boatOf: (vid) => { const u = keyOfVid(vid); return u ? { id: u.key, kind: u.kind, model: u.mdl.id, name: u.rec ? u.rec.name : (u.spec && u.spec.name) || u.mdl.name } : null; }, // vid → הסירה, או null
    vehicleOf: (id) => { const u = units.get(id); return u ? u.vid : null; },
    buy, sell, order, job: () => (S.data.job ? { ...S.data.job } : null),
    rename: (id, n) => S.rename(id, n), refuel: (id) => { const r = S.refuel(id), u = units.get(id); if (r.ok && u) tune(u); return r; },
    fuel: (id) => { const b = S.byId(id); return b ? { liters: b.fuel, tank: S.tank(b), cost: S.fuelCost(b) } : null; },
    can: (mid) => S.canBuy(mid), canOrder: (id, c, v) => S.canOrder(id, c, v),
    tryBoat, endTry, trying: () => (trial ? { ...trial } : null),
    drain: () => { const u = ctx.test && keyOfVid(call('player', 'vehicle')); if (u && u.rec) u.rec.fuel = 0; return !!u; }, // רק בבדיקות
    hurry: (sec) => { if (!ctx.test) return false; for (let t = 0; t < sec; t += 0.05) { stepGlides(0.05); stepJob(0.05); } return true; }, // רק בבדיקות: הסקיפר והמכונאי בהילוך מהיר, בלי העולם
    hurryTry: (left) => { if (ctx.test && trial) trial.t = left; return !!trial; },
    // ---- למערכות אחרות ----
    // gear(vid) — ציוד הדיג והאלקטרוניקה שעל הסירה (מכונות 84–87): {rods, tools, weights, elec, model, seats} או null
    gear: (vid) => { const u = keyOfVid(vid); if (!u) return null; const up = (u.rec && u.rec.up) || (u.spec && u.spec.up) || { fishing: u.mdl.fish0 }; return { ...FGEAR[up.fishing || 0], elec: up.elec || 0, model: u.mdl.id, seats: u.mdl.seats }; },
    // spawn(modelId|vtype, pose, {lv:[גוף, פס], up, driver, moor}) → vid — סירה חופשית, של מי שקרא (הוא גם מפנה אותה: vehicles.despawn)
    spawn(id, pose, o = {}) {
      const m = modelOf(id);
      if (!m) return null;
      const lv = o.lv || m.liv[0], vid = call('vehicles', 'spawn', m.vtype, pose, { driver: o.driver || 'none', color: lv[0], custom: { stripe: lv[1], up: o.up || { fishing: m.fish0 } } });
      if (vid) { const s = statsOf(m, o.up || {}); call('vehicles', 'tuneBoat', vid, { v: s.vK, a: s.aK }); if (o.moor) call('vehicles', 'moor', vid, { x: pose.x, z: pose.z, heading: pose.heading || 0, lock: o.lock || null }); }
      return vid;
    },
    // guest(n: 1|2, {model, lv, up, name, lock}) — סירה קבועה במעגן אורח (הסירות להשכרה): נולדת ונעלמת לפי המרחק, חוזרת לבד למקום.
    // lock — טקסט שרואים ב-E כשאסור לעלות (למשל לפני ששילמו); null — מותר. קריאה שנייה מעדכנת. vehicleOf('guest1') → vid
    guest(n, spec) {
      const key = 'guest' + n, b = B.berth(key), m = spec && modelOf(spec.model);
      if (!b || !m) return false;
      let u = units.get(key);
      if (u && u.mdl !== m) { vanish(u); units.delete(key); u = null; }
      if (!u) { u = { key, kind: 'guest', berth: b, mdl: m, vid: null, glide: null, rec: null, spec, out: null }; units.set(key, u); }
      u.spec = { ...spec }; guests.set(key, u.spec);
      if (u.vid) { redress(u); if (call('vehicles', 'moored', u.vid)) moor(u); }
      return key;
    },
    release(n) { const u = units.get('guest' + n); if (!u) return false; vanish(u); units.delete(u.key); guests.delete(u.key); return true; },
    // calm(x, z) — המים של המרינה (עד 5 קשר, בלי דיג)
    // moving() — סירות ששטות לבד עכשיו (לשובל — traffic/transit.js)
    moving: () => { mv.length = 0; for (const u of units.values()) if (u.glide && u.vid && u.glide.speed > 0.5) mv.push({ id: u.vid, x: u.glide.pose.x, z: u.glide.pose.z, h: u.glide.pose.heading, v: u.glide.speed, L: u.mdl.len, B: u.mdl.beam }); return mv; },
    calm: (x, z) => x > 775 && x < 936 && z > 1000 && z < 1240,
    dock: (id) => { const u = units.get(id); if (!u || !u.vid || call('player', 'vehicle') !== u.vid) return false; home(u); return true; }, // לקשור מיד במקום (משימות)
    helmPlace: () => !!place && mode() === 'drive', // F בהגה תפוס: גרירה או תדלוק (הצלילה מפנה את המקום)
    placeNear: () => !!place && mode() === 'foot', // F עכשיו שייך לסירה שלידו או לדלפק (הדיג החופשי על המזח מפנה את המקום)
    preview, atPier, takeView: () => { const v = nextView; nextView = null; return v; },
    catalog: () => ({ types: TYPES, up: UP, hulls: HULLS, stripes: STRIPES, designs: DESIGNS, classes: CLASS_HE, names: { ...EXTRA_NAMES, ...Object.fromEntries([...STRIPES, ...HULLS]) } }),
    statsOf: (id, up) => { const m = modelOf(id); return m ? statsOf(m, up || { fishing: m.fish0 }) : null; }, upMax: (id, c) => upMax(modelOf(id), c), upPrice: (id, c, l) => upPrice(modelOf(id), c, l),
    openShop: (model) => open(model ? 'model' : 'shop', model), openBerth: (id) => open(id ? 'mine' : 'berth', id),
    info: () => ({ units: [...units.values()].map((u) => ({ key: u.key, kind: u.kind, vid: u.vid, glide: !!u.glide, berth: u.berth.n })), job: S.data.job, trial, stats: { ...S.data.stats }, dock: dock ? { ...dock.info(), fleet: fleet.info() } : null, classes: CLASS_HE }),
  };

  return {
    id: 'boats', needs: ['vehicles', 'player', 'economy'], api,
    async init(c) {
      ctx = c;
      S = createState({ money: () => call('economy', 'money') || 0, spend: (n, r) => call('economy', 'spend', n, r) === true, earn: (n, r) => call('economy', 'add', n, r) });
      for (const b of B.SHOW) units.set(b.id, { key: b.id, kind: 'show', berth: b, mdl: MOD[b.model], vid: null, glide: null, rec: null, spec: null, out: null });
      shopUi = createBoatShop(ctx, { call, toast, can: (id) => S.canBuy(id), buy, tryBoat, owned: () => S.data.boats, look: (id) => phone('model', id), mine: () => phone('berth') });
      ctx.on('player:exit-vehicle', (e) => { if (e) onExit(e.vid); });
      ctx.on('player:exit-blocked', (e) => { if (e) onBlocked(e); });
      ctx.on('player:enter-vehicle', (e) => { if (e) onEnter(e.vid); });
      ctx.on('vehicle:despawned', (e) => { const u = e && keyOfVid(e.vid); if (u) { u.vid = null; if (trial && trial.vid === e.vid) trial = null; } });
      // המזחים, האצבעות ושובר הגלים — קיר לסירות (קודם סירה עברה דרך מזח). רכב על הסיפון גבוה מזה ולא נוגע
      const W = call('world', 'data') || {};
      for (const a of W.areas || []) if ((a.kind === 'pier' || a.kind === 'breakwater') && a.poly) call('vehicles', 'addStatic', a.poly, 4.2, 'dock:' + a.id, -3);
      B.FINGERS.forEach((f, i) => call('vehicles', 'addStatic', [[f.x0, f.z0], [f.x1, f.z0], [f.x1, f.z1], [f.x0, f.z1]], 4, 'dock:finger' + i, -3));
      dock = createDock(ctx, { call }); fleet = createFleet({ call });
      attach = () => { dock.attach(); call('render', 'add', fleet.root); }; attach(); // גם כשרחוקים (מוסתר, fleet.js): התוכניות נבנות במסך הטעינה ולא בתחילת נסיעה
      ctx.on('core:system-fallback', (e) => { if (e.id === 'render') attach(); });
      loaded = true;
    },
    update(dt) {
      if (!loaded) return;
      tick++;
      stepGlides(dt); stepJob(dt); stepTry(dt); stepSail(dt);
      if (pv) { if (!pv.u.vid || pv.t > 600) preview(null); else camPv(dt, false); }
      if (tick % 60 === 0 && S.data.job) ctx.emit('boats:tick', {});
      // רחוק מהמרינה, ובלי עבודה, ניסיון או סירה שלו בחוץ: פעם בשנייה וחצי
      if (tick % 12 === 0 && (tick % 96 === 0 || !away())) { stream(); setPlace(); hud(); }
      else if (!fleetFull && tick % 3 === 0 && hyp(P0.x - 888, P0.z - 1050) < 900) syncFleet(); // הגיעו מהר (F4): הסירות משלימות תוך שנייה, אחת בכל פעם
      if (tick % 10 === 5) dock.people(P0, S.data.job ? units.get(S.data.job.boat) : null);
    },
    // מתחילים ליד המרינה — הגאומטריה והתוכנית במסך הטעינה. רחוק — לא מעכבים את התפריט: warmFleet, כשמתקרבים
    prewarm() { P0 = call('player', 'position') || P0; if ((ctx.sync ?? ctx.test) || hyp(P0.x - 888, P0.z - 1050) < 950) { showFleet(); syncFleet(true); fleet.frame(null); } return null; },
    frame(alpha, real) { if (!dock) return; dock.frame(alpha, real); const R = ctx.api('render'), c = R && R.camera(); if (c) { if (fleetOn < 2) warmFleet(R, c.position); else { fleet.frame(c, fleetMade); fleetMade = 0; } } },
    save: () => (S ? S.save() : {}),
    load(s) {
      if (trial) trial = null;
      S.load(s);
      rebuild();
      // השחקן נטען בתוך סירה שלו (player.load כבר יצר את הרכב): הרכב הזה הוא הסירה
      const vid = call('player', 'vehicle'), v = vid && call('vehicles', 'get', vid);
      if (v) adopt(vid, v);
    },
    snapshot: () => ({ owned: S.data.boats.map((b) => `${b.model}@${b.berth}`), job: S.data.job ? S.data.job.cat : null, trial: trial ? trial.model : null, near: [...units.values()].filter((u) => u.vid).length }),
    dispose() { for (const u of units.values()) vanish(u); units.clear(); if (dock) dock.dispose(); if (fleet) { call('render', 'remove', fleet.root); fleet.dispose(); } if (place) call('ui', 'removePlace', 'boats'); },
  };

  function adopt(vid, v) {
    const c = [...units.values()].filter((u) => u.kind === 'mine' && u.mdl.vtype === v.type);
    if (!c.length) return false;
    const u = c.find((q) => q.rec.sail) || c[0];
    u.vid = vid; u.rec.out = null;
    redress(u);
    return true;
  }
}
