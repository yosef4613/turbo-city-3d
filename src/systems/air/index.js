// טורבו אוויר (מכונה 75, r5-air-shop) — קניית כלי טיס, ההאנגר, המנחת בבית, בית הספר לטיסה, המבחן והרישיון.
// הכלים והטיסה עצמם: vehicles/air (מכונה 74), דרך craft.js. האולם מבפנים: city/rooms/airhall.js. המבנים מבחוץ: city/airport/aircenter.js.
// הלוגיקה הטהורה: model.js (קניות, האנגר, רישיונות), exam.js + course.js (המבחן). הנתונים: data/air/air.json. docs/v2/r5-air-shop.md
import { AIR } from '../../shared/air_plan.js';
import { flightView as FV } from '../../shared/flight_view.js';
import { createModel, bigStand } from './model.js';
import { createCraft } from './craft.js';
import { createRun, step as runStep, hint, current } from './exam.js';
import { buildCourse } from './course.js';
import { createRings } from './rings.js';
import { openCatalog } from './catalog.js';
import { openPanel, showCertificate, createBar } from './panel.js';
import { createJobs } from './jobs.js';
import { createWork } from './work.js'; // r9-planes: מסוקי העבודה של העיר

const SHOW = 620, HIDE = 760, BAY_SHOW = 230, BAY_HIDE = 300, // כלי שבתוך ההאנגר נראה רק מהפתח — מרחוק לא מציירים אותו
   PULL_SEC = 6.5, TRIAL_SEC = 180;
const inBox = (p, b, m = 0) => p.x > b.x0 - m && p.x < b.x1 + m && p.z > b.z0 - m && p.z < b.z1 + m;
const ease = (k) => k * k * (3 - 2 * k), ils = (n) => '₪' + new Intl.NumberFormat('he-IL').format(Math.round(n));

export default function create() {
  let ctx = null, cfg = null, M = null, C = null, rings = null, bar = null, home = null, loadedSlice, gotLoad = false;
  const live = new Map();       // id של כלי שלך → vid
  const moving = [];            // הגורר: {id, vid, from, to, t, sec, done}
  let work = null, jobs = null, lines = new Map(), byText = new Map(), dur = {}; // עבודות האוויר והשורות (data/air/lines.json)
  let ses = null;               // שיעור / מבחן / טיסת ניסיון
  let hintKey = '', menu = null, menuN = 0, slow = 0, time = 0, padHidden = false, board = null, retry = null, rented = null, rentAsk = null, invite = 0, warmed = false, loadT = 0, acc = 0, idle = false;
  const api_ = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = api_(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch (e) { ctx.warn('air: ' + id + '.' + fn + ' — ' + (e && e.message)); return undefined; } };
  const toast = (t, icon = 'info', ms = 4200) => call('ui', 'toast', t, { icon, ms });
  const money = () => call('economy', 'money') || 0, chapter = () => { const c = call('economy', 'chapter'); return Number.isFinite(c) ? c : 6; };
  const pay = (n, why) => (n <= 0 ? true : call('economy', 'spend', n, 'air:' + why) !== false);
  const prompt = (h) => { const k = h ? h.text + (h.sub || '') : ''; if (k === hintKey) return; hintKey = k; call('ui', 'prompt', h || null); };
  const ask = (title, opts) => { const id = 'air:' + ++menuN; menu = { id, opts }; prompt(null); call('ui', 'choice', id, title, opts.map((o, i) => ({ id: i, label: o.label })).concat([{ id: -1, label: 'לסגור' }])); };
  const G = AIR.G, bayAt = (i) => ({ x: AIR.bays[i].x, z: AIR.bays[i].z, h: AIR.bays[i].h }), pullAt = (i) => ({ ...AIR.bays[i].pull });
  const homePad = () => { const p = home; return p && Number.isFinite(p.x) ? { x: p.x, z: p.z, y: p.y, h: 0 } : null; };
  const homeLevel = () => { const l = call('home', 'levels'); return l ? l.ext || 0 : 0; };
  const gateOf = ({ vid, type }) => { // השער של 74: נשאלת בכל כניסה לכלי טיס
    if (ses && vid === ses.vid) return true; if (call('missions', 'active')) return true; // משימה נותנת כלי: מותר
    for (const [id, v] of live) if (v === vid) return isMoving(M.byId(id)) ? 'הגורר עוד מזיז אותו' : M.byId(id).at === 'bay' ? 'קודם מוציאים אותו לרחבה: F' : M.canFly(M.byId(id));
    if (jobs && jobs.loan(vid)) return true; // r9-planes: המסוק של העבודה — בלי דמי השכרה
    const L = lidOf(type); if (!L) return true; if (!M.has(L)) return `צריך רישיון ${cfg.licenses[L].name}. לומדים ב"טורבו אוויר", כאן בשדה`; const fee = rentOf(type); return money() >= fee ? true : `השכרה ${ils(fee)}. אין מספיק כסף`;
  };
  const rentOf = (type) => { const a = C.air(), s = a && a.spec(type); return s && Number.isFinite(s.rent) ? s.rent : 250; }, lidOf = (type) => { const a = C.air(), s = a && a.spec(type); return s && cfg.licenses[s.lic] ? s.lic : null; };
  const placeOf = (o) => (o.at === 'home' ? homePad() || bayAt(o.bay) : typeof o.at === 'object' ? { ...o.at } : bayAt(o.bay));

  // ---------- הכלים שלך בעולם ----------
  function hideCraft(id) { const v = live.get(id); if (v) { live.delete(id); C.despawn(v); } }
  function showCraft(o) { const m = M.craft(o.m), vid = C.spawn(m, placeOf(o), o); if (vid) { live.set(o.id, vid); glow(o); } return vid; }
  /** בתוך ההאנגר אין שמש: צבע הגוף מקבל מעט אור משלו (בלי אור חי), ובחוץ חוזר לרגיל */
  function glow(o) { const g = call('vehicles', 'object3d', live.get(o.id)), on = o.at === 'bay' ? 0.34 : 0; if (!g || !g.traverse) return; g.userData.airLit = on ? 1.5 : 0; const seen = new Set(); g.traverse((q) => { const m = q.material; if (!m || seen.has(m) || !m.emissive || m.transparent || m.map || /lamps|^air-(detail|rotor|tail|glass|parked)/.test(q.name)) return; /* פרטי הדגמים של r5-fly בחומר המשותף לכל הרכבים */ seen.add(m); if (m.vertexColors) m.emissive.setScalar(on * 0.16); else m.emissive.copy(m.color).multiplyScalar(on); }); }
  /** השחקן נשמר בתוך הכלי שלו (או לידו): המערכת של השחקן כבר החזירה אותו — מאמצים, ולא מציבים עוד אחד */
  function adopt(o, a) {
    const t = C.typeOf(M.craft(o.m)), used = new Set(live.values()), mine = call('player', 'vehicle');
    if (o.fly) { o.fly = false; const q = mine && !used.has(mine) && C.get(mine); if (q && q.type === t) { live.set(o.id, mine); C.look(mine, o); return true; } } // נשמר באוויר: 74 מחזירה אותו למנחת הקרוב
    if (typeof o.at !== 'object') return false;
    for (const v of call('vehicles', 'list', true) || []) { const id = v.id || v.vid || v, q = C.get(id); if (!q || q.type !== t || used.has(id) || Math.hypot(q.x - a.x, q.z - a.z) > 9) continue; live.set(o.id, id); C.look(id, o); return true; }
    return false;
  }
  const craftNear = (P) => { const a = C.air(); for (const v of call('vehicles', 'list', true) || []) { const q = C.get(v.id || v.vid || v); if (q && Math.hypot(q.x - P.x, q.z - P.z) < 9 && a && a.spec(q.type)) return true; } return false; }; // כלי טיס עומד על המנחת
  function sync(p) {
    const mine = call('player', 'vehicle');
    for (const o of M.list()) {
      const vid = live.get(o.id), v = vid && C.get(vid); if (vid && !v) { live.delete(o.id); continue; }
      if (vid && vid === mine) continue; const a = v || placeOf(o), d = Math.hypot(a.x - p.x, a.z - p.z), bay = o.at === 'bay' && !isMoving(o);
      if (!vid && d < (bay ? BAY_SHOW : SHOW)) { if (!C.built(M.craft(o.m))) { C.prepare([M.craft(o.m)]); continue; } if (!adopt(o, a)) showCraft(o); } else if (vid && d > (bay ? BAY_HIDE : HIDE)) hideCraft(o.id);
    }
    // המנחת בבית: המסוק שלך במקום מסוק הקישוט. וכשמגיעים אליו בטיסה (או שכלי אחר עומד שם) — הוא מפנה את המקום, אחרת נוחתים לתוכו
    home = call('home', 'padInfo') || null; const h = !!(home && (M.atHome() || (FV.on && Math.hypot(home.x - p.x, home.z - p.z) < 380) || (padHidden ? craftNear(home) : false))); if (h !== padHidden) { padHidden = h; call('home', 'padClear', h); }
  }
  /** יצאת מהכלי שלך: איפה הוא נשאר */
  function parked(o, v) {
    const P = homePad(), m = M.craft(o.m); o.dmg = Math.max(0, Math.min(1, v.damage || 0));
    if (P && m.home && Math.hypot(v.x - P.x, v.z - P.z) < 7) { if (!M.atHome() || M.atHome() === o) { o.at = 'home'; toast(`${m.name} חונה על המנחת בבית`, 'home'); return; } }
    if (inBox(v, AIR.hangar)) { o.at = 'bay'; return; }
    o.at = { x: +v.x.toFixed(2), y: +v.y.toFixed(2), z: +v.z.toFixed(2), h: +(v.heading || 0).toFixed(3) };
  }
  const isBig = (o) => !!M.craft(o.m).big, onApron = (o) => typeof o.at === 'object' && inBox(o.at, isBig(o) ? AIR.big.box : AIR.apron, 3), onStand = (o) => isBig(o) && onApron(o) && Math.hypot(o.at.x - AIR.big.x, o.at.z - AIR.big.z) < 6;
  function tow(o, to, done) { const vid = live.get(o.id) || showCraft(o); if (!vid) { done && done(); return false; } const v = C.get(vid) || placeOf(o); moving.push({ id: o.id, vid, from: { x: v.x, z: v.z, h: v.heading || 0 }, to, t: 0, sec: PULL_SEC, done }); call('audio', 'play', 'clank', { volume: 0.5, x: v.x, y: G, z: v.z }); return true; }
  function towStep(dt) {
    for (let i = moving.length - 1; i >= 0; i--) {
      const q = moving[i]; q.t += dt; const k = ease(Math.min(1, q.t / q.sec)); let dh = q.to.h - q.from.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      if (!C.get(q.vid)) { moving.splice(i, 1); if (q.done) q.done(); continue; }
      C.move(q.vid, { x: q.from.x + (q.to.x - q.from.x) * k, z: q.from.z + (q.to.z - q.from.z) * k, h: q.from.h + dh * k }); if (k >= 1) { moving.splice(i, 1); if (q.done) q.done(); }
    }
  }
  const isMoving = (o) => moving.some((q) => q.id === o.id);
  function pullOut(o) { if (isMoving(o)) return false; toast(`הגורר מוציא את "${M.craft(o.m).name}" לרחבה. עוד כמה שניות, ואז E ליד הדלת שלו`, 'plane', 5000); const t = pullAt(o.bay); return tow(o, t, () => { o.at = { x: t.x, y: G, z: t.z, h: t.h }; glow(o); }); }
  function pushIn(o, quiet) { if (isMoving(o)) return false; if (isBig(o)) { const t = bigStand(); if (quiet) { hideCraft(o.id); o.at = t; showCraft(o); return true; } return tow(o, t, () => { o.at = t; }); } if (quiet) { hideCraft(o.id); o.at = 'bay'; showCraft(o); return true; } return tow(o, bayAt(o.bay), () => { o.at = 'bay'; glow(o); }); }
  /** להביא כלי להאנגר או למנחת בבית, מכל מקום */
  function bring(id, where = 'bay') {
    const o = M.byId(id); if (!o || isMoving(o) || (ses && ses.vid === live.get(id)) || call('player', 'vehicle') === live.get(id)) return { ok: false, reason: 'הכלי בשימוש' };
    if (o.at === where || (where === 'bay' && onStand(o))) return { ok: false, reason: 'הוא כבר שם' };
    if (where === 'home') { if (homeLevel() < 7) return { ok: false, reason: 'המנחת נבנה בבית ברמה 7' }; if (!M.homeOk(id)) return { ok: false, reason: 'המנחת קטן מדי לכלי הזה' }; if (M.atHome()) return { ok: false, reason: 'המנחת תפוס' }; }
    const fee = onApron(o) && where === 'bay' ? 0 : cfg.fees.fetch; if (money() < fee) return { ok: false, reason: `טייס ההעברות עולה ${ils(fee)}` }; pay(fee, 'fetch');
    hideCraft(id); o.at = where === 'bay' && isBig(o) ? bigStand() : where; const p = call('player', 'position'); if (p) sync(p); ctx.emit('air:moved', { id, where }); return { ok: true, fee };
  }

  // ---------- קנייה, מכירה, מראה ----------
  function buy(mid, look = {}) {
    const why = M.buyBlock(mid, money(), chapter()), m = M.craft(mid); if (why) return { ok: false, reason: why };
    let price = m.price; if (look.logo && look.logo !== 'turbo' && look.logo !== 'none') price += 0;
    if (!pay(price, 'buy:' + mid)) return { ok: false, reason: 'אין מספיק כסף' };
    const o = M.add(mid, look); ctx.emit('air:bought', { id: o.id, model: mid, price }); call('audio', 'play', 'coin', { volume: 0.7 }); return { ok: true, id: o.id, bay: o.bay + 1, big: !!m.big, price };
  }
  /** איפה הכלי החדש מחכה */
  const whereNew = (m, r) => (r.big ? `"${m.name}" שלך! הוא גדול מההאנגר, ומחכה בעמדה הגדולה: יוצאים אל הרחבה, פונים שמאלה וממשיכים עד אחרי ההאנגר האפור` : `"${m.name}" שלך! הוא בהאנגר שלך, מקום ${r.bay}: יוצאים בדלת שבקצה האולם אל הרחבה, ופונים שמאלה`);
  function sell(id) { const o = M.byId(id); if (!o || isMoving(o) || call('player', 'vehicle') === live.get(id)) return { ok: false, reason: 'הכלי בשימוש' }; const p = M.sellPrice(id); hideCraft(id); M.remove(id); call('economy', 'add', p, 'air:sell:' + o.m); ctx.emit('air:sold', { id, model: o.m, price: p }); return { ok: true, price: p }; }
  function look(id, n) { const o = M.byId(id); if (!o) return { ok: false, reason: 'אין כלי כזה' }; const p = M.lookPrice(o, n); if (p <= 0) return { ok: false, reason: 'זה כבר המראה שלו' }; if (money() < p) return { ok: false, reason: 'אין מספיק כסף' }; pay(p, 'paint'); M.look(id, n); const v = live.get(id); if (v) { C.look(v, o); glow(o); } ctx.emit('air:painted', { id, price: p }); return { ok: true, price: p }; }

  // הרישיונות של כל המשחק: missions.license (r5-careers, אותם מזהים LIC-14/16). היא מקשיבה לאירוע וקוראת מכאן; how 'air' — התעודה של אורי כבר הוצגה
  const sharedLic = () => { const m = api_('missions'), l = m && m.license; return l && typeof l.owned === 'function' && typeof l.grant === 'function' ? l : null; };
  function granted(id) { ctx.emit('license:granted', { id, name: cfg.licenses[id].name, how: 'air' }); const L = sharedLic(); try { if (L && !L.owned(id)) L.grant(id, 'air'); } catch (e) { ctx.warn('רישיונות: ' + (e && e.message)); } }
  /** אחרי טעינה: רישיון טיס שרשום רק במערכת המשותפת — תקף גם כאן */
  function pullLicenses() { const L = sharedLic(); if (!L) return; try { for (const id of Object.keys(cfg.licenses)) if (!M.has(id) && L.owned(id)) M.grant(id); } catch (e) { ctx.warn('רישיונות: ' + (e && e.message)); } }

  // ---------- שיעור, מבחן, טיסת ניסיון ----------
  const busyWhy = () => { if (ses) return 'כבר באמצע טיסה'; if (jobs && jobs.active()) return 'קודם מסיימים את עבודת האוויר'; if ((call('police', 'wanted') || 0) > 0) return 'לא עכשיו, המשטרה מחפשת אותך'; if (call('missions', 'active')) return 'קודם מסיימים את המשימה'; const w = call('render', 'weather'); void w; return null; };
  const trainer = (kind) => cfg.models.find((m) => m.id === (kind === 'heli' ? 'ruach' : 'shachaf'));
  function runway() { const a = ((call('world', 'data') || {}).areas || []).find((q) => q.id === 'runway'); if (!a) return { x0: 950, x1: 2700, z: 3600, w: 48 }; const xs = a.poly.map((p) => p[0]), zs = a.poly.map((p) => p[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), z: (Math.min(...zs) + Math.max(...zs)) / 2, w: Math.max(...zs) - Math.min(...zs) }; }
  /** mode: 'lesson' | 'exam' | 'trial'; what — heli/plane, או מזהה דגם לטיסת ניסיון */
  function start(mode, what, lk = {}) {
    const b = busyWhy(); if (b) return { ok: false, reason: b };
    const m = mode === 'trial' ? M.craft(what) : trainer(what), kind = m && m.kind; if (!m) return { ok: false, reason: 'אין כלי כזה' }; if (!C.ready(m)) return { ok: false, reason: 'הכלי בטיפול. חוזר לטיסות בקרוב' };
    const lid = Object.keys(cfg.licenses).find((k) => cfg.licenses[k].kind === kind), L = cfg.licenses[lid];
    if (mode === 'exam') { const w = M.examBlock(lid); if (w) return { ok: false, reason: w }; if (!M.paid(lid)) { if (money() < L.fee) return { ok: false, reason: `אגרת המבחן ${ils(L.fee)}. אין מספיק כסף` }; pay(L.fee, 'exam:' + lid); M.setPaid(lid); } }
    const course = mode === 'trial' ? null : buildCourse(cfg, mode === 'exam' ? 'courses' : 'lessons', kind, { runway: runway(), ground: G }), at = course ? course.start : kind === 'heli' ? { x: AIR.pads[1].x, z: AIR.pads[1].z, h: 0 } : buildCourse(cfg, 'lessons', 'plane', { runway: runway() }).start;
    ses = { mode, kind, model: m.id, lid, course, run: course ? createRun(course, kind) : null, vid: null, t: 0, phase: 'enter', pt: 0, look: { color: lk.color || m.color, accent: lk.accent || m.accent, logo: lk.logo || (mode === 'trial' ? 'turbo' : 'air') }, at, dmg0: 0, air: false };
    C.prepare([m]); call('ui', 'fade', true, 250); ctx.emit('air:session', { mode, kind, state: 'start' }); return { ok: true };
  }
  function board_(s) { // אחרי ההחשכה: יוצאים מהאולם, הכלי מוכן, ויוסף בפנים
    const R = call('city', 'rooms'); if (R && R.inside && R.inside()) R.exit('south');
    if (call('player', 'mode') === 'drive') call('player', 'exit');
    s.vid = C.spawn(M.craft(s.model), s.at, s.look, { session: true }); if (!s.vid) { stop('הכלי לא זמין עכשיו'); return; }
    call('player', 'teleport', s.at.x + 2.5, s.at.z, s.at.h); if (C.enter(s.vid) !== true || call('player', 'vehicle') !== s.vid) { stop('אי אפשר לעלות עכשיו'); return; } s.phase = 'fly'; if (s.mode === 'lesson') { const a = C.air(); if (a && a.setMode) a.setMode('easy'); } /* שיעור ראשון תמיד במצב הקל */ s.dmg0 = (C.pose(s.vid) || {}).dmg || 0;
    if (s.course) { if (!rings) rings = createRings((o) => call('render', 'add', o), (o) => call('render', 'remove', o)); rings.show(s.course.steps, G); if (!bar) bar = createBar(); target(s); say(s, s.mode === 'exam' ? 'המבחן התחיל. אני לא מתערב, רק יושב לידך. בהצלחה!' : 'שיעור ראשון. לאט ובעדינות, אני כאן לידך.'); }
    else { if (!bar) bar = createBar(); say(s, `טיסת ניסיון ב"${M.craft(s.model).name}". שלוש דקות, ואז חוזרים. ליהנות!`); }
    setTimeout(() => call('ui', 'fade', false, 450), 350);
  }
  /** שורה מדוברת: יש הקלטה — נשמעת (audio מציג את הכתובית), אין — כתובית לזמן קריאה */
  const speak = (name, l) => { call('ui', 'lineName', l.id, name); if (dur[l.id]) call('audio', 'say', l.char, l.text, { lineId: l.id, kind: 'scene' }); else call('ui', 'subtitle', name, l.text, Math.round(1900 + l.text.length * 55)); };
  const say = (s, text) => speak(cfg.instructor.name, byText.get(text) || { id: '', char: 'uri', text });
  function target(s) { const q = current(s.run); if (!q) return; if (q.x != null) call('ui', 'setMarker', 'air', { x: q.x, z: q.z, y: q.y, label: q.text, kind: 'mission', icon: 'flag', color: '#F5B700' }); else call('ui', 'removeMarker', 'air'); }
  function stop(why, ok = false) {
    if (!ses || ses.phase === 'end') return; const s = ses; s.phase = 'end'; s.pt = 0; s.why = why || ''; s.ok = ok; if (rings) rings.clear(); if (bar) { bar.dispose(); bar = null; } call('ui', 'removeMarker', 'air'); call('ui', 'hideObjective'); prompt(null);
  }
  function finish(s) { // אחרי ההחשכה: הכלי יורד, ויוסף ליד האולם
    if (s.vid) { if (call('player', 'vehicle') === s.vid) { C.move(s.vid, { x: AIR.pads[1].x, z: AIR.pads[1].z, h: 0 }); call('player', 'exit', true); } C.despawn(s.vid); } // יורדים רק על הקרקע: הכלי עובר למנחת, ורק אז יוצאים
    call('player', 'teleport', AIR.school.x, AIR.school.z, AIR.school.h); call('player', 'setControlEnabled', true); ses = null; setTimeout(() => call('ui', 'fade', false, 450), 300);
    ctx.emit('air:session', { mode: s.mode, kind: s.kind, state: s.ok ? 'done' : 'fail', why: s.why });
    if (s.mode === 'exam') {
      if (s.ok) { M.setBest(s.kind, s.run.t, s.run.stars); M.setPaid(s.lid, false); if (M.grant(s.lid, { at: Math.round(ctx.clock.t), stars: s.run.stars })) { granted(s.lid); showCertificate({ name: cfg.licenses[s.lid].name, stars: s.run.stars, time: s.run.t }); call('audio', 'play', 'cheer', { volume: 0.7 }); } }
      else { toast(`המבחן לא עבר. ${s.why}`, 'info', 6500); retry = { t: 1.4, mode: 'exam', kind: s.kind }; }
    } else if (s.mode === 'lesson') { if (s.ok) { M.setLesson(s.kind); toast('השיעור הושלם. אפשר לגשת למבחן העיוני, במחשב שבכיתה', 'trophy', 6500); } else if (s.why) { toast(s.why, 'info', 5000); retry = { t: 1.4, mode: 'lesson', kind: s.kind }; } }
    else toast(`אז מה דעתך על "${M.craft(s.model).name}"? הוא מחכה באולם`, 'info', 5200);
  }
  function sesStep(dt) {
    const s = ses; s.t += dt; s.pt += dt;
    if (s.phase === 'enter') { if (s.pt > 0.32 && (C.built(M.craft(s.model)) || s.pt > 12)) board_(s); return; }
    if (s.phase === 'end') { if (!s.faded && s.pt > (s.ok ? 1.6 : 1.1)) { s.faded = true; s.ft = 0; call('ui', 'fade', true, 350); } if (s.faded && (s.ft += dt) > 0.45) finish(s); return; }
    const p = C.pose(s.vid); if (!p) { stop('הכלי נפגע'); return; }
    if (!Number.isFinite(p.vy)) p.vy = s.py != null ? (p.y - s.py) / Math.max(dt, 1e-3) : 0; s.py = p.y; if (!p.ground) s.air = true;
    if (p.dmg - s.dmg0 > 0.35) { stop('הכלי נפגע חזק. נוחתים לאט: רווח בלחיצות קצרות ליד הקרקע'); return; }
    if (call('player', 'vehicle') !== s.vid && s.pt > 2.5) { stop(s.mode === 'trial' ? '' : 'יצאת מהכלי באמצע'); return; }
    if (s.mode === 'trial') { const left = TRIAL_SEC - s.pt; bar.set('טיסת ניסיון', 0, 0, left); if (left <= 0) stop(''); return; }
    const ev = runStep(s.run, dt, p); rings.update(time, s.run.i, dt); bar.set(s.course.name, s.run.i, s.course.steps.length, s.mode === 'exam' ? s.course.limit - s.run.t : null);
    if ((s.ot = (s.ot || 0) - dt) <= 0) { s.ot = 0.25; const t = hint(s.run, p); if (t) call('ui', 'showObjective', t); }
    for (const e of ev) {
      if (e.e === 'ring') call('audio', 'play', 'ding', { volume: 0.7 }); else if (e.e === 'step') { target(s); s.ot = 0; if (s.mode === 'lesson') say(s, ['יפה.', 'מצוין.', 'בדיוק ככה.', 'יופי, ממשיכים.'][e.i % 4] + ' עכשיו ' + e.step.text + '.'); }
      else if (e.e === 'miss') say(s, 'פספסת את הטבעת. לעשות סיבוב רחב ולחזור אליה.'); else if (e.e === 'near') say(s, e.text);
      else if (e.e === 'done') { say(s, s.mode === 'exam' ? 'עברת! ברוך הבא לשמיים, טייס.' : 'נחיתה טובה. סיימנו את השיעור.'); stop('', true); } else if (e.e === 'fail') { say(s, e.why); stop(e.why); }
    }
  }

  // ---------- בחוץ: F ליד כלי, לוח ההאנגר, המנחת בבית ----------
  const BOARD = { x: AIR.hangar.x0 + 3, z: AIR.hangar.z1 + 1.5 };
  function craftMenu(o) {
    const m = M.craft(o.m), opts = []; const can = (r) => { if (r && !r.ok) toast(r.reason, 'info'); };
    if (onStand(o)) { /* כבר בעמדה שלו */ } else if (o.at !== 'bay') opts.push({ label: (isBig(o) ? 'להחזיר לעמדה הגדולה' : 'להחזיר להאנגר') + (onApron(o) ? '' : ' · ' + ils(cfg.fees.fetch)), run: () => (onApron(o) && live.get(o.id) ? pushIn(o) : can(bring(o.id, 'bay'))) }); else opts.push({ label: 'להוציא לרחבה', run: () => pullOut(o) });
    if (m.home && o.at !== 'home') opts.push({ label: 'לשלוח למנחת בבית · ' + ils(cfg.fees.fetch), run: () => { const r = bring(o.id, 'home'); if (r.ok) toast(`${m.name} מחכה על המנחת בבית`, 'home'); else can(r); } });
    opts.push({ label: 'צבע וסמל', run: () => paintPanel(o) }); opts.push({ label: `למכור · ${ils(M.sellPrice(o.id))}`, run: () => ask(`למכור את "${m.name}" ב-${ils(M.sellPrice(o.id))}?`, [{ label: 'כן, למכור', run: () => { const r = sell(o.id); if (r.ok) toast(`"${m.name}" נמכר. קיבלת ${ils(r.price)}`, 'coin'); else can(r); } }]) });
    ask(`${m.title}`, opts);
  }
  function hangarMenu() {
    const L = M.list(); if (!L.length) { ask('ההאנגר ריק. באולם המכירה מחכים מסוקים ומטוסים', [workOpt(), { label: 'לסמן את האולם במפה', run: () => call('ui', 'setGps', { x: AIR.doorN.x, z: AIR.doorN.z - 4, label: 'טורבו אוויר' }) }].filter(Boolean)); return; }
    ask('ההאנגר שלך', [workOpt()].filter(Boolean).concat(L.map((o) => ({ label: `${o.bay + 1} · ${M.craft(o.m).name} · ${o.at === 'bay' ? 'בהאנגר' : o.at === 'home' ? 'במנחת בבית' : onStand(o) ? 'בעמדה הגדולה' : onApron(o) ? 'ברחבה' : 'חונה בעיר'}`, run: () => craftMenu(o) }))));
  }
  // עבודות האוויר: על לוח ההאנגר ובטלפון
  const workOpt = () => (M.has('LIC-14') || M.has('LIC-16') ? { label: jobs.active() ? 'לבטל את עבודת האוויר' : 'עבודות אוויר', run: () => (jobs.active() ? jobs.cancel() : workMenu()) } : null);
  function workMenu() { ask('עבודות אוויר', jobs.list().map((j) => ({ label: `${j.title} · ${ils(j.pay)}${j.limit ? ' · דחוף' : ''}`, run: () => { const r = jobs.start(j.id); if (!r.ok) toast(r.reason, 'info'); else toast(j.sum, 'plane', 6000); } }))); }
  const pick = (list) => list.map((q) => ({ id: q.hex || q.id, name: q.name, hex: q.hex }));
  const lookRows = (v) => [{ id: 'color', kind: 'swatch', label: 'צבע הגוף', options: pick(cfg.colors), value: v.color.toUpperCase() }, { id: 'accent', kind: 'swatch', label: 'צבע הפס', options: pick(cfg.colors), value: v.accent.toUpperCase() }, { id: 'logo', kind: 'pick', label: 'סמל על הזנב', options: cfg.logos.map((q) => ({ id: q.id, name: q.name })), value: v.logo }];
  const norm = (rows) => { for (const r of rows) if (r.kind === 'swatch') { for (const x of r.options) x.id = x.id.toUpperCase(); if (!r.options.some((x) => x.id === r.value)) r.options.unshift({ id: r.value, name: 'הצבע המקורי', hex: r.value }); } return rows; };
  const statsOf = (m) => [{ name: 'מהירות', v: Math.min(1, m.kmh / 960), text: m.kmh + ' קמ"ש' }, { name: 'טיפוס', v: Math.min(1, m.climb / 18), text: m.climb + ' מ\' לשנייה' }, { name: 'טווח', v: Math.min(1, m.range / 13000 + 0.12), text: m.range + ' ק"מ' }, { name: 'מושבים', v: Math.min(1, m.seats / 16), text: m.seats + ' מקומות' }];
  /** מסך הכלי. באולם (room) — קנייה וטיסת ניסיון; onLook מצייר את הצבע על הכלי האמיתי */
  function modelPanel(mid, { onLook, onClose, onTrial, onBuy, look: lk } = {}) {
    const m = M.craft(mid); if (!m) return null; const v = { color: m.color, accent: m.accent, logo: 'turbo', ...lk }; let P = null;
    const rows = () => { const why = M.buyBlock(mid, money(), chapter()), L = cfg.licenses[m.lic]; return norm([...lookRows(v), { id: 'buy', kind: 'button', primary: true, label: 'לקנות', note: ils(m.price), off: why ? `${ils(m.price)} · ${why === 'אין מספיק כסף' ? 'חסרים ' + ils(m.price - money()) : why}` : null }, { id: 'trial', kind: 'button', label: 'טיסת ניסיון עם אורי', note: 'חינם · 3 דקות', off: C.ready(m) ? null : 'בטיפול' }, { id: 'lic', kind: 'button', label: `רישיון ${L.name}`, note: M.has(m.lic) ? 'יש לך ✓' : 'לומדים כאן, בכיתה' }]); };
    P = openPanel({
      title: m.title, sub: m.class + ' · טורבו אוויר', desc: m.desc, stats: statsOf(m), rows: rows(), foot: '↑ ↓ לעבור · ← → לבחור · F לאשר · E לסגור',
      onChange(id, val) { v[id] = val; if (onLook) onLook({ ...v }); }, onOff: (t) => toast(t, 'coin'),
      onRun(id) {
        if (id === 'buy') { const r = buy(mid, v); if (!r.ok) { toast(r.reason, 'coin'); return; } P.close(); toast(whereNew(m, r), 'trophy', 6500); if (onBuy) onBuy(r); }
        else if (id === 'trial') { const r = start('trial', mid, v); if (!r.ok) { toast(r.reason, 'info'); return; } P.close(); if (onTrial) onTrial(); }
        else if (id === 'lic') toast(M.has(m.lic) ? `יש לך רישיון ${cfg.licenses[m.lic].name}` : 'בית הספר לטיסה נמצא בכיתה, בצד ימין של האולם', 'info');
      }, onClose,
    }); return P;
  }
  function paintPanel(o) {
    const m = M.craft(o.m), v = { color: o.color, accent: o.accent, logo: o.logo }, vid = live.get(o.id); call('player', 'setControlEnabled', false);
    const btn = () => { const p = M.lookPrice(o, v); return { id: 'ok', kind: 'button', primary: true, label: 'לצבוע', note: p ? ils(p) : 'אין שינוי', off: p ? (money() < p ? `${ils(p)} · אין מספיק כסף` : null) : 'בוחרים צבע או סמל' }; };
    const P = openPanel({ title: `"${m.name}"`, sub: 'ההאנגר · צבע וסמל', desc: `צבע חדש ${ils(cfg.fees.paint)}, סמל חדש ${ils(cfg.fees.logo)}.`, rows: norm([...lookRows(v), btn()]), onOff: (t) => toast(t, 'info'),
      onChange(id, val) { v[id] = val; if (vid) C.look(vid, v); const r = P.row('ok'); Object.assign(r, btn()); },
      onRun() { const r = look(o.id, v); if (!r.ok) { toast(r.reason, 'coin'); return; } P.close(); toast('נצבע. יצא יפה מאוד', 'trophy'); call('audio', 'play', 'airBrake', { volume: 0.5 }); },
      onClose() { board = null; if (vid && C.get(vid)) C.look(vid, o); call('player', 'setControlEnabled', true); } }); board = P;
  }
  /** כל הכלים במסך הגדול. o.phone — מהטלפון: מסמן את האולם במפה במקום לקנות */
  const catalog = (o) => !!cfg && openCatalog({ cfg, call, toast, whereNew: (mid, r) => whereNew(M.craft(mid), r), list: api.catalog, buy, stats: statsOf, ready: (id) => C.ready(M.craft(id)), trial: (id, l) => start('trial', id, l), have: (id) => M.list().filter((q) => q.m === id).length }, o);
  const nearCraft = (p) => { if (home && Math.hypot(p.x - home.x, p.z - home.z) < 30) return true; for (const o of M.list()) { const a = placeOf(o); if (Math.hypot(a.x - p.x, a.z - p.z) < 40) return true; } return false; };
  function outside(p) {
    if (menu || board || ses || call('player', 'mode') !== 'foot' || call('city', 'rooms') && call('city', 'rooms').inside() || call('ui', 'isOpen')) { prompt(null); return; }
    let best = null, bd = 1e9, text = '', sub = '', run = null;
    for (const o of M.list()) { const v = live.get(o.id) && C.get(live.get(o.id)); if (!v || isMoving(o)) continue; const m = M.craft(o.m), d = Math.hypot(v.x - p.x, v.z - p.z) - Math.min(m.L, m.span) * 0.33; if (d < 3.2 && d < bd) { bd = d; best = o; } }
    if (best) { const m = M.craft(best.m), f = M.canFly(best); text = best.at === 'bay' ? `להוציא את "${m.name}" לרחבה` : `"${m.name}": האנגר, צבע ומכירה`; sub = best.at === 'bay' ? 'הגורר מוציא אותו, ואז עולים' : f === true ? 'E — לעלות ולטוס' : f; run = best.at === 'bay' ? () => pullOut(best) : () => craftMenu(best); }
    else if (Math.hypot(p.x - BOARD.x, p.z - BOARD.z) < 3) { text = 'לוח ההאנגר'; sub = M.count() ? `${M.count()} כלים מתוך ${AIR.bays.length} מקומות` : 'ריק בינתיים'; run = hangarMenu; }
    else { const H = homePad(); if (H && !M.atHome() && Math.hypot(p.x - H.x, p.z - H.z) < 7.5) { const list = M.list().filter((o) => M.homeOk(o.id)); text = 'המנחת בבית'; sub = list.length ? 'להזמין לכאן את המסוק שלך' : 'מסוק משלך קונים ב"טורבו אוויר", בשדה התעופה'; run = () => (list.length ? ask('איזה מסוק להביא למנחת?', list.map((o) => ({ label: `${M.craft(o.m).name} · ${ils(cfg.fees.fetch)}`, run: () => { const r = bring(o.id, 'home'); toast(r.ok ? 'המסוק על המנחת' : r.reason, r.ok ? 'home' : 'info'); } }))) : call('ui', 'setGps', { x: AIR.doorN.x, z: AIR.doorN.z - 4, label: 'טורבו אוויר' })); } }
    if (!run) { prompt(null); return; } prompt({ keys: ['F'], text, sub }); if (ctx.input.pressed('action')) { ctx.input.consume('action'); run(); }
  }

  const api = {
    config: () => cfg, plan: () => AIR, catalog: () => (cfg ? cfg.models.map((m) => ({ ...m, ready: C.ready(m), block: M.buyBlock(m.id, money(), chapter()), has: M.has(m.lic) })) : []), model: (id) => (M ? M.craft(id) : null),
    owned: () => (M ? M.list().map((o) => ({ ...o, name: M.craft(o.m).name, kind: M.craft(o.m).kind, vid: live.get(o.id) || null, sell: M.sellPrice(o.id) })) : []),
    buy, sell, look, bring, pullOut: (id) => { const o = M.byId(id); return o ? pullOut(o) : false; }, pushIn: (id) => { const o = M.byId(id); return o ? pushIn(o) : false; },
    licenses: () => (M ? M.licenses() : {}), license: (id) => (M ? M.licInfo(id) : null), examBlock: (l) => M.examBlock(l), quizPassed(l) { M.setQuiz(l); ctx.emit('air:quiz', { id: l }); return true; }, quizOk: (l) => M.quizOk(l), paid: (l) => M.paid(l), lessonDone: (k) => M.lessonDone(k), best: (k) => M.best(k),
    /** מותר להמריא? vid או type. true, או הסיבה בטקסט קצר (מכונה 74 שואלת לפני המראה) */
    prepare: () => (C ? C.prepare(cfg.models) : Promise.resolve()), canFly(q) { if (!M || !q) return true; const a = C.air(), s = a && a.state(q); return gateOf({ vid: q, type: s ? s.type : q }); },
    jobs: () => (jobs ? jobs.list() : []), startJob: (id) => (jobs ? jobs.start(id) : { ok: false, reason: 'לא זמין' }), cancelJob: () => !!jobs && jobs.cancel(), jobInfo: () => (jobs ? jobs.info() : null),
    work: () => work, // r9-planes
    session: () => (ses ? { mode: ses.mode, kind: ses.kind, model: ses.model, phase: ses.phase, vid: ses.vid, i: ses.run ? ses.run.i : 0, steps: ses.course ? ses.course.steps.map((s) => ({ ...s })) : [], t: ses.run ? ses.run.t : ses.pt } : null),
    start, stop: (why = 'הטיסה הופסקה') => { stop(why); return true; }, modelPanel, openCatalog: catalog, openPanel: (o) => openPanel(o), toast,
    info: () => ({ app: !!M && (M.count() > 0 || M.has('LIC-14') || M.has('LIC-16') || !!(call('city', 'rooms') && (call('city', 'rooms').mem('airhall') || {}).visits)), owned: M ? M.count() : 0, live: live.size, moving: moving.length, menu: menu ? menu.opts.map((o) => o.label) : null, panel: board ? board.state() : null, prompt: hintKey, home, level: homeLevel(), rings: rings ? rings.count() : 0 }),
    grant: (l) => { const r = M.grant(l, { stars: 3 }); if (r) granted(l); return r; },
  };

  return {
    id: 'air', needs: ['economy', 'player'],
    async init(c) {
      ctx = c; cfg = await ctx.data.json('air/air.json'); if (!cfg || !cfg.models) throw new Error('air.json חסר'); M = createModel(cfg); C = createCraft({ call, api: api_, cfg });
      { const [J, L, d] = await Promise.all([ctx.data.json('air/jobs.json'), ctx.data.json('air/lines.json'), ctx.data.json('voices/durations.json').catch(() => null)]); dur = d || {}; for (const l of L.lines) { lines.set(l.id, l); if (l.char === 'uri') byText.set(l.text, l); }
        try { work = createWork({ ctx, call, api: api_ }); } catch (e) { ctx.warn('מסוקי העבודה: ' + e.message); }
        jobs = createJobs({ ctx, work, call, api: api_, C, M, data: { jobs: J, lines }, speak, toast, prompt, createBar, busy: busyWhy }); }
      ctx.on('air:recovered', (e) => { if (e && jobs) jobs.recovered(e.vid); }); ctx.on('license:granted', (e) => { if (e && cfg.licenses[e.id]) { M.grant(e.id); call('economy', 'unlock', 'jobs:air'); } }); // גם רישיון טיס שניתן במערכת הרישיונות (r5-careers)
      if (loadedSlice !== undefined) { M.load(loadedSlice); loadedSlice = undefined; }
      ctx.on('ui:choice', (e) => { if (!menu || !e || e.id !== menu.id) return; const q = menu; menu = null; const o = q.opts[e.choice]; if (o && o.run) o.run(); });
      // ההזמנה של אורי: פעם אחת, כשהסיפור מגיע לפרק 2 (או בטעינה של שמירה מתקדמת), כשלא באמצע משימה
      ctx.on('story:chapter', (e) => { if (e && e.chapter >= 2) invite = Math.max(invite, 25); });
      { const a = C.air(); if (a && a.setGate) { a.setGate(gateOf); for (const p of AIR.pads) a.registerPad({ id: 'air_' + p.id.toLowerCase(), name: 'טורבו אוויר, מנחת ' + p.id.slice(1), kind: 'heli', x: p.x, z: p.z, y: G, r: p.r, heading: 0 }); } }
      // כלי של מועדון הטיסה: השכרה, כמו במשחק הקודם (250 למסוק, 200 למטוס)
      ctx.on('air:enter', (e) => { if (!e || (ses && e.vid === ses.vid) || call('missions', 'active') || [...live.values()].includes(e.vid) || rented === e.vid || (jobs && jobs.loan(e.vid))) return; const L = lidOf(e.type); if (!L || !M.has(L)) return; rentAsk = { vid: e.vid, type: e.type, t: 0.8 }; }); // הכסף אחרי רגע: בטעינת שמירה מהאוויר השחקן נכנס לכלי שלו לפני שהמערכת הזאת יודעת שהוא שלו
      ctx.on('player:exit-vehicle', (e) => { if (!e || !e.vid || ses) return; for (const [id, vid] of live) if (vid === e.vid) { const v = C.get(vid); if (v) parked(M.byId(id), v); } });
      ctx.on('sky:jumped', (e) => { if (!e || !e.pad) return; for (const [id, vid] of live) if (vid === e.vid) M.byId(id).at = { x: +e.pad.x.toFixed(2), y: +e.pad.y.toFixed(2), z: +e.pad.z.toFixed(2), h: +(e.pad.h || 0).toFixed(3) }; if (rented === e.vid) rented = null; }); // r9-sky: קפצו ממנו במצנח — הוא טס לבד למנחת
      ctx.on('vehicle:despawned', (e) => { if (!e) return; for (const [id, vid] of live) if (vid === e.vid) live.delete(id); });
      // שמירה ישנה בלי air: הכול ריק, ולא מה שהיה לפני הטעינה
      ctx.on('core:loaded', () => { if (!gotLoad) { M.load(null); } gotLoad = false; loadT = 1.6; for (const id of [...live.keys()]) hideCraft(id); live.clear(); moving.length = 0; menu = null; if (jobs) jobs.reset(); if (work) work.reset(); if (M.has('LIC-14') || M.has('LIC-16')) call('economy', 'unlock', 'jobs:air'); retry = null; rented = null; rentAsk = null; if (padHidden) { padHidden = false; call('home', 'padClear', false); } home = null; if (ses) { if (rings) rings.clear(); if (bar) { bar.dispose(); bar = null; } call('ui', 'removeMarker', 'air'); call('ui', 'hideObjective'); call('ui', 'fade', false, 200); if (ses.vid) C.despawn(ses.vid); ses = null; } prompt(null); });
    },
    update(dt) {
      if (!M) return; if (work) try { work.update(dt); } catch (e) { ctx.warn('מסוקי העבודה: ' + (e && (e.stack || e.message))); work.dispose(); work = null; }
      // רחוק מהשדה ומהכלים ובלי שום דבר פעיל: בודקים 5 פעמים בשנייה, לא בכל צעד
      acc += dt; if (idle && !ses && !jobs.busy() && !board && !moving.length && !menu && acc < 0.2) return; dt = acc; acc = 0; time += dt; towStep(dt); if (board) board.step(ctx.input);
      const p = call('player', 'position'); if (!p) return;
      try { jobs.step(dt); } catch (e) { ctx.warn('עבודת אוויר: ' + (e && (e.stack || e.message))); jobs.reset(); } if (ses) { sesStep(dt); } else if (retry && (retry.t -= dt) <= 0) { const r = retry; retry = null; ask(r.mode === 'lesson' ? 'לנסות שוב את השיעור? הוא חינם' : 'לנסות שוב את המבחן? האגרה כבר שולמה', [{ label: 'כן, מההתחלה', run: () => { const q = start(r.mode, r.kind); if (!q.ok) toast(q.reason); } }]); }
      if (invite > 0 && !ses && (invite -= dt) <= 0) { if (M.told() || M.count() || M.has('LIC-14')) invite = 0; else if (call('missions', 'active')) invite = 8; else { M.setTold(); call('ui', 'phoneMessage', 'אורי, טורבו אוויר', 'שלום יוסף יהודה! השיעור הראשון בבית הספר לטיסה בחינם. אנחנו בשדה התעופה, אחרי החניון של הטרמינל. בוא לראות את המסוקים.'); } }
      if (!warmed && inBox(p, { x0: AIR.hall.x0, x1: AIR.apron.x1, z0: AIR.forecourt.z0, z1: AIR.apron.z1 }, 130)) { warmed = true; C.prepare(cfg.models); } // מתקרבים לאולם: הדגמים נבנים ב-Worker
      if (rentAsk && (rentAsk.t -= dt) <= 0) { const q = rentAsk; rentAsk = null; if (call('player', 'vehicle') === q.vid && ![...live.values()].includes(q.vid)) { const fee = rentOf(q.type); if (pay(fee, 'rent')) { rented = q.vid; toast(`השכרה של מועדון הטיסה: ${ils(fee)}`, 'coin'); } } }
      if (loadT > 0 && (loadT -= dt) <= 0) { pullLicenses(); // שמירה שנעשתה באמצע שיעור או טיסת ניסיון: הכלי של בית הספר לא נשאר אצל השחקן
        const v = call('player', 'vehicle'), a = C.air(), t = v && a && a.state(v), club = t && (t.type === 'heli_light' || t.type === 'plane_light');
        if (t && ![...live.values()].includes(v) && !call('missions', 'active') && !(club && M.has(lidOf(t.type)))) { call('player', 'exit', true); C.despawn(v); call('player', 'teleport', AIR.school.x, AIR.school.z, AIR.school.h); }
      }
      if ((slow -= dt) <= 0) { slow = 0.5; if (M.count() || homeLevel() >= 7) sync(p); }
      const near = inBox(p, { x0: AIR.hall.x0, x1: AIR.apron.x1, z0: AIR.hall.z0, z1: AIR.apron.z1 }, 40) || nearCraft(p); idle = !near; if (jobs.prompting()) return; if (near) outside(p); else if (hintKey) prompt(null);
    },
    frame(alpha, real) { if (work) try { work.frame(alpha, real); } catch (e) { ctx.warn('מסוקי העבודה (ציור): ' + (e && (e.stack || e.message))); work = null; } },
    save() { for (const o of M ? M.list() : []) o.fly = false; for (const [id, vid] of live) { if (call('player', 'vehicle') === vid) { const v = C.get(vid), o = M.byId(id); if (v && o) { o.fly = true; o.at = { x: +v.x.toFixed(2), y: +v.y.toFixed(2), z: +v.z.toFixed(2), h: +(v.heading || 0).toFixed(3) }; } } } return M ? M.save() : loadedSlice || null; },
    load(s) { gotLoad = true; if (M) M.load(s); else loadedSlice = s; },
    snapshot: () => (M ? { owned: M.list().map((o) => o.m + ':' + (typeof o.at === 'object' ? 'out' : o.at)), lic: Object.keys(M.licenses()).filter((k) => M.has(k)), session: ses ? ses.mode + ':' + ses.kind : null } : {}),
    dispose() { if (jobs) jobs.reset(); if (work) work.dispose(); for (const id of [...live.keys()]) hideCraft(id); if (rings) rings.dispose(); if (bar) bar.dispose(); if (board) board.close(); }, api,
  };
}
