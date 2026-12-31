// מטרות לטווח ארוך (goals): הישגים, דרגות מקצוע עם משימה מיוחדת ותג זהב, גביעים בבית, מצב צילום וסיכום "כמה עשיתי".
// ההגדרות — data/goals/goals.json; החישוב — rules.js; הנתונים מהמערכות — facts.js. המסך — ui/apps/goals.js.
// קל: שום דבר לא נבדק בפריים. אירוע מסמן "צריך לבדוק", והבדיקה עצמה לכל היותר פעם ב-2 שניות (וגם פעם ב-20 שניות, למרחקים).
// הישג חדש מחכה לרגע פנוי ואז מוצג; כמה יחד — הודעה אחת. שחקן קיים (שמירה בלי goals) מקבל הכול בהודעה מסכמת אחת.
// למערכות אחרות: goals.bump('שם', כמה) למונה, goals.mark('places' | 'shops' | …, מזהה) לדבר שנספר פעם אחת.
import { fresh, restore, unlock, row, nearest, openSpecial, specialDone, isGold, golds, percent, SPECIAL_MUL, MAX_RANK } from './rules.js';
import { createFacts } from './facts.js';
import { createAlbum } from './album/index.js';
import { collect } from '../ui/destinations.js';
import { flightView } from '../../shared/flight_view.js';
import { PORT } from '../../shared/portstate.js';

const EVERY = 120, SLOW = 1200, STEP = 30; // צעדים של 1/60
const JOB_ID = { race: 'racing', races: 'racing', towing: 'tow' };
const DIRTY = ['mission:completed', 'job:completed', 'race:finished', 'activity:collected', 'activity:stunt', 'photo:taken', 'business:bought', 'business:sold', 'garage:upgraded', 'garage:vehicle', 'economy:unlocked',
  'home:upgraded', 'growth:stage', 'fishing:landed', 'funpark:achievement', 'farm:sold', 'farm:work', 'money:changed'];

export default function create() {
  let ctx = null, cfg = null, defs = [], byId = new Map(), S = fresh(), F = null;
  let tick = 0, dirty = true, loaded = false, summary = false, ready = false, tellAt = 0, rows = null, spots = [], photo = null, shelf = null, hits = 0, jobOn = null, cam = null, album = null;
  const p = {}, last = { x: NaN, z: NaN, vid: null, boat: false };
  const call = (id, fn, ...a) => { try { const A = ctx.api(id), f = A && A[fn]; return typeof f === 'function' ? f(...a) : undefined; } catch { return undefined; } };
  const day = () => ctx.clock.day;
  const bump = (k, n = 1) => { if (typeof k === 'string' && Number.isFinite(n)) { S.n[k] = Math.round(((S.n[k] || 0) + n) * 10) / 10; if (n >= 1 && !/M$|Sec$/.test(k)) dirty = true; } };
  const top = (k, v) => { if (v > (S.n[k] || 0)) { S.n[k] = Math.round(v * 10) / 10; dirty = true; } };
  const mark = (set, id) => { const L = S.seen[set]; if (!L || id == null || id === '' || L.includes(String(id))) return false; L.push(String(id)); dirty = true; return true; };

  // ---------- הבדיקה ----------
  function check() {
    dirty = false; if (!defs.length) return;
    F.begin(); const won = unlock(S, defs, F.have, day()); if (!won.length) return;
    for (const d of won) S.tell.push(d.id);
    call('ui', 'refreshCareer');
    ctx.emit('goals:earned', { ids: won.map((d) => d.id), total: Object.keys(S.got).length, summary });
  }
  // ההודעה: כשפנוי (לא במשימה, בשיחה, בתפריט או בזמן דיבור). אחרי טעינה של שחקן קיים — הודעה אחת על הכול
  function tell() {
    if (!S.tell.length || !call('ui', 'quiet')) return;
    const L = S.tell.map((id) => byId.get(id)).filter(Boolean), many = summary; S.tell = []; summary = false; if (!L.length) return;
    const best = L.slice().sort((a, b) => b.tier - a.tier)[0], names = L.map((d) => d.name);
    call('audio', 'play', 'level', { volume: 0.7 });
    if (L.length === 1) call('ui', 'goalCard', { art: best.art, tier: best.tier, k: best.hidden ? 'הפתעה! הישג חדש' : 'הישג חדש', t: best.name, s: best.desc + (best.cup ? ' · גביע חדש על המדף בבית' : '') });
    else call('ui', 'goalCard', { art: { kind: 'trophy2' }, tier: many ? 3 : Math.min(2, best.tier), big: many, k: 'הישגים', t: many ? `${L.length} הישגים כבר שלך` : `${L.length} הישגים חדשים`, s: many ? 'כל מה שעשית עד היום נספר. הכול בטלפון (P), ב"הישגים"' : names.slice(0, 2).join(' · ') + (names.length > 2 ? ` ועוד ${names.length - 2}` : '') });
  }

  // ---------- מה שרק כאן נספר: מרחקים, מהירות, לילה, גשם, מקומות וחיות — דגימה כל חצי שנייה ----------
  function sample() {
    const P = ctx.api('player'), q = P && P.positionInto ? P.positionInto(p) : null; if (!q || !Number.isFinite(q.x)) return;
    const vid = call('player', 'vehicle') || null;
    if (vid !== last.vid) { last.vid = vid; last.boat = false; if (vid) { const v = call('vehicles', 'get', vid), sp = v && call('vehicles', 'spec', v.type); last.boat = !!(sp && sp.kind === 'boat'); if (v) mark('types', v.type); } last.x = NaN; }
    const d = Math.hypot(q.x - last.x, q.z - last.z); last.x = q.x; last.z = q.z;
    const carried = flightView.on || PORT.onFerry || (!vid && d > 9 * STEP / 60); // טיסה, מעבורת, רכבל: לא נסיעה, לא הליכה ולא שיא מהירות
    if (d > 0.05 && d < 60 && !carried) {
      if (!vid) bump('walkM', d); else if (last.boat) bump('boatM', d);
      else { bump('driveM', d); if (wet()) bump('rainM', d); const t = ctx.clock.tod; if (t >= 1 && t < 4 && Math.abs(q.kmh || 0) > 15) bump('nightSec', STEP / 60); }
    }
    if (vid && !last.boat && !carried) { const k = Math.abs(q.kmh || 0); if (k > (S.n.topKmh || 0) + 1) top('topKmh', Math.floor(k)); }
    if (vid || tick % (STEP * 4)) return;
    for (const s of spots) if (Math.abs(s.x - q.x) < 6 && Math.abs(s.z - q.z) < 6) mark('places', s.g);
    if (S.seen.animals.length < 6) {
      for (const a of call('animals', 'near', q.x, q.z, 8) || []) if (a.kind !== 'cat' || Math.hypot(a.x - q.x, a.z - q.z) < 4.5) mark('animals', a.kind);
      if (!S.seen.animals.includes('dolphin')) for (const a of call('animals', 'dolphins') || []) if (a.t > 0 && a.t < 9 && Math.hypot(a.x - q.x, a.z - q.z) < 260) mark('animals', 'dolphin');
    }
  }
  const wet = () => { const w = call('render', 'weather'); return w === 'rain' || w === 'storm'; };
  // מקומות עם דלת משלהם, שאין להם אירוע כניסה (מגדל השעון, המבצר, בית הכנסת, הרכבל…): נספרים כשעומדים בפתח
  let groups = 0;
  function places() {
    if (groups) return groups;
    try { const L = collect({ ctx, api: call }); groups = new Set(L.map((r) => r.group)).size; spots = L.filter((r) => r.src === 'special' && !/^(garage_|mall$|terminal$|skytower$|player_home$)/.test(r.group)).map((r) => ({ g: r.group, x: r.x, z: r.z })); } catch (e) { ctx.warn('מקומות: ' + (e && e.message)); }
    return groups;
  }

  // ---------- מה נספר מאירועים ----------
  function wire() {
    ctx.on('album:hung', () => { if (inHome) showWalls(); });
    ctx.on('album:photo', () => { dirty = true; }); ctx.on('album:done', () => { dirty = true; }); ctx.on('fishing:landed', () => { if (album) ctx.defer(() => album.prizes().forEach((w) => call('ui', 'toast', `השלמת אלבום: ${w.name}${w.n ? ` · +₪${w.n.toLocaleString('he-IL')}` : ''}`, { kind: 'ok', icon: 'image', ms: 6000 })), { key: 'goals.albumFish' }); });
    for (const t of DIRTY) ctx.on(t, () => { dirty = true; });
    ctx.on('player:district', (e) => { if (e && e.id) mark('districts', e.id); });
    ctx.on('rooms:enter', (e) => e && !/^(keeper|recipe)/.test(e.building) && mark('places', 'room_' + e.building));
    ctx.on('inside:entered', (e) => e && mark('places', 'shop_' + e.brand));
    for (const [t, g] of [['mall:entered', 'mall'], ['terminal:entered', 'terminal'], ['skytower:entered', 'skytower'], ['farm:visited', 'farm']]) ctx.on(t, () => mark('places', g));
    ctx.on('growth:interior', (e) => { if (e && e.inside) mark('places', 'garage_' + e.place); });
    ctx.on('home:entered', (e) => { if (!e) return; mark('places', e.poi); if (e.house !== 'player') return; inHome = true; if (shelf) showShelf(); else loadShelf(); });
    ctx.on('home:exited', (e) => { if (e && e.house === 'player') { inHome = false; if (shelf) shelf.hide(); if (walls) walls.hide(); } });
    for (const t of ['inside:bought', 'mall:bought', 'terminal:bought']) ctx.on(t, (e) => e && mark('shops', t[0] + ':' + e.shop));
    ctx.on('photo:saved', () => bump('shots'));
    ctx.on('home:slept', () => bump('sleeps'));
    ctx.on('cablecar:arrived', () => bump('cable'));
    ctx.on('rail:depart', () => bump('rail'));
    ctx.on('police:escaped', (e) => { if (e && e.prev >= 3) bump('escape3'); });
    ctx.on('vehicle:landed', (e) => { if (e && e.vid === last.vid && e.airTime > 0.5) top('airSec', Math.min(10, e.airTime)); });
    // המשימה המיוחדת: "בלי פגיעה" נמדד מתחילת העבודה. נגיעה קלה (עד 4, ובקרקע עד 6) לא נחשבת
    ctx.on('job:started', (e) => { jobOn = e ? JOB_ID[e.job] || e.job : null; hits = 0; if (S.arm && S.arm.job === jobOn) call('ui', 'toast', `משימה מיוחדת · דרגה ${S.arm.rank}: ${jobOn === 'racing' ? 'מנצחים' : 'בלי פגיעה'}, ופי ${SPECIAL_MUL} בשכר`, { kind: 'info', icon: 'badge', ms: 5200 }); });
    ctx.on('vehicle:collision', (e) => { if (jobOn && e && e.vid === last.vid && (e.impulse || 0) > (e.other === 'terrain' ? 6 : 4)) hits++; });
    ctx.on('mission:failed', () => { jobOn = null; });
    ctx.on('job:completed', (e) => {
      const job = e ? JOB_ID[e.job] || e.job : null; jobOn = null; if (!job) return;
      const r = specialDone(S, job, e.pay, job === 'racing' ? (e.pay || 0) > 0 : hits === 0); if (!r) return;
      if (!r.ok) { call('ui', 'toast', 'המשימה המיוחדת דורשת עבודה בלי פגיעה — היא נשארת פתוחה', { kind: 'warn', icon: 'badge', ms: 5200 }); return; }
      dirty = true; const gold = r.rank >= MAX_RANK, name = nameOf(job);
      if (r.bonus) call('economy', 'add', r.bonus, 'job:' + job + ':special');
      call('ui', 'toast', `המשימה המיוחדת הושלמה: ${name}, דרגה ${r.rank} · +₪${r.bonus.toLocaleString('he-IL')}`, { kind: 'ok', icon: 'badge', ms: 6000 });
      ctx.emit('goals:special', { job, rank: r.rank, bonus: r.bonus, gold });
      if (gold) { badge(); call('ui', 'toast', 'תג זהב על חולצת הצוות! לובשים אותה בארון שבבית', { kind: 'ok', icon: 'badge', ms: 7000 }); }
    });
    ctx.on('job:rank', (e) => { if (e && e.rank >= 2) call('ui', 'toast', `נפתחה משימה מיוחדת ב${nameOf(e.job)} — בטלפון, ב"הישגים"`, { kind: 'info', icon: 'badge', ms: 5200 }); });
    ctx.on('core:loaded', () => { if (!loaded) S = fresh(); if (!loaded) { summary = true; backfill(); } loaded = false; rows = null; dirty = true; tellAt = tick + 240; last.x = NaN; badge(); });
    ctx.on('ui:newgame', () => { S = fresh(); summary = false; rows = null; });
    ctx.on('core:ready', () => { ready = true; tellAt = tick + 240; ctx.defer(places, { key: 'goals.places' }); ctx.defer(loadShelf, { key: 'goals.shelf' }); badge(); });
  }
  // שמירה מלפני ההישגים: המקומות שהסיפור לקח אליהם כבר נחשבים (השאר נקרא מהמערכות עצמן)
  function backfill() {
    F.begin(); for (const [m, L] of Object.entries((cfg && cfg.seenBy) || {})) if (F.done(m)) for (const g of L) mark('places', g === 'garage' ? 'garage_g1' : g);
    if ((call('farm', 'info') || {}).visited) mark('places', 'farm');
    for (const v of F.cars()) if (!v.boat) mark('types', v.type);
  }
  // המדף בבית (shelf.js) — הקוד נטען אחרי שהמשחק עלה, והגביעים נבנים בכניסה לבית
  let shelfP = null, inHome = false, walls = null;
  const loadShelf = () => shelfP || (shelfP = Promise.all([import('./shelf.js'), import('./walls.js')]).then(([m, mw]) => { walls = mw.createWalls({ ctx, call, album: () => album }); shelf = m.createShelf({ ctx, call, cups: () => wins(), dayText: (d) => (!d ? '' : d === day() ? 'היום' : `ביום ${d}`) }); if (inHome) showShelf(); return shelf; }).catch((e) => { shelfP = null; ctx.warn('מדף הגביעים: ' + (e && e.message)); return null; }));
  // כל מה שמקבלים עליו גביע בבית: ההישגים שיש להם גביע, וכל מירוץ שניצחת בו (שיאי הדיג — על קיר הדגים, fishing/life/trophy.js)
  const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const wins = () => all().filter((g) => g.cup).concat((call('missions', 'racesWon') || []).map((q) => ({ id: 'won-' + q.id, name: q.name, desc: q.time > 0 ? `ניצחת במירוץ. השיא שלך: ${mmss(q.time)}` : 'ניצחת במירוץ', tier: 1, top: 'flag', cup: true, art: { kind: 'flag' }, on: true, day: 0 })));
  const showWalls = () => { if (walls) walls.show().catch((e) => ctx.warn('תמונות בבית: ' + (e && e.message))); };
  function showShelf() { check(); showWalls(); try { shelf.show(); } catch (e) { ctx.warn('מדף הגביעים: ' + (e && e.message)); shelf.hide(); } }
  const nameOf = (id) => { const j = (call('economy', 'jobs') || []).find((q) => q.id === id); return (j && j.name) || 'עבודה'; };
  // תג הזהב על חולצת הצוות (player/human.js): כמה תגים יש — הבגד מתעדכן פעם אחת כשזה משתנה
  const badge = () => call('player', 'setCrewBadge', golds(S).length);

  // ---------- המסך ----------
  const AREAS = () => (cfg ? cfg.areas : []);
  function all() { F.begin(); return defs.map((d) => row(S, d, F.have, F.done)); }
  /** "כמה עשיתי": [{ id, name, have, n, app }] — רק ממה שהמערכות סופרות */
  function totals() {
    F.begin(); const t = F.side(), j = F.fish(), J = F.jobs(), out = [], add = (id, name, have, n, app, pic) => { if (n > 0) out.push({ id, name, have: Math.min(have, n), n, app, pic }); };
    const story = F.list().filter((q) => /^m\d+$/.test(q.id)), side = F.list().filter((q) => !/^m\d+$/.test(q.id) && q.kind !== 'job' && q.kind !== 'race' && q.kind !== 'photo');
    add('story', 'משימות הסיפור', F.have('story'), story.length, 'team', 'gl_light');
    add('side', 'סיפורי צד', F.have('side'), side.length + (t.gigsN || 0), 'team', 'talk');
    add('places', 'מקומות שנכנסת אליהם', S.seen.places.length, places(), 'map', 'door');
    add('districts', 'אזורי העיר', S.seen.districts.length, 9, 'map', 'gl_compass');
    add('cars', 'רכבים', F.have('cars'), ((call('economy', 'garageView') || {}).vehicles || []).length, 'garage', 'ride');
    add('biz', 'נכסים ועסקים', F.have('biz'), F.biz().length, 'business', 'store');
    add('jobs', 'דרגות במקצועות', J.reduce((a, q) => a + q.rank - 1, 0), J.length * (MAX_RANK - 1), 'goals', 'badge');
    add('home', 'רמות הבית', F.have('homeExt') + F.have('homeInt') - 2, 14, 'house', 'home8');
    add('races', 'מירוצים', t.races || 0, t.racesN || 0, 'team', 'flag');
    add('stunts', 'קפיצות פעלול', t.stunts || 0, t.stuntsN || 0, 'team', 'gl_ramp');
    add('fish', 'מיני דגים', F.have('species'), j ? j.species.length : 0, 'fish', 'fish');
    add('pages', 'דפי היומן', t.pages || 0, t.pagesN || 0, 'journal', 'gl_book');
    if (album) { const q = album.stat('all'); add('album', 'עמודי אלבום', q.have, q.n, 'gallery', 'gl_camera'); }
    add('photos', 'צילומים לרדיו', t.photos || 0, t.photosN || 0, 'team', 'gl_camera');
    add('goals', 'הישגים', Object.keys(S.got).filter((id) => byId.has(id)).length, defs.length, 'goals', 'trophy2');
    return out;
  }
  const api = {
    list: () => all(), areas: () => AREAS().map(([id, name, app]) => ({ id, name, app })),
    nearest: (n) => nearest(all(), n), count: () => ({ have: Object.keys(S.got).filter((id) => byId.has(id)).length, n: defs.length }),
    xp: () => api.count().have * ((cfg && cfg.xp) || 0),
    bump, mark, seen: (set) => (S.seen[set] || []).slice(), stat: (k) => { F.begin(); return F.have(k); }, check: () => { check(); return S.tell.slice(); },
    totals, percent: () => percent(totals()),
    /** דרגות המקצוע: כל עבודה מ-economy.jobs() עם המשימה המיוחדת שלה */
    careers: () => { F.begin(); return F.jobs().map((j) => ({ ...j, max: MAX_RANK, gold: isGold(S, j.id), did: (S.sp[j.id] || []).slice(), special: j.count ? openSpecial(S, j.id, j.rank) : null, armed: !!(S.arm && S.arm.job === j.id) })); },
    arm(job) { const j = api.careers().find((q) => q.id === job); if (!j || !j.special || !j.unlocked) return false; S.arm = { job, rank: j.special }; ctx.emit('goals:arm', { ...S.arm }); return true; },
    disarm() { S.arm = null; return true; }, golds: () => golds(S),
    /** הגביעים של הבית (home/mine): הרשימה, ומפתח שמשתנה כשנוסף גביע */
    wins, cupOpen: () => !!(shelf && shelf.open), winsKey: () => Object.keys(S.got).length + '.' + ((call('missions', 'tally') || {}).races || 0), openCups: (x, z, f) => !!(shelf && shelf.openAt(x, z, f)),
    myStuff: () => { const c = api.count(); return c.have ? [{ cat: 'prizes', id: 'goals', name: 'הישגים', sub: `${c.have} מתוך ${c.n}`, app: 'goals' }] : []; },
    /** האלבומים של מצלמת הטלפון (album/index.js) */
    album: () => album, frames: () => call('home', 'frameNames') || [], hungNow: () => (walls ? walls.shown() : []),
    photo: () => { const P = call('ui', 'photo'); return !!(P && P.open()); }, photoOpen: () => !!(photo && photo.on), shelf: () => (shelf && shelf.on ? { spot: shelf.spot(), slots: shelf.slots, places: shelf.places(), open: shelf.open } : null), loadShelf,
  };

  return {
    id: 'goals', needs: ['player', 'economy', 'missions', 'ui', 'home', 'fishing', 'animals'],
    async init(c) {
      ctx = c; cfg = await ctx.data.json('goals/goals.json'); if (!cfg || !Array.isArray(cfg.goals)) throw new Error('data/goals/goals.json חסר');
      defs = cfg.goals; byId = new Map(defs.map((d) => [d.id, d])); F = createFacts(call, () => S, () => album); wire();
      try { const A = createAlbum({ ctx, call, state: () => S, changed: () => { dirty = true; } }); await A.init(); album = A; } catch (e) { ctx.warn('האלבום: ' + (e && e.message)); }
    },
    update() {
      tick++; if (!ready && !ctx.test) return;
      if (inHome && shelf) shelf.step(ctx.input);
      if (tick % STEP === 0) sample();
      if (tick % 60 === 0 && S.tell.length && tick > tellAt) tell();
      if ((dirty && tick % EVERY === 0) || tick % SLOW === 0) check();
    },
    // אחרונה בתור: מצלמת הצילום (ui/photo.js) קודמת לכל מצלמה אחרת
    frame(alpha, real) { const P = photo || (photo = call('ui', 'photo') || null); if (P && P.on) { P.frame(real); return; } const C = cam || (cam = call('ui', 'camera') || null); if (C && C.on) { C.frame(real); return; } if (inHome && shelf) shelf.frame(Math.min(0.1, real || 1 / 60)); },
    save: () => ({ v: 1, got: { ...S.got }, tell: S.tell.slice(), n: { ...S.n }, seen: Object.fromEntries(Object.entries(S.seen).map(([k, v]) => [k, v.slice()])), sp: JSON.parse(JSON.stringify(S.sp)), arm: S.arm ? { ...S.arm } : null, album: JSON.parse(JSON.stringify(S.album)) }),
    load(s) { if (!s || !s.v) return; S = restore(s); loaded = true; },
    snapshot: () => ({ ready: defs.length > 0, got: Object.keys(S.got).length, of: defs.length, tell: S.tell.length, n: { ...S.n }, seen: Object.fromEntries(Object.entries(S.seen).map(([k, v]) => [k, v.length])), arm: S.arm, golds: golds(S) }),
    dispose() { if (shelf) shelf.hide(); if (album) album.dispose(); },
    api,
  };
}
