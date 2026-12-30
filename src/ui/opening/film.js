// סרט הפתיחה: מריץ את data/opening/film.json שוט אחרי שוט, במצב core 'cutscene' (הממשק עובר למצב קולנוע — פסים שחורים
// וכתוביות). המצלמה — player.cameraCut בכל פריים; השחקנים בסרט: המטוס, זאב והאולפן (props.js — שלנו, בסצנה דרך render.add),
// הטנדר הכחול (vehicles.spawn + teleport לאורך מסלול מ-city.route), ויוסף (player.teleport). הקול — audio.say עם lineId (מוקלט).
// הקול: השורות נטענות מראש (preload — כבר במסך הפתיחה), והסרט ממתין רק לאלה של השוט הראשון, פחות משנייה; הקשר השמע נפתח בכניסה לסרט
// (audio.unlock). שורה שלא מוכנה (לא מפוענחת / הקשר מושהה) — כתובית בינתיים, והקול ברגע שמוכנה אם עוד באותו שוט; שורה לא מתחילה
// על הקודמת (מחכה שתיגמר). הקשר מושהה (הגענו לסרט בלי מחווה) — "לחץ להפעלת קול". המוזיקה — הרדיו (התחנה של הסרט) נשמע בקטע מצולם.
// דילוג: Enter / רווח / Esc (Esc של core מחזיר ל-play — גם זה מסיים את הסרט).
import * as THREE from 'three';
import { createResolver, shotCamera, makePath, clamp, lerp } from './cine.js';
import { createAirliner, createOldMan, createRadioBooth } from './props.js';
import { runwayOf, planePose } from './landing.js';
import { createPlaneFx } from './plane_fx.js';
import { h } from './dom.js';
import { iconEl } from '../../systems/ui/icons.js';
import { runSteps, warmSteps, breathe } from '../../core/interior_loader.js';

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
  const el = h('div', { class: 'tco-film' }, capBox, skipEl, soundEl, prog);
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
      else if (name === 'zeev') p = createOldMan();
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
    for (const name of ['plane', 'zeev', 'booth']) { await breathe(); if (!S.ended) make(name); }
  }
  // r4-stall-warp: השחקנים של הסרט נבנים ועולים לכרטיס לפני השוט הראשון (על המסך השחור, או כבר במסך הפתיחה) — צעד אחרי צעד.
  // קודם: כל אחד נבנה בפריים של החיתוך אל השוט שלו
  let prepP = null;
  // דילגו על הסרט: המטוס והאולפן כבר לא יופיעו, והבנייה וההידור שלהם נפלו על השניות הראשונות של המשחק — מפסיקים (r5-cpu).
  // זאב ממשיך: הוא מחכה ליד הטרמינל במשימה הראשונה. סרט נוסף באותה ישיבה משלים את מה שנעצר
  const cut = (name) => S.ended && name !== 'zeev';
  function prepare() {
    if (U.ctx.sync) return Promise.resolve();
    if (!prepP) prepP = runSteps(prepSteps()).catch((e) => U.ctx.warn('opening: הכנה', e && e.message));
    return prepP;
  }
  const prepped = new Set(); // מוכנים לציור
  function* prepSteps() {
    for (const name of ['plane', 'zeev', 'booth']) {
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
    for (const shot of (S.data && S.data.shots) || []) for (const a of shot.actors || []) if (a.kind === 'pickup' && a.route) { routeFor(a, shot.id); yield; }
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
    for (const k of ['plane', 'zeev', 'booth']) if (S.props[k] && S.props[k].group) S.props[k].group.visible = false;
    S.actors.clear();
    for (const a of shot.actors || []) {
      if (a.kind === 'plane' || a.kind === 'zeev' || a.kind === 'booth') {
        const p = prop(a.kind);
        if (p) p.group.visible = true;
        if (a.at) {
          const q = R.point(a.at);
          const y = a.at.roof ? roofAt(q.x, q.z) : R.ground(q.x, q.z);
          if (p) { p.group.position.set(q.x, y, q.z); p.group.rotation.set(0, -(a.heading || 0), 0); }
          S.actors.set(a.kind, { x: q.x, y, z: q.z, heading: a.heading || 0 });
        }
      } else if (a.kind === 'pickup' && a.at) {
        const q = R.point(a.at);
        const vid = ensurePickup({ x: q.x, z: q.z, heading: a.heading || 0 });
        if (vid) U.api('vehicles', 'teleport', vid, { x: q.x, z: q.z, heading: a.heading || 0 });
        const v = vid && U.api('vehicles', 'get', vid);
        S.actors.set('pickup', { x: q.x, y: v ? v.y : q.y, z: q.z, heading: a.heading || 0 });
      } else if (a.kind === 'pickup' && a.route) {
        const path = routeFor(a, shot.id);
        const p0 = path.at(a.start || 0);
        if (p0) ensurePickup(p0);
      } else if (a.kind === 'yosef' && a.at) {
        const q = R.point(a.at);
        U.api('player', 'teleport', q.x, q.z, a.heading || 0);
        S.actors.set('yosef', { x: q.x, y: q.y, z: q.z, heading: a.heading || 0 });
      }
    }
    animateActors(shot, 0);
  }

  function animateActors(shot, t) {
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
      } else if (a.kind === 'zeev') {
        const p = S.props.zeev;
        const w = a.wave && t >= a.wave[0] && t <= a.wave[1] ? Math.min(1, (t - a.wave[0]) * 2, (a.wave[1] - t) * 2) : 0;
        try { p && p.update && p.update(S.elapsed, { wave: w }); } catch { /* */ }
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
          U.api('vehicles', 'teleport', S.vid, p);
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

  // r4-stall-warp: איפה המצלמה של השוט הבא — פרטי העיר סביבו נבנים ברקע עוד בזמן השוט הנוכחי (city.focus)
  function focusNext() {
    const shot = S.data.shots[S.i + 1];
    if (!shot || U.ctx.sync) return;
    const A = new Map();
    try {
      for (const a of shot.actors || []) {
        const p = a.at ? R.point(a.at) : Number.isFinite(a.touch) && runway() ? planePose(runway(), -a.touch) : a.route ? routeFor(a, shot.id).at(a.start || 0) : null;
        if (p) A.set(a.kind, { x: p.x, y: a.at && a.at.roof ? roofAt(p.x, p.z) : p.y || 0, z: p.z, heading: a.heading ?? p.heading ?? 0 });
      }
      const c = shotCamera(R, shot, 0, A);
      U.api('city', 'focus', c.x, c.z);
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
  function next() {
    S.i++;
    S.t = 0;
    const shot = S.data.shots[S.i];
    if (!shot) { finish(false); return; }
    setupShot(shot);
    el.dataset.shot = shot.id;
    focusNext();
  }
  function frame(dt) {
    if (!S.on) return;
    stepSoundHint(Math.min(dt, 0.25));
    const shot = S.data.shots[S.i];
    if (!shot) return; // עוד ממתינים לשורות (לפני השוט הראשון)
    dt = S.still ? 0 : Math.min(dt, 0.1);
    S.t += dt; S.elapsed += dt;
    animateActors(shot, S.t);
    const c = shotCamera(R, shot, S.t, S.actors);
    U.api('player', 'cameraCut', { ...c, then: 'hold' });
    stepLines(shot);
    for (const [k, c2] of (shot.captions || []).entries()) {
      const key = 'c:' + shot.id + ':' + k;
      if (!S.still && S.t >= c2.at && !S.said.has(key)) { S.said.add(key); showCaption(c2, key); }
    }
    for (const n of S.caps) {
      if (!n._out && S.elapsed >= n._end) { n._out = true; n.classList.remove('on'); n._t = setTimeout(() => { n.remove(); S.caps.delete(n); }, 900); }
    }
    prog.style.transform = `scaleX(${clamp(S.elapsed / (S.total || 1), 0, 1)})`;
    const last = S.i === S.data.shots.length - 1;
    if (last && !S.fadingOut && S.t >= (shot.dur || 6) - 1.1) { S.fadingOut = true; U.api('ui', 'fade', true, 1000); }
    if (!S.still && S.t >= (shot.dur || 6) && (S.t >= (shot.dur || 6) + ACTOR_WAIT / 1000 || actorsReady(S.data.shots[S.i + 1]))) next();
  }
  // מי שלחץ מיד ובמחשב איטי: השוט נמתח מעט, ולא עוברים לשוט של המטוס בלי מטוס
  const actorsReady = (shot) => !!U.ctx.sync || !shot || (shot.actors || []).every((a) => !['plane', 'zeev', 'booth'].includes(a.kind) || prepped.has(a.kind) || S.props[a.kind] === null);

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

  // זאב והטנדר נשארים ליד הטרמינל בתחילת המשימה; מוסרים כשהמשימה מביאה את הטנדר שלה (שלב הנסיעה)
  function stageAtTerminal() {
    const shot = (S.data && S.data.shots.find((s) => s.id === 'terminal')) || null;
    if (!shot) return;
    for (const a of shot.actors || []) {
      if (a.kind === 'zeev') {
        const p = prop('zeev');
        if (!p) continue;
        const q = R.point(a.at);
        p.group.position.set(q.x, R.ground(q.x, q.z), q.z);
        p.group.rotation.set(0, -(a.heading || 0), 0);
        p.group.visible = true;
      }
      if (a.kind === 'pickup') {
        const q = R.point(a.at);
        const vid = ensurePickup({ x: q.x, z: q.z, heading: a.heading || 0 });
        if (vid) U.api('vehicles', 'teleport', vid, { x: q.x, z: q.z, heading: a.heading || 0 });
      }
    }
  }
  // איפה יוסף מתחיל לשחק (מהשוט של הטרמינל)
  function startPose() {
    const shot = S.data && S.data.shots.find((x) => x.id === 'terminal');
    const a = shot && (shot.actors || []).find((x) => x.kind === 'yosef');
    if (!a) return null;
    const q = R.point(a.at);
    return { x: q.x, z: q.z, heading: a.heading || 0 };
  }
  // אחרי הסרט (גם אחרי דילוג): שוט קצר מאחורי יוסף אל זאב והטנדר, ומשם המצלמה הרגילה חוזרת מאחוריו (R5-06)
  function introShot() {
    const shot = S.data && S.data.shots.find((x) => x.id === 'terminal');
    if (!shot) return null;
    const pt = (k) => { const a = (shot.actors || []).find((x) => x.kind === k); return a ? R.point(a.at) : null; };
    const y = pt('yosef'), z = pt('zeev'), v = pt('pickup');
    if (!y || !(z || v)) return null;
    const tx = z && v ? (z.x * 0.6 + v.x * 0.4) : (z || v).x, tz = z && v ? (z.z * 0.6 + v.z * 0.4) : (z || v).z;
    const dx = tx - y.x, dz = tz - y.z, L = Math.hypot(dx, dz) || 1;
    const cx = y.x - (dx / L) * 4.2 + (dz / L) * 1.1, cz = y.z - (dz / L) * 4.2 - (dx / L) * 1.1; // מאחורי הכתף הימנית
    const o = (S.data.intro && S.data.intro.shot) || {};
    return { x: cx, y: R.ground(cx, cz) + (o.height || 2.1), z: cz, lx: tx, ly: R.ground(tx, tz) + 1.1, lz: tz, fov: o.fov || 48, duration: o.dur || 2.6, then: 'back' };
  }
  // הטנדר נשאר בעולם (המשימה לוקחת אותו), והדמות של הסרט מתחלפת בזאב האמיתי
  function handOver() { if (S.props.zeev && S.props.zeev.group) S.props.zeev.group.visible = false; S.vid = null; }
  function releaseStage() {
    if (S.props.zeev && S.props.zeev.group) S.props.zeev.group.visible = false;
    if (S.vid) { U.api('vehicles', 'despawn', S.vid); S.vid = null; }
  }
  function idle(dt) { if (!S.on && S.props.zeev && S.props.zeev.group.visible) try { S.props.zeev.update(S.elapsed += dt, { wave: 0 }); } catch { /* */ } }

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
    load, preload, prebuild, prepare, play, frame, skip, finish, stageAtTerminal, startPose, introShot, releaseStage, handOver, idle, dispose,
    get gameTod() { return S.data && Number.isFinite(S.data.gameTod) ? S.data.gameTod : null; },
    get playing() { return S.on; },
    get skipping() { return !!S.skipping; },
    state: () => ({ playing: S.on, shot: S.data && S.data.shots[S.i] ? S.data.shots[S.i].id : null, index: S.i, t: Math.round(S.t * 10) / 10, elapsed: Math.round(S.elapsed * 10) / 10, total: S.total, shots: S.data ? S.data.shots.length : 0, audio: audioState() || null, said: S.voices.length, soundHint: soundEl.classList.contains('on') }),
    // בדיקות וצילומים: שוט i ברגע t, עומד (seek משחרר)
    pose(i, t = 0) { if (!S.on || S.i < 0) return null; if (S.i !== i) { S.i = i - 1; next(); } S.t = t; S.still = true; animateActors(S.data.shots[i], t);
      clearCaps(); for (const c of S.data.shots[i].captions || []) if (t >= c.at && t < c.at + (c.dur || 4)) showCaption(c);
      return plane(); },
    plane,
    // קפיצה לשוט (בדיקות): הקול של השוט הקודם נקטע
    seek(i) { if (!S.on || S.i < 0) return; for (const v of S.voices) U.api('audio', 'stopVoice', v); S.talkUntil = 0; S.still = false; S.i = i - 1; next(); },
  };
}
