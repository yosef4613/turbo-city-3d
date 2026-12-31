// "מצלמה" בטלפון: יוסף מרים את הטלפון, ורואים דרך המסך שלו. הזמן לא עוצר — צריך לתפוס את הרגע.
// ברגל, בתוך מבנה, בקרון הרכבל או בגלגל, על סיפון, וברכב שעומד (המבט מעל הגג). עכבר — לכוון · גלגלת — זום · לחיצה או רווח — צילום.
// הצילום הוא העתק של הפריים שממילא מצויר (render.capture(0)): בלי ציור נוסף ובלי עצירה. הדירוג והאלבומים — systems/goals/album.
// frame() רצה אחרי כל המערכות (goals.frame), ולכן המצלמה שלנו קודמת. mode O (photo.js) נשאר כמו שהיה.
import './camera.css';
import { h, clamp } from './dom.js';
import { iconEl } from './icons.js';

const FOV = 50, ZOOMS = 6, TAU = Math.PI * 2, wrap = (a) => a - Math.round(a / TAU) * TAU;
export function createCamera(U, { hide, toPhone, indoors }) {
  const { ctx } = U, S = { on: false, kind: 'foot', yaw: 0, pitch: 0, zoom: 1, z: 1, busy: false, t: 0, tag: null, shots: 0 }, eye = {}, pose = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: 60 }, view = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, tan: 0.5, asp: 1.78, inside: false };
  let el = null, scr = null, tagEl = null, zoomEl = null, thumb = null, card = null, cardT = 0, other = null, dx = 0, dy = 0, down = null, byUs = false, rect = null, thumbUrl = '';
  const A = (id, fn, ...a) => U.api(id, fn, ...a), album = () => A('goals', 'album'), key = (k, t) => h('span', { class: 'ph-k' }, ...[].concat(k).map((q) => h('span', { class: 'keycap', text: q })), ' ' + t);
  const kmh = () => { const p = U.playerPose(); return Math.abs((p && p.kmh) || 0); }, locked = () => !!document.pointerLockElement;

  /** → '' אפשר | למה לא */
  function why() {
    if (A('core', 'mode') !== 'play' || ctx.engine.covered) return 'רגע';
    const u = ctx.api('ui'); if ((u.cinematic && u.cinematic()) || (u.faded && u.faded())) return 'רגע';
    if (!album()) return 'המצלמה לא זמינה כרגע';
    if (A('player', 'vehicle') && kmh() > 4) return 'לא מצלמים בנהיגה. עוצרים, ואז מרימים את הטלפון';
    return '';
  }
  function open() {
    if (S.on) return false; const no = why(); if (no) { U.toast(no, { kind: 'warn', icon: 'camera' }); return false; }
    const c = A('render', 'camera'); if (!c) return false; const e = c.matrixWorld.elements;
    A('player', 'eyeInto', eye); S.yaw = Math.atan2(-e[8], e[10]); S.pitch = clamp(Math.asin(clamp(-e[9], -0.99, 0.99)), -0.5, 0.5); if (eye.mode === 'foot') { S.yaw = eye.yaw; S.pitch = clamp(eye.pitch, -0.3, 0.4); }
    S.on = true; S.busy = false; S.zoom = S.z = 1; S.t = 0; S.tag = null; other = A('render', 'cameraPose') || null; S.hid = false; dx = dy = 0; ctx.engine.phoneCam = true; kindNow(); hide(true); build(); lock(); U.emit('camera:open', {}); return true;
  }
  /** back: true — חוזרים לטלפון (E, Esc); אחרת — ישר למשחק */
  function close(back = false) {
    if (!S.on) return false; S.on = false; ctx.engine.phoneCam = false; ctx.input.mouseK = 1; A('render', 'setCameraOverride', other || null); if (S.hid) A('player', 'setHidden', false); S.hid = false; if (S.kind === 'foot') A('player', 'view', S.yaw, clamp(S.pitch, -0.6, 0.3));
    window.removeEventListener('resize', fit); window.removeEventListener('mousemove', move, true); document.removeEventListener('pointerlockchange', lockLost); clearTimeout(cardT); el.remove(); el = null;
    try { ctx.input.clearKeys(); ctx.input.mouse(); } catch { /* */ } if (locked() && back) { byUs = true; document.exitPointerLock(); } hide(false); U.emit('camera:close', {}); if (back) toPhone(); return true;
  }
  // נועלים את המסך שלנו ולא את הקנבס: בנעילה כל הלחיצות והגלגלת מגיעות רק אל מי שנעול
  function lock() { if (!el || (ctx.test && !ctx.params.has('run'))) return; try { const r = el.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch { /* בלי נעילה: מזיזים את העכבר עד קצה המסך, או גוררים */ } }
  // Esc כשהעכבר נעול: הדפדפן משחרר אותו ובולע את המקש — מבחינת השחקן זה Esc
  function lockLost() { if (locked()) { S.locked = true; return; } if (S.on && S.locked && !byUs) close(true); S.locked = false; byUs = false; }

  // ---------- איפה עומדים ----------
  function kindNow() {
    A('player', 'eyeInto', eye); const k = eye.vid ? 'car' : indoors() ? 'inside' : other ? 'ride' : eye.mode === 'puppet' ? 'ride' : 'foot';
    if (k !== S.kind) { if ((k === 'ride' || k === 'inside') && S.hid) { S.hid = false; A('player', 'setHidden', false); } S.kind = k; S.off = 0; }
    if ((k === 'foot' || k === 'car') && !S.hid) { S.hid = true; A('player', 'setHidden', true); } return k; // במתקן בפארק מי שמסתיר את יוסף הוא המתקן — לא נוגעים
  }
  function build() {
    const plus = (d) => h('button', { class: 'cam-z tc-interactive', text: d > 0 ? '+' : '−', on: { click: (e) => { e.stopPropagation(); zoomBy(d); } } });
    tagEl = h('div', { class: 'cam-tag' }); zoomEl = h('b', { dir: 'ltr', text: '1.0×' }); thumb = h('button', { class: 'cam-last tc-interactive', title: 'הגלריה', on: { click: (e) => { e.stopPropagation(); gallery(); } } }); card = h('div', { class: 'cam-card' });
    scr = h('div', { class: 'cam-scr' }, h('i', { class: 'cam-grid' }), h('i', { class: 'cam-focus' }), tagEl, card, h('div', { class: 'cam-side' }, h('div', { class: 'cam-zoom' }, plus(1), zoomEl, plus(-1)), h('button', { class: 'cam-shot tc-interactive', title: 'צילום', on: { click: (e) => { e.stopPropagation(); shoot(); } } }, h('i')), thumb));
    el = h('div', { class: 'cam' }, h('div', { class: 'cam-case' }, h('i', { class: 'cam-thumb r' }), h('i', { class: 'cam-thumb l' }), scr), h('div', { class: 'cam-keys' }, key(['עכבר'], 'לכוון'), key(['גלגלת'], 'זום'), key(['לחיצה', 'רווח'], 'לצלם'), A('player', 'vehicle') ? null : key(['W', 'A', 'S', 'D'], 'לזוז'), key(['G'], 'גלריה'), key(['E'], 'חזרה')));
    U.rootEl.append(el); fit(); last();
    el.addEventListener('pointerdown', (e) => { if (e.button) return; if (S.locked) shoot(); else down = { x: e.clientX, y: e.clientY, far: false }; }); el.addEventListener('pointerup', () => { if (down && !down.far && !S.locked) { lock(); shoot(); } down = null; });
    el.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1 : -1); }, { passive: false }); window.addEventListener('mousemove', move, true); window.addEventListener('resize', fit); document.addEventListener('pointerlockchange', lockLost); S.locked = locked();
  }
  function move(e) {
    if (!S.on) return; dx += e.movementX || 0; dy += e.movementY || 0; // גם כשהדפדפן לא נעל את העכבר: פשוט מזיזים אותו
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) down.far = true;
  }
  // הטלפון: 16:9, כמה שיותר גדול, ומקום לשורת המקשים. המסך שלו שקוף — העולם עצמו
  function fit() { if (!el) return; const W = innerWidth, H = innerHeight, k = Number(getComputedStyle(U.rootEl).getPropertyValue('--ui-k')) || 1, room = H - 66 * k - H * 0.05; let hh = room, w = hh * 1.86; if (w > W * 0.93) { w = W * 0.93; hh = w / 1.86; } rect = { x: Math.round((W - w) / 2), y: Math.round(H * 0.03), w: Math.round(w), h: Math.round(hh) }; Object.assign(scr.parentNode.style, { left: rect.x + 'px', top: rect.y + 'px', width: rect.w + 'px', height: rect.h + 'px' }); const b = Math.round(hh * 0.028); rect.x += b; rect.y += b; rect.w -= b * 2; rect.h -= b * 2; scr.style.inset = b + 'px'; }
  function zoomBy(d) { S.zoom = clamp(S.zoom * (d > 0 ? 1.22 : 1 / 1.22), 1, ZOOMS); if (S.zoom < 1.05) S.zoom = 1; zoomEl.textContent = S.zoom.toFixed(1) + '×'; }
  async function last() { const Al = album(); if (!Al) return; await Al.pics.load(); const p = Al.photos()[0], u = p && (await Al.pics.url(p.id)); if (thumb && el) { thumbUrl = u || ''; thumb.style.backgroundImage = u ? `url(${u})` : ''; thumb.classList.toggle('no', !u); } }
  function gallery() { close(true); A('ui', 'openPhone', 'gallery'); }

  // ---------- כל פריים ----------
  function frame(dt) {
    if (!S.on) return; dt = Math.min(0.05, dt || 0.016);
    if (A('core', 'mode') !== 'play' || ctx.engine.covered || (A('player', 'vehicle') && kmh() > 9) || (ctx.api('ui').cinematic && ctx.api('ui').cinematic())) { close(false); return; }
    const now = A('render', 'cameraPose'); if (now !== pose) other = now || null; else if (S.kind === 'foot' || S.kind === 'car') other = null; // מצלמה של מערכת אחרת (בית, רכבל) נקבעת מחדש בכל פריים
    const k = kindNow(), sens = (0.0026 * (Number(ctx.settings.get('mouseSensitivity')) || 1)) / S.z, inv = ctx.settings.get('invertY') ? -1 : 1;
    S.z += (S.zoom - S.z) * (1 - Math.exp(-14 * dt)); ctx.input.mouseK = k === 'inside' ? 1 / S.z : 0; const mx = dx * sens, my = -dy * sens * inv; dx = dy = 0;
    if (k === 'inside' && other) { // המבנה מכוון את המבט בעצמו (מעבר לגוף ראשון: shared/interior_cam.js)
      pose.x = other.x; pose.y = other.y; pose.z = other.z; const ax = other.lx - other.x, ay = other.ly - other.y, az = other.lz - other.z; S.yaw = Math.atan2(ax, -az); S.pitch = Math.atan2(ay, Math.hypot(ax, az));
    } else if (k === 'ride') { // קרון, גלגל או סיפון: העין שלהם, והכיוון — שלהם ועוד העכבר
      const b = other; if (b) { pose.x = b.x; pose.y = b.y; pose.z = b.z; const ax = b.lx - b.x, az = b.lz - b.z, y0 = Math.atan2(ax, -az), p0 = Math.atan2(b.ly - b.y, Math.hypot(ax, az)); if (!S.off) { S.off = { y: wrap(S.yaw - y0), p: clamp(S.pitch - p0, -0.5, 0.5) }; } S.off.y += mx; S.off.p = clamp(S.off.p + my, -1, 1); S.yaw = y0 + S.off.y; S.pitch = clamp(p0 + S.off.p, -1.3, 1.3); } else { pose.x = eye.x; pose.y = eye.y + 1.62; pose.z = eye.z; S.yaw += mx; S.pitch = clamp(S.pitch + my, -1.3, 1.3); }
    } else {
      S.yaw = wrap(S.yaw + mx); S.pitch = clamp(S.pitch + my, -1.25, 1.35); pose.x = eye.x; pose.z = eye.z; pose.y = eye.y + 1.62;
      if (k === 'car') { const v = A('vehicles', 'get', eye.vid) || eye, sp = A('vehicles', 'spec', v.type) || {}; pose.x = v.x; pose.z = v.z; pose.y = v.y + Math.max(1.6, (sp.h || 1.45) + 0.28); } else A('player', 'view', S.yaw, S.pitch); // W הולך לאן שמצלמים
    }
    // הידיים: רעד קטנטן, שמרגישים שזה ביד
    S.t += dt; const sw = 0.0022 / S.z, yaw = S.yaw + Math.sin(S.t * 0.9) * sw, pitch = S.pitch + Math.sin(S.t * 1.3 + 1) * sw * 0.8, cp = Math.cos(pitch), t2 = Math.tan((FOV * Math.PI) / 360) / S.z, full = t2 / (rect.h / innerHeight);
    pose.lx = pose.x + Math.sin(yaw) * cp * 10; pose.ly = pose.y + Math.sin(pitch) * 10; pose.lz = pose.z - Math.cos(yaw) * cp * 10; pose.fov = (Math.atan(full) * 360) / Math.PI; A('render', 'setCameraOverride', pose);
    // המסך של הטלפון לא בדיוק באמצע החלון: מתקנים את הכיוון שהדירוג רואה
    view.x = pose.x; view.y = pose.y; view.z = pose.z; view.yaw = yaw; view.pitch = pitch + Math.atan(full * (1 - (2 * (rect.y + rect.h / 2)) / innerHeight)); view.tan = t2; view.asp = rect.w / rect.h; view.inside = k === 'inside';
    if (S.t > 0.35 && (S.lookT = (S.lookT || 0) - dt) <= 0) { S.lookT = 0.28; tag(); }
  }
  function tag() {
    const Al = album(), L = (Al ? Al.look(view, true) : []).filter((q) => q.g || !q.page.find || !q.page.find.place || q.why !== 'hidden'), r = L[0] || null; S.tag = r ? { id: r.page.id, g: r.g, why: r.why } : null; if (!tagEl) return;
    const t = r ? [r.page.name, r.g ? Al.GRADES[r.g] : '', r.g === 3 ? '' : Al.tip(r)].filter(Boolean).join(' · ') : ''; if (tagEl.textContent !== t) tagEl.textContent = t; tagEl.className = 'cam-tag g' + (r ? r.g : 0) + (t ? ' on' : ''); scr.dataset.g = r ? r.g : '';
  }

  // ---------- הצילום ----------
  async function shoot() {
    if (!S.on || S.busy || S.t < 0.25) return null; S.busy = true; const Al = album(), p = U.playerPose() || view;
    A('audio', 'play', 'shutter', { volume: 0.9 }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
    let out = null; try {
      const c = await A('render', 'capture', 0), seen = Al ? Al.look({ ...view }) : [], q = c ? c.width / innerWidth : 1; // look מיד אחרי הציור: אותו רגע שבתמונה
      if (c && Al) { const place = (U.district(p.x, p.z) || {}).name || 'טורבו סיטי'; out = await Al.add(c, { x: rect.x * q, y: rect.y * q, w: rect.w * q, h: rect.h * q }, seen, { place, day: ctx.clock.day, tod: ctx.clock.tod }); S.shots++; S.took = { ...view, n: S.shots }; S.tookT = performance.now(); U.emit('camera:shot', { id: out.id, view: { ...view }, subj: seen.filter((s) => s.g).map((s) => ({ id: s.page.id, g: s.g })) }); }
    } catch (e) { ctx.warn('מצלמה: ' + (e && e.message)); }
    S.busy = false; if (S.on) { if (out) { result(out); last(); } else say([h('b', { text: 'הצילום לא הצליח. אפשר לנסות שוב' })]); } return out;
  }
  // הכרטיס הקטן אחרי צילום: מה צילמת, כמה טוב, ומה התמלא באלבום
  function result(o) {
    const b = o.best, Al = album(), n = o.fresh.filter((f) => f.first), up = o.fresh.filter((f) => !f.first), stars = (g) => h('span', { class: 'cam-stars', dir: 'ltr' }, ...[1, 2, 3].map((i) => h('i', { class: i <= g ? 'on' : '' })));
    const L = !b ? [h('b', { text: 'התמונה נשמרה בגלריה' })] : [h('b', {}, b.page.name, ' ', b.g ? stars(b.g) : null), h('span', { text: n.length ? (n.length === 1 ? `עמוד חדש באלבום: ${n[0].page.name}` : `${n.length} עמודים חדשים באלבום`) : up.length ? 'תמונה טובה יותר באלבום' : b.g ? Al.GRADES[b.g] : 'לא נכנס לאלבום' }), b.g < 3 && Al.tip(b) ? h('small', { text: 'כדי לשפר: ' + Al.tip(b) }) : null];
    for (const w of o.prizes) L.push(h('span', { class: 'cam-prize' }, `השלמת: ${w.name}`, w.n ? ` · +₪${w.n.toLocaleString('he-IL')}` : '')); if (o.prizes.length) A('audio', 'play', 'level', { volume: 0.7 }); else if (n.length) A('audio', 'play', 'place', { volume: 0.6 });
    if (o.lost) L.push(h('small', { text: 'הדפדפן לא נותן לשמור תמונות: היא תישאר עד שסוגרים את המשחק' })); say(L, o.prizes.length ? 6000 : 3200);
  }
  function say(L, ms = 3000) { if (!card) return; card.replaceChildren(...L.filter(Boolean)); card.classList.add('on'); clearTimeout(cardT); cardT = setTimeout(() => card && card.classList.remove('on'), ms); }

  // ---------- מקשים ----------
  const WALK = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  /** true — נבלע; false — ממשיך למשחק (הליכה) */
  function onKey(code, e) {
    if (WALK.has(code)) return S.kind === 'car'; if (/^F\d+$/.test(code)) return false; if (e && e.repeat) return true;
    if (code === 'Space' || code === 'KeyF' || code === 'Enter' || code === 'NumpadEnter') shoot(); else if (code === 'KeyE' || code === 'Escape' || code === 'Backspace') close(true); else if (code === 'KeyG') gallery();
    else if (code === 'KeyP' || code === 'Tab') close(true); else if (code === 'Equal' || code === 'NumpadAdd' || code === 'KeyX') zoomBy(1); else if (code === 'Minus' || code === 'NumpadSubtract' || code === 'KeyZ') zoomBy(-1);
    return true;
  }
  return { get on() { return S.on; }, open, close, shoot, key: onKey, frame, why, zoom: zoomBy, view: () => ({ ...view }), rect: () => ({ ...rect }), /** התמונה האחרונה, פעם אחת לכל מבקש (העבודה של מרדכי): מאיפה ולאן צולמה, או null */ taken(who) { const q = S.took; if (!S.on || !q || who.camN === q.n) return null; const old = who.camN == null; who.camN = q.n; return old && performance.now() - S.tookT > 1500 ? null : q; }, look(yaw, pitch) { if (S.kind === 'ride') S.off = 0; S.yaw = yaw; S.pitch = pitch; }, state: () => ({ on: S.on, kind: S.kind, yaw: S.yaw, pitch: S.pitch, zoom: S.zoom, busy: S.busy, tag: S.tag, shots: S.shots, fov: pose.fov, x: pose.x, y: pose.y, z: pose.z }) };
}
