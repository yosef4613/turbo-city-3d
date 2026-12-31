// מוסך טורבו גדל (growth) — מכונה 27, גרסה 2 סבב 3. התוכנית: docs/v2/GARAGE_GROWTH_PLAN.md. הנתונים: data/garage/growth.json.
// חמישה שלבים: המוסך של זאב → שיפוץ והרחבה → הסניף (תחנת החילוץ) → המתחם החדש (מעבר) → מטה צוות טורבו.
// כל שלב נפתח אחרי משימה בסיפור (missions.isDone), בכסף (economy.spend) ובמוניטין (economy.career / jobs). אחרי הקנייה —
// אתר בנייה לכמה שעות משחק, ואז השלב נפתח. שלב 4 מעביר את ה-POI ‏garage_turbo למתחם (world שואלת את pois() — כמו player_home),
// כך שכל המשימות, הגרר, זאב/שבתאי/יוני ואפליקציית המוסך עוברים איתו בלי לערוך אף משימה.
// הכנסה לשעת משחק (clock:hour), תוספת לשכר עבודות הצוות (job:completed), מדד "טורבו מול מגה", הודעות בטלפון (טקסט בלבד),
// והצי בצבעי טורבו ברחובות (fleet.js, traffic.spawnAi). הבניינים — world3d.js (נטען ב-import(), קובץ משלו).
// ?growth=N — קפיצה לשלב N (בדיקות / הבעלים).
import { createFleet } from './fleet.js';
import { interiorPlaces } from './frames.js';

export const GROWTH_API = ['stage', 'info', 'stages', 'invest', 'grant', 'pois', 'poi', 'index', 'lot', 'site', 'setStage', 'finishBuild', 'fleet', 'interior', 'story', 'solidAt'];

export default function create() {
  let ctx = null, cfg = null;
  // ---- המצב (נשמר) ----
  let stage = 1;
  let build = null;            // {stage, until (שעת משחק מוחלטת)} — אתר בנייה
  const seen = new Set();      // הודעות שכבר נשלחו (ready:N, opened:N, overtake…)
  let earned = 0, bonusPaid = 0;
  // ---- ריצה ----
  let world3d = null, w3dLoading = false, w3dFailed = false, liftHold = false, fleetHold = false;
  let fleet = null;
  let interiors = null; // מנוע הפנים (interior/core.js): נכנסים ברגל לכל שלב
  let tick = 0;
  let poiKey = '';
  let lastHour = null;
  let forced = 0;

  const A = (id) => { try { return ctx.api(id); } catch (e) { return null; } };
  const call = (id, fn, ...a) => { const s = A(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch (e) { return undefined; } };
  const absHour = () => (ctx.clock.day - 1) * 24 + ctx.clock.tod;
  const S = (n) => (cfg ? cfg.stages.find((s) => s.id === n) : null);
  const lot = () => (cfg ? cfg.lots[cfg.lot] || cfg.lots.A : null);
  const fmt = (t, o) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => (o[k] != null ? o[k] : m));
  const missionsOk = () => (ctx.status ? ctx.status('missions') === 'ok' : true);
  const freeRoam = () => !ctx.test && !missionsOk();
  const isDone = (id) => !id || freeRoam() || !!call('missions', 'isDone', id);
  const rank = () => { const c = call('economy', 'career'); return c && Number.isFinite(c.rank) ? c.rank : 1; };
  const jobsDone = () => { const j = call('economy', 'jobs'); return Array.isArray(j) ? j.reduce((n, x) => n + (x.count || 0), 0) : 0; };
  const money = () => { const m = call('economy', 'money'); return Number.isFinite(m) ? m : 0; };
  const RANKS = ['מתחיל', 'מקצוען', 'ותיק', 'מומחה', 'אגדה'];
  const missionTitle = (id) => { const l = call('missions', 'list'); const m = Array.isArray(l) ? l.find((x) => x.id === id) : null; return m ? m.title : id; };
  const activeMission = () => !!call('missions', 'active');

  function msg(from, key, o = {}, once = key) {
    if (once && seen.has(once)) return;
    if (once) seen.add(once);
    const text = fmt(cfg.messages[key], o);
    if (!text) return;
    call('ui', 'phoneMessage', from, text, { app: 'team' });
  }

  // ---------- המדד: טורבו מול מגה ----------
  function index() {
    const s = S(stage) || { score: 10 };
    const js = Math.min(cfg.jobScore.max, Math.floor(jobsDone() / cfg.jobScore.per));
    let mega = cfg.mega.base;
    for (const [id, d] of Object.entries(cfg.mega.drops)) if (call('missions', 'isDone', id)) mega -= d;
    const turbo = s.score + js;
    return { turbo, mega, passed: turbo > mega, stage, jobs: js };
  }

  // ---------- התנאים לשלב הבא ----------
  function status(n) {
    const s = S(n);
    if (!s) return null;
    const owned = stage >= n;
    const building = !!(build && build.stage === n);
    const reasons = [];
    if (!owned && !building) {
      if (n !== stage + 1) reasons.push('קודם השלב הקודם');
      if (!isDone(s.after)) reasons.push(`נפתח אחרי המשימה "${missionTitle(s.after)}"`);
      if (rank() < s.rank) reasons.push(`דרגת הצוות: ${RANKS[s.rank - 1] || s.rank}`);
      if (jobsDone() < s.jobs) reasons.push(`${s.jobs} עבודות צוות (עשית ${jobsDone()})`);
      if (build) reasons.push('בנייה אחרת עוד לא נגמרה');
      if (money() < s.price) reasons.push(`חסרים ${s.price - money()} ₪`);
    }
    return {
      id: s.id, key: s.key, name: s.name, short: s.short, desc: s.desc, price: s.price, income: s.income, jobBonus: s.jobBonus, fleet: s.fleet,
      bays: s.bays, totalBays: s.totalBays, area: s.area, height: s.height, rooms: s.rooms,
      after: s.after, afterTitle: missionTitle(s.after), rank: s.rank, rankName: RANKS[s.rank - 1] || '', jobs: s.jobs,
      owned, building, until: building ? Math.round(build.until * 100) / 100 : null,
      hoursLeft: building ? Math.max(0, Math.round((build.until - absHour()) * 10) / 10) : null,
      can: !owned && !building && reasons.length === 0, reasons,
    };
  }

  function invest(n = stage + 1) {
    const st = status(n);
    if (!st || !st.can) return { ok: false, reasons: st ? st.reasons : ['אין שלב כזה'] };
    const s = S(n);
    if (s.price > 0) {
      const ok = call('economy', 'spend', s.price, 'garage:growth:' + s.key);
      if (ok === false) return { ok: false, reasons: ['אין מספיק כסף'] };
    }
    if (s.build > 0) {
      build = { stage: n, until: absHour() + s.build };
      ctx.emit('growth:building', { stage: n, until: build.until });
      msg('rivi', 'started', { name: s.name, hours: s.build <= 1 ? 'שעה' : s.build === 2 ? 'שעתיים' : s.build + ' שעות' }, null);
      refresh3d();
    } else complete(n);
    return { ok: true, stage: n, building: !!build };
  }

  // מימון מתוך הסיפור (מכונה 68, החלטת הבעלים 23.12): השלב הוא חובה ברצף הראשי, ולכן הוא נפתח בלי מחיר, דרגה ועבודות.
  // בנייה שכבר התחילה בכסף של השחקן — נגמרת עכשיו, והכסף חוזר אליו.
  function grant(n) {
    n = Math.min(5, Math.round(n) || 0);
    if (stage >= n) return false;
    for (let k = stage + 1; k <= n; k++) {
      if (build && build.stage === k && S(k).price > 0) call('economy', 'add', S(k).price, 'garage:growth:grant');
      complete(k);
    }
    return true;
  }

  function complete(n) {
    const prev = stage;
    stage = Math.max(stage, n);
    if (build && build.stage <= n) build = null;
    ctx.emit('growth:stage', { stage, prev });
    syncFlag();
    const s = S(stage);
    msg('rivi', 'opened', { name: s.name }, 'opened:' + stage);
    if (stage >= 4 && prev < 4) {
      msg('rivi', 'moved', { lot: lot().name }, 'moved');
      msg('zeev', 'zeev', {}, 'zeev');
    }
    syncPois(true);
    refresh3d();
    if (fleet) fleet.setCount(s.fleet || 0);
    checkOvertake();
  }

  // הדגל growth_stage במשימות (מכונה 31 פותחת לפיו את משימות הצמיחה g2–g5) — יחד עם האירוע growth:stage
  function syncFlag() { const M = A('missions'); if (M && typeof M.flag === 'function' && M.flag('growth_stage') !== stage) call('missions', 'setFlag', 'growth_stage', stage); }

  function checkOvertake() {
    const ix = index();
    if (ix.passed && !seen.has('overtake')) { msg('rivi', 'overtake', {}, 'overtake'); ctx.emit('growth:overtake', ix); refresh3d(); }
  }

  // ---------- הבנייה בסיפור (משימות g2–g5, שלב grow) ----------
  // story(n, t): t<1 — רק מציגים בעולם את אתר הבנייה של שלב n (בלי כסף, בלי שעות, לא נשמר); t>=1 — השלב נפתח (grant של מכונה 68
  // אם קיימת, אחרת כמו complete), בלי הודעות "נפתח!" — הסיפור עצמו מספר. בנייה ששולמה ועוד לא נגמרה — הכסף חוזר. story(n, null) — מסתירים
  let show = null; // {stage, t}
  function story(n, t = 1) {
    if (stage >= n || t === null || !S(n)) { const had = !!show; show = null; if (had) refresh3d(); return stage >= n; }
    if (t < 1) { show = { stage: n, t: Math.max(0, t) }; refresh3d(); return true; }
    show = null;
    for (let i = stage + 1; i <= n; i++) seen.add('opened:' + i).add('ready:' + i);
    if (n >= 4) seen.add('moved').add('zeev').add('gideon');
    if (typeof api.grant === 'function') { api.grant(n); if (stage >= n) return true; }
    if (build && build.stage <= n) call('economy', 'add', S(build.stage).price, 'garage:growth:refund');
    complete(n);
    return true;
  }

  // ---------- ה-POI ----------
  // garage_turbo — רק משלב 4 (המתחם); turbo_branch — משלב 3
  function pois() {
    const out = [];
    if (!cfg) return out;
    if (stage >= 3) {
      const b = cfg.branch, f = [Math.sin(b.heading), -Math.cos(b.heading)];
      out.push({ id: b.id, kind: 'place', name: b.name, x: r1(b.x + f[0] * (b.d / 2 + 4)), z: r1(b.z + f[1] * (b.d / 2 + 4)), heading: wrap(b.heading + Math.PI), building: null });
    }
    if (stage >= 4) {
      const L = lot(), f = [Math.sin(L.heading), -Math.cos(L.heading)];
      // נקודת ההגעה: על הרחבה מול האולם (במרכז המגרש, קצת לפנים) — פונה אל האולם
      out.push({ id: 'garage_turbo', kind: 'place', name: 'המוסך של טורבו', x: r1(L.x + f[0] * 4), z: r1(L.z + f[1] * 4), heading: wrap(L.heading + Math.PI), radius: 22, building: null });
    }
    return out;
  }
  const r1 = (v) => Math.round(v * 10) / 10;
  const wrap = (h) => { h %= Math.PI * 2; return h < 0 ? h + Math.PI * 2 : h; };
  function syncPois(force) {
    const key = JSON.stringify(pois());
    syncPlace();
    if (!force && key === poiKey) return;
    poiKey = key;
    ctx.emit('growth:poi', { pois: pois(), stage });
  }
  // תפריט המקום (F — ui/places.js) לסניף: "טורבו גדל" (השלבים וההשקעה). המוסך עצמו — מובנה ב-places לפי ה-POI garage_turbo
  let placeOn = false;
  function syncPlace() {
    const b = pois().find((p) => p.id === 'turbo_branch');
    if (b) {
      call('ui', 'addPlace', { id: 'turbo_branch', name: b.name, sub: 'השלבים של טורבו וההשקעה הבאה', x: b.x, z: b.z, r: 26, app: ['growth'], open: () => { call('ui', 'openPhone', 'growth'); return true; } });
      placeOn = true;
    } else if (placeOn) { call('ui', 'removePlace', 'turbo_branch'); placeOn = false; }
  }

  // ---------- הבניינים ----------
  function refresh3d() {
    if (world3d) { try { world3d.set(view()); } catch (e) { w3dFailed = true; ctx.warn && ctx.warn('growth', e && e.message); } return; }
    if (w3dLoading || w3dFailed) return;
    w3dLoading = true;
    import('../city/growth/world3d.js').then((m) => {
      world3d = m.createGrowthWorld(ctx);
      if (liftHold) world3d.holdLift(true);
      if (fleetHold) world3d.holdFleet(true);
      world3d.set(view());
    }).catch((e) => { w3dFailed = true; ctx.warn && ctx.warn('growth', e && e.message); }).finally(() => { w3dLoading = false; });
  }
  const view = () => ({ stage, build: show && show.stage > stage ? { ...show } : build ? { stage: build.stage, t: buildT() } : null, lot: lot(), branch: cfg.branch, annex: cfg.annex, overtake: seen.has('overtake') });
  const buildT = () => { if (!build) return 0; const s = S(build.stage); const tot = (s && s.build) || 1; return Math.max(0, Math.min(1, 1 - (build.until - absHour()) / tot)); };

  // בניין או גדר חדשים נבנו על מי שכבר עומד שם (שמירה ישנה, רכב שחנה על קו הגדר): מזיזים אותו למקום הפנוי הקרוב
  let freedKey = '';
  function freeStuck() {
    const i = world3d && world3d.info && world3d.info(), key = i ? `${i.stage}|${i.build || 0}` : '';
    if (!key || key === freedKey) return;
    freedKey = key;
    const V = A('vehicles'), P = A('player'), hit = (x, z, h, l, w) => {
      const fx = Math.sin(h), fz = -Math.cos(h);
      for (let a = -l; a <= l + 0.01; a += l / 6) for (const c of [-w, 0, w]) if (world3d.solidAt(x + fx * a - fz * c, z + fz * a + fx * c, 0.25)) return true;
      return false;
    };
    const spot = (x, z, test) => {
      for (let r = 1; r <= 16; r += 0.75) for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (!test(X, Z)) return { x: X, z: Z }; }
      return null;
    };
    try {
      const mine = P && P.vehicle ? P.vehicle() : null;
      for (const v of (V && V.list && V.list()) || []) {
        if (v.id !== mine && v.driver && v.driver !== 'player') continue; // רכבי התנועה — של מערכת התנועה
        const h = v.heading || 0, T = (x, z) => hit(x, z, h, 2.6, 1.05);
        if (!T(v.x, v.z)) continue;
        // לא מספיק שהמקום פנוי — צריך גם דרך לצאת (לא בין הגדר לגדר החיה): 9 מ' פנויים קדימה או אחורה
        const way = (x, z, d) => { for (let k = 3; k <= 9; k += 3) if (T(x + Math.sin(h) * k * d, z - Math.cos(h) * k * d)) return false; return true; };
        const q = spot(v.x, v.z, (x, z) => T(x, z) || !(way(x, z, 1) || way(x, z, -1))) || spot(v.x, v.z, T);
        if (q) V.teleport(v.id, { x: q.x, z: q.z, heading: h });
      }
      if (P && !mine) { const p = P.position(), T = (x, z) => world3d.solidAt(x, z, 0.35); if (p && T(p.x, p.z) && !(interiors && interiors.api.inside && interiors.api.inside())) { const q = spot(p.x, p.z, T); if (q) P.teleport(q.x, q.z, p.heading || 0); } }
    } catch (e) { ctx.warn && ctx.warn('growth: פינוי — ' + (e && e.message)); }
  }

  // ---------- אירועים ----------
  function onHour() {
    const h = absHour();
    if (lastHour == null) { lastHour = h; return; }
    // כמו העסקים (economy.onHour): שעה לכל היותר — הכנסה על זמן שמשחקים, לא על שינה או קפיצת שעון
    const n = Math.max(0, Math.min(1, Math.round(h - lastHour)));
    lastHour = h;
    const s = S(stage);
    if (s && s.income > 0 && n > 0) { const v = s.income * n; earned += v; call('economy', 'add', v, 'garage:growth:income'); }
  }
  function onJob(e) {
    const s = S(stage);
    if (!e || !s || !(s.jobBonus > 0) || !(e.pay > 0) || e.job === 'growth' || e.job === 'home') return; // תוספת לעבודות הצוות, לא למשימות הסיפור של המוסך
    const v = Math.round(e.pay * s.jobBonus);
    if (v > 0) { bonusPaid += v; call('economy', 'add', v, 'garage:growth:bonus'); }
  }
  function onMission() {
    // שלב חדש נפתח לקנייה → הודעה מריבי (פעם אחת לשלב)
    const n = stage + 1;
    const st = status(n);
    if (st && isDone(st.after) && !seen.has('ready:' + n)) msg('rivi', 'ready', { name: st.name }, 'ready:' + n);
    if (n === 4 && isDone(S(4).after)) msg('gideon', 'gideon', {}, 'gideon');
    checkOvertake();
  }

  function finishBuildIfDue(force) {
    if (!build) return false;
    if (!force && absHour() < build.until) return false;
    // משימת המוסך של השלב הזה כבר רצה: הסרטון שלה מריץ את השעון, פותח את השלב ומחזיר את הכסף (story). קודם הבנייה נגמרה באמצע
    // הסרטון, נכתב "מחזיר לך את מה ששילמת" — והכסף לא חזר
    { const a = call('missions', 'active'); if (!force && a && a.id === 'g' + build.stage) return false; }
    // המעבר (שלב 4) מחכה שהמשימה הפעילה תיגמר — שהיעד לא יזוז באמצע
    if (!force && build.stage === 4 && activeMission()) return false;
    complete(build.stage);
    return true;
  }

  const api = {
    stage: () => stage,
    info: () => ({ stage, build: build ? { ...status(build.stage) } : null, next: status(stage + 1), cur: status(stage), money: money(), rank: rank(), rankName: RANKS[rank() - 1] || '', jobs: jobsDone(), index: index(), earned, bonusPaid, lot: lot() ? { ...lot() } : null }),
    stages: () => (cfg ? cfg.stages.map((s) => status(s.id)) : []),
    invest: (n) => invest(n),
    grant: (n) => grant(n),
    pois: () => pois(),
    poi: (id) => pois().find((p) => p.id === id) || null,
    index: () => index(),
    lot: () => (lot() ? { ...lot() } : null),
    // לבדיקות: מה בנוי בעולם (מ-world3d)
    site: () => (world3d ? world3d.info() : { loading: w3dLoading, failed: w3dFailed }),
    // לבדיקות / ?growth: קפיצה לשלב (בלי כסף ובלי בנייה)
    setStage(n) {
      n = Math.max(1, Math.min(5, Math.round(n) || 1));
      build = null;
      const prev = stage;
      stage = n;
      ctx.emit('growth:stage', { stage, prev, forced: true });
      syncFlag();
      syncPois(true);
      refresh3d();
      if (fleet) fleet.setCount((S(stage) || {}).fleet || 0);
      return stage;
    },
    solidAt: (x, z, pad) => !!(world3d && world3d.solidAt && world3d.solidAt(x, z, pad)),
    // המתקן של האולם החדש מוסתר עד שמרכיבים אותו (משימה g2)
    holdLift(on) { liftHold = !!on; if (world3d && world3d.holdLift) world3d.holdLift(liftHold); },
    liftHeld: () => liftHold,
    // הצי החונה במתחם מפנה את המקום לצי האמיתי של המשימה (ch7_fleet.js hideParked)
    holdFleet(on) { fleetHold = !!on; if (world3d && world3d.holdFleet) world3d.holdFleet(fleetHold); },
    liftSlot: () => (world3d && world3d.liftSlot ? world3d.liftSlot() : null),
    finishBuild: () => finishBuildIfDue(true),
    story: (n, t) => story(n, t),
    fleet: () => (fleet ? fleet.info() : null),
    // הפנים: inside/state/place/places/enter(id)/exit/pos/walkTo/blocked/actions/run/info
    interior: () => (interiors ? interiors.api : null),
  };

  return {
    id: 'growth',
    needs: ['world', 'economy'],
    async init(c) {
      ctx = c;
      cfg = await ctx.data.json('garage/growth.json');
      if (!cfg || !Array.isArray(cfg.stages)) throw new Error('growth.json חסר');
      fleet = createFleet(ctx);
      try {
        const H = (x, z) => { const W = A('world'); const v = W && W.heightAt ? W.heightAt(x, z) : 0; return Number.isFinite(v) ? v : 0; };
        const m = await import('./interior/core.js');
        // נקרא בכל צעד: המקומות (עם גובה השטח מתחתיהם) משתנים רק עם השלב או המגרש
        let pk = '', pv = [];
        const places = () => { const k = stage + '|' + cfg.lot; if (k !== pk) { pv = interiorPlaces(stage, cfg, H, stage >= 4); pk = k; } return pv; };
        interiors = m.createInteriors(ctx, places);
      } catch (e) { interiors = null; ctx.warn && ctx.warn('growth: פנים — ' + (e && e.message)); }
      const f = ctx.params && ctx.params.get ? Number(ctx.params.get('growth')) : NaN;
      if (Number.isFinite(f) && f >= 1) forced = Math.min(5, Math.round(f));
      ctx.on('clock:hour', onHour);
      ctx.on('job:completed', onJob);
      ctx.on('mission:completed', onMission);
      ctx.on('core:ready', () => {
        lastHour = absHour();
        if (forced) api.setStage(forced);
        syncFlag();
        syncPois(true);
        refresh3d();
        if (fleet) fleet.setCount((S(stage) || {}).fleet || 0);
      });
    },
    update(dt) {
      tick++;
      if (fleet) fleet.update(dt, tick);
      if (fleet && world3d) world3d.fleetStep(dt); // fleet: כלי צי שיוצא מהשער (world3d)
      if (interiors) interiors.step(dt);
      if (tick % 30 === 0) {
        freeStuck();
        if (finishBuildIfDue(false)) return;
        if (build && world3d && tick % 120 === 0) world3d.set(view());
      }
    },
    frame(alpha, real) { if (world3d) world3d.frame(real || 0.016); if (interiors) interiors.frame(Math.min(0.1, real || 0.016)); },
    save() {
      return { v: 1, stage, build: build ? { stage: build.stage, left: Math.max(0, Math.round((build.until - absHour()) * 100) / 100) } : null, seen: [...seen], earned, bonusPaid };
    },
    load(s) {
      if (!s) return;
      stage = Math.max(1, Math.min(5, Math.round(s.stage) || 1));
      show = null;
      build = s.build && s.build.stage > stage ? { stage: s.build.stage, until: absHour() + (Number(s.build.left) || 0) } : null;
      seen.clear();
      if (Array.isArray(s.seen)) for (const k of s.seen) seen.add(k);
      earned = s.earned || 0; bonusPaid = s.bonusPaid || 0;
      lastHour = absHour(); // השעון כבר של השמירה (core/save.js) — בלי זה ההפרש בין הימים שולם כהכנסה
      syncFlag();
      syncPois(true);
      refresh3d();
      if (fleet) fleet.setCount((S(stage) || {}).fleet || 0);
    },
    snapshot() {
      return { stage, build: build ? { stage: build.stage, left: Math.round((build.until - absHour()) * 100) / 100 } : null, pois: pois().map((p) => p.id), index: cfg ? index() : null, site: world3d ? world3d.info() : null, fleet: fleet ? fleet.info() : null };
    },
    dispose() {
      if (fleet) fleet.dispose();
      if (interiors) interiors.dispose();
      if (world3d) world3d.dispose();
      world3d = null;
    },
    api,
  };
}
