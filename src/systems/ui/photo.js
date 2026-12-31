// מצב צילום (O, ומסך ההפסקה): העולם קופא, המצלמה זזה חופשי, בוחרים שעה ומסגרת, ו-F שומר תמונה למחשב — בלי הממשק עליה.
// הקפאה: core.pause + engine.still (core/systems.js — גם האנימציות עומדות). השעה: clock.view — רק מה שרואים; השעון של המשחק לא זז.
// הצילום: render.capture (רזולוציה מלאה, גם כשהמשחק רץ נמוך) → המסגרת מצוירת כאן, באותה פונקציה של התצוגה על המסך — מה שרואים הוא מה שנשמר.
import './photo.css';
import { h, clamp } from './dom.js';

const REACH = 70, WIDE = 1920, TODS = 0.25;
export const FRAMES = [['none', 'בלי'], ['white', 'לבנה'], ['print', 'תמונה מודפסת'], ['square', 'ריבוע'], ['wide', 'רחבה'], ['card', 'גלויה']];
/** מלבן התמונה בתוך מסך W×H, לכל מסגרת */
export function cropOf(kind, W, H, low = 0) { // low — כמה הלוח תופס למטה: מסגרת עם כיתוב עומדת מעליו
  const fit = (r) => { const T = H * 0.03, room = H - low - T * 2; let h2 = room, w = h2 * r; if (w > W * 0.94) { w = W * 0.94; h2 = w / r; } return { x: Math.round((W - w) / 2), y: Math.round(T + (room - h2) / 2), w: Math.round(w), h: Math.round(h2) }; };
  return kind === 'print' ? fit(0.86) : kind === 'square' ? fit(1) : kind === 'card' ? fit(1.5) : kind === 'wide' ? { x: 0, y: Math.round((H - W / 2.35) / 2), w: W, h: Math.round(W / 2.35) } : { x: 0, y: 0, w: W, h: H };
}
/** השוליים והכיתוב, בתוך המלבן (x, y, w, h) */
export function drawFrame(g, kind, r, cap) {
  const { x, y, w, h: H } = r, u = Math.min(w, H), border = (t, rr, b, l, c) => { g.fillStyle = c; g.fillRect(x, y, w, t); g.fillRect(x, y + H - b, w, b); g.fillRect(x, y, l, H); g.fillRect(x + w - rr, y, rr, H); };
  g.save(); g.direction = 'rtl'; g.textBaseline = 'middle';
  const text = (s, tx, ty, px, c, a = 'center', wt = 700) => { g.font = `${wt} ${Math.round(px)}px Rubik, Arial, sans-serif`; g.textAlign = a; g.fillStyle = c; g.fillText(s, tx, ty); };
  if (kind === 'white') border(u * 0.035, u * 0.035, u * 0.035, u * 0.035, '#fbfaf5');
  else if (kind === 'print') { const m = u * 0.05, b = H * 0.17; border(m, m, b, m, '#faf7ee'); text(cap.place, x + w / 2, y + H - b * 0.6, u * 0.052, '#27313a'); text(cap.when, x + w / 2, y + H - b * 0.25, u * 0.032, '#77838d', 'center', 500); }
  else if (kind === 'square') { border(u * 0.03, u * 0.03, u * 0.03, u * 0.03, '#16202a'); g.strokeStyle = '#f5c33b'; g.lineWidth = Math.max(1, u * 0.004); g.strokeRect(x + u * 0.03, y + u * 0.03, w - u * 0.06, H - u * 0.06); }
  else if (kind === 'card') {
    const m = u * 0.04; border(m, m, m, m, '#fffdf6'); const gr = g.createLinearGradient(0, y + H - m - H * 0.34, 0, y + H - m); gr.addColorStop(0, 'rgba(8,16,26,0)'); gr.addColorStop(1, 'rgba(8,16,26,.72)'); g.fillStyle = gr; g.fillRect(x + m, y + H - m - H * 0.34, w - m * 2, H * 0.34);
    text('טורבו סיטי', x + w - m * 2.1, y + H - m * 3.9, u * 0.1, '#ffd766', 'right', 800); text(cap.place + ' · ' + cap.when, x + w - m * 2.1, y + H - m * 2.05, u * 0.036, '#fff', 'right', 500);
  }
  g.restore();
}

/** יוסף בתוך מבנה (בית, קניון, טרמינל, חדרים…) */
export const indoors = (U) => { const A = (id, fn, ...a) => U.api(id, fn, ...a); if (A('home', 'inside')) return true; const g = A('growth', 'interior'), T = [g, ...['mall', 'terminal', 'inside', 'rooms', 'skytower'].map((k) => A('city', k))]; return T.some((m) => { try { return !!(m && m.inside && m.inside()); } catch { return false; } }); };
export function createPhoto(U, { hide }) {
  const { ctx } = U, S = { on: false, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, fov: 55, tod: 0, frame: 0, busy: false, t: 0, drag: false, panel: true }, held = new Set(), at = { x: 0, y: 0, z: 0 }, pose = {}, SAVED = 'ui.photoFrame';
  let el = null, cv = null, bar = null, clockEl = null, todFill = null, chips = [], note = null, noteT = 0;
  const A = (id, fn, ...a) => U.api(id, fn, ...a), key = (k, t) => h('span', { class: 'ph-k' }, ...[].concat(k).map((q) => h('span', { class: 'keycap', text: q })), ' ' + t);
  const label = (t) => { const m = Math.round(t * 60) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const cap = () => ({ place: (U.district(at.x, at.z) || {}).name || 'טורבו סיטי', when: `יום ${ctx.clock.day}, ${label(S.tod)}` });

  function can() {
    if (A('core', 'mode') !== 'play' || ctx.engine.covered || S.on) return false;
    return !(ctx.api('ui').cinematic && ctx.api('ui').cinematic()) && !ctx.api('ui').faded();
  }
  function open() {
    if (!can()) return false;
    const c = A('render', 'camera'); if (!c) return false;
    const e = c.matrixWorld.elements, fx = -e[8], fy = -e[9], fz = -e[10], p = U.playerPose() || c.position;
    S.x = c.position.x; S.y = c.position.y; S.z = c.position.z; S.yaw = Math.atan2(fx, -fz); S.pitch = Math.asin(clamp(fy, -0.98, 0.98)); S.fov = clamp(c.fov, 25, 75); S.tod = ctx.clock.tod; at.x = p.x; at.y = p.y || S.y; at.z = p.z;
    // בתוך מבנה: המקום של יוסף הוא לפעמים עוד ליד הדלת שבחוץ — אז מודדים מהמצלמה
    S.inside = indoors(U); if (S.inside && Math.hypot(S.x - at.x, S.y - at.y - 1.5, S.z - at.z) > 9) { at.x = S.x; at.y = S.y - 1.6; at.z = S.z; }
    S.on = true; S.busy = false; S.panel = true; held.clear(); hide(true); ctx.engine.still = true; A('core', 'pause'); build(); U.emit('photo:mode', { on: true }); return true;
  }
  function close() {
    if (!S.on) return false;
    S.on = false; held.clear(); ctx.clock.view(null); ctx.engine.still = false; A('render', 'setCameraOverride', null); el.remove(); el = null; window.removeEventListener('resize', paint);
    try { ctx.input.clearKeys(); ctx.input.mouse(); } catch { /* */ }
    hide(false); A('core', 'resume'); U.emit('photo:mode', { on: false }); return true;
  }

  // ---------- המסך ----------
  function build() {
    const row = (icon, ...k) => h('div', { class: 'pm-row' }, h('small', { text: icon }), ...k);
    try { const i = FRAMES.findIndex((f) => f[0] === ctx.storage.get(SAVED)); if (i >= 0) S.frame = i; } catch { /* */ }
    cv = h('canvas', { class: 'pm-frame' }); clockEl = h('b', { dir: 'ltr' }); todFill = h('i');
    const track = h('div', { class: 'pm-track tc-interactive' }, todFill); const drag = (e) => { const r = track.getBoundingClientRect(); setTod(clamp((e.clientX - r.left) / r.width, 0, 0.999) * 24); }; track.addEventListener('pointerdown', (e) => { track.setPointerCapture(e.pointerId); drag(e); track.onpointermove = drag; }); track.addEventListener('pointerup', () => { track.onpointermove = null; });
    chips = FRAMES.map(([, n], i) => h('button', { class: 'pm-chip tc-interactive', text: n, on: { click: () => setFrame(i) } })); note = h('div', { class: 'pm-note' });
    bar = h('div', { class: 'pm-panel glass' }, h('div', { class: 'pm-mid' }, row('שעה', track, clockEl, key(['◄', '►'], '')), row('מסגרת', h('div', { class: 'pm-chips' }, ...chips), key(['▲', '▼'], ''))), h('button', { class: 'btn primary pm-shot tc-interactive', on: { click: () => shoot() } }, h('span', { class: 'keycap', text: 'F' }), h('span', { text: 'לשמור תמונה' })),
      h('div', { class: 'pm-keys' }, key(['W', 'A', 'S', 'D'], 'לזוז'), key(['רווח', 'C'], 'גובה'), key(['עכבר'], 'גוררים להסתכל'), key(['גלגלת'], 'זום'), key(['Shift'], 'מהר'), key(['H'], 'להסתיר'), key(['E'], 'חזרה')));
    el = h('div', { class: 'pm' }, cv, note, bar); U.rootEl.append(el);
    cv.addEventListener('pointerdown', (e) => { S.drag = true; cv.setPointerCapture(e.pointerId); }); cv.addEventListener('pointerup', () => { S.drag = false; }); cv.addEventListener('pointermove', (e) => { if (S.drag) turn(e.movementX * 0.0032, -e.movementY * 0.0032); }); cv.addEventListener('wheel', (e) => { e.preventDefault(); S.fov = clamp(S.fov + Math.sign(e.deltaY) * 3, 18, 85); }, { passive: false });
    window.addEventListener('resize', paint); setTod(S.tod); setFrame(S.frame);
  }
  const low = () => (S.panel && bar ? innerHeight - bar.getBoundingClientRect().top : 0);
  function paint() { if (!el) return; const W = (cv.width = innerWidth), H = (cv.height = innerHeight), g = cv.getContext('2d'), k = FRAMES[S.frame][0], r = cropOf(k, W, H, low()); g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(6,10,15,.78)'; g.fillRect(0, 0, W, H); g.clearRect(r.x, r.y, r.w, r.h); drawFrame(g, k, r, cap()); }
  function setTod(t) { S.tod = ((t % 24) + 24) % 24; ctx.clock.view(S.tod); clockEl.textContent = label(S.tod); todFill.style.width = (S.tod / 24) * 100 + '%'; paint(); }
  function setFrame(i) { S.frame = (i + FRAMES.length) % FRAMES.length; chips.forEach((c, k) => c.classList.toggle('on', k === S.frame)); try { ctx.storage.set(SAVED, FRAMES[S.frame][0]); } catch { /* */ } paint(); }
  function turn(dx, dy) { const k = S.fov / 60; S.yaw += dx * k; S.pitch = clamp(S.pitch + dy * k, -1.45, 1.45); }

  // ---------- לשמור ----------
  async function make() {
    const k = FRAMES[S.frame][0], r0 = cropOf(k, innerWidth, innerHeight, low()), src = await A('render', 'capture', clamp((1600 / r0.w) * innerWidth, Math.max(WIDE, innerWidth), 3200)); if (!src) return null;
    const q = src.width / innerWidth, r = { x: 0, y: 0, w: Math.round(r0.w * q), h: Math.round(r0.h * q) }, c = document.createElement('canvas'); c.width = r.w; c.height = r.h;
    const g = c.getContext('2d'); g.drawImage(src, r0.x * q, r0.y * q, r0.w * q, r0.h * q, 0, 0, r.w, r.h); drawFrame(g, k, r, cap()); return c;
  }
  async function shoot() {
    if (S.busy || !S.on) return null; S.busy = true; let c = null;
    try { c = await make(); } catch (e) { ctx.warn('צילום: ' + (e && e.message)); }
    if (!c) { S.busy = false; say('הצילום לא הצליח. אפשר לנסות שוב'); return null; }
    A('audio', 'play', 'click', { volume: 0.8 }); if (el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
    const name = `turbo-city-day${ctx.clock.day}-${label(S.tod).replace(':', '')}.png`, blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    if (blob) { const a = document.createElement('a'), url = URL.createObjectURL(blob); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 20000); U.emit('photo:saved', { name, w: c.width, h: c.height, frame: FRAMES[S.frame][0] }); say(`התמונה נשמרה בתיקיית ההורדות · ${name}`); } else say('הצילום לא הצליח. אפשר לנסות שוב');
    S.busy = false; return blob ? { name, w: c.width, h: c.height, canvas: c } : null;
  }
  function say(t) { if (!note) return; note.textContent = t; note.classList.add('on'); clearTimeout(noteT); noteT = setTimeout(() => note && note.classList.remove('on'), 4200); }

  // ---------- מקשים וזמן ----------
  const HOLD = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC', 'ShiftLeft', 'ShiftRight']);
  function onKey(code, e) {
    if (HOLD.has(code)) { held.add(code); return true; }
    if (code === 'ArrowLeft' || code === 'ArrowRight') { setTod(Math.round((S.tod + (code === 'ArrowRight' ? TODS : -TODS)) / TODS) * TODS); return true; }
    if (e && e.repeat) return true;
    if (code === 'ArrowUp' || code === 'ArrowDown') setFrame(S.frame + (code === 'ArrowDown' ? 1 : -1));
    else if (code === 'KeyF' || code === 'Enter' || code === 'NumpadEnter') shoot();
    else if (code === 'KeyE' || code === 'Escape' || code === 'KeyO' || code === 'Backspace') close();
    else if (code === 'KeyH') { S.panel = !S.panel; bar.classList.toggle('off', !S.panel); paint(); if (!S.panel) say('H — להחזיר את הלוח'); }
    return !/^F\d+$/.test(code);
  }
  const ground = (x, z) => { const r = A('city', 'heightOnRoad', x, z), g = A('world', 'heightAt', x, z) || 0; return Math.max(r == null ? -1e9 : r, g, A('world', 'isWater', x, z) ? A('world', 'waterLevel') || 0 : -1e9); };
  const from = {}, dir = {};
  function move(dt) {
    const f = (held.has('KeyW') ? 1 : 0) - (held.has('KeyS') ? 1 : 0), s = (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0), u = (held.has('Space') ? 1 : 0) - (held.has('KeyC') ? 1 : 0); if (!f && !s && !u) { S.t = 0; return; }
    S.t = Math.min(1, S.t + dt * 2.5); const v = (S.inside ? 1.6 : 6) * (held.has('ShiftLeft') || held.has('ShiftRight') ? 4 : 1) * (0.25 + 0.75 * S.t) * dt, sy = Math.sin(S.yaw), cy = Math.cos(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch);
    let dx = sy * cp * f + cy * s, dy = sp * f + u, dz = -cy * cp * f + sy * s; const l = Math.hypot(dx, dy, dz) || 1; dx = (dx / l) * v; dy = (dy / l) * v; dz = (dz / l) * v;
    // לא עוברים דרך קירות, ולא מתחת לקרקע; עד 70 מ' מיוסף (מעבר לזה העיר לא מצוירת בפירוט), ובתוך בית — 7
    if (!S.inside) { from.x = S.x; from.y = S.y; from.z = S.z; dir.x = dx / v; dir.y = dy / v; dir.z = dz / v; const hit = A('city', 'raycast', from, dir, v + 0.35); if (hit) return; }
    const R = S.inside ? 7 : REACH, nx = S.x + dx, nz = S.z + dz, d = Math.hypot(nx - at.x, nz - at.z); if (d < R || d < Math.hypot(S.x - at.x, S.z - at.z)) { S.x = nx; S.z = nz; }
    S.y = clamp(S.y + dy, S.inside ? at.y + 0.15 : ground(S.x, S.z) + 0.25, at.y + (S.inside ? 2.4 : REACH));
  }
  return {
    get on() { return S.on; }, open, close, shoot, make, can, state: () => ({ on: S.on, x: S.x, y: S.y, z: S.z, yaw: S.yaw, pitch: S.pitch, fov: S.fov, tod: S.tod, frame: FRAMES[S.frame][0], busy: S.busy }),
    set(o) { Object.assign(S, o); if (o.tod != null) setTod(o.tod); if (o.frameId) setFrame(FRAMES.findIndex((f) => f[0] === o.frameId)); },
    key: onKey, keyUp(code) { held.delete(code); },
    /** אחרי כל המערכות (goals.frame): המצלמה שלנו קודמת לכל מצלמה אחרת */
    frame(dt) {
      if (!S.on) return; move(Math.min(0.05, dt || 0.016));
      const cp = Math.cos(S.pitch); pose.x = S.x; pose.y = S.y; pose.z = S.z; pose.lx = S.x + Math.sin(S.yaw) * cp * 10; pose.ly = S.y + Math.sin(S.pitch) * 10; pose.lz = S.z - Math.cos(S.yaw) * cp * 10; pose.fov = S.fov; A('render', 'setCameraOverride', pose);
    },
  };
}
