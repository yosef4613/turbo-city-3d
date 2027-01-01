// הדרכה בצעדים למשחק חדש — 7 צעדים, כל אחד נבדק במצב האמיתי של המשחק, ואפשר לדלג.
// מהמשחק הקודם: 074zu_newgame_tut.js (TCTUT) — אותם 7 צעדים (נוסעים · יוצאים · הולכים · נכנסים · טלפון · מפה · חזרה לרכב),
// הכרטיס עם המספר, הכותרת, המקשים ו"דלג על ההדרכה", והטקסטים ("ההדרכה הושלמה — כל הכבוד!" / "ההדרכה דולגה").
// הותאם ל-3D ולמשימות 1–3: הסדר לפי משימה 1 (הולכים לטנדר → נכנסים → נוסעים → טלפון → מפה; בסוף הנסיעה, במוסך: יוצאים
// → G — מתחילים את משימה 2), המקשים של המשחק החדש (F רכב, P טלפון, G משימה), ושופר: חץ בעולם — מעל הטנדר, מעל
// הסמן של היעד ושל המשימה הבאה, ומסגרת על המיני־מפה; כשהמטרה מחוץ למסך — חץ בשולי המסך שמצביע אליה.
// לא מתנגש בטיפים הקצרים (tutorial.js): בזמן ההדרכה הטיפים שהיא מכסה מוחזקים (hold), וכל צעד שנעשה מסמן את הטיפ שלו
// כנראה. ההדרכה לא עוצרת את הסיפור ולא חוסמת שום דבר — רק מראה. כיבוי: ההגדרה 'tutorialTips' (כמו הטיפים).
// מצב: storage 'opening.steps' = { state: 'run'|'done'|'skipped', i }. במצב בדיקה (?test) — רק עם ‎&steps.
// בדיקות: אירוע 'opening:steps' {i, id, state} · snapshot() · tests/opening/steps.mjs
import './steps.css';
import { ACTIONS } from '../../core/input.js';

// המקשים מהקלט עצמו (src/core/input.js) — כך שההדרכה נשארת נכונה גם כשמחליפים מקשים (E/F, כמו במשחק הקודם)
const keyName = (code) => (!code ? '?' : code.startsWith('Key') ? code.slice(3) : code.startsWith('Digit') ? code.slice(5) : code);
const VEH = keyName((ACTIONS.use || [])[0]);   // כניסה / יציאה מרכב

const KEY = 'opening.steps';
const SETTING = 'tutorialTips';
const TICK_MS = 200;
// הטיפים הקצרים שההדרכה מכסה (data/opening/tips.json)
const COVERS = { walk: ['tip.walk'], enter: ['tip.enter_vehicle'], drive: ['tip.accelerate'], phone: ['tip.phone'], map: ['tip.map'], exit: ['tip.exit_vehicle'], mission: ['tip.mission_g'] };
const ALL_TIPS = Object.values(COVERS).flat();
const VEHICLE_STEP = /drive|deliver|race|tow|chase|taxi|escort|follow/;

export function createSteps(U, tutorial) {
  const ctx = U.ctx;
  const hasDom = typeof document !== 'undefined' && !!U.rootEl;
  const api = (id, fn, ...a) => { try { return U.api(id, fn, ...a); } catch { return undefined; } };
  const store = {
    get: () => { try { return ctx.storage.get(KEY) || null; } catch { return null; } },
    set: (v) => { try { ctx.storage.set(KEY, v); } catch { /* */ } },
  };
  const enabled = () => { try { return ctx.settings.get(SETTING) !== false; } catch { return true; } };
  const allowedHere = () => !ctx.test || ctx.params.has('steps');

  const S = { on: false, i: 0, cx: {}, timer: null, raf: 0, layer: null, card: null, ptr: null, ring: null, okFlash: 0, lastKey: '', started: 0, mStarted: 0 };

  // ===== מצב המשחק =====
  const pose = () => { const p = api('player', 'position'); return p && Number.isFinite(p.x) ? p : null; };
  const vid = () => api('player', 'vehicle') || null;
  const inCar = () => !!vid();
  const kmh = () => { const p = pose(); return p ? Math.abs(p.kmh || 0) : 0; };
  const openNow = () => api('ui', 'isOpen') || null;
  const act = () => api('missions', 'active') || null;
  const groundY = (x, z) => { const y = api('world', 'heightAt', x, z); return Number.isFinite(y) ? y : 0; };
  function moved(cx) {
    const p = pose();
    if (!p) return 0;
    const q = cx.p;
    cx.p = { x: p.x, z: p.z };
    if (!q) return 0;
    const d = Math.hypot(p.x - q.x, p.z - q.z);
    return d < 12 ? d : 0; // קפיצה גדולה (טלפורט / טעינה) — לא נספרת
  }
  // הרכב שצריך להיכנס אליו: הרכב של המשימה, ואם אין — הקרוב ליעד, ואם אין — הקרוב לשחקן
  function carTarget() {
    const a = act();
    let id = a && a.needVid != null ? a.needVid : null;
    if (id == null && a && a.target && Number.isFinite(a.target.x)) id = api('vehicles', 'nearest', a.target.x, a.target.z, 18);
    const p = pose();
    if (id == null && p) id = api('vehicles', 'nearest', p.x, p.z, 40);
    const v = id != null ? api('vehicles', 'get', id) : null;
    const label = (a && a.target && a.target.label && /רכב|טנדר|מכונית/.test(a.target.label)) ? a.target.label : 'הרכב';
    return v && Number.isFinite(v.x) ? { x: v.x, y: (Number.isFinite(v.y) ? v.y : groundY(v.x, v.z)) + 2.6, z: v.z, label } : null;
  }
  function missionTarget() {
    const a = act();
    const t = a && a.target;
    return t && Number.isFinite(t.x) ? { x: t.x, y: groundY(t.x, t.z) + 4, z: t.z, label: 'היעד' } : null;
  }
  function nextMission() {
    const p = pose();
    let best = null, bd = Infinity;
    for (const m of api('missions', 'available') || []) {
      let q = m && Number.isFinite(m.x) ? m : m && m.poi ? api('world', 'poi', m.poi) : null;
      if (!q || !Number.isFinite(q.x)) continue;
      const d = p ? Math.hypot(q.x - p.x, q.z - p.z) : 0;
      if (d < bd) { bd = d; best = { x: q.x, y: groundY(q.x, q.z) + 4, z: q.z, label: m.title || 'משימה', d }; }
    }
    return best;
  }
  const missionNeedsCar = (a) => !!(a && (a.need === 'vehicle' || a.needVid != null || (a.type && VEHICLE_STEP.test(a.type))));

  // ===== 7 הצעדים: k — המקשים בכרטיס; text(cx) — מה עושים עכשיו; ok(cx) — המצב האמיתי שגומר את הצעד; aim(cx) — לאן החץ מצביע =====
  const STEPS = [
    { id: 'walk', title: 'הולכים', k: ['W', 'A', 'S', 'D', 'Shift'],
      text: (cx) => (inCar() ? 'אתה כבר ברכב — מצוין.' : `הולכים במקשים שלמטה, ועם השיפט — רצים. לך אל הרכב — החץ הצהוב מראה לאן. ${Math.min(8, Math.round(cx.dist || 0))} / 8 מ׳`),
      ok: (cx) => { if (inCar()) return true; cx.dist = (cx.dist || 0) + moved(cx); return cx.dist >= 8; },
      aim: () => carTarget() || missionTarget() },
    { id: 'enter', title: VEH + ' — נכנסים לרכב', k: [VEH],
      text: () => { const a = act(); if (a && a.type === 'talk') return `זאב מדבר איתך. F — המשפט הבא. אחרי השיחה — ${VEH}, נכנסים לטנדר.`; const t = carTarget(), p = pose(); const near = t && p && Math.hypot(t.x - p.x, t.z - p.z) < 8; return near ? `אתה ליד הרכב — לחץ ${VEH}.` : `לך לרכב שהחץ מראה ולחץ ${VEH} — נכנסים.`; },
      ok: () => inCar(),
      aim: () => { const a = act(); return inCar() || (a && a.type === 'talk') ? null : carTarget(); } },
    { id: 'drive', title: 'נוסעים', k: ['W', 'A', 'S', 'D', 'רווח'],
      text: (cx) => (inCar() ? `גז ‏(W), בלם ‏(רווח), אחורה ‏(S), הגה ‏(A / D) — גם החצים. סע קצת: ${Math.min(25, Math.round(cx.dist || 0))} / 25 מ׳` : `היכנס לרכב ‏(${VEH}) — ואז סע 25 מ׳.`),
      ok: (cx) => { if (inCar()) cx.dist = (cx.dist || 0) + moved(cx); else cx.p = null; return (cx.dist || 0) >= 25; },
      aim: () => (inCar() ? missionTarget() : carTarget()) },
    { id: 'phone', title: 'P — הטלפון', k: ['P'],
      text: (cx) => (cx.saw && openNow() === 'phone' ? 'זה הטלפון: צוות טורבו — מה עכשיו בסיפור, הודעות — מי פנה אליך, ומפה — לאן נוסעים. ‏P שוב — סגירה.' : 'לחץ P — הטלפון. אפשר להמשיך לנסוע גם כשהוא פתוח.'),
      ok: (cx) => { if (openNow() === 'phone') cx.saw = true; return !!cx.saw && openNow() !== 'phone'; },
      aim: () => null },
    { id: 'map', title: 'M — המפה', k: ['M'],
      text: (cx) => (cx.saw && openNow() === 'map' ? 'היעד מסומן במפה, והקו הצהוב מוביל אליו. ‏M שוב — סגירה.' : 'לחץ M — המפה הגדולה של העיר. הקטנה תמיד בפינה, עם הקו הצהוב ליעד.'),
      ok: (cx) => { if (openNow() === 'map') cx.saw = true; return !!cx.saw && openNow() !== 'map'; },
      aim: () => ({ dom: '.minimap', label: 'המיני־מפה' }) },
    { id: 'exit', title: VEH + ' — יוצאים מהרכב', k: [VEH],
      text: () => {
        const a = act();
        if (!inCar()) return 'יצאת מהרכב.';
        if (missionNeedsCar(a)) return 'עכשיו — ' + (a.objective || 'סע אל היעד') + '. בסוף הנסיעה — הצעד הבא.';
        return kmh() > 4 ? `עצור (S או רווח), ואז ${VEH} — יוצאים מהרכב.` : `לחץ ${VEH} — יוצאים מהרכב.`;
      },
      wait: () => inCar() && missionNeedsCar(act()),
      ok: () => !inCar(),
      aim: () => (missionNeedsCar(act()) ? missionTarget() : null) },
    { id: 'mission', title: 'G — מתחילים משימה', k: ['G'],
      text: () => {
        const n = nextMission();
        if (!n) return act() ? 'המשימה כבר התחילה.' : 'עוד רגע תגיע משימה — שיחה בטלפון וסמן צהוב על המפה.';
        return n.d < 9 ? 'אתה בסמן — לחץ G, והמשימה מתחילה.' : 'סמן צהוב — משימה חדשה. לך אליו ולחץ G.';
      },
      ok: () => S.mStarted > S.started,
      aim: () => nextMission() },
  ];

  // ===== הכרטיס והחץ =====
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function ensureDom() {
    if (!hasDom || S.layer) return;
    S.layer = el('div', 'layer tco-steps-layer');
    const card = el('div', 'tco-steps glass');
    card.setAttribute('role', 'status');
    card.setAttribute('aria-live', 'polite');
    const hd = el('div', 'hd');
    S.no = el('span', 'no', '1');
    S.tt = el('span', 'tt');
    S.cnt = el('span', 'cnt');
    hd.append(S.no, S.tt, S.cnt);
    S.txt = el('div', 'txt');
    S.keys = el('div', 'keys');
    S.keys.dir = 'ltr';
    S.dots = el('div', 'dots');
    for (let k = 0; k < STEPS.length; k++) S.dots.append(el('i'));
    const ft = el('div', 'ft');
    const skip = el('button', 'skip tc-interactive', 'דלג על ההדרכה');
    skip.type = 'button';
    skip.addEventListener('click', (e) => { e.stopPropagation(); apiS.skip(); });
    ft.append(S.dots, skip);
    card.append(hd, S.txt, S.keys, ft);
    S.card = card;
    // החץ בעולם: חץ קופץ + תווית + טבעת שמהבהבת. בשולי המסך — חץ מסתובב שמצביע אל המטרה
    const ptr = el('div', 'tco-ptr');
    ptr.innerHTML = '<svg viewBox="0 0 40 52" width="40" height="52" aria-hidden="true"><path d="M20 50L2 26h11V2h14v24h11z" fill="#ffd27a" stroke="#7a3d00" stroke-width="2.5" stroke-linejoin="round"/></svg>';
    S.plab = el('span', 'lab');
    ptr.append(S.plab, el('i', 'ring'));
    S.ptr = ptr;
    S.ring = el('div', 'tco-dom-ring');
    S.layer.append(card, ptr, S.ring);
    const hudEl = U.rootEl.querySelector(':scope > .hud');
    if (hudEl && hudEl.nextSibling) U.rootEl.insertBefore(S.layer, hudEl.nextSibling);
    else U.rootEl.appendChild(S.layer);
  }
  function render(step, text) {
    if (!S.card) return;
    const key = step.id + '|' + text;
    if (key === S.lastKey) return;
    S.lastKey = key;
    S.no.textContent = String(S.i + 1);
    S.tt.textContent = step.title;
    S.cnt.textContent = `${S.i + 1} / ${STEPS.length}`;
    S.txt.textContent = text;
    S.keys.replaceChildren(...step.k.map((k) => el('span', 'keycap', k)));
    [...S.dots.children].forEach((d, k) => { d.className = k < S.i ? 'done' : k === S.i ? 'on' : ''; });
    S.card.dataset.step = step.id;
  }
  // עולם → מסך (המצלמה של render; בלי three: כפל מטריצות ידני)
  function project(x, y, z) {
    const cam = api('render', 'camera');
    const cv = api('render', 'canvas');
    if (!cam || !cam.matrixWorldInverse || !cam.projectionMatrix || !cv) return null;
    const e = cam.matrixWorldInverse.elements, p = cam.projectionMatrix.elements;
    const vx = e[0] * x + e[4] * y + e[8] * z + e[12], vy = e[1] * x + e[5] * y + e[9] * z + e[13], vz = e[2] * x + e[6] * y + e[10] * z + e[14];
    const cx = p[0] * vx + p[4] * vy + p[8] * vz + p[12], cy = p[1] * vx + p[5] * vy + p[9] * vz + p[13], cw = p[3] * vx + p[7] * vy + p[11] * vz + p[15];
    // הקנבס ממלא את החלון (getBoundingClientRect שלו לא אמין כשיש zoom מעליו)
    const W = window.innerWidth, H = window.innerHeight;
    const r = { left: 0, top: 0, width: W, height: H, right: W, bottom: H };
    const behind = cw <= 0.05;
    const w = Math.max(Math.abs(cw), 1e-4);
    let nx = cx / w, ny = cy / w;
    if (behind) { nx = -nx; ny = -ny; }
    return { x: r.left + (nx + 1) / 2 * r.width, y: r.top + (1 - ny) / 2 * r.height, behind, r };
  }
  function hideAim() {
    if (S.ptr) S.ptr.classList.remove('on');
    if (S.ring) S.ring.classList.remove('on');
  }
  // השכבה מוגדלת ב-zoom של הממשק (‎.tcui .layer { zoom: var(--ui-k) }‎) — מיקומי מסך מחולקים בו
  function zoomK() {
    const t = performance.now();
    if (!S.zk || t - S.zkT > 1000) {
      S.zkT = t;
      if (!S.probe) { S.probe = el('i', 'tco-probe'); S.probe.style.cssText = 'position:absolute;left:0;top:0;width:100px;height:100px;visibility:hidden'; S.layer.append(S.probe); }
      const r = S.probe.getBoundingClientRect();
      S.zk = r.width > 0 ? r.width / 100 : 1;
      S.zx = r.left; S.zy = r.top;
    }
    return S.zk || 1;
  }
  function placeAim() {
    const step = STEPS[S.i];
    if (!S.on || !step || !S.visible || openNow() === 'phone') { hideAim(); return; } // החץ לא מצויר מעל הטלפון
    let t = null;
    try { t = step.aim ? step.aim(S.cx) : null; } catch { t = null; }
    if (!t) { hideAim(); return; }
    if (t.dom) {
      S.ptr.classList.remove('on');
      const d = U.rootEl.querySelector(t.dom);
      const r = d && d.getBoundingClientRect();
      if (!r || !r.width) { S.ring.classList.remove('on'); return; }
      const k = zoomK();
      Object.assign(S.ring.style, { left: (r.left - S.zx) / k - 6 + 'px', top: (r.top - S.zy) / k - 6 + 'px', width: r.width / k + 12 + 'px', height: r.height / k + 12 + 'px' });
      S.ring.classList.add('on');
      return;
    }
    S.ring.classList.remove('on');
    const s = project(t.x, t.y, t.z);
    if (!s) { hideAim(); return; }
    const m = 46, R = s.r;
    const onScreen = !s.behind && s.x > R.left + m && s.x < R.right - m && s.y > R.top + m && s.y < R.bottom - m;
    const p = pose();
    const dist = p ? Math.round(Math.hypot(t.x - p.x, t.z - p.z)) : null;
    S.plab.textContent = t.label + (dist != null && dist > 15 ? ` · ${dist} מ׳` : '');
    const k = zoomK();
    if (onScreen) {
      S.ptr.classList.remove('edge');
      S.ptr.style.transform = `translate(${Math.round((s.x - S.zx) / k)}px, ${Math.round((s.y - S.zy) / k)}px)`;
      S.ptr.style.setProperty('--rot', '0deg');
    } else {
      // בשולי המסך, בכיוון המטרה מהמרכז
      const cx0 = R.left + R.width / 2, cy0 = R.top + R.height / 2;
      let dx = s.x - cx0, dy = s.y - cy0;
      if (s.behind && Math.abs(dy) < 1) dy = 1;
      const f = Math.min((R.width / 2 - m) / Math.max(1e-3, Math.abs(dx)), (R.height / 2 - m) / Math.max(1e-3, Math.abs(dy)));
      const ex = cx0 + dx * f, ey = cy0 + dy * f;
      S.ptr.classList.add('edge');
      // התווית נפתחת פנימה, שלא תיחתך בשולי המסך
      S.ptr.classList.toggle('sl', ex < cx0 - R.width * 0.3);
      S.ptr.classList.toggle('sr', ex > cx0 + R.width * 0.3);
      S.ptr.style.transform = `translate(${Math.round((ex - S.zx) / k)}px, ${Math.round((ey - S.zy) / k)}px)`;
      // החץ מצויר כלפי מטה (0°) — מסובבים לכיוון המטרה
      S.ptr.style.setProperty('--rot', Math.round(Math.atan2(dy, dx) * 180 / Math.PI - 90) + 'deg');
    }
    S.ptr.classList.add('on');
  }
  function frame() {
    S.raf = 0;
    if (!S.on) return;
    placeAim();
    S.raf = requestAnimationFrame(frame);
  }

  // ===== הלולאה =====
  function visibleNow() {
    if (!enabled()) return false;
    if (api('core', 'mode') !== 'play') return false;
    const o = openNow();
    if (o === 'menu' || o === 'help') return false;
    const hud = U.rootEl && U.rootEl.dataset ? U.rootEl.dataset.hud : '';
    return !(hud === 'off' || hud === 'cine');
  }
  function tick() {
    if (!S.on) return;
    const step = STEPS[S.i];
    if (!step) { finish(); return; }
    // המפה הגדולה (ובחלק מהמצבים הטלפון) עוצרת את המשחק — את הפתיחה רושמים גם כשהכרטיס מוסתר
    const o = openNow();
    if ((step.id === 'map' && o === 'map') || (step.id === 'phone' && o === 'phone')) S.cx.saw = true;
    const live = visibleNow();
    S.visible = live && !(U.help && U.help.cardVisible); // כרטיס המשימה (J, או משימה שהתחילה) באותו מקום — אחד בכל פעם; הצעדים ממשיכים להיבדק
    if (S.card) S.card.classList.toggle('on', S.visible);
    if (!live) return; // בהשהיה / בסרט / בתפריט — לא מתקדמים
    let done = false;
    try { done = !(step.wait && step.wait(S.cx)) && !!step.ok(S.cx); } catch { done = false; }
    let text = '';
    try { text = step.text(S.cx); } catch { text = ''; }
    render(step, text);
    if (done) advance();
  }
  function advance() {
    const step = STEPS[S.i];
    if (tutorial && tutorial.markSeen) tutorial.markSeen(COVERS[step.id] || []);
    if (S.card) { S.card.classList.add('ok'); setTimeout(() => S.card && S.card.classList.remove('ok'), 650); }
    S.i++;
    S.cx = {};
    S.lastKey = '';
    save();
    if (S.i >= STEPS.length) { finish(); return; }
    ctx.emit('opening:steps', { i: S.i, id: STEPS[S.i].id, state: 'step' });
  }
  function save() { store.set({ state: S.i >= STEPS.length ? 'done' : 'run', i: S.i }); }
  function stopLoop() {
    if (S.timer != null) { clearInterval(S.timer); S.timer = null; }
    if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
  }
  function close() {
    S.on = false;
    stopLoop();
    if (tutorial && tutorial.hold) tutorial.hold([]);
    if (S.layer) {
      const L = S.layer;
      S.layer = null; S.card = null; S.ptr = null; S.ring = null; S.probe = null; S.zk = 0;
      L.classList.add('out');
      setTimeout(() => { try { L.remove(); } catch { /* */ } }, 400);
    }
  }
  function finish() {
    store.set({ state: 'done', i: STEPS.length });
    close();
    api('ui', 'toast', 'ההדרכה הושלמה — כל הכבוד!', { kind: 'ok', icon: 'trophy', ms: 3600 });
    ctx.emit('opening:steps', { i: STEPS.length, id: null, state: 'done' });
  }
  function begin(i) {
    if (S.on) return true;
    S.on = true;
    S.i = Math.max(0, Math.min(STEPS.length - 1, i | 0));
    S.cx = {};
    S.lastKey = '';
    S.started = performance.now();
    ensureDom();
    if (tutorial && tutorial.hold) tutorial.hold(ALL_TIPS);
    save();
    S.timer = setInterval(tick, TICK_MS);
    if (hasDom) S.raf = requestAnimationFrame(frame);
    tick();
    ctx.emit('opening:steps', { i: S.i, id: STEPS[S.i].id, state: 'step' });
    return true;
  }

  const offs = [];
  const onEv = (t, fn) => { ctx.on(t, fn); offs.push([t, fn]); };
  onEv('mission:started', () => { S.mStarted = performance.now(); });
  onEv('settings:changed', (e) => { if (e && e.key === SETTING && S.on) tick(); });

  const apiS = {
    // משחק חדש (אחרי הסרט): מתחילים מהצעד הראשון
    startNew() {
      if (!allowedHere() || !enabled()) return false;
      store.set({ state: 'run', i: 0 });
      close();
      return begin(0);
    },
    // "המשך" / טעינה: ממשיכים רק הדרכה שלא נגמרה ולא דולגה
    resume() {
      if (S.on || !allowedHere()) return S.on;
      const st = store.get();
      if (!st || st.state !== 'run') return false;
      return begin(st.i || 0);
    },
    skip() {
      if (!S.on) return false;
      store.set({ state: 'skipped', i: S.i });
      const at = S.i;
      close();
      api('ui', 'toast', 'ההדרכה דולגה · הטיפים הקצרים ממשיכים (הגדרות ← שליטה)', { kind: 'info', ms: 3600 });
      ctx.emit('opening:steps', { i: at, id: null, state: 'skipped' });
      return true;
    },
    stop() { close(); },
    steps: () => STEPS.map((s) => ({ id: s.id, title: s.title, keys: s.k.slice() })),
    get on() { return S.on; },
    snapshot: () => ({ on: S.on, i: S.i, id: S.on && STEPS[S.i] ? STEPS[S.i].id : null, n: STEPS.length, visible: !!S.visible, saved: store.get(), card: !!(S.card && S.card.classList.contains('on')), ptr: !!(S.ptr && S.ptr.classList.contains('on')), ring: !!(S.ring && S.ring.classList.contains('on')), text: S.txt ? S.txt.textContent : '' }),
    dispose() { close(); for (const [t, f] of offs.splice(0)) { try { ctx.off(t, f); } catch { /* */ } } },
  };
  return apiS;
}
