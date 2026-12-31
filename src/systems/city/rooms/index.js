// ערכת החדרים — הפנים של כל המבנים בעיר (r4-inside-kit). קובץ קטן שנטען עם העיר: רשימת המבנים, הכניסות מבחוץ, הליכה דרך הדלת (בלי כפתור), מעבר קצר, יציאה ושמירה.
// כל השאר (הערכה, והקובץ של כל מבנה) נטען רק בכניסה הראשונה. להוספת מבנה: docs/v2/rooms_kit.md — קובץ ‎<שם>.place.js וקובץ ‎<שם>.js.
import { showOverlay } from '../../../core/interior_overlay.js';
import { drawEntrance, createLeaves } from './entrance.js';
import { walkDoor, policeShut, doorGoal, sweepDoors } from '../../../core/walkdoor.js';
import { seeThrough } from '../../../shared/see_through.js';
import { driving, arrive, enterSay } from '../../../core/interior_loader.js';
import { createViews } from './kit_view.js';

const BIZ = Object.values(import.meta.glob('./biz_props.js', { eager: true }))[0] || null; // הדירות והמשרדים למכירה — רק כשמערכת הנכסים קיימת
const PLACES = import.meta.glob('./*.place.js', { eager: true });
const MODS = import.meta.glob(['./*.js', '!./*.place.js', '!./kit*.js', '!./index.js', '!./entrance*.js', '!./highdeck.js', '!./upstairs.js', '!./roofs.js', '!./*.deck.js', '!./*_exterior.js', '!./*_plan.js', '!./express_*.js', '!./shuls_crowd.js']);

export function withRooms(lm, { world, env, ctx }) {
  // הפתח השקוף של דלת, מבחוץ (המידות של entrance.js / entrance_civic.js): רוחב, גובה, מרחק מהקיר. null — אין מה לראות דרכה
  const SEE = seeThrough(ctx);
  const seeOf = (d) => d.see || (d.bare || d.hidden || d.dark || d.draw === false || d.kind === 'garage' ? null : { w: d.w || (d.kind === 'bay' ? 9 : d.kind === 'plain' ? 2 : 4.4), h: d.kind === 'bay' ? 3.6 : 2.7, o: 0.128 });
  const A = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = A(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  const toast = (t, icon = 'info', ms = 3400) => call('ui', 'toast', t, { icon, ms });
  const places = [], mem = {}, hooks = []; let state = 'out', T = null, cur = null, lastErr = null, enterMs = 0; const _p = {};
  const help = { building: (poi) => (world.buildings || []).find((b) => b.poi === poi) || null, poi: (id) => (world.poi || []).find((p) => p.id === id) || null, H: env.H, world, env, edgeDoor, ctx };
  // (r7) camWall: החזית המצוירת בולטת מקיר ההתנגשות של הבניין. בלי זה המצלמה שמאחורי יוסף עומדת ביציאה בין שני הקירות, והמסך אטום.
  // רק לקרן של המצלמה (city.raycast) — לא קופסת התנגשות
  const camWall = (p, d) => {
    if (!env.addColliderTris || !Number.isFinite(d.wx)) return;
    const o = 0.12, x = d.wx + d.nx * o, z = d.wz + d.nz * o, w = (d.w || 4) / 2 + 2.5, y = env.H(d.x, d.z), a = [x - d.nz * w, z + d.nx * w], b = [x + d.nz * w, z - d.nx * w], y0 = y - 1, y1 = y + 6;
    env.addColliderTris([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y0, a[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]].flat(), 'cam-' + p.id);
  };
  for (const f in PLACES) {
    try {
      const def = PLACES[f].default, list = typeof def === 'function' ? def(help) : def;
      for (const p of [].concat(list || [])) { if (!p || !p.doors || !p.doors.length) continue; p.ctx = ctx; p.file = './' + (p.file || p.id) + '.js'; if (!MODS[p.file]) { ctx.warn('חדרים: אין קובץ ' + p.file); continue; } for (const d of p.doors) { d.halfW = d.halfW || (d.pass || (d.kind === 'bay' && d.w ? d.w - 0.2 : 0) || Math.max(1.3, Math.min((d.w || 4.4) * 0.54, 4.4))) / 2; if (d.draw !== false) { try { drawEntrance(env, p, d); } catch (e) { ctx.warn('חדרים — כניסה ' + p.id + ': ' + (e && e.message)); } } if (d.camWall) camWall(p, d); } places.push(p); p.memId = p.memId || p.id; mem[p.memId] = mem[p.memId] || {}; }
    } catch (e) { ctx.warn('חדרים: ' + f + ' — ' + (e && e.message)); }
  }

  // מקום קל (lobby.place.js) ליד דלת של מבנה גדול — הדלת הגדולה קודמת
  { const big = places.filter((p) => !p.light).flatMap((p) => p.doors.map((d) => [d.wx ?? d.x, d.wz ?? d.z])); for (let i = places.length - 1; i >= 0; i--) { const p = places[i]; if (p.light && big.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 14)) places.splice(i, 1); } }
  // הקומות שמעל הלובי (upstairs.js): מקום קל שנוצר רק כשהמעלית עולה אליו. לא ברשימת המקומות, ולא נסרק בכל צעד
  let loft = null; const find = (id) => places.find((p) => p.id === id) || (loft && loft.id === id ? loft : (() => { const q = /^up_(\d+)_/.exec(id), base = q && places.find((p) => p.id === 'lobby_' + q[1]), p = base && base.up && base.up(id); if (!p) return null; p.ctx = ctx; p.file = './' + p.file + '.js'; mem[p.memId] = mem[p.memId] || {}; return (loft = p); })());
  const loadKit = () => import('./kit_run.js');
  // המבנה נבנה ברקע כשמתקרבים (25 מ'), בצעדים של ~4 מ"ש בין פריימים, ונשאר בזיכרון ליציאה וכניסה הבאה (המבנה האחרון בלבד)
  let made = null;
  const SYNC = ctx.sync ?? ctx.test; // בבדיקות דטרמיניסטיות: רק לפי הדלת, בלי בנייה מוקדמת
  const breathe = () => new Promise((r) => { const f = typeof requestAnimationFrame === 'function' && !SYNC ? requestAnimationFrame : (g) => setTimeout(g, 0); f(() => setTimeout(r, 0)); });
  function prepare(pl) {
    const quality = call('render', 'quality') === 'low' ? 'low' : 'high';
    const variant = pl.variant ? String(pl.variant()) : ''; if (made && made.id === pl.id && made.quality === quality && made.variant === variant) return made;
    if (made) { const old = made; old.dead = true; old.p.then((w) => w && w.dispose()).catch(() => {}); }
    const m = (made = { id: pl.id, quality, variant, fast: false, W: null, dead: false, p: null });
    m.p = (async () => {
      const [run, mod] = await Promise.all([loadKit(), MODS[pl.file]()]), quick = run.slicer(16); let t = performance.now();
      const pause = async () => { if (m.dead) throw new Error('בוטל'); if (m.fast) return quick();
        // בנסיעה הבנייה עומדת (כמו ב-interior_loader): ממשיכים ברגל, או כשהרכב עומד
        while (!SYNC && !m.fast && driving(ctx)) { await new Promise((r) => setTimeout(r, 200)); if (m.dead) throw new Error('בוטל'); t = 0; }
        if (performance.now() - t > 4) { await breathe(); t = performance.now(); } };
      const B = { ...(typeof mod.default === 'function' ? mod.default(pl) : mod.default) }; B.id = pl.id;
      m.W = await run.prepareBuilding({ ctx, B, quality, pause });
      // עוד ברקע: המראות של הדמויות (הרשימה כמו בכניסה; R חלקי — מה שתלוי בו פשוט ייבנה בכניסה)
      if (!m.fast) (async () => { try { const defs = typeof B.people === 'function' ? B.people({ api: A, call, mem: mem[pl.memId], B, plan: m.W.plan, tod: () => 12, storey: () => 0, room: () => null, quality }) : B.people; await run.warmLooks(ctx, (defs || []).filter((d) => !(d.extra && quality === 'low')), async () => { do { if (m.fast || m.dead) throw 0; await breathe(); } while (driving(ctx)); }); } catch { /* */ } })();
      // מבחוץ רואים את החדר עצמו מבעד לדלת
      if (!SEE.off) run.lookIn({ ctx, W: m.W, pl, SEE, alive: () => made === m && !m.dead && state === 'out', view: seeOf }).catch((e) => ctx.warn('חדרים — הפנים מבחוץ: ' + (e && e.message)));
      return m.W;
    })(); m.p.catch(() => { if (made === m) made = null; });
    return m;
  }
  const preload = (pl) => { if (state !== 'out') return; const id = lm.keeper ? lm.keeper.swap(pl.id) : pl.id; prepare(id === pl.id ? pl : places.find((p) => p.id === id) || pl); };
  // כוכבי משטרה נועלים כל מבנה, חוץ מתחנת המשטרה (wantedOk) ומהמבנה שהמשימה הפעילה שולחת אליו: בלי זה השחקן עומד מול דלת נעולה וההוראה אומרת "היכנס"
  // (הכלל המשותף: core/walkdoor.js · policeShut)
  const spots = (pl) => (pl.spots ||= pl.doors.map((d) => ({ x: d.ox ?? d.x, z: d.oz ?? d.z }))), hunted = (pl) => !pl.wantedOk && !!policeShut(ctx, spots(pl));
  // מתקרבים לאזור של מבנה עם פנים (120 מ') — האטלס המשותף נבנה בשקט, פעם אחת
  let warmed = false; const warmAtlas = () => { warmed = true; loadKit().then((r) => { let t = performance.now(); return r.warm(async () => { if (performance.now() - t > 4) { await breathe(); t = performance.now(); } }); }).catch(() => {}); };
  // המעבר: החשכה קצרה (0.15 שנ'); רק אם הבנייה נמשכת — שם המקום ופס התקדמות
  function transition(pl, sub, now) { // now — חושך מיד (מעבר במעלית ממקום למקום: בלי הבזק של הרחוב)
    if (typeof document === 'undefined') return { progress() {}, close() {} };
    const v = document.createElement('div'); v.dataset.roomsVeil = '1'; v.style.cssText = 'position:fixed;inset:0;z-index:53;background:#0a1016;opacity:0;transition:opacity .13s linear;pointer-events:none'; if (now) v.style.opacity = '1'; document.body.appendChild(v); void v.offsetWidth; v.style.opacity = '1';
    let ov = null, p = 0.06, done = false; const t = setTimeout(() => { if (!done) { ov = showOverlay(pl.name, sub, p, { row: pl.row || [], icon: pl.icon || '●', bg: pl.bg || 'radial-gradient(ellipse at 50% 40%,#23506b 0%,#10283a 55%,#07141e 100%)' }); } }, 420);
    return { progress(x) { p = x; if (ov) ov.progress(x); }, close() { if (done) return; done = true; clearTimeout(t); if (ov) ov.close(0); v.style.opacity = '0'; setTimeout(() => v.remove(), 180); } };
  }
  // יוסף הועבר למקום אחר (קפיצה במפה, משימה) או שנטענה שמירה בזמן שהוא בפנים: סוגרים את הפנים בלי להזיז אותו
  let quiet = false; const anchorP = { x: 0, z: 0 };
  // כניסה שיוסף כבר לא לידה (הועבר למקום אחר, נטענה שמירה) מתבטלת מיד, ולא נועלת את שאר הדלתות עד שהפנים נטענים. gen — מה שעוד נטען יודע שהוא ישן;
  // opening — הפנים הישנים נסגרים לפני שנבנים חדשים. (m18: הכניסה למגה־מוטורס מ-m09 חסמה את מחסן 228)
  const AWAY = 15; let gen = 0, veil = null, opening = null;
  function cancelEntry() { gen++; const v = veil; veil = null; state = 'out'; cur = null; if (v) v.close(0); call('player', 'setControlEnabled', true); }
  const strayed = () => { if (!cur || cur.keep) return false; const q = outAt(), d = cur.door; return !!q && Math.hypot(q.x - (d.ox ?? d.x), q.z - (d.oz ?? d.z)) > AWAY; };
  function abandon() { if (state === 'entering') { cancelEntry(); return true; } if (!T) return false; quiet = true; try { T.close(T.R.doorId); } finally { quiet = false; } return true; }
  const outAt = () => { const P = A('player'); return P && P.position ? P.position() : null; };
  ctx.on('core:loaded', () => { abandon(); });
  const busyF = () => { try { const a = A('missions').active(); return !!a && (!!a.scene || /(^|\()F\b/.test(a.objective || '')); } catch { return false; } }; // המשימה מחכה ל-F ליד הדלת (להניח ארגז)
  async function enter(id, o = {}) {
    if (state !== 'out' && strayed()) abandon();
    if (state !== 'out') return false;
    if (lm.keeper) { const k = lm.keeper.swap(id); if (k !== id) { id = k; o = { ...o, storey: undefined }; } } /* הקומה נקבעת לפי החדר: שם יש יותר קומות */ // בלילה של "שומר האור" המגדלור הוא rooms/keepernight.js
    const pl = find(id); if (!pl) return false;
    if (!o.force && hunted(pl)) { toast('לא עכשיו — המשטרה מחפשת אותך', 'badge'); return false; }
    const door = pl.doors.find((d) => d.id === o.door) || pl.doors[0], to = o.room || o.at ? { room: o.room, at: o.at, yaw: o.yaw, storey: o.storey } : { ...(door.to || {}), fromDoor: door.id };
    if (!pl.wantedOk && (call('police', 'wanted') || 0) > 0) call('police', 'clear', 'hidden'); // נכנסו ליעד של המשימה באמצע מרדף: הניידות איבדו אותו
    const my = ++gen; state = 'entering'; const t0 = performance.now(); cur = { pl, door, keep: !!o.keep };
    if (call('player', 'mode') === 'drive') call('player', 'exit');
    if (!o.keep) call('player', 'teleport', door.ox ?? door.x, door.oz ?? door.z, door.heading || 0, door.land ? door.y : undefined); call('player', 'setControlEnabled', false);
    const ov = veil = transition(pl, o.sub || pl.sub || 'נכנסים…', o.now);
    try {
      await new Promise((r) => setTimeout(r, 150)); const sy = Number.isFinite(door.y) ? door.y : env.H(door.ox ?? door.x, door.oz ?? door.z); if (!pl.live && !pl.noStreet && !pl.aloft) await SEE.street({ x: door.lx, y: sy, z: door.lz, nx: door.nx, nz: door.nz, photoAt: door.photoAt }); const shot = pl.views ? await VIEWS.shoot(pl).catch((e) => { ctx.warn('חדרים — הנוף: ' + (e && e.message)); return null; }) : null; call('render', 'setInterior', 8); // מאחורי ההחשכה מפסיקים לצייר את העיר: כל הזמן הולך לבנייה (kit_run.js: ROOMS_LAYER)
      await arrive(Promise.all([loadKit(), MODS[pl.file]()])); // קובץ שנתקע ברשת לא נועל את יוסף מאחורי ההחשכה
      if (opening) await opening; if (my !== gen) return false;
      const m = prepare(pl); m.fast = true; const [run, W] = await Promise.all([loadKit(), m.p]); if (my !== gen) return false; VIEWS.apply(W, shot);
      let late = false; const op = run.openBuilding({ ctx, world, W, pl, origin: { x: pl.x, y: pl.y, z: pl.z }, to, mem: mem[pl.memId], progress: (v) => ov.progress(v), onExit: (id) => { if (!late) left(id); } });
      const wait = op.then((t) => { if (my !== gen) { late = true; t.close(t.R.doorId); dropMade(pl); } }, () => {}); opening = wait; const t = await op; await wait; if (opening === wait) opening = null; if (late) return false; T = t;
      T.R.doorId = door.id; state = 'in'; for (const q of pl.doors) if (q.wd) q.wd.step(0, null); /* שלט "סגור" של הדלת לא נשאר על המסך */ mem[pl.memId].visits = (mem[pl.memId].visits || 0) + 1; enterMs = Math.round(performance.now() - t0);
      SEE.panes(pl.aloft ? null : T.outs(door.id, sy), 8); T.step(1 / 60); T.frame(1 / 60); ov.close(); { const q = o.keep ? outAt() : { x: door.ox ?? door.x, z: door.oz ?? door.z }; if (q) { anchorP.x = q.x; anchorP.z = q.z; } } veil = null;
      ctx.emit('rooms:enter', { building: pl.id, door: door.id, ms: enterMs });
      for (const h of hooks) if (h.building === pl.id || h.building === '*') { try { h.fn(T.R, { door: door.id }); } catch (e) { ctx.warn('חדרים — חיבור משימה: ' + (e && e.message)); } }
      if (pl.hello && mem[pl.memId].visits === 1) setTimeout(() => toast(pl.hello, 'info', 5200), 900);
      return true;
    } catch (e) {
      if (my !== gen) return false;
      lastErr = (e && e.stack) || String(e); ctx.warn('חדרים: הכניסה נכשלה — ' + (e && e.message)); ov.close(0); T = null; state = 'out'; cur = null;
      call('render', 'setInterior', 0); call('player', 'setControlEnabled', true); toast(enterSay(e), 'info'); return false;
    }
  }
  /** במעלית: מהמקום הזה (או מהגג) ישר אל מקום אחר, מאחורי אותה החשכה. to — כמו ב-enter. id של גג ('roof_12') — יוצאים אל הגג האמיתי (highdeck.js) */
  function ride(id, to = {}) {
    if (state === 'entering') return false; const roof = /^roof_/.test(id), pl = roof ? cur && cur.pl : find(id); if (!pl) return false;
    const D = lm.decks, d = pl.doors[0], V = roof ? transition(pl, 'אל הגג…', true) : null;
    if (T) { quiet = true; try { T.close(T.R.doorId); } finally { quiet = false; } } else if (D && D.active()) D.close();
    if (!roof) { call('player', 'teleport', d.ox ?? d.x, d.oz ?? d.z, d.heading || 0); return enter(id, { force: true, keep: true, now: true, sub: 'המעלית…', ...to }); }
    const ok = D && D.open(id); setTimeout(() => V.close(), SYNC ? 0 : 420); /* העיר מתעדכנת לגובה */ return !!ok;
  }
  function dropMade(pl) { if (made && made.id === pl.id && made.W && !made.W.B.keep) { const w = made.W; made.dead = true; made = null; try { w.dispose(); } catch { /* */ } } }
  function left(doorId) {
    const pl = cur.pl, d = pl.doors.find((q) => q.id === doorId) || pl.doors[0]; T = null; state = 'out'; SEE.panes(null);
    // נשמר לכניסה הבאה רק מבנה שהצהיר keep: true (start/stop שלו עומדים בכניסה חוזרת). האחרים נבנים מחדש ברקע, בשקט, כשעומדים ליד הדלת
    dropMade(pl);
    if (quiet) { call('player', 'setControlEnabled', true); ctx.emit('rooms:exit', { building: pl.id, door: d.id, moved: true }); cur = null; return; }
    const ov = transition(pl, 'יוצאים…'); call('player', 'teleport', d.ox ?? d.x, d.oz ?? d.z, ((d.heading || 0) + Math.PI) % (Math.PI * 2), d.land ? d.y : undefined); call('player', 'setControlEnabled', true); setTimeout(() => ov.close(), 60);
    ctx.emit('rooms:exit', { building: pl.id, door: d.id }); cur = null;
  }
  // הדלתות מבחוץ: קו הסף 0.75 מ' מהקיר (הגוף של יוסף נעצר בקיר), ויוצאים אל 1.2 מ' מעבר לו
  for (const pl of places) for (const d of pl.doors) {
    if (!Number.isFinite(d.wx)) { d.wx = d.x; d.wz = d.z; const h = d.heading || 0; d.nx = -Math.sin(h); d.nz = Math.cos(h); }
    const th = d.sill ?? 0.8; d.lx = d.wx + d.nx * th; d.lz = d.wz + d.nz * th; d.ox = d.land ? d.land[0] : d.lx + d.nx * 1.3; d.oz = d.land ? d.land[1] : d.lz + d.nz * 1.3; // land — איפה עומדים בחוץ (כבש של אונייה: על המשטח הקבוע, לא על הגשרון)
    { const v = seeOf(d); if (v) SEE.door('rooms:' + pl.id + ':' + d.id, { x: d.wx + d.nx * v.o, y: v.y ?? d.y ?? env.H(d.wx + d.nx * 1.2, d.wz + d.nz * 1.2), z: d.wz + d.nz * v.o, nx: d.nx, nz: d.nz, w: v.w, h: v.h }); }
    if (d.hidden) continue;
    d.wd = walkDoor(ctx, { id: 'rooms:' + pl.id + ':' + d.id, name: pl.name, at: [d.lx, d.lz], out: [d.nx, d.nz], halfW: d.halfW, vis: d.w || (d.draw === false || d.bare ? 0 : 4.4) /* נכנסים בכל הרוחב שרואים, גם מול הזכוכית הקבועה שבצדי הכנפיים */, police: pl.wantedOk ? false : undefined, spots: () => spots(pl), depth: th + (d.recess || 0) + 0.5, side: 'enter', cue: true, fOk: () => doorGoal(ctx, spots(pl)) || !busyF(), open: (sent) => (state !== 'out' ? 'רגע' : pl.open ? pl.open(ctx, sent) : true), preload: pl.light ? undefined : () => preload(pl), go: () => enter(pl.id, { door: d.id }) });
  }
  let leaves = null; try { leaves = createLeaves(places, env, (o) => { const R = A('render'); if (R && R.add) R.add(o); }); } catch (e) { ctx.warn('חדרים — כנפי הדלתות: ' + (e && e.message)); }
  const ticks = places.filter((p) => p.tick); // מקום עם משהו שרץ גם בחוץ (סוכנות הרכב: נסיעת מבחן)
  const held = []; // דלתות שמוחזקות פתוחות (אלונקה, משלוח)
  const pose = { x: 0, z: 0, y: 0, mode: 'foot', foot: true, heading: 0 };
  let nearT = 0, lastX = 1e9, lastZ = 0;
  const heavy = places.filter((p) => !p.light); // נבנים מראש מרחוק
  const close = []; let scanN = 0, scanX = 1e9, scanZ = 0;
  function stepOut(dt) {
    const P = A('player'), p = P && (P.positionInto ? P.positionInto(_p) : P.position && P.position()); if (!p) return; pose.x = p.x; pose.z = p.z; pose.y = Number.isFinite(p.y) ? p.y : undefined; pose.heading = p.heading || 0; pose.mode = call('player', 'mode'); pose.foot = pose.mode === 'foot'; sweepDoors(p);
    // הרשימה הקרובה בלבד (פעם ב-30 צעדים, או אחרי 8 מ'): יש כ-600 מבנים, ורובם לובי קל שצריך רק עד 40 מ' (הדלת עצמה מגיבה עד 25)
    if (--scanN <= 0 || Math.abs(p.x - scanX) + Math.abs(p.z - scanZ) > 8) { scanN = 30; scanX = p.x; scanZ = p.z; const was = close.splice(0); for (const pl of places) { const r = pl.light ? 40 : 180; if (Math.abs(pl.x - p.x) < r && Math.abs(pl.z - p.z) < r) close.push(pl); } for (const pl of was) if (!close.includes(pl)) for (const d of pl.doors) if (d.wd) d.wd.step(1, null); /* התרחקו או קפצו: הדלת נסגרת והכתובית יורדת */ }
    for (const pl of close) { if (!warmed && !SYNC && !pl.light && Math.abs(pl.x - p.x) < 150 && Math.abs(pl.z - p.z) < 150) warmAtlas(); if (pl.mute && pl.mute()) continue; /* מי שמנהל את הדלת עכשיו הוא חידה (שומר האור) */ for (const d of pl.doors) if (d.wd) { d.wd.step(dt, pose); if (state !== 'out') return; if (pl.light && d.wd.amount > 0.05 && !SYNC) preload(pl); /* מקום קל נבנה רק כשהדלת נפתחת */ } }
    if (!SYNC && (nearT -= dt) <= 0) { // ברגל או ברכב עומד, 95 מ' מדלת: המבנה הקרוב נבנה ברקע (מבנה אחר מחליף רק כשהקודם רחוק)
      const sp = Math.hypot(p.x - lastX, p.z - lastZ) / 0.5; nearT = 0.5; lastX = p.x; lastZ = p.z; if (sp < 11 && !driving(ctx)) { let b = null, bd = 95, mine = 1e9; for (const pl of heavy) for (const d of pl.doors) { const q = pl.near && !pl.near(pose) ? 1e8 : Math.hypot(d.lx - p.x, d.lz - p.z); /* near(pose) — מקום שנבנה רק במצב מסוים (אונייה: ברגל, על הרציף, וכשהיא שם) */ if (made && made.id === pl.id) mine = Math.min(mine, q); if (q < bd) { bd = q; b = pl; } } if (b && (!made || (made.id !== b.id && mine > 130))) prepare(b); }
    }
    for (const h of held) h.t -= dt; while (held.length && held[0].t <= 0) held.shift();
    if (leaves) leaves.update(p.x, p.z, held);
  }
  const viewHooks = [], VIEWS = createViews(ctx, (f) => viewHooks.push(f));
  const ps = lm.step, pf = lm.frame; let lt = performance.now();
  lm.step = function (dt) { if (ps) ps.call(lm, dt); try { if (state === 'entering' && strayed()) { ctx.warn('חדרים: יוסף כבר לא ליד הדלת של ' + cur.pl.id + ' — הכניסה בוטלה'); cancelEntry(); } if (state === 'out') { for (const t of ticks) t.tick(dt); stepOut(dt); } else if (state === 'in' && T) { const q = cur.pl.roam ? null : outAt(); /* roam — ספינת האוויר: יוסף זז איתה, והמערכת sky מוציאה אותו */ if (q && Math.hypot(q.x - anchorP.x, q.z - anchorP.z) > 6) abandon(); else T.step(dt); } } catch (e) { if (lastErr !== e.message) { lastErr = e.message; ctx.warn('חדרים — צעד: ' + e.message); } } };
  lm.frame = function (...a) { if (pf) pf.apply(lm, a); for (const f of viewHooks) f(); if (state === 'out') for (const t of ticks) if (t.paint) t.paint(); const n = performance.now(), dt = Math.min(0.1, Math.max(0.001, (n - lt) / 1000)); lt = n; if (state === 'in' && T) { try { T.frame(dt); } catch (e) { if (lastErr !== e.message) { lastErr = e.message; ctx.warn('חדרים — פריים: ' + e.message); } } } };

  // הפצוע שהגיע באמבולנס — נזכר, ושוכב במיון כשנכנסים (hospital.js · start)
  ctx.on('job:patient-delivered', () => { if (mem.hospital) mem.hospital.delivered = (mem.hospital.delivered || 0) + 1; });

  // למפה: למה סגור עכשיו ('' — פתוח). "נכנסים ברגל" אינו סגור
  function shutWhy(p) {
    if (hunted(p)) return 'המשטרה מחפשת אותך';
    let r = true; try { r = p.open ? p.open(ctx) : true; } catch { /* */ }
    return r === true || String(r).includes('ברגל') ? '' : String(r || 'סגור');
  }
  lm.rooms = {
    inside: () => state === 'in', state: () => state, building: () => (state === 'in' ? cur.pl.id : null), room: () => (T ? T.R.room() : null),
    /** has('archive') — יש מבנה כזה (סינכרוני, גם לפני שנכנסו) */
    has: (id) => places.some((p) => p.id === id),
    places: () => places.map((p) => ({ id: p.id, name: p.name, light: !!p.light, live: !!p.live, x: p.x, z: p.z, secret: !!(p.secret || (p.locked && p.locked(ctx))), shut: shutWhy(p), at: p.at || null, doors: p.doors.map((d) => ({ id: d.id, x: d.ox, z: d.oz, heading: d.heading, sill: [d.lx, d.lz], out: [d.nx, d.nz], halfW: d.halfW, hidden: !!d.hidden })) })),
    door: (id, door) => { const p = places.find((q) => q.id === id); if (!p) return null; const d = p.doors.find((q) => q.id === door) || p.doors[0]; return { id: d.id, x: d.ox, z: d.oz, heading: d.heading, wx: d.wx, wz: d.wz, nx: d.nx, nz: d.nz }; },
    /** לרשימה "לאן נוסעים?": קומה אחת מכל סוג, וגג אחד — הקרובים לכיכר העיר. [{key, lobby, floor, name, x, z, out}] */
    showcase() {
      if (lm.show) return lm.show; const c = help.poi('city_square') || { x: 1961, z: 1721 }, L = places.filter((p) => p.floors).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z)), out = [], seen = new Set();
      const put = (key, p, name, kind) => { seen.add(key); const d = p.doors[0]; out.push({ key, lobby: p.id, kind, name, x: d.lx, z: d.lz, out: [d.nx, d.nz] }); };
      for (const p of L) { let used = false; for (const f of p.floors()) if (!used && !seen.has(f.kind)) { put(f.kind, p, `${f.type === 'flat' ? (f.note || f.name) + ', דירת ' + f.name : f.name} — קומה ${f.floor}`, f.type); used = true; } if (!used && !seen.has('roof') && p.type !== 'bank' && p.roof()) put('roof', p, 'גג פתוח מעל העיר', 'roof'); if (seen.size >= 12) break; }
      return (lm.show = out);
    },
    /** enter('hospital', {door, room, at: [x, z], yaw, storey}) */
    /** יוצאים מיד, בלי להזיז את יוסף (קפיצה מספינת האוויר, sky/ship) */
    drop: () => abandon(),
    ride, /** הלובי של בניין (upstairs.js): הקומות שלו והגג */ lobby: (bid) => places.find((p) => p.id === 'lobby_' + bid) || null, up: (id) => find(id), enter, exit: (door) => (T ? T.close(door || (T.R.doorId)) : false),
    /** כל הדלתות הרשומות בעולם: [{x, z, building, door, name}] */
    doors: () => places.flatMap((p) => p.doors.map((d) => ({ x: d.wx, z: d.wz, building: p.id, door: d.id, name: p.name }))),
    /** יוסף בפנים, בקואורדינטות עולם: {id, room, x, y, z, heading} או null */
    where: () => (T ? { id: cur.pl.id, room: T.R.room(), x: cur.pl.x + T.R.st.x, y: cur.pl.y + T.R.st.y, z: cur.pl.z + T.R.st.z, heading: T.R.st.yaw } : null),
    /** העוגנים של מבנה, בקואורדינטות עולם ובקואורדינטות המבנה: Promise<{שם: {x, y, z, heading, local: {x, z, yaw, storey, room}}}> */
    async anchors(id) { const p = places.find((q) => q.id === id); if (!p) return {}; const mod = await MODS[p.file](), B = typeof mod.default === 'function' ? mod.default(p) : mod.default, o = {}, S = B.storeys || []; for (const k in B.anchors || {}) { const a = B.anchors[k]; let si = a.storey ?? S.findIndex((s) => (s.rooms || []).some((r) => r.id === a.room)); if (si < 0) si = 0; const ax = a.x ?? (a.at && a.at[0]), az = a.z ?? (a.at && a.at[1]), fy = p.y + ((S[si] && S[si].y) || 0); o[k] = { x: p.x + ax, y: fy + (a.y || 0), z: p.z + az, heading: a.yaw || 0, local: { yaw: 0, ...a, x: ax, z: az, storey: si } }; if (a.pos) o[k].pos = { x: p.x + a.pos[0], y: fy + a.pos[1], z: p.z + a.pos[2] }; } /* עוגן: {x, z} או {at: [x, z]}; pos — נקודה מדויקת (גלגל, ידית) */ return o; },
    layer: 8,
    /** להחזיק דלת פתוחה מבחוץ sec שניות (אלונקה שנכנסת, משלוח) */
    hold(id, door, sec = 6) { const p = places.find((q) => q.id === id), d = p && p.doors.find((q) => q.id === door); if (d) { held.push({ d, t: sec }); held.sort((a, b) => a.t - b.t); } return !!d; },
    /** למשימות: onEnter('hospital' או '*', (R) => {…}) — רץ אחרי כל כניסה; מחזיר פונקציה שמבטלת. R — docs/v2/rooms_kit.md */
    onEnter(building, fn) { const h = { building, fn }; hooks.push(h); if (state === 'in' && (building === '*' || cur.pl.id === building)) fn(T.R, {}); return () => { const i = hooks.indexOf(h); if (i >= 0) hooks.splice(i, 1); }; },
    /** צילום של מבנה סגור לתפריט (חדרי בריחה): picture('express', { cam: {x, y, z, fov}, look, storey?, prep?(W) }, canvas, alive) → Promise<bool>. המבנה נבנה ברקע, מצולם פעם אחת ומשתחרר בכניסה למבנה אחר */
    async picture(id, v, cv, alive = () => true) {
      const pl = places.find((p) => p.id === id); if (!pl || state !== 'out') return false; const m = prepare(pl); m.fast = true; const [run, W] = await Promise.all([loadKit(), m.p]); if (!alive() || m.dead || state !== 'out') return false;
      const R = A('render'); return run.shootClosed({ ctx, W, pl, v, alive: () => alive() && made === m && state === 'out', grab: () => { const src = R.canvas(), a = cv.width / cv.height, w = Math.min(src.width, src.height * a), h = w / a, g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, (src.width - w) / 2, (src.height - h) / 2, w, h, 0, 0, cv.width, cv.height); return true; } });
    },
    views: () => VIEWS, bizLevel: (n) => (BIZ ? BIZ.forceLevel(n) : null), bizProps: () => (BIZ ? BIZ.PROPS.map((p) => ({ ...p, bid: BIZ.BUILDINGS.find((b) => b.id === p.place).bid })) : []), R: () => (T ? T.R : null), mem: (id, make) => mem[id] || (make ? (mem[id] = {}) : null),
    // לבדיקות
    doorOpen: (id, door) => { const p = places.find((q) => q.id === id), d = p && p.doors.find((q) => q.id === door); return d && d.wd ? d.wd.amount || 0 : 0; },
    pos: () => (T ? { x: T.R.st.x, z: T.R.st.z, y: T.R.st.y, yaw: T.R.st.yaw, storey: T.R.st.si, room: T.R.room(), seated: T.R.st.seated } : null), walkTo: (x, z, yaw, si, pitch) => { if (!T) return false; T.R.walker.place(x, z, yaw, si); if (Number.isFinite(pitch)) T.R.st.pitch = pitch; T.S.vsi = -1; return true; },
    face: (yaw) => { if (T) T.R.st.yaw = yaw; }, path: (x, z) => (T ? T.R.nav.path(T.R.st.si, T.R.st.x, T.R.st.z, x, z) : null), actions: () => (T ? T.actions() : []), exits: () => (T ? T.exits() : []), run: (id) => (T ? T.run(id) : false), near: () => { const a = T && T.nearest(); return a ? a.id : null; }, menu: () => (T ? T.menu() : null),
    plan: () => (T ? T.plan.storeys.map((s) => ({ id: s.id, i: s.i, y: s.y, rooms: s.rooms.map((r) => ({ id: r.id, name: r.name, x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1 })) })) : null), view: () => (T ? T.view.debug() : null), stats: () => (T ? { ...T.stats(), enterMs } : { inside: false, err: lastErr }), err: () => lastErr, choose: (re) => (T ? T.choose(re) : null),
    save: () => JSON.parse(JSON.stringify(mem)), load(s) { abandon(); for (const k in mem) for (const q in mem[k]) delete mem[k][q]; /* מה שקרה אחרי השמירה לא נשאר (שמירה מוקדמת) */ if (s) for (const k in s) { mem[k] = mem[k] || {}; Object.assign(mem[k], s[k]); } },
  };
  return lm.rooms;
}

/** דלת על קיר של בניין: צלע i של poly, t (0..1) לאורכה, out — כמה מ' החוצה עומד השחקן. בלי i — הצלע הקרובה לנקודה near {x,z} */
export function edgeDoor(poly, o = {}) {
  const n = poly.length; let area = 0; for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; } let best = null;
  for (let i = 0; i < n; i++) { if (o.i != null && o.i !== i) continue; const a = poly[i], b = poly[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, s = area > 0 ? 1 : -1, nx = (dz / L) * s, nz = (-dx / L) * s; let t = o.t ?? 0.5; if (o.near) { t = ((o.near.x - a[0]) * dx + (o.near.z - a[1]) * dz) / (L * L); const m = Math.min(0.45, (o.margin || 4) / L); t = Math.max(m, Math.min(1 - m, t)); } const x = a[0] + dx * t, z = a[1] + dz * t, d = o.near ? Math.hypot(o.near.x - x, o.near.z - z) : i; if (!best || d < best.d) best = { d, wx: x, wz: z, nx, nz, x: x + nx * (o.out ?? 1.5), z: z + nz * (o.out ?? 1.5), heading: (Math.atan2(-nx, nz) + Math.PI * 2) % (Math.PI * 2), len: L }; }
  return best;
}
