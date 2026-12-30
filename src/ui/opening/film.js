// סרט הפתיחה: מריץ את data/opening/film.json שוט אחרי שוט, במצב core 'cutscene' (הממשק עובר למצב קולנוע — פסים שחורים
// וכתוביות). המצלמה — player.cameraCut בכל פריים; המטוס והאולפן — props.js (שלנו, בסצנה דרך render.add). כל השאר — של המשחק עצמו:
// זאב ומרדכי (npc), יוסף והמזוודה שלו (player), והטנדר הכחול (vehicles.ride לאורך מסלול). הקול — audio.say עם lineId (מוקלט).
// העולם חי בזמן הסרט: המשחק עצור (core), אבל רכבים, רכבות, אוניות ואנשים זזים (engine.film ב-core/systems.js), סביב המצלמה
// ולא סביב יוסף (shared/view_focus.js), וכבר נוסעים במקום של השוט הבא לפני החיתוך.
// הקול: השורות נטענות מראש (preload — כבר במסך הפתיחה), והסרט ממתין רק לאלה של השוט הראשון, פחות משנייה; הקשר השמע נפתח בכניסה לסרט
// (audio.unlock). שורה שלא מוכנה (לא מפוענחת / הקשר מושהה) — כתובית בינתיים, והקול ברגע שמוכנה אם עוד באותו שוט; שורה לא מתחילה
// על הקודמת (מחכה שתיגמר). הקשר מושהה (הגענו לסרט בלי מחווה) — "לחץ להפעלת קול". המוזיקה — הרדיו (התחנה של הסרט) נשמע בקטע מצולם.
// דילוג: Enter / רווח / Esc (Esc של core מחזיר ל-play — גם זה מסיים את הסרט).
import * as THREE from 'three';
import { createResolver, shotCamera, makePath, clamp, lerp } from './cine.js';
import { createAirliner, createRadioBooth } from './props.js';
import { lookAtWorld } from '../../shared/view_focus.js';
import { runwayOf, planePose } from './landing.js';
import { createPlaneFx } from './plane_fx.js';
import { h } from './dom.js';
import { iconEl } from '../../systems/ui/icons.js';
import { runSteps, warmSteps, breathe } from '../../core/interior_loader.js';

const DIP_OUT = 0.22, DIP_IN = 0.4; // שנ' — המעבר דרך שחור
const FIRST_WAIT = 900;  // מ"ש — כמה הסרט ממתין לשורות של השוט הראשון (הן מתחילות רק 1.4 שנ׳ אחרי שהוא עלה)
const ACTOR_WAIT = 3000; // מ"ש — כמה שוט נמתח אם האביזר של השוט הבא עוד לא מוכן

export function createFilm(U, hooks = {}) {
  const R = createResolver(U);
  const S = { data: null, on: false, i: -1, t: 0, total: 0, el: null, cap: null, skipEl: null, actors: new Map(), props: {}, vid: null, routes: new Map(), said: new Set(), voices: [], caps: new Set(), ended: false, started: 0, elapsed: 0, talkUntil: 0, subbed: new Set(), muteT: 0, run: 0 };

  // ===== DOM: כרטיסי כותרת + רמז דילוג + "לחץ להפעלת קול" =====
  const capBox = h('div', { class: 'tco-caps' });
  const skipEl = h('div', { class: 'tco-skip' }, h('span', { class: 'keycap', text: 'Enter' }), h('span', { text: 'דילוג' }));
  const soundEl = h('div', { class: 'tco-sound', on: { click: () => U.api('audio', 'unlock') } }, iconEl('volume', 18, '#ffffff'), h('span', { text: 'לחץ להפעלת קול' }));
  const prog = h('i', { class: 'tco-prog' });
  const dip = h('div', { class: 'tco-dip' }); // מעבר קצר דרך שחור בין מקומות (shot.dip)
  const el = h('div', { class: 'tco-film' }, dip, capBox, skipEl, soundEl, prog);
  U.rootEl.appendChild(el);

  // הקולות של הסרט: מתי השורה הקודמת נגמרת (לפי voice-start / voice-end של השורות שלנו)
  const onVoiceStart = (e) => {
    if (!S.on || !e || !(S.voices.includes(e.id) || (e.lineId && e.lineId === S.lastLine))) return;
    if (!S.voices.includes(e.id)) S.voices.push(e.id);
    S.talkUntil = S.elapsed + (+e.duration || 3) + 0.25;
  };
  const onVoiceEnd = (e) => { if (e && S.voices.includes(e.id)) S.talkUntil = 0; };
  U.ctx.on('audio:voice-start', onVoiceStart);
  U.ctx.on('audio:voice-end', onVoiceEnd);

  async function load() {
    if (S.data) return S.data;
    S.data = await U.ctx.data.json('opening/film.json').catch(() => null);
    if (S.data && Array.isArray(S.data.shots)) S.total = S.data.shots.reduce((a, s) => a + (s.dur || 0), 0);
    return S.data;
  }
  const lineKeys = () => (S.data ? S.data.shots.flatMap((s) => (s.lines || []).map((l) => l.lineId).filter(Boolean)) : []);
  /** טעינה מוקדמת של השורות (כבר במסך הטעינה, ושוב כשנפתח הקשר השמע — אז גם הפענוח): קודם השוט הראשון, ואז השאר. Promise */
  async function preload() {
    try { await preloadFirst(); return await U.api('audio', 'preload', lineKeys()); } catch { return false; }
  }
  async function preloadFirst() {
    await load();
    const s0 = S.data && S.data.shots && S.data.shots[0];
    try { return await U.api('audio', 'preload', ((s0 && s0.lines) || []).map((l) => l.lineId).filter(Boolean)); } catch { return false; }
  }

  // ===== שחקנים =====
  const scene = () => U.api('render', 'scene');
  const made = {}; // נבנו כבר, עוד לא בסצנה
  function make(name) {
    if (made[name] !== undefined) return made[name];
    let p = null;
    try {
      if (name === 'plane') p = createPlane();
      else if (name === 'booth') p = createRadioBooth();
    } catch (e) { U.ctx.warn('opening: prop', name, e && e.message); p = null; }
    return (made[name] = p);
  }
  // המטוס, ולידו (באותה קבוצה, במערכת העולם) צל המגע והעשן מהצמיגים
  function createPlane() {
    const body = createAirliner({}), fx = createPlaneFx(), group = new THREE.Group();
    group.name = 'film-plane';
    group.add(body.group, fx.group);
    return { ...body, group, body: body.group, fx, dispose() { body.dispose(); fx.dispose(); } };
  }
  const runway = () => (S.rw === undefined ? (S.rw = runwayOf(U.api('world', 'data'), R.ground)) : S.rw);
  function prop(name) {
    if (S.props[name]) return S.props[name];
    const p = make(name);
    if (p && p.group) {
      p.group.visible = false;
      U.api('render', 'add', p.group);
      const env = U.api('render', 'envMap');
      if (env && p.setEnvMap) try { p.setEnvMap(env); } catch { /* */ }
    }
    S.props[name] = p;
    return p;
  }
  /** במסך הטעינה, בזמן שהמעבד מחכה להידורים: החבילות של השורות, והאביזרים עצמם (בלי הכרטיס ובלי הסצנה) */
  async function prebuild() {
    preload();
    for (const name of ['plane', 'booth']) { await breathe(); if (!S.ended) make(name); }
  }
  // r4-stall-warp: השחקנים של הסרט נבנים ועולים לכרטיס לפני השוט הראשון (על המסך השחור, או כבר במסך הפתיחה) — צעד אחרי צעד.
  // קודם: כל אחד נבנה בפריים של החיתוך אל השוט שלו
  let prepP = null;
  // דילגו על הסרט: המטוס והאולפן כבר לא יופיעו, והבנייה וההידור שלהם נפלו על השניות הראשונות של המשחק — מפסיקים (r5-cpu).
  // סרט נוסף באותה ישיבה משלים את מה שנעצר
  const cut = () => S.ended;
  function prepare() {
    if (U.ctx.sync) return Promise.resolve();
    if (!prepP) prepP = runSteps(prepSteps()).catch((e) => U.ctx.warn('opening: הכנה', e && e.message));
    return prepP;
  }
  const prepped = new Set(); // מוכנים לציור
  function* prepSteps() {
    U.api('npc', 'prefetch', S.ended ? ['zeev'] : ['zeev', 'mordechai']);
    for (const name of ['plane', 'booth']) {
      if (prepped.has(name)) continue;
      if (cut(name)) { prepP = null; continue; }
      const p = prop(name); yield;
      if (!p || !p.group) continue;
      const it = warmSteps(U.ctx, p.group);
      let whole = true;
      for (let r = it.next(); !r.done; r = it.next(yield r.value)) if (cut(name)) { it.return(); prepP = null; whole = false; break; }
      if (whole) prepped.add(name);
    }
    if (S.ended) { prepP = null; return; }
    for (const shot of (S.data && S.data.shots) || []) for (const a of shot.actors || []) if (a.route) { routeFor(a, shot.id); yield; }
  }
  function pickupType() {
    const types = U.api('vehicles', 'types') || [];
    for (const t of ['pickup_old', 'pickup', 'oldpickup', 'van']) if (types.includes(t)) return t;
    return types[0] || 'pickup';
  }
  function ensurePickup(pose) {
    if (S.vid && U.api('vehicles', 'get', S.vid)) return S.vid;
    S.vid = U.api('vehicles', 'spawn', pickupType(), pose, { driver: 'none', color: 0x2f6fb0 }) || null;
    return S.vid;
  }
  function routeFor(a, key) {
    if (S.routes.has(key)) return S.routes.get(key);
    const from = R.point(a.route.from), to = R.point(a.route.to);
    let pts = a.route.line ? null : U.api('city', 'route', { x: from.x, z: from.z }, { x: to.x, z: to.z });
    if (!Array.isArray(pts) || pts.length < 2) pts = [[from.x, from.z], [to.x, to.z]];
    const path = makePath(pts.map((p) => (Array.isArray(p) ? { x: p[0], z: p[1] } : p)));
    S.routes.set(key, path);
    return path;
  }

  // גובה הגג במקום (קופסאות ההתנגשות של city), אחרת הקרקע
  function roofAt(x, z) {
    let top = -1;
    for (const b of U.api('city', 'collidersNear', x, z, 2) || []) if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) top = Math.max(top, Number.isFinite(b.y1) ? b.y1 : b.h);
    return top > 0 ? top : R.ground(x, z);
  }
  function setupShot(shot) {
    if (Number.isFinite(shot.tod)) U.api('core', 'setTime', shot.tod);
    for (const k of ['plane', 'booth']) if (S.props[k] && S.props[k].group) S.props[k].group.visible = false;
    S.actors.clear();
    for (const a of shot.actors || []) {
      const q = a.at ? R.point(a.at) : null, hd = a.heading || 0;
      if (a.kind === 'plane' || a.kind === 'booth') {
        const p = prop(a.kind);
        if (p) p.group.visible = true;
        if (q) {
          const y = a.at.roof ? roofAt(q.x, q.z) : R.ground(q.x, q.z);
          if (p) { p.group.position.set(q.x, y, q.z); p.group.rotation.set(0, -hd, 0); }
          S.actors.set(a.kind, { x: q.x, y, z: q.z, heading: hd });
          // מרדכי יושב מול המיקרופון, הגב לחלון
          if (a.host) seatHost(a, p, { x: q.x, y, z: q.z }, hd);
        }
      } else if (a.kind === 'pickup' && a.at) {
        const vid = ensurePickup({ x: q.x, z: q.z, heading: hd });
        if (vid) U.api('vehicles', 'teleport', vid, { x: q.x, z: q.z, heading: hd });
        const v = vid && U.api('vehicles', 'get', vid);
        S.actors.set('pickup', { x: q.x, y: v ? v.y : q.y, z: q.z, heading: hd });
      } else if (a.kind === 'pickup' && a.route) {
        const path = routeFor(a, shot.id);
        const p0 = path.at(a.start || 0);
        if (p0) ensurePickup(p0);
      } else if (a.kind === 'yosef' || a.kind === 'zeev') standWalk(a, q, 0);
    }
    if (shot.clear) { const q = R.point(shot.clear); U.api('traffic', 'clearArea', q.x, q.z, shot.clear.r || 30); }
    animateActors(shot, 0);
    U.api('player', 'cameraCut', { ...shotCamera(R, shot, S.t, S.actors), then: 'hold' }); // כבר עכשיו — מי שקרוב למצלמה נראה מהפריים הראשון
  }

  function seatHost(a, p, q, hd) {
    if (!p || !p.anchors) return;
    const s = p.anchors.seat, c = Math.cos(hd), n = Math.sin(hd);
    U.api('npc', 'spawn', a.host, { x: q.x + s.x * c - s.z * n, z: q.z + s.x * n + s.z * c, y: q.y + p.anchors.sitY, heading: hd, state: 'sit' });
  }
  // יוסף וזאב: עומדים במקום, או הולכים (walk: {to, speed}) — ההליכה עצמה של המשחק. t0 — כבר הלכו כך הרבה זמן (צילומי בדיקה)
  function standWalk(a, q, t0) {
    const w = a.walk ? R.point(a.walk.to) : null, d = w ? Math.hypot(w.x - q.x, w.z - q.z) : 0, v = (a.walk && a.walk.speed) || 1.4;
    const u = d ? Math.min(1, (t0 * v) / d) : 0, x = w ? lerp(q.x, w.x, u) : q.x, z = w ? lerp(q.z, w.z, u) : q.z;
    const hd = w ? Math.atan2(w.x - q.x, -(w.z - q.z)) : a.heading || 0;
    if (a.kind === 'yosef') {
      U.api('player', 'teleport', x, z, hd);
      U.api('player', 'setPace', w ? a.walk.pace || 1 : 1);
      if (w && u < 1) U.api('player', 'walkTo', w.x, w.z);
    } else {
      U.api('npc', 'spawn', 'zeev', { x, z, heading: hd });
      if (w && u < 1) U.api('npc', 'walkTo', 'zeev', w.x, w.z, v);
    }
    S.actors.set(a.kind, { x, y: R.ground(x, z), z, heading: hd });
  }

  function animateActors(shot, t, dt = 0) {
    const dur = shot.dur || 6;
    for (const a of shot.actors || []) {
      if (a.kind === 'plane' && Number.isFinite(a.touch)) {
        // הנחיתה: touch — באיזו שנייה של השוט הגלגלים נוגעים (שלילי: כבר נגעו; אחרי סוף השוט: עוד באוויר). הגובה — מהמסלול
        const p = S.props.plane, rw = runway();
        if (!rw) continue;
        const tt = t - a.touch, q = planePose(rw, tt);
        if (p) {
          p.body.position.set(q.x, q.y, q.z);
          p.body.rotation.set(q.pitch, -q.heading, 0, 'YXZ');
          try { p.update(S.elapsed, { gear: 1, flaps: 1 }); p.fx.update(rw, tt, q); } catch { /* */ }
        }
        S.actors.set('plane', { x: q.x, y: q.y, z: q.z, heading: q.heading });
      } else if (a.kind === 'zeev' || a.kind === 'yosef') {
        const p = a.kind === 'yosef' ? U.api('player', 'position') : U.api('npc', 'get', 'zeev'), A = S.actors.get(a.kind);
        if (p && A && Number.isFinite(p.x)) { A.x = p.x; A.z = p.z; A.y = Number.isFinite(p.y) ? p.y : A.y; }
        if (a.wave) U.api('npc', 'wave', 'zeev', t >= a.wave[0] && t <= a.wave[1]);
      } else if (a.kind === 'booth') {
        try { S.props.booth && S.props.booth.update && S.props.booth.update(S.elapsed); } catch { /* */ }
      } else if (a.kind === 'pickup' && a.route && S.vid) {
        const path = S.routes.get(shot.id);
        if (!path) continue;
        let d;
        if (a.brake) {
          const T = a.end || dur, u = clamp(t / T, 0, 1);
          const L = Math.min(path.len, (a.speed || 12) * T * 0.5);
          d = path.len - L + L * (1 - (1 - u) * (1 - u));
        } else d = (a.start || 0) + (a.speed || 18) * t;
        const p = path.at(Math.min(d, path.len));
        if (p) {
          const v0 = a.speed || 18;
          U.api('vehicles', 'ride', S.vid, { x: p.x, z: p.z, heading: p.heading, speed: a.brake ? v0 * clamp(1 - t / (a.end || dur), 0, 1) : v0 }, dt);
          const v = U.api('vehicles', 'get', S.vid);
          S.actors.set('pickup', { x: p.x, y: v ? v.y : R.ground(p.x, p.z), z: p.z, heading: p.heading });
        }
      }
    }
  }

  // המטוס כמו שהוא מצויר עכשיו (לבדיקות): גובה תחתית הצמיגים והאף מעל האספלט, מהמטריצות של המודל עצמו
  function plane() {
    const p = S.props.plane, rw = runway();
    if (!p || !rw || !p.group.visible || !S.actors.has('plane')) return null;
    return { ...p.wheelGaps(rw.y), x: p.body.position.x, z: p.body.position.z, pitch: p.body.rotation.x, runway: rw };
  }

  // סביב מה העולם חי בשוט (רכבים, אנשים): נקודה על הקרקע לפני המצלמה, או shot.focus
  function lifeAt(shot, c) {
    const dx = c.lx - c.x, dz = c.lz - c.z, L = Math.hypot(dx, dz) || 1, k = Math.min(70, L * 0.6);
    const q = shot.focus ? R.point(shot.focus) : { x: c.x + (dx / L) * k, z: c.z + (dz / L) * k };
    return { x: q.x, z: q.z, h: Math.atan2(dx, -dz) };
  }
  // r4-stall-warp: איפה המצלמה של השוט הבא — פרטי העיר סביבו נבנים ברקע עוד בזמן השוט הנוכחי (city.focus), ורכבים מתחילים לנסוע שם
  function focusNext() {
    const shot = S.data.shots[S.i + 1];
    S.nextLife = null;
    if (!shot) { S.nextLife = stagePoint('yosef'); if (S.nextLife && !U.ctx.sync) U.api('city', 'focus', S.nextLife.x, S.nextLife.z); return; } // אחרי הסרט — הטרמינל
    const A = new Map();
    try {
      for (const a of shot.actors || []) {
        const p = a.at ? R.point(a.at) : Number.isFinite(a.touch) && runway() ? planePose(runway(), -a.touch) : a.route ? routeFor(a, shot.id).at(a.start || 0) : null;
        // הדמויות של השוט הבא מוכנות במקומן עוד לפני החיתוך
        if (a.host && S.props[a.kind]) seatHost(a, S.props[a.kind], { x: p.x, y: roofAt(p.x, p.z), z: p.z }, a.heading || 0);
        if (a.kind === 'zeev' && !S.actors.has('zeev')) U.api('npc', 'spawn', 'zeev', { x: p.x, z: p.z, heading: a.heading || 0 });
        if (p) A.set(a.kind, { x: p.x, y: a.at && a.at.roof ? roofAt(p.x, p.z) : p.y || 0, z: p.z, heading: a.heading ?? p.heading ?? 0 });
      }
      const c = shotCamera(R, shot, 0, A);
      S.nextLife = lifeAt(shot, c);
      if (!U.ctx.sync) U.api('city', 'focus', c.x, c.z);
    } catch { /* ייבנה בשוט עצמו */ }
  }

  // ===== כרטיסי כותרת =====
  function showCaption(c, key) {
    const node = c.kind === 'logo'
      ? h('div', { class: 'tco-cap logo' }, h('b', {}, 'טורבו ', h('span', { text: 'סיטי' })), c.sub ? h('small', { text: c.sub }) : null)
      : h('div', { class: 'tco-cap ' + (c.kind || 'place') }, h('b', { text: c.title || '' }), c.sub ? h('small', { text: c.sub }) : null);
    capBox.appendChild(node);
    requestAnimationFrame(() => node.classList.add('on'));
    node._end = S.elapsed + Math.max(0.8, c.dur || 4); // לפי זמן הסרט (לא שעון אמיתי) — נשאר מסונכרן גם כשהמחשב מאט
    S.caps.add(node);
    if (c.kind === 'logo' && hooks.logo) hooks.logo(node);
  }

  // ===== הקול =====
  const audioState = () => U.api('audio', 'ctxState');
  // אפשר לדבר עכשיו: הקשר השמע פועל והשורה מפוענחת. בלי WebAudio (או audio בגיבוי) — say בשקט (אירועים + כתוביות)
  function canSpeak(ln) {
    const st = audioState();
    if (st === undefined || st === 'unavailable' || st === 'closed') return true;
    if (st !== 'running') return false;
    return U.api('audio', 'lineReady', ln.lineId) !== false;
  }
  function sayLine(ln) {
    S.talkUntil = S.elapsed + 12; // עד שמגיע voice-start עם האורך האמיתי
    S.lastLine = ln.lineId || null;
    const v = U.api('audio', 'say', ln.char, ln.text || null, { lineId: ln.lineId, channel: ln.channel || 'dialog' });
    if (v && !S.voices.includes(v)) S.voices.push(v);
    if (!v) S.talkUntil = 0;
    const L = U.api('audio', 'line', ln.lineId);
    if (S.actors.has('booth')) U.api('npc', 'talk', ln.char, true, (L && L.text) || ln.text || '', 6); // מרדכי בתמונה — הפה והידיים לפי המילים
  }
  function subtitleLine(ln) {
    const L = ln.lineId ? U.api('audio', 'line', ln.lineId) : null;
    const text = ln.text || (L && L.text) || '';
    if (text) U.api('ui', 'subtitle', ln.char || (L && L.char) || null, text, Math.round((0.9 + text.length * 0.06) * 1000));
  }
  function stepLines(shot) {
    for (const [k, ln] of (shot.lines || []).entries()) {
      const key = shot.id + ':' + k;
      if (S.t < ln.at || S.said.has(key)) continue;
      if (S.elapsed < S.talkUntil) continue;             // השורה הקודמת עוד נשמעת — לא מדברים עליה
      if (canSpeak(ln)) { S.said.add(key); sayLine(ln); }
      else if (!S.subbed.has(key)) { // בינתיים כתובית; הקול — אם יהיה מוכן עוד בשוט הזה
        S.subbed.add(key);
        subtitleLine(ln);
        if (ln.lineId) U.api('audio', 'preload', [ln.lineId]); // אם נזרקה מהמטמון / עוד לא התחילה — מבקשים שוב
      }
    }
  }
  function stepSoundHint(dt) {
    const st = audioState();
    const mute = S.on && (st === 'suspended' || st === 'none');
    S.muteT = mute ? S.muteT + dt : 0;
    soundEl.classList.toggle('on', S.muteT > 0.6);
  }

  // ===== הרצה =====
  async function play(opts = {}) {
    const d = await load();
    if (!d || !Array.isArray(d.shots) || !d.shots.length) { finish(true); return false; }
    const run = ++S.run;
    S.on = true; S.still = false; S.ended = false; S.i = -1; S.t = 0; S.elapsed = 0; S.said.clear(); S.subbed.clear(); S.voices = []; S.talkUntil = 0; S.muteT = 0; S.onEnd = opts.onEnd || null;
    S.started = performance.now();
    // יוסף ברגל (בלי רכב) — לפני שהסימולציה נעצרת
    if (U.api('player', 'vehicle')) U.api('player', 'exit');
    U.api('player', 'setControlEnabled', false);
    // הקשר השמע: אם עוד לא נפתח (הגענו לסרט בלי לחיצה — "משחק חדש" שטוען את הדף מחדש) — נפתח כאן; בכל מחווה — resume
    U.api('audio', 'unlock');
    if (d.music) U.api('audio', 'setStation', d.music); // המוזיקה של הסרט — לפני המעבר לקטע מצולם (שם הרדיו נשמע), בלי רחש כוונון
    U.api('core', 'setMode', 'cutscene');
    U.ctx.engine.film = true; // העולם זז גם כשהמשחק עצור
    if (d.railSkip) U.api('traffic', 'railSkip', d.railSkip);
    U.api('peds', 'setDensity', 1.7); // העיר מתעוררת: יותר אנשים במדרכות של הסרט
    S.bags = null;
    const B = playerBags();
    if (B) { S.bags = B.save(); B.own('bag-cabin'); } // המזוודה של יוסף — רק בסרט
    U.api('traffic', 'runwayHold', true); // המסלול פנוי למטוס של הסרט
    el.classList.add('on');
    U.api('ui', 'fade', true, 0);
    // בשוט הראשון אין אביזרים: ממתינים רק לשורות שלו, והשאר (שורות, אביזרים, מסלולים) מוכן תוך כדי. קודם חיכו לכולם על מסך
    // שחור, ומי שלחץ מיד כשהתפריט עלה שילם את כל 3 השניות
    prepare();
    preload();
    await Promise.race([preloadFirst(), new Promise((r) => setTimeout(r, FIRST_WAIT))]);
    if (!S.on || S.ended || run !== S.run) return true;
    S.started = performance.now();
    next();
    setTimeout(() => { if (S.on) U.api('ui', 'fade', false, 1400); }, 120);
    return true;
  }
  const playerBags = () => { try { return U.ctx.api('player').belongings || null; } catch { return null; } };
  function next() {
    S.i++;
    S.t = 0;
    const shot = S.data.shots[S.i];
    if (!shot) { finish(false); return; }
    setupShot(shot);
    el.dataset.shot = shot.id;
    S.aimed = false; S.nextLife = null;
  }
  function frame(dt) {
    if (!S.on) return;
    stepSoundHint(Math.min(dt, 0.25));
    const shot = S.data.shots[S.i];
    if (!shot) return; // עוד ממתינים לשורות (לפני השוט הראשון)
    dt = S.still ? 0 : Math.min(dt, 0.1);
    S.t += dt; S.elapsed += dt;
    if (!S.still) animateActors(shot, S.t, dt);
    const c = shotCamera(R, shot, S.t, S.actors);
    lookAtWorld(lifeAt(shot, c), S.nextLife, shot.cars ?? 0.8);
    if (!S.aimed && S.t > 0.4) { S.aimed = true; focusNext(); } // לא בפריים של החיתוך עצמו
    U.api('player', 'cameraCut', { ...c, then: 'hold' });
    stepLines(shot);
    for (const [k, c2] of (shot.captions || []).entries()) {
      const key = 'c:' + shot.id + ':' + k;
      if (!S.still && S.t >= c2.at && !S.said.has(key)) { S.said.add(key); showCaption(c2, key); }
    }
    for (const n of S.caps) {
      if (!n._out && S.elapsed >= n._end) { n._out = true; n.classList.remove('on'); n._t = setTimeout(() => { n.remove(); S.caps.delete(n); }, 900); }
    }
    const nx = S.data.shots[S.i + 1], left = (shot.dur || 6) - S.t;
    const k = S.still ? 0 : Math.max(shot.dip && S.i ? 1 - S.t / DIP_IN : 0, nx && nx.dip ? 1 - left / DIP_OUT : 0);
    dip.style.opacity = clamp(k, 0, 1).toFixed(2);
    prog.style.transform = `scaleX(${clamp(S.elapsed / (S.total || 1), 0, 1)})`;
    const last = S.i === S.data.shots.length - 1;
    if (last && !S.fadingOut && S.t >= (shot.dur || 6) - 1.1) { S.fadingOut = true; U.api('ui', 'fade', true, 1000); }
    if (!S.still && S.t >= (shot.dur || 6) && (S.t >= (shot.dur || 6) + ACTOR_WAIT / 1000 || actorsReady(S.data.shots[S.i + 1]))) next();
  }
  // מי שלחץ מיד ובמחשב איטי: השוט נמתח מעט, ולא עוברים לשוט של המטוס בלי מטוס
  const actorsReady = (shot) => !!U.ctx.sync || !shot || (shot.actors || []).every((a) => !['plane', 'booth'].includes(a.kind) || prepped.has(a.kind) || S.props[a.kind] === null);

  function clearCaps() {
    for (const n of S.caps) { clearTimeout(n._t); n.remove(); }
    S.caps.clear();
  }
  function finish(skipped) {
    if (S.ended) return;
    S.ended = true;
    S.on = false;
    S.fadingOut = false;
    U.api('city', 'focus');
    U.api('traffic', 'runwayHold', false);
    U.ctx.engine.film = false;
    lookAtWorld(null);
    U.api('peds', 'setDensity', 1);
    U.api('player', 'setPace', 1); U.api('player', 'walkTo', null);
    U.api('npc', 'despawn', 'mordechai');
    { const B = S.bags && playerBags(); if (B) B.load(S.bags); S.bags = null; }
    dip.style.opacity = 0;
    for (const v of S.voices) U.api('audio', 'stopVoice', v);
    S.voices = [];
    S.talkUntil = 0;
    clearCaps();
    el.classList.remove('on');
    soundEl.classList.remove('on');
    for (const k of ['plane', 'booth']) if (S.props[k] && S.props[k].group) S.props[k].group.visible = false;
    const cb = S.onEnd;
    S.onEnd = null;
    if (cb) cb({ skipped: !!skipped, shot: S.i, elapsed: Math.round(S.elapsed * 10) / 10 });
  }
  function skip() { if (S.on) { U.api('ui', 'fade', true, 250); setTimeout(() => finish(true), 260); S.on = false; S.skipping = true; } }

  // זאב והטנדר ליד הטרמינל בתחילת המשימה (film.json → stage); המשימה לוקחת אותם משם
  const stageOf = (k) => (S.data && S.data.stage && S.data.stage[k]) || null;
  function stagePoint(k) { const a = stageOf(k), q = a && R.point(a.at); return q ? { x: q.x, z: q.z, h: a.heading || 0 } : null; }
  function stageAtTerminal() {
    const z = stageOf('zeev'), v = stageOf('pickup');
    if (z) standWalk({ kind: 'zeev', heading: z.heading }, R.point(z.at), 0);
    if (v) {
      const q = R.point(v.at), pose = { x: q.x, z: q.z, heading: v.heading || 0 }, vid = ensurePickup(pose);
      if (vid) U.api('vehicles', 'teleport', vid, pose);
    }
  }
  // איפה יוסף מתחיל לשחק
  function startPose() { const p = stagePoint('yosef'); return p && { x: p.x, z: p.z, heading: p.h }; }
  // אחרי הסרט (גם אחרי דילוג): שוט קצר מאחורי יוסף אל זאב והטנדר, ומשם המצלמה הרגילה חוזרת מאחוריו (R5-06)
  function introShot() {
    const y = stagePoint('yosef'), z = stagePoint('zeev'), v = stagePoint('pickup');
    if (!y || !(z || v)) return null;
    const tx = z && v ? (z.x * 0.6 + v.x * 0.4) : (z || v).x, tz = z && v ? (z.z * 0.6 + v.z * 0.4) : (z || v).z;
    const dx = tx - y.x, dz = tz - y.z, L = Math.hypot(dx, dz) || 1;
    const cx = y.x - (dx / L) * 4.2 + (dz / L) * 1.1, cz = y.z - (dz / L) * 4.2 - (dx / L) * 1.1; // מאחורי הכתף הימנית
    const o = (S.data.intro && S.data.intro.shot) || {};
    return { x: cx, y: R.ground(cx, cz) + (o.height || 2.1), z: cz, lx: tx, ly: R.ground(tx, tz) + 1.1, lz: tz, fov: o.fov || 48, duration: o.dur || 2.6, then: 'back' };
  }
  // הטנדר וזאב נשארים בעולם — המשימה לוקחת אותם
  function handOver() { S.vid = null; }
  function releaseStage() { if (S.vid) { U.api('vehicles', 'despawn', S.vid); S.vid = null; } }

  function dispose() {
    finish(true);
    U.ctx.off('audio:voice-start', onVoiceStart);
    U.ctx.off('audio:voice-end', onVoiceEnd);
    releaseStage();
    for (const p of new Set([...Object.values(S.props), ...Object.values(made)])) {
      if (!p) continue;
      try { U.api('render', 'remove', p.group); p.dispose && p.dispose(); } catch { /* */ }
    }
    S.props = {};
    el.remove();
  }

  return {
    load, preload, prebuild, prepare, play, frame, skip, finish, stageAtTerminal, startPose, introShot, releaseStage, handOver, dispose,
    get gameTod() { return S.data && Number.isFinite(S.data.gameTod) ? S.data.gameTod : null; },
    get playing() { return S.on; },
    get skipping() { return !!S.skipping; },
    state: () => ({ playing: S.on, shot: S.data && S.data.shots[S.i] ? S.data.shots[S.i].id : null, index: S.i, t: Math.round(S.t * 10) / 10, elapsed: Math.round(S.elapsed * 10) / 10, total: S.total, shots: S.data ? S.data.shots.length : 0, audio: audioState() || null, said: S.voices.length, soundHint: soundEl.classList.contains('on') }),
    // בדיקות וצילומים: שוט i ברגע t, עומד (seek משחרר)
    pose(i, t = 0) { if (!S.on || S.i < 0) return null; if (S.i !== i) { S.i = i - 1; next(); } S.t = t; S.still = true; for (const a of S.data.shots[i].actors || []) if (a.walk) standWalk(a, R.point(a.at), t);
      animateActors(S.data.shots[i], t);
      clearCaps(); for (const c of S.data.shots[i].captions || []) if (t >= c.at && t < c.at + (c.dur || 4)) showCaption(c);
      return plane(); },
    plane,
    // קפיצה לשוט (בדיקות): הקול של השוט הקודם נקטע
    seek(i) { if (!S.on || S.i < 0) return; for (const v of S.voices) U.api('audio', 'stopVoice', v); S.talkUntil = 0; S.still = false; S.i = i - 1; next(); },
  };
}
