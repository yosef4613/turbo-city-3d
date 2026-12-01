// סרט הפתיחה: מריץ את data/opening/film.json שוט אחרי שוט, במצב core 'cutscene' (הממשק עובר למצב קולנוע — פסים שחורים
// וכתוביות). המצלמה — player.cameraCut בכל פריים; השחקנים בסרט: המטוס, זאב והאולפן (props.js — שלנו, בסצנה דרך render.add),
// הטנדר הכחול (vehicles.spawn + teleport לאורך מסלול מ-city.route), ויוסף (player.teleport). הקול — audio.say עם lineId (מוקלט).
// דילוג: Enter / רווח / Esc (Esc של core מחזיר ל-play — גם זה מסיים את הסרט).
import { createResolver, shotCamera, makePath, clamp, lerp } from './cine.js';
import { createAirliner, createOldMan, createRadioBooth } from './props.js';
import { h } from './dom.js';

export function createFilm(U, hooks = {}) {
  const R = createResolver(U);
  const S = { data: null, on: false, i: -1, t: 0, total: 0, el: null, cap: null, skipEl: null, actors: new Map(), props: {}, vid: null, routes: new Map(), said: new Set(), voices: [], caps: new Set(), ended: false, started: 0, elapsed: 0 };

  // ===== DOM: כרטיסי כותרת + רמז דילוג =====
  const capBox = h('div', { class: 'tco-caps' });
  const skipEl = h('div', { class: 'tco-skip' }, h('span', { class: 'keycap', text: 'Enter' }), h('span', { text: 'דילוג' }));
  const prog = h('i', { class: 'tco-prog' });
  const el = h('div', { class: 'tco-film' }, capBox, skipEl, prog);
  U.rootEl.appendChild(el);

  async function load() {
    if (S.data) return S.data;
    S.data = await U.ctx.data.json('opening/film.json').catch(() => null);
    if (S.data && Array.isArray(S.data.shots)) S.total = S.data.shots.reduce((a, s) => a + (s.dur || 0), 0);
    return S.data;
  }

  // ===== שחקנים =====
  const scene = () => U.api('render', 'scene');
  function prop(name) {
    if (S.props[name]) return S.props[name];
    let p = null;
    try {
      if (name === 'plane') p = createAirliner({});
      else if (name === 'zeev') p = createOldMan();
      else if (name === 'booth') p = createRadioBooth();
    } catch (e) { U.ctx.warn('opening: prop', name, e && e.message); p = null; }
    if (p && p.group) {
      p.group.visible = false;
      U.api('render', 'add', p.group);
      const env = U.api('render', 'envMap');
      if (env && p.setEnvMap) try { p.setEnvMap(env); } catch { /* */ }
    }
    S.props[name] = p;
    return p;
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
      if (a.kind === 'plane' && a.path) {
        const p = S.props.plane;
        const pts = a.path.map((q) => ({ x: q[0], y: q[1], z: q[2] }));
        const u = clamp(t / dur, 0, 1);
        // מהירות יורדת קצת בנחיתה (שלוש נקודות → ההאטה בחלק השני)
        const f = pts.length > 2 ? u * (pts.length - 1) : u;
        const i = Math.min(pts.length - 2, Math.floor(f));
        const k = pts.length > 2 ? f - i : u;
        const A = pts[i], B = pts[i + 1];
        const x = lerp(A.x, B.x, k), y = lerp(A.y, B.y, k), z = lerp(A.z, B.z, k);
        const pitch = Array.isArray(a.pitch) ? lerp(a.pitch[0], a.pitch[1], u) : a.pitch || 0;
        if (p) {
          p.group.position.set(x, y, z);
          p.group.rotation.set(pitch, -(a.heading || 0), 0, 'YXZ');
          try { p.update && p.update(S.elapsed, { gear: a.gear ?? 1, flaps: 1 }); } catch { /* */ }
        }
        S.actors.set('plane', { x, y, z, heading: a.heading || 0 });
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

  // ===== הרצה =====
  async function play(opts = {}) {
    const d = await load();
    if (!d || !Array.isArray(d.shots) || !d.shots.length) { finish(true); return false; }
    S.on = true; S.ended = false; S.i = -1; S.t = 0; S.elapsed = 0; S.said.clear(); S.voices = []; S.onEnd = opts.onEnd || null;
    S.started = performance.now();
    // יוסף ברגל (בלי רכב) — לפני שהסימולציה נעצרת
    if (U.api('player', 'vehicle')) U.api('player', 'exit');
    U.api('player', 'setControlEnabled', false);
    U.api('core', 'setMode', 'cutscene');
    if (d.music) U.api('audio', 'setStation', d.music);
    el.classList.add('on');
    U.api('ui', 'fade', true, 0);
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
  }
  function frame(dt) {
    if (!S.on) return;
    dt = Math.min(dt, 0.1);
    S.t += dt; S.elapsed += dt;
    const shot = S.data.shots[S.i];
    if (!shot) return;
    animateActors(shot, S.t);
    const c = shotCamera(R, shot, S.t, S.actors);
    U.api('player', 'cameraCut', { ...c, then: 'hold' });
    for (const [k, ln] of (shot.lines || []).entries()) {
      const key = shot.id + ':' + k;
      if (S.t >= ln.at && !S.said.has(key)) {
        S.said.add(key);
        const v = U.api('audio', 'say', ln.char, ln.text || null, { lineId: ln.lineId, channel: ln.channel || 'dialog' });
        if (v) S.voices.push(v);
      }
    }
    for (const [k, c2] of (shot.captions || []).entries()) {
      const key = 'c:' + shot.id + ':' + k;
      if (S.t >= c2.at && !S.said.has(key)) { S.said.add(key); showCaption(c2, key); }
    }
    for (const n of S.caps) {
      if (!n._out && S.elapsed >= n._end) { n._out = true; n.classList.remove('on'); n._t = setTimeout(() => { n.remove(); S.caps.delete(n); }, 900); }
    }
    prog.style.transform = `scaleX(${clamp(S.elapsed / (S.total || 1), 0, 1)})`;
    const last = S.i === S.data.shots.length - 1;
    if (last && !S.fadingOut && S.t >= (shot.dur || 6) - 1.1) { S.fadingOut = true; U.api('ui', 'fade', true, 1000); }
    if (S.t >= (shot.dur || 6)) next();
  }
  function clearCaps() {
    for (const n of S.caps) { clearTimeout(n._t); n.remove(); }
    S.caps.clear();
  }
  function finish(skipped) {
    if (S.ended) return;
    S.ended = true;
    S.on = false;
    S.fadingOut = false;
    for (const v of S.voices) U.api('audio', 'stopVoice', v);
    S.voices = [];
    clearCaps();
    el.classList.remove('on');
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
  function releaseStage() {
    if (S.props.zeev && S.props.zeev.group) S.props.zeev.group.visible = false;
    if (S.vid) { U.api('vehicles', 'despawn', S.vid); S.vid = null; }
  }
  function idle(dt) { if (!S.on && S.props.zeev && S.props.zeev.group.visible) try { S.props.zeev.update(S.elapsed += dt, { wave: 0 }); } catch { /* */ } }

  function dispose() {
    finish(true);
    releaseStage();
    for (const p of Object.values(S.props)) {
      if (!p) continue;
      try { U.api('render', 'remove', p.group); p.dispose && p.dispose(); } catch { /* */ }
    }
    S.props = {};
    el.remove();
  }

  return {
    load, play, frame, skip, finish, stageAtTerminal, startPose, releaseStage, idle, dispose,
    get playing() { return S.on; },
    get skipping() { return !!S.skipping; },
    state: () => ({ playing: S.on, shot: S.data && S.data.shots[S.i] ? S.data.shots[S.i].id : null, index: S.i, t: Math.round(S.t * 10) / 10, elapsed: Math.round(S.elapsed * 10) / 10, total: S.total, shots: S.data ? S.data.shots.length : 0 }),
    seek(i) { if (!S.on) return; S.i = i - 1; next(); },
  };
}
